"""Building blocks shared by all effect recipes: blasts, blows, scrapes, servos, spaces. Recipes register themselves with @sfx."""
from functools import lru_cache
from dsp import *

REG = {}
def sfx(name, takes=1, loop=False, q=5, peak=-1.0):
    """Register fn(r, i) -> signal as sound `name` with `takes` variations. r is a seeded generator per take."""
    def deco(fn): REG[name] = dict(fn=fn, takes=takes, loop=loop, q=q, peak=peak); return fn
    return deco

# ── Pressure waves ───────────────────────────────────────────────────────────
def friedlander(dur, tp, b=1.4, at=0.0): t = T(dur) - at; return np.where(t >= 0, (1 - t / tp) * np.exp(-b * np.maximum(t, 0) / tp), 0)
def nwave(dur, w, at=0.0, rise=0.00004):
    """Shock from something supersonic: up, straight down through zero, back up."""
    t = T(dur) - at; x = np.where((t >= 0) & (t < w), 1 - 2 * t / w, 0.0); return smooth(x, rise)
def burst(r, dur, bands, att=0.0003, ch=1):
    """Noise whose bands die at their own rates: treble first, bass last. bands: (centre Hz, T60 s, level dB); equal levels sound balanced."""
    n = N(dur); t = np.arange(n) / SR; f = np.fft.rfftfreq(n, 1 / SR); out = np.zeros((ch, n)); cs = [b[0] for b in bands]
    for i, (c, t60, g) in enumerate(bands):
        lo = cs[0] * 0.6 if i == 0 else math.sqrt(cs[i - 1] * c); hi = min(cs[-1] * 1.5, 19000) if i == len(bands) - 1 else math.sqrt(c * cs[i + 1]); w = 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 6) / np.sqrt(1 + (f / hi) ** 6)
        for k in range(ch): b = np.fft.irfft(np.fft.rfft(r.standard_normal(n)) * w, n); out[k] += b / rms(b) * np.exp(-6.9078 * t / t60) * float(db(g))
    a = max(1, N(att)); out[:, :a] *= np.linspace(0, 1, a); out /= np.abs(out[:, :N(0.05)]).max(); out *= taper(n); return out if ch > 1 else out[0]
def taper(n, part=0.35): k = max(1, int(n * part)); w = np.ones(n); w[n - k:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(k) / k); return w
def thump(dur, f0, f1, tau, d, amp=1.0, drive=1.5, att=0.0006): return sat(drop(dur, f0, f1, tau, 0.4) * dec(dur, d, att), drive) / math.tanh(drive) * amp * taper(N(dur))

# ── Spaces ───────────────────────────────────────────────────────────────────
@lru_cache(None)
def flats(dur=1.8, seed=0, slap=1.0, near=1.0, dark=1.0, ch=2):
    """Outdoors on the convoy: hard slaps off neighbouring steel, then a long dark roll across empty salt."""
    r = rng('flats', seed); L = []
    for k in range(7): t = 0.021 * near * (1.55 ** k) * r.uniform(0.9, 1.1); L.append((t, 0.5 * slap * 0.72 ** k * r.uniform(0.7, 1.2), 5200 * 0.78 ** k, r.uniform(-0.9, 0.9)))
    e = taps(dur, [l for l in L if l[0] < dur - 0.03]); d = decay_ir(dur, [(70, dur * 1.0, 0.35), (200, dur * 0.95, 0.75), (600, dur * 0.8, 0.9), (1800, dur * 0.5 * dark, 0.5), (5000, dur * 0.22 * dark, 0.2)], r, 2, 0.02, 0.045); d = fit(d, e.shape[-1]); d *= 0.48 / np.abs(d).max(); out = e + d; return out if ch == 2 else out.mean(0)
@lru_cache(None)
def steelroom(dur=0.6, seed=0, f=140, ch=1):
    """Between containers and tanks: tight flutter with a coloured, boxy decay."""
    r = rng('steelroom', seed); x = decay_ir(dur, [(150, dur * 0.8, 1), (500, dur * 0.9, 1), (1600, dur * 0.7, 0.8), (5000, dur * 0.4, 0.5)], r, 2); m = plate(2.6, 2.4, 0.003, r, dur * 0.8, 1500, 1, 3000, f * 0.5, keep=90); c = np.stack([ring(hitpulse(N(dur), 0, 0.0005), (m[0] * k, m[1], m[2])) for k in (1, 1.013)]); out = x / np.abs(x).max() * 0.6 + c / np.abs(c).max() * 0.5
    return out if ch == 2 else out.mean(0)
def space(x, ir, g, hpf=0, extra=0.0):
    """x plus g times its (rms matched) reverb."""
    w = conv(hp(x, hpf) if hpf else x, ir); n = w.shape[-1]; d = fit(x, n); d = np.stack([d, d]) if w.ndim == 2 and d.ndim == 1 else d; w = w * (np.abs(x).max() / max(np.abs(w).max(), 1e-9)); return d + g * w

