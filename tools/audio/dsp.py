"""Offline DSP toolkit behind HARDPAN's effects, voices and score.

Mono signals are (n,) float64 arrays, stereo is (2, n). Times are seconds, gains linear unless a name ends in _db.
Every random choice comes from rng('some', 'key'), so a rebuild gives the same files.
"""
import ctypes, fcntl, hashlib, json, math, os, subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy import signal as sg
from scipy.ndimage import maximum_filter1d, uniform_filter1d

SR = 44100
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'public/assets/audio'
MANIFEST = ROOT / 'src/audio/manifest.json'
TMP = Path(os.environ.get('HP_AUDIO_TMP') or Path(tempfile.gettempdir()) / 'hp-audio')
TMP.mkdir(parents=True, exist_ok=True)

# ── C kernels ────────────────────────────────────────────────────────────────
def _lib():
    src = (HERE / 'kernels.c').read_bytes(); so = TMP / f'kernels-{hashlib.sha1(src).hexdigest()[:10]}.so'
    if not so.exists():
        tmp = so.with_suffix(f'.{os.getpid()}.so'); subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', '-o', str(tmp), str(HERE / 'kernels.c'), '-lm'], check=True); tmp.replace(so)
    return ctypes.CDLL(str(so))
K = _lib(); _p = np.ctypeslib.ndpointer(np.float64, flags='C_CONTIGUOUS'); _i = np.ctypeslib.ndpointer(np.int32, flags='C_CONTIGUOUS'); _d, _n = ctypes.c_double, ctypes.c_int
K.resbank.argtypes = [_p, _n, _p, _p, _p, _n, _d, _p]; K.modal.argtypes = [_n, _p, _p, _p, _p, _i, _n, _d, _d, _d, _p]; K.svf.argtypes = [_p, _n, _p, _p, _n, _d, _p]
K.follow.argtypes = [_p, _n, _d, _d, _d, _p]; K.ladder.argtypes = [_p, _n, _p, _d, _d, _d, _p]; K.string.argtypes = [_p, _n, _d, _d, _d, _d, _d, _d, _d, _d, _p]
K.bowed.argtypes = [_n, _p, _p, _p, _p, _p, _n, _d, _d, _p, _d, _p]; K.readat.argtypes = [_p, _n, _p, _n, _n, _p]; K.grains.argtypes = [_p, _n, _i, _p, _p, _p, _n, _n, _p, _n]
def A(x, n=None): x = np.ascontiguousarray(x, dtype=np.float64); return x if n is None or x.ndim else np.full(n, float(x))

# ── Basics ───────────────────────────────────────────────────────────────────
def N(dur): return int(round(dur * SR))
def T(dur): return np.arange(N(dur)) / SR
def db(x): return 10 ** (np.asarray(x) / 20)
def todb(x): return 20 * np.log10(np.maximum(np.abs(x), 1e-12))
def rng(*key): return np.random.default_rng(int.from_bytes(hashlib.sha1(repr(key).encode()).digest()[:8], 'little'))
def zeros(dur, ch=1): return np.zeros(N(dur)) if ch == 1 else np.zeros((ch, N(dur)))
def fit(x, n):
    """Pad or cut to n samples."""
    m = x.shape[-1]; return x[..., :n] if m >= n else np.concatenate([x, np.zeros(x.shape[:-1] + (n - m,))], -1)
def add(buf, x, at=0.0, g=1.0, loop=False):
    """Mix x into buf starting at `at` seconds. With loop, whatever runs past the end wraps to the start."""
    s = int(round(at * SR)); n = buf.shape[-1]
    if x.ndim < buf.ndim: x = np.stack([x] * buf.shape[0])
    if loop:
        idx = (s + np.arange(x.shape[-1])) % n
        if buf.ndim == 1: np.add.at(buf, idx, x * g)
        else:
            for c in range(buf.shape[0]): np.add.at(buf[c], idx, x[c] * g)
        return buf
    if s < 0: x = x[..., -s:]; s = 0
    m = min(x.shape[-1], n - s)
    if m > 0: buf[..., s:s + m] += x[..., :m] * g
    return buf
