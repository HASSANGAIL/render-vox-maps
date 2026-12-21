// Builds the compact lake / river files used by the Vox template from the
// Natural Earth GeoJSON in ../assets/geo/natural-earth (public domain).
// Run once (output is committed):  node scripts/build-geo.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {geoArea} from 'd3-geo';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../assets/geo/natural-earth');
const out = join(here, '../src/vox/geo');
const read = (f) => JSON.parse(readFileSync(join(src, f), 'utf8')).features;
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const r3 = (n) => Math.round(n * 1e3) / 1e3;

const ring = (pts, r = r4) => {
  const o = [];
  for (const p of pts) {
    const q = [r(p[0]), r(p[1])];
    const l = o[o.length - 1];
    if (!l || l[0] !== q[0] || l[1] !== q[1]) o.push(q);
  }
  return o;
};
const bboxOf = (lines) => {
  let w = 180, s = 90, e = -180, n = -90;
  for (const l of lines) for (const [x, y] of l) {
    if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y;
  }
  return [w, s, e, n].map(r4);
};

const lakes = [];
for (const [file, bump] of [['ne_10m_lakes.geojson', 0], ['ne_10m_lakes_north_america.geojson', 0]]) {
  for (const f of read(file)) {
    if (!f.geometry) continue;
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const c = polys.map((p) => p.map((r) => ring(r)).filter((r) => r.length >= 4)).filter((p) => p.length);
    if (!c.length) continue;
    // d3-geo wants clockwise exteriors (spherical): flip polygons wound the other way.
    for (const poly of c) {
      if (geoArea({type: 'Polygon', coordinates: poly}) > 2 * Math.PI) poly.forEach((r) => r.reverse());
    }
    lakes.push({r: (f.properties.scalerank ?? 9) + bump, n: f.properties.name || '', b: bboxOf(c.map((p) => p[0])), c});
  }
}
writeFileSync(join(out, 'lakes.json'), JSON.stringify(lakes));

const rivers = [];
for (const f of read('ne_10m_rivers_lake_centerlines.geojson')) {
  if (!f.geometry) continue;
  const lines = (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)
    .map((l) => ring(l, r3)).filter((l) => l.length >= 2);
  if (!lines.length) continue;
  rivers.push({r: f.properties.scalerank ?? 9, n: f.properties.name || '', b: bboxOf(lines), c: lines});
}
writeFileSync(join(out, 'rivers.json'), JSON.stringify(rivers));
console.log('lakes', lakes.length, 'rivers', rivers.length);
