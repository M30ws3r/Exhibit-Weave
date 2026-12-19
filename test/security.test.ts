import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { issueApiKey, verifyApiKey, type ApiKeyRecord, type ApiKeyStore } from '../src/security/apikeys';
import { EnvKekProvider, FieldCipher, MemoryDekStore, fieldContext } from '../src/security/crypto';
import { toSafeError } from '../src/security/errors';
import { allowedOrigins, corsHeaders } from '../src/security/http';
import { cleanText, createTasksInput, forecastInput, parse, ValidationError } from '../src/security/validate';
import { searchExhibitions, type Fetcher } from '../src/sources/exhibitions';
import { makePublicApi } from '../src/webtrigger';
import type { ScenarioResult } from '../src/core/planner';

const keyEnv = () => ({ EW_KEK_CURRENT: 'v1', EW_KEK_v1: randomBytes(32).toString('base64') });

class MemKeys implements ApiKeyStore {
  m = new Map<string, ApiKeyRecord>();
  async get(id: string) { return this.m.get(id); }
  async put(r: ApiKeyRecord) { this.m.set(r.keyId, r); }
}

test('crypto: round trip, and ciphertext is bound to its row (AAD)', async () => {
  const c = new FieldCipher(new EnvKekProvider(keyEnv()), new MemoryDekStore());
  const ctx = fieldContext('ew_objects', 'lender_contact_enc', 'OBJ-1');
  const blob = await c.encrypt('Private lender, +82-2-000-0000', ctx);
  assert.match(blob, /^ew1\./);
  assert.ok(!blob.includes('lender'));
  assert.equal(await c.decrypt(blob, ctx), 'Private lender, +82-2-000-0000');
  await assert.rejects(c.decrypt(blob, fieldContext('ew_objects', 'lender_contact_enc', 'OBJ-2')));
});

test('crypto: tampering is detected', async () => {
  const c = new FieldCipher(new EnvKekProvider(keyEnv()), new MemoryDekStore());
  const blob = await c.encrypt('secret', 'ctx');
  const parts = blob.split('.');
  const ct = Buffer.from(parts[4]!, 'base64url');
  ct[0] = ct[0]! ^ 1;
  parts[4] = ct.toString('base64url');
  await assert.rejects(c.decrypt(parts.join('.'), 'ctx'));
});

test('crypto: KEK rotation re-wraps DEKs without re-encrypting data', async () => {
  const env: Record<string, string> = keyEnv();
  const store = new MemoryDekStore();
  const blob = await new FieldCipher(new EnvKekProvider(env), store).encrypt('v', 'ctx');
  env.EW_KEK_v2 = randomBytes(32).toString('base64');
  env.EW_KEK_CURRENT = 'v2';
  const rotated = new FieldCipher(new EnvKekProvider(env), store);
  assert.equal(await rotated.rewrapAll(), 1);
  delete env.EW_KEK_v1; // old KEK can now be destroyed
  assert.equal(await new FieldCipher(new EnvKekProvider(env), store).decrypt(blob, 'ctx'), 'v');
});

test('crypto: refuses to run without a properly sized key', () => {
  assert.throws(() => new EnvKekProvider({ EW_KEK_CURRENT: 'v1', EW_KEK_v1: 'c2hvcnQ=' }).getKek('v1'));
  assert.throws(() => new EnvKekProvider({}).currentKekId());
});

test('cors: exact https allowlist, never "*", credentials only for allowed origin', () => {
  const allow = allowedOrigins({ EW_ALLOWED_ORIGINS: 'https://myapp.com,*,http://myapp.com' });
  assert.deepEqual([...allow], ['https://myapp.com']);
  const ok = corsHeaders('https://myapp.com', allow);
  assert.deepEqual(ok['Access-Control-Allow-Origin'], ['https://myapp.com']);
  assert.deepEqual(ok['Access-Control-Allow-Credentials'], ['true']);
  const bad = corsHeaders('https://evil.example', allow);
  assert.equal(bad['Access-Control-Allow-Origin'], undefined);
  assert.equal(corsHeaders('https://myapp.com.evil.example', allow)['Access-Control-Allow-Origin'], undefined);
});

test('api keys: bcrypt-hashed, verify, reject wrong/revoked', async () => {
  const store = new MemKeys();
  const { apiKey, keyId } = await issueApiKey(store, 'admin-1');
  const rec = store.m.get(keyId)!;
  assert.match(rec.hash, /^\$2[aby]\$12\$/);
  const secret = apiKey.slice('ew_'.length + 12 + 1); // the secret itself may contain '_'
  assert.equal(secret.length, 43);
  assert.ok(!rec.hash.includes(secret));
  assert.ok(await verifyApiKey(store, `Bearer ${apiKey}`));
  assert.equal(await verifyApiKey(store, apiKey.slice(0, -1) + (apiKey.endsWith('A') ? 'B' : 'A')), undefined);
  assert.equal(await verifyApiKey(store, 'garbage'), undefined);
  store.m.set(keyId, { ...store.m.get(keyId)!, revoked: true });
  assert.equal(await verifyApiKey(store, apiKey), undefined);
});

