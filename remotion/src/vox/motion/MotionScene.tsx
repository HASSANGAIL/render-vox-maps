// A motion scene: one or more shots that act the sentence out, full frame. No FIG card and no plate standing behind the
// words: the event is the picture. Shots start on spoken words; see docs/MOTION.md for the data and the rules.
import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {Counter} from '../Counter.tsx';
import type {PlateGeom} from '../geo/build.ts';
import type {MotionPlan} from '../plan.ts';
import {useTempoFrame, useTempoFrames} from '../tempo.ts';
import {NIGHT, mix, n1, out3, seg} from './kit.tsx';
import {DIVE_AFTER, DIVE_BEFORE, diveHole, diveAim, divePlace} from './dive.ts';
import {ANCHOR, PAPER} from '../theme.ts';
import type {PlateImage} from '../types.ts';
import {Bog, Swing} from './Bog.tsx';
import {Warp} from './Warp.tsx';
import {Drift} from './Drift.tsx';
import {Boats} from './Boats.tsx';
import {OneIn} from './Country.tsx';
import {Depth, Dike} from './Dike.tsx';
import {Flood} from './Flood.tsx';
import {Lights} from './Lights.tsx';
import {SetStage} from './Set.tsx';
import {Stage} from './Stage.tsx';
import {Storm} from './Storm.tsx';
import {TwoWaves} from './Waves.tsx';
import {Cities, Gates, Ride, Wonders} from './Works.tsx';

const Full: React.FC<{children: React.ReactNode; dive?: number}> = ({children, dive}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0}}>{dive === undefined ? children : <Window u={dive}>{children}</Window>}</svg>
);
/** The marker as a window: its ring opens on the place, which comes nearer as the hole grows. One log-speed for both, so it reads as one fall. */
const Window: React.FC<{u: number; children: React.ReactNode}> = ({u, children}) => {
  const [ax, ay] = diveAim(u), r = diveHole(u), s = divePlace(u), w = mix(6, 18, seg(r, 18, 260));
  return (
    <g>
      <defs><clipPath id="diveHole"><circle cx={ANCHOR.x} cy={ANCHOR.y} r={n1(r)} /></clipPath></defs>
      <g clipPath="url(#diveHole)"><g transform={`translate(${ANCHOR.x} ${ANCHOR.y}) scale(${s.toFixed(4)}) translate(${n1(-ANCHOR.x - ax)} ${n1(-ANCHOR.y - ay)})`}>{children}</g></g>
      <circle cx={ANCHOR.x} cy={ANCHOR.y} r={n1(r)} fill="none" stroke={PAPER.inkDeep} strokeWidth={n1(w)} />
      <circle cx={ANCHOR.x} cy={ANCHOR.y} r={n1(r)} fill="none" stroke={PAPER.tag} strokeWidth={n1(w * 0.4)} />
    </g>
  );
};

/** The shot opens like an eye: the paper round the hole is the paper of the map before it. */
const Iris: React.FC<{f: number}> = ({f}) => {
  if (f >= 11) return null;
  const r = 150 + 1250 * Math.pow(seg(f, 0, 10), 1.4) + 90 * out3(seg(f, 0, 3));
  const c = `M540 ${n1(900 - r)}a${n1(r)} ${n1(r)} 0 1 0 0.1 0Z`;
  return <Full><path d={`M-10 -10H1090V1930H-10Z${c}`} fillRule="evenodd" fill={PAPER.paper} /><path d={c} fill="none" stroke={PAPER.inkDeep} strokeWidth={16} /><path d={c} fill="none" stroke={PAPER.tag} strokeWidth={6} /></Full>;
};

