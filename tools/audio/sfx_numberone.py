"""Number One: the first machine the company ever owned, and the only one that was never given a voice. Foreman was diesel, the Auditor struck steel, Dispatch relays, the
Paymaster coin, the Chairman clockwork. This is a wall forty metres long: chain, picks, wet hydraulics, cast iron as thick as a door, all of it slow, none of it in any
doubt. It does not roar at anybody. It works, and the bell says at what."""
from parts import *
from sfx_guns import jit, boom
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown, collapse
from sfx_machines import whine, slab, groan, lattice
from sfx_yard import RAIL, plank, splinter, chainrun, relaybox, railring
from sfx_town import rubble, pour, iron, creak
from sfx_pit import E4, road, room_, chips, boulders, shaftbell
from voicing import STEEL, HUGE, BANG

def scraper(r, d, hz_=6.0, loop=True, dens=1.0):
    """A chain conveyor as wide as a man is long: flights dragged over a steel pan, one after the other, for ever."""
    n = N(d); x = np.zeros(n)
    for k, t in enumerate(every(d, 1 / hz_, r, .05)): add(x, mix((iron(r, (148, 162, 139, 171)[k % 4] * jit(r, .03), .16, .28, .0013), .6), (norm(chainrun(r, .16, 3, (600, 1500), .05), 0), .5), (thump(.16, 96, 52, .014, .035), .6)), t, (1, .7, .85, .6)[k % 4], loop)
    return unit(x) + .35 * unit((lring if loop else ring)(lnoise(d, band(150, 3200, -.4), r) * .3, bar(134, r, .2, 1400, ratios=RAIL)))
def ram(r, d, f0=62, up=1.0):
    """A chock raising or lowering: oil under a great deal of pressure going through a small hole."""
    u = T(d) / d; e = np.sin(np.pi * u) ** .5; f = f0 * 2 ** (.5 * up * u); return norm(unit(sum(np.sin(phase(f * k * (1 + .004 * wander(d, 12, r)))) * a for k, a in ((1, 1), (2, .8), (3, .6), (4, .4), (7, .25)))) * e * .6 + unit(svf(white(d, r), 900 + 1600 * e, 2.2, 'bp')) * e * .4 + unit(groan(r, d, 18 + 16 * u, lattice(r, 58, 14, .4))[:N(d)]) * e * .35, 0)

@sfx('numberone_horn', 2, q=2)
def _(r, i):
    """Not a horn. The winding bell, in the room with you, struck by something that can lift a pillar. The salt answers, and the chocks, which are standing against it, all hum."""
    d = 7.0; k = (1, .5)[i]; x = np.zeros((2, N(d))); add(x, stereo(shaftbell(r, 1, 6.6, 8.0)), 0, 1); add(x, stereo(shaftbell(r, 1, 6.6, 9.0, E4 / 2)), .004, .62 if i == 0 else .8); add(x, stereo(blow(r, 1.6, join(plate(2.2, 2.2, .06, r, .9, 460, .95, 4500, 24, keep=140), bar(82, r, 1.0, 900, ratios=DISC) + (.8,)), HUGE, (86, 28, .05, .24), ((0, .0010, 1),), .5, 5)), 0, .55)
    hm = sum(np.sin(phase(np.full(N(6.0), f) * (1 + .002 * wander(6.0, 3, r))) + r.uniform(0, 6)) * a for f, a in ((41.2, 1), (82.4, .9), (123.5, .5), (164.8, .5), (247, .3))) * curve(6.0, (0, 0), (.08, 1), (1.6, .5), (6.0, 0)); add(x, stereo(norm(hm, 0)), .03, .36); add(x, stereo(chips(r, 2.0, 22, 1.6), .4), .12, .05); return finish(space(x, room_(3.4, 60, 2), .26, 60), 1.5, end=-50, fade=1.6)
