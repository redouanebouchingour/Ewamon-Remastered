"""Repaint magenta-blended fringe on snapped sprites (lossy sheet copy on flat magenta).

    python clean_fringe.py <dir> <name>[=r,g,b] [...]   (=r,g,b forces the outline colour)

1. Outline: an opaque pixel touching transparency (8-neighbourhood) or another fixed rim pixel, that leans magenta
   (red and blue both well above green), takes the sprite's outline colour: the most common dark, non-magenta rim colour.
2. Sparks: small detached pieces (under 40 px, away from the main body) are lightning; each of their pixels is mapped
   to the spark palette by brightness (bright yellow, or warm yellow for darker ones), so the magenta tint goes.
Writes <name>.png in place and prints how many pixels changed.
"""
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

SPARK_HI, SPARK_LO = (255, 222, 92), (232, 168, 48)


def leans_magenta(px):
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    return (r > g + 22) & (b > g + 22) & (b > r - 90)


def main(d, *names):
    for spec in names:
        name, _, forced = spec.partition("=")
        p = Path(d) / f"{name}.png"
        a = np.asarray(Image.open(p).convert("RGBA")).astype(int).copy()
        op = a[..., 3] > 0
        rgb = a[..., :3]
        labels, n = ndimage.label(op, structure=np.ones((3, 3)))
        sizes = ndimage.sum(op, labels, range(1, n + 1))
        main_lab = int(np.argmax(sizes)) + 1
        body = labels == main_lab
        changed = 0
        # sparks: small detached pieces
        for k in range(1, n + 1):
            if k == main_lab or sizes[k - 1] >= 40:
                continue
            m = labels == k
            lum = rgb[m].mean(-1)
            cols = np.where(lum[:, None] > 150, SPARK_HI, SPARK_LO)
            rgb[m] = cols
            changed += int(m.sum())
        # outline: rim pixels that lean magenta, grown inward while still magenta-leaning
        transparent = ~op
        rim = body & ndimage.binary_dilation(transparent, structure=np.ones((3, 3)))
        mag = leans_magenta(rgb) & body
        darkrim = rim & ~mag & (rgb.sum(-1) < 200)
        outline = tuple(int(v) for v in forced.split(",")) if forced else Counter(map(tuple, (rgb[darkrim] // 6 * 6).tolist())).most_common(1)[0][0] if darkrim.any() else (28, 31, 51)
        fix = rim & mag
        for _ in range(2):
            grown = ndimage.binary_dilation(fix, structure=np.ones((3, 3))) & mag & body & ~fix
            if not grown.any():
                break
            fix |= grown
        rgb[fix] = outline
        changed += int(fix.sum())
        a[..., :3] = rgb
        Image.fromarray(a.astype(np.uint8), "RGBA").save(p)
        left = int((leans_magenta(rgb) & op).sum())
        print(f"{name}: outline {outline}, {changed} px repainted, {left} magenta-leaning px left")


if __name__ == "__main__":
    main(*sys.argv[1:])
