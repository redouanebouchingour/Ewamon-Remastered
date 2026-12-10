"""Idle loops for native-resolution pixel sprites on a 2D bone rig (the legendary trio of Body, Mind and Soul).

The same idea as rig_forms.py (the painted Majin / Tenjin forms), run on the sprite's own art grid instead of a 1024²
painting, so every page stays real pixel art; the pages are enlarged nearest-neighbour afterwards like the still.

- Bones per sprite and side live in pixel_rigs.py, in art pixels of the still (184² for the trio). A bone is a segment
  with a role, a draw depth and optionally a box (the only pixels it may own), a colour class (`mask`: it owns only
  gold, cyan, ... pixels, so a ring is not dragged along by the flame passing through it), a radius (`r`, a thick
  bone) and `comp` (a seed point: the bone owns that whole connected piece, for parts that float free).
- Motion is per bone: `rot` terms (degrees, cycles per loop, phase) and `mv` terms (art px in x and y, cycles per loop,
  phase in x and in y: an orbit when the phases differ by a quarter turn). Each bone turns about its pivot, inherits
  its parent's transform, and roots (no parent) move by their own `mv` only. Cycles per loop are whole numbers, so
  every loop is seamless; every motion is offset so frame 0 is the rest pose and page 0 is the still itself (asserted).
- Weights: each pixel belongs to the nearest bone that may own it, and blends with that bone's parent, children and
  siblings by distance (full weight on the boundary, falling off over SIGMA art px), smoothed; `rigid` bones and
  `comp` pieces do not blend at all and slide over what they touch, in `depth` order.
- Every opaque pixel is split into 8x8 sub-pixels and pushed forward through the skin. An output pixel takes the
  majority colour of the front-most part covering a quarter of it, and is opaque when sub-pixels cover 40 % of it, so
  the outline neither grows nor erodes; enclosed tears are filled from their neighbours, but the still's own gaps
  (between fingers, inside a ring) stay open.

    python rig_pixel.py <id> <front|back> <out.webp> [--frames 24] [--ms 125] [--scale 5] [--labels <png>]
                        [--preview <gif>] [--sheet <png>] [--npy <npy>]

The still is read from `assets-src/imagegen/trio-anim/stills/<side>/<id>(<side>).png` (its 920² source, 5x the art)
or `--src`. The canvas is padded to the room the sprite pipeline allows around the still (every page must fit the
static frame's 1024² cell under the static transform), and the script fails if a page leaves that room.
"""
import argparse
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from pixel_rigs import RIGS, SETTINGS  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('id'); ap.add_argument('side'); ap.add_argument('out')
ap.add_argument('--frames', type=int, default=24); ap.add_argument('--ms', type=int, default=125)
ap.add_argument('--scale', type=int, default=5)
ap.add_argument('--src', default=None); ap.add_argument('--labels'); ap.add_argument('--preview'); ap.add_argument('--sheet')
ap.add_argument('--npy')
args = ap.parse_args()

SRC = args.src or f'assets-src/imagegen/trio-anim/stills/{args.side}/{args.id}({args.side}).png'
big = np.asarray(Image.open(SRC).convert('RGBA'))
K = args.scale
assert big.shape[0] % K == 0 and big.shape[1] % K == 0, 'the source must be the art enlarged K x'
ART = big[::K, ::K].copy()
assert (np.repeat(np.repeat(ART, K, 0), K, 1) == big).all(), f'{SRC} is not the art enlarged {K}x nearest-neighbour'
ART[..., 3] = np.where(ART[..., 3] > 0, 255, 0)
SET = SETTINGS.get(args.id, {})
SIGMA = SET.get('sigma', 6.0)

# ---- the room the sprite pipeline allows (normalize.ts computePlacement: longest bbox edge to 0.86 of 1024, the
# bottom on V = 0.92): the union of every page must fit the 1024² cell under the still's transform ----
ys, xs = np.nonzero(ART[..., 3])
bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
sc = round(0.86 * 1024) / max(bx1 - bx0, by1 - by0)
tw, th = (bx1 - bx0) * sc, (by1 - by0) * sc
room = dict(left=bx0 - ((1024 - tw) / 2) / sc, right=bx1 + ((1024 - tw) / 2) / sc,
            top=by0 - (942 - th) / sc, bottom=by1 + (1024 - 942) / sc)