def _soft(x):
    n = x.shape[-1]; k = min(n // 4, 700); e = np.abs(x[..., n - 40:]).max() if n > 200 else 0
    if e < 1e-4: return x
    x = x.copy(); x[..., n - k:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(k) / k); return x
def mix(*parts, dur=None):
    """mix((x, gain[, at]), ...) into a buffer long enough for all of them."""
    ps = [(p if isinstance(p, tuple) else (p, 1.0)) for p in parts]; n = max(int(round((p[2] if len(p) > 2 else 0) * SR)) + p[0].shape[-1] for p in ps) if dur is None else N(dur)
    out = np.zeros((2, n) if any(p[0].ndim == 2 for p in ps) else n)
    for p in ps: add(out, _soft(p[0]), p[2] if len(p) > 2 else 0, p[1])  # no layer may stop dead
    return out
def norm(x, peak_db=-1.0): return x * (db(peak_db) / max(np.abs(x).max(), 1e-9))
def rms(x): return float(np.sqrt(np.mean(np.square(x))))
def unit(x): return x / max(rms(x), 1e-9)
def stereo(x, pan=0.0): a = (pan + 1) * math.pi / 4; return np.stack([x * math.cos(a), x * math.sin(a)]) * math.sqrt(2)
def mono(x): return x if x.ndim == 1 else x.mean(0)
def rev(x): return x[..., ::-1].copy()
def fades(x, a=0.002, b=0.01):
    x = x.copy(); n = x.shape[-1]; i, o = min(N(a), n), min(N(b), n)
    if i > 0: x[..., :i] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(i) / i)
    if o > 0: x[..., n - o:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(o) / o)
    return x

# ── Envelopes ────────────────────────────────────────────────────────────────
def dec(dur, tau, att=0.0004, hold=0.0):
    """Fast rise, optional hold, exponential fall with time constant tau."""
    t = T(dur); e = np.where(t < att, 0.5 - 0.5 * np.cos(np.pi * np.minimum(t / max(att, 1e-6), 1)), np.exp(-np.maximum(t - att - hold, 0) / tau)); return e
def curve(dur, *pts, exp=False):
    """Breakpoints (time, value); exp interpolates in log space."""
    t = T(dur); x, y = zip(*pts); return np.exp(np.interp(t, x, np.log(np.maximum(y, 1e-5)))) if exp else np.interp(t, x, y)
def smooth(x, sec): n = max(1, N(sec)); return uniform_filter1d(uniform_filter1d(x, n, mode='nearest'), n, mode='nearest')
def wander(dur, rate, r, loop=False):
    """Smooth random curve in about -1..1 changing `rate` times a second; periodic with loop."""
    m = max(2, int(math.ceil(dur * rate))); v = r.uniform(-1, 1, m); n = N(dur); p = np.arange(n) / n * m
    if not loop: v = np.append(v, r.uniform(-1, 1, 3))
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); L = len(v); return v[i % L] * (1 - f) + v[(i + 1) % L] * f

# ── Filters (RBJ biquads and Butterworth sections; `c` = circular for loops) ─
def _run(sos, x, c=False):
    if not c: return sg.sosfilt(sos, x, axis=-1)
    n = x.shape[-1]; w = np.fft.rfftfreq(n) * 2 * np.pi; h = np.ones(len(w), complex); z = np.exp(-1j * w)
    for s in np.atleast_2d(sos): h *= (s[0] + s[1] * z + s[2] * z * z) / (s[3] + s[4] * z + s[5] * z * z)
    return np.fft.irfft(np.fft.rfft(x, axis=-1) * h, n, axis=-1)
_nyq = SR / 2 * 0.98
def lp(x, f, o=2, c=False): return x if f >= _nyq else _run(sg.butter(o, f, 'low', fs=SR, output='sos'), x, c)
def hp(x, f, o=2, c=False): return _run(sg.butter(o, f, 'high', fs=SR, output='sos'), x, c)
def bp(x, f1, f2, o=2, c=False): return lp(hp(x, f1, o, c), f2, o, c)
def _rbj(kind, f, q, g=0.0):
    w = 2 * math.pi * min(f, _nyq) / SR; cs, sn = math.cos(w), math.sin(w); al = sn / (2 * q); a = 10 ** (g / 40)
    if kind == 'res': b, d = (al, 0, -al), (1 + al, -2 * cs, 1 - al)
    elif kind == 'notch': b, d = (1, -2 * cs, 1), (1 + al, -2 * cs, 1 - al)
    elif kind == 'peak': b, d = (1 + al * a, -2 * cs, 1 - al * a), (1 + al / a, -2 * cs, 1 - al / a)
    elif kind == 'ap': b, d = (1 - al, -2 * cs, 1 + al), (1 + al, -2 * cs, 1 - al)
    else:
        s = 1 if kind == 'low' else -1; r = 2 * math.sqrt(a) * al
        b = (a * ((a + 1) - s * (a - 1) * cs + r), s * 2 * a * ((a - 1) - s * (a + 1) * cs), a * ((a + 1) - s * (a - 1) * cs - r)); d = ((a + 1) + s * (a - 1) * cs + r, -s * 2 * ((a - 1) + s * (a + 1) * cs), (a + 1) + s * (a - 1) * cs - r)
    return np.array([[b[0] / d[0], b[1] / d[0], b[2] / d[0], 1, d[1] / d[0], d[2] / d[0]]])
