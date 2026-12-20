import React from 'react';
import type { CatalogObject, Mitigation, SlotPlan } from '../types';
import { ConservationStatus } from './ConservationStatus';
import { LightBudgetSpectrum } from './LightBudgetSpectrum';
import { MediumPlate } from './Plates';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export const period = (o?: CatalogObject) => (o ? (o.yearFrom === o.yearTo ? `${o.yearFrom}` : `${o.yearFrom}–${o.yearTo}`) : '—');
export const mediumLabel = (m: string) => m.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export function planText(m: Mitigation): string {
  switch (m.type) {
    case 'none': return 'No action needed';
    case 'dim': return `Dim to ${m.toLux} lx for the full run`;
    case 'split': return `Rotate out after ${m.lastSafeDay}`;
    case 'substitute': return 'Substitute for the whole run';
  }
}
export const replaceDate = (m: Mitigation) => (m.type === 'split' ? m.substituteFrom : undefined);

/** Museum wall label + conservation record for one object in the run. */
export function ArtworkCard({ plan, obj, selected, onSelect }: { plan: SlotPlan; obj?: CatalogObject; selected: boolean; onSelect: () => void }) {
  const f = plan.forecast;
  return (
    <button className="ew-art-card" aria-pressed={selected} onClick={onSelect}>
      <div className="ew-art-card__plate">
        <MediumPlate id={f.objectId} medium={obj?.medium ?? 'other'} />
        <span className="caps">Medium study · no image on file</span>
      </div>
      <div className="ew-caption">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
          <span className="caps muted">Slot {f.slotId}</span>
          <ConservationStatus verdict={f.verdict} />
        </div>
        <h3>{f.title}</h3>
        <div className="ew-caption__line">
          {period(obj)} · {obj ? mediumLabel(obj.medium) : '—'}
          {obj?.roles.length ? <> · <i className="serif" style={{ fontSize: 16 }}>{obj.roles.join(', ')}</i></> : null}
        </div>
        {obj && <LightBudgetSpectrum forecast={f} limit={obj.limitLuxHours} windowDays={obj.windowDays} compact />}
        <dl className="ew-kv">
          <div><dt>Remaining</dt><dd>{fmt(f.remainingLuxHours)}</dd></div>
          <div><dt>Planned</dt><dd>{fmt(f.plannedLuxHours)}</dd></div>
          <div><dt>Peak</dt><dd>{Math.round(f.peakUtilisation * 100)}%</dd></div>
        </dl>
        <div className="ew-caption__plan">
          <span><b>Plan</b> · {planText(plan.mitigation)}</span>
          {plan.substitute && <span className="muted">Replacement: <i className="serif" style={{ fontSize: 16, color: 'var(--ew-ink)' }}>{plan.substitute.title}</i>{replaceDate(plan.mitigation) ? ` from ${replaceDate(plan.mitigation)}` : ''}</span>}
          {f.downstreamRisk && <span style={{ color: 'var(--ew-caution)' }}>Later tour leg at risk from {f.downstreamRisk.date}</span>}
        </div>
      </div>
    </button>
  );
}
