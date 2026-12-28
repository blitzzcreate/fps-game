"""The score of part six: the pit, Number One, one bell. Same grid as music.py (96 BPM, whole bars), all of it standing on A.
python music_pit.py [stem ...] [--jobs 2]

The tower sat on B, the dominant of `victory`'s E, and pressed; a gavel let it fall. This chapter comes at the same E from underneath. A is the fourth: a chord that is
in no hurry, that a hymn leans back into before its last word. The shaft bell is an E, it is rung all through the chapter, and nothing under it ever agrees: over A it is
only the fifth, over F it aches, over D it hangs, over B flat it is wrong. No stem before `one_bell` has an E in the bass. Then somebody rings the bell once, on purpose,
and the A under it goes home. That is an amen, and it is the only cadence down here.

The tower was brass and clocks. This is a lot of room and a lot of nothing: men humming a long way off (there are none), bowed iron, picks, a sledge on timber, tubs on a
rail, and the bell for an instrument. It goes in half time with a drag of triplets in it, which is how one swings something heavy. The hymn has eight bars and stops one
short; Number One has no tune, because it was only ever given a number. Phase one rings three and rests, phase two rings two and two, in phase three nobody is counting."""
import sys
from multiprocessing import Pool
import music, music_char, music_yard, music_town
from music_town import *
from sfx_pit import shaftbell, chips, boulders
from sfx_town import iron, rubble, creak
from sfx_yard import chainrun
from sfx_machines import groan, lattice
from sfx_foley import crunch

OLD6 = set(STEMS); LOW.update({'A': 'A1', 'F': 'F1', 'D': 'D2', 'Bb': 'Bb1', 'G': 'G1', 'C': 'C2'})
PROOTS = ['A'] * 4 + ['F'] * 2 + ['D'] * 2 + ['A'] * 4 + ['Bb'] * 2 + ['F', 'G']
PF = {'A': 'E', 'F': 'C', 'D': 'A', 'Bb': 'F', 'G': 'D', 'C': 'G', 'Ab': 'Eb', 'Eb': 'Bb'}; PT = {'A': 'C', 'F': 'A', 'D': 'F', 'Bb': 'D', 'G': 'B', 'C': 'Eb', 'Ab': 'C', 'Eb': 'G'}
T3 = 1 / 3
"""The hymn: (beat, note, beats). It wants a ninth bar and has not got one."""
HYMN = ((0, 'A3', 3), (3, 'B3', 1), (4, 'C4', 3), (7, 'A3', 1), (8, 'D4', 2), (10, 'F4', 2), (12, 'E4', 4), (16, 'C4', 3), (19, 'A3', 1), (20, 'B3', 2), (22, 'D4', 2), (24, 'C4', 2), (26, 'B3', 2), (28, 'A3', 3.5))
HCH = (('A2', 'E3'), ('F2', 'C3'), ('D2', 'A2'), ('A2', 'E3'), ('F2', 'C3'), ('G2', 'D3'), ('F2', 'C3'), ('A2', 'E3'))

def stroke(r, note='E4', vel=.9, dur=4.0, t=5.0): return norm(shaftbell(r, vel, dur, t, hz(note)), 0) * vel
def men(r, notes, dur, vel=.7, vowel='u', att=.35, rel=.6, n=9, cut=2400):
    """Two dozen of them, somewhere down the road, with their mouths shut."""
    return norm(lp(choir(r, notes, dur, vowel, att, rel, 1, n), cut, 2), -3) * vel
def pickaxe(r, vel=.8, f=1500):
    """A pick into rock salt."""
    return norm(mix((clack(r, f * r.uniform(.96, 1.04), .05, .0004, 260, 1, .3, .16, 3), 1), (chips(r, .28, 9, .14), .45, .002), (thump(.16, 170, 88, .008, .026), .7)), 0) * vel
def sledge(r, vel=1.0): return norm(mix((thump(.5, 100, 46, .02, .085), 1), (plank(r, .35, 132 * r.uniform(.97, 1.03), .10, .0014), .9), (plank(r, .2, 290, .04, .0005), .35), (iron(r, 210, .18, .3, .0009), .22)), 0) * vel
def tub(r, vel=.8, f=196): return norm(mix((iron(r, f * r.uniform(.99, 1.01), .5, .9, .0012), 1), (thump(.3, 90, 50, .02, .05), .7), (norm(chainrun(r, .3, 3, (700, 1600), .05), 0), .25, .02)), 0) * vel
def flight(r, vel=.7): return norm(mix((norm(chainrun(r, .16, 4, (900, 2600), .035), 0), 1), (scrape(r, .10, 700, 4200, None, 70), .5)), 0) * vel
def dig(r, dur, vel=.8): return norm(crunch(r, dur, 2600 * np.sin(np.pi * T(dur) / dur) ** .7, 500, 5200, .6), 0) * np.sin(np.pi * T(dur) / dur) ** .5 * vel
def timberpad(r, dur, f, vel=.6): return norm(groan(r, dur, 9 + 9 * np.sin(np.pi * T(dur) / dur), lattice(r, f, 14, 1.2))[:N(dur)] * np.sin(np.pi * T(dur) / dur) ** .6, 0) * vel
def hymn(r, voice, start=0, up=0):
    out = []
    for t, nt, L in HYMN: out.append((start + t, voice(near(hz(nt) * cents(100 * up)), L)))
    return out

