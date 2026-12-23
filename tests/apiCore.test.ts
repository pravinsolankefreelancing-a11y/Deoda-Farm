import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SETTINGS,
  handleApiRequest,
  type DataStore,
  type StoreAdapter,
  type StoredInquiry,
} from '../shared/apiCore.ts';

function createMemoryStore(): StoreAdapter & { data: DataStore } {
  let state: DataStore = {
    users: [],
    plots: {},
    settings: { ...DEFAULT_SETTINGS },
    inquiries: [],
  };
  const rates = new Map<string, number[]>();

  const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

  return {
    get data() {
      return state;
    },
    async load() {
      return clone(state);
    },
    async save(next: DataStore) {
      state = clone(next);
    },
    async mutate<T>(fn: (draft: DataStore) => T | Promise<T>) {
      const draft = clone(state);
      const result = await fn(draft);
      state = draft;
      return result;
    },
    async saveInquiry(inq: StoredInquiry) {
      const idx = state.inquiries.findIndex((i) => i.id === inq.id);
      if (idx >= 0) state.inquiries[idx] = clone(inq);
      else state.inquiries.unshift(clone(inq));
    },
    async deleteInquiry(id: string) {
      const before = state.inquiries.length;
      state.inquiries = state.inquiries.filter((i) => i.id !== id);
      return state.inquiries.length < before;
    },
    async listInquiries() {
      return clone(state.inquiries).sort((a, b) => b.createdAtMillis - a.createdAtMillis);
    },
    async checkRateLimit(key: string, maxAttempts: number, windowMs: number) {
      const now = Date.now();
      const hits = (rates.get(key) ?? []).filter((t) => now - t < windowMs);
      rates.set(key, hits);
      return hits.length >= maxAttempts;
    },
    async recordRateHit(key: string, windowMs: number) {
      const now = Date.now();
      const hits = (rates.get(key) ?? []).filter((t) => now - t < windowMs);
      hits.push(now);
      rates.set(key, hits);
    },
    async clearRateLimit(key: string) {
      rates.delete(key);
    },
    async getSigningSecret() {
      return process.env.SESSION_SECRET || 'test-signing-secret-1234567890';
    },
  };
}

