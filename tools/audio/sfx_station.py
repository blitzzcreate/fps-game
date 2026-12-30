"""The electric works. Everything here has one note and does not know that it has: fifty cycles, a G a third of a semitone sharp, and what hangs on it. Close to a bar one hears the hundred, off a gantry the hundred and a hiss, in the cell house only that something
is on; and before anything strikes it leans on the note, for as long as there is to get out of the way (`breaker_buzz`). A strike is not an explosion. It is a switch going home, a hum with its teeth in it for a second and a half, and then brine, hissing dry.
Three things tell current apart from Dispatch's: it is lower, it is wet, and it does not sing. Three materials are new: a pan, which is baked clay with a skin of salt; porcelain, which is the only thing on the flats that breaks with a clean note; and crystal, which is
glass that has grown: hard, bright, and it creaks before it rings. The two plates are a round one, a knife switch's own brass (a D, the fifth, and it is a little sharp), and a square one, enamel on an iron pipe with water behind it (a B, and it gulps)."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring, arcing, pebbles
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders
from sfx_cut import lap_, splash, rush, stone, irn
import sfx_cut
from voicing import STEEL, HUGE, BANG

MAINS = 50.0; FIFTH = 151.3; D5, B4 = 605.2, 500.0

def bubbles(r, dur, dens, *a, **k):
    """As on the Cut, but there is always at least one."""
    x = sfx_cut.bubbles(r, dur, dens, *a, **k); return x if np.abs(x).max() > 1e-6 else sfx_cut.bubbles(r, dur, np.zeros(N(dur)) + 12 / dur, *a, **k)

# ── What it is made of ───────────────────────────────────────────────────────
@lru_cache(None)
def pansair(dur=1.8, seed=0, ch=1):
    """Out on the pans: clay banks to the knee, a brick wall a long way off, and hot air, which carries nothing far."""
    r = rng('pansair', seed); e = taps(dur, [(t, g, f, p) for t, g, f, p in ((.013, .30, 4200, -.5), (.034, .22, 3400, .6), (.091, .16, 2600, -.8), (.19, .13, 1900, .7), (.34, .08, 1400, -.2)) if t < dur - .03]); d = fit(decay_ir(dur, [(90, dur * .7, .6), (280, dur * .6, .8), (900, dur * .4, .5), (3000, dur * .2, .2)], r, 2, .05, .06), e.shape[-1]); x = e + .22 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def cells(dur=1.8, seed=0, ch=1):
    """The cell house: brick to the shoulder, slate to the knee, glass teeth overhead. Forty metres of hard wet floor with rows of troughs that comb the echo."""
    r = rng('cells', seed); e = taps(dur, [(t, .50 * .85 ** k, 7600 * .91 ** k, r.uniform(-.9, .9)) for k, t in enumerate((.014, .023, .031, .047, .062, .079, .101, .128, .16, .20, .25)) if t < dur - .03])
    for k in range(1, 8): add(e, stereo(lp(fades(np.eye(1, N(.01))[0], 0, .001), 6500 * .88 ** k, 1), .7 * (-1) ** k), .0125 * k + .02, .22 * .8 ** k)  # trough, aisle, trough
    d = fit(decay_ir(dur, [(100, dur * .6, .5), (320, dur * .85, .9), (1100, dur * .85, 1), (3400, dur * .6, .7), (8000, dur * .3, .3)], r, 2, .018, .03), e.shape[-1]); x = e + .55 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def mains(r, d, parts_=((1, .35), (2, 1), (3, .5), (4, .5), (6, .35), (8, .2), (10, .14), (14, .07)), drift=.0, loop=False):
    """The note. drift: how unevenly it is loaded."""
    g = 1 + drift * wander(d, 3, r, loop); p = ptone(np.full(N(d), MAINS)) if loop else phase(np.full(N(d), MAINS)); return unit(sum(np.sin(p * k + r.uniform(0, 6)) * a for k, a in parts_)) * g
def corona(r, d, dens=60, loop=False, lo=2200, hi=9500):
    """Air that is about to give in: a hiss that comes and goes a hundred times a second, with a spit in it."""
    p = ptone(np.full(N(d), MAINS)) if loop else phase(np.full(N(d), MAINS)); g = np.abs(np.sin(p)) ** 4; n = lnoise(d, band(lo, hi, -.2), r) if loop else unit(bp(white(d, r), lo, hi)); return unit(n * (.15 + g)) + .5 * unit(sparks(r, d, dens, lo, hi, loop) + 1e-9)
def snarl(r, d, env, bite=1.0):
    """Taking hold of something: the hundred with its teeth in, and the spit."""
    return norm((unit(sat(mains(r, d, tuple((k, 1 / k ** .45) for k in range(1, 15))) * .8, 3.2)) * .7 + unit(arcing(r, d, 1)) * .55 * bite + unit(sparks(r, d, 420, 1700, 8500)) * .35 * bite) * env, 0)
def tink(r, v=1.0, k=1.0):
    """One small gong of a telephone, touched."""
    f = 1318 * k; return norm(ring(hitpulse(N(.7), 0, .0002), (f * np.array([1, 1.004, 2.02, 2.71, 3.4]), np.array([1, .8, .35, .5, .2]), np.array([.45, .40, .25, .16, .10]))), 0) * v
def phone(r, dur=1.3):
    """Two gongs and a hammer between them, twenty to the second."""
    n = N(dur + .6); x = np.zeros(n); y = np.zeros(n); t, k = 0.0, 0
    while t < dur: add((x, y)[k % 2], hitpulse(N(.01), 0, .0002, r.uniform(.75, 1)), t); t += .05 * jit(r, .04); k += 1
    m = lambda f: (f * np.array([1, 1.004, 2.02, 2.71, 3.4]), np.array([1, .8, .35, .5, .2]), np.array([.5, .45, .25, .16, .10])); return norm(ring(x, m(1318)) + ring(y, m(1661)), 0)
def china(r, f=1900, dur=.5, t=.16, w=.00012):
    """Porcelain, whole: a clean high note and no time for it."""
    return norm(ring(hitpulse(N(dur), 0, w), (f * jit(r, .05) * np.array([1, 1.63, 2.34, 3.18, 4.4]), np.array([1, .7, .5, .35, .2]), t * np.array([1, .8, .6, .4, .3]))), 0)
def sherds(r, dur, n, span, lo=1500, hi=6800):
    """And not whole: heavy white pieces, each with a note of its own, that do not bounce twice."""
    x = np.zeros(N(dur)); [add(x, china(r, lo * (hi / lo) ** r.random(), .16, r.uniform(.015, .07)), min(t, dur - .17), r.lognormal(-.9, .55)) for t in np.sort(r.beta(1, 2.3, n) * span)]; return norm(x + 1e-12, 0)
def facets(r, dur, dens, lo=1300, hi=6200, e=None):
    """Crystal, growing or going: small square glass edges, one on the next."""
    m = 36; gl = N(.09); bank = np.zeros((m, gl))
    for k in range(m): f = lo * (hi / lo) ** r.random(); bank[k] = fades(modal(.09, f * np.array([1, 2.13, 3.46]), [1, .45, .2], np.array([.040, .022, .010]) * r.uniform(.4, 1.6), .5), .0001, .006) * (lo / f) ** .4
    at = scatter(dur, dens * (e if e is not None else 1), r); return norm(grains(N(dur), bank, at, r.lognormal(-1.1, .8, len(at)), r.uniform(.85, 1.2, len(at)), r.integers(0, m, len(at))) + 1e-12, 0)
def seam_(r, d, a, b, f=700):
    """A crystal under strain: it creaks like glass in a frame."""
    return norm(groan(r, d, np.linspace(a, b, N(d)), (f * np.array([1, 1.47, 2.13, 2.9, 3.9]) * jit(r, .04), np.array([1, .8, .6, .4, .3]), np.array([.10, .08, .06, .04, .03])), np.sin(np.pi * T(d) / d) ** .6, .3)[:N(d)], 0)
def chimes(r, dur, notes, t=.9, v=(1, .85, .8, .7, .6), step=.05):
    x = np.zeros(N(dur)); [add(x, norm(modal(max(.2, dur - k * step), f * np.array([1, 1.003, 2.13, 3.46]), [1, .7, .3, .12], t * np.array([1, .9, .35, .15]), .3), 0), k * step, v[k % len(v)]) for k, f in enumerate(notes)]; return norm(x, 0)
def boil(r, d, e, f=2600):
    """Brine going off as steam: a hiss with a bubble in it, which gets higher and thinner as there is less to boil."""
    u = T(d) / d; return norm((unit(svf(white(d, r), f * (.6 + 1.1 * u), .8, 'bp')) * .7 + unit(bubbles(r, d, 900 * (1 - .8 * u) * e + 3, 260, 1900) + 1e-9) * .55 + unit(crunch(r, d, 1400 * u * e + 5, 1800, 8000, .3) + 1e-9) * .35) * e, 0)
def knifeswitch(r, v=1.0, f=430):
    """A copper blade as long as a forearm goes home between two jaws: a bang, a slap of marble behind it, and the jaws ring."""
    m = (f * jit(r, .03) * np.array([1, 1.006, 1.52, 2.76, 2.78, 5.4]), np.array([1, .8, .4, .6, .5, .25]), np.array([.75, .7, .35, .30, .28, .12])); return norm(mix((norm(ring(hitpulse(N(.9), 0, .00035), m), 0), .75), (clack(r, 760 * jit(r), .08, .0005, 145, 1.4, .3, .3, 4), 1), (stone(r, .24, 420, .0008), .45, .002), (thump(.3, 142, 62, .014, .045), .9, .001)), 0) * v
def wheelwork(r, d, v=1.0):
    """An iron hand wheel on a dry spindle."""
    return norm(mix((creak(r, d, 16, 30, 260 * jit(r, .05), 9, .08), 1), (norm(chainrun(r, max(d, .2), 4, (500, 1300), .05), 0), .2)), 0) * v
def geared(r, d, f0=46, f1=118, teeth=17): return norm(mix((servo(r, d, f0, f1, teeth, .12, .16, 1.2, .02), 1), (norm(mains(r, d) * curve(d, (0, 0), (.03, 1), (d - .1, 1), (d, 0)), 0), .25)), 0)
def put_(b, x, t, a, pan=0.0, fc=None): add(b, stereo(lp(norm(x, 0), fc) if fc else norm(x, 0), pan), t, a, True)
def wetroom(b, H, k): return b + np.stack([cconv(b[c], H[c]) for c in range(2)]) * k
def farthunder(r, d=6.0, f=70, v=1.0):
    """What is left of it after four miles of hot air."""
    x = np.zeros(N(d)); [add(x, lp(burst(r, 1.4, [(32, 1.3, 3), (70, 1.1, 3), (160, .7, 0), (360, .4, -6)], r.uniform(.03, .12)), 240), t, r.uniform(.3, 1) * math.exp(-t / 2.6)) for t in np.sort(r.exponential(1.5, 14)) if t < d - 1.5]; return norm(lp(x, 260), 0) * v

# ── The places ───────────────────────────────────────────────────────────────
@sfx('pans_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The pan fields at half past one. Hot air, which is not quite silent. A wind pump goes round because it always has: a canvas sail, a crank, a stroke, and it lifts a cupful. The brine ticks as it dries. Twice in half a minute, a long way behind the works, something is moved across a floor."""
    d = 34.0; b = np.zeros((2, N(d))); H = irn(fit(pansair(1.6, 1000, 2), N(1.6)))
    for k, t in enumerate(np.arange(0, d, 3.4)): q = rng('windpump', k); put_(b, creak(q, 1.1, 6, 13, 230 * jit(q, .03), 9, .12), t + .1, .055, -.55, 2600); put_(b, mix((clack(q, 520, .05, .0009, 150, 1.2, .1, .2, 3), 1), (plank(q, .3, 150, .07, .002), .8)), t + 1.35, .040, -.55, 1900); put_(b, lap_(q, .7, 360), t + 1.6, .040, -.5, 1700); [put_(b, norm(svf(pink(.7, q), 340, 1.1, 'bp') * np.sin(np.pi * T(.7) / .7) ** 1.5, 0), t + o, .026, -.6, 900) for o in (0, .85, 1.7, 2.55)]
    for t in np.sort(r.uniform(0, d, 120)): put_(b, crunch(r, .03, 260, 1800, 7000, .3) + 1e-9, t, .030 * r.lognormal(-.5, .7), r.uniform(-.95, .95), 6500)
    for t in np.sort(r.uniform(0, d, 13)): put_(b, bubbles(r, .25, 9, 700, 1700) + 1e-9, t, .020, r.uniform(-.9, .9), 2600)
    for t, p, v in ((7.8, .5, .8), (24.6, .75, 1)): put_(b, farthunder(rng('far off', t), 7), t, .17 * v, p, 200)
    b = wetroom(b, H, .3); hum = lp(mains(r, d, loop=True), 260, 2, True); L = [unit(lsvf(lnoise(d, band(140, 3600, -.8), r), 420 * 2 ** (.6 * wander(d, .14, r, True)), .8)) * (.7 + .3 * wander(d, .17, r, True)) * .018 for _ in range(2)]; return b + np.stack(L) + stereo(hum) * .005
