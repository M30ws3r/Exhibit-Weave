import React from 'react';
import type { ScenarioResult } from '../types';
import { ConservationStatus, verdictRank } from './ConservationStatus';
import { planText, replaceDate } from './ArtworkCard';
import { backendText, useI18n } from '../i18n';

/**
 * Before / After — the same backend scenario run twice (current dates vs. extended dates).
 * "Additional exposure" is the difference between the two backend planned values.
 */
export function ExtensionComparison({ base, ext, extendDays, onInspect }: { base: ScenarioResult; ext: ScenarioResult; extendDays: number; onInspect: (slotId: string) => void }) {
  const { t, fmt } = useI18n();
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
          <span className="caps muted">{t('cmp.current')}</span>
          <h3>{t('cmp.closes')} <span className="mono">{base.originalEnd}</span></h3>
          {rows.map(({ p, b }) => b && (
            <div className="ew-compare__row" key={p.forecast.slotId}>
              <span>{b.forecast.title}</span>
              <span className="mono">{fmt(b.forecast.plannedLuxHours)} lx·h</span>
              <ConservationStatus verdict={b.forecast.verdict} />
            </div>
          ))}
          <p className="muted" style={{ margin: '12px 0 0', fontSize: 13 }}>{atRiskBase === 0 ? t('cmp.allInside') : t('cmp.needAttention', { n: atRiskBase })}</p>
        </div>
        <div className="ew-compare__col">
          <span className="caps" style={{ color: 'var(--ew-sienna-text)' }}>{t('cmp.extended', { days: extendDays >= 0 ? `+${extendDays}` : extendDays })}</span>
          <h3>{t('cmp.closes')} <span className="mono">{ext.scenarioEnd}</span></h3>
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
            <b className="mono">+{fmt(added)} lx·h</b> {t('cmp.additional')} · {t('cmp.atRisk')} <b className="mono" dir="ltr">{atRiskBase} → {atRiskExt}</b>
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
                <span style={{ fontSize: 14 }}>{p.mitigation.type !== 'none' ? backendText(t, p.mitigation.reason) : ''}</span>
                <span style={{ fontSize: 13 }} className="muted">
                  {planText(t, p.mitigation)}
                  {replaceDate(p.mitigation) && <> · {t('cmp.replaceDate')} <b className="mono" style={{ color: 'var(--ew-ink)' }}>{replaceDate(p.mitigation)}</b></>}
                  {p.substitute && <> · {t('cmp.alternative')} <i className="serif" style={{ fontSize: 16, color: 'var(--ew-ink)' }}>{p.substitute.title}</i></>}
                  {p.forecast.breachDate && <> · {t('cmp.wouldExceed')} <span className="mono">{p.forecast.breachDate}</span></>}
                </span>
                {(p.mitigation.type === 'split' || p.mitigation.type === 'substitute') && (
                  <div><button className="ew-link" onClick={() => onInspect(p.forecast.slotId)}>{t('cmp.compare')} <span className="ew-arrow" aria-hidden="true">→</span></button></div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
