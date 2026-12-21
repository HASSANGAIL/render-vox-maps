export type Pt = [number, number];

/** Call-out arrow for a single target: a confident curve that swoops in from the open side
 *  (upper-left, or upper-right when the target sits on the left third) and stops short of
 *  the dot so the head lands on it. Pure, so the composition and the preview share it. */
export const calloutArrow = (target: Pt, steps = 28): Pt[] => {
  const [tx, ty] = target;
  const side = tx < 400 ? 1 : -1; // 1: comes from the right, -1: from the left
  const sx = Math.max(150, Math.min(930, tx + side * 300));
  const sy = Math.max(480, ty - 330);
  const cx = tx + side * 40; // control point: high and close to the target, so the end falls steeply
  const cy = sy - 10;
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([u * u * sx + 2 * u * t * cx + t * t * tx, u * u * sy + 2 * u * t * cy + t * t * ty]);
  }
  return pts;
};