# ── Blows, scrapes, motors ───────────────────────────────────────────────────
def clack(r, f=1800, t60=0.08, width=0.0004, body=260, bodyg=0.5, air=0.15, dur=0.25, n=3, spread=0.35):
    """Small mechanism part hitting its stop: a few stiff partials, a dull thump from the housing, a breath of noise."""
    sets = [bar(f * (1 + spread * k * r.uniform(0.7, 1.2)), r, t60 * r.uniform(0.7, 1.2), 5000, ratios=FREE_BAR[:5], tilt=-0.5) + (0.8 ** k,) for k in range(n)]; x = ring(hitpulse(N(dur), 0.0005, width), join(*sets)); x /= np.abs(x).max()
    b = modal(dur, [body, body * 1.62], [1, 0.5], [0.06, 0.045], 0.5, drop=0.25, dropt=0.012) * bodyg; a = hp(white(dur, r), 2500) * dec(dur, 0.004) * air; return x + b + a
def scrape(r, dur, lo=1200, hi=7000, env=None, grit=60, modes=None):
    """Sliding contact: noise broken into irregular micro-catches, optionally heard through a body."""
    n = N(dur); c = smooth(np.abs(r.standard_normal(n)), 1 / grit / 2); c = c / c.max(); x = bp(white(dur, r), lo, hi) * (0.25 + 1.6 * c ** 2); x *= env if env is not None else np.sin(np.pi * np.arange(n) / n) ** 0.7
    return x / max(np.abs(x).max(), 1e-9) if modes is None else (lambda y: y / max(np.abs(y).max(), 1e-9))(x / max(np.abs(x).max(), 1e-9) * 0.35 + (lambda z: z / max(np.abs(z).max(), 1e-9))(ring(x, modes)))
def servo(r, dur, f0, f1, teeth=11, up=0.18, down=0.25, bright=1.0, rough=0.02):
    """Geared electric motor running up, holding and stopping: rotor tone, gear mesh, brush noise, all tied to one speed curve."""
    n = N(dur); t = np.arange(n) / n; s = np.clip(np.minimum(t / up, (1 - t) / down), 0, 1); s = s * s * (3 - 2 * s); sp = (f0 + (f1 - f0) * s) * (1 + rough * wander(dur, 18, r)); p = phase(sp); x = sum(a * np.sin(p * k + r.uniform(0, 6)) for k, a in ((1, 0.35), (2, 0.5), (3, 0.3), (4, 0.22))); m = np.sin(p * teeth / 2 + 0.9 * np.sin(p)) * 0.4 * bright + np.sin(p * teeth) * 0.16 * bright; nz = bp(white(dur, r), 1500, 6500) * 0.05 * (1 + 0.8 * np.sin(p)); y = (x + m + nz) * (s ** 0.5) * (1 + 0.15 * wander(dur, 25, r)); return y / np.abs(y).max()
def air(r, dur, tau, lo=900, hi=9000, att=0.004, sweep=0.5):
    """Pneumatic release."""
    f = hi * (1 - sweep + sweep * np.exp(-T(dur) / tau)); x = svf(hp(white(dur, r), lo), f, 0.6) * dec(dur, tau, att) * taper(N(dur), 0.5); return x / np.abs(x).max()
def sparks(r, dur, dens, lo=2500, hi=9000, loop=False):
    """Electric crackle: dense tiny clicks with their own colours."""
    m = 24; gl = N(0.006); bank = np.stack([fades(res(white(0.006, r), r.uniform(lo, hi), r.uniform(1.5, 6)) * dec(0.006, r.uniform(0.0004, 0.0016)), 0.0001, 0.001) for _ in range(m)]); bank /= np.abs(bank).max(1, keepdims=True); at = scatter(dur, dens, r); return grains(N(dur), bank, at, r.lognormal(-1.2, 0.8, len(at)), r.uniform(0.7, 1.5, len(at)), r.integers(0, m, len(at)), loop)
def clatter(r, dur, count, f=(500, 3500), t60=(0.08, 0.5), settle=0.5, heavy=0.5, width=(0.0002, 0.0012)):
    """Loose steel landing and bouncing: each piece has its own size, pitch and rebound."""
    out = np.zeros(N(dur))
    for _ in range(count):
        s = r.uniform(0, 1); fr = f[0] * (f[1] / f[0]) ** (1 - s * heavy - r.uniform(0, 1 - heavy)); m = bar(fr, r, t60[0] + (t60[1] - t60[0]) * s, 3500, ratios=DISC[:8] if r.random() < 0.5 else FREE_BAR[:6]); t = r.uniform(0, 1) ** 1.5 * dur * settle; v = 0.4 + 0.6 * s; gap = r.uniform(0.09, 0.24) * (0.6 + s); e = r.uniform(0.45, 0.68); force = np.zeros(N(dur))
        while t < dur - 0.05 and v > 0.04 and gap > 0.006: w = r.uniform(*width); force += hitpulse(N(dur), t, w, v * r.uniform(0.7, 1.2)); t += gap; gap *= e; v *= e
        y = ring(force, m); out += y / max(np.abs(y).max(), 1e-9) * (0.3 + 0.7 * s)
    return out / np.abs(out).max()
