// Turns video.json + timing into a render plan: which plate every scene sits
// on, which pins it shows, where the camera starts and ends. No data imports:
// plate geometry comes in through `getGeom`, so this stays unit-testable.
import type {SceneCam} from './camera.ts';
import {sanitizeZoom} from './camera.ts';
import {isLonLat} from './geo/plate.ts';
import {ANCHOR} from './theme.ts';
import type {SceneSpan} from './timeline.ts';
import type {EndScene, Fill, LonLat, MapScene, VideoData} from './types.ts';

export type PlateUsage = {
  name: string;
  pins: LonLat[];
  hotRegionIds: string[];
  otherRegionIds: string[];
  hasLatline: boolean;
  zMin: number;
  zMax: number;
};

export const plateNameOf = (scene: MapScene, previous: string | null): string => {
  const n = typeof scene.plate === 'string' ? scene.plate.trim() : '';
  return n !== '' ? n : (previous ?? 'world');
};

const fillOf = (f: unknown): Fill => (f === 'grey' || f === 'gray' ? 'grey' : f === 'red' ? 'red' : 'yellow');

/** Everything each plate has to hold, over all the scenes that use it. */
export const collectPlates = (video: VideoData): Map<string, PlateUsage> => {
  const plates = new Map<string, PlateUsage>();
  let prev: string | null = null;
  for (const line of video?.lines ?? []) {
    const scene = line?.scene;
    if (!scene || scene.type !== 'map') continue;
    const name = plateNameOf(scene, prev);
    prev = name;
    let u = plates.get(name);
    if (!u) {
      u = {name, pins: [], hotRegionIds: [], otherRegionIds: [], hasLatline: false, zMin: 1, zMax: 1};
      plates.set(name, u);
    }
    for (const p of scene.pins ?? []) if (p && isLonLat(p.at)) u.pins.push([p.at[0], p.at[1]]);
    for (const r of scene.regions ?? []) {
      if (!r || (typeof r.id !== 'string' && typeof r.id !== 'number')) continue;
      const list = fillOf(r.fill) === 'grey' ? u.otherRegionIds : u.hotRegionIds;
      if (!list.includes(String(r.id))) list.push(String(r.id));
    }
    if (scene.latline) u.hasLatline = true;
    const [z0, z1] = sanitizeZoom(scene.zoom);
    u.zMin = Math.min(u.zMin, z0, z1);
    u.zMax = Math.max(u.zMax, z0, z1);
  }
  return plates;
};

export type GeomLike = {
  project: (p: unknown) => [number, number] | null;
  parallel: (lat: number) => [number, number][];
};

export type PinView = {
  key: string;
  name: string;
  px: [number, number];
  lat: number;
  hot: boolean;
  dot: boolean;
  /** 'island': drawn as a land shape, not a dot. */
  shape: 'island' | null;
  /** Lon/lat as given (for the degree tag). */
  at: [number, number];
  /** true = introduced by this scene (animates in); false = carried over from an earlier scene. */
  own: boolean;
  /** Position among this scene's own pins, for the stagger. */
  order: number;
};

export type RegionView = {id: string; fill: Fill; fresh: boolean};

export type MapPlan = {
  kind: 'map';
  span: SceneSpan;
  scene: MapScene;
  plate: string;
  pins: PinView[];
  regions: RegionView[];
  /** Plate-pixel points of the route, or null. One point = an arrow pointing down at it. */
  route: [number, number][] | null;
  latline: {lat: number; pts: [number, number][]; fresh: boolean} | null;
  cam: SceneCam;
};
export type EndPlan = {kind: 'end'; span: SceneSpan; scene: EndScene};
export type ScenePlan = MapPlan | EndPlan;

const centroid = (pts: [number, number][]): [number, number] => [
  pts.reduce((s, p) => s + p[0], 0) / pts.length,
  pts.reduce((s, p) => s + p[1], 0) / pts.length,
];

