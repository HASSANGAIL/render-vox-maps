#!/usr/bin/env python3
"""Can a viewer tell sea from land at a glance? Checks every painted map plate of a video, before a render.
  python3 tools/vox/seacheck.py <video-id> [plates dir]     exit 1 on a failure
Why: Hassan on the Netherlands film (22 Dec 2026): "I don't know where the sea is on the map and where the land is".
Four rules, measured on the plate shrunk to phone size (so thin lines count only as the tone they make):
  1. plain land and sea differ by 30+ points of lightness (L*); mustard land and sea by 30+ points of colour (dE)
  2. land is the lighter one, on every plate (the viewer learns it once)
  3. the sea is named somewhere in the film (a map label with "sea": true, a sea name on a flood shot, or seaLabels)
  4. no colour a country can be filled with is the tone of the sea (22 Dec: Spain and Brazil were filled with it)"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
from landmarks import wet
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
Image.MAX_IMAGE_PIXELS = None

def lab(rgb):
    v = np.asarray(rgb, np.float64) / 255; v = np.where(v > .04045, ((v + .055) / 1.055) ** 2.4, v / 12.92)
    x = v @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / np.array([.95047, 1, 1.08883])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def rings_of(d):
    for sub in re.split(r"(?=M)", d or ""):
        n = re.findall(r"-?\d+(?:\.\d+)?(?:e-?\d+)?", sub)
        if len(n) >= 6: yield np.array(n, float).reshape(-1, 2).tolist(), True

def mask(P, keys, size):
    c = P["clip"]; k = size[0] / (c["x1"] - c["x0"]); im = Image.new("L", size, 0); dr = ImageDraw.Draw(im)
    for d in keys:
        for sub in re.split(r"(?=M)", d or ""):
            n = re.findall(r"-?\d+(?:\.\d+)?(?:e-?\d+)?", sub)
            if len(n) >= 6: v = np.array(n, float).reshape(-1, 2); dr.polygon([((x - c["x0"]) * k, (y - c["y0"]) * k) for x, y in v], fill=255)
    return np.asarray(im) > 127

def main(vid, folder=None):
    folder = folder or f"{ROOT}/remotion/public/videos/{vid}/plates"; bad = []
    video = json.load(open(f"{ROOT}/videos/{vid}/video.json")); seen_sea = False
    shots = [s for l in video["lines"] for s in (l.get("scene") or {}).get("shots", [])]
    IDX, drawn = json.load(open(f"{folder}/index.json")), 0
    day = {s.get("plate") for s in shots if not s.get("night")}; allp = {s.get("plate") for s in shots}
    for name in sorted(f[:-4] for f in os.listdir(folder) if f.endswith(".jpg")):
        if name in allp and name not in day: print(f"  - {name}: night shots only, drawn without the sheet"); continue
        P = json.load(open(f"{folder}/{name}.json")); W = 300; H = round(W * (P["clip"]["y1"] - P["clip"]["y0"]) / (P["clip"]["x1"] - P["clip"]["x0"]))
        P["land_marks"] = (IDX.get(name) or {}).get("land"); w, n = wet(P, rings_of); drawn += n
        if w: bad.append(f"{name}: {len(w)} land drawings stand in the water: " + ", ".join(f"{q[0]} at {q[1]:.0f},{q[2]:.0f}" for q in w[:4]))
        img = lab(np.asarray(Image.open(f"{folder}/{name}.jpg").convert("RGB").resize((W, H), Image.BOX)))
        land = mask(P, [P["land"]], (W, H)) & ~mask(P, [P["lakes"]], (W, H)); hot = mask(P, P["focus"], (W, H)) & land; sea, plain = ~land, land & ~hot
        if sea.mean() < .04 or land.mean() < .02: print(f"  - {name}: one kind only, nothing to tell apart"); continue
        seen_sea = True; s = np.median(img[sea], 0); txt = []
        if plain.mean() > .01:
            dl = np.median(img[plain], 0)[0] - s[0]; txt.append(f"land is {dl:.0f} lighter")
            if dl < 30: bad.append(f"{name}: plain land and sea are only {dl:.0f} points of lightness apart (30 needed, land lighter)")
        if hot.mean() > .01:
            de = float(np.linalg.norm(np.median(img[hot], 0) - s)); txt.append(f"mustard is {de:.0f} away")
            if de < 30: bad.append(f"{name}: the mustard country and the sea are only {de:.0f} apart (30 needed)")
        print(f"  - {name}: {', '.join(txt)}")
    src, theme = open(f"{ROOT}/remotion/src/vox/motion/Stage.tsx").read(), open(f"{ROOT}/remotion/src/vox/theme.ts").read()
    hexes = lambda t: {k: tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) for k, v in re.findall(r"(\w+): '#([0-9A-Fa-f]{6})'", t)}
    pal = hexes(theme); cols = {**{k: pal[v] for k, v in re.findall(r"(\w+): PAPER\.(\w+)", re.search(r"const LAND.*", src).group()) if v in pal}, **hexes(re.search(r"const LAND.*", src).group())}
    used = {a.get("color") or "mustard" for s in shots for a in s.get("acts", []) if a.get("do") == "fill" and not a.get("water")}
    for c in sorted(used & set(cols)):
        de = float(np.linalg.norm(lab(cols[c]) - lab(pal["sea"])))
        if de < 25: bad.append(f"countries filled {c} are only {de:.0f} from the colour of the sea (25 needed)")
    named = bool(video.get("seaLabels")) or any(a.get("sea") for s in shots for a in s.get("acts", []) if a.get("do") == "label") or any(n.get("sea") for s in shots for n in s.get("names", []))
    if seen_sea and any(s.get("kind") in ("stage", "flood") for s in shots) and not named: bad.append("the sea is never named on a map")
    print(f"{vid}: {'FAIL' if bad else 'sea and land read apart'}, {drawn} land drawings"); [print("  x", b) for b in bad]
    return not bad

if __name__ == "__main__": sys.exit(0 if main(*sys.argv[1:3]) else 1)
