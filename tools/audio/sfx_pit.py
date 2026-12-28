"""Number One Pit: down, dark, and older than anything so far. The tower was hard and bright and kept time; this is salt, timber and a great weight standing on both,
and between two sounds there is nothing at all. A roadway four metres square answers at once, close to the ear; a room answers late, from a long way up, and has lost
its treble on the way. Nothing here is loud except what falls. What is usable has one clean note in it, as everywhere, and here it is an E: the bell is one, the yield
plates are an octave and a half over it, and the chapter never gets the chord that belongs to it until the bell is rung on purpose."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, slab, groan, lattice
from sfx_yard import RAIL, plank, splinter, chainrun, relaybox, railring, pebbles
from sfx_town import rubble, pour, iron, creak
from voicing import STEEL, HUGE, BANG

E4, E5, B5 = 329.63, 659.26, 987.77

@lru_cache(None)
def road(dur=.9, seed=0, ch=1):
    """A roadway cut square through salt: four metres to every wall, so the first dozen reflections come inside forty milliseconds and the rest runs away down the road."""
    r = rng('road', seed); L = [(t, .62 * .80 ** k, 4800 * .87 ** k, r.uniform(-.9, .9)) for k, t in enumerate(np.cumsum(r.uniform(.0085, .0145, 16))) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(95, dur * .9, .8), (280, dur * .95, 1), (850, dur * .7, .7), (2600, dur * .36, .35), (7000, dur * .14, .12)], r, 2, .010, .010), e.shape[-1]); x = e + .40 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def room_(dur=2.4, seed=0, ch=1):
    """The old rooms: ten metres up, forty across, pillars in the way. The first answer is late and the last one is all bass."""
    r = rng('oldroom', seed); L = [(t, .40 * .86 ** k, 3400 * .90 ** k, r.uniform(-.95, .95)) for k, t in enumerate((.029, .041, .058, .071, .096, .118, .149, .183, .222, .27, .33)) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(80, dur * 1.0, .9), (240, dur * .95, 1), (750, dur * .72, .75), (2300, dur * .38, .35), (6500, dur * .14, .1)], r, 2, .03, .045), e.shape[-1]); x = e + .55 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def chips(r, dur, n, span, lo=1400, hi=5600):
    """Splinters of rock salt: glassier than plaster, drier than gravel. Every one is a small crystal with a flat side."""
    x = np.zeros(N(dur)); [add(x, modal(.045, lo * (hi / lo) ** r.random() * np.array([1, 1.63, 2.37]), [1, .55, .3], [.013, .008, .005], .5) * r.choice([-1, 1]), min(t, dur - .05), r.lognormal(-1.0, .65)) for t in np.sort(r.beta(1.0, 2.2, n) * span)]; return norm(x, 0)
def boulders(r, dur, n, span, k=1.0):
    """Slabs of roof arriving one on top of another: each a dead weight, a crack through it, and no ring."""
    x = np.zeros(N(dur))
    for t in np.sort(r.beta(1.1, 1.8, n) * span): s = r.uniform(.4, 1); add(x, thump(.5, 96 * k / s ** .3, 38 * k, .022, .05 + .06 * s, 1, 1.8, .002) + .55 * fit(burst(r, .3, [(120, .16, 2), (340, .11, 2), (1000, .07, 0), (3000, .04, -3)], .0006), N(.5)), min(t, dur - .5), s)
    return norm(x, 0)
def shaftbell(r, vel=1.0, dur=5.5, t=6.6, f=E4):
    """One stroke of the winding bell: cast iron and too thick, two hundredweight, struck from outside by a hammer on a crank. It has been painted a great many times and there is a
    flaw in the lip, so the note beats, slowly, and the hum under it lasts longest."""
    k = np.array([.5, .5012, 1, 1.0035, 1.193, 1.498, 2.0, 2.006, 2.52, 3.01, 4.17, 5.43, 6.8]); a = np.array([.75, .62, 1, .85, .62, .30, .75, .55, .36, .30, .26, .16, .08]) * (.35 + .65 * vel) ** (np.arange(13) * .18); d = t * np.array([1.25, 1.2, .9, .86, .62, .45, .42, .40, .25, .20, .12, .08, .05])
    y = norm(ring(hitpulse(N(dur), 0, .0009 - .0004 * vel), (f * k, a, d)), 0); return mix((y, 1), (clack(r, 1180 * jit(r, .02), .035, .0004, 205, 1.1, .16, .2, 4), .34), (thump(.2, 170, 92, .01, .03), .40), (norm(hp(white(.006, r), 2500) * dec(.006, .0012, .00005), 0), .20)) * vel
def belting(r, d, v=1.0):
    """The belt itself: a mile of rubber over steel idlers. Each idler has its own dry bearing; the joint in the belt slaps every one of them once a lap."""
    n = N(d); rub = lring(lnoise(d, band(120, 2600, -.4), r) * (.8 + .2 * wander(d, 9, r, True)), bar(118, r, .12, 900, ratios=np.arange(1, 9) * 1.)); idl = np.zeros(n)
    for k, t in enumerate(every(d, .125, r, .05)): add(idl, clack(r, (610, 540, 720, 480)[k % 4] * jit(r, .03), .035, .0012, 136, 1.1, .06, .12, 3), t, (.9, .45, .65, .4)[k % 4] * jit(r, .15), True)
    return unit(rub) * .5 + unit(idl) * .5

# ── The cage ─────────────────────────────────────────────────────────────────
@sfx('cage_loop', 1, loop=True, q=4)
def _(r, i):
    """Going down. Wooden guides, not rails: four iron shoes run on them, tarred and dry by turns; the floor drums, the bonnet chain swings, and the rope hums its one low note."""
    d = 6.0; n = N(d); g = unit(lnoise(d, band(40, 520, -.5), r)) * .6 + unit(lring(lnoise(d, band(250, 3000, -.4), r) * (.6 + .4 * np.sin(ptone(np.full(n, 7.0)))) * .3, box_modes(r, 132, .12))) * .5; j = np.zeros(n); ch = np.zeros(n); sq = np.zeros(n)
    for k, t in enumerate(every(d, .75, r, .02)): add(j, mix((plank(r, .3, 152 * jit(r, .05), .08, .003), 1), (thump(.3, 96, 48, .02, .05), .8), (iron(r, 260 * jit(r, .05), .2, .4, .0012), .25)), t, .65 + .35 * (k % 2), True); add(j, plank(r, .25, 176 * jit(r, .05), .06, .002), t + .09, .5, True)
    [add(ch, norm(ring(hitpulse(N(.2), 0, .0006), bar(r.uniform(780, 1500), r, .10, 2600, ratios=DISC[:6])), 0), t, r.lognormal(-1, .5), True) for t in np.sort(r.uniform(0, d, 26))]; [add(sq, creak(r, .8, 26, 44, 290 * jit(r, .06), 9, .13), t, r.uniform(.6, 1), True) for t in (1.1, 3.6, 5.0)]
    rope = sum(np.sin(ptone(np.full(n, f) * (1 + .003 * wander(d, 1.2, r, True)))) * a for f, a in ((55, 1), (82.4, .7), (110, .6), (165, .35))); return lsat(g * .28 + unit(j) * .22, 1.7) + unit(rope) * .10 + unit(ch) * .055 + unit(sq) * .05
@sfx('cage_stop', 2, q=3)
def _(r, i):
    """The keps come out under it and it sits down on them: iron on iron, then the whole rope overhead finds out."""
    d = 2.6; tw = norm(sum(np.sin(phase(55 * k * (1 + .02 * np.exp(-T(1.8) / .3) * np.sin(phase(np.full(N(1.8), 3.1)))))) * a * np.exp(-T(1.8) * (1.4 + .5 * k)) for k, a in ((1, 1), (2, .8), (3, .6), (5, .3))), 0)
    return finish(space(mix((clack(r, 520 * jit(r), .14, .0009, 122, 1.4, .1, .35, 4), .6), (blow(r, 1.5, join(plate(2.4, 2.4, .02, r, .7, 480, .95, 4500, 26, keep=160), bar(138 * jit(r), r, .7, 1200, ratios=DISC) + (.8,)), HUGE, (92, 34, .035, .13), ((0, .0012, 1), (.10, .0015, .5)), .55, 5), 1, .13), (tw, .30, .16), (norm(chainrun(r, .9, 9), 0), .18, .18), (creak(r, .8, 44, 14, 240, 10, .16), .26, .35), (plank(r, .3, 140, .1, .004), .4, .14), dur=d), road(1.4, 1), .20, 50), 1.6, end=-46, fade=.4)
@sfx('cage_gate', 3, q=3)
def _(r, i):
    """A gate that goes up: flat iron bars in a channel, a counterweight on a chain, a drop latch that wants a second go."""
    d = 1.5; rat = np.zeros(N(.8)); t, g = .02, .05
    while t < .60: add(rat, mix((clack(r, 1240 * jit(r, .1), .06, .0005, 230, .8, .12, .16, 4), 1), (iron(r, 410 * jit(r, .06), .14, .25, .0007), .3)), t, .5 + .5 * jit(r, .4)); t += g * jit(r, .25); g = max(.022, g * .92)
    return finish(space(mix((rat, .75), (scrape(r, .6, 420, 3400, None, 40, bar(390, r, .1)), .28, .02), (norm(chainrun(r, .7, 12), 0), .22, .02), (clack(r, 620 * jit(r), .13, .0007, 146, 1.3, .2, .35, 4), .5, .63), (clack(r, 560 * jit(r), .16, .0007, 138, 1.4, .22, .4, 4), 1, .79 * jit(r, .02)), (iron(r, 226 * jit(r), .5, .7, .001), .30, .80), dur=d), road(1.0, 2), .18, 90), 1.5, end=-46, fade=.3)
@sfx('shaft_wind_loop', 1, loop=True, q=5)
def _(r, i):
    """Three hundred metres of brick pipe with a town at the top. The air goes down it because it has to go somewhere, and the shaft has a note, a very low one, and its fifth."""
    d = 12.0; L = []; g = .6 + .4 * wander(d, .35, r, True)
    for c in range(2): a = unit(lsvf(lnoise(d, band(40, 1800, -.7), r), 210 * 2 ** (.7 * (g - .6)), .8)); m = sum(unit(lsvf(lnoise(d, band(40, 900, -.2), r), f * 2 ** (.02 * wander(d, .5, r, True)), 34, 'bp')) * k for f, k in ((82.4, 1), (123.5, .7), (165, .35), (247, .2))); L.append((a * .5 + unit(m) * .42 * (.5 + .5 * np.maximum(0, wander(d, .3, r, True)))) * g + unit(lnoise(d, band(700, 3200, -.6), r)) * .03 * g)
    return np.stack(L)

# ── The roof, and what holds it ──────────────────────────────────────────────
@sfx('roof_tick', 6, q=4)
def _(r, i):
    """The salt working. A small dry crack somewhere in several million tons, and now and then a second, thinking about it."""
    d = .9; c = mix((modal(.12, np.array([1450, 2380, 3900]) * jit(r, .18), [1, .6, .35], [.020, .013, .008], .6), .7), (norm(hp(white(.007, r), 1500) * dec(.007, .0010, .00005), 0), .6), (thump(.12, 210 * jit(r, .15), 118, .006, .018), .55)); x = mix((c, 1), (c, r.uniform(.15, .4), r.uniform(.07, .26)), (chips(r, .5, 4, .35), .16, .05), dur=d); return finish(space(x, room_(1.7, 3), .26, 180), 1.3, end=-46, fade=.25)
@sfx('roof_creak', 4, q=3)
def _(r, i):
    """A prop taking more than it was cut for: fibres letting go one after another in dry timber, slower and lower than any door, and the bed above moving to meet it."""
    d = r.uniform(1.3, 1.9); u = T(d) / d; a, b = r.uniform(9, 16), r.uniform(26, 48); x = creak(r, d, a, b, r.uniform(92, 128), 13, .30); lo = groan(r, d, b * .5 + a * u, lattice(r, r.uniform(44, 58), 14, .7))[:N(d)]; sn = np.zeros(N(d)); [add(sn, plank(r, .2, r.uniform(210, 420), .04, .0004), t * d * .9, r.uniform(.3, 1)) for t in r.uniform(.2, 1, 4)]
    return finish(space(mix((x, 1), (norm(lo, 0), .55), (sn, .28), (chips(r, d, 9, d * .9), .12), (norm(crunch(r, d, 60 + 260 * u ** 2, 700, 4500), 0), .12)), room_(1.8, 5), .22, 45), 1.5, end=-46, fade=.35)
@sfx('prop_ping', 4, q=3)
def _(r, i):
    """The yield plate: a B over the bell's E, bright iron on a hydraulic leg, and the leg going stiff under it."""
    f = B5 * (1, 1.006, .994, 1.011)[i]; m = (f * np.array([1, 1.003, 1.5, 2.74, 2.76, 5.1, 7.9]), np.array([1, .8, .4, .7, .55, .35, .16]), np.array([.9, .8, .45, .4, .38, .16, .08])); return finish(space(mix((norm(ring(hitpulse(N(1.1), 0, .00012), m), 0), .9), (norm(hp(white(.008, r), 3200) * dec(.008, .0012, .00005), 0), .5), (thump(.14, 300, 140, .007, .02), .5), (clack(r, 540 * jit(r), .1, .0006, 142, 1.3, .3, .3, 4), .75, .045), (norm(ring(hitpulse(N(.5), 0, .0010), bar(196 * jit(r), r, .25, 1400, ratios=FREE_BAR[:5])), 0), .28, .046)), road(1.0, 7), .20, 200), 1.6, end=-46, fade=.3)
