"""The score of part eleven: the letter, the minster, the Crown, and what is left when it has disclaimed. Same grid as music.py (96 BPM, whole bars).  python music_minster.py [stem ...] [--jobs 2]

Everybody in it plays one hymn tune (`TUNE`), in F minor, in a slow four, two beats of the game to one of theirs. There are two bands. The organ has water in its pipes (`pipes`): it speaks late, it gurgles on the long notes and it sags, always a little, always down.
The brass band has come one man short: there are parts for three trumpets, and wherever the third one had it to himself there is a hole in the tune exactly as long as what he had to play (`HOLE`), and everybody waits for him.
In the crossing the tune is a coronation march. It loses an instrument a phase: first the trumpets go, then all of the brass, and at the end there is an organ, a drum and nobody.
`disclaim` is the last F of the organ, sinking by a semitone as the water goes out of it; and a semitone under F is E, which is where the game began. Then the tune of the first car, all sixteen bars in the major, handed on from one part of the story to the next: guitar, glass, station gong, zither, telephone bell and typewriter, the men, the waltz fiddle, the
tolling beam, the bowed plate, the piano, and the organ, dry; and once more, the second half of it, with all of them, and three trumpets."""
import sys
from multiprocessing import Pool
import music, music_station, music_pit, music_yard, music_office, music_works
from music_station import *
from music_office import piano, division, typed
from music_pit import men, stroke
from music_yard import gongbar
from music_town import harmonium, zither, pizz
from music_char import glass, anvil
from music_cut import toll, low, major, tread
from music_works import bowl, celesta, held
from sfx_minster import drop11, leaddrop, slush, bronze, column, naveir, splash, fizz, bubbles
from sfx_crown import trump, tattoo, gilt_, links, hollow_

OLD11 = set(STEMS)
"""(hymn beat, note, hymn beats)"""
TUNE = ((0, 'F4', 1), (1, 'F4', 1), (2, 'Ab4', 1), (3, 'G4', 1), (4, 'F4', 1), (5, 'Eb4', 1), (6, 'F4', 2), (8, 'Ab4', 1), (9, 'Ab4', 1), (10, 'C5', 1), (11, 'Bb4', 1), (12, 'Ab4', 1), (13, 'F4', 1), (14, 'G4', 2),
        (16, 'C5', 1), (17, 'C5', 1), (18, 'Db5', 1), (19, 'C5', 1), (20, 'Bb4', 1), (21, 'Ab4', 1), (22, 'Bb4', 2), (24, 'Ab4', 1), (25, 'C5', 1), (26, 'Bb4', 1), (27, 'G4', 1), (28, 'F4', 4))
"""What the third trumpet had."""
HOLE = {10, 11, 18, 19}
"""Two hymn beats each: bass, and the two in the middle."""
HARM = (('F2', 'C3', 'Ab3'), ('C2', 'G3', 'E3'), ('Ab1', 'Eb3', 'C4'), ('F2', 'C3', 'Ab3'), ('Ab2', 'Eb3', 'C4'), ('Eb2', 'Bb2', 'G3'), ('F2', 'C3', 'Ab3'), ('C2', 'G3', 'E3'), ('Ab2', 'Eb3', 'Ab3'), ('Db2', 'F3', 'Ab3'), ('Bb1', 'F3', 'Db4'), ('Eb2', 'Bb2', 'G3'), ('F2', 'C3', 'Ab3'), ('C2', 'G3', 'E3'), ('F2', 'C3', 'Ab3'), ('F2', 'C3', 'Ab3'))

# ── Instruments ──────────────────────────────────────────────────────────────
def pipes(r, notes, dur, vel=.8, wet=.6, att=.09, rel=.35, stops=((1, 1), (2, .55), (3, .22), (4, .20), (6, .07)), sag=0.0):
    """A small church organ. Every pipe has its own opinion of when to speak. wet: how much water there is in it. sag: semitones it has lost by the end."""
    n = N(dur); out = np.zeros((2, n)); t = T(dur)
    for k, nt in enumerate(notes):
        a = min(att * r.uniform(.8, 1.4) + .05 * wet, dur * .4); e = smooth(curve(dur, (0, 0), (a, 1), (max(dur - rel, a + .01), .95), (dur, 0)), .01); gurg = np.clip(wander(dur, 7, r) * 1.3 - .25, 0, 1) * wet; f = hz(nt) * 2 ** (sag * np.clip(t / dur * 1.15, 0, 1) ** 1.5 / 12) * (1 - .035 * np.exp(-t / .05)) * (1 - .006 * wet * np.clip(t / 1.2, 0, 1) - .012 * gurg * np.abs(np.sin(phase(np.full(n, 11.0)))) + .0012 * wander(dur, 4, r))
        x = sum(np.sin(phase(f * m) + r.uniform(0, 6)) * g for m, g in stops) * (1 - .55 * gurg * np.abs(np.sin(phase(np.full(n, 8.5 + k))))); ch = svf(white(dur, r), np.minimum(hz(nt) * 3.2, 6000), 5, 'bp'); x = x + ch * (.22 * np.exp(-t / .05) + .020) + (unit(bubbles(r, dur, 26, 260, 900) + 1e-9) * .10 * wet * gurg); p = r.uniform(-.7, .7); out += stereo(x * e / (1 + hz(nt) / 900) ** .4, p)
    return norm(out, -3) * vel
