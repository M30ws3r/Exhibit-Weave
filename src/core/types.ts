/**
 * Domain model for ExhibitWeave.
 * Dates are venue-local calendar dates in ISO form (YYYY-MM-DD); exposure is
 * accounted per local day, so a touring object crossing time zones is handled
 * by each venue's own calendar.
 */

export type IsoDate = string;

/** CIE 157:2004-style responsivity classes; the conservator can override any default. */
export type Sensitivity = 'high' | 'medium' | 'low' | 'none';

export interface Dimensions {
  w: number;
  h: number;
  d: number;
}

export interface ExposureBudget {
  /** Rolling window in days (e.g. 365). Exposure older than this "ages out". */
  windowDays: number;
  /** Conservator-set limit of effective lux-hours inside the window. */
  limitLuxHours: number;
}

export interface CollectionObject {
  id: string;
  title: string;
  medium: string;
  sensitivity: Sensitivity;
  yearFrom: number;
  yearTo: number;
  themes: string[];
  roles: string[];
  dims: Dimensions;
  budget: ExposureBudget;
  /** Lowest illuminance the curator/conservator accepts for viewing this object. */
  minViewingLux: number;
  status: 'available' | 'on_display' | 'on_loan' | 'resting';
  /** Optional facsimile available for the slot (cheapest fallback). */
  hasFacsimile?: boolean;
}

export interface SpecialEvent {
  date: IsoDate;
  extraHours: number;
  label: string;
}

export interface Venue {
  id: string;
  name: string;
  country: string;
  timeZone: string;
  /** Lit hours per weekday, index 0 = Sunday. */
  weeklyHours: [number, number, number, number, number, number, number];
  /** Lights-on time outside public hours (cleaning, security rounds). */
  extraLitHoursPerDay: number;
  closures: IsoDate[];
  specialEvents: SpecialEvent[];
}

/** A period during which an object sits under light at a venue. */
export interface ExposureSegment {
  objectId: string;
  venueId: string;
  start: IsoDate;
  end: IsoDate; // inclusive
  lux: number;
  /** Relative damage weighting of the light source vs. reference (conservator-set, default 1). */
  damageFactor?: number;
  /** Fraction of lit time the object is actually lit (motion sensors / covers), default 1. */
  dutyCycle?: number;
  kind: 'history' | 'planned';
  exhibitionKey?: string;
}

export interface Slot {
  slotId: string;
  order: number;
  objectId: string;
  lux: number;
  themes: string[];
  role: string;
  caseDims: Dimensions;
  damageFactor?: number;
  dutyCycle?: number;
}

export interface Exhibition {
  key: string;
  title: string;
  venueId: string;
  start: IsoDate;
  end: IsoDate;
  ordering: 'chronological' | 'thematic';
  jiraIssueKey?: string;
  slots: Slot[];
}

export type Verdict = 'OK' | 'AT_RISK' | 'BREACH';

export interface SlotForecast {
  slotId: string;
  objectId: string;
  title: string;
  /** Budget left in the rolling window on the as-of date. */
  remainingLuxHours: number;
  /** Effective exposure planned from as-of date to exhibition end. */
  plannedLuxHours: number;
  /** Peak rolling-window usage over the plan, as a fraction of the limit. */
  peakUtilisation: number;
  verdict: Verdict;
  /** First day the rolling sum would cross the safety threshold, if any. */
  breachDate?: IsoDate;
  /** Last day the object can stay on display without crossing the threshold. */
  lastSafeDay?: IsoDate;
  /** Highest illuminance that keeps the whole run inside budget. */
  maxLuxForFullRun: number;
}
