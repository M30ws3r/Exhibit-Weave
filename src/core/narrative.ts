import { forecastSlot } from './exposure';
import type {
  CollectionObject,
  Exhibition,
  ExposureSegment,
  IsoDate,
  Slot,
  Venue,
} from './types';

/** Media that a conservator would usually consider interchangeable in a case. */
const MEDIUM_FAMILY: Record<string, string> = {
  watercolor: 'works-on-paper',
  drawing: 'works-on-paper',
  print: 'works-on-paper',
  manuscript: 'paper-text',
  'rare-book': 'paper-text',
  document: 'paper-text',
  photograph: 'photographic',
  textile: 'textile',
  costume: 'textile',
  oil: 'painting',
  ceramic: 'inorganic',
  metal: 'inorganic',
};

export interface Candidate {
  objectId: string;
  title: string;
  score: number; // 0..100
  reasons: string[];
  /** Budget share still free after covering the gap, 0..1. */
  headroom: number;
}

export interface SubstituteRequest {
  exhibition: Exhibition;
  slot: Slot;
  from: IsoDate;
  to: IsoDate;
  objects: Map<string, CollectionObject>;
  segments: ExposureSegment[];
  venues: Map<string, Venue>;
  asOf: IsoDate;
  /** Years of slack allowed when keeping chronological order. */
  periodToleranceYears?: number;
  /** Objects already promised to other slots in this plan. */
  reserved?: Set<string>;
}

function jaccard(a: string[], b: string[]): number {
  const A = new Set(a.map((s) => s.toLowerCase()));
  const B = new Set(b.map((s) => s.toLowerCase()));
  if (A.size === 0 && B.size === 0) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

function periodOverlap(a: CollectionObject, b: CollectionObject): number {
  const lo = Math.max(a.yearFrom, b.yearFrom);
  const hi = Math.min(a.yearTo, b.yearTo);
  const span = Math.max(a.yearTo, b.yearTo) - Math.min(a.yearFrom, b.yearFrom) + 1;
  if (hi >= lo) return (hi - lo + 1) / span;
  const gap = lo - hi;
  return Math.max(0, 0.5 - gap / 100); // near misses still earn a little
}

function fits(obj: CollectionObject, slot: Slot): boolean {
  return obj.dims.w <= slot.caseDims.w && obj.dims.h <= slot.caseDims.h && obj.dims.d <= slot.caseDims.d;
}

function overlaps(seg: ExposureSegment, from: IsoDate, to: IsoDate): boolean {
  return seg.start <= to && seg.end >= from;
}

/**
 * Rank substitutes that keep the exhibition's story intact.
 * Hard constraints: fits the case, available for the dates, keeps chronological
 * order between neighbouring slots, and its own exposure budget survives the gap.
 * Soft score: theme overlap, period match, narrative role, medium family, headroom.
 */
export function rankSubstitutes(req: SubstituteRequest): Candidate[] {
  const { exhibition, slot, objects, segments, venues, from, to, asOf } = req;
  const original = objects.get(slot.objectId);
  if (!original) return [];
  const tolerance = req.periodToleranceYears ?? 15;
  const ordered = [...exhibition.slots].sort((x, y) => x.order - y.order);
  const idx = ordered.findIndex((s) => s.slotId === slot.slotId);
  const prev = idx > 0 ? objects.get(ordered[idx - 1]!.objectId) : undefined;
  const next = idx >= 0 && idx < ordered.length - 1 ? objects.get(ordered[idx + 1]!.objectId) : undefined;
  const onShow = new Set(exhibition.slots.map((s) => s.objectId));

  const out: Candidate[] = [];
  for (const cand of objects.values()) {
    if (cand.id === original.id || onShow.has(cand.id) || req.reserved?.has(cand.id)) continue;
    if (cand.status === 'on_loan' || cand.status === 'resting') continue;
    if (!fits(cand, slot)) continue;
    const own = segments.filter((s) => s.objectId === cand.id);
    if (own.some((s) => s.kind === 'planned' && overlaps(s, from, to))) continue;

    if (exhibition.ordering === 'chronological') {
      const mid = (cand.yearFrom + cand.yearTo) / 2;
      if (prev && mid < prev.yearFrom - tolerance) continue;
      if (next && mid > next.yearTo + tolerance) continue;
    }

    const lux = Math.max(Math.min(slot.lux, cand.minViewingLux * 2), cand.minViewingLux);
    const f = forecastSlot({
      object: cand,
      slotId: slot.slotId,
      planned: {
        objectId: cand.id,
        venueId: exhibition.venueId,
        start: from,
        end: to,
        lux,
        damageFactor: slot.damageFactor,
        dutyCycle: slot.dutyCycle,
        kind: 'planned',
        exhibitionKey: exhibition.key,
      },
      otherSegments: own,
      venues,
      asOf,
    });
    if (f.verdict !== 'OK') continue;

    const theme = jaccard(cand.themes, [...slot.themes, ...original.themes]);
    const period = periodOverlap(cand, original);
    const role = cand.roles.includes(slot.role) ? 1 : 0;
    const famA = MEDIUM_FAMILY[cand.medium] ?? cand.medium;
    const famB = MEDIUM_FAMILY[original.medium] ?? original.medium;
    const medium = famA === famB ? 1 : 0;
    const headroom = Math.max(0, 1 - f.peakUtilisation);

    const score = Math.round(
      100 * (0.4 * theme + 0.2 * period + 0.15 * role + 0.1 * medium + 0.15 * headroom),
    );
    const reasons: string[] = [];
    const shared = cand.themes.filter((t) =>
      [...slot.themes, ...original.themes].map((x) => x.toLowerCase()).includes(t.toLowerCase()),
    );
    if (shared.length) reasons.push(`Shares themes: ${shared.join(', ')}`);
    reasons.push(`Period ${cand.yearFrom}–${cand.yearTo} (original ${original.yearFrom}–${original.yearTo})`);
    if (role) reasons.push(`Can play the "${slot.role}" role in the story`);
    if (medium) reasons.push(`Same material family (${famA})`);
    reasons.push(`Uses ${Math.round(f.peakUtilisation * 100)}% of its own budget at ${lux} lx`);
    out.push({ objectId: cand.id, title: cand.title, score, reasons, headroom: Math.round(headroom * 100) / 100 });
  }
  return out.sort((a, b) => b.score - a.score);
}
