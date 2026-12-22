import {
  geoAzimuthalEqualArea,
  geoConicConformal,
  geoEqualEarth,
  geoMercator,
  geoNaturalEarth1,
  geoOrthographic,
} from 'd3-geo';
import type {GeoProjection} from 'd3-geo';
import type {LonLat, PlateOverride, ProjectionKind} from '../types.ts';
import type {PlatePreset} from './plates.ts';

/** [west, south, east, north]; east ≥ west, east may exceed 180 (antimeridian). */
export type Bbox = [number, number, number, number];

export type PlateFrame = {
  name: string;
  bbox: Bbox;
  kind: ProjectionKind;
  center: LonLat;
  source: 'override' | 'pins' | 'preset' | 'regions' | 'world';
};

export type Box = {x0: number; y0: number; x1: number; y1: number};

const wrap180 = (lon: number): number => {
  const x = ((((lon + 180) % 360) + 360) % 360) - 180;
  return x === -180 && lon > 0 ? 180 : x;
};

export const isLonLat = (p: unknown): p is LonLat =>
  Array.isArray(p) &&
  p.length >= 2 &&
  Number.isFinite(p[0]) &&
  Number.isFinite(p[1]) &&
  Math.abs(p[1] as number) <= 90;

/**
 * Smallest arc of longitude holding all the values. Returns [west, east] with
 * east ≥ west; east is above 180 when the arc crosses the antimeridian.
 */
export const lonRange = (lons: number[]): [number, number] | null => {
  const xs = lons.filter((v) => Number.isFinite(v)).map(wrap180).sort((a, b) => a - b);
  if (xs.length === 0) return null;
  if (xs.length === 1) return [xs[0], xs[0]];
  let bestGap = xs[0] + 360 - xs[xs.length - 1];
  let start = 0;
  for (let i = 1; i < xs.length; i++) {
    const gap = xs[i] - xs[i - 1];
    if (gap > bestGap) {
      bestGap = gap;
      start = i;
    }
  }
  const west = xs[start];
  const east = start === 0 ? xs[xs.length - 1] : xs[start - 1] + 360;
  return [west, east];
};

/** Union of boxes, on the shortest longitude arc. */
export const unionBoxes = (boxes: Bbox[]): Bbox | null => {
  const ok = boxes.filter((b) => b && b.every((v) => Number.isFinite(v)));
  if (ok.length === 0) return null;
  let s = 90;
  let n = -90;
  let full = false;
  const lons: number[] = [];
  for (const [w, bs, e, bn] of ok) {
    s = Math.min(s, bs);
    n = Math.max(n, bn);
    if (e - w >= 359) full = true;
    // sample the arc so wide boxes keep their inside when taking the range
    const steps = Math.max(1, Math.ceil((e - w) / 30));
    for (let i = 0; i <= steps; i++) lons.push(w + ((e - w) * i) / steps);
  }
  if (full) return [-180, s, 180, n];
  const r = lonRange(lons);
  if (!r) return null;
  if (r[1] - r[0] >= 359) return [-180, s, 180, n];
  return [r[0], s, r[1], n];
};

export const bboxOfPoints = (pts: LonLat[]): Bbox | null => {
  const ok = pts.filter(isLonLat);
  if (ok.length === 0) return null;
  const r = lonRange(ok.map((p) => p[0]));
  if (!r) return null;
  return [r[0], Math.min(...ok.map((p) => p[1])), r[1], Math.max(...ok.map((p) => p[1]))];
};

/** Pad by a share of the span and enforce a minimum span (degrees). */
export const padBbox = (b: Bbox, pad = 0.14, minLon = 0.3, minLat = 0.2): Bbox => {
  let [w, s, e, n] = b;
  const cx = (w + e) / 2;
  const cy = (s + n) / 2;
  let lonSpan = Math.max((e - w) * (1 + 2 * pad), minLon);
  let latSpan = Math.max((n - s) * (1 + 2 * pad), minLat);
  lonSpan = Math.min(lonSpan, 360);
  latSpan = Math.min(latSpan, 180);
  w = cx - lonSpan / 2;
  e = cx + lonSpan / 2;
  s = Math.max(-90, cy - latSpan / 2);
  n = Math.min(90, cy + latSpan / 2);
  return [w, s, e, n];
};

