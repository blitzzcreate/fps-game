"""The Paymaster: four metres of riveted vault on four legs. Foreman is diesel, the Auditor struck steel on an even count, Dispatch relays and gongs. This one is
hollow iron and high-pressure steam with money in it: every step booms inside before it lands outside, and something is always being counted."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_char import roar, whoomp
from sfx_yard import RAIL, relaybox, chainrun, pebbles, splinter
from sfx_town import lane, rubble, pour, iron, creak, G5, D5
from voicing import STEEL, HUGE, BANG

def hollow(r, t=1.6, f=58):
    """The air and the walls of the vault: a handful of low, slow, broad modes. Heard behind everything it does."""
    return (np.array([1, 1.49, 2.03, 2.71, 3.55, 4.9, 6.7]) * f * jit(r, .03), np.array([1, .9, .75, .6, .45, .3, .2]), t * np.array([1, .9, .75, .6, .5, .35, .25]))
def inside(r, x, t=1.6, f=58): return norm(ring(x, hollow(r, t, f), t * .8), 0)
def coin(r, f=None, t=.10):
    """A scrip token: brass, thick, the size of a biscuit."""
    f = f or r.uniform(2600, 4700); return norm(ring(hitpulse(N(.22), .0004, .00012), (f * np.array([1, 1.004, 1.73, 2.33, 3.9]), np.array([1, .8, .6, .4, .2]), t * np.array([1, .9, .7, .5, .3]) * r.uniform(.6, 1.5))), 0)
_bank = lru_cache(None)(lambda: [coin(rng('coin', k)) for k in range(24)])
def coins(r, dur, at, g=1.0, loop=False):
    x = np.zeros(N(dur)); bk = _bank(); [add(x, rate(bk[int(r.integers(24))], r.uniform(.9, 1.12)), t, g * r.lognormal(-.6, .5), loop) for t in at if loop or t < dur - .22]; return x
def slide(r, dur, env, loop=False):
    """A heap of coin on the move: too many to hear one, just enough to hear that it is not salt."""
    n = N(dur); bank = np.stack([fit(c, N(.12)) for c in _bank()]); at = scatter(dur, 620 * env, r); return unit(grains(n, bank, at, r.lognormal(-1.2, .8, len(at)), r.uniform(.7, 1.5, len(at)), r.integers(0, 24, len(at)), loop))
def chug(r, dur=.5, g=1.0): return burst(r, dur, [(55, .30, 4), (140, .22, 3), (380, .15, 1), (1100, .10, -2), (3200, .07, -6)], .012) * g
def ink(r, dur, env, f0):
    """The lamp ring under load: three near fifths beating, driven until they growl. Lower and rounder than Dispatch's violet."""
    n = N(dur); f = A(np.broadcast_to(f0, n)); x = sum(np.sin(phase(f * k * (1 + .003 * wander(dur, 7, r))) + r.uniform(0, 6)) * a for k, a in ((.5, .9), (1, 1), (1.498, .7), (2.004, .5), (3.01, .3), (4.98, .15))); return norm((unit(sat(x * .6, 2.6)) * .8 + unit(svf(white(dur, r), np.minimum(f * 4, 9000), 2, 'bp')) * .18) * env, 0)
def till(r, g=1.0):
    """The bell of a cash register, two octaves lower than is friendly."""
    f = G5; return norm(ring(hitpulse(N(1.8), 0, .0003), (f * np.array([1, 1.003, 2.01, 2.74, 4.1, 5.4]), np.array([1, .8, .5, .5, .3, .2]), np.array([1.5, 1.4, .8, .6, .3, .2]))), 0) * g

