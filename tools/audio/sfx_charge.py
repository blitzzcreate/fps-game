"""The Charge: the standby battery of the electric works, on float for sixty years. A steel frame as long as a chapel with two hundred glass jars in it, and it hangs, so nothing that it does has a floor under it: no step, no rumble, only what hums, what clinks, and what
swings on four strings of china. Its size is told by how many jars answer when one is touched (`rack_`). It has a pulse, which is a needle (`needle`), and it is in time with the score; and it has one intention, which is heard from the first moment to the last as a note that goes up and does not
arrive (`risen`). It is not angry at any point. The loud things about it are what it lets go of. At the end there is a very small noise, a needle lying down against a stop, and after that the first quiet the works have ever had."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring, arcing
from sfx_town import rubble, iron, creak
from sfx_pit import chips, boulders
from sfx_cut import lap_, splash, stone, irn
from sfx_station import MAINS, FIFTH, D5, pansair, mains, corona, snarl, china, sherds, facets, seam_, chimes, boil, knifeswitch, jarhit, bubbles, farthunder
from voicing import STEEL, HUGE, BANG

def rack_(r, d=1.4, n=60, span=.5, v=1.0, lo=420, hi=1500, t=.35):
    """Two hundred jars that touch: one is moved, and it goes along the tiers like a rumour."""
    x = np.zeros(N(d))
    for at in np.sort(r.beta(1.1, 2.2, n) * span): f = lo * (hi / lo) ** r.random(); L = min(.5, d - at); L > .03 and add(x, modal(L, f * np.array([1, 1.004, 2.32]), [1, .7, .35], t * np.array([1, .9, .4]) * r.uniform(.3, 1), .3), at, r.lognormal(-.8, .5))
    return norm(x + 1e-12, 0) * v
def framem(r, f=58, t=1.3): return join(plate(5.0, 1.6, .02, r, t, 420, .95, 4600, 24, keep=170), bar(f * jit(r, .03), r, t, 1100, ratios=FREE_BAR) + (.8,))
def frame_(r, dur, pulses=((0, .0012, 1),), v=5.5, f=58, t=1.3): return blow(r, dur, framem(r, f, t), HUGE, (90, 30, .045, .17), pulses, .5, v)
def needle(r, k=0, v=1.0): return norm(mix((clack(r, (2150, 1850)[k % 2] * jit(r, .01), .016, .0002, 420, .45, .15, .08, 2), 1), (norm(modal(.12, [3300, 5210], [1, .5], [.03, .015], .3), 0), .18, .002)), 0) * v
def risen(r, d, f0=200, up=.5, env=None, loop=False):
    """A note that goes up and does not arrive: four of them an octave apart, and whichever is highest leaves by the back door. up: octaves a second."""
    u = np.arange(N(d)) / SR * up; x = np.zeros(N(d))
    for k in range(5): p = (u + k) % 5; w = np.sin(np.pi * p / 5) ** 2; x += np.sin(phase(f0 * 2 ** (p - 2))) * w
    return norm(x * (env if env is not None else 1), 0)
def bigbang(r, d=1.0, f=134): return punch(boom(r, d, (f * jit(r), 39, .034, .13, 1), [(56, .5, 1), (160, .4, 2), (460, .28, 2), (1400, .18, 2), (4500, .1, 0)], .006), BANG, .12, 5)
def sheet_(r, d, body=.25): return burst(r, d, [(90, body * 1.6, 1), (260, body * 1.2, 2), (820, body * .8, 2), (2600, body * .5, 3), (8000, body * .3, 1)], .00015)

@sfx('charge_horn', 1, q=3)
def _(r, i):
    """The works hooter, at an hour at which it has never blown; it holds its note like anybody's hooter. Under it another begins and goes up. It goes up the whole time, it has gone up for sixty years, and when the hooter stops for breath it is still going up."""
    d = 7.2; b = np.zeros((2, N(d))); L = 3.6; t = T(L); fr = 1 - .10 * np.exp(-t / .12); e = curve(L, (0, 0), (.10, .5), (.42, 1), (2.9, .95), (L, 0))
    for c in range(2): x = sum(saw(f * fr * (1 + .002 * wander(L, 6, r))) * a for f, a in ((200, 1), (302.6, .9), (400, .7), (500, .5), (100, .6))); x = sat(x * .5, 1.7); x = sum(res(x, fc, q) * g for fc, q, g in ((520, 2.2, 1), (1250, 3.5, .9), (2500, 5, .6))) + .35 * lp(x, 420); add(b[c], norm(x * e, 0), 0, .85)
    M = 6.6; g = curve(M, (0, 0), (.8, .5), (3.4, 1), (5.4, .8), (M, 0)); add(b, stereo(risen(r, M, 200, .42, g)), .2, .42); add(b, stereo(norm(sat(mains(r, M, tuple((k, 1 / k ** .5) for k in range(1, 12))), 2) * g, 0)), .1, .34); add(b, stereo(rack_(r, 2.2, 90, 1.6), -.2), .15, .16); return finish(space(b, fit(pansair(2.4, 1100, 2), N(2.4)), .28, 70), 1.5, end=-50, fade=1.4)
