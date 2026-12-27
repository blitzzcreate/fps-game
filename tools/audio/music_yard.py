"""The score of part three: the yard, Dispatch, the terminus. Same grid as music.py (96 BPM, whole bars), in G, the relative major of the first train's
E minor, because the company thinks everything is fine.  python music_yard.py [stem ...] [--jobs 2]

The timetable is a station gong: four even strokes, D B G A, answered by D B A G. It stays in G major whatever the fight under it does, and the fight is in
G minor: the B natural of the gong against the B flat of the brass is the sound of the chapter. As things come apart the gong gives in: one wrong
stroke in `yard_bells`, flat thirds in `disp2_top`, and in `disp3_top` all three roads run at once, the same four notes in quarters, dotted quarters and halves.
The clock (`yard_clock`) ticks real seconds, five to two bars, so it is never quite with the music; Dispatch marches to it in `disp1_drums`.
Plans: yard G x4, Eb x2, D x2, G x4, Ab x2, D x2. Dispatch 2 slides G, Gb, F, E and back. `terminus` walks C, D, G, B towards the E major of `victory`."""
import sys
from multiprocessing import Pool
import music, music_char
from music_char import *
import sfx_yard

OLD3 = set(STEMS); LOW.update(G='G1', Eb='Eb1', D='D1', Ab='Ab1', C='C2', Gb='Gb1', F='F1', E='E1')
YROOTS = ['G'] * 4 + ['Eb'] * 2 + ['D'] * 2 + ['G'] * 4 + ['Ab'] * 2 + ['D'] * 2
FIF3 = dict(G='D', Eb='Bb', D='A', Ab='Eb', C='G', Gb='Db', F='C', E='B')
CALL, REPLY = ('D', 'B', 'G', 'A'), ('D', 'B', 'A', 'G'); FLAT = ('D', 'Bb', 'G', 'Ab')
SEC = 1.0 / BEAT  # one real second in beats: 1.6

def gongbar(r, note, vel=.8, dur=3.2, t=2.8): return sfx_yard.gong(r, hz(note), dur, t, .35 + .6 * vel) * vel
def ticker(r, k, vel=1.0): return clack(r, (1180 if k % 2 else 1050) * r.uniform(.99, 1.01), .03, .0004, 230, .9, .1, .10, 3) * vel
def chuff(r, vel=.8, dur=.14): return bp(white(dur, r), 380, 3000) * curve(dur, (0, 0), (.012, 1), (dur, 0)) ** 1.6 * vel
def buzz(r, note, dur, vel=.8):
    """The overhead wire as an instrument: a hard, narrow pulse with mains on it."""
    f = hz(note); n = N(dur); x = pulse(np.full(n, f), width=.12) + .7 * pulse(np.full(n, f * 1.004), width=.18); x = x * (.55 + .45 * np.abs(np.sin(phase(np.full(n, 25.0))))); y = svf(sat(x, 2.2), np.minimum(f * (3 + 7 * vel * np.exp(-T(dur) / .12)), 8000), 1.1); return fades(norm(y, 0), .004, min(.08, dur * .3)) * vel

# ── Morning ──────────────────────────────────────────────────────────────────
@stem('dawn', q=6)
def _(r):
    """Two trains standing still. Strings with the lights off, a guitar that has nowhere to be, and from bar nine somebody else's gong."""
    b = buf(16); H = [('G2', 'D3', 'B3'), ('G2', 'D3', 'A3'), ('E2', 'B2', 'G3'), ('C3', 'G3', 'E4'), ('G2', 'D3', 'B3'), ('E2', 'B2', 'G3'), ('C3', 'G3', 'D4'), ('D3', 'A3', 'C4')]
    for k, c in enumerate(H): put(b, strings(r, list(c), 2 * BAR + 1.6, 1.6, 1.8, .5, 0, 7, 1700), k * 8, .30)
    for bt, nt, v, d in ((0, 'G2', .7, 7), (2, 'D3', .4, 5), (3, 'B3', .5, 4), (10, 'A3', .45, 4), (16, 'E2', .6, 7), (18.5, 'G3', .45, 4), (24, 'C3', .6, 6), (26, 'E4', .4, 4), (32, 'G2', .6, 7), (43, 'B3', .4, 4), (48, 'C3', .55, 6), (56, 'D3', .5, 6), (59, 'A3', .4, 4)): put(b, baritone(r, nt, d * BEAT + .4, v), bt, .26, .15, r, .012)
    for j, (nt, st) in enumerate(zip(CALL + REPLY, (32, 33, 34, 35, 48, 49, 50, 51))): put(b, lp(gongbar(r, nt + '5', .5), 3200), st, .15, -.5 if j < 4 else .5, None)
    b += metalpad(16 * BAR, r, [hz('G4') * 1.002, hz('D5') * .998, 1175, 1568], 3.5, 300, 7000, move=.2) * .010; return bus(room(b, hall(1.8, 30), .6), -18, 2)
