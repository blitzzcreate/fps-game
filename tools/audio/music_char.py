"""The score of part two: the Char, the Vesper, the Auditor. Same grid as music.py (96 BPM, whole bars) but in D, a whole tone lower, in half
time, and without the desert's guitar: glass, furnace breath, struck steel, low brass.  python music_char.py [stem ...] [--jobs 2]

Foreman's motif climbs and never settles. The Auditor's is a tally: four equal strokes on the fifth and a fifth stroke that falls a tritone,
A A A A Eb. In `aud_clock` it is five sixteenths long and runs straight through the 4/4 bar: 51 entries in sixteen bars and one carried over.
It never changes for the harmony; the harmony has to move around it. `char_glass` already counts it, very slowly, long before she appears.
Plans: Char D x4, Bb x2, Eb x2, D x4, G x2, Ab x2. Auditor 1 D x4, Eb x2, Ab x2, D x4, Bb x2, Ab, A. Auditor 2 walks down the column by
semitones, D Db C B Bb A Ab A. Auditor 3 closes the account a semitone higher every four bars."""
import sys, time
from multiprocessing import Pool
import music
from music import *
from parts import clack, air, whoosh

OLD = set(STEMS); LOW.update(D='D1', Eb='Eb1', Ab='Ab1', A='A1', Db='Db1')
CROOTS = ['D'] * 4 + ['Bb'] * 2 + ['Eb'] * 2 + ['D'] * 4 + ['G'] * 2 + ['Ab'] * 2
AROOTS = ['D'] * 4 + ['Eb'] * 2 + ['Ab'] * 2 + ['D'] * 4 + ['Bb'] * 2 + ['Ab', 'A']
FIF = dict(D='A', Bb='F', Eb='Bb', G='D', Ab='Eb', A='E')
TALLY = ('A', 'A', 'A', 'A', 'Eb')

# ── Instruments of the foundry ───────────────────────────────────────────────
def glass(r, note, dur, vel=0.7, att=0.02):
    """A thick sheet of it, stroked and left: a wine glass's partials, each a slowly beating pair."""
    f = hz(note) * cents(r.uniform(-3, 3)); n = np.array([1, 1.0022, 2.32, 2.326, 4.25, 6.63]); a = np.array([1, 0.7, 0.22 * vel, 0.16 * vel, 0.10 * vel ** 2, 0.04 * vel ** 2]); x = modal(dur, f * n, a, 5.0 / (1 + 0.35 * np.arange(6)), r.uniform(0, 6, 6)); rub = svf(white(dur, r), min(f * 2.32, 9000), 30, 'bp') * dec(dur, 0.25, 0.03) * 0.05; return fades(norm(x + rub, 0), att, min(0.8, dur * 0.4)) * vel
def seq(r, note, dur, vel=0.8, open_=0.5):
    """The adding machine: a narrow pulse through a filter that snaps shut."""
    f = hz(note); x = pulse(np.full(N(dur), f), width=0.24) + 0.6 * pulse(np.full(N(dur), f * 1.003), width=0.31) + 0.4 * sine(f / 2, dur); c = f * (1.6 + 9 * open_ * vel * np.exp(-T(dur) / 0.055)); y = ladder(x * 0.5, np.minimum(c, 9000), 0.42, 1.4); return fades(norm(y * dec(dur, dur * 0.42, 0.0015), 0), 0.001, 0.02) * vel
def breath(r, beats, vel=0.8, f0=180, f1=1500, peak_t=0.45): d = beats * BEAT; return np.stack([whoosh(r, d, f0, f1, peak_t, 0.9, 1.7) for _ in range(2)]) * vel
def valve(r, vel=0.6, dur=0.3): return air(r, dur, dur * 0.28, 1200, 9000, 0.004) * vel
def anvil(r, vel=0.9, f=294, t60=0.9): return hammer(r, vel, f, t60, 1.7)
def organ(r, notes, dur, vel=0.8, cut=1700, att=0.03, rel=0.08):
    """Steam organ: no vibrato, no swell, on and off like a contactor."""
    e = curve(dur, (0, 0), (att, 1), (dur - rel, 0.96), (dur, 0)); out = np.zeros((2, N(dur)))
    for nt in notes:
        f = hz(nt)
        for c in range(2): out[c] += sum((np.sin(phase(np.full(N(dur), f * k * cents(r.uniform(-2.5, 2.5)))) + r.uniform(0, 6))) * a for k, a in ((0.5, 0.35), (1, 1), (1.5, 0.35), (2, 0.8), (3, 0.5), (4, 0.4), (6, 0.22), (8, 0.14))) * (300 / (300 + f)) ** 0.4 + 0.05 * svf(white(dur, r), f * 4, 6, 'bp')
    return norm(sat(lp(out, cut, 2) / max(np.abs(out).max(), 1e-9) * 1.4, 1.3) * e, -2) * vel
