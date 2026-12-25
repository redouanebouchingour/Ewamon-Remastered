# Measures shipped sound effects, because nobody who made them could listen. Decodes public/audio/sfx/*.webm with ffmpeg
# and holds each against what it should be (EXPECT): a brook sits far above a wind, a body blow lives under 150 Hz, bird
# calls sit between 2 and 6 kHz, a sound that is synced to the picture has its loudest moment where the picture has it.
# usage: python check.py [--png DIR] [id-prefix ...]   (no prefix = every id EXPECT knows; exit 1 when something fails)
#
#   LUFS   integrated loudness (BS.1770, padded to 1 s like the pipeline)       peak  true peak, dBTP (4 x oversampled)
#   DC     mean, dBFS      head  ms before the first sample over -50 dBFS       cent  spectral centroid, Hz
#   <120   share of the energy under 120 Hz, %     in  share of the energy inside the band EXPECT names, %
#   crest  peak over RMS, dB     att  10 to 90 % of the loudest 10 ms, ms       top  where that loudest moment is, s
#   edge   first / last sample against the peak, dB (a click is a jump from or to silence)
# loops also:  spread  loudest minus quietest half second, dB LUFS    step  50 ms after the seam against 50 ms before, dB
#   jump   the sample step over the joined ends against the largest step in the 20 ms around them (over 1 = a click)
#   tone   how far the strongest narrow line stands over the noise around it, dB (over 8 = something whistles or hums)
#   corr   how alike the 0.25 s before and after the seam are (near 1 = a repeat one would hear)
import json, os, struct, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault('OPENBLAS_NUM_THREADS', '2')  # a shared machine: more threads only wait for each other
import numpy as np
from scipy import signal

