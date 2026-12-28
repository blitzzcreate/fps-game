"""The score of part four: Basin Nine, the Paymaster, the whistle. Same grid as music.py (96 BPM, whole bars), in C, and in no hurry to say major or minor.
python music_town.py [stem ...] [--jobs 2]

Everything hangs on the announcement chime: G, then D, a falling fourth, at the pitch it has had since car five. Over C those two notes are neither sad nor
glad, so the town can keep them while the harmony moves underneath: C, Ab, F, Bb. They are in the zither of `town_reed`, the shutters answer them in
`town_combat`, and the Paymaster has them in the brass (G D, D G: due, and overdue). Then somebody pulls a cord, the G goes up a semitone to G sharp, C becomes E,
and that one step is the end of the chapter: `whistle` is built round the works whistle's own chord (E B E G#) and leaves it exactly where `victory` begins.

The band is what a company town would have in a cupboard: a harmonium with a leak, a zither, a plucked bass, frame drums, and shutters, doors and counter tops for
the rest. No guitar, no glass, no gongs. The rhythm is the ropeway's, 3 + 3 + 2, because nothing on a cable lands on the beat. The Paymaster walks: four feet,
one of them late; in phase three it has three and a half."""
import sys
from multiprocessing import Pool
import music, music_char, music_yard
from music_yard import *
import sfx_yard
from sfx_yard import plank
from sfx_paymaster import coin, inside, till, chug
from sfx_town import bell

OLD4 = set(STEMS); LOW.update(C='C2', Ab='Ab1', F='F1', Bb='Bb1', G='G1', Db='Db2', D='D2', Eb='Eb2', E='E2', A='A1', Gb='Gb1')
TROOTS = ['C'] * 4 + ['Ab'] * 2 + ['F'] * 2 + ['C'] * 4 + ['Bb'] * 2 + ['G'] * 2
TFIF = dict(C='G', Ab='Eb', F='C', Bb='F', G='D', Db='Ab', D='A', Eb='Bb'); TTHIRD = dict(C='Eb', Ab='C', F='Ab', Bb='D', G='B', Db='F', D='F', Eb='G')
TRES = (0, 3, 6)  # and again from 8

def harmonium(r, notes, dur, vel=.7, att=.12, rel=.25, leak=.05, cut=2600):
    """Free reeds and a foot pump: two ranks a few cents apart, the wind in them never quite level."""
    e = smooth(curve(dur, (0, 0), (att, 1), (max(dur - rel, att + .01), .95), (dur, 0)), .02); out = np.zeros((2, N(dur))); wind = 1 + .07 * wander(dur, 1.6, r)
    for nt in notes:
        f = hz(nt)
        for c in range(2):
            for dt, a in ((-3.5 + 2 * c, 1), (5 - 2 * c, .7)): g = f * cents(dt + r.normal(0, 1)) * (1 + .0009 * wander(dur, 4, r)); out[c] += (pulse(g, width=.22) + .35 * saw(g * 2)) * a * (260 / (260 + f)) ** .35
    out = np.stack([peak(peak(lp(hp(ch, 90), cut, 2), 620, 4, 1.2), 1500, 2.5, 1.2) for ch in out]); return norm((out / max(np.abs(out).max(), 1e-9) + leak * np.stack([bp(white(dur, r), 700, 4200) for _ in range(2)]) * .12) * wind * e, -3) * vel
def zither(r, note, dur=2.6, vel=.7):
    """A wire string over a small flat box, plucked near the end with something hard."""
    f = hz(note) * cents(r.uniform(-4, 4)); n = N(dur); x = pick(r, dur, f, .08, .0005, .5); y = string(x, f, 2.8 * (260 / f) ** .3, .86, .06, .004 * vel, .02) + .7 * string(np.roll(x, 40), f * cents(3.5), 2.4 * (260 / f) ** .3, .84, .06); b = ring(y * .02, (np.array([210, 388, 640, 1120.]), np.array([1, .8, .6, .3]), np.array([.09, .07, .05, .03]))); return fades(norm(hp(y, 110) + b / max(np.abs(b).max(), 1e-9) * .35 * np.abs(y).max(), 0), .0004, min(.25, dur * .3)) * vel
def pizz(r, note, vel=.8, dur=.7):
    """A plucked bass: gut, wood, and a finger."""
    f = hz(note) * cents(r.uniform(-4, 4)); y = lp(string(pick(r, dur, f, .22, .0026, .5), f, .55, .30, .02, .012, .04), 1500, 2); return fades(norm(mix((norm(y, 0), 1), (sine(f, dur) * dec(dur, .16, .004), .55), (thump(.1, 190, 110, .006, .018), .18)), 0), .0008, .1) * vel
