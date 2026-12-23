# shorts-render

A fixed Remotion template for vertical (1080×1920, 60 fps) Vox-style map explainer Shorts, plus a GitHub Actions workflow that renders one video per run.

Each video is data only: `videos/<id>/video.json` (scenes), `timing.json` (line and word times) and `voice.wav` (narration). Rendering makes no AI calls.

## Render
- Locally: `cd remotion && npm ci && node render-vox.mjs <id>`
- On Actions: push a branch `render/<id>` that holds `videos/<id>/`. The MP4 is uploaded as a one-day artifact and is never committed. Delete the branch after the artifact is collected.

## Private upload
`upload-private` is started by hand and hands the named films to the owner's n8n, always as private. This repo is public, so a film's words are sent with the start and are not kept here:
```
gh workflow run upload-private.yml -f runs="<run id>" -f ids="film-a" -f posts="$(cat /path/outside/this/repo/posts.json)"
```
```json
{"film-a": {"title": "A title", "description": "Two or three sentences.", "hashtags": ["one", "two", "three"]}}
```
The hashtags go on their own line under the description. If a title, description or hashtag list is missing or empty for one film, or a film is not in the runs, it says which and uploads nothing. A film that n8n refuses is marked FAILED and its file stays.
Tests: `python3 -I tools/upload/test_upload.py`

Template docs: [docs/TEMPLATE.md](docs/TEMPLATE.md).

## Licences
Code: MIT. Fonts: SIL OFL (`remotion/public/fonts/OFL-*.txt`). Sound effects: MIT (`remotion/public/sfx/LICENSE-sfx-MIT`). Map data: Natural Earth (public domain) via `world-atlas` (ISC).
