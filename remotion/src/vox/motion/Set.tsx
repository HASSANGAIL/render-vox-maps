// Shot "set": a full-frame stage built from data alone. A place (field, sea, snow, town, desert, room, desk, night sky)
// and things that act in it on spoken words: pictures that drop, walk, swap and leave, crowds that fill and thin out,
// country shapes at one true scale, towers that grow, papers that get stamped, calendars that lose their leaves, a tape
// of years that runs, a turning globe. Nothing stands still and nothing needs new code. Data: docs/MOTION.md
import {TileCount} from './TileCount.tsx';
import React from 'react';
import {Isle} from './Isle.tsx';
import {random} from 'remotion';
import {geoGraticule10, geoOrthographic, geoPath} from 'd3-geo';
import {FONT_MONO, FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import {regionPolygons, silhouette, wholePolygons} from '../geo/build.ts';
import {Icon, VOX_ICON, hasIcon} from '../icons.tsx';
import type {IconName} from '../icons.tsx';
import type {LonLat, On, SetItem, SetShot} from '../types.ts';
import {Cloud, H, NIGHT, W, Water, clamp01, mix, n1, out3, path, seg, smooth, swell, whole} from './kit.tsx';
import type {P} from './kit.tsx';

type Cue = (on: On | undefined, d: number) => number;
const COL: Record<string, string> = {mustard: PAPER.mustard, yellow: PAPER.tag, ink: '#2B2722', cream: '#EFEBE1', paper: PAPER.card, grey: '#A79F8E', zone: '#C5AB62', straw: '#EDDA9F', none: 'none'};
const DOTS: Record<string, P[]> = {};
/** `n` places spread evenly inside a region's outline. */
const dotsIn = (id: string, d: string, w: number, h: number, n: number): P[] => (DOTS[id + n] ??= (() => {
  const rings = d.split('Z').filter(Boolean).map((r) => (r.match(/-?[\d.]+,-?[\d.]+/g) ?? []).map((q) => q.split(',').map(Number) as P)), out: P[] = [];
  const inside = (x: number, y: number): boolean => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  for (let k = 0; out.length < n && k < 60000; k++) { const x = ((k * 0.754877666) % 1) * w, y = ((k * 0.569840291) % 1) * h; if (inside(x, y)) out.push([x, y]); }
  return out.map((p, i) => ({p, r: random(id + i)})).sort((a, b) => a.r - b.r).map((q) => q.p);
})());
/** Lands with a small overshoot. */
const back = (t: number): number => { const x = clamp01(t) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
const wide = (s: string, size: number, k = 0.56): number => s.length * size * k;

export const Txt: React.FC<{x: number; y: number; size: number; text: string; night: boolean; tag?: boolean; type?: boolean; max?: number; light?: boolean; mono?: boolean; op?: number}> = ({x, y, size: s0, text, night, tag, type, max = 960, light, mono, op = 1}) => {
  const k = mono ? 0.6 : type ? 0.55 : 0.54, size = Math.min(s0, max / Math.max(1, text.length * k)), w = wide(text, size, k) * (size > 100 && !mono ? 1.09 : 1) + size * 0.8;
  return (
    <g transform={`translate(${n1(x)} ${n1(y)})`} opacity={op}>
      {tag ? <path d={`M${n1(-w / 2)} ${n1(-size * 0.95)}H${n1(w / 2)}V${n1(size * 0.42)}H${n1(-w / 2)}Z`} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={4} /> : null}
      <text x={0} y={0} fontFamily={mono ? FONT_MONO : type ? FONT_TYPE : FONT_SERIF} fontWeight={size > 100 || mono ? 700 : 400} fontSize={size} textAnchor="middle" fill={tag ? PAPER.inkDeep : light || night ? PAPER.card : PAPER.inkDeep} stroke={tag ? 'none' : light || night ? '#1F1C19' : '#EFEBE1'} strokeWidth={tag ? 0 : Math.min(16, size * 0.15)} strokeLinejoin="round" paintOrder="stroke">{text}</text>
    </g>
  );
};

/** Engraved ground: long level strokes that slide with the camera. */
const Ground: React.FC<{y: number; top: (x: number) => number; fill: string; line: string; t: number; rows?: number; seed: string; x0: number; x1: number; dash?: number}> = ({y, top, fill, line, t, rows = 15, seed, x0, x1, dash = 1}) => {
  const xs: number[] = []; for (let x = x0; x <= x1 + 1; x += 45) xs.push(x);
  return (
    <g>
      <path d={path([...xs.map((x) => [x, top(x)] as P), [x1, H + 400], [x0, H + 400]], true)} fill={fill} stroke={line} strokeWidth={5} />
      <g fill="none" stroke={line} strokeWidth={2.6} strokeLinecap="round" opacity={0.42}>
        {Array.from({length: rows}, (_, i) => { const dy = 26 + i * 30 + i * i * 1.4; return <path key={i} d={path(xs.map((x) => [x, mix(top(x), y, Math.min(1, i / 5)) + dy] as P))} strokeDasharray={`${n1((60 + 160 * random(seed + i)) * dash)} ${n1(26 + 70 * random(seed + 'g' + i))}`} strokeDashoffset={n1(400 * random(seed + 'o' + i) - t * 0.35)} />; })}
      </g>
    </g>
  );
};

/** How far below its middle a hull meets the water, in the icon's 200-unit box. */
const HULL: Record<string, number> = {sailship: 52, ship: 44, boat: 36};
const Place: React.FC<{shot: SetShot; t: number; gy: number; cx: number; cy: number; z: number; x0: number; x1: number; line: string; uid: string; back?: React.ReactNode}> = ({shot, t, gy, cx, cy, z, x0, x1, line, uid, back: behind}) => {
  const night = shot.night === true, pl = shot.place, body = night ? NIGHT.body : '#E6DFCF', near = night ? '#2A2520' : pl === 'snow' ? '#F4F1E9' : pl === 'desert' ? '#E9CF8C' : pl === 'field' ? (shot.pale ? '#E3D6AE' : '#DDBA62') : '#DDD5C2';
  const hill = (a: number, b: number, s: number) => (x: number) => gy - a - b * Math.sin(x / (210 * s) + s * 3) - b * 0.5 * Math.sin(x / (97 * s) + s);
  if (pl === 'desk' || pl === 'room') {
    const g = 90, off = (t * 0.5) % g;
    return pl === 'desk' ? (
      <g>
        <rect x={x0} y={-600} width={x1 - x0} height={H + 1200} fill={night ? NIGHT.sky : '#E9E3D5'} />
        <g stroke={line} strokeWidth={2} opacity={0.16}><path d={Array.from({length: Math.ceil((x1 - x0) / g) + 1}, (_, i) => `M${n1(Math.floor(x0 / g) * g + i * g + off)} -600V${H + 600}`).join('') + Array.from({length: 40}, (_, i) => `M${n1(x0)} ${n1(-600 + i * g - off)}H${n1(x1)}`).join('')} /></g>
      </g>
    ) : (
      <g>
        <rect x={x0} y={-600} width={x1 - x0} height={gy + 600} fill={night ? '#2B2621' : '#DAD0B8'} />
        <g stroke={line} strokeWidth={3} opacity={0.2}><path d={Array.from({length: Math.ceil((x1 - x0) / 74) + 1}, (_, i) => `M${n1(Math.floor(x0 / 74) * 74 + i * 74)} -600V${gy}`).join('')} strokeDasharray="60 12" strokeDashoffset={n1(-t * 0.6)} /></g>
        <rect x={x0} y={gy - 26} width={x1 - x0} height={26} fill={night ? '#1B1815' : '#8D6D33'} stroke={line} strokeWidth={4} />
        <Ground y={gy} top={() => gy} fill={night ? '#3A2B12' : '#C59A3C'} line={line} t={0} seed={uid} x0={x0} x1={x1} dash={2.6} />
      </g>
    );
  }
  if (pl === 'water') return ( // the sea from above: rows of small engraved crests, all running
    <g><rect x={x0} y={-600} width={x1 - x0} height={H + 1200} fill={night ? NIGHT.water : '#A89F87'} />
      <g fill="none" stroke={line} strokeWidth={3} strokeLinecap="round" opacity={0.5}>{Array.from({length: 46}, (_, i) => { const y = -200 + i * 50, a = 26 + 50 * random(uid + 'wa' + i), xs = Array.from({length: Math.ceil((x1 - x0) / 30) + 1}, (_, j) => x0 + j * 30); return <path key={i} d={path(xs.map((x) => [x, y + 9 * Math.sin(x / 34 + i * 2.1 - t * 0.09)] as P))} strokeDasharray={`${n1(a)} ${n1(40 + 90 * random(uid + 'wb' + i))}`} strokeDashoffset={n1(-t * (1.2 + 1.4 * random(uid + 'wc' + i)) - i * 57)} />; })}</g></g>
  );
  if (pl === 'space') return (
    <g><rect x={x0} y={-600} width={x1 - x0} height={H + 1200} fill={NIGHT.sky} />
      {Array.from({length: 110}, (_, i) => { const b = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.05 + 0.08 * random(uid + i)) + i)); return <circle key={i} cx={n1(mix(-100, 1180, random(uid + 'x' + i)) - (t * 0.4 * random(uid + 'd' + i)) % 60)} cy={n1(H * random(uid + 'y' + i))} r={n1(1.5 + 3.2 * random(uid + 'r' + i))} fill={i % 7 ? PAPER.card : PAPER.tag} opacity={n1(b)} />; })}</g>
  );
  return (
    <g>
      <rect x={x0} y={-600} width={x1 - x0} height={H + 1200} fill={night ? NIGHT.sky : '#ECE6D8'} />
      <g fill="none" stroke={line} strokeWidth={2} opacity={night ? 0.22 : 0.2}>{Array.from({length: 26}, (_, i) => <path key={i} d={`M${n1(x0)} ${n1(-120 + i * 46)}H${n1(x1)}`} strokeDasharray={`${n1(120 + 300 * random(uid + 'q' + i))} ${n1(50 + 160 * random(uid + 'w' + i))}`} strokeDashoffset={n1(-t * (0.8 + 1.4 * random(uid + 'e' + i)) - i * 91)} />)}</g>
      {shot.sun === false || night ? null : <g transform={`translate(${n1(Math.min(800 + (cx - 540) * 0.85, cx + 516 / z - 135))} ${n1(Math.max(330, cy - 765 / z + 135))})`}><circle r={84} fill={PAPER.tag} stroke={line} strokeWidth={5} /><g stroke={line} strokeWidth={5} strokeLinecap="round">{Array.from({length: 16}, (_, i) => { const a = (i / 16) * 6.283 + t * 0.006, l = 26 + 12 * Math.sin(t * 0.12 + i * 2); return <path key={i} d={`M${n1(Math.cos(a) * 104)} ${n1(Math.sin(a) * 104)}L${n1(Math.cos(a) * (104 + l))} ${n1(Math.sin(a) * (104 + l))}`} />; })}</g></g>}
      {[0, 1, 2].map((i) => { const w = 330 + 110 * i, x = ((i * 470 + t * (0.8 + i * 0.35)) % 1700) - 420 + (cx - 540) * 0.7; return <Cloud key={i} x={x} y={260 + i * 175 + 30 * random(uid + 'c' + i)} w={w} seed={uid + i} fill={night ? '#2E2924' : '#F6F2E8'} line={night ? NIGHT.line : '#6E675B'} />; })}
      {pl === 'sea' ? null : <g>
        <path d={path([...Array.from({length: 40}, (_, i) => { const x = x0 + ((x1 - x0) * i) / 39; return [x + (cx - 540) * 0.5, (pl === 'snow' || pl === 'mountain' ? gy - 170 - 190 * Math.abs(Math.sin(i * 0.9 + 0.7)) * (0.6 + 0.4 * random(uid + 'm' + i)) : hill(120, 34, 1.6)(x))] as P; }), [x1 + 900, gy + 40], [x0 - 900, gy + 40]], true)} fill={body} stroke={line} strokeWidth={4} strokeLinejoin="round" />
      </g>}
      {pl === 'town' ? <g transform={`translate(${n1((cx - 540) * 0.35)} 0)`} stroke={line} strokeWidth={4}>{Array.from({length: 22}, (_, i) => { const x = -700 + i * 118, h = 150 + 250 * random(uid + 'h' + i), w = 100; return <g key={i}><rect x={x} y={gy - h} width={w} height={h + 20} fill={night ? '#38322B' : i % 3 ? '#D8CFBA' : '#CDB980'} />{random(uid + 'rf' + i) > 0.5 ? <path d={`M${x - 8} ${n1(gy - h)}L${x + w / 2} ${n1(gy - h - 54)}L${x + w + 8} ${n1(gy - h)}Z`} fill={night ? '#4A2F12' : '#A9812F'} /> : null}{Array.from({length: Math.floor(h / 62)}, (_, r) => [0, 1].map((c) => <rect key={r + '-' + c} x={x + 18 + c * 40} y={n1(gy - h + 22 + r * 58)} width={24} height={30} strokeWidth={2} fill={Math.sin(t * 0.03 + i * 5 + r * 3 + c * 7) > (night ? -0.3 : 0.75) ? PAPER.tag : night ? '#1F1C19' : '#8D8576'} />))}</g>; })}</g> : null}
      {behind}
      {pl === 'sea' ? <Water id={uid + 'w'} x0={x0} x1={x1} top={(x) => gy + swell(x, t, shot.rough ? 40 : 17)} bottom={H + 60} t={t} fill={night ? NIGHT.water : '#A89F87'} line={line} gap={27} /> : (
        <g>
          <Ground y={gy} top={(x) => gy + 7 * Math.sin(x / 130)} fill={near} line={line} t={0} seed={uid} x0={x0} x1={x1} />
          {pl === 'field' ? <g stroke={line} strokeWidth={4} strokeLinecap="round" fill="none">{Array.from({length: 46}, (_, i) => { const x = x0 + (x1 - x0) * random(uid + 'gx' + i), y = gy + 30 + 420 * random(uid + 'gy' + i) ** 1.4, s = 0.7 + (y - gy) / 330, w = 9 * Math.sin(t * 0.13 + x / 90); return <path key={i} d={`M${n1(x)} ${n1(y)}q${n1(w * 0.3 * s)} ${n1(-18 * s)} ${n1((w - 7) * s)} ${n1(-34 * s)}M${n1(x)} ${n1(y)}q${n1(w * 0.4 * s)} ${n1(-20 * s)} ${n1((w + 6) * s)} ${n1(-40 * s)}`} />; })}</g> : null}
        </g>
      )}
      {pl === 'snow' ? <Fall uid={uid} t={t} n={70} line={night ? PAPER.card : '#6E675B'} kind="snow" /> : null}
    </g>
  );
};