@sfx('charge_loop', 1, loop=True, q=5)
def _(r, i):
    """Hanging there, on float. Two hundred jars and a hundred cycles, the odd bubble coming up in one of them, china creaking where it takes the weight, and a needle that ticks once a beat (0.625 s, the tempo of everything) and is never wrong."""
    d = 10.0; b = np.zeros((2, N(d)))
    for k, t in enumerate(np.arange(0, d, .625)): add(b, stereo(needle(r, k, (1, .75)[k % 2]), .1), t, .11, True)
    for t in np.sort(r.uniform(0, d, 16)): add(b, stereo(norm(bubbles(r, .3, 9, 300, 1100, False, 9) + 1e-9, 0), r.uniform(-.8, .8)), t, .05 * r.uniform(.4, 1), True)
    for t, p in ((1.2, -.6), (3.9, .5), (6.4, .7)): add(b, stereo(creak(r, 1.0, 7, 12, 900 * jit(r, .1), 6, .06), p), t, .035, True)
    for t in (2.3, 5.8): add(b, stereo(rack_(r, .9, 9, .3), -.3), t, .05, True)
    jarsong = lambda: sum(np.sin(ptone(np.full(N(d), f * jit(r, .003))) + r.uniform(0, 6)) * a * (1 + .6 * wander(d, 1.3, r, True)) for f, a in ((600, .8), (757, .7), (800, 1), (1000, .7), (1210, .5), (1500, .3))); return b + np.stack([mains(r, d, ((1, .7), (2, 1), (3, .35), (4, .55), (6, .3), (8, .16)), .06, True) * .115 + unit(jarsong()) * .024 + corona(r, d, 24, True, 2800, 9500) * .010 for _ in range(2)])
@sfx('charge_travel_loop', 1, loop=True, q=4)
def _(r, i):
    """It goes round: four carriages on the gantry rail nine metres up, dry steel on dry steel, forty tonnes of glass that would rather not, chains, and the air it pushes in front of it."""
    d = 4.0; w = np.zeros(N(d)); [add(w, mix((norm(ring(hitpulse(N(.4), 0, .0010), bar(248 * jit(r), r, .18, 1700, ratios=DISC[:8])), 0), 1), (thump(.3, 108, 50, .018, .05), .8)), t, (1, .7, .85, .7)[k % 4], True) for k, t in enumerate(every(d, .5, r, .03))]; sq = unit(lsvf(lnoise(d, band(700, 5000), r), 1510 * 2 ** (.05 * wander(d, 2, r, True)), 34, 'bp')) * np.maximum(0, .2 + wander(d, 1.2, r, True))
    return lsat(np.stack([unit(lring(lnoise(d, band(70, 2600, -.5), r) * (.8 + .2 * wander(d, 12, r, True)), framem(r, 58, .4))) * .30 + unit(lsvf(lnoise(d, band(60, 1200, -.4), r), 260 * 2 ** (.3 * wander(d, 1, r, True)), .9)) * .16 for _ in range(2)]) + stereo(unit(w) * .22 + sq * .05 + unit(chainrun(r, d, 40, (600, 1700), .07, True)) * .10 + unit(lring(unit(chainrun(r, d, 26, (700, 1500), .1, True)) * .05, (np.array([600, 757, 1000, 1210.]), np.array([1, .8, .7, .5]), np.array([.3, .3, .25, .2])))) * .05 + mains(r, d, loop=True) * .10), 1.7)
@sfx('charge_servo', 4, q=3)
def _(r, i):
    """It turns its face, or lets a chain out: a contactor, a motor that was wound by hand, and the jars all lean."""
    d = r.uniform(.8, 1.2); return finish(space(mix((relaybox(r, 900), .8), (clack(r, 520 * jit(r), .08, .0008, 140, 1.3, .15, .28, 4), .6, .02), (servo(r, d, 50, (150, 124)[i % 2] * jit(r), 15, .12, .2, 1.1, .02), 1, .04), (norm(mains(r, d) * np.sin(np.pi * T(d) / d) ** .4, 0), .30, .04), (rack_(r, d, 14, d * .8), .28, .05), (relaybox(r, 800), .6, d + .03)), pansair(1.0, 1101), .16, 60), 1.45, end=-46, fade=.25)
