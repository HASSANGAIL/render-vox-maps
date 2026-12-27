import assert from 'node:assert/strict';
import {test} from 'node:test';
import {counterTiles} from '../format.ts';
import {figParts, sentenceCase} from '../headline.ts';
import {degTag} from '../labels.ts';

const NARR = 'Part of Canada lies south of Detroit. Its edge is 150 metres from the US border. The other is Fort Erie, Ontario.';

test('FIG title: sentence case, names and acronyms kept, units lower case, full stop', () => {
  assert.equal(sentenceCase('LOOK SOUTH FROM DETROIT.', NARR), 'Look south from Detroit.');
  assert.equal(sentenceCase('1,150 KM CORRIDOR', NARR), '1,150 km corridor.');
  assert.equal(sentenceCase('CANADA SOUTH OF THE US?', NARR), 'Canada south of the US?');
  assert.equal(sentenceCase('FORT ERIE, ONTARIO', NARR), 'Fort Erie, Ontario.');
  assert.equal(sentenceCase('\u22482 KM FURTHER SOUTH', NARR), '\u22482 km further south.');
});

test('FIG parts: text after the middle dot is the marker note', () => {
  assert.deepEqual(figParts("LOOK SOUTH FROM DETROIT. \u00b7 THAT'S CANADA.", NARR), {title: 'Look south from Detroit.', note: "THAT'S CANADA."});
  assert.deepEqual(figParts('MIDDLE ISLAND', 'Middle Island is small.'), {title: 'Middle Island.', note: null});
  assert.deepEqual(figParts(undefined), {title: '', note: null});
});

test('counter tiles keep one fixed layout from 0 to the target', () => {
  const spec = {from: 0, to: 1150, unit: 'km'};
  const n = counterTiles(1150, spec).length;
  for (const v of [0, 3.4, 99.9, 512, 1149.5, 1150]) assert.equal(counterTiles(v, spec).length, n, 'at ' + v);
  const at0 = counterTiles(0, spec);
  assert.equal(at0.filter((t) => t.hidden).length, 4); // "1,15" not reached yet
  const mid = counterTiles(2.5, {from: 0, to: 2, unit: 'km', approx: true});
  assert.equal(mid[0].ch, '\u2248');
  assert.equal(mid[1].ch, '2');
  assert.ok(Math.abs((mid[1].roll ?? 0) - 0.5) < 1e-9, 'digit rolls with the fraction');
});

test('counter value moves on every frame (no jumps)', () => {
  const spec = {from: 0, to: 2, unit: 'km'};
  // between whole numbers the digit rolls: the visible state differs frame to frame
  const a = counterTiles(0.4, spec)[0];
  const b = counterTiles(0.45, spec)[0];
  assert.equal(a.ch, b.ch);
  assert.notEqual(a.roll, b.roll);
});

test('degree tag', () => {
  assert.equal(degTag(41.685), '41\u00b041\u2032 N');
  assert.equal(degTag(-33.999), '34\u00b000\u2032 S');
});

test('title casing keeps abbreviations, numerals, months, compass letters', () => {
  assert.equal(sentenceCase('JUNE 1660: LOUIS XIV', 'Louis the Fourteenth met there.'), 'June 1660: Louis XIV.');
  assert.equal(sentenceCase('1 FEB–31 JUL: SPAIN', 'Spain holds it.'), '1 Feb–31 Jul: Spain.');
  assert.equal(sentenceCase('2002: 38° N, 97° W', ''), '2002: 38° N, 97° W.');
  assert.equal(sentenceCase('SAMOA, TONGA, NZ', 'Samoa and Tonga.'), 'Samoa, Tonga, NZ.');
  assert.equal(sentenceCase('≈200,000 VISITORS A YEAR', 'About 200,000 visitors a year come.'), '≈200,000 visitors a year.');
  assert.equal(sentenceCase("SAID TO BE EUROPE'S LONGEST", 'It is said to be the longest in Europe.'), "Said to be Europe's longest.");
  assert.equal(sentenceCase('NOT MOST. YET.', ''), 'Not most. Yet.');
  assert.equal(sentenceCase('RECORD: 53 S', ''), 'Record: 53 s.');
  assert.equal(sentenceCase('1889: AROUND THE RIVER', 'The River Gambia. Ships went up the river.'), '1889: around the river.');
});

test('every plate a script names has a frame (no silent world fallback)', async () => {
  const {PLATE_PRESETS} = await import('../geo/plates.ts');
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.resolve(import.meta.dirname, '../../../../videos');
  if (!fs.existsSync(root)) return;
  const missing: string[] = [];
  for (const d of fs.readdirSync(root)) {
    const f = path.join(root, d, 'video.json');
    if (!fs.existsSync(f) || d.startsWith('01-')) continue;
    const v = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const l of v.lines ?? []) {
      const s = l.scene;
      if (!s || s.type !== 'map' || !s.plate) continue;
      const pins = (s.pins ?? []).length;
      if (!(s.plate in PLATE_PRESETS) && !v.plates?.[s.plate]?.bbox && !v.plates?.[s.plate]?.center && pins < 2 && !(s.regions ?? []).length) missing.push(`${d}:${s.plate}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('tile rows never run wider than the frame', async () => {
  const {TILE_MAX_W} = await import('../format.ts');
  assert.ok(TILE_MAX_W <= 1040);
});
