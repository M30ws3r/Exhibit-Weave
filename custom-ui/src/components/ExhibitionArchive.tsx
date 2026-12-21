import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { rovo } from '@forge/bridge';
import banner from '../assets/gallery-960.webp';
import { api, openExternal, prefs } from '../api';
import { backendText, useI18n, type I18n, type MessageKey } from '../i18n';
import { sameLanguage, translateKeyword, useDeviceTranslation } from '../i18n/dataTranslation';
import { SOURCE_LANGUAGE } from '../i18n/locales';
import { IS_DEMO } from '../mode';
import { AGENT } from './CuratorialAssistant';
import type { CountryCode, ExternalItem, SourceResult } from '../types';
import { ArtisticBackground } from './ArtisticBackground';
import { PosterArt } from './Plates';
import { ErrorState, GalleryEmptyState, SkeletonCards } from './States';

// [country, city the source covers (proper noun, not translated) or '' for nationwide]
const COUNTRIES: Array<[CountryCode, string]> = [
  ['US', 'Chicago'],
  ['FR', 'Paris'],
  ['KR', ''],
];
/** Grouped by what each open-data source actually lists, so collection works are never read as live shows. */
// Only sources that publish live exhibition schedules are shown here. Japan, Italy, Germany and China have no
// open live exhibition API we could verify; their collection sources stay available to the Rovo action only.
const GROUPS: Array<[MessageKey, CountryCode[]]> = [
  ['ww.group', ['US', 'FR', 'KR']],
];
const SHOWN = new Set<CountryCode>(GROUPS.flatMap(([, codes]) => codes));
const DDB_LOGO = 'https://www.deutsche-digitale-bibliothek.de/assets/ddb-logo-lg-09861113a626a68e170a03d1cba40d51.svg';

const STATUS: Record<NonNullable<ExternalItem['status']>, MessageKey> = { current: 'ww.st.current', upcoming: 'ww.st.upcoming', past: 'ww.st.past', unknown: 'ww.st.unknown' };

/** Country and language names come from the browser's own CLDR data, so every interface language is covered. */
function displayName(code: string, locale: string, type: 'region' | 'language'): string {
  try { return new Intl.DisplayNames([locale], { type }).of(code) ?? code; } catch { return code; }
}

function StatusChip({ item, kind }: { item: ExternalItem; kind: SourceResult['kind'] }) {
  const { t } = useI18n();
  if (kind === 'collections') return <span className="ew-chip" data-s="collection">{t('ww.collectionWork')}</span>;
  const s = item.status ?? 'unknown';
  return <span className="ew-chip" data-s={s}>{t(STATUS[s])}</span>;
}
const dates = (t: I18n['t'], it: ExternalItem) => (it.start || it.end ? `${it.start ?? '?'} – ${it.end ?? t('ww.open')}` : it.dated ?? t('ww.noDate'));
const yearOf = (it: ExternalItem) => (it.start ?? it.end ?? it.dated ?? '').slice(0, 4) || undefined;

function Attribution({ a }: { a?: SourceResult['attribution'] }) {
  if (!a) return null;
  const ddb = a.href.startsWith('https://www.deutsche-digitale-bibliothek.de/');
  return (
    <button className="ew-link ew-attrib" onClick={() => openExternal(a.href)}>
      {ddb && <img src={DDB_LOGO} alt="Deutsche Digitale Bibliothek" />}
      {a.text}
    </button>
  );
}

type Shown = (s: string) => string;

