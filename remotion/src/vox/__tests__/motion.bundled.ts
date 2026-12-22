// Motion scenes (22 Dec 2026): each test is a fault found while building the Netherlands flood, or a promise made to the viewer.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lampField, lightsValue} from '../motion/Lights.tsx';
import {swell} from '../motion/kit.tsx';
import {buildModel} from '../model.ts';
import type {MotionPlan} from '../plan.ts';
import type {VideoData} from '../types.ts';

const text = 'That sixty-five homes flooded and one hundred people died'.split(' ');
const timing = {duration: 6, lines: [{start: 0, end: 5.5, words: text.map((w, i) => ({w, start: i * 0.6, end: i * 0.6 + 0.5}))}]};
const video = {id: 't', fps: 60, lines: [{scene: {type: 'motion', shots: [{kind: 'storm', breakOn: 'flooded'}, {kind: 'lights', at: 'one', total: 100, countEnd: 'people'}], counter: {to: 65, on: 'sixty-five'}, sounds: [{file: 'dike_break', on: 'flooded'}]}}]} as unknown as VideoData;

test('one light per person: exactly as many lamps as the number, each going out once', () => {
  for (const n of [1, 7, 307, 1835]) {
    const f = lampField(n);
    assert.equal(f.length, n);
    assert.deepEqual(f.map((l) => l.off).sort((a, b) => a - b), Array.from({length: n}, (_, i) => i + 1));
  }
});
test('the lights stay under the number and above the caption strip', () => {
  for (const l of lampField(1835)) assert.ok(l.x > 40 && l.x < 1040 && l.y > 530 && l.y < 1330);
});
test('the count only climbs, starts at nothing much and lands exactly', () => {
  let last = 0;
  for (let f = 0; f <= 120; f += 0.5) {
    const v = lightsValue(f, 20, 100, 1835);
    assert.ok(v >= last && v <= 1835);
    last = v;
  }
  assert.equal(lightsValue(20, 20, 100, 1835), 0);
  assert.equal(lightsValue(100, 20, 100, 1835), 1835);
});
test('the dike breaks, and its sound plays, on the spoken word', () => {
  const p = buildModel(video, timing, 60).plans[0] as MotionPlan;
  assert.equal(p.kind, 'motion');
  assert.equal(Math.round(p.shots[0].cues.breakOn!), 49); // "flooded" at 1.8 s, 5 beats early
  assert.equal(p.sounds[0].at, p.shots[0].cues.breakOn);
  assert.equal(Math.round(p.counterAt), 13);
});
test('water never stands still', () => {
  for (let x = 0; x < 1080; x += 90) assert.ok(Array.from({length: 30}, (_, t) => Math.abs(swell(x, t + 1, 20) - swell(x, t, 20))).some((d) => d > 1));
});