@sfx('prop_kick', 4, q=3)
def _(r, i):
    """It lets go: the wedge out with a bang, the leg spitting its oil, and fourteen feet of timber thrown across the floor."""
    d = 1.5; tim = np.zeros(N(1.1)); t, g, a = .16, .20, 1.0
    while t < .95 and a > .08: add(tim, mix((plank(r, .3, 138 * jit(r, .12), .08, .0012), 1), (plank(r, .2, 300 * jit(r, .15), .04, .0006), .35)), t, a); t += g * jit(r, .15); g *= .66; a *= .62
    return finish(space(mix((blow(r, .7, bar(204 * jit(r), r, .3, 1700, ratios=FREE_BAR[:6]), BANG, (128, 46, .018, .05), ((0, .0005, 1),), .7, 5), 1), (splinter(r, .5, 6, .18), .55, .004), (air(r, .55, .12, 700, 7500, .003), .42, .012), (norm(tim, 0), .75), (norm(crunch(r, .8, curve(.8, (0, 1800), (.8, 20)), 900, 6000), 0), .22, .01), dur=d), road(1.1, 8), .18, 55), 1.6, end=-46, fade=.3)
@sfx('roof_warn', 3, q=3)
def _(r, i):
    """Get out from under it. Small stuff first, a handful, then a barrowful, ticking off the floor, the bed splitting over it all the way along, faster and faster. 1.7 s long; whoever plays it
    cuts it when the rest arrives."""
    d = 1.75; u = T(d) / d; e = .25 + .75 * u ** 1.3; sp = groan(r, d, 14 + 90 * u ** 2, lattice(r, 62 * jit(r, .06), 15, .5))[:N(d)]; run = np.zeros(N(d)); t = .0
    while t < d - .15: add(run, mix((modal(.08, r.uniform(500, 1500) * np.array([1, 1.7, 2.8]), [1, .5, .3], [.018, .011, .007], .6), 1), (norm(hp(white(.006, r), 1200) * dec(.006, .001, .0001), 0), .6)), t, r.uniform(.4, 1)); t += .16 * (1 - .85 * t / d) * r.uniform(.6, 1.4)
    return finish(space(mix((norm(crunch(r, d, 250 + 3600 * u ** 1.6, 800, 7500, .5) * e, 0), .8), (norm(pour(r, d, e, 900, 7500), 0), .34), (norm(run * e, 0), .75), (norm(sp * e, 0), .6), (rubble(r, d, 26, d * .9), .35), dur=d), road(1.0, 9), .16, 60), 1.6, end=-60, fade=.12)
