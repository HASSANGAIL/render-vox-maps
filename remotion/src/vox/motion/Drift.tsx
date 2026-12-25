// Shot "drift": North America, South America and Africa on the globe's own geometry. 0 = where they are today,
// 1 = joined to Africa (total-fit rotations of Bullard, Everett and Smith, 1965: North America 67.6 N 14.0 W 74.8 degrees,
// South America 44.0 N 30.6 W 57.0 degrees). Africa stays still, so the ocean opens or closes at its true place.
import React from 'react';
import {random} from 'remotion';
import {geoAzimuthalEqualArea, geoPath} from 'd3-geo';
import {regionPolygons} from '../geo/build.ts';
import {PAPER} from '../theme.ts';
import type {DriftShot, LonLat, On} from '../types.ts';
import {Txt} from './Set.tsx';
import {H, W, mix, n1, out3, path, seg, smooth, whole} from './kit.tsx';
import type {P} from './kit.tsx';

type Cue = (on: On | undefined, dflt: number) => number;
const R = Math.PI / 180;
const FIT = {na: {pole: [-14.0, 67.6] as LonLat, deg: 74.8}, sa: {pole: [-30.6, 44.0] as LonLat, deg: 57.0}};
const PLATES = {
  na: ['USA', 'CAN', 'MEX'], sa: ['BRA', 'ARG', 'CHL', 'PER', 'COL', 'VEN', 'BOL', 'PRY', 'URY', 'ECU', 'GUY', 'SUR', 'GUF'],
  af: ['EGY', 'LBY', 'DZA', 'MAR', 'TUN', 'ESH', 'MRT', 'MLI', 'NER', 'TCD', 'SDN', 'SSD', 'ETH', 'ERI', 'DJI', 'SOM', 'KEN', 'UGA', 'TZA', 'RWA', 'BDI', 'COD', 'COG', 'GAB', 'CMR', 'CAF', 'NGA', 'BEN', 'TGO', 'GHA', 'BFA', 'CIV', 'LBR', 'SLE', 'GIN', 'GNB', 'SEN', 'GMB', 'AGO', 'ZMB', 'MWI', 'MOZ', 'ZWE', 'BWA', 'NAM', 'ZAF', 'LSO', 'SWZ', 'GNQ'],
} as const;
type Key = keyof typeof PLATES;
const V = ([lo, la]: LonLat): [number, number, number] => [Math.cos(la * R) * Math.cos(lo * R), Math.cos(la * R) * Math.sin(lo * R), Math.sin(la * R)];
const cacheRings: Partial<Record<Key, [number, number, number][][]>> = {};
const cacheOne: Record<string, [number, number, number][][]> = {};
const one = (id: string, k: Key): [number, number, number][][] => (cacheOne[id] ??= cut([id], k));
const rings = (k: Key): [number, number, number][][] => (cacheRings[k] ??= cut(PLATES[k], k));
const cut = (ids: readonly string[], k: Key): [number, number, number][][] => ids.flatMap((id) => {
  const ps = regionPolygons(id, '50m').map((p) => p[0] as unknown as LonLat[]).filter((r) => { const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]); return (Math.max(...xs) - Math.min(...xs)) + (Math.max(...ys) - Math.min(...ys)) > 2.2 && Math.max(...xs) < 60 && (k !== 'na' || Math.max(...xs) < -50) && !(k === 'na' && Math.max(...ys) < 24 && Math.min(...xs) < -150); });
  return ps.map((r) => r.filter((_, i) => i % (r.length > 200 ? 3 : 1) === 0 || i === r.length - 1).map(V));
});
const turn = (v: [number, number, number], pole: LonLat, a: number): LonLat => { const [x, y, z] = V(pole), c = Math.cos(a * R), s = Math.sin(a * R), d = (x * v[0] + y * v[1] + z * v[2]) * (1 - c); const X = v[0] * c + (y * v[2] - z * v[1]) * s + x * d, Y = v[1] * c + (z * v[0] - x * v[2]) * s + y * d, Z = v[2] * c + (x * v[1] - y * v[0]) * s + z * d; return [Math.atan2(Y, X) / R, Math.asin(Math.max(-1, Math.min(1, Z))) / R]; };
const drop: {q: LonLat; k: Key}[] = []; // pen strokes that belong to the land and travel with it
for (const [k, a, b, n] of [['na', [-124, 50], [-104, 30], 34], ['na', [-86, 34], [-74, 43], 14], ['sa', [-78, 2], [-70, -20], 24], ['sa', [-70, -20], [-72, -48], 26], ['af', [-7, 32], [8, 35], 14], ['af', [36, 12], [36, -8], 16], ['af', [22, -32], [30, -28], 9], ['af', [5, 23], [18, 21], 9]] as [Key, LonLat, LonLat, number][]) for (let i = 0; i < n; i++) drop.push({k, q: [mix(a[0], b[0], i / n) + 3 * (random(`dx${k}${i}${n}`) - 0.5), mix(a[1], b[1], i / n) + 2 * (random(`dy${k}${i}${n}`) - 0.5)]});

