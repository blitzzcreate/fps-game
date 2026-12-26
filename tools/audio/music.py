"""The score: loops of whole bars at 96 BPM in E, one stem per file, plus three one-shot cues.  python music.py [stem ...] [--jobs 3]

Foreman's motif climbs E - F - Bb - B: a semitone, a tritone, a semitone, never settling. It is a rumour in `storm`, a machine in the
boss stems, and in `victory` two notes are amended, E - F# - B - C#, and it finally goes home to E major.
All melodic loops share one 16-bar plan (Em x4, G x2, F x2, Em x4, C x2, B x2); boss stems use Em x4, F x2, Bb x2, Em x4, F x2, Bb, B."""
import sys, time, traceback
from multiprocessing import Pool
from instruments import *
import dsp
BPM = 96; BEAT = 60 / BPM; BAR = 4 * BEAT; S16 = BEAT / 4
STEMS = {}
def stem(name, bars=16, q=4, cue=False):
    def deco(fn): STEMS[name] = dict(fn=fn, bars=bars, q=q, cue=cue); return fn
    return deco
def buf(bars): return np.zeros((2, N(bars * BAR)))
def put(b, x, beat, g=1.0, pan=0.0, r=None, human=0.005):
    x = stereo(x, pan) if x.ndim == 1 else x; at = beat * BEAT + (r.normal(0, human) if r is not None else 0); add(b, x, at % (b.shape[-1] / SR), g, True); return b
def room(x, ir, g, hpf=120): w = cconv(hp(x, hpf, 2, True), ir); return x + g * w * (rms(x) / max(rms(w), 1e-9))
def bus(x, thr=-16, ratio=2.5, drive=1.0):
    """Glue on a loop: run two laps so the compressor is settled at the seam."""
    x = x / np.percentile(np.abs(x), 99.9) * 0.7; y = lap(lambda v: comp(v, thr, ratio, 0.01, 0.16), x); y = lap(lambda v: sat(v, drive), y / np.percentile(np.abs(y), 99.95) * 0.85) if drive > 1 else y; return lap(lambda v: limit(norm(v, 0.5), -1.0), y)
ROOTS = ['E'] * 4 + ['G'] * 2 + ['F'] * 2 + ['E'] * 4 + ['C'] * 2 + ['B'] * 2; LOW = dict(E='E1', G='G1', F='F1', C='C2', B='B1', Bb='Bb1')
BROOTS = ['E'] * 4 + ['F'] * 2 + ['Bb'] * 2 + ['E'] * 4 + ['F'] * 2 + ['Bb', 'B']
FIFTH = dict(E='B', G='D', F='C', C='G', B='F#', Bb='F')

# ── Desert: drone, pulse, guitar ─────────────────────────────────────────────
@stem('drone')
def _(r):
    b = buf(16); d = 16 * BAR; m = metalpad(d, r, [hz('E2'), hz('E2') * 1.004, hz('B2'), hz('E3'), hz('B3'), 454, 612, 905], 4.5, move=0.22); b += m * 0.16; e = curve(d, (0, 0.8), (d * 0.3, 1), (d * 0.45, 0.6), (d * 0.75, 1), (d, 0.8))
    for c in range(2): f = hz('E1'); x = sum(saw(ptone(np.full(N(d), f * k * cents(dt))) * 0 + 1) * 0 if False else np.sin(ptone(np.full(N(d), f * k * cents(dt)))) / k ** 0.9 for k in range(1, 12) for dt in (r.uniform(-7, 7), r.uniform(-7, 7))); x = lsvf(x, 150 * 2 ** (1.0 + 1.0 * wander(d, 0.18, r, True)), 0.9); b[c] += unit(x) * 0.15 * e
    hi = metalpad(d, r, [hz('E4') * 1.002, hz('B4') * 0.998, 1103, 1487, 2210], 3.0, move=0.3); b += hi * 0.028; return bus(room(b, hall(1.2), 0.5), -18, 2)
@stem('pulse', 8)
def _(r):
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, .8), (3, .45), (8, .62), (11, .3)): put(b, taiko(r, 50, v, 1.1), bar * 4 + s / 4, 0.5, r.uniform(-.2, .2), r)
        for s in range(0, 16, 2): put(b, lp(amp(bassnote(r, 'E1' if s != 14 or bar % 4 != 3 else 'G1', 0.26, .5 + .25 * (s % 8 == 0)), 3), 520, 2), bar * 4 + s / 4, 0.34, 0, r, 0.003)
        for s in range(16):
            if s % 4 == 2 or (s % 8 == 7): put(b, shaker(r, .5 if s % 4 == 2 else .28), bar * 4 + s / 4, 0.16, .35, r)
        if bar % 4 == 3: put(b, rail(r, 'E4', .4), bar * 4 + 2.5, 0.10, -.5, r)
    return bus(room(b, hall(0.8), 0.18), -16, 2)
