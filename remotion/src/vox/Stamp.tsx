import {fitText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {COLORS, FONT_SANS, H, W} from './theme.ts';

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
export const stampShake = (frame: number, duration: number): [number, number] => {
  const k = Math.floor(frame - (stampFrame(duration) + 3));
  return k >= 0 && k < SHAKE.length ? SHAKE[k] : [0, 0];
};

/** A word or symbol slammed on: 3 frames down to size, then a short shake. */
export const Stamp: React.FC<{text: string; duration: number}> = ({text, duration}) => {
  const frame = useTempoFrame();
  const at = stampFrame(duration);
  const word = text.trim();
  const isWord = [...word].length > 1;
  const fontSize = useMemo(() => {
    const f = fitText({text: word, withinWidth: isWord ? 560 : 400, fontFamily: FONT_SANS, fontWeight: '900'}).fontSize;
    return Math.min(isWord ? 190 : 430, f);
  }, [word, isWord]);
  if (frame < at || word === '') return null;
  const [sx, sy] = stampShake(frame, duration);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: W,
        height: H,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        translate: `${sx}px ${sy}px`,
      }}
    >
      <div
        style={{
          marginTop: isWord ? 690 : 560,
          rotate: '-6deg',
          scale: interpolate(frame, [at, at + 3], [2.1, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
          opacity: interpolate(frame, [at, at + 2], [0.4, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
          fontFamily: FONT_SANS,
          fontWeight: 900,
          fontSize,
          lineHeight: 1,
          color: COLORS.black,
          whiteSpace: 'nowrap',
          ...(isWord
            ? {backgroundColor: COLORS.yellow, border: `12px solid ${COLORS.black}`, padding: '18px 40px 22px'}
            : {WebkitTextStroke: `22px ${COLORS.yellow}`, paintOrder: 'stroke fill'}),
        }}
      >
        {word}
      </div>
    </div>
  );
};
