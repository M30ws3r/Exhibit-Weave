import React from 'react';
import type { ScenarioResult } from '../types';
import { ConservationStatus, verdictRank } from './ConservationStatus';
import { planText, replaceDate } from './ArtworkCard';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/**
 * Before / After — the same backend scenario run twice (current dates vs. extended dates).
 * "Additional exposure" is the difference between the two backend planned values.
 */
export function ExtensionComparison({ base, ext, extendDays, onInspect }: { base: ScenarioResult; ext: ScenarioResult; extendDays: number; onInspect: (slotId: string) => void }) {
  const rows = ext.slots
    .map((p) => ({ p, b: base.slots.find((x) => x.forecast.slotId === p.forecast.slotId) }))
    .sort((a, z) => verdictRank[a.p.forecast.verdict] - verdictRank[z.p.forecast.verdict]);
  const atRiskBase = base.counts.atRisk + base.counts.breach;
  const atRiskExt = ext.counts.atRisk + ext.counts.breach;
  const added = rows.reduce((s, r) => s + (r.p.forecast.plannedLuxHours - (r.b?.forecast.plannedLuxHours ?? 0)), 0);
  const findings = rows.filter((r) => r.p.mitigation.type !== 'none');

  return (
    <div>
      <div className="ew-compare">
        <div className="ew-compare__col">
          <span className="caps muted">Current exhibition</span>
          <h3>Closes <span className="mono">{base.originalEnd}</span></h3>
          {rows.map(({ p, b }) => b && (
            <div className="ew-compare__row" key={p.forecast.slotId}>
              <span>{b.forecast.title}</span>
              <span className="mono">{fmt(b.forecast.plannedLuxHours)} lx·h</span>
              <ConservationStatus verdict={b.forecast.verdict} />
            </div>
          ))}
          <p className="muted" style={{ margin: '12px 0 0', fontSize: 13 }}>{atRiskBase === 0 ? 'Every object stays inside its budget.' : `${atRiskBase} object${atRiskBase > 1 ? 's' : ''} need attention.`}</p>
        </div>
        <div className="ew-compare__col">
          <span className="caps" style={{ color: 'var(--ew-sienna-text)' }}>Extended {extendDays >= 0 ? `+${extendDays}` : extendDays} days</span>
          <h3>Closes <span className="mono">{ext.scenarioEnd}</span></h3>
          {rows.map(({ p, b }) => {
            const delta = p.forecast.plannedLuxHours - (b?.forecast.plannedLuxHours ?? 0);
            return (
              <div className="ew-compare__row" key={p.forecast.slotId}>
                <span>{p.forecast.title}</span>
                <span className="mono">{fmt(p.forecast.plannedLuxHours)} <span className="ew-delta" data-up={delta > 0}>{delta > 0 ? '+' : ''}{fmt(delta)}</span></span>
                <ConservationStatus verdict={p.forecast.verdict} />
              </div>
            );
          })}
          <p style={{ margin: '12px 0 0', fontSize: 13 }}>
            <b className="mono">+{fmt(added)} lx·h</b> additional exposure across the run · objects at risk <b className="mono">{atRiskBase} → {atRiskExt}</b>
          </p>
        </div>
      </div>

      {findings.length > 0 && (
        <div className="ew-findings">
          {findings.map(({ p }) => (
            <div className="ew-finding" data-v={p.forecast.verdict} key={p.forecast.slotId}>
              <div className="ew-finding__body">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
                  <h4>{p.forecast.title}</h4>
                  <ConservationStatus verdict={p.forecast.verdict} />
                </div>
                <span style={{ fontSize: 14 }}>{p.mitigation.type !== 'none' ? p.mitigation.reason : ''}</span>
                <span style={{ fontSize: 13 }} className="muted">
                  {planText(p.mitigation)}
                  {replaceDate(p.mitigation) && <> · recommended replacement date <b className="mono" style={{ color: 'var(--ew-ink)' }}>{replaceDate(p.mitigation)}</b></>}
                  {p.substitute && <> · alternative <i className="serif" style={{ fontSize: 16, color: 'var(--ew-ink)' }}>{p.substitute.title}</i></>}
                  {p.forecast.breachDate && <> · would exceed on <span className="mono">{p.forecast.breachDate}</span></>}
                </span>
                {(p.mitigation.type === 'split' || p.mitigation.type === 'substitute') && (
                  <div><button className="ew-link" onClick={() => onInspect(p.forecast.slotId)}>Compare replacement →</button></div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
