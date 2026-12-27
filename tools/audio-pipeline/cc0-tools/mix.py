# Phase E4 premixes (gitignored tool, deterministic): builds assets-src/audio/cc0/mix/*.wav from the downloaded CC0
# files — the multi-file ambience beds, the low-passed rift theme region, and the layered sfx designs — because the
# ingest takes one file per job. Every input path is relative to assets-src/audio/cc0/. Writes mix/MIXES.json (which
# source files each premix uses) so sources.json can credit every part.
# usage: python _tools/mix.py [name ...]   (no names = all)
import json, os, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'mix')
SR = 48000
USED = {}

KI = 'kenney/kenney_interface-sounds/Audio/'
KU = 'kenney/kenney_ui-audio/Audio/'
KX = 'kenney/kenney_impact-sounds/Audio/'
KR = 'kenney/kenney_rpg-audio/Audio/'
KJ = 'kenney/kenney_music-jingles/Audio/'
KS = 'kenney/kenney_sci-fi-sounds/Audio/'
KD = 'kenney/kenney_digital-audio/Audio/'
R1 = 'rubberduck/80-CC0-creature-SFX/'
R2 = 'rubberduck/80-CC0-creature-sfx-2/'
R3 = 'rubberduck/80-CC0-RPG-SFX/'
R4 = 'rubberduck/100-CC0-SFX/'
R5 = 'rubberduck/sfx_100_v2/'
R6 = 'rubberduck/water-splash-slime-sfx/'
R7 = 'rubberduck/100-CC0-wood-metal-SFX/'
R8 = 'rubberduck/sfx_loops/'
AP = 'subs/rpg-sound-pack/pack/'
MS = 'subs/magic-spell-sfx/'
CM = 'subs/cure-magic/'
BW = 'subs/beach-ocean-waves/wave_0%d_cc0-18363__jasinski__alkaibeach.flac'
WW = 'subs/water-waves/wave_0%d_cc0-11505__transitking__wavesound.flac'
A1 = 'ambience/amb_morning.ogg'
A3 = 'ambience/Dark_Rainy_Night.ogg'
A4 = 'ambience/dungeon_ambient_1.ogg'
A5 = 'ambience/crickets.mp3'
A6 = 'ambience/wind-woosh-loop.ogg'
M9 = 'music/entering_the_volcano.wav'
M11 = 'music/song18-crystal-cave.mp3'
M12 = 'music/junkala-post-apocalyptic-wastelands-loop.ogg'

_cur = None


def load(path, rate=1.0, af='', trim=None):
    """decode to 48 kHz stereo float; rate ≠ 1 resamples (pitch and speed together); af = extra ffmpeg filters"""
    USED.setdefault(_cur, set()).add(path)
    chain = [f'aresample={SR}']
    if rate != 1.0:
        chain += [f'asetrate={SR * rate:.3f}', f'aresample={SR}']
    if af:
        chain.append(af)
    cmd = ['ffmpeg', '-v', 'error']
    if trim:
        cmd += ['-ss', str(trim[0]), '-to', str(trim[1])]
    cmd += ['-i', os.path.join(ROOT, path), '-af', ','.join(chain), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()


def db(g):
    return 10 ** (g / 20)


def rmsnorm(x, target=-20.0):
    """continuous layers: RMS to `target` dBFS, so recipe gains are relative levels"""
    r = float(np.sqrt(np.mean(x ** 2))) + 1e-12
    return (x * (db(target) / r)).astype(np.float32)


def peaknorm(x, target=-3.0):
    """one-shots: peak to `target` dBFS"""
    p = float(np.max(np.abs(x))) + 1e-12
    return (x * (db(target) / p)).astype(np.float32)


def silence(sec):
    return np.zeros((2, int(round(sec * SR))), np.float32)


def place(dst, src, t, gain=0.0):
    i = int(round(t * SR))
    if i >= dst.shape[1]:
        return
    n = min(src.shape[1], dst.shape[1] - i)
    dst[:, i:i + n] += src[:, :n] * db(gain)


def tile(src, sec, offset=0.0, gain=0.0, xfade=0.05):
    """src repeated to sec seconds starting `offset` s into it, with short cross-fades at the joins"""
    n = int(round(sec * SR))
    out = np.zeros((2, n), np.float32)
    src = rmsnorm(src)
    L = src.shape[1]
    f = min(int(xfade * SR), L // 4)
    ramp = np.linspace(0, 1, f, dtype=np.float32) if f > 0 else None
    unit = src.copy()
    if f > 0:  # fold the tail into the head so the loop joins smoothly
        unit[:, :f] = src[:, :f] * ramp + src[:, L - f:] * (1 - ramp)
        unit = unit[:, :L - f]
    rolled = np.roll(unit, -int(offset * SR) % unit.shape[1], axis=1)
    reps = int(np.ceil(n / rolled.shape[1])) + 1
    out[:] = np.tile(rolled, reps)[:, :n]
    return out * db(gain)


def fade(x, fin=0.0, fout=0.0):
    x = x.copy()
    a, b = int(fin * SR), int(fout * SR)
    if a > 0:
        x[:, :a] *= np.linspace(0, 1, a, dtype=np.float32)
    if b > 0:
        x[:, -b:] *= np.linspace(1, 0, b, dtype=np.float32)
    return x


def envelope(x, points):
    """piecewise-linear gain in dB over time: points = [(sec, dB), ...]"""
    t = np.arange(x.shape[1]) / SR
    ts, gs = zip(*points)
    return x * db(np.interp(t, ts, gs)).astype(np.float32)


def scatter(dst, files, every, gain, rng, jitter=0.5, rate=(1.0, 1.0), af='', gain_jitter=3.0, start=0.0):
    """one-shots placed roughly every `every` s (± jitter fraction), random file / rate / gain"""
    t = start + rng.uniform(0, every)
    cache = {}
    while t < dst.shape[1] / SR:
        f = files[rng.integers(len(files))]
        r = round(float(rng.uniform(*rate)), 3)
        key = (f, r)
        if key not in cache:
            cache[key] = peaknorm(load(f, r, af))
        place(dst, cache[key], t, gain + rng.uniform(-gain_jitter, gain_jitter))
        t += every * (1 + rng.uniform(-jitter, jitter))


def write(name, x, peak_db=-1.0):
    os.makedirs(OUT, exist_ok=True)
    pk = float(np.max(np.abs(x))) + 1e-12
    x = x * (db(peak_db) / pk)
    p = os.path.join(OUT, name + '.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', p],
                   input=x.T.astype(np.float32).tobytes(), check=True)
    print(f'  {name}.wav  {x.shape[1] / SR:6.2f}s')


BED = 64.0
RECIPES = {}


def ffilter(x, af):
    """run a float stereo buffer through an ffmpeg filter chain"""
    out = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', af, '-f', 'f32le', '-'],
                         input=x.T.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32).reshape(-1, 2).T.copy()


def finish_bed(x):
    """beds: RMS −20 dBFS, then a look-ahead limiter at −7 dBFS so the crest factor lets process reach −16 LUFS
    under its −1 dBTP ceiling (drips, strikes and gusts are softened, not removed)"""
    return ffilter(rmsnorm(x), 'alimiter=limit=0.447:attack=5:release=80:level=false')


def recipe(fn):
    RECIPES[fn.__name__] = fn
    return fn


# ─── ambience beds (64 s; ingest keeps the bed's 62 s, process cross-fades 2 s) ─────────────────────────────

@recipe
def bed_grove(rng):
    return load(A1, trim=(0, 63.2))


@recipe
def bed_salt(rng):
    x = silence(BED)
    x += tile(load(R5 + 'sfx100v2_loop_water_02.ogg', af='lowpass=f=3500'), BED, 0.0, 0)
    x += tile(load(R5 + 'sfx100v2_loop_water_03.ogg', 0.94, 'lowpass=f=2500'), BED, 3.1, -4)
    waves = [BW % i for i in (1, 2, 3, 4)] + [WW % i for i in (1, 2, 3, 4)]
    scatter(x, waves, 5.5, -4, rng, 0.35, (0.92, 1.0), 'lowpass=f=6000')
    x += tile(load(A6, 0.9, 'highpass=f=700,lowpass=f=5000'), BED, 1.7, -14)
    scatter(x, [KR + 'creak1.ogg', KR + 'creak2.ogg', KR + 'creak3.ogg'], 13, -20, rng, 0.4, (0.7, 0.85), 'lowpass=f=3000,aecho=0.8:0.5:90:0.3')
    return x


@recipe
def bed_storm(rng):
    x = rmsnorm(load(A3, trim=(176, 176 + BED)))
    x += tile(load(A6, af='lowpass=f=6000'), BED, 0.0, -6)
    x += tile(load(A6, 0.83, 'lowpass=f=3000'), BED, 2.9, -9)
    scatter(x, [R5 + 'sfx100v2_air_01.ogg'], 9, -8, rng, 0.4, (0.8, 1.0))
    scatter(x, [KS + 'forceField_000.ogg', KS + 'forceField_003.ogg'], 11, -26, rng, 0.5, (0.9, 1.1), 'highpass=f=1200')
    return x


@recipe
def bed_vesper(rng):
    x = tile(load(A5), BED, 0.0, -2)
    x += tile(load(A5, 0.96), BED, 5.3, -8)
    x += tile(load(A6, 0.85, 'lowpass=f=2500'), BED, 0.0, -6)
    scatter(x, [BW % i for i in (1, 2, 3, 4)], 8, -20, rng, 0.3, (0.9, 1.0), 'lowpass=f=600')
    bell = load(KX + 'impactBell_heavy_001.ogg', 0.5, 'lowpass=f=2500,aecho=0.8:0.7:240|470:0.35|0.2')
    for t in (11.0, 43.5):
        place(x, peaknorm(bell), t, -16)
    return x


@recipe
def bed_sky(rng):
    x = tile(load(A6), BED, 0.0, 0)
    x += tile(load(A6, 0.79, 'lowpass=f=2000'), BED, 2.2, -3)
    x += tile(load(A6, 1.13, 'highpass=f=1500'), BED, 4.1, -12)
    scatter(x, [R5 + 'sfx100v2_air_01.ogg', R5 + 'sfx100v2_air_02.ogg'], 6.5, -4, rng, 0.4, (0.7, 0.95))
    scatter(x, [R7 + 'wood_cracking_01.ogg', R7 + 'wood_cracking_03.ogg'], 14, -24, rng, 0.4, (1.2, 1.4), 'highpass=f=900,aecho=0.8:0.6:300:0.35')
    return x


@recipe
def bed_capital(rng):
    x = tile(load(R8 + 'water_flowing.ogg'), BED, 0.0, 0)
    x += tile(load(R5 + 'sfx100v2_loop_water_01.ogg', af='highpass=f=300'), BED, 1.3, -6)
    x += tile(load(R5 + 'sfx100v2_loop_highway.ogg', 0.8, 'lowpass=f=350'), BED, 0.0, -14)
    steps = [KX + 'footstep_concrete_00%d.ogg' % i for i in range(5)]
    scatter(x, steps, 0.55, -22, rng, 0.25, (0.95, 1.05), 'aecho=0.8:0.5:60|130:0.35|0.2', start=4.0)
    scatter(x, [R4 + 'bell_01.ogg', R4 + 'bell_03.ogg'], 21, -24, rng, 0.3, (0.6, 0.75), 'lowpass=f=3000,aecho=0.8:0.6:350:0.4')
    scatter(x, [KR + 'cloth1.ogg', KR + 'cloth3.ogg', KR + 'clothBelt.ogg'], 9, -26, rng, 0.5, (0.7, 0.9), 'lowpass=f=4000')
    return x


@recipe
def bed_shrine(rng):
    x = tile(load(A6, 0.88, 'lowpass=f=1600'), BED, 0.0, 0)
    x += tile(load(A5, 0.98), BED, 3.3, -6)
    drone = load(KS + 'spaceEngineLow_002.ogg', 0.75, 'lowpass=f=220,lowpass=f=220')
    x += tile(drone, BED, 0.0, -14, xfade=0.6)
    chimes = [KX + 'impactGlass_light_00%d.ogg' % i for i in range(5)]
    t = 3.0
    while t < BED - 2:
        for k in range(int(rng.integers(2, 5))):
            place(x, peaknorm(load(chimes[rng.integers(5)], float(rng.choice([1.0, 1.12, 1.26, 1.5])), 'aecho=0.8:0.7:180|400:0.4|0.25')), t + k * rng.uniform(0.12, 0.3), -20)
        t += rng.uniform(6, 11)
    return x


@recipe
def bed_forge(rng):
    x = tile(load(R8 + 'machine_08.ogg', af='lowpass=f=1800'), BED, 0.0, 0)
    x += tile(load(R8 + 'machine_11.ogg', 0.9, 'lowpass=f=1200'), BED, 2.0, -3)
    steam = envelope(tile(load(R8 + 'noise_01.ogg', af='highpass=f=1500'), BED, 0.0, 0), [(0, -24), (6, -8), (9, -24), (25, -24), (29, -7), (33, -24), (47, -24), (51, -8), (55, -24), (64, -24)])
    x += steam
    thump = load(KX + 'impactSoft_heavy_000.ogg', 0.6, 'lowpass=f=300,aecho=0.8:0.5:200:0.3')
    for k in range(int(BED / 3.2)):
        place(x, peaknorm(thump), 0.8 + k * 3.2, -12)
    scatter(x, [R7 + 'metal_hit_0%d.ogg' % i for i in (1, 2, 3, 4)], 5.5, -22, rng, 0.5, (0.8, 1.0), 'aecho=0.8:0.6:220:0.35')
    scatter(x, [R3 + 'chain_01.ogg', R3 + 'chain_02.ogg'], 15, -24, rng, 0.4, (0.85, 1.0), 'aecho=0.8:0.5:180:0.3')
    x += tile(load(A6, 0.75, 'lowpass=f=1200'), BED, 1.0, -10)
    return x


@recipe
def bed_cinder(rng):
    x = tile(load(KS + 'thrusterFire_000.ogg', 0.8, 'lowpass=f=700'), BED, 0.0, 0, xfade=0.5)
    x += rmsnorm(load(M9, trim=(40, 40 + BED), af='lowpass=f=250,lowpass=f=250')) * db(-3)
    x += tile(load(R8 + 'water_boiling.ogg', 0.7, 'lowpass=f=1500'), BED, 0.0, -10)
    hammer = [R7 + 'hammer_0%d.ogg' % i for i in (1, 2, 3, 4)]
    t = 2.0
    while t < BED - 2:
        h = load(hammer[rng.integers(4)], float(rng.uniform(0.9, 1.0)), 'aecho=0.8:0.6:240:0.35')
        for k in range(int(rng.integers(2, 4))):
            place(x, peaknorm(h), t + k * 0.62, -16)
        t += rng.uniform(5, 9)
    scatter(x, [R3 + 'spell_fire_07.ogg', R3 + 'spell_fire_06.ogg'], 7, -26, rng, 0.5, (0.8, 1.0), 'highpass=f=1500')
    x += tile(load(A6, 0.8, 'lowpass=f=2500'), BED, 0.0, -12)
    return x


@recipe
def bed_rift(rng):
    x = rmsnorm(load(M12, trim=(226, 226 + BED), af='lowpass=f=400,lowpass=f=400'))
    x += tile(load(A6, 0.7, 'lowpass=f=700'), BED, 0.0, -12)
    scatter(x, [R4 + 'plop_01.ogg', R4 + 'plop_02.ogg', R6 + 'bubble_02.ogg'], 12, -22, rng, 0.35, (0.75, 0.9), 'lowpass=f=2500,aecho=0.8:0.8:400|900:0.4|0.25')
    return x


@recipe
def bed_marrow(rng):
    x = rmsnorm(load(A4, trim=(0, BED)))
    scatter(x, [KX + 'impactMining_00%d.ogg' % i for i in range(5)], 9, -26, rng, 0.4, (0.85, 1.0), 'lowpass=f=2500,aecho=0.8:0.7:200|450:0.4|0.25')
    scatter(x, [R7 + 'wood_squeak_01.ogg', R7 + 'wood_squeak_02.ogg'], 16, -28, rng, 0.4, (0.6, 0.75), 'lowpass=f=2000,aecho=0.8:0.6:250:0.3')
    return x


# ─── theme region: rift (M12, nothing above 1 kHz) ────────────────────────────────────────────────────────

@recipe
def theme_rift(rng):
    # a quiet, burst-free stretch of "Post Apocalyptic Wastelands" (100–142 s), two-pole 1 kHz low-pass
    return load(M12, trim=(100, 142), af='lowpass=f=1000,lowpass=f=1000')


# ─── sfx designs ──────────────────────────────────────────────────────────────────────────────────────────

def layered(parts, length=None):
    """parts = [(path, t, gain, rate, af)]"""
    srcs = [(peaknorm(load(p, r, af)), t, g) for p, t, g, r, af in parts]
    n = max(int(t * SR) + s.shape[1] for s, t, _ in srcs)
    if length:
        n = int(length * SR)
    x = np.zeros((2, n), np.float32)
    for s, t, g in srcs:
        place(x, s, t, g)
    return x


def sfx(name, parts, length=None, fin=0.0, fout=0.01):
    def fn(rng):
        return fade(layered(parts, length), fin, fout)
    fn.__name__ = name
    RECIPES[name] = fn


for i, (snow, mix_) in enumerate([(3, 1), (4, 2), (0, 3)], start=1):
    sfx(f'step_sand_{i}', [(KX + f'footstep_snow_00{snow}.ogg', 0, 0, 0.82, 'lowpass=f=2400'), (KR + f'footstep0{mix_}.ogg', 0, -8, 0.9, 'lowpass=f=1500')])
    sfx(f'step_gravel_{i}', [(KR + f'footstep0{mix_ + 3}.ogg', 0, 0, 1.0, ''), (R5 + f'sfx100v2_stones_0{i}.ogg', 0.01, -7, 1.15, 'highpass=f=600')], 0.4)
    sfx(f'step_salt_{i}', [(KX + f'footstep_snow_00{(snow + 1) % 5}.ogg', 0, 0, 1.12, 'highpass=f=500'), (KX + f'footstep_concrete_00{i}.ogg', 0, -6, 1.0, '')])
    sfx(f'step_ash_{i}', [(KX + f'footstep_concrete_00{i + 1}.ogg', 0, -2, 0.95, ''), (KX + f'footstep_snow_00{snow}.ogg', 0, -5, 0.75, 'lowpass=f=1200')])
    sfx(f'grass_rustle_{i}', [(KX + f'footstep_grass_00{i + 1}.ogg', 0, 0, 1.08, 'highpass=f=900'), (KR + f'cloth{i + 1}.ogg', 0.03, -9, 1.1, 'highpass=f=1200')])
