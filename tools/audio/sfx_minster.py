"""The minster. It is the largest room in the game and it is made of table salt, and it is raining. So there are two families of sound here and one hears at once which of them something belongs to: what is dark is hard (granite cracks, lead says `dok`, oak knocks,
bells ring) and goes on sounding as it did; what is white is soft, and gets softer (`slush`): a dry salt block still has a tock in it, a wet one a sigh. Nothing white ever explodes in here. It slumps.
The other thing is weight of water. A spout is two tonnes a second out of one stone mouth: it clears its throat first (`spout_open`, and its arrival on the floor is 1.2 s in), then it is a column, more of a pressure than a splash, and when it is shut off it is a very
long time before the last drop has gone. The two plates: the round one is a brass roundel on a pipe full of water (a C, the fifth of the place, and it swallows); the square one hangs on a roller with a pawl (an F over it, short, and cloth behind it)."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders, shaftbell
from sfx_air import tear, flap, skin, flaps_
from sfx_cut import lap_, splash, rush, stone, irn
from sfx_station import bubbles, put_, wetroom
from voicing import STEEL, HUGE, BANG

C5, F5 = 523.25, 698.46

# ── What it is made of ───────────────────────────────────────────────────────
@lru_cache(None)
def closeair(dur=1.4, seed=0, ch=1):
    """The churchyard: a wall as high as a house on one side and headstones on the other, and rain between them, which eats whatever comes back."""
    r = rng('closeair', seed); e = taps(dur, [(t, g, f, p) for t, g, f, p in ((.017, .34, 4600, -.6), (.031, .24, 3900, .7), (.058, .26, 3300, -.8), (.104, .18, 2700, .5), (.19, .11, 2000, -.4), (.31, .07, 1500, .6)) if t < dur - .03]); d = fit(decay_ir(dur, [(90, dur * .5, .5), (300, dur * .55, .9), (1000, dur * .42, .7), (3200, dur * .22, .3)], r, 2, .03, .03), e.shape[-1]); x = e + .28 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def naveir(dur=4.2, seed=0, ch=1):
    """The nave: twenty metres to the vault, seventy to the far door, two rows of piers that break everything up. Salt is as hard as marble while it is dry and it is not dry, so the top goes first and what stays is a warm grey bloom that takes its time."""
    r = rng('naveir', seed); e = taps(dur, [(t * r.uniform(.98, 1.02), .42 * .88 ** k, 6400 * .92 ** k, r.uniform(-1, 1)) for k, t in enumerate((.019, .033, .046, .058, .074, .093, .117, .139, .168, .20, .24, .29, .35, .43)) if t < dur - .05])
    d = fit(decay_ir(dur, [(75, dur * .66, .5), (210, dur * .86, .9), (650, dur * .84, 1), (1900, dur * .56, .62), (5000, dur * .27, .26), (11000, dur * .11, .07)], r, 2, .026, .05), e.shape[-1]); x = e + .72 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def cryptir(dur=1.7, seed=0, ch=1):
    """The crypt: a vault one can touch, in granite, with a floor of water. It hums back, at about the pitch of a man."""
    r = rng('cryptir', seed); e = taps(dur, [(t, .62 * .82 ** k, 5200 * .88 ** k, r.uniform(-.9, .9)) for k, t in enumerate((.006, .011, .017, .024, .034, .045, .061, .083, .11, .15)) if t < dur - .03]); m = np.stack([ring(hitpulse(N(dur), 0, .0012), (np.array([82, 123, 164, 206, 287, 371.]) * jit(r, .01), np.array([.7, 1, .9, .6, .4, .25]), dur * np.array([.8, .75, .65, .5, .4, .3]))) for _ in range(2)])
    d = fit(decay_ir(dur, [(110, dur * .8, .8), (330, dur * .75, 1), (1000, dur * .5, .7), (3000, dur * .28, .4), (8000, dur * .12, .15)], r, 2, .008, .01), e.shape[-1]); x = e + .55 * d / np.abs(d).max() + .22 * fit(m, e.shape[-1]) / np.abs(m).max(); return x if ch == 2 else x.mean(0)
def drop11(r, f=1000, v=1.0):
    """One drop, on to water that is already there: the tick, and then the note, which goes up."""
    u = T(.14) / .14; return norm(mix((np.sin(phase(f * (1 + .45 * u ** .7))) * dec(.14, r.uniform(.016, .032), .0012), 1), (norm(hp(white(.008, r), 2500) * dec(.008, .001, .0001), 0), .22)), 0) * v
def leaddrop(r, v=1.0):
    """And one on a lead roof: `dok`."""
    f = r.uniform(230, 420); return norm(mix((modal(.10, f * np.array([1, 1.7, 2.6]), [1, .5, .25], [.022, .012, .007], .5), 1), (norm(lp(white(.02, r), 3200) * dec(.02, .004), 0), .5)), 0) * v
def slush(r, d, e=1.0, k=1.0):
    """Wet salt giving up its shape: a grain that has turned into a paste, sliding over itself. k: small is high."""
    u = T(d) / d; return norm((unit(svf(pink(d, r), 620 / k * (1 + .5 * wander(d, 14, r)), 1.3, 'bp')) * .7 + unit(crunch(r, d, 2600, 500 / k, 3400 / k, .6) + 1e-9) * .55 + unit(bubbles(r, d, 160 / k, 260 / k, 1500 / k) + 1e-9) * .35) * e, 0)
def fizz(r, d, dens=900, loop=False):
    """What salt does under water: it lets go of its air a crystal at a time."""
    return unit(sparks(r, d, dens, 2600, 9000, loop) + 1e-9) * .55 + unit((lnoise(d, band(3200, 11000, -.2), r) if loop else bp(white(d, r), 3200, 11000))) * .30 + unit(bubbles(r, d, dens * .22, 900, 3800, loop) + 1e-9) * .40
def saltblock(r, dur=.4, f=310, t=.05, w=.0009):
    """Sawn salt, dry: denser than plaster, duller than stone; it has a tock in it and a lick of grit."""
    return norm(mix((norm(ring(hitpulse(N(dur), 0, w), (f * jit(r, .07) * np.array([1, 1.58, 2.44, 3.7]), np.array([1, .7, .45, .22]), t * np.array([1, .7, .5, .3]))), 0), 1), (norm(crunch(r, min(dur, .22), curve(min(dur, .22), (0, 3400), (.04, 700), (min(dur, .22), 0)), 1100, 6000, .5), 0), .35, .002)), 0)
def leadsheet(r, dur=.5, f=94, w=.0024):
    """Lead, dressed over a board: whatever hits it stays where it is."""
    return norm(mix((norm(ring(hitpulse(N(dur), 0, w), (f * jit(r, .05) * np.array([1, 1.49, 2.2, 3.1, 4.4]), np.array([1, .8, .55, .35, .2]), np.array([.060, .045, .030, .020, .012]))), 0), 1), (thump(min(dur, .3), 150 * jit(r), 62, .016, .045), .8), (norm(lp(burst(r, .07, [(400, .03, 1), (1200, .02, 0), (3200, .012, -4)], .0005), 3600), 0), .5)), 0)
def oakboard(r, dur=.4, f=148, v=1.0): return norm(mix((plank(r, dur, f * jit(r, .06), .085, .0014), 1), (plank(r, dur, f * 1.52, .055, .0008), .5, .001), (thump(min(.3, dur), 122, 62, .015, .05), .7)), 0) * v
def granite(r, dur=.3, f=1180, w=.0003): return norm(mix((norm(ring(hitpulse(N(dur), 0, w), (f * jit(r, .06) * np.array([1, 1.62, 2.7, 4.1]), np.array([1, .75, .5, .28]), np.array([.016, .012, .008, .005]))), 0), 1), (thump(min(dur, .2), 168, 88, .009, .022), .55)), 0)
def column(r, d, body=430, loop=False):
    """Water by the tonne, falling as one piece: low and broad, with the floor in it."""
    g = 1 + .16 * wander(d, 9, r, loop); w = lnoise(d, band(60, 380, -.5), r) if loop else unit(bp(pink(d, r), 60, 380)); return unit(rush(r, d, body, loop, .9, .15, .18)) * .75 + unit(w) * .60 * g + unit(bubbles(r, d, 700, 240, 1700, loop) + 1e-9) * .30
def bronze(r, f=233.1, v=1.0, dur=4.5, t=4.2):
    """A church bell. Not the pit's: this one was cast by somebody who meant it, a minor third and all, and has been hung in salt."""
    k = np.array([.5, .501, 1, 1.002, 1.189, 1.191, 1.5, 2, 2.004, 2.51, 3.0, 4.1, 5.35]); a = np.array([.7, .6, 1, .85, .75, .65, .35, .8, .6, .35, .28, .18, .1]) * (.4 + .6 * v) ** (np.arange(13) * .16); d = t * np.array([1.3, 1.25, .8, .78, .62, .60, .45, .42, .40, .25, .2, .12, .07]); return norm(ring(hitpulse(N(dur), 0, .0009), (f * k, a, d)), 0)