# ── The town settles, the pit lies there ─────────────────────────────────────
@stem('subsidence', q=7)
def _(r):
    """The gavel has fallen and E major is still in the curtains. The buckets go on: the ropeway's three, three and two, on a plucked bass, because it is the same rope. The harmonium of the
    town holds a chord and the floor goes out from under it by a semitone at a time; nobody in the chord moves. At bar nine something rings, below."""
    b = buf(16); H = [('A2', 'E3', 'B3'), ('A2', 'E3', 'C4'), ('Ab2', 'E3', 'B3'), ('G2', 'D3', 'B3'), ('F2', 'C3', 'A3'), ('F2', 'C3', 'B3'), ('D2', 'A2', 'F3'), ('D2', 'A2', 'E3')]
    for k, c in enumerate(H): put(b, strings(r, list(c), 2 * BAR + 1.4, 1.2, 1.5, .55, 0, 7, 1500), k * 8, .32); put(b, harmonium(r, [c[1], c[2]], 2 * BAR + .4, .5, .8, .9, .08, 1500), k * 8, .16)
    for bar in range(16):
        ro = near(hz(H[bar // 2][0]) / 2)
        for s, v in ((0, .8), (3, .5), (6, .6)): put(b, pizz(r, ro, v * (1 - .02 * bar), 1.0), bar * 4 + s / 4, .32, 0, r, .006)
        if bar % 2: put(b, lp(iron(r, 330, .3, .5, .0012), 2400), bar * 4 + 1.5, .05, .6, r)
    for st, g in ((32, .9), (48, 1)): put(b, stroke(r, 'E3', g, 6, 7), st, .30, 0, None)
    for bt, f in ((21, 62), (37, 55), (53, 49)): put(b, timberpad(r, 4.5, f), bt, .16, r.uniform(-.5, .5))
    for bt in (30.5, 46, 47.2, 61): put(b, thump(2.2, 60, 28, .07, .45), bt, .34)
    return bus(room(b, hall(1.7, 90), .48), -18, 2)
@stem('pit_air', q=7)
def _(r):
    """The bottom of the pit. One A, and the fifth over it, bowed on something the size of a house."""
    b = buf(16); d = 16 * BAR; n = N(d); b += metalpad(d, r, [hz('A1'), hz('A1') * 1.003, hz('E2'), hz('A2'), hz('C3') * .998, hz('E3') * 1.002, hz('A3'), hz('E4') * 1.001, 523, 660, 988], 6, move=.11) * .12
    for c in range(2): b[c] += unit(sum(np.sin(ptone(np.full(n, hz('A1') * k * cents(dt)))) / k ** 1.4 for k in (1, 2, 3) for dt in (r.uniform(-4, 4), r.uniform(-4, 4)))) * .06 * (.7 + .3 * wander(d, .15, r, True))
    for bt, f in ((9, 48), (41, 54)): put(b, timberpad(r, 5, f, .5), bt, .10, r.uniform(-.6, .6))
    return bus(room(b, hall(2.3, 91, .8), .62), -18, 2)
@stem('pit_strokes', q=6)
def _(r):
    """The card by the shaft, read by nobody. Three bells; a long time; two; a long time; and in bar thirteen a single one, very far away, that is not answered because it is only the music."""
    b = buf(16)
    for st, n, nt, g, pan, f in ((2, 3, 'E4', .8, -.35, 3400), (22, 2, 'E4', .7, .4, 2600), (50, 1, 'E4', .55, 0, 1300)):
        for k in range(n): x = stroke(r, nt, g, 5, 6); put(b, lp(x, f), st + k, .40, pan, None); put(b, lp(x, f * .5), st + k + .75, .13, -pan * 1.8, None); put(b, lp(x, f * .35), st + k + 1.67, .06, pan * 2, None)
    for bt, nt in ((12, 'A2'), (34, 'F2'), (44, 'D2'), (60, 'A2')): put(b, lp(rail(r, nt, .7, 6, 5.5), 1500), bt, .16, r.uniform(-.5, .5), r)
    return bus(room(b, hall(2.6, 92, 1.0), .75), -18, 2)
@stem('pit_hymn', q=7)
def _(r):
    """Half a minute of nothing, more or less, and then eight bars of men humming. They stop before the last note is properly down, every time, as if they had heard you."""
    b = buf(16)
    for bt, nt in ((0, 'A1'), (10, 'E2'), (16, 'F1'), (26, 'C2')): put(b, pizz(r, nt, .6, 2.0), bt, .34, 0, r)
    for bt, nt, v in ((5, 'C4', .35), (6, 'B3', .35), (21, 'A3', .4), (22.5, 'F3', .35)): put(b, baritone(r, nt, 4.0, v), bt, .16, -.3, r, .012)
    for st, x in hymn(r, lambda nt, L: men(r, [nt, near(hz(nt) / 2)], L * BEAT + .5, .62, 'u', .22, .5), 32): put(b, x, st, .40, 0, r, .02)
    for k, c in enumerate(HCH): put(b, men(r, list(c), BAR * (1 if k < 7 else .7) + .4, .45, 'u', .5, .6), 32 + 4 * k, .30)
    return bus(room(b, hall(2.2, 93), .60), -18, 2)
@stem('pit_pulse', 8, q=6)
def _(r):
    """Somebody has seen somebody. A heart, a pick, a tub moved along a bit."""
    b = buf(8)
    for bar in range(8):
        for bt, v in ((0, .8), (2 * T3 + 2, .45)): put(b, taiko(r, 42, v, 1.3, 1.8), bar * 4 + bt, .46, 0, r, .004)
        for bt, v in ((1, .5), (3, .6)) if bar % 2 == 0 else ((1, .5), (2 + 2 * T3, .4), (3, .65)): put(b, pickaxe(r, v, 1300 if bt == 1 else 1550), bar * 4 + bt, .22, -.45 if bt == 1 else .45, r, .006)
        if bar % 4 == 3: put(b, tub(r, .6), bar * 4 + 2, .20, .2, r); put(b, tub(r, .5, 175), bar * 4 + 3 + T3, .16, .3, r)
    for bt, nt in ((0, 'A1'), (6.67, 'C2'), (8, 'A1'), (16, 'F1'), (22.67, 'A1'), (24, 'D2'), (30, 'C2'), (31, 'B1')): put(b, pizz(r, nt, .75, 1.2), bt, .42, 0, r)
    return bus(room(b, hall(1.3, 94), .26), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
@stem('pit_drums', 8, q=5)
def _(r):
    """Half time. The sledge comes down once a bar, on three; everything else is getting ready for it."""
    b = buf(8)
    for bar in range(8):
        for bt, v in ((0, 1.), (2 * T3, .6), (1 + 2 * T3, .75), (3 + T3, .6), (3 + 2 * T3, .85)): put(b, ensemble(r, 48, v, 3), bar * 4 + bt, .54, 0, r, .004)
        put(b, sledge(r, 1), bar * 4 + 2, .62, 0, r, .002); put(b, ensemble(r, 66, .9, 3), bar * 4 + 2, .34, 0, r, .003)
        for k in range(12): put(b, taiko(r, 92 if k % 3 else 72, (.7, .28, .48)[k % 3], .5, .6), bar * 4 + k * T3, .27, .55 * math.sin(k * 1.9), r, .004)
        for bt in (1, 3): put(b, pickaxe(r, .8, 1450), bar * 4 + bt, .27, -.4 if bt == 1 else .4, r, .003)
        if bar % 2: put(b, tub(r, .8), bar * 4 + 3, .22, .25, r)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .52, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 58 + 4 * k, .5 + .08 * k, 2), bar * 4 + 2 + (k + 1) * T3, .36, 0, r) for k in range(5)]
    return bus(room(b, hall(1.1, 95), .22), -14, 3, 1.5)
def drag(r, R, pat, gain, ir, thr=-14):
    """The bass: a distorted string an octave too low for the room, in triplets, with its sine under it."""
    b = buf(len(R)); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(R):
        nt = LOW.get(ro, ro); f = hz(nt)
        for bt, d, v in pat: put_m(dry, bassnote(r, nt, d * BEAT, v, d < .4), bar * 4 + bt + r.normal(0, .0015)); put_m(sub, sine(f, d * BEAT) * curve(d * BEAT, (0, 0), (.008, 1), (d * BEAT * .8, .8), (d * BEAT, 0)) * v, bar * 4 + bt)
    b[0] += unit(hp(lap(lambda v: amp(v, gain, 1900), dry), 100, 2, True)) * .13; b[1] += unit(hp(lap(lambda v: amp(v, gain * .9, 2250), np.roll(dry, N(.0121))), 100, 2, True)) * .13; b += unit(lap(lambda v: amp(v, gain * .35, 1100), dry)) * .11; return bus(room(b + unit(lp(sub, 140, 2, True)) * .15, ir, .07), thr, 3.2, 1.2)
@stem('pit_bass', q=6)
def _(r): return drag(r, PROOTS, ((0, .62, 1.), (2 * T3, .3, .7), (1 + 2 * T3, .32, .8), (2, .9, .95), (3 + T3, .3, .7), (3 + 2 * T3, .33, .85)), 7, hall(.7))
@stem('pit_men', q=6)
def _(r):
    """The hymn at work: the men with their mouths open now and the low brass doing the lifting, one chord a bar, let go of on three; the tune twice, over the top, in iron."""
    b = buf(16)
    for bar, ro in enumerate(PROOTS):
        lo = LOW[ro]; c = [near(hz(lo) * 2), near(hz(lo) * 3), PT[ro] + '4']; put(b, men(r, c, 2.2 * BEAT, .95, 'o', .04, .35, 9, 4200), bar * 4, .42, 0, r, .006)
        put(b, brass(r, [lo, near(hz(lo) * 2)], 1.8 * BEAT, .05, .4, .85, 4, rasp=.9), bar * 4, .34, 0, r, .004)
        if bar % 2: put(b, men(r, c, 1.2 * BEAT, .8, 'a', .03, .25, 9, 4800), bar * 4 + 2 + 2 * T3, .32, 0, r, .004); put(b, brass(r, [lo, near(hz(lo) * 1.5)], 1.1 * BEAT, .04, .25, .9, 3, rasp=1.1), bar * 4 + 2 + 2 * T3, .30, 0, r, .003)
        put(b, strings(r, ['E4', 'E5'] if bar % 4 == 3 else ['E4'], BAR + .2, .5, .4, .5, 3 / BEAT, 5, 4200), bar * 4, .13)
    for start in (0, 32):
        for st, x in hymn(r, lambda nt, L: rail(r, near(hz(nt)), .8, 3.0, 2.4), start): put(b, x, st, .15, .3, r, .004)
    return bus(room(b, hall(1.7, 96), .38), -15, 2.6, 1.1)
@stem('pit_hi', 8, q=5)
def _(r):
    """Hot: the scraper chain in triplets, picks on every beat, and the bell being hit by somebody who has no message to send."""
    b = buf(8)
    for bar in range(8):
        for k in range(24): put(b, flight(r, (1, .45, .6)[k % 3] * (1 if k % 6 == 0 else .8)), bar * 4 + k / 6, .20, -.35 if k % 2 else .35, r, .002)
        for bt in range(4): put(b, pickaxe(r, .95, 1650 + 90 * (bt % 2)), bar * 4 + bt, .28, .5 if bt % 2 else -.5, r, .002); put(b, pickaxe(r, .6, 1900), bar * 4 + bt + 2 * T3, .22, -.3 if bt % 2 else .3, r, .003)
        for bt in (T3, 1 + T3, 2 + 2 * T3, 3 + T3): put(b, taiko(r, 128, r.uniform(.5, .75), .45, .45), bar * 4 + bt, .28, r.uniform(-.8, .8), r)
        for bt in (0, 1 + 2 * T3, 3 + T3): put(b, lp(stroke(r, 'E5', .6, 1.0, .9), 5200), bar * 4 + bt, .13, .15, None)
        if bar % 2: [put(b, taiko(r, 142 - 9 * k, .5 + .07 * k, .45, .45), bar * 4 + 3 + k / 6, .27, -.7 + .28 * k, r) for k in range(6)]
    return bus(room(b, hall(1.0, 97), .18), -14, 3, 1.3)
@stem('pit_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(6.5))); add(b, boomdrum(r), 0, .85); add(b, stereo(sledge(r, 1)), 0, .6); add(b, ensemble(r, 44, 1, 4), 0, .6); add(b, stereo(stroke(r, 'E4', 1, 5.5, 6), -.15), 0, .42); add(b, stereo(stroke(r, 'E3', .9, 6, 7), .15), .004, .30); add(b, men(r, ['A2', 'E3', 'F3'], 2.6, .9, 'o', .03, 1.8, 9, 4000), 0, .42); add(b, brass(r, ['A1', 'E2', 'F2'], 2.2, .03, 1.4, 1, 3, rasp=1.1), 0, .42); add(b, stereo(boulders(r, 1.2, 7, .9)), .16, .22); w = conv(b, hall(1.9, 98))[:, :b.shape[1]]; x = b + .40 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── Number One ───────────────────────────────────────────────────────────────
O1R = ('A', 'A', 'A', 'Bb', 'A', 'A', 'F', 'G')
@stem('one1_drums', 8, q=5)
def _(r):
    """Standing order. Three bells and a rest, three bells and a rest: raise. Every bar of it, for as long as it has been down here. The band works to the bell; on four, where it rests, the
    sledge comes down."""
    b = buf(8)
    for bar in range(8):
        for k in range(3): put(b, stroke(r, 'E4', .9 if k else 1, 2.2, 2.4), bar * 4 + k, .20, 0, None); put(b, ensemble(r, 46, 1 if k == 0 else .85, 3), bar * 4 + k, .52, 0, r, .002); put(b, tub(r, .8, 164), bar * 4 + k, .24, -.3 + .3 * k, r, .002)
        put(b, sledge(r, 1), bar * 4 + 3, .60, 0, r, .002); put(b, ensemble(r, 70, .9, 3), bar * 4 + 3, .36, 0, r, .003)
        for k in range(12): put(b, taiko(r, 104, (.6, .3, .5)[k % 3], .45, .5), bar * 4 + k * T3, .25, .6 * math.sin(k * 2.1), r, .003); k % 3 and put(b, flight(r, .7), bar * 4 + k * T3, .15, .4, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .44, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 60 + 4 * k, .55 + .08 * k, 2), bar * 4 + 3 + (k + 1) * T3 / 2, .32, 0, r) for k in range(5)]
    return bus(room(b, hall(1.3, 99), .22), -13, 3.4, 1.5)
