import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {cameraAt, clampFocus, sanitizeZoom, toScreen} from '../camera.ts';
import {activeWordIndex, evenChunks, pageAt, paginateLine, paginateTiming, timingToCaptions} from '../captions.ts';
import {counterDecimals, formatCounter, formatNumber, odometerCells} from '../format.ts';
import {
  bboxOfPoints,
  chooseProjection,
  computePlateFrame,
  lonRange,
  makeProjection,
  padBbox,
  pxPerDegree,
  unionBoxes,
  MAX_PX_PER_DEG,
} from '../geo/plate.ts';
import {PLATE_PRESETS} from '../geo/plates.ts';
import {balanceSplit, splitHeadline, truncate} from '../headline.ts';
import {layoutLabels, monoChipWidth, rectAround} from '../labels.ts';
import {buildPlans, collectPlates} from '../plan.ts';
import {ANCHOR, FIT_BOX, LABEL_ZONE, resolveSfx} from '../theme.ts';
import {buildTimeline, totalFrames} from '../timeline.ts';
import type {TimingData, VideoData} from '../types.ts';

const frameOf = (over: Partial<Parameters<typeof computePlateFrame>[0]>) =>
  computePlateFrame({name: 'x', pins: [], hotRegionBoxes: [], otherRegionBoxes: [], hasLatline: false, ...over});

/* ---------- plate frame ---------- */

test('lonRange takes the short way round the antimeridian', () => {
  assert.deepEqual(lonRange([170, -170]), [170, 190]);
  assert.deepEqual(lonRange([-83, -71]), [-83, -71]);
  assert.deepEqual(lonRange([5]), [5, 5]);
  assert.equal(lonRange([]), null);
  assert.equal(lonRange([NaN]), null);
});

test('bboxOfPoints ignores broken points', () => {
  const b = bboxOfPoints([[-83, 42], [NaN, 1] as [number, number], [-71, 46.8], [0, 200] as [number, number]]);
  assert.deepEqual(b, [-83, 42, -71, 46.8]);
  assert.equal(bboxOfPoints([]), null);
});

test('unionBoxes and padBbox', () => {
  assert.deepEqual(unionBoxes([[-10, 0, 10, 5], [20, -5, 30, 2]]), [-10, -5, 30, 5]);
  assert.deepEqual(unionBoxes([[-180, -90, 180, -60], [0, -70, 10, -65]]), [-180, -90, 180, -60]);
  const p = padBbox([-83.08, 42.31, -83.03, 42.33]);
  assert.ok(p[2] - p[0] >= 0.3 - 1e-9, 'minimum longitude span');
  assert.ok(p[3] - p[1] >= 0.2 - 1e-9, 'minimum latitude span');
});

test('plate frame comes from the pins of all scenes, padded', () => {
  const f = frameOf({pins: [[-71.21, 46.81], [-83.04, 42.32], [-78.93, 42.9]]});
  assert.equal(f.source, 'pins');
  assert.equal(f.kind, 'mercator');
  assert.ok(f.bbox[0] < -83.04 && f.bbox[2] > -71.21 && f.bbox[1] < 42.32 && f.bbox[3] > 46.81);
});

test('highlighted regions widen a pin frame; latitude lines keep Mercator', () => {
  const canada = [-141, 41.7, -52.6, 73] as [number, number, number, number];
  const f = frameOf({pins: [[-79.4, 43.7], [-122.3, 47.6]], hotRegionBoxes: [canada], hasLatline: true});
  assert.equal(f.kind, 'mercator');
  assert.ok(f.bbox[3] >= 73);
  const g = frameOf({pins: [[-79.4, 43.7], [-122.3, 47.6]], hotRegionBoxes: [canada]});
  assert.equal(g.kind, 'azimuthal', 'wide latitude span without a latitude line leaves Mercator');
});

test('projection choice', () => {
  assert.equal(chooseProjection([-10, 35, 30, 60], false), 'mercator');
  assert.equal(chooseProjection([-100, 41, -58, 84], false), 'azimuthal');
  assert.equal(chooseProjection([-80, -56, -34, 13], false), 'azimuthal');
  assert.equal(chooseProjection([-180, -58, 180, 84], false), 'naturalEarth');
  assert.equal(chooseProjection([-100, 60, -58, 86], true), 'azimuthal');
});

