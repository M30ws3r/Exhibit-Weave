import React from 'react';
import { ExhibitWeaveLogo, Wordmark } from './ExhibitWeaveLogo';

export type View = 'gallery' | 'planner' | 'worldwide' | 'assistant';

const TABS: Array<[View, string]> = [
  ['gallery', 'Gallery'],
  ['planner', 'Exposure Planner'],
  ['worldwide', 'Exhibitions Worldwide'],
  ['assistant', 'Ask ExhibitWeave'],
];

export function GalleryNavigation({ view, onChange, onHero, motionPaused, onToggleMotion }: {
  view: View;
  onChange: (v: View) => void;
  onHero: boolean;
  motionPaused: boolean;
  onToggleMotion: () => void;
}) {
  return (
    <nav className={`ew-nav ew-dark${onHero ? ' on-hero' : ''}`} aria-label="ExhibitWeave">
      <button className="ew-nav__brand" onClick={() => onChange('gallery')} aria-label="ExhibitWeave home">
        <ExhibitWeaveLogo size={30} />
        <Wordmark />
      </button>
      <div className="ew-nav__tabs" role="tablist">
        {TABS.map(([v, label]) => (
          <button key={v} role="tab" className="ew-nav__tab" aria-current={view === v ? 'page' : undefined} aria-selected={view === v} onClick={() => onChange(v)}>
            {label}
          </button>
        ))}
      </div>
      <button className="ew-icon-btn" onClick={onToggleMotion} aria-pressed={motionPaused} aria-label={motionPaused ? 'Play background animation' : 'Pause background animation'} title={motionPaused ? 'Play animation' : 'Pause animation'}>
        {motionPaused ? (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5l7 4.5-7 4.5z" fill="currentColor" /></svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" fill="currentColor" /></svg>
        )}
      </button>
    </nav>
  );
}