@sfx('charge_meter', 4, q=3)
def _(r, i):
    """The needle, going over: a quick breath of a spring, and it comes to rest against whatever it says now, and shivers there."""
    d = .9; x = np.zeros(N(d)); t, v = .13, 1.0
    for k in range(7): add(x, needle(r, k), t, v); t += .055 * (.93 ** k); v *= .62
    u = T(.13) / .13; return finish(space(mix((norm(np.sin(phase(620 * 2 ** (1.1 * u * (1, -1)[i % 2]))) * np.sin(np.pi * u), 0), .30), (x, 1), (norm(modal(.6, D5 * np.array([1, 1.003, 2.32]), [1, .7, .3], [.28, .26, .1], .3), 0), .30, .135)), pansair(.8, 1102), .12, 250), 1.35, end=-46, fade=.15)
@sfx('charge_bolt', 4, q=3)
def _(r, i):
    """Along a joint between two pans, from one end to the other, dead straight. It sounds the way a ruler looks."""
    d = 1.8; return record(space(mix((sat(sheet_(r, .7), 2.2), 1), (nwave(.3, .0006), .5), (snarl(r, .75, curve(.75, (0, 1), (.04, .55), (.10, 1), (.19, .3), (.25, .75), (.38, .15), (.75, 0))), .85, .002), (thump(.7, 134, 40, .028, .11), .85), (rack_(r, 1.2, 22, .3), .22, .04), (boil(r, .9, np.linspace(1, 0, N(.9)) ** 1.2), .18, .12), dur=d), pansair(1.5, 1103), .19, 50), (-4, 0, 0, -1, -1, -2, -3, -6, -12), (-20, 4, .002, .12), 1.7, -46, .45, 34, push=7)
@sfx('charge_fix', 3, q=3)
def _(r, i):
    """Something falls on the circle, and stays: wet, then hard, then for good. A crust, three quick courses of it, each a fourth higher, and a lid."""
    d = 1.7; x = np.zeros(N(1.2)); [add(x, mix((seam_(r, .20, 40, 90, 420 * 1.335 ** k), 1), (facets(r, .2, 700, 900 * 1.2 ** k, 5600), .8)), .13 + .17 * k, .7 + .15 * k) for k in range(3)]; return finish(space(mix((splash(r, .5, .9, .6), .7), (thump(.35, 138, 60, .02, .055), .8), (snarl(r, .3, dec(.3, .06, .001)), .35), (norm(x, 0), 1), (stone(r, .25, 300, .002), .8, .66), (thump(.3, 120, 66, .015, .05), .7, .66), (chimes(r, .9, (1000, 1513, 2000), .4, step=.015), .35, .67), dur=d), pansair(1.0, 1104), .15, 70), 1.5, end=-46, fade=.3)
@sfx('charge_fix_hold', 3, q=3)
def _(r, i):
    """And one's feet are in it. Two and a half seconds of somebody else's hold on one's boots, humming; it tightens, once, half way, to show that it can."""
    d = 2.8; L = 2.55; e = curve(L, (0, 0), (.02, 1), (2.3, .75), (L, 0)); return finish(space(mix((stone(r, .3, 260, .002), .9), (facets(r, .5, 800, 900, 5200, np.linspace(1, .2, N(.5))), .8), (seam_(r, .45, 30, 80, 460), .6, .02), (norm(sat(mains(r, L, tuple((k, 1 / k ** .6) for k in range(1, 11))), 1.8) * e, 0), .42), (norm((np.sin(phase(np.full(N(L), 400.0))) + .8 * np.sin(phase(np.full(N(L), 605.2)))) * e, 0), .16), (seam_(r, .5, 12, 34, 380), .40, 1.15), (facets(r, .4, 300, 1300, 6000), .25, 1.3), dur=d), pansair(.8, 1105), .11, 70), 1.4, end=-46, fade=.15)