@stem('yard_air', q=6)
def _(r):
    b = buf(16); d = 16 * BAR; n = N(d); b += metalpad(d, r, [hz('G2'), hz('G2') * 1.003, hz('D3'), hz('A3'), hz('D4') * 1.002, 660, 990], 5, move=.14) * .13
    for c in range(2): b[c] += unit(sum(np.sin(ptone(np.full(n, hz('G1') * k * cents(dt)))) / k ** 1.2 for k in (1, 2, 3, 4) for dt in (r.uniform(-4, 4), r.uniform(-4, 4)))) * .06 * (.75 + .25 * wander(d, .2, r, True))
    for bar, c in ((2, ('D4', 'G4')), (10, ('Bb3', 'F4'))): put(b, strings(r, list(c), 4 * BAR, 3, 3.5, .4, 0, 5, 1900), bar * 4, .13)
    return bus(room(b, hall(1.8, 31, .9), .55), -18, 2)
@stem('yard_bells', q=6)
def _(r):
    """The timetable, with a great deal of nothing round it. The last stroke of the fourth call is wrong, and it is not corrected."""
    b = buf(16)
    for bar, notes, o, g, pan in ((0, CALL, '5', .34, -.3), (4, REPLY, '5', .28, .4), (8, CALL, '5', .32, -.2), (12, ('D', 'B', 'G', 'Ab'), '5', .30, .1)):
        for k, nt in enumerate(notes): put(b, gongbar(r, nt + o, .75, 4.5, 3.8), bar * 4 + k, g, pan, None); put(b, gongbar(r, nt + '4', .4, 3.5, 3.0), bar * 4 + k, g * .35, pan, None)
        for t, e, f in ((.75, .22, 2200), (1.5, .11, 1500)):
            for k, nt in enumerate(notes): put(b, lp(gongbar(r, nt + o, .5, 3, 2.6), f), bar * 4 + k + t, g * e, -pan * 2, None)
    for bt, nt in ((26, 'D3'), (58, 'Eb3')): put(b, lp(rail(r, nt, .7, 5, 4.5), 1800), bt, .14, .3, r)
    return bus(room(b, hall(2.0, 32, 1.1), .6), -18, 2)
@stem('yard_clock', 8, q=6)
def _(r):
    b = buf(8)
    for k in range(20): put(b, ticker(r, k, 1 if k % 5 == 0 else .7), k * SEC + .01, .34, -.15 if k % 2 else .15, None)
    for bar in range(8): put(b, taiko(r, 46, .55, 1.3, 1.6), bar * 4 + .01, .34, 0, None); put(b, taiko(r, 46, .3, 1.2, 1.4), bar * 4 + 2.5, .26, 0, r)
    for bt in (6.5, 14.75, 15, 22.5, 30.5, 30.75, 31): put(b, relayclick(r, 1500, .8), bt, .12, .5, r, .002)
    return bus(room(b, hall(.9, 33), .16), -18, 2)
@stem('yard_pulse', 8, q=6)
def _(r):
    """Something is being shunted: a muted low G in eighths, rods, a brush of steam on the off beat."""
    b = buf(8)
    for bar in range(8):
        for s in range(0, 16, 2): put(b, lp(amp(bassnote(r, 'G1' if not (bar % 4 == 3 and s > 11) else 'Ab1', .26, .8 if s % 8 == 0 else .5), 3), 480, 2), bar * 4 + s / 4, .34, 0, r, .003)
        for s in (2, 6, 10, 14): put(b, chuff(r, .7), bar * 4 + s / 4, .16, .3, r, .002)
        for s, v in ((0, .7), (6, .4), (10, .5)): put(b, taiko(r, 58, v, 1, 1.2), bar * 4 + s / 4, .36, r.uniform(-.3, .3), r)
        if bar % 2: put(b, lp(rail(r, 'D4', .4, 2, 1.6), 2600), bar * 4 + 3, .12, -.5, r)
    return bus(room(b, hall(.9, 34), .18), -16, 2)

