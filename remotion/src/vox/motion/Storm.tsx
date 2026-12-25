// Shot "storm": a winter night behind the dike, one unbroken camera move. The village under the storm, a whip to the
// dike with the sea standing higher than the land behind it, the dike gives way on its word, and the camera runs with the
// water into the village until a wave covers the frame (the next shot opens under that same wave).
import React from 'react';
import {random} from 'remotion';
import {FONT_SERIF, PAPER} from '../theme.ts';
import {Cloud, Fence, H, House, Mill, NIGHT, Sleet, Tree, W, Water, Wind, clamp01, mix, n1, out3, path, seg, smooth, swell} from './kit.tsx';
import type {P} from './kit.tsx';

const SEA = 920, LAND = 1130, CREST = 838;
/** The horizon sits low in the 9:16 frame: everything is drawn round y 1000 and set down here. */
const CY = 1130;

/** The wave that wipes from one shot to the next. `u` 0-1: rises from the bottom edge until it covers the frame. `leaving`: its tail runs off the top. */
export const Wash: React.FC<{u: number; t: number; leaving?: boolean}> = ({u, t, leaving}) => {
  if (leaving ? u >= 1 : u <= 0) return null;
  const e = mix(H + 160, -200, leaving ? out3(u) : u * u * (3 - 2 * u));
  const xs = Array.from({length: 28}, (_, i) => (i * (W + 80)) / 27 - 40);
  const edge = xs.map((x) => [x, e + 46 * Math.sin(x / 120 + t * 0.5) + 22 * Math.sin(x / 47 - t * 0.8)] as P);
  const far = leaving ? -300 : H + 40;
  return (
    <g>
      <path d={path([...edge, [W + 40, far], [-40, far]], true)} fill={NIGHT.water} />
      <g fill="none" stroke={NIGHT.line} strokeLinecap="round">
        {Array.from({length: 48}, (_, i) => e + (leaving ? -1 : 1) * (34 + i * 44)).map((y0, i) => y0 < -90 || y0 > H + 90 ? null : (
          <path key={i} d={path(edge.map(([x, y]) => [x, y + (leaving ? -1 : 1) * (34 + i * 44) + 8 * Math.sin(x / 70 + i)] as P))} strokeWidth={3} opacity={0.2 + 0.45 * Math.exp(-i / 9)} strokeDasharray={`${90 + ((i * 53) % 130)} ${24 + ((i * 31) % 50)}`} strokeDashoffset={n1(-t * 9 - i * 60)} />
        ))}
        <path d={path(edge)} strokeWidth={16} />
      </g>
      <g fill={NIGHT.line}>
        {Array.from({length: 46}, (_, i) => {
          const x = random('wx' + i) * W, y = e + (leaving ? 1 : -1) * (10 + 90 * random('wy' + i) * (0.6 + 0.4 * Math.sin(t * 0.6 + i)));
          return <circle key={i} cx={n1(x)} cy={n1(y + 46 * Math.sin(x / 120 + t * 0.5))} r={n1(4 + 10 * random('wr' + i))} />;
        })}
      </g>
    </g>
  );
};