export const chooseProjection = (b: Bbox, hasLatline: boolean, cards = false): ProjectionKind => {
  const [w, s, e, n] = b;
  const latSpan = n - s;
  const lonSpan = e - w;
  const reach = Math.max(Math.abs(s), Math.abs(n));
  if (lonSpan > 200 || latSpan > 130) return 'naturalEarth';
  // A latitude line must read as a straight horizontal: keep a cylindrical
  // projection as long as the poles stay out of frame.
  if (hasLatline && reach <= 80) return 'mercator';
  // Cards layout: the 9:16 frame shows far more than the frame box, and azimuthal bends it into a fisheye there.
  if (cards && reach <= 83) return 'mercator';
  if (latSpan > 35 || reach > 70) return 'azimuthal';
  return 'mercator';
};

export type FrameInput = {
  name: string;
  pins: LonLat[];
  /** Main-polygon boxes of the highlighted (yellow / red) regions. */
  hotRegionBoxes: Bbox[];
  /** Boxes of grey regions: only used when there is nothing else. */
  otherRegionBoxes: Bbox[];
  hasLatline: boolean;
  preset?: PlatePreset;
  override?: PlateOverride;
  cards?: boolean;
};

const WORLD: Bbox = [-180, -58, 180, 84];

const centerOf = (b: Bbox): LonLat => [wrap180((b[0] + b[2]) / 2), (b[1] + b[3]) / 2];

const validBbox = (b: unknown): b is Bbox =>
  Array.isArray(b) && b.length === 4 && b.every((v) => Number.isFinite(v)) && b[3] > b[1];

const normBbox = (b: Bbox): Bbox => {
  let [w, s, e, n] = b;
  if (e < w) e += 360;
  return [w, Math.max(-90, s), e, Math.min(90, n)];
};

