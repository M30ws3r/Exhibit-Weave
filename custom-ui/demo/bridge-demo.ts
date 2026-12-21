/*
 * Offline demo stand-in for @forge/bridge (vite --mode demo → docs/exhibitweave/demo.html).
 *
 * The planner runs the real ExhibitWeave engine (src/core) in the browser on the fictional demo
 * collection (src/data/demo), exactly as the Forge resolvers do in Jira. Nothing is sent anywhere:
 * Jira task creation and Rovo are explained instead of faked, and Exhibitions Worldwide shows a
 * dated snapshot of real Art Institute of Chicago results for the United States only.
 */
import { addDays } from '../../src/core/dates';
import { rankSubstitutes } from '../../src/core/narrative';
import { runScenario } from '../../src/core/planner';
import type { SpecialEvent } from '../../src/core/types';
import { DEMO_AS_OF, demoExhibition, demoObjects, demoSegments, demoVenues } from '../../src/data/demo';
import { localizeKeyword } from '../../src/sources/keywords';

const objects = new Map(demoObjects.map((o) => [o.id, o]));
const venues = new Map(demoVenues.map((v) => [v.id, v]));
const venue = venues.get(demoExhibition.venueId)!;
const KEY = demoExhibition.key;

const demoError = (message: string) => ({ error: { code: 'DEMO', message, ref: 'offline demo' } });
const intIn = (v: unknown, lo: number, hi: number, dflt = 0) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : dflt;
};

function scenario(extendDays: number, lateOpeningHours: number) {
  // Same rule as src/service.ts: late openings apply to every day of the extension.
  const extraEvents: SpecialEvent[] = [];
  if (lateOpeningHours && extendDays > 0) {
    for (let i = 1; i <= extendDays; i++) {
      extraEvents.push({ date: addDays(demoExhibition.end, i), extraHours: lateOpeningHours, label: 'Late opening' });
    }
  }
  return runScenario({ exhibition: demoExhibition, extendDays, objects, segments: demoSegments, venues, asOf: DEMO_AS_OF, extraEvents });
}

function substitutes(slotId: string, extendDays: number) {
  const slot = demoExhibition.slots.find((s) => s.slotId === slotId);
  if (!slot) return demoError('Unknown slot.');
  const plan = scenario(extendDays, 0);
  const p = plan.slots.find((x) => x.forecast.slotId === slotId);
  const from = p?.mitigation.type === 'split' ? p.mitigation.substituteFrom : plan.asOf > demoExhibition.start ? plan.asOf : demoExhibition.start;
  return {
    slotId,
    from,
    to: plan.scenarioEnd,
    candidates: rankSubstitutes({ exhibition: demoExhibition, slot, from, to: plan.scenarioEnd, objects, segments: demoSegments, venues, asOf: plan.asOf }).slice(0, 5),
  };
}

function catalog() {
  const shown = new Set(demoExhibition.slots.map((s) => s.objectId));
  return {
    exhibition: { key: KEY, title: demoExhibition.title, start: demoExhibition.start, end: demoExhibition.end, ordering: demoExhibition.ordering },
    venue: { name: venue.name, country: venue.country, timeZone: venue.timeZone },
    objects: demoObjects.map((o) => ({
      id: o.id, title: o.title, medium: o.medium, sensitivity: o.sensitivity, yearFrom: o.yearFrom, yearTo: o.yearTo,
      themes: o.themes, roles: o.roles, status: o.status, limitLuxHours: o.budget.limitLuxHours, windowDays: o.budget.windowDays,
      minViewingLux: o.minViewingLux, onDisplay: shown.has(o.id),
    })),
  };
}

// Snapshot of the live United States lookup inside Jira (Art Institute of Chicago API), 21 Dec 2026.
const SNAPSHOT_DATE = '2026-12-21';
const AIC = [
  ['Life and Afterlife in Ancient Egypt', 'Gallery 50', '2022-02-11', '2030-01-01'],
  ['Body and Being in African Art', 'Gallery 227', '2026-11-02', '2028-03-01'],
  ['Raqib Shaw: Paradise Lost', 'Gallery 141', '2025-06-07', '2028-01-03'],
  ['Double Feature with Short Subject', 'Art Institute of Chicago', '2023-05-25', '2027-12-31'],
  ['Tony Cokes: On Boredom', 'Bluhm Family Terrace', '2026-10-03', '2027-03-14'],
  ['Beatriz González: In Series and Full Color', 'Art Institute of Chicago', '2026-11-15', '2027-03-01'],
] as const;

function searchWorld(country: unknown, query: unknown) {
  // Same keyword handling as the live server: a word in any interface language becomes Chicago's English word.
  const loc = localizeKeyword(typeof query === 'string' ? query : '', 'en');
  const words = [loc.term, ...loc.also].map((w) => w.toLowerCase()).filter(Boolean);
  if (country !== 'US') {
    return {
      country, kind: country === 'JP' || country === 'IT' || country === 'DE' ? 'collections' : 'exhibitions', available: false,
      source: 'Offline demo', items: [],
      note: 'Live lookups run inside Jira. This offline demo includes a snapshot of United States results only.',
    };
  }
  const items = AIC.filter(([t]) => words.length === 0 || words.some((w) => t.toLowerCase().includes(w))).map(([title, venueName, start, end]) => ({
    source: 'artic.edu', title, venue: venueName, start, end, status: start <= SNAPSHOT_DATE ? 'current' : 'upcoming', untrusted: true,
  }));
  return {
    country: 'US', kind: 'exhibitions', available: true, source: 'Art Institute of Chicago API (snapshot)', items,
    note: loc.dropped.length > 0
      ? loc.term ? `Left out of the search (no match in this source's language): ${loc.dropped.join(' ')}` : `No word in this source's language for: ${loc.dropped.join(' ')}. Showing all current exhibitions.`
      : `Offline demo: results captured from the live lookup on ${SNAPSHOT_DATE}. Inside Jira this search is live.`,
    searchedAs: loc.changed && loc.term ? [loc.term, ...loc.also].join(' / ') : undefined,
  };
}

export async function invoke(name: string, payload: Record<string, unknown> = {}): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 80));
  if ('exhibitionKey' in payload && payload.exhibitionKey !== KEY) return demoError('Unknown exhibition.');
  switch (name) {
    case 'listExhibitions':
      return { exhibitions: [{ key: KEY, title: demoExhibition.title, start: demoExhibition.start, end: demoExhibition.end }] };
    case 'objectCatalog':
      return catalog();
    case 'scenario':
      return scenario(intIn(payload.extendDays, -365, 365), intIn(payload.lateOpeningHours, 0, 8));
    case 'substitutes':
      return substitutes(String(payload.slotId ?? ''), intIn(payload.extendDays, -365, 365));
    case 'createTasks':
      return demoError('Offline demo: no Jira tasks were created. Installed in Jira, this button creates the tasks listed above in your project.');
    case 'searchWorld':
      return searchWorld(payload.country, payload.query);
    default:
      return demoError('Not available in the offline demo.');
  }
}

export const router = {
  open: async (url: string) => { if (/^https:\/\//.test(url)) window.open(url, '_blank', 'noopener,noreferrer'); },
};

export const rovo = {
  isEnabled: async () => false,
  open: async () => { throw new Error('Rovo runs inside Jira'); },
};
