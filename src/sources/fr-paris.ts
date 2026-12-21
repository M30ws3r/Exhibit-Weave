import { isIsoDate } from '../core/dates';
import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText, UpstreamError } from './http';
import type { SourceResultV2 } from './registry';

/**
 * Paris — Ville de Paris "Que faire à Paris ?" (opendata.paris.fr, Explore API v2.1, no key).
 * The dataset merged its "categories" and "tags" taxonomies into tags only (noted on data.gouv.fr).
 * The exact tag field name is not pinned here: we try the known filters in order and fall back to
 * full-text search, then confirm "exposition" client-side, so a schema rename degrades gracefully.
 */

export const FR_SOURCE = 'Paris Open Data — Que faire à Paris ?';
const BASE = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/records';

const date = (v: unknown) => {
  const s = typeof v === 'string' ? v.slice(0, 10) : '';
  return isIsoDate(s) ? s : undefined;
};
const safeUrl = (v: unknown) => (typeof v === 'string' && /^https:\/\/[^\s<>"]{1,300}$/.test(v) ? v : undefined);
const tagText = (r: Record<string, unknown>) =>
  [r.tags, r.qfap_tags, r.category].map((v) => (Array.isArray(v) ? v.join(' ') : typeof v === 'string' ? v : '')).join(' ');

export async function searchParis(fetcher: Fetcher, query: string, today: string): Promise<SourceResultV2> {
  const term = cleanText(query, 80).replace(/["'\\]/g, ' ').trim();
  const kw = term ? ` AND search("${term}")` : '';
  const current = `date_end >= date'${today}'`;
  const attempts: Array<Record<string, string>> = [
    { where: `${current}${kw}`, refine: 'tags:Expositions' },
    { where: `${current}${kw}`, refine: 'qfap_tags:Expositions' },
    { where: `${current} AND search("exposition")${kw}` },
  ];

  let lastStatus = 0;
  let lastEmpty: SourceResultV2 | undefined;
  for (const a of attempts) {
    const params = new URLSearchParams({ limit: '20', order_by: 'date_start desc', ...a });
    try {
      const body = JSON.parse(await fetchText(fetcher, `${BASE}?${params}`));
      const rows: Record<string, unknown>[] = Array.isArray(body?.results) ? body.results : [];
      const refined = 'refine' in a;
      const items = rows
        // Full-text fallback can match non-exhibitions; keep only rows whose tags or title say exposition.
        .filter((r) => refined || /expo/i.test(tagText(r)) || /expo/i.test(String(r.title ?? '')))
        .map((r) => ({
          source: 'opendata.paris.fr',
          title: cleanText(r.title, 200),
          venue: cleanText(r.address_name ?? 'Paris', 120),
          start: date(r.date_start),
          end: date(r.date_end),
          url: safeUrl(r.url) ?? safeUrl(r.access_link),
          untrusted: true as const,
        }))
        .filter((x) => x.title);
      const result: SourceResultV2 = { country: 'FR', kind: 'exhibitions', available: true, source: FR_SOURCE, items: items.slice(0, 15) };
      // A filter can be valid yet match nothing (tag renamed or re-spelled): try the next one before giving up.
      if (items.length > 0) return result;
      lastEmpty = result;
      continue;
    } catch (e) {
      // 400 = unknown field in this schema version → try the next filter. Anything else is a real failure.
      if (e instanceof UpstreamError && e.status === 400) {
        lastStatus = 400;
        continue;
      }
      throw e;
    }
  }
  if (lastEmpty) return { ...lastEmpty, note: term ? undefined : 'No current exhibitions found in the Paris listing right now.' };
  return { country: 'FR', kind: 'exhibitions', available: false, source: FR_SOURCE, note: `Dataset filters rejected (${lastStatus}); schema may have changed.`, items: [] };
}
