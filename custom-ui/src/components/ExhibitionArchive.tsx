import React, { useCallback, useState } from 'react';
import banner from '../assets/gallery-960.webp';
import { api, openExternal, prefs } from '../api';
import type { CountryCode, ExternalItem, SourceResult } from '../types';
import { ArtisticBackground } from './ArtisticBackground';
import { PosterArt } from './Plates';
import { ErrorState, GalleryEmptyState, SkeletonCards } from './States';

const COUNTRIES: Array<[CountryCode, string, string]> = [
  ['US', 'United States', 'Chicago · schedules'],
  ['FR', 'France', 'Paris · schedules'],
  ['KR', 'Korea', 'schedules'],
  ['JP', 'Japan', 'Tokyo · collections'],
  ['IT', 'Italy', 'collections'],
  ['DE', 'Germany', 'collections'],
  ['CN', 'China', 'trade fairs only'],
];
/** Grouped by what each open-data source actually lists, so collection works are never read as live shows. */
// Only sources that publish live exhibition schedules are shown here. Japan, Italy, Germany and China have no
// open live exhibition API we could verify; their collection sources stay available to the Rovo action only.
const GROUPS: Array<[string, CountryCode[]]> = [
  ['Live exhibition schedules', ['US', 'FR', 'KR']],
];
const SHOWN = new Set<CountryCode>(GROUPS.flatMap(([, codes]) => codes));
const COUNTRY_NAME = Object.fromEntries(COUNTRIES.map(([c, n]) => [c, n])) as Record<CountryCode, string>;
const DDB_LOGO = 'https://www.deutsche-digitale-bibliothek.de/assets/ddb-logo-lg-09861113a626a68e170a03d1cba40d51.svg';

const STATUS: Record<NonNullable<ExternalItem['status']>, string> = { current: 'Ongoing', upcoming: 'Upcoming', past: 'Past', unknown: 'Date unknown' };

function StatusChip({ item, kind }: { item: ExternalItem; kind: SourceResult['kind'] }) {
  if (kind === 'collections') return <span className="ew-chip" data-s="collection">Collection work</span>;
  const s = item.status ?? 'unknown';
  return <span className="ew-chip" data-s={s}>{STATUS[s]}</span>;
}
const dates = (it: ExternalItem) => (it.start || it.end ? `${it.start ?? '?'} – ${it.end ?? 'open'}` : it.dated ?? 'Date not supplied');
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

function ExhibitionCard({ item, kind, country }: { item: ExternalItem; kind: SourceResult['kind']; country: CountryCode }) {
  return (
    <article className="ew-exc">
      <div className="ew-exc__poster"><PosterArt id={item.source + item.title} title={item.title} venue={item.venue} year={yearOf(item)} /></div>
      <div className="ew-exc__body">
        <StatusChip item={item} kind={kind} />
        <h4>{item.title}</h4>
        <span style={{ fontSize: 13 }}>{item.venue} · {COUNTRY_NAME[country]}</span>
        <span className="mono muted" style={{ fontSize: 12 }}>{dates(item)}</span>
        <span className="muted" style={{ fontSize: 11 }}>Data: {item.source} · poster drawn by ExhibitWeave (no image supplied)</span>
        {item.url && <div><button className="ew-link" onClick={() => openExternal(item.url!)}>Original page ↗</button></div>}
      </div>
    </article>
  );
}