@stem('one1_low', 8, q=7)
def _(r): return drag(r, O1R, ((0, .85, 1.), (1, .85, .9), (2, .85, .95), (3 + T3, .28, .7), (3 + 2 * T3, .3, .8)), 10, hall(.7), -13)
@stem('one1_top', q=6)
def _(r):
    """Tonnage. The low brass lifts a second, puts it down, lifts it again. Above that the men have the first line of the hymn, and are not allowed to get to the second."""
    b = buf(16)
    for bar in range(16):
        ro = O1R[bar % 8]; lo = LOW[ro]; up = near(hz(lo) * cents(200 if ro != 'G' else 100))
        for k, nt in enumerate((lo, up, lo)): put(b, brass(r, [nt, near(hz(nt) * 2), near(hz(nt) * 3)], .92 * BEAT, .03, .18, .95, 4, rasp=1.35), bar * 4 + k, .44, 0, r, .003)
        put(b, strings(r, ['E4', 'E5'], BAR + .1, .2, .25, .6, 3 / BEAT, 6, 5200), bar * 4, .16)
        if bar % 4 == 3: put(b, brass(r, [lo, near(hz(lo) * 2), near(hz(lo) * 3)], 1.1 * BEAT, vel=1, n=3, swell=True, rel=.1), bar * 4 + 3, .40, 0, r)
    for start in (0, 32):
        for t, nt, L in HYMN[:7]: put(b, men(r, [nt, near(hz(nt) / 2)], L * BEAT * .98 + .15, .95, 'a', .06, .2, 10, 5200), start + t, .34, 0, r, .006)
        for t, nt, L in HYMN[:3]: put(b, men(r, [nt, near(hz(nt) / 2)], L * BEAT * .98 + .1, .95, 'a', .05, .15, 10, 5200), start + 24 + t, .36, 0, r, .006)
    return bus(room(b, hall(1.6, 100), .32), -15, 2.9, 1.15)
