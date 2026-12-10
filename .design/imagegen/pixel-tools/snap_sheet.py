"""Snap a whole pixel-art sheet (flat magenta, art pixels a few px each) back to its art grid, then cut the sprites.

    python snap_sheet.py <sheet.png> <cols> <rows> <names.txt> <out_dir> [min_block max_block]

1. One grid for the whole sheet: for each axis, the block size and phase where the most colour edges fall on grid lines
   (searched finely in [min_block, max_block]), so every sprite on the sheet shares the same art pixel.
2. Each art pixel takes the majority colour of its inner half (no blending); magenta and magenta-tinted fringe go
   transparent.
3. Every connected shape goes to the cell its centre falls in; each sprite is written at art resolution, bottom-centred
   on a square canvas of at least 128 (3 px above the bottom edge), plus a 4x nearest preview.
"""
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def is_magenta(r, g, b):
    return (r > 140) & (b > 110) & (g < 110) & (b > g + 50)


def best_grid(prof, lo, hi):
    best = (0.0, 0.0, 0.0)
    for b in np.arange(lo, hi, 0.0025):
        for ph in np.arange(0, b, 0.05):
            idx = np.round(np.arange(ph, len(prof) - 1, b)).astype(int)
            s = prof[idx].sum() / prof.sum() * b
            if s > best[0]:
                best = (s, b, ph)
    return best


def main(src, cols, rows, names_file, out_dir, lo="3.9", hi="4.4"):
    cols, rows, lo, hi = int(cols), int(rows), float(lo), float(hi)
    names = [n.strip() for n in Path(names_file).read_text().splitlines() if n.strip()]
    im = np.asarray(Image.open(src).convert("RGB")).astype(int)
    H, W, _ = im.shape
    grids = []
    for axis in (1, 0):
        edges = np.abs(np.diff(im, axis=axis)).sum(-1) > 60
        grids.append(best_grid(edges.sum(axis=0 if axis == 1 else 1).astype(float), lo, hi))
    (sx, bx, px), (sy, by, py) = grids
    print(f"grid x: block {bx:.4f} phase {px:.2f} score {sx:.2f}; y: block {by:.4f} phase {py:.2f} score {sy:.2f}")
    gx = np.arange(px, W + 0.01, bx)
    gy = np.arange(py, H + 0.01, by)
    art = np.zeros((len(gy) - 1, len(gx) - 1, 4), np.uint8)
    for j in range(len(gy) - 1):
        a, b = int(round(gy[j])), int(round(gy[j + 1]))
        for i in range(len(gx) - 1):
            c, d = int(round(gx[i])), int(round(gx[i + 1]))
            my, mx = max(1, (b - a) // 4), max(1, (d - c) // 4)
            cell = im[a + my: b - my, c + mx: d - mx].reshape(-1, 3)
            if len(cell) == 0:
                cell = im[a:b, c:d].reshape(-1, 3)
            keys = cell // 12
            top = Counter(map(tuple, keys.tolist())).most_common(1)[0][0]
            r, g, bb = (int(v) for v in cell[(keys == top).all(1)].mean(0).round())
            art[j, i] = (r, g, bb, 0 if is_magenta(r, g, bb) else 255)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(art, "RGBA").save(out / "_sheet-art.png")
    AH, AW = art.shape[:2]
    labels, n = ndimage.label(art[..., 3] > 0)
    centres = ndimage.center_of_mass(np.ones_like(labels), labels, range(1, n + 1))
    masks = [np.zeros((AH, AW), bool) for _ in range(cols * rows)]
    for k, (cy, cx) in enumerate(centres):
        masks[min(rows - 1, int(cy / (AH / rows))) * cols + min(cols - 1, int(cx / (AW / cols)))] |= labels == k + 1
    for name, mask in zip(names, masks):
        if name == "-" or not mask.any():
            continue
        ys, xs = np.nonzero(mask)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        spr = art[y0:y1, x0:x1].copy()
        spr[~mask[y0:y1, x0:x1]] = 0
        w, h = x1 - x0, y1 - y0
        size = max(128, ((max(w, h + 3) + 7) // 8) * 8)
        canvas = np.zeros((size, size, 4), np.uint8)
        canvas[size - 3 - h: size - 3, (size - w) // 2: (size - w) // 2 + w] = spr
        Image.fromarray(canvas, "RGBA").save(out / f"{name}.png")
        Image.fromarray(canvas, "RGBA").resize((size * 4, size * 4), Image.NEAREST).save(out / f"{name}@4x.png")
        print(f"{name}: {w} x {h} art px on {size}x{size}")


if __name__ == "__main__":
    main(*sys.argv[1:])
