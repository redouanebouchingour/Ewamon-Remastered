"""Bone rigs for rig_pixel.py: the legendary trio of Body, Mind and Soul, front and back, in art pixels of the 184²
stills.

Each bone: role (ground, body, float, or a free label), pivot, end (the segment that claims the nearest pixels),
optionally parent, depth (draw order where parts overlap, higher in front), box (u0, v0, u1, v1: the only pixels it may
own; nobox: boxes cut out of it), mask (a colour class: gold, cyan, notgold, notcyan; `a|b` for either), r (a thick bone), comp (a seed point: the
bone owns that whole connected piece and moves it rigidly), rigid (no blending with anything), under (art px: repaint what this part hides
within that distance from the part behind it, so nothing tears open when it moves off), claim (with rigid: the bone owns every pixel of its box and colour class),
and its motion:
rot = [(degrees, cycles per loop, phase)], mv = [(px x, px y, cycles per loop, phase x, phase y)].

In screen coordinates (y down) a positive angle turns clockwise.
"""
import math

Q = math.pi / 2   # a quarter turn of phase


def b(pivot, end=None, **kw):
    return dict(pivot=pivot, end=end, **kw)


def chain(prefix, pts, parent, *, amp=(4, 6, 8), freq=1, lag=0.8, phase=0.0, sign=1, **kw):
    """A chain of bones along a polyline carrying a travelling wave: bone k turns by amp[k] degrees, lagging the one
    before it by `lag` radians."""
    out = {}
    prev = parent
    for k in range(len(pts) - 1):
        a = amp[min(k, len(amp) - 1)]
        out[f'{prefix}{k + 1}'] = b(pts[k], pts[k + 1], parent=prev, rot=[(sign * a, freq, phase - lag * k)], **kw)
        prev = f'{prefix}{k + 1}'
    return out


# global tweaks per species: sigma = blend falloff (art px), smooth = weight smoothing (art px)
SETTINGS = {
    'titanox': dict(sigma=6.0, smooth=1.5),
    'vespera': dict(sigma=5.0, smooth=1.2),
    'necrion': dict(sigma=4.0, smooth=1.0),
}

# ---- Titanox: a hunched titan breathing hard. The torso heaves, the pauldrons lift on each breath, the arms hang and
# swing a little behind it, and the broken chain ends swing like pendulums behind the fists. Legs and the ankle chains
# on the ground stay planted; the hips squash.
BREATH = 0.0   # phase of the breath: frame 0 is mid-exhale

TITANOX_FRONT = {
    'ground': b((62, 168), (122, 168), role='ground', depth=1, box=(30, 142, 170, 184)),
    'body': b((86, 128), (86, 76), role='body', r=8, box=(48, 54, 126, 142),
              rot=[(1.6, 1, 0.4)], mv=[(0.6, 0, 1, 0.4, 0), (0, -3.0, 1, 0, BREATH)]),
    'head': b((78, 64), (76, 40), parent='body', depth=5, box=(56, 26, 100, 68),
              rot=[(-3.5, 1, BREATH - 0.9)], mv=[(0, -0.8, 1, 0, BREATH - 0.7)]),
    'shL': b((66, 70), (44, 58), parent='body', depth=6, box=(28, 34, 66, 82), rot=[(5.0, 1, BREATH - 0.3)]),
    'shR': b((106, 68), (132, 58), parent='body', depth=6, box=(108, 32, 154, 82), rot=[(-5.0, 1, BREATH - 0.3)]),
    'armL': b((50, 80), (30, 132), parent='shL', depth=4, under=4, box=(8, 70, 64, 152), nobox=[(48, 112, 64, 152)],
              rot=[(-3.5, 1, BREATH - 1.2), (1.2, 2, -1.6)]),
    'armR': b((126, 80), (150, 132), parent='shR', depth=4, under=4, box=(116, 70, 176, 152), nobox=[(116, 108, 132, 152)],
              rot=[(3.5, 1, BREATH - 1.2), (-1.2, 2, -1.6)]),
    'chainL': b((11, 121), (10, 156), parent='armL', depth=5, box=(3, 121, 17, 158), rigid=True, claim=True,
                rot=[(12.0, 1, BREATH - 2.0), (4.0, 2, -2.6)]),
    'chainR': b((171, 124), (172, 152), parent='armR', depth=5, box=(167, 124, 180, 160), rigid=True, claim=True,
                rot=[(-12.0, 1, BREATH - 2.0), (-4.0, 2, -2.6)]),
}