def band_(r, notes, dur, vel=.8, att=.05, rel=.10): return brass(r, notes, dur, att, rel, vel, 3, rasp=.95)
def tpt(r, nt, dur, vel=.8): return trump(r, hz(nt), dur, vel, .025) * .9
def wetdrum(r, f=66, v=.8): return norm(mix((taiko(r, f, v, 1.0, .9), 1), (lp(splash(r, .5, .7), 2600), .30, .01), (lp(leaddrop(r), 1500), .3)), 0) * v
def sidedrum(r, v=.7): return norm(mix((burst(r, .16, [(330, .06, 0), (1100, .06, 1), (3600, .055, 2), (9000, .035, 0)], .0002), 1), (thump(.14, 215, 160, .02, .03), .7)), 0) * v
def sing_(b, r, start, voice, g, pan=0.0, k=2.0, shift=0, skip=(), only=None, notes=TUNE):
    """The tune. k: beats of ours to one of theirs."""
    for t, nt, L in notes:
        if t in skip or (only is not None and t not in only): continue
        put(b, voice(up(nt, shift), L * k * BEAT * (.86 if L > 1 else 1)), start + t * k, g, pan, r, .006)
def ground(b, r, start, voice, g, pan=0.0, k=2.0, bars=range(16)):
    for j in bars: put(b, voice(HARM[j], 2 * k * BEAT), start + j * 2 * k, g, pan, r, .006)
def pitched(r, f, v=.7):
    """A drop with a note: it falls into something that is the right size."""
    return norm(mix((drop11(r, f * .82, 1), .45), (norm(modal(.9, f * np.array([1, 1.002, 2.0, 3.9]), [1, .7, .22, .06], [.42, .36, .16, .06], .3), 0) * np.minimum(1, T(.9) / .006), 1, .01)), 0) * v
DROPS = [349.2 * 2 ** (k / 12) for k in (0, 3, 7, 10, 12, 15, 19)]

# ── The letter ───────────────────────────────────────────────────────────────
@stem('dissolved', 32, q=7)
def _(r):
    """Rain, and the piano from last night, which has got no further than where it stopped. It has the first car's tune, one finger, in E; and it begins to lose notes off the end of it: they are not wrong, they are only not there. In the ninth bar, a long way up the hill, two trumpets, and room for one more. Then an organ, under water, has a hymn, once through, very slowly, and each time it comes to a long note it goes down a little; what is left of the piano tries to go with it."""
    b = buf(32); gone = {3, 7, 9, 10}
    for k, g in enumerate(GTR[:14]):
        if k in gone: continue
        nt = major(g[1]); lo = hz(nt) < 130; put(b, piano(r, nt if lo else up(nt, 1), min(g[3] * BEAT + 1.8, 6), (.36 if lo else .50) * g[2] + .08), g[0] * 1.5, .40, .1, r, .016)
    for t, nts, L in ((32, ('C5', 'F4'), .3), (32.75, ('C5', 'F4'), .2), (33.25, ('F5', 'C5'), 1.6), (38, ('C5', 'F4'), .3), (38.75, ('C5', 'F4'), .2), (39.25, ('F5', 'C5'), 2.2)): [put(b, lp(tpt(r, nt, L * BEAT + .1, .7), 2400), t, .040, -.35 + .2 * j) for j, nt in enumerate(nts)]
    S = 48
    for j in range(16): put(b, pipes(r, [HARM[j][0], HARM[j][1], HARM[j][2]], 4 * BEAT + .5, .7, .9, .20, .7, sag=-.22), S + 4 * j, .13)
    sing_(b, r, S, lambda nt, d: pipes(r, [nt, up(nt, 1)], d + .25, .8, 1.0, .14, .5, ((1, 1), (2, .4), (3, .15)), sag=-.12 if d < 1.8 else -.35), .16, .1)
    for t, nt in ((56, 'F3'), (68, 'Ab3'), (76, 'E4'), (90, 'Db4'), (104, 'C4'), (114, 'F3'), (121, 'E4')): put(b, piano(r, nt, 5, .34), t, .32, -.2, r, .02)
    for k in range(70): put(b, pitched(r, DROPS[int(r.integers(7))] * r.uniform(.99, 1.01), r.uniform(.2, .8)), float(r.uniform(8, 126)), .040, r.uniform(-.9, .9))
    return bus(room(b, hall(2.6, 280), .58), -18, 2)

# ── The minster ──────────────────────────────────────────────────────────────
@stem('min_organ', q=7)
def _(r):
    """Nobody shoots. The hymn, once through in sixteen bars, by an organ with nobody at it. The middle voices have gone down into the crypt; the tune comes out of two pipes that do not agree about when; between the lines one hears it breathe in."""
    b = buf(16); sing_(b, r, 0, lambda nt, d: pipes(r, [nt], d + .28, .85, .9, .15, .5, ((1, 1), (2, .45), (3, .12), (4, .10)), sag=-.10 if d < 1.8 else -.28), .34, -.15); ground(b, r, 0, lambda h, d: pipes(r, [h[0], up(h[0], 1), h[1]], d + .5, .75, .7, .25, .8, ((1, 1), (2, .25), (3, .08))), .24, .1)
    return bus(room(b, hall(3.0, 281), .40), -18, 2)
