import React from 'react';
import {interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {counterDecimals, odometerCells} from './format.ts';
import {easeOut, isNum} from './math.ts';
import {COLORS, COUNTER_CY, FONT_SANS, W} from './theme.ts';
import type {CounterSpec} from './types.ts';

const SIZE = 104;
const CELL_H = Math.round(SIZE * 1.12);
const DIGIT_W = Math.round(SIZE * 0.66);

const Digit: React.FC<{digit: number; roll: number}> = ({digit, roll}) => (
  <div style={{position: 'relative', width: DIGIT_W, height: CELL_H, overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: 0, textAlign: 'center', translate: `0px ${-roll * CELL_H}px`}}>
      {digit}
    </div>
    <div style={{position: 'absolute', inset: 0, textAlign: 'center', translate: `0px ${(1 - roll) * CELL_H}px`}}>
      {(digit + 1) % 10}
    </div>
  </div>
);

/** Odometer number on a yellow box, rolling from → to over ~70 % of the scene. */
export const Counter: React.FC<{spec: CounterSpec; duration: number}> = ({spec, duration}) => {
  const frame = useTempoFrame();
  const to = isNum(spec.to) ? spec.to : 0;
  const from = isNum(spec.from) ? spec.from : 0;
  const decimals = counterDecimals(to);
  const start = Math.min(6, Math.max(0, duration - 2));
  const end = Math.max(start + 1, Math.round(duration * 0.7));
  const t = easeOut(interpolate(frame, [start, end], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const value = t >= 1 ? to : from + (to - from) * t;
  const cells = odometerCells(value, decimals);
  const unit = (spec.unit ?? '').trim();
  const tight = unit === '%' || unit === '\u00b0';
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top: COUNTER_CY - (CELL_H + 36) / 2,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor: COLORS.yellow,
          color: COLORS.black,
          padding: '18px 34px',
          fontFamily: FONT_SANS,
          fontWeight: 800,
          fontSize: SIZE,
          lineHeight: `${CELL_H}px`,
          height: CELL_H,
          boxSizing: 'content-box',
        }}
      >
        {spec.approx ? <div style={{marginRight: 10}}>{'\u2248'}</div> : null}
        {value < 0 ? <div>{'\u2212'}</div> : null}
        {cells.map((c) =>
          c.kind === 'digit' ? (
            <Digit key={c.key} digit={c.digit} roll={c.roll} />
          ) : (
            <div key={c.key} style={{width: Math.round(SIZE * 0.3), textAlign: 'center'}}>
              {c.char}
            </div>
          ),
        )}
        {unit ? (
          <div style={{marginLeft: tight ? 6 : 22, fontSize: tight ? SIZE * 0.86 : SIZE * 0.62, fontWeight: 700}}>
            {unit}
          </div>
        ) : null}
      </div>
    </div>
  );
};
