// Pieces of the approved engraved paper-map look (v3, 21 Dec 2026).
// Values come from scripts/look-study/v3_engraved_atlas.py and docs/vox-template/STYLE-paper-map.md.
import {measureText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {interpolate, random, spring} from 'remotion';
import {balanceSplit} from './headline.ts';
import {clamp01, easeOut} from './math.ts';
import {FIG, FONT_MARKER, FONT_MONO, FONT_SERIF, FONT_TYPE, PAPER} from './theme.ts';

const clampI = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Torn-paper outline of a w×h card: ragged top and bottom, slightly uneven sides. Deterministic. */
export const tornPath = (w: number, h: number, seed: string): string => {
  const n = 40;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) pts.push([(w * i) / n, random(seed + 't' + i) * 5]);
  pts.push([w - random(seed + 'r') * 4, h / 2]);
  for (let i = n; i >= 0; i--) pts.push([(w * i) / n, h - random(seed + 'b' + i) * 7]);
  pts.push([random(seed + 'l') * 4, h / 2]);
  return 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';
};

/** Marker highlight under a line of text, drawn left to right as `draw` goes 0 → 1. */
const MarkerUnderline: React.FC<{width: number; draw: number}> = ({width, draw}) => (
  <svg width={width + 24} height={30} style={{position: 'absolute', left: -4, bottom: -18, overflow: 'visible'}}>
    <defs>
      <clipPath id={'ul' + Math.round(width)}>
        <rect x={0} y={-10} width={(width + 24) * clamp01(draw)} height={50} />
      </clipPath>
    </defs>
    <g clipPath={`url(#ul${Math.round(width)})`} stroke={PAPER.tag} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round">
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <line key={k} x1={4} y1={10 + k * 2 + Math.sin(k) * 2} x2={width + 14} y2={8 + k * 2} />
      ))}
    </g>
  </svg>
);

