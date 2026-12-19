import { isIsoDate } from '../core/dates';
import { cleanText } from '../security/validate';

/**
 * Real-time lookup of current exhibitions in other countries — used to check
 * whether a loan candidate or touring partner venue is already showing work,
 * and to plan tour legs. Every hostname is declared in manifest egress.
 *
 * Results are UNTRUSTED: text is stripped of markup/control characters and
 * truncated before it can reach the UI or the Rovo agent (prompt-injection guard).
 */

export type Country = 'US' | 'FR' | 'KR' | 'JP' | 'IT';

export interface ExternalExhibition {
  source: string;
  title: string;
  venue: string;
  start?: string;
  end?: string;
  url?: string;
  untrusted: true;
}

export interface SourceResult {
  country: Country;
  available: boolean;
  source: string;
  note?: string;
  items: ExternalExhibition[];
}

export type Fetcher = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const TIMEOUT_MS = 8000;
const MAX_BODY = 1_000_000;
const ALLOWED_HOSTS = new Set(['api.artic.edu', 'opendata.paris.fr', 'apis.data.go.kr']);

async function getText(fetcher: Fetcher, url: string, headers?: Record<string, string>): Promise<string> {
  const host = new URL(url).hostname;
  if (!ALLOWED_HOSTS.has(host) || !url.startsWith('https://')) throw new Error('Host not allowed');
  const res = await Promise.race([
    fetcher(url, { headers }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Upstream timeout')), TIMEOUT_MS)),
  ]);
  if (!res.ok) throw new Error(`Upstream ${res.status}`);
  const body = await res.text();
  if (body.length > MAX_BODY) throw new Error('Upstream response too large');
  return body;
}

const date = (v: unknown) => {
  const s = typeof v === 'string' ? v.slice(0, 10) : '';
  return isIsoDate(s) ? s : undefined;
};
const safeUrl = (v: unknown) => (typeof v === 'string' && /^https:\/\/[^\s<>"]{1,300}$/.test(v) ? v : undefined);

/** Art Institute of Chicago public API (no key). */
async function us(fetcher: Fetcher, q: string): Promise<SourceResult> {
  const params = new URLSearchParams({ limit: '10', fields: 'id,title,aic_start_at,aic_end_at,status,gallery_title,web_url' });
  if (q) params.set('q', q);
  const path = q ? 'exhibitions/search' : 'exhibitions';
  const body = JSON.parse(await getText(fetcher, `https://api.artic.edu/api/v1/${path}?${params}`, { 'AIC-User-Agent': 'ExhibitWeave (Codegeist prototype)' }));
  const data: unknown[] = Array.isArray(body?.data) ? body.data : [];
  return {
    country: 'US', available: true, source: 'Art Institute of Chicago API',
    items: data.map((d: any) => ({
      source: 'artic.edu', title: cleanText(d?.title, 200), venue: cleanText(d?.gallery_title ?? 'Art Institute of Chicago', 120),
      start: date(d?.aic_start_at), end: date(d?.aic_end_at), url: safeUrl(d?.web_url), untrusted: true as const,
    })).filter((x) => x.title),
  };
}

/** Ville de Paris "Que faire à Paris ?" open data (no key), filtered to exhibitions. */
async function fr(fetcher: Fetcher, q: string): Promise<SourceResult> {
  const params = new URLSearchParams({ limit: '10', refine: 'qfap_tags:Expositions', order_by: 'date_start desc' });
  // Quotes/backslashes removed so the keyword cannot break out of the ODSQL string literal.
  const term = q.replace(/["'\\]/g, ' ').trim();
  if (term) params.set('where', `search("${term}")`);
  const body = JSON.parse(await getText(fetcher, `https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/records?${params}`));
  const data: unknown[] = Array.isArray(body?.results) ? body.results : [];
  return {
    country: 'FR', available: true, source: 'Paris Open Data — Que faire à Paris ?',
    items: data.map((d: any) => ({
      source: 'opendata.paris.fr', title: cleanText(d?.title, 200), venue: cleanText(d?.address_name ?? 'Paris', 120),
      start: date(d?.date_start), end: date(d?.date_end), url: safeUrl(d?.url), untrusted: true as const,
    })).filter((x) => x.title),
  };
}

function xmlField(block: string, tag: string): string {
  const m = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`).exec(block);
  return m?.[1] ?? '';
}
const compactDate = (s: string) => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s);

/**
 * Korea Culture Information Service (한국문화정보원) performance/exhibition API via data.go.kr.
 * Needs a service key in the encrypted Forge variable EW_KCISA_SERVICE_KEY.
 * Beta: verify parameter and field names against the approved API spec before relying on it.
 */
async function kr(fetcher: Fetcher, q: string, today: string): Promise<SourceResult> {
  const key = process.env.EW_KCISA_SERVICE_KEY;
  const source = '한국문화정보원 공연전시정보 API (data.go.kr)';
  if (!key) return { country: 'KR', available: false, source, note: 'Service key not configured.', items: [] };
  const ymd = today.replace(/-/g, '');
  const params = new URLSearchParams({ serviceKey: key, from: ymd, to: ymd, cPage: '1', rows: '30' });
  if (q) params.set('keyword', q);
  const xml = await getText(fetcher, `https://apis.data.go.kr/B553457/nopenapi/rest/publicperformancedisplays/period?${params}`);
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g)?.slice(0, 30) ?? [];
  const items = blocks
    .filter((b) => /전시|exhibit/i.test(xmlField(b, 'realmName')) || !xmlField(b, 'realmName'))
    .map((b) => ({
      source: 'data.go.kr', title: cleanText(xmlField(b, 'title'), 200), venue: cleanText(xmlField(b, 'place'), 120),
      start: date(compactDate(xmlField(b, 'startDate'))), end: date(compactDate(xmlField(b, 'endDate'))), untrusted: true as const,
    }))
    .filter((x) => x.title)
    .slice(0, 10);
  return { country: 'KR', available: true, source, items };
}

export async function searchExhibitions(country: Country, query: string, fetcher: Fetcher, today: string): Promise<SourceResult> {
  const q = cleanText(query, 80);
  switch (country) {
    case 'US':
      return us(fetcher, q);
    case 'FR':
      return fr(fetcher, q);
    case 'KR':
      return kr(fetcher, q, today);
    case 'JP':
    case 'IT':
      return {
        country, available: false, source: 'not configured', items: [],
        note: 'No open real-time exhibition feed is wired up yet. Add the partner venue calendar as a tour leg, or connect a national feed.',
      };
  }
}
