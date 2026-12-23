// The one counter of every film (approved in 01 Canada, asked for again by Hassan on 22 Dec 2026): cut-out ransom tiles,
// yellow and ink in turn, digits rolling like an odometer, fast start and a soft stop. This is Counter.tsx drawn inside a
// scene (svg), so a number that counts up in a set, on a map or over the lights looks the same as the big counter.
import {measureText} from '@remotion/layout-utils';
import React from 'react';
import {TILE_MAX_W, counterTiles} from '../format.ts';
import {BASE_FPS} from '../math.ts';
import {tileAppear, tileStyle} from '../paper.tsx';
import {FONT_TYPE, PAPER} from '../theme.ts';
import {clamp01, n1, seg} from './kit.tsx';

export type TileCountProps = {
  /** Beat now, beat the tiles land, beats the count starts and ends. */ f: number; at: number; start: number; end: number;
  x: number; y: number; to: number; from?: number; prefix?: string; suffix?: string; /** No thousands comma. */ plain?: boolean;
  /** Height asked for, px (a tile is 130 at 1); shrinks to fit `max`. */ height?: number; max?: number;
  /** The value now, when the scene counts by itself (one light per person). */ value?: number; /** Words under the tiles. */ unit?: string; light?: boolean; id: string;
};

export const TileCount: React.FC<TileCountProps> = ({f, at, start, end, x, y, to, from = 0, prefix, suffix, plain, height = 150, max = TILE_MAX_W, unit, light, id, value}) => {
  if (f < at) return null;
  const u = seg(f, start, Math.max(start + 1, end)), v = value !== undefined ? value : u >= 1 ? to : from + (to - from) * (1 - (1 - u) ** 4);
  const tiles = counterTiles(v, {from, to, prefix, unit: suffix}).filter((t) => !(plain && t.ch === ','));
  const seed = 'ctr' + to, measure = (sc: number) => {
    const st = tiles.map((_, i) => tileStyle(i, seed, sc));
    const wd = tiles.map((t, i) => (t.ch === ' ' ? 40 * sc : Math.max(60 * sc, measureText({text: t.ch === '' ? '0' : t.ch, fontFamily: st[i].font, fontSize: st[i].size, fontWeight: '700'}).width + 26 * sc)));
    return {st, wd, tot: wd.reduce((a, b) => a + b - 6 * sc, 6 * sc)};
  };
  let sc = height / 130, m = measure(sc);
  if (m.tot > max) { sc *= max / m.tot; m = measure(sc); }
  const h = Math.round(130 * sc), show = tileAppear(tiles.length, f - at, 0, BASE_FPS);
  let left = -m.tot / 2;
  return (
    <g transform={`translate(${n1(x)} ${n1(y)})`}>
      {tiles.map((t, i) => {
        const w = m.wd[i], s = m.st[i], cx = left + w / 2, a = show[i] ?? 1;
        left += w - 6 * sc;
        if (t.ch === ' ' || t.hidden || a <= 0) return null;
        const glyph = (c: string, dy: number, k: string) => <text key={k} x={0} y={n1(s.size * 0.35 + dy)} fontFamily={s.font} fontWeight={700} fontSize={s.size} textAnchor="middle" fill={s.yel ? '#181614' : '#F5F0E6'}>{c}</text>;
        const rolls = t.roll !== undefined && t.next !== undefined && t.roll > 0.004;
        return (
          <g key={i} transform={`translate(${n1(cx)} ${n1(s.dy)}) rotate(${s.rot.toFixed(2)}) scale(${(1 + (1 - a) * 0.5).toFixed(3)})`} opacity={clamp01(a * 2)}>
            <rect x={n1(-w / 2 + 4)} y={n1(-h / 2 + 6)} width={n1(w)} height={h} fill="#000" opacity={0.35} />
            <rect x={n1(-w / 2)} y={n1(-h / 2)} width={n1(w)} height={h} fill={s.yel ? PAPER.tag : '#181614'} stroke={light && !s.yel ? PAPER.card : 'none'} strokeWidth={light && !s.yel ? 3 : 0} />
            {rolls ? <><clipPath id={`${id}t${i}`}><rect x={n1(-w / 2)} y={n1(-h / 2)} width={n1(w)} height={h} /></clipPath><g clipPath={`url(#${id}t${i})`}>{glyph(t.ch, -t.roll! * h, 'a')}{glyph(t.next!, (1 - t.roll!) * h, 'b')}</g></> : glyph(t.ch, 0, 'a')}
          </g>
        );
      })}
      {unit ? <text x={0} y={n1(h / 2 + 62)} fontFamily={FONT_TYPE} fontSize={50} textAnchor="middle" fill={light ? PAPER.card : PAPER.inkDeep} stroke={light ? '#1F1C19' : '#EFEBE1'} strokeWidth={8} strokeLinejoin="round" paintOrder="stroke" opacity={seg(f, at + 4, at + 12)}>{unit}</text> : null}
    </g>
  );
};