@sfx('numberone_loop', 1, loop=True, q=4)
def _(r, i):
    """At work, from the other end of the room: a chain that has not stopped since before anybody was born, pumps in threes, and the wall leaning on it."""
    d = 8.0; n = N(d); p = np.zeros(n)
    for k, t in enumerate(every(d, 1 / 3, r, .02)): add(p, mix((thump(.34, 82, 44, .022, .07, 1, 1.6, .003), 1), (clack(r, 320 * jit(r, .05), .08, .0016, 96, 1.4, .05, .22, 3), .45)), t, (1, .72, .58)[k % 3], True)
    mt = whine(r, d, 41.2, .003, 1, ((1, 1), (2, 1), (3, .7), (4, .5), (6, .35), (9, .2))); gr = np.zeros(n); [add(gr, groan(r, 2.0, 9 + 5 * np.sin(np.pi * T(2.0) / 2.0), lattice(r, 47 * jit(r, .08), 16, 1.0)), t, r.uniform(.6, 1), True) for t in (.8, 5.1)]
    return lsat(unit(p) * .26 + unit(mt) * .17, 1.9) + unit(scraper(r, d)) * .11 + unit(gr) * .06 + unit(lnoise(d, band(35, 300, -.6), r)) * .12
@sfx('numberone_shearer_loop', 1, loop=True, q=4)
def _(r, i):
    """Two metres of drum with sixty picks in it, going along the foot of the wall and taking half a metre of it away. Tons a minute, and the pan carries it off."""
    d = 4.0; n = N(d); m = .4 + .6 * np.abs(np.sin(ptone(np.full(n, 3.25)))) ** 1.1; hit = np.zeros(n); [add(hit, mix((thump(.16, 138, 64, .012, .034), 1), (clack(r, 700 * jit(r, .15), .04, .0007, 170, 1.1, .15, .1, 3), .45)), t, r.uniform(.5, 1), True) for t in every(d, 1 / 19.5, r, .15)]
    return lsat(unit(crunch(r, d, 4600, 380, 6200, .7) * m) * .24 + unit(hit) * .26 + unit(whine(r, d, 55, .012, 3, ((1, 1), (2, .9), (3, .8), (4, .5), (7, .4), (12, .2)))) * .20, 2.4) + unit(scraper(r, d, 5.0)) * .10 + unit(lnoise(d, band(40, 260, -.4), r) * m) * .16
@sfx('numberone_servo', 4, q=3)
def _(r, i):
    """A slew ring four metres across, or a boom thinking about where to be next."""
    d = r.uniform(1.2, 1.7); e = curve(d, (0, 0), (.15, 1), (d * .75, .85), (d, 0)); return finish(space(mix((ram(r, d, 58 * jit(r, .1), 1 if i % 2 else -.7), .9), (norm(ring(bp(white(d, r), 60, 1800) * e * (.5 + .5 * np.abs(np.sin(phase(np.full(N(d), 17.0))))), bar(92 * jit(r), r, .25, 900, ratios=RAIL)), 0), .55), (clack(r, 330 * jit(r), .14, .0013, 100, 1.4, .08, .35, 4), .6), (creak(r, d, 14, 30, 126 * jit(r, .1), 13, .3), .4), (thump(.5, 86, 40, .03, .1), .7, d * .82), dur=d + .4), room_(1.8, 62), .18, 45), 1.5, end=-46, fade=.35)
@sfx('numberone_block', 3, q=3)
def _(r, i):
    """A ton of salt, cut square, from the far side of the room. Heard at the place where it stops."""
    d = 2.6; return record(space(mix((burst(r, 1.0, [(46, .55, 5), (105, .45, 5), (260, .30, 3), (700, .20, 2), (2000, .13, 1), (5600, .08, -2)], .002), 1), (thump(1.0, 96 * jit(r), 30, .045, .17, 1, 2, .002), 1.1), (boulders(r, 1.3, 7, .7), .6, .05), (chips(r, 1.6, 44, 1.0), .34, .02), (norm(crunch(r, 1.6, curve(1.6, (0, 5200), (.2, 1600), (1.6, 20)), 800, 7000, .6), 0), .36, .004), dur=d), room_(2.2, 64), .22, 45), (0, 0, -1, -2, -3, -5, -6, -10, -18), (-20, 4, .004, .13), 1.7, -48, .5, 28, .15)
@sfx('numberone_boom', 3, q=3)
def _(r, i):
    """A boom comes down its lane: eleven metres of box girder with a head on it. The air first, then the floor."""
    d = 2.8; return finish(space(mix((ram(r, .5, 76, 1.4), .4), (whoosh(r, .60, 60, 900, .75, 1, 2), .8), (norm(ring(white(.6, r) * curve(.6, (0, 0), (.45, 1), (.6, 0)), bar(74, r, .3, 700, ratios=np.arange(1, 8) * 1.)), 0), .4), (blow(r, 1.8, join(plate(2.6, 1.4, .05, r, 1.0, 460, .95, 4800, 24, keep=170), bar(88 * jit(r), r, 1.1, 900, ratios=DISC) + (.8,)), HUGE, (90, 27, .05, .22), ((0, .001, 1), (.07, .0013, .5)), .65, 6), 1, .42), (boulders(r, 1.2, 6, .6), .45, .46), (rubble(r, 1.4, 34, .9), .3, .45), (norm(chainrun(r, 1.0, 12, (500, 1500), .08), 0), .16, .5), dur=d), room_(2.4, 66), .20, 40), 1.6, end=-48, fade=.6)
