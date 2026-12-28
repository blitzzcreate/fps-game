"""The score of part five: Head Office, the Chairman, the gavel. Same grid as music.py (96 BPM, whole bars), and all of it on B.
python music_office.py [stem ...] [--jobs 2]

B is the dominant of E, and E major is where `victory` lives, where the whistle already was, and where every note in this file would like to go. It is not allowed
to: a meeting that has never been adjourned is a piece of music that has never been let off its dominant. The bass keeps returning to B, the division bell is its
fifth, F sharp, the brake plates in the hoistways ring a B; the harmony walks G, E minor, C, F sharp and comes back. Then a very small hammer comes down, and
`adjourned` is the cadence, sixteen bars late.

The minute (B, F#, G, F#: up a fifth, a step too far, and back) is the only tune the company has. It is rendered once per stem and laid in again and again, the same
recording, whatever the chords under it are doing: that is what is wrong with the Chairman, and by phase three it sticks.

The band is a counting house. Every clock in it agrees, so they are on the beat, where the yard's never was; a typist who types lines of seven beats against the four
and throws the carriage at the end of each; an adding machine with a crank; rubber stamps; ledgers shut for a backbeat; message tubes for an organ; an upright piano
that has been in the staff canteen since there was staff. Then the full band, when the Chairman is in the chair."""
import sys
from multiprocessing import Pool
import music, music_char, music_yard, music_town
from music_town import *
from sfx_office import key, carriage, ream, trembler, ding, leaves, FS6
from sfx_chairman import pipe, geartrain, escape, oak

OLD5 = set(STEMS); LOW.update({'B': 'B1', 'G': 'G1', 'E': 'E1', 'C': 'C2', 'F#': 'F#1', 'A': 'A1', 'D': 'D2', 'Bb': 'Bb1'})
OROOTS = ['B'] * 4 + ['G'] * 2 + ['E'] * 2 + ['B'] * 4 + ['C'] * 2 + ['F#'] * 2
OF = {'B': 'F#', 'G': 'D', 'E': 'B', 'C': 'G', 'F#': 'C#', 'A': 'E', 'D': 'A'}; OT = {'B': 'D', 'G': 'B', 'E': 'G', 'C': 'E', 'F#': 'A#', 'A': 'C', 'D': 'F#'}
MINUTE = ((0, 'B', 1.5), (1.5, 'F#', 1.5), (3, 'G', 1), (4, 'F#', 4))

def tick(r, k, vel=1.0): return clack(r, (1240, 1020)[k % 2] * r.uniform(.995, 1.005), .035, .0004, (240, 205)[k % 2], 1.1, .08, .12, 3) * vel
def typed(r, vel=.7, k=1.0): return key(r, k) * vel
def crank(r, vel=.8):
    """Three keys down and the handle pulled: the whole sum goes over at once."""
    x = np.zeros(N(.5)); [add(x, clack(r, 1500 * r.uniform(.95, 1.05), .02, .0003, 260, .9, .1, .06, 2), t, .5) for t in (0, .035, .07)]; add(x, norm(geartrain(r, .16, 150 + 200 * T(.16) / .16), 0) * curve(.16, (0, 0), (.02, 1), (.16, 0)), .11, .35); add(x, clack(r, 640, .08, .0007, 150, 1.3, .15, .25, 4), .27, 1); return norm(x, 0) * vel
def stamp(r, vel=.8): return norm(mix((ream(r, 1.5, .25), 1), (clack(r, 820 * r.uniform(.96, 1.04), .04, .0008, 190, 1.2, .1, .12, 3), .55)), 0) * vel
def ledger(r, vel=1.0): return norm(mix((ream(r, .95 * r.uniform(.97, 1.03), .5), 1), (oak(r, .4, 130), .4), (hp(white(.05, r), 1500) * dec(.05, .010, .001), .10)), 0) * vel
def division(r, dur, vel=.8, f=FS6 / 2): return trembler(r, f, dur, 16, .7, .6) * vel
def tubes(r, notes, dur, vel=.7, att=.10, rel=.25, breath=.22):
    """The message tubes as an organ: stopped pipes, hollow, more wind than an organ builder would have allowed."""
    e = smooth(curve(dur, (0, 0), (att, 1), (max(dur - rel, att + .01), .94), (dur, 0)), .02); out = np.zeros((2, N(dur)))
    for k, nt in enumerate(notes):
        f = hz(nt)
        for c in range(2): out[c] += pipe(r, dur, f * cents((-3, 3)[c]), e, breath) * (300 / (300 + f)) ** .3
        out += stereo(pipe(r, dur, f * 2, e, breath * .6), .5 - k * .4) * .22
    return norm(out, -3) * vel
