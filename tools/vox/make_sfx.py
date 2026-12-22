#!/usr/bin/env python3
"""Sound effects of the motion scenes, made from filtered noise: wind, water, a dike breaking, lights going out, oars.
No samples, no melody, no music, nothing to license. Same numbers every run.   python3 tools/vox/make_sfx.py [out-dir]"""
import os, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../remotion/public/sfx")
R = np.random.default_rng(1953)
def band(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def noise(s): return R.standard_normal(int(round(SR * s)))
def tt(s): return np.arange(int(round(SR * s))) / SR
def slow(s, rate): # smooth random curve 0..1
    k = R.random(int(s * rate) + 4); x = np.linspace(0, len(k) - 1.001, int(round(SR * s))); i = x.astype(int); f = x - i; f = f * f * (3 - 2 * f); return k[i] * (1 - f) + k[i + 1] * f
def fade(x, a, b):
    n = len(x); e = np.ones(n); a = int(a * SR); b = int(b * SR); e[:a] = np.linspace(0, 1, a) ** 1.5; e[n - b:] *= np.linspace(1, 0, b) ** 1.5; return x * e
def save(name, x, peak):
    x = x / np.abs(x).max() * peak
    with wave.open(os.path.join(out, name + ".wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    print(name, f"{len(x) / SR:.2f} s, rms {20 * np.log10(np.sqrt((x ** 2).mean())):.1f} dB")
# storm: low roar + gusts that swell
s = 4.6; g = slow(s, 2.2)
save("storm_wind", fade(band(noise(s), 60, 260) * 1.6 * (0.5 + g) + band(noise(s), 350, 900) * 0.7 * g ** 1.5 + band(noise(s), 1500, 4200) * 0.10 * slow(s, 5), 0.25, 0.5), 0.6)
# the dike gives way: a deep thump, then earth tumbling
s = 1.8; t = tt(s); x = np.sin(2 * np.pi * (58 * t - 14 * t ** 2)) * np.exp(-t * 5) * 1.3 + band(noise(s), 40, 180) * np.exp(-t * 3.2) * 2.2
for _ in range(46):
    a = R.random() ** 1.6 * 1.3; n = int(SR * (0.03 + 0.07 * R.random())); i = int(a * SR); f = 200 + 900 * R.random()
    x[i:i + n] += band(R.standard_normal(n), f, f * 2.2)[:len(x[i:i + n])] * np.exp(-np.linspace(0, 6, n))[:len(x[i:i + n])] * (0.9 * np.exp(-a * 1.6))
save("dike_break", fade(x, 0.002, 0.4), 0.85)
# water rushing in, then settling into a flow
s = 5.2; t = tt(s); env = np.minimum(1, t / 0.35) * (0.28 + 0.72 * np.exp(-np.maximum(0, t - 0.9) * 1.1))
save("water_rush", fade((band(noise(s), 120, 700) * 1.2 + band(noise(s), 700, 3600) * 0.55 * (0.5 + slow(s, 9))) * env, 0.02, 1.2), 0.6)
# night air: almost nothing, so the number is heard in quiet
s = 5.6; save("night_air", fade(band(noise(s), 90, 380) * (0.6 + 0.4 * slow(s, 1.2)), 0.4, 0.8), 0.22)
# lights going out: many tiny soft breaths, thinning to one last
s = 2.9; x = np.zeros(int(round(SR * s)))
for a in np.r_[np.sort(R.random(150) ** 1.15 * 2.1), 2.25]:
    d = 0.05 + 0.05 * R.random() if a < 2.2 else 0.3; n = int(SR * d); i = int(a * SR); f = 500 + 1300 * R.random() if a < 2.2 else 420
    k = band(R.standard_normal(n), f, f * 1.9) * np.exp(-np.linspace(0, 5, n)) * np.minimum(1, np.linspace(0, 12, n)); x[i:i + n] += k[:len(x[i:i + n])] * (0.4 + 0.5 * R.random() if a < 2.2 else 1.5)
save("lights_out", fade(x, 0.01, 0.2), 0.45)
# rowing: lapping water, a pull every 1.0 s (the boats' oars turn at 0.21 rad a beat)
s = 4.2; x = band(noise(s), 180, 900) * 0.16 * (0.5 + slow(s, 3))
for a in np.arange(0.25, s - 0.5, 0.997):
    n = int(SR * 0.55); i = int(a * SR); e = np.minimum(1, np.linspace(0, 7, n)) * np.exp(-np.linspace(0, 4.5, n)); x[i:i + n] += band(R.standard_normal(n), 260, 1500) * e * 0.9
    for _ in range(7):
        m = int(SR * 0.05); j = i + int(SR * (0.25 + 0.45 * R.random())); f = 700 + 900 * R.random(); q = np.arange(m) / SR; w = np.sin(2 * np.pi * (f * q + 2600 * q ** 2)) * np.exp(-q * 90) * 0.16; x[j:j + m] += w[:len(x[j:j + m])]
save("oars", fade(x, 0.25, 0.5), 0.5)
# open sea in daylight: slow swells
s = 6.0; save("sea_day", fade((band(noise(s), 110, 620) * 1.1 + band(noise(s), 900, 3800) * 0.22) * (0.25 + slow(s, 0.9) ** 1.6), 0.3, 0.8), 0.42)
# a wave breaks on a wall
s = 1.9; t = tt(s); save("wave_hit", fade(np.sin(2 * np.pi * (62 * t - 12 * t ** 2)) * np.exp(-t * 7) * 0.9 + band(noise(s), 150, 1400) * np.minimum(1, t / 0.03) * np.exp(-t * 3.4) * 1.5 + band(noise(s), 1800, 6000) * np.minimum(1, t / 0.12) * np.exp(-t * 2.6) * 0.5, 0.004, 0.5), 0.7)
# a stone set on a wall, and a steel gate coming down
s = 0.32; t = tt(s); save("stone_set", fade(np.sin(2 * np.pi * (118 * t - 70 * t ** 2)) * np.exp(-t * 22) + band(noise(s), 260, 1500) * np.exp(-t * 48) * 0.8, 0.002, 0.1), 0.6)
s = 0.9; t = tt(s); save("gate_drop", fade(np.sin(2 * np.pi * (70 * t - 16 * t ** 2)) * np.exp(-t * 7) * 1.2 + sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in [(311, 12, .22), (487, 15, .16), (823, 20, .1)]) + band(noise(s), 300, 2600) * np.exp(-t * 26) * 0.9, 0.002, 0.3), 0.7)
# a wall going up, course on course
s = 1.5; x = np.zeros(int(round(SR * s))); n = int(SR * 0.3); q = np.arange(n) / SR
for i, a in enumerate(np.linspace(0.02, 1.0, 9)): j = int(a * SR); x[j:j + n] += (np.sin(2 * np.pi * ((104 + 5 * i) * q - 60 * q ** 2)) * np.exp(-q * 22) + band(R.standard_normal(n), 260, 1500) * np.exp(-q * 48) * 0.8) * (0.7 + 0.04 * i)
save("wall_rise", fade(x, 0.002, 0.2), 0.6)
# driving along the dam: wind and tyres
s = 6.0; save("road_wind", fade(band(noise(s), 70, 300) * 1.3 + band(noise(s), 500, 1500) * 0.35 * (0.6 + 0.4 * slow(s, 3)), 0.25, 0.7), 0.4)
