// Shots of things being built and used: "ride" (along a dam to the horizon), "gates" (a storm barrier going up while the
// years run), "wonders" (seven works on their shelves), "cities" (the wall grows where more is at stake).
import React from 'react';
import {TileCount} from './TileCount.tsx';
import {random} from 'remotion';
import {FONT_SERIF, PAPER} from '../theme.ts';
import {Boat, Cloud, H, House, Tree, W, Water, Wind, mix, n1, out3, path, seg, smooth, swell} from './kit.tsx';
import type {P} from './kit.tsx';
import {SEA_DAY} from './Dike.tsx';

const INK = PAPER.inkDeep;
const big = (s: number, x: number, y: number, txt: string, o = 1, extra: object = {}) => <text x={n1(x)} y={n1(y)} fontFamily={FONT_SERIF} fontWeight={700} fontSize={s} textAnchor="middle" fill={INK} opacity={o} {...extra}>{txt}</text>;

/** Straight along the dam: rough sea on one side, still lake on the other, distance stones flying past. */
export const Ride: React.FC<{f: number; len: number; stone?: string; stoneAt: number; to: number; unit: string; from: number; end: number}> = ({f, len, stone, stoneAt, to, unit, from, end}) => {
  const HY = 760, t = f + 10;
  const sway = 26 * Math.sin(f * 0.035), vx = 540 + sway;
  const run = f * 0.115 + 0.0009 * f * f; // stones passed
  const at = (d: number) => ({y: HY + 520 / d, s: 1 / d}); // d = distance ahead
  const X = (x: number, d: number) => vx + (x - sway * 0.4) / d;
  const strip = (x0: number, x1: number, fill: string, w = 5) => <path d={path([[vx, HY], [vx, HY], [X(x1, 0.38), HY + 520 / 0.38], [X(x0, 0.38), HY + 520 / 0.38]] as P[], true)} fill={fill} stroke={INK} strokeWidth={w} strokeLinejoin="round" />;
  const u = seg(f, from, end), v = Math.round(to * (1 - Math.pow(1 - u, 2)));
  const near = Array.from({length: 13}, (_, i) => Math.ceil(run) + i - run + 0.24).reverse();
  const shore = smooth(seg(f, end - 6, len));
  const sd = 9 / Math.max(0.55, 0.6 + (f - (stoneAt - 34)) * 0.13 + Math.pow(Math.max(0, f - stoneAt - 14) * 0.13, 2.2));
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <Wind id="rd" y0={60} y1={700} t={t} line={INK} opacity={0.26} speed={6} gap={42} />
      <circle cx={820 - f * 0.4} cy={430} r={96} fill={PAPER.mustard} stroke={INK} strokeWidth={4} />
      <Cloud x={-160 + f * 1.1} y={470} w={520} seed="rc1" fill={PAPER.card} line={INK} />
      <Cloud x={560 + f * 0.7} y={620} w={360} seed="rc2" fill={PAPER.card} line={INK} />
      {/* the far shore comes up out of the water */}
      <path d={`M-20 ${HY}Q260 ${n1(HY - 26 - 40 * shore)} 540 ${n1(HY - 20 - 44 * shore)}T1100 ${HY}Z`} fill={PAPER.mustard} stroke={INK} strokeWidth={4} />
      <rect x={-20} y={HY} width={1120} height={1200} fill={SEA_DAY} />
      <rect x={vx} y={HY} width={1120} height={1200} fill={PAPER.card} />
      {/* sea: broken crests that rush by; lake: long flat lines */}
      <g fill="none" stroke={INK} strokeLinecap="round">
        {Array.from({length: 74}, (_, i) => {
          const d = ((random('ra' + i) * 9 - run * 0.9) % 9 + 9) % 9 * 0.62 + 0.36, x = -340 - 1500 * random('rb' + i) * 1.6, p = at(d), xx = X(x, d);
          const l = 90 * p.s; return xx > -120 ? <path key={i} d={`M${n1(xx - l)} ${n1(p.y + 8 * p.s * Math.sin(t * 0.4 + i))}q${n1(l * 0.5)} ${n1(-34 * p.s)} ${n1(l)} 0q${n1(l * 0.5)} ${n1(24 * p.s)} ${n1(l)} 0`} strokeWidth={n1(Math.max(1.6, 6 * p.s))} opacity={0.75} /> : null;
        })}
        {Array.from({length: 46}, (_, i) => {
          const d = ((random('rc' + i) * 9 - run * 0.9) % 9 + 9) % 9 * 0.62 + 0.36, x = 340 + 1500 * random('rd' + i) * 1.6, p = at(d), xx = X(x, d);
          return xx < W + 40 ? <path key={i} d={`M${n1(xx)} ${n1(p.y)}h${n1(210 * p.s)}`} strokeWidth={n1(Math.max(1.4, 4 * p.s))} opacity={0.4} /> : null;
        })}
      </g>
      {strip(-330, 330, PAPER.tag)}
      {strip(-150, 230, '#8d8576')}
      {/* stone courses on the sea side, lane marks, distance stones */}
      {near.map((d, i) => {
        const p = at(d); if (d < 0.3) return null;
        return (
          <g key={i} stroke={INK}>
            <path d={`M${n1(X(-330, d))} ${n1(p.y)}L${n1(X(-150, d))} ${n1(p.y)}M${n1(X(-330, d + 0.5))} ${n1(at(d + 0.5).y)}L${n1(X(-150, d + 0.5))} ${n1(at(d + 0.5).y)}`} strokeWidth={n1(5 * p.s)} opacity={0.6} />
            <path d={path([[X(32, d), p.y], [X(48, d), p.y], [X(48, d + 0.42), at(d + 0.42).y], [X(32, d + 0.42), at(d + 0.42).y]] as P[], true)} fill={PAPER.card} strokeWidth={0} />
            <path d={path([[X(262, d), p.y], [X(262, d), p.y - 84 * p.s], [X(284, d), p.y - 102 * p.s], [X(306, d), p.y - 84 * p.s], [X(306, d), p.y]] as P[], true)} fill={PAPER.card} strokeWidth={n1(Math.max(1.5, 5 * p.s))} strokeLinejoin="round" />
          </g>
        );
      })}
      {/* spray where the sea meets the dam */}
      <g fill={PAPER.card} stroke={INK} strokeWidth={2}>
        {Array.from({length: 26}, (_, i) => { const d = ((random('sa' + i) * 6 - run * 0.9) % 6 + 6) % 6 * 0.6 + 0.42, p = at(d), q = (t * 0.8 + i * 5) % 15; return <circle key={i} cx={n1(X(-350 + 50 * random('sb' + i), d))} cy={n1(p.y - (q * 13 - q * q * 0.9) * p.s)} r={n1((5 + 9 * random('sc' + i)) * p.s)} />; })}
      </g>
      {/* the year on a stone at the roadside: it comes up the road and passes */}
      {stone && sd > 0.36 && sd < 12 ? (() => { const p = at(sd), x = X(-250, sd); return (
        <g transform={`translate(${n1(x)} ${n1(p.y)}) scale(${p.s.toFixed(3)})`}>
          <path d="M-150 0V-210Q-150 -300 0 -300T150 -210V0Z" fill={PAPER.card} stroke={INK} strokeWidth={9} strokeLinejoin="round" />
          <path d="M-126 -14V-206Q-126 -276 0 -276T126 -206V-14Z" fill="none" stroke={INK} strokeWidth={3} />
          {big(112, 0, -112, stone)}
        </g>
      ); })() : null}
      {/* the lorry we follow */}
      <g transform={`translate(${n1(X(112, 1.5))} ${n1(at(1.5).y + 3 * Math.sin(f * 0.9))}) scale(0.66)`} stroke={INK} strokeWidth={7} strokeLinejoin="round">
        <path d="M-92 -34V-250H92V-34Z" fill={PAPER.mustard} /><path d="M0 -250V-34M-92 -146H92" strokeWidth={4} />
        <path d="M-100 -34H100V-8H-100Z" fill={PAPER.ink} /><path d="M-84 -8V22H-44V-8M44 -8V22H84V-8" fill={INK} />
      </g>
      {/* the length: painted across the road, it runs with us */}
      {f >= from - 2 ? <g transform={`translate(${n1(vx)} 640)`} opacity={out3(seg(f, from - 2, from + 5))}>
        <path d="M-236 -188H236V26H-236Z" fill={PAPER.card} stroke={INK} strokeWidth={7} /><path d="M-150 26V120M150 26V120" stroke={INK} strokeWidth={11} />
        {big(148, 0, -32, `${v} ${unit}`)}
      </g> : null}
    </g>
  );
};

