#!/usr/bin/env node
// Exports every plate of a video as geometry in plate coordinates (no camera), for tools/vox/plates.py,
// which paints the approved engraved paper-map look (docs/vox-template/STYLE-paper-map.md) into one image per plate.
//   node scripts/export-plates.mjs <video-id>   -> public/videos/<id>/plates/<plate>.json
import {build} from 'esbuild';
import {geoContains} from 'd3-geo';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const repo = resolve(root, '..');
const id = process.argv[2];
if (!id || !/^[\w.-]+$/.test(id)) { console.error('usage: node scripts/export-plates.mjs <video-id>'); process.exit(1); }
const bundle = join(tmpdir(), `vox-plates-${process.pid}.mjs`);
await build({entryPoints: [join(root, 'src/vox/preview-entry.ts')], bundle: true, format: 'esm', platform: 'node', outfile: bundle, logLevel: 'error'});
const m = await import(pathToFileURL(bundle).href);
const dir = join(repo, 'videos', id);
const video = JSON.parse(readFileSync(join(dir, 'video.json'), 'utf8'));
const timing = JSON.parse(readFileSync(join(dir, 'timing.json'), 'utf8'));
const model = m.buildModel(video, timing, video.fps || 60);
const out = join(root, 'public', 'videos', id, 'plates');
mkdirSync(out, {recursive: true});
// the story's focus: every region named in the video (the subject country), filled on every plate
const focusIds = [...new Set(video.lines.flatMap((l) => (l.scene?.regions ?? []).map((r) => r.id)))];
const OCEANS = [['ATLANTIC OCEAN', -42, 33], ['PACIFIC OCEAN', -140, 30], ['ARCTIC OCEAN', -100, 80], ['INDIAN OCEAN', 78, -20],
  ['Hudson Bay', -86, 59], ['Gulf of Mexico', -90, 25], ['Caribbean Sea', -75, 15], ['Mediterranean Sea', 18, 35], ['North Sea', 3, 56]];
