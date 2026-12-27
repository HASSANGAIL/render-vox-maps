// Layout 'cards': what lights up on the map while its name is spoken (countries, states) and lines drawn on it
// (rivers, borders, meridians, routes). Drawn over the painted plate, through the same camera.
import React from 'react';
import type {Cam} from './camera.ts';
import {toScreen} from './camera.ts';
import type {PlateGeom} from './geo/build.ts';
import {clamp01, easeInOut, lerp} from './math.ts';
import type {MapPlan} from './plan.ts';
import {ANCHOR, H, PAPER, W} from './theme.ts';

const RED = '#C6282E';
const svg = {position: 'absolute', left: 0, top: 0} as const;

/** Regions: mustard hatch (the subject), grey hachure (the other side), red hatch (trouble). */
export const Highlights: React.FC<{plan: MapPlan; geom: PlateGeom; cam: Cam; frame: number}> = ({plan, geom, cam, frame}) => {
  if (!plan.regions.length) return null;
  const s = 1 / cam.z;
  const id = 'hl' + plan.span.index;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={svg}>
      <defs>
        <pattern id={id + 'yellow'} width={9 * s} height={9 * s} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d={`M0 0H${9 * s}M0 0V${9 * s}`} stroke={PAPER.hatch} strokeWidth={2.2 * s} opacity={0.42} />
        </pattern>
        <pattern id={id + 'grey'} width={11 * s} height={11 * s} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d={`M0 0V${11 * s}`} stroke={PAPER.ink} strokeWidth={3 * s} opacity={0.6} />
        </pattern>
        <pattern id={id + 'red'} width={13 * s} height={13 * s} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d={`M0 0V${13 * s}`} stroke={RED} strokeWidth={7 * s} opacity={0.9} />
        </pattern>
      </defs>
      <g transform={`translate(${(ANCHOR.x - cam.z * cam.fx).toFixed(2)} ${(ANCHOR.y - cam.z * cam.fy).toFixed(2)}) scale(${cam.z.toFixed(5)})`}>
        {plan.regions.map((r) => {
          const a = r.fresh ? clamp01((frame - r.at0) / 7) : 1;
          const d = geom.regionPath(r.id);
          if (a <= 0 || !d) return null;
          const wash = r.fill === 'yellow' ? PAPER.mustard : r.fill === 'red' ? '#E9B9AE' : '#BDB6A6';
          return (
            <g key={r.id} opacity={a}>
              <path d={d} fill={wash} fillOpacity={r.fill === 'yellow' ? 0.84 : 0.7} />
              <path d={d} fill={`url(#${id + r.fill})`} />
              <path d={d} fill="none" stroke={PAPER.ink} strokeWidth={3.4 * s} strokeLinejoin="round" />
            </g>
          );
        })}
        {geom.lakes ? <path d={geom.lakes} fill={PAPER.paper} stroke={PAPER.ink} strokeWidth={1.8 * s} strokeOpacity={0.8} /> : null}
      </g>
    </svg>
  );
};

type P = [number, number];
const cut = (pts: P[], t: number): P[] => {
  if (t >= 1) return pts;
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = len.reduce((a, b) => a + b, 0) * t;
  const out: P[] = [pts[0]];
  for (let i = 0; i < len.length; i++) {
    if (left >= len[i]) { out.push(pts[i + 1]); left -= len[i]; continue; }
    const u = left / Math.max(1e-6, len[i]);
    out.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]);
    break;
  }
  return out;
};
const D = (pts: P[]) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

/** Child of the scene's svg (screen px). */
export const MapLines: React.FC<{plan: MapPlan; cam: Cam; frame: number}> = ({plan, cam, frame}) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {plan.lines.map((l, i) => {
      const t = l.draw ? easeInOut(clamp01((frame - l.at0) / 24)) : 1;
      if (t <= 0) return null;
      const parts = l.pts.map((ln) => cut(ln.map((q) => toScreen(cam, q) as P), t)).filter((q) => q.length >= 2);
      const d = parts.map(D).join('');
      if (!d) return null;
      if (l.kind === 'river') return <g key={i}><path d={d} stroke={PAPER.ink} strokeWidth={13} /><path d={d} stroke={PAPER.card} strokeWidth={7} /></g>;
      if (l.kind === 'border') return <g key={i}><path d={d} stroke={PAPER.tag} strokeWidth={17} strokeOpacity={0.75} /><path d={d} stroke={PAPER.inkDeep} strokeWidth={6} strokeDasharray="20 12" strokeLinecap="butt" /></g>;
      if (l.kind === 'red') return <path key={i} d={d} stroke={RED} strokeWidth={9} />;
      if (l.kind === 'route') {
        if (t < 0.12) return null; // no arrowhead floating alone before its dashes
        const last = parts[parts.length - 1], [x, y] = last[last.length - 1];
        let j = last.length - 2;
        while (j > 0 && Math.hypot(last[j][0] - x, last[j][1] - y) < 14) j--;
        const an = Math.atan2(y - last[j][1], x - last[j][0]), s = 28;
        return (
          <g key={i}>
            <path d={d} stroke={PAPER.card} strokeWidth={12} strokeOpacity={0.8} />
            <path d={d} stroke={PAPER.inkDeep} strokeWidth={6.5} strokeDasharray="14 11" strokeLinecap="butt" />
            <path d={`M${x + Math.cos(an) * 10} ${y + Math.sin(an) * 10}L${x - Math.cos(an - 0.5) * s} ${y - Math.sin(an - 0.5) * s}L${x - Math.cos(an + 0.5) * s} ${y - Math.sin(an + 0.5) * s}Z`} fill={PAPER.inkDeep} />
          </g>
        );
      }
      return <path key={i} d={d} stroke={PAPER.ink} strokeWidth={4.5} strokeDasharray="18 11" strokeLinecap="butt" />;
    })}
  </g>
);
