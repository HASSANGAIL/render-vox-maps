#!/usr/bin/env python3
"""Frame check for a rendered Vox Short. No AI calls.
  python3 tools/vox/checksheet.py <video.mp4> <videos/<id>> <out-dir>
Writes contact.png (one frame every 2 s, time under each) and counter-<scene>.png
(16 frames across each counting scene, in order, so a jump or a stall shows)."""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw

mp4, vdir, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
video = json.load(open(os.path.join(vdir, "video.json"))); timing = json.load(open(os.path.join(vdir, "timing.json")))
dur = float(timing["duration"]); fps = int(video.get("fps") or 30)

def grab(t, w=270):
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.4f}", "-i", mp4, "-frames:v", "1", f.name], check=True)
        im = Image.open(f.name).convert("RGB"); im.load()
    return im.resize((w, int(w * im.height / im.width)))

def sheet(frames, labels, cols, name):
    w, h = frames[0].size; rows = (len(frames) + cols - 1) // cols
    s = Image.new("RGB", (cols * w, rows * (h + 26)), "white"); d = ImageDraw.Draw(s)
    for i, (im, lab) in enumerate(zip(frames, labels)):
        x, y = (i % cols) * w, (i // cols) * (h + 26); s.paste(im, (x, y)); d.text((x + 6, y + h + 6), lab, fill="black")
    s.save(os.path.join(out, name)); print(name, s.size)

ts = [t for t in [i * 2.0 for i in range(int(dur // 2) + 1)] if t < dur - 0.05]
sheet([grab(t) for t in ts], [f"{t:.0f}s" for t in ts], 8, "contact.png")
starts = [l["start"] for l in timing["lines"]] + [dur]
for i, line in enumerate(video["lines"]):
    sc = line.get("scene") or {}
    if not sc.get("counter"): continue
    a, b = starts[i], starts[i + 1]
    # the count runs from ~0.2 s in to ~70 % of the scene; sample it at 16 evenly spaced frames
    t0, t1 = a + 0.2, a + (b - a) * 0.72
    tt = [t0 + (t1 - t0) * k / 15 for k in range(16)]
    tt = [round(t * fps) / fps + 0.5 / fps for t in tt]
    sheet([grab(t, 360) for t in tt], [f"{t:.3f}s f{int(t * fps)}" for t in tt], 8, f"counter-{i + 1:02d}.png")
