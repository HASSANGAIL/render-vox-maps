// Drawing kit of the motion scenes: engraved water, wind, houses, mills, lanterns, boats, all as plain SVG in one
// 1080x1920 picture, in the approved palette only (cream paper, ink, mustard). Every part is a function of time:
// `t` is in 30 fps beats, so nothing here can stand still by accident.
import React from 'react';
import {random} from 'remotion';
import {PAPER} from '../theme.ts';

export const W = 1080;
export const H = 1920;
/** Night turns the paper round: ink ground, cream engraving, mustard light. Same three inks as the map. */
export const NIGHT = {sky: '#1F1C19', body: '#38322B', line: PAPER.paper, water: '#4A443A', earth: '#4A3714', dike: '#B98722'} as const;
export type P = [number, number];
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { const x = clamp01(t); return x * x * x * (x * (x * 6 - 15) + 10); };
export const out3 = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
/** Progress of [a, b] at t. */
export const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-6, b - a));
export const n1 = (v: number): string => v.toFixed(1);
export const path = (pts: P[], close = false): string => 'M' + pts.map((p) => n1(p[0]) + ' ' + n1(p[1])).join('L') + (close ? 'Z' : '');

/** Height of the sea at x: three waves of different length running the same way, so it never repeats visibly. */
export const swell = (x: number, t: number, amp: number): number =>
  amp * (0.6 * Math.sin(x / 88 - t * 0.17) + 0.3 * Math.sin(x / 37 - t * 0.29 + 1.3) + 0.22 * Math.sin(x / 19 - t * 0.41 + 0.4));

/** A body of water with an engraved, running surface. `top(x)` = surface height. */
export const Water: React.FC<{
  id: string; x0: number; x1: number; top: (x: number) => number; bottom: number; t: number; fill: string; line: string;
  gap?: number; rows?: number; lineOpacity?: number; foam?: boolean; opacity?: number; step?: number; speed?: number;
}> = ({id, x0, x1, top, bottom, t, fill, line, gap = 26, rows, lineOpacity = 0.6, foam = true, opacity = 1, step = 22, speed = 2.6}) => {
  const xs: number[] = [];
  for (let x = x0; x < x1; x += step) xs.push(x);
  xs.push(x1);
  const surf = xs.map((x) => [x, top(x)] as P);
  const avg = mean(surf);
  const n = rows ?? Math.min(40, Math.ceil((bottom - Math.min(...surf.map((p) => p[1]))) / gap));
  return (
    <g opacity={opacity}>
      <path d={path([...surf, [x1, bottom], [x0, bottom]], true)} fill={fill} />
      <g fill="none" stroke={line} strokeLinecap="round">
        {Array.from({length: n}, (_, i) => {
          const k = Math.exp(-i / 7);
          const row = xs.map((x, j) => [x, surf[j][1] * k + (1 - k) * avg + 12 + (i + 1) * gap + 3 * Math.sin(x / 60 + i * 1.7 - t * 0.12)] as P);
          if (row[0][1] > bottom && row[row.length - 1][1] > bottom) return null;
          const a = 70 + random(id + 'a' + i) * 150, b = 14 + random(id + 'b' + i) * 60, c = 24 + random(id + 'c' + i) * 80;
          return <path key={i} d={path(row)} strokeWidth={i < 3 ? 3 : 2.2} opacity={lineOpacity * (0.45 + 0.55 * k)} strokeDasharray={`${n1(a)} ${n1(b)} ${n1(c)} ${n1(b * 0.6)}`} strokeDashoffset={n1(-t * speed * (0.6 + 0.8 * random(id + 's' + i)) + random(id + 'o' + i) * 400)} />;
        })}
        {foam ? <path d={path(surf)} strokeWidth={6} /> : null}
      </g>
    </g>
  );
};
const mean = (pts: P[]): number => pts.reduce((s, p) => s + p[1], 0) / pts.length;

