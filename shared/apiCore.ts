import crypto from 'node:crypto';

export type UserRole = 'owner' | 'admin';
export type PlotStatus = 'available' | 'booked' | 'sold';
export type Language = 'en' | 'mr';

export interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string; // format: scrypt$<saltHex>$<hashHex>
  active: boolean;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  source: 'db' | 'env';
  createdAt: string;
  updatedAt: string;
}

export interface StoredPlotRecord {
  plotId: string;
  status: PlotStatus;
  ratePerSqFt: number;
  notes?: string;
  updatedAt: string;
}

export interface StoredSettings {
  projectName: string;
  whatsappNumber: string;
  phoneNumber: string;
  defaultRatePerSqFt: number;
  updatedAt: string;
}

export interface StoredInquiry {
  id: string;
  plotId: string;
  plotNumber: string;
  name: string;
  phone: string;
  email?: string;
  preferredDate?: string;
  message?: string;
  language: Language;
  createdAt: string;
  createdAtMillis: number;
}

export interface DataStore {
  users: StoredUser[];
  plots: Record<string, StoredPlotRecord>;
  settings: StoredSettings;
  inquiries: StoredInquiry[];
}

export interface StoreAdapter {
  load: () => Promise<DataStore>;
  save: (next: DataStore) => Promise<void>;
  getSigningSecret: () => Promise<string>;
}

interface SessionPayload {
  sub: string;
  username: string;
  role: UserRole;
  source: 'db' | 'env';
  tv: number;
  iat: number;
  exp: number;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const MAX_INQUIRIES = 2000;
const USERNAME_RE = /^[a-z0-9._%+\-@]{3,120}$/;
const PLOT_ID_RE = /^[a-zA-Z0-9_-]{1,16}$/;
const VALID_STATUSES: ReadonlySet<string> = new Set(['available', 'booked', 'sold']);
const VALID_ROLES: ReadonlySet<string> = new Set(['owner', 'admin']);

export const DEFAULT_SETTINGS: StoredSettings = {
  projectName: 'Dewada Green',
  whatsappNumber: '+91 8208286141',
  phoneNumber: '+91 8208286141',
  defaultRatePerSqFt: 1850,
  updatedAt: new Date().toISOString(),
};

export function createEmptyStore(): DataStore {
  return {
    users: [],
    plots: {},
    settings: { ...DEFAULT_SETTINGS },
    inquiries: [],
  };
}

export function normalizeStore(parsed: unknown): DataStore {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return createEmptyStore();
  }
  const p = parsed as Partial<DataStore>;
  return {
    users: Array.isArray(p.users) ? p.users : [],
    plots: p.plots && typeof p.plots === 'object' && !Array.isArray(p.plots) ? p.plots : {},
    settings:
      p.settings && typeof p.settings === 'object'
        ? {
            projectName:
              typeof p.settings.projectName === 'string' && p.settings.projectName.trim()
                ? p.settings.projectName
                : DEFAULT_SETTINGS.projectName,
            whatsappNumber:
              typeof p.settings.whatsappNumber === 'string' && p.settings.whatsappNumber.trim()
                ? p.settings.whatsappNumber
                : DEFAULT_SETTINGS.whatsappNumber,
            phoneNumber:
              typeof p.settings.phoneNumber === 'string' && p.settings.phoneNumber.trim()
                ? p.settings.phoneNumber
                : DEFAULT_SETTINGS.phoneNumber,
            defaultRatePerSqFt:
              typeof p.settings.defaultRatePerSqFt === 'number' &&
              Number.isFinite(p.settings.defaultRatePerSqFt)
                ? p.settings.defaultRatePerSqFt
                : DEFAULT_SETTINGS.defaultRatePerSqFt,
            updatedAt:
              typeof p.settings.updatedAt === 'string' ? p.settings.updatedAt : DEFAULT_SETTINGS.updatedAt,
          }
        : { ...DEFAULT_SETTINGS },
    inquiries: Array.isArray(p.inquiries) ? p.inquiries : [],
  };
}

function getEnvOwnerConfig(): { username: string; password: string; enabled: boolean } {
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  return { username, password, enabled: Boolean(username && password) };
}