@stem('min_drops', 8, q=7)
def _(r):
    """The building keeps its own time: drops, in five places, each with a note of the chord and none with the same number of beats, so the pattern is never the same and is always in F. Lead, now and then."""
    b = buf(8)
    for f, step, off, p, v in ((DROPS[0], 1.6, 0, -.7, .8), (DROPS[2], 3.2, .5, .6, .7), (DROPS[4], 2.0, 1.25, .2, .55), (DROPS[1] * 2, 6.4, 2.2, -.3, .5), (DROPS[3], 4.0, 3.1, .85, .6)):
        t = off
        while t < 32 - .01: put(b, pitched(r, f, v), t, .30, p, r, .012); t += step
    for t in (3.5, 11.25, 18.0, 26.75): put(b, leaddrop(r), t, .24, r.uniform(-.8, .8))
    return bus(room(b, hall(2.8, 282), .70), -18, 2)
@stem('min_low', q=7)
def _(r):
    """The floor of it: cellos, one pedal pipe, and men somewhere below the slabs with their mouths shut, on the last two lines."""
    b = buf(16)
    for j in range(8): c = HARM[2 * j]; put(b, low(r, [c[0], c[1]], 2 * BAR + 1.0, .7, 1.0, 1.4, 800), 8 * j, .30); put(b, pipes(r, [c[0]], 2 * BAR + .3, .8, .4, .3, .8, ((1, 1), (2, .2))), 8 * j, .20)
    for j in range(8, 14): put(b, men(r, [HARM[j][1], HARM[j][2]], BAR + .5, .7, 'u', .4, .7, 9, 1500), 4 * j, .20)
    return bus(room(b, hall(2.6, 283), .48), -18, 2)
@stem('min_pulse', 8, q=7)
def _(r):
    """Something white has moved. A side drum with its snares off, plucked bass, drips that have fallen into step."""
    b = buf(8); R = ('F1', 'F1', 'Ab1', 'F1', 'F1', 'Db2', 'Eb2', 'C2')
    for bar in range(8):
        for s, v in ((0, 1), (6, .6), (8, .8), (11, .45), (14, .6)): put(b, wetdrum(r, 74, v), bar * 4 + s / 4, .30, .25 * (-1) ** s, r, .003)
        for s, v in ((0, 1), (6, .6), (10, .8), (14, .5)): put(b, pizz(r, R[bar], v, 1.0), bar * 4 + s / 4, .36, 0, r, .003)
        for s in range(8): put(b, pitched(r, DROPS[(s * 3 + bar) % 7], (.8, .45)[s % 2]), bar * 4 + s / 2, .16, .7 * math.sin(s * 1.7), r, .004)
        for s in range(16): put(b, brush(r, .06, (.7, .3, .5, .35)[s % 4]), bar * 4 + s / 4, .20, -.3, r, .003)
    return bus(room(b, hall(1.5, 284), .30), -17, 2.4, 1.2)

# ── Fights ───────────────────────────────────────────────────────────────────
@stem('min_drums', 8, q=6)
def _(r):
    """The big drum has a puddle on it. Side drum on two and four, a bell's rim for a ride, and at the end of every fourth bar the floor goes: six drums, downwards."""
    b = buf(8)
    for bar in range(8):
        for t, v in ((0, 1), (.75, .55), (1.5, .8), (2.5, .85), (3.5, .6)): put(b, ensemble(r, 58, v, 3), bar * 4 + t, .44, 0, r, .003); put(b, wetdrum(r, 62, v), bar * 4 + t, .22, 0, r, .003)
        for q in (1, 3): put(b, sidedrum(r, 1), bar * 4 + q, .48, .08 * (q - 2), r, .002); put(b, lp(splash(r, .5, .8), 5200), bar * 4 + q, .15, -.2, r, .003)
        for s in range(16): put(b, sidedrum(r, (.40, .16, .30, .22)[s % 4]), bar * 4 + s / 4, .28, .12, r, .003); s % 2 == 0 and put(b, brush(r, .08, .8), bar * 4 + s / 4, .28, -.4, r, .003)
        for q in range(4): put(b, norm(modal(.5, 932 * np.array([1, 1.003, 2.4, 3.1]), [1, .7, .4, .3], [.16, .14, .08, .05], .3), 0), bar * 4 + q + .5, .10, .5, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .85), bar * 4, .28, 0, r)
        if bar % 4 == 3: [put(b, taiko(r, 172 / 1.17 ** k, .6 + .06 * k, .6, .6), bar * 4 + 2.5 + k / 4, .36, .8 - .32 * k, r, .002) for k in range(6)]
    return bus(room(b, hall(1.4, 285), .24), -14, 3, 1.4)
@stem('min_bass', 8, q=8)
def _(r):
    """The pedals, in a hurry."""
    return tread(r, ['F1', 'F1', 'Ab1', 'Eb1', 'F1', 'Db2', 'Bb1', 'C2'], ((0, .5, 1.), (3, .3, .7), (4, .3, .75), (6, .45, .85), (8, .4, .8), (11, .3, .75), (12, .45, .9), (14, .3, .75)), 6.0, hall(.6), -14)
