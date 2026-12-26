"""The band: baritone guitar, distorted bass, taiko, struck steel, bowed metal, low brass, strings, choir. All physical or subtractive models."""
from functools import lru_cache
from parts import *

NOTE = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}
def hz(n):
    """'E2', 'F#3', 'Bb1' -> Hz."""
    s = NOTE[n[0]] + n.count('#') - n[1:].count('b'); o = int(n[-1]); return 440.0 * 2 ** ((s + (o - 4) * 12) / 12)
def cents(c): return 2 ** (c / 1200)

# ── Rooms ────────────────────────────────────────────────────────────────────
@lru_cache(None)
def hall(size=1.0, seed=0, dark=1.0):
    r = rng('hall', seed); d = 3.4 * size; x = decay_ir(d, [(80, 2.6 * size, 0.55), (250, 2.7 * size, 0.9), (800, 2.3 * size, 1.0), (2500, 1.5 * size * dark, 0.7), (7000, 0.7 * size * dark, 0.35)], r, 2, 0.018 * size, 0.012); e = taps(d, [(0.011 * k ** 1.25 * size * r.uniform(0.9, 1.1), 0.5 * 0.86 ** k, 6000 * 0.93 ** k, r.uniform(-1, 1)) for k in range(1, 14)]); x = fit(x, N(d)); return x / np.sqrt((x ** 2).sum() / 2) * 0.85 + e / np.sqrt((e ** 2).sum() / 2) * 0.45
@lru_cache(None)
def spring(seed=0):
    """Guitar-amp spring tank: every echo is a chirp because the coil carries highs slower than lows."""
    r = rng('spring', seed); d = 2.4; n = N(d); f = np.fft.rfftfreq(n, 1 / SR); out = np.zeros((2, n))
    for c in range(2):
        for t0, a in ((0.033, 1), (0.0405, 0.9)):
            for k in range(1, 26): tau = k * t0 * r.uniform(0.995, 1.005) * (1 + 0.55 * (f / 4600) ** 2.2); ph = 2 * np.pi * np.cumsum(tau) * (f[1] - f[0]); out[c] += np.fft.irfft(a * 0.84 ** k / np.sqrt(1 + (f / 3900) ** 14) / np.sqrt(1 + (110 / np.maximum(f, 1)) ** 4) * np.exp(-1j * ph) * (-1) ** (k * (c + 1)), n)
    return out / np.sqrt((out ** 2).sum() / 2)
def wet(x, ir, g, c=False): y = cconv(np.atleast_2d(x) if x.ndim == 2 else np.stack([x, x]), ir) if c else None; return (x if x.ndim == 2 else np.stack([x, x])) + g * y if c else None

# ── Strings with picks ───────────────────────────────────────────────────────
def pick(r, dur, f0, pos=0.16, w=0.0011, noise=0.4):
    n = N(dur); x = np.zeros(n); k = N(w); x[:k] = np.sin(np.pi * np.arange(k) / k) * (1 + noise * r.standard_normal(k)); x[:N(0.004)] += hp(r.standard_normal(N(0.004)), 1500) * 0.10 * noise; d = max(1, int(SR / f0 * pos)); y = x.copy(); y[d:] -= x[:-d]; return y
def baritone(r, note, dur, vel=0.8, bend=0.0, mute=False):
    """Thick wound string, neck-and-bridge pickup, small valve amp just starting to give."""
    f = hz(note) * cents(r.uniform(-3, 3)); t = 0.35 if mute else 6.5 * (82 / f) ** 0.35; b = 0.42 + 0.33 * vel; exc = pick(r, dur, f, r.uniform(0.13, 0.18), 0.0011 * (1.5 - vel * 0.6), 0.5) * vel
    y = string(exc, f, t, b, 0.12, 0.010 * vel, 0.06) + 0.6 * string(exc, f * cents(1.6), t * 0.85, b, 0.12, 0.010 * vel, 0.06)
    if bend or dur > 1.2: v = np.minimum(np.maximum(T(dur) - 0.45, 0) / 0.6, 1) * 0.0022 * np.sin(phase(np.full(N(dur), 5.1))); p = np.cumsum(1 + v + (cents(100 * bend) - 1) * np.clip((T(dur) - 0.10) / 0.16, 0, 1) - (0 if not bend else 0)); y = warp(y, p)
    d = int(SR / f * 0.21); z = y.copy(); z[d:] -= 0.55 * y[:-d]; z = hp(z, 75); z = sat(z * 0.9, 1.6, 0.12); z = lp(peak(peak(z, 180, 2, 0.8), 2600, 5, 0.9), 5200, 3); return fades(z, 0.0005, min(0.12, dur * 0.25)) * vel