def relayclick(r, f=1700, vel=0.6): return clack(r, f * r.uniform(0.98, 1.02), 0.025, 0.00022, 330, 0.4, 0.2, 0.07) * vel

# ── The Char ─────────────────────────────────────────────────────────────────
@stem('char_drone', q=6)
def _(r):
    b = buf(16); d = 16 * BAR; b += metalpad(d, r, [hz('D2'), hz('D2') * 1.003, hz('A2'), hz('D3'), hz('Eb3'), 415.3 * 1.004, 622, 880], 5.5, move=0.16) * 0.15; n = N(d)
    for c in range(2): b[c] += unit(sum(np.sin(ptone(np.full(n, hz('D1') * k * cents(dt)))) / k ** 1.1 for k in (1, 2, 3, 4, 6) for dt in (r.uniform(-5, 5), r.uniform(-5, 5)))) * 0.10 * (0.8 + 0.2 * wander(d, 0.2, r, True))
    for bar in range(0, 16, 2): put(b, breath(r, 7.5, 0.7 + 0.3 * (bar % 4 == 0), 90, 620, 0.55), bar * 4, 0.12)
    b += metalpad(d, r, [hz('A5') * 1.003, hz('Eb6') * 0.998, 2217, 2960], 3.5, 400, 9000, move=0.25) * 0.012; return bus(room(b, hall(1.6, 2, 0.8), 0.5), -18, 2)
@stem('char_glass', q=6)
def _(r):
    b = buf(16)
    # Lone notes, then from bar nine the count, one stroke every two beats, over a held low A
    for bt, nt, v in ((0, 'D5', .8), (3, 'F5', .5), (6, 'Eb5', .7), (10, 'A4', .55), (16, 'Bb4', .75), (19, 'D5', .5), (22, 'F5', .6), (24, 'Eb5', .75), (27, 'Bb4', .5), (30, 'G4', .5)): put(b, glass(r, nt, 5.5, v), bt, 0.34, r.uniform(-.6, .6), r, 0.012); put(b, glass(r, nt[:-1] + str(int(nt[-1]) + 1), 3.5, v * .5), bt + 0.03, 0.10, r.uniform(-.8, .8), r, 0.012)
    for k, nt in enumerate(TALLY): put(b, glass(r, nt + '4', 5.5, .62), 32 + 2 * k, 0.34, -.4 + .2 * k, r); put(b, glass(r, nt + '5', 5.0, .5), 48 + 2 * k, 0.32, .4 - .2 * k, r)
    for bt, nt in ((42, 'D4'), (45, 'F4'), (58, 'Ab4'), (61, 'Eb5')): put(b, glass(r, nt, 5, .55), bt, .32, r.uniform(-.5, .5), r)
    for bar, L, c in ((0, 4, ('D3', 'A3')), (4, 2, ('Bb2', 'F3')), (6, 2, ('Eb3', 'Bb3')), (8, 4, ('D3', 'A3')), (12, 2, ('G2', 'D3')), (14, 2, ('Ab2', 'Eb3'))): put(b, strings(r, list(c), L * BAR + 1.3, 1.5, 1.4, .55, 0, 6, 1500), bar * 4, .16)
    return bus(room(b, hall(1.8, 3, 1.1), 0.7), -18, 2)