@stem('min_brass', q=6)
def _(r):
    """The band. Horns and trombones have the hymn at twice the pace, so it goes round twice; two trumpets answer at the ends of the lines; where the third trumpet had it, there is only the drum, and the organ, shocked."""
    b = buf(16)
    for st in (0, 32):
        sing_(b, r, st, lambda nt, d: band_(r, [nt, up(nt, -1)], d * .92, .9), .40, -.1, 1.0, 0, HOLE); sing_(b, r, st, lambda nt, d: strings(r, [up(nt, 1), nt], d + .06, .03, .08, .8, 0, 8, 6400), .22, .3, 1.0, 0, HOLE)
        for j in range(16):
            h = HARM[j]
            for s, v in ((0, 1), (.75, .7), (1.5, .8)): put(b, strings(r, [h[1], h[2], up(h[1], 1)], .17, .008, .06, v, 0, 7, 6000), st + 2 * j + s, .26, .15, r, .003)
            j % 2 == 0 and put(b, brass(r, [h[0], up(h[0], 1)], 4 * BEAT * .92, .05, .2, .8, 3, rasp=1.0), st + 2 * j, .24)
        for t in (10, 18): put(b, pipes(r, ['F4', 'Ab4', 'C5'], 2 * BEAT, .9, .8, .05, .2), st + t, .20)
        for t0 in (6, 14, 22, 30): [put(b, tpt(r, nt, L * BEAT, .9), st + t0 + t, .17, (-.45, .05)[j]) for t, L, c in ((.5, .22, ('C5', 'F4')), (.75, .22, ('C5', 'F4')), (1, .8, ('F5', 'C5'))) for j, nt in enumerate(c)]
    return bus(room(b, hall(2.0, 286), .36), -15, 2.6, 1.1)
@stem('min_hi', 8, q=6)
def _(r):
    """Hot: rain in sixteenths, on glass and bells; the organ's highest pipes, which have the least water in them, in triplets against it."""
    b = buf(8); C_ = ('F5', 'Ab5', 'C6', 'Eb6', 'C6')
    for bar in range(8):
        for s in range(16): put(b, celesta(r, C_[(s + bar * 16) % 5], (.8, .45, .55, .45)[s % 4], .5), bar * 4 + s / 4, .20, .6 * math.sin(s * .9), r, .003); put(b, brush(r, .06, (1, .4, .65, .45)[s % 4]), bar * 4 + s / 4, .32, -.3, r, .002); s % 4 == 2 and put(b, pitched(r, DROPS[(s + bar) % 7] * 2, .9), bar * 4 + s / 4, .16, .5 * (-1) ** (s // 4), r, .002)
        for t in range(12): put(b, pipes(r, [('F5', 'C5', 'Ab5')[t % 3]], .16, (.9, .5, .65)[t % 3], .1, .02, .05, ((1, 1), (2, .4))), bar * 4 + t / 3, .15, .5, r, .003)
        if bar % 2: put(b, stereo(tattoo(r, 2 * BEAT, 19)), bar * 4 + 2, .13)
    return bus(room(b, hall(1.4, 287), .24), -14, 3, 1.3)
@stem('min_stinger', 2, cue=True)
def _(r):
    b = np.zeros((2, N(7))); add(b, boomdrum(r), 0, .8); add(b, ensemble(r, 50, 1, 4), 0, .7); add(b, stereo(bronze(r, 174.6, 1, 5, 3.6)), 0, .34); add(b, brass(r, ['F1', 'C2', 'F2', 'Gb2'], 2.1, .03, 1.3, 1, 3, rasp=1.2), 0, .42); add(b, pipes(r, ['F3', 'C4', 'Gb4', 'Ab4', 'Db5'], 3.2, 1, .8, .03, 1.8, sag=-.6), 0, .42); add(b, stereo(splash(r, 1.4, 2.0)), .02, .28); [add(b, stereo(tpt(r, nt, .9, 1), p), 0, .20) for nt, p in (('C5', -.5), ('Gb5', .1))]
    w = conv(b, hall(2.2, 288))[:, :b.shape[1]]; x = b + .45 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.6), 4), -1)

# ── The Crown ────────────────────────────────────────────────────────────────
def march(b, r, bars, ens=60, v=1.0, side=.5):
    """One, and two, and one-two-three-four. A coronation march is a slow walk that has been told to look as if it were not in a hurry."""
    for bar in range(bars):
        for t, a in ((0, 1), (2, .85)): put(b, ensemble(r, ens, a * v, 4), bar * 4 + t, .50, 0, r, .002); put(b, wetdrum(r, 56, a), bar * 4 + t, .22, 0, r, .002)
        for s, a in ((0, .9), (4, .6), (6, .5), (7, .5), (8, .9), (12, .7), (13, .45), (14, .6), (15, .5)): put(b, sidedrum(r, a), bar * 4 + s / 4, side, .12, r, .003)
        for q in (1, 3): put(b, norm(mix((links(r, .5, 6), .5), (norm(modal(.6, 700 * np.array([1, 1.4, 2.3, 3.6]), [1, .8, .6, .4], [.18, .14, .1, .06], .5), 0), .6)), 0), bar * 4 + q, .16, -.4, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .30, 0, r); put(b, hp(burst(r, 2.4, [(400, .7, -6), (1500, 1.1, -2), (5000, 1.4, 0), (11000, 1.0, -2)], .002, 2), 700), bar * 4, .16)
@stem('cr1_drums', 8, q=6)
def _(r):
    """In state. Big drum, side drum, plate; and across the last half of every fourth bar the roll that goes before something is read out."""
    b = buf(8); march(b, r, 8); [put(b, stereo(tattoo(r, 2 * BEAT, 20), .1), bar * 4 + 2, .34) for bar in (3, 7)]
    for bar in range(8):
        for s in range(8): put(b, brush(r, .10, (.9, .5)[s % 2]), bar * 4 + s / 2, .26, .4, r, .003)
    return bus(room(b, hall(1.8, 290), .28), -13, 3.2, 1.4)