test('presets, overrides and fallbacks', () => {
  assert.equal(frameOf({name: 'nowhere'}).source, 'world');
  const p = frameOf({name: 'europe', preset: PLATE_PRESETS.europe});
  assert.equal(p.source, 'preset');
  const withPin = frameOf({name: 'europe', preset: PLATE_PRESETS.europe, pins: [[40, 30]]});
  assert.ok(withPin.bbox[2] >= 40 && withPin.bbox[1] <= 30, 'a lone pin still fits in the preset frame');
  const fixed = frameOf({name: 'antarctica', preset: PLATE_PRESETS.antarctica, pins: [[10, -70], [50, -80]]});
  assert.equal(fixed.source, 'preset');
  assert.deepEqual(fixed.center, [0, -90]);
  const o = frameOf({pins: [[1, 1], [2, 2]], override: {bbox: [0, 40, 10, 50], projection: 'mercator'}});
  assert.equal(o.source, 'override');
  assert.deepEqual(o.bbox, [0, 40, 10, 50]);
  const one = frameOf({pins: [[30, 10]]});
  assert.equal(one.source, 'pins');
  const reg = frameOf({otherRegionBoxes: [[-10, 36, 3, 44]]});
  assert.equal(reg.source, 'regions');
});

test('every preset projects its own centre into the fit box and pins stay in the frame', () => {
  const clip = {x0: -500, y0: -500, x1: 1600, y1: 2400};
  for (const [name, preset] of Object.entries(PLATE_PRESETS)) {
    const f = frameOf({name, preset});
    const proj = makeProjection(f, FIT_BOX, clip);
    const c = proj(f.center);
    assert.ok(c && Number.isFinite(c[0]) && Number.isFinite(c[1]), name);
    assert.ok(c[0] > FIT_BOX.x0 - 5 && c[0] < FIT_BOX.x1 + 5 && c[1] > FIT_BOX.y0 - 200 && c[1] < FIT_BOX.y1 + 200, name);
  }
  const pins: [number, number][] = [[-71.21, 46.81], [-83.04, 42.32], [-82.68, 41.685]];
  const f = frameOf({pins});
  const proj = makeProjection(f, FIT_BOX, clip);
  for (const p of pins) {
    const q = proj(p)!;
    assert.ok(q[0] >= FIT_BOX.x0 && q[0] <= FIT_BOX.x1 && q[1] >= FIT_BOX.y0 && q[1] <= FIT_BOX.y1);
  }
});

test('a plate around two points a few km apart is not blown up past the data', () => {
  const f = frameOf({pins: [[-83.0369, 42.3155], [-83.082, 42.3319]]});
  const proj = makeProjection(f, FIT_BOX, {x0: 0, y0: 0, x1: 1080, y1: 1920});
  assert.ok(pxPerDegree(proj, f.center) <= MAX_PX_PER_DEG * 1.01);
  const c = proj(f.center)!;
  assert.ok(Math.abs(c[0] - ANCHOR.x) < 2 && Math.abs(c[1] - ANCHOR.y) < 2);
});

/* ---------- counter ---------- */

test('counter formatting', () => {
  assert.equal(counterDecimals(50), 0);
  assert.equal(counterDecimals(3.5), 1);
  assert.equal(counterDecimals(0.25), 2);
  assert.equal(counterDecimals(NaN), 0);
  assert.equal(formatNumber(1150, 0), '1,150');
  assert.equal(formatNumber(1234567.5, 1), '1,234,567.5');
  assert.equal(formatNumber(-0.2, 0), '0');
  assert.equal(formatCounter(50, {from: 0, to: 50, unit: '%', approx: true}), '\u224850%');
  assert.equal(formatCounter(4640, {from: 0, to: 4640, unit: 'km'}), '4,640 km');
  assert.equal(formatCounter(2, {to: 2, unit: 'km', approx: true}), '\u22482 km');
  assert.equal(formatCounter(3.5, {to: 3.5}), '3.5');
  assert.equal(formatCounter(7, {}), '7');
});

const read = (value: number, decimals = 0): string =>
  odometerCells(value, decimals)
    .map((c) => (c.kind === 'digit' ? String(c.digit) : c.char))
    .join('');

