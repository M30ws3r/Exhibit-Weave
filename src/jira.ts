import api, { route } from '@forge/api';
import { z } from 'zod';
import type { TaskDraft } from './core/planner';
import type { SpecialEvent } from './core/types';
import { isIsoDate } from './core/dates';
import { cleanText } from './security/validate';

/**
 * Jira integration. Calls run asUser(), so Jira itself enforces the caller's
 * project permissions (no privilege escalation through the app).
 * `route` template tags URL-encode path parameters, blocking path injection.
 */

const scheduleProperty = z.object({
  lateOpenings: z
    .array(z.object({ date: z.string().refine(isIsoDate), extraHours: z.number().min(0).max(8), label: z.string().max(80).optional() }))
    .max(200)
    .default([]),
});

export interface JiraSchedule {
  endDate?: string;
  lateOpenings: SpecialEvent[];
}

/** Reads the exhibition's Jira work item: due date = closing date; issue property `exhibitweave-schedule` = late openings. */
export async function readSchedule(issueKey: string): Promise<JiraSchedule> {
  const issueRes = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=duedate`);
  if (!issueRes.ok) throw new Error(`Jira issue read failed (${issueRes.status})`);
  const issue = z.object({ fields: z.object({ duedate: z.string().nullable().optional() }) }).parse(await issueRes.json());

  const propRes = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/properties/exhibitweave-schedule`);
  let lateOpenings: SpecialEvent[] = [];
  if (propRes.ok) {
    const body = z.object({ value: z.unknown() }).parse(await propRes.json());
    const parsed = scheduleProperty.safeParse(body.value);
    if (parsed.success) {
      lateOpenings = parsed.data.lateOpenings.map((e) => ({ date: e.date, extraHours: e.extraHours, label: cleanText(e.label ?? 'Late opening', 80) }));
    }
  }
  const due = issue.fields.duedate ?? undefined;
  return { endDate: due && isIsoDate(due) ? due : undefined, lateOpenings };
}

/** Builds Atlassian Document Format from structured nodes — text is never parsed as markup. */
function adf(paragraphs: string[]) {
  return {
    type: 'doc',
    version: 1,
    content: paragraphs.map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: cleanText(p, 1000) }] })),
  };
}

export const MAX_TASKS_PER_CALL = 20;

export async function createTasks(
  projectKey: string,
  exhibitionTitle: string,
  tasks: TaskDraft[],
  approverAccountId?: string,
): Promise<string[]> {
  const created: string[] = [];
  for (const t of tasks.slice(0, MAX_TASKS_PER_CALL)) {
    const fields: Record<string, unknown> = {
      project: { key: projectKey },
      issuetype: { name: 'Task' },
      summary: cleanText(`[ExhibitWeave] ${t.summary}`, 240),
      duedate: t.dueDate,
      labels: ['exhibitweave', `ew-${t.kind}`, ...(t.needsApproval ? ['ew-approval'] : [])],
      description: adf([
        `Exhibition: ${exhibitionTitle}`,
        `Slot ${t.slotId}, object ${t.objectId}.`,
        t.needsApproval
          ? 'Conservator approval is required before any physical work starts.'
          : 'Generated from an approved ExhibitWeave plan.',
      ]),
    };
    if (t.needsApproval && approverAccountId) fields.assignee = { id: approverAccountId };
    const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) throw new Error(`Jira create failed (${res.status})`);
    const body = z.object({ key: z.string() }).parse(await res.json());
    created.push(body.key);
  }
  return created;
}

/** True when the calling user holds Jira's global admin permission. */
export async function isJiraAdmin(): Promise<boolean> {
  const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  if (!res.ok) return false;
  const body = z
    .object({ permissions: z.record(z.string(), z.object({ havePermission: z.boolean() })) })
    .safeParse(await res.json());
  return body.success && body.data.permissions.ADMINISTER?.havePermission === true;
}
