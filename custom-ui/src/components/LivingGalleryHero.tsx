import React from 'react';
import gallery from '../assets/gallery-1672.webp';
import { ArtisticBackground } from './ArtisticBackground';
import type { View } from './GalleryNavigation';
import { useI18n } from '../i18n';

export function LivingGalleryHero({ go, paused, exhibitionTitle, venueName, objectCount, skipIntro, setSkipIntro, rovoEnabled, onAsk }: {
  go: (v: View, opts?: { extendDays?: number }) => void;
  paused: boolean;
  exhibitionTitle?: string;
  venueName?: string;
  objectCount?: number;
  skipIntro: boolean;
  setSkipIntro: (v: boolean) => void;
  rovoEnabled: boolean;
  onAsk: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="ew-hero ew-dark" aria-label="ExhibitWeave">
      <ArtisticBackground src={gallery} focus={[0.7, 0.5]} pointer paused={paused} variant="hero" />
      <div className="ew-hero__shade" />
      <div className="ew-hero__content">
        <div />
        <div className="ew-hero__main">
          <span className="caps ew-eyebrow">{t('hero.eyebrow')}</span>
          <h1 className="ew-wordmark">Exhibit<i>Weave</i></h1>
          <p className="ew-hero__slogan">{t('hero.slogan')}</p>
          <div className="ew-hero__actions">
            <button className="ew-btn ew-btn--primary" onClick={() => go('planner')}>
              {t('hero.open')} <span className="ew-arrow" aria-hidden="true">→</span>
            </button>
            <button className="ew-btn ew-btn--ghost" onClick={() => go('planner', { extendDays: 14 })}>{t('hero.simulate')}</button>
            <button className="ew-link" onClick={() => go('worldwide')}>{t('hero.explore')}</button>
            {rovoEnabled && <button className="ew-link" onClick={onAsk}>{t('hero.ask')}</button>}
          </div>
        </div>
        <footer className="ew-hero__foot">
          <div style={{ display: 'flex', gap: 20, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span className="caps" style={{ color: 'var(--ew-amber)' }}>No. 01</span>
            <i>{t('hero.lightMemory')}</i>
            {exhibitionTitle && <span className="caps" style={{ color: '#fcfaf6b3' }}>{exhibitionTitle}{venueName ? ` · ${venueName}` : ''}{objectCount ? ` · ${t('hero.objectsOnView', { n: objectCount })}` : ''}</span>}
          </div>
          <label className="ew-hero__skip">
            <input type="checkbox" checked={skipIntro} onChange={(e) => setSkipIntro(e.target.checked)} />
            {t('hero.skip')}
          </label>
          <div className="ew-swatch" aria-hidden="true">
            {['#193b57', '#438d88', '#e8d7ae', '#f3a34f', '#e76f45'].map((c) => <b key={c} style={{ background: c }} />)}
          </div>
        </footer>
      </div>
    </section>
  );
}
