// Shot "warp": the flat world map as a sheet that can be stretched. k = 0 every degree of latitude has the same height,
// k = 1 is Mercator. Countries can be lifted and carried to another latitude: they keep their true shape and size on the Earth,
// so they shrink or swell exactly as the map says. Courses are lines of constant compass bearing: bent at k = 0, straight at k = 1.
import React from 'react';
import {random} from 'remotion';
import {regionPolygons} from '../geo/build.ts';
import {FONT_SERIF, PAPER} from '../theme.ts';
import type {LonLat, On, WarpShot} from '../types.ts';
import {landShapes} from './Set.tsx';
import {H, W, clamp01, mix, n1, out3, path, seg, smooth, whole} from './kit.tsx';
import type {P} from './kit.tsx';

type Cue = (on: On | undefined, dflt: number) => number;
const RAD = Math.PI / 180, SEA = '#A89F87', merc = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (Math.max(-84.5, Math.min(84.5, lat)) * RAD) / 2)) / RAD;
export const warpY = (lat: number, k: number): number => mix(lat, merc(lat), k);
/** Rings over the date line go on past 180 instead of running back across the sheet; the part outside is drawn again on the other side. */
const unwrap = (r: LonLat[]): LonLat[][] => { const o: LonLat[] = [r[0]]; let add = 0; for (let i = 1; i < r.length; i++) { const d = r[i][0] - r[i - 1][0]; if (d > 180) add -= 360; else if (d < -180) add += 360; o.push([r[i][0] + add, r[i][1]]); } const xs = o.map((q) => q[0]), a = Math.min(...xs), b = Math.max(...xs); if (b - a > 300) return [o]; const out = [o]; if (b > 180) out.push(o.map(([x, y]) => [x - 360, y])); if (a < -180) out.push(o.map(([x, y]) => [x + 360, y])); return out; };
let WORLD: LonLat[][] | null = null;
const world = (): LonLat[][] => (WORLD ??= landShapes().coordinates.map((p) => p[0] as unknown as LonLat[]).filter((r) => { const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]); return Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) > 1.6 && Math.max(...ys) > -58; }).flatMap(unwrap));
const RANGES: LonLat[][] = [[[-150, 63], [-130, 58], [-120, 51], [-113, 45], [-107, 39], [-106, 32], [-103, 24]], [[-75, 6], [-79, -3], [-76, -10], [-69, -17], [-69, -28], [-71, -40], [-72, -50]], [[72, 36], [80, 31], [88, 28], [96, 29], [102, 32]], [[75, 42], [84, 44], [90, 48]], [[59, 67], [60, 60], [58, 53]], [[7, 45], [11, 47], [15, 47]], [[-8, 31], [0, 34], [8, 36]], [[38, 14], [39, 9], [36, 3], [35, -5], [35, -14]], [[43, 42], [50, 36], [56, 30]], [[146, -20], [150, -28], [148, -36]], [[120, 55], [135, 62], [150, 64], [165, 66]], [[-45, 79], [-35, 74], [-42, 66]], [[29, -30], [22, -33]]];
const mainRing = (id: string): LonLat[][] => { const ps = regionPolygons(id, '50m').map((p) => p[0] as unknown as LonLat[]); const w = (r: LonLat[]) => { const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); }, m = Math.max(...ps.map(w)); return ps.filter((r) => w(r) > m * 0.02).map((r) => r.filter((_, i) => i % (r.length > 260 ? 2 : 1) === 0)); };
/** Carries a ring from centre a to centre b on the sphere, true to size. */
const carry = (r: LonLat[], a: LonLat, b: LonLat): LonLat[] => r.map(([lo, la]) => {
  const f1 = a[1] * RAD, f2 = la * RAD, dl = (lo - a[0]) * RAD, c = Math.acos(Math.max(-1, Math.min(1, Math.sin(f1) * Math.sin(f2) + Math.cos(f1) * Math.cos(f2) * Math.cos(dl)))), th = Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl));
  const g = b[1] * RAD, s = Math.asin(Math.sin(g) * Math.cos(c) + Math.cos(g) * Math.sin(c) * Math.cos(th)), l = b[0] * RAD + Math.atan2(Math.sin(th) * Math.sin(c) * Math.cos(g), Math.cos(c) - Math.sin(g) * Math.sin(s));
  return [l / RAD, s / RAD];
});
/** Points along one compass course. */
const course = (a: LonLat, b: LonLat, n = 60): LonLat[] => { const y0 = merc(a[1]), y1 = merc(b[1]); return Array.from({length: n + 1}, (_, i) => { const y = mix(y0, y1, i / n); return [mix(a[0], b[0], i / n), (2 * Math.atan(Math.exp(y * RAD)) - Math.PI / 2) / RAD]; }); };