TITANOX_BACK = {
    'ground': b((48, 168), (122, 172), role='ground', depth=1, box=(14, 144, 160, 184)),
    'body': b((82, 124), (84, 70), role='body', r=8, box=(46, 44, 122, 142),
              rot=[(-1.6, 1, 0.4)], mv=[(-0.6, 0, 1, 0.4, 0), (0, -3.0, 1, 0, BREATH)]),
    'helm': b((92, 52), (102, 26), parent='body', depth=5, box=(62, 16, 128, 56),
              rot=[(3.0, 1, BREATH - 0.9)], mv=[(0, -0.8, 1, 0, BREATH - 0.7)]),
    'shL': b((62, 62), (44, 52), parent='body', depth=6, box=(30, 36, 64, 74), rot=[(5.0, 1, BREATH - 0.3)]),
    'shR': b((104, 64), (128, 58), parent='body', depth=6, box=(104, 38, 148, 80), rot=[(-5.0, 1, BREATH - 0.3)]),
    'armL': b((46, 72), (36, 134), parent='shL', depth=4, under=4, box=(8, 62, 62, 146), nobox=[(49, 112, 62, 146)],
              rot=[(-3.5, 1, BREATH - 1.2), (1.2, 2, -1.6)]),
    'armR': b((130, 78), (150, 140), parent='shR', depth=4, under=4, box=(112, 66, 168, 152), nobox=[(112, 112, 134, 152)],
              rot=[(3.5, 1, BREATH - 1.2), (-1.2, 2, -1.6)]),
    'chainL': b((13, 121), (14, 148), parent='armL', depth=5, box=(5, 121, 19, 152), rigid=True, claim=True,
                rot=[(12.0, 1, BREATH - 2.0), (4.0, 2, -2.6)]),
    'chainR': b((171, 126), (170, 160), parent='armR', depth=5, box=(167, 126, 180, 162), rigid=True, claim=True,
                rot=[(-12.0, 1, BREATH - 2.0), (-4.0, 2, -2.6)]),
}

# ---- Vespera: floats. The body bobs and sways, the head lags, the legs trail, the tail waves, the ears flick, and the
# four gauntleted hands circle in their halos a quarter turn apart, each piece on its own.
def hand(seed=None, box=None, ph=0.0, r=2.6, spin=5.0):
    kw = dict(comp=seed) if seed is not None else dict(rigid=True, claim=True)
    return dict(parent='body', depth=6, box=box, under=3, rot=[(spin, 1, ph)], mv=[(r, r, 1, ph, ph - Q)], **kw)


VESPERA_FRONT = {
    'body': b((88, 112), (88, 66), role='float', r=6, box=(58, 56, 124, 140),
              rot=[(1.5, 1, -0.4)], mv=[(0.8, 0, 1, 0.6, 0), (0, 2.6, 1, 0, 0)]),
    'head': b((88, 64), (86, 38), parent='body', depth=5, box=(68, 14, 122, 68), rot=[(-3.0, 1, -1.0)]),
    'earL': b((80, 34), (80, 16), parent='head', depth=5, box=(70, 12, 88, 34), rot=[(4.0, 2, -1.4)]),
    'earR': b((104, 38), (114, 18), parent='head', depth=5, box=(98, 12, 124, 44), rot=[(-4.0, 2, -1.8)]),
    'legL': b((80, 138), (80, 178), parent='body', depth=2, box=(60, 132, 92, 184), rot=[(5.0, 1, -1.2)]),
    'legR': b((104, 136), (116, 178), parent='body', depth=2, box=(92, 132, 126, 184), rot=[(4.0, 1, -1.5)]),
    **chain('tail', [(116, 128), (117, 113), (113, 99)], 'body', amp=(6, 10), lag=0.9, phase=-0.6, depth=1,
            box=(111, 96, 123, 131)),
    'handUL': b((48, 58), (28, 50), **hand(seed=(20, 50), ph=0.0)),
    'handUR': b((136, 58), (156, 50), **hand(seed=(160, 50), ph=Q)),
    'handLR': b((136, 115), (158, 122), **hand(box=(123, 88, 178, 146), ph=2 * Q)),
    'handLL': b((48, 112), (26, 118), **hand(box=(6, 88, 61, 138), ph=3 * Q)),
}