def whoosh(r, dur, f0, f1, peak_t=0.5, q=1.2, sharp=2.0):
    t = np.arange(N(dur)) / N(dur); e = np.where(t < peak_t, (t / peak_t) ** sharp, ((1 - t) / (1 - peak_t)) ** sharp); f = f0 + (f1 - f0) * e; n = pink(dur, r); return norm((svf(n, f, q, 'bp') + 0.35 * svf(n, f * 2.3, q, 'bp')) * e, 0)
def finish(x, drive=1.0, ceil=-1.0, end=-60, fade=0.05, dcut=26): x = hp(x, dcut, 2); x = norm(x, 0); x = sat(x, drive) if drive > 1 else x; return tail(limit(norm(x, 0.5), ceil), end, fade)
def record(x, target=None, squeeze=(-20, 4, 0.0025, 0.07), drive=1.5, end=-50, fade=0.3, dcut=32, win=0.1, amount=0.9, push=5.0):
    """What a loud event goes through before it reaches a speaker in a film: voiced, compressed so the body stands up behind the crack, clipped.
    push: dB driven into the final clipper; more = denser, less peak."""
    x = hp(x, dcut, 3); x = match(x, target, win, amount) if target is not None else x; x = norm(x, 0); x = comp(x, *squeeze) if squeeze else x; x = sat(norm(x, 0), drive); x = match(x, target, win, amount * 0.7, 1) if target is not None else x
    return tail(limit(clip(norm(x, push), 1.0), -1.0, 0.001, 0.04), end, fade)

# ── Loop helpers: run a filter twice round and keep the second lap, so state at the seam matches ─
def lap(fn, x): n = x.shape[-1]; return fn(np.concatenate([x, x], -1))[..., n:2 * n]
def lsat(x, drive=1.0, bias=0.0): return lap(lambda v: sat(v, drive, bias), x)
def lring(x, modes): return lap(lambda v: ring(v, modes), x)
def lsvf(x, fc, q=0.707, mode='lp'): n = x.shape[-1]; f = np.tile(np.broadcast_to(fc, n), 2); return lap(lambda v: svf(v, f, q, mode), x)
def ptone(f):
    """Phase of a varying tone, nudged so a whole number of cycles fits the loop."""
    p = np.cumsum(A(f)) / SR; c = p[-1]; return 2 * np.pi * p * (max(1, round(c)) / c)
def lnoise(dur, fn, r): return spec_noise(N(dur), fn, r)
def band(lo, hi, slope=0.0): return lambda f: 1 / np.sqrt(1 + (lo / f) ** 6) / np.sqrt(1 + (f / hi) ** 6) * (f / 1000) ** slope
def every(dur, period, r, jitter=0.0): m = int(round(dur / period)); return (np.arange(m) + r.uniform(-jitter, jitter, m)) * dur / m
def settle(x, target=None, ceil=-1.0, drive=1.0, win=0.6, amount=0.85, push=1.0):
    """Last stage for loops: voice, warm up and level without disturbing the seam."""
    x = x - x.mean(-1, keepdims=True); x = hp(x, 24, 2, True); x = match(x, target, win, amount, 2, c=True) if target is not None else x; x = norm(x, 0); x = lap(lambda v: sat(v, drive), x) if drive > 1 else x; return lap(lambda v: limit(clip(norm(v, push), 1.0) if push > 2 else norm(v, push), ceil, 0.002, 0.08), x)
def punch(x, target, win=0.08, push=4.0, amount=0.9): x = match(hp(x, 26, 2), target, win, amount); return limit(clip(norm(x, push), 1.0), 0.0, 0.0008, 0.03)
def crumple(r, dur, n, span, lo=500, hi=6000):
    """Sheet metal giving way: a burst of tiny buckles, each with its own pitch."""
    x = np.zeros(N(dur))
    for _ in range(n): f = lo * (hi / lo) ** r.random(); add(x, modal(0.05, [f, f * 1.58], [1, 0.5], [0.022, 0.014], 0.6), r.beta(1.0, 2.2) * span, r.uniform(0.3, 1.0) * r.choice([-1, 1]))
    return x / max(np.abs(x).max(), 1e-9)
def blow(r, dur, plates, target, sub=(105, 38, 0.03, 0.10), pulses=((0, 0.0006, 1),), grit=0.6, push=4.0, win=0.1, crush=0.35):
    """One heavy steel-on-steel hit: plate modes, a broadband crack, buckling, weight. Voiced as a unit so later layers sit under it."""
    f = sum(hitpulse(N(dur), a, b, c) for a, b, c in pulses); x = norm(ring(f, plates), 0) * 0.9 + thump(dur, *sub) * 0.9; b = burst(r, min(dur, 0.45), [(120, 0.22, 0), (350, 0.17, 1), (1000, 0.11, 1), (2800, 0.07, 0), (7500, 0.04, -4)], 0.0002)
    for a, _, c in pulses: add(x, b, a, grit * c); add(x, crumple(r, 0.12, 12, 0.025, 500, 5000), a, crush * c)
    return punch(x, target, win, push)