const distinct = (pts: LonLat[]): LonLat[] => {
  const seen = new Set<string>();
  return pts.filter((p) => {
    const k = p[0].toFixed(3) + ',' + p[1].toFixed(3);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const finishFrame = (
  name: string,
  bbox: Bbox,
  source: PlateFrame['source'],
  hasLatline: boolean,
  kind?: ProjectionKind,
  center?: LonLat,
  cards = false,
): PlateFrame => {
  let b = bbox;
  const k = kind ?? chooseProjection(b, hasLatline, cards);
  if (k === 'mercator') b = [b[0], Math.max(b[1], -82), b[2], Math.min(b[3], 84)];
  let c = center && isLonLat(center) ? center : centerOf(b);
  // A cap that wraps the pole is centred on the pole.
  if (!center && k === 'azimuthal' && b[2] - b[0] >= 300) {
    c = [0, Math.abs(b[3]) >= Math.abs(b[1]) ? 90 : -90];
  }
  return {name, bbox: b, kind: k, center: c, source};
};

/**
 * Geographic frame of a plate, from everything the scenes on it show.
 * Order: video override → fixed preset → pins (2 or more) → preset by name →
 * regions → world.
 */
export const computePlateFrame = (input: FrameInput): PlateFrame => {
  const {name, hasLatline, preset, override} = input;
  const cards = input.cards === true;
  const finish = (n: string, b: Bbox, src: PlateFrame['source'], lat: boolean, kind?: ProjectionKind, c?: LonLat) => finishFrame(n, b, src, lat, kind, c, cards);
  const pins = distinct((input.pins ?? []).filter(isLonLat));
  const pinBox = bboxOfPoints(pins);

  if (override && (validBbox(override.bbox) || override.projection === 'orthographic')) {
    const b = validBbox(override.bbox) ? normBbox(override.bbox) : WORLD;
    return finish(name, b, 'override', hasLatline, override.projection, override.center);
  }
  if (preset?.fixed) {
    return finish(name, normBbox(preset.bbox), 'preset', hasLatline, preset.projection, preset.center);
  }
  if (pins.length >= 2 && pinBox) {
    const u = unionBoxes([pinBox, ...input.hotRegionBoxes]) ?? pinBox;
    return finish(name, padBbox(u, input.hotRegionBoxes.length ? 0.07 : 0.14), 'pins', hasLatline, override?.projection);
  }
  if (preset) {
    const u = unionBoxes(pinBox ? [normBbox(preset.bbox), pinBox] : [normBbox(preset.bbox)]);
    return finish(name, u ?? normBbox(preset.bbox), 'preset', hasLatline, preset.projection, preset.center);
  }
  const regionBoxes = input.hotRegionBoxes.length ? input.hotRegionBoxes : input.otherRegionBoxes;
  if (regionBoxes.length) {
    const u = unionBoxes(pinBox ? [...regionBoxes, pinBox] : regionBoxes);
    if (u) return finish(name, padBbox(u, 0.1), 'regions', hasLatline, override?.projection);
  }
  if (pinBox) {
    // One lonely pin: a regional view around it.
    const [x, y] = pins[0];
    const b: Bbox = [x - 9, Math.max(-85, y - 7), x + 9, Math.min(85, y + 7)];
    return finish(name, b, 'pins', hasLatline, override?.projection);
  }
  return finish(name, WORLD, 'world', hasLatline, 'naturalEarth', [10, 0]);
};

/** Points covering the frame, used to fit the projection. */
export const frameSamplePoints = (b: Bbox, n = 14): LonLat[] => {
  const pts: LonLat[] = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const lon = b[0] + ((b[2] - b[0]) * i) / n;
      const lat = b[1] + ((b[3] - b[1]) * j) / n;
      pts.push([wrap180(lon), Math.max(-89.9, Math.min(89.9, lat))]);
    }
  }
  return pts;
};

/** Hard cap on how far a plate may be blown up (px per degree of longitude at zoom 1). */
export const MAX_PX_PER_DEG = 3200;

/**
 * Projection for a frame, fitted into `fit` (screen px at zoom 1) and clipped
 * to `clip` (so the plate holds only what the camera can ever see).
 */
export const makeProjection = (frame: PlateFrame, fit: Box, clip: Box): GeoProjection => {
  const [lon0, lat0] = frame.center;
  let p: GeoProjection;
  switch (frame.kind) {
    case 'orthographic':
      p = geoOrthographic().rotate([-lon0, -lat0]).clipAngle(90);
      break;
    case 'azimuthal':
      p = geoAzimuthalEqualArea().rotate([-lon0, -lat0]).clipAngle(150);
      break;
    case 'conic': {
      const span = frame.bbox[3] - frame.bbox[1];
      p = geoConicConformal()
        .parallels([frame.bbox[1] + span / 6, frame.bbox[3] - span / 6])
        .rotate([-lon0, 0])
        .center([0, lat0]);
      break;
    }
    case 'equalEarth':
      p = geoEqualEarth().rotate([-lon0, 0]);
      break;
    case 'naturalEarth':
      p = geoNaturalEarth1().rotate([-lon0, 0]);
      break;
    default:
      p = geoMercator().rotate([-lon0, 0]);
  }
  p.precision(0.3);
  const extent: [[number, number], [number, number]] = [
    [fit.x0, fit.y0],
    [fit.x1, fit.y1],
  ];
  if (frame.kind === 'orthographic') {
    const d = Math.min(900, fit.x1 - fit.x0 + 120);
    const cx = (fit.x0 + fit.x1) / 2;
    const cy = (fit.y0 + fit.y1) / 2;
    p.fitExtent(
      [
        [cx - d / 2, cy - d / 2],
        [cx + d / 2, cy + d / 2],
      ],
      {type: 'Sphere'},
    );
  } else {
    p.fitExtent(extent, {type: 'MultiPoint', coordinates: frameSamplePoints(frame.bbox)});
    // Never blow a plate up past what the data can carry.
    const a = p([lon0, lat0]);
    const b = p([lon0 + 0.01, lat0]);
    if (a && b) {
      const pxPerDeg = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01;
      if (pxPerDeg > MAX_PX_PER_DEG) {
        const c = p([lon0, lat0]);
        const cx = (fit.x0 + fit.x1) / 2;
        const cy = (fit.y0 + fit.y1) / 2;
        const k = MAX_PX_PER_DEG / pxPerDeg;
        p.scale(p.scale() * k);
        const c2 = p([lon0, lat0]);
        const t = p.translate();
        if (c && c2) p.translate([t[0] + cx - c2[0], t[1] + cy - c2[1]]);
      }
    }
  }
  p.clipExtent([
    [clip.x0, clip.y0],
    [clip.x1, clip.y1],
  ]);
  return p;
};

/** Pixels per degree of longitude at the plate centre (zoom 1). */
export const pxPerDegree = (p: GeoProjection, center: LonLat): number => {
  const a = p(center);
  const b = p([center[0] + 0.01, center[1]]);
  if (!a || !b) return 1;
  return Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01;
};

export const boxesIntersect = (a: Bbox, b: Bbox): boolean => {
  if (a[3] < b[1] || a[1] > b[3]) return false;
  // longitudes: compare on a common turn
  for (const shift of [-360, 0, 360]) {
    if (a[2] + shift >= b[0] && a[0] + shift <= b[2]) return true;
  }
  return false;
};