export const Drift: React.FC<{f: number; len: number; shot: DriftShot; cue: Cue; uid: string}> = ({f, shot, cue, uid}) => {
  const t = f + 30, ink = PAPER.inkDeep;
  const run = (from: number, st?: {on?: On; to: number; beats?: number}[]): number => { let k = from; for (const s of st ?? []) { const a = cue(s.on, 0); k = mix(k, s.to, smooth(seg(f, a, a + (s.beats ?? 40)))); } return k; };
  const K: Record<Key, number> = {na: run(shot.na ?? 0, shot.naTo), sa: run(shot.sa ?? 0, shot.saTo), af: 0};
  const sh: P = [run(shot.push?.[0] ?? 0, shot.pushTo?.map((p) => ({...p, to: p.to[0]}))), run(shot.push?.[1] ?? 0, shot.pushTo?.map((p) => ({...p, to: p.to[1]})))];
  const strain = shot.strainOn === undefined ? 0 : seg(f, cue(shot.strainOn, 0), cue(shot.strainOn, 0) + 6) * 5 * Math.sin(t * 1.1);
  const c0 = shot.cam[0]; let lo = c0.look[0], la = c0.look[1], lz = Math.log(c0.zoom) + 0.0009 * f;
  for (const s of shot.cam.slice(1)) { const a = cue(s.on, 0), e = smooth(seg(f, a, a + (s.beats ?? 34))); if (f <= a) break; lo = mix(lo, s.look[0], e); la = mix(la, s.look[1], e); lz = mix(lz, Math.log(s.zoom) + 0.0009 * (f - a), e); }
  const pj = geoAzimuthalEqualArea().rotate([-lo, -la]).scale(520 * Math.exp(lz)).translate([540, 800]).precision(0.6).clipExtent([[-60, -60], [W + 60, H + 60]]), gp = geoPath(pj).digits(1);
  const place = (k: Key, v: [number, number, number]): LonLat => (k === 'af' ? turn(v, [0, 90], 0) : turn(v, FIT[k].pole, FIT[k].deg * K[k]));
  const off = (k: Key): string => (k === 'sa' ? `translate(${n1(sh[0] + strain)} ${n1(sh[1])})` : 'translate(0 0)');
  const shape = (k: Key): React.ReactNode => {
    const d = gp({type: 'MultiPolygon', coordinates: rings(k).map((r) => [r.map((v) => place(k, v))])} as never) ?? ''; if (!d) return null;
    const lit = (shot.lit ?? []).filter((l) => l.plate === k).map((l) => ({d: l.region ? gp({type: 'MultiPolygon', coordinates: one(l.region, k).map((r) => [r.map((v) => place(k, v))])} as never) ?? '' : d, own: l.region !== undefined, o: smooth(seg(f, l.on === undefined ? -99 : cue(l.on, 0), (l.on === undefined ? -99 : cue(l.on, 0)) + 10)) * (l.off === undefined ? 1 : 1 - smooth(seg(f, cue(l.off, 0), cue(l.off, 0) + 10))), c: l.color === 'yellow' ? PAPER.tag : l.color === 'straw' ? '#EDDA9F' : PAPER.mustard}));
    const s = Math.exp(lz) * 15, hills = drop.filter((q) => q.k === k).map((q) => { const p = pj(place(k, V(q.q))); return p && p[0] > -30 && p[0] < W + 30 && p[1] > -30 && p[1] < H + 30 ? `M${n1(p[0] - s)} ${n1(p[1] + s * 0.6)}L${n1(p[0])} ${n1(p[1] - s * 0.7)}L${n1(p[0] + s)} ${n1(p[1] + s * 0.6)}M${n1(p[0] + s * 0.25)} ${n1(p[1] - s * 0.2)}L${n1(p[0] + s * 0.4)} ${n1(p[1] + s * 0.45)}` : ''; }).join('');
    return <g key={k} transform={off(k)}><path d={d} transform="translate(9 13)" fill="none" stroke="#1F1C19" strokeOpacity={0.25} strokeWidth={10} /><path d={d} fill="none" stroke={PAPER.card} strokeWidth={20} strokeLinejoin="round" /><path d={d} fill="none" stroke={ink} strokeWidth={9} strokeLinejoin="round" /><path d={d} fill={PAPER.land} stroke={PAPER.land} strokeWidth={2} strokeLinejoin="round" />{lit.map((l, i) => (l.o > 0.01 ? <path key={i} d={l.d} fill={l.c} fillOpacity={l.o} stroke={l.own ? ink : l.c} strokeOpacity={l.o} strokeWidth={l.own ? 4 : 2} strokeLinejoin="round" /> : null))}<path d={d} fill="none" stroke={PAPER.ink} strokeWidth={1.4} strokeOpacity={0.35} />{hills ? <path d={hills} fill="none" stroke={PAPER.ink} strokeWidth={3} strokeOpacity={0.75} strokeLinejoin="round" strokeLinecap="round" /> : null}</g>;
  };
  const grat = Array.from({length: 7}, (_, i) => gp({type: 'LineString', coordinates: Array.from({length: 40}, (_x, j) => [-180 + j * 9.2, -60 + i * 20])} as never) ?? '').join('') + Array.from({length: 18}, (_, i) => gp({type: 'LineString', coordinates: Array.from({length: 30}, (_x, j) => [-180 + i * 20, -80 + j * 5.5])} as never) ?? '').join('');
  const waves = Array.from({length: 76}, (_, j) => { const pts: P[] = []; for (let x = -10; x <= W + 10; x += 34) pts.push([x, j * 26 + 5 * Math.sin(x / 74 + j * 1.7 + t * 0.06)]); return path(pts); }).join('');
  return (
    <g id={uid}>
      <rect width={W} height={H} fill={PAPER.sea} /><path d={waves} fill="none" stroke={ink} strokeWidth={2} strokeOpacity={0.42} />
      {grat ? <path d={grat} fill="none" stroke={ink} strokeWidth={2} strokeOpacity={0.35} strokeDasharray="10 9" /> : null}
      {(['af', 'na', 'sa'] as Key[]).map(shape)}
      {(shot.names ?? []).map((l, i) => { const a = l.on === undefined ? -99 : cue(l.on, 0), o = out3(seg(f, a, a + 8)) * (l.off === undefined ? 1 : 1 - smooth(seg(f, cue(l.off, 0), cue(l.off, 0) + 9))); if (o <= 0.02) return null; const p = l.plate ? pj(place(l.plate, V(l.at as LonLat))) : (l.at as P); if (!p) return null; const q = l.plate === 'sa' ? sh : [0, 0], z0 = l.size ?? 70, [wx, wo] = whole(p[0] + q[0], l.text.length * z0 * 0.54 + (l.tag ? z0 * 0.8 : 0), l.tag); if (wo <= 0.02) return null; return <Txt key={i} x={wx} y={p[1] + q[1] + (1 - o) * 30} size={l.size ?? 70} text={l.text} night={false} tag={l.tag} op={o * wo} />; })}
    </g>
  );
};
