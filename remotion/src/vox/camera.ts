import {clamp, easeInOut, lerp} from './math.ts';
import {ANCHOR, H, W} from './theme.ts';

export type Cam = {fx: number; fy: number; z: number};
export type SceneCam = {f0: [number, number]; f1: [number, number]; z0: number; z1: number};

export const sanitizeZoom = (zoom: unknown): [number, number] => {
  const ok = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? clamp(v, 0.5, 8) : 1;
  if (!Array.isArray(zoom)) return [1, 1];
  const a = ok(zoom[0]);
  return [a, zoom.length > 1 ? ok(zoom[1]) : a];
};

/**
 * Keeps the camera inside what the plate holds: at zoom 1 the plate sits
 * exactly as fitted, and the closer the zoom, the further the focus may roam.
 */
export const clampFocus = (fx: number, fy: number, z: number): [number, number] => [
  clamp(fx, ANCHOR.x / z, W - (W - ANCHOR.x) / z),
  clamp(fy, ANCHOR.y / z, H - (H - ANCHOR.y) / z),
];

/** Camera at a frame of a scene: zoom eases over the whole scene, the pan over its first part. */
export const cameraAt = (cam: SceneCam, frame: number, duration: number): Cam => {
  const last = Math.max(1, duration - 1);
  const tz = easeInOut(frame / last);
  const panFrames = Math.max(1, Math.min(45, Math.round(duration * 0.5)));
  const tp = easeInOut(frame / panFrames);
  const z = Math.exp(lerp(Math.log(cam.z0), Math.log(cam.z1), tz));
  const [fx, fy] = clampFocus(lerp(cam.f0[0], cam.f1[0], tp), lerp(cam.f0[1], cam.f1[1], tp), z);
  return {fx, fy, z};
};

export const toScreen = (cam: Cam, p: [number, number]): [number, number] => [
  ANCHOR.x + cam.z * (p[0] - cam.fx),
  ANCHOR.y + cam.z * (p[1] - cam.fy),
];
