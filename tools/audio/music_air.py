"""The score of part seven: the shadow, the Underwriter, the way down. Same grid as music.py (96 BPM, whole bars), everything on F sharp minor, and nobody ever plays the F sharp.
python music_air.py [stem ...] [--jobs 2]

The pit came home by an amen, A to E. This chapter is a second, and longer, way to the same E: two, five, one. F sharp minor is the two. Up here nothing stands on anything, so no chord in it is allowed its
root in the bass: the F sharp chord hangs from a C sharp, the D from an A, the A from a C sharp again, and one keeps waiting for the floor. The bell of `writer_horn`, the wires and the amber plates are all that
C sharp. `writer_level` lets the F sharp be heard once, when the beam comes level. `settlement` goes to the B, stays on it all the way down, and the E arrives as the keel touches the salt.

It is the widest music in the game: strings two octaves higher than anywhere else, bowed wires, and between them nothing, because that is what there is. The Underwriter has a waltz. One bar of it is one bar of
the grid, so three slow beats, 72 a minute; it weighs, left on the first bar and right on the next; and its eighth bar is always missing: the tune comes up to its last note, there is a creak, and it begins again.
The fights are the same three beats cut in four. Brass is only heard from the skiff (`when: 'skiff'` in score.js), because that is the only place up here from which one can look at the thing."""
import sys
from multiprocessing import Pool
import music, music_pit
from music_pit import *
from sfx_air import skin, flap, sing, wire as wire_, alu, salt10, tear, blast
from sfx_writer import shipbell, knife, rod

OLD7 = set(STEMS); W = 4 / 3; T4 = 1 / 3  # one beat of the waltz, and a quarter of it, in beats of the grid
"""(what hangs over it, the bass that is not its root), one a bar"""
H16 = [(('F#3', 'A3', 'C#4', 'G#4'), 'C#2')] * 4 + [(('D3', 'F#3', 'C#4', 'E4'), 'A1')] * 4 + [(('A3', 'C#4', 'E4', 'B4'), 'C#2')] * 4 + [(('C#4', 'E4', 'F#4', 'B4'), 'G#1')] * 2 + [(('B3', 'E4', 'F#4', 'A4'), 'F#1')] * 2
"""The waltz: (bar, beat of three, note, beats). Seven bars and a hole."""
WALTZ = ((0, 0, 'C#5', 2), (0, 2, 'E5', 1), (1, 0, 'D5', 2), (1, 2, 'C#5', 1), (2, 0, 'B4', 2), (2, 2, 'D5', 1), (3, 0, 'C#5', 3), (4, 0, 'A4', 2), (4, 2, 'C#5', 1), (5, 0, 'B4', 2), (5, 2, 'A4', 1), (6, 0, 'G#4', 2.6))
WCH = [(('F#3', 'A3', 'C#4'), 'C#2'), (('F#3', 'A3', 'D4'), 'A1'), (('E3', 'G#3', 'D4'), 'B1'), (('E3', 'A3', 'C#4'), 'C#2'), (('F#3', 'A3', 'D4'), 'A1'), (('F#3', 'B3', 'D4'), 'F#1'), (('F3', 'G#3', 'C#4'), 'G#1'), (('F3', 'B3', 'C#4'), 'G#1')]
def up(nt, k): return nt[:-1] + str(int(nt[-1]) + k)
def waltz(voice, start=0, shift=0, notes=WALTZ): return [(4 * (start + b) + W * q, voice(near(hz(n) * cents(100 * shift)), L * W * BEAT)) for b, q, n, L in notes]
def harm(r, nt, dur, vel=.6):
    """A string harmonic: hardly a note, mostly the bow."""
    f = hz(nt); n = N(dur); e = np.sin(np.pi * T(dur) / dur) ** .7; return np.stack([(unit(np.sin(phase(np.full(n, f) * (1 + .003 * wander(dur, 5, r))) + r.uniform(0, 6)) + .25 * np.sin(phase(np.full(n, 2 * f)))) + .30 * unit(svf(white(dur, r), f, 24, 'bp'))) * e for _ in range(2)]) * .13 * vel