/** f = beats since the shot began; `breakAt` = beat the dike gives way; `len` = beats the shot lasts; `dateAt` = beat of the year. */
export const Storm: React.FC<{f: number; len: number; breakAt: number; date?: string; dateAt: number}> = ({f, len, breakAt, date, dateAt}) => {
  const t = f + 40; // the storm is already blowing on the first frame
  const b = f - breakAt; // beats since the break
  const washIn = seg(f, len - 13, len - 0.5);
  // camera: slow push over the village, whip left to the dike just before it breaks, then right with the water
  const w0 = breakAt - 19, w1 = breakAt - 3;
  const pan = smooth(seg(f, w0, w1)), run = smooth(seg(f, breakAt + 5, len + 4));
  const cam = mix(mix(130, 20, seg(f, 0, w0)), -850, pan) + run * 800;
  const z = mix(1.04, 1.34, smooth(seg(f, -14, w0 + 6))) + 0.08 * pan - 0.12 * run;
  const kick = b > 0 ? Math.exp(-b / 9) : 0;
  const sx = kick * 20 * Math.sin(b * 2.3), sy = kick * 26 * Math.sin(b * 3.1 + 1);
  const L = (p: number) => `translate(${n1(540 + sx * p)} ${n1(1000 + (CY - 1000) * Math.min(1, p) + sy * p)}) scale(${(1 + (z - 1) * p).toFixed(4)}) translate(${n1(-540 - cam * p)} -1000)`;

  // anything well outside the frame is not drawn at all
  const seen = (x: number, p: number, half: number): boolean => { const k = 1 + (z - 1) * p, q = 540 + k * (x - 540 - cam * p); return q > -half * k - 60 && q < W + half * k + 60; };

  const gone = out3(seg(b, 0, 9)); // how far the crest has fallen
  const jag = (k: string) => 26 * (random('jag' + k) - 0.5) * gone;
  const dikeTop: P[] = [[-540, 1230], [-352 - gone * 60, CREST + gone * 118], [-322 + jag('a'), CREST + gone * 150], [-296, CREST + gone * (200 + jag('b'))], [-250, CREST + gone * (236 + jag('c'))], [-206, CREST + gone * (226 + jag('d'))], [-176, CREST + gone * 250], [30, LAND]];
  // water in the polder: a bore whose front runs right while the level behind it climbs
  const front = b > 2 ? -170 + 1500 * Math.pow(clamp01((b - 2) / 40), 0.78) : -9999;
  const level = LAND - 170 * out3(seg(b, 4, 52));
  const top = (x: number): number => {
    const d = front - x;
    if (d <= 0) return LAND + 6;
    const bore = 74 * Math.exp(-Math.pow((d - 70) / 80, 2));
    const jet = x < 60 ? mix(SEA + 24, level, smooth(seg(x, -400, 60))) : level;
    const y = mix(LAND + 6, jet - bore, clamp01(d / 46)) + swell(x, t * 1.5, 13);
    return x < -150 ? mix(seaTop(x), y, smooth(seg(x, -400, -150))) : y; // one surface with the sea, no step
  };
  const houses: {x: number; w: number; h: number}[] = [{x: 250, w: 150, h: 92}, {x: 450, w: 176, h: 106}, {x: 960, w: 168, h: 98}, {x: 1180, w: 150, h: 90}];
  const lit = (x: number, h: number) => (b > 0 && front > x + 40 ? 1 - clamp01((LAND - h * 0.3 - top(x)) / 34) : 1);
  const seaTop = (x: number) => SEA + swell(x, t, 34) + (b > 0 ? 26 * out3(b / 30) * clamp01((x + 700) / 400) : 0);
  const beat = (t * 0.17) % 6.283; // a wave breaks on the dike once per swell
  return (
    <g>
      <rect width={W} height={H} fill={NIGHT.sky} />
      <g transform={L(0.12)}>
        <circle cx={850} cy={440} r={96} fill={PAPER.card} fillOpacity={0.92} />
        <path d="M780 410q40 -30 70 6t60 -10M790 470q30 16 64 -4M860 490q30 20 60 -10M800 380q20 -20 44 -14" fill="none" stroke={PAPER.ink} strokeWidth={3} opacity={0.5} />
      </g>
      <g transform={L(0.18)}>
        <Wind id="far" y0={60} y1={900} t={t} line={NIGHT.line} opacity={0.26} speed={13} gap={34} />
      </g>
      <g transform={L(0.28)}>
        {[[-820, 560, 860, 'c1', 5.2], [-120, 330, 640, 'c2', 6.4], [430, 640, 900, 'c3', 4.6], [1050, 300, 620, 'c4', 5.8], [-1500, 380, 700, 'c5', 6]].map(([x, y, w, s, v]) => {
          const cx = (x as number) + (v as number) * t * 0.8 - 200, cw = w as number;
          return seen(cx + cw / 2, 0.28, cw / 2) ? <Cloud key={s as string} x={cx} y={y as number} w={cw} seed={s as string} fill={NIGHT.body} line={NIGHT.line} /> : null;
        })}
      </g>
      {date ? (
        <g transform={L(0.2)}>
          {[...date].map((ch, i) => {
            const a = out3(seg(f, dateAt + i * 2.2, dateAt + i * 2.2 + 9));
            return a > 0 ? <text key={i} x={n1(166 + i * 112 + 1000 * Math.pow(seg(f, w0 + (3 - i) * 1.5, w0 + 15 + (3 - i) * 1.5), 2))} y={n1(478 + (1 - a) * 90 + 5 * Math.sin(t * 0.12 + i))} fontFamily={FONT_SERIF} fontWeight={700} fontSize={196} textAnchor="middle" fill={PAPER.tag} opacity={a * (1 - seg(f, w0 + 2 + (3 - i) * 1.5, w0 + 9 + (3 - i) * 1.5))}>{ch}</text> : null;
          })}
        </g>
      ) : null}
      <g transform={L(0.62)}>
        <path d="M-1200 1110H2400V1400H-1200Z" fill="#2A2520" />
        <path d="M-1200 1108H2400" stroke={NIGHT.line} strokeWidth={3} opacity={0.6} />
        {[60, 700, 860, 1420].map((x, i) => !seen(x, 0.62, 80) ? null : <House key={i} x={x} y={1112} w={86} h={50} seed={'far' + i} t={t} lit={b > 24 ? 1 - clamp01((b - 24) / 10) : 1} body={NIGHT.body} line={NIGHT.line} smoke={false} />)}
        {[-20, 330, 1080].map((x, i) => !seen(x, 0.62, 90) ? null : <Tree key={i} x={x} y={1112} s={0.5} t={t} line={NIGHT.line} seed={'ft' + i} />)}
      </g>
      <g transform={L(1)}>
        {seen(700, 1, 330) ? <Mill x={700} y={LAND + 4} s={1.22} turn={t * 3.6} body={NIGHT.body} line={NIGHT.line} sail="#8C6A24" /> : null}
        {([[330, 0.9, 't1'], [1090, 1.05, 't2']] as [number, number, string][]).map(([x, s, k]) => (seen(x, 1, 170) ? <Tree key={k} x={x} y={LAND} s={s} t={t} line={NIGHT.line} seed={k} /> : null))}
        {houses.map((h, i) => !seen(h.x, 1, 330) ? null : <House key={i} x={h.x} y={LAND + 4} w={h.w} h={h.h} seed={'h' + i} t={t} lit={lit(h.x, h.h)} body={NIGHT.body} line={NIGHT.line} smoke={!(b > 0 && front > h.x)} />)}
        <Water id="sea" x0={-1400} x1={b > 2 ? -400 : -180} top={seaTop} bottom={1960} t={t} fill={NIGHT.water} line={NIGHT.line} speed={4} />
        {/* the polder: earth in section, below the level of the sea */}
        <path d={path([[-540, 1230], [30, LAND], [2400, LAND], [2400, 2000], [-900, 2000]], true)} fill={NIGHT.earth} stroke={NIGHT.line} strokeWidth={5} />
        <g stroke={PAPER.tag} strokeWidth={3} opacity={0.4} fill="none">
          {Array.from({length: 13}, (_, i) => <path key={i} d={`M-700 ${1168 + i * i * 4.4 + i * 14}Q700 ${1154 + i * i * 4.4 + i * 16} 2400 ${1168 + i * i * 4.4 + i * 14}`} strokeDasharray={`${60 + ((i * 47) % 90)} ${16 + ((i * 29) % 30)}`} strokeDashoffset={i * 40} />)}
        </g>
        {/* the ditch: windows and storm light broken up in moving water */}
        <path d="M120 1196H2400V1262H60Z" fill={NIGHT.sky} stroke={NIGHT.line} strokeWidth={3} />
        {houses.filter((h) => seen(h.x, 1, 120)).map((h, i) => [-0.24, 0.24].map((k) => {
          const l = lit(h.x, h.h);
          return l > 0 ? <path key={i + ':' + k} d={Array.from({length: 4}, (_, q) => `M${n1(h.x + h.w * k - 17 + 9 * Math.sin(t * 0.5 + q * 1.9 + i))} ${1206 + q * 15}h${n1(30 - q * 4)}`).join('')} stroke={PAPER.tag} strokeWidth={8} strokeLinecap="round" opacity={0.85 * l} /> : null;
        }))}
        <path d={Array.from({length: 26}, (_, i) => `M${130 + i * 88 + 14 * Math.sin(t * 0.3 + i)} ${1212 + (i % 3) * 17}h${24 + (i % 4) * 12}`).join('')} stroke={NIGHT.line} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        <path d={path(dikeTop, true)} fill={PAPER.tag} stroke={NIGHT.line} strokeWidth={6} strokeLinejoin="round" />
        <g stroke={PAPER.hatch} strokeWidth={4} opacity={0.7 * (1 - seg(b, 0, 3))}>
          {Array.from({length: 11}, (_, i) => { const x = -440 + i * 42; const y0 = Math.max(CREST + 30 + gone * (x > -330 && x < -170 ? 240 : 10), x < -352 ? 1230 - (x + 540) * 2.08 : x > -176 ? CREST + (x + 176) * 1.42 + 30 : 0); return <path key={i} d={`M${x} ${n1(y0 + 14)}v${n1(Math.max(8, 1190 - y0))}`} />; })}
        </g>
        {/* the bore */}
        {b > 2 ? (
          <g>
            <Water id="bore" x0={-640} x1={Math.max(-600, Math.min(1500, front))} top={top} bottom={LAND + 10 + 400 * out3(seg(b, 5, 34))} t={t} fill={NIGHT.water} line={NIGHT.line} gap={22} rows={26} speed={13} step={16} opacity={0.96} />
            <g fill={NIGHT.line}>
              {Array.from({length: 34}, (_, i) => {
                const lag = random('fl' + i) * 190, x = front - lag, y = top(x) - 6 - 56 * random('fy' + i) * Math.exp(-lag / 110) * (0.6 + 0.4 * Math.sin(t * 0.9 + i * 2));
                return x > -260 ? <circle key={i} cx={n1(x)} cy={n1(y)} r={n1(5 + 12 * random('fr' + i))} /> : null;
              })}
            </g>
          </g>
        ) : null}
        {/* clods of the crest, thrown with the water */}
        {b > 0 ? Array.from({length: 13}, (_, i) => {
          const q = b, vx = 9 + 19 * random('cv' + i), vy = -(9 + 15 * random('cu' + i)), x = -352 + 176 * ((i + 0.5) / 13) + vx * q, y = CREST + 16 + 60 * random('cy' + i) + vy * q + 0.92 * q * q, s = 15 + 24 * random('cs' + i);
          return y < LAND + 30 ? <path key={i} transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(q * (12 + 22 * random('ca' + i)))})`} d={`M${-s} ${-s * 0.4}L${s * 0.1} ${-s}L${s} ${-s * 0.2}L${s * 0.5} ${s * 0.8}L${-s * 0.7} ${s * 0.6}Z`} fill={i % 3 ? PAPER.tag : NIGHT.dike} stroke={NIGHT.line} strokeWidth={4} strokeLinejoin="round" /> : null;
        }) : null}
        {/* spray over the crest: every swell before the break, a plume after it */}
        <g fill={NIGHT.line}>
          {Array.from({length: 40}, (_, i) => {
            const life = 20, q = b > 0 ? (t * 1.0 + i * 3.1) % life : ((beat / 6.283) * 37 + random('sp' + i) * 6) % 37;
            if (q > life) return null;
            const vx = (b > 0 ? 10 : 5) + 9 * random('sv' + i), vy = -(b > 0 ? 17 : 13) * (0.5 + 0.7 * random('su' + i));
            const x = (b > 0 ? -290 : -372) + vx * q, y = (b > 0 ? CREST + 70 : CREST + 24) + vy * q + 0.95 * q * q * 0.8;
            return y < (b > 0 ? LAND : CREST + 90) ? <circle key={i} cx={n1(x)} cy={n1(y)} r={n1((3 + 7 * random('sr' + i)) * (1 - q / life / 1.6))} /> : null;
          })}
        </g>
      </g>
      <g transform={L(1.45)}>
        {/* fence and reeds in front of the lens */}
        <Fence x0={-1100} n={26} gap={128} y={1440} h={150} line={NIGHT.line} fill={NIGHT.body} seed="fe" />
        <g stroke={PAPER.inkDeep} strokeWidth={12} strokeLinecap="round" fill="none">
          {Array.from({length: 74}, (_, i) => { const x = -1100 + i * 46 + 30 * random('rx' + i), h = 130 + 150 * random('rh' + i), k = 40 + 26 * Math.sin(t * 0.3 + i * 0.7); return <path key={i} d={`M${n1(x)} 1480q${n1(k * 0.3)} ${n1(-h * 0.6)} ${n1(k)} ${n1(-h)}`} />; })}
        </g>
        <path d={path([...Array.from({length: 101}, (_, i): P => [-1400 + i * 40, 1448 + 16 * Math.sin(i * 0.55) + 22 * random('gr' + i)]), [2600, 2300], [-1400, 2300]], true)} fill="#2E230F" stroke={NIGHT.line} strokeWidth={4} strokeLinejoin="round" />
        <g stroke={PAPER.tag} strokeWidth={3} opacity={0.35} fill="none">{Array.from({length: 12}, (_, i) => <path key={i} d={`M-1400 ${1500 + i * 34 + (i * 17) % 13}H2600`} strokeDasharray={`${50 + ((i * 47) % 90)} ${40 + ((i * 29) % 60)}`} strokeDashoffset={i * 63} />)}</g>
      </g>
      <Sleet id="sl" t={t} line={NIGHT.line} />
      <Wash u={washIn} t={t} />
    </g>
  );
};