O2R = ('A1', 'Ab1', 'G1', 'F1', 'A1', 'Ab1', 'F#1', 'F1')
@stem('one2_drums', 8, q=5)
def _(r):
    """Lower, lower. Two and two. The lights are out, so the drums come from different sides, and there are holes in the bar where a pillar used to be."""
    b = buf(8)
    for bar in range(8):
        for st in (0, 2):
            for k, o in enumerate((0, 2 * T3)): put(b, stroke(r, 'E4', 1 - .1 * k, 2.0, 2.2), bar * 4 + st + o, .18, -.5 if st == 0 else .5, None); put(b, ensemble(r, 44 if st == 0 else 50, 1 - .15 * k, 3), bar * 4 + st + o, .54, 0, r, .003)
        put(b, sledge(r, 1), bar * 4 + 1 + T3, .50, -.35, r, .002); put(b, sledge(r, 1), bar * 4 + 3 + T3, .54, .35, r, .002)
        for k in range(12): (k + bar) % 5 and put(b, taiko(r, 112 if k % 2 else 84, (.7, .3, .5)[k % 3], .45, .5), bar * 4 + k * T3, .25, .8 * math.sin(k * 2.6 + bar), r, .003)
        put(b, dig(r, 1.5 * BEAT), bar * 4 + (.5 if bar % 2 else 2.4), .16, -.5 if bar % 2 else .5); put(b, boomdrum(r, .9), bar * 4, .40, 0, r)
        if bar % 4 == 3: put(b, stereo(boulders(r, 1.5, 9, 1.2)), bar * 4 + 2, .40); [put(b, ensemble(r, 74 - 6 * k, .6 + .08 * k, 2), bar * 4 + 2 + k * T3, .32, 0, r) for k in range(6)]
    return bus(room(b, hall(1.5, 101), .24), -13, 3.4, 1.5)
