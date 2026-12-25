// Shot "stage": the real map as a stage. The camera flies between places on spoken words and never parks; the land and
// the sea change state (fill, flood, drain, wall off, light up) on the word that says so. Data: docs/MOTION.md
import {TileCount} from './TileCount.tsx';
import React from 'react';
import {Img, random, staticFile} from 'remotion';
import {ANCHOR, FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import {regionPolygons} from '../geo/build.ts';
import type {PlateGeom} from '../geo/build.ts';
import type {LonLat, PlateImage, StageAct, StageShot} from '../types.ts';
import {Icon} from '../icons.tsx';
import type {IconName} from '../icons.tsx';
import {H, NIGHT, W, clamp01, mix, n1, out3, path, seg, smooth, whole} from './kit.tsx';
import type {P} from './kit.tsx';
import {Land} from './Land.tsx';
import type {Clear} from './Land.tsx';
import {Wash} from './Storm.tsx';
import {diveZoom} from './dive.ts';

export type Beat = {on: number; end?: number; off?: number};
/** Land colours for a filled country. `grey` is the quiet second country: pale straw, never the tone of the sea (seacheck rule 4). */
const LAND: Record<string, string> = {zone: PAPER.tag, mustard: PAPER.mustard, yellow: PAPER.tag, ink: '#2B2722', cream: PAPER.land, grey: '#EDDA9F', hatch: 'none'};

/** Point and direction at share q of a polyline. */
export const along = (pts: P[], q: number): {p: P; a: number; len: number} => {
  const L = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1])), total = L.reduce((s, v) => s + v, 0);
  let d = clamp01(q) * total;
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, d / L[i]) : 0, a = pts[i], b = pts[i + 1]; return {p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], a: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, len: total}; }
    d -= L[i];
  }
  return {p: pts[0], a: 0, len: total};
};
/** The part of a polyline between shares a and b. */
const part = (pts: P[], a: number, b: number): P[] => { const n = 40; return Array.from({length: n + 1}, (_, i) => along(pts, a + ((b - a) * i) / n).p); };
/** A bent line between two places (routes, flights). */
export const bend = (pts: P[], k: number): P[] => {
  if (pts.length !== 2 || !k) return pts;
  const [a, b] = pts, m: P = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) * k];
  return Array.from({length: 33}, (_, i) => { const t = i / 32, u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]] as P; });
};

/** Where the camera is at beat f: flies to each stop on its word, creeps in between, so it never stands still. */
export const stageCam = (shot: StageShot, cams: Beat[], geom: PlateGeom, f: number): {x: number; y: number; z: number} => {
  const stops = shot.cam.map((c, i) => { const p = geom.project(c.look) ?? [ANCHOR.x, ANCHOR.y]; return {x: p[0], y: p[1] + (c.dy ?? 0) / c.zoom, z: c.zoom, at: i ? cams[i].on : -1e3, n: c.beats ?? 26}; });
  let x = stops[0].x, y = stops[0].y, lz = Math.log(stops[0].z);
  const rate = (shot.push ?? 0.028) / 30; let gain = rate * Math.max(0, f); // the slow push of a held shot; a move carries it over, so size never hops
  for (let i = 1; i < stops.length; i++) {
    const s = stops[i], k = smooth(seg(f, s.at, s.at + s.n));
    if (f <= s.at) break;
    const hop = Math.max(0, Math.hypot(s.x - x, s.y - y) * Math.exp(Math.min(lz, Math.log(s.z))) - 700) / 2600; // long flights rise a little on the way
    x = mix(x, s.x, k); y = mix(y, s.y, k); lz = mix(lz, Math.log(s.z), k) - hop * Math.sin(Math.PI * k); gain = mix(gain, rate * (f - s.at), k);
  }
  return {x, y, z: Math.exp(lz) * (1 + gain)};
};

