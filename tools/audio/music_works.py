"""The score of part nine: the frost, the mole, the Trustee, and the thaw. Same grid as music.py (96 BPM, whole bars).  python music_works.py [stem ...] [--jobs 2]

One chord is held from the first morning to noon: B, E, F sharp, A (`HOLD`), a dominant with its third missing, which every ear knows how to finish. One voice in it, the E, tries to go down to the D sharp. It leans, it gets forty cents of the way,
then sixty, then eighty, and is put back where it was (`lean`). It is never refused; it is only not at present. The bass has one note, a B, and does not change it. Everything else is the highest and most brittle music in the game: bowed metal, glass,
a celesta, wood on wood; under 125 hertz there is next to nothing until somebody shoots, and not much then.

The Trustee has a phrase, `TIME` (for the time being), which goes up to look and comes back to the F sharp it started from; and it has the press, one stroke a bar, on one, through all three phases: round that the drums may do as they like.
In `thaw` the E gets to the D sharp. Four bars after that the B in the bass is an E at last, and over it the tune from the tail of the Meridian, in the major, runs in quavers, like water, and does not stop to be recognised."""
import sys
from multiprocessing import Pool
import music, music_cut
from music_cut import *
from music_char import glass
from music_air import harm
from music_town import zither
from sfx_works import tick, ticks, slabcrack, shards, runner, hoar, frostpipe, drop_, crackrun, twobeat
from sfx_trustee import stamp_, screw

OLD9 = set(STEMS)
HOLD = ('B3', 'E4', 'F#4', 'A4')
"""(beat, note, beats): for the time being"""
TIME = ((0, 'F#4', .5), (.5, 'F#4', .5), (1, 'B4', 1), (2, 'A4', .5), (2.5, 'F#4', 3.5))

# ── Instruments ──────────────────────────────────────────────────────────────
def bowl(r, nt, dur, vel=.6, bend=None, att=.9, rel=1.4):
    """A steel plate, bowed on its edge: it takes its time to speak, it has no vibrato, and it beats against itself. bend: cents, a curve."""
    n = N(dur); f = hz(nt) * cents(0 if bend is None else bend); e = smooth(curve(dur, (0, 0), (min(att, dur * .4), 1), (max(dur - rel, dur * .5), .85), (dur, 0)), .03); out = np.zeros((2, n))
    for c in range(2):
        for k, a, dt in ((1, 1, 1.5), (1, .8, -1.5), (2.004, .34, 0), (2.76, .10, 3), (4.02, .13, 0), (5.40, .04, 0)): out[c] += np.sin(phase(np.full(n, 1.0) * f * k * cents((dt if c else -dt) + r.normal(0, .6))) + r.uniform(0, 6)) * a * (1 + .18 * wander(dur, 2.4, r))
        out[c] += .20 * unit(svf(white(dur, r), np.full(n, 1.0) * f * 2, 26, 'bp')) + .05 * unit(svf(white(dur, r), min(hz(nt) * 5.4, 9000), 18, 'bp'))
    return norm(out * e, -3) * vel
def lean(r, a, dur, far=60, vel=.6, tries=1):
    """The voice that would like to move. It leans towards the next note down and is put back: `far` is how many cents it gets."""
    u = T(dur) / dur; b = np.zeros(N(dur))
    for k in range(tries): c, w = (k + .62) / tries, .30 / tries; b -= far * (.7 + .3 * (k + 1) / tries) * np.where(u < c, np.clip((u - c + w) / w, 0, 1) ** 1.6, np.exp(-(u - c) / (.035 / tries)) * (u < c + .3 / tries))
    return bowl(r, a, dur, vel, smooth(b, .03), .7, .9)
def celesta(r, nt, vel=.6, dur=2.2):
    """Steel bars over small wooden boxes, felt hammers. A toy, an expensive one."""
    f = hz(nt) * cents(r.uniform(-2, 2)); t = 1.7 * (520 / f) ** .45; x = modal(dur, f * np.array([1, 1.0012, 2.0, 3.01, 5.93]), [1, .5, .10, .13 * vel, .09 * vel], t * np.array([1, .9, .5, .3, .12]), r.uniform(0, 6, 5)); k = modal(dur, [f * .5, f * .74], [.5, .3], [.035, .025], .3); return fades(norm(x + .22 * k + .05 * fit(hp(white(.01, r), 3000) * dec(.01, .0016, .0001), N(dur)), 0), .0006, min(.3, dur * .3)) * vel