/** International archive: featured → gallery → archive list, with a table view for quick comparison. */
export function ExhibitionArchive({ paused }: { paused: boolean }) {
  const [country, setCountry] = useState<CountryCode>(() => { const c = prefs.get('country') as CountryCode | null; return c && SHOWN.has(c) ? c : 'US'; });
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SourceResult>();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [mode, setMode] = useState<'gallery' | 'table'>((prefs.get('archive-mode') as 'gallery' | 'table') ?? 'gallery');

  const search = useCallback(async (c = country, query = q) => {
    setLoading(true); setErr(null);
    try { setRes(await api.searchWorld(c, query)); prefs.set('country', c); }
    catch (e) { setErr(e); }
    finally { setLoading(false); }
  }, [country, q]);

  const items = res?.items ?? [];
  const live = items.filter((i) => i.status === 'current' || i.status === 'upcoming');
  const featured = res?.kind === 'exhibitions' ? live[0] : items[0];
  const galleryItems = res?.kind === 'exhibitions' ? live.slice(1) : items.slice(1, 9);
  const archiveItems = res?.kind === 'exhibitions' ? items.filter((i) => i.status === 'past' || i.status === 'unknown') : items.slice(9);

  return (
    <div className="ew-page ew-view">
      <div className="ew-banner ew-dark" style={{ height: 210 }}>
        <ArtisticBackground src={banner} focus={[0.5, 0.42]} intensity={0.6} paused={paused} />
        <div className="ew-hero__shade" />
        <div className="ew-banner__text">
          <span className="caps ew-eyebrow">Live open-data lookup</span>
          <h1>Exhibitions <i>Worldwide</i></h1>
        </div>
      </div>

      <form className="ew-filters" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <div className="ew-country-groups">
          {GROUPS.map(([label, codes]) => (
            <div key={label} className="ew-country-group">
              <span className="caps muted">{label}</span>
              <div className="ew-countries" role="group" aria-label={label}>
                {COUNTRIES.filter(([c]) => codes.includes(c)).map(([c, name, hint]) => (
                  <button type="button" key={c} className="ew-country" aria-pressed={country === c} onClick={() => { setCountry(c); setRes(undefined); }}>
                    {name} <small>{hint}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 12, margin: 0, alignSelf: 'end', maxWidth: 520 }}>
            Japan, Italy, Germany and China publish no open, live exhibition-schedule API that ExhibitWeave could verify, so they are not listed.
          </p>
        </div>
        <div className="ew-search">
          <input className="ew-input" aria-label="Keyword" placeholder="Keyword — watercolour, textile, photography…" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
          <button className="ew-btn ew-btn--ink" type="submit" disabled={loading}>{loading ? 'Searching…' : 'Search live'}</button>
        </div>
      </form>

      {err != null && <div style={{ marginTop: 20 }}><ErrorState error={err} onRetry={() => void search()} /></div>}
      {loading && <SkeletonCards n={4} />}

      {!loading && !res && !err && (
        <div style={{ marginTop: 28 }}><GalleryEmptyState title="Choose a country and search">Results come live from public museum and city open-data APIs. Schedules are ranked ongoing → upcoming → past.</GalleryEmptyState></div>
      )}

      {!loading && res && (
        <>
          <div className="ew-resmeta">
            <span><b className="mono">{items.length}</b> result{items.length === 1 ? '' : 's'}</span>
            <span>Source · {res.source}</span>
            <span className="ew-chip" data-s={res.kind === 'collections' ? 'collection' : 'upcoming'}>{res.kind === 'collections' ? 'Collection works' : 'Exhibition schedule'}</span>
            <span className="ew-chip" data-s="past">External data</span>
            <Attribution a={res.attribution} />
            <span style={{ marginLeft: 'auto' }} className="ew-toggle" role="group" aria-label="View">
              <button aria-pressed={mode === 'gallery'} onClick={() => { setMode('gallery'); prefs.set('archive-mode', 'gallery'); }}>Gallery</button>
              <button aria-pressed={mode === 'table'} onClick={() => { setMode('table'); prefs.set('archive-mode', 'table'); }}>Table</button>
            </span>
          </div>
          {res.note && <div className="ew-notice" style={{ marginTop: 14 }}>{res.note}</div>}
          {!res.available && !res.note && <div className="ew-notice" style={{ marginTop: 14 }}>This source is not available right now.</div>}
          {res.available && items.length === 0 && <div style={{ marginTop: 20 }}><GalleryEmptyState title="Nothing matched">Try a broader keyword, or leave it empty.</GalleryEmptyState></div>}

          {mode === 'table' && items.length > 0 && (
            <div style={{ overflowX: 'auto', marginTop: 16 }}>
              <table className="ew-table">
                <thead><tr><th>{res.kind === 'collections' ? 'Work' : 'Exhibition'}</th><th>Venue / holder</th><th>Dates</th><th>Status</th><th>Link</th></tr></thead>
                <tbody>{items.map((it, i) => (
                  <tr key={i} style={{ cursor: 'default' }}>
                    <td className="serif" style={{ fontSize: 17 }}>{it.title}</td><td>{it.venue}</td><td className="mono">{dates(it)}</td><td><StatusChip item={it} kind={res.kind} /></td>
                    <td>{it.url ? <button className="ew-link" onClick={() => openExternal(it.url!)}>Open ↗</button> : '—'}</td>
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
                    <span className="caps" style={{ color: 'var(--ew-sienna-text)' }}>{res.kind === 'collections' ? 'Featured work' : 'Featured exhibition'}</span>
                    <StatusChip item={featured} kind={res.kind} />
                    <h3>{featured.title}</h3>
                    <span>{featured.venue} · {COUNTRY_NAME[res.country]}</span>
                    <span className="mono muted">{dates(featured)}</span>
                    <span className="muted" style={{ fontSize: 12 }}>Data: {featured.source} · poster drawn by ExhibitWeave (no image supplied)</span>
                    {featured.url && <div><button className="ew-btn ew-btn--ghost" onClick={() => openExternal(featured.url!)}>Original page ↗</button></div>}
                  </div>
                </article>
              ) : (
                res.kind === 'exhibitions' && <div className="ew-notice" style={{ marginTop: 20 }}>No ongoing or upcoming exhibition matched — the records below are past exhibitions from the source's archive.</div>
              )}
              {galleryItems.length > 0 && <div className="ew-cards">{galleryItems.map((it, i) => <ExhibitionCard key={i} item={it} kind={res.kind} country={res.country} />)}</div>}
              {archiveItems.length > 0 && (
                <section className="ew-archive">
                  <div className="ew-section__head"><h2><small>Archive</small>{res.kind === 'exhibitions' ? 'Past & undated records' : 'More works'}</h2></div>
                  <ol>{archiveItems.map((it, i) => (
                    <li key={i}>
                      <span className="mono muted">{yearOf(it) ?? '—'}</span>
                      <span><span className="serif">{it.title}</span><br /><span className="muted" style={{ fontSize: 13 }}>{it.venue} · {dates(it)}</span></span>
                      <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><StatusChip item={it} kind={res.kind} />{it.url && <button className="ew-link" onClick={() => openExternal(it.url!)}>↗</button>}</span>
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
