import type { Fetcher } from './exhibitions';

/**
 * Shared HTTPS helper for the country adapters added in v0.2.
 * Every host here must also appear in manifest.yml → permissions.external.fetch.backend.
 */
export const SOURCE_HOSTS = new Set([
  'api.artic.edu',
  'opendata.paris.fr',
  'apis.data.go.kr',
  'museumcollection.tokyo',
  'api.europeana.eu',
  'api.deutsche-digitale-bibliothek.de',
]);

const TIMEOUT_MS = 8000;
const MAX_BODY = 2_000_000;

export class UpstreamError extends Error {
  constructor(readonly status: number) {
    super(`Upstream ${status}`); // never includes the URL, which may carry a service key
    this.name = 'UpstreamError';
  }
}

export async function fetchText(fetcher: Fetcher, url: string, headers?: Record<string, string>): Promise<string> {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !SOURCE_HOSTS.has(u.hostname)) throw new Error('Host not allowed');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      fetcher(url, { headers }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Upstream timeout')), TIMEOUT_MS);
      }),
    ]);
    if (!res.ok) throw new UpstreamError(res.status);
    const body = await res.text();
    if (body.length > MAX_BODY) throw new Error('Upstream response too large');
    return body;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Pulls display text out of plain strings, JSON-LD language maps and arrays, preferring the given languages. */
export function textOf(v: unknown, prefer: string[] = ['en', 'ja', 'it', 'fr', 'ko']): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) {
    for (const lang of prefer) {
      const hit = v.find((x) => x && typeof x === 'object' && (x as Record<string, unknown>)['@language'] === lang);
      if (hit) return textOf(hit, prefer);
    }
    return v.length ? textOf(v[0], prefer) : '';
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('@value' in o) return textOf(o['@value'], prefer);
    if ('schema:name' in o) return textOf(o['schema:name'], prefer);
    for (const lang of prefer) if (lang in o) return textOf(o[lang], prefer);
    if ('def' in o) return textOf(o.def, prefer); // Europeana language maps
  }
  return '';
}
