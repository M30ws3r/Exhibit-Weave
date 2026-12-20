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

export async function searchUnitedStates(fetcher: Fetcher, query: string): Promise<SourceResultV2> {
  const q = cleanText(query, 80);
  const params = new URLSearchParams({ limit: '100', fields: 'id,title,aic_start_at,aic_end_at,status,gallery_title,web_url' });
  if (q) params.set('q', q);
  const path = q ? 'exhibitions/search' : 'exhibitions';
  const body = JSON.parse(
    await fetchText(fetcher, `https://api.artic.edu/api/v1/${path}?${params}`, { 'AIC-User-Agent': 'ExhibitWeave (Codegeist prototype)' }),
  );
  const data: Record<string, unknown>[] = Array.isArray(body?.data) ? body.data : [];
  const items = data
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
  return { country: 'US', kind: 'exhibitions', available: true, source: US_SOURCE, items };
}
