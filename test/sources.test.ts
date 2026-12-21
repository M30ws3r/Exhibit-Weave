import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fetcher } from '../src/sources/exhibitions';
import { searchParis } from '../src/sources/fr-paris';
import { fetchText } from '../src/sources/http';
import { searchItaly } from '../src/sources/it-europeana';
import { searchJapan } from '../src/sources/jp-tomuco';
import { searchKorea } from '../src/sources/kr-cultureinfo';
import { searchInputV2, searchSources } from '../src/sources/registry';

type Call = { url: string; headers?: Record<string, string> };
function fake(responses: Array<{ status?: number; body: string }>, calls: Call[] = []): Fetcher {
  let i = 0;
  return async (url, init) => {
    calls.push({ url, headers: init?.headers });
    const r = responses[Math.min(i++, responses.length - 1)]!;
    const status = r.status ?? 200;
    return { ok: status < 400, status, text: async () => r.body };
  };
}

const KR_XML = `<?xml version="1.0" encoding="UTF-8"?><response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header>
<body><items>
<item><seq>1</seq><title><![CDATA[근대 수채화 특별전 <b>빛</b>]]></title><startDate>20261201</startDate><endDate>20270228</endDate><place>국립현대미술관</place><realmName>전시</realmName><area>서울</area></item>
<item><seq>2</seq><title>오페라 갈라</title><startDate>20261220</startDate><endDate>20261220</endDate><place>예술의전당</place><realmName>음악</realmName><area>서울</area></item>
</items></body></response>`;

test('KR: parses 한눈에보는문화정보 period2 XML, keeps exhibitions only, key never in errors', async () => {
  const calls: Call[] = [];
  const r = await searchKorea(fake([{ body: KR_XML }], calls), '수채화', '2026-12-19', { EW_DATA_GO_KR_SERVICE_KEY: 'k+ey/=' });
  assert.equal(r.available, true);
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0]!.title, '근대 수채화 특별전 빛');
  assert.equal(r.items[0]!.start, '2026-12-01');
  assert.equal(r.items[0]!.end, '2027-02-28');
  const u = new URL(calls[0]!.url);
  assert.equal(u.hostname, 'apis.data.go.kr');
  assert.equal(u.pathname, '/B553457/cultureinfo/period2');
  assert.equal(u.searchParams.get('serviceKey'), 'k+ey/='); // URL-encoded on the wire, decoded here
  assert.equal(u.searchParams.get('from'), '20261219');
  assert.equal(u.searchParams.get('to'), '20270118');
  assert.equal(u.searchParams.get('keyword'), '수채화');
});

test('KR: gateway error (unregistered key) becomes a safe note', async () => {
  const xml = '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>';
  const r = await searchKorea(fake([{ body: xml }]), '', '2026-12-19', { EW_DATA_GO_KR_SERVICE_KEY: 'secret-key' });
  assert.equal(r.available, false);
  assert.match(r.note!, /Service key/);
  assert.ok(!JSON.stringify(r).includes('secret-key'));
});

test('KR: unexpected field names are reported, not silently empty', async () => {
  const xml = '<response><header><resultCode>00</resultCode></header><body><items><item><TITLE_X>a</TITLE_X></item></items></body></response>';
  const r = await searchKorea(fake([{ body: xml }]), '', '2026-12-19', { EW_DATA_GO_KR_SERVICE_KEY: 'k' });
  assert.match(r.note!, /did not match/);
});

test('KR: no key configured', async () => {
  const r = await searchKorea(fake([{ body: '' }]), '', '2026-12-19', {});
  assert.equal(r.available, false);
});

test('FR: falls back when the tag field name is rejected (taxonomy merge)', async () => {
  const calls: Call[] = [];
  const ok = JSON.stringify({ results: [{ title: 'Exposition Aquarelles', tags: ['Expositions', 'Peinture'], address_name: 'Petit Palais', date_start: '2026-11-01T10:00:00+00:00', date_end: '2027-03-01T18:00:00+00:00', url: 'https://quefaire.paris.fr/1' }] });
  const r = await searchParis(fake([{ status: 400, body: '{}' }, { body: ok }], calls), 'aquarelle"; DROP', '2026-12-19');
  assert.equal(calls.length, 2);
  assert.equal(new URL(calls[0]!.url).searchParams.get('refine'), 'tags:Expositions');
  assert.equal(new URL(calls[1]!.url).searchParams.get('refine'), 'qfap_tags:Expositions');
  assert.ok(!new URL(calls[1]!.url).searchParams.get('where')!.includes('";'));
  assert.equal(r.items[0]!.venue, 'Petit Palais');
  assert.equal(r.items[0]!.end, '2027-03-01');
});