@sfx('numberone_boom_stick', 2, q=3)
def _(r, i):
    """And into a pillar, up to the shoulder. The motor goes on pulling at it: that is four seconds, and they are yours."""
    d = 3.6; f = 46 + 9 * np.abs(np.sin(phase(np.full(N(2.8), 1.35)))); st = norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, 1), (2, .9), (3, .8), (5, .5), (8, .3))), 2.4) * np.abs(np.sin(phase(np.full(N(2.8), .675)))) ** .6 * curve(2.8, (0, 0), (.1, 1), (2.2, .8), (2.8, 0)), 0)
    return finish(space(mix((blow(r, 1.4, join(bar(104 * jit(r), r, .5, 900, ratios=DISC), plate(2, 1.2, .05, r, .5, 460, .95, 4000, 26, keep=120) + (.7,)), HUGE, (94, 30, .045, .18), ((0, .0016, 1), (.06, .0018, .6)), .8, 6), 1), (norm(crunch(r, 1.4, curve(1.4, (0, 5000), (.35, 2600), (1.4, 40)), 350, 3400, .7), 0), .26, .01), (boulders(r, 1.6, 8, 1.2), .5, .1), (st, .42, .5), (creak(r, 2.0, 12, 22, 92, 13, .4), .4, .8), (chips(r, 2.6, 26, 2.2), .15, .4), dur=d), room_(2.2, 68), .18, 40), 1.6, end=-48, fade=.6)
@sfx('numberone_cut_loop', 1, loop=True, q=4)
def _(r, i):
    """Robbing: a head working inside a pillar. The pillar can be heard to mind."""
    d = 4.0; n = N(d); m = .4 + .6 * np.abs(np.sin(ptone(np.full(n, 6.5)))); gr = np.zeros(n); [add(gr, groan(r, 1.4, 13 + 16 * T(1.4), lattice(r, 52 * jit(r, .1), 14, .8)), t, 1, True) for t in (.3, 2.3)]; hit = np.zeros(n); [add(hit, thump(.16, 124, 58, .013, .036), t, r.uniform(.5, 1), True) for t in every(d, 1 / 13, r, .2)]
    return lsat(unit(crunch(r, d, 3800, 320, 5000, .7) * m) * .25 + unit(hit) * .24 + unit(whine(r, d, 49, .02, 4, ((1, 1), (2, 1), (3, .8), (5, .5), (8, .3)))) * .20, 2.4) + unit(gr) * .12 + unit(rubble(r, d, 60, d * .98)) * .04
@sfx('numberone_lock', 2, q=3)
def _(r, i):
    """A chock takes hold of a prop: a collar, a bolt, pressure. It learns."""
    d = 1.5; return finish(space(mix((ram(r, .5, 88, .8), .45), (blow(r, .9, bar(176 * jit(r), r, .4, 1500, ratios=RAIL), STEEL, (112, 48, .02, .06), ((0, .0007, 1), (.045, .0009, .6)), .4, 4.5), 1, .34), (clack(r, 640 * jit(r), .1, .0006, 150, 1.2, .2, .3, 4), .5, .47), (air(r, .4, .09, 600, 6000, .006), .3, .5), dur=d), room_(1.6, 70), .15, 60), 1.5, end=-46, fade=.35)
