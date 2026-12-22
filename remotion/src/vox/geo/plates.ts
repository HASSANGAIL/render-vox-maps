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
  // Story plates used by the Dec 21 batch (unknown names used to fall back to a tiny world map).
  tristan: {bbox: [-22, -43, -3, -31]},
  hulunbuir: {bbox: [114, 45.5, 127.5, 53.8]},
  'guiana-1713': {bbox: [-60, 0, -48, 8]},
  chaco: {bbox: [-64.5, -24.5, -56, -16.5]},
  triangle: {bbox: [-59.5, -21, -56.5, -18]},
  hawaii: {bbox: [-161, 18.5, -154.5, 22.5]},
  'long-island': {bbox: [-74.4, 40.4, -71.7, 41.3]},
  nyc: {bbox: [-74.3, 40.48, -73.68, 40.93]},
  'nyc-paper': {bbox: [-74.3, 40.48, -73.68, 40.93]},
  'nyc-harbor': {bbox: [-74.3, 40.45, -73.85, 40.75]},
  hudson: {bbox: [-74.7, 40.4, -73.3, 42.1]},
  'usa-wide': {bbox: [-172, 17, -64, 72]},
  lucerne: {bbox: [7.9, 46.75, 8.75, 47.25]},
  switzerland: {bbox: [5.9, 45.8, 10.5, 47.85]},
  netherlands: {bbox: [3.2, 50.7, 7.3, 53.6], fixed: true},
  'netherlands-low': {bbox: [3.2, 50.7, 7.3, 53.6], fixed: true},
  'netherlands-1600s': {bbox: [2.5, 50.4, 7.5, 53.8]},
  'netherlands-1953': {bbox: [3.2, 51.1, 5.2, 52.2], fixed: true},
  zuiderzee: {bbox: [4.5, 52.2, 6.2, 53.5], fixed: true},
  'europe-west': {bbox: [-11, 42, 16, 56]},
  'australia-se': {bbox: [135, -44, 154, -28]},
  plains: {bbox: [-110, 30, -90, 50]},
  'usa-1878': {bbox: [-126, 24, -66, 50]},
  'british-isles': {bbox: [-11, 49.5, 2.5, 61]},
  'british-isles-paper': {bbox: [-11, 49.5, 2.5, 61]},
  'italy-1870': {bbox: [6.5, 36.5, 18.8, 47.2]},
  rome: {bbox: [10.5, 40.8, 14.5, 43.2]},
  svalbard: {bbox: [9, 76.3, 34, 80.9]},
  'norway-svalbard': {bbox: [4, 57, 32, 81]},
  longyearbyen: {bbox: [13.5, 77.6, 17.5, 78.6]},
  'ground-section': {bbox: [13.5, 77.6, 17.5, 78.6]},
  bidasoa: {bbox: [-2.3, 43.1, -1.3, 43.55]},
  'bidasoa-1659': {bbox: [-2.3, 43.1, -1.3, 43.55]},
  biscay: {bbox: [-10, 43, 0, 48.5]},
  'pacific-1892': {bbox: [150, -25, 215, 25]},
  samoa: {bbox: [-173, -14.8, -168, -12.9]},
  scotland: {bbox: [-8, 54.6, -0.7, 61]},
  westray: {bbox: [-3.4, 59.05, -2.5, 59.45]},
  anglesey: {bbox: [-4.8, 53.05, -3.9, 53.45]},
  'anglesey-old': {bbox: [-4.8, 53.05, -3.9, 53.45]},
  wales: {bbox: [-5.4, 51.3, -2.6, 53.5]},
  kansas: {bbox: [-102.1, 36.9, -94.6, 40.1]},
  'gulf-guinea': {bbox: [-10, -6, 12, 8]},
  'tropical-atlantic': {bbox: [-40, -20, 15, 20]},
  gambia: {bbox: [-17.2, 12.8, -13.6, 14]},
  'west-africa': {bbox: [-18, 4, 5, 20]},
  'salish-sea': {bbox: [-125.5, 47, -122, 50]},
  'san-juan': {bbox: [-123.4, 48.35, -122.6, 48.85]},
  cairo: {bbox: [29, 29, 33, 31.6]},
  'sahel-to-mecca': {bbox: [-10, 10, 42, 30]},
};

/**
 * The subject country of a story plate. Painted as the mustard focus on every plate of a video that names no
 * region itself, so the place the story is about is never left blank (Dec 21 batch review).
 */
export const PLATE_FOCUS: Record<string, string> = {
  netherlands: 'NLD', 'netherlands-low': 'NLD', 'netherlands-1600s': 'NLD', 'netherlands-1953': 'NLD', zuiderzee: 'NLD',
  switzerland: 'CHE', lucerne: 'CHE', gambia: 'GMB', samoa: 'WSM', chaco: 'BOL', triangle: 'BOL',
  'australia-se': 'AUS', hulunbuir: 'CHN',
};

export const plateFocusIds = (plates: string[]): string[] => [...new Set(plates.map((p) => PLATE_FOCUS[p]).filter(Boolean))];
