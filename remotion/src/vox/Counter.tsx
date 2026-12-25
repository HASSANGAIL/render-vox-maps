import React from 'react';
import {interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {counterTiles} from './format.ts';
import {BASE_FPS, clamp01, isNum} from './math.ts';

import {RansomTiles, tileAppear} from './paper.tsx';
import {COUNTER_CY, W} from './theme.ts';
import type {CounterSpec} from './types.ts';

/** Frames (at 30 fps tempo) from the first move to the final number: 0.8 s. */
export const COUNTER_RUN = 24;

/**
 * Ransom-note counter: the tiles slap down, then the number runs up fast and settles softly on its value
 * (Hassan, 21 Dec: an animation that reaches the number at once with a soft end, not a slow real count).
 */
export const Counter: React.FC<{spec: CounterSpec; duration: number; at?: number; cy?: number; run?: number; leaveAt?: number; light?: boolean}> = ({spec, duration, at = 0, cy = COUNTER_CY, run = COUNTER_RUN, leaveAt, light}) => {
  const frame = useTempoFrame() - at;
  const to = isNum(spec.to) ? spec.to : 0;
  const from = isNum(spec.from) ? spec.from : 0;
  const start = Math.min(4, Math.max(0, duration - 2));
  const end = Math.max(start + 1, Math.min(start + run, duration - at - 1));
  const u = interpolate(frame, [start, end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const t = 1 - Math.pow(1 - u, 4); // fast start, long soft landing
  const value = t >= 1 ? to : from + (to - from) * t;
  const tiles = counterTiles(value, spec);
  if (frame < 0) return null;
  return (
    <RansomTiles
      tiles={tiles}
      cx={W / 2}
      cy={cy}
      light={light}
      seed={'ctr' + to}
      appear={tileAppear(tiles.length, frame, 0, BASE_FPS).map((a, i) => (leaveAt === undefined ? a : a * (1 - clamp01((frame + at - leaveAt - i * 0.7) / 6))))}
    />
  );
};