@stem('one2_low', 8, q=7)
def _(r): return drag(r, O2R, ((0, .6, 1.), (2 * T3, .55, .9), (1 + 2 * T3, .28, .7), (2, .6, .95), (2 + 2 * T3, .55, .9), (3 + 2 * T3, .3, .75)), 12, hall(.7), -13)
@stem('one2_top', q=6)
def _(r):
    """Robbing. The harmony comes down a semitone at a time and the men's one note stays where it is, so that each chord takes away a bit more of what it was standing on. White light: strings,
    very high, straight, from nowhere, and then right in your face."""
    b = buf(16)
    for bar in range(16):
        lo = O2R[bar % 8]; f = hz(lo)
        for st in (0, 2): put(b, brass(r, [lo, near(f * 2), near(f * 2 * cents(700 if bar % 4 != 2 else 600))], 1.25 * BEAT, .03, .3, .95, 4, rasp=1.45), bar * 4 + st, .42, -.2 if st == 0 else .2, r, .003)
        put(b, men(r, ['E3', 'E4'], BAR * 1.02, .85, 'o', .15, .3, 10, 4600), bar * 4, .28); put(b, men(r, [near(f * 2), near(f * 4)], BAR, .7, 'u', .2, .4), bar * 4, .20)
        if bar % 4 in (1, 3): x = strings(r, ['E6', 'F6'] if bar % 4 == 3 else ['E6'], 2.2 * BEAT, 1.0, .06, .9, 0, 7, 8200) * curve(2.2 * BEAT, (0, 0), (2.0 * BEAT, 1), (2.2 * BEAT, 0)) ** 1.5; put(b, x, bar * 4 + 1.8, .30, -.4 if bar % 4 == 1 else .4)
    for bar in (6, 14): t = T(BAR); s = np.stack([bowed(.35 + .4 * t / BAR, 280 * np.sin(np.pi * t / BAR) ** 1.3, (np.array([330, 523, 988, 1320, 2110.]) * k, np.array([1, .8, .7, .5, .3]), np.array([.9, .7, .5, .4, .3])), r, 3, .3) for k in (1, 1.006)]); put(b, unit(s) * .045, bar * 4)
    return bus(room(b, hall(1.8, 102), .34), -15, 2.8, 1.15)
