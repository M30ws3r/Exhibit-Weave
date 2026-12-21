import React, { useEffect, useRef, useState } from 'react';
import gallery from '../src/assets/gallery-1672.webp';
import { daylightClock } from '../src/art/daylight';
import { ArtisticBackground } from '../src/components/ArtisticBackground';
import { ConservationStatus } from '../src/components/ConservationStatus';
import { ExhibitWeaveLogo, Wordmark } from '../src/components/ExhibitWeaveLogo';
import { LightBudgetSpectrum } from '../src/components/LightBudgetSpectrum';
import type { Catalog, ScenarioResult } from '../src/types';
import plan from './sample-plan.json';

/**
 * Fill these in before publishing. Empty → the button is hidden (no dead links).
 * INSTALL_URL: Developer console → ExhibitWeave → Distribution → installation link.
 */
const INSTALL_URL = '';
const SOURCE_URL = '';

const scenarios = plan.scenarios as unknown as Record<string, ScenarioResult>;
const catalog = plan.catalog as unknown as Catalog;
const OPTIONS: Array<[string, string]> = [['0', 'Current plan'], ['7', '+ 1 week'], ['14', '+ 2 weeks'], ['28', '+ 4 weeks']];
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

function SamplePlan({ open, initial, onClose }: { open: boolean; initial: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(initial);
  useEffect(() => setKey(initial), [initial]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const s = scenarios[key]!;
  const limitOf = (id: string) => catalog.objects.find((o) => o.id === id);
  const atRisk = s.counts.breach + s.counts.atRisk;

  return (
    <dialog ref={ref} className="ew-modal lp-plan" onClose={onClose} aria-labelledby="lp-plan-title">
      <div className="ew-modal__inner">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
          <span className="caps muted">Sample exhibition · fictional museum</span>
          <button className="lp-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <h2 id="lp-plan-title">{s.title}</h2>
        <p style={{ margin: 0 }}>
          {catalog.venue?.name} · runs {catalog.exhibition.start} – <b className="mono">{s.scenarioEnd}</b>
          {key !== '0' && <span className="muted"> (planned close {s.originalEnd})</span>}
        </p>
        <div className="ew-toggle" role="group" aria-label="Scenario">
          {OPTIONS.map(([k, label]) => <button key={k} aria-pressed={key === k} onClick={() => setKey(k)}>{label}</button>)}
        </div>
        <p className="serif" style={{ margin: 0, fontSize: 24 }}>
          {atRisk ? `${atRisk} of ${s.slots.length} objects would exceed or approach their light budgets.` : `All ${s.slots.length} objects stay within their light budgets.`}
        </p>
        <div className="lp-rows">
          {s.slots.map(({ forecast: f, mitigation: m, substitute }) => {
            const o = limitOf(f.objectId);
            return (
              <div className="lp-row" key={f.slotId}>
                <div className="lp-row__head">
                  <span className="serif" style={{ fontSize: 20 }}>{f.title}</span>
                  <ConservationStatus verdict={f.verdict} />
                </div>
                {o && <LightBudgetSpectrum forecast={f} limit={o.limitLuxHours} windowDays={o.windowDays} compact />}
                <div className="lp-row__nums mono">
                  <span>budget left {fmt(f.remainingLuxHours)} lx·h</span><span>peak {Math.round(f.peakUtilisation * 100)}%</span>
                </div>
                {m.type !== 'none' && (
                  <p className="lp-row__plan">
                    {m.type === 'split' && <>Keep on view until <b className="mono">{m.lastSafeDay}</b>, then {substitute ? <>swap in <i>{substitute.title}</i> from <b className="mono">{m.substituteFrom}</b> — {substitute.reasons[0]?.toLowerCase()}.</> : 'no suitable substitute was found.'}</>}
                    {m.type === 'dim' && <>Dim to <b className="mono">{m.toLux} lx</b> — {m.reason}</>}
                    {m.type === 'substitute' && <>{substitute ? <>Replace with <i>{substitute.title}</i> — {m.reason}</> : m.reason}</>}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>
          Computed by ExhibitWeave's planning engine on its fictional demo collection (budgets as of {plan.asOf}; lx·h in a rolling window).
          Every swap still needs a conservator's approval in Jira.
        </p>
      </div>
    </dialog>
  );
}

export function Landing() {
  const [paused, setPaused] = useState(false);
  useEffect(() => { daylightClock.setPaused(paused); }, [paused]);
  const [dialog, setDialog] = useState<{ open: boolean; key: string }>({ open: false, key: '0' });
  const show = (key: string) => setDialog({ open: true, key });

  return (
    <>
      <header className="ew-nav on-hero lp-nav ew-dark">
        <span className="ew-nav__brand"><ExhibitWeaveLogo size={30} /><Wordmark /></span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <span className="caps lp-tag">Atlassian Forge app · Jira + Rovo</span>
          <button className="ew-icon-btn" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play background animation' : 'Pause background animation'} aria-pressed={paused}>
            {paused ? '▷' : 'Ⅱ'}
          </button>
        </span>
      </header>
      <main>
        <section className="ew-hero ew-dark lp-hero" aria-label="ExhibitWeave">
          <ArtisticBackground src={gallery} focus={[0.7, 0.5]} pointer paused={paused} variant="hero" />
          <div className="ew-hero__shade" />
          <div className="ew-hero__content">
            <div />
            <div className="ew-hero__main">
              <span className="caps ew-eyebrow">Conservation &amp; Curation</span>
              <h1 className="ew-wordmark">Exhibit<i>Weave</i></h1>
              <p className="ew-hero__slogan">Protect the collection without losing the story.</p>
              <div className="ew-hero__actions">
                <button className="ew-btn ew-btn--primary" onClick={() => show('0')}>See the sample plan <span aria-hidden="true">→</span></button>
                <button className="ew-btn ew-btn--ghost" onClick={() => show('14')}>Simulate a two-week extension</button>
                {INSTALL_URL && <a className="ew-link" href={INSTALL_URL} rel="noopener noreferrer" target="_blank">Install in Jira ↗</a>}
                {SOURCE_URL && <a className="ew-link" href={SOURCE_URL} rel="noopener noreferrer" target="_blank">Source on GitHub ↗</a>}
              </div>
            </div>
            <footer className="ew-hero__foot">
              <div style={{ display: 'flex', gap: 20, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span className="caps" style={{ color: 'var(--ew-amber)' }}>No. 01</span>
                <i>Light &amp; Memory</i>
                <span className="caps" style={{ color: '#fcfaf6b3' }}>Sample gallery · {catalog.exhibition.title} · {scenarios['0']!.slots.length} objects</span>
              </div>
              <div className="ew-swatch" aria-hidden="true">
                {['#193b57', '#438d88', '#e8d7ae', '#f3a34f', '#e76f45'].map((c) => <b key={c} style={{ background: c }} />)}
              </div>
            </footer>
          </div>
        </section>

        <section className="lp-how">
          <div className="lp-how__inner">
            {[
              ['I', 'Exposure ledger', 'Every object carries a light budget in lux-hours over a rolling window. Loans and past shows count against it, so an extension is checked against the object’s whole history.'],
              ['II', 'Narrative substitution', 'When a budget runs out, ExhibitWeave ranks stand-ins by theme, period, story role and their own remaining budget — the room keeps its argument.'],
              ['III', 'Jira & Rovo', 'Ask the Rovo agent “what if we extend?”, review the comparison, and turn the plan into approval, deinstall and install tasks — only after you confirm.'],
            ].map(([n, h, t]) => (
              <article key={n}>
                <span className="serif lp-num">{n}</span>
                <h2>{h}</h2>
                <p>{t}</p>
              </article>
            ))}
          </div>
          <p className="lp-foot muted">Background: an original painterly study of a museum hall, animated in WebGL. Sample museum and objects are fictional.</p>
        </section>
      </main>
      <SamplePlan open={dialog.open} initial={dialog.key} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
    </>
  );
}