def shutter(r, vel=.7, f=430): return norm(mix((plank(r, .22, f * r.uniform(.97, 1.03), .045, .0004), 1), (plank(r, .2, f * 1.7, .025, .0003), .35, .009)), 0) * vel
def door(r, vel=.8): return norm(mix((thump(.5, 108, 52, .02, .08), 1), (plank(r, .3, 150, .08, .002), .8), (clack(r, 900 * r.uniform(.95, 1.05), .04, .0005, 200, .8, .1, .15, 3), .18, .01)), 0) * vel
def frame(r, vel=.7, f=104):
    """A frame drum with a loose skin, and the edge of it."""
    return taiko(r, f, vel, .55, .6)
def count(r, k, vel=.7): return coin(r, 3000 * r.uniform(.98, 1.02) if k % 10 else 4000, .12 if k % 10 else .2) * vel
def walk(r, vel=1.0): return norm(mix((ensemble(r, 44, 1, 3), 1), (stereo(fit(inside(r, hitpulse(N(.4), 0, .012), .7, 55), N(1.4))), .55), (stereo(norm(slab_(r), 0)), .30)), 0) * vel
def slab_(r): return ring(hitpulse(N(1.0), 0, .0014), bar(98, r, .5, 900, ratios=DISC))
def steam(r, dur, vel=.8, f0=300, f1=3400): u = T(dur) / dur; return np.stack([svf(white(dur, r), f0 + (f1 - f0) * np.exp(-u * 3), .7, 'bp') for _ in range(2)]) * curve(dur, (0, 0), (.01, 1), (dur, 0)) ** 1.5 * vel

# ── Curfew ───────────────────────────────────────────────────────────────────
@stem('curfew', q=7)
def _(r):
    """The halt at eleven: a harmonium somebody left with its lid up, thirds that would be cheerful if anyone were listening. From bar nine the thirds are gone."""
    b = buf(16); H = [('C3', 'G3', 'E4'), ('F2', 'C3', 'A3'), ('C3', 'G3', 'E4'), ('G2', 'D3', 'B3'), ('C3', 'G3', 'D4'), ('Ab2', 'Eb3', 'C4'), ('F2', 'C3', 'G3'), ('C3', 'G3', 'D4')]
    for k, c in enumerate(H): put(b, harmonium(r, c, 2 * BAR + .5, .6 if k < 4 else .5, .5, .7, .08, 2300 if k < 4 else 1500), k * 8, .34)
    for bt, nt, v in ((1, 'G4', .6), (1.5, 'C5', .5), (2, 'E5', .7), (4, 'D5', .5), (5, 'C5', .5), (8, 'A4', .6), (9, 'C5', .5), (10, 'F5', .65), (12.5, 'E5', .45), (13, 'C5', .5), (16, 'G4', .6), (17, 'C5', .5), (18, 'E5', .65), (20.5, 'G5', .55), (24, 'D5', .6), (26, 'B4', .55), (29, 'G4', .45)): put(b, zither(r, nt, 2.8, v), bt, .36, .3, r, .014)
    for st, g in ((34, .8), (50, .6)): put(b, zither(r, 'G5', 4, g), st, .42, -.25, r); put(b, zither(r, 'D5', 4.5, g), st + 1, .44, -.2, r)
    for bt, nt in ((32, 'C2'), (40, 'Ab1'), (48, 'F1'), (56, 'C2')): put(b, pizz(r, nt, .7, 1.4), bt, .34, 0, r)
    for bt in (39, 47.5, 61): put(b, lp(shutter(r, .6), 2600), bt, .12, .6, r)
    return bus(room(b, hall(1.1, 50), .38), -18, 2)
@stem('town_air', q=7)
def _(r):
    b = buf(16); d = 16 * BAR; n = N(d); b += metalpad(d, r, [hz('C2'), hz('C2') * 1.003, hz('G2'), hz('D3'), hz('G3') * 1.002, 588.5, 785], 5, move=.13) * .12
    for c in range(2): b[c] += unit(sum(np.sin(ptone(np.full(n, hz('C2') * k * cents(dt)))) / k ** 1.3 for k in (1, 2, 3, 4) for dt in (r.uniform(-4, 4), r.uniform(-4, 4)))) * .05 * (.75 + .25 * wander(d, .2, r, True))
    for bar, c in ((3, ('G4', 'D5')), (11, ('Ab4', 'D5'))): put(b, strings(r, list(c), 4 * BAR, 3, 3.5, .35, 0, 5, 2400), bar * 4, .11)
    return bus(room(b, hall(1.7, 51, .9), .55), -18, 2)