function ExhibitionCard({ item, kind, country, shown, srcLang }: { item: ExternalItem; kind: SourceResult['kind']; country: string; shown: Shown; srcLang?: string }) {
  const { t } = useI18n();
  const tr = shown(item.title) !== item.title;
  return (
    <article className="ew-exc">
      <div className="ew-exc__poster"><PosterArt id={item.source + item.title} title={item.title} venue={item.venue} year={yearOf(item)} /></div>
      <div className="ew-exc__body">
        <StatusChip item={item} kind={kind} />
        <h4 lang={tr ? undefined : srcLang}>{shown(item.title)}</h4>
        <span style={{ fontSize: 13 }}><span lang={tr ? undefined : srcLang}>{shown(item.venue)}</span> · {country}</span>
        <span className="mono muted" style={{ fontSize: 12 }} dir="ltr">{dates(t, item)}</span>
        <span className="muted" style={{ fontSize: 11 }}>{t('ww.dataPoster', { source: item.source })}</span>
        {item.url && <div><button className="ew-link" onClick={() => openExternal(item.url!)}>{t('ww.originalPage')} ↗</button></div>}
      </div>
    </article>
  );
}

/**
 * Live data is shown in the language its source publishes. This bar says so and offers a translation:
 * Rovo inside Jira (the agent answers in the reader's language), or the browser's on-device translator.
 */
function TranslationBar({ res, rovoOn, device }: { res: SourceResult; rovoOn: boolean; device: ReturnType<typeof useDeviceTranslation> }) {
  const { t, locale } = useI18n();
  const src = SOURCE_LANGUAGE[res.country];
  if (!src || sameLanguage(src, locale.translator) || res.items.length === 0) return null;
  const srcName = displayName(src, locale.code, 'language');

  const askRovo = () => {
    const list = res.items.slice(0, 12).map((it, i) => `${i + 1}. ${it.title} — ${it.venue} — ${it.start ?? '?'} – ${it.end ?? '?'}`).join('\n');
    void rovo.open({ ...AGENT, prompt: t('ww.rovoPrompt', { from: srcName, to: locale.label, list }) }).catch(() => undefined);
  };

  return (
    <div className="ew-notice ew-transbar" role="status">
      <span>
        {device.translated && !device.showOriginal ? t(device.via === 'gemini' ? 'ww.geminiTranslated' : 'ww.machineTranslated', { from: srcName }) : t('ww.originalLanguage', { lang: srcName })}
        {device.state === 'downloading' && <span className="muted"> · {t('ww.downloading', { pct: device.progress })}</span>}
        {device.state === 'translating' && <span className="muted"> · {t('ww.translating')}</span>}
        {device.state === 'error' && <span style={{ color: 'var(--ew-critical)' }}> · {t('ww.translateFailed')}</span>}
      </span>
      <span className="ew-transbar__actions">
        {rovoOn && <button type="button" className="ew-btn ew-btn--ghost" onClick={askRovo}>{t('ww.translateRovo', { lang: locale.label })}</button>}
        {device.translated
          ? <button type="button" className="ew-link" onClick={() => device.setShowOriginal(!device.showOriginal)}>{device.showOriginal ? t('ww.showTranslation') : t('ww.showOriginal')}</button>
          : (device.state === 'ready' || device.state === 'error') && <button type="button" className="ew-btn ew-btn--ghost" onClick={() => void device.translate()}>{t('ww.translateDevice', { lang: locale.label })}</button>}
        {!rovoOn && !IS_DEMO && device.state === 'unavailable' && !device.translated && <span className="muted" style={{ fontSize: 12 }}>{t('ww.translateHint')}</span>}
      </span>
      {IS_DEMO && <GeminiByok texts={res.items.flatMap((it) => [it.title, it.venue]).filter(Boolean)} onDone={device.apply} />}
    </div>
  );
}

/**
 * Offline demo only: translate with the visitor's own Gemini API key. The key lives in this component's
 * state for the current tab, is sent only to Google's Gemini API, and is never stored.
 */
