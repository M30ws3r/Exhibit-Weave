import { addDays, toDayNumber } from './dates';
import { chooseMitigation, forecastSlot, type Mitigation } from './exposure';
import { rankSubstitutes, type Candidate } from './narrative';
import type {
  CollectionObject,
  Exhibition,
  ExposureSegment,
  IsoDate,
  SlotForecast,
  SpecialEvent,
  Venue,
} from './types';

export interface TaskDraft {
  kind: 'relight' | 'deinstall' | 'install' | 'condition-check' | 'approval';
  slotId: string;
  objectId: string;
  summary: string;
  dueDate: IsoDate;
  /** Conservator sign-off needed before the work starts. */
  needsApproval: boolean;
}

export interface SlotPlan {
  forecast: SlotForecast & { downstreamRisk?: { date: IsoDate; venueId: string } };
  mitigation: Mitigation;
  candidates: Candidate[];
  substitute?: Candidate;
  tasks: TaskDraft[];
}

export interface ScenarioInput {
  exhibition: Exhibition;
  /** Days added to (or removed from) the current end date. */
  extendDays: number;
  /** Extra lit hours on given dates, e.g. late openings during the extension. */
  extraEvents?: SpecialEvent[];
  objects: Map<string, CollectionObject>;
  segments: ExposureSegment[];
  venues: Map<string, Venue>;
  asOf: IsoDate;
  safetyMargin?: number;
  /** Working days the team needs to swap an object (crate, condition report, install). */
  leadDays?: number;
}

export interface ScenarioResult {
  exhibitionKey: string;
  title: string;
  asOf: IsoDate;
  originalEnd: IsoDate;
  scenarioEnd: IsoDate;
  counts: { ok: number; atRisk: number; breach: number };
  slots: SlotPlan[];
  unresolved: string[];
}

export const MAX_EXTENSION_DAYS = 365;

export function runScenario(input: ScenarioInput): ScenarioResult {
  const { exhibition, objects, segments, asOf } = input;
  if (!Number.isInteger(input.extendDays) || Math.abs(input.extendDays) > MAX_EXTENSION_DAYS) {
    throw new RangeError('extendDays out of range');
  }
  const leadDays = input.leadDays ?? 7;
  const scenarioEnd = addDays(exhibition.end, input.extendDays);
  if (scenarioEnd < exhibition.start) throw new RangeError('Scenario ends before the exhibition starts');

  const baseVenue = input.venues.get(exhibition.venueId);
  if (!baseVenue) throw new Error('Unknown venue');
  const venues = new Map(input.venues);
  if (input.extraEvents?.length) {
    venues.set(baseVenue.id, {
      ...baseVenue,
      specialEvents: [...baseVenue.specialEvents, ...input.extraEvents],
    });
  }

  const runStart = exhibition.start < asOf ? asOf : exhibition.start;
  const plans: SlotPlan[] = [];
  for (const slot of [...exhibition.slots].sort((a, b) => a.order - b.order)) {
    const object = objects.get(slot.objectId);
    if (!object) continue;
    const others = segments.filter(
      (s) => s.objectId === object.id && !(s.kind === 'planned' && s.exhibitionKey === exhibition.key),
    );
    // Days of this exhibition that have already happened count as history.
    if (exhibition.start < asOf) {
      others.push({
        objectId: object.id,
        venueId: exhibition.venueId,
        start: exhibition.start,
        end: addDays(asOf, -1) < scenarioEnd ? addDays(asOf, -1) : scenarioEnd,
        lux: slot.lux,
        damageFactor: slot.damageFactor,
        dutyCycle: slot.dutyCycle,
        kind: 'history',
        exhibitionKey: exhibition.key,
      });
    }
    const forecast = forecastSlot({
      object,
      slotId: slot.slotId,
      planned: {
        objectId: object.id,
        venueId: exhibition.venueId,
        start: exhibition.start,
        end: scenarioEnd,
        lux: slot.lux,
        damageFactor: slot.damageFactor,
        dutyCycle: slot.dutyCycle,
        kind: 'planned',
        exhibitionKey: exhibition.key,
      },
      otherSegments: others,
      venues,
      asOf,
      safetyMargin: input.safetyMargin,
    });
    const mitigation = chooseMitigation(forecast, object, runStart);
    plans.push({ forecast, mitigation, candidates: [], tasks: [] });
  }

  // Scarcest slot first, so a rare substitute is not used up by an easy slot.
  const needing = plans.filter((p) => p.mitigation.type === 'split' || p.mitigation.type === 'substitute');
  for (const p of needing) {
    const slot = exhibition.slots.find((s) => s.slotId === p.forecast.slotId)!;
    const from = p.mitigation.type === 'split' ? p.mitigation.substituteFrom : runStart;
    p.candidates = rankSubstitutes({ exhibition, slot, from, to: scenarioEnd, objects, segments, venues, asOf });
  }
  const reserved = new Set<string>();
  const unresolved: string[] = [];
  for (const p of [...needing].sort((a, b) => a.candidates.length - b.candidates.length)) {
    const pick = p.candidates.find((c) => !reserved.has(c.objectId));
    if (pick) {
      p.substitute = pick;
      reserved.add(pick.objectId);
    } else {
      unresolved.push(p.forecast.slotId);
    }
    p.candidates = p.candidates.slice(0, 3);
  }

  for (const p of plans) p.tasks = draftTasks(p, runStart, leadDays, asOf);

  const counts = { ok: 0, atRisk: 0, breach: 0 };
  for (const p of plans) {
    if (p.forecast.verdict === 'OK') counts.ok++;
    else if (p.forecast.verdict === 'AT_RISK') counts.atRisk++;
    else counts.breach++;
  }
  return {
    exhibitionKey: exhibition.key,
    title: exhibition.title,
    asOf,
    originalEnd: exhibition.end,
    scenarioEnd,
    counts,
    slots: plans,
    unresolved,
  };
}

