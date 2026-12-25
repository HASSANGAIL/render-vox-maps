import {measureText} from '@remotion/layout-utils';
import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import type {CaptionPage} from './captions.ts';
import {activeWordIndex, evenWidth, pageAt} from './captions.ts';
import {CAPTION_CY, CAPTION_TOP, FONT_SERIF, PAPER, SAFE, W} from './theme.ts';

const SIZE = 52;
const LINE = 68;

/**
 * Word-level captions in the paper look: ink Caslon on a pale paper strip, 1–2 lines, the spoken word on a
 * mustard tile (same yellow as the FIG tab). Turned on per video with "captions": true.
 */
export const Captions: React.FC<{pages: CaptionPage[]}> = ({pages}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ms = ((frame + 0.5) / fps) * 1000 + 0.5; // half a frame early, so the words change on the frame of the cut
  const page = pageAt(pages, ms);
  if (!page) return null;
  const active = activeWordIndex(page, ms);
  // a word longer than the strip (a 58-letter village) shrinks to fit instead of running off screen
  const widest = Math.max(...page.words.map((w) => measureText({text: w.text, fontFamily: FONT_SERIF, fontSize: SIZE, fontWeight: '400'}).width));
  const size = Math.min(SIZE, Math.floor((SIZE * (SAFE.x1 - SAFE.x0 - 50)) / Math.max(1, widest)));
  const room = CAPTION_TOP.y === null ? SAFE.x1 - SAFE.x0 : evenWidth(page.words.map((w) => measureText({text: w.text, fontFamily: FONT_SERIF, fontSize: size, fontWeight: '400'}).width + 20), SAFE.x1 - SAFE.x0 - 24) + 26;
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        width: W,
        top: CAPTION_TOP.y ?? CAPTION_CY,
        height: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: CAPTION_TOP.y === null ? 'center' : 'flex-start',
      }}
    >
      <div
        style={{
          maxWidth: room,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          backgroundColor: 'rgba(244,241,233,0.93)',
          padding: '6px 12px',
          boxShadow: '0 6px 16px rgba(30,25,15,0.28)',
          fontFamily: FONT_SERIF,
          fontWeight: 400,
          fontSize: size,
          lineHeight: `${LINE}px`,
          maxHeight: LINE * 2,
          overflow: 'hidden',
        }}
      >
        {page.words.map((w, i) => (
          <span
            key={i}
            style={{
              padding: '0 9px',
              margin: '4px 1px',
              lineHeight: `${LINE - 8}px`,
              whiteSpace: 'nowrap',
              color: PAPER.inkDeep,
              backgroundColor: i === active ? PAPER.tag : 'transparent',
            }}
          >
            {w.text}
          </span>
        ))}
      </div>
    </div>
  );
};
