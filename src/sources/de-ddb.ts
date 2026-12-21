import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText, textOf } from './http';
import type { SourceResultV2 } from './registry';

/**
 * Germany — Deutsche Digitale Bibliothek (DDB) API v2, no key required for read routes.
 * GET https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select?q=…&rows=…&fq=sector_fct:sec_06
 * Solr response: { response: { numFound, docs: [...] } }. sec_06 = Museum sector.
 * Collection items (loan candidates), not schedules.
 *
 * Terms: metadata is CC0, but applications must be labelled "Powered by Deutsche Digitale Bibliothek"
 * (logo linked to the DDB homepage). Media files are NOT CC0 — we show no images, only metadata + a link.
 */

export const DEFAULT_DE_KEYWORD = 'Aquarell';
export const DE_SOURCE = 'Deutsche Digitale Bibliothek API v2 (museums)';
export const DDB_HOME = 'https://www.deutsche-digitale-bibliothek.de/';
const ENDPOINT = 'https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select';
// Solr query syntax characters are stripped so a keyword stays a plain term search.
const SOLR_SPECIAL = /[+\-&|!(){}[\]^"~*?:\\/]/g;

export async function searchGermany(fetcher: Fetcher, query: string): Promise<SourceResultV2> {
  const attribution = { text: 'Powered by Deutsche Digitale Bibliothek', href: DDB_HOME };
  const base = { country: 'DE' as const, kind: 'collections' as const, source: DE_SOURCE, attribution };
  const typed = cleanText(query, 60).replace(SOLR_SPECIAL, ' ').replace(/\s+/g, ' ').trim();
  // With no keyword, show watercolours (the medium most exposed to light) instead of an empty page.
  const q = typed || DEFAULT_DE_KEYWORD;
  const note = typed ? undefined : `Showing museum objects for “${DEFAULT_DE_KEYWORD}” (watercolour). Enter a keyword to search.`;
  const params = new URLSearchParams({ q, rows: '15', fq: 'sector_fct:sec_06' });
  const body = JSON.parse(await fetchText(fetcher, `${ENDPOINT}?${params}`, { Accept: 'application/json' }));
  const docs: Record<string, unknown>[] = Array.isArray(body?.response?.docs) ? body.response.docs : [];
  const items = docs
    .map((d) => {
      const id = typeof d.id === 'string' ? d.id : '';
      return {
        source: 'deutsche-digitale-bibliothek.de',
        title: cleanText(textOf(d.label ?? d.title), 200),
        venue: cleanText(textOf(d.provider_fct ?? d.provider ?? d.place_fct) || 'Deutsche Digitale Bibliothek', 160),
        url: /^[A-Z0-9]{20,40}$/.test(id) ? `${DDB_HOME}item/${id}` : undefined,
        untrusted: true as const,
      };
    })
    .filter((x) => x.title);
  return { ...base, available: true, note, items };
}