/** Wind you can see: long engraved strokes running across the sky. */
export const Wind: React.FC<{id: string; y0: number; y1: number; t: number; line: string; opacity?: number; speed?: number; gap?: number; x0?: number; x1?: number}> = ({id, y0, y1, t, line, opacity = 0.3, speed = 16, gap = 30, x0 = -900, x1 = 2200}) => (
  <g fill="none" stroke={line} strokeLinecap="round" opacity={opacity}>
    {Array.from({length: Math.floor((y1 - y0) / gap)}, (_, i) => {
      const y = y0 + i * gap + random(id + 'y' + i) * 10;
      const pts: P[] = [];
      for (let x = x0; x <= x1; x += 60) pts.push([x, y + 9 * Math.sin(x / 170 + i * 0.9 - t * 0.05)]);
      const a = 120 + random(id + 'a' + i) * 330, b = 60 + random(id + 'b' + i) * 220;
      return <path key={i} d={path(pts)} strokeWidth={1.6 + 1.6 * random(id + 'w' + i)} strokeDasharray={`${n1(a)} ${n1(b)}`} strokeDashoffset={n1(-t * speed * (0.7 + 0.6 * random(id + 's' + i)) + 900 * random(id + 'o' + i))} />;
    })}
  </g>
);

/** Driving sleet: short slanted strokes that wrap round the frame. */
export const Sleet: React.FC<{id: string; t: number; n?: number; line: string; opacity?: number}> = ({id, t, n = 90, line, opacity = 0.55}) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const sp = 0.8 + 0.7 * random(id + 'v' + i), L = 26 + 34 * random(id + 'l' + i);
    const x = ((random(id + 'x' + i) * 1500 + t * 34 * sp) % 1500) - 200, y = ((random(id + 'y' + i) * 2100 + t * 21 * sp) % 2100) - 100;
    d += `M${n1(x)} ${n1(y)}l${n1(L)} ${n1(L * 0.62)}`;
  }
  return <path d={d} stroke={line} strokeWidth={2.6} strokeLinecap="round" opacity={opacity} fill="none" />;
};

/** Storm cloud: overlapping puffs under one outline, engraved on the lee side. (x, y) = left end of its flat base. */
export const Cloud: React.FC<{x: number; y: number; w: number; seed: string; fill: string; line: string}> = ({x, y, w, seed, fill, line}) => {
  const n = 6;
  const puffs = Array.from({length: n}, (_, i) => {
    const k = (i + 0.5) / n, r = w * (0.075 + 0.085 * Math.sin(k * Math.PI)) * (0.85 + 0.35 * random(seed + i));
    return {cx: x + w * (0.1 + 0.8 * k), cy: y - r * 0.72, r};
  });
  const base = `M${n1(x)} ${n1(y)}Q${n1(x + w * 0.5)} ${n1(y + w * 0.07)} ${n1(x + w)} ${n1(y)}Q${n1(x + w * 0.96)} ${n1(y - w * 0.09)} ${n1(x + w * 0.8)} ${n1(y - w * 0.07)}H${n1(x + w * 0.2)}Q${n1(x + w * 0.04)} ${n1(y - w * 0.09)} ${n1(x)} ${n1(y)}Z`;
  return (
    <g>
      <g fill={line} stroke={line} strokeWidth={8}>{puffs.map((p, i) => <circle key={i} cx={n1(p.cx)} cy={n1(p.cy)} r={n1(p.r)} />)}<path d={base} /></g>
      <g fill={fill}>{puffs.map((p, i) => <circle key={i} cx={n1(p.cx)} cy={n1(p.cy)} r={n1(p.r)} />)}<path d={base} /></g>
      <g fill="none" stroke={line} strokeWidth={2.2} strokeLinecap="round" opacity={0.6}>
        {puffs.map((p, i) => [0.82, 0.62, 0.42].map((q) => <path key={i + ':' + q} d={`M${n1(p.cx - p.r * q * 0.2)} ${n1(p.cy - p.r * q)}A${n1(p.r * q)} ${n1(p.r * q)} 0 0 1 ${n1(p.cx + p.r * q)} ${n1(p.cy + p.r * 0.1)}`} />))}
      </g>
    </g>
  );
};