def res(x, f, q=5, c=False): return _run(_rbj('res', f, q), x, c)
def notch(x, f, q=3, c=False): return _run(_rbj('notch', f, q), x, c)
def peak(x, f, g, q=1, c=False): return _run(_rbj('peak', f, q, g), x, c)
def lowshelf(x, f, g, q=0.7, c=False): return _run(_rbj('low', f, q, g), x, c)
def highshelf(x, f, g, q=0.7, c=False): return _run(_rbj('high', f, q, g), x, c)
def svf(x, fc, q=0.707, mode='lp'):
    """Time-varying filter: fc and q may be arrays."""
    if x.ndim == 2: return np.stack([svf(c, fc, q, mode) for c in x])
    n = len(x); y = np.zeros(n); K.svf(A(x), n, A(np.broadcast_to(fc, n)), A(np.broadcast_to(q, n)), {'lp': 0, 'bp': 1, 'hp': 2}[mode], SR, y); return y
def ladder(x, fc, reso=0.2, drive=1.0): n = len(x); y = np.zeros(n); K.ladder(A(x), n, A(np.broadcast_to(fc, n)), reso, drive, SR, y); return y

# ── Sources ──────────────────────────────────────────────────────────────────
def white(dur, r, ch=1): return r.standard_normal(N(dur)) if ch == 1 else r.standard_normal((ch, N(dur)))
def spec_noise(n, fn, r):
    """Noise with magnitude response fn(freq). Exactly periodic over n samples, so it loops without a seam."""
    f = np.fft.rfftfreq(n, 1 / SR); m = fn(np.maximum(f, 1e-3)); m[0] = 0; return unit(np.fft.irfft(m * np.exp(1j * r.uniform(0, 2 * np.pi, len(f))) * np.sqrt(-np.log(r.uniform(1e-9, 1, len(f)))), n))
def pink(dur, r, lo=20): return spec_noise(N(dur), lambda f: 1 / np.sqrt(np.maximum(f, lo)) * (f > lo * 0.5), r)
def brown(dur, r, lo=20): return spec_noise(N(dur), lambda f: 1 / np.maximum(f, lo) * (f > lo * 0.5), r)
def phase(freq): return 2 * np.pi * np.cumsum(A(freq)) / SR
def sine(freq, dur=None, ph=0.0): f = np.full(N(dur), float(freq)) if np.ndim(freq) == 0 else freq; return np.sin(phase(f) + ph)
def drop(dur, f0, f1, tau, ph=0.0):
    """Sine falling from f0 to f1 with time constant tau: the body of kicks, shots and slams."""
    return np.sin(phase(f1 + (f0 - f1) * np.exp(-T(dur) / tau)) + ph)
def saw(freq, dur=None, ph=0.0):
    """Band-limited sawtooth (PolyBLEP)."""
    f = np.full(N(dur), float(freq)) if np.ndim(freq) == 0 else A(freq); dt = f / SR; p = (np.cumsum(dt) + ph) % 1.0; y = 2 * p - 1; a = p < dt; t = p[a] / dt[a]; y[a] -= t + t - t * t - 1; b = p > 1 - dt; t = (p[b] - 1) / dt[b]; y[b] -= t * t + t + t + 1; return y
def pulse(freq, dur=None, width=0.5): f = np.full(N(dur), float(freq)) if np.ndim(freq) == 0 else A(freq); return 0.5 * (saw(f) - saw(f, ph=width))
def hitpulse(n, at, width, amp=1.0):
    """Contact force of one blow: a raised half-sine `width` seconds long. Short = hard and bright, long = soft and dull."""
    x = np.zeros(n); w = max(2, N(width)); s = int(at * SR); p = np.sin(np.pi * (np.arange(w) + 0.5) / w) ** 1.5; p *= amp / p.sum(); m = min(w, n - s); x[s:s + m] += p[:m]; return x

