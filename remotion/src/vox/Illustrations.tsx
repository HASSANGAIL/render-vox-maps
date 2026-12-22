// Illustrations drawn over the plate in the approved engraved paper-map look (Hassan, 21 Dec: "nothing on screen
// explained it; there was a wall and it never showed"): dikes as the classic map dike symbol, hatched areas, and a
// cross-section card that shows land below the sea behind a dike.
import React from 'react';
import {interpolate} from 'remotion';
import {tornPath} from './paper.tsx';
import {FONT_TYPE, PAPER} from './theme.ts';

const RED = '#C6282E';
type P = [number, number];

const lenOf = (pts: P[]) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/** The first `t` (0–1) of a polyline. */
export const partOf = (pts: P[], t: number): P[] => {
  if (pts.length < 2 || t >= 1) return pts;
  let left = lenOf(pts) * Math.max(0, t);
  const out: P[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d >= left) {
      const k = d === 0 ? 0 : left / d;
      out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]);
      return out;
    }
    out.push(pts[i]);
    left -= d;
  }
  return out;
};

/** Dike symbol: mustard band with a heavy ink edge and short teeth on one side, drawn on with `t`. */
export const Wall: React.FC<{pts: P[]; t: number}> = ({pts, t}) => {
  const part = partOf(pts, t);
  if (part.length < 2) return null;
  const d = part.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const teeth: React.ReactNode[] = [];
  let acc = 0;
  for (let i = 1; i < part.length; i++) {
    const [ax, ay] = part[i - 1];
    const [bx, by] = part[i];
    const L = Math.hypot(bx - ax, by - ay);
    if (L < 0.01) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    for (let s = (16 - (acc % 16)) % 16; s < L; s += 16) {
      const x = ax + ux * s, y = ay + uy * s;
      teeth.push(<line key={i + ':' + s} x1={x - uy * 9} y1={y + ux * 9} x2={x - uy * 22} y2={y + ux * 22} />);
    }
    acc += L;
  }
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <polyline points={d} fill="none" stroke={PAPER.inkDeep} strokeWidth={18} />
      <polyline points={d} fill="none" stroke={PAPER.tag} strokeWidth={9} />
      <g stroke={PAPER.inkDeep} strokeWidth={4}>{teeth}</g>
    </g>
  );
};

/** A hatched area (flood, polder) with an ink edge; fades in. */
export const Area: React.FC<{pts: P[]; fill: 'red' | 'yellow'; a: number; id: string}> = ({pts, fill, a, id}) => {
  if (pts.length < 3 || a <= 0) return null;
  const c = fill === 'red' ? RED : PAPER.mustard;
  const d = 'M' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';
  return (
    <g opacity={a}>
      <defs>
        <pattern id={'h' + id} width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width={12} height={12} fill={c} fillOpacity={0.28} />
          <line x1={0} y1={0} x2={0} y2={12} stroke={c} strokeWidth={5} />
        </pattern>
      </defs>
      <path d={d} fill={`url(#h${id})`} stroke={c} strokeWidth={4} strokeDasharray="10 6" strokeLinejoin="round" />
    </g>
  );
};

export const SECTION = {x: 130, y: 1000, w: 820, h: 330} as const;

/**
 * Cross-section card: North Sea on the left (engraved hachure), the dike (mustard, ink edge), the land on the right
 * lying below the dashed sea-level line, with a depth tag. `breach`: the dike is broken and the sea pours through.
 */
