import type {Scene, TimingData, VideoData} from './types.ts';

export type SceneSpan = {
  index: number;
  from: number;
  duration: number;
  scene: Scene;
};

export const totalFrames = (timing: TimingData | undefined, fps: number): number => {
  const d = timing && Number.isFinite(timing.duration) ? timing.duration : 0;
  return Math.max(1, Math.ceil(d * fps));
};

/**
 * Scene i is on screen from lines[i].start to lines[i+1].start; the last one
 * runs to the end. Lines without timing share what is left equally, scenes
 * that end up with no frames are dropped, and nothing ever overlaps.
 */
export const buildTimeline = (video: VideoData, timing: TimingData, fps: number): SceneSpan[] => {
  const total = totalFrames(timing, fps);
  const lines = Array.isArray(video?.lines) ? video.lines : [];
  const n = lines.length;
  if (n === 0) return [];
  const tl = Array.isArray(timing?.lines) ? timing.lines : [];
  const starts: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = tl[i]?.start;
    starts.push(typeof t === 'number' && Number.isFinite(t) ? Math.round(t * fps) : NaN);
  }
  starts[0] = 0;
  // Fill gaps (missing timing) by spreading evenly up to the next known start.
  for (let i = 1; i < n; i++) {
    if (!Number.isNaN(starts[i])) continue;
    let j = i;
    while (j < n && Number.isNaN(starts[j])) j++;
    const next = j < n ? starts[j] : total;
    const prev = starts[i - 1];
    for (let k = i; k < j; k++) {
      starts[k] = Math.round(prev + ((next - prev) * (k - i + 1)) / (j - i + 1));
    }
  }
  for (let i = 1; i < n; i++) {
    starts[i] = Math.min(total, Math.max(starts[i], starts[i - 1]));
  }
  const spans: SceneSpan[] = [];
  for (let i = 0; i < n; i++) {
    const end = i + 1 < n ? starts[i + 1] : total;
    const duration = end - starts[i];
    const scene = lines[i]?.scene;
    if (duration <= 0 || !scene || typeof scene !== 'object') continue;
    spans.push({index: i, from: starts[i], duration, scene});
  }
  return spans;
};