# ── Modal synthesis ──────────────────────────────────────────────────────────
def modal(dur, f, a, t60, ph=None, at=None, drop=0.0, dropt=0.05):
    f = A(np.atleast_1d(f)); m = len(f); y = np.zeros(N(dur)); K.modal(len(y), f, A(np.broadcast_to(t60, m)), A(np.broadcast_to(a, m)), A(np.zeros(m) if ph is None else np.broadcast_to(ph, m)), np.ascontiguousarray(np.zeros(m, np.int32) if at is None else np.broadcast_to(np.round(np.asarray(at) * SR), m), dtype=np.int32), m, drop, dropt, SR, y); return y
def ring(x, modes, tail=0.0):
    """Drive a set of modes (f, a, t60) with any force signal x."""
    f, a, t = modes; x = A(np.concatenate([x, np.zeros(N(tail))]) if tail else x); y = np.zeros(len(x)); K.resbank(x, len(x), A(f), A(t), A(a), len(f), SR, y); return y
def _loss(f, t0, f1, p): return t0 / (1 + (np.asarray(f) / f1) ** p)
def plate(a, b, h, r, t0=0.6, f1=900, p=1.0, fmax=9000, fmin=20, hit=None, keep=260, tilt=0.0, spread=0.01, mat=1527.0):
    """Modes of a rectangular steel plate a x b metres, h thick, struck at a point: (f, amp, t60)."""
    c = math.pi / 2 * mat * h; M = int(math.sqrt(fmax / c) * a) + 2; Q = int(math.sqrt(fmax / c) * b) + 2; m, n = np.meshgrid(np.arange(1, M + 1), np.arange(1, Q + 1)); m, n = m.ravel(), n.ravel(); f = c * ((m / a) ** 2 + (n / b) ** 2); k = (f < fmax) & (f > fmin); m, n, f = m[k], n[k], f[k]
    x, y = hit if hit else (r.uniform(0.15, 0.85), r.uniform(0.15, 0.85)); u, v = r.uniform(0.1, 0.9, 2); g = np.sin(m * np.pi * x) * np.sin(n * np.pi * y) * np.sin(m * np.pi * u) * np.sin(n * np.pi * v); g = g * (f / 500.0) ** tilt; f = f * (1 + r.normal(0, spread, len(f)))
    if len(f) > keep: i = np.argsort(-np.abs(g))[:keep]; f, g = f[i], g[i]
    g = g / max(np.sqrt((g ** 2).sum()), 1e-9); return f, g, _loss(f, t0, f1, p) * r.uniform(0.7, 1.3, len(f))
FREE_BAR = np.array([1, 2.7565, 5.4039, 8.9330, 13.3443, 18.6379, 24.8138, 31.8722]); CLAMPED = np.array([1, 6.2669, 17.5475, 34.3861, 56.8426]); DISC = np.array([1, 1.730, 2.328, 3.910, 4.110, 6.300, 6.710, 8.380, 9.410, 10.83, 13.13]); DRUM = np.array([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.600, 3.652, 4.060, 4.154])
def bar(f0, r, t0=1.0, f1=2500, p=1.0, ratios=FREE_BAR, tilt=-0.4, spread=0.012, split=0.004):
    """A few well separated inharmonic partials, each split into a beating pair as real castings and pipes are."""
    f = np.repeat(f0 * ratios, 2) * (1 + r.normal(0, spread, len(ratios) * 2)) * np.tile([1, 1 + split], len(ratios)); a = np.repeat(ratios ** tilt, 2) * r.uniform(0.5, 1, len(f)); k = f < SR * 0.45; f, a = f[k], a[k]; return f, a / np.sqrt((a ** 2).sum()), _loss(f, t0, f1, p) * r.uniform(0.75, 1.25, len(f))
def join(*sets): return tuple(np.concatenate([np.asarray(s[i]) * (s[3] if i == 1 and len(s) > 3 else 1) for s in sets]) for i in range(3))
def bowed(vb, fn, modes, r, sharp=8.0, noise=0.2):
    """Stick-slip friction driving a modal body: squeals, groans, bowed metal."""
    n = len(vb); f, a, t = modes; y = np.zeros(n); K.bowed(n, A(vb), A(np.broadcast_to(fn, n)), A(f), A(t), A(a), len(f), sharp, noise, A(r.standard_normal(n)), SR, y); return y