@sfx('roof_fall', 4, q=3)
def _(r, i):
    """The biggest weight in the pit, and it was over your head. No ring in it anywhere: the bed comes down whole, breaks, and is followed by everything that was leaning on it; the air
    goes out from under it along the road like a door being slammed, and the dust runs for three seconds."""
    d = 4.4; e = curve(d, (0, 0), (.008, 1), (.14, .85), (.45, .36), (1.4, .12), (d, 0)); w = burst(r, 1.7, [(36, 1.0, 6), (82, .80, 6), (200, .55, 4), (520, .36, 2), (1500, .24, 1), (4600, .14, -2)], .004); tail_ = curve(d, (0, 4800), (.3, 2800), (1.0, 700), (2.4, 120), (d, 12))
    return record(space(mix((w, 1), (thump(1.6, 82 * jit(r), 25, .07, .32, 1, 2, .003), 1.2), (boulders(r, 1.9, 17, 1.2), .80, .015), (pour(r, d, e, 350, 6500), .55), (norm(crunch(r, d, tail_, 700, 6500), 0), .34, .03), (splinter(r, .9, 9, .4), .26, .02), (whoosh(r, 1.1, 60, 620, .12, .8, 1.4), .45, .02), (rubble(r, 2.8, 46, 2.2), .24, .25), dur=d), room_(2.8, 10 + i), .22, 38), (0, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .005, .18), 1.8, -48, .9, 25, .18)
@sfx('fall_slump', 3, q=3)
def _(r, i):
    """What was shutting the road thinks better of it, over two seconds: it settles, spreads, and there is a gap at the top again."""
    d = 2.9; e = curve(d, (0, 0), (.12, .7), (.7, 1), (1.6, .5), (d, 0)); return finish(space(mix((norm(pour(r, d, e, 300, 5200), 0), .7), (boulders(r, 2.2, 9, 1.6, 1.15), .75, .03), (rubble(r, 2.4, 60, 1.9, 300, 2000), .5, .03), (norm(crunch(r, d, 60 + 2400 * e, 500, 4800), 0), .4), (thump(1.0, 74, 32, .06, .2), .5, .22), dur=d), road(1.4, 14), .18, 42), 1.6, end=-46, fade=.5)
@sfx('fall_cut_loop', 1, loop=True, q=4)
def _(r, i):
    """From the other side of the fall: picks into loose salt, coming through."""
    d = 3.0; n = N(d); m = np.abs(np.sin(ptone(np.full(n, 9.0)))) ** .7; cut = unit(crunch(r, d, 2600, 500, 6000, .5)) * m; lo = unit(lnoise(d, band(50, 420, -.4), r)) * (.5 + .5 * m); pk = np.zeros(n); [add(pk, mix((thump(.16, 150, 78, .01, .03), 1), (chips(r, .16, 5, .08), .6)), t, r.uniform(.5, 1), True) for t in every(d, 1 / 18, r, .2)]; return lsat(cut * .22 + lo * .22 + unit(pk) * .26, 2.0) + unit(whine(r, d, 74, .01, 3, ((1, 1), (2, .8), (3, .5), (6, .3)))) * .10
@sfx('subside', 2, q=3)
def _(r, i):
    """The whole district moves a finger's breadth. It comes up from under the feet, is all below the voice, and every joint in the roof has something to say as it goes past; then it stops, and
    somewhere a piece of salt falls on to iron."""
    d = 6.0; e = curve(d, (0, 0), (1.0, .8), (2.0, 1), (3.4, .55), (5.0, .1), (d, 0)); L = []
    for c in range(2): q = rng('subside', i, c); L.append(norm(svf(brown(d, q), 70 + 90 * e, .9) * e, 0) * .9 + norm(groan(q, d, 5 + 10 * e, lattice(q, 33, 18, 1.6))[:N(d)] * e, 0) * .5 + norm(crunch(q, d, 20 + 420 * e ** 2, 500, 3800, .5), 0) * .14 + rubble(q, d, 22, 4.0) * .13)
    x = np.stack(L); [add(x, stereo(fit(creak(r, 1.6, 8, 15, 104 * jit(r, .1), 12, .3), N(1.6)), p), t, .26) for t, p in ((.6, -.6), (1.9, .5), (2.9, -.1))]; add(x, stereo(iron(r, 340, .5, .8, .0006), .5), 4.6, .10); y = np.sin(phase(31 + 5 * e)) * e; x = x + stereo(y) * .5; return finish(space(x, room_(2.6, 16, 2), .20, 60), 1.6, end=-50, fade=.8)

