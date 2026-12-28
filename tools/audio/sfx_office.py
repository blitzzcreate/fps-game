"""Head Office: the first interior. Marble, board-marked concrete, oiled wood, brass and forty years of paper, with nobody in it and all of it running.
The trains were steel under wind, the yard gravel under a sky, the town plaster and salt; this is one very large, very tidy room after another, and every sound
in it is heard twice: once where it is and once on the far wall. What is heavy here hangs on a rope; what is light goes through a tube. Everything keeps time."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot, struck
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, slab, groan, lattice
from sfx_yard import RAIL, plank, splinter, chainrun, relaybox, railring
from sfx_town import rubble, iron, creak
from voicing import STEEL, HUGE, BANG

B5, FS6 = 987.77, 1479.98  # the brake plates are a B, the bells an F sharp: the chapter stands on that fifth and does not come home until the gavel

@lru_cache(None)
def atrium(dur=1.8, seed=0, w=30.0, ch=1, wash=.42):
    """A hall thirty metres wide and four storeys high: a few hard, bright reflections with air between them, then a long even tail that keeps its treble."""
    r = rng('atrium', seed); t0 = w / 686; L = [(t, .5 * .84 ** k, 9500 * .91 ** k, r.uniform(-.9, .9)) for k in range(1, 15) for t in [t0 * k ** 1.12 * r.uniform(.94, 1.06)] if t < dur - .03]
    e = taps(dur, L); d = decay_ir(dur, [(110, dur * .75, .5), (320, dur * .95, .8), (1000, dur * .95, 1), (3000, dur * .7, .8), (8000, dur * .35, .45)], r, 2, .02, .03); d = fit(d, e.shape[-1]); x = e + d * wash / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def leaves(r, dur, env, n=40):
    """Sheets of paper in the air or being gone through: soft noise torn into flutters, each leaf with its own rate, and the snap of the stiff ones."""
    x = np.zeros(N(dur)); at = scatter(dur, n * np.broadcast_to(env, N(dur)), r) / SR
    for t in at: L = r.uniform(.05, .22); f = r.uniform(16, 60); z = bp(white(L, r), r.uniform(700, 1800), r.uniform(4500, 9000)) * np.abs(np.sin(phase(np.full(N(L), f)) + r.uniform(0, 3))) ** 1.6 * np.sin(np.pi * T(L) / L) ** .6; add(x, z, t, r.lognormal(-.7, .5)); r.random() < .3 and add(x, hp(white(.006, r), 1800) * dec(.006, .0012, .0001), t, r.uniform(.5, 1.4))
    return norm(x, 0)
def ream(r, w=1.0, dur=.5):
    """A thick block of paper hit flat: a deep, short, airy slap. No ring in it anywhere."""
    return norm(mix((thump(dur, 118 * w, 58 * w, .014, .05), 1), (burst(r, min(dur, .25), [(140, .11, 3), (380, .08, 2), (1000, .05, 0), (2900, .035, -3), (7500, .025, -7)], .0012), .9)), 0)
def ding(r, f, t=1.4, dur=2.0, hard=.0002):
    """A small cast bell with a proper mouth on it."""
    return norm(ring(hitpulse(N(dur), 0, hard), (f * np.array([1, 1.004, 2.41, 2.43, 4.28, 6.4]), np.array([1, .75, .45, .35, .22, .10]), t * np.array([1, .9, .45, .42, .18, .09]))), 0)
def trembler(r, f, dur, rate_=17.0, tail_=.8, t=.5):
    """An electric bell: an armature that hits it seventeen times a second for as long as somebody insists."""
    n = N(dur + tail_); x = np.zeros(n); at = 0.0
    while at < dur: add(x, hitpulse(N(.01), 0, .00025, r.uniform(.75, 1)), at); at += jit(r, .05) / rate_
    m = (f * np.array([1, 1.006, 2.02, 2.41, 3.36, 4.28]), np.array([1, .8, .3, .5, .25, .25]), t * np.array([1, .9, .6, .45, .3, .2])); y = norm(ring(x, m), 0); k = np.zeros(n); at = 0.0
    while at < dur: add(k, clack(r, 2300 * jit(r, .05), .015, .0002, 420, .4, .2, .05, 2), at, r.uniform(.6, 1)); at += 1 / rate_
    return norm(y + .16 * k, 0)
def key(r, k=1.0):
    """One key of a heavy typewriter: the lever, the slug on the platen, the carriage moving on by one."""
    return norm(mix((clack(r, 2500 * k * jit(r, .06), .016, .0002, 420 * k, .8, .3, .09, 3), 1), (plank(r, .09, 520 * k * jit(r, .05), .02, .0004), .7, .002), (relaybox(r, 3100 * k), .3, .021)), 0)
def carriage(r, bell=True):
    """End of the line: the bell, then the whole thing thrown back to the right."""
    d = .75; z = np.zeros(N(d)); t, g = .16, .0125
    while t < .50: add(z, clack(r, 2900 * jit(r, .05), .008, .0002, 500, .4, .2, .03, 2), t, .6); t += g; g *= .985
    return norm(mix((ding(r, FS6 * 1.5, .5, .7), .55 if bell else 0), (z, .5), (clack(r, 1100 * jit(r), .05, .0005, 210, 1.1, .2, .2, 3), 1, .51), dur=d), 0)
def guides(r, dur, v, loop=False):
    """Steel shoes on greased rails: rumble, rub and the rail joints, all following one speed curve (1 = service speed)."""
    n = N(dur); v = A(np.broadcast_to(v, n)); rum = (lnoise(dur, band(35, 420, -.5), r) if loop else bp(brown(dur, r), 35, 420)); rub = (lnoise(dur, band(300, 3800, -.3), r) if loop else bp(pink(dur, r), 300, 3800)); m = bar(212, r, .3, 1400, ratios=RAIL); body = (lring if loop else ring)(rub * .3, m); return unit(rum) * v ** .7 * .55 + unit(rub) * (.65 + .35 * np.sin(ptone(9.0 * v) if loop else phase(9.0 * v))) * v * .28 + unit(body) * v * .35

# ── Hoists ───────────────────────────────────────────────────────────────────
@sfx('hoist_motor_loop', 1, loop=True, q=4)
def _(r, i):
    """At the head of the shaft: a slow, well kept motor, a worm in an oil bath, six ropes over a sheave the height of a man. It has not been switched off since it was built."""
    d = 6.0; n = N(d); mt = whine(r, d, 98, .003, 1.2, ((.5, .6), (1, 1), (2, .7), (3, .3), (4, .35), (6, .15))); worm = whine(r, d, 412, .006, 2.5, ((1, 1), (1.5, .3), (2, .35), (3, .12))) * (.8 + .2 * np.sin(ptone(np.full(n, 6.0)))); w = np.zeros(n)
    for k, t in enumerate(every(d, .5, r, .015)): add(w, clack(r, (470, 520)[k % 2] * jit(r, .03), .06, .0012, 132, 1.2, .06, .2, 3), t, .5 + .5 * (k % 4 == 0), True)
    rope = lnoise(d, band(700, 4200, -.2), r) * (.5 + .5 * np.sin(ptone(np.full(n, 33.0)))) ** 3; return lsat(unit(mt) * .22 + unit(worm) * .11, 1.8) + unit(w) * .12 + unit(rope) * .06 + unit(lnoise(d, band(50, 300, -.5), r)) * .10
@sfx('hoist_car_loop', 1, loop=True, q=4)
def _(r, i):
    """Riding it. The floor hums, the shoes find every joint of the rails (three metres, so one a second), the gate chatters, and the rope sings somewhere above."""
    d = 6.0; n = N(d); g = guides(r, d, 1.0, True); j = np.zeros(n)
    for k, t in enumerate(every(d, 1.0, r, .01)):
        for a, v in ((0, 1), (.055, .6)): add(j, mix((railring(r, 268 * jit(r, .03), .10, .4), .7), (thump(.25, 104, 52, .016, .04), .8), (clack(r, 1300 * jit(r), .03, .0005, 210, .8, .1, .1, 3), .3)), t + a, v, True)
    gt = np.zeros(n); [add(gt, clack(r, 2100 * jit(r, .15), .02, .0003, 380, .5, .1, .07, 3), t, r.lognormal(-1, .5), True) for t in np.sort(r.uniform(0, d, 40))]; rope = sum(np.sin(ptone(np.full(n, f) * (1 + .002 * wander(d, 1.5, r, True)))) * a for f, a in ((123.5, 1), (185, .6), (247, .5), (370, .25)))
    return lsat(unit(g) * .24 + unit(j) * .22, 1.7) + unit(rope) * .07 + unit(gt) * .06
@sfx('hoist_stop', 3, q=4)
def _(r, i):
    """The brake drum closes, the car finds its level a finger too low and is corrected, a spring says so."""
    d = 1.4; rub = norm(bowed(.6 * np.exp(-T(.4) / .16) + .04, 230 * curve(.4, (0, 0), (.05, 1), (.4, 0)), (np.array([205, 342, 571, 930.]) * jit(r), np.array([1, .8, .5, .3]), np.array([.2, .18, .12, .08])), r, 3, .4), 0); return finish(space(mix((clack(r, 420 * jit(r), .16, .0011, 104, 1.4, .1, .4, 4), 1), (rub, .20), (iron(r, 172 * jit(r), .5, .9, .0018), .35, .015), (clack(r, 560 * jit(r), .10, .0009, 130, 1.2, .1, .3, 3), .55, .24 * jit(r, .1)), (creak(r, .4, 40, 18, 380, 8, .09), .20, .28)), atrium(1.4, 1), .13, 90), 1.5, end=-46, fade=.3)
@sfx('hoist_gate', 3, q=4)
def _(r, i):
    """A brass lattice folding up on itself: forty rivets, each a moment after the last, and a latch."""
    d = 1.3; x = np.zeros(N(d)); t, g = .02, .034
    while t < .62: add(x, clack(r, 1900 * jit(r, .14), .04, .0003, 330, .5, .2, .12, 3), t, .35 + .65 * np.sin(np.pi * min(1, t / .62)) * jit(r, .3)); t += g * jit(r, .2); g = max(.016, g * .965)
    return finish(space(mix((x, .7), (scrape(r, .6, 700, 4200, None, 45, bar(640, r, .06)), .22, .02), (clack(r, 880 * jit(r), .12, .0005, 190, 1.1, .25, .35, 4), 1, .64), (iron(r, 288, .4, .6, .0008), .22, .645)), atrium(1.4, 2), .14, 150), 1.4, end=-46, fade=.3)
@sfx('brake_ping', 4, q=3)
def _(r, i):
    """The amber plate: a B, because everything usable has one clean note in it, and the jaw it was holding shut."""
    f = B5 * (1, 1.005, .995, 1.01)[i]; m = (f * np.array([1, 1.003, 1.5, 2.74, 2.76, 5.1, 7.9]), np.array([1, .8, .35, .75, .6, .4, .2]), np.array([1.0, .9, .5, .5, .45, .2, .1])); return finish(space(mix((norm(ring(hitpulse(N(1.2), 0, .00011), m), 0), .9), (norm(hp(white(.008, r), 3500) * dec(.008, .0012, .00005), 0), .5), (thump(.12, 340, 160, .006, .018), .45), (clack(r, 760 * jit(r), .09, .0005, 170, 1.3, .3, .3, 4), .7, .045)), atrium(1.5, 3), .18, 250), 1.6, end=-46, fade=.35)
@sfx('brake_release', 2, q=3)
def _(r, i):
    """Two jaws let go of two rails. For a tenth of a second nothing is holding a ton and a half, and the ropes have noticed."""
    d = 1.5; sp = norm(ring(hitpulse(N(.9), 0, .0004), bar(410 * jit(r), r, .4, 3000, ratios=np.array([1, 1.51, 2.02, 2.56, 3.1, 3.6]), tilt=-.1)), 0); tw = norm(sum(np.sin(phase(92 * k * 2 ** (-.7 * T(1.1)))) * a * np.exp(-T(1.1) * (2 + .6 * k)) for k, a in ((1, 1), (2, .8), (3, .6), (5, .3))), 0)
    return finish(space(mix((blow(r, .8, bar(236 * jit(r), r, .35, 1800, ratios=RAIL), STEEL, (120, 50, .018, .05), ((0, .0005, 1), (.035, .0005, .7)), .5, 4.5), 1), (sp, .30, .01), (tw, .45, .04), (sparks(r, .5, curve(.5, (0, 1100), (.5, 20)), 2400, 10000), .18, .01), (scrape(r, .3, 800, 6500, curve(.3, (0, 1), (.3, 0)), 80), .3, .01)), atrium(1.6, 4), .15, 70), 1.6, end=-46, fade=.35)
@sfx('lift_fall', 2, q=4)
def _(r, i):
    """Free fall in a steel cage, from rest: everything in it goes up with the speed. Whoever plays it cuts it when it lands, which is never later than two seconds."""
    d = 2.1; u = T(d) / d; v = .15 + 3.2 * u; g = guides(r, d, v); f = 70 * 2 ** (2.1 * u); wh = norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, 1), (2.01, .6), (3.02, .4), (5.0, .2))), 1.6) * u ** .8, 0); wind = norm(svf(brown(d, r) + .5 * pink(d, r), 260 + 2600 * u ** 1.4, .9) * u ** 1.2, 0); x = np.zeros(N(d)); t = .12
    while t < d - .1: add(x, railring(r, 300 * jit(r, .05), .08, .25), t, .4 + .6 * t / d); t += .9 / (1 + 5 * t)
    return finish(mix((norm(g, 0), .8), (wh, .30), (wind, .55), (x, .45), (sparks(r, d, 40 + 700 * u ** 2, 2200, 10000), .22), dur=d) * curve(d, (0, 0), (.03, 1), (d - .06, 1), (d, 0)), 1.7, end=-60, fade=.08)
@sfx('lift_crash', 4, q=3)
def _(r, i):
    """A ton and a half of cage from the top of the building. The buffers go first, then the floor of it, then the overhead frame comes down on what is left; the hall
    keeps it for two seconds. As loud as anything the player owns, because it is one of the things the player owns."""
    d = 3.4; h = blow(r, 2.4, join(plate(2.4, 2.4, .02, r, 1.0, 480, .95, 5000, 26, keep=200, tilt=.1), bar(122 * jit(r), r, .9, 1300, ratios=RAIL) + (.8,)), HUGE, (96, 29, .045, .19), ((0, .0008, 1), (.055, .001, .7), (.21, .0012, .45)), .8, 6); sp = norm(ring(hitpulse(N(1.0), 0, .0006), bar(96 * jit(r), r, .8, 1800, ratios=np.array([1, 1.51, 2.04, 2.6, 3.1, 3.7, 4.2]), tilt=-.15)), 0)
    return finish(space(mix((h, 1), (sp, .30, .012), (crumple(r, .4, 30, .22, 300, 3800), .34, .004), (clatter(r, 1.8, 14, (380, 3600), (.05, .45)), .24, .10), (norm(chainrun(r, 1.4, 18, (900, 2400), .06), 0), .18, .16), (rubble(r, 1.0, 26, .5, 500, 3000), .20, .03), (norm(whoosh(r, .8, 90, 900, .1, .8, 1.5), 0), .3), dur=d), atrium(2.6, 5 + i, 30, 1, .6), .26, 42), 1.6, end=-48, fade=.7)
@sfx('weight_launch', 2, q=3)
def _(r, i):
    """The other end of the same rope. Slack taken up with a crack, the slab off its rest, and then half a second of going up that ought to be frightening."""
    d = 1.6; u = np.minimum(T(1.2) / .9, 1); f = 62 * 2 ** (2.4 * u ** .6); tw = norm(sat(sum(np.sin(phase(f * k * (1 + .004 * wander(1.2, 20, r)))) * a for k, a in ((1, 1), (2, .8), (3, .6), (4, .4), (6, .25))), 1.8) * curve(1.2, (0, 0), (.01, 1), (.7, .45), (1.2, 0)), 0)
    return finish(space(mix((clack(r, 900 * jit(r), .08, .0004, 190, 1.2, .3, .3, 4), .8), (blow(r, .8, bar(148 * jit(r), r, .4, 1400, ratios=DISC), STEEL, (110, 44, .02, .07), ((0, .0008, 1),), .5, 4.5), .9, .01), (tw, .28, .012), (whoosh(r, 1.3, 180, 2600, .35, 1, 1.4), .75, .02), (norm(guides(r, 1.2, curve(1.2, (0, 3), (.8, 2.5), (1.2, 0))), 0), .45, .02)), atrium(1.8, 9), .16, 60), 1.6, end=-46, fade=.35)
@sfx('weight_top', 3, q=3)
def _(r, i):
    """Fourteen metres a second to none at all, against a pair of oak blocks. The ropes go slack above it and slap the sheave."""
    d = 1.7; sl = np.zeros(N(.8)); [add(sl, mix((plank(r, .15, 260 * jit(r, .1), .03, .0008), .7), (iron(r, 340 * jit(r, .06), .2, .3, .0006), .4)), t, a) for t, a in ((.0, 1), (.085, .7), (.15, .5), (.20, .35), (.24, .25))]; return finish(space(mix((blow(r, 1.2, join((np.array([68, 104, 160, 235, 350, 520.]) * jit(r, .05), np.array([1, .9, .7, .5, .35, .2]), np.array([.22, .2, .16, .12, .09, .06])), bar(190 * jit(r), r, .4, 1500, ratios=DISC) + (.5,)), HUGE, (100, 36, .03, .11), ((0, .0016, 1), (.05, .002, .4)), .6, 5), 1), (sl, .45, .09), (norm(chainrun(r, .6, 8), 0), .15, .06), (creak(r, .5, 60, 20, 210, 10, .14), .22, .2)), atrium(1.8, 11), .17, 50), 1.6, end=-46, fade=.35)
@sfx('hoist_wind_loop', 1, loop=True, q=4)
def _(r, i):
    """The wreck going back up on the slow gear: a pawl over a ratchet, six to the second, a motor that has to work for once, and bent steel dragging in the guides."""
    d = 4.0; n = N(d); pw = np.zeros(n)
    for k, t in enumerate(every(d, 1 / 6, r, .02)): add(pw, clack(r, 1050 * jit(r, .03), .05, .0005, 230, 1.1, .2, .14, 4), t, .8 + .2 * (k % 2), True); add(pw, relaybox(r, 1900), t + .035, .3, True)
    lug = whine(r, d, 61, .012, 3, ((1, 1), (2, .9), (3, .6), (4, .4), (6, .3), (11, .2))) * (.75 + .25 * np.sin(ptone(np.full(n, 6.0)))); dr = np.zeros(n)
    for t, L in ((.3, 1.1), (2.2, 1.4)): add(dr, groan(r, L, 34 + 26 * np.sin(np.pi * T(L) / L), lattice(r, 84 * jit(r, .1), 16, .7)), t, r.uniform(.7, 1), True)
    return lsat(unit(lug) * .24, 2.0) + unit(pw) * .19 + unit(dr) * .13 + unit(lnoise(d, band(300, 3000, -.4), r)) * .05
@sfx('hoist_hold', 2, q=4)
def _(r, i):
    """A contactor drops out, the drum clamps, and the lamps over the shaft come on with a buzz: it is staying where it is."""
    d = 1.7; bz = sat(np.sin(phase(np.full(N(.9), 100.0))) + .6 * np.sin(phase(np.full(N(.9), 200.0))) + .4 * np.sin(phase(np.full(N(.9), 500.0))), 2) * curve(.9, (0, 0), (.03, 1), (.5, .5), (.9, 0)); return finish(space(mix((relaybox(r, 1250), .8), (clack(r, 460 * jit(r), .15, .0009, 112, 1.4, .2, .4, 4), 1, .05), (iron(r, 164 * jit(r), .7, 1.1, .0016), .4, .055), (norm(bz, 0), .16, .10), (relaybox(r, 1600), .45, .12), (norm(chainrun(r, .7, 7), 0), .16, .08), (creak(r, .5, 50, 22, 300, 9, .1), .25, .16)), atrium(1.6, 13), .15, 80), 1.5, end=-46, fade=.4)
@sfx('paternoster_loop', 1, loop=True, q=4)
def _(r, i):
    """An endless chain of wooden boxes. Two big chains clink over their wheels, the boxes creak, and every three and a third seconds one of them goes by the edge of a floor."""
    d = 10.0; n = N(d); ch = np.zeros(n); bx = np.zeros(n)
    for k, t in enumerate(every(d, 1 / 3, r, .03)): add(ch, mix((norm(ring(hitpulse(N(.2), 0, .0007), bar((690, 760)[k % 2] * jit(r, .03), r, .07, 2800, ratios=DISC[:6])), 0), 1), (clack(r, 300 * jit(r), .05, .0016, 120, 1.3, .04, .18, 3), .6)), t, .7 + .3 * (k % 2), True)
    for k in range(3): t = 1.0 + k * d / 3; add(bx, mix((plank(r, .3, 148 * jit(r), .09, .003), 1), (thump(.3, 92, 54, .02, .05), .6), (creak(r, .9, 20, 34, 260 * jit(r, .06), 9, .13), .5, .12), (creak(r, .7, 30, 16, 330 * jit(r, .06), 8, .10), .35, 1.3)), t, 1, True)
    mt = whine(r, d, 73.4, .002, 1, ((1, 1), (2, .6), (3, .3), (5, .12))); return lsat(unit(ch) * .17 + unit(bx) * .20 + unit(mt) * .12, 1.7) + unit(lnoise(d, band(60, 900, -.6), r) * (.8 + .2 * wander(d, .8, r, True))) * .10

# ── Records: stacks and tubes ────────────────────────────────────────────────
@sfx('stack_bell', 2, q=3)
def _(r, i):
    """Seven tenths of a second of electric bell, red lamps, and a brake letting go under six tons of paper."""
    return finish(space(mix((trembler(r, FS6 * (1, .944)[i], .62, 18, .9, .35), 1), (relaybox(r, 1500), .5), (clack(r, 520 * jit(r), .12, .0008, 128, 1.3, .15, .3, 4), .6, .02)), atrium(1.4, 15), .13, 200), 1.5, end=-46, fade=.35)
@sfx('stack_roll', 3, q=4)
def _(r, i):
    """Cast wheels on a rail let into the lino. The files lean, all of them."""
    d = 1.0; e = curve(d, (0, 0), (.04, 1), (.30, .9), (.62, .35), (d, 0)); roll = norm(ring(bp(white(d, r), 60, 2600) * e * (.6 + .4 * np.sin(phase(np.full(N(d), 27.0)))), join(bar(128 * jit(r), r, .22, 1000, ratios=RAIL), box_modes(r, 78, .16) + (.8,))), 0); return finish(space(mix((clack(r, 480 * jit(r), .1, .001, 118, 1.3, .1, .3, 3), .7), (roll, .9), (leaves(r, d, e, 50), .22), (creak(r, .6, 30, 60, 210, 10, .14), .25, .05), (chainrun(r, .5, 5, (1300, 2800), .03), .12, .05)), atrium(1.2, 17), .10, 60), 1.5, end=-46, fade=.2)
@sfx('stack_shut', 4, q=3)
def _(r, i):
    """The largest book in the world, closed firmly. Paper on paper with steel behind it, the air going out of both ends of the aisle, and some of the paper with it."""
    d = 2.4; return record(space(mix((ream(r, .72, 1.0), 1.1), (blow(r, 1.4, join(plate(6, 3, .006, r, .5, 420, .95, 4000, 28, keep=160), bar(112 * jit(r), r, .4, 900, ratios=RAIL) + (.5,)), (0, 0, -1, -3, -5, -8, -11, -16, -24), (98, 34, .035, .13), ((0, .002, 1), (.03, .0024, .6)), .7, 5), .9), (whoosh(r, .5, 160, 1800, .08, .8, 1.3), .4), (leaves(r, 1.8, curve(1.8, (0, 1), (.3, .6), (1.8, .05)), 40), .13, .05), (clatter(r, .8, 6, (900, 3600), (.02, .1)), .12, .05), dur=d), atrium(2.2, 19 + i, 30, 1, .5), .20, 45), (-1, 0, 0, -2, -4, -6, -8, -12, -20), (-20, 4, .004, .13), 1.7, -48, .6, 28, .15)
@sfx('tube_whoosh', 3, q=4)
def _(r, i):
    """A leather-ended canister behind the ceiling: arriving, overhead, gone round a bend. The pipe is brass and four inches across, so the air in it has a note."""
    d = 1.25 + .1 * i; u = T(d) / d; e = np.exp(-((u - .48) / .20) ** 2); f = 620 * 2 ** (.55 * (.5 - u)) * jit(r, .06); a = norm(sum(unit(svf(white(d, r), f * k, 9, 'bp')) * g for k, g in ((1, 1), (2.02, .5), (3.05, .3))) * e, 0); h = norm(svf(hp(white(d, r), 900), 1200 + 5200 * e, .7) * e, 0); tk = np.zeros(N(d)); [add(tk, clack(r, 1500 * jit(r, .1), .03, .0004, 300, .6, .2, .08, 3), t * d, g) for t, g in ((.30, .4), (.41, .7), (.50, 1), (.61, .6), (.72, .3))]
    return finish(space(mix((a, .7), (h, .45), (tk, .35), (norm(ring(white(d, r) * e, bar(310 * jit(r), r, .2, 2200, ratios=np.arange(1, 9) * 1.)), 0), .3)), atrium(1.3, 23), .12, 150), 1.4, end=-46, fade=.2)
@sfx('tube_thunk', 3, q=4)
def _(r, i):
    """And delivered: a cushion of air, felt, a brass flap, a wire basket."""
    d = .9; return finish(space(mix((air(r, .3, .05, 500, 5000, .02), .35), (thump(.25, 185, 88, .012, .03), 1, .05), (plank(r, .25, 230 * jit(r, .06), .05, .0022), .7, .05), (clack(r, 1300 * jit(r), .07, .0004, 260, .9, .2, .2, 4), .6, .10), (clatter(r, .5, 5, (1600, 4600), (.02, .08)), .22, .12), (iron(r, 520 * jit(r, .05), .25, .4, .0005), .15, .10)), atrium(1.1, 25), .12, 120), 1.5, end=-46, fade=.2)

# ── Doors and blinds ─────────────────────────────────────────────────────────
@sfx('hall_door', 2, q=3)
def _(r, i):
    """Three metres of oiled oak and bronze going up into its own lintel: a bolt drawn, a counterweight let go inside the wall, a long low breath on felt runners. How it ends is up
    to whoever stops it, so it only gets quieter."""
    d = 2.7; e = curve(2.4, (0, 0), (.25, 1), (1.3, .85), (2.0, .25), (2.4, 0)); return finish(space(mix((clack(r, 640 * jit(r), .16, .0007, 138, 1.4, .25, .4, 4), .9), (clack(r, 430 * jit(r), .2, .001, 104, 1.4, .1, .4, 4), .8, .13), (iron(r, 158, .6, 1.0, .002), .3, .14), (norm(ring(bp(white(2.4, r), 60, 2200) * e, box_modes(r, 84, .25)), 0), .6, .18), (norm(svf(pink(2.4, r), 300 + 620 * e, .9, 'bp') * e, 0), .45, .18), (norm(guides(r, 2.4, .1 + .7 * e) * e, 0), .4, .18), (norm(chainrun(r, 2.0, 12, (700, 1700), .06), 0) * curve(2.0, (0, 1), (2.0, 0)), .14, .25), (creak(r, 1.3, 9, 22, 190 * jit(r, .06), 12, .24), .30, .35), dur=d), atrium(2.0, 27), .20, 60), 1.5, end=-46, fade=.5)
@sfx('revolving_door', 1, q=4)
def _(r, i):
    """Four wings of glass and mahogany that have waited forty years for somebody to push: felt along a brass drum, four times past, slower each time, and it stops square."""
    d = 3.8; x = np.zeros(N(d)); t, g = .05, .52
    for k in range(5):
        L = g * .95; a = .92 ** k; add(x, norm(svf(pink(L, r), 700 + 1500 * np.sin(np.pi * T(L) / L), .9, 'bp') * np.sin(np.pi * T(L) / L) ** 1.4, 0), t, .5 * a); add(x, plank(r, .3, 134 * jit(r, .04), .09, .004), t + L * .9, .5 * a); add(x, thump(.3, 88, 50, .03, .06), t + L * .9, .5 * a); add(x, clack(r, 1700 * jit(r), .04, .0006, 300, .5, .1, .1, 3), t + L * .9, .16); t += g; g *= 1.17
    return finish(space(mix((x, 1), (norm(ring(bp(white(3.2, r), 40, 700) * curve(3.2, (0, 0), (.2, 1), (3.2, 0)), bar(78, r, .5, 700, ratios=DISC)), 0), .4), (creak(r, 1.6, 12, 26, 420, 8, .1), .16, .2), (clack(r, 520, .14, .001, 120, 1.3, .1, .3, 4), .7, t - .35), dur=d), atrium(2.2, 28), .22, 60), 1.4, end=-46, fade=.6)
@sfx('blinds_move', 2, q=4)
def _(r, i):
    """Forty windows of slats on one shaft, all of them a little out of step."""
    d = 2.6; x = np.zeros((2, N(d))); e = curve(d, (0, .2), (.4, 1), (1.7, 1), (2.2, 0), (d, 0))
    for k in range(230): t = r.uniform(.05, 2.15); add(x, stereo(clack(r, 1500 * 2 ** r.uniform(-.7, .7), .012, .0004, r.uniform(280, 520), .5, .15, .05, 2), r.uniform(-.95, .95)), t, .4 * r.lognormal(-.8, .5) * e[N(t)])
    for p, f in ((-.7, 1.0), (.0, 1.05), (.7, .96)): add(x, stereo(servo(r, 2.2, 84 * f, 190 * f, 13, .15, .15), p), .02, .12); add(x, stereo(clack(r, 700 * jit(r), .1, .0008, 160, 1.2, .15, .3, 4), p), 2.16 + .06 * f, .6)
    return finish(space(mix((x, 1), (stereo(norm(bp(pink(2.2, r), 900, 6500) * e[:N(2.2)], 0)), .10), dur=d), atrium(1.6, 29, 30, 2), .12, 150), 1.4, end=-46, fade=.4)

# ── Ground, and what bullets do to it ────────────────────────────────────────
@sfx('step_marble', 6)
def _(r, i): return finish(mix((boot(r, (np.array([780, 1420, 2350, 3900]) * jit(r, .06), np.array([1, .8, .55, .3]), np.array([.022, .017, .012, .008])), box_modes(r, 148, .024), .058, .0005, .22, .12), 1), (norm(modal(.12, np.array([1180, 2140]) * jit(r, .05), [1, .5], [.034, .02], .6), 0), .22, .001), (norm(ring(hitpulse(N(.2), 0, .0004), box_modes(r, 260, .03)), 0), .15, .06), (gear(r), .06, .02)), 1.35, end=-46)
@sfx('step_lino', 6)
def _(r, i):
    """Rubber on polish on concrete: soft, close, and one step in three it squeaks."""
    sq = throat(r, .07, 620 * jit(r, .15), [(1900 * jit(r, .1), 9, 1), (3100, 9, .5)], 1.5, 0, .3) * np.sin(np.pi * T(.07) / .07); return finish(mix((boot(r, (np.array([430, 760, 1250]) * jit(r, .07), np.array([1, .6, .3]), np.array([.014, .011, .008])), box_modes(r, 118, .035), .060, .0016, .24, .30), 1), (thump(.12, 150, 86, .012, .022), .5), (sq, .10 if i % 3 == 0 else .02, .045), (gear(r), .08, .02)), 1.4, end=-46)
@sfx('step_carpet', 6)
def _(r, i): return finish(mix((thump(.16, 128 * jit(r), 66, .014, .030, 1, 1.4, .003), 1), (thump(.14, 110 * jit(r), 62, .012, .024, 1, 1.4, .004), .5, .062 * jit(r, .15)), (norm(lp(bp(pink(.2, r), 220, 2400) * dec(.2, .028, .006), 2200), 0), .30), (norm(cloth(r, .22, 300, 2600, 22), 0), .16, .02), (gear(r), .10, .02)), 1.3, end=-46)
@sfx('imp_marble', 5)
def _(r, i): d = .6; return finish(mix((burst(r, .13, [(420, .045, -1), (1300, .035, 1), (3600, .026, 2), (9000, .017, 1)], .0001), 1), (modal(.2, np.array([1720, 2930, 4600]) * jit(r, .12), [1, .7, .4], [.055, .036, .02], .7), .42), (thump(.1, 280, 130, .006, .016), .45), (norm(crunch(r, d, curve(d, (0, 2600), (.04, 600), (.25, 90), (d, 6)), 2200, 10000, .4), 0), .35, .002), (clatter(r, d, 4, (2400, 6500), (.01, .035)), .16, .05)), 1.7, end=-46, fade=.1)
@sfx('imp_lino', 5)
def _(r, i): d = .4; return finish(mix((thump(.15, 230 * jit(r), 98, .008, .022), 1), (burst(r, .12, [(300, .05, 1), (900, .035, 1), (2600, .024, -1), (7000, .015, -5)], .0003), .9), (norm(crunch(r, d, curve(d, (0, 1500), (.05, 300), (d, 5)), 1100, 6000, .4), 0), .22, .002), (scrape(r, .05, 900, 4800, None, 70), .16, .003)), 1.6, end=-46, fade=.08)
@sfx('imp_carpet', 5)
def _(r, i): return finish(mix((thump(.2, 170 * jit(r), 68, .012, .032, 1, 1.7), 1), (burst(r, .14, [(180, .07, 2), (520, .045, 0), (1500, .028, -4), (4200, .018, -9)], .0007), .85), (norm(cloth(r, .22, 300, 2400, 30), 0), .14, .004)), 1.6, end=-46, fade=.08)
@sfx('imp_paper', 5)
def _(r, i):
    """Into a drawer of forms: a slap, thin sheet steel round it, and some of them take the opportunity."""
    d = .95; return finish(mix((ream(r, 1.5 * jit(r, .08), .3), 1), (norm(ring(hitpulse(N(.4), 0, .00015), plate(.5, .4, .0014, r, .11, 1800, 1, 8000, 160, keep=80)), 0), .38), (leaves(r, .8, curve(.8, (0, 1), (.15, .6), (.8, 0)), 44), .30, .015), (scrape(r, .06, 900, 6500, None, 90), .22, .002)), 1.6, end=-46, fade=.15)

# ── The building at work ─────────────────────────────────────────────────────
@sfx('office_amb_loop', 1, loop=True, q=5)
def _(r, i):
    """Early afternoon at the company. Lamps, air in the tubes, a canister now and then two floors up, all the clocks at once, and in a room there is no door to
    somebody typing very well. There is nobody. It gets to the end of the line, throws the carriage, and stops for exactly as long as it takes to turn a page."""
    d = 32.0; n = N(d); H = decay_ir(3.2, [(120, 1.8, .5), (400, 2.8, 1), (1200, 2.6, .9), (3500, 1.4, .5), (8000, .6, .2)], rng('office air'), 2, .04, .05); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n))
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 120), fc), pan), t % d, a, True)
    t = 1.0
    for line in range(4):  # the typist
        q = rng('typist', line); m = 27 - 3 * (line % 2)
        for k in range(m): put(key(q, 1 if q.random() > .16 else .7), t, .36 * q.uniform(.6, 1), .55, 3000); t += .108 * q.uniform(.92, 1.08) + (.11 if q.random() < .17 else 0)
        put(carriage(q), t + .02, .30, .55, 3800); t += 1.05 if line != 1 else 3.3
    for t0, pan, up in ((4.5, -.7, 1), (15.2, .3, 0), (24.4, -.3, 1), (29.6, .8, 0)):
        q = rng('tube', t0); L = 1.8; u = T(L) / L; e = np.sin(np.pi * u) ** 2; put(svf(white(L, q), (420 + 260 * (u if up else 1 - u)), 7, 'bp') * e, t0, .17, pan, 1800); put(mix((thump(.25, 170, 90, .012, .03), 1), (clack(q, 1200, .06, .0005, 250, .9, .15, .15), .5, .05)), t0 + L + .1, .13, pan * .5, 1500)
    for t0 in (7.4, 20.1): q = rng('drawer', t0); put(mix((norm(ring(bp(white(.6, q), 90, 1500) * np.sin(np.pi * T(.6) / .6), box_modes(q, 96, .1)), 0), .6), (thump(.3, 110, 62, .02, .05), 1, .58), (clack(q, 900, .05, .0006, 200, 1, .1, .15), .4, .58)), t0, .12, -.8, 1100)
    for k in range(3): q = rng('hoistfar', k); put(mix((clack(q, 420, .16, .001, 104, 1.3, .1, .4, 4), 1), (creak(q, .5, 40, 20, 300), .3, .1)), 2.6 + 10.6 * k, .13, (-.2, .4, -.5)[k], 900)
    b = b * .28 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .85; ck = np.zeros((2, n))
    for k in range(32): [add(ck, stereo(lp(clack(rng('officeclock', j, k % 2), (980, 1130)[k % 2] * f, .035, .0006, 250, .9, .05, .1, 3), 2600), p), k + dt, a, True) for j, (f, p, dt, a) in enumerate(((1, -.3, 0, 1), (1.13, .6, .008, .55), (.9, -.8, .016, .45)))]
    ck = ck * .4 + np.stack([cconv(ck[c], H[c]) for c in range(2)]) * .6; L = []
    for c in range(2):
        a = unit(lsvf(lnoise(d, band(45, 1500, -.8), r), 230 * 2 ** (.4 * wander(d, .3, r, True)), .7)); hum = sum(np.sin(ptone(np.full(n, f)) + r.uniform(0, 6)) * g for f, g in ((50, .5), (100, 1), (123.5, .35), (200, .35), (300, .15))) * (1 + .1 * wander(d, .3, r, True)); br = unit(lsvf(lnoise(d, band(300, 5000, -.4), r), 740 * 2 ** (.12 * wander(d, .5, r, True)), 5, 'bp')) * (.5 + .5 * np.maximum(0, wander(d, .25, r, True)))
        L.append(a * .050 + unit(hum) * .016 + br * .013 + b[c] * .62 + ck[c] * .050)
    return np.stack(L)
@sfx('clock_tick_loop', 1, loop=True, q=4)
def _(r, i):
    """A hall clock two metres across: seconds, exactly, in a brass case with a pendulum the weight of a dog."""
    d = 4.0; x = np.zeros(N(d))
    for k in range(4): lo = k % 2; add(x, mix((clack(r, (1240, 1020)[lo], .05, .0005, (232, 198)[lo], 1.2, .10, .2, 4), 1), (norm(ring(hitpulse(N(.5), 0, .0009), bar((372, 334)[lo], r, .22, 1500, ratios=DISC[:6])), 0), .22), (relaybox(r, 2300), .22, .045), dur=.6), .02 + k, 1, True)
    x = fit(x, N(d)); return x * .8 + cconv(x, atrium(1.6, 31)) * .10 + unit(lnoise(d, band(200, 2000), r)) * .0006
@sfx('clocks_stop', 1, q=3)
def _(r, i):
    """Every clock in the building ticks, ticks, takes a breath to tick, and does not. One mainspring somewhere lets itself down. It is the first quiet there has been."""
    d = 5.5; x = np.zeros((2, N(d))); P_ = [r.uniform(-.9, .9) for _ in range(9)]
    for k, t in enumerate((.0, 1.0, 2.0)): [add(x, stereo(clack(r, (1180, 1010)[k % 2] * f, .05, .0005, 220 * f, 1.2, .1, .2, 4), P_[j]), t + (.0 + .013 * j) * (1 + k), (.7 + .15 * k) * .8 ** (j * .5)) for j, f in enumerate((1, 1.12, .88, 1.3, .8, 1.21, .95, 1.4, .74))]
    sp = np.zeros(N(1.6)); t, g = 0.0, .022
    while t < 1.35: add(sp, clack(r, 2700 * jit(r, .05), .012, .0002, 520, .4, .2, .04, 2), t, .8 * (1 - t / 1.6)); t += g; g *= 1.085
    add(x, stereo(sp, .4), 2.62, .32); add(x, stereo(norm(ring(hitpulse(N(2.4), 0, .003), bar(168, r, 1.8, 900, ratios=DISC[:6])), 0), -.2), 2.6, .34); add(x, stereo(ding(r, FS6 / 2, 1.8, 2.4, .0012), .1), 2.62, .07); return finish(space(x, atrium(3.0, 33, 40, 2, .6), .30, 100), 1.3, end=-54, fade=1.4)

# ── Usher: it holds the gate for you ─────────────────────────────────────────
@sfx('usher_bell', 3, q=3)
def _(r, i):
    """The bell on a counter, pressed once, with a flat brass palm."""
    f = FS6 * (1, 1.122, .944)[i]; return finish(space(mix((ding(r, f, 1.1, 1.6), 1), (clack(r, 2600 * jit(r), .02, .0002, 460, .6, .2, .07), .35), (relaybox(r, 1700), .3, .05), (thump(.1, 260, 150, .008, .016), .3)), atrium(1.6, 35), .15, 300), 1.35, end=-46, fade=.4)
@sfx('usher_step', 5, q=4)
def _(r, i):
    """Light, quick, and very well shod."""
    p = (np.array([640, 1130, 1980, 3300]) * jit(r, .08), np.array([1, .8, .6, .35]), np.array([.035, .028, .018, .010])); return finish(mix((foot(r, p, box_modes(r, 142, .05), .0009, .26, (190 * jit(r, .1), 420, 11), .06, .05), 1), (clack(r, 1900 * jit(r, .06), .03, .0003, 320, .6, .15, .09, 3), .30, .038)), 1.4, end=-46)
@sfx('usher_fire', 5, q=2)
def _(r, i):
    """A small, polite, very fast automatic behind a brass grille; the far gallery repeats it."""
    k = jit(r, .03); return finish(space(mix((shot(r, .3, [(160, .13, 0), (400, .11, 2), (1050, .075, 2), (2800, .048, 2), (7500, .030, -1)], (.7, .00026), (330 * k, 120, .009, .024, .85), (.65, .0022), 2.5, .45), 1), (clack(r, 2100 * k, .03, .0003, 340, .6, .2, .1), .24, .018), (ding(r, 3950 * k, .08, .2), .06, .004)), atrium(1.3, 37 + i % 2), .22, 150), 1.6, end=-46, fade=.2)
@sfx('usher_die', 3, q=3)
def _(r, i): return finish(space(mix((collapse(r, 1.2, 9, (620, 4200), (.03, .22), (150, 60)), 1), (powerdown(r, .7, 420 * jit(r, .08), 62, .18), .35), (ding(r, FS6 * jit(r, .06), .7, 1.2), .22, .06), (ding(r, FS6 * .89, .5, 1.0), .16, .34), (sparks(r, .7, curve(.7, (0, 800), (.12, 160), (.7, 10)), 2300, 9500), .24), (clatter(r, .9, 6, (2200, 6000), (.02, .1)), .18, .25)), atrium(1.5, 39), .17, 80), 1.6, end=-46, fade=.3)

# ── Registrar: a wall that has read your file ────────────────────────────────
@sfx('registrar_step', 5, q=4)
def _(r, i):
    """A strongbox on two feet: weight, a hinge, and four hundred pages shifting in their binding."""
    p, b = plate(1.3, 1.1, .022, r, .18, 540, 1, 4500, 40), box_modes(r, 66, .13); return finish(mix((foot(r, p, b, .0026, .6, (58 * jit(r, .1), 132, 11), .09, .08), 1), (thump(.34, 100, 40, .022, .07), .9), (leaves(r, .4, curve(.4, (0, 1), (.4, 0)), 60), .16, .02), (creak(r, .25, 60, 30, 340, 7, .06), .14, .08), (norm(chainrun(r, .3, 3, (2200, 4200), .03), 0), .10, .05)), 1.6, end=-46, fade=.12)
@sfx('registrar_fire', 4, q=2)
def _(r, i):
    """A punch, with the paper left out: a flywheel's worth of ram, and the slug it cut."""
    k = jit(r, .03); return record(space(mix((shot(r, .7, [(54, .38, 3), (125, .32, 4), (320, .23, 3), (850, .15, 2), (2400, .09, 1), (7000, .05, -3)], (.6, .0005), (190 * k, 50, .020, .08, 1.1), (1, .0055), 2.9, .35), 1), (clack(r, 620 * k, .14, .0005, 140, 1.4, .3, .35, 4), .55, .006), (norm(ring(hitpulse(N(.5), 0, .0003), bar(488 * k, r, .22, 2600, ratios=DISC)), 0), .22, .004), (clack(r, 430 * k, .12, .0009, 110, 1.3, .15, .3, 4), .4, .19), (air(r, .3, .06, 700, 7500, .004), .18, .2)), atrium(1.7, 41 + i % 2), .22, 60), (-3, 0, -1, -1, -3, -5, -7, -12, -21), (-20, 4, .003, .09), 1.7, -46, .4, 34)
