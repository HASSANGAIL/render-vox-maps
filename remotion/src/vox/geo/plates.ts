import type {ProjectionKind} from '../types.ts';

export type PlatePreset = {
  /** [west, south, east, north]; east may exceed 180 when the plate crosses the antimeridian. */
  bbox: [number, number, number, number];
  projection?: ProjectionKind;
  center?: [number, number];
  /** true = always use this frame for the name, even when the scenes carry pins. */
  fixed?: boolean;
};

/**
 * Named plates. Used when a plate has fewer than two pins to frame it from
 * (many scripts only name the plate), and always when `fixed` is set.
 * Unknown names with no pins and no regions fall back to `world`.
 */
export const PLATE_PRESETS: Record<string, PlatePreset> = {
  world: {bbox: [-180, -58, 180, 84], projection: 'naturalEarth', center: [10, 0], fixed: true},
  'world-mercator': {bbox: [-180, -58, 180, 84], projection: 'mercator', center: [10, 0], fixed: true},
  'world-equal-area': {bbox: [-180, -58, 180, 84], projection: 'equalEarth', center: [10, 0], fixed: true},
  'world-pacific': {bbox: [100, -50, 290, 68], projection: 'naturalEarth', center: [-165, 0], fixed: true},
  globe: {bbox: [-180, -90, 180, 90], projection: 'orthographic', center: [-20, 30], fixed: true},
  'globe-north': {bbox: [-180, -90, 180, 90], projection: 'orthographic', center: [-40, 62], fixed: true},
  'globe-south': {bbox: [-180, -90, 180, 90], projection: 'orthographic', center: [-60, -62], fixed: true},
  antarctica: {bbox: [-180, -90, 180, -60], projection: 'azimuthal', center: [0, -90], fixed: true},
  arctic: {bbox: [-180, 62, 180, 90], projection: 'azimuthal', center: [0, 90], fixed: true},
  'americas-pole': {bbox: [-120, -90, -30, 50], projection: 'azimuthal', center: [-70, -25], fixed: true},
  'canada-meridian': {bbox: [-100, 41, -58, 84], projection: 'azimuthal', fixed: true},

  'north-america': {bbox: [-168, 8, -52, 78]},
  'south-america': {bbox: [-82, -56, -34, 13]},
  americas: {bbox: [-125, -56, -34, 55]},
  'central-america': {bbox: [-93, 7, -77, 19]},
  caribbean: {bbox: [-90, 8, -58, 28]},
  'us-coast': {bbox: [-128, 22, -64, 51]},
  'us-east': {bbox: [-92, 24, -66, 48]},
  usa: {bbox: [-126, 24, -66, 50]},
  florida: {bbox: [-88.5, 24, -79, 31.5]},
  'great-lakes': {bbox: [-93, 40.5, -74, 49.5]},
  'peru-coast': {bbox: [-84, -19, -68, 1]},
  europe: {bbox: [-12, 35, 32, 62]},
  uk: {bbox: [-11, 49.5, 2.5, 59.5]},
  mediterranean: {bbox: [-7, 29, 37, 46]},
  africa: {bbox: [-19, -36, 52, 38]},
  'middle-east': {bbox: [24, 11, 64, 43]},
  asia: {bbox: [25, -10, 150, 78]},
  'east-asia': {bbox: [72, 17, 147, 56]},
  'south-asia': {bbox: [60, 4, 98, 38]},
  'southeast-asia': {bbox: [91, -12, 142, 29]},
  russia: {bbox: [19, 41, 191, 82]},
  oceania: {bbox: [110, -48, 180, 0]},
  australia: {bbox: [112, -44.5, 155, -9.5]},
  greenland: {bbox: [-75, 58, -10, 84]},
  atlantic: {bbox: [-100, -58, 22, 66]},
  'north-atlantic': {bbox: [-85, 20, 15, 66]},
  'south-atlantic': {bbox: [-70, -58, 25, 8]},
  pacific: {bbox: [120, -50, 290, 62]},
  'pacific-west': {bbox: [125, -22, 200, 30]},
  'indian-ocean': {bbox: [28, -48, 120, 26]},
  bering: {bbox: [160, 50, 205, 73]},
  guiana: {bbox: [-58, 0.5, -49, 7]},
};
