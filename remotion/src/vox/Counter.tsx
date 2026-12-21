import React from 'react';
import {interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {counterTiles} from './format.ts';
import {BASE_FPS, easeOut, isNum} from './math.ts';
import {RansomTiles, tileAppear} from './paper.tsx';
import {COUNTER_CY, W} from './theme.ts';
import type {CounterSpec} from './types.ts';

/** Ransom-note counter: the tiles slap down, then the number counts up smoothly over ~70 % of the scene. */
export const Counter: React.FC<{spec: CounterSpec; duration: number}> = ({spec, duration}) => {
  const frame = useTempoFrame();
  const to = isNum(spec.to) ? spec.to : 0;
  const from = isNum(spec.from) ? spec.from : 0;
  const start = Math.min(6, Math.max(0, duration - 2));
  const end = Math.max(start + 1, Math.round(duration * 0.7));
  const t = easeOut(interpolate(frame, [start, end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const value = t >= 1 ? to : from + (to - from) * t;
  const tiles = counterTiles(value, spec);
  return (
    <RansomTiles
      tiles={tiles}
      cx={W / 2}
      cy={COUNTER_CY}
      seed={'ctr' + to}
      appear={tileAppear(tiles.length, frame, 0, BASE_FPS)}
    />
  );
};