@stem('town_reed', q=6)
def _(r):
    """The empty street. The chime on the zither, four times in forty seconds, each time over a chord that takes it differently; the harmonium only breathes."""
    b = buf(16); C = [(0, ('C3', 'G3')), (4, ('Ab2', 'Eb3', 'C4')), (6, ('F2', 'C3', 'Ab3')), (8, ('C3', 'G3', 'Eb4')), (12, ('Bb2', 'F3', 'D4')), (14, ('G2', 'D3', 'C4'))]
    for (bar, c), L in zip(C, (3.4, 1.8, 1.8, 3.4, 1.8, 1.8)): put(b, harmonium(r, c, L * BAR, .55, 1.0, 1.0, .10, 1300), bar * 4 + .1, .17)
    for st, o, g, pan in ((2, '5', .8, -.3), (18, '5', .65, .3), (34, '4', .75, -.2), (50, '5', .8, .2)):
        for k, nt in enumerate(('G', 'D')): put(b, zither(r, nt + o, 4.5, g), st + k, .50, pan, r, .008); put(b, lp(zither(r, nt + o, 3.5, g), 2000), st + k + .75, .09, -pan * 2, r)
    for bt, nt, v in ((7, 'Eb5', .4), (10.5, 'C5', .45), (12, 'G4', .4), (22, 'Eb5', .5), (23, 'C5', .4), (27, 'F4', .45), (28, 'Ab4', .45), (29.5, 'C5', .5), (40, 'Eb5', .5), (41.5, 'D5', .4), (43, 'G4', .45), (46, 'C5', .4), (54, 'F5', .45), (55, 'D5', .4), (58, 'B4', .5), (61, 'Ab4', .45)): put(b, zither(r, nt, 3.2, v), bt, .34, r.uniform(-.4, .4), r, .014)
    return bus(room(b, hall(1.3, 52), .45), -18, 2)
@stem('town_knock', 8, q=6)
def _(r):
    """Shutters, doors, a counter top. Nobody is there, but they are all keeping time: 3 + 3 + 2, with the last one missing every other bar."""
    b = buf(8)
    for bar in range(8):
        for s in TRES + ((11, 14) if bar % 2 else (8,)): put(b, shutter(r, .8 if s == 0 else .5, 390 if s % 2 else 470), bar * 4 + s / 4, .26, -.5 if s % 2 else .4, r, .006)
        put(b, frame(r, .55, 74), bar * 4, .36, 0, r); bar % 2 and put(b, frame(r, .4, 74), bar * 4 + 2.5, .30, 0, r); bar % 4 == 3 and put(b, door(r, .7), bar * 4 + 3, .28, .15, r)
    for bt, nt in ((0, 'C2'), (6.5, 'G1'), (8, 'C2'), (14, 'Eb2'), (16, 'Ab1'), (22.5, 'C2'), (24, 'F1'), (30, 'G1'), (31, 'B1')): put(b, pizz(r, nt, .75, 1.0), bt, .46, 0, r)
    return bus(room(b, hall(.8, 53), .22), -17, 2)

# ── Fights in the streets ────────────────────────────────────────────────────
@stem('town_drums', 8, q=5)
def _(r):
    b = buf(8); acc = (1, .3, .4, .85, .3, .45, .9, .35, .8, .3, .5, .8, .35, .4, .85, .45)
    for bar in range(8):
        for s in range(16): put(b, frame(r, acc[s] * .8, 118 if s % 2 else 98), bar * 4 + s / 4, .30, .55 * math.sin(s * 1.7), r, .003)
        for s, v in ((0, 1.), (3, .7), (6, .85), (11, .7), (14, .9)): put(b, ensemble(r, 58, v, 3), bar * 4 + s / 4, .48, 0, r, .003)
        for s in (4, 12): put(b, door(r, 1), bar * 4 + s / 4, .40, .1, r, .002); put(b, shutter(r, .9, 520), bar * 4 + s / 4, .30, -.25, r, .003)
        for s in (2, 7, 10, 15): put(b, shutter(r, .6, 610 if s % 2 else 440), bar * 4 + s / 4, .20, .6 if s % 2 else -.6, r)
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .5, 0, r)
        if bar % 4 == 3: [put(b, ensemble(r, 70 + 4 * k, .5 + .08 * k, 2), bar * 4 + 2.5 + k / 4, .32, 0, r) for k in range(6)]
    return bus(room(b, hall(.7, 54), .17), -14, 3, 1.4)
@stem('town_bass', q=7)
def _(r):
    b = ostinato(r, TROOTS, 6, ((0, 1., 1), (3, .8, 0), (6, .95, 1), (8, .7, 0), (11, .8, 0), (14, .95, 0))) * .8
    for bar, ro in enumerate(TROOTS):
        for s, v in ((0, 1), (3, .7), (6, .85), (8, .6), (11, .75), (14, .85)): put(b, pizz(r, near(hz(LOW[ro]) * (2 if s in (6, 14) else 1)), v, .5), bar * 4 + s / 4, .20, 0, r, .003)
    return bus(room(b, hall(.5), .07), -14, 3, 1.1)
