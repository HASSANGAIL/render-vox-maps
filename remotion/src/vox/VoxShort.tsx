import React, {useMemo} from 'react';
import type {CalculateMetadataFunction} from 'remotion';
import {AbsoluteFill, Html5Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {Captions} from './Captions.tsx';
import {EndCard, WHIP_FRAMES} from './EndCard.tsx';
import {useVoxFonts} from './fonts.ts';
import {MapSceneView} from './MapScene.tsx';
import {buildModel} from './model.ts';
import {PAPER, resolveSfx} from './theme.ts';
import {totalFrames} from './timeline.ts';
import type {VoxShortProps} from './types.ts';

export const VoxShort: React.FC<VoxShortProps> = ({video, timing, voiceFile, plateImages}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const fontsReady = useVoxFonts();
  const model = useMemo(() => buildModel(video, timing, fps), [video, timing, fps]);
  const narration = useMemo(() => (video?.lines ?? []).map((l) => (typeof l?.text === 'string' ? l.text : '')).join(' '), [video]);
  if (!fontsReady) return <AbsoluteFill style={{backgroundColor: PAPER.paper}} />;
  return (
    <AbsoluteFill style={{backgroundColor: PAPER.paper}}>
      {model.plans.map((plan, i) => {
        const next = model.plans[i + 1];
        // hard cuts everywhere; the one whip is the end card sliding over the last map frame
        const extra = plan.kind === 'map' && next?.kind === 'end' ? Math.min(Math.round((WHIP_FRAMES * fps) / 30), next.span.duration) : 0;
        const duration = Math.max(1, Math.min(plan.span.duration + extra, durationInFrames - plan.span.from));
        return (
          <Sequence key={plan.span.index} name={`${plan.span.index + 1} ${plan.kind}`} from={plan.span.from} durationInFrames={duration}>
            {plan.kind === 'map' ? (
              <MapSceneView plan={plan} geom={model.getGeom(plan.plate)} image={plateImages?.[plan.plate] ?? null} narration={narration} />
            ) : (
              <EndCard text={plan.scene.onscreen} />
            )}
          </Sequence>
        );
      })}
      {video?.captions === true ? <Captions pages={model.pages} /> : null}
      {voiceFile ? <Html5Audio name="Voice" src={staticFile(voiceFile)} volume={1} /> : null}
      {model.plans.map((plan) => {
        const sfx = resolveSfx(plan.scene.sfx);
        if (!sfx) return null;
        return (
          <Sequence key={'sfx' + plan.span.index} name={`sfx ${sfx}`} from={plan.span.from} layout="none">
            <Html5Audio src={staticFile(`sfx/${sfx}.wav`)} volume={0.3} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const calculateVoxMetadata: CalculateMetadataFunction<VoxShortProps> = ({props}) => {
  const fps = typeof props.video?.fps === 'number' && props.video.fps > 0 ? props.video.fps : 30;
  return {
    fps,
    width: 1080,
    height: 1920,
    durationInFrames: totalFrames(props.timing, fps),
    defaultOutName: props.video?.id ? `vox-${props.video.id}` : 'vox-short',
  };
};
