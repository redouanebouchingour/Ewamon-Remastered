"""The voices of all Ewamon, rendered and measured without anybody listening.

The game makes a cry out of the shipped recordings at run time (packages/client/src/audio/cries.ts says how, layers.ts
plays it). This does the same offline, with the same meaning of PlayOpts as layers.ts (speed, slide, WebAudio's biquads,
linear edges), and says whether the claims hold: a small one 4 dB under a giant, pitch that follows height, cute against
fierce, no two alike, a child that sounds like its parent.

Run from the root of the repo (Python with numpy and scipy, ffmpeg on the path; about a minute):

    python tools/audio-pipeline/cc0-tools/cries.py                    the report
    python tools/audio-pipeline/cc0-tools/cries.py --write            puts the levels back into packages/client/src/audio/cryTrim.ts
    python tools/audio-pipeline/cc0-tools/cries.py --clips            measures the recordings of CLIPS (cryVoices.ts) again
    python tools/audio-pipeline/cc0-tools/cries.py --wav out id id    writes the moods of a few species to listen to
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault('OPENBLAS_NUM_THREADS', '2')  # a shared machine: more threads only wait for each other

import numpy as np
from scipy import signal
from scipy.fft import next_fast_len
from scipy.io import wavfile
from scipy.stats import spearmanr

SR = 48000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PUBLIC = os.path.join(ROOT, 'packages', 'client', 'public')
TRIM = os.path.join(ROOT, 'packages', 'client', 'src', 'audio', 'cryTrim.ts')
FLAT_Q_DB, CUT_RELEASE_S, CUT_ATTACK_S = -3.0103, 0.008, 0.003  # layers.ts
SMALLEST_LUFS, BIGGEST_ADDS = -23.0, 4.0  # LEVEL in cries.ts
MAX_PEAK = -3.0  # dBFS of a call, before the buses: the other moods come out up to 2 dB above it
MOODS = ('call', 'glad', 'hurt', 'faint', 'alarm', 'small')


def recipes():
    tsx = os.path.join(ROOT, 'node_modules', '.bin', 'tsx.CMD' if os.name == 'nt' else 'tsx')
    out = subprocess.run([tsx, os.path.join(os.path.dirname(__file__), 'cries-recipes.ts')], cwd=ROOT, capture_output=True, check=True)
    return json.loads(out.stdout)


class Recordings:
    """The shipped clips as mono 48 kHz, decoded once."""

    def __init__(self):
        with open(os.path.join(PUBLIC, 'audio', 'manifest.json'), encoding='utf8') as f:
            self.sfx = json.load(f)['sfx']
        self.pcm = {}

    def load(self, wanted):
        kept = os.path.join(tempfile.gettempdir(), 'ewa-cries')
        os.makedirs(kept, exist_ok=True)

        def one(key):
            url, version = self.sfx[key[0]]['clips'][key[1]]['url'].split('?')
            cached = os.path.join(kept, f'{key[0]}_{key[1]}_{version[2:]}.npy')
            if os.path.exists(cached):
                return key, np.load(cached)
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(PUBLIC, url.lstrip('/')), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
            pcm = np.frombuffer(raw.stdout, np.float32).astype(np.float64)
            np.save(cached, pcm)
            return key, pcm
        with ThreadPoolExecutor(4) as pool:
            self.pcm.update(pool.map(one, [k for k in set(wanted) if k not in self.pcm]))

    def gain_db(self, id_):
        return self.sfx[id_]['gainDb']


# ---- layers.ts, offline ------------------------------------------------------------------------------------------

def biquad(kind, hz, q, db=0.0):
    """The filters of the Web Audio specification (q of a lowpass / highpass in dB, of a peak as it is)."""
    w = 2 * np.pi * min(hz, SR / 2 - 1) / SR
    cos, sin = np.cos(w), np.sin(w)
    if kind == 'peaking':
        a, alpha = 10 ** (db / 40), sin / (2 * q)
        b = [1 + alpha * a, -2 * cos, 1 - alpha * a]
        d = [1 + alpha / a, -2 * cos, 1 - alpha / a]
    else:
        alpha = sin / (2 * 10 ** (q / 20))
        side = 1 if kind == 'highpass' else -1
        b = [(1 + side * cos) / 2, -side * (1 + side * cos), (1 + side * cos) / 2]
        d = [1 + alpha, -2 * cos, 1 - alpha]
    return np.array([[*b, *d]]) / d[0]


def layer(pcm, o, base_db):
    rate, bend = o.get('rate', 1), o.get('bendTo', 1)
    speed = rate * (1 + bend) / 2
    from_s = min(max(0, o.get('fromS', 0)), len(pcm) / SR)
    whole = (len(pcm) / SR - from_s) / speed
    length = max(0, min(whole, o.get('lengthS', whole)))
    attack = max(o.get('attackS', 0), CUT_ATTACK_S if from_s > 0 else 0)
    release = max(o.get('releaseS', 0), CUT_RELEASE_S if length < whole - 1e-4 else 0)
    if attack + release > length:
        attack, release = attack * length / (attack + release), release * length / (attack + release)
    t = np.arange(int(length * SR)) / SR
    x = np.interp((from_s + rate * (t + (bend - 1) * t * t / (2 * max(length, 1e-9)))) * SR, np.arange(len(pcm)), pcm, right=0)
    f = o.get('formant')
    if f:
        x = signal.sosfilt(biquad('peaking', f['hz'], f['q'], f['db']), x)
    if 'highpassHz' in o:
        x = signal.sosfilt(biquad('highpass', o['highpassHz'], FLAT_Q_DB), x)
    if 'lowpassHz' in o:
        x = signal.sosfilt(biquad('lowpass', o['lowpassHz'], FLAT_Q_DB), x)
    edge = np.ones(len(x))
    if attack > 0:
        edge = np.minimum(edge, t / attack)
    if release > 0:
        edge = np.minimum(edge, (length - t) / release)
    return x * edge * 10 ** ((base_db + o.get('gainDb', 0)) / 20)


def render(rec, layers):
    parts = [(int(l['opts'].get('delayS', 0) * SR), layer(rec.pcm[l['id'], l['opts'].get('clip', 0)], l['opts'], rec.gain_db(l['id']))) for l in layers]
    out = np.zeros(max(at + len(x) for at, x in parts))
    for at, x in parts:
        out[at:at + len(x)] += x
    return out


# ---- measuring ---------------------------------------------------------------------------------------------------

FLUTTER = signal.butter(2, [25, 160], 'band', fs=SR, output='sos')
K_WEIGHT = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, 0.73248077421585], [1, -2, 1, 1, -1.99004745483398, 0.99007225036621]])


def lufs(x, window=0.2):
    """The loudest 200 ms, K-weighted: about what an ear remembers of a sound this short."""
    n = int(window * SR)
    y = np.cumsum(np.pad(signal.sosfilt(K_WEIGHT, x) ** 2, (n, n)))
    return -0.691 + 10 * np.log10((y[n:] - y[:-n]).max() / n + 1e-12)


def pitch(x):
    """The voice's pitch (Hz), weighted by loudness over the frames that have one; 0 when it has none."""
    d = signal.resample_poly(x, 1, 4)
    fs, n = SR // 4, 512
    if len(d) < n + 1:
        d = np.pad(d, (0, n + 1 - len(d)))
    frames = np.lib.stride_tricks.sliding_window_view(d, n)[::120]
    energy = np.sqrt((frames ** 2).mean(1))
    frames, energy = frames[energy > energy.max() * 0.1], energy[energy > energy.max() * 0.1]
    frames = frames - frames.mean(1, keepdims=True)
    half = n // 2
    ac = np.fft.irfft(np.abs(np.fft.rfft(frames, 2 * n)) ** 2)[:, :half]
    s = np.cumsum(np.pad(frames ** 2, ((0, 0), (1, 0))), 1)
    lag = np.arange(half)
    nsd = 2 * ac / (s[:, n - lag] + s[:, [n]] - s[:, lag] + 1e-12)
    logs, weights = [], []
    for row, e in zip(nsd, energy):
        below = np.flatnonzero(row < 0)
        if len(below) == 0:
            continue
        row = np.where(lag < below[0], 0, row)
        if row.max() < 0.5:
            continue
        k = signal.argrelmax(row)[0]
        k = k[row[k] > 0.9 * row.max()]
        if len(k):
            logs.append(np.log(fs / k[0]))
            weights.append(e)
    return float(np.exp(np.average(logs, weights=weights))) if sum(weights) > 0.25 * energy.sum() else 0.0


