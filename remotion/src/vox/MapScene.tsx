import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, spring} from 'remotion';
import type {Cam} from './camera.ts';
import {cameraAt, toScreen} from './camera.ts';
import {useTempoFrame, useTempoFrames} from './tempo.ts';
import {Counter} from './Counter.tsx';
import type {PlateGeom} from './geo/build.ts';
import {Grain} from './Grain.tsx';
import {Headline} from './Headline.tsx';
import type {Offset, Rect} from './labels.ts';
import {DOT_R, clampChip, layoutLabels, monoChipWidth} from './labels.ts';
import {BASE_FPS, clamp01, easeInOut, lerp} from './math.ts';
import type {MapPlan, PinView} from './plan.ts';
import {Stamp, stampShake} from './Stamp.tsx';
import {ANCHOR, COLORS, COUNTER_CY, FONT_MONO, H, LABEL_ZONE, SAFE, W} from './theme.ts';

const CHIP_FS = 26;
const CHIP_H = 44;
const CHIP_PAD = 13;
const TRACK = 0.6;
const TAG_H = 38;

const FILL: Record<string, string> = {yellow: COLORS.yellow, grey: COLORS.grey, red: COLORS.red};

/* ---------- static plate layers (projected once, never re-rendered) ---------- */

const PlateBase: React.FC<{geom: PlateGeom}> = React.memo(({geom}) => (
  <>
    {geom.sphere ? <path d={geom.sphere} fill={COLORS.sea} /> : null}
    {geom.graticule ? (
      <path
        d={geom.graticule}
        fill="none"
        stroke="#ffffff"
        strokeOpacity={0.45}
        strokeWidth={1.2}
        vectorEffect="non-scaling-stroke"
      />
    ) : null}
    <path d={geom.land} fill={COLORS.land} />
  </>
));

const PlateTop: React.FC<{geom: PlateGeom}> = React.memo(({geom}) => (
  <>
    <path
      d={geom.land}
      fill="none"
      stroke={COLORS.coast}
      strokeWidth={1.6}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
    {geom.rivers ? (
      <path
        d={geom.rivers}
        fill="none"
        stroke={COLORS.sea}
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    ) : null}
    {geom.water.map((w, i) => (
      <path
        key={i}
        d={w.d}
        fill="none"
        stroke={COLORS.sea}
        strokeWidth={w.width}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    ))}
    {geom.lakes ? (
      <path
        d={geom.lakes}
        fill={COLORS.sea}
        stroke={COLORS.coast}
        strokeWidth={1.2}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    ) : null}
    <path
      d={geom.borders}
      fill="none"
      stroke={COLORS.border}
      strokeWidth={2.4}
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
    {geom.sphere ? (
      <path d={geom.sphere} fill="none" stroke={COLORS.border} strokeWidth={2} vectorEffect="non-scaling-stroke" />
    ) : null}
  </>
));

/* ---------- label layout (once per scene, at the start and end camera) ---------- */

type ChipBox = {w: number; h: number; text: string; tag: string | null};

const chipFor = (pin: PinView, tag: string | null): ChipBox => {
  const text = pin.name.toUpperCase();
  const w = Math.max(monoChipWidth(text, CHIP_FS, CHIP_PAD, TRACK), tag ? monoChipWidth(tag, 22, 10, 0.4) : 0);
  return {w, h: CHIP_H + (tag ? TAG_H : 0), text, tag};
};

const useLabelLayout = (plan: MapPlan, tagFor: number, tag: string | null, latLabelRect: Rect | null) =>
  useMemo(() => {
    const dur = plan.span.duration;
    const chips = plan.pins.map((p, i) => chipFor(p, i === tagFor ? tag : null));
    const obstacles: Rect[] = [];
    if (plan.scene.counter) obstacles.push({x0: 120, y0: COUNTER_CY - 100, x1: 960, y1: COUNTER_CY + 100});
    if (latLabelRect) obstacles.push(latLabelRect);
    const at = (frame: number): Offset[] => {
      const cam = cameraAt(plan.cam, frame, dur);
      const obs = [...obstacles];
      if (plan.route && plan.route.length === 1) {
        const [x, y] = toScreen(cam, plan.route[0]);
        obs.push({x0: x - 26, y0: y - 215, x1: x + 26, y1: y - DOT_R});
      }
      return layoutLabels(
        plan.pins.map((p, i) => {
          const [x, y] = toScreen(cam, p.px);
          return {x, y, w: chips[i].w, h: chips[i].h, dot: p.dot};
        }),
        LABEL_ZONE,
        obs,
      );
    };
    return {chips, start: at(0), end: at(Math.max(0, dur - 1))};
  }, [plan, tagFor, tag, latLabelRect]);

