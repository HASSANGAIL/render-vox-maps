# Motion scenes (22 Dec 2026)

Hassan on the Netherlands video: "it feels like a picture we talk over or write on; I want motion and a change of form".
Measured (`tools/vox/motioncheck.py`): 65 of its 79 seconds did not move at all, 16 seconds in one stretch. Causes: 14 of
the 15 map scenes had `zoom: [1, 1]`, six scenes in a row used one plate, and the film check only looked at scenes
that had a camera move. A motion scene acts the sentence out, full frame; the map is one shot among others.

```json
"scene": {"type": "motion",
  "shots": [
    {"kind": "storm", "date": "1953", "dateOn": "nineteen", "breakOn": "flooded"},
    {"kind": "flood", "at": "hundred", "plate": "netherlands-1953", "country": "NLD", "zoom": [1.15, 2.3], "look": [4.12, 51.63],
     "area": [[lon, lat], ...], "breaches": [[lon, lat], ...], "label": {"text": "ZEELAND", "at": [3.8, 51.95]}}],
  "counter": {"to": 1500, "prefix": "OVER ", "unit": "km²", "on": "fifteen", "run": 30},
  "sounds": [{"file": "dike_break", "on": "flooded", "volume": 0.8}]}
```

| Shot | What it shows | Use it for |
|---|---|---|
| `storm` | Village at night behind a dike; whip to the sea; the dike breaks on `breakOn`; a wave covers the frame | A flood, a dam or dike failing |
| `flood` | The wave runs off and leaves the map; water enters at each breach and spreads over real land; night falls | Any area going under water |
| `lights` | One lantern, pull back to exactly `total` lanterns, each goes out as the counter climbs | Deaths. Never tiles, bodies or figures |
| `boats` | The dark lifts; boat after boat crosses the drowned village | Evacuation, people leaving by water |
| `dike`, `depth` | The sea beside lower land in section, day or night; a gauge down to the lowest ground | Heights against sea level |
| `waves`, `ride`, `gates`, `wonders`, `cities`, `oneIn` | Two dated waves and two walls; along a dam; a barrier built while years run; seven wonders; a wall that grows before a city; one light in 100,000 | Netherlands scenes, reusable by data. `wonders` takes `names` + `tagOn` (tags over what is honoured); `oneIn` takes `poly` (only that part of the land lights up) |
| `stage` | The real map as a stage: `cam` flies to a place on its word, `acts` change the land and the sea (`fill`, `blank`, `dots`, `waves`, `wall`, `route`, `label`, `num`, `mark`, `icon`, `still`, `cover`) | Every sentence about where |
| `set` | A full-frame place (`field`, `sea`, `snow`, `mountain`, `town`, `desert`, `room`, `desk`, `space`, `water`) and `items` that act on words: `icon` (any of icons.tsx: drop, walk, fly, swap, cross, leave), `crowd`, `num`, `text`, `shape` (true-scale country), `tower`, `page` (stamp, tear), `calendar`, `tape` (years), `globe`, `clock`, `path`, `arrow`, `fx` | Every sentence that is not about where. No new code needed |
| `warp` | The world map as a sheet: `k` / `bend` stretch it from true size to Mercator on a word, `cam` moves over it | Map projections, "looks bigger than it is" |
| `drift` | Continents apart or joined (`na`, `sa` with `naTo`, `saTo`, `push`) | Plate movement. `lit.region` colours one country alone; a country's name goes only over that country's own colour |
| set items `isle`, `city` | An island village (windows, crack, lava); streets that turn from square to skewed | Volcano village; what a map does to angles |
| on any set item | `along` = moves on a drawn line (a boat on a river); `settle` = a spinning thing comes to rest upright on a word; `shape.dots` = people walk to places inside a country | A boat on a river always uses `along`, never `to` |
| on a `set` shot | `pale` = a lighter field | A film that already holds much mustard |

All fields with their meaning: `src/vox/types.ts` (`StageAct`, `SetItem`). Effects step back to 45 % under spoken words (`duckAt`).

`at`, `breakOn`, `dateOn`, `countOn`, `countEnd`, `counter.on` and `sounds[].on` are spoken words (hyphens as written in
timing.json: "sixty-five"); `npm run lint:motion <id>` stops on a word that is not said.
Drawing parts to build new shots from: `src/vox/motion/kit.tsx` (Water, Wind, Sleet, Cloud, House, Mill, Tree, Fence, Lantern, Boat).

## Rules
1. No second stands still. Something in the picture moves all the time, and the camera never stops dead.
2. Show the event, not its label. If the sentence has a verb, the picture does the verb on that word.
3. The form changes at least every 5 s (side view, map from above, field of lights, boats), not only the text.
4. Cuts are carried by one thing that goes across: the wave, the dark, the lantern. No unrelated cuts.
5. One big number a shot. A number of deaths is counted in lights, in plain type, with its source, then a quiet second.
6. Full-frame shots carry no FIG card; subtitles and one number are the only text.
7. The outline of a flooded (or any counted) area is measured against its number: within 10 %, checked by `lint:motion`.
8. A wide pull-back over hundreds of lights stays under about 4 % a frame, or it strobes. No light-dark swing more than 3 times a second.
9. Palette stays cream, ink, mustard. No music, no church or cross, no women, no bodies.

10. Every hull stands on water in every frame, sea or drawn river: `lint:motion` stops the film otherwise.
11. A building's foot is on the ground line or nearer, never above it; same check.

Check: `python3 -I tools/vox/motioncheck.py out/<id>.mp4 videos/<id> --gate`.
Sounds are made by `tools/vox/make_sfx.py` from filtered noise: nothing to license.

**Facts before voice.** Check every number against an official source before recording: on 22 Dec four lines of the Netherlands film (flooded area, evacuees, what the engineers honoured, who the safety goal covers) and one of the France film (the size of the disputed land: sources give 240,000 to 260,000 km²) had to be recorded and rendered again. When good sources disagree, say what is true under all of them.