/** Area of an SVG path of straight segments, px2 (holes are wound the other way and subtract themselves). */
export const pathArea = (d: string): number => {
  let sum = 0;
  for (const ring of d.split('M').slice(1)) {
    const v = ring.replace(/[LZ]/g, ' ').trim().split(/[\s,]+/).map(Number);
    for (let i = 0, n = v.length / 2; i < n; i++) { const j = (i + 1) % n; sum += v[2 * i] * v[2 * j + 1] - v[2 * j] * v[2 * i + 1]; }
  }
  return Math.abs(sum) / 2;
};

export const MotionSceneView: React.FC<{plan: MotionPlan; getGeom: (plate: string) => PlateGeom; images?: Record<string, PlateImage>}> = ({plan, getGeom, images}) => {
  const frame = useTempoFrame();
  const dur = useTempoFrames(plan.span.duration);
  const now = plan.shots.reduce((k, s, n) => (frame >= s.at ? n : k), 0);
  const c = plan.scene.counter;
  // a dive joins two shots: for its length both are drawn, the place inside the marker of the map
  const d = plan.shots.findIndex((s, n) => n > 0 && 'enter' in s.shot && s.shot.enter === 'dive' && frame >= s.at - DIVE_BEFORE && frame < s.at + DIVE_AFTER);
  const u = d < 0 ? undefined : (frame - plan.shots[d].at + DIVE_BEFORE) / (DIVE_BEFORE + DIVE_AFTER);
  return (
    <>
      {d < 0 ? <ShotView plan={plan} i={now} frame={frame} dur={dur} getGeom={getGeom} images={images} /> : <><ShotView plan={plan} i={d - 1} frame={frame} dur={dur} getGeom={getGeom} images={images} out={u} /><ShotView plan={plan} i={d} frame={frame} dur={dur} getGeom={getGeom} images={images} into={u} /></>}
      {c && frame >= plan.counterAt ? <Counter spec={c} duration={dur} at={plan.counterAt} cy={c.y} run={c.run} light={(({kind, place, night}: {kind: string; place?: string; night?: boolean}) => kind === 'set' && (place === 'space' || night === true))(plan.shots[now].shot as never)} leaveAt={plan.shots[now].shot.kind === 'flood' && (plan.shots[now].shot as {dusk?: boolean}).dusk !== false ? (plan.shots[now + 1]?.at ?? dur) - 15 : undefined} /> : null}
    </>
  );
};
const ShotView: React.FC<{plan: MotionPlan; i: number; frame: number; dur: number; getGeom: (plate: string) => PlateGeom; images?: Record<string, PlateImage>; out?: number; into?: number}> = ({plan, i, frame, dur, getGeom, images, out, into}) => {
  const {shot, at, cues, acts, cams, rel} = plan.shots[i];
  const len = (plan.shots[i + 1]?.at ?? dur) - at;
  const f = frame - at;
  const q = (k: string, d: number): number => (cues[k] === undefined ? d : (cues[k] as number) - at);
  const dark = shot.kind === 'storm' || shot.kind === 'lights' || shot.kind === 'waves' || (shot.kind === 'dike' && shot.night) || ((shot.kind === 'stage' || shot.kind === 'set') && shot.night);
  const own = (list: {on: number; end?: number; off?: number}[]) => list.map((b) => ({on: b.on - at, end: b.end === undefined ? undefined : b.end - at, off: b.off === undefined ? undefined : b.off - at}));
  const landPx = useMemo(() => (shot.kind === 'oneIn' ? pathArea(getGeom(shot.plate).regionPath(shot.region)) : 0), [shot, getGeom]);
  return (
    <AbsoluteFill style={into === undefined ? {backgroundColor: dark ? NIGHT.sky : PAPER.paper} : {}}>
      {shot.kind === 'storm' ? <Full><Storm f={f} len={len} breakAt={q('breakOn', 40)} date={shot.date} dateAt={q('dateOn', 6)} /></Full> : null}
      {shot.kind === 'flood' ? <Flood f={f} len={len} shot={shot} geom={getGeom(shot.plate)} image={images?.[shot.plate] ?? null} /> : null}
      {shot.kind === 'lights' ? <Full><Lights f={f} len={len} total={shot.total} countAt={q('countOn', 40)} countEnd={q('countEnd', len * 0.85)} unit={shot.unit} source={shot.source} /></Full> : null}
      {shot.kind === 'boats' ? <Full><Boats f={f} len={len} /></Full> : null}
      {shot.kind === 'dike' ? <Full><Dike f={f} len={len} night={shot.night} levelAt={cues.levelOn === undefined ? undefined : q('levelOn', 0)} hitAt={cues.hitOn === undefined ? undefined : q('hitOn', 0)} crackAt={cues.crackOn === undefined ? undefined : q('crackOn', 0)} label={shot.label} /></Full> : null}
      {shot.kind === 'depth' ? <Full dive={into}><Depth f={f} len={len} metres={shot.metres} exact={shot.exact} from={q('from', 12)} to={q('to', len * 0.6)} /></Full> : null}
      {shot.kind === 'waves' ? <Full><TwoWaves f={f} len={len} years={shot.years} at={[q('on1', 20), q('on2', 50)]} riseAt={q('riseOn', len * 0.6)} walls={[q('wall1', len * 0.7), q('wall2', len * 0.8)]} /></Full> : null}
      {shot.kind === 'ride' ? <Full><Ride f={f} len={len} to={shot.to} unit={shot.unit} from={q('from', len * 0.5)} end={q('end', len * 0.75)} stone={shot.stone} stoneAt={q('stoneOn', len * 0.3)} /></Full> : null}
      {shot.kind === 'gates' ? <Full><Gates f={f} len={len} y0={shot.y0} y1={shot.y1} firstAt={q('firstOn', 8)} runAt={q('from', len * 0.4)} endAt={q('end', len * 0.8)} /></Full> : null}
      {shot.kind === 'wonders' ? <Full><Wonders f={f} len={len} names={shot.names} tagAt={q('tagOn', len * 0.2)} nameAt={q('nameOn', len * 0.3)} backAt={q('backOn', len * 0.45)} litAt={q('litOn', len * 0.6)} /></Full> : null}
      {shot.kind === 'cities' ? <Full><Cities f={f} len={len} livesAt={q('livesOn', len * 0.3)} damageAt={q('damageOn', len * 0.45)} growAt={q('growOn', len * 0.75)} /></Full> : null}
      {shot.kind === 'oneIn' ? <Full><OneIn f={f} len={len} shot={shot} geom={getGeom(shot.plate)} landPx={landPx} backAt={q('backOn', len * 0.5)} oneAt={q('oneOn', len * 0.7)} endAt={q('endOn', len * 0.9)} /></Full> : null}
      {shot.kind === 'stage' ? <Stage f={f} len={len} shot={shot} acts={own(acts)} cams={own(cams)} geom={getGeom(shot.plate)} image={images?.[shot.plate] ?? null} uid={`st${plan.span.index}${i}`} dive={out} /> : null}
      {shot.kind === 'warp' ? <Full><Warp f={f} len={len} shot={shot} cue={rel} uid={`wp${plan.span.index}${i}`} /></Full> : null}
      {shot.kind === 'drift' ? <Full><Drift f={f} len={len} shot={shot} cue={rel} uid={`dr${plan.span.index}${i}`} /></Full> : null}
      {shot.kind === 'bog' ? <Full dive={into}><Bog f={f} len={len} shot={shot} cue={rel} /></Full> : null}
      {shot.kind === 'swing' ? <Full><Swing f={f} len={len} shot={shot} cue={rel} /></Full> : null}
      {shot.kind === 'set' ? <SetStage f={f} len={len} shot={shot} cue={rel} uid={`se${plan.span.index}${i}`} /> : null}
      {'enter' in shot && shot.enter === 'iris' ? <Iris f={f} /> : null}
    </AbsoluteFill>
  );
};