GTR = [(0, 'E2', .95, 6), (1.5, 'B2', .5, 3), (2, 'E3', .7, 3), (3, 'G3', .6, 1.2), (4, 'A3', .85, 3, 2.0), (6, 'G3', .55, 1), (6.5, 'E3', .65, 3), (8, 'D3', .7, 1.4), (9, 'E3', .85, 5), (12, 'B2', .5, 2), (12.5, 'D3', .5, 1), (13, 'E3', .7, 2), (14.5, 'G3', .5, 1), (15, 'F#3', .5, 1.4),
       (16, 'G2', .9, 5), (17, 'D3', .5, 3), (17.5, 'G3', .6, 2), (18, 'B3', .85, 3), (20, 'A3', .6, 1.3), (21, 'G3', .6, 1.4), (22, 'D3', .55, 3), (24, 'F2', .9, 5), (25, 'C3', .5, 3), (25.5, 'F3', .6, 2), (26, 'A3', .7, 1.4), (27, 'C4', .6, 1.3), (28, 'B3', .85, 3), (30, 'A3', .5, 1.4), (31, 'F3', .5, 1.5),
       (32, 'E2', .95, 6), (33.5, 'B2', .5, 3), (34, 'E3', .7, 2), (35, 'G3', .6, 1.3), (36, 'B3', .9, 2.5), (37.5, 'D4', .6, 1), (38, 'B3', .6, 1.4), (39, 'A3', .5, 1.4), (40, 'E4', .95, 5), (44, 'D4', .5, 1), (44.5, 'B3', .5, 1), (45, 'G3', .6, 1.4), (46, 'E3', .65, 2.5),
       (48, 'C2', .9, 5), (49, 'G2', .5, 3), (49.5, 'C3', .5, 3), (50, 'E3', .7, 2), (51, 'G3', .6, 1.4), (52, 'E4', .75, 1.4), (53, 'D4', .5, 1.4), (54, 'C4', .6, 1.4), (55, 'G3', .5, 1.4), (56, 'B1', .95, 6), (57, 'F#2', .5, 3), (57.5, 'B2', .6, 3), (58, 'F#3', .7, 2.5), (60, 'D#3', .85, 3), (62, 'F#3', .5, 1.4), (63, 'D#3', .5, 1.4)]
def twang(b, r, notes, tremhz=None):
    for n in notes: put(b, baritone(r, n[1], n[3] * BEAT + 0.35, n[2], n[4] if len(n) > 4 else 0), n[0], 0.5, 0.12, r, 0.008)
    n = b.shape[-1]; d = n / SR; tr = 1 - 0.34 * (0.5 + 0.5 * np.sin(ptone(np.full(n, tremhz or 4 / BEAT * 0.75)))); b = b * tr; w = cconv(hp(b, 150, 2, True), spring()); b = b + 0.30 * w * rms(b) / rms(w); return room(b, hall(1.3), 0.34)
@stem('guitar')
def _(r): return bus(twang(buf(16), r, GTR), -18, 2)

# ── Fight: drums, bass, brass and strings ────────────────────────────────────
@stem('drums_a', 8)
def _(r):
    b = buf(8); G = [(0, 1.), (3, .62), (6, .8), (10, .85), (13, .5)]
    for bar in range(8):
        for s, v in G + ([(14, .6)] if bar % 2 else []): put(b, ensemble(r, 56, v), bar * 4 + s / 4, 0.55, 0, r)
        for s in (2, 5, 7, 9, 11, 15): put(b, taiko(r, 96, r.uniform(.25, .45), .6, .6), bar * 4 + s / 4, 0.30, r.uniform(-.7, .7), r)
        put(b, hammer(r, .75 if bar % 4 != 3 else 1.0, 228), bar * 4 + 3, 0.34, -.25, r)
        if bar % 4 == 3:
            for k, s in enumerate(range(8, 16)): put(b, taiko(r, 78, .4 + .07 * k, .7, .7), bar * 4 + s / 4, 0.34, -.6 + k * .17, r)
        if bar % 4 == 0: put(b, boomdrum(r), bar * 4, 0.6, 0, r)
    return bus(room(b, hall(0.9), 0.22), -14, 3, 1.4)