/** One bay of the storm barrier: pier, sill, gate. `p` pier built 0-1, `g` gate lowered 0-1. x = left edge of the pier. */
const Bay: React.FC<{x: number; p: number; g: number; i: number; top: number; sea: number}> = ({x, p, g, i, top, sea}) => {
  const y = mix(sea + 380, top, out3(p));
  return (
    <g stroke={INK} strokeWidth={5} strokeLinejoin="round">
      {g > 0 ? <g>
        <path d={`M${x + 62} ${n1(mix(top - 60, sea - 74, g))}h176v250h-176Z`} fill={PAPER.tag} />
        <path d={[34, 74, 114, 154, 194].map((o) => `M${x + 62} ${n1(mix(top - 60, sea - 74, g) + o)}h176`).join('') + `M${x + 106} ${n1(mix(top - 60, sea - 74, g))}v250M${x + 194} ${n1(mix(top - 60, sea - 74, g))}v250`} strokeWidth={3.4} opacity={0.7} fill="none" />
      </g> : null}
      {p > 0 ? <g>
        <path d={`M${x} ${n1(y)}h62v${n1(sea + 420 - y)}h-62Z`} fill={PAPER.card} />
        <path d={`M${x - 12} ${n1(y)}h86v-26h-86ZM${x + 10} ${n1(y - 26)}v-60h42v60`} fill={i % 2 ? PAPER.mustard : PAPER.card} />
        <path d={`M${x + 16} ${n1(y + 30)}v${n1(Math.max(4, sea - y - 40))}M${x + 40} ${n1(y + 60)}v${n1(Math.max(4, sea - y - 90))}`} strokeWidth={3} strokeDasharray="34 14" opacity={0.6} />
      </g> : null}
    </g>
  );
};