test('odometer cells', () => {
  assert.equal(read(0), '0');
  assert.equal(read(1150), '1,150');
  assert.equal(read(4640.0), '4,640');
  assert.equal(read(999999), '999,999');
  assert.equal(read(3.5, 1), '3.5');
  assert.equal(read(12.25, 2), '12.25');
  // only the lowest digit rolls, unless a carry is on its way
  const mid = odometerCells(123.4, 0).filter((c) => c.kind === 'digit');
  assert.deepEqual(mid.map((c) => (c.kind === 'digit' ? +c.roll.toFixed(2) : 0)), [0, 0, 0.4]);
  const carry = odometerCells(199.5, 0).filter((c) => c.kind === 'digit');
  assert.deepEqual(carry.map((c) => (c.kind === 'digit' ? +c.roll.toFixed(2) : 0)), [0.5, 0.5, 0.5]);
  assert.equal(read(NaN), '0');
});

/* ---------- captions ---------- */

const words = (text: string, t0 = 0, step = 0.3) =>
  text.split(' ').map((w, i) => ({w, start: t0 + i * step, end: t0 + (i + 1) * step}));

test('evenChunks never leaves an orphan it could avoid', () => {
  assert.deepEqual(evenChunks(6, 5), [3, 3]);
  assert.deepEqual(evenChunks(11, 5), [4, 4, 3]);
  assert.deepEqual(evenChunks(5, 5), [5]);
  assert.deepEqual(evenChunks(0, 5), []);
});

test('caption paging: at most 5 words, breaks at punctuation, never across lines', () => {
  const timing: TimingData = {
    duration: 12,
    lines: [
      {i: 0, start: 0, end: 4.5, words: words('Part of Canada lies south of Detroit, though the country stretches north into the Arctic.')},
      {i: 1, start: 5, end: 7.1, words: words('But look at where Canadians actually live.', 5)},
      {i: 2, start: 8, end: 9, words: words('Follow for more.', 8)},
    ],
  };
  const pages = paginateTiming(timing, 5, new Set([2]));
  assert.ok(pages.every((p) => p.words.length >= 1 && p.words.length <= 5));
  assert.ok(pages.every((p) => p.line !== 2), 'skipped line has no pages');
  const line0 = pages.filter((p) => p.line === 0);
  assert.equal(line0.map((p) => p.words.map((w) => w.text).join(' ')).join(' | '),
    'Part of Canada lies | south of Detroit, | though the country stretches | north into the Arctic.');
  assert.equal(pages.filter((p) => p.line === 1).length, 2);
  // all words kept, in order
  assert.equal(line0.flatMap((p) => p.words).length, 15);
  assert.equal(line0.length, 4);
  for (let i = 1; i < pages.length; i++) assert.ok(pages[i].startMs >= pages[i - 1].endMs - 1);
});

test('caption lookup', () => {
  const caps = timingToCaptions({duration: 3, lines: [{start: 0, end: 1.5, words: words('one two three')}]});
  assert.equal(caps[0].text, ' one');
  assert.equal(caps[2].pageBreakAfter, true);
  const [page] = paginateLine(caps);
  assert.equal(pageAt([page], 100), page);
  assert.equal(pageAt([page], 5000), null);
  assert.equal(activeWordIndex(page, 0), 0);
  assert.equal(activeWordIndex(page, 450), 1);
  assert.equal(activeWordIndex(page, 2000), 2);
  assert.deepEqual(paginateTiming({duration: 1, lines: [{start: 0, end: 1}]} as TimingData), []);
  assert.deepEqual(timingToCaptions({duration: 1, lines: [{start: 0, end: 1, words: [{w: ' ', start: 0, end: 1}]}]}), []);
});

/* ---------- timeline ---------- */

const mapScene = (over: object = {}) => ({type: 'map' as const, plate: 'p', regions: [], pins: [], zoom: [1, 1] as [number, number], onscreen: 'X', sfx: null, ...over});

test('timeline: scene i runs from its line start to the next line start', () => {
  const video: VideoData = {id: 'v', lines: [{scene: mapScene()}, {scene: mapScene()}, {scene: {type: 'end'}}]};
  const timing: TimingData = {duration: 10, lines: [{start: 0.2, end: 3}, {start: 4, end: 7}, {start: 8, end: 9}]};
  const spans = buildTimeline(video, timing, 30);
  assert.deepEqual(spans.map((s) => [s.from, s.duration]), [[0, 120], [120, 120], [240, 60]]);
  assert.equal(totalFrames(timing, 30), 300);
});