# pad the canvas to cover that room (whole art px, the same on every side so the still stays centred)
PAD = int(math.ceil(max(0, -room['left'], room['right'] - ART.shape[1], -room['top'], room['bottom'] - ART.shape[0]))) + 1
IMG = np.zeros((ART.shape[0] + 2 * PAD, ART.shape[1] + 2 * PAD, 4), np.uint8)
IMG[PAD:PAD + ART.shape[0], PAD:PAD + ART.shape[1]] = ART
H, W = IMG.shape[:2]
ROOM = (room['left'] + PAD, room['top'] + PAD, room['right'] + PAD, room['bottom'] + PAD)

RIG = RIGS[args.id][args.side]
NAMES = list(RIG)


def P(pt):
    return np.array(pt, float) + PAD


def bone(n):
    b = RIG[n]
    box = b.get('box')
    return dict(parent=b.get('parent'), pivot=P(b['pivot']), end=P(b.get('end') or b['pivot']), role=b.get('role', 'part'),
                depth=b.get('depth', 3), box=None if box is None else (box[0] + PAD, box[1] + PAD, box[2] + PAD, box[3] + PAD),
                nobox=[(x0 + PAD, y0 + PAD, x1 + PAD, y1 + PAD) for x0, y0, x1, y1 in b.get('nobox', [])],
                r=b.get('r', 0), mask=b.get('mask'), comp=None if b.get('comp') is None else P(b['comp']),
                rigid=b.get('rigid', False) or b.get('comp') is not None, claim=b.get('claim', False),
                rot=b.get('rot', []), mv=b.get('mv', []))


B = {n: bone(n) for n in NAMES}
for n, b in B.items():
    if b['parent'] is not None:
        assert b['parent'] in B, f'{n}: no parent {b["parent"]}'

# ---- colour classes ----
R_, G_, B_ = [IMG[..., k].astype(int) for k in range(3)]
OP = IMG[..., 3] > 0
CLASSES = {
    # gold trim, rings, chains, shackles: warm, red over green over blue, little blue
    'gold': (R_ >= G_) & (G_ > B_ + 12) & (R_ - B_ > 50) & (R_ > 90),
    # cyan flames and spirit flesh
    'cyan': (G_ > R_ + 25) & (B_ > R_ + 20),
}
# gold and what rims it (its dark outline, its white glints), but never a flame
CLASSES['goldrim'] = ~CLASSES['cyan'] & ndimage.binary_dilation(CLASSES['gold'] & OP, structure=np.ones((3, 3)), iterations=2)
CLASSES['notgold'] = ~CLASSES['gold']
CLASSES['notcyan'] = ~CLASSES['cyan']


def maskof(spec):
    if spec is None:
        return np.ones((H, W), bool)
    m = np.zeros((H, W), bool)
    for s in spec.split('|'):
        m |= CLASSES[s]
    return m


# ---- weights ----
V, U = np.mgrid[0:H, 0:W].astype(float) + 0.5


def seg_dist(a, b):
    d = b - a
    t = np.clip(((U - a[0]) * d[0] + (V - a[1]) * d[1]) / max(d @ d, 1e-9), 0, 1)
    return np.hypot(U - (a[0] + t * d[0]), V - (a[1] + t * d[1]))


dist = np.stack([np.maximum(seg_dist(B[n]['pivot'], B[n]['end']) - B[n]['r'], 0) for n in NAMES])
colok = np.stack([maskof(B[n]['mask']) for n in NAMES])
inbox = np.stack([np.ones((H, W), bool) if B[n]['box'] is None else
                  (U >= B[n]['box'][0]) & (U < B[n]['box'][2]) & (V >= B[n]['box'][1]) & (V < B[n]['box'][3]) for n in NAMES])
