import { loadWorld } from './data/db';
import { ensureReady } from './service';

/**
 * Read-only, non-sensitive object metadata for the redesigned Jira page (captions, cards,
 * replacement comparison). Values come straight from the stored records — no recalculation.
 * Encrypted fields (storage location, insurance value, lender contact) are never included.
 */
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

export async function objectCatalog(exhibitionKey: string): Promise<Catalog> {
  await ensureReady();
  const w = await loadWorld(exhibitionKey);
  const shown = new Set(w.exhibition.slots.map((s) => s.objectId));
  const venue = w.venues.get(w.exhibition.venueId);
  return {
    exhibition: {
      key: w.exhibition.key,
      title: w.exhibition.title,
      start: w.exhibition.start,
      end: w.exhibition.end,
      ordering: w.exhibition.ordering,
      jiraIssueKey: w.exhibition.jiraIssueKey,
    },
    venue: venue ? { name: venue.name, country: venue.country, timeZone: venue.timeZone } : undefined,
    objects: [...w.objects.values()].map((o) => ({
      id: o.id,
      title: o.title,
      medium: o.medium,
      sensitivity: o.sensitivity,
      yearFrom: o.yearFrom,
      yearTo: o.yearTo,
      themes: o.themes,
      roles: o.roles,
      status: o.status,
      limitLuxHours: o.budget.limitLuxHours,
      windowDays: o.budget.windowDays,
      minViewingLux: o.minViewingLux,
      onDisplay: shown.has(o.id),
    })),
  };
}
