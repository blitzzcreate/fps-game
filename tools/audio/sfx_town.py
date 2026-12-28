"""Basin Nine: a company town at eleven in the morning with everybody indoors. Plaster, timber, salt and steam; the only thing that moves is the ropeway.
The trains were steel under wind and the yard was gravel under a sky; here every sound has two walls twelve metres apart to come back from."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes, cloth, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_char import sizzle, bubbles, glug, whoomp, roar, pops
from sfx_yard import RAIL, plank, splinter, chainrun, pebbles, relaybox, railring
from voicing import STEEL, HUGE, BANG

G5, D5 = 783.99, 587.33  # the chime of every announcement since car five; the whole chapter hangs on these two notes

@lru_cache(None)
def lane(dur=1.6, seed=0, w=12.0, ch=1, basin=0.35):
    """Between two rows of plastered houses: a flutter from wall to wall that loses its treble at each touch, then the rest of the town, late and dark."""
    r = rng('lane', seed); L = []; t0 = w / 343
    for k in range(1, 12):
        t = t0 * k * r.uniform(0.97, 1.03)
        if t < dur - 0.03: L.append((t, 0.55 * 0.74 ** k, 5600 * 0.84 ** k, 0.8 if k % 2 else -0.8))
    e = taps(dur, L); d = decay_ir(dur, [(90, dur * .7, .5), (260, dur * .9, .9), (800, dur * .75, .9), (2400, dur * .45, .5), (6500, dur * .2, .2)], r, 2, 0.03, 0.05); d = fit(d, e.shape[-1]); d *= basin / np.abs(d).max(); x = e + d; return x if ch == 2 else x.mean(0)
def rubble(r, dur, n, span, lo=350, hi=2200):
    """Lumps of plaster and salt block: dull, short, no ring at all."""
    x = np.zeros(N(dur))
    for t in np.sort(r.beta(1.0, 2.0, n) * span): f = lo * (hi / lo) ** r.random(); add(x, modal(0.06, f * np.array([1, 1.83, 2.9]), [1, .4, .2], [.018, .009, .005], .6) * r.choice([-1, 1]) + bp(white(0.06, r), 500, 5000) * dec(0.06, .004) * .5, min(t, dur - 0.07), r.lognormal(-.9, .6))
    return norm(x, 0)
def pour(r, dur, env, lo=700, hi=9000):
    """Dry salt running: millions of grains, so mostly noise, with a ragged edge that keeps it from being steam."""
    x = unit(bp(white(dur, r), lo, hi)) * (0.75 + .25 * wander(dur, 30, r)) * .6 + unit(crunch(r, dur, 5200, lo, hi, .4)) * .6; return norm(x * env, 0)
def iron(r, f=230, t=0.9, dur=1.4, w=0.0009): return norm(ring(hitpulse(N(dur), 0, w), join(bar(f * jit(r), r, t, 1500, ratios=DISC), plate(1.7, 1.0, 0.006, r, t * .8, 700, .95, 6000, 60, keep=110) + (.7,))), 0)
def creak(r, dur, a, b, f=310, n=9, t=0.12):
    """A dry pivot under load: catch and release, rate going from a to b a second."""
    m = (f * np.cumprod(np.concatenate([[1], r.uniform(1.2, 1.5, n - 1)])), np.linspace(1, .25, n), t * np.linspace(1, .4, n)); return groan(r, dur, np.linspace(a, b, N(dur)), m, np.sin(np.pi * T(dur) / dur) ** .7, .4)[:N(dur)]
def lathe(r, dur, f, v=1.0):
    """Wet steam through a gap: hiss with a throat."""
    return unit(hp(white(dur, r), 1400)) * .6 * v + unit(svf(pink(dur, r), f, 1.2, 'bp')) * .7

# ── The ropeway ──────────────────────────────────────────────────────────────
@sfx('ropeway_loop', 1, loop=True, q=4)
def _(r, i):
    """An endless cable at walking pace over a pair of grooved wheels. Strands tick past the rim, one wheel has a dry bearing, the pylon takes it all and hums."""
    d = 6.0; n = N(d); strand = lsat(unit(lnoise(d, band(500, 3800), r) * (0.5 + 0.5 * np.sin(ptone(np.full(n, 41.0)))) ** 5), 1.2); hum = sum(np.sin(ptone(np.full(n, f) * (1 + .004 * wander(d, 1.5, r, True)))) * a for f, a in ((82, .8), (123.3, 1), (164.6, .6), (246, .5), (371, .25))) * (.8 + .2 * wander(d, .8, r, True)); whl = np.zeros(n); sq = np.zeros(n)
    for k, t in enumerate(every(d, .5, r, .02)): add(whl, clack(r, 520 * jit(r, .05), .07, .0011, 128, 1.2, .08, .22, 3), t, .55 + .45 * (k % 2), True); add(whl, clack(r, 690 * jit(r, .05), .05, .0009, 150, 1, .08, .2, 3), t + .23, .35, True)
    for k, t in enumerate(every(d, 1.5, r, .03)): L = r.uniform(.42, .60); add(sq, creak(r, L, 58, 96, 640 * jit(r, .04), 8, .10), t + .2, r.uniform(.6, 1), True); add(sq, creak(r, .28, 90, 60, 760 * jit(r, .04), 7, .08), t + .95, r.uniform(.25, .5), True)
    return lsat(unit(hum) * .20 + unit(strand) * .11 + unit(whl) * .20 + unit(sq) * .17 + unit(lnoise(d, band(60, 420, -.5), r)) * .10, 2.6)
@sfx('bucket_pass', 3, q=4)
def _(r, i):
    """The grip of a hanger climbing over the wheel, the weight dropping off the far side of it, and two tonnes swinging after."""
    d = 1.8; return finish(space(mix((clack(r, 460 * jit(r), .16, .001, 112, 1.3, .1, .4, 4), .8), (iron(r, 196, .7, 1.2, .0016), .35, .01), (clack(r, 390 * jit(r), .18, .0012, 98, 1.4, .1, .4, 4), 1, .21 * jit(r, .1)), (iron(r, 178, .8, 1.3, .002), .45, .22), (creak(r, .8, 34, 62, 330), .40, .34), (norm(chainrun(r, .8, 6), 0), .10, .3), (pour(r, .7, curve(.7, (0, 0), (.1, 1), (.7, 0)), 1800, 8000), .06, .3)), lane(1.2, 1), .12, 80), 1.5, end=-46, fade=.3)
@sfx('bucket_creak_loop', 1, loop=True, q=4)
def _(r, i):
    """Standing on one. It sways once in three seconds and says so at both ends; the cable runs in the grip overhead; a little salt goes over the side."""
    d = 6.0; n = N(d); cr = np.zeros(n)
    for k, t in enumerate((.35, 1.85, 3.32, 4.88)): L = r.uniform(.7, 1.0); add(cr, creak(r, L, 24 + 8 * (k % 2), 50 - 10 * (k % 2), (270, 318)[k % 2] * jit(r, .03), 10, .16), t, r.uniform(.7, 1), True); add(cr, clack(r, 560 * jit(r), .05, .0009, 140, 1.1, .08, .2, 3), t + L * .85, .30, True)
    sway = .5 + .5 * np.sin(ptone(np.full(n, 1 / 3))); cable = unit(lring(lnoise(d, band(120, 1600, -.4), r), bar(147, r, .3, 1500, ratios=np.arange(1, 9) * 1.)))
    gr = unit(crunch(r, d, 90 + 500 * sway ** 4, 1800, 8500)); return lsat(unit(cr) * .27 + cable * .13 + gr * .05 + unit(lsvf(lnoise(d, band(120, 3000, -.6), r), 420 * 2 ** (.5 * wander(d, .7, r, True)), .8)) * (.7 + .3 * sway) * .13 + unit(chainrun(r, d, 14, (700, 1700), .05, True)) * .05, 2.2)
@sfx('plate_ping', 4, q=3)
def _(r, i):
    """The amber plate, struck: the one clean note in town, a G because the chime is one, and under it the catch it was holding."""
    f = G5 * (1, 1.006, .994, 1.012)[i]; m = (f * np.array([1, 1.003, 1.5, 2.74, 2.76, 5.1, 7.9]), np.array([1, .8, .3, .75, .6, .4, .2]), np.array([1.1, 1.0, .5, .55, .5, .22, .1])); return finish(space(mix((norm(ring(hitpulse(N(1.2), 0, .00012), m), 0), .9), (norm(hp(white(.008, r), 3500) * dec(.008, .0012, .00005), 0), .5), (thump(.12, 320, 150, .006, .018), .45), (clack(r, 620 * jit(r), .09, .0005, 150, 1.2, .3, .3, 4), .55, .055)), lane(1.2, 2), .16, 250), 1.6, end=-46, fade=.3)
@sfx('bucket_tip', 3, q=3)
def _(r, i):
    """Catch, trunnions, and the tub hitting its stop upside down half a second later. Empty from there on, and ringing."""
    d = 2.0; hit = blow(r, 1.3, join(plate(1.7, 1.0, .006, r, .9, 700, .95, 6000, 50, keep=150), bar(214 * jit(r), r, .9, 1500, ratios=DISC) + (.8,)), STEEL, (118, 48, .02, .06), ((0, .0007, 1), (.09, .0008, .4), (.17, .0009, .2)), .35, 4); return finish(space(mix((clack(r, 700 * jit(r), .1, .0005, 140, 1.3, .3, .35, 4), .85), (creak(r, .46, 40, 150, 260, 10, .14), .55, .03), (whoosh(r, .55, 120, 620, .8, 1, 1.6), .35, .02), (hit, 1, .49), (creak(r, .7, 60, 26, 300), .22, .75)), lane(1.4, 3), .15, 70), 1.5, end=-46, fade=.3)
@sfx('salt_fall', 3, q=4)
def _(r, i):
    """In the air: a sheet of grains tearing, coming at you, so it gets lower and wider all the way down. Whoever plays it cuts it when it lands."""
    d = 1.5; e = curve(d, (0, 0), (.12, .35), (.8, 1), (1.15, .9), (d, 0)); return finish(mix((pour(r, d, e, 600, 9500), .8), (norm(svf(brown(d, r) + .6 * pink(d, r), 1700 * 2 ** (-1.9 * T(d) / d), .9) * e ** 1.3, 0), .8), (norm(crunch(r, d, 900 * e, 350, 2600), 0), .3)), 1.4, end=-44, fade=.2)
@sfx('salt_land', 4, q=3)
def _(r, i):
    """Two tonnes from the height of a roof. Not a bang: a deep, short, dead weight with every grain arriving inside a tenth of a second, then it runs out."""
    d = 3.0; e = curve(d, (0, 0), (.006, 1), (.09, .85), (.24, .30), (.7, .10), (d, 0)); w = burst(r, 1.0, [(42, .55, 5), (95, .42, 5), (230, .30, 3), (600, .22, 2), (1700, .16, 1), (5000, .11, -1)], .004); return record(space(mix((w, 1), (thump(1.0, 92 * jit(r), 30, .05, .17, 1, 2, .003), 1.1), (pour(r, d, e, 400, 8500), .75), (norm(crunch(r, d, curve(d, (0, 5200), (.15, 2600), (.5, 700), (1.6, 160), (d, 10)), 900, 7500), 0), .35, .02), (rubble(r, 1.2, 40, .7), .28, .03), (thump(.5, 70, 34, .05, .12), .5, .11)), lane(1.6, 4 + i), .20, 45), (-1, 0, 0, -2, -4, -5, -7, -11, -18), (-20, 4, .004, .14), 1.7, -48, .7, 28, .15)
@sfx('cable_snap', 2, q=3)
def _(r, i):
    """Seven strands and then none. The end goes past like something alive and the rest of the line sings down as it slackens."""
    d = 3.4; t = T(d); crk = punch(boom(r, .6, (260, 70, .012, .04, 1), [(120, .3, 0), (350, .22, 1), (1100, .15, 2), (3400, .1, 2), (9000, .06, 0)], .003), STEEL, .06, 5); s = sum(np.sin(phase(196 * k * 2 ** (-1.5 * np.minimum(t / 1.8, 1) ** .7) * (1 + .006 * np.sin(phase(np.full(N(d), 7.0)))))) * a * np.exp(-t * (.8 + .3 * k)) for k, a in ((1, 1), (2, .9), (3, .7), (4.02, .6), (6.05, .4), (8.1, .3))); lash = np.zeros(N(1.4)); [add(lash, whoosh(r, L, 500, f, .55, 1.6, 2.4), a, g) for a, L, f, g in ((.03, .28, 4200, 1), (.27, .34, 3300, .8), (.56, .42, 2300, .6))]; run = np.zeros(N(1.8)); tt, g = 0.0, .030
    while tt < 1.6: add(run, clack(r, 640 * jit(r, .08), .06, .0006, 140, 1.1, .15, .18, 3), tt, .9 - .4 * tt); tt += g; g *= 1.055
    st = np.zeros(N(.12)); [add(st, clack(r, 2400 * jit(r, .2), .03, .0002, 320, .5, .4, .08), t_, .5 + .1 * k) for k, t_ in enumerate((0, .018, .031, .04))]; return finish(space(mix((st, .5), (crk, 1, .045), (norm(s, 0), .45, .05), (lash, .75, .05), (run, .35, .12), (sparks(r, .5, curve(.5, (0, 700), (.5, 10)), 2200, 9000), .2, .045), (clatter(r, 1.2, 6, (400, 2400), (.05, .4)), .16, .9), dur=d), lane(2.2, 9), .18, 60), 1.6, end=-48, fade=.6)
@sfx('bucket_crash', 3, q=3)
def _(r, i):
    """The tub itself, with its hanger on and its load in."""
    d = 2.8; h = blow(r, 2.0, join(plate(1.7, 1.0, .008, r, 1.1, 560, .95, 5500, 40, keep=180, tilt=.15), bar(146 * jit(r), r, 1.0, 1300, ratios=DISC) + (.8,)), HUGE, (100, 34, .04, .15), ((0, .0007, 1), (.10, .0009, .6), (.29, .001, .35)), .7, 5.5); return finish(space(mix((h, 1), (pour(r, 1.6, curve(1.6, (0, 0), (.01, 1), (.25, .35), (1.6, 0)), 500, 8000), .38), (crumple(r, .3, 22, .16, 350, 3500), .3, .005), (norm(chainrun(r, 1.0, 12), 0), .14, .1), (rubble(r, 1.2, 30, .8), .22, .03), (iron(r, 208, .8, 1.2, .001), .2, .52)), lane(1.8, 11 + i), .18, 40), 1.6, end=-48, fade=.5)
@sfx('ropeway_hold', 2, q=4)
def _(r, i):
    """The band brake: a lever, a long tightening rub, and all the buckets on the line swinging forward together."""
    d = 2.4; u = T(1.0); rub = norm(bowed(.7 * (1 - u) + .05, 260 * curve(1.0, (0, 0), (.08, 1), (.85, 1.1), (1.0, 0)), (np.array([233, 392, 611, 1010, 1630.]) * jit(r), np.array([1, .8, .55, .3, .15]), np.array([.3, .25, .2, .14, .1])), r, 3, .4), 0); sw = np.zeros(N(1.3)); [add(sw, iron(r, 180 + 24 * k, .4, .8, .002), .09 * k + r.uniform(0, .03), .8 ** k) for k in range(5)]; return finish(space(mix((clack(r, 480 * jit(r), .14, .0008, 115, 1.4, .2, .4, 4), .9), (rub, .30, .06), (scrape(r, .95, 300, 2600, curve(.95, (0, 0), (.1, 1), (.95, .1)), 40), .30, .06), (clack(r, 360, .18, .0012, 92, 1.4, .1, .4, 4), .9, .98), (sw, .28, 1.02), (relaybox(r, 1400), .3, 1.12)), lane(1.6, 14), .16, 70), 1.5, end=-46, fade=.5)

# ── Doors, shutters and what comes through them ──────────────────────────────
@sfx('panel_thud', 4, q=4)
def _(r, i):
    """A shoulder against the other side of a door: the boards, the frame, whatever stands on the shelf beside it."""
    d = .9; m = (np.array([64, 97, 142, 210, 305, 460.]) * jit(r, .06), np.array([1, .9, .7, .5, .35, .2]), np.array([.16, .14, .11, .08, .06, .04])); return finish(space(mix((norm(ring(hitpulse(N(.6), 0, .004), m), 0), 1), (thump(.4, 105, 46, .02, .07), .8), (plank(r, .3, 210, .06), .45, .002), (rubble(r, .6, 12, .4, 700, 3200), .20, .03), (clack(r, 1500 * jit(r), .04, .0004, 300, .6, .2, .14), .18, .012), (clack(r, 1650 * jit(r), .04, .0004, 300, .6, .2, .14), .10, .07)), lane(.9, 15), .10, 80), 1.7, end=-46, fade=.15)
@sfx('panel_breach', 4, q=3)
def _(r, i):
    """In one go: lock, boards, half the frame and the plaster it was set in. The door itself lands flat some way into the room."""
    d = 2.6; b = blow(r, 1.4, (np.array([58, 92, 139, 205, 300, 433, 640.]) * jit(r, .06), np.array([1, 1, .8, .6, .5, .35, .2]), np.array([.3, .26, .2, .15, .1, .08, .05])), (-1, 0, -1, -2, -4, -6, -8, -12, -20), (112, 38, .03, .12), ((0, .0009, 1), (.045, .001, .6)), .9, 5.5); return finish(space(mix((b, 1), (splinter(r, 1.0, 26, .42), .85, .004), (clack(r, 880 * jit(r), .10, .0004, 190, .9, .4, .25, 4), .35), (rubble(r, 1.8, 80, 1.2), .42, .02), (pour(r, 1.2, curve(1.2, (0, 1), (.2, .4), (1.2, 0)), 900, 6500), .16, .01), (plank(r, .4, 118, .10, .003), .75, .40 + r.uniform(0, .06)), (norm(ring(hitpulse(N(.4), 0, .003), box_modes(r, 84, .12)), 0), .5, .41), (clatter(r, 1.0, 4, (900, 3800), (.02, .10)), .12, .2), dur=d), lane(1.6, 17 + i), .17, 45), 1.6, end=-48, fade=.4)
@sfx('shutter_rattle', 3, q=4)
def _(r, i):
    """Slats let down in a hurry by somebody who was watching, and the bolt."""
    d = 1.7; x = np.zeros(N(d)); t, g = .02, .075
    while t < .78 + .1 * i: add(x, plank(r, .16, r.uniform(420, 640), .035, .0005), t, .4 + .5 * t); add(x, clack(r, 1300 * jit(r, .1), .03, .0004, 260, .7, .2, .1), t + .008, .25); t += g; g = max(.030, g * .93)
    return finish(space(mix((x, .8), (plank(r, .3, 170, .08, .002), .9, t), (thump(.2, 130, 70, .015, .035), .5, t), (clack(r, 1050 * jit(r), .06, .0005, 210, 1, .2, .2, 3), .45, t + .22)), lane(1.4, 21), .20, 120), 1.4, end=-46, fade=.25)
@sfx('curfew_chime', 1, q=4)
def _(r, i):
    """The announcement chime, but from every horn in Basin Nine: G, D, and each pole a little later than the one before it, until the last is the far side of the town."""
    d = 7.5; one = np.zeros(N(3.2)); [add(one, modal(2.4, np.array([1, 1.002, 3.98, 9.6]) * f, [.6, .4, .22, .06], [2.6, 2.4, .7, .15]), t) for f, t in ((G5, 0.0), (D5, .625))]; h = lp(hp(sat(norm(one, 0) * 1.1, 1.5, .15), 330, 3), 5000, 4); h = peak(peak(peak(h, 880, 4, 2.2), 1750, 3, 1.6), 2900, 6, 1.2); h = norm(h + ring(h, bar(612, r, .12, 2500, ratios=DISC[:6])) * .03, 0); b = np.zeros((2, N(d)))
    for t, g, pan, fc in ((0, 1, 0, 8000), (.083, .50, -.7, 3800), (.171, .42, .8, 3000), (.302, .32, -.9, 2400), (.47, .26, .5, 1900), (.72, .19, -.4, 1500), (1.06, .13, .9, 1200), (1.52, .08, -.8, 900)): add(b, stereo(lp(h, fc), pan), t, g)
    return finish(space(b, flats(4.5, 301, 1.2, 4.2, 1.1), .28, 200), 1.15, end=-52, fade=1.5)

# ── Brine and steam ──────────────────────────────────────────────────────────
@sfx('brine_bubble_loop', 1, loop=True, q=4)
def _(r, i):
    """A pan just off the boil: thin, quick bubbles, far smaller than slag, a simmer of steam, a crust knocking against the side."""
    d = 5.0; return unit(bubbles(r, d, 120, 260, 900)) * .22 + unit(bubbles(r, d, 34, 110, 260)) * .20 + unit(lnoise(d, band(900, 7000, -.4), r) * (.7 + .3 * wander(d, 5, r, True))) * .10 + unit(crunch(r, d, 60, 900, 4500)) * .03 + unit(lnoise(d, band(90, 500, -.6), r)) * .08
@sfx('scald_hurt', 4)
def _(r, i):
    """Wet heat: a slap, a hiss that is mostly you, and breath sucked in through the teeth."""
    d = .8; e = curve(d, (0, 0), (.005, 1), (.10, .7), (.42, .18), (d, 0)); br = norm(svf(white(.34, r), 1500 + 1700 * T(.34) / .34, 1.6, 'bp') * np.sin(np.pi * np.minimum(T(.34) / .34 * 1.1, 1)) ** 1.2, 0); return finish(mix((burst(r, .2, [(240, .10, 1), (800, .08, 2), (2400, .06, 2), (7000, .04, 0)], .0006), .85), (thump(.26, 185, 60, .014, .05), .9), (norm(sizzle(r, d, e), 0), .55), (np.concatenate([np.zeros(N(.02)), glug(r, 240, .16)]), .35), (br, .14, .15), (cloth(r, .3, 250, 2200), .2, .03)), 1.9, end=-46)
@sfx('steam_column', 3, q=3)
def _(r, i):
    """A grate lets go under the square: the slug of water first, then 1.6 seconds of boiler pressure standing straight up."""
    d = 2.9; e = curve(d, (0, 0), (.03, 1), (.25, .85), (1.55, .75), (1.9, .25), (d, 0)); w = 1 + .1 * wander(d, 8, r); x = norm(unit(svf(brown(d, r) + .7 * pink(d, r), 380 + 900 * e * w, .8)) * e, 0); h = norm(unit(svf(hp(white(d, r), 700), 2600 + 7500 * e, .6)) * e * (.85 + .15 * wander(d, 22, r)), 0); p = norm(sum(unit(svf(white(d, r), f * (.93 + .07 * e), 14, 'bp')) * g for f, g in ((196, 1), (311, .6), (590, .35))) * e, 0); return finish(space(mix((blow(r, .9, plate(1.6, 1.2, .012, r, .4, 700, .95, 5000, 50, keep=90), STEEL, (105, 38, .03, .10), ((0, .0008, 1), (.06, .001, .5)), .4, 4), .75), (x, .9), (h, .55), (p, .28), (np.concatenate([np.zeros(N(.01)), glug(r, 120, .3)]), .35), (thump(.9, 64, 36, .1, .3, 1, 1.5, .01), .6), dur=d), lane(1.6, 23 + i), .14, 60), 1.6, end=-46, fade=.6)
@sfx('boiler_loop', 1, loop=True, q=4)
def _(r, i):
    """Three boilers in a brick house doing what they were built for: a fire behind doors, water turning over, a feed pump taking its time."""
    d = 8.0; n = N(d); pump = np.zeros(n)
    for k, t in enumerate(every(d, 1.0, r, .008)): add(pump, burst(r, .4, [(70, .24, 3), (200, .16, 2), (700, .10, -3), (2400, .06, -10)], .02), t, 1 if k % 2 == 0 else .7, True); add(pump, clack(r, 380 * jit(r), .08, .0014, 108, 1.4, .05, .25, 3), t + .46, .35, True)
    return roar(r, d, 34, 620, -.6, .35, (2, 9)) * .34 + unit(bubbles(r, d, 60, 48, 130)) * .16 + unit(pump) * .16 + unit(sum(np.sin(ptone(np.full(n, f))) * a for f, a in ((49, 1), (73.4, .6), (98, .7), (147, .3))) * (.85 + .15 * wander(d, .7, r, True))) * .14 + unit(lnoise(d, band(1500, 6500), r)) * .025
@sfx('boiler_strain_loop', 1, loop=True, q=4)
def _(r, i):
    """Past the line. The plates creep, rivets talk one at a time, every seam has found a note, and the whole house shakes five times a second."""
    d = 8.0; n = N(d); gr = np.zeros(n); riv = np.zeros(n); sh = .72 + .28 * np.sin(ptone(np.full(n, 5.0) * (1 + .05 * wander(d, 1, r, True))))
    for t, L, a in ((.2, 2.2, 1), (2.7, 1.6, .7), (4.6, 2.4, .9), (6.8, 1.4, .6)): add(gr, groan(r, L, 16 + 34 * np.sin(np.pi * T(L) / L), lattice(r, 44 * jit(r, .1), 20, 1.8)), t, a, True)
    for t in np.sort(r.uniform(0, d, 13)): f = r.uniform(900, 2300); add(riv, norm(ring(hitpulse(N(.5), 0, .0002), (f * np.array([1, 1.52, 2.61]), np.array([1, .5, .3]), np.array([.22, .14, .08]))), 0), t, r.lognormal(-.6, .5), True)
    seam = sum(unit(lsvf(lnoise(d, band(1200, 8000), r), f * 2 ** (.05 * wander(d, 1.2, r, True)), 34, 'bp')) * (.4 + .6 * np.maximum(0, wander(d, .5, r, True))) for f in (1568, 2093, 2637)); return lsat((roar(r, d, 30, 900, -.5, .45, (4, 18)) * .34 + unit(gr) * .26) * sh, 1.6) + unit(riv) * .10 + unit(seam) * .07 + unit(lnoise(d, band(1000, 9000), r)) * sh * .08
@sfx('safety_valve', 3, q=4)
def _(r, i):
    """The spring gives, the disc lifts off its seat and stutters, then holds: a plume you could stand a house on, some streets away."""
    d = 3.6; e = curve(d, (0, 0), (.02, 1), (.4, .85), (2.6, .7), (3.0, .2), (d, 0)); st = 1 - .7 * (np.sin(phase(np.full(N(d), 21.0))) > .3) * curve(d, (0, 1), (.3, .6), (.55, 0), (d, 0)); st = smooth(st, .004); h = unit(svf(hp(white(d, r), 500), 1800 + 5200 * e, .7)) * e * st; tone = unit(sum(svf(white(d, r), f * (.96 + .04 * e) * jit(r, .02), 26, 'bp') * g for f, g in ((523, 1), (784, .7), (1570, .4)))) * e * st; return finish(space(mix((clack(r, 540 * jit(r), .16, .0007, 118, 1.2, .3, .4, 4), .6), (norm(h, 0), .8), (norm(tone, 0), .35), (norm(unit(svf(pink(d, r), 300 + 200 * e, 1, 'bp')) * e, 0), .5)), flats(2.6, 303, 1, 3.4, 1, 1), .24, 80), 1.4, end=-46, fade=.8)
@sfx('whistle_cord', 1, q=3)
def _(r, i):
    """A greasy rope over two pulleys, forty years of hands; the lever at the far end lets go of its rust at 0.62 s."""
    d = 1.6; return finish(space(mix((cloth(r, .5, 250, 2600, 24), .5), (creak(r, .55, 26, 74, 420, 9, .09), .75, .06), (creak(r, .4, 48, 30, 610, 8, .07), .35, .22), (clack(r, 540 * jit(r), .16, .0007, 116, 1.4, .25, .4, 4), 1, .62), (iron(r, 262, .7, .9, .001), .25, .62), (air(r, .9, .35, 700, 7000, .06), .35, .68)), lane(1.4, 25), .14, 80), 1.4, end=-46, fade=.35)
def bell(r, dur, f, on, gain, breath=.10):
    """One bell of a chime whistle: a slot of steam across a stopped brass pipe. It speaks flat and breathy, climbs to its note as the pressure
    arrives, and there is a quint in it (odd partials) that comes and goes with the wind in the slot."""
    n = N(dur); t = T(dur); p = np.clip((t - on) / .55, 0, 1); rise = p * p * (3 - 2 * p); g = f * 2 ** ((-3.2 * (1 - rise) ** 1.6) / 12) * (1 + .0022 * wander(dur, 5, r) + .0016 * np.sin(phase(np.full(n, 5.3 * jit(r, .06))) + r.uniform(0, 6)) * rise); ph = phase(g); shim = 1 + .18 * wander(dur, 9, r)
    x = np.sin(ph + .22 * np.sin(ph * 2)) + .16 * np.sin(2 * ph + 1) + .30 * rise * shim * np.sin(3 * ph + .4) + .06 * rise * np.sin(4 * ph) + .11 * rise * shim * np.sin(5 * ph + 2) + .04 * np.sin(7 * ph)
    nz = unit(svf(white(dur, r), np.minimum(g * 1.0, 9000), 11, 'bp')) * .8 + unit(svf(white(dur, r), np.minimum(g * 3.0, 9000), 7, 'bp')) * .4; return (x * (.25 + .75 * rise) * (1 + .05 * wander(dur, 13, r)) + nz * breath * (1.7 - rise)) * gain
@sfx('works_whistle', 1, q=2)
def _(r, i):
    """What four parts have been holding in. A big three-bell chime whistle and a fourth, an octave under it, that takes longer to fill: B first, then E, then the
    G sharp that nobody in this town has heard since the chime was fixed on a G natural. It is E major, the key `victory` is in. Cord down at 0; water spits out of
    the slot for a third of a second; all four bells are home by 1.5; a breath at 6.0 where the hand slips and the pitch bows and comes back louder; let go at
    10.2, and then the town says it again off the works, the far houses and the basin wall."""
    d = 19.0; on = 10.9; n = N(on); t = T(on); press = curve(on, (0, 0), (.10, .25), (.38, .55), (1.3, .95), (5.7, .86), (6.02, .30), (6.35, .55), (7.3, 1.12), (9.9, 1.05), (10.25, .72), (10.6, .22), (on, 0)); press = smooth(press, .03); L = []
    for c in range(2):
        q = rng('whistle'); x = np.zeros(n); sag = 2 ** ((-1.6 * np.exp(-((t - 6.05) / .16) ** 2) - 2.6 * np.clip((t - 10.1) / .8, 0, 1) ** 1.5) / 12)
        for k, (f, o, g) in enumerate(((493.88, .06, .80), (329.63, .20, 1.0), (415.30, .46, .86), (164.81, .75, .72))):
            b = bell(q, on, f, o, g); x += warp(b, np.minimum(np.cumsum(sag), n - 2)) * smooth(np.clip((t - o) / .30, 0, 1), .04) * (1 + (.22 if k % 2 == c else -.22))  # the pipes stand side by side; the same pitch in both ears, or it beats itself hollow on one speaker
        L.append(x)
    x = np.stack(L); x = x / np.abs(x).max(); x = np.stack([sat(ch * press * 1.25, 1.5, .10) for ch in x])
    st = np.stack([unit(svf(hp(white(on, r), 600), 1400 + 6200 * press, .6)) * press * (1 + 1.4 * np.exp(-t / .25)) for _ in range(2)]); ro = np.stack([unit(svf(pink(on, r), 180 + 260 * press, .9, 'bp')) * press for _ in range(2)]); spit = np.zeros(N(.6)); [add(spit, glug(r, r.uniform(180, 420), .11), a, r.uniform(.5, 1)) for a in r.uniform(0, .36, 9)]
    y = np.zeros((2, N(d))); add(y, x, 0, 1); add(y, st, 0, .040); add(y, ro, 0, .045); add(y, stereo(norm(spit, 0), -.1), .02, .22)
    dry = y.copy()
    for a, g, pan, fc in ((.19, .22, -.7, 3400), (.47, .24, .8, 2600), (.92, .20, -.9, 2000), (1.55, .16, .7, 1500), (2.5, .11, -.5, 1100), (3.7, .065, .4, 850)): add(y, stereo(lp(mono(dry), fc), pan), a, g)  # houses, works, far houses, stacks, the basin wall twice
    ir = decay_ir(7.0, [(110, 4.2, .6), (330, 6.4, 1), (900, 5.2, .8), (2600, 2.4, .35), (7000, .9, .1)], rng('basin air'), 2, .14, .25); w = np.stack([sg.fftconvolve(dry[c], ir[c])[:N(d)] for c in range(2)]); y = y + .30 * w * rms(dry) / rms(w); y = hp(y, 60); return fades(limit(norm(tail(y, -60, 3.0), .5), -1), .004, 3.0)

# ── Ground ───────────────────────────────────────────────────────────────────
@sfx('step_paving', 6)
def _(r, i): return finish(mix((boot(r, (np.array([520, 930, 1560, 2700]) * jit(r, .07), np.array([1, .7, .55, .35]), np.array([.016, .013, .010, .007])), box_modes(r, 132, .030), .032, .0007, .24, .35), 1), (norm(crunch(r, .2, curve(.2, (0, 2600), (.05, 700), (.2, 20)), 1800, 8000), 0), .26, .003), (gear(r), .09, .02)), 1.4, end=-46)
@sfx('step_plaster', 6)
def _(r, i):
    """A flat roof: lath under a skin of plaster, a room under that."""
    return finish(mix((norm(ring(hitpulse(N(.3), .0005, .003) + hitpulse(N(.3), .05 * jit(r, .15), .004, .55), box_modes(r, 112, .075)), 0), .95), (burst(r, .09, [(260, .05, 1), (700, .035, 1), (1900, .022, -2)], .0008), .55), (norm(crunch(r, .26, curve(.26, (0, 1500), (.05, 420), (.26, 15)), 700, 4200, .5), 0), .34, .004), (scrape(r, .06, 500, 2800, None, 60), .10, .03), (gear(r), .07, .02)), 1.4, end=-46)
@sfx('step_wood', 6)
def _(r, i): return finish(mix((plank(r, .3, 176, .085, .0016), .9), (plank(r, .3, 205, .07, .0022), .5, .055 * jit(r, .15)), (norm(ring(hitpulse(N(.3), 0, .003), box_modes(r, 96, .07)), 0), .6), (creak(r, .2, 45, 80, 520, 7, .05), .10 if i % 3 == 0 else .03, .06), (scrape(r, .05, 600, 3400, None, 60), .10, .02), (gear(r), .08, .02)), 1.4, end=-46)
@sfx('imp_paving', 5)
def _(r, i): d = .55; return finish(mix((burst(r, .15, [(320, .05, 0), (1000, .04, 2), (3000, .028, 2), (8000, .018, 0)], .00012), 1), (modal(.12, np.array([1450, 2380, 3900]) * jit(r, .12), [1, .6, .4], [.03, .022, .014], .7), .35), (thump(.12, 250, 115, .007, .018), .5), (norm(crunch(r, d, curve(d, (0, 3600), (.04, 800), (.2, 120), (d, 8)), 1600, 8500, .4), 0), .45, .002), (pebbles(r, d, 7, .32, 1900, 5200), .22, .04)), 1.7, end=-46, fade=.1)
@sfx('imp_plaster', 5)
def _(r, i): d = .75; return finish(mix((thump(.18, 210, 84, .012, .028), .9), (burst(r, .2, [(180, .10, 2), (520, .075, 2), (1500, .045, 0), (4200, .03, -4)], .0004), .9), (rubble(r, d, 18, .5), .42, .02), (pour(r, .5, curve(.5, (0, 1), (.1, .4), (.5, 0)), 900, 6000), .18, .005)), 1.6, end=-46, fade=.12)
@sfx('imp_wood', 5)
def _(r, i): return finish(mix((plank(r, .3, 330 * jit(r, .18), .055, .0003), 1), (burst(r, .1, [(400, .045, 0), (1300, .035, 2), (3800, .022, 1)], .0001), .7), (splinter(r, .45, 5, .10), .45, .002), (thump(.1, 260, 130, .007, .016), .4)), 1.7, end=-46, fade=.08)

# ── The town, holding its breath ─────────────────────────────────────────────
@sfx('town_amb_loop', 1, loop=True, q=5)
def _(r, i):
    """Eleven o'clock. Warm air that hardly moves; an awning that breathes with it; an enamel sign on two hooks. Behind the shutters: a clock, a cough that is stopped,
    a chair, water put down on a stove. Over the roofs the ropeway goes on, and at the end of every street the works, which sounds a little too busy."""
    d = 28.0; n = N(d); H = decay_ir(2.6, [(120, 1.4, .6), (400, 2.0, 1), (1200, 1.4, .7), (3500, .6, .25)], rng('town air'), 2, .035, .04); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n)); g = .55 + .45 * wander(d, .14, r, True)
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 80), fc), pan), t, a, True)
    for t0, pan, a in ((1.2, -.6, .5), (8.9, -.6, .8), (9.8, -.6, .4), (17.6, -.6, .6), (25.1, -.6, .45)): L = r.uniform(.5, .8); put(svf(pink(L, r), 220 + 700 * np.sin(np.pi * T(L) / L) ** 2, .9) * np.sin(np.pi * T(L) / L) ** 1.6, t0, .34 * a, pan, 1600); put(thump(.25, 96, 60, .03, .05, 1, 1.2, .006), t0 + L * .62, .16 * a, pan, 900)
    for t0 in (4.1, 6.2, 15.3, 22.4): put(creak(r, .7, 14, 26, 980 * jit(r, .02), 6, .10), t0, .13 * r.uniform(.6, 1), .7, 3600); put(creak(r, .5, 24, 12, 900 * jit(r, .02), 6, .10), t0 + .95, .08, .7, 3200)
    for t0, c in ((3.1, 0), (12.4, 1), (20.5, 0)): put(mix((throat(r, .13, 168 * np.exp(-T(.13) * 3), [(540, 3, 1), (1300, 4, .5)], 1.5, .1, .8), 1), (plank(r, .2, 150, .05), .3, .1)), t0, (.10, .07)[c], .35 - c * .9, 750)
    put(scrape(r, .5, 300, 1500, None, 30, (np.array([210., 330, 540]), np.array([1, .6, .3]), np.array([.05, .04, .03]))), 13.6, .09, -.35, 800); put(clack(r, 620, .12, .001, 160, 1, .1, .3), 18.8, .10, .5, 1100)
    for t0, pan in ((5.4, .1), (11.0, .15), (16.2, .1), (21.6, .2), (26.9, .1)): put(mix((clack(r, 460, .16, .001, 112, 1.3, .1, .4, 4), 1), (creak(r, .6, 34, 60, 330), .4, .2)), t0, .16, pan, 1300)
    b = b * .55 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .75; ck = np.zeros((2, n)); [add(ck, stereo(lp(clack(r, 880 if k % 2 else 760, .04, .0006, 240, 1, .05, .12, 3), 1500), -.75), .25 + .5 * k, .8 + .2 * (k % 2), True) for k in range(56)]
    fly = np.zeros((2, n))
    for t0, L in ((10.3, 1.5), (23.6, 1.1)): u = T(L) / L; f = 208 * (1 + .07 * np.sin(phase(np.full(N(L), 2.3))) + .02 * wander(L, 9, r)); z = lp(saw(f) + .5 * saw(f * 2.01), 3200) * np.sin(np.pi * u) ** 1.5; p = np.sin(u * 7); add(fly, np.stack([z * np.sqrt(.5 - .45 * p), z * np.sqrt(.5 + .45 * p)]), t0, 1, True)
    L = []
    for c in range(2):
        a = unit(lsvf(lnoise(d, band(50, 2400, -.8), r), 260 * 2 ** (1.0 * (g - .55) + .3 * wander(d, .7, r, True)), .7)) * (.45 + .55 * g); works = unit(lnoise(d, band(40, 190, -.5), r) * (.75 + .25 * np.sin(ptone(np.full(n, 1.0)))) ** 2); hum = sum(np.sin(ptone(np.full(n, f)) + r.uniform(0, 6)) * a_ for f, a_ in ((49, .8), (98, 1), (147, .4), (196, .35))) * (1 + .2 * wander(d, .2, r, True)); st = unit(lnoise(d, band(700, 2600, -.6), r)) * np.maximum(0, wander(d, .22, r, True)) ** 1.5
        L.append(a * .058 + works * .030 + unit(hum) * .017 + st * .012 + b[c] * .52 + ck[c] * .016 + fly[c] * .020)
    return np.stack(L)

# ── Lineman: a trolley, a harness, a short gun ───────────────────────────────
@sfx('lineman_trolley_loop', 1, loop=True, q=4)
def _(r, i):
    """Two grooved wheels biting on a wire rope: a thin zipping whirr over a small motor, both climbing with its speed."""
    d = 2.0; n = N(d); zip_ = unit(lnoise(d, band(900, 6500), r) * (.5 + .5 * np.sin(ptone(np.full(n, 88.0)))) ** 3); mt = whine(r, d, 262, .012, 4, ((1, 1), (2, .8), (3, .5), (7, .3), (13, .15))); w = np.zeros(n); [add(w, clack(r, 1500 * jit(r, .1), .03, .0004, 260, .8, .15, .09, 3), t, .5 + .5 * (k % 2), True) for k, t in enumerate(every(d, .125, r, .05))]; return lsat(unit(mt) * .22, 1.6) + zip_ * .20 + unit(w) * .15 + unit(lring(lnoise(d, band(200, 2000), r), bar(246, r, .2, 2000, ratios=np.arange(1, 9) * 1.))) * .10
@sfx('lineman_fire', 5, q=2)
def _(r, i):
    """Light, dry and from above, so the street answers before the gun has finished."""
    k = jit(r, .03); return finish(space(mix((shot(r, .3, [(130, .15, 0), (330, .12, 2), (900, .08, 2), (2500, .05, 1), (7000, .032, -2)], (.7, .0003), (290 * k, 96, .010, .028, .9), (.7, .0025), 2.4, .4), 1), (clack(r, 1700 * k, .03, .0003, 300, .6, .2, .1), .2, .02)), lane(1.0, 31 + i % 2, 10), .26, 120), 1.6, end=-46, fade=.15)
@sfx('lineman_fall', 3, q=4)
def _(r, i):
    """The trolley comes apart, the harness runs out, and what was under it calls out one descending note."""
    d = 1.5; u = T(1.0) / 1.0; f = 520 * jit(r) * 2 ** (-1.5 * u ** 1.3); v = throat(r, 1.0, f / 2, [(f * 1.02, 6, 1), (f * 2.1, 7, .6), (2400, 6, .3)], 3, .3, .25) * curve(1.0, (0, 0), (.02, 1), (.8, .7), (1.0, 0)); return finish(space(mix((punch(boom(r, .4, (280, 95, .01, .03, .9), [(220, .2, 0), (700, .14, 1), (2300, .09, 2), (7000, .05, 1)], .002), STEEL, .05, 3), .9), (sparks(r, .5, curve(.5, (0, 900), (.5, 10)), 2200, 9000), .25), (servo(r, .8, 1500, 300, 7, .02, .7), .20, .02), (v, .55, .06), (whoosh(r, 1.0, 160, 1100, .85, 1.1, 2), .4, .05), (clatter(r, .8, 4, (1400, 4800), (.02, .1)), .15, .15)), lane(1.2, 33, 10), .16, 100), 1.6, end=-44, fade=.2)
@sfx('lineman_die', 3, q=3)
def _(r, i): return finish(space(mix((collapse(r, 1.3, 9, (480, 3600), (.04, .28), (140, 56)), 1), (powerdown(r, .6, 340 * jit(r, .08), 50, .16), .38), (sparks(r, .8, curve(.8, (0, 800), (.15, 150), (.8, 10)), 2100, 9000), .22), (norm(chainrun(r, .7, 9, (1300, 3000), .04), 0), .18, .1), (rubble(r, .8, 16, .5, 600, 2600), .22, .04)), lane(1.2, 35), .16, 80), 1.6, end=-46, fade=.25)

# ── Bailiff: a door is only a wall that has not been asked yet ───────────────
@sfx('bailiff_step', 5, q=4)
def _(r, i):
    """Slow, broad and flat-footed on stone: weight, a boot iron, a bunch of keys."""
    p, b = plate(1.4, 1.1, .024, r, .20, 520, 1, 4500, 40), box_modes(r, 62, .15); return finish(mix((foot(r, p, b, .0028, .6, (54 * jit(r, .1), 125, 11), .09, .10), 1), (thump(.34, 98, 38, .022, .07), .95), (rubble(r, .4, 9, .15, 700, 3000), .20, .004), (clatter(r, .35, 4, (3000, 6500), (.02, .06)), .11, .06)), 1.7, end=-46, fade=.12)
@sfx('bailiff_fire', 4, q=2)
def _(r, i):
    """Five slugs out of a barrel as wide as a mug: more shove than crack, with the slugs themselves rattling in it."""
    k = jit(r, .03); return record(space(mix((shot(r, .7, [(52, .4, 3), (120, .34, 4), (300, .24, 3), (800, .15, 1), (2200, .09, 0), (6500, .05, -4)], (.5, .0005), (185 * k, 48, .020, .085, 1.1), (1, .006), 3, .3), 1), (norm(chainrun(r, .2, 5, (1800, 4200), .03), 0), .18, .004), (clack(r, 540 * k, .10, .0007, 125, 1.3, .2, .3, 4), .3, .16)), lane(1.4, 37 + i % 2), .24, 60), (-3, 0, -1, -2, -4, -6, -9, -14, -23), (-20, 4, .003, .09), 1.7, -46, .35, 34)
@sfx('bailiff_ram', 3, q=3)
def _(r, i): h = blow(r, 1.2, join(plate(1.3, 1.0, .03, r, .5, 700, .95, 5500, 40, keep=130), bar(158 * jit(r), r, .5, 1400, ratios=DISC) + (.6,)), HUGE, (112, 40, .028, .10), ((0, .0008, 1), (.035, .001, .5)), .7, 5); return finish(space(mix((air(r, .4, .10, 500, 6500, .01), .3), (whoosh(r, .34, 140, 900, .7, 1, 2), .55), (h, 1, .16), (norm(chainrun(r, .4, 5, (2600, 5200), .03), 0), .10, .2)), lane(1.2, 39), .14, 50), 1.6, end=-46, fade=.25)
@sfx('bailiff_stagger', 3, q=4)
def _(r, i):
    """Off its feet and paying for it: hydraulics dumping, two wrong steps, a tone that asks for a moment."""
    d = 1.5; b = box_modes(r, 60, .14); s = lambda: norm(ring(hitpulse(N(.5), 0, .004), join(b, plate(1.4, 1.1, .024, r, .2, 520, 1, 4500, 40) + (.8,))), 0); v = throat(r, .6, 92 * (1 - .35 * T(.6) / .6), [(380, 4, 1), (820, 5, .8), (1900, 6, .3)], 3, .5, .2) * curve(.6, (0, 0), (.02, 1), (.6, 0)); return finish(space(mix((air(r, .8, .22, 500, 7500, .008), .5), (v, .6, .02), (s(), .8, .20), (s(), 1, .58 + r.uniform(0, .06)), (thump(.3, 90, 40, .02, .07), .7, .59), (servo(r, .8, 210, 60, 11, .05, .5), .28, .05), (norm(chainrun(r, .5, 6, (2600, 5200), .03), 0), .12, .6)), lane(1.1, 41), .12, 60), 1.6, end=-46, fade=.2)
@sfx('bailiff_die', 2, q=3)
def _(r, i):
    """It goes down the way a wardrobe does."""
    d = 2.8; x = punch(boom(r, 1.0, (130 * jit(r), 40, .035, .12, 1), [(60, .5, 0), (160, .44, 2), (450, .32, 1), (1300, .2, 0), (4000, .11, -2)], .006), BANG, .12, 4.5); return finish(space(mix((x, 1), (powerdown(r, 1.3, 128 * jit(r), 26, .4, 3), .5, .03), (air(r, 1.0, .3, 500, 7000, .01), .2, .1), (collapse(r, 1.7, 12, (200, 2600), (.08, .5), (92, 32), HUGE), 1.05, .82 + r.uniform(0, .06)), (rubble(r, 1.2, 24, .7), .22, .86), (norm(chainrun(r, .8, 10, (2600, 5400), .04), 0), .14, .9), dur=d), lane(1.7, 43 + i), .18, 40), 1.5, end=-48, fade=.5)
