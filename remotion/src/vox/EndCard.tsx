import {measureText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {useTempoFrame} from './tempo.ts';
import {sentenceCase} from './headline.ts';
import {Compass, tornPath} from './paper.tsx';
import {FONT_SERIF, PAPER, W} from './theme.ts';

export const WHIP_FRAMES = 8;
/** Top of the inline end card: under the map's centre, over the caption zone (captions end before it). */
export const END_INLINE_Y = 1180;

const CARD_W = 800;
const CARD_H = 230;

/**
 * "Follow for more." on a torn card. Default (Hassan, 21 Dec: "on the same screen, not a new screen"): the card
 * rises over the last map shot, which keeps playing underneath. `full` keeps the old separate paper end screen.
 */
export const EndCard: React.FC<{text: unknown; full?: boolean}> = ({text, full = false}) => {
  const frame = useTempoFrame();
  const title = useMemo(() => sentenceCase(typeof text === 'string' && text.trim() !== '' ? text : 'FOLLOW FOR MORE'), [text]);
  const size = useMemo(() => {
    const w = measureText({text: title, fontFamily: FONT_SERIF, fontSize: 100, fontWeight: '400'}).width;
    return Math.min(100, Math.floor((100 * (CARD_W - 90)) / Math.max(1, w)));
  }, [title]);
  const textW = useMemo(() => measureText({text: title, fontFamily: FONT_SERIF, fontSize: size, fontWeight: '400'}).width, [title, size]);
  const whip = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.1, 0.9, 0.2, 1)} as const;
  const clampI = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
  const draw = interpolate(frame, [12, 26], [0, 1], clampI);
  const x0 = (W - CARD_W) / 2;
  const y0 = full ? 880 : END_INLINE_Y;
  if (!full) {
    return (
      <AbsoluteFill>
        <div style={{position: 'absolute', left: x0, top: y0, width: CARD_W, height: CARD_H, translate: interpolate(frame, [0, 10], ['0px 140px', '0px 0px'], whip), opacity: interpolate(frame, [0, 5], [0, 1], clampI), rotate: '-1.5deg'}}>
          <CardBody title={title} size={size} textW={textW} draw={draw} />
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{backgroundColor: PAPER.paper, translate: interpolate(frame, [0, WHIP_FRAMES], [`${W}px 0px`, '0px 0px'], whip)}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 72% 66% at 50% 50%, rgba(0,0,0,0) 55%, rgba(60,45,20,0.16) 100%)'}} />
      <div style={{position: 'absolute', inset: 0, scale: String(interpolate(frame, [4, 14], [0.7, 1], {...clampI, easing: Easing.bezier(0.2, 1.4, 0.4, 1)})), opacity: interpolate(frame, [4, 8], [0, 1], clampI), rotate: `${interpolate(frame, [4, 40], [-30, 0], clampI)}deg`, transformOrigin: '540px 640px'}}>
        <Compass x={540} y={640} r={2} />
      </div>
      <div style={{position: 'absolute', left: x0, top: y0, width: CARD_W, height: CARD_H, translate: interpolate(frame, [3, 12], ['0px 60px', '0px 0px'], whip), opacity: interpolate(frame, [3, 7], [0, 1], clampI)}}>
        <CardBody title={title} size={size} textW={textW} draw={draw} />
      </div>
    </AbsoluteFill>
  );
};

const CardBody: React.FC<{title: string; size: number; textW: number; draw: number}> = ({title, size, textW, draw}) => (
  <>
        <svg width={CARD_W + 60} height={CARD_H + 60} style={{position: 'absolute', left: -20, top: -20, overflow: 'visible'}}>
      <defs>
        <filter id="endsh" x="-20%" y="-20%" width="140%" height="160%">
          <feGaussianBlur stdDeviation={10} />
        </filter>
      </defs>
      <path d={tornPath(CARD_W, CARD_H, 'end')} transform="translate(20 26)" fill="rgba(30,25,15,0.43)" filter="url(#endsh)" />
      <path d={tornPath(CARD_W, CARD_H, 'end')} transform="translate(20 20)" fill={PAPER.card} />
    </svg>
    <div style={{position: 'absolute', left: 0, width: CARD_W, top: (CARD_H - size * 1.2) / 2, textAlign: 'center', fontFamily: FONT_SERIF, fontSize: size, lineHeight: 1.2, color: '#1C1A17', whiteSpace: 'nowrap'}}>
      <span style={{position: 'relative', display: 'inline-block'}}>
        <svg width={textW + 24} height={34} style={{position: 'absolute', left: -6, bottom: -16, overflow: 'visible'}}>
          <clipPath id="endul">
            <rect x={0} y={-10} width={(textW + 24) * draw} height={60} />
          </clipPath>
          <g clipPath="url(#endul)" stroke={PAPER.tag} strokeOpacity={0.65} strokeWidth={4} strokeLinecap="round">
            {[0, 1, 2, 3, 4, 5, 6].map((k) => (
              <line key={k} x1={4} y1={10 + k * 2.5 + Math.sin(k) * 2} x2={textW + 16} y2={8 + k * 2.5} />
            ))}
          </g>
        </svg>
        <span style={{position: 'relative'}}>{title}</span>
      </span>
    </div>
  </>
);