test('FR: a valid filter that matches nothing falls through to the next one', async () => {
  const calls: Call[] = [];
  const none = JSON.stringify({ results: [] });
  const body = JSON.stringify({ results: [{ title: 'Exposition Monet', tags: [] }] });
  const r = await searchParis(fake([{ body: none }, { body: none }, { body }], calls), '', '2026-12-21');
  assert.equal(calls.length, 3);
  assert.deepEqual(r.items.map((x) => x.title), ['Exposition Monet']);
  const empty = await searchParis(fake([{ body: none }, { body: none }, { body: none }]), '', '2026-12-21');
  assert.equal(empty.available, true);
  assert.match(empty.note!, /No current exhibitions/);
});

test('FR: full-text fallback keeps only exhibitions', async () => {
  const body = JSON.stringify({ results: [{ title: 'Concert', tags: ['Musique'] }, { title: 'Grande exposition', tags: [] }] });
  const r = await searchParis(fake([{ status: 400, body: '{}' }, { status: 400, body: '{}' }, { body }]), '', '2026-12-19');
  assert.deepEqual(r.items.map((x) => x.title), ['Grande exposition']);
});

test('JP: ToMuCo JSON-LD, single object or array, English name preferred', async () => {
  const one = JSON.stringify({ '@id': 'https://museumcollection.tokyo/works/123/', 'schema:name': [{ '@language': 'ja', '@value': '両国花火' }, { '@language': 'en', '@value': 'Fireworks at Ryogoku' }], 'schema:isPartOf': { 'schema:name': 'Edo-Tokyo Museum' }, 'schema:dateCreated': '1858' });
  const r = await searchJapan(fake([{ body: one }]), '花火');
  assert.equal(r.kind, 'collections');
  assert.equal(r.items[0]!.title, 'Fireworks at Ryogoku');
  assert.equal(r.items[0]!.venue, 'Edo-Tokyo Museum');
  assert.equal(r.items[0]!.url, 'https://museumcollection.tokyo/works/123/');
  const many = await searchJapan(fake([{ body: `[${one},${one}]` }]), '花火');
  assert.equal(many.items.length, 2);
  const calls: Call[] = [];
  const dflt = await searchJapan(fake([{ body: one }], calls), '');
  assert.equal(calls.length, 0);
  assert.match(dflt.note!, /loan candidates/);
});

test('IT: Europeana with key in header, falls back to wskey on 401', async () => {
  const calls: Call[] = [];
  const body = JSON.stringify({ success: true, items: [{ title: ['Veduta di Venezia'], dataProvider: ['Gallerie dell’Accademia'], year: ['1760'], guid: 'https://www.europeana.eu/item/1/2' }] });
  const r = await searchItaly(fake([{ status: 401, body: '' }, { body }], calls), 'Venezia', { EW_EUROPEANA_KEY: 'abc' });
  assert.equal(calls[0]!.headers?.['X-Api-Key'], 'abc');
  assert.equal(new URL(calls[0]!.url).searchParams.get('wskey'), null);
  assert.equal(new URL(calls[1]!.url).searchParams.get('wskey'), 'abc');
  assert.equal(new URL(calls[1]!.url).searchParams.get('qf'), 'COUNTRY:italy');
  assert.equal(r.items[0]!.title, 'Veduta di Venezia');
});

test('registry: a source that fails or returns garbage is reported unavailable, not as an error', async () => {
  const r = await searchSources('JP', '水彩', fake([{ body: '<html>maintenance</html>' }]), '2026-12-21');
  assert.equal(r.available, false);
  assert.equal(r.kind, 'collections');
  assert.match(r.note!, /did not respond/);
  const down = await searchSources('FR', '', fake([{ status: 503, body: '' }]), '2026-12-21');
  assert.equal(down.available, false);
});

test('registry: CN is explicit about why nothing is connected; input schema accepts CN', async () => {
  const r = await searchSources('CN', '', fake([{ body: '' }]), '2026-12-19');
  assert.equal(r.available, false);
  assert.match(r.note!, /trade fairs/);
  assert.equal(searchInputV2.parse({ country: 'CN' }).query, '');
  assert.throws(() => searchInputV2.parse({ country: 'XX' }));
});

