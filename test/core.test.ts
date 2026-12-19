import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, isIsoDate, todayIn, weekday } from '../src/core/dates';
import { forecastSlot, litHours } from '../src/core/exposure';
import { rankSubstitutes } from '../src/core/narrative';
import { runScenario } from '../src/core/planner';
import type { CollectionObject, ExposureSegment, Venue } from '../src/core/types';
import { DEMO_AS_OF, demoExhibition, demoObjects, demoSegments, demoVenues } from '../src/data/demo';

const venue: Venue = {
  id: 'v',
  name: 'Test',
  country: 'KR',
  timeZone: 'Asia/Seoul',
  weeklyHours: [10, 10, 10, 10, 10, 10, 10],
  extraLitHoursPerDay: 0,
  closures: ['2027-01-03'],
  specialEvents: [{ date: '2027-01-02', extraHours: 4, label: 'Late opening' }],
};
const venues = new Map([[venue.id, venue]]);
const obj: CollectionObject = {
  id: 'o', title: 'Obj', medium: 'watercolor', sensitivity: 'high', yearFrom: 1900, yearTo: 1900,
  themes: ['a'], roles: ['anchor'], dims: { w: 1, h: 1, d: 1 }, budget: { windowDays: 30, limitLuxHours: 10_000 },
  minViewingLux: 50, status: 'available',
};
const run = (end: string, lux = 50): ExposureSegment => ({
  objectId: 'o', venueId: 'v', start: '2027-01-01', end, lux, kind: 'planned',
});

const demo = () => ({
  objects: new Map(demoObjects.map((o) => [o.id, o])),
  segments: demoSegments,
  venues: new Map(demoVenues.map((v) => [v.id, v])),
});

test('dates: strict ISO validation and weekday', () => {
  assert.equal(isIsoDate('2027-02-29'), false);
  assert.equal(isIsoDate('2028-02-29'), true);
  assert.equal(isIsoDate("2027-01-01' OR 1=1"), false);
  assert.equal(weekday('2027-01-03'), 0); // Sunday
  assert.equal(addDays('2027-12-31', 1), '2028-01-01');
  assert.match(todayIn('Asia/Tokyo'), /^\d{4}-\d{2}-\d{2}$/);
});

test('litHours: closures, special events', () => {
  assert.equal(litHours(venue, '2027-01-01'), 10);
  assert.equal(litHours(venue, '2027-01-02'), 14);
  assert.equal(litHours(venue, '2027-01-03'), 0);
});

test('forecast: within budget is OK', () => {
  const f = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-05'), otherSegments: [], venues, asOf: '2027-01-01' });
  // 4 lit days: 10+14+0+10+10 = 44 h × 50 lx
  assert.equal(f.plannedLuxHours, 2200);
  assert.equal(f.verdict, 'OK');
});

test('forecast: closed-form max lux actually fits the budget', () => {
  const f = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-30'), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.equal(f.verdict, 'BREACH');
  const dimmed = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-30', f.maxLuxForFullRun), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.equal(dimmed.verdict, 'OK');
  const brighter = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-30', f.maxLuxForFullRun + 2), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.notEqual(brighter.verdict, 'OK');
});

test('forecast: last safe day is the latest end that stays under threshold', () => {
  const f = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-30'), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.ok(f.lastSafeDay);
  const cut = forecastSlot({ object: obj, slotId: 's', planned: run(f.lastSafeDay!), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.equal(cut.verdict, 'OK');
  const oneMore = forecastSlot({ object: obj, slotId: 's', planned: run(addDays(f.lastSafeDay!, 1)), otherSegments: [], venues, asOf: '2027-01-01' });
  assert.notEqual(oneMore.verdict, 'OK');
});

test('forecast: old exposure ages out of the rolling window', () => {
  const old: ExposureSegment = { objectId: 'o', venueId: 'v', start: '2026-11-01', end: '2026-11-10', lux: 100, kind: 'history' };
  const f = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-05'), otherSegments: [old], venues, asOf: '2027-01-01' });
  assert.equal(f.remainingLuxHours, 10_000);
  assert.equal(f.verdict, 'OK');
});

test('forecast: flags a later tour leg pushed over budget (downstream risk)', () => {
  const tourLeg: ExposureSegment = { objectId: 'o', venueId: 'v', start: '2027-01-15', end: '2027-01-25', lux: 50, kind: 'planned', exhibitionKey: 'TOUR' };
  const f = forecastSlot({ object: obj, slotId: 's', planned: run('2027-01-08'), otherSegments: [tourLeg], venues, asOf: '2027-01-01' });
  assert.ok(f.downstreamRisk, 'expected downstream risk');
  assert.ok(f.downstreamRisk!.date >= '2027-01-15');
});

test('scenario: pitch demo — two-week extension breaches watercolour and ledger only', () => {
  const r = runScenario({ exhibition: demoExhibition, extendDays: 14, asOf: DEMO_AS_OF, ...demo() });
  const v = Object.fromEntries(r.slots.map((p) => [p.forecast.objectId, p.forecast.verdict]));
  assert.deepEqual(v, { 'OBJ-MS-1789': 'BREACH', 'OBJ-WC-1871': 'BREACH', 'OBJ-TX-1925': 'OK' });
  const wc = r.slots.find((p) => p.forecast.objectId === 'OBJ-WC-1871')!;
  assert.equal(wc.mitigation.type, 'split');
  assert.equal(wc.substitute?.objectId, 'OBJ-WC-1868');
  assert.ok(wc.tasks.some((t) => t.kind === 'approval' && t.needsApproval));
  assert.deepEqual(r.unresolved, []);
});

test('scenario: original dates are safe', () => {
  const r = runScenario({ exhibition: demoExhibition, extendDays: 0, asOf: DEMO_AS_OF, ...demo() });
  assert.equal(r.counts.breach, 0);
});

test('scenario: rejects absurd extension input', () => {
  assert.throws(() => runScenario({ exhibition: demoExhibition, extendDays: 10_000, asOf: DEMO_AS_OF, ...demo() }));
  assert.throws(() => runScenario({ exhibition: demoExhibition, extendDays: 1.5, asOf: DEMO_AS_OF, ...demo() }));
});

test('substitutes: respect chronology, resting status, and case size', () => {
  const d = demo();
  const slot = demoExhibition.slots.find((s) => s.slotId === 'S1')!;
  const c = rankSubstitutes({ exhibition: demoExhibition, slot, from: '2027-02-13', to: '2027-02-26', asOf: DEMO_AS_OF, ...d });
  const ids = c.map((x) => x.objectId);
  assert.ok(ids.includes('OBJ-MS-1792'));
  assert.ok(!ids.includes('OBJ-MS-1801'), 'resting object must be excluded');
  assert.ok(!ids.includes('OBJ-DR-1950'), 'out-of-sequence object must be excluded');
  assert.ok(!ids.includes('OBJ-TX-1930'), 'does not fit the case');
});