# ── Belts, doors and breakers ────────────────────────────────────────────────
@sfx('belt_loop', 1, loop=True, q=4)
def _(r, i):
    d = 4.0; n = N(d); lap_ = np.zeros(n); add(lap_, mix((clack(r, 330, .08, .003, 98, 1.4, .05, .25, 3), 1), (thump(.2, 120, 66, .015, .035), .7)), .8, 1, True); mt = whine(r, d, 48.5, .004, 1.2, ((1, .8), (2, 1), (3, .5), (4, .5), (7, .2))); sq = unit(lsvf(lnoise(d, band(900, 4000), r), 1420 * 2 ** (.05 * wander(d, 1.5, r, True)), 30, 'bp')) * np.maximum(0, np.sin(ptone(np.full(n, 1.75)))) ** 6
    return lsat(belting(r, d) * .30 + unit(mt) * .12, 1.7) + unit(lap_) * .06 + sq * .035 + unit(crunch(r, d, 140, 1800, 7500)) * .03
@sfx('belt_ride_loop', 1, loop=True, q=4)
def _(r, i):
    """On it. Every idler comes up through the boots as a small soft knock, eight a second, and the rubber breathes between them."""
    d = 3.0; n = N(d); k_ = np.zeros(n)
    for k, t in enumerate(every(d, .125, r, .03)): add(k_, mix((thump(.16, 104 * jit(r, .05), 58, .012, .032), 1), (clack(r, 460 * jit(r, .08), .03, .0018, 128, .9, .04, .1, 3), .35)), t, (.95, .6, .8, .55)[k % 4], True)
    return lsat(unit(k_) * .30 + unit(lnoise(d, band(55, 700, -.6), r) * (.75 + .25 * wander(d, 6, r, True))) * .16, 1.6) + unit(lnoise(d, band(900, 4200, -.4), r)) * .035 + unit(crunch(r, d, 260, 1500, 7000)) * .03
@sfx('belt_start', 2, q=4)
def _(r, i):
    """The contactor, the slack coming out of it with a jerk, and a second of getting under way."""
    d = 1.7; u = np.minimum(T(1.6) / 1.0, 1); f = 14 + 34 * u; mt = norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, .8), (2, 1), (3, .5), (4, .5), (7, .25))), 1.6) * curve(1.6, (0, 0), (.05, 1), (1.0, .8), (1.6, 0)), 0); id_ = np.zeros(N(1.6)); t = .06
    while t < 1.4: add(id_, clack(r, 560 * jit(r, .15), .035, .0012, 136, 1.1, .06, .12, 3), t, .5 + .5 * min(1, t)); t += .14 / (.35 + min(1, t))
    return finish(space(mix((relaybox(r, 1150), .25), (blow(r, .6, bar(128 * jit(r), r, .3, 1000, ratios=RAIL), STEEL, (104, 46, .02, .06), ((0, .0014, 1), (.05, .0018, .5)), .4, 4), .9, .03), (mt, .5, .03), (norm(id_, 0) * curve(1.6, (0, 1), (1.0, 1), (1.6, 0)), .5, .03), (norm(crunch(r, .8, curve(.8, (0, 900), (.8, 20)), 700, 3200), 0), .08, .04), dur=d), road(1.0, 18), .15, 50), 1.5, end=-46, fade=.35)
@sfx('belt_stop', 2, q=4)
def _(r, i):
    d = 1.8; f = 48 * (1 - T(1.4) / 1.4) ** .8 + 7; mt = norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, .8), (2, 1), (3, .5), (4, .4))), 1.6) * curve(1.4, (0, .9), (.8, .6), (1.4, 0)), 0); id_ = np.zeros(N(1.5)); t = .02; g = .12
    while t < 1.35: add(id_, clack(r, 520 * jit(r, .15), .04, .0013, 132, 1.1, .06, .12, 3), t, 1 - .5 * t); t += g; g *= 1.17
    return finish(space(mix((relaybox(r, 900), .3), (mt, .5, .01), (norm(id_, 0), .6, .01), (creak(r, .9, 40, 9, 176 * jit(r, .06), 10, .18), .5, .45), (thump(.5, 88, 44, .03, .08), .6, 1.10), (plank(r, .25, 150, .07, .003), .35, 1.11), dur=d), road(1.0, 19), .15, 50), 1.5, end=-46, fade=.35)
@sfx('belt_switch', 2, q=3)
def _(r, i):
    """An amber lever in an iron box, over the middle and home, and a B from the plate because everything usable has one."""
    d = 1.0; return finish(space(mix((clack(r, 760 * jit(r), .08, .0005, 160, 1.2, .3, .25, 4), .8), (scrape(r, .12, 700, 4200, None, 60, bar(520, r, .08)), .2, .03), (clack(r, 470 * jit(r), .16, .0007, 118, 1.5, .25, .4, 4), 1, .15), (norm(ring(hitpulse(N(.8), 0, .0002), (B5 / 2 * np.array([1, 1.004, 2.0, 2.76]), np.array([1, .7, .5, .4]), np.array([.6, .5, .3, .2]))), 0), .28, .15), (relaybox(r, 1300), .4, .21)), road(.8, 20), .15, 90), 1.5, end=-46, fade=.25)
@sfx('flaps', 4, q=4)
def _(r, i):
    """Rubber curtain in the face: eight heavy strips, one after the other, over and past."""
    d = .95; x = np.zeros(N(d))
    for k in range(8): L = .13; add(x, mix((norm(bp(pink(L, r), 260, 2600) * np.sin(np.pi * T(L) / L) ** .6, 0), .6), (thump(.12, 176 * jit(r, .15), 92, .008, .022), .8), (norm(bp(white(.02, r), 900, 4200) * dec(.02, .004, .0008), 0), .45)), .02 + .055 * k * jit(r, .15), r.uniform(.45, 1))
    return finish(space(mix((x, 1), (whoosh(r, .8, 140, 900, .35, .9, 1.3), .55), (cloth(r, .6, 180, 1800, 22), .25, .05), dur=d), road(.7, 21), .12, 90), 1.4, end=-46, fade=.2)
