import { fetch } from '@forge/api';
import { todayIn } from './core/dates';
import { audit, listExhibitions } from './data/db';
import { createTasks } from './jira';
import { searchExhibitions, type Fetcher } from './sources/exhibitions';
import { ensureReady, scenario, substitutes, summarise } from './service';
import { toSafeError } from './security/errors';
import { createTasksInput, forecastInput, parse, searchInput, substituteInput } from './security/validate';

/**
 * Rovo agent actions. The read-only ones are also exposed as MCP tools (rovo:mcp).
 * Write actions (task creation) are agent-only and run asUser(), so Jira applies
 * the caller's own permissions. Outputs never include encrypted/sensitive fields.
 */

type Payload = Record<string, unknown> & { context?: { principal?: { accountId?: string } } };
const actor = (p: Payload, ctx?: { principal?: { accountId?: string } }) =>
  ctx?.principal?.accountId ?? p.context?.principal?.accountId ?? 'rovo-user';

export const forgeFetcher: Fetcher = async (url, init) => {
  const r = await fetch(url, { headers: init?.headers });
  return { ok: r.ok, status: r.status, text: () => r.text() };
};

async function safely<T>(where: string, fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    return toSafeError(e, where);
  }
}

export const listExhibitionsAction = (_p: Payload) =>
  safely('list-exhibitions', async () => {
    await ensureReady();
    return { exhibitions: await listExhibitions() };
  });

export const forecastAction = (p: Payload) =>
  safely('forecast', async () => {
    const input = parse(forecastInput, p);
    const r = await scenario(input.exhibitionKey, { extendDays: input.extendDays, lateOpeningHours: input.lateOpeningHours, useJira: true });
    return summarise(r);
  });

export const substitutesAction = (p: Payload) =>
  safely('substitutes', async () => {
    const input = parse(substituteInput, p);
    return substitutes(input.exhibitionKey, input.slotId, input.extendDays);
  });

export const createTasksAction = (p: Payload, ctx?: { principal?: { accountId?: string } }) =>
  safely('create-tasks', async () => {
    const input = parse(createTasksInput, p);
    const r = await scenario(input.exhibitionKey, { extendDays: input.extendDays, useJira: true });
    const tasks = r.slots.flatMap((s) => s.tasks);
    if (tasks.length === 0) return { created: [], note: 'Nothing to schedule: every object stays inside its budget.' };
    const keys = await createTasks(input.projectKey, r.title, tasks, input.approverAccountId);
    await audit(actor(p, ctx), 'create-tasks', `${input.exhibitionKey}:${keys.length}`);
    return { created: keys };
  });

export const searchWorldAction = (p: Payload) =>
  safely('search-world', async () => {
    const input = parse(searchInput, p);
    const tz = { US: 'America/Chicago', FR: 'Europe/Paris', KR: 'Asia/Seoul', JP: 'Asia/Tokyo', IT: 'Europe/Rome' }[input.country];
    return searchExhibitions(input.country, input.query, forgeFetcher, todayIn(tz));
  });