SR = 48000
REPO = os.environ.get('EWA_REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
AUDIO = os.path.join(REPO, 'packages', 'client', 'public', 'audio')

# id: cent = centroid range (Hz), band = (lo Hz, hi Hz, least share %), top = where the loudest moment belongs (s),
# spread = most a loop may move (dB), dur = length (s)
EXPECT = {
    'loop_wind': dict(dur=14, cent=(200, 1100), spread=9),
    'loop_brook': dict(dur=12, cent=(2000, 5000), spread=4),
    'loop_shore': dict(dur=16, cent=(500, 2200), spread=22),
    'loop_rain': dict(dur=12, cent=(1800, 5000), spread=3),
    'loop_hail': dict(dur=8, cent=(2200, 6000), spread=3),
    'loop_sand': dict(dur=10, cent=(1200, 5500), spread=7),
    'loop_fire': dict(dur=10, cent=(400, 2500), spread=8),
    'loop_lava': dict(dur=10, cent=(50, 350), spread=7),
    'loop_night': dict(dur=16, cent=(2800, 5200), spread=4, tone=40),
    'loop_bike': dict(dur=4, cent=(300, 2500), spread=3),
    'loop_flight': dict(dur=8, cent=(120, 900), spread=6),
    'wings_burst': dict(dur=1.0, cent=(700, 4500), top=(0, 0.35)),
    'wing_flap': dict(dur=0.5, cent=(60, 700), top=(0.04, 0.2)),
    'herd_run': dict(dur=2.6, cent=(80, 1500), top=(0.25, 1.1)),
    'herd_stir': dict(dur=0.9, cent=(150, 3500)),
    'hit_body': dict(dur=0.35, cent=(40, 220), band=(30, 150, 75), top=(0, 0.06)),
    'body_fall': dict(dur=0.8, cent=(40, 350), top=(0, 0.12)),
    'orb_pull': dict(dur=1.1, cent=(700, 4000), top=(0.8, 1.0)),
    'orb_land': dict(dur=0.55, cent=(100, 1200), top=(0, 0.05)),
    'pet_stroke': dict(dur=0.7, cent=(900, 4000), top=(0.12, 0.45)),
    'cry_kettle': dict(cent=(1000, 3200)),
    'purr': dict(dur=2.6, cent=(80, 500), top=(0.8, 1.7)),
    'chew': dict(dur=0.8, cent=(900, 4000)),
    'owl': dict(dur=1.6, cent=(300, 480), band=(280, 900, 90)),
    'bird_call': dict(cent=(2200, 5800), band=(2000, 6500, 92)),
    'frog': dict(dur=0.5, cent=(700, 2600)),
    'gull': dict(dur=1.2, cent=(900, 2400)),
    'raven': dict(dur=0.7, cent=(700, 1900)),
    # the halls: `top` is where the picture has its moment
    'hall_tide_in': dict(dur=2.2, cent=(300, 3000), top=(0.65, 0.95)),
    'hall_tide_out': dict(dur=1.8, cent=(500, 3000), top=(0, 0.5)),
    'hall_roots': dict(dur=1.5, cent=(150, 1500), top=(0.1, 0.5)),
    'hall_forge': dict(dur=1.6, cent=(100, 1500), top=(0.35, 0.55)),
    'hall_quench': dict(dur=1.2, cent=(800, 4000), top=(0, 0.15)),
    'hall_charge': dict(dur=0.9, cent=(150, 2500), top=(0.3, 0.6)),
    'hall_discharge': dict(dur=1.4, cent=(60, 1200), top=(0, 0.1)),
    'hall_wall_hit': dict(dur=0.7, cent=(60, 900), top=(0, 0.06)),
    'hall_wall_fall': dict(dur=1.8, cent=(60, 900), top=(0.1, 0.55)),
    'hall_dark': dict(dur=1.6, cent=(200, 1500), top=(0, 0.5)),
    'hall_candles': dict(dur=1.2, cent=(400, 2000), top=(0, 0.5)),
    'hall_anvil': dict(dur=1.2, cent=(300, 2000), top=(0, 0.05)),
    'hall_wind': dict(dur=1.8, cent=(150, 1500), top=(0.3, 0.55)),
    'hall_ledger': dict(dur=0.9, cent=(500, 3800), top=(0, 0.3)),
    'hall_count': dict(dur=1.1, cent=(700, 2600), top=(0, 0.4)),
    'hall_echo': dict(dur=1.6, cent=(60, 700), top=(0, 0.06)),
    'hall_hold': dict(dur=1.6, cent=(150, 800), top=(0.4, 1.3)),
    'hall_turn': dict(dur=2.6, cent=(40, 400), top=(1.38, 1.6)),
}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def _dbv(v):
    return 20 * np.log10(max(float(v), 1e-9))


_K = [signal.tf2sos(*c) for c in (([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]), ([1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621]))]


def lufs(x):
    """integrated loudness of a mono signal, both gates; short clips padded with silence to 1 s"""
    x = np.concatenate([x, np.zeros(max(0, SR - len(x)))])
    for s in _K:
        x = signal.sosfilt(s, x)
    w, h = int(0.4 * SR), int(0.1 * SR)
    z = np.array([np.mean(x[i:i + w] ** 2) for i in range(0, len(x) - w + 1, h)])
    z = z[z > 10 ** ((-70 + 0.691) / 10)]
    if len(z) == 0:
        return -99.0
    z = z[z > 0.1 * np.mean(z)]
    return float(-0.691 + 10 * np.log10(np.mean(z)))


def rms_curve(x, win):
    n = max(1, len(x) // win)
    return np.sqrt(np.mean(x[:n * win].reshape(n, -1) ** 2, axis=1)) if len(x) >= win else np.array([np.sqrt(np.mean(x ** 2))])


def measure(x, loop, band=None):
    pk = np.max(np.abs(x))
    spec = np.abs(np.fft.rfft(x)) ** 2
    f = np.fft.rfftfreq(len(x), 1 / SR)
    total = spec.sum() + 1e-20
    c2 = np.concatenate([np.zeros(241), np.cumsum(x ** 2), np.full(240, np.sum(x ** 2))])
    fine = np.sqrt(np.maximum(c2[480:480 + len(x)] - c2[:len(x)], 0) / 480)
    top = int(np.argmax(fine))
    before = fine[:top + 1]
    over = np.flatnonzero(before < 0.1 * fine[top])
    a10 = over[-1] if len(over) else 0
    a90 = a10 + int(np.argmax(before[a10:] >= 0.9 * fine[top]))
    m = dict(
        sec=len(x) / SR, lufs=lufs(x), peak=_dbv(np.max(np.abs(signal.resample_poly(x, 4, 1)))), dc=_dbv(abs(np.mean(x))),
        head=1000 * float(np.argmax(np.abs(x) > 10 ** (-50 / 20))) / SR, cent=float((spec * f).sum() / total),
        low=float(100 * spec[f < 120].sum() / total), crest=_dbv(pk) - _dbv(np.sqrt(np.mean(x ** 2))),
        att=1000 * (a90 - a10) / SR, top=top / SR, first=_dbv(abs(x[0]) / pk), last=_dbv(abs(x[-1]) / pk),
        band=float(100 * spec[(f >= band[0]) & (f <= band[1])].sum() / total) if band else None,
    )
    if loop:
        half = [lufs(np.tile(x[i:i + SR // 2], 2)) for i in range(0, len(x) - SR // 2 + 1, SR // 2)]
        w = int(0.05 * SR)
        r = np.roll(x, SR // 2)  # the seam now lies in the middle of the first second
        steps = np.abs(np.diff(r[SR // 2 - 960:SR // 2 + 960]))
        q = SR // 4
        hz, p = signal.welch(x, SR, nperseg=8192)
        p = 10 * np.log10(p + 1e-20)
        stands = np.where((hz > 90) & (hz < 14000) & (p > p.max() - 32), p - signal.medfilt(p, 61), 0)
        c = np.abs(signal.correlate(x[:q], x[-q:], 'full', 'fft')).max() / (np.linalg.norm(x[:q]) * np.linalg.norm(x[-q:]) + 1e-12)
        m.update(spread=max(half) - min(half), step=_dbv(np.sqrt(np.mean(x[:w] ** 2)) / np.sqrt(np.mean(x[-w:] ** 2))),
                 jump=abs(x[0] - x[-1]) / (np.sort(steps)[-2] + 1e-12), corr=float(c), tone=float(stands.max()), tone_hz=float(hz[np.argmax(stands)]))
    return m


def problems(sid, m, loop):
    want = EXPECT.get(sid, {})
    out = []
    def no(text):
        out.append(text)
    if 'dur' in want and abs(m['sec'] - want['dur']) > (0.0005 if loop else 0.03):
        no(f"length {m['sec']:.3f}, not {want['dur']}")
    if m['peak'] > -1.5:  # -3 went in; the codec may add a little
        no(f"peak {m['peak']:.1f}")
    if m['dc'] > -55:
        no(f"DC {m['dc']:.0f}")
    lo, hi = want.get('cent', (0, 24000))
    if not lo <= m['cent'] <= hi:
        no(f"centroid {m['cent']:.0f}, not {lo} to {hi}")
    if 'band' in want and m['band'] < want['band'][2]:
        no(f"{m['band']:.0f} % in {want['band'][0]} to {want['band'][1]} Hz, not {want['band'][2]}")
    if loop:
        if m['spread'] > want.get('spread', 4):
            no(f"spread {m['spread']:.1f}")
        if m['jump'] > 1.2:
            no(f"a click at the seam ({m['jump']:.2f})")
        if abs(m['step']) > 6:
            no(f"a step of {m['step']:.1f} dB at the seam")
        if m['tone'] > want.get('tone', 8):
            no(f"a tone at {m['tone_hz']:.0f} Hz, {m['tone']:.0f} dB over the rest")
        if m['corr'] > 0.6:
            no(f"the seam repeats itself ({m['corr']:.2f})")
    else:
        if m['first'] > -30:
            no(f"starts with a click ({m['first']:.0f})")
        if m['last'] > -36:
            no(f"ends with a click ({m['last']:.0f})")
        if m['head'] > 15 :
            no(f"{m['head']:.0f} ms of silence first")
        if 'top' in want and not want['top'][0] <= m['top'] <= want['top'][1]:
            no(f"loudest at {m['top']:.2f}, not {want['top'][0]} to {want['top'][1]}")
    return out


HEADER = f"{'clip':22s} {'sec':>6s} {'LUFS':>6s} {'peak':>5s} {'DC':>4s} {'head':>5s} {'cent':>5s} {'<120':>4s} {'in':>4s} {'crest':>5s} {'att':>4s} {'top':>5s} {'edge':>9s}"


def line(name, m):
    s = (f"{name:22s} {m['sec']:6.3f} {m['lufs']:6.1f} {m['peak']:5.1f} {max(m['dc'], -99):4.0f} {m['head']:5.1f} {m['cent']:5.0f} {m['low']:4.0f} "
         f"{'-' if m['band'] is None else format(m['band'], '.0f'):>4s} {m['crest']:5.1f} {m['att']:4.0f} {m['top']:5.2f} {max(m['first'], -99):4.0f}/{max(m['last'], -99):4.0f}")
    if 'spread' in m:
        s += f"  spread {m['spread']:4.1f}  step {m['step']:5.1f}  jump {m['jump']:.2f}  corr {m['corr']:.2f}  tone {m['tone']:.0f} @ {m['tone_hz']:.0f}"
    return s


def picture(path, x, loop, width=1000, tall=420):
    """the waveform over the spectrogram as a PNG: 30 Hz at the bottom to 20 kHz, log, lines at 100, 1000 and 10000 Hz, a
    tick every second and every tenth; 80 dB from black to yellow. A loop is shown twice, its seam in the middle"""
    if loop:
        x = np.concatenate([x, x])
    win = 2048 if len(x) > 3 * SR else 1024
    hop = max(1, len(x) // width)
    y = np.concatenate([np.zeros(win // 2), x, np.zeros(win)])
    frames = np.stack([y[k * hop:k * hop + win] for k in range(width)]) * np.hanning(win)
    level = 20 * np.log10(np.abs(np.fft.rfft(frames, 2 * win)) + 1e-9)
    hz = 20000 * (30 / 20000) ** (np.arange(tall) / (tall - 1))
    bins = hz / (SR / (2 * win))
    lo = bins.astype(int)
    spec = level[:, lo] * (1 - bins % 1) + level[:, lo + 1] * (bins % 1)
    v = np.clip((spec.T - spec.max() + 80) / 80, 0, 1)
    stops = np.array([[0, 0, 0], [60, 15, 110], [180, 50, 90], [245, 140, 30], [255, 250, 160]], float)
    img = np.stack([np.interp(v, np.linspace(0, 1, 5), stops[:, c]) for c in range(3)], axis=-1)
    for f in (100, 1000, 10000):
        img[int(np.argmin(np.abs(hz - f))), ::4] = 120
    wave = np.zeros((110, width, 3))
    for k in range(width):
        seg = x[k * hop:(k + 1) * hop] / (np.max(np.abs(x)) + 1e-12)
        wave[int(54 - 50 * seg.max()):int(56 - 50 * seg.min()), k] = 200
    step = SR if len(x) > 3 * SR else SR // 10
    for k in range(0, len(x), step):
        wave[100:, min(width - 1, k // hop)] = (90, 200, 255)
    img = np.concatenate([wave, img]).astype(np.uint8)
    chunk = lambda tag, data: struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    rows = b''.join(b'\0' + r.tobytes() for r in img)
    with open(path, 'wb') as out:
        out.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, len(img), 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))


def main():
    args = sys.argv[1:]
    png = None
    if '--png' in args:
        i = args.index('--png')
        png = args[i + 1]
        del args[i:i + 2]
    sfx = json.load(open(os.path.join(AUDIO, 'manifest.json'), encoding='utf8'))['sfx']
    ids = [i for i in sorted(sfx) if (any(i.startswith(a) for a in args) if args else i in EXPECT)]
    clips = [(i, k + 1, bool(sfx[i].get('loop'))) for i in ids for k in range(len(sfx[i]['clips']))]
    with ThreadPoolExecutor(3) as pool:
        audio = list(pool.map(lambda c: decode(os.path.join(AUDIO, 'sfx', f'{c[0]}_{c[1]}.webm')), clips))
    print(HEADER)
    bad = 0
    for (sid, k, loop), x in zip(clips, audio):
        m = measure(x, loop, EXPECT.get(sid, {}).get('band'))
        p = problems(sid, m, loop)
        bad += bool(p)
        print(line(f'{sid}_{k}', m) + (f"   <- {'; '.join(p)}" if p else ''))
        if png:
            os.makedirs(png, exist_ok=True)
            picture(os.path.join(png, f'{sid}_{k}.png'), x, loop)
    missing = [i for i in EXPECT if i not in sfx] if not args else []
    print(f'{len(clips)} clips, {bad} with a problem' + (f'; not built: {", ".join(missing)}' if missing else ''))
    return 1 if bad or missing else 0


if __name__ == '__main__':
    sys.exit(main())
