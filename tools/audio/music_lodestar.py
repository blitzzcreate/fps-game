"""The score of part twelve: adrift, the Lodestar, the Lift, and what is left when it lets go. Same grid as music.py (96 BPM, whole bars).  python music_lodestar.py [stem ...] [--jobs 2]

It is all in six-eight. A beat of the game is a dotted crotchet, so nobody has to change step; a bar of the game is two of theirs, and every beat is three quavers (`Q`). There is one tune (`TUNE`), sixteen bars of it, a forebitter in G, and it has an F natural in the fourteenth bar that a schoolmaster would have corrected.
A concertina plays it when nobody shoots. When somebody does it is played by a ship's band, in the minor, because the mains have got into it: her dynamo runs slow and the whole ship hums a G that is a little flat (`mains12`, 97 Hz), and everybody plays over it at the right pitch and it never quite fits. The hum is a stem of its own and is there in every state until the end.
For the Lift it is a capstan song (`CAP`): a line for one, a line for the others, round and round, with the pawls falling. In the first phase there is only one man singing and a concertina answers him; in the second somebody else has come up on deck and answers; in the third all of them are there. That is a layer each (`lf_voice1`, `2`, `3`), and nobody goes away again.
`letgo` has no hum, no band and no chord in it. A buoy's bell, when the sea likes; the tune, in the major, by one concertina; and once more, whistled."""
import sys
from multiprocessing import Pool
import instruments, music, music_minster
from music_minster import *
from sfx_lodestar import HUM, brass_, teak, gripped, contactor_, steel, magnet, bosun, BUOY
from sfx_lift import pawl_, pot

OLD12 = set(STEMS)
Q = 1 / 3
instruments.VOWEL.update(e=((480, 1), (1750, .5), (2500, .3)), i=((300, 1), (2100, .4), (2900, .25)))
"""(quaver, note, quavers); in the major. The minor is the same with a B flat and an F."""
TUNE = ((0, 'G4', 2), (2, 'A4', 1), (3, 'B4', 2), (5, 'G4', 1), (6, 'D5', 3), (9, 'B4', 2), (11, 'A4', 1), (12, 'B4', 2), (14, 'G4', 1), (15, 'E4', 2), (17, 'F#4', 1), (18, 'G4', 3), (21, 'D4', 3), (24, 'G4', 2), (26, 'A4', 1), (27, 'B4', 2), (29, 'D5', 1), (30, 'E5', 3), (33, 'D5', 2), (35, 'B4', 1), (36, 'A4', 2), (38, 'B4', 1), (39, 'C5', 2), (41, 'A4', 1), (42, 'A4', 3), (45, 'F#4', 3),
        (48, 'E5', 2), (50, 'E5', 1), (51, 'G5', 2), (53, 'E5', 1), (54, 'D5', 3), (57, 'B4', 3), (60, 'C5', 2), (62, 'B4', 1), (63, 'A4', 2), (65, 'B4', 1), (66, 'C5', 3), (69, 'A4', 3), (72, 'B4', 2), (74, 'A4', 1), (75, 'G4', 2), (77, 'A4', 1), (78, 'B4', 2), (80, 'D5', 1), (81, 'F5', 3), (84, 'E5', 2), (86, 'D5', 1), (87, 'B4', 2), (89, 'A4', 1), (90, 'G4', 5), (95, 'D4', 1))
def minor(nt): return {'B': 'Bb'}.get(nt[0], nt[0]) + nt[-1] if nt[0] in 'BF' else nt
"""One chord for each of their bars: bass, and two in the middle."""
CHM = {'Gm': ('G1', 'D3', 'Bb3'), 'C': ('C2', 'E3', 'G3'), 'F': ('F1', 'C3', 'A3'), 'Dm': ('D2', 'A2', 'F3'), 'Bb': ('Bb1', 'F3', 'D4')}
HMIN = ('Gm', 'Gm', 'C', 'Gm', 'Gm', 'C', 'F', 'Dm', 'C', 'Gm', 'F', 'Dm', 'Gm', 'Bb', 'C', 'Gm')
"""The capstan song. Two of their bars for one man, two for everybody."""
CAP = ((0, 'D4', 2), (2, 'D4', 1), (3, 'G4', 2), (5, 'A4', 1), (6, 'Bb4', 3), (9, 'A4', 2), (11, 'G4', 1), (12, 'F4', 3), (15, 'D4', 3), (18, 'F4', 2), (20, 'G4', 1), (21, 'A4', 3), (24, 'D4', 2), (26, 'D4', 1), (27, 'G4', 2), (29, 'A4', 1), (30, 'Bb4', 2), (32, 'C5', 1), (33, 'D5', 3), (36, 'C5', 3), (39, 'A4', 3), (42, 'G4', 6),
       (48, 'D5', 2), (50, 'D5', 1), (51, 'D5', 2), (53, 'C5', 1), (54, 'Bb4', 3), (57, 'G4', 3), (60, 'C5', 2), (62, 'Bb4', 1), (63, 'A4', 2), (65, 'F4', 1), (66, 'A4', 6), (72, 'D4', 2), (74, 'D4', 1), (75, 'G4', 2), (77, 'A4', 1), (78, 'Bb4', 2), (80, 'A4', 1), (81, 'G4', 3), (84, 'F4', 3), (87, 'A4', 3), (90, 'G4', 6))
