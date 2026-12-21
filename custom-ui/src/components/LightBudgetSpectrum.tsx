import React from 'react';
import { useI18n } from '../i18n';
import type { Forecast } from '../types';

/**
 * Light Budget Spectrum — exposure-budget accounting, not a spectral measurement.
 *
 * All quantities come from the backend forecast plus the stored budget limit:
 *   used     = limit − remaining  (exposure already inside the rolling window on the as-of date)
 *   planned  = the run's planned exposure (backend)
 *   peak     = peakUtilisation × limit (backend's rolling-window peak, which accounts for ageing-out)
 *   over     = peak − limit when positive
 * The axis extends past 100 % so an overrun is never clipped.
 */
export function LightBudgetSpectrum({ forecast, limit, windowDays, compact = false }: { forecast: Forecast; limit: number; windowDays: number; compact?: boolean }) {
  const { t, fmt } = useI18n();
  const used = Math.max(0, limit - forecast.remainingLuxHours);
  const planned = forecast.plannedLuxHours;
  const peak = forecast.peakUtilisation * limit;
  const over = Math.max(0, peak - limit);
  const scale = Math.max(limit, peak, used + planned) * 1.06 || 1;
  const pct = (x: number) => `${(Math.min(x, scale) / scale) * 100}%`;
  const planWidth = Math.max(0, Math.min(planned, limit - used));

  return (
    <figure className="ew-lbs" style={{ margin: 0 }}>
      <div
        className="ew-lbs__track"
        role="img"
        aria-label={t('lbs.aria', { used: fmt(used), planned: fmt(planned), limit: fmt(limit), peak: Math.round(forecast.peakUtilisation * 100) }) + (over ? ` ${t('lbs.overAria', { over: fmt(over) })}` : '')}
      >
        <span className="ew-lbs__used" style={{ width: pct(used) }} />
        <span className="ew-lbs__planned" style={{ left: pct(used), width: pct(planWidth) }} />
        {over > 0 && <span className="ew-lbs__over" style={{ left: pct(limit), width: pct(over) }} />}
        <span className="ew-lbs__caution" style={{ left: pct(limit * 0.9) }} title={t('lbs.caution')} />
        <span className="ew-lbs__limit" style={{ left: pct(limit) }} title={t('lbs.limitTitle')} />
      </div>
      <figcaption className="ew-lbs__legend">
        <span className="k-used">{t('lbs.used', { n: fmt(used) })}</span>
        <span className="k-plan">{t('lbs.planned', { n: fmt(planned) })}</span>
        <span className="k-limit">{t('lbs.limit', { n: fmt(limit) })}</span>
        {over > 0 ? <span className="k-over" style={{ color: 'var(--ew-critical)' }}>{t('lbs.overPeak', { n: fmt(over) })}</span> : <span>{t('lbs.peak', { pct: Math.round(forecast.peakUtilisation * 100) })}</span>}
      </figcaption>
      {!compact && <span className="ew-lbs__note">{t('lbs.note', { days: windowDays })}</span>}
    </figure>
  );
}