# ── Fights in the yard: the first music in the game that runs like a train ───
@stem('yard_drums', 8, q=5)
def _(r):
    b = buf(8); acc = (1, .35, .55, .45, .8, .35, .55, .5, .95, .35, .55, .45, .8, .4, .6, .7)
    for bar in range(8):
        for s in range(16): put(b, chuff(r, acc[s], .10), bar * 4 + s / 4, .24, -.25 if s % 2 else .25, r, .002)
        for s, v in ((0, 1.), (3, .5), (6, .7), (8, .85), (11, .55)) + (((14, .7),) if bar % 2 else ()): put(b, ensemble(r, 54, v, 3), bar * 4 + s / 4, .52, 0, r)
        for q in (1, 3): put(b, hammer(r, .85, 246, .5, 1.0), bar * 4 + q, .36, .12, r, .002); put(b, ensemble(r, 92, .8, 3), bar * 4 + q, .30, 0, r)
        for s in (2, 5, 9, 13): put(b, taiko(r, 104, r.uniform(.25, .45), .5, .5), bar * 4 + s / 4, .28, r.uniform(-.7, .7), r)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .5, 0, r)
        if bar % 4 == 3: [put(b, taiko(r, 74 + 5 * k, .5 + .07 * k, .6, .6), bar * 4 + 3 + k / 6, .32, -.6 + .24 * k, r) for k in range(6)]
    return bus(room(b, hall(.8, 35), .18), -14, 3, 1.4)
@stem('yard_bass', q=6)
def _(r): return bus(room(ostinato(r, YROOTS, 8, ((0, 1., 1), (2, .7, 0), (4, .85, 0), (6, .7, 0), (7, .75, 0), (8, 1., 1), (10, .7, 0), (12, .85, 0), (14, .9, 0), (15, .7, 0))), hall(.5), .06), -14, 3, 1.1)
@stem('yard_brass', q=5)
def _(r):
    b = buf(16); TH = dict(G='Bb', Eb='G', D='F', Ab='C')
    for bar, ro in enumerate(YROOTS):
        lo = ro + ('1' if ro in ('G', 'Ab') else '2'); c = [lo, FIF3[ro] + '2', TH[ro] + '3']
        if bar % 4 != 3: [put(b, brass(r, c, d * BEAT + .22, .035, .2, v, 3), bar * 4 + s / 4, .48, 0, r) for s, d, v in ((0, .45, .95), (3, .35, .75), (6, .8, .85)) + (((12, .4, .8), (14, .45, .9)) if bar % 2 else ())]
        else: put(b, brass(r, c + [FIF3[ro] + '3'], 3.7 * BEAT, vel=1, n=3, swell=True, rel=.18), bar * 4 + .1, .50, 0, r)
        put(b, strings(r, [('Bb4', 'D5')[bar % 2] if ro == 'G' else FIF3[ro] + '4'], BAR + .2, .4, .3, .55, 4 / BEAT, 5, 4600), bar * 4, .16)
    for bar, ns in ((2, CALL), (10, REPLY)): [put(b, gongbar(r, nt + '5', .9), bar * 4 + k, .20, .3, None) for k, nt in enumerate(ns)]
    return bus(room(b, hall(1.2, 36), .3), -15, 2.6, 1.1)
@stem('yard_hi', 8, q=5)
def _(r):
    """Hot: the gong is being hammered, eighth notes, in the wrong key and perfectly in time."""
    b = buf(8); seq8 = CALL + REPLY
    for bar in range(8):
        for k in range(8): nt = seq8[k]; put(b, gongbar(r, nt + '5', .95 if k in (0, 4) else .6, .9, .7), bar * 4 + k / 2, .26, -.4 if k % 2 else .4, None)
        for s in range(16): put(b, shaker(r, (1, .3, .5, .35)[s % 4], .06), bar * 4 + s / 4, .28, .35 if s % 2 else -.35, r, .002)
        for s in (4, 12): put(b, chain(r, .9), bar * 4 + s / 4, .17, -.2, r); put(b, valve(r, .8, .22), bar * 4 + s / 4, .20, .2, r)
        for s in (3, 7, 10, 14): put(b, taiko(r, 128, r.uniform(.4, .7), .42, .42), bar * 4 + s / 4, .30, r.uniform(-.8, .8), r)
    return bus(room(b, hall(.8, 37), .16), -14, 3, 1.3)
