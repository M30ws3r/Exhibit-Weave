import { addDays, todayIn } from './core/dates';
import type { SpecialEvent } from './core/types';
import { runScenario, type ScenarioResult } from './core/planner';
import { rankSubstitutes } from './core/narrative';
import { DEMO_AS_OF } from './data/demo';
import { ensureSchema, loadWorld, seedDemo, type World } from './data/db';
import { cipherOrUndefined } from './data/kvs-stores';
import { readSchedule } from './jira';
import { NotFoundError } from './security/errors';

/**
 * Shared orchestration for UI resolvers, Rovo actions, MCP tools and the public API.
 * The demo exhibition is pinned to DEMO_AS_OF so judges always see the pitch scenario.
 */

let ready: Promise<void> | undefined;
export function ensureReady(): Promise<void> {
  ready ??= (async () => {
    await ensureSchema();
    // Fictional demo data for judges; set the Forge variable EW_DEMO=off in production installs.
    if (process.env.EW_DEMO !== 'off') await seedDemo(cipherOrUndefined());
  })().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}

function asOfFor(world: World): string {
  if (world.exhibition.key === 'PORTS-1780-1930') return DEMO_AS_OF;
  const venue = world.venues.get(world.exhibition.venueId);
  return todayIn(venue?.timeZone ?? 'UTC');
}

export interface ScenarioOptions {
  extendDays: number;
  lateOpeningHours?: number;
  /** Pull closing date and late openings from the linked Jira work item. */
  useJira?: boolean;
}

export async function scenario(exhibitionKey: string, opts: ScenarioOptions): Promise<ScenarioResult> {
  await ensureReady();
  const world = await loadWorld(exhibitionKey);
  const exhibition = { ...world.exhibition };
  const extraEvents: SpecialEvent[] = [];
  if (opts.useJira && exhibition.jiraIssueKey) {
    const s = await readSchedule(exhibition.jiraIssueKey);
    if (s.endDate && s.endDate >= exhibition.start) exhibition.end = s.endDate;
    extraEvents.push(...s.lateOpenings);
  }
  // Late openings asked about in the question apply to every day of the extension.
  if (opts.lateOpeningHours && opts.extendDays > 0) {
    for (let i = 1; i <= opts.extendDays; i++) {
      extraEvents.push({ date: addDays(exhibition.end, i), extraHours: opts.lateOpeningHours, label: 'Late opening' });
    }
  }
  return runScenario({
    exhibition,
    extendDays: opts.extendDays,
    objects: world.objects,
    segments: world.segments,
    venues: world.venues,
    asOf: asOfFor(world),
    extraEvents,
  });
}

export async function substitutes(exhibitionKey: string, slotId: string, extendDays: number) {
  await ensureReady();
  const world = await loadWorld(exhibitionKey);
  const slot = world.exhibition.slots.find((s) => s.slotId === slotId);
  if (!slot) throw new NotFoundError();
  const plan = runScenario({ ...world, exhibition: world.exhibition, extendDays, asOf: asOfFor(world) });
  const p = plan.slots.find((x) => x.forecast.slotId === slotId);
  const from = p?.mitigation.type === 'split' ? p.mitigation.substituteFrom : plan.asOf > world.exhibition.start ? plan.asOf : world.exhibition.start;
  return {
    slotId,
    from,
    to: plan.scenarioEnd,
    candidates: rankSubstitutes({ exhibition: world.exhibition, slot, from, to: plan.scenarioEnd, objects: world.objects, segments: world.segments, venues: world.venues, asOf: plan.asOf }).slice(0, 5),
  };
}

/** Compact, LLM-friendly view: no sensitive fields ever leave through Rovo or MCP. */
export function summarise(r: ScenarioResult) {
  return {
    exhibition: r.title,
    key: r.exhibitionKey,
    asOf: r.asOf,
    originalEnd: r.originalEnd,
    scenarioEnd: r.scenarioEnd,
    counts: r.counts,
    slots: r.slots.map((p) => ({
      slot: p.forecast.slotId,
      object: p.forecast.title,
      remainingLuxHours: p.forecast.remainingLuxHours,
      plannedLuxHours: p.forecast.plannedLuxHours,
      verdict: p.forecast.verdict,
      breachDate: p.forecast.breachDate,
      lastSafeDay: p.forecast.lastSafeDay,
      downstreamRisk: p.forecast.downstreamRisk,
      action: p.mitigation.type,
      why: p.mitigation.type === 'none' ? undefined : p.mitigation.reason,
      substitute: p.substitute ? { title: p.substitute.title, score: p.substitute.score, reasons: p.substitute.reasons } : undefined,
      tasks: p.tasks.map((t) => `${t.dueDate} ${t.kind}: ${t.summary}`),
    })),
    unresolvedSlots: r.unresolved,
  };
}
