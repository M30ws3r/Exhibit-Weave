import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText, textOf, UpstreamError } from './http';
import type { SourceResultV2 } from './registry';

/**
 * Italy — Europeana Search API filtered to Italian providers (free key: EW_EUROPEANA_KEY).
 * GET https://api.europeana.eu/record/v2/search.json?query=…&qf=COUNTRY:italy&rows=…  (key sent as X-Api-Key header)
 * Collection items, not schedules. Italy's MiC exhibition records (ex DBUnico, MiC.xsd XML, CC BY 3.0)
 * are a bulk export rather than a live API — see docs/DATA_SOURCES.md for the scheduled-import plan.
 */

export const IT_SOURCE = 'Europeana Search API (Italian providers)';

export async function searchItaly(fetcher: Fetcher, query: string, env: NodeJS.ProcessEnv = process.env): Promise<SourceResultV2> {
  const base = { country: 'IT' as const, kind: 'collections' as const, source: IT_SOURCE };
  const key = env.EW_EUROPEANA_KEY;
  if (!key) return { ...base, available: false, note: 'Set the encrypted Forge variable EW_EUROPEANA_KEY (free Europeana API key).', items: [] };
  const q = cleanText(query, 60).replace(/[":\\()]/g, ' ').trim();
  const params = new URLSearchParams({ query: q || '*', qf: 'COUNTRY:italy', rows: '15', profile: 'minimal' });
  const url = `https://api.europeana.eu/record/v2/search.json?${params}`;
  let raw: string;
  try {
    // Prefer the header so the key stays out of URLs; fall back to the long-documented wskey parameter.
    raw = await fetchText(fetcher, url, { 'X-Api-Key': key });
  } catch (e) {
    if (!(e instanceof UpstreamError) || (e.status !== 401 && e.status !== 403)) throw e;
    raw = await fetchText(fetcher, `${url}&${new URLSearchParams({ wskey: key })}`);
  }
  const body = JSON.parse(raw);
  if (body?.success === false) return { ...base, available: false, note: 'Europeana rejected the request (check the key).', items: [] };
  const rows: Record<string, unknown>[] = Array.isArray(body?.items) ? body.items : [];
  const items = rows
    .map((r) => {
      const guid = textOf(r.guid);
      return {
        source: 'europeana.eu',
        title: cleanText(textOf(r.title), 200),
        venue: cleanText(textOf(r.dataProvider), 160),
        dated: cleanText(textOf(r.year), 40) || undefined,
        url: /^https:\/\/www\.europeana\.eu\/[^\s<>"]{1,300}$/.test(guid) ? guid : undefined,
        untrusted: true as const,
      };
    })
    .filter((x) => x.title);
  return { ...base, available: true, items };
}
