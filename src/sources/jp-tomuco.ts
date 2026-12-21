import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText, textOf } from './http';
import type { SourceResultV2 } from './registry';

/**
 * Japan — Tokyo Museum Collection (ToMuCo) open API, no key.
 * GET https://museumcollection.tokyo/works/?output=json&keyword=…&limit=…
 * Covers collection items of Tokyo Metropolitan Foundation museums (Edo-Tokyo Museum, MOT, Tobikan…),
 * not exhibition schedules. ExhibitWeave uses it to find comparable works held elsewhere
 * (loan candidates) when no in-house substitute passes the constraints.
 * Responses are JSON-LD (schema.org); a single hit is an object, several hits an array.
 */

export const JP_SOURCE = 'Tokyo Museum Collection (ToMuCo) API';

export async function searchJapan(fetcher: Fetcher, query: string): Promise<SourceResultV2> {
  const base = { country: 'JP' as const, kind: 'collections' as const, source: JP_SOURCE };
  const q = cleanText(query, 60);
  if (!q) {
    return { ...base, available: true, note: 'Japan has no open feed of museum exhibition schedules. This source lists Tokyo museum collection works, used as loan candidates when a substitute is needed. Enter a keyword (e.g. 浮世絵, watercolour) to search them.', items: [] };
  }
  const params = new URLSearchParams({ output: 'json', keyword: q, limit: '15' });
  const raw = JSON.parse(await fetchText(fetcher, `https://museumcollection.tokyo/works/?${params}`));
  const rows: Record<string, unknown>[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : [];
  const items = rows
    .map((r) => {
      const partOf = r['schema:isPartOf'];
      const museum = textOf(Array.isArray(partOf) ? partOf[partOf.length - 1] : partOf);
      const id = typeof r['@id'] === 'string' ? r['@id'] : '';
      return {
        source: 'museumcollection.tokyo',
        title: cleanText(textOf(r['schema:name']), 200),
        venue: cleanText(museum || 'Tokyo Metropolitan Foundation for History and Culture', 160),
        dated: cleanText(textOf(r['schema:dateCreated']), 40) || undefined,
        medium: cleanText(textOf(r['schema:material']), 80) || undefined,
        url: /^https:\/\/museumcollection\.tokyo\/[^\s<>"]{1,200}$/.test(id) ? id : undefined,
        untrusted: true as const,
      };
    })
    .filter((x) => x.title);
  return { ...base, available: true, items };
}
