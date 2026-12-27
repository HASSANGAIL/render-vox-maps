// Picture cards in the approved engraved paper-map look: a torn paper card under the map that shows what the voice
// is saying ("nothing on screen explained it" was the note that led here). One card per scene, data only, no code per video.
import {measureText} from '@remotion/layout-utils';
import React from 'react';
import {interpolate} from 'remotion';
import {Icon, hasIcon} from './icons.tsx';
import type {IconName} from './icons.tsx';
import {clamp01, easeOut} from './math.ts';
import {tornPath} from './paper.tsx';
import {FONT_MONO, FONT_SERIF, FONT_TYPE, PAPER} from './theme.ts';
import type {CardSpec, DrawEl, On} from './types.ts';

const RED = '#C6282E';
const INK = PAPER.inkDeep;
const k = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const CARD = {x: 120, y: 1000, w: 840, h: 330} as const;
export const CARD_TALL = {x: 120, y: 760, w: 840, h: 570} as const;
export const cardBox = (c: CardSpec) => (c.tall ? CARD_TALL : CARD);

const widthOf = (text: string, size: number, font: string, weight = '400') =>
  measureText({text, fontFamily: font, fontSize: size, fontWeight: weight}).width;

/** Size at which `text` fits `max` px, never above `size`. */
export const fitSize = (text: string, size: number, max: number, font: string, weight = '400'): number => {
  const w = widthOf(text, size, font, weight);
  return w <= max ? size : Math.max(12, Math.floor((size * max) / w));
};

type TxProps = {x: number; y: number; size: number; text: string; max?: number; font?: string; anchor?: 'start' | 'middle' | 'end'; fill?: string; weight?: string; opacity?: number};
/** One line of text, shrunk to `max`; y is the baseline. */
const Tx: React.FC<TxProps> = ({x, y, size, text, max, font = FONT_TYPE, anchor = 'start', fill = INK, weight = '400', opacity = 1}) => {
  const s = max ? fitSize(text, size, max, font, weight) : size;
  return <text x={x} y={y} fontSize={s} fontFamily={font} fontWeight={Number(weight)} textAnchor={anchor} fill={fill} opacity={opacity}>{text}</text>;
};

/** Splits a label over at most two lines when one line would get smaller than `min`. */
const lines2 = (text: string, size: number, max: number, font: string): string[] => {
  if (widthOf(text, size, font) <= max || !text.includes(' ')) return [text];
  const ws = text.split(' ');
  let best: string[] = [text];
  let bw = Infinity;
  for (let i = 1; i < ws.length; i++) {
    const c = [ws.slice(0, i).join(' '), ws.slice(i).join(' ')];
    const w = Math.max(...c.map((l) => widthOf(l, size, font)));
    if (w < bw) { bw = w; best = c; }
  }
  return best;
};

type Ctx = {frame: number; w: number; h: number; cue: (on: On | null | undefined, dflt: number) => number; silhouette: (id: string) => {d: string; w: number; h: number} | null};
const appear = (f: number, at: number, len = 7) => clamp01((f - at) / len);

const Defs = () => (
  <defs>
    <pattern id="c-water" width={24} height={10} patternUnits="userSpaceOnUse">
      <path d="M0 5Q6 2 12 5T24 5" fill="none" stroke={PAPER.ink} strokeWidth={1.6} opacity={0.75} />
    </pattern>
    <pattern id="c-land" width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width={14} height={14} fill={PAPER.mustard} fillOpacity={0.55} />
      <path d="M0 0L0 14" stroke={PAPER.hatch} strokeWidth={2.4} opacity={0.55} />
    </pattern>
    <pattern id="c-hatch" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0L0 12" stroke={PAPER.ink} strokeWidth={2.2} opacity={0.6} />
    </pattern>
    <pattern id="c-red" width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width={12} height={12} fill={RED} fillOpacity={0.25} />
      <path d="M0 0L0 12" stroke={RED} strokeWidth={5} />
    </pattern>
  </defs>
);

