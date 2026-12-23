import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import {
  createEmptyStore,
  handleApiRequest,
  normalizeStore,
  type DataStore,
  type StoredInquiry,
  type StoreAdapter,
} from '../../shared/apiCore.ts';

const STORE_KEY = 'app-store';
const SECRET_KEY = 'signing-secret';
const INQUIRY_PREFIX = 'inq/';
const MAX_ETAG_RETRIES = 6;

function safeRateKey(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 32);
}

function createNetlifyAdapter(): StoreAdapter {
  const dataStore = getStore({ name: 'dewada-green-data', consistency: 'strong' });
  const inquiryStore = getStore({ name: 'dewada-green-inquiries', consistency: 'strong' });
  const rateStore = getStore({ name: 'dewada-green-ratelimit', consistency: 'strong' });
  const secretStore = getStore({ name: 'dewada-green-secrets', consistency: 'strong' });

  const loadCore = async (): Promise<DataStore> => {
    const existing = await dataStore.get(STORE_KEY, { type: 'json' });
    if (!existing) {
      const empty = createEmptyStore();
      await dataStore.setJSON(STORE_KEY, empty);
      return empty;
    }
    return normalizeStore(existing);
  };

  return {
    async load(): Promise<DataStore> {
      return loadCore();
    },
    async save(next: DataStore): Promise<void> {
      await dataStore.setJSON(STORE_KEY, next);
    },
    async mutate<T>(fn: (store: DataStore) => Promise<T> | T): Promise<T> {
      for (let attempt = 0; attempt < MAX_ETAG_RETRIES; attempt++) {
        const res = await dataStore.getWithMetadata(STORE_KEY, { type: 'json' });
        const store = res?.data ? normalizeStore(res.data) : createEmptyStore();
        const result = await fn(store);
        if (res?.etag) {
          const writeRes = await dataStore.setJSON(STORE_KEY, store, { onlyIfMatch: res.etag });
          if (writeRes.modified) {
            return result;
          }
          // Lost ETag race; retry with fresh data.
          continue;
        }
        const writeRes = await dataStore.setJSON(STORE_KEY, store, { onlyIfNew: true });
        if (writeRes.modified) {
          return result;
        }
      }
      throw new Error('Could not complete update due to concurrent modifications. Please retry.');
    },
    async saveInquiry(record: StoredInquiry): Promise<void> {
      await inquiryStore.setJSON(`${INQUIRY_PREFIX}${record.id}`, record);
    },
    async deleteInquiry(id: string): Promise<boolean> {
      const key = `${INQUIRY_PREFIX}${id}`;
      const existing = await inquiryStore.get(key, { type: 'json' });
      if (existing) {
        await inquiryStore.delete(key);
        return true;
      }
      // Check legacy embedded store.inquiries array
      let removed = false;
      await this.mutate?.((s) => {
        const idx = s.inquiries.findIndex((i) => i.id === id);
        if (idx !== -1) {
          s.inquiries.splice(idx, 1);
          removed = true;
        }
      });
      return removed;
    },
    async listInquiries(): Promise<StoredInquiry[]> {
      const [core, listed] = await Promise.all([
        loadCore(),
        inquiryStore.list({ prefix: INQUIRY_PREFIX }),
      ]);
      const byId = new Map<string, StoredInquiry>();
      for (const legacy of core.inquiries) {
        byId.set(legacy.id, legacy);
      }
      const blobs = await Promise.all(
        listed.blobs.map((b) => inquiryStore.get(b.key, { type: 'json' }).catch(() => null))
      );
      for (const rec of blobs) {
        if (rec && typeof rec === 'object' && 'id' in rec) {
          const typed = rec as StoredInquiry;
          byId.set(typed.id, typed);
        }
      }
      return Array.from(byId.values()).sort((a, b) => (b.createdAtMillis || 0) - (a.createdAtMillis || 0));
    },
    async checkRateLimit(key: string, maxAttempts: number): Promise<boolean> {
      const entry = (await rateStore.get(safeRateKey(key), { type: 'json' })) as
        | { count?: number; resetAt?: number }
        | null;
      if (!entry || typeof entry.resetAt !== 'number' || entry.resetAt <= Date.now()) {
        return false;
      }
      return (entry.count ?? 0) >= maxAttempts;
    },
    async recordRateHit(key: string, windowMs: number): Promise<void> {
      const rk = safeRateKey(key);
      const now = Date.now();
      const entry = (await rateStore.get(rk, { type: 'json' })) as
        | { count?: number; resetAt?: number }
        | null;
      if (!entry || typeof entry.resetAt !== 'number' || entry.resetAt <= now) {
        await rateStore.setJSON(rk, { count: 1, resetAt: now + windowMs });
      } else {
        await rateStore.setJSON(rk, { count: (entry.count ?? 0) + 1, resetAt: entry.resetAt });
      }
    },
    async clearRateLimit(key: string): Promise<void> {
      await rateStore.delete(safeRateKey(key));
    },
    async getSigningSecret(): Promise<string> {
      const envSecret = process.env.SESSION_SECRET?.trim();
      if (envSecret && envSecret.length >= 16) {
        return envSecret;
      }
      const existing = await secretStore.get(SECRET_KEY, { type: 'text' });
      if (existing && existing.length >= 32) {
        return existing;
      }
      const generated = crypto.randomBytes(32).toString('hex');
      await secretStore.set(SECRET_KEY, generated);
      return generated;
    },
  };
}

export default async function handler(req: Request): Promise<Response> {
  const clientIp =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  return handleApiRequest(req, createNetlifyAdapter(), clientIp);
}

export const config = {
  path: '/api/*',
};