HCAP = ('Gm', 'Gm', 'F', 'Dm', 'Gm', 'Bb', 'F', 'Gm', 'Gm', 'Gm', 'F', 'Dm', 'Gm', 'Gm', 'F', 'Gm')
ONE = [n for n in CAP if n[0] // 12 % 2 == 0]; ALL = [n for n in CAP if n[0] // 12 % 2]
SAY = 'aoeaouaeio'

# ── The ship's band ──────────────────────────────────────────────────────────
def tina(r, notes, dur, vel=.8, att=.014, rel=.045, off=0.0):
    """A concertina: small steel reeds behind small brass buttons. It speaks at once, it leans on the front of the note, and it has an elbow in it. off: cents."""
    n = N(dur); t = T(dur); e = smooth(curve(dur, (0, 0), (att, 1), (att + .09, .80), (max(dur - rel, att + .10), .84), (dur, 0)), .004) * (1 + .05 * wander(dur, 5, r)); out = np.zeros((2, n))
    for k, nt in enumerate(notes):
        f = hz(nt) * cents(off + r.normal(0, 1.5)) * (1 - .006 * np.exp(-t / .018)) * (1 + .0010 * wander(dur, 6, r)); x = pulse(f, width=.17) + .30 * saw(f * 2.003) + .16 * pulse(f * 3, width=.3); x = peak(peak(peak(x, 780, 4, 1.2), 1650, 5, 1.4), 3100, 4, 1.5); out += stereo(lp(hp(x, 170), 6500), r.uniform(-.25, .25)) * (300 / (300 + hz(nt))) ** .3
    add(out, stereo(norm(modal(.04, [1900 * r.uniform(.95, 1.05), 3300], [1, .5], [.008, .005], .4), 0)), 0, .07 * np.abs(out).max()); return norm(out * e, -3) * vel
def fiddle(r, nt, dur, vel=.8): return strings(r, [nt], dur, .022, .05, vel, 0, 2, 7600)
def penny_(r, nt, dur, vel=.7):
    """A tin whistle, two octaves over everybody."""
    n = N(dur); t = T(dur); f = hz(nt) * (1 + .012 * np.exp(-t / .02)) * (1 + .004 * np.sin(phase(np.full(n, 5.6))) * np.clip((t - .15) / .2, 0, 1)); e = smooth(curve(dur, (0, 0), (.012, 1), (.05, .8), (max(dur - .03, .06), .85), (dur, 0)), .004); return norm((np.sin(phase(f)) + .16 * np.sin(phase(f * 2)) + .05 * np.sin(phase(f * 3)) + .10 * unit(svf(white(dur, r), np.minimum(f, 9000), 7, 'bp'))) * e, 0) * vel
def lips(r, nt, dur, vel=.7):
    """Somebody whistling, with their hands in a bowl of eggs."""
    n = N(dur); t = T(dur); f = hz(nt) * (1 - .035 * np.exp(-t / .035)) * (1 + .0065 * np.sin(phase(np.full(n, 5.1) * (1 + .05 * wander(dur, 2, r)))) * np.clip((t - .20) / .3, 0, 1) + .002 * wander(dur, 4, r)); e = smooth(curve(dur, (0, 0), (.035, .85), (.12, 1), (max(dur - .07, .13), .8), (dur, 0)), .012); return norm((np.sin(phase(f)) + .035 * np.sin(phase(f * 2)) + .13 * unit(svf(white(dur, r), np.minimum(f * 1.02, 9000), 14, 'bp')) + .03 * unit(hp(white(dur, r), 2500))) * e, 0) * vel
def bones(r, v=.8, f=1450): return norm(mix((clack(r, f * r.uniform(.94, 1.06), .018, .0003, 420, .6, .10, .07, 2), 1), (plank(r, .09, 620, .018, .0003), .6)), 0) * v
def plank(*a, **k): from sfx_yard import plank as p; return p(*a, **k)
def tuba(r, nt, dur, vel=.8): return brass(r, [nt], dur, .025, .07, vel, 2, rasp=.8)
def stamp12(r, v=1.0):
    """Eight pairs of boots, one of them late, on teak."""
    x = np.zeros((2, N(.5))); [add(x, stereo(teak(r, .3, 150 * r.uniform(.9, 1.1)), r.uniform(-.7, .7)), max(0, r.normal(.012, .010)) if k else 0, .5) for k in range(6)]; add(x, stereo(thump(.45, 104, 46, .022, .08)), 0, .7); return norm(x, 0) * v
def man(r, nt, dur, vel, vowel, n=1): return norm(peak(choir(r, [nt], dur, vowel, .028, .06, 1, n), 2700, 5, 1.2), -3) * vel
def mains12(b, r, g=1.0, ks=((1, .45), (2, 1), (4, .55), (6, .34), (8, .24), (10, .12), (12, .16), (16, .07)), swell=.30):
    d = b.shape[-1] / SR; p = ptone(np.full(b.shape[-1], HUM / 2))
    for c in range(2): b[c] += unit(sum(np.sin(p * k + r.uniform(0, 6)) * a * (1 + swell * wander(d, .22, r, True) * (k > 2)) for k, a in ks)) * .12 * g
    return b
def play(b, r, start, voice, g, pan=0.0, notes=TUNE, shift=0, k=1.0, flat=False, leg=.90, only=None):
    """notes: quavers from `start` (in beats). k: how much slower than written."""
    for t, nt, L in notes:
        if only is not None and not only(t): continue
        nt = minor(nt) if flat else nt; put(b, voice(up(nt, shift), L * Q * k * BEAT * (leg if L < 3 else .95)), start + t * Q * k, g, pan, r, .004)
def oom(b, r, H, g=.3, bars=8, voice=None, bass=None, lift=1):
    """Oom, pa-pa: the bass on the beat, the others on the two quavers behind it."""
    for j in range(bars * 2):
        c = CHM[H[j % 16]]; o = j * 2
        for h in (0, 1): nt = c[0] if h == 0 else up(c[0], 1) if j % 2 else {'G1': 'D2', 'C2': 'G1', 'F1': 'C2', 'D2': 'A1', 'Bb1': 'F2'}[c[0]]; bass and put(b, bass(nt, .26), o + h, g * 1.25, -.1, r, .003); [put(b, voice([up(c[1], lift), up(c[2], lift)], .13), o + h + q * Q, g * v, .2, r, .003) for q, v in ((1, .75), (2, 1))]
TRI = lambda *p: tuple((4 * q * Q, d, v) for q, d, v in p)
"""A quaver swings a little: the second of three is late and light."""
def jigdrum(b, r, bar, f, v=1.0, g=.4):
    for q, a in enumerate((1, .35, .6, .85, .35, .65, .95, .35, .6, .85, .45, .75)): put(b, taiko(r, f * (1 if q % 3 == 0 else 1.35), a * v, .6, .6), bar * 4 + q * Q + (.02 if q % 3 == 1 else 0), g, .25 * (-1) ** q, r, .004)

# ── Out there ────────────────────────────────────────────────────────────────
@stem('adrift', 32, q=7)
def _(r):
    """Early, and nothing where there should be something. A concertina has the tune, at half its pace, by itself; at the end of every line it waits for a bell, and there is no bell. And something has happened to north: each line is a little further round than the last, a few cents, a quarter of a tone, by the third one it is in A flat and has not noticed. In the seventeenth bar, from the
    edge of the world, comes the hum; and the concertina is pulled down on to it like everything else. Then there is a band, a long way off, and it is having a very good time; and then it is not such a long way off."""
    b = buf(32); drift = (0, 18, 55, 100)
    for t, nt, L in TUNE[:47]:
        ln = t // 24; q = t * Q * 2; put(b, tina(r, [nt], L * Q * 2 * BEAT * (.92 if L < 3 else .80), .78, .03, .09, drift[ln] + (t % 24) * .8), q, .30, -.12, r, .010)
    for q, nt, off in ((0, 'G3', 0), (16, 'G3', 18), (32, 'C4', 55), (48, 'G3', 100)): put(b, tina(r, [nt, up(nt, 0)[0] + '3' if nt != 'C4' else 'G3'][:2], 6 * BEAT, .5, .5, 1.6, off), q, .12, .2, r)
    S = 64; m = buf(32); mains12(m, r, 1); g = curve(32 * BAR, (0, 0), (15.4 * BAR, 0), (17.5 * BAR, .5), (24 * BAR, .9), (31.6 * BAR, 1), (32 * BAR, 0)); b += m * g * .75
    x = np.zeros((2, N(2.6 * BEAT))); u = T(2.6 * BEAT) / (2.6 * BEAT); f = hz('Ab4') * 2 ** (-(np.clip(u * 1.6, 0, 1) ** 1.5) * (100 + 17.5) / 1200); y = pulse(f, width=.17) + .3 * saw(f * 2); y = peak(peak(lp(hp(y, 170), 5200), 780, 4, 1.2), 1650, 5, 1.4) * curve(2.6 * BEAT, (0, 0), (.05, 1), (2.1 * BEAT, .8), (2.6 * BEAT, 0)); put(b, stereo(norm(y, -3), -.12), 61.5, .24)
    far = buf(32)
    for st, v in ((S + 4, .75), (S + 36 - 4, 1.8)):
        play(far, r, st, lambda nt, d: tina(r, [nt, up(nt, -1)], d, .85), .30 * v, -.2, flat=True); play(far, r, st, lambda nt, d: fiddle(r, nt, d, .8), .22 * v, .3, flat=True)
        for bar in range(7 if st > S + 8 else 8):
            jigdrum(far, r, st / 4 + bar, 92, .8, .30 * v); [put(far, stamp12(r, .8), st + bar * 4 + k, .26 * v, 0, r) for k in range(4)]
            for h in (0, 1): c = CHM[HMIN[(bar * 2 + h) % 16]]; put(far, tuba(r, c[0], .30, .8), st + bar * 4 + 2 * h, .34 * v); put(far, tuba(r, {'G1': 'D2', 'C2': 'G1', 'F1': 'C2', 'D2': 'A1', 'Bb1': 'F2'}[c[0]], .24, .7), st + bar * 4 + 2 * h + 1, .28 * v)
    n = far.shape[-1]; far = svf(far, curve(32 * BAR, (0, 700), (17 * BAR, 700), (24 * BAR, 1500), (31 * BAR, 5200), (32 * BAR, 5200)), .7); b += far; [put(b, bosun(r, 1.4, 7, 12, .6), t, .05, p, r) for t, p in ((7.2, .6), (23.4, -.6), (39.2, .5), (55.4, -.5))]
    w = room(b, hall(2.4, 300), .42); return bus(w * curve(32 * BAR, (0, 0), (.02, 1), (31.3 * BAR, 1), (32 * BAR, .0)), -18, 2)

# ── Aboard ───────────────────────────────────────────────────────────────────
@stem('lod_hum', 8, q=6)
def _(r):
    """The ship. A flat G, all day, and the overtones of it coming up one after another to have a look. It is under everything that is played on board, a sixth of a semitone away from it."""
    b = mains12(buf(8), r, 1, swell=.55); d = 8 * BAR; b += np.stack([unit(lsvf(lnoise(d, band(200, 2600, -.4), r), HUM * 8, 14, 'bp')) * (.5 + .5 * wander(d, .3, r, True)) * .018 for _ in range(2)]); return bus(room(b, hall(1.4, 301), .16), -20, 1.6)
@stem('lod_tina', q=7)
def _(r):
    """Nobody shoots. The concertina is somewhere forward, not playing to anybody: the first two lines; four bars in which one hears that it is still being held; the last two lines; and then only its thumb, on G and D, thinking about breakfast."""
    b = buf(16)
    play(b, r, 0, lambda nt, d: tina(r, [nt], d, .80, .016, .06), .34, -.2, only=lambda t: t < 48); play(b, r, 48 * Q * 1 + 16 - 0, lambda nt, d: tina(r, [nt], d, .80, .016, .06), .34, -.2, only=lambda t: t >= 48)
    for o, c, L in ((16, ('G3', 'D4'), 6), (24, ('C4', 'G4'), 3), (28, ('D4', 'A4'), 3), (48, ('G3', 'D4'), 5), (54, ('G3', 'B3'), 3), (58, ('A3', 'D4'), 4)): put(b, tina(r, list(c), L * BEAT, .55, .30, .9), o, .17, .1, r, .02)
    for o, nt in ((52, 'G4'), (52.67, 'A4'), (53, 'B4'), (57, 'D5'), (57.67, 'B4'), (62, 'G4')): put(b, tina(r, [nt], .5, .5, .02, .12), o, .24, -.2, r, .02)
    return bus(room(b, hall(1.7, 302), .42), -18, 2)
@stem('lod_rope', 8, q=7)
def _(r):
    """What a ship does by itself, in tune by accident: a halyard on a brass pole, every five quavers; a shackle every seven; a block that squeaks a D; the pump. It takes eight bars until they meet."""
    b = buf(8)
    for f, step, off, p, a in ((783.99, 5, 0, .7, .8), (587.33, 7, 2, -.7, .7), (1174.7, 11, 4, .3, .4), (392.0, 12, 6, -.2, .6)):
        t = off
        while t < 95.5: put(b, brass_(r, f, .55, 1.2, .0006, a * r.uniform(.7, 1)), t * Q, .26, p, r, .010); t += step
    for t in (5.5, 13.4, 22.1, 29.3): put(b, bosun(r, .7, 14, 22, .7), t, .10, r.uniform(-.8, .8), r)
    for q in range(0, 32, 2): put(b, teak(r, .3, 120, .6), q, .16, 0, r, .006)
    return bus(room(b, hall(2.0, 303), .55), -18, 2)
@stem('lod_pulse', 8, q=7)
def _(r):
    """Somebody has been seen. A frame drum and a plucked bass, in six, quietly; bones."""
    b = buf(8)
    for bar in range(8):
        jigdrum(b, r, bar, 88, .7, .32)
        for h in (0, 1): c = CHM[HMIN[bar * 2 + h]]; [put(b, pizz(r, c[0] if q != 5 else up(c[0], 1), v, .7), bar * 4 + 2 * h + q * Q, .34, 0, r, .003) for q, v in ((0, 1), (3, .7), (5, .5))]
        for q in range(12): q % 3 != 1 and put(b, bones(r, (.8, 0, .45)[q % 3]), bar * 4 + q * Q, .11, .45, r, .003)
    return bus(room(b, hall(1.1, 304), .24), -20, 3.5, 1.6)

# ── Fights ───────────────────────────────────────────────────────────────────
@stem('lod_drums', 8, q=6)
def _(r):
    """All hands. Boots on every beat, big drums on the first and the third, a side drum that rolls in sixes, a plate for a cymbal; and every fourth bar everything that was hanging up comes down."""
    b = buf(8)
    for bar in range(8):
        for q in range(4): put(b, stamp12(r, (1, .75, .9, .75)[q]), bar * 4 + q, .36, 0, r, .003)
        for t, v in ((0, 1), (1 + 2 * Q, .6), (2, .85), (3 + Q, .55), (3 + 2 * Q, .7)): put(b, ensemble(r, 57, v, 3), bar * 4 + t, .46, 0, r, .003)
        for q in (1, 3): put(b, sidedrum(r, 1), bar * 4 + q, .46, .08, r, .002); put(b, gripped(r, 330, .3, .0006), bar * 4 + q, .20, -.25, r, .002)
        for q in range(12): put(b, sidedrum(r, (.42, .16, .32)[q % 3]), bar * 4 + q * Q, .30, .12, r, .003); q % 3 != 1 and put(b, bones(r, (1, 0, .6)[q % 3]), bar * 4 + q * Q, .16, -.4, r, .003)
        if bar % 4 == 0: put(b, boomdrum(r, .85), bar * 4, .28, 0, r)
        if bar % 4 == 3: [put(b, steel(r, 520 / 1.13 ** k, .3, .6, .0006), bar * 4 + 2 + k * Q, .22, .8 - .3 * k, r, .003) for k in range(6)]; [put(b, taiko(r, 170 / 1.12 ** k, .6 + .05 * k, .6, .6), bar * 4 + 2 + k * Q, .34, -.8 + .3 * k, r, .002) for k in range(6)]
    return bus(room(b, hall(1.2, 305), .22), -18, 4, 1.8)
@stem('lod_bass', 8, q=8)
def _(r):
    """Two to a bar, and a quaver to fall over."""
    R = [(CHM[HMIN[2 * k]][0], CHM[HMIN[2 * k + 1]][0]) for k in range(8)]; P_ = ((0, .5, 1.), (3, .3, .75), (5, .3, .8)); fix = lambda n: n
    a = tread(r, [fix(x[0]) for x in R], TRI(*P_), 6.5, hall(.6), -14); c = tread(r, [fix(x[1]) for x in R], TRI(*((q + 6, d, v) for q, d, v in P_)), 6.5, hall(.6), -14); return bus(a + c, -14, 2)
@stem('lod_band', q=6)
def _(r):
    """The band. It has a concertina, a fiddle that knows better, a tuba and three trombones, and it plays the tune twice: the first time all together, and the second time the trombones have it and the others are allowed to be clever. In the minor, and very cheerful about it."""
    b = buf(16)
    play(b, r, 0, lambda nt, d: tina(r, [nt, up(nt, -1)], d, .9), .36, -.25, flat=True); play(b, r, 0, lambda nt, d: fiddle(r, up(nt, 1), d, .85), .22, .35, flat=True); play(b, r, 0, lambda nt, d: band_(r, [up(nt, -1)], d * .9, .8, .03, .06), .24, 0, flat=True)
    play(b, r, 32, lambda nt, d: band_(r, [nt, up(nt, -1)], d * .92, .95, .03, .06), .38, -.1, flat=True)
    for j in range(16):  # the fiddle runs about
        c = CHM[HMIN[j]]; A_ = [up(c[2], 1), up(c[1], 2), up(c[2], 1), up(c[1], 1), up(c[2], 1), up(c[1], 2)]; [put(b, fiddle(r, nt, .17, (1, .6, .75)[q % 3]), 32 + 2 * j + q * Q, .22, .35, r, .004) for q, nt in enumerate(A_)]
    oom(b, r, HMIN, .20, 16, lambda n, d: tina(r, n, d, .8, .008, .03), lambda nt, d: tuba(r, nt, d, .9)); return bus(room(b, hall(1.6, 306), .30), -15, 2.6, 1.15)
@stem('lod_hi', 8, q=6)
def _(r):
    """Hot: a tin whistle with the tune, two octaves up, in twice as many notes; a wire-strung banjo or something that has been one; steel."""
    b = buf(8)
    for t, nt, L in TUNE:
        nt = up(minor(nt), 1)
        if L == 1: put(b, penny_(r, nt, .19, .8), t * Q, .30, .3, r, .003); continue
        for k in range(L * 2): put(b, penny_(r, nt if k % 2 == 0 else {'G': 'A', 'A': 'Bb', 'B': 'C', 'C': 'D', 'D': 'E', 'E': 'F', 'F': 'G'}[nt[0]] + (str(int(nt[-1]) + 1) if nt[0] == 'B' else nt[-1]), .098, (1, .55)[k % 2]), (t + k / 2) * Q, .28, .3, r, .002)
    for j in range(16):
        c = CHM[HMIN[j]]; [put(b, zither(r, up(c[1 + q % 2], 1), .22, (.95, .5, .7)[q % 3]), 2 * j + q * Q, .30, -.35, r, .003) for q in range(6)]
    for bar in range(8):
        for q in range(12): put(b, brush(r, .07, (.9, .4, .65)[q % 3]), bar * 4 + q * Q, .34, -.1, r, .003)
        put(b, steel(r, 980, .3, .6, .0003), bar * 4 + 1, .07, .6, r); put(b, steel(r, 880, .3, .6, .0003), bar * 4 + 3, .07, .6, r)
    return bus(room(b, hall(1.2, 307), .22), -14, 3, 1.3)
@stem('lod_stinger', 2, cue=True)
def _(r):
    b = np.zeros((2, N(6))); add(b, stereo(contactor_(r, 1, 480)), 0, .6); add(b, boomdrum(r), 0, .8); add(b, ensemble(r, 50, 1, 4), 0, .7); add(b, stereo(pot(r, 2.0, v=5)), 0, .6); add(b, stereo(steel(r, 196, 2.2, 3.4, .0006), -.2), 0, .4); add(b, stereo(magnet(r, 3.0, curve(3.0, (0, 0), (.02, 1), (3.0, 0)), 1, 2.4)), 0, .32); add(b, brass(r, ['G1', 'D2', 'G2', 'Ab2'], 1.9, .03, 1.2, 1, 3, rasp=1.2), 0, .40); add(b, tina(r, ['G3', 'Bb3', 'Db4', 'G4', 'Ab4'], 2.0, 1, .01, 1.2), 0, .34); [add(b, stamp12(r, .9), k * Q * BEAT, .4) for k in (3, 5)]
    w = conv(b, hall(1.7, 308))[:, :b.shape[1]]; x = b + .38 * w * rms(b) / rms(w); return limit(norm(tail(x, -50, 1.5), 4), -1)

# ── The Lift: a capstan ──────────────────────────────────────────────────────
@stem('lf_voice1', 8, q=6)
def _(r):
    """The shantyman, by himself. He has his lines, and when it is the others' turn there is nobody, so the concertina does it for them."""
    b = buf(8)
    for k, (t, nt, L) in enumerate(ONE): put(b, man(r, up(nt, -1), L * Q * BEAT * (.93 if L < 3 else .90), 1, SAY[k % 10], 1), t * Q, .50, -.1, r, .012); put(b, man(r, up(nt, -1), L * Q * BEAT * .9, .8, SAY[k % 10], 2), t * Q, .16, .1, r, .012)
    play(b, r, 0, lambda nt, d: tina(r, [nt, up(nt, -1)], d, .85), .30, .25, ALL); return bus(room(b, hall(1.5, 310), .30), -16, 2.6, 1.15)
@stem('lf_voice2', 8, q=6)
def _(r):
    """Somebody has come up, and they answer: three or four of them, in thirds, and one who has only the bottom note."""
    b = buf(8); third = {'D4': 'Bb3', 'F4': 'D4', 'G4': 'Bb3', 'A4': 'F4', 'Bb4': 'G4', 'C5': 'A4', 'D5': 'Bb4'}
    for k, (t, nt, L) in enumerate(ALL):
        d = L * Q * BEAT * (.94 if L < 3 else .92)
        for q, g, p, m in ((up(nt, -1), .40, -.3, 4), (up(third[nt], -1), .30, .35, 3)): put(b, man(r, q, d, 1, SAY[(k * 3) % 10], m), t * Q, g, p, r, .010)
        t % 12 == 0 or L > 2 and put(b, man(r, CHM[HCAP[t // 6]][0] if hz(CHM[HCAP[t // 6]][0]) > 60 else up(CHM[HCAP[t // 6]][0], 1), d, 1, 'o', 2), t * Q, .24, 0, r, .010)
    return bus(room(b, hall(1.6, 311), .32), -16, 2.6, 1.15)
@stem('lf_voice3', 8, q=6)
def _(r):
    """All of them. They sing his lines with him, too, and in the answers there is a descant that somebody's sister used to sing; and `haul`, every other beat, from the chest."""
    b = buf(8)
    for k, (t, nt, L) in enumerate(CAP):
        d = L * Q * BEAT * (.94 if L < 3 else .92); put(b, choir(r, [up(nt, -1)], d, SAY[(k * 3) % 10], .02, .06, 1, 10), t * Q, .40, 0, r, .006); put(b, choir(r, [nt], d, SAY[(k * 3) % 10], .02, .06, 1, 6), t * Q, .20, .3, r, .006)
        if t // 12 % 2: put(b, choir(r, [{'D4': 'D5', 'F4': 'A4', 'G4': 'D5', 'A4': 'F5', 'Bb4': 'D5', 'C5': 'F5', 'D5': 'G5'}[nt]], d, 'a', .02, .06, 1, 5), t * Q, .16, -.4, r, .006)
    for q in range(0, 32, 2): put(b, choir(r, ['G2', 'D3'], .20, 'a', .008, .10, 1, 10), q + 1, .26, 0, r, .004)
    return bus(room(b, hall(1.8, 312), .32), -15, 2.8, 1.2)
def capstan(b, r, bars, v=1.0, pawls=1.0):
    """Round it goes: boots, and the pawls falling into the ring behind them, three to a step."""
    for bar in range(bars):
        for q in range(4): put(b, stamp12(r, (1, .8, .95, .8)[q] * v), bar * 4 + q, .44, 0, r, .003)
        for q in range(12): put(b, pawl_(r, (.9, .5, .65)[q % 3] * pawls), bar * 4 + q * Q, .24, .3 * math.sin(q * math.pi / 6), r, .003)
@stem('lf1_drums', 8, q=6)
def _(r):
    """On the hook. The capstan, and not much else: a big drum when they lean on the bars, a chain that comes in a link at a time."""
    b = buf(8); capstan(b, r, 8)
    for bar in range(8):
        for t, a in ((0, 1), (2, .85), (3 + 2 * Q, .5)): put(b, ensemble(r, 55, a, 3), bar * 4 + t, .48, 0, r, .003)
        for q in (1, 3): put(b, gripped(r, 210, .4, .0010), bar * 4 + q, .34, -.2, r, .003); put(b, sidedrum(r, .7), bar * 4 + q, .24, .15, r, .003)
        [put(b, norm(mix((links(r, .4, 4), 1), (steel(r, 300, .1, .3, .001), .6)), 0), bar * 4 + q * 2 + 1 + 2 * Q, .15, .5, r, .004) for q in (0, 1)]
        if bar % 4 == 0: put(b, boomdrum(r, .9), bar * 4, .30, 0, r)
    return bus(room(b, hall(1.6, 313), .24), -18, 4, 1.8)
@stem('lf_low', 8, q=8)
def _(r):
    """A tuba and a string bass that lean on the beat like the rest of them."""
    P_ = TRI((0, .8, 1.), (3, .5, .8), (5, .3, .7)); a = tread(r, [CHM[HCAP[2 * k]][0] for k in range(8)], P_, 8.0, hall(.7), -13); c = tread(r, [CHM[HCAP[2 * k + 1]][0] for k in range(8)], tuple((k + 8, d, v) for k, d, v in P_), 8.0, hall(.7), -13); return bus(a + c, -13, 2)
@stem('lf1_top', 8, q=6)
def _(r):
    """Concertina chords behind the beat, tuba on it, and a fiddle that saws the same three notes as if it were in the way."""
    b = buf(8); oom(b, r, HCAP, .30, 8, lambda n, d: tina(r, n, d, .85, .008, .03), lambda nt, d: tuba(r, nt, d, .95))
    for j in range(16): c = CHM[HCAP[j]]; [put(b, fiddle(r, up(c[1 + (q in (1, 4))], 1), .15, (1, .55, .75)[q % 3]), 2 * j + q * Q, .22, -.35, r, .003) for q in range(6)]
    return bus(room(b, hall(1.5, 314), .28), -15, 2.6, 1.15)
@stem('lf2_drums', 8, q=6)
def _(r):
    """Under way. It walks, on four magnets, so every beat is a foot, and each of the four has a note; the capstan has to go faster to keep up, and a side drum trips over its own feet."""
    b = buf(8); capstan(b, r, 8, .7, .9)
    for bar in range(8):
        for q in range(4): put(b, pot(r, .8, v=5, t=.35), bar * 4 + q, .40, 0, r, .003); put(b, gripped(r, (98, 131, 110, 147)[q], .6, .0016), bar * 4 + q, .42, .4 * (-1) ** q, r, .003)
        for t, a in ((0, 1), (1 + 2 * Q, .6), (2, .9), (3 + Q, .55), (3 + 2 * Q, .7)): put(b, ensemble(r, 60, a, 3), bar * 4 + t, .36, 0, r, .003)
        for q in range(12): put(b, sidedrum(r, (.65, .28, .48)[q % 3] * (1.4 if q in (3, 9) else 1)), bar * 4 + q * Q, .30, .1, r, .003)
        if bar % 4 == 3: [put(b, ensemble(r, 92 - 6 * k, .5 + .07 * k, 2), bar * 4 + 2 + k * Q, .34, 0, r, .003) for k in range(6)]
    return bus(room(b, hall(1.6, 315), .24), -17, 4, 1.7)
@stem('lf2_top', 8, q=6)
def _(r):
    """The band has found it: trombones on the answers, a fiddle and a whistle in canon with the man who sings, half a bar behind, because half of it is always walking behind."""
    b = buf(8); oom(b, r, HCAP, .26, 8, lambda n, d: brass(r, n, d + .03, .015, .05, .85, 3, rasp=.9), lambda nt, d: tuba(r, nt, d, 1)); play(b, r, 0, lambda nt, d: band_(r, [nt, up(nt, -1)], d * .94, .95, .02, .06), .32, -.2, ALL); play(b, r, 1, lambda nt, d: fiddle(r, up(nt, 1), d, .85), .22, .4, ONE); play(b, r, 1, lambda nt, d: penny_(r, up(nt, 1), d, .7), .09, .1, ONE)
    return bus(room(b, hall(1.7, 316), .30), -15, 2.7, 1.15)
@stem('lf3_drums', 8, q=6)
def _(r):
    """No cure. All the coils on deck go off in turn, and that is the drum: a contactor on every quaver, going round, left, right, behind; the big drums on every beat; nobody can stop now."""
    b = buf(8); capstan(b, r, 8, .9, .5)
    for bar in range(8):
        for q in range(4): put(b, ensemble(r, 57, (1, .8, .92, .8)[q], 4), bar * 4 + q, .46, 0, r, .002); put(b, thump(.35, 126, 46, .022, .07, 1, 2), bar * 4 + q, .30, 0, r, .001)
        for q in range(12): put(b, contactor_(r, (.95, .5, .7)[q % 3], (520, 610, 700, 610)[q // 3]), bar * 4 + q * Q, .26, .85 * math.sin(q * math.pi / 3), r, .003); put(b, sidedrum(r, (.85, .4, .6)[q % 3]), bar * 4 + q * Q, .36, .1, r, .003)
        for q in (1, 3): put(b, sidedrum(r, 1), bar * 4 + q, .40, 0, r, .002); put(b, gripped(r, 300, .3, .0006), bar * 4 + q, .24, -.2, r, .002)
        if bar % 2 == 0: put(b, boomdrum(r, 1), bar * 4, .30, 0, r)
        if bar % 4 == 3: [put(b, taiko(r, 176 / 1.10 ** k, .5 + .06 * k, .6, .6), bar * 4 + 2 + k * Q / 1, .34, -.8 + .3 * k, r, .003) for k in range(6)]
    return bus(room(b, hall(1.4, 317), .22), -17, 4.2, 1.9)
@stem('lf3_bass', 8, q=8)
def _(r):
    """Every quaver."""
    P_ = TRI(*((q, .22, (1., .62, .8)[q % 3]) for q in range(6))); a = tread(r, [CHM[HCAP[2 * k]][0] for k in range(8)], P_, 11, hall(.6), -12); c = tread(r, [CHM[HCAP[2 * k + 1]][0] for k in range(8)], tuple((k + 8, d, v) for k, d, v in P_), 11, hall(.6), -12); return bus(a + c, -12, 2)
@stem('lf3_top', 8, q=6)
def _(r):
    """The band, with everything it has, over them all: trumpets on the answers, a tin whistle that has gone up as far as there are notes; and one hears that the hum under it is not where the tune is, because this time they hold the last note of every line until it hurts."""
    b = buf(8); oom(b, r, HCAP, .26, 8, lambda n, d: brass(r, n, d + .03, .012, .05, 1, 3, rasp=1.05), lambda nt, d: tuba(r, nt, d, 1)); play(b, r, 0, lambda nt, d: tina(r, [up(nt, 1), nt], d, 1), .24, -.3, CAP); play(b, r, 0, lambda nt, d: tpt(r, up(nt, 1) if hz(nt) < 400 else nt, d, .95), .20, .15, ALL); play(b, r, 0, lambda nt, d: fiddle(r, up(nt, 1), d, .95), .22, .4, CAP)
    for j in range(16): c = CHM[HCAP[j]]; [put(b, penny_(r, up(c[1 + q % 2], 2 if hz(c[1 + q % 2]) < 180 else 2), .12, (.9, .5, .7)[q % 3]), 2 * j + q * Q, .10, .5 * math.sin(q), r, .003) for q in range(6)]
    return bus(room(b, hall(1.8, 318), .30), -15, 2.7, 1.2)

# ── Let go ───────────────────────────────────────────────────────────────────
@stem('letgo', 32, q=7)
def _(r):
    """The hum has stopped. A bell, and again; it is quite near and in no hurry. In the fifth bar a concertina begins the tune, in the major, at the pace at which one coils down a rope, one note at a time; the bell comes where it comes, and it turns out that the tune had been leaving room for it all along. When it is through somebody has begun to whistle it, over a pan,
    and does not need all of it; the concertina helps with the last line. The bell has the last word, twice."""
    b = buf(32); bell = lambda v, d=6.0: mix((bronze(r, BUOY, v, d, 4.2), 1), (clack(r, 2300, .02, .0003, 400, .4, .1, .06, 2), .12))
    for t, v in ((0, .95), (.75, .4), (5.4, .8), (10.2, .9), (10.95, .35), (19.5, .6), (27.6, .7), (28.2, .3), (36.0, .6), (43.6, .7), (52.1, .6), (52.8, .28), (61.5, .8), (65.7, .55), (74.0, .6), (82.2, .65), (82.8, .3), (91.5, .5), (100.4, .6), (108.2, .6), (115.6, .8), (119.6, .85), (120.35, .35)): put(b, lp(bell(v), 5200), t, .22, .25, r, .0)
    K = 1.5; S = 16
    for t, nt, L in TUNE[:-1]: slow = 1 + max(0, t - 84) * .02; put(b, tina(r, [nt], L * Q * K * BEAT * (.94 if L < 3 else .98) * slow, .72, .022, .10), S + t * Q * K, .36, -.12, r, .012)
    S2 = 66
    for t, nt, L in TUNE[:-1]:
        q = S2 + t * Q * K
        if t < 84: put(b, lips(r, up(nt, 1), L * Q * K * BEAT * .95, .72), q, .24, .12, r, .014)
        if t >= 72: sl = 1 + max(0, t - 84) * .03; put(b, tina(r, [nt] if t < 90 else ['G3', 'D4', 'G4'], L * Q * K * BEAT * (.95 if t < 90 else 1.9) * sl, .66, .025, .12 if t < 90 else 1.4), q + (max(0, t - 84) * .03), .32, -.12, r, .012)
    w = room(b, hall(1.9, 319), .36); return bus(w * curve(32 * BAR, (0, 0), (.004, 1), (31.2 * BAR, 1), (32 * BAR, 0)), -19, 1.8)

TONE.update({  # the hum has 125; the concertina is at 500 and 1000 and the band is round it; the capstan stands on 125 and its pawls on 1000; the men are at 250 and 500
    'adrift': (-13, -4, -1, 0, -1, -5, -11, -20, -32), 'lod_hum': (-10, 0, -3, -7, -10, -15, -22, -32, -45), 'lod_tina': (-34, -20, -7, 0, 0, -3, -9, -19, -32), 'lod_rope': (-28, -14, -8, -1, 0, -3, -8, -16, -27), 'lod_pulse': (-4, 0, -2, -4, -6, -6, -8, -13, -21),
    'lod_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -16), 'lod_bass': (-2, 0, -1, -4, -8, -12, -19, -31, -46), 'lod_band': (-13, -4, -1, 0, -1, -4, -8, -16, -27), 'lod_hi': (-34, -20, -10, -4, -1, 0, -2, -6, -12),
    'lf_voice1': (-34, -14, -2, 0, -2, -5, -9, -19, -31), 'lf_voice2': (-26, -7, 0, 0, -3, -6, -10, -20, -32), 'lf_voice3': (-20, -5, 0, 0, -2, -5, -10, -19, -30), 'lf1_drums': (-2, 0, -1, -3, -4, -6, -8, -12, -19), 'lf_low': (-2, 0, -1, -4, -8, -12, -18, -29, -44), 'lf1_top': (-12, -4, -1, 0, -1, -4, -8, -16, -27),
    'lf2_drums': (-1, 0, -1, -3, -5, -6, -8, -12, -19), 'lf2_top': (-11, -3, -1, 0, -1, -4, -9, -17, -28), 'lf3_drums': (-2, 0, -1, -3, -4, -5, -6, -9, -15), 'lf3_bass': (-1, 0, -1, -4, -7, -10, -16, -27, -41), 'lf3_top': (-13, -4, -1, 0, -1, -3, -7, -14, -25), 'letgo': (-40, -24, -8, 0, 0, -3, -9, -19, -32),
})
PUSH.update(lod_rope=6.0, lod_pulse=12.0, lod_drums=11.0, lod_hi=4.0, lf1_drums=12.0, lf2_drums=9.5, lf3_drums=10.5)  # boots, pawls and contactors are all edge: harder into the clipper than a skin
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 2
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    names = [n for n in STEMS if n not in OLD12 and (not a or n in a)]
    with Pool(jobs) as p: [print(l, flush=True) for l in p.imap_unordered(music.one, names)]