@sfx('breaker_loop', 1, loop=True, q=4)
def _(r, i):
    """Two toothed rolls turning towards each other with nothing in between, for the moment."""
    d = 4.0; n = N(d); tm = np.zeros(n); gr = np.abs(np.sin(ptone(np.full(n, 5.5)))) ** 1.5
    for k, t in enumerate(every(d, 1 / 5.5, r, .03)): add(tm, mix((iron(r, (118, 131)[k % 2] * jit(r, .02), .22, .35, .0018), .6), (thump(.2, 92, 48, .016, .045), 1), (clack(r, 390 * jit(r, .06), .05, .001, 112, 1.2, .1, .16, 3), .5)), t, .65 + .35 * (k % 2), True)
    return lsat(unit(tm) * .30 + unit(whine(r, d, 41.2, .006, 1.5, ((1, 1), (2, .9), (3, .7), (5, .3)))) * .17, 2.1) + unit(crunch(r, d, 700, 600, 5200, .6) * gr) * .11 + unit(lnoise(d, band(40, 260, -.5), r)) * .14
@sfx('breaker_feed', 4, q=3)
def _(r, i):
    """Something has gone in that is not salt. It takes four bites."""
    d = 2.1; x = np.zeros(N(d))
    for k in range(4): add(x, blow(r, .8, join(plate(1.2, .8, .006, r, .3, 800, .95, 6000, 60, keep=110), bar(168 * jit(r, .15), r, .3, 1500, ratios=DISC[:7]) + (.7,)), HUGE, (112, 40, .022, .07), ((0, .0008, 1), (.03, .001, .5)), .6, 5), .02 + .20 * k * jit(r, .1), 1 - .17 * k); add(x, crumple(r, .3, 26, .18, 350, 3800), .04 + .2 * k, .5 - .08 * k)
    return finish(space(mix((x, 1), (sparks(r, 1.1, curve(1.1, (0, 1100), (.8, 250), (1.1, 5)), 1900, 9000), .22, .02), (powerdown(r, .8, 330 * jit(r, .1), 40, .2), .25, .05), (norm(crunch(r, d, curve(d, (0, 3200), (.9, 1400), (d, 20)), 500, 5000, .6), 0), .45), (clatter(r, 1.2, 9, (500, 3600), (.03, .2)), .22, .5), (groan(r, .9, 60 - 40 * T(.9), lattice(r, 88, 14, .4)), .28, .1), dur=d), road(1.3, 23), .16, 45), 1.7, end=-46, fade=.35)

# ── Light ────────────────────────────────────────────────────────────────────
@sfx('main_on', 2, q=3)
def _(r, i):
    """A knife switch the length of a forearm, and then the lamps, one after the other away down the road, each with a tink of cold glass; behind them a hum that had been forgotten."""
    d = 3.0; x = np.zeros((2, N(d))); add(x, stereo(mix((clack(r, 430 * jit(r), .18, .0007, 112, 1.5, .25, .4, 4), 1), (sparks(r, .2, curve(.2, (0, 900), (.2, 10)), 1800, 8000), .4, .003), (thump(.3, 104, 52, .02, .05), .6))), 0, 1)
    for k in range(9): a = .82 ** k; add(x, stereo(lp(mix((relaybox(r, 1500), .6), (modal(.35, np.array([2350, 3710, 5200]) * jit(r, .06), [1, .5, .3], [.12, .08, .05], .4), .30, .02), (thump(.12, 190, 105, .008, .02), .5)), 9000 * .86 ** k), (-.5, .5)[k % 2] * a), .10 + .085 * k, .62 * a)
    h = sum(np.sin(phase(np.full(N(2.8), f))) * a for f, a in ((50, .6), (100, 1), (200, .5), (300, .4), (500, .18))) * curve(2.8, (0, 0), (.6, 1), (1.4, .7), (2.8, 0)); add(x, stereo(norm(sat(h, 1.6), 0)), .12, .17); return finish(space(x, room_(2.0, 24, 2), .20, 90), 1.4, end=-46, fade=.7)
@sfx('main_off', 2, q=3)
def _(r, i):
    """The other way: the switch, and the hum falls through the floor. The filaments tick as they cool."""
    d = 2.6; f = 100 * 2 ** (-1.7 * (T(1.1) / 1.1) ** .8); h = sat(np.sin(phase(f)) + .6 * np.sin(phase(f * 2)) + .4 * np.sin(phase(f * 3)), 2) * curve(1.1, (0, 1), (.3, .6), (1.1, 0)); tk = np.zeros(N(2.2)); [add(tk, modal(.08, r.uniform(2400, 5200) * np.array([1, 1.6]), [1, .4], [.015, .009], .5), t, r.uniform(.3, 1) * (1 - .35 * t)) for t in np.sort(r.exponential(.55, 11)) if t < 2.0]
    return finish(space(mix((clack(r, 390 * jit(r), .2, .0008, 104, 1.5, .2, .45, 4), .7), (norm(h, 0), .55, .01), (thump(.6, 88, 34, .04, .12), .7, .01), (tk, .16, .3), dur=d), room_(2.2, 26), .22, 60), 1.5, end=-46, fade=.5)
@sfx('lamp_click', 3, q=3)
def _(r, i):
    """The cap lamp: a brass thumbscrew switch, a finger's width from the ear."""
    return finish(mix((clack(r, 2450 * jit(r, .03), .022, .00018, 520, .6, .25, .07), 1), (clack(r, 1650 * jit(r, .03), .03, .0003, 380, .9, .15, .09), .75, .021), (modal(.12, np.array([4100, 6300]) * jit(r, .03), [1, .5], [.035, .02], .3), .16, .021)), 1.2, end=-46)
@sfx('lamp_break', 3, q=3)
def _(r, i):
    """Glass a hand thick, a filament, a frame."""
    d = 1.3; gl = np.zeros(N(1.0)); [add(gl, modal(.25, r.uniform(1900, 7600) * np.array([1, 1.62, 2.41]), [1, .5, .3], r.uniform(.02, .10)), t, r.uniform(.2, .8)) for t in r.exponential(.09, 34) if t < .75]; return finish(space(mix((norm(gl, 0), .75), (burst(r, .14, [(300, .06, -1), (1200, .05, 1), (3600, .035, 2), (9000, .02, 0)], .0001), .8), (clack(r, 830 * jit(r), .1, .0004, 190, 1, .3, .25, 4), .55), (sparks(r, .5, curve(.5, (0, 1200), (.12, 300), (.5, 10)), 2200, 9500), .35, .004), (air(r, .3, .05, 1500, 9000), .2, .003), dur=d), road(1.0, 27), .15, 150), 1.6, end=-46, fade=.2)