/* ---------- helpers ---------- */

/** 1 inside the frame, fading to 0 as a pin leaves it. */
const onScreen = (x: number, y: number): number =>
  clamp01(Math.min(x - 30, W - 30 - x, y - (SAFE.y0 + 150), SAFE.y1 - 110 - y) / 50 + 1);

const partialLine = (pts: [number, number][], progress: number): {pts: [number, number][]; angle: number} => {
  const segs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = segs.reduce((a, b) => a + b, 0);
  let left = total * clamp01(progress);
  const out: [number, number][] = [pts[0]];
  let angle = 0;
  for (let i = 0; i < segs.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (segs[i] <= 0) continue;
    angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (left >= segs[i]) {
      out.push(b);
      left -= segs[i];
    } else {
      const t = left / segs[i];
      out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      break;
    }
  }
  return {pts: out, angle};
};

const shorten = (pts: [number, number][], by0: number, by1: number): [number, number][] => {
  if (pts.length < 2) return pts;
  const out = pts.map((p) => [p[0], p[1]] as [number, number]);
  const cut = (a: [number, number], b: [number, number], by: number): [number, number] => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= by * 1.5) return a;
    return [a[0] + ((b[0] - a[0]) * by) / d, a[1] + ((b[1] - a[1]) * by) / d];
  };
  out[0] = cut(out[0], out[1], by0);
  const n = out.length - 1;
  out[n] = cut(out[n], out[n - 1], by1);
  return out;
};

const poly = (pts: [number, number][]): string => pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

const arrowHead = (tip: [number, number], angle: number, size: number): string => {
  const a1 = angle + Math.PI - 0.5;
  const a2 = angle + Math.PI + 0.5;
  return poly([
    tip,
    [tip[0] + Math.cos(a1) * size, tip[1] + Math.sin(a1) * size],
    [tip[0] + Math.cos(a2) * size, tip[1] + Math.sin(a2) * size],
  ]);
};

/* ---------- the scene ---------- */

