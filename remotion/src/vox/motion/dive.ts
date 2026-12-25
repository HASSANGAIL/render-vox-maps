// The dive: the camera goes on falling through a marker on the map and comes out in the place itself. All in share u of the dive (0-1).
import {ANCHOR, H, W} from '../theme.ts';
/** Beats (30 = 1 s) before and after the cut word. */
export const DIVE_BEFORE = 16, DIVE_AFTER = 7;
const cl = (v: number) => Math.max(0, Math.min(1, v));
/** Map: a breath back (4 %), then faster and faster towards the marker. */
export const diveZoom = (u: number): number => (u <= 0 ? 1 : Math.exp(Math.log(9) * cl((u - 0.12) / 0.88) ** 1.8 - 0.045 * Math.sin(Math.PI * cl(u / 0.3))));
/** Hole: from the size of the marker to past the corners of the frame, even in log size, soft at both ends. */
export const diveHole = (u: number): number => { const k = cl((u - 0.1) / 0.9), e = k * k * (3 - 2 * k), far = Math.hypot(W / 2, Math.max(ANCHOR.y, H - ANCHOR.y)) + 40; return 18 * (far / 18) ** e; };
/** Place: comes nearer with the hole and lands softly at its own size. */
/** Where the place is first seen (px from the marker): its subject stands in the hole from the start, never a wall or half a word. */
export const diveAim = (u: number, to: [number, number] = [190, 330]): [number, number] => { const k = (1 - cl(u)) ** 1.4; return [to[0] * k, to[1] * k]; };
export const divePlace = (u: number): number => 1 - 0.5 * (1 - cl(u)) ** 1.7;