def string(exc, f0, t60=3.0, bright=0.6, stiff=0.0, drop=0.0, dropt=0.05):
    """Karplus-Strong with exact tuning: the delay of the loss and stiffness filters at f0 is taken off the loop. t60 is that of the fundamental."""
    a = 0.1 + 0.9 * bright; w = 2 * math.pi * f0 / SR; c = math.atan2((1 - a) * math.sin(w), 1 - (1 - a) * math.cos(w)) / w; h = a / math.hypot(1 - (1 - a) * math.cos(w), (1 - a) * math.sin(w))
    if stiff > 0: z = complex(math.cos(w), -math.sin(w)); g = (z - stiff) / (1 - stiff * z); c += -2 * math.atan2(g.imag, g.real) / w
    y = np.zeros(len(exc)); K.string(A(exc), len(exc), f0, 1 / max(1e-6, 1 / t60 + f0 * math.log10(h) / 3), bright, stiff, c, drop, dropt, SR, y); return y

# ── Granular ─────────────────────────────────────────────────────────────────
def grains(n, bank, at, gain, rate, which, loop=False): y = np.zeros(n); K.grains(A(bank), bank.shape[1], np.ascontiguousarray(which, dtype=np.int32), A(at), A(gain), A(rate), len(at), int(loop), y, n); return y
def scatter(dur, density, r, loop=False):
    """Poisson event times in samples; density in events per second, a number or a curve of N(dur) samples."""
    n = N(dur); d = np.broadcast_to(density, n); c = np.cumsum(d) / SR; m = r.poisson(c[-1]); return np.sort(np.interp(r.uniform(0, c[-1], m), c, np.arange(n)))

# ── Shaping ──────────────────────────────────────────────────────────────────
def over(x, fn, os=4): y = fn(sg.resample_poly(x, os, 1, axis=-1)); return sg.resample_poly(y, 1, os, axis=-1)[..., :x.shape[-1]]
def sat(x, drive=1.0, bias=0.0, os=4): b = math.tanh(bias); return over(x, lambda v: (np.tanh(v * drive + bias) - b), os)
def clip(x, th=0.9, os=4):
    """Linear up to 60 % of the threshold, then a smooth knee into a hard ceiling."""
    k = th * 0.6; return over(x, lambda v: np.where(np.abs(v) < k, v, np.sign(v) * (k + (th - k) * np.tanh((np.abs(v) - k) / (th - k)))), os)
def follow(x, att=0.002, rel=0.05): x = np.abs(x).max(0) if x.ndim == 2 else x; y = np.zeros(len(x)); K.follow(A(x), len(x), att, rel, SR, y); return y
def comp(x, thr=-20, ratio=4, att=0.003, rel=0.08, knee=6, makeup=0, key=None, hpf=None):
    k = x if key is None else key; k = hp(k, hpf) if hpf else k; e = todb(follow(k, att, rel)); o = e - thr; g = np.where(o <= -knee / 2, 0, np.where(o >= knee / 2, o, (o + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1); return x * db(g + makeup)
def limit(x, ceil=-1.0, look=0.0015, rel=0.06):
    p = np.abs(x).max(0) if x.ndim == 2 else np.abs(x); c = float(db(ceil)); w = max(1, N(look)); pk = maximum_filter1d(p, 2 * w + 1); need = np.minimum(1, c / np.maximum(pk, 1e-9)); g = 1 - follow(1 - need, 1e-6, rel); g = np.minimum(uniform_filter1d(g, w), 1); y = x * g; return np.clip(y, -c, c)
def transient(x, attack=6.0, sustain=0.0, fast=0.0008, slow=0.03):
    """Lift (or cut) the leading edge and the body separately, in dB."""
    a, b = follow(x, fast, 0.03), follow(x, slow, 0.03); d = np.clip((a - b) / np.maximum(a, 1e-6), 0, 1); return x * db(attack * d + sustain * (1 - d))
def trim(x, thr=-60, keep=0.0): p = np.abs(x).max(0) if x.ndim == 2 else np.abs(x); i = np.nonzero(p > p.max() * db(thr))[0]; return x[..., max(0, i[0] - N(keep)):i[-1] + 1]
def tail(x, thr=-58, fade=0.05):
    """Cut trailing silence and fade the last part."""
    p = np.abs(x).max(0) if x.ndim == 2 else np.abs(x); e = maximum_filter1d(p, N(0.02)); i = np.nonzero(e > p.max() * db(thr))[0]; y = x[..., :min(x.shape[-1], i[-1] + 1)]; return fades(y, 0, min(fade, y.shape[-1] / SR / 3))
def warp(x, pos, loop=False):
    if x.ndim == 2: return np.stack([warp(c, pos, loop) for c in x])
    y = np.zeros(len(pos)); K.readat(A(x), len(x), A(pos), len(pos), int(loop), y); return y
def rate(x, r): return warp(x, np.arange(int(x.shape[-1] / r)) * r)
def chorus(x, r, depth=0.0015, hz=0.6, base=0.012, ch=2):
    n = x.shape[-1]; t = np.arange(n) / SR; m = mono(x); return np.stack([warp(m, np.arange(n) - SR * (base + depth * np.sin(2 * np.pi * hz * t + p))) for p in r.uniform(0, 2 * np.pi, ch)])
def rubber(x, semis=0.0, tempo=1.0, formant=False):
    """Pitch or time change through ffmpeg's rubberband."""
    a, b = TMP / f'rb-{os.getpid()}-a.wav', TMP / f'rb-{os.getpid()}-b.wav'; write_wav(a, x * 0.5); o = f"rubberband=pitch={2 ** (semis / 12):.6f}:tempo={tempo:.5f}:transients=mixed" + (':formant=preserved' if formant else ''); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(a), '-af', o, '-c:a', 'pcm_f32le', str(b)], check=True); y = read_wav(b); return y * 2