export const buildPlans = (spans: SceneSpan[], getGeom: (plate: string) => GeomLike): ScenePlan[] => {
  const plans: ScenePlan[] = [];
  let prevPlate: string | null = null;
  let prev: MapPlan | null = null; // previous map scene, if it directly precedes on the same plate
  for (const span of spans) {
    const scene = span.scene;
    if (scene.type !== 'map') {
      plans.push({kind: 'end', span, scene: {...(scene as EndScene), type: 'end'}});
      prev = null;
      continue;
    }
    const plate = plateNameOf(scene, prevPlate);
    prevPlate = plate;
    const geom = getGeom(plate);
    const cont: MapPlan | null = prev && prev.plate === plate ? prev : null;

    // --- pins: this scene's own, plus the ones still standing from before
    const own: PinView[] = [];
    (scene.pins ?? []).forEach((p, i) => {
      if (!p || !isLonLat(p.at)) return;
      const px = geom.project(p.at);
      if (!px) return;
      const name = typeof p.name === 'string' ? p.name.trim() : '';
      own.push({
        key: (name || 'pin' + i) + '@' + p.at[0].toFixed(3) + ',' + p.at[1].toFixed(3),
        name,
        px,
        lat: p.at[1],
        hot: p.hot === true,
        dot: p.dot !== false,
        shape: p.shape === 'island' ? 'island' : null,
        at: [p.at[0], p.at[1]],
        own: true,
        order: own.length,
      });
    });
    const ownKeys = new Set(own.map((p) => p.key));
    const ownNames = new Set(own.map((p) => p.name).filter((n) => n !== ''));
    const carried: PinView[] =
      cont && scene.carry !== false
        ? cont.pins
            .filter((p) => !ownKeys.has(p.key) && !ownNames.has(p.name))
            .map((p) => ({...p, own: false, order: 0}))
        : [];
    // a pin shown again by this scene does not drop in a second time
    if (cont) {
      const before = new Set(cont.pins.map((p) => p.key));
      let k = 0;
      for (const p of own) {
        if (before.has(p.key)) p.own = false;
        else p.order = k++;
      }
    }
    const pins = [...carried, ...own];

    // --- regions
    const regions: RegionView[] = [];
    for (const r of scene.regions ?? []) {
      if (!r || (typeof r.id !== 'string' && typeof r.id !== 'number')) continue;
      const id = String(r.id);
      const fill = fillOf(r.fill);
      const fresh = !cont || !cont.regions.some((q) => q.id === id && q.fill === fill);
      if (!regions.some((q) => q.id === id)) regions.push({id, fill, fresh});
    }

    // --- route: own pins in order; with fewer than two, start from the dots already standing
    let route: [number, number][] | null = null;
    if (scene.route) {
      let pts = own.map((p) => p.px);
      if (pts.length < 2) pts = [...carried.filter((p) => p.dot).map((p) => p.px), ...pts];
      const dedup: [number, number][] = [];
      for (const p of pts) {
        const l = dedup[dedup.length - 1];
        if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.01) dedup.push(p);
      }
      route = dedup.length > 0 ? dedup : null;
    }

    // --- latitude line through the first pin
    let latline: MapPlan['latline'] = null;
    if (scene.latline) {
      const anchor = own[0] ?? carried[0];
      const lat = anchor ? anchor.lat : cont?.latline ? cont.latline.lat : null;
      if (lat !== null) {
        const pts = geom.parallel(lat);
        if (pts.length >= 2) {
          const fresh = !(cont?.latline && Math.abs(cont.latline.lat - lat) < 1e-6);
          latline = {lat, pts, fresh};
        }
      }
    }

    // --- camera
    const [z0, z1] = sanitizeZoom(scene.zoom);
    const ownPts = own.map((p) => p.px);
    const f1: [number, number] = ownPts.length
      ? centroid(ownPts)
      : cont
        ? cont.cam.f1
        : [ANCHOR.x, ANCHOR.y];
    const f0: [number, number] = cont ? cont.cam.f1 : f1;

    const plan: MapPlan = {kind: 'map', span, scene, plate, pins, regions, route, latline, cam: {f0, f1, z0, z1}};
    plans.push(plan);
    prev = plan;
  }
  return plans;
};
