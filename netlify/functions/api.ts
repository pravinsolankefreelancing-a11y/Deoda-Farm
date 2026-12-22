import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import {
  createEmptyStore,
  handleApiRequest,
  normalizeStore,
  type DataStore,
  type StoreAdapter,
} from '../../shared/apiCore.ts';

const STORE_KEY = 'app-store';
const SECRET_KEY = 'signing-secret';

function createNetlifyAdapter(): StoreAdapter {
  const dataStore = getStore({ name: 'dewada-green-data', consistency: 'strong' });
  const secretStore = getStore({ name: 'dewada-green-secrets', consistency: 'strong' });

  return {
    async load(): Promise<DataStore> {
      const existing = await dataStore.get(STORE_KEY, { type: 'json' });
      if (!existing) {
        const empty = createEmptyStore();
        await dataStore.setJSON(STORE_KEY, empty);
        return empty;
      }
      return normalizeStore(existing);
    },
    async save(next: DataStore): Promise<void> {
      await dataStore.setJSON(STORE_KEY, next);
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
