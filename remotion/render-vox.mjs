#!/usr/bin/env node
// Renders one Vox map Short from its data. No AI calls: video.json + timing.json + voice.wav in, MP4 out.
//
//   node render-vox.mjs <id>                    -> ../out3/vox/<id>.mp4
//   node render-vox.mjs <id> --still 45,400,900 -> ../out3/vox/stills/<id>/f00045.png ...
//   node render-vox.mjs <id> --no-voice         -> silent check render
//
// Options: --concurrency N   --out <file>   --scale 0.5 (stills / quick drafts), --scale 2 --bitrate 40M (4K)
// Env:     CHROME=/path/to/chrome  is passed on as --browser-executable
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {availableParallelism, tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..');
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, v === undefined || v.startsWith('--') ? 1 : 2);
  return v === undefined || v.startsWith('--') ? true : v;
};
const still = flag('--still');
const noVoice = flag('--no-voice');
const concurrency = flag('--concurrency');
const outArg = flag('--out');
const scale = flag('--scale');
const bitrate = flag('--bitrate'); // e.g. 40M: fixed video bitrate in place of --crf
const imageFormat = flag('--image-format'); // png = no JPEG loss between Chrome and the encoder (default: jpeg at quality 100)
const crf = flag('--crf'); // default 16 at --scale 2, 12 below: a master; tools/vox/deliver.sh makes the files from it
const id = args.find((a) => !a.startsWith('--'));
const fail = (msg) => {
  console.error('render-vox: ' + msg);
  process.exit(1);
};
if (!id) fail('usage: node render-vox.mjs <video-id> [--still <frame[,frame...]>] [--no-voice] [--concurrency N] [--out file] [--scale s]');
if (!/^[\w.-]+$/.test(id)) fail(`bad video id "${id}"`);

const dir = join(repo, 'videos', id);
const readJson = (name) => {
  const p = join(dir, name);
  if (!existsSync(p)) fail(`missing ${p}`);
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    fail(`${p} is not valid JSON: ${e.message}`);
  }
};
const video = readJson('video.json');
const timing = readJson('timing.json');
if (!Array.isArray(video.lines) || !Array.isArray(timing.lines)) fail('video.json / timing.json need a "lines" array');
if (video.lines.length !== timing.lines.length) {
  console.warn(`render-vox: warning: ${video.lines.length} scenes but ${timing.lines.length} timed lines; re-run the narrator if the script changed`);
}

// a 'cards' video whose data breaks a known rule is not rendered (scripts/lint-video.mjs lists the rules)
if (video.layout === 'cards') {
  const lint = spawnSync(process.execPath, [join(here, 'scripts/lint-video.mjs'), id], {stdio: 'inherit'});
  if (lint.status !== 0) fail('fix the lines marked ✗ first');
}

// voice -> public/videos/<id>/voice.wav (served by staticFile)
let voiceFile = null;
const voiceSrc = join(dir, 'voice.wav');
if (!noVoice) {
  if (!existsSync(voiceSrc)) fail(`missing ${voiceSrc} (use --no-voice for a silent check)`);
  const pub = join(here, 'public', 'videos', id);
  mkdirSync(pub, {recursive: true});
  copyFileSync(voiceSrc, join(pub, 'voice.wav'));
  voiceFile = `videos/${id}/voice.wav`;
}

// painted plates (tools/vox/plates.py) -> public/videos/<id>/plates/index.json
let plateImages = null;
const platesIndex = join(here, 'public', 'videos', id, 'plates', 'index.json');
if (existsSync(platesIndex)) plateImages = JSON.parse(readFileSync(platesIndex, 'utf8'));
else console.warn('render-vox: warning: no painted plates; run tools/vox/make.sh (plates step) for the paper-map look');

const propsFile = join(tmpdir(), `vox-props-${id}-${process.pid}.json`);
writeFileSync(propsFile, JSON.stringify({video: {...video, id}, timing, voiceFile, plateImages}));

const common = [`--props=${propsFile}`];
if (process.env.CHROME) common.push(`--browser-executable=${process.env.CHROME}`);
if (scale && scale !== true) common.push(`--scale=${scale}`);
const run = (cliArgs) => {
  const r = spawnSync('npx', ['remotion', ...cliArgs], {cwd: here, stdio: 'inherit'});
  if (r.status !== 0) process.exit(r.status ?? 1);
};

const started = Date.now();
if (still !== undefined) {
  const fps = video.fps > 0 ? video.fps : 30;
  const last = Math.max(0, Math.ceil(timing.duration * fps) - 1);
  const frames = String(still === true ? '0' : still)
    .split(',')
    .map((s) => Math.min(last, Math.max(0, parseInt(s, 10) || 0)));
  const outDir = resolve(outArg && outArg !== true ? outArg : join(repo, 'out3', 'vox', 'stills', id));
  mkdirSync(outDir, {recursive: true});
  for (const f of frames) {
    const out = join(outDir, `f${String(f).padStart(5, '0')}.png`);
    run(['still', 'src/index.ts', 'VoxShort', out, `--frame=${f}`, ...common]);
    console.log('still ' + out);
  }
} else {
  const out = resolve(outArg && outArg !== true ? outArg : join(repo, 'out3', 'vox', `${id}.mp4`));
  mkdirSync(dirname(out), {recursive: true});
  // One tab per core, at most 8: the frames are cheap vector redraws, so cores are the limit.
  const n = concurrency && concurrency !== true ? concurrency : String(Math.max(1, Math.min(8, availableParallelism())));
  run(['render', 'src/index.ts', 'VoxShort', out, `--concurrency=${n}`, '--codec=h264', ...(bitrate && bitrate !== true ? [`--video-bitrate=${bitrate}`] : [`--crf=${crf && crf !== true ? crf : Number(scale) >= 2 ? 16 : 12}`]), ...(imageFormat === 'png' ? ['--image-format=png'] : ['--image-format=jpeg', '--jpeg-quality=100']), '--color-space=bt709', ...common]);
  console.log(`rendered ${out} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