@sfx('cell_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The cell house. One note, from everywhere, that does not breathe. In each of the troughs a fizz as if somebody had just poured something; brine finds a drain; a relay changes its mind on the gallery. Daylight has no sound, but one listens for it."""
    d = 30.0; b = np.zeros((2, N(d))); H = irn(fit(cells(1.8, 1001, 2), N(1.8)))
    for t in np.sort(r.uniform(0, d, 34)): put_(b, bubbles(r, .3, 14, 800, 2600) + 1e-9, t, .05 * r.uniform(.3, 1), r.uniform(-.95, .95), 4200)
    for t, p in ((3.1, .7), (10.4, -.5), (17.7, .4), (25.2, -.8)): q = rng('drain', t); put_(b, mix((norm(svf(pink(1.6, q), 300 + 240 * T(1.6) / 1.6, 2.2, 'bp') * np.sin(np.pi * T(1.6) / 1.6), 0), .6), (norm(bubbles(q, 1.6, 60, 240, 900), 0), 1)), t, .055, p, 1500)
    for t, p in ((5.6, -.6), (5.9, -.6), (14.2, .6), (21.9, -.6), (22.4, -.5)): put_(b, relaybox(r, 1300), t, .035, p, 4200)
    b = wetroom(b, H, .5); m = mains(r, d, ((1, .4), (2, 1), (3, .4), (4, .45), (6, .28), (8, .10)), .05, True); fifth = np.sin(ptone(np.full(N(d), FIFTH))); L = [m * .045 * (1 + .12 * wander(d, .3, r, True)) + fifth * .013 * (1 + .3 * wander(d, .2, r, True)) + unit(lnoise(d, band(2600, 9000, -.3), r)) * .0075 + unit(bubbles(r, d, 700, 1500, 6000, True, 4)) * .011 for _ in range(2)]; return b + np.stack(L)
@sfx('yard_hum_loop', 1, loop=True, q=6)
def _(r, i):
    """The switchyard: transformers, each the size of a cottage, all saying the same thing and none quite at the same time, so that it goes slowly in and out as one walks. Cooling fins tick. The strings overhead hiss, and on a day like this they spit."""
    d = 24.0; b = np.zeros((2, N(d))); H = irn(fit(pansair(1.4, 1002, 2), N(1.4)))
    for t in np.sort(r.uniform(0, d, 26)): put_(b, clack(r, 2200 * jit(r, .3), .02, .0003, 380, .4, .1, .06, 2), t, .035 * r.uniform(.3, 1), r.uniform(-.9, .9), 5200)
    for t in np.sort(r.uniform(0, d, 9)): put_(b, arcing(r, .16, dec(.16, .04)), t, .045 * r.uniform(.4, 1), r.uniform(-.9, .9), 6500)
    b = wetroom(b, H, .25); L = [mains(r, d, ((1, .25), (2, 1), (3, .3), (4, .75), (6, .45), (8, .3), (10, .2), (12, .12), (16, .06)), .10, True) * .060 * (1 + .30 * wander(d, .35, r, True)) + corona(r, d, 40, True, 3000, 11000) * .0095 * (1 + .4 * wander(d, .5, r, True)) for _ in range(2)]; return b + np.stack(L)
@sfx('beds_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The beds, before anybody has come out: brick on one side, the sky on the other four. A gantry rail that has been in the sun, wind in a lattice, nine pans, and the thing they are nine pans for, humming through the wall of the battery house. The thunder is nearer."""
    d = 32.0; b = np.zeros((2, N(d))); H = irn(fit(pansair(1.8, 1003, 2), N(1.8)))
    for t, p in ((2.7, -.7), (9.9, .5), (16.8, .8), (24.0, -.4)): q = rng('gantry sun', t); put_(b, groan(q, 1.5, np.linspace(5, 11, N(1.5)), lattice(q, 96, 14, 1.1))[:N(1.5)] * np.sin(np.pi * T(1.5) / 1.5), t, .05, p, 1300)
    for t in np.sort(r.uniform(0, d, 46)): put_(b, crunch(r, .03, 260, 1800, 7000, .3) + 1e-9, t, .026 * r.lognormal(-.5, .6), r.uniform(-.95, .95), 6000)
    for t in np.sort(r.uniform(0, d, 12)): put_(b, lap_(r, .6, 380), t, .022 * r.uniform(.4, 1), r.uniform(-.8, .8), 1800)
    for t, p, v in ((5.2, .3, 1), (14.9, -.6, .8), (26.1, .6, .9)): put_(b, farthunder(rng('nearer', t), 6), t, .20 * v, p, 260)
    b = wetroom(b, H, .3); return b + np.stack([unit(lsvf(lnoise(d, band(120, 4200, -.7), r), 480 * 2 ** (.7 * wander(d, .22, r, True)), .9)) * .021 + mains(r, d, ((1, .5), (2, 1), (3, .5), (4, .3), (6, .15)), .05, True) * .026 + corona(r, d, 16, True, 3000, 10000) * .0035 for _ in range(2)])
@sfx('station_loop', 1, loop=True, q=5)
def _(r, i):
    """The works under load. Whatever hummed hums harder, and there is a fifth in it now that is a hair too wide, so that the whole place shakes, one and a half times a second, and does not get anywhere."""
    d = 8.0; n = N(d); q = ptone(np.full(n, FIFTH)); L = []
    for c in range(2): h = mains(r, d, ((1, .55), (2, 1), (3, .6), (4, .6), (5, .3), (6, .45), (8, .3), (10, .2), (12, .16), (16, .10), (20, .06)), .06, True) + .8 * unit(np.sin(q + c) + .5 * np.sin(2 * q) + .3 * np.sin(4 * q)); L.append(h * .30 * (1 + .10 * wander(d, .8, r, True)) + corona(r, d, 50, True) * .035)
    return lsat(np.stack(L), 1.7)
@sfx('station_stop', 1, q=4)
def _(r, i):
    """It stops. That takes nine seconds: the note lets go of itself, sinks, turns into a beat, into a tick, into a thing one was only imagining; and after it there is a drip, and a very great deal of air."""
    d = 11.5; L = 8.6; u = T(L) / L; k = np.maximum(.04, 1 - u ** .75); p = phase(MAINS * k); e = (1 - u) ** 1.35 * np.minimum(1, u * 60); x = sat(sum(np.sin(p * j + r.uniform(0, 6)) * a for j, a in ((1, .6), (2, 1), (3.026, .6), (4, .5), (6, .35), (8, .22), (12, .1))) * .5, 1.8) * e; b = np.zeros((2, N(d)))
    add(b, stereo(norm(x, 0)), 0, .9); [add(b[c], norm(corona(r, 3.0, 120) * np.linspace(1, 0, N(3.0)) ** 2, 0), 0, .20) for c in range(2)]; add(b, stereo(knifeswitch(r, 1, 300), -.2), .02, .5)
    for t, p_, v in ((1.3, .5, .5), (2.9, -.6, .4), (4.4, .3, .35), (6.0, -.2, .3)): add(b, stereo(relaybox(r, 1100), p_), t, v)
    for t, f in ((8.4, 1100), (9.7, 930), (10.6, 1240)): add(b, stereo(norm(bubbles(r, .2, 12, f * .9, f * 1.3) + 1e-9, 0), .3), t, .06)
    return finish(space(b, fit(cells(2.0, 1004, 2), N(2.0)), .18, 60), 1.4, end=-56, fade=1.2)

# ── Breakers, bars, pans ─────────────────────────────────────────────────────
@sfx('breaker_ping', 4, q=3)
def _(r, i):
    """The round one: brass, on marble, on a post. A D, the fifth of the place and a little too sharp for it, and the jaws behind it chatter."""
    f = D5 * (1, 1.004, .995, 1.008)[i]; m = (f * np.array([1, 1.003, 1.51, 2.74, 2.76, 5.3]), np.array([1, .8, .4, .7, .5, .25]), np.array([.55, .5, .3, .28, .25, .1])); return finish(space(mix((norm(ring(hitpulse(N(.9), 0, .00013), m), 0), 1), (norm(hp(white(.008, r), 3200) * dec(.008, .0012, .00005), 0), .45), (stone(r, .2, 640, .0004), .35), (relaybox(r, 1500), .35, .028), (relaybox(r, 1350), .22, .049), (arcing(r, .10, dec(.10, .03)), .18, .012)), pansair(.8, 1005), .14, 180), 1.45, end=-46, fade=.15)
@sfx('breaker_buzz', 3, q=3)
def _(r, i):
    """The warning: it leans on the note. The board buzzes, the hundred comes up under it and then the fifth over that, always a hair further than it should go, until something has to happen. 1.25 s; src/audio/station.js starts it as far in as leaves the time there is, so its end is the strike."""
    L = 1.25; d = 1.29; u = T(L) / L; e = (.22 + .78 * u ** 1.4) * np.minimum(1, u * 90) * np.minimum(1, (1 - u) * 70); rat = pulse(np.full(N(L), 100.0 * jit(r, .002)), width=.18); k = jit(r, .01); x = mix((norm(sat(mains(r, L, tuple((j, 1 / j ** .5) for j in range(1, 13))), 1.5 + 2) * e, 0), 1), (norm(bp(rat, 500, 3600) * e, 0), .5), (norm(np.sin(phase(FIFTH * 2 * (1 + .035 * u ** 2))) * e * u, 0), .35), (norm(np.sin(phase(1210 * k * 2 ** (.35 * u))) * e * u ** 2, 0), .14), (norm(corona(r, L, 300) * e * u, 0), .40), (relaybox(r, 1200), .45), dur=d); return finish(x, 1.5, end=-70, fade=.03)
@sfx('breaker_throw', 4, q=3)
def _(r, i):
    """Home. A knife switch thrown by its own spring: a bang with a ring in it, and the spark that jumps while there is still a gap to jump."""
    d = 1.5; return record(space(mix((knifeswitch(r, 1, (430, 418, 441, 425)[i]), 1), (burst(r, .16, [(300, .06, 1), (1000, .05, 2), (3200, .035, 2), (8500, .02, 1)], .0001), .8), (snarl(r, .45, dec(.45, .11, .001)), .55, .004), (norm(chainrun(r, .3, 4, (900, 2400), .05), 0), .12, .05), dur=d), pansair(1.1, 1007), .16, 60), (-6, 0, 0, -1, -1, -2, -3, -6, -13), (-20, 4, .002, .09), 1.6, -46, .25, 40, push=6)
@sfx('bar_live', 3, q=3)
def _(r, i):
    """A hard hum, for as long as it lasts: 1.6 s. The bar pulls at its own insulators a hundred times a second; one can lean on it, and should not."""
    L = 1.62; e = curve(L, (0, 0), (.006, 1), (.10, .82), (1.52, .78), (1.6, .25), (L, 0)); x = mix((norm(sat(mains(r, L, tuple((j, 1 / j ** .42) for j in range(1, 16))) * .9, 3.4) * e, 0), 1), (norm(np.sin(phase(np.full(N(L), FIFTH * 2))) * e, 0), .22), (norm(corona(r, L, 340, False, 1600, 8500) * e, 0), .42), (norm(ring(mains(r, L) * e * .1, bar(214, r, .3, 2400, ratios=RAIL)), 0), .25), (relaybox(r, 1000), .4, 1.60), dur=1.85); return finish(space(x, pansair(.8, 1008), .10, 120), 1.6, end=-50, fade=.12)
@sfx('pan_live', 4, q=3)
def _(r, i):
    """The brine takes it. A slap, flat, right across; then a crackle that has water in it: short bursts running out from the bar, each one a tearing and a gulp, and underneath the note, drowned."""
    L = 1.7; x = np.zeros(N(L)); y = np.zeros(N(L)); [(add(x, arcing(r, .22, dec(.22, r.uniform(.03, .08), .001)), t, r.uniform(.35, 1)), add(y, norm(bubbles(r, .2, 90, 300, 1700) + 1e-9, 0), t + .01, r.uniform(.3, 1))) for t in np.sort(np.concatenate([[0, .05], r.uniform(.08, 1.42, 15)]))]
    e = curve(L, (0, 0), (.004, 1), (.12, .7), (1.45, .6), (L, 0)); return finish(space(mix((norm(x, 0), 1), (norm(y, 0), .55), (splash(r, .5, .8, .6), .55), (norm(lp(sat(mains(r, L) * 1.2, 2.6), 1300) * e, 0), .60), (thump(.3, 130, 58, .018, .05), .6), (norm(svf(white(L, r), 2300, .9, 'bp') * e, 0), .20)), pansair(1.0, 1009), .14, 60), 1.6, end=-48, fade=.15)
@sfx('pan_boil', 3, q=3)
def _(r, i):
    """And goes off as steam: a hiss that has been waiting for it, higher and thinner as there is less left. 2.2 s; the last of it is salt."""
    d = 2.6; L = 2.3; u = T(L) / L; e = np.minimum(1, u * 5) ** 1.2 * (1 - u) ** .9; return finish(space(mix((boil(r, L, e), 1), (norm(svf(pink(L, r), 500 + 300 * wander(L, 8, r), 1.3, 'bp') * e * (1 - u), 0), .5), (norm(facets(r, .9, 90, 2200, 7500), 0), .14, 1.4), dur=d), pansair(.8, 1010), .10, 200), 1.35, end=-46, fade=.5)
@sfx('pan_dry', 4, q=4)
def _(r, i):
    """A pan of clay with a new skin on it, in the sun: it ticks. A crust parts from the crust beside it."""
    d = 1.6; x = np.zeros(N(1.5)); [add(x, norm(mix((modal(.05, 1500 * 2.4 ** r.random() * np.array([1, 1.7]), [1, .5], [.010, .006], .4), 1), (norm(crunch(r, .05, 1800, 1500, 7000, .4) + 1e-9, 0), .7)), 0), t, r.lognormal(-.8, .6)) for t in np.sort(np.append(r.beta(1, 1.7, 12) * 1.35, 0))]; return finish(space(mix((norm(x, 0), 1), (seam_(r, .3, 40, 16, 900), .22, .1), dur=d), pansair(.6, 1011), .10, 300), 1.25, end=-46, fade=.25)

# ── Standpipes ───────────────────────────────────────────────────────────────
@sfx('pipe_ping', 4, q=3)
def _(r, i):
    """The square one: enamel on an iron pipe as thick as a thigh, with water in it to the brim. A B, and it gulps."""
    f = B4 * (1, 1.005, .994, 1.009)[i]; m = (f * np.array([1, 1.004, 1.98, 2.74, 4.1]), np.array([1, .8, .55, .45, .2]), np.array([.7, .65, .35, .25, .1])); u = T(.20) / .20; gulp = np.sin(phase(230 * 2 ** (1.1 * u))) * np.sin(np.pi * u) ** .8; return finish(space(mix((norm(ring(hitpulse(N(1.0), 0, .00018), m), 0), 1), (norm(hp(white(.008, r), 2800) * dec(.008, .0013, .00005), 0), .40), (iron(r, 180, .22, .4, .0010), .55, .001), (thump(.2, 150, 84, .012, .035), .5), (gulp, .40, .05), (norm(bubbles(r, .3, 60, 350, 1300) + 1e-9, 0), .22, .07)), pansair(.9, 1012), .14, 140), 1.45, end=-46, fade=.25)
@sfx('pipe_wheel', 3, q=3)
def _(r, i):
    """The wheel spins open by itself, a turn and a half, and the pipe clears its throat."""
    d = .95; u = T(.7) / .7; return finish(space(mix((clack(r, 620 * jit(r), .06, .0007, 170, 1.1, .15, .2, 3), .6), (wheelwork(r, .7), 1, .02), (norm(svf(pink(.7, r), 190 + 460 * u, 2.4, 'bp') * u * np.minimum(1, (1 - u) * 12), 0), .7), (norm(bubbles(r, .7, 220 * u, 200, 900) + 1e-9, 0), .45), (iron(r, 205, .2, .35, .001), .4, .62), dur=d), pansair(.7, 1013), .12, 120), 1.45, end=-50, fade=.12)
@sfx('pipe_gush', 3, q=3)
def _(r, i):
    """Brine from two metres up on to dry clay, all the pipe can carry, for as long as a deep breath."""
    d = 2.4; L = 2.0; e = curve(L, (0, 0), (.03, 1), (1.0, .85), (1.5, .4), (L, 0)); return finish(space(mix((norm(rush(r, L, 620, False, .8, 0) * e, 0), 1), (splash(r, 1.0, 1.1), .7), (norm(bubbles(r, L, 700 * e + 1, 240, 2000), 0), .55), (norm(ring(unit(pink(L, r)) * e * .1, bar(168, r, .3, 1600, ratios=DRUM)), 0), .3), (thump(.4, 118, 60, .02, .06), .4), dur=d), pansair(1.0, 1014), .13, 70), 1.45, end=-46, fade=.4)
@sfx('pan_flood', 3, q=3)
def _(r, i):
    """And across: a sheet of it two fingers deep that runs over hot clay with a hiss for a front edge, and slaps the far bank."""
    d = 1.9; u = T(1.0) / 1.0; e = np.sin(np.pi * u ** .7) ** .7; return finish(space(mix((norm(svf(pink(1.0, r), 520 + 1500 * u, .9, 'bp') * e, 0), 1), (norm(svf(white(1.0, r), 3400 + 2200 * u, .9, 'bp') * e, 0), .5), (norm(bubbles(r, 1.4, 520 * curve(1.4, (0, .3), (.7, 1), (1.4, 0)), 420, 2600), 0), .6), (lap_(r, .7, 520), .45, .84), (lap_(r, .6, 430), .25, 1.15), dur=d), pansair(.9, 1015), .12, 120), 1.35, end=-46, fade=.4)

# ── Underfoot ────────────────────────────────────────────────────────────────
@sfx('step_pan', 6)
def _(r, i):
    """Dry: baked clay, hollow in places, with a skin of salt on it that gives a hair before the clay does."""
    return finish(mix((boot(r, (np.array([410, 730, 1240, 2100]) * jit(r, .07), np.array([1, .8, .45, .25]), np.array([.026, .018, .011, .006])), box_modes(r, 118, .035), .032, .0009, .24, .06), 1), (norm(crunch(r, .20, curve(.20, (0, 3600), (.05, 900), (.09, 1600), (.20, 0)), 1500, 7000, .5), 0), .50, .002), (gear(r), .06, .02)), 1.4, end=-46)
@sfx('step_brine', 6)
def _(r, i):
    """Wet: ankle deep. The sole slaps the clay under it, and what was there goes up the shin and comes down again."""
    return finish(mix((splash(r, .42, .42 * jit(r, .1), .9), 1), (norm(lp(boot(r, (np.array([380, 690, 1150]), np.array([1, .7, .4]), np.array([.02, .014, .008])), box_modes(r, 112, .03), .034, .0012, .24, .0), 1500), 0), .45), (norm(bubbles(r, .3, 90, 900, 3400) + 1e-9, 0), .28, .08)), 1.4, end=-46, fade=.08)
@sfx('step_board', 6)
def _(r, i):
    """Up: a tarred plank on trestles, with a hand of air under it. The best sound in the works, and one learns to listen for it."""
    f = 172 * jit(r, .10); return finish(mix((plank(r, .30, f, .085, .0016), 1), (plank(r, .22, f * 1.9, .035, .0005), .45, .001), (thump(.24, 116 * jit(r), 64, .014, .05), .75), (plank(r, .2, f * 1.12, .05, .002), .35, .055), (creak(r, .16, 40, 22, 420, 6, .03), .10, .06), (gear(r), .05, .02)), 1.45, end=-46)
@sfx('step_rubber', 5)
def _(r, i):
    """A mat an inch thick, ribbed: a pat, a squeak that thinks better of it."""
    u = T(.09) / .09; sq = norm(np.sin(phase((720 + 260 * u) * jit(r, .15) * (1 + .05 * wander(.09, 60, r)))) * np.sin(np.pi * u), 0); return finish(mix((thump(.16, 128 * jit(r), 78, .012, .030, 1, 1.2, .002), 1), (norm(lp(burst(r, .07, [(300, .03, 1), (900, .02, 0), (2200, .01, -5)], .0008), 2400), 0), .7), (sq, .10 * r.uniform(.2, 1), .05), (gear(r), .07, .02)), 1.3, end=-46)
@sfx('step_crystal', 6)
def _(r, i):
    """Crystal: like walking on a tray of small square glasses."""
    return finish(mix((facets(r, .26, 260, 1500, 6200, curve(.26, (0, 1), (.04, .3), (.08, .7), (.26, 0))), 1), (boot(r, (np.array([980, 1730, 2900]) * jit(r, .06), np.array([1, .7, .5]), np.array([.03, .02, .012])), box_modes(r, 136, .025), .030, .0006, .24, .05), .7), (norm(crunch(r, .18, 2400, 2200, 8500, .4), 0), .35), (gear(r), .04, .02)), 1.4, end=-46)
@sfx('step_slate', 6)
def _(r, i):
    """The cell house: slate, wiped, a little damp. A flat clean clack, thinner than stone."""
    return finish(mix((boot(r, (np.array([760, 1290, 2140, 3500]) * jit(r, .06), np.array([1, .8, .6, .35]), np.array([.020, .015, .010, .006])), box_modes(r, 132, .026), .032, .0006, .24, .08), 1), (stone(r, .16, 690, .0005), .4), (norm(bubbles(r, .16, 26, 900, 2800) + 1e-9, 0), .08, .02), (gear(r), .06, .02)), 1.4, end=-46)

# ── Bullets ──────────────────────────────────────────────────────────────────
@sfx('imp_pan', 6, q=3)
def _(r, i):
    """Baked clay: a tock, and a puff of it."""
    return finish(mix((burst(r, .10, [(320, .045, 1), (900, .035, 2), (2600, .022, 0), (7000, .013, -3)], .0002), 1), (stone(r, .2, 330 * jit(r, .1), .0007), .6), (norm(crunch(r, .20, curve(.20, (0, 4200), (.05, 900), (.20, 0)), 900, 5500, .6), 0), .45, .004), (thump(.12, 190, 96, .009, .02), .6)), 1.5, end=-46, fade=.08)
@sfx('imp_brine', 6, q=3)
def _(r, i):
    """Two fingers of water with a clay floor: a slap, and the floor right behind it."""
    return finish(mix((splash(r, .42, .36 * jit(r, .15), 1), 1), (stone(r, .16, 420 * jit(r, .1), .0006), .45, .002), (burst(r, .05, [(900, .02, 0), (3200, .014, 1), (8000, .009, 0)], .0001), .45), (norm(bubbles(r, .3, 70, 1200, 4200) + 1e-9, 0), .20, .06)), 1.45, end=-46, fade=.08)
@sfx('imp_board', 6, q=3)
def _(r, i):
    """Tarred plank on trestles: a knock with a hollow under it, and a splinter."""
    f = 240 * jit(r, .15); return finish(mix((plank(r, .26, f, .07, .0005), 1), (burst(r, .07, [(500, .03, 0), (1600, .022, 1), (5000, .013, 0)], .0001), .7), (thump(.14, 170, 92, .009, .025), .55), (norm(crunch(r, .10, 1600, 1500, 7000, .5), 0), .22, .004)), 1.5, end=-46, fade=.08)
@sfx('imp_crystal', 6, q=3)
def _(r, i):
    """Into crystal: a crack with edges, a handful of small cubes, and one of them rings."""
    d = .7; return finish(mix((burst(r, .09, [(700, .03, 0), (2000, .024, 2), (5200, .018, 2), (10500, .011, 0)], .0001), 1), (facets(r, .6, 90, 1700, 7000, np.exp(-T(.6) / .10)), .75, .003), (norm(modal(.45, 1720 * jit(r, .18) * np.array([1, 2.13, 3.46]), [1, .4, .2], [.13, .06, .03], .4), 0), .40, .002), (thump(.10, 230, 118, .007, .016), .16), dur=d), 1.6, end=-46, fade=.1)
@sfx('imp_slate', 6, q=3)
def _(r, i):
    """A trough of slate an inch and a half thick: a hard tick, a flake off it, and the brine inside takes note."""
    return finish(mix((burst(r, .08, [(600, .03, 0), (1800, .024, 2), (5000, .016, 1), (10000, .010, -1)], .0001), 1), (stone(r, .22, 820 * jit(r, .1), .0003), .8), (chips(r, .3, 6, .15, 1900, 6500), .28, .015), (thump(.14, 180, 100, .010, .025), .45), (lp(lap_(r, .25, 380), 1400), .10, .02)), 1.55, end=-46, fade=.08)
@sfx('imp_porcelain', 6, q=3)
def _(r, i):
    """Brown glaze and white under it. One clean note, and then it is in pieces, and each of them has one."""
    d = .9; return finish(mix((china(r, 1650 * jit(r, .15), .4, .14), .8), (burst(r, .07, [(900, .02, 0), (3000, .018, 2), (8500, .012, 1)], .0001), .9), (sherds(r, .85, 11, .42), .75, .008), (thump(.10, 240, 130, .007, .015), .3), dur=d), 1.6, end=-46, fade=.15)

# ── Whoever is standing in it ────────────────────────────────────────────────
@sfx('shock_hit', 4, q=3)
def _(r, i):
    """The player's. It is not a blow: it is a hand that closes, from the feet upward, a hundred times a second, and every muscle one has says the same word. Wet at the ankles, tight at the teeth; it lets go with a gasp."""
    d = .95; L = .62; e = curve(L, (0, 0), (.004, 1), (.30, .85), (.45, .35), (L, 0)); f = 100 * jit(r, .01); body = throat(r, L, np.full(N(L), f), [(230, 3, 1), (640, 4, .8), (1350, 5, .4)], 4.5, .4, .15, 'pulse'); gasp = norm(svf(white(.30, r), 1100 + 700 * T(.30) / .30, 1.6, 'bp') * np.sin(np.pi * T(.30) / .30) ** 1.2, 0); return finish(mix((body * e, .75), (snarl(r, L, e), .8), (thump(.3, 138, 48, .020, .065), 1), (splash(r, .4, .6, .7), .30), (cloth(r, .4, 250, 2400, 70), .22, .02), (gasp, .20, .58), dur=d), 1.8, end=-46, fade=.12)
@sfx('robot_shock', 5, q=3)
def _(r, i):
    """A robot's. It has relays where we have nerves, and all of them go over at once: a word begun, a buzz in the middle of it, a clatter, stopped."""
    d = 1.15; k = jit(r, .12); L = .5; u = T(L) / L; e = curve(L, (0, 0), (.004, 1), (.38, .8), (L, 0)); cry = throat(r, L, (240 + 160 * np.sign(np.sin(phase(np.full(N(L), 50.0))))) * k, [(820, 4, 1), (1900, 6, .8), (3200, 6, .4)], 3.4, .3) * e; return finish(space(mix((cry, .6), (snarl(r, L, e), .9), (thump(.25, 150, 60, .015, .045), .7), (norm(sum(fit(np.concatenate([np.zeros(N(t)), relaybox(r, 1500 * jit(r, .2))]), N(.5)) for t in r.uniform(0, .36, 9)), 0), .35), (norm(clatter(r, .6, 5, (700, 3400), (.02, .12)), 0), .32, .30), (sparks(r, .5, curve(.5, (0, 500), (.5, 5)), 2200, 8500), .16, .45), dur=d), pansair(.8, 1016), .13, 90), 1.6, end=-46, fade=.2)
@sfx('pillar_grow', 4, q=3)
def _(r, i):
    """It closes. Salt, out of what was on it and in it: a creak that starts at the feet and climbs, edge on edge on edge, until at the top it finds a note and is a chime; and somebody who was going somewhere is not."""
    d = 1.9; L = .55; u = T(L) / L; k = jit(r, .03); return finish(space(mix((seam_(r, L, 26, 70, 480 * k), .7), (norm(np.sin(phase(330 * k * 2 ** (2.0 * u))) * u ** 1.3 * np.minimum(1, (1 - u) * 16), 0), .16), (facets(r, L, 700, 900, 5200, .2 + u), .9), (thump(.25, 150, 82, .014, .04), .45, .50), (stone(r, .2, 480), .4, .52), (chimes(r, 1.2, np.array([1000, 1513, 2000, 2521]) * k, .55, step=.022), .55, .53), dur=d), pansair(1.0, 1017), .15, 150), 1.4, end=-46, fade=.45)
@sfx('pillar_break', 4, q=3)
def _(r, i):
    """A pillar of salt with an iron core comes down in cubes. It is a clean noise, on the whole."""
    d = 1.8; return finish(space(mix((burst(r, .30, [(260, .09, 1), (800, .07, 2), (2600, .05, 2), (7500, .03, 0)], .0002), .9), (facets(r, 1.5, 190, 1100, 6200, np.exp(-T(1.5) / .32)), .9, .01), (chips(r, 1.4, 24, .7), .55, .02), (rubble(r, 1.2, 14, .6), .40, .03), (norm(clatter(r, 1.2, 5, (500, 2600), (.03, .16)), 0), .28, .08), (thump(.35, 128, 56, .02, .055), .7), dur=d), pansair(1.1, 1018), .15, 60), 1.55, end=-46, fade=.35)

# ── What a bar drives ────────────────────────────────────────────────────────
@sfx('motor_loop', 1, loop=True, q=4)
def _(r, i):
    """A motor on a bracket with its gearbox: brushes, a worm in thick grease, and the hundred under it."""
    d = 2.4; p = ptone(np.full(N(d), 24.0) * (1 + .006 * wander(d, 2, r, True))); m = np.sin(p * 11 + .8 * np.sin(p)) * .5 + np.sin(p * 22) * .2 + np.sin(p * 2) * .4 + np.sin(p) * .3; return lsat(unit(m) * .30 + mains(r, d, loop=True) * .16 + unit(lnoise(d, band(1600, 7000), r) * (1 + .7 * np.sin(p * 2))) * .10 + unit(lring(lnoise(d, band(90, 900, -.3), r) * .3, bar(188, r, .2, 1600, ratios=DRUM))) * .08, 1.6)
@sfx('shutter_up', 2, q=3)
def _(r, i):
    """Four metres of slatted iron winding itself round a drum. 0.7 s, and then it hits the stop and swings there."""
    d = 1.6; x = np.zeros(N(1.0)); [add(x, iron(r, 340 * jit(r, .10), .06, .14, .0006), t, .5 + .5 * k / 13) for k, t in enumerate(np.linspace(.03, .70, 14))]; return finish(space(mix((clack(r, 560 * jit(r), .08, .0008, 150, 1.3, .15, .25, 4), .7), (norm(x, 0), .9), (geared(r, .85, 60, 150), .5), (scrape(r, .7, 600, 5200, None, 50, bar(420, r, .06, 3000)), .35, .02), (iron(r, 172 * jit(r), .5, .9, .0014), .75, .72), (thump(.35, 112, 56, .02, .06), .8, .72), dur=d), cells(.9, 1019), .15, 70), 1.5, end=-46, fade=.3)
@sfx('shutter_down', 2, q=3)
def _(r, i):
    """And down again, faster than it went up, because now it is only heavy."""
    d = 1.7; x = np.zeros(N(1.0)); [add(x, iron(r, 320 * jit(r, .10), .06, .14, .0006), .02 + .66 * (k / 15) ** .8, .5 + .5 * k / 15) for k in range(16)]; return finish(space(mix((clack(r, 480 * jit(r), .08, .0008, 140, 1.3, .15, .25, 4), .6), (norm(x, 0), .9), (iron(r, 138 * jit(r), .6, 1.0, .0014), 1, .70), (thump(.5, 104, 44, .026, .085), 1.1, .70), (norm(chainrun(r, .5, 6, (700, 1900), .06), 0), .2, .76), dur=d), cells(.9, 1020), .16, 60), 1.55, end=-46, fade=.3)
@sfx('walkway_out', 2, q=3)
def _(r, i):
    """Seven metres of grating on rollers, sent out over nothing by a motor that was made for something lighter, and home into a shoe on the far wall."""
    d = 1.8; x = np.zeros(N(1.0)); [add(x, clack(r, 780 * jit(r, .12), .04, .0006, 180, .9, .1, .15, 3), t, r.uniform(.5, 1)) for t in np.linspace(.05, .68, 11)]; return finish(space(mix((clack(r, 520 * jit(r), .09, .0009, 135, 1.4, .15, .3, 4), .8), (geared(r, .85, 70, 190, 13), .7), (norm(x, 0), .6), (scrape(r, .7, 400, 4200, None, 40, bar(330, r, .10, 2600)), .45, .03), (railring(r, 330 * jit(r), .5, .9, .0009), .6, .72), (iron(r, 158 * jit(r), .5, .9, .0013), .8, .72), (thump(.35, 116, 56, .02, .06), .8, .72), (norm(clatter(r, .6, 5, (900, 3200), (.03, .12)), 0), .22, .76), dur=d), cells(1.0, 1021), .17, 60), 1.5, end=-46, fade=.35)
@sfx('station_gate', 2, q=3)
def _(r, i):
    """The gates between the sections: tarred oak on an iron rail, a bar as thick as a wrist drawn out of the wall, and the hum of the next yard coming in through the gap."""
    d = 3.0; u = T(2.2) / 2.2; return finish(space(mix((iron(r, 236 * jit(r), .3, .6, .001), .7), (scrape(r, .45, 500, 3600, None, 45, bar(280, r, .10, 2000)), .55, .05), (clack(r, 520, .1, .0009, 140, 1.3, .15, .3, 4), .7, .50), (creak(r, 1.7, 8, 15, 150 * jit(r), 11, .14), .7, .55), (norm(svf(pink(1.9, r), 210, 1.1) * np.sin(np.pi * T(1.9) / 1.9) ** .7, 0), .55, .5), (norm(chainrun(r, 1.7, 9, (600, 1500), .06), 0), .15, .6), (plank(r, .5, 104, .14, .003), .9, 2.38), (thump(.6, 96, 44, .03, .10), .9, 2.38), (norm(lp(mains(r, 2.2), 700) * u * np.minimum(1, (1 - u) * 6), 0), .16, .5), dur=d), pansair(1.2, 1022), .16, 50), 1.45, end=-46, fade=.35)
@sfx('earth_switch_loop', 1, loop=True, q=4)
def _(r, i):
    """The main earthing switch, by hand. Nobody has moved it since it was painted. A lever as long as a man, a ratchet, a blade the width of a door coming down on its hinge, and the works beginning to notice."""
    d = 3.0; x = np.zeros(N(d)); g = np.zeros(N(d)); [add(x, creak(r, .72, 9 + k, 20 + k, 168 * jit(r, .04), 11, .15), t, (1, .85, .95, .9)[k], True) for k, t in enumerate((0, .75, 1.5, 2.25))]; [add(g, mix((clack(r, 640 * jit(r, .04), .05, .0007, 165, 1.2, .12, .18, 3), 1), (iron(r, 196 * jit(r, .02), .3, .5, .0014), .7)), t, r.uniform(.7, 1), True) for t in every(d, .375, r, .03)]; return norm(x, 0) * .45 + norm(g, 0) * .30 + mains(r, d, tuple((k, 1 / k ** .6) for k in range(1, 13)), .06, True) * .055 + corona(r, d, 90, True) * .022 + unit(lnoise(d, band(70, 420, -.4), r)) * .06
@sfx('earth_switch_home', 1, q=3)
def _(r, i):
    """Home: eighty pounds of copper between two jaws bolted to the ground."""
    d = 2.4; return record(space(mix((knifeswitch(r, 1, 212), 1), (iron(r, 104, 1.0, 1.8, .0016), .9, .002), (thump(1.0, 98, 32, .04, .15, 1, 2, .001), 1.1), (stone(r, .3, 220, .002), .5), (snarl(r, .5, dec(.5, .12, .001)), .4, .004), (norm(chainrun(r, .7, 7, (500, 1500), .07), 0), .2, .08), dur=d), cells(1.6, 1023), .17, 40), (-1, 0, -1, -1, -3, -5, -7, -11, -19), (-20, 4, .003, .12), 1.6, -46, .5, 30, push=7)
@sfx('earth_stroke', 1, q=3)
def _(r, i):
    """Everything it held, into the ground, in one stroke. Every rail and pipe and fork in Basin Nine gives it back at the same moment, and it goes past one's feet and down: no roll, no echo, only the note, falling through the floor of what can be heard, and after it the salt coming off things."""
    d = 6.5; b = np.zeros((2, N(d))); L = 3.4; u = T(L) / L; f = 100 * 2 ** (-2.6 * u ** .8); g = np.minimum(1, u * 200) * (1 - u) ** 1.6
    add(b, stereo(boom(r, 2.0, (128, 26, .07, .40, 1.2), [(44, 1.6, 2), (120, 1.2, 3), (340, .7, 2), (1000, .4, 2), (3200, .22, 1), (9000, .10, -1)], .004, 3)), 0, 1); add(b, stereo(norm(sat(sum(np.sin(phase(f * k)) / k ** .5 for k in (1, 2, 3.026, 4, 6, 8)) * .6, 2.6) * g, 0)), .01, .85); [add(b[c], snarl(rng('all of it', c), 1.8, dec(1.8, .42, .001)), .004, .55) for c in range(2)]
    for k in range(14): q = rng('forks', k); add(b, stereo(railring(q, 240 * 2 ** (q.random() * 3), 1.2, 1.6), q.uniform(-.95, .95)), .02 + .012 * k, .16)
    [add(b, stereo(facets(r, 3.6, 120, 1500, 7000, np.exp(-T(3.6) / 1.1)), p), 1.2, .16) for p in (-.7, .7)]; add(b, stereo(pour(r, 3.0, np.sin(np.pi * T(3.0) / 3.0) ** 1.4, 900, 8000)), 1.5, .10); return record(space(b, fit(pansair(1.8, 1024, 2), N(1.8)), .14, 40), (0, 0, -1, -2, -4, -5, -7, -10, -17), (-20, 4, .004, .2), 1.7, -52, 1.6, 24, push=8)

# ── Jumper: a hand, a drum, a spark ──────────────────────────────────────────
@sfx('jumper_step', 6, q=4)
def _(r, i):
    """Quick rubber soles, a drum of cable that knocks on its back, a loose clamp."""
    return finish(mix((thump(.10, 176 * jit(r), 104, .008, .018), .8), (norm(lp(burst(r, .05, [(500, .022, 0), (1400, .016, 1), (3600, .009, -2)], .0003), 5200), 0), .8), (clack(r, 1650 * jit(r, .06), .02, .0003, 330, .5, .15, .10, 3), .45, .012), (norm(clatter(r, .18, 3, (1800, 4800), (.01, .05), .5), 0), .22, .03), (servo(r, .12, 420 * jit(r, .1), 700, 9), .08, .01)), 1.4, end=-46, fade=.05)
@sfx('jumper_reel_loop', 1, loop=True, q=4)
def _(r, i):
    """The drum, paying out: a ratchet that has lost count, cable over a brass lip, a bearing that wants oil."""
    d = 1.8; x = np.zeros(N(d)); [add(x, clack(r, (1500, 1380)[k % 2] * jit(r, .02), .016, .0003, 360, .6, .15, .07, 3), t, (1, .75, .85)[k % 3], True) for k, t in enumerate(every(d, .0375, r, .02))]; w = ptone(np.full(N(d), 40 / 9)); return unit(x) * .22 + unit(lsvf(lnoise(d, band(900, 7500, -.2), r), 2600 * (1 + .25 * np.sin(w)), 1.4, 'bp')) * .13 + unit(whine(r, d, 340, .015, 4, ((1, 1), (2.01, .5), (3.02, .25)))) * .05 * (1 + .5 * np.sin(w))
@sfx('jumper_clamp', 4, q=3)
def _(r, i):
    """One end on the bar: a crocodile's jaws the length of a hand, on copper, and they are pleased."""
    d = .8; return finish(space(mix((clack(r, 1250 * jit(r), .05, .0004, 250, .9, .3, .2, 4), 1), (norm(ring(hitpulse(N(.6), 0, .0003), bar(690 * jit(r, .03), r, .35, 3200, ratios=RAIL)), 0), .55, .002), (relaybox(r, 1800), .5, .045), (snarl(r, .35, dec(.35, .08, .001)), .55, .03), (thump(.14, 170, 92, .010, .026), .5), dur=d), pansair(.7, 1025), .13, 150), 1.55, end=-46, fade=.12)
@sfx('jumper_lead_loop', 1, loop=True, q=4)
def _(r, i):
    """The lead, lying there. A cable as thick as a thumb, full, on wet wood: it buzzes, it shifts a little, and it spits where the tar has gone."""
    d = 2.8; n = N(d); g = .75 + .25 * wander(d, 5, r, True); x = np.zeros(n); [add(x, arcing(r, .14, dec(.14, .03)), t, r.uniform(.4, 1), True) for t in np.sort(r.uniform(0, d, 7))]; return lsat(mains(r, d, tuple((k, 1 / k ** .4) for k in range(1, 15)), .10, True) * .32 * g, 2.4) + corona(r, d, 130, True, 1800, 8500) * .09 + norm(x, 0) * .22 + unit(lsvf(lnoise(d, band(300, 3000), r), 900, 2, 'bp')) * .03
@sfx('jumper_snap', 4, q=3)
def _(r, i):
    """Parted. The two ends jump away from one another, and one of them is still angry."""
    d = 1.0; return finish(space(mix((burst(r, .12, [(500, .035, 0), (1700, .03, 2), (5000, .02, 2), (10500, .012, 1)], .0001), 1), (snarl(r, .5, curve(.5, (0, 1), (.05, .5), (.10, .9), (.22, .15), (.27, .6), (.5, 0))), .75), (whoosh(r, .28, 500, 3600, .3, 1.4, 1.5), .5, .01), (norm(clatter(r, .5, 4, (1200, 4200), (.02, .10)), 0), .28, .12), (thump(.16, 210, 90, .010, .028), .5), dur=d), pansair(.8, 1026), .13, 150), 1.6, end=-46, fade=.15)
@sfx('jumper_fire', 6, q=3)
def _(r, i):
    """A spark pistol: two coils and a gap. A small blue crack with a chirp behind it, tz-zip, higher than anything a drudge has."""
    k = jit(r, .05); return finish(space(mix((burst(r, .08, [(650, .025, 0), (2000, .022, 2), (5600, .016, 2), (11000, .010, 1)], .0001), 1), (norm(np.sin(phase(760 * k + 2900 * np.exp(-T(.14) / .020))) * dec(.14, .035, .0004), 0), .55), (arcing(r, .12, dec(.12, .025)), .5), (thump(.12, 230 * k, 110, .009, .020), .55), (clack(r, 1900 * k, .02, .0002, 400, .5, .2, .08, 2), .4)), pansair(.6, 1027), .13, 150), 1.6, end=-46, fade=.06)
@sfx('jumper_die', 3, q=3)
def _(r, i):
    """It drops the drum, and the drum goes on without it."""
    d = 1.8; x = np.zeros(N(1.4)); t, g, k = .10, .035, 0
    while t < 1.3: add(x, clack(r, 1450 * jit(r, .03), .016, .0003, 350, .6, .15, .07, 3), t, math.exp(-t * 1.1)); t += g; g *= 1.055; k += 1
    return finish(space(mix((collapse(r, 1.0, 7, (800, 4000), (.03, .12), (160, 72)), 1), (norm(x, 0), .45), (powerdown(r, .5, 640 * jit(r, .08), 100, .12), .40), (snarl(r, .35, dec(.35, .07)), .45), (sparks(r, .8, curve(.8, (0, 700), (.8, 10)), 2200, 9000), .25), dur=d), pansair(1.0, 1028), .15, 80), 1.55, end=-46, fade=.3)

# ── Condenser: a bank of jars on four china feet ─────────────────────────────
def jarhit(r, f=640, dur=.7, t=.30, n=9, w=.0004):
    """Glass jars in a rack, full: they are thick, and there is acid in them, so the note is short and somebody always answers it."""
    fs = f * np.cumprod(np.concatenate([[1], r.uniform(1.06, 1.24, n - 1)])); return norm(ring(hitpulse(N(dur), 0, w), (np.repeat(fs, 2) * np.tile([1, 2.32], n), np.repeat(np.linspace(1, .4, n), 2) * np.tile([1, .35], n), t * np.repeat(r.uniform(.5, 1, n), 2) * np.tile([1, .5], n))), 0)
@sfx('condenser_step', 5, q=3)
def _(r, i):
    """China on slate, with a quarter of a ton of lead and glass over it: a clink that weighs a great deal, and the jars all touching their neighbours."""
    return finish(mix((thump(.45, 92 * jit(r), 40, .024, .075, 1, 1.7, .0015), 1), (china(r, 1180, .3, .07, .0003), .55), (stone(r, .2, 520, .0008), .45), (jarhit(r, 720, .5, .14), .30, .035), (servo(r, .3, 62, 140, 9), .12, .02)), 1.5, end=-46, fade=.1)
@sfx('condenser_drink', 3, q=3)
def _(r, i):
    """The pan goes live and then it does not: all of it runs uphill, through four feet that carry nothing, into the glass. A crackle, backwards; a gulp; and the jars fill from the bottom, each a note higher than the last."""
    d = 1.9; L = .62; back = rev(snarl(r, L, dec(L, .16, .002))); u = T(L) / L; x = np.zeros(N(1.3)); [add(x, jarhit(r, 420 * 1.122 ** k, .5, .30, 3, .0006), .06 * k, .6 + .05 * k) for k in range(9)]; return finish(space(mix((back, 1), (norm(svf(pink(L, r), 240 * 2 ** (2.4 * u), 2.6, 'bp') * u, 0), .7), (thump(.4, 84, 128, .06, .09, 1, 1.4, .01), .7, .58), (norm(x, 0), .75, .55), (norm(mains(r, 1.1) * curve(1.1, (0, 0), (.1, 1), (.7, .8), (1.1, 0)), 0), .35, .62), dur=d), pansair(1.0, 1029), .13, 70), 1.5, end=-46, fade=.3)
@sfx('condenser_jars_loop', 1, loop=True, q=4)
def _(r, i):
    """Full, and wearing it: fifteen jars that would each like to be rid of something, singing against one another over a hundred cycles."""
    d = 3.2; n = N(d); x = sum(np.sin(ptone(np.full(n, f)) + r.uniform(0, 6)) * a * (1 + .5 * wander(d, 3, r, True)) for f, a in ((800, 1), (806, .8), (1000, .6), (1212, .7), (1220, .5), (1600, .35), (2424, .2))); return lsat(mains(r, d, ((1, .4), (2, 1), (4, .7), (6, .5), (8, .35), (12, .2)), .08, True) * .30, 1.9) + unit(x) * .10 + corona(r, d, 70, True) * .055 + unit(bubbles(r, d, 60, 500, 1700, True, 7)) * .04
@sfx('condenser_bolt_charge', 2, q=3)
def _(r, i):
    """The jars light from the bottom up. Eight tenths of a second, eight steps, and at the top there is nowhere left to put it."""
    L = .84; d = .90; u = T(L) / L; e = (.25 + .75 * u ** 1.2) * np.minimum(1, u * 60) * np.minimum(1, (1 - u) * 40); st = np.floor(u * 8) / 8; f = 300 * 2 ** (st * 2); x = np.zeros(N(L)); [add(x, fit(jarhit(r, 600 * 1.12 ** k, .4, .16, 3), N(L - .1 * k)), .105 * k, .5 + .06 * k) for k in range(8)]; return finish(mix((norm(sat(sum(np.sin(phase(f * k)) / k for k in (1, 2, 3)), 1.6) * e, 0), .55), (norm(sat(mains(r, L, tuple((k, 1 / k ** .5) for k in range(1, 13))), 2.6) * e, 0), .9), (norm(x, 0), .55), (norm(corona(r, L, 400) * e * u, 0), .50), (norm(np.sin(phase(1500 * 2 ** (1.2 * u))) * e * u ** 2, 0), .16), dur=d), 1.5, end=-70, fade=.03)
@sfx('condenser_bolt', 3, q=3)
def _(r, i):
    """All of it, in one go, in a straight line. A crack that is there before one has thought of it, a tearing, and the rest of the yard saying it again."""
    d = 2.0; c = burst(r, .7, [(80, .40, 2), (240, .28, 3), (760, .18, 2), (2500, .11, 3), (8000, .06, 1)], .00012); return record(space(mix((sat(c, 2.2), 1), (nwave(.3, .0006), .5), (snarl(r, .8, curve(.8, (0, 1), (.05, .5), (.09, .95), (.20, .35), (.27, .7), (.8, 0))), .8, .002), (thump(.7, 128, 36, .03, .12), .9), (jarhit(r, 480, .9, .4, 9), .35, .03), dur=d), pansair(1.6, 1030), .20, 50), (-3, 0, 0, -1, -1, -2, -3, -6, -12), (-20, 4, .002, .12), 1.7, -46, .5, 34, push=7)
@sfx('condenser_foot_break', 3, q=3)
def _(r, i):
    """A foot goes: glazed china as thick as a thigh, and it breaks like a plate, only much more so. It sits down on that corner."""
    d = 1.7; return finish(space(mix((china(r, 940, .5, .20, .0002), .8), (burst(r, .14, [(400, .05, 0), (1300, .04, 2), (4200, .026, 2), (9500, .015, 0)], .0001), 1), (sherds(r, 1.5, 26, .8, 1100, 6200), .85, .01), (thump(.5, 104, 44, .026, .085), .9, .10), (jarhit(r, 560, .7, .22), .45, .11), (groan(r, .7, np.linspace(22, 9, N(.7)), lattice(r, 88, 12, .5))[:N(.7)], .22, .10), dur=d), pansair(1.1, 1031), .15, 70), 1.6, end=-46, fade=.3)
@sfx('condenser_earthed', 2, q=3)
def _(r, i):
    """Two of them gone, and iron on the ground. What it had been keeping finds out: one long tearing note down through its legs, and a hum in the floor that was not there before."""
    d = 2.2; L = 1.3; u = T(L) / L; e = np.minimum(1, u * 100) * (1 - u) ** .9; return finish(space(mix((iron(r, 124, .5, .9, .0014), .8), (thump(.6, 100, 38, .03, .10), .9), (norm(sat(sum(np.sin(phase(200 * 2 ** (-1.6 * u) * k)) / k ** .5 for k in (1, 2, 3, 4, 6)), 2.4) * e, 0), .75, .02), (snarl(r, L, e), .7, .02), (jarhit(r, 440, .8, .3), .35, .03), dur=d), pansair(1.1, 1032), .14, 50), 1.6, end=-46, fade=.35)
@sfx('condenser_jar_burst', 3, q=3)
def _(r, i):
    """The jars go: glass, acid, lead plates, and what was in all of them, at once and in every direction."""
    d = 2.6; x = boom(r, 1.0, (134 * jit(r), 40, .034, .13, 1), [(60, .5, 1), (170, .4, 2), (480, .28, 2), (1500, .19, 2), (4800, .11, 1)], .005); return record(space(mix((x, 1), (snarl(r, .8, dec(.8, .18, .001)), .7), (jarhit(r, 520, 1.0, .5, 12, .0003), .5), (facets(r, 2.0, 160, 1500, 7200, np.exp(-T(2.0) / .4)), .75, .02), (splash(r, 1.0, 1.0), .4, .06), (boil(r, 1.4, np.linspace(1, 0, N(1.4)) ** 1.2), .28, .2), (norm(clatter(r, 1.4, 6, (300, 1300), (.02, .10)), 0), .28, .12), dur=d), pansair(1.4, 1033), .17, 45), (-2, 0, -1, -1, -1, -2, -3, -6, -13), (-20, 4, .003, .13), 1.65, -46, .6, 30, push=8)
@sfx('condenser_rod', 3, q=3)
def _(r, i):
    """Close in: a discharge rod, the thing one is supposed to use to make sure that it is off. It swings, and it is not off."""
    d = 1.0; return finish(space(mix((whoosh(r, .34, 200, 1700, .6, 1.1, 1.8), .8), (servo(r, .3, 90, 300, 11, .15, .3), .3), (iron(r, 330 * jit(r), .22, .45, .0007), .7, .20), (snarl(r, .42, dec(.42, .09, .001)), 1, .20), (thump(.3, 132, 54, .018, .05), .9, .20), dur=d), pansair(.8, 1034), .13, 70), 1.55, end=-46, fade=.15)
@sfx('condenser_die', 2, q=3)
def _(r, i):
    """It comes down on its own glass. The jars go out one after another, each a tone lower, and the last of them drips."""
    d = 3.4; x = punch(boom(r, 1.0, (110 * jit(r), 38, .036, .13, 1), [(56, .5, 1), (150, .42, 2), (420, .3, 2), (1300, .2, 1), (4000, .11, 0)], .006), BANG, .12, 4.5); y = np.zeros(N(2.2)); [add(y, jarhit(r, 760 * .88 ** k, .5, .3, 3, .0005), .16 * k + .01 * k * k, 1 - .06 * k) for k in range(9)]; return finish(space(mix((x, .95), (sherds(r, 1.5, 24, .8, 1000, 5600), .55, .05), (collapse(r, 1.6, 9, (260, 2200), (.05, .3), (104, 40), HUGE), .8, .35), (norm(y, 0), .45, .40), (powerdown(r, 1.4, 200, 40, .42, 2.5), .35, .05), (snarl(r, 1.0, dec(1.0, .26, .001)), .4), (norm(bubbles(r, 1.6, 90 * np.linspace(1, .1, N(1.6)), 300, 1500), 0), .22, 1.3), dur=d), pansair(1.4, 1035), .16, 42), 1.5, end=-46, fade=.5)

# ── Weather ──────────────────────────────────────────────────────────────────
@sfx('thunder_far', 3, q=4)
def _(r, i):
    """Four miles off and in no hurry: it leans on the horizon until the horizon gives."""
    d = 8.5; b = np.zeros((2, N(d))); [add(b, stereo(farthunder(rng('far', i, c), 7.6), p), .05 * c, .8) for c, p in enumerate((-.6, .6))]; e = curve(d, (0, .3), (.4, 1), (2.5, .6), (d, 0)); b += np.stack([norm(svf(brown(d, r), 60 + 150 * np.exp(-T(d) / 2.4), .8) * e, 0) for _ in range(2)]) * .5; return finish(b, 1.4, end=-46, fade=2.5)
@sfx('thunder_near', 3, q=3)
def _(r, i):
    """Overhead. It is not a boom to begin with: somebody tears a sheet the size of the sky, from left to right, and then the pieces are let go one by one."""
    d = 7.0; b = np.zeros((2, N(d))); t = 0.0
    for k in range(int(r.integers(5, 8))): t += r.uniform(.03, .11); add(b, stereo(burst(r, .5, [(200, .22, 1), (650, .16, 2), (2000, .10, 2), (6000, .06, 1), (12000, .03, -2)], .0004), -.8 + .25 * k), t - .06, r.uniform(.4, .9))
    add(b, stereo(boom(r, 2.0, (140, 30, .05, .32, 1), [(48, 1.4, 2), (130, 1.1, 3), (360, .75, 2), (1000, .45, 1), (3200, .24, -1)], .006, 2.8)), t, 1); [add(b, stereo(lp(burst(r, 1.2, [(36, 1.2, 3), (90, 1.0, 3), (230, .6, 1), (600, .35, -4)], r.uniform(.01, .06)), 1100 * math.exp(-q / 1.7) + 150), r.uniform(-.85, .85)), t + .2 + q, r.uniform(.3, .85) * math.exp(-q / 2.3)) for q in r.exponential(1.2, 20) if q < d - 2.4]
    b += np.stack([norm(svf(brown(d, r), 55 + 320 * np.exp(-T(d) / 1.8), .8) * curve(d, (0, 0), (t + .1, 1), (2.5, .6), (d, 0)), 0) for _ in range(2)]) * .45; return finish(b, 1.5, end=-46, fade=2.0)
@sfx('lightning_strike', 3, q=3)
def _(r, i):
    """Here. There is no time in it for a beginning: a white crack, the ground, a hiss of what the ground was wet with; and it is only then that one hears the sky."""
    d = 3.6; c = burst(r, .9, [(70, .6, 3), (210, .42, 3), (680, .26, 3), (2300, .16, 4), (7500, .09, 2), (13000, .05, 0)], .0001); return record(space(mix((sat(c, 2.6), 1), (nwave(.3, .0009), .6), (snarl(r, .5, dec(.5, .09, .0005)), .7), (thump(1.6, 112, 24, .06, .32, 1, 2, .001), 1.1), (chips(r, 1.4, 26, .8), .22, .06), (boil(r, 1.6, np.linspace(1, 0, N(1.6)) ** 1.1), .22, .10), (farthunder(r, 3.4), .55, .15), dur=d), pansair(1.8, 1036), .22, 38), (-1, 0, -1, -1, -2, -2, -3, -5, -10), (-20, 4, .002, .18), 1.75, -46, 1.0, 26, push=9)
def rainbed(r, d, dens, lo, hi, body): return unit(bubbles(r, d, dens, lo, hi, True, 4)) * .5 + unit(lsvf(lnoise(d, band(300, 11000, -.35), r), body * 2 ** (.25 * wander(d, .6, r, True)), .75)) * .5 * (1 + .12 * wander(d, 1.7, r, True))
@sfx('rain_loop', 1, loop=True, q=5)
def _(r, i):
    """Rain on ground that has not had any in living memory. It does not know what to do with it, and drums."""
    d = 14.0; b = np.stack([rainbed(r, d, 1500, 900, 6000, 2100) for _ in range(2)]) * .5
    for t in np.sort(r.uniform(0, d, 150)): put_(b, mix((plank(r, .10, r.uniform(300, 700), .02, .0004), 1), (norm(bubbles(r, .1, 30, 1100, 3600) + 1e-9, 0), .5)), t, .07 * r.lognormal(-.6, .6), r.uniform(-.95, .95), 5200)
    return b + np.stack([unit(lnoise(d, band(90, 500, -.4), r)) * .07 for _ in range(2)])
@sfx('rain_on_brine_loop', 1, loop=True, q=5)
def _(r, i):
    """And on a pan: every drop is a ring and a small round note, and there are ten thousand of them, so that it nearly sings."""
    d = 12.0; return np.stack([unit(bubbles(r, d, 2600, 700, 3400, True, 9)) * .45 + unit(bubbles(r, d, 300, 380, 900, True, 9)) * .16 + unit(lnoise(d, band(1400, 9500, -.2), r)) * .16 * (1 + .1 * wander(d, 2, r, True)) for _ in range(2)])
@sfx('rain_start', 1, q=4)
def _(r, i):
    """The first drops. They are as big as coins and a long way apart, and everybody has time to look up between them: one on canvas, one on tin, one on clay, one on the back of a hand; and then it stops being possible to count."""
    d = 7.5; b = np.zeros((2, N(d))); t, g, k = .02, .62, 0
    while t < 6.2:
        q = rng('drop', k); x = (lambda: mix((plank(q, .16, 260, .035, .0006), 1), (thump(.1, 180, 100, .01, .02), .5)), lambda: norm(modal(.35, 1240 * jit(q, .1) * np.array([1, 1.5, 2.3]), [1, .6, .3], [.10, .06, .03], .4), 0), lambda: mix((stone(q, .16, 380), 1), (norm(crunch(q, .06, 1500, 900, 5000, .4) + 1e-9, 0), .5)), lambda: norm(bubbles(q, .16, 22, 800, 1800) + 1e-9, 0))[int(q.integers(0, 4)) if k > 3 else (2, 1, 0, 3)[k]](); add(b, stereo(mix((x, 1), (norm(hp(white(.02, q), 1800) * dec(.02, .004), 0), .3)), q.uniform(-.9, .9)), t, q.uniform(.5, 1) * (1 if t < 3 else .7)); t += g * q.uniform(.6, 1.4); g *= .93; k += 1
    e = curve(5.0, (0, 0), (2.5, .25), (4.2, 1), (5.0, 0)); [add(b[c], unit(rainbed(rng('begins', c), 5.0, 1400, 900, 6000, 2000)) * .10 * e, 2.4) for c in range(2)]; return finish(space(b, fit(pansair(1.2, 1037, 2), N(1.2)), .14, 200), 1.3, end=-50, fade=1.0)
@sfx('gutter_loop', 1, loop=True, q=5)
def _(r, i):
    """Basin Nine in the rain. The awning is out and drums. The gutters, which were put up for the look of the thing, run; a downpipe has a great deal to say; and somebody has set a bucket under the corner of a roof, and it is nearly full."""
    d = 16.0; b = np.stack([rainbed(r, d, 900, 1000, 5600, 1700) for _ in range(2)]) * .26; H = irn(fit(pansair(1.0, 1038, 2), N(1.0)))
    for t in np.sort(r.uniform(0, d, 170)): put_(b, mix((plank(r, .10, r.uniform(180, 330), .024, .001), 1), (norm(lp(white(.03, r), 2600) * dec(.03, .006), 0), .3)), t, .055 * r.lognormal(-.5, .5), r.uniform(-.6, .3), 2600)
    for k, t in enumerate(np.arange(0, d, .8)): q = rng('bucket', k); put_(b, mix((norm(bubbles(q, .16, 16, 520, 900) + 1e-9, 0), 1), (norm(modal(.2, 610 * jit(q, .02) * np.array([1, 2.3]), [1, .4], [.05, .02], .4), 0), .5)), t + q.uniform(0, .08), .10, .75, 3000)
    pipe = [unit(lsvf(lnoise(d, band(150, 2600, -.3), r), 520 * 2 ** (.3 * wander(d, 1.4, r, True)), 3.0, 'bp')) * .10 + unit(bubbles(r, d, 420, 300, 1500, True)) * .16 for _ in range(2)]; return wetroom(b, H, .25) + np.stack([pipe[0] * 1.1, pipe[1] * .8])