@sfx('paymaster_horn', 2, q=3)
def _(r, i):
    """The chime, sung by a safe: G and D as two great reeds four octaves too low, held together at the end, and the till bell on top because it is a transaction."""
    d = 5.4; k = 1 if i == 0 else 2 ** (-2 / 12); x = np.zeros((2, N(d)))
    for t, f, L, g in ((0, 98.0, .62, .9), (.625, 73.42, 2.7, 1)): add(x, horns(r, L, np.array([f, f * 1.5, f * 2, f * 2.99, f / 2]) * k, 2.6, .18, .05, 1250, .16 if L < 1 else 1.0), t, g)
    m = mono(x); add(x, stereo(fit(inside(r, m, 2.0, 49), N(d)), 0), 0, .45); add(x, stereo(till(r), .15), .625, .34); add(x, stereo(coins(r, 1.6, .7 + r.beta(1, 2.4, 40) * .8), -.2), 0, .10); add(x, stereo(air(r, 1.6, .5, 400, 6500, .02), .3), 3.0, .16); return finish(space(x, flats(4.6, 320, 1.3, 4.2, 1.2), .34, 50), 1.4, end=-50, fade=1.4)
@sfx('paymaster_loop', 1, loop=True, q=4)
def _(r, i):
    """Standing: a boiler breathing in fours, the counter turning over, plates settling round a great deal of air."""
    d = 8.0; n = N(d); x = np.zeros(n); c = np.zeros(n); g = np.zeros(n)
    for k, t in enumerate(every(d, .5, r, .01)): add(x, chug(r), t, (1, .6, .8, .55)[k % 4], True)
    t = 0.0; k = 0
    while t < d - .02: add(c, clack(r, 1500 * jit(r, .05), .02, .0003, 300, .7, .15, .07, 3), t, .5 if k % 10 else 1, True); k += 1; t += .08 if k % 10 else .18
    [add(g, groan(r, 1.8, r.uniform(18, 26) + 14 * np.sin(np.pi * T(1.8) / 1.8), lattice(r, 52, 18, 1.6)), a, r.uniform(.5, 1), True) for a in (1.1, 5.2)]; hol = lring(lnoise(d, band(30, 500, -.5), r), hollow(r, 1.4)); return lsat(unit(x) * .30 + unit(hol) * .28, 1.4) + unit(c) * .07 + unit(coins(r, d, r.uniform(0, d, 26), 1, True)) * .035 + unit(g) * .10 + unit(lnoise(d, band(900, 4500, -.3), r)) * .02
@sfx('paymaster_step', 6, q=3)
def _(r, i):
    """Nine tonnes on one foot. Boom inside, foot outside, the paving after it, and the money shifting."""
    d = 1.5; h = blow(r, 1.2, join(plate(1.5, 1.5, .05, r, .45, 420, .95, 4000, 30, keep=110), bar(92 * jit(r, .05), r, .6, 900, ratios=DISC) + (.6,)), HUGE, (92, 30, .035, .14), ((0, .0014, 1), (.05, .0016, .45)), .5, 5); return finish(space(mix((h, 1), (inside(r, hitpulse(N(.6), 0, .010), 1.1), .6, .004), (rubble(r, .6, 14, .25, 500, 2600), .24, .01), (coins(r, .8, .05 + r.beta(1, 2.5, 12) * .4), .09), (air(r, .5, .12, 500, 6000, .01), .16, .10)), lane(1.3, 51 + i % 3, 22), .14, 40), 1.6, end=-46, fade=.3)
@sfx('paymaster_servo', 4, q=4)
def _(r, i):
    """Valve gear: steam let into one end of a long cylinder and out of the other."""
    d = r.uniform(.9, 1.4); e = curve(d, (0, 0), (.1, 1), (d * .7, .8), (d, 0)); return finish(space(mix((clack(r, 520 * jit(r), .1, .0008, 120, 1.3, .15, .3, 4), .6), (norm(svf(pink(d, r), 260 + 520 * e, 1.6, 'bp') * e, 0), .6), (norm(unit(hp(white(d, r), 1800)) * e, 0), .14), (creak(r, d, 20, 44, 150 * jit(r, .1), 12, .3), .5), (air(r, .6, .16, 500, 7000, .006), .35, d * .72), (clack(r, 430 * jit(r), .1, .0009, 105, 1.3, .1, .3, 4), .6, d * .86)), lane(1.2, 55, 22), .12, 60), 1.5, end=-46, fade=.25)