@sfx('numberone_pump_break', 2, q=3)
def _(r, i):
    """A pump under ten tons of roof. The casing goes, then what was in it: oil at two hundred atmospheres, and a flywheel leaving."""
    d = 4.6; x = punch(boom(r, 1.4, (118 * jit(r), 32, .05, .2, 1.1), [(48, .9, 2), (125, .7, 3), (340, .5, 2), (950, .32, 2), (2800, .19, 0), (7500, .09, -3)], .010, 3), HUGE, .15, 5.5); fw = norm(sum(np.sin(phase(190 * k * 2 ** (-2.2 * T(2.6) / 2.6))) * a for k, a in ((1, 1), (2, .6), (3, .5), (5, .3))) * (.6 + .4 * np.sin(phase(14 * 2 ** (-2.0 * T(2.6) / 2.6)))) * curve(2.6, (0, 0), (.05, 1), (2.6, 0)), 0)
    return finish(space(mix((x, 1), (norm(ring(hitpulse(N(2.2), 0, .0008), bar(134 * jit(r), r, 1.6, 1100, ratios=DISC)), 0), .42, .004), (air(r, 2.2, .7, 350, 7000, .01, .7), .55, .05), (norm(lathe_(r, 1.6), 0), .25, .1), (fw, .35, .10), (clatter(r, 2.4, 16, (260, 3200), (.05, .5)), .28, .15), (boulders(r, 1.2, 5, .7), .4, .1), dur=d), room_(2.8, 72), .22, 38), 1.6, end=-50, fade=.9)
def lathe_(r, d): return svf(white(d, r), 500 + 1800 * np.exp(-T(d) / .5), 1.6, 'bp') * dec(d, .5, .02)
@sfx('numberone_housing_break', 3, q=3)
def _(r, i):
    """A joint: a cast housing cracked like a bell, and the pin, which is as thick as a leg, on the floor."""
    d = 3.0; pin = np.zeros(N(1.8)); t, g, a = 0.0, .32, 1.0
    while t < 1.6 and a > .05: add(pin, norm(ring(hitpulse(N(.7), 0, .0006), bar(312 * jit(r, .01), r, .45, 2400, ratios=FREE_BAR[:6])), 0) + .5 * thump(.7, 110, 60, .012, .04), t, a); t += g; g *= .68; a *= .6
    x = punch(boom(r, .9, (150 * jit(r), 42, .028, .10, 1), [(60, .5, 1), (170, .4, 2), (480, .28, 2), (1450, .18, 2), (4600, .1, 0)], .006), BANG, .12, 5); return finish(space(mix((x, 1), (norm(ring(hitpulse(N(1.8), 0, .0006), bar(162 * jit(r), r, 1.2, 1500, ratios=DISC)), 0), .5, .003), (air(r, 1.0, .25, 500, 8000, .004), .42, .02), (crumple(r, .4, 24, .2, 350, 3600), .3, .01), (norm(pin, 0), .42, .42), (clatter(r, 1.6, 9, (420, 3600), (.04, .3)), .2, .15), dur=d), room_(2.2, 74), .20, 42), 1.55, end=-48, fade=.6)
@sfx('numberone_booms_dead', 1, q=3)
def _(r, i):
    """Both of them hang. The rams bleed off, the heads touch the floor, one, two, and swing."""
    d = 7.0; x = np.zeros((2, N(d)))
    for k, (t0, p) in enumerate(((0, -.6), (.8, .6))):
        add(x, stereo(air(r, 1.6, .45, 300, 4500, .03, .8), p), t0, .32); add(x, stereo(ram(r, 1.3, 70, -1.6), p), t0, .45); add(x, stereo(blow(r, 2.0, join(plate(2.8, 1.2, .05, r, 1.1, 440, .95, 4200, 22, keep=130), bar((92, 84)[k], r, 1.2, 900, ratios=DISC) + (.8,)), HUGE, (86, 26, .05, .22), ((0, .0012, 1), (.09, .0015, .45)), .6, 5.5), p), t0 + 1.15, 1); add(x, stereo(rubble(r, 1.2, 20, .8), p), t0 + 1.18, .2)
        for t, a in ((2.6, .5), (4.0, .32), (5.2, .18)): add(x, stereo(creak(r, 1.1, 7, 14, (104, 95)[k], 13, .34), p), t0 + t - .5, a * .8); add(x, stereo(norm(chainrun(r, .5, 6, (500, 1300), .08), 0), p), t0 + t, a * .3)
    return finish(space(x, room_(3.0, 76, 2), .22, 38), 1.45, end=-50, fade=1.0)
