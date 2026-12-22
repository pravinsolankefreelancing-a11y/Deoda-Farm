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

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createLocalFileAdapter(): StoreAdapter {
  let memoryCache: DataStore | null = null;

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
      console.error('Failed to read store.json; initializing empty store:', err);
      return createEmptyStore();
    }
  };

  const writeToDisk = (next: DataStore): void => {
    ensureDataDir();
    const tmpPath = path.resolve(DATA_DIR, `.store.${process.pid}.${Date.now()}.tmp`);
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
      memoryCache = next;
      writeToDisk(next);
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
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : undefined) ||
      req.socket.remoteAddress ||
      'unknown';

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