@sfx('paymaster_coin_guns', 5, q=2)
def _(r, i):
    """Pressure, not powder: a cough of steam and a token leaving on edge, ringing as it goes. One on each shoulder, twenty milliseconds apart."""
    k = jit(r, .025); s = lambda: shot(r, .35, [(70, .22, 1), (170, .18, 3), (420, .13, 3), (1100, .09, 1), (3000, .055, 0), (8000, .035, -3)], (.6, .0004), (240 * k, 74, .013, .04, 1), (.8, .0035), 2.6, .3); return record(space(mix((s(), 1), (s(), .8, .020), (coin(r, 3000 * k, .16), .26, .002), (coin(r, 3350 * k, .16), .20, .022), (air(r, .16, .03, 1200, 9000, .002), .25, .01)), lane(1.1, 57 + i % 2, 22), .22, 70), (-5, 0, 0, -1, -3, -4, -6, -10, -18), (-20, 4, .002, .06), 1.7, -46, .25, 36)
@sfx('paymaster_stomp', 3, q=3)
def _(r, i):
    """One foreleg, on purpose. The ring that runs out across the square is in the paving, and can be heard going."""
    d = 3.0; h = blow(r, 2.2, join(plate(3, 2, .06, r, 1.0, 400, .95, 4000, 24, keep=170), bar(74 * jit(r), r, 1.2, 700, ratios=DISC) + (.6,)), HUGE, (86, 25, .06, .30), ((0, .001, 1), (.07, .0014, .5)), .8, 6, .15); u = T(1.1) / 1.1; run = norm(svf(brown(1.1, r) + .8 * pink(1.1, r), 1500 * 2 ** (-2.4 * u), .8) * curve(1.1, (0, 0), (.05, 1), (1.1, 0)), 0); return finish(space(mix((h, 1), (inside(r, hitpulse(N(.8), 0, .012), 1.6), .6, .004), (run, .5, .03), (rubble(r, 1.4, 60, .9, 450, 2600), .34, .02), (coins(r, 1.4, .06 + r.beta(1, 2.2, 34) * .9), .12), dur=d), lane(2.0, 59 + i, 22), .2, 30), 1.5, end=-48, fade=.6)
@sfx('paymaster_charge', 1, q=3)
def _(r, i):
    """0.9 s of it winding up: cylinders filling to a shriek, a foot dragged back over stone. The gallop after that is steps, and roars by itself."""
    d = 2.9; u = np.minimum(T(1.0) / .9, 1); f = 180 * 2 ** (2.6 * u ** 1.4); up = norm((unit(svf(white(1.0, r), f * 3, 7, 'bp')) * .7 + unit(ink(r, 1.0, np.ones(N(1.0)), f)) * .5) * u ** 1.3 * curve(1.0, (0, 1), (.93, 1), (1.0, 0)), 0); go = norm(svf(brown(2.0, r) + .5 * pink(2.0, r), 300 + 900 * np.exp(-T(2.0) / .7), .8) * curve(2.0, (0, 0), (.03, 1), (1.2, .7), (2.0, 0)), 0); return finish(space(mix((clack(r, 440, .16, .0009, 104, 1.4, .2, .4, 4), .7), (up, .55), (scrape(r, .7, 200, 2400, None, 30, plate(1.5, 1.5, .05, r, .3, 500)), .45, .15), (chug(r, .8), 1, .90), (blow(r, 1.0, bar(98, r, .8, 900, ratios=DISC), HUGE, (96, 32, .04, .14), ((0, .001, 1),), .4, 4), .8, .90), (go, .5, .9), (norm(sum(fit(np.concatenate([np.zeros(N(.21 * k)), chug(r, .4)]), N(1.8)) * .92 ** k for k in range(7)), 0), .45, 1.05), dur=d), lane(1.8, 62, 22), .16, 40), 1.5, end=-46, fade=.6)