@stem('cr1_low', 8, q=8)
def _(r): return tread(r, ['F1', 'C2', 'Ab1', 'F1', 'Ab1', 'Db2', 'Bb1', 'C2'], ((0, .9, 1.), (4, .4, .7), (8, .9, .9), (12, .4, .75), (14, .3, .7)), 7.5, hall(.8), -13)
@stem('cr1_top', q=6)
def _(r):
    """The hymn with its best clothes on: trombones, horns and organ, full, in dotted time; bells on the first of every other bar. It has eight bars and they are played twice."""
    b = buf(16)
    for st in (0, 32):
        sing_(b, r, st, lambda nt, d: band_(r, [nt, up(nt, -1)], d * .95, .95, .04), .40, -.15, 1.0, 0, HOLE); sing_(b, r, st, lambda nt, d: pipes(r, [up(nt, 1), nt], d + .06, .9, .35, .04, .10), .22, .2, 1.0, 0, HOLE)
        for j in range(16):
            h = HARM[j]; put(b, brass(r, [h[0], h[1], h[2]], .62 * 2 * BEAT, .03, .12, .9, 3, rasp=1.0), st + 2 * j, .24, 0, r, .003); put(b, brass(r, [h[1], h[2]], .32 * BEAT, .02, .06, .8, 3, rasp=1.0), st + 2 * j + 1.5, .22, 0, r, .003)
            for s in range(4): put(b, strings(r, [up(h[2], 1), up(h[1], 1)], .16, .006, .05, (.9, .5, .7, .6)[s], 0, 7, 7000), st + 2 * j + s / 2, .20, .3, r, .003)
            if j % 4 == 0: put(b, stereo(bronze(r, hz('F3') if j % 8 == 0 else hz('C3'), .8, 4.0, 3.0)), st + 2 * j, .20, -.3)
    return bus(room(b, hall(2.4, 291), .40), -15, 2.7, 1.1)
@stem('cr1_trumpets', q=6)
def _(r):
    """The state trumpets, two of them. This is the layer that goes first. They have the descant, and in the tenth and in the eighteenth beat of the hymn they stand with their instruments at the ready, and look to the side."""
    b = buf(16); A_ = ((0, 'C5', 'F4', .5), (.75, 'C5', 'F4', .25), (1, 'F5', 'C5', 1), (2, 'Eb5', 'Ab4', .75), (2.75, 'Eb5', 'Ab4', .25), (3, 'C5', 'G4', 1), (4, 'F5', 'Ab4', .5), (4.5, 'F5', 'Ab4', .25), (4.75, 'G5', 'Bb4', .25), (5, 'Ab5', 'C5', 1), (6, 'F5', 'Ab4', 1.6), (8, 'Eb5', 'C5', .5), (8.75, 'Eb5', 'C5', .25), (9, 'Ab5', 'Eb5', .9),
        (12, 'C5', 'Ab4', .5), (12.75, 'C5', 'Ab4', .25), (13, 'F5', 'C5', 1), (14, 'E5', 'C5', 1.7), (16, 'Ab5', 'C5', .5), (16.75, 'Ab5', 'C5', .25), (17, 'Ab5', 'Eb5', .9), (20, 'F5', 'Db5', .5), (20.75, 'F5', 'Db5', .25), (21, 'F5', 'Db5', .9), (22, 'G5', 'Eb5', 1.6), (24, 'C5', 'Ab4', .5), (24.75, 'C5', 'Ab4', .25), (25, 'F5', 'C5', 1), (26, 'G5', 'E5', 1.7), (28, 'F5', 'C5', .25), (28.5, 'F5', 'C5', .25), (29, 'F5', 'C5', .25), (29.5, 'C6', 'F5', 1.9))
    for st in (0, 32):
        for t, a, c, L in A_: put(b, tpt(r, a, L * BEAT * .94, 1), st + t, .34, -.42, r, .004); put(b, tpt(r, c, L * BEAT * .94, .9), st + t, .30, .08, r, .004)
    return bus(room(b, hall(2.6, 292), .46), -15, 2.6, 1.1)
@stem('cr2_drums', 8, q=6)
def _(r):
    """In person. It walks, on eight legs, in four; every other step has water in it. The side drum has to run to keep up."""
    b = buf(8); march(b, r, 8, 52, 1.0, .40)
    for bar in range(8):
        for q in range(4): put(b, stereo(gilt_(r, .9, hz('F2') * (1, 1.12, 1.335, 1.12)[q], .4, .0014)), bar * 4 + q, .16, .5 * (-1) ** q, r, .003); put(b, lp(splash(r, .5, .9), 4200), bar * 4 + q + .06, .20 if q % 2 else .10, -.4 * (-1) ** q, r, .004)
        for s in range(12): put(b, sidedrum(r, (.6, .3, .42)[s % 3]), bar * 4 + s / 3, .24, -.2, r, .003)
        if bar % 4 == 3: [put(b, ensemble(r, 88 - 6 * k, .5 + .06 * k, 2), bar * 4 + 2 + k / 3, .34, 0, r, .003) for k in range(6)]
    return bus(room(b, hall(1.7, 293), .26), -13, 3.3, 1.45)
