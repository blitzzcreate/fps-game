"""The score of part eight: midnight, the Cut, the Receiver, and all of it going home. Same grid as music.py (96 BPM, whole bars), and at last the same key: E minor, where the first train was.
python music_cut.py [stem ...] [--jobs 2]

It is written as a flight of locks. The bass is a staircase: B, A, G, F sharp, one step for every so many bars, and then the pumps carry it back up to the B. The next step down would be the E, and the E is the sea; as long
as the Receiver runs the canal the wrong way nobody gets there. (`ebb` opens the gate: B, A, G sharp, F sharp, E, and on that E the guitar of the very first car plays its sixteen bars again, note for note, with the third,
the sixth and the seventh where they are in the major.) It is the lowest and the stillest music in the game: low strings, a harmonium with its lid shut, a figure that tolls in equal steps, and most bars are water.

The Receiver is an auctioneer, so it has a patter: one note, B, that never moves, in the uneven little groups of somebody saying numbers. It goes in eighths, then sixteenths, then in rolls, gathering for eight bars towards
one word; there are two knocks of the hammer, and the third is never struck. That is at the end of every round of `rec1`, of `rec2` faster, and of `rec3` three rounds at once. The third knock is the first beat of `ebb`."""
import sys
from multiprocessing import Pool
import music, music_air
from music_air import *
from music import GTR
from sfx_cut import lap_, bubbles, rush, oakbeam, handbell, pins, rack, squelch
from sfx_yard import plank

OLD8 = set(STEMS)
"""(bass, what lies over it), a step each"""
STEP = (('B1', ('E3', 'G3', 'B3')), ('A1', ('E3', 'G3', 'C4')), ('G1', ('D3', 'G3', 'B3')), ('F#1', ('D#3', 'A3', 'B3')))
def low(r, notes, dur, vel=.6, att=1.2, rel=1.6, cut=900): return strings(r, notes, dur, att, rel, vel, 0, 8, cut) + .6 * np.stack([lp(c, cut * .6, 2) for c in players(r, hz(notes[0]), dur, 4, det=6)]) * curve(dur, (0, 0), (att, 1), (max(dur - rel, att + .01), .9), (dur, 0)) * .10 * vel
def toll(r, nt, vel=.7, dur=4.5):
    """A struck beam under water: the tolling figure. No strike worth mentioning, and a hum that stays."""
    f = hz(nt); return norm(mix((modal(dur, f * np.array([1, 1.002, 2.0, 2.76, 5.4]), [1, .8, .35, .28, .06], np.array([4.6, 4.2, 2.4, 1.3, .4]), .4), 1), (thump(.5, f * 1.2, f * .8, .02, .09, 1, 1.2, .008), .35)), 0) * vel
def gavel(r, vel=1.0): return norm(mix((plank(r, .3, 310, .05, .0005), 1), (plank(r, .3, 128, .11, .0018), .9), (thump(.4, 118, 52, .02, .06), .8), (burst(r, .06, [(900, .03, 0), (2600, .02, 0)], .0001), .35)), 0) * vel
def pail(r, vel=.8, f=196): return norm(mix((oakbeam(r, f * .5, .5, .12, .0016), 1), (lap_(r, .4, 420), .35, .02)), 0) * vel
def murmur_(r, f, d=.13, v=1.0):
    """One number of the patter, on low strings: a short stroke at the frog, always the same note."""
    x = saw(np.full(N(d), f * cents(r.uniform(-4, 4)))) * dec(d, .040, .003); return norm(lp(hp(x, 90), 1500 + 900 * v, 2) + .25 * bp(white(d, r), 700, 2600) * dec(d, .010, .001), 0) * v
"""How somebody says numbers: sixteenths of a bar that speak, and how loud."""
P8 = ((0, 1), (4, .7), (6, .6), (10, .8), (12, .6)); P16 = ((0, 1), (3, .7), (4, .6), (6, .85), (7, .5), (10, .9), (11, .5), (12, .7), (14, .6)); PF = tuple((k, 1 if k in (0, 3, 6, 10, 13) else .55) for k in range(16)); PR = tuple((k / 2, 1 if k % 6 == 0 else .55) for k in range(32))
def patter(r, voice, plan, start=0, up_=.05):
    """(beat, sound) for a round of bars, each with its own density, a little louder every bar."""
    return [(4 * (start + b) + s / 4, voice(v * (.62 + up_ * b))) for b, P in enumerate(plan) if P for s, v in P]
