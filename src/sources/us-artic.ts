import { isIsoDate } from '../core/dates';
import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText } from './http';
import type { SourceResultV2 } from './registry';

/**
 * United States — Art Institute of Chicago public API (no key), v0.3 adapter.
 * The AIC search covers its whole exhibition history (back to the 1880s), so we fetch a wider page
 * and let the registry rank current → upcoming → past. Replaces the v0.1 US path in exhibitions.ts,
 * which is kept unchanged.
 */

export const US_SOURCE = 'Art Institute of Chicago API';

const date = (v: unknown) => {
  const s = typeof v === 'string' ? v.slice(0, 10) : '';
  return isIsoDate(s) ? s : undefined;
};
const safeUrl = (v: unknown) => (typeof v === 'string' && /^https:\/\/[^\s<>"]{1,300}$/.test(v) ? v : undefined);

const FIELDS = 'id,title,aic_start_at,aic_end_at,status,gallery_title,web_url';
const HEADERS = { 'AIC-User-Agent': 'ExhibitWeave (Codegeist prototype)' };

function toItems(body: unknown) {
  const data: Record<string, unknown>[] = Array.isArray((body as { data?: unknown })?.data) ? (body as { data: Record<string, unknown>[] }).data : [];
  return data
    .map((d) => ({
      source: 'artic.edu',
      title: cleanText(d.title, 200),
      venue: cleanText(d.gallery_title ?? 'Art Institute of Chicago', 120) || 'Art Institute of Chicago',
      start: date(d.aic_start_at),
      end: date(d.aic_end_at),
      url: safeUrl(d.web_url),
      untrusted: true as const,
    }))
    .filter((x) => x.title);
}

/**
 * 1st try: ask AIC only for exhibitions that have not ended yet, using its documented `params`
 * (URL-encoded Elasticsearch JSON) with a range filter on aic_end_at.
 * 2nd try (if that is rejected or finds nothing): plain keyword search over the full history,
 * which the registry then ranks and labels as past.
 */
export async function searchUnitedStates(fetcher: Fetcher, query: string, today: string): Promise<SourceResultV2> {
  const q = cleanText(query, 80);
  const base = { country: 'US' as const, kind: 'exhibitions' as const, available: true, source: US_SOURCE };

  try {
    const es: Record<string, unknown> = { query: { range: { aic_end_at: { gte: 'now/d' } } } };
    if (q) es.q = q;
    const params = new URLSearchParams({ limit: '50', fields: FIELDS, params: JSON.stringify(es) });
    const found = toItems(JSON.parse(await fetchText(fetcher, `https://api.artic.edu/api/v1/exhibitions/search?${params}`, HEADERS)));
    // Double-check on our side in case the filter was ignored upstream.
    const current = found.filter((x) => x.end && x.end >= today);
    if (current.length > 0) return { ...base, items: current };
  } catch {
    // fall through to the plain search below
  }

  const params = new URLSearchParams({ limit: '100', fields: FIELDS });
  if (q) params.set('q', q);
  const path = q ? 'exhibitions/search' : 'exhibitions';
  const items = toItems(JSON.parse(await fetchText(fetcher, `https://api.artic.edu/api/v1/${path}?${params}`, HEADERS)));
  return { ...base, items };
}