for i, g in enumerate([0, 2], start=1):
    sfx(f'hit_crit_{i}', [(KX + f'impactPunch_heavy_00{g + 3 if g < 2 else 4}.ogg', 0, 0, 1.0, ''), (KX + f'impactGlass_heavy_00{g}.ogg', 0, -4, 1.0, ''), (KX + f'impactMetal_light_00{g + 1}.ogg', 0.01, -9, 1.0, '')])
    sfx(f'faint_{i}', [(KX + f'impactSoft_heavy_00{3 + g // 2}.ogg', 0.05, 0, 0.85, 'lowpass=f=1500'), (KD + 'lowDown.ogg', 0.18, -12, 0.75, 'lowpass=f=1800'), (R5 + 'sfx100v2_air_02.ogg', 0.25, -12, 0.7, '')], fout=0.2)
    sfx(f'orb_break_{i}', [(KX + f'impactGlass_light_00{g}.ogg', 0, 0, 1.1, ''), (MS + ('magical_2.ogg' if i == 1 else 'magical_5.ogg'), 0.03, -8, 1.2, 'highpass=f=800'), (R5 + 'sfx100v2_air_03.ogg', 0.05, -6, 1.0, '')], fout=0.15)
sfx('flee_1', [(KX + 'footstep_grass_000.ogg', 0.00, 0, 1.25, ''), (KX + 'footstep_grass_002.ogg', 0.16, -3, 1.25, ''), (KX + 'footstep_grass_004.ogg', 0.31, -7, 1.25, ''), (KX + 'footstep_grass_001.ogg', 0.45, -12, 1.25, ''), (R5 + 'sfx100v2_air_02.ogg', 0.05, -8, 1.2, '')], 1.0, fout=0.25)
sfx('switch_1', [(KR + 'metalClick.ogg', 0, 0, 1.2, ''), (KD + 'phaserUp1.ogg', 0.06, -10, 0.8, 'lowpass=f=5000'), (R5 + 'sfx100v2_air_03.ogg', 0.1, -6, 1.0, ''), (KI + 'drop_002.ogg', 0.4, -6, 1.0, '')])
sfx('orb_throw_1', [(AP + 'battle/swing.wav', 0, 0, 1.0, ''), (AP + 'battle/swing2.wav', 0.15, -6, 1.3, 'highpass=f=1500'), (KX + 'impactGeneric_light_000.ogg', 0.62, -6, 1.2, '')])
for i in (1, 2, 3):
    sfx(f'orb_shake_{i}', [(KX + f'impactPlate_light_00{i - 1}.ogg', 0, 0, 1.2, 'lowpass=f=3000'), (KX + f'impactPlate_light_00{i + 1}.ogg', 0.18, -3, 1.25, 'lowpass=f=3000')], 0.5)
sfx('orb_catch_1', [(KR + 'metalLatch.ogg', 0, 0, 1.0, ''), (KD + 'zap1.ogg', 0.05, -18, 1.5, 'highpass=f=2000'), (KI + 'confirmation_002.ogg', 0.35, -6, 1.0, 'lowpass=f=4000')], fout=0.2)
sfx('status_sleep_1', [(KD + 'highDown.ogg', 0, 0, 0.8, 'lowpass=f=3000'), (R5 + 'sfx100v2_air_02.ogg', 0.4, -8, 0.8, 'lowpass=f=2500')], 1.2, fout=0.25)
RECIPES['weather_rain_1'] = lambda rng: envelope(load(R6 + 'loop_rain.ogg', trim=(0, 3.2)), [(0, -24), (1.4, 0), (3.2, 0)])
RECIPES['weather_rain_1'].__name__ = 'weather_rain_1'


@recipe
def weather_hail_1(rng):
    x = envelope(peaknorm(load(R5 + "sfx100v2_air_01.ogg", 0.9)), [(0, -6), (0.6, 0), (2.9, -14)])
    x = np.concatenate([x, silence(max(0, 3.2 - x.shape[1] / SR))], axis=1)
    t = 0.6
    while t < 3.0:
        place(x, peaknorm(load(KX + "impactGlass_light_00%d.ogg" % rng.integers(5), float(rng.uniform(1.3, 1.8)), "highpass=f=2000")), t, -10 + rng.uniform(-6, 0))
        t += rng.uniform(0.03, 0.12)
    return fade(x, 0, 0.3)


@recipe
def weather_sand_1(rng):
    x = tile(load(A6, 1.1, 'highpass=f=400'), 3.2, 0.0, 0)
    x += tile(load(R8 + 'noise_01.ogg', af='highpass=f=3000'), 3.2, 0.0, -8)
    return envelope(x, [(0, -24), (1.6, 0), (2.8, -2), (3.2, -20)])


@recipe
def weather_sun_1(rng):
    x = load(R5 + 'sfx100v2_air_01.ogg', 0.85, 'areverse,lowpass=f=4000')
    place(x, peaknorm(load(MS + "magical_3.ogg", 1.0, "highpass=f=1500")), max(0, x.shape[1] / SR - 1.2), -10)
    return fade(x, 0.1, 0.4)


@recipe
def wind_gust_2(rng):
    return envelope(tile(load(A6, 0.92), 2.6, 1.0, 0), [(0, -30), (1.1, 0), (2.6, -30)])


@recipe
def raid_phase_1(rng):
    return fade(layered([(KS + 'lowFrequency_explosion_000.ogg', 0, 0, 0.9, ''), (KX + 'impactGlass_heavy_001.ogg', 0, -6, 0.8, ''), (KS + 'spaceEngineLow_000.ogg', 0.6, -10, 0.8, 'lowpass=f=400,afade=t=in:d=1.2')], 2.0), 0, 0.2)


@recipe
def raid_roar_1(rng):
    return fade(layered([(R2 + 'monster_20.ogg', 0, 0, 0.62, ''), (R3 + 'creature_roar_03.ogg', 0.05, -4, 0.7, ''), (R2 + 'roar_05.ogg', 0.1, -8, 0.6, 'lowpass=f=900')]), 0, 0.3)


sfx('cry_steel_1', [(AP + 'NPC/ogre/ogre2.wav', 0, 0, 1.05, ''), (R7 + 'metal_spring_01.ogg', 0.02, -10, 1.0, 'aecho=0.8:0.4:40:0.3')])
sfx('cry_fairy_1', [(R1 + 'cute_04.ogg', 0, 0, 1.33, ''), (KI + 'glass_005.ogg', 0.05, -10, 1.0, 'aecho=0.8:0.5:70:0.3')])
sfx('cry_fairy_2', [(R1 + 'cute_06.ogg', 0, 0, 1.4, ''), (KI + 'glass_006.ogg', 0.12, -10, 1.12, 'aecho=0.8:0.5:70:0.3')])
sfx('cry_cosmic_1', [(R1 + 'monster_04.ogg', 0, 0, 0.8, 'aecho=0.8:0.7:180|420:0.45|0.3')], fout=0.25)
sfx('cry_cosmic_2', [(R1 + 'monster_07.ogg', 0, 0, 0.85, 'aecho=0.8:0.7:200|460:0.45|0.3')], fout=0.25)
sfx('move_water_1', [(R5 + 'sfx100v2_loop_water_01.ogg', 0, 0, 1.0, 'afade=t=in:d=0.6')], 0.8, fout=0.08)
sfx('move_grass_1', [(KR + 'cloth2.ogg', 0, -2, 0.9, 'highpass=f=700'), (KX + 'footstep_grass_003.ogg', 0.1, -3, 1.1, 'highpass=f=700'), (R7 + 'wood_cracking_01.ogg', 0.55, 0, 1.2, '')], 0.8)
sfx('impact_grass_1', [(R7 + 'wood_hit_03.ogg', 0, 0, 1.1, ''), (KX + 'footstep_grass_004.ogg', 0.02, -4, 1.2, 'highpass=f=1200')])
sfx('move_ice_1', [(KI + 'glass_005.ogg', 0.0, -6, 1.5, ''), (KI + 'glass_006.ogg', 0.12, -5, 1.68, ''), (KI + 'glass_002.ogg', 0.25, -4, 1.33, ''), (KI + 'glass_003.ogg', 0.4, -3, 1.78, ''), (R5 + 'sfx100v2_air_02.ogg', 0, -8, 1.3, 'highpass=f=2000')], 0.8)
sfx('move_ground_1', [(KS + 'spaceEngineLow_001.ogg', 0, 0, 0.7, 'lowpass=f=300,afade=t=in:d=0.6'), (KX + 'impactMining_003.ogg', 0.45, -10, 0.7, 'lowpass=f=1500')], 0.8)
sfx('move_flying_1', [(AP + 'inventory/cloth-heavy.wav', 0, 0, 0.9, ''), (AP + 'inventory/cloth-heavy.wav', 0.28, -1, 0.85, ''), (R5 + 'sfx100v2_air_02.ogg', 0.1, -6, 1.0, '')], 0.8)
sfx('impact_flying_1', [(AP + 'battle/swing3.wav', 0, 0, 0.9, ''), (KX + 'impactSoft_medium_000.ogg', 0.12, -2, 1.3, '')])
sfx('move_bug_1', [(KS + 'engineCircular_001.ogg', 0, 0, 2.2, 'highpass=f=300,afade=t=in:d=0.4')], 0.8)
sfx('move_ghost_1', [(R5 + 'sfx100v2_air_01.ogg', 0, 0, 0.75, 'areverse,lowpass=f=2500')], 0.8, fin=0.05)
RECIPES['move_ghost_2'] = lambda rng: fade(load('subs/ghost-breath/ghostbreath.flac', 1.1, 'areverse', trim=(0.0, 1.0)), 0.05, 0.05)
RECIPES['move_ghost_2'].__name__ = 'move_ghost_2'
sfx('impact_ghost_1', [(KX + 'impactWood_heavy_001.ogg', 0, 0, 0.8, 'lowpass=f=900,aecho=0.8:0.7:110|240:0.5|0.3')], fout=0.1)
sfx('move_dragon_1', [(R1 + 'breath.ogg', 0, 0, 0.6, 'areverse'), (R2 + 'roar_04.ogg', 0.35, -10, 0.7, 'lowpass=f=800')], 0.8)
sfx('impact_dragon_1', [(KS + 'explosionCrunch_002.ogg', 0, 0, 0.85, ''), (R2 + 'roar_06.ogg', 0.02, -9, 0.75, 'lowpass=f=1200')])
sfx('move_dark_1', [(R5 + 'sfx100v2_air_01.ogg', 0, 0, 0.6, 'lowpass=f=1200'), (AP + 'battle/magic1.wav', 0.1, -10, 0.6, 'lowpass=f=1500')], 0.8)
sfx('move_cosmic_1', [(KS + 'spaceEngineLow_003.ogg', 0, 0, 0.6, 'lowpass=f=250,afade=t=in:d=0.6'), (MS + 'magical_3.ogg', 0.1, -8, 1.2, 'highpass=f=2000')], 0.8)
sfx('impact_cosmic_1', [(KS + 'lowFrequency_explosion_001.ogg', 0, 0, 0.9, ''), (KI + 'glass_004.ogg', 0.02, -6, 0.75, 'aecho=0.8:0.6:120:0.4')])
sfx('bell_toll_1', [(KX + 'impactBell_heavy_001.ogg', 0, 0, 0.55, 'lowpass=f=2200,aecho=0.8:0.85:300|700|1300:0.5|0.35|0.2')], 3.5, fout=0.6)
sfx('door_heavy_1', [(R7 + 'metal_open_01.ogg', 0, 0, 0.8, 'lowpass=f=3000'), (R7 + 'metal_slam_01.ogg', 1.0, -2, 0.75, 'lowpass=f=2500')])
sfx('lens_hum_1', [(KS + 'spaceEngineSmall_000.ogg', 0, 0, 0.7, 'lowpass=f=1500,afade=t=in:d=1.2'), (KD + 'phaserUp1.ogg', 0.9, -16, 0.5, 'highpass=f=1500')], 3.0, fout=0.6)
sfx('lore_tablet_1', [(R3 + 'stones_02.ogg', 0, -2, 0.7, 'lowpass=f=1500'), (KS + 'spaceEngineLow_004.ogg', 0, -4, 0.6, 'lowpass=f=300,afade=t=in:d=0.5'), (MS + 'magical_3.ogg', 0.5, -12, 1.0, 'highpass=f=2500')], 2.0, fout=0.4)
sfx('ui_witness_1', [(KR + 'metalClick.ogg', 0, 0, 1.3, ''), (R4 + 'bell_03.ogg', 0.15, -6, 1.12, 'lowpass=f=6000')], 1.6, fout=0.3)


@recipe
def ui_stinger_thinning_1(rng):
    # a music-box phrase of "Crystal Cave" that forgets itself: notes drop out one by one, the tone dulls
    x = load(M11, trim=(17.9, 22.2))
    t = np.arange(x.shape[1]) / SR
    gate = np.ones_like(t)
    for a, b in ((1.6, 1.9), (2.3, 2.7), (2.9, 3.3), (3.4, 4.3)):
        gate[(t >= a) & (t < b)] = 0.15
    gate = np.convolve(gate, np.ones(480) / 480, mode='same')
    x = x * gate.astype(np.float32)
    y = load(M11, trim=(17.9, 22.2), af='lowpass=f=700')
    w = np.clip(t / 3.5, 0, 1).astype(np.float32)
    n = min(x.shape[1], y.shape[1])
    out = x[:, :n] * (1 - w[:n]) + y[:, :n] * gate[:n].astype(np.float32) * w[:n]
    return envelope(out, [(0, 0), (2.0, -2), (4.2, -18)])



# ─── signature moves (client battle/signatures.ts): one layered design per move, played from the cinematic's `aim`
# frame (the charge) — t = 0 is the charge, the impact transient sits at windup + travel (the timeline's damage frame).

def _shots(path, times, gain, rate=1.0, af=''):
    return [(path, t, gain, rate, af) for t in times]


# Hollow Crescent (impact 0.68): a dark swell and a ghostly breath, the slash, a crunching cut and an ominous ring
sfx('sig_hollow_crescent_1', [
    (R5 + 'sfx100v2_air_01.ogg', 0.0, -4, 0.7, 'areverse,lowpass=f=2500'),
    (KS + 'spaceEngineLow_002.ogg', 0.0, -8, 0.6, 'lowpass=f=600,afade=t=in:d=0.4'),
    ('subs/ghost-breath/ghostbreath.flac', 0.1, -12, 0.9, 'areverse'),
    (AP + 'battle/swing3.wav', 0.42, -2, 0.8, ''),
    (R3 + 'blade_02.ogg', 0.45, -6, 1.0, ''),
    (KS + 'explosionCrunch_002.ogg', 0.68, 0, 0.8, ''),
    (KX + 'impactGlass_heavy_001.ogg', 0.68, -6, 0.7, ''),
    (KX + 'impactBell_heavy_001.ogg', 0.70, -14, 0.5, 'lowpass=f=1500,aecho=0.8:0.7:180|400:0.4|0.25'),
], 1.8, fout=0.4)

# Vendetta Volley (rounds 0.42 + 0.046·i, the last lands 0.84): cannons hum and a lock tone, eight shots, metal pings,
# casings, the fireball
sfx('sig_vendetta_volley_1', [
    (KS + 'forceField_001.ogg', 0.0, -8, 0.8, 'afade=t=in:d=0.3'),
    (KD + 'phaserUp3.ogg', 0.05, -10, 0.6, ''),
    (KD + 'twoTone1.ogg', 0.30, -12, 1.0, ''),
    *_shots(R4 + 'shot_01.ogg', [0.42, 0.512, 0.604, 0.696], -2),
    *_shots(R4 + 'shot_02.ogg', [0.466, 0.558, 0.65, 0.742], -4),
    *_shots(KX + 'impactMetal_heavy_001.ogg', [0.52, 0.61, 0.70, 0.79], -14, 1.2),
    *_shots(KX + 'impactPlate_light_001.ogg', [0.75, 0.9, 1.05], -18, 1.6),
    (KS + 'explosionCrunch_000.ogg', 0.84, 0, 0.9, ''),
    (KS + 'lowFrequency_explosion_000.ogg', 0.84, -10, 1.0, ''),
], 2.0, fout=0.4)

# Sparking Grace (impact 0.66): a sparkling rising ribbon, a dancing zap, a crackling bloom with a shimmer tail
sfx('sig_sparking_grace_1', [
    (KD + 'phaserUp2.ogg', 0.0, -6, 1.2, ''),
    (MS + 'magical_5.ogg', 0.05, -8, 1.3, ''),
    *[(KI + f'glass_00{i}.ogg', t, -14, 1.6, '') for i, t in ((2, 0.15), (4, 0.25), (6, 0.35))],
    (KD + 'zapTwoTone.ogg', 0.42, -4, 1.0, ''),
    (KD + 'laser4.ogg', 0.48, -8, 1.3, ''),
    (KS + 'forceField_002.ogg', 0.66, -4, 1.4, ''),
    (KX + 'impactGlass_light_002.ogg', 0.66, -6, 1.4, ''),
    (MS + 'magical_3.ogg', 0.70, -8, 1.4, ''),
], 1.6, fout=0.4)

# Sunbreaker Barrage (fists land 0.55 + 0.07·i, the sun-burst 0.90): a radiant swell, six punches, a cracking blast
sfx('sig_sunbreaker_barrage_1', [
    (MS + 'magical_7_0.ogg', 0.0, -8, 0.8, ''),
    (KS + 'thrusterFire_000.ogg', 0.0, -10, 0.7, 'lowpass=f=2000,afade=t=in:d=0.3'),
    *[(KX + f'impactPunch_heavy_00{i % 5}.ogg', 0.55 + 0.07 * i, -2 - (i % 2), 1.0, '') for i in range(6)],
    *[(AP + 'battle/swing.wav', 0.50 + 0.07 * i, -14, 1.2, '') for i in range(6)],
    (KS + 'explosionCrunch_003.ogg', 0.90, 0, 0.9, ''),
    (KX + 'impactGlass_heavy_002.ogg', 0.92, -4, 0.8, ''),
    (KS + 'lowFrequency_explosion_000.ogg', 0.90, -4, 1.0, ''),
], 2.0, fout=0.4)

# Foxfire Voltage (wisps launch 0.46+, land 0.68–0.84, the cage 0.84): crackling foxfire, launches, zaps, the cage
# snapping shut, a paralysing buzz
sfx('sig_foxfire_voltage_1', [
    (R3 + 'spell_fire_01.ogg', 0.0, -6, 1.3, ''),
    (KS + 'forceField_000.ogg', 0.05, -10, 1.2, ''),
    *[(KD + f'laser{n}.ogg', t, -10 - 2 * k, 1.2, '') for k, (n, t) in enumerate(((2, 0.46), (3, 0.52), (5, 0.58)))],
    *[(KD + f'zap{n}.ogg', t, g, 1.2, '') for n, t, g in ((1, 0.68, -8), (2, 0.74, -8), (1, 0.80, -6))],
    (KD + 'zapThreeToneDown.ogg', 0.84, -2, 1.0, ''),
    (KS + 'forceField_003.ogg', 0.84, -11, 0.9, ''),
    (KS + 'impactMetal_002.ogg', 0.84, -6, 1.0, ''),
    (KS + 'computerNoise_001.ogg', 0.95, -20, 1.0, 'highpass=f=2000'),
], 1.9, fout=0.4)

