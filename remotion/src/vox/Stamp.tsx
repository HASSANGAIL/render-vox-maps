import React from 'react';
import {useTempoFrame} from './tempo.ts';
import {BASE_FPS} from './math.ts';
import {RansomTiles, tileAppear} from './paper.tsx';
import {W} from './theme.ts';

const SHAKE: [number, number][] = [
  [9, -6],
  [-7, 5],
  [5, -3],
  [-3, 2],
  [2, -1],
  [-1, 0],
];

export const stampFrame = (duration: number): number => Math.max(1, Math.min(duration - 2, Math.round(duration * 0.3)));

/** Offset of the shake that follows the stamp landing (also used to rattle the map). */
export const stampShake = (frame: number, duration: number, at = stampFrame(duration)): [number, number] => {
  const k = Math.floor(frame - (at + 3));
  return k >= 0 && k < SHAKE.length ? SHAKE[k] : [0, 0];
};

/** A word or symbol slapped on as big ransom-note tiles, then a short shake. */
export const Stamp: React.FC<{text: string; duration: number; at?: number; cy?: number}> = ({text, duration, at: on, cy = 820}) => {
  const frame = useTempoFrame();
  const at = on ?? stampFrame(duration);
  const word = text.trim().toUpperCase();
  if (frame < at || word === '') return null;
  const tiles = [...word].map((ch) => ({ch}));
  const big = tiles.length === 1 ? 2.4 : tiles.length <= 4 ? 1.5 : 1.15;
  const [sx, sy] = stampShake(frame, duration, at);
  return (
    <div style={{position: 'absolute', inset: 0, translate: `${sx}px ${sy}px`}}>
      <RansomTiles tiles={tiles} cx={W / 2} cy={cy} seed={'stamp' + word} scale={big} appear={tileAppear(tiles.length, frame, at, BASE_FPS)} />
    </div>
  );
};