def piano(r, note, dur=2.2, vel=.7):
    """An upright with felt gone hard and two strings in three in tune."""
    f = hz(note); n = N(dur); ex = hitpulse(n, .0004, .0034 - .0020 * vel, 1.0); d = max(1, int(SR / f * .12)); y0 = ex.copy(); y0[d:] -= .8 * ex[:-d]; t = 3.2 * (220 / f) ** .45
    y = sum(string(y0, f * cents(c), t * g, .40 + .42 * vel, .16, .0, .02) * g for c, g in ((0, 1), (r.uniform(2, 5), .8), (-r.uniform(3, 7), .6))); b = ring(y0, (np.array([92, 143, 212, 318, 470.]), np.array([1, .9, .7, .5, .3]), np.array([.12, .10, .08, .06, .04]))); y = hp(norm(y, 0) + .30 * norm(b, 0), 45); return fades(norm(lp(y, 2200 + 5200 * vel), 0), .0006, min(.25, dur * .3)) * vel
def minute(r, o=('4',), vel=.8, voice=None):
    """One recording of the minute."""
    out = np.zeros((2, N(9.5 * BEAT)))
    for t, nt, L in MINUTE:
        for q in o: add(out, voice(nt + q, L) if voice else stereo(piano(r, nt + q, L * BEAT + 1.2, vel), 0), t * BEAT, 1 / len(o) ** .5)
    return out
def line(b, r, start, beats=7, g=.24, pan=.35, vel=.7, bell=True):
    """A typed line: sixteenths with the gaps of real words, then the carriage goes back."""
    n = beats * 4 - 3; gap = {int(x) for x in np.cumsum(r.integers(3, 8, 8))}
    for s in range(n):
        if s not in gap: put(b, typed(r, vel * r.uniform(.6, 1) * (1.15 if s % 4 == 0 else 1), 1 if r.random() > .12 else .7), start + s / 4, g, pan + .12 * (s / n - .5), r, .004)
    if bell: put(b, carriage(r), start + (n - .6) / 4, g * 1.1, pan, r, .002)
def desk(b, r, g=.24, vel=.7, pan=.35):
    """Eight bars of typing: four lines of seven beats, a pause of four for the page. It agrees with the bar line once every eight bars."""
    for k in range(4): line(b, r, k * 7, 7, g, pan, vel)
    put(b, crank(r, .8), 28.5, g * 1.3, -pan, r); put(b, crank(r, .8), 30.5, g * 1.3, -pan, r)

# ── The notice, the walk, the building ───────────────────────────────────────
@stem('meeting', q=7)
def _(r):
    """The shutters are up, everybody is in the street, and a woman's voice is reading a motion. The whistle's E major is still in the air when the bass goes to B and will
    not leave. From bar five a clock; from bar nine the piano has the minute; at thirteen the doors are in sight and the brass stands up for them."""
    b = buf(16); H = [('B2', 'F#3', 'B3', 'E4'), ('B2', 'F#3', 'A3', 'D#4'), ('B2', 'G3', 'B3', 'D4'), ('B2', 'F#3', 'B3', 'D4'), ('B2', 'E3', 'G3', 'B3'), ('B2', 'F#3', 'B3', 'D4'), ('C3', 'G3', 'C4', 'E4'), ('B2', 'F#3', 'A#3', 'C#4')]
    for k, c in enumerate(H): put(b, strings(r, list(c), 2 * BAR + 1.0, .9, 1.2, .50 + .04 * k, 0, 7, 1700 + 220 * k), k * 8, .34); put(b, tubes(r, [c[0], c[1]], 2 * BAR + .3, .55, .5, .7), k * 8, .20)
    for bar in range(16):
        put(b, pizz(r, 'B1' if bar % 4 != 3 else 'F#1', .7, 1.2), bar * 4, .34, 0, r); bar % 2 and put(b, pizz(r, 'F#1' if bar != 13 else 'C2', .5, .9), bar * 4 + 2.5, .28, 0, r)
        if bar >= 4: [put(b, tick(r, q, .7 + .02 * bar), bar * 4 + q, .10 + .004 * bar, .55, r, .001) for q in range(4)]
        if bar >= 8: put(b, frame(r, .4 + .03 * bar, 70), bar * 4, .32, 0, r); put(b, stamp(r, .5), bar * 4 + 3, .16, -.4, r)
    m = minute(r, ('4',), .7); [put(b, m, st, .42) for st in (32, 40, 48)]; line(b, r, 41, 7, .06, .7, .5); line(b, r, 49, 7, .07, .7, .55)
    for st, c in ((48, ('B1', 'F#2', 'B2', 'E3')), (52, ('B1', 'G2', 'B2', 'E3')), (56, ('F#1', 'C#2', 'F#2', 'B2')), (60, ('F#1', 'C#2', 'A#2', 'E3'))): put(b, brass(r, list(c), 3.9 * BEAT, .25, .5, .62, 4, rasp=.8), st, .32, 0, r)
    return bus(room(b, hall(1.4, 70), .42), -18, 2)
