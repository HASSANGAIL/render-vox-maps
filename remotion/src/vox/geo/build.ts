// Plate geometry: everything on a plate is projected ONCE here and cached.
// The camera is then just an SVG transform on these paths.
import {geoArea, geoAzimuthalEqualArea, geoBounds, geoCentroid, geoDistance, geoGraticule10, geoPath} from 'd3-geo';
import type {GeoPermissibleObjects, GeoProjection} from 'd3-geo';
import {feature, mesh, neighbors} from 'topojson-client';
import countries10 from 'world-atlas/countries-10m.json';
import countries50 from 'world-atlas/countries-50m.json';
import {ANCHOR, FIT_BOX, H, MAP_FILLS, W, WIDE_FIT_BOX} from '../theme.ts';
import admin1Raw from './admin1.json';
import extraRegionsRaw from './extra-regions.json';
import type {LineSpec, LonLat} from '../types.ts';
import {EXTRA_WATER} from './extra-water.ts';
import iso3Raw from './iso3.json';
import lakesRaw from './lakes.json';
import type {Bbox, PlateFrame} from './plate.ts';
import {isLonLat, makeProjection, pxPerDegree} from './plate.ts';
import riversRaw from './rivers.json';

type Position = number[];
type PolygonCoords = Position[][];
type Geometry =
  | {type: 'Polygon'; coordinates: PolygonCoords}
  | {type: 'MultiPolygon'; coordinates: PolygonCoords[]}
  | {type: string; coordinates?: unknown};
type CountryFeature = {
  type: 'Feature';
  id?: string | number;
  properties: {name?: string} | null;
  geometry: Geometry | null;
};
type Lake = {r: number; n: string; b: Bbox; c: PolygonCoords[]};
type River = {r: number; n: string; b: Bbox; c: Position[][]};
type Res = '10m' | '50m';

const ISO3 = iso3Raw as Record<string, string>;
/** States, provinces, UK countries, NYC boroughs... (built by tools/vox/build_regions.py). */
const EXTRA = extraRegionsRaw as unknown as Record<string, {n: string; c: PolygonCoords[]}>;
const LAKES = lakesRaw as Lake[];
const RIVERS = riversRaw as River[];

/* eslint-disable @typescript-eslint/no-explicit-any */
const topo = (res: Res): any => (res === '10m' ? countries10 : countries50);

const polygonsOf = (g: Geometry | null): PolygonCoords[] => {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates as PolygonCoords];
  if (g.type === 'MultiPolygon') return g.coordinates as PolygonCoords[];
  return [];
};

/**
 * The 10m atlas holds a few degenerate rings (e.g. in the Maldives) that d3
 * reads as "the whole globe except a speck" and that would flood the plate
 * with land. Any polygon larger than a hemisphere is wound back the right way.
 */
const fixWinding = (g: Geometry | null): void => {
  for (const poly of polygonsOf(g)) {
    try {
      if (geoArea({type: 'Polygon', coordinates: poly} as GeoPermissibleObjects) > 2 * Math.PI) {
        poly.forEach((ring) => ring.reverse());
      }
    } catch {
      /* leave it */
    }
  }
};

const featureCache = new Map<Res, CountryFeature[]>();
const landCache = new Map<Res, unknown>();
const landFeature = (res: Res): unknown => {
  let l = landCache.get(res);
  if (!l) {
    const t = topo(res);
    const f = feature(t, t.objects.land) as any;
    for (const item of f.features ?? [f]) fixWinding(item.geometry as Geometry);
    l = f;
    landCache.set(res, l);
  }
  return l;
};
const countryFeatures = (res: Res): CountryFeature[] => {
  let f = featureCache.get(res);
  if (!f) {
    const t = topo(res);
    f = (feature(t, t.objects.countries) as any).features as CountryFeature[];
    for (const c of f) fixWinding(c.geometry);
    featureCache.set(res, f);
  }
  return f;
};

/**
 * Overseas parts that Natural Earth keeps inside their parent country.
 * [parent numeric id, west, south, east, north]
 */