test('http: only allowlisted https hosts', async () => {
  const f = fake([{ body: 'x' }]);
  await assert.rejects(fetchText(f, 'https://evil.example/'));
  await assert.rejects(fetchText(f, 'http://api.europeana.eu/'));
  assert.equal(await fetchText(f, 'https://museumcollection.tokyo/works/'), 'x');
});

test('DE: DDB v2 museum search, Solr syntax stripped, attribution attached, item link built', async () => {
  const { searchGermany } = await import('../src/sources/de-ddb');
  const calls: Call[] = [];
  const body = JSON.stringify({ response: { numFound: 1, docs: [{ id: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', label: 'Aquarell: Hafen bei Nacht', provider_fct: ['Kunsthalle Bremen'] }] } });
  const r = await searchGermany(fake([{ body }], calls), 'Aquarell" OR *:*');
  const u = new URL(calls[0]!.url);
  assert.equal(u.hostname, 'api.deutsche-digitale-bibliothek.de');
  assert.equal(u.pathname, '/2/search/index/search/select');
  assert.equal(u.searchParams.get('fq'), 'sector_fct:sec_06');
  assert.equal(u.searchParams.get('q'), 'Aquarell OR');
  assert.equal(r.attribution?.text, 'Powered by Deutsche Digitale Bibliothek');
  assert.equal(r.items[0]!.venue, 'Kunsthalle Bremen');
  assert.equal(r.items[0]!.url, 'https://www.deutsche-digitale-bibliothek.de/item/ABCDEFGHIJKLMNOPQRSTUVWXYZ234567');
  const emptyCalls: Call[] = [];
  const empty = await searchGermany(fake([{ body }], emptyCalls), '');
  assert.equal(emptyCalls.length, 0);
  assert.equal(empty.items.length, 0);
  assert.match(empty.note!, /loan candidates/);
});

test('registry: exhibition schedules ranked current → upcoming → past, with a note when nothing is live', async () => {
  const { rankBySchedule } = await import('../src/sources/registry');
  const base = { country: 'US' as const, kind: 'exhibitions' as const, available: true, source: 's' };
  const mk = (title: string, start?: string, end?: string) => ({ source: 's', title, venue: 'v', start, end, untrusted: true as const });
  const r = rankBySchedule({ ...base, items: [mk('old', '1952-02-07', '1952-03-16'), mk('soon', '2027-03-01', '2027-06-01'), mk('now', '2026-10-01', '2027-01-31'), mk('undated-old', '1888-01-01'), mk('no-dates')] }, '2026-12-21');
  assert.deepEqual(r.items.map((x) => `${x.title}:${x.status}`), ['now:current', 'soon:upcoming', 'old:past', 'undated-old:past', 'no-dates:unknown']);
  assert.equal(r.note, undefined);
  const past = rankBySchedule({ ...base, items: [mk('a', '1930-07-24', '1930-10-12'), mk('b', '2011-01-22', '2011-04-17')] }, '2026-12-21');
  assert.equal(past.items[0]!.title, 'b');
  assert.match(past.note!, /No current or upcoming/);
});

test('US: asks AIC for not-yet-ended exhibitions first, falls back to full history', async () => {
  const { searchUnitedStates } = await import('../src/sources/us-artic');
  const now = JSON.stringify({ data: [{ title: 'Now: Watercolors', aic_start_at: '2026-10-01T00:00:00-05:00', aic_end_at: '2027-02-01T00:00:00-06:00' }] });
  const calls: Call[] = [];
  const r = await searchUnitedStates(fake([{ body: now }], calls), 'watercolor', '2026-12-21');
  assert.equal(calls.length, 1);
  const es = JSON.parse(new URL(calls[0]!.url).searchParams.get('params')!);
  assert.deepEqual(es, { query: { range: { aic_end_at: { gte: 'now/d' } } }, q: 'watercolor' });
  assert.equal(r.items[0]!.title, 'Now: Watercolors');

  const old = JSON.stringify({ data: [{ title: 'Old show', aic_start_at: '1975-09-24T00:00:00-05:00', aic_end_at: '1975-11-02T00:00:00-06:00' }] });
  const calls2: Call[] = [];
  const r2 = await searchUnitedStates(fake([{ status: 500, body: '' }, { body: old }], calls2), 'watercolor', '2026-12-21');
  // Filter ignored upstream (old rows come back) → also falls back.
  const calls3: Call[] = [];
  await searchUnitedStates(fake([{ body: old }, { body: old }], calls3), 'watercolor', '2026-12-21');
  assert.equal(calls3.length, 2);
  assert.equal(calls2.length, 2);
  assert.equal(new URL(calls2[1]!.url).searchParams.get('q'), 'watercolor');
  assert.equal(r2.items[0]!.title, 'Old show');
});

test('keywords: art terms map to each source language; unknown words stay as typed', async () => {
  const { localizeKeyword } = await import('../src/sources/keywords');
  for (const q of ['water lily', 'waterlily', 'Water-Lilies', 'water lilies', 'Nymphéas']) {
    assert.equal(localizeKeyword(q, 'ko').term, '수련', q);
  }
  assert.equal(localizeKeyword('water lily', 'fr').term, 'nymphéas');
  assert.equal(localizeKeyword('수련', 'en').term, 'water lily');
  assert.equal(localizeKeyword('Monet water lilies', 'ko').term, '모네 수련');
  assert.equal(localizeKeyword('watercolor', 'ko').term, '수채화');
  assert.equal(localizeKeyword('반 고흐', 'en').term, 'van gogh');
  assert.deepEqual(localizeKeyword('Hanbit', 'ko'), { term: 'Hanbit', changed: false, also: [], dropped: [] });
  assert.deepEqual(localizeKeyword('수련', 'ko'), { term: '수련', changed: false, also: [], dropped: [] });
  assert.deepEqual(localizeKeyword('', 'ko'), { term: '', changed: false, also: [], dropped: [] });
  // "water lily" in every interface language reaches the Korean source as 수련
  for (const q of ['Seerosen', 'nenúfares', 'ninfee', 'ninfeias', 'waterlelies', 'näckrosor', 'åkander', 'vannliljer', 'lumpeet',
    'lekníny', 'lekno', 'lilie wodne', 'tavirózsa', 'nuferi', 'vesiroosid', 'vatnalilja', 'nilüfer', 'кувшинки', '睡蓮', 'スイレン', '睡莲', 'زنابق الماء']) {
    assert.equal(localizeKeyword(q, 'ko').term, '수련', q);
  }
  assert.equal(localizeKeyword('Monet Seerosen', 'ko').term, '모네 수련');
  assert.equal(localizeKeyword('ACUARELA', 'fr').term, 'aquarelle');
  assert.equal(localizeKeyword('Işık', 'ko').term, '빛');
  const { glossaryCollisions } = await import('../src/sources/keywords');
  assert.deepEqual(glossaryCollisions(), []);
});

test('registry: an English keyword searches Korea in Korean, and falls back to the words as typed', async () => {
  const prev = process.env.EW_DATA_GO_KR_SERVICE_KEY;
  process.env.EW_DATA_GO_KR_SERVICE_KEY = 'k';
  try {
    const calls: Call[] = [];
    const r = await searchSources('KR', 'water lily', fake([{ body: KR_XML }], calls), '2026-12-19');
    assert.equal(new URL(calls[0]!.url).searchParams.get('keyword'), '수련');
    assert.equal(r.searchedAs, '수련');
    assert.equal(calls.length, 1);

    const empty = KR_XML.replace(/<items>[\s\S]*<\/items>/, '<items></items>');
    const calls2: Call[] = [];
    const r2 = await searchSources('KR', 'watercolor', fake([{ body: empty }, { body: KR_XML }], calls2), '2026-12-19');
    assert.deepEqual(calls2.map((c) => new URL(c.url).searchParams.get('keyword')), ['수채화', 'watercolor']);
    assert.equal(r2.items.length, 1);
    assert.equal(r2.searchedAs, undefined);

    const calls3: Call[] = [];
    await searchSources('KR', '수련', fake([{ body: KR_XML }], calls3), '2026-12-19');
    assert.equal(calls3.length, 1);
    assert.equal(new URL(calls3[0]!.url).searchParams.get('keyword'), '수련');
  } finally {
    if (prev === undefined) delete process.env.EW_DATA_GO_KR_SERVICE_KEY; else process.env.EW_DATA_GO_KR_SERVICE_KEY = prev;
  }
});

test('registry: Korean 건축 searches Chicago for architecture and architect, merged without duplicates', async () => {
  const { localizeKeyword } = await import('../src/sources/keywords');
  assert.deepEqual(localizeKeyword('건축', 'en'), { term: 'architecture', changed: true, also: ['architect', 'architectural'], dropped: [] });
  const aic = (titles: string[]) => JSON.stringify({ data: titles.map((t, i) => ({ id: i, title: t, aic_start_at: '2026-11-01T00:00:00-06:00', aic_end_at: '2027-03-01T00:00:00-06:00' })) });
  const calls: Call[] = [];
  const r = await searchSources('US', '건축', fake([
    { body: aic(['Chicago Architecture Now']) },
    { body: aic(['The Architect’s Desk', 'Chicago Architecture Now']) },
    { body: aic(['Chicago Architecture Now']) },
  ], calls), '2026-12-22');
  const qs = calls.map((c) => { const u = new URL(c.url); return u.searchParams.get('q') ?? JSON.parse(u.searchParams.get('params') ?? '{}').q; });
  assert.deepEqual(qs, ['architecture', 'architect', 'architectural']);
  assert.deepEqual(r.items.map((i) => i.title).sort(), ['Chicago Architecture Now', 'The Architect’s Desk']);
  assert.equal(r.searchedAs, 'architecture / architect / architectural');
});

test('keywords: Chicago and Paris understand Korean, Japanese, Chinese and Arabic searches', async () => {
  const { localizeKeyword } = await import('../src/sources/keywords');
  const cases: Array<[string, string, string]> = [
    ['수련', 'water lily', 'nymphéas'], ['睡蓮', 'water lily', 'nymphéas'], ['睡莲', 'water lily', 'nymphéas'],
    ['زنابق الماء', 'water lily', 'nymphéas'], ['건축', 'architecture', 'architecture'], ['建築', 'architecture', 'architecture'],
    ['建筑', 'architecture', 'architecture'], ['عمارة', 'architecture', 'architecture'], ['水彩画', 'watercolour', 'aquarelle'],
    ['사진', 'photography', 'photographie'], ['写真', 'photography', 'photographie'], ['攝影', 'photography', 'photographie'],
    ['تصوير', 'photography', 'photographie'], ['モネ', 'monet', 'monet'], ['莫奈', 'monet', 'monet'], ['مونيه', 'monet', 'monet'],
  ];
  for (const [q, en, fr] of cases) {
    assert.equal(localizeKeyword(q, 'en').term, en, `${q} → en`);
    assert.equal(localizeKeyword(q, 'fr').term, fr, `${q} → fr`);
  }
  // typed without spaces
  assert.equal(localizeKeyword('莫奈睡莲', 'en').term, 'monet water lily');
  assert.equal(localizeKeyword('モネの睡蓮', 'en').term, 'monet water lily');
  assert.equal(localizeKeyword('모네수련', 'fr').term, 'monet nymphéas');
  // unknown words in a script the source cannot read are left out, not sent
  assert.deepEqual(localizeKeyword('모네 특별전', 'en'), { term: 'monet', changed: true, also: [], dropped: ['특별전'] });
  assert.deepEqual(localizeKeyword('特別展', 'fr'), { term: '', changed: true, also: [], dropped: ['特別展'] });
  // unknown Latin words still reach Chicago; Hangul and Latin both reach Korea
  assert.equal(localizeKeyword('Monet Hokusai', 'en').term, 'monet Hokusai');
  assert.equal(localizeKeyword('BTS 사진', 'ko').term, 'BTS 사진');
});

test('registry: a query with no readable word lists all current exhibitions and says why', async () => {
  const aic = JSON.stringify({ data: [{ id: 1, title: 'Current Show', aic_start_at: '2026-11-01T00:00:00-06:00', aic_end_at: '2027-03-01T00:00:00-06:00' }] });
  const calls: Call[] = [];
  const r = await searchSources('US', '特別展', fake([{ body: aic }], calls), '2026-12-22');
  const u = new URL(calls[0]!.url);
  assert.equal(u.searchParams.get('q') ?? JSON.parse(u.searchParams.get('params') ?? '{}').q, undefined);
  assert.equal(r.items.length, 1);
  assert.match(r.note ?? '', /特別展/);
});
