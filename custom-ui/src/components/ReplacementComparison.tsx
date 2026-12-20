import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { Candidate, CatalogObject, SlotPlan } from '../types';
import { mediumLabel, period, replaceDate } from './ArtworkCard';
import { MediumPlate } from './Plates';
import { ErrorState, Skeleton } from './States';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

function ObjectPanel({ label, obj, title, sharedThemes }: { label: string; obj?: CatalogObject; title: string; sharedThemes: Set<string> }) {
  return (
    <div className="ew-replace__obj">
      <span className="caps muted">{label}</span>
      <div style={{ aspectRatio: '4 / 3', overflow: 'hidden', background: 'var(--ew-paper)' }}>
        {obj && <MediumPlate id={obj.id} medium={obj.medium} />}
      </div>
      <h3>{title}</h3>
      {obj ? (
        <dl className="ew-attr">
          <dt>Period</dt><dd className="mono">{period(obj)}</dd>
          <dt>Medium</dt><dd>{mediumLabel(obj.medium)}</dd>
          <dt>Themes</dt><dd>{obj.themes.map((t) => <span key={t} className="ew-tag" data-shared={sharedThemes.has(t.toLowerCase())}>{t}</span>)}</dd>
          <dt>Story roles</dt><dd>{obj.roles.join(', ') || '—'}</dd>
          <dt>Light limits</dt><dd className="mono">{fmt(obj.limitLuxHours)} lx·h / {obj.windowDays} d · min {obj.minViewingLux} lx</dd>
          <dt>Availability</dt><dd>{obj.status.replace('_', ' ')}{obj.onDisplay ? ' · in this exhibition' : ''}</dd>
          <dt>Source</dt><dd>ExhibitWeave collection record</dd>
        </dl>
      ) : (
        <p className="muted">Object record not available.</p>
      )}
    </div>
  );
}

/**
 * Curatorial comparison: original vs. recommended substitute, with the algorithm's own fit score
 * and reasons. No scores or reasons are invented here — they come from rankSubstitutes().
 */
export function ReplacementComparison({ plan, objects, exhibitionKey, extendDays, onCreateTasks }: {
  plan: SlotPlan;
  objects: Map<string, CatalogObject>;
  exhibitionKey: string;
  extendDays: number;
  onCreateTasks: () => void;
}) {
  const [alts, setAlts] = useState<Candidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [pick, setPick] = useState<Candidate | undefined>(plan.substitute);
  useEffect(() => { setPick(plan.substitute); setAlts(null); setErr(null); }, [plan]);

  const original = objects.get(plan.forecast.objectId);
  const chosen = pick ? objects.get(pick.objectId) : undefined;
  const shared = new Set((original?.themes ?? []).map((t) => t.toLowerCase()).filter((t) => chosen?.themes.some((c) => c.toLowerCase() === t)));

  const loadAlts = async () => {
    setLoading(true); setErr(null);
    try { setAlts((await api.substitutes(exhibitionKey, plan.forecast.slotId, extendDays)).candidates); }
    catch (e) { setErr(e); }
    finally { setLoading(false); }
  };

  if (plan.mitigation.type === 'dim') {
    return <div className="ew-notice">{plan.mitigation.reason} No replacement is needed for <b>{plan.forecast.title}</b>.</div>;
  }

  return (
    <div>
      <div className="ew-replace">
        <ObjectPanel label="Original artwork" obj={original} title={plan.forecast.title} sharedThemes={shared} />
        <div className="ew-replace__mid">
          <span className="caps muted">Narrative continuity</span>
          {pick ? (
            <>
              <div className="ew-score">{pick.score}<small> / 100 fit</small></div>
              <span className="muted" style={{ fontSize: 12 }}>Score from ExhibitWeave's substitution ranking (themes, period, story role, material family, budget headroom).</span>
              <h4>Why it keeps the story</h4>
              <ul className="ew-reasons">{pick.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              {replaceDate(plan.mitigation) && <p style={{ margin: 0, fontSize: 14 }}>Swap on <b className="mono">{replaceDate(plan.mitigation)}</b></p>}
            </>
          ) : (
            <p style={{ margin: 0 }}>No substitute passes every constraint (case size, availability, chronology, its own light budget). Consider a facsimile or a conservator decision.</p>
          )}
          <h4 style={{ marginTop: 8 }}>To confirm before approval</h4>
          <ul className="ew-checklist">
            <li>Condition report on both objects</li>
            <li>Case dimensions measured on site</li>
            <li>Conservator sign-off on light limits</li>
          </ul>
        </div>
        <ObjectPanel label="Recommended alternative" obj={chosen} title={pick?.title ?? '—'} sharedThemes={shared} />
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16, alignItems: 'center' }}>
        <button className="ew-btn ew-btn--ink" onClick={onCreateTasks}>Request approval &amp; create Jira tasks <span aria-hidden="true">→</span></button>
        <button className="ew-btn ew-btn--ghost" onClick={loadAlts} disabled={loading}>{alts ? 'Refresh candidates' : 'Show other candidates'}</button>
      </div>
      {loading && <div className="ew-cands"><Skeleton h={44} /><Skeleton h={44} /></div>}
      {err != null && <div style={{ marginTop: 12 }}><ErrorState error={err} onRetry={loadAlts} /></div>}
      {alts && (
        <div className="ew-cands" role="list">
          {alts.length === 0 && <span className="muted">No other candidates pass the constraints.</span>}
          {alts.map((c) => (
            <button role="listitem" key={c.objectId} className="ew-cand" aria-pressed={pick?.objectId === c.objectId} onClick={() => setPick(c)}>
              <span><i className="serif" style={{ fontSize: 18 }}>{c.title}</i><br /><span className="muted" style={{ fontSize: 12 }}>{c.reasons.slice(0, 2).join(' · ')}</span></span>
              <span className="mono">{c.score}/100</span>
            </button>
          ))}
          <span className="muted" style={{ fontSize: 12 }}>Selecting a candidate here is for comparison only; Jira tasks follow the plan's recommended substitute.</span>
        </div>
      )}
    </div>
  );
}