function GeminiByok({ texts, onDone }: { texts: string[]; onDone: (m: Map<string, string>) => void }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey>();
  const run = async () => {
    setBusy(true); setError(undefined);
    try {
      const { geminiTranslate } = await import('../i18n/gemini');
      onDone(await geminiTranslate(key, texts, `${locale.english} (${locale.label})`));
    } catch (e) {
      const kind = (e as { kind?: string }).kind;
      setError(kind === 'key' ? 'gem.errKey' : kind === 'quota' ? 'gem.errQuota' : kind === 'format' ? 'gem.errFormat' : 'gem.errNetwork');
    } finally { setBusy(false); }
  };
  if (!open) return <div className="ew-gemini"><button type="button" className="ew-link" onClick={() => setOpen(true)}>{t('gem.open')}</button></div>;
  return (
    <form className="ew-gemini" onSubmit={(e) => { e.preventDefault(); void run(); }}>
      <label htmlFor="ew-gem-key" className="caps muted">{t('gem.label')}</label>
      <div className="ew-gemini__row">
        <input id="ew-gem-key" className="ew-input mono" type="password" autoComplete="off" spellCheck={false} value={key} maxLength={80}
          placeholder="AIza…" onChange={(e) => setKey(e.target.value)} />
        <button type="submit" className="ew-btn ew-btn--ink" disabled={busy || key.trim().length < 30}>{busy ? t('ww.translating') : t('gem.translate', { lang: locale.label })}</button>
      </div>
      <span className="muted" style={{ fontSize: 12 }}>
        {t('gem.privacy')} <button type="button" className="ew-link" onClick={() => openExternal('https://aistudio.google.com/apikey')}>{t('gem.getKey')} ↗</button>
      </span>
      {error && <span role="alert" style={{ color: 'var(--ew-critical)', fontSize: 13 }}>{t(error)}</span>}
    </form>
  );
}