@sfx('charge_chain_arc', 3, q=3)
def _(r, i):
    """The pan under it goes live, and there are four chains hanging in it. Up it goes, link by link by link; and at the top of the chains is somebody who has not been touched in sixty years."""
    d = 2.8; L = .62; u = T(L) / L; ch = np.zeros(N(.9)); at = .66 * np.sort(r.uniform(0, 1, 34)) ** .8; [add(ch, norm(ring(hitpulse(N(.12), 0, .0004), bar(600 * 2 ** (1.5 * t / .66) * jit(r, .06), r, .07, 3600, ratios=DISC[:6])), 0), t, .5 + .5 * t / .66) for t in at]
    return record(space(mix((snarl(r, L, (.35 + .65 * u) * np.minimum(1, u * 90)), .8), (norm(ch, 0), .8), (norm(np.sin(phase(150 * 2 ** (2.4 * u))) * u ** .7, 0), .22), (sat(sheet_(r, .6, .18), 2), .9, L), (thump(.8, 120, 38, .035, .13), 1, L), (snarl(r, 1.2, curve(1.2, (0, 1), (.08, .5), (.15, .9), (.4, .3), (.55, .6), (1.2, 0))), .7, L), (rack_(r, 1.8, 80, .7, 1, 400, 1700, .45), .55, L + .02), dur=d), pansair(1.4, 1106), .16, 50), (-4, 0, 0, -1, -1, -2, -3, -6, -12), (-20, 4, .003, .13), 1.6, -46, .6, 34, push=6)
@sfx('charge_lock', 2, q=3)
def _(r, i):
    """It has learnt something. A catch goes over behind a breaker, a lamp goes out, and the plate gives its D once more with a thumb on it."""
    d = 1.3; return finish(space(mix((relaybox(r, 1000), .7), (clack(r, 740 * jit(r), .07, .0006, 175, 1.2, .2, .25, 4), 1, .05), (iron(r, 270, .18, .4, .0008), .5, .06), (norm(ring(hitpulse(N(.5), 0, .0003), (D5 * np.array([1, 1.003, 2.74]), np.array([1, .7, .4]), np.array([.09, .08, .05]))), 0), .6, .24), (stone(r, .2, 520), .5, .24), (norm(np.sin(phase(np.full(N(.22), 100.0)) * 1.0) * dec(.22, .08, .004), 0), .3, .26), (needle(r), .4, .5), (needle(r, 1), .25, .56), dur=d), pansair(.8, 1107), .13, 90), 1.45, end=-46, fade=.18)
@sfx('charge_string_break', 3, q=3)
def _(r, i):
    """A string goes: eight brown china bells one under the other, each as big as a hat, and a steel pin through them. They go from the bottom up. Then a quarter of forty tonnes swings, and every jar in it says so."""
    d = 3.6; x = np.zeros(N(1.4)); [add(x, mix((china(r, 1050 * 1.07 ** k, .4, .16, .0002), .8), (burst(r, .09, [(700, .03, 0), (2200, .025, 2), (7000, .015, 1)], .0001), .8), (sherds(r, .8, 9, .4, 1100, 6400), .7, .005)), .042 * k, 1 - .06 * k) for k in range(8)]
    return record(space(mix((bigbang(r), .85), (norm(x, 0), 1), (railring(r, 118, 1.6, 2.2, .0009), .6, .30), (groan(r, 1.7, np.linspace(26, 7, N(1.7)), lattice(r, 60, 16, 1.2))[:N(1.7)], .40, .34), (rack_(r, 2.8, 120, 1.4, 1, 400, 1600, .4), .55, .33), (snarl(r, .7, dec(.7, .15, .001)), .45, .02), dur=d), pansair(1.7, 1108), .17, 40), (-1, 0, -1, -1, -2, -3, -4, -7, -14), (-20, 4, .003, .14), 1.65, -48, .9, 28, push=7)
@sfx('charge_drop', 1, q=3)
def _(r, i):
    """The last string. For a quarter of a second it is what it always said it was. Then a frame as long as a chapel comes down flat into a pan: steel, brine, two hundred jars that all break into song, some that only break; dust; and a new note, because now it is standing on something."""
    d = 7.0; b = np.zeros((2, N(d))); add(b, stereo(railring(r, 131, .8, 1.0, .0006)), 0, .12); add(b, stereo(china(r, 900, .5, .2)), 0, .11); add(b, stereo(norm(svf(pink(.30, r), 200 + 700 * T(.30) / .30, 1, 'bp') * (T(.30) / .30) ** 1.5, 0)), .02, .30); q = .30
    add(b, stereo(frame_(r, 2.6, ((0, .002, 1), (.16, .002, .6), (.39, .002, .35)), 6, 48, 1.5)), q, 1); add(b, stereo(thump(1.8, 112, 33, .06, .30, 1, 2, .002)), q, 1.8); add(b, stereo(splash(r, 1.8, 2.4), -.2), q + .02, .5); [add(b, stereo(rack_(rng('drop rack', c), 3.6, 170, 1.9, 1, 380, 1700, .5), p), q + .03, .15) for c, p in enumerate((-.7, .7))]
    [add(b, stereo(sherds(r, 2.0, 30, 1.1, 1200, 6800), p), q + .08, .13) for p in (-.5, .6)]; add(b, stereo(snarl(r, 1.6, dec(1.6, .4, .002))), q + .1, .18); add(b, stereo(rubble(r, 2.0, 26, 1.0), .2), q + .1, .25)
    m = 4.6; add(b, stereo(norm(sat(mains(r, m, tuple((k, 1 / k ** .5) for k in range(1, 12))), 2) * curve(m, (0, 0), (1.2, 1), (3.4, .8), (m, 0)), 0)), 1.6, .22); return record(space(b, fit(pansair(2.0, 1109, 2), N(2.0)), .17, 34), None, (-20, 4, .005, .16), 1.55, -48, 1.0, 24, push=9)
