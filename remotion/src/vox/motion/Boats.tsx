// Shot "boats": the evacuation. The same lantern light, now on the bow of a rowing boat: the dark lifts from the horizon
// into the cream paper while boat after boat crosses the drowned village.
import React from 'react';
import {random} from 'remotion';
import {PAPER} from '../theme.ts';
import {Boat, Fence, H, House, Mill, Tree, W, Water, Wind, mix, n1, seg, smooth, swell} from './kit.tsx';

export const Boats: React.FC<{f: number; len: number}> = ({f, len}) => {
  const t = f + 25;
  const dawn = smooth(seg(f, 0, 26));
  const u = f / Math.max(1, len);
  const z = mix(1.34, 1, smooth(seg(f, 0, len * 0.8)));
  const cam = mix(-150, 210, u);
  const L = (p: number) => `translate(540 1110) scale(${(1 + (z - 1) * p).toFixed(4)}) translate(${n1(-540 - cam * p)} -1000)`;
  const ink = PAPER.inkDeep;
  const far = Array.from({length: 15}, (_, i) => ({x: -760 + i * 150 + 40 * random('bx' + i) + t * (3.1 + 0.8 * random('bv' + i)), y: 812 + 46 * random('by' + i), s: 0.2 + 0.07 * random('bs' + i)}));
  const mid = Array.from({length: 6}, (_, i) => ({x: -760 + i * 330 + t * 4.6, y: 930 + 34 * ((i * 7) % 3), s: 0.46}));
  const near = {x: -360 + t * 9.8, y: 1146, s: 1.3, t, seed: 'near2', fill: PAPER.ink, line: ink, hull: PAPER.tag, people: 5};
  return (
    <g>
      <g transform={L(0.15)}>
        <Wind id="dawn" y0={80} y1={760} t={t} line={PAPER.ink} opacity={0.3} speed={7} gap={40} />
        <circle cx={300} cy={n1(792 - 110 * smooth(seg(f, 4, len)))} r={120} fill={PAPER.mustard} stroke={PAPER.ink} strokeWidth={4} />
      </g>
      <g transform={L(0.45)}>
        <Mill x={905} y={985} s={0.95} turn={t * 1.3} body={PAPER.card} line={ink} sail={PAPER.mustard} />
        {[80, 330, 560, 1120, 1330].map((x, i) => <House key={i} x={x} y={886} w={150} h={70} seed={'dr' + i} t={t} lit={0} body={PAPER.card} line={ink} roof={i % 2 ? PAPER.mustard : '#B08A3A'} smoke={false} />)}
        {[-40, 450, 1010].map((x, i) => <Tree key={i} x={x} y={880} s={0.8} t={t * 0.6} line={ink} seed={'dt' + i} />)}
      </g>
      <g transform={L(0.55)}>
        <Water id="d1" x0={-900} x1={2300} top={(x) => 812 + swell(x, t * 0.7, 9)} bottom={2000} t={t} fill={PAPER.paper} line={ink} gap={24} rows={9} lineOpacity={0.55} speed={3} step={30} />
        {far.map((b, i) => <Boat key={i} x={b.x} y={b.y} s={b.s} t={t} seed={'f' + i} fill={PAPER.ink} line={ink} hull={i % 3 ? '#8d8576' : PAPER.tag} people={3} lamp={false} />)}
      </g>
      <g transform={L(0.8)}>
        <Water id="d2" x0={-900} x1={2300} top={(x) => 912 + swell(x, t * 0.8, 14)} bottom={2000} t={t + 40} fill={PAPER.paper} line={ink} gap={28} rows={9} lineOpacity={0.6} speed={3.6} step={30} />
        {mid.map((b, i) => <Boat key={i} x={b.x} y={b.y} s={b.s} t={t} seed={'m' + i} fill={PAPER.ink} line={ink} hull={i % 2 ? PAPER.tag : '#8d8576'} people={4} />)}
      </g>
      <g transform={L(1)}>
        <Water id="d3" x0={-900} x1={2300} top={(x) => 1040 + swell(x, t, 20)} bottom={2000} t={t + 90} fill={PAPER.paper} line={ink} gap={32} rows={28} lineOpacity={0.7} speed={4.4} step={30} />
      </g>
      <g transform={L(1)}>
        <Boat {...near} />
        <Water id="d4" x0={-900} x1={2300} top={(x) => 1206 + swell(x + 200, t, 20)} bottom={1300} t={t + 20} fill={PAPER.paper} line={ink} gap={24} rows={3} lineOpacity={0.6} speed={5} step={30} />
      </g>
      {/* drowned fence and a drifting barrel pass close to the lens */}
      <g transform={L(1.6)}>
        <Fence x0={-700} n={20} gap={150} y={1500} h={150} line={ink} fill="#8d8576" seed="bf" />
        <g transform={`translate(${n1(1180 - t * 4.2)} ${n1(1446 + 12 * Math.sin(t * 0.16))}) rotate(${n1(-14 + 9 * Math.sin(t * 0.11))})`}>
          <path d="M-74 -46Q0 -64 74 -46V46Q0 64 -74 46Z" fill={PAPER.mustard} stroke={ink} strokeWidth={6} />
          <path d="M-38 -55V55M38 -55V55" stroke={ink} strokeWidth={9} />
        </g>
        <Water id="d5" x0={-900} x1={2300} top={(x) => 1462 + swell(x + 90, t, 24)} bottom={2300} t={t + 60} fill={PAPER.paper} line={ink} gap={40} rows={16} lineOpacity={0.75} speed={6} step={30} />
      </g>
      {/* the night lifts from the horizon */}
      {dawn < 1 ? (
        <g opacity={1 - dawn}>
          <rect width={W} height={H} fill="#1F1C19" />
          <g transform={L(1)}><Boat {...near} lampOnly glow={smooth(seg(f, 0, 9))} /></g>
        </g>
      ) : null}
    </g>
  );
};
