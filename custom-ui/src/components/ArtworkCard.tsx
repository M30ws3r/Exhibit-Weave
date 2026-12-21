import React from 'react';
import { term, terms, useI18n, type I18n } from '../i18n';
import type { CatalogObject, Mitigation, SlotPlan } from '../types';
import { ConservationStatus } from './ConservationStatus';
import { LightBudgetSpectrum } from './LightBudgetSpectrum';
import { MediumPlate } from './Plates';

export const period = (o?: CatalogObject) => (o ? (o.yearFrom === o.yearTo ? `${o.yearFrom}` : `${o.yearFrom}–${o.yearTo}`) : '—');
const pretty = (m: string) => m.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
/** Medium in the reader's language; an unknown medium keeps its stored name. */
export const mediumLabel = (t: I18n['t'], m: string) => { const x = term(t, m); return x === m ? pretty(m) : x; };

export function planText(t: I18n['t'], m: Mitigation): string {
  switch (m.type) {
    case 'none': return t('plan.none');
    case 'dim': return t('plan.dim', { lux: m.toLux });
    case 'split': return t('plan.split', { date: m.lastSafeDay });
    case 'substitute': return t('plan.substitute');
  }
}
export const replaceDate = (m: Mitigation) => (m.type === 'split' ? m.substituteFrom : undefined);

/** Museum wall label + conservation record for one object in the run. */
export function ArtworkCard({ plan, obj, selected, onSelect }: { plan: SlotPlan; obj?: CatalogObject; selected: boolean; onSelect: () => void }) {
  const { t, fmt } = useI18n();
  const f = plan.forecast;
  return (
    <button className="ew-art-card" aria-pressed={selected} onClick={onSelect}>
      <div className="ew-art-card__plate">
        <MediumPlate id={f.objectId} medium={obj?.medium ?? 'other'} />
        <span className="caps">{t('card.mediumStudy')}</span>
      </div>
      <div className="ew-caption">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <span className="caps muted">{t('card.slot', { id: f.slotId })}</span>
          <ConservationStatus verdict={f.verdict} />
        </div>
        <h3>{f.title}</h3>
        <div className="ew-caption__line">
          {period(obj)} · {obj ? mediumLabel(t, obj.medium) : '—'}
          {obj?.roles.length ? <> · <i className="serif" style={{ fontSize: 16 }}>{terms(t, obj.roles)}</i></> : null}
        </div>
        {obj && <LightBudgetSpectrum forecast={f} limit={obj.limitLuxHours} windowDays={obj.windowDays} compact />}
        <dl className="ew-kv">
          <div><dt>{t('kv.remaining')}</dt><dd>{fmt(f.remainingLuxHours)}</dd></div>
          <div><dt>{t('kv.planned')}</dt><dd>{fmt(f.plannedLuxHours)}</dd></div>
          <div><dt>{t('kv.peak')}</dt><dd>{Math.round(f.peakUtilisation * 100)}%</dd></div>
        </dl>
        <div className="ew-caption__plan">
          <span><b>{t('card.plan')}</b> · {planText(t, plan.mitigation)}</span>
          {plan.substitute && <span className="muted">{t('card.replacement')} <i className="serif" style={{ fontSize: 16, color: 'var(--ew-ink)' }}>{plan.substitute.title}</i>{replaceDate(plan.mitigation) ? ` · ${t('card.from', { date: replaceDate(plan.mitigation)! })}` : ''}</span>}
          {f.downstreamRisk && <span style={{ color: 'var(--ew-caution)' }}>{t('card.downstream', { date: f.downstreamRisk.date })}</span>}
        </div>
      </div>
    </button>
  );
}
