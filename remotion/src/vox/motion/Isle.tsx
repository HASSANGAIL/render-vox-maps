// A volcano island seen from the sea: an engraved cone, a village on the flat ground at its foot, a crack that opens
// beside the houses, and the lava it leaves. Origin = the waterline under the peak. Everything is a function of time.
import React from 'react';
import {random} from 'remotion';
import {PAPER} from '../theme.ts';
import {type P, clamp01, mix, n1, out3, path, seg, smooth} from './kit.tsx';

const PROFILE: P[] = [[-960, 160], [-930, 20], [-890, -44], [-820, -72], [-640, -84], [-420, -104], [-300, -150], [-200, -236], [-110, -372], [-40, -520], [0, -600], [26, -612], [52, -588], [92, -592], [122, -612], [160, -560], [240, -400], [340, -250], [480, -138], [640, -70], [790, -34], [900, 20], [940, 160]];
const CRACK: P[] = [[-268, -196], [-300, -164], [-276, -132], [-318, -104], [-290, -70], [-334, -38], [-306, 0], [-330, 40]];
const HOUSES: [number, number, number][] = [[-846, -58, 1], [-772, -62, 1.05], [-690, -66, 1], [-612, -70, 1.1], [-530, -74, 1], [-452, -80, 1.05], [-392, -86, 0.95], [-810, -20, 1.2], [-724, -16, 1.15], [-634, -20, 1.25], [-540, -24, 1.15], [-446, -30, 1.2]];
const edge = (x: number): number => { for (let i = 1; i < PROFILE.length; i++) { const [a, b] = [PROFILE[i - 1], PROFILE[i]]; if (x <= b[0]) return mix(a[1], b[1], clamp01((x - a[0]) / Math.max(1, b[0] - a[0]))); } return 0; };