@sfx('paymaster_pillar', 2, q=3)
def _(r, i):
    """Into the arcade. Stone wins, narrowly; the money inside carries on."""
    d = 3.4; h = blow(r, 2.4, join(plate(4, 3.5, .03, r, 1.6, 420, .95, 4500, 24, keep=220, tilt=.1), hollow(r, 1.8) + (.9,)), HUGE, (88, 27, .06, .26), ((0, .001, 1), (.05, .0012, .7), (.20, .0014, .35)), .7, 6, .15); return finish(space(mix((h, 1), (rubble(r, 2.4, 110, 1.7, 300, 2200), .5, .02), (slide(r, 1.3, curve(1.3, (0, 0), (.08, 1), (.5, .5), (1.3, 0))) * .035, 1, .09), (groan(r, 1.6, 36 - 10 * T(1.6), lattice(r, 60, 18, 1.4)), .28, .35), (air(r, 1.6, .5, 400, 6500, .02), .24, .5), dur=d), lane(2.0, 64 + i, 22), .2, 32), 1.5, end=-48, fade=.7)
@sfx('paymaster_seal_break', 3, q=3)
def _(r, i):
    """Four rivets like pistol shots, a bar as thick as a leg letting go of the wall, and the vault heard with the wind in it for the first time."""
    d = 3.2; rv = np.zeros(N(.4)); [add(rv, norm(burst(r, .12, [(500, .05, 0), (1600, .04, 2), (5000, .025, 1)], .0001) + .5 * modal(.12, [2100 * jit(r, .1)], [1], [.05]), 0), t, 1) for t in (0, .034, .061, .11)]; h = blow(r, 2.0, join(bar(131 * jit(r), r, 1.3, 1200, ratios=RAIL), plate(2.4, .7, .05, r, 1.0, 700, .95, 6000, 40, keep=120) + (.8,)), HUGE, (100, 34, .04, .16), ((0, .0006, 1), (.19, .0009, .6), (.36, .001, .3)), .6, 5.5); return finish(space(mix((rv, .8), (h, 1, .115), (inside(r, hitpulse(N(.8), 0, .008), 2.0), .55, .12), (iron(r, 165, 1.2, 1.8), .35, .72), (coins(r, 1.6, .2 + r.beta(1, 2, 46) * 1.1), .15), (air(r, 1.5, .5, 400, 7500, .01), .3, .16), dur=d), lane(2.0, 66 + i, 22), .2, 38), 1.5, end=-48, fade=.7)
@sfx('paymaster_swat', 2, q=4)
def _(r, i): h = blow(r, 1.0, join(plate(1.7, 1.0, .006, r, .8, 700, .95, 6000, 50, keep=120), bar(190 * jit(r), r, .7, 1500, ratios=DISC) + (.7,)), STEEL, (112, 42, .025, .08), ((0, .0007, 1),), .5, 4.5); return finish(space(mix((whoosh(r, .6, 90, 620, .75, 1, 2), .8), (air(r, .5, .12, 500, 6500, .01), .3), (h, 1, .40), (pour(r, .9, curve(.9, (0, 1), (.2, .3), (.9, 0)), 700, 8000), .16, .42)), lane(1.4, 69, 22), .15, 50), 1.5, end=-46, fade=.3)
@sfx('paymaster_climb', 1, q=3)
def _(r, i):
    """Two claws into the edge of the arcade, a haul, two hind legs finding it. It does not sound safe for the arcade."""
    d = 4.6; claw = lambda: mix((blow(r, 1.0, join(plate(1.5, 1.5, .05, r, .4, 420, .95, 4000, 30, keep=90), bar(110 * jit(r), r, .5, 900, ratios=DISC) + (.6,)), HUGE, (94, 32, .035, .12), ((0, .0012, 1),), .5, 4.5), 1), (rubble(r, .9, 34, .6), .4, .01)); return finish(space(mix((claw(), .9), (claw(), 1, .42), (groan(r, 2.0, 18 + 30 * np.sin(np.pi * T(2.0) / 2.0), lattice(r, 46, 20, 1.8)), .55, .6), (sum(fit(np.concatenate([np.zeros(N(.24 * k)), chug(r, .5)]), N(2.4)) * (.7 + .05 * k) for k in range(8)), .50, .7), (creak(r, 1.8, 24, 60, 170, 12, .3), .35, .7), (claw(), .85, 2.65), (claw(), 1, 3.15), (coins(r, 2.4, r.uniform(0, 2.1, 40)), .10, .9), (air(r, 1.0, .3, 400, 7000, .01), .3, 3.3), dur=d), lane(2.0, 70, 22), .17, 35), 1.5, end=-48, fade=.6)