@stem('cr2_low', 8, q=8)
def _(r): return tread(r, ['F1', 'F1', 'Ab1', 'Eb1', 'F1', 'Db2', 'Bb1', 'C2'], ((0, .7, 1.), (3, .3, .7), (4, .6, .9), (7, .3, .7), (8, .7, .95), (11, .3, .7), (12, .6, .9), (15, .2, .65)), 9.0, hall(.8), -13)
@stem('cr2_top', q=6)
def _(r):
    """No trumpets. Low brass has the hymn in canon with itself, a bar apart, because half of it is always walking behind; the organ is wetter than it was; strings run up and down the arches."""
    b = buf(16)
    for st in (0, 32):
        sing_(b, r, st, lambda nt, d: brass(r, [up(nt, -1), up(nt, -2)], d * .94, .04, .10, 1, 4, rasp=1.15), .42, -.3, 1.0, 0, HOLE); sing_(b, r, st + 2, lambda nt, d: brass(r, [nt], d * .94, .04, .10, .9, 3, rasp=1.0), .26, .4, 1.0, 0, HOLE)
        for j in range(16):
            h = HARM[j]; c = [up(h[1], 1), up(h[2], 1), up(h[1], 2)]; put(b, pipes(r, [h[1], h[2], up(h[0], 2)], 2 * BEAT + .1, .9, .8, .05, .2, sag=-.15), st + 2 * j, .24)
            for s in range(8): put(b, strings(r, [c[(s if j % 2 else 7 - s) % 3]], .14, .006, .05, (.95, .5, .65, .55)[s % 4], 0, 7, 7400), st + 2 * j + s / 4, .24, .6 * math.sin(s + j), r, .003)
    return bus(room(b, hall(2.3, 294), .36), -15, 2.7, 1.1)