# ── Space ────────────────────────────────────────────────────────────────────
def conv(x, ir):
    """Convolve; stereo in, stereo IR or both give stereo out. Length is the sum of both."""
    if x.ndim == 1 and ir.ndim == 1: return sg.fftconvolve(x, ir)
    x2 = np.stack([x, x]) if x.ndim == 1 else x; i2 = np.stack([ir, ir]) if ir.ndim == 1 else ir; return np.stack([sg.fftconvolve(x2[c], i2[c]) for c in range(2)])
def cconv(x, ir):
    """Circular convolution for loops."""
    n = x.shape[-1]; m = int(math.ceil(ir.shape[-1] / n)) * n; f = fit(ir, m); f = f.reshape(f.shape[:-1] + (-1, n)).sum(-2); return np.fft.irfft(np.fft.rfft(x, axis=-1) * np.fft.rfft(f, axis=-1), n, axis=-1)
def decay_ir(dur, bands, r, ch=2, pre=0.0, build=0.0):
    """Diffuse tail: noise split in octave-ish bands, each with its own (centre Hz, T60 s, gain)."""
    n = N(dur); t = np.arange(n) / SR; f = np.fft.rfftfreq(n, 1 / SR); out = np.zeros((ch, n)); cs = [b[0] for b in bands]
    for i, (c, t60, g) in enumerate(bands):
        lo = 0 if i == 0 else math.sqrt(cs[i - 1] * c); hi = 1e9 if i == len(bands) - 1 else math.sqrt(c * cs[i + 1]); w = 1 / (1 + (lo / np.maximum(f, 1e-3)) ** 8) / (1 + (f / hi) ** 8)
        for k in range(ch): out[k] += np.fft.irfft(np.fft.rfft(r.standard_normal(n)) * w, n) * np.exp(-6.9078 * t / t60) * g
    if build: out *= 1 - np.exp(-t / build)
    if pre: out = np.concatenate([np.zeros((ch, N(pre))), out], 1)
    return out if ch > 1 else out[0]
def taps(dur, list_, ch=2):
    """Discrete reflections: (time s, gain, lowpass Hz, pan -1..1)."""
    out = np.zeros((2, N(dur)))
    for t, g, f, pan in list_:
        k = np.zeros(N(0.02)); k[0] = 1; k = lp(k, f, 1); add(out, stereo(k, pan) * g * 0.707, t)
    return out if ch == 2 else out.mean(0) * 1.414