# Kamehameha (beam fires 0.70, hits 1.00, holds to ~1.6): a long rising ki hum, the beam's roar, the blast
sfx('sig_kamehameha_1', [
    (KS + 'spaceEngineSmall_002.ogg', 0.0, -6, 0.7, 'afade=t=in:d=0.6'),
    (KD + 'phaserUp6.ogg', 0.05, -8, 0.5, ''),
    (KS + 'forceField_001.ogg', 0.30, -10, 1.0, ''),
    (KS + 'laserLarge_002.ogg', 0.70, 0, 0.7, ''),
    (KS + 'thrusterFire_002.ogg', 0.72, -8, 0.8, ''),
    (KS + 'spaceEngineLarge_001.ogg', 0.72, -6, 0.9, 'lowpass=f=2000'),
    (KS + 'lowFrequency_explosion_000.ogg', 1.00, 0, 1.0, ''),
    (KS + 'explosionCrunch_001.ogg', 1.00, -3, 1.0, ''),
    (KX + 'impactPunch_heavy_003.ogg', 1.00, -2, 0.8, ''),
], 2.3, fout=0.6)

# Cosmic Miracle (stars fall 0.46–0.90, the nova 0.90, healing after): cure chimes, falling pews, a bright nova, a cure
sfx('sig_cosmic_miracle_1', [
    (CM + 'Cure3.wav', 0.0, -6, 1.0, ''),
    *_shots(KD + 'highDown.ogg', [0.46, 0.58, 0.70], -12, 1.3),
    *[(KI + f'glass_00{i}.ogg', t + 0.1, -14, 1.4, '') for i, t in ((3, 0.46), (5, 0.58), (1, 0.70))],
    (MS + 'magical_1_0.ogg', 0.90, 0, 1.0, ''),
    (KX + 'impactGlass_heavy_001.ogg', 0.90, -4, 1.3, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.90, -8, 1.2, 'lowpass=f=1800'),
    (CM + 'Cure6.wav', 1.00, -17, 1.0, ''),
], 2.4, fout=0.6)

# Stellar Devour (engulfs 0.84, collapses 1.17–1.29, pops 1.34): a deep inhale and drone, the drift, the swallow,
# a whirring spin-up, the collapse and a pop
sfx('sig_stellar_devour_1', [
    (R5 + 'sfx100v2_air_01.ogg', 0.0, -7, 0.5, 'areverse,lowpass=f=900'),
    (KS + 'spaceEngineLow_003.ogg', 0.0, -9, 0.5, 'lowpass=f=300,afade=t=in:d=0.4'),
    (KD + 'phaserDown2.ogg', 0.48, -10, 0.5, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.84, 0, 0.7, ''),
    (KX + 'impactPunch_heavy_002.ogg', 0.84, -3, 0.6, ''),
    (R2 + 'roar_06.ogg', 0.86, -10, 0.5, 'lowpass=f=800'),
    (KS + 'engineCircular_002.ogg', 0.90, -8, 0.8, ''),
    (KD + 'lowDown.ogg', 1.17, -6, 0.7, ''),
    (KS + 'explosionCrunch_004.ogg', 1.34, -2, 1.2, ''),
    (MS + 'magical_6_0.ogg', 1.36, -10, 0.8, ''),
], 2.2, fout=0.5)

# Bankai Sever (the red line 0.20, glint 0.42, flash-step 0.52, cuts 0.64 / 0.665): pressure, the blade drawn, a glint,
# a whoosh, a beat of silence, two cuts and an eerie ring
sfx('sig_bankai_sever_1', [
    (KS + 'spaceEngineLow_000.ogg', 0.0, -10, 0.55, 'lowpass=f=400,afade=t=in:d=0.2,afade=t=out:st=0.4:d=0.12'),
    (R5 + 'sfx100v2_air_01.ogg', 0.0, -13, 0.6, 'areverse,afade=t=out:st=0.45:d=0.08'),
    (AP + 'battle/sword-unsheathe3.wav', 0.20, -11, 0.9, ''),
    (KI + 'glass_003.ogg', 0.42, -10, 2.0, ''),
    (AP + 'battle/swing2.wav', 0.52, -2, 1.3, ''),
    (R3 + 'blade_01.ogg', 0.64, 0, 1.1, ''),
    (R3 + 'blade_03.ogg', 0.665, -2, 1.0, ''),
    (KX + 'impactMetal_heavy_002.ogg', 0.64, -2, 0.7, ''),
    (KX + 'impactBell_heavy_000.ogg', 0.68, -16, 0.5, 'lowpass=f=1200,aecho=0.8:0.7:200|450:0.4|0.25'),
], 2.0, fout=0.5)

# Rift Collapse (cracks 0–0.25, the tear 0.44, implosion 0.71, slams shut 0.80, shards after): low glass cracks, a
# descending tear, a rising suck, the slam and tinkling shards
sfx('sig_rift_collapse_1', [
    *[(KX + f'impactGlass_light_00{i}.ogg', t, -10, 0.7, '') for i, t in ((0, 0.02), (1, 0.08), (2, 0.15), (3, 0.22))],
    (KS + 'forceField_004.ogg', 0.0, -10, 0.6, ''),
    (R5 + 'sfx100v2_air_02.ogg', 0.44, -4, 0.6, ''),
    (KD + 'phaserDown3.ogg', 0.44, -10, 0.5, ''),
    (KD + 'phaserUp4.ogg', 0.60, -6, 0.6, ''),
    (KS + 'explosionCrunch_002.ogg', 0.80, 0, 0.8, ''),
    (KX + 'impactGlass_heavy_003.ogg', 0.80, -2, 0.8, ''),
    *[(R5 + f'sfx100v2_glass_0{i}.ogg', t, g, 1.2, '') for i, t, g in ((1, 0.90, -10), (2, 1.00, -12), (3, 1.12, -14), (4, 1.25, -16))],
], 2.0, fout=0.5)

# Cosmic Convergence (four element orbs wheel in over the charge 0.00-0.50 and fuse at 0.45, the sphere crosses
# 0.50-0.80, bursts on the impact at 0.80 in four rings): a rising shimmer, one sound per element as its orb enters
# (water, stone, fire, wind), the fusing hum, the release whoosh, a low boom with a glass strike and a bell, chimes
# rising out of the burst
sfx('sig_cosmic_convergence_1', [
    (MS + 'magical_4.ogg', 0.0, -8, 0.7, 'afade=t=in:d=0.2'),
    (R5 + 'sfx100v2_loop_water_01.ogg', 0.04, -14, 1.1, 'afade=t=out:st=0.2:d=0.1'),
    (R3 + 'stones_02.ogg', 0.14, -12, 0.9, 'lowpass=f=2500'),
    (R3 + 'spell_fire_06.ogg', 0.24, -12, 1.0, ''),
    (R5 + 'sfx100v2_air_01.ogg', 0.32, -12, 1.1, 'afade=t=out:st=0.2:d=0.1'),
    (KS + 'forceField_002.ogg', 0.42, -8, 0.8, ''),
    (R5 + 'sfx100v2_air_02.ogg', 0.50, -6, 1.2, 'afade=t=out:st=0.25:d=0.05'),
    (MS + 'magical_5.ogg', 0.52, -10, 1.0, 'highpass=f=800'),
    (KS + 'lowFrequency_explosion_001.ogg', 0.80, -4, 1.0, ''),
    (KX + 'impactGlass_heavy_000.ogg', 0.80, -2, 1.0, ''),
    (KX + 'impactBell_heavy_004.ogg', 0.81, -8, 1.2, 'aecho=0.8:0.6:160:0.3'),
    *[(KI + f'glass_00{i}.ogg', 0.86 + 0.07 * k, -12, 1.2 + 0.1 * k, '') for k, i in enumerate((1, 2, 3, 4))],
    (KS + 'spaceEngineLow_002.ogg', 0.90, -16, 0.6, 'lowpass=f=500,afade=t=in:d=0.1,afade=t=out:st=0.3:d=0.2'),
], 2.0, fout=0.5)


# Crimson Lotus Prison (sky petals open 0.00-0.33, the dragon 0.46-0.80, the lotus closes 0.80, its heart burns 0.90-1.06,
# strains 1.10, shatters 1.22): a cold shimmer, a glass chime per petal, a rushing roar, the snap shut with a low thump,
# a crimson swell, a crack, the shatter
sfx('sig_crimson_lotus_prison_1', [
    (MS + 'magical_4.ogg', 0.0, -8, 0.6, ''),
    *[(KI + f'glass_00{i}.ogg', 0.02 + 0.06 * k, -14, 1.3 + 0.05 * k, '') for k, i in enumerate((1, 2, 3, 4, 5, 6))],
    (R5 + 'sfx100v2_air_01.ogg', 0.40, -14, 0.8, 'afade=t=out:st=0.3:d=0.1'),
    (R2 + 'roar_06.ogg', 0.46, -16, 0.8, 'lowpass=f=3000,afade=t=out:st=0.28:d=0.06'),
    (KS + 'forceField_002.ogg', 0.80, -7, 0.6, ''),
    (KX + 'impactGlass_heavy_000.ogg', 0.80, 0, 1.1, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.80, -6, 1.0, ''),
    (KS + 'spaceEngineLow_002.ogg', 0.90, -14, 0.6, 'lowpass=f=500,afade=t=in:d=0.15,afade=t=out:st=0.2:d=0.12'),
    (R5 + 'sfx100v2_glass_03.ogg', 1.10, -6, 0.9, ''),
    (KX + 'impactGlass_heavy_004.ogg', 1.22, 0, 1.0, ''),
    (R5 + 'sfx100v2_glass_05.ogg', 1.24, -4, 1.0, ''),
], 2.2, fout=0.5)

# Demon Lord's Descent (astaroth dissolves into smoke 0.00-0.20, its eyes flare 0.26, the clover sigil draws under the foe
# 0.34-0.66, it drops 0.64-0.94, the greatsword lands on the impact at 0.94 and the katana crosses it at 0.97, ash after):
# a reversed breath and a low rumble, a short growl, a dark falling phaser, the drop's whoosh, then a heavy metal strike
# with a low boom, two blade cuts, a crunch and an eerie low ring
sfx('sig_demon_lords_descent_1', [
    (R5 + 'sfx100v2_air_01.ogg', 0.0, -16, 0.55, 'areverse,lowpass=f=900'),
    (KS + 'spaceEngineLow_000.ogg', 0.0, -19, 0.5, 'lowpass=f=300,afade=t=in:d=0.3,afade=t=out:st=0.7:d=0.2'),
    (R2 + 'roar_06.ogg', 0.26, -19, 0.6, 'lowpass=f=1200,afade=t=out:st=0.3:d=0.08'),
    (KS + 'forceField_004.ogg', 0.34, -25, 0.7, 'lowpass=f=1500,afade=t=out:st=0.4:d=0.15'),
    (KD + 'phaserDown2.ogg', 0.40, -22, 0.6, ''),
    (AP + 'battle/swing2.wav', 0.64, -10, 0.8, ''),
    (R5 + 'sfx100v2_air_02.ogg', 0.66, -15, 0.7, 'afade=t=out:st=0.22:d=0.06'),
    (KX + 'impactMetal_heavy_002.ogg', 0.94, 0, 0.6, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.94, -3, 0.8, ''),
    (R3 + 'blade_01.ogg', 0.94, -2, 0.9, ''),
    (R3 + 'blade_03.ogg', 0.97, -3, 1.1, ''),
    (KS + 'explosionCrunch_004.ogg', 0.95, -6, 1.0, ''),
    (KX + 'impactBell_heavy_000.ogg', 0.98, -18, 0.5, 'lowpass=f=1200,aecho=0.8:0.7:200|450:0.4|0.25'),
    (KS + 'spaceEngineLow_002.ogg', 1.02, -20, 0.6, 'lowpass=f=500,afade=t=in:d=0.1,afade=t=out:st=0.3:d=0.3'),
], 2.2, fout=0.5)

# Thermal Shock (the seam opens and the fire and ice cores circle each other over the charge 0.00-0.70, faster and
# faster; the helix fires at 0.70 and hits at 1.00, holding to ~1.6): a cold shimmer under a fire swell, a fire crackle
# and a glass chime trading places as the cores circle, quickening, the helix's beam roar with a fire thrust and a cold
# rush, then the split blast: a low boom, a fire burst and a heavy glass shatter together, a hiss of steam after
sfx('sig_thermal_shock_1', [
    (MS + 'magical_4.ogg', 0.0, -8, 0.7, 'afade=t=in:d=0.2'),
    (R3 + 'spell_fire_06.ogg', 0.0, -12, 0.8, 'afade=t=in:d=0.3'),
    *[(R3 + 'spell_fire_06.ogg' if k % 2 == 0 else KI + f'glass_00{1 + k // 2}.ogg', t, -14 if k % 2 == 0 else -12, 1.2 + 0.04 * k, 'afade=t=out:st=0.12:d=0.06')
      for k, t in enumerate((0.12, 0.26, 0.37, 0.46, 0.53, 0.59, 0.64))],
    (KS + 'forceField_002.ogg', 0.40, -10, 0.8, ''),
    (KS + 'laserLarge_002.ogg', 0.70, 0, 0.75, ''),
    (KS + 'thrusterFire_002.ogg', 0.72, -8, 0.8, ''),
    (A6, 0.72, -12, 1.1, 'afade=t=out:st=0.4:d=0.3'),
    (KS + 'lowFrequency_explosion_000.ogg', 1.00, 0, 1.0, ''),
    (R3 + 'spell_fire_06.ogg', 1.00, -3, 0.7, ''),
    (KX + 'impactGlass_heavy_000.ogg', 1.00, -2, 1.0, ''),
    (KX + 'impactGlass_heavy_004.ogg', 1.04, -5, 1.1, ''),
    (R5 + 'sfx100v2_glass_05.ogg', 1.08, -8, 1.0, ''),
    (R5 + 'sfx100v2_air_02.ogg', 1.15, -12, 0.8, 'highpass=f=2500,afade=t=out:st=0.4:d=0.3'),
], 2.3, fout=0.6)


# Chainbreaker (titanox; the shackles strain over the charge 0.00-0.44 while the red core flares, they snap at 0.46, the
# fist crosses 0.52-0.74 and lands on the impact at 0.74, broken links scatter after): a low strain under rattling chains
# and a short growl, a metal snap, the swing, then a heavy punch with a deep boom and a crunch, and links falling
sfx('sig_chainbreaker_1', [
    (KS + 'spaceEngineLow_000.ogg', 0.0, -16, 0.5, 'lowpass=f=400,afade=t=in:d=0.2,afade=t=out:st=0.4:d=0.15'),
    (R3 + 'chain_01.ogg', 0.02, -8, 0.8, ''),
    (R3 + 'chain_02.ogg', 0.18, -6, 0.75, ''),
    (R2 + 'roar_06.ogg', 0.20, -15, 0.55, 'lowpass=f=1600,afade=t=out:st=0.25:d=0.08'),
    (R3 + 'chain_03.ogg', 0.32, -5, 0.9, ''),
    (KX + 'impactMetal_heavy_003.ogg', 0.46, -2, 1.1, ''),
    (KX + 'impactMetal_light_002.ogg', 0.47, -6, 1.3, ''),
    (AP + 'battle/swing2.wav', 0.52, -8, 0.7, ''),
    (KX + 'impactPunch_heavy_004.ogg', 0.74, 0, 0.8, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.74, -2, 0.9, ''),
    (KX + 'impactMetal_heavy_001.ogg', 0.75, -4, 0.7, ''),
    (KS + 'explosionCrunch_002.ogg', 0.76, -8, 1.0, ''),
    *[(KX + f'impactMetal_light_00{i}.ogg', 0.86 + 0.09 * k, -12 - 2 * k, 1.2 + 0.1 * k, '') for k, i in enumerate((0, 1, 3, 4))],
], 2.0, fout=0.5)

# Fourfold Halo (vespera; the brow sigil flashes at 0.00, four halos ring open 0.10-0.34, the hands launch at 0.46, one
# strikes through each halo at 0.66, 0.88, 1.10 and 1.32: the impact and the client's MULTI_HIT_GAP_MS 220 apart): a
# bright shimmer, four rising bell tones, a phaser rise and a whoosh, four punches each with a psychic ping, the last
# with a low boom and a shimmering tail
sfx('sig_fourfold_halo_1', [
    (MS + 'magical_5.ogg', 0.0, -8, 1.0, ''),
    (KS + 'forceField_001.ogg', 0.0, -14, 1.2, 'afade=t=out:st=0.3:d=0.1'),
    *[(KX + f'impactBell_heavy_00{i}.ogg', 0.10 + 0.08 * k, -16, 1.4 + 0.08 * k, 'highpass=f=600') for k, i in enumerate((0, 1, 2, 3))],
    (KD + 'phaserUp2.ogg', 0.40, -12, 0.9, ''),
    (R5 + 'sfx100v2_air_02.ogg', 0.46, -10, 1.1, 'afade=t=out:st=0.18:d=0.04'),
    *[(KX + f'impactPunch_heavy_00{k % 5}.ogg', t, -1 - k, 1.05 + 0.05 * k, '') for k, t in enumerate((0.66, 0.88, 1.10, 1.32))],
    *[(KS + f'forceField_00{k}.ogg', t, -12, 1.5 + 0.1 * k, 'afade=t=out:st=0.12:d=0.06') for k, t in enumerate((0.66, 0.88, 1.10, 1.32))],
    (KS + 'lowFrequency_explosion_000.ogg', 1.32, -6, 1.1, ''),
    (MS + 'magical_3.ogg', 1.36, -10, 1.1, ''),
], 2.2, fout=0.5)

# Soulchain (necrion; ghost fire rises and four rings circle it over the charge 0.00-0.56, four chains whip out
# 0.56-0.86, the rings drop round the foe and the chains snap taut on the impact at 0.86, ghost fire runs along them):
# a reversed breath under a low ghostly swell, four dull bell tones, rattling chains and a falling phaser, then a chain
# snap with a heavy metal hit and a boom, a lock, and a haunted ringing tail
sfx('sig_soulchain_1', [
    (R5 + 'sfx100v2_air_01.ogg', 0.0, -14, 0.5, 'areverse,lowpass=f=1200'),
    (MS + 'magical_6_0.ogg', 0.0, -10, 0.6, 'afade=t=in:d=0.2'),
    (R2 + 'breath_02.ogg', 0.10, -16, 0.6, 'lowpass=f=1500'),
    *[(KX + f'impactBell_heavy_00{i}.ogg', 0.12 + 0.09 * k, -18, 0.9 + 0.05 * k, 'lowpass=f=3000') for k, i in enumerate((0, 1, 2, 3))],
    (R3 + 'chain_01.ogg', 0.56, -4, 1.1, ''),
    (KD + 'phaserDown2.ogg', 0.58, -14, 0.7, ''),
    (R3 + 'chain_03.ogg', 0.62, -6, 1.2, ''),
    (R3 + 'chain_02.ogg', 0.86, -2, 0.9, ''),
    (KX + 'impactMetal_heavy_002.ogg', 0.86, -2, 0.8, ''),
    (KS + 'lowFrequency_explosion_001.ogg', 0.86, -4, 0.9, ''),
    (KS + 'forceField_004.ogg', 0.90, -10, 0.6, 'afade=t=out:st=0.5:d=0.3'),
    (R3 + 'lock_02.ogg', 0.92, -6, 0.9, ''),
    (MS + 'magical_6_0.ogg', 0.95, -12, 0.8, 'highpass=f=600,afade=t=out:st=0.6:d=0.3'),
    (KX + 'impactBell_heavy_000.ogg', 1.00, -16, 0.5, 'lowpass=f=1200,aecho=0.8:0.7:200|450:0.4|0.25'),
], 2.3, fout=0.6)

