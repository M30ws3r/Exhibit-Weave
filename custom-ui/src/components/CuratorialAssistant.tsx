import React, { useEffect, useState } from 'react';
import { rovo } from '@forge/bridge';
import banner from '../assets/gallery-960.webp';
import { ArtisticBackground } from './ArtisticBackground';
import { IS_DEMO } from '../mode';

export const AGENT = { type: 'forge' as const, agentKey: 'exhibitweave-agent', agentName: 'ExhibitWeave' };

const PROMPTS = [
  ['I', 'What happens if we extend Ports & Ledgers by two weeks?', 'forecast-exposure'],
  ['II', 'Which objects in Ports & Ledgers are closest to their exposure limits?', 'forecast-exposure'],
  ['III', 'Which artworks could replace slot S2 and preserve the exhibition narrative?', 'suggest-substitutes'],
  ['IV', 'What should be replaced first if Ports & Ledgers runs two more weeks?', 'forecast-exposure'],
] as const;

/** Opens the real ExhibitWeave Rovo agent with a prepared question. Answers appear in Rovo, not here. */
export function openAssistant(prompt?: string) {
  return rovo.open({ ...AGENT, prompt });
}

export function CuratorialAssistant({ paused }: { paused: boolean }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { rovo.isEnabled().then(setEnabled).catch(() => setEnabled(false)); }, []);

  const ask = async (p?: string) => {
    setError(false);
    try { await openAssistant(p); } catch { setError(true); }
  };

  return (
    <div className="ew-page ew-view">
      <div className="ew-banner ew-dark">
        <ArtisticBackground src={banner} focus={[0.62, 0.62]} intensity={0.5} paused={paused} />
        <div className="ew-hero__shade" />
        <div className="ew-banner__text">
          <span className="caps ew-eyebrow">Rovo agent</span>
          <h1>Ask <i>ExhibitWeave</i></h1>
        </div>
      </div>

      {IS_DEMO && (
        <div className="ew-notice" style={{ marginTop: 24 }}>This is the offline demo, so Rovo is not available here. Installed in Jira, each question below opens the ExhibitWeave agent in the Rovo side panel, where it runs the same forecast and answers with a table.</div>
      )}
      {!IS_DEMO && enabled === false && (
        <div className="ew-notice" style={{ marginTop: 24 }}>Rovo is not enabled on this site, so the ExhibitWeave agent cannot be opened from here. The Exposure Planner works without it.</div>
      )}
      {error && <div className="ew-notice" data-t="error" style={{ marginTop: 24 }}>Rovo could not be opened. Try again, or open Rovo from the Jira top bar and choose the ExhibitWeave agent.</div>}

      <div className="ew-assist">
        <section>
          <div className="ew-section__head"><h2><small>Curatorial assistant</small>Prepared questions</h2></div>
          {PROMPTS.map(([n, p, tool]) => (
            <button key={n} className="ew-prompt" onClick={() => void ask(p)} disabled={enabled === false}>
              <span className="serif" style={{ color: 'var(--ew-sienna-text)', fontStyle: 'italic' }}>{n}</span>
              <span className="serif">{p}</span>
              <span className="mono muted" style={{ fontSize: 11 }}>{tool}</span>
            </button>
          ))}
          <button className="ew-btn ew-btn--ink" style={{ marginTop: 8 }} onClick={() => void ask()} disabled={enabled === false}>Open a blank conversation <span aria-hidden="true">→</span></button>
          <p className="muted" style={{ fontSize: 13, marginTop: 14 }}>Questions open in the Rovo side panel and are answered by the ExhibitWeave agent using the same actions as this page. Creating Jira tasks always asks for your confirmation.</p>
        </section>
        <aside className="ew-note" aria-label="How answers are organised">
          <span className="caps muted">Analysis note format</span>
          <h3 className="serif" style={{ margin: '6px 0 0', fontSize: 26, fontWeight: 500 }}>How the agent answers</h3>
          <ol>
            <li><span><b>Observation</b>What the forecast shows for each object.</span></li>
            <li><span><b>Conservation risk</b>Which budgets are at risk or exceeded, and when.</span></li>
            <li><span><b>Supporting evidence</b>Budget left, planned lx·h and the substitute's reasons.</span></li>
            <li><span><b>Recommended action</b>Dim, rotate mid-run or substitute — least disruptive first.</span></li>
            <li><span><b>Curator approval</b>What a conservator must confirm before any work starts.</span></li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