@sfx('charge_wall', 4, q=3)
def _(r, i):
    """A length of crystal comes up out of the joint, taller than one's waist, in half a second, and stands there with its blue in it. `charge:wall` off: `pillar_break`."""
    d = 1.6; L = .52; u = T(L) / L; k = jit(r, .06); return finish(space(mix((seam_(r, L, 20, 64, 300 * k), .9), (facets(r, L, 900, 700, 4200, .3 + u), 1), (norm(svf(pink(L, r), 240 + 700 * u, 1.6, 'bp') * u ** .6, 0), .45), (stone(r, .3, 240, .002), .8, .48), (thump(.35, 124, 58, .018, .055), .7, .48), (chimes(r, 1.0, np.array([757, 1000, 1513]) * k, .45, step=.02), .40, .50), dur=d), pansair(1.1, 1110), .16, 70), 1.45, end=-46, fade=.35)
@sfx('charge_surge_warn', 1, q=3)
def _(r, i):
    """It is asking for the whole sum. The needle runs up its scale, a contactor goes over for every pan, and the note climbs through an octave and a fifth, a little sharp all the way. 1.2 s, and its end is the surge; src/audio/station.js starts it as far in as leaves the time."""
    L = 1.6; d = L + .04; u = T(L) / L; e = (.18 + .82 * u ** 1.3) * np.minimum(1, u * 60) * np.minimum(1, (1 - u) * 60); x = np.zeros(N(L)); t, k = 0.0, 0
    while t < L - .1: add(x, needle(r, k), t, .4 + .6 * t / L); t += .13 * (1 - .75 * t / L); k += 1
    f = 100 * 2 ** (1.62 * u ** 1.2); b = stereo(norm(sat(sum(np.sin(phase(f * j)) / j ** .6 for j in (1, 2, 3.026, 4, 6)), 2.2) * e, 0)) * .9; add(b, stereo(norm(x, 0), .1), 0, .45); [add(b, stereo(relaybox(r, 900 + 90 * j), -.8 + .2 * j), .10 + .155 * j, .40) for j in range(9)]; [add(b[c], norm(corona(r, L, 300) * e * u, 0), 0, .40) for c in range(2)]; add(b, stereo(risen(r, L, 400, .8, e)), 0, .22); return finish(b, 1.5, end=-70, fade=.03)
@sfx('charge_surge', 2, q=3)
def _(r, i):
    """And has it: every wet pan there is, at one stroke, from left to right. Not a bang so much as a floor. What is not on boards is in the circuit."""
    d = 3.2; b = np.zeros((2, N(d))); [add(b, stereo(snarl(rng('pans', i, k), 1.3, curve(1.3, (0, 1), (.10, .55), (.8, .4), (1.3, 0))), -.9 + .225 * k), .018 * k, .42) for k in range(9)]; add(b, stereo(sat(sheet_(r, .8, .3), 2)), 0, .9); add(b, stereo(thump(1.6, 104, 28, .06, .30, 1, 2, .002)), 0, 1); add(b, stereo(norm(sat(mains(r, 1.6, tuple((k, 1 / k ** .45) for k in range(1, 14))), 3) * curve(1.6, (0, 0), (.01, 1), (1.1, .7), (1.6, 0)), 0)), .01, .55); [add(b, stereo(boil(r, 1.8, np.sin(np.pi * T(1.8) / 1.8) ** .9), p), .7, .22) for p in (-.6, .6)]; add(b, stereo(rack_(r, 2.0, 60, .9)), .03, .22)
    return record(space(b, fit(pansair(1.7, 1111, 2), N(1.7)), .16, 40), (-1, 0, -1, -1, -2, -3, -4, -7, -13), (-20, 4, .004, .15), 1.65, -46, .7, 26, push=7)