# ── Loudness and reports ─────────────────────────────────────────────────────
_KW = np.vstack([np.array([[1.5308412300498355, -2.6509799951536985, 1.1690790799210682, 1, -1.6636551132560204, 0.7125954280732254]]), np.array([[1, -2, 1, 1, -1.9891696736297957, 0.9891990357870394]])])
def kweight(x): return sg.sosfilt(_KW, x, axis=-1)
def lufs(x):
    """Gated integrated loudness (BS.1770), mono counted once."""
    k = np.atleast_2d(kweight(x)); w, h = N(0.4), N(0.1)
    if k.shape[1] < w: return -0.691 + 10 * math.log10(max((k ** 2).mean(1).sum(), 1e-12))
    c = np.cumsum(np.pad((k ** 2).sum(0), (1, 0))); s = np.arange(0, k.shape[1] - w + 1, h); z = np.maximum((c[s + w] - c[s]) / w, 1e-12); l = -0.691 + 10 * np.log10(z); g = z[l > -70]
    if not len(g): return -70.0
    g2 = z[l > max(-70, -0.691 + 10 * math.log10(g.mean()) - 10)]; return -0.691 + 10 * math.log10(g2.mean())
def loud(x, win=0.125):
    """Loudest 125 ms, K-weighted, in dB: how loud a short sound seems. The runtime mixes with this number."""
    k = np.atleast_2d(kweight(x)); w = N(win); p = np.pad((k ** 2).sum(0), (w, w)); c = np.cumsum(p); return -0.691 + 10 * math.log10(max((c[w:] - c[:-w]).max() / w, 1e-12))
OCT = (63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000)
def loudest(x, win): m = mono(x); w = min(N(win), len(m)); c = np.cumsum(np.pad(kweight(m) ** 2, (w, 0))); return max(0, int(np.argmax(c[w:] - c[:-w])) + 1 - w)
def octaves(x, win=0.1, at=None):
    """Octave-band levels (dB below the strongest) over the loudest `win` seconds, or the window starting at sample `at`: the tone colour of the hit itself."""
    m = mono(x); w = min(N(win), len(m)); i = loudest(x, win) if at is None else at; s = np.abs(np.fft.rfft(m[i:i + w], max(w, 8192))) ** 2; f = np.fft.rfftfreq(max(w, 8192), 1 / SR); l = np.array([10 * math.log10(s[(f >= o / 1.414) & (f < o * 1.414)].sum() + 1e-20) for o in OCT]); return np.round(l - l.max()).astype(int)
def stats(x):
    m = mono(x); s = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR); return dict(dur=round(x.shape[-1] / SR, 3), crest=round(float(todb(np.abs(x).max()) - todb(rms(x))), 1), loud=round(loud(x), 1), centroid=int((s * f).sum() / max(s.sum(), 1e-20)), dc=round(float(abs(m.mean())), 5), oct=' '.join(f'{v:4d}' for v in octaves(x)), decay=decay_table(x), clicks=clicks(x))