# ── Air ──────────────────────────────────────────────────────────────────────
@sfx('pit_amb_loop', 1, loop=True, q=5)
def _(r, i):
    """What a mine sounds like when you stop. Air, going along a road because somebody hung a door across another one; a drip that has made a bowl for itself; a working a long way off that comes
    through the salt and not through the air, so there is only the bottom of it; the roof, ticking; twice in half a minute a rope runs somewhere. The rest is the dark."""
    d = 32.0; n = N(d); H = decay_ir(4.2, [(90, 3.4, .9), (260, 3.8, 1), (800, 2.6, .7), (2400, 1.2, .3), (6500, .4, .08)], rng('pit air'), 2, .06, .09); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n))
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 45), fc), pan), t % d, a, True)
    for t0 in (0.0, 4.02, 8.1, 12.05, 16.2, 20.1, 24.3, 28.2): q = rng('drip', t0); f = 1250 * jit(q, .05); put(mix((np.sin(phase(f * (1 + .5 * np.exp(-T(.09) / .012)))) * dec(.09, .017, .001), 1), (modal(.25, [f * .62], [1], [.09], .3), .4, .012)), t0 + .4, .15, .62, 4200)
    for j, t0 in enumerate((2.2, 5.9, 9.7, 13.6, 18.4, 22.6, 27.0, 30.3)): q = rng('tock', j); put(mix((modal(.12, np.array([900, 1520, 2600]) * jit(q, .3), [1, .6, .3], [.022, .014, .008], .6), .7), (thump(.14, 190, 110, .008, .022), .7)), t0, .10 * q.uniform(.5, 1), q.uniform(-.9, .9), 2600)
    for t0, L in ((6.0, 7.5), (21.5, 8.5)): q = rng('far', t0); u = T(L) / L; e = np.sin(np.pi * u) ** .8; x = unit(lp(crunch(q, L, 420, 200, 1800, .6), 420)) * (.6 + .4 * np.sin(phase(np.full(N(L), 2.2)))) + unit(np.sin(phase(np.full(N(L), 37.0) * (1 + .01 * wander(L, 3, q)))) + .6 * np.sin(phase(np.full(N(L), 74.0)))) * .8; put(x * e, t0, .15, -.45, 230)
    for t0, p in ((11.0, .3), (25.8, -.5)): q = rng('timber', t0); put(creak(q, 1.7, 8, 15, 108 * jit(q, .1), 12, .3), t0, .11, p, 900)
    q = rng('fallfar'); put(mix((boulders(q, 1.4, 6, .9), 1), (rubble(q, 1.8, 22, 1.4), .3, .1)), 15.1, .12, .75, 260); b = b * .22 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .9; L = []
    for c in range(2): a = unit(lsvf(lnoise(d, band(35, 1300, -.9), r), 170 * 2 ** (.5 * wander(d, .25, r, True)), .7)) * (.8 + .2 * wander(d, .15, r, True)); w = unit(lsvf(lnoise(d, band(150, 2600, -.3), r), 390 * 2 ** (.18 * wander(d, .3, r, True)), 6, 'bp')) * (.4 + .6 * np.maximum(0, wander(d, .2, r, True))); L.append(a * .050 + w * .014 + b[c] * .55)
    return np.stack(L)

# ── Ground, and what bullets do to it ────────────────────────────────────────
@sfx('step_rocksalt', 6)
def _(r, i):
    """Dry, coarse, swept by nobody: a crunch with hard floor straight under it."""
    d = .34; e = curve(d, (0, 0), (.006, 1), (.045, .35), (.072, .25), (.095, .8), (.16, .2), (d, 0)); return finish(mix((chips(r, d, 22, .12), .62, .002), (chips(r, .22, 14, .10), .45, .085), (norm(crunch(r, d, 2600 * e, 1100, 7000, .6), 0), .62), (boot(r, (np.array([360, 690, 1180, 2050]) * jit(r, .07), np.array([1, .7, .5, .3]), np.array([.016, .013, .010, .007])), box_modes(r, 104, .04), .062, .0010, .22, .2), .62), (gear(r), .08, .02)), 1.4, end=-46)
@sfx('step_rubble', 6)
def _(r, i):
    """On a fall: nothing under the boot is where it was a moment ago."""
    d = .46; return finish(mix((rubble(r, d, 14, .22, 260, 1700), .9, .002), (rubble(r, .3, 8, .16, 300, 1500), .6, .10), (chips(r, d, 16, .3), .28, .01), (norm(crunch(r, d, curve(d, (0, 1500), (.1, 700), (.3, 150), (d, 5)), 600, 4800, .6), 0), .5), (thump(.22, 116 * jit(r), 54, .016, .040), .8), (thump(.18, 104, 56, .014, .032), .4, .11 * jit(r, .1)), (gear(r), .08, .02)), 1.45, end=-46, fade=.1)
@sfx('step_belt', 5)
def _(r, i):
    """Rubber on rubber over a hollow: a soft low drum, no edge at all."""
    return finish(mix((thump(.24, 132 * jit(r), 70, .015, .042, 1, 1.5, .003), 1), (thump(.2, 118 * jit(r), 66, .013, .034, 1, 1.5, .003), .5, .064 * jit(r, .12)), (norm(lp(bp(pink(.2, r), 260, 2600) * dec(.2, .024, .004), 2600), 0), .34), (clack(r, 440 * jit(r, .1), .05, .0016, 126, .9, .04, .14, 3), .22, .012), (scrape(r, .05, 700, 3600, None, 60), .08, .03), (gear(r), .08, .02)), 1.35, end=-46)
@sfx('imp_rocksalt', 6, q=3)
def _(r, i): d = .62; return finish(mix((burst(r, .15, [(260, .06, 0), (850, .042, 1), (2600, .030, 2), (7400, .019, 0)], .0001), 1), (thump(.13, 236, 104, .008, .021), .65), (chips(r, d, 26, .32), .50, .003), (norm(crunch(r, d, curve(d, (0, 4200), (.05, 1100), (.22, 140), (d, 8)), 1500, 8500, .5), 0), .42, .002), (modal(.14, np.array([2150, 3480]) * jit(r, .15), [1, .6], [.034, .02], .6), .16)), 1.65, end=-46, fade=.1)
@sfx('imp_rubble', 5, q=3)
def _(r, i): d = .7; return finish(mix((thump(.2, 186 * jit(r), 74, .012, .034), 1), (burst(r, .18, [(190, .10, 2), (560, .07, 2), (1700, .045, 0), (4800, .026, -4)], .0003), .8), (rubble(r, d, 18, .4, 320, 2200), .55, .004), (norm(crunch(r, d, curve(d, (0, 2600), (.06, 900), (.25, 120), (d, 8)), 700, 5200, .6), 0), .42, .003)), 1.6, end=-46, fade=.12)
@sfx('imp_belt', 5, q=3)
def _(r, i): return finish(mix((thump(.22, 210 * jit(r), 82, .011, .034, 1, 1.8), 1), (burst(r, .12, [(200, .06, 2), (620, .040, 1), (1900, .024, -2), (5200, .014, -7)], .0004), .85), (norm(np.sin(phase(150 * (1 + .5 * np.exp(-T(.22) / .03)))) * dec(.22, .045, .002), 0), .35), (scrape(r, .06, 800, 4200, None, 60), .14, .003)), 1.6, end=-46, fade=.08)