@sfx('charge_tier_crack', 3, q=3)
def _(r, i):
    """The crust comes off a tier: it was as thick as a hand and it goes in one long crack from end to end, and slides; behind it is glass, and one can see right in. Shoot now."""
    d = 2.4; x = np.zeros(N(.6)); [add(x, norm(mix((burst(r, .07, [(900, .025, 0), (2800, .02, 2), (8000, .012, 1)], .0001), 1), (china(r, 1500 * jit(r, .2), .2, .05), .4)), 0), .026 * k * jit(r, .2), r.uniform(.5, 1)) for k in range(13)]; return finish(space(mix((norm(x, 0), 1), (thump(.5, 120, 52, .024, .08), .8), (facets(r, 2.0, 420, 900, 5600, np.sin(np.pi * np.minimum(1, T(2.0) / 1.5)) ** .8), .85, .12), (sherds(r, 1.6, 26, 1.1, 1000, 5200), .55, .25), (seam_(r, .7, 14, 40, 300), .35, .05), (chimes(r, 1.6, (800, 1000, 1210, 1600), .7, step=.03), .28, .55), dur=d), pansair(1.3, 1112), .16, 60), 1.55, end=-46, fade=.4)
@sfx('charge_tier_break', 3, q=3)
def _(r, i):
    """Seventy jars. Glass, lead, acid, and sixty years of keeping them topped up."""
    d = 4.2; return record(space(mix((bigbang(r, 1.2), 1), (frame_(r, 1.8, ((0, .0014, 1), (.13, .002, .5)), 5, 70), .6, .01), (snarl(r, 1.4, curve(1.4, (0, 1), (.08, .5), (.16, .9), (.5, .3), (.62, .5), (1.4, 0))), .7), (rack_(r, 3.0, 150, 1.3, 1, 460, 2000, .35), .55, .02), (facets(r, 3.4, 230, 1400, 7400, np.exp(-T(3.4) / .7)), .8, .03), (sherds(r, 2.4, 40, 1.5, 1300, 7000), .5, .08), (splash(r, 1.6, 1.7), .5, .14), (boil(r, 2.2, np.linspace(1, 0, N(2.2)) ** 1.2), .30, .4), (norm(clatter(r, 2.4, 10, (180, 900), (.03, .14)), 0), .35, .2), dur=d), pansair(1.8, 1113), .18, 38), (-1, 0, -1, -1, -2, -2, -3, -6, -12), (-20, 4, .003, .15), 1.7, -48, 1.0, 28, push=8)
@sfx('charge_sweep', 2, q=3)
def _(r, i):
    """Pan after pan after pan. One step of it: a contactor, a slap across the brine, the note, and it has already moved on. src/audio/station.js plays it where the light is."""
    d = 1.5; e = curve(.8, (0, 0), (.005, 1), (.3, .5), (.8, 0)); return finish(space(mix((clack(r, 620 * jit(r), .07, .0006, 160, 1.3, .2, .25, 4), .8), (snarl(r, .8, e), 1), (splash(r, .5, .9, .6), .5), (thump(.45, 128, 48, .025, .085), .9), (whoosh(r, .55, 260, 1900, .3, 1, 1.6), .35), (boil(r, .8, np.sin(np.pi * T(.8) / .8)), .22, .35), dur=d), pansair(1.1, 1114), .15, 60), 1.55, end=-46, fade=.25)
@sfx('charge_strike_warn', 2, q=3)
def _(r, i):
    """A circle, and the air in it stands on end. A hiss that draws itself together, a tick, a tick; one's teeth know before one does. 1.2 s, its end is the strike."""
    L = 1.5; d = L + .04; u = T(L) / L; e = (.15 + .85 * u ** 1.6) * np.minimum(1, u * 40) * np.minimum(1, (1 - u) * 60); x = np.zeros(N(L)); t = .05
    while t < L - .06: add(x, relaybox(r, 2600 * jit(r, .1)), t, .3 + .7 * t / L); t += .20 * (1 - .8 * t / L)
    return finish(mix((norm(corona(r, L, 260, False, 1500 , 11000) * e, 0), 1), (norm(np.sin(phase(1000 * 2 ** (1.4 * u ** 1.5) * (1 + .008 * wander(L, 20, r)))) * e * u, 0), .28), (norm(x, 0), .45), (norm(svf(brown(L, r), 70 + 160 * u, .9) * e, 0), .5), dur=d), 1.45, end=-70, fade=.03)
