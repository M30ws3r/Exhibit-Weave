import { addDays, fromDayNumber, toDayNumber, weekday } from './dates';
import type {
  CollectionObject,
  ExposureSegment,
  IsoDate,
  SlotForecast,
  Venue,
  Verdict,
} from './types';

/** Default share of the budget held back for meter uncertainty and schedule drift. */
export const DEFAULT_SAFETY_MARGIN = 0.1;

/** Hours the lights are on at a venue on a given local date. */
export function litHours(venue: Venue, date: IsoDate): number {
  if (venue.closures.includes(date)) return 0;
  const base = venue.weeklyHours[weekday(date)] ?? 0;
  if (base <= 0) return 0;
  const events = venue.specialEvents
    .filter((e) => e.date === date)
    .reduce((sum, e) => sum + e.extraHours, 0);
  return base + venue.extraLitHoursPerDay + events;
}

/** Effective (damage-weighted) lux-hours a segment adds on one date. */
export function segmentDoseOn(seg: ExposureSegment, venue: Venue, date: IsoDate): number {
  if (date < seg.start || date > seg.end) return 0;
  return litHours(venue, date) * seg.lux * (seg.damageFactor ?? 1) * (seg.dutyCycle ?? 1);
}

/** Daily effective dose keyed by day number, summed over all segments. */
export function dailyDose(
  segments: ExposureSegment[],
  venues: Map<string, Venue>,
): Map<number, number> {
  const out = new Map<number, number>();
  for (const seg of segments) {
    if (seg.start > seg.end) continue;
    const venue = venues.get(seg.venueId);
    if (!venue) throw new Error('Unknown venue for segment');
    const from = toDayNumber(seg.start);
    const to = toDayNumber(seg.end);
    for (let n = from; n <= to; n++) {
      const dose = segmentDoseOn(seg, venue, fromDayNumber(n));
      if (dose > 0) out.set(n, (out.get(n) ?? 0) + dose);
    }
  }
  return out;
}

/** Prefix sums so any rolling-window total is O(1). */
class Rolling {
  private readonly prefix: Float64Array;
  constructor(
    daily: Map<number, number>,
    private readonly lo: number,
    hi: number,
  ) {
    this.prefix = new Float64Array(hi - lo + 2);
    for (let n = lo; n <= hi; n++) {
      const i = n - lo;
      this.prefix[i + 1] = (this.prefix[i] ?? 0) + (daily.get(n) ?? 0);
    }
  }
  /** Sum of daily dose over (end - window, end]. */
  window(end: number, windowDays: number): number {
    const hiIdx = Math.max(0, Math.min(end - this.lo + 1, this.prefix.length - 1));
    const loIdx = Math.max(0, Math.min(end - windowDays - this.lo + 1, this.prefix.length - 1));
    return (this.prefix[hiIdx] ?? 0) - (this.prefix[loIdx] ?? 0);
  }
}

export interface ForecastInput {
  object: CollectionObject;
  slotId: string;
  /** The planned display under evaluation (scenario start/end, lux, venue). */
  planned: ExposureSegment;
  /** Everything else known for this object: past displays and committed future plans (loans, tour legs). */
  otherSegments: ExposureSegment[];
  venues: Map<string, Venue>;
  asOf: IsoDate;
  safetyMargin?: number;
}

/**
 * Rolling-window forecast for one object in one slot.
 *
 * - Exposure older than the window ages out, so budget "comes back" over time.
 * - Committed future legs (tour venues, loans) are scanned too, so a local
 *   extension that pushes a later venue over budget is caught here.
 * - Dose is linear in illuminance, so the highest lux that keeps the whole plan
 *   inside budget is solved in closed form, and the last safe day is found by
 *   binary search on the run's end date.
 */
