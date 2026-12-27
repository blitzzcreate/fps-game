"""Dispatch: a signal tower that has never been late. Foreman is diesel, the Auditor is struck steel on an even count; this one is relays,
station gongs and current. Its two notes are B and G, a courteous falling third; when it is angry the third is still courteous and everything under it is not."""
from parts import *
from sfx_guns import jit, boom
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_char import roar, whoomp
from sfx_yard import RAIL, gong, relaybox, arcing, railring, chainrun, pebbles
from voicing import STEEL, HUGE, BANG

B4, G4, SEMI = 493.88, 392.0, 2 ** (1 / 12)
def pair(r, k=1.0, gap=0.42, dur=2.2, t=1.8, hard=.6): return mix((gong(r, B4 * k, dur, t, hard), 1), (gong(r, G4 * k, dur, t * 1.1, hard), 1, gap))
def relays(r, dur, at, f=1500):
    x = np.zeros(N(dur)); [add(x, relaybox(r, f * jit(r, .18)), t, r.uniform(.5, 1)) for t in at if t < dur - .1]; return x
def violet(r, dur, env, f0=1180.0):
    """The overhead line at full voltage: harmonics of fifty with a high, thin corona that never quite holds its pitch."""
    n = N(dur); lo = sat(sum(np.sin(phase(np.full(n, 50.0 * k)) + r.uniform(0, 6)) / k ** .5 for k in (1, 2, 3, 4, 6, 8, 11, 14)) * .4, 2.6); hi = sum(np.sin(phase(np.broadcast_to(f0, n) * k * (1 + .006 * wander(dur, 11, r)))) * a for k, a in ((1, 1), (1.5, .7), (2.01, .5), (3.02, .3))); return norm((unit(lo) * .6 + unit(hi) * .22 + unit(svf(white(dur, r), 3600, 1.2, 'bp')) * .22) * env, 0)
def dense(x, k=1.9):
    """A loop whose sparks would otherwise decide how loud it can be: bend the peaks over."""
    return lsat(unit(x) * .30, k)

@sfx('dispatch_horn', 2, q=3)
def _(r, i):
    """The two-tone gong through every horn in the yard at once, and below it, politely, the size of the thing."""
    d = 5.2; x = np.zeros((2, N(d))); k = 1 if i == 0 else 1 / SEMI
    for t, g, pan, fc in ((0, 1, 0, 7000), (.085, .5, -.8, 4200), (.17, .42, .8, 3200), (.31, .3, -.4, 2300)): y = sat(pair(r, k, .52, 3.0, 2.6, 1) * 1.1, 2.2); add(x, stereo(lp(hp(y, 260), fc), pan), t, g)
    for t, f, L in ((0, 123.47, .5), (.52, 98.0, 2.6)): add(x, horns(r, L, np.array([f, f * 1.5, f * 2, f / 2]) * k, 2.0, 0, .015, 1300, .3 if L < 1 else .9), t, .45)
    add(x, stereo(relays(r, 1.2, np.sort(r.uniform(0, 1, 16))), .2), .02, .25); return finish(space(x, flats(5.0, 240, 1.6, 4.4, 1.2), .34, 60), 1.4, end=-50, fade=1.4)