const Fall: React.FC<{uid: string; t: number; n: number; line: string; kind: string; a?: number}> = ({uid, t, n, line, kind, a = 1}) => (
  <g opacity={a} fill={kind === 'snow' ? line : 'none'} stroke={line} strokeWidth={kind === 'rain' ? 4 : 0} strokeLinecap="round">{Array.from({length: n}, (_, i) => {
    const v = 0.6 + 0.8 * random(uid + 'fv' + i), x0 = random(uid + 'fx' + i) * 1500 - 200, y0 = random(uid + 'fy' + i) * 2100;
    if (kind === 'rain') { const x = ((x0 + t * 9 * v + 200) % 1500) - 200, y = ((y0 + t * 46 * v) % 2100) - 100; return <path key={i} d={`M${n1(x)} ${n1(y)}l${n1(9 * v)} ${n1(46 * v)}`} opacity={0.6} />; }
    const x = ((x0 + t * 3 * v + 26 * Math.sin(t * 0.05 + i) + 200) % 1500) - 200, y = ((y0 + t * 6 * v) % 2100) - 100; return <circle key={i} cx={n1(x)} cy={n1(y)} r={n1(3 + 5 * random(uid + 'fr' + i))} opacity={0.75} />; })}</g>
);

/** Small standing person, for crowds: a silhouette, never a face. */
const Man: React.FC<{x: number; y: number; s: number; fill: string; line: string; sway: number}> = ({x, y, s, fill, line, sway}) => (
  <g transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(sway)}) scale(${s.toFixed(3)})`} stroke={line} strokeWidth={5} strokeLinejoin="round" fill={fill}><path d="M-26 0V-52Q-34 -92 0 -94Q34 -92 26 -52V0Z" /><circle cy={-116} r={21} /></g>
);

type Moving = {x?: number; y?: number; on?: On; end?: On; to?: [number, number]; move?: On; beats?: number; along?: [number, number][]};
/** How far an item is on its way, 0-1. */
const moveOf = (it: Moving, on: number, len: number, f: number, cue: Cue): number => (it.to || it.along ? smooth(seg(f, cue(it.move, on), it.end === undefined ? cue(it.move, on) + (it.beats ?? 30) : cue(it.end, len))) : 0);
/** The point a share k of the way along a drawn line (a river's middle). */
const alongLine = (l: [number, number][], k: number): [number, number] => { const d = l.slice(1).map((q, i) => Math.hypot(q[0] - l[i][0], q[1] - l[i][1])); let left = d.reduce((a, b) => a + b, 0) * k; for (let i = 0; i < d.length; i++) { if (left <= d[i] || i === d.length - 1) { const u = d[i] ? Math.min(1, left / d[i]) : 0; return [mix(l[i][0], l[i + 1][0], u), mix(l[i][1], l[i + 1][1], u)]; } left -= d[i]; } return l[0]; };
const spotOf = (it: Moving, k: number): [number, number] => (it.along ? alongLine(it.along, k) : [mix(it.x ?? 540, it.to?.[0] ?? it.x ?? 540, k), mix(it.y ?? 760, it.to?.[1] ?? it.y ?? 760, k)]);
const surface = (shot: SetShot, x: number, f: number): number => (shot.ground ?? 1150) + swell(x, f + 50, shot.rough ? 40 : 17);
/** Where a boat's hull meets the water at beat f, and the height of the water there: the scene draws from it and lint-motion checks with it. */
export const hullAt = (shot: SetShot, it: SetItem, i: number, f: number, len: number, cue: Cue): {x: number; y: number; water: number; half: number} | null => {
  if (it.do !== 'icon' || HULL[it.icon] === undefined) return null;
  const on = it.on === undefined ? -20 : cue(it.on, 0), off = it.off === undefined ? 1e9 : cue(it.off, 0); if (f < on || f > off) return null;
  const k = moveOf(it, on, len, f, cue), [x, y0] = spotOf(it, k), size = it.size ?? 420, d = (HULL[it.icon] * size) / 200, y = y0 + 14 * Math.sin((f + 50) * 0.11 + i), water = surface(shot, x, f);
  return {x, y: (it.along ? y0 : it.gait === 'float' && shot.place === 'sea' ? Math.max(y + d, water) : y + d), water, half: size * 0.3};
};
let LAND: ReturnType<typeof landShapes> | null = null;
export const landShapes = () => { const ids = ['ATA', 'GRL', 'USA', 'CAN', 'MEX', 'BRA', 'ARG', 'CHL', 'PER', 'COL', 'VEN', 'BOL', 'PRY', 'URY', 'ECU', 'GUY', 'SUR', 'RUS', 'CHN', 'IND', 'KAZ', 'MNG', 'IRN', 'SAU', 'TUR', 'AUS', 'IDN', 'NZL', 'JPN', 'PNG', 'PHL', 'MYS', 'VNM', 'THA', 'MMR', 'PAK', 'AFG', 'UZB', 'TKM', 'IRQ', 'SYR', 'JOR', 'ISR', 'PSE', 'LBN', 'YEM', 'OMN', 'ARE', 'NPL', 'BGD', 'KHM', 'LAO', 'KOR', 'PRK', 'TWN', 'KGZ', 'TJK', 'FRA', 'ESP', 'PRT', 'DEU', 'ITA', 'GBR', 'IRL', 'NOR', 'SWE', 'FIN', 'POL', 'UKR', 'ROU', 'BGR', 'GRC', 'HUN', 'AUT', 'CHE', 'CZE', 'SVK', 'BEL', 'NLD', 'DNK', 'BLR', 'LTU', 'LVA', 'EST', 'SRB', 'HRV', 'BIH', 'ALB', 'MKD', 'MNE', 'SVN', 'MDA', 'GEO', 'ARM', 'AZE', 'ISL', 'EGY', 'LBY', 'DZA', 'MAR', 'TUN', 'ESH', 'MRT', 'MLI', 'NER', 'TCD', 'SDN', 'SSD', 'ETH', 'ERI', 'DJI', 'SOM', 'KEN', 'UGA', 'TZA', 'RWA', 'BDI', 'COD', 'COG', 'GAB', 'CMR', 'CAF', 'NGA', 'BEN', 'TGO', 'GHA', 'BFA', 'CIV', 'LBR', 'SLE', 'GIN', 'GNB', 'SEN', 'GMB', 'AGO', 'ZMB', 'MWI', 'MOZ', 'ZWE', 'BWA', 'NAM', 'ZAF', 'LSO', 'SWZ', 'MDG', 'CUB', 'HTI', 'DOM', 'GTM', 'BLZ', 'HND', 'SLV', 'NIC', 'CRI', 'PAN', 'GUF', 'GNQ', 'LKA', 'KWT', 'QAT', 'TLS', 'BTN', 'GMB', 'JAM']; return {type: 'MultiPolygon' as const, coordinates: ids.flatMap((i) => regionPolygons(i, '50m') as unknown as LonLat[][][]).filter((p) => p[0].length > 11).map((p) => p.map((r) => r.filter((_, k) => k % 3 === 0 || k === r.length - 1)).filter((r) => r.length > 3))}; };

/** Where the camera of a place is at beat f: flies to each stop on its word, creeps between. */
export const setCam = (shot: SetShot, cue: Cue, f: number): {cx: number; cy: number; z: number} => {
  let cx = shot.cam?.[0]?.x ?? 540, cy = shot.cam?.[0]?.y ?? 800, lz = Math.log(shot.cam?.[0]?.zoom ?? 1), gain = 0.0011 * Math.max(0, f); // gain: the slow push of a held shot; a move carries it over, so size never hops
  for (const s of (shot.cam ?? []).slice(1)) { const at = cue(s.on, 0), n = s.beats ?? 22, k = smooth(seg(f, at, at + n)); if (f <= at) break; cx = mix(cx, s.x ?? 540, k); cy = mix(cy, s.y ?? 800, k); lz = mix(lz, Math.log(s.zoom ?? 1), k); gain = mix(gain, 0.0011 * (f - at), k); }
  return {cx, cy, z: Math.exp(lz) * (1 + gain)};
};

export const SetStage: React.FC<{f: number; len: number; shot: SetShot; cue: Cue; uid: string}> = ({f, len, shot, cue, uid}) => {
  const t = f + 50, night = shot.night === true || shot.place === 'space', gy = shot.ground ?? 1150, line = night ? NIGHT.line : PAPER.ink;
  // camera: flies to each stop on its word, creeps between
  const {cx, cy, z} = setCam(shot, cue, f);
  let sx = 0, sy = 0;
  for (const it of shot.items) if (it.shake) { const q = f - cue(it.shake === true ? it.on : it.shake, 0) - (it.shake === true && it.enter === 'drop' ? 8 : 0); if (q >= 0 && q < 14) { const k = (1 - q / 14) ** 2 * 24; sx += k * Math.sin(q * 2.4); sy += k * Math.cos(q * 3.1); } }
  const cam = `translate(${n1(540 - z * cx + sx)} ${n1(800 - z * cy + sy)}) scale(${z.toFixed(5)})`;
  const x0 = cx - 540 / z - 60, x1 = cx + 540 / z + 60;
  const view = (x: number, y: number, m: number): boolean => x > x0 - m && x < x1 + m && y > cy - 800 / z - m - 60 && y < cy + 1120 / z + m + 60;

  const draw = (it: SetItem, i: number): React.ReactNode => {
    const on = it.on === undefined ? -20 : cue(it.on, 0), off = it.off === undefined ? 1e9 : cue(it.off, 0);
    if (f < on || f > off + 16) return null;
    const id = `${uid}i${i}`, q = f - on, gone = smooth(seg(f, off, off + 15)), out = it.leave ?? 'fade';
    const ex = out === 'left' ? -1300 * gone : out === 'right' ? 1300 * gone : 0, ey = out === 'up' ? -1500 * gone : out === 'down' ? 1300 * gone : 0, eo = out === 'fade' || out === 'shrink' ? 1 - gone : 1, es = out === 'shrink' ? 1 - 0.9 * gone : 1;
    const wrap = (x: number, y: number, node: React.ReactNode, rot = 0, sc = 1): React.ReactNode => {
      const e = it.enter ?? 'pop', k = q >= 0 && it.on !== undefined ? q : 99;
      let dx = 0, dy = 0, s = 1, o = 1, r = 0;
      if (e === 'drop') { const u = seg(k, 0, 8); dy = -(1 - u * u) * 1300; } else if (e === 'rise') dy = (1 - back(k / 12)) * 900; else if (e === 'left') { dx = -(1 - out3(k / 14)) * 1250; r = -(1 - out3(k / 18)) * 8; } else if (e === 'right') { dx = (1 - out3(k / 14)) * 1250; r = (1 - out3(k / 18)) * 8; } else if (e === 'fade') o = smooth(k / 10); else if (e === 'grow') s = Math.max(0.01, out3(k / 16)); else if (e === 'pop') { s = Math.max(0.01, back(k / 9)); o = Math.min(1, k / 2 + 0.2); }
      const sq = e === 'drop' && k >= 8 && k < 18 ? 0.16 * Math.sin(((k - 8) / 10) * Math.PI) * (1 - (k - 8) / 10) : 0;
      return (
        <g key={i} opacity={o * eo}>
          {e === 'drop' && it.base !== undefined && k >= 7 && k < 20 ? <g fill="none" stroke={line} strokeWidth={6} strokeLinecap="round" opacity={1 - seg(k, 7, 20)}>{[-1, 1].map((d) => [0, 1, 2].map((j) => { const u = seg(k, 7, 20), R = 60 + (150 + j * 60) * out3(u); return <path key={d + ':' + j} d={`M${n1(x + d * R)} ${n1((it.base ?? y) - j * 26 * out3(u))}q${d * 20} -14 ${d * 40} 0`} />; }))}</g> : null}
          <g transform={`translate(${n1(x + dx + ex)} ${n1(y + dy + ey)}) rotate(${n1(rot + r)}) scale(${(s * sc * es * (1 + sq)).toFixed(4)} ${(s * sc * es * (1 - sq)).toFixed(4)})`}>{node}</g>
        </g>
      );
    };
    const moveK = moveOf(it, on, len, f, cue), [mx, my] = spotOf(it, moveK);
    const X = mx, Y0 = my - (it.hop ? it.hop * Math.sin(Math.PI * moveK) : 0), moving = moveK > 0 && moveK < 1, hull = hullAt(shot, it, i, f, len, cue);
    // a number, a big word or a question mark stays below the phone app's own buttons (y 235) when the camera closes in
    const tall = it.do === 'num' ? (it.size ?? 230) * 0.32 + Math.min(280, Math.max(130, (it.size ?? 230) * 0.82)) / 2 : it.do === 'text' && (it.size ?? 74) >= 90 ? (it.size ?? 74) * 0.8 : it.do === 'icon' && it.icon === 'question' ? (it.size ?? 260) / 2 : 0;
    const Y = tall ? Y0 + Math.min(180, Math.max(0, 235 - (800 + z * (Y0 - tall - cy)))) / z : Y0;

    if (it.do === 'icon') {
      let name = it.icon, flipK = 1;
      for (const s of it.swap ?? []) { const a = cue(s.on, 0); if (f >= a) name = s.icon; const u = seg(f, a - 4, a + 5); if (u > 0 && u < 1) flipK = Math.abs(Math.cos(u * Math.PI)); }
      const size = it.size ?? 420; if (!view(X, Y, size)) return null;
      const g = it.gait ?? 'idle', bob = g === 'walk' ? -Math.abs(Math.sin(t * 0.34 + i)) * size * 0.045 : g === 'float' ? 14 * Math.sin(t * 0.11 + i) : g === 'fly' ? 18 * Math.sin(t * 0.13 + i) : g === 'shiver' ? 0 : 5 * Math.sin(t * 0.1 + i * 2), rot = (it.rot ?? 0) + (g === 'walk' ? 4.5 * Math.sin(t * 0.34 + i) : g === 'float' ? 4 * Math.sin(t * 0.09 + i) : g === 'shiver' ? 2.4 * Math.sin(t * 2.1 + i) : g === 'spin' ? (it.settle !== undefined && f >= cue(it.settle, 0) ? mix(((cue(it.settle, 0) + 50) * 6) % 360, 360, smooth(seg(f, cue(it.settle, 0), cue(it.settle, 0) + 14))) : t * 6) : g === 'still' ? 0 : 1.6 * Math.sin(t * 0.08 + i));
      const xk = it.cross === undefined ? 0 : seg(f, cue(it.cross, 0), cue(it.cross, 0) + 7), r = size * 0.46, dim = it.dim === undefined ? 1 : 1 - 0.72 * smooth(seg(f, cue(it.dim, 0), cue(it.dim, 0) + 10));
      const grow = it.scaleTo === undefined ? 1 : mix(1, it.scaleTo, moveK || smooth(seg(f, cue(it.move, on), cue(it.move, on) + (it.beats ?? 30))));
      // a floating hull sits in the water and rides the wave; an item placed lower (a nearer boat, a sinking ship) stays lower
      const ride = hull && (g === 'float' || (it.do === 'icon' && it.along)) ? hull.y - (HULL[it.icon] * size) / 200 : Y + bob;
      return wrap(X, ride, (
        <g>
          {it.halo ? <circle r={n1(size * (0.62 + 0.02 * Math.sin(t * 0.2)))} fill={PAPER.tag} opacity={0.26} /> : null}
          {g === 'fly' && (moving || !it.to) ? <g stroke={line} strokeWidth={5} strokeLinecap="round" opacity={0.6}>{[0, 1, 2, 3].map((j) => { const L = 90 + 80 * random(id + j), p = (t * 13 + j * 70) % 260, d = it.flip ? 1 : -1; return <path key={j} d={`M${n1(d * (size * 0.5 + p))} ${n1((j - 1.5) * size * 0.16)}h${n1(d * L * (1 - p / 300))}`} />; })}</g> : null}
          <g opacity={dim} transform={`scale(${(flipK * grow).toFixed(3)} ${grow.toFixed(3)})`}>{hasIcon(name) ? <Icon name={name as IconName} size={size} stroke={Math.max(5, size / 48)} halo={night && !it.shadow ? '#D9D2C2' : undefined} flip={it.flip} pal={it.shadow ? {...VOX_ICON, paper: '#2B2722', accent: '#2B2722', red: '#2B2722', grey: '#2B2722'} : VOX_ICON} /> : <text fontFamily={FONT_SERIF} fontWeight={700} fontSize={size * 0.5} textAnchor="middle" y={size * 0.17} fill={night ? PAPER.card : PAPER.inkDeep}>{String(name)}</text>}</g>
          {xk > 0 ? <g strokeLinecap="round">{[[PAPER.inkDeep, 0.13], [PAPER.tag, 0.075]].map(([c, w]) => <path key={c as string} d={`M${n1(-r)} ${n1(-r)}L${n1(-r + 2 * r * clamp01(xk * 2))} ${n1(-r + 2 * r * clamp01(xk * 2))}${xk > 0.5 ? `M${n1(r)} ${n1(-r)}L${n1(r - 2 * r * (xk * 2 - 1))} ${n1(-r + 2 * r * (xk * 2 - 1))}` : ''}`} stroke={c as string} strokeWidth={size * (w as number)} fill="none" />)}</g> : null}
          {it.label ? <Txt x={0} y={size * 0.5 + 66} size={it.labelSize ?? 50} text={it.label} night={night} tag={it.tag} max={it.max ?? Math.max(300, size * 1.15)} /> : null}
        </g>
      ), rot);
    }
    if (it.do === 'crowd') {
      const [a0, b0, a1, b1] = it.box, n = it.n, aspect = (a1 - a0) / Math.max(1, b1 - b0), cols = it.cols ?? Math.max(1, Math.round(Math.sqrt(n * aspect * (it.icon ? 1 : 1.7)))), rows = Math.ceil(n / cols), cw = (a1 - a0) / cols, rh = (b1 - b0) / rows, s = Math.min(cw * (it.icon ? 0.92 : 1), rh * (it.icon ? 0.92 : 1.05));
      const fillEnd = it.end === undefined ? on + Math.min(40, 8 + n * 1.4) : cue(it.end, len), litAt = it.litOn === undefined ? 1e9 : cue(it.litOn, 0), litEnd = it.litEnd === undefined ? litAt + 18 : cue(it.litEnd, len), goAt = it.goOn === undefined ? 1e9 : cue(it.goOn, 0);
      return wrap(0, 0, Array.from({length: n}, (_, j) => {
        const r = Math.floor(j / cols), c = j % cols, inRow = r === rows - 1 ? n - cols * (rows - 1) : cols, at = it.on === undefined ? -99 : on + ((fillEnd - on) * j) / n, k = back((f - at) / 8); if (f < at) return null;
        const hot = it.lit !== undefined && j < it.lit && f >= litAt + ((litEnd - litAt) * j) / Math.max(1, it.lit), leaves = it.go !== undefined && j >= n - it.go && f >= goAt, g2 = leaves ? seg(f, goAt + 10 * random(id + 'l' + j), goAt + 26 + 10 * random(id + 'l' + j)) : 0;
        if (g2 >= 1) return null;
        const x = a0 + (cols - inRow) * cw * 0.5 + (c + 0.5) * cw + (it.icon ? 0 : (random(id + 'x' + j) - 0.5) * cw * 0.2) + (it.goTo === 'left' ? -1 : it.goTo === 'right' ? 1 : 0) * g2 * g2 * 1300, y = b0 + (r + 1) * rh - g2 * (it.goTo ? 0 : 160);
        return <g key={j} opacity={it.goTo ? 1 : 1 - g2}>{it.icon && hasIcon(it.icon) ? <g transform={`translate(${n1(x)} ${n1(y - rh / 2 + 4 * Math.sin(t * 0.12 + j * 1.7))}) scale(${Math.max(0.01, k * (hot ? 1.1 : 1)).toFixed(3)})`}><Icon name={it.icon as IconName} size={s} stroke={Math.max(2.5, s / 34)} pal={{...VOX_ICON, accent: it.lit === undefined || hot ? PAPER.tag : '#D8CFBA', paper: hot ? '#F6DE9B' : VOX_ICON.paper, red: hot ? VOX_ICON.red : '#A79F8E'}} /></g> : <Man x={x} y={y} s={(s / 142) * Math.max(0.01, k)} fill={hot ? PAPER.tag : night ? '#8D8576' : '#CFC8B8'} line={night ? '#1F1C19' : PAPER.ink} sway={2.4 * Math.sin(t * 0.13 + j * 1.3)} />}</g>;
      }));
    }
    if (it.do === 'num') { // every number that counts up is the tile counter
      const a = it.count === undefined ? on : cue(it.count, on), b = it.end === undefined ? a + (it.beats ?? 22) : cue(it.end, len), size = it.size ?? 230;
      return <g key={i} opacity={eo} transform={`translate(${n1(ex)} ${n1(ey)})`}><TileCount id={id} f={f} at={on} start={a} end={b} x={X} y={Y - size * 0.32} to={it.value} from={it.from} prefix={it.pre} suffix={it.post} plain={it.plain} height={Math.min(280, Math.max(130, size * 0.82))} max={it.max} unit={it.unit} light={it.light || night} /></g>;
    }
    if (it.do === 'text') return wrap(it.tag ? X + (() => { const z0 = Math.min(it.size ?? 74, (it.max ?? 960) / Math.max(1, it.text.length * 0.54)), sx = 540 + (X - cx) * z; return (whole(sx, (it.text.length * z0 * 0.54 * (z0 > 100 ? 1.09 : 1) + z0 * 0.8) * z, true)[0] - sx) / z; })() : X, Y + 4 * Math.sin(t * 0.09 + i), <Txt x={0} y={0} size={it.size ?? 74} text={it.text} night={night} tag={it.tag} type={it.type} max={it.max} light={it.light} />, it.rot ?? 0);
    if (it.do === 'shape') {
      const s = silhouette(it.region); if (!s) return null;
      const k = it.km ? it.km : (it.w ?? 600) / s.w, kk = it.scaleTo === undefined ? k : k * mix(1, it.scaleTo, moveK || smooth(seg(f, cue(it.move, on), cue(it.move, on) + (it.beats ?? 30)))), w = s.w * kk, h = s.h * kk;
      const hotAt = it.hot === undefined ? 1e9 : cue(it.hot, 0), hotK = seg(f, hotAt, hotAt + 16), rot = (it.rot ?? 0) + 0.9 * Math.sin(t * 0.07 + i), base = COL[it.fill ?? 'mustard'];
      return wrap(X, Y + 5 * Math.sin(t * 0.09 + i), (
        <g>
          <g transform={`scale(${kk.toFixed(5)}) translate(${n1(-s.w / 2)} ${n1(-s.h / 2)})`}>
            <defs><pattern id={id + 'p'} width={13 / kk} height={13 / kk} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d={`M0 0V${n1(13 / kk)}M0 0H${n1(13 / kk)}`} stroke={PAPER.hatch} strokeWidth={1.6 / kk} opacity={0.6} /></pattern><clipPath id={id + 'c'}><path d={s.d} /></clipPath></defs>
            <path d={s.d} transform={`translate(${n1(9 / kk)} ${n1(13 / kk)})`} fill="#1F1C19" opacity={0.28} />
            <path d={s.d} fill={base} stroke={night ? PAPER.card : PAPER.inkDeep} strokeWidth={5 / kk} strokeLinejoin="round" />
            {it.fill === undefined || it.fill === 'mustard' || it.fill === 'grey' ? <path d={s.d} fill={`url(#${id}p)`} /> : null}
            {hotK > 0 ? <g clipPath={`url(#${id}c)`}><circle cx={s.w / 2} cy={s.h / 2} r={n1(Math.hypot(s.w, s.h) * 0.55 * out3(hotK))} fill={PAPER.tag} /><path d={s.d} fill="none" stroke={PAPER.inkDeep} strokeWidth={7 / kk} /></g> : null}
            {it.dots ? (() => { const D = it.dots, a = cue(D.on, on), b = cue(D.end, len), m = Math.round(D.n * clamp01((f - a) / Math.max(1, b - a))), g = D.gatherOn === undefined ? 0 : smooth(seg(f, cue(D.gatherOn, 0), cue(D.gatherOn, 0) + 30)), pts = dotsIn(it.region, s.d, s.w, s.h, D.n); if (!m) return null; return <path d={pts.slice(0, m).map(([px, py], j) => { const w = D.towns?.[j % D.towns.length]; const x = w ? mix(px, w[0] * s.w + (random(`t${j}`) - 0.5) * s.w * 0.07, g) : px, y = w ? mix(py, w[1] * s.h + (random(`u${j}`) - 0.5) * s.h * 0.07, g) : py; return `M${n1(x)} ${n1(y)}h0.01`; }).join('')} fill="none" stroke={PAPER.inkDeep} strokeWidth={(D.r ?? 9) / kk} strokeLinecap="round" />; })() : null}
          </g>
          {it.label ? <Txt x={0} y={(it.labelIn ? 16 : h / 2 + 62)} size={it.labelSize ?? 50} text={it.label} night={night && !it.labelIn} tag={it.tag} max={Math.max(260, w)} /> : null}
        </g>
      ), rot);
    }
    if (it.do === 'tower') { // a bar as masonry: courses are laid one by one
      const b = it.end === undefined ? on + (it.beats ?? 26) : cue(it.end, len), k = out3(seg(f, on, b)), h = it.h * k, w = it.w ?? 220, rows = Math.floor(h / 34), y = it.base ?? gy + 40, x = it.x ?? 540;
      return (
        <g key={i} opacity={eo}>
          <rect x={n1(x - w / 2)} y={n1(y - h)} width={w} height={n1(h)} fill={COL[it.fill ?? 'mustard']} stroke={PAPER.inkDeep} strokeWidth={6} />
          <path d={Array.from({length: rows}, (_, r) => `M${n1(x - w / 2)} ${n1(y - (r + 1) * 34)}h${w}` + Array.from({length: Math.ceil(w / 66)}, (_, c) => { const bx = x - w / 2 + c * 66 + (r % 2 ? 33 : 0); return bx > x - w / 2 && bx < x + w / 2 ? `M${n1(bx)} ${n1(y - r * 34)}v-34` : ''; }).join('')).join('')} stroke={it.fill === 'ink' ? PAPER.card : PAPER.inkDeep} strokeWidth={3} opacity={0.5} fill="none" />
          {k < 1 ? <g stroke={line} strokeWidth={5}><path d={`M${n1(x - w / 2 - 14)} ${n1(y - h - 6)}h${w + 28}`} /></g> : null}
          {it.text ? <Txt x={x} y={y - h - 34} size={it.size ?? 84} text={it.text} night={night} max={Math.max(w + 90, 260)} op={smooth(seg(f, on + 5, on + 14))} /> : null}
          {it.label ? <Txt x={x} y={y + 74} size={it.labelSize ?? 52} text={it.label} night={night} max={w + 110} /> : null}
        </g>
      );
    }
    if (it.do === 'page') {
      const w = it.w ?? 700, ls = it.lines ?? [], h = it.h ?? 250 + ls.length * 84 + (it.icon ? 210 : 0), sa = it.stampOn === undefined ? 1e9 : cue(it.stampOn, 0), sk = seg(f, sa, sa + 6), sw = 1.3 * Math.sin(t * 0.07 + i);
      const jolt = f > sa + 5 && f < sa + 15 ? 9 * Math.sin((f - sa) * 2) * (1 - (f - sa - 5) / 10) : 0, tear = it.tear === undefined ? 0 : smooth(seg(f, cue(it.tear, 0), cue(it.tear, 0) + 16));
      const sheet = (side: number) => (
        <g key={side} transform={tear ? `translate(${n1(side * tear * 330)} ${n1(tear * tear * 500)}) rotate(${n1(side * tear * 24)})` : undefined} clipPath={it.tear === undefined ? undefined : `url(#${id}t${side})`}>
          <rect x={-w / 2 + 14} y={-h / 2 + 20} width={w} height={h} fill="#1F1C19" opacity={0.3} />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="#FBF9F3" stroke={PAPER.inkDeep} strokeWidth={6} />
          <path d={`M${n1(-w / 2 + 22)} ${n1(-h / 2 + 22)}h${w - 44}v${h - 44}h${44 - w}Z`} fill="none" stroke={PAPER.mustard} strokeWidth={4} />
          <Txt x={0} y={-h / 2 + 118} size={it.size ?? 82} text={it.title} night={false} max={w - 90} />
          <path d={`M${n1(-w / 2 + 60)} ${n1(-h / 2 + 150)}h${n1((w - 120) * out3((q - 8) / 14))}`} stroke={PAPER.tag} strokeWidth={12} />
          {ls.map((l, j) => { const at = it.lineOn?.[j] === undefined ? on + 9 + j * 6 : cue(it.lineOn[j], 0), n = Math.round(seg(f, at, at + 12) * l.length); return n ? <Txt key={j} x={0} y={-h / 2 + 238 + j * 84} size={54} text={l.slice(0, n)} night={false} type max={w - 90} /> : null; })}
          {it.icon && hasIcon(it.icon) ? <g transform={`translate(0 ${n1(h / 2 - 140)})`}><Icon name={it.icon as IconName} size={210} /></g> : null}
        </g>
      );
      return wrap(X + jolt, Y + 6 * Math.sin(t * 0.08 + i), (
        <g>
          {it.tear === undefined ? null : <defs>{[-1, 1].map((side) => <clipPath key={side} id={`${id}t${side}`}><path d={path([[side * 700, -900], ...Array.from({length: 15}, (_, j) => [(j % 2 ? 24 : -20) + 8 * Math.sin(j * 5), -h / 2 - 30 + ((h + 90) * j) / 14] as P), [side * 700, 900]], true)} /></clipPath>)}</defs>}
          {it.tear === undefined ? sheet(0) : [sheet(-1), sheet(1)]}
          {it.stamp && sk > 0 && tear < 0.05 ? <g transform={`translate(${n1(w * 0.12)} ${n1(h * 0.24)}) rotate(-9) scale(${n1(2.4 - 1.4 * sk)})`} opacity={sk}>{(() => { const ss = Math.min(100, (w * 0.86) / (it.stamp.length * 0.62)), ww = it.stamp.length * ss * 0.62 + 60; return <g><rect x={-ww / 2} y={-ss * 0.86} width={ww} height={ss * 1.36} fill={PAPER.tag} fillOpacity={0.9} stroke={PAPER.inkDeep} strokeWidth={9} /><text textAnchor="middle" y={ss * 0.18} fontFamily={FONT_MONO} fontWeight={700} fontSize={ss} fill={PAPER.inkDeep}>{it.stamp}</text></g>; })()}</g> : null}
        </g>
      ), (it.rot ?? -1.5) + sw);
    }
    if (it.do === 'calendar') {
      const w = it.w ?? 560, h = w * 1.06, lv = it.leaves, at = lv.map((l, j) => (j === 0 ? on : cue(l.on, on + j * 14))), cur = at.reduce((k, a, j) => (f >= a ? j : k), 0);
      const leaf = (j: number, extra?: {tf: string; op: number}) => (
        <g key={j} transform={extra?.tf} opacity={extra?.op}>
          {night ? <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke="#D9D2C2" strokeWidth={17} strokeLinejoin="round" /> : null}
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={lv[j].hot ? PAPER.tag : '#FBF9F3'} stroke={PAPER.inkDeep} strokeWidth={7} />
          <rect x={-w / 2} y={-h / 2} width={w} height={h * 0.24} fill={PAPER.inkDeep} />
          <Txt x={0} y={-h / 2 + h * 0.195} size={Math.min(w * 0.11, (w * 0.84) / (lv[j].top.length * 0.62))} text={lv[j].top} night mono max={w - 50} />
          <Txt x={0} y={h * (lv[j].sub ? 0.2 : 0.27)} size={Math.min(w * 0.42, (w * 0.84) / (lv[j].big.length * (/[A-Z]/.test(lv[j].big) ? 0.84 : 0.7)))} text={lv[j].big} night={false} max={w - 60} />
          {lv[j].sub ? <Txt x={0} y={h * 0.42} size={w * 0.115} text={lv[j].sub!} night={false} type max={w - 50} /> : null}
        </g>
      );
      const u = seg(f, at[cur], at[cur] + 13);
      return wrap(X, Y + 5 * Math.sin(t * 0.09 + i), <g><rect x={-w / 2 + 16} y={-h / 2 + 22} width={w} height={h} fill="#1F1C19" opacity={0.3} />{leaf(cur)}{cur > 0 && u < 1 ? leaf(cur - 1, {tf: `translate(${n1(-560 * u * u)} ${n1(-160 * Math.sin(u * 2.4) + 900 * u * u * u)}) rotate(${n1(-58 * u)})`, op: 1 - u * u * u}) : null}<g stroke={PAPER.inkDeep} strokeWidth={10} fill={PAPER.card}>{[-0.28, 0.28].map((k) => <rect key={k} x={w * k - 11} y={-h / 2 - w * 0.075} width={22} height={w * 0.13} rx={11} />)}</g></g>, 1.2 * Math.sin(t * 0.07));
    }
    if (it.do === 'tape') { // the years run under a fixed needle
      const m = it.marks, at = m.map((k, j) => cue(k.on, j * 22)); let v = it.from ?? m[0].at - 20;
      m.forEach((k, j) => { v = mix(v, k.at, smooth(seg(f, at[j] - 12, at[j] + 7))); }); v += 0.0022 * (it.span ?? 60) * Math.sin(t * 0.07);
      const span = it.span ?? 60, per = 1080 / span, y = Y, step = span > 400 ? 100 : span > 150 ? 50 : span > 75 ? 20 : span > 40 ? 10 : span > 14 ? 5 : 1, cur = at.reduce((k, a, j) => (f >= a - 3 ? j : k), -1);
      const a0 = Math.floor((v - span) / step) * step;
      return (
        <g key={i} opacity={eo} transform={`translate(${n1((1 - out3(q / 12)) * (it.on === undefined ? 0 : 1100))} 0)`}>
          <rect x={-60} y={y - 95} width={1200} height={190} fill="#F6F2E8" stroke={PAPER.inkDeep} strokeWidth={6} />
          <g stroke={PAPER.inkDeep}>{Array.from({length: Math.ceil((span * 2) / step) * 5}, (_, j) => { const yr = a0 + (j * step) / 5, x = 540 + (yr - v) * per; if (x < -40 || x > 1120) return null; const big = j % 5 === 0; return <g key={j}><path d={`M${n1(x)} ${y - 95}v${big ? 54 : 26}M${n1(x)} ${y + 95}v${big ? -22 : -12}`} strokeWidth={big ? 6 : 3} />{big ? <text x={n1(x)} y={y + 48} textAnchor="middle" fontFamily={FONT_SERIF} fontSize={54} fill={PAPER.inkDeep} stroke="none">{Math.round(yr)}</text> : null}</g>; })}</g>
          {m.map((k, j) => { const x = 540 + (k.at - v) * per; return x > -200 && x < 1280 && f >= at[j] - 14 ? <circle key={j} cx={n1(x)} cy={y - 95} r={18} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={6} /> : null; })}
          <path d={`M540 ${y - 70}L506 ${y - 142}H574Z`} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={6} strokeLinejoin="round" />
          {cur >= 0 ? <g transform={`translate(540 ${y - 205}) scale(${Math.max(0.01, back((f - at[cur] + 3) / 9)).toFixed(3)})`}><Txt x={0} y={0} size={it.size ?? 190} text={m[cur].label ?? String(m[cur].at)} night={night} />{m[cur].text ? <Txt x={0} y={-(it.size ?? 190) * 0.98} size={62} text={m[cur].text!} night={night} type /> : null}</g> : null}
        </g>
      );
    }
    if (it.do === 'globe') {
      const r = it.r ?? 430; let lon = it.turn[0].lon, lat = it.turn[0].lat ?? 15, k = it.turn[0].zoom ?? 1;
      it.turn.slice(1).forEach((s) => { const a = cue(s.on, 0), u = smooth(seg(f, a, a + (s.beats ?? 34))); let d = s.lon - lon; while (d > 180) d -= 360; while (d < -180) d += 360; if (s.spin) d += 360 * s.spin; lon += d * u; lat = mix(lat, s.lat ?? 15, u); k = mix(k, s.zoom ?? 1, u); });
      lon += (it.drift ?? 0.14) * f;
      const R = r * k, pr = geoOrthographic().rotate([-lon, -lat]).scale(R).translate([0, 0]).clipAngle(90).precision(0.6), gp = geoPath(pr); if (R > r * 1.6) pr.clipExtent([[-1500, -2100], [1500, 2300]]);
      LAND ??= landShapes();
      return wrap(X, Y, (
        <g>
          <circle r={n1(Math.min(R, 3600))} fill={night ? '#38322B' : '#A89F87'} stroke={night ? PAPER.card : PAPER.inkDeep} strokeWidth={8} />
          <path d={gp(geoGraticule10()) ?? ''} fill="none" stroke={line} strokeWidth={2} opacity={0.35} />
          <path d={gp(LAND as never) ?? ''} fill="#EFEBE1" stroke={PAPER.ink} strokeWidth={2.6} strokeLinejoin="round" />
          {(it.lit ?? []).map((l, j) => { const a = l.on === undefined ? -9 : cue(l.on, 0); return f < a ? null : <path key={j} opacity={smooth(seg(f, a, a + 9))} d={gp({type: 'MultiPolygon', coordinates: ([] as string[]).concat(l.region).flatMap((x) => wholePolygons(x, '50m'))} as never) ?? ''} fill={COL[l.color ?? 'yellow']} stroke={PAPER.inkDeep} strokeWidth={4} strokeLinejoin="round" />; })}
          {(it.lines ?? []).map((l, j) => { const a = cue(l.on, 0), u = smooth(seg(f, a, a + (l.beats ?? 26))); if (u <= 0) return null; const n = Math.max(2, Math.ceil(u * 48)), pts = l.pts, P2 = Array.from({length: n}, (_, q2) => { const s = ((q2 / 47) * (pts.length - 1)), e = Math.min(pts.length - 2, Math.floor(s)), w = s - e; return [mix(pts[e][0], pts[e + 1][0], w), mix(pts[e][1], pts[e + 1][1], w)]; }); const tip = pr(P2[n - 1] as [number, number]); return <g key={j}><path d={gp({type: 'LineString', coordinates: P2} as never) ?? ''} fill="none" stroke={PAPER.inkDeep} strokeWidth={13} strokeLinecap="round" /><path d={gp({type: 'LineString', coordinates: P2} as never) ?? ''} fill="none" stroke={PAPER.tag} strokeWidth={6} strokeLinecap="round" />{l.icon && tip && hasIcon(l.icon) ? <g transform={`translate(${n1(tip[0])} ${n1(tip[1] - 20)})`}><Icon name={l.icon as IconName} size={130} flip={l.flip} /></g> : null}</g>; })}
          {(it.marks ?? []).map((l, j) => { const a = cue(l.on, 0), p = pr(l.at), seen = gp({type: 'Point', coordinates: l.at} as never); if (f < a || !p || !seen) return null; const u = back((f - a) / 9), pu = ((f - a) % 32) / 32; return <g key={j} transform={`translate(${n1(p[0])} ${n1(p[1])})`}><circle r={n1(14 + 60 * pu)} fill="none" stroke={PAPER.inkDeep} strokeWidth={6} opacity={1 - pu} /><circle r={n1(17 * u)} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={6} />{l.label ? <Txt x={0} y={-52} size={54} text={l.label} night={false} tag /> : null}</g>; })}
        </g>
      ));
    }
    if (it.do === 'clock') {
      const r = it.r ?? 300, a = it.move === undefined ? on : cue(it.move, 0), b = it.end === undefined ? a + (it.beats ?? 40) : cue(it.end, len), h = mix(it.from, it.hour, smooth(seg(f, a, b))), run = 0.004 * Math.sin(t * 0.5);
      const sw = it.sweep === undefined ? 0 : smooth(seg(f, a, b)) * it.sweep, lap = sw > 1.001 ? sw - 1 : sw, ea = lap * Math.PI * 2; // a second lap runs in ink over the first
      return wrap(X, Y + 4 * Math.sin(t * 0.08), <g><circle cx={12} cy={18} r={r} fill="#1F1C19" opacity={0.3} /><circle r={r} fill="#FBF9F3" stroke={PAPER.inkDeep} strokeWidth={16} />{sw > 0.998 ? <circle r={r * 0.92} fill={PAPER.tag} /> : null}{lap > 0.002 && lap < 0.998 ? <path d={`M0 0V${-r * 0.92}A${r * 0.92} ${r * 0.92} 0 ${lap > 0.5 ? 1 : 0} 1 ${n1(Math.sin(ea) * r * 0.92)} ${n1(-Math.cos(ea) * r * 0.92)}Z`} fill={sw > 1.001 ? '#A9812F' : PAPER.tag} /> : null}<g stroke={PAPER.inkDeep} strokeLinecap="round">{Array.from({length: 12}, (_, j) => <path key={j} transform={`rotate(${j * 30})`} d={`M0 ${-r * 0.9}V${-r * (j % 3 ? 0.82 : 0.74)}`} strokeWidth={j % 3 ? 8 : 15} />)}{it.sweep === undefined ? <path d={`M0 0V${-r * 0.5}`} transform={`rotate(${n1((h % 12) * 30)})`} strokeWidth={22} /> : null}<path d={`M0 ${r * 0.1}V${-r * 0.78}`} transform={`rotate(${n1((it.sweep === undefined ? (h % 1) * 360 : sw * 360) + run * 360)})`} strokeWidth={12} /></g><circle r={18} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={7} /></g>);
    }
    if (it.do === 'isle') { const c = (w: On | undefined): number | undefined => (w === undefined ? undefined : cue(w, 0)); return wrap(X, Y, <g transform={`scale(${it.k ?? 0.6})`}><Isle id="isle" t={t} f={f} night={night} dark={c(it.darkOn)} light={c(it.lightOn)} startDark={it.startDark} crack={c(it.crackOn)} crackDone={it.cracked} lava={it.lava} village={it.village} /></g>); }
    if (it.do === 'city') { // streets and blocks from above; the angle between the streets can turn
      const tk = it.turnOn === undefined ? 0 : smooth(seg(f, cue(it.turnOn, 0), cue(it.turnOn, 0) + 26)), A = (mix(it.angle, it.toAngle ?? it.angle, tk) * Math.PI) / 180, L = 330, u: P = [L * Math.cos(A), L * Math.sin(A)], v: P = [L * Math.cos(A), -L * Math.sin(A)], q0 = 0.13;
      const at = (a: number, b: number): P => [X + a * u[0] + b * v[0], Y + a * u[1] + b * v[1]], blocks: React.ReactNode[] = [], mk = it.marks === undefined ? 0 : out3(seg(f, cue(it.marks, 0), cue(it.marks, 0) + 10));
      for (let a = -6; a < 6; a++) for (let b = -6; b < 6; b++) {
        const c = at(a + 0.5, b + 0.5); if (c[0] < -420 || c[0] > W + 420 || c[1] < -420 || c[1] > H + 420) continue;
        const key = `${a}:${b}`, r = random('cb' + key), box = (i: number, j: number, m: number, n: number): string => path([at(a + i, b + j), at(a + m, b + j), at(a + m, b + n), at(a + i, b + n)], true);
        blocks.push(<g key={key} stroke={PAPER.ink} strokeLinejoin="round"><path d={box(q0, q0, 1 - q0, 1 - q0)} fill={r < 0.16 ? '#C9BC8F' : PAPER.land} strokeWidth={5} />{r < 0.16 ? [0.35, 0.65].map((i) => <circle key={i} cx={at(a + i, b + 0.5)[0]} cy={at(a + i, b + 0.5)[1]} r={26} fill="#A79F6A" strokeWidth={4} />) : [[0.18, 0.18, 0.46, 0.46], [0.54, 0.18, 0.82, 0.46], [0.18, 0.54, 0.46, 0.82], [0.54, 0.54, 0.82, 0.82]].map((z, j) => (random('ch' + key + j) < 0.8 ? <g key={j}><path d={box(z[0], z[1], z[2], z[3])} fill={random('cc' + key + j) < 0.45 ? PAPER.mustard : '#EDDA9F'} strokeWidth={4} /><path d={path([at(a + z[0], b + (z[1] + z[3]) / 2), at(a + z[2], b + (z[1] + z[3]) / 2)])} strokeWidth={3} fill="none" /></g> : null))}</g>);
      }
      const o = at(0, 0), road = (d: P): string => path([[o[0] - d[0] * 7, o[1] - d[1] * 7], [o[0] + d[0] * 7, o[1] + d[1] * 7]]), m = 0.3;
      return <g key={i} opacity={eo}><rect x={-600} y={-600} width={2300} height={3200} fill="#A79F8E" />{blocks}{[u, v].map((d, j) => <path key={j} d={road(d)} stroke={PAPER.card} strokeWidth={6} strokeDasharray="30 22" strokeDashoffset={n1(-t * 1.4)} fill="none" />)}{mk > 0 ? <path d={path([at(m, 0), at(m, -m), at(0, -m)])} fill="none" stroke={PAPER.inkDeep} strokeWidth={20 * mk} strokeLinejoin="round" /> : null}{mk > 0 ? <path d={path([at(m, 0), at(m, -m), at(0, -m)])} fill="none" stroke={PAPER.tag} strokeWidth={9 * mk} strokeLinejoin="round" /> : null}</g>;
    }
    if (it.do === 'path') { // any drawing: a stroke that writes itself, or a filled shape that settles in
      const k = it.end === undefined ? out3(q / (it.beats ?? 18)) : smooth(seg(f, on, cue(it.end, len))), kk = it.k ?? 1;
      const st = it.stroke === 'none' ? 'none' : it.stroke ? COL[it.stroke] ?? it.stroke : line, w = it.width ?? 8;
      if (it.fill && it.fill !== 'none') return wrap(X, Y, <g transform={`scale(${kk})`}><path d={it.d} fill={COL[it.fill] ?? it.fill} stroke={st} strokeWidth={w} strokeLinejoin="round" /></g>, it.rot ?? 0);
      const L = it.len ?? 2400;
      return <g key={i} opacity={eo} transform={`translate(${n1(X)} ${n1(Y)}) rotate(${it.rot ?? 0}) scale(${kk})`}><path d={it.d} fill="none" stroke={st} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={k >= 1 && it.dash ? '30 20' : `${n1(L * k)} ${L * 2}`} strokeDashoffset={k >= 1 && it.dash ? n1(-t * 1.6) : 0} /></g>;
    }
    if (it.do === 'arrow') {
      const [a, b] = [it.a, it.b], k = out3(q / (it.beats ?? 12)), an = Math.atan2(b[1] - a[1], b[0] - a[0]), p: P = [mix(a[0], b[0], k), mix(a[1], b[1], k)], push = 10 * Math.sin(t * 0.25), s = it.size ?? 60, tip: P = [p[0] + Math.cos(an) * push, p[1] + Math.sin(an) * push];
      const head = [[tip[0] + Math.cos(an) * s * 0.6, tip[1] + Math.sin(an) * s * 0.6], [tip[0] - Math.cos(an - 0.62) * s, tip[1] - Math.sin(an - 0.62) * s], [tip[0] - Math.cos(an + 0.62) * s, tip[1] - Math.sin(an + 0.62) * s]] as P[];
      return <g key={i} opacity={eo} strokeLinecap="round" strokeLinejoin="round"><path d={path([a, [tip[0] - Math.cos(an) * s * 0.4, tip[1] - Math.sin(an) * s * 0.4]])} stroke={PAPER.inkDeep} strokeWidth={s * 0.52} />{it.both ? <path d={path([[a[0] - Math.cos(an) * s * 0.6, a[1] - Math.sin(an) * s * 0.6], [a[0] + Math.cos(an - 0.62) * s, a[1] + Math.sin(an - 0.62) * s], [a[0] + Math.cos(an + 0.62) * s, a[1] + Math.sin(an + 0.62) * s]], true)} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={10} /> : null}<path d={path([a, [tip[0] - Math.cos(an) * s * 0.4, tip[1] - Math.sin(an) * s * 0.4]])} stroke={PAPER.tag} strokeWidth={s * 0.26} /><path d={path(head, true)} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={10} /></g>;
    }
    if (it.do === 'fx') {
      const a = smooth(q / 10) * eo;
      if (it.kind === 'rain' || it.kind === 'snow') return <Fall key={i} uid={id} t={t} n={it.n ?? 90} line={line} kind={it.kind} a={a} />;
      if (it.kind === 'dark') return <rect key={i} x={x0 - 200} y={-900} width={x1 - x0 + 400} height={H + 1800} fill={NIGHT.sky} opacity={a * (it.a ?? 0.7)} />;
      if (it.kind === 'birds') return <g key={i} fill="none" stroke={line} strokeWidth={6} strokeLinecap="round" opacity={a}>{Array.from({length: it.n ?? 7}, (_, j) => { const x = ((random(id + j) * 1300 + t * (4 + 3 * random(id + 'v' + j))) % 1400) - 160, y = (it.y ?? 420) + 260 * random(id + 'y' + j) + 14 * Math.sin(t * 0.1 + j), w = 10 + 12 * Math.sin(t * 0.55 + j * 2); return <path key={j} d={`M${n1(x - 30)} ${n1(y - w)}Q${n1(x - 12)} ${n1(y - 8)} ${n1(x)} ${n1(y)}Q${n1(x + 12)} ${n1(y - 8)} ${n1(x + 30)} ${n1(y - w)}`} />; })}</g>;
      if (it.kind === 'burst') { const u = seg(q, 0, 16); return u >= 1 ? null : <g key={i} stroke={PAPER.tag} strokeLinecap="round" opacity={1 - u * u}>{Array.from({length: 18}, (_, j) => { const an = (j / 18) * 6.283, r0 = 60 + (it.size ?? 420) * out3(u) * (0.7 + 0.5 * random(id + j)), l = 90 * (1 - u); return <path key={j} d={`M${n1(X + Math.cos(an) * r0)} ${n1(Y + Math.sin(an) * r0)}L${n1(X + Math.cos(an) * (r0 + l))} ${n1(Y + Math.sin(an) * (r0 + l))}`} strokeWidth={13} />; })}</g>; }
      if (it.kind === 'smoke' || it.kind === 'fire') return <g key={i} opacity={a}>{Array.from({length: it.n ?? 12}, (_, j) => { const T = 46, u = ((t + (j * T) / (it.n ?? 12)) % T) / T, s = (it.size ?? 90) * (it.kind === 'fire' ? 1 - u * 0.8 : 0.5 + u * 1.2); return <circle key={j} cx={n1(X + 50 * u * Math.sin(j * 2.2 + t * 0.08) + (it.kind === 'smoke' ? 130 * u : 0))} cy={n1(Y - u * (it.kind === 'fire' ? 260 : 460))} r={n1(s)} fill={it.kind === 'fire' ? (j % 2 ? PAPER.tag : '#C98B1D') : '#A79F8E'} stroke={PAPER.inkDeep} strokeWidth={4} opacity={(1 - u) * 0.85} />; })}</g>;
      if (it.kind === 'coins') return <g key={i} opacity={a}>{Array.from({length: it.n ?? 24}, (_, j) => { const u = (((t - 50) * (1.3 + random(id + 'v' + j)) + random(id + j) * 90) % 90) / 90, x = X + ((it.size ?? 520) * (random(id + 'x' + j) - 0.5)); return <ellipse key={j} cx={n1(x)} cy={n1(Y - 900 + 1000 * u * u + 0)} rx={n1(34 * Math.abs(Math.cos(t * 0.3 + j)) + 4)} ry={34} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={5} opacity={u > 0.94 ? 0 : 1} />; })}</g>;
    }
    return null;
  };
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
      <g transform={cam}>
        <Place shot={shot} t={t} gy={gy} cx={cx} cy={cy} z={z} x0={x0} x1={x1} line={line} uid={uid} back={shot.items.map((it, i) => (it.behind ? draw(it, i) : null))} />
        {shot.items.map((it, i) => (it.glass || it.behind ? null : draw(it, i)))}
      </g>
      {shot.items.map((it, i) => (it.glass ? draw(it, i) : null))}
    </svg>
  );
};
