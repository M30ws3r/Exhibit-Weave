import React, { useEffect, useRef, useState } from 'react';
import { startLivingPainting, type LivingPainting } from '../art/livingPainting';

/**
 * The painting is always present as a static <img> (instant paint, fallback, reduced motion).
 * A WebGL canvas fades in on top once the first frame is drawn.
 */
export function ArtisticBackground({
  src,
  focus,
  intensity = 1,
  pointer = false,
  paused = false,
  animate = true,
  alt = '',
}: {
  src: string;
  focus?: [number, number];
  intensity?: number;
  pointer?: boolean;
  paused?: boolean;
  animate?: boolean;
  alt?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<LivingPainting | null>(null);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    if (!animate || !canvasRef.current) return;
    engine.current = startLivingPainting(canvasRef.current, src, {
      focus,
      intensity,
      pointer,
      onReady: () => setReady(true),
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
      {animate && !fallback && <canvas ref={canvasRef} className={ready ? 'ready' : ''} />}
    </div>
  );
}