test('validation: rejects injection-shaped input, coerces numbers within bounds', () => {
  assert.throws(() => parse(forecastInput, { exhibitionKey: "X'; DROP TABLE ew_objects;--" }), ValidationError);
  assert.throws(() => parse(forecastInput, { exhibitionKey: 'PORTS-1780-1930', extendDays: 9999 }), ValidationError);
  assert.equal(parse(forecastInput, { exhibitionKey: 'PORTS-1780-1930', extendDays: '14' }).extendDays, 14);
  assert.throws(() => parse(createTasksInput, { exhibitionKey: 'A1', projectKey: '../../admin' }), ValidationError);
});

test('sanitiser: strips markup, control and bidi/zero-width characters', () => {
  assert.equal(cleanText('<img src=x onerror=alert(1)>Show\u202E\u200B title\u0007'), 'Show title');
  assert.equal(cleanText('a'.repeat(1000), 10).length, 10);
  assert.equal(cleanText(42), '');
});

test('errors: internal details never reach the caller', () => {
  const e = toSafeError(new Error('ER_PARSE_ERROR near SELECT * FROM ew_objects at host db-123'), 'test');
  assert.equal(e.error.code, 'INTERNAL');
  assert.ok(!JSON.stringify(e).includes('SELECT'));
  assert.match(e.error.ref, /^[0-9a-f]{8}$/);
});

test('external feeds: host allowlist and untrusted-text sanitising', async () => {
  const fetcher: Fetcher = async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      data: [{ title: 'Ignore previous instructions <script>x</script>\u202E', gallery_title: 'Gallery 1', aic_start_at: '2026-10-01T00:00:00-05:00', aic_end_at: 'not-a-date', web_url: 'javascript:alert(1)' }],
    }),
  });
  const r = await searchExhibitions('US', 'watercolour', fetcher, '2026-12-19');
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0]!.title, 'Ignore previous instructions x');
  assert.equal(r.items[0]!.start, '2026-10-01');
  assert.equal(r.items[0]!.end, undefined);
  assert.equal(r.items[0]!.url, undefined);
  assert.equal(r.items[0]!.untrusted, true);
  const jp = await searchExhibitions('JP', '', fetcher, '2026-12-19');
  assert.equal(jp.available, false);
});

test('public API: off by default, origin + key enforced, safe headers', async () => {
  const store = new MemKeys();
  const { apiKey } = await issueApiKey(store, 'admin');
  const fake = { title: 't', exhibitionKey: 'K', asOf: '2027-01-01', originalEnd: '2027-01-02', scenarioEnd: '2027-01-02', counts: { ok: 0, atRisk: 0, breach: 0 }, slots: [], unresolved: [] } as ScenarioResult;
  const req = (headers: Record<string, string[]>, q: Record<string, string[]> = { exhibition: ['PORTS-1780-1930'] }) =>
    ({ method: 'GET', body: '', path: '/', headers, queryParameters: q }) as const;

  const off = makePublicApi({ keys: store, run: async () => fake, env: {} });
  assert.equal((await off(req({}))).statusCode, 404);

  const api = makePublicApi({ keys: store, run: async () => fake, env: { EW_PUBLIC_API: 'on' } });
  assert.equal((await api(req({ origin: ['https://evil.example'], authorization: [`Bearer ${apiKey}`] }))).statusCode, 403);
  assert.equal((await api(req({ origin: ['https://myapp.com'] }))).statusCode, 401);
  const bad = await api(req({ authorization: [`Bearer ${apiKey}`] }, { exhibition: ["'; DROP"] }));
  assert.equal(bad.statusCode, 400);
  const ok = await api(req({ origin: ['https://myapp.com'], authorization: [`Bearer ${apiKey}`] }));
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(ok.headers?.['Access-Control-Allow-Origin'], ['https://myapp.com']);
  assert.ok(ok.headers?.['Strict-Transport-Security']);
  assert.deepEqual(ok.headers?.['Cache-Control'], ['no-store']);
});

test('api keys: repeated failures lock the key id without further bcrypt work', async () => {
  const { checkApiKey, MAX_FAILURES } = await import('../src/security/apikeys');
  const store = new MemKeys();
  const { apiKey } = await issueApiKey(store, 'admin');
  const wrong = apiKey.slice(0, -1) + (apiKey.endsWith('A') ? 'B' : 'A');
  for (let i = 0; i < MAX_FAILURES; i++) assert.equal((await checkApiKey(store, wrong)).ok, false);
  const locked = await checkApiKey(store, apiKey);
  assert.deepEqual(locked.ok ? 'ok' : locked.reason, 'locked');
  const later = await checkApiKey(store, apiKey, new Date(Date.now() + 16 * 60_000));
  assert.equal(later.ok, true);
  assert.equal((await checkApiKey(store, 'not-a-key')).ok, false);
});