# ─── bond cinematics (client battle/bond.ts) ─────────────────────────────────────────────────────────────────────────
# A trainer's Majin / Tenjin transformation, from the `bond` frame (t = 0): two heartbeats that speed up and close in
# (below: the trainer's deeper, the creature's higher), a drone rising under them, a breath of silence, then the
# answer at BOND_LOCK_MS 2.40 (Majin: the crack; Tenjin: the bell) and the form's burst at BOND_BURST_MS 2.70 (Majin: the
# roar; Tenjin: the choir). Keep these numbers equal to bond.ts.
BOND_TRAINER = (0.38, 0.94, 1.42, 1.82, 2.12)
BOND_CREATURE = (0.60, 1.08, 1.50, 1.85, 2.12)
BOND_LOCK, BOND_BURST = 2.40, 2.70


def _heartbeats(times, rate, lub, dub):
    """lub-dub per beat: a low soft thump, a quieter second 0.13 s later; each beat a little louder than the last"""
    out = []
    for i, t in enumerate(times):
        g = -16 + min(i, 3) * 2
        out.append((KX + f'impactSoft_heavy_00{lub}.ogg', t, g, rate, 'lowpass=f=260,lowpass=f=260'))
        out.append((KX + f'impactPunch_heavy_00{lub}.ogg', t, g - 10, rate * 0.9, 'lowpass=f=400'))
        out.append((KX + f'impactSoft_heavy_00{dub}.ogg', t + 0.13, g - 6, rate * 1.1, 'lowpass=f=300,lowpass=f=300'))
    return out


def _bond(hits, length):
    """the heartbeats, the drone and the riser, ducked to a breath of silence before the lock, then `hits` on top"""
    bed = layered([
        *_heartbeats(BOND_TRAINER, 0.55, 1, 2),
        *_heartbeats(BOND_CREATURE, 0.72, 3, 4),
        (KS + 'spaceEngineLow_002.ogg', 0.0, -14, 0.55, 'lowpass=f=420,afade=t=in:d=1.6,afade=t=out:st=1.9:d=0.25'),
        (R5 + 'sfx100v2_air_01.ogg', 0.18, -12, 1.2, 'areverse'),  # a reversed whoosh whose peak ends at 2.38
    ], length)
    bed = envelope(bed, [(0, 0), (2.24, 0), (2.32, -14), (2.38, -40), (length, -40)])
    x = layered(hits, length)
    return x + bed


def _choir(sec, notes=(220.0, 277.18, 329.63, 440.0, 554.37), attack=0.35, release=0.9):
    """an 'aah' chord: three detuned voices per note, additive saws shaped by vowel formants, a slow vibrato"""
    n = int(sec * SR)
    tt = np.arange(n) / SR
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.3 * tt)
    formants = ((800, 160, 1.0), (1150, 220, 0.6), (2900, 320, 0.25))
    out = np.zeros((2, n), np.float32)
    for ni, f0 in enumerate(notes):
        for vi, cents in enumerate((-7, 0, 6)):
            f = f0 * 2 ** (cents / 1200)
            phase = 2 * np.pi * np.cumsum(f * vib) / SR
            v = np.zeros(n)
            for k in range(1, int(4200 / f) + 1):
                w = sum(a * np.exp(-((k * f - c) / bw) ** 2) for c, bw, a in formants) + 0.05
                v += w * np.sin(k * phase) / k
            pan = 0.5 + 0.35 * ((vi - 1) * 0.6 + (ni - 2) * 0.15)
            out[0] += (v * (1 - pan)).astype(np.float32)
            out[1] += (v * pan).astype(np.float32)
    env = np.minimum(1, tt / attack) * np.clip((sec - tt) / release, 0, 1)
    return peaknorm(ffilter(out * env.astype(np.float32), 'aecho=0.8:0.6:70|130:0.3|0.2,highpass=f=150'))


@recipe
def bond_majin_1(rng):
    x = _bond([
        (KS + 'forceField_003.ogg', 0.9, -18, 0.5, 'lowpass=f=900,afade=t=in:d=0.8,afade=t=out:st=1.2:d=0.2'),
        # the lock: the strike cracks, glass splits, a crunch and a floor thump
        (KX + 'impactGlass_heavy_002.ogg', BOND_LOCK, 3, 0.75, ''),
        (R7 + 'wood_cracking_02.ogg', BOND_LOCK + 0.01, -4, 1.1, 'highpass=f=300'),
        (KS + 'explosionCrunch_001.ogg', BOND_LOCK + 0.02, -3, 0.85, ''),
        (KS + 'lowFrequency_explosion_001.ogg', BOND_LOCK, -5, 1.0, ''),
        (KX + 'impactGlass_medium_003.ogg', BOND_LOCK + 0.12, -9, 0.9, ''),
        # the burst: a blast, the roar, the floor drop
        (KS + 'explosionCrunch_003.ogg', BOND_BURST, -1, 0.8, ''),
        (R2 + 'monster_20.ogg', BOND_BURST, 0, 0.62, ''),
        (R3 + 'creature_roar_03.ogg', BOND_BURST + 0.04, -3, 0.7, ''),
        (R2 + 'roar_05.ogg', BOND_BURST + 0.08, -9, 0.6, 'lowpass=f=900'),
        (KS + 'lowFrequency_explosion_000.ogg', BOND_BURST, -4, 0.9, ''),
    ], 4.0)
    return fade(x, 0, 0.5)


@recipe
def bond_tenjin_1(rng):
    x = _bond([
        (CM + 'Cure3.wav', 1.0, -20, 0.8, 'afade=t=in:d=1.0,afade=t=out:st=0.9:d=0.3'),
        # the lock: one great bell over a soft floor thump, chimes rising as the seams flow
        (KX + 'impactBell_heavy_002.ogg', BOND_LOCK, 3, 0.7, 'aecho=0.8:0.7:220|480:0.45|0.3'),
        (KX + 'impactSoft_heavy_000.ogg', BOND_LOCK, -6, 0.6, 'lowpass=f=300'),
        *[(KI + f'glass_00{i}.ogg', BOND_LOCK + 0.05 + 0.06 * j, -10, 1.2 + 0.12 * j, '') for j, i in enumerate((1, 2, 3, 4, 5))],
        # the burst: a bright bell strike, the cure shimmer (the choir is placed below)
        (KX + 'impactBell_heavy_004.ogg', BOND_BURST, -4, 1.4, 'aecho=0.8:0.6:160:0.35'),
        (CM + 'Cure6.wav', BOND_BURST, -6, 1.0, ''),
        (MS + 'magical_6_0.ogg', BOND_BURST, -10, 0.9, 'highpass=f=600'),
    ], 4.0)
    place(x, _choir(1.3, release=0.6), BOND_BURST - 0.05, -2)
    return fade(x, 0, 0.4)

# the signature designs play over the whole battle mix: compressed and limited so the loudness pass reaches its target
# without the true-peak clamp (they are then raised +6 dB in the manifest)
def _sig_loud(fn):
    def loud(rng):
        return ffilter(fn(rng), 'acompressor=threshold=0.08:ratio=6:attack=3:release=120:makeup=3,alimiter=limit=0.7:level=false')
    loud.__name__ = fn.__name__
    loud.__wrapped__ = fn
    return loud


for _n in [n for n in RECIPES if n.startswith(('sig_', 'bond_'))]:
    RECIPES[_n] = _sig_loud(RECIPES[_n])


# ─── the living world (2026-12-25): loops, wild animals, weight ───────────────────────────────────────────────────
# Mono designs, partly synthesised. Two kinds of building blocks: recordings cut into overlapping grains (`_texture`), so
# a three-second file never repeats itself in a sixteen-second loop, and small physical models (bubbles, damped modes,
# stick and slip, wing beats) where there is no recording. A loop recipe returns its length + LOOP_FADE seconds: `process`
# folds the last second into the head. What swells slowly in a loop has the loop's own period, so it meets itself.
import functools
from scipy import signal as _sig

LOOP_FADE = 1.0
_rec = {}


def _n(sec):
    return int(round(sec * SR))


def _st(x):
    """a mono design as the stereo buffer `write` takes, its first and last 3 ms faded, without DC"""
    x = np.asarray(x, np.float64)
    x = _sig.sosfiltfilt(_HP20, x) if len(x) > 4800 else x - np.mean(x)
    k = _n(0.003)
    x = x.copy()
    x[:k] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(k) / k)
    x[-k:] *= 0.5 + 0.5 * np.cos(np.pi * (np.arange(k) + 1) / k)
    w = np.hanning(len(x))
    x -= w * (x.sum() / w.sum())
    return np.stack([x, x]).astype(np.float32)


def _loop(x, top=3.4):
    """a mono loop: DC out, single peaks rounded at `top` x RMS, nothing faded (`process` makes the ends meet)"""
    x = top * np.tanh(_unit(_sig.sosfiltfilt(_HP20, np.asarray(x, np.float64))) / top)
    return np.stack([x, x]).astype(np.float32)


_HP20 = _sig.butter(2, 25, 'highpass', fs=SR, output='sos')


def rec(path, rate=1.0, af='', trim=None, lead=True):
    """a recording, mono, peak 1, its leading silence cut (`lead`); decoded once per run"""
    USED.setdefault(_cur, set()).add(path)
    key = (path, rate, af, trim, lead)
    if key not in _rec:
        x = load(path, rate, af, trim).mean(axis=0).astype(np.float64)
        x = x / (np.max(np.abs(x)) + 1e-12)
        if lead:
            x = x[max(0, int(np.argmax(np.abs(x) > 0.02)) - 24):]
        _rec[key] = x
    return _rec[key].copy()


def _add(dst, src, t, g=0.0):
    i = _n(t)
    if i < 0:
        src, i = src[-i:], 0
    n = min(len(src), len(dst) - i)
    if n > 0:
        dst[i:i + n] += src[:n] * db(g)


def _unit(x, target=1.0):
    return x * (target / (np.sqrt(np.mean(x ** 2)) + 1e-12))


def _peak(x, target=1.0):
    return x * (target / (np.max(np.abs(x)) + 1e-12))


def _curve(f, points):
    """a spectrum in dB from [(Hz, dB), ...], straight lines over log frequency; past both ends it falls 24 dB an octave"""
    hz, g = zip(*points)
    f = np.maximum(f, 1.0)
    return np.interp(np.log(f), np.log(hz), g) - 24 * (np.maximum(0, np.log2(hz[0] / f)) + np.maximum(0, np.log2(f / hz[-1])))


def _bell(f, fc, octaves):
    """gain in dB of a band around fc, `octaves` wide (one sigma)"""
    return -4.34 * (np.log2(np.maximum(f, 1.0) / fc) / octaves) ** 2


def _color(rng, sec, points):
    """noise with a spectrum: as even in time as noise gets; RMS 1"""
    n = _n(sec)
    X = np.fft.rfft(rng.standard_normal(n))
    return _unit(np.fft.irfft(X * db(_curve(np.fft.rfftfreq(n, 1 / SR), points)), n))


