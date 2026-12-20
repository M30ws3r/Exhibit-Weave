import React from 'react';

/** Deterministic pseudo-random sequence from a string (stable art per object/exhibition). */
function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 10000) / 10000;
  };
}

const FAMILY: Record<string, 'paper' | 'text' | 'textile' | 'photo' | 'other'> = {
  watercolor: 'paper', drawing: 'paper', print: 'paper',
  manuscript: 'text', document: 'text', 'rare-book': 'text',
  textile: 'textile', costume: 'textile', photograph: 'photo',
};

/**
 * Medium study — an abstract plate drawn for the object's material family.
 * Shown because no object photograph is on file; it is labelled as such, never as the artwork.
 */
export function MediumPlate({ id, medium }: { id: string; medium: string }) {
  const r = seeded(id);
  const fam = FAMILY[medium] ?? 'other';
  const W = 400, H = 300;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id={`g-${id}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={Math.floor(r() * 99)} /><feColorMatrix values="0 0 0 0 0.15  0 0 0 0 0.13  0 0 0 0 0.1  0 0 0 0.09 0" /></filter>
      </defs>
      <rect width={W} height={H} fill={fam === 'photo' ? '#d9d6cf' : fam === 'textile' ? '#e9e1cf' : '#f0e9d9'} />
      {fam === 'paper' && Array.from({ length: 7 }, (_, i) => (
        <ellipse key={i} cx={40 + r() * 320} cy={40 + r() * 220} rx={50 + r() * 110} ry={20 + r() * 60} transform={`rotate(${-25 + r() * 50} 200 150)`}
          fill={['#3155a4', '#438d88', '#f3a34f', '#c45d36', '#c6a66b'][i % 5]} opacity={0.10 + r() * 0.14} />
      ))}
      {fam === 'text' && (
        <g>
          {Array.from({ length: 13 }, (_, i) => <line key={i} x1="44" x2="356" y1={46 + i * 17} y2={46 + i * 17} stroke="#c6a66b" strokeWidth="0.7" opacity="0.7" />)}
          {Array.from({ length: 12 }, (_, i) => {
            let x = 48; const y = 42 + i * 17; const parts: React.ReactNode[] = [];
            while (x < 340) { const w = 14 + r() * 46; parts.push(<path key={x} d={`M${x} ${y} q ${w / 2} ${-3 - r() * 4} ${w} 0`} stroke="#5a3a24" strokeWidth={1 + r()} fill="none" opacity={0.55} />); x += w + 6 + r() * 8; }
            return <g key={i}>{parts}</g>;
          })}
        </g>
      )}
      {fam === 'textile' && (
        <g>
          {Array.from({ length: 34 }, (_, i) => <line key={`w${i}`} x1={i * 12} x2={i * 12} y1="0" y2={H} stroke={i % 3 ? '#174f52' : '#c45d36'} strokeWidth="5" opacity={0.28 + (i % 4) * 0.05} />)}
          {Array.from({ length: 26 }, (_, i) => <line key={`f${i}`} y1={i * 12 + 6} y2={i * 12 + 6} x1="0" x2={W} stroke={i % 4 ? '#f3a34f' : '#3155a4'} strokeWidth="5" opacity={0.26} strokeDasharray="12 12" strokeDashoffset={i % 2 ? 12 : 0} />)}
        </g>
      )}
      {fam === 'photo' && (
        <g>
          <rect x="60" y="40" width="280" height="220" fill="none" stroke="#fcfaf6" strokeWidth="10" />
          <rect x="65" y="45" width="270" height="210" fill="#7d7b76" opacity={0.35 + r() * 0.2} />
        </g>
      )}
      {fam === 'other' && Array.from({ length: 5 }, (_, i) => (
        <path key={i} d={`M${r() * 120} ${60 + r() * 200} C ${120 + r() * 80} ${r() * 300}, ${220 + r() * 80} ${r() * 300}, ${300 + r() * 100} ${60 + r() * 200}`} stroke={['#193b57', '#e76f45', '#438d88', '#c6a66b', '#3155a4'][i]} strokeWidth={18 + r() * 22} fill="none" opacity="0.32" strokeLinecap="round" />
      ))}
      <rect width={W} height={H} filter={`url(#g-${id})`} />
    </svg>
  );
}

const POSTER_PALETTES: Array<[string, string, string]> = [
  ['#101d2b', '#f3a34f', '#e8d7ae'],
  ['#174f52', '#e76f45', '#f7f3eb'],
  ['#193b57', '#c6a66b', '#fcfaf6'],
  ['#3155a4', '#f3a34f', '#fcfaf6'],
  ['#252b30', '#438d88', '#e8d7ae'],
  ['#c45d36', '#101d2b', '#fcfaf6'],
];

function wrap(text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.length === lines && words.join(' ').length > out.join(' ').length) out[lines - 1] = out[lines - 1]!.replace(/\s*\S*$/, '') + '…';
  return out;
}

/**
 * Typographic exhibition poster used when a source supplies no image.
 * Abstract brushwork + title — it never stands in for a real artwork.
 */
export function PosterArt({ id, title, venue, year, tall = true }: { id: string; title: string; venue: string; year?: string; tall?: boolean }) {
  const r = seeded(id + title);
  const [bg, stroke, ink] = POSTER_PALETTES[Math.floor(r() * POSTER_PALETTES.length)]!;
  const W = 300, H = tall ? 400 : 300;
  const lines = wrap(title, tall ? 15 : 20, tall ? 5 : 4);
  const fs = tall ? 30 : 26;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${title} — typographic poster (no image supplied by source)`}>
      <rect width={W} height={H} fill={bg} />
      {Array.from({ length: 3 }, (_, i) => (
        <path key={i} d={`M${-20 + r() * 40} ${40 + r() * (H * 0.5)} C ${80 + r() * 60} ${r() * H * 0.6}, ${180 + r() * 60} ${r() * H * 0.7}, ${W + 20} ${30 + r() * H * 0.5}`}
          stroke={i === 1 ? ink : stroke} strokeWidth={22 + r() * 34} strokeLinecap="round" fill="none" opacity={i === 1 ? 0.12 : 0.55 - i * 0.12} />
      ))}
      <line x1="22" x2={W - 22} y1={H - 74} y2={H - 74} stroke={ink} strokeOpacity="0.5" />
      {lines.map((l, i) => (
        <text key={i} x="22" y={H - 92 - (lines.length - 1 - i) * (fs * 1.02)} fill={ink} style={{ font: `500 ${fs}px var(--ew-serif)`, letterSpacing: '-0.02em' }}>{l}</text>
      ))}
      <text x="22" y={H - 50} fill={ink} fillOpacity="0.85" style={{ font: '600 10px var(--ew-sans)', letterSpacing: '0.16em' }}>{venue.toUpperCase().slice(0, 34)}</text>
      {year && <text x="22" y={H - 30} fill={stroke} style={{ font: '500 12px var(--ew-mono)' }}>{year}</text>}
    </svg>
  );
}
