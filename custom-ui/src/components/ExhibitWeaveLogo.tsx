import React from 'react';

/**
 * ExhibitWeave symbol: an arched gallery window (the frame) holding a W woven through by two
 * weft threads — the E's arms. Over/under gaps make the "weave"; they simply close up at icon sizes.
 * `mono` renders a single-colour version that follows currentColor (light or dark backgrounds).
 */
export function ExhibitWeaveLogo({ size = 32, mono = false, title = 'ExhibitWeave' }: { size?: number; mono?: boolean; title?: string }) {
  const frame = mono ? 'currentColor' : '#C6A66B';
  const warp = mono ? 'currentColor' : '#FCFAF6';
  const weftA = mono ? 'currentColor' : '#F3A34F';
  const weftB = mono ? 'currentColor' : '#438D88';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={title} fill="none" strokeLinecap="square">
      <title>{title}</title>
      <path d="M9 45V21a15 15 0 0 1 30 0v24" stroke={frame} strokeWidth="2.6" />
      <path d="M24 6v-3" stroke={frame} strokeWidth="2" />
      {/* weft under the W */}
      <path d="M9 28h4.2M16.6 28h4.8M26.6 28h4.8M34.8 28H39" stroke={weftB} strokeWidth="2.6" />
      {/* warp: the W */}
      <path d="M13.5 19l5.5 21 5-15 5 15 5.5-21" stroke={warp} strokeWidth="2.8" strokeLinejoin="miter" />
      {/* weft over the W */}
      <path d="M9 35.5h30" stroke={weftA} strokeWidth="2.6" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={className}>
      Exhibit<i>Weave</i>
    </span>
  );
}