@stem('office_air', q=7)
def _(r):
    b = buf(16); d = 16 * BAR; n = N(d); b += metalpad(d, r, [hz('B1'), hz('B1') * 1.003, hz('F#2'), hz('B2'), hz('F#3') * 1.002, 740, 987], 5, move=.13) * .11
    for c in range(2): b[c] += unit(sum(np.sin(ptone(np.full(n, hz('B1') * k * cents(dt)))) / k ** 1.3 for k in (1, 2, 3, 4) for dt in (r.uniform(-4, 4), r.uniform(-4, 4)))) * .05 * (.75 + .25 * wander(d, .2, r, True))
    for bar, c in ((2, ('F#3', 'B3')), (10, ('G3', 'B3')), (13, ('F#3', 'C#4'))): put(b, tubes(r, list(c), 2.6 * BAR, .5, 2.2, 2.4, .5), bar * 4, .13)
    return bus(room(b, hall(2.0, 71, 1.1), .6), -18, 2)
@stem('office_minutes', q=6)
def _(r):
    """The halls when nobody is shooting: the minute on the canteen piano, four times in forty seconds, always the same take, over four different ideas of what it means."""
    b = buf(16); C = [(0, 4, ('B2', 'F#3')), (4, 2, ('G2', 'D3', 'B3')), (6, 2, ('E3', 'B3')), (8, 4, ('B2', 'F#3', 'D4')), (12, 2, ('C3', 'G3', 'B3')), (14, 2, ('F#2', 'C#3', 'B3'))]
    for bar, L, c in C: put(b, tubes(r, list(c), L * BAR - .2, .5, .9, 1.0, .3), bar * 4 + .1, .20)
    m = minute(r, ('4',), .72); lo = minute(r, ('2',), .5)
    for st in (2, 18, 34, 50): put(b, m, st, .60)
    for st in (34, 50): put(b, lo, st, .30)
    for bt, nt, v in ((12, 'D5', .4), (13.5, 'B4', .35), (14, 'F#4', .4), (28, 'B4', .4), (29, 'G4', .35), (30.5, 'E4', .4), (44, 'D5', .45), (45, 'C#5', .35), (46, 'B4', .4), (60, 'A#4', .45), (61.5, 'C#5', .35), (62, 'F#4', .4)): put(b, piano(r, nt, 2.8, v), bt, .42, .3, r, .012)
    for bt, nt in ((0, 'B1'), (10.5, 'F#1'), (16, 'G1'), (24, 'E2'), (32, 'B1'), (42.5, 'F#1'), (48, 'C2'), (56, 'F#1')): put(b, pizz(r, nt, .65, 1.4), bt, .36, 0, r)
    return bus(room(b, hall(1.6, 72), .48), -18, 2)
@stem('office_clock', 8, q=6)
def _(r):
    """Every clock in the building, and they agree. On the last beat of the eight bars a stamp comes down on something."""
    b = buf(8)
    for bar in range(8):
        for q in range(4):
            put(b, tick(r, q, 1 if q == 0 else .8), bar * 4 + q, .40, -.5, r, .0005); put(b, tick(r, q + 1, .45), bar * 4 + q + .5, .30, .6, r, .0005)
            if q % 2 == 0: put(b, lp(escape(r, .8), 1800), bar * 4 + q, .13, 0, r, .001)
        if bar % 2: put(b, sfx_yard.relaybox(r, 2100), bar * 4 + 3.75, .16, .3, r)
    put(b, stamp(r, .8), 31, .30, -.1, r); put(b, stamp(r, .6), 14.5, .22, .3, r)
    return bus(room(b, hall(.9, 73), .20), -20, 3, 2.4)
@stem('office_type', 8, q=6)
def _(r):
    """Somebody has been seen, and is being written down."""
    b = buf(8); desk(b, r, .40, .8, .30); [put(b, crank(r, .6), bt, .30, -.55, r) for bt in (6.5, 14, 22.5)]; return bus(room(b, hall(.7, 74), .16), -18, 3, 1.8)

# ── Fights in the halls ──────────────────────────────────────────────────────
@stem('office_drums', 8, q=5)
def _(r):
    """Four square, because it is an office: ledgers on two and four, stamps in the cracks, taiko where the hoists land."""
    b = buf(8); acc = (1, .35, .55, .3, .8, .35, .6, .45, .95, .3, .6, .35, .8, .4, .65, .5)
    for bar in range(8):
        for s in range(16): put(b, frame(r, acc[s] * .8, 122 if s % 2 else 100), bar * 4 + s / 4, .28, .5 * math.sin(s * 1.9), r, .003)
        for s, v in ((0, 1.), (3, .55), (6, .8), (8, .95), (11, .6)) + (((14, .75),) if bar % 2 else ()): put(b, ensemble(r, 56, v, 3), bar * 4 + s / 4, .48, 0, r, .003)
        for s in (4, 12): put(b, ledger(r, 1), bar * 4 + s / 4, .50, .08, r, .002)
        for s in (2, 7, 10, 13, 15): put(b, stamp(r, .55 + .1 * (s % 3)), bar * 4 + s / 4, .20, -.55 if s % 2 else .55, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .5, 0, r)
        if bar % 2: put(b, crank(r, .9), bar * 4 + 2.55, .20, .4, r)
        if bar % 4 == 3: [put(b, ensemble(r, 66 + 5 * k, .5 + .08 * k, 2), bar * 4 + 3 + k / 6, .32, 0, r) for k in range(6)]
    return bus(room(b, hall(.8, 75), .17), -14, 3, 1.4)
