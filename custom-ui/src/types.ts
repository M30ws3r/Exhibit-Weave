/* Shapes returned by the existing Forge resolvers (src/resolvers.ts). The UI only displays them. */

export type Verdict = 'OK' | 'AT_RISK' | 'BREACH';

export interface Forecast {
  slotId: string;
  objectId: string;
  title: string;
  remainingLuxHours: number;
  plannedLuxHours: number;
  peakUtilisation: number;
  verdict: Verdict;
  breachDate?: string;
  lastSafeDay?: string;
  maxLuxForFullRun: number;
  downstreamRisk?: { date: string; venueId: string };
}

export type Mitigation =
  | { type: 'none' }
  | { type: 'dim'; toLux: number; reason: string }
  | { type: 'split'; lastSafeDay: string; substituteFrom: string; reason: string }
  | { type: 'substitute'; reason: string };

export interface Candidate {
  objectId: string;
  title: string;
  score: number;
  reasons: string[];
  headroom: number;
}

export interface TaskDraft {
  kind: string;
  slotId: string;
  objectId: string;
  summary: string;
  dueDate: string;
  needsApproval: boolean;
}

export interface SlotPlan {
  forecast: Forecast;
  mitigation: Mitigation;
  candidates: Candidate[];
  substitute?: Candidate;
  tasks: TaskDraft[];
}

export interface ScenarioResult {
  exhibitionKey: string;
  title: string;
  asOf: string;
  originalEnd: string;
  scenarioEnd: string;
  counts: { ok: number; atRisk: number; breach: number };
  slots: SlotPlan[];
  unresolved: string[];
}

export interface CatalogObject {
  id: string;
  title: string;
  medium: string;
  sensitivity: string;
  yearFrom: number;
  yearTo: number;
  themes: string[];
  roles: string[];
  status: string;
  limitLuxHours: number;
  windowDays: number;
  minViewingLux: number;
  onDisplay: boolean;
}

export interface Catalog {
  exhibition: { key: string; title: string; start: string; end: string; ordering: string; jiraIssueKey?: string };
  venue?: { name: string; country: string; timeZone: string };
  objects: CatalogObject[];
}

export interface ExhibitionSummary {
  key: string;
  title: string;
  start: string;
  end: string;
}

export type CountryCode = 'US' | 'FR' | 'KR' | 'JP' | 'IT' | 'DE' | 'CN';

export interface ExternalItem {
  source: string;
  title: string;
  venue: string;
  start?: string;
  end?: string;
  dated?: string;
  medium?: string;
  url?: string;
  status?: 'current' | 'upcoming' | 'past' | 'unknown';
  untrusted: true;
}

export interface SourceResult {
  country: CountryCode;
  kind: 'exhibitions' | 'collections';
  available: boolean;
  source: string;
  note?: string;
  attribution?: { text: string; href: string };
  /** The keyword as sent to the source, when the server translated it into the source's language. */
  searchedAs?: string;
  items: ExternalItem[];
}

export interface SubstituteResult {
  slotId: string;
  from: string;
  to: string;
  candidates: Candidate[];
}