// ---- Password Hashing & Token Helpers ----
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = parts[1];
  const expectedHex = parts[2];
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, expectedBuf.length);
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function safeEqualString(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signToken(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string, secret: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number' || payload.exp < now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    active: u.active,
    source: 'db',
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function envOwnerPublicUser(envUsername: string): PublicUser {
  return {
    id: 'env-owner',
    username: envUsername,
    displayName: 'Owner Admin',
    role: 'owner',
    active: true,
    source: 'env',
    createdAt: '',
    updatedAt: '',
  };
}

function countActiveDbOwners(store: DataStore): number {
  return store.users.filter((u) => u.active && u.role === 'owner').length;
}

function isSetupNeeded(store: DataStore, envEnabled: boolean): boolean {
  return !envEnabled && countActiveDbOwners(store) === 0;
}

function createSessionResponse(user: PublicUser, tokenVersion: number, secret: string) {
  const now = Math.floor(Date.now() / 1000);
  const token = signToken(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
      source: user.source,
      tv: tokenVersion,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    },
    secret
  );
  return { token, user };
}

// ---- Best-Effort In-Memory Rate Limiter ----
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 15;

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) return false;
  return entry.count >= RATE_MAX_FAILS;
}

function recordAuthFailure(key: string): void {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAuthFailures(key: string): void {
  authAttempts.delete(key);
}

// ---- Response & Parsing Helpers ----
const SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cache-Control': 'no-store',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: SECURITY_HEADERS,
  });
}

async function readJsonBody(req: Request): Promise<Record<string, unknown> | null> {
  const raw = await req.text();
  if (!raw) return {};
  if (raw.length > 131072) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function authenticateRequest(
  req: Request,
  store: DataStore,
  secret: string,
  envOwner: { username: string; enabled: boolean }
): Promise<{ session: SessionPayload } | { error: Response }> {
  const header = req.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return { error: json(401, { error: 'Authentication required.' }) };
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token, secret);
  if (!payload) {
    return { error: json(401, { error: 'Invalid or expired session.' }) };
  }
  if (payload.source === 'env') {
    if (!envOwner.enabled || payload.username !== envOwner.username) {
      return { error: json(401, { error: 'Session is no longer valid.' }) };
    }
    return { session: payload };
  }
  const dbUser = store.users.find((u) => u.id === payload.sub);
  if (!dbUser || !dbUser.active || dbUser.tokenVersion !== payload.tv) {
    return { error: json(401, { error: 'Account disabled or session expired.' }) };
  }
  return { session: { ...payload, username: dbUser.username, role: dbUser.role } };
}

/**
 * Shared Web-standard API router used by both local Express (`server.ts`)
 * and Netlify Functions (`netlify/functions/api.ts`).
 */
