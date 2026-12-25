// Shot "bog": land in section beside the sea. The ground is a layer of bog on clay; dried, it gets thinner, and the farm goes
// down with it while the sea stays where it is. Heights are metres against sea level. Shot "swing": two great gates seen from
// above swing out of the banks and shut a river mouth.
import React from 'react';
import {random} from 'remotion';
import {Icon, VOX_ICON} from '../icons.tsx';
import {FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import type {BogShot, SetShot, SwingShot} from '../types.ts';
import {setCam} from './Set.tsx';
import {Boat, Cloud, H, House, Mill, Tree, W, Water, Wind, blend, clamp01, mix, n1, out3, path, seg, smooth, swell} from './kit.tsx';
import type {P} from './kit.tsx';

type Cue = (on: any, dflt: number) => number;
const SEA = '#A89F87', M = 120, SL = 900, CLAY = SL + 520; // px per metre, sea level, top of the clay

/** A man in coat and cap, 1.8 m, no face. */
const Man: React.FC<{x: number; y: number; t: number; tool?: boolean; dig?: number}> = ({x, y, t, tool, dig = 0}) => (
  <g transform={`translate(${n1(x)} ${n1(y)}) scale(1.05)`} stroke={PAPER.inkDeep} strokeWidth={5} strokeLinejoin="round">
    <path d="M-22 0L-17 -84H17L22 0H6L0 -56L-6 0Z" fill={PAPER.ink} /><path d="M-26 -78Q-28 -138 0 -142Q28 -138 26 -78Z" fill={PAPER.mustard} /><circle cy={-156} r={17} fill={PAPER.card} /><path d="M-19 -160Q-16 -181 2 -180Q18 -178 18 -164L31 -160V-156H-19Z" fill={PAPER.inkDeep} />
    {tool ? <g transform={`translate(${n1(38 + 6 * dig)} ${n1(-64 + 30 * dig)}) rotate(${n1(12 - 26 * dig)})`}><path d="M0 -74V52" strokeWidth={8} /><path d="M-15 48H15V84Q0 104 -15 84Z" fill={PAPER.card} /><path d="M-13 -76H13" strokeWidth={8} /></g> : null}
    <path d={tool ? `M20 -124L${n1(40 + 6 * dig)} ${n1(-96 + 26 * dig)}M-16 -120L${n1(34 + 6 * dig)} ${n1(-70 + 28 * dig)}` : `M22 -126L${n1(44 + 5 * Math.sin(t * 0.3))} ${n1(-92 + 6 * Math.sin(t * 0.3))}`} strokeWidth={11} strokeLinecap="round" fill="none" />
  </g>
);

export const Bog: React.FC<{f: number; len: number; shot: BogShot; cue: Cue}> = ({f, len, shot, cue}) => {
  const t = f + 60, ink = PAPER.inkDeep;
  const {cx, cy, z} = setCam({cam: shot.cam} as SetShot, cue, f);
  // the height of the field: every step goes down on its word, quickly at first
  let g = shot.g, kick = 0, dust = 0;
  for (const s of shot.steps ?? []) { const a = cue(s.on, 0), n = s.beats ?? 26, k = seg(f, a, a + n), e = s.even ? k : out3(k); g = mix(g, s.to, e); if (!s.even && f >= a) { kick = Math.max(kick, Math.exp(-(f - a) / 9)); dust = Math.max(dust, 1 - seg(f, a, a + 26)); } }
  if (shot.creep) g -= (shot.creep / 30) * f;
  const dry = shot.dryOn === undefined ? (shot.wet ? 0 : 1) : smooth(seg(f, cue(shot.dryOn, 0), cue(shot.dryOn, 0) + (shot.dryBeats ?? 34)));
  const rot = shot.rotOn === undefined ? 0 : smooth(seg(f, cue(shot.rotOn, 0), cue(shot.rotOn, 0) + 78));
  const gy = SL - g * M, top = (x: number): number => gy + 7 * Math.sin(x / 130) + 4 * Math.sin(x / 47 + 1);
  const crest = Math.min(gy, shot.dike ? SL - 96 : gy);
  const cut = (i: number): number => (shot.ditch === undefined ? 0 : shot.ditch === true ? 1 : out3(seg(f, cue(shot.ditch, 0) + i * 9, cue(shot.ditch, 0) + i * 9 + 14)));
  const DITCH = [560, 1010, 1500], hw = 54, deep = 128;
  const run = cut(0) * (g > 0.35 ? 1 : 0); // it runs off by itself only while the ditch lies above the sea
  const fillTo = gy + mix(34, deep * 0.62, smooth((g - 0.12) / 0.4)); // the ditch fills up as the field nears the sea
  const lift = shot.lift === undefined ? 0 : shot.lift === true ? 1 : seg(f, cue(shot.lift, 0) + 14, cue(shot.lift, 0) + 26);
  const millUp = shot.lift === undefined ? 0 : shot.lift === true ? 1 : out3(seg(f, cue(shot.lift, 0), cue(shot.lift, 0) + 16));
  const lv = shot.levelOn === undefined ? 0 : out3(seg(f, cue(shot.levelOn, 0), cue(shot.levelOn, 0) + 20));
  const x0 = cx - 540 / z - 80, x1 = cx + 540 / z + 80, vis = (x: number, m: number) => x > x0 - m && x < x1 + m;
  const surf: P[] = [[330, gy]];
  for (let x = 360; x <= 2100; x += 30) { const i = DITCH.findIndex((d) => Math.abs(x - d) <= hw + 15), k = i < 0 ? 0 : cut(i); if (i >= 0 && k > 0.02) { if (Math.abs(x - DITCH[i]) <= 15) surf.push([DITCH[i] - hw, top(x)], [DITCH[i] - hw * 0.62, top(x) + deep * k], [DITCH[i] + hw * 0.62, top(x) + deep * k], [DITCH[i] + hw, top(x)]); } else surf.push([x, top(x)]); }
  const bog = blend('#6F5527', '#D8BE80', dry), rows = 13, shake = 9 * kick;
  const T = `translate(${n1(540 + shake * Math.sin(f * 2.3))} ${n1(800 + shake * Math.cos(f * 2.9))}) scale(${z.toFixed(4)}) translate(${n1(-cx)} ${n1(-cy)})`;
  const farm = shot.farm !== false;
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <g transform={`translate(${n1(-0.2 * (cx - 540))} 0)`}>
        <Wind id="bgw" y0={60} y1={820} t={t} line={ink} opacity={0.2} speed={5} gap={48} />
        <circle cx={shot.sun?.[0] ?? 850} cy={shot.sun?.[1] ?? 390} r={76} fill={PAPER.mustard} stroke={ink} strokeWidth={4} />
        {((shot.sun?.[0] ?? 850) < 540 ? [[560, 380, 440, 'g3'], [60, 590, 380, 'g4']] : [[90, 330, 460, 'g1'], [620, 560, 420, 'g2']]).map(([x, y, w, s]) => <Cloud key={s as string} x={(x as number) + t * 0.9} y={y as number} w={w as number} seed={s as string} fill={PAPER.card} line={ink} />)}
      </g>
      <g transform={T}>
        {farm || millUp > 0 ? <g>{Array.from({length: 15}, (_, i) => { const x = 380 + i * 96 + 40 * random('fx' + i); return vis(x, 60) ? <g key={i} transform={`translate(${n1(x)} ${n1(gy + 6)}) scale(${(0.8 + 0.5 * random('fs' + i)).toFixed(2)})`} stroke="#857E72" strokeWidth={3.5}><path d="M0 0V-34" /><path d="M0 -112Q-17 -70 -13 -40Q0 -26 13 -40Q17 -70 0 -112Z" fill="#DCD4C1" /></g> : null; })}</g> : null}
        {/* what stands on the land goes down with it */}
        {farm && vis(1240, 200) ? <Tree x={1250} y={top(1250) + 4} s={0.95} t={t * 0.6} line={ink} seed="bgt" /> : null}
        {millUp > 0 && !shot.pump ? [[880, 0.72, 5], [1390, 0.6, 9]].map(([x, s, d], i) => <Mill key={i} x={x} y={top(x) + 6 + (1 - out3(seg(millUp, i * 0.2, 0.7 + i * 0.15))) * 420} s={s} turn={t * 2.6 + d * 11} body={PAPER.card} line={ink} sail={PAPER.mustard} />) : null}
        {farm && vis(900, 260) ? <House x={shot.lift !== undefined && !shot.pump ? 1090 : 800} y={top(800) + 5} w={230} h={136} seed="bgh" t={t} lit={0} body={PAPER.card} line={ink} roof="#B08A3A" /> : null}
        {shot.cow !== false && farm && !shot.ditch ? <g transform={`translate(505 ${n1(top(505) - 48 + 2 * Math.sin(t * 0.13))})`}><Icon name="cow" size={118} stroke={4} pal={VOX_ICON} /></g> : null}
        {shot.lift !== undefined && !shot.pump ? <Mill x={456} y={top(456) + 6 + (1 - millUp) * 460} s={0.8} turn={t * 3} body={PAPER.card} line={ink} sail={PAPER.mustard} /> : null}
        {shot.man === 'stand' ? <Man x={650} y={top(650) + 4 + (shot.sinkOn === undefined ? 0 : 56 * smooth(seg(f, cue(shot.sinkOn, 0), cue(shot.sinkOn, 0) + 40)))} t={t} /> : null}
        {/* the sea keeps its height */}
        {vis(-20, 90) ? <Boat x={mix(-70, 26, clamp01(f / Math.max(1, len)))} y={SL + 2 + swell(0, t, 12)} s={0.5} t={t} seed="bgb" fill={PAPER.ink} line={ink} hull={PAPER.tag} people={2} lamp={false} /> : null}
        {/* the clay, then the bog on it */}
        <path d={`M-1500 ${CLAY}H2200V${CLAY + 1100}H-1500Z`} fill="#EFE7D3" stroke={ink} strokeWidth={6} />
{[[190, '#E4D6AE'], [470, '#CFC3A4']].map(([d, c]) => <path key={d as number} d={path([...Array.from({length: 32}, (_, k): P => [-1500 + k * 120, CLAY + (d as number) + 16 * Math.sin(k * 0.9 + (d as number)) + 8 * Math.sin(k * 2.3)]), [2220, CLAY + 1100], [-1500, CLAY + 1100]], true)} fill={c as string} stroke={ink} strokeWidth={5} strokeLinejoin="round" />)}
        <g stroke={ink} strokeWidth={3} opacity={0.4}>{Array.from({length: 4}, (_, i) => <path key={i} d={`M-1500 ${CLAY + 40 + i * 36}H2200`} strokeDasharray={`${70 + ((i * 47) % 110)} ${22 + ((i * 29) % 40)}`} strokeDashoffset={i * 57} />)}{Array.from({length: 5}, (_, i) => <path key={'d' + i} d={`M-1500 ${CLAY + 232 + i * 44}H2200`} strokeWidth={6} strokeLinecap="round" strokeDasharray={`1 ${34 + ((i * 13) % 18)}`} strokeDashoffset={i * 21} />)}{Array.from({length: 6}, (_, i) => <path key={'l' + i} d={`M-1500 ${CLAY + 520 + i * 48}H2200`} strokeDasharray={`${40 + ((i * 37) % 60)} ${50 + ((i * 29) % 40)}`} strokeDashoffset={i * 83} />)}</g>
        <g fill={PAPER.card} stroke={ink} strokeWidth={4}>{Array.from({length: 26}, (_, i) => { const x = -300 + i * 92 + 50 * random('px' + i), y = CLAY + 250 + 190 * random('py' + i), w = 14 + 22 * random('pw' + i); return vis(x, 50) ? <path key={i} d={`M${n1(x - w)} ${n1(y + 4)}Q${n1(x - w)} ${n1(y - w * 0.8)} ${n1(x)} ${n1(y - w * 0.7)}Q${n1(x + w * 1.1)} ${n1(y - w * 0.6)} ${n1(x + w)} ${n1(y + 5)}Q${n1(x)} ${n1(y + w * 0.7)} ${n1(x - w)} ${n1(y + 4)}Z`} /> : null; })}</g>
        <path d={path([[110, CLAY], [150, SL + 60], ...(shot.dike ? [] : [[200, crest] as P, [274, crest] as P]), ...(shot.dike ? [[200, gy] as P] : []), ...surf, [2100, CLAY]], true)} fill={bog} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
        {shot.dike ? <path d={path([[120, Math.max(gy, SL - 30) + 64], [150, SL + 26], [200, crest], [274, crest], [334, gy + 3], [366, Math.max(gy, SL - 30) + 64]], true)} fill={PAPER.mustard} stroke={ink} strokeWidth={6} strokeLinejoin="round" /> : null}
        {/* the dead plants lie in layers: the same layers, closer together as it shrinks */}
        <g fill="none" strokeLinecap="round">
          {Array.from({length: rows}, (_, i) => {
            const y = mix(gy + (cut(0) > 0.5 ? deep + 22 : 30), CLAY - 14, (i + 0.4) / rows), a = 40 + 90 * random('ba' + i), b = 16 + 34 * random('bb' + i), fade = 1 - 0.55 * rot * random('bf' + i);
            return <g key={i}><path d={`M250 ${n1(y)}H2100`} stroke={ink} strokeWidth={3.2} opacity={0.55 * fade} strokeDasharray={`${n1(a)} ${n1(b + rot * 40)}`} strokeDashoffset={n1(37 * i)} />
              {Array.from({length: 13}, (_, j) => { const x = 300 + j * 138 + 90 * random('bx' + i + ':' + j); return vis(x, 40) && (i + j) % 2 === 0 ? <path key={j} d={`M${n1(x)} ${n1(y)}q12 -${n1(9 + 6 * random('bh' + i + j))} 30 -6m-22 5q4 9 16 10`} stroke={ink} strokeWidth={3} opacity={0.6 * fade} /> : null; })}</g>;
          })}
        </g>
        {/* whole dead reeds, that fall to pieces as they rot */}
        {shot.rotOn !== undefined ? <g fill="none" stroke={ink} strokeLinecap="round">{Array.from({length: 15}, (_, i) => { const x = 700 + (i % 5) * 118 + 40 * random('dx' + i), y = mix(gy + 190, CLAY - 60, (Math.floor(i / 5) + 0.5 * random('dy' + i)) / 2.6), k = clamp01(rot * 1.7 - 0.7 * random('dk' + i)); return <g key={i} transform={`translate(${n1(x)} ${n1(y)}) rotate(${n1(-16 + 32 * random('da' + i))})`}>
          {[0, 1, 2, 3].map((q) => <path key={q} d={`M${q * 21 - 42} 0h19`} strokeWidth={6 - 3 * k} transform={`translate(${n1((q - 1.5) * 9 * k)} ${n1(k * 26 * random('df' + i + q))}) rotate(${n1(k * 50 * (random('dr' + i + q) - 0.5))})`} opacity={1 - 0.75 * k} />)}
          <ellipse cx={58 + 14 * k} cy={12 * k} rx={18 * (1 - 0.55 * k)} ry={7 * (1 - 0.4 * k)} fill="#6F4A16" strokeWidth={3} opacity={1 - 0.7 * k} /><path d="M-20 0q-6 -20 -24 -24" strokeWidth={4} opacity={1 - k} /></g>; })}</g> : null}
        {dry < 0.98 ? <g fill={PAPER.card} opacity={0.75 * (1 - dry)}>{Array.from({length: 70}, (_, i) => { const x = 320 + 1700 * random('wx' + i), y = mix(gy + 40, CLAY - 20, random('wy' + i)); return vis(x, 10) ? <circle key={i} cx={n1(x + 3 * Math.sin(t * 0.1 + i))} cy={n1(y + 5 * Math.sin(t * 0.13 + i * 2))} r={n1(4 + 5 * random('wr' + i))} /> : null; })}</g> : null}
        {dry > 0.05 ? <g fill="none" stroke={ink} strokeWidth={4.5} strokeLinejoin="round" opacity={0.8 * dry}>{[430, 690, 800, 940, 1180, 1330, 1440, 1650].map((x, i) => vis(x, 40) ? <path key={i} d={`M${x} ${n1(top(x))}l${i % 2 ? 9 : -8} ${n1(26 * dry)}l${i % 2 ? -12 : 11} ${n1(28 * dry)}l6 ${n1((24 + 14 * (i % 3)) * dry)}`} /> : null)}</g> : null}
        {/* gas leaves the rotting plants */}
        {rot > 0 ? <g fill={PAPER.card} stroke={ink} strokeWidth={3}>{Array.from({length: 26}, (_, i) => { const u = ((t * (0.9 + 0.7 * random('gs' + i)) + 60 * random('gp' + i)) % 60) / 60, x = 380 + 1200 * random('gx' + i); return vis(x, 20) ? <circle key={i} cx={n1(x + 9 * Math.sin(u * 9 + i))} cy={n1(mix(CLAY - 40, gy - 90, u))} r={n1(5 + 6 * u)} opacity={rot * Math.min(1, (1 - u) * 3)} /> : null; })}</g> : null}
        {/* the surface: reeds and pools while it is wet, short grass when it is a field */}
        <g fill="none" stroke={ink} strokeLinecap="round">
          {Array.from({length: 30}, (_, i) => { const x = 350 + i * 56 + 26 * random('rx' + i), s = 1 - dry; if (!vis(x, 60) || (shot.man === 'stand' && Math.abs(x - 650) < 95) || DITCH.some((d, j) => Math.abs(d - x) < hw + 12 && cut(j) > 0.05)) return null; const h = 60 + 74 * random('rh' + i), b = 12 * Math.sin(t * 0.13 + i) + 8;
            return <g key={i}>{s > 0.02 ? <g opacity={Math.min(1, s * 1.6)}><path d={`M${n1(x)} ${n1(top(x) + 4)}q${n1(b * 0.3)} ${n1(-h * 0.6 * s)} ${n1(b)} ${n1(-h * s)}m-${n1(b)} ${n1(h * s)}q-14 ${n1(-h * 0.3)} -${n1(20 - b * 0.4)} ${n1(-h * 0.62 * s)}`} strokeWidth={4.5} /><ellipse cx={n1(x + b)} cy={n1(top(x) - h * s - 4)} rx={5.5} ry={n1(17 * s)} fill="#6F4A16" strokeWidth={3} /></g> : null}
              {dry > 0.3 ? <path d={`M${n1(x)} ${n1(top(x) + 1)}l-5 -13m5 13l1 -17m-1 17l8 -11`} strokeWidth={3.4} opacity={dry} /> : null}</g>; })}
        </g>
        {dry < 0.95 ? <g opacity={1 - dry}>{[420, 730, 980, 1260].map((x, i) => vis(x, 120) ? <g key={i}><ellipse cx={x} cy={top(x) + 7} rx={74 - i * 7} ry={11} fill={SEA} stroke={ink} strokeWidth={4} /><path d={`M${x - 34} ${n1(top(x) + 7)}h${26 + 12 * Math.sin(t * 0.1 + i)}`} stroke={PAPER.card} strokeWidth={3} /></g> : null)}</g> : null}
        {/* ditches with their water */}
        {DITCH.map((d, i) => { const k = cut(i); if (k < 0.3 || !vis(d, 90)) return null; const y = mix(top(d) + deep * k, fillTo, k), e = (yy: number) => mix(hw, hw * 0.62, clamp01((yy - top(d)) / (deep * k))); return <g key={i}><path d={path([[d - e(y), y], [d + e(y), y], [d + hw * 0.62, top(d) + deep * k], [d - hw * 0.62, top(d) + deep * k]], true)} fill={SEA} stroke={ink} strokeWidth={4} strokeLinejoin="round" /><path d={`M${n1(d - e(y) + 6)} ${n1(y + 12)}H${n1(d + e(y) - 6)}M${n1(d - e(y) + 14)} ${n1(y + 26)}H${n1(d + e(y) - 14)}`} stroke={ink} strokeWidth={2.6} opacity={0.6} strokeDasharray="22 10" strokeDashoffset={n1((run || lift ? 1 : 0) * t * 5)} /></g>; })}
        {/* the way out, through the bank: it runs while the field is higher than the sea */}
        {cut(0) > 0.4 && !shot.lift ? <g><path d={`M${560 - hw + 6} ${n1(gy + 84)}L196 ${n1(gy + 100)}`} stroke={ink} strokeWidth={34} /><path d={`M${560 - hw + 6} ${n1(gy + 84)}L196 ${n1(gy + 100)}`} stroke={SEA} strokeWidth={24} />{run > 0 ? <path d={`M500 ${n1(gy + 84)}L200 ${n1(gy + 100)}`} stroke={PAPER.card} strokeWidth={5} strokeDasharray="34 22" strokeDashoffset={n1(-t * 9)} /> : null}
          {run > 0 && gy + 100 < SL ? <g fill="none" strokeLinecap="round"><path d={`M196 ${n1(gy + 100)}Q130 ${n1(gy + 104)} 112 ${n1(SL + 6)}`} stroke={ink} strokeWidth={34} /><path d={`M196 ${n1(gy + 100)}Q130 ${n1(gy + 104)} 112 ${n1(SL + 6)}`} stroke={SEA} strokeWidth={25} /><path d={`M196 ${n1(gy + 100)}Q130 ${n1(gy + 104)} 112 ${n1(SL + 6)}`} stroke={PAPER.card} strokeWidth={5} strokeDasharray="30 18" strokeDashoffset={n1(-t * 10)} /></g> : null}</g> : null}
        {/* lifted over the dike by mills, later by a pump */}
        {lift > 0 ? <g fill="none" strokeLinejoin="round" opacity={lift}>{([[ink, 38, ''], [SEA, 28, ''], [PAPER.card, 5, '34 20']] as [string, number, string][]).map(([c, w, dash], i) => <path key={i} d={`M${n1(560 - hw + 4)} ${n1(gy + 70)}H372L330 ${n1(crest - 24)}H190L118 ${SL + 10}`} stroke={c} strokeWidth={w} strokeDasharray={dash || undefined} strokeDashoffset={n1(-t * 9)} />)}</g> : null}
        {shot.pump ? <g transform={`translate(418 ${n1(gy + 8 + 1.6 * Math.sin(t * 1.9))})`} stroke={ink} strokeWidth={5} strokeLinejoin="round"><path d="M-58 0V-104H58V0Z" fill={PAPER.card} /><path d="M-68 -104H68L56 -132H-56Z" fill="#B08A3A" /><path d="M-34 0V-58H4V0Z" fill={PAPER.ink} /><g transform={`translate(32 -62) rotate(${n1(t * 14)})`}><circle r={18} fill={PAPER.tag} /><path d="M-18 0H18M0 -18V18" strokeWidth={4} /></g></g> : null}
        {vis(-400, 600) ? <Water id="bgsea" x0={Math.max(-1500, x0 - 40)} x1={152} top={(x) => SL + swell(x, t, shot.rough ? 26 : 12)} bottom={CLAY + 60} t={t} fill={SEA} line={ink} gap={32} rows={18} speed={3.4} lineOpacity={0.5} /> : null}
        {/* the sea bed climbs to the shore */}
        {vis(-400, 600) ? <path d={path([[-1500, CLAY - 96], [-900, CLAY - 74], [-420, CLAY - 52], [-120, CLAY - 6], [60, CLAY + 34], [154, CLAY + 62], [154, CLAY + 66], [-1500, CLAY + 66]], true)} fill="#EFE7D3" /> : null}
        {vis(-400, 600) ? <path d={path([[-1500, CLAY - 96], [-900, CLAY - 74], [-420, CLAY - 52], [-120, CLAY - 6], [60, CLAY + 34], [154, CLAY + 62]])} fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" /> : null}
        {/* an iron post driven into the clay when the field was new: it does not move */}
        {shot.post === undefined ? null : <g stroke={ink} strokeWidth={5}><path d={`M626 ${CLAY + 60}V${n1(SL - shot.post * M)}H652V${CLAY + 60}Z`} fill={PAPER.card} />{Array.from({length: 14}, (_, i) => { const y = SL - shot.post! * M + 30 + i * 36; return y < gy - 6 ? <path key={i} d={`M626 ${n1(y)}h${i % 2 ? 26 : 15}`} strokeWidth={4} /> : null; })}<path d={`M618 ${n1(SL - shot.post * M)}h42`} strokeWidth={9} /></g>}
{shot.man === 'spade' ? <g transform="translate(1330 0) scale(-1 1)"><Man x={650} y={top(680) + 4} t={t} tool dig={0.5 + 0.5 * Math.sin(t * 0.42)} /></g> : null}
        {shot.man && shot.sinkOn !== undefined ? <ellipse cx={650} cy={top(650) + 12} rx={62 + 5 * Math.sin(t * 0.3)} ry={15} fill={SEA} stroke={ink} strokeWidth={4} /> : null}
        {dust > 0 ? <g fill="none" stroke={ink} strokeWidth={5} strokeLinecap="round" opacity={dust * 0.8}>{Array.from({length: 12}, (_, i) => { const x = 380 + i * 118; return vis(x, 60) ? <path key={i} d={`M${n1(x - 20 - 24 * (1 - dust))} ${n1(top(x) - 18 - 34 * (1 - dust))}q-16 -14 -34 -6m74 ${n1(6)}q16 -14 34 -6`} /> : null; })}</g> : null}
        {lv > 0 ? <g opacity={lv}><path d={`M152 ${SL}H${n1(mix(152, 2100, lv))}`} stroke={ink} strokeWidth={7} strokeDasharray="34 20" strokeDashoffset={n1(-f * 1.2)} /><path d={`M${shot.levelX ?? 480} ${SL - 74}h262v58h-262z`} fill={PAPER.paper} opacity={0.86} /><text x={(shot.levelX ?? 480) + 131} y={SL - 30} fontFamily={FONT_TYPE} fontSize={46} textAnchor="middle" fill={ink}>sea level</text></g> : null}
      </g>
      {shot.tag && f >= cue(shot.tagOn, 0) ? (() => { const q = f - cue(shot.tagOn, 0), w = shot.tag.length * 58 + 70, s0 = Math.max(1.02, Math.min(1.5, 1010 / w)), s = q < 9 ? s0 - (s0 - 1) * out3(q / 9) : 1; return <g transform={`translate(540 340) rotate(-2) scale(${s.toFixed(3)})`} opacity={Math.min(1, q / 3 + 0.2)}><path d={`M${-w / 2} -66H${w / 2}V56H${-w / 2}Z`} fill={PAPER.tag} stroke={ink} strokeWidth={6} /><text y={30} fontFamily={FONT_SERIF} fontWeight={700} fontSize={92} textAnchor="middle" fill={ink}>{shot.tag}</text></g>; })() : null}
    </g>
  );
};

/** Two gates as long as towers, seen from above. `closeOn`: they swing out of the banks. `riseOn`: the sea climbs behind them. */
export const Swing: React.FC<{f: number; len: number; shot: SwingShot; cue: Cue}> = ({f, len, shot, cue}) => {
  const t = f + 40, ink = PAPER.inkDeep, a = cue(shot.closeOn, len * 0.3), shut = smooth(seg(f, a, a + (shot.beats ?? 46))), up = smooth(seg(f, cue(shot.riseOn, len * 0.6), cue(shot.riseOn, len * 0.6) + 40));
  const R = 560, py = 1130, z = mix(1.02, 1.16, smooth(seg(f, 0, len))) , wide = 34 * up;
  const pt = (r: number, d: number): P => [100 + r * Math.sin((d * Math.PI) / 180), py - r * Math.cos((d * Math.PI) / 180)];
  const arc = (r: number, d0: number, d1: number): P[] => Array.from({length: 13}, (_, i) => pt(r, mix(d0, d1, i / 12)));
  const gate = (
    <g transform={`rotate(${n1(-53 * (1 - shut))} 100 ${py})`} stroke={ink} strokeLinejoin="round">
      {[14, 33, 51].map((d) => <g key={d}><path d={path([pt(40, d), pt(R - 40, d)])} strokeWidth={26} /><path d={path([pt(40, d), pt(R - 40, d)])} stroke={PAPER.card} strokeWidth={15} /></g>)}
      <path d={path(Array.from({length: 9}, (_, i) => pt(120 + i * 50, i % 2 ? 14 + (i > 4 ? 0 : 6) : 33)))} fill="none" strokeWidth={6} /><path d={path(Array.from({length: 9}, (_, i) => pt(120 + i * 50, i % 2 ? 51 - (i > 4 ? 0 : 6) : 33)))} fill="none" strokeWidth={6} />
      <path d={path([...arc(R + 28, 12.4, 51.6), ...arc(R - 44, 51.6, 12.4)], true)} fill={PAPER.card} strokeWidth={7} />
      {Array.from({length: 11}, (_, i) => <path key={i} d={path([pt(R - 40, 15 + i * 3.4), pt(R + 24, 15 + i * 3.4)])} strokeWidth={3.4} opacity={0.7} />)}
    </g>
  );
  const bank = (s: number) => { const e = (y: number) => 230 - (y < 760 ? wide * smooth((760 - y) / 200) : 0) + 7 * Math.sin(y / 70 + s); const pts: P[] = []; for (let y = -200; y <= 2100; y += 40) pts.push([e(y), y]); return path([[-400, -200], ...pts, [-400, 2100]], true); };
  const half = (s: number) => (
    <g>
      <path d={bank(s)} fill={PAPER.mustard} stroke={PAPER.card} strokeWidth={26} strokeLinejoin="round" /><path d={bank(s)} fill={PAPER.mustard} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
      <g stroke={PAPER.hatch} strokeWidth={3} opacity={0.5}>{Array.from({length: 40}, (_, i) => <path key={i} d={`M-300 ${i * 56 - 100}L170 ${i * 56 - 240}`} strokeDasharray={`${50 + ((i * 41) % 60)} 26`} />)}</g>
      {/* the dock the gate waits in */}
      <path d={path([...arc(R + 62, -44, 20), ...arc(R - 84, 20, -44)], true)} fill={SEA} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
      <circle cx={100} cy={py} r={66} fill="#E2D5B2" stroke={ink} strokeWidth={7} />
      {gate}
      <circle cx={100} cy={py} r={34} fill={PAPER.tag} stroke={ink} strokeWidth={7} />
    </g>
  );
  const nameK = shot.name ? out3(seg(f, cue(shot.nameOn, 10), cue(shot.nameOn, 10) + 9)) : 0;
  return (
    <g>
      <rect width={W} height={H} fill={SEA} />
      <g transform={`translate(540 ${n1(mix(900, 860, smooth(seg(f, 0, len))))}) scale(${z.toFixed(4)}) translate(-540 -860)`}>
        {/* the river lies still, the sea does not */}
        <g fill="none" stroke={ink} strokeLinecap="round">{Array.from({length: 30}, (_, i) => { const y = 830 + i * 44; return <path key={i} d={`M150 ${n1(y + 3 * Math.sin(t * 0.06 + i))}H930`} strokeWidth={2.6} opacity={0.42} strokeDasharray={`${70 + ((i * 53) % 120)} ${40 + ((i * 31) % 60)}`} strokeDashoffset={n1(-t * 0.8 + i * 47)} />; })}</g>
        <rect x={-200} y={-300} width={1500} height={1060} fill={blend(SEA, '#6E6653', 0.75 * up)} opacity={up} />
        <g fill="none" stroke={blend(ink, PAPER.card, smooth((up - 0.15) / 0.6))} strokeLinecap="round">{Array.from({length: 26}, (_, i) => { const y = ((i * 41 + t * (2.4 + 2 * up)) % 1060) - 320, amp = 8 + 15 * up, pts: P[] = []; for (let x = 150 - wide; x <= 930 + wide; x += 26) { const q = shut > 0.9 ? 804 - 200 * Math.abs(x - 540) / 310 : 900; if (y + 14 < q) pts.push([x, y + amp * Math.sin(x / 46 + i * 1.3 + t * 0.12)]); } return pts.length > 1 ? <path key={i} d={path(pts)} strokeWidth={3 + 2.6 * up} opacity={0.5 + 0.3 * up} strokeDasharray={`${90 + ((i * 67) % 130)} ${26 + ((i * 29) % 40)}`} strokeDashoffset={n1(-i * 61)} /> : null; })}</g>
        {half(0)}
        <g transform="translate(1080 0) scale(-1 1)">{half(2)}</g>
        {/* spray where the sea meets the closed gates */}
        {up > 0.1 && shut > 0.95 ? <g fill={PAPER.card} opacity={up}>{Array.from({length: 46}, (_, i) => { const u = (t * 0.07 + random('su' + i)) % 1, x = 240 + 600 * random('sx' + i), y0 = 800 - 195 * Math.abs(x - 540) / 310 - 34; return <circle key={i} cx={n1(x + 12 * Math.sin(i))} cy={n1(y0 - 64 * Math.sin(Math.PI * u))} r={n1(3 + 6 * (1 - u))} />; })}</g> : null}
      </g>
      {nameK > 0 ? <g transform={`translate(540 ${n1(mix(180, 300, nameK))})`} opacity={nameK}><path d={`M${-shot.name!.length * 24 - 40} -52H${shot.name!.length * 24 + 40}V42H${-shot.name!.length * 24 - 40}Z`} fill={PAPER.tag} stroke={ink} strokeWidth={5} /><text y={20} fontFamily={FONT_SERIF} fontSize={76} textAnchor="middle" fill={ink}>{shot.name}</text></g> : null}
    </g>
  );
};
