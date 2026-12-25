"""Pixel art drawn in code: a creature is a list of simple solid shapes, looked at on its own art grid.

No image model and no shrinking of a smooth picture: every art pixel picks one flat tone (the one most of its samples
hit), tones come in three hard steps per colour, parts are separated by one-pixel lines in the darkest shade of what
lies behind, and a dark outline runs round the silhouette. Front and back are the same shapes from two sides, so the
design cannot drift between them. The frame is the model tools' own: Z up, the creature faces -Y, +X is its left.

    parts = [Part('body', sdf, paint), ...]          # sdf(P) -> distance, paint(P, N) -> (ramp index, tone shift)
    im = draw(parts, RAMPS, yaw=-38, pitch=14, px=2.1)   # yaw < 0 faces the viewer's left; + 180 for the back
"""
from dataclasses import dataclass, field as dfield
from typing import Callable

import numpy as np
from PIL import Image

SIZE = 128


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def v(*a):
    return np.array(a, float)


# ---- shapes (vectorised signed distances) ----

def ell(r, c):
    r, c = v(*r), v(*c)
    def f(P):
        q = P - c
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
    return f


def cone(a, b, ra, rb):
    a, b = v(*a), v(*b)
    d = b - a
    L = d @ d
    def f(P):
        t = np.clip(((P - a) @ d) / L, 0, 1)
        return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    return f


def cyl(a, b, ra, rb, k=0.15):
    """A flat-ended drum or cone from a to b."""
    a, b = v(*a), v(*b)
    d = b - a
    L = np.linalg.norm(d)
    d = d / L
    def f(P):
        q = P - a
        h = q @ d
        rad = np.linalg.norm(q - h[..., None] * d, axis=-1)
        t = np.clip(h / L, 0, 1)
        e = np.stack([rad - (ra + (rb - ra) * t), np.abs(h - L / 2) - L / 2], -1)
        return np.minimum(e.max(-1), 0) + np.linalg.norm(np.maximum(e, 0), axis=-1) - k
    return f


def union(fs, k=0.0):
    def f(P):
        d = fs[0](P)
        for g in fs[1:]:
            e = g(P)
            if k > 0:
                h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
                d = e + (d - e) * h - k * h * (1 - h)
            else:
                d = np.minimum(d, e)
        return d
    return f


def cut(f, g):
    return lambda P: np.maximum(f(P), -g(P))


class Tube:
    """A swept round tube through `pts` with radii `rad`: `sdf`, and `at(P)` -> (t 0..1, offset from the axis)."""

    def __init__(self, pts, rad, scale=0.95):
        self.p, self.r, self.scale = np.array(pts, float), np.array(rad, float), scale

    def near(self, P):
        flat = P.reshape(-1, 3)
        out = np.full(len(flat), 1e9)
        idx = np.zeros(len(flat))
        n = len(self.p) - 1
        for i in range(n):
            a, b = self.p[i], self.p[i + 1]
            d = b - a
            t = np.clip(((flat - a) @ d) / max(d @ d, 1e-9), 0, 1)
            e = np.linalg.norm(flat - a - t[:, None] * d, axis=1) - (self.r[i] + (self.r[i + 1] - self.r[i]) * t)
            m = e < out
            out[m] = e[m]
            idx[m] = (i + t[m]) / n
        return out.reshape(P.shape[:-1]), idx.reshape(P.shape[:-1])

    def sdf(self, P):
        return self.near(P)[0] * self.scale

    def at(self, P):
        _, t = self.near(P)
        k = np.clip(t * (len(self.p) - 1), 0, len(self.p) - 1.001)
        i = k.astype(int)
        f = (k - i)[..., None]
        return t, P - (self.p[i] * (1 - f) + self.p[i + 1] * f)


@dataclass
class Part:
    name: str
    sdf: Callable
    paint: Callable
    line: str = ''          # parts of one line group have no line between them (default: its own name)
    lit: bool = False       # flames and lamps: paint alone chooses the tone
    lo: tuple = ()
    group: str = dfield(default='')