@stem('office_bass', q=7)
def _(r):
    b = ostinato(r, OROOTS, 6.5, ((0, 1., 1), (2, .65, 0), (4, .85, 0), (6, .9, 1), (8, .95, 0), (10, .7, 0), (11, .7, 0), (12, .9, 0), (14, .85, 0))) * .8
    for bar, ro in enumerate(OROOTS):
        for s, v in ((0, 1), (4, .7), (6, .8), (8, .85), (12, .8), (14, .7)): put(b, pizz(r, near(hz(LOW[ro]) * (2 if s in (6, 14) else 1)), v, .5), bar * 4 + s / 4, .20, 0, r, .003); s in (0, 8) and put(b, piano(r, LOW[ro], .9, .85), bar * 4 + s / 4, .20, -.1, r, .002)
    return bus(room(b, hall(.6), .07), -14, 3, 1.1)
@stem('office_brass', q=6)
def _(r):
    """The minute as an instruction. The horns stamp the chords; every fourth bar the tubes swell under them; the tune comes back at the same place, played by nobody new."""
    b = buf(16); m = minute(r, ('2', '3'), 1, lambda n, l: brass(r, [n], l * BEAT * .96, .025, .18, .95, 4, rasp=1.15))
    for bar, ro in enumerate(OROOTS):
        lo = LOW[ro]; c = [lo, OF[ro] + '2', OT[ro] + '3']
        if bar % 4 != 3: [put(b, brass(r, c, d * BEAT + .2, .03, .18, v, 3), bar * 4 + s / 4, .44, 0, r, .003) for s, d, v in ((0, .5, .95), (6, .5, .85)) + (((8, .35, .8), (14, .45, .95)) if bar % 2 else ())]
        else: put(b, tubes(r, [near(hz(lo) * 2), OF[ro] + '3', OT[ro] + '4'], BAR * .98, .9, .8, .08), bar * 4, .30); put(b, brass(r, c, 3.7 * BEAT, vel=1, n=3, swell=True, rel=.15), bar * 4 + .1, .44, 0, r)
        put(b, strings(r, ['F#4' if ro != 'C' else 'G4', 'B4' if bar % 2 else OT[ro] + '5'], BAR + .2, .3, .3, .5, 4 / BEAT, 5, 5200), bar * 4, .14)
    for st in (8, 40): put(b, m, st, .42)
    return bus(room(b, hall(1.2, 76), .30), -15, 2.6, 1.1)
@stem('office_hi', 8, q=5)
def _(r):
    """Hot: the piano in sixteenths, the adding machine on every beat, bells at the ends of lines that are not finished."""
    b = buf(8); fig = ('B5', 'F#5', 'B5', 'D6', 'F#5', 'B5', 'G5', 'F#5')
    for bar in range(8):
        up = (0, 0, 0, 0, -4, -4, 1, 0)[bar]
        for s in range(16): put(b, piano(r, near(hz(fig[s % 8]) * cents(100 * up)), .32, .95 if s % 8 in (0, 3, 6) else .55), bar * 4 + s / 4, .20, -.4 if s % 2 else .4, r, .002); put(b, typed(r, (1, .5, .7, .5)[s % 4]), bar * 4 + s / 4, .20, .3 if s % 2 else -.3, r, .003)
        for q in range(4): put(b, crank(r, .8), bar * 4 + q + .23, .16, .6, r, .002)
        for s in (3, 6, 11, 14): put(b, taiko(r, 136, r.uniform(.45, .7), .42, .42), bar * 4 + s / 4, .28, r.uniform(-.8, .8), r)
        if bar % 2: put(b, ding(r, FS6 * 1.5, .5, .8), bar * 4 + 3.5, .10, .5); [put(b, taiko(r, 150 - 12 * k, .5 + .08 * k, .45, .45), bar * 4 + 3 + k / 6, .26, -.7 + .28 * k, r) for k in range(6)]
    return bus(room(b, hall(.8, 77), .16), -14, 3, 1.3)