@sfx('registrar_plant', 3, q=3)
def _(r, i):
    """Down on its edge: half a ton of steel ledger, two spikes, and that is the end of the corridor."""
    d = 1.9; h = blow(r, 1.6, join(plate(2.0, 1.6, .04, r, .9, 640, .95, 5500, 34, keep=150), bar(174 * jit(r), r, .7, 1500, ratios=DISC) + (.6,)), HUGE, (108, 36, .032, .12), ((0, .0009, 1), (.045, .0011, .6)), .6, 5.2); return finish(space(mix((h, 1), (clack(r, 1150 * jit(r), .06, .0004, 220, .9, .35, .2, 4), .4, .10), (clack(r, 1040 * jit(r), .06, .0004, 210, .9, .35, .2, 4), .4, .15), (rubble(r, .8, 16, .3, 700, 3600), .22, .01), (leaves(r, 1.0, curve(1.0, (0, 1), (1.0, 0)), 34), .14, .03)), atrium(1.8, 43), .18, 45), 1.6, end=-46, fade=.35)
@sfx('registrar_ledger_break', 3, q=3)
def _(r, i):
    """The binding goes, then the boards, and then everything that was written down in it."""
    d = 2.6; h = blow(r, 1.6, join(plate(2.0, 1.6, .012, r, .9, 760, .95, 7000, 40, keep=170, tilt=.2), bar(231 * jit(r), r, .6, 2000, ratios=DISC) + (.6,)), STEEL, (120, 44, .025, .09), ((0, .0006, 1), (.05, .0008, .6), (.14, .0009, .4)), .8, 5.5); return finish(space(mix((h, 1), (crumple(r, .35, 26, .2, 500, 5500), .4, .003), (ream(r, .9, .8), .7, .02), (leaves(r, 2.2, curve(2.2, (0, 1), (.4, .8), (2.2, .05)), 60), .36, .03), (clatter(r, 1.3, 9, (700, 4200), (.03, .25)), .24, .12), (splinter(r, .5, 6, .2), .25, .01), dur=d), atrium(1.9, 45 + i), .18, 50), 1.6, end=-48, fade=.5)
@sfx('registrar_die', 2, q=3)
def _(r, i):
    """Struck off."""
    d = 3.0; x = punch(boom(r, 1.0, (140 * jit(r), 42, .033, .12, 1), [(62, .5, 0), (165, .42, 2), (470, .31, 1), (1400, .2, 1), (4300, .11, -1)], .006), BANG, .12, 4.5); return finish(space(mix((x, 1), (powerdown(r, 1.3, 146 * jit(r), 28, .4, 3), .48, .03), (collapse(r, 1.7, 12, (240, 3000), (.06, .45), (96, 34), HUGE), 1.05, .72 + r.uniform(0, .06)), (leaves(r, 2.0, curve(2.0, (0, 1), (.5, .7), (2.0, .05)), 46), .26, .05), (ream(r, .8, .6), .5, .74), (clack(r, 520, .16, .0008, 120, 1.4, .2, .4, 4), .3, 1.5), dur=d), atrium(2.0, 48 + i), .18, 42), 1.5, end=-48, fade=.5)