@stem('yard_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(5.5))); add(b, boomdrum(r), 0, .85); add(b, ensemble(r, 50, 1, 4), 0, .75); add(b, stereo(gongbar(r, 'B4', 1, 4, 3.4), -.2), 0, .42); add(b, stereo(gongbar(r, 'G4', 1, 4, 3.6), .2), BEAT / 2, .46); add(b, brass(r, ['G1', 'D2', 'Bb2', 'Ab3'], 2.0, .03, 1.2, 1, 3, rasp=1.2), 0, .55); add(b, breath(r, 3, 1, 200, 2800, .06), 0, .20); w = conv(b, hall(1.3, 38))[:, :b.shape[1]]; x = b + .32 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.4), 1), -1)

# ── Dispatch ─────────────────────────────────────────────────────────────────
@stem('disp1_drums', 8, q=5)
def _(r):
    """A march at one pace, and across it the station clock, struck on steel, five blows to two bars."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, ensemble(r, 56, 1. if q == 0 else .75, 3), bar * 4 + q, .44, 0, r, .001); put(b, chuff(r, 1, .16), bar * 4 + q + .5, .20, .2, r, .001)
        put(b, boomdrum(r, .85), bar * 4, .42, 0, r, .001); put(b, ensemble(r, 88, .9, 3), bar * 4 + 2, .34, 0, r, .001)
        for s in (0, 3, 4, 7, 8, 11, 12, 14, 15): put(b, taiko(r, 110, .45 if s % 4 else .65, .4, .45), bar * 4 + s / 4, .28, -.45 if s % 2 else .45, r, .002)
        for s in range(0, 16, 2): put(b, relayclick(r, 2300, .8), bar * 4 + s / 4, .07, -.3, None)
        if bar % 4 == 3: [put(b, ensemble(r, 70 + 3 * k, .5 + .06 * k, 2), bar * 4 + 2 + k / 4, .30, 0, r) for k in range(8)]
    for k in range(20): put(b, hammer(r, 1. if k % 5 == 0 else .75, 294, .7, 1.2), k * SEC, .34, -.3 if k % 2 else .3, None); put(b, ticker(r, k), k * SEC, .20, 0, None)
    return bus(room(b, hall(.9, 40), .18), -13, 3.4, 1.4)
@stem('disp1_top', q=5)
def _(r):
    """The timetable read out in full, G major, by an organ, over a floor that has stopped agreeing."""
    b = buf(16); D3 = dict(G=('G2', 'D3', 'G3'), Eb=('Eb2', 'Bb2', 'G3'), D=('D2', 'A2', 'F#3'), Ab=('Ab2', 'Eb3', 'C4'))
    for bar, ro in enumerate(YROOTS):
        put(b, organ(r, D3[ro], 3.5 * BEAT, .75, 1500, .02, .06), bar * 4, .26)
        ns = CALL if bar % 2 == 0 else REPLY; ns = ns if ro != 'Ab' else ('Eb', 'C', 'Ab', 'Bb')
        for k, nt in enumerate(ns): put(b, organ(r, [nt + '4', nt + '5'], BEAT * .92, .9, 3400, .01, .05), bar * 4 + k, .25, .1, None); put(b, gongbar(r, nt + '5', .9, 2.2, 1.8), bar * 4 + k, .16, -.2, None)
        if bar % 4 == 3: put(b, brass(r, [ro + ('1' if ro in ('G', 'Ab') else '2'), FIF3[ro] + '2', 'Ab2' if ro != 'Ab' else 'D3'], 3.8 * BEAT, vel=.95, n=3, swell=True, rel=.15, rasp=1.2), bar * 4, .40)
        elif bar % 4 == 1: put(b, brass(r, ['G1', 'D2', 'Bb2'] if ro == 'G' else [ro + '2', FIF3[ro] + '2'], 1.6 * BEAT, .04, .3, .9, 3, rasp=1.2), bar * 4 + 2, .42, 0, r)
    return bus(room(b, hall(1.1, 41), .26), -15, 3, 1.15)
@stem('disp2_drums', 8, q=5)
def _(r):
    """The wire: nothing on two and four where it should be, a drop on the last eighth, breath being drawn under it."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1.), (3, .8), (6, .9), (9, .6), (11, .85), (14, .75)): put(b, ensemble(r, 48, v, 3), bar * 4 + s / 4, .48, 0, r)
        put(b, boomdrum(r, 1), bar * 4, .5, 0, r); put(b, anvil(r, 1., 196, 1.2), bar * 4 + 2.75, .40, .2, r, .002); put(b, hammer(r, .8, 311, .4, .8), bar * 4 + 1.25, .30, -.3, r, .002)
        for s in range(16): put(b, buzz(r, 'G2' if s % 3 else 'D3', .07, .8 if s % 3 == 0 else .4), bar * 4 + s / 4, .11, -.5 if s % 2 else .5, None)
        put(b, breath(r, 1.6, 1, 220, 3000, .85), bar * 4 + 2.2, .13)
        for s in (5, 7, 13, 15): put(b, taiko(r, 84, r.uniform(.4, .65), .6, .6), bar * 4 + s / 4, .30, r.uniform(-.7, .7), r)
        if bar % 4 == 3: put(b, riser(r, 2 * BEAT, 400, 6500), bar * 4 + 2, .16)
    return bus(room(b, hall(1.0, 42), .2), -13, 3.5, 1.5)
SLIDE = ('G1', 'Gb1', 'F1', 'E1', 'F1', 'Gb1', 'G1', 'Ab1')
@stem('disp2_low', 8, q=6)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, nt in enumerate(SLIDE):
        for s, d, v in ((0, .7, 1.), (3, .7, .9), (6, .7, .95), (9, .45, .8), (11, .7, .9), (14, .45, .9)): put_m(dry, bassnote(r, nt, d * BEAT, v, False), bar * 4 + s / 4); put_m(sub, sine(hz(nt), d * BEAT) * curve(d * BEAT, (0, 0), (.006, 1), (d * BEAT * .8, .8), (d * BEAT, 0)), bar * 4 + s / 4); put(b, buzz(r, near(hz(nt) * 4), d * BEAT, .8 * v), bar * 4 + s / 4, .13, .25, None)
    b[0] += unit(hp(lap(lambda v: amp(v, 10, 2200), dry), 110, 2, True)) * .14; b[1] += unit(hp(lap(lambda v: amp(v, 9, 2600), np.roll(dry, N(.0117))), 110, 2, True)) * .14; b += unit(lap(lambda v: amp(v, 4, 1300), dry)) * .10; return bus(room(b + unit(lp(sub, 150, 2, True)) * .13, hall(.6), .07), -13, 3.5, 1.2)
@stem('disp2_top', q=5)
def _(r):
    """The gong gives in: its thirds go flat, half speed, high strings shaking behind it like the wire."""
    b = buf(16)
    for bar in range(16):
        ro = hz(SLIDE[bar % 8]) * 4; put(b, strings(r, [near(ro * 2), near(ro * 2 * cents(100))], BAR + .15, .2, .2, .8, 8 / BEAT, 6, 6400), bar * 4, .20); put(b, organ(r, [near(ro), near(ro * 1.5)], 3.8 * BEAT, .6, 1600, .05, .1), bar * 4, .20)
    for st, up in ((0, 0), (16, 0), (32, 0), (48, 1)):
        for k, nt in enumerate(FLAT): f = hz(nt + '4') * cents(100 * up); put(b, gongbar(r, near(f * 2), 1, 3.6, 3.0), st + 2 * k, .26, -.25, None); put(b, brass(r, [near(f / 2), near(f / 4)], (1.9 if k < 3 else 5.5) * BEAT, vel=.9, n=4, rasp=1.3), st + 2 * k, .44, 0, r, .003); st >= 32 and put(b, choir(r, [near(f), near(f * 2)], (2.0 if k < 3 else 6) * BEAT, 'o', .08, .4, .8), st + 2 * k, .26, 0, r)
    return bus(room(b, hall(1.3, 43), .32), -15, 2.8, 1.15)
@stem('disp3_drums', 8, q=5)
def _(r):
    """Last departure. Quarters, dotted quarters and halves, three roads that only meet at the top of every third bar and are not allowed to: the bar line cuts them off."""
    b = buf(8)
    for bar in range(8):
        for s in range(16): put(b, taiko(r, 98, (1, .4, .5, .55)[s % 4] * .8, .5, .5), bar * 4 + s / 4, .30, .55 * math.sin(s * 1.9), r, .002); put(b, chuff(r, (1, .4, .6, .5)[s % 4], .09), bar * 4 + s / 4, .24, -.2 if s % 2 else .2, r, .002)
        for q in range(4): put(b, thump(.32, 114, 40, .022, .07, 1, 2), bar * 4 + q, .42, 0, r, .001)
        for s in (0, 6, 12): put(b, ensemble(r, 50, 1, 4), bar * 4 + s / 4, .46, 0, r, .002); put(b, hammer(r, .9, 247, .5, .9), bar * 4 + s / 4, .30, .35, r, .002)
        for s in (4, 12): put(b, anvil(r, 1, 185, 1.0), bar * 4 + s / 4, .40, -.1, r); put(b, chain(r, 1), bar * 4 + s / 4, .17, -.3, r)
        if bar % 2 == 0: put(b, boomdrum(r, .9), bar * 4, .40, 0, r)
        if bar % 4 == 0: put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.2, -1), (11000, 1.6, -4)], .002, 2), 700), bar * 4, .12)
        if bar % 4 == 3: [put(b, ensemble(r, 64 + 5 * k, .55 + .07 * k, 2), bar * 4 + 2.5 + k / 4, .34, 0, r) for k in range(6)]
    return bus(room(b, hall(.9, 44), .17), -12, 4, 1.6)
