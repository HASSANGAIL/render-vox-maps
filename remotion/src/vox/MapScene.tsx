import {measureText} from '@remotion/layout-utils';
import React, {useMemo} from 'react';
import {AbsoluteFill, Img, interpolate, spring, staticFile} from 'remotion';
import type {Cam} from './camera.ts';
import {cameraAt, toScreen} from './camera.ts';
import {calloutArrow} from './arrow.ts';
import {useTempoFrame, useTempoFrames} from './tempo.ts';
import {Counter} from './Counter.tsx';
import {Area, SectionCard, Wall} from './Illustrations.tsx';
import {PictureCard, cardBox} from './Cards.tsx';
import type {PlateGeom} from './geo/build.ts';
import {silhouette} from './geo/build.ts';
import {Highlights, MapLines} from './MapLayers.tsx';
import {figParts} from './headline.ts';
import type {Offset, Rect} from './labels.ts';
import {DOT_R, clampChip, degTag, layoutLabels, monoChipWidth} from './labels.ts';
import {BASE_FPS, clamp01, easeInOut, lerp} from './math.ts';
import {Compass, FigCard, Island, MarkerNote} from './paper.tsx';
import type {MapPlan, PinView} from './plan.ts';
import {Stamp, stampShake} from './Stamp.tsx';
import {ANCHOR, COMPASS, COUNTER_CY, FIG, FONT_MONO, FONT_SERIF, FONT_TYPE, H, LABEL_ZONE, PAPER, SAFE, W} from './theme.ts';
import type {PlateImage} from './types.ts';

const TAG_FS = 22;
const INK = PAPER.ink;

/* ---------- label layout (once per scene, at the start and end camera) ---------- */

type ChipKind = 'tag' | 'type' | 'label';
type ChipBox = {w: number; h: number; text: string; tag: string | null; kind: ChipKind};

/** How a pin is labelled: a yellow mono tag (plain pins, the key island), typewriter caps next to an
 *  X (key places), or engraved Caslon caps with no box (named areas without a dot, small islands). */
const chipKind = (p: PinView): ChipKind => (p.shape === 'island' ? (p.hot ? 'tag' : 'label') : !p.dot ? 'label' : p.hot ? 'type' : 'tag');

const chipFor = (pin: PinView, tag: string | null): ChipBox => {
  const kind = chipKind(pin);
  const base = pin.name.toUpperCase();
  const text = kind === 'tag' && pin.shape === 'island' && base ? base + '  ' + degTag(pin.lat) : base;
  if (text === '') return {w: 0, h: 0, text, tag, kind};
  let w: number;
  let h: number;
  if (kind === 'tag') {
    w = monoChipWidth(text, TAG_FS, 8, 0.3);
    h = 34;
  } else if (kind === 'type') {
    w = Math.ceil(measureText({text, fontFamily: FONT_TYPE, fontSize: 32, fontWeight: '400'}).width) + 16;
    h = 42;
  } else {
    w = Math.ceil(measureText({text, fontFamily: FONT_SERIF, fontSize: 28, fontWeight: '400', letterSpacing: '6px'}).width) + 12;
    h = 36;
  }
  if (tag) {
    w = Math.max(w, monoChipWidth(tag, TAG_FS, 8, 0.3));
    h += 36;
  }
  return {w, h, text, tag, kind};
};

/** Layout 'cards': the stamp sits under the map's subject, not on it. */
const STAMP_CY = 1165;
/** Where labels may sit: above the picture card when there is one. */
const zoneOf = (plan: MapPlan) => (plan.cards ? {...LABEL_ZONE, y0: 430, y1: plan.scene.card ? cardBox(plan.scene.card).y - 14 : 1290} : LABEL_ZONE);

