"""The land of a plate, engraved like the sea: hachures down the real slopes (so ranges run where they run and flat land
stays flat), forests as grouped small tree-tops where the forest is, sand as fine dots, rivers thin and in place, the largest
towns as small marks. Called by plates.py. Returns pen strokes in plate px, cut into squares so that a frame draws only what it shows;
src/vox/motion/Land.tsx lays them over the country colours.
Heights: Terrain Tiles on AWS (Mapzen/Tilezen; SRTM, GMTED2010, ETOPO1 and others). Forest: ESA WorldCover 2021 (CC BY 4.0).
Rivers, towns, deserts: Natural Earth (public domain)."""
import math, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import contourpy

HERE = os.path.dirname(os.path.abspath(__file__)); DEM = os.environ.get("DEM_CACHE", os.path.expanduser("~/dem")); INK = (46, 42, 38)
THR = {0: 3, 1: 3, 2: 7, 3: 14, 4: 26, 5: 44, 6: 70, 7: 110, 8: 170, 9: 240, 10: 340}          # px per degree on screen at which a river of this rank comes in
_forest = None

def heights(lon, lat, res):
    """metres above the sea at each lon/lat; res = degrees per sample wanted"""
    Z = int(min(12, max(2, math.ceil(math.log2(360 / 256 / res))))); n = 2 ** Z
    la = np.clip(np.nan_to_num(lat), -85, 85); X = ((np.nan_to_num(lon) + 180) % 360) / 360 * n; Y = (1 - np.arcsinh(np.tan(np.radians(la))) / np.pi) / 2 * n
    want = sorted({(int(a), int(b)) for a, b in zip(np.floor(X).ravel()[::7], np.floor(Y).ravel()[::7])}); want = sorted({((a + i) % n, b + j) for a, b in want for i in (-1, 0, 1) for j in (-1, 0, 1) if 0 <= b + j < n})
    def get(t):
        p = f"{DEM}/{Z}-{t[0]}-{t[1]}.png"
        if not os.path.exists(p):
            os.makedirs(DEM, exist_ok=True); d = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png", timeout=40).read(); open(p, "wb").write(d)
        a = np.asarray(Image.open(p).convert("RGB"), np.float32); return t, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    out = np.zeros(X.shape, np.float32); fx, fy = X * 256 - .5, Y * 256 - .5
    with ThreadPoolExecutor(12) as ex: tiles = dict(ex.map(get, want))
    def at(ix, iy):
        ix %= n * 256; iy = np.clip(iy, 0, n * 256 - 1); r = np.zeros(ix.shape, np.float32); tx, ty = ix // 256, iy // 256
        for (a, b), v in tiles.items():
            m = (tx == a) & (ty == b)
            if m.any(): r[m] = v[iy[m] % 256, ix[m] % 256]
        return r
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int); u, w = fx - x0, fy - y0
    return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w

def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

def noise(h, w, s, seed):
    r = np.random.default_rng(seed); s = max(2, s); g = r.random((int(h / s) + 4, int(w / s) + 4)); yy, xx = np.mgrid[0:h, 0:w] / s + 1
    return nd.map_coordinates(g, [yy, xx], order=3, mode="nearest")

