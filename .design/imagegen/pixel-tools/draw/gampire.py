"""Gampire: an umbrella that is a bat. Its wings are the canopy, its tail is the handle it stands on. Drawn in code (cel.py).

    python gampire.py <out dir>        # gampire-front.png and gampire-back.png, 128 x 128
"""
import sys
from pathlib import Path

import numpy as np

from cel import Part, Tube, cone, cut, draw, ell, union, v

RAMPS = {
    'fur':    ['#17132e', '#2e2850', '#473f78', '#7468a8'],
    'bib':    ['#8a7f9c', '#cdbfd0', '#f6eef0', '#ffffff'],
    'rose':   ['#5e2646', '#a34d6c', '#dc8296', '#f7b6b8'],
    'canopy': ['#7c4a10', '#db941c', '#ffc62e', '#ffec92'],
    'under':  ['#54300e', '#955c18', '#c98522', '#eaae3e'],
    'wood':   ['#3e1e0e', '#7a3f1e', '#b46a34', '#e4a464'],
    'white':  ['#8f9ab8', '#d4d6e4', '#ffffff', '#ffffff'],
    'iris':   ['#1a0d12', '#5e2410', '#c25a16', '#ffa63a'],
    'ink':    ['#0b0a16', '#141126', '#1e1a34', '#2c2748'],
}
A = v(0.06, 0.72, 0.70); A = A / np.linalg.norm(A)          # the way the canopy points: back and up
EX = np.cross(A, v(0, 1, 0)); EX = EX / np.linalg.norm(EX)
EY = np.cross(A, EX)
C = v(0.4, 5.0, 19.5)                                       # the middle of the ball the canopy is cut from
R = 22.5
N = 8


def polar(P):
    q = P - C
    r = np.linalg.norm(q, axis=-1)
    z = q @ A
    return r, np.degrees(np.arccos(np.clip(z / np.maximum(r, 1e-6), -1, 1))), np.arctan2(q @ EY, q @ EX)


def edge(ph):
    """How far down the canopy hangs: points at the ribs, a bow between them like a bat's wing."""
    k = np.abs(np.sin(ph * N / 2))
    return 66 - 11.5 * k ** 0.8


def canopy(P):
    r, th, ph = polar(P)
    sag = 0.9 * np.abs(np.sin(ph * N / 2)) * np.clip(th / 60, 0, 1)
    return np.maximum(np.abs(r - R + sag) - 0.42, (th - edge(ph)) * R / 57.3) * 0.72


def rib(i):
    a = i * 2 * np.pi / N
    d = np.cos(a) * EX + np.sin(a) * EY
    pts = [C + (R - 0.9) * (np.cos(np.radians(t)) * A + np.sin(np.radians(t)) * d) for t in (3, 18, 33, 48, 60, 67.5)]
    return Tube(pts, [0.75, 0.7, 0.65, 0.6, 0.6, 0.9], 0.9).sdf


def flat(name, shift=0.0):
    return lambda P, N_: (np.array([name] * len(P), object), np.full(len(P), shift))


def eye(c, r, gaze):
    c, r, g = v(*c), v(*r), v(*gaze) / np.linalg.norm(gaze)
    h = v(-0.36, -0.7, 0.62); h = h / np.linalg.norm(h)
    def f(P, N_):
        q = (P - c) / r
        q /= np.linalg.norm(q, axis=1, keepdims=True)
        d = q @ g
        name = np.full(len(P), 'white', object); s = np.full(len(P), 0.5)
        m = d > np.cos(0.82); name[m] = 'iris'; s[m] = -0.02 + 0.3 * (q[m, 2] < -0.1)
        m = d > np.cos(0.46); name[m] = 'ink'; s[m] = -0.4
        m = q @ h > np.cos(0.27); name[m] = 'white'; s[m] = 1
        m = q[:, 2] > 0.66 - 0.35 * np.sign(c[0]) * q[:, 0]; name[m] = 'fur'; s[m] = 0.02
        return name, s
    return f


def fur(P, N_):
    name = np.full(len(P), 'fur', object); s = np.zeros(len(P))
    # the dress shirt: a white front that comes to a point, and a pale muzzle
    b = (np.abs(P[:, 0]) < 4.6 * np.clip((P[:, 2] - 7.0) / 9.0, 0, 1) ** 0.7) & (P[:, 1] < -3.0) & (P[:, 2] < 18.2)
    name[b] = 'bib'
    m = (np.hypot(P[:, 0] / 4.0, (P[:, 2] - 21.4) / 2.5) < 1) & (P[:, 1] < -7)
    name[m] = 'bib'; s[m] = -0.05
    w = (np.abs(P[:, 0]) < 2.6) & (P[:, 1] < -9) & (np.abs(P[:, 2] - 20.6 - 0.10 * P[:, 0] ** 2) < 0.42)
    name[w] = 'ink'; s[w] = -0.4
    return name, s


