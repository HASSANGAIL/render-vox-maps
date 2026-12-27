#!/usr/bin/env python3
"""Film check for a rendered Vox Short, ported from the vox-hassan skill's filmcheck (same rules). No AI calls.
  python3 tools/vox/filmcheck.py <video.mp4> <videos/<id>> [--report out.json]
Checks: 1080x1920, the video's fps, yuv420p, has sound, length matches timing.json, no blank stretch (0.3 s
without hard edges), a composed first frame, no frozen frame in the middle 70 % of a camera move, sound not
silent. Prints one line per check and FILM CHECK OK / FILM CHECK FAILED: n; exit 1 on failure."""
import json, os, subprocess, sys
import numpy as np

mp4, vdir = sys.argv[1], sys.argv[2]
report = sys.argv[sys.argv.index("--report") + 1] if "--report" in sys.argv else None
video = json.load(open(os.path.join(vdir, "video.json"))); timing = json.load(open(os.path.join(vdir, "timing.json")))
want_fps = int(video.get("fps") or 30); res = []
def say(ok, msg):
    res.append({"ok": bool(ok), "check": msg}); print(("  ok  " if ok else "FAIL  ") + msg)

pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", mp4], capture_output=True, text=True).stdout)
v = next(s for s in pr["streams"] if s["codec_type"] == "video"); a = next((s for s in pr["streams"] if s["codec_type"] == "audio"), None)
n_, d_ = (int(x) for x in v["r_frame_rate"].split("/")); fps = n_ / d_; dur = float(pr["format"]["duration"])
say((v["width"], v["height"]) in ((1080, 1920), (2160, 3840)), f"1080x1920 or its 4K double (got {v['width']}x{v['height']})")
say(abs(fps - want_fps) < 0.01, f"{want_fps} frames a second (got {fps:.2f})")
say(v.get("pix_fmt") == "yuv420p", f"yuv420p (got {v.get('pix_fmt')})")
say(a is not None, "has sound")
say(abs(dur - float(timing["duration"])) < 0.2, f"length {float(timing['duration']):.2f} s (got {dur:.2f})")

W, H = 135, 240
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp4, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8)[: (len(raw) // (W * H)) * W * H].reshape(-1, H, W).astype(np.int16); n = len(fr)
diff = np.r_[np.inf, np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))]
detail = (np.abs(np.diff(fr, axis=2)) > 20).mean(axis=(1, 2)) * 100
run = worst = at = 0
for i in range(n):
    run = run + 1 if detail[i] < 0.05 else 0
    if run > worst: worst, at = run, i
say(worst < 0.3 * fps, "no blank stretch" if worst < 0.3 * fps else f"blank picture for {worst / fps:.2f} s ending at {at / fps:.2f} s")
say(detail[0] >= 0.05, f"first frame is a composed picture (hard edges {detail[0]:.2f} %)")
starts = [l["start"] for l in timing["lines"]] + [float(timing["duration"])]; starts[0] = 0
for i, line in enumerate(video["lines"]):
    z = (line.get("scene") or {}).get("zoom")
    if not z or len(z) < 2 or abs(z[0] - z[1]) < 1e-6: continue
    a0, a1 = starts[i] + 0.15 * (starts[i + 1] - starts[i]), starts[i + 1] - 0.15 * (starts[i + 1] - starts[i])
    seg = diff[int(np.ceil(a0 * fps)): int(a1 * fps) + 1]
    dup = int((seg == 0).sum()); say(dup == 0, f"scene {i + 1} camera move: " + (f"{dup} frozen frame(s) mid-move" if dup else "every frame moves"))
if a is not None:
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", mp4, "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    j = json.loads(err[err.rfind("{"): err.rfind("}") + 1]); say(float(j["input_i"]) > -35, f"the sound is not silent (loudness {j['input_i']} LUFS)")
bad = sum(not r["ok"] for r in res)
print(f"      {os.path.basename(mp4)} {dur:.2f} s, {n} frames, {os.path.getsize(mp4) / 1048576:.1f} MiB, least detail {detail.min():.2f} %")
print(f"FILM CHECK FAILED: {bad}" if bad else "FILM CHECK OK")
if report: json.dump({"ok": not bad, "failed": bad, "checks": res}, open(report, "w"), indent=1)
sys.exit(1 if bad else 0)