def minphase(mag):
    """Minimum-phase spectrum for a magnitude response given on an rfft grid."""
    n = (len(mag) - 1) * 2; c = np.fft.irfft(np.log(np.maximum(mag, 1e-6)), n); w = np.zeros(n); w[0] = w[n // 2] = 1; w[1:n // 2] = 2; return np.exp(np.fft.rfft(c * w))
def match(x, target, win=0.1, amount=1.0, passes=2, limit_db=14, c=False):
    """Equalise so that the octave balance of the loudest `win` seconds follows `target` (dB for 63 Hz .. 16 kHz, strongest = 0).
    This is how the recipes are voiced without ears: the balance is designed, the layers supply the texture."""
    target = np.asarray(target, float); at = loudest(x, win)  # chosen once, so the window cannot wander as the balance changes
    for _ in range(passes):
        have = octaves(x, win, at).astype(float); g = np.clip((target - target.max()) - (have - have.max()), -limit_db, limit_db) * amount; g -= g.mean(); n = 8192; f = np.fft.rfftfreq(n, 1 / SR); m = 10 ** (np.interp(np.log2(np.maximum(f, 20)), np.log2(OCT), g) / 20); h = np.fft.irfft(minphase(m), n)[:4096] * np.concatenate([np.ones(3072), np.linspace(1, 0, 1024)]); m2 = x.shape[-1]
        x = (cconv(x, h) if c else sg.fftconvolve(x, h if x.ndim == 1 else h[None], axes=-1)[..., :m2])
    return x
def clicks(x, thr=9.0):
    """Isolated steps that no transient explains: times where the second difference jumps far above its surroundings on both sides."""
    m = mono(x); d = np.abs(np.diff(m, 2)); w = N(0.004); med = np.maximum(np.maximum(np.roll(maximum_filter1d(d, w), w), np.roll(maximum_filter1d(d, w), -w)), 2e-4); k = np.nonzero((d > thr * med))[0]; k = k[(k > N(0.03)) & (k < len(m) - N(0.002))]; return sorted({round(float(i / SR), 2) for i in k})
def decay_table(x, at=(5, 15, 30, 60, 120, 250, 500, 1000, 2000)):
    """Level after the peak, in dB, at the given milliseconds."""
    m = np.abs(mono(x)); e = np.sqrt(np.maximum(uniform_filter1d(np.pad(m ** 2, (0, N(0.02))), N(0.008)), 1e-14)); i = int(np.argmax(e)); return ' '.join(f'{int(round(float(todb(e[min(len(e) - 1, i + N(t / 1000))] / e[i]))))}' if i + N(t / 1000) < len(m) else '.' for t in at)

# ── Files ────────────────────────────────────────────────────────────────────
def write_wav(path, x):
    import soundfile as sf; sf.write(str(path), np.atleast_2d(x).T.astype(np.float32), SR, subtype='FLOAT')
def read_wav(path, sr=SR):
    import soundfile as sf; x, s = sf.read(str(path), dtype='float64', always_2d=True); x = x.T
    if s != sr: g = math.gcd(int(s), sr); x = sg.resample_poly(x, sr // g, int(s) // g, axis=-1)
    return x[0] if x.shape[0] == 1 else x
def mp3(path, x, q=4, kbps=None):
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True); w = TMP / f'enc-{os.getpid()}.wav'; write_wav(w, x)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(w), '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libmp3lame', *(['-b:a', f'{kbps}k'] if kbps else ['-q:a', str(q)]), str(path)], check=True)
PAD = 0.1  # loops carry this much of themselves before and after, so the loop points survive any decoder delay
_pending = {}
def export(name, takes, loop=False, q=4, kbps=None, peak_db=-1.0, folder='sfx', keep_wav=True):
    """Write one sound (a list of variations) and note it in the manifest. Loops must be exactly periodic."""
    takes = takes if isinstance(takes, list) else [takes]; e = dict(files=[], dur=[], loud=[], ch=1 if takes[0].ndim == 1 else 2); d = OUT / folder; d.mkdir(parents=True, exist_ok=True)
    for old in d.glob(f'{name}_*.mp3'):
        if old.stem[len(name) + 1:].isdigit(): old.unlink()
    for i, x in enumerate(takes):
        x = x - (x.mean(-1, keepdims=True) if loop else 0); x = norm(x, peak_db); assert np.isfinite(x).all(), name; n = x.shape[-1]; e['loud'].append(round(loud(x) if not loop else lufs(x), 1)); e['dur'].append(round(n / SR, 4))
        if keep_wav: (TMP / 'wav').mkdir(exist_ok=True); write_wav(TMP / 'wav' / f'{name}_{i + 1}.wav', x)
        if loop: p = N(PAD); x = np.concatenate([x[..., -p:], x, x[..., :p]], -1); e['loop'] = [PAD, round(n / SR, 6)]
        f = f'{folder}/{name}_{i + 1}.mp3'; mp3(OUT / f, x, q, kbps); e['files'].append(f)
    _pending[name] = e; return e
def extend(name, n, takes, q=4, peak_db=-1.0, folder='sfx'):
    """Add takes n+1, n+2, ... to a sound whose first n files ship already; those files are not touched."""
    e = json.loads(MANIFEST.read_text())[folder][name]; e = {k: (v[:n] if isinstance(v, list) and k != 'loop' else v) for k, v in e.items()}; assert len(e['files']) == n and 'loop' not in e, name
    for i, x in enumerate(takes): x = norm(x, peak_db); f = f'{folder}/{name}_{n + i + 1}.mp3'; e['loud'].append(round(loud(x), 1)); e['dur'].append(round(x.shape[-1] / SR, 4)); mp3(OUT / f, x, q); e['files'].append(f)
    _pending[name] = e; return e
def flush(section='sfx'):
    """Merge what this process exported into the manifest; safe with several builders running."""
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    with open(TMP / 'manifest.lock', 'w') as lk:
        fcntl.flock(lk, fcntl.LOCK_EX); m = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
        m.setdefault(section, {}).update(_pending); m[section] = dict(sorted(m[section].items())); t = MANIFEST.with_suffix('.tmp'); t.write_text('{\n' + ',\n'.join(f'"{s}": {{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in m[s].items()) + '\n}' for s in sorted(m)) + '\n}\n'); t.replace(MANIFEST)
    _pending.clear()