def ostinato(r, roots, gain=8, pat=((0, 1., 1), (2, .7, 0), (3, .75, 0), (5, .7, 0), (6, .9, 0), (8, 1., 1), (10, .7, 0), (11, .8, 0), (13, .7, 0), (14, .95, 1)), octave=()):
    n = len(roots); b = buf(n); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(roots):
        nx = roots[(bar + 1) % n]
        for s, v, op in pat:
            nt = LOW[ro]
            if s == 14: nt = {('E', 1): 'G1', ('E', 3): 'F#1' if nx == 'G' else 'D2'}.get((ro, bar % 4), LOW[ro]) if nx == ro else {'G': 'F#1', 'F': 'F#1', 'E': 'D#1' if ro == 'F' else 'D1', 'C': 'B1', 'B': 'C2', 'Bb': 'B1'}.get(nx, LOW[ro])
            dur = (0.55 if op else 0.17) * BEAT * (1.4 if op else 1); put_m(dry, bassnote(r, nt, dur + 0.05, v, not op), bar * 4 + s / 4 + r.normal(0, 0.004)); f = hz(nt); put_m(sub, sine(f, dur) * curve(dur, (0, 0), (0.006, 1), (dur * 0.7, 0.8), (dur, 0)) * v, bar * 4 + s / 4)
    L = lap(lambda v: amp(v, gain, 2500), dry); dl = np.roll(dry, N(0.0113)); R = lap(lambda v: amp(v, gain * 0.9, 2900), dl); b[0] += unit(hp(L, 115, 2, True)) * 0.15; b[1] += unit(hp(R, 115, 2, True)) * 0.15; mid = unit(lap(lambda v: amp(v, gain * 0.35, 1500), dry)) * 0.12 + unit(lp(sub, 140, 2, True)) * 0.13; return b + mid
def put_m(b, x, beat, g=1.0): add(b, x, (beat * BEAT) % (len(b) / SR), g, True)
@stem('bass_a', q=5)
def _(r): return bus(room(ostinato(r, ROOTS), hall(0.5), 0.06), -14, 3)
@stem('drums_hi', 8)
def _(r):
    b = buf(8); acc = [1, .35, .5, .7, .4, .35, .9, .4, .55, .35, 1, .4, .5, .75, .45, .6]
    for bar in range(8):
        for s in range(16): put(b, shaker(r, acc[s]), bar * 4 + s / 4, 0.40, .3 if s % 2 else -.3, r, 0.003)
        for s in (4, 12): put(b, hammer(r, .95, 205, .9), bar * 4 + s / 4, 0.42, .1, r); put(b, chain(r, .8), bar * 4 + s / 4, 0.16, .3, r)
        for s in (1, 3, 7, 9, 11, 14): put(b, taiko(r, 128, r.uniform(.35, .7), .45, .45), bar * 4 + s / 4, 0.30, r.uniform(-.8, .8), r)
        for s in (0, 6, 10): put(b, hammer(r, .5, 640, .35, .8), bar * 4 + s / 4, 0.16, -.55, r)
        if bar % 2: [put(b, taiko(r, 150 - 12 * k, .45 + .1 * k, .45, .45), bar * 4 + 3 + k / 6, 0.32, -.7 + .28 * k, r) for k in range(6)]
    return bus(room(b, hall(0.8), 0.18), -14, 3, 1.3)
CH = dict(E=('E3', 'G3', 'B3'), G=('G3', 'B3', 'D4'), F=('F3', 'A3', 'C4'), C=('E3', 'G3', 'C4'), B=('D#3', 'F#3', 'B3'))
@stem('stabs')
def _(r):
    b = buf(16); top = dict(E='B4', G='D5', F='C5', C='E5', B='F#5')
    for bar, ro in enumerate(ROOTS):
        lo = {'E': 'E2', 'G': 'G2', 'F': 'F2', 'C': 'C2', 'B': 'B1'}[ro]
        if bar % 4 != 3:
            for s, d, v in ((0, .5, .95), (6, .4, .8)) + (((10, .35, .7), (13, .5, .85)) if bar % 2 else ()): put(b, brass(r, [lo, FIFTH[ro] + '2' if ro != 'C' else 'G2'], d * BEAT + .25, .035, .2, v, 3), bar * 4 + s / 4, 0.5, 0, r)
        else: put(b, brass(r, [lo, *CH[ro][:1], CH[ro][2]], 3.7 * BEAT, vel=1, n=3, swell=True, rel=.2), bar * 4 + .1, 0.52, 0, r)
        put(b, strings(r, [top[ro]] + ([CH[ro][1][:-1] + '4'] if bar % 4 > 1 else []), 4 * BEAT + .3, .2 if bar % 4 else .7, .35, .6 + .1 * (bar % 4), 4 / BEAT), bar * 4, 0.26)
    return bus(room(b, hall(1.1), 0.34), -16, 2.5)
