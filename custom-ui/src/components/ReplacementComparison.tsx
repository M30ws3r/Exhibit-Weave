import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { Candidate, CatalogObject, SlotPlan } from '../types';
import { mediumLabel, period, replaceDate } from './ArtworkCard';
import { MediumPlate } from './Plates';
import { ErrorState, Skeleton } from './States';
import { backendText, term, terms, useI18n } from '../i18n';

function ObjectPanel({ label, obj, title, sharedThemes }: { label: string; obj?: CatalogObject; title: string; sharedThemes: Set<string> }) {
  const { t, fmt } = useI18n();
  return (
    <div className="ew-replace__obj">
      <span className="caps muted">{label}</span>
      <div style={{ aspectRatio: '4 / 3', overflow: 'hidden', background: 'var(--ew-paper)' }}>
        {obj && <MediumPlate id={obj.id} medium={obj.medium} />}
      </div>
      <h3>{title}</h3>
      {obj ? (
        <dl className="ew-attr">
          <dt>{t('th.period')}</dt><dd className="mono">{period(obj)}</dd>
          <dt>{t('th.medium')}</dt><dd>{mediumLabel(t, obj.medium)}</dd>
          <dt>{t('rc.themes')}</dt><dd>{obj.themes.map((th) => <span key={th} className="ew-tag" data-shared={sharedThemes.has(th.toLowerCase())}>{term(t, th)}</span>)}</dd>
          <dt>{t('rc.roles')}</dt><dd>{terms(t, obj.roles) || '—'}</dd>
          <dt>{t('rc.limits')}</dt><dd className="mono">{t('rc.limitsValue', { limit: fmt(obj.limitLuxHours), days: obj.windowDays, min: obj.minViewingLux })}</dd>
          <dt>{t('rc.availability')}</dt><dd>{term(t, obj.status)}{obj.onDisplay ? ` · ${t('rc.inThis')}` : ''}</dd>
          <dt>{t('rc.source')}</dt><dd>{t('rc.sourceValue')}</dd>
        </dl>
      ) : (
        <p className="muted">{t('rc.noRecord')}</p>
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
  const { t } = useI18n();
  const [alts, setAlts] = useState<Candidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [pick, setPick] = useState<Candidate | undefined>(plan.substitute);
  useEffect(() => { setPick(plan.substitute); setAlts(null); setErr(null); }, [plan]);

  const original = objects.get(plan.forecast.objectId);
  const chosen = pick ? objects.get(pick.objectId) : undefined;
  const shared = new Set((original?.themes ?? []).map((x) => x.toLowerCase()).filter((x) => chosen?.themes.some((c) => c.toLowerCase() === x)));

  const loadAlts = async () => {
    setLoading(true); setErr(null);
    try { setAlts((await api.substitutes(exhibitionKey, plan.forecast.slotId, extendDays)).candidates); }
    catch (e) { setErr(e); }
    finally { setLoading(false); }
  };

  if (plan.mitigation.type === 'dim') {
    return <div className="ew-notice">{backendText(t, plan.mitigation.reason)} {t('rc.noneNeeded')} <b>{plan.forecast.title}</b></div>;
  }

  return (
    <div>
      <div className="ew-replace">
        <ObjectPanel label={t('rc.original')} obj={original} title={plan.forecast.title} sharedThemes={shared} />
        <div className="ew-replace__mid">
          <span className="caps muted">{t('rc.continuity')}</span>
          {pick ? (
            <>
              <div className="ew-score">{pick.score}<small> {t('rc.fit')}</small></div>
              <span className="muted" style={{ fontSize: 12 }}>{t('rc.scoreNote')}</span>
              <h4>{t('rc.why')}</h4>
              <ul className="ew-reasons">{pick.reasons.map((r) => <li key={r}>{backendText(t, r)}</li>)}</ul>
              {replaceDate(plan.mitigation) && <p style={{ margin: 0, fontSize: 14 }}>{t('rc.swapOn')} <b className="mono">{replaceDate(plan.mitigation)}</b></p>}
            </>
          ) : (
            <p style={{ margin: 0 }}>{t('rc.noSubstitute')}</p>
          )}
          <h4 style={{ marginTop: 8 }}>{t('rc.confirm')}</h4>
          <ul className="ew-checklist">
            <li>{t('rc.check1')}</li>
            <li>{t('rc.check2')}</li>
            <li>{t('rc.check3')}</li>
          </ul>
        </div>
        <ObjectPanel label={t('rc.recommended')} obj={chosen} title={pick?.title ?? '—'} sharedThemes={shared} />
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16, alignItems: 'center' }}>
        <button className="ew-btn ew-btn--ink" onClick={onCreateTasks}>{t('rc.request')} <span className="ew-arrow" aria-hidden="true">→</span></button>
        <button className="ew-btn ew-btn--ghost" onClick={loadAlts} disabled={loading}>{alts ? t('rc.refresh') : t('rc.showOthers')}</button>
      </div>
      {loading && <div className="ew-cands"><Skeleton h={44} /><Skeleton h={44} /></div>}
      {err != null && <div style={{ marginTop: 12 }}><ErrorState error={err} onRetry={loadAlts} /></div>}
      {alts && (
        <div className="ew-cands" role="list">
          {alts.length === 0 && <span className="muted">{t('rc.noOthers')}</span>}
          {alts.map((c) => (
            <button role="listitem" key={c.objectId} className="ew-cand" aria-pressed={pick?.objectId === c.objectId} onClick={() => setPick(c)}>
              <span><i className="serif" style={{ fontSize: 18 }}>{c.title}</i><br /><span className="muted" style={{ fontSize: 12 }}>{c.reasons.slice(0, 2).map((r) => backendText(t, r)).join(' · ')}</span></span>
              <span className="mono">{c.score}/100</span>
            </button>
          ))}
          <span className="muted" style={{ fontSize: 12 }}>{t('rc.compareOnly')}</span>
        </div>
      )}
    </div>
  );
}
