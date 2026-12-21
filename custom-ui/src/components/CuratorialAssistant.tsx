import React, { useEffect, useState } from 'react';
import { rovo } from '@forge/bridge';
import banner from '../assets/gallery-960.webp';
import { ArtisticBackground } from './ArtisticBackground';
import { IS_DEMO } from '../mode';

export const AGENT = { type: 'forge' as const, agentKey: 'exhibitweave-agent', agentName: 'ExhibitWeave' };

// [numeral, question, Rovo action, extension in days for the same forecast in the Exposure Planner]
const PROMPTS = [
  ['I', 'What happens if we extend Ports & Ledgers by two weeks?', 'forecast-exposure', 14],
  ['II', 'Which objects in Ports & Ledgers are closest to their exposure limits?', 'forecast-exposure', 0],
  ['III', 'Which artworks could replace slot S2 and preserve the exhibition narrative?', 'suggest-substitutes', 14],
  ['IV', 'What should be replaced first if Ports & Ledgers runs two more weeks?', 'forecast-exposure', 14],
] as const;

/** Opens the real ExhibitWeave Rovo agent with a prepared question. Answers appear in Rovo, not here. */
export function openAssistant(prompt?: string) {
  return rovo.open({ ...AGENT, prompt });
}

/** Without Rovo (or if it fails to open), each question opens the same forecast in the Exposure Planner. */
export function CuratorialAssistant({ paused, onLocal }: { paused: boolean; onLocal: (extendDays: number) => void }) {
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
          <span className="caps ew-eyebrow">Rovo agent</span>
          <h1>Ask <i>ExhibitWeave</i></h1>
        </div>
      </div>

      {IS_DEMO && (
        <div className="ew-notice" style={{ marginTop: 24 }}>This is the offline demo, so Rovo is not available here. Each question below opens the same forecast in the Exposure Planner. Installed in Jira with Rovo, it opens the ExhibitWeave agent in the Rovo side panel, which answers with a table.</div>
      )}
      {!IS_DEMO && enabled === false && (
        <div className="ew-notice" style={{ marginTop: 24 }}>Rovo is not enabled on this site, so each question below opens the same forecast in the Exposure Planner. With Rovo enabled, it opens the ExhibitWeave agent in the Rovo side panel.</div>
      )}
      {error && <div className="ew-notice" data-t="error" style={{ marginTop: 24 }}>Rovo could not be opened. Try again, or open Rovo from the Jira top bar and choose the ExhibitWeave agent.</div>}

      <div className="ew-assist">
        <section>
          <div className="ew-section__head"><h2><small>Curatorial assistant</small>Prepared questions</h2></div>
          {PROMPTS.map(([n, p, tool, days]) => (
            <button key={n} className="ew-prompt" onClick={() => void ask(p, days)} title={rovoOn ? 'Opens in Rovo' : 'Opens the Exposure Planner'}>
              <span className="serif" style={{ color: 'var(--ew-sienna-text)', fontStyle: 'italic' }}>{n}</span>
              <span className="serif">{p}</span>
              <span className="mono muted" style={{ fontSize: 11 }}>{rovoOn ? tool : days ? `planner +${days}` : 'planner'}</span>
            </button>
          ))}
          <button className="ew-btn ew-btn--ink" style={{ marginTop: 8 }} onClick={() => void ask()} disabled={!rovoOn}>Open a blank conversation <span aria-hidden="true">→</span></button>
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