@sfx('paymaster_throw', 2, q=4)
def _(r, i):
    """A hand on the hanger, the grip torn off the cable, and two tonnes on their way."""
    d = 1.8; return finish(space(mix((blow(r, .8, bar(230 * jit(r), r, .4, 1800, ratios=RAIL), STEEL, (120, 48, .02, .05), ((0, .0005, 1), (.04, .0005, .6)), .4, 4), .75), (creak(r, .4, 60, 130, 420, 9, .10), .45, .06), (chug(r, .6), .9, .42), (whoosh(r, .95, 80, 700, .35, .9, 1.7), .95, .40), (norm(ring(hitpulse(N(1.0), 0, .0006), bar(147, r, .9, 2000, ratios=np.arange(1, 9) * 1.)), 0), .25, .42), (pour(r, .8, curve(.8, (0, 0), (.15, 1), (.8, 0)), 900, 8500), .14, .5)), lane(1.5, 72, 22), .15, 45), 1.5, end=-46, fade=.35)
@sfx('paymaster_knee_break', 3, q=3)
def _(r, i):
    """A housing cracks, the oil goes, and a leg that size stops being a leg."""
    d = 3.0; x = punch(boom(r, .9, (150 * jit(r), 42, .03, .11, 1), [(60, .5, 0), (170, .4, 2), (480, .3, 2), (1500, .2, 2), (4800, .12, 0)], .005), BANG, .12, 5); return finish(space(mix((x, 1), (norm(ring(hitpulse(N(1.6), 0, .0006), bar(174 * jit(r), r, 1.2, 1400, ratios=DISC)), 0), .45, .003), (norm(unit(svf(hp(white(1.8, r), 500), 1200 + 6000 * np.exp(-T(1.8) / .5), .7)) * dec(1.8, .5, .01), 0), .42, .02), (creak(r, 1.0, 90, 22, 190, 12, .3), .5, .25), (clatter(r, 1.7, 12, (300, 3200), (.05, .4)), .22, .12), (slab(r, 2.2, 1.6, .03, .8, dur=1.2, pulses=((0, .0014, 1), (.09, .002, .5))), .7, .78), (coins(r, 1.4, .8 + r.beta(1, 2.4, 20) * .4), .10), dur=d), lane(1.9, 74 + i, 22), .2, 38), 1.5, end=-48, fade=.6)
@sfx('paymaster_fall', 1, q=3)
def _(r, i):
    """Off the roof, through the bandstand. The arcade goes at 0.0, the bandstand roof at 1.0, the ground at 1.25."""
    d = 6.2; big = blow(r, 3.6, join(plate(5, 4.5, .03, r, 2.4, 380, .95, 4500, 20, keep=240, tilt=.1), hollow(r, 2.6) + (1,)), HUGE, (80, 23, .09, .42), ((0, .0012, 1), (.13, .0014, .7), (.42, .0016, .4)), .8, 6, .2); return finish(space(mix((groan(r, 1.1, 30 + 40 * T(1.1), lattice(r, 54, 18, 1.2)), .5), (rubble(r, 1.6, 90, 1.2, 300, 2200), .5), (whoosh(r, 1.2, 60, 520, .9, .9, 2), .6, .05), (splinter(r, 1.6, 34, .9), .8, .98), (clatter(r, 1.2, 9, (500, 3000), (.05, .5)), .25, 1.0), (big, 1.1, 1.25), (slide(r, 2.2, curve(2.2, (0, 0), (.05, 1), (.8, .5), (2.2, 0))) * .04, 1, 1.32), (rubble(r, 3.0, 140, 2.4, 260, 2400), .42, 1.3), (air(r, 2.4, .8, 400, 7500, .03), .28, 1.9), dur=d), flats(3.6, 322, 1.2, 3.0, 1.1, 1), .22, 28), 1.4, end=-50, fade=1.2)