D3R = ('G', 'G', 'Ab', 'G', 'Bb', 'A', 'Ab', 'D')
@stem('disp3_bass', 8, q=6)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(D3R):
        nt = ro + '1'
        for s in range(16): o = s in (0, 6, 12); put_m(dry, bassnote(r, nt, .22 * BEAT + (.16 if o else 0), 1. if o else .68, not o), bar * 4 + s / 4 + r.normal(0, .002)); put_m(sub, sine(hz(nt), .22 * BEAT) * curve(.22 * BEAT, (0, 0), (.005, 1), (.09, .8), (.22 * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 13, 2300), dry), 110, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 12, 2750), np.roll(dry, N(.0119))), 110, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 5, 1400), dry)) * .11; return bus(room(b + unit(lp(sub, 160, 2, True)) * .12, hall(.5), .05), -12, 4, 1.25)
@stem('disp3_top', q=5)
def _(r):
    b = buf(16); CH3 = dict(G=('G2', 'D3', 'Bb3'), Ab=('Ab2', 'Eb3', 'C4'), Bb=('Bb2', 'F3', 'D4'), A=('A2', 'E3', 'C4'), D=('D2', 'A2', 'F#3'))
    for bar in range(16):
        ro = D3R[bar % 8]; put(b, choir(r, [*CH3[ro][1:], CH3[ro][0][:-1] + '4'], BAR * 1.02, 'a', .06, .25, .8), bar * 4, .28); put(b, strings(r, [near(hz(CH3[ro][2]) * 4), near(hz(CH3[ro][1]) * 4)], BAR + .1, .1, .15, .8, 8 / BEAT, 6, 6800), bar * 4, .19)
        for k, nt in enumerate(CALL if bar % 2 == 0 else REPLY): put(b, gongbar(r, nt + '5', 1, 1.3, 1.0), bar * 4 + k, .22, .35, None)
    # the same four notes on three roads: dotted quarters in the horns from bar 1, halves at the bottom from bar 5
    for st in (0, 8, 16, 24, 32, 40, 48, 56):
        for k, nt in enumerate(CALL if st % 16 == 0 else FLAT): put(b, brass(r, [nt + '3', nt + '2'], (1.45 if k < 3 else 3.4) * BEAT, .025, .15, .95, 3, rasp=1.4), st + 1.5 * k, .44, -.1, r, .002)
    for st in (16, 24, 48, 56):
        for k, nt in enumerate(CALL if st % 32 == 16 else FLAT): put(b, brass(r, [nt + '1', nt + '2'], 1.95 * BEAT, .03, .15, 1, 4, rasp=1.6), st + 2 * k, .46, .1, r, .002)
    return bus(room(b, hall(1.2, 45), .30), -14, 3, 1.2)