/** FIG card: torn paper top left, yellow FIG tab, Caslon title, marker underline on the last line. */
export const FigCard: React.FC<{title: string; fig: number; frame: number}> = ({title, fig, frame}) => {
  const layout = useMemo(() => {
    const inner = FIG.w - 68;
    const width = (t: string, s: number) => measureText({text: t, fontFamily: FONT_SERIF, fontSize: s, fontWeight: '400'}).width;
    let lines = [title];
    if (width(title, FIG.size) > inner) lines = balanceSplit(title);
    let size: number = FIG.size;
    for (const l of lines) size = Math.min(size, Math.floor((FIG.size * inner) / Math.max(1, width(l, FIG.size))));
    size = Math.max(40, size);
    const line = Math.round((size / FIG.size) * FIG.line);
    const h = 62 + line * lines.length + 42 - (lines.length > 1 ? 20 : 0);
    return {lines, size, line, h, last: width(lines[lines.length - 1], size)};
  }, [title]);
  if (!title) return null;
  const seed = 'fig' + fig;
  const t = easeOut(clamp01(frame / 5));
  const tab = 'FIG. ' + String(fig).padStart(2, '0');
  return (
    <div style={{position: 'absolute', left: FIG.x, top: FIG.y, width: FIG.w, height: layout.h, opacity: t, translate: `0px ${(1 - t) * -14}px`}}>
      <svg width={FIG.w + 60} height={layout.h + 60} style={{position: 'absolute', left: -20, top: -20, overflow: 'visible'}}>
        <defs>
          <filter id={'sh' + fig} x="-20%" y="-20%" width="140%" height="160%">
            <feGaussianBlur stdDeviation={10} />
          </filter>
        </defs>
        <path d={tornPath(FIG.w, layout.h, seed)} transform="translate(20 26)" fill="rgba(30,25,15,0.43)" filter={`url(#sh${fig})`} />
        <path d={tornPath(FIG.w, layout.h, seed)} transform="translate(20 20)" fill={PAPER.card} />
      </svg>
      <div style={{position: 'absolute', left: 14, top: 12, background: PAPER.tag, color: PAPER.ink, fontFamily: FONT_MONO, fontWeight: 700, fontSize: 22, lineHeight: '30px', padding: '0 7px'}}>{tab}</div>
      <div style={{position: 'absolute', left: 34, top: 62 - (layout.size * 0.12), fontFamily: FONT_SERIF, fontSize: layout.size, lineHeight: `${layout.line}px`, color: '#1C1A17', whiteSpace: 'nowrap'}}>
        {layout.lines.map((l, i) => (
          <div key={i} style={{position: 'relative'}}>
            {i === layout.lines.length - 1 ? <MarkerUnderline width={layout.last} draw={interpolate(frame, [4, 16], [0, 1], clampI)} /> : null}
            <span style={{position: 'relative'}}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

import type {Tile} from './format.ts';
export type {Tile};

export const tileStyle = (i: number, seed: string, scale: number) => {
  const yel = i % 2 === 0;
  const mono = i % 3 === 0;
  const size = Math.round((70 + random(seed + 's' + i) * 26) * scale);
  return {
    yel,
    font: mono ? FONT_MONO : FONT_SERIF,
    size,
    rot: (random(seed + 'r' + i) - 0.5) * 14,
    dy: (random(seed + 'y' + i) - 0.5) * 10 * scale,
  };
};

/**
 * Ransom-note tiles: one cut-out tile per character, yellow and ink in turn, each a little
 * rotated. A tile with `roll` shows its digit sliding up to `next` (odometer), so a count
 * moves every frame instead of jumping. Hidden tiles keep their place (fixed layout).
 */
/** Widest a row of tiles may be, in px of the 1080 frame. */
import {TILE_MAX_W} from './format.ts';
export {TILE_MAX_W};

export const RansomTiles: React.FC<{tiles: Tile[]; cx: number; cy: number; seed: string; scale?: number; appear?: number[]; /** On a dark picture: the ink tiles get a pale edge. */ light?: boolean}> = ({
  tiles,
  light,
  cx,
  cy,
  seed,
  scale: wanted = 1,
  appear,
}) => {
  const measure = (sc: number) => {
    const st = tiles.map((_, i) => tileStyle(i, seed, sc));
    const wd = tiles.map((t, i) =>
      t.ch === ' ' ? 40 * sc : Math.max(60 * sc, measureText({text: t.ch === '' ? '0' : t.ch, fontFamily: st[i].font, fontSize: st[i].size, fontWeight: '700'}).width + 26 * sc),
    );
    return {st, wd, tot: wd.reduce((a, b) => a + b - 6 * sc, 6 * sc)};
  };
  // Never wider than the frame: long words shrink to fit (they used to run off screen).
  let scale = wanted;
  let m = measure(scale);
  if (m.tot > TILE_MAX_W) {
    scale = (wanted * TILE_MAX_W) / m.tot;
    m = measure(scale);
  }
  const H = Math.round(130 * scale);
  const styles = m.st;
  const widths = m.wd;
  const total = m.tot;
  let x = cx - total / 2;
  return (
    <>
      {tiles.map((t, i) => {
        const left = x;
        x += widths[i] - 6 * scale;
        if (t.ch === ' ' || t.hidden) return null;
        const s = styles[i];
        const a = appear ? appear[i] ?? 1 : 1;
        if (a <= 0) return null;
        const fg = s.yel ? '#181614' : '#F5F0E6';
        const glyph = (c: string, ty: number) => (
          <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', translate: `0px ${ty}px`}}>{c}</div>
        );
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left,
              top: cy - H / 2 + s.dy,
              width: widths[i],
              height: H,
              rotate: `${s.rot.toFixed(2)}deg`,
              scale: String(1 + (1 - a) * 0.5),
              opacity: clamp01(a * 2),
              background: s.yel ? PAPER.tag : '#181614',
              boxShadow: '4px 6px 0 rgba(0,0,0,0.35)',
              ...(light && !s.yel ? {border: `3px solid ${PAPER.card}`, boxSizing: 'border-box' as const} : {}),
              color: fg,
              fontFamily: s.font,
              fontWeight: 700,
              fontSize: s.size,
              lineHeight: 1,
              overflow: 'hidden',
            }}
          >
            {t.roll !== undefined && t.next !== undefined ? (
              <>
                {glyph(t.ch, -t.roll * H)}
                {glyph(t.next, (1 - t.roll) * H)}
              </>
            ) : (
              glyph(t.ch, 0)
            )}
          </div>
        );
      })}
    </>
  );
};

/** Drop-in of a row of tiles: each lands 2 frames after the one before. */
export const tileAppear = (n: number, frame: number, start: number, fps: number): number[] =>
  Array.from({length: n}, (_, i) => clamp01(spring({frame: frame - start - i * 2, fps, config: {damping: 14, stiffness: 220}, durationInFrames: 10})));

/** Compass rose (v3): two rings, 8 points, the cardinal ones long. */
export const Compass: React.FC<{x: number; y: number; r?: number}> = ({x, y, r = 1}) => (
  <svg width={160 * r} height={160 * r} viewBox="-80 -80 160 160" style={{position: 'absolute', left: x - 80 * r, top: y - 80 * r}}>
    <circle r={46} fill="none" stroke={PAPER.ink} strokeWidth={2} />
    <circle r={38} fill="none" stroke={PAPER.ink} strokeWidth={1} />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const rad = (a * Math.PI) / 180;
      const L = a % 90 === 0 ? 62 : 40;
      const tip = [L * Math.sin(rad), -L * Math.cos(rad)];
      const l = [7 * Math.cos(rad), 7 * Math.sin(rad)];
      return (
        <g key={a}>
          <polygon points={`${tip[0]},${tip[1]} ${l[0]},${l[1]} 0,0`} fill={PAPER.ink} />
          <polygon points={`${tip[0]},${tip[1]} ${-l[0]},${-l[1]} 0,0`} fill={PAPER.paper} stroke={PAPER.ink} strokeWidth={1} />
        </g>
      );
    })}
  </svg>
);