@stem('office_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(5.5))); add(b, boomdrum(r), 0, .55); add(b, ensemble(r, 50, 1, 4), 0, .50); add(b, stereo(ledger(r, 1), 0), 0, .5); add(b, stereo(division(r, .55, .9), -.2), 0, .24); add(b, stereo(piano(r, 'B1', 3.5, 1), .1), 0, .5); add(b, stereo(piano(r, 'C5', 3, .9), .25), 0, .22); add(b, brass(r, ['B1', 'F#2', 'B2', 'C3'], 2.0, .03, 1.2, 1, 3, rasp=1.2), 0, .55); add(b, tubes(r, ['B2', 'F#3', 'G3'], 2.4, .8, .02, 1.2), 0, .22); add(b, stereo(carriage(r), .5), BEAT * .75, .20); w = conv(b, hall(1.4, 78))[:, :b.shape[1]]; x = b + .34 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.4), 4), -1)

# ── The Chairman ─────────────────────────────────────────────────────────────
C1R = ('B', 'B', 'B', 'C', 'B', 'B', 'G', 'F#')
@stem('chair1_drums', 8, q=5)
def _(r):
    """In the chair. A clock as big as the room keeps the tempo and everybody else has to follow it: tick on one and three, tock and a ledger on two and four, a gavel he does
    not mean on the last half beat. The bell goes for a division every fourth bar."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, escape(r, 1, (1, .89)[q % 2]), bar * 4 + q, .40, -.25 if q % 2 else .25, r, .001)
        for s, v in ((0, 1), (6, .7), (8, .95), (14, .75)): put(b, ensemble(r, 46, v, 3), bar * 4 + s / 4, .50, 0, r, .002)
        for s in (4, 12): put(b, ledger(r, 1), bar * 4 + s / 4, .46, 0, r, .002)
        for s in (2, 5, 7, 10, 13): put(b, frame(r, .6, 104), bar * 4 + s / 4, .26, .5 if s % 2 else -.5, r, .003)
        put(b, plank(r, .3, 300, .07, .0008), bar * 4 + 3.5, .26, .3, r); bar % 2 == 0 and put(b, boomdrum(r, .9), bar * 4, .38, 0, r)
        if bar % 4 == 3: put(b, division(r, 1.7 * BEAT, .9), bar * 4 + 2, .13, .2, None); [put(b, ensemble(r, 64 + 4 * k, .5 + .07 * k, 2), bar * 4 + 2.5 + k / 4, .28, 0, r) for k in range(6)]
    return bus(room(b, hall(1.0, 79), .18), -13, 3.4, 1.4)
def floor_(r, R, pat, gain, ir, thr=-13):
    """Bass, its sine, and the amp: what every boss of this score stands on."""
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(R):
        nt = LOW.get(ro, ro); f = hz(nt)
        for s, d, v in pat: put_m(dry, bassnote(r, nt, d * BEAT, v, d < .3), bar * 4 + s / 4 + r.normal(0, .001)); put_m(sub, sine(f, d * BEAT) * curve(d * BEAT, (0, 0), (.006, 1), (d * BEAT * .8, .8), (d * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, gain, 2150), dry), 110, 2, True)) * .14; b[1] += unit(hp(lap(lambda v: amp(v, gain * .9, 2550), np.roll(dry, N(.0117))), 110, 2, True)) * .14; b += unit(lap(lambda v: amp(v, gain * .4, 1300), dry)) * .10; return bus(room(b + unit(lp(sub, 155, 2, True)) * .13, ir, .07), thr, 3.5, 1.2)
@stem('chair1_low', 8, q=7)
def _(r): return floor_(r, C1R, ((0, .9, 1.), (4, .5, .8), (6, .45, .85), (8, .9, .95), (12, .5, .85), (14, .45, .9)), 9, hall(.6))
@stem('chair1_top', q=6)
def _(r):
    """Apologies for absence. The minute, in every trombone they could find, once: the same take of brass, laid down four times without looking up. The second time the harmony
    has gone to C and he has not noticed."""
    b = buf(16); m = minute(r, ('1', '2', '3'), 1, lambda n, l: brass(r, [n], l * BEAT * .97, .025, .2, .98, 4, rasp=1.4)); p = minute(r, ('4', '5'), .9)
    for bar in range(16): ro = C1R[bar % 8]; put(b, tubes(r, [ro + '3', OF[ro] + '3', OT[ro] + '4'], BAR * .97, .9, .03, .08, .28), bar * 4, .28); put(b, strings(r, ['F#4' if ro != 'C' else 'G4', 'B4'], BAR + .1, .2, .2, .55, 8 / BEAT, 5, 5400), bar * 4, .15)
    for st in (0, 10, 32, 42): put(b, m, st, .48); put(b, p, st, .22)
    for st in (20, 24, 52, 56): put(b, brass(r, ['F#2', 'F#3'] if st % 32 != 24 else ['G2', 'G3'], 3.4 * BEAT, .03, .6, .95, 4, rasp=1.3), st, .36, .1, r, .003)
    return bus(room(b, hall(1.3, 80), .30), -15, 2.9, 1.15)
C2R = ('B1', 'B1', 'C2', 'C#2', 'D2', 'C#2', 'C2', 'F#1')
@stem('chair2_drums', 8, q=5)
def _(r):
    """Restructuring. The clock is still there but somebody has moved the beats: seven sixteenths, seven, two. Under it the floor, going up and down."""
    b = buf(8)
    for bar in range(8):
        for s in (0, 7, 14):
            put(b, ensemble(r, 58 if s else 44, 1 if s != 14 else .75, 3), bar * 4 + s / 4, .48, 0, r, .003)
            if s != 14: put(b, ledger(r, .9), bar * 4 + s / 4 + .75, .36, .2, r, .002)
        for s in range(16): put(b, taiko(r, 126, (.8, .3, .45, .35)[s % 4] if s % 7 else .9, .42, .42), bar * 4 + s / 4, .25, .6 * math.sin(s * 2.1), r, .002); s % 2 == 0 and put(b, typed(r, .9), bar * 4 + s / 4, .16, .45, r, .003)
        for q in (0, 2): put(b, escape(r, .9, (1, .89)[q // 2]), bar * 4 + q, .28, 0, r, .001)
        put(b, boomdrum(r, .9), bar * 4, .40, 0, r); put(b, hammer(r, .7, 247, .5, .9), bar * 4 + 2.75, .18, -.4, r)
        if bar % 2: put(b, shifting(r, 1.6 * BEAT), bar * 4 + 2.4, .24, .3)
        if bar % 4 == 3: [put(b, oak(r, .4, 150 - 12 * k), bar * 4 + 3 + k / 6, .36, -.7 + .28 * k, r) for k in range(6)]
    return bus(room(b, hall(1.0, 81), .19), -13, 3.4, 1.45)
def shifting(r, d): return norm(bp(brown(d, r), 60, 900) * np.sin(np.pi * T(d) / d) ** .8 * (.6 + .4 * np.abs(wander(d, 30, r))), 0)
@stem('chair2_low', 8, q=7)
def _(r): return floor_(r, C2R, ((0, .85, 1.), (4, .4, .75), (7, .85, .95), (11, .4, .75), (14, .45, .9)), 11, hall(.6))
@stem('chair2_top', q=6)
def _(r):
    """Both hands. The minute is dealt out between them, pen high, press low, a note each, never together again; strings climb a floor that keeps being taken away."""
    b = buf(16); hi = [strings(r, [n + '5', n + '6'], L * BEAT * .9 + .1, .02, .12, .95, 0, 6, 7600) for _, n, L in MINUTE]; lo = [brass(r, [n + '1', n + '2'], max(1.2, L) * BEAT * .9, .02, .15, 1, 4, rasp=1.6) for _, n, L in MINUTE]
    for st in (0, 16, 32, 48):
        for k, (t, _, _) in enumerate(MINUTE): put(b, hi[k] if k % 2 == 0 else lo[k], st + t * 1.75, .34 if k % 2 == 0 else .52); put(b, lo[k] if k % 2 == 0 else hi[k], st + 7 + t * .875, .46 if k % 2 == 0 else .30)
    for bar in range(16): f = hz(C2R[bar % 8]) * (2 if hz(C2R[bar % 8]) < 50 else 1); put(b, strings(r, [near(f * 6), near(f * 8 * cents(100 if bar % 4 == 3 else 0))], BAR + .1, .15, .2, .75, 8 / BEAT, 6, 6400), bar * 4, .17); put(b, tubes(r, [near(f * 2), near(f * 3)], BAR * .95, .85, .03, .1), bar * 4, .22)
    for st in (30, 62): put(b, division(r, 1.8 * BEAT, .8, FS6 / 2 * (1 if st == 30 else .944)), st, .12, 0, None)
    for bar in (7, 15): t = T(BAR); s = np.stack([bowed(.35 + .4 * t / BAR, 290 * np.sin(np.pi * t / BAR) ** 1.3, (np.array([494, 740, 1480, 1976, 2960.]) * k, np.array([1, .8, .7, .5, .3]), np.array([.7, .5, .4, .3, .2])), r, 3, .3) for k in (1, 1.007)]); put(b, unit(s) * .04, bar * 4)
    return bus(room(b, hall(1.4, 82), .30), -15, 2.8, 1.15)
C3R = ('B', 'B', 'G', 'G', 'E', 'E', 'C', 'F#')
@stem('chair3_drums', 8, q=5)
def _(r):
    """Any other business: everything he has, tabled at once. Floor drum on every beat, ledgers, the typist at double time with no paper in, and the great clock skipping."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, thump(.32, 112, 39, .022, .07, 1, 2), bar * 4 + q, .42, 0, r, .001); put(b, escape(r, 1, (1, .89)[q % 2]), bar * 4 + q + (.25 if bar % 4 == 2 and q > 1 else 0), .26, .2, r, .001)
        for s in range(16): put(b, frame(r, (1, .4, .6, .5)[s % 4] * .85, 114 if s % 4 else 84), bar * 4 + s / 4, .32, .6 * math.sin(s * 1.9), r, .002); put(b, typed(r, .9), bar * 4 + s / 4, .20, .4, r, .002); put(b, typed(r, .6), bar * 4 + s / 4 + .125, .16, -.4, r, .002)
        for s in (4, 12): put(b, ledger(r, 1), bar * 4 + s / 4, .52, 0, r, .002); put(b, chain(r, 1), bar * 4 + s / 4, .13, -.3, r)
        for s in (0, 3, 6, 10, 14): put(b, ensemble(r, 56, 1 if s in (0, 6) else .75, 3), bar * 4 + s / 4, .38, 0, r, .002)
        if bar % 4 == 0: put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.2, -1), (11000, 1.6, -4)], .002, 2), 700), bar * 4, .12); put(b, boomdrum(r, .9), bar * 4, .42)
        if bar % 2: put(b, carriage(r), bar * 4 + 3.3, .20, .5, r)
        if bar % 4 == 3: [put(b, ensemble(r, 62 + 5 * k, .55 + .07 * k, 2), bar * 4 + 2.5 + k / 4, .32, 0, r) for k in range(6)]
    return bus(room(b, hall(1.0, 83), .17), -12, 4, 1.6)
