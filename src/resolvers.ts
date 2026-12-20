import Resolver from '@forge/resolver';
import { todayIn } from './core/dates';
import { audit, getConservator, getSensitive, listExhibitions } from './data/db';
import { cipherOrUndefined, KvsApiKeyStore } from './data/kvs-stores';
import { createTasks, isJiraAdmin } from './jira';
import { forgeFetcher } from './actions';
import { COUNTRY_TZ, searchInputV2, searchSources } from './sources/registry';
import { ensureReady, scenario, substitutes } from './service';
import { objectCatalog } from './catalog';
import { exhibitionKey as exhibitionKeySchema } from './security/validate';
import { z } from 'zod';
import { issueApiKey } from './security/apikeys';
import { ForbiddenError, toSafeError } from './security/errors';
import { accountId as accountIdSchema, createTasksInput, forecastInput, objectDetailInput, parse, substituteInput } from './security/validate';

/** Backend for the Jira global page (UI Kit). Each call is validated, authorised and error-wrapped. */

const resolver = new Resolver();

type Req = { payload: unknown; context: { accountId?: string } };
const who = (req: Req) => parse(accountIdSchema, req.context.accountId);

function define(name: string, fn: (req: Req) => Promise<unknown>) {
  resolver.define(name, async (req) => {
    try {
      return await fn(req as unknown as Req);
    } catch (e) {
      return toSafeError(e, name);
    }
  });
}

define('listExhibitions', async () => {
  await ensureReady();
  return { exhibitions: await listExhibitions() };
});

define('scenario', async (req) => {
  const input = parse(forecastInput, req.payload);
  return scenario(input.exhibitionKey, { extendDays: input.extendDays, lateOpeningHours: input.lateOpeningHours, useJira: true });
});

define('substitutes', async (req) => {
  const input = parse(substituteInput, req.payload);
  return substitutes(input.exhibitionKey, input.slotId, input.extendDays);
});

define('createTasks', async (req) => {
  const input = parse(createTasksInput, req.payload);
  const r = await scenario(input.exhibitionKey, { extendDays: input.extendDays, useJira: true });
  const keys = await createTasks(input.projectKey, r.title, r.slots.flatMap((s) => s.tasks), input.approverAccountId);
  await audit(who(req), 'create-tasks', `${input.exhibitionKey}:${keys.length}`);
  return { created: keys };
});

define('searchWorld', async (req) => {
  const input = parse(searchInputV2, req.payload);
  return searchSources(input.country, input.query, forgeFetcher, todayIn(COUNTRY_TZ[input.country]));
});

/** Non-sensitive object metadata for captions and comparisons (v0.4 Custom UI). */
define('objectCatalog', async (req) => {
  const { exhibitionKey } = parse(z.object({ exhibitionKey: exhibitionKeySchema }), req.payload);
  return objectCatalog(exhibitionKey);
});

/** Sensitive fields: only Jira admins or the object's assigned conservator; every read is audited. */
define('objectDetail', async (req) => {
  const { objectId } = parse(objectDetailInput, req.payload);
  const me = who(req);
  const allowed = (await getConservator(objectId)) === me || (await isJiraAdmin());
  if (!allowed) throw new ForbiddenError();
  const cipher = cipherOrUndefined();
  if (!cipher) return { objectId, note: 'Encryption key not configured; sensitive fields are not stored.' };
  const detail = await getSensitive(objectId, cipher);
  await audit(me, 'read-sensitive', objectId);
  return { objectId, ...detail };
});

/** Admin-only: create a key for the companion web app. The plaintext key is returned once. */
define('issueApiKey', async (req) => {
  const me = who(req);
  if (!(await isJiraAdmin())) throw new ForbiddenError();
  const { apiKey, keyId } = await issueApiKey(new KvsApiKeyStore(), me);
  await audit(me, 'issue-api-key', keyId);
  return { apiKey, keyId, note: 'Copy it now — it cannot be shown again.' };
});

export const handler = resolver.getDefinitions();