O3R = ('A', 'A', 'F', 'F', 'D', 'D', 'Bb', 'G')
RING = ((0, .5, 1.25, 2, 2.25, 3.5), (.25, .75, 1, 2.5, 3), (0, .33, .67, 1.5, 2.75, 3.25, 3.5), (.5, 1.75, 2, 2.17, 3.67), (0, .25, 1.5, 1.75, 3, 3.33), (.67, 1, 2.25, 2.5, 2.75), (0, .5, .67, 1.17, 2.5, 3.5, 3.75), (0, .33, .67, 1, 1.33, 1.67, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75))
@stem('one3_drums', 8, q=5)
def _(r):
    """Last shift. The floor is dead straight at last, four to the bar with the drum behind the cowl for a kick, and the bell is just ringing."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, thump(.36, 108, 37, .024, .08, 1, 2), bar * 4 + q, .44, 0, r, .001); put(b, dig(r, .5 * BEAT), bar * 4 + q + .5, .16, .3 if q % 2 else -.3)
        for bt in RING[bar]: put(b, stroke(r, 'E4', r.uniform(.65, 1), 1.8, 2.0), bar * 4 + bt, .17, .3 * math.sin(bt * 7), None)
        for k in range(12): put(b, taiko(r, 110 if k % 3 else 80, (.95, .4, .6)[k % 3] * .85, .5, .5), bar * 4 + k * T3, .32, .6 * math.sin(k * 1.9), r, .002); put(b, flight(r, .9), bar * 4 + k * T3, .18, -.4 if k % 2 else .4, r, .002)
        for bt in (1, 3): put(b, sledge(r, 1), bar * 4 + bt, .56, 0, r, .002); put(b, chain(r, 1), bar * 4 + bt, .13, -.3, r)
        for bt in (0, 1 + 2 * T3, 2 + 2 * T3): put(b, ensemble(r, 54, 1 if bt == 0 else .8, 3), bar * 4 + bt, .38, 0, r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .44); put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.0, -2), (11000, 1.4, -6)], .002, 2), 600), bar * 4, .11)
        if bar % 4 == 3: [put(b, ensemble(r, 58 + 5 * k, .55 + .07 * k, 2), bar * 4 + 2 + k * T3, .34, 0, r) for k in range(6)]
    return bus(room(b, hall(1.2, 103), .20), -12, 4, 1.6)
@stem('one3_bass', 8, q=7)
def _(r): return drag(r, O3R, tuple((k * T3, .30 if k % 3 == 0 else .20, 1. if k % 3 == 0 else .72) for k in range(12)), 13, hall(.6), -12)
@stem('one3_top', q=6)
def _(r):
    """The whole of the hymn, all of them, at the top of their voices, over the machine and in spite of it. Brass, strings, everybody. It gets as far as the eighth bar; there it is held for four
    bars more, a fourth above home, with the bell going mad on the one note that would settle it."""
    b = buf(16); up8 = {0: 'A', 1: 'F', 2: 'D', 3: 'Bb'}
    for st, x in hymn(r, lambda nt, L: men(r, [nt, near(hz(nt) / 2), near(hz(nt) * 1.5) if hz(nt) < 280 else nt], L * BEAT * .99 + .12, 1, 'a', .05, .16, 10, 6500), 0): put(b, x, st, .42, 0, r, .004)
    for st, x in hymn(r, lambda nt, L: brass(r, [near(hz(nt) / 2), near(hz(nt))], L * BEAT * .97, .025, .15, 1, 4, rasp=1.4), 0): put(b, x, st, .34, 0, r, .003)
    for t, nt, L in HYMN[:7]: put(b, men(r, [nt, near(hz(nt) / 2)], L * BEAT * .99 + .12, 1, 'a', .05, .16, 10, 6800), 32 + t, .42, 0, r, .004); put(b, brass(r, [near(hz(nt) / 2), near(hz(nt)), near(hz(nt) * 2)], L * BEAT * .97, .025, .15, 1, 4, rasp=1.5), 32 + t, .32, 0, r, .003)
    for k, c in enumerate((('A2', 'D3', 'A3'), ('A2', 'E3', 'A3'), ('Bb2', 'E3', 'Bb3'), ('B2', 'E3', 'A3'))): put(b, men(r, [*c, 'E4'], BAR * 1.02, 1, 'a', .06, .2, 10, 6800), 48 + 4 * k, .40); put(b, brass(r, [c[0], c[1], c[2]], BAR * .96, .04, .2, .9 + .03 * k, 4, rasp=1.4), 48 + 4 * k, .38, 0, r); put(b, strings(r, ['A5', 'E6'], BAR * 1.02, .2, .2, .7 + .08 * k, 3 / BEAT, 7, 7200), 48 + 4 * k, .20)
    for bar in range(12): f = hz(LOW[O3R[bar % 8]]); put(b, strings(r, [near(f * 6), near(f * 8)], BAR + .1, .12, .15, .8, 3 / BEAT, 6, 6400), bar * 4, .17)
    return bus(room(b, hall(1.8, 104), .32), -14, 3, 1.2)

# ── One bell ─────────────────────────────────────────────────────────────────
@stem('one_bell', q=6)
def _(r):
    """Stop. One stroke, and it is allowed to ring right out: two bars with nothing in them but that. Then the A it has been standing on all day, major, and the amen: A, E. Up from there the hymn
    is played again by the guitar that was there on the first morning, and it turns out it only ever wanted one more bar. The cage climbs: every four bars somebody else comes in, first the men,
    then strings, then the town's zither when there is daylight; the bucket stops over the market at bar thirteen, and the last two bars open the door to where `victory` begins."""
    b = buf(16); put(b, stroke(r, 'E4', 1, 9, 10), 0, .50, 0, None); put(b, stroke(r, 'E3', .8, 9, 11), .01, .30, 0, None)
    H = [(2, 1, ('A2', 'E3', 'C#4')), (3, 1, ('E2', 'B2', 'G#3')), (4, 1, ('A2', 'E3', 'C#4')), (5, 1, ('F#2', 'C#3', 'A3')), (6, 1, ('D2', 'A2', 'F#3')), (7, 1, ('E2', 'B2', 'G#3')), (8, 1, ('A2', 'E3', 'C#4')), (9, 1, ('E2', 'B2', 'G#3')), (10, 1, ('F#2', 'C#3', 'A3')), (11, 1, ('A2', 'E3', 'C#4')), (12, 2, ('E2', 'B2', 'G#3')), (14, 1, ('A2', 'E3', 'C#4')), (15, 1, ('B2', 'F#3', 'E4'))]
    for bar, L, c in H:
        v = min(.92, .34 + .04 * bar); put(b, strings(r, list(c), L * BAR + 1.6, .9, 1.6, v, 0, 8, 1500 + 270 * bar), bar * 4, .33); put(b, pizz(r, near(hz(c[0]) / (2 if hz(c[0]) > 75 else 1)), .7, 1.9), bar * 4, .34, 0, r)
        if bar >= 4: put(b, men(r, list(c), L * BAR + 1.0, min(.95, v + .05), 'u' if bar < 8 else 'o' if bar < 12 else 'a', .6, 1.0, 9, 2200 + 300 * bar), bar * 4, .30)
        if bar >= 8: put(b, brass(r, [near(hz(c[0]) / 2) if hz(c[0]) > 95 else c[0], c[1]], L * BAR + .5, .5, .9, .36 + .04 * (bar - 8), 4, rasp=.7), bar * 4, .22)
    TUNE = ((16, 'A3', 3), (19, 'B3', 1), (20, 'C#4', 3), (23, 'A3', 1), (24, 'D4', 2), (26, 'F#4', 2), (28, 'E4', 4), (32, 'C#4', 3), (35, 'A3', 1), (36, 'B3', 2), (38, 'E4', 2), (40, 'C#4', 2), (42, 'B3', 2), (44, 'A3', 2), (46, 'F#3', 2), (48, 'G#3', 6))
    for t, nt, L in TUNE:
        put(b, baritone(r, nt, L * BEAT + 2.0, .62 + .004 * t), t, .40, -.12, r, .014)
        if t >= 32: put(b, men(r, [nt, near(hz(nt) * 2)], L * BEAT + .5, .7, 'o', .2, .5, 9, 3600), t, .24, 0, r, .01)
    for bt, nt, v in ((33, 'E5', .5), (34, 'A5', .5), (37, 'G#5', .5), (39, 'E5', .45), (41, 'A5', .55), (43, 'C#6', .55), (45, 'E5', .5), (47, 'C#5', .5), (49, 'B5', .65), (50, 'G#5', .6), (51, 'E5', .55), (53, 'B5', .6), (54, 'E6', .6), (57, 'C#6', .65), (58, 'A5', .6), (60, 'B5', .7), (61, 'F#5', .6), (62, 'E5', .65)): put(b, zither(r, nt, 3.6, v), bt, .22, .4, r, .012)
    put(b, strings(r, ['G#4', 'E5'], 2 * BAR + 1, 1.0, 1.2, .75, 0, 8, 6200), 48, .20); put(b, strings(r, ['E5', 'A5'], BAR + .5, .5, .6, .8, 0, 8, 6800), 56, .19); put(b, strings(r, ['E5', 'B5'], BAR + .3, .5, .5, .85, 0, 8, 7000), 60, .19)
    for bar in range(8, 16): put(b, ensemble(r, 48, .32 + .045 * (bar - 8), 3), bar * 4, .36, 0, r); bar > 10 and put(b, ensemble(r, 48, .26 + .04 * (bar - 8), 3), bar * 4 + 2 + 2 * T3, .28, 0, r)
    return bus(room(b, hall(2.1, 105), .50), -17, 2.2)