@stem('char_furnace', 8, q=6)
def _(r):
    """The foundry breathing under a walk: one stroke, one exhale, a hammer three cars off."""
    b = buf(8)
    for bar in range(8):
        put(b, taiko(r, 40, .85, 1.5, 2.0), bar * 4, 0.55, 0, r); put(b, taiko(r, 40, .5, 1.4, 1.8), bar * 4 + .75, 0.38, 0, r); put(b, breath(r, 1.9, .8, 200, 1700, .3), bar * 4 + 2, 0.13); put(b, lp(anvil(r, .7, 147, 1.3), 1500), bar * 4 + 2, 0.22, -.35, r)
        for s in (0, 3, 6, 8, 11, 14): put(b, lp(amp(bassnote(r, 'D1' if s != 14 or bar % 4 != 3 else 'Eb1', .30, .55 if s % 8 else .8), 3), 420, 2), bar * 4 + s / 4, 0.32, 0, r, .003)
        for s in (4, 12): put(b, relayclick(r, 1500, .6), bar * 4 + s / 4, 0.10, .4, r, .002)
        if bar % 4 == 3: put(b, rail(r, 'Eb4', .4, 3, 3), bar * 4 + 3, 0.08, .5, r)
    return bus(room(b, hall(1.1, 4), 0.24), -16, 2)
@stem('interlude', q=6)
def _(r):
    """The brakes are dead. Cold strings that do not resolve, a pulse like a heart heard through a wall, a train's brass far off getting nearer."""
    b = buf(16); H = [('D3', 'A3', 'F4'), ('D3', 'A3', 'E4'), ('Bb2', 'F3', 'D4'), ('Bb2', 'F3', 'Eb4'), ('G2', 'D3', 'Bb3'), ('Eb3', 'Bb3', 'G4'), ('Ab2', 'Eb3', 'C4'), ('A2', 'E3', 'Bb3')]
    for k, c in enumerate(H): put(b, strings(r, list(c), 2 * BAR + 1.4, 1.3, 1.5, .6 + .04 * k, 0, 7, 2100 + 160 * k), k * 8, .34); put(b, glass(r, c[2][:-1] + str(int(c[2][-1]) + 1), 6, .55), k * 8 + 2, .20, .3 - .6 * (k % 2), r, .012)
    for bar in range(16): put(b, thump(.5, 82, 37, .04, .12), bar * 4, .30 + .012 * bar, 0, r); put(b, thump(.45, 74, 36, .04, .10), bar * 4 + .5, .20 + .010 * bar, 0, r)
    for bar in (6, 10, 14): put(b, brass(r, ['D1', 'D2', 'Eb2'], 1.9 * BAR, vel=.5 + .025 * bar, n=4, swell=True, rel=.5), bar * 4, .16 + .018 * bar)
    for k, nt in enumerate(TALLY): put(b, lp(rail(r, nt + '3', .8, 4, 3.5), 2600), 48 + 2 * k, .13, .2, r)
    return bus(room(b, hall(1.8, 5), 0.55), -17, 2.2)

# ── Fights on the Vesper: half time, as if the drums weighed what they look like ─
@stem('char_drums', 8, q=5)
def _(r):
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1.), (3, .55), (6, .8), (11, .6)) + (((14, .7),) if bar % 2 else ()): put(b, ensemble(r, 46, v, 3), bar * 4 + s / 4, 0.55, 0, r)
        put(b, boomdrum(r, .9 if bar % 2 == 0 else .6), bar * 4, 0.45, 0, r); put(b, anvil(r, 1., 147, 1.5), bar * 4 + 2, 0.50, .08, r, .003); put(b, ensemble(r, 70, .95, 4), bar * 4 + 2, 0.42, 0, r); put(b, valve(r, .8, .5), bar * 4 + 2.02, 0.10, -.4)
        for s in (2, 5, 9, 10, 13, 15): put(b, taiko(r, 74, r.uniform(.25, .5), .7, .7), bar * 4 + s / 4, 0.30, r.uniform(-.7, .7), r)
        for q in range(4): put(b, chain(r, .7 if q % 2 else .45), bar * 4 + q + .5, 0.13, .45, r)
        if bar % 4 == 3: [put(b, ensemble(r, 60 + 4 * k, .5 + .08 * k, 2), bar * 4 + 3 + k / 6, 0.32, 0, r) for k in range(6)]
    return bus(room(b, hall(1.1, 6), 0.22), -14, 3, 1.5)
