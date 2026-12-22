#!/usr/bin/env python3
"""Prints a small number print of each still (mean grey of a 6x10 grid), so two renderers can be compared from their logs.
  python3 -I tools/vox/stillprint.py <dir with png>            prints
  python3 -I tools/vox/stillprint.py <dir> --against log.txt   compares with prints found in a log"""
import glob, os, re, sys
import numpy as np
from PIL import Image
P = {os.path.splitext(os.path.basename(f))[0]: np.asarray(Image.open(f).convert("L").resize((6, 10), Image.BOX)).astype(int).ravel() for f in sorted(glob.glob(sys.argv[1] + "/*.png"))}
if "--against" in sys.argv:
    other = {m[0]: np.array(m[1].split(), int) for m in re.findall(r"STILL (\S+): ([\d ]+)", open(sys.argv[-1]).read())}
    for k in P:
        if k in other: d = np.abs(P[k] - other[k]); print(f"{k}: mean difference {d.mean():.1f} of 255, worst cell {d.max()}")
else:
    for k, v in P.items(): print(f"STILL {k}:", *v)