@stem('chair3_bass', 8, q=7)
def _(r): return floor_(r, C3R, tuple((s, .36 if s in (0, 6, 10) else .22, 1. if s in (0, 3, 6, 10, 14) else .68) for s in range(16)), 13, hall(.5), -12)
@stem('chair3_top', q=6)
def _(r):
    """There being none. The minute goes round twice, and then the needle jumps: G, F#; G, F#; the same groove eight times, while choir, strings and tubes go on without him. In
    the last four bars they climb out past him, a semitone every two beats, and stop on the last step before E. There is one note left to play in this building and he is not
    going to play it."""
    b = buf(16); CH5 = {'B': ('B2', 'F#3', 'D4'), 'G': ('G2', 'D3', 'B3'), 'E': ('E3', 'B3', 'G4'), 'C': ('C3', 'G3', 'E4'), 'F#': ('F#2', 'C#3', 'A#3')}; m = minute(r, ('1', '2', '3'), 1, lambda n, l: brass(r, [n], l * BEAT * .97, .022, .18, 1, 4, rasp=1.5)); stuck = fades(m[:, N(3 * BEAT):N(5 * BEAT)], .002, .006)
    for bar in range(16): c = CH5[C3R[bar % 8]]; put(b, choir(r, [*c[1:], c[0][:-1] + '4'], BAR * 1.02, 'a', .06, .25, .8), bar * 4, .25); put(b, tubes(r, list(c), BAR * .97, .9, .02, .06, .3), bar * 4, .20); put(b, strings(r, [near(hz(c[2]) * 2), near(hz(c[1]) * 4)], BAR + .1, .1, .15, .8, 8 / BEAT, 6, 6800), bar * 4, .18)
    for st in (0, 8, 32, 40): put(b, m, st, .46)
    for st in range(16, 32, 2): put(b, stuck, st, .46); put(b, division(r, .16, .6), st + 1.86, .06, 0, None)
    for k, nt in enumerate(('B', 'C', 'C#', 'D', 'D#', 'D#', 'D#', 'D#')): put(b, brass(r, [nt + '2', nt + '3'], 1.9 * BEAT, .03, .1, .8 + .025 * k, 4, rasp=1.4), 48 + 2 * k, .42, 0, r, .002); put(b, strings(r, [nt + '5', nt + '6'], 1.95 * BEAT, .05, .1, .6 + .04 * k, 0, 7, 7400), 48 + 2 * k, .17)
    put(b, division(r, 3.8 * BEAT, .9), 60, .13, .1, None); return bus(room(b, hall(1.4, 84), .30), -14, 3, 1.2)

