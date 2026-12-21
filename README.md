# shorts-render

A fixed Remotion template for vertical (1080×1920, 60 fps) Vox-style map explainer Shorts, plus a GitHub Actions workflow that renders one video per run.

Each video is data only: `videos/<id>/video.json` (scenes), `timing.json` (line and word times) and `voice.wav` (narration). Rendering makes no AI calls.

## Render
- Locally: `cd remotion && npm ci && node render-vox.mjs <id>`
- On Actions: push a branch `render/<id>` that holds `videos/<id>/`. The MP4 is uploaded as a one-day artifact and is never committed. Delete the branch after the artifact is collected.

Template docs: [docs/TEMPLATE.md](docs/TEMPLATE.md).

## Licences
Code: MIT. Fonts: SIL OFL (`remotion/public/fonts/OFL-*.txt`). Sound effects: MIT (`remotion/public/sfx/LICENSE-sfx-MIT`). Map data: Natural Earth (public domain) via `world-atlas` (ISC).