def _tv(x, fn, win=1024):
    """a filter that moves: fn(f, t) → gain in dB for every bin and frame (t in seconds)"""
    f, t, X = _sig.stft(x, SR, nperseg=win, noverlap=win * 3 // 4)
    X *= db(fn(f[:, None], t[None, :]))
    return _sig.istft(X, SR, nperseg=win, noverlap=win * 3 // 4)[1][:len(x)]


@functools.lru_cache(None)
def _butter(kind, hz, order):
    return _sig.butter(order, hz, kind, fs=SR, output='sos')


def _filt(x, lo=None, hi=None, order=2):
    if lo:
        x = _sig.sosfilt(_butter('highpass', int(round(lo, -1)), order), x)
    if hi:
        x = _sig.sosfilt(_butter('lowpass', int(round(hi, -1)), order), x)
    return x


def _env(n, points):
    """gain from [(sec, 0..1), ...], eased between the points"""
    t = np.arange(n) / SR
    ts, vs = (np.array(v, float) for v in zip(*points))
    i = np.clip(np.searchsorted(ts, t, 'right') - 1, 0, len(ts) - 2)
    u = np.clip((t - ts[i]) / np.maximum(ts[i + 1] - ts[i], 1e-9), 0, 1)
    return vs[i] + (vs[i + 1] - vs[i]) * (0.5 - 0.5 * np.cos(np.pi * u))


def _hit(n, attack, tau):
    """a soft attack and an exponential decay"""
    t = np.arange(n) / SR
    return np.where(t < attack, 0.5 - 0.5 * np.cos(np.pi * t / attack), np.exp(-(t - attack) / tau))


def _swell(rng, sec, period, cycles=(1, 2, 3)):
    """a slow curve in -1..1 that repeats after `period` seconds"""
    t = np.arange(_n(sec)) / SR
    y = sum(np.cos(2 * np.pi * (k * t / period + rng.uniform())) / k ** 0.5 for k in cycles)
    return y / np.max(np.abs(y))


def _flutter(rng, n, lo, hi):
    """a random curve with its movement between lo and hi Hz; RMS 1"""
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    return _unit(np.fft.irfft(X * np.exp(-0.5 * ((f - (lo + hi) / 2) / ((hi - lo) / 2)) ** 2) * (f > 0), n))


def _texture(rng, srcs, sec, win=0.8, even=0.6):
    """an endless texture from short recordings: windows from random places, half overlapping, at equal power"""
    n, w = _n(sec), _n(win)
    out = np.zeros(n + 2 * w)
    shape = np.sin(np.pi * (np.arange(w) + 0.5) / w)
    srcs = [_unit(s) for s in srcs]
    last = None
    for i in range(0, n + w, w // 2):
        k = int(rng.integers(len(srcs)))
        s = srcs[k if len(srcs) == 1 or k != last else (k + 1) % len(srcs)]
        last = k
        if len(s) <= w:
            s = np.tile(s, w // len(s) + 2)
        a = int(rng.integers(len(s) - w))
        g = s[a:a + w]
        out[i:i + w] += g * shape * (1 / (np.sqrt(np.mean(g ** 2)) + 1e-3)) ** even
    return _unit(out[w // 2:w // 2 + n])


def _modes(sec, partials, attack=0.0005):
    """something struck: damped sines [(Hz, tau, gain), ...]"""
    n = _n(sec)
    t = np.arange(n) / SR
    y = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / tau) for f, tau, a in partials)
    k = max(1, _n(attack))
    y[:k] *= np.linspace(0, 1, k)
    return y


def _tap(rng, f, tau, width=0.6):
    """a tiny soft knock: a few milliseconds of noise around f"""
    n = _n(max(0.004, tau * 7))
    t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = _filt(x, max(40, f * 2 ** -width), min(20000, f * 2 ** width), 1)
    return x * np.exp(-t / tau) * np.minimum(1, t / 0.0004)


def _bubble(f, rise=0.1):
    """a bubble in water (Minnaert): the smaller the higher and the shorter, its pitch rising as it nears the surface"""
    r = 3.0 / f
    d = 0.13 / r + 0.0072 * r ** -1.5
    t = np.arange(_n(min(0.6, 7 / d))) / SR
    return np.sin(2 * np.pi * f * (t + 0.5 * rise * d * t ** 2)) * np.exp(-d * t) * np.minimum(1, t / 0.0006)


def _poisson(rng, sec, rate):
    """times of independent events, `rate` per second"""
    return np.sort(rng.uniform(0, sec, rng.poisson(sec * rate)))


def _seam(t, L):
    """gain of a short sound that repeats with the loop, so that the cross-fade neither doubles nor dims it: in the folded
    second every stroke stands in one of the two copies only, raised by what the fade takes from it"""
    if t < LOOP_FADE:
        return 0.0 if t < LOOP_FADE / 2 else 1 / np.sin(t / LOOP_FADE * np.pi / 2)
    if t >= L:
        return 0.0 if t >= L + LOOP_FADE / 2 else 1 / np.cos((t - L) / LOOP_FADE * np.pi / 2)
    return 1.0


def _soft(x, knee=0.5, drive=1.0):
    """round the peaks above `knee` × peak (more of them with `drive`), so that a blow reaches its loudness under the ceiling"""
    x = drive * _peak(x)
    a = np.abs(x)
    return np.where(a <= knee, x, np.sign(x) * (knee + (1 - knee) * np.tanh((a - knee) / (1 - knee))))


def _room(rng, x, t60, wet, lo=150, hi=3500, pre=0.012):
    """a room around x (same length): noise that dies in t60 seconds, `wet` dB under it"""
    n = _n(min(t60 * 1.2, len(x) / SR))
    ir = rng.standard_normal(n) * 10 ** (-3 * np.arange(n) / SR / t60)
    ir = _filt(ir, lo, hi, 1)
    ir /= np.sqrt(np.sum(ir ** 2))
    y = _sig.fftconvolve(x, np.concatenate([np.zeros(_n(pre)), ir]))[:len(x)]
    return x + y * db(wet)


# ── loops ──

@recipe
def loop_wind_1(rng):
    # open air: the full band (the client darkens it by slope and height); a gust is louder and brighter, never a tone
    L, sec = 14.0, 14.0 + LOOP_FADE
    x = _color(rng, sec, [(30, -9), (70, 0), (220, 0), (500, -4), (1000, -8), (2000, -13), (4000, -19), (8000, -27), (16000, -40)])
    g = _swell(rng, sec, L, (1, 2, 3)) * 0.8 + 0.18 * np.clip(_flutter(rng, len(x), 0.3, 2.5), -2, 2)
    return _loop(_tv(x, lambda f, t: np.interp(t, np.arange(len(g))[::480] / SR, g[::480]) * np.interp(np.log2(np.maximum(f, 20)), np.log2([20, 150, 700, 3000, 9000]), [1.2, 1.8, 3.0, 4.2, 5.0])))


@recipe
def loop_brook_1(rng):
    sec = 12.0 + LOOP_FADE
    # (the recordings hum under 600 Hz, and one of them sings at 5.5 kHz: both are cut away)
    hp = 'highpass=f=700,highpass=f=700'
    x = 1.0 * _texture(rng, [rec(R6 + 'loop_water_01.ogg', 1.0, hp), rec(R6 + 'loop_water_03.ogg', 1.0, hp), rec(R6 + 'loop_water_03.ogg', 0.9, hp)], sec, 0.7, 0.85)
    x += 0.4 * _texture(rng, [rec(R8 + 'water_flowing.ogg', 1.0, hp + ',bandreject=f=5480:width_type=h:w=500')], sec, 0.5, 0.9)
    x += 0.6 * _texture(rng, [rec(R5 + 'sfx100v2_loop_water_02.ogg'), rec(R5 + 'sfx100v2_loop_water_01.ogg')], sec, 1.1, 0.8)
    # the trickle: many small bubbles, a few round ones between the stones
    b = np.zeros(len(x))
    for t in _poisson(rng, sec, 85):
        _add(b, _bubble(float(np.exp(rng.uniform(np.log(1100), np.log(5200)))), rng.uniform(0, 0.15)), t, rng.normal(-9, 5))
    for t in _poisson(rng, sec, 7):
        _add(b, _bubble(float(rng.uniform(480, 1100)), rng.uniform(0.05, 0.25)), t, rng.normal(-9, 3))
    return _loop(x + 0.6 * _unit(b))


@recipe
def loop_shore_1(rng):
    # three small waves in sixteen seconds, none of them near the seam: a dark swell comes up, breaks brighter, and the
    # water runs back hissing over the sand
    L, sec = 16.0, 16.0 + LOOP_FADE
    n = _n(sec)
    t = np.arange(n) / SR
    x = 0.14 * _color(rng, sec, [(40, -4), (120, 0), (400, -5), (1500, -14), (6000, -28), (16000, -45)])
    x += 0.05 * _texture(rng, [rec(R5 + 'sfx100v2_loop_water_03.ogg', 0.8, 'lowpass=f=1500')], sec, 1.4, 0.8)
    swell = _color(rng, sec, [(40, -3), (110, 0), (300, -2), (800, -10), (3000, -26), (16000, -50)])
    crash = _color(rng, sec, [(60, -14), (250, -4), (700, 0), (1800, -3), (5000, -10), (12000, -22), (18000, -36)])
    hiss = _color(rng, sec, [(200, -40), (900, -14), (2500, 0), (6000, -2), (12000, -10), (18000, -26)])
    files = [BW % 1, BW % 4, BW % 3, BW % 2]
    for i, (at, g) in enumerate(((3.6, -1.0), (8.7, 0.0), (13.4, -2.0))):
        def wave(up, hold, down, lag=0.0):
            u = np.zeros(n)
            for w in (at - L, at, at + L):
                u += _env(n, [(w - up + lag - 1e-3, 0), (w + lag, 1), (w + hold + lag, 0.86), (w + hold + down + lag, 0)]) if w + hold + down + lag > 0 and w - up + lag < sec else 0
            return u * db(g)
        x += 0.75 * swell * wave(2.4, 0.3, 1.6, -0.3) ** 1.3 + 0.8 * crash * wave(1.1, 0.25, 1.9) ** 1.5 + 0.34 * hiss * wave(0.9, 0.7, 2.8, 0.5) ** 1.4
        s = rec(files[i], 0.82, 'lowpass=f=7000')
        k = len(s)
        s = _unit(s) * _env(k, [(0, 0), (0.9, 1), (k / SR - 1.0, 0.8), (k / SR, 0)])
        _add(x, s, at - 1.6, g - 4)
    return _loop(x, 6)


@recipe
def loop_rain_1(rng):
    sec = 12.0 + LOOP_FADE
    x = _texture(rng, [rec(R6 + 'loop_rain.ogg'), rec(R6 + 'loop_rain.ogg', 0.93)], sec, 0.9, 0.95)
    x += 0.6 * _texture(rng, [rec(A3, 1.0, 'highpass=f=500,highpass=f=500', (178, 226))], sec, 1.3, 0.95)
    x += 0.16 * _color(rng, sec, [(80, -12), (250, 0), (900, -6), (3000, -14), (12000, -30)])
    drops = np.zeros(len(x))
    for t in _poisson(rng, sec, 150):  # on leaves: small dry taps
        _add(drops, _tap(rng, float(np.exp(rng.uniform(np.log(1600), np.log(6500)))), rng.uniform(0.0008, 0.003)), t, rng.normal(-10, 4))
    for t in _poisson(rng, sec, 26):  # on earth and wide leaves: rounder ones
        _add(drops, _tap(rng, float(rng.uniform(380, 1100)), rng.uniform(0.004, 0.009), 0.4), t, rng.normal(-8, 3))
    return _loop(x + 0.5 * np.tanh(_unit(drops) / 3) * 3)


@recipe
def loop_hail_1(rng):
    sec = 8.0 + LOOP_FADE
    x = np.zeros(_n(sec))
    stones = [rec(R3 + 'stones_04.ogg', r, 'highpass=f=1200') for r in (1.0, 1.25)] + [rec(R5 + f'sfx100v2_stones_0{i}.ogg', 1.2, 'highpass=f=1200') for i in (1, 2, 3)]
    for t in _poisson(rng, sec, 105):
        g = min(rng.normal(-13, 4.5), -4)
        f = float(np.exp(rng.uniform(np.log(1900), np.log(5600))))
        for k, (dt, dg) in enumerate(((0, 0), (rng.uniform(0.045, 0.1), -8), (rng.uniform(0.12, 0.17), -15))):
            if k and rng.uniform() > 0.45:
                break
            hit = _modes(0.03, [(f, rng.uniform(0.002, 0.005), 1), (f * rng.uniform(1.5, 1.9), 0.0018, 0.5)])
            _add(x, hit, t + dt, g + dg)
            _add(x, _tap(rng, float(rng.uniform(260, 620)), 0.006, 0.4), t + dt, g + dg - 7)
    x = _unit(x) + 0.45 * _texture(rng, stones, sec, 0.16, 0.9)
    x += 0.35 * _color(rng, sec, [(100, -14), (400, -6), (1500, -2), (4000, 0), (9000, -8), (16000, -24)])
    return _loop(np.tanh(_unit(x) / 3.2) * 3.2)


@recipe
def loop_sand_1(rng):
    L, sec = 10.0, 10.0 + LOOP_FADE
    n = _n(sec)
    s = _swell(rng, sec, L, (1, 2, 3))
    low = _color(rng, sec, [(40, -6), (90, 0), (260, -1), (600, -9), (1500, -24), (8000, -60)]) * db(1.6 * s + 0.8 * _flutter(rng, n, 0.5, 4))
    hiss = _color(rng, sec, [(400, -34), (1200, -14), (2600, -3), (5000, 0), (9000, -4), (15000, -16)])
    hiss *= db(2.4 * np.roll(s, _n(0.25)) + 1.2 * _flutter(rng, n, 1, 7)) * np.clip(1 + 0.45 * _flutter(rng, n, 14, 60), 0.1, 3)
    grit = np.zeros(n)
    for t in _poisson(rng, sec, 420):
        _add(grit, _tap(rng, float(rng.uniform(3200, 9500)), 0.0009), t, rng.normal(-10, 4))
    return _loop(0.85 * low + 0.62 * hiss + 0.3 * np.tanh(_unit(grit) / 3) * 3)


@recipe
def loop_fire_1(rng):
    L, sec = 10.0, 10.0 + LOOP_FADE
    n = _n(sec)
    flame = _color(rng, sec, [(40, -10), (90, 0), (260, -1), (600, -9), (1500, -20), (5000, -36), (16000, -60)])
    flame *= np.clip(1 + 0.34 * _flutter(rng, n, 3, 10), 0.2, 2.2) * db(1.5 * _swell(rng, sec, L, (1, 2, 3, 5)))
    air = _color(rng, sec, [(200, -20), (700, -4), (1500, 0), (4000, -5), (10000, -16)]) * np.clip(1 + 0.5 * _flutter(rng, n, 2, 8), 0.1, 3)
    crackle = np.zeros(n)
    for t in _poisson(rng, sec, 9):  # a twig gives way: a few clicks close together, one body each
        g, f = min(rng.normal(-14, 5), -5), float(np.exp(rng.uniform(np.log(900), np.log(4200))))
        for k in range(1 + int(rng.geometric(0.4))):
            _add(crackle, _tap(rng, f * rng.uniform(0.8, 1.3), rng.uniform(0.0006, 0.0024), 0.8), t + k * rng.exponential(0.011), g + rng.normal(-1, 3))
    for t in _poisson(rng, sec, 1.6):  # a deeper pop
        _add(crackle, _tap(rng, float(rng.uniform(420, 900)), 0.006, 0.5), t, rng.uniform(-13, -7))
    dust = _texture(rng, [rec(R3 + f'spell_fire_0{i}.ogg', 1.0, 'highpass=f=700') for i in (1, 2, 3, 4)], sec, 0.35, 0.5)
    return _loop(0.62 * flame + 0.05 * air + 0.55 * np.tanh(_unit(crackle) / 5.5) * 5.5 + 0.12 * dust, 5.5)


@recipe
def loop_lava_1(rng):
    L, sec = 10.0, 10.0 + LOOP_FADE
    n = _n(sec)
    x = 0.62 * _color(rng, sec, [(30, -4), (55, 0), (110, -2), (220, -10), (500, -22), (2000, -50)]) * db(1.5 * _swell(rng, sec, L, (1, 2, 3)))
    x += 0.4 * _texture(rng, [rec(R6 + 'loop_bubbles_02.ogg', 0.42, 'lowpass=f=700'), rec(R6 + 'loop_bubbles_1.ogg', 0.4, 'lowpass=f=700')], sec, 0.9, 0.85)
    x += 0.16 * _texture(rng, [rec(R8 + 'water_boiling.ogg', 0.45, 'lowpass=f=900')], sec, 1.0, 0.9)
    blop = np.zeros(n)
    for t in _poisson(rng, sec, 4.5):  # thick bubbles: slow, dark, a wet lip as they open
        f = float(np.exp(rng.uniform(np.log(75), np.log(230))))
        d = rng.uniform(0.05, 0.13)
        k = np.arange(_n(d * 5)) / SR
        b = np.sin(2 * np.pi * f * (k + 0.9 * k ** 2 / (2 * d) * 0.35)) * (1 - np.exp(-k / 0.012)) * np.exp(-k / d)
        b += 0.16 * _filt(rng.standard_normal(len(k)), 200, 900, 1) * _hit(len(k), 0.008, 0.02)
        _add(blop, b, t, rng.normal(-5, 2.2))
    return _loop(x + 0.95 * np.tanh(_unit(blop) / 2.5) * 2.5)


def _cricket(rng, dst, f, every, pulses, rate, gain, length, phase=0.0, tau=0.0055):
    """a field cricket: `pulses` strokes of a wing per chirp, `every` seconds a chirp, on a grid that fits the loop"""
    for i in range(int(np.ceil(length / every)) + 1):
        t0, fk = phase + i * every + rng.normal(0, 0.006), f * (1 + rng.normal(0, 0.003))
        for k in range(pulses):
            m = _n(0.017)
            u = np.arange(m) / SR
            shape = np.sin(np.pi * np.minimum(1, u / 0.0165)) ** 1.4
            p = np.sin(2 * np.pi * (fk * u - 900 * u ** 2) + rng.uniform(0, 6.28)) * shape * (0.62 + 0.38 * k / max(1, pulses - 1))
            _add(dst, p, t0 + k / rate + rng.normal(0, 0.0006), gain + rng.normal(0, 0.8))


@recipe
def loop_night_1(rng):
    L, sec = 16.0, 16.0 + LOOP_FADE
    n = _n(sec)
    x = 0.5 * _texture(rng, [rec(A5, 1.0, 'highpass=f=1500'), rec(A5, 0.94, 'highpass=f=1500')], sec, 1.7, 0.9)
    near = np.zeros(n)
    _cricket(rng, near, 4350, L / 34, 4, 33, 0, sec)
    _cricket(rng, near, 4720, L / 27, 3, 29, -5, sec, 0.21)
    far = np.zeros(n)
    for f, k, p, g in ((3900, 41, 3, -3), (5050, 24, 5, -5), (4520, 37, 3, -6), (5600, 30, 4, -9)):
        _cricket(rng, far, f, L / k, p, 31, g, sec, rng.uniform(0, 0.4))
    far = _room(rng, far, 0.5, 2, 1500, 6500, 0.03)
    air = _color(rng, sec, [(40, -8), (120, 0), (350, -4), (900, -12), (2500, -24), (8000, -42)]) * db(1.4 * _swell(rng, sec, L, (1, 2, 3)))
    return _loop(x + 0.42 * _unit(near) + 0.34 * _unit(far) + 0.26 * air)


@recipe
def loop_bike_1(rng):
    # 4 s: eight turns of the wheel, twelve ticks a second; two pawls, so every other tick is a little darker
    L, sec = 4.0, 4.0 + LOOP_FADE
    n = _n(sec)
    t = np.arange(n) / SR
    tyre = _color(rng, sec, [(50, -14), (110, -1), (220, 0), (420, -5), (900, -14), (2500, -26), (9000, -46)]) * (1 + 0.16 * np.cos(2 * np.pi * 2 * t) + 0.07 * np.cos(2 * np.pi * 4 * t + 1))
    grain = _color(rng, sec, [(300, -20), (900, -3), (2000, 0), (4500, -9), (10000, -24)]) * np.clip(1 + 0.35 * _flutter(rng, n, 8, 40), 0.1, 3)
    roll = _texture(rng, [rec(R8 + 'rolling.ogg', 0.8, 'lowpass=f=900'), rec(R8 + 'rolling.ogg', 0.9, 'lowpass=f=900')], sec, 0.4, 0.9)
    tick = np.zeros(n)
    for i in range(int(sec * 12)):
        at = (i + 0.5) / 12
        s = _seam(at, L)
        for f, tau, g in ((2300, 0.0034, 0), (3700, 0.0024, -2), (5900, 0.0014, -6)):
            _add(tick, s * _unit(_tap(rng, f * (1.02 if i % 2 else 0.98), tau, 0.16)), at + rng.normal(0, 0.0007), g + (0 if i % 2 else -1.5) + rng.normal(0, 0.5))
        _add(tick, s * _unit(_tap(rng, 620, 0.005, 0.4)), at, -5)
    return _loop(tyre + 0.16 * grain + 0.2 * roll + 0.85 * _unit(tick))


@recipe
def loop_flight_1(rng):
    # air past the ears: full and low, the gusts are pressure, not pitch
    L, sec = 8.0, 8.0 + LOOP_FADE
    n = _n(sec)
    s = _swell(rng, sec, L, (1, 2, 3)) + 0.35 * np.clip(_flutter(rng, n, 0.8, 5), -2, 2)
    body = _color(rng, sec, [(30, -12), (65, -2), (140, 0), (320, -2), (700, -9), (1500, -17), (3500, -28), (8000, -42), (16000, -60)])
    buffet = _color(rng, sec, [(25, -8), (45, 0), (90, 0), (170, -8), (400, -30)]) * np.clip(0.8 + 0.55 * _flutter(rng, n, 4, 11), 0.05, 2.4)
    rush = _color(rng, sec, [(300, -18), (800, -3), (1800, 0), (4000, -7), (9000, -20)]) * np.clip(1 + 0.28 * _flutter(rng, n, 5, 24), 0.2, 2.5)
    return _loop(body * db(1.2 * s) + 0.5 * buffet + 0.09 * rush * db(2.2 * s))

# ── wings, herds, bodies and the orb ──

def _birds(rng, sec, birds, away):
    """small birds leaving the grass: every bird a run of soft wing beats, 14 to 21 a second, further off with each beat"""
    x = np.zeros(_n(sec))
    for b in range(birds):
        t = 0.004 + 0.02 * b + rng.uniform(0, 0.012 * b + 0.001)
        beat, level, tone = 1 / rng.uniform(14, 21), rng.normal(-1, 1.5), rng.uniform(520, 1050)
        for k in range(int(rng.integers(7, 15))):
            far = max(0.0, t - 0.05 * b) / sec
            n = _n(beat * 0.7)
            puff = _filt(rng.standard_normal(n + 480), tone * 0.5, tone * (2.4 - 1.1 * far), 2)[480:]
            puff *= _env(n, [(0, 0), (0.007, 1), (0.015, 0.4), (n / SR, 0)])
            _add(x, _unit(puff), t, level - away * far ** 1.3 + rng.normal(0, 1.2) - (2.5 if k % 2 else 0))
            t += beat * rng.uniform(0.92, 1.1)
            if t > sec - 0.05:
                break
    return x


def _wings_burst(birds, away, cloth, rate):
    def fn(rng):
        n = _n(1.0)
        x = 0.8 * _unit(_birds(rng, 1.0, birds, away))
        for i, t in enumerate((0.0, 0.07, 0.15, 0.24)):  # the first beats have some body: cloth, short and dark
            c = _peak(_filt(rec(cloth, rate + 0.13 * i), 250, 3200, 1)[:_n(0.11)])
            _add(x, c * _env(len(c), [(0, 0), (0.012, 1), (len(c) / SR, 0)]), t, -2 - 3 * i)
        _add(x, _peak(rec(KX + 'footstep_grass_002.ogg', 1.05, 'highpass=f=700,lowpass=f=5000')), 0.0, 0)
        _add(x, _peak(rec(KX + 'footstep_grass_004.ogg', 1.2, 'highpass=f=900,lowpass=f=5000')), 0.09, -6)
        return _st(_soft(x * _env(n, [(0, 1), (0.45, 1), (1.0, 0)]), 0.4))
    return fn


for _i, _a in enumerate(((6, 15, AP + 'inventory/cloth.wav', 1.25), (5, 17, KR + 'cloth2.ogg', 1.4)), start=1):
    RECIPES[f'wings_burst_{_i}'] = _wings_burst(*_a)


def _wing_flap(low, open_, rate, late):
    def fn(rng):
        n = _n(0.5)
        t = np.arange(n) / SR
        # one stroke: the air opens and closes again, a push you feel under it, feathers on the way back
        air = _tv(rng.standard_normal(n + 2048), lambda f, u: _bell(f, 130 + open_ * np.exp(-((u - 0.10) / 0.06) ** 2), 1.05), 512)[:n]
        x = _unit(air) * _env(n, [(0, 0), (0.085, 1), (0.16, 0.62), (0.4, 0.05), (0.5, 0)])
        x += 1.5 * np.sin(2 * np.pi * (low * t - 22 * t ** 2)) * _env(n, [(0, 0), (0.07, 1), (0.15, 0.5), (0.32, 0)])
        c = _filt(rec(AP + 'inventory/cloth-heavy.wav', rate), None, 900, 1)
        _add(x, _peak(c) * _env(len(c), [(0, 0), (0.05, 1), (len(c) / SR, 0)]), 0.0, 2)
        _add(x, 0.13 * _color(rng, 0.22, [(900, -20), (2200, 0), (6000, -4), (14000, -24)]) * _env(_n(0.22), [(0, 0), (0.06, 1), (0.22, 0)]), late, 0)
        return _st(_soft(x, 0.35, 1.3))
    return fn


for _i, _a in enumerate(((78, 420, 0.72, 0.14), (70, 350, 0.64, 0.17), (86, 520, 0.8, 0.12)), start=1):
    RECIPES[f'wing_flap_{_i}'] = _wing_flap(*_a)


def _thud(rng, f, tau, soil=0.35):
    """a foot on soft ground: a short low push, a little earth on top"""
    n = _n(tau * 6 + 0.02)
    t = np.arange(n) / SR
    y = np.sin(2 * np.pi * (f * t + 0.012 * f * (1 - np.exp(-t / 0.02)))) * _hit(n, 0.004, tau)
    return y + soil * _filt(rng.standard_normal(n), 180, 1100, 1) * _hit(n, 0.003, 0.014) * 1.6


def _herd_run(big, small):
    def fn(rng):
        sec = 2.6
        n = _n(sec)
        feet = [rec(KR + f'footstep0{i}.ogg', r, 'lowpass=f=900') for i, r in ((0, 0.8), (3, 0.75), (5, 0.85), (7, 0.7))]
        grass = [rec(KX + f'footstep_grass_00{i}.ogg', 1.1, 'highpass=f=700') for i in (0, 1, 2, 3, 4)]
        x = np.zeros(n)
        for a in range(big + small):
            large = a < big
            stride = rng.uniform(0.36, 0.46) if large else rng.uniform(0.2, 0.29)
            t, f = rng.uniform(0, 0.12) if a else 0.0, rng.uniform(62, 95) if large else rng.uniform(120, 190)
            level, off = (0, 0) if large else (-7, 0)
            level += rng.normal(0, 1.5)
            while t < sec - 0.12:
                for k, d in enumerate((0, 0.21, 0.36)):  # a gallop: three feet and a breath
                    at = t + d * stride * 1.6 + rng.normal(0, 0.008)
                    g = level + (0, -3, -1)[k] + rng.normal(0, 1.5)
                    _add(x, _thud(rng, f * rng.uniform(0.92, 1.08), 0.045 if large else 0.022, 0.6), at, g)
                    if rng.uniform() < 0.55:
                        _add(x, feet[rng.integers(4)][:_n(0.2)], at, g - 4)
                    if rng.uniform() < 0.4:
                        _add(x, grass[rng.integers(5)][:_n(0.25)], at + 0.01, g - 5)
                t += stride * rng.uniform(0.95, 1.06)
        x += 0.10 * _color(rng, sec, [(200, -12), (900, 0), (2600, -2), (8000, -16)]) * np.clip(1 + 0.5 * _flutter(rng, n, 5, 14), 0.1, 3)
        # up in a third of a second, then away: quieter, and only the low end carries
        x = _tv(x, lambda f, u: -np.clip((u - 0.8) / 1.8, 0, 1) * 7 * np.maximum(0, np.log2(np.maximum(f, 60) / 160)) * 0.55)
        return _st(_soft(x * _env(n, [(0, 0.25), (0.34, 1), (0.85, 0.9), (1.7, 0.33), (2.6, 0)]), 0.35))
    return fn


for _i, _a in enumerate(((4, 3), (3, 5)), start=1):
    RECIPES[f'herd_run_{_i}'] = _herd_run(*_a)


def _rip(rng, sec, pulls):
    """grass torn off: fibres giving way one after another, faster and faster"""
    x = np.zeros(_n(sec))
    for t in sec * 0.92 * np.sort(rng.uniform(0, 1, pulls)) ** 0.7:
        _add(x, _tap(rng, float(np.exp(rng.uniform(np.log(1300), np.log(5200)))), rng.uniform(0.0015, 0.005), 0.7), t, rng.normal(-3, 3) + 4 * t / sec)
    return x


def _herd_stir(steps, rip, cloth):
    def fn(rng):
        x = np.zeros(_n(0.9))
        for t, f, g in steps:
            t += 0.006  # a breath before the first hoof: the codec smears a contact on sample one into a click
            _add(x, _thud(rng, f, 0.03, 0.5), t, g)
            _add(x, rec(KR + f'footstep0{int(rng.integers(3, 8))}.ogg', 0.85, 'lowpass=f=1100')[:_n(0.22)], t, g - 3)
            _add(x, rec(KX + f'footstep_grass_00{int(rng.integers(5))}.ogg', 0.95, 'highpass=f=600')[:_n(0.4)], t + 0.015, g - 1)
        _add(x, _rip(rng, rip[1], 46), rip[0], rip[2])
        c = _filt(rec(KR + cloth, 0.8), 300, 3500, 1)
        _add(x, _peak(c) * _env(len(c), [(0, 0), (0.08, 1), (len(c) / SR, 0)]), 0.1, -8)
        return _st(_soft(x * _env(len(x), [(0, 1), (0.72, 1), (0.9, 0)]), 0.3, 1.5))
    return fn


for _i, _a in enumerate((
    (((0.0, 105, 0), (0.52, 92, -4)), (0.2, 0.2, -6), 'cloth4.ogg'),
    (((0.0, 128, -2), (0.16, 118, -5), (0.6, 124, -6)), (0.33, 0.24, -5), 'cloth2.ogg'),
    (((0.0, 90, 0), (0.44, 98, -3)), (0.62, 0.17, -7), 'cloth4.ogg'),
), start=1):
    RECIPES[f'herd_stir_{_i}'] = _herd_stir(*_a)


def _fall(n, f0, f1, tau_f, attack, tau):
    """a low body whose pitch falls from f0 to f1, with some second harmonic so that small speakers have it too"""
    t = np.arange(n) / SR
    ph = 2 * np.pi * (f1 * t + (f0 - f1) * tau_f * (1 - np.exp(-t / tau_f)))
    y = np.sin(ph) + 0.2 * np.sin(2 * ph + 0.4) + 0.06 * np.sin(3 * ph)
    return np.tanh(1.3 * y) * _hit(n, attack, tau)


def _hit_body(f0, f1, tau, slap, wet, soft):
    def fn(rng):
        n = _n(0.35)
        x = _fall(n, f0, f1, 0.045, 0.004, tau)
        s = _filt(rng.standard_normal(n), slap * 0.5, slap * 1.8, 1) * _hit(n, 0.0025, 0.016)
        x += wet * _peak(s)
        _add(x, _filt(rec(KX + f'impactSoft_medium_00{soft}.ogg', 0.85), None, 300, 1), 0.0, -10)
        _add(x, _filt(rec(KX + 'footstep_carpet_00%d.ogg' % soft, 0.8), 150, 1500, 1), 0.0, -13)
        return _st(_soft(x * _env(n, [(0, 1), (0.2, 1), (0.35, 0)]), 0.45))
    return fn


for _i, _a in enumerate(((95, 45, 0.085, 700, 0.30, 0), (88, 42, 0.10, 560, 0.24, 1), (102, 49, 0.075, 850, 0.32, 2), (91, 46, 0.09, 620, 0.36, 3)), start=1):
    RECIPES[f'hit_body_{_i}'] = _hit_body(*_a)


def _body_fall(gap, f, leather):
    def fn(rng):
        n = _n(0.8)
        x = np.zeros(n)
        for t, g, k in ((0.0, 0, 1.0), (gap, -4, 0.86)):
            m = _n(0.42)
            _add(x, _fall(m, f * 1.5 * k, f * 0.72 * k, 0.05, 0.006, 0.095), t, g)
            _add(x, _filt(rec(KR + leather, 0.62 * k), 60, 1400, 1), t, g - 5)
            _add(x, _filt(rec(KR + 'footstep08.ogg', 0.6 * k), None, 900, 1), t, g - 8)
            dust = _color(rng, 0.4, [(200, -8), (600, 0), (1800, -5), (5000, -18)]) * _hit(_n(0.4), 0.01, 0.07)
            _add(x, 0.05 * dust, t + 0.01, g)
        return _st(_soft(x * _env(n, [(0, 1), (0.5, 1), (0.8, 0)]), 0.5))
    return fn


for _i, _a in enumerate(((0.21, 62, 'dropLeather.ogg'), (0.17, 56, 'dropLeather.ogg')), start=1):
    RECIPES[f'body_fall_{_i}'] = _body_fall(*_a)


@recipe
def orb_pull_1(rng):
    # drawn into the orb: air sucked in, narrower and higher to 0.90 s, glints rising with it, then the lid at 0.95 s
    n = _n(1.1)
    t = np.arange(n) / SR
    rise = _env(n, [(0, 0.10), (0.3, 0.24), (0.72, 0.8), (0.885, 1), (0.925, 0), (1.1, 0)])
    air = _tv(rng.standard_normal(n + 2048), lambda f, u: _bell(f, 260 * (13 ** np.clip(u / 0.9, 0, 1)), 0.75 - 0.25 * np.clip(u / 0.9, 0, 1)), 512)[:n]
    x = _unit(air) * rise
    low = _color(rng, 1.1, [(40, -8), (90, 0), (240, -3), (700, -20)])
    x += 0.5 * low * rise
    for k in range(7):  # the shimmer: thin voices that climb an octave, each with its own tremble
        f = 1050 * 2 ** (k * 0.23) * rng.uniform(0.985, 1.015)
        ph = 2 * np.pi * np.cumsum(f * 2 ** (0.95 * (t / 0.9) ** 1.4)) / SR
        x += 0.2 * np.sin(ph + rng.uniform(0, 6)) * rise * (0.65 + 0.35 * np.sin(2 * np.pi * rng.uniform(7, 13) * t + k)) * _env(n, [(0, 0.2), (0.5, 0.8), (1.1, 1)])
    clack = _modes(0.12, [(410, 0.016, 1), (930, 0.010, 0.7), (1730, 0.006, 0.4), (3100, 0.003, 0.2)]) + 0.5 * _fall(_n(0.12), 170, 90, 0.01, 0.002, 0.02)
    _add(x, _peak(clack), 0.945, 7)
    _add(x, _peak(_filt(rec(R3 + 'lock_02.ogg', 0.9), 200, 4000, 1)[:_n(0.1)]), 0.948, -3)
    return _st(_soft(x, 0.5))


def _orb_land(f, second, grass):
    def fn(rng):
        x = np.zeros(_n(0.55))
        for t, g, k in ((0.0, 0, 1.0), (second, -10, 1.05)):
            ball = _modes(0.12, [(f * k, 0.014, 1), (f * 2.36 * k, 0.007, 0.45), (f * 4.1 * k, 0.0035, 0.18)], 0.0012)
            _add(x, _peak(ball), t, g - 2)
            _add(x, _fall(_n(0.2), 150 * k, 85 * k, 0.018, 0.003, 0.032), t, g)
            _add(x, _filt(rec(KX + f'impactWood_light_00{grass}.ogg', 0.9 * k), None, 1500, 1), t, g - 6)
            _add(x, rec(KX + f'footstep_grass_00{grass}.ogg', 1.2, 'highpass=f=900')[:_n(0.16)] * _hit(_n(0.16), 0.002, 0.04), t + 0.002, g - 9)
        return _st(_soft(x * _env(len(x), [(0, 1), (0.4, 1), (0.55, 0)]), 0.3, 1.6))
    return fn


for _i, _a in enumerate(((540, 0.20, 1), (480, 0.235, 2)), start=1):
    RECIPES[f'orb_land_{_i}'] = _orb_land(*_a)

# ── a hand on the fur, a meal, and the voices of small wild things ──

def _pet_stroke(sec, tone, press):
    def fn(rng):
        n = _n(0.7)
        # one slow brush: brighter where the hand moves fastest, single hairs in it, the palm's low rub under it
        move = _env(n, [(0, 0.05), (0.15, 0.7), (press, 1), (sec, 0), (0.7, 0)])
        fur = _tv(rng.standard_normal(n + 2048), lambda f, u: _bell(f, tone * (0.8 + 0.45 * np.exp(-((u - press) / 0.16) ** 2)), 0.9), 512)[:n]
        x = _unit(fur) * np.clip(1 + 0.45 * _flutter(rng, n, 30, 130), 0.1, 3) * move
        x += 0.5 * _unit(_filt(rng.standard_normal(n), 170, 620, 1)) * np.clip(1 + 0.4 * _flutter(rng, n, 6, 20), 0.1, 3) * move ** 1.3
        c = _filt(rec(KR + 'cloth4.ogg', 0.75), 250, 4000, 1)
        _add(x, _unit(c) * _env(len(c), [(0, 0), (0.12, 1), (len(c) / SR, 0)]), 0.05, -9)
        return _st(_soft(_filt(x, 130), 0.6))
    return fn


for _i, _a in enumerate(((0.62, 2300, 0.27), (0.68, 1950, 0.34), (0.56, 2700, 0.22)), start=1):
    RECIPES[f'pet_stroke_{_i}'] = _pet_stroke(*_a)


@recipe
def purr_1(rng):
    # the throat opens and shuts 24 times a second and every pulse rings a small warm chest; one swell, then it lets go
    n = _n(2.6)
    t = np.arange(n) / SR
    rate = 24 + 1.1 * np.sin(2 * np.pi * 0.42 * t - 0.6) - 1.6 * np.clip((t - 1.7) / 0.9, 0, 1)
    turns = np.cumsum(rate) / SR
    x = np.zeros(n)
    for k in range(int(turns[-1])):
        at = np.searchsorted(turns, k) / SR + rng.normal(0, 0.0012)
        g = rng.normal(0, 0.9)
        _add(x, _modes(0.05, [(92, 0.014, 1.0), (178, 0.010, 0.8), (318, 0.007, 0.55), (560, 0.0045, 0.32), (980, 0.0025, 0.14)], 0.002), at, g)
        _add(x, _unit(_tap(rng, 420, 0.006, 0.9)), at + 0.002, g - 17)
        _add(x, _modes(0.03, [(140, 0.008, 1.0), (260, 0.005, 0.5)], 0.002), at + 0.019, g - 9)  # and shuts, softer
    roll = 0.5 + 0.5 * np.cos(2 * np.pi * turns)
    hum = sum(np.sin(2 * np.pi * 3 * k * turns + k) / k ** 1.2 for k in range(1, 6)) * (0.3 + 0.7 * roll)
    breath = _color(rng, 2.6, [(120, -10), (300, 0), (900, -6), (2500, -18), (8000, -36)]) * (0.45 + 0.55 * roll)
    x = _filt(1.5 * np.tanh(_unit(x) / 1.5) + 0.5 * _unit(hum), None, 1500) + 0.16 * breath
    return _st(_soft(x * _env(n, [(0, 0.05), (0.55, 0.72), (1.2, 1), (1.75, 0.8), (2.6, 0)]), 0.5))


def _chew(bites, tone, eat):
    def fn(rng):
        x = np.zeros(_n(0.8))
        for t, sec, g in bites:
            _add(x, _rip(rng, sec, int(330 * sec)) * _env(_n(sec), [(0, 0.5), (sec * 0.35, 1), (sec, 0.2)]), t, g)
            for c in _poisson(rng, sec * 0.7, 45):
                _add(x, _tap(rng, float(rng.uniform(0.7, 1.5) * tone), rng.uniform(0.002, 0.005), 0.5), t + c, g - 3 + rng.normal(0, 2))
            _add(x, _thud(rng, 165, 0.013, 0.2), t + 0.012, g - 9)
        _add(x, _filt(rec(eat), 250, 4500, 1) * 0.9, 0.0, -7)
        return _st(_soft(_filt(x, None, 6500, 1) * _env(len(x), [(0, 1), (0.6, 1), (0.8, 0)]), 0.3))
    return fn


for _i, _a in enumerate((
    (((0.0, 0.10, 0), (0.23, 0.09, -2), (0.46, 0.12, -4)), 1300, R1 + 'eat_01.ogg'),
    (((0.0, 0.08, 0), (0.18, 0.08, -3), (0.36, 0.09, -2), (0.55, 0.10, -6)), 1650, R1 + 'eat_04.ogg'),
), start=1):
    RECIPES[f'chew_{_i}'] = _chew(*_a)


def _glide(n, points):
    """a pitch from [(sec, Hz), ...], eased, in octaves"""
    ts, fs = zip(*points)
    return 2 ** _env(n, [(t, np.log2(f)) for t, f in zip(ts, fs)])


def _whistle(rng, dst, t, pitch, loud, g=0.0, h2=0.07, air=0.10, shake=0.004):
    """one whistled note: pitch and loudness both curved, a second harmonic, some breath that follows the pitch"""
    n = _n(pitch[-1][0])
    f = _glide(n, pitch) * (1 + shake * np.clip(_flutter(rng, n, 18, 70), -2, 2))
    ph = 2 * np.pi * np.cumsum(f) / SR + rng.uniform(0, 6.28)
    y = np.sin(ph) + h2 * np.sin(2 * ph + 1) + 0.25 * h2 * np.sin(3 * ph)
    b = _filt(rng.standard_normal(n + 960), None, 260)[960:]
    y = y * (1 + 0.10 * np.clip(_flutter(rng, n, 25, 110), -2, 2)) + air * 3 * b / (np.std(b) + 1e-9) * np.sin(ph + 0.7)
    _add(dst, y * _env(n, loud), t, g)


def _outside(rng, x, t60=0.4, wet=-15, hi=4500, slap=0.09):
    """the open air around a call: one far wall of trees and a thin tail"""
    y = x + _filt(np.concatenate([np.zeros(_n(slap)), x])[:len(x)], None, hi * 0.6, 1) * db(wet - 3)
    return _room(rng, y, t60, wet, 400, hi, 0.03)


def _owl(calls, f0):
    def fn(rng):
        n = _n(1.6)
        x = np.zeros(n)
        for t, sec, k, g in calls:
            f = f0 * k
            _whistle(rng, x, t, [(0, f * 0.93), (0.07, f), (sec * 0.6, f * 0.985), (sec, f * 0.93)], [(0, 0), (0.075, 1), (sec * 0.55, 0.85), (sec, 0)], g, 0.05, 0.05, 0.0025)
            m = _n(sec)
            _add(x, _unit(_filt(rng.standard_normal(m), f * 0.8, f * 2.2, 1)) * _env(m, [(0, 0), (0.05, 1), (sec, 0)]), t, g - 27)
        x = _filt(x, 180, 1500, 1)
        for d, g in ((0.19, -15), (0.36, -20)):
            x += np.concatenate([np.zeros(_n(d)), _filt(x, None, 700, 1)])[:n] * db(g)
        return _st(_soft(_room(rng, x, 0.9, -15, 200, 1200, 0.05) * _env(n, [(0, 1), (1.3, 1), (1.6, 0)]), 0.7))
    return fn


for _i, _a in enumerate(((((0.0, 0.34, 1.0, -2), (0.62, 0.55, 0.985, 0)), 392), (((0.0, 0.22, 1.02, -4), (0.36, 0.62, 1.0, 0)), 338)), start=1):
    RECIPES[f'owl_{_i}'] = _owl(*_a)


def _bird(sec, song):
    def fn(rng):
        x = np.zeros(_n(sec))
        song(rng, x)
        x = _filt(x, 1500, None, 4)
        return _st(_soft(_outside(rng, x) * _env(len(x), [(0, 1), (sec * 0.88, 1), (sec, 0)]), 0.6))
    return fn


def _chip(rng, x, t, sec, f0, f1, g=0.0, up=None):
    pts = [(0, f0), (sec, f1)] if up is None else [(0, f0), (sec * 0.35, up), (sec, f1)]
    _whistle(rng, x, t, pts, [(0, 0), (min(0.012, sec * 0.3), 1), (sec * 0.55, 0.7), (sec, 0)], g)


def _bird_falling(rng, x):  # a finch: three steps down, each quicker, and a flourish
    t = 0.0
    for f, sec, times, gap in ((4500, 0.075, 3, 0.115), (3700, 0.06, 4, 0.085), (3000, 0.05, 3, 0.07)):
        for k in range(times):
            _chip(rng, x, t, sec, f * 1.13, f * 0.86, -3 + 2 * t + rng.normal(0, 0.7))
            t += gap * rng.uniform(0.95, 1.05)
    _whistle(rng, x, t + 0.02, [(0, 2700), (0.06, 4900), (0.12, 3500), (0.19, 3900)], [(0, 0), (0.05, 1), (0.13, 0.7), (0.19, 0)], 0)


def _bird_two_tones(rng, x):  # a tit: high, low, high, low, like a small pump
    for k in range(3):
        t = k * 0.265 + rng.normal(0, 0.004) * (k > 0)
        _whistle(rng, x, t, [(0, 5650), (0.03, 5250), (0.085, 4850)], [(0, 0), (0.014, 1), (0.05, 0.7), (0.085, 0)], -2)
        _whistle(rng, x, t + 0.115, [(0, 4300), (0.045, 3650), (0.12, 3900)], [(0, 0), (0.018, 1), (0.07, 0.75), (0.12, 0)], 0)


def _bird_trill(rng, x):  # a wren: a rattle that swells, and a kick upwards
    for k in range(11):
        _chip(rng, x, k * 0.053, 0.046, 5700 - 50 * k, 4050 - 30 * k, -8 + 0.75 * k + rng.normal(0, 0.6))
    _whistle(rng, x, 0.62, [(0, 3100), (0.08, 4700), (0.13, 4500)], [(0, 0), (0.05, 1), (0.13, 0)], 0)


def _bird_flute(rng, x):  # a blackbird: three round slow notes and a thin afterthought
    _whistle(rng, x, 0.0, [(0, 2250), (0.06, 2480), (0.19, 2400)], [(0, 0), (0.035, 1), (0.13, 0.8), (0.19, 0)], -1, 0.10, 0.07)
    _whistle(rng, x, 0.22, [(0, 2850), (0.08, 2760), (0.21, 2130)], [(0, 0), (0.03, 1), (0.14, 0.85), (0.21, 0)], 0, 0.10, 0.07)
    _whistle(rng, x, 0.48, [(0, 2150), (0.09, 2950), (0.2, 2520), (0.32, 2620)], [(0, 0), (0.05, 0.9), (0.18, 1), (0.32, 0)], 0, 0.10, 0.07, 0.007)
    for k in range(4):
        _chip(rng, x, 0.86 + 0.05 * k, 0.04, 5300 - 500 * (k % 2), 4500 + 300 * (k % 2), -13)


def _bird_tsip(rng, x):  # two needle calls in passing
    _chip(rng, x, 0.0, 0.055, 5500, 4200, 0, 5700)
    _chip(rng, x, 0.17, 0.05, 5150, 4050, -4, 5350)


def _bird_rising(rng, x):  # a warbler asks: hoo-eet, and once more, higher
    _whistle(rng, x, 0.0, [(0, 2300), (0.09, 2450), (0.24, 4100)], [(0, 0), (0.06, 0.6), (0.18, 1), (0.24, 0)], -2, 0.08, 0.08)
    _whistle(rng, x, 0.34, [(0, 2550), (0.08, 2750), (0.25, 4800)], [(0, 0), (0.05, 0.6), (0.19, 1), (0.25, 0)], 0, 0.08, 0.08)


for _i, _a in enumerate(((1.15, _bird_falling), (0.9, _bird_two_tones), (0.85, _bird_trill), (1.2, _bird_flute), (0.4, _bird_tsip), (0.7, _bird_rising)), start=1):
    RECIPES[f'bird_call_{_i}'] = _bird(*_a)


def _frog(croaks, f):
    def fn(rng):
        x = np.zeros(_n(0.5))
        for t, sec, r0, r1, k, g in croaks:
            u, i, count = 0.0, 0, (r0 + r1) / 2 * sec
            while u < sec:  # the pouch claps faster as the croak goes on
                shape = np.sin(np.pi * min(1, (i + 0.8) / (count + 0.8))) ** 0.6
                _add(x, shape * _modes(0.03, [(f * k * (1 + 0.1 * u / sec), 0.0046, 1), (f * 2.07 * k, 0.0026, 0.45), (f * 0.34, 0.007, 0.35)], 0.0008), t + u, g + rng.normal(0, 0.8))
                _add(x, shape * _unit(_tap(rng, f * k * 1.4, 0.002, 0.6)), t + u, g - 20)
                u += 1 / (r0 + (r1 - r0) * u / sec) * rng.uniform(0.96, 1.04)
                i += 1
        return _st(_soft(_outside(rng, _filt(x, 250, 5000), 0.3, -16, 3500, 0.06) * _env(len(x), [(0, 1), (0.4, 1), (0.5, 0)]), 0.45))
    return fn


for _i, _a in enumerate(((((0.0, 0.3, 40, 62, 1.0, 0),), 1250), (((0.0, 0.12, 52, 60, 0.82, -3), (0.17, 0.17, 48, 74, 1.12, 0)), 1150), (((0.0, 0.2, 58, 84, 1.0, 0),), 1680)), start=1):
    RECIPES[f'frog_{_i}'] = _frog(*_a)


def _voice(rng, sec, pitch, loud, formants, rough=(70, 0.3), noise=0.15, top=9000, jitter=0.008):
    """a throat: harmonics under formants [(Hz, octaves, gain), ...], a rough beat on it, noise through the same mouth"""
    n = _n(sec)
    f = _glide(n, pitch) * (1 + jitter * np.clip(_flutter(rng, n, 12, 60), -2, 2))
    ph = 2 * np.pi * np.cumsum(f) / SR
    def mouth(hz):
        return sum(g * np.exp(-0.5 * (np.log2(np.maximum(hz, 1) / c) / w) ** 2) for c, w, g in formants) + 0.02
    y = sum(mouth(k * f) * np.sin(k * ph + 0.7 * k * k) for k in range(1, int(top / f.min()) + 1))
    F = np.fft.rfftfreq(n, 1 / SR)
    hiss = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) * mouth(F), n)
    beat = 2 * np.pi * np.cumsum(rough[0] * (1 + 0.12 * np.clip(_flutter(rng, n, 5, 25), -2, 2))) / SR
    grain = 1 - rough[1] + rough[1] * (0.5 + 0.5 * np.cos(beat)) ** 1.5 * 1.6
    return (_unit(y) + noise * _unit(hiss)) * grain * _env(n, loud)


def _gull(calls, hi):
    def fn(rng):
        n = _n(1.2)
        x = np.zeros(n)
        for t, sec, f, g in calls:
            v = _voice(rng, sec, [(0, f * 0.72), (sec * 0.22, f * 1.12), (sec * 0.5, f), (sec, f * 0.7)], [(0, 0), (sec * 0.18, 1), (sec * 0.6, 0.7), (sec, 0)],
                       ((1500, 0.35, 1.0), (2700, 0.3, 0.7), (900, 0.4, 0.5)), (58, 0.18), 0.10)
            _add(x, v, t, g)
        # far off over the water: no top, no bottom, some air
        x = _filt(x, 600, hi, 2)
        return _st(_soft(_outside(rng, x, 0.8, -10, 2800, 0.14) * _env(n, [(0, 1), (0.95, 1), (1.2, 0)]), 0.6))
    return fn


for _i, _a in enumerate((
    (((0.0, 0.30, 980, -1), (0.36, 0.26, 1040, 0), (0.67, 0.24, 1000, -3)), 3000),
    (((0.0, 0.52, 1120, 0), (0.62, 0.22, 930, -5)), 2700),
), start=1):
    RECIPES[f'gull_{_i}'] = _gull(*_a)


def _raven(calls):
    def fn(rng):
        n = _n(0.7)
        x = np.zeros(n)
        for t, sec, f, g in calls:
            _add(x, _voice(rng, sec, [(0, f * 0.88), (sec * 0.3, f * 1.06), (sec, f * 0.8)], [(0, 0), (sec * 0.14, 1), (sec * 0.65, 0.8), (sec, 0)],
                           ((1150, 0.3, 1.0), (1900, 0.25, 0.55), (560, 0.4, 0.45), (3100, 0.25, 0.2)), (82, 0.55), 0.38, 6500, 0.02), t, g)
        return _st(_soft(_outside(rng, _filt(x, 280, 4500, 1), 0.45, -14, 3000, 0.11) * _env(n, [(0, 1), (0.55, 1), (0.7, 0)]), 0.5))
    return fn


for _i, _a in enumerate((((0.0, 0.25, 262, 0), (0.33, 0.24, 250, -2)), ((0.0, 0.46, 205, 0),)), start=1):
    RECIPES[f'raven_{_i}'] = _raven(_a)

# ── the halls: twelve sets that move, each sound laid against its picture (t = 0 is the frame that starts it) ──

STONE = [R3 + 'stones_01.ogg', R3 + 'stones_02.ogg', R3 + 'stones_03.ogg', R5 + 'sfx100v2_stones_01.ogg', R5 + 'sfx100v2_stones_03.ogg']


def _bells(sec, centre, width, rng):
    """noise in a band whose centre moves: centre(u) in Hz, width in octaves"""
    n = _n(sec)
    return _unit(_tv(rng.standard_normal(n + 2048), lambda f, u: _bell(f, centre(u), width), 512)[:n])


def _path(*points):
    """a curve over time in octaves, for `_bells`"""
    ts, fs = zip(*points)
    return lambda u: 2 ** np.interp(u, ts, np.log2(fs))


@recipe
def hall_tide_in_1(rng):
    sec = 2.2
    n = _n(sec)
    x = _bells(sec, _path((0, 260), (0.45, 480), (0.8, 1300), (1.2, 2100), (2.2, 2900)), 1.3, rng) * _env(n, [(0, 0.09), (0.42, 0.38), (0.8, 1), (1.2, 0.5), (1.7, 0.2), (2.2, 0)])
    x += 0.6 * _color(rng, sec, [(35, -6), (80, 0), (200, -3), (600, -20)]) * _env(n, [(0, 0.1), (0.5, 0.5), (0.8, 1), (1.3, 0.35), (2.2, 0)])
    for f, t, g, r in ((R6 + 'splash_07.ogg', 0.70, 2, 0.8), (R6 + 'splash_01.ogg', 0.62, -3, 0.85), (R6 + 'splash_05.ogg', 0.86, -3, 0.9)):
        _add(x, _filt(rec(f, r), 200, 7000, 1), t, g)
    for t in _poisson(rng, 1.2, 55):  # what stays behind runs between the stones
        _add(x, _bubble(float(np.exp(rng.uniform(np.log(450), np.log(2600)))), rng.uniform(0.02, 0.2)), 0.9 + t, -15 - 8 * t + rng.normal(0, 3))
    return _st(_soft(_room(rng, x, 1.0, -13), 0.5) * _env(n, [(0, 1), (1.8, 1), (2.2, 0)]))


@recipe
def hall_tide_out_1(rng):
    sec = 1.8
    n = _n(sec)
    x = _bells(sec, _path((0, 2300), (0.5, 1200), (1.2, 560), (1.8, 380)), 1.2, rng) * _env(n, [(0, 0.45), (0.13, 1), (0.5, 0.7), (1.1, 0.26), (1.8, 0)])
    w = _texture(rng, [rec(R5 + 'sfx100v2_loop_water_01.ogg'), rec(R6 + 'loop_water_01.ogg', 0.9, 'highpass=f=500')], sec, 0.4, 0.8)
    x += 0.6 * w * _env(n, [(0, 0.4), (0.15, 1), (0.8, 0.6), (1.8, 0)])
    for t in _poisson(rng, 1.45, 42):  # the last of it gurgles away, lower and lower
        _add(x, _bubble(float(rng.uniform(260, 1100) * (1.25 - 0.5 * t)), rng.uniform(0.1, 0.35)), t, -9 + rng.normal(0, 3) - 3 * t)
    for k, t in enumerate((0.98, 1.13, 1.30, 1.45)):
        _add(x, _bubble(230 - 14 * k, 0.4), t, -5 - 2 * k)
    return _st(_soft(_room(rng, x, 0.9, -14), 0.5) * _env(n, [(0, 1), (1.45, 1), (1.8, 0)]))


def _creak(rng, sec, rate, wood, loose=0.18):
    """wood under strain: it sticks and slips `rate(u)` times a second and every slip rings the same few modes"""
    x, u = np.zeros(_n(sec)), 0.0
    while u < sec - 0.02:
        _add(x, _modes(0.09, [(f * rng.uniform(0.99, 1.01), tau, a) for f, tau, a in wood], 0.0008), u, rng.normal(0, 2.5))
        u += max(0.004, (1 + rng.normal(0, loose)) / rate(u))
    return x


@recipe
def hall_roots_1(rng):
    sec = 1.5
    n = _n(sec)
    curve = lambda *p: (lambda u: float(np.interp(u, *zip(*p))))
    big = _creak(rng, sec, curve((0, 38), (0.3, 96), (0.75, 58), (1.5, 26)), [(172, 0.022, 1), (390, 0.014, 0.8), (815, 0.008, 0.5), (1540, 0.004, 0.25)])
    thin = _creak(rng, sec, curve((0, 70), (0.35, 170), (0.9, 90), (1.5, 60)), [(480, 0.010, 1), (1130, 0.006, 0.7), (2350, 0.003, 0.4)])
    x = _unit(big) * _env(n, [(0, 0.25), (0.3, 1), (0.7, 0.55), (1.5, 0)]) + 0.35 * _unit(thin) * _env(n, [(0, 0), (0.12, 0.6), (0.38, 1), (0.8, 0.2), (1.2, 0)])
    x += 0.7 * _color(rng, sec, [(40, -6), (75, 0), (160, -4), (400, -20)]) * _env(n, [(0, 0.2), (0.32, 1), (0.8, 0.4), (1.5, 0)])
    for f, t, g, r in ((KR + 'creak1.ogg', 0.02, -4, 0.5), (KR + 'creak2.ogg', 0.45, -9, 0.45), (R7 + 'wood_cracking_02.ogg', 0.27, -5, 0.8), (R7 + 'wood_cracking_03.ogg', 0.62, -10, 0.8)):
        _add(x, _filt(rec(f, r), 120, 3600, 1), t, g)
    # leaves come out: a rustle in small handfuls
    leaf = _color(rng, sec, [(700, -24), (1800, -6), (3600, 0), (7000, -5), (11000, -16)]) * np.clip(0.5 + 0.9 * _flutter(rng, n, 9, 45), 0, 3)
    x += 0.22 * leaf * _env(n, [(0, 0), (0.18, 0.2), (0.42, 1), (0.8, 0.7), (1.35, 0)])
    return _st(_soft(_room(rng, x, 0.7, -17), 0.35) * _env(n, [(0, 1), (1.1, 1), (1.5, 0)]))


@recipe
def hall_forge_1(rng):
    sec = 1.6
    n = _n(sec)
    x = 0.4 * _bells(sec, _path((0, 420), (0.2, 900), (0.34, 620), (1.6, 500)), 0.8, rng) * _env(n, [(0, 0.05), (0.17, 1), (0.33, 0.1), (0.4, 0), (1.6, 0)])
    burn = np.clip(1 + 0.35 * _flutter(rng, n, 5, 16), 0.2, 2.2) * _env(n, [(0, 0), (0.27, 0.02), (0.43, 1), (0.56, 0.68), (0.9, 0.42), (1.6, 0)])
    x += 1.2 * _color(rng, sec, [(40, -7), (90, 0), (300, -1), (800, -8), (2500, -19), (8000, -34)]) * burn
    x += 0.25 * _color(rng, sec, [(500, -16), (1500, 0), (4000, -4), (10000, -14)]) * burn ** 1.4
    _add(x, _filt(rec(R3 + 'spell_fire_07.ogg', 0.8), None, 3000, 1), 0.18, 1)  # its own peak comes at 0.44
    for t in _poisson(rng, 1.05, 24):
        _add(x, _tap(rng, float(np.exp(rng.uniform(np.log(1000), np.log(4500)))), rng.uniform(0.0008, 0.002), 0.8), 0.4 + t, -3 + rng.normal(0, 4) - 8 * t)
    return _st(_soft(_room(rng, x, 0.6, -18), 0.45) * _env(n, [(0, 1), (1.2, 1), (1.6, 0)]))


@recipe
def hall_quench_1(rng):
    sec = 1.2
    n = _n(sec)
    hiss = _color(rng, sec, [(600, -22), (1500, -6), (3000, 0), (5500, -3), (9000, -14), (16000, -32)])
    x = hiss * np.clip(1 + 0.5 * _flutter(rng, n, 16, 55), 0.1, 3) * _hit(n, 0.016, 0.26)
    _add(x, _peak(_modes(0.4, [(290, 0.045, 1), (655, 0.03, 0.6), (1190, 0.016, 0.35)], 0.002)), 0.0, 4)
    _add(x, _filt(rec(R6 + 'splash_02.ogg', 0.8), 200, 2600, 1), 0.0, 2)
    for t in _poisson(rng, 0.85, 70):  # it boils where the iron is
        _add(x, _bubble(float(np.exp(rng.uniform(np.log(260), np.log(1300)))), rng.uniform(0.02, 0.2)), 0.03 + t, -4 - 14 * t + rng.normal(0, 3))
    return _st(_soft(_room(rng, _filt(x, None, 7000, 1), 0.5, -17), 0.3, 1.8) * _env(n, [(0, 1), (0.85, 1), (1.2, 0)]))


def _sparks(rng, sec, rate, lo, hi):
    """small electric cracks: rate(u) a second, each a tick and a frayed tail"""
    x, u = np.zeros(_n(sec)), 0.0
    while True:
        u += rng.exponential(1 / rate(u))
        if u > sec - 0.03:
            return x
        f, g = float(np.exp(rng.uniform(np.log(lo), np.log(hi)))), rng.normal(-3, 4)
        _add(x, _tap(rng, f, rng.uniform(0.0006, 0.0016), 0.9), u, g)
        for _ in range(int(rng.integers(0, 5))):
            _add(x, _tap(rng, f * rng.uniform(0.8, 1.5), 0.0005, 0.9), u + rng.exponential(0.006), g - 6)


def _hall_charge(f0, f1):
    def fn(rng):
        sec = 0.9
        n = _n(sec)
        rise = _env(n, [(0, 0.12), (0.46, 1), (0.66, 0.6), (0.9, 0)])
        f = _glide(n, [(0, f0), (0.5, f1), (0.9, f1 * 1.02)])
        ph = 2 * np.pi * np.cumsum(f) / SR
        hum = sum(np.sin(k * ph + 0.9 * k * k) * k ** -0.9 * (0.25 + 0.75 * rise) ** (0.35 * k) for k in range(1, 15))
        x = _filt(_unit(hum), 60, 2200, 1) * rise
        fizz = _color(rng, sec, [(900, -20), (2500, -3), (5000, 0), (10000, -8)]) * (0.5 + 0.5 * np.cos(2 * ph)) ** 4
        x += 0.3 * fizz * rise ** 1.6
        s = _sparks(rng, sec, lambda u: 14 + 70 * min(1, u / 0.45) * (u < 0.62), 2200, 7500)
        return _st(_soft(x + 1.0 * _peak(s) * (0.3 + 0.7 * rise), 0.45))
    return fn


for _i, _a in enumerate(((52, 104), (60, 124)), start=1):
    RECIPES[f'hall_charge_{_i}'] = _hall_charge(*_a)


@recipe
def hall_discharge_1(rng):
    sec = 1.4
    n = _n(sec)
    t = np.arange(n) / SR
    arc = _color(rng, sec, [(200, -10), (900, 0), (3000, -1), (7000, -7), (14000, -20)])
    arc *= (0.25 + 0.75 * (0.5 + 0.5 * np.sin(2 * np.pi * 104 * t + 0.8 * _flutter(rng, n, 8, 30))) ** 3) * np.clip(1 + 0.6 * _flutter(rng, n, 12, 45), 0.05, 3)
    x = 0.8 * arc * _hit(n, 0.003, 0.15)
    _add(x, _fall(n, 120, 40, 0.05, 0.004, 0.22), 0.0, 3)
    roll = _filt(rec(R5 + 'sfx100v2_thunder_01.ogg', 1.0, '', (0, 1.6)), 60, 3200, 1)[:n]
    _add(x, roll * _hit(len(roll), 0.004, 0.4), 0.0, -1)
    _add(x, _filt(rec(KS + 'explosionCrunch_000.ogg', 1.1), None, 2500, 1), 0.0, -4)
    x += 0.5 * _peak(_sparks(rng, sec, lambda u: max(2, 60 * np.exp(-u / 0.35)), 1800, 6500)) * _hit(n, 0.002, 0.5)
    return _st(_soft(_room(rng, x, 0.9, -15), 0.3, 2.0) * _env(n, [(0, 1), (0.95, 1), (1.4, 0)]))


def _grit(rng, dst, t0, sec, count, g, slow=6.0):
    """what comes loose: pebbles and crumbs, many at first, then single ones"""
    for u in sec * np.sort(rng.uniform(0, 1, count)) ** 1.7:
        s = rec(STONE[rng.integers(len(STONE))], round(float(rng.uniform(0.75, 1.25)), 1))
        k = _n(rng.uniform(0.05, 0.16))
        a = int(rng.integers(max(1, len(s) - k)))
        s = s[a:a + k]
        s = _filt(s, None, 3200, 1)
        _add(dst, _peak(s) * np.hanning(2 * len(s))[len(s):] * np.minimum(1, np.arange(len(s)) / 48), t0 + u, g - slow * u / sec + rng.normal(0, 3))


def _hall_wall_hit(rock, f):
    def fn(rng):
        sec = 0.7
        n = _n(sec)
        x = np.zeros(n)
        _add(x, _fall(n, f, f * 0.42, 0.04, 0.003, 0.075), 0.0, 3)
        _add(x, _filt(rec(KX + f'impactMining_00{rock}.ogg', 0.75), None, 3500, 1), 0.0, 0)
        _add(x, _filt(rec(KS + 'explosionCrunch_002.ogg', 1.1)[_n(0.18):_n(0.5)], 200, 3000, 1) * _hit(_n(0.32), 0.003, 0.05), 0.0, 0)
        _add(x, _peak(_tap(rng, 900, 0.012, 0.9)), 0.0, -1)
        _grit(rng, x, 0.05, 0.5, 22, -9)
        x += 0.10 * _color(rng, sec, [(200, -10), (700, 0), (2500, -4), (7000, -16)]) * _hit(n, 0.03, 0.16)
        return _st(_soft(_room(rng, x, 0.5, -16), 0.3, 2.2) * _env(n, [(0, 1), (0.5, 1), (0.7, 0)]))
    return fn


for _i, _a in enumerate(((1, 125), (3, 108)), start=1):
    RECIPES[f'hall_wall_hit_{_i}'] = _hall_wall_hit(*_a)


@recipe
def hall_wall_fall_1(rng):
    sec = 1.8
    n = _n(sec)
    x = np.zeros(n)
    _add(x, _filt(rec(KX + 'impactMining_001.ogg', 0.7), None, 3500, 1), 0.0, -3)
    _add(x, _peak(_creak(rng, 0.2, lambda u: 90, [(240, 0.02, 1), (610, 0.01, 0.7), (1300, 0.005, 0.4)])), 0.02, -9)
    for k, t in enumerate((0.13, 0.22, 0.29, 0.37, 0.47, 0.58, 0.72, 0.89, 1.08)):  # course by course
        g = -1.2 * abs(k - 3) + rng.normal(0, 1)
        _add(x, _fall(_n(0.4), rng.uniform(85, 130), rng.uniform(38, 52), 0.04, 0.004, 0.08), t, g + 1)
        _add(x, _filt(rec(KX + f'impactMining_00{k % 5}.ogg', round(0.6 + 0.05 * (k % 4), 2)), None, 3000, 1), t, g - 2)
        _add(x, _filt(rec(KX + f'impactPlank_medium_00{k % 5}.ogg', 0.6), 100, 1800, 1), t + 0.01, g - 7)
    _grit(rng, x, 0.12, 1.35, 90, -12, 8)
    x += 0.36 * _color(rng, sec, [(35, -5), (65, 0), (150, -4), (500, -18)]) * _env(n, [(0, 0), (0.35, 1), (0.8, 0.5), (1.8, 0)])
    x += 0.11 * _color(rng, sec, [(250, -9), (800, 0), (2500, -4), (8000, -18)]) * _env(n, [(0, 0), (0.45, 1), (1.0, 0.6), (1.8, 0)])
    return _st(_soft(_room(rng, x, 0.8, -15), 0.3) * _env(n, [(0, 1), (1.35, 1), (1.8, 0)]))


@recipe
def hall_dark_1(rng):
    sec = 1.6
    n = _n(sec)
    x = np.zeros(n)
    for k, t in enumerate((0.0, 0.13, 0.25, 0.36, 0.49, 0.62)):  # one after another down the row
        m = _n(0.2)
        puff = _bells(0.2, _path((0, 1500 - 110 * k), (0.06, 620 - 40 * k), (0.2, 320)), 0.9, rng)[:m] * _hit(m, 0.009, 0.034)
        _add(x, _peak(puff), t, -0.6 * k)
        _add(x, _tap(rng, 3600 - 250 * k, 0.012, 0.6), t + 0.012, -15)
    x += 0.2 * _color(rng, sec, [(50, -6), (110, 0), (260, -2), (600, -13), (2000, -34)]) * _env(n, [(0, 0), (0.62, 0.1), (1.0, 1), (1.6, 0)])
    return _st(_soft(_room(rng, x, 1.0, -14), 0.5) * _env(n, [(0, 1), (1.35, 1), (1.6, 0)]))


@recipe
def hall_candles_1(rng):
    sec = 1.2
    n = _n(sec)
    x = np.zeros(n)
    for k, t in enumerate((0.0, 0.11, 0.21, 0.32, 0.43, 0.56)):  # they catch: a soft flare each, the flame stands up
        m = _n(0.3)
        flare = _bells(0.3, _path((0, 480), (0.05, 1150 + 60 * k), (0.3, 700)), 0.9, rng)[:m] * _hit(m, 0.026, 0.062)
        _add(x, _peak(flare), t, -abs(k - 2) * 0.8)
        for u in _poisson(rng, 0.09, 55):
            _add(x, _tap(rng, float(rng.uniform(1800, 4200)), 0.0012, 0.8), t + u, -13 + rng.normal(0, 3))
    warm = _color(rng, sec, [(70, -6), (170, 0), (420, -3), (1100, -14), (4000, -34)]) * np.clip(1 + 0.35 * _flutter(rng, n, 5, 13), 0.2, 2)
    x += 0.13 * warm * _env(n, [(0, 0.05), (0.5, 1), (0.8, 0.8), (1.2, 0)])
    return _st(_soft(_room(rng, x, 0.9, -16), 0.5) * _env(n, [(0, 1), (0.95, 1), (1.2, 0)]))


@recipe
def hall_anvil_1(rng):
    # a great anvil, glowing: the blow is dull with heat, the ring long and round, every partial a close pair that beats
    sec = 1.2
    n = _n(sec)
    x = np.zeros(n)
    ring = [(431, 0.34, 0.45), (1012, 0.40, 0.8), (1587, 0.30, 0.9), (2391, 0.20, 0.5), (3344, 0.12, 0.28), (4520, 0.06, 0.15)]
    _add(x, _peak(_modes(sec, [(f * k, tau, a * g) for f, tau, a in ring for k, g in ((1, 1), (1.0031, 0.6))], 0.0016)), 0.0, -3)
    _add(x, _fall(_n(0.3), 150, 72, 0.02, 0.003, 0.05), 0.0, -4)
    _add(x, _filt(rec(R7 + 'hammer_01.ogg', 0.7), 200, 4200, 1), 0.0, -4)
    _add(x, _filt(rec(R4 + 'metal_08.ogg', 0.85), None, 2500, 1), 0.0, -7)
    return _st(_soft(_room(rng, x, 1.1, -16), 0.3, 1.8) * _env(n, [(0, 1), (0.8, 0.9), (1.2, 0)]))


@recipe
def hall_wind_1(rng):
    # it comes from the left, swings through and settles behind you: two swells, the band moving with them
    sec = 1.8
    n = _n(sec)
    turn = _env(n, [(0, 0.12), (0.42, 1), (0.88, 0.3), (1.22, 0.55), (1.8, 0)])
    x = _bells(sec, _path((0, 260), (0.42, 950), (0.88, 380), (1.22, 640), (1.8, 240)), 0.95, rng) * turn
    x += 0.7 * _color(rng, sec, [(40, -6), (90, 0), (220, -1), (500, -12), (2000, -34)]) * turn ** 0.8
    x += 0.3 * _bells(sec, _path((0, 1200), (0.42, 3600), (0.9, 1500), (1.22, 2600), (1.8, 1000)), 0.7, rng) * turn ** 2
    x *= np.clip(1 + 0.16 * _flutter(rng, n, 4, 14), 0.4, 1.6)
    return _st(_soft(x, 0.55) * _env(n, [(0, 1), (1.45, 1), (1.8, 0)]))


@recipe
def hall_ledger_1(rng):
    sec = 0.9
    n = _n(sec)
    push = _env(n, [(0, 0.35), (0.05, 1), (0.22, 0.8), (0.40, 0.55), (0.47, 0), (0.9, 0)])  # the nib goes down and across
    catch = np.clip(1 + 0.8 * _flutter(rng, n, 50, 210), 0.05, 3.2)
    x = _bells(sec, _path((0, 2900), (0.15, 3300), (0.42, 2100), (0.9, 2000)), 0.85, rng) * push * catch
    x += 0.45 * _bells(sec, _path((0, 420), (0.45, 330), (0.9, 330)), 0.7, rng) * push * np.clip(1 + 0.5 * _flutter(rng, n, 20, 70), 0.1, 3)
    _add(x, _fall(_n(0.2), 165, 90, 0.015, 0.003, 0.028), 0.0, 2)
    _add(x, _peak(_rip(rng, 0.36, 80)), 0.06, -3)  # and through the paper
    _add(x, _filt(rec(R4 + 'paper_02.ogg', 0.9), 300, 5000, 1), 0.02, -2)
    _add(x, _filt(rec(R4 + 'paper_01.ogg', 0.85)[:_n(0.3)], 500, 5000, 1) * _hit(_n(0.3), 0.01, 0.09), 0.5, -11)  # the page settles
    return _st(_soft(x, 0.4) * _env(n, [(0, 1), (0.6, 1), (0.9, 0)]))


@recipe
def hall_count_1(rng):
    sec = 1.1
    n = _n(sec)
    x = np.zeros(n)
    for k, t in enumerate((0.0, 0.16, 0.33)):  # three beads against the frame
        f = 1 + 0.045 * k
        _add(x, _peak(_modes(0.1, [(1180 * f, 0.011, 1), (2540 * f, 0.006, 0.55), (4050 * f, 0.0028, 0.22), (540 * f, 0.016, 0.6)], 0.0012)), t, -1 + 0.4 * k)
        _add(x, _filt(rec(R7 + f'wood_hit_0{(5, 7, 4)[k]}.ogg', 1.35), 250, 4500, 1)[:_n(0.12)] * _hit(_n(0.12), 0.001, 0.03), t, -6)
    chime = _modes(0.6, [(1318, 0.17, 1), (1322, 0.17, 0.5), (2637, 0.10, 0.4), (3638, 0.06, 0.22), (5510, 0.03, 0.08)], 0.009)
    _add(x, _peak(chime), 0.50, -10)
    return _st(_soft(_room(rng, x, 0.8, -17), 0.3, 1.8) * _env(n, [(0, 1), (0.85, 1), (1.1, 0)]))


@recipe
def hall_echo_1(rng):
    sec = 1.6
    n = _n(sec)
    m = _n(0.4)
    hit = _fall(m, 130, 58, 0.035, 0.003, 0.055)
    _add(hit, _filt(rec(KX + 'impactPunch_medium_001.ogg', 0.95), 100, 3800, 1)[:m], 0.0, 1)
    _add(hit, _peak(_tap(rng, 1100, 0.010, 0.9)), 0.0, -4)
    x = np.zeros(n)
    for t, g, top in ((0.0, 0, 8000), (0.33, -8, 2600), (0.68, -14.5, 1600), (1.05, -21, 1000)):  # the room gives it back three times
        y = _filt(hit, 90 if t else None, top, 1)
        if t:
            y = _sig.fftconvolve(y, _hit(_n(0.03), 0.002, 0.008) * rng.standard_normal(_n(0.03)))[:m]
        _add(x, _peak(y), t, g)
    return _st(_soft(_room(rng, x, 1.3, -13, 120, 2600, 0.03), 0.3, 1.8) * _env(n, [(0, 1), (1.25, 1), (1.6, 0)]))


@recipe
def hall_hold_1(rng):
    # many low voices on one open 'oh', breathed in, held, let go
    sec = 1.6
    n = _n(sec)
    x = np.zeros(n)
    mouth = ((430, 0.38, 1.0), (840, 0.28, 0.5), (2500, 0.22, 0.09), (190, 0.5, 0.5))
    for f, g in ((110.0, 0), (164.8, -2), (220.0, -3), (277.2, -9)):
        for cents in (-9, -2, 7):
            late = float(rng.uniform(0, 0.05))
            v = _voice(rng, sec - late, [(0, f * 0.985 * 2 ** (cents / 1200)), (0.3, f * 2 ** (cents / 1200)), (sec - late, f * 2 ** (cents / 1200))],
                       [(0, 0.05), (0.52, 1), (1.12, 0.92), (sec - late, 0)], mouth, (5.2, 0.06), 0.20, 4500, 0.004)
            _add(x, v, late, g)
    return _st(_soft(_room(rng, _filt(x, 80, 3500, 1), 1.2, -10, 120, 2500), 0.6) * _env(n, [(0, 1), (1.2, 1), (1.6, 0)]))


@recipe
def hall_turn_1(rng):
    # the fight tips: something deep climbs for 1.4 s, the floor answers, dust
    sec, at = 2.6, 1.40
    n = _n(sec)
    t = np.arange(n) / SR
    up = _env(n, [(0, 0.06), (0.7, 0.24), (1.2, 0.62), (at - 0.05, 0.85), (at - 0.004, 0.18), (at + 0.02, 0), (sec, 0)])
    f = _glide(n, [(0, 37), (at, 74), (sec, 74)])
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = 0.55 * (np.sin(ph) + 0.45 * np.sin(2 * ph + 0.5) + 0.25 * np.sin(3 * ph + 1.1)) * up
    x += 0.42 * _bells(sec, _path((0, 90), (0.8, 220), (at, 1000), (sec, 1000)), 1.0, rng) * up ** 1.2
    x += 0.35 * _color(rng, sec, [(30, -5), (60, 0), (150, -3), (400, -16)]) * up
    m = _n(1.1)
    _add(x, _fall(m, 105, 33, 0.09, 0.005, 0.30), at, 5)
    _add(x, _filt(rec(KS + 'explosionCrunch_003.ogg', 0.8), None, 2200, 1), at, 0)
    _add(x, _filt(rec(KS + 'lowFrequency_explosion_001.ogg', 0.9), None, 1200, 1), at, -2)
    _add(x, _peak(_tap(rng, 700, 0.02, 1.0)), at, -4)
    dust = np.zeros(n)
    _grit(rng, dust, at + 0.10, 0.95, 46, -14, 9)
    x += dust + 0.15 * _color(rng, sec, [(200, -10), (700, 0), (2500, -4), (8000, -18)]) * _env(n, [(0, 0), (at, 0), (at + 0.09, 1), (at + 0.5, 0.42), (sec, 0)])
    return _st(_soft(_room(rng, x, 1.1, -15), 0.4) * _env(n, [(0, 1), (2.1, 1), (2.6, 0)]))


# ── a creature that is a thing: its voice is what the thing does ──

@recipe
def cry_kettle_1(rng):
    """a kettle comes to the boil: breath first, a low unsteady note, the climb, and then it holds"""
    sec = 1.25
    x = np.zeros(_n(sec))
    climb = [(0, 610), (0.13, 690), (0.44, 1580), (0.56, 1490), (0.70, 1520), (sec, 1530)]
    loud = [(0, 0), (0.09, 0.4), (0.40, 0.8), (0.60, 1), (1.07, 0.92), (sec, 0)]
    _whistle(rng, x, 0, climb, loud, 0, 0.17, 0.12, 0.006)
    # the lid has a second hole, not quite in tune with the first
    _whistle(rng, x, 0.16, [(max(0, t - 0.16), f * 1.265) for t, f in climb if t != 0.13], [(0, 0), (0.3, 0.7), (0.5, 1), (0.9, 0.9), (sec - 0.16, 0)], -12, 0.05, 0.2, 0.009)
    steam = _bells(sec, _path((0, 1500), (0.44, 4600), (sec, 5200)), 0.9, rng)
    x += 0.11 * steam * _env(len(x), [(0, 0.5), (0.08, 1), (0.4, 0.8), (1.0, 0.9), (sec, 0)])
    return _st(_soft(x, 0.6))


@recipe
def cry_kettle_2(rng):
    """its lid: thin enamel that the steam lifts and drops, on one edge and on the other"""
    sec = 0.75
    x = np.zeros(_n(sec))
    t = 0.0
    for k in range(13):
        side = 1.0 if k % 2 == 0 else 1.11
        f = 1240 * side * rng.uniform(0.985, 1.015)
        g = (-7 if k % 2 else 0) - 9 * abs(k / 12 - 0.45) + rng.normal(0, 1)
        _add(x, _modes(0.12, [(f, 0.020, 1), (f * 1.71, 0.013, 0.65), (f * 2.63, 0.008, 0.45), (f * 3.9, 0.004, 0.25)], 0.0006), t, g)
        _add(x, 0.5 * _peak(_tap(rng, 2600, 0.002, 0.9)), t, g)
        t += (0.036 if k % 2 == 0 else 0.066) * rng.uniform(0.9, 1.12)
    return _st(_soft(_filt(x, 500), 0.6) * _env(len(x), [(0, 1), (0.6, 1), (sec, 0)]))


def main():
    global _cur
    names = sys.argv[1:] or sorted(RECIPES)
    manifest_path = os.path.join(OUT, 'MIXES.json')
    manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
    for name in names:
        _cur = name
        rng = np.random.default_rng(abs(hash_name(name)))
        x = RECIPES[name](rng)
        if name.startswith('bed_'):
            x = finish_bed(x)
        write(name, x)
        manifest[name + '.wav'] = sorted(USED.get(name, []))
    os.makedirs(OUT, exist_ok=True)
    json.dump(dict(sorted(manifest.items())), open(manifest_path, 'w'), indent=1)


def hash_name(s):
    h = 2166136261
    for c in s.encode():
        h = ((h ^ c) * 16777619) & 0xFFFFFFFF
    return h


if __name__ == '__main__':
    main()
