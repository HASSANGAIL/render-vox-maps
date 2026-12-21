// Everything a video needs before the first frame: scene spans, one projected
// plate per plate name, the per-scene plan and the caption pages. No React.
import {paginateTiming} from './captions.ts';
import type {PlateGeom} from './geo/build.ts';
import {buildPlate, regionMainBox} from './geo/build.ts';
import type {Bbox} from './geo/plate.ts';
import {computePlateFrame} from './geo/plate.ts';
import {PLATE_PRESETS} from './geo/plates.ts';
import {buildPlans, collectPlates} from './plan.ts';
import {buildTimeline} from './timeline.ts';
import type {VoxShortProps} from './types.ts';

const boxes = (ids: string[]): Bbox[] => ids.map((id) => regionMainBox(id)).filter((b): b is Bbox => b !== null);

export const buildModel = (video: VoxShortProps['video'], timing: VoxShortProps['timing'], fps: number) => {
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
    });
    g = buildPlate(frame, {zMin: u?.zMin ?? 1, zMax: u?.zMax ?? 1});
    geoms.set(name, g);
    return g;
  };
  const plans = buildPlans(spans, getGeom);
  const endLines = new Set(plans.filter((p) => p.kind === 'end').map((p) => p.span.index));
  const pages = paginateTiming(timing, 5, endLines);
  return {plans, geoms, pages, getGeom};
};