export function forecastSlot(input: ForecastInput): SlotForecast & {
  downstreamRisk?: { date: IsoDate; venueId: string };
} {
  const { object, planned, otherSegments, venues, asOf } = input;
  const margin = input.safetyMargin ?? DEFAULT_SAFETY_MARGIN;
  const { windowDays, limitLuxHours } = object.budget;
  const threshold = limitLuxHours * (1 - margin);

  const start = planned.start < asOf ? asOf : planned.start;
  const run: ExposureSegment = { ...planned, start };
  const startDay = toDayNumber(start);
  const endDay = toDayNumber(run.end);

  const futureEnds = otherSegments
    .filter((s) => s.end >= start)
    .map((s) => toDayNumber(s.end));
  const scanEnd = Math.max(endDay, ...futureEnds);
  const earliest = Math.min(
    toDayNumber(asOf) - windowDays,
    ...otherSegments.map((s) => toDayNumber(s.start)),
  );

  const base = new Rolling(dailyDose(otherSegments, venues), earliest, scanEnd);
  const unitDaily = dailyDose([{ ...run, lux: 1 }], venues);
  const unit = new Rolling(unitDaily, earliest, scanEnd);
  const lux = run.lux;

  const usedBefore = base.window(toDayNumber(asOf) - 1, windowDays);
  const remainingLuxHours = Math.max(0, limitLuxHours - usedBefore);
  let plannedLuxHours = 0;
  for (const v of unitDaily.values()) plannedLuxHours += v * lux;

  let peak = 0;
  let riskDay: number | undefined;
  let breachDay: number | undefined;
  let maxLux = Number.POSITIVE_INFINITY;
  for (let n = startDay; n <= scanEnd; n++) {
    const b = base.window(n, windowDays);
    const k = unit.window(n, windowDays);
    const rolling = b + k * lux;
    peak = Math.max(peak, rolling);
    if (riskDay === undefined && rolling > threshold) riskDay = n;
    if (breachDay === undefined && rolling > limitLuxHours) breachDay = n;
    if (k > 0) maxLux = Math.min(maxLux, Math.max(0, (threshold - b) / k));
  }

  const utilisation = peak / limitLuxHours;
  const verdict: Verdict =
    utilisation > 1 ? 'BREACH' : utilisation > 1 - margin ? 'AT_RISK' : 'OK';

  const lastSafe = riskDay === undefined ? undefined : lastSafeEnd();
  const result: SlotForecast & { downstreamRisk?: { date: IsoDate; venueId: string } } = {
    slotId: input.slotId,
    objectId: object.id,
    title: object.title,
    remainingLuxHours: Math.round(remainingLuxHours),
    plannedLuxHours: Math.round(plannedLuxHours),
    peakUtilisation: Math.round(utilisation * 1000) / 1000,
    verdict,
    breachDate: breachDay === undefined ? undefined : fromDayNumber(breachDay),
    lastSafeDay: lastSafe === undefined ? undefined : fromDayNumber(lastSafe),
    maxLuxForFullRun: Number.isFinite(maxLux) ? Math.floor(maxLux) : lux,
  };
  if (riskDay !== undefined && riskDay > endDay) {
    const date = fromDayNumber(riskDay);
    const leg = otherSegments.find((s) => s.start <= date && s.end >= date);
    result.downstreamRisk = { date, venueId: leg?.venueId ?? run.venueId };
  }
  return result;

  /** Latest end day for this run that keeps every future day under threshold. */
  function lastSafeEnd(): number | undefined {
    const fits = (cut: number): boolean => {
      if (cut < startDay) return true;
      const truncated = new Rolling(
        dailyDose([{ ...run, end: fromDayNumber(cut) }], venues),
        earliest,
        scanEnd,
      );
      for (let n = startDay; n <= scanEnd; n++) {
        if (base.window(n, windowDays) + truncated.window(n, windowDays) > threshold) return false;
      }
      return true;
    };
    if (!fits(startDay)) return undefined;
    let lo = startDay;
    let hi = endDay;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (fits(mid)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
}

export type Mitigation =
  | { type: 'none' }
  | { type: 'dim'; toLux: number; reason: string }
  | { type: 'split'; lastSafeDay: IsoDate; substituteFrom: IsoDate; reason: string }
  | { type: 'substitute'; reason: string };

/** Least disruptive intervention first: dim → split the run → substitute. */
export function chooseMitigation(
  f: SlotForecast,
  object: CollectionObject,
  runStart: IsoDate,
  minSplitDays = 7,
): Mitigation {
  if (f.verdict === 'OK') return { type: 'none' };
  const dimTo = Math.floor(f.maxLuxForFullRun / 5) * 5;
  if (dimTo >= object.minViewingLux) {
    return {
      type: 'dim',
      toLux: dimTo,
      reason: `Dimming to ${dimTo} lx keeps the whole plan inside budget (viewing floor ${object.minViewingLux} lx).`,
    };
  }
  if (f.lastSafeDay && toDayNumber(f.lastSafeDay) - toDayNumber(runStart) + 1 >= minSplitDays) {
    return {
      type: 'split',
      lastSafeDay: f.lastSafeDay,
      substituteFrom: addDays(f.lastSafeDay, 1),
      reason: `Object can stay until ${f.lastSafeDay}; a substitute covers the rest of the run.`,
    };
  }
  return { type: 'substitute', reason: 'Not enough budget left for a meaningful share of the run.' };
}