def penny(r, d=1.3, f=2900):
    """One old penny on brass or wood: it rings, it wobbles, it makes up its mind."""
    x = np.zeros(N(d)); t, g = .0, .115; m = lambda v: norm(modal(.22, f * np.array([1, 1.003, 2.31, 3.6]) * jit(r, .004), [1, .8, .45, .25], np.array([.10, .09, .05, .03]), .3), 0) * v
    while t < d - .23: add(x, m(1 if t == 0 else .34 + .3 * g / .115), t); t += g; g = max(.009, g * (.80 if g > .022 else .97))
    return norm(x * curve(d, (0, 1), (d * .7, .8), (d, 0)), 0)
def steeple(b, r, d, n, fc=(3200, 5600), v=.05):
    for t in np.sort(r.uniform(0, d, n)): put_(b, drop11(r, r.uniform(620, 1900)), t, v * r.lognormal(-.5, .6), r.uniform(-.95, .95), r.uniform(*fc))

# ── The places ───────────────────────────────────────────────────────────────
def rain11(r, d, dens, lo, hi, body): return unit(bubbles(r, d, dens, lo, hi, True, 4)) * .5 + unit(lsvf(lnoise(d, band(260, 9500, -.4), r), body * 2 ** (.25 * wander(d, .5, r, True)), .75)) * .5 * (1 + .10 * wander(d, 1.3, r, True))
@sfx('close_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The churchyard. Rain that means to stay, on gravel, on lead, and on a hundred white headstones, and they fizz. A lych gate that nobody has shut. A crow says what it thinks of it, twice, and there is a gutter along the wall with a stone in its throat."""
    d = 30.0; b = np.zeros((2, N(d))); H = irn(fit(closeair(1.3, 1100, 2), N(1.3)))
    for t in np.sort(r.uniform(0, d, 210)): put_(b, leaddrop(r), t, .038 * r.lognormal(-.6, .6), r.uniform(.2, .95), 3000)
    for t, k in ((4.3, 0), (13.8, 1), (22.6, 2)): q = rng('lych', k); put_(b, creak(q, 1.5, 6, 12, 240 * jit(q, .04), 9, .12) * np.sin(np.pi * T(1.5) / 1.5), t, .032, -.65, 2300); put_(b, oakboard(q, .4, 130), t + 1.35, .030, -.65, 1500)
    for t, p in ((9.2, .7), (9.75, .72), (25.1, -.3), (25.7, -.3), (26.2, -.32)): q = rng('crow', t); L = .30; u = T(L) / L; put_(b, throat(q, L, 520 * (1 - .18 * u) * jit(q, .03), [(1150, 4, 1), (1900, 5, .7), (3100, 6, .3)], 2.6, .5, .5) * np.sin(np.pi * u) ** .5, t, .024, p, 3000)
    b = wetroom(b, H, .35); return b + np.stack([rain11(r, d, 1200, 800, 5200, 1700) * .040 + fizz(r, d, 420, True) * .0085 * (1 + .4 * wander(d, .3, r, True)) + unit(lnoise(d, band(70, 420, -.6), r)) * .012 for _ in range(2)]) + stereo(unit(lsvf(lnoise(d, band(150, 2400, -.3), r), 560 * 2 ** (.3 * wander(d, 1.2, r, True)), 3.0, 'bp')) * .008 + unit(bubbles(r, d, 160, 300, 1300, True)) * .010, .6)
@sfx('nave_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The nave. The rain is on the roof, twenty metres up, and it is lead, so it is only a breath. Where the roof has holes it comes in, as three separate conversations. Every drop is heard from beginning to end. Now and then a pier gives up something the size of a loaf, and somewhere far off the organ has wind in it but nobody at it."""
    d = 36.0; b = np.zeros((2, N(d))); H = irn(fit(naveir(4.4, 1101, 2), N(4.4))); steeple(b, r, d, 70)
    for t in np.sort(r.uniform(0, d, 60)): put_(b, leaddrop(r), t, .040 * r.lognormal(-.5, .6), r.uniform(-.9, .9), 2400)
    for t, p in ((6.1, -.7), (17.9, .6), (29.3, .2)): q = rng('loaf', t); put_(b, slush(q, .6, dec(.6, .16, .01), 1.4), t, .035, p, 1800); put_(b, splash(q, .7, .6), t + .42, .055, p, 2400)
    for k, f in ((0, 87.3), (1, 130.8)): L = 9.0; u = T(L) / L; x = sum(np.sin(phase(np.full(N(L), f * j)) + r.uniform(0, 6)) * a for j, a in ((1, 1), (2, .5), (3, .2), (4, .08))) + .35 * unit(bp(pink(L, r), f * 1.5, f * 9)); put_(b, x * np.sin(np.pi * u) ** 1.6 * (1 + .25 * wander(L, 5, r)), 10.5 + 13 * k, .020, (-.4, .5)[k], 900)
    b = wetroom(b, H, .95); shafts = np.stack([unit(bubbles(r, d, 420, 500, 2600, True, 6)) * .011 * (1 + .3 * wander(d, .2, r, True)) for _ in range(2)]); return b + shafts + np.stack([unit(lsvf(lnoise(d, band(90, 3000, -.8), r), 420 * 2 ** (.4 * wander(d, .13, r, True)), .8)) * .017 for _ in range(2)])
@sfx('chapter_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The chapter house: a round room, so it is a little too interested in what one says. Ropes and bells overhead; the wind finds a lip and a bell thinks of its note without anybody having touched it. A clock has stopped. The drops fall all round the wall, one after another, like people sitting down."""
    d = 32.0; b = np.zeros((2, N(d))); H = irn(fit(naveir(2.6, 1102, 2), N(2.6)))
    for k in range(40): t = k * d / 40 + r.uniform(-.12, .12); put_(b, drop11(r, (780, 930, 1040, 1240, 1390)[k % 5] * jit(r, .02)), t, .040 * r.uniform(.5, 1), math.sin(k * 2 * math.pi / 10), 4200)
    for t, f, p in ((3.0, 174.6, -.4), (14.2, 233.1, .5), (23.9, 146.8, .1)): L = 6.0; put_(b, sum(np.sin(phase(np.full(N(L), f * j)) + r.uniform(0, 6)) * a for j, a in ((1, 1), (1.003, .8), (1.19, .5), (2, .25))) * np.sin(np.pi * T(L) / L) ** 2, t, .016, p, 1500)
    for t, p in ((8.8, .4), (19.7, -.5), (28.4, .3)): q = rng('rope', t); put_(b, creak(q, 1.6, 7, 11, 190, 9, .10) * np.sin(np.pi * T(1.6) / 1.6), t, .026, p, 1500)
    b = wetroom(b, H, .8); return b + np.stack([unit(lsvf(lnoise(d, band(110, 2600, -.8), r), 480 * 2 ** (.5 * wander(d, .18, r, True)), 1.0)) * .015 + unit(bubbles(r, d, 160, 600, 2800, True, 6)) * .007 for _ in range(2)])
@sfx('crossing_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Under the open tower. The rain comes down the middle of it as if it had been asked, forty metres, on to a floor that will not be there. It is louder than any other room here and further away. High up there is gilt, and something that turns over in its sleep; chains."""
    d = 30.0; b = np.zeros((2, N(d))); H = irn(fit(naveir(4.0, 1103, 2), N(4.0))); steeple(b, r, d, 46)
    for t, p in ((3.7, -.3), (12.5, .3), (20.8, 0), (27.0, -.2)): q = rng('chain11', t); put_(b, chainrun(q, 1.1, 6, (300, 900), .10) + 1e-9, t, .030, p, 1500); put_(b, groan(q, 1.6, np.linspace(6, 10, N(1.6)), lattice(q, 70, 14, 1.2))[:N(1.6)] * np.sin(np.pi * T(1.6) / 1.6), t + .3, .036, p, 700)
    b = wetroom(b, H, .85); return b + np.stack([rain11(r, d, 900, 500, 3600, 1150) * .036 + unit(lsvf(lnoise(d, band(60, 900, -.7), r), 230 * 2 ** (.4 * wander(d, .16, r, True)), .9)) * .020 + fizz(r, d, 240, True) * .0045 for _ in range(2)])
@sfx('crypt_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The crypt. All of that is upstairs now. Here it is a hand of water on granite and a low vault that answers too soon; what comes through the floor comes in strings, from the joints. It is the driest wet place in the building."""
    d = 26.0; b = np.zeros((2, N(d))); H = irn(fit(cryptir(1.7, 1104, 2), N(1.7)))
    for j, (p, g, f) in enumerate(((-.7, .43, 760), (.6, .61, 980), (.1, 1.07, 640), (-.2, 1.7, 1220))):
        t = r.uniform(0, g)
        while t < d: put_(b, drop11(r, f * jit(r, .05)), t, .070 * r.uniform(.5, 1), p, 3800); t += g * jit(r, .10)
    for t in np.sort(r.uniform(0, d, 14)): put_(b, lap_(r, .6, 300), t, .030 * r.uniform(.4, 1), r.uniform(-.8, .8), 1300)
    b = wetroom(b, H, .8); return b + np.stack([unit(lsvf(lnoise(d, band(50, 700, -.8), r), 190 * 2 ** (.4 * wander(d, .15, r, True)), 1.2)) * .026 + unit(bubbles(r, d, 40, 300, 1100, True, 7)) * .006 for _ in range(2)])
@sfx('gutters_loop', 1, loop=True, q=5)
def _(r, i):
    """All the gutters running. Lead channels as wide as a bed go round the whole building behind the parapet, and they are full; the downpipes are organ pipes that have the wrong thing in them, and hum: an F, a C, and one that cannot decide."""
    d = 12.0; L = []
    for c in range(2): p = [unit(lsvf(lnoise(d, band(60, 2200, -.4), r), f * (1 + .02 * wander(d, 1.1, r, True)), 14, 'bp')) * a for f, a in ((174.6, .9), (261.6, .7), (349.2, .4), (415.3 * jit(r, .02), .35))]; L.append(sum(p) * .040 + unit(rush(r, d, 420, True, .7, 0, .22)) * .085 + unit(bubbles(r, d, 520, 260, 1500, True)) * .045 + unit(lnoise(d, band(60, 260, -.4), r)) * .05)
    return lsat(np.stack(L), 1.3)

# ── Spouts ───────────────────────────────────────────────────────────────────
@sfx('spout_ping', 4, q=3)
def _(r, i):
    """The round one: a brass roundel on a lead pipe as thick as a leg, under the chin of a stone gentleman, full to the brim. A C; it swallows."""
    f = C5 * (1, 1.004, .995, 1.008)[i]; m = (f * np.array([1, 1.003, 2.02, 2.76, 4.2]), np.array([1, .8, .5, .5, .2]), np.array([.50, .46, .28, .2, .08])); u = T(.24) / .24; gulp = np.sin(phase(205 * 2 ** (1.0 * u))) * np.sin(np.pi * u) ** .8
    return finish(space(mix((norm(ring(hitpulse(N(.9), 0, .00016), m), 0), 1), (norm(hp(white(.008, r), 3000) * dec(.008, .0012, .00005), 0), .42), (leadsheet(r, .3, 150), .55, .001), (gulp, .50, .055), (norm(bubbles(r, .34, 70, 300, 1100) + 1e-9, 0), .28, .08)), closeair(.9, 1110), .15, 150), 1.45, end=-46, fade=.2)
@sfx('spout_open', 3, q=3)
def _(r, i):
    """Somebody made of stone clears his throat. Air first, then a gurgle that climbs, a cough; and then it is in the air and one has as long as it takes to fall. It lands 1.2 s in. src/audio/minster.js starts the file as late as leaves the time there is."""
    L = 1.2; d = 2.2; u = T(.95) / .95; g = .3 + .7 * u; fall = norm(svf(pink(.40, r), 1700 - 1100 * T(.40) / .40, 1.0, 'bp') * (T(.40) / .40) ** 1.4, 0)
    return finish(space(mix((norm(svf(pink(.95, r), 150 + 330 * u, 3.2, 'bp') * g * (1 + .7 * np.sin(phase(9 + 16 * u))), 0), .75), (norm(bubbles(r, .95, 60 + 420 * u ** 2, 160, 760) + 1e-9, 0), .70), (throat(r, .30, 92 * jit(r, .06), [(300, 4, 1), (620, 4, .6)], 2.4, .5, .6) * np.sin(np.pi * T(.30) / .30), .55, .52), (granite(r, .2, 640), .35, .02), (fall, .55, .82), (splash(r, 1.0, 1.7), 1.0, L), (thump(.6, 104, 40, .035, .12), 1.1, L), (norm(column(r, .95) * curve(.95, (0, 0), (.03, 1), (.3, .8), (.95, 0)), 0), .9, L), dur=d), closeair(1.1, 1111), .14, 60), 1.5, end=-46, fade=.3)
@sfx('spout_loop', 1, loop=True, q=4)
def _(r, i):
    """Running: two tonnes a second on to one marked ring. A column of it, with a floor at the bottom, and round the edge what comes back up."""
    d = 6.0; m = column(r, d, 430, True); return lsat(np.stack([m * .20 + unit(rush(r, d, 900, True, 1.1, 0, .2)) * .10 + unit(bubbles(r, d, 1100, 700, 4200, True, 4)) * .07 for _ in range(2)]), 1.5)
@sfx('spout_shut', 3, q=3)
def _(r, i):
    """And stops. The column goes up into its own tail, a rope, a string, a thread; and then the gentleman dribbles."""
    d = 2.9; L = 1.5; u = T(L) / L; e = (1 - u) ** 1.8; x = np.zeros(N(1.8)); t, g = 0.0, .035
    while t < 1.6: add(x, drop11(r, r.uniform(620, 1500)), t, r.uniform(.4, 1) * (1 - .5 * t / 1.6)); t += g; g *= 1.22
    return finish(space(mix((norm(column(r, L) * e, 0), 1), (norm(svf(pink(L, r), 500 + 1500 * u, 1.4, 'bp') * e ** .6 * (1 - u), 0), .5), (norm(x, 0), .15, 1.0), (granite(r, .2, 560), .25, .10), dur=d), closeair(1.1, 1112), .15, 80), 1.35, end=-46, fade=.5)

# ── Stones ───────────────────────────────────────────────────────────────────
@sfx('stone_fizz_loop', 1, loop=True, q=4)
def _(r, i):
    """A stone in a stream: the hiss of sixty years of air let out of a wall at once, and paste going down the face of it."""
    d = 4.0; return np.stack([fizz(r, d, 1500, True) * .18 + unit(lsvf(lnoise(d, band(300, 2600, -.3), r), 900 * 2 ** (.5 * wander(d, 3, r, True)), 1.4, 'bp')) * .10 * (1 + .4 * wander(d, 4, r, True)) for _ in range(2)])
@sfx('stone_slump', 5, q=3)
def _(r, i):
    """It is one stage less than it was: the edges go, all together, and arrive on the floor as something one would not want on a shoe."""
    d = 1.4; k = (1, 1.2, .85, 1.1, .95)[i]; return finish(space(mix((slush(r, .8, curve(.8, (0, 0), (.05, 1), (.4, .5), (.8, 0)), 1.1 * k), 1), (norm(fizz(r, .7) * dec(.7, .2, .01), 0), .25), (norm(lp(boulders(r, 1.0, 3, .3, 1.1), 1500), 0), .55, .16), (slush(r, .5, dec(.5, .10, .004), 1.5 * k), .75, .30), (splash(r, .5, .5), .30, .34), dur=d), closeair(.9, 1113), .15, 80), 1.45, end=-46, fade=.25)
@sfx('stone_gone', 5, q=3)
def _(r, i):
    """The waist goes and the top sits down: a crumble, half a second, a dead weight in a puddle, and white soup going away under one's feet. What was a wall is a door."""
    d = 2.1; return finish(space(mix((norm(crunch(r, .5, 5200 * np.linspace(.3, 1, N(.5)), 500, 4200, .7), 0), .55), (rubble(r, 1.2, 22, .55, 240, 1500), .60, .10), (norm(boulders(r, 1.3, 6, .5, 1.05), 0), 1, .26), (slush(r, .9, dec(.9, .24, .02), 1.6), .85, .36), (splash(r, .9, 1.2), .50, .42), (thump(.6, 96, 42, .03, .11), .8, .42), (norm(fizz(r, 1.1) * dec(1.1, .4, .05), 0), .16, .6), dur=d), closeair(1.2, 1114), .16, 50), 1.5, end=-46, fade=.35)
@sfx('floor_crack', 3, q=3)
def _(r, i):
    """A slab with somebody on it, saying that it goes: a crack from side to side, a sag, grit falling into a great deal of dark. Six tenths of a second."""
    d = .95; x = np.zeros(N(.6)); [add(x, norm(mix((saltblock(r, .2, 420 * jit(r, .2), .03, .0004), 1), (burst(r, .05, [(700, .02, 0), (2300, .016, 2), (7000, .009, 0)], .0001), .8)), 0), t, .5 + .5 * k / 6) for k, t in enumerate((0, .07, .13, .26, .37, .44, .50))]; return finish(space(mix((norm(x, 0), 1), (norm(groan(r, .6, np.linspace(24, 9, N(.6)), (np.array([92, 141, 203, 310.]) * jit(r, .04), np.array([1, .8, .5, .3]), np.array([.12, .10, .07, .05])))[:N(.6)], 0), .75, .04), (norm(pour(r, .5, np.linspace(.2, 1, N(.5)), 900, 7000), 0), .22, .10), dur=d), cryptir(.9, 1115), .20, 80), 1.5, end=-46, fade=.12)
@sfx('floor_gone', 3, q=3)
def _(r, i):
    """Nine metres by nine of floor goes downstairs. First there is no floor; then, a while later, four metres down, there is one again, in pieces, in water; and the crypt says what it thinks."""
    d = 3.4; return record(space(mix((burst(r, .4, [(110, .2, 2), (340, .14, 2), (1000, .08, 0), (3200, .05, -2)], .0008), .9), (rubble(r, 1.0, 16, .4, 260, 1700), .5, .02), (norm(svf(pink(.7, r), 160 + 420 * T(.7) / .7, 1, 'bp') * np.sin(np.pi * T(.7) / .7), 0), .45, .05), (norm(boulders(r, 1.8, 12, .7, .92), 0), 1.1, .60), (thump(1.1, 86, 30, .05, .20, 1, 2, .002), 1, .64), (splash(r, 1.6, 2.4), .70, .68), (slush(r, 1.2, dec(1.2, .3, .02), 1.8), .4, .8), dur=d), cryptir(1.7, 1116), .30, 40), (0, 0, -1, -2, -4, -6, -9, -14, -22), (-20, 4, .004, .14), 1.55, -46, .7, 30, push=6)
@sfx('stone_lay', 4, q=3)
def _(r, i):
    """A block goes back: set down, tapped twice with the butt of a trowel, and the joint wiped."""
    d = 1.1; return finish(space(mix((saltblock(r, .4, 215, .07, .0016), 1), (thump(.3, 118, 60, .018, .05), .8), (saltblock(r, .2, 520, .025, .0004), .45, .30), (saltblock(r, .2, 560, .025, .0004), .55, .44), (scrape(r, .24, 700, 4200, None, 40), .28, .58), dur=d), closeair(.8, 1117), .14, 100), 1.4, end=-46, fade=.15)

# ── Awnings ──────────────────────────────────────────────────────────────────
@sfx('awning_ping', 4, q=3)
def _(r, i):
    """The square one: brass, screwed to the end of a roller with a pawl in it. An F, much shorter than its neighbour's C, and the cloth behind it answers."""
    f = F5 * (1, 1.005, .994, 1.009)[i]; m = (f * np.array([1, 1.004, 1.51, 2.75, 4.9]), np.array([1, .8, .55, .6, .25]), np.array([.22, .2, .13, .10, .05])); return finish(space(mix((norm(ring(hitpulse(N(.6), 0, .00012), m), 0), 1), (norm(hp(white(.008, r), 3200) * dec(.008, .0012, .00005), 0), .45), (clack(r, 1150, .05, .0004, 240, .8, .2, .16, 3), .55, .032), (clack(r, 980, .04, .0004, 220, .7, .2, .12, 3), .35, .075), (skin(r, .35, 104, 1, .06), .42, .006)), closeair(.8, 1118), .14, 170), 1.45, end=-46, fade=.15)
@sfx('awning_out', 3, q=3)
def _(r, i):
    """A hundredweight of lead cloth runs out along two rails: the pawl lets go, it goes quicker than one would like, and snaps tight; and then the rain on it, which one had stopped hearing, is on something else."""
    d = 2.0; x = np.zeros(N(.9)); t, g = .02, .075
    while t < .72: add(x, clack(r, 1050 * jit(r, .05), .03, .0004, 230, .7, .15, .10, 3), t, .5 + .5 * t); t += g; g = max(.022, g * .86)
    return finish(space(mix((norm(x, 0), .8), (norm(flaps_(r, .75, 16, np.linspace(.4, 1, N(.75)), .8, False), 0), .70), (scrape(r, .72, 300, 2600, None, 34, bar(260, r, .09, 1900)), .45, .02), (skin(r, .7, 66, 1.2, .16), 1.1, .74), (thump(.5, 98, 48, .024, .09), .8, .74), (norm(chainrun(r, .4, 4, (600, 1700), .06), 0), .28, .78), (norm(sum(fit(np.concatenate([np.zeros(N(q)), leaddrop(r)]), N(1.0)) for q in np.sort(r.uniform(0, .85, 16))), 0), .25, .85), dur=d), closeair(1.0, 1119), .15, 70), 1.45, end=-46, fade=.35)
@sfx('awning_in', 2, q=3)
def _(r, i):
    """And back on to its roller, by a spring that has had enough."""
    d = 1.8; x = np.zeros(N(1.1)); [add(x, clack(r, 1250 * jit(r, .04), .03, .0004, 240, .7, .15, .10, 3), t, .7) for t in np.linspace(.03, .95, 19)]; return finish(space(mix((norm(x, 0), .8), (cloth(r, 1.0, 180, 1700, 22), .65), (norm(svf(pink(.8, r), 700, 1.2, 'bp') * np.sin(np.pi * T(.8) / .8), 0), .28), (splash(r, .6, .7), .35, .22), (oakboard(r, .4, 120), .75, 1.0), (thump(.3, 110, 60, .018, .05), .6, 1.0), dur=d), closeair(.9, 1120), .14, 80), 1.35, end=-46, fade=.25)
@sfx('awning_rain_loop', 1, loop=True, q=5)
def _(r, i):
    """Underneath: lead cloth, tight, and the rain on it like fingers. It is the best place in the building."""
    d = 10.0; b = np.zeros((2, N(d)))
    for t in np.sort(r.uniform(0, d, 420)): put_(b, mix((leaddrop(r), 1), (skin(r, .12, r.uniform(120, 230), 1, .03), .5)), t, .10 * r.lognormal(-.7, .6), r.uniform(-.95, .95), 2600)
    return b + np.stack([unit(bubbles(r, d, 260, 600, 2400, True, 4)) * .030 + unit(lnoise(d, band(120, 1500, -.4), r)) * .040 * (1 + .15 * wander(d, 1.4, r, True)) for _ in range(2)]) + stereo(unit(bubbles(r, d, 240, 700, 3400, True)) * .022, .7)
@sfx('awning_tear', 3, q=3)
def _(r, i):
    """From hem to hem. Then it hangs, and what was on it is on the floor."""
    d = 2.3; return finish(space(mix((tear(r, .62, 380, 4600), 1), (skin(r, .5, 74, 1, .10), .8), (norm(flaps_(r, 1.1, 9, np.linspace(1, .15, N(1.1)), .7, False), 0), .5, .5), (splash(r, 1.3, 1.6), .85, .52), (norm(chainrun(r, .6, 6, (500, 1500), .07), 0), .3, .55), dur=d), closeair(1.1, 1121), .15, 70), 1.5, end=-46, fade=.35)

# ── Loads ────────────────────────────────────────────────────────────────────
@sfx('load_creak', 3, q=3)
def _(r, i):
    """A corbel of salt with half a ton on it has got its feet wet. A groan, a trickle; one looks up."""
    d = 1.5; return finish(space(mix((groan(r, 1.2, np.linspace(9, 30, N(1.2)), lattice(r, 84, 14, .8))[:N(1.2)], 1), (norm(crunch(r, 1.2, 900 * np.linspace(.1, 1, N(1.2)) ** 1.5, 700, 4200, .6), 0), .45), (norm(chainrun(r, 1.1, 5, (420, 1200), .09), 0), .30, .1), (norm(pour(r, .8, np.linspace(.1, 1, N(.8)), 900, 7000), 0), .16, .4), dur=d), naveir(1.8, 1122), .20, 60), 1.45, end=-46, fade=.25)
@sfx('load_fall', 3, q=3)
def _(r, i):
    """And it is in the air. There is not much to be heard of that: a snap, and a wind that gets nearer."""
    d = .95; u = T(.8) / .8; return finish(space(mix((saltblock(r, .3, 260, .04, .0006), .8), (burst(r, .12, [(300, .05, 1), (1000, .04, 2), (3400, .025, 0)], .0002), .7), (norm(chainrun(r, .3, 6, (600, 1700), .06), 0), .35, .01), (norm(svf(pink(.8, r), 220 + 900 * u ** 2, 1.2, 'bp') * u ** 1.5 * np.minimum(1, (1 - u) * 14), 0), 1, .06), dur=d), naveir(1.2, 1123), .14, 80), 1.4, end=-50, fade=.06)
@sfx('load_land', 3, q=3)
def _(r, i):
    """A stone saint, two metres tall, granite inside. He arrives upright, and then he does not stay so."""
    d = 3.0; return record(space(mix((burst(r, .35, [(80, .24, 3), (240, .17, 2), (720, .11, 1), (2300, .07, 0), (7000, .04, -3)], .0003), 1), (thump(1.2, 98, 30, .05, .20, 1, 2, .001), 1.2), (granite(r, .4, 520, .0008), .7), (norm(boulders(r, 1.6, 7, .8, .95), 0), .8, .22), (chips(r, 1.4, 24, .7, 900, 3600), .30, .05), (rubble(r, 1.6, 22, .8, 300, 2000), .40, .12), (splash(r, 1.0, 1.3), .30, .04), dur=d), naveir(2.4, 1124), .20, 40), (0, 0, -1, -2, -4, -6, -9, -14, -22), (-20, 4, .003, .14), 1.65, -46, .7, 28, push=7)
@sfx('bell_land', 3, q=3)
def _(r, i):
    """A bell. Lip first, on granite, out of a clear sky: it says its note once, as loud as it ever has, then it rolls on its shoulder and says it again, wrong; and it is still saying it when the dust has gone."""
    d = 6.0; f = (233.1, 207.7, 261.6)[i]; b = np.zeros((2, N(d))); add(b, stereo(bronze(r, f, 1, 5.8, 4.4)), 0, .95); add(b, stereo(iron(r, f * .74, 1.2, 1.8, .0012), .1), 0, .5); add(b, stereo(burst(r, .3, [(90, .2, 2), (280, .14, 2), (900, .09, 1), (3000, .06, 1), (8500, .03, -2)], .0002)), 0, .85); add(b, stereo(thump(1.1, 104, 32, .05, .18, 1, 2, .001)), 0, 1.1)
    for t, v, p in ((.52, .42, -.2), (.86, .26, .15), (1.10, .17, -.1), (1.28, .11, .1), (1.42, .07, 0)): add(b, stereo(mix((bronze(r, f * 1.012, .6, 3.0, 2.2), 1), (granite(r, .3, 700), .5)), p), t, v)
    add(b, stereo(chips(r, 1.4, 20, .7, 900, 3800)), .05, .18); return record(space(b, fit(naveir(3.4, 1125, 2), N(3.4)), .20, 40), (-3, 0, 0, -1, -1, -3, -6, -11, -20), (-20, 3.5, .004, .2), 1.5, -50, 1.6, 30, push=6)
@sfx('minster_gate', 2, q=3)
def _(r, i):
    """The west door: oak, a hand thick and swollen with wet, on hinges as long as a man. A bar, a groan that goes round the whole nave and comes back, and the stop."""
    d = 3.8; return finish(space(mix((clack(r, 460 * jit(r), .10, .0009, 130, 1.4, .12, .3, 4), .8), (oakboard(r, .5, 96), .6, .01), (scrape(r, .4, 400, 2600, None, 36, bar(230, r, .10, 1800)), .5, .06), (creak(r, 2.0, 7, 15, 128 * jit(r), 11, .20), 1, .55), (norm(bp(pink(2.2, r), 120, 520) * np.sin(np.pi * T(2.2) / 2.2) ** .7, 0), .45, .5), (scrape(r, 1.9, 180, 1200, None, 24), .30, .6), (oakboard(r, .7, 104), 1, 2.66), (thump(.6, 112, 58, .026, .09), .55, 2.66), (norm(chainrun(r, .5, 4, (500, 1300), .08), 0), .2, 2.72), dur=d), naveir(3.0, 1126), .30, 50), 1.45, end=-46, fade=.6)

# ── Underfoot ────────────────────────────────────────────────────────────────
@sfx('step_saltstone', 6)
def _(r, i):
    """Salt, sawn and laid, and still a floor: a tock with a lick of grit. One gets to like it, which is a mistake."""
    return finish(mix((boot(r, (np.array([360, 610, 1020, 1750]) * jit(r, .07), np.array([1, .8, .5, .25]), np.array([.030, .021, .013, .007])), box_modes(r, 112, .034), .033, .0010, .26, .08), 1), (saltblock(r, .2, 330, .030, .0010), .5), (norm(crunch(r, .16, curve(.16, (0, 2600), (.04, 700), (.08, 1100), (.16, 0)), 1200, 6000, .5), 0), .26, .002), (gear(r), .06, .02)), 1.4, end=-46)
@sfx('step_saltwet', 6)
def _(r, i):
    """And going: the same floor with an inch of porridge on it. The tock has left. Time to do the same."""
    return finish(mix((slush(r, .26, curve(.26, (0, 0), (.008, 1), (.05, .35), (.09, .7), (.26, 0)), 1.1 * jit(r, .1)), 1), (lp(boot(r, (np.array([260, 430, 720]), np.array([1, .7, .4]), np.array([.022, .014, .008])), box_modes(r, 98, .032), .036, .0020, .24, 0), 1100), .7), (norm(bubbles(r, .28, 90, 500, 2200) + 1e-9, 0), .30, .05), (norm(fizz(r, .24) * dec(.24, .06, .01), 0), .10, .03)), 1.4, end=-46, fade=.08)
@sfx('step_granite', 6)
def _(r, i):
    """Dark, and it stays. A hard flat click with nothing after it, and a film of water: the sound of somebody who has chosen well."""
    return finish(mix((boot(r, (np.array([1050, 1720, 2850, 4400]) * jit(r, .05), np.array([1, .8, .55, .3]), np.array([.014, .010, .007, .004])), box_modes(r, 146, .022), .030, .0004, .22, .08), 1), (granite(r, .14, 1240), .45), (norm(lp(bubbles(r, .16, 60, 900, 3200) + 1e-9, 4200), 0), .035, .015), (gear(r), .06, .02)), 1.45, end=-46)
@sfx('step_lead', 5)
def _(r, i):
    """The roofs: a foot on lead. It gives, and is not grateful for it."""
    return finish(mix((leadsheet(r, .3, 96, .0030), 1), (leadsheet(r, .25, 108, .0036), .55, .036 * jit(r, .15)), (norm(lp(cloth(r, .14, 300, 1700), 1900), 0), .12, .01), (norm(bubbles(r, .16, 40, 700, 2400) + 1e-9, 0), .03, .02), (gear(r), .06, .02)), 1.35, end=-46)
@sfx('step_oak', 6)
def _(r, i):
    """The gallery: old boards, dry, a hand thick. A round knock and a word from the joist."""
    f = 150 * jit(r, .08); return finish(mix((oakboard(r, .32, f), 1), (plank(r, .24, f * 1.14, .05, .0018), .42, .040 * jit(r, .15)), (creak(r, .20, 44, 24, 380 * jit(r, .1), 6, .035), .13 * r.uniform(.3, 1), .06), (gear(r), .05, .02)), 1.45, end=-46)
@sfx('step_puddle', 6)
def _(r, i):
    """Granite with a finger of rain on it."""
    return finish(mix((splash(r, .36, .32 * jit(r, .12), .8), 1), (boot(r, (np.array([980, 1650, 2700]) * jit(r, .06), np.array([1, .7, .4]), np.array([.013, .009, .006])), box_modes(r, 138, .022), .030, .0006, .24, 0), .55, .002), (norm(bubbles(r, .26, 70, 1100, 3600) + 1e-9, 0), .24, .06)), 1.4, end=-46, fade=.08)

# ── Bullets ──────────────────────────────────────────────────────────────────
@sfx('imp_saltstone', 6, q=3)
def _(r, i):
    """Into a white wall: a tock, a puff, a handful of it on the floor."""
    return finish(mix((burst(r, .11, [(260, .05, 1), (760, .038, 2), (2300, .024, 1), (6500, .014, -2)], .0002), 1), (saltblock(r, .26, 380 * jit(r, .12), .040, .0004), .75), (rubble(r, .4, 8, .22, 500, 2600), .38, .03), (norm(crunch(r, .26, curve(.26, (0, 3800), (.05, 900), (.26, 0)), 900, 5600, .5), 0), .32, .004), (thump(.13, 182, 88, .010, .024), .6)), 1.5, end=-46, fade=.1)
@sfx('imp_granite', 6, q=3)
def _(r, i):
    """Into a dark one: a crack, and it goes somewhere else."""
    return finish(mix((burst(r, .08, [(800, .024, 0), (2200, .020, 2), (5600, .014, 2), (11000, .009, 0)], .0001), 1), (granite(r, .22, 1500 * jit(r, .1), .0002), .85), (chips(r, .3, 5, .14, 2200, 7000), .24, .015), (norm(np.sin(phase(2600 * jit(r, .2) * (1 - .35 * T(.12) / .12))) * dec(.12, .03, .002), 0), .035 * r.uniform(0, 1.4), .008), (thump(.11, 210, 112, .008, .018), .4)), 1.6, end=-46, fade=.08)
@sfx('imp_lead', 5, q=3)
def _(r, i):
    """Lead on lead. They knew each other."""
    return finish(mix((leadsheet(r, .3, 142 * jit(r, .12), .0011), 1), (burst(r, .07, [(300, .035, 1), (900, .025, 1), (2600, .012, -2)], .0003), .8), (thump(.18, 190, 78, .011, .03), .7)), 1.5, end=-46, fade=.08)
@sfx('imp_oak', 6, q=3)
def _(r, i):
    """A pew: a knock as deep as the wood is old, and a splinter."""
    f = 205 * jit(r, .14); return finish(mix((plank(r, .3, f, .07, .0004), 1), (burst(r, .08, [(420, .035, 0), (1300, .026, 1), (4200, .015, 0)], .0001), .75), (thump(.16, 165, 84, .010, .028), .65), (norm(crunch(r, .14, 1700, 1100, 5600, .6), 0), .26, .004)), 1.5, end=-46, fade=.08)
@sfx('imp_gilt', 5, q=3)
def _(r, i):
    """Gold leaf on brass on salt: it sounds like a great deal of money for about as long as a blink, and then like what is under it."""
    d = .7; f = 1080 * jit(r, .08); return finish(mix((norm(ring(hitpulse(N(.5), 0, .00015), (f * np.array([1, 1.004, 1.5, 2.51, 3.9]), np.array([1, .8, .6, .5, .3]), np.array([.13, .12, .08, .05, .03]))), 0), .85), (burst(r, .07, [(900, .022, 0), (3000, .018, 2), (8500, .011, 1)], .0001), .8), (saltblock(r, .24, 420, .035, .0005), .6, .003), (norm(modal(.4, np.array([3400, 4700, 6100]) * jit(r, .1), [1, .6, .4], [.08, .05, .03], .4), 0), .14, .03), dur=d), 1.55, end=-46, fade=.12)

# ── Verger ───────────────────────────────────────────────────────────────────
@sfx('verger_step', 6, q=4)
def _(r, i):
    """Long thin feet, a stick, and the drip off an umbrella: tap, and tap."""
    return finish(mix((granite(r, .14, 1500 * jit(r, .06), .0004), .8), (thump(.10, 150 * jit(r), 92, .008, .02), .7), (clack(r, 1750 * jit(r, .05), .02, .0003, 340, .5, .12, .08, 2), .40, .055), (drop11(r, r.uniform(1100, 1900)), .16, .09), (servo(r, .12, 300, 460, 9), .06, .01)), 1.4, end=-46, fade=.05)
@sfx('verger_bell', 3, q=3)
def _(r, i):
    """A brass handbell, twice, by the wrist: this way, please. The second is the one that hurts."""
    d = 2.6; f = 880 * (1, 1.012, .99)[i]; h = lambda v: norm(ring(hitpulse(N(2.0), 0, .0002), (f * np.array([1, 1.004, 2.0, 2.42, 3.01, 4.2, 5.5]), np.array([1, .85, .6, .5, .5, .3, .18]) * v ** (np.arange(7) * .15), np.array([1.1, 1.0, .6, .45, .4, .22, .12]))), 0) * v; return finish(space(mix((h(.55), 1), (h(1.0), 1, .22), (norm(np.sin(phase(np.full(N(1.0), f / 4))) * dec(1.0, .26, .003), 0), .30, .22), (clack(r, 2400, .02, .0003, 420, .4, .15, .06, 2), .3, .22), dur=d), naveir(1.8, 1130), .18, 200), 1.45, end=-46, fade=.6)
@sfx('verger_umbrella', 3, q=3)
def _(r, i):
    """Up. Eight ribs and two metres forty of sheet lead: it does not go `fwup`, it goes `fwomp`."""
    d = 1.1; x = np.zeros(N(.3)); [add(x, clack(r, 1500 * jit(r, .05), .02, .0003, 320, .5, .12, .07, 2), .015 * k, .6) for k in range(8)]; return finish(space(mix((clack(r, 1200, .04, .0004, 240, .7, .2, .12, 3), .5), (scrape(r, .16, 700, 3600, None, 60), .4, .01), (norm(x, 0), .45, .12), (skin(r, .5, 84, 1.2, .09), 1, .17), (leadsheet(r, .4, 102), .7, .17), (norm(svf(pink(.22, r), 300, .9) * np.sin(np.pi * T(.22) / .22), 0), .5, .06), dur=d), closeair(.8, 1131), .14, 90), 1.4, end=-46, fade=.15)
@sfx('verger_full', 2, q=3)
def _(r, i):
    """Full. There is a bath over its head; the ribs say so one after another; the knees go; and it turns inside out, and it was all for nothing."""
    d = 2.0; x = np.zeros(N(.5)); [add(x, creak(r, .2, 24 + 8 * k, 40 + 10 * k, 300 * 1.1 ** k, 7, .06), .05 * k, .5 + .1 * k) for k in range(5)]  # src/enemies/verger.js turns it inside out 0.3 s in
    return finish(space(mix((norm(svf(pink(.34, r), 260 + 500 * T(.34) / .34, 2, 'bp') * T(.34) / .34, 0), .5), (norm(x, 0), .8), (norm(bubbles(r, .5, 260, 240, 1300), 0), .4), (tear(r, .16, 500, 4200), .45, .28), (skin(r, .5, 70, 1.3, .10), 1, .30), (splash(r, 1.4, 2.0), 1, .34), (thump(.5, 100, 44, .026, .09), .8, .42), (norm(clatter(r, .7, 6, (700, 2600), (.03, .16)), 0), .32, .46), dur=d), closeair(1.0, 1132), .15, 70), 1.5, end=-46, fade=.4)
@sfx('verger_die', 3, q=3)
def _(r, i):
    """It folds up. The handbell goes down the nave by itself, for quite a way."""
    d = 2.4; h = lambda v: norm(ring(hitpulse(N(.5), 0, .0002), (900 * jit(r, .02) * np.array([1, 2.0, 2.42, 3.01]), np.array([1, .6, .5, .4]), np.array([.22, .14, .10, .08]))), 0) * v; x = np.zeros(N(1.7)); t, g = .30, .20
    while t < 1.2: add(x, h(1 - .5 * t), t); t += g * jit(r, .15); g *= .84
    return finish(space(mix((collapse(r, 1.0, 7, (700, 3600), (.03, .14), (156, 68)), 1), (powerdown(r, .55, 520 * jit(r, .08), 96, .13), .35), (norm(x, 0), .42), (skin(r, .4, 90, 1, .08), .5, .12), (norm(bubbles(r, .6, 90, 400, 1800), 0), .16, .25), dur=d), naveir(1.5, 1133), .15, 80), 1.5, end=-46, fade=.4)

# ── Mason ────────────────────────────────────────────────────────────────────
def scaffold(r, dur=.5, f=310, v=1.0): return norm(mix((railring(r, f * jit(r, .06), .22, dur), 1), (railring(r, f * 1.34 * jit(r, .06), .18, dur), .6, .015), (plank(r, min(dur, .3), 170, .06), .4)), 0) * v
@sfx('mason_step', 5, q=3)
def _(r, i):
    """Poles, planks, a hod, a quarter of a ton of blocks, on two flat feet. Everything on it moves a little later than it does."""
    return finish(mix((thump(.42, 94 * jit(r), 42, .024, .07, 1, 1.7, .0015), 1), (granite(r, .2, 760, .0008), .45), (scaffold(r, .4, 330), .38, .030), (saltblock(r, .2, 300, .03), .35, .055), (saltblock(r, .2, 370, .03), .25, .09), (servo(r, .3, 58, 130, 9), .12, .02)), 1.5, end=-46, fade=.1)
@sfx('mason_take', 3, q=3)
def _(r, i):
    """A chisel, two blows, and a block out of the nearest wall: he works quickly and he does not ask whose it is."""
    d = 1.3; c = lambda: mix((clack(r, 2300 * jit(r, .04), .06, .0002, 420, .6, .2, .10, 3), 1), (saltblock(r, .2, 520, .03, .0004), .8, .002)); return finish(space(mix((c(), .7), (c(), .9, .17), (scrape(r, .40, 260, 2200, None, 26), .75, .34), (norm(crunch(r, .4, 1500, 700, 4200, .6), 0), .4, .34), (saltblock(r, .3, 230, .06, .0014), .8, .74), (rubble(r, .5, 7, .25, 400, 2200), .35, .70), dur=d), closeair(.9, 1134), .14, 90), 1.45, end=-46, fade=.2)
@sfx('mason_throw', 3, q=3)
def _(r, i):
    """A block of salt the size of a loaf tin for giants, by the arm of a crane."""
    d = 1.0; return finish(space(mix((servo(r, .45, 80, 300, 11, .5, .1), .5), (scaffold(r, .4, 280), .35, .05), (clack(r, 620, .06, .0007, 170, 1.1, .15, .2, 3), .6, .28), (whoosh(r, .55, 130, 1100, .35, 1, 1.5), 1, .24), (thump(.25, 120, 58, .018, .05), .6, .28), dur=d), closeair(.8, 1135), .13, 80), 1.45, end=-46, fade=.15)
@sfx('mason_block_land', 4, q=3)
def _(r, i):
    """And it arrives, and becomes several."""
    d = 1.6; return finish(space(mix((burst(r, .24, [(140, .12, 2), (420, .09, 2), (1300, .055, 1), (4200, .03, -2)], .0003), 1), (saltblock(r, .4, 210, .07, .0012), .8), (thump(.5, 112, 46, .026, .085), 1), (rubble(r, 1.0, 20, .55, 320, 2300), .65, .02), (chips(r, .9, 14, .5, 1200, 4600), .22, .03), dur=d), closeair(1.0, 1136), .15, 60), 1.55, end=-46, fade=.25)
@sfx('mason_lay', 3, q=3)
def _(r, i):
    """He puts it back: a trowel of paste, a block, down, tap, tap, tap. It is rather good work. That is the annoying thing."""
    d = 2.1; return finish(space(mix((scrape(r, .26, 900, 4200, None, 55, bar(1500, r, .06, 3000)), .30), (slush(r, .3, dec(.3, .07, .01), .9), .6, .20), (scrape(r, .3, 260, 1900, None, 26), .5, .50), (saltblock(r, .4, 200, .07, .0016), 1, .80), (thump(.4, 110, 54, .022, .06), .8, .80), *((saltblock(r, .2, 540 * 1.06 ** k, .025, .0004), .5 + .1 * k, 1.10 + .17 * k) for k in range(3)), dur=d), closeair(.9, 1137), .15, 90), 1.45, end=-46, fade=.25)
@sfx('mason_coat', 3, q=3)
def _(r, i):
    """The coat comes off: two hundredweight of good dry blocks in the time it takes to say so, and what is inside is a ladder."""
    d = 2.2; return finish(space(mix((norm(fizz(r, .7, 1400) * np.linspace(.3, 1, N(.7)), 0), .30), (slush(r, 1.1, curve(1.1, (0, .2), (.4, 1), (1.1, 0)), 1.5), 1), (norm(boulders(r, 1.3, 7, .6, 1.1), 0), .85, .28), (splash(r, 1.0, 1.3), .5, .45), (scaffold(r, .9, 260), .40, .62), (norm(clatter(r, .9, 5, (500, 2000), (.04, .2)), 0), .22, .66), dur=d), closeair(1.0, 1138), .15, 60), 1.5, end=-46, fade=.35)
@sfx('mason_maul', 3, q=3)
def _(r, i):
    """A maul: an oak barrel on a pole. It is for persuading stones."""
    d = 1.1; return finish(space(mix((servo(r, .36, 66, 230, 11, .15, .3), .4), (whoosh(r, .46, 100, 950, .6, 1, 1.8), .9, .02), (oakboard(r, .5, 92), 1, .30), (thump(.4, 116, 46, .022, .075), 1.1, .30), (scaffold(r, .4, 290), .28, .33), (granite(r, .2, 620), .3, .30), dur=d), closeair(.9, 1139), .13, 60), 1.55, end=-46, fade=.15)
@sfx('mason_die', 2, q=3)
def _(r, i):
    """A scaffold comes down as scaffolds do: the top first, then for a very long time the rest, and last one plank."""
    d = 3.8; x = punch(boom(r, .9, (112 * jit(r), 40, .034, .12, 1), [(58, .45, 1), (160, .38, 2), (440, .27, 2), (1300, .17, 1), (4000, .09, -1)], .005), BANG, .12, 4.5); y = np.zeros(N(2.6)); [add(y, scaffold(r, .8, 210 * 2 ** r.random()), t, r.uniform(.4, 1)) for t in np.sort(r.beta(1.1, 1.6, 11) * 1.5)]; return finish(space(mix((x, .9), (collapse(r, 1.6, 9, (240, 1900), (.06, .34), (102, 40), HUGE), .7, .3), (norm(y, 0), .65, .18), (norm(boulders(r, 1.8, 7, .9, 1.05), 0), .55, .35), (rubble(r, 1.8, 26, 1.1, 300, 2000), .4, .4), (powerdown(r, 1.3, 180, 38, .4, 2.4), .32, .05), (plank(r, .5, 140, .12, .002), .5, 2.72), (plank(r, .4, 155, .09, .002), .3, 2.93), dur=d), naveir(2.0, 1140), .16, 42), 1.5, end=-46, fade=.5)

# ── Whoever is under it ──────────────────────────────────────────────────────
@sfx('robot_drenched', 4, q=3)
def _(r, i):
    """Two tonnes of water on somebody with relays: a slap, a word with bubbles in it, and a small dry `tz` where it should not be wet."""
    d = 1.5; L = .5; k = jit(r, .12); u = T(L) / L; cry = throat(r, L, (300 - 130 * u + 40 * np.sin(phase(np.full(N(L), 19.0)))) * k, [(700, 4, 1), (1500, 5, .7), (2700, 6, .3)], 3, .4) * np.minimum(1, u * 40) * (1 - u) ** .6; return finish(space(mix((splash(r, 1.2, 1.4), 1), (thump(.4, 124, 48, .022, .07), .7), (cry, .45, .05), (norm(bubbles(r, .7, 260 * np.linspace(1, .1, N(.7)), 300, 1500), 0), .5, .10), (sparks(r, .5, curve(.5, (0, 500), (.5, 5)), 2200, 8000), .15, .20), (norm(clatter(r, .7, 5, (600, 2800), (.03, .14)), 0), .26, .30), dur=d), closeair(.9, 1141), .14, 80), 1.5, end=-46, fade=.25)
@sfx('robot_fall_crypt', 4, q=3)
def _(r, i):
    """All that way, with their hats on: a yelp that gets smaller, and then from downstairs, in another room, everything they were carrying."""
    d = 2.6; L = .55; k = jit(r, .12); u = T(L) / L; cry = throat(r, L, 420 * 2 ** (-1.0 * u ** 1.3) * k, [(900, 4, 1), (1800, 5, .8), (2900, 6, .3)], 2.6, .25) * np.minimum(1, u * 30) * (1 - u) ** .7; below = lp(mix((collapse(r, 1.2, 8, (360, 2400), (.05, .22), (130, 50)), 1), (splash(r, 1.0, 1.4), .7, .02)), 2400); w = space(below, cryptir(1.6, 1142), .5, 60); return finish(space(mix((cry, .55), (norm(w, 0), 1, .62), dur=d), naveir(1.2, 1143), .08, 80), 1.45, end=-46, fade=.35)

# ── The end of it ────────────────────────────────────────────────────────────
@sfx('penny_dish', 1, q=3)
def _(r, i):
    """One penny, in a brass dish the size of a cartwheel, in an empty church. It rolls first."""
    d = 6.5; L = 1.5; u = T(L) / L; roll = norm(ring(unit(bp(white(L, r), 1500, 7000)) * (.4 + .6 * np.abs(np.sin(phase(2.2 + 9 * u ** 2)))) * .05, (np.array([2900, 2909, 5200.]), np.array([1, .8, .4]), np.array([.05, .05, .03]))) * (1 - .4 * u), 0); dish = lambda v: norm(modal(3.2, 349.2 * np.array([1, 1.003, 2.32, 3.9, 5.6]), [1, .8, .5, .3, .15], [2.4, 2.2, 1.1, .5, .25], .4), 0) * v; return finish(space(mix((penny(r, .5, 2900), .7), (roll, .35, .10), (penny(r, 1.7, 2900), 1, 1.35), (dish(1), .22, .003), (dish(.5), .17, 1.36), dur=d), naveir(4.0, 1144), .30, 200), 1.2, end=-56, fade=1.4)
@sfx('rain_stop', 1, q=4)
def _(r, i):
    """It stops. Not all at once: the roar goes first, and one notices that there were drops in it; then one can count them; lead, stone, water; a gutter says one more thing; and there are three left, and two, and one is waiting for the next one, and it does not come."""
    d = 14.0; b = np.zeros((2, N(d))); L = 6.5; u = T(L) / L; [add(b[c], unit(rain11(rng('stops', c), L, 1200, 800, 5200, 1700 * (1 - .4 * u))) * (1 - u) ** 2.2, 0, .22) for c in range(2)]; t, g, k = 1.0, .030, 0
    while t < 12.2: q = rng('last drops', k); add(b, stereo((leaddrop(q) if q.random() < .4 else drop11(q, q.uniform(640, 1700))) * (1 if t < 9 else .85), q.uniform(-.9, .9)), t, q.uniform(.4, 1) * min(1, .25 + t / 6) * .5); t += g * q.uniform(.6, 1.4); g *= 1.055; k += 1
    add(b, stereo(norm(bubbles(r, 1.2, 40, 260, 900) * np.sin(np.pi * T(1.2) / 1.2), 0), .6), 6.8, .16); return finish(space(b, fit(naveir(2.6, 1145, 2), N(2.6)), .12, 250), 1.15, end=-64, fade=1.5)
@sfx('mirror_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The flats under a hand of still water. It makes no sound, and one hears it do so for miles. People are talking at a table a long way off, or very near, it is not possible to say; a spoon; somebody laughs. A gull has heard about it and come to see. Every so often a ring goes out from something and touches one's boots."""
    d = 40.0; b = np.zeros((2, N(d))); n = N(1.6); H = irn(fit(taps(1.6, [(t, g, f, p) for t, g, f, p in ((.043, .34, 4200, -.7), (.12, .22, 3000, .6), (.31, .24, 2300, -.3), (.62, .15, 1700, .5), (1.05, .09, 1200, -.5))]), n))
    def word(q, f0, m): return np.concatenate([np.concatenate([throat(q, a, f0 * (1 + .12 * math.sin(j * 2.1) - .08 * j / m), [(q.uniform(340, 720), 4, 1), (q.uniform(950, 2000), 6, .5), (2600, 6, .15)], 1.2, .05, .25) * np.sin(np.pi * T(a) / a) ** .6, np.zeros(N(q.uniform(.01, .07)))]) for j in range(m) for a in (q.uniform(.09, .2),)])
    for k in range(15): q = rng('far voices', k); put_(b, word(q, (124, 205, 158, 236)[int(q.integers(4))] * jit(q, .08), int(q.integers(3, 9))), 2.6 * k + q.uniform(-.8, .8), .038 * q.uniform(.4, 1), .45 + .3 * q.uniform(-1, 1), 1300)
    for t in (11.7, 31.9): q = rng('laugh', t); put_(b, np.concatenate([np.concatenate([throat(q, .10, 250 * .95 ** j, [(700, 4, 1), (1300, 5, .5)], 1.2, .05, .4) * np.sin(np.pi * T(.1) / .1), np.zeros(N(.07))]) for j in range(5)]), t, .030, .4, 1700)
    for t in (4.4, 9.1, 17.3, 24.0, 34.6): q = rng('spoon', t); f = q.uniform(1900, 3100); put_(b, modal(.35, f * np.array([1, 1.7, 2.6]), [1, .5, .3], [.12, .07, .04], .3), t, .016, .5, 4200)
    for t, p, m in ((14.2, -.7, 4), (27.8, -.2, 3), (36.4, .1, 2)):
        for j in range(m): q = rng('gull', t, j); L = .42 - .05 * j; u = T(L) / L; f = 1150 * (1 + .55 * np.sin(np.pi * u ** .6)) * (1 - .1 * j); put_(b, (np.sin(phase(f)) + .5 * np.sin(phase(f * 2)) + .25 * np.sin(phase(f * 3))) * np.sin(np.pi * u) ** .7 * (1 + .3 * wander(L, 30, q)), t + .50 * j, .020 * (1 - .15 * j), p + .06 * j, 3600)
    for t in np.sort(r.uniform(0, d, 9)): put_(b, drop11(r, r.uniform(500, 900)), t, .030 * r.uniform(.4, 1), r.uniform(-.9, .9), 2600)
    b = wetroom(b, H, .6); return b + np.stack([unit(lsvf(lnoise(d, band(100, 2400, -.9), r), 360 * 2 ** (.5 * wander(d, .12, r, True)), .8)) * .0040 + unit(bubbles(r, d, 5, 240, 700, True, 8)) * .004 for _ in range(2)])
