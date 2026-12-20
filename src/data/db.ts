import { migrationRunner, sql } from '@forge/sql';
import { z } from 'zod';
import type { CollectionObject, Exhibition, ExposureSegment, Venue } from '../core/types';
import { fieldContext, type FieldCipher } from '../security/crypto';
import { NotFoundError } from '../security/errors';
import { demoExhibition, demoObjects, demoSegments, demoVenues } from './demo';

/**
 * Forge SQL repository. Every statement with a value uses sql.prepare(...).bindParams(...)
 * (server-side parameter binding), so user input never becomes SQL text.
 * JSON columns are re-validated with zod on read, so a tampered row cannot
 * inject unexpected shapes into the planner.
 */

const MIGRATIONS: Array<[string, string]> = [
  ['v001_objects', `CREATE TABLE IF NOT EXISTS ew_objects (
    id VARCHAR(40) PRIMARY KEY, title VARCHAR(200) NOT NULL, medium VARCHAR(40) NOT NULL,
    sensitivity VARCHAR(10) NOT NULL, year_from INT NOT NULL, year_to INT NOT NULL,
    themes TEXT NOT NULL, roles TEXT NOT NULL, dims TEXT NOT NULL,
    window_days INT NOT NULL, limit_lxh INT NOT NULL, min_viewing_lux INT NOT NULL,
    status VARCHAR(16) NOT NULL, has_facsimile BOOLEAN NOT NULL DEFAULT FALSE,
    conservator_account_id VARCHAR(128) NULL,
    storage_location_enc TEXT NULL, insurance_value_enc TEXT NULL, lender_contact_enc TEXT NULL)`],
  ['v002_venues', `CREATE TABLE IF NOT EXISTS ew_venues (
    id VARCHAR(40) PRIMARY KEY, name VARCHAR(200) NOT NULL, country CHAR(2) NOT NULL,
    time_zone VARCHAR(64) NOT NULL, weekly_hours TEXT NOT NULL, extra_lit_hours DOUBLE NOT NULL,
    closures TEXT NOT NULL, special_events TEXT NOT NULL)`],
  ['v003_segments', `CREATE TABLE IF NOT EXISTS ew_segments (
    id BIGINT AUTO_RANDOM PRIMARY KEY, object_id VARCHAR(40) NOT NULL, venue_id VARCHAR(40) NOT NULL,
    start_date DATE NOT NULL, end_date DATE NOT NULL, lux DOUBLE NOT NULL,
    damage_factor DOUBLE NULL, duty_cycle DOUBLE NULL, kind VARCHAR(10) NOT NULL,
    exhibition_key VARCHAR(40) NULL, INDEX idx_seg_object (object_id))`],
  ['v004_exhibitions', `CREATE TABLE IF NOT EXISTS ew_exhibitions (
    exhibition_key VARCHAR(40) PRIMARY KEY, title VARCHAR(200) NOT NULL, venue_id VARCHAR(40) NOT NULL,
    start_date DATE NOT NULL, end_date DATE NOT NULL, ordering VARCHAR(16) NOT NULL,
    jira_issue_key VARCHAR(24) NULL, slots TEXT NOT NULL)`],
  ['v005_audit', `CREATE TABLE IF NOT EXISTS ew_audit (
    id BIGINT AUTO_RANDOM PRIMARY KEY, at DATETIME NOT NULL, actor VARCHAR(128) NOT NULL,
    action VARCHAR(40) NOT NULL, target VARCHAR(80) NOT NULL, INDEX idx_audit_at (at))`],
];

let schemaReady = false;
export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;
  let runner = migrationRunner;
  for (const [name, ddl] of MIGRATIONS) runner = runner.enqueue(name, ddl);
  await runner.run();
  schemaReady = true;
}

const strArr = z.array(z.string().max(80)).max(30);
const dims = z.object({ w: z.number().nonnegative(), h: z.number().nonnegative(), d: z.number().nonnegative() });
const weekly = z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number(), z.number()]);
const events = z.array(z.object({ date: z.string(), extraHours: z.number().min(0).max(24), label: z.string().max(80) })).max(400);
const slots = z
  .array(
    z.object({
      slotId: z.string().max(20), order: z.number().int(), objectId: z.string().max(40), lux: z.number().min(0).max(5000),
      themes: strArr, role: z.string().max(40), caseDims: dims,
      damageFactor: z.number().min(0).max(10).optional(), dutyCycle: z.number().min(0).max(1).optional(),
    }),
  )
  .max(200);