const DOTS = new Map<string, LonLat[]>();
/** Specks just off a coast: random points near its outline that are not on land. */
const specks = (a: Extract<StageAct, {do: 'dots'}>): LonLat[] => {
  const key = JSON.stringify([a.region, a.n, a.spread, a.box, a.from]), old = DOTS.get(key); if (old) return old;
  const polys = ([] as string[]).concat(a.region).flatMap((r) => regionPolygons(r, '50m')) as unknown as LonLat[][][], box = a.box, sp = a.spread ?? 0.5;
  const edge = polys.flatMap((p) => p[0]).filter((p) => !box || (p[0] > Math.min(box[0][0], box[1][0]) && p[0] < Math.max(box[0][0], box[1][0]) && p[1] > Math.min(box[0][1], box[1][1]) && p[1] < Math.max(box[0][1], box[1][1])));
  const inside = (q: LonLat): boolean => polys.some((p) => { let c = false; const r = p[0]; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > q[1] !== r[j][1] > q[1] && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; });
  const out: LonLat[] = [];
  for (let i = 0; out.length < a.n && i < a.n * 6 && edge.length; i++) { const e = edge[Math.floor(random(key + 'e' + i) * edge.length)], r = sp * (0.12 + 0.88 * random(key + 'r' + i) ** 2), an = random(key + 'a' + i) * 6.283, q: LonLat = [e[0] + (Math.cos(an) * r) / Math.cos((e[1] * Math.PI) / 180), e[1] + Math.sin(an) * r]; if (!inside(q)) out.push(q); }
  const f = a.from; if (f) out.sort((u, v) => Math.hypot(u[0] - f[0], u[1] - f[1]) - Math.hypot(v[0] - f[0], v[1] - f[1]));
  DOTS.set(key, out); return out;
};

/** Crossed diagonal lines over the part of the plate in view (a repeating pattern fill is several times slower to draw). */
const hatchLines = (cx: number, cy: number, r: number, gap = 7.44): string => {
  const q = Math.SQRT1_2, u0 = (cx + cy) * q, v0 = (cy - cx) * q, n = Math.ceil(r / gap); let d = '';
  for (let i = -n; i <= n; i++) {
    const u = (Math.round(u0 / gap) + i) * gap, v = (Math.round(v0 / gap) + i) * gap;
    d += `M${n1((u - v0 + r) * q)} ${n1((u + v0 - r) * q)}L${n1((u - v0 - r) * q)} ${n1((u + v0 + r) * q)}M${n1((u0 - r - v) * q)} ${n1((u0 - r + v) * q)}L${n1((u0 + r - v) * q)} ${n1((u0 + r + v) * q)}`;
  }
  return d;
};