type HouseP = {x: number; y: number; w: number; h: number; seed: string; t: number; lit: number; body: string; line: string; roof?: string; smoke?: boolean};
/** Farmhouse with a steep tiled roof, two windows and a smoking chimney. `lit` 0-1 = light in the windows. y = ground. */
export const House: React.FC<HouseP> = ({x, y, w, h, seed, t, lit, body, line, roof = '#4A2F12', smoke = true}) => {
  const rh = h * 0.72, fl = 0.86 + 0.14 * Math.sin(t * 0.5 + random(seed) * 9) * Math.sin(t * 0.23);
  const win = (wx: number) => (
    <g key={wx}>
      {lit > 0 ? <circle cx={x + wx} cy={y - h * 0.42} r={w * 0.26 * fl} fill={PAPER.tag} opacity={0.2 * lit} /> : null}
      <rect x={x + wx - w * 0.085} y={y - h * 0.62} width={w * 0.17} height={h * 0.38} fill={lit > 0.02 ? PAPER.tag : '#14110F'} fillOpacity={lit > 0.02 ? 0.35 + 0.65 * lit * fl : 1} stroke={line} strokeWidth={3} />
      <path d={`M${n1(x + wx)} ${n1(y - h * 0.62)}V${n1(y - h * 0.24)}`} stroke={body} strokeWidth={3} />
    </g>
  );
  const cx = x + w * 0.26, cy = y - h - rh * 0.72;
  return (
    <g strokeLinejoin="round">
      {smoke ? (
        <g fill="none" stroke={line} strokeLinecap="round" opacity={0.55}>
          {[0, 1, 2].map((i) => {
            const pts: P[] = [];
            for (let k = 0; k <= 9; k++) pts.push([cx + k * 24 + i * 8, cy - 22 - k * (7 - i * 2) + (k + 1) * 2.2 * Math.sin(k * 0.9 - t * 0.42 + i * 2)]);
            return <path key={i} d={path(pts)} strokeWidth={5 - i} strokeDasharray="60 16" strokeDashoffset={n1(-t * 5)} />;
          })}
        </g>
      ) : null}
      <rect x={cx - w * 0.05} y={cy - 18} width={w * 0.1} height={rh * 0.6} fill={body} stroke={line} strokeWidth={3} />
      <rect x={x - w / 2} y={y - h} width={w} height={h} fill={body} stroke={line} strokeWidth={4} />
      <path d={path([[x - w * 0.58, y - h], [x - w * 0.4, y - h - rh], [x + w * 0.4, y - h - rh], [x + w * 0.58, y - h]], true)} fill={roof} stroke={line} strokeWidth={4} />
      <path d={[0.2, 0.4, 0.6, 0.8].map((k) => `M${n1(x - w * (0.58 - 0.18 * k))} ${n1(y - h - rh * k)}H${n1(x + w * (0.58 - 0.18 * k))}`).join('')} stroke={line} strokeWidth={1.8} strokeDasharray="14 7" opacity={0.6} fill="none" />
      {win(-w * 0.24)}
      {win(w * 0.24)}
    </g>
  );
};

/** Tower windmill; the sails turn with `turn` degrees. y = ground. */
export const Mill: React.FC<{x: number; y: number; s: number; turn: number; body: string; line: string; sail: string}> = ({x, y, s, turn, body, line, sail}) => (
  <g transform={`translate(${n1(x)} ${n1(y)}) scale(${s.toFixed(3)})`} strokeLinejoin="round">
    <path d="M-70 0L-44 -260H44L70 0Z" fill={body} stroke={line} strokeWidth={5} />
    <path d="M-62 -80H62M-55 -150H55M-49 -215H49" stroke={line} strokeWidth={2.4} strokeDasharray="16 8" opacity={0.6} />
    <path d="M-52 -258Q-44 -318 0 -322Q44 -318 52 -258Z" fill="#4A2F12" stroke={line} strokeWidth={5} />
    <rect x={-13} y={-52} width={26} height={52} fill="#14110F" stroke={line} strokeWidth={3} />
    <g transform={`translate(0 -286) rotate(${turn.toFixed(2)})`}>
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 0V-232" stroke={line} strokeWidth={9} />
          <path d="M0 -44H46V-228H0Z" fill={sail} fillOpacity={0.9} stroke={line} strokeWidth={3.4} />
          <path d="M0 -80H46M0 -117H46M0 -154H46M0 -191H46M23 -44V-228" stroke={line} strokeWidth={2.2} opacity={0.8} />
        </g>
      ))}
      <circle r={14} fill={PAPER.tag} stroke={line} strokeWidth={4} />
    </g>
  </g>
);