def turn(yaw, pitch):
    y, p = np.radians(yaw), np.radians(pitch)
    Rz = np.array([[np.cos(y), -np.sin(y), 0], [np.sin(y), np.cos(y), 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
    return Rx @ Rz


def draw(parts, ramps, yaw, pitch, px, tones=(0.40, 0.86), light=(-0.55, -0.55, 0.75), outline='#1b1d2b', ss=3, stamps=(), pad=3, centre=None, lines=1.3, debug=False):
    """`px` art pixels per unit. Returns an RGBA image SIZE x SIZE, the feet `pad` px above the bottom edge."""
    M = turn(yaw, pitch)                       # world -> view (view: x right, y away, z up)
    n = SIZE * ss
    u = (np.arange(n) + 0.5) / ss - SIZE / 2
    gx, gz = np.meshgrid(u / px, -u / px)
    c = v(*(centre or (0, 0, 24)))
    O = np.stack([gx, np.full_like(gx, -90.0), gz], -1) @ M + c
    D = v(0, 1, 0) @ M
    # each part is marched on its own, and only along the rays through the ball round it
    g = np.stack(np.meshgrid(*[np.linspace(-46, 46, 47)] * 3, indexing='ij'), -1) + c
    t = np.full(gx.shape, 999.0)
    who = np.zeros(gx.shape, int)
    for i, q in enumerate(parts):
        near = g[q.sdf(g) < 2.2]
        if not len(near):
            continue
        mid = (near.min(0) + near.max(0)) / 2
        R = np.linalg.norm(near - mid, axis=1).max() + 1.5
        w = O - mid
        s0 = -(w @ D)
        miss = np.linalg.norm(w + s0[..., None] * D, axis=-1)
        idx = np.argwhere(miss < R)
        half = np.sqrt(R * R - miss[tuple(idx.T)] ** 2)
        ti, end = s0[tuple(idx.T)] - half, s0[tuple(idx.T)] + half
        base = O[tuple(idx.T)]
        on = np.arange(len(idx))
        for _ in range(70):
            if not len(on):
                break
            d = q.sdf(base[on] + ti[on][:, None] * D)
            h = d < 0.03
            j = idx[on[h]]
            old = t[tuple(j.T)]
            nt = ti[on[h]]
            m = nt < old
            t[tuple(j[m].T)] = nt[m]
            who[tuple(j[m].T)] = i
            ti[on] += np.maximum(d, 0.03) * 0.92
            on = on[~h & (ti[on] < end[on])]
    hit = t < 900
    t = np.where(hit, t, 0.0)
    P = O + t[..., None] * D
    colour = np.full(gx.shape, -1, int)        # ramp * 4 + tone
    L = v(*light)
    L = (L / np.linalg.norm(L)) @ M            # the light belongs to the viewer: upper left, a little in front
    names = list(ramps)
    for i, q in enumerate(parts):
        m = hit & (who == i)
        if not m.any():
            continue
        p = P[m]
        e = 0.12
        N = np.stack([q.sdf(p + e * a) - q.sdf(p - e * a) for a in np.eye(3)], -1)
        N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
        ramp, shift = q.paint(p, N)
        ri = np.array([names.index(r) for r in ramps])[ramp] if isinstance(ramp, np.ndarray) and ramp.dtype != object else np.array([names.index(r) for r in np.broadcast_to(ramp, len(p))])
        if q.lit:
            tone = np.clip(np.broadcast_to(shift, len(p)), 0, 3).astype(int)
        else:
            occ = np.min(np.stack([r.sdf(p + N * 2.2) for r in parts], -1), -1) / 2.2
            val = 0.5 + 0.5 * (N @ L) + shift - 0.30 * np.clip(0.8 - occ, 0, 1)
            tone = 1 + (val > tones[0]).astype(int) + (val > tones[1]).astype(int)
        colour[m] = ri * 4 + tone
    # one tone per art pixel: the one most samples hit
    H = SIZE
    col = np.full((H, H), -1)
    dep = np.full((H, H), 999.0)
    grp = np.full((H, H), -1)
    groups = [q.line or q.name for q in parts]
    gid = {g: i for i, g in enumerate(dict.fromkeys(groups))}
    part_group = np.array([gid[g] for g in groups])
    for j in range(H):
        for i in range(H):
            cell = colour[j * ss:(j + 1) * ss, i * ss:(i + 1) * ss].ravel()
            if (cell >= 0).sum() * 2 < ss * ss:
                continue
            k = cell[cell >= 0]
            best = np.bincount(k).argmax()
            col[j, i] = best
            mm = cell == best
            dep[j, i] = np.median(t[j * ss:(j + 1) * ss, i * ss:(i + 1) * ss].ravel()[mm])
            grp[j, i] = np.bincount(part_group[who[j * ss:(j + 1) * ss, i * ss:(i + 1) * ss].ravel()[mm]]).argmax()
    out = np.zeros((H, H, 4), np.uint8)
    table = [rgb(h) for r in ramps.values() for h in r]
    solid = col >= 0
    line = np.zeros((H, H), bool)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
        o = np.roll(np.roll(dep, -dy, 0), -dx, 1)
        og = np.roll(np.roll(grp, -dy, 0), -dx, 1)
        os = np.roll(np.roll(solid, -dy, 0), -dx, 1)
        line |= solid & os & (((og != grp) & (dep > o + 0.15)) | (dep > o + lines * 3.2))
    for j, i in np.argwhere(solid):
        k = col[j, i]
        out[j, i] = (*table[k - k % 4 if line[j, i] else k], 255)
    # flatten single stray pixels (keeps the big flat areas clean)
    a = out.copy()
    for j, i in np.argwhere(solid & ~line):
        if 0 < j < H - 1 and 0 < i < H - 1:
            ns = [tuple(a[j - 1, i]), tuple(a[j + 1, i]), tuple(a[j, i - 1]), tuple(a[j, i + 1])]
            if tuple(a[j, i]) not in ns:
                best = max(set(ns), key=ns.count)
                if best[3] and ns.count(best) >= 2:
                    out[j, i] = best
    M_ = M
    def project(p):
        q = M_ @ (v(*p) - c)
        return q[0] * px + SIZE / 2, -q[2] * px + SIZE / 2
    for s in stamps:
        s(out, project)
    al = out[..., 3] > 0
    edge = ~al & (np.roll(al, 1, 0) | np.roll(al, -1, 0) | np.roll(al, 1, 1) | np.roll(al, -1, 1))
    out[edge] = (*rgb(outline), 255)
    im = Image.fromarray(out)
    im = im.crop(im.getchannel('A').getbbox())
    if max(im.size) > SIZE - 2:
        raise SystemExit(f'sprite is {im.size}, over {SIZE - 2}: lower px')
    canvas = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    canvas.alpha_composite(im, ((SIZE - im.width) // 2, SIZE - im.height - pad))
    return canvas


def pixels(rows, key):
    """A little picture by hand: rows of letters, `key` maps a letter to a colour ('.' stays as it is)."""
    return [[key.get(ch) for ch in r] for r in rows]


def stamp(at, rows, key, ox=0, oy=0):
    """Sets hand-drawn pixels with their middle at the projected 3D point `at`."""
    g = pixels(rows, key)
    def f(out, project):
        x, y = project(at)
        x0, y0 = int(round(x - len(g[0]) / 2)) + ox, int(round(y - len(g) / 2)) + oy
        for j, r in enumerate(g):
            for i, c in enumerate(r):
                if c and 0 <= y0 + j < SIZE and 0 <= x0 + i < SIZE:
                    out[y0 + j, x0 + i] = (*rgb(c), 255)
    return f