ROUND = (P8, P8, P8, P16, P16, PF, PR, None)
def tread(r, R, pat, gain, ir, thr=-13):
    """The bass: notes given, sixteen places to the bar, an amp and a sine under it."""
    b = buf(len(R)); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, nt in enumerate(R):
        if not nt: continue
        f = hz(nt)
        for k, d, v in pat: d = d * BEAT; put_m(dry, bassnote(r, nt, d + .03, v, d < .3), bar * 4 + k / 4 + r.normal(0, .0015)); put_m(sub, sine(f, d) * curve(d, (0, 0), (.008, 1), (d * .8, .8), (d, 0)) * v, bar * 4 + k / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, gain, 1700), dry), 95, 2, True)) * .12; b[1] += unit(hp(lap(lambda v: amp(v, gain * .9, 2000), np.roll(dry, N(.0118))), 95, 2, True)) * .12; b += unit(lap(lambda v: amp(v, gain * .35, 1000), dry)) * .12; return bus(room(b + unit(lp(sub, 140, 2, True)) * .15, ir, .07), thr, 3.1, 1.2)

# ── Midnight ─────────────────────────────────────────────────────────────────
@stem('midnight', q=7)
def _(r):
    """Two bars of supper in the key it was in, a guitar and a zither, and in the middle of a phrase a clock begins to strike. Twelve, two beats apart; at the sixth the guitar has stopped, at the ninth something very low has started,
    a harmonium with one note, and after the twelfth there is a hammer: once. Then the staircase, going up. It is being pumped."""
    b = buf(16)
    for t, nt, L in ((0, 'E3', 2), (2, 'G#3', 1), (3, 'B3', 1), (4, 'C#4', 2), (6, 'B3', 1), (7, 'G#3', 1), (8, 'A3', 2), (10, 'C#4', 1.5), (12, 'B3', 2), (14, 'G#3', 3)): put(b, baritone(r, nt, L * BEAT + 1.6, .62 - .012 * t), t, .40, -.12, r, .014)
    for bt, nt in ((1, 'B4'), (2.5, 'E5'), (5, 'G#5'), (9, 'E5'), (11, 'C#5')): put(b, zither(r, nt, 3.0, .5), bt, .18, .4, r, .012)
    for bt, c in ((0, ('E2', 'B2', 'G#3')), (8, ('A2', 'E3', 'C#4'))): put(b, strings(r, list(c), 2 * BAR + 1.2, .8, 1.4, .5, 0, 7, 2200), bt, .26)
    for k in range(12): put(b, stereo(lp(norm(shipbell(r, .9, 6.0, 7.5, hz('B3')), 0), 2600 - 90 * k), .15), 10 + 2 * k, .34, 0, None)
    d = 11 * BAR; e = curve(d, (0, 0), (9, .8), (d - 3, 1), (d, 0)); add(b, harmonium(r, ['B1', 'B2'], d, .7, 7, 3, .05, 700) * e, 26 * BEAT, .42, True)
    put(b, gavel(r, 1), 35, .52)
    for k, (nt, c) in enumerate((('F#1', ('D#3', 'A3')), ('G1', ('D3', 'B3')), ('A1', ('E3', 'C4')), ('B1', ('E3', 'B3')))): put(b, low(r, [up(nt, 1), *c], 7.6 * BEAT, .5 + .06 * k, 1.4, 1.8, 760 + 90 * k), 36 + 7 * k, .50); put(b, stereo(toll(r, up(nt, 1), .8)), 36 + 7 * k, .34); put(b, stereo(norm(rush(r, 3.2, 260, False, .3, .3) * np.sin(np.pi * T(3.2) / 3.2) ** 1.4, 0), (-.4, .4)[k % 2]), 37 + 7 * k, .07)
    return bus(room(b, hall(2.6, 210), .55), -18, 2)

# ── The Cut, when nobody is shooting ─────────────────────────────────────────
@stem('cut_low', q=7)
def _(r):
    """The staircase, four bars to a step. Low strings, so low that they are mostly bow, and under them the harmonium breathing on the same note."""
    b = buf(16)
    for k, (bs, c) in enumerate(STEP): put(b, low(r, [up(bs, 1), up(bs, 1)], 4 * BAR + 2.2, .62, 1.8, 2.2, 640), k * 16, .55); put(b, strings(r, list(c[:2]), 4 * BAR + 1.6, 2.6, 2.4, .42, 0, 7, 820), k * 16 + .5, .34); put(b, harmonium(r, [up(bs, 1), c[0]], 3.6 * BAR, .6, 1.6, 1.8, .05, 620), k * 16 + 1, .20)
    return bus(room(b, hall(2.6, 211), .55), -18, 2)
