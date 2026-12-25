"""Periwick, Glowhelk and Beaconch: a sea snail that builds itself into a lighthouse. Drawn in code (cel.py).

    python periwick_line.py <out dir> [id ...]        # <id>-front.png and <id>-back.png, 128 x 128, plus a preview sheet
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from cel import Part, Tube, cone, cut, cyl, draw, ell, stamp, union, v

RAMPS = {
    'skin':  ['#15304e', '#24598c', '#3f8abb', '#79bfdc'],
    'dark':  ['#101f3a', '#1a365f', '#28517f', '#3f73a4'],
    'sand':  ['#8b6242', '#cf9f6a', '#f0d7a8', '#fdeecb'],
    'shell': ['#7a5f50', '#cdb08c', '#f5e9d2', '#fffdf3'],
    'red':   ['#5c1a22', '#9c2a2b', '#cd4133', '#ea7550'],
    'brass': ['#55341a', '#91602b', '#cb903d', '#f4d078'],
    'flame': ['#d9571d', '#ff9226', '#ffc648', '#fff2b4'],
    'glass': ['#5b4a3a', '#ffb23c', '#ffdc7a', '#fff6cf'],
    'rock':  ['#3a3338', '#645a5c', '#8d8280', '#b9aea6'],
    'foam':  ['#5e7f96', '#a4c6d6', '#e3f0f2', '#ffffff'],
    'white': ['#8fa0ad', '#cfd9dd', '#ffffff', '#ffffff'],
    'ink':   ['#0d1220', '#141a2c', '#1c2438', '#2c3856'],
}
BACK = 180


def spiral(centre, axis, turns, R0, r0, w, H, start=0.0, hand=1, n=26):
    """A shell's tube: it winds round `axis` from `centre`, `w` of its size after every turn, its tip `H` along the axis."""
    A = v(*axis) / np.linalg.norm(axis)
    e1 = np.cross(A, v(0, 1, 0)); e1 /= np.linalg.norm(e1)
    e2 = np.cross(A, e1)
    th = np.linspace(0, turns, int(turns * n) + 1)
    g = w ** th
    a = start + hand * th * 2 * np.pi
    p = v(*centre) + A * (H * (1 - g))[:, None] + (R0 * g)[:, None] * (np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2)
    t = Tube(p, r0 * g, 0.9)
    t.out = np.cos(a)[:, None] * e1 + np.sin(a)[:, None] * e2
    t.up = np.repeat(A[None], len(p), 0)
    return t


def band(tube, lo, hi, base='shell', mark='red', shift=0.0, seam=True):
    """The stripe that runs up a shell: the part of the tube between two angles (0 outwards, 90 along the axis)."""
    def paint(P, N):
        t, q = tube.at(P)
        i = np.clip((t * (len(tube.p) - 1)).round().astype(int), 0, len(tube.p) - 1)
        a = np.degrees(np.arctan2((q * tube.up[i]).sum(-1), (q * tube.out[i]).sum(-1)))
        return np.where((a > lo) & (a < hi), mark, base).astype(object), np.full(len(P), shift)
    return paint


def flat(name, shift=0.0):
    return lambda P, N: (np.array([name] * len(P), object), np.full(len(P), shift))


def bellied(skin='skin', belly='sand', half=4.6, top=13.0, y=-3.0, step=2.6, ribs=True):
    """Skin with a ribbed sand-coloured front."""
    def paint(P, N):
        b = (np.abs(P[:, 0]) < half * np.clip((top - P[:, 2]) / 3.0, 0, 1) ** 0.5) & (N[:, 1] < -0.15) & (P[:, 1] < y)
        s = np.where(b & ribs & ((P[:, 2] % step) < 0.75), -0.28, 0.04 * b)
        return np.where(b, belly, skin).astype(object), s
    return paint