def envelope(x, n=240):
    """RMS over 5 ms."""
    y = np.cumsum(np.pad(x ** 2, (n // 2 + 1, n // 2)))
    return np.sqrt(np.maximum(y[n:] - y[:-n], 0) / n)


def level(x):
    """What a mood is judged by: how loud, how long, how bright."""
    f, p = signal.welch(x, SR, nperseg=min(len(x), 4096))
    ear = (12194 ** 2 * f ** 4 / ((f ** 2 + 20.6 ** 2) * np.sqrt((f ** 2 + 107.7 ** 2) * (f ** 2 + 737.9 ** 2)) * (f ** 2 + 12194 ** 2) + 1e-9)) ** 2
    heard = p[1:] * ear[1:]
    return {'lufs': lufs(x), 'peak': 20 * np.log10(np.abs(x).max() + 1e-9), 'length': len(x) / SR, 'centroid': float(np.exp((heard * np.log(f[1:])).sum() / heard.sum()))}


def features(x):
    env = envelope(x)
    on = np.flatnonzero(env > env.max() * 0.1)[0]
    full = on + np.flatnonzero(env[on:] > env[on:on + SR // 5].max() * 0.8)[0]  # of the first note: the melody's peak may come later
    live = slice(on, np.flatnonzero(env > env.max() * 0.05)[-1])
    fine = np.abs(signal.hilbert(x, next_fast_len(len(x))))[:len(x)]
    flutter = signal.sosfilt(FLUTTER, fine)
    return {**level(x), 'pitch': pitch(x), 'attack': (full - on) / SR, 'rough': float(np.sqrt((flutter[live] ** 2).mean()) / fine[live].mean())}


def mel_bank(n_fft=2048, bands=40, lo=80.0, hi=12000.0):
    mel = lambda hz: 2595 * np.log10(1 + hz / 700)
    edges = 700 * (10 ** (np.linspace(mel(lo), mel(hi), bands + 2) / 2595) - 1)
    f = np.fft.rfftfreq(n_fft, 1 / SR)
    return np.array([np.clip(np.minimum((f - a) / (b - a), (c - f) / (c - b)), 0, None) for a, b, c in zip(edges, edges[1:], edges[2:])])


MEL = mel_bank()


def mel_picture(x, frames=240, hop=480, win=960):
    """What it looks like to an ear: 40 bands by 10 ms, dB under its own loudest cell, nothing below -45."""
    x = np.pad(x, (0, win))
    cut = np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:frames] * np.hanning(win)
    p = (np.abs(np.fft.rfft(cut, 2048)) ** 2) @ MEL.T
    out = np.full((frames, len(MEL)), -45.0)
    out[:len(p)] = np.maximum(10 * np.log10(p / p.max() + 1e-12), -45)
    return out


def distances(pictures):
    """Between every two: the mean difference of a cell (dB), over as long as the longer of them sounds."""
    a = np.array(pictures)
    long = np.array([np.flatnonzero(p.max(1) > -45)[-1] + 1 for p in a])
    flat = (a + 45).reshape(len(a), -1).astype(np.float32)
    sq = (flat ** 2).sum(1)
    d2 = np.maximum(sq[:, None] + sq[None] - 2 * flat @ flat.T, 0)
    return np.sqrt(d2 / (np.maximum(long[:, None], long[None]) * a.shape[2]))


# ---- the report --------------------------------------------------------------------------------------------------

def size01(h):
    return np.clip(np.log(np.asarray(h) / 0.2) / np.log(20), 0, 1)


def show(name, before, after):
    print(f'  {name:46s} {before:>12} -> {after}')


def rank(rows, key, heights):
    v = np.array([r[key] for r in rows])
    ok = v > 0
    return spearmanr(v[ok], heights[ok]).statistic


def without_size(x, height):
    """The same cry from a body of 1 m: both its pitch and its pace follow the height by nearly the same curve."""
    rate = height ** 0.463
    return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def report(data, rec, write):
    species = data['species']
    heights = np.array([s['heightM'] for s in species])
    old = [render(rec, [{'id': f"cry_{s['types'][0].lower()}", 'opts': {'clip': s['dex'] % 2}}]) for s in species]
    new = [render(rec, s['moods']['call']['layers']) for s in species]
    fo, fn = [features(x) for x in old], [features(x) for x in new]

    wanted = SMALLEST_LUFS + BIGGEST_ADDS * size01(heights)
    off = np.array([f['lufs'] for f in fn]) - wanted
    print(f'{len(species)} species, {len({l["id"] + str(l["opts"].get("clip", 0)) for s in species for l in s["moods"]["call"]["layers"]})} recordings in their calls\n')
    print('level')
    show('loudest 200 ms (LUFS), smallest third', *(f"{np.mean([f['lufs'] for f, h in zip(r, heights) if h <= 0.6]):.1f}" for r in (fo, fn)))
    show('loudest 200 ms (LUFS), 1.8 m and up', *(f"{np.mean([f['lufs'] for f, h in zip(r, heights) if h >= 1.8]):.1f}" for r in (fo, fn)))
    show('off what the size asks (dB): sd, worst', f"{np.std([f['lufs'] for f in fo] - wanted):.1f}", f'{off.std():.2f}, {off[np.abs(off).argmax()]:+.1f} ({species[np.abs(off).argmax()]["id"]})')
    show('highest peak (dBFS)', f"{max(f['peak'] for f in fo):.1f}", f"{max(f['peak'] for f in fn):.1f} ({species[int(np.argmax([f['peak'] for f in fn]))]['id']})")

    print('size (rank correlation with heightM)')
    for key in ('centroid', 'pitch', 'length'):
        show(key, f'{rank(fo, key, heights):+.2f}', f'{rank(fn, key, heights):+.2f}')
    small, big = heights <= 0.4, heights >= 2.2
    for key in ('centroid', 'pitch'):
        octaves = [np.log2(np.median([f[key] for f, s in zip(r, small) if s and f[key] > 0]) / np.median([f[key] for f, b in zip(r, big) if b and f[key] > 0])) for r in (fo, fn)]
        show(f'{key}: octaves from 2.2 m and up to 0.4 m and down', *(f'{o:+.1f}' for o in octaves))

    fierce = np.array([s['fierce'] for s in species])
    lo, hi = np.quantile(fierce, [0.25, 0.75])
    print(f'temper (gentlest quarter under {lo:.2f}, fiercest over {hi:.2f})')
    for key, unit in (('attack', 1000), ('centroid', 1), ('rough', 100)):
        show(f"{key}{' (ms)' if key == 'attack' else ' (Hz)' if key == 'centroid' else ' (% flutter)'}, gentle / fierce",
             *(f"{np.median([f[key] for f, v in zip(r, fierce) if v <= lo]) * unit:.0f} / {np.median([f[key] for f, v in zip(r, fierce) if v >= hi]) * unit:.0f}" for r in (fo, fn)))
    middle = (heights >= 0.5) & (heights <= 1.4)
    print('  rank correlation with temper among the ' + str(int(middle.sum())) + ' of 0.5 to 1.4 m: ' + ', '.join(f'{k} {rank([f for f, m in zip(fn, middle) if m], k, fierce[middle]):+.2f}' for k in ('attack', 'centroid', 'rough')))

    do, dn = distances([mel_picture(x) for x in old]), distances([mel_picture(x) for x in new])
    pairs = np.triu_indices(len(species), 1)
    print('no two alike (mean difference of a mel cell, dB)')
    show('pairs that were the same sound', str(int((do[pairs] < 0.01).sum())), str(int((dn[pairs] < 0.01).sum())))
    near_o, near_n = (np.min(d + np.eye(len(d)) * 99, 1) for d in (do, dn))
    show('nearest neighbour: median, smallest', f'{np.median(near_o):.1f}, {near_o.min():.1f}', f'{np.median(near_n):.1f}, {near_n.min():.1f}')
    order = np.argsort(dn[pairs])[:10]
    for k in order:
        i, j = pairs[0][k], pairs[1][k]
        a, b = species[i], species[j]
        print(f"    {dn[i, j]:4.1f}  {a['id']} ({a['voice']}/{a['motif']}, {a['heightM']} m) · {b['id']} ({b['voice']}/{b['motif']}, {b['heightM']} m){'  one line' if a['first'] == b['first'] else ''}")

    index = {s['id']: i for i, s in enumerate(species)}
    kin = [(i, index[s['evolvesFrom']]) for i, s in enumerate(species) if s['evolvesFrom'] in index]
    print('lines')
    flat = [distances([mel_picture(without_size(x, h)) for x, h in zip(xs, heights)]) for xs in (old, new)]
    for name, d in (('before', do), ('after', dn), ('before, size taken away', flat[0]), ('after, size taken away', flat[1])):
        first = np.array([s['first'] for s in species])
        ranks = [float((d[c][first != first[c]] < d[c, p]).mean()) for c, p in kin]
        print(f"  {name}: child to parent {np.mean([d[c, p] for c, p in kin]):.1f} dB, child to a stranger {np.mean([d[c][first != first[c]].mean() for c, _ in kin]):.1f} dB; the parent is nearer than {100 * (1 - np.mean(ranks)):.0f}% of the strangers")
    down = [(fn[c]['centroid'] < fn[p]['centroid'], fn[c]['length'] > fn[p]['length'], species[c]['id']) for c, p in kin]
    print(f'  grown up it is lower in {sum(a for a, _, _ in down)} of {len(down)}, longer in {sum(b for _, b, _ in down)}; not lower: {" ".join(n for a, _, n in down if not a) or "none"}')

    print('moods')
    for mood in MOODS[1:]:
        m = [level(render(rec, s['moods'][mood]['layers'])) for s in species]
        lift = np.median([np.log2(a['centroid'] / b['centroid']) * 12 for a, b in zip(m, fn)])
        print(f"  {mood:6s} {np.mean([a['lufs'] - b['lufs'] for a, b in zip(m, fn)]):+5.1f} dB (sd {np.std([a['lufs'] - b['lufs'] for a, b in zip(m, fn)]):.1f}), {np.median([a['length'] for a in m]):.2f} s, brighter by {lift:+.1f} semitones, peak {max(a['peak'] for a in m):.1f}")

    if write:
        write_trims(species, off, np.array([f['peak'] for f in fn]))
    return fn, dn


def write_trims(species, off, peaks):
    """The levels back into the recipes; a sound of nothing but clicks stops at its peak instead of its loudness."""
    trims = {s['id']: s['trimDb'] + min(-o, MAX_PEAK - p) for s, o, p in zip(species, off, peaks)}
    voices = {}
    for s in species:
        voices.setdefault(s['voice'], []).append(trims[s['id']])
    tables = {'CRY_TRIM_DB': trims, 'VOICE_TRIM_DB': {v: np.mean(t) for v, t in sorted(voices.items())}}
    with open(TRIM, encoding='utf8') as f:
        out = f.read().split('export const')[0].rstrip() + '\n'
    for name, table in tables.items():
        out += f'export const {name}: Readonly<Record<string, number>> = {{\n' + ''.join(f'  {k}: {round(float(v), 1) + 0:g},\n' for k, v in table.items()) + '};\n\n'
    with open(TRIM, 'w', encoding='utf8', newline='\n') as f:
        f.write(out.rstrip() + '\n')
    print(f'\nwrote {os.path.relpath(TRIM, ROOT)}: {min(trims.values()):.1f} to {max(trims.values()):.1f} dB')


def clips(data, rec):
    for name, k in data['clips'].items():
        x = rec.pcm[k['id'], k['clip']]
        f = features(x)
        env = envelope(x)
        live = np.flatnonzero(env > env.max() * 0.05) / SR
        print(f"  {name:9s} {k['id']}/{k['clip']}  voice {live[0]:.2f} {env.argmax() / SR:.2f} {live[-1]:.2f} (table {k['on']} {k['peak']} {k['off']})  {f['lufs'] + rec.gain_db(k['id']):.1f} LUFS (table {k['lufs']})  pitch {f['pitch']:.0f}, centroid {f['centroid']:.0f} (tuned as {k['pitch']})  flutter {f['rough']:.2f}")


def main():
    sys.stdout.reconfigure(encoding='utf8')
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--clips', action='store_true')
    ap.add_argument('--wav', nargs='+', metavar=('DIR', 'ID'))
    ap.add_argument('--recipes', help='a saved output of cries-recipes.ts instead of running it')
    ap.add_argument('--table', help='writes the numbers of every species to this JSON file')
    a = ap.parse_args()
    if a.recipes:
        with open(a.recipes, encoding='utf8') as f:
            data = json.load(f)
    else:
        data = recipes()
    rec = Recordings()
    rec.load([(k['id'], k['clip']) for k in data['clips'].values()] + [(f'cry_{t.lower()}', c) for s in data['species'] for t in s['types'] for c in (0, 1)])
    if a.clips:
        return clips(data, rec)
    if a.wav:
        out, *ids = a.wav
        os.makedirs(out, exist_ok=True)
        for s in data['species']:
            if s['id'] in ids:
                x = np.concatenate([np.pad(render(rec, s['moods'][m]['layers']), (0, SR // 2)) for m in MOODS])
                wavfile.write(os.path.join(out, f"{s['id']}.wav"), SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        return None
    fn, dn = report(data, rec, a.write)
    if a.table:
        near = dn + np.eye(len(dn)) * 99
        rows = [{**{k: s[k] for k in ('id', 'heightM', 'throat', 'voice', 'motif', 'fierce')}, **f, 'nearest': data['species'][int(near[i].argmin())]['id'], 'near': float(near[i].min()),
                 'rates': [round(l['opts']['rate'], 2) for l in s['moods']['call']['layers']]} for i, (s, f) in enumerate(zip(data['species'], fn))]
        with open(a.table, 'w', encoding='utf8') as f:
            json.dump(rows, f)
    return None


if __name__ == '__main__':
    main()