@stem('stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(5.5))); add(b, boomdrum(r), 0, 0.9); add(b, ensemble(r, 54, 1, 4), 0, 0.8); add(b, stereo(hammer(r, 1, 196, 1.4, 2.4), -.2), 0, 0.5); add(b, brass(r, ['E1', 'E2', 'B2', 'F3'], 1.9, .03, 1.1, 1, 3), 0, 0.62); add(b, ensemble(r, 70, .7), 3 * S16, 0.4); w = conv(b, hall(1.2))[:, :b.shape[1]]; x = b + 0.3 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.5), 1), -1)

# ── Leap: the floor drops out, a clock and something rising ──────────────────
@stem('leap', 8)
def _(r):
    b = buf(8); d = 8 * BAR; n = N(d); t = np.arange(n) / n
    for s in range(8 * 16): put(b, baritone(r, 'E3' if (s // 16) % 2 == 0 else 'F3', .22, .8 if s % 4 == 0 else .4 + .1 * (s % 2 == 0), 0, True), s / 4, 0.20, -.3 if s % 2 else .3, r, 0.002)
    for bar in range(8): put(b, taiko(r, 46, .9, 1.3), bar * 4, 0.55, 0, r); put(b, taiko(r, 46, .55, 1.2), bar * 4 + .75, 0.4, 0, r); put(b, rail(r, 'B4' if bar % 2 else 'E5', .4, 2, 1.4), bar * 4 + 2, 0.08, .5, r)
    # An endless climb: seven voices an octave apart, each fading in at the bottom and out at the top.
    for c in range(2):
        x = np.zeros(n)
        for k in range(7): u = (t + k) / 7; f = hz('E1') * 2 ** (u * 7); g = np.sin(np.pi * u) ** 2; x += np.sin(np.cumsum(2 * np.pi * f * cents(5 * (c - .5)) / SR) + k) * g * (300 / (300 + f)) ** .5
        am = 0.55 + 0.45 * np.sin(ptone(np.full(n, 4 / BEAT))); b[c] += unit(x) * 0.075 * am
    for bar in (0, 4): put(b, brass(r, ['E1', 'E2'], 3.9 * BAR, vel=.8, n=4, swell=True, rel=.3), bar * 4, 0.34)
    b += unit(np.stack([lsvf(lnoise(d, band(300, 9000), r), 500 * 2 ** (3.2 * np.sin(np.pi * t) ** 2), 1.6, 'bp') for _ in range(2)])) * 0.035 * np.sin(np.pi * t); return bus(room(b, hall(1.2), 0.3), -16, 2.2)

# ── Storm and intro ──────────────────────────────────────────────────────────
MOTIF = ('E', 'F', 'Bb', 'B')
@stem('storm')
def _(r):
    b = buf(16); d = 16 * BAR; b += metalpad(d, r, [hz('E1') * 2, hz('F1') * 2, hz('B2'), 233.1, 466, 703, 1190], 5, move=0.3) * 0.14
    for k, nt in enumerate(MOTIF): put(b, brass(r, [nt + '1', nt + '2'], BAR * 1.25, .5, .7, .75, 4), k * 4 + 1, 0.55, 0, r); put(b, choir(r, [nt + '2', nt + '3'], BAR * 1.35, 'u', .8, 1.0, .7), 32 + k * 4 + 1, 0.34, 0, r); put(b, brass(r, [nt + '2', nt + '1'], BAR * 1.2, .35, .6, .95, 5), 32 + k * 4 + 1, 0.52, 0, r)
    for bar in (0, 4, 8, 10, 12, 14, 15): put(b, boomdrum(r, .8), bar * 4, 0.55, 0, r)
    for bar in (6, 13): s = np.stack([bowed(0.4 + 0.3 * np.sin(np.pi * T(4.2) / 4.2), 240 * np.sin(np.pi * T(4.2) / 4.2) ** 2, (np.array([466, 701, 1180, 1660, 2390.]) * k, np.array([1, .8, .6, .4, .3]), np.array([.9, .7, .5, .4, .3])), r, 3, .3) for k in (1, 1.006)]); put(b, unit(s) * .05, bar * 4)
    return bus(room(b, hall(1.6, 1), 0.55), -18, 2)
@stem('intro_swell')
def _(r):
    b = buf(16); up = lambda bar: .35 + .65 * (bar / 15)
    for bar, ro in enumerate(ROOTS): v = up(bar); put(b, strings(r, [CH[ro][0], CH[ro][2]] + ([CH[ro][1][:-1] + '4'] if bar > 7 else []), 4 * BEAT + .9, .8, .9, v, 0, 7, 1800 + 200 * bar), bar * 4, 0.36); put(b, strings(r, [LOW[ro][:-1] + ('2' if ro not in 'CB' else '2')], 4 * BEAT + .8, .5, .8, v, 0, 6, 900), bar * 4, 0.34)
    for bar in range(4, 16, 2): put(b, ensemble(r, 50, .35 + .04 * bar), bar * 4, 0.5, 0, r); put(b, ensemble(r, 50, .25 + .03 * bar), bar * 4 + 3.5, 0.4, 0, r)
    for bar in (7, 11, 15): put(b, brass(r, ['E2', 'B2', 'E3'], 3.8 * BEAT, vel=.7 + .02 * bar, n=4, swell=True, rel=.25), bar * 4 + .1, 0.42)
    return bus(room(b, hall(1.4), 0.45), -17, 2.2)

# ── Foreman, phase one: a factory marching ───────────────────────────────────
@stem('boss_drums', 8)
def _(r):
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, boomdrum(r, .9 if q % 2 == 0 else .7), bar * 4 + q, 0.42, 0, r, .002); put(b, hammer(r, 1. if q % 2 else .7, 168, 1.1, 2.0), bar * 4 + q + .5, 0.40 if q % 2 else 0.24, .2 if q % 2 else -.3, r, .003); put(b, air(r, .22, .05, 1500, 9000), bar * 4 + q + .25, 0.07, .6, r)
        for s, v in ((0, 1.), (3, .7), (6, .8), (8, .9), (11, .75), (14, .85)): put(b, ensemble(r, 62, v, 4), bar * 4 + s / 4, 0.42, 0, r)
        if bar % 2: [put(b, ensemble(r, 88, .5 + .06 * k, 2), bar * 4 + 2 + k / 4, 0.30, 0, r) for k in range(8)]
        if bar % 4 == 0: put(b, hammer(r, 1, 98, 2.2, 3.0), bar * 4, 0.5, 0, r)
    return bus(room(b, hall(1.0), 0.2), -13, 3.5, 1.6)
@stem('boss_bass', q=5)
def _(r): return bus(room(ostinato(r, BROOTS, 13, ((0, 1., 1), (2, .8, 0), (3, .85, 0), (4, .8, 0), (6, 1., 1), (8, .9, 0), (10, .8, 0), (11, 1., 0), (12, .8, 0), (13, .75, 0), (14, 1., 1))), hall(0.5), 0.05), -13, 3.5, 1.3)
def motif(b, r, start, g, tr=0, step=4, oct_=('1', '2'), dur=1.05, inst=brass, vel=1.0, **k):
    for i, nt in enumerate(MOTIF):
        f = [hz(nt + o) * cents(100 * tr) for o in oct_]; names = [near(x) for x in f]; put(b, inst(r, names, step * BEAT * dur, vel=vel, **k), start + i * step, g, 0, r, 0.004)
def near(f): k = int(round(12 * math.log2(f / 440))) + 57; return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][k % 12] + str(k // 12)
@stem('boss_brass')
def _(r):
    b = buf(16); motif(b, r, 0, .60, oct_=('1', '2', '3'), n=4, rasp=1.5); motif(b, r, 32, .56, oct_=('1', '2', '3'), n=4, rasp=1.6); motif(b, r, 32, .30, oct_=('3', '4'), inst=choir, vowel='o', att=.1, rel=.4)
    for bar in (4, 5, 6, 7): ro = BROOTS[bar]; [put(b, brass(r, [ro + '1', ro + '2', FIFTH[ro] + '2'], d * BEAT + .2, .03, .16, v, 3, rasp=1.5), bar * 4 + s / 4, .5, 0, r) for s, d, v in ((0, .6, 1), (3, .5, .85), (6, .8, .95), (10, .45, .85), (12, .8, 1))]
    for bar in (12, 13, 14, 15): ro = BROOTS[bar]; [put(b, brass(r, [ro + '1', ro + '2', FIFTH[ro] + '2', ro + '3'], .45 * BEAT + .16, .025, .14, .8 + .05 * (bar - 12), 3, rasp=1.6), bar * 4 + s / 4, .46, 0, r) for s in ((0, 3, 6, 8, 11, 14) if bar < 15 else (0, 2, 4, 6, 8, 10, 12, 14))]
    put(b, strings(r, ['E5', 'F5'], 4 * BAR, 2.5, .4, .8, 4 / BEAT), 48, .22); put(b, strings(r, ['B4', 'C5'], 4 * BAR, 2.0, .4, .7, 4 / BEAT), 16, .18); return bus(room(b, hall(1.2), 0.32), -15, 2.8, 1.2)

# ── Phase two: the wheel, everything turning in threes ───────────────────────
@stem('boss2_drums', 8)
def _(r):
    b = buf(8); T3 = 1 / 3
    for bar in range(8):
        for q in range(4): put(b, boomdrum(r, .95 if q % 2 == 0 else .6), bar * 4 + q, 0.44, 0, r, .002); put(b, hammer(r, .95 if q % 2 else .6, 150, 1.0, 1.8), bar * 4 + q + 2 * T3, 0.34, .3 if q % 2 else -.3, r, .003)
        for k in range(12): put(b, chain(r, .9 if k % 3 == 0 else .5), bar * 4 + k * T3, 0.18, .5 if k % 2 else -.5, r, .003); put(b, taiko(r, 104 if k % 3 else 74, (.75, .4, .55)[k % 3], .6, .6), bar * 4 + k * T3, 0.30, -.4 + .07 * k, r)
        if bar % 4 == 3: [put(b, ensemble(r, 84 - 3 * k, .5 + .08 * k, 2), bar * 4 + 2 + k * T3, 0.36, 0, r) for k in range(6)]
        w = whoosh(r, 2 * BEAT, 160, 900, .5, 1.1, 1.6); put(b, w, bar * 4, 0.20, -.5); put(b, w, bar * 4 + 2, 0.20, .5)
    return bus(room(b, hall(0.9), 0.2), -13, 3.5, 1.5)
@stem('boss2_bass', 8, q=5)
def _(r):
    seq = ['E1', 'E1', 'F1', 'E1', 'E1', 'G1', 'E1', 'E1', 'F1', 'Bb1', 'B1', 'F1']; b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar in range(8):
        up = 0 if bar % 8 < 4 else 1 if bar % 8 < 6 else 3
        for k, nt in enumerate(seq): f = near(hz(nt) * cents(100 * up)); o = k % 3 == 0; put_m(dry, bassnote(r, f, .30 * BEAT + (.12 if o else 0), 1. if o else .75, not o), bar * 4 + k / 3 + r.normal(0, .003)); put_m(sub, sine(hz(f), .3 * BEAT) * curve(.3 * BEAT, (0, 0), (.006, 1), (.14, .8), (.3 * BEAT, 0)), bar * 4 + k / 3)
    b[0] += unit(hp(lap(lambda v: amp(v, 13, 2400), dry), 115, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 12, 2850), np.roll(dry, N(.0121))), 115, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 4, 1500), dry)) * .11; return bus(room(b + unit(lp(sub, 150, 2, True)) * .13, hall(0.5), 0.05), -13, 3.5, 1.2)