@stem('cr3_drums', 8, q=6)
def _(r):
    """In abeyance. The big drum on every beat, the side drum without stopping, and a wind going round: three arches, a gap, four arches."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, ensemble(r, 56, (1, .8, .9, .8)[q], 4), bar * 4 + q, .46, 0, r, .002); put(b, thump(.35, 124, 46, .022, .07, 1, 2), bar * 4 + q, .30, 0, r, .001)
        for s in range(16): put(b, sidedrum(r, (.8, .35, .5, .4)[s % 4] * (1.2 if s in (4, 12) else 1)), bar * 4 + s / 4, .42, .1, r, .003)
        for k in range(8):
            if k != 3: put(b, whoosh(r, .34, 200, 2200, .5, 1.1, 1.8), bar * 4 + k / 2 - .15, .20, math.sin(k * math.pi / 4) * .9, r, .002)
        if bar % 2 == 0: put(b, boomdrum(r, 1), bar * 4, .30, 0, r); put(b, stereo(slush(r, 1.2, dec(1.2, .4, .02), 1.4)), bar * 4 + 1, .14)
        if bar % 4 == 3: [put(b, taiko(r, 150 / 1.12 ** k, .5 + .06 * k, .6, .6), bar * 4 + 2 + k / 4, .32, -.8 + .22 * k, r, .003) for k in range(8)]
    return bus(room(b, hall(1.5, 295), .22), -12, 3.8, 1.6)
@stem('cr3_bass', 8, q=8)
def _(r): return tread(r, ['F1', 'F1', 'E1', 'E1', 'F1', 'Db2', 'Bb1', 'C2'], tuple((s, .24, 1. if s in (0, 3, 6, 8, 11, 14) else .66) for s in range(16)), 11, hall(.6), -12)
@stem('cr3_top', q=6)
def _(r):
    """No brass at all. The organ has the hymn alone, with every stop out and every pipe full, and it goes a hair flat with each line and is dragged back up at the next; a choir sings the chords, on `ah`, without saying who to. In the holes one hears the wind in the middle of the thing, on an F that wavers."""
    b = buf(16)
    for st in (0, 32):
        sing_(b, r, st, lambda nt, d: pipes(r, [up(nt, 1), nt, up(nt, -1)], d + .10, 1, .75, .03, .14, ((1, 1), (2, .8), (3, .45), (4, .5), (6, .25), (8, .18)), sag=-.18), .46, 0, 1.0, 0, HOLE)
        for j in range(16):
            h = HARM[j]; o = st + 2 * j; put(b, choir(r, [h[1], h[2], up(h[1], 1)], 2 * BEAT * .98, 'a', .05, .2, 1, 10), o, .26); put(b, pipes(r, [h[0], up(h[0], 1), h[1]], 2 * BEAT + .1, 1, .6, .03, .14, ((1, 1), (2, .6), (3, .4), (4, .3))), o, .28)
            for s in range(8): put(b, celesta(r, up((h[1], h[2])[s % 2], 2), (.9, .5, .65, .5)[s % 4], .5), o + s / 4, .15, .6 * math.sin(s), r, .003); s % 2 == 0 and put(b, strings(r, [up((h[2], h[1])[s // 2 % 2], 1)], .14, .006, .05, .85, 0, 7, 8000), o + s / 4, .24, -.4 * math.sin(s), r, .003)
        for t in (10, 18): put(b, stereo(hollow_(r, 2 * BEAT, np.sin(np.pi * T(2 * BEAT) / (2 * BEAT)) ** .7, hz('F3'))), st + t, .30)
    return bus(room(b, hall(2.4, 296), .27), -15, 2.4, 1.15)

# ── Disclaimed ───────────────────────────────────────────────────────────────
@stem('disclaim', 32, q=7)
def _(r):
    """The last chord of the hymn, F, held by the organ; and the water goes out of the pipes, and with it the pitch, for two bars, until it is an E, and it is empty. A bar and a half of nothing. Then a guitar; and see the head of this file. The guitar never quite stops: whoever has the tune, it keeps them company a room away. In the ninth bar of the tune a bass, in the thirteenth the strings; from the seventeenth everybody, once, not loud; then they put their instruments down one after the other, and the last three notes are the guitar's."""
    b = buf(32); L0 = 2.3 * BAR; put(b, pipes(r, ['F2', 'C3', 'Ab3', 'F4'], L0, .9, .9, .05, 1.8, sag=-1.0), 0, .42); put(b, stereo(norm(bubbles(r, 3.4, 50 * np.linspace(1, .05, N(3.4)), 240, 900) + 1e-9, 0)), 2, .06); [put(b, drop11(r, f), t, .10, p) for t, f, p in ((9.2, 700, .3), (11.6, 520, -.4), (13.4, 660, .1))]
    S = 16; mel = [(g[0], major(g[1]), g[2], g[3]) for g in GTR]; oct_ = lambda nt, lo=196: nt if hz(nt) >= lo else oct_(up(nt, 1), lo); sec = lambda L, k=1.0: L * BEAT * k + .5
    V = (  # one part of the story after another: first bar, last bar, who, how loud, where from
        (0, 2, lambda nt, v, L: baritone(r, nt, sec(L), v), .52, -.1), (2, 4, lambda nt, v, L: glass(r, oct_(nt, 320), sec(L) + 1.0, .55 * v + .2, .02), .24, .35), (4, 5, lambda nt, v, L: gongbar(r, oct_(nt), .6 * v, 3.0), .22, -.35), (5, 7, lambda nt, v, L: zither(r, oct_(nt), 3.2, .7 * v), .36, .4),
        (7, 8, lambda nt, v, L: norm(division(r, .22, 1, hz(oct_(nt, 320))), 0) * .5 * v, .15, .5), (8, 10, lambda nt, v, L: men(r, [nt if hz(nt) > 98 else up(nt, 1)], sec(L), .9 * v, 'o', .10, .4, 10, 2600), .42, 0), (10, 11, lambda nt, v, L: strings(r, [oct_(nt, 390)], sec(L), .08, .3, .8 * v, 0, 2, 6200), .28, .3),
        (11, 12, lambda nt, v, L: toll(r, oct_(nt, 130), .8 * v, 4.0), .34, -.3), (12, 13, lambda nt, v, L: bowl(r, oct_(nt, 320), sec(L) + .6, .8 * v, None, .06, .6), .32, .2), (13, 14, lambda nt, v, L: piano(r, oct_(nt), 3.4, .7 * v), .46, -.15), (14, 16, lambda nt, v, L: pipes(r, [oct_(nt), up(oct_(nt), 1)], sec(L), .85 * v, 0, .06, .35), .34, .1))
    for t, nt, v, L in mel:
        for a, z, who, g, p in V:
            if a <= t / 4 < z: put(b, who(nt, v, L), S + t, g, p, r, .010)
        t >= 8 and put(b, baritone(r, nt, sec(L), v * .62), S + t, .26, -.35, r, .014)
    for t in (28.5, 29, 29.25, 29.75, 30.25, 30.5): put(b, typed(r, .6), S + t, .10, .5, r, .01)
    put(b, stroke(r, 'E4', .5, 4.5), S + 32, .10, .1); put(b, anvil(r, .5, hz('E4')), S + 8, .06, .3)
    H = ((0, 4, ('E2', 'B2', 'E3', 'G#3')), (4, 2, ('G#1', 'E2', 'B2', 'G#3')), (6, 2, ('F#1', 'C#3', 'F#3', 'A3')), (8, 4, ('E1', 'E2', 'B2', 'G#3')), (12, 2, ('C#2', 'E3', 'G#3', 'C#4')), (14, 2, ('B1', 'F#2', 'D#3', 'B3')))
    low2 = lambda n: n if hz(n) > 40 else up(n, 1)
    for bar, L, c in H:
        if bar >= 4: put(b, low(r, [low2(c[0]), c[1]], L * BAR + 1.0, .5, .8, 1.2, 900), S + 4 * bar, .20)
        if bar >= 8: [put(b, pizz(r, low2(c[0]), .7, 1.8), S + 4 * (bar + k), .34, 0, r) for k in range(L)]
        if bar >= 12: put(b, strings(r, [*c[1:], up(c[-1], 1)], L * BAR + 1.0, .9, 1.0, .6, 0, 9, 3600), S + 4 * bar, .17)
    # Everybody: the second half of the tune
    E_ = S + 64
    for t, nt, v, L in mel:
        if t < 32: continue
        q = E_ + t - 32; k = .8 + .006 * (t - 32); hi = oct_(nt, 320)
        for who, g, p in ((lambda: baritone(r, nt, sec(L), v), .44, -.1), (lambda: piano(r, oct_(nt), 3.0, .6 * v), .20, .15), (lambda: zither(r, hi, 2.8, .6 * v), .18, .45), (lambda: glass(r, hi, sec(L) + .6, .4, .02), .10, -.5), (lambda: strings(r, [hi, up(hi, 1)], sec(L), .06, .3, .8, 0, 9, 7000), .18, .3), (lambda: men(r, [oct_(nt, 98)], sec(L), .8, 'a', .08, .3, 10, 4200), .22, 0), (lambda: pipes(r, [oct_(nt), hi], sec(L), .8, 0, .05, .3), .20, .05), (lambda: brass(r, [oct_(nt, 98), oct_(nt)], sec(L, .95), .05, .3, .6, 4, rasp=.7), .22, -.25), (lambda: celesta(r, up(hi, 1), .6 * v, 1.8), .14, .4)): put(b, who(), q, g * k, p, r, .010)
    for bar, L, c in H[3:]:
        o = E_ + 4 * (bar - 8); put(b, strings(r, [*c[1:], up(c[-1], 1), up(c[-2], 2)], L * BAR + 1.0, .5, 1.0, .75, 0, 9, 5200), o, .22); put(b, pipes(r, [low2(c[0]), c[1], c[2], c[3]], L * BAR + .4, .8, 0, .12, .8), o, .20); put(b, harmonium(r, [c[1], c[2]], L * BAR + .2, .6, .3, .5, .05, 2200), o, .10)
        for k in range(L): put(b, pizz(r, low2(c[0]), .8, 1.8), o + 4 * k, .34, 0, r); put(b, ensemble(r, 50, .42, 3), o + 4 * k, .24, 0, r); put(b, sidedrum(r, .35), o + 4 * k + 2, .16, .15, r); put(b, bowl(r, c[3], BAR + .6, .6, None, .3, .8), o + 4 * k, .08, -.4)
    # and three trumpets: the third has what he always had
    for t, c, L in ((8, ('E5', 'B4', 'G#5'), .4), (8.75, ('E5', 'B4', 'G#5'), .2), (9, ('G#5', 'E5', 'B5'), 2.6), (24, ('F#5', 'B4', 'D#5'), .4), (24.75, ('F#5', 'B4', 'D#5'), .2), (25, ('A5', 'D#5', 'F#5'), 2.4), (29, ('F#5', 'D#5', 'B5'), 2.6)): [put(b, lp(tpt(r, nt, L * BEAT, .7), 5200), E_ + t, .13, (-.45, .05, .45)[j], r, .008) for j, nt in enumerate(c)]
    F_ = E_ + 32; put(b, strings(r, ['E3', 'B3', 'G#4', 'E5'], 3.2 * BAR, .3, 6.0, .7, 0, 9, 4200), F_, .24); put(b, pipes(r, ['E2', 'B2', 'E3', 'G#3'], 2.2 * BAR, .8, 0, .08, 4.0), F_, .24); put(b, men(r, ['E3', 'B3'], 2 * BAR, .7, 'a', .1, 3.5, 10, 3200), F_, .22); put(b, ensemble(r, 48, .5, 4), F_, .30); put(b, toll(r, 'E3', .7, 5), F_, .24, -.3); put(b, stroke(r, 'E4', .5, 5), F_ + .02, .10, .2)
    for t, nt, v, L in ((0, 'E2', .8, 8), (1, 'B2', .45, 6), (1.5, 'E3', .5, 6), (2, 'G#3', .55, 6), (4, 'B3', .6, 4), (6, 'G#3', .45, 3), (8, 'E3', .5, 4), (9, 'B2', .4, 3), (12, 'E2', .55, 2.6)): put(b, baritone(r, nt, L * BEAT, v), F_ + t, .46, -.1, r, .014)
    for t, nt in ((3, 'E5'), (5, 'B5'), (7, 'G#5'), (10, 'E6')): put(b, celesta(r, nt, .42, 2.6), F_ + t, .16, .3, r, .012)
    w = room(b, hall(2.5, 299), .44); g = curve(32 * BAR, (0, 0), (.02, 1), (31.3 * BAR, 1), (32 * BAR, 0)); return bus(w * g, -18, 2)