def slapc(r, v=.8, f=120): return norm(mix((flap(r, 1, 1.3), 1), (skin(r, .4, f, 1, .06), .8, .04)), 0) * v
def scale(r, f, v=.7): return norm(rod(r, f, 1.8, 1.5, .0012), 0) * v
def gust_(r, beats, v=.8, f1=2400): d = beats * BEAT; return np.stack([whoosh(r, d, 200, f1 * r.uniform(.9, 1.1), .6, 1.0, 1.8) for _ in range(2)]) * v
def hang(r, R, pat, gain, ir, thr=-13):
    """The bass: notes given, twelve places to the bar, an amp and a sine under it."""
    b = buf(len(R)); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, nt in enumerate(R):
        f = hz(nt)
        for k, d, v in pat: d = d * T4 * BEAT; put_m(dry, bassnote(r, nt, d + .03, v, d < .3), bar * 4 + k * T4 + r.normal(0, .0015)); put_m(sub, sine(f, d) * curve(d, (0, 0), (.008, 1), (d * .8, .8), (d, 0)) * v, bar * 4 + k * T4)
    b[0] += unit(hp(lap(lambda v: amp(v, gain, 2000), dry), 105, 2, True)) * .13; b[1] += unit(hp(lap(lambda v: amp(v, gain * .9, 2350), np.roll(dry, N(.0118))), 105, 2, True)) * .13; b += unit(lap(lambda v: amp(v, gain * .35, 1200), dry)) * .11; return bus(room(b + unit(lp(sub, 140, 2, True)) * .14, ir, .07), thr, 3.1, 1.2)

# ── The shadow, and the ship when nobody is shooting ─────────────────────────
@stem('shadow', q=7)
def _(r):
    """Supper. Four bars of the evening guitar over the pit's A, so nearly home; on the fifth bar the E it wanted goes flat, the zither stops in the middle of a phrase, and something comes over the roofs from the back of the hall to
    the front of it. It takes eleven bars to pass. It is not menacing. It is a very large chord with no bottom, and one stroke of a ship's bell, and it is sorry."""
    b = buf(16)
    for k, c in enumerate((('A2', 'E3', 'C#4'), ('E2', 'B2', 'G#3'), ('F#2', 'C#3', 'A3'), ('D2', 'A2', 'F#3'))): put(b, strings(r, list(c), BAR + 1.6, .7, 1.4, .55, 0, 7, 2400), k * 4, .34); put(b, pizz(r, near(hz(c[0]) / (2 if hz(c[0]) > 85 else 1)), .65, 1.8), k * 4, .34, 0, r)
    for t, nt, L in ((0, 'A3', 3), (3, 'B3', 1), (4, 'C#4', 3), (7, 'E4', 1), (8, 'F#4', 2), (10, 'E4', 2), (12, 'D4', 2), (14, 'C#4', 2), (16, 'B3', 5)): put(b, baritone(r, nt, L * BEAT + 1.6, .66), t, .40, -.12, r, .014)
    for bt, nt in ((1, 'E5'), (2, 'A5'), (5, 'G#5'), (6, 'B5'), (9, 'C#6'), (11, 'A5'), (13, 'F#5'), (15, 'A5')): put(b, zither(r, nt, 3.0, .55), bt, .20, .4, r, .012)
    d = 11 * BAR; n = N(d); u = T(d) / d; e = np.sin(np.pi * np.minimum(u * 1.05, 1)) ** .8
    for c in range(2): x = sum(np.sin(phase(np.full(n, hz(nt) * cents(r.uniform(-6, 6))) * 2 ** (.012 * (1 - 2 * u)))) * a for nt, a in (('C#2', .3), ('G#2', .5), ('C#3', .7), ('A3', .7), ('E4', .55), ('B4', .35))); lowr = svf(brown(d, r), 90 + 190 * e, .9); pan = (.35 + .65 * u) if c else (1 - .65 * u); add(b[c], (unit(x) * .062 + unit(lowr) * .022) * e * pan, 4.5 * BAR, 1, True)
    put(b, stereo(shipbell(r, .9, 6.5, 8)), 28, .30, 0, None)
    for bar, c, v in ((5, ('C#6', 'E6'), .5), (7, ('C#6', 'G#6'), .6), (9, ('D6', 'F#6'), .65), (11, ('C#6', 'G#6'), .7), (13, ('B5', 'E6'), .6)): put(b, strings(r, list(c), 2 * BAR + 1.8, 1.8, 1.8, v, 0, 8, 7800), bar * 4, .20)
    for t, x in waltz(lambda nt, L: harm(r, up(nt, 1), L + .8, .8), 8): put(b, x, t, .16)
    for bt in (24, 37, 49, 57): put(b, stereo(knife(r, 3.0, 4, 7, 56), .6 - .02 * bt), bt, .10)
    return bus(room(b, hall(2.6, 110), .55), -18, 2)
@stem('air_wires', q=7)
def _(r):
    """What the ship plays by itself: the rigging, an open fifth with a ninth over it. In the keel there is this and next to nothing else."""
    b = buf(16); d = 16 * BAR; b += metalpad(d, r, [hz('C#3'), hz('C#3') * 1.003, hz('G#3'), hz('D#4') * .999, hz('G#4') * 1.002], 5, move=.13) * .11
    for bt, nt, p in ((3, 'C#3', -.5), (13, 'G#3', .6), (22, 'C#3', .1), (24, 'E4', .7), (35, 'A2', -.6), (44, 'G#3', .4), (52, 'G#2', 0), (54.7, 'D#4', -.7)): put(b, hp(string(pick(r, 4.5, hz(nt), .1, .0014, .3), hz(nt), 6, .6, .2, .006, .05), 80), bt, .085, p, r, .02)
    for bt, f in ((17, 58), (47, 52)): put(b, stereo(knife(r, 3.4, 4, 7, f), r.uniform(-.6, .6)), bt, .06)
    return bus(room(b, hall(2.4, 111), .6), -18, 2)
