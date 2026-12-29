"""The Receiver: a harbour crane on a barge on four legs. It has done nothing for sixty years and all of it is in working order. Steam winches, wire rope over sheaves, a riveted hull with the sea on the outside and air on the inside,
and everything it does is an entry in a list: the printer first (`receiver_ticket`), then the lift. It never hurries; it is quick because it does not hesitate. Its siren blows once, as the harbour's did for a sale, and somebody
rings a hand bell after it."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import rubble, iron, creak, pour
from sfx_pit import chips, boulders
from sfx_cut import trench, bubbles, lap_, splash, rush, oakbeam, handbell, pins, hull, hullmodes, squelch, dripfall, B5
from voicing import STEEL, HUGE, BANG

@lru_cache(None)
def basin(dur=1.8, seed=0, ch=1):
    """Basin One: fifty metres of water with a stone rim. The far quay answers late and all at once."""
    r = rng('basin', seed); L = [(t, g, f, p) for t, g, f, p in ((.052, .34, 3600, -.6), (.083, .30, 3200, .7), (.148, .30, 2500, -.8), (.171, .26, 2400, .6), (.262, .17, 1800, .1), (.39, .10, 1300, -.4)) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(90, dur * .7, .6), (300, dur * .75, .9), (1000, dur * .55, .7), (3200, dur * .3, .3)], r, 2, .05, .07), e.shape[-1]); x = e + .34 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def winch(r, d, f0, f1, up=.12, down=.2, v=1.0):
    """A steam winch: a two-cylinder engine too small for its drum, geared down, and wire going on or off it."""
    n = N(d); u = np.arange(n) / n; s = np.clip(np.minimum(u / up, (1 - u) / down), 0, 1); s = s * s * (3 - 2 * s); sp = (f0 + (f1 - f0) * s) * (1 + .02 * wander(d, 6, r)); p = phase(sp / 9); ch = np.maximum(0, np.sin(p)) ** 3 + .8 * np.maximum(0, np.sin(p + 2.2)) ** 3
    return norm((unit(bp(pink(d, r), 90, 2400) * ch) * .55 + unit(sum(np.sin(phase(sp * k)) * a for k, a in ((1, 1), (2, .7), (3, .5), (5, .25)))) * .30 + unit(ring(bp(white(d, r), 400, 5000) * .3, bar(420, r, .06, 2600, ratios=RAIL))) * .22) * s ** .6, 0) * v
def wirerope(r, d, f=92, v=1.0): return norm(groan(r, d, np.linspace(24, 46, N(d)), lattice(r, f, 14, .5))[:N(d)] * np.sin(np.pi * T(d) / d) ** .5, 0) * v
def jaws(r, dur=1.6, f=118, v=5.5): return blow(r, dur, join(plate(2.6, 1.6, .03, r, .9, 560, .95, 5000, 26, keep=170), bar(f * jit(r), r, .8, 1300, ratios=DISC) + (.8,)), HUGE, (100, 34, .04, .15), ((0, .0011, 1), (.045, .0012, .7)), .6, v)
def lampnote(r, dur, f=B5 * 1.5, t=1.4): return norm(modal(dur, f * np.array([1, 1.003, 2.0, 2.98]), [1, .8, .4, .2], t * np.array([1, .9, .5, .3]), .4), 0)

@sfx('receiver_horn', 1, q=3)
def _(r, i):
    """A siren, wound up by hand and let go, once; it goes out over the water and comes back. Then a hand bell, four shakes and a last: the sale is open."""
    d = 8.0; b = np.zeros((2, N(d))); L = 4.6; t = T(L); f = 96 + 322 * np.clip(t / 1.7, 0, 1) ** .7 * np.where(t > 2.5, np.exp(-(t - 2.5) / 1.5), 1); e = curve(L, (0, 0), (.25, .5), (1.6, 1), (2.6, 1), (4.0, .25), (L, 0))
    for c in range(2): x = sat(sum(saw(f * k * (1 + .003 * wander(L, 6, r))) * a for k, a in ((1, 1), (1.5, .8), (2.006, .35))), 1.4); x = sum(res(x, fc, q) * g for fc, q, g in ((460, 2, 1), (900, 3, .8), (1800, 3, .5))) + .35 * lp(x, 500); add(b[c], norm(x * e, 0), 0, .8)
    t = 4.35
    for k in range(9): add(b, stereo(handbell(r, r.uniform(.6, 1) if k < 8 else 1, 1.8, 1318.5 * (1, .994)[k % 2]), .25), t, .40); t += (.13, .15)[k % 2] if k < 7 else .42
    return finish(space(b, fit(basin(2.6, 60, 2), N(2.6)), .30, 80), 1.5, end=-50, fade=1.2)
@sfx('receiver_loop', 1, loop=True, q=5)
def _(r, i):
    """Standing there with steam up. A small engine turning over, the hull with the water slapping under it, a rope that works in its block, and every eight seconds the printer, a line, in case."""
    d = 8.0; b = np.zeros((2, N(d))); x = np.zeros(N(d)); [add(x, mix((norm(bp(pink(.26, r), 80, 1100) * np.sin(np.pi * T(.26) / .26) ** 2, 0), 1), (thump(.3, 78, 46, .03, .06, 1, 1.3, .01), .8)), t, (1, .75)[k % 2], True) for k, t in enumerate(np.arange(0, d, .4))]; b += stereo(norm(x, 0)) * .34
    for t, p in ((.7, -.6), (3.1, .5), (5.6, -.2)): add(b, stereo(lp(norm(conv(lap_(r, .6, 260), norm(ring(hitpulse(N(.8), 0, .003), hullmodes(r, 58, .7)), 0))[:N(1.2)], 0), 900), p), t, .16, True)
    add(b, stereo(creak(r, 1.6, 8, 13, 150, 11, .2), .4), 2.2, .10, True); add(b, stereo(hp(pins(r, 9), 400), .15), 6.6, .06, True); return b + np.stack([unit(lnoise(d, band(40, 500, -.6), r)) * .05 for _ in range(2)]) + unit(whine(r, d, 62.5, .002, 1, ((1, 1), (2, .6), (4, .2)))) * .04
@sfx('receiver_slew_loop', 1, loop=True, q=4)
def _(r, i):
    """The jib going round: a ring gear three metres across, a pinion, and thirty metres of lattice that would rather go on when it stops."""
    d = 3.0; x = np.zeros(N(d)); [add(x, mix((iron(r, 158 * jit(r, .03), .14, .24, .0014), 1), (thump(.16, 96, 54, .014, .035), .6)), t, r.uniform(.7, 1), True) for t in every(d, 1 / 7, r, .04)]; g = np.zeros(N(d)); [add(g, wirerope(r, 1.6, 78), t, 1, True) for t in (0, 1.1, 2.0)]
    return lsat(norm(unit(x) * .36 + unit(whine(r, d, 74, .008, 2, ((1, 1), (2, .9), (3, .6), (7, .25), (14, .12)))) * .20 + unit(g) * .13 + unit(lsvf(lnoise(d, band(60, 1600, -.5), r), 300, .8)) * .08, 0), 2.6)
@sfx('receiver_servo', 4, q=3)
def _(r, i):
    """A winch takes up the slack. It has decided on something."""
    d = r.uniform(.9, 1.3); return finish(space(mix((clack(r, 520 * jit(r), .1, .0008, 140, 1.3, .15, .28, 4), .8), (winch(r, d, 60, (170, 130)[i % 2] * jit(r)), 1, .04), (wirerope(r, d, 96), .3, .08), (clack(r, 440 * jit(r), .12, .0009, 126, 1.4, .1, .3, 4), .7, d), dur=d + .4), basin(1.0, 61), .16, 50), 1.45, end=-46, fade=.3)
@sfx('receiver_ticket', 4, q=3)
def _(r, i):
    """Two lines and a tear. What it prints out it takes."""
    d = .9; return finish(space(mix((pins(r, 8 + i % 3), 1), (pins(r, 6), .85, .40), (norm(hp(white(.09, r), 1600) * curve(.09, (0, 0), (.06, 1), (.09, 0)), 0), .45, .70), (relaybox(r, 1300), .4), dur=d), basin(.7, 62), .12, 200), 1.45, end=-46, fade=.12)
@sfx('receiver_tag', 5, q=3)
def _(r, i):
    """It arrives, sticks, and is lit: a slap of wet paper, a pin through it, and a small clean note over it, an F sharp, that belongs to nothing else here."""
    d = 1.0; return finish(space(mix((burst(r, .10, [(350, .045, 1), (1100, .035, 2), (3400, .022, 1), (8000, .012, -3)], .0001), 1), (clack(r, 1850 * jit(r), .04, .0003, 330, .8, .2, .12, 3), .7, .012), (lampnote(r, .9, B5 * 1.5 * jit(r, .004), .9), .40, .02), (whoosh(r, .16, 700, 3200, .7, 1.2, 1.6), .4), dur=d), basin(.7, 63), .12, 160), 1.5, end=-46, fade=.25)
@sfx('receiver_tag_burn', 3, q=4)
def _(r, i):
    """Three seconds of a flare the size of a stamp: chemical, thin, and it whistles a little."""
    d = 3.2; e = curve(d, (0, 0), (.06, 1), (2.6, .7), (d, 0)); f = 1480 * (1 + .012 * wander(d, 6, r)); return finish(norm(unit(svf(white(d, r), 2600 + 900 * wander(d, 8, r), 1.1, 'bp')) * e * .8 + unit(sparks(r, d, 420 * e, 1800, 7000)) * .7 * e + unit(np.sin(phase(f))) * e * .12 + unit(bp(pink(d, r), 160, 700)) * e * .35, 0), 1.35, end=-46, fade=.5)
@sfx('receiver_grab_open', 2, q=3)
def _(r, i):
    """Two jaws let go of each other, and a tonne of water that was in them lets go as well."""
    d = 2.0; return finish(space(mix((clack(r, 420 * jit(r), .14, .0010, 118, 1.5, .15, .35, 4), 1), (creak(r, .7, 18, 44, 170 * jit(r), 11, .18), .7, .06), (norm(chainrun(r, .8, 14, (500, 1500), .07), 0), .4, .1), (iron(r, 132, .7, 1.1, .0014), .6, .62), (norm(bubbles(r, 1.2, 700 * curve(1.2, (0, 0), (.2, 1), (1.2, 0)), 500, 2600), 0), .35, .55), dur=d), basin(1.2, 64), .18, 45), 1.45, end=-46, fade=.4)
@sfx('receiver_grab_slam', 3, q=3)
def _(r, i):
    """Four tonnes of jaw on a marked circle."""
    d = 2.8; return record(space(mix((jaws(r), 1), (thump(1.2, 94 * jit(r), 27, .05, .2, 1, 2, .002), 1.1), (burst(r, .8, [(55, .5, 4), (160, .36, 3), (480, .24, 2), (1500, .14, 1), (4600, .08, -2)], .002), .7), (norm(chainrun(r, 1.3, 16, (500, 1600), .08), 0), .28, .07), (boulders(r, 1.0, 8, .6), .3, .05), (lap_(r, .8, 340), .2, .3), dur=d), basin(1.6, 66), .18, 38), (0, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .004, .14), 1.7, -48, .6, 26, .15, push=9)
@sfx('receiver_lift', 2, q=3)
def _(r, i):
    """It has it. The ropes go tight, the pontoon takes the weight on its far legs, and whatever it was leaves the ground."""
    d = 3.0; return finish(space(mix((iron(r, 124, .5, .9, .0014), .7), (wirerope(r, 1.8, 74), .8, .1), (winch(r, 2.4, 46, 118, .3, .15), .8, .15), (norm(groan(r, 2.2, np.linspace(5, 12, N(2.2)), lattice(r, 46, 18, 1.3))[:N(2.2)], 0), .6, .3), (norm(pour(r, 1.4, curve(1.4, (0, 0), (.3, 1), (1.4, 0)), 500, 5000), 0), .2, .5), (dripfall(r, 1.5, 22), .10, .7), dur=d), basin(1.6, 68), .18, 40), 1.5, end=-46, fade=.6)
@sfx('receiver_lot_down', 2, q=3)
def _(r, i):
    """And it is put down again, somewhere it suits it better."""
    d = 2.8; return record(space(mix((hull(r, 1.7, ((0, .0016, 1), (.06, .0014, .6)), 5, 82), .8), (thump(1.1, 88 * jit(r), 28, .05, .19, 1, 2, .003), 1.1), (oakbeam(r, 72, .9), .6, .01), (crunch_(r), .55, .02), (norm(chainrun(r, 1.0, 12, (500, 1500), .08), 0), .25, .1), (rubble(r, 1.3, 20, .9), .25, .06), dur=d), basin(1.5, 70), .17, 40), (0, 0, -1, -2, -4, -6, -8, -13, -21), (-20, 4, .004, .13), 1.65, -48, .5, 26, .15, push=8)
def crunch_(r): return norm(mix((norm(crunch(r, 1.1, curve(1.1, (0, 5200), (.15, 1500), (1.1, 20)), 700, 7000, .6), 0), 1), (chips(r, 1.1, 26, .8), .4)), 0)
@sfx('receiver_sweep', 3, q=3)
def _(r, i):
    """Thirty metres of lattice at the height of the hip. It whistles, because it is full of holes."""
    d = 2.2; u = T(1.8) / 1.8; e = np.sin(np.pi * u) ** 1.6; w = sum(unit(svf(white(1.8, r), f * (.8 + .4 * e), 16, 'bp')) * a for f, a in ((233, 1), (349, .7), (523, .45))); return finish(space(mix((whoosh(r, 1.8, 55, 760, .5, .9, 1.6), 1), (norm(w * e, 0), .35), (wirerope(r, 1.7, 82), .35, .05), (norm(chainrun(r, 1.5, 11, (500, 1500), .08), 0), .18, .1), dur=d), basin(1.2, 72), .15, 42), 1.5, end=-46, fade=.4)
@sfx('receiver_lock', 2, q=3)
def _(r, i):
    """A plate that will not answer any more: a bolt, a lamp out, and a line of print to say so."""
    d = 1.2; return finish(space(mix((clack(r, 680 * jit(r), .1, .0006, 160, 1.2, .2, .3, 4), .8), (iron(r, 214, .24, .5, .0010), .8, .20), (clack(r, 420 * jit(r), .15, .0009, 116, 1.5, .2, .4, 4), 1, .21), (norm(ring(hitpulse(N(.6), 0, .0003), (B5 / 1.4142 * np.array([1, 1.004, 2.71]), np.array([1, .7, .4]), np.array([.4, .35, .18]))), 0), .28, .21), (pins(r, 6), .3, .55), dur=d), basin(.8, 74), .14, 80), 1.45, end=-46, fade=.2)
def bigbang(r, d=1.0, f=140): return punch(boom(r, d, (f * jit(r), 40, .032, .12, 1), [(56, .5, 1), (160, .4, 2), (460, .28, 2), (1400, .18, 2), (4500, .1, 0)], .006), BANG, .12, 5)
@sfx('receiver_cock_break', 3, q=3)
def _(r, i):
    """A sea-cock off its seat. Brass, the size of a bucket, and behind it a hole in the hull with the harbour coming in."""
    d = 3.4; e = curve(2.8, (0, 0), (.08, 1), (1.2, .6), (2.8, 0)); return finish(space(mix((bigbang(r), 1), (iron(r, 226 * jit(r), .9, 1.6, .0008), .6, .003), (clatter(r, 1.4, 7, (420, 2800), (.05, .35)), .25, .15), (norm(rush(r, 2.8, 520, False, 1.1, .3) * e, 0), .75, .06), (norm(conv(bubbles(r, 2.0, 260, 90, 420), norm(ring(hitpulse(N(.8), 0, .003), hullmodes(r, 54, .8)), 0))[:N(2.4)], 0), .4, .3), dur=d), basin(1.6, 75), .17, 40), 1.55, end=-48, fade=.8)
@sfx('receiver_suction_loop', 1, loop=True, q=4)
def _(r, i):
    """The pipe: a metre across, with a basin going up it. It gargles whenever it gets air, and it gets air all the time."""
    d = 4.0; m = np.maximum(0, wander(d, 2.2, r, True)); return np.stack([lsat(unit(lsvf(lnoise(d, band(50, 2600, -.5), r), 230 * 2 ** (.8 * m), 2.6, 'bp')) * .42 + unit(bubbles(r, d, 420 * (.3 + 1.6 * m), 80, 520, True, 8)) * .42 + unit(lnoise(d, band(32, 150, -.4), r)) * .28, 1.4) + unit(whine(r, d, 58, .004, 1.5, ((1, 1), (2, .8), (3, .4), (6, .2)))) * .13 for _ in range(2)])
@sfx('receiver_governor', 2, q=3)
def _(r, i):
    """The lid of an engine lifts off its seat: steam, two brass balls coming round faster, and a clean open fifth. Shoot now."""
    d = 2.4; x = np.zeros(N(1.9)); t = .1; g = .20
    while t < 1.75: add(x, clack(r, 1500 * jit(r, .02), .04, .0004, 300, .7, .1, .1, 3), t, .7); t += g; g = max(.07, g * .88)
    return finish(space(mix((clack(r, 500 * jit(r), .12, .0008, 140, 1.3, .15, .3, 4), .9), (air(r, 1.6, .5, 700, 8500, .02, .5), .6, .03), (norm(x, 0), .4), (norm(lampnote(r, 2.0, B5 / 2, 1.6) + .8 * lampnote(r, 2.0, B5 * .75, 1.5), 0), .55, .05), dur=d), basin(1.2, 77), .18, 80), 1.4, end=-46, fade=.6)
@sfx('receiver_pump_break', 3, q=3)
def _(r, i):
    """An engine with a hundred and twenty pounds in it, and now without."""
    d = 3.6; x = boom(r, 1.3, (122 * jit(r), 34, .045, .18, 1.2), [(48, .9, 2), (125, .7, 3), (330, .48, 2), (920, .3, 2), (2700, .18, 0), (7200, .09, -4)], .009, 3); return record(space(mix((x, 1), (hull(r, 1.8, ((0, .001, 1),), 5, 70), .5, .003), (air(r, 1.8, .55, 500, 8000, .01, .6), .5, .08), (clatter(r, 1.9, 12, (280, 3000), (.05, .4)), .35, .12), (powerdown(r, 1.4, 118, 22, .45, 3), .4, .1), (splash(r, 1.0, 1.4), .25, .9), dur=d), basin(1.7, 78), .17, 40), (0, 0, -1, -2, -4, -5, -7, -11, -19), (-20, 4, .005, .14), 1.7, -48, .8, 26, .15, push=9)
@sfx('receiver_house_open', 1, q=3)
def _(r, i):
    """Two iron doors, five metres high, on rollers, and what has been going round behind them all this time."""
    d = 3.8; return finish(space(mix((clack(r, 380 * jit(r), .16, .0011, 108, 1.5, .15, .4, 4), 1), (scrape(r, 2.2, 180, 2600, curve(2.2, (0, 0), (.3, 1), (1.9, .8), (2.2, 0)), 24, bar(96, r, .3, 1000, ratios=DISC)), .7, .25), (norm(groan(r, 2.0, np.linspace(9, 18, N(2.0)), lattice(r, 50, 16, 1))[:N(2.0)], 0), .6, .3), (hull(r, 1.4, ((0, .0014, 1), (.09, .0014, .8)), 5, 66), 1, 2.35), (norm(svf(pink(2.4, r), 140 + 500 * T(2.4) / 2.4, .9) * np.minimum(T(2.4) / 1.2, 1), 0) * curve(2.4, (0, 1), (2.0, 1), (2.4, 0)), .4, .8), dur=d), basin(1.7, 80), .18, 38), 1.5, end=-46, fade=.7)
@sfx('receiver_drum_loop', 1, loop=True, q=4)
def _(r, i):
    """The winding drum, paying out: a big slow wheel, wire coming off it lay by lay, a brake that is getting warm."""
    d = 3.0; x = np.zeros(N(d)); [add(x, mix((thump(.3, 88, 44, .03, .07), 1), (iron(r, 112 * jit(r, .02), .24, .36, .0018), .7)), t, (1, .8, .9)[k % 3], True) for k, t in enumerate(every(d, .25, r, .02))]; return lsat(norm(unit(x) * .36 + unit(lring(lnoise(d, band(250, 4200, -.2), r) * (.6 + .4 * np.sin(ptone(np.full(N(d), 8.0)))) * .3, bar(330, r, .10, 2600, ratios=RAIL))) * .20 + unit(whine(r, d, 66, .006, 2, ((1, 1), (2, .8), (4, .4), (9, .15)))) * .15, 0), 2.0)
@sfx('receiver_drum_hit', 5, q=3)
def _(r, i):
    """Into the coils: wire laid on wire on iron. A deep bark, and one strand that sings."""
    st = norm(hp(string(hitpulse(N(.8), 0, .0008) * 30, 330 * jit(r, .06), .8, .7, .25, .01, .05), 120), 0); return finish(space(mix((iron(r, 146 * jit(r, .05), .45, .8, .0008), 1), (thump(.3, 136, 58, .014, .045), .9), (st, .30, .002), (burst(r, .12, [(420, .05, 0), (1300, .035, 1), (4000, .02, -1)], .0001), .55)), basin(.8, 82), .13, 80), 1.6, end=-46, fade=.2)
@sfx('receiver_flood', 2, q=3)
def _(r, i):
    """The scuppers bang shut and the deck fills: iron, iron, iron, and then it is up to the chest."""
    d = 3.6; x = np.zeros(N(1.2)); [add(x, mix((clack(r, 460 * jit(r), .1, .0009, 130, 1.4, .1, .28, 4), 1), (iron(r, 170 * jit(r, .06), .2, .35, .0012), .8)), .0 + .16 * k, 1 - .06 * k) for k in range(5)]; e = curve(2.9, (0, 0), (.7, 1), (2.0, .8), (2.9, 0)); return finish(space(mix((x, .8), (norm(rush(r, 2.9, 430, False, .8, .2) * e, 0), 1, .45), (norm(bubbles(r, 2.6, 900 * np.sin(np.pi * T(2.6) / 2.6), 150, 1000), 0), .6, .6), (thump(1.0, 70, 32, .07, .2, 1, 1.4, .02), .6, .7), dur=d), basin(1.4, 84), .17, 40), 1.5, end=-46, fade=.8)
@sfx('receiver_scupper', 2, q=3)
def _(r, i):
    """And let go again, all on one side."""
    d = 3.2; e = curve(2.8, (0, 0), (.08, 1), (1.3, .85), (2.8, 0)); return record(space(mix((hull(r, 1.2, ((0, .0012, 1), (.05, .0012, .7)), 4.5, 88), .7), (norm(rush(r, 2.8, 700, False, 1.2, .3) * e, 0), 1, .05), (splash(r, 1.4, 1.8), .5, .35), dur=d), basin(1.4, 86), .16, 40), (-1, 0, 0, -1, -3, -4, -6, -10, -17), (-20, 4, .005, .13), 1.6, -46, .7, 28, .15, push=6)
@sfx('receiver_tank', 2, q=3)
def _(r, i):
    """Its own ballast tank, across its own house. Sixty tonnes from one side to the other: a clang, an avalanche, and a hull that leans on two legs and does not like it."""
    d = 4.2; e = curve(2.6, (0, 0), (.12, 1), (1.2, .7), (2.6, 0)); return record(space(mix((norm(ring(hitpulse(N(1.0), 0, .00016), (B5 * np.array([1, 1.003, 2.71]), np.array([1, .8, .5]), np.array([.8, .7, .3]))), 0), .45), (hull(r, 2.0, ((0, .0012, 1),), 5, 64), .8, .02), (norm(rush(r, 2.6, 480, False, 1, .6) * e, 0), .9, .08), (thump(1.6, 78, 24, .09, .34, 1, 2, .01), 1, .5), (norm(groan(r, 2.4, np.linspace(16, 6, N(2.4)), lattice(r, 40, 18, 1.5))[:N(2.4)], 0), .6, .9), (norm(chainrun(r, 1.4, 12, (500, 1500), .09), 0), .2, .8), dur=d), basin(1.8, 88), .17, 36), (0, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .005, .15), 1.7, -48, .9, 25, .15, push=8)
@sfx('receiver_hurt', 4, q=3)
def _(r, i):
    """It notes the damage."""
    return finish(space(mix((hull(r, 1.4, ((0, .0007, 1),), 5, 108), 1), (wirerope(r, .7, 110), .4, .04), (pins(r, 5, 32), .22, .12), (norm(chainrun(r, .7, 6, (700, 1900), .07), 0), .2, .03)), basin(1.0, 90), .16, 48), 1.5, end=-46, fade=.4)
@sfx('receiver_jib_down', 1, q=4)
def _(r, i):
    """The jib comes down, slowly, on what is left of the brake: thirty metres of lattice, six seconds of it (src/receiver/finale.js: it is down 5.95 s after this starts), and it lies across to the quay and is a gangway."""
    d = 9.8; b = np.zeros((2, N(d))); L = 6.0; u = T(L) / L; add(b, stereo(norm(groan(r, L, 5 + 26 * u ** 1.6, lattice(r, 42, 20, 1.6))[:N(L)] * np.minimum(1, u * 6), 0), -.2), 0, .8); add(b, stereo(winch(r, L, 40, 150, .7, .06), .1), .05, .4); add(b, stereo(norm(svf(pink(L, r), 80 + 420 * u ** 2, .9) * u ** 1.6 * curve(L, (0, 1), (L - .1, 1), (L, 0)), 0), .3), 0, .5)
    x = np.zeros(N(3.4)); [add(x, blow(r, 1.8, join(bar(f * jit(r), r, 1.3, 1300, ratios=RAIL), plate(3.0, 1.2, .014, r, .9, 600, .95, 5000, 26, keep=120) + (.7,)), HUGE, (92, 28, .05, .2), ((0, .0011, 1), (.06, .0012, .6)), .5, 5), t, g) for t, f, g in ((0, 96, 1), (.34, 118, .55), (.78, 104, .28))]; add(b, stereo(x), 5.95, 1); add(b, stereo(boulders(r, 1.6, 12, 1), .4), 6.0, .3); add(b, stereo(norm(chainrun(r, 2.0, 18, (500, 1500), .09), 0), .2), 6.1, .2); return finish(space(b, fit(basin(2.2, 92, 2), N(2.2)), .20, 34), 1.5, end=-50, fade=1.2)
@sfx('receiver_die', 1, q=4)
def _(r, i):
    """`receiver:dying` to `receiver:dead`, ten seconds. The drum runs out: faster, faster, and at 3.0 it is at the bare barrel and the end of the wire goes round by itself, slap, slap, slap. The labels go out, one a second from 2 to 7, each a note
    lower; the lantern last, at 8.2. Then the water is flat. (The jib and the last ticket are `receiver_jib_down` and `receiver_ticket`, started by src/receiver/finale.js at 0.9 and 4.9, and not in here.)"""
    d = 13.0; b = np.zeros((2, N(d))); add(b, stereo(bigbang(r, 1.4, 116)), 0, .8); add(b, stereo(iron(r, 104, 1.6, 2.4, .0012)), .003, .5)
    L = 3.0; u = T(L) / L; f = 60 + 210 * u ** 1.5; add(b, stereo(norm((unit(sum(np.sin(phase(f * k)) * a for k, a in ((1, 1), (2, .8), (3, .5), (6, .25)))) * .5 + unit(bp(white(L, r), 400, 5200) * (.5 + .5 * np.sin(phase(f / 6)))) * .5) * np.minimum(1, u * 8) * curve(L, (0, 1), (L - .03, 1), (L, 0)), 0)), .05, .55)
    t, g = 3.05, .15
    for k in range(9): add(b, stereo(mix((iron(r, 150 * jit(r, .04), .3, .5, .0008), 1), (whoosh(r, .22, 400, 2600, .8, 1, 1.6), .4), (thump(.3, 104, 50, .02, .05), .7)), .3 * (-1) ** k), t, .55 * .84 ** k); t += g; g *= 1.24
    add(b, stereo(hull(r, 2.2, ((0, .002, 1),), 4.5, 50)), 3.3, .4); add(b, stereo(powerdown(r, 2.4, 96, 20, .7, 2.5)), 3.3, .3)
    for k, nt in enumerate((1.5, 1.335, 1.2, 1.0, .891, .75, .5)): z = lampnote(r, 2.4, B5 * nt, 1.4 if k < 6 else 3); add(b, stereo(z * np.concatenate([np.ones(N(.5 if k < 6 else 1.2)), np.exp(-np.arange(len(z) - N(.5 if k < 6 else 1.2)) / SR / .14)]), (-.7, .5, -.2, .8, -.5, .3, 0)[k]), 2.0 + k if k < 6 else 8.2, .12 if k < 6 else .20)
    add(b, stereo(lap_(r, .9, 280)), 9.2, .14); add(b, stereo(lap_(r, .8, 300), .5), 10.8, .08); return finish(space(b, fit(basin(2.4, 94, 2), N(2.4)), .20, 36), 1.45, end=-58, fade=1.4)