for i, n in enumerate(NAMES):   # boxes cut out of a bone's box (a thigh the fist hangs beside)
    for x0, y0, x1, y1 in B[n]['nobox']:
        inbox[i] &= ~((U >= x0) & (U < x1) & (V >= y0) & (V < y1))
allowed = inbox & colok
label = np.where(allowed, dist, dist + 1e6).argmin(0)
# pixels no bone may own (in a seam between boxes) join the nearest pixel that has an owner
orphans = OP & ~allowed.any(0)
if orphans.any():
    _, (ny_, nx_) = ndimage.distance_transform_edt(~(OP & ~orphans), return_indices=True)
    label[orphans] = label[ny_[orphans], nx_[orphans]]
# pieces: a seeded bone owns its whole connected component (8-connected), whatever is nearer
comp_lab, _ = ndimage.label(OP, structure=np.ones((3, 3)))
owned_piece = np.zeros((H, W), bool)
for i, n in enumerate(NAMES):
    c = B[n]['comp']
    if c is None:
        continue
    cy, cx = int(c[1]), int(c[0])
    k = comp_lab[cy, cx]
    assert k > 0, f'{n}: comp seed {tuple(c - PAD)} is not on the sprite'
    sel = (comp_lab == k) & inbox[i]
    label[sel] = i; owned_piece |= sel
for i, n in enumerate(NAMES):   # a claiming bone owns every pixel of its box (and colour class)
    if B[n]['claim']:
        sel = inbox[i] & colok[i] & OP
        label[sel] = i; owned_piece |= sel
# a piece owns its piece and nothing else: no other pixel may fall to it by distance
for i, n in enumerate(NAMES):
    if (B[n]['comp'] is not None or B[n]['claim']):
        stray = (label == i) & ~owned_piece
        if stray.any():
            alt = np.where(allowed, dist, dist + 1e6); alt[i] = np.inf
            for j, m in enumerate(NAMES):
                if B[m]['comp'] is not None or B[m]['claim']:
                    alt[j] = np.inf
            label[stray] = alt[:, stray].argmin(0)
rigid = np.array([B[n]['rigid'] for n in NAMES])
kin = np.eye(len(NAMES), dtype=bool)
for i, n in enumerate(NAMES):
    p = B[n]['parent']
    if p is not None:
        j = NAMES.index(p); kin[i, j] = kin[j, i] = True
for i, n in enumerate(NAMES):   # siblings that touch blend, not tear
    for j, m in enumerate(NAMES):
        if B[n]['parent'] is not None and B[n]['parent'] == B[m]['parent']:
            kin[i, j] = True
for g in (i for i, n in enumerate(NAMES) if B[n]['role'] == 'ground'):   # the hips squash, not tear
    for j in (i2 for i2, n in enumerate(NAMES) if B[n]['role'] == 'body'):
        kin[g, j] = kin[j, g] = True
for i in np.nonzero(rigid)[0]:
    kin[i, :] = False; kin[:, i] = False; kin[i, i] = True
dmin = np.take_along_axis(dist, label[None], 0)[0]
Wt = np.exp(-((dist - dmin) / SIGMA) ** 2).astype(np.float32)
Wt *= kin[:, label]
Wt *= colok | (np.arange(len(NAMES))[:, None, None] == label[None])   # a gold-only bone never drags a flame pixel
Wt[:, owned_piece] = 0
Wt[label[owned_piece], np.nonzero(owned_piece)[0], np.nonzero(owned_piece)[1]] = 1
sm = SET.get('smooth', 1.5)
if sm > 0:
    solo = rigid[label] | owned_piece
    Ws = np.stack([ndimage.gaussian_filter(w, sm) for w in Wt])
    Ws *= kin[:, label] & (colok | (np.arange(len(NAMES))[:, None, None] == label[None]))
    Wt = np.where(solo[None], Wt, Ws)
Wt /= np.maximum(Wt.sum(0, keepdims=True), 1e-6)
# unique per bone (its depth, then rig order: a child over its parent), so folding parts never interleave
ZOF = np.array([B[n]['depth'] * 32 + i for i, n in enumerate(NAMES)])