def ear(o):
    # a tall leaf of an ear, broad at the root and pointed
    out = union([cone((0, 0, -4.0), (0, 0, 1.0), 3.9, 3.9), cone((0, 0, 1.0), (o * 1.2, 0, 10.4), 3.9, 0.35)], 1.0); inn = union([cone((0, -2.6, -3.4), (0, -2.6, 0.6), 2.5, 2.5), cone((0, -2.6, 0.6), (o * 1.0, -1.1, 8.2), 2.5, 0.2)], 1.0)
    t = np.radians(33 * o)
    M = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
    at = v(o * 7.4, -3.4, 31.6)
    local = lambda P: (P - at) @ M
    return (lambda P: out(local(P))), (lambda P: inn(local(P)))


def parts():
    apex = C + A * R
    hook = Tube([(0.3, 1.0, 7), (0.2, 1.4, 0), (0.0, 1.0, -4.6), (-0.4, -1.4, -7.4), (-1.0, -4.8, -7.8), (-1.6, -7.8, -5.4), (-1.9, -8.8, -2.4)], [1.7, 1.45, 1.45, 1.5, 1.5, 1.55, 1.9])
    q = [
        Part('canopy', canopy, lambda P, N_: (np.where((polar(P)[0] > R - 0.35 - 0.5 * np.abs(np.sin(polar(P)[2] * N / 2)) * np.clip(polar(P)[1] / 60, 0, 1)), 'canopy', 'under').astype(object), np.where(np.floor(polar(P)[2] * N / (2 * np.pi)) % 2 == 0, 0.0, -0.10))),
        Part('ribs', union([rib(i) for i in range(N)]), flat('fur', 0.02)),
        Part('ferrule', union([cone(tuple(apex - A * 0.6), tuple(apex + A * 5.0), 1.3, 0.55), ell((1.9, 1.9, 1.9), tuple(apex))]), flat('wood', 0.05)),
        # its arms: up behind the shoulders to the hub, where the fingers of the canopy begin
        Part('arms', union([cone((o * 5.8, 2.4, 16.8), (o * 9.8, 8.4, 27.0), 2.0, 1.4) for o in (1, -1)] + [cone((o * 9.8, 8.4, 27.0), tuple(C + A * (R - 2.0) + v(o * 1.5, 0, 0)), 1.4, 1.1) for o in (1, -1)]), flat('fur', 0.0)),
        Part('handle', hook.sdf, flat('wood', 0.05)),
        Part('body', union([ell((6.4, 5.8, 7.0), (0, 0.4, 13.0)), ell((2.8, 2.8, 3.4), (0, 0.6, 6.6)), ell((9.8, 7.8, 7.6), (0, -2.4, 25.0)), ell((4.2, 2.0, 2.4), (0, -8.8, 21.8)), ell((5.0, 3.6, 3.2), (5.4, 2.0, 16.6)), ell((5.0, 3.6, 3.2), (-5.4, 2.0, 16.6))], 2.2), fur, line='body'),
        Part('feet', union([ell((2.1, 2.7, 1.6), (4.4, -3.4, 6.0)), ell((2.1, 2.7, 1.6), (-4.4, -3.4, 6.0))]), flat('fur', -0.05)),
        Part('nose', ell((1.5, 0.8, 0.9), (0, -10.7, 23.0)), flat('rose', -0.1)),
        Part('fangs', union([cone((2.0, -9.9, 20.4), (2.05, -10.0, 18.6), 0.85, 0.2), cone((-2.0, -9.9, 20.4), (-2.05, -10.0, 18.6), 0.85, 0.2)]), flat('white', 0.3)),
        Part('eye L', ell((3.7, 2.8, 4.1), (4.9, -7.6, 26.2)), eye((4.9, -7.6, 26.2), (3.7, 2.8, 4.1), (0.12, -1, -0.02)), line='eyeL'),
        Part('eye R', ell((3.7, 2.8, 4.1), (-4.9, -7.6, 26.2)), eye((-4.9, -7.6, 26.2), (3.7, 2.8, 4.1), (0.12, -1, -0.02)), line='eyeR'),
    ]
    for o in (1, -1):
        a, b = ear(o)
        q += [Part(f'ear {o}', a, flat('fur'), line='ear'), Part(f'ear in {o}', b, flat('rose', -0.05), line='ear')]
    return q


if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for side, dy in (('front', 0), ('back', 180)):
        draw(parts(), RAMPS, -36 + dy, 8, 1.98, centre=(0, 5, 20), ss=2).save(out / f'gampire-{side}.png')