VESPERA_BACK = {
    'body': b((88, 118), (86, 72), role='float', r=6, box=(56, 62, 120, 146),
              rot=[(-1.5, 1, -0.4)], mv=[(-0.8, 0, 1, 0.6, 0), (0, 2.6, 1, 0, 0)]),
    'head': b((86, 66), (84, 38), parent='body', depth=5, box=(60, 18, 114, 68), rot=[(3.0, 1, -1.0)]),
    'earL': b((76, 36), (68, 22), parent='head', depth=5, box=(62, 18, 82, 40), rot=[(-4.0, 2, -1.4)]),
    'earR': b((96, 34), (98, 20), parent='head', depth=5, box=(90, 18, 106, 38), rot=[(4.0, 2, -1.8)]),
    'legL': b((74, 140), (64, 178), parent='body', depth=2, box=(50, 136, 86, 184), rot=[(-5.0, 1, -1.2)]),
    'legR': b((100, 140), (104, 178), parent='body', depth=2, box=(86, 136, 122, 184), rot=[(-4.0, 1, -1.5)]),
    **chain('tail', [(82, 124), (66, 128), (58, 110)], 'body', amp=(6, 10), lag=0.9, phase=-0.6, depth=4,
            box=(52, 100, 90, 138)),
    'handUL': b((44, 64), (24, 54), **hand(seed=(30, 60), ph=0.0)),
    'handUR': b((132, 66), (156, 56), **hand(seed=(150, 55), ph=Q)),
    'handLR': b((132, 120), (158, 126), **hand(seed=(150, 125), ph=2 * Q)),
    'handLL': b((42, 118), (20, 126), **hand(seed=(25, 125), ph=3 * Q)),
}


# ---- Necrion: a flame spirit afloat. The body bobs, the head lags under its crown of flames, every cyan wisp carries a
# travelling wave (twice a loop, so they lick), the four gold rings sway on their own (the upper two swing on their
# chains, the middle two tilt and bob), and the arms sway.
def ring(pivot, end, ph, box, nobox=()):
    """A middle ring: one rigid piece (all but the flame through it) that tilts and bobs on its own."""
    return b(pivot, end, parent='body', depth=6, mask='notcyan', box=box, nobox=list(nobox), rigid=True, claim=True,
             under=2, rot=[(5.0, 1, ph)], mv=[(0.9, 1.4, 1, ph, ph + Q)])


def hung(pivot, end, ph, box, nobox=()):
    """An upper ring with the upper links of its chain: one rigid piece swinging about the link where the chain
    leaves it hanging, so it never comes loose from the shoulder."""
    return b(pivot, end, parent='body', depth=6, mask='goldrim', box=box, nobox=list(nobox), rigid=True, claim=True,
             under=2, rot=[(4.5, 1, ph), (1.5, 2, ph - 0.5)])


def wisp(prefix, pts, parent, ph, amp=(5, 8, 11), freq=2, depth=2, **kw):
    return chain(prefix, pts, parent, amp=amp, freq=freq, lag=1.0, phase=ph, depth=depth, mask='cyan', **kw)


NECRION_FRONT = {
    'body': b((88, 112), (88, 74), role='float', r=8, box=(52, 54, 124, 150),
              rot=[(1.2, 1, -0.4)], mv=[(0.7, 0, 1, 0.5, 0), (0, 2.2, 1, 0, 0)]),
    'head': b((85, 60), (85, 32), parent='body', depth=5, box=(68, 18, 104, 64), rot=[(-2.5, 1, -0.9)]),
    **wisp('flameL', [(74, 40), (68, 24), (66, 8)], 'head', 0.0, amp=(4, 7), box=(58, 4, 80, 48)),
    **wisp('flameR', [(100, 36), (108, 20), (112, 6)], 'head', 1.6, amp=(4, 7), box=(96, 2, 124, 46)),
    'armL': b((62, 94), (26, 112), parent='body', depth=4, box=(10, 86, 66, 128), rot=[(3.5, 1, -1.1)]),
    'armR': b((116, 94), (150, 112), parent='body', depth=4, box=(114, 86, 168, 128), rot=[(-3.5, 1, -1.4)]),
    'ringUL': hung((42, 66), (40, 32), 0.0, box=(24, 18, 60, 70), nobox=[(18, 66, 35, 80)]),
    'ringUR': hung((140, 64), (142, 32), Q, box=(126, 18, 160, 66)),
    'ringML': ring((27, 82), (27, 66), 2 * Q, box=(16, 66, 38, 100)),
    'ringMR': ring((154, 82), (154, 66), 3 * Q, box=(143, 63, 165, 100)),
    **wisp('wispL', [(58, 80), (34, 82), (8, 72)], 'body', 0.4, box=(2, 56, 62, 100)),
    **wisp('wispR', [(122, 80), (150, 82), (176, 68)], 'body', 2.0, box=(120, 50, 182, 100)),
    **wisp('wispUL', [(62, 66), (44, 44), (30, 22)], 'body', 1.2, amp=(3, 6), box=(26, 16, 66, 72)),
    **wisp('wispUR', [(118, 64), (140, 40), (156, 16)], 'body', 2.8, amp=(3, 6), box=(116, 12, 162, 70)),
    **wisp('wispLL', [(58, 120), (40, 140), (32, 160)], 'body', 0.8, amp=(4, 8), box=(26, 116, 64, 164)),
    **wisp('wispLR', [(124, 122), (150, 140), (170, 160)], 'body', 2.4, amp=(4, 8), box=(118, 118, 176, 164)),
    **wisp('tailA', [(92, 146), (104, 164), (140, 178)], 'body', 1.0, amp=(3, 6, 8), box=(84, 140, 150, 182)),
    **wisp('tailB', [(80, 148), (74, 166), (84, 180)], 'body', 3.0, amp=(3, 6), box=(62, 140, 90, 182)),
}