TONE.update({  # underground: darker than anything but the Char, the floor kept for the roof and Number One, a window at 300 to 1200 where the bell and the men are
    'subsidence': (-6, -1, 0, -1, -5, -10, -16, -25, -37), 'pit_air': (-2, 0, -3, -7, -13, -20, -28, -38, -50), 'pit_strokes': (-14, -5, -1, 0, -5, -11, -17, -26, -38), 'pit_hymn': (-8, -1, 0, -1, -6, -12, -18, -27, -39), 'pit_pulse': (-2, 0, -3, -5, -6, -8, -11, -17, -26),
    'pit_drums': (0, 0, -2, -4, -7, -9, -12, -17, -25), 'pit_bass': (0, 0, -2, -5, -8, -12, -19, -31, -46), 'pit_men': (-5, 0, 0, -1, -4, -8, -13, -22, -34), 'pit_hi': (-11, -4, -1, 0, -1, -2, -4, -9, -16),
    'one1_drums': (0, 0, -2, -4, -7, -10, -13, -17, -25), 'one1_low': (0, 0, -2, -5, -8, -12, -18, -30, -45), 'one1_top': (-4, 0, 0, -1, -3, -7, -12, -20, -32),
    'one2_drums': (0, 0, -2, -4, -7, -9, -12, -16, -24), 'one2_low': (0, 0, -2, -5, -8, -11, -17, -29, -43), 'one2_top': (-6, -1, 0, 0, -3, -6, -10, -17, -28),
    'one3_drums': (0, 0, -3, -5, -7, -8, -10, -13, -20), 'one3_bass': (0, 0, -2, -5, -7, -10, -16, -28, -42), 'one3_top': (-5, 0, 0, 0, -2, -5, -10, -18, -28), 'one_bell': (-6, -1, 0, -1, -4, -8, -13, -21, -32),
})
PUSH.update(pit_strokes=7.0, pit_pulse=13.0, pit_drums=9.5, pit_hi=5.5, one1_drums=6.5, one2_drums=9.5, one3_drums=6.5)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD6 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
