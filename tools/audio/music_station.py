"""The score of part ten: the demand, the pans, the Charge, and the earth. Same grid as music.py (96 BPM, whole bars).  python music_station.py [stem ...] [--jobs 2]

The mains are fifty cycles, and that is not a note anybody plays: it is a G and a third of a semitone. So nobody here is asked to play what is written; they are tuned to the switchboard (`mains_`): every note is a whole-number multiple of that hum, as pure as a wire, but for
the fifth, which is a hair too wide and beats. The hum never stops, in any state, at any time. What moves over it goes up its overtones, four, five, six, seven, nine (`RISE`), and leaves out the eighth, which would be home; it gets fuller all the time and it does not get louder.
Organ reeds, a bowed bass, brushes; the drums are relays, contactors and a knife switch. For the Charge the hum is the pedal and the needle of its meter is the pulse, on G, then on A, then on B: a step a phase.
In `earth` the hum stops. There is a bar of nothing, the first in the game. Then a piano, at the pitch that everybody else in the world uses, has the tune from the tail of the Meridian, in the major, with one finger, and the rain does the rest."""
import sys
from contextlib import contextmanager
from multiprocessing import Pool
import music, instruments, music_works, music_office
from music_works import *
from music_office import piano
from music_char import organ, relayclick, glass
from music_town import harmonium, zither, pizz
from sfx_station import arcing, corona, snarl, knifeswitch, china, sherds, facets, chimes, jarhit, seam_
from sfx_charge import needle, risen, rack_

