#!/usr/bin/env python3
"""Paint each plate of a video in the approved engraved paper-map look (docs/vox-template/STYLE-paper-map.md).
No AI calls. Reads remotion/public/videos/<id>/plates/<plate>.json (from remotion/scripts/export-plates.mjs) and
writes <plate>.jpg next to it, covering the plate's clip box at S image pixels per plate pixel.
  python3 tools/vox/plates.py <video-id>
Needs numpy, pillow, scipy and the fonts in remotion/public/fonts."""
import glob, json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from landmarks import landmarks

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONTS = f"{ROOT}/remotion/public/fonts"
PAPER = np.array([233, 230, 222], np.float32); INK = np.array([46, 42, 38], np.float32)
LAND = np.array([246, 241, 229], np.float32); SEA_NEAR = np.array([152, 142, 118], np.float32); SEA_FAR = np.array([170, 161, 138], np.float32)  # land is always the lightest tone, sea always mid and lined
MUSTARD = np.array([214, 160, 42], np.float32); HATCH = np.array([120, 80, 10], np.float32)
Image.MAX_IMAGE_PIXELS = None

def rings(d):
    out = []
    for sub in re.split(r"(?=M)", d or ""):
        nums = re.findall(r"-?\d+(?:\.\d+)?(?:e-?\d+)?", sub)
        if len(nums) >= 4:
            v = np.array(nums, np.float64).reshape(-1, 2); out.append((v, sub.rstrip().endswith("Z")))
    return out

def noise(h, w, scale, octaves, seed):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1
    for _ in range(octaves):
        s = max(1, int(scale)); g = r.random((h // s + 2, w // s + 2)).astype(np.float32)
        out += amp * np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w + 2 * s, h + 2 * s), Image.BICUBIC), np.float32)[:h, :w] / 255
        amp *= .5; scale /= 2
    return (out - out.min()) / (out.max() - out.min() + 1e-6)

def scale(P): return min(3.0, max(1.2, max(1.0, P["zMax"]) * 1.05)) * float(os.environ.get("PLATE_SCALE", "1"))  # image px per plate px; 2 for 4K renders