@stem('boss2_top')
def _(r):
    b = buf(16)
    for bar in range(16):
        v = .75 + .015 * bar; up = (0, 0, 1, 0, 0, 0, 3, 1)[bar // 2]; put(b, brass(r, [near(hz(n) * cents(100 * up)) for n in ('E1', 'E2', 'Bb2')], .9 * BEAT, .03, .2, v, 3, rasp=1.7), bar * 4, .46, -.1, r); put(b, brass(r, [near(hz(n) * cents(100 * up)) for n in ('F1', 'F2', 'B2')], .9 * BEAT, .03, .2, v, 3, rasp=1.7), bar * 4 + 2, .46, .1, r)
        for k in range(12): put(b, strings(r, [near(hz(('E4', 'F4', 'B4')[k % 3]) * cents(100 * up))], .30, .012, .1, .7, 0, 4, 6000), bar * 4 + k / 3, .15, -.4 + .8 * (k % 2), r, .003)
    for bar in (3, 7, 11, 15): t = T(BAR); s = np.stack([bowed(.35 + .5 * t / BAR, 300 * np.sin(np.pi * t / BAR) ** 1.2, (np.array([523, 790, 1240, 1810, 2600.]) * k, np.array([1, .8, .7, .5, .3]), np.array([.5, .4, .3, .25, .2])), r, 3, .35) for k in (1, 1.008)]); put(b, unit(s) * .06, bar * 4)
    motif(b, r, 32, .34, step=4, oct_=('3', '4'), inst=choir, vowel='a', att=.12, rel=.4); return bus(room(b, hall(1.1), 0.3), -15, 2.8, 1.2)

# ── Phase three: furnace; the motif climbs by minor thirds and never lands ───
CLIMB = (0, 3, 6, 7)
@stem('boss3_drums', 8)
def _(r):
    b = buf(8); acc = [1, .4, .6, .5, .9, .4, .7, .55, 1, .45, .6, .8, .95, .5, .75, .6]
    for bar in range(8):
        for s in range(16): put(b, taiko(r, 118 if s % 4 else 84, acc[s] * .8, .5, .5), bar * 4 + s / 4, 0.30, .6 * math.sin(s * 1.9), r, .003); put(b, shaker(r, acc[s]), bar * 4 + s / 4, 0.30, .4 if s % 2 else -.4, r, .002)
        for q in range(8): put(b, thump(.35, 118, 41, .022, .075, 1, 2), bar * 4 + q / 2, 0.42 if q % 2 == 0 else .32, 0, r, .002)
        for s in (4, 12): put(b, hammer(r, 1, 188, 1.0, 1.8), bar * 4 + s / 4, 0.46, .1, r); put(b, chain(r, 1), bar * 4 + s / 4, .2, -.3, r)
        for s in (0, 6, 10): put(b, ensemble(r, 58, 1, 4), bar * 4 + s / 4, 0.42, 0, r)
        if bar % 4 == 0: put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.2, 0), (11000, 1.6, -2)], .002, 2), 700), bar * 4, .16); put(b, boomdrum(r), bar * 4, .5)
        if bar % 4 == 3: [put(b, ensemble(r, 70 + 5 * k, .55 + .05 * k, 2), bar * 4 + 2 + k / 4, .34, 0, r) for k in range(8)]
    return bus(room(b, hall(0.9), 0.18), -12, 4, 1.7)