@stem('town_brass', q=6)
def _(r):
    """The chime as an order: G, D in the horns, stabbed on the ropeway's rhythm, with the harmonium at full bellows behind it."""
    b = buf(16)
    for bar, ro in enumerate(TROOTS):
        lo = near(hz(LOW[ro])); c = [lo, near(hz(TFIF[ro] + '2')), TTHIRD[ro] + '3']
        if bar % 4 != 3: [put(b, brass(r, c, d * BEAT + .2, .03, .18, v, 3), bar * 4 + s / 4, .46, 0, r, .003) for s, d, v in ((0, .5, .95), (3, .4, .75), (6, .6, .9)) + (((11, .35, .75), (14, .45, .95)) if bar % 2 else ())]
        else: put(b, brass(r, c + [near(hz(lo) * cents(1300))], 3.7 * BEAT, vel=1, n=3, swell=True, rel=.15), bar * 4 + .1, .48, 0, r)
        put(b, harmonium(r, [TTHIRD[ro] + '4', TFIF[ro] + '4'], BAR * .98, .7, .05, .12, .04, 3600), bar * 4, .20); put(b, strings(r, ['G4' if ro not in ('Ab', 'F') else 'Ab4', 'D5' if bar % 2 else 'C5'], BAR + .2, .3, .3, .5, 4 / BEAT, 5, 5000), bar * 4, .13)
    for st in (8, 40): [put(b, brass(r, [nt + '4', nt + '3'], 1.8 * BEAT, .02, .3, .95, 4, rasp=1.1), st + 2 * k, .40, -.15, r, .003) for k, nt in enumerate(('G', 'D'))]
    return bus(room(b, hall(1.0, 55), .28), -15, 2.6, 1.1)
@stem('town_hi', 8, q=5)
def _(r):
    """Hot: the zither is being hit with sticks, the chime in sixteenths, and somebody is running a stick along the railings."""
    b = buf(8); fig = ('G5', 'D5', 'G5', 'D6', 'G5', 'D5', 'Eb5', 'D5')
    for bar in range(8):
        up = (0, 0, 0, 0, 1, 1, 3, -1)[bar]
        for s in range(16): put(b, zither(r, near(hz(fig[s % 8]) * cents(100 * up if s % 8 in (3, 6) else 0)), .30, .95 if s in (0, 3, 6, 8, 11, 14) else .5), bar * 4 + s / 4, .22, -.45 if s % 2 else .45, r, .002); put(b, shaker(r, (1, .3, .5, .8, .3, .5, .9, .3)[s % 8], .06), bar * 4 + s / 4, .26, .3 if s % 2 else -.3, r, .002)
        for s in (4, 12): put(b, chain(r, .8), bar * 4 + s / 4, .13, -.2, r)
        for s in (3, 6, 11, 14): put(b, taiko(r, 132, r.uniform(.45, .7), .42, .42), bar * 4 + s / 4, .28, r.uniform(-.8, .8), r)
        if bar % 2: [put(b, plank(r, .12, 760 + 30 * k, .02, .0003), bar * 4 + 3 + k / 10, .10, -.7 + .14 * k, r, .002) for k in range(10)]
    return bus(room(b, hall(.7, 56), .16), -14, 3, 1.3)
@stem('town_stinger', 2, cue=True)
def _(r): b = np.zeros((2, N(5.5))); add(b, boomdrum(r), 0, .85); add(b, ensemble(r, 52, 1, 4), 0, .75); add(b, stereo(door(r, 1)), 0, .5); add(b, stereo(zither(r, 'G5', 4, 1), -.25), 0, .40); add(b, stereo(zither(r, 'D5', 4, 1), .25), BEAT * .75, .44); add(b, brass(r, ['C2', 'G2', 'D3', 'Ab3'], 2.0, .03, 1.2, 1, 3, rasp=1.2), 0, .55); add(b, harmonium(r, ['C4', 'D4', 'G4'], 2.4, .8, .02, 1.2), 0, .20); [add(b, stereo(shutter(r, .8, 400 + 30 * k), -.6 + .3 * k), .42 + .07 * k, .22) for k in range(5)]; w = conv(b, hall(1.2, 57))[:, :b.shape[1]]; x = b + .32 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.4), 1), -1)