export const Gates: React.FC<{f: number; len: number; y0: number; y1: number; runAt: number; endAt: number; firstAt: number}> = ({f, len, y0, y1, runAt, endAt, firstAt}) => {
  const t = f + 12, SEA = 1080, TOP = 760, N = 8;
  const u = seg(f, runAt, endAt), yr = Math.round(mix(y0, y1, u));
  const done = out3(seg(f, endAt - 4, endAt + 12));
  const cam = mix(-60, 420, smooth(seg(f, 0, endAt + 8))), z = mix(1.12, 0.86, smooth(seg(f, runAt - 10, len)));
  const build = (i: number) => seg(f, mix(firstAt + 4, endAt - 20, i / N), mix(firstAt + 4, endAt - 20, i / N) + 11);
  const gate = (i: number) => out3(seg(f, mix(runAt + 14, endAt - 6, i / N), mix(runAt + 14, endAt - 6, i / N) + 9));
  const T = `translate(540 1000) scale(${z.toFixed(4)}) translate(${n1(-540 - cam)} -1000)`;
  // the sun crosses once per nine years: time passes, the light does not flash
  const sun = (0.15 + u * 4.8) % 1;
  const cx = -40 + 300 * mix(0, N - 0.4, seg(f, firstAt, endAt - 8));
  const lift = 0.5 + 0.5 * Math.sin(f * 0.55);
  const kickY = [0, 1, 2, 3, 4, 5, 6, 7].reduce((s, i) => { const q = f - mix(runAt + 14, endAt - 6, i / N) - 8; return q > 0 ? s + 7 * Math.exp(-q / 3) * Math.sin(q * 2.6) : s; }, 0);
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <Wind id="gt" y0={60} y1={960} t={t} line={INK} opacity={0.26} speed={8} gap={42} />
      <circle cx={n1(-120 + 1320 * sun)} cy={n1(800 - 230 * Math.sin(Math.PI * sun))} r={84} fill={PAPER.mustard} stroke={INK} strokeWidth={4} />
      <g transform={`translate(0 ${n1(kickY)})`}><g transform={T}>
        <Water id="gt0" x0={-900} x1={3400} top={(x) => SEA - 34 + swell(x, t, mix(40, 18, done))} bottom={2300} t={t} fill={SEA_DAY} line={INK} gap={30} rows={10} step={34} speed={5} lineOpacity={0.5} />
        {/* the crane barge that sets the piers */}
        {done < 0.98 ? <g transform={`translate(${n1(cx)} ${n1(SEA + 10 + 7 * Math.sin(t * 0.14))}) scale(0.72)`} opacity={1 - done} stroke={INK} strokeWidth={6} strokeLinejoin="round">
          <path d="M-60 -20L40 -640M20 -20L40 -640M-44 -120H28M-28 -220H32M-12 -320H34M4 -420H38M20 -520H40" fill="none" />
          <path d="M40 -640L330 -520M40 -640L-150 -60" fill="none" strokeWidth={5} />
          <path d={`M330 -520V${n1(-400 + 150 * lift)}`} fill="none" strokeWidth={5} /><path d={`M300 ${n1(-400 + 150 * lift)}h60v34h-60Z`} fill={PAPER.tag} />
          <path d="M-220 -40H150L110 46H-180Z" fill={PAPER.ink} /><path d="M-200 -40v-64h76v64" fill={PAPER.card} />
        </g> : null}
        {Array.from({length: N + 1}, (_, i) => <Bay key={i} x={-190 + i * 300} p={build(i)} g={i < N + 1 ? gate(i) : 0} i={i} top={TOP} sea={SEA} />)}
        {/* road deck, laid as the piers stand */}
        {(() => { const w = 300 * N * seg(f, runAt + 6, endAt - 2) + 60; return f > runAt + 6 ? <g stroke={INK} strokeWidth={5}><path d={`M-200 ${TOP - 26}h${n1(w)}v34h${n1(-w)}Z`} fill={PAPER.ink} /><path d={`M-200 ${TOP - 9}h${n1(w)}`} stroke={PAPER.tag} strokeWidth={4} strokeDasharray="30 22" /></g> : null; })()}
        <Water id="gt1" x0={-900} x1={3400} top={(x) => SEA + 70 + swell(x + 150, t, mix(44, 20, done))} bottom={2300} t={t + 30} fill={SEA_DAY} line={INK} gap={34} rows={26} step={34} speed={6} lineOpacity={0.62} />
        {done > 0 ? <g fill={PAPER.card} stroke={INK} strokeWidth={2.4}>{Array.from({length: 40}, (_, i) => { const q = (t + i * 3.3) % 20, x = -190 + 2500 * random('gx' + i); return <circle key={i} cx={n1(x + q * 2)} cy={n1(SEA + 60 - q * (8 + 9 * random('gy' + i)) + q * q * 0.75)} r={n1((5 + 8 * random('gr' + i)) * done)} />; })}</g> : null}
      </g></g>
      {f > firstAt - 5 ? <TileCount id="gty" f={f} at={firstAt - 5} start={runAt} end={endAt} x={540} y={330} from={y0} to={y1} value={yr} plain height={170} /> : null}
    </g>
  );
};