@stem('boss3_bass', q=5)
def _(r):
    b = buf(16); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar in range(16):
        up = CLIMB[bar // 4]
        for s in range(16): n = 'E1' if s not in (6, 14) or bar % 2 == 0 else 'F1' if s == 6 else 'G1'; nt = near(hz(n) * cents(100 * up)); o = s in (0, 6, 12); put_m(dry, bassnote(r, nt, .22 * BEAT + (.12 if o else 0), 1. if o else .7 + .1 * (s % 2 == 0), not o), bar * 4 + s / 4 + r.normal(0, .003)); put_m(sub, sine(hz(nt), .22 * BEAT) * curve(.22 * BEAT, (0, 0), (.005, 1), (.09, .8), (.22 * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 15, 2500), dry), 115, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 14, 3000), np.roll(dry, N(.0117))), 115, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 5, 1500), dry)) * .11; return bus(room(b + unit(lp(sub, 170, 2, True)) * .12, hall(0.5), 0.05), -12, 4, 1.3)
@stem('boss3_choir')
def _(r):
    b = buf(16)
    for k, up in enumerate(CLIMB): motif(b, r, k * 16, .56, up, 4, ('1', '2', '3'), n=4, rasp=1.7); motif(b, r, k * 16, .40, up, 4, ('3', '4'), inst=choir, vowel='a', att=.08, rel=.35, vel=.9); put(b, strings(r, [near(hz(x) * cents(100 * up)) for x in ('E5', 'B5')], 4 * BAR, .3, .3, .8, 8 / BEAT, 6, 7000), k * 16, .24)
    return bus(room(b, hall(1.3), 0.34), -14, 3, 1.25)

