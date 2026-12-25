// Shots "below", "crack" and "depth": the sea in section beside land that lies lower. Day = paper, night = ink. Heights
// are the story: the boat floats above the chimneys, and the camera has to go DOWN from the water to reach the houses.
import React from 'react';
import {random} from 'remotion';
import {FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import {Boat, Cloud, Fence, H, House, Mill, NIGHT, Sleet, Tree, W, Water, Wind, mix, n1, out3, path, seg, smooth, swell} from './kit.tsx';
import type {P} from './kit.tsx';

const SL = 800, LAND = 1130;
export const SEA_DAY = '#A89F87';

/** One fish, drawn in ink; swims right. */
const Fish: React.FC<{x: number; y: number; s: number; t: number; line: string; fill: string}> = ({x, y, s, t, line, fill}) => {
  const w = 10 * Math.sin(t * 0.5);
  return (
    <g transform={`translate(${n1(x)} ${n1(y)}) scale(${s})`} stroke={line} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round">
      <path d={`M60 0Q20 -34 -44 -4L-84 ${n1(-26 + w)}V${n1(26 + w)}L-44 4Q20 34 60 0Z`} fill={fill} />
      <circle cx={36} cy={-5} r={4} fill={line} />
      <path d="M12 -16Q2 0 12 16M-8 -14Q-18 0 -8 14" fill="none" strokeWidth={2.6} />
    </g>
  );
};

/**
 * levelAt: the dashed sea level runs out over the roofs. hitAt: a wave breaks on the dike. crackAt: the dike cracks and
 * water shoots through (night). Beats from the start of the shot.
 */
export const Dike: React.FC<{f: number; len: number; night?: boolean; levelAt?: number; hitAt?: number; crackAt?: number; label?: string}> = ({f, len, night, levelAt = 1e6, hitAt = 1e6, crackAt = 1e6, label = 'sea level'}) => {
  const t = f + 40;
  const c = night
    ? {sky: NIGHT.sky, sea: NIGHT.water, line: NIGHT.line, body: NIGHT.body, earth: NIGHT.earth, roof: '#4A2F12', ink: NIGHT.line}
    : {sky: PAPER.paper, sea: SEA_DAY, line: PAPER.inkDeep, body: PAPER.card, earth: PAPER.mustard, roof: '#B08A3A', ink: PAPER.inkDeep};
  const b = f - crackAt, hit = f - hitAt;
  const down = smooth(seg(f, 10, levelAt < 1e5 ? levelAt + 4 : 40));
  // day: from the boat down past the crest to the village. night: straight at the dike, then into the crack
  const cx = night ? mix(230, -40, smooth(seg(f, 0, crackAt + 6))) : mix(-640, 190, down) - 210 * smooth(seg(f, hitAt - 24, hitAt + 26));
  const cy = night ? mix(860, 930, smooth(seg(f, 0, len))) : mix(760, 850, down);
  const z = night ? mix(1.06, 1.62, smooth(seg(f, 0, crackAt + 14))) * (1 + 0.1 * seg(f, crackAt + 14, len)) : mix(1.5, 1.04, down) + 0.16 * smooth(seg(f, hitAt - 24, len + 20));
  const kick = (b > 0 ? Math.exp(-b / 10) : 0) + (hit > 0 ? 0.35 * Math.exp(-hit / 8) : 0);
  const L = (p: number, py = p) => `translate(${n1(540 + 16 * kick * Math.sin(f * 2.3))} ${n1(960 + 18 * kick * Math.sin(f * 3.1))}) scale(${(1 + (z - 1) * p).toFixed(4)}) translate(${n1(-540 - (cx - 540) * p)} ${n1(-960 - (cy - 960) * py)})`;
  const seaTop = (x: number) => SL + swell(x, t, night ? 36 : 22) - (hit > -16 ? 74 * Math.exp(-Math.pow((x + 290 - Math.min(0, hit) * 26) / 120, 2)) * (hit > 0 ? Math.exp(-hit / 7) : 1) : 0);
  const crest = SL - 96;
  const dike: P[] = [[-450, 1400], [-210, crest], [-110, crest], [86, LAND]];
  const vis = (x: number, half: number): boolean => Math.abs(x - cx) * z < 540 + half * z;
  const lv = seg(f, levelAt, levelAt + 20);
  const lvE = out3(lv);
  const hs = [{x: 330, w: 150, h: 96}, {x: 520, w: 180, h: 112}, {x: 900, w: 160, h: 98}, {x: 1090, w: 176, h: 108}];
  const pool = b > 0 ? 120 * smooth(seg(b, 4, 90)) : 0;
  return (
    <g>
      <rect width={W} height={H} fill={c.sky} />
      <g transform={L(0.2)}><Wind id={night ? 'dkn' : 'dkd'} y0={-200} y1={820} t={t} line={c.line} opacity={0.28} speed={night ? 13 : 7} gap={38} /></g>
      <g transform={L(0.3)}>
        {night ? null : <circle cx={820} cy={430} r={92} fill={PAPER.mustard} stroke={c.line} strokeWidth={4} />}
        {[[-900, 330, 640, 'q1'], [160, 470, 560, 'q2'], [760, 250, 700, 'q3']].map(([x, y, w, s]) => <Cloud key={s as string} x={(x as number) + t * (night ? 4 : 1.6)} y={y as number} w={w as number} seed={s as string} fill={c.body} line={c.line} />)}
      </g>
      <g transform={L(1)}>
        {vis(720, 300) ? <Mill x={720} y={LAND + 4} s={0.98} turn={t * (night ? 3.4 : 1.8)} body={c.body} line={c.line} sail={night ? '#8C6A24' : PAPER.mustard} /> : null}
        {vis(1200, 180) ? <Tree x={1200} y={LAND} s={0.9} t={t * 0.7} line={c.line} seed="dk1" /> : null}
        {vis(180, 140) ? <Tree x={180} y={LAND} s={0.62} t={t * 0.7} line={c.line} seed="dk2" /> : null}
        {hs.map((h, i) => !vis(h.x, 320) ? null : <House key={i} x={h.x} y={LAND + 4} w={h.w} h={h.h} seed={'dk' + i} t={t} lit={night ? 1 : 0} body={c.body} line={c.line} roof={c.roof} />)}
        {/* boats on the sea, higher than the roofs */}
        {crackAt < 1e5 || !vis(-640, 420) ? null : <Boat x={mix(-880, -400, out3(seg(f, -10, len)))} y={SL + 4} s={1.05} t={t} seed="dkb" fill={PAPER.ink} line={c.line} hull={PAPER.tag} people={3} lamp={false} />}
        <Water id="dksea" x0={Math.max(-1900, cx - 760)} x1={-150} top={seaTop} bottom={1960} t={t} fill={c.sea} line={c.line} gap={30} rows={34} speed={4} lineOpacity={0.5} />
        {[[-760, 960, 0.9], [-980, 1070, 1.2], [-560, 1150, 0.75], [-1240, 1000, 0.8]].map(([x, y, s], i) => !vis(x + t * (2.2 + i * 0.5), 120) || x + t * (2.2 + i * 0.5) > -440 ? null : <Fish key={i} x={x + t * (2.2 + i * 0.5)} y={y + 14 * Math.sin(t * 0.08 + i)} s={s} t={t + i * 9} line={c.line} fill={night ? NIGHT.body : PAPER.card} />)}
        {/* land in section */}
        <path d={`M-900 1400H-450L86 ${LAND}H2000V2200H-900Z`} fill={c.earth} stroke={c.line} strokeWidth={5} />
        <g stroke={night ? PAPER.tag : PAPER.hatch} strokeWidth={3} opacity={0.42} fill="none">
          {Array.from({length: 16}, (_, i) => <path key={i} d={`M-600 ${1440 + i * 42}Q700 ${LAND + 34 + i * 44} 2500 ${LAND + 40 + i * 44}`} strokeDasharray={`${70 + ((i * 47) % 90)} ${18 + ((i * 29) % 30)}`} strokeDashoffset={i * 40} />)}
        </g>
        <path d={path(dike, true)} fill={PAPER.tag} stroke={c.line} strokeWidth={6} strokeLinejoin="round" />
        <g stroke={PAPER.hatch} strokeWidth={4} opacity={0.7}>
          {Array.from({length: 11}, (_, i) => { const x = -350 + i * 38, y0 = x < -210 ? crest + (-210 - x) * 2.02 : x > -110 ? crest + (x + 110) * 2.2 : crest; return y0 < 1240 ? <path key={i} d={`M${x} ${n1(y0 + 34)}V${n1(Math.min(1330, y0 + 34 + 260))}`} strokeDasharray="46 16" /> : null; })}
        </g>
        {/* the sea level carried on over the village */}
        {lv > 0 ? (
          <g>
            <path d={`M-150 ${SL}H${n1(-150 + 1500 * lvE)}`} stroke={night ? PAPER.tag : PAPER.inkDeep} strokeWidth={8} strokeDasharray="34 20" strokeDashoffset={n1(-f * 1.2)} />
            {[300, 560, 860].map((x, i) => { const a = out3(seg(f, levelAt + 6 + i * 4, levelAt + 15 + i * 4)); return a > 0 ? <path key={i} d={`M${x} ${SL + 16}V${n1(SL + 16 + 76 * a)}m-17 -20l17 22l17 -22`} fill="none" stroke={PAPER.inkDeep} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /> : null; })}
            <text x={430} y={SL - 26} fontFamily={FONT_SERIF} fontWeight={700} fontSize={62} textAnchor="middle" fill={c.ink} opacity={out3(seg(f, levelAt + 4, levelAt + 12))}>{label}</text>
          </g>
        ) : null}
        {/* spray over the crest */}
        <g fill={night ? NIGHT.line : PAPER.card} stroke={night ? 'none' : c.line} strokeWidth={2.4}>
          {hit > 0 && hit < 34 ? Array.from({length: 34}, (_, i) => { const h = hit - 7 * random('hd' + i), vx = 3 + 17 * random('hx' + i), vy = -(11 + 19 * random('hy' + i)), x = -262 + 44 * random('hz' + i) + vx * h, y = crest + 10 + vy * h + 1.3 * h * h; if (h <= 0) return null; return y < crest + 260 ? <circle key={i} cx={n1(x)} cy={n1(y)} r={n1(5 + 9 * random('hr' + i))} /> : null; }) : null}
        </g>
        {/* the crack, then the jets */}
        {b > -14 ? (() => {
          const k = out3(seg(b, -14, 4)), pts: P[] = [[-180, crest], [-150, crest + 60], [-190, crest + 112], [-136, crest + 176], [-176, crest + 240], [-116, crest + 310], [-140, crest + 380]];
          const cut = pts.slice(0, Math.max(2, Math.ceil(pts.length * k)));
          return (
            <g>
              <path d={path(cut)} fill="none" stroke={PAPER.inkDeep} strokeWidth={26 + 16 * seg(b, 0, 40)} strokeLinejoin="miter" />
              <path d={path(cut)} fill="none" stroke={NIGHT.water} strokeWidth={9 + 16 * seg(b, 0, 40)} />
              {b > 0 ? [[-76, crest + 84, 1], [-34, crest + 176, 0.86], [8, crest + 268, 0.7]].map(([x, y, s], i) => {
                const q = b - i * 5; if (q <= 0) return null;
                const reach = 520 * s * out3(q / 16), wob = 8 * Math.sin(t * 0.9 + i * 2), drop = LAND - 6 - y;
                const arc = (o: number) => `M${n1(x)} ${n1(y + o)}Q${n1(x + reach * 0.62)} ${n1(y - 34 + o + wob)} ${n1(x + reach)} ${n1(y + drop * out3(q / 16) + o * 0.4)}`;
                return (
                  <g key={i} fill="none" strokeLinecap="round">
                    <path d={arc(0)} stroke={NIGHT.line} strokeWidth={44 * s} />
                    <path d={arc(0)} stroke={NIGHT.water} strokeWidth={33 * s} />
                    {[-9, 0, 9].map((o) => <path key={o} d={arc(o * s)} stroke={NIGHT.line} strokeWidth={3.4} strokeDasharray="60 26" strokeDashoffset={n1(-t * 17 - o * 6)} />)}
                    {q > 8 ? <g fill={NIGHT.line}>{Array.from({length: 9}, (_, j) => { const p = (t * 1.3 + j * 3.7) % 14, a = -2.6 + 2.1 * random('jt' + i + j); return <circle key={j} cx={n1(x + reach + Math.cos(a) * p * 9)} cy={n1(LAND - 12 + Math.sin(a) * p * 9 + 0.5 * p * p)} r={n1(9 - p * 0.45)} />; })}</g> : null}
                  </g>
                );
              }) : null}
            </g>
          );
        })() : null}
        {pool > 2 ? <Water id="dkpool" x0={70} x1={1500} top={(x) => LAND + 6 - pool + swell(x, t * 1.3, 9)} bottom={LAND + 40} t={t} fill={NIGHT.water} line={NIGHT.line} gap={20} rows={8} speed={9} opacity={0.94} /> : null}
      </g>
      {night ? <Sleet id="dks" t={t} line={NIGHT.line} n={70} /> : null}
      <g transform={L(1.5)}>
        <Fence first={Math.round((cx - 540) / 140)} x0={Math.round((cx - 540) / 140) * 140 - 140} n={10} gap={140} y={1560} h={150} line={c.line} fill={night ? NIGHT.body : '#8d8576'} seed="dkf" />
      </g>
    </g>
  );
};

/** Shot "depth": the camera sinks beside the wall of water, metre by metre, to the lowest ground. The house is drawn to the same scale. */
export const Depth: React.FC<{f: number; len: number; from: number; to: number; metres: number; exact?: number}> = ({f, len, from, to, metres, exact}) => {
  const t = f + 20, M = 112; // px per metre
  const u = seg(f, from, to), v = metres * (1 - Math.pow(1 - u, 2.2));
  const back = smooth(seg(f, to + 2, Math.min(len, to + 26)));
  const lead = v * M - 260, follow = 0.5 * (lead - 90 + Math.hypot(lead + 90, 60)); // the camera waits for the tag, then goes down with it: no hop
  const cy = mix(follow, metres * M * 0.46, back) - 30 * (1 - smooth(seg(f, 0, from)));
  const z = mix(1.24, 0.98, back) * (1 + 0.0006 * f);
  const g0 = metres * M;
  const T = `translate(540 ${n1(mix(860, 800, back))}) scale(${z.toFixed(4)}) translate(-540 ${n1(-cy)})`;
  const ink = PAPER.inkDeep;
  return (
    <g>
      <rect width={W} height={H} fill={PAPER.paper} />
      <g transform={T}>
        <Wind id="dp" y0={-900} y1={g0 - 260} t={t} line={ink} opacity={0.22} speed={5} gap={46} x0={300} x1={1500} />
        <circle cx={850} cy={-250} r={80} fill={PAPER.mustard} stroke={ink} strokeWidth={4} />
        {/* ground */}
        <path d={`M-300 ${g0}H1500V${g0 + 1400}H-300Z`} fill={PAPER.mustard} stroke={ink} strokeWidth={6} />
        <g stroke={PAPER.hatch} strokeWidth={3.4} opacity={0.5}>{Array.from({length: 15}, (_, i) => <path key={i} d={`M-300 ${g0 + 42 + i * 44}H1500`} strokeDasharray={`${60 + ((i * 47) % 90)} ${16 + ((i * 29) % 30)}`} strokeDashoffset={i * 33} />)}</g>
        <Tree x={1030} y={g0} s={1.25} t={t * 0.6} line={ink} seed="dpt" />
        {/* a two-storey house, seven metres to the ridge, and a man of 1.8 */}
        <g stroke={ink} strokeWidth={6} strokeLinejoin="round">
          <path d={`M540 ${g0}V${g0 * 0.42}H850V${g0}Z`} fill={PAPER.card} />
          <path d={`M512 ${g0 * 0.42}L578 0H812L878 ${g0 * 0.42}Z`} fill="#B08A3A" />
          <path d={Array.from({length: 7}, (_, i) => `M${n1(578 - ((i + 1) * 66) / 8)} ${n1((g0 * 0.42 * (i + 1)) / 8)}H${n1(812 + ((i + 1) * 66) / 8)}`).join('')} strokeWidth={3} strokeDasharray="26 9" opacity={0.65} fill="none" />
          <path d="M770 4V-50H806V26" fill={PAPER.card} /><path d={`M650 ${g0 * 0.38}V${g0 * 0.2}H740V${g0 * 0.38}Z`} fill={PAPER.tag} /><path d={`M695 ${g0 * 0.2}V${g0 * 0.38}`} strokeWidth={4} />
          {[574, 742].map((x) => <g key={x}><path d={`M${x} ${g0 * 0.49}H${x + 74}V${g0 * 0.65}H${x}Z`} fill={PAPER.tag} /><path d={`M${x + 37} ${g0 * 0.49}V${g0 * 0.65}M${x} ${g0 * 0.57}H${x + 74}`} strokeWidth={4} /></g>)}
          <path d={`M742 ${g0 * 0.74}H816V${g0 * 0.9}H742Z`} fill={PAPER.tag} /><path d={`M779 ${g0 * 0.74}V${g0 * 0.9}`} strokeWidth={4} />
          <path d={`M584 ${g0}V${g0 * 0.72}H662V${g0}Z`} fill={PAPER.ink} /><circle cx={650} cy={g0 * 0.86} r={5} fill={PAPER.tag} />
        </g>
        <g transform={`translate(925 ${g0}) scale(1.12)`} stroke={ink} strokeWidth={5} strokeLinejoin="round"><path d="M-22 0L-17 -84H17L22 0H6L0 -56L-6 0Z" fill={PAPER.ink} /><path d="M-26 -78Q-28 -138 0 -142Q28 -138 26 -78Z" fill={PAPER.mustard} /><circle cy={-156} r={17} fill={PAPER.card} /><path d="M-19 -160Q-16 -181 2 -180Q18 -178 18 -164L31 -160V-156H-19Z" fill={ink} /><path d={`M22 -126L${n1(48 + 5 * Math.sin(t * 0.3))} ${n1(-168 + 8 * Math.sin(t * 0.3))}`} strokeWidth={11} strokeLinecap="round" /></g>
        {/* the wall of water and the dike that holds it */}
        <Boat x={mix(-240, 60, seg(f, 0, len))} y={-4} s={0.92} t={t} seed="dpb" fill={PAPER.ink} line={ink} hull={PAPER.tag} people={3} lamp={false} />
        <Water id="dpw" x0={-500} x1={246} top={(x) => swell(x, t, 15)} bottom={g0 + 40} t={t} fill={SEA_DAY} line={ink} gap={34} rows={30} speed={3} lineOpacity={0.5} />
        {[[90, 210, 0.9], [150, 400, 0.7], [40, 560, 1.05], [120, 690, 0.8]].map(([x, y, s], i) => { const run = (x + 200 + t * (1.6 + i * 0.4)) % 380; return <g key={i} opacity={Math.min(1, run / 45, (380 - run) / 45)}><Fish x={-200 + run} y={y + 9 * Math.sin(t * 0.1 + i)} s={s} t={t + 8 * i} line={ink} fill={PAPER.card} /></g>; })}
        <path d={`M246 -86H330L372 ${g0}H246Z`} fill={PAPER.tag} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
        {/* the gauge on the wall */}
        {Array.from({length: metres + 1}, (_, i) => <g key={i}><path d={`M248 ${i * M}h${i === 0 || i === metres ? 62 : 40}`} stroke={ink} strokeWidth={i === 0 || i === metres ? 9 : 6} />{i > 0 && i < metres ? <path d={`M248 ${(i - 0.5) * M}h22`} stroke={ink} strokeWidth={4} /> : null}</g>)}
        <path d={`M300 0H1500`} stroke={ink} strokeWidth={7} strokeDasharray="34 20" strokeDashoffset={n1(-f * 1.2)} />
        <text x={352} y={-22} fontFamily={FONT_TYPE} fontSize={44} fill={ink}>sea level</text>
        {u > 0 ? (
          <g transform={`translate(372 ${n1(v * M)})`}>
            <path d="M-54 0L-16 -26V26Z" fill={ink} />
            <path d="M-16 -64H296V64H-16Z" fill={PAPER.card} stroke={ink} strokeWidth={6} />
            <text x={140} y={38} fontFamily={FONT_SERIF} fontWeight={700} fontSize={exact && u >= 1 ? 78 : 108} textAnchor="middle" fill={ink}>{`−${exact && u >= 1 ? exact : Math.round(v)} m`}</text>
          </g>
        ) : null}
      </g>
    </g>
  );
};
