// Shot "flood": the same water, now from above. The wave that covered the last shot runs off the top and leaves the map;
// the sea comes in through each breach and spreads over the land until it stands everywhere it reached, while the camera
// keeps closing in. Then night falls over the map. Land, coast and water are real map geometry; the outline is approximate.
import React from 'react';
import {Img, random, staticFile} from 'remotion';
import {ANCHOR, FONT_SERIF, PAPER} from '../theme.ts';
import type {PlateGeom} from '../geo/build.ts';
import type {FloodShot, PlateImage} from '../types.ts';
import {H, NIGHT, W, mix, n1, out3, path, seg, smooth} from './kit.tsx';
import type {P} from './kit.tsx';
import {Wash} from './Storm.tsx';
import {Land} from './Land.tsx';

/** The outline with its straight edges broken up, so the water's edge reads as water and not as a drawn box. */
const ragged = (pts: P[]): P[] => pts.flatMap((a, i) => {
  const b = pts[(i + 1) % pts.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 7));
  const nx = -(b[1] - a[1]) / (d || 1), ny = (b[0] - a[0]) / (d || 1);
  return Array.from({length: n}, (_, k) => { const q = k / n, o = 11 * Math.sin(Math.PI * q) * (random('rg' + i + ':' + k) - 0.5) + 7 * Math.sin(q * 9 + i * 2) * Math.sin(Math.PI * q); return [a[0] + (b[0] - a[0]) * q + nx * o, a[1] + (b[1] - a[1]) * q + ny * o] as P; });
});

