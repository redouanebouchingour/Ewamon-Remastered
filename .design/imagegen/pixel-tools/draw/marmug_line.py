"""Marmug and Marmettle: a marmot pup that lives in an enamel mug, and the kettle it grows into. Drawn in code (cel.py).

    python marmug_line.py <out dir> [id ...]        # <id>-front.png and <id>-back.png, 128 x 128
"""
import sys
from pathlib import Path

import numpy as np

from cel import Part, Tube, cone, cut, cyl, draw, ell, stamp, union, v

RAMPS = {
    'fur':    ['#3a2016', '#80492a', '#b9773f', '#e2ab6a'],
    'cap':    ['#23130f', '#48291d', '#6b4230', '#946347'],
    'cream':  ['#86654f', '#d8b991', '#f8e8cb', '#fffaf0'],
    'enamel': ['#10204a', '#21489a', '#3b74d6', '#86b2f6'],
    'rim':    ['#76849e', '#c3cedd', '#f5f8fb', '#ffffff'],
    'inside': ['#6b768c', '#a5b0c2', '#d5dce6', '#f5f8fb'],
    'steel':  ['#23262f', '#434a58', '#6f7888', '#a3acba'],
    'rose':   ['#5e2434', '#a04a55', '#d97f80', '#f5b3ab'],
    'iris':   ['#2c130c', '#6a3216', '#b0661f', '#eaa244'],
    'white':  ['#8f9ab8', '#dfe3ec', '#ffffff', '#ffffff'],
    'ink':    ['#0b0a12', '#15121d', '#211c2c', '#352e45'],
}


def flat(name, shift=0.0):
    return lambda P, N: (np.array([name] * len(P), object), np.full(len(P), shift))


def ring(z, R, r, c=(0, 0), squash=1.0):
    """A rolled rim: a torus that lies flat."""
    def f(P):
        q = np.hypot(P[..., 0] - c[0], P[..., 1] - c[1]) - R
        return np.hypot(q, (P[..., 2] - z) / squash) - r
    return f


def tilted(f, at, x=0.0, y=0.0):
    """`f` drawn round the origin, leaned by x (sideways) and y (forwards) degrees and set down at `at`."""
    a, b, at = np.radians(x), np.radians(y), v(*at)
    Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    M = Ry @ Rx
    return (lambda P: f((P - at) @ M)), (lambda P: (P - at) @ M)


def enamel(flecks, chips=(), local=None, base='enamel', shift=0.0):
    """Blue enamel with the white flecks where they are named, and steel where a knock took a piece off. Points are (x, y, z, r)."""
    def paint(P, N):
        q = local(P) if local else P
        name = np.full(len(P), base, object); s = np.full(len(P), shift)
        for x, y, z, r in flecks:
            m = np.linalg.norm(q - v(x, y, z), axis=1) < r
            name[m] = 'rim'; s[m] = 0.0
        for x, y, z, r in chips:
            m = np.linalg.norm(q - v(x, y, z), axis=1) < r
            name[m] = 'steel'; s[m] = -0.1
        return name, s
    return paint


def round_the(R, spots):
    """Flecks on an upright wall of radius R(z): (degrees from the front towards its left, height, size)."""
    return [(R(z) * np.sin(np.radians(a)), -R(z) * np.cos(np.radians(a)), z, r) for a, z, r in spots]


def eye(c, r, gaze, lid=None, skin='fur', glint=(-0.40, -0.62, 0.67)):
    """A round dark eye, all pupil, with a big light and a small one; `lid` (slope, height) lets a heavy lid down."""
    c, r, g, h = v(*c), v(*r), v(*gaze) / np.linalg.norm(gaze), v(*glint) / np.linalg.norm(glint)
    low = v(0.42, -0.80, -0.42); low = low / np.linalg.norm(low)
    def paint(P, N):
        q = (P - c) / r
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        name = np.full(len(P), 'ink', object); s = np.full(len(P), -0.1)
        d = q @ g
        m = (q[:, 2] < -0.18) & (d > 0.42) & (d < 0.93); name[m] = 'iris'; s[m] = 0.25
        m = q @ h > np.cos(0.52); name[m] = 'white'; s[m] = 1
        m = q @ low > np.cos(0.24); name[m] = 'white'; s[m] = 1
        if lid:
            m = q[:, 2] > lid[1] + lid[0] * q[:, 0]; name[m] = skin; s[m] = 0.0
        return name, s
    return paint


