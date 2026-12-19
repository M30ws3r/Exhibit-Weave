import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

/**
 * Partner API keys for the optional public API (companion web/mobile app).
 * ExhibitWeave has no passwords of its own — people sign in with their Atlassian
 * account — so the only shared secrets are these keys. They are shown once,
 * then stored only as bcrypt hashes.
 *
 * Format: ew_<12 hex key id>_<43 char base64url secret>. The id is a lookup handle,
 * not a secret; the 256-bit secret is what bcrypt protects.
 *
 * bcrypt is deliberately slow, which turns every guess into CPU work for us too.
 * To stop that becoming a denial-of-service lever: malformed and unknown keys are
 * rejected before any hashing, and a key id is locked after repeated failures.
 */

export const BCRYPT_COST = 12;
export const MAX_FAILURES = 5;
export const LOCK_MINUTES = 15;
const KEY_RE = /^ew_([0-9a-f]{12})_([A-Za-z0-9_-]{43})$/;

export interface ApiKeyRecord {
  keyId: string;
  hash: string;
  scopes: Array<'forecast:read'>;
  createdBy: string;
  createdAt: string;
  revoked: boolean;
  failures?: number;
  lockedUntil?: string;
}

export interface ApiKeyStore {
  get(keyId: string): Promise<ApiKeyRecord | undefined>;
  put(rec: ApiKeyRecord): Promise<void>;
}

export async function issueApiKey(store: ApiKeyStore, createdBy: string): Promise<{ apiKey: string; keyId: string }> {
  const keyId = randomBytes(6).toString('hex');
  const secret = randomBytes(32).toString('base64url');
  const hash = await bcrypt.hash(secret, BCRYPT_COST);
  await store.put({ keyId, hash, scopes: ['forecast:read'], createdBy, createdAt: new Date().toISOString(), revoked: false, failures: 0 });
  return { apiKey: `ew_${keyId}_${secret}`, keyId };
}

export type VerifyOutcome =
  | { ok: true; record: ApiKeyRecord }
  | { ok: false; reason: 'malformed' | 'unknown' | 'revoked' | 'locked' | 'mismatch'; keyId?: string };

export async function checkApiKey(store: ApiKeyStore, presented: string | undefined, now = new Date()): Promise<VerifyOutcome> {
  const m = presented ? KEY_RE.exec(presented.replace(/^Bearer\s+/i, '').trim()) : null;
  if (!m) return { ok: false, reason: 'malformed' };
  const keyId = m[1]!;
  const secret = m[2]!;
  const rec = await store.get(keyId);
  if (!rec) return { ok: false, reason: 'unknown', keyId };
  if (rec.revoked) return { ok: false, reason: 'revoked', keyId };
  if (rec.lockedUntil && new Date(rec.lockedUntil) > now) return { ok: false, reason: 'locked', keyId };

  if (await bcrypt.compare(secret, rec.hash)) {
    if (rec.failures || rec.lockedUntil) await store.put({ ...rec, failures: 0, lockedUntil: undefined });
    return { ok: true, record: rec };
  }
  const failures = (rec.failures ?? 0) + 1;
  const locked = failures >= MAX_FAILURES;
  await store.put({
    ...rec,
    failures: locked ? 0 : failures,
    lockedUntil: locked ? new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString() : rec.lockedUntil,
  });
  return { ok: false, reason: 'mismatch', keyId };
}

export async function verifyApiKey(store: ApiKeyStore, presented: string | undefined): Promise<ApiKeyRecord | undefined> {
  const r = await checkApiKey(store, presented);
  return r.ok ? r.record : undefined;
}