TONE.update({  # the organ is at 250 and 500 and has no top; the brass brings one; each phase of the Crown has less of it than the last
    'dissolved': (-14, -5, -1, 0, -2, -7, -14, -23, -35), 'min_organ': (-12, -4, 0, 0, -3, -9, -17, -27, -40), 'min_drops': (-32, -20, -9, -1, 0, -3, -9, -18, -30), 'min_low': (-6, 0, -1, -4, -9, -15, -24, -35, -48), 'min_pulse': (-4, 0, -2, -4, -5, -6, -9, -13, -21),
    'min_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -16), 'min_bass': (-2, 0, -1, -4, -8, -12, -19, -31, -46), 'min_brass': (-14, -5, -1, 0, -1, -4, -9, -17, -28), 'min_hi': (-30, -18, -9, -4, -1, 0, -1, -5, -11),
    'cr1_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -16), 'cr1_low': (-2, 0, -1, -4, -8, -12, -18, -29, -44), 'cr1_top': (-13, -4, -1, 0, -1, -4, -9, -17, -28), 'cr1_trumpets': (-46, -34, -18, -5, 0, -1, -3, -9, -18), 'cr2_drums': (-1, 0, -1, -3, -5, -6, -8, -12, -19), 'cr2_low': (-1, 0, -1, -4, -8, -12, -18, -28, -42), 'cr2_top': (-11, -3, 0, 0, -1, -5, -10, -18, -29),
    'cr3_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -15), 'cr3_bass': (-1, 0, -1, -4, -7, -10, -16, -27, -41), 'cr3_top': (-14, -4, 0, 0, -1, -4, -9, -16, -27), 'disclaim': (-14, -5, -1, 0, -2, -6, -12, -20, -31),
})
PUSH.update(min_drops=9.0, min_pulse=8.0, min_drums=7.5, min_hi=4.0, cr1_drums=7.5, cr2_drums=7.0, cr3_drums=6.0)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD11 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
