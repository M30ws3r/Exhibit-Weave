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

export const DEFAULT_JP_KEYWORD = '水彩';
export const JP_SOURCE = 'Tokyo Museum Collection (ToMuCo) API';

export async function searchJapan(fetcher: Fetcher, query: string): Promise<SourceResultV2> {
  const base = { country: 'JP' as const, kind: 'collections' as const, source: JP_SOURCE };
  const typed = cleanText(query, 60);
  // With no keyword, show watercolours (the medium most exposed to light) instead of an empty page.
  const q = typed || DEFAULT_JP_KEYWORD;
  const note = typed ? undefined : `Showing collection works for “${DEFAULT_JP_KEYWORD}” (watercolour). Enter a keyword to search.`;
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
  return { ...base, available: true, note, items };
}