const useLabelLayout = (plan: MapPlan, tagFor: number, tag: string | null, latLabelRect: Rect | null) =>
  useMemo(() => {
    const dur = plan.span.duration;
    const zone = zoneOf(plan);
    const chips = plan.pins.map((p, i) => chipFor(p, i === tagFor ? tag : null));
    const obstacles: Rect[] = [];
    if (plan.scene.counter) obstacles.push({x0: 120, y0: COUNTER_CY - 90, x1: 960, y1: COUNTER_CY + 90});
    obstacles.push({x0: COMPASS.x - 70, y0: COMPASS.y - 70, x1: COMPASS.x + 70, y1: COMPASS.y + 70});
    obstacles.push({x0: FIG.x, y0: FIG.y, x1: FIG.x + FIG.w, y1: FIG.y + (plan.cards ? 270 : 200)});
    if (plan.cards && plan.scene.stamp) obstacles.push({x0: 120, y0: STAMP_CY - 130, x1: 960, y1: STAMP_CY + 130});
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
          return {x, y, w: chips[i].w, h: chips[i].h, dot: p.dot || p.shape === 'island'};
        }),
        zone,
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

const Tag: React.FC<{text: string; style?: React.CSSProperties}> = ({text, style}) => (
  <div
    style={{
      display: 'inline-block',
      background: PAPER.tag,
      color: INK,
      fontFamily: FONT_MONO,
      fontWeight: 700,
      fontSize: TAG_FS,
      letterSpacing: 0.3,
      lineHeight: '34px',
      padding: '0 8px',
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {text}
  </div>
);

export const MapSceneView: React.FC<{plan: MapPlan; geom: PlateGeom; image?: PlateImage | null; narration?: string; ends?: boolean}> = ({
  plan,
  geom,
  image,
  narration = '',
  ends = false,
}) => {
  const frame = useTempoFrame();
  const fps = BASE_FPS;
  const dur = useTempoFrames(plan.span.duration);
  const scene = plan.scene;
  const cam: Cam = cameraAt(plan.cam, frame, dur);
  const tz = easeInOut(frame / Math.max(1, dur - 1));
  const cards = plan.cards;
  const stampAt = cards ? plan.cue(scene.stampOn, plan.dflt.stamp) : undefined;
  // the end card rises on the same screen: what stood in its place steps aside first
  const leave = ends && cards ? 1 - clamp01((frame - dur + 1) / 5) : 1;
  const zone = zoneOf(plan);
  const [shx, shy] = scene.stamp ? stampShake(frame, dur, stampAt) : [0, 0];
  const fig = useMemo(() => {
    if (!cards) return figParts(scene.onscreen, narration);
    return {title: scene.title ?? figParts(scene.onscreen, narration).title, note: scene.note ?? null};
  }, [cards, scene.title, scene.note, scene.onscreen, narration]);

  // secondary tag: at the end of the latitude line if there is one, else under the first pin's name
  const tagText = typeof scene.label === 'string' && scene.label.trim() !== '' ? scene.label.trim() : null;
  const firstOwn = plan.pins.findIndex((p) => p.own);
  const tagFor = tagText && !plan.latline ? (firstOwn >= 0 ? firstOwn : plan.pins.length ? 0 : -1) : -1;

  // latitude line in screen space
  const lat = plan.latline;
  const latPts = lat ? lat.pts.map((p) => toScreen(cam, p)) : [];
  const latW = tagText ? monoChipWidth(tagText, TAG_FS, 8, 0.3) : 0;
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
    return {x0: latLabelX - latW / 2, y0: y - 17, x1: latLabelX + latW / 2, y1: y + 17};
  }, [lat, tagText, plan.cam, dur, latLabelX, latW]);
  const latDraw = lat ? (lat.fresh ? clamp01((frame - 5) / Math.max(1, Math.min(22, dur - 6))) : 1) : 0;

  const {chips, start, end} = useLabelLayout(plan, tagFor, tagText, latLabelRect);

  // pins: screen position, entrance, label box
  const ownCount = plan.pins.filter((p) => p.own).length;
  const stagger = ownCount > 1 ? Math.min(5, Math.max(1, Math.floor((dur * 0.35) / ownCount))) : 0;
  const pins = plan.pins.map((p, i) => {
    const [x, y] = toScreen(cam, p.px);
    let delay = Math.min(3 + p.order * stagger, Math.max(0, dur - 3));
    if (cards && p.at0 !== undefined) delay = p.at0;
    // the key island lands once the camera has pushed in most of the way
    if (!cards && p.own && p.hot && p.shape === 'island') delay = Math.max(delay, Math.min(Math.round(dur * 0.35), Math.max(0, dur - 12)));
    const pop = p.own
      ? spring({frame: frame - delay, fps, config: {damping: 11, stiffness: 190, mass: 0.7}, durationInFrames: 14})
      : 1;
    const shown = p.own ? clamp01((frame - delay) / 3) : 1;
    const off = {dx: lerp(start[i].dx, end[i].dx, tz), dy: lerp(start[i].dy, end[i].dy, tz)};
    const [cx, cy] = clampChip(x + off.dx, y + off.dy, chips[i].w, chips[i].h, zone);
    const under = cards && scene.card ? clamp01((cardBox(scene.card).y - 4 - y) / 16) : 1;
    const vis = onScreen(x, y) * shown * under;
    const labelIn = p.shape === 'island' && p.hot && p.own ? clamp01((frame - delay - 6) / 4) : 1;
    return {p, x, y, pop, vis, cx, cy, chip: chips[i], delay, labelIn};
  });

  // route: dashed ink line with an ink head
  let routeEl: React.ReactNode = null;
  let routeTip: [number, number] | null = null;
  let routeDone = -1;
  if (plan.route) {
    const r0 = Math.min(3 + ownCount * stagger + 6, Math.max(0, dur - 4));
    const r1 = Math.max(r0 + 2, Math.min(r0 + 40, Math.round(dur * 0.75)));
    routeDone = r1;
    const prog = easeInOut(interpolate(frame, [r0, r1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
    let pts = plan.route.map((p) => toScreen(cam, p));
    let endGap = 14;
    const callout = pts.length === 1;
    if (callout) {
      pts = calloutArrow(pts[0]);
      endGap = 22;
    }
    const trimmed = shorten(pts, pts.length === 2 && plan.route.length === 1 ? 0 : 14, endGap + 14);
    if (trimmed.length >= 2) routeTip = trimmed[trimmed.length - 1];
    if (prog > 0.01 && trimmed.length >= 2) {
      const part = partialLine(trimmed, prog);
      const tip = part.pts[part.pts.length - 1];
      const headTip: [number, number] = [tip[0] + Math.cos(part.angle) * 14, tip[1] + Math.sin(part.angle) * 14];
      routeEl = (
        <g>
          <polyline points={poly(part.pts)} fill="none" stroke={INK} strokeWidth={6} strokeDasharray="13 10" strokeLinejoin="round" />
          <polygon points={arrowHead(headTip, part.angle, 30)} fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        </g>
      );
    }
  }

  // the handwritten note (text after "·") sits by the route tip, else by the first pin
  let note: React.ReactNode = null;
  if (fig.note) {
    const at = scene.noteAt ? toScreen(cam, geom.project(scene.noteAt) ?? [0, 0]) : null;
    const anchor = at ? ([at[0] - 30, at[1] - 50] as [number, number]) : routeTip ?? (pins[0] ? ([pins[0].x, pins[0].y] as [number, number]) : null);
    if (anchor) {
      const from = cards && scene.noteOn !== undefined ? plan.cue(scene.noteOn, 8) : routeDone >= 0 ? routeDone + 2 : 8;
      note = <MarkerNote text={fig.note} x={anchor[0] + 30} y={Math.min(SAFE.y1 - 60, anchor[1] + 50)} draw={(frame - from) / 10} />;
    }
  }

  // walls (dikes) draw on after the pins; areas fade in; both in plate px through the camera
  const toScr = (ll: unknown): [number, number] | null => {
    const q = geom.project(ll);
    return q ? toScreen(cam, q) : null;
  };
  const w0 = Math.min(8, Math.max(0, dur - 4));
  const wallT = easeInOut(interpolate(frame, [w0, Math.max(w0 + 2, Math.min(w0 + 30, dur - 2))], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
  const wallEls = (scene.walls ?? []).map((wl, i) => {
    const pts = (wl?.line ?? []).map(toScr).filter((p): p is [number, number] => p !== null);
    return pts.length >= 2 ? <Wall key={'w' + i} pts={pts} t={wl?.drawn ? 1 : wallT} /> : null;
  });
  const areaA = clamp01((frame - 3) / 10);
  const areaEls = (scene.areas ?? []).map((ar, i) => {
    const pts = (ar?.poly ?? []).map(toScr).filter((p): p is [number, number] => p !== null);
    const a = cards && ar?.on !== undefined ? clamp01((frame - plan.cue(ar.on, 3)) / 10) : areaA;
    return <Area key={'a' + i} pts={pts} fill={ar?.fill === 'yellow' ? 'yellow' : 'red'} a={a} id={plan.span.index + '-' + i} />;
  });
  // areas only ever cover land: clipped to the plate's land through the camera
  const landClip = 'land-' + plan.span.index;
  const camT = `translate(${(ANCHOR.x - cam.z * cam.fx).toFixed(2)} ${(ANCHOR.y - cam.z * cam.fy).toFixed(2)}) scale(${cam.z.toFixed(5)})`;

  const clipId = 'lat-' + plan.span.index;
  const islandSize = (hot: boolean) => (hot ? Math.max(44, 44 * Math.sqrt(cam.z)) : Math.max(28, 26 * Math.sqrt(cam.z)));
  return (
    <AbsoluteFill style={{backgroundColor: PAPER.paper}}>
      <AbsoluteFill style={{translate: `${shx * 0.6}px ${shy * 0.6}px`}}>
        <AbsoluteFill style={{overflow: 'hidden'}}>
          {image ? (
            <Img
              src={staticFile(image.href)}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: image.w,
                height: image.h,
                transformOrigin: '0 0',
                transform: `translate(${(ANCHOR.x - cam.z * cam.fx + cam.z * image.x).toFixed(2)}px, ${(ANCHOR.y - cam.z * cam.fy + cam.z * image.y).toFixed(2)}px) scale(${cam.z.toFixed(5)})`,
              }}
            />
          ) : (
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
              <g transform={`translate(${(ANCHOR.x - cam.z * cam.fx).toFixed(2)} ${(ANCHOR.y - cam.z * cam.fy).toFixed(2)}) scale(${cam.z.toFixed(5)})`}>
                <path d={geom.land} fill={PAPER.card} stroke={INK} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
          )}
          {cards ? <Highlights plan={plan} geom={geom} cam={cam} frame={frame} /> : null}
          {/* the paper darkens a little towards the edges, as in the approved stills */}
          <AbsoluteFill style={{background: 'radial-gradient(ellipse 72% 66% at 50% 50%, rgba(0,0,0,0) 55%, rgba(60,45,20,0.16) 100%)'}} />
        </AbsoluteFill>
        <Compass x={COMPASS.x} y={COMPASS.y} />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', left: 0, top: 0}}>
          {lat && latPts.length >= 2 ? (
            <g>
              <clipPath id={clipId}>
                <rect x={0} y={0} width={W * latDraw} height={H} />
              </clipPath>
              <g clipPath={`url(#${clipId})`}>
                <polyline points={poly(latPts)} fill="none" stroke={INK} strokeWidth={3.5} strokeDasharray="18 11" opacity={0.9} />
              </g>
            </g>
          ) : null}
          {areaEls.length ? (
            <g>
              <clipPath id={landClip}>
                <path d={geom.land} transform={camT} />
              </clipPath>
              <g clipPath={`url(#${landClip})`}>{areaEls}</g>
            </g>
          ) : null}
          {cards ? <MapLines plan={plan} cam={cam} frame={frame} /> : null}
          {wallEls}
          {routeEl}
          {pins.map(({p, x, y, cx, cy, vis, chip, labelIn}) =>
            vis > 0 && chip.text !== '' && (p.dot || p.shape) && Math.hypot(cx - x, cy - y) > chip.h / 2 + 34 ? (
              <line key={'l' + p.key} x1={x} y1={y} x2={cx} y2={cy} stroke={INK} strokeWidth={2} opacity={vis * labelIn * 0.8} />
            ) : null,
          )}
          {pins.map(({p, x, y, pop, vis, delay}) => {
            if (vis <= 0) return null;
            if (p.shape === 'island') {
              const ping = p.hot && p.own ? clamp01((frame - delay - 3) / 18) : 0;
              return (
                <g key={'d' + p.key} opacity={vis}>
                  {ping > 0 && ping < 1 ? (
                    <circle cx={x} cy={y} r={islandSize(true) * 0.6 + ping * 70} fill="none" stroke={INK} strokeWidth={3} opacity={1 - ping} />
                  ) : null}
                  <Island x={x} y={y} size={islandSize(p.hot)} hot={p.hot} seed={p.name} pop={pop} id={String(plan.span.index) + p.order + (p.hot ? 'h' : 'n')} />
                </g>
              );
            }
            if (!p.dot) return null;
            const drop = (1 - Math.min(1, pop)) * -30;
            if (p.hot) {
              const ping = p.own ? clamp01((frame - delay - 4) / 16) : 0;
              const s = 13;
              return (
                <g key={'d' + p.key} opacity={vis} transform={`translate(${x.toFixed(2)} ${(y + drop).toFixed(2)})`}>
                  {ping > 0 && ping < 1 ? <circle r={18 + ping * 46} fill="none" stroke={INK} strokeWidth={3} opacity={1 - ping} /> : null}
                  <g transform={`scale(${Math.max(0.01, pop).toFixed(4)})`} stroke={INK} strokeWidth={5} strokeLinecap="round">
                    <line x1={-s} y1={-s} x2={s} y2={s} />
                    <line x1={-s} y1={s} x2={s} y2={-s} />
                  </g>
                </g>
              );
            }
            return (
              <g key={'d' + p.key} opacity={vis} transform={`translate(${x.toFixed(2)} ${(y + drop).toFixed(2)}) scale(${Math.max(0.01, pop).toFixed(4)})`}>
                <circle r={7} fill={INK} />
              </g>
            );
          })}
        </svg>
        {pins.map(({p, cx, cy, vis, pop, chip, labelIn}) => {
          if (vis <= 0 || (chip.text === '' && !chip.tag)) return null;
          const a = vis * labelIn;
          if (a <= 0) return null;
          const body =
            chip.text === '' ? null : chip.kind === 'tag' ? (
              <Tag text={chip.text} />
            ) : chip.kind === 'type' ? (
              <div style={{display: 'inline-block', fontFamily: FONT_TYPE, fontSize: 32, color: INK, lineHeight: '42px', padding: '0 8px', background: 'rgba(233,230,222,0.82)'}}>{chip.text}</div>
            ) : (
              <div style={{fontFamily: FONT_SERIF, fontSize: 28, letterSpacing: 6, color: INK, lineHeight: '36px', textShadow: `0 0 6px ${PAPER.paper}, 0 0 3px ${PAPER.paper}`, ...(cards ? {letterSpacing: 4, background: 'rgba(244,241,233,0.86)', borderRadius: 3} : {})}}>{chip.text}</div>
            );
          return (
            <div
              key={'c' + p.key}
              style={{
                position: 'absolute',
                left: cx - chip.w / 2,
                top: cy - chip.h / 2,
                width: chip.w,
                opacity: a,
                scale: String(0.85 + 0.15 * Math.min(1.05, pop)),
                textAlign: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              {body}
              {chip.tag ? <Tag text={chip.tag} style={{display: 'block', background: INK, color: PAPER.tag}} /> : null}
            </div>
          );
        })}
        {lat && tagText && latLabelY !== null && latDraw > 0.9 ? (
          <div style={{position: 'absolute', left: latLabelX - latW / 2, top: latLabelY - 17, width: latW, textAlign: 'center'}}>
            <Tag text={tagText} />
          </div>
        ) : null}
        {note}
      </AbsoluteFill>
      {scene.section && typeof scene.section === 'object' ? <SectionCard frame={frame} depth={scene.section.depth} breach={scene.section.breach === true} /> : null}
      {scene.counter && typeof scene.counter === 'object' ? <div style={{position: 'absolute', inset: 0, opacity: leave}}><Counter spec={scene.counter} duration={dur} at={cards ? plan.cue(scene.counter.on, 0) : 0} /></div> : null}
      {cards && scene.card ? <PictureCard card={scene.card} frame={frame} start={plan.cue(scene.card.on, 2)} seed={'card' + plan.span.index} cue={plan.cue} silhouette={silhouette} fade={leave} /> : null}
      {typeof scene.stamp === 'string' && scene.stamp.trim() !== '' ? <div style={{position: 'absolute', inset: 0, opacity: leave}}><Stamp text={scene.stamp} duration={dur} at={stampAt} cy={cards ? STAMP_CY : undefined} /></div> : null}
      <FigCard title={fig.title} fig={plan.span.index + 1} frame={frame} />
    </AbsoluteFill>
  );
};