OLD10 = set(STEMS)
_J = (1, 17 / 16, 9 / 8, 19 / 16, 5 / 4, 4 / 3, 11 / 8, 1.513, 13 / 8, 27 / 16, 7 / 4, 15 / 8)
def hz50(n): k = int(round(12 * math.log2(_hz(n) / 440.0))) + 38; return 50.0 * 2 ** (k // 12) * _J[k % 12]
_hz = instruments.hz
@contextmanager
def mains_():
    """Everybody tunes to the switchboard, for as long as this lasts."""
    M = [m for m in list(sys.modules.values()) if getattr(m, 'hz', None) is _hz and hasattr(m, '__file__')]
    for m in M: m.hz = hz50
    try: yield
    finally:
        for m in M: m.hz = _hz
def tuned(fn):
    def go(r):
        with mains_(): return fn(r)
    go.__doc__ = fn.__doc__; return go

"""(beat, note, beats): four, five, six, seven, nine. The eighth is not there."""
RISE = ((0, 'G4', 1.5), (1.5, 'B4', .5), (2, 'D5', 1), (3, 'F5', 1), (4, 'A5', 4))
"""The chord of the place, from below."""
SERIES = ('G3', 'D4', 'F4', 'A4', 'B4')

# ── Instruments ──────────────────────────────────────────────────────────────
def hum(b, r, g=1.0, parts_=((1, .55), (2, 1), (3, .45), (4, .40), (5, .16), (6, .20), (7, .12), (9, .07)), swell=.35, fifth=.25):
    """The note, for the whole of a loop, and each of its overtones coming and going by itself."""
    d = b.shape[-1] / SR; p = ptone(np.full(b.shape[-1], 50.0))
    for c in range(2): b[c] += unit(sum(np.sin(p * k + r.uniform(0, 6)) * a * (1 + swell * wander(d, .22, r, True) * (k > 1)) for k, a in parts_) + fifth * np.sin(ptone(np.full(b.shape[-1], 151.3)) + r.uniform(0, 6)) * (1 + swell * wander(d, .2, r, True))) * .12 * g
    return b
def brush(r, dur=.16, vel=.6, tip=.25): u = T(dur) / dur; return bp(white(dur, r), 1500, 9000) * np.where(u < tip, (u / tip) ** 1.4, ((1 - u) / (1 - tip)) ** 1.8) * (.7 + .3 * np.abs(wander(dur, 60, r))) * vel * .5
def stir_(r, beats, vel=.5): d = beats * BEAT; return stereo(brush(r, d, vel, .5), 0)
def contactor(r, vel=.8, f=560): return norm(mix((clack(r, f * r.uniform(.98, 1.02), .06, .0007, 150, 1.4, .15, .22, 4), 1), (thump(.22, 128, 66, .012, .035), .8), (relayclick(r, 1500, .6), .3, .012)), 0) * vel
def switch_(r, vel=1.0): return norm(mix((knifeswitch(r, 1, 400), 1), (thump(.4, 118, 48, .022, .08), .8), (burst(r, .14, [(500, .04, 0), (1800, .04, 2), (6000, .03, 1)], .0001), .5)), 0) * vel
def spit(r, vel=.7, dur=.16): return norm(arcing(r, dur, dec(dur, dur * .22, .0006)), 0) * vel
def bowbass(r, nt, dur, vel=.8, att=.10, rel=.3):
    """One bass, bowed, close: the string speaks a moment before the note does."""
    x = players(r, hz(nt), dur, 2, det=3); e = smooth(curve(dur, (0, 0), (att, 1), (max(dur - rel, att + .01), .88), (dur, 0)), .012); y = np.stack([peak(peak(lp(c, 1500, 2), 240, 4, 1.0), 700, 3, 1.2) for c in x]); return norm((y / max(np.abs(y).max(), 1e-9) + .06 * np.stack([bp(white(dur, r), 500, 2600)] * 2) * (1 - .6 * np.minimum(1, T(dur) / .2))) * e, 0) * vel
def reeds(r, notes, dur, vel=.8, att=.10, rel=.3, cut=2800): return harmonium(r, notes, dur, vel, att, rel, .05, cut)
def tickline(b, r, bars, nt, g=.30, vel=.8, dens=2):
    """The meter: a needle, and a string plucked with it."""
    for bar in range(bars):
        for s in range(4 * dens): v = vel * (1 if s % (2 * dens) == 0 else .72 if s % dens == 0 else .5); put(b, needle(r, s, v), bar * 4 + s / dens, g, .12, r, .001); put(b, pizz(r, nt, v, .4), bar * 4 + s / dens, g * .75, -.05, r, .002)
def rise(b, r, start, voice, g, pan=0.0, k=1.0, shift=0):
    for t, nt, L in RISE: put(b, voice(up(nt, shift), L * k * BEAT), start + t * k, g, pan, r, .004)
def humroom(x, seed, size=1.6, g=.35): return room(x, hall(size, seed), g)

# ── The demand ───────────────────────────────────────────────────────────────
@stem('demand', 32, q=7)
def _(r):
    """Breakfast, the second attempt: the same tune, the same guitar, the same E. In the fourth bar somebody touches the stove (eight seconds in: src/mission/cinematics10.js). After that there is another note in the room. The guitar begins again, and cannot find its own tuning; it begins a third time and gives in; the reeds have the tune now, in somebody else's key, slower, and very
    politely; and then they leave it, and only the hum is there, with all that can be got out of it, one after the other, and a needle."""
    b = buf(32); SN = 12.8; G = ((0, 'E3', 2, .62), (2, 'G#3', 1, .5), (3, 'B3', 1, .52), (4, 'C#4', 2, .6), (6, 'B3', 1, .5), (7, 'G#3', 1, .46), (8, 'A3', 2, .56), (10, 'C#4', 1.5, .5), (11.5, 'B3', 2.5, .5)); Z = ((1, 'B4'), (2.5, 'E5'), (5, 'G#5'), (9, 'E5'))
    for t, nt, L, v in G: put(b, baritone(r, nt, (L + .3) * BEAT if t < 11 else 1.1 * BEAT, v), t, .42, -.12, r, .012)
    for t, nt in Z: put(b, zither(r, nt, 2.6, .5), t, .18, .4, r, .012)
    put(b, spit(r, 1, .3), SN, .30, .1); put(b, china(r, 1900, .5), SN + .05, .10, .3)
    n = b.shape[-1]; d = n / SR; h = np.zeros((2, n)); hum(h, r, 1, swell=.5); e = curve(d, (0, 0), (SN * BEAT, 0), ((SN + .1) * BEAT, .55), (24 * BEAT, .45), (80 * BEAT, .85), (116 * BEAT, 1), (126.5 * BEAT, .8), (d, 0)); b += h * e
    for st, beats, off in ((24, 11, 14), (44, 6, 24)):  # it is pulled up, a third of a semitone, and does not know by whom
        for t, nt, L, v in G:
            if t < beats: x = baritone(r, nt, (L + .4) * BEAT, v * .9); put(b, warp(x, np.cumsum(np.full(len(x), cents(off)) * (1 + .0016 * np.sin(phase(np.full(len(x), 1.5)))))), st + t, .36, -.12, r, .02)
    with mains_():
        for t, nt, L in ((58, 'G3', 4), (62, 'B3', 2), (64, 'D4', 2), (66, 'E4', 4), (70, 'D4', 2), (72, 'B3', 2), (74, 'C4', 4), (78, 'E4', 3), (81, 'D4', 5)): put(b, reeds(r, [nt, up(nt, -1)], L * BEAT + .15, .8, .14, .4, 1900), t, .30, -.1, r, .004); put(b, bowbass(r, 'G1' if t < 74 else 'C2', L * BEAT, .6, .3, .5), t, .20)
        for k, (nt, t) in enumerate((('G4', 88), ('B4', 92), ('D5', 96), ('F5', 100), ('A5', 104))): put(b, reeds(r, [nt], (121 - t) * BEAT, .75, 1.6, 3.0, 3200), t, .17, -.5 + .25 * k); put(b, bowl(r, nt, (122 - t) * BEAT, .6, None, 1.2, 3.0), t, .13, .5 - .25 * k)
        put(b, bowbass(r, 'G1', 33 * BEAT, .8, 2.0, 4.0), 88, .26)
    for k in range(28): put(b, needle(r, k, (.9, .6)[k % 2]), 96 + k, .05 + .003 * k, .15)
    for bt in (32.5, 52, 66.5, 84, 95.5, 109, 119): put(b, spit(r, .8, .12), bt, .06, .8 * math.sin(bt))
    return bus(room(b, hall(2.4, 260), .50), -18, 2)

# ── The pans ─────────────────────────────────────────────────────────────────
@stem('pans_hum', q=7)
@tuned
def _(r):
    """The note. One bass bows it, in turns with itself, and its overtones come up one at a time, look round, and go."""
    b = hum(buf(16), r, .9, swell=.5)
    for k in range(4): put(b, bowbass(r, 'G1', 4.6 * BAR, .8, 1.8, 2.6), k * 16, .20); put(b, bowl(r, ('D4', 'F4', 'B4', 'A4')[k], 3.6 * BAR, .8, None, 2.6, 3.4), k * 16 + 5, .20, (-.5, .5, -.3, .3)[k])
    for k, nt in enumerate(('F5', 'A5', 'D5', 'B5')): put(b, harm(r, nt, 2 * BAR, .9), k * 16 + 10, .30, .6 * (-1) ** k)
    return bus(room(b, hall(2.6, 261), .50), -18, 2)
@stem('pans_reeds', q=7)
@tuned
def _(r):
    """The reeds go up the overtones, four, five, six, seven, nine, and wait there for the one that was left out. Nobody plays it. They come down by another way."""
    b = buf(16)
    for k, st in enumerate((0, 16, 32, 48)):
        rise(b, r, st + 2, lambda nt, L: reeds(r, [nt, up(nt, -1)] if k % 2 else [nt], L + .12, .8, .16, .5, 2400), .32, -.25); st % 32 and put(b, glass(r, 'F5', 5.0, .4, .3), st + 7, .14, .4, r)
        for t, nt, L in (((10, 'F4', 2), (12, 'D4', 3)), ((10, 'B4', 1.5), (11.5, 'A4', .5), (12, 'F4', 3)), ((10, 'C5', 2), (12, 'A4', 3)), ((10, 'E4', 2), (12, 'D4', 3.5)))[k]: put(b, reeds(r, [nt, up(nt, -1)], L * BEAT + .1, .7, .16, .5, 2000), st + t, .28, .1, r, .005)
    return bus(room(b, hall(2.4, 262), .52), -18, 2)
@stem('pans_brush', q=7)
@tuned
def _(r):
    """Brushes on a drum with a sheet over it; a relay somewhere that has an opinion; a wind pump."""
    b = buf(16)
    for bar in range(16):
        put(b, stir_(r, 1.6, .9), bar * 4 + .1, .16, 0, r); bar % 2 and put(b, brush(r, .14, .8), bar * 4 + 2.5, .22, .3, r); put(b, brush(r, .12, .6), bar * 4 + 3, .20, .2, r)
        for t, f in (((1.5, 1500), (1.75, 1320)), ((3.25, 1500),), (), ((.5, 1700), (2.75, 1320), (3, 1320)))[bar % 4]: put(b, relayclick(r, f, .7), bar * 4 + t, .14, .6 * math.sin(bar * 2.1 + t), r)
        if bar % 4 == 2: put(b, norm(facets(r, 1.0, 30, 1600, 5200), 0), bar * 4 + 1, .06, -.5)
        if bar % 4 == 0: put(b, taiko(r, 62, .35, 1.1), bar * 4, .26, 0, r)
    return bus(room(b, hall(1.8, 263), .45), -18, 2)
@stem('pans_pulse', 8, q=7)
@tuned
def _(r):
    """Somebody has looked up. Contactors go over in the wall, on the beat; brushes in sixteenths; the bass is plucked."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1), (6, .6), (8, .8), (14, .55)): put(b, contactor(r, v), bar * 4 + s / 4, .30, .3 * (-1) ** (s // 2), r, .003)
        for s in range(16): put(b, brush(r, .07, (.8, .35, .6, .4)[s % 4]), bar * 4 + s / 4, .22, -.25, r, .003)
        for s in range(0, 16, 2): put(b, relayclick(r, (1500, 1700)[s % 4 // 2], .7 - .2 * (s % 4 > 0)), bar * 4 + s / 4, .13, .4, r, .002)
        for s, nt, v in ((0, 'G1', 1), (6, 'D2', .6), (10, 'G1', .8), (14, ('F1', 'A1')[bar % 2], .6)): put(b, pizz(r, nt, v, 1.0), bar * 4 + s / 4, .36, 0, r, .003)
        put(b, taiko(r, 70, .5, .9, .9), bar * 4 + 2, .22, -.2, r, .004)
    return bus(room(b, hall(1.4, 264), .28), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
@stem('pans_drums', 8, q=6)
@tuned
def _(r):
    """The kit is the switchboard. A knife switch for a back beat, contactors for a kick, brushes that have been told to hurry; and across the end of every fourth bar the current runs: six relays, left to right, each a little higher."""
    b = buf(8)
    for bar in range(8):
        for t, v in ((0, 1), (.75, .6), (1.75, .75), (2.5, .85), (3.25, .55)): put(b, ensemble(r, 60, v, 3), bar * 4 + t, .46, 0, r, .003); put(b, contactor(r, v, 480), bar * 4 + t, .24, -.1, r, .002)
        put(b, switch_(r), bar * 4 + 1, .42, -.1, r, .002); put(b, switch_(r), bar * 4 + 3, .46, .1, r, .002); put(b, spit(r, .8), bar * 4 + 3, .16, .2, r, .002)
        for s in range(16): put(b, brush(r, .08, (.95, .4, .7, .5)[s % 4]), bar * 4 + s / 4, .34, .5 * math.sin(s * 1.1), r, .003); s % 2 and put(b, relayclick(r, (1320, 1700)[s % 4 == 3], .8), bar * 4 + s / 4, .15, -.6 * math.sin(s), r, .002)
        if bar % 4 == 0: put(b, boomdrum(r, .85), bar * 4, .28, 0, r)
        if bar % 4 == 3: [(put(b, taiko(r, 110 + 16 * k, .5 + .07 * k, .5, .5), bar * 4 + 2.5 + k / 4, .34, -.8 + .32 * k, r, .002), put(b, spit(r, .5 + .08 * k, .12), bar * 4 + 2.5 + k / 4, .16, -.8 + .32 * k, r, .002)) for k in range(6)]
    return bus(room(b, hall(1.2, 265), .20), -14, 3, 1.4)
@stem('pans_bass', 8, q=8)
@tuned
def _(r):
    """Fifty cycles, and it is asked for more."""
    return tread(r, ['G1'] * 6 + ['F1', 'A1'], ((0, .45, 1.), (3, .3, .7), (6, .45, .85), (7, .3, .6), (8, .3, .75), (10, .45, .95), (13, .3, .7), (14, .3, .8)), 5.5, hall(.6), -14)
@stem('pans_strings', q=6)
@tuned
def _(r):
    """The overtones, on strings, short, piled up: every other bar there is one more of them, and at the top somebody runs up the rest of the ladder and is let down."""
    b = buf(16); P_ = (('G3', 'D4'), ('G3', 'D4', 'F4'), ('G3', 'D4', 'F4', 'A4'), ('G3', 'D4', 'F4', 'A4', 'B4'))
    for bar in range(16):
        c = P_[(bar // 2) % 4]; top = up(c[-1], 1 if bar >= 8 else 0)
        for s, v in ((0, 1), (3, .7), (6, .85), (10, .8), (13, .7)): put(b, strings(r, [*c, top], .17, .008, .06, v, 0, 7, 6400), bar * 4 + s / 4, .34, 0, r, .003)
        put(b, strings(r, [c[-1], 'D4'], BAR + .1, .08, .2, .8, 12 / BAR * 2, 7, 5600), bar * 4, .28); bar % 2 == 0 and put(b, reeds(r, list(c), 2 * BAR - .1, .8, .05, .3, 3000), bar * 4, .22)
        if bar % 4 == 3: [put(b, strings(r, [nt], .15, .006, .05, .6 + .05 * k, 0, 6, 7800), bar * 4 + 2 + k / 4, .28, .5 - .13 * k, r, .003) for k, nt in enumerate(('G4', 'B4', 'D5', 'F5', 'A5', 'B5', 'C#6'))]
    return bus(room(b, hall(1.8, 266), .34), -15, 2.6, 1.1)
@stem('pans_hi', 8, q=6)
@tuned
def _(r):
    """Hot: the lamps on the board, going like mad; jars in sixteenths, and a hiss that opens on every beat."""
    b = buf(8); C = ('G5', 'D5', 'F5', 'B5', 'A5')
    for bar in range(8):
        for s in range(16): put(b, celesta(r, C[(s + bar * 16) % 5], (.8, .45, .55, .45)[s % 4], .5), bar * 4 + s / 4, .20, .6 * math.sin(s * .9), r, .003); put(b, brush(r, .06, (1, .4, .65, .45)[s % 4]), bar * 4 + s / 4, .34, -.3, r, .002); s % 4 == 2 and put(b, spit(r, .8, .10), bar * 4 + s / 4, .16, .5 * (-1) ** (s // 4), r, .002)
        put(b, norm(jarhit(r, 800, .8, .35), 0), bar * 4 + (bar % 2) * 1.5, .16, .4)
        if bar % 2: put(b, stereo(norm(corona(r, BAR / 2, 200) * (T(BAR / 2) / (BAR / 2)) ** 2, 0)), bar * 4 + 2, .10)
    return bus(room(b, hall(1.1, 267), .20), -14, 3, 1.3)
@stem('pans_stinger', 2, cue=True)
@tuned
def _(r):
    b = np.zeros((2, N(6.5))); add(b, stereo(switch_(r)), 0, .9); add(b, boomdrum(r), 0, .7); add(b, ensemble(r, 52, 1, 4), 0, .6); add(b, stereo(snarl(r, 1.6, dec(1.6, .4, .001))), .005, .34); add(b, brass(r, ['G1', 'D2', 'F2', 'G#2'], 2.1, .03, 1.3, 1, 3, rasp=1.2), 0, .42); add(b, strings(r, ['F4', 'G#4', 'D5', 'A5'], 2.6, .02, 1.8, 1, 12 / BAR * 2, 8, 7200), 0, .46); add(b, reeds(r, ['G3', 'D4', 'F4', 'A4'], 3.4, 1, .02, 2.4, 3400), 0, .30)
    [add(b, stereo(celesta(r, nt, .9, 3), p), t, .20) for nt, p, t in (('G5', -.5, 0), ('F6', .4, .06), ('A6', -.2, .12))]; w = conv(b, hall(1.9, 268))[:, :b.shape[1]]; x = b + .42 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── The Charge ───────────────────────────────────────────────────────────────
@stem('ch1_drums', 8, q=6)
@tuned
def _(r):
    """Floating. It goes round and it does not come down, so there is no one: the heaviest beat of the bar is a sixteenth late, every time, and only the needle knows where the bar is."""
    b = buf(8); tickline(b, r, 8, 'G2', .34)
    for bar in range(8):
        for s, v in ((1, 1), (5, .7), (7, .8), (11, .95), (14, .7)): put(b, ensemble(r, 62, v, 3), bar * 4 + s / 4, .44, 0, r, .003); put(b, contactor(r, v, 500), bar * 4 + s / 4, .22, .2, r, .002)
        for s in (4, 12): put(b, switch_(r, .9), bar * 4 + s / 4, .40, .1 * (s - 8) / 4, r, .002)
        for s in range(16): put(b, brush(r, .08, (.9, .5, .7, .5)[s % 4]), bar * 4 + s / 4, .30, .8 * math.sin(2 * math.pi * (s + 16 * bar) / 32), r, .003)
        put(b, norm(chainrun(r, .7, 6, (700, 1900), .06), 0), bar * 4 + 2.4, .10, .7 * (-1) ** bar)
        if bar % 4 == 3: [put(b, china(r, 1400 * 1.09 ** k, .3, .10), bar * 4 + 2 + k / 4, .18, -.7 + .2 * k, r, .002) for k in range(8)]
    return bus(room(b, hall(1.5, 270), .24), -13, 3.2, 1.4)
@stem('ch1_low', 8, q=8)
@tuned
def _(r): return tread(r, ['G1'] * 8, ((1, .6, 1.), (5, .3, .7), (7, .7, .85), (11, .6, .95), (14, .4, .75)), 7.0, hall(.8), -13)
@stem('ch1_top', q=6)
@tuned
def _(r):
    """The ladder, on reeds and strings, going round: every time somebody else begins before the last has got to the top, so it always goes up and is always at the bottom. Under it the hum, bowed."""
    b = buf(16); hum(b, r, .5)
    for bar in range(0, 16, 2): put(b, bowbass(r, 'G1', 2 * BAR + .3, .9, .3, .6), bar * 4, .20); put(b, reeds(r, ['G3', 'D4', 'F4'] if bar % 8 < 6 else ['F3', 'C4', 'E4'], 2 * BAR + .2, .8, .3, .5, 2600), bar * 4, .20)
    for k in range(8): rise(b, r, k * 8 + (k % 2), lambda nt, L: reeds(r, [nt, up(nt, -1)], L + .08, .9, .04, .12, 3400), .32, -.4 if k % 2 else .4, 1); rise(b, r, k * 8 + 4 + (k % 2), lambda nt, L: strings(r, [nt, up(nt, 1)], L + .08, .02, .12, .9, 0, 8, 7000), .30, .3 if k % 2 else -.3, 1)
    for k in range(64): put(b, celesta(r, ('G5', 'B5', 'D6', 'F6', 'A6')[k % 5], .5 + .1 * (k % 5 == 0), 1.0), k + .5, .12, .7 * math.sin(k * .4), r, .005)
    return bus(room(b, hall(2.0, 271), .36), -15, 2.7, 1.1)
@stem('ch2_drums', 8, q=6)
@tuned
def _(r):
    """Crystallised. It has come down, and now there is a one, and it is all there is: a frame, a switch, a frame. Between them crystal grows, in triplets."""
    b = buf(8); tickline(b, r, 8, 'A2', .32)
    for bar in range(8):
        put(b, ensemble(r, 48, 1, 4), bar * 4, .56, 0, r, .001); put(b, contactor(r, 1, 380), bar * 4, .40, 0, r, .001); put(b, hammer(r, .7, 196, .6, 1.2), bar * 4, .16, -.2, r, .002); put(b, norm(mix((switch_(r), 1), (hammer(r, .8, 300, .4, 1.0), .4)), 0), bar * 4 + 2, .54, 0, r, .002)
        for s, v in ((6, .7), (7, .6), (11, .6), (14, .8)): put(b, taiko(r, 88, v, .8, .8), bar * 4 + s / 4, .34, .6 * math.sin(s), r, .003)
        for t in range(12): put(b, norm(facets(r, .10, 260, 1500, 6000), 0) * (.9, .5, .65)[t % 3], bar * 4 + t / 3, .15, .8 * math.sin(t * .9 + bar), r, .003)
        for q in range(4): put(b, brush(r, .12, .8), bar * 4 + q + .5, .26, .3, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .36, 0, r)
        if bar % 4 == 3: put(b, stereo(seam_(r, 1.1, 14, 60, 420)), bar * 4 + 2.2, .18)
    return bus(room(b, hall(1.7, 272), .26), -13, 3.3, 1.45)
@stem('ch2_low', 8, q=8)
@tuned
def _(r): return tread(r, ['G1', 'G1', 'G1', 'A1', 'G1', 'G1', 'F1', 'A1'], ((0, 1.3, 1.), (6, .4, .7), (8, .9, .9), (13, .3, .7), (14, .4, .8)), 9.0, hall(.8), -13)
@stem('ch2_top', q=6)
@tuned
def _(r):
    """The ladder again, but nothing on it moves any more: each note, once it has been reached, stays, so that at the end of eight bars all of it is there at once, as clear as glass, and there is no room left to stand. Brass says, underneath, how much that is."""
    b = buf(16); hum(b, r, .55)
    for st in (0, 8):
        for k, nt in enumerate(('G4', 'B4', 'D5', 'F5', 'A5', 'B5', 'C#6')): L = (8 - k) * BAR - .3; put(b, bowl(r, nt, L, .9, None, .05, .8), (st + k) * 4, .17, -.6 + .2 * k); put(b, celesta(r, nt, 1, 3.0), (st + k) * 4, .26, .6 - .2 * k); put(b, strings(r, [nt, up(nt, -1)], L, .10, .5, .6 + .04 * k, 12 / BAR * 2, 7, 6000 + 300 * k), (st + k) * 4, .17)
        for bar, c in ((0, ('G2', 'D3')), (2, ('G2', 'F3')), (4, ('A2', 'E3')), (6, ('F2', 'A2', 'D#3'))): put(b, brass(r, list(c), 1.6 * BAR, .06, .5, .85, 4, rasp=.9), (st + bar) * 4, .36, 0, r, .003); put(b, men(r, [up(c[0], 1), up(c[1], 1)], 1.8 * BAR, .85, 'o', .10, .5, 9, 3000), (st + bar) * 4 + .5, .22)
        for k in range(24): put(b, glass(r, ('G5', 'D6', 'A5')[k % 3], .8, .5, .01), (st * 4) + 32 / 24 * k, .11, .7 * math.sin(k), r, .004)
    return bus(room(b, hall(2.2, 273), .38), -15, 2.7, 1.1)
@stem('ch2_surge', 8, q=6)
@tuned
def _(r):
    """What it asks for (`when: 'surge'` in score.js): a note that goes up without end, on strings and on the wire itself, in quavers that get shorter."""
    b = buf(8); n = b.shape[-1]; d = n / SR
    for c in range(2): b[c] += risen_loop(r, n, 200, 5 / d) * .20
    for bar in range(8):
        for s in range(16): put(b, strings(r, [('G4', 'B4', 'D5', 'F5')[s // 4], ('G5', 'B5', 'D6', 'F6')[s // 4]], .13, .005, .04, .7 + .02 * s, 0, 8, 8600), bar * 4 + s / 4, .32, .6 * math.sin(s * .7), r, .003); put(b, spit(r, .4 + .035 * s, .09), bar * 4 + s / 4, .15, -.6 * math.sin(s * .7), r, .002)
        put(b, brass(r, ['G2', 'D3', 'G#3'], BAR * .98, .7, .06, .9, 4, swell=True, rasp=1.1), bar * 4, .26)
    return bus(room(b, hall(1.7, 274), .32), -15, 2.8, 1.2)
def risen_loop(r, n, f0, up_):
    """`risen` for a loop: in n samples everybody has moved up exactly one place, so the end is the beginning."""
    u = np.arange(n) / SR * up_; out = np.zeros(n)
    for k in range(5):
        p = k + u / u[-1]; w = np.sin(np.pi * np.clip(p, 0, 5) / 5) ** 2; f = f0 * 2 ** (p - 2); out += np.sin(ptone(f)) * w
    return unit(out)
@stem('ch3_drums', 8, q=6)
@tuned
def _(r):
    """Enforcement. All of it, on every beat; the current runs across the bar from left to right, nine pans, four times over, and there is always one missing: that is where to stand."""
    b = buf(8); tickline(b, r, 8, 'B2', .30, .9, 4)
    for bar in range(8):
        for q in range(4): put(b, thump(.35, 128, 48, .022, .07, 1, 2), bar * 4 + q, .38, 0, r, .001); put(b, contactor(r, .9, 430), bar * 4 + q, .24, 0, r, .001); put(b, brush(r, .12, 1), bar * 4 + q + .5, .40, .3, r, .002)
        for s, v in ((3, .8), (6, .9), (8, .8), (11, .85), (14, .95)): put(b, ensemble(r, 66, v, 4), bar * 4 + s / 4, .42, 0, r, .003)
        for q in (1, 3): put(b, switch_(r), bar * 4 + q, .54, .15 * (q - 2), r, .002)
        gap = (bar * 5 + 2) % 9
        for k in range(18):
            if k % 9 != gap: put(b, taiko(r, 104 + 9 * (k % 9), (.9, .55, .65)[k % 3], .45, .45), bar * 4 + k * 4 / 18, .28, -.85 + .21 * (k % 9), r, .002); put(b, spit(r, .6, .08), bar * 4 + k * 4 / 18, .13, -.85 + .21 * (k % 9), r, .002)
        if bar % 2 == 0: put(b, boomdrum(r, 1), bar * 4, .30, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 72 + 5 * k, .5 + .06 * k, 2), bar * 4 + 2 + k / 4, .32, 0, r, .003) for k in range(8)]
    return bus(room(b, hall(1.3, 275), .2), -12, 3.8, 1.6)
@stem('ch3_bass', 8, q=8)
@tuned
def _(r): return tread(r, ['G1', 'G1', 'A1', 'A1', 'G1', 'G1', 'F1', 'A1'], tuple((s, .24, 1. if s in (0, 3, 6, 8, 11, 14) else .66) for s in range(16)), 11, hall(.6), -12)
@stem('ch3_top', q=6)
@tuned
def _(r):
    """Everybody goes up. The ladder in strings, in reeds a beat behind, in brass at half the speed and in voices at a quarter, all over the one note that will not move; each of them stops at the ninth and looks at where the eighth should have been. In the last bar they are all on it, holding, and there is nothing over it but weather."""
    b = buf(16); hum(b, r, .5); H = (('G3', 'D4', 'F4', 'B4'), ('G3', 'D4', 'F4', 'A4'), ('A3', 'C#4', 'F4', 'G4'), ('A3', 'E4', 'G4', 'C5'), ('G3', 'D4', 'F4', 'B4'), ('G3', 'B3', 'F4', 'A4'), ('F3', 'C4', 'D#4', 'A4'), ('F3', 'A3', 'D#4', 'A4'))
    for st in (0, 8):
        for bar in range(8):
            c = H[bar]; o = (st + bar) * 4; put(b, brass(r, [up(c[0], -1), c[0], c[2]], BAR * .96, .04, .2, .92, 4, rasp=1.2), o, .30, 0, r, .003); put(b, choir(r, [c[1], c[3], up(c[0], 1)], BAR * .98, 'a', .05, .2, 1, 10), o, .26)
            for s in range(16): put(b, celesta(r, up(c[(s * 3 + bar) % 4], 1 + (s % 4 == 0)), (.9, .5, .65, .5)[s % 4], .5), o + s / 4, .17, .6 * math.sin(s), r, .003); s % 2 == 0 and put(b, strings(r, [up(c[(s // 2) % 4], 1)], .14, .006, .05, .85, 0, 7, 8000), o + s / 4, .22, -.4 * math.sin(s), r, .003)
        for k in range(4):
            rise(b, r, (st + 2 * k) * 4, lambda nt, L: strings(r, [up(nt, 1), nt], L + .08, .02, .10, 1, 0, 9, 8000), .38, -.3); k < 3 and rise(b, r, (st + 2 * k) * 4 + 1, lambda nt, L: reeds(r, [nt, up(nt, 1)], L + .08, 1, .03, .10, 3800), .32, .4)
        for k in range(2): rise(b, r, (st + 4 * k) * 4, lambda nt, L: brass(r, [up(nt, -1), up(nt, -2)], L, .05, .3, 1, 4, rasp=1.0), .34, 0, 2)
        rise(b, r, st * 4, lambda nt, L: choir(r, [nt, up(nt, -1)], L + .2, 'a', .12, .4, 1, 10), .34, .1, 4)
    return bus(room(b, hall(2.0, 276), .32), -14, 2.9, 1.2)

# ── Earth ────────────────────────────────────────────────────────────────────
@stem('earth', 28, q=7)
def _(r):
    """The hum has stopped. One bar: nothing. One listens, because one has never heard it. Then a piano, a room away, a lid up; one finger, the tune of the first car, all sixteen bars, every note where it was but for the four that were minor, and one note in the left hand to a bar. In the ninth bar there are strings, very low and very far, and
    the zither from breakfast. In the last four the guitar has the tune with it, because it was the guitar's; and then they walk home, and stop when they get there."""
    b = buf(28); S = 4; n = 0
    for g in GTR:
        t, nt, v, L = g[0], major(g[1]), g[2], g[3]; low_ = hz(nt) < 130; put(b, piano(r, nt if low_ else up(nt, 1), min(L * BEAT + 1.6, 6.0), (.42 if low_ else .56) * v + .10), S + t, .44, -.12 if low_ else .12, r, .014)
    H = ((0, 4, ('E2', 'B2', 'E3', 'G#3')), (4, 2, ('G#2', 'E3', 'B3')), (6, 2, ('F#2', 'C#3', 'A3')), (8, 4, ('E2', 'B2', 'G#3')), (12, 2, ('C#2', 'G#2', 'E3')), (14, 2, ('B1', 'F#2', 'D#3')))
    for bar, L, c in H:
        for k in range(L): put(b, piano(r, c[1 + k % (len(c) - 1)], 4.0, .24), S + (bar + k) * 4 + 2, .30, -.25, r, .016)
        if bar >= 8: v = .30 + .03 * (bar - 8); put(b, strings(r, [*c[1:], up(c[-1], 1)], L * BAR + 1.6, 1.4, 1.5, v, 0, 9, 2200 + 220 * (bar - 8)), S + bar * 4, .20); put(b, low(r, [c[0], c[1]], L * BAR + 1.2, .4, 1.0, 1.2, 800), S + bar * 4, .18)
        if bar >= 12: put(b, harmonium(r, [c[1], c[2]], L * BAR + .2, .5, .6, .8, .05, 1800), S + bar * 4, .11)
    for bt, nt in ((36.5, 'B5'), (41, 'E6'), (45, 'G#5'), (49.5, 'C#6'), (53, 'E6'), (57, 'B5'), (61, 'F#5')): put(b, zither(r, nt, 3.2, .42), S + bt, .13, .45, r, .014)
    for g in GTR:
        if g[0] >= 48: put(b, baritone(r, major(g[1]), g[3] * BEAT + .5, g[2] * .62), S + g[0], .26, -.35, r, .012)
    E_ = 68
    for t, nt, L, v in ((0, 'E3', 4, .5), (0, 'E5', 3, .42), (3, 'G#5', 1, .36), (4, 'B5', 3, .42), (7, 'A5', 1, .34), (8, 'G#5', 4, .40), (8, 'C#3', 4, .4), (12, 'F#5', 3, .34), (12, 'B2', 4, .36), (15, 'D#5', 1, .28), (16, 'E5', 6, .38), (16, 'E2', 8, .44), (18, 'B3', 5, .28), (20, 'G#4', 5, .28), (22.5, 'E6', 6, .22)): put(b, piano(r, nt, min(L * BEAT + 2.4, 7.0), v), E_ + t, .42, .1, r, .016)
    put(b, strings(r, ['E3', 'B3', 'G#4'], 4 * BAR, .8, 5.0, .5, 0, 9, 3600), E_, .18); put(b, strings(r, ['E3', 'G#3', 'B4'], 3 * BAR, 1.2, 5.0, .4, 0, 9, 3000), E_ + 16, .15); [put(b, baritone(r, nt, 4.0, .4), E_ + t, .24, -.35, r, .012) for t, nt in ((1, 'B2'), (9, 'G#2'), (17, 'B2'), (19, 'E3'))]
    x = b.copy(); w = room(b, hall(2.4, 277), .46); g = curve(28 * BAR, (0, 0), (BAR * .93, 0), (BAR * .99, 1), (27.1 * BAR, 1), (28 * BAR, 0)); return bus(w * g, -18, 2)

TONE.update({  # the hum is at 125 in every state there is; what grows, from state to state, is the middle; the top is relays and brushes and stays where it is
    'demand': (-10, -2, 0, -1, -5, -10, -16, -24, -35), 'pans_hum': (-6, 0, -2, -6, -11, -17, -25, -36, -48), 'pans_reeds': (-26, -11, -2, 0, -1, -6, -13, -23, -36), 'pans_brush': (-10, -5, -5, -4, -2, 0, -1, -5, -13), 'pans_pulse': (-3, 0, -2, -4, -5, -6, -8, -12, -20),
    'pans_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -16), 'pans_bass': (-2, 0, -1, -4, -8, -12, -19, -31, -46), 'pans_strings': (-24, -10, -2, 0, -1, -4, -9, -16, -27), 'pans_hi': (-30, -18, -9, -4, -1, 0, -1, -5, -11),
    'ch1_drums': (-3, 0, -1, -3, -4, -5, -6, -10, -17), 'ch1_low': (-2, 0, -1, -4, -8, -12, -18, -29, -44), 'ch1_top': (-14, -5, -1, 0, -1, -4, -9, -16, -27), 'ch2_drums': (-1, 0, -1, -3, -5, -6, -8, -12, -19), 'ch2_low': (-1, 0, -1, -4, -8, -12, -18, -28, -42), 'ch2_top': (-14, -5, -1, 0, 0, -3, -8, -15, -26),
    'ch2_surge': (-30, -16, -6, -1, 0, -1, -4, -9, -18), 'ch3_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -15), 'ch3_bass': (-1, 0, -1, -4, -7, -10, -16, -27, -41), 'ch3_top': (-15, -5, -1, 0, 0, -3, -7, -13, -23), 'earth': (-16, -6, -1, 0, -3, -8, -15, -24, -36),
})
PUSH.update(pans_pulse=8.0, pans_drums=7.5, pans_hi=4.0, pans_brush=5.0, ch1_drums=7.5, ch2_drums=7.0, ch3_drums=6.0)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD10 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
