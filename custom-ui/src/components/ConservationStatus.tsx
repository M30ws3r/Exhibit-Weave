import React from 'react';
import { useI18n, type MessageKey } from '../i18n';
import type { Verdict } from '../types';

const LABEL: Record<Verdict, MessageKey> = { OK: 'verdict.ok', AT_RISK: 'verdict.atRisk', BREACH: 'verdict.breach' };

/** Shape + text + colour, so the state never depends on colour alone. */
export function ConservationStatus({ verdict }: { verdict: Verdict }) {
  const { t } = useI18n();
  return (
    <span className="ew-status" data-v={verdict}>
      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
        {verdict === 'OK' && <circle cx="6" cy="6" r="5" fill="currentColor" />}
        {verdict === 'AT_RISK' && <path d="M6 1l5.2 9.5H.8z" fill="currentColor" />}
        {verdict === 'BREACH' && <path d="M3.5 1h5L11 3.5v5L8.5 11h-5L1 8.5v-5z" fill="currentColor" />}
      </svg>
      {t(LABEL[verdict])}
    </span>
  );
}

export const verdictRank: Record<Verdict, number> = { BREACH: 0, AT_RISK: 1, OK: 2 };
