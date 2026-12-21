import {fitText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {balanceSplit, splitHeadline, truncate} from './headline.ts';
import {COLORS, FONT_SANS, HEADLINE, W} from './theme.ts';

const WEIGHT = '800';
const MAX_ONE = 84;
const MAX_TWO = 66;
const MIN = 34;

const fit = (line: string, width: number): number =>
  fitText({text: line, withinWidth: width, fontFamily: FONT_SANS, fontWeight: WEIGHT}).fontSize;

export const layoutHeadline = (text: unknown): {lines: string[]; fontSize: number} | null => {
  let lines = splitHeadline(text);
  if (lines.length === 0) return null;
  const inner = HEADLINE.maxWidth - HEADLINE.padX * 2;
  if (lines.length === 1 && fit(lines[0], inner) < 58) lines = balanceSplit(lines[0]);
  const cap = lines.length === 1 ? MAX_ONE : MAX_TWO;
  let size = Math.min(cap, ...lines.map((l) => fit(l, inner)));
  if (size < MIN) {
    // far too long even on two lines: cut it rather than let it shrink to nothing
    const keep = (l: string) => truncate(l, Math.max(4, Math.floor((l.length * size) / MIN)));
    lines = lines.map(keep);
    size = Math.min(cap, Math.max(22, Math.min(...lines.map((l) => fit(l, inner)))));
  }
  return {lines, fontSize: Math.floor(size)};
};

/** The scene's headline: black caps on a Vox-yellow box, on with the cut. */
export const Headline: React.FC<{text: unknown}> = ({text}) => {
  const layout = useMemo(() => layoutHeadline(text), [text]);
  if (!layout) return null;
  return (
    <div
      style={{
        position: 'absolute',
        top: HEADLINE.top,
        left: 0,
        width: W,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          backgroundColor: COLORS.yellow,
          color: COLORS.black,
          padding: `${HEADLINE.padY}px ${HEADLINE.padX}px`,
          fontFamily: FONT_SANS,
          fontWeight: WEIGHT,
          fontSize: layout.fontSize,
          lineHeight: 1.1,
          textAlign: 'center',
          whiteSpace: 'nowrap',
        }}
      >
        {layout.lines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </div>
  );
};
