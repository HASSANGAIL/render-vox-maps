// The land's engraving, over the country colours and under everything that tells the story: pen strokes down the real slopes,
// forests in groups, thin rivers, and the largest towns as small marks (placed by tools/vox/landmarks.py).
import React from 'react';
import {PAPER} from '../theme.ts';
import type {PlateImage} from '../types.ts';
import {H, W, n1, smooth} from './kit.tsx';
import type {P} from './kit.tsx';

export type Clear = [number, number, number, number]; // centre x, y, half width, half height on the glass
/** pen, width in screen px at the plate's usual zoom, strength */
const PENS: [string, number, number][] = [['sand', 1.7, 0.36], ['tree', 1.15, 0.44], ['h0', 0.95, 0.55], ['h1', 1.45, 0.56], ['h2', 2.15, 0.6]];
export const Land: React.FC<{image: PlateImage; z: number; scr: (p: P) => P; cam: string; uid: string; keep: Clear[]; line?: P[]; geomLand: string; geomLakes: string}> = ({image, z, scr, cam, uid, keep, line = [], geomLand, geomLakes}) => {
  const land = image.land!, px = 1 / z; let dots = '', halo = '';
  for (const [mx, my, , at] of land.marks) {
    if (at > 0 && z < at) continue;
    const [x, y] = scr([mx, my]); if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    if (keep.some(([cx, cy, w, h]) => Math.abs(x - cx) < w + 14 && Math.abs(y - cy) < h + 14) || line.some(([a, b]) => Math.hypot(x - a, y - b) < 26)) continue;
    const c = (r: number) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
    dots += c(5); halo += c(8.5);
  }
  const [ax, ay] = scr([image.x, image.y]), size = land.cell * z;
  const sets = land.sets.map((s) => ({s, o: (s.to ? 1 - smooth((z / s.to - 0.94) / 0.12) : 1) * (s.from ? smooth((z / s.from - 0.94) / 0.12) : 1)})).filter((q) => q.o > 0.02).map(({s, o}) => {
    const strokes: Record<string, string> = {};
    for (const [key, g] of Object.entries(s.ink)) {
      const [i, j] = key.split(',').map(Number), x = ax + i * size, y = ay + j * size; if (x > W + 20 || y > H + 20 || x + size < -20 || y + size < -20) continue;
      for (const [k, d] of Object.entries(g)) strokes[k] = (strokes[k] ?? '') + d;
    }
    return {o, pen: s.pen, strokes};
  });
  return (
    <>
      <defs><clipPath id={uid + 'lr'}><path clipRule="evenodd" d={'M-20000 -20000H20000V20000H-20000Z' + geomLakes} /></clipPath><clipPath id={uid + 'll'}><path d={geomLand} /></clipPath></defs>
      <g transform={cam} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {sets.map((q, i) => PENS.map(([k, w, o]) => (q.strokes[k] ? <path key={k + i} d={q.strokes[k]} stroke={PAPER.ink} strokeWidth={w * q.pen} strokeOpacity={o * q.o} /> : null)))}
        <g clipPath={`url(#${uid}ll)`}><g clipPath={geomLakes ? `url(#${uid}lr)` : undefined}>
          {land.rivers.map(([t, d], i) => { const o = t <= 0.001 ? 1 : smooth((z / t - 0.97) / 0.2); if (o <= 0.02) return null; const w = 1.7 + 1.1 * Math.min(1, Math.max(0, (z / Math.max(t, 0.05) - 1) / 3)); return <path key={i} d={d} stroke={PAPER.ink} strokeWidth={w * px} strokeOpacity={0.62 * o} />; })}
        </g></g>
      </g>
      {dots ? <><path d={halo} fill={PAPER.paper} opacity={0.85} /><path d={dots} fill={PAPER.ink} /></> : null}
    </>
  );
};
