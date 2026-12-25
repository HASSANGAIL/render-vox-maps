// Turns video.json + timing into a render plan: which plate every scene sits
// on, which pins it shows, where the camera starts and ends. No data imports:
// plate geometry comes in through `getGeom`, so this stays unit-testable.
import type {SceneCam} from './camera.ts';
import {sanitizeZoom} from './camera.ts';
import {isLonLat} from './geo/plate.ts';
import {ANCHOR} from './theme.ts';
import type {SceneSpan} from './timeline.ts';
import {SHOT_CUES, shotPlate} from './types.ts';
import type {EndScene, Fill, LineSpec, LonLat, MapScene, MotionScene, MotionShot, On, TimingWord, VideoData} from './types.ts';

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
/** Beat of the scene's main event (stamp, counter, card), where its sound lands. */
export const mainCue = (p: MapPlan): number => {
  if (!p.cards) return 0;
  const s = p.scene;
  if (s.stamp) return p.cue(s.stampOn, p.dflt.stamp);
  if (s.counter) return p.cue(s.counter.on, 2);
  if (s.card?.on !== undefined) return p.cue(s.card.on, 2);
  return 0;
};

export const collectPlates = (video: VideoData): Map<string, PlateUsage> => {
  const plates = new Map<string, PlateUsage>();
  let prev: string | null = null;
  for (const line of video?.lines ?? []) {
    const scene = line?.scene;
    if (scene?.type === 'motion') {
      for (const s of scene.shots ?? []) {
        if (shotPlate(s) === null || !('plate' in s)) continue;
        const zs = s.kind === 'stage' ? s.cam.map((c) => c.zoom) : s.kind === 'oneIn' ? [s.zoom ?? 1.25] : (s.zoom ?? [1.1, 2.2]);
        const z0 = Math.min(...zs), z1 = Math.max(...zs);
        const u = plates.get(s.plate) ?? {name: s.plate, pins: [], hotRegionIds: [], otherRegionIds: [], hasLatline: false, zMin: 1, zMax: 1};
        plates.set(s.plate, u);
        u.zMin = Math.min(u.zMin, z0, z1);
        u.zMax = Math.max(u.zMax, z0, z1);
      }
      continue;
    }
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
  linePts?: (spec: LineSpec) => [number, number][][];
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
  /** Frame (30 fps beats) it appears on, when tied to a spoken word. */
  at0?: number;
};

export type RegionView = {id: string; fill: Fill; fresh: boolean; at0: number};
export type LineView = {pts: [number, number][][]; kind: string; draw: boolean; at0: number};

/** Lower case, letters and digits only. */
const norm = (w: string): string => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

/**
 * Beat (30 fps) at which something tied to `on` appears in a scene: a spoken word or phrase ("river", "the sea",
 * "day#2" = second use) a touch before it is said, or a share of the scene. Unknown words fall back to `dflt`.
 */
export const cueBeat = (words: TimingWord[], start: number, dur: number, on: On | null | undefined, dflt: number): number => {
  const cap = (f: number) => Math.max(0, Math.min(Math.max(0, dur - 10), f));
  if (typeof on === 'number' && Number.isFinite(on)) return cap(on * dur);
  if (typeof on !== 'string') return cap(dflt);
  const m = on.match(/^(.*?)(?:#(\d+))?$/)!;
  const want = m[1].split(/\s+/).map(norm).filter(Boolean);
  let left = Number(m[2] ?? 1);
  const ws = words.map((w) => norm(w.w));
  for (let i = 0; want.length && i + want.length <= ws.length; i++) {
    if (want.every((w, j) => ws[i + j] === w) && --left === 0) return cap((words[i].start - start) * 30 - 5);
  }
  return cap(dflt);
};
export const cueFound = (words: TimingWord[], on: On | null | undefined): boolean =>
  typeof on !== 'string' || cueBeat(words, -1e6, 1e12, on, -1) !== 0;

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
  /** Layout 'cards'. */
  cards: boolean;
  lines: LineView[];
  cue: (on: On | null | undefined, dflt: number) => number;
  dflt: {stamp: number};
};
export type EndPlan = {kind: 'end'; span: SceneSpan; scene: EndScene};
/** A motion scene: beats (30 fps, from the scene's start) at which each shot and each event inside it begins. */
export type MotionPlan = {
  kind: 'motion'; span: SceneSpan; scene: MotionScene; counterAt: number;
  shots: {shot: MotionShot; at: number; /** Beat of every word the shot names; missing words are not listed. */ cues: Record<string, number | undefined>; acts: {on: number; end?: number; off?: number}[]; cams: {on: number}[]; /** Beat of a word, from the start of the shot. */ rel: (on: On | undefined, d: number) => number}[];
  sounds: {file: string; at: number; volume: number}[];
};
export type ScenePlan = MapPlan | MotionPlan | EndPlan;

const DROP = 8, IMPACTS = new Set(['stamp', 'stone_set', 'sub_hit', 'pop', 'card_drop', 'gate_drop']);
const dropsOn = (scene: MotionScene, on: On | undefined): boolean => on !== undefined && (scene.shots ?? []).some((h) => h.kind === 'set' && h.items.some((it) => it.enter === 'drop' && it.on === on));

const motionPlan = (span: SceneSpan, scene: MotionScene, beats: number, cue: MapPlan['cue']): MotionPlan => ({
  kind: 'motion', span, scene,
  counterAt: scene.counter ? cue(scene.counter.on, 6) : 0,
  shots: (scene.shots ?? []).map((shot, i) => {
    const at = i === 0 ? 0 : cue(shot.at, (beats * i) / scene.shots.length);
    const o = shot as unknown as Record<string, On | undefined>, cues: Record<string, number | undefined> = {};
    for (const k of SHOT_CUES) if (typeof o[k] === 'string' || (typeof o[k] === 'number' && !(shot.kind === 'depth' && k === 'to') && !(shot.kind === 'ride' && k === 'to'))) cues[k] = cue(o[k], at);
    if (shot.kind === 'storm') { cues.breakOn ??= at + 40; cues.dateOn ??= at + 6; }
    if (shot.kind === 'lights') { cues.countOn ??= at + 40; cues.countEnd ??= beats * 0.85; }
    const opt = (v: On | undefined) => (v === undefined ? undefined : cue(v, at));
    return {
      shot, at, cues,
      acts: shot.kind === 'stage' ? shot.acts.map((a) => ({on: a.on === undefined ? at - 60 : cue(a.on, at), end: a.on === undefined && a.end === undefined ? at - 30 : opt(a.end), off: opt(a.off)})) : [],
      cams: shot.kind === 'stage' ? shot.cam.map((c) => ({on: cue(c.on, at)})) : [],
      rel: (on, d) => (on === undefined ? d : cue(on, at + d) - at),
    };
  }),
  // a thing that drops in touches the ground DROP beats after its word: the hit is heard on the touch, not before it
  sounds: (scene.sounds ?? []).map((s) => ({file: s.file, at: cue(s.on, 0) + (IMPACTS.has(s.file) && dropsOn(scene, s.on) ? DROP : 0), volume: s.volume ?? 0.3})),
});

const centroid = (pts: [number, number][]): [number, number] => [
  pts.reduce((s, p) => s + p[0], 0) / pts.length,
  pts.reduce((s, p) => s + p[1], 0) / pts.length,
];

export type PlanOpts = {cards?: boolean; fps?: number; words?: (line: number) => {words: TimingWord[]; start: number}};

export const buildPlans = (spans: SceneSpan[], getGeom: (plate: string) => GeomLike, opts: PlanOpts = {}): ScenePlan[] => {
  const cards = opts.cards === true;
  const plans: ScenePlan[] = [];
  let prevPlate: string | null = null;
  let prev: MapPlan | null = null; // previous map scene, if it directly precedes on the same plate
  for (const span of spans) {
    const scene = span.scene;
    if (scene.type === 'motion') {
      const tw = opts.words?.(span.index) ?? {words: [], start: 0};
      const beats = (span.duration * 30) / (opts.fps ?? 30);
      plans.push(motionPlan(span, scene, beats, (on, d) => cueBeat(tw.words, tw.start, beats, on, d)));
      prev = null;
      continue;
    }
    if (scene.type !== 'map') {
      plans.push({kind: 'end', span, scene: {...(scene as EndScene), type: 'end'}});
      prev = null;
      continue;
    }
    const plate = plateNameOf(scene, prevPlate);
    prevPlate = plate;
    const geom = getGeom(plate);
    const cont: MapPlan | null = prev && prev.plate === plate ? prev : null;
    const beats = (span.duration * 30) / (opts.fps ?? 30);
    const tl = opts.words?.(span.index) ?? {words: [], start: 0};
    const cue = (on: On | null | undefined, dflt: number) => cueBeat(tl.words, tl.start, beats, on, dflt);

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
    if (cards)
      (scene.pins ?? []).forEach((p) => {
        const v = own.find((o) => o.name === (typeof p?.name === 'string' ? p.name.trim() : '') && o.at[0] === p.at?.[0]);
        if (!v || v.name === '') return;
        // a place appears when it is named; if the voice never says it, with the scene
        const said = p.on ?? (cueFound(tl.words, v.name) ? v.name : v.name.split(/\s+/).find((w) => w.length > 3 && cueFound(tl.words, w)));
        v.at0 = said === undefined ? undefined : cue(said, 3);
      });
    const ownKeys = new Set(own.map((p) => p.key));
    const ownNames = new Set(own.map((p) => p.name).filter((n) => n !== ''));
    const carried: PinView[] =
      cont && scene.carry !== false && !(cards && scene.carry !== true)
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
      if (!regions.some((q) => q.id === id)) regions.push({id, fill, fresh, at0: fresh ? cue(r.on, 0) : 0});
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
    let [z0, z1] = sanitizeZoom(scene.zoom);
    if (cards) {
      // one zoom value = where the camera ends. On the same map it starts where the last scene stopped (no jump at
      // the cut); a hold still breathes, in and out by 3.5 %, so nothing freezes.
      const zs = Array.isArray(scene.zoom) && scene.zoom.length ? scene.zoom : [1];
      const target = sanitizeZoom([zs[zs.length - 1]])[0];
      z0 = cont ? cont.cam.z1 : zs.length > 1 ? sanitizeZoom([zs[0]])[0] : target;
      z1 = Math.abs(z0 / target - 1) > 0.04 ? target : z0 > target + 1e-6 ? target : target * 1.035;
    }
    const ownPts = own.map((p) => p.px);
    const lookPx = scene.look && isLonLat(scene.look) ? geom.project(scene.look) : null;
    const f1: [number, number] = lookPx
      ? lookPx
      : ownPts.length
      ? centroid(ownPts)
      : cont
        ? cont.cam.f1
        : [ANCHOR.x, ANCHOR.y];
    const f0: [number, number] = cont ? cont.cam.f1 : f1;

    const lines: LineView[] = (scene.lines ?? []).map((l) => ({pts: geom.linePts?.(l) ?? [], kind: l.kind ?? 'line', draw: l.draw !== false, at0: cue(l.on, 5)}));
    const plan: MapPlan = {kind: 'map', span, scene, plate, pins, regions, route, latline, cam: {f0, f1, z0, z1}, cards, lines, cue, dflt: {stamp: Math.max(1, Math.min(beats - 2, Math.round(beats * 0.3)))}};
    plans.push(plan);
    prev = plan;
  }
  return plans;
};