export const Warp: React.FC<{f: number; len: number; shot: WarpShot; cue: Cue; uid: string}> = ({f, len, shot, cue, uid}) => {
  const t = f + 30, ink = PAPER.inkDeep;
  let k = shot.k ?? 1;
  for (const s of shot.bend ?? []) { const a = cue(s.on, 0); k = mix(k, s.to, smooth(seg(f, a, a + (s.beats ?? 18)))); }
  const pull = shot.pull ? 0.035 * Math.sin(t * 0.09) + 0.02 * Math.sin(t * 0.21) : 0; k += pull;
  const c0 = shot.cam[0]; let lo = c0.look[0], la = c0.look[1], lz = Math.log(c0.zoom);
  const creep = 0.0009; lz += creep * f;
  for (const s of shot.cam.slice(1)) { const a = cue(s.on, 0), e = smooth(seg(f, a, a + (s.beats ?? 30))); if (f <= a) break; lo = mix(lo, s.look[0], e); la = mix(la, s.look[1], e); lz = mix(lz, Math.log(s.zoom) + creep * (f - a), e); }
  const S = 3 * Math.exp(lz), cy = warpY(la, k), pr = ([x, y]: LonLat): P => [540 + (x - lo) * S, 800 - (warpY(y, k) - cy) * S];
  const seen = (r: P[]): boolean => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of r) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } return b > -20 && a < W + 20 && d > -20 && c < H + 20; };
  const d = (rs: LonLat[][]): string => rs.map((r) => r.map(pr)).filter(seen).map((r) => path(r, true)).join('');
  const land = d(world()), top = pr([0, 84])[1], bot = pr([0, -60])[1], left = pr([-180, 0])[0], right = pr([180, 0])[0];
  const wavy = (y: number, j: number): string => { const pts: P[] = []; for (let x = Math.max(-10, left); x <= Math.min(W + 10, right); x += 30) pts.push([x, y + 3 * Math.sin(x / 60 + j * 1.7 + t * 0.05)]); return pts.length > 1 ? path(pts) : ''; };
  const grid: string[] = []; for (let x = -180; x <= 180; x += 15) grid.push(path([pr([x, -60]), pr([x, 84])])); for (let y = -45; y <= 75; y += 15) grid.push(path([pr([-180, y]), pr([180, y])]));
  const hills = RANGES.flatMap((r, q) => r.slice(1).flatMap((b, i) => { const a = r[i], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); return Array.from({length: n}, (_, j) => { const u = (j + random(`h${q}:${i}:${j}`) * 0.6) / n, p = pr([mix(a[0], b[0], u) + 2 * (random(`x${q}${i}${j}`) - 0.5), mix(a[1], b[1], u)]), s = S * 1.05 * (0.8 + 0.5 * random(`s${q}${i}${j}`)) * mix(1, 1 / Math.cos(mix(a[1], b[1], u) * RAD), clamp01(k)) ** 0.7; return p[0] > -30 && p[0] < W + 30 && p[1] > -30 && p[1] < H + 30 ? `M${n1(p[0] - s)} ${n1(p[1] + s * 0.7)}L${n1(p[0])} ${n1(p[1] - s * 0.7)}L${n1(p[0] + s)} ${n1(p[1] + s * 0.7)}M${n1(p[0] + s * 0.15)} ${n1(p[1] - s * 0.3)}l${n1(s * 0.2)} ${n1(s * 0.8)}` : ''; }); })).join('');
  const fills = (shot.lit ?? []).map((l, i) => { const a = l.on === undefined ? -99 : cue(l.on, 0), o = smooth(seg(f, a, a + 9)); if (o <= 0) return null; const dd = ([] as string[]).concat(l.region).map((r) => d(mainRing(r).flatMap(unwrap))).join(''); return dd ? <g key={i} opacity={o}><path d={dd} fill="none" stroke={ink} strokeWidth={9} strokeLinejoin="round" /><path d={dd} fill={l.color === 'yellow' ? PAPER.tag : l.color === 'cream' ? PAPER.land : l.color === 'grey' ? '#EDDA9F' : PAPER.mustard} stroke={ink} strokeWidth={1.2} strokeOpacity={0.4} strokeLinejoin="round" /></g> : null; });
  const moved = (shot.slides ?? []).map((s, i) => {
    let at = s.from; for (const m of s.stops) { const a = cue(m.on, 0), e = smooth(seg(f, a, a + (m.beats ?? 40))); at = [mix(at[0], m.to[0], e), mix(at[1], m.to[1], e)]; }
    const base = s.from, dd = d(mainRing(s.region).map((r) => carry(r, s.home ?? base, at))); if (!dd) return null; const lift = s.stops.length && f >= cue(s.stops[0].on, 0) - 4 ? 1 : 0, c = pr(at);
    return <g key={i}>{s.ghost ? <path d={d(mainRing(s.region))} fill={PAPER.land} stroke={ink} strokeWidth={4} strokeDasharray="16 12" strokeLinejoin="round" /> : null}{lift ? <path d={dd} transform="translate(12 18)" fill="#1F1C19" fillOpacity={0.3} /> : null}<path d={dd} fill={s.color === 'yellow' ? PAPER.tag : PAPER.mustard} stroke={PAPER.card} strokeWidth={13} strokeLinejoin="round" /><path d={dd} fill={s.color === 'yellow' ? PAPER.tag : PAPER.mustard} stroke={ink} strokeWidth={5} strokeLinejoin="round" />{s.label ? <text x={n1(c[0])} y={n1(c[1] + (s.dy ?? 14))} fontFamily={FONT_SERIF} fontSize={s.size ?? 60} textAnchor="middle" fill={ink} stroke="#EFEBE1" strokeWidth={9} strokeLinejoin="round" paintOrder="stroke">{s.label}</text> : null}</g>;
  });
  return (
    <g>
      <rect width={W} height={H} fill="#E6DFCE" />
      <path d={Array.from({length: 16}, (_, i) => `M${n1(i * 90 - 40 - 0.1 * f)} 0V${H}`).join('') + Array.from({length: 24}, (_, i) => `M0 ${i * 90 - 30}H${W}`).join('')} stroke="#CFC3A8" strokeWidth={2.5} />
      <path d={`M${n1(left + 14)} ${n1(top + 20)}H${n1(right + 22)}V${n1(bot + 26)}H${n1(left + 14)}Z`} fill="#1F1C19" fillOpacity={0.28} />
      <defs><clipPath id={uid + 'sheet'}><path d={`M${n1(left)} ${n1(top)}H${n1(right)}V${n1(bot)}H${n1(left)}Z`} /></clipPath></defs>
      <path d={`M${n1(left - 8)} ${n1(top - 8)}H${n1(right + 8)}V${n1(bot + 8)}H${n1(left - 8)}Z`} fill={SEA} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
      <g clipPath={`url(#${uid}sheet)`}>
        <path d={Array.from({length: 74}, (_, j) => wavy(j * 26, j)).join('')} fill="none" stroke={ink} strokeWidth={1.8} strokeOpacity={0.4} />
        <path d={land} fill="none" stroke={PAPER.card} strokeWidth={18} strokeLinejoin="round" /><path d={land} fill="none" stroke={ink} strokeWidth={8} strokeLinejoin="round" /><path d={land} fill={PAPER.land} stroke={PAPER.ink} strokeWidth={1.2} strokeOpacity={0.4} strokeLinejoin="round" />
        <path d={grid.join('')} fill="none" stroke={ink} strokeWidth={shot.grid ? 3.6 : 2} strokeOpacity={shot.grid ? 0.75 : 0.4} strokeDasharray={shot.grid ? undefined : '10 9'} />
        {fills}
        {hills ? <path d={hills} fill="none" stroke={PAPER.ink} strokeWidth={2} strokeOpacity={0.6} strokeLinejoin="round" /> : null}
        {shot.equator ? <path d={path([pr([-180, 0]), pr([180, 0])])} stroke={PAPER.tag} strokeWidth={10} strokeDasharray="40 20" strokeDashoffset={n1(-f)} /> : null}
        {moved}
        {(shot.courses ?? []).map((c, i) => { const a = c.on === undefined ? -99 : cue(c.on, 0), e = c.on === undefined ? 1 : smooth(seg(f, a, a + (c.beats ?? 34))); if (e <= 0.01) return null; const pts = course(c.a, c.b).map(pr), n = Math.max(1, Math.round(e * 60)), q = pts.slice(0, n + 1), z = q[n], y = q[n - 1], an = (Math.atan2(z[1] - y[1], z[0] - y[0]) * 180) / Math.PI; return <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={path(q)} stroke={ink} strokeWidth={19} /><path d={path(q)} stroke={PAPER.tag} strokeWidth={10} /><circle cx={n1(pts[0][0])} cy={n1(pts[0][1])} r={17} fill={PAPER.card} stroke={ink} strokeWidth={7} /><path d="M-30 -20L12 0L-30 20Z" transform={`translate(${n1(z[0])} ${n1(z[1])}) rotate(${n1(an)})`} fill={PAPER.tag} stroke={ink} strokeWidth={7} /></g>; })}
      </g>
      {(shot.names ?? []).map((l, i) => { const a = l.on === undefined ? -99 : cue(l.on, 0), o = out3(seg(f, a, a + 8)) * (l.off === undefined ? 1 : 1 - smooth(seg(f, cue(l.off, 0), cue(l.off, 0) + 9))); if (o <= 0.02) return null; const p = pr(l.at), s = l.size ?? 64, w = l.text.length * s * 0.56 + 44, [wx, wo] = whole(p[0] + (l.dx ?? 0), l.tag ? w : w - 44, l.tag); return wo <= 0.02 ? null : <g key={i} transform={`translate(${n1(wx)} ${n1(p[1] + (l.dy ?? 0) + (1 - o) * 30)})`} opacity={o * wo}>{l.tag ? <path d={`M${n1(-w / 2)} ${n1(-s * 0.95)}H${n1(w / 2)}V${n1(s * 0.42)}H${n1(-w / 2)}Z`} fill={PAPER.tag} stroke={ink} strokeWidth={4} /> : null}<text fontFamily={FONT_SERIF} fontStyle={l.sea ? 'italic' : undefined} fontSize={s} textAnchor="middle" fill={ink} stroke={l.tag ? 'none' : '#EFEBE1'} strokeWidth={l.tag ? 0 : 9} strokeLinejoin="round" paintOrder="stroke">{l.text}</text></g>; })}
    </g>
  );
};
