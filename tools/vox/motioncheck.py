#!/usr/bin/env python3
"""Stillness check: how much of the picture really moves, second by second. No AI calls.
  python3 -I tools/vox/motioncheck.py <video.mp4 | frames-dir> <videos/<id>> [--fps 5] [--from 0] [--crop-captions] [--report out.json] [--gate]
Written after Hassan's note of 22 Dec 2026 ("it feels like a picture we talk over"): the old film check passed that
video, because it only looked for frozen frames inside camera moves, and most scenes had no camera move at all.
Captions do not count as motion: the caption band is masked (y 1330-1430 of 1920).
For every second: moved = share of the picture that changed between samples (%). STILL when moved < 1.
Gates (--gate): no STILL stretch of 2 s or more; at most 15 % of seconds STILL; no single picture (same framing) for
more than 6 s (a frame that is still 80 % the same as the frame 6 s before it)."""
import glob, json, os, subprocess, sys
import numpy as np
from PIL import Image
opt = lambda k, d: sys.argv[sys.argv.index("--" + k) + 1] if "--" + k in sys.argv else d
src, vdir = sys.argv[1], sys.argv[2]
fps = float(opt("fps", 5)); t0 = float(opt("from", 0)); W, H = 135, 240
if os.path.isdir(src):
    fr = np.stack([np.asarray(Image.open(p).convert("L").resize((W, H), Image.BILINEAR)) for p in sorted(glob.glob(src + "/*.png"))]).astype(np.int16)
else:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps={fps},scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    fr = np.frombuffer(raw, np.uint8)[: len(raw) // (W * H) * W * H].reshape(-1, H, W).astype(np.int16)
m = np.ones((H, W), bool); m[int(1330 / 8):int(1430 / 8)] = False
step = max(1, round(fps / 5))
fr = fr[::step]; f = fps / step
ch = np.array([0.0] + [(np.abs(b - a)[m] > 10).mean() * 100 for a, b in zip(fr, fr[1:])])
timing = json.load(open(os.path.join(vdir, "timing.json"))); starts = [l["start"] for l in timing["lines"]]; starts[0] = 0
sec = []
n = int(round(f))
for s in range(0, len(fr) // n):
    a = ch[s * n: (s + 1) * n]; t = t0 + s
    cuts = [x for x in starts if t <= x < t + 1]
    body = [v for i, v in enumerate(a) if not any(abs(t + i / f - c) < 0.25 for c in cuts)] or [0]  # the cut itself is not motion
    sec.append({"t": t, "moved": round(float(np.mean(body)), 2), "cut": bool(cuts), "scene": sum(x <= t + 0.01 for x in starts)})
same, run, worst, at = 0, 0, 0, 0
for i, s in enumerate(sec):
    run = run + 1 if s["moved"] < 1 else 0
    if run > worst: worst, at = run, s["t"] + 1
g = int(6 * f)
longest = []
for i in range(g, len(fr)):
    like = 100 - (np.abs(fr[i] - fr[i - g])[m] > 14).mean() * 100
    if like > 80: longest.append(round(t0 + i / f, 1))
still = sum(s["moved"] < 1 for s in sec)
if longest: print("same picture at", longest)
out = {"seconds": len(sec), "still_seconds": still, "still_share": round(100 * still / max(1, len(sec))), "longest_still_s": worst, "longest_still_ends": at,
       "same_picture_6s_share": round(100 * len(longest) / max(1, len(fr) - g)) if len(fr) > g else 0, "median_moved": round(float(np.median([s["moved"] for s in sec])), 2), "per_second": sec}
print(" ".join(f"{s['t']:.0f}:{s['moved']:.1f}{'|' if s['cut'] else ''}" for s in sec))
print(json.dumps({k: v for k, v in out.items() if k != "per_second"}))
if opt("report", None): json.dump(out, open(opt("report", None), "w"), indent=1)
if "--gate" in sys.argv:
    bad = [x for x in (worst >= 2 and f"still for {worst} s ending {at:.0f} s", still > 0.15 * len(sec) and f"{still} of {len(sec)} seconds still", out["same_picture_6s_share"] > 0 and "same picture for over 6 s") if x]
    print("MOTION CHECK " + ("FAILED: " + "; ".join(bad) if bad else "OK")); sys.exit(1 if bad else 0)