def amp(x, gain, tone=2600, c=False):
    """High-gain stack: tighten, clip twice, speaker cabinet."""
    y = peak(hp(x, 75), 750, 5, 0.7); y = sat(y * gain, 1.0, 0.2); y = hp(y, 60); y = sat(y * 1.6, 1.0, 0.05); y = lp(y, 4600, 4); y = peak(peak(peak(y, 115, 4, 1.0), 420, -5, 1.0), tone, 5, 1.1); return y
def bassnote(r, note, dur, vel=0.9, mute=True):
    f = hz(note) * cents(r.uniform(-2, 2)); t = (0.30 if mute else 4.0); exc = pick(r, dur, f, 0.12, 0.0016, 0.6) * vel; y = string(exc, f, t, 0.62 if not mute else 0.34, 0.10, 0.02 * vel, 0.03); return fades(y, 0.0004, min(0.03, dur * 0.2))

# ── Drums and steel ──────────────────────────────────────────────────────────
def taiko(r, f0=58, vel=0.9, size=1.0, dur=1.5):
    f = f0 * DRUM * (1 + r.normal(0, 0.012, len(DRUM))); a = np.array([1, .75, .5, .55, .35, .3, .25, .2, .2, .18, .14, .12]) * (0.45 + 0.55 * vel) ** (np.arange(12) * 0.35) * r.uniform(0.7, 1.2, 12); t = np.array([1.1, .62, .5, .46, .4, .36, .3, .28, .26, .25, .22, .2]) * size; x = modal(dur, f, a, t, 0.3, None, 0.16 * vel, 0.035)
    sk = bp(white(0.05, r), 220, 3400) * dec(0.05, 0.009, 0.0002); st = hp(white(0.012, r), 1800) * dec(0.012, 0.0018, 0.0001); body = modal(dur, [f0 * 1.9, f0 * 3.1], [0.3, 0.2], [0.35, 0.2]); return norm(sat(mix((x, 0.8), (sk, 0.16 * (0.5 + vel)), (st, 0.10 * vel), (body, 0.4)), 1.3 + 0.8 * vel), 0) * vel
def ensemble(r, f0, vel, n=3, spread=0.011):
    """Several players landing almost together, left to right."""
    out = np.zeros((2, N(1.7)))
    for k in range(n): add(out, stereo(taiko(r, f0 * r.uniform(0.94, 1.07), vel * r.uniform(0.8, 1), 1), (k - (n - 1) / 2) / max(n, 2) * 1.3), max(0, r.normal(0.012, spread)) if k else 0, 1 / n ** 0.6)
    return out
def hammer(r, vel=0.9, f=210, t60=0.8, dur=1.6):
    """Sledge on a hung steel beam."""
    m = join(bar(f * r.uniform(0.985, 1.015), r, t60, 1800, ratios=DISC), bar(f * 1.86, r, t60 * 0.8, 2200, ratios=FREE_BAR) + (0.7,), plate(1.6, 0.8, 0.012, r, t60 * 0.7, 900, 1, 8000, 120, keep=80) + (0.8,)); x = ring(hitpulse(N(dur), 0, 0.0007 * (1.4 - 0.7 * vel)), m); return norm(mix((norm(x, 0), 0.8), (thump(0.2, 150, 70, 0.012, 0.035), 0.5), (hp(white(0.01, r), 2500) * dec(0.01, 0.0015), 0.15)), 0) * vel
def rail(r, note, vel=0.7, dur=3.0, t60=2.6): f = hz(note); m = (f * np.array([1, 1.0015, 2.0, 2.756, 2.76, 4.07, 5.404, 8.93]), np.array([1, .8, .25, .6, .5, .2, .3, .15]), t60 / (1 + np.array([0, 0, .5, .8, .8, 1.6, 2.2, 4]))); return norm(ring(hitpulse(N(dur), 0, 0.0009), m), 0) * vel
def shaker(r, vel, dur=0.09): e = curve(dur, (0, 0), (0.018, 1), (dur, 0)) ** 1.5; return bp(white(dur, r), 4200, 12000) * e * vel * 0.5
def chain(r, vel): return norm(clatter(r, 0.22, 5, (2200, 6500), (0.015, 0.06), 0.35), 0) * vel
def boomdrum(r, vel=1.0): return mix((thump(2.2, 74, 34, 0.05, 0.42, 1, 1.6, 0.003), 1), (taiko(r, 40, 0.9, 1.6, 2.2), 0.6)) * vel

