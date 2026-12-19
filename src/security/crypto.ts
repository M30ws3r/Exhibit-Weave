import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';

/**
 * Field-level envelope encryption for sensitive data (lender contacts, storage
 * locations, insurance values, conservator notes).
 *
 *   KEK (key-encryption key) — 256-bit, held only in an *encrypted* Forge
 *        environment variable (EW_KEK_<id>). Never written to the database.
 *   DEK (data-encryption key) — 256-bit random per installation, stored only in
 *        wrapped form (AES-256-GCM under the KEK) in Forge KVS secret storage.
 *   Field ciphertext — AES-256-GCM under the DEK, 96-bit random IV, and AAD that
 *        binds it to table/column/row so a ciphertext cannot be swapped between rows.
 *
 * Crypto-agility / PQC: every blob carries a format+algorithm tag (ew1 = A256GCM).
 * Only symmetric primitives are used; AES-256 keeps ~128-bit strength against
 * Grover's algorithm, so nothing here depends on RSA/ECC that a quantum attacker
 * could break later ("harvest now, decrypt later"). New algorithms get a new tag
 * without touching old data.
 */

const FORMAT = 'ew1';
const ALG = 'A256GCM';
const KEY_BYTES = 32;
const IV_BYTES = 12;

export interface KekProvider {
  currentKekId(): string;
  getKek(kekId: string): Buffer;
}

export interface WrappedDek {
  dekId: string;
  kekId: string;
  alg: string;
  iv: string;
  tag: string;
  wrapped: string;
  createdAt: string;
}

export interface DekStore {
  getCurrentId(): Promise<string | undefined>;
  setCurrentId(dekId: string): Promise<void>;
  get(dekId: string): Promise<WrappedDek | undefined>;
  put(record: WrappedDek): Promise<void>;
  list(): Promise<WrappedDek[]>;
}

const b64 = (b: Buffer) => b.toString('base64url');
const unb64 = (s: string) => Buffer.from(s, 'base64url');

function seal(key: Buffer, plain: Buffer, aad: string) {
  const iv = randomBytes(IV_BYTES);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return { iv, ct, tag: c.getAuthTag() };
}

function open(key: Buffer, iv: Buffer, ct: Buffer, tag: Buffer, aad: string): Buffer {
  const d = createDecipheriv('aes-256-gcm', key, iv);
  d.setAAD(Buffer.from(aad, 'utf8'));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]);
}

/** Reads KEKs from encrypted Forge variables: EW_KEK_CURRENT=v1, EW_KEK_v1=<base64 32 bytes>. */
export class EnvKekProvider implements KekProvider {
  constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}
  currentKekId(): string {
    const id = this.env.EW_KEK_CURRENT;
    if (!id || !/^v\d{1,4}$/.test(id)) throw new Error('Encryption key is not configured');
    return id;
  }
  getKek(kekId: string): Buffer {
    if (!/^v\d{1,4}$/.test(kekId)) throw new Error('Bad key id');
    const raw = this.env[`EW_KEK_${kekId}`];
    const key = raw ? Buffer.from(raw, 'base64') : Buffer.alloc(0);
    if (key.length !== KEY_BYTES) throw new Error('Encryption key is not configured');
    return key;
  }
}

export class FieldCipher {
  private cache = new Map<string, Buffer>();

  constructor(
    private readonly keks: KekProvider,
    private readonly deks: DekStore,
  ) {}

  private async unwrap(rec: WrappedDek): Promise<Buffer> {
    const hit = this.cache.get(rec.dekId);
    if (hit) return hit;
    const kek = this.keks.getKek(rec.kekId);
    const dek = open(kek, unb64(rec.iv), unb64(rec.wrapped), unb64(rec.tag), `ew-dek:${rec.dekId}`);
    this.cache.set(rec.dekId, dek);
    return dek;
  }

  /** Create a fresh DEK for new writes. Old DEKs stay readable. */
  async rotateDek(): Promise<string> {
    const dekId = randomUUID();
    const kekId = this.keks.currentKekId();
    const dek = randomBytes(KEY_BYTES);
    const { iv, ct, tag } = seal(this.keks.getKek(kekId), dek, `ew-dek:${dekId}`);
    await this.deks.put({ dekId, kekId, alg: ALG, iv: b64(iv), tag: b64(tag), wrapped: b64(ct), createdAt: new Date().toISOString() });
    await this.deks.setCurrentId(dekId);
    this.cache.set(dekId, dek);
    return dekId;
  }

  /** Re-wrap every DEK under the current KEK. Data is untouched, so KEK rotation is cheap. */
  async rewrapAll(): Promise<number> {
    const kekId = this.keks.currentKekId();
    let n = 0;
    for (const rec of await this.deks.list()) {
      if (rec.kekId === kekId) continue;
      const dek = await this.unwrap(rec);
      const { iv, ct, tag } = seal(this.keks.getKek(kekId), dek, `ew-dek:${rec.dekId}`);
      await this.deks.put({ ...rec, kekId, iv: b64(iv), tag: b64(tag), wrapped: b64(ct) });
      n++;
    }
    return n;
  }

  async encrypt(plain: string, context: string): Promise<string> {
    let dekId = await this.deks.getCurrentId();
    if (!dekId) dekId = await this.rotateDek();
    const rec = await this.deks.get(dekId);
    if (!rec) throw new Error('Key material missing');
    const dek = await this.unwrap(rec);
    const { iv, ct, tag } = seal(dek, Buffer.from(plain, 'utf8'), `${FORMAT}:${context}`);
    return [FORMAT, dekId, b64(iv), b64(tag), b64(ct)].join('.');
  }

  async decrypt(blob: string, context: string): Promise<string> {
    const parts = blob.split('.');
    if (parts.length !== 5 || parts[0] !== FORMAT) throw new Error('Unsupported ciphertext');
    const [, dekId, iv, tag, ct] = parts as [string, string, string, string, string];
    const rec = await this.deks.get(dekId);
    if (!rec) throw new Error('Key material missing');
    const dek = await this.unwrap(rec);
    return open(dek, unb64(iv), unb64(ct), unb64(tag), `${FORMAT}:${context}`).toString('utf8');
  }
}

/** Context string used as AAD: binds a ciphertext to exactly one field of one row. */
export const fieldContext = (table: string, column: string, rowId: string) => `${table}/${column}/${rowId}`;

/** In-memory store for tests and local demos. */
export class MemoryDekStore implements DekStore {
  private current?: string;
  private recs = new Map<string, WrappedDek>();
  async getCurrentId() {
    return this.current;
  }
  async setCurrentId(id: string) {
    this.current = id;
  }
  async get(id: string) {
    return this.recs.get(id);
  }
  async put(r: WrappedDek) {
    this.recs.set(r.dekId, r);
  }
  async list() {
    return [...this.recs.values()];
  }
}
