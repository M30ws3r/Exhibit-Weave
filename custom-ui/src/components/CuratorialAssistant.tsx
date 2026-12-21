import React, { useEffect, useState } from 'react';
import { rovo } from '@forge/bridge';
import banner from '../assets/gallery-960.webp';
import { ArtisticBackground } from './ArtisticBackground';
import { IS_DEMO } from '../mode';
import { useI18n, type MessageKey } from '../i18n';

export const AGENT = { type: 'forge' as const, agentKey: 'exhibitweave-agent', agentName: 'ExhibitWeave' };

// [numeral, question, Rovo action, extension in days for the same forecast in the Exposure Planner].
// The question is sent to Rovo in the reader's language; the agent answers in that language.
const PROMPTS: ReadonlyArray<readonly [string, MessageKey, string, number]> = [
  ['I', 'ask.q1', 'forecast-exposure', 14],
  ['II', 'ask.q2', 'forecast-exposure', 0],
  ['III', 'ask.q3', 'suggest-substitutes', 14],
  ['IV', 'ask.q4', 'forecast-exposure', 14],
];

/** Opens the real ExhibitWeave Rovo agent with a prepared question. Answers appear in Rovo, not here. */
export function openAssistant(prompt?: string) {
  return rovo.open({ ...AGENT, prompt });
}

/** Without Rovo (or if it fails to open), each question opens the same forecast in the Exposure Planner. */
export function CuratorialAssistant({ paused, onLocal }: { paused: boolean; onLocal: (extendDays: number) => void }) {
  const { t } = useI18n();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { rovo.isEnabled().then(setEnabled).catch(() => setEnabled(false)); }, []);

  const rovoOn = !IS_DEMO && enabled === true;
  const ask = async (p?: string, days?: number) => {
    setError(false);
    if (!rovoOn) { if (days !== undefined) onLocal(days); return; }
    try { await openAssistant(p); } catch { if (days !== undefined) onLocal(days); else setError(true); }
  };

  return (
    <div className="ew-page ew-view">
      <div className="ew-banner ew-dark">
        <ArtisticBackground src={banner} focus={[0.62, 0.62]} intensity={0.5} paused={paused} />
        <div className="ew-hero__shade" />
        <div className="ew-banner__text">
          <span className="caps ew-eyebrow">{t('ask.eyebrow')}</span>
          <h1>{t('ask.title1')} <i>ExhibitWeave</i></h1>
        </div>
      </div>

      {IS_DEMO && (
        <div className="ew-notice" style={{ marginTop: 24 }}>{t('ask.demoNote')}</div>
      )}
      {!IS_DEMO && enabled === false && (
        <div className="ew-notice" style={{ marginTop: 24 }}>{t('ask.noRovoNote')}</div>
      )}
      {error && <div className="ew-notice" data-t="error" style={{ marginTop: 24 }}>{t('ask.openError')}</div>}

      <div className="ew-assist">
        <section>
          <div className="ew-section__head"><h2><small>{t('ask.small')}</small>{t('ask.prepared')}</h2></div>
          {PROMPTS.map(([n, q, tool, days]) => (
            <button key={n} className="ew-prompt" onClick={() => void ask(t(q), days)} title={rovoOn ? t('ask.opensRovo') : t('ask.opensPlanner')}>
              <span className="serif" style={{ color: 'var(--ew-sienna-text)', fontStyle: 'italic' }}>{n}</span>
              <span className="serif">{t(q)}</span>
              <span className="mono muted" style={{ fontSize: 11 }}>{rovoOn ? tool : days ? `planner +${days}` : 'planner'}</span>
            </button>
          ))}
          <button className="ew-btn ew-btn--ink" style={{ marginTop: 8 }} onClick={() => void ask()} disabled={!rovoOn}>{t('ask.blank')} <span className="ew-arrow" aria-hidden="true">→</span></button>
          <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>{t('ask.footnote')}</p>
        </section>
        <aside className="ew-note" aria-label={t('ask.formatAria')}>
          <span className="caps muted">{t('ask.format')}</span>
          <h3 className="serif" style={{ margin: '6px 0 0', fontSize: 26, fontWeight: 500 }}>{t('ask.how')}</h3>
          <ol>
            <li><span><b>{t('ask.s1')}</b>{t('ask.s1d')}</span></li>
            <li><span><b>{t('ask.s2')}</b>{t('ask.s2d')}</span></li>
            <li><span><b>{t('ask.s3')}</b>{t('ask.s3d')}</span></li>
            <li><span><b>{t('ask.s4')}</b>{t('ask.s4d')}</span></li>
            <li><span><b>{t('ask.s5')}</b>{t('ask.s5d')}</span></li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