const FILL: Record<string, string> = {none: 'none', paper: PAPER.card, ink: INK, hot: PAPER.tag, mustard: PAPER.mustard, red: RED, water: 'url(#c-water)', land: 'url(#c-land)', hatch: 'url(#c-hatch)', redhatch: 'url(#c-red)', grey: '#CFC8B8'};
const STROKE: Record<string, string> = {ink: INK, hot: PAPER.tag, red: RED, none: 'none', grey: '#8d8576', paper: PAPER.card};

const Title: React.FC<{text?: string; w: number}> = ({text, w}) => (text ? <Tx x={w / 2} y={46} size={30} max={w - 80} text={text} anchor="middle" /> : null);

const Bars: React.FC<{card: Extract<CardSpec, {kind: 'bars'}>; c: Ctx}> = ({card, c}) => {
  const items = card.items.slice(0, 4);
  const top = card.title ? 62 : 26;
  const row = (c.h - top - 22) / items.length;
  const max = card.max ?? Math.max(...items.map((i) => Math.abs(i.value)), 1e-9);
  const full = 470;
  return (
    <>
      <Title text={card.title} w={c.w} />
      {items.map((it, i) => {
        const at = c.cue(it.on, 4 + i * 8);
        const g = easeOut((c.frame - at) / 18);
        const y = top + row * i;
        const bh = Math.min(64, row * 0.5);
        const ln = Math.max(it.value === 0 ? 0 : 6, (full * Math.abs(it.value)) / max) * g;
        return (
          <g key={i} opacity={appear(c.frame, at, 4)}>
            <Tx x={44} y={y + 32} size={34} max={c.w - 90} text={it.label} />
            {card.track ? <rect x={44} y={y + 40} width={full} height={bh} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="9 7" /> : null}
            <rect x={44} y={y + 40} width={Math.max(0, ln)} height={bh} fill={it.hot ? PAPER.tag : 'url(#c-hatch)'} stroke={INK} strokeWidth={4} />
            <Tx x={(card.track ? 44 + full : 44 + Math.max(6, ln)) + 20} y={y + 40 + bh / 2 + 15} size={44} max={c.w - 60 - (card.track ? full + 44 : 44 + Math.max(6, (full * Math.abs(it.value)) / max)) - 20} text={it.text ?? String(it.value)} font={FONT_SERIF} opacity={appear(c.frame, at + 10)} />
          </g>
        );
      })}
    </>
  );
};

const Timeline: React.FC<{card: Extract<CardSpec, {kind: 'timeline'}>; c: Ctx}> = ({card, c}) => {
  const x0 = 80, x1 = c.w - 80, y = card.title ? c.h * 0.58 : c.h * 0.52;
  const marks = card.marks.slice(0, 5);
  const X = (v: number) => x0 + ((x1 - x0) * (v - card.from)) / Math.max(1e-9, card.to - card.from);
  const draw = easeOut((c.frame - 3) / 20);
  const span = card.span;
  const isUp = (i: number) => marks[i].up ?? i % 2 === 0;
  /** Width a mark's text may take before it meets the next mark on its side. */
  const room = (i: number) => Math.min(330, ...marks.map((m, j) => (j !== i && isUp(j) === isUp(i) ? Math.abs(X(m.at) - X(marks[i].at)) - 14 : Infinity)));
  const sAt = c.cue(card.spanOn, 14);
  return (
    <>
      <Title text={card.title} w={c.w} />
      {span ? <rect x={X(span[0])} y={y - 16} width={Math.max(0, (X(span[1]) - X(span[0])) * easeOut((c.frame - sAt) / 24))} height={32} fill={PAPER.tag} stroke={INK} strokeWidth={4} /> : null}
      <line x1={x0 - 30} y1={y} x2={x0 - 30 + (x1 - x0 + 60) * draw} y2={y} stroke={INK} strokeWidth={6} strokeLinecap="round" />
      {marks.map((m, i) => {
        const at = c.cue(m.on, 8 + i * 8);
        const a = appear(c.frame, at);
        const up = isUp(i);
        const mx = X(m.at);
        const tx = Math.max(110, Math.min(c.w - 110, mx));
        return (
          <g key={i} opacity={a}>
            <circle cx={mx} cy={y} r={12} fill={m.hot ? RED : PAPER.card} stroke={INK} strokeWidth={5} />
            <line x1={mx} y1={y + (up ? -14 : 14)} x2={mx} y2={y + (up ? -34 : 34)} stroke={INK} strokeWidth={4} />
            <Tx x={tx} y={up ? y - 44 : y + 72} size={54} max={260} text={m.label} anchor="middle" font={FONT_SERIF} />
            {m.text ? <Tx x={tx} y={up ? y - 98 : y + 112} size={33} max={Math.max(150, room(i))} text={m.text} anchor="middle" /> : null}
          </g>
        );
      })}
    </>
  );
};

