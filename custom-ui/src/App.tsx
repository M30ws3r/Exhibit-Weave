import React, { useEffect, useState } from 'react';
import { rovo } from '@forge/bridge';
import { api, prefs } from './api';
import { daylightClock } from './art/daylight';
import { IS_DEMO } from './mode';
import { CuratorialAssistant, openAssistant } from './components/CuratorialAssistant';
import { ExhibitionArchive } from './components/ExhibitionArchive';
import { ExposurePlanner } from './components/ExposurePlanner';
import { GalleryNavigation, type View } from './components/GalleryNavigation';
import { LivingGalleryHero } from './components/LivingGalleryHero';
import type { Catalog } from './types';

const VIEWS: View[] = ['gallery', 'planner', 'worldwide', 'assistant'];

export function App() {
  const skipStored = prefs.get('skip-intro') === '1';
  const lastView = prefs.get('view') as View | null;
  const [view, setView] = useState<View>(skipStored && lastView && VIEWS.includes(lastView) ? lastView : 'gallery');
  const [skipIntro, setSkip] = useState(skipStored);
  const [paused, setPaused] = useState(prefs.get('motion') === 'off');
  const [extend, setExtend] = useState<number | undefined>();
  const [hero, setHero] = useState<Catalog>();
  const [rovoOn, setRovoOn] = useState(false);

  // One day-cycle clock for the session: pausing freezes the time of day on every screen.
  useEffect(() => { daylightClock.setPaused(paused); }, [paused]);

  useEffect(() => {
    if (IS_DEMO) setRovoOn(true); // the demo explains Rovo on the Ask tab
    else rovo.isEnabled().then(setRovoOn).catch(() => setRovoOn(false));
    api.listExhibitions()
      .then((r) => (r.exhibitions[0] ? api.catalog(r.exhibitions[0].key) : undefined))
      .then(setHero)
      .catch(() => undefined); // hero facts are optional decoration
  }, []);

  const go = (v: View, opts?: { extendDays?: number }) => {
    if (opts?.extendDays !== undefined) setExtend(opts.extendDays);
    setView(v);
    prefs.set('view', v);
    window.scrollTo({ top: 0 });
  };
  const setSkipIntro = (v: boolean) => { setSkip(v); prefs.set('skip-intro', v ? '1' : '0'); };
  const toggleMotion = () => setPaused((p) => { prefs.set('motion', p ? 'on' : 'off'); return !p; });

  return (
    <div className="ew-app">
      {IS_DEMO && (
        <div className="ew-demo-ribbon" role="note">
          Offline demo · fictional museum · the ExhibitWeave planning engine runs in your browser. Install the Forge app for Jira and Rovo.
        </div>
      )}
      <GalleryNavigation view={view} onChange={go} onHero={view === 'gallery'} motionPaused={paused} onToggleMotion={toggleMotion} />
      <main>
        {view === 'gallery' && (
          <LivingGalleryHero
            go={go}
            paused={paused}
            exhibitionTitle={hero?.exhibition.title}
            venueName={hero?.venue?.name}
            objectCount={hero?.objects.filter((o) => o.onDisplay).length}
            skipIntro={skipIntro}
            setSkipIntro={setSkipIntro}
            rovoEnabled={rovoOn}
            onAsk={() => (IS_DEMO ? go('assistant') : void openAssistant().catch(() => go('assistant')))}
          />
        )}
        {view === 'planner' && <ExposurePlanner initialExtend={extend} paused={paused} />}
        {view === 'worldwide' && <ExhibitionArchive paused={paused} />}
        {view === 'assistant' && <CuratorialAssistant paused={paused} onLocal={(d) => go('planner', { extendDays: d })} />}
      </main>
    </div>
  );
}
