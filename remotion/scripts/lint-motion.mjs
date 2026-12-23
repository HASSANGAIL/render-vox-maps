#!/usr/bin/env node
// Motion rules on the data of any Vox video, before a render: node scripts/lint-motion.mjs <video-id>   exit 1 on a failure
import {build} from 'esbuild';
import {existsSync, mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {geoContains} from 'd3-geo';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..');
const out = join(mkdtempSync(join(tmpdir(), 'mlint-')), 'm.mjs');
await build({entryPoints: [join(root, 'src/vox/preview-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error'});
const m = await import(pathToFileURL(out).href);
/** Real land inside a drawn outline, km2: the picture may not claim more than the number under it. */
const landKm2 = (area, country) => {
  const polys = m.regionPolygons(country, 0) ?? [], h = 0.01, xs = area.map((p) => p[0]), ys = area.map((p) => p[1]);
  const inside = (x, y) => { let c = false; for (let i = 0, j = area.length - 1; i < area.length; j = i++) if ((area[i][1] > y) !== (area[j][1] > y) && x < ((area[j][0] - area[i][0]) * (y - area[i][1])) / (area[j][1] - area[i][1]) + area[i][0]) c = !c; return c; };
  let km = 0;
  for (let x = Math.min(...xs); x < Math.max(...xs); x += h) for (let y = Math.min(...ys); y < Math.max(...ys); y += h) if (inside(x, y) && polys.some((q) => geoContains({type: 'Polygon', coordinates: q}, [x, y]))) km += (h * 111.2) ** 2 * Math.cos((y * Math.PI) / 180);
  return km;
};
let fail = 0;
/** The caption chip on screen (two lines at most). Words and people under it are lost, so nothing may end up there. */
const CHIP = {x0: 130, x1: 950, y0: 1318, y1: 1440};
const underChip = (x, y, w, up, down) => x + w / 2 > CHIP.x0 && x - w / 2 < CHIP.x1 && y + down > CHIP.y0 && y - up < CHIP.y1;
for (const id of process.argv.slice(2)) {
  const dir = join(root, '..', 'videos', id), read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const video = read('video.json'), timing = read('timing.json'), fps = video.fps || 60, bad = [];
  const plansModel = m.buildModel(video, timing, fps), plans = plansModel.plans;
  let same = 0, plate = null;
  for (const p of plans) {
    const n = 's' + String(p.span.index + 1).padStart(2, '0'), secs = p.span.duration / fps, words = timing.lines[p.span.index].words ?? [], s = p.scene;
    if (p.kind === 'map') {
      const still = Math.abs(p.cam.z1 / p.cam.z0 - 1) < 0.03 && Math.hypot(p.cam.f1[0] - p.cam.f0[0], p.cam.f1[1] - p.cam.f0[1]) < 20;
      if (still) bad.push(`${n} the camera stands still for ${secs.toFixed(1)} s`);
      same = p.plate === plate ? same + secs : secs;
      plate = p.plate;
      if (same > 6) bad.push(`${n} the same map for ${same.toFixed(1)} s in a row`);
    } else if (p.kind === 'motion') {
      for (const [i, {shot, at}] of p.shots.entries()) {
        const sec = ((p.shots[i + 1]?.at ?? (p.span.duration * 30) / fps) - at) / 30, on = shot.plate ?? null;
        same = on && on === plate ? same + sec : sec;
        plate = on;
        if (shot.kind === 'stage' && same > 8.5) bad.push(`${n} the same map for ${same.toFixed(1)} s in a row`);
      }
    } else plate = null;
    if (p.kind !== 'motion') continue;
    const on = (v, what) => { if (v !== undefined && !m.cueFound(words, v)) bad.push(`${n} ${what}: "${v}" is not said in this line`); };
    p.shots.forEach(({shot, at}, i) => {
      for (const k of ['at', ...m.SHOT_CUES]) if (typeof shot[k] !== 'number') on(shot[k], `${shot.kind}.${k}`);
      if (shot.kind === 'stage') [...shot.acts, ...shot.cam].forEach((a, j) => { for (const k of ['on', 'end', 'off']) on(a[k], `stage ${a.do ?? 'stop'} ${j + 1} ${k}`); });
      if (shot.kind === 'set') {
        const walk = (o, at) => { if (Array.isArray(o)) o.forEach((x, j) => walk(x, `${at}[${j}]`)); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && ['on', 'end', 'off', 'move', 'cross', 'dim', 'litOn', 'litEnd', 'goOn', 'count', 'hot', 'stampOn', 'tear', 'shake'].includes(k)) on(v, `set ${at}.${k}`); else walk(v, `${at}.${o.do ?? k}`); } };
        walk(shot.items, 'items'); walk(shot.cam ?? [], 'cam');
        (shot.items ?? []).forEach((it) => { if (it.do === 'page') (it.lineOn ?? []).forEach((v) => on(v, 'set page line')); for (const n of [it.icon, ...(it.swap ?? []).map((q) => q.icon)]) if (n && !m.hasIcon(n)) bad.push(`${n} no such picture`); });
      }
      if (shot.kind === 'set') {
        const stops = shot.cam?.length ? shot.cam : [{}];
        for (const it of shot.items) for (const c of stops) {
          const z = c.zoom ?? 1, sx = (x) => 540 + z * (x - (c.x ?? 540)), sy = (y) => 800 + z * (y - (c.y ?? 800)), what = it.do === 'crowd' ? `the last row of ${it.n}` : `"${it.text ?? it.value}"`;
          const hit = it.do === 'crowd' ? sy(it.box[3]) > 1262 && sy(it.box[1]) < CHIP.y1
            : it.do === 'text' ? underChip(sx(it.x ?? 540), sy(it.y ?? 800), it.text.length * (it.size ?? 74) * 0.5 * z, (it.size ?? 74) * 0.6 * z, (it.size ?? 74) * 0.4 * z) : false;
          if (hit) { bad.push(`${n} the caption covers ${what}`); break; }
        }
      }
      if (shot.kind === 'stage') {
        const geom = plansModel.getGeom(shot.plate), t0 = words[0]?.start ?? 0, bare = (w) => String(w).toLowerCase().replace(/[^a-z0-9'-]/g, '').replace(/^'|'$/g, '');
        const when = (v) => { if (v === undefined) return -1; if (typeof v === 'number') return v * secs; const [w, k] = String(v).split('#'), hit = words.filter((x) => bare(x.w) === bare(w))[(+k || 1) - 1]; return hit ? hit.start - t0 : -1; };
        for (const a of shot.acts) if (a.do === "label" && a.text) for (const [j, c] of shot.cam.entries()) {
          if (a.off !== undefined && j) continue; // gone before the camera gets there
          const next = shot.cam[j + 1];
          if (next && next.on !== undefined && when(a.on) >= when(next.on) + ((next.beats ?? 30) / 30) * 0.7) continue; // comes on once the camera has left here
          const q = geom.project(a.at), f = geom.project(c.look); if (!q || !f) continue;
          const size = a.size ?? 52, x = m.ANCHOR.x + c.zoom * (q[0] - f[0]) + (a.dx ?? 0), y = m.ANCHOR.y + c.zoom * (q[1] - f[1]) - (c.dy ?? 0) + (a.dy ?? 0);
          if (underChip(x, y, a.text.length * size * 0.5, size * 0.8, size * 0.3)) { bad.push(`${n} the caption covers the map label "${a.text}" (camera stop ${j + 1})`); break; }
        }
      }
      const len = (p.shots[i + 1]?.at ?? (p.span.duration * 30) / fps) - at;
      if (len < 45) bad.push(`${n} ${shot.kind} is only ${(len / 30).toFixed(1)} s`);
      if (len > (['oneIn', 'cities', 'stage', 'waves', 'set'].includes(shot.kind) ? 225 : 180)) bad.push(`${n} ${shot.kind} holds one form for ${(len / 30).toFixed(1)} s`);
      if (shot.kind === 'flood' && s.counter?.unit === 'km\u00b2') {
        const km = landKm2(shot.area, shot.country);
        if (!shot.country) bad.push(`${n} flood: name the country (country: "NLD") so the drawn area can be measured`);
        else if (Math.abs(km / s.counter.to - 1) > 0.1) bad.push(`${n} flood: the outline covers ${Math.round(km)} km2 of land, the number says ${s.counter.to}`);
      }
      if (shot.kind === 'lights' && !shot.source) bad.push(`${n} a number of deaths needs its source on screen`);
    });
    on(s.counter?.on, 'counter');
    (s.sounds ?? []).forEach((q) => { on(q.on, 'sound ' + q.file); if (!existsSync(join(root, 'public/sfx', q.file + '.wav'))) bad.push(`${n} no sound file ${q.file}`); });
  }
  if (bad.length) fail = 1;
  console.log(`${id}: ${bad.length ? 'FAIL' : 'ok'}${bad.map((b) => '\n  x ' + b).join('')}`);
}
process.exitCode = fail;