export const Flood: React.FC<{f: number; len: number; shot: FloodShot; geom: PlateGeom; image: PlateImage | null}> = ({f, len, shot, geom, image}) => {
  const t = f + 60;
  const to = geom.project(shot.look) ?? [ANCHOR.x, ANCHOR.y];
  const [z0, z1] = shot.zoom ?? [1.1, 2.2];
  const dusk = shot.dusk === false ? 0 : smooth(seg(f, len - 12, len)) * 0.88;
  const u = seg(f, 0, len);
  // one move all the way: closes in fast, then keeps drifting, then dives as night falls
  const z = Math.exp(mix(Math.log(z0), Math.log(z1), out3(u * 1.05) * 0.66 + 0.34 * u)) * (1 + 0.22 * dusk * dusk);
  const g = smooth(seg(f, 0, len * 0.55));
  const fx = mix(ANCHOR.x, to[0], g) + 14 * u, fy = mix(ANCHOR.y, to[1] + 52, g) - 10 * u;
  const cam = `translate(${n1(ANCHOR.x - z * fx)} ${n1(ANCHOR.y - z * fy)}) scale(${z.toFixed(5)})`;
  const scr = (p: P): P => [ANCHOR.x + z * (p[0] - fx), ANCHOR.y + z * (p[1] - fy)];
  const t0 = 6, t1 = len * 0.78;
  const px = 1 / z;
  const blobs = shot.breaches.map((ll, i) => {
    const c = geom.project(ll);
    if (!c) return null;
    const at = t0 + ((t1 - t0) * 0.42 * i) / Math.max(1, shot.breaches.length - 1);
    const grow = out3(seg(f, at, t1 + 6)) * 0.94 + 0.06 * seg(f, at, len);
    const R = (shot.reach ?? 62) * (0.8 + 0.5 * random('br' + i)) * grow;
    const pts: P[] = Array.from({length: 34}, (_, k) => {
      const a = (k / 34) * Math.PI * 2;
      const r = R * (1 + 0.16 * Math.sin(a * 3 + i * 2 + t * 0.03) + 0.1 * Math.sin(a * 7 - i + t * 0.05) + 0.05 * Math.sin(a * 13 + t * 0.09));
      return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    });
    return {c: c as P, at, R, d: R > 0.5 ? path(pts, true) : ''};
  }).filter((b): b is {c: P; at: number; R: number; d: string} => b !== null);
  const area = path(ragged(shot.area.map((ll) => geom.project(ll)).filter((p): p is P => p !== null)), true);
  const all = blobs.map((b) => b.d).join('');
  const [ax, ay] = to;
  const label = shot.label ? geom.project(shot.label.at) : null;
  const la = out3(seg(f, 12, 22));
  return (
    <>
      {image ? (
        <Img src={staticFile(image.href)} style={{position: 'absolute', left: 0, top: 0, width: image.w, height: image.h, transformOrigin: '0 0', transform: `translate(${(ANCHOR.x - z * fx + z * image.x).toFixed(2)}px, ${(ANCHOR.y - z * fy + z * image.y).toFixed(2)}px) scale(${z.toFixed(5)})`}} />
      ) : null}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
        <defs>
          <clipPath id="fl-land"><path d={geom.land} /></clipPath>
          <clipPath id="fl-area"><path d={area} /></clipPath>
          <clipPath id="fl-wet"><path d={all || 'M0 0'} clipRule="nonzero" /></clipPath>
        </defs>
        {image ? null : <g transform={cam}><path d={geom.land} fill={PAPER.mustard} stroke={PAPER.ink} strokeWidth={2 * px} /></g>}
        {image?.land ? <Land image={image} z={z} scr={scr} cam={cam} uid="fl" geomLand={geom.land} geomLakes={geom.lakes} keep={[...(label && shot.label ? [{p: label, n: shot.label.text.length * 17}] : []), ...(shot.names ?? []).flatMap((q) => { const p = geom.project(q.at); return p ? [{p, n: q.text.length * (q.size ?? 60) * 0.3}] : []; })].map(({p, n}) => { const [x, y] = scr(p as P); return [x, y - 16, n + 16, 40] as [number, number, number, number]; })} /> : null}
        {/* the storm pushes the sea at the coast: engraved crests running in from the north-west */}
        <g transform={cam} fill="none" stroke={PAPER.ink} strokeLinecap="round" opacity={0.75}>
          {Array.from({length: 26}, (_, i) => {
            const lane = (random('sy' + i) - 0.5) * 420, sp = (t * (1.5 + 1.2 * random('sv' + i)) + random('so' + i) * 300) % 300;
            const q = -260 + sp, bx = ax - 40 + q * 0.8 + lane * 0.5, by = ay - 30 + q * 0.62 - lane * 0.62;
            const near = Math.min(9, ...[...(label && shot.label ? [{p: label, w: shot.label.text.length * 17 + 60}] : []), ...(shot.names ?? []).flatMap((q) => { const p = geom.project(q.at); return p ? [{p, w: q.text.length * (q.size ?? 60) * 0.34 + 60}] : []; })].map((q) => Math.hypot((bx - q.p[0]) / (q.w * px), (by - q.p[1] + 20 * px) / (62 * px)))); // no wave runs through the name
            const a = Math.min(1, sp / 60, (300 - sp) / 50, (near - 1) * 3);
            return <path key={i} d={`M${n1(bx - 13)} ${n1(by + 13)}q3 -11 13 -13q3 9 14 -11`} strokeWidth={3.2 * px * 1.4} opacity={Math.max(0, a)} />;
          })}
        </g>
        <g transform={cam}>
          <g clipPath="url(#fl-land)">
            <g clipPath="url(#fl-area)">
              {blobs.map((b, i) => (b.d ? <path key={i} d={b.d} fill={PAPER.card} stroke={PAPER.card} strokeWidth={13 * px} strokeLinejoin="round" /> : null))}
              {blobs.map((b, i) => (b.d ? <path key={i} d={b.d} fill="#2B2722" /> : null))}
              {all ? (
                <g clipPath="url(#fl-wet)" fill="none" stroke={PAPER.card} strokeLinecap="round">
                  {Array.from({length: 40}, (_, i) => {
                    const y = ay - 170 + i * 9;
                    const pts: P[] = Array.from({length: 26}, (_, k) => [ax - 190 + k * 17, y + 2.6 * Math.sin(k * 0.9 + i * 1.1 - t * 0.2)] as P);
                    return <path key={i} d={path(pts)} strokeWidth={2 * px} opacity={0.62} strokeDasharray={`${n1(16 + 40 * random('wa' + i))} ${n1(7 + 18 * random('wb' + i))}`} strokeDashoffset={n1(-t * (1.1 + random('wc' + i)) - i * 31)} />;
                  })}
                </g>
              ) : null}
            </g>
            <path d={area} fill="none" />
          </g>
          <g clipPath="url(#fl-area)"><path d={geom.land} fill="none" stroke={PAPER.inkDeep} strokeWidth={3 * px} opacity={0.9 * seg(f, t0, t1)} /></g>
        </g>
        {/* each breach is struck as it opens */}
        {blobs.map((b, i) => {
          const q = f - b.at;
          if (q < 0) return null;
          const [x, y] = scr(b.c), s = 15 * (1 + 0.9 * (1 - out3(q / 7)));
          return (
            <g key={i} fill="none" strokeLinecap="round">
              {q < 18 ? <circle cx={n1(x)} cy={n1(y)} r={n1(16 + q * 5.4)} stroke={PAPER.card} strokeWidth={6} opacity={1 - q / 18} /> : null}
              <path d={`M${n1(x - s)} ${n1(y - s)}L${n1(x + s)} ${n1(y + s)}M${n1(x + s)} ${n1(y - s)}L${n1(x - s)} ${n1(y + s)}`} stroke={PAPER.inkDeep} strokeWidth={13} />
              <path d={`M${n1(x - s)} ${n1(y - s)}L${n1(x + s)} ${n1(y + s)}M${n1(x + s)} ${n1(y - s)}L${n1(x - s)} ${n1(y + s)}`} stroke={PAPER.tag} strokeWidth={6} />
            </g>
          );
        })}
        {(shot.names ?? []).map((q) => { const p0 = geom.project(q.at); if (!p0) return null; const [x, y] = scr(p0); return x > -200 && x < W + 200 ? <text key={q.text} x={n1(x)} y={n1(y)} fontFamily={FONT_SERIF} fontStyle={q.sea ? 'italic' : undefined} fontSize={q.size ?? 60} letterSpacing={q.sea ? 5 : 0} textAnchor="middle" fill={PAPER.inkDeep} stroke={PAPER.land} strokeWidth={8} strokeLinejoin="round" paintOrder="stroke" opacity={la * (1 - dusk)}>{q.text}</text> : null; })}
        {label && shot.label ? (() => { const [x, y] = scr(label); return <text x={n1(x)} y={n1(y + (1 - la) * 24)} fontFamily={FONT_SERIF} fontSize={46} letterSpacing={9} textAnchor="middle" fill={PAPER.inkDeep} stroke={PAPER.land} strokeWidth={8} strokeLinejoin="round" paintOrder="stroke" opacity={la * (1 - dusk)}>{shot.label.text}</text>; })() : null}
        {dusk > 0 ? <rect width={W} height={H} fill={NIGHT.sky} opacity={dusk} /> : null}
        <Wash u={seg(f, 0, 12)} t={t} leaving />
      </svg>
    </>
  );
};