# ── Shotfirer: light, quick, and carrying ────────────────────────────────────
@sfx('shotfirer_step', 5, q=4)
def _(r, i):
    """Two quick feet and a satchel with a buckle on it."""
    p = (np.array([520, 960, 1700, 2900]) * jit(r, .08), np.array([1, .8, .55, .3]), np.array([.030, .022, .015, .009])); return finish(mix((foot(r, p, box_modes(r, 150, .045), .0009, .26, (210 * jit(r, .1), 470, 11), .06, .05), 1), (chips(r, .24, 9, .1), .35, .002), (norm(crunch(r, .2, curve(.2, (0, 1500), (.2, 20)), 1200, 6500), 0), .3), (clack(r, 1350 * jit(r, .1), .025, .0006, 300, .6, .06, .08, 3), .26, .045), (cloth(r, .15, 250, 1800), .16, .03)), 1.4, end=-46)
@sfx('shotfirer_charge', 2, q=3)
def _(r, i):
    """Eight tenths of a second against the prop: the strap round it, the buckle, two terminals, and the thing is armed."""
    d = 1.05; b = lambda f, L=.05: sat(np.sin(phase(np.full(N(L), f))) * curve(L, (0, 0), (.003, 1), (L - .006, 1), (L, 0)), 1.6); return finish(space(mix((clack(r, 690 * jit(r), .08, .0008, 160, 1.3, .12, .25, 3), .8), (scrape(r, .22, 600, 3600, None, 38), .34, .05), (norm(np.concatenate([clack(r, 2300 * jit(r, .06), .012, .0002, 420, .5, .15, .04, 2) for _ in range(7)]), 0), .36, .30), (clack(r, 940 * jit(r), .09, .0005, 190, 1.2, .25, .25, 4), .9, .60), (b(1318.5), .32, .72), (b(1760), .36, .80)), road(.7, 30), .13, 120), 1.4, end=-46, fade=.15)
@sfx('shotfirer_beep', 2, q=4)
def _(r, i):
    """Armed: one pip of whatever is counting. Whoever has planted it plays one after the other, and in the end twice as fast."""
    d = .11; f = 1318.5 * (1, 1.003)[i]; x = np.sin(phase(np.full(N(d), f))) * curve(d, (0, 0), (.002, 1), (.052, .9), (.062, 0), (d, 0)) + .4 * np.sin(phase(np.full(N(d), 2 * f))) * dec(d, .018, .001); return finish(space(mix((x, 1), (relaybox(r, 2400), .25)), road(.4, 31), .12, 300), 1.6, end=-46, fade=.05)
@sfx('shotfirer_throw', 3, q=4)
def _(r, i): d = .75; fz = norm(hp(white(.65, r), 2200) * curve(.65, (0, .2), (.08, 1), (.65, 0)) * (.6 + .4 * np.abs(wander(.65, 60, r))), 0); return finish(space(mix((servo(r, .24, 220, 980, 9, .1, .4), .3), (whoosh(r, .38, 220, 1500, .35, 1, 1.6), .9, .05), (clack(r, 1700 * jit(r), .04, .0004, 300, .7, .2, .12, 3), .5, .02), (fz, .30, .08), dur=d), road(.6, 32), .10, 120), 1.4, end=-46, fade=.15)
@sfx('stick_burst', 4, q=3)
def _(r, i):
    """A stick of it: short, flat and hard, with a road round it to be hard in."""
    x = boom(r, .9, (168 * jit(r), 48, .024, .10, 1.15), [(58, .5, 1), (150, .4, 2), (400, .28, 2), (1100, .18, 1), (3000, .11, 0), (8200, .06, -4)], .0055, 3.0); return record(space(mix((x, 1), (chips(r, .9, 26, .6), .17, .05), (rubble(r, 1.0, 18, .7), .24, .06)), road(1.5, 33 + i % 2), .30, 50), (-2, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .003, .09), 1.7, -48, .3, 30)
@sfx('shotfirer_die', 3, q=3)
def _(r, i): return finish(space(mix((collapse(r, 1.1, 8, (520, 3800), (.03, .2), (150, 60)), 1), (powerdown(r, .6, 520 * jit(r, .08), 80, .15), .35), (sparks(r, .6, curve(.6, (0, 800), (.12, 160), (.6, 10)), 2300, 9500), .26), (chips(r, .8, 14, .5), .18, .16), (clack(r, 1200, .05, .0006, 260, .8, .1, .14, 3), .3, .42)), road(1.1, 35), .16, 80), 1.6, end=-46, fade=.3)

# ── Hewer: low, tracked, and on its way through ──────────────────────────────
@sfx('hewer_tracks_loop', 1, loop=True, q=4)
def _(r, i):
    """Cast plates laid down on salt and picked up again, nine a second, and a motor that was built to push."""
    d = 4.0; n = N(d); tr = np.zeros(n)
    for k, t in enumerate(every(d, 1 / 9, r, .06)): add(tr, mix((iron(r, (182, 204, 171)[k % 3] * jit(r, .03), .12, .22, .0011), .6), (thump(.16, 112, 58, .012, .032), .8), (chips(r, .16, 5, .08), .5), (clack(r, 760 * jit(r, .08), .04, .0006, 170, .9, .1, .1, 3), .35)), t, (1, .6, .75)[k % 3], True)
    sq = np.zeros(n); [add(sq, creak(r, .4, 70, 110, 520 * jit(r, .05), 8, .07), t, .8, True) for t in (.7, 2.6)]; return lsat(unit(tr) * .28 + unit(whine(r, d, 58, .01, 2.5, ((1, 1), (2, .9), (3, .6), (4, .4), (9, .22)))) * .15, 2.0) + unit(crunch(r, d, 1000, 700, 5500, .5)) * .07 + unit(sq) * .05 + unit(lnoise(d, band(40, 260, -.5), r)) * .10
@sfx('hewer_head_loop', 1, loop=True, q=4)
def _(r, i):
    """The head turning in air: thirty picks going past, a gearbox behind them that is used to more."""
    d = 3.0; n = N(d); pk = np.abs(np.sin(ptone(np.full(n, 11.0)))) ** 3; g = whine(r, d, 92, .008, 2, ((1, 1), (2, .7), (3, .6), (5, .4), (8, .3), (13, .15))); return lsat(unit(g) * .24 + unit(lsvf(lnoise(d, band(200, 3500, -.3), r), 700 + 900 * pk, 1.2, 'bp')) * .20 * (.4 + .6 * pk), 2.0) + unit(sparks(r, d, 24, 1600, 5200, True)) * .03 + unit(lnoise(d, band(50, 300, -.5), r)) * .10