@stem('cut_toll', q=7)
def _(r):
    """The figure: four equal steps, a half note each, down; and then ten beats of nothing. Every time it starts a step lower than it did."""
    b = buf(16); F = (('B3', 'A3', 'G3', 'F#3'), ('A3', 'G3', 'F#3', 'E3'), ('G3', 'F#3', 'E3', 'D3'), ('F#3', 'G3', 'A3', 'B3'))
    for k, fig in enumerate(F):
        for j, nt in enumerate(fig): put(b, toll(r, nt, .82 - .06 * j), k * 16 + 2 * j, .40, (-.5, -.2, .15, .45)[j], r, .008)
        if k != 2: put(b, toll(r, up(fig[-1], -1), .5, 5.5), k * 16 + 11, .28, .2, r, .01)
    for bt, p in ((9, .6), (14.3, -.7), (25.5, .4), (41, -.5), (46.6, .7), (58, .1)): put(b, stereo(lp(lap_(r, .9, 420), 1800), p), bt, .05)
    return bus(room(b, hall(2.8, 212), .7), -18, 2)
@stem('cut_reed', q=7)
def _(r):
    """Four bars in sixteen somebody thinks of a tune: it is the guitar's, from the first car, on a harmonium with the lid shut, and it stops before the note one would know it by."""
    b = buf(16)
    for t, nt, L in ((16, 'E3', 3), (19, 'G3', 1), (20, 'A3', 3.4), (24, 'G3', 1.2), (25.5, 'E3', 4), (48, 'E3', 1), (49, 'G3', 1.4), (50.5, 'B3', 4), (56, 'A3', 1), (57, 'G3', 1), (58, 'F#3', 4)): put(b, harmonium(r, [nt], L * BEAT + .5, .7, .16, .45, .07, 1100), t, .34, -.25, r, .02)
    for bar, c in ((4, ('E2', 'B2')), (12, ('F#2', 'B2'))): put(b, strings(r, list(c), 4 * BAR, 1.8, 2.0, .4, 0, 6, 700), bar * 4, .16)
    return bus(room(b, hall(2.4, 213), .6), -18, 2)