@stem('air_high', q=8)
def _(r):
    """The horizon. Very high strings, nearly still, changing once in ten seconds; two octaves of nothing under them."""
    b = buf(16)
    for k, (c, v) in enumerate(((('C#6', 'G#6'), .55), (('C#6', 'F#6'), .5), (('A5', 'E6'), .6), (('B5', 'F#6'), .6))): put(b, strings(r, list(c), 4 * BAR + 3.2, 3.0, 3.2, v, 0, 9, 8200), k * 16, .30); put(b, strings(r, [up(c[0], -1)], 4 * BAR + 3.0, 3.4, 3.0, v * .7, 0, 6, 3600), k * 16 + 1, .15)
    for bt, nt in ((6, 'E7'), (21, 'C#7'), (38, 'G#6'), (43, 'E7'), (58, 'B6')): put(b, harm(r, nt, 5.0, .5), bt, .22)
    return bus(room(b, hall(2.8, 112, 1.2), .7), -18, 2)
@stem('air_tune', q=7)
def _(r):
    """The waltz before it has anybody to dance with: once on a zither, very far apart, and once in harmonics. It stops where it always stops."""
    b = buf(16)
    for t, x in waltz(lambda nt, L: zither(r, nt, L + 2.4, .66), 1): put(b, x, t, .50, -.25, r, .012)
    for bar in (1, 3, 5, 7): put(b, pizz(r, WCH[bar - 1][1], .6, 2.0), bar * 4, .44, 0, r); put(b, strings(r, list(WCH[bar - 1][0]), 2 * BAR + .8, 1.2, 1.4, .4, 0, 6, 1900), bar * 4, .12)
    for t, x in waltz(lambda nt, L: harm(r, up(nt, 1), L + .9, .8), 9, 0, WALTZ[:9]): put(b, x, t, .15)
    for bar in (9, 12): put(b, lp(stereo(shipbell(r, .5, 5, 6), .4), 2600), bar * 4, .09)
    return bus(room(b, hall(2.2, 113), .55), -18, 2)
@stem('air_pulse', 8, q=7)
def _(r):
    """Somebody has looked up. Canvas, slowly beating, and a heart in three."""
    b = buf(8)
    for bar in range(8):
        put(b, taiko(r, 46, .75, 1.3, 1.8), bar * 4, .44, -.2 if bar % 2 else .2, r, .004)
        for q, v in ((1, .5), (2, .62)): put(b, slapc(r, v, 130), bar * 4 + q * W, .22, .4 if q == 1 else -.4, r, .006)
        for k in range(12): k % 4 and put(b, shaker(r, (0, .22, .4, .26)[k % 4]), bar * 4 + k * T4, .16, .3, r)
    for bar, nt in enumerate(('C#2', 'C#2', 'A1', 'A1', 'C#2', 'B1', 'G#1', 'G#1')): put(b, pizz(r, nt, .75, 1.2), bar * 4, .42, 0, r); put(b, pizz(r, up(nt, 1), .45, .6), bar * 4 + 2 * W, .28, 0, r)
    return bus(room(b, hall(1.4, 114), .25), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
AR = ['C#2'] * 4 + ['A1'] * 4 + ['C#2'] * 2 + ['B1'] * 2 + ['G#1'] * 2 + ['F#1', 'G#1']
@stem('air_drums', 8, q=6)
def _(r):
    """Three to the bar and four to the beat. One is a drum with cloth on it; two and three are a hand on a girder, and there is no floor under any of it."""
    b = buf(8)
    for bar in range(8):
        put(b, ensemble(r, 50, 1, 4), bar * 4, .60, 0, r, .003)
        for k, v in ((3, .55), (7, .6), (10, .5), (11, .7)): put(b, ensemble(r, 60, v, 3), bar * 4 + k * T4, .42, 0, r, .004)
        for q in (1, 2): put(b, hammer(r, .8, 262, .5, 1.0), bar * 4 + q * W, .30, -.3 if q == 1 else .3, r, .002); put(b, slapc(r, .9, 150), bar * 4 + q * W, .32, .25 if q == 1 else -.25, r, .003); put(b, ensemble(r, 84, .7, 2), bar * 4 + q * W, .26, 0, r, .003)
        for k in range(12): put(b, taiko(r, 118 if k % 2 else 98, (.62, .28, .45, .32)[k % 4], .45, .5), bar * 4 + k * T4, .25, .7 * math.sin(k * 1.7), r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .40, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 66 + 6 * k, .5 + .09 * k, 2), bar * 4 + (8 + k) * T4, .34, 0, r) for k in range(4)]
    return bus(room(b, hall(1.3, 115), .22), -14, 3, 1.4)