NECRION_BACK = {
    'body': b((88, 110), (88, 70), role='float', r=8, box=(54, 50, 124, 152),
              rot=[(-1.2, 1, -0.4)], mv=[(-0.7, 0, 1, 0.5, 0), (0, 2.2, 1, 0, 0)]),
    'head': b((88, 54), (88, 30), parent='body', depth=5, box=(66, 14, 112, 58), rot=[(2.5, 1, -0.9)]),
    **wisp('flameL', [(76, 32), (74, 16), (76, 4)], 'head', 0.0, amp=(4, 7), box=(64, 2, 82, 40)),
    **wisp('flameR', [(102, 30), (104, 16), (104, 4)], 'head', 1.6, amp=(4, 7), box=(98, 2, 116, 40)),
    'armL': b((60, 100), (28, 114), parent='body', depth=4, box=(12, 92, 64, 130), rot=[(3.5, 1, -1.1)]),
    'armR': b((120, 100), (154, 114), parent='body', depth=4, box=(116, 92, 170, 130), rot=[(-3.5, 1, -1.4)]),
    'ringUL': hung((46, 68), (40, 34), 0.0, box=(24, 20, 58, 70), nobox=[(47, 62, 60, 72), (14, 64, 38, 100)]),
    'ringUR': hung((137, 67), (140, 36), Q, box=(126, 20, 156, 68), nobox=[(144, 64, 170, 100)]),
    'ringML': ring((28, 84), (28, 68), 2 * Q, box=(16, 66, 38, 100)),
    'ringMR': ring((154, 84), (154, 70), 3 * Q, box=(143, 64, 166, 100)),
    **wisp('wispL', [(60, 80), (34, 82), (8, 62)], 'body', 0.4, box=(2, 52, 64, 100)),
    **wisp('wispR', [(122, 80), (150, 82), (178, 60)], 'body', 2.0, box=(118, 50, 182, 100)),
    **wisp('wispUL', [(66, 62), (42, 40), (22, 20)], 'body', 1.2, amp=(3, 6), box=(16, 16, 70, 70)),
    **wisp('wispUR', [(114, 62), (140, 40), (160, 28)], 'body', 2.8, amp=(3, 6), box=(110, 24, 164, 68)),
    **wisp('wispLL', [(50, 124), (30, 140), (10, 154)], 'body', 0.8, amp=(4, 8), box=(4, 118, 58, 160)),
    **wisp('wispLR', [(130, 116), (140, 146), (146, 166)], 'body', 2.4, amp=(4, 8), box=(118, 112, 160, 170)),
    **wisp('tailA', [(80, 150), (58, 168), (34, 178)], 'body', 1.0, amp=(3, 6, 8), box=(28, 140, 92, 184)),
    **wisp('tailB', [(102, 150), (112, 166), (132, 176)], 'body', 3.0, amp=(3, 6), box=(92, 140, 150, 184)),
}

RIGS = {
    'titanox': {'front': TITANOX_FRONT, 'back': TITANOX_BACK},
    'vespera': {'front': VESPERA_FRONT, 'back': VESPERA_BACK},
    'necrion': {'front': NECRION_FRONT, 'back': NECRION_BACK},
}