// motion scenes: 'flood', 'stage' and 'oneIn' shots sit on real plates too
const floods = model.plans.flatMap((p) => (p.kind === 'motion' ? p.scene.shots.filter((x) => x.plate).map((x) => (x.kind === 'stage' ? {...x, zoom: x.cam.map((c) => c.zoom * 1.12)} : x.kind === 'oneIn' ? {...x, zoom: [x.zoom ?? 1.25]} : x)) : []));
const plates = [...new Set([...model.plans.filter((p) => p.kind === 'map').map((p) => p.plate), ...floods.map((x) => x.plate)])];
// no region named anywhere: the story plate's own country is the focus (geo/plates.ts PLATE_FOCUS)
// layout 'cards': the plate is painted bare; each scene lights its own regions (src/vox/MapLayers.tsx)
const cards = video.layout === 'cards';
if (cards) focusIds.length = 0;
else if (!focusIds.length) focusIds.push(...m.plateFocusIds(plates));
// real relief, deserts, ice, peaks, towns and rivers of the land (Natural Earth, public domain; tools/vox/land/land.json)
const LANDDATA = JSON.parse(readFileSync(join(repo, 'tools/vox/land/land.json'), 'utf8')), RIV = JSON.parse(readFileSync(join(root, 'src/vox/geo/rivers.json'), 'utf8'));
for (const name of plates) {
  const plans = model.plans.filter((p) => p.kind === 'map' && p.plate === name);
  const g = model.getGeom(name);
  let zMin = Infinity, zMax = 0;
  for (const p of plans) for (const f of [0, p.span.duration - 1]) { const c = m.cameraAt(p.cam, f, p.span.duration); zMin = Math.min(zMin, c.z); zMax = Math.max(zMax, c.z); }
  for (const x of floods.filter((q) => q.plate === name)) for (const v of x.zoom ?? [1.1, 2.2]) { zMin = Math.min(zMin, v); zMax = Math.max(zMax, v); }
  const res = g.res;
  const focus = focusIds.map((fid) => ({id: fid, d: g.regionPath(fid), polys: m.regionPolygons(fid, res)}));
  const inFocus = (ll) => focus.some((f) => f.polys.length && geoContains({type: 'MultiPolygon', coordinates: f.polys}, ll));
  const pins = [...new Map(plans.flatMap((p) => p.pins).map((p) => [p.name, p])).values()];
  const ll = (p) => p.key.split('@')[1].split(',').map(Number);
  const seeds = pins.filter((p) => inFocus(ll(p))).map((p) => p.px);
  // graticule in plate coordinates
  const a = g.project([g.frame.center[0], g.frame.center[1]]), b = g.project([g.frame.center[0] + 1, g.frame.center[1]]);
  const ppd = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 50;
  const zRef = Math.sqrt(Math.max(0.3, zMin) * Math.max(0.3, zMax));
  const step = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30].find((s) => s * ppd * zRef > 170) ?? 30;
  const grat = [];
  const box = g.clip, inBox = (q) => q && q[0] > box.x0 - 400 && q[0] < box.x1 + 400 && q[1] > box.y0 - 400 && q[1] < box.y1 + 400;
  const lon0 = Math.floor((g.frame.center[0] - 180) / step) * step;
  for (let lon = lon0; lon <= g.frame.center[0] + 180; lon += step) { const ps = []; for (let lat = -85; lat <= 85; lat += Math.min(step / 4, 1)) { const q = g.project([lon, lat]); if (inBox(q)) ps.push(q); } if (ps.length > 1) grat.push(ps); if (grat.length > 400) break; }
  for (let lat = Math.ceil(-85 / step) * step; lat <= 85; lat += step) { const ps = []; for (let lon = g.frame.center[0] - 180; lon <= g.frame.center[0] + 180; lon += Math.min(step / 4, 1)) { const q = g.project([lon, lat]); if (inBox(q)) ps.push(q); } if (ps.length > 1) grat.push(ps); if (grat.length > 800) break; }
  const want = video.seaLabels;
  const seas = want ? [...OCEANS.filter(([t]) => want.includes(t)), ...want.filter((s) => Array.isArray(s))] : OCEANS;
  const labels = seas.map(([t, lo, la]) => [t, g.project([lo, la])]).filter(([, q]) => inBox(q));
  const shotCams = (x) => x.cam ?? [];
  const near = (q) => q && q[0] > box.x0 - 900 && q[0] < box.x1 + 900 && q[1] > box.y0 - 900 && q[1] < box.y1 + 900, r1 = (q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10];
  const ring = (c) => { const q = c.map((x) => g.project(x)); if (q.some((x) => !x) || !q.some(near)) return null; const jump = q.some((x, i) => i && Math.hypot(x[0] - q[i - 1][0], x[1] - q[i - 1][1]) > Math.min(1500, 60 * ppd || 1500)); return jump ? null : q.map(r1); };
  const only = (l) => l.filter(Boolean), views = [], AN = m.ANCHOR;
  for (const x of floods.filter((q) => q.plate === name)) {
    if (x.kind === 'stage') { const st = shotCams(x).map((c) => [g.project(c.look), c.zoom]).filter(([q]) => q); st.forEach(([q, z], i) => { const [p, y] = st[Math.max(0, i - 1)]; for (let k = 0; k <= 10; k++) views.push([p[0] + ((q[0] - p[0]) * k) / 10, p[1] + ((q[1] - p[1]) * k) / 10, y * Math.pow(z / y, k / 10)]); }); }
    else if (x.look && x.kind === 'flood') { const q = g.project(x.look), zz = x.zoom ?? [1.1, 2.2]; if (q) for (let k = 0; k <= 10; k++) views.push([AN.x + ((q[0] - AN.x) * k) / 10, AN.y + ((q[1] - AN.y) * k) / 10, zz[0] * Math.pow(zz[1] / zz[0], k / 10)]); }
  }
  const polar = Math.abs(g.frame.center[1]) > 80, up = g.project([g.frame.center[0], g.frame.center[1] - Math.sign(g.frame.center[1]) * 10]), dpp = polar && a && up ? Math.hypot(up[0] - a[0], up[1] - a[1]) / 10 : ppd; // px per degree, also at a pole
  const span = polar ? 180 : Math.max(4, (box.x1 - box.x0) / dpp), dg = Math.max(0.5, span / 24), lats = [];
  for (let la = Math.max(-88, g.frame.center[1] - span * 1.6); la < Math.min(88, g.frame.center[1] + span * 1.6); la += dg) for (let lo = g.frame.center[0] - span; lo < g.frame.center[0] + span; lo += dg) { const q = g.project([lo, la]); if (near(q)) lats.push([...r1(q), Math.round(la * 10) / 10]); }
  const country = (x) => { const d = g.regionPath(x); return d || ''; };
  const detail = {ppd: dpp, views, lats, mill: country('NLD'),
    ranges: only(LANDDATA.ranges.map(([n, r, rs]) => { const k = only(rs.map(ring)); return k.length ? [n, r, k] : null; })), deserts: LANDDATA.deserts.flatMap(([, , rs]) => only(rs.map(ring))),
    tundra: LANDDATA.tundra.flatMap(([, , rs]) => only(rs.map(ring))), ice: only(LANDDATA.ice.map(ring)),
    peaks: LANDDATA.peaks.map(([, h, c]) => [g.project(c), h]).filter(([q]) => near(q)).map(([q, h]) => [...r1(q), h]), towns: LANDDATA.towns.map(([n, pop, c]) => [g.project(c), pop, n]).filter(([q]) => near(q)).map(([q, pop, n]) => [...r1(q), pop, n]),
    rivers: RIV.flatMap((r) => r.c.map((c) => { const q = c.map((x) => g.project(x)).filter(near).map(r1); return q.length > 1 ? [r.r, q] : null; })).filter(Boolean)};
  const NX = 61, NY = Math.round((NX * (box.y1 - box.y0)) / (box.x1 - box.x0)), grid = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = [box.x0 + ((box.x1 - box.x0) * i) / (NX - 1), box.y0 + ((box.y1 - box.y0) * j) / (NY - 1)], ll = g.unproject(q), b = ll && g.project(ll); grid.push(b && Math.hypot(b[0] - q[0], b[1] - q[1]) < 2 ? ll.map((v) => Math.round(v * 1e5) / 1e5) : null); }
  const out1 = {name, detail, ll: {nx: NX, ny: NY, at: grid}, clip: g.clip, zMin, zMax, zRef, res, land: g.land, lakes: g.lakes, admin: g.admin, borders: g.borders, rivers: g.rivers,
    water: g.water, focus: focus.map((f) => f.d).filter(Boolean), seeds, grat, labels, sphere: g.sphere, landMax: cards ? 0.02 : 0.25};
  writeFileSync(join(out, `${name}.json`), JSON.stringify(out1));
  console.log(`plate ${name}: clip ${Math.round(g.clip.x1 - g.clip.x0)}x${Math.round(g.clip.y1 - g.clip.y0)} z ${zMin.toFixed(2)}-${zMax.toFixed(2)} focus ${out1.focus.length} seeds ${seeds.length} grat ${grat.length} labels ${labels.length}`);
}