def face(z, y, top, blaze=3.2):
    """A marmot's head: a dark cap that runs down to the brows, cream round the nose, fur between."""
    def paint(P, N):
        name = np.full(len(P), 'fur', object); s = np.zeros(len(P))
        cap = (P[:, 2] > top + 0.10 * np.abs(P[:, 0])) & (P[:, 1] < 40)
        name[cap] = 'cap'; s[cap] = 0.02
        m = (np.hypot(P[:, 0] / 7.0, (P[:, 2] - z) / 3.9) < 1) & (P[:, 1] < y)
        name[m] = 'cream'; s[m] = 0.02
        return name, s
    return paint


def nose(y, z):
    return Part('nose', ell((1.9, 1.2, 1.35), (0, y, z)), flat('ink', 0.05))


# the two teeth every marmot leads with: too small for a shape, so set by hand, on the front only
TEETH = {
    'marmug': ['.lllllll.', 'lwwwlwwwl', 'lwwwlwwwl', 'lwwwlwwwl', 'lwwslwwsl', '.lll.lll.'],
    'marmettle': ['lllllllll', 'lwwwlwwwl', 'lwwwlwwwl', 'lwwslwwsl', '.lll.lll.'],
}
KEY = {'l': RAMPS['fur'][0], 'w': RAMPS['white'][2], 's': RAMPS['white'][1]}


def froth(R, z, r, n, y=0.0, lift=0.0, seed=3):
    """The ruff that comes up over the rim like the cream on a cup of cocoa."""
    g = np.random.default_rng(seed)
    a = np.arange(n) * 2 * np.pi / n + 0.2
    return union([ell((r * k, r * k, r * k * 0.86), (R * np.sin(t), y - R * np.cos(t), z + lift * h)) for t, k, h in zip(a, g.uniform(0.86, 1.14, n), g.uniform(-1, 1, n))], 0.5)


def marmug():
    wall = lambda z: 10.4 + 1.3 * (z - 3.6) / 15.0
    flecks = round_the(wall, [(-56, 15.6, 1.35), (-47, 16.2, 0.8), (-44, 8.0, 0.95), (-20, 12.4, 0.8), (-6, 6.2, 0.75), (14, 9.6, 1.0), (34, 14.0, 0.75), (46, 6.4, 0.85), (70, 10.4, 0.8), (112, 13.0, 0.9), (124, 7.0, 0.8), (146, 11.0, 0.95), (166, 14.8, 0.7), (176, 6.4, 0.9), (198, 10.6, 0.8), (216, 14.4, 0.9), (232, 7.6, 0.8), (256, 11.6, 0.9)])
    chips = round_the(wall, [(-30, 4.4, 1.9), (24, 4.0, 1.3), (188, 4.2, 1.7)])
    L, R = (4.7, -8.9, 29.4), (-4.7, -8.9, 29.4)
    er = (2.45, 2.0, 2.75)
    return [
        Part('mug', cyl((0, 0, 3.6), (0, 0, 18.6), 10.4, 11.7, 0.3), enamel(flecks, chips)),
        Part('rim', ring(18.8, 11.5, 1.15), lambda P, N: (np.where((np.hypot(P[:, 0] - 8.6, P[:, 1] + 7.7) < 1.9), 'steel', 'rim').astype(object), np.zeros(len(P)))),
        Part('handle', Tube([(10.6, 0, 15.6), (15.0, 0, 16.4), (18.2, 0, 14.0), (18.4, 0, 10.0), (15.6, 0, 7.2), (10.2, 0, 6.8)], [1.7, 1.65, 1.6, 1.6, 1.6, 1.7]).sdf, flat('enamel', 0.02)),
        Part('feet', union([ell((3.5, 4.8, 2.3), (o * 4.9, -3.6, 2.1)) for o in (1, -1)]), flat('fur', 0.0)),
        Part('froth', froth(8.7, 20.2, 3.5, 11, y=0.2, lift=0.5), flat('cream', 0.04)),
        Part('tail', Tube([(0, 7.0, 21.6), (0, 12.4, 22.8), (-0.6, 15.6, 18.6), (-1.0, 15.8, 13.0), (-0.6, 15.2, 8.6)], [2.6, 3.6, 4.6, 4.2, 1.6]).sdf, lambda P, N: (np.where(P[:, 2] + 0.9 * np.abs(((P[:, 0] + 0.8) % 3.2) - 1.6) < 13.4, 'cap', 'fur').astype(object), np.zeros(len(P)))),
        Part('head', union([ell((10.0, 8.7, 7.7), (0, -1.4, 28.8)), ell((5.6, 4.8, 4.5), (5.0, -5.4, 25.2)), ell((5.6, 4.8, 4.5), (-5.0, -5.4, 25.2)), ell((3.7, 3.0, 2.7), (0, -9.5, 26.0))], 1.6), face(24.6, -6.4, 32.6), line='head'),
        *[Part(f'ear {o}', ell((2.3, 1.5, 2.3), (o * 8.7, 1.0, 33.8)), lambda P, N: (np.where((N[:, 1] < -0.62), 'rose', 'fur').astype(object), np.where(N[:, 1] < -0.62, -0.12, 0.0)), line='ear') for o in (1, -1)],
        nose(-12.3, 27.3),
        Part('eye L', ell(er, L), eye(L, er, (0.1, -1, 0)), line='eyeL'),
        Part('eye R', ell(er, R), eye(R, er, (0.1, -1, 0)), line='eyeR'),
        Part('paws', union([ell((2.5, 2.3, 3.2), (o * 6.9, -11.2, 18.4)) for o in (1, -1)] + [cone((o * 6.0, -7.4, 20.6), (o * 6.9, -11.0, 19.4), 2.4, 2.2) for o in (1, -1)], 0.6), flat('fur', 0.03)),
    ]