# ── The Paymaster ────────────────────────────────────────────────────────────
@stem('pay1_drums', 8, q=5)
def _(r):
    """Four feet, and the fourth one late: 1, 2, 3 and, a sixteenth behind where it should be, 4. The counter runs in tens over the top, so it only agrees with the
    walk every five bars, and is cut off at eight."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1), (4, .85), (8, .95), (13, .9)): put(b, walk(r, v), bar * 4 + s / 4, .52, -.15 if s % 8 else .15, r, .002)
        put(b, boomdrum(r, .9), bar * 4, .40, 0, r); [put(b, door(r, .9), bar * 4 + q + .5, .24, .2, r) for q in (0, 1, 2)]
        for s in (2, 6, 7, 10, 11, 15): put(b, frame(r, .6, 108), bar * 4 + s / 4, .28, .5 if s % 2 else -.5, r, .003)
        put(b, steam(r, .5, .8), bar * 4 + 3.25, .16)
        if bar % 4 == 3: [put(b, ensemble(r, 66 + 4 * k, .5 + .07 * k, 2), bar * 4 + 2 + k / 4, .28, 0, r) for k in range(5)]
    for k in range(128): put(b, count(r, k, .9 if k % 10 == 0 else .4), k / 4, .085, .45, None)
    return bus(room(b, hall(.9, 58), .18), -13, 3.4, 1.4)
P1R = ('C', 'C', 'Db', 'C', 'Ab', 'G', 'C', 'G')
@stem('pay1_low', 8, q=7)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(P1R):
        nt = {'C': 'C1', 'Db': 'Db1', 'Ab': 'Ab1', 'G': 'G1'}[ro]
        for s, d, v in ((0, .9, 1.), (4, .5, .8), (6, .4, .7), (8, .9, .95), (11, .4, .7), (13, .7, 1.)): put_m(dry, bassnote(r, near(hz(nt) * (2 if hz(nt) < 36 else 1)), d * BEAT, v, False), bar * 4 + s / 4); put_m(sub, sine(hz(nt) * (2 if hz(nt) < 36 else 1), d * BEAT) * curve(d * BEAT, (0, 0), (.006, 1), (d * BEAT * .8, .8), (d * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 9, 2100), dry), 110, 2, True)) * .14; b[1] += unit(hp(lap(lambda v: amp(v, 8, 2500), np.roll(dry, N(.0117))), 110, 2, True)) * .14; b += unit(lap(lambda v: amp(v, 4, 1300), dry)) * .10; return bus(room(b + unit(lp(sub, 150, 2, True)) * .13, hall(.6), .07), -13, 3.5, 1.2)
@stem('pay1_top', q=6)
def _(r):
    """Payment is due (G D), payment is overdue (Ab D), payment will be taken (G D, D G, down where the vault is)."""
    b = buf(16); D = dict(C=('C3', 'G3', 'D4'), Db=('Db3', 'Ab3', 'D4'), Ab=('Ab2', 'Eb3', 'D4'), G=('G2', 'D3', 'C4'))
    for bar in range(16): ro = P1R[bar % 8]; put(b, harmonium(r, D[ro], BAR * .96, .9, .02, .08, .05, 2600), bar * 4, .28); put(b, strings(r, ['Ab4' if ro == 'Db' else 'G4'], BAR + .1, .2, .2, .55, 8 / BEAT, 5, 5400), bar * 4, .14)
    for st, ns, oc, L in ((0, ('G', 'D'), ('2', '3'), 2), (8, ('Ab', 'D'), ('2', '3'), 2), (16, ('G', 'D', 'D', 'G'), ('1', '2'), 2), (32, ('G', 'D'), ('2', '3', '4'), 2), (40, ('Ab', 'D'), ('2', '3', '4'), 2), (48, ('G', 'D', 'D', 'G'), ('1', '2', '3'), 2)):
        for k, nt in enumerate(ns): last = k == len(ns) - 1; put(b, brass(r, [nt + o for o in oc], (L * .96 if not last else L * 2.4) * BEAT, .025, .2, .98, 4, rasp=1.4), st + L * k, .46, 0, r, .003); put(b, zither(r, nt + '5', 3, .9), st + L * k, .20, -.3, r, .003)
    for st in (28, 60): put(b, till(r), st, .10, .3, None)
    return bus(room(b, hall(1.1, 59), .28), -15, 2.9, 1.15)
@stem('pay2_drums', 8, q=5)
def _(r):
    """Above you: the walk has gone up on the roof, so the low drums are hollow and off the ground, and the ropeway's 3 + 3 + 2 is being pulled out from under it."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1.), (3, .8), (6, .95), (8, .7), (11, .85), (14, .9)): put(b, ensemble(r, 72 if s in (3, 11) else 60, v, 3), bar * 4 + s / 4, .44, 0, r, .003); put(b, shutter(r, .8, 340 + 24 * s), bar * 4 + s / 4, .26, -.6 + s * .085, r, .003)
        for s in range(16): put(b, taiko(r, 124, (.8, .3, .4, .7, .3, .4, .8, .3)[s % 8], .42, .42), bar * 4 + s / 4, .26, .6 * math.sin(s * 2.3), r, .002)
        put(b, boomdrum(r, .9), bar * 4, .42, 0, r); put(b, door(r, 1), bar * 4 + 2, .42, 0, r); put(b, hammer(r, .7, 262, .5, .9), bar * 4 + 2.75, .20, .4, r)
        if bar % 2: put(b, whoosh(r, 1.5 * BEAT, 200, 1900, .8, 1.1, 2), bar * 4 + 2.5, .20, -.4)
        if bar % 4 == 3: [put(b, taiko(r, 150 - 12 * k, .5 + .08 * k, .5, .5), bar * 4 + 3 + k / 6, .34, -.7 + .28 * k, r) for k in range(6)]
    return bus(room(b, hall(.9, 60), .2), -13, 3.4, 1.45)
