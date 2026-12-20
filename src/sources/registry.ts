import { z } from 'zod';
import { cleanText } from '../security/validate';
import { searchExhibitions, type Fetcher } from './exhibitions';
import { searchGermany } from './de-ddb';
import { searchParis } from './fr-paris';
import { searchItaly } from './it-europeana';
import { searchJapan } from './jp-tomuco';
import { searchKorea } from './kr-cultureinfo';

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

export async function searchSources(country: CountryV2, query: string, fetcher: Fetcher, today: string): Promise<SourceResultV2> {
  switch (country) {
    case 'US': {
      const r = await searchExhibitions('US', query, fetcher, today);
      return { ...r, country: 'US', kind: 'exhibitions' };
    }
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
