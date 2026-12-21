import { z } from 'zod';
import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { searchGermany } from './de-ddb';
import { searchParis } from './fr-paris';
import { searchItaly } from './it-europeana';
import { searchJapan } from './jp-tomuco';
import { searchKorea } from './kr-cultureinfo';
import { searchUnitedStates } from './us-artic';

/**
 * v0.2 source registry. Added as a new module so the v0.1 adapter file (exhibitions.ts) stays intact;
 * only the US adapter is still taken from there.
 *
 *   kind = 'exhibitions' → current/upcoming exhibition schedules (tour planning, loan availability)
 *   kind = 'collections' → works held by other institutions (loan candidates for substitution)
 */

export const countryV2 = z.enum(['US', 'FR', 'KR', 'JP', 'IT', 'DE', 'CN']);
export type CountryV2 = z.infer<typeof countryV2>;

export const searchInputV2 = z.object({
  country: countryV2,
  query: z.string().max(80).transform((s) => cleanText(s, 80)).default(''),
});

export interface ExternalItem {
  source: string;
  title: string;
  venue: string;
  start?: string;
  end?: string;
  dated?: string;
  medium?: string;
  url?: string;
  /** For exhibition schedules: relative to the venue's today. */
  status?: 'current' | 'upcoming' | 'past' | 'unknown';
  untrusted: true;
}

export interface SourceResultV2 {
  country: CountryV2;
  kind: 'exhibitions' | 'collections';
  available: boolean;
  source: string;
  note?: string;
  /** Attribution the provider requires to be shown with its data (e.g. DDB "Powered by"). */
  attribution?: { text: string; href: string };
  items: ExternalItem[];
}

export const COUNTRY_TZ: Record<CountryV2, string> = {
  US: 'America/Chicago',
  FR: 'Europe/Paris',
  KR: 'Asia/Seoul',
  JP: 'Asia/Tokyo',
  IT: 'Europe/Rome',
  DE: 'Europe/Berlin',
  CN: 'Asia/Shanghai',
};

const MAX_SHOWN = 15;

/** Current first, then upcoming (soonest first), then past (most recent first). */
export function rankBySchedule(r: SourceResultV2, today: string): SourceResultV2 {
  if (r.kind !== 'exhibitions' || !r.available) return r;
  const withStatus = r.items.map((it) => {
    const started = !it.start || it.start <= today;
    const notEnded = !it.end || it.end >= today;
    // Without an end date an old start date means we cannot tell it is still on: treat as past.
    const status: ExternalItem['status'] = !it.start && !it.end
      ? 'unknown'
      : it.start && it.start > today ? 'upcoming' : started && notEnded && (it.end || (it.start && it.start >= addYears(today, -1))) ? 'current' : 'past';
    return { ...it, status };
  });
  const order = { current: 0, upcoming: 1, past: 2, unknown: 3 } as const;
  withStatus.sort((a, b) => {
    const d = order[a.status!] - order[b.status!];
    if (d !== 0) return d;
    if (a.status === 'upcoming') return (a.start ?? '').localeCompare(b.start ?? '');
    return (b.end ?? b.start ?? '').localeCompare(a.end ?? a.start ?? '');
  });
  const live = withStatus.filter((x) => x.status === 'current' || x.status === 'upcoming').length;
  const note =
    live === 0 && withStatus.length > 0
      ? 'No current or upcoming exhibitions matched — showing the most recent past exhibitions for reference.'
      : r.note;
  return { ...r, note, items: withStatus.slice(0, MAX_SHOWN) };
}

function addYears(iso: string, years: number): string {
  return `${Number(iso.slice(0, 4)) + years}${iso.slice(4)}`;
}

export async function searchSources(country: CountryV2, query: string, fetcher: Fetcher, today: string): Promise<SourceResultV2> {
  try {
    return rankBySchedule(await searchRaw(country, query, fetcher, today), today);
  } catch (e) {
    // An outside service being down or changing its format is not an app error: say so plainly.
    console.warn('[ew] source failed', country, e instanceof Error ? e.name : 'unknown');
    return {
      country, kind: COLLECTION_COUNTRIES.has(country) ? 'collections' : 'exhibitions', available: false, source: SOURCE_LABEL[country], items: [],
      note: 'This open-data service did not respond just now. Try again in a moment.',
    };
  }
}

const COLLECTION_COUNTRIES = new Set<CountryV2>(['JP', 'IT', 'DE']);
const SOURCE_LABEL: Record<CountryV2, string> = {
  US: 'Art Institute of Chicago API', FR: 'Paris Open Data', KR: '한국문화정보원 한눈에보는문화정보', JP: 'Tokyo Museum Collection (ToMuCo) API',
  IT: 'Europeana API', DE: 'Deutsche Digitale Bibliothek API v2', CN: 'not connected',
};

async function searchRaw(country: CountryV2, query: string, fetcher: Fetcher, today: string): Promise<SourceResultV2> {
  switch (country) {
    case 'US':
      return searchUnitedStates(fetcher, query, today);
    case 'FR':
      return searchParis(fetcher, query, today);
    case 'KR':
      return searchKorea(fetcher, query, today);
    case 'JP':
      return searchJapan(fetcher, query);
    case 'IT':
      return searchItaly(fetcher, query);
    case 'DE':
      return searchGermany(fetcher, query);
    case 'CN':
      return {
        country: 'CN', kind: 'exhibitions', available: false, source: 'not connected', items: [],
        note: 'No open museum-exhibition feed for China. Available sources (KOTRA overseas trade fairs, commercial event APIs) cover trade fairs, not museum displays.',
      };
  }
}