// Forge SQL (TiDB) rejects a bound parameter in LIMIT ("Unknown SQL execution error"),
// so row caps are fixed integer constants written into the SQL text — never user input.
const MAX_EXHIBITIONS = 100;
const MAX_OBJECTS = 5000;
const MAX_SEGMENTS = 50000;
const MAX_VENUES = 500;

const json = <T>(schema: z.ZodType<T>, raw: unknown): T => schema.parse(typeof raw === 'string' ? JSON.parse(raw) : raw);
const dateStr = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

type Row = Record<string, unknown>;

function toObject(r: Row): CollectionObject {
  return {
    id: String(r.id), title: String(r.title), medium: String(r.medium),
    sensitivity: z.enum(['high', 'medium', 'low', 'none']).parse(r.sensitivity),
    yearFrom: Number(r.year_from), yearTo: Number(r.year_to),
    themes: json(strArr, r.themes), roles: json(strArr, r.roles), dims: json(dims, r.dims),
    budget: { windowDays: Number(r.window_days), limitLuxHours: Number(r.limit_lxh) },
    minViewingLux: Number(r.min_viewing_lux),
    status: z.enum(['available', 'on_display', 'on_loan', 'resting']).parse(r.status),
    hasFacsimile: Boolean(r.has_facsimile),
  };
}

export interface World {
  exhibition: Exhibition;
  objects: Map<string, CollectionObject>;
  segments: ExposureSegment[];
  venues: Map<string, Venue>;
}

export async function listExhibitions(): Promise<Array<{ key: string; title: string; start: string; end: string }>> {
  const r = await sql
    .prepare<Row>(`SELECT exhibition_key, title, start_date, end_date FROM ew_exhibitions ORDER BY start_date LIMIT ${MAX_EXHIBITIONS}`)
    .execute();
  return r.rows.map((x) => ({ key: String(x.exhibition_key), title: String(x.title), start: dateStr(x.start_date), end: dateStr(x.end_date) }));
}

/** Loads one exhibition plus every object/venue/segment the planner may need (non-sensitive columns only). */
export async function loadWorld(exhibitionKey: string): Promise<World> {
  const ex = await sql.prepare<Row>('SELECT * FROM ew_exhibitions WHERE exhibition_key = ?').bindParams(exhibitionKey).execute();
  const e = ex.rows[0];
  if (!e) throw new NotFoundError();
  const exhibition: Exhibition = {
    key: String(e.exhibition_key), title: String(e.title), venueId: String(e.venue_id),
    start: dateStr(e.start_date), end: dateStr(e.end_date),
    ordering: z.enum(['chronological', 'thematic']).parse(e.ordering),
    jiraIssueKey: e.jira_issue_key ? String(e.jira_issue_key) : undefined,
    slots: json(slots, e.slots),
  };
  const objRows = await sql
    .prepare<Row>(
      `SELECT id, title, medium, sensitivity, year_from, year_to, themes, roles, dims, window_days, limit_lxh,
              min_viewing_lux, status, has_facsimile FROM ew_objects LIMIT ${MAX_OBJECTS}`,
    )
    .execute();
  const segRows = await sql.prepare<Row>(`SELECT * FROM ew_segments LIMIT ${MAX_SEGMENTS}`).execute();
  const venueRows = await sql.prepare<Row>(`SELECT * FROM ew_venues LIMIT ${MAX_VENUES}`).execute();
  return {
    exhibition,
    objects: new Map(objRows.rows.map((r) => [String(r.id), toObject(r)])),
    segments: segRows.rows.map((r) => ({
      objectId: String(r.object_id), venueId: String(r.venue_id), start: dateStr(r.start_date), end: dateStr(r.end_date),
      lux: Number(r.lux), damageFactor: r.damage_factor == null ? undefined : Number(r.damage_factor),
      dutyCycle: r.duty_cycle == null ? undefined : Number(r.duty_cycle),
      kind: z.enum(['history', 'planned']).parse(r.kind),
      exhibitionKey: r.exhibition_key ? String(r.exhibition_key) : undefined,
    })),
    venues: new Map(
      venueRows.rows.map((r) => [
        String(r.id),
        {
          id: String(r.id), name: String(r.name), country: String(r.country), timeZone: String(r.time_zone),
          weeklyHours: json(weekly, r.weekly_hours), extraLitHoursPerDay: Number(r.extra_lit_hours),
          closures: json(z.array(z.string()).max(400), r.closures), specialEvents: json(events, r.special_events),
        } satisfies Venue,
      ]),
    ),
  };
}

export interface SensitiveObjectFields {
  storageLocation?: string;
  insuranceValue?: string;
  lenderContact?: string;
  conservatorAccountId?: string;
}