@sfx('paymaster_door_off', 1, q=3)
def _(r, i):
    """A round door, three tonnes: two hinges, then it rolls."""
    d = 4.4; hg = lambda f: blow(r, 1.2, bar(f, r, .7, 1700, ratios=RAIL), STEEL, (125, 48, .02, .07), ((0, .0005, 1),), .5, 4.5); roll = np.zeros(N(2.2)); t, g, a = 0.0, .42, 1.0
    while t < 1.9: add(roll, norm(ring(hitpulse(N(.9), 0, .0012), bar(118 * jit(r, .01), r, .8, 1200, ratios=DISC)), 0) + .4 * thump(.9, 90, 40, .02, .06), t, a); t += g; g *= .74; a *= .86; g = max(g, .035)
    return finish(space(mix((creak(r, .5, 30, 100, 220, 12, .25), .6), (hg(212), .8, .42), (hg(188), .9, .62), (blow(r, 1.8, join(plate(2.4, 2.4, .08, r, 1.6, 520, .95, 5000, 30, keep=150), bar(118, r, 1.6, 1100, ratios=DISC) + (.9,)), HUGE, (96, 31, .045, .18), ((0, .0009, 1),), .6, 5.5), 1, 1.02), (roll, .6, 1.5), (slide(r, 1.6, curve(1.6, (0, 0), (.2, 1), (1.6, 0))) * .035, 1, .9), (inside(r, hitpulse(N(1.0), 0, .01), 2.2), .4, .63), dur=d), lane(2.2, 77, 22), .18, 35), 1.5, end=-48, fade=.8)
@sfx('paymaster_payout_loop', 1, loop=True, q=4)
def _(r, i):
    """The drum at full speed: eighteen a second, a wheel, a chute, and every tenth one struck twice."""
    d = 2.0; n = N(d); x = np.zeros(n); p = np.zeros(n)
    for k, t in enumerate(every(d, 1 / 18, r, .02)): add(p, burst(r, .09, [(120, .06, 3), (330, .05, 3), (950, .035, 1), (2800, .025, 0), (7500, .018, -3)], .0004), t, .8 + .2 * (k % 2), True); add(x, coin(r, 3000 * jit(r, .06), .07), t + .004, 1 if k % 10 == 0 else .55, True)
    drum = lring(lnoise(d, band(60, 1400, -.4), r) * (.6 + .4 * np.sin(ptone(np.full(n, 9.0)))), bar(86, r, .3, 900, ratios=DISC)); return lsat(unit(p) * .34 + unit(drum) * .20 + whine(r, d, 118, .004, 2, ((1, 1), (2, .8), (3, .5), (9, .25))) * .05, 2.0) + unit(x) * .12 + unit(slide(r, d, np.full(n, .5), True)) * .05
@sfx('paymaster_beam_charge', 1, q=4)
def _(r, i):
    """The ring lights one lamp at a time and every lamp adds a partial; home at 1.2 s."""
    d = 1.4; u = np.minimum(T(d) / 1.2, 1); e = curve(d, (0, .05), (1.2, 1), (d, 0)); rl = np.zeros(N(d)); [add(rl, relaybox(r, 900 + 70 * k), .12 * k, .4 + .06 * k) for k in range(10)]; return finish(space(mix((ink(r, d, e, 98 * 4 ** (u ** 1.3)), .9), (norm(rl, 0), .3), (norm(unit(svf(pink(d, r), 300 + 1500 * u ** 2, 3, 'bp')) * e ** 1.5, 0), .3)), lane(1.3, 79, 22), .14, 60), 1.6, end=-46, fade=.12)