@stem('char_bass', q=7)
def _(r): return bus(room(ostinato(r, CROOTS, 11, ((0, 1., 1), (3, .8, 0), (4, .7, 0), (6, .95, 1), (10, .8, 0), (11, .75, 0), (12, .7, 0), (14, 1., 1))), hall(0.5), 0.06), -13, 3, 1.2)
@stem('char_hi', 8, q=5)
def _(r):
    b = buf(8); acc = [.9, .3, .45, .3, .6, .3, .8, .35, .5, .3, .95, .3, .6, .35, .5, .7]
    for bar in range(8):
        for s in range(16): put(b, shaker(r, acc[s], .06), bar * 4 + s / 4, 0.30, -.35 if s % 2 else .35, r, .002)
        for s in (2, 7, 10, 15): put(b, anvil(r, .5, 587 if s % 5 else 440, .45), bar * 4 + s / 4, 0.20, .6 if s % 2 else -.6, r)
        for s in (4, 12): put(b, valve(r, .9, .25), bar * 4 + s / 4, 0.24, .2, r); put(b, chain(r, .9), bar * 4 + s / 4, .16, -.2, r)
        for s in (0, 5, 8, 13): put(b, taiko(r, 112, r.uniform(.45, .75), .45, .45), bar * 4 + s / 4, 0.32, r.uniform(-.8, .8), r)
    return bus(room(b, hall(0.8, 7), 0.18), -14, 3, 1.3)
@stem('char_brass', q=5)
def _(r):
    b = buf(16)
    for bar, ro in enumerate(CROOTS):
        lo = ro + ('1' if ro in ('G', 'Ab', 'Bb') else '2'); fi = FIF[ro] + '2'
        if bar % 4 != 3: [put(b, brass(r, [ro + '1', lo, fi], d * BEAT + .25, .04, .22, v, 3, rasp=1.3), bar * 4 + s / 4, .48, 0, r) for s, d, v in ((0, 1.1, .95), (6, .45, .8)) + (((14, .5, .9),) if bar % 2 else ())]
        else: put(b, brass(r, [ro + '1', lo, fi, near(hz(lo) * cents(1300))], 3.8 * BEAT, vel=1, n=3, swell=True, rel=.15, rasp=1.2), bar * 4 + .1, .50, 0, r)
        put(b, choir(r, [lo[:-1] + '3', near(hz(FIF[ro] + '3'))], BAR + .4, 'u', .5, .6, .7), bar * 4, .24)
        if bar % 2: put(b, strings(r, ['Eb5' if bar % 4 == 3 else 'D5'], BAR + .2, .8, .3, .6, 4 / BEAT, 5, 4800), bar * 4, .17)
    return bus(room(b, hall(1.3, 8), 0.34), -15, 2.6, 1.1)
