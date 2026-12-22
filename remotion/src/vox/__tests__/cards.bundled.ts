// Layout 'cards' (22 Dec 2026): each test is a fault found on the finished shorts, so it cannot come back.
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {evenWidth} from '../captions.ts';
import {isRegion, silhouette} from '../geo/build.ts';
import {chooseProjection} from '../geo/plate.ts';
import {buildModel} from '../model.ts';
import {cueBeat, cueFound} from '../plan.ts';
import type {MapPlan} from '../plan.ts';

const words = 'The river ran and the river won'.split(' ').map((w, i) => ({w, start: 10 + i, end: 10.8 + i}));

test('a thing appears on its spoken word, a touch early; "#2" is the second use', () => {
  assert.equal(cueBeat(words, 10, 300, 'river', 0), 25);
  assert.equal(cueBeat(words, 10, 300, 'river#2', 0), 145);
  assert.equal(cueBeat(words, 10, 300, 'the river', 0), 0);
  assert.equal(cueBeat(words, 10, 300, 0.5, 0), 150);
});
test('a word nobody says is reported, and falls back to the default', () => {
  assert.equal(cueFound(words, 'ocean'), false);
  assert.equal(cueFound(words, 'river'), true);
  assert.equal(cueBeat(words, 10, 300, 'ocean', 12), 12);
});
test('nothing is cued into the last third of a second', () => {
  assert.equal(cueBeat(words, 10, 200, 'won', 0), 175);
  assert.equal(cueBeat(words, 10, 180, 'won', 0), 170);
});

test('two-row captions split evenly', () => {
  assert.equal(evenWidth([100, 100], 900), 900);
  assert.equal(evenWidth([300, 300, 300, 100], 920), 600);
});
test('no fisheye: wide plates stay Mercator in the cards layout', () => {
  assert.equal(chooseProjection([-50, -50, 45, 65], false, true), 'mercator');
});
test('states, provinces and islands that countries data lacks can be lit', () => {
  for (const id of ['US-KS', 'AU-NSW', 'NL-NH', 'NYC-BROOKLYN', 'ENG', 'SEN']) assert.ok(isRegion(id), id);
});
test('outlines on one card share one scale', () => {
  const a = silhouette('GMB')!, b = silhouette('SEN')!;
  assert.ok(b.w > a.w && b.w / a.w < 3, `${a.w} ${b.w}`);
});

const map = (scene: object, text = 'x') => ({text, scene: {type: 'map', plate: 'p', ...scene}});
const model = (scenes: object[]) => buildModel(
  {id: 't', fps: 60, layout: 'cards', captions: true, plates: {p: {bbox: [-17, 12, -11, 17]}}, lines: [...scenes.map((s) => map(s)), {text: 'Follow for more.', scene: {type: 'end'}}]} as never,
  {duration: scenes.length * 3 + 1, lines: [...scenes, 0].map((_, i) => ({start: i * 3, end: i * 3 + 2.8, words: [{w: 'x', start: i * 3, end: i * 3 + 2.8}]}))} as never, 60).plans.filter((p): p is MapPlan => p.kind === 'map');

test('the camera never jumps between scenes on one map, and never freezes', () => {
  const p = model([{zoom: [1, 1.8]}, {zoom: [1, 1]}, {zoom: [1, 1]}, {zoom: [2, 2]}]);
  p.forEach((x, i) => {
    if (i) assert.equal(x.cam.z0, p[i - 1].cam.z1);
    assert.notEqual(x.cam.z0, x.cam.z1);
  });
});
test('a country is lit only while its line is on', () => {
  const p = model([{regions: [{id: 'SEN'}]}, {regions: [{id: 'GMB'}]}, {}]);
  assert.deepEqual(p.map((x) => x.regions.map((r) => r.id)), [['SEN'], ['GMB'], []]);
});
test('every finished cards video keeps captions, an end card and one picture spot per scene', () => {
  const root = resolve(import.meta.dirname, '../../../../videos');
  for (const d of existsSync(root) ? readdirSync(root) : []) {
    const v = JSON.parse(readFileSync(join(root, d, 'video.json'), 'utf8'));
    if (v.layout !== 'cards') continue;
    assert.equal(v.captions, true, d);
    assert.equal(v.lines.at(-1).scene.type, 'end', d);
    for (const l of v.lines) assert.ok(['counter', 'stamp', 'card', 'section'].filter((k) => l.scene[k]).length <= 1, d + ': ' + l.text);
  }
});
