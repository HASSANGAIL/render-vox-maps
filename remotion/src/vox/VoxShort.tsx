import React, {useMemo} from 'react';
import type {CalculateMetadataFunction} from 'remotion';
import {AbsoluteFill, Html5Audio, Sequence, staticFile, useVideoConfig} from 'remotion';
import {Captions} from './Captions.tsx';
import {EndCard} from './EndCard.tsx';
import {useVoxFonts} from './fonts.ts';
import {MapSceneView} from './MapScene.tsx';
import {MotionSceneView} from './motion/MotionScene.tsx';
import {buildModel} from './model.ts';
import {mainCue} from './plan.ts';
import {PAPER, resolveSfx} from './theme.ts';
import {totalFrames} from './timeline.ts';
import type {VoxShortProps} from './types.ts';

const GENERIC_PLATES = new Set(['world', 'globe', 'plains', 'triangle', 'arctic', 'antarctica']);

export const VoxShort: React.FC<VoxShortProps> = ({video, timing, voiceFile, plateImages}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const fontsReady = useVoxFonts();
  const model = useMemo(() => buildModel(video, timing, fps), [video, timing, fps]);
  // Narration plus every pin's name, written as sentences: names the script spells (Wales, Long Island) keep their capitals on the FIG card.
  const narration = useMemo(() => {
    const lines = video?.lines ?? [];
    const text = lines.map((l) => (typeof l?.text === 'string' ? l.text : '')).join(' ');
    const names = lines.flatMap((l) => ((l?.scene as any)?.pins ?? []).map((p: any) => (typeof p?.name === 'string' ? p.name : ''))).filter(Boolean);
    // Single-word plate names are places too ("wales" -> Wales), except the generic ones.
    for (const l of lines) {
      const pl = (l?.scene as any)?.plate;
      if (typeof pl === 'string' && /^[a-z]{4,}$/.test(pl) && !GENERIC_PLATES.has(pl)) names.push(pl.charAt(0).toUpperCase() + pl.slice(1));
    }
    return names.length ? text + ' On ' + names.join(', on ') + '.' : text;
  }, [video]);
  if (!fontsReady) return <AbsoluteFill style={{backgroundColor: PAPER.paper}} />;
  return (
    <AbsoluteFill style={{backgroundColor: PAPER.paper}}>
      {model.plans.map((plan, i) => {
        const next = model.plans[i + 1];
        // hard cuts everywhere; the last map shot keeps playing under the end card (same screen)
        const extra = plan.kind !== 'end' && next?.kind === 'end' ? next.span.duration : 0;
        const duration = Math.max(1, Math.min(plan.span.duration + extra, durationInFrames - plan.span.from));
        return (
          <Sequence key={plan.span.index} name={`${plan.span.index + 1} ${plan.kind}`} from={plan.span.from} durationInFrames={duration}>
            {plan.kind === 'map' ? (
              <MapSceneView plan={plan} geom={model.getGeom(plan.plate)} image={plateImages?.[plan.plate] ?? null} narration={narration} ends={extra > 0} />
            ) : plan.kind === 'motion' ? (
              <MotionSceneView plan={plan} getGeom={model.getGeom} images={plateImages} />
            ) : (
              <EndCard text={plan.scene.onscreen} />
            )}
          </Sequence>
        );
      })}
      {video?.captions === true ? <Captions pages={model.pages} /> : null}
      {voiceFile ? <Html5Audio name="Voice" src={staticFile(voiceFile)} volume={1} /> : null}
      {model.plans.flatMap((plan) =>
        plan.kind === 'motion'
          ? plan.sounds.map((s, i) => (
              <Sequence key={'snd' + plan.span.index + '-' + i} name={`sound ${s.file}`} from={plan.span.from + Math.round((s.at * fps) / 30)} layout="none">
                <Html5Audio src={staticFile(`sfx/${s.file}.wav`)} volume={(q) => s.volume * model.duck((plan.span.from + Math.round((s.at * fps) / 30) + q) / fps)} />
              </Sequence>
            ))
          : [],
      )}
      {model.plans.map((plan) => {
        if (plan.kind === 'motion') return null;
        const sfx = resolveSfx(plan.scene.sfx);
        if (!sfx) return null;
        return (
          <Sequence key={'sfx' + plan.span.index} name={`sfx ${sfx}`} from={plan.span.from + (plan.kind === 'map' ? Math.round((mainCue(plan) * fps) / 30) : 0)} layout="none">
            <Html5Audio src={staticFile(`sfx/${sfx}.wav`)} volume={(q) => 0.3 * model.duck((plan.span.from + (plan.kind === 'map' ? Math.round((mainCue(plan) * fps) / 30) : 0) + q) / fps)} />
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