if args.labels:
    rng = np.random.default_rng(7)
    pal = rng.integers(60, 255, (len(NAMES), 3))
    img = (pal[label] * 0.6 + IMG[..., :3] * 0.4).astype(np.uint8)
    img[~OP] = (pal[label][~OP] * 0.10).astype(np.uint8)
    S = 6
    im = Image.fromarray(img).resize((W * S, H * S), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for i, n in enumerate(NAMES):
        a, e = B[n]['pivot'] * S, B[n]['end'] * S
        d.line([tuple(a), tuple(e)], fill=(255, 255, 255), width=2)
        d.ellipse([a[0] - 4, a[1] - 4, a[0] + 4, a[1] + 4], outline=(255, 255, 255))
        d.text(tuple(a + 5), n, fill=(255, 255, 255))
    d.rectangle([ROOM[0] * S, ROOM[1] * S, ROOM[2] * S, ROOM[3] * S], outline=(255, 80, 80))
    im.save(args.labels)
    print('labels', args.labels)
    sys.exit()


# ---- motion ----
def rot(deg):
    r = math.radians(deg)
    return np.array([[math.cos(r), -math.sin(r)], [math.sin(r), math.cos(r)]])


def terms(t, n_frames):
    s = 2 * math.pi * t / n_frames
    ang, mov = {}, {}
    for n in NAMES:
        b = B[n]
        ang[n] = sum(a * math.sin(f * s + ph) for a, f, ph in b['rot'])
        mx = sum(ax * math.sin(f * s + px) for ax, ay, f, px, py in b['mv'])
        my = sum(ay * math.sin(f * s + py) for ax, ay, f, px, py in b['mv'])
        mov[n] = np.array([mx, my])
    return ang, mov


def pose(t, n_frames):
    """Bone transforms (R, rest pivot, world pivot) for frame t, minus frame 0's motion, so frame 0 is the rest pose."""
    a, m = terms(t, n_frames)
    a0, m0 = terms(0, n_frames)
    T = {}

    def place(n):
        if n in T:
            return T[n]
        b = B[n]
        R = rot(a[n] - a0[n]); mv = m[n] - m0[n]
        if b['parent'] is None:
            Pn = b['pivot'] + mv
        else:
            Rp, pp, Pp = place(b['parent'])
            R = Rp @ R; Pn = Rp @ (b['pivot'] - pp) + Pp + mv
        T[n] = (R, b['pivot'], Pn)
        return T[n]

    for n in NAMES:
        place(n)
    return T


def pack(f):
    f = f.astype(np.uint32)
    return (f[..., 0] << 24) | (f[..., 1] << 16) | (f[..., 2] << 8) | f[..., 3]


def unpack(p):
    return np.stack([(p >> 24) & 255, (p >> 16) & 255, (p >> 8) & 255, p & 255], -1).astype(np.uint8)


def fill_holes(p, protect):
    """A transparent, unprotected pixel with at least 5 of its 8 neighbours opaque takes the most common neighbour
    colour; then a transparent pixel between two opaque ones (left / right or up / down) closes a 1 px crack."""
    for _ in range(2):
        op = (p & 255) > 0
        nb = [np.roll(p, (dy, dx), (0, 1)) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
        cnt = sum(((q & 255) > 0).astype(np.int32) for q in nb)
        hole = ~op & ~protect & (cnt >= 5)
        if not hole.any():
            break
        cand = np.stack([q[hole] for q in nb])
        best = cand[0].copy(); bestn = np.zeros(len(best), np.int32)
        for q in cand:
            nn = ((cand == q) & ((cand & 255) > 0)).sum(0)
            better = ((q & 255) > 0) & (nn > bestn)
            best[better] = q[better]; bestn[better] = nn[better]
        p = p.copy(); p[hole] = best
    op = (p & 255) > 0
    out = p.copy()
    for dy, dx in ((0, 1), (1, 0)):
        a, b = np.roll(p, (dy, dx), (0, 1)), np.roll(p, (-dy, -dx), (0, 1))
        crack = ~op & ~protect & ((a & 255) > 0) & ((b & 255) > 0) & ((out & 255) == 0)
        out[crack] = a[crack]
    return out


# the still's own gaps (between fingers, inside a ring): skinned with the frame, and the hole fill leaves them open
_k = np.ones((3, 3)); _k[1, 1] = 0
_slit = (np.roll(OP, 1, 1) & np.roll(OP, -1, 1)) | (np.roll(OP, 1, 0) & np.roll(OP, -1, 0))
gy_, gx_ = np.nonzero(~OP & ((ndimage.convolve(OP.astype(int), _k, mode='constant') >= 5) | _slit))
gx, gy = gx_ + 0.5, gy_ + 0.5
gw = Wt[:, gy_, gx_]

SS = 8
PK = pack(IMG)
oy, ox = np.nonzero(OP)
sub = [(oy + (j + 0.5) / SS, ox + (i + 0.5) / SS) for j in range(SS) for i in range(SS)]
sy = np.concatenate([s[0] for s in sub]); sx = np.concatenate([s[1] for s in sub])
col = np.tile(PK[oy, ox], SS * SS)
zsub = np.tile(ZOF[label[oy, ox]], SS * SS).astype(np.int64)
wsub = np.concatenate([Wt[:, oy, ox]] * (SS * SS), axis=1)
# underlayer: a flat sprite has nothing painted behind a part that hangs over another (a fist over a thigh, a halo
# over a tail), so where a bone with `under` = d covers pixels within d of a part behind it, those pixels are painted
# again from the nearest pixel of that part and skinned with it, at the very back (z 0): they only show where the
# occluder moves off, and frame 0 is unchanged
assert all(B[n]['depth'] >= 1 for n in NAMES), 'depth 0 is the underlayer'
DEPTHS = np.array([B[n]['depth'] for n in NAMES])
for i, n in enumerate(NAMES):
    d = RIG[n].get('under', 0)
    if not d:
        continue
    M = OP & (label == i)
    behind = OP & ~M & (DEPTHS[label] < DEPTHS[i]) & ~kin[i, label]
    dd, (ny, nx) = ndimage.distance_transform_edt(~behind, return_indices=True)
    fy, fx = np.nonzero(M & (dd <= d))
    if len(fy) == 0:
        continue
    by_, bx_ = ny[fy, fx], nx[fy, fx]
    sub_u = [(fy + (j + 0.5) / SS, fx + (k + 0.5) / SS) for j in range(SS) for k in range(SS)]
    sy = np.concatenate([sy] + [s[0] for s in sub_u]); sx = np.concatenate([sx] + [s[1] for s in sub_u])
    col = np.concatenate([col, np.tile(PK[by_, bx_], SS * SS)])
    zsub = np.concatenate([zsub, np.zeros(len(fy) * SS * SS, np.int64)])
    wsub = np.concatenate([wsub] + [Wt[:, by_, bx_]] * (SS * SS), axis=1)
frames = []
for t in range(args.frames):
    T = pose(t, args.frames)
    ou = np.zeros_like(sx); ov = np.zeros_like(sy)
    for i, n in enumerate(NAMES):
        R, p0, Pn = T[n]
        x, y = sx - p0[0], sy - p0[1]
        ou += wsub[i] * (R[0, 0] * x + R[0, 1] * y + Pn[0])
        ov += wsub[i] * (R[1, 0] * x + R[1, 1] * y + Pn[1])
    iu, iv = np.floor(ou).astype(np.int64), np.floor(ov).astype(np.int64)
    ok = (iu >= 0) & (iu < W) & (iv >= 0) & (iv < H)
    assert ok.all(), f'frame {t}: a part left the canvas'
    cell = iv * W + iu; z = zsub; c = col
    zk, zc = np.unique(cell << 12 | z, return_counts=True)
    zcell, zz = zk >> 12, zk & 4095
    score = np.where(zc >= SS * SS // 4, 100000 + zz, zc)   # a layer must cover a quarter pixel to be in front
    o = np.lexsort((-score, zcell)); keep = np.r_[True, zcell[o][1:] != zcell[o][:-1]]
    zsel = np.full(H * W, -1, np.int64); zsel[zcell[o][keep]] = zz[o][keep]
    front = z == zsel[cell]
    key = cell[front] << 32 | c[front].astype(np.int64)
    uk, cnt = np.unique(key, return_counts=True)
    kc, kcol = uk >> 32, (uk & 0xFFFFFFFF).astype(np.uint32)
    o = np.lexsort((-cnt, kc)); kc, kcol = kc[o], kcol[o]
    first = np.r_[True, kc[1:] != kc[:-1]]
    cover = np.bincount(cell, minlength=H * W)
    fr = np.zeros(H * W, np.uint32); fr[kc[first]] = kcol[first]
    fr[cover < int(SS * SS * 0.4)] = 0
    hu = np.floor(np.sum([gw[i] * (T[n][0][0, 0] * (gx - T[n][1][0]) + T[n][0][0, 1] * (gy - T[n][1][1]) + T[n][2][0]) for i, n in enumerate(NAMES)], 0)).astype(np.int64)
    hv = np.floor(np.sum([gw[i] * (T[n][0][1, 0] * (gx - T[n][1][0]) + T[n][0][1, 1] * (gy - T[n][1][1]) + T[n][2][1]) for i, n in enumerate(NAMES)], 0)).astype(np.int64)
    keep_h = (hu >= 0) & (hu < W) & (hv >= 0) & (hv < H)
    protect = np.zeros(H * W, bool); protect[hv[keep_h] * W + hu[keep_h]] = True
    frames.append(unpack(fill_holes(fr.reshape(H, W), protect.reshape(H, W))))

assert (frames[0] == IMG).all(), 'frame 0 must be the still'
A = np.stack(frames)
op = A[..., 3] > 0
yy, xx = np.nonzero(op.any(0))
ux0, uy0, ux1, uy1 = xx.min(), yy.min(), xx.max() + 1, yy.max() + 1
fits = ux0 >= ROOM[0] and uy0 >= ROOM[1] and ux1 <= ROOM[2] and uy1 <= ROOM[3]
a = op.reshape(len(frames), -1).astype(np.float32)
D = a @ (1 - a).T; D = D + D.T
i, j = np.unravel_index(D.argmax(), D.shape)
change = 100 * D[i, j] / max(((a[i] + a[j]) > 0).sum(), 1)
print(f'{args.id}/{args.side}: {len(frames)} frames, silhouette change {change:.1f}% (frames {i} and {j}); '
      f'union {ux0 - PAD},{uy0 - PAD}..{ux1 - PAD},{uy1 - PAD} of room {ROOM[0] - PAD:.1f},{ROOM[1] - PAD:.1f}..'
      f'{ROOM[2] - PAD:.1f},{ROOM[3] - PAD:.1f} (art px of the still)')
assert fits, 'a page leaves the room the static cell allows'
if args.npy:
    np.save(args.npy, A)
ims = [Image.fromarray(f).resize((W * K, H * K), Image.NEAREST) for f in frames]
ims[0].save(args.out, save_all=True, append_images=ims[1:], duration=args.ms, loop=0, lossless=True, method=4)
if args.preview:
    sm = [Image.alpha_composite(Image.new('RGBA', (W, H), (40, 44, 60, 255)), Image.fromarray(f)).resize((W * 3, H * 3), Image.NEAREST).convert('RGB') for f in frames]
    sm[0].save(args.preview, save_all=True, append_images=sm[1:], duration=args.ms, loop=0)
if args.sheet:
    cols = 6; rows = (len(frames) + cols - 1) // cols; S = 2
    sh = Image.new('RGB', (cols * W * S, rows * H * S), (40, 44, 60))
    for k, f in enumerate(frames):
        im = Image.alpha_composite(Image.new('RGBA', (W, H), (40, 44, 60, 255)), Image.fromarray(f)).resize((W * S, H * S), Image.NEAREST)
        sh.paste(im.convert('RGB'), ((k % cols) * W * S, (k // cols) * H * S))
        ImageDraw.Draw(sh).text(((k % cols) * W * S + 4, (k // cols) * H * S + 2), str(k), fill=(255, 255, 0))
    sh.save(args.sheet)