@sfx('numberone_cowl_off', 1, q=3)
def _(r, i):
    """Forty metres of guard plate, bolt by bolt from both ends to the middle, and then all of it, forwards. Behind it something has been turning the whole time."""
    d = 6.4; b = np.zeros((2, N(d))); [add(b, stereo(mix((clack(r, 780 * jit(r, .08), .1, .0004, 170, 1.2, .35, .3, 4), 1), (railring(r, 420 * jit(r, .06), .4, .6), .4)), (-1 if k % 2 else 1) * (.95 - .07 * k)), .09 * k * .97 ** k, .45 + .03 * k) for k in range(13)]
    p = join(plate(7, 2.2, .02, r, 2.2, 360, .92, 5000, 18, keep=230, tilt=.1), bar(76, r, 1.6, 900, ratios=DISC) + (.6,)); add(b, stereo(groan(r, 1.0, 12 + 40 * T(1.0) ** 2, lattice(r, 52, 18, 1.0))), .85, .5); add(b, stereo(blow(r, 3.6, p, HUGE, (80, 25, .06, .28), ((0, .0009, 1), (.06, .001, .8), (.17, .0012, .6), (.36, .0013, .35)), .8, 6)), 1.65, 1); add(b, stereo(clatter(r, 2.6, 16, (260, 3000), (.06, .6)), .2), 1.8, .22); add(b, stereo(rubble(r, 1.6, 34, 1.2)), 1.7, .22)
    e = curve(4.2, (0, 0), (1.6, 1), (2.6, .8), (4.2, 0)); add(b, stereo(norm(sat(sum(np.sin(phase(np.full(N(4.2), 55.0) * k * (1 + .05 * e))) * a for k, a in ((1, 1), (2, .8), (3, .8), (4, .5), (7, .3))), 2) * e * (.6 + .4 * np.sin(phase(np.full(N(4.2), 6.5)))), 0)), 2.1, .4); return finish(space(b, room_(3.2, 78, 2), .22, 36), 1.5, end=-50, fade=1.0)
@sfx('numberone_drum_loop', 1, loop=True, q=4)
def _(r, i):
    """The core, bare: a drum two metres across at full speed with nothing to cut. The picks sing. An E and a B, near enough, and a great deal under them."""
    d = 3.0; n = N(d); a = np.abs(np.sin(ptone(np.full(n, 13.0)))) ** 2; v = sum(np.sin(ptone(f * (1 + .004 * wander(d, 4, r, True)))) * g for f, g in ((41.2, .9), (82.4, 1), (123.5, .8), (164.8, .6), (247, .5), (329.6, .35), (494, .3))); return lsat(unit(v) * .30 * (.7 + .3 * a), 2.6) + unit(lsvf(lnoise(d, band(180, 5000, -.3), r), 600 + 1500 * a, 1.1, 'bp')) * .20 + unit(sparks(r, d, 260, 1500, 7000, True)) * .025 + unit(lnoise(d, band(35, 220, -.4), r)) * .15
@sfx('numberone_choke', 2, q=3)
def _(r, i):
    """Too much at once. The drum stalls with a bang in the gears, tries again twice, and stands there glowing: ticks, smoke, a belt slipping on something. Five seconds."""
    d = 5.4; f = lambda L, a, b: np.interp(T(L) / L, (0, 1), (a, b)); s = np.zeros(N(d))
    for t, L, a in ((.0, 1.1, 1), (1.7, .7, .55), (2.9, .5, .35)): u = T(L) / L; add(s, norm(sat(sum(np.sin(phase(f(L, 196, 84) * k)) * g for k, g in ((1, .8), (2, 1), (3, .9), (5, .6), (8, .35))), 1.8) * curve(L, (0, 0), (.02, 1), (L * .7, .8), (L, 0)), 0), t, a); add(s, blow(r, .8, bar(122 * jit(r), r, .5, 1300, ratios=DISC), HUGE, (102, 36, .03, .1), ((0, .0009, 1), (.04, .001, .6)), .6, 5), t + L * .86, a)
    tk = np.zeros(N(4.2)); [add(tk, modal(.1, r.uniform(1500, 4200) * np.array([1, 1.6, 2.5]), [1, .5, .3], [.022, .014, .008], .5), t, r.uniform(.3, 1)) for t in np.sort(r.uniform(0, 4.0, 26))]
    return finish(space(mix((s, 1), (norm(crunch(r, 1.0, curve(1.0, (0, 4500), (.6, 2000), (1.0, 20)), 450, 5500, .7), 0), .45), (norm(svf(hp(white(4.6, r), 700), 2600 * np.exp(-T(4.6) / 1.8) + 500, .8) * curve(4.6, (0, 0), (.3, 1), (4.6, 0)), 0), .24, .5), (tk, .18, 1.0), (norm(bowed(.4 * np.ones(N(1.6)), 260 * np.sin(np.pi * T(1.6) / 1.6) ** 1.4, (np.array([410, 690, 1130, 1810.]) * jit(r, .05), np.array([1, .8, .5, .3]), np.array([.2, .16, .1, .07])), r, 4, .4), 0), .20, .4), dur=d), room_(2.4, 80), .18, 42), 1.5, end=-48, fade=.8)