# ── The gavel ────────────────────────────────────────────────────────────────
@stem('adjourned', q=6)
def _(r):
    """One small hammer has come down and nothing in the building is ticking, so there is no pulse here for eight bars either. E major, from the bottom up: a bass E, the first
    in the chapter to stay; the tubes, letting go of their breath; then the minute on the piano with its end mended, B, E, F#, G#, and each time it comes round it is played
    again, by hand, and is not the same. The blinds go up at bar nine, the town below joins in on the zither, and the last bars walk to where `victory` begins."""
    b = buf(16); H = [(0, 2, ('E2', 'B2', 'E3')), (2, 2, ('E2', 'B2', 'G#3')), (4, 2, ('A2', 'E3', 'C#4')), (6, 2, ('E2', 'B2', 'G#3')), (8, 2, ('C#3', 'G#3', 'E4')), (10, 1, ('A2', 'E3', 'C#4')), (11, 1, ('E2', 'B2', 'G#3')), (12, 1, ('F#2', 'C#3', 'A3')), (13, 1, ('A2', 'E3', 'C#4')), (14, 2, ('B2', 'F#3', 'D#4'))]
    for bar, L, c in H:
        v = .34 + .034 * bar; put(b, strings(r, list(c), L * BAR + 1.6, 1.0, 1.6, min(.9, v), 0, 8, 1700 + 260 * bar), bar * 4, .34); put(b, tubes(r, list(c[:2]), L * BAR + .6, .55, .8, 1.0, .4), bar * 4, .20); put(b, pizz(r, near(hz(c[0]) / (2 if hz(c[0]) > 75 else 1)), .7, 1.8), bar * 4, .34, 0, r)
        if bar >= 8: put(b, choir(r, [c[1], c[2]], L * BAR + 1.2, 'o' if bar < 12 else 'a', .9, 1.2, min(.9, v)), bar * 4, .20); put(b, brass(r, [near(hz(c[0]) / 2) if hz(c[0]) > 95 else c[0], c[1]], L * BAR + .6, .6, 1.0, .34 + .03 * (bar - 8), 4, rasp=.7), bar * 4, .22)
    for st, ns, v in ((2, ('B3', 'E4', 'F#4', 'G#4'), .55), (10, ('B3', 'E4', 'F#4', 'G#4'), .6), (18, ('C#4', 'E4', 'A4', 'G#4'), .62), (26, ('B3', 'E4', 'F#4', 'B4'), .66), (34, ('G#4', 'C#5', 'B4', 'G#4'), .74), (42, ('E4', 'A4', 'B4', 'G#4'), .74), (50, ('F#4', 'A4', 'C#5', 'B4'), .8)):
        for (t, _, L), nt in zip(MINUTE, ns): put(b, piano(r, nt, L * BEAT + 1.8, v * r.uniform(.9, 1.05)), st + t * r.uniform(.97, 1.03), .52, -.15, r, .016); put(b, piano(r, near(hz(nt) / 2), L * BEAT + 1.4, v * .7), st + t, .24, -.1, r, .016)
    for bt, nt, v in ((36, 'G#5', .6), (37, 'E5', .5), (40.5, 'C#6', .55), (41, 'B5', .5), (45, 'G#5', .6), (46, 'E5', .55), (49, 'C#5', .6), (52, 'A5', .7), (53, 'E5', .6), (56, 'F#5', .7), (57, 'B5', .75), (59, 'D#5', .6), (60, 'F#5', .7), (62, 'B5', .75)): put(b, zither(r, nt, 3.6, v), bt, .22, .4, r, .012)
    put(b, strings(r, ['G#4', 'B4'], 4 * BAR + 1, 1.4, 1.6, .6, 0, 8, 5600), 32, .18); put(b, strings(r, ['A4', 'E5'], 2 * BAR + .6, .8, .8, .75, 0, 8, 6600), 48, .20); put(b, strings(r, ['F#5', 'B5'], 2 * BAR + .4, .8, .8, .8, 0, 8, 7000), 56, .18)
    for bar in range(8, 16): put(b, ensemble(r, 50, .34 + .04 * (bar - 8), 3), bar * 4, .36, 0, r); bar > 10 and put(b, ensemble(r, 50, .26 + .04 * (bar - 8), 3), bar * 4 + 2.5, .28, 0, r)
    return bus(room(b, hall(1.9, 85), .50), -17, 2.2)