def engrave(P, rings, zr):
    """the pen strokes for a camera around zoom zr"""
    global _forest
    D = P.get("detail")
    c = P["clip"]; w, h = c["x1"] - c["x0"], c["y1"] - c["y0"]
    q = 2.0; gs = zr / q; GW, GH = int(w * gs), int(h * gs)                                                               # working grid: one cell = q screen px
    def raster(polys, line=0):
        im = Image.new("L", (GW * 2, GH * 2), 0); dr = ImageDraw.Draw(im)
        for v in polys:
            t = [((x - c["x0"]) * gs * 2, (y - c["y0"]) * gs * 2) for x, y in v]
            if line and len(t) > 1: dr.line(t, fill=255, width=line)
            elif not line and len(t) > 2: dr.polygon(t, fill=255)
        return np.asarray(im.resize((GW, GH), Image.BOX), np.float32) / 255
    R = lambda d: [v for v, _ in rings(d)]
    land = (raster(R(P["land"])) > .5) & (raster(R(P["lakes"])) < .3); edge = nd.distance_transform_edt(land) * q               # all distances in screen px
    off = lambda m: nd.distance_transform_edt(m < .02) * q
    ppd = D["ppd"]
    riv = [(max(0.0, THR[min(10, a)] / ppd), v) for a, v in D["rivers"]]
    bord = off(raster(R(P["borders"]), 2)); rl = off(raster([v for t, v in riv if t <= zr], 2))
    # where on earth each cell is
    G = P["ll"]; ll = np.array([a or (np.nan, np.nan) for a in G["at"]], np.float64).reshape(G["ny"], G["nx"], 2); lo, la = np.radians(ll[..., 0]), np.radians(ll[..., 1])
    yy, xx = np.mgrid[0:GH, 0:GW]; ii = [yy / (GH - 1) * (G["ny"] - 1), xx / (GW - 1) * (G["nx"] - 1)]
    ex, ey, ez = [nd.map_coordinates(v, ii, order=1) for v in (np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la))]
    lon, lat = np.degrees(np.arctan2(ey, ex)), np.degrees(np.arctan2(ez, np.hypot(ex, ey))); ok = np.isfinite(lon); land &= ok
    mpp = 111320 / (ppd * zr); hh = np.maximum(0, heights(lon, lat, q / (ppd * zr)))
    # hachures: rows of strokes down the slope, from one height line toward the next
    hs = nd.gaussian_filter(hh, 4 / q); mean = nd.gaussian_filter(hh, 16 / q); rough = np.sqrt(np.maximum(0, nd.gaussian_filter((nd.gaussian_filter(hh, 1.5 / q) - mean) ** 2, 13 / q)))
    floor = min(140, max(20, 38 * (mpp / 445) ** .45)); t = smooth((rough / floor - 1) / 2.6) * land
    gy, gx = np.gradient(hs, q); sl = np.hypot(gx, gy); strong = sl[(t > .5)]
    rng = np.random.default_rng(11); CELL = 60; cells = {}
    n1 = lambda v: f"{v:.1f}".rstrip("0").rstrip(".") if abs(v) >= .05 else "0"
    def pen(kind, x, y, d):                                                                                                     # one stroke: starts at x, y (screen px), d(scale) is the rest in relative plate px
        X, Y = x / zr + c["x0"], y / zr + c["y0"]; g = cells.setdefault(f"{int((X - c['x0']) // CELL)},{int((Y - c['y0']) // CELL)}", {}); g.setdefault(kind, []).append(f"M{n1(X)} {n1(Y)}{d}")
    rel = lambda pts: "l" + " ".join(f"{n1((b[0] - a[0]) / zr)} {n1((b[1] - a[1]) / zr)}" for a, b in zip(pts, pts[1:]))
    clear = (edge > 7) & (bord > 6) & (rl > 6) & ok
    count = 0
    if strong.size > 200:
        ref = float(np.percentile(strong, 60)); step = ref * 10.5; gen = contourpy.contour_generator(z=hs); top = float(hs[land].max())
        def smp(a, x, y):
            i, j = min(GH - 1, max(0, int(y / q))), min(GW - 1, max(0, int(x / q))); return a[i, j]
        lev = step * .5
        while lev < top:
            for line in gen.lines(lev):
                p = line * q; d = np.hypot(*np.diff(p, axis=0).T); s = np.concatenate([[0], np.cumsum(d)])
                if s[-1] < 14: continue
                at = np.arange(rng.uniform(0, 3), s[-1], 4.4); at = at + rng.uniform(-.45, .45, len(at)); X, Y = np.interp(at, s, p[:, 0]), np.interp(at, s, p[:, 1])
                for x, y in zip(X, Y):
                    a = smp(t, x, y)
                    if a < .13 or not smp(clear, x, y): continue
                    g0, g1, m = smp(gx, x, y), smp(gy, x, y), smp(sl, x, y)
                    if m < ref * .22: continue
                    n = min(13, max(5, step / m * .9)); pts = [(x, y)]; cx, cy = x, y
                    for _ in range(4):
                        e, f, mm = smp(gx, cx, cy), smp(gy, cx, cy), smp(sl, cx, cy)
                        if mm < 1e-6: break
                        cx -= e / mm * n / 4; cy -= f / mm * n / 4
                        if not smp(clear, cx, cy): break
                        pts.append((cx, cy))
                    if len(pts) < 3: continue
                    shade = .5 + .5 * (-(g0 * .64 + g1 * .77) / m)                                                                # light from the north-west: the far slope is darker
                    wd = .5 + 1.9 * a * min(1.3, m / ref) * (.25 + .95 * shade); pen("h0", x, y, rel([pts[0], pts[len(pts) // 2], pts[-1]])); count += 1
                    if wd > .95: pen("h1" if wd < 1.6 else "h2", x, y, rel([pts[0], pts[max(1, len(pts) * 3 // 5)]]))            # the pen presses at the top of the slope and lifts at its foot
            lev += step
    # forests: small tree-tops standing in groups, in rows, where the forest really is and the ground is not steep
    if _forest is None: _forest = np.load(f"{HERE}/land/forest.npz")["tree"].astype(np.float32) / 255
    fy, fx = (90 - np.nan_to_num(lat)) * 20 - .5, (np.nan_to_num(lon) + 180) * 20 - .5; F = nd.map_coordinates(_forest, [fy, fx], order=1, mode="wrap")
    F = nd.gaussian_filter(F, 5 / q) * land; dry = nd.gaussian_filter(raster(D["deserts"]), 8 / q) * land
    grp = noise(GH, GW, 62 / q, 5) * .75 + noise(GH, GW, 17 / q, 6) * .25; trees = 0
    wood = (F > .34) & (grp + np.minimum(0, F - .6) * .5 > .6) & (t < .12) & (edge > 12) & (bord > 9) & (rl > 9) & ok; y, row = 8.0, 0
    tw, th = GW * q, GH * q
    while y < th:
        x = 6.0 * (row % 2) + 3
        while x < tw:
            a, b = x + rng.uniform(-3.4, 3.4), y + rng.uniform(-2.2, 2.2); i, j = min(GH - 1, int(b / q)), min(GW - 1, int(a / q))
            if wood[i, j]:
                r = rng.uniform(3.7, 4.8); v = n1(r / zr); pen("tree", a - r * .8, b + r * .55, f"a{v} {n1(r * 1.15 / zr)} 0 1 1 {n1(1.6 * r / zr)} 0m{n1(-.9 * r / zr)} 0v{n1(.55 * r / zr)}m{n1(.45 * r / zr)} {n1(-1.5 * r / zr)}l{n1(.1 * r / zr)} {n1(.9 * r / zr)}"); trees += 1
            x += 15
        y += 10.5; row += 1
    # sand: fine dots in drifts
    sand = (dry > .5) & (t < .1) & (grp > .5) & (edge > 10) & (bord > 6) & ok
    for y in np.arange(3, th, 7.5):
        for x in np.arange(3, tw, 7.5):
            a, b = x + rng.uniform(-3, 3), y + rng.uniform(-3, 3)
            if 0 <= a < tw and 0 <= b < th and sand[min(GH - 1, int(b / q)), min(GW - 1, int(a / q))]: pen("sand", a, b, "h.1")
    print(f"  land at zoom {zr:.2f}: {count} hachures, {trees} trees, floor {floor:.0f} m")
    return {"pen": round(1 / zr, 4), "ink": {a: {b: "".join(v) for b, v in g.items()} for a, g in cells.items()}}, land, edge, gs

def landmarks(P, rings):
    D = P.get("detail")
    if not D or not D["views"]: return None
    c = P["clip"]; zs = [v[2] for v in D["views"]]; zlo, zhi = min(zs), max(zs); ppd = D["ppd"]; many = zhi / zlo > 1.75               # a long zoom gets two engravings, one for far and one for near
    at_z = [zlo * (zhi / zlo) ** .28, zlo * (zhi / zlo) ** .8] if many else [max(.5, (zlo * zhi) ** .5)]
    sets = []; GH = GW = 0
    for zr in at_z: one, land, edge, gs = engrave(P, rings, zr); sets.append(one)
    if many: m = zlo * (zhi / zlo) ** .54; sets[0]["to"] = sets[1]["from"] = round(m, 3)
    GH, GW = land.shape; riv = [(max(0.0, THR[min(10, a)] / ppd), v) for a, v in D["rivers"]]
    # rivers and towns, drawn on the glass
    seen = lambda x, y, z: any(abs(x - vx) < 640 / vz and -900 / vz < y - vy < 1330 / vz for vx, vy, vz in D["views"] if vz >= z * 0.97)
    at = lambda m, x, y: float(m[min(GH - 1, max(0, int((y - c["y0"]) * gs))), min(GW - 1, max(0, int((x - c["x0"]) * gs)))]); marks = []; z = zlo * .98
    while z < zhi:
        for x, y, pop, name in D["towns"][:400]:
            if name in ("Almere", "Lelystad") or len(marks) > 60: continue
            if c["x0"] < x < c["x1"] and c["y0"] < y < c["y1"] and at(land, x, y) and at(edge, x, y) * z / zr > 8 and seen(x, y, z) and all((x - o[0]) ** 2 + (y - o[1]) ** 2 > (230 / z) ** 2 for o in marks): marks.append([round(x, 1), round(y, 1), "town", round(z, 2) if z > zlo else 0, 0])
        z *= 1.3
    byt = {}
    for tt, v in riv:
        if tt > zhi * 1.05 or not any(seen(x, y, max(tt, zlo)) for x, y in v[:: max(1, len(v) // 40)]): continue
        p, last = [], None
        for a in v:
            if last is None or abs(a[0] - last[0]) + abs(a[1] - last[1]) > 3.2 / zhi: p.append(a); last = a
        runs, r = [], []                                                                      # the line stops at the shore and at lakes, so it needs no mask
        for a, b in zip(p, p[1:]):
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) * gs / 1.5))
            for i in range(n):
                e = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)
                if at(land, *e): r += [e] if i == 0 or not r else []
                elif r: runs.append(r + [e]); r = []
        if r: runs.append(r + [p[-1]])
        for r in runs:
            if len(r) > 1: byt[round(tt, 2)] = byt.get(round(tt, 2), "") + "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in r)
    print(f"        {len(marks)} towns, {len(byt)} river classes")
    return {"rivers": sorted(byt.items()), "marks": marks, "cell": 60, "sets": sets}

def wet(P, rings):
    """drawings of a finished plate that stand in the water (seacheck.py): every pen stroke starts on dry land, every town too"""
    L = P.get("land_marks"); c = P["clip"]
    if not L: return [], 0
    r = 2.0; W, H = int((c["x1"] - c["x0"]) * r), int((c["y1"] - c["y0"]) * r); im = [Image.new("L", (W, H), 0) for _ in (0, 1)]
    for m, d in zip(im, (P["land"], P["lakes"])):
        dr = ImageDraw.Draw(m)
        for v, _ in rings(d):
            if len(v) > 2: dr.polygon([((x - c["x0"]) * r, (y - c["y0"]) * r) for x, y in v], fill=255)
    dry = nd.binary_dilation((np.asarray(im[0]) > 127) & (np.asarray(im[1]) < 128)); pts = [("town", q[0], q[1]) for q in L["marks"]]
    for s in L["sets"]:
        for g in s["ink"].values():
            for k, d in g.items(): pts += [(k, float(a), float(b)) for a, b in re.findall(r"M(-?[\d.]+) (-?[\d.]+)", d)]
    return [q for q in pts if not dry[min(H - 1, max(0, int((q[2] - c["y0"]) * r))), min(W - 1, max(0, int((q[1] - c["x0"]) * r)))]], len(pts)
