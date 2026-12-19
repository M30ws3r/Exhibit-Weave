import { addDays, isIsoDate } from '../core/dates';
import { cleanText } from '../security/validate';
import type { Fetcher } from './exhibitions';
import { fetchText } from './http';
import type { SourceResultV2 } from './registry';

/**
 * Korea — 한국문화정보원_한눈에보는문화정보조회서비스 (data.go.kr OpenAPI 15138937, XML, 자동승인).
 * Operation: 기간별 문화정보 목록조회 → https://apis.data.go.kr/B553457/cultureinfo/period2
 * Request params per the culture.go.kr guide: serviceKey, PageNo, numOfrows, from, to, keyword.
 *
 * Response item field names are parsed defensively (title/startDate/endDate/place/realmName/area/seq/thumbnail).
 * If the provider's names differ, the result carries a parse note instead of silently returning nothing.
 */

export const KR_SOURCE = '한국문화정보원 한눈에보는문화정보 (data.go.kr 15138937)';
const ENDPOINT = 'https://apis.data.go.kr/B553457/cultureinfo/period2';

function field(block: string, ...tags: string[]): string {
  for (const tag of tags) {
    const m = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, 'i').exec(block);
    if (m?.[1]) return m[1].trim();
  }
  return '';
}

function ymdToIso(s: string): string | undefined {
  const digits = s.replace(/\D/g, '').slice(0, 8);
  const iso = digits.length === 8 ? `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}` : '';
  return isIsoDate(iso) ? iso : undefined;
}

/** data.go.kr reports gateway errors with HTTP 200 and an XML error body. */
function gatewayError(xml: string): string | undefined {
  const code = field(xml, 'resultCode', 'returnReasonCode');
  const msg = field(xml, 'resultMsg', 'returnAuthMsg', 'errMsg');
  if (!code && !msg) return undefined;
  if (code && /^0+$/.test(code)) return undefined; // 00 / 0000 = OK
  if (!code && /^(OK|NORMAL)/i.test(msg)) return undefined;
  // Map well-known codes to a safe, actionable note (no key, no URL).
  if (['20', '30', '31'].includes(code) || /SERVICE_KEY|ACCESS_DENIED|PERMISSION/i.test(msg)) {
    return 'Service key not accepted yet (new keys can take a few hours to activate) or not approved for this API.';
  }
  if (['22', '23'].includes(code) || /LIMIT/i.test(msg)) return 'Daily or per-second call limit reached.';
  return 'Provider returned an error.';
}

export async function searchKorea(fetcher: Fetcher, query: string, today: string, env: NodeJS.ProcessEnv = process.env): Promise<SourceResultV2> {
  const key = env.EW_DATA_GO_KR_SERVICE_KEY ?? env.EW_KCISA_SERVICE_KEY;
  const base = { country: 'KR' as const, kind: 'exhibitions' as const, source: KR_SOURCE };
  if (!key) return { ...base, available: false, note: 'Set the encrypted Forge variable EW_DATA_GO_KR_SERVICE_KEY.', items: [] };

  const ymd = (d: string) => d.replace(/-/g, '');
  const params = new URLSearchParams({
    serviceKey: key, // URLSearchParams applies the UTF-8 URL encoding the guide asks for (use the *Decoding* key)
    PageNo: '1',
    numOfrows: '50',
    from: ymd(today),
    to: ymd(addDays(today, 30)),
  });
  const q = cleanText(query, 40);
  if (q) params.set('keyword', q);

  const xml = await fetchText(fetcher, `${ENDPOINT}?${params}`);
  const err = gatewayError(xml);
  if (err) return { ...base, available: false, note: err, items: [] };

  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi)?.slice(0, 50) ?? [];
  const parsed = blocks.map((b) => ({
    realm: field(b, 'realmName', 'realmname', 'serviceName'),
    item: {
      source: 'data.go.kr',
      title: cleanText(field(b, 'title'), 200),
      venue: cleanText([field(b, 'place'), field(b, 'area'), field(b, 'sigungu')].filter(Boolean).join(' · '), 160),
      start: ymdToIso(field(b, 'startDate', 'startdate')),
      end: ymdToIso(field(b, 'endDate', 'enddate')),
      untrusted: true as const,
    },
  }));
  const withTitle = parsed.filter((p) => p.item.title);
  // Keep exhibitions (전시/미술); if the realm field is absent, keep everything rather than drop data.
  const exhibitions = withTitle.filter((p) => !p.realm || /전시|미술|exhibit/i.test(p.realm)).map((p) => p.item);
  const note =
    blocks.length > 0 && withTitle.length === 0
      ? 'Response received but item fields did not match the expected names — check the API spec and update kr-cultureinfo.ts.'
      : undefined;
  return { ...base, available: true, note, items: exhibitions.slice(0, 15) };
}