export const Isle: React.FC<{id: string; t: number; f: number; night: boolean; /** Frames of the things that happen; undefined = never. */ dark?: number; light?: number; startDark?: boolean; crack?: number; crackDone?: boolean; lava?: boolean; village?: boolean}> = ({id, t, f, night, dark, light, startDark, crack, crackDone, lava, village = true}) => {
  const ink = PAPER.ink, body = night ? '#6B5528' : PAPER.mustard, low = night ? '#4F4A36' : '#C9BC8F', shade = night ? '#1F1C19' : '#8A5E10';
  const ck = crackDone ? 1 : crack === undefined ? 0 : out3(seg(f, crack, crack + 22)), glow = 0.75 + 0.25 * Math.sin(t * 0.5);
  const marks: string[] = [], dark2: string[] = [];
  for (let i = 0; i < 230; i++) { // pen strokes run down the slope from the top
    const bx = -560 + 1500 * random(id + 'b' + i), u0 = 0.06 + 0.86 * Math.sqrt(random(id + 'u' + i)), du = 0.04 + 0.07 * random(id + 'd' + i), x0 = mix(62, bx, u0), x1 = mix(62, bx, u0 + du), y0 = mix(-600, 60, u0), y1 = mix(-600, 60, u0 + du);
    if (y0 < edge(x0) + 8 || y1 < edge(x1) + 8 || y0 > 60 || x1 < -300) continue; (x0 > 70 ? dark2 : marks).push(`M${n1(x0)} ${n1(y0)}Q${n1((x0 + x1) / 2 + 6)} ${n1((y0 + y1) / 2 - 3)} ${n1(x1)} ${n1(y1)}`);
  }
  for (let i = 0; i < 70; i++) { const x = -900 + 640 * random(id + 'g' + i), y = edge(x) + 12 + 80 * random(id + 'h' + i); marks.push(`M${n1(x)} ${n1(y)}q5 -9 9 0`); }
  const cw = (i: number): number => 15 * ck * (0.55 + 0.45 * Math.sin((i / (CRACK.length - 1)) * Math.PI)) + 3 * ck, cn = Math.max(2, Math.ceil(CRACK.length * ck)), cs = CRACK.slice(0, cn);
  const gap = (g: number): string => path([...cs.map(([x, y], i) => [x - cw(i) - g, y] as P), ...cs.map(([x, y], i) => [x + cw(i) + g, y + 6] as P).reverse()], true);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d={path(PROFILE, true)} fill={body} stroke={ink} strokeWidth={7} />
      <path d={path([[62, -590], [92, -592], [122, -612], [160, -560], [240, -400], [340, -250], [480, -138], [640, -70], [790, -34], [900, 20], [940, 160], [180, 160], [130, -120], [150, -330]], true)} fill={shade} fillOpacity={0.3} />
      <path d={path([[-960, 160], [-930, 20], [-890, -44], [-820, -72], [-640, -84], [-420, -104], [-300, -150], [-262, -60], [-250, 40], [-240, 160]], true)} fill={low} stroke={ink} strokeWidth={5} />
      <path d={marks.join('')} fill="none" stroke={ink} strokeWidth={3} strokeOpacity={0.62} />
      <path d={dark2.join('')} fill="none" stroke={ink} strokeWidth={3.6} strokeOpacity={0.8} />
      {village ? HOUSES.map(([x, y, s], j) => {
        let on = startDark ? 0 : 1; if (dark !== undefined) on = Math.min(on, 1 - seg(f, dark + j * 3.2, dark + j * 3.2 + 4)); if (light !== undefined) on = Math.max(on, seg(f, light + j * 3.2, light + j * 3.2 + 4));
        const glass = on > 0.5 ? PAPER.tag : '#2B2722';
        return <g key={j} transform={`translate(${x} ${y}) scale(${s})`} stroke={ink} strokeWidth={4}>
          {on > 0.5 && night ? <ellipse cy={-18} rx={44} ry={34} fill={PAPER.tag} fillOpacity={0.22} stroke="none" /> : null}
          <path d="M-28 0V-26H28V0Z" fill={night ? '#B9AF98' : PAPER.land} /><path d="M-34 -24L-18 -48H18L34 -24Z" fill={j % 3 === 1 ? (night ? '#4A443A' : '#A79F8E') : (night ? '#8A6A22' : PAPER.tag)} /><path d="M-18 -18H-4V-6H-18ZM6 -18H20V-6H6Z" fill={glass} strokeWidth={3} /></g>; }) : null}
      {lava ? <g><g transform="translate(-318 -58) rotate(-7)" stroke={ink} strokeWidth={5}><path d="M-62 40V-44L-30 -66V-44L2 -66V-44L34 -66V-30H62V40Z" fill={night ? '#B9AF98' : PAPER.land} /><path d="M40 -30V-112H58V-30Z" fill="#A79F8E" /></g><path d="M-250 -150Q-330 -120 -352 -84Q-410 -76 -420 -40Q-452 -14 -430 22Q-440 60 -380 74L-180 80Q-150 30 -190 -10Q-186 -60 -214 -84Q-214 -130 -250 -150Z" fill="#2B2722" stroke={PAPER.inkDeep} strokeWidth={5} />
        <path d={Array.from({length: 26}, (_, i) => { const x = -404 + 200 * random(id + 'l' + i), y = -96 + 150 * random(id + 'm' + i); return `M${n1(x)} ${n1(y)}q14 -13 28 0q-6 9 -14 8`; }).join('')} fill="none" stroke="#8D8576" strokeWidth={3} /></g> : null}
      {ck > 0 ? <g><path d={gap(12)} fill="#1C1A17" stroke="none" /><path d={gap(3)} fill="#B5482A" /><path d={gap(-4)} fill={PAPER.tag} fillOpacity={glow} />
        {Array.from({length: 16}, (_, i) => { const u = ((t * (0.012 + 0.012 * random(id + 'e' + i)) + random(id + 'q' + i)) % 1), c = CRACK[i % (CRACK.length - 1)]; if (i % CRACK.length >= cn) return null; const a = (1 - u) * smooth(u * 5) * ck; return a < 0.03 ? null : <circle key={i} cx={n1(c[0] + 26 * Math.sin(u * 5 + i))} cy={n1(c[1] - 190 * u)} r={n1(3 + 4 * (1 - u))} fill={PAPER.tag} fillOpacity={a} />; })}</g> : null}
    </g>
  );
};