const VIRTUAL_REGIONS: Record<string, [string, number, number, number, number]> = {
  GUF: ['250', -55, 2, -51, 6],
  GLP: ['250', -62, 15.7, -60.9, 16.6],
  MTQ: ['250', -61.3, 14.3, -60.7, 15],
  REU: ['250', 55, -21.5, 56, -20.7],
  MYT: ['250', 44.9, -13.1, 45.4, -12.5],
  SJM: ['578', -10, 70, 35, 81.5],
  BES: ['528', -69, 11.9, -62.8, 17.8],
  TKL: ['554', -173, -10, -170, -8],
  CXR: ['036', 105.4, -10.7, 105.8, -10.3],
  CCK: ['036', 96.7, -12.3, 97, -11.7],
  HAWAII: ['840', -161, 18.5, -154, 23],
  ALASKA: ['840', -180, 51, -129, 72],
};

/** A whole continent as one region: true-size comparisons need it as a single shape. */
const GROUP_REGIONS: Record<string, string[]> = {
  AFRICA: ['EGY', 'LBY', 'DZA', 'MAR', 'TUN', 'ESH', 'MRT', 'MLI', 'NER', 'TCD', 'SDN', 'SSD', 'ETH', 'ERI', 'DJI', 'SOM', 'Somaliland', 'KEN', 'UGA', 'TZA', 'RWA', 'BDI', 'COD', 'COG', 'GAB', 'CMR', 'CAF', 'NGA', 'BEN', 'TGO', 'GHA', 'BFA', 'CIV', 'LBR', 'SLE', 'GIN', 'GNB', 'SEN', 'GMB', 'AGO', 'ZMB', 'MWI', 'MOZ', 'ZWE', 'BWA', 'NAM', 'ZAF', 'LSO', 'SWZ', 'MDG', 'GNQ'],
};

const featuresById = (numeric: string, res: Res): CountryFeature[] =>
  countryFeatures(res).filter((f) => f.id !== undefined && String(f.id).padStart(3, '0') === numeric);

/** All polygons of a region id (ISO3, numeric code, overseas alias or atlas name). Unknown → []. */
export const regionPolygons = (id: unknown, res: Res): PolygonCoords[] => {
  if (typeof id !== 'string' && typeof id !== 'number') return [];
  const raw = String(id).trim();
  if (raw === '') return [];
  const key = raw.toUpperCase();
  if (EXTRA[key]) return EXTRA[key].c;
  if (GROUP_REGIONS[key]) return GROUP_REGIONS[key].flatMap((r) => regionPolygons(r, res));
  const tryRes = (r: Res): PolygonCoords[] => {
    const virt = VIRTUAL_REGIONS[key];
    if (virt) {
      const [parent, w, s, e, n] = virt;
      return featuresById(parent, r)
        .flatMap((f) => polygonsOf(f.geometry))
        .filter((poly) => {
          const p = poly[0]?.[0];
          return !!p && p[0] >= w && p[0] <= e && p[1] >= s && p[1] <= n;
        });
    }
    const numeric = ISO3[key] ?? (/^\d{1,3}$/.test(key) ? key.padStart(3, '0') : null);
    let feats = numeric ? featuresById(numeric, r) : [];
    if (feats.length === 0) {
      const lower = raw.toLowerCase();
      feats = countryFeatures(r).filter((f) => (f.properties?.name ?? '').toLowerCase() === lower);
    }
    return feats.flatMap((f) => polygonsOf(f.geometry));
  };
  const first = tryRes(res);
  if (first.length || res === '10m') return first;
  return tryRes('10m');
};

/** The data cuts Russia and Fiji in two at 180°. Drawn as it is, the cut shows as a straight line that reads as a border
 *  (review of film 02, 23 Dec). This joins the halves again; a shape it cannot close comes back as it was. */