// ---- the seven works, each in a 300 x 260 box standing on y = 0
const S = {stroke: INK, strokeWidth: 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
const WORKS: Record<string, (c: string, t: number) => React.ReactNode> = {
  tunnel: (c, t) => <g {...S}><path d="M-130 0V-70Q-130 -170 0 -170T130 -70V0Z" fill={c} /><path d="M-92 0V-62Q-92 -126 0 -126T92 -62V0Z" fill={INK} /><path d={`M-50 0V-54Q-50 -88 0 -88T50 -54V0Z`} fill={PAPER.card} /><path d="M-34 -48H34V-26H-34Z" fill={INK} /><circle cx={-32} cy={-12} r={5 + Math.sin(t * 0.3)} fill={PAPER.tag} /><circle cx={32} cy={-12} r={5 + Math.sin(t * 0.3)} fill={PAPER.tag} /></g>,
  tower: (c) => <g {...S}><path d="M-34 0L-12 -178H12L34 0Z" fill={c} /><path d="M-40 -178Q0 -150 40 -178Q46 -204 0 -208Q-46 -204 -40 -178Z" fill={PAPER.card} /><path d="M-9 -208L-3 -262H3L9 -208ZM0 -262V-306" fill={c} /></g>,
  skyscraper: (c) => <g {...S}><path d="M-84 0V-84H-58V-168H-36V-222H-14V-250H14V-222H36V-168H58V-84H84V0Z" fill={c} /><path d="M0 -250V-306M-40 -10V-160M-20 -10V-214M0 -10V-240M20 -10V-214M40 -10V-160M-68 -10V-76M68 -10V-76" fill="none" strokeWidth={3.4} /></g>,
  bridge: (c) => <g {...S}><path d="M-88 0V-214H-62V0ZM62 0V-214H88V0Z" fill={c} /><path d="M-88 -150H-62M-88 -104H-62M62 -150H88M62 -104H88" /><path d="M-150 -70Q-112 -90 -75 -212Q0 20 75 -212Q112 -90 150 -70" fill="none" /><path d="M-150 -46H150V-30H-150Z" fill={PAPER.card} /><path d="M-48 -46V-128M-24 -46V-84M0 -46V-70M24 -46V-84M48 -46V-128" strokeWidth={3} /></g>,
  dam: (c, t) => <g {...S}><path d="M-146 0L-120 -170H120L146 0Z" fill={c} /><path d="M-128 -170H128V-190H-128Z" fill={PAPER.card} />{[-84, -42, 0, 42, 84].map((x) => <g key={x}><path d={`M${x - 14} -170H${x + 14}V-40H${x - 14}Z`} fill={PAPER.card} /><path d={`M${x - 5} -164V-10M${x + 5} -164V-10`} strokeWidth={3.4} strokeDasharray="18 10" strokeDashoffset={n1(-t * 5)} /></g>)}</g>,
  canal: (c, t) => <g {...S}><path d="M-150 0V-120H-104V-34H104V-120H150V0Z" fill={c} /><path d="M-104 -34V-84H104V-34Z" fill={SEA_DAY} /><g transform={`translate(0 ${n1(-3 * Math.sin(t * 0.14))})`}><path d="M-76 -84H76L58 -50H-60Z" fill={INK} /><path d="M-54 -84V-126H-30V-84M-22 -84V-112H56V-84Z" fill={PAPER.tag} /><path d="M4 -112V-84M30 -112V-84" /></g></g>,
  barrier: (c, t) => <g {...S}>{[-126, -42, 42].map((x) => <g key={x}><path d={`M${x + 24} -120H${x + 70}V-18H${x + 24}Z`} fill={c} /><path d={`M${x + 24} -94H${x + 70}M${x + 24} -68H${x + 70}M${x + 24} -42H${x + 70}`} strokeWidth={3.4} /></g>)}{[-138, -54, 30, 114].map((x) => <path key={x} d={`M${x} 0V-176H${x + 24}V0Z`} fill={PAPER.card} />)}<path d="M-150 -150H150V-134H-150Z" fill={INK} /><path d={path(Array.from({length: 26}, (_, i) => [-150 + i * 12, -20 + 7 * Math.sin(i * 0.9 - t * 0.25)] as P))} fill="none" strokeWidth={6} /></g>,
};
const SHELF: [string, number, number][] = [['tunnel', -300, -470], ['tower', 0, -470], ['skyscraper', 300, -470], ['bridge', -300, 0], ['barrier', 0, 0], ['canal', 300, 0], ['dam', 0, 470]];

/** Opens on the Dutch barrier, then pulls back until all seven stand there; each takes its colour in turn. */
export const Wonders: React.FC<{f: number; len: number; names?: string[]; tagAt?: number; nameAt: number; backAt: number; litAt: number}> = ({f, len, names = [], tagAt = 0, nameAt, backAt, litAt}) => {
  const t = f + 15, k = smooth(seg(f, backAt, backAt + 30));
  const z = mix(mix(3.3, 3.0, smooth(seg(f, 0, backAt))), 1.02, k) * (1 + 0.05 * seg(f, backAt + 30, len));
  const turn = 5 * Math.sin(f * 0.02);
  const on = out3(seg(f, nameAt - 2, nameAt + 9));
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <g transform={`translate(540 ${n1(mix(900, 740, k))}) scale(${z.toFixed(4)}) translate(0 ${n1(mix(86, 40, k))})`}>
        {/* light turning slowly behind the honoured one */}
        {on > 0.02 ? <g opacity={0.9 * on}>{Array.from({length: 22}, (_, i) => { const a = (i / 22) * Math.PI * 2 + f * 0.012, r = mix(330, 1000, k); return <path key={i} d={`M0 -90L${n1(Math.cos(a) * r)} ${n1(-90 + Math.sin(a) * r)}L${n1(Math.cos(a + 0.13) * r)} ${n1(-90 + Math.sin(a + 0.13) * r)}Z`} fill={PAPER.mustard} opacity={0.34} />; })}</g> : null}
        {SHELF.map(([id, x, y], i) => {
          const me = id === 'barrier', order = [0, 1, 2, 3, 6, 4, 5][i];
          const a = me ? 1 : out3(seg(f, backAt + 8 + i * 1.6, backAt + 18 + i * 1.6)), lit = me ? on : seg(f, litAt + order * 3.4, litAt + order * 3.4 + 4);
          const hop = me ? 0 : -26 * Math.sin(Math.PI * seg(f, litAt + order * 3.4, litAt + order * 3.4 + 9));
          const sx = 540 + z * x, sy = mix(900, 740, k) + z * (mix(86, 40, k) + y);
          return a > 0 && Math.abs(sx - 540) < 540 + 170 * z && sy > -60 && sy - 330 * z < H ? (
            <g key={id} transform={`translate(${x} ${n1(y + (1 - a) * 220)})`} opacity={Math.min(1, a * 2)}>
              <path d="M-150 0H150V30H-150ZM-132 30H132L118 62H-118Z" fill={PAPER.card} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
              <g transform={`translate(0 ${n1(hop)}) scale(0.86)`}>{WORKS[id](lit > 0.5 ? PAPER.tag : '#CFC8B8', t + (me ? turn : 0))}</g>
            </g>
          ) : null;
        })}
      </g>
      {names.map((name, i) => {
        const a = out3(seg(f, tagAt + i * 6, tagAt + i * 6 + 8)) * (1 - seg(f, backAt, backAt + 9)), w = name.length * 41 + 70;
        return a > 0 ? (
          <g key={name} transform={`translate(540 ${n1(250 + i * 136 - (1 - a) * 60)}) rotate(${i % 2 ? 1.2 : -1.4})`} opacity={a}>
            <rect x={-w / 2} y={-58} width={w} height={112} fill={PAPER.tag} stroke={INK} strokeWidth={5} />
            <text y={27} fontFamily={FONT_SERIF} fontWeight={700} fontSize={80} textAnchor="middle" fill={INK}>{name}</text>
          </g>
        ) : null;
      })}
    </g>
  );
};

