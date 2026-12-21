import {clamp} from './math.ts';

export type Rect = {x0: number; y0: number; x1: number; y1: number};
export type LabelIn = {x: number; y: number; w: number; h: number; dot: boolean};
export type Offset = {dx: number; dy: number};

export const DOT_R = 17;

const overlap = (a: Rect, b: Rect, pad = 0): number => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + pad;
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + pad;
  return w > 0 && h > 0 ? w * h : 0;
};

export const rectAround = (cx: number, cy: number, w: number, h: number): Rect => ({
  x0: cx - w / 2,
  y0: cy - h / 2,
  x1: cx + w / 2,
  y1: cy + h / 2,
});

/** Keeps a chip of size w×h fully inside the zone; returns its centre. */
export const clampChip = (cx: number, cy: number, w: number, h: number, zone: Rect): [number, number] => [
  clamp(cx, zone.x0 + w / 2, zone.x1 - w / 2),
  clamp(cy, zone.y0 + h / 2, zone.y1 - h / 2),
];

/**
 * Places one chip per pin: above the pin by default, otherwise below / right /
 * left / nudged further up or down, so that no chip covers another chip, a
 * pin dot or an obstacle, and every chip stays inside the zone.
 * Returns the offset of each chip centre from its pin.
 */
export const layoutLabels = (items: LabelIn[], zone: Rect, obstacles: Rect[] = []): Offset[] => {
  const out: Offset[] = items.map(() => ({dx: 0, dy: 0}));
  const order = items.map((_, i) => i).sort((a, b) => items[a].y - items[b].y || items[a].x - items[b].x);
  const placed: Rect[] = [];
  const dots: {i: number; r: Rect}[] = items
    .map((it, i) => ({i, r: rectAround(it.x, it.y, DOT_R * 2, DOT_R * 2), dot: it.dot}))
    .filter((d) => d.dot);
  for (const i of order) {
    const it = items[i];
    const gap = it.dot ? DOT_R + 10 : 0;
    const up = -(gap + it.h / 2);
    const down = gap + it.h / 2;
    const side = (it.dot ? DOT_R + 12 : 0) + it.w / 2;
    const step = it.h + 8;
    const cands: [number, number][] = it.dot ? [] : [[0, 0]];
    cands.push([0, up], [0, down], [side, 0], [-side, 0]);
    for (let k = 1; k <= 4; k++) cands.push([0, up - k * step], [0, down + k * step]);
    cands.push([side, up], [-side, up], [side, down], [-side, down]);
    let best: [number, number] | null = null;
    let bestCost = Infinity;
    for (const [dx, dy] of cands) {
      const [cx, cy] = clampChip(it.x + dx, it.y + dy, it.w, it.h, zone);
      const r = rectAround(cx, cy, it.w, it.h);
      let cost = 0;
      for (const p of placed) cost += overlap(r, p, 6);
      for (const o of obstacles) cost += overlap(r, o, 4);
      for (const d of dots) cost += overlap(r, d.r, d.i === i ? 2 : 4) * 2;
      // a clamp that moved the chip far from its pin is worse than a free spot
      cost += Math.hypot(cx - (it.x + dx), cy - (it.y + dy)) * 0.5;
      if (cost < bestCost - 1e-6) {
        bestCost = cost;
        best = [cx, cy];
        if (cost === 0) break;
      }
    }
    const [cx, cy] = best ?? clampChip(it.x, it.y + up, it.w, it.h, zone);
    placed.push(rectAround(cx, cy, it.w, it.h));
    out[i] = {dx: cx - it.x, dy: cy - it.y};
  }
  return out;
};

/** Width of a mono chip: JetBrains Mono advances 0.6 em per character. */
export const monoChipWidth = (text: string, fontSize: number, padX: number, tracking = 0): number =>
  Math.ceil([...text].length * (fontSize * 0.6 + tracking) + padX * 2);

/** "41°41′ N" for a latitude. */
export const degTag = (lat: number): string => {
  const a = Math.abs(lat);
  let d = Math.floor(a);
  let m = Math.round((a - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${d}\u00b0${String(m).padStart(2, '0')}\u2032 ${lat >= 0 ? 'N' : 'S'}`;
};

