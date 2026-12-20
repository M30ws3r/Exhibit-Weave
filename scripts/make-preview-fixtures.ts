/* Builds custom-ui/preview/fixtures.json and custom-ui/landing/sample-plan.json from the REAL engine + demo data (preview/screenshots only). */
import { writeFileSync } from 'node:fs';
import { runScenario } from '../src/core/planner';
import { rankSubstitutes } from '../src/core/narrative';
import { DEMO_AS_OF, demoExhibition, demoObjects, demoSegments, demoVenues } from '../src/data/demo';
import { rankBySchedule } from '../src/sources/registry';

const objects = new Map(demoObjects.map((o) => [o.id, o]));
const venues = new Map(demoVenues.map((v) => [v.id, v]));
const scenarios: Record<string, unknown> = {};
for (const d of [0, 7, 14, 28]) {
  scenarios[d] = runScenario({ exhibition: demoExhibition, extendDays: d, objects, segments: demoSegments, venues, asOf: DEMO_AS_OF });
}
const shown = new Set(demoExhibition.slots.map((s) => s.objectId));
const venue = venues.get(demoExhibition.venueId)!;
const catalog = {
  exhibition: { key: demoExhibition.key, title: demoExhibition.title, start: demoExhibition.start, end: demoExhibition.end, ordering: demoExhibition.ordering },
  venue: { name: venue.name, country: venue.country, timeZone: venue.timeZone },
  objects: demoObjects.map((o) => ({ id: o.id, title: o.title, medium: o.medium, sensitivity: o.sensitivity, yearFrom: o.yearFrom, yearTo: o.yearTo, themes: o.themes, roles: o.roles, status: o.status, limitLuxHours: o.budget.limitLuxHours, windowDays: o.budget.windowDays, minViewingLux: o.minViewingLux, onDisplay: shown.has(o.id) })),
};
const slot = demoExhibition.slots.find((s) => s.slotId === 'S2')!;
const subs = { slotId: 'S2', from: '2027-02-13', to: '2027-02-26', candidates: rankSubstitutes({ exhibition: demoExhibition, slot, from: '2027-02-13', to: '2027-02-26', objects, segments: demoSegments, venues, asOf: DEMO_AS_OF }) };
// World search: rows copied from a real AIC response the user captured, plus ONE clearly labelled fixture
// row so the "featured" layout can be reviewed. Never shipped in the production build.
const world = rankBySchedule({
  country: 'US', kind: 'exhibitions', available: true, source: 'Art Institute of Chicago API (preview fixture)',
  items: [
    { source: 'preview', title: 'PREVIEW FIXTURE — ongoing exhibition layout', venue: 'Fixture venue', start: '2026-11-01', end: '2027-03-01', untrusted: true },
    { source: 'artic.edu', title: "John Marin's Watercolors: A Medium for Modernism", venue: 'Art Institute of Chicago', start: '2011-01-22', end: '2011-04-17', untrusted: true },
    { source: 'artic.edu', title: 'Watercolors by Winslow Homer: The Color of Light', venue: 'Gallery 270', start: '2008-02-16', end: '2008-05-11', untrusted: true },
    { source: 'artic.edu', title: 'American Naturalist Watercolors of the 19th and 20th Centuries', venue: 'Art Institute of Chicago', start: '1986-07-16', untrusted: true },
    { source: 'artic.edu', title: 'Margaret Fisher, Drawings and Watercolors', venue: 'Art Institute of Chicago', start: '1975-09-24', end: '1975-11-02', untrusted: true },
    { source: 'artic.edu', title: 'Untitled record without dates', venue: 'Art Institute of Chicago', untrusted: true },
  ],
}, '2026-12-21');
writeFileSync('custom-ui/preview/fixtures.json', JSON.stringify({ scenarios, catalog, subs, world }, null, 1));
// Landing page sample plan: same engine output for the fictional demo museum (no fixture rows).
writeFileSync('custom-ui/landing/sample-plan.json', JSON.stringify({ asOf: DEMO_AS_OF, scenarios, catalog }));
console.log('fixtures written');
