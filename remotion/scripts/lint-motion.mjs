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
await build({entryPoints: [join(root, 'src/vox/preview-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', external: []});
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
/** A drawn path as lines: enough points to ask what lies inside it or how far a point is from it. */
const flat = (d) => {
  const T = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? [], subs = []; let i = 0, c = '', x = 0, y = 0, cx = 0, cy = 0, s = null; const num = () => +T[i++];
  while (i < T.length) {
    if (/[a-zA-Z]/.test(T[i])) c = T[i++]; const C = c.toUpperCase(), o = c === C ? [0, 0] : [x, y];
    if (C === 'Z') { s = null; continue; }
    if (C === 'M') { x = num() + o[0]; y = num() + o[1]; subs.push(s = [[x, y]]); cx = x; cy = y; c = c === 'M' ? 'L' : 'l'; continue; }
    if (!s) subs.push(s = [[x, y]]);
    if (C === 'L') { x = num() + o[0]; y = num() + o[1]; } else if (C === 'H') x = num() + o[0]; else if (C === 'V') y = num() + o[1];
    else if (C === 'Q' || C === 'T') { const q = C === 'Q' ? [num() + o[0], num() + o[1]] : [2 * x - cx, 2 * y - cy], e = [num() + o[0], num() + o[1]]; for (let k = 1; k < 16; k++) { const u = k / 16; s.push([(1 - u) ** 2 * x + 2 * u * (1 - u) * q[0] + u * u * e[0], (1 - u) ** 2 * y + 2 * u * (1 - u) * q[1] + u * u * e[1]]); } s.push(e); [cx, cy] = q; [x, y] = e; continue; }
    else if (C === 'C') { const p = [num(), num(), num(), num(), num(), num()].map((v, k) => v + o[k % 2]); for (let k = 1; k <= 16; k++) { const u = k / 16, w = 1 - u; s.push([w ** 3 * x + 3 * w * w * u * p[0] + 3 * w * u * u * p[2] + u ** 3 * p[4], w ** 3 * y + 3 * w * w * u * p[1] + 3 * w * u * u * p[3] + u ** 3 * p[5]]); } x = p[4]; y = p[5]; cx = x; cy = y; continue; }
    else return subs;
    s.push([x, y]); cx = x; cy = y;
  }
  return subs;
};
const within = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
const away = (l, x, y) => { let b = 1e9; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], q = (bx - ax) ** 2 + (by - ay) ** 2, u = q ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / q)) : 0; b = Math.min(b, Math.hypot(ax + u * (bx - ax) - x, ay + u * (by - ay) - y)); } return b; };
/** Every boat of a place, at every frame on screen: its hull is on water (the sea, or a drawn river), never on land. */
const boats = (shot, len, rel, bad, n, step) => (shot.items ?? []).forEach((it, i) => {
  const first = {}, say = (f, why) => { first[why] ??= f; }; let any = false;
  const shape = (p) => flat(p.d).map((l) => l.map(([x, y]) => [(p.x ?? 540) + (p.k ?? 1) * x, (p.y ?? 760) + (p.k ?? 1) * y]));
  const rivers = shot.items.filter((p) => p.do === 'path' && p.stroke === '#A89F87' && p.width >= 60).map((p) => ({l: shape(p), w: p.width}));
  const lands = shot.items.map((p, j) => ({p, j})).filter(({p, j}) => j !== i && p.do === 'path' && p.fill && !p.behind && p.fill !== '#A89F87').map(({p}) => shape(p));
  for (let f = 0; f <= len; f += step) {
    const h = m.hullAt(shot, it, i, f, len, rel); if (!h || h.x < -h.half || h.x > 1080 + h.half) continue; any = true;
    if (shot.place === 'sea') {
      if (it.gait !== 'float') say(f, 'does not float (gait: "float")');
      if (h.y < h.water - 3) say(f, 'hangs above the water');
      if (lands.some((s) => s.some((l) => within(l, h.x, h.y + 6)))) say(f, 'stands on land that covers the sea');
    } else if (!rivers.some((r) => r.l.some((l) => away(l, h.x, h.y) < r.w * 0.3))) say(f, rivers.length ? 'has left the river' : 'is not on any water');
  }
  for (const [why, f] of Object.entries(first)) bad.push(`${n} the ${it.icon} ${why}, ${(f / 30).toFixed(1)} s into the shot`);
  return any;
});
/** A building stands on the ground of its place: its foot may be nearer than the ground line, never above it. */
const BUILDINGS = new Set(['house', 'village', 'farm', 'castle', 'parliament', 'hospital', 'station', 'factory', 'tent', 'yurt', 'windmill', 'pumphouse', 'arch', 'marbletower']), GROUND = new Set(['town', 'field', 'snow', 'desert', 'mountain', 'room']);
const buildings = (shot, bad, n) => GROUND.has(shot.place) && (shot.items ?? []).forEach((it) => {
  if (it.do !== 'icon' || !BUILDINGS.has(it.icon) || it.behind) return;
  const foot = Math.max(...m.ICONS[it.icon].split('|').flatMap((s) => flat(s.slice(2)).flat().map((p) => p[1]))) * (it.size ?? 420) / 200, gy = shot.ground ?? 1150;
  const held = shot.items.filter((p) => p !== it && p.do === 'path'), spots = [[it.x ?? 540, it.y ?? 760], ...(it.to ? [it.to] : [])];
  for (const [x, y] of spots) {
    const up = gy - (y + foot);
    const stands = held.some((p) => flat(p.d).some((l) => { const q = l.map(([a, b]) => [(p.x ?? 540) + (p.k ?? 1) * a, (p.y ?? 760) + (p.k ?? 1) * b]); return (p.fill && within(q, x, y + foot + 6)) || away(q, x, y + foot) < (p.width ?? 8) / 2 + 26; }));
    if (up > 16 && !stands) bad.push(`${n} the ${it.icon} hangs ${Math.round(up)} px above the ground`);
  }
});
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
    p.shots.forEach(({shot, at, cams, rel}, i) => {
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
      if (shot.kind === 'stage' || shot.kind === 'set') { // the camera at every frame: size never hops
        const own = (cams ?? []).map((b) => ({on: b.on - at, end: b.end === undefined ? undefined : b.end - at})), g = shot.kind === 'stage' ? plansModel.getGeom(shot.plate) : null, step = 30 / fps;
        const zAt = (f) => (g ? m.stageCam(shot, own, g, f) : m.setCam(shot, rel, f)).z, r = Array.from({length: Math.floor(len / step)}, (_, q) => Math.log(zAt((q + 1) * step) / zAt(q * step)) * 100);
        for (let q = 1; q < r.length - 1; q++) if (Math.abs(r[q] - (r[q - 1] + r[q + 1]) / 2) > 1.5) { bad.push(`${n} ${shot.kind}: the picture hops ${r[q].toFixed(1)} % in one frame, ${((q * step + at) / 30).toFixed(2)} s into the line`); break; }
      }
      if (shot.kind === 'set') { boats(shot, len, rel, bad, n, 30 / fps); buildings(shot, bad, n); }
      if (len < 45) bad.push(`${n} ${shot.kind} is only ${(len / 30).toFixed(1)} s`);
      if (len > (['oneIn', 'cities', 'stage', 'waves', 'set', 'warp', 'drift'].includes(shot.kind) ? 225 : 180)) bad.push(`${n} ${shot.kind} holds one form for ${(len / 30).toFixed(1)} s`);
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
