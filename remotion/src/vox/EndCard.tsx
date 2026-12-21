import {fitText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {BASE_FPS} from './math.ts';
import {balanceSplit, splitHeadline} from './headline.ts';
import {COLORS, FONT_SANS, SAFE, W} from './theme.ts';

export const WHIP_FRAMES = 8;

/** Our own mark: a black disc with a meridian, a parallel and one yellow pin. No real logos. */
const Mark: React.FC = () => (
  <svg width={220} height={220} viewBox="-110 -110 220 220">
    <circle r={104} fill={COLORS.black} />
    <ellipse rx={46} ry={104} fill="none" stroke={COLORS.yellow} strokeWidth={7} />
    <path d="M -104 0 H 104" stroke={COLORS.yellow} strokeWidth={7} />
    <path d="M -90 -52 Q 0 -28 90 -52" fill="none" stroke={COLORS.yellow} strokeWidth={7} />
    <circle cx={34} cy={30} r={19} fill={COLORS.yellow} stroke={COLORS.black} strokeWidth={8} />
  </svg>
);

/** Full yellow card that whips in over the last map frame. */
export const EndCard: React.FC<{text: unknown}> = ({text}) => {
  const frame = useTempoFrame();
  const fps = BASE_FPS;
  const lines = useMemo(() => {
    let l = splitHeadline(typeof text === 'string' && text.trim() !== '' ? text : 'FOLLOW FOR MORE');
    if (l.length === 1 && l[0].length > 9) l = balanceSplit(l[0]);
    return l;
  }, [text]);
  const fontSize = useMemo(() => {
    const inner = SAFE.x1 - SAFE.x0 - 40;
    return Math.floor(
      Math.min(190, ...lines.map((l) => fitText({text: l, withinWidth: inner, fontFamily: FONT_SANS, fontWeight: '900'}).fontSize)),
    );
  }, [lines]);
  const whip = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.1, 0.9, 0.2, 1)} as const;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.yellow,
        translate: interpolate(frame, [0, WHIP_FRAMES], [`${W}px 0px`, '0px 0px'], whip),
      }}
    >
      {/* streak that trails the whip */}
      <div
        style={{
          position: 'absolute',
          left: -260,
          top: 0,
          width: 260,
          height: '100%',
          background: `linear-gradient(90deg, rgba(250,238,0,0), ${COLORS.yellow})`,
          opacity: interpolate(frame, [0, WHIP_FRAMES], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}
      />
      <AbsoluteFill
        style={{
          alignItems: 'center',
          justifyContent: 'flex-start',
          paddingTop: 500,
          // the card never sits perfectly still (CARD_DRIFT)
          translate: interpolate(frame, [0, 4 * fps], ['0px 14px', '0px -14px'], {extrapolateRight: 'clamp'}),
        }}
      >
        <div
          style={{
            scale: interpolate(frame, [4, 14], [0.6, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.2, 1.4, 0.4, 1),
            }),
            opacity: interpolate(frame, [4, 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
          }}
        >
          <Mark />
        </div>
        <div
          style={{
            marginTop: 70,
            fontFamily: FONT_SANS,
            fontWeight: 900,
            fontSize,
            lineHeight: 1.02,
            color: COLORS.black,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            translate: interpolate(frame, [3, 12], ['120px 0px', '0px 0px'], whip),
          }}
        >
          {lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
        <div
          style={{
            marginTop: 56,
            width: interpolate(frame, [10, 22], [0, 420], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            }),
            height: 16,
            backgroundColor: COLORS.black,
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