const wholeCache = new Map<string, PolygonCoords[]>();
export const wholePolygons = (id: unknown, res: Res): PolygonCoords[] => {
  const key = res + String(id), hit = wholeCache.get(key);
  if (hit) return hit;
  const polys = regionPolygons(id, res), out = joinAtDateLine(polys);
  wholeCache.set(key, out);
  return out;
};
const joinAtDateLine = (polys: PolygonCoords[]): PolygonCoords[] => {
  const cut = (p: Position): boolean => Math.abs(p[0]) > 179.9999, keep: PolygonCoords[] = [], chains: Position[][] = [], holes: Position[][] = [];
  for (const poly of polys) {
    const has = poly.some((ring) => ring.some((p, i) => i > 0 && cut(p) && cut(ring[i - 1])));
    if (!has) { keep.push(poly); continue; }
    if (poly.some((ring) => ring.some((p) => p[1] < -89))) return polys; // the pole is another matter
    for (const ring0 of poly) {
      const ring = (ring0 as Position[]).slice(0, -1), n = ring.length, edge = (i: number) => cut(ring[i % n]) && cut(ring[(i + 1) % n]), first = ring.findIndex((_, i) => edge(i));
      if (first < 0) { holes.push(ring0 as Position[]); continue; }
      let run: Position[] = [ring[(first + 1) % n]];
      for (let k = 1; k <= n; k++) { const i = (first + k) % n; if (edge(i)) { if (run.length > 1) chains.push(run); run = [ring[(i + 1) % n]]; } else run.push(ring[(i + 1) % n]); }
    }
  }
  if (!chains.length) return polys;
  const rings: Position[][] = [], left = [...chains];
  while (left.length) {
    let ring = left.pop()!;
    for (;;) {
      const end = ring[ring.length - 1], side = ring[ring.length - 2][0], near = (c: Position[]) => Math.abs(c[0][1] - end[1]) < 0.02 && c[1][0] * side < 0; // the file writes 180 with either sign: the next point tells the side
      if (near(ring)) { ring = [...ring.slice(0, -1), ring[0]]; break; }
      const j = left.findIndex((c) => near(c));
      if (j < 0) return polys;
      ring = [...ring, ...left.splice(j, 1)[0].slice(1)];
    }
    rings.push(ring);
  }
  rings.sort((a, b) => b.length - a.length);
  return [...keep, [rings[0], ...holes] as unknown as PolygonCoords, ...rings.slice(1).map((q) => [q] as unknown as PolygonCoords)];
};

const regionBoxCache = new Map<string, Bbox | null>();
/** Box of the largest polygon of a region (the mainland), so far-off islands do not stretch the frame. */
export const regionMainBox = (id: unknown): Bbox | null => {
  const key = String(id);
  if (regionBoxCache.has(key)) return regionBoxCache.get(key) ?? null;
  let out: Bbox | null = null;
  try {
    let polys = regionPolygons(id, '50m');
    if (!polys.length) polys = regionPolygons(id, '10m');
    let best: PolygonCoords | null = null;
    let bestArea = -1;
    for (const p of polys) {
      const a = geoArea({type: 'Polygon', coordinates: p} as GeoPermissibleObjects);
      if (a > bestArea) {
        bestArea = a;
        best = p;
      }
    }
    if (best) {
      const [[w, s], [e, n]] = geoBounds({type: 'Polygon', coordinates: best} as GeoPermissibleObjects);
      if ([w, s, e, n].every((v) => Number.isFinite(v))) out = [w, s, e < w ? e + 360 : e, n];
    }
  } catch {
    out = null;
  }
  regionBoxCache.set(key, out);
  return out;
};

export type PlateGeom = {
  key: string;
  frame: PlateFrame;
  res: Res;
  pxPerDeg: number;
  /** Plate pixel of the frame centre. */
  centerPx: [number, number];
  sphere: string | null;
  graticule: string | null;
  clip: {x0: number; y0: number; x1: number; y1: number};
  land: string;
  fills: {d: string; fill: string}[];
  admin: string;
  borders: string;
  lakes: string;
  rivers: string;
  water: {d: string; width: number}[];
  /** Plate pixel for a place, or null if it cannot be shown on this plate. */
  project: (p: unknown) => [number, number] | null;
  /** plate px back to [lon, lat] (the plate painter reads real heights there) */
  unproject: (p: [number, number]) => [number, number] | null;
  /** Plate-pixel points along a parallel, west to east. */
  parallel: (lat: number) => [number, number][];
  regionPath: (id: unknown) => string;
  /** Plate-pixel polylines of a line spec (river, border, meridian, points). */
  linePts: (spec: LineSpec) => [number, number][][];
};