@sfx('dispatch_loop', 1, loop=True, q=4)
def _(r, i):
    """At rest: a room full of relays working out where everything has to be, a transformer, and a station clock."""
    d = 8.0; n = N(d); hum = sum(np.sin(ptone(np.full(n, 50.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, .8), (2, 1), (3, .4), (4, .5), (6, .25), (8, .16))) * (1 + .05 * wander(d, 1.5, r, True)); rl = np.zeros(n)
    for t0 in np.sort(r.uniform(0, d, 13)):
        gap = r.choice([.045, .06, .09]); [add(rl, relaybox(r, 1500 * jit(r, .25)), t0 + k * gap, r.uniform(.3, 1), True) for k in range(int(r.integers(2, 8)))]
    ck = np.zeros(n); [add(ck, clack(r, 760 if k % 2 else 690, .05, .0006, 210, 1.1, .1, .14, 3), k * 1.0 + .5, 1, True) for k in range(8)]; return lsat(unit(hum) * .32, 1.5) + unit(rl) * .13 + unit(ck) * .10 + unit(lnoise(d, band(300, 2600, -.4), r)) * .03 + whine(r, d, 311, .003, .8) * .02
@sfx('dispatch_shutter', 3, q=3)
def _(r, i):
    """Two tonnes of armoured blind leaving its guides: a run of slats, a corner, the ground at 0.64 s."""
    d = 2.6; run = np.zeros(N(.7)); [add(run, clack(r, 700 * jit(r, .1), .06, .0005, 150, 1, .2, .15, 3), t, .5 + t) for t in np.cumsum(np.linspace(.07, .022, 15)) if t < .54]; hit = blow(r, 1.9, plate(4.0, 2.2, .012, r, 1.3, 520, .95, 6000, 24, keep=220, tilt=.2), HUGE, (98, 34, .035, .13), ((0, .0006, .8), (.13, .0008, 1), (.36, .001, .4)), .6, 5); return finish(space(mix((clack(r, 460 * jit(r), .15, .0007, 112, 1.3, .3, .4, 4), .9), (run, .6, .04), (scrape(r, .6, 500, 5000, None, 50, plate(2.2, 1.2, .01, r, .25, 900)), .25, .05), (hit, 1, .64), (pebbles(r, .8, 30, .6), .14, .80)), flats(2.2, 243 + i, 1.1, 2.4, 1, 1), .2, 35), 1.5, end=-48, fade=.5)
@sfx('dispatch_lamps', 3, q=4)
def _(r, i):
    """The ring of lamps turning red, one after another round the cabin, and a single gong when they agree, 0.44 s in."""
    x = np.zeros(N(.6)); [add(x, relaybox(r, 1700 - 60 * k), .055 * k, .55 + .05 * k) for k in range(8)]; return finish(space(mix((x, .8), (violet(r, .6, curve(.6, (0, 0), (.45, .7), (.6, 0)), np.linspace(700, 1180, N(.6))), .16), (gong(r, G4 * (1, 1, 1 / SEMI)[i], 1.6, 1.2, .9), .75, .44)), flats(1.8, 246, 1.1, 2.4, 1, 1), .18, 90), 1.5, end=-46, fade=.4)
@sfx('dispatch_relay_break', 3, q=3)
def _(r, i):
    """A cabinet with a wagon in it: glass and bakelite, four hundred relays closing at once, then the main fuse at 0.75 s."""
    d = 2.8; x = punch(boom(r, 1.0, (150 * jit(r), 42, .03, .11, 1), [(60, .5, 0), (170, .42, 2), (480, .32, 2), (1400, .22, 2), (4200, .13, 1), (10000, .08, -2)], .005), BANG, .12, 5); rl = relays(r, 1.2, np.sort(r.beta(1, 2.4, 70)) * 1.1, 1700); return finish(space(mix((x, 1), (norm(rl, 0), .42, .02), (arcing(r, 1.5, curve(1.5, (0, 0), (.02, 1), (.4, .4), (.75, .9), (.8, .1), (1.5, 0))), .42, .06), (crumple(r, .5, 40, .3, 500, 5000), .3, .01), (whoomp(r, 1.2, .1, 1500, .25), .4, .74), (gong(r, G4 / 2, 1.4, 1.0, 1), .16, .08), (clatter(r, 1.8, 13, (500, 4200), (.03, .25)), .2, .2), dur=d), flats(2.3, 247 + i, 1.1, 2.4, 1, 1), .2, 40), 1.5, end=-48, fade=.6)
@sfx('dispatch_crane_loop', 1, loop=True, q=4)
def _(r, i):
    """The yard crane on its runway: two motors a shade apart, wheels, a pantograph spitting."""
    d = 3.0; n = N(d); mt = whine(r, d, 110, .005, 1.5, ((1, 1), (2, .8), (3, .6), (5, .35), (11, .16))) + whine(r, d, 111.6, .005, 1.5, ((1, .9), (2, .7), (3, .5), (7, .25))); j = np.zeros(n); [add(j, norm(ring(hitpulse(N(.35), 0, .001) + hitpulse(N(.35), .05, .001, .7), bar(236, r, .18, 1500, ratios=DISC[:8])), 0) + .5 * thump(.35, 98, 46, .02, .05), t, r.uniform(.7, 1), True) for t in every(d, .5, r, .02)]; return lsat(unit(mt) * .26, 1.4) + unit(j) * .22 + unit(lring(lnoise(d, band(100, 2600, -.4), r), bar(160, r, .2, 2000, ratios=np.arange(1, 12) * 1.))) * .16 + unit(sparks(r, d, 40, 1800, 8000, True)) * .07 + unit(lnoise(d, band(28, 150, -.6), r)) * .18
@sfx('dispatch_grab', 3, q=4)
def _(r, i):
    """Four steel fingers and a rope: a bite of hydraulics, the swing, the jaws shutting on nothing or on you 0.6 s in."""
    d = 1.6; jaw = blow(r, 1.0, join(plate(1.6, .8, .04, r, .7, 900, .95, 6000, 40), bar(196 * jit(r), r, .7, 1700) + (.8,)), STEEL, (112, 42, .025, .08), ((0, .0005, 1), (.03, .0005, .7), (.075, .0006, .5)), .5, 4); return finish(space(mix((clack(r, 560 * jit(r), .1, .0006, 120, 1.2, .3, .3, 4), .7), (whoosh(r, .95, 100, 820, .6, 1.2, 2), .8), (servo(r, .55, 110, 260, 15, .1, .15, 1.2), .3, .02), (norm(chainrun(r, .9, 16), 0), .2), (jaw, .95, .60)), flats(1.6, 251, 1, 2, 1, 1), .15, 50), 1.6, end=-46, fade=.3)
@sfx('dispatch_container_drop', 3, q=3)
def _(r, i):
    """Four tonnes of empty box from ten metres. Empty is what makes it loud."""
    d = 3.0; h = blow(r, d, join(plate(6, 2.4, .004, r, 1.7, 420, .95, 5000, 22, keep=260, tilt=.1), plate(2.4, 2.4, .02, r, .8, 800, .95, 6000, 40, keep=90) + (.6,)), HUGE, (88, 29, .05, .22), ((0, .0007, 1), (.075, .0009, .7), (.24, .0012, .4)), .7, 5.5); return finish(space(mix((h, 1), (pebbles(r, 1.1, 60, .8), .20, .01), (crumple(r, .4, 30, .25, 300, 3500), .3, .01), (groan(r, 1.2, 38, lattice(r, 84, 14, .9)), .2, .4), (clatter(r, 1.6, 8, (300, 2600), (.05, .4)), .13, .25)), flats(2.4, 254 + i, 1.2, 2.4, 1, 1), .2, 32), 1.5, end=-48, fade=.6)
@sfx('dispatch_wire_drop', 2, q=3)
def _(r, i):
    """A span let out of its tensioners: the crack of the catch, a weight running down, forty metres of copper singing down a fifth as it slackens."""
    d = 2.4; t = T(d); s = sum(np.sin(phase(147 * k * 2 ** (-.58 * np.minimum(t / 1.1, 1) ** .8) * (1 + .004 * np.sin(phase(np.full(N(d), 5.5)))))) * a * np.exp(-t * (.9 + .35 * k)) for k, a in ((1, .7), (2, 1), (3, .8), (4, .7), (5, .5), (7, .4), (9, .3), (12, .2))); at = .05 + np.cumsum(np.linspace(.045, .018, 16)); return finish(space(mix((clack(r, 740 * jit(r), .1, .0004, 135, 1.2, .3, .3, 4), 1), (norm(s, 0), .55, .005), (norm(chainrun(r, .8, 0, at=at), 0), .3), (violet(r, 1.6, curve(1.6, (0, 0), (.7, .3), (1.3, 1), (1.6, 0))), .34, .7), (whoosh(r, .9, 140, 900, .8), .3, .1)), flats(1.8, 257, 1, 2.4, 1, 1), .16, 60), 1.6, end=-46, fade=.4)
@sfx('dispatch_wire_loop', 1, loop=True, q=4)
def _(r, i):
    d = 3.0; n = N(d); g = np.abs(np.sin(ptone(np.full(n, 50.0)))) ** 5; lo = sum(np.sin(ptone(np.full(n, 50.0 * k)) + r.uniform(0, 6)) / k ** .5 for k in (1, 2, 3, 4, 6, 8, 11, 14)); hi = sum(np.sin(ptone(1180 * k * (1 + .008 * wander(d, 9, r, True)))) * a for k, a in ((1, 1), (1.5, .7), (2.01, .5), (3.02, .25))); return dense(lsat(unit(lo) * .34, 2.2) + unit(hi) * .07 * (1 + .5 * wander(d, 6, r, True)) + unit(lnoise(d, band(1500, 9000), r) * g) * .22 + unit(sparks(r, d, 160, 1600, 9000, True)) * .16 + unit(lsvf(lnoise(d, band(60, 1500, -.4), r), 420 * 2 ** (.5 * wander(d, 2, r, True)), 2, 'bp')) * .14)
@sfx('dispatch_arc', 4, q=3)
def _(r, i):
    """The line reaching down to the ground. A crack with no body, a tearing half second, a slap back off the walls."""
    d = 1.5; c = burst(r, .5, [(90, .3, 1), (260, .22, 2), (800, .15, 2), (2600, .1, 3), (8000, .06, 1)], .00015); e = curve(d, (0, 1), (.05, .5), (.09, .95), (.2, .4), (.26, .8), (.55, .15), (d, 0)); return finish(space(mix((sat(c, 2.2), 1), (nwave(.3, .0006), .5), (arcing(r, d, e), .75, .002), (thump(.6, 150, 40, .025, .1), .7), (pebbles(r, .7, 26, .5), .14, .05)), flats(2.0, 258 + i % 3, 1.5, 2.6, 1, 1), .24, 60), 1.8, end=-46, fade=.4)
@sfx('dispatch_feeder_break', 3, q=3)
def _(r, i):
    """A stack of porcelain insulators coming apart under load. The pottery is the last thing to land."""
    d = 2.8; x = punch(boom(r, .9, (170 * jit(r), 46, .025, .1, 1), [(70, .45, 0), (190, .38, 1), (550, .28, 2), (1700, .2, 3), (5200, .12, 2), (11000, .08, 0)], .004), STEEL, .1, 5); p = np.zeros(N(1.9)); [add(p, modal(.3, r.uniform(900, 3600) * np.array([1, 1.63, 2.41, 3.3]), [1, .6, .4, .2], r.uniform(.03, .10)), min(t, 1.55), r.uniform(.25, 1)) for t in np.sort(r.beta(1.3, 2.2, 34)) * 1.6]; dn = 420 * np.exp(-T(1.4) / .5) + 40; return finish(space(mix((x, 1), (arcing(r, 1.2, curve(1.2, (0, 1), (.12, .4), (.3, .9), (.36, .1), (1.2, 0))), .5, .01), (norm(p, 0), .42, .05), (norm(sat(np.sin(phase(dn)) + .5 * np.sin(phase(dn * 3)), 2) * dec(1.4, .45), 0), .24, .03), (railring(r, 147, 1.6, 1.9), .16, .01)), flats(2.2, 261 + i, 1.2, 2.4, 1, 1), .2, 45), 1.5, end=-48, fade=.5)
@sfx('dispatch_descend', 1, q=3)
def _(r, i):
    """The cabin comes down the mast for a look: pawls going by, two gongs, the weight arriving at 3.2 s."""
    d = 5.0; L = 3.3; pw = np.zeros(N(L)); [add(pw, clack(r, 520 - 40 * t, .1, .0006, 125, 1.2, .2, .25, 4), t, .8) for t in np.arange(.12, 3.05, .156)]; f = 72 + 26 * np.sin(np.pi * T(L) / L); mt = norm(sat(np.sin(phase(f)) + .6 * np.sin(phase(3 * f)) + .3 * np.sin(phase(11 * f)), 1.8) * curve(L, (0, 0), (.2, 1), (3.1, 1), (L, 0)), 0); stop = blow(r, 1.7, join(plate(5, 3, .04, r, 1.4, 560, .95, 5000, 24, keep=200), bar(98, r, 1.4, 900, ratios=DISC) + (.6,)), HUGE, (88, 28, .05, .22), ((0, .0009, 1), (.12, .001, .5)), .5, 5)
    return finish(space(mix((clack(r, 420, .18, .0008, 100, 1.4, .3, .45, 4), 1), (mt, .42, .02), (norm(pw, 0), .5), (groan(r, 2.6, 26 + 12 * np.sin(np.pi * T(2.6) / 2.6), lattice(r, 58, 20, 1.6)), .4, .4), (pair(r, .5, .625, 2.4, 2, 1), .26, .95), (stop, .95, 3.2), (relays(r, 1.0, np.sort(r.uniform(0, .8, 18))), .2, 3.4), dur=d), flats(3.0, 264, 1.2, 3, 1.1), .2, 35), 1.5, end=-50, fade=.8)
@sfx('dispatch_beam_charge', 1, q=4)
def _(r, i):
    """1.2 s: every lamp drawing at once, climbing to the pitch the beam holds."""
    d = 1.35; u = np.minimum(T(d) / 1.2, 1); f = 295 * 4 ** (u ** 1.2); e = curve(d, (0, .05), (1.2, 1), (d, 0)); rl = relays(r, d, 1.2 - 1.15 * .80 ** np.arange(18), 1900); return finish(space(mix((violet(r, d, e, f), .9), (norm(unit(svf(pink(d, r), f, 5, 'bp')) * e ** 1.5, 0), .3), (norm(rl, 0), .3), (gong(r, G4, 1.2, .8, 1), .35)), flats(1.4, 265, 1, 2, 1, 1), .14, 80), 1.7, end=-46, fade=.12)
@sfx('dispatch_beam_loop', 1, loop=True, q=4)
def _(r, i):
    d = 3.0; n = N(d); g = .5 + .5 * np.sin(ptone(np.full(n, 25.0))); v = sum(np.sin(ptone(1180 * k * (1 + .004 * wander(d, 8, r, True)))) * a for k, a in ((.25, 1.2), (.5, 1), (.75, .6), (1, .7), (1.5, .35), (2.01, .25))); return dense(lsat(unit(v) * .34 * (.75 + .25 * g), 2.0) + unit(lnoise(d, band(1200, 9000), r)) * (.6 + .4 * g) * .17 + lsat(unit(sum(np.sin(ptone(np.full(n, 50.0 * k)) + r.uniform(0, 6)) / k ** .6 for k in (1, 2, 3, 5, 7))) * .26, 1.8) + roar(r, d, 60, 1500, -.5, .35, (8, 40)) * .15 + unit(sparks(r, d, 90, 1800, 9000, True)) * .08)
@sfx('dispatch_overheat', 1, q=3)
def _(r, i):
    """The timetable runs out: breakers in a row, the arms swing up on their weights, the lamps gasp. Five seconds are yours."""
    d = 4.0; br = np.zeros(N(1.1)); [add(br, clack(r, 760 - 70 * k, .12, .0005, 145 - 9 * k, 1.3, .3, .3, 4), .156 * k, 1 - .06 * k) for k in range(6)]; f = 1180 * 2 ** (-3.2 * np.minimum(T(2.4) / 2.0, 1) ** .7); arm = lambda: mix((clack(r, 390 * jit(r), .16, .0009, 104, 1.4, .15, .4, 3), 1), (railring(r, 523, .5, .7), .2)); return finish(space(mix((br, .9), (violet(r, 2.4, curve(2.4, (0, 1), (1, .5), (2.4, 0)), f), .45), (arm(), .75, .92), (arm(), .75, 1.08), (air(r, 2.6, .9, 500, 9000, .03), .4, .9), (gong(r, G4 / 2 * .985, 2.0, 1.6, 1), .3, 1.1), (groan(r, 1.8, 36 - 8 * T(1.8), lattice(r, 66, 16, 1.2)), .22, .5), dur=d), flats(2.4, 266, 1.1, 2.4, 1, 1), .18, 50), 1.5, end=-48, fade=.8)
@sfx('dispatch_hurt', 4, q=4)
def _(r, i):
    """Armoured glass and a gong hit from the wrong side."""
    h = blow(r, 1.2, join(plate(2.4, 1.6, .02, r, .8, 900, .95, 7000, 40, keep=140, tilt=.2), bar(G4 / 2 * jit(r, .03), r, .8, 1900, ratios=RAIL) + (.7,)), (-8, -2, 0, -1, -2, -3, -6, -10, -18), (150, 56, .02, .05), ((0, .0004, 1),), .6, 4.5); g = np.zeros(N(.6)); [add(g, modal(.18, r.uniform(2200, 6400) * np.array([1, 1.6, 2.5]), [1, .5, .3], r.uniform(.02, .07)), min(t, .4), r.uniform(.3, 1)) for t in r.exponential(.07, 11)]; return finish(space(mix((h, 1), (norm(g, 0), .22, .01), (relays(r, .5, np.sort(r.uniform(.03, .38, 7))), .3), (arcing(r, .4, curve(.4, (0, 1), (.4, 0))), .22)), flats(1.6, 268, 1.1, 2, 1, 1), .18, 50), 1.4, end=-46, fade=.35)
@sfx('dispatch_die', 1, q=3)
def _(r, i):
    """To the picture (src/dispatch/finale.js, everything 0.28 s late: the slow motion at the start bends sound less than time, measured against the real fight). The gong tries its two
    notes and the second one is wrong; from 1.0 the cabin hauls itself back up its mast, away from all this, while the lamps go out; at 4.3 the pinions strip;
    from 5.0 it runs down. The bang (5.95), the shutters and the blasts are sounds of their own, played by `dispatch:part`. Three last lamps at 7.2, 8.2, 9.2;
    then the clock, three times."""
    d = 13.2; lamps = np.zeros(N(9.8))
    for k, t in enumerate((.13, 1.88, 2.78, 3.58, 3.70, 3.81, 4.28, 7.24, 8.24, 9.24)): add(lamps, relaybox(r, 1700 - 80 * k), t, 1); add(lamps, arcing(r, .3, curve(.3, (0, 1), (.05, .3), (.12, .8), (.3, 0))), t, .4); add(lamps, gong(r, G4 * 2 ** (-k / 12), .7, .6, .5), t, .26)
    L = 3.35; u = T(L) / L; f = 58 + 44 * u + 5 * np.sin(phase(np.full(N(L), 6.5))) * u; up = norm(sat(np.sin(phase(f)) + .6 * np.sin(phase(3 * f)) + .35 * np.sin(phase(11 * f)), 2.2) * curve(L, (0, 0), (.15, .7), (3.2, 1), (L, 0)), 0); pw = np.zeros(N(L)); tt = .1
    while tt < L - .2: add(pw, clack(r, 470 * jit(r), .1, .0006, 120, 1.2, .2, .22, 4), tt, .8); tt += .17 + .07 * tt / L
    strip = blow(r, 1.4, join(plate(1.8, .8, .05, r, .9, 900, .95, 6500, 40, keep=140), bar(147, r, .9, 1500, ratios=DISC) + (.7,)), STEEL, (120, 44, .025, .08), ((0, .0005, 1), (.07, .0005, .8), (.13, .0006, .6), (.21, .0007, .5)), .6, 4.5); w = 0.98; tw = T(w); q = tw / w; sc = norm(bowed(.4 + .5 * q, 330 * np.minimum((w - tw) / .04, 1) * np.minimum(tw / .08, 1), (np.array([440, 663, 1040, 1720, 2650.]), np.array([1, .8, .7, .5, .3]), np.array([.35, .3, .25, .2, .15])), r, 3, .35), 0) * (.4 + .6 * q); run = np.zeros(N(w)); tt = 0.0
    while tt < w - .16: add(run, clack(r, 440 * jit(r), .1, .0006, 115, 1.3, .2, .15, 4), tt, .5 + .5 * tt / w); tt += .13 - .10 * (tt / w)
    ck = lambda g: clack(r, 720, .06, .0006, 200, 1.2, .1, .2, 3) * g; fire = norm(roar(r, 5.0, 45, 1300, -.55, .45, (4, 18)) * curve(5.0, (0, 0), (.6, 1), (5.0, 0)), 0)
    return finish(space(mix((gong(r, B4, 2.2, 1.8, 1), .6), (gong(r, G4 * 2 ** (-1.4 / 12), 2.6, 2.0, 1), .6, .42), (lamps, .6), (violet(r, 4.0, curve(4, (0, .8), (2, .5), (4, 0)), 1180 * 2 ** (-2.5 * T(4.0) / 4)), .22), (up, .30, .98), (pw, .5, .98), (groan(r, 2.6, 24 + 20 * T(2.6) / 2.6, lattice(r, 58, 20, 1.6)), .35, 1.4), (strip, .95, 4.28), (sc, .34, 4.98), (run, .6, 4.98), (whoosh(r, w + .05, 110, 1000, .95, 1, 2.2), .5, 4.98), (groan(r, 2.6, 34 - 9 * T(2.6), lattice(r, 50, 20, 1.8)), .35, 6.15), (fire, .22, 6.05), (ck(1), .5, 10.25), (ck(.85), .44, 11.25), (ck(.7), .38, 12.4), dur=d), flats(5.0, 270, 1.2, 4, 1.2), .22, 28), 1.4, end=-54, fade=.8)
