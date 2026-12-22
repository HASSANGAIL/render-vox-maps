// Everything a video needs before the first frame: scene spans, one projected
// plate per plate name, the per-scene plan and the caption pages. No React.
import {paginateTiming} from './captions.ts';
import type {PlateGeom} from './geo/build.ts';
import {buildPlate, regionMainBox} from './geo/build.ts';
import type {Bbox} from './geo/plate.ts';
import {computePlateFrame} from './geo/plate.ts';
import {PLATE_PRESETS} from './geo/plates.ts';
import {setLayout} from './theme.ts';
import {buildPlans, collectPlates} from './plan.ts';
import {buildTimeline} from './timeline.ts';
import type {VoxShortProps} from './types.ts';

const boxes = (ids: string[]): Bbox[] => ids.map((id) => regionMainBox(id)).filter((b): b is Bbox => b !== null);

/** Effects step back under every spoken word (to 45 %) and come up again in the gaps; edges 70 ms. */
export const duckAt = (words: [number, number][], sec: number): number => {
  let near = 1;
  for (const [a, b] of words) near = Math.min(near, Math.max(0, a - sec, sec - b) / 0.07);
  return 0.45 + 0.55 * Math.min(1, near);
};

export const buildModel = (video: VoxShortProps['video'], timing: VoxShortProps['timing'], fps: number) => {
  const cards = video?.layout === 'cards';
  setLayout(cards);
  const spans = buildTimeline(video, timing, fps);
  const usage = collectPlates(video);
  const geoms = new Map<string, PlateGeom>();
  const getGeom = (name: string): PlateGeom => {
    let g = geoms.get(name);
    if (g) return g;
    const u = usage.get(name);
    const frame = computePlateFrame({
      name,
      pins: u?.pins ?? [],
      hotRegionBoxes: boxes(u?.hotRegionIds ?? []),
      otherRegionBoxes: boxes(u?.otherRegionIds ?? []),
      hasLatline: u?.hasLatline ?? false,
      preset: PLATE_PRESETS[name.toLowerCase()],
      override: video?.plates?.[name],
      cards,
    });
    g = buildPlate(frame, {zMin: u?.zMin ?? 1, zMax: (u?.zMax ?? 1) * (cards ? 1.035 : 1), cards, land: video?.plates?.[name]?.land});
    geoms.set(name, g);
    return g;
  };
  const plans = buildPlans(spans, getGeom, {cards, fps, words: (i) => ({words: timing?.lines?.[i]?.words ?? [], start: spans.find((s) => s.index === i)!.from / fps})});
  const endLines = new Set(plans.filter((p) => p.kind === 'end').map((p) => p.span.index));
  // the last caption is gone before the end card comes up in its place
  const endAt = Math.min(...plans.filter((p) => p.kind === 'end').map((p) => (p.span.from / fps) * 1000), Infinity);
  const pages = paginateTiming(timing, 5, endLines).map((p) => (p.startMs < endAt && p.endMs + 450 > endAt ? {...p, until: endAt} : p));
  const words = (timing?.lines ?? []).flatMap((l) => (l?.words ?? []).map((w): [number, number] => [w.start, w.end]));
  return {plans, geoms, pages, getGeom, duck: (sec: number) => duckAt(words, sec)};
};