export async function handleApiRequest(
  req: Request,
  adapter: StoreAdapter,
  clientIp = 'unknown'
): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method.toUpperCase();
  const envOwner = getEnvOwnerConfig();

  try {
    // ---- Public Endpoints ----
    if (method === 'GET' && pathname === '/api/public/state') {
      const store = await adapter.load();
      return json(200, { plots: store.plots, settings: store.settings });
    }

    if (method === 'POST' && pathname === '/api/inquiries') {
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const plotId = typeof body.plotId === 'string' ? body.plotId.trim() : '';
      const plotNumber = typeof body.plotNumber === 'string' ? body.plotNumber.trim() : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const preferredDate = typeof body.preferredDate === 'string' ? body.preferredDate.trim() : '';
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      const language: Language = body.language === 'mr' ? 'mr' : 'en';

      if (!PLOT_ID_RE.test(plotId) || plotNumber.length < 1 || plotNumber.length > 16) {
        return json(400, { error: 'Invalid plot reference.' });
      }
      if (name.length < 2 || name.length > 120) {
        return json(400, { error: 'Please provide a valid name.' });
      }
      if (phone.length < 7 || phone.length > 20) {
        return json(400, { error: 'Please provide a valid mobile number.' });
      }

      const store = await adapter.load();
      const nowMs = Date.now();
      const record: StoredInquiry = {
        id: crypto.randomUUID(),
        plotId,
        plotNumber,
        name,
        phone,
        email: email ? email.slice(0, 160) : undefined,
        preferredDate: preferredDate ? preferredDate.slice(0, 32) : undefined,
        message: message ? message.slice(0, 1000) : undefined,
        language,
        createdAt: new Date(nowMs).toISOString(),
        createdAtMillis: nowMs,
      };
      store.inquiries.unshift(record);
      if (store.inquiries.length > MAX_INQUIRIES) {
        store.inquiries.length = MAX_INQUIRIES;
      }
      await adapter.save(store);
      return json(201, { ok: true, id: record.id });
    }

    // ---- Auth Endpoints ----
    if (method === 'GET' && pathname === '/api/auth/status') {
      const store = await adapter.load();
      return json(200, {
        needsSetup: isSetupNeeded(store, envOwner.enabled),
        envOwnerConfigured: envOwner.enabled,
      });
    }

    if (method === 'POST' && pathname === '/api/auth/setup') {
      if (isRateLimited(clientIp)) {
        return json(429, { error: 'Too many attempts. Please wait and try again.' });
      }
      const store = await adapter.load();
      if (!isSetupNeeded(store, envOwner.enabled)) {
        return json(409, { error: 'Initial admin account is already configured.' });
      }
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';

      if (!USERNAME_RE.test(username)) {
        recordAuthFailure(clientIp);
        return json(400, { error: 'Username must be 3–120 characters (letters, numbers, @, ., _, +, or -).' });
      }
      if (password.length < 6 || password.length > 128) {
        recordAuthFailure(clientIp);
        return json(400, { error: 'Password must be at least 6 characters.' });
      }

      const now = new Date().toISOString();
      const owner: StoredUser = {
        id: crypto.randomUUID(),
        username,
        displayName: displayName || 'Owner Admin',
        role: 'owner',
        passwordHash: hashPassword(password),
        active: true,
        tokenVersion: 1,
        createdAt: now,
        updatedAt: now,
      };
      store.users.push(owner);
      await adapter.save(store);
      clearAuthFailures(clientIp);
      const secret = await adapter.getSigningSecret();
      return json(201, createSessionResponse(sanitizeUser(owner), owner.tokenVersion, secret));
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      if (isRateLimited(clientIp)) {
        return json(429, { error: 'Too many failed login attempts. Please wait 15 minutes.' });
      }
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!username || !password) {
        recordAuthFailure(clientIp);
        return json(400, { error: 'Username and password are required.' });
      }

      const secret = await adapter.getSigningSecret();
      if (
        envOwner.enabled &&
        safeEqualString(username, envOwner.username) &&
        safeEqualString(password, envOwner.password)
      ) {
        clearAuthFailures(clientIp);
        return json(200, createSessionResponse(envOwnerPublicUser(envOwner.username), 1, secret));
      }

      const store = await adapter.load();
      const found = store.users.find((u) => u.username === username);
      if (!found || !found.active || !verifyPassword(password, found.passwordHash)) {
        recordAuthFailure(clientIp);
        return json(401, { error: 'Invalid username or password.' });
      }
      clearAuthFailures(clientIp);
      return json(200, createSessionResponse(sanitizeUser(found), found.tokenVersion, secret));
    }

    // ---- Protected Endpoints (Require Valid Bearer Session) ----
    const store = await adapter.load();
    const secret = await adapter.getSigningSecret();
    const authRes = await authenticateRequest(req, store, secret, envOwner);
    if ('error' in authRes) {
      // Return JSON 404 for unknown endpoints only if authenticated; otherwise keep unknown routes 404
      const knownProtected =
        pathname === '/api/auth/me' ||
        pathname === '/api/auth/change-password' ||
        pathname === '/api/settings' ||
        pathname === '/api/inquiries' ||
        pathname.startsWith('/api/inquiries/') ||
        pathname.startsWith('/api/plots/') ||
        pathname === '/api/users' ||
        pathname.startsWith('/api/users/');
      if (!knownProtected) return json(404, { error: 'API endpoint not found.' });
      return authRes.error;
    }
    const sess = authRes.session;

    if (method === 'GET' && pathname === '/api/auth/me') {
      if (sess.source === 'env') return json(200, { user: envOwnerPublicUser(envOwner.username) });
      const dbUser = store.users.find((u) => u.id === sess.sub);
      if (!dbUser || !dbUser.active) return json(401, { error: 'Session is no longer valid.' });
      return json(200, { user: sanitizeUser(dbUser) });
    }

    if (method === 'POST' && pathname === '/api/auth/change-password') {
      if (sess.source === 'env') {
        return json(400, { error: 'Environment owner password must be updated in Environment Variables.' });
      }
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (newPassword.length < 6 || newPassword.length > 128) {
        return json(400, { error: 'New password must be at least 6 characters.' });
      }
      const dbUser = store.users.find((u) => u.id === sess.sub);
      if (!dbUser || !dbUser.active || !verifyPassword(currentPassword, dbUser.passwordHash)) {
        return json(401, { error: 'Current password is incorrect.' });
      }
      dbUser.passwordHash = hashPassword(newPassword);
      dbUser.tokenVersion += 1;
      dbUser.updatedAt = new Date().toISOString();
      await adapter.save(store);
      return json(200, createSessionResponse(sanitizeUser(dbUser), dbUser.tokenVersion, secret));
    }

    if (method === 'PUT' && pathname.startsWith('/api/plots/')) {
      const plotId = decodeURIComponent(pathname.slice('/api/plots/'.length)).trim();
      if (!PLOT_ID_RE.test(plotId)) {
        return json(400, { error: 'Invalid plot ID.' });
      }
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const status = typeof body.status === 'string' ? body.status : '';
      const ratePerSqFt = Number(body.ratePerSqFt);
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : undefined;
      if (!VALID_STATUSES.has(status)) return json(400, { error: 'Invalid plot status.' });
      if (!Number.isFinite(ratePerSqFt) || ratePerSqFt < 0 || ratePerSqFt > 1000000) {
        return json(400, { error: 'Rate must be a valid number between 0 and 1,000,000.' });
      }
      const record: StoredPlotRecord = {
        plotId,
        status: status as PlotStatus,
        ratePerSqFt,
        notes,
        updatedAt: new Date().toISOString(),
      };
      store.plots[plotId] = record;
      await adapter.save(store);
      return json(200, { plot: record });
    }

    if (method === 'PUT' && pathname === '/api/settings') {
      const body = await readJsonBody(req);
      if (!body) return json(400, { error: 'Invalid request body.' });
      const projectName = typeof body.projectName === 'string' ? body.projectName.trim().slice(0, 100) : '';
      const whatsappNumber = typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim().slice(0, 20) : '';
      const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim().slice(0, 20) : '';
      const defaultRatePerSqFt = Number(body.defaultRatePerSqFt);
      if (projectName.length < 2) return json(400, { error: 'Project name must be at least 2 characters.' });
      if (whatsappNumber.length < 10 || phoneNumber.length < 10) {
        return json(400, { error: 'Please provide valid WhatsApp and phone numbers.' });
      }
      if (!Number.isFinite(defaultRatePerSqFt) || defaultRatePerSqFt < 0 || defaultRatePerSqFt > 1000000) {
        return json(400, { error: 'Invalid default rate.' });
      }
      store.settings = {
        projectName,
        whatsappNumber,
        phoneNumber,
        defaultRatePerSqFt,
        updatedAt: new Date().toISOString(),
      };
      await adapter.save(store);
      return json(200, { settings: store.settings });
    }

    if (method === 'GET' && pathname === '/api/inquiries') {
      return json(200, { inquiries: store.inquiries });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/inquiries/')) {
      const id = decodeURIComponent(pathname.slice('/api/inquiries/'.length)).trim();
      const idx = store.inquiries.findIndex((item) => item.id === id);
      if (idx === -1) return json(404, { error: 'Inquiry not found.' });
      store.inquiries.splice(idx, 1);
      await adapter.save(store);
      return json(200, { ok: true });
    }

    // ---- Owner-Only User Management Table Endpoints ----
    if (pathname === '/api/users' || pathname.startsWith('/api/users/')) {
      if (sess.role !== 'owner') {
        return json(403, { error: 'Owner access required to manage users.' });
      }

      if (method === 'GET' && pathname === '/api/users') {
        const list: PublicUser[] = [];
        if (envOwner.enabled) list.push(envOwnerPublicUser(envOwner.username));
        for (const u of store.users) list.push(sanitizeUser(u));
        return json(200, { users: list });
      }

      if (method === 'POST' && pathname === '/api/users') {
        const body = await readJsonBody(req);
        if (!body) return json(400, { error: 'Invalid request body.' });
        const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';
        const roleRaw = typeof body.role === 'string' ? body.role : 'admin';
        if (!USERNAME_RE.test(username)) {
          return json(400, { error: 'Username must be 3–120 characters (letters, numbers, @, ., _, +, or -).' });
        }
        if (password.length < 6 || password.length > 128) {
          return json(400, { error: 'Password must be at least 6 characters.' });
        }
        if (!VALID_ROLES.has(roleRaw)) return json(400, { error: 'Invalid role.' });
        if ((envOwner.enabled && username === envOwner.username) || store.users.some((u) => u.username === username)) {
          return json(409, { error: 'That username already exists.' });
        }
        const now = new Date().toISOString();
        const user: StoredUser = {
          id: crypto.randomUUID(),
          username,
          displayName: displayName || username,
          role: roleRaw as UserRole,
          passwordHash: hashPassword(password),
          active: true,
          tokenVersion: 1,
          createdAt: now,
          updatedAt: now,
        };
        store.users.push(user);
        await adapter.save(store);
        return json(201, { user: sanitizeUser(user) });
      }

      if (method === 'PATCH' && pathname.startsWith('/api/users/')) {
        const id = decodeURIComponent(pathname.slice('/api/users/'.length)).trim();
        const user = store.users.find((u) => u.id === id);
        if (!user) return json(404, { error: 'User not found.' });
        const body = await readJsonBody(req);
        if (!body) return json(400, { error: 'Invalid request body.' });
        let revokeTokens = false;

        if (typeof body.displayName === 'string') {
          user.displayName = body.displayName.trim().slice(0, 80) || user.username;
        }
        if (typeof body.role === 'string') {
          if (!VALID_ROLES.has(body.role)) return json(400, { error: 'Invalid role.' });
          const nextRole = body.role as UserRole;
          if (user.role === 'owner' && nextRole !== 'owner' && !envOwner.enabled && countActiveDbOwners(store) <= 1) {
            return json(400, { error: 'Cannot demote the last active owner.' });
          }
          if (nextRole !== user.role) {
            user.role = nextRole;
            revokeTokens = true;
          }
        }
        if (typeof body.active === 'boolean') {
          if (!body.active && sess.sub === user.id) {
            return json(400, { error: 'You cannot disable your own account while signed in.' });
          }
          if (!body.active && user.role === 'owner' && user.active && !envOwner.enabled && countActiveDbOwners(store) <= 1) {
            return json(400, { error: 'Cannot disable the last active owner.' });
          }
          if (body.active !== user.active) {
            user.active = body.active;
            revokeTokens = true;
          }
        }
        if (typeof body.password === 'string' && body.password.length > 0) {
          if (body.password.length < 6 || body.password.length > 128) {
            return json(400, { error: 'Password must be at least 6 characters.' });
          }
          user.passwordHash = hashPassword(body.password);
          revokeTokens = true;
        }
        if (revokeTokens) user.tokenVersion += 1;
        user.updatedAt = new Date().toISOString();
        await adapter.save(store);
        return json(200, { user: sanitizeUser(user) });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/users/')) {
        const id = decodeURIComponent(pathname.slice('/api/users/'.length)).trim();
        const idx = store.users.findIndex((u) => u.id === id);
        if (idx === -1) return json(404, { error: 'User not found.' });
        const target = store.users[idx];
        if (sess.sub === target.id) {
          return json(400, { error: 'You cannot delete your own account while signed in.' });
        }
        if (target.role === 'owner' && target.active && !envOwner.enabled && countActiveDbOwners(store) <= 1) {
          return json(400, { error: 'Cannot delete the last active owner.' });
        }
        store.users.splice(idx, 1);
        await adapter.save(store);
        return json(200, { ok: true });
      }
    }

    return json(404, { error: 'API endpoint not found.' });
  } catch (err) {
    console.error('API handler error:', err);
    return json(500, { error: 'Internal server error.' });
  }
}