# ── Cues ─────────────────────────────────────────────────────────────────────
def oneshot(b, g=0.35, h=1.4): w = conv(b, hall(h)); b = fit(b, w.shape[1]); x = b + g * w * rms(b) / rms(w); x = comp(x / np.percentile(np.abs(x), 99.9) * .7, -16, 2.2, .01, .2); return limit(norm(x, .3), -1)
@stem('victory', cue=True)
def _(r):
    b = np.zeros((2, N(52))); at = lambda beat: beat * BEAT; P = lambda x, beat, g=1.0, pan=0.0: add(b, stereo(x, pan) if x.ndim == 1 else x, at(beat) + max(0, r.normal(0, .005)), g)
    P(boomdrum(r), 0, .6); P(ensemble(r, 50, 1, 4), 0, .5); P(metalpad(BAR * 3, r, [hz('E2'), hz('B2'), hz('E3'), 454], 4) * curve(BAR * 3, (0, 0), (.6, 1), (BAR * 2, .7), (BAR * 3, 0)), 0, .10)
    # The motif, amended: E F# B C#, then home.
    H = [(4, 'E', ('E2', 'B2', 'E3', 'G#3')), (8, 'F#', ('B1', 'F#2', 'D#3', 'F#3')), (12, 'B', ('E2', 'B2', 'E3', 'B3')), (16, 'C#', ('A1', 'E2', 'A3', 'C#4')), (20, 'B', ('E2', 'G#2', 'E3', 'B3')), (24, 'C#', ('F#2', 'A2', 'E3', 'C#4')), (28, 'D#', ('B1', 'F#2', 'B2', 'D#4')), (32, 'E', ('E1', 'E2', 'B2', 'G#3', 'E4'))]
    for i, (bt, _, c) in enumerate(H): last = i == len(H) - 1; v = .62 + .045 * i; d = BAR * (1.12 if not last else 3.2); P(brass(r, list(c), d, .22, .7 if not last else 4.0, v, 4, rasp=.8), bt, .52); P(strings(r, [x[:-1] + str(int(x[-1]) + 1) for x in c[-2:]], d, .5, .8 if not last else 4.0, v, 0, 8), bt, .38); P(choir(r, [c[-1], c[1]], d, 'a', .4, .8 if not last else 4.0, v), bt, .24)
    for bt in range(12, 33, 4): P(ensemble(r, 52, .5 + .012 * bt), bt, .42); P(ensemble(r, 52, .4 + .01 * bt), bt + 2.5, .32)
    P(boomdrum(r), 32, .7); P(hp(burst(r, 3.4, [(400, 1.2, -8), (1500, 1.9, -3), (5000, 2.4, 0), (11000, 1.7, -2)], .002, 2), 700), 32, .14); P(rail(r, 'E4', .6, 4, 4), 32, .12, -.3); P(rail(r, 'B4', .5, 4, 4), 33, .08, .3)
    for bt, nt, v, d in ((41, 'E2', .8, 8), (42, 'B2', .5, 6), (42.5, 'E3', .55, 6), (43, 'G#3', .6, 5), (44, 'B3', .7, 5), (46, 'C#4', .5, 1.6), (47, 'B3', .55, 1.6), (48, 'G#3', .7, 6), (49, 'A1', .7, 7), (50, 'E2', .45, 6), (50.5, 'A2', .5, 6), (51, 'C#3', .5, 5), (52, 'E3', .6, 5), (54, 'F#3', .5, 1.6), (55, 'E3', .5, 3), (57, 'E2', .8, 9), (58, 'B2', .45, 8), (58.5, 'E3', .5, 8), (59, 'G#3', .5, 8), (60.5, 'E4', .55, 9)): P(baritone(r, nt, d * BEAT + .4, v), bt, .40, .1)
    P(np.stack([metalpad(22, r, [hz('E3'), hz('B3'), hz('G#4'), hz('E4')], 4, move=.3)[0]] * 2) * curve(22, (0, 0), (4, 1), (14, .7), (22, 0)), 34, .07); return tail(oneshot(b, .42, 1.6), -56, 4)