const Doc: React.FC<{card: Extract<CardSpec, {kind: 'doc'}>; c: Ctx}> = ({card, c}) => {
  const icon = hasIcon(card.icon) ? card.icon : null;
  const x0 = icon ? 250 : 50, w = c.w - x0 - 50;
  const ls = (card.lines ?? []).slice(0, 4);
  const st = c.cue(card.stampOn, 18);
  const s = appear(c.frame, st, 5);
  return (
    <>
      {icon ? <Icon name={icon} x={140} y={c.h / 2} size={170} stroke={6} /> : null}
      <Tx x={x0} y={78} size={56} max={w} text={card.title} font={FONT_SERIF} />
      <line x1={x0} y1={98} x2={x0 + w * easeOut((c.frame - 3) / 14)} y2={98} stroke={PAPER.tag} strokeWidth={9} />
      {ls.map((l, i) => <Tx key={i} x={x0} y={152 + i * 48} size={37} max={w} text={l} opacity={appear(c.frame, 6 + i * 5)} />)}
      {card.stamp && s > 0 ? (
        <g transform={`translate(${c.w - 200} ${c.h - 74}) rotate(-7) scale(${1.5 - 0.5 * s})`} opacity={s}>
          <rect x={-165} y={-42} width={330} height={84} fill={PAPER.card} stroke={RED} strokeWidth={7} />
          <Tx x={0} y={19} size={52} max={300} text={card.stamp} anchor="middle" font={FONT_MONO} weight="700" fill={RED} />
        </g>
      ) : null}
    </>
  );
};

const Calendar: React.FC<{card: Extract<CardSpec, {kind: 'calendar'}>; c: Ctx}> = ({card, c}) => {
  const it = card.leaves.slice(0, 5);
  const gap = 24, w = Math.min(200, (c.w - 80 - gap * (it.length - 1)) / it.length), h = Math.min(230, c.h - (card.title ? 90 : 60));
  const total = w * it.length + gap * (it.length - 1), y = (card.title ? 62 : (c.h - h) / 2);
  return (
    <>
      <Title text={card.title} w={c.w} />
      {it.map((l, i) => {
        const at = c.cue(l.on, 4 + i * 6), a = appear(c.frame, at), x = (c.w - total) / 2 + i * (w + gap);
        const xa = l.state === 'cross' ? appear(c.frame, c.cue(l.crossOn, at + 14), 8) : 0;
        return (
          <g key={i} opacity={a} transform={`translate(${x} ${y + (1 - a) * 24})`}>
            <rect x={6} y={8} width={w} height={h} fill="rgba(30,25,15,0.3)" />
            <rect width={w} height={h} fill={l.state === 'hot' ? PAPER.tag : '#FBF9F3'} stroke={INK} strokeWidth={4} />
            <rect width={w} height={54} fill={INK} />
            <Tx x={w / 2} y={39} size={32} max={w - 20} text={l.top} anchor="middle" font={FONT_MONO} weight="700" fill={PAPER.card} />
            <Tx x={w / 2} y={54 + (h - 54) * (l.sub ? 0.58 : 0.7)} size={92} max={w - 24} text={l.big} anchor="middle" font={FONT_SERIF} />
            {l.sub ? <Tx x={w / 2} y={h - 18} size={32} max={w - 16} text={l.sub} anchor="middle" /> : null}
            {xa > 0 ? <path d={`M16 70L${16 + (w - 32) * Math.min(1, xa * 2)} ${70 + (h - 86) * Math.min(1, xa * 2)}${xa > 0.5 ? `M${w - 16} 70L${w - 16 - (w - 32) * (xa * 2 - 1)} ${70 + (h - 86) * (xa * 2 - 1)}` : ''}`} stroke={RED} strokeWidth={14} strokeLinecap="round" fill="none" /> : null}
          </g>
        );
      })}
    </>
  );
};