# ── The end of the line ──────────────────────────────────────────────────────
@stem('terminus', q=6)
def _(r):
    """The sand has stopped running. The clock is still going, because nobody has told it; the gong is right again, and slower; the guitar has come back."""
    b = buf(16); H = [('C2', 'G2', 'E3'), ('D2', 'A2', 'F#3'), ('G2', 'D3', 'B3'), ('E2', 'B2', 'G3'), ('C3', 'G3', 'E4'), ('A2', 'E3', 'C4'), ('D3', 'A3', 'F#4'), ('B2', 'F#3', 'D#4')]
    for k, c in enumerate(H): put(b, strings(r, list(c), 2 * BAR + 1.6, 1.2, 1.6, .55 + .03 * k, 0, 7, 2300 + 120 * k), k * 8, .32); put(b, choir(r, [c[1], c[2]], 2 * BAR + 1, 'u', 1.2, 1.4, .5), k * 8, .12)
    for st, ns in ((0, CALL), (16, REPLY), (32, CALL), (48, ('F#', 'E', 'D', 'B'))): [put(b, gongbar(r, nt + ('5' if nt != 'B' or st != 48 else '4'), .55, 4.5, 4.0), st + 2 * k, .24, -.2 + .15 * k, None) for k, nt in enumerate(ns)]
    for k in range(40): put(b, ticker(r, k, .5 * (1 - k / 60)), k * SEC, .16, .2, None)
    for bt, nt, v, d in ((8, 'D3', .5, 5), (17, 'G2', .6, 6), (18, 'D3', .4, 4), (19, 'B3', .5, 4), (27, 'G3', .45, 3), (33, 'C3', .6, 5), (35, 'E4', .5, 3), (43, 'C4', .4, 3), (49, 'D3', .55, 5), (51, 'F#3', .5, 3), (57, 'B2', .6, 6), (59, 'F#3', .5, 4), (61, 'D#4', .5, 3)): put(b, baritone(r, nt, d * BEAT + .4, v), bt, .30, .12, r, .01)
    return bus(room(b, hall(1.7, 46), .5), -17, 2.2)

