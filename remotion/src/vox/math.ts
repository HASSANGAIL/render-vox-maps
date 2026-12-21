export const clamp = (v: number, lo: number, hi: number): number =>
  lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

export const clamp01 = (v: number): number => clamp(v, 0, 1);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Quintic smoothstep: zero velocity and acceleration at both ends (STYLE.md §4). */
export const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

export const easeOut = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Motion is authored in 30 fps "beats": every frame literal in the scenes means 1/30 s.
 *  useTempoFrame() returns the current frame in those beats (fractional at 60 fps), so a
 *  video renders at any fps with the same timing and smoother motion. */
export const BASE_FPS = 30;