P2R = ('C2', 'Db2', 'D2', 'Eb2', 'C2', 'Db2', 'D2', 'G1')
@stem('pay2_low', 8, q=7)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, nt in enumerate(P2R):
        for s, d, v in ((0, .7, 1.), (3, .6, .85), (6, .45, .95), (8, .6, .8), (11, .6, .85), (14, .45, .95)): put_m(dry, bassnote(r, nt, d * BEAT, v, False), bar * 4 + s / 4); put_m(sub, sine(hz(nt), d * BEAT) * curve(d * BEAT, (0, 0), (.006, 1), (d * BEAT * .8, .8), (d * BEAT, 0)), bar * 4 + s / 4); put(b, pizz(r, near(hz(nt) * 2), v, .4), bar * 4 + s / 4, .13, .2, r, .003)
    b[0] += unit(hp(lap(lambda v: amp(v, 11, 2200), dry), 110, 2, True)) * .14; b[1] += unit(hp(lap(lambda v: amp(v, 10, 2600), np.roll(dry, N(.0119))), 110, 2, True)) * .14; b += unit(lap(lambda v: amp(v, 4, 1300), dry)) * .10; return bus(room(b + unit(lp(sub, 160, 2, True)) * .13, hall(.6), .07), -13, 3.5, 1.2)
@stem('pay2_top', q=6)
def _(r):
    """Deductions at source: a zither line that loses one note every time it comes round (8, 7, 6, 5), over strings going up the cable and a chime torn in half."""
    b = buf(16); line = ('G5', 'D5', 'Eb5', 'C5', 'G5', 'D5', 'Ab5', 'G5')
    for k in range(4):
        n = 8 - k; j = 0
        for s in range(0, 64, 2):
            if j % 8 < n: put(b, zither(r, line[j % 8], .6, .9 if j % 8 == 0 else .6), k * 16 + s / 4, .24, -.4 if j % 2 else .4, r, .003)
            j += 1
    for bar in range(16): ro = hz(P2R[bar % 8]) * (2 if hz(P2R[bar % 8]) < 55 else 1); put(b, strings(r, [near(ro * 8), near(ro * 8 * cents(100))] if bar % 4 == 3 else [near(ro * 8), near(ro * 6)], BAR + .1, .15, .2, .75, 8 / BEAT, 6, 6400), bar * 4, .17); put(b, harmonium(r, [near(ro * 2), near(ro * 3)], BAR * .95, .8, .03, .1, .06, 2200), bar * 4, .20)
    for st in (4, 20, 36, 52): put(b, brass(r, ['G2', 'G3'], 1.9 * BEAT, .02, .1, 1, 4, rasp=1.5), st, .46, -.1, r, .003); put(b, brass(r, ['D2', 'D3'] if st < 36 else ['Db2', 'Db3'], 5.0 * BEAT, .02, .8, 1, 4, rasp=1.6), st + 2, .46, .1, r, .003)
    for bar in (7, 15): t = T(BAR); s = np.stack([bowed(.35 + .4 * t / BAR, 290 * np.sin(np.pi * t / BAR) ** 1.3, (np.array([392, 588, 1175, 1568, 2350.]) * k, np.array([1, .8, .7, .5, .3]), np.array([.7, .5, .4, .3, .2])), r, 3, .3) for k in (1, 1.007)]); put(b, unit(s) * .045, bar * 4)
    return bus(room(b, hall(1.2, 61), .30), -15, 2.8, 1.15)
@stem('pay3_drums', 8, q=5)
def _(r):
    """Lame. The third foot drags and the fourth does not come; what fills the hole is steam. Over it the drum pays out at full speed."""
    b = buf(8)
    for bar in range(8):
        for s, v in ((0, 1), (4, .9), (7, .6)): put(b, walk(r, v), bar * 4 + s / 4, .50, 0, r, .002)
        put(b, scr_(r), bar * 4 + 1.75, .16, .2); put(b, steam(r, .9, 1, 250, 4600), bar * 4 + 3, .24)
        for q in range(4): put(b, thump(.32, 112, 39, .022, .07, 1, 2), bar * 4 + q, .40, 0, r, .001)
        for s in range(16): put(b, frame(r, (1, .4, .55, .75)[s % 4] * .85, 112 if s % 4 else 82), bar * 4 + s / 4, .32, .6 * math.sin(s * 1.9), r, .002); put(b, count(r, bar * 16 + s, .8 if s % 4 == 0 else .5), bar * 4 + s / 4, .10, -.4 if s % 2 else .4, None)
        for s in (4, 12): put(b, door(r, 1), bar * 4 + s / 4, .44, 0, r, .002); put(b, chain(r, 1), bar * 4 + s / 4, .15, -.3, r)
        for s in (10, 11, 14): put(b, ensemble(r, 58, 1, 3), bar * 4 + s / 4, .36, 0, r, .002)
        if bar % 4 == 0: put(b, hp(burst(r, 3.0, [(400, 1.2, -8), (1500, 1.8, -3), (5000, 2.2, -1), (11000, 1.6, -4)], .002, 2), 700), bar * 4, .12); put(b, boomdrum(r, .9), bar * 4, .42)
        if bar % 4 == 3: [put(b, ensemble(r, 62 + 5 * k, .55 + .07 * k, 2), bar * 4 + 2.5 + k / 4, .32, 0, r) for k in range(6)]
    return bus(room(b, hall(.9, 62), .17), -12, 4, 1.6)
