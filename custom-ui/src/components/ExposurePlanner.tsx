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

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const PRESETS = [0, 7, 14, 28];

function exhibitionState(asOf: string, start: string, end: string) {
  if (asOf < start) return `Opens ${start}`;
  if (asOf <= end) return 'On view';
  return 'Closed';
}

export function ExposurePlanner({ initialExtend, paused }: { initialExtend?: number; paused: boolean }) {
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
          <span className="caps ew-eyebrow">Exposure Planner</span>
          <h1>Conservation <i>laboratory</i></h1>
        </div>
      </div>

      {err != null && <div style={{ marginTop: 24 }}><ErrorState error={err} onRetry={exhibitions.length ? run : loadList} /></div>}
      {!loading && !err && exhibitions.length === 0 && <div style={{ marginTop: 24 }}><GalleryEmptyState title="No exhibitions yet">Exhibitions appear here once they are stored in ExhibitWeave.</GalleryEmptyState></div>}

      {(catalog || loading) && (
        <header className="ew-exh">
          <div>
            <span className="caps muted">Current exhibition{catalog?.venue ? ` · ${catalog.venue.name}` : ''}</span>
            <h2 className="ew-exh__title">{catalog?.exhibition.title ?? <Skeleton h={44} w="70%" />}</h2>
            {catalog && ext && (
              <div className="ew-exh__meta">
                <span><b className="mono">{catalog.exhibition.start} – {catalog.exhibition.end}</b></span>
                <span>Status · <b>{exhibitionState(ext.asOf, catalog.exhibition.start, catalog.exhibition.end)}</b></span>
                <span>Order · {catalog.exhibition.ordering}</span>
                <span>Budgets as of <span className="mono">{ext.asOf}</span></span>
                {analysedAt && <span>Analysed <span className="mono">{analysedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></span>}
              </div>
            )}
          </div>
          <div className="ew-controls">
            {exhibitions.length > 1 && (
              <div className="ew-field">
                <label htmlFor="ew-exsel">Exhibition</label>
                <select id="ew-exsel" className="ew-select" value={key} onChange={(e) => setKey(e.target.value)}>
                  {exhibitions.map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}
                </select>
              </div>
            )}
            <div className="ew-field">
              <span id="ew-ext-l">Extend by (days)</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="ew-seg" role="group" aria-labelledby="ew-ext-l">
                  {PRESETS.map((d) => <button key={d} aria-pressed={extendDays === d} onClick={() => setExtendDays(d)}>{d === 0 ? '0' : `+${d}`}</button>)}
                </div>
                <input aria-label="Custom extension in days" className="ew-input mono" type="number" min={-365} max={365} value={extendDays} style={{ width: 76 }}
                  onChange={(e) => { const v = Math.max(-365, Math.min(365, Math.trunc(Number(e.target.value) || 0))); setExtendDays(v); }} />
              </div>
            </div>
            <div className="ew-field">
              <label htmlFor="ew-late">Late opening</label>
              <select id="ew-late" className="ew-select mono" value={late} onChange={(e) => setLate(Number(e.target.value))}>
                {[0, 1, 2, 3, 4].map((h) => <option key={h} value={h}>{h === 0 ? 'none' : `+${h} h/day`}</option>)}
              </select>
            </div>
          </div>
        </header>
      )}

      {ext && (
        <section className="ew-metrics" aria-label="Run summary" aria-live="polite">
          <div className="ew-metric"><span className="caps">Total artworks</span><strong>{ext.slots.length}</strong><p>Run ends <span className="mono">{ext.scenarioEnd}</span>{extendDays ? ` (was ${ext.originalEnd})` : ''}</p></div>
          <div className="ew-metric" data-tone="safe"><span className="caps">Within budget</span><strong>{ext.counts.ok}</strong></div>
          <div className="ew-metric" data-tone="caution"><span className="caps">Approaching limit</span><strong>{ext.counts.atRisk}</strong></div>
          <div className="ew-metric" data-tone="critical"><span className="caps">Over budget</span><strong>{ext.counts.breach}</strong></div>
          <div className="ew-metric"><span className="caps">Replacement required</span><strong>{replacements}</strong>{ext.unresolved.length > 0 && <p style={{ color: 'var(--ew-critical)' }}>{ext.unresolved.length} without a substitute</p>}</div>
        </section>
      )}

      {base && ext && (
        <section className="ew-section">
          <div className="ew-section__head"><h2><small>I</small>What happens if we extend?</h2><span className="muted" style={{ fontSize: 13 }}>Same calculation, two date ranges</span></div>
          <ExtensionComparison base={base} ext={ext} extendDays={extendDays} onInspect={inspect} />
        </section>
      )}

      {ext && (
        <section className="ew-section">
          <div className="ew-section__head">
            <h2><small>II</small>Objects on view</h2>
            <div className="ew-toggle" role="group" aria-label="View">
              <button aria-pressed={mode === 'gallery'} onClick={() => setView('gallery')}>Gallery</button>
              <button aria-pressed={mode === 'table'} onClick={() => setView('table')}>Table</button>
            </div>
          </div>
          {mode === 'gallery' ? (
            <div className="ew-gallery">
              {sorted.map((p) => <ArtworkCard key={p.forecast.slotId} plan={p} obj={objects.get(p.forecast.objectId)} selected={p.forecast.slotId === selected} onSelect={() => inspect(p.forecast.slotId)} />)}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="ew-table">
                <thead><tr><th>Slot</th><th>Object</th><th>Period</th><th>Medium</th><th className="num">Limit</th><th className="num">Remaining</th><th className="num">Planned</th><th className="num">Peak</th><th>Status</th><th>Plan</th><th>Replace on</th></tr></thead>
                <tbody>
                  {sorted.map((p) => {
                    const o = objects.get(p.forecast.objectId);
                    return (
                      <tr key={p.forecast.slotId} data-sel={p.forecast.slotId === selected} onClick={() => inspect(p.forecast.slotId)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') inspect(p.forecast.slotId); }}>
                        <td className="mono">{p.forecast.slotId}</td>
                        <td className="serif" style={{ fontSize: 17 }}>{p.forecast.title}</td>
                        <td className="mono">{period(o)}</td>
                        <td>{o ? mediumLabel(o.medium) : '—'}</td>
                        <td className="num">{o ? fmt(o.limitLuxHours) : '—'}</td>
                        <td className="num">{fmt(p.forecast.remainingLuxHours)}</td>
                        <td className="num">{fmt(p.forecast.plannedLuxHours)}</td>
                        <td className="num">{Math.round(p.forecast.peakUtilisation * 100)}%</td>
                        <td><ConservationStatus verdict={p.forecast.verdict} /></td>
                        <td>{planText(p.mitigation)}</td>
                        <td className="mono">{replaceDate(p.mitigation) ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="muted" style={{ fontSize: 12 }}>All exposure values in effective lx·h.</p>
            </div>
          )}
        </section>
      )}

      {sel && ext && catalog && (
        <section className="ew-section" ref={replaceRef} aria-label="Selected object">
          <div className="ew-section__head"><h2><small>III</small>{sel.mitigation.type === 'none' ? 'Conservation record' : 'Replacement proposal'}</h2><ConservationStatus verdict={sel.forecast.verdict} /></div>
          {objects.get(sel.forecast.objectId) && (
            <div style={{ marginBottom: 20, maxWidth: 720 }}>
              <LightBudgetSpectrum forecast={sel.forecast} limit={objects.get(sel.forecast.objectId)!.limitLuxHours} windowDays={objects.get(sel.forecast.objectId)!.windowDays} />
            </div>
          )}
          {sel.mitigation.type === 'none' ? (
            <div className="ew-notice" data-t="ok"><b>{sel.forecast.title}</b> stays within its budget for the whole run (peak {Math.round(sel.forecast.peakUtilisation * 100)}%). Highest light level that would still fit: <span className="mono">{fmt(sel.forecast.maxLuxForFullRun)} lx</span>.</div>
          ) : (
            <ReplacementComparison plan={sel} objects={objects} exhibitionKey={ext.exhibitionKey} extendDays={extendDays} onCreateTasks={() => setConfirm(true)} />
          )}
        </section>
      )}

      {ext && <TaskConfirm open={confirm} onClose={() => setConfirm(false)} scenario={ext} extendDays={extendDays} />}
    </div>
  );
}