function makeReq(path: string, method = 'GET', body?: unknown, headers?: Record<string, string>) {
  return new Request(`http://localhost:3000${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(headers || {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  return fn().finally(() => {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  });
}

test('rejects invalid plot IDs and non-numeric phone numbers', async () => {
  const store = createMemoryStore();
  const badPlot = await handleApiRequest(
    makeReq('/api/inquiries', 'POST', {
      plotId: '999',
      plotNumber: '999',
      name: 'Test Buyer',
      phone: '+91 9876543210',
    }),
    store,
    '10.0.0.1'
  );
  assert.equal(badPlot.status, 400);

  const badPhone = await handleApiRequest(
    makeReq('/api/inquiries', 'POST', {
      plotId: '01',
      plotNumber: '01',
      name: 'Test Buyer',
      phone: 'abcdefg',
    }),
    store,
    '10.0.0.2'
  );
  assert.equal(badPhone.status, 400);
});

test('silently ignores honeypot spam submissions', async () => {
  const store = createMemoryStore();
  const res = await handleApiRequest(
    makeReq('/api/inquiries', 'POST', {
      plotId: '01',
      plotNumber: '01',
      name: 'Spam Bot',
      phone: '+91 9876543210',
      website: 'https://spam.example.com',
    }),
    store,
    '10.0.0.3'
  );
  assert.equal(res.status, 201);
  assert.equal(store.data.inquiries.length, 0);
});

test('strips private plot notes from public state and exposes them on authenticated admin plots', async () => {
  const store = createMemoryStore();
  await withEnv(
    {
      ADMIN_USERNAME: 'owner@example.com',
      ADMIN_PASSWORD: 'StrongPassword#2026',
      SESSION_SECRET: 'test-secret-key-123456',
    },
    async () => {
      const loginRes = await handleApiRequest(
        makeReq('/api/auth/login', 'POST', {
          username: 'owner@example.com',
          password: 'StrongPassword#2026',
        }),
        store,
        '10.0.0.4'
      );
      assert.equal(loginRes.status, 200);
      const { token } = (await loginRes.json()) as { token: string };

      const saveRes = await handleApiRequest(
        makeReq(
          '/api/plots/01',
          'PUT',
          { status: 'available', ratePerSqFt: 1850, notes: 'VIP internal negotiation note' },
          { authorization: `Bearer ${token}` }
        ),
        store,
        '10.0.0.4'
      );
      assert.equal(saveRes.status, 200);

      const pubRes = await handleApiRequest(makeReq('/api/public/state'), store, '10.0.0.5');
      assert.equal(pubRes.status, 200);
      const pubData = (await pubRes.json()) as { plots: Record<string, { notes?: string }> };
      assert.equal(pubData.plots['01'].notes, undefined);

      const adminRes = await handleApiRequest(
        makeReq('/api/admin/plots', 'GET', undefined, { authorization: `Bearer ${token}` }),
        store,
        '10.0.0.4'
      );
      assert.equal(adminRes.status, 200);
      const adminData = (await adminRes.json()) as { plots: Record<string, { notes?: string }> };
      assert.equal(adminData.plots['01'].notes, 'VIP internal negotiation note');
    }
  );
});

test('concurrent inquiries do not overwrite each other', async () => {
  const store = createMemoryStore();
  const responses = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      handleApiRequest(
        makeReq('/api/inquiries', 'POST', {
          plotId: '01',
          plotNumber: '01',
          name: `Buyer ${idx + 1}`,
          phone: `+91 987654321${idx}`,
        }),
        store,
        `10.0.1.${idx + 1}`
      )
    )
  );
  for (const res of responses) {
    assert.equal(res.status, 201);
  }
  assert.equal(store.data.inquiries.length, 5);
});

test('enforces 10-character minimum password and revokes env-owner sessions on password change', async () => {
  const store = createMemoryStore();
  const shortRes = await handleApiRequest(
    makeReq('/api/auth/setup', 'POST', {
      username: 'owner@example.com',
      password: 'short',
    }),
    store,
    '10.0.2.1'
  );
  assert.equal(shortRes.status, 400);

  let oldToken = '';
  await withEnv(
    {
      ADMIN_USERNAME: 'owner@example.com',
      ADMIN_PASSWORD: 'FirstPassword#2026',
      SESSION_SECRET: 'test-secret-key-123456',
    },
    async () => {
      const loginRes = await handleApiRequest(
        makeReq('/api/auth/login', 'POST', {
          username: 'owner@example.com',
          password: 'FirstPassword#2026',
        }),
        store,
        '10.0.2.2'
      );
      assert.equal(loginRes.status, 200);
      oldToken = ((await loginRes.json()) as { token: string }).token;
      const okMe = await handleApiRequest(
        makeReq('/api/auth/me', 'GET', undefined, { authorization: `Bearer ${oldToken}` }),
        store,
        '10.0.2.2'
      );
      assert.equal(okMe.status, 200);
    }
  );

  await withEnv(
    {
      ADMIN_USERNAME: 'owner@example.com',
      ADMIN_PASSWORD: 'RotatedPassword#2027',
      SESSION_SECRET: 'test-secret-key-123456',
    },
    async () => {
      const revokedMe = await handleApiRequest(
        makeReq('/api/auth/me', 'GET', undefined, { authorization: `Bearer ${oldToken}` }),
        store,
        '10.0.2.2'
      );
      assert.equal(revokedMe.status, 401);
    }
  );
});

test('saves inquiry before GHL sync and reports partial status when tags/note fail', async () => {
  const store = createMemoryStore();
  const originalFetch = globalThis.fetch;
  let inquirySavedBeforeFetch = false;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (store.data.inquiries.length === 1 && store.data.inquiries[0].ghlSyncStatus === 'pending') {
      inquirySavedBeforeFetch = true;
    }
    if (url.includes('/contacts/upsert')) {
      return new Response(JSON.stringify({ contact: { id: 'ghl_123' } }), { status: 200 });
    }
    if (url.includes('/tags')) {
      return new Response(JSON.stringify({ error: 'tag boom' }), { status: 500 });
    }
    if (url.includes('/notes')) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    await withEnv({ GHL_API_KEY: 'test-key', GHL_LOCATION_ID: 'loc-1' }, async () => {
      const res = await handleApiRequest(
        makeReq('/api/inquiries', 'POST', {
          plotId: '02',
          plotNumber: '02',
          name: 'CRM Buyer',
          phone: '+91 9876500001',
        }),
        store,
        '10.0.3.1'
      );
      assert.equal(res.status, 201);
      assert.equal(inquirySavedBeforeFetch, true);
      assert.equal(store.data.inquiries[0].ghlSyncStatus, 'partial');
      assert.equal(store.data.inquiries[0].ghlContactId, 'ghl_123');
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('blocks inquiries for already sold plots (default-sold and admin-marked sold)', async () => {
  const store = createMemoryStore();
  // Default-sold plot '06'
  const defaultSoldRes = await handleApiRequest(
    makeReq('/api/inquiries', 'POST', {
      plotId: '06',
      plotNumber: '06',
      name: 'Buyer One',
      phone: '+91 9876543210',
    }),
    store,
    '10.0.4.1'
  );
  assert.equal(defaultSoldRes.status, 409);
  assert.equal(store.data.inquiries.length, 0);

  // Admin marks '03' sold, inquiry rejected; admin reopens '06' to available, inquiry accepted
  await withEnv(
    {
      ADMIN_USERNAME: 'owner@example.com',
      ADMIN_PASSWORD: 'StrongPassword#2026',
      SESSION_SECRET: 'test-secret-key-123456',
    },
    async () => {
      const loginRes = await handleApiRequest(
        makeReq('/api/auth/login', 'POST', {
          username: 'owner@example.com',
          password: 'StrongPassword#2026',
        }),
        store,
        '10.0.4.2'
      );
      const { token } = (await loginRes.json()) as { token: string };

      await handleApiRequest(
        makeReq(
          '/api/plots/03',
          'PUT',
          { status: 'sold', ratePerSqFt: 1850 },
          { authorization: `Bearer ${token}` }
        ),
        store,
        '10.0.4.2'
      );
      const markedSoldRes = await handleApiRequest(
        makeReq('/api/inquiries', 'POST', {
          plotId: '03',
          plotNumber: '03',
          name: 'Buyer Two',
          phone: '+91 9876543211',
        }),
        store,
        '10.0.4.3'
      );
      assert.equal(markedSoldRes.status, 409);

      await handleApiRequest(
        makeReq(
          '/api/plots/06',
          'PUT',
          { status: 'available', ratePerSqFt: 1850 },
          { authorization: `Bearer ${token}` }
        ),
        store,
        '10.0.4.2'
      );
      const reopenedRes = await handleApiRequest(
        makeReq('/api/inquiries', 'POST', {
          plotId: '06',
          plotNumber: '06',
          name: 'Buyer Three',
          phone: '+91 9876543212',
        }),
        store,
        '10.0.4.4'
      );
      assert.equal(reopenedRes.status, 201);
      assert.equal(store.data.inquiries.length, 1);
    }
  );
});