@stem('cut_pulse', 8, q=7)
def _(r):
    """Somebody has looked up. Oak, knocked on; a lock filling, a hand's breadth a beat."""
    b = buf(8)
    for bar in range(8):
        put(b, taiko(r, 42, .75, 1.4, 1.8), bar * 4, .46, 0, r, .004); put(b, taiko(r, 48, .45, 1.2, 1.4), bar * 4 + 2.5, .34, .2, r, .006)
        for q in range(4): put(b, pail(r, .5 + .07 * q, 150 * 2 ** ((q + 4 * (bar % 2)) * .75 / 12)), bar * 4 + q, .24, -.5 + .33 * q, r, .005)
        for s in (6, 7, 14): put(b, stereo(murmur_(r, hz('B2'), .12, .5)), bar * 4 + s / 4, .14, .3, r, .004)
    for bar, nt in enumerate(('B1', 'B1', 'A1', 'A1', 'G1', 'G1', 'F#1', 'F#1')): put(b, pizz(r, nt, .75, 1.3), bar * 4, .42, 0, r)
    return bus(room(b, hall(1.6, 214), .28), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
CR = ['B1'] * 4 + ['A1'] * 4 + ['G1'] * 4 + ['F#1'] * 4
@stem('cut_drums', 8, q=6)
def _(r):
    """Half time, and all of it below the belt: big skins, oak, a rack that runs up into every fourth bar."""
    b = buf(8)
    for bar in range(8):
        put(b, ensemble(r, 44, 1, 4), bar * 4, .62, 0, r, .003); put(b, ensemble(r, 48, .7, 3), bar * 4 + 1.5, .46, 0, r, .004); put(b, ensemble(r, 46, .85, 3), bar * 4 + 2.75, .48, 0, r, .004)
        put(b, norm(mix((oakbeam(r, 98, .7, .16, .0014), 1), (hammer(r, .7, 176, .4, .9), .45), (gavel(r, .8), .5)), 0), bar * 4 + 2, .56, 0, r, .002)
        for s in range(16): put(b, taiko(r, 104 if s % 2 else 88, (.6, .22, .4, .26)[s % 4], .5, .5), bar * 4 + s / 4, .22, .7 * math.sin(s * 1.3), r, .003)
        for s in (3, 7, 10, 15): put(b, pail(r, .7, 210), bar * 4 + s / 4, .20, .5 * (-1) ** s, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .46, 0, r)
        if bar % 4 == 3: put(b, stereo(rack(r, 1.25, 8, 26, .8), .2), bar * 4 + 2, .16, 0, None); [put(b, ensemble(r, 54 + 5 * k, .5 + .08 * k, 2), bar * 4 + 3 + k / 4, .34, 0, r) for k in range(4)]
    return bus(room(b, hall(1.5, 215), .22), -14, 3, 1.4)
@stem('cut_bass', q=8)
def _(r): return tread(r, CR, ((0, 1.2, 1.), (6, .45, .75), (8, .9, .9), (12, .45, .7), (14, .45, .8)), 6.5, hall(.7), -14)
@stem('cut_strings', q=6)
def _(r):
    """Celli and basses, chopping, on the step they are on; over them a line in half notes that goes down as they go down, and turns up at the bottom because there is no more bottom."""
    b = buf(16); L = ('E4', 'D4', 'B3', 'C4', 'C4', 'B3', 'A3', 'G3', 'B3', 'A3', 'G3', 'D3', 'F#3', 'G3', 'A3', 'B3')
    for bar in range(16):
        bs, c = STEP[bar // 4]
        for s, v in ((0, .95), (3, .7), (6, .85), (8, .8), (11, .7), (14, .85)): put(b, strings(r, [up(bs, 1), c[0], c[1]], .22, .012, .08, v, 0, 7, 3000), bar * 4 + s / 4, .40, 0, r, .003)
        put(b, strings(r, [L[bar], up(L[bar], -1)], BAR * 1.0 + .15, .10, .3, .85, 0, 9, 3400), bar * 4, .40, 0, r)
        if bar % 4 == 3: put(b, strings(r, [c[1], c[2]], BAR, .5, .1, .9, 12 / BAR * 2, 7, 3600), bar * 4, .26)
    return bus(room(b, hall(1.9, 216), .36), -15, 2.6, 1.1)
@stem('cut_hi', 8, q=6)
def _(r):
    """Hot: the patter, before anybody has said whose it is; pawls, and a shaker."""
    b = buf(8)
    for t, x in patter(r, lambda v: murmur_(r, hz('B3'), .11, v), (P16, P16, P16, PF, P16, P16, PF, PF), 0, .03): put(b, x, t, .34, .2, r, .003)
    for bar in range(8):
        for s in range(16): put(b, shaker(r, (.9, .3, .55, .35)[s % 4]), bar * 4 + s / 4, .34, -.3, r, .002)
        for s in (2, 6, 9, 13): put(b, stereo(clack(r, 860 * r.uniform(.97, 1.03), .03, .0005, 190, 1.0, .1, .1, 3)), bar * 4 + s / 4, .18, .55 * (-1) ** s, r, .002)
        for s in (4, 12): put(b, gavel(r, .6), bar * 4 + s / 4, .22, 0, r, .002)
        if bar % 2: [put(b, taiko(r, 140 - 9 * k, .5 + .06 * k, .45, .45), bar * 4 + 3 + k / 8, .26, -.7 + .2 * k, r) for k in range(8)]
    return bus(room(b, hall(1.1, 217), .2), -14, 3, 1.3)
@stem('cut_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(6.5))); add(b, boomdrum(r), 0, .85); add(b, ensemble(r, 42, 1, 4), 0, .75); add(b, stereo(oakbeam(r, 70, 1.2, .3, .0018)), 0, .6); add(b, stereo(toll(r, 'B2', 1, 6)), .004, .42); add(b, brass(r, ['B1', 'F#2', 'C3'], 2.1, .03, 1.4, 1, 3, rasp=1.0), 0, .42); add(b, strings(r, ['B2', 'C3', 'F#3'], 2.6, .02, 1.9, 1, 12 / BAR * 2, 8, 3200), 0, .46); add(b, stereo(norm(rush(r, 3.0, 420, False, .6) * curve(3.0, (0, 0), (.08, 1), (3.0, 0)), 0)), .02, .30); w = conv(b, hall(2.0, 218))[:, :b.shape[1]]; x = b + .4 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── The Receiver ─────────────────────────────────────────────────────────────
def close_(b, r, bar, g=.5, two=True):
    """Going. Going."""
    put(b, gavel(r, 1), bar * 4, g, -.1, r, .001); two and put(b, gavel(r, 1), bar * 4 + 1.5, g, .1, r, .001)
R1 = ('B1', 'B1', 'A1', 'A1', 'G1', 'G1', 'F#1', None)
@stem('rec1_drums', 8, q=6)
def _(r):
    """Inventory. A clerk's march: down, stamp, down, stamp. In the last bar the hammer, twice, and nobody plays."""
    b = buf(8)
    for bar in range(7):
        for q in range(4): put(b, ensemble(r, 46 if q % 2 == 0 else 52, 1 if q == 0 else .7, 3), bar * 4 + q, .50 if q % 2 == 0 else .34, 0, r, .003)
        for q in (1, 3): put(b, norm(mix((oakbeam(r, 112, .5, .12, .0012), 1), (stereo(clack(r, 640, .05, .0007, 170, 1.2, .1, .2, 3))[0], .5)), 0), bar * 4 + q, .46, .2 * (q - 2), r, .002)
        for s in range(16): put(b, taiko(r, 96, (.45, .2, .35, .25)[s % 4] * (1 + .06 * bar), .4, .45), bar * 4 + s / 4, .20, .6 * math.sin(s * 1.9), r, .003)
        put(b, hp(pins(r, 6), 500), bar * 4 + 3.5, .10, .5, r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .42, 0, r)
    close_(b, r, 7, .72); return bus(room(b, hall(1.6, 220), .24), -13, 3.2, 1.4)
@stem('rec1_low', 8, q=8)
def _(r): return tread(r, R1, ((0, .8, 1.), (4, .4, .7), (8, .8, .9), (12, .4, .7), (14, .3, .75)), 8.5, hall(.8), -13)
@stem('rec1_top', q=6)
def _(r):
    """The patter, on low strings and somebody's knuckles; under it the staircase in the harmonium; and once in eight bars three notes of brass that want to be a bid."""
    b = buf(16)
    for st in (0, 8):
        for t, x in patter(r, lambda v: murmur_(r, hz('B2'), .13, v), ROUND, st): put(b, x, t, .46, -.15, r, .003)
        for t, x in patter(r, lambda v: plank(r, .14, 520, .025, .0004) * v, ROUND, st): put(b, x, t, .13, .3, r, .003)
        if st: [put(b, x, t, .26, .15, r, .003) for t, x in patter(r, lambda v: murmur_(r, hz('B3'), .11, v), ROUND, st)]
        for k, (bs, c) in enumerate(STEP): L = 2 * BAR if k < 3 else BAR; put(b, harmonium(r, [up(bs, 1), *c], L + .1, .8, .08, .2, .05, 1500), (st + 2 * k) * 4, .34, 0, r); put(b, low(r, [up(bs, 1), c[0]], L + .3, .8, .2, .4, 1200), (st + 2 * k) * 4, .34)
        for t, nt, L in ((14, 'E3', 1), (15, 'G3', 1), (16, 'F#3', 2.5), (22, 'E3', 1), (23, 'G3', 1), (24, 'A3', 2.5)): put(b, brass(r, [nt, up(nt, -1)], L * BEAT, .05, .25, .8, 4, rasp=.8), st * 4 + t, .30, .2, r, .004)
        put(b, stereo(handbell(r, .7, 1.8)), (st + 7) * 4 + 2.5, .07, .4, None)
    return bus(room(b, hall(2.0, 221), .34), -15, 2.7, 1.1)
R2 = ('B1', 'C2', 'B1', 'A1', 'G1', 'A1', 'F#1', None)
@stem('rec2_drums', 8, q=6)
def _(r):
    """Realisation. The pumps are in it: a stroke on every beat with its knock an eighth late, and the drums ride on that like a barge."""
    b = buf(8)
    for bar in range(7):
        for q in range(4): put(b, norm(mix((thump(.7, 92, 34, .04, .12), 1), (norm(svf(pink(.4, r), 300 + 700 * np.sin(np.pi * T(.4) / .4) ** 2, 1.3, 'bp') * np.sin(np.pi * T(.4) / .4), 0), .35, .04)), 0), bar * 4 + q, .46, 0, r, .002); put(b, stereo(clack(r, 420 * r.uniform(.98, 1.02), .09, .0009, 125, 1.4, .1, .25, 4)), bar * 4 + q + .5, .26, (-.4, .4)[q % 2], r, .002)
        for s, v in ((0, 1.), (3, .7), (6, .85), (10, .8), (13, .7)): put(b, ensemble(r, 54, v, 4), bar * 4 + s / 4, .48, 0, r, .003)
        for q in (1, 3): put(b, hammer(r, .9, 208, .5, 1.1), bar * 4 + q, .32, .25 * (q - 2), r, .002); put(b, oakbeam(r, 104, .5, .12, .0012), bar * 4 + q, .32, 0, r, .002)
        for s in range(16): put(b, taiko(r, 118 if s % 3 else 92, (.7, .3, .5, .35)[s % 4], .4, .45), bar * 4 + s / 4, .25, .8 * math.sin(s * .8 + bar), r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .44, 0, r)
        if bar == 6: [put(b, ensemble(r, 56 + 4 * k, .5 + .06 * k, 2), bar * 4 + 2 + k / 4, .32, 0, r) for k in range(8)]
    close_(b, r, 7, .78); return bus(room(b, hall(1.4, 222), .22), -13, 3.4, 1.5)
@stem('rec2_low', 8, q=8)
def _(r): return tread(r, R2, ((0, .42, 1.), (3, .4, .8), (6, .42, .9), (8, .4, .8), (10, .42, .9), (13, .4, .8), (15, .2, .65)), 10, hall(.7), -13)
@stem('rec2_top', q=6)
def _(r):
    """Quicker: the patter starts where it was halfway through before, in two voices a fourth apart that cut each other off. The bids come from both sides of the basin."""
    b = buf(16); RD = (P16, P16, P16, PF, PF, PF, PR, None)
    for st in (0, 8):
        for t, x in patter(r, lambda v: murmur_(r, hz('B2'), .12, v), RD, st): put(b, x, t, .44, -.25, r, .003)
        for t, x in patter(r, lambda v: murmur_(r, hz('E3'), .11, v), (None, P8, None, P16, P8, P16, PR, None), st): put(b, x, t + .125, .30, .35, r, .003)
        for bar in range(7): nt = R2[bar]; put(b, brass(r, [up(nt, 1), near(hz(nt) * 3)], .9 * BEAT, .03, .2, .95, 4, rasp=1.2), (st + bar) * 4, .34, 0, r, .003); put(b, strings(r, [up(nt, 1), up(nt, 2), near(hz(nt) * 4.757)], BAR, .05, .15, .85, 12 / BAR * 2, 8, 4200), (st + bar) * 4, .28)
        for t, nt, p in ((6, 'E4', -.6), (7, 'G4', -.6), (10, 'F#4', .6), (11, 'A4', .6), (18, 'G4', -.6), (19, 'B4', -.6), (22, 'A4', .6), (23, 'C5', .6)): put(b, stereo(brass(r, [nt], .85 * BEAT, .03, .15, .85, 3, rasp=1.0).mean(0), p), st * 4 + t, .28, 0, r, .003)
    return bus(room(b, hall(1.9, 223), .32), -15, 2.8, 1.15)
@stem('rec2_rise', q=6)
def _(r):
    """What comes up with the water: the staircase the other way, in strings and men with their mouths open, F sharp, G, A, B, and it is only there while the basin is full (`when: 'basin'` in score.js)."""
    b = buf(16)
    for k, (bs, c) in enumerate((*STEP[::-1], *STEP[::-1])): put(b, strings(r, [*c, up(c[2], 1), up(c[0], 1)], 2 * BAR + .3, .35, .5, .85, 0, 9, 5200), k * 8, .40); put(b, choir(r, [c[1], c[2], up(c[0], 1)], 2 * BAR + .3, 'a', .4, .5, .9, 9), k * 8, .26)
    for t, nt, L in ((0, 'B3', 2), (2, 'D4', 2), (4, 'E4', 4), (8, 'D4', 2), (10, 'G4', 2), (12, 'F#4', 4), (16, 'E4', 2), (18, 'G4', 2), (20, 'A4', 4), (24, 'B4', 7)): [put(b, strings(r, [nt, up(nt, 1)], L * BEAT + .2, .08, .25, .9, 0, 9, 6400), o + t, .30) for o in (0, 32)]
    return bus(room(b, hall(2.1, 224), .38), -15, 2.6, 1.1)
R3 = ('B1', 'B1', 'C2', 'C2', 'A1', 'A1', 'F#1', None)
@stem('rec3_drums', 8, q=6)
def _(r):
    """Winding up. Four in the floor and the hammer on the off beat, as if every lot were the last."""
    b = buf(8)
    for bar in range(7):
        for q in range(4): put(b, thump(.4, 108, 36, .026, .09, 1, 2), bar * 4 + q, .46, 0, r, .001); put(b, gavel(r, .8), bar * 4 + q + .5, .26, (-.3, .3)[q % 2], r, .002); put(b, shaker(r, .8), bar * 4 + q + .5, .36, .3, r, .002)
        for s, v in ((0, 1.), (3, .8), (6, .9), (8, .8), (11, .8), (14, .9)): put(b, ensemble(r, 50, v, 4), bar * 4 + s / 4, .46, 0, r, .003)
        for q in (1, 3): put(b, hammer(r, 1, 220, .6, 1.2), bar * 4 + q, .36, .25 * (q - 2), r, .002)
        for s in range(16): put(b, taiko(r, 112 if s % 4 else 84, (.9, .4, .6, .45)[s % 4] * .9, .45, .5), bar * 4 + s / 4, .30, .6 * math.sin(s * 1.9), r, .002)
        if bar % 2 == 0: put(b, boomdrum(r, 1), bar * 4, .40, 0, r)
        if bar == 6: [put(b, ensemble(r, 56 + 3 * k, .5 + .035 * k, 2), bar * 4 + k / 4, .32, 0, r) for k in range(16)]
    close_(b, r, 7, .85); return bus(room(b, hall(1.3, 225), .2), -12, 3.8, 1.6)
@stem('rec3_bass', 8, q=8)
def _(r): return tread(r, R3, tuple((s, .24, 1. if s in (0, 3, 6, 8, 11, 14) else .68) for s in range(16)), 12.5, hall(.6), -12)
@stem('rec3_top', q=6)
def _(r):
    """Every lot at once: the patter on three octaves, never slower than sixteenths; the staircase in brass and choir, a step a bar, over and over; and the bids have become the tune of the first train, F and B flat and B, climbing.
    They get to the hammer together. Two knocks, a bar of water, and again."""
    b = buf(16); RD = (PF, PF, PF, PF, PF, PR, PR, None)
    for st in (0, 8):
        for o, g, p in (('2', .40, -.2), ('3', .26, .3), ('4', .13, 0)):
            for t, x in patter(r, lambda v: murmur_(r, hz('B' + o), .11, v), RD, st, .06): put(b, x, t, g, p, r, .003)
        for bar in range(7): bs, c = STEP[bar % 4]; put(b, brass(r, [up(bs, 1), c[0], c[2]], BAR * .96, .04, .2, .95, 4, rasp=1.3), (st + bar) * 4, .34, 0, r, .003); put(b, choir(r, [c[1], c[2], up(c[0], 1)], BAR * .98, 'a', .05, .2, 1, 10), (st + bar) * 4, .30)
        for t, nt, L in ((0, 'E4', 2), (2, 'F4', 2), (4, 'A#4', 3), (7, 'B4', 1), (8, 'E4', 2), (10, 'F4', 2), (12, 'A#4', 2), (14, 'B4', 2), (16, 'E5', 3), (19, 'D5', 1), (20, 'C5', 2), (22, 'B4', 2), (24, 'A#4', 2), (26, 'B4', 1.6)): put(b, strings(r, [nt, up(nt, 1)], L * BEAT + .1, .03, .14, 1, 0, 10, 7000), st * 4 + t, .40, 0, r, .004); put(b, brass(r, [nt], L * BEAT, .03, .14, .9, 4, rasp=1.1), st * 4 + t, .24, 0, r, .004)
        put(b, stereo(norm(rush(r, 2.4, 420, False, .5) * np.sin(np.pi * T(2.4) / 2.4), 0)), (st + 7) * 4 + .4, .14); put(b, stereo(handbell(r, .9, 2.0)), (st + 7) * 4 + 2.5, .08, .3, None)
    return bus(room(b, hall(2.0, 226), .33), -14, 2.9, 1.2)

# ── Home ─────────────────────────────────────────────────────────────────────
MAJOR = {'G': 'G#', 'D': 'D#', 'F': 'F#', 'C': 'C#'}
def major(nt): return (MAJOR.get(nt[0], nt[0]) if '#' not in nt else nt[:-1]) + nt[-1]
@stem('ebb', 20, q=7)
def _(r):
    """The third knock. Then the staircase, a bar to a step, with nobody pumping: B, A, G sharp, F sharp; and the E, which is the sea. On it the guitar from the tail of the Meridian, all sixteen bars, every note where it was but for
    the four that were minor. Water goes by underneath and there is less and less of it. From the ninth bar of the tune there is a line of light: strings, very high; the harmonium has its lid open; in the last four bars somebody
    hums."""
    b = buf(20); put(b, gavel(r, 1), 0, .50); put(b, mix((thump(2.2, 62, 30, .07, .5), 1), (norm(rush(r, 2.2, 360, False, .5) * curve(2.2, (0, 0), (.15, 1), (2.2, 0)), 0), .5)), 0, .34)
    for k, (bs, c) in enumerate((('B1', ('F#3', 'B3', 'D#4')), ('A1', ('E3', 'A3', 'C#4')), ('G#1', ('E3', 'B3')), ('F#1', ('F#3', 'A3', 'D#4')))): put(b, low(r, [up(bs, 1), *c], BAR + 1.0, .6, .5, 1.0, 1500), 4 * k, .46); put(b, stereo(toll(r, up(bs, 1), .85)), 4 * k, .34); put(b, stereo(toll(r, up(c[0], 1), .5)), 4 * k + 2, .14)
    n = N(20 * BAR); e = curve(20 * BAR, (0, 0), (2, 1), (10, .9), (30, .35), (20 * BAR, 0)); [add(b[c], unit(rush(rng('home', c), 20 * BAR, 380, False, .35, .4, .14)) * e * .040, 0, 1, True) for c in range(2)]
    S = 16; tune = [(S + g[0], major(g[1]), g[2], g[3], *g[4:]) for g in GTR]; dry = buf(20)
    for g in tune: put(dry, baritone(r, g[1], g[3] * BEAT + .5, g[2] * .92, 0), g[0], .5, -.10, r, .010)
    b += dry * .92
    H = ((0, 4, ('E1', 'E2', 'B2', 'G#3')), (4, 2, ('G#1', 'E2', 'B2', 'G#3')), (6, 2, ('F#1', 'C#3', 'F#3', 'A3')), (8, 4, ('E1', 'E2', 'B2', 'G#3')), (12, 2, ('C#2', 'E3', 'G#3', 'C#4')), (14, 2, ('B1', 'F#2', 'D#3', 'B3')))
    for bar, L, c in H:
        v = .42 + .022 * bar; put(b, strings(r, [up(c[0], 1), *c[1:]], L * BAR + 1.4, .9, 1.4, v, 0, 8, 1500 + 130 * bar), S + bar * 4, .30); put(b, pizz(r, c[0] if hz(c[0]) > 40 else up(c[0], 1), .65, 2.2), S + bar * 4, .30, 0, r)
        if bar >= 4: put(b, harmonium(r, [*c[1:]], L * BAR + .2, .6, .5, .7, .05, 1700 + 60 * bar), S + bar * 4, .15)
        if bar >= 8: put(b, strings(r, [up(c[-1], 1), up(c[-2], 2)], L * BAR + 1.8, 1.8, 1.8, .5, 0, 9, 8200), S + bar * 4, .15 + .008 * bar)
        if bar >= 12: put(b, men(r, [c[-1], c[-2]], L * BAR + .6, .6, 'u', .6, .8, 9, 2400), S + bar * 4, .24)
    for bt, nt in ((49, 'B5'), (53, 'E6'), (57, 'G#5'), (61, 'F#5'), (65, 'G#5'), (67, 'C#6'), (71, 'E6'), (73, 'D#6'), (77, 'B5')): put(b, zither(r, nt, 3.4, .5), bt, .15, .4, r, .012)
    for bar in range(8, 16): put(b, ensemble(r, 48, .30 + .03 * (bar - 8), 3), S + bar * 4, .28, 0, r)
    return bus(room(b, hall(2.3, 227), .48), -17, 2.2)

TONE.update({  # the darkest top in the score: nothing over 1 kHz to speak of until the light comes; low, but the sub is kept for the fights, because still water has no floor to shake
    'midnight': (-8, -3, 0, 0, -5, -11, -17, -25, -36), 'cut_low': (-4, 0, -1, -5, -12, -20, -30, -42, -54), 'cut_toll': (-14, -4, 0, -2, -9, -17, -26, -36, -48), 'cut_reed': (-16, -3, 0, -1, -6, -14, -23, -34, -46), 'cut_pulse': (-1, 0, -2, -5, -8, -11, -15, -21, -30),
    'cut_drums': (0, 0, -2, -5, -8, -11, -14, -19, -27), 'cut_bass': (0, 0, -2, -6, -10, -14, -21, -33, -48), 'cut_strings': (-9, -1, 0, -1, -4, -8, -14, -23, -35), 'cut_hi': (-10, -3, 0, -1, -1, -2, -4, -8, -14),
    'rec1_drums': (0, 0, -2, -4, -7, -10, -13, -17, -25), 'rec1_low': (0, 0, -2, -5, -9, -13, -20, -31, -46), 'rec1_top': (-9, -1, 0, -1, -3, -7, -12, -19, -30), 'rec2_drums': (0, 0, -2, -4, -6, -9, -12, -16, -24), 'rec2_low': (0, 0, -2, -5, -8, -12, -18, -29, -43), 'rec2_top': (-12, -2, 0, 0, -3, -6, -11, -18, -29),
    'rec2_rise': (-40, -14, -2, 0, -2, -5, -10, -17, -29), 'rec3_drums': (0, 0, -2, -4, -6, -8, -10, -13, -20), 'rec3_bass': (0, 0, -2, -5, -7, -11, -17, -28, -42), 'rec3_top': (-12, -2, 0, 0, -2, -5, -9, -16, -27), 'ebb': (-9, -4, 0, 0, -4, -9, -14, -21, -32),
})
PUSH.update(cut_pulse=11.0, cut_drums=8.0, cut_hi=5.5, cut_toll=4.5, rec1_drums=8.5, rec2_drums=6.5, rec3_drums=6.0)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD8 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
