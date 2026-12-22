import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

// ---- Types ----
type UserRole = 'owner' | 'admin';
type PlotStatus = 'available' | 'booked' | 'sold';
type Language = 'en' | 'mr';

interface StoredUser {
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

interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  source: 'db' | 'env';
  createdAt: string;
  updatedAt: string;
}

interface StoredPlotRecord {
  plotId: string;
  status: PlotStatus;
  ratePerSqFt: number;
  notes?: string;
  updatedAt: string;
}

interface StoredSettings {
  projectName: string;
  whatsappNumber: string;
  phoneNumber: string;
  defaultRatePerSqFt: number;
  updatedAt: string;
}

interface StoredInquiry {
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

interface DataStore {
  users: StoredUser[];
  plots: Record<string, StoredPlotRecord>;
  settings: StoredSettings;
  inquiries: StoredInquiry[];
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

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

// ---- Constants & Validation ----
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const MAX_INQUIRIES = 2000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Session signing key: uses SESSION_SECRET env var when configured, otherwise random in-memory key per boot
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_USERNAME = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const HAS_ENV_OWNER = Boolean(ENV_ADMIN_USERNAME && ENV_ADMIN_PASSWORD);

const USERNAME_RE = /^[a-z0-9._%+\-@]{3,120}$/;
const PLOT_ID_RE = /^[a-zA-Z0-9_-]{1,16}$/;
const VALID_STATUSES: ReadonlySet<string> = new Set(['available', 'booked', 'sold']);
const VALID_ROLES: ReadonlySet<string> = new Set(['owner', 'admin']);

const DEFAULT_SETTINGS: StoredSettings = {
  projectName: 'Dewada Green',
  whatsappNumber: '+91 8208286141',
  phoneNumber: '+91 8208286141',
  defaultRatePerSqFt: 1850,
  updatedAt: new Date().toISOString(),
};

// ---- Atomic File Store ----
function createEmptyStore(): DataStore {
  return {
    users: [],
    plots: {},
    settings: { ...DEFAULT_SETTINGS },
    inquiries: [],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): DataStore {
  ensureDataDir();
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createEmptyStore();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DataStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      plots: parsed.plots && typeof parsed.plots === 'object' && !Array.isArray(parsed.plots) ? parsed.plots : {},
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? {
              projectName:
                typeof parsed.settings.projectName === 'string' && parsed.settings.projectName.trim()
                  ? parsed.settings.projectName
                  : DEFAULT_SETTINGS.projectName,
              whatsappNumber:
                typeof parsed.settings.whatsappNumber === 'string' && parsed.settings.whatsappNumber.trim()
                  ? parsed.settings.whatsappNumber
                  : DEFAULT_SETTINGS.whatsappNumber,
              phoneNumber:
                typeof parsed.settings.phoneNumber === 'string' && parsed.settings.phoneNumber.trim()
                  ? parsed.settings.phoneNumber
                  : DEFAULT_SETTINGS.phoneNumber,
              defaultRatePerSqFt:
                typeof parsed.settings.defaultRatePerSqFt === 'number' &&
                Number.isFinite(parsed.settings.defaultRatePerSqFt)
                  ? parsed.settings.defaultRatePerSqFt
                  : DEFAULT_SETTINGS.defaultRatePerSqFt,
              updatedAt:
                typeof parsed.settings.updatedAt === 'string' ? parsed.settings.updatedAt : DEFAULT_SETTINGS.updatedAt,
            }
          : { ...DEFAULT_SETTINGS },
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch (err) {
    console.error('Failed to read store.json; initializing empty store:', err);
    return createEmptyStore();
  }
}

function saveStore(next: DataStore): void {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `.store.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
}

const store: DataStore = loadStore();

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

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signToken(payload: SessionPayload): string {
  const body = toBase64Url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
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

function envOwnerPublicUser(): PublicUser {
  return {
    id: 'env-owner',
    username: ENV_ADMIN_USERNAME,
    displayName: 'Environment Owner',
    role: 'owner',
    active: true,
    source: 'env',
    createdAt: '',
    updatedAt: '',
  };
}

function countActiveDbOwners(): number {
  return store.users.filter((u) => u.active && u.role === 'owner').length;
}

function isSetupNeeded(): boolean {
  return !HAS_ENV_OWNER && countActiveDbOwners() === 0;
}

function createSessionResponse(user: PublicUser, tokenVersion: number) {
  const now = Math.floor(Date.now() / 1000);
  const token = signToken({
    sub: user.id,
    username: user.username,
    role: user.role,
    source: user.source,
    tv: tokenVersion,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  });
  return { token, user };
}

// ---- Basic In-Memory Rate Limiter for Auth Routes ----
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 15;

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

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

// ---- Auth Middleware ----
function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }

  if (payload.source === 'env') {
    if (!HAS_ENV_OWNER || payload.username !== ENV_ADMIN_USERNAME) {
      res.status(401).json({ error: 'Session is no longer valid.' });
      return;
    }
    req.session = payload;
    next();
    return;
  }

  const dbUser = store.users.find((u) => u.id === payload.sub);
  if (!dbUser || !dbUser.active || dbUser.tokenVersion !== payload.tv) {
    res.status(401).json({ error: 'Account disabled or session expired.' });
    return;
  }
  // Always reflect latest role from the database table
  req.session = { ...payload, username: dbUser.username, role: dbUser.role };
  next();
}

function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'owner') {
      res.status(403).json({ error: 'Owner access required to manage users.' });
      return;
    }
    next();
  });
}

// ---- Express Setup ----
async function start() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---- Public Endpoints (Zero Login Required for Buyers/Visitors) ----
  app.get('/api/public/state', (_req, res) => {
    res.json({
      plots: store.plots,
      settings: store.settings,
    });
  });

  app.post('/api/inquiries', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const plotId = typeof body?.plotId === 'string' ? body.plotId.trim() : '';
    const plotNumber = typeof body?.plotNumber === 'string' ? body.plotNumber.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const preferredDate = typeof body?.preferredDate === 'string' ? body.preferredDate.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    const language: Language = body?.language === 'mr' ? 'mr' : 'en';

    if (!PLOT_ID_RE.test(plotId) || plotNumber.length < 1 || plotNumber.length > 16) {
      res.status(400).json({ error: 'Invalid plot reference.' });
      return;
    }
    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Please provide a valid name.' });
      return;
    }
    if (phone.length < 7 || phone.length > 20) {
      res.status(400).json({ error: 'Please provide a valid mobile number.' });
      return;
    }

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
    saveStore(store);
    res.status(201).json({ ok: true, id: record.id });
  });

  // ---- Auth Endpoints ----
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      needsSetup: isSetupNeeded(),
      envOwnerConfigured: HAS_ENV_OWNER,
    });
  });

  // One-time first-run owner setup (locked permanently once any owner exists or env vars are set)
  app.post('/api/auth/setup', (req, res) => {
    const key = getClientKey(req);
    if (isRateLimited(key)) {
      res.status(429).json({ error: 'Too many attempts. Please wait and try again.' });
      return;
    }
    if (!isSetupNeeded()) {
      res.status(409).json({ error: 'Initial admin account is already configured.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const displayName = typeof body?.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';

    if (!USERNAME_RE.test(username)) {
      recordAuthFailure(key);
      res.status(400).json({ error: 'Username must be 3–32 characters (letters, numbers, dot, underscore, or hyphen).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      recordAuthFailure(key);
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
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
    saveStore(store);
    clearAuthFailures(key);
    res.status(201).json(createSessionResponse(sanitizeUser(owner), owner.tokenVersion));
  });

  // Username & Password login validated against the server-side users table (and optional env override)
  app.post('/api/auth/login', (req, res) => {
    const key = getClientKey(req);
    if (isRateLimited(key)) {
      res.status(429).json({ error: 'Too many failed login attempts. Please wait 15 minutes.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      recordAuthFailure(key);
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    // 1. Check configured environment owner override first
    if (HAS_ENV_OWNER && safeEqualString(username, ENV_ADMIN_USERNAME) && safeEqualString(password, ENV_ADMIN_PASSWORD)) {
      clearAuthFailures(key);
      res.json(createSessionResponse(envOwnerPublicUser(), 1));
      return;
    }

    // 2. Validate against the custom users table
    const found = store.users.find((u) => u.username === username);
    if (!found || !found.active || !verifyPassword(password, found.passwordHash)) {
      recordAuthFailure(key);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearAuthFailures(key);
    res.json(createSessionResponse(sanitizeUser(found), found.tokenVersion));
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const sess = req.session!;
    if (sess.source === 'env') {
      res.json({ user: envOwnerPublicUser() });
      return;
    }
    const dbUser = store.users.find((u) => u.id === sess.sub);
    if (!dbUser || !dbUser.active) {
      res.status(401).json({ error: 'Session is no longer valid.' });
      return;
    }
    res.json({ user: sanitizeUser(dbUser) });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const sess = req.session!;
    if (sess.source === 'env') {
      res.status(400).json({ error: 'Environment owner password must be updated in Settings → Secrets.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }

    const dbUser = store.users.find((u) => u.id === sess.sub);
    if (!dbUser || !dbUser.active || !verifyPassword(currentPassword, dbUser.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    dbUser.passwordHash = hashPassword(newPassword);
    dbUser.tokenVersion += 1;
    dbUser.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json(createSessionResponse(sanitizeUser(dbUser), dbUser.tokenVersion));
  });

  // ---- Protected Inventory & Settings Endpoints (Any Active Admin / Owner) ----
  app.put('/api/plots/:plotId', requireAuth, (req, res) => {
    const plotId = String(req.params.plotId || '').trim();
    if (!PLOT_ID_RE.test(plotId)) {
      res.status(400).json({ error: 'Invalid plot ID.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const status = typeof body?.status === 'string' ? body.status : '';
    const ratePerSqFt = Number(body?.ratePerSqFt);
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : undefined;

    if (!VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid plot status.' });
      return;
    }
    if (!Number.isFinite(ratePerSqFt) || ratePerSqFt < 0 || ratePerSqFt > 1000000) {
      res.status(400).json({ error: 'Rate must be a valid number between 0 and 1,000,000.' });
      return;
    }

    const record: StoredPlotRecord = {
      plotId,
      status: status as PlotStatus,
      ratePerSqFt,
      notes,
      updatedAt: new Date().toISOString(),
    };
    store.plots[plotId] = record;
    saveStore(store);
    res.json({ plot: record });
  });

  app.put('/api/settings', requireAuth, (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const projectName = typeof body?.projectName === 'string' ? body.projectName.trim().slice(0, 100) : '';
    const whatsappNumber = typeof body?.whatsappNumber === 'string' ? body.whatsappNumber.trim().slice(0, 20) : '';
    const phoneNumber = typeof body?.phoneNumber === 'string' ? body.phoneNumber.trim().slice(0, 20) : '';
    const defaultRatePerSqFt = Number(body?.defaultRatePerSqFt);

    if (projectName.length < 2) {
      res.status(400).json({ error: 'Project name must be at least 2 characters.' });
      return;
    }
    if (whatsappNumber.length < 10 || phoneNumber.length < 10) {
      res.status(400).json({ error: 'Please provide valid WhatsApp and phone numbers.' });
      return;
    }
    if (!Number.isFinite(defaultRatePerSqFt) || defaultRatePerSqFt < 0 || defaultRatePerSqFt > 1000000) {
      res.status(400).json({ error: 'Invalid default rate.' });
      return;
    }

    store.settings = {
      projectName,
      whatsappNumber,
      phoneNumber,
      defaultRatePerSqFt,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.get('/api/inquiries', requireAuth, (_req, res) => {
    res.json({ inquiries: store.inquiries });
  });

  app.delete('/api/inquiries/:id', requireAuth, (req, res) => {
    const id = String(req.params.id || '').trim();
    const idx = store.inquiries.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    store.inquiries.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // ---- Owner-Only Custom User Management Table Endpoints ----
  app.get('/api/users', requireOwner, (_req, res) => {
    const list: PublicUser[] = [];
    if (HAS_ENV_OWNER) {
      list.push(envOwnerPublicUser());
    }
    for (const u of store.users) {
      list.push(sanitizeUser(u));
    }
    res.json({ users: list });
  });

  app.post('/api/users', requireOwner, (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const displayName = typeof body?.displayName === 'string' ? body.displayName.trim().slice(0, 80) : '';
    const roleRaw = typeof body?.role === 'string' ? body.role : 'admin';

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Username must be 3–120 characters (letters, numbers, @, ., _, +, or -).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (!VALID_ROLES.has(roleRaw)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    if ((HAS_ENV_OWNER && username === ENV_ADMIN_USERNAME) || store.users.some((u) => u.username === username)) {
      res.status(409).json({ error: 'That username already exists.' });
      return;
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
    saveStore(store);
    res.status(201).json({ user: sanitizeUser(user) });
  });

  app.patch('/api/users/:id', requireOwner, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || '').trim();
    const user = store.users.find((u) => u.id === id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    let revokeTokens = false;

    if (typeof body?.displayName === 'string') {
      user.displayName = body.displayName.trim().slice(0, 80) || user.username;
    }

    if (typeof body?.role === 'string') {
      if (!VALID_ROLES.has(body.role)) {
        res.status(400).json({ error: 'Invalid role.' });
        return;
      }
      const nextRole = body.role as UserRole;
      if (user.role === 'owner' && nextRole !== 'owner' && !HAS_ENV_OWNER && countActiveDbOwners() <= 1) {
        res.status(400).json({ error: 'Cannot demote the last active owner.' });
        return;
      }
      if (nextRole !== user.role) {
        user.role = nextRole;
        revokeTokens = true;
      }
    }

    if (typeof body?.active === 'boolean') {
      if (!body.active && req.session?.sub === user.id) {
        res.status(400).json({ error: 'You cannot disable your own account while signed in.' });
        return;
      }
      if (!body.active && user.role === 'owner' && user.active && !HAS_ENV_OWNER && countActiveDbOwners() <= 1) {
        res.status(400).json({ error: 'Cannot disable the last active owner.' });
        return;
      }
      if (body.active !== user.active) {
        user.active = body.active;
        revokeTokens = true;
      }
    }

    if (typeof body?.password === 'string' && body.password.length > 0) {
      if (body.password.length < 6 || body.password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      user.passwordHash = hashPassword(body.password);
      revokeTokens = true;
    }

    if (revokeTokens) {
      user.tokenVersion += 1;
    }
    user.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.delete('/api/users/:id', requireOwner, (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id || '').trim();
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const target = store.users[idx];
    if (req.session?.sub === target.id) {
      res.status(400).json({ error: 'You cannot delete your own account while signed in.' });
      return;
    }
    if (target.role === 'owner' && target.active && !HAS_ENV_OWNER && countActiveDbOwners() <= 1) {
      res.status(400).json({ error: 'Cannot delete the last active owner.' });
      return;
    }
    store.users.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // Catch-all JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ---- Frontend Serving ----
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dewada Green server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