TONE.update({  # indoors: the longest halls of the score, clear at 500 to 2000 where typewriters and piano are, the floor kept for the Chairman
    'meeting': (-10, -3, 0, -1, -4, -8, -13, -21, -33), 'office_air': (-4, 0, -2, -6, -11, -17, -25, -34, -47), 'office_minutes': (-14, -5, 0, 0, -2, -6, -12, -21, -33), 'office_clock': (-16, -6, -2, -1, 0, -2, -6, -12, -20), 'office_type': (-24, -12, -5, -2, 0, 0, -3, -8, -16),
    'office_drums': (-1, 0, -2, -4, -6, -8, -10, -15, -23), 'office_bass': (-1, 0, -2, -4, -6, -10, -17, -30, -45), 'office_brass': (-6, -1, 0, 0, -3, -6, -11, -20, -32), 'office_hi': (-14, -5, -1, 0, 0, -1, -3, -8, -15),
    'chair1_drums': (0, 0, -2, -4, -7, -9, -11, -15, -23), 'chair1_low': (0, 0, -2, -5, -8, -11, -17, -29, -44), 'chair1_top': (-5, 0, 0, -1, -3, -6, -11, -19, -31),
    'chair2_drums': (-1, 0, -2, -4, -6, -8, -10, -14, -22), 'chair2_low': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'chair2_top': (-7, -1, 0, 0, -2, -5, -9, -17, -28),
    'chair3_drums': (0, 0, -3, -5, -7, -8, -9, -12, -19), 'chair3_bass': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'chair3_top': (-6, -1, 0, 0, -1, -5, -10, -18, -28), 'adjourned': (-7, -1, 0, -1, -4, -8, -13, -21, -32),
})
PUSH.update(office_clock=11.0, office_type=8.0, office_drums=7.0, office_hi=5.0, chair1_drums=6.5, chair2_drums=6.5, chair3_drums=6.5)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD5 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