def scr_(r): return bp(white(.5, r), 250, 2200) * curve(.5, (0, 0), (.1, 1), (.42, .8), (.5, 0)) * (.6 + .4 * np.abs(wander(.5, 40, r)))
P3R = ('C', 'C', 'Ab', 'Bb', 'C', 'C', 'Db', 'G')
@stem('pay3_bass', 8, q=7)
def _(r):
    b = buf(8); dry = np.zeros(b.shape[-1]); sub = np.zeros(b.shape[-1])
    for bar, ro in enumerate(P3R):
        nt = LOW[ro]
        for s in range(16): o = s in (0, 4, 7, 10, 14); put_m(dry, bassnote(r, nt, .22 * BEAT + (.15 if o else 0), 1. if o else .68, not o), bar * 4 + s / 4 + r.normal(0, .002)); put_m(sub, sine(hz(nt), .22 * BEAT) * curve(.22 * BEAT, (0, 0), (.005, 1), (.09, .8), (.22 * BEAT, 0)), bar * 4 + s / 4)
    b[0] += unit(hp(lap(lambda v: amp(v, 13, 2300), dry), 110, 2, True)) * .15; b[1] += unit(hp(lap(lambda v: amp(v, 12, 2750), np.roll(dry, N(.0119))), 110, 2, True)) * .15; b += unit(lap(lambda v: amp(v, 5, 1400), dry)) * .11; return bus(room(b + unit(lp(sub, 160, 2, True)) * .12, hall(.5), .05), -12, 4, 1.25)
@stem('pay3_top', q=6)
def _(r):
    """Final notice, three times, a step higher each time; and in the last four bars, very high and only just there, the G tries G sharp."""
    b = buf(16); CH4 = dict(C=('C3', 'G3', 'Eb4'), Ab=('Ab2', 'Eb3', 'C4'), Bb=('Bb2', 'F3', 'D4'), Db=('Db3', 'Ab3', 'F4'), G=('G2', 'D3', 'B3'))
    for bar in range(16):
        c = CH4[P3R[bar % 8]]; put(b, choir(r, [*c[1:], c[0][:-1] + '4'], BAR * 1.02, 'a', .06, .25, .8), bar * 4, .25); put(b, harmonium(r, c, BAR * .97, .9, .02, .06, .05, 3000), bar * 4, .20); put(b, strings(r, [near(hz(c[2]) * 2), near(hz(c[1]) * 4)], BAR + .1, .1, .15, .8, 8 / BEAT, 6, 6800), bar * 4, .18)
    for st, up in ((0, 0), (16, 1), (32, 3)):
        for k, nt in enumerate(('G', 'D', 'G', 'D')): put(b, brass(r, [near(hz(nt + o) * cents(100 * up)) for o in ('1', '2', '3')], (1.45 if k < 3 else 5) * BEAT, .025, .2, 1, 4, rasp=1.5), st + (0, 1.5, 3, 4)[k], .48, 0, r, .002); put(b, zither(r, near(hz(nt + '5') * cents(100 * up)), 2.5, 1), st + (0, 1.5, 3, 4)[k], .20, .3, r, .002)
    for k, nt in enumerate(('C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G')): put(b, brass(r, [nt + '2', nt + '3'], 1.9 * BEAT, .03, .1, .8 + .025 * k, 4, rasp=1.4), 48 + 2 * k, .42, 0, r, .002)
    put(b, strings(r, ['G5'], 2 * BAR + .3, .8, .3, .8, 0, 7, 7000), 48, .20); put(b, strings(r, ['G#5'], 2 * BAR, .4, .3, .9, 0, 7, 7400), 56, .22)
    return bus(room(b, hall(1.2, 63), .30), -14, 3, 1.2)