def wood(r, f=900, vel=.7): return norm(mix((plank(r, .16, f * r.uniform(.99, 1.01), .035, .0003), 1), (modal(.16, [f * 1.9, f * 3.1], [.5, .25], [.02, .012], .4), .5)), 0) * vel
def snare9(r, vel=.8): return norm(mix((slabcrack(r, .5, 230), 1), (burst(r, .16, [(400, .05, 0), (1300, .05, 2), (4200, .04, 1), (9000, .025, 0)], .0001), .5), (wood(r, 520), .5)), 0) * vel
def skate(r, beats, f=980, vel=.6, pan=(-.8, .8)):
    """A runner going by, from one side to the other."""
    d = beats * BEAT; u = T(d) / d; e = np.sin(np.pi * u) ** 1.5; x = norm(runner(r, d, f * (1.03 - .06 * u), 1.0) * e, 0) * vel; a = (pan[0] + (pan[1] - pan[0]) * u + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.41
def pressbeat(r, vel=1.0): return norm(mix((stamp_(r, 1, 1.4)[N(.128):], 1), (ensemble(r, 58, 1, 3).mean(0), .55)), 0) * vel
def held(r, notes, dur, vel=.6, att=1.2, rel=1.6): return norm(sum(bowl(r, nt, dur, .9 if k else 1, None, att, rel) for k, nt in enumerate(notes)), -3) * vel
def phrase(b, r, start, voice, g, pan=0.0, k=1.0, shift=0):
    for t, nt, L in TIME: put(b, voice(up(nt, shift), L * k * BEAT), start + t * k, g, pan, r, .004)

# ── The morning ──────────────────────────────────────────────────────────────
@stem('frost', 32, q=7)
def _(r):
    """Breakfast has a tune, a guitar and a zither in E, and it begins again every eight bars. The first time it gets three bars, the second time two, then one, then a single note: each time it is caught in the middle and what it was playing at that
    moment is held. By the end nobody is playing and the chord is there."""
    b = buf(32); G = ((0, 'E3', 2, .62), (2, 'G#3', 1, .5), (3, 'B3', 1, .52), (4, 'C#4', 2, .6), (6, 'B3', 1, .5), (7, 'G#3', 1, .46), (8, 'A3', 2, .56), (10, 'C#4', 1.5, .5), (11.5, 'B3', 2.5, .5)); Z = ((1, 'B4'), (2.5, 'E5'), (5, 'G#5'), (9, 'E5'))
    for st, beats in ((0, 12), (32, 8), (64, 4), (96, 1)):
        for t, nt, L, v in G:
            if t < beats: put(b, baritone(r, nt, min(L, beats - t + .3) * BEAT + (1.2 if t + L < beats else .1), v), st + t, .40, -.12, r, .012)
        for t, nt in Z:
            if t < beats: put(b, zither(r, nt, 2.6, .5), st + t, .17, .4, r, .012)
        n = ('A4', 'F#4', 'E4', 'B3')[st // 32]; q = 32 - beats; put(b, norm(frostpipe(r, .8, 18, 44, 880), 0) * .5, st + beats - .4, .10, .3); put(b, tick(r, 2400), st + beats, .20, -.2); put(b, bowl(r, n, q * BEAT + .6, .8, None, .05, 2.4), st + beats, .30); st > 0 and put(b, bowl(r, 'A4', q * BEAT + .4, .7, None, 1.6, 2.2), st + beats + .5, .20); st > 32 and put(b, held(r, HOLD, q * BEAT, .8, 2.0, 2.4), st + beats + 1, .26)
        put(b, lean(r, 'E5', 9 * BEAT, 36 + 14 * (st // 32), .6), st + 18, .17, .1)
    for bt in (15, 23.5, 29, 43, 50.5, 58, 61, 71, 77.5, 82, 89, 93, 99, 102.5, 107, 111, 114.5, 119, 122, 126): put(b, celesta(r, ('B5', 'F#5', 'A5', 'E6', 'B4')[int(bt * 2) % 5], .38 + .001 * bt), bt, .15, .6 * math.sin(bt), r, .012)
    for bt, v in ((20, .4), (52, .55), (84, .7), (104, .8), (116, .9)): put(b, norm(conv(tick(r, 1300), pew9(r)), 0) * v, bt, .12, .7 * math.sin(bt * 1.7))
    return bus(room(b, hall(2.6, 230), .60), -18, 2)
def pew9(r):
    from sfx_works import pew
    return pew(1.8, float(r.uniform(.25, .5)), 1100, 220, 5200)

# ── The mole, when nobody is shooting ────────────────────────────────────────
@stem('mole_hold', q=7)
def _(r):
    """The chord. Four plates, bowed, and they overlap, so that it never starts and never stops. Four times in sixteen bars the E leans on the D sharp, further each time, and is put back."""
    b = buf(16)
    for k in range(4):
        for j, nt in enumerate(HOLD): put(b, bowl(r, nt, 5.2 * BAR, .8 - .05 * j, None, 3.2, 4.2), k * 16 + j * 1.5, .22, (-.6, -.2, .25, .6)[j])
        put(b, lean(r, 'E5', 7.5 * BEAT, (34, 48, 62, 80)[k], .8), k * 16 + 7, .24, .1)
    for k, nt in enumerate(('B5', 'F#5', 'A5', 'E6')): put(b, harm(r, nt, 2 * BAR, 1.0), k * 16 + 10, .5)
    return bus(room(b, hall(2.8, 231), .60), -18, 2)
@stem('mole_glass', q=7)
def _(r):
    """The celesta, thinking of one bar of something. It plays it, waits, plays it again with a note missing. Nobody winds it up."""
    b = buf(16); F = ((0, 'B5'), (.5, 'F#5'), (1, 'A5'), (1.5, 'E5'), (2.5, 'F#5'), (4, 'E6'), (5.5, 'B5'))
    for st, skip in ((4, ()), (20, (3,)), (36, (1, 4)), (52, (0, 2, 5))):
        for k, (t, nt) in enumerate(F):
            if k not in skip: put(b, celesta(r, nt, .62 - .04 * k, 3.0), st + t, .30, -.4 + .12 * k, r, .010)
        put(b, glass(r, ('F#4', 'A4', 'B4', 'E4')[st // 16], 6.0, .5, .3), st + 6.5, .20, .4, r)
    for bt, nt in ((13, 'B6'), (30.5, 'F#6'), (47, 'E6'), (62, 'A6')): put(b, celesta(r, nt, .3), bt, .16, .6, r, .01)
    return bus(room(b, hall(2.6, 232), .62), -18, 2)
@stem('mole_wood', q=7)
def _(r):
    """Two blocks of wood, a fourth apart, a long way off, knocked together by the swell under the ice. They are nearly in time."""
    b = buf(16)
    for bt in (2, 5.5, 13, 18, 21.5, 26, 34, 37.5, 41, 45, 50, 53.5, 60): [put(b, wood(r, f, v), bt + o, .26, p, r, .012) for f, v, o, p in ((740, .7, 0, -.5), (988, .5, .5, -.3))[:1 + (int(bt * 2) % 3 > 0)]]
    for bt in (9, 25, 43.5, 57): put(b, norm(conv(tick(r, 1100), pew9(r)), 0), bt, .13, .8 * math.sin(bt))
    for bt in (30, 62): put(b, skate(r, 3.5, 1180, .5, (.9, -.9)), bt - 2, .08)
    return bus(room(b, hall(2.4, 233), .66), -18, 2)
@stem('mole_pulse', 8, q=7)
def _(r):
    """Somebody has looked up. The blocks are in time now; a celesta on one note; a low B, plucked, once a bar."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1), (3, .6), (6, .8), (8, .55), (11, .7), (14, .5)): put(b, wood(r, 740 if s in (0, 6, 11) else 988, v * .8), bar * 4 + s / 4, .28, .35 * (-1) ** s, r, .004)
        for s in range(0, 16, 2): put(b, celesta(r, 'B4' if s % 6 else 'F#5', .42 + .12 * (s % 8 == 0), .7), bar * 4 + s / 4, .17, .3, r, .004)
        put(b, pizz(r, 'B1', .7, 1.2), bar * 4, .34, 0, r); put(b, taiko(r, 74, .5, .8, .9), bar * 4 + 2.5, .24, -.2, r, .005)
        if bar % 4 == 3: put(b, norm(crackrun(r, 1.0, 500, 2600, 500), 0) * .6, bar * 4 + 2.4, .12, .4)
    return bus(room(b, hall(1.6, 234), .30), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
@stem('mole_drums', 8, q=6)
def _(r):
    """Small hard drums, tuned high, and wood; the back beat is ice breaking. It slides: every other bar the second half comes a sixteenth early and nobody can stop it."""
    b = buf(8)
    for bar in range(8):
        e = -.25 if bar % 2 else 0
        for t, v in ((0, 1), (.75, .6), (1.5, .8), (2.5 + e, .75), (3.25 + e, .6)): put(b, ensemble(r, 66, v, 3), bar * 4 + t, .48, 0, r, .003)
        put(b, snare9(r, 1), bar * 4 + 1, .40, -.1, r, .002); put(b, snare9(r, 1), bar * 4 + 3 + e, .46, .1, r, .002)
        for s in range(16): put(b, wood(r, (988, 740, 1318, 740)[s % 4], (.6, .25, .45, .3)[s % 4]), bar * 4 + s / 4, .26, .7 * math.sin(s * 1.3), r, .003); s % 2 and put(b, taiko(r, 150, (.3, .5)[s % 4 == 3], .4, .4), bar * 4 + s / 4, .20, -.5 * math.sin(s), r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .8), bar * 4, .30, 0, r); put(b, stereo(shards(r, 1.6, 24, 1.0)), bar * 4, .12)
        if bar % 4 == 3: [put(b, taiko(r, 170 - 9 * k, .5 + .06 * k, .45, .45), bar * 4 + 2 + k / 4, .32, -.7 + .2 * k, r, .003) for k in range(8)]
    return bus(room(b, hall(1.3, 235), .22), -14, 3, 1.4)
@stem('mole_bass', 8, q=8)
def _(r):
    """A B. It is asked eight times a bar."""
    return tread(r, ['B1'] * 8, ((0, .45, 1.), (3, .3, .7), (4, .3, .65), (6, .45, .85), (8, .3, .7), (10, .45, .9), (13, .3, .7), (14, .3, .75)), 5.0, hall(.6), -14)
@stem('mole_strings', q=6)
def _(r):
    """The chord again, tremolo, at the point of the bow, and it cannot get off it either; the voice on top tries once every other bar now, and four high violins run up behind it and stop dead."""
    b = buf(16); L = ('E5', 'E5', 'F#5', 'E5', 'G5', 'F#5', 'E5', 'E5', 'A5', 'G5', 'F#5', 'E5', 'B5', 'A5', 'F#5', 'E5')
    for bar in range(16):
        put(b, strings(r, ['E4', 'F#4', 'A4', 'B4'], BAR + .1, .05, .2, .85, 12 / BAR * 2, 7, 6400), bar * 4, .34)
        for s, v in ((0, 1), (3, .7), (6, .85), (10, .8), (13, .7)): put(b, strings(r, ['B3', 'F#4', L[bar]], .16, .008, .06, v, 0, 7, 6800), bar * 4 + s / 4, .32, 0, r, .003)
        if bar % 2 == 0: put(b, lean(r, L[bar], 2 * BAR - .1, 70, 1.0, 2), bar * 4, .26)
        if bar % 4 == 3: [put(b, strings(r, [nt], .13, .006, .05, .6 + .05 * k, 0, 6, 8200), bar * 4 + 2 + k / 4, .28, .5 - .1 * k, r, .003) for k, nt in enumerate(('B4', 'C5', 'D5', 'E5', 'F#5', 'G5', 'A5'))]
    return bus(room(b, hall(1.9, 236), .36), -15, 2.6, 1.1)
@stem('mole_hi', 8, q=6)
def _(r):
    """Hot: runners, going round. A pass from the left, a pass from the right, and a celesta in sixteenths that has lost its temper."""
    b = buf(8); C = ('B5', 'F#5', 'E5', 'A5', 'F#5', 'E5')
    for bar in range(8):
        put(b, skate(r, 2.2, (1060, 1190)[bar % 2], .9, (-.9, .9) if bar % 2 else (.9, -.9)), bar * 4 + (bar % 2) * .5, .20)
        for s in range(16): put(b, celesta(r, C[(s + bar * 16) % 6], (.75, .4, .5, .42)[s % 4], .5), bar * 4 + s / 4, .20, .5 * math.sin(s * .9), r, .003); put(b, shaker(r, (.8, .3, .55, .35)[s % 4]), bar * 4 + s / 4, .28, -.3, r, .002)
        for s in (4, 12): put(b, stereo(norm(hoar(r, .12, 5200, 1500, 9000), 0)), bar * 4 + s / 4, .14, 0, r, .002)
    return bus(room(b, hall(1.1, 237), .22), -14, 3, 1.3)
@stem('mole_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(6.5))); add(b, stereo(slabcrack(r, 1.6, 110)), 0, .85); add(b, boomdrum(r), 0, .6); add(b, ensemble(r, 60, 1, 4), 0, .6); add(b, held(r, ('E4', 'F#4', 'B4', 'C5', 'E5'), 3.6, 1, .02, 2.8), 0, .42); add(b, strings(r, ['B4', 'C5', 'F#5'], 2.4, .02, 1.7, 1, 12 / BAR * 2, 8, 7000), 0, .42); [add(b, stereo(celesta(r, nt, .9, 3), p), t, .22) for nt, p, t in (('B6', -.5, 0), ('F#6', .4, .07), ('E6', -.2, .15))]; add(b, stereo(shards(r, 2.4, 40, 1.6)), .02, .20); w = conv(b, hall(2.0, 238))[:, :b.shape[1]]; x = b + .45 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── The Trustee ──────────────────────────────────────────────────────────────
@stem('tru1_drums', 8, q=6)
def _(r):
    """Stay. The press, on one. Between two strokes something goes round: three, three, three, three, four, first past the left ear and then past the right."""
    b = buf(8)
    for bar in range(8):
        put(b, pressbeat(r), bar * 4, .72, 0, None)
        for k, s in enumerate((3, 6, 9, 12)): put(b, ensemble(r, 72 + 4 * k, .75 + .06 * k, 3), bar * 4 + s / 4, .38, 0, r, .003); put(b, wood(r, 880, .8), bar * 4 + s / 4, .24, (-.6, -.2, .2, .6)[k] * (-1) ** bar, r, .002)
        put(b, snare9(r, .9), bar * 4 + 2, .36, 0, r, .002); put(b, snare9(r, .7), bar * 4 + 3.5, .24, .2, r, .002); put(b, skate(r, 3.6, 640, .9, (-.9, .9) if bar % 2 else (.9, -.9)), bar * 4 + .3, .20)
        for s in range(16): put(b, norm(hoar(r, .07, 5200, 900, 6500), 0) * (.9, .5, .7, .5)[s % 4], bar * 4 + s / 4, .13, .2, r, .002)
        if bar % 4 == 3: [put(b, taiko(r, 150 - 8 * k, .5 + .06 * k, .45, .45), bar * 4 + 2 + k / 4, .30, -.7 + .2 * k, r, .003) for k in range(8)]
    return bus(room(b, hall(1.5, 240), .24), -13, 3.2, 1.4)
@stem('tru1_low', 8, q=8)
def _(r): return tread(r, ['B1'] * 8, ((0, .5, 1.), (3, .3, .75), (6, .3, .8), (9, .3, .75), (12, .5, .9)), 7.5, hall(.8), -13)
@stem('tru1_top', q=6)
def _(r):
    """The phrase, on harmonium and celesta, as a kindness: up to look, and back to the F sharp. It is said four times, each time to somebody further away; the plates hold the chord over it, and at the end of every eight bars the voice asks."""
    b = buf(16)
    for st in (0, 8):
        for k in range(4): put(b, held(r, HOLD, 2 * BAR + .5, .9, .3, .7), (st + 2 * k) * 4, .24)
        for k, sh in enumerate((0, 0, 1, 0)): phrase(b, r, (st + 2 * k) * 4 + 1, lambda nt, L: harmonium(r, [nt, up(nt, -1)], L + .08, .85, .03, .10, .05, 3000), .34, -.2, 1, sh if st else 0); phrase(b, r, (st + 2 * k) * 4 + 1, lambda nt, L: celesta(r, up(nt, 1), .8, L + .9), .26, .35, 1, 0)
        for bar in range(8):
            for s in (0, 3, 6, 9, 12): put(b, strings(r, ['F#4', 'B4', 'E5' if s % 2 else 'D5'], .15, .008, .06, .85, 0, 7, 6200), (st + bar) * 4 + s / 4, .24, .3 * (-1) ** s, r, .003)
        put(b, lean(r, 'E5', 2 * BAR, 85, 1, 2), (st + 6) * 4, .30)
    return bus(room(b, hall(2.0, 241), .36), -15, 2.7, 1.1)
@stem('tru2_drums', 8, q=6)
def _(r):
    """Custody. It has sat down. Half the speed and twice the weight: the press, a beam let down through ice, the press; and between them the pump."""
    b = buf(8)
    for bar in range(8):
        put(b, pressbeat(r), bar * 4, .78, 0, None); put(b, ensemble(r, 52, 1, 4), bar * 4, .40, 0, r, .002); put(b, norm(mix((snare9(r, 1), 1), (oakbeam(r, 112, .6, .14, .0014), .8)), 0), bar * 4 + 2, .52, 0, r, .002)
        for q in range(4): put(b, lp(twobeat(r, q, 1, 1.2), 3000), bar * 4 + q + .5, .22, (-.4, .4)[q % 2], r, .002)
        for s, v in ((5, .6), (7, .7), (11, .6), (13, .8), (14, .5)): put(b, taiko(r, 96, v, .7, .7), bar * 4 + s / 4, .32, .6 * math.sin(s), r, .003)
        for s in range(0, 16, 2): put(b, wood(r, (1318, 988, 1100, 880)[(s // 2) % 4], .5), bar * 4 + s / 4, .18, .8 * math.sin(s * .8 + bar), r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, 1), bar * 4, .36, 0, r)
        if bar % 4 == 3: put(b, stereo(norm(crackrun(r, 1.2, 300, 2200, 700), 0)), bar * 4 + 2.05, .20)
    return bus(room(b, hall(1.7, 242), .28), -13, 3.3, 1.45)
@stem('tru2_low', 8, q=8)
def _(r): return tread(r, ['B1'] * 8, ((0, 1.4, 1.), (6, .4, .7), (8, .9, .9), (13, .3, .7), (14, .4, .8)), 9.0, hall(.8), -13)
@stem('tru2_top', q=6)
def _(r):
    """Rings of wall, turning: three figures of glass, of three, four and five quavers, going round one another on the four notes of the chord, so that it is always the same and never twice alike. Under it the phrase at half speed, in low brass and men with their mouths shut."""
    b = buf(16)
    for n, notes, v, p in ((3, ('B5', 'E5', 'F#5'), .62, -.6), (4, ('F#5', 'A5', 'B4', 'E5'), .55, .6), (5, ('E6', 'B5', 'A5', 'F#5', 'B5'), .45, 0)):
        for k in range(128): put(b, celesta(r, notes[k % n], v * (1.2 if k % n == 0 else .7), .9), k / 2, .20, p, r, .004)
    for st in (0, 8):
        phrase(b, r, st * 4, lambda nt, L: brass(r, [up(nt, -1), up(nt, -2)], L, .06, .3, .85, 4, rasp=.8), .34, -.1, 2); phrase(b, r, st * 4, lambda nt, L: men(r, [nt, up(nt, -1)], L + .2, .9, 'o', .10, .3, 9, 3000), .28, .1, 2); phrase(b, r, (st + 4) * 4, lambda nt, L: men(r, [nt, 'E4'], L + .2, .9, 'a', .10, .3, 9, 3400), .30, .1, 2)
        for k in range(2): put(b, held(r, (*HOLD, 'B4'), 4 * BAR + .6, .9, .8, 1.2), (st + 4 * k) * 4, .24)
        put(b, lean(r, 'E5', 3.4 * BAR, 88, 1, 3), (st + 4) * 4, .26)
    return bus(room(b, hall(2.1, 243), .38), -15, 2.7, 1.1)
@stem('tru2_ring', 8, q=6)
def _(r):
    """What the walls do before it breathes out (`when: 'snap'` in score.js): bowed glass, high, in sixteenths that tighten, and a gasp of strings that is let in and never let out."""
    b = buf(8)
    for bar in range(8):
        for s in range(16): put(b, glass(r, ('A5', 'B5', 'E6', 'B5')[s % 4], .5, .7 + .3 * (s % 4 == 0)), bar * 4 + s / 4, .24, .8 * math.sin(s * .7), r, .003)
        put(b, strings(r, ['F#5', 'A5', 'B5', 'E6'], BAR + .1, .3, .3, 1, 12 / BAR * 2, 9, 9000), bar * 4, .36); put(b, held(r, ('A5', 'B5', 'E6'), BAR + .3, 1, .4, .4), bar * 4, .22)
    return bus(room(b, hall(1.9, 244), .40), -15, 2.7, 1.1)
@stem('tru3_drums', 8, q=6)
def _(r):
    """Discharge. The press still comes down on one, as if nothing had happened; everything else has."""
    b = buf(8)
    for bar in range(8):
        put(b, pressbeat(r), bar * 4, .74, 0, None)
        for q in range(4): put(b, thump(.35, 132, 46, .022, .07, 1, 2), bar * 4 + q, .36, 0, r, .001); put(b, shaker(r, .9), bar * 4 + q + .5, .36, .3, r, .002)
        for s, v in ((3, .8), (6, .9), (8, .8), (11, .85), (14, .95)): put(b, ensemble(r, 68, v, 4), bar * 4 + s / 4, .42, 0, r, .003)
        for q in (1, 3): put(b, snare9(r, 1), bar * 4 + q, .48, .15 * (q - 2), r, .002); put(b, hammer(r, .8, 392, .4, 1.0), bar * 4 + q, .20, -.2, r, .002)
        for s in range(16): put(b, taiko(r, 170 if s % 4 else 118, (.9, .45, .65, .5)[s % 4], .4, .45), bar * 4 + s / 4, .26, .7 * math.sin(s * 1.9), r, .002); put(b, wood(r, (988, 1318)[s % 2], (.7, .4)[s % 2]), bar * 4 + s / 4, .18, -.7 * math.sin(s * 1.3), r, .002)
        if bar % 2 == 0: put(b, boomdrum(r, 1), bar * 4, .30, 0, r); put(b, stereo(shards(r, 1.4, 30, .8)), bar * 4 + 2, .14, 0)
        if bar % 4 == 3: [put(b, ensemble(r, 74 + 4 * k, .5 + .06 * k, 2), bar * 4 + 2 + k / 4, .32, 0, r, .003) for k in range(8)]
    return bus(room(b, hall(1.3, 245), .2), -12, 3.8, 1.6)
@stem('tru3_bass', 8, q=8)
def _(r): return tread(r, ['B1'] * 8, tuple((s, .24, 1. if s in (0, 3, 6, 8, 11, 14) else .66) for s in range(16)), 11, hall(.6), -12)
@stem('tru3_top', q=6)
def _(r):
    """The chord comes apart. Every note of it is struck in sixteenths by somebody else; the phrase runs after itself in canon, a bar behind, a fourth higher; brass and choir hold what there is to hold; and the voice asks in every single bar, and in the last but one it is so near the D sharp
    that anybody would call it that. Then it is put back."""
    b = buf(16); H = (HOLD, HOLD, ('C4', 'E4', 'G4', 'A4'), ('B3', 'E4', 'F#4', 'A4'), ('B3', 'D4', 'G4', 'A4'), ('C4', 'E4', 'F#4', 'A4'), HOLD, HOLD)
    for st in (0, 8):
        for bar in range(8):
            c = H[bar]; o = (st + bar) * 4; put(b, brass(r, [up(c[0], -1), c[0], c[2]], BAR * .96, .04, .2, .92, 4, rasp=1.2), o, .32, 0, r, .003); put(b, choir(r, [c[1], c[3], up(c[0], 1)], BAR * .98, 'a', .05, .2, 1, 10), o, .28)
            for s in range(16): put(b, celesta(r, up(c[(s * 3 + bar) % 4], 1 + (s % 4 == 0)), (.9, .5, .65, .5)[s % 4], .5), o + s / 4, .20, .6 * math.sin(s), r, .003); s % 2 == 0 and put(b, strings(r, [up(c[(s // 2) % 4], 1)], .14, .006, .05, .85, 0, 7, 8000), o + s / 4, .24, -.4 * math.sin(s), r, .003)
            if bar != 7: put(b, lean(r, 'E6' if st else 'E5', BAR * .98, 60 + 5 * bar, 1), o, .24)
        for k in range(3): phrase(b, r, (st + 2 * k) * 4, lambda nt, L: strings(r, [up(nt, 1), nt], L + .08, .02, .10, 1, 0, 9, 8000), .36, -.3); phrase(b, r, (st + 2 * k + 1) * 4, lambda nt, L: strings(r, [up(near(hz(nt) * 1.3348), 1)], L + .08, .02, .10, .9, 0, 8, 8600), .28, .4)
        put(b, lean(r, 'E5', 2 * BAR, 97, 1, 1), (st + 6) * 4, .40)
    return bus(room(b, hall(2.0, 246), .33), -14, 2.9, 1.2)

# ── Noon ─────────────────────────────────────────────────────────────────────
@stem('thaw', 24, q=7)
def _(r):
    """The wheel is home. The chord, once more, alone; a drip; the E goes down to the D sharp, and nobody puts it back. In the fifth bar the bass moves for the first time since breakfast, from the B to the E. Then the tune of the first car, all sixteen bars, in the major, on a celesta and a zither, in quavers
    from end to end; it is the guitar that remembers which of them are the tune. Water goes by underneath. Strings from the ninth bar, brass and bells in the last four, and four bars to walk to the table."""
    b = buf(24); d = 5 * BAR
    for j, nt in enumerate(HOLD):
        t = T(d); g = 0 * t if nt != 'E4' else -100 * np.clip((t - 1.55 * BAR) / (1.1 * BEAT), 0, 1) ** 1.4; g = g if nt != 'A4' else -100 * np.clip((t - 3.75 * BAR) / (.8 * BEAT), 0, 1) ** 1.2; g = g if nt != 'E4' else g + 100 * np.clip((t - 3.85 * BAR) / (.7 * BEAT), 0, 1) ** 1.2; put(b, bowl(r, nt, d, .9, smooth(g, .05), .25, 3.0), 0, .26, (-.6, .0, .25, .6)[j])
    e5 = T(4.4 * BAR); put(b, bowl(r, 'E5', 4.4 * BAR, .9, smooth(-100 * np.clip((e5 - 1.55 * BAR) / (1.1 * BEAT), 0, 1) ** 1.4 + 100 * np.clip((e5 - 3.85 * BAR) / (.7 * BEAT), 0, 1), .05), .25, 1.6), 0, .26); put(b, slabcrack(r, 1.4, 96), 0, .30); put(b, stereo(norm(conv(tick(r, 1100), pew9(r)), 0)), .1, .18)
    for bt, f in ((3, 1100), (5, 930), (6.5, 1240), (8, 1100), (9, 830), (10, 1390), (10.75, 930), (11.5, 1240), (12, 1100), (12.75, 980), (13.25, 1390), (13.75, 830), (14.25, 1240), (14.5, 1100), (14.75, 930), (15, 1480), (15.25, 1240), (15.5, 1100), (15.75, 1390)): put(b, drop_(r, f, .8), bt, .11 + .006 * bt, .7 * math.sin(bt * 2.3), r, .01)
    n = N(24 * BAR); ew = curve(24 * BAR, (0, 0), (8, .15), (14, 1), (45, .8), (56, .3), (24 * BAR, 0)); [add(b[c], (unit(bubbles(rng('thaw', c), 24 * BAR, 500, 420, 2400, False)) * .030 + unit(rush(rng('thaw r', c), 24 * BAR, 420, False, .4, .1, .16)) * .020) * ew, 0, 1, True) for c in range(2)]
    S = 16; CH_ = ((0, 4, ('E2', 'B2', 'E3', 'G#3', 'B3')), (4, 2, ('G#2', 'B2', 'E3', 'G#3', 'B3')), (6, 2, ('F#2', 'C#3', 'F#3', 'A3', 'C#4')), (8, 4, ('E2', 'B2', 'E3', 'G#3', 'B3')), (12, 2, ('C#2', 'G#2', 'E3', 'G#3', 'C#4')), (14, 2, ('B1', 'F#2', 'B2', 'D#3', 'F#3')))
    tune = {}
    for g in GTR: tune[round(g[0] * 2)] = (major(g[1]), g[2], g[3])
    last = 'E3'
    for q in range(128):  # a hundred and twenty-eight quavers: the tune where it speaks, and where it holds a note, the chord running on round it
        bar = q // 8; c = next(c for a, L, c in CH_ if a <= bar < a + L); v = (.62 if q % 8 == 0 else .5 if q % 2 == 0 else .42) + .001 * q
        if q in tune: last = tune[q][0]; nt = last; put(b, baritone(r, nt, min(tune[q][2], 2.6) * BEAT + .4, tune[q][1] * .72), S + q / 2, .34, -.12, r, .008); v += .16
        else: nt = sorted((x for x in c[2:]), key=lambda x: abs(hz(x) - hz(last) * (1.35 if q % 4 == 1 else .8)))[0]
        while hz(nt) < 300: nt = up(nt, 1)
        put(b, celesta(r, up(nt, 1), v, 1.8), S + q / 2, .30, .45 * math.sin(q * .5), r, .005); q % 2 == 0 and put(b, zither(r, nt, 2.0, v * .8), S + q / 2, .15, -.4, r, .007)
    for bar, L, c in CH_:
        v = .5 + .02 * bar; put(b, pizz(r, c[0] if hz(c[0]) > 60 else up(c[0], 0), .8, 2.0), S + bar * 4, .40, 0, r); put(b, low(r, [c[0], c[1]], L * BAR + .8, .6, .5, 1.0, 900), S + bar * 4, .22); [put(b, pizz(r, c[1], .55, 1.2), S + (bar + k) * 4 + 2, .30, 0, r) for k in range(L)]
        put(b, strings(r, [*c[2:], up(c[3], 1)], L * BAR + 1.0, .7, 1.0, v, 0, 9, 3000 + 260 * bar), S + bar * 4, .14 + .012 * bar)
        if bar >= 8: put(b, strings(r, [up(c[4], 1), up(c[3], 2)], L * BAR + 1.0, 1.0, 1.0, .7, 0, 9, 9000), S + bar * 4, .20); put(b, harmonium(r, [c[2], c[3], c[4]], L * BAR, .7, .3, .5, .05, 2600), S + bar * 4, .16)
        if bar >= 12: put(b, brass(r, [c[1], c[2], c[4]], L * BAR, .25, .5, .72, 4, rasp=.6), S + bar * 4, .24); put(b, choir(r, [c[4], up(c[3], 1)], L * BAR + .4, 'a', .4, .7, .8, 9), S + bar * 4, .20)
    for bar in range(4, 16): put(b, ensemble(r, 58, .28 + .035 * (bar - 4), 3), S + bar * 4, .28, 0, r); bar > 7 and [put(b, shaker(r, .5 + .02 * bar), S + bar * 4 + h / 2, .16, .3 * (-1) ** h, r, .003) for h in range(8)]
    E_ = 80; put(b, strings(r, ['E3', 'B3', 'E4', 'G#4', 'B4'], 4 * BAR, .4, 5.5, .7, 0, 9, 5200), E_, .34); put(b, low(r, ['E2', 'B2'], 4 * BAR, .7, .4, 5.0, 900), E_, .28); put(b, pizz(r, 'E2', .8, 2.4), E_, .40, 0, r)
    for k, nt in enumerate(('E5', 'G#5', 'B5', 'E6', 'B5', 'G#5', 'F#5', 'E5', 'B4', 'E5', None, 'G#5', None, None, 'E5')): nt and put(b, celesta(r, nt, .62 - .022 * k, 2.6), E_ + k / 2, .27, .4 * math.sin(k), r, .008 + .002 * k)
    for bt, nt, v in ((E_ + 1, 'E3', .55), (E_ + 2, 'G#3', .5), (E_ + 3, 'B3', .55), (E_ + 4.5, 'E3', .4)): put(b, baritone(r, nt, 3.0, v), bt, .34, -.12, r, .012)
    return bus(room(b, hall(2.2, 247), .46), -17, 2.2)

TONE.update({  # the thinnest floor in the score and the brightest top: 1 kHz is the middle of it, and only the press is let down below 125
    'frost': (-30, -16, -3, 0, 0, -5, -13, -23, -35), 'mole_hold': (-44, -30, -10, -2, 0, -4, -13, -24, -37), 'mole_glass': (-46, -34, -18, -6, 0, -1, -9, -19, -32), 'mole_wood': (-40, -26, -12, -4, 0, -2, -8, -17, -29), 'mole_pulse': (-9, -5, -5, -2, 0, -2, -7, -14, -24),
    'mole_drums': (-5, -1, 0, -2, -3, -4, -6, -10, -17), 'mole_bass': (-3, 0, -1, -4, -8, -12, -19, -31, -46), 'mole_strings': (-34, -16, -4, -1, 0, -2, -6, -13, -24), 'mole_hi': (-32, -20, -11, -5, -1, 0, -1, -5, -11),
    'tru1_drums': (-3, 0, -1, -3, -4, -5, -7, -11, -18), 'tru1_low': (-2, 0, -1, -4, -8, -12, -18, -29, -44), 'tru1_top': (-36, -16, -4, 0, 0, -2, -7, -15, -26), 'tru2_drums': (-1, 0, -1, -3, -5, -7, -9, -13, -20), 'tru2_low': (-1, 0, -1, -4, -8, -12, -18, -28, -42), 'tru2_top': (-20, -8, -1, 0, 0, -2, -8, -16, -28),
    'tru2_ring': (-50, -40, -28, -12, -2, 0, -3, -9, -19), 'tru3_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -15), 'tru3_bass': (-1, 0, -1, -4, -7, -10, -16, -27, -41), 'tru3_top': (-22, -8, -1, 0, 0, -2, -6, -12, -22), 'thaw': (-14, -6, -1, 0, -1, -4, -9, -17, -28),
})
PUSH.update(mole_pulse=8.0, mole_drums=7.5, mole_hi=3.5, mole_wood=4.5, tru1_drums=7.5, tru2_drums=7.0, tru3_drums=6.0)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD9 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