def eyeball(c, r, gaze, pupil=0.62, lid=None, glint=(-0.42, -0.62, 0.66), skin='skin'):
    """An eye on a stalk: a big dark pupil round `gaze`, a glint, skin at the back, and a heavy lid down to `lid` (x slope, height)."""
    c, r, g, h = v(*c), v(*r), v(*gaze) / np.linalg.norm(gaze), v(*glint) / np.linalg.norm(glint)
    def paint(P, N):
        q = (P - c) / r
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        d = q @ g
        name = np.full(len(P), 'white', object); s = np.full(len(P), 0.5)
        m = d > np.cos(pupil); name[m] = 'ink'; s[m] = -0.4
        m = q @ (h * 0.55 + g * 0.72) / np.linalg.norm(h * 0.55 + g * 0.72) > np.cos(0.30); name[m] = 'white'; s[m] = 1
        m = d < -0.12; name[m] = skin; s[m] = 0
        if lid is not None:
            m = q[:, 2] > lid[1] + lid[0] * q[:, 0]; name[m] = skin; s[m] = 0.05
            m = np.abs(q[:, 2] - lid[1] - lid[0] * q[:, 0]) < 0.10; m &= d > -0.12; name[m] = 'ink'; s[m] = -0.4
        return name, s
    return paint


def mouthed(paint, z, half, bend, y, w=0.42):
    """A mouth line drawn on a face: its middle at height z, `bend` lifts (or drops) its corners."""
    def f(P, N):
        name, s = paint(P, N)
        m = (np.abs(P[:, 0]) < half) & (P[:, 1] < y) & (np.abs(P[:, 2] - z - bend * (P[:, 0] / half) ** 2) < w)
        name[m] = 'ink'; s = np.array(s, float); s[m] = -0.4
        return name, s
    return f


def periwick():
    sh = spiral((1.6, 9.8, 14.0), (0.26, 0.40, 1), 2.6, 5.4, 9.4, 0.55, 20.5, start=-0.4, n=16)
    tip = sh.p[-1]; A = v(0.10, 0.30, 1); A = A / np.linalg.norm(A)
    lam = tip + A * 0.6
    L = lambda k: tuple(lam + A * k)
    parts = [
        Part('foot', union([ell((7.6, 12.5, 3.0), (0, 3, 2.6)), cone((0, 8, 2.6), (0, 22, 1.0), 4.2, 0.8)], 2.0), flat('skin', -0.04), line='body'),
        Part('body', union([cone((0, -5, 4.5), (0, -8.0, 13), 6.8, 6.2), ell((8.4, 7.8, 7.6), (0, -9.6, 17.0))], 1.6), mouthed(bellied(half=4.4, top=11.0), 14.6, 3.1, 0.9, -13, 0.55), line='body'),
        Part('collar', ell((8.2, 4.0, 7.8), (0.6, -1.4, 13.0)), flat('dark'), line='collar'),
        Part('shell', sh.sdf, band(sh, 16, 64)),
        Part('lamp foot', cyl(L(-1.0), L(1.0), 3.3, 2.8), flat('brass')),
        Part('flame', ell((2.5, 2.5, 3.2), L(4.0)), lambda P, N: (np.array(['flame'] * len(P), object), np.where(np.linalg.norm(P - v(*L(3.4)), axis=1) < 2.55, 3, 2)), lit=True),
        Part('lamp roof', union([cyl(L(6.6), L(9.4), 3.7, 0.7), ell((1.0, 1.0, 1.0), L(10.2))]), flat('brass', 0.1)),
        Part('post', union([cone(tuple(v(*L(0.6)) + o), tuple(v(*L(6.8)) + o), 0.40, 0.40) for o in (v(2.7, -0.5, 0), v(-1.8, -2.1, 0), v(-0.6, 2.6, 0))]), flat('brass', -0.2)),
        Part('stalk L', cone((3.6, -10.5, 21), (5.4, -11.2, 27.0), 2.1, 1.9), flat('skin'), line='body'),
        Part('stalk R', cone((-3.6, -10.5, 21), (-5.4, -10.8, 28.5), 2.1, 1.9), flat('skin'), line='body'),
        Part('eye L', ell((4.7, 4.4, 4.9), (6.0, -11.8, 29.6)), eyeball((6.0, -11.8, 29.6), (4.7, 4.4, 4.9), (0.16, -1, 0.02), 0.72), line='eyeL'),
        Part('eye R', ell((4.7, 4.4, 4.9), (-5.8, -11.4, 31.4)), eyeball((-5.8, -11.4, 31.4), (4.7, 4.4, 4.9), (0.52, -0.66, 0.80), 0.72), line='eyeR'),
    ]
    return parts