test('timeline survives missing, short and broken input', () => {
  const video: VideoData = {id: 'v', lines: [{scene: mapScene()}, {scene: mapScene()}, {}, {scene: mapScene()}]};
  const spans = buildTimeline(video, {duration: 4, lines: [{start: 0, end: 1}]}, 30);
  assert.equal(spans.reduce((s, x) => s + x.duration, 0) + 30, 120, 'three scenes share what the missing-scene line leaves');
  assert.ok(spans.every((s) => s.duration > 0));
  assert.deepEqual(buildTimeline({id: 'v', lines: []}, {duration: 1, lines: []}, 30), []);
  assert.equal(totalFrames({duration: NaN, lines: []}, 30), 1);
  const tiny = buildTimeline({id: 'v', lines: [{scene: mapScene()}, {scene: mapScene()}]}, {duration: 1, lines: [{start: 0, end: 0.1}, {start: 0.2, end: 1}]}, 30);
  assert.deepEqual(tiny.map((s) => s.duration), [6, 24]);
});

/* ---------- camera, labels, headline, plan ---------- */

test('camera: zoom 1 shows the plate as fitted; zoom is sanitised', () => {
  assert.deepEqual(clampFocus(100, 100, 1), [ANCHOR.x, ANCHOR.y]);
  const [fx] = clampFocus(100, 800, 3);
  assert.equal(fx, 180);
  assert.deepEqual(sanitizeZoom(undefined), [1, 1]);
  assert.deepEqual(sanitizeZoom([0, 'a']), [1, 1]);
  assert.deepEqual(sanitizeZoom([1.3]), [1.3, 1.3]);
  assert.deepEqual(sanitizeZoom([100, 0.01]), [8, 0.5]);
  const cam = cameraAt({f0: [540, 815], f1: [600, 900], z0: 1, z1: 2}, 59, 60);
  assert.ok(Math.abs(cam.z - 2) < 1e-9);
  assert.deepEqual(toScreen(cam, [cam.fx, cam.fy]), [ANCHOR.x, ANCHOR.y]);
  const one = cameraAt({f0: [540, 815], f1: [540, 815], z0: 1, z1: 1}, 0, 1);
  assert.ok(Number.isFinite(one.z) && Number.isFinite(one.fx));
});

test('labels never overlap each other or a dot, and stay in the zone', () => {
  const w = monoChipWidth('MINNEAPOLIS', 26, 13, 0.6);
  const items = [
    {x: 300, y: 700, w, h: 44, dot: true},
    {x: 305, y: 730, w, h: 44, dot: true},
    {x: 310, y: 715, w, h: 44, dot: true},
    {x: 985, y: 480, w, h: 44, dot: true},
    {x: 500, y: 900, w, h: 44, dot: false},
  ];
  const off = layoutLabels(items, LABEL_ZONE);
  const rects = items.map((it, i) => rectAround(it.x + off[i].dx, it.y + off[i].dy, it.w, it.h));
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    assert.ok(r.x0 >= LABEL_ZONE.x0 - 1e-6 && r.x1 <= LABEL_ZONE.x1 + 1e-6 && r.y0 >= LABEL_ZONE.y0 - 1e-6 && r.y1 <= LABEL_ZONE.y1 + 1e-6, 'in zone ' + i);
    for (let j = i + 1; j < rects.length; j++) {
      const q = rects[j];
      const hit = Math.min(r.x1, q.x1) > Math.max(r.x0, q.x0) && Math.min(r.y1, q.y1) > Math.max(r.y0, q.y0);
      assert.ok(!hit, `labels ${i} and ${j} overlap`);
    }
  }
  assert.deepEqual(layoutLabels([], LABEL_ZONE), []);
});

test('headline splitting', () => {
  assert.deepEqual(splitHeadline("LOOK SOUTH FROM DETROIT. \u00b7 THAT'S CANADA."), ['LOOK SOUTH FROM DETROIT.', "THAT'S CANADA."]);
  assert.deepEqual(splitHeadline('A \u00b7 B \u00b7 C'), ['A', 'B C']);
  assert.deepEqual(splitHeadline(undefined), []);
  assert.deepEqual(splitHeadline('  '), []);
  assert.deepEqual(balanceSplit('CANADA SOUTH OF THE US?'), ['CANADA SOUTH', 'OF THE US?']);
  assert.deepEqual(balanceSplit('SUPERCALIFRAGILISTIC'), ['SUPERCALIFRAGILISTIC']);
  assert.equal(truncate('ABCDEFGHIJ', 5), 'ABCD\u2026');
});

