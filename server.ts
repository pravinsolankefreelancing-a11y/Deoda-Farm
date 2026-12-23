import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  createEmptyStore,
  handleApiRequest,
  normalizeStore,
  type DataStore,
  type StoreAdapter,
} from './shared/apiCore.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const LOCAL_SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const BLOCKED_PATH_RE =
  /^\/(?:data(?:\/|$)|shared(?:\/|$)|netlify(?:\/|$)|server\.ts$|\.env|\.git|bun\.lock|package(?:-lock)?\.json$|tsconfig\.json$|vite\.config\.ts$|firebase-applet-config\.json$|firebase-blueprint\.json$|firestore\.rules$)/i;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function createLocalFileAdapter(): StoreAdapter {
  let memoryCache: DataStore | null = null;
  let writeChain: Promise<unknown> = Promise.resolve();

  const withLock = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = writeChain.then(fn, fn);
    writeChain = next.catch(() => undefined);
    return next;
  };

  const readFromDisk = (): DataStore => {
    ensureDataDir();
    if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createEmptyStore();
      writeToDisk(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      return normalizeStore(JSON.parse(raw));
    } catch (err) {
      // Never silently overwrite a corrupt store.json with an empty store.
      const backupPath = path.resolve(DATA_DIR, `store.corrupt.${Date.now()}.json`);
      try {
        if (backupPath.startsWith(DATA_DIR + path.sep)) {
          fs.copyFileSync(STORE_PATH, backupPath);
        }
      } catch {
        // ignore backup error; still refuse to wipe live data
      }
      console.error('CRITICAL: Failed to parse store.json; refusing to overwrite with empty store:', err);
      throw new Error('Data store is corrupted. Refusing to overwrite live data.');
    }
  };

  const writeToDisk = (next: DataStore): void => {
    ensureDataDir();
    const tmpPath = path.resolve(DATA_DIR, `.store.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, STORE_PATH);
  };

  return {
    async load(): Promise<DataStore> {
      if (!memoryCache) {
        memoryCache = readFromDisk();
      }
      return memoryCache;
    },
    async save(next: DataStore): Promise<void> {
      await withLock(async () => {
        memoryCache = next;
        writeToDisk(next);
      });
    },
    async mutate<T>(fn: (store: DataStore) => Promise<T> | T): Promise<T> {
      return withLock(async () => {
        if (!memoryCache) {
          memoryCache = readFromDisk();
        }
        const result = await fn(memoryCache);
        writeToDisk(memoryCache);
        return result;
      });
    },
    async getSigningSecret(): Promise<string> {
      return LOCAL_SESSION_SECRET;
    },
  };
}

async function start() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.text({ type: '*/*', limit: '256kb' }));

  // Explicitly block direct HTTP access to server files, data/store.json, dotfiles, and config JSON.
  app.use((req, res, next) => {
    let pathname = req.path || '/';
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      res.status(400).send('Bad Request');
      return;
    }
    if (pathname.includes('..') || BLOCKED_PATH_RE.test(pathname)) {
      res.status(404).send('Not Found');
      return;
    }
    next();
  });

  const adapter = createLocalFileAdapter();

  app.use('/api', async (req, res) => {
    const protocol = req.protocol || 'http';
    const host = req.headers.host || `127.0.0.1:${PORT}`;
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;

    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      const lower = k.toLowerCase();
      if (lower === 'content-length' || lower === 'transfer-encoding') continue;
      if (typeof v === 'string') headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(', '));
    }

    const method = req.method.toUpperCase();
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const body = hasBody && typeof req.body === 'string' && req.body.length > 0 ? req.body : undefined;

    const webReq = new Request(fullUrl, { method, headers, body });
    // Use Express req.ip (respects trust proxy=1) instead of trusting raw client X-Forwarded-For directly.
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

    const webRes = await handleApiRequest(webReq, adapter, clientIp);
    res.status(webRes.status);
    webRes.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    res.send(await webRes.text());
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny' }));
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
