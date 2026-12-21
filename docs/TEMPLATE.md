# Vox map Short: the Remotion template

One fixed composition, `VoxShort`, turns a small data file and a narration into a 1080 × 1920, 60 fps map explainer (motion is authored in 30 fps beats, so any fps keeps the same timing). A new video needs no code and no AI call: write `video.json`, run the narrator, render.

## Render

```bash
cd remotion
node render-vox.mjs 01-canada-further-south                     # -> out3/vox/01-canada-further-south.mp4
node render-vox.mjs 01-canada-further-south --still 45,400,900  # -> out3/vox/stills/<id>/f00045.png ...
node render-vox.mjs 01-canada-further-south --no-voice          # silent check render
npm test && npm run typecheck
```

`render-vox.mjs <id>` reads `videos/<id>/video.json` and `timing.json`, copies `voice.wav` to `remotion/public/videos/<id>/`, and runs `npx remotion render src/index.ts VoxShort ../out3/vox/<id>.mp4 --props=<tmp json>`. Options: `--concurrency N` (default: one tab per core, at most 8), `--out <file>`, `--scale 0.5`. Set `CHROME=/path/to/chrome` to use your own browser (`--browser-executable`).

Rendering needs Remotion's headless browser (`npx remotion browser ensure`, downloaded from `remotion.media`) or a Chrome given through `CHROME`.

## Files

| File | What it holds |
|---|---|
| `remotion/render-vox.mjs` | The one command: data in, MP4 or stills out |
| `remotion/src/Root.tsx` | Registers `VoxShort` (duration from `timing.duration`) |
| `src/vox/VoxShort.tsx` | The composition: scenes as hard-cut sequences, captions, voice, sound effects |
| `src/vox/model.ts` | Builds everything once per video: scene spans, plates, plans, caption pages |
| `src/vox/timeline.ts` | Scene start and length in frames, from `timing.json` |
| `src/vox/plan.ts` | Per scene: plate, pins (own and carried), route, latitude line, camera |
| `src/vox/geo/plate.ts` | Plate frame from pins and regions, projection choice, fitting |
| `src/vox/geo/plates.ts` | Named plates (`world`, `europe`, `antarctica`, `globe`, …) |
| `src/vox/geo/build.ts` | Projects land, borders, lakes, rivers and regions once per plate |
| `src/vox/geo/iso3.json` | Full ISO3 → numeric table (249 codes) |
| `src/vox/geo/lakes.json`, `rivers.json` | Compact Natural Earth data, made by `scripts/build-geo.mjs` |
| `src/vox/geo/extra-water.ts` | Hand-drawn water missing from Natural Earth (Detroit River) |
| `src/vox/MapScene.tsx` | The map scene: camera, regions, pins, labels, route, latitude line |
| `src/vox/camera.ts`, `labels.ts` | Camera maths; label placement without overlaps |
| `src/vox/Headline.tsx`, `Counter.tsx`, `Stamp.tsx`, `EndCard.tsx`, `Captions.tsx`, `Grain.tsx` | The on-screen parts |
| `src/vox/format.ts`, `captions.ts`, `headline.ts` | Counter text, caption paging, headline splitting |
| `src/vox/theme.ts` | Colours, safe zone, layout positions, fonts, sound-effect names |
| `src/vox/__tests__/helpers.test.ts` | Unit tests for the helpers above |
| `remotion/public/fonts`, `public/sfx` | Inter, JetBrains Mono (OFL) and the sound effects |

## Input

`videos/<id>/video.json`: `{id, title, fps, lines: [{text, scene}]}`, one scene per narration line.
`videos/<id>/timing.json`: `{duration, lines: [{start, end, words: [{w, start, end}]}]}`. Scene *i* runs from `lines[i].start` to `lines[i+1].start`.
`videos/<id>/voice.wav`: the narration.

### Scene `map`

| Field | Effect |
|---|---|
| `plate` | Name of the map view. Scenes with the same name share one map; a new name is a hard cut. Missing: the previous scene's plate, else `world`. |
| `regions: [{id, fill}]` | Fills a country. `id` is ISO3 (`CAN`), a numeric code, an atlas name, or an overseas alias (`GUF`, `HAWAII`, `ALASKA`, …). `fill`: `yellow`, `grey`, `red`. Fades in over 6 frames. Unknown ids are skipped. |
| `pins: [{name, at: [lon, lat], hot, dot}]` | Dot with a label chip. `hot` = yellow. `dot: false` = label only. Pins drop in one after another and stay for later scenes on the same plate. |
| `zoom: [z0, z1]` | Camera zoom over the scene (1 = the plate as fitted). The camera centres on the scene's own pins and glides there from the previous scene. |
| `route: true` | Black arrow drawn through the scene's pins in order. One pin: an arrow pointing down at it. With fewer than two own pins it starts from the dots already standing. No pins: nothing. |
| `latline: true` | Yellow latitude line through the first pin, drawn left to right. |
| `label` | Short tag, e.g. `43.7° N`: at the right end of the latitude line, or under the first pin's name. |
| `counter: {from, to, unit, approx}` | Odometer on a yellow box, rolling for ~70 % of the scene. `≈` when `approx`; decimals only if `to` has them. |
| `stamp` | Word or symbol slammed on at 30 % of the scene, with a short shake. |
| `onscreen` | Headline on a yellow box at the top. `·` breaks the line. Two lines at most; the size fits itself. Shown as written (so `km` stays lower case). |
| `sfx` | `sub_hit`, `pop`, `tick`, `whoosh`, `paper_slide`, `stamp`, `riser`, `map_ping`, `card_drop`, `paper_rustle`, or `null`. Unknown names are silent. |
| `carry: false` *(optional)* | Do not keep pins from earlier scenes on this plate. |

### Scene `end`

`{type: "end", onscreen, sfx}`: full yellow card with the text and our own mark. It whips in over the last map frame; every other change is a hard cut.

### How a plate gets its frame

In this order:

1. `video.plates[name]` *(optional, top level)*: `{bbox: [west, south, east, north], projection, center}`.
2. A fixed named plate (`world`, `world-mercator`, `world-equal-area`, `world-pacific`, `globe`, `antarctica`, `canada-meridian`, …).
3. Two or more pins on the plate, over all its scenes: their box, plus highlighted regions, padded.
4. A named plate from `geo/plates.ts`, widened to hold a lone pin.
5. The regions' main polygons.
6. `world`.

Projection: Mercator by default. A plate taller than 35° of latitude or reaching past 70° uses an azimuthal equal-area projection centred on it, unless a scene on it draws a latitude line (then Mercator, so the line stays straight). Whole-world plates use Natural Earth; `globe` plates are orthographic. Country data is 50m for wide plates and 10m (with rivers) for close ones.

## Fixed layout (px)

Safe zone x 90–990, y 220–1450. Headline top 260. Plate fitted into x 150–930, y 520–1110. Counter centred at y 1195. Captions centred at y 1380, on a black bar so they read on the pale map.

## Add a scene type

1. Add its shape to `Scene` in `src/vox/types.ts`.
2. Add a plan for it in `buildPlans` (`src/vox/plan.ts`), next to `end`.
3. Write the component: every movement is a function of `useCurrentFrame()` with `interpolate()` or `spring()`; no CSS transitions, no `Math.random()`.
4. Render it in the scene switch in `src/vox/VoxShort.tsx`.
5. Add a test for any new helper, and keep unknown or missing fields from crashing.

To add an element to the `map` scene instead (say a photo card), add an optional field to `MapScene` and draw it in `MapScene.tsx`.
