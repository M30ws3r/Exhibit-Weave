import type { IsoDate } from './types';

const DAY_MS = 86_400_000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
  if (!ISO_RE.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

export function toDayNumber(d: IsoDate): number {
  if (!isIsoDate(d)) throw new RangeError('Invalid date');
  return Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY_MS);
}

export function fromDayNumber(n: number): IsoDate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(d: IsoDate, days: number): IsoDate {
  return fromDayNumber(toDayNumber(d) + days);
}

/** 0 = Sunday, matching Venue.weeklyHours. */
export function weekday(d: IsoDate): number {
  return new Date(toDayNumber(d) * DAY_MS).getUTCDay();
}

/** Today's calendar date at a venue, so a touring plan uses each venue's local day. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}