@sfx('hewer_cut_loop', 1, loop=True, q=4)
def _(r, i):
    """And in salt."""
    d = 3.0; n = N(d); m = .35 + .65 * np.abs(np.sin(ptone(np.full(n, 11.0)))) ** 1.2; hit = np.zeros(n); [add(hit, mix((thump(.14, 164, 80, .01, .028), 1), (clack(r, 880 * jit(r, .15), .03, .0005, 200, 1, .2, .08, 3), .5)), t, r.uniform(.5, 1), True) for t in every(d, 1 / 22, r, .2)]
    return lsat(unit(crunch(r, d, 4200, 500, 7000, .6) * m) * .26 + unit(hit) * .24 + unit(whine(r, d, 71, .02, 5, ((1, 1), (2, .9), (3, .8), (5, .5), (8, .4)))) * .20, 2.6) + unit(lnoise(d, band(900, 6000, -.2), r) * m) * .08
@sfx('hewer_fire', 4, q=3)
def _(r, i):
    """It stops the head in a wall of salt and lets the wall leave: six chips the size of a fist and the rest as grapeshot."""
    d = 1.0; return finish(space(mix((punch(boom(r, .7, (172 * jit(r), 52, .022, .07, 1.1), [(70, .3, 0), (190, .25, 2), (520, .18, 2), (1500, .12, 2), (4300, .08, 0), (9000, .045, -3)], .005), (-3, 0, 0, -1, -2, -3, -4, -8, -16), .08, 4.5), 1), (norm(crunch(r, .5, curve(.5, (0, 5200), (.08, 2400), (.5, 40)), 900, 8000, .6), 0), .5), (chips(r, .8, 30, .45), .4, .01), (whoosh(r, .4, 300, 3000, .12, 1, 1.4), .4, .005), (powerdown(r, .5, 260, 90, .2), .22, .01), dur=d), road(1.1, 37), .18, 60), 1.6, end=-46, fade=.25)
@sfx('hewer_swing', 3, q=3)
def _(r, i): d = 1.1; return finish(space(mix((servo(r, .5, 90, 330, 13, .15, .3), .35), (whoosh(r, .55, 90, 1100, .5, 1, 1.6), .95), (norm(ring(bp(white(.55, r), 90, 2400) * np.sin(np.pi * T(.55) / .55) ** 1.5 * np.abs(np.sin(phase(np.full(N(.55), 23.0)))), bar(142, r, .12, 1200, ratios=DISC[:7])), 0), .45), (blow(r, .6, bar(156 * jit(r), r, .3, 1400, ratios=DISC), HUGE, (106, 40, .022, .07), ((0, .0009, 1),), .5, 4.5), .85, .30), (chips(r, .6, 18, .35), .25, .31), dur=d), road(1.0, 39), .15, 55), 1.5, end=-46, fade=.25)
@sfx('hewer_lamp_break', 2, q=3)
def _(r, i):
    """The floodlight. A bang, a sheet of glass, and a transformer with nothing left to do."""
    d = 1.7; gl = np.zeros(N(1.3)); [add(gl, modal(.35, r.uniform(1500, 6800) * np.array([1, 1.62, 2.41]), [1, .5, .3], r.uniform(.03, .15)), t, r.uniform(.2, .9)) for t in r.exponential(.13, 48) if t < .95]; h = 100 * 2 ** (-1.4 * T(.9) / .9); return finish(space(mix((punch(boom(r, .4, (230, 88, .012, .035, .9), [(180, .14, 0), (600, .10, 1), (2000, .07, 2), (6500, .04, 0)], .003), STEEL, .06, 4), .9), (norm(gl, 0), .55, .004), (sparks(r, 1.0, curve(1.0, (0, 1600), (.15, 500), (1.0, 10)), 2000, 9500), .35, .003), (norm(sat(np.sin(phase(h)) + .6 * np.sin(phase(h * 3)), 2.5) * curve(.9, (0, 1), (.9, 0)), 0), .28, .02), (clatter(r, .9, 5, (900, 3600), (.03, .15)), .2, .15), dur=d), road(1.2, 41), .17, 110), 1.6, end=-46, fade=.3)
@sfx('hewer_die', 2, q=3)
def _(r, i):
    """The head bites the floor, the tracks run on without it, and the boom comes down."""
    d = 3.4; x = punch(boom(r, 1.2, (124 * jit(r), 38, .04, .14, 1), [(56, .5, 1), (150, .45, 2), (420, .33, 1), (1250, .22, 1), (3800, .12, -1)], .008), BANG, .12, 4.5); tr = np.zeros(N(1.4)); t, g = 0, .07
    while t < 1.25: add(tr, clack(r, 640 * jit(r, .12), .05, .0008, 150, 1.2, .1, .14, 3), t, 1 - .6 * t); t += g; g *= 1.13
    return finish(space(mix((x, 1), (norm(crunch(r, .9, curve(.9, (0, 4200), (.5, 1600), (.9, 20)), 500, 5500, .6), 0), .5, .02), (powerdown(r, 1.6, 132 * jit(r), 24, .5, 3.2), .5, .04), (norm(tr, 0), .4, .10), (collapse(r, 1.9, 12, (200, 2500), (.06, .5), (92, 32), HUGE), 1.05, .95), (rubble(r, 1.4, 30, 1.0), .24, 1.0), (creak(r, .9, 50, 12, 128, 12, .26), .28, 1.75), dur=d), room_(2.2, 43), .18, 42), 1.5, end=-48, fade=.5)

# ── The bell ─────────────────────────────────────────────────────────────────
@sfx('pit_bell', 3, q=2)
def _(r, i):
    """One stroke. Everything the pit was ever told, it was told with this."""
    return finish(space(shaftbell(r, 1, 6.0), room_(2.4, 45), .10, 160), 1.35, end=-50, fade=1.0)
@sfx('bell_wire', 1, q=3)
def _(r, i):
    """The other end of it: a wooden handle, three hundred metres of galvanised wire over forty staples, a crank at the top that has not turned for an hour."""
    d = 1.7; w = np.zeros(N(1.2)); [add(w, norm(ring(hitpulse(N(.25), 0, .0004), bar(r.uniform(900, 1500) * .97 ** k, r, .08, 3500, ratios=np.arange(1, 7) * 1.)), 0), .05 + .055 * k * 1.02 ** k, 1.0 * .94 ** k) for k in range(15)]; z = norm(sum(np.sin(phase(np.full(N(1.2), 146.8 * k) * (1 + .06 * np.exp(-T(1.2) / .05)))) * a * np.exp(-T(1.2) * (2.5 + k)) for k, a in ((1, 1), (2, .8), (3, .7), (4, .5), (6, .3))), 0)
    return finish(space(mix((clack(r, 520, .1, .0012, 150, 1.4, .1, .3, 3), .9), (creak(r, .35, 60, 24, 420, 8, .07), .4, .01), (z, .42, .04), (w, .85), (clack(r, 880, .08, .0006, 210, 1, .15, .2, 3), .35, .42), dur=d), road(1.1, 46), .15, 110), 1.5, end=-46, fade=.4)
