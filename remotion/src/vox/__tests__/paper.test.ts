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
