// Shot "waves": two great floods rear up, each carrying its year; then the walls they led to rise in front of them and
// the night turns into day.
import React from 'react';
import {random} from 'remotion';
import {FONT_SERIF, PAPER} from '../theme.ts';
import {H, NIGHT, Sleet, W, Water, Wind, mix, n1, out3, path, seg, smooth, swell} from './kit.tsx';
import type {P} from './kit.tsx';

export const TwoWaves: React.FC<{f: number; len: number; years: [string, string]; at: [number, number]; riseAt: number; walls: [number, number]}> = ({f, len, years, at, riseAt, walls}) => {
  const t = f + 30, day = smooth(seg(f, riseAt, riseAt + 26));
  const up = (i: number) => smooth(seg(f, at[i] - 22, at[i] + 12)) * (1 - (0.5 + 0.16 * Math.sin((f - walls[i]) * 0.22)) * smooth(seg(f, walls[i] + 4, walls[i] + 24)));
  const C = [300 + 26 * Math.sin(t * 0.05), 790 + 26 * Math.sin(t * 0.05 + 2)];
  const z = mix(1.18, 1, smooth(seg(f, 0, len))), pan = mix(-150, 90, smooth(seg(f, at[0] + 10, at[1])));
  const back = smooth(seg(f, riseAt - 10, riseAt + 22));
  const T = `translate(540 1000) scale(${z.toFixed(4)}) translate(${n1(-540 - pan * (1 - back))} -1000)`;
  const hump = (x: number, i: number) => { const d = (x - C[i] - 34 * up(i)) / (d0(x, i)); return 640 * up(i) * Math.exp(-d * d); };
  const d0 = (x: number, i: number) => (x > C[i] ? 128 : 215); // steep in front, long behind
  const top = (x: number) => 1180 + swell(x, t, 26) - hump(x, 0) - hump(x, 1);
  const line = (k: string) => (day < 0.5 ? NIGHT.line : k);
  return (
    <g>
      <rect width={W} height={H} fill={NIGHT.sky} />
      {day > 0 ? <rect width={W} height={H} fill={PAPER.paper} opacity={day} /> : null}
      <g transform={T}>
        <Wind id="tw" y0={60} y1={1150} t={t} line={line(PAPER.ink)} opacity={0.3} speed={mix(15, 6, day)} gap={36} />
        {day > 0.02 ? <circle cx={540} cy={n1(mix(1050, 430, out3(seg(f, riseAt + 4, len))))} r={128} fill={PAPER.mustard} stroke={PAPER.inkDeep} strokeWidth={4} opacity={day} /> : null}
        <Water id="tw1" x0={-400} x1={1500} top={top} bottom={2100} t={t} fill={day < 0.5 ? NIGHT.water : '#BDB5A3'} line={line(PAPER.inkDeep)} gap={30} rows={34} step={14} speed={7} lineOpacity={0.62} />
        {/* foam torn off the crests */}
        {[0, 1].map((i) => up(i) > 0.08 ? (
          <g key={i} fill={line(PAPER.card)} stroke={day < 0.5 ? 'none' : PAPER.inkDeep} strokeWidth={2.4}>
            {Array.from({length: 38}, (_, k) => {
              const x0 = C[i] - 130 + 330 * random('fx' + i + k), q = (t * 0.9 + 17 * random('fq' + i + k)) % 17;
              return <circle key={k} cx={n1(x0 + q * 7)} cy={n1(top(x0) - 10 - 26 * Math.sin((q / 17) * 3.14) * (0.5 + random('fh' + k)) + q * 1.2)} r={n1((6 + 11 * random('fr' + i + k)) * Math.min(1, up(i) * 1.6))} />;
            })}
          </g>
        ) : null)}
        {years.map((y, i) => {
          const a = out3(seg(f, at[i] - 6, at[i] + 8)), off = 1 - smooth(seg(f, walls[i], walls[i] + 8));
          return a > 0 ? <text key={y} x={n1(C[i] - 4)} y={n1(mix(1290, 1060, a) + 16 * Math.sin(t * 0.12 + i))} fontFamily={FONT_SERIF} fontWeight={700} fontSize={176} textAnchor="middle" fill={PAPER.tag} stroke={NIGHT.sky} strokeWidth={14} paintOrder="stroke" opacity={a * off}>{y}</text> : null;
        })}
        {/* the two walls, course by course */}
        {[0, 1].map((i) => {
          const g = f - walls[i]; if (g <= -6) return null;
          const rows = 9, x0 = i ? 566 : 34, w = 480;
          return (
            <g key={i} stroke={PAPER.inkDeep} strokeWidth={5}>
              {Array.from({length: rows}, (_, r) => {
                const a = out3(seg(g, -6 + r * 1.5, 1 + r * 1.5)); if (a <= 0) return null;
                const y = 1290 - r * 62 + (1 - a) * 160, s = (r % 2) * 40;
                return <g key={r} opacity={Math.min(1, a * 3)}>{Array.from({length: 7}, (_, k) => { const xa = Math.max(x0, x0 + k * 80 - s), xb = Math.min(x0 + w, x0 + k * 80 + 80 - s); return xb - xa > 4 ? <rect key={k} x={xa} y={y} width={xb - xa} height={62} fill={(k + r * 3 + i) % 4 ? PAPER.tag : PAPER.mustard} /> : null; })}</g>;
              })}
              <path d={path([[x0 - 16, 1352], [x0 + w + 16, 1352]] as P[])} strokeWidth={10} opacity={seg(g, -6, 0)} />
              {g > 8 ? <g fill={PAPER.card} strokeWidth={2.4}>{Array.from({length: 16}, (_, k) => { const q = (g - 8 + (k % 4) * 6) % 24, x = x0 + w * random('wx' + i + k), y = 790 - q * (9 + 12 * random('wy' + k)) + 0.8 * q * q; return y < 830 ? <circle key={k} cx={n1(x)} cy={n1(y)} r={n1(5 + 8 * random('wr' + k))} /> : null; })}</g> : null}
            </g>
          );
        })}
        <Water id="tw2" x0={-400} x1={1500} top={(x) => 1330 + swell(x + 300, t, 18)} bottom={2100} t={t + 50} fill={day < 0.5 ? NIGHT.water : PAPER.paper} line={line(PAPER.inkDeep)} gap={36} rows={20} speed={5} lineOpacity={0.6} />
      </g>
      {day < 1 ? <Sleet id="tws" t={t} line={NIGHT.line} n={70} opacity={0.5 * (1 - day)} /> : null}
    </g>
  );
};
