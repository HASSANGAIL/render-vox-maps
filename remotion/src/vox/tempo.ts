import {useCurrentFrame, useVideoConfig} from 'remotion';
import {BASE_FPS} from './math.ts';

/** Current frame in 30 fps beats (see BASE_FPS). */
export const useTempoFrame = (): number => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (frame * BASE_FPS) / fps;
};

/** A frame count at the video's fps, in 30 fps beats. */
export const useTempoFrames = (frames: number): number => {
  const {fps} = useVideoConfig();
  return (frames * BASE_FPS) / fps;
};