/** International archive: featured → gallery → archive list, with a table view for quick comparison. */
export function ExhibitionArchive({ paused }: { paused: boolean }) {
  const { t, locale } = useI18n();
  const [country, setCountry] = useState<CountryCode>(() => { const c = prefs.get('country') as CountryCode | null; return c && SHOWN.has(c) ? c : 'US'; });
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SourceResult>();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [mode, setMode] = useState<'gallery' | 'table'>((prefs.get('archive-mode') as 'gallery' | 'table') ?? 'gallery');
  const [rovoOn, setRovoOn] = useState(false);
  useEffect(() => { if (!IS_DEMO) rovo.isEnabled().then(setRovoOn).catch(() => setRovoOn(false)); }, []);

  const [deviceQuery, setDeviceQuery] = useState<string>();
  const search = useCallback(async (c = country, query = q) => {
    setLoading(true); setErr(null); setDeviceQuery(undefined);
    try {
      let r = await api.searchWorld(c, query);
      // The server glossary knows art terms in every interface language. For any other word that found
      // nothing (or could not be read by this source), translate the keyword on this device and try again.
      const unreadable = /^(Left out of the search|No word in this source's language)/.test(r.note ?? '');
      if (query.trim() && (r.items.length === 0 || unreadable)) {
        const kw = await translateKeyword(query, SOURCE_LANGUAGE[c], locale.translator);
        if (kw && kw !== query.trim()) {
          const again = await api.searchWorld(c, kw);
          if (again.items.length > 0 && !/^No word in this source's language/.test(again.note ?? '')) { r = again; setDeviceQuery(kw); }
        }
      }
      setRes(r); prefs.set('country', c);
    }
    catch (e) { setErr(e); }
    finally { setLoading(false); }
  }, [country, q, locale.translator]);

  const items = res?.items ?? [];
  const live = items.filter((i) => i.status === 'current' || i.status === 'upcoming');
  const featured = res?.kind === 'exhibitions' ? live[0] : items[0];
  const galleryItems = res?.kind === 'exhibitions' ? live.slice(1) : items.slice(1, 9);
  const archiveItems = res?.kind === 'exhibitions' ? items.filter((i) => i.status === 'past' || i.status === 'unknown') : items.slice(9);

  const srcLang = res ? SOURCE_LANGUAGE[res.country] : undefined;
  const texts = useMemo(() => items.flatMap((it) => [it.title, it.venue]).filter(Boolean), [items]);
  const device = useDeviceTranslation(texts, srcLang, locale.translator);
  const shown = device.shown;
  const lang = (s: string) => (shown(s) !== s ? undefined : srcLang);
  const countryName = (c: string) => displayName(c, locale.code, 'region');
  const resultLabel = res?.kind === 'collections' ? t('ww.kindCollections') : t('ww.kindSchedule');

  return (
    <div className="ew-page ew-view">
      <div className="ew-banner ew-dark" style={{ height: 210 }}>
        <ArtisticBackground src={banner} focus={[0.5, 0.42]} intensity={0.6} paused={paused} />
        <div className="ew-hero__shade" />
        <div className="ew-banner__text">
          <span className="caps ew-eyebrow">{t('ww.eyebrow')}</span>
          <h1>{t('ww.title1')} <i>{t('ww.title2')}</i></h1>
        </div>
      </div>

      <form className="ew-filters" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <div className="ew-country-groups">
          {GROUPS.map(([label, codes]) => (
            <div key={label} className="ew-country-group">
              <span className="caps muted">{t(label)}</span>
              <div className="ew-countries" role="group" aria-label={t(label)}>
                {COUNTRIES.filter(([c]) => codes.includes(c)).map(([c, city]) => (
                  <button type="button" key={c} className="ew-country" aria-pressed={country === c} onClick={() => { setCountry(c); setRes(undefined); }}>
                    {countryName(c)} <small>{city ? `${city} · ` : ''}{t('ww.schedules')}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 12, margin: 0, alignSelf: 'end', maxWidth: 520 }}>
            {t('ww.notListed', { list: ['JP', 'IT', 'DE', 'CN'].map(countryName).join(t('list.sep')) })}
          </p>
        </div>
        <div className="ew-search">
          <input className="ew-input" aria-label={t('ww.keyword')} placeholder={t('ww.keywordPh')} value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
          <button className="ew-btn ew-btn--ink" type="submit" disabled={loading}>{loading ? t('ww.searching') : t('ww.search')}</button>
        </div>
      </form>

      {err != null && <div style={{ marginTop: 20 }}><ErrorState error={err} onRetry={() => void search()} /></div>}
      {loading && <SkeletonCards n={4} />}

      {!loading && !res && !err && (
        <div style={{ marginTop: 28 }}><GalleryEmptyState title={t('ww.emptyTitle')}>{t('ww.emptyBody')}</GalleryEmptyState></div>
      )}

      {!loading && res && (
        <>
          <div className="ew-resmeta">
            <span>{t('ww.results')} <b className="mono">{items.length}</b></span>
            <span>{t('ww.source')} · {res.source}</span>
            {res.searchedAs && <span>{t('ww.searchedAs', { term: res.searchedAs })}</span>}
            {deviceQuery && !res.searchedAs && <span>{t('ww.deviceSearched', { term: deviceQuery })}</span>}
            <span className="ew-chip" data-s={res.kind === 'collections' ? 'collection' : 'upcoming'}>{resultLabel}</span>
            <span className="ew-chip" data-s="past">{t('ww.external')}</span>
            <Attribution a={res.attribution} />
            <span style={{ marginInlineStart: 'auto' }} className="ew-toggle" role="group" aria-label={t('view.label')}>
              <button type="button" aria-pressed={mode === 'gallery'} onClick={() => { setMode('gallery'); prefs.set('archive-mode', 'gallery'); }}>{t('view.gallery')}</button>
              <button type="button" aria-pressed={mode === 'table'} onClick={() => { setMode('table'); prefs.set('archive-mode', 'table'); }}>{t('view.table')}</button>
            </span>
          </div>
          {res.note && <div className="ew-notice" style={{ marginTop: 14 }}>{backendText(t, res.note)}</div>}
          {!res.available && !res.note && <div className="ew-notice" style={{ marginTop: 14 }}>{t('ww.unavailable')}</div>}
          {res.available && items.length === 0 && <div style={{ marginTop: 20 }}><GalleryEmptyState title={t('ww.nothingTitle')}>{t('ww.nothingBody')}</GalleryEmptyState></div>}
          <TranslationBar res={res} rovoOn={rovoOn} device={device} />

          {mode === 'table' && items.length > 0 && (
            <div style={{ overflowX: 'auto', marginTop: 16 }}>
              <table className="ew-table">
                <thead><tr><th>{res.kind === 'collections' ? t('ww.thWork') : t('ww.thExhibition')}</th><th>{t('ww.thVenue')}</th><th>{t('ww.thDates')}</th><th>{t('th.status')}</th><th>{t('ww.thLink')}</th></tr></thead>
                <tbody>{items.map((it, i) => (
                  <tr key={i} style={{ cursor: 'default' }}>
                    <td className="serif" style={{ fontSize: 17 }} lang={lang(it.title)}>{shown(it.title)}</td><td lang={lang(it.venue)}>{shown(it.venue)}</td><td className="mono" dir="ltr">{dates(t, it)}</td><td><StatusChip item={it} kind={res.kind} /></td>
                    <td>{it.url ? <button className="ew-link" onClick={() => openExternal(it.url!)}>{t('ww.openLink')} ↗</button> : '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}

          {mode === 'gallery' && items.length > 0 && (
            <>
              {featured ? (
                <article className="ew-featured">
                  <div className="ew-featured__poster"><PosterArt id={featured.source + featured.title} title={featured.title} venue={featured.venue} year={yearOf(featured)} tall={false} /></div>
                  <div className="ew-featured__body">
                    <span className="caps" style={{ color: 'var(--ew-sienna-text)' }}>{res.kind === 'collections' ? t('ww.featuredWork') : t('ww.featuredExhibition')}</span>
                    <StatusChip item={featured} kind={res.kind} />
                    <h3 lang={lang(featured.title)}>{shown(featured.title)}</h3>
                    <span><span lang={lang(featured.venue)}>{shown(featured.venue)}</span> · {countryName(res.country)}</span>
                    <span className="mono muted" dir="ltr">{dates(t, featured)}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{t('ww.dataPoster', { source: featured.source })}</span>
                    {featured.url && <div><button className="ew-btn ew-btn--ghost" onClick={() => openExternal(featured.url!)}>{t('ww.originalPage')} ↗</button></div>}
                  </div>
                </article>
              ) : (
                res.kind === 'exhibitions' && <div className="ew-notice" style={{ marginTop: 20 }}>{t('ww.noLive')}</div>
              )}
              {galleryItems.length > 0 && <div className="ew-cards">{galleryItems.map((it, i) => <ExhibitionCard key={i} item={it} kind={res.kind} country={countryName(res.country)} shown={shown} srcLang={srcLang} />)}</div>}
              {archiveItems.length > 0 && (
                <section className="ew-archive">
                  <div className="ew-section__head"><h2><small>{t('ww.archive')}</small>{res.kind === 'exhibitions' ? t('ww.pastRecords') : t('ww.moreWorks')}</h2></div>
                  <ol>{archiveItems.map((it, i) => (
                    <li key={i}>
                      <span className="mono muted">{yearOf(it) ?? '—'}</span>
                      <span><span className="serif" lang={lang(it.title)}>{shown(it.title)}</span><br /><span className="muted" style={{ fontSize: 13 }}><span lang={lang(it.venue)}>{shown(it.venue)}</span> · <span dir="ltr">{dates(t, it)}</span></span></span>
                      <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><StatusChip item={it} kind={res.kind} />{it.url && <button className="ew-link" aria-label={t('ww.originalPage')} onClick={() => openExternal(it.url!)}>↗</button>}</span>
                    </li>
                  ))}</ol>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