/** Bare tree bent by the wind. */
export const Tree: React.FC<{x: number; y: number; s: number; t: number; line: string; seed: string}> = ({x, y, s, t, line, seed}) => {
  const b = 18 + 7 * Math.sin(t * 0.33 + random(seed) * 6) + 4 * Math.sin(t * 0.71);
  const q = (h: number) => b * (h / 200) * (h / 200) * 2.2;
  const br = [[90, 60, -40], [110, 74, 46], [140, 60, -34], [160, 66, 44], [185, 48, -20], [200, 52, 30]];
  return (
    <g transform={`translate(${n1(x)} ${n1(y)}) scale(${s})`} fill="none" stroke={line} strokeLinecap="round">
      <path d={`M0 0Q${n1(q(80))} -100 ${n1(q(210))} -210`} strokeWidth={11} />
      {br.map(([h, l, dx], i) => <path key={i} d={`M${n1(q(h))} ${-h}q${n1(dx * 0.4 + b * 0.3)} ${-l * 0.6} ${n1(dx + b)} ${-l}m${n1(-dx * 0.4)} ${l * 0.45}q${n1(dx * 0.2 + b * 0.4)} -8 ${n1(dx * 0.5 + b * 0.9)} -34`} strokeWidth={5} />)}
    </g>
  );
};

/** Storm lantern, 1 unit = radius of its light seen from far. Flame flickers; `on` 0-1. */
export const Lantern: React.FC<{x: number; y: number; r: number; t: number; on: number; seed: string; line: string}> = ({x, y, r, t, on, seed, line}) => {
  const f = 1 + 0.1 * Math.sin(t * 0.55 + random(seed) * 9) + 0.06 * Math.sin(t * 1.3);
  return (
    <g transform={`translate(${n1(x)} ${n1(y)}) scale(${r.toFixed(3)})`} strokeLinejoin="round" strokeLinecap="round">
      <circle r={2.1 * f} fill={PAPER.tag} opacity={0.12 * on} />
      <circle r={1.5 * f} fill={PAPER.tag} opacity={0.16 * on} />
      <g stroke={line} strokeWidth={0.06} fill="none">
        <path d="M-0.5 -0.86Q0 -1.75 0.5 -0.86" />
        <path d="M-0.42 -0.72H0.42L0.3 -1H-0.3Z" fill="#4A2F12" />
        <path d="M-0.42 -0.72Q-0.72 0 -0.42 0.62H0.42Q0.72 0 0.42 -0.72Z" fill={PAPER.tag} fillOpacity={0.22 + 0.4 * on} />
        <path d="M-0.56 0.62H0.56V0.9H-0.56Z" fill="#4A2F12" />
        <path d="M-0.6 -0.05H0.6" opacity={0.7} />
      </g>
      {on > 0.02 ? (
        <g transform={`translate(0 0.55) scale(${(0.9 + 0.1 * f) * Math.min(1, on * 1.4)} ${f * on})`}>
          <path d="M0 0Q-0.34 -0.22 -0.12 -0.62Q0.02 -0.78 0.02 -1Q0.36 -0.6 0.26 -0.24Q0.2 -0.02 0 0Z" fill={PAPER.tag} stroke={PAPER.card} strokeWidth={0.05} />
        </g>
      ) : null}
    </g>
  );
};

/** Two #RRGGBB colours mixed: a fade of the picture takes its lines and letters with it. */
export const blend = (a: string, b: string, k: number): string => '#' + [1, 3, 5].map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp01(k))).toString(16).padStart(2, '0')).join('');

/** A row of fence posts, half sunk, leaning in the wind. `first`: the number of the first post, so a row that follows the camera keeps every post itself. */
export const Fence: React.FC<{x0: number; n: number; gap: number; y: number; h: number; line: string; fill: string; seed: string; first?: number}> = ({x0, n, gap, y, h, line, fill, seed, first = 0}) => {
  const top = (i: number): P => [x0 + i * gap + 14 * (random(seed + (first + i)) - 0.5) * 2, y - h * (0.85 + 0.3 * random(seed + 'h' + (first + i)))];
  return (
    <g stroke={line} strokeWidth={5} strokeLinejoin="round" fill={fill}>
      {[0.28, 0.62].map((k) => <path key={k} d={path(Array.from({length: n}, (_, i) => { const [tx, ty] = top(i); return [tx, ty + h * k] as P; }))} fill="none" strokeWidth={12} />)}
      {Array.from({length: n}, (_, i) => { const [tx, ty] = top(i), bx = x0 + i * gap; return <path key={i} d={path([[tx - 15, ty], [tx + 11, ty - 9], [bx + 17, y], [bx - 17, y]], true)} />; })}
    </g>
  );
};