const IconsRow: React.FC<{card: Extract<CardSpec, {kind: 'icons'}>; c: Ctx}> = ({card, c}) => {
  const it = card.items.slice(0, 4);
  const cell = (c.w - 40) / it.length;
  const top = card.title ? 58 : 14;
  const labelled = it.some((i) => i.label);
  const size = Math.min(c.h - top - (labelled ? 112 : 40), cell * 0.78, 210);
  const cy = top + 8 + size / 2;
  return (
    <>
      <Title text={card.title} w={c.w} />
      {it.map((i, n) => {
        const at = c.cue(i.on, 4 + n * 9), a = appear(c.frame, at, 6), x = 20 + cell * (n + 0.5);
        const ls = i.label ? lines2(i.label, 36, cell - 16, FONT_TYPE) : [];
        const cr = i.cross ? appear(c.frame, c.cue(i.crossOn, at + 12), 6) : 0;
        return (
          <g key={n}>
            {card.arrows && n > 0 ? <path d={`M${x - cell / 2 - 26} ${cy}L${x - cell / 2 + 16} ${cy}M${x - cell / 2 + 2} ${cy - 14}L${x - cell / 2 + 20} ${cy}L${x - cell / 2 + 2} ${cy + 14}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={a} /> : null}
            <g opacity={a} transform={`translate(0 ${(1 - a) * 26})`}>
              {hasIcon(i.icon) ? <Icon name={i.icon} x={x} y={cy} size={size} stroke={6} /> : <Tx x={x} y={cy + 30} size={90} max={cell - 24} text={String(i.icon)} anchor="middle" font={FONT_SERIF} />}
              {ls.map((l, q) => <Tx key={q} x={x} y={cy + size / 2 + 40 + q * 38} size={36} max={cell - 12} text={l} anchor="middle" />)}
            </g>
            {cr > 0 ? <path d={`M${x - size * 0.4} ${cy - size * 0.4}L${x - size * 0.4 + size * 0.8 * cr} ${cy - size * 0.4 + size * 0.8 * cr}M${x + size * 0.4} ${cy - size * 0.4}L${x + size * 0.4 - size * 0.8 * cr} ${cy - size * 0.4 + size * 0.8 * cr}`} stroke={RED} strokeWidth={16} strokeLinecap="round" /> : null}
          </g>
        );
      })}
    </>
  );
};

const Silhouettes: React.FC<{card: Extract<CardSpec, {kind: 'silhouettes'}>; c: Ctx}> = ({card, c}) => {
  const it = card.items.slice(0, 3).map((i) => ({i, s: c.silhouette(i.id)}));
  const top = card.title ? 58 : 18, room = c.h - top - 66, gap = 50;
  const sumW = it.reduce((a, b) => a + (b.s?.w ?? 0), 0), maxH = Math.max(...it.map((b) => b.s?.h ?? 0), 1e-9);
  // one scale for all: sizes on the card are true to each other
  const sc = Math.min((c.w - 80 - gap * (it.length - 1)) / Math.max(1e-9, sumW), room / maxH);
  let x = (c.w - (sumW * sc + gap * (it.length - 1))) / 2;
  return (
    <>
      <Title text={card.title} w={c.w} />
      {it.map(({i, s}, n) => {
        if (!s) return null;
        const w = s.w * sc, h = s.h * sc, x0 = x;
        x += w + gap;
        const at = c.cue(i.on, 4 + n * 10), a = appear(c.frame, at, 8);
        return (
          <g key={n} opacity={a}>
            <g transform={`translate(${x0} ${top + (room - h) / 2}) scale(${sc})`}>
              <pattern id={'sil' + n} width={12 / sc} height={12 / sc} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d={`M0 0V${12 / sc}`} stroke={PAPER.ink} strokeWidth={2.4 / sc} opacity={0.6} /></pattern>
              <path d={s.d} fill={i.hot ? PAPER.mustard : `url(#sil${n})`} stroke={INK} strokeWidth={4 / sc} strokeLinejoin="round" />
            </g>
            <Tx x={x0 + w / 2} y={c.h - 26} size={38} max={Math.max(w + gap - 6, 190)} text={i.label} anchor="middle" />
          </g>
        );
      })}
    </>
  );
};

const Count: React.FC<{card: Extract<CardSpec, {kind: 'count'}>; c: Ctx}> = ({card, c}) => {
  const n = Math.min(60, Math.max(1, card.total)), top = card.title ? 60 : 24, bottom = card.label ? 56 : 16;
  const W0 = c.w - 80, H0 = c.h - top - bottom;
  let cols = n;
  for (let q = 1; q <= n; q++) { const cw = W0 / q; if (Math.ceil(n / q) * cw <= H0) { cols = q; break; } }
  for (let q = cols; q <= Math.min(n, cols + 4); q++) if (n % q === 0) { cols = q; break; } // full rows: 10 = 5 + 5, never 7 + 3
  const cell = Math.min(W0 / cols, H0), rows = Math.ceil(n / cols), icon = (hasIcon(card.icon) ? card.icon : 'person') as IconName;
  const fAt = c.cue(card.on, 12);
  return (
    <>
      <Title text={card.title} w={c.w} />
      {Array.from({length: n}, (_, i) => {
        const inRow = Math.floor(i / cols) === rows - 1 ? n - cols * (rows - 1) : cols;
        const x = c.w / 2 - (inRow * cell) / 2 + ((i % cols) + 0.5) * cell, y = top + (H0 - rows * cell) / 2 + (Math.floor(i / cols) + 0.5) * cell;
        const hot = i < card.filled && c.frame >= fAt + (i * 14) / Math.max(1, card.filled);
        return <Icon key={i} name={icon} x={x} y={y} size={cell * 0.86} stroke={Math.max(2.5, Math.min(6, cell / 18))} pal={{ink: INK, paper: PAPER.card, accent: hot ? PAPER.tag : PAPER.card, red: hot ? RED : PAPER.card, grey: '#CFC8B8', green: '#3F6B3A', font: FONT_SERIF}} />;
      })}
      {card.label ? <Tx x={c.w / 2} y={c.h - 22} size={34} max={c.w - 80} text={card.label} anchor="middle" /> : null}
    </>
  );
};

const Sign: React.FC<{card: Extract<CardSpec, {kind: 'sign'}>; c: Ctx}> = ({card, c}) => {
  const ls = card.lines.slice(0, 4), inner = c.w - 130, size = Math.min(74, ...ls.map((l) => fitSize(l, 74, inner, FONT_SERIF)));
  const bh = ls.length * size * 1.25 + 56, y = (c.h - bh - (card.sub ? 46 : 0)) / 2;
  const t = appear(c.frame, 4, card.slow ? 60 : 14);
  return (
    <>
      <rect x={34} y={y} width={c.w - 68} height={bh} rx={14} fill="#FBF9F3" stroke={INK} strokeWidth={8} />
      <rect x={46} y={y + 12} width={c.w - 92} height={bh - 24} rx={8} fill="none" stroke={PAPER.tag} strokeWidth={5} />
      {ls.map((l, i) => {
        const n = Math.round(clamp01(t * ls.length - i) * [...l].length);
        const full = widthOf(l, size, FONT_SERIF);
        return <Tx key={i} x={c.w / 2 - full / 2} y={y + 28 + size * 1.25 * (i + 0.78)} size={size} text={[...l].slice(0, n).join('')} font={FONT_SERIF} />;
      })}
      {card.sub ? <Tx x={c.w / 2} y={y + bh + 40} size={30} max={c.w - 80} text={card.sub} anchor="middle" /> : null}
    </>
  );
};

const Draw: React.FC<{els: DrawEl[]; c: Ctx}> = ({els, c}) => (
  <>
    {els.map((e, i) => {
      const at = c.cue(e.on, 2);
      const a = appear(c.frame, at, 6);
      if (a <= 0) return null;
      const line = {stroke: STROKE[e.stroke ?? 'ink'] ?? INK, strokeWidth: e.w ?? 5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const, strokeDasharray: e.dash ? '14 10' : undefined};
      const fill = FILL[e.fill ?? 'none'] ?? 'none';
      let el: React.ReactNode = null;
      if (e.t === 'path') el = <path d={e.d} fill={fill} {...line} />;
      else if (e.t === 'rect') el = <rect x={e.x} y={e.y} width={e.width} height={e.height} rx={e.r ?? 0} fill={fill} {...line} />;
      else if (e.t === 'circle') el = <circle cx={e.x} cy={e.y} r={e.r} fill={fill} {...line} />;
      else if (e.t === 'icon') el = hasIcon(e.icon) ? <Icon name={e.icon} x={e.x} y={e.y} size={e.size ?? 120} stroke={e.w ?? 5} flip={e.flip} /> : null;
      else if (e.t === 'text') el = <Tx x={e.x} y={e.y} size={e.size ?? 28} text={e.text} max={e.max} anchor={e.anchor ?? 'start'} font={e.font === 'serif' ? FONT_SERIF : e.font === 'mono' ? FONT_MONO : FONT_TYPE} weight={e.font === 'mono' ? '700' : '400'} fill={e.color === 'red' ? RED : e.color === 'paper' ? PAPER.card : INK} />;
      else if (e.t === 'arrow') {
        const p = e.pts, n = p.length, g = easeOut((c.frame - at) / 12);
        const [ax, ay] = p[n - 2], [bx, by] = p[n - 1], tx = ax + (bx - ax) * g, ty = ay + (by - ay) * g, an = Math.atan2(by - ay, bx - ax), s = 24;
        el = (
          <g>
            <path d={'M' + [...p.slice(0, n - 1), [tx, ty]].map((q) => q.join(' ')).join('L')} fill="none" {...line} strokeWidth={e.w ?? 7} />
            <path d={`M${tx + Math.cos(an) * 8} ${ty + Math.sin(an) * 8}L${tx - Math.cos(an - 0.5) * s} ${ty - Math.sin(an - 0.5) * s}L${tx - Math.cos(an + 0.5) * s} ${ty - Math.sin(an + 0.5) * s}Z`} fill={line.stroke} />
          </g>
        );
      }
      return <g key={i} opacity={a}>{el}</g>;
    })}
  </>
);

export const PictureCard: React.FC<{card: CardSpec; frame: number; start: number; seed: string; cue: Ctx['cue']; silhouette: Ctx['silhouette']; fade?: number}> = ({card, frame, start, seed, cue, silhouette, fade = 1}) => {
  const f = frame - start;
  const inn = interpolate(f, [0, 9], [0, 1], k);
  if (inn <= 0 || fade <= 0) return null;
  const {x, y, w, h} = cardBox(card);
  const c: Ctx = {frame: f, w, h, silhouette, cue: (on, d) => (on === undefined || on === null ? d : Math.max(0, cue(on, start) - start))};
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: inn * fade, translate: `0px ${((1 - easeOut(inn)) * 50).toFixed(1)}px`, rotate: '0.6deg'}}>
      <svg width={w + 60} height={h + 60} viewBox={`-20 -20 ${w + 60} ${h + 60}`} style={{position: 'absolute', left: -20, top: -20, overflow: 'visible'}}>
        <defs>
          <filter id="cardsh" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation={9} /></filter>
          <clipPath id="cardclip"><path d={tornPath(w, h, seed)} /></clipPath>
        </defs>
        <Defs />
        <path d={tornPath(w, h, seed)} transform="translate(0 6)" fill={PAPER.shadow} filter="url(#cardsh)" />
        <path d={tornPath(w, h, seed)} fill={PAPER.card} />
        <g clipPath="url(#cardclip)">
          {card.kind === 'bars' ? <Bars card={card} c={c} /> : null}
          {card.kind === 'timeline' ? <Timeline card={card} c={c} /> : null}
          {card.kind === 'doc' ? <Doc card={card} c={c} /> : null}
          {card.kind === 'calendar' ? <Calendar card={card} c={c} /> : null}
          {card.kind === 'icons' ? <IconsRow card={card} c={c} /> : null}
          {card.kind === 'silhouettes' ? <Silhouettes card={card} c={c} /> : null}
          {card.kind === 'count' ? <Count card={card} c={c} /> : null}
          {card.kind === 'sign' ? <Sign card={card} c={c} /> : null}
          {card.kind === 'draw' ? <Draw els={card.els} c={c} /> : null}
        </g>
      </svg>
    </div>
  );
};