export async function getSensitive(objectId: string, cipher: FieldCipher): Promise<SensitiveObjectFields> {
  const r = await sql
    .prepare<Row>('SELECT conservator_account_id, storage_location_enc, insurance_value_enc, lender_contact_enc FROM ew_objects WHERE id = ?')
    .bindParams(objectId)
    .execute();
  const row = r.rows[0];
  if (!row) throw new NotFoundError();
  const dec = async (col: string) =>
    row[col] ? cipher.decrypt(String(row[col]), fieldContext('ew_objects', col, objectId)) : undefined;
  return {
    conservatorAccountId: row.conservator_account_id ? String(row.conservator_account_id) : undefined,
    storageLocation: await dec('storage_location_enc'),
    insuranceValue: await dec('insurance_value_enc'),
    lenderContact: await dec('lender_contact_enc'),
  };
}

export async function getConservator(objectId: string): Promise<string | undefined> {
  const r = await sql.prepare<Row>('SELECT conservator_account_id FROM ew_objects WHERE id = ?').bindParams(objectId).execute();
  const v = r.rows[0]?.conservator_account_id;
  return v ? String(v) : undefined;
}

export async function audit(actor: string, action: string, target: string): Promise<void> {
  await sql
    .prepare('INSERT INTO ew_audit (at, actor, action, target) VALUES (UTC_TIMESTAMP(), ?, ?, ?)')
    .bindParams(actor.slice(0, 128), action.slice(0, 40), target.slice(0, 80))
    .execute();
}

/** Idempotent demo seed with fictional data. Sensitive demo fields are stored encrypted or not at all. */
export async function seedDemo(cipher: FieldCipher | undefined): Promise<'seeded' | 'skipped'> {
  const existing = await sql.prepare<Row>('SELECT COUNT(*) AS n FROM ew_exhibitions WHERE exhibition_key = ?').bindParams(demoExhibition.key).execute();
  if (Number(existing.rows[0]?.n ?? 0) > 0) return 'skipped';

  for (const v of demoVenues) {
    await sql
      .prepare('INSERT INTO ew_venues (id, name, country, time_zone, weekly_hours, extra_lit_hours, closures, special_events) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bindParams(v.id, v.name, v.country, v.timeZone, JSON.stringify(v.weeklyHours), v.extraLitHoursPerDay, JSON.stringify(v.closures), JSON.stringify(v.specialEvents))
      .execute();
  }
  for (const o of demoObjects) {
    const enc = async (col: string, value: string) => (cipher ? cipher.encrypt(value, fieldContext('ew_objects', col, o.id)) : null);
    await sql
      .prepare(
        `INSERT INTO ew_objects (id, title, medium, sensitivity, year_from, year_to, themes, roles, dims, window_days, limit_lxh,
          min_viewing_lux, status, has_facsimile, storage_location_enc, insurance_value_enc, lender_contact_enc)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bindParams(
        o.id, o.title, o.medium, o.sensitivity, o.yearFrom, o.yearTo, JSON.stringify(o.themes), JSON.stringify(o.roles),
        JSON.stringify(o.dims), o.budget.windowDays, o.budget.limitLuxHours, o.minViewingLux, o.status, Boolean(o.hasFacsimile),
        await enc('storage_location_enc', `Store B-${o.id.slice(-4)} (fictional)`),
        await enc('insurance_value_enc', 'KRW 0 (demo value)'),
        await enc('lender_contact_enc', 'Private lender (fictional) via registrar'),
      )
      .execute();
  }
  for (const s of demoSegments) {
    await sql
      .prepare('INSERT INTO ew_segments (object_id, venue_id, start_date, end_date, lux, damage_factor, duty_cycle, kind, exhibition_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bindParams(s.objectId, s.venueId, s.start, s.end, s.lux, s.damageFactor ?? null, s.dutyCycle ?? null, s.kind, s.exhibitionKey ?? null)
      .execute();
  }
  const e = demoExhibition;
  await sql
    .prepare('INSERT INTO ew_exhibitions (exhibition_key, title, venue_id, start_date, end_date, ordering, jira_issue_key, slots) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bindParams(e.key, e.title, e.venueId, e.start, e.end, e.ordering, e.jiraIssueKey ?? null, JSON.stringify(e.slots))
    .execute();
  return 'seeded';
}

export async function linkJiraIssue(exhibitionKey: string, issueKey: string): Promise<void> {
  await sql.prepare('UPDATE ew_exhibitions SET jira_issue_key = ? WHERE exhibition_key = ?').bindParams(issueKey, exhibitionKey).execute();
}
