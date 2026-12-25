"""Measures the scenes `scripts/sound-render.mjs` wrote: how loud, how high, whether anything clips or clicks, what stands over what.
usage: python tools/audio-pipeline/cc0-tools/mixcheck.py <dir> [scene ...] [--png] [--line]
  --png   <dir>/<scene>.png: the spectrogram (ffmpeg)
  --line  the loudest 100 ms of every half second, so that a scene can be read from top to bottom
Runs in seconds: BS.1770 K-weighting and gates in scipy."""
import json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, resample_poly

SR = 48000
# BS.1770-4 K-weighting at 48 kHz
PRE = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
RLB = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def k_weight(x):
    return lfilter(*RLB, lfilter(*PRE, x, axis=0), axis=0)


def blocks(k, win, hop):
    """mean square (both channels summed) of every window"""
    p = np.concatenate([[0], np.cumsum((k ** 2).sum(axis=1))])
    w, h = int(win * SR), int(hop * SR)
    at = np.arange(0, max(1, len(k) - w + 1), h)
    return at / SR, (p[np.minimum(at + w, len(k))] - p[at]) / w


def lufs(ms):
    return -0.691 + 10 * np.log10(np.maximum(ms, 1e-12))


def integrated(k):
    _, ms = blocks(k, 0.4, 0.1)
    ms = ms[lufs(ms) > -70]
    if len(ms) == 0:
        return -np.inf
    ms = ms[lufs(ms) > lufs(ms.mean()) - 10]
    return float(lufs(ms.mean()))


def clicks(x):
    """samples whose second difference stands far out of what is round them: a step in the wave, not a drum"""
    m = x.mean(axis=1)
    d = np.abs(np.diff(m, 2))
    w = 480
    p = np.concatenate([[0], np.cumsum(d)])
    i = np.arange(len(d))
    lo, hi = np.maximum(0, i - w), np.minimum(len(d), i + w)
    near = (p[hi] - p[lo]) / (hi - lo)
    hit = np.where((d > 0.02) & (d > 45 * near))[0]
    return hit[np.concatenate([[True], np.diff(hit) > 2400])] / SR if len(hit) else hit


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    folder, only = args[0], args[1:]
    rep_path = os.path.join(folder, 'report.json')
    rep = json.load(open(rep_path)) if os.path.exists(rep_path) else {}
    names = only or [n for n in rep if os.path.exists(os.path.join(folder, n + '.wav'))] or sorted(f[:-4] for f in os.listdir(folder) if f.endswith('.wav'))
    print(f"{'scene':14}{'LUFS':>7}{'quiet':>7}{'loud':>7}{'span':>6}{'peak':>7}{'over':>6}  voices  clicks")
    for n in names:
        sr, x = wavfile.read(os.path.join(folder, n + '.wav'))
        x = x.astype(np.float64) / (1 if x.dtype.kind == 'f' else np.iinfo(x.dtype).max)
        if x.ndim == 1:
            x = np.stack([x, x], 1)
        assert sr == SR
        k = k_weight(x)
        t, ms = blocks(k, 0.1, 0.05)
        L = lufs(ms)[4:]          # the first moment is the graph waking up
        peak = 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=0)).max() + 1e-12)
        c = clicks(x)
        r = rep.get(n, {})
        q, l = np.percentile(L, 10), L.max()
        print(f"{n:14}{integrated(k):7.1f}{q:7.1f}{l:7.1f}{l - q:6.1f}{peak:7.1f}{int((np.abs(x) >= 1).sum()):6d}  {r.get('peakVoices', '?'):>4}  {', '.join(f'{v:.2f}' for v in c[:8]) or '-'}")
        if '--line' in sys.argv:
            half = [f"{L[(t[4:] >= a) & (t[4:] < a + 0.5)].max():.0f}" for a in np.arange(0.2, t[-1], 0.5)]
            print('   ' + ' '.join(half))
        if '--png' in sys.argv:
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(folder, n + '.wav'), '-lavfi', 'aformat=channel_layouts=mono,showspectrumpic=s=1400x420:scale=log:fscale=log:drange=90:limit=-20:start=40:stop=16000:color=magma', os.path.join(folder, n + '.png')], check=True)


main()
