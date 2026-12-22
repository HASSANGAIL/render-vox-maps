// A motion scene: one or more shots that act the sentence out, full frame. No FIG card and no plate standing behind the
// words: the event is the picture. Shots start on spoken words; see docs/MOTION.md for the data and the rules.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Counter} from '../Counter.tsx';
import type {PlateGeom} from '../geo/build.ts';
import type {MotionPlan} from '../plan.ts';
import {useTempoFrame, useTempoFrames} from '../tempo.ts';
import {NIGHT} from './kit.tsx';
import {PAPER} from '../theme.ts';
import type {PlateImage} from '../types.ts';
import {Boats} from './Boats.tsx';
import {Flood} from './Flood.tsx';
import {Lights} from './Lights.tsx';
import {Storm} from './Storm.tsx';

const Full: React.FC<{children: React.ReactNode}> = ({children}) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', left: 0, top: 0}}>{children}</svg>
);

export const MotionSceneView: React.FC<{plan: MotionPlan; getGeom: (plate: string) => PlateGeom; images?: Record<string, PlateImage>}> = ({plan, getGeom, images}) => {
  const frame = useTempoFrame();
  const dur = useTempoFrames(plan.span.duration);
  const i = plan.shots.reduce((k, s, n) => (frame >= s.at ? n : k), 0);
  const {shot, at, cues} = plan.shots[i];
  const len = (plan.shots[i + 1]?.at ?? dur) - at;
  const f = frame - at;
  const c = plan.scene.counter;
  const dark = shot.kind === 'storm' || shot.kind === 'lights';
  return (
    <AbsoluteFill style={{backgroundColor: dark ? NIGHT.sky : PAPER.paper}}>
      {shot.kind === 'storm' ? <Full><Storm f={f} len={len} breakAt={cues.breakOn - at} date={shot.date} dateAt={cues.dateOn - at} /></Full> : null}
      {shot.kind === 'flood' ? <Flood f={f} len={len} shot={shot} geom={getGeom(shot.plate)} image={images?.[shot.plate] ?? null} /> : null}
      {shot.kind === 'lights' ? <Full><Lights f={f} len={len} total={shot.total} countAt={cues.countOn - at} countEnd={cues.countEnd - at} unit={shot.unit} source={shot.source} /></Full> : null}
      {shot.kind === 'boats' ? <Full><Boats f={f} len={len} /></Full> : null}
      {c && frame >= plan.counterAt ? <Counter spec={c} duration={dur} at={plan.counterAt} cy={c.y} run={c.run} leaveAt={shot.kind === 'flood' && shot.dusk !== false ? at + len - 15 : undefined} /> : null}
    </AbsoluteFill>
  );
};