def glowhelk():
    # the spire leans forward over the head like a shepherd's hook, and the lantern hangs off its tip
    n = 64
    s = np.linspace(0, 1, n)
    P0, P1, P2, P3 = v(1, 14, 15.5), v(2.5, 20, 40), v(1, 6, 66), v(0, -17.5, 52.5)
    ax = ((1 - s) ** 3)[:, None] * P0 + (3 * (1 - s) ** 2 * s)[:, None] * P1 + (3 * (1 - s) * s ** 2)[:, None] * P2 + (s ** 3)[:, None] * P3
    T = np.gradient(ax, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    e1 = np.tile(v(1, 0, 0), (n, 1)); e2 = np.cross(T, e1); e2 /= np.linalg.norm(e2, axis=1, keepdims=True)
    size = np.maximum(0.13, (1 - s) ** 1.05)
    ang = 0.6 + 2 * np.pi * 4.2 * s ** 0.72
    out = np.cos(ang)[:, None] * e1 + np.sin(ang)[:, None] * e2
    sh = Tube(ax + out * (3.5 * size)[:, None], 10.4 * size, 0.8)
    sh.out, sh.up = out, T
    tip = sh.p[-1]; lz = 41.2; ly = -18.6
    lam = lambda dz: (0, ly, lz + dz)
    hem = ell((12.4, 20.5, 3.8), (0, 4.0, 2.6))
    ang8 = lambda P: np.arctan2(P[..., 0] * 1.5, P[..., 1] - 4)
    L, Rr = (5.2, -11.2, 27.8), (-5.2, -11.2, 27.8)
    parts = [
        Part('hem', lambda P: (hem(P) + 0.9 * np.sin(ang8(P) * 10) * np.clip((5.5 - P[..., 2]) / 4, 0, 1)) * 0.85, lambda P, N: (np.full(len(P), 'dark', object), 0.10 * np.sign(np.sin(ang8(P) * 10)) * (P[:, 2] < 4.6))),
        Part('body', union([ell((7.6, 15, 5.0), (0, 5, 5.4)), cone((0, -5, 6), (0, -8.5, 15), 6.8, 5.8), ell((7.2, 6.8, 6.2), (0, -10.6, 19.4)), cone((0, 14, 5), (0, 26, 1.4), 4.6, 1.0)], 2.2), mouthed(bellied(half=4.4, top=14.0, step=2.9), 17.0, 3.9, -0.7, -13, 0.5), line='body'),
        Part('collar', ell((8.0, 4.4, 7.6), (0, -2.4, 13.0)), flat('dark')),
        Part('shell', sh.sdf, band(sh, 8, 70)),
        Part('barnacles', union([cone((9.6, 9.0, 17.5), (12.2, 7.6, 18.6), 2.2, 1.2), cone((10.4, 13.6, 13.6), (13.0, 13.6, 14.0), 1.8, 1.0), cone((9.2, 5.4, 13.8), (11.2, 3.8, 14.0), 1.5, 0.8)]), flat('rock', 0.12)),
        Part('ring', union([cone(tuple(tip), (0, ly, lz + 7.4), 0.7, 0.7), cone((0, ly, lz + 7.4), lam(4.6), 0.8, 0.8)]), flat('brass')),
        Part('lantern', union([cyl(lam(3.4), lam(5.8), 4.8, 1.3), cyl(lam(-5.0), lam(-3.6), 3.6, 4.3)]), flat('brass', 0.08)),
        Part('light', ell((4.2, 4.2, 4.3), lam(-0.2)), lambda P, N: (np.array(['flame'] * len(P), object), np.where(np.linalg.norm(P - v(*lam(-1.0)), axis=1) < 3.8, 3, 2)), lit=True),
        Part('cage', union([cone(tuple(v(*lam(-3.8)) + 4.2 * v(np.cos(a), np.sin(a), 0)), tuple(v(*lam(3.6)) + 4.4 * v(np.cos(a), np.sin(a), 0)), 0.45, 0.45) for a in np.radians([30, 120, 210, 300])]), flat('brass', -0.15)),
        Part('stalk L', cone((3.4, -10.5, 23), (4.8, -10.6, 26.6), 2.0, 1.9), flat('skin'), line='body'),
        Part('stalk R', cone((-3.4, -10.5, 23), (-4.8, -10.6, 26.6), 2.0, 1.9), flat('skin'), line='body'),
        Part('eye L', ell((4.0, 3.8, 3.9), L), eyeball(L, (4.0, 3.8, 3.9), (0.20, -1, -0.12), 0.70, lid=(0.42, 0.34)), line='eyeL'),
        Part('eye R', ell((4.0, 3.8, 3.9), Rr), eyeball(Rr, (4.0, 3.8, 3.9), (0.26, -1, -0.12), 0.70, lid=(-0.42, 0.34)), line='eyeR'),
    ]
    return parts


def beaconch():
    # one shell from the surf to the lamp: a conch whose spire was allowed to go on
    sh = spiral((0.5, 10, 15.0), (0, 0.04, 1), 2.35, 7.6, 14.2, 0.66, 27, start=-0.9, n=16)
    cx, cy = 0.5, 10.6
    z0, z1 = 30.0, 60.0
    rad = lambda z: 8.8 - 2.6 * np.clip((z - z0) / (z1 - z0), 0, 1)
    phase = lambda P: ((P[..., 2] - z0) / 11.0 - np.arctan2(P[..., 1] - cy, P[..., 0] - cx) / (2 * np.pi)) % 1.0
    def tower(P):
        d = np.hypot(P[..., 0] - cx, P[..., 1] - cy) - rad(P[..., 2]) - 0.6 * np.sin(phase(P) * 2 * np.pi)
        return np.maximum(d, np.maximum(z0 - 6 - P[..., 2], P[..., 2] - z1)) * 0.75
    top = lambda dz: (cx, cy, z1 + dz)
    spikes = [cone((cx + 7.0 * np.cos(a), cy + 7.0 * np.sin(a), z1 + 0.2), (cx + 9.2 * np.cos(a), cy + 9.2 * np.sin(a), z1 + 5.0), 1.9, 0.5) for a in np.radians(np.arange(10) * 36 + 12)]
    knobs = []
    for i in range(3, len(sh.p) - 8, 3):
        if i > 26: break
        o, u, r, p = sh.out[i], sh.up[i], sh.r[i], sh.p[i]
        d = o * np.cos(0.72) + u * np.sin(0.72)
        knobs.append(cone(tuple(p + d * r * 0.86), tuple(p + d * r * 1.20), 0.19 * r, 0.08 * r))
    frill = ell((19.5, 27.5, 4.6), (0, 3.0, 2.6))
    def hem(P):
        a = np.arctan2(P[..., 0] * 1.4, P[..., 1] - 3)
        return (frill(P) + 1.0 * np.sin(a * 13) * np.clip((6 - P[..., 2]) / 5, 0, 1)) * 0.8
    stripe = band(sh, 14, 100)
    def crusted(P, N):
        name, s = stripe(P, N)
        t, _ = sh.at(P)
        w = 15.5 + 2.2 * np.sin(P[:, 0] * 0.7 + P[:, 1] * 0.35) + 1.4 * np.sin(P[:, 1] * 0.9 - 1)
        m = (P[:, 2] < w) & (t < 0.62)
        name[m] = 'rock'; s = np.array(s, float); s[m] = 0.10 * np.sign(np.sin(P[m, 0] * 0.6 + 1.3 * np.sin(P[m, 2] * 0.5)) + np.sin(P[m, 1] * 0.7 + P[m, 2] * 0.6))
        return name, s
    on = lambda ang, i, k=1.0: tuple(sh.p[i] + (sh.out[i] * np.cos(ang) + sh.up[i] * np.sin(ang)) * sh.r[i] * k)
    barn = []
    for i, ang, r in ((1, -0.10, 2.3), (2, -0.42, 1.9), (5, -0.25, 2.1), (7, 0.02, 1.7), (12, -0.2, 2.2), (16, -0.3, 2.0)):
        barn.append(cone(on(ang, i, 0.94), on(ang, i, 1.13), r, r * 0.55))
    E, F = (7.0, -20.4, 29.4), (-7.0, -20.4, 29.4)
    parts = [
        Part('hem', hem, lambda P, N: (np.where(np.hypot(P[:, 0] / 19.5, (P[:, 1] - 3) / 27.5) > 0.90, 'foam', 'dark').astype(object), np.full(len(P), 0.06))),
        Part('body', union([ell((13.6, 20, 7.0), (0, 0, 6.6)), cone((0, -10, 9), (0, -15, 16), 10.4, 9.0), ell((10.4, 9.2, 8.6), (0, -18.0, 19.6)), cone((0, 16, 6), (0, 31, 2), 7, 1.4)], 3.0), bellied(half=6.6, top=13.0, step=3.4, y=-14), line='body'),
        Part('collar', ell((11.4, 6.0, 10.6), (0, -6.0, 13.6)), flat('dark')),
        Part('shell', sh.sdf, crusted),
        Part('knobs', union(knobs), flat('shell', 0.02)),
        Part('barnacles', union(barn), flat('shell', -0.16)),
        Part('tower', tower, lambda P, N: (np.where(phase(P) < 0.42, 'red', 'shell').astype(object), np.zeros(len(P)))),
        Part('gallery', union([cyl(top(-1.4), top(1.0), 6.4, 8.0)] + spikes, 0.4), flat('shell', 0.03)),
        Part('light', cyl(top(0.8), top(9.4), 4.7, 4.7), lambda P, N: (np.array(['flame'] * len(P), object), np.where(np.abs(P[:, 2] - z1 - 4.9) < 2.7, 3, 2)), lit=True),
        Part('mullion', union([cone((cx + 5.0 * np.cos(a), cy + 5.0 * np.sin(a), z1 + 0.6), (cx + 5.0 * np.cos(a), cy + 5.0 * np.sin(a), z1 + 9.4), 0.45, 0.45) for a in np.radians(np.arange(6) * 60 + 30)]), flat('brass', -0.1)),
        Part('roof', union([cyl(top(9.0), top(10.6), 6.5, 6.2), cyl(top(10.6), top(15.4), 5.6, 0.8), ell((1.3, 1.3, 1.3), top(16.4))]), lambda P, N: (np.where(P[:, 2] > z1 + 15.4, 'brass', 'red').astype(object), np.full(len(P), 0.05))),
        Part('stalk L', cone((5.0, -18.5, 24), (6.6, -19.2, 28.4), 3.2, 3.1), flat('skin'), line='body'),
        Part('stalk R', cone((-5.0, -18.5, 24), (-6.6, -19.2, 28.4), 3.2, 3.1), flat('skin'), line='body'),
        Part('eye L', ell((4.8, 4.5, 4.5), E), eyeball(E, (4.8, 4.5, 4.5), (0.22, -1, -0.16), 0.66, lid=(-0.10, 0.20)), line='eyeL'),
        Part('eye R', ell((4.8, 4.5, 4.5), F), eyeball(F, (4.8, 4.5, 4.5), (0.28, -1, -0.16), 0.66, lid=(0.10, 0.20)), line='eyeR'),
        Part('brows', union([Tube([(o * 2.8, -24.6, 31.6), (o * 6.4, -24.6, 33.6), (o * 10.6, -21.8, 33.0), (o * 12.4, -19.4, 30.6)], [1.0, 1.6, 1.4, 0.5]).sdf for o in (1, -1)]), flat('foam', 0.05)),
        Part('moustache', union([Tube([(o * 0.8, -27.2, 19.0), (o * 4.6, -27.0, 18.0), (o * 8.6, -24.8, 14.6), (o * 11.0, -22.4, 9.6)], [2.2, 2.7, 2.1, 0.6]).sdf for o in (1, -1)]), flat('foam', 0.05)),
    ]
    return parts


LINE = {
    'periwick': dict(make=periwick, px=2.05, yaw=-42, pitch=12, centre=(0, 2, 24)),
    'glowhelk': dict(make=glowhelk, px=1.85, yaw=-46, pitch=11, centre=(0, 2, 28)),
    'beaconch': dict(make=beaconch, px=1.48, yaw=-42, pitch=12, centre=(0, 2, 38)),
}


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    ids = [a for a in sys.argv[2:] if a in LINE] or list(LINE)
    for i in ids:
        o = LINE[i]; parts = o['make']()
        for side, dy in (('front', 0), ('back', BACK)):
            draw(parts, RAMPS, o['yaw'] + dy, o['pitch'], o['px'], centre=o['centre'], ss=2).save(out / f'{i}-{side}.png')


if __name__ == '__main__':
    main()