def marmettle():
    belly = lambda z: 15.4 * np.sqrt(max(0.02, 1 - ((z - 16.0) / 13.4) ** 2))
    flecks = round_the(belly, [(-58, 23.4, 1.5), (-47, 24.4, 0.9), (-62, 14.6, 0.9), (-40, 11.0, 1.1), (-24, 18.0, 0.9), (-10, 9.4, 0.95), (2, 21.6, 1.0), (12, 13.8, 1.15), (30, 19.4, 0.9), (36, 9.0, 1.0), (62, 22.6, 0.9), (104, 18.0, 1.0), (118, 10.6, 1.1), (138, 20.6, 1.0), (152, 13.0, 0.95), (172, 18.4, 1.15), (190, 9.6, 1.0), (206, 21.4, 0.9), (222, 14.8, 1.1), (246, 19.6, 0.95), (258, 11.0, 0.95)])
    chips = round_the(belly, [(-14, 7.4, 2.3), (48, 7.6, 1.7), (182, 7.2, 2.2)])
    body = cut(ell((15.4, 14.8, 13.4), (0, 0, 16.0)), lambda P: P[..., 2] - 6.0)
    spout = Tube([(-11.0, -2.0, 12.0), (-17.6, -3.2, 13.6), (-21.4, -4.0, 19.0), (-22.6, -4.4, 25.6), (-25.0, -5.0, 30.0), (-29.2, -5.8, 32.0)], [5.6, 4.3, 3.4, 2.9, 2.6, 2.7])
    tip = v(-29.2, -5.8, 32.0); way = v(-0.89, -0.16, 0.42); way = way / np.linalg.norm(way)
    hat, here = tilted(cyl((0, 0, 0), (0, 0, 9.4), 6.9, 6.0, 0.3), (1.0, 0.4, 45.0), 9, 4)
    brim, _ = tilted(ring(0.0, 6.8, 1.0), (1.0, 0.4, 45.0), 9, 4)
    grip, _ = tilted(Tube([(6.2, 0, 2.0), (9.6, 0, 1.8), (11.0, 0, 4.4), (9.4, 0, 7.2), (5.8, 0, 7.4)], [1.15] * 5).sdf, (1.0, 0.4, 45.0), 9, 4)
    hw = lambda z: 6.9 - 0.9 * z / 9.4
    L, R = (4.7, -9.0, 38.9), (-4.7, -9.0, 38.9)
    er = (2.55, 2.0, 2.75)
    arm = Tube([(8.4, 0.2, 28.4), (15.4, 1.6, 29.4), (21.6, 1.6, 24.4), (20.6, -1.4, 17.4), (15.4, -5.6, 13.6)], [3.0, 2.9, 2.7, 2.5, 2.3])
    return [
        Part('body', body, enamel(flecks, chips)),
        Part('base', cyl((0, 0, 3.0), (0, 0, 6.4), 9.4, 10.8, 0.3), flat('steel', -0.05)),
        Part('collar', ring(27.4, 8.8, 1.25), flat('rim', 0.0)),
        Part('spout', spout.sdf, enamel([(-20.6, -7.0, 16.4, 1.0), (-20.8, -6.6, 24.0, 0.8), (-19.0, 0.2, 18.8, 0.9), (-20.4, -1.8, 26.0, 0.8)]), line='body'),
        Part('lip', cyl(tuple(tip - way * 0.2), tuple(tip + way * 2.2), 3.1, 3.9, 0.3), lambda P, N: (np.where(((P - tip) @ way > 2.2) & (np.linalg.norm(np.cross(P - tip, way), axis=1) < 3.1), 'ink', 'rim').astype(object), np.zeros(len(P)))),
        Part('feet', union([ell((4.7, 6.8, 2.7), (o * 6.6, -5.4, 2.4)) for o in (1, -1)]), flat('fur', 0.0)),
        Part('tail', Tube([(0, 11.6, 8.4), (0, 17.6, 7.8), (-0.6, 21.6, 11.0), (-1.0, 22.6, 16.4), (-0.6, 21.8, 21.0)], [2.8, 3.6, 4.5, 4.1, 1.5]).sdf, lambda P, N: (np.where(P[:, 2] - 0.9 * np.abs(((P[:, 0] + 0.8) % 3.2) - 1.6) > 15.6, 'cap', 'fur').astype(object), np.zeros(len(P)))),
        Part('froth', froth(7.4, 29.0, 3.9, 10, y=-0.2, lift=0.6), flat('cream', 0.04)),
        Part('arm', arm.sdf, flat('fur', 0.0)),
        Part('hand', ell((3.0, 2.6, 2.4), (14.4, -6.6, 13.2)), flat('cap', 0.05)),
        Part('head', union([ell((9.6, 8.6, 8.2), (0, -1.4, 38.0)), ell((5.7, 4.9, 4.8), (5.1, -5.5, 34.2)), ell((5.7, 4.9, 4.8), (-5.1, -5.5, 34.2)), ell((3.8, 3.1, 2.8), (0, -9.6, 35.2))], 1.6), face(33.6, -6.4, 42.0), line='head'),
        *[Part(f'ear {o}', ell((2.4, 1.5, 2.4), (o * 9.3, 0.6, 42.4)), lambda P, N: (np.where((N[:, 1] < -0.62), 'rose', 'fur').astype(object), np.where(N[:, 1] < -0.62, -0.12, 0.0)), line='ear') for o in (1, -1)],
        nose(-12.5, 36.6),
        Part('brows', union([cone((o * 2.2, -10.4, 41.4), (o * 7.0, -8.6, 42.6), 0.85, 0.75) for o in (1, -1)]), flat('cap', -0.05)),
        Part('eye L', ell(er, L), eye(L, er, (0.1, -1, 0), lid=(-0.34, 0.34), skin='fur'), line='eyeL'),
        Part('eye R', ell(er, R), eye(R, er, (0.1, -1, 0), lid=(0.34, 0.34), skin='fur'), line='eyeR'),
        Part('mug', hat, enamel(round_the(hw, [(-40, 5.6, 0.85), (-6, 3.4, 0.8), (22, 6.4, 0.85), (60, 3.6, 0.8), (120, 5.8, 0.85), (160, 3.4, 0.8), (196, 6.4, 0.85), (230, 3.8, 0.8)]), local=here)),
        Part('mug rim', brim, flat('rim', 0.0)),
        Part('mug grip', grip, flat('enamel', 0.02)),
    ]


LINE = {
    'marmug': dict(make=marmug, px=2.35, yaw=-34, pitch=12, centre=(0, 0, 18), teeth=(0, -12.2, 23.5)),
    'marmettle': dict(make=marmettle, px=1.9, yaw=-28, pitch=11, centre=(0, 0, 27), teeth=(0, -12.4, 32.6)),
}


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    ids = [a for a in sys.argv[2:] if a in LINE] or list(LINE)
    for i in ids:
        o = LINE[i]; parts = o['make']()
        for side, dy in (('front', 0), ('back', 180)):
            marks = [stamp(o['teeth'], TEETH[i], KEY)] if side == 'front' else []
            draw(parts, RAMPS, o['yaw'] + dy, o['pitch'], o['px'], centre=o['centre'], ss=2, stamps=marks).save(out / f'{i}-{side}.png')


if __name__ == '__main__':
    main()