export const MapSceneView: React.FC<{plan: MapPlan; geom: PlateGeom}> = ({plan, geom}) => {
  const frame = useTempoFrame();
  const fps = BASE_FPS;
  const dur = useTempoFrames(plan.span.duration);
  const scene = plan.scene;
  const cam: Cam = cameraAt(plan.cam, frame, dur);
  const tz = easeInOut(frame / Math.max(1, dur - 1));
  const [shx, shy] = scene.stamp ? stampShake(frame, dur) : [0, 0];

  // secondary tag: at the end of the latitude line if there is one, else under the first pin's name
  const tagText = typeof scene.label === 'string' && scene.label.trim() !== '' ? scene.label.trim() : null;
  const firstOwn = plan.pins.findIndex((p) => p.own);
  const tagFor = tagText && !plan.latline ? (firstOwn >= 0 ? firstOwn : plan.pins.length ? 0 : -1) : -1;

  // latitude line in screen space
  const lat = plan.latline;
  const latPts = lat ? lat.pts.map((p) => toScreen(cam, p)) : [];
  const latW = tagText ? monoChipWidth(tagText, CHIP_FS, CHIP_PAD, TRACK) : 0;
  const latLabelX = SAFE.x1 - latW / 2;
  let latLabelY: number | null = null;
  if (lat && tagText && latPts.length) {
    let best = Infinity;
    for (const p of latPts) {
      const d = Math.abs(p[0] - latLabelX);
      if (d < best) {
        best = d;
        latLabelY = p[1];
      }
    }
    if (best > 200) latLabelY = null;
  }
  const latLabelRect = useMemo<Rect | null>(() => {
    if (!lat || !tagText) return null;
    const endCam = cameraAt(plan.cam, Math.max(0, dur - 1), dur);
    const pts = lat.pts.map((p) => toScreen(endCam, p));
    let y = 0;
    let best = Infinity;
    for (const p of pts) {
      const d = Math.abs(p[0] - latLabelX);
      if (d < best) {
        best = d;
        y = p[1];
      }
    }
    return {x0: latLabelX - latW / 2, y0: y - CHIP_H / 2, x1: latLabelX + latW / 2, y1: y + CHIP_H / 2};
  }, [lat, tagText, plan.cam, dur, latLabelX, latW]);
  const latDraw = lat ? (lat.fresh ? clamp01((frame - 5) / Math.max(1, Math.min(22, dur - 6))) : 1) : 0;

  const {chips, start, end} = useLabelLayout(plan, tagFor, tagText, latLabelRect);

  // pins: screen position, entrance, label box
  const ownCount = plan.pins.filter((p) => p.own).length;
  const stagger = ownCount > 1 ? Math.min(5, Math.max(1, Math.floor((dur * 0.35) / ownCount))) : 0;
  const pins = plan.pins.map((p, i) => {
    const [x, y] = toScreen(cam, p.px);
    const delay = Math.min(3 + p.order * stagger, Math.max(0, dur - 3));
    const pop = p.own
      ? spring({frame: frame - delay, fps, config: {damping: 11, stiffness: 190, mass: 0.7}, durationInFrames: 14})
      : 1;
    const shown = p.own ? clamp01((frame - delay) / 3) : 1;
    const off = {dx: lerp(start[i].dx, end[i].dx, tz), dy: lerp(start[i].dy, end[i].dy, tz)};
    const [cx, cy] = clampChip(x + off.dx, y + off.dy, chips[i].w, chips[i].h, LABEL_ZONE);
    const vis = onScreen(x, y) * shown;
    return {p, x, y, pop, vis, cx, cy, chip: chips[i], delay};
  });

  // route
  let routeEl: React.ReactNode = null;
  if (plan.route) {
    const r0 = Math.min(3 + ownCount * stagger + 6, Math.max(0, dur - 4));
    const r1 = Math.max(r0 + 2, Math.min(r0 + 40, Math.round(dur * 0.75)));
    const prog = easeInOut(interpolate(frame, [r0, r1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
    let pts = plan.route.map((p) => toScreen(cam, p));
    let endGap = DOT_R + 8;
    if (pts.length === 1) {
      pts = [
        [pts[0][0], pts[0][1] - 205],
        [pts[0][0], pts[0][1]],
      ];
      endGap = DOT_R + 12;
    }
    const trimmed = shorten(pts, pts.length === 2 && plan.route.length === 1 ? 0 : DOT_R + 4, endGap + 20);
    if (prog > 0.01 && trimmed.length >= 2) {
      const part = partialLine(trimmed, prog);
      const tip = part.pts[part.pts.length - 1];
      const headTip: [number, number] = [tip[0] + Math.cos(part.angle) * 20, tip[1] + Math.sin(part.angle) * 20];
      routeEl = (
        <g>
          <polyline points={poly(part.pts)} fill="none" stroke={COLORS.white} strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />
          <polygon points={arrowHead(headTip, part.angle, 40)} fill={COLORS.white} stroke={COLORS.white} strokeWidth={7} strokeLinejoin="round" opacity={0.9} />
          <polyline points={poly(part.pts)} fill="none" stroke={COLORS.black} strokeWidth={7} strokeLinejoin="round" strokeLinecap="round" />
          <polygon points={arrowHead(headTip, part.angle, 40)} fill={COLORS.black} />
        </g>
      );
    }
  }

  const clipId = 'lat-' + plan.span.index;
  return (
    <AbsoluteFill style={{backgroundColor: geom.sphere ? COLORS.space : COLORS.sea}}>
      <AbsoluteFill style={{translate: `${shx * 0.6}px ${shy * 0.6}px`}}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
          <g
            transform={`translate(${(ANCHOR.x - cam.z * cam.fx).toFixed(2)} ${(ANCHOR.y - cam.z * cam.fy).toFixed(2)}) scale(${cam.z.toFixed(5)})`}
          >
            <PlateBase geom={geom} />
            {plan.regions.map((r) => {
              const d = geom.regionPath(r.id);
              if (!d) return null;
              return (
                <path
                  key={r.id}
                  d={d}
                  fill={FILL[r.fill] ?? COLORS.yellow}
                  opacity={
                    r.fresh
                      ? interpolate(frame, [0, Math.min(6, Math.max(1, dur - 1))], [0, 1], {
                          extrapolateLeft: 'clamp',
                          extrapolateRight: 'clamp',
                        })
                      : 1
                  }
                />
              );
            })}
            <PlateTop geom={geom} />
          </g>
        </svg>
        <Grain />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
          {lat && latPts.length >= 2 ? (
            <g>
              <clipPath id={clipId}>
                <rect x={0} y={0} width={W * latDraw} height={H} />
              </clipPath>
              <g clipPath={`url(#${clipId})`}>
                <polyline points={poly(latPts)} fill="none" stroke={COLORS.black} strokeWidth={10} opacity={0.85} />
                <polyline points={poly(latPts)} fill="none" stroke={COLORS.yellow} strokeWidth={6} />
              </g>
            </g>
          ) : null}
          {routeEl}
          {pins.map(({p, x, y, cx, cy, vis, chip}) =>
            vis > 0 && chip.text !== '' && p.dot && Math.hypot(cx - x, cy - y) > chip.h / 2 + DOT_R + 12 ? (
              <line key={'l' + p.key} x1={x} y1={y} x2={cx} y2={cy} stroke={COLORS.black} strokeWidth={2.5} opacity={vis} />
            ) : null,
          )}
          {pins.map(({p, x, y, pop, vis, delay}) => {
            if (!p.dot || vis <= 0) return null;
            const ping = p.hot && p.own ? clamp01((frame - delay - 4) / 16) : 0;
            const drop = (1 - Math.min(1, pop)) * -46;
            return (
              <g key={'d' + p.key} opacity={vis} transform={`translate(${x.toFixed(2)} ${(y + drop).toFixed(2)})`}>
                {ping > 0 && ping < 1 ? (
                  <circle r={DOT_R + ping * 46} fill="none" stroke={COLORS.black} strokeWidth={3} opacity={1 - ping} />
                ) : null}
                <g transform={`scale(${Math.max(0.01, pop).toFixed(4)})`}>
                  <circle r={DOT_R} fill={COLORS.black} />
                  <circle r={DOT_R - 2} fill={COLORS.white} />
                  <circle r={DOT_R - 7} fill={p.hot ? COLORS.yellow : COLORS.black} stroke={COLORS.black} strokeWidth={p.hot ? 2.5 : 0} />
                </g>
              </g>
            );
          })}
        </svg>
        {pins.map(({p, cx, cy, vis, pop, chip}) =>
          vis > 0 && (chip.text !== '' || chip.tag) ? (
            <div
              key={'c' + p.key}
              style={{
                position: 'absolute',
                left: cx - chip.w / 2,
                top: cy - chip.h / 2,
                width: chip.w,
                opacity: vis,
                scale: String(0.7 + 0.3 * Math.min(1.08, pop)),
                fontFamily: FONT_MONO,
                fontWeight: 700,
                textAlign: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              {chip.text !== '' ? (
                <div
                  style={{
                    height: CHIP_H,
                    lineHeight: `${CHIP_H - 6}px`,
                    boxSizing: 'border-box',
                    border: `3px solid ${COLORS.black}`,
                    backgroundColor: p.hot ? COLORS.yellow : COLORS.white,
                    color: COLORS.black,
                    fontSize: CHIP_FS,
                    letterSpacing: TRACK,
                  }}
                >
                  {chip.text}
                </div>
              ) : null}
              {chip.tag ? (
                <div
                  style={{
                    height: TAG_H,
                    lineHeight: `${TAG_H}px`,
                    backgroundColor: COLORS.black,
                    color: COLORS.yellow,
                    fontSize: 22,
                    letterSpacing: 0.4,
                  }}
                >
                  {chip.tag}
                </div>
              ) : null}
            </div>
          ) : null,
        )}
        {lat && tagText && latLabelY !== null && latDraw > 0.9 ? (
          <div
            style={{
              position: 'absolute',
              left: latLabelX - latW / 2,
              top: latLabelY - CHIP_H / 2,
              width: latW,
              height: CHIP_H,
              lineHeight: `${CHIP_H - 6}px`,
              boxSizing: 'border-box',
              border: `3px solid ${COLORS.black}`,
              backgroundColor: COLORS.yellow,
              color: COLORS.black,
              fontFamily: FONT_MONO,
              fontWeight: 700,
              fontSize: CHIP_FS,
              letterSpacing: TRACK,
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {tagText}
          </div>
        ) : null}
      </AbsoluteFill>
      {scene.counter && typeof scene.counter === 'object' ? <Counter spec={scene.counter} duration={dur} /> : null}
      {typeof scene.stamp === 'string' && scene.stamp.trim() !== '' ? <Stamp text={scene.stamp} duration={dur} /> : null}
      <Headline text={scene.onscreen} />
    </AbsoluteFill>
  );
};