function notBefore(d: IsoDate, floor: IsoDate): IsoDate {
  return toDayNumber(d) < toDayNumber(floor) ? floor : d;
}

function draftTasks(p: SlotPlan, runStart: IsoDate, leadDays: number, asOf: IsoDate): TaskDraft[] {
  const { forecast: f, mitigation: m } = p;
  const base = { slotId: f.slotId, objectId: f.objectId };
  if (m.type === 'none') return [];
  if (m.type === 'dim') {
    return [
      { ...base, kind: 'approval', summary: `Approve dimming "${f.title}" to ${m.toLux} lx`, dueDate: notBefore(addDays(runStart, -1), asOf), needsApproval: true },
      { ...base, kind: 'relight', summary: `Relight slot ${f.slotId} to ${m.toLux} lx`, dueDate: notBefore(runStart, asOf), needsApproval: false },
    ];
  }
  const swapDay = m.type === 'split' ? m.substituteFrom : runStart;
  const sub = p.substitute;
  const tasks: TaskDraft[] = [
    { ...base, kind: 'approval', summary: `Approve rotation of "${f.title}"${sub ? ` → "${sub.title}"` : ''} on ${swapDay}`, dueDate: notBefore(addDays(swapDay, -leadDays), asOf), needsApproval: true },
    { ...base, kind: 'deinstall', summary: `Deinstall "${f.title}" from slot ${f.slotId}`, dueDate: notBefore(addDays(swapDay, -1), asOf), needsApproval: false },
    { ...base, kind: 'condition-check', summary: `Condition report for "${f.title}" after display`, dueDate: notBefore(swapDay, asOf), needsApproval: false },
  ];
  if (sub) {
    tasks.push({ slotId: f.slotId, objectId: sub.objectId, kind: 'install', summary: `Install "${sub.title}" in slot ${f.slotId}`, dueDate: notBefore(swapDay, asOf), needsApproval: false });
  }
  return tasks;
}