@stem('death', cue=True)
def _(r):
    d = 9.0; b = np.zeros((2, N(d))); f = hz('E2') * 2 ** (-T(6.5) / 6.5 * 1.0); x = np.stack([lp(saw(f * k), 700) for k in (1.0, 1.006)]) * curve(6.5, (0, 0), (.08, 1), (2.5, .5), (6.5, 0)); add(b, x, 0, .24); add(b, boomdrum(r), 0, .8); add(b, ensemble(r, 44, .9, 4), 0, .5); add(b, stereo(hammer(r, .9, 92, 2.4, 3.5)), .02, .35); m = metalpad(8, r, [hz('E2') * .98, hz('F2'), hz('Bb2'), 455, 700], 4) * curve(8, (0, 0), (1.2, 1), (8, 0)); add(b, m, .3, .08)
    for t, nt, v in ((3.4, 'B2', .5), (4.2, 'G2', .5), (5.1, 'E2', .7)): add(b, stereo(baritone(r, nt, 3.4, v), .1), t, .34)
    return tail(oneshot(b, .5, 1.5), -52, 2)

TONE = {  # octave balance 63 Hz .. 16 kHz over ten seconds
    'drone': (-5, 0, -3, -7, -12, -19, -30, -42, -55), 'pulse': (0, -1, -5, -9, -13, -16, -18, -20, -26), 'guitar': (-24, -10, -2, 0, -4, -9, -16, -28, -45), 'intro_swell': (-5, -1, 0, -1, -4, -8, -14, -24, -36),
    'drums_a': (-1, 0, -3, -6, -9, -12, -15, -19, -27), 'bass_a': (-1, 0, -2, -5, -6, -8, -13, -25, -40), 'drums_hi': (-6, 0, -2, -5, -6, -7, -7, -7, -12), 'stabs': (-5, 0, 0, -1, -3, -6, -11, -19, -30), 'leap': (-3, 0, -2, -3, -6, -8, -8, -12, -22), 'storm': (-3, 0, -1, -4, -9, -15, -22, -30, -40),
    'boss_drums': (0, 0, -3, -6, -8, -10, -13, -18, -26), 'boss_bass': (-1, 0, -2, -5, -7, -9, -14, -26, -40), 'boss_brass': (-3, 0, 0, -1, -3, -7, -13, -23, -35), 'boss2_drums': (0, 0, -3, -6, -8, -10, -12, -16, -24), 'boss2_bass': (0, 0, -2, -5, -7, -9, -14, -26, -40), 'boss2_top': (-8, -3, 0, 0, -2, -6, -11, -20, -32),
    'boss3_drums': (0, 0, -3, -6, -8, -9, -10, -11, -17), 'boss3_bass': (0, 0, -2, -5, -7, -9, -13, -25, -40), 'boss3_choir': (-5, -1, 0, 0, -2, -5, -10, -18, -28),
}
def lowmono(x, c):
    """Nothing below 130 Hz off centre: tight on headphones, nothing lost on one speaker."""
    m, d = x.mean(0), (x[0] - x[1]) / 2; d = hp(d, 130, 2, c); return np.stack([m + d, m - d])
PUSH = dict(pulse=6.0, drums_a=7.0, drums_hi=5.0, boss_drums=6.5, boss2_drums=6.5, boss3_drums=6.5)  # drums are driven harder into the clipper
def one(name):
    s = STEMS[name]; t = time.time()
    try:
        x = lowmono(s['fn'](rng('music', name)), not s['cue']); x = settle(x, TONE[name], win=10.0, amount=0.8, push=PUSH.get(name, 3.0)) if name in TONE else x; assert s['cue'] or x.shape[-1] == N(s['bars'] * BAR); e = dsp.export(name, x, loop=not s['cue'], q=s['q'], folder='music'); e['loud'] = [round(lufs(x), 1)]; p = OUT / f'music/{name}_1.mp3'; p.replace(OUT / f'music/{name}.mp3'); e['files'] = [f'music/{name}.mp3']; dsp.flush('music'); return f"{name:12s} {x.shape[-1] / SR:6.1f}s  LUFS {lufs(x):6.1f}  crest {todb(np.abs(x).max()) - todb(rms(x)):5.1f}  oct {' '.join(f'{v:4d}' for v in octaves(x, 5))}  {(OUT / e['files'][0]).stat().st_size // 1024} KB  {time.time() - t:.0f}s"
    except Exception: return f"FAILED {name}\n" + '\n'.join(l[:300] for l in traceback.format_exc().splitlines()[-6:])
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 3
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    (OUT / 'music').mkdir(parents=True, exist_ok=True)
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(one, [n for n in STEMS if not a or n in a])]