@sfx('paymaster_beam_loop', 1, loop=True, q=4)
def _(r, i):
    """A deep blue noise: low where Dispatch's was high, with the G and D of the chime grinding against each other in it."""
    d = 3.0; n = N(d); v = sum(np.sin(ptone(f * (1 + .003 * wander(d, 6, r, True)))) * a for f, a in ((49, .7), (98, 1), (146.8, .9), (196, .7), (293.7, .6), (392, .5), (587.3, .3), (784, .22))); g = .75 + .25 * np.sin(ptone(np.full(n, 31.0))); return lsat(unit(v) * g * .40, 2.6) + unit(lnoise(d, band(500, 6000, -.3), r) * g) * .16 + roar(r, d, 45, 900, -.5, .3, (8, 34)) * .18 + unit(sparks(r, d, 60, 1500, 8000, True)) * .05
@sfx('paymaster_dry', 1, q=3)
def _(r, i):
    """Nothing left to pay. The drum runs on empty, slower, the last three coins, a pawl; then steam out of the open door: five seconds are yours."""
    d = 4.2; x = np.zeros(N(2.2)); t, g = 0.0, .056
    while t < 1.95: add(x, clack(r, 980 * jit(r, .04), .05, .0005, 180, 1.1, .15, .14, 3), t, .9 - .25 * t); t += g; g *= 1.085
    ring_ = np.zeros(N(1.6)); tt, gg, a = 0.0, .22, 1.0
    while tt < 1.3: add(ring_, coin(r, 2900, .22), tt, a); tt += gg; gg = max(.018, gg * .83); a *= .92
    dn = 3 * np.exp(-T(2.2) / .9) + .2; return finish(space(mix((x, .8), (norm(sat(np.sin(phase(dn * 60)) + .5 * np.sin(phase(dn * 180)), 2) * dec(2.2, .8), 0), .3), (coin(r, 3300, .2), .3, .5), (coin(r, 3700, .2), .28, .92), (ring_, .30, 1.35), (clack(r, 480, .15, .0008, 112, 1.4, .2, .4, 4), .9, 2.05), (air(r, 2.0, .8, 400, 7500, .05), .20, 2.12), (inside(r, hitpulse(N(.6), 0, .01), 1.4), .35, 2.06), dur=d), lane(1.7, 80, 22), .17, 50), 1.5, end=-48, fade=.8)
@sfx('paymaster_hurt', 4, q=3)
def _(r, i):
    """Hit where it counts: iron, a drum with a dent in it, change."""
    h = blow(r, 1.3, join(plate(2.4, 1.8, .02, r, .8, 700, .95, 6000, 36, keep=140, tilt=.15), hollow(r, 1.0, 74) + (.8,)), (-3, 0, 0, -1, -3, -4, -6, -10, -18), (130, 46, .025, .07), ((0, .0005, 1), (.04, .0006, .4)), .6, 4.5); return finish(space(mix((h, 1), (coins(r, .9, .01 + r.beta(1, 2.4, 18) * .6), .22), (air(r, .5, .12, 700, 8000, .005), .18, .03)), lane(1.5, 82, 22), .16, 45), 1.5, end=-46, fade=.3)