@sfx('charge_recharge', 1, q=3)
def _(r, i):
    """It has to take on more. The switchboard swings open on two hinges the size of a hand, the knife goes over from one side to the other, and the thing draws breath: up a fifth, clean for once. Behind the board is the main fuse, and one can hear it. Shoot now."""
    d = 3.6; L = 2.6; u = T(L) / L; e = np.minimum(1, u * 5) * (1 - u) ** .6; return finish(space(mix((clack(r, 480 * jit(r), .10, .0009, 135, 1.4, .15, .3, 4), .8), (creak(r, .9, 9, 17, 190, 10, .14), .7, .10), (knifeswitch(r, 1, 360), .9, .52), (iron(r, 164, .5, .9, .0014), .5, .92), (norm(sum(np.sin(phase(f * 2 ** (.585 * np.clip((u - .15) / .35, 0, 1) ** 1.2))) * a for f, a in ((200, 1), (400, .8), (800, .5), (1200, .25))) * e, 0), .55, .55), (norm(svf(pink(L, r), 160 + 600 * u, 1.1) * e, 0), .4, .5), (norm(corona(r, L, 90) * e, 0), .22, .55), (rack_(r, 2.4, 50, 1.8), .35, .5), dur=d), pansair(1.4, 1115), .16, 60), 1.45, end=-46, fade=.6)
@sfx('charge_fuse_loop', 1, loop=True, q=4)
def _(r, i):
    """The main fuse, bare: a strip of tin as wide as a hand with all of it going through. It shimmers, it sings, and it drips a little."""
    d = 3.0; p = ptone(np.full(N(d), 100.0)); g = np.abs(np.sin(p / 2)) ** 3; x = np.zeros(N(d)); [add(x, arcing(r, .16, dec(.16, .035)), t, r.uniform(.4, 1), True) for t in np.sort(r.uniform(0, d, 11))]; f = 1210 * (1 + .012 * wander(d, 7, r, True)); return lsat(mains(r, d, tuple((k, 1 / k ** .42) for k in range(1, 15)), .08, True) * .34, 2.4) + unit((np.sin(ptone(f)) + .6 * np.sin(ptone(f * 1.513)) + .3 * np.sin(ptone(f * 2.32))) * (.5 + g)) * .13 + unit(lnoise(d, band(1500, 9500), r) * g) * .14 + norm(x, 0) * .20
@sfx('charge_fuse_hit', 5, q=3)
def _(r, i):
    """Into the fuse: a gong with a spark in it."""
    m = (400 * jit(r, .04) * np.array([1, 1.005, 1.513, 2.32, 3.1, 4.6]), np.array([1, .8, .8, .5, .35, .2]), .34 * np.array([1, .95, .8, .5, .35, .2])); return finish(space(mix((norm(ring(hitpulse(N(.8), 0, .0005), m), 0), 1), (snarl(r, .35, dec(.35, .06, .001)), .75), (thump(.3, 146, 62, .014, .042), .9), (burst(r, .10, [(700, .035, 0), (2400, .025, 2), (8000, .014, 1)], .0001), .6)), pansair(.8, 1116), .13, 80), 1.6, end=-46, fade=.18)
@sfx('charge_link', 2, q=3)
def _(r, i):
    """Its own earthing link: a copper blade on its flank that is there for the safety of the staff. It goes home, and the charge goes the way of all charges: a bark, and a groan that runs down through the floor."""
    d = 3.2; L = 1.7; u = T(L) / L; e = np.minimum(1, u * 120) * (1 - u) ** 1.1; return record(space(mix((norm(ring(hitpulse(N(.7), 0, .00015), (D5 * np.array([1, 1.003, 2.74]), np.array([1, .8, .5]), np.array([.5, .45, .2]))), 0), .4), (knifeswitch(r, 1, 300), .9, .03), (sat(sheet_(r, .6, .2), 2), .8, .05), (norm(sat(sum(np.sin(phase(200 * 2 ** (-1.9 * u) * k)) / k ** .5 for k in (1, 2, 3.026, 4, 6)), 2.4) * e, 0), .9, .06), (snarl(r, L, e), .7, .06), (thump(.8, 110, 34, .04, .15), .9, .05), (rack_(r, 2.2, 80, .9), .45, .10), dur=d), pansair(1.5, 1117), .16, 42), (-1, 0, -1, -1, -2, -4, -5, -8, -14), (-20, 4, .003, .14), 1.6, -48, .7, 28, push=8)
@sfx('charge_hurt', 4, q=3)
def _(r, i):
    """It thanks you for your call."""
    return finish(space(mix((frame_(r, 1.3, ((0, .0008, 1),), 5, 92, .8), 1), (rack_(r, 1.2, 34, .35), .60, .01), (snarl(r, .3, dec(.3, .05, .001)), .30), (china(r, 1300 * jit(r, .1), .3, .08), .20)), pansair(1.0, 1118), .15, 50), 1.5, end=-46, fade=.35)