const plateCache = new Map<string, PlateGeom>();

export type PlateBuildOpts = {zMin: number; zMax: number; cards?: boolean; land?: string[]};

const ADMIN1 = admin1Raw as Position[][];
const colourCache = new Map<Res, number[]>();
/** Greedy neighbour colouring of the atlas countries (most-connected first), so no two neighbours share a fill. */
const countryColours = (res: Res): number[] => {
  let c = colourCache.get(res);
  if (c) return c;
  const t = topo(res);
  const geoms = (t.objects.countries as any).geometries as unknown[];
  const nb = neighbors(geoms as any) as number[][];
  const order = geoms.map((_, i) => i).sort((a, b) => nb[b].length - nb[a].length || a - b);
  c = new Array(geoms.length).fill(-1);
  for (const i of order) {
    const used = new Set(nb[i].map((j) => c![j]));
    let k = 0;
    while (used.has(k) && k < MAP_FILLS.length - 1) k++;
    c[i] = k;
  }
  colourCache.set(res, c);
  return c;
};

export const buildPlate = (frame: PlateFrame, opts: PlateBuildOpts): PlateGeom => {
  const zMin = Math.min(1, Math.max(0.4, opts.zMin || 1));
  const zMax = Math.max(1, opts.zMax || 1);
  const key = JSON.stringify([frame.name, frame.bbox, frame.kind, frame.center, zMin, Math.round(zMax * 10), opts.cards === true, opts.land ?? []]);
  const hit = plateCache.get(key);
  if (hit) return hit;

  // What the camera can ever see at the widest zoom, plus a margin.
  const m = 60;
  const clip = {
    x0: ANCHOR.x - ANCHOR.x / zMin - m,
    y0: ANCHOR.y - ANCHOR.y / zMin - m,
    x1: ANCHOR.x + (W - ANCHOR.x) / zMin + m,
    y1: ANCHOR.y + (H - ANCHOR.y) / zMin + m,
  };
  // A world-wide frame fitted into FIT_BOX is a thin band in a 9:16 frame: give it the full width.
  const wide = frame.bbox[2] - frame.bbox[0] >= 150 && frame.kind !== 'orthographic' && frame.kind !== 'azimuthal';
  const projection: GeoProjection = makeProjection(frame, wide ? WIDE_FIT_BOX : FIT_BOX, clip);
  const path = geoPath(projection).digits(1);
  const ppd = pxPerDegree(projection, frame.center);
  const reach = ppd * zMax;
  const res: Res = reach > 45 ? '10m' : '50m';
  const whole = frame.kind === 'orthographic' || frame.kind === 'naturalEarth' || frame.kind === 'equalEarth';
  const t = topo(res);
  const d = (o: unknown): string => {
    try {
      return path(o as GeoPermissibleObjects) ?? '';
    } catch {
      return '';
    }
  };

  // Mercator worlds: Antarctica would be a blank wall across the bottom; leave it out unless the plate is about it.
  const landPolys = (): unknown => {
    if (opts.land?.length) return {type: 'MultiPolygon', coordinates: opts.land.flatMap((id) => regionPolygons(id, '10m'))};
    if (!opts.cards || frame.kind !== 'mercator' || frame.bbox[1] < -62) return landFeature(res);
    return {type: 'FeatureCollection', features: countryFeatures(res).filter((f) => String(f.id) !== '010')};
  };
  const land = d(landPolys());
  const borders = d(mesh(t, t.objects.countries, (a: unknown, b: unknown) => a !== b));
  const colours = countryColours(res);
  const feats = countryFeatures(res);
  const fills = MAP_FILLS.map((fill, k) => ({
    fill,
    d: d({type: 'FeatureCollection', features: feats.filter((_, i) => colours[i] === k)}),
  })).filter((f) => f.d !== '');
  const admin = reach >= 4 ? d({type: 'MultiLineString', coordinates: ADMIN1}) : '';

  // Lakes: only those big enough to read on this plate.
  const lakePolys: PolygonCoords[] = [];
  for (const l of LAKES) {
    const diag = Math.hypot(l.b[2] - l.b[0], l.b[3] - l.b[1]);
    const area = l.c.reduce((q, poly) => q + Math.abs(poly[0].reduce((a, p, i, r) => { const n = r[(i + 1) % r.length]; return a + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2, 0) * Math.cos((((l.b[1] + l.b[3]) / 2) * Math.PI) / 180) * reach * reach;
    if (diag * reach < 7 || (l.r > 1 && area < 220)) continue; // a scatter of tiny lakes reads as dirt on the map
    if (reach < 60 && l.r > 3) continue;
    lakePolys.push(...l.c);
  }
  const lakes = lakePolys.length ? d({type: 'MultiPolygon', coordinates: lakePolys}) : '';

  // Rivers: close-up plates only.
  let rivers = '';
  if (reach >= 25) {
    const maxRank = reach < 60 ? 3 : reach < 200 ? 6 : 12;
    const lines = RIVERS.filter((r) => r.r <= maxRank).flatMap((r) => r.c);
    if (lines.length) rivers = d({type: 'MultiLineString', coordinates: lines});
  }
  const water: {d: string; width: number}[] = [];
  if (reach >= 150) {
    for (const w of EXTRA_WATER) {
      const lat = w.line[0][1];
      const widthDeg = w.widthKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
      const dd = d({type: 'LineString', coordinates: w.line});
      if (dd) water.push({d: dd, width: Math.max(1.5, widthDeg * ppd)});
    }
  }

  const centre = projection(frame.center) ?? [ANCHOR.x, ANCHOR.y];
  const project = (p: unknown): [number, number] | null => {
    if (!isLonLat(p)) return null;
    const pt: LonLat = [p[0], p[1]];
    if (frame.kind === 'orthographic' && geoDistance(pt, frame.center) > Math.PI / 2 - 0.02) return null;
    if (frame.kind === 'azimuthal' && geoDistance(pt, frame.center) > (150 * Math.PI) / 180) return null;
    const out = projection(pt);
    if (!out || !Number.isFinite(out[0]) || !Number.isFinite(out[1])) return null;
    return [out[0], out[1]];
  };
  const parallel = (lat: number): [number, number][] => {
    if (!Number.isFinite(lat) || Math.abs(lat) > 89) return [];
    const pts: [number, number][] = [];
    const lon0 = frame.center[0];
    for (let i = -179; i <= 179; i += 1) {
      const q = project([lon0 + i, lat]);
      if (!q) continue;
      // keep what can be on screen, with room to spare
      if (q[0] < clip.x0 - 2000 || q[0] > clip.x1 + 2000 || q[1] < clip.y0 - 2000 || q[1] > clip.y1 + 2000) continue;
      pts.push(q);
    }
    return pts;
  };

  const regionCache = new Map<string, string>();
  const regionPath = (id: unknown): string => {
    const k = String(id);
    const got = regionCache.get(k);
    if (got !== undefined) return got;
    let out = '';
    try {
      const polys = wholePolygons(id, res);
      if (polys.length) out = d({type: 'MultiPolygon', coordinates: polys});
    } catch {
      out = '';
    }
    regionCache.set(k, out);
    return out;
  };

  const linePts = (spec: LineSpec): [number, number][][] => {
    const seq = (pts: Position[]): [number, number][] => pts.map((p) => project(p)).filter((q): q is [number, number] => q !== null);
    let out: [number, number][][] = [];
    if (Array.isArray(spec.line)) out = [seq(spec.line)];
    else if (spec.river) out = RIVERS.filter((r) => r.n.toLowerCase() === spec.river!.toLowerCase()).flatMap((r) => r.c).map(seq);
    else if (spec.border) {
      const [a, b] = spec.border.map((id) => (VIRTUAL_REGIONS[id.toUpperCase()]?.[0] ?? ISO3[id.toUpperCase()] ?? id));
      const m = mesh(t, t.objects.countries, (x: any, y: any) => {
        const i = String(x.id).padStart(3, '0'), j = String(y.id).padStart(3, '0');
        return x !== y && ((i === a && j === b) || (i === b && j === a));
      }) as any;
      out = (m.coordinates as Position[][]).map(seq);
    } else if (typeof spec.meridian === 'number') {
      const [s, n] = spec.range ?? [-80, 84];
      out = [seq(Array.from({length: 81}, (_, i) => [spec.meridian!, s + ((n - s) * i) / 80]))];
    } else if (typeof spec.parallel === 'number') {
      const [w, e] = spec.range ?? [frame.center[0] - 179, frame.center[0] + 179];
      out = [seq(Array.from({length: 121}, (_, i) => [w + ((e - w) * i) / 120, spec.parallel!]))];
    }
    const near = (q: [number, number]) => q[0] > clip.x0 - 300 && q[0] < clip.x1 + 300 && q[1] > clip.y0 - 300 && q[1] < clip.y1 + 300;
    return out.map((l) => l.filter(near)).filter((l) => l.length >= 2);
  };

  const geom: PlateGeom = {
    key,
    frame,
    res,
    pxPerDeg: ppd,
    centerPx: [centre[0], centre[1]],
    sphere: whole ? d({type: 'Sphere'}) : null,
    graticule: whole ? d(geoGraticule10()) : null,
    clip,
    land,
    fills,
    admin,
    borders,
    lakes,
    rivers,
    water,
    project,
    unproject: (p) => { const q = projection.invert?.(p); return q && Number.isFinite(q[0]) && Number.isFinite(q[1]) ? [q[0], q[1]] : null; },
    parallel,
    regionPath,
    linePts,
  };
  plateCache.set(key, geom);
  return geom;
};

const silCache = new Map<string, {d: string; w: number; h: number} | null>();
/** A region's outline in an equal-area projection centred on itself, 1 unit = 10 km for every region, so two outlines
 *  on one card are true to scale. Far-off islands are left out (the parts that hold 98 % of the area stay). */
export const silhouette = (id: string): {d: string; w: number; h: number} | null => {
  const hit = silCache.get(id);
  if (hit !== undefined) return hit;
  let polys = wholePolygons(id, '50m');
  if (!polys.length) polys = wholePolygons(id, '10m');
  let out: {d: string; w: number; h: number} | null = null;
  if (polys.length) {
    const areas = polys.map((p) => ({p, a: geoArea({type: 'Polygon', coordinates: p} as GeoPermissibleObjects)})).sort((x, y) => y.a - x.a);
    const total = areas.reduce((x, y) => x + y.a, 0);
    const group = !!GROUP_REGIONS[id.toUpperCase()];
    const main = areas[0].p;
    const c = geoCentroid((group ? {type: 'MultiPolygon', coordinates: polys} : {type: 'Polygon', coordinates: main}) as GeoPermissibleObjects);
    let acc = 0;
    const keep: PolygonCoords[] = [];
    for (const {p, a} of areas) {
      if (acc > total * 0.995) break;
      acc += a;
      if (geoDistance(geoCentroid({type: 'Polygon', coordinates: p} as GeoPermissibleObjects), c) < (group ? 1.2 : 0.45)) keep.push(p);
    }
    const proj = geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).scale(637.1).translate([0, 0]);
    const g = {type: 'MultiPolygon', coordinates: keep} as GeoPermissibleObjects;
    const [[x0, y0], [x1, y1]] = geoPath(proj).bounds(g);
    proj.translate([-x0, -y0]);
    out = {d: geoPath(proj).digits(1)(g) ?? '', w: x1 - x0, h: y1 - y0};
  }
  silCache.set(id, out);
  return out;
};

export const isRegion = (id: unknown): boolean => regionPolygons(id, '50m').length > 0 || regionPolygons(id, '10m').length > 0;