/** One seated person in coat and cap, back or side view: a silhouette, never a face. */
const Rower: React.FC<{x: number; lean: number; s?: number; fill: string; line: string}> = ({x, lean, s = 1, fill, line}) => (
  <g transform={`translate(${n1(x)} -30) scale(${s}) rotate(${n1(lean)})`} strokeLinejoin="round">
    <path d="M-24 8Q-28 -46 -12 -62H12Q28 -46 24 8Z" fill={fill} stroke={line} strokeWidth={3} />
    <circle cy={-80} r={17} fill={fill} stroke={line} strokeWidth={3} />
    <path d="M-19 -84Q-16 -104 2 -103Q18 -101 18 -87L31 -84V-80H-19Z" fill={line} />
  </g>
);

/** Rowing boat going right: hull, people, one pair of oars that really pull, a lantern on the bow. (x, y) = waterline amidships. */
export const Boat: React.FC<{x: number; y: number; s: number; t: number; seed: string; fill: string; line: string; hull: string; people?: number; lamp?: boolean; /** Only the lantern, for drawing it over the night. */ lampOnly?: boolean; /** Light of the lantern, 0-1. */ glow?: number}> = ({x, y, s, t, seed, fill, line, hull, people = 4, lamp = true, lampOnly = false, glow = 1}) => {
  const ph = random(seed) * 6.3, st = t * 0.21 + ph;
  const bob = 7 * Math.sin(t * 0.13 + ph), tilt = 2.6 * Math.sin(t * 0.13 + ph + 1);
  const oar = 34 * Math.sin(st), dip = Math.cos(st) > 0 ? 1 : 0.25;
  return (
    <g transform={`translate(${n1(x)} ${n1(y + bob * s)}) scale(${s.toFixed(3)}) rotate(${tilt.toFixed(2)})`} strokeLinejoin="round" strokeLinecap="round">
      {lamp ? <g opacity={glow}><circle cx={176} cy={-78} r={n1(46 * (0.5 + 0.5 * glow))} fill={PAPER.tag} opacity={0.22} /><path d="M176 -18V-60" stroke={line} strokeWidth={5} /><circle cx={176} cy={-74} r={13} fill={PAPER.tag} stroke={line} strokeWidth={4} /></g> : null}
      {lampOnly ? null : (
        <>
      {Array.from({length: people}, (_, i) => (
        <Rower key={i} x={-112 + i * (224 / Math.max(1, people - 1)) * 0.92} lean={i === 1 ? 14 * Math.sin(st) : 2.5 * Math.sin(t * 0.1 + i * 2 + ph)} s={0.86 + 0.24 * random(seed + 'p' + i)} fill={fill} line={line} />
      ))}
      <path d="M-196 -34Q-176 40 -110 44H112Q176 40 210 -44Q120 -22 0 -22T-196 -34Z" fill={hull} stroke={line} strokeWidth={5} />
      <path d="M-182 -8Q-80 8 0 8T196 -14" fill="none" stroke={line} strokeWidth={2.6} opacity={0.7} />
      <g transform={`translate(-34 -20) rotate(${n1(oar)})`}>
        <path d="M0 -34V96" stroke={line} strokeWidth={8} />
        <path d="M-11 92H11L8 134H-8Z" fill={line} opacity={dip} />
      </g>
      <path d={`M-236 46q-46 ${n1(6 + 4 * Math.sin(st))} -110 4M-226 62q-60 10 -150 2M214 40q26 10 58 4`} fill="none" stroke={line} strokeWidth={4} opacity={0.65} />
        </>
      )}
    </g>
  );
};

/** A name is whole or it is not there: a tag slides back inside the picture, a plain name fades out before the edge cuts it.
 *  Gives the x to draw at and the opacity to multiply with. */
export const whole = (x: number, w: number, tag?: boolean): [number, number] => {
  const m = 26, lo = w / 2 + m, hi = W - w / 2 - m;
  if (lo >= hi) return [540, 1];
  if (tag) { const q = Math.min(hi, Math.max(lo, x)); return [q, clamp01((260 - Math.abs(x - q)) / 90)]; }
  return [x, clamp01(1 - Math.max(lo - 14 - x, x - hi - 14) / 46)];
};
