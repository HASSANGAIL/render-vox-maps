#!/usr/bin/env node
// Checks a 'cards' video's data before anything is rendered: every line has its picture, every cue word is really
// spoken, every place and icon exists, nothing sits under the card or outside the frame, no two big things share a spot.
//   node scripts/lint-video.mjs <video-id> [more ids]     exit 1 when a rule fails
import {build} from 'esbuild';
import {existsSync, mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..'), repo = resolve(root, '..');
const out = join(mkdtempSync(join(tmpdir(), 'vlint-')), 'm.mjs');
await build({entryPoints: [join(root, 'src/vox/preview-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error'});
const m = await import(pathToFileURL(out).href);
const ICONS = new Set([...readFileSync(join(root, 'src/vox/icons.tsx'), 'utf8').matchAll(/^ {2}['"]?([a-z0-9]+)['"]?:/gim)].map((x) => x[1]));
const plain = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
// average glyph widths, share of the font size
const W = {type: 0.54, serif: 0.53, mono: 0.6};

export const lintVideo = (video, timing) => {
  const bad = [], warn = [];
  const model = m.buildModel(video, timing, video.fps || 60);
  if (video.captions !== true) bad.push('captions are off');
  if (video.lines.at(-1)?.scene?.type !== 'end') bad.push('no end scene');
  let prev = null, bare = 0;
  model.plans.forEach((p) => {
    const i = p.span.index, n = 's' + String(i + 1).padStart(2, '0'), s = p.scene, words = timing.lines[i].words ?? [];
    if (p.kind !== 'map') return;
    const beats = (p.span.duration * 30) / (video.fps || 60);
    const ons = [];
    const on = (v, what) => { if (v === undefined || v === null) return; ons.push([v, what]); if (typeof v === 'string' && !m.cueFound(words, v)) bad.push(`${n} ${what}: "${v}" is not said in this line`); };
    // one place for one big thing
    const big = ['counter', 'stamp', 'card', 'section'].filter((k) => s[k]);
    if (big.length > 1) bad.push(`${n} ${big.join(' + ')} share the same spot`);
    // titles
    const title = s.title ?? '';
    if (!title.trim()) bad.push(`${n} has no title`);
    if (title.length > 38) bad.push(`${n} title too long (${title.length}): ${title}`);
    if (/^[a-z]/.test(title) || (title.length > 6 && title === title.toUpperCase())) bad.push(`${n} title casing: ${title}`);
    if (/\u00b7/.test(title)) bad.push(`${n} "·" in title`);
    if (prev && plain(prev.scene.title) === plain(title)) bad.push(`${n} same title as the scene before`);
    // something new to look at
    (s.regions ?? []).forEach((r) => { on(r.on, 'region ' + r.id); if (!m.isRegion(r.id)) bad.push(`${n} unknown region ${r.id}`); });
    (s.pins ?? []).forEach((q) => on(q.on, 'pin ' + q.name));
    (s.lines ?? []).forEach((l, j) => { on(l.on, 'line ' + j); if (!p.lines[j].pts.some((q) => q.length > 1)) bad.push(`${n} line ${j} (${JSON.stringify(l).slice(0, 60)}) draws nothing`); });
    (s.areas ?? []).forEach((a) => on(a.on, 'area'));
    on(s.noteOn, 'note'); on(s.stampOn, 'stamp'); on(s.counter?.on, 'counter');
    const fresh = p.regions.some((r) => r.fresh) || (s.pins ?? []).length || (s.lines ?? []).some((l) => l.draw !== false) || s.areas?.length || s.walls?.length || big.length || s.note;
    if (!fresh) bad.push(`${n} nothing new on screen while this is said: "${video.lines[i].text}"`);
    bare = big.length || s.note ? 0 : bare + 1;
    if (bare > 2) warn.push(`${n} third scene in a row with map only`);
    // card content
    const c = s.card;
    const ids = (a) => a.forEach((x) => { if (!m.silhouette(x.id)) bad.push(`${n} card: no outline for ${x.id}`); });
    const fit = (t, size, max, f, what) => { const w = String(t ?? '').length * size * W[f]; const z = w > max ? (size * max) / w : size; if (z < 25) bad.push(`${n} card text gets too small (${Math.round(z)} px): ${what ?? t}`); };
    const icon = (x) => { if (!ICONS.has(x) && !/^[^a-z]{1,4}$/.test(x)) bad.push(`${n} card: no icon "${x}"`); };
    if (c) {
      on(c.on, 'card'); const cw = 840;
      if (c.title) fit(c.title, 30, cw - 80, 'type');
      if (c.kind === 'bars') c.items.forEach((x) => { on(x.on, 'bar'); fit(x.label, 34, cw - 90, 'type'); fit(x.text ?? x.value, 44, 240, 'serif'); });
      else if (c.kind === 'timeline') c.marks.forEach((x) => { on(x.on, 'mark'); if (x.at < c.from || x.at > c.to) bad.push(`${n} mark ${x.label} outside the timeline`); if (x.text) fit(x.text, 33, 330, 'type'); });
      else if (c.kind === 'doc') { on(c.stampOn, 'doc stamp'); const w = cw - (c.icon ? 300 : 100); if (c.icon) icon(c.icon); fit(c.title, 56, w, 'serif'); (c.lines ?? []).forEach((l, j) => { fit(l, 37, w, 'type'); if (c.stamp && 152 + j * 48 > (c.tall ? 450 : 215)) bad.push(`${n} doc stamp covers line ${j + 1}`); }); if (c.stamp) fit(c.stamp, 52, 300, 'mono'); }
      else if (c.kind === 'calendar') c.leaves.forEach((l) => { on(l.on, 'leaf'); on(l.crossOn, 'leaf cross'); });
      else if (c.kind === 'icons') c.items.forEach((x) => { on(x.on, 'icon ' + x.icon); on(x.crossOn, 'cross'); icon(x.icon); if (x.label) { const ws = x.label.split(' '); fit(ws.length > 1 ? 'x'.repeat(Math.max(...ws.map((w) => w.length), x.label.length / 2)) : x.label, 36, 800 / c.items.length - 16, 'type', x.label); } });
      else if (c.kind === 'silhouettes') { c.items.forEach((x) => on(x.on, 'outline')); ids(c.items); }
      else if (c.kind === 'count') { if (c.icon) icon(c.icon); }
      else if (c.kind === 'sign') { if (!c.lines?.length) bad.push(`${n} empty sign`); }
      else if (c.kind === 'draw') c.els.forEach((e) => { on(e.on, e.t); if (e.t === 'icon') icon(e.icon); if (e.t === 'text') { fit(e.text, e.size ?? 28, e.max ?? 800, e.font === 'serif' ? 'serif' : e.font === 'mono' ? 'mono' : 'type'); if ((e.size ?? 28) < 26) bad.push(`${n} drawn text under 26 px: ${e.text}`); const w = String(e.text).length * (e.size ?? 28) * W.type, x0 = e.anchor === 'middle' ? e.x - w / 2 : e.anchor === 'end' ? e.x - w : e.x; if (x0 < 8 || x0 + w > cw - 8) warn.push(`${n} drawn text may leave the card: ${e.text}`); } });
      else bad.push(`${n} unknown card ${c.kind}`);
    }
    if (typeof s.stamp === 'string' && s.stamp.length > 11) bad.push(`${n} stamp longer than 11 letters: ${s.stamp}`);
    // on time: a thing cued on the last word never gets seen
    for (const [v, what] of ons) { const at = p.cue(v, 0); if (beats - at < 13 && beats > 30) warn.push(`${n} ${what} ("${v}") has only ${Math.round((beats - at) / 3) / 10} s on screen`); }
    // places on screen at the end of the scene, clear of the title and the card
    const g = model.getGeom(p.plate), cam = m.cameraAt(p.cam, p.span.duration - 1, p.span.duration), bottom = c ? (c.tall ? 760 : 1000) : big.length ? 1090 : 1330;
    for (const q of p.pins.filter((q) => q.own)) { const [x, y] = m.toScreen(cam, q.px); if (x < 45 || x > 1035 || y < 425 || y > bottom) bad.push(`${n} pin "${q.name}" is off the map window at ${Math.round(x)},${Math.round(y)}`); }
    for (const r of p.regions.filter((r) => r.fresh)) {
      const d = g.regionPath(r.id); const v = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, seen = 0, all = 0;
      for (let k = 0; k + 1 < v.length; k += 2) { const [x, y] = m.toScreen(cam, [v[k], v[k + 1]]); all++; if (x > 0 && x < 1080 && y > 380 && y < bottom) seen++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (!all) bad.push(`${n} region ${r.id} draws nothing`);
      else if (!seen && !(x0 < 200 && x1 > 880 && y0 < 500 && y1 > bottom - 100)) bad.push(`${n} region ${r.id} is outside the map window`);
      else if (Math.max(x1 - x0, y1 - y0) < 16 && !p.pins.some((q) => q.own)) bad.push(`${n} region ${r.id} is only ${Math.round(Math.max(x1 - x0, y1 - y0))} px on screen: zoom in or add a pin`);
    }
    if (prev && prev.plate === p.plate && Math.abs(prev.cam.z1 - p.cam.z0) > 1e-6) bad.push(`${n} camera jumps`);
    if (p.cam.z1 > 9) warn.push(`${n} zoom ${p.cam.z1.toFixed(1)}: use a closer plate instead`);
    prev = p;
  });
  return {bad, warn};
};

const ids = process.argv.slice(2);
let fail = 0;
for (const id of ids) {
  const dir = join(repo, 'videos', id);
  const video = JSON.parse(readFileSync(join(dir, 'video.json'), 'utf8')), timing = JSON.parse(readFileSync(join(dir, 'timing.json'), 'utf8'));
  if (video.layout !== 'cards') { console.log(`${id}: not a cards video, skipped`); continue; }
  const {bad, warn} = lintVideo(video, timing);
  if (bad.length) fail = 1;
  console.log(`${id}: ${bad.length ? 'FAIL' : 'ok'}${bad.map((b) => '\n  ✗ ' + b).join('')}${warn.map((b) => '\n  ! ' + b).join('')}`);
}
if (ids.length) process.exitCode = fail;
