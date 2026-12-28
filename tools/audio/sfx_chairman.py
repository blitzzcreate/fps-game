"""The Chairman: nine metres of brass and dark wood with nobody in it, and the building is its body. Foreman was diesel, the Auditor struck steel, Dispatch relays and
gongs, the Paymaster iron with money in it. This one is clockwork, leather, timber and air: an escapement you could walk through, message tubes for lungs, and one
bell that means everybody must come and vote. His room has a carpet and a great many curtains, so it answers late, low and briefly."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_yard import RAIL, plank, splinter, chainrun, relaybox, railring
from sfx_town import rubble, iron, creak
from sfx_paymaster import ink
from sfx_office import B5, FS6, atrium, leaves, ream, ding, trembler, carriage, guides
from voicing import STEEL, HUGE, BANG

@lru_cache(None)
def chamber(dur=.9, seed=0, ch=1):
    """The boardroom: forty-four metres of it, but carpet, leather and velvet; what comes back has lost everything above the voice."""
    r = rng('chamber', seed); e = taps(dur, [(t, .34 * .8 ** k, 2600 * .84 ** k, r.uniform(-.9, .9)) for k, t in enumerate((.031, .052, .064, .088, .121, .163)) if t < dur - .03]); d = fit(decay_ir(dur, [(90, dur * .9, .7), (260, dur * .8, 1), (800, dur * .55, .7), (2400, dur * .28, .3), (6500, dur * .12, .1)], r, 2, .015, .012), e.shape[-1]); x = e + .34 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def pipe(r, dur, f, env, breath=.25):
    """A message tube used as an organ pipe: stopped at one end, so it is hollow (odd partials), with more air in it than note."""
    n = N(dur); g = f * (1 + .003 * wander(dur, 4, r)) * (1 - .03 * (1 - np.clip(env, 0, 1))); p = phase(g); return norm((unit(sum(np.sin(p * k + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, .12), (3, .42), (5, .18), (7, .07)))) * .8 + unit(svf(white(dur, r), np.minimum(g * 2, 8000), 6, 'bp')) * breath + unit(svf(white(dur, r), np.minimum(g * 6, 9000), 3, 'bp')) * breath * .4) * env, 0)
def escape(r, v=1.0, k=1.0):
    """One beat of an escapement as tall as a door: the pallet, the wheel behind it, the case it stands in."""
    return norm(mix((clack(r, 760 * k * jit(r, .02), .10, .0008, 142 * k, 1.3, .12, .5, 4), 1), (norm(ring(hitpulse(N(.7), 0, .0014), bar(196 * k, r, .4, 1300, ratios=DISC[:7])), 0), .45), (clack(r, 1500 * k, .04, .0004, 260 * k, .8, .15, .12, 3), .35, .055), dur=.8), 0) * v
def geartrain(r, dur, sp, loop=False):
    """Brass wheels in oil, speed given as a curve in teeth per second."""
    n = N(dur); sp = A(np.broadcast_to(sp, n)); p = ptone(sp) if loop else phase(sp); m = sum(np.sin(p * k + .8 * np.sin(p * k / 7)) * a for k, a in ((1, 1), (.375, .7), (2.0, .4), (3.2 if not loop else 3, .25))); tick = np.zeros(n); c = p / (2 * np.pi) / 9; i = np.nonzero(np.diff(np.floor(c)) > 0)[0]; tk = clack(r, 1900, .02, .0003, 330, .6, .2, .05, 3); [add(tick, tk, j / SR, r.uniform(.5, 1), loop) for j in i]; return unit(m) * .6 + unit(tick) * .6 if len(i) else unit(m) * .6
def oak(r, dur=.6, f=92): return norm(mix((plank(r, dur, f, .16, .004), 1), (norm(ring(hitpulse(N(dur), 0, .004), box_modes(r, f * .66, .2)), 0), .8)), 0)

@sfx('chairman_horn', 2, q=3)
def _(r, i):
    """A division bell. Every bell in the building at once, on one note, insisting; and underneath, for size, the tubes breathing out a low B and its fifth."""
    d = 5.0; k = (1, 2 ** (-2 / 12))[i]; x = np.zeros((2, N(d)))
    for f, p, t, g, rt in ((FS6 / 2, 0, 0, 1, 15.5), (FS6 / 2 * 1.004, -.7, .03, .7, 17), (FS6 * 1.001, .7, .06, .38, 18.5), (FS6 / 4, .2, .02, .5, 12)): add(x, stereo(trembler(r, f * k, 2.9, rt, 1.8, 1.1), p), t, g)
    e = curve(4.2, (0, 0), (.25, 1), (2.9, .9), (4.2, 0)); add(x, stereo(mix((pipe(r, 4.2, 61.7 * k, e), 1), (pipe(r, 4.2, 92.5 * k, e), .8), (pipe(r, 4.2, 123.5 * k, e, .3), .6)), 0), .02, .9); add(x, stereo(oak(r, .8), 0), 0, .5); return finish(space(x, atrium(2.8, 60, 40, 2, .5), .26, 60), 1.5, end=-50, fade=1.2)
@sfx('chairman_loop', 1, loop=True, q=4)
def _(r, i):
    """In the chair. Tick and tock, a second each, out of a case the size of a cottage; the governor turning; leather and air: something breathing in the tubes that has no lungs."""
    d = 8.0; n = N(d); x = np.zeros(n)
    for k in range(8): add(x, escape(r, 1, (1, .89)[k % 2]), .01 + k, 1, True)
    br = np.zeros(n)
    for t in (.4, 4.4): L = 3.0; e = np.sin(np.pi * T(L) / L) ** 1.6; add(br, pipe(r, L, 61.7 if t < 1 else 58.3, e, .8), t, 1, True)
    lt = np.zeros(n); [add(lt, creak(r, 1.1, 10, 20, 240 * jit(r, .1), 9, .12), t, r.uniform(.5, 1), True) for t in (2.1, 6.6)]; g = geartrain(r, d, np.full(n, 58.0), True); return lsat(unit(x) * .24 + unit(br) * .22, 1.5) + unit(g) * .06 + unit(lt) * .05 + unit(lnoise(d, band(70, 700, -.6), r)) * .07
@sfx('chairman_servo', 4, q=4)
def _(r, i):
    """A hand travelling along its ceiling rail: trolley, chain, oak and brass, a wrist turning at the end of it."""
    d = r.uniform(1.0, 1.4); e = curve(d, (0, 0), (.12, 1), (d * .72, .85), (d, 0)); return finish(space(mix((norm(geartrain(r, d, 90 + 130 * e) * e, 0), .5), (norm(guides(r, d, .15 + .8 * e) * e, 0), .6), (creak(r, d, 16, 38, 168 * jit(r, .1), 12, .26), .45), (norm(chainrun(r, d, 9, (900, 2200), .05), 0), .16), (clack(r, 560 * jit(r), .12, .0009, 128, 1.3, .12, .3, 4), .5), (oak(r, .5, 104 * jit(r)), .55, d * .8)), chamber(.9, 1), .20, 60), 1.5, end=-46, fade=.25)
@sfx('chairman_drawer', 3, q=3)
def _(r, i):
    """A filing drawer two metres high, out of the wall in a third of a second and against its stop. Everything filed under it goes on a little further."""
    d = 2.4; roll = norm(guides(r, .36, 1 + 4 * T(.36)) * curve(.36, (0, .3), (.33, 1), (.36, .6)), 0); h = blow(r, 1.5, join(plate(3, 2, .008, r, .7, 520, .95, 5500, 30, keep=170, tilt=.1), bar(142 * jit(r), r, .5, 1400, ratios=RAIL) + (.7,)), HUGE, (104, 34, .035, .12), ((0, .0008, 1), (.05, .001, .5)), .7, 5.5); return finish(space(mix((clack(r, 820 * jit(r), .08, .0004, 180, 1.1, .3, .25, 4), .55), (roll, .75, .005), (whoosh(r, .5, 160, 1500, .7, 1, 2), .5, .0), (h, 1, .33), (ream(r, .8, .8), .6, .36), (leaves(r, 1.4, curve(1.4, (0, 1), (1.4, 0)), 44), .20, .40), dur=d), chamber(1.1, 2), .22, 45), 1.6, end=-48, fade=.4)
@sfx('chairman_bay', 3, q=3)
def _(r, i):
    """Twenty-eight square metres of floor, on four jacks: stone past stone, screws turning, a carpet that was fitted once."""
    d = 1.8; e = curve(d, (0, 0), (.06, 1), (1.05, .85), (1.35, .1), (d, 0)); gr = norm(ring(bp(white(d, r), 60, 2200) * e * (.5 + .5 * np.abs(wander(d, 40, r))), (np.array([54, 81, 127, 190, 288, 430.]) * jit(r, .05), np.array([1, .9, .8, .6, .4, .3]), np.array([.2, .2, .16, .12, .1, .07]))), 0); return finish(space(mix((thump(.5, 84, 38, .03, .11), .8), (gr, 1), (norm(geartrain(r, d, 60 + 90 * e) * e, 0), .28), (norm(crunch(r, d, 900 * e, 500, 4500, .5), 0), .25), (rubble(r, 1.5, 34, 1.2, 380, 2400), .28, .05), (cloth(r, .6, 200, 2200, 16), .2, .1), (thump(.6, 72, 34, .04, .14), 1, 1.12), (slab(r, 2.4, 2.4, .08, .3, dur=.7), .5, 1.12)), chamber(1.1, 4), .18, 36), 1.6, end=-46, fade=.35)
@sfx('chairman_canister', 4, q=3)
def _(r, i):
    """Out of the tube and on to the carpet: a cough of air, glass, and a pint of ink arriving in a circle."""
    d = 1.5; gl = np.zeros(N(.8)); [add(gl, modal(.2, r.uniform(2400, 7800) * np.array([1, 1.62, 2.41]), [1, .5, .3], r.uniform(.02, .09)), t, r.uniform(.2, .8)) for t in r.exponential(.07, 22) if t < .55]; wet = np.zeros(N(.7)); [add(wet, norm(svf(white(.09, r), r.uniform(500, 1700) * 2 ** (-1.2 * T(.09) / .09), 2.5, 'bp') * dec(.09, .018, .002), 0), t, r.uniform(.3, 1)) for t in r.exponential(.09, 14) if t < .55]
    return finish(space(mix((punch(boom(r, .6, (190 * jit(r), 58, .016, .055, 1), [(110, .24, 1), (300, .19, 2), (850, .13, 1), (2600, .08, 0), (7500, .05, -3)], .004), (-3, 0, 0, -1, -3, -5, -7, -11, -19), .08, 4), 1), (norm(gl, 0), .38, .006), (norm(wet, 0), .55, .02), (air(r, .5, .12, 400, 6000, .004), .3), (norm(sizzle_(r, .7), 0), .2, .05)), chamber(.9, 6), .18, 55), 1.6, end=-46, fade=.25)
def sizzle_(r, d): return unit(svf(hp(white(d, r), 900), 3800 * np.exp(-T(d) / .4) + 700, .8)) * dec(d, .2, .02)
@sfx('chairman_press', 3, q=3)
def _(r, i):
    """The company seal, by hand, once, on the floor. Then it is stuck, and complains."""
    d = 3.0; h = blow(r, 2.2, join(plate(2, 2, .12, r, .9, 460, .95, 4500, 24, keep=150), bar(98 * jit(r), r, 1.1, 900, ratios=DISC) + (.7,)), HUGE, (88, 26, .055, .27), ((0, .001, 1), (.06, .0013, .5)), .75, 6, .15); return finish(space(mix((h, 1), (ding(r, B5 / 4, 1.6, 2.0, .001), .22, .005), (rubble(r, 1.2, 40, .7, 420, 2600), .30, .02), (norm(geartrain(r, .9, 260 * np.exp(-T(.9) / .3) + 20) * dec(.9, .35), 0), .16, .04), (creak(r, 1.1, 50, 16, 150, 12, .28), .30, .6), dur=d), chamber(1.3, 8), .22, 34), 1.5, end=-48, fade=.6)
@sfx('chairman_pen', 2, q=4)
def _(r, i):
    """A nib as long as a man, drawn across a whole floor in one stroke. It catches twice."""
    d = 1.9; e = curve(d, (0, 0), (.08, 1), (1.15, .9), (1.45, 0), (d, 0)); u = T(d) / d; m = (np.array([880, 1310, 2060, 3150, 4700.]) * jit(r, .04), np.array([1, .8, .6, .4, .25]), np.array([.12, .1, .07, .05, .03])); sc = norm(ring(bp(white(d, r), 900, 9000) * e * (.35 + .65 * np.abs(np.sin(phase(np.full(N(d), 43.0) * (1 + .4 * wander(d, 6, r)))))), m), 0); sq = norm(bowed((.5 + .5 * u) * e + .02, 240 * e, (np.array([587, 988, 1480, 2350.]) * jit(r, .03), np.array([1, .8, .5, .3]), np.array([.2, .16, .1, .07])), r, 4, .3), 0); ct = np.zeros(N(d)); [add(ct, clack(r, 1900 * jit(r), .06, .0004, 310, .8, .4, .18, 4), t, .8) for t in (.42, .88)]
    return finish(space(mix((clack(r, 1250 * jit(r), .1, .0004, 230, 1, .3, .25, 4), .6), (sc, .7), (sq, .20), (ct, .4), (whoosh(r, 1.5, 130, 1100, .55, 1, 1.6), .9), (norm(ring(white(d, r) * e, bar(74, r, .3, 600, ratios=np.arange(1, 8) * 1.)), 0), .35)), chamber(1.0, 10), .18, 70), 1.5, end=-46, fade=.3)
@sfx('chairman_lock', 2, q=3)
def _(r, i):
    """A key, twice round, and the bolt: a brake plate that will not be available to members."""
    d = 1.3; tm = np.zeros(N(.6)); [add(tm, clack(r, 1700 * jit(r, .06), .035, .0003, 290, .8, .25, .1, 3), t, g) for t, g in ((0, .6), (.055, .8), (.11, .5), (.21, .7), (.27, 1))]; return finish(space(mix((tm, .75), (scrape(r, .3, 900, 5200, None, 60, bar(1300, r, .05)), .18, .02), (blow(r, .8, bar(262 * jit(r), r, .3, 1900, ratios=RAIL), STEEL, (125, 58, .016, .05), ((0, .0006, 1), (.03, .0007, .5)), .4, 4.5), 1, .40), (oak(r, .5, 120), .4, .405), (relaybox(r, 1400), .3, .52)), atrium(1.4, 62), .12, 80), 1.5, end=-46, fade=.3)
@sfx('chairman_governor_break', 2, q=3)
def _(r, i):
    """A governor resigns. The glass goes; for half a second the balls fly out and the whole train races with nothing to hold it; then the spindle, and brass rolling in every
    direction, for longer than is dignified."""
    d = 4.2; rc = .75; sp = 180 * 2 ** (2.6 * (T(rc) / rc) ** 1.2); run = norm(geartrain(r, rc, sp) * curve(rc, (0, .4), (rc - .02, 1), (rc, 0)), 0); wh = norm(np.sin(phase(sp * 2)) * curve(rc, (0, 0), (rc - .02, 1), (rc, 0)) + .4 * np.sin(phase(sp * 3.01)) * (T(rc) / rc), 0); gl = np.zeros(N(1.2)); [add(gl, modal(.3, r.uniform(2100, 8200) * np.array([1, 1.62, 2.41]), [1, .5, .3], r.uniform(.03, .14)), t, r.uniform(.2, .8)) for t in r.exponential(.11, 46) if t < .85]; balls = np.zeros(N(2.6))
    for k in range(3):
        t, g, a = .02 + .05 * k, .30 * jit(r, .2), 1.0; f = (392, 440, 370)[k]
        while t < 2.3 and a > .03: add(balls, norm(ring(hitpulse(N(.35), 0, .0006), (f * np.array([1, 2.03, 3.4, 5.1]), np.array([1, .7, .5, .3]), np.array([.16, .12, .07, .04]))), 0) + .4 * thump(.35, 120, 70, .01, .03), t, a); t += g; g = max(.028, g * .80); a *= .84
    h = blow(r, 1.8, join(bar(208 * jit(r), r, 1.0, 1800, ratios=DISC), plate(1.4, 1.4, .02, r, .8, 700, .95, 6500, 40, keep=120) + (.7,)), HUGE, (104, 34, .04, .15), ((0, .0007, 1), (.09, .0009, .5)), .7, 5.5); return finish(space(mix((h, .6), (norm(lp(gl, 7000), 0), .24, .005), (run, .26, .05), (wh, .12, .05), (h, 1.1, .80), (clatter(r, 1.6, 12, (900, 4800), (.03, .25)), .22, .84), (balls, .45, .95), (ding(r, B5 / 2, 1.8, 2.2), .22, .80), dur=d), chamber(1.4, 12), .20, 38), 1.55, end=-50, fade=.8)
@sfx('chairman_housing_break', 3, q=3)
def _(r, i):
    """A wrist: brass casing, oak frame, one tendon of steel cable."""
    d = 2.6; x = punch(boom(r, .8, (165 * jit(r), 46, .026, .09, 1), [(64, .44, 0), (180, .36, 2), (500, .27, 2), (1500, .18, 2), (4800, .11, 0)], .005), BANG, .12, 5); tw = norm(sum(np.sin(phase(147 * k * 2 ** (-1.3 * np.minimum(T(1.3) / 1.0, 1) ** .7))) * a * np.exp(-T(1.3) * (1.6 + .5 * k)) for k, a in ((1, 1), (2, .8), (3, .6), (5, .35))), 0); return finish(space(mix((x, 1), (norm(ring(hitpulse(N(1.4), 0, .0005), bar(248 * jit(r), r, 1.0, 1700, ratios=DISC)), 0), .45, .003), (splinter(r, .9, 18, .4), .55, .01), (tw, .35, .03), (clatter(r, 1.5, 12, (600, 4200), (.03, .3)), .24, .10), (norm(geartrain(r, 1.1, 420 * np.exp(-T(1.1) / .35) + 12) * dec(1.1, .4), 0), .28, .06), dur=d), chamber(1.2, 14), .20, 40), 1.55, end=-48, fade=.5)
@sfx('chairman_hands_dead', 1, q=3)
def _(r, i):
    """Both of them, one after the other: the drive goes out, four metres of arm fall the length of their chains and swing there, knocking on the panelling, a little less each time."""
    d = 6.0; x = np.zeros((2, N(d)))
    for k, (t0, p) in enumerate(((0, -.6), (.55, .6))):
        L = 1.0; add(x, stereo(norm(geartrain(r, L, 300 * np.exp(-T(L) / .3) + 14) * dec(L, .4), 0), p), t0, .35); add(x, stereo(norm(chainrun(r, .5, 16, (700, 1900), .06), 0), p), t0 + .1, .4); add(x, stereo(blow(r, 1.6, join(plate(2.4, .8, .03, r, .8, 600, .95, 5000, 34, keep=120), bar((124, 112)[k], r, .7, 1200, ratios=DISC) + (.7,)), HUGE, (98, 32, .04, .15), ((0, .001, 1), (.07, .0013, .4)), .6, 5.2), p), t0 + .42, 1)
        for j, (t, a) in enumerate(((1.35, .6), (2.45, .42), (3.5, .28), (4.5, .16))): add(x, stereo(oak(r, .5, 98 - 6 * k), p), t0 + t, a); add(x, stereo(creak(r, .7, 9, 17, (188, 171)[k], 11, .22), p), t0 + t - .55, a * .7)
    return finish(space(x, chamber(1.5, 16, 2), .22, 38), 1.45, end=-50, fade=.9)
@sfx('chairman_open', 1, q=3)
def _(r, i):
    """The back of the chair, which has never been opened: four bolts, eleven hinges, dust, and behind it a wheel that has been turning all this time, coming up to a fifth."""
    d = 4.6; b = np.zeros(N(d)); [add(b, blow(r, .7, bar(240 - 14 * k, r, .3, 1800, ratios=RAIL), STEEL, (120, 52, .018, .05), ((0, .0006, 1),), .4, 4), .16 * k, .6 + .08 * k) for k in range(4)]; e = curve(2.8, (0, 0), (.9, .5), (2.0, 1), (2.8, 0)); u = np.minimum(T(3.4) / 2.2, 1); f = 61.7 * 2 ** (1 * u ** .8); ton = norm(sum(np.sin(phase(f * k * (1 + .002 * wander(3.4, 5, r))) + r.uniform(0, 6)) * a for k, a in ((1, .8), (2, 1), (3, .9), (4.01, .5), (6.02, .45), (8, .2))) * curve(3.4, (0, 0), (2.0, 1), (2.9, .8), (3.4, 0)), 0)
    return finish(space(mix((b, .9), (creak(r, 2.0, 10, 36, 132, 14, .34), .7, .62), (norm(ring(bp(white(2.2, r), 50, 1500) * curve(2.2, (0, 0), (.3, 1), (2.2, 0)), box_modes(r, 62, .3)), 0), .4, .6), (norm(geartrain(r, 3.4, 40 + 170 * u), 0) * curve(3.4, (0, 0), (2, 1), (3.4, 0)), .22, .9), (ton, .45, .95), (norm(svf(pink(2.8, r), 260 + 1900 * e, 1.2, 'bp') * e, 0), .35, .8), (oak(r, .8, 84), .9, 2.62), (ding(r, FS6 / 2, 2.0, 1.9), .16, 2.64), dur=d), chamber(1.6, 18), .22, 40), 1.5, end=-50, fade=.8)
@sfx('chairman_beam_charge', 1, q=4)
def _(r, i):
    """The ring in the headrest, lamp by lamp, round to the top at 1.2 s."""
    d = 1.4; u = np.minimum(T(d) / 1.2, 1); e = curve(d, (0, .05), (1.2, 1), (d, 0)); rl = np.zeros(N(d)); [add(rl, relaybox(r, 1100 + 60 * k), .10 * k, .4 + .05 * k) for k in range(12)]; return finish(space(mix((ink(r, d, e, 123.5 * 4 ** (u ** 1.2)), .8), (pipe(r, d, 123.5 * 2 ** (1.585 * u ** 1.4), e, .5), .5), (norm(rl, 0), .3)), chamber(.9, 20), .16, 70), 1.55, end=-46, fade=.12)
@sfx('chairman_beam_loop', 1, loop=True, q=4)
def _(r, i):
    """The Paymaster's lamp was a grind. This is a reading lamp with a building's worth of current in it: B and F sharp, steady, with a paper edge that burns."""
    d = 3.0; n = N(d); v = sum(np.sin(ptone(f * (1 + .002 * wander(d, 5, r, True)))) * a for f, a in ((61.7, .6), (123.5, 1), (185, .9), (247, .7), (370, .6), (494, .5), (740, .35), (988, .25))); g = .8 + .2 * np.sin(ptone(np.full(n, 24.0))); return lsat(unit(v) * g * .38, 2.4) + unit(lnoise(d, band(700, 7500, -.2), r) * g) * .15 + unit(lnoise(d, band(60, 700, -.5), r) * (.7 + .3 * wander(d, 11, r, True))) * .16 + unit(sparks(r, d, 110, 1800, 8500, True)) * .05
@sfx('chairman_out_of_order', 1, q=3)
def _(r, i):
    """Order, order. The gears clash and lock, the record is pulled out from under the needle, a bell is struck twice by somebody who has lost his place, and the great clock
    runs on by itself, slower and slower: that is five seconds, and they are yours."""
    d = 5.6; jam = np.zeros(N(.8)); t, g = 0, .020
    while t < .62: add(jam, clack(r, 1300 * jit(r, .2), .05, .0004, 260, 1, .3, .12, 4), t, 1 - .5 * t); t += g; g *= 1.09
    L = .55; u = T(L) / L; scr = norm(svf(white(L, r), 700 + 3600 * np.abs(np.sin(np.pi * (u * 1.6) ** 1.4)), 2.2, 'bp') * np.sin(np.pi * u) ** .5, 0); dn = np.exp(-T(3.6) / 1.5); run = norm(geartrain(r, 3.6, 150 * dn + 6) * (.25 + .75 * dn), 0); tk = np.zeros(N(4.4)); tt, gg, k = 0, .30, 0
    while tt < 3.7: add(tk, escape(r, 1 - .13 * tt, (1, .89)[k % 2] * (1 - .02 * tt)), tt, 1); tt += gg; gg *= 1.17; k += 1
    return finish(space(mix((blow(r, 1.2, bar(150, r, .7, 1500, ratios=DISC), HUGE, (108, 38, .03, .10), ((0, .0008, 1), (.04, .0009, .6)), .6, 5), .9), (jam, .6, .02), (scr, .20, .30), (norm(sat(pipe(r, 1.7, 92.5 * 2 ** (-1.2 * (T(1.7) / 1.7) ** 1.3), curve(1.7, (0, 0), (.03, 1), (1.7, 0)), .4), 1.6), 0), .45, .12), (ding(r, B5, 1.5, 2.0), .30, .82), (ding(r, B5 * .944, 1.5, 2.0), .26, 1.18), (run, .26, .7), (tk, .55, 1.1), dur=d), chamber(1.4, 22), .20, 42), 1.5, end=-48, fade=.9)
@sfx('chairman_hurt', 4, q=3)
def _(r, i):
    """Struck: brass, oak, a stack of minutes. It does not cry out. It loses a tooth."""
    h = blow(r, 1.2, join(bar(276 * jit(r, .06), r, .7, 2200, ratios=DISC), plate(1.6, 1.2, .018, r, .5, 800, .95, 7000, 45, keep=110) + (.7,), box_modes(r, 88, .16) + (.8,)), (-3, 0, 0, -1, -2, -3, -5, -9, -17), (132, 50, .022, .06), ((0, .0005, 1), (.04, .0006, .4)), .55, 4.5); return finish(space(mix((h, 1), (oak(r, .5, 112 * jit(r, .06)), .45), (norm(geartrain(r, .5, 380 * np.exp(-T(.5) / .15) + 30) * dec(.5, .15), 0), .25, .02), (clatter(r, .7, 4, (1800, 5200), (.03, .12)), .16, .08), (leaves(r, .7, curve(.7, (0, 1), (.7, 0)), 36), .10, .03)), chamber(1.0, 24), .18, 50), 1.5, end=-46, fade=.25)
@sfx('chairman_die', 1, q=3)
def _(r, i):
    """Ten seconds, `chairman:dying` to `chairman:dead`, cut to src/chairman/finale.js. The division bell tries, and its hammer slows until it can be counted; from 1.4 the lamps go out
    round the ring, a quarter of a second and one step lower each; at the sixth, 2.65, the clockwork stops and every clock in the building with it (`clocks_stop` says so). After
    that nothing in here ticks. The tubes breathe out what is left in them until 6.3; at 6.6 the chair leans back in itself; at 8.3 it settles, and the bell is touched once."""
    d = 12.5; b = np.zeros(N(d)); at, g = 0.0, .058; m = (FS6 / 2 * np.array([1, 1.006, 2.02, 2.41, 3.36]), np.array([1, .8, .3, .5, .25]), np.array([1.2, 1.1, .7, .5, .35])); f = np.zeros(N(5.0)); q = []
    while at < 2.6: add(f, hitpulse(N(.01), 0, .0003, 1 - .2 * at), at); q.append(at); at += g; g *= 1.11
    add(b, warp(norm(ring(f, m), 0), np.cumsum(1 - .16 * np.clip(T(5.0) / 4.5, 0, 1) ** 1.5)[:N(4.9)]), 0, .42); [add(b, clack(r, 2100, .015, .0002, 400, .5, .2, .05, 2), t, .12) for t in q]
    e = curve(6.6, (0, 0), (.08, 1), (2.4, .8), (4.4, .45), (6.6, 0)); [add(b, pipe(r, 6.6, x * 2 ** (-1.2 * np.clip(T(6.6) / 6.6, 0, 1) ** 1.4), e, .5), 0, a) for x, a in ((61.7, .55), (92.5, .42), (123.5, .22))]
    for k in range(12): t = 1.4 + .25 * k; add(b, relaybox(r, 1300 - 50 * k), t, .4); add(b, ink(r, .30, curve(.30, (0, 1), (.05, .5), (.30, 0)), 494 * 2 ** (-k / 6)), t, .20)
    add(b, norm(geartrain(r, 2.75, 190 * np.exp(-T(2.75) / 1.6) + 8), 0) * curve(2.75, (0, 1), (2.60, .7), (2.66, 0), (2.75, 0)), 0, .24); add(b, clack(r, 640, .2, .0009, 126, 1.5, .2, .5, 4), 2.65, .6); add(b, iron(r, 142, 1.2, 1.8, .0018), 2.655, .3)
    for k, t in enumerate((4.45, 4.85, 5.1, 5.6, 5.95, 6.25)): add(b, mix((air(r, .4, .08, 400, 4500, .015), .7), (thump(.25, 180, 84, .012, .03), .8, .05)), t, .40 - .05 * k)
    add(b, groan(r, 1.9, 24 - 6 * T(1.9), lattice(r, 52, 20, 1.6)), 6.45, .42); add(b, creak(r, 1.6, 18, 8, 118, 13, .34), 6.55, .45); add(b, oak(r, 1.0, 74), 8.3, .75); add(b, thump(1.4, 62, 31, .06, .3), 8.3, .85); add(b, norm(chainrun(r, .8, 7, (900, 2000), .05), 0), 8.42, .13); add(b, leaves(r, 1.6, curve(1.6, (0, 1), (1.6, 0)), 26), 8.35, .10); add(b, ding(r, FS6 / 2, 2.6, 2.8, .0015), 8.34, .14)
    return finish(space(b, chamber(1.8, 26), .24, 40), 1.4, end=-54, fade=1.6)
@sfx('gavel', 1, q=2)
def _(r, i):
    """A very small hammer. Boxwood on a block of oak, once, in a room where nothing else is running; the room is given all the time it wants."""
    d = 4.0; f = np.array([410, 655, 1010, 1580, 2440.]); k = lambda t, a, s: norm(ring(hitpulse(N(.5), 0, .0005), (f * s, np.array([1, .8, .6, .4, .25]), np.array([.075, .055, .04, .026, .016]))), 0) * a; dry = mix((k(0, 1, 1), 1), (thump(.3, 172, 96, .010, .034), .8), (norm(ring(hitpulse(N(.6), 0, .002), (np.array([88, 131, 204.]), np.array([1, .7, .4]), np.array([.24, .18, .12]))), 0), .55), (norm(hp(white(.006, r), 2500) * dec(.006, .001, .00005), 0), .3), dur=d); return finish(space(dry, atrium(3.2, 64, 44, 2, .7), .24, 120), 1.2, end=-60, fade=1.6)