@stem('char_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(6))); add(b, boomdrum(r), 0, .9); add(b, ensemble(r, 44, 1, 4), 0, .8); add(b, stereo(anvil(r, 1, 98, 2.4), .15), 0, .6); add(b, brass(r, ['D1', 'D2', 'A2', 'Eb3'], 2.2, .03, 1.3, 1, 3, rasp=1.3), 0, .62); add(b, breath(r, 3, 1, 200, 2600, .08), 0, .22); add(b, stereo(glass(r, 'Eb5', 5, .8), -.4), .02, .16); w = conv(b, hall(1.4, 9))[:, :b.shape[1]]; x = b + .32 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.5), 1), -1)

# ── The Auditor ──────────────────────────────────────────────────────────────
@stem('aud_clock', q=6)
def _(r):
    """51 entries of five sixteenths, and one carried. Dead even: nothing here is played by a hand."""
    b = buf(16); total = 256; k = 0
    while k < total:
        g = k // 5; j = k % 5; last = k == total - 1; o = 1 if g % 4 == 3 else 0; pan = -.35 if g % 2 else .35; nt = ('A' if j < 4 and not last else 'Eb') + str(3 + o)
        put(b, seq(r, nt, .30 if j == 4 or last else .17, 1. if j in (0, 4) else .62, .75 if j == 4 else .45), k / 4, .30, pan * .6, None); put(b, relayclick(r, 1900 if j < 4 else 1150, .8 if j in (0, 4) else .5), k / 4, .05, -pan, None)
        if j == 4 or last: put(b, rail(r, 'Eb5', .6, 1.6, 1.2), k / 4, .06, pan, None); put(b, seq(r, 'Eb2', .32, .9, .3), k / 4, .22, 0, None)
        if last: put(b, rail(r, 'A5', .9, 3, 2.6), k / 4, .10, 0, None)
        k += 1
    return bus(room(b, hall(0.9, 10, 1.2), 0.16), -20, 3.5, 1.7)
@stem('aud1_drums', 8, q=5)
def _(r):
    """Four strokes and a stroke across: five accents to the bar, squared off."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, boomdrum(r, .85 if q == 0 else .6), bar * 4 + q, .40, 0, r, .001); put(b, ensemble(r, 58, .9 if q == 0 else .7, 3), bar * 4 + q, .36, 0, r, .001); put(b, anvil(r, .45, 392, .3), bar * 4 + q, .20, -.5 + .33 * q, r, .001)
        put(b, anvil(r, 1., 156, 1.4), bar * 4 + 3.5, .46, .1, r, .001); put(b, ensemble(r, 78, 1, 3), bar * 4 + 3.5, .38, 0, r, .001)
        for s in range(16): put(b, relayclick(r, 2600, .9 if s % 4 == 0 else .45), bar * 4 + s / 4, .05, .3 if s % 2 else -.3, None)
        for s in (3, 7, 11): put(b, taiko(r, 96, .45, .5, .5), bar * 4 + s / 4, .28, -.5 + s / 11, r)
        if bar % 4 == 3: [put(b, ensemble(r, 66, .45 + .07 * k, 2), bar * 4 + 2 + k / 4, .30, 0, r) for k in range(6)]
    return bus(room(b, hall(0.9, 11), 0.18), -13, 3.5, 1.4)
@stem('aud1_low', q=6)
def _(r):
    b = buf(16); dry = np.zeros(b.shape[-1])
    for bar, ro in enumerate(AROOTS):
        c = [ro + '2', near(hz(FIF[ro] + '2'))] + (['Eb3'] if ro in 'DA' and bar % 2 else [ro + '3']); put(b, organ(r, c, 3.42 * BEAT, .9), bar * 4, .34); put(b, organ(r, [ro + '2', 'A2' if ro != 'Ab' else 'Ab2', 'Eb3'], .42 * BEAT, 1., 2600), bar * 4 + 3.5, .38)
        for s in range(0, 16, 2): put_m(dry, bassnote(r, LOW[ro], .24, 1. if s in (0, 14) else .72), bar * 4 + s / 4)
        if bar % 4 == 3: put(b, brass(r, [ro + '1', ro + '2'], 3.8 * BEAT, vel=.95, n=3, swell=True, rel=.15, rasp=1.3), bar * 4, .40)
        put(b, strings(r, ['A4', 'Eb5'] if bar % 8 > 3 else ['A4'], BAR + .1, .15, .15, .5, 8 / BEAT, 5, 5200), bar * 4, .15)
    b += unit(lap(lambda v: amp(v, 9, 1900), dry)) * .15; return bus(room(b, hall(1.0, 12), 0.2), -14, 3, 1.15)
@stem('aud2_drums', 8, q=5)
def _(r):
    """She can only crawl: one enormous stroke, a drag, and chains."""
    b = buf(8)
    for bar in range(8):
        put(b, boomdrum(r, 1.), bar * 4, .55, 0, r); put(b, ensemble(r, 42, 1, 4), bar * 4, .50, 0, r); put(b, anvil(r, 1., 82, 2.4), bar * 4, .40, -.1, r); put(b, ensemble(r, 48, .7, 3), bar * 4 + 1.5, .40, 0, r); put(b, anvil(r, .95, 196, 1.6), bar * 4 + 2.5, .40, .25, r); put(b, ensemble(r, 74, .9, 3), bar * 4 + 2.5, .36, 0, r)
        for k in range(6): put(b, chain(r, .4 + .1 * k), bar * 4 + .5 + k / 6, .16, -.6 + .2 * k, r)
        put(b, breath(r, 1.4, 1, 160, 2200, .75), bar * 4 + 3 - .4, .16)
        for s in (3, 7, 9, 13, 14, 15): put(b, taiko(r, 66, r.uniform(.35, .6), .8, .8), bar * 4 + s / 4, .28, r.uniform(-.7, .7), r)
        if bar % 4 == 3: put(b, riser(r, 2 * BEAT, 300, 5000), bar * 4 + 2, .16)
    return bus(room(b, hall(1.2, 13), 0.24), -13, 3.5, 1.6)
DOWN = ('D', 'Db', 'C', 'B', 'Bb', 'A', 'Ab', 'A'); DLOW = ('D2', 'Db2', 'C2', 'B1', 'Bb1', 'A1', 'Ab1', 'A1')
@stem('aud2_low', 8, q=7)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, nt in enumerate(DLOW):
        lo = near(hz(nt) / 2) if hz(nt) > 60 else nt
        for s, d, v in ((0, 1.35, 1.), (6, .9, .9), (10, .4, .8), (12, .9, .95)): put_m(dry, bassnote(r, lo, d * BEAT, v, False) + .6 * bassnote(r, near(hz(lo) * 1.5), d * BEAT, v, False), bar * 4 + s / 4); put_m(sub, sine(hz(lo), d * BEAT) * curve(d * BEAT, (0, 0), (.008, 1), (d * BEAT * .8, .8), (d * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 12, 2100), dry), 110, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 11, 2500), np.roll(dry, N(.0127))), 110, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 4, 1300), dry)) * .10; return bus(room(b + unit(lp(sub, 140, 2, True)) * .14, hall(0.6), 0.07), -13, 3.5, 1.25)
@stem('aud2_top', q=5)
def _(r):
    """The tally at a crawl, half a bar to a stroke, over the descending column."""
    b = buf(16)
    for bar in range(16): c = near(hz(DLOW[bar % 8]) * 2); put(b, organ(r, [near(hz(c) / 2), c, near(hz(c) * 1.5)], BAR * .97, .8, 1500, .05, .1), bar * 4, .30)
    for st, g, oc, kw in ((0, .50, ('2', '3'), dict(inst=brass, n=4, rasp=1.4)), (32, .52, ('1', '2', '3'), dict(inst=brass, n=4, rasp=1.6)), (32, .36, ('3', '4'), dict(inst=choir, vowel='o', att=.1, rel=.5))):
        kw = dict(kw); inst = kw.pop('inst'); [put(b, inst(r, [nt + o for o in oc], (1.9 if k < 4 else 7.5) * BEAT, vel=.95, **kw), st + 4 + 2 * k, g, 0, r, .003) for k, nt in enumerate(TALLY)]
    for bar in (6, 7, 14, 15): put(b, strings(r, ['A4', 'Bb4'] if bar % 8 == 6 else ['Eb5', 'E5'], BAR + .1, .3, .2, .8, 4 / BEAT, 6, 5600), bar * 4, .20)
    for bar in (3, 11): t = T(BAR); s = np.stack([bowed(.35 + .4 * t / BAR, 280 * np.sin(np.pi * t / BAR) ** 1.3, (np.array([415, 622, 1245, 1760, 2490.]) * k, np.array([1, .8, .7, .5, .3]), np.array([.7, .5, .4, .3, .2])), r, 3, .3) for k in (1, 1.007)]); put(b, unit(s) * .05, bar * 4)
    return bus(room(b, hall(1.3, 14), 0.32), -15, 2.8, 1.2)
STEPS = (0, 1, 2, 3); GROUPS = (0, 5, 10)  # 5 + 5 + 6 sixteenths
@stem('aud3_drums', 8, q=5)
def _(r):
    b = buf(8); acc = [1, .4, .5, .4, .55, 1, .4, .5, .4, .55, 1, .4, .5, .4, .6, .7]
    for bar in range(8):
        for s in range(16): put(b, taiko(r, 100 if s not in GROUPS else 64, acc[s] * .85, .5, .5), bar * 4 + s / 4, .32, .55 * math.sin(s * 1.256), r, .002); put(b, relayclick(r, 2300, acc[s]), bar * 4 + s / 4, .12, -.4 if s % 2 else .4, None)
        for s in GROUPS: put(b, ensemble(r, 52, 1, 4), bar * 4 + s / 4, .46, 0, r, .002); put(b, boomdrum(r, .8), bar * 4 + s / 4, .32, 0, r, .001)
        for q in range(4): put(b, thump(.32, 112, 39, .022, .07, 1, 2), bar * 4 + q, .38, 0, r, .001)
        for s in (4, 12): put(b, anvil(r, 1, 175, 1.1), bar * 4 + s / 4, .44, .1, r); put(b, chain(r, 1), bar * 4 + s / 4, .18, -.3, r)
        if bar % 4 == 0: put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.2, -1), (11000, 1.6, -4)], .002, 2), 700), bar * 4, .13)
        if bar % 4 == 3: [put(b, ensemble(r, 62 + 5 * k, .55 + .07 * k, 2), bar * 4 + 2.5 + k / 4, .34, 0, r) for k in range(6)]
    return bus(room(b, hall(0.9, 15), 0.18), -12, 4, 1.7)
@stem('aud3_bass', q=7)
def _(r):
    b = buf(16); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar in range(16):
        up = STEPS[bar // 4]
        for s in range(16): n = 'D1' if s not in (4, 9, 15) else 'Ab1' if s != 15 or bar % 2 else 'Eb1'; nt = near(hz(n) * cents(100 * up)); o = s in GROUPS; put_m(dry, bassnote(r, nt, .22 * BEAT + (.14 if o else 0), 1. if o else .7, not o), bar * 4 + s / 4 + r.normal(0, .002)); put_m(sub, sine(hz(nt), .22 * BEAT) * curve(.22 * BEAT, (0, 0), (.005, 1), (.09, .8), (.22 * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 14, 2300), dry), 110, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 13, 2750), np.roll(dry, N(.0119))), 110, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 5, 1400), dry)) * .11; return bus(room(b + unit(lp(sub, 160, 2, True)) * .12, hall(0.5), 0.05), -12, 4, 1.3)
@stem('aud3_top', q=5)
def _(r):
    b = buf(16)
    for k, up in enumerate(STEPS):
        tr = lambda n: near(hz(n) * cents(100 * up))
        for j, nt in enumerate(TALLY): d = (1.0 if j < 4 else 3.7) * BEAT; [put(b, brass(r, [tr(nt + o) for o in ('1', '2', '3')], d * 1.02 + .1, .025, .15, 1, 4, rasp=1.6), k * 16 + bt + j, .52, 0, r, .002) for bt in (0, 8)]; put(b, choir(r, [tr(nt + '3'), tr(nt + '4')], d * 1.05 + .15, 'a', .05, .25, .9), k * 16 + j, .36, 0, r, .003)
        for s in range(64): put(b, seq(r, tr(('A4', 'A4', 'A4', 'A4', 'Eb4')[s % 16 % 5 if s % 16 < 15 else 4]), .14, 1. if s % 16 in GROUPS else .55, .6), k * 16 + s / 4, .13, -.5 if s % 2 else .5, None)
        put(b, strings(r, [tr('D5'), tr('Ab5')], 4 * BAR, .3, .3, .8, 8 / BEAT, 6, 6500), k * 16, .19); put(b, brass(r, [tr('D1'), tr('D2')], 3.6 * BEAT, vel=1, n=3, swell=True, rel=.12), k * 16 + 12.2, .40)
    return bus(room(b, hall(1.2, 16), 0.30), -14, 3, 1.25)

TONE.update({  # darker than part one: less between 1 and 4 kHz, more floor
    'char_drone': (-2, 0, -4, -9, -15, -22, -29, -38, -50), 'char_glass': (-26, -12, -4, 0, -1, -7, -17, -27, -40), 'char_furnace': (0, -2, -7, -11, -14, -17, -19, -22, -30), 'interlude': (-6, -2, 0, -1, -5, -10, -17, -27, -40),
    'char_drums': (0, -1, -4, -8, -11, -13, -16, -20, -28), 'char_bass': (0, 0, -3, -6, -8, -11, -17, -30, -45), 'char_hi': (-7, -1, 0, -3, -6, -7, -7, -9, -15), 'char_brass': (-3, 0, 0, -2, -6, -10, -16, -26, -38),
    'aud_clock': (-16, -8, 0, 0, -3, -4, -7, -11, -20), 'aud1_drums': (0, -1, -4, -7, -9, -11, -13, -16, -24), 'aud1_low': (-3, 0, 0, -3, -6, -10, -15, -25, -37),
    'aud2_drums': (0, -1, -4, -7, -10, -12, -14, -19, -27), 'aud2_low': (0, 0, -3, -6, -9, -12, -18, -30, -45), 'aud2_top': (-5, 0, 0, -1, -4, -8, -14, -23, -35),
    'aud3_drums': (0, -1, -3, -6, -8, -9, -11, -13, -20), 'aud3_bass': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'aud3_top': (-5, -1, 0, -1, -2, -6, -11, -19, -29),
})
PUSH.update(aud_clock=8.0, char_drums=7.0, char_hi=5.0, char_furnace=5.0, aud1_drums=6.5, aud2_drums=6.5, aud3_drums=6.5)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