@stem('air_bass', q=8)
def _(r): return hang(r, AR, ((0, 2.6, 1.), (3, .8, .7), (4, 1.6, .85), (6, .8, .65), (7, .8, .7), (8, 1.6, .9), (10, .8, .7), (11, .8, .8)), 6.5, hall(.7), -14)
@stem('air_strings', q=6)
def _(r):
    """The strings do the work here that brass did on the ground: chords on two and three, let go at once, and over them one line that climbs a step every four bars and is taken back."""
    b = buf(16); top = ('C#6', 'C#6', 'D6', 'D6', 'E6', 'E6', 'F#6', 'E6')
    for bar, (c, _) in enumerate(H16):
        for q, v in ((1, .85), (2, .95)): put(b, strings(r, [*c[:3], up(c[1], 1)], .62 * W * BEAT, .02, .14, v, 0, 7, 6200), bar * 4 + q * W, .40, 0, r, .003)
        if bar % 4 == 3: put(b, strings(r, list(c), W * BEAT * 1.0, .02, .1, .95, 12 / BAR * 2, 7, 6200), bar * 4, .34, 0, r)
        if bar % 2 == 0: put(b, strings(r, [top[bar // 2], up(top[bar // 2], -1)], 2 * BAR + .25, .25, .35, .75, 12 / BAR, 8, 7600), bar * 4, .30)
    for bar in (7, 15): put(b, gust_(r, 4, .8), bar * 4, .10)
    return bus(room(b, hall(1.9, 116), .36), -15, 2.6, 1.1)
@stem('air_hi', 8, q=6)
def _(r):
    """Hot: the wires, struck, in fours against the three; bunting."""
    b = buf(8); L = ('C#6', 'G#5', 'E6', 'G#5', 'C#6', 'G#5', 'F#6', 'G#5', 'E6', 'B5', 'G#6', 'E6')
    for bar in range(8):
        for k in range(12): put(b, zither(r, L[(k + 3 * (bar % 2)) % 12], .5, .85 if k % 4 == 0 else .55), bar * 4 + k * T4, .20, .5 if k % 2 else -.5, r, .002); put(b, shaker(r, (1, .4, .65, .45)[k % 4]), bar * 4 + k * T4, .36, .25, r, .002)
        for k in range(24): k % 2 and put(b, shaker(r, .22), bar * 4 + k / 6, .30, -.35, r, .002)
        for q in range(3): put(b, norm(alu(r, 620 + 90 * q, .16, .4, .0004), 0) * .9, bar * 4 + q * W, .16, .6 - .6 * q, r, .002)
        if bar % 2: [put(b, taiko(r, 150 - 10 * k, .5 + .06 * k, .45, .45), bar * 4 + 2 * W + k / 6, .27, -.7 + .2 * k, r) for k in range(8)]
    return bus(room(b, hall(1.1, 117), .2), -14, 3, 1.3)
SKY = ((0, 'C#4', 3), (3, 'F#4', 1), (4, 'G#4', 2.67), (6.67, 'A4', 1.33), (8, 'E4', 4), (12, 'B3', 2.67), (14.67, 'C#4', 1.33), (16, 'D4', 3), (19, 'A4', 1), (20, 'B4', 2.67), (22.67, 'C#5', 1.33), (24, 'F#4', 6), (32, 'C#4', 3), (35, 'A4', 1), (36, 'B4', 2.67), (38.67, 'C#5', 1.33), (40, 'E5', 4), (44, 'D5', 2.67), (46.67, 'B4', 1.33), (48, 'G#4', 4), (52, 'B4', 4), (56, 'C#5', 4), (60, 'A4', 3.4))
@stem('air_brass', q=6)
def _(r):
    """Lark's. Horns, wide open, because she has the only seat in the house: a fourth up, and then as far as it goes. Only heard from her deck."""
    b = buf(16)
    for t, nt, L in SKY: put(b, brass(r, [nt, near(hz(nt) / 2)], L * BEAT * .98 + .1, .05, .22, .92, 5, rasp=.95), t, .46, 0, r, .004); put(b, strings(r, [up(nt, 1)], L * BEAT + .2, .08, .2, .8, 0, 8, 7000), t, .20, 0, r)
    for bar, (c, _) in enumerate(H16): put(b, brass(r, [c[0], c[2]], 1.1 * BEAT, .04, .25, .7, 4, rasp=.8), bar * 4 + W, .22, -.3, r); put(b, brass(r, [c[0], c[2]], .9 * BEAT, .04, .25, .75, 4, rasp=.8), bar * 4 + 2 * W, .22, .3, r)
    return bus(room(b, hall(2.0, 118), .40), -15, 2.6, 1.1)
@stem('air_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(6.5))); add(b, boomdrum(r), 0, .7); add(b, ensemble(r, 52, 1, 4), 0, .7); add(b, stereo(shipbell(r, 1, 6, 6.5), .1), 0, .30); add(b, stereo(tear(r, .35, 600, 7000), -.3), 0, .22); add(b, strings(r, ['C#4', 'G#4', 'A4', 'C#6', 'D6'], 2.6, .02, 1.9, 1, 12 / BAR * 2, 8, 7600), 0, .60); add(b, gust_(r, 3.2, 1, 4200), .05, .28); add(b, stereo(hammer(r, 1, 262, .9, 2.0), .2), 0, .34); w = conv(b, hall(2.1, 119))[:, :b.shape[1]]; x = b + .4 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── The Underwriter ──────────────────────────────────────────────────────────
@stem('writer1_drums', 8, q=6)
def _(r):
    """Assessment. A pan comes down on the left; two small things are counted; a pan comes down on the right. In the eighth bar somebody waits."""
    b = buf(8)
    for bar in range(8):
        s = -.55 if bar % 2 == 0 else .55; last = bar == 7
        if not last: put(b, norm(mix((thump(1.0, 86, 32, .04, .16), 1), (scale(r, 104 if s < 0 else 92.5), .5), (salt10(r, .8), .35, .01)), 0), bar * 4, .58, s, r, .003); put(b, ensemble(r, 46, 1, 3), bar * 4, .52, 0, r, .003)
        else: put(b, stereo(knife(r, 2.0, 7, 4, 60), .1), bar * 4 + .2, .26); put(b, ensemble(r, 46, .5, 2), bar * 4, .4, 0, r)
        for q in (1, 2): put(b, norm(alu(r, 380 if q == 1 else 430, .18, .4, .0006), 0), bar * 4 + q * W, .22, -s * .6, r, .003); put(b, frame(r, .75 if q == 1 else .9), bar * 4 + q * W, .36, -s * .4, r, .003); put(b, ensemble(r, 88, .6, 2), bar * 4 + q * W, .24, 0, r, .003)
        for k in range(12): (not last or k > 7) and put(b, taiko(r, 122, (.4, .22, .5, .3)[k % 4], .4, .45), bar * 4 + k * T4, .21, s * math.sin(k * 1.1), r, .003); k % 2 == 0 and put(b, coin(r, 3000 if k % 4 else 3600, .10) * .5, bar * 4 + k * T4, .07, -s, r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .36, 0, r)
    return bus(room(b, hall(1.6, 120), .24), -13, 3.2, 1.4)
@stem('writer1_low', 8, q=8)
def _(r): return hang(r, [x[1] for x in WCH], ((0, 3.4, 1.), (4, 1.4, .7), (8, 1.4, .78), (10, .9, .6)), 9, hall(.8), -13)
@stem('writer1_top', q=6)
def _(r):
    """The waltz, properly dressed: low strings going oom, violas pah pah, the tune in octaves with a slide in it. The second time round it is a third higher and still does not get there."""
    b = buf(16)
    for bar in range(16):
        c, lo = WCH[bar % 8]; s = -.5 if bar % 2 == 0 else .5; put(b, strings(r, [up(lo, 1)], 1.1 * W * BEAT, .04, .3, .85, 0, 6, 2600), bar * 4, .30, 0, r)
        if bar % 8 < 7: [put(b, strings(r, list(c), .55 * W * BEAT, .02, .16, v, 0, 6, 4600) * np.array([[1 - s * .7], [1 + s * .7]]), bar * 4 + q * W, .36, 0, r, .004) for q, v in ((1, .75), (2, .85))]
        else: put(b, strings(r, ['F4', 'B4', 'G#5'], .9 * BAR, .5, .2, .85, 12 / BAR, 8, 6400), bar * 4, .34)
    for st, sh in ((0, 0), (8, 3)):
        for t, x in waltz(lambda nt, L: strings(r, [nt, up(nt, 1)], L * .98 + .12, .05, .2, .95, 0, 9, 7000), st, sh): put(b, x, t, .46, 0, r, .006)
        for t, x in waltz(lambda nt, L: glass(r, up(nt, 1), L + .6, .6), st, sh): put(b, x, t, .16, 0, r, .006)
        put(b, stereo(shipbell(r, .7, 5, 6)), 4 * st, .13, 0, None)
    return bus(room(b, hall(2.0, 121), .36), -15, 2.7, 1.1)
W2 = ('A1', 'A1', 'C#2', 'C#2', 'D2', 'D2', 'B1', 'G#1')
@stem('writer2_drums', 8, q=6)
def _(r):
    """Deductions, seen from the boat. The three is now going round and round: one in the bar, with the propellers in twelve and a door slamming on the last beat of every other bar."""
    b = buf(8)
    for bar in range(8):
        for k, v in ((0, 1.), (4, .8), (6, .6), (8, .9), (11, .7)): put(b, ensemble(r, 56, v, 4), bar * 4 + k * T4, .52, 0, r, .003)
        for k in range(12): put(b, taiko(r, 128 if k % 3 else 100, (.8, .35, .5, .4)[k % 4], .4, .45), bar * 4 + k * T4, .28, .8 * math.sin(bar * 12 + k * math.pi / 6), r, .002); put(b, chuff(r, .8 if k % 2 == 0 else .5, .12), bar * 4 + k * T4, .14, .8 * math.sin(k * math.pi / 6), r, .002)
        for q in (1, 2): put(b, hammer(r, .9, 233, .6, 1.2), bar * 4 + q * W, .34, .3 * (-1) ** q, r, .002); put(b, slapc(r, 1, 140), bar * 4 + q * W, .30, -.3 * (-1) ** q, r, .003)
        if bar % 2: put(b, norm(mix((thump(.9, 92, 34, .035, .13), 1), (norm(chainrun(r, .7, 8), 0), .35, .02), (scale(r, 112), .5)), 0), bar * 4 + 2 * W, .56, 0, r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .42, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 60 + 5 * k, .5 + .06 * k, 2), bar * 4 + (4 + k) * T4, .32, 0, r) for k in range(8)]
    return bus(room(b, hall(1.4, 122), .22), -13, 3.4, 1.5)
@stem('writer2_low', 8, q=8)
def _(r): return hang(r, W2, ((0, .9, 1.), (1, .7, .6), (2, .9, .75), (4, .9, .95), (5, .7, .6), (6, .9, .75), (8, .9, .95), (9, .7, .6), (10, .9, .8), (11, .8, .85)), 10, hall(.7), -13)
@stem('writer2_top', q=6)
def _(r):
    """Her tune and its waltz at the same time, and for once hers is the louder: horns from the deck, the strings of the thing overhead trying to go on with what it was saying."""
    b = buf(16)
    for t, nt, L in SKY: put(b, brass(r, [nt, near(hz(nt) / 2), near(hz(nt) * 1.5) if hz(nt) < 330 else nt], L * BEAT * .97 + .06, .035, .18, 1, 5, rasp=1.2), t, .48, 0, r, .004); put(b, choir(r, [up(nt, 1)], L * BEAT + .25, 'a', .06, .2, .9), t, .16, 0, r)
    for st in (0, 8):
        for t, x in waltz(lambda nt, L: strings(r, [up(nt, 1)], L * .9 + .1, .03, .12, .9, 12 / BAR * 2, 8, 8000), st, -2 if st else 0): put(b, x, t, .22, 0, r)
    for bar in range(16): f = hz(up(W2[bar % 8], 1)); put(b, brass(r, [near(f), near(f * 1.5)], 1.0 * BEAT, .03, .2, .95, 4, rasp=1.4), bar * 4, .32, 0, r, .003); bar % 4 == 3 and put(b, gust_(r, 4, 1, 3600), bar * 4, .12)
    return bus(room(b, hall(1.9, 123), .34), -15, 2.8, 1.15)
W3 = ('C#2', 'C#2', 'A1', 'A1', 'B1', 'B1', 'D2', 'G#1')
@stem('writer3_drums', 8, q=6)
def _(r):
    """Settlement. Three in the pans and four in the floor, both at once and neither giving way; on the last bar they agree, which is worse."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, thump(.36, 112, 38, .024, .08, 1, 2), bar * 4 + q, .42, 0, r, .001); put(b, shaker(r, .8), bar * 4 + q + .5, .40, .3, r, .002)
        for q in range(3): put(b, norm(mix((thump(.7, 94, 36, .03, .11), 1), (scale(r, (104, 92.5, 82.4)[q]), .6)), 0), bar * 4 + q * W, .46, (-.6, .6, 0)[q], r, .002); put(b, hammer(r, .95 if q else .7, 247, .6, 1.2), bar * 4 + q * W, .32, (0, -.3, .3)[q], r, .002)
        for k in range(12): put(b, taiko(r, 116 if k % 4 else 84, (.9, .4, .55, .45)[k % 4] * .9, .45, .5), bar * 4 + k * T4, .31, .6 * math.sin(k * 1.9), r, .002); put(b, coin(r, 3000 + 250 * (k % 4), .08) * .6, bar * 4 + k * T4, .07, .5, r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .44); put(b, stereo(shipbell(r, 1, 3.5, 3.5)), bar * 4, .13, 0, None); put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.0, -2), (11000, 1.4, -6)], .002, 2), 600), bar * 4, .10)
        if bar % 4 == 3: [put(b, ensemble(r, 56 + 4 * k, .5 + .05 * k, 2), bar * 4 + k * T4, .33, 0, r) for k in range(12)]
    return bus(room(b, hall(1.3, 124), .2), -12, 3.8, 1.6)
@stem('writer3_bass', 8, q=8)
def _(r): return hang(r, W3, tuple((k, .9 if k % 4 == 0 else .7, 1. if k % 4 == 0 else .85 if k % 3 == 0 else .68) for k in range(12)), 12.5, hall(.6), -12)
@stem('writer3_top', q=6)
def _(r):
    """The waltz with everybody in it and no manners left. It gets as far as the hole in the eighth bar, falls in, tries a tone higher, falls in, and in the last four bars holds on to the edge: B, D sharp, F sharp, A, which wants an E more than
    anything in the world."""
    b = buf(16)
    for st, sh, n in ((0, 0, 12), (8, 2, 7)):
        for t, x in waltz(lambda nt, L: strings(r, [nt, up(nt, 1)], L * .97 + .1, .03, .14, 1, 0, 10, 8000), st, sh, WALTZ[:n]): put(b, x, t, .44, 0, r, .004)
        for t, x in waltz(lambda nt, L: choir(r, [nt, up(nt, -1)], L + .15, 'a', .05, .18, 1, 10), st, sh, WALTZ[:n]): put(b, x, t, .36, 0, r, .004)
    for bar in range(12):
        c, lo = WCH[bar % 8]; k = 200 if bar >= 8 else 0; c = [near(hz(x) * cents(k)) for x in c]; [put(b, strings(r, [*c, up(c[2], 1)], .5 * W * BEAT, .015, .1, 1, 0, 7, 6500), bar * 4 + q * W, .36, .4 * (-1) ** q * 0, r, .003) for q in (1, 2)]; put(b, strings(r, [near(hz(up(lo, 2)) * cents(k)), near(hz(up(lo, 2)) * cents(k + 600))], .8 * W * BEAT, .015, .2, 1, 12 / BAR * 2, 7, 5200), bar * 4, .34, 0, r)
    for k, c in enumerate((('B2', 'F#3', 'D#4', 'A4'), ('B2', 'F#3', 'D#4', 'B4'), ('B2', 'A3', 'D#4', 'C#5'), ('B2', 'A3', 'F#4', 'D#5'))): put(b, strings(r, [*c, up(c[3], 1)], BAR * 1.02, .06, .2, .9 + .03 * k, 12 / BAR, 9, 7600), 48 + 4 * k, .46); put(b, choir(r, [c[2], c[3]], BAR * 1.02, 'a', .08, .2, 1, 10), 48 + 4 * k, .34); put(b, stereo(knife(r, 2.4, 8 + 3 * k, 14 + 5 * k, 62 + 4 * k)), 48 + 4 * k, .10)
    return bus(room(b, hall(2.0, 125), .34), -14, 2.9, 1.2)

# ── Down ─────────────────────────────────────────────────────────────────────
@stem('settlement', q=7)
def _(r):
    """The valve. F sharp minor, with its F sharp at last, for as long as it takes to say good evening to it; then the B, and the ship goes down on that B for eight bars, a step at a time, the strings that were always two octaves too high
    coming down with it until they are where strings live. Below, somebody has the guitar out. At bar thirteen the keel touches, and it is an E, and nothing is hanging any more. The waltz gets its eighth bar."""
    b = buf(16)
    H = [(0, 2, ('F#1', 'C#3', 'A3'), ('C#6', 'A6')), (2, 2, ('D2', 'A2', 'F#3'), ('C#6', 'F#6')), (4, 2, ('B1', 'F#2', 'E3'), ('B5', 'E6')), (6, 2, ('B1', 'F#2', 'C#3'), ('A5', 'C#6')), (8, 2, ('B1', 'F#2', 'D#3'), ('F#5', 'B5')), (10, 2, ('B1', 'A2', 'D#3'), ('F#4', 'D#5')), (12, 2, ('E1', 'E2', 'B2', 'G#3'), ('E4', 'B4')), (14, 1, ('A1', 'E2', 'C#3'), ('C#4', 'A4')), (15, 1, ('B1', 'F#2', 'D#3'), ('B3', 'F#4'))]
    for bar, L, lo, hi in H: v = .5 + .012 * bar; put(b, strings(r, list(lo), L * BAR + 1.8, 1.0, 1.7, v, 0, 8, 1700 + 60 * bar), bar * 4, .34); put(b, strings(r, list(hi), L * BAR + 1.8, 1.2, 1.7, v, 0, 9, 8000 - 260 * bar), bar * 4, .24); put(b, pizz(r, lo[0] if hz(lo[0]) < 85 else near(hz(lo[0]) / 2), .7, 2.2), bar * 4, .34, 0, r)
    n = N(12.2 * BAR); e = curve(12.2 * BAR, (0, 0), (3, 1), (24, .8), (12.2 * BAR, 0)); [add(b[c], unit(svf(pink(12.2 * BAR, r), 700 * np.linspace(1, .4, n), .8)) * e * .022, 0, 1, True) for c in range(2)]
    for t, x in waltz(lambda nt, L: harm(r, up(nt, 1), L + 1.0, .8), 0, 0, WALTZ[:7]): put(b, x, t, .14)
    for t, nt, L in ((16, 'B3', 3), (19, 'C#4', 1), (20, 'E4', 3), (23, 'F#4', 1), (24, 'E4', 2), (26, 'C#4', 2), (28, 'B3', 4), (32, 'F#3', 2), (34, 'A3', 2), (36, 'B3', 3), (39, 'D#4', 1), (40, 'F#4', 3), (43, 'E4', 1), (44, 'D#4', 3.4), (48, 'E4', 5), (54, 'B3', 2), (56, 'C#4', 3), (59, 'E4', 1), (60, 'D#4', 3)): put(b, baritone(r, nt, L * BEAT + 2.0, .62 + .002 * t), t, .40, -.12, r, .014)
    for t, x in waltz(lambda nt, L: men(r, [near(hz(nt) / 2), near(hz(nt) / 4)], L + .5, .6, 'u', .25, .5, 9, 2600), 8, 0, ((0, 0, 'B4', 2), (0, 2, 'D#5', 1), (1, 0, 'F#5', 3), (2, 0, 'D#5', 2), (2, 2, 'C#5', 1), (3, 0, 'D#5', 2.8), (4, 0, 'E5', 5.5), (6, 0, 'C#5', 3), (7, 0, 'B4', 2.8))): put(b, x, t, .30, 0, r, .01)
    put(b, mix((thump(2.2, 64, 30, .07, .5), 1), (skin(r, 1.6, 44, 1, .5), .5)), 48, .44); put(b, ensemble(r, 46, .5, 4), 48, .3); put(b, stereo(shipbell(r, .5, 6, 8, CS5 * 2 ** (3 / 12)), .3), 50.67, .08, 0, None)
    for bt, nt in ((49, 'E5'), (50.33, 'G#5'), (51.67, 'B5'), (53, 'E6'), (57, 'C#6'), (58.33, 'A5'), (60, 'B5'), (61.33, 'F#5'), (62.67, 'D#5')): put(b, zither(r, nt, 3.4, .55), bt, .20, .4, r, .012)
    for bar in range(12, 16): put(b, ensemble(r, 48, .34 + .05 * (bar - 12), 3), bar * 4, .34, 0, r)
    return bus(room(b, hall(2.3, 126), .50), -17, 2.2)
from sfx_air import CS5

TONE.update({  # as open at the top as the pit was shut, and as little under 100 Hz as a fight can do with; what weight there is comes with the Underwriter
    'shadow': (-15, -8, 0, 0, -4, -9, -14, -21, -31), 'air_wires': (-20, -3, 0, -6, -9, -13, -26, -34, -44), 'air_high': (-60, -48, -34, -8, 0, -2, -6, -12, -24), 'air_tune': (-28, -12, -3, 0, -1, -5, -13, -21, -32), 'air_pulse': (-3, 0, -2, -4, -5, -7, -9, -14, -22),
    'air_drums': (-1, 0, -1, -3, -5, -7, -9, -13, -21), 'air_bass': (0, 0, -3, -6, -9, -12, -19, -31, -46), 'air_strings': (-42, -38, -3, 0, 0, -2, -6, -13, -27), 'air_hi': (-14, -6, -2, -1, 0, 0, -2, -6, -12), 'air_brass': (-46, -34, 0, 0, -2, -5, -10, -18, -34),
    'writer1_drums': (0, 0, -2, -4, -6, -8, -11, -15, -23), 'writer1_low': (0, 0, -2, -5, -8, -12, -19, -30, -45), 'writer1_top': (-24, -6, -1, 0, -2, -5, -9, -15, -26),
    'writer2_drums': (-1, 0, -1, -3, -5, -7, -9, -13, -21), 'writer2_low': (0, 0, -2, -4, -7, -11, -17, -28, -42), 'writer2_top': (-42, -17, -3, 0, -2, -6, -11, -19, -32),
    'writer3_drums': (0, 0, -2, -4, -6, -7, -9, -12, -19), 'writer3_bass': (0, 0, -2, -4, -7, -10, -16, -28, -42), 'writer3_top': (-36, -26, -4, 0, -1, -4, -8, -14, -26), 'settlement': (-9, -5, 0, 0, -4, -10, -15, -23, -34),
})
PUSH.update(air_pulse=11.0, air_drums=8.0, air_hi=5.5, air_wires=4.5, writer1_drums=8.0, writer2_drums=6.5, writer3_drums=6.0)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD7 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
