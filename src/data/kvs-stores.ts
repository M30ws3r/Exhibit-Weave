import { kvs } from '@forge/kvs';
import type { ApiKeyRecord, ApiKeyStore } from '../security/apikeys';
import { EnvKekProvider, FieldCipher, type DekStore, type WrappedDek } from '../security/crypto';

/** Wrapped DEKs and API-key hashes live in Forge KVS *secret* storage (encrypted, not queryable). */

const DEK_INDEX = 'ew:dek:index';
const DEK_CURRENT = 'ew:dek:current';

export class KvsDekStore implements DekStore {
  async getCurrentId() {
    return kvs.getSecret<string>(DEK_CURRENT);
  }
  async setCurrentId(id: string) {
    await kvs.setSecret(DEK_CURRENT, id);
  }
  async get(id: string) {
    return kvs.getSecret<WrappedDek>(`ew:dek:${id}`);
  }
  async put(rec: WrappedDek) {
    await kvs.setSecret(`ew:dek:${rec.dekId}`, rec);
    const index = (await kvs.getSecret<string[]>(DEK_INDEX)) ?? [];
    if (!index.includes(rec.dekId)) await kvs.setSecret(DEK_INDEX, [...index, rec.dekId]);
  }
  async list() {
    const index = (await kvs.getSecret<string[]>(DEK_INDEX)) ?? [];
    const recs = await Promise.all(index.map((id) => this.get(id)));
    return recs.filter((r): r is WrappedDek => Boolean(r));
  }
}

export class KvsApiKeyStore implements ApiKeyStore {
  async get(keyId: string) {
    return kvs.getSecret<ApiKeyRecord>(`ew:apikey:${keyId}`);
  }
  async put(rec: ApiKeyRecord) {
    await kvs.setSecret(`ew:apikey:${rec.keyId}`, rec);
  }
}

/** Returns a cipher only when the KEK is configured; callers must fail closed (never store plaintext). */
export function cipherOrUndefined(): FieldCipher | undefined {
  try {
    const keks = new EnvKekProvider();
    keks.getKek(keks.currentKekId());
    return new FieldCipher(keks, new KvsDekStore());
  } catch {
    return undefined;
  }
}
