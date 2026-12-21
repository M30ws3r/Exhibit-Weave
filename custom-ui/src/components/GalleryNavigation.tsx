import React from 'react';
import { useI18n, type MessageKey } from '../i18n';
import { ExhibitWeaveLogo, Wordmark } from './ExhibitWeaveLogo';
import { LanguageMenu } from './LanguageMenu';

export type View = 'gallery' | 'planner' | 'worldwide' | 'assistant';

const TABS: Array<[View, MessageKey]> = [
  ['gallery', 'nav.gallery'],
  ['planner', 'nav.planner'],
  ['worldwide', 'nav.worldwide'],
  ['assistant', 'nav.assistant'],
];

export function GalleryNavigation({ view, onChange, onHero, motionPaused, onToggleMotion }: {
  view: View;
  onChange: (v: View) => void;
  onHero: boolean;
  motionPaused: boolean;
  onToggleMotion: () => void;
}) {
  const { t } = useI18n();
  return (
    <nav className={`ew-nav ew-dark${onHero ? ' on-hero' : ''}`} aria-label="ExhibitWeave">
      <button className="ew-nav__brand" onClick={() => onChange('gallery')} aria-label={t('nav.home')}>
        <ExhibitWeaveLogo size={30} />
        <Wordmark />
      </button>
      <LanguageMenu />
      <div className="ew-nav__tabs" role="tablist">
        {TABS.map(([v, label]) => (
          <button key={v} role="tab" className="ew-nav__tab" aria-current={view === v ? 'page' : undefined} aria-selected={view === v} onClick={() => onChange(v)}>
            {t(label)}
          </button>
        ))}
      </div>
      <button className="ew-icon-btn" onClick={onToggleMotion} aria-pressed={motionPaused} aria-label={motionPaused ? t('nav.playBg') : t('nav.pauseBg')} title={motionPaused ? t('nav.play') : t('nav.pause')}>
        {motionPaused ? (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5l7 4.5-7 4.5z" fill="currentColor" /></svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5h2v9H3zM7 1.5h2v9H7z" fill="currentColor" /></svg>
        )}
      </button>
    </nav>
  );
}