export const SectionCard: React.FC<{frame: number; depth?: string; breach?: boolean}> = ({frame, depth, breach}) => {
  const k = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
  const inn = interpolate(frame, [2, 12], [0, 1], k);
  if (inn <= 0) return null;
  const lvl = interpolate(frame, [12, 30], [0, 1], k); // sea-level line draws across
  const pour = breach ? interpolate(frame, [20, 50], [0, 1], k) : 0;
  const {w, h} = SECTION;
  const sea = 150; // sea level y inside the card
  const land = 220; // land surface (below sea level)
  const dk = {x0: 300, x1: 470, top: 92};
  const crest = breach ? `L ${dk.x0 + 60},${dk.top} L ${dk.x0 + 78},${dk.top + 46} L ${dk.x0 + 96},${dk.top + 40} L ${dk.x0 + 110},${dk.top}` : '';
  const dikePath = `M ${dk.x0 - 40},${h - 40} L ${dk.x0 + 40},${dk.top} ${crest} L ${dk.x1 - 40},${dk.top} L ${dk.x1 + 40},${land} L ${dk.x1 + 40},${h - 40} Z`;
  return (
    <div style={{position: 'absolute', left: SECTION.x, top: SECTION.y, width: w, height: h, opacity: inn, translate: `0px ${(1 - inn) * 60}px`, rotate: '0.8deg'}}>
      <svg width={w + 60} height={h + 60} style={{position: 'absolute', left: -20, top: -20, overflow: 'visible'}}>
        <defs>
          <filter id="secsh" x="-20%" y="-20%" width="140%" height="160%">
            <feGaussianBlur stdDeviation={9} />
          </filter>
          <clipPath id="secclip">
            <path d={tornPath(w, h, 'section')} />
          </clipPath>
        </defs>
        <path d={tornPath(w, h, 'section')} transform="translate(20 26)" fill={PAPER.shadow} filter="url(#secsh)" />
        <g transform="translate(20 20)">
          <path d={tornPath(w, h, 'section')} fill={PAPER.card} />
          <g clipPath="url(#secclip)">
            {/* sea: engraved horizontal hachure */}
            <g stroke={PAPER.ink} strokeWidth={1.6} opacity={0.75}>
              {Array.from({length: 22}, (_, i) => (
                <line key={i} x1={0} y1={sea + 4 + i * 8} x2={dk.x0 + 40 - (i * 8 * 80) / (h - 40 - dk.top)} y2={sea + 4 + i * 8} />
              ))}
            </g>
            {/* wave crests on the sea surface */}
            <path d={Array.from({length: 9}, (_, i) => `M ${i * 38},${sea} q 10,-9 19,0 q 9,9 19,0`).join(' ')} fill="none" stroke={PAPER.inkDeep} strokeWidth={3} />
            {/* land behind the dike, lying low */}
            <path d={`M ${dk.x1 + 40},${land} L ${w},${land - 6} L ${w},${h} L ${dk.x1 + 40},${h} Z`} fill={PAPER.mustard} fillOpacity={0.55} stroke={PAPER.inkDeep} strokeWidth={4} />
            <g stroke={PAPER.hatch} strokeWidth={2} opacity={0.6}>
              {Array.from({length: 18}, (_, i) => (
                <line key={i} x1={dk.x1 + 60 + i * 18} y1={land + 10} x2={dk.x1 + 40 + i * 18} y2={h} />
              ))}
            </g>
            {/* the dike */}
            <path d={dikePath} fill={PAPER.tag} stroke={PAPER.inkDeep} strokeWidth={5} strokeLinejoin="round" />
            {/* sea pours through a breach */}
            {pour > 0 ? (
              <path
                d={`M ${dk.x0 + 70},${dk.top + 30} C ${dk.x0 + 140},${dk.top + 30} ${dk.x1 + 20},${land - 30} ${dk.x1 + 40 + pour * 250},${land - 4}`}
                fill="none"
                stroke={RED}
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={`${pour * 520} 999`}
              />
            ) : null}
            {/* sea level, carried over the land as a dashed line */}
            <line x1={0} y1={sea} x2={w * lvl} y2={sea} stroke={PAPER.inkDeep} strokeWidth={3} strokeDasharray="14 9" />
            {depth && lvl > 0.8 ? (
              <g opacity={interpolate(lvl, [0.8, 1], [0, 1])}>
                <line x1={w - 120} y1={sea + 6} x2={w - 120} y2={land - 12} stroke={PAPER.inkDeep} strokeWidth={3} />
                <path d={`M ${w - 130},${land - 26} L ${w - 120},${land - 8} L ${w - 110},${land - 26} Z`} fill={PAPER.inkDeep} />
              </g>
            ) : null}
          </g>
        </g>
      </svg>
      <div style={{position: 'absolute', left: 18, top: 18, fontFamily: FONT_TYPE, fontSize: 28, color: PAPER.inkDeep, background: 'rgba(244,241,233,0.9)', padding: '0 6px'}}>NORTH SEA</div>
      <div style={{position: 'absolute', left: dk.x0 - 10, top: dk.top - 56, fontFamily: FONT_TYPE, fontSize: 28, color: PAPER.inkDeep}}>{breach ? 'BREACH' : 'DIKE'}</div>
      <div style={{position: 'absolute', right: 150, top: sea - 46, fontFamily: FONT_TYPE, fontSize: 24, color: PAPER.inkDeep}}>SEA LEVEL</div>
      {depth && lvl > 0.9 ? (
        <div style={{position: 'absolute', right: 18, top: land - 4, background: PAPER.inkDeep, color: PAPER.tag, fontFamily: FONT_TYPE, fontSize: 34, padding: '2px 10px'}}>{depth}</div>
      ) : null}
    </div>
  );
};

