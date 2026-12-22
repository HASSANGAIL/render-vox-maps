// Shot "lights": the deaths moment. One light = one person, drawn one by one: exactly `total` lanterns. It opens on a
// single storm lantern, pulls back until all of them are in the picture, and each number the counter climbs puts one
// out. The lantern the shot opened on is the last. No bodies, no figures, no names.
import React, {useMemo} from 'react';
import {random} from 'remotion';
import {FONT_SERIF, FONT_TYPE, PAPER} from '../theme.ts';
import {H, Lantern, NIGHT, W, clamp01, mix, n1, out3, seg, smooth} from './kit.tsx';

type Lamp = {x: number; y: number; off: number; r: number};
/** How close the first lantern is. Higher makes the pull-back so fast that hundreds of lights strobe. */
const ZOOM = 24;
const BOX = {x0: 46, x1: 1034, y0: 548, y1: 1296};

/** Exactly `total` lamps on a loose grid; `off` = place in the order they go out (1..total), roughly left to right like the water came. */
export const lampField = (total: number): Lamp[] => {
  const w = BOX.x1 - BOX.x0, h = BOX.y1 - BOX.y0;
  const cols = Math.max(1, Math.round(Math.sqrt((total * w) / h))), rows = Math.ceil(total / cols);
  const last = total - cols * (rows - 1);
  const lamps: Lamp[] = Array.from({length: total}, (_, i) => {
    const r = Math.floor(i / cols), n = r === rows - 1 ? last : cols, c = i - r * cols;
    return {x: BOX.x0 + ((c + 0.5 + (random('lx' + i) - 0.5) * 0.44) * w) / n, y: BOX.y0 + ((r + 0.5 + (random('ly' + i) - 0.5) * 0.42) * h) / rows, off: 0, r: 0.85 + 0.35 * random('lr' + i)};
  });
  const cx = (BOX.x0 + BOX.x1) / 2, cy = (BOX.y0 + BOX.y1) / 2;
  let hero = 0;
  lamps.forEach((l, i) => { if (Math.hypot(l.x - cx, l.y - cy) < Math.hypot(lamps[hero].x - cx, lamps[hero].y - cy)) hero = i; });
  const order = lamps.map((l, i) => ({i, k: i === hero ? 9 : (l.x - BOX.x0) / w + 0.9 * random('lo' + i)})).sort((a, b) => a.k - b.k);
  order.forEach((o, n) => { lamps[o.i].off = n + 1; });
  return lamps;
};

/** The counter's value at beat f: eased at both ends, and never past `total`. */
export const lightsValue = (f: number, c0: number, c1: number, total: number): number => {
  const u = seg(f, c0, c1);
  return u >= 1 ? total : Math.floor(total * (1 - Math.pow(1 - u, 1.45)) * Math.min(1, u * 9 + 0.05));
};

export const Lights: React.FC<{f: number; len: number; total: number; countAt: number; countEnd: number; unit?: string; source?: string}> = ({f, len, total, countAt, countEnd, unit, source}) => {
  const lamps = useMemo(() => lampField(total), [total]);
  const hero = useMemo(() => lamps.find((l) => l.off === total)!, [lamps, total]);
  const back = seg(f, 2, countAt - 1);
  // pull back on a log scale, so it feels like one steady move; afterwards the camera keeps closing in slowly
  const z = Math.exp(mix(Math.log(ZOOM), 0, 0.5 - 0.5 * Math.cos(Math.PI * back))) * (1 + 0.055 * smooth(seg(f, countAt - 6, len + 8)));
  const k = clamp01((Math.log(z) / Math.log(ZOOM)));
  // ends anchored on the top row, so the field never grows up into the number
  const fx = mix(540, hero.x, k), fy = mix(BOX.y0, hero.y, k), ay = mix(BOX.y0, 860, k);
  const v = f < countAt ? 0 : lightsValue(f, countAt, countEnd, total);
  const prev = (d: number) => (f - d < countAt ? 0 : lightsValue(f - d, countAt, countEnd, total));
  const v6 = prev(6);
  const R = 5.2; // light radius at z = 1
  let dots = '', halos = '', rings = '', dying = '';
  const big: React.ReactNode[] = [];
  const circ = (x: number, y: number, r: number) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0`;
  lamps.forEach((l, i) => {
    const x = 540 + (l.x - fx) * z, y = ay + (l.y - fy) * z, r = R * l.r * Math.pow(z, 0.98);
    if (x < -r * 3 || x > W + r * 3 || y < -r * 3 || y > H + r * 3) return;
    const lit = l.off > v, just = !lit && l.off > v6;
    const tw = 1 + 0.16 * Math.sin(f * 0.35 + random('lt' + i) * 20);
    if (r > 15) big.push(<Lantern key={i} x={x} y={y} r={r} t={f} on={lit ? out3(l === hero ? seg(f, -2, 5) : seg(f, 6 + (i % 7), 15 + (i % 7))) * tw : 0} seed={'L' + i} line={NIGHT.line} />);
    if (r > 26) return;
    if (r <= 15) {
      if (lit) { dots += circ(x, y, r * 0.62 * tw); halos += circ(x, y, r * 1.35 * tw); }
      else if (just) dying += circ(x, y, r * 1.1);
      rings += lit ? '' : circ(x, y, r * 0.5);
    }
  });
  const leave = 1 - smooth(seg(f, len - 11, len - 1)); // everything sinks into the dark the next shot opens in
  const show = out3(seg(f, countAt - 6, countAt + 3));
  const note = out3(seg(f, countAt - 9, countAt)) * (1 - seg(f, countEnd - 14, countEnd - 4));
  const src = out3(seg(f, countEnd - 2, countEnd + 8));
  const num = String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (
    <g>
      <rect width={W} height={H} fill={NIGHT.sky} />
      <g opacity={leave}>
      <path d={halos} fill={PAPER.tag} opacity={0.2} />
      <path d={rings} fill="none" stroke={NIGHT.line} strokeWidth={1.7} opacity={0.62} />
      <path d={dying} fill={NIGHT.line} opacity={0.75} />
      <path d={dots} fill={PAPER.tag} />
      {big}
      <g opacity={show}>
        <text x={540} y={n1(408 - (1 - show) * 40)} fontFamily={FONT_SERIF} fontWeight={700} fontSize={190} textAnchor="middle" fill={PAPER.card}>{num}</text>
        {unit ? <text x={540} y={n1(482 - (1 - show) * 40)} fontFamily={FONT_TYPE} fontSize={46} textAnchor="middle" fill={PAPER.tag} opacity={src}>{unit}</text> : null}
      </g>
      {note > 0 ? <text x={540} y={482} fontFamily={FONT_TYPE} fontSize={44} textAnchor="middle" fill={PAPER.tag} opacity={note}>one light = one person</text> : null}
      {source && src > 0 ? <text x={540} y={1486} fontFamily={FONT_TYPE} fontSize={40} textAnchor="middle" fill={NIGHT.line} opacity={0.85 * src}>{source}</text> : null}
      </g>
    </g>
  );
};