def paint(path):
    P = json.load(open(path)); c = P["clip"]; S = scale(P)
    k = S / max(0.5, P["zRef"])            # image px per screen px at the plate's typical zoom
    W = int((c["x1"] - c["x0"]) * S); H = int((c["y1"] - c["y0"]) * S)
    tf = lambda v: [((x - c["x0"]) * S, (y - c["y0"]) * S) for x, y in v]
    def fill(d):
        im = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(im)
        for v, _ in rings(d):
            if len(v) > 2: dr.polygon(tf(v), fill=255)
        return np.asarray(im, np.float32) / 255
    def stroke(d, w, closed=True):
        im = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(im)
        for v, z in rings(d):
            pts = tf(v)
            if z and closed: pts = pts + [pts[0]]
            if len(pts) > 1: dr.line(pts, fill=255, width=max(1, int(round(w))), joint="curve")
        return np.asarray(im, np.float32) / 255
    land = fill(P["land"]); lakes = fill(P["lakes"])
    river = np.zeros((H, W), np.float32)
    if P["water"]:
        im = Image.new("L", (W, H), 0); dr = ImageDraw.Draw(im)
        for wv in P["water"]:
            for v, _ in rings(wv["d"]): dr.line(tf(v), fill=255, width=max(2, int(wv["width"] * S * (1.6 if wv["width"] > 8 else 1))), joint="curve")
        river = np.asarray(im, np.float32) / 255
    city = bool(P["seeds"]) and any(wv["width"] > 8 for wv in P["water"])                        # city scale: coarse coasts lie, so all land but the river
    if land.mean() < 0.01 and river.sum() > 0: land = np.ones_like(land)
    landm = np.clip(land - lakes - river, 0, 1)
    focus = np.zeros((H, W), np.float32)
    for d in P["focus"]: focus = np.maximum(focus, fill(d))
    if (city or focus.sum() < 1) and P["seeds"]:
        focus = np.zeros((H, W), np.float32)                                    # region too big for this plate: flood from pins inside it
        lab, _ = nd.label(landm > 0.5)
        for x, y in P["seeds"]:
            xi, yi = int((x - c["x0"]) * S), int((y - c["y0"]) * S)
            if 0 <= xi < W and 0 <= yi < H and lab[yi, xi]: focus = np.maximum(focus, (lab == lab[yi, xi]).astype(np.float32))
    focus *= landm
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    water = landm < 0.5
    dw = nd.distance_transform_edt(water)
    near = np.exp(-dw / (70 * k))[..., None]                                   # the sea is deepest at the coast, so the land stands out of it
    img = np.where(water[..., None], SEA_NEAR * near + SEA_FAR * (1 - near), np.broadcast_to(LAND, (H, W, 3))).astype(np.float32)
    img *= (0.965 + 0.05 * noise(H, W, 30 * k, 4, 1))[..., None]
    img *= (0.985 + 0.03 * noise(H, W, 3 * k, 1, 2))[..., None]
    # The open sea is level lines, the coast is rings, and the two only cross-fade. Until 25 Dec 2026 one bent into the other, which
    # crowded the lines beside every coast until they merged and shimmered in motion, and left black wedges in the open sea.
    F = nd.gaussian_filter1d(ys + 1.6 * k * np.sin(xs / (67 * k) + ys / (233 * k)), 1.2 * k, axis=1)
    ph = np.abs(((F / (17 * k)) % 1) - 0.5) * 2
    ring = np.abs(((dw - 9.5 * k) / (13 * k)) % 1 - 0.5) * 2; open_sea = np.clip((dw - 46 * k) / (30 * k), 0, 1)
    over = lambda img, col, m, a: img * (1 - np.clip(m * a, 0, 1)[..., None]) + col * np.clip(m * a, 0, 1)[..., None]
    img = over(img, INK, np.clip((ph - 0.78) / 0.2, 0, 1) * water * open_sea, 0.68)
    img = over(img, INK, np.clip((ring - 0.74) / 0.2, 0, 1) * water * (dw > 16 * k) * np.clip((70 * k - dw) / (44 * k), 0, 1), 0.6)
    img = over(img, LAND, (dw <= 6.5 * k) * water, 0.95)                                    # surf: a clean light band, then one ring
    img = over(img, INK, np.exp(-((dw - 9.5 * k) ** 2) / (1.6 * k * k)) * water, 0.7)
    mus = np.broadcast_to(MUSTARD, (H, W, 3)) * (0.93 + 0.1 * noise(H, W, 20 * k, 3, 5))[..., None]
    img = img * (1 - focus[..., None]) + mus * focus[..., None]
    hatch = ((np.sin((xs + ys) * 0.9 / k) > 0.86) | (np.sin((xs - ys) * 0.9 / k) > 0.86)).astype(np.float32)
    img = over(img, HATCH, hatch * focus, 0.28)
    # graticule, dashed
    gl = Image.new("L", (W, H), 0); gd = ImageDraw.Draw(gl); dash = 9 * k
    for ln in P["grat"]:
        pts = tf(ln); acc = 0.0
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            L = math.hypot(x1 - x0, y1 - y0); t = 0.0
            while t < L:
                seg = max(0.5, min(dash - (acc % dash), L - t)); on = int(acc // dash) % 2 == 0
                if on: gd.line([(x0 + (x1 - x0) * t / L, y0 + (y1 - y0) * t / L), (x0 + (x1 - x0) * (t + seg) / L, y0 + (y1 - y0) * (t + seg) / L)], fill=255, width=max(1, int(2 * k)))
                t += seg; acc += seg
    img = over(img, INK, np.asarray(gl, np.float32) / 255, 0.32)
    adm = stroke(P["admin"], 1.6 * k, closed=False)
    img = over(img, INK, adm * focus * (np.sin(xs * 0.6 / k) * np.sin(ys * 0.6 / k) > 0.2), 0.8)
    bor = stroke(P["borders"], 2 * k, closed=False)
    img = over(img, INK, bor * (np.sin((xs + ys * 0.7) * 0.32 / k) > -0.1) * landm, 0.85)
    dl = nd.distance_transform_edt(landm > 0.5)
    img = over(img, INK, ((dl > 0) & (dl <= 3.8 * k)).astype(np.float32), 0.97)
    out = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(out)
    placed = []  # label boxes already drawn: a label that touches one, or sits on land, is dropped
    for txt, q in sorted(P["labels"], key=lambda l: -len(l[0]) if "OCEAN" in l[0].upper() else len(l[0])):
        if not q: continue
        ital = txt.isupper() is False or "OCEAN" in txt or "SEA" in txt.upper()
        f = ImageFont.truetype(f"{FONTS}/LibreCaslonText-Italic.woff", int(38 * k)); sp = 6 * k
        x, y = (q[0] - c["x0"]) * S, (q[1] - c["y0"]) * S; tw = sum(dr.textlength(ch, font=f) + sp for ch in txt) - sp; cx = x - tw / 2
        bx = (cx - 14 * k, y - 30 * k, cx + tw + 14 * k, y + 30 * k)
        if bx[0] < 0 or bx[2] > W or bx[1] < 0 or bx[3] > H: continue
        if any(not (bx[2] < b[0] or bx[0] > b[2] or bx[3] < b[1] or bx[1] > b[3]) for b in placed): continue
        sub = landm[int(bx[1]):int(bx[3]), int(bx[0]):int(bx[2])]
        if sub.size and float(sub.mean()) > P.get("landMax", 0.25): continue
        placed.append(bx)
        for ch in txt: dr.text((cx, y), ch, font=f, fill=tuple(int(v) for v in INK), anchor="lm"); cx += dr.textlength(ch, font=f) + sp
    dst = path[:-5] + ".jpg"; out.save(dst, quality=95, subsampling=0, optimize=True)
    print(f"{os.path.basename(dst)} {W}x{H} S={S:.2f} k={k:.2f}")
    return {"href": os.path.relpath(dst, f"{ROOT}/remotion/public"), "x": c["x0"], "y": c["y0"], "w": c["x1"] - c["x0"], "h": c["y1"] - c["y0"]}

if __name__ == "__main__":
    vid = sys.argv[1]
    index = {}
    for p in sorted(glob.glob(f"{ROOT}/remotion/public/videos/{vid}/plates/*.json")):
        if p.endswith("index.json"): continue
        name = os.path.basename(p)[:-5]; index[name] = paint(p) if os.environ.get("MARKS_ONLY") != "1" else json.load(open(f"{os.path.dirname(p)}/index.json"))[name]
        det = landmarks(json.load(open(p)), rings); index[name].pop("ink", None); index[name].pop("land", None)
        if det: index[name]["land"] = det; print(f"        {len(json.dumps(det)) // 1024} KB")
    json.dump(index, open(f"{ROOT}/remotion/public/videos/{vid}/plates/index.json", "w"), indent=1)