# ── The whistle ──────────────────────────────────────────────────────────────
@stem('whistle', q=6)
def _(r):
    """E major, at last, and almost nothing else. The works whistle takes the first ten seconds, so for four bars this is only the floor under it: basses, a held
    choir on E and B, no third (the whistle has it). When the whistle lets go the strings have the G sharp and keep it; the harmonium joins, in tune; the chime
    comes back on the zither as G#, E, then B, E; the shutters go up in time with each other; the last bars walk F#m, A, B to where `victory` starts."""
    b = buf(16); H = [(0, 2, ('E2', 'B2', 'E3')), (2, 2, ('E2', 'B2', 'F#3')), (4, 2, ('E2', 'B2', 'G#3')), (6, 2, ('C#3', 'G#3', 'E4')), (8, 2, ('A2', 'E3', 'C#4')), (10, 2, ('E2', 'B2', 'G#3')), (12, 1, ('F#2', 'C#3', 'A3')), (13, 1, ('A2', 'E3', 'C#4')), (14, 2, ('B2', 'F#3', 'D#4'))]
    for bar, L, c in H:
        v = .45 + .035 * bar; put(b, strings(r, list(c), L * BAR + 1.6, 1.0, 1.6, min(.95, v), 0, 8, 1900 + 230 * bar), bar * 4, .34); put(b, choir(r, [c[1], c[0][:-1] + '4'] if bar < 4 else [c[1], c[2]], L * BAR + 1.2, 'o' if bar < 6 else 'a', .9, 1.2, min(.9, v)), bar * 4, .20); put(b, brass(r, [near(hz(c[0]) / 2) if hz(c[0]) > 95 else c[0], c[0], c[1]], L * BAR + .8, .6, 1.0, .40 + .025 * bar, 4, rasp=.7), bar * 4, .24)
        if bar >= 4: put(b, harmonium(r, c, L * BAR + .3, .7, .3, .5, .04, 3000), bar * 4, .20)
    put(b, strings(r, ['G#4', 'G#5'], 4 * BAR + 1, 2.0, 1.8, .7, 0, 8, 6200), 14, .22); put(b, strings(r, ['B4', 'E5'], 4 * BAR + 1, 1.2, 1.6, .75, 0, 8, 6500), 32, .20); put(b, strings(r, ['A4', 'E5'], BAR * 2 + .6, .8, .8, .8, 0, 8, 6800), 48, .20); put(b, strings(r, ['F#5', 'B5'], 2 * BAR + .4, .8, .8, .85, 0, 8, 7200), 56, .20)
    for bt, nt, v in ((18, 'G#5', .9), (19, 'E5', .9), (22, 'B5', .8), (23, 'E5', .8), (26, 'G#5', .8), (27, 'C#5', .7), (30, 'E5', .6), (31, 'B4', .6), (34, 'C#5', .7), (35, 'E5', .75), (36, 'A5', .85), (38, 'G#5', .7), (39, 'E5', .7), (42, 'G#5', .9), (43, 'E5', .9), (44.5, 'F#5', .6), (45, 'G#5', .7), (46, 'B5', .85), (49, 'C#5', .7), (50, 'F#5', .8), (53, 'E5', .7), (54, 'A5', .85), (57, 'F#5', .8), (58, 'B5', .9), (60, 'D#5', .7), (61, 'F#5', .7), (62, 'B5', .8)): put(b, zither(r, nt, 3.6, v), bt, .26, .3 * math.sin(bt), r, .010)
    for bar in range(4, 16):
        put(b, ensemble(r, 50, .4 + .035 * (bar - 4), 3), bar * 4, .40, 0, r); bar > 6 and put(b, ensemble(r, 50, .3 + .035 * (bar - 4), 3), bar * 4 + 2.5, .32, 0, r)
        if bar >= 8: [put(b, shutter(r, .5 + .03 * bar, 400 + 25 * ((s + bar) % 5)), bar * 4 + s / 4, .13, -.7 + s * .1, r, .008) for s in (0, 3, 6, 8, 11, 14)]
    put(b, boomdrum(r, .9), 0, .55); put(b, boomdrum(r, .8), 32, .50); put(b, hp(burst(r, 3.2, [(400, 1.2, -8), (1500, 1.9, -3), (5000, 2.4, -1), (11000, 1.7, -4)], .01, 2), 700), 32, .08)
    return bus(room(b, hall(1.7, 64), .48), -17, 2.2)

TONE.update({  # daylight: drier and nearer than the yard, warm at 250 to 500 where reeds and wood live, little sub until the Paymaster stands up
    'curfew': (-16, -6, 0, 0, -3, -6, -12, -21, -33), 'town_air': (-3, 0, -2, -6, -12, -18, -26, -35, -48), 'town_reed': (-18, -8, -1, 0, -1, -6, -12, -21, -33), 'town_knock': (-4, 0, -2, -4, -6, -9, -14, -21, -30),
    'town_drums': (-2, 0, -2, -4, -6, -8, -11, -16, -25), 'town_bass': (-1, 0, -2, -4, -6, -10, -17, -30, -45), 'town_brass': (-6, -1, 0, 0, -3, -6, -11, -20, -32), 'town_hi': (-12, -4, -1, 0, -1, -2, -4, -8, -15),
    'pay1_drums': (0, 0, -3, -5, -8, -10, -11, -14, -23), 'pay1_low': (0, 0, -2, -5, -8, -11, -17, -29, -44), 'pay1_top': (-5, 0, 0, -1, -3, -6, -11, -19, -31),
    'pay2_drums': (-1, 0, -2, -4, -6, -8, -10, -15, -23), 'pay2_low': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'pay2_top': (-7, -1, 0, 0, -2, -5, -9, -17, -28),
    'pay3_drums': (0, 0, -3, -5, -7, -8, -9, -11, -18), 'pay3_bass': (0, 0, -2, -5, -7, -10, -15, -28, -42), 'pay3_top': (-6, -1, 0, 0, -1, -5, -10, -18, -28), 'whistle': (-6, -1, 0, -1, -4, -8, -13, -21, -32),
})
PUSH.update(town_knock=5.0, town_drums=7.0, town_hi=5.0, pay1_drums=6.5, pay2_drums=6.5, pay3_drums=6.5)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD4 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