# ── Sustained ────────────────────────────────────────────────────────────────
def players(r, f0, dur, n, wave='saw', det=9, vib=0.0, vibhz=5.2, late=0.04):
    """n slightly different players on one note, spread left to right: (2, N)."""
    out = np.zeros((2, N(dur)))
    for k in range(n): on = r.uniform(0, late); v = 1 + vib * np.sin(phase(np.full(N(dur), vibhz * r.uniform(0.92, 1.08))) + r.uniform(0, 6)) * np.clip((T(dur) - 0.3) / 0.6, 0, 1); f = f0 * cents(r.normal(0, det)) * v * (1 + 0.0012 * wander(dur, 6, r)); s = saw(f, ph=r.random()) if wave == 'saw' else pulse(f, width=0.35); a = (r.random() if n == 1 else k / (n - 1)) * 1.7 - 0.85; out += stereo(s * np.clip((T(dur) - on) / 0.02, 0, 1), a if n > 1 else 0)
    return out / math.sqrt(n)
def brass(r, notes, dur, att=0.09, rel=0.25, vel=0.9, n=4, swell=False, rasp=1.0):
    """Trombones and tubas: the harder they blow the brighter they get."""
    t = T(dur); e = curve(dur, (0, 0), (att, 1), (att + 0.18, 0.82), (max(dur - rel, att + 0.2), 0.78), (dur, 0)) if not swell else np.sin(np.clip(t / (dur - rel), 0, 1) * np.pi / 2) ** 2.2 * np.clip((dur - t) / rel, 0, 1); e = smooth(e, 0.012); out = np.zeros((2, N(dur)))
    for nt in notes: f = hz(nt); x = players(r, f, dur, n, det=7); c = f * (1.4 + 9.5 * vel * e ** 1.6); y = svf(x, np.minimum(c, 7000), 0.85); out += y * (1 / (1 + (f / 400))) ** 0.3
    out = sum(peak(out, fr, g, 1.2) for fr, g in ((380, 4), (820, 3), (1650, 2.5))) / 3; out = out * e * vel; return sat(norm(out, -4) * vel, 1.4 * rasp, 0.08)
def strings(r, notes, dur, att=0.4, rel=0.5, vel=0.7, trem=0.0, n=7, cut=5200):
    e = smooth(curve(dur, (0, 0), (att, 1), (max(dur - rel, att + 0.01), 0.9), (dur, 0)), 0.02); out = np.zeros((2, N(dur)))
    for nt in notes: out += players(r, hz(nt), dur, n, det=11, vib=0.0045 if not trem else 0.0015, late=0.08)
    out = lp(hp(out, 160), cut, 2); out = peak(peak(peak(out, 310, 3, 1.5), 1050, 2.5, 1.4), 2700, 3, 1.2)
    if trem: a = np.abs(np.sin(phase(np.full(N(dur), trem / 2)) + 0.15 * wander(dur, 9, r))); out = out * (0.35 + 0.65 * smooth(a, 0.008))
    return norm(out * e, -3) * vel
VOWEL = dict(a=((700, 1), (1150, 0.7), (2500, 0.3)), o=((430, 1), (820, 0.55), (2400, 0.2)), u=((330, 1), (700, 0.3), (2300, 0.12)))
def choir(r, notes, dur, vowel='o', att=0.5, rel=0.8, vel=0.8, n=8):
    e = smooth(curve(dur, (0, 0), (att, 1), (max(dur - rel, att + 0.01), 0.92), (dur, 0)), 0.03); out = np.zeros((2, N(dur)))
    for nt in notes: x = players(r, hz(nt), dur, n, 'pulse', 13, 0.006, 4.9, 0.12) + 0.05 * white(dur, r, 2); out += sum(np.stack([res(c, f * r.uniform(0.96, 1.04), 6) for c in x]) * g for f, g in VOWEL[vowel])
    return norm(hp(out, 90) * e, -3) * vel
def metalpad(dur, r, freqs, t60=4.0, lo=60, hi=6000, move=0.4):
    """Bowed steel: long modes kept alive by soft noise, each swelling on its own. Loops."""
    out = np.zeros((2, N(dur))); fr = np.asarray(freqs, float)
    for c in range(2): f = fr * (1 + r.normal(0, 0.0012, len(fr))); x = np.zeros(N(dur)); [np.add(x, lring(lnoise(dur, band(lo, hi, -0.3), r) * (0.55 + 0.45 * wander(dur, move, r, True)) ** 2, (np.array([a]), np.array([1.0]), np.array([t60 / (1 + a / 1500)]))) * (120 / a) ** 0.35, out=x) for a in f]; out[c] = x
    return unit(out)
def riser(r, dur, f0=200, f1=6000, q=1.4): u = T(dur) / dur; return np.stack([svf(white(dur, r), f0 * (f1 / f0) ** (u ** 1.3), q, 'bp') for _ in range(2)]) * u ** 2.2