test('plan: pins carry over on a plate, routes and cameras degrade gracefully', () => {
  const geom = {
    project: (p: unknown) => (Array.isArray(p) && p[0] > -900 ? ([540 + p[0] * 10, 815 - p[1] * 10] as [number, number]) : null),
    parallel: (lat: number) => [[0, 815 - lat * 10], [1080, 815 - lat * 10]] as [number, number][],
  };
  const video: VideoData = {
    id: 'v',
    lines: [
      {scene: mapScene({pins: [{name: 'A', at: [1, 1]}, {name: 'B', at: [5, 2], hot: true}], regions: [{id: 'CAN', fill: 'yellow'}, {id: 'ZZZ', fill: 'pink'}, null]})},
      {scene: mapScene({route: true, latline: true, regions: [{id: 'CAN', fill: 'yellow'}]})},
      {scene: mapScene({plate: 'q', route: true, latline: true, pins: [{name: 'bad', at: ['x', 2]}, {at: [-999, 0]}, null]})},
      {scene: mapScene({plate: 'q', route: true, pins: [{name: 'C', at: [3, 3], dot: false}]})},
      {scene: {type: 'end', onscreen: 'FOLLOW'}},
    ] as unknown as VideoData['lines'],
  };
  const timing: TimingData = {duration: 5, lines: [0, 1, 2, 3, 4].map((i) => ({start: i, end: i + 0.9}))};
  const usage = collectPlates(video);
  assert.deepEqual([...usage.keys()], ['p', 'q']);
  assert.equal(usage.get('p')!.pins.length, 2);
  assert.equal(usage.get('q')!.pins.length, 2, 'only points that are real coordinates count');
  const plans = buildPlans(buildTimeline(video, timing, 30), () => geom);
  assert.equal(plans.length, 5);
  const [a, b, c, d, e] = plans;
  assert.ok(a.kind === 'map' && b.kind === 'map' && c.kind === 'map' && d.kind === 'map' && e.kind === 'end');
  if (a.kind !== 'map' || b.kind !== 'map' || c.kind !== 'map' || d.kind !== 'map') return;
  assert.equal(a.regions.length, 2);
  assert.equal(b.pins.length, 2, 'pins stay on the plate');
  assert.ok(b.pins.every((p) => !p.own));
  assert.equal(b.route?.length, 2, 'route falls back to the standing dots');
  assert.equal(b.latline?.lat, 1);
  assert.equal(b.regions[0].fresh, false);
  assert.deepEqual(b.cam.f0, a.cam.f1);
  assert.equal(c.pins.length, 0);
  assert.equal(c.route, null, 'no pins: no route');
  assert.equal(c.latline, null);
  assert.deepEqual(c.cam.f1, [ANCHOR.x, ANCHOR.y]);
  assert.equal(d.route?.length, 1, 'one pin: an arrow at it');
});

test('sfx names and the ISO table', () => {
  assert.equal(resolveSfx('pop'), 'pop');
  assert.equal(resolveSfx('hit'), 'sub_hit');
  assert.equal(resolveSfx('nope'), null);
  assert.equal(resolveSfx(null), null);
  const iso = JSON.parse(readFileSync(new URL('../geo/iso3.json', import.meta.url), 'utf8')) as Record<string, string>;
  assert.equal(Object.keys(iso).length, 249);
  assert.equal(iso.CAN, '124');
  assert.equal(iso.USA, '840');
  assert.equal(iso.ATA, '010');
  assert.equal(new Set(Object.values(iso)).size, 249);
  assert.ok(Object.entries(iso).every(([k, v]) => /^[A-Z]{3}$/.test(k) && /^\d{3}$/.test(v)));
});

test('tempo: 60 fps frame maps to 30 fps beats', async () => {
  const {BASE_FPS} = await import('../math.ts');
  assert.equal(BASE_FPS, 30);
  assert.equal((120 * BASE_FPS) / 60, 60);
});