TONE.update({  # clearer than the Char: less floor, more middle, and air above the bells
    'dawn': (-14, -5, 0, -1, -5, -10, -18, -29, -42), 'yard_air': (-2, 0, -3, -7, -13, -20, -28, -37, -50), 'yard_bells': (-34, -22, -12, 0, -1, -7, -13, -22, -34), 'yard_clock': (-1, 0, -4, -7, -8, -9, -13, -18, -26), 'yard_pulse': (-2, 0, -3, -7, -11, -13, -15, -19, -27),
    'yard_drums': (-1, 0, -3, -5, -8, -9, -11, -15, -23), 'yard_bass': (-1, 0, -2, -5, -7, -9, -15, -28, -43), 'yard_brass': (-6, 0, 0, -1, -4, -7, -12, -21, -33), 'yard_hi': (-9, -3, -1, 0, -1, -4, -5, -8, -14),
    'disp1_drums': (0, 0, -3, -6, -8, -9, -11, -15, -23), 'disp1_top': (-6, 0, 0, 0, -2, -6, -11, -20, -32), 'disp2_drums': (0, 0, -3, -5, -7, -9, -11, -15, -23), 'disp2_low': (0, 0, -2, -5, -7, -9, -14, -26, -41), 'disp2_top': (-7, -1, 0, 0, -3, -6, -11, -19, -30),
    'disp3_drums': (0, 0, -3, -6, -8, -8, -10, -12, -19), 'disp3_bass': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'disp3_top': (-7, -1, 0, 0, -1, -5, -10, -18, -28), 'terminus': (-9, -2, 0, -1, -5, -9, -16, -26, -38),
})
PUSH.update(yard_clock=5.0, yard_pulse=5.0, yard_drums=7.0, yard_hi=5.0, disp1_drums=6.5, disp2_drums=6.5, disp3_drums=6.5)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD3 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
