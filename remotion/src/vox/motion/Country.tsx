// Shot "oneIn": a chance made visible. It opens on one lantern, pulls back until the lights have the shape of the country
// (one light per `of` people-chances, spaced so that exactly `of` fit on the land), one of them trembles, and the land
// takes its colour. The sea runs at the coast the whole time.
import React from 'react';
import {random} from 'remotion';
import {ANCHOR, FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import type {PlateGeom} from '../geo/build.ts';
import type {OneInShot} from '../types.ts';
import {H, Lantern, NIGHT, W, mix, n1, out3, path, seg, smooth, blend} from './kit.tsx';
import type {P} from './kit.tsx';

/** A map path in screen px, cut to the frame (a country zoomed far past the frame is thousands of px of nothing). */
export const onGlass = (d: string, z: number, fx: number, fy: number, m = 60): string => {
  let out = '';
  for (const ring of d.split('M').slice(1)) {
    const v = ring.replace(/[LZ]/g, ' ').trim().split(/[\s,]+/).map(Number);
    let pts: P[] = [];
    for (let i = 0; i + 1 < v.length; i += 2) pts.push([ANCHOR.x + z * (v[i] - fx), ANCHOR.y + z * (v[i + 1] - fy)]);
    for (const [ax, lim, sg] of [[0, -m, 1], [0, W + m, -1], [1, -m, 1], [1, H + m, -1]] as const) {
      const next: P[] = [], inside = (p: P) => (p[ax] - lim) * sg >= 0;
      pts.forEach((b, i) => { const a = pts[(i + pts.length - 1) % pts.length], ia = inside(a), ib = inside(b); if (ia !== ib) { const k = (lim - a[ax]) / (b[ax] - a[ax]); next.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } if (ib) next.push(b); });
      pts = next;
      if (!pts.length) break;
    }
    if (pts.length > 2) out += path(pts, true);
  }
  return out;
};

export const OneIn: React.FC<{f: number; len: number; shot: OneInShot; geom: PlateGeom; backAt: number; oneAt: number; endAt: number; landPx: number}> = ({f, len, shot, geom, backAt, oneAt, endAt, landPx}) => {
  const t = f + 30, d = geom.regionPath(shot.region);
  const hero = (geom.project(shot.hero) ?? [ANCHOR.x, ANCHOR.y]) as P, mid = (geom.project(shot.look) ?? hero) as P;
  const cell = Math.sqrt(landPx / shot.of); // map px between lights: exactly `of` of them on the land
  const Z0 = 250 / cell, Z1 = shot.zoom ?? 1.25;
  const back = seg(f, 6, backAt), k = 0.5 - 0.5 * Math.cos(Math.PI * back);
  const z = Math.exp(mix(Math.log(Z0), Math.log(Z1), k)) * (1 + 0.0009 * Math.max(0, f - backAt));
  const pull = 1 - Math.log(z / Z1) / Math.log(Z0 / Z1), w = Math.pow(Math.max(0, Math.min(1, pull)), 5);
  const fx = mix(hero[0], mid[0], w), fy = mix(hero[1], mid[1], w);
  const scr = (p: P): P => [ANCHOR.x + z * (p[0] - fx), ANCHOR.y + z * (p[1] - fy)];
  const glass = onGlass(d, z, fx, fy) || 'M0 0';
  const part = shot.poly ? shot.poly.map((p) => geom.project(p)).filter(Boolean).map((p) => scr(p as P)) : null;
  const lit = part ? path(part) + 'Z' : null; // the lit part of the land, on the glass
  const s = cell * z; // light spacing on screen
  const lamps: React.ReactNode[] = []; let dots = '', halo = '';
  if (s > 13) {
    const nx = Math.ceil(W / 2 / s) + 1, ny = Math.ceil(H / 2 / s) + 2;
    for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) {
      const id = i + ':' + j, me = i === 0 && j === 0;
      const p = scr([hero[0] + (i + (me ? 0 : 0.36 * (random('ox' + id) - 0.5))) * cell, hero[1] + (j + (me ? 0 : 0.36 * (random('oy' + id) - 0.5))) * cell]);
      if (p[0] < -s || p[0] > W + s || p[1] < -s || p[1] > H + s) continue;
      const tw = 1 + 0.14 * Math.sin(f * 0.33 + random('ot' + id) * 20);
      if (s > 64) lamps.push(<Lantern key={id} x={p[0]} y={p[1]} r={s * 0.24} t={f} on={(me ? out3(seg(f, -4, 6)) : out3(seg(f, 5 + ((i * 7 + j * 5) % 7 + 7) % 7, 16 + ((i * 7 + j * 5) % 7 + 7) % 7))) * tw} seed={'O' + id} line={NIGHT.line} />);
      else { const r = s * 0.2 * tw; dots += `M${n1(p[0] - r)} ${n1(p[1])}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0`; const q = r * 2; halo += `M${n1(p[0] - q)} ${n1(p[1])}a${n1(q)} ${n1(q)} 0 1 0 ${n1(2 * q)} 0a${n1(q)} ${n1(q)} 0 1 0 ${n1(-2 * q)} 0`; }
    }
  }
  const fine = smooth(seg(-Math.log(s), -Math.log(19), -Math.log(13))); // single lights melt into one field of light
  const one = out3(seg(f, oneAt - 4, oneAt + 7)), [hx, hy] = scr(hero), dim = 0.5 + 0.5 * Math.sin(f * 0.9);
  const day = smooth(seg(f, endAt, endAt + 22));
  const txt = `1 in ${String(shot.of).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const col = blend(NIGHT.line, PAPER.inkDeep, day);
  return (
    <g>
      <rect width={W} height={H} fill={NIGHT.sky} />
      {day > 0 ? <rect width={W} height={H} fill={PAPER.sea} opacity={day} /> : null}
      <defs>{lit ? <clipPath id="oi-part"><path d={lit} /></clipPath> : null}<clipPath id="oi-land" clipPath={lit ? 'url(#oi-part)' : undefined}><path d={glass} /></clipPath></defs>
      {/* the neighbours: land too, darker than the country and lighter than the sea */}
      {w > 0.001 ? <path d={onGlass(geom.land, z, fx, fy)} fill={blend('#3B352D', PAPER.land, day)} stroke={col} strokeWidth={2.5} strokeOpacity={0.55} strokeLinejoin="round" opacity={w} /> : null}
      {/* the sea keeps running at the coast */}
      <g fill="none" stroke={col} strokeLinecap="round" opacity={w * 0.8}>
        {Array.from({length: 44}, (_, i) => { const sp = (t * (2 + 1.6 * random('ov' + i)) + 900 * random('op' + i)) % 900, x = -260 + sp + 40, y = 640 + 1000 * random('oq' + i) - sp * 0.15; return x < 560 - 0.28 * (y - 300) ? <path key={i} d={`M${n1(x - 17)} ${n1(y + 9)}q7 -19 18 -18q6 12 19 -12`} strokeWidth={5} opacity={Math.min(1, sp / 90, 1)} /> : null; })}
      </g>
      <g clipPath={w > 0.001 ? 'url(#oi-land)' : undefined} opacity={1 - day}>
        <path d={halo} fill={PAPER.tag} opacity={0.2 * (1 - fine)} /><path d={dots} fill={PAPER.tag} opacity={1 - fine} />
        {lamps}
      </g>
      {fine > 0 ? (
        <g opacity={fine}>
          {lit ? <path d={glass} fill={PAPER.card} fillOpacity={mix(0.42, 1, day)} stroke={col} strokeWidth={4} strokeLinejoin="round" /> : null}
          <g clipPath={lit ? 'url(#oi-part)' : undefined}><path d={glass} fill={blend(PAPER.tag, PAPER.mustard, day)} fillOpacity={mix(0.84, 1, day)} stroke={col} strokeWidth={4} strokeLinejoin="round" /></g>
          {/* light travels over the field, so it stays alive */}
          <g clipPath="url(#oi-land)" fill={PAPER.card} opacity={1 - day}>{Array.from({length: 420}, (_, i) => { const a = Math.max(0, Math.sin(f * 0.16 + random('zs' + i) * 40)); return a > 0.2 ? <circle key={i} cx={n1(W * random('zx' + i))} cy={n1(200 + 1150 * random('zy' + i))} r={n1(4.4 * a)} opacity={0.75 * a} /> : null; })}</g>
        </g>
      ) : null}
      {one > 0 ? (
        <g opacity={1 - day}>
          <circle cx={n1(hx)} cy={n1(hy)} r={n1(mix(150, 62, one))} fill={NIGHT.sky} fillOpacity={0.9} stroke={PAPER.card} strokeWidth={7} opacity={one} />
          <Lantern x={hx} y={hy} r={25} t={f} on={0.15 + 0.85 * dim} seed="Ohero" line={PAPER.card} />
        </g>
      ) : null}
      {one > 0 ? <g transform={`translate(540 ${n1(300 + (1 - one) * 40)})`} opacity={one}>
        <text fontFamily={FONT_SERIF} fontWeight={700} fontSize={150} textAnchor="middle" fill={blend(PAPER.card, PAPER.inkDeep, day)}>{txt}</text>
        {shot.unit ? <text y={76} fontFamily={FONT_TYPE} fontSize={52} textAnchor="middle" fill={blend(PAPER.tag, PAPER.inkDeep, day)}>{shot.unit}</text> : null}
      </g> : null}
      {len < 0 ? <path d={path([[0, 0]])} /> : null}
    </g>
  );
};