export const Stage: React.FC<{f: number; len: number; shot: StageShot; acts: Beat[]; cams: Beat[]; geom: PlateGeom; image: PlateImage | null; uid: string; /** The fall through a marker: 0-1, see Dive.ts */ dive?: number}> = ({f, len, shot, acts, cams, geom, image, uid, dive = 0}) => {
  const t = f + 40, night = shot.night === true;
  const c0 = stageCam(shot, cams, geom, f), z = c0.z * diveZoom(dive);
  // the view never leaves the painted sheet
  const keep = (v: number, a: number, lo: number, hi: number, full: number) => (hi - lo < full / z ? v : Math.max(lo + a / z, Math.min(hi - (full - a) / z, v)));
  const fx = image ? keep(c0.x, ANCHOR.x, image.x, image.x + image.w, W) : c0.x, fy = image ? keep(c0.y, ANCHOR.y, image.y, image.y + image.h, H) : c0.y;
  const px = 1 / z, cam = `translate(${n1(ANCHOR.x - z * fx)} ${n1(ANCHOR.y - z * fy)}) scale(${z.toFixed(5)})`;
  const scr = (p: P): P => [ANCHOR.x + z * (p[0] - fx), ANCHOR.y + z * (p[1] - fy)];
  const pj = (ll: LonLat): P => (geom.project(ll) as P | null) ?? [-9999, -9999];
  const ink = night ? NIGHT.line : PAPER.ink;
  const shape = (a: {region?: string | string[]; poly?: LonLat[]}): string => (a.poly ? path(a.poly.map(pj), true) : ([] as string[]).concat(a.region ?? []).map((r) => geom.regionPath(r)).join(''));
  const view = (p: P, m = 80): boolean => p[0] > -m && p[0] < W + m && p[1] > -m && p[1] < H + m;

  // where names stand on the glass: no wave mark runs through a word
  const names = shot.acts.flatMap((a, i) => { if (a.do !== 'label' || !a.text || f < acts[i].on - 6 || f > (acts[i].off ?? 1e9) + 9) return []; const p = scr(pj(a.at)), s = a.size ?? 52, w = a.text.length * s * 0.3 + (a.sea ? a.text.length * 2.5 : 0); return [[p[0] + (a.dx ?? 0), p[1] + (a.dy ?? 0) - s * 0.3, w + 34, s * 0.62 + 30]]; });
  const clear = (p: P): boolean => { const [x, y] = scr(p); return !names.some(([cx, cy, w, h]) => Math.abs(x - cx) < w && Math.abs(y - cy) < h); };
  /** Everything drawn in map space, under the names. */
  const hatched = hatchLines(fx, fy + (960 - ANCHOR.y) / z, 1110 / z);
  const ground = (a: StageAct, b: Beat, i: number): React.ReactNode => {
    const id = `${uid}a${i}`, k = seg(f, b.on, b.end ?? b.on + 24), gone = b.off === undefined ? 0 : smooth(seg(f, b.off, b.off + 24));
    if (a.do === 'blank') return f < (b.off ?? 1e9) + 30 ? <path key={i} d={shape(a)} fill={PAPER.land} stroke={ink} strokeWidth={3.4 * px} strokeLinejoin="round" /> : null;
    if (a.do === 'fill') {
      if (f < b.on || gone >= 1) return null;
      if (a.poly) { const q = a.poly.map((l) => scr(pj(l))), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); if (Math.max(...xs) < 4 || Math.min(...xs) > W - 4 || Math.max(...ys) < 4 || Math.min(...ys) > H - 4) return null; } // off the frame
      const d = shape(a), from = (a.from ?? []).map(pj), sea = a.water === true, col = LAND[a.color ?? 'mustard'];
      const R = (a.reach ?? 900) * (1 - gone);
      const blobs = from.map((c, j) => {
        const st = from.length > 1 ? (0.45 * j) / (from.length - 1) : 0, r = Math.min(R, 2600 * px) /* a wider circle covers no more of the picture, and the drawing library drops it */ * out3(clamp01((k - st) / (1 - st))) * (0.92 + 0.16 * random(id + 'r' + j)) + (k > 0 ? 0.03 * R * seg(f, b.on, len) : 0);
        return r < 0.4 ? '' : path(Array.from({length: 40}, (_, q) => { const an = (q / 40) * Math.PI * 2, w = 1 + 0.1 * Math.sin(an * 3 + j * 2 + t * 0.03) + 0.06 * Math.sin(an * 7 - j + t * 0.05); return [c[0] + Math.cos(an) * r * w, c[1] + Math.sin(an) * r * w] as P; }), true);
      }).join('');
      const whole = from.length === 0;
      const body = a.color === 'zone' ? ( // sea that a country claims: still water, tinted, with a dashed yellow edge that runs
        <g clipPath={`url(#${uid}sea)`}><path d={d} fill={PAPER.tag} fillOpacity={0.34} /><path d={d} fill="none" stroke={ink} strokeWidth={13 * px} strokeLinejoin="round" opacity={0.55} /><path d={d} fill="none" stroke={PAPER.tag} strokeWidth={8 * px} strokeLinejoin="round" strokeDasharray={`${n1(30 * px)} ${n1(14 * px)}`} strokeDashoffset={n1(-f * 1.1 * px)} /></g>
      ) : (
        <g clipPath={a.poly ? `url(#${uid}land)` : undefined}>
          <path d={d} fill={col === 'none' ? PAPER.tag : col} fillOpacity={col === 'none' ? 0.35 : 1} />
          {a.color === 'mustard' || a.color === undefined || a.color === 'hatch' || a.color === 'grey' ? <><defs><clipPath id={id + 'h'}><path d={d} /></clipPath></defs><path d={hatched} clipPath={`url(#${id}h)`} fill="none" stroke={PAPER.hatch} strokeWidth={0.56} opacity={0.5} /></> : null}
          {sea ? <g clipPath={`url(#${id}s)`} fill="none" stroke={PAPER.card} strokeLinecap="round">{(() => { const [c0x, c0y] = [fx, fy], n = 46, gap = 26 * px; return Array.from({length: n}, (_, q) => { const y = Math.round(c0y / gap) * gap + (q - n / 2) * gap; return <path key={q} d={path(Array.from({length: 30}, (_, r) => [c0x + (r - 14.5) * 40 * px, y + 7 * px * Math.sin(r * 0.9 + (y / gap) * 1.1 - t * 0.2)] as P))} strokeWidth={4.4 * px} opacity={0.62} strokeDasharray={`${n1(px * 90)} ${n1(px * 34)}`} strokeDashoffset={n1(-t * 3 * px - q * 31)} />; }); })()}</g> : null}
          <path d={d} fill="none" stroke={ink} strokeWidth={(a.poly ? 0 : 3.4) * px} strokeLinejoin="round" />
        </g>
      );
      return (
        <g key={i} opacity={whole ? smooth(seg(f, b.on, b.on + 9)) * (1 - gone) : 1}>
          <defs>{whole ? null : <clipPath id={id}><path d={blobs || 'M0 0'} /></clipPath>}{sea ? <clipPath id={id + 's'}><path d={d} /></clipPath> : null}</defs>
          {whole ? body : <g clipPath={`url(#${id})`}>{body}</g>}
          {whole || k >= 1 || !blobs || a.color === 'zone' ? null : <g clipPath={`url(#${uid}land)`}><path d={blobs} fill="none" stroke={PAPER.card} strokeWidth={9 * px} opacity={1 - k * k} clipPath={undefined} /></g>}
        </g>
      );
    }
    if (a.do === 'still') { // a lake that has gone flat: long level lines, clipped to the atlas's own lakes inside the box
      const [p0, p1] = [pj(a.box[0]), pj(a.box[1])], x0 = Math.min(p0[0], p1[0]), y0 = Math.min(p0[1], p1[1]), x1 = Math.max(p0[0], p1[0]), y1 = Math.max(p0[1], p1[1]);
      const poly = a.poly ? path(a.poly.map(pj), true) : `M${n1(x0)} ${n1(y0)}H${n1(x1)}V${n1(y1)}H${n1(x0)}Z`;
      return f < b.on ? null : (
        <g key={i} opacity={smooth(k)}>
          <defs><clipPath id={id + 'b'}><path d={poly} /></clipPath><clipPath id={id}><path d={geom.lakes || poly} />{a.also ? <path d={path(a.also.map(pj), true)} /> : null}</clipPath></defs>
          <g clipPath={`url(#${id}b)`}><g clipPath={`url(#${id})`}>
            <path d={poly} fill={a.color ? LAND[a.color] : '#CDC5AF'} />
            <g stroke={PAPER.ink} strokeWidth={2.4 * px} opacity={0.6} strokeLinecap="round">{Array.from({length: Math.ceil((y1 - y0) / (19 * px))}, (_, q) => <path key={q} d={`M${n1(x0)} ${n1(y0 + q * 19 * px)}H${n1(x1)}`} strokeDasharray={`${n1(px * (60 + 90 * random(id + q)))} ${n1(px * 30)}`} strokeDashoffset={n1(-t * 0.5 * px - q * 37)} />)}</g>
            
          </g></g>
        </g>
      );
    }
    if (a.do === 'waves') { // crests running over the sea along a direction, inside a lane
      const [cx, cy] = pj(a.at), an = ((a.dir ?? 90) * Math.PI) / 180, dx = Math.sin(an), dy = -Math.cos(an), L = a.length ?? 260, w = a.width ?? 200;
      const life = 1 - smooth(seg(f, b.off ?? 1e9, (b.off ?? 1e9) + 16)), on = smooth(seg(f, b.on - 1, b.on + 12));
      if (life <= 0) return null;
      return (
        <g key={i} fill="none" stroke={ink} strokeLinecap="round">
          {Array.from({length: a.n ?? 26}, (_, q) => {
            const sp = (t * (1.3 + random(id + 'v' + q)) * (a.speed ?? 1) * Math.max(0.6, px * 1.6) + random(id + 'o' + q) * L) % L, lane = (random(id + 'l' + q) - 0.5) * w;
            const x = cx + dx * (sp - L / 2) - dy * lane, y = cy + dy * (sp - L / 2) + dx * lane, o = Math.min(1, sp / (L * 0.2), (L - sp) / (L * 0.2)), s = px * 1.5;
            if (!clear([x, y]) || !view(scr([x, y]), 30) || o * life * on < 0.02) return null;
            return <path key={q} d={`M${n1(x - 13 * s)} ${n1(y + 7 * s)}q${n1(5 * s)} ${n1(-15 * s)} ${n1(14 * s)} ${n1(-14 * s)}q${n1(4 * s)} ${n1(10 * s)} ${n1(15 * s)} ${n1(-9 * s)}`} strokeWidth={4.4 * px} strokeOpacity={o * life * on} />;
          })}
        </g>
      );
    }
    if (a.do === 'wall') {
      if (f < b.on) return null;
      const pts = a.line.map(pj), e = out3(k), sides = a.both === false ? [[0, e]] : [[0, e / 2], [1 - e / 2, 1]];
      const w = (a.width ?? 13) * px;
      return (
        <g key={i} fill="none" strokeLinecap="butt" strokeLinejoin="round">
          {sides.map(([q0, q1], j) => { const d = path(part(pts, q0, q1)); return <g key={j}><path d={d} stroke={PAPER.inkDeep} strokeWidth={w * 1.75} strokeLinecap="round" /><path d={d} stroke={PAPER.tag} strokeWidth={w} strokeLinecap="round" /><path d={d} stroke={PAPER.inkDeep} strokeWidth={w} strokeDasharray={`${n1(2.4 * px)} ${n1(11 * px)}`} opacity={0.75} /></g>; })}
        </g>
      );
    }
    if (a.do === 'route') {
      if (f < b.on) return null;
      const pts = bend(a.line.map(pj), a.bend ?? 0), e = smooth(k);
      return <g key={i} opacity={1 - gone}><path d={path(part(pts, 0, Math.max(0.002, e)))} fill="none" stroke={a.solid ? PAPER.inkDeep : ink} strokeWidth={(a.solid ? 7 : 6) * px} strokeDasharray={a.solid ? undefined : `${n1(18 * px)} ${n1(13 * px)}`} strokeLinecap="round" strokeLinejoin="round" /></g>;
    }
    if (a.do === 'cover') { // hides something the atlas draws too early (a dam not built yet)
      if (f >= b.off! + 10) return null;
      const d = path(a.line.map(pj));
      return <g key={i} fill="none" opacity={1 - seg(f, b.off! + 4, b.off! + 10)}><path d={d} stroke={night ? NIGHT.water : PAPER.seaNear} strokeWidth={a.width} strokeLinecap="butt" /></g>;
    }
    return null;
  };

  /** Names, numbers, marks and travellers: fixed size on the glass, tied to their place. */
  const glass = (a: StageAct, b: Beat, i: number): React.ReactNode => {
    const gone = b.off === undefined ? 0 : smooth(seg(f, b.off, b.off + 9));
    if (f < b.on || gone >= 1) return null;
    const a0 = out3(seg(f, b.on, b.on + 8)) * (1 - smooth((dive - 0.32) / 0.26)), fly = dive > 0 ? Math.max(1, diveZoom(dive)) ** 0.7 : 1;
    if (a0 <= 0.001) return null;
    if (a.do === 'label' || a.do === 'num') {
      const [x0, y0] = scr(pj(a.at)); const x = x0 + (a.dx ?? 0), y = y0 + (a.dy ?? 0) * fly;
      if (!view([x, y], 300)) return null;
      const size = (a.size ?? (a.do === 'num' ? 190 : 52)) * fly, fill = a.light ? PAPER.card : night ? NIGHT.line : PAPER.inkDeep;
      const txt = a.do === 'num' && a.to !== undefined ? (() => { const u = seg(f, b.on, b.end ?? b.on + 24), v = mix(a.from ?? 0, a.to, 1 - Math.pow(1 - u, 2.4)); const dd = a.digits ?? 0; return (a.pre ?? '') + (u >= 1 ? a.to : v).toFixed(dd).replace(/\B(?=(\d{3})+(?!\d))/g, a.plain ? '' : ',') + (a.text ?? ''); })() : a.text ?? '';
      if (a.do === 'num' && a.to !== undefined) return <g key={i} opacity={1 - gone}><TileCount id={`${uid}n${i}`} f={f} at={b.on} start={b.on} end={b.end ?? b.on + 24} x={x} y={y - size * 0.32} to={a.to} from={a.from} prefix={a.pre} suffix={a.text} plain={a.plain} height={Math.min(190, Math.max(110, size * 0.72))} light={a.light || night} /></g>;
      const tag = a.do === 'label' && a.tag;
      const w = txt.length * size * 0.56 + 44, [wx, wo] = dive > 0 ? [x, 1] : whole(x, tag ? w : txt.length * size * (a.spaced ? 0.72 : a.sea ? 0.6 : 0.5), tag);
      if (wo <= 0.02) return null;
      return (
        <g key={i} transform={`translate(${n1(wx)} ${n1(y + (dive > 0 ? 0 : (1 - a0) * 34))})`} opacity={a0 * (1 - gone) * wo}>
          {tag ? <><path d={`M${n1(-w / 2)} ${n1(-size * 0.95)}H${n1(w / 2)}V${n1(size * 0.42)}H${n1(-w / 2)}Z`} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={4} />{a.dy ? <path d={`M0 ${a.dy < 0 ? n1(size * 0.42) : n1(-size * 0.95)}L${n1(x0 - wx)} ${n1(-a.dy * fly)}`} stroke={PAPER.inkDeep} strokeWidth={5} /> : null}</> : null}
          <text x={0} y={0} fontFamily={a.type ? FONT_TYPE : FONT_SERIF} fontWeight={a.do === 'num' ? 700 : 400} fontStyle={a.sea ? 'italic' : undefined} letterSpacing={a.sea ? 5 : a.spaced ? 9 : undefined} fontSize={size} textAnchor="middle" fill={tag ? PAPER.inkDeep : fill} stroke={tag || a.light ? 'none' : night ? NIGHT.sky : '#EFEBE1'} strokeWidth={tag || a.light ? 0 : Math.min(14, size * 0.14)} strokeLinejoin="round" paintOrder="stroke">{/^\d\/\d$/.test(txt) ? '' : txt}</text>
          {/^\d\/\d$/.test(txt) ? <g>{[0, 2].map((q) => <text key={q} fontFamily={FONT_SERIF} fontWeight={700} fontSize={size * 0.62} textAnchor="middle" fill={fill} stroke={a.light ? '#2B2722' : 'none'} strokeWidth={a.light ? 16 : 0} strokeLinejoin="round" paintOrder="stroke" x={(q - 1) * size * 0.27} y={(q - 1) * size * 0.2}>{txt[q]}</text>)}<path d={`M${n1(-size * 0.27)} ${n1(size * 0.2)}L${n1(size * 0.27)} ${n1(-size * 0.62)}`} stroke={fill} strokeWidth={size * 0.055} strokeLinecap="round" /></g> : null}
        </g>
      );
    }
    if (a.do === 'mark') {
      const p = scr(pj(a.at)); if (!view(p)) return null;
      const q = f - b.on, s = 17 * (1 + 0.9 * (1 - out3(q / 7))), pulse = (q % 34) / 34;
      return (
        <g key={i} fill="none" strokeLinecap="round" opacity={1 - gone}>
          <circle cx={n1(p[0])} cy={n1(p[1])} r={n1(18 + 74 * pulse)} stroke={ink} strokeWidth={6} opacity={(1 - pulse) * 0.8} />
          {a.x ? [PAPER.inkDeep, PAPER.tag].map((c, j) => <path key={j} d={`M${n1(p[0] - s)} ${n1(p[1] - s)}L${n1(p[0] + s)} ${n1(p[1] + s)}M${n1(p[0] + s)} ${n1(p[1] - s)}L${n1(p[0] - s)} ${n1(p[1] + s)}`} stroke={c} strokeWidth={j ? 7 : 15} />)
            : <circle cx={n1(p[0])} cy={n1(p[1])} r={n1(s)} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={6} />}
        </g>
      );
    }
    if (a.do === 'dots') {
      const pts = specks(a), end = b.end ?? b.on + 24, size = a.size ?? 15; let old = ''; const fresh: React.ReactNode[] = [];
      pts.forEach((ll, j) => { const at = b.on + ((end - b.on) * j) / pts.length, q = f - at; if (q < 0) return; const p = scr(pj(ll)); if (!view(p, 20)) return; const x = n1(p[0]), y = n1(p[1]); if (q > 7) old += `M${x} ${y}h0.1`; else fresh.push(<circle key={j} cx={x} cy={y} r={n1(size * (0.5 + 1.1 * Math.sin((Math.PI * q) / 9)))} fill={LAND[a.color ?? 'yellow']} stroke={PAPER.inkDeep} strokeWidth={4} />); });
      return <g key={i} opacity={1 - gone} strokeLinecap="round" fill="none">{old ? <><path d={old} stroke={PAPER.inkDeep} strokeWidth={size + 7} /><path d={old} stroke={LAND[a.color ?? 'yellow']} strokeWidth={size} /></> : null}{fresh}</g>;
    }
    if (a.do === 'wall') { // the slam as the two ends meet
      const q = f - (b.end ?? b.on + 24) + 3; if (q < 0 || q > 20) return null;
      const p = scr(along(a.line.map(pj), a.both === false ? 1 : 0.5).p);
      return <circle key={i} cx={n1(p[0])} cy={n1(p[1])} r={n1(20 + q * 9)} fill="none" stroke={PAPER.tag} strokeWidth={9} opacity={1 - q / 20} />;
    }
    if (a.do === 'route' && a.icon) {
      const r = along(bend(a.line.map(pj), a.bend ?? 0), smooth(seg(f, b.on, b.end ?? b.on + 24))), p = scr(r.p); if (!view(p)) return null;
      const s = a.size ?? 130, flip = Math.abs(r.a) > 90, turn = a.turn ? (flip ? r.a - 180 : r.a) : 2.5 * Math.sin(t * 0.18);
      return <g key={i} opacity={1 - gone} transform={`translate(${n1(p[0])} ${n1(p[1] - s * 0.34 + 5 * Math.sin(t * 0.22))}) rotate(${n1(turn)}) scale(${flip ? -1 : 1} 1)`}><Icon name={a.icon as IconName} x={0} y={0} size={s} /></g>;
    }
    if (a.do === 'icon') {
      const [x0, y0] = scr(pj(a.at)), s = (a.size ?? 220) * a0; if (!view([x0, y0], 300)) return null;
      return <g key={i} opacity={1 - gone} transform={`translate(${n1(x0 + (a.dx ?? 0))} ${n1(y0 + (a.dy ?? 0) + 6 * Math.sin(t * 0.13 + i))}) rotate(${n1(3 * Math.sin(t * 0.1 + i))})`}><Icon name={a.icon as IconName} x={0} y={0} size={Math.max(1, s)} /></g>;
    }
    return null;
  };
  // a country filled whole would cover its own lakes: they stay water. On a painted sheet the fill is cut out over them, so the engraved lines show; routes and waves run on top
  const wet = !night && geom.lakes && !shot.acts.some((a) => a.do === 'still') ? geom.lakes : '', cut = wet !== '' && !!image;
  const isFill = (a: StageAct) => a.do === 'blank' || a.do === 'fill', lastFill = shot.acts.map(isFill).lastIndexOf(true);
  const lakes = wet && !cut && lastFill >= 0 ? <path key="lakes" d={wet} fill={PAPER.sea} stroke={PAPER.ink} strokeWidth={2.4 * px} strokeLinejoin="round" /> : null;
  // the land's own drawings: over the country colours, under the water of a flood and under everything on the glass
  const live = (i: number) => f >= acts[i].on - 6 && f <= (acts[i].off ?? 1e9) + 6, land = !night && image?.land ? image.land : null;
  const room: Clear[] = !land ? [] : shot.acts.flatMap((a, i): Clear[] => {
    if (!live(i) || !('at' in a) || a.do === 'waves') return [];
    const p = scr(pj(a.at)), x = p[0] + ('dx' in a ? a.dx ?? 0 : 0), y = p[1] + ('dy' in a ? a.dy ?? 0 : 0);
    if (a.do === 'label') { const s = a.size ?? 52, w = a.text.length * s * 0.28 + 16; return [[x, y - s * 0.3, w, s * 0.55 + 6], ...(a.tag && a.dy ? [[p[0], (p[1] + y) / 2, 14, Math.abs(a.dy) / 2] as Clear] : [])]; }
    if (a.do === 'num') { const s = a.size ?? 190, n = (a.pre ?? '').length + String(a.to ?? a.text ?? '').length + (a.to !== undefined ? (a.text ?? '').length : 0); return [[x, y - s * 0.32, n * s * 0.3 + 20, s * 0.6]]; }
    if (a.do === 'mark') return [[p[0], p[1], 34, 34]];
    if (a.do === 'icon') { const s = (a.size ?? 220) * 0.45; return [[x, y, s, s]]; }
    return [];
  });
  const track: P[] = !land ? [] : shot.acts.flatMap((a, i): P[] => { if (!live(i) || (a.do !== 'route' && a.do !== 'wall')) return []; const l = a.do === 'route' ? bend(a.line.map(pj), a.bend ?? 0) : a.line.map(pj), n = 40; return Array.from({length: n + 1}, (_, q) => scr(along(l, q / n).p)); });
  const isSoil = (a: StageAct) => isFill(a) && !(a.do === 'fill' && (a.water || a.color === 'ink')), split = shot.acts.map(isSoil).lastIndexOf(true) + 1;
  const drawn = (a: StageAct, i: number) => <React.Fragment key={i}>{cut && isFill(a) ? <g clipPath={`url(#${uid}dry)`}>{ground(a, acts[i], i)}</g> : ground(a, acts[i], i)}{i === lastFill ? lakes : null}</React.Fragment>;
  const fade = shot.dusk ? smooth(seg(f, len - 10, len)) * 0.94 : 0;
  return (
    <>
      {image && !night ? <Img src={staticFile(image.href)} style={{position: 'absolute', left: 0, top: 0, width: image.w, height: image.h, transformOrigin: '0 0', transform: `translate(${(ANCHOR.x - z * fx + z * image.x).toFixed(2)}px, ${(ANCHOR.y - z * fy + z * image.y).toFixed(2)}px) scale(${z.toFixed(5)})`}} /> : null}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
        <defs><clipPath id={uid + 'land'}><path d={geom.land} /></clipPath>{shot.acts.some((x) => x.do === 'fill' && x.color === 'zone') ? <clipPath id={uid + 'sea'}><path clipRule="evenodd" d={'M-20000 -20000H20000V20000H-20000Z' + geom.land} /></clipPath> : null}{cut && lastFill >= 0 ? <clipPath id={uid + 'dry'}><path clipRule="evenodd" d={'M-20000 -20000H20000V20000H-20000Z' + wet} /></clipPath> : null}</defs>
        {image && !night ? null : <g><rect width={W} height={H} fill={night ? NIGHT.sky : PAPER.sea} /><g transform={cam}><path d={geom.land} fill={night ? '#4A4238' : PAPER.land} stroke={ink} strokeWidth={3 * px} /><path d={geom.borders} fill="none" stroke={ink} strokeWidth={2 * px} strokeDasharray={`${n1(9 * px)} ${n1(7 * px)}`} opacity={0.6} /></g></g>}
        <g transform={cam}><g clipPath={cut && lastFill >= 0 ? `url(#${uid}dry)` : undefined}>{shot.acts.map((a, i) => (land && i < split && isSoil(a) ? ground(a, acts[i], i) : null))}</g>{land ? null : shot.acts.map((a, i) => drawn(a, i))}</g>
        {land ? <Land image={image!} z={z} scr={scr} cam={cam} keep={room} line={track} /> : null}
        {land ? <g transform={cam}>{shot.acts.map((a, i) => (i >= split || !isSoil(a) ? drawn(a, i) : null))}</g> : null}
        {shot.acts.map((a, i) => (a.do === 'dots' ? glass(a, acts[i], i) : null))}
        {shot.acts.map((a, i) => (a.do === 'dots' ? null : glass(a, acts[i], i)))}
        {fade > 0 ? <rect width={W} height={H} fill={NIGHT.sky} opacity={fade} /> : null}
        {shot.wash ? <Wash u={seg(f, 0, 12)} t={t} leaving /> : null}
      </svg>
    </>
  );
};