/** Seen from the sea: farms behind a low wall, then the city. The wall in front of the city goes up, course by course. */
export const Cities: React.FC<{f: number; len: number; livesAt: number; damageAt: number; growAt: number}> = ({f, len, livesAt, damageAt, growAt}) => {
  const t = f + 20, WALL = 1090, C0 = 1080, C1 = 2560;
  const go = smooth(seg(f, 6, livesAt + 14)), out = smooth(seg(f, growAt - 34, growAt + 12));
  const cam = mix(mix(120, 1640, go), 1290, out) + 60 * seg(f, livesAt, growAt - 30) * (1 - out);
  const z = mix(mix(1.24, 0.98, go), 0.66, out) * (1 + 0.04 * seg(f, growAt + 12, len));
  const T = `translate(540 1040) scale(${z.toFixed(4)}) translate(${n1(-cam)} -1040)`;
  const towers = Array.from({length: 17}, (_, i) => ({x: C0 + 60 + i * 84 + 20 * (random('tx' + i) - 0.5), w: 74 + 34 * random('tw' + i), h: 230 + 360 * random('th' + i) * (0.55 + 0.45 * Math.sin((i / 16) * Math.PI)), s: i}));
  const rows = 5, g = (r: number) => out3(seg(f, growAt + r * 3.6, growAt + r * 3.6 + 7));
  const hit = (t % 46) / 46;
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <Wind id="ct" y0={60} y1={900} t={t} line={INK} opacity={0.26} speed={7} gap={42} />
      <Cloud x={-140 + f * 1.2} y={430} w={560} seed="cc1" fill={PAPER.card} line={INK} />
      <Cloud x={620 + f * 0.9} y={300} w={460} seed="cc2" fill={PAPER.card} line={INK} />
      <g transform={T}>
        {[-140, 260, 640].map((x, i) => <House key={i} x={x} y={WALL - 34} w={176} h={104} seed={'cf' + i} t={t} lit={0.5} body={PAPER.card} line={INK} roof={i % 2 ? PAPER.mustard : '#B08A3A'} />)}
        {[60, 460, 850].map((x, i) => <Tree key={i} x={x} y={WALL - 34} s={0.85} t={t * 0.6} line={INK} seed={'ctr' + i} />)}
        {towers.map((b) => {
          const y = WALL - 40 - b.h, lit = seg(f, livesAt - 6 + (b.s % 9) * 2.4, livesAt + (b.s % 9) * 2.4);
          return (
            <g key={b.s} stroke={INK} strokeWidth={5} strokeLinejoin="round">
              <path d={b.s % 3 === 1 ? `M${n1(b.x)} ${WALL}V${n1(y)}L${n1(b.x + b.w / 2)} ${n1(y - 54)}L${n1(b.x + b.w)} ${n1(y)}V${WALL}Z` : `M${n1(b.x)} ${WALL}V${n1(y)}H${n1(b.x + b.w)}V${WALL}Z`} fill={b.s % 3 ? PAPER.card : '#D9D2C2'} />
              {Array.from({length: Math.floor(b.h / 44)}, (_, r) => [0.24, 0.62].map((q) => { const on = lit > random('wn' + b.s + r + q) * 0.9 && random('wo' + b.s + r + q) > 0.2; return <rect key={r + ':' + q} x={n1(b.x + b.w * q - 2)} y={n1(y + 20 + r * 44)} width={n1(b.w * 0.17)} height={22} fill={on ? PAPER.tag : '#8d8576'} strokeWidth={2.6} />; }))}
            </g>
          );
        })}
        {/* port cranes swing in with "damage" */}
        {[C0 + 380, C0 + 980].map((x, i) => { const a = out3(seg(f, damageAt - 8 + i * 5, damageAt + 6 + i * 5)); return a > 0 ? <g key={i} transform={`translate(${x} ${n1(WALL + (1 - a) * 520)})`} stroke={INK} strokeWidth={9} fill="none" strokeLinejoin="round"><path d="M-60 0V-420M60 0V-420M-60 -140H60M-60 -280L60 -140M-60 -420L60 -280" /><path d={`M-240 -420H260V-456H-240ZM0 -456L-240 -456M0 -540L-230 -456M0 -540L250 -456M0 -540V-456`} fill={PAPER.mustard} strokeWidth={7} /><path d={`M-190 -420V${n1(-300 + 60 * Math.sin(t * 0.09 + i))}`} strokeWidth={6} /><path d={`M-236 ${n1(-300 + 60 * Math.sin(t * 0.09 + i))}h92v56h-92Z`} fill={PAPER.tag} strokeWidth={6} /></g> : null; })}
        {/* the low wall runs everywhere; in front of the city it grows */}
        <g stroke={INK} strokeWidth={5}>
          {[0, 1].map((r) => <path key={r} d={`M-1600 ${WALL - 40 + r * 60}H4200V${WALL + 20 + r * 60}H-1600Z`} fill={r ? PAPER.mustard : PAPER.tag} />)}
          <path d={Array.from({length: 48}, (_, i) => `M${-1600 + i * 120} ${WALL - 40}v60M${-1540 + i * 120} ${WALL + 20}v60`).join('')} />
          {Array.from({length: rows}, (_, r) => { const a = g(r); if (a <= 0) return null; const y = WALL - 100 - r * 60 + (1 - a) * 90, s = (r % 2) * 60; return <g key={r} opacity={Math.min(1, a * 3)}><path d={`M${C0 - 40} ${n1(y)}H${C1}V${n1(y + 60)}H${C0 - 40}Z`} fill={r % 2 ? PAPER.mustard : PAPER.tag} /><path d={Array.from({length: 13}, (_, i) => `M${C0 + 20 + i * 120 - s} ${n1(y)}v60`).join('')} /></g>; })}
        </g>
        <Boat x={mix(-300, 700, seg(f, 0, len))} y={WALL + 250} s={1.1} t={t} seed="cb" fill={PAPER.ink} line={INK} hull={PAPER.tag} people={3} lamp={false} />
        <Water id="ctw" x0={-1600} x1={4200} top={(x) => WALL + 62 - 46 * Math.sin(Math.PI * hit) * (0.6 + 0.4 * Math.sin(x / 300)) + swell(x, t, 26)} bottom={2700} t={t} fill={SEA_DAY} line={INK} gap={36} rows={36} step={46} speed={6} lineOpacity={0.55} />
        <g fill={PAPER.card} stroke={INK} strokeWidth={3}>{Array.from({length: 60}, (_, i) => { const q = (t + i * 2.9) % 24, x = -500 + 3300 * random('cx' + i); return <circle key={i} cx={n1(x + q * 2)} cy={n1(WALL + 60 - q * (9 + 9 * random('cy' + i)) + q * q * 0.72)} r={n1(5 + 10 * random('cr' + i))} />; })}</g>
      </g>
    </g>
  );
};
