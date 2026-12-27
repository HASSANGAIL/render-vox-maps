# shorts-render

A fixed Remotion template for vertical (1080×1920, 60 fps) Vox-style map explainer Shorts, plus a GitHub Actions workflow that renders one video per run.

Each video is data only: `videos/<id>/video.json` (scenes), `timing.json` (line and word times) and `voice.wav` (narration). Rendering makes no AI calls.

## Render
- Locally: `cd remotion && npm ci && node render-vox.mjs <id>`
- On Actions: push a branch `render/<id>` that holds `videos/<id>/`. The MP4 is kept as an artifact for 30 days and is never committed. Delete the branch after the artifact is collected.
- A small moving preview (360×640) instead of the full film: branch `preview/<id>`. Not run yet.

## Gates
`videos/<id>/gates.json` must sit next to the data. It is written in shorts-studio by `tools/vox/make.sh` (or `gates.py <id>`) after the plan, voice and caption checks, and it closes again when `video.json`, `timing.json` or `voice.wav` changes. Without it no render starts here. A render on your own machine is not locked: run `python3 -I tools/vox/gatecheck.py videos/<id>` first.
Rendering uploads nothing. `gatecheck.py` also stops a film that needs a layout this template does not have. At the render the film's sha256 goes into `film.json`, beside the film check and the gates, in the artifact `check-<id>`.

## Private upload
`upload-private` is started by hand and hands the named films to the owner's n8n, always as private. This repo is public, so a film's words are sent with the start and are not kept here:
```
gh workflow run upload-private.yml -f runs="<run id>" -f ids="film-a" -f posts="$(cat /path/outside/this/repo/posts.json)"
```
```json
{"film-a": {"title": "A title", "description": "Two or three sentences.", "hashtags": ["one", "two", "three"], "narration": "0123456789abcdef"}}
```
`tools/vox/posts.py` in shorts-studio writes this JSON; `narration` says which spoken words the title and description were made for.
Every film is checked before the first upload: its render must have passed the film check and the plan and voice gates, and its words must be for the narration it speaks. Then every film is downloaded, and its file must have the sha256 written at its render; only after that the first one is sent. A film that passes goes up without asking anyone. Making it public waits for the owner's yes on that film, and nothing here can do that.
Before the first run: `N8N_UPLOAD_URL` must point to the owner's n8n workflow that keeps a film private. On 26 Dec 2026 the live one still made every film link-only, whatever is sent here, and this script does not read YouTube back.
The hashtags go on their own line under the description. If a title, description or hashtag list is missing or empty for one film, or a film is not in the runs, it says which and uploads nothing. A film that n8n refuses is marked FAILED and its file stays.
Tests: `python3 -I tools/upload/test_upload.py`

Template docs: [docs/TEMPLATE.md](docs/TEMPLATE.md).

## Licences
Code: MIT. Fonts: SIL OFL (`remotion/public/fonts/OFL-*.txt`). Sound effects: MIT (`remotion/public/sfx/LICENSE-sfx-MIT`). Map data: Natural Earth (public domain) via `world-atlas` (ISC).