/** A small island outline (unit size, centred), irregular but fixed per name. */
export const islandPath = (seed: string, size: number): string => {
  const n = 22;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.5 * (0.82 + 0.3 * random(seed + i) + 0.08 * Math.sin(a * 3));
    const x = Math.cos(a) * r * 1.45;
    const y = Math.sin(a) * r * 0.85;
    const c = Math.cos(-0.6);
    const s = Math.sin(-0.6);
    pts.push(((x * c - y * s) * size).toFixed(1) + ',' + ((x * s + y * c) * size).toFixed(1));
  }
  return 'M' + pts.join('L') + 'Z';
};

/**
 * Land too small for the map data, drawn as land. Hot = the scene's key place:
 * mustard with halftone, 4 px ink outline, soft paper shadow. Otherwise plain and thin.
 */
export const Island: React.FC<{x: number; y: number; size: number; hot: boolean; seed: string; pop: number; id: string}> = ({x, y, size, hot, seed, pop, id}) => (
  <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${Math.max(0.01, pop).toFixed(4)})`}>
    <defs>
      <pattern id={'ht' + id} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx={3.5} cy={3.5} r={1.5} fill={PAPER.hatch} fillOpacity={0.45} />
      </pattern>
      <filter id={'is' + id} x="-60%" y="-60%" width="220%" height="220%">
        <feDropShadow dx={6} dy={9} stdDeviation={6} floodColor="#1E190F" floodOpacity={0.45} />
      </filter>
    </defs>
    <g filter={hot ? `url(#is${id})` : undefined}>
      <path d={islandPath(seed, size)} fill={PAPER.mustard} stroke={PAPER.ink} strokeWidth={hot ? 4 : 2} strokeLinejoin="round" />
    </g>
    <path d={islandPath(seed, size)} fill={`url(#ht${id})`} />
  </g>
);

/** Handwritten note in marker, written on left to right. */
export const MarkerNote: React.FC<{text: string; x: number; y: number; draw: number}> = ({text, x, y, draw}) => {
  const w = useMemo(() => measureText({text, fontFamily: FONT_MARKER, fontSize: 46, fontWeight: '400'}).width, [text]);
  if (draw <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.max(90, Math.min(990 - w, x)),
        top: y,
        rotate: '-4deg',
        fontFamily: FONT_MARKER,
        fontSize: 46,
        color: '#141414',
        whiteSpace: 'nowrap',
        clipPath: `inset(-20px ${(1 - clamp01(draw)) * 100}% -20px -10px)`,
      }}
    >
      {text}
    </div>
  );
};

export const TYPE_FONT = FONT_TYPE;
