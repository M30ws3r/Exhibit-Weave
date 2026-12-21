import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import banner from '../assets/gallery-960.webp';
import { api, prefs } from '../api';
import type { Catalog, CatalogObject, ExhibitionSummary, ScenarioResult } from '../types';
import { ArtisticBackground } from './ArtisticBackground';
import { ArtworkCard, mediumLabel, period, planText, replaceDate } from './ArtworkCard';
import { ConservationStatus, verdictRank } from './ConservationStatus';
import { ExtensionComparison } from './ExtensionComparison';
import { LightBudgetSpectrum } from './LightBudgetSpectrum';
import { ReplacementComparison } from './ReplacementComparison';
import { ErrorState, GalleryEmptyState, Skeleton } from './States';
import { TaskConfirm } from './TaskConfirm';
import { term, useI18n, type I18n } from '../i18n';
const PRESETS = [0, 7, 14, 28];

function exhibitionState(t: I18n['t'], asOf: string, start: string, end: string) {
  if (asOf < start) return t('pl.opens', { date: start });
  if (asOf <= end) return t('pl.onView');
  return t('pl.closed');
}

export function ExposurePlanner({ initialExtend, paused }: { initialExtend?: number; paused: boolean }) {
  const { t, fmt, time } = useI18n();
  const [exhibitions, setExhibitions] = useState<ExhibitionSummary[]>([]);
  const [key, setKey] = useState<string>();
  const [extendDays, setExtendDays] = useState(initialExtend ?? Number(prefs.get('extend') ?? 14));
  const [late, setLate] = useState(0);
  const [catalog, setCatalog] = useState<Catalog>();
  const [base, setBase] = useState<ScenarioResult>();
  const [ext, setExt] = useState<ScenarioResult>();
  const [analysedAt, setAnalysedAt] = useState<Date>();
  const [err, setErr] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'gallery' | 'table'>((prefs.get('planner-mode') as 'gallery' | 'table') ?? 'gallery');
  const [selected, setSelected] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const replaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => { if (initialExtend !== undefined) setExtendDays(initialExtend); }, [initialExtend]);

  const loadList = useCallback(async () => {
    setErr(null);
    try {
      const r = await api.listExhibitions();
      setExhibitions(r.exhibitions);
      setKey((k) => k ?? r.exhibitions[0]?.key);
      if (!r.exhibitions.length) setLoading(false);
    } catch (e) { setErr(e); setLoading(false); }
  }, []);
  useEffect(() => { void loadList(); }, [loadList]);

  const run = useCallback(async () => {
    if (!key) return;
    setLoading(true); setErr(null);
    try {
      const [c, b, x] = await Promise.all([
        catalog?.exhibition.key === key ? Promise.resolve(catalog) : api.catalog(key),
        api.scenario(key, 0, 0),
        api.scenario(key, extendDays, late),
      ]);
      setCatalog(c); setBase(b); setExt(x); setAnalysedAt(new Date());
      const worst = [...x.slots].sort((a, z) => verdictRank[a.forecast.verdict] - verdictRank[z.forecast.verdict])[0];
      setSelected((s) => (s && x.slots.some((p) => p.forecast.slotId === s) ? s : worst?.forecast.slotId));
      prefs.set('extend', String(extendDays));
    } catch (e) { setErr(e); }
    finally { setLoading(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, extendDays, late]);
  useEffect(() => { const t = setTimeout(() => void run(), 300); return () => clearTimeout(t); }, [run]);

  const objects = useMemo(() => new Map<string, CatalogObject>((catalog?.objects ?? []).map((o) => [o.id, o])), [catalog]);
  const sorted = useMemo(() => (ext ? [...ext.slots].sort((a, z) => verdictRank[a.forecast.verdict] - verdictRank[z.forecast.verdict]) : []), [ext]);
  const sel = ext?.slots.find((p) => p.forecast.slotId === selected);
  const replacements = ext ? ext.slots.filter((p) => p.mitigation.type === 'split' || p.mitigation.type === 'substitute').length : 0;
  const setView = (m: 'gallery' | 'table') => { setMode(m); prefs.set('planner-mode', m); };
  const inspect = (slotId: string) => { setSelected(slotId); requestAnimationFrame(() => replaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };

  return (
    <div className="ew-page ew-view">
      <div className="ew-banner ew-dark">
        <ArtisticBackground src={banner} focus={[0.72, 0.3]} intensity={0.55} paused={paused} />
        <div className="ew-hero__shade" />
        <div className="ew-banner__text">
          <span className="caps ew-eyebrow">{t('nav.planner')}</span>
          <h1>{t('pl.title1')} <i>{t('pl.title2')}</i></h1>
        </div>
      </div>

      {err != null && <div style={{ marginTop: 24 }}><ErrorState error={err} onRetry={exhibitions.length ? run : loadList} /></div>}
      {!loading && !err && exhibitions.length === 0 && <div style={{ marginTop: 24 }}><GalleryEmptyState title={t('pl.emptyTitle')}>{t('pl.emptyBody')}</GalleryEmptyState></div>}

      {(catalog || loading) && (
        <header className="ew-exh">
          <div>
            <span className="caps muted">{t('cmp.current')}{catalog?.venue ? ` · ${catalog.venue.name}` : ''}</span>
            <h2 className="ew-exh__title">{catalog?.exhibition.title ?? <Skeleton h={44} w="70%" />}</h2>
            {catalog && ext && (
              <div className="ew-exh__meta">
                <span><b className="mono">{catalog.exhibition.start} – {catalog.exhibition.end}</b></span>
                <span>{t('pl.status')} · <b>{exhibitionState(t, ext.asOf, catalog.exhibition.start, catalog.exhibition.end)}</b></span>
                <span>{t('pl.order')} · {term(t, catalog.exhibition.ordering)}</span>
                <span>{t('pl.asOf')} <span className="mono">{ext.asOf}</span></span>
                {analysedAt && <span>{t('pl.analysed')} <span className="mono">{time(analysedAt)}</span></span>}
              </div>
            )}
          </div>
          <div className="ew-controls">
            {exhibitions.length > 1 && (
              <div className="ew-field">
                <label htmlFor="ew-exsel">{t('pl.exhibition')}</label>
                <select id="ew-exsel" className="ew-select" value={key} onChange={(e) => setKey(e.target.value)}>
                  {exhibitions.map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}
                </select>
              </div>
            )}
            <div className="ew-field">
              <span id="ew-ext-l">{t('pl.extendBy')}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="ew-seg" role="group" aria-labelledby="ew-ext-l">
                  {PRESETS.map((d) => <button key={d} aria-pressed={extendDays === d} onClick={() => setExtendDays(d)}>{d === 0 ? '0' : `+${d}`}</button>)}
                </div>
                <input aria-label={t('pl.customDays')} className="ew-input mono" type="number" min={-365} max={365} value={extendDays} style={{ width: 76 }}
                  onChange={(e) => { const v = Math.max(-365, Math.min(365, Math.trunc(Number(e.target.value) || 0))); setExtendDays(v); }} />
              </div>
            </div>
            <div className="ew-field">
              <label htmlFor="ew-late">{t('pl.late')}</label>
              <select id="ew-late" className="ew-select mono" value={late} onChange={(e) => setLate(Number(e.target.value))}>
                {[0, 1, 2, 3, 4].map((h) => <option key={h} value={h}>{h === 0 ? t('pl.lateNone') : t('pl.lateHours', { h })}</option>)}
              </select>
            </div>
          </div>
        </header>
      )}

      {ext && (
        <section className="ew-metrics" aria-label={t('pl.summary')} aria-live="polite">
          <div className="ew-metric"><span className="caps">{t('pl.total')}</span><strong>{ext.slots.length}</strong><p>{t('pl.runEnds')} <span className="mono">{ext.scenarioEnd}</span>{extendDays ? ` ${t('pl.was', { date: ext.originalEnd })}` : ''}</p></div>
          <div className="ew-metric" data-tone="safe"><span className="caps">{t('verdict.ok')}</span><strong>{ext.counts.ok}</strong></div>
          <div className="ew-metric" data-tone="caution"><span className="caps">{t('verdict.atRisk')}</span><strong>{ext.counts.atRisk}</strong></div>
          <div className="ew-metric" data-tone="critical"><span className="caps">{t('verdict.breach')}</span><strong>{ext.counts.breach}</strong></div>
          <div className="ew-metric"><span className="caps">{t('pl.replRequired')}</span><strong>{replacements}</strong>{ext.unresolved.length > 0 && <p style={{ color: 'var(--ew-critical)' }}>{t('pl.noSubstitute', { n: ext.unresolved.length })}</p>}</div>
        </section>
      )}

      {base && ext && (
        <section className="ew-section">
          <div className="ew-section__head"><h2><small>I</small>{t('pl.whatIf')}</h2><span className="muted" style={{ fontSize: 13 }}>{t('pl.sameCalc')}</span></div>
          <ExtensionComparison base={base} ext={ext} extendDays={extendDays} onInspect={inspect} />
        </section>
      )}

      {ext && (
        <section className="ew-section">
          <div className="ew-section__head">
            <h2><small>II</small>{t('pl.objects')}</h2>
            <div className="ew-toggle" role="group" aria-label={t('view.label')}>
              <button aria-pressed={mode === 'gallery'} onClick={() => setView('gallery')}>{t('view.gallery')}</button>
              <button aria-pressed={mode === 'table'} onClick={() => setView('table')}>{t('view.table')}</button>
            </div>
          </div>
          {mode === 'gallery' ? (
            <div className="ew-gallery">
              {sorted.map((p) => <ArtworkCard key={p.forecast.slotId} plan={p} obj={objects.get(p.forecast.objectId)} selected={p.forecast.slotId === selected} onSelect={() => inspect(p.forecast.slotId)} />)}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="ew-table">
                <thead><tr><th>{t('th.slot')}</th><th>{t('th.object')}</th><th>{t('th.period')}</th><th>{t('th.medium')}</th><th className="num">{t('th.limit')}</th><th className="num">{t('kv.remaining')}</th><th className="num">{t('kv.planned')}</th><th className="num">{t('kv.peak')}</th><th>{t('th.status')}</th><th>{t('card.plan')}</th><th>{t('th.replaceOn')}</th></tr></thead>
                <tbody>
                  {sorted.map((p) => {
                    const o = objects.get(p.forecast.objectId);
                    return (
                      <tr key={p.forecast.slotId} data-sel={p.forecast.slotId === selected} onClick={() => inspect(p.forecast.slotId)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') inspect(p.forecast.slotId); }}>
                        <td className="mono">{p.forecast.slotId}</td>
                        <td className="serif" style={{ fontSize: 17 }}>{p.forecast.title}</td>
                        <td className="mono">{period(o)}</td>
                        <td>{o ? mediumLabel(t, o.medium) : '—'}</td>
                        <td className="num">{o ? fmt(o.limitLuxHours) : '—'}</td>
                        <td className="num">{fmt(p.forecast.remainingLuxHours)}</td>
                        <td className="num">{fmt(p.forecast.plannedLuxHours)}</td>
                        <td className="num">{Math.round(p.forecast.peakUtilisation * 100)}%</td>
                        <td><ConservationStatus verdict={p.forecast.verdict} /></td>
                        <td>{planText(t, p.mitigation)}</td>
                        <td className="mono">{replaceDate(p.mitigation) ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="muted" style={{ fontSize: 12 }}>{t('pl.unitsNote')}</p>
            </div>
          )}
        </section>
      )}

      {sel && ext && catalog && (
        <section className="ew-section" ref={replaceRef} aria-label={t('pl.selected')}>
          <div className="ew-section__head"><h2><small>III</small>{sel.mitigation.type === 'none' ? t('pl.record') : t('pl.proposal')}</h2><ConservationStatus verdict={sel.forecast.verdict} /></div>
          {objects.get(sel.forecast.objectId) && (
            <div style={{ marginBottom: 20, maxWidth: 720 }}>
              <LightBudgetSpectrum forecast={sel.forecast} limit={objects.get(sel.forecast.objectId)!.limitLuxHours} windowDays={objects.get(sel.forecast.objectId)!.windowDays} />
            </div>
          )}
          {sel.mitigation.type === 'none' ? (
            <div className="ew-notice" data-t="ok"><b>{sel.forecast.title}</b> · {t('pl.staysWithin', { pct: Math.round(sel.forecast.peakUtilisation * 100) })} {t('pl.maxLux')} <span className="mono">{fmt(sel.forecast.maxLuxForFullRun)} lx</span></div>
          ) : (
            <ReplacementComparison plan={sel} objects={objects} exhibitionKey={ext.exhibitionKey} extendDays={extendDays} onCreateTasks={() => setConfirm(true)} />
          )}
        </section>
      )}

      {ext && <TaskConfirm open={confirm} onClose={() => setConfirm(false)} scenario={ext} extendDays={extendDays} />}
    </div>
  );
}