@sfx('paymaster_die', 1, q=3)
def _(r, i):
    """Ten seconds, `paymaster:dying` to `paymaster:dead`. The horn tries its two notes and cannot reach the second. From 1.4 the lamps go out round the ring, one every
    0.42 s, each a step lower. The legs lock at 5.0, 5.7, 6.3 and 6.8; from 6.9 it sinks on its own steam and settles on its belly at 8.3; the counter turns over
    once more; the bolts draw at 9.3 and after that it is `coin_spill_loop`."""
    d = 12.5; b = np.zeros(N(d)); n1 = mono(horns(r, .7, np.array([98, 147, 196, 49.0]), 2.4, .2, .05, 1100, .2)); L2 = 2.6; g = np.array([73.4, 110, 147, 36.7]); u = T(L2) / L2; v = sum(saw(x * 2 ** ((1.0 - 3.6 * u ** 1.4) / 12) * (1 + .012 * wander(L2, 8, r))) for x in g); n2 = norm(sat(svf(v, 900 * np.exp(-u * 1.8) + 120, 1), 1.6) * curve(L2, (0, 0), (.06, 1), (1.4, .7), (L2, 0)), 0); add(b, n1, 0, .55); add(b, n2, .66, .6)
    for k in range(9): t = 1.4 + .42 * k; add(b, relaybox(r, 1250 - 60 * k), t, .45); add(b, ink(r, .36, curve(.36, (0, 1), (.06, .5), (.36, 0)), 392 * 2 ** (-k / 6)), t, .26)
    for k, (t, a) in enumerate(((5.0, .7), (5.7, .75), (6.3, .8), (6.8, .95))): add(b, blow(r, 1.2, bar((138, 124, 116, 98)[k], r, .8, 1200, ratios=DISC), STEEL, (112, 40, .025, .08), ((0, .0007, 1), (.06, .0008, .5)), .4, 4), t, a); add(b, air(r, .8, .2, 400, 6500, .01), t + .05, .22)
    add(b, groan(r, 2.0, 40 - 12 * T(2.0), lattice(r, 48, 20, 1.8)), 4.6, .3); s = 1.6; add(b, norm(svf(pink(s, r) + .5 * white(s, r), 2600 * np.exp(-T(s) / .8) + 300, .7) * curve(s, (0, 0), (.1, 1), (s, .2)), 0), 6.85, .42); add(b, groan(r, 1.5, 24 + 16 * T(1.5), lattice(r, 42, 20, 1.8)), 6.9, .4)
    add(b, blow(r, 3.0, join(plate(5, 4.5, .03, r, 2.0, 360, .95, 4000, 20, keep=220, tilt=.1), hollow(r, 2.6) + (1.1,)), HUGE, (78, 24, .08, .36), ((0, .002, 1), (.16, .002, .4)), .5, 5, .2), 8.3, 1.0); add(b, rubble(r, 1.6, 50, 1.0), 8.32, .26); add(b, coins(r, 1.0, r.beta(1, 2.2, 26) * .7), 8.35, .16); [add(b, clack(r, 1300 - 120 * k, .04, .0004, 260, .8, .15, .1, 3), 8.95 + .13 * k, .28) for k in range(2)]; [add(b, clack(r, 420 - 20 * k, .16, .0009, 104, 1.4, .1, .4, 4), 9.3 + .16 * k, .55) for k in range(3)]; add(b, coins(r, 2.2, .1 + r.beta(2, 1.6, 70) * 1.8), 9.7, .14); add(b, inside(r, hitpulse(N(1.0), 0, .012), 2.4), 9.3, .25)
    return finish(space(b, flats(4.0, 324, 1.1, 3.4, 1.1), .22, 35), 1.35, end=-54, fade=1.6)
@sfx('coin_spill_loop', 1, loop=True, q=4)
def _(r, i):
    """The vault's own weight of scrip finding its level down the steps: a slow bright slide, a few that roll."""
    d = 5.0; n = N(d); e = .55 + .45 * wander(d, 1.4, r, True); x = slide(r, d, e, True); roll = np.zeros(n)
    for t0 in (.6, 2.2, 3.7):
        t, g, a = t0, .13, 1.0
        while t < t0 + .9: add(roll, coin(r, 3100, .18), t % d, a, True); t += g; g = max(.02, g * .87); a *= .92
    return lsat(x * .24 + unit(coins(r, d, r.uniform(0, d, 60), 1, True)) * .10 + unit(roll) * .07 + unit(lring(lnoise(d, band(80, 900, -.5), r) * e, bar(140, r, .2, 1200, ratios=DISC))) * .09, 2.4)