@sfx('charge_dark', 3, q=3)
def _(r, i):
    """A row of jars going out (the runtime plays each a tone under the last): a sigh through seventy necks, two tones down, and the glass is only glass."""
    d = 2.2; L = 1.5; u = T(L) / L; e = np.minimum(1, u * 14) * (1 - u) ** 1.3; k = (1, .997, 1.003)[i]; return finish(space(mix((relaybox(r, 850), .5), (norm(sum(np.sin(phase(f * k * 2 ** (-.35 * u) * (1 + .002 * wander(L, 4, r)))) * a for f, a in ((400, 1), (605, .8), (800, .5), (1210, .3))) * e, 0), .8, .02), (norm(svf(pink(L, r), 900 * 2 ** (-1.5 * u), 1.4, 'bp') * e, 0), .45, .02), (rack_(r, 1.4, 14, .5), .30, .05), (norm(corona(r, .6, 200) * np.linspace(1, 0, N(.6)) ** 2, 0), .18), dur=d), pansair(1.3, 1119), .16, 120), 1.3, end=-48, fade=.5)
@sfx('charge_die', 1, q=4)
def _(r, i):
    """`charge:dying` to `charge:dead`, ten seconds, cut to src/charge/finale.js. The fuse goes, white, and the hundred cycles let go from the top down. The needle runs back along the whole of its scale and lies down against the stop at 2.2. Then the rows of jars go dark from the top, five of them, 2.6 to 7.4 (`charge_dark`, played there, and only
    a breath of it in here); the blue leaves the crystal one piece a second from 1.0 on, each a chime a tone lower and shorter; the lamps go out at 8.6 and the frame settles on its feet; and after that there are drops on glass, big ones, and one waits for the next."""
    d = 11.5; b = np.zeros((2, N(d))); add(b, stereo(bigbang(r, 1.4, 118)), 0, .8); add(b, stereo(sat(sheet_(r, .8, .24), 2)), 0, .55); [add(b, stereo(snarl(r, 2.4, dec(2.4, .55, .001)), p), .01, .35) for p in (-.5, .5)]; L = 6.6; u = T(L) / L; e = np.minimum(1, u * 80) * (1 - u) ** 1.5; add(b, stereo(norm(sat(sum(np.sin(phase(MAINS * k * (1 - .82 * u ** .8))) * a for k, a in ((1, .7), (2, 1), (3.026, .6), (4, .5), (6, .3), (8, .2))), 1.8) * e, 0)), .05, .50); add(b, stereo(rack_(r, 3.0, 150, 1.8, 1, 380, 1600, .5), .1), .06, .32)
    t, k = .7, 0
    while t < 2.1: add(b, stereo(needle(r, k), .1), t, .24); t += .055 + .010 * k * .5; k += 1
    q = 2.2; v = .5
    for j in range(6): add(b, stereo(needle(r, j), .1), q, v); q += .11 * .8 ** j; v *= .55
    for j, (q, p) in enumerate(((2.6, -.3), (3.8, .3), (5.0, 0), (6.2, -.2), (7.4, .2))): add(b, stereo(norm(np.sin(phase(np.array(400 * .891 ** j) * 2 ** (-.35 * T(1.4) / 1.4))) * np.sin(np.pi * T(1.4) / 1.4) ** 1.2, 0), p), q, .06)
    for j in range(8): f = 1600 * 2 ** (-2 * j / 12); add(b, stereo(chimes(r, 1.4, (f, f * 1.513), .5 - .045 * j, step=.01), (-.7, .6, -.3, .8, -.5, .2, 0, .4)[j]), 1.0 + j, .13 - .012 * j)
    add(b, stereo(groan(r, 1.8, np.linspace(9, 4, N(1.8)), lattice(r, 52, 14, 1.3))[:N(1.8)]), 5.2, .22); add(b, stereo(mix((thump(1.0, 82, 34, .05, .18), 1), (rack_(r, 1.4, 26, .4), .4, .03))), 8.6, .38)
    for q, p, f in ((7.9, .4, 1180), (9.2, -.5, 1320), (9.75, .1, 1050), (10.2, .6, 1240), (10.5, -.3, 1390), (10.8, .2, 1120)): add(b, stereo(norm(modal(.5, f * np.array([1, 1.5, 2.32]), [1, .5, .3], [.16, .08, .04], .4), 0), p), q, .09)
    return finish(space(b, fit(pansair(2.2, 1120, 2), N(2.2)), .20, 36), 1.45, end=-58, fade=1.0)