@sfx('numberone_hurt', 4, q=3)
def _(r, i):
    """Struck somewhere it can feel: casting, chain, a cough of oil. It does not break the rhythm."""
    h = blow(r, 1.4, join(bar(142 * jit(r, .06), r, .8, 1700, ratios=DISC), plate(2, 1.4, .04, r, .6, 640, .95, 6000, 34, keep=120) + (.7,)), HUGE, (112, 40, .028, .08), ((0, .0006, 1), (.05, .0008, .4)), .55, 5); return finish(space(mix((h, 1), (air(r, .5, .10, 500, 6500, .004), .30, .01), (norm(chainrun(r, .6, 6, (600, 1700), .07), 0), .2, .03), (chips(r, .8, 12, .5), .14, .03), (ram(r, .4, 70, -.9), .25, .02)), room_(1.8, 82), .18, 48), 1.5, end=-46, fade=.35)
@sfx('numberone_die', 1, q=3)
def _(r, i):
    """Ten seconds, `numberone:dying` to `numberone:dead`, cut to src/numberone/finale.js. The drum runs down in four and a half, every turn a little later than the last; from 3.0 the chocks sink
    a hand's breadth, all of them together, and at 4.6 they hold. The pan stops with a clank that nobody expected to miss. The lamps go out at 5.6 and 6.6, and the big one, which has been
    looking at you, at 8.7. After that one can hear the salt tick. (The two last strokes of the bell are not in here: they are a line.)"""
    d = 12.0; b = np.zeros((2, N(d))); L = 4.7; u = T(L) / L; f = 41.2 * (1 - u) ** .75 + 5; run = norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, 1), (2, 1), (3, .8), (4, .5), (7, .35), (12, .2))), 2.2) * (1 - u) ** .5, 0); add(b, stereo(run * curve(L, (0, 0), (.03, 1), (L - .1, .9), (L, 0))), 0, .55)
    t, g = .05, .100
    while t < 4.55: a = 1 - .15 * t; add(b, stereo(mix((thump(.3, 104, 46, .02, .055), 1), (clack(r, 420 * jit(r, .08), .07, .0011, 118, 1.2, .1, .2, 3), .5), (chips(r, .2, 4, .1), .3)), .2 * math.sin(3 * t)), t, .5 * a); t += g; g *= 1.105
    t, g = .1, .17
    while t < 5.0: add(b, stereo(iron(r, 150 * jit(r, .06), .2, .32, .0013), .4 * math.sin(5 * t)), t, .22 * (1 - .12 * t)); t += g; g *= 1.09
    add(b, stereo(iron(r, 138, .9, 1.4, .0012)), 5.2, .34); add(b, stereo(norm(chainrun(r, .8, 9, (500, 1400), .08), 0)), 5.22, .16)
    add(b, stereo(lp(ram(r, 1.5, 64, -1.2), 650)), 3.0, .34); add(b, stereo(lp(air(r, 1.8, .6, 250, 3800, .05, .8), 1500)), 3.05, .06); add(b, stereo(groan(r, 1.7, 11 - 3 * T(1.7), lattice(r, 40, 20, 1.4))), 3.0, .5); add(b, stereo(thump(2.0, 60, 25, .07, .42)), 4.6, 1.0); add(b, stereo(rubble(r, 1.8, 28, 1.4)), 4.62, .2)
    for t, p, g in ((5.6, -.7, .6), (6.6, .7, .6), (8.7, 0, 1)): h = 100 * 2 ** (-1.6 * T(.7) / .7); add(b, stereo(mix((relaybox(r, 1000), 1), (thump(.3, 120, 62, .012, .04), .8), (norm(np.sin(phase(h)) * curve(.7, (0, 1), (.7, 0)), 0), .35, .01)), p), t, .42 * g)
    for t in (7.5, 9.9, 10.9): c = mix((modal(.12, np.array([1350, 2240, 3700]) * jit(r, .15), [1, .6, .35], [.02, .013, .008], .6), .7), (thump(.12, 200, 118, .006, .018), .5)); add(b, stereo(c, r.uniform(-.6, .6)), t, .22)
    return finish(space(b, room_(3.4, 84, 2), .24, 38), 1.45, end=-56, fade=1.2)
