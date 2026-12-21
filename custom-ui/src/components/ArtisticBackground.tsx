import React, { useEffect, useRef, useState } from 'react';
import { daylightConfig } from '../art/daylight';
import { startDaylightPainting, type DaylightPainting } from '../art/daylightPainting';
// Previous renderer (no day cycle), kept for rollback: ../art/livingPainting

/**
 * The painting is always present as a static <img> (instant paint, fallback, reduced motion).
 * A WebGL canvas fades in on top once the first frame is drawn.
 * variant "hero" runs the full day cycle; "banner" the same clock at daylightConfig.bannerIntensity.
 */
/** After the first painting of the session, later screens appear without a fade so the time of day doesn't flash. */
let shownOnce = false;

export function ArtisticBackground({
  src,
  focus,
  intensity = 1,
  pointer = false,
  paused = false,
  animate = true,
  alt = '',
  variant = 'banner',
}: {
  src: string;
  focus?: [number, number];
  intensity?: number;
  pointer?: boolean;
  paused?: boolean;
  animate?: boolean;
  alt?: string;
  variant?: 'hero' | 'banner';
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<DaylightPainting | null>(null);
  const [ready, setReady] = useState(false);
  const [instant] = useState(() => shownOnce);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!animate || !canvasRef.current) return;
    const hero = variant === 'hero';
    engine.current = startDaylightPainting(canvasRef.current, src, {
      focus,
      intensity,
      pointer,
      daylight: hero ? daylightConfig.landingIntensity : daylightConfig.bannerIntensity,
      clearLeft: hero ? 0.46 : 0.5,
      shadeTarget: canvasRef.current.closest<HTMLElement>('.ew-hero, .ew-banner'),
      onReady: () => { setReady(true); shownOnce = true; },
      onFallback: () => setFallback(true),
    });
    return () => {
      engine.current?.destroy();
      engine.current = null;
    };
    // focus/intensity are fixed per placement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, animate]);

  useEffect(() => {
    engine.current?.setPaused(paused);
  }, [paused]);

  const pos = focus ? `${focus[0] * 100}% ${focus[1] * 100}%` : '62% 50%';
  return (
    <div className="ew-art" aria-hidden={alt ? undefined : true}>
      <img src={src} alt={alt} style={{ objectPosition: pos }} decoding="async" />
      {animate && !fallback && <canvas ref={canvasRef} className={ready ? (instant ? 'ready instant' : 'ready') : ''} />}
    </div>
  );
}
