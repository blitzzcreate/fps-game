"""The Crown. Eight gilded arches twelve metres across with a ball on top, hung from a tower on four chains, and there is nobody in it. So everything it does has two sounds: the outside, which is brass and gold and a very good family (`gilt_`: an open fifth, F and C, that rings
as long as it likes), and the inside, which is a chair-lift motor, a wheel of valves and an empty space the size of a room (`hollow_`). Each phase takes some of the first away and leaves more of the second. Under the gilt it is salt, and where the gilt is off it sounds like the rest of the building.
It never sounds angry. It sounds as if it were being announced: a fanfare with one trumpet missing, the drum that goes before a proclamation, a stamp. The last thing it does is to put itself down, carefully, like something borrowed."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders
from sfx_air import tear, flap, skin, flaps_
from sfx_cut import lap_, splash, rush, stone, irn
from sfx_station import bubbles
from sfx_minster import naveir, cryptir, slush, fizz, saltblock, leadsheet, granite, column, bronze, drop11, leaddrop, oakboard
from voicing import STEEL, HUGE, BANG

F3 = 174.61
"""A crown, struck: hoops that agree on an F and a C and on nothing else."""
HOOPS = np.array([.5, .502, 1, 1.004, 1.498, 1.504, 2.02, 2.52, 3.01, 3.42, 4.27, 5.6]); HA = np.array([.6, .5, 1, .85, .8, .7, .55, .4, .4, .25, .18, .1]); HT = np.array([1.2, 1.15, 1, .95, .8, .75, .6, .42, .35, .25, .16, .09])
def gilt_(r, d=2.4, f=F3, t=2.2, w=.0006, v=1.0): return norm(ring(hitpulse(N(d), 0, w), (f * jit(r, .008) * HOOPS, HA * v ** (np.arange(12) * .12), t * HT)), 0) * v
def framem(r, f=61, t=1.1): return join(plate(4.4, 1.4, .02, r, t, 460, .95, 4600, 24, keep=150), bar(f * jit(r, .03), r, t, 1200, ratios=FREE_BAR) + (.8,))
def frame_(r, dur, pulses=((0, .0012, 1),), v=5.5, f=61, t=1.1): return blow(r, dur, framem(r, f, t), HUGE, (92, 31, .045, .17), pulses, .5, v)
def bigbang(r, d=1.0, f=136): return punch(boom(r, d, (f * jit(r), 39, .034, .13, 1), [(56, .5, 1), (160, .4, 2), (460, .28, 2), (1400, .18, 2), (4500, .1, 0)], .006), BANG, .12, 5)
def links(r, d, n, v=1.0, lo=260, hi=900): return norm(chainrun(r, d, n, (lo, hi), .11) + 1e-9, 0) * v
def hollow_(r, d, env, f=103.8):
    """The empty middle: a room with no walls, breathing."""
    return norm(sum(unit(svf(pink(d, r), f * k * (1 + .02 * wander(d, 2, r)), 22, 'bp')) * a for k, a in ((1, 1), (1.5, .7), (2.02, .5), (3.03, .25))) * env, 0)
def liftmotor(r, d, f0=34, f1=66): return norm(mix((servo(r, d, f0, f1, 19, .15, .2, .9, .025), 1), (norm(unit(whine(r, d, f1 * 6, .01, 3, ((1, 1), (2.01, .4)))) * np.sin(np.pi * T(d) / d) ** .5, 0), .14)), 0)
def trump(r, f, d, v=1.0, att=.03):
    """One state trumpet: narrow, bright, no vibrato, a small crack at the front of the note."""
    t = T(d); e = curve(d, (0, 0), (att, 1), (att + .10, .80), (max(d - .06, att + .11), .84), (d, 0)); g = f * (1 - .05 * np.exp(-t / .014)) * (1 + .0018 * wander(d, 7, r)); x = saw(g) + .6 * pulse(g * 1.001, width=.22); x = svf(x, np.minimum(f * (1.6 + 8.5 * e * v), 9000), .8); x = peak(peak(x, 1250, 5, 1.1), 2700, 5, 1.3); return norm(sat(x * e, 1.4), 0) * v
def tattoo(r, d, rate_=17, v=1.0):
    """A side drum with the snares on, a roll that comes nearer."""
    x = np.zeros(N(d + .2)); t = 0.0
    while t < d: u = t / d; add(x, mix((burst(r, .12, [(330, .05, 0), (1100, .05, 1), (3600, .045, 2), (9000, .03, 0)], .0002), 1), (thump(.12, 215, 160, .02, .03), .7)), t, (.25 + .75 * u) * r.uniform(.8, 1)); t += 1 / rate_ * jit(r, .06)
    return norm(x, 0) * v

@sfx('crown_horn', 1, q=3)
def _(r, i):
    """The fanfare. It was written for three. The first and the second play their parts as they always have, and where the third should come in at the top there is a rest, and everybody leaves room for it. Then drums, and eight hoops of gold ring by themselves."""
    d = 7.6; b = np.zeros((2, N(d))); F4, C5, F5, A5, Eb5 = 349.2, 523.25, 698.5, 880.0, 622.3
    A1 = ((0, C5, .16), (.20, C5, .10), (.32, C5, .10), (.44, F5, .60), (1.24, F5, .16), (1.44, A5, .62), (2.30, F5, .16), (2.50, Eb5, .55), (3.10, C5, 1.55)); A2 = ((0, F4, .16), (.20, F4, .10), (.32, F4, .10), (.44, C5, .60), (1.24, C5, .16), (1.44, F5, .62), (2.30, C5, .16), (2.50, 466.2, .55), (3.10, F4, 1.55))
    for A_, p, v in ((A1, -.45, 1), (A2, .05, .9)): [add(b, stereo(trump(r, f, L, v), p), t, .52) for t, f, L in A_]
    for t in (.44, 1.44, 3.10): add(b, stereo(gilt_(r, 3.4, F3, 2.6, .0014)), t, .30); add(b, stereo(frame_(r, 1.4, v=4, f=72)), t, .38)
    add(b, stereo(tattoo(r, .62, 17), .5), 2.44, .24); add(b, stereo(links(r, 1.8, 11), -.1), 3.3, .16); add(b, stereo(hollow_(r, 3.8, np.sin(np.pi * T(3.8) / 3.8) ** 1.2)), 3.5, .22); return finish(space(b, fit(naveir(4.2, 1200, 2), N(4.2)), .42, 70), 1.4, end=-52, fade=1.6)
@sfx('crown_loop', 1, loop=True, q=5)
def _(r, i):
    """Being there. Gilt that has been rung and is still thinking about it, a chair-lift motor holding a brake, water in eight pipes that somebody has their hand on, and every four seconds an empty room breathes out."""
    d = 8.0; n = N(d); L = []; m = ptone(np.full(n, 24.0) * (1 + .008 * wander(d, 1.5, r, True)))
    for c in range(2): h = sum(np.sin(ptone(np.full(n, F3 * k)) + r.uniform(0, 6)) * a * (1 + .5 * wander(d, .5, r, True)) for k, a in ((1, 1), (1.004, .8), (1.498, .7), (2.02, .4), (3.01, .18))); L.append(unit(h) * .060 + unit(np.sin(m) + .5 * np.sin(m * 2) + .3 * np.sin(m * 11 + np.sin(m))) * .070 + unit(lsvf(lnoise(d, band(70, 1600, -.5), r), 210 * 2 ** (.6 * np.cos(ptone(np.full(n, .25)))), 2.5, 'bp')) * .085 + unit(bubbles(r, d, 60, 220, 900, True)) * .018)
    b = np.stack(L); [add(b, stereo(links(r, .8, 3), p), t, .05, True) for t, p in ((1.3, -.4), (4.9, .4), (6.6, 0))]; return b
@sfx('crown_chain_loop', 1, loop=True, q=4)
def _(r, i):
    """The chains of office, paying out and taking in: links as long as an arm over four iron wheels, and sixty tonnes going along under them without any hurry."""
    d = 4.0; x = np.zeros(N(d)); [add(x, norm(mix((norm(ring(hitpulse(N(.4), 0, .0009), bar(290 * jit(r, .05), r, .16, 1900, ratios=DISC[:8])), 0), 1), (thump(.2, 130, 70, .012, .035), .6)), 0), t, (1, .7, .85, .6)[k % 4], True) for k, t in enumerate(every(d, .25, r, .10))]; return lsat(np.stack([unit(lring(lnoise(d, band(60, 1800, -.5), r) * (.8 + .2 * wander(d, 9, r, True)), framem(r, 61, .4))) * .22 + unit(lsvf(lnoise(d, band(60, 900, -.4), r), 240 * 2 ** (.3 * wander(d, 1, r, True)), .9)) * .10 for _ in range(2)]) + stereo(unit(x) * .26 + unit(chainrun(r, d, 44, (420, 1300), .08, True)) * .12 + unit(whine(r, d, 210, .012, 3, ((1, 1), (2.01, .4), (3.02, .2)))) * .04), 1.6)
@sfx('crown_step', 4, q=3)
def _(r, i):
    """In person. An arch comes down on the floor like a church window with a horse behind it: gold on the outside, a tock of salt inside that, and iron."""
    d = 1.7; return finish(space(mix((frame_(r, 1.0, ((0, .0012, 1),), 5, 74, .6), 1), (gilt_(r, 1.6, F3 * (1, 1.12, .944, 1.06)[i], .7, .0010), .50), (saltblock(r, .4, 190, .07, .0014), .50, .004), (granite(r, .2, 620, .0008), .35), (links(r, .5, 3), .14, .10), (servo(r, .5, 46, 110, 13), .14, .05)), naveir(1.6, 1201), .16, 45), 1.5, end=-46, fade=.3)
@sfx('crown_writ', 4, q=3)
def _(r, i):
    """A disc of gold as big as a dinner plate, served: a flick, a ring, and a whirr that goes flat across the room."""
    d = 1.1; f = 1240 * jit(r, .05); L = .7; u = T(L) / L; return finish(space(mix((clack(r, 1500 * jit(r), .04, .0003, 260, .8, .25, .14, 3), .7), (norm(ring(hitpulse(N(.7), 0, .0002), (f * np.array([1, 1.004, 1.71, 2.6, 3.9]), np.array([1, .8, .6, .4, .25]), np.array([.30, .28, .16, .10, .06]))), 0), .85), (norm(svf(white(L, r), 3800 - 2200 * u, 2.2, 'bp') * (.45 + .55 * np.abs(np.sin(phase(34 - 12 * u)))) * np.minimum(1, u * 25) * (1 - u) ** 1.2, 0), .75, .01), (thump(.14, 190, 96, .010, .026), .5), dur=d), naveir(1.0, 1202), .12, 180), 1.5, end=-46, fade=.15)
@sfx('crown_seal_warn', 1, q=3)
def _(r, i):
    """What goes before a proclamation: a side drum, chains let go by the yard, and gold humming louder the nearer it is. 1.9 s, and its end is the stamp; src/audio/minster.js starts it as far in as leaves the time, or plays it slower."""
    L = 1.9; d = L + .04; u = T(L) / L; e = (.15 + .85 * u ** 1.4) * np.minimum(1, u * 50) * np.minimum(1, (1 - u) * 60); h = sum(np.sin(phase(F3 * k * 2 ** (.5 * u ** 2))) * a for k, a in ((1, 1), (1.498, .8), (2.02, .5), (3.01, .3))); b = stereo(norm(sat(h, 1.6) * e, 0)) * .55; add(b, stereo(fit(tattoo(r, L - .04, 19), N(L)), .1), 0, .62); add(b, stereo(fit(links(r, L, 26, 1, 320, 1200), N(L)) * e), 0, .50); [add(b[c], norm(svf(pink(L, r), 160 + 700 * u ** 2, 1.1, 'bp') * e * u, 0), 0, .55) for c in range(2)]; return finish(b, 1.45, end=-70, fade=.03)
@sfx('crown_seal', 2, q=3)
def _(r, i):
    """THE GREAT SEAL. Sixty tonnes, flat, on to one bay of a salt floor: a thud with a coat of arms on it. The hoops ring; then the bay, which has been approved, is not there."""
    d = 4.6; b = np.zeros((2, N(d))); add(b, stereo(bigbang(r, 1.3, 122)), 0, .85); add(b, stereo(frame_(r, 2.2, ((0, .002, 1), (.09, .002, .4)), 6, 50, 1.3)), 0, 1); add(b, stereo(thump(1.6, 106, 28, .06, .28, 1, 2, .001)), 0, 1.3); [add(b, stereo(gilt_(rng('seal', i, c), 4.0, F3 * (.5, .749)[c], 2.8, .0016), p), .01, .34) for c, p in enumerate((-.4, .4))]
    add(b, stereo(leadsheet(r, .6, 70, .004)), .02, .4); add(b, stereo(norm(boulders(r, 1.8, 9, .8, .95), 0), .1), .16, .5); [add(b, stereo(rubble(r, 1.6, 20, .9, 300, 2000), p), .08, .24) for p in (-.6, .6)]; add(b, stereo(splash(r, 1.3, 1.9)), .5, .28); return record(space(b, fit(naveir(3.4, 1203, 2), N(3.4)), .20, 38), (0, 0, -1, -1, -3, -5, -8, -13, -21), (-20, 4, .004, .16), 1.6, -48, 1.0, 26, push=8)
@sfx('crown_canopy_sag', 2, q=3)
def _(r, i):
    """Its own rain, on its own head. The cloth takes it, and takes it, and there is a bath up there, and then a pond; the ribs begin to talk. Shoot now."""
    d = 3.0; x = np.zeros(N(1.8)); [add(x, creak(r, .5, 9 + 3 * k, 18 + 4 * k, 150 * 1.12 ** k, 9, .11), .16 + .27 * k, .6 + .08 * k) for k in range(5)]; u = T(1.6) / 1.6; return finish(space(mix((norm(column(r, 1.6) * np.sin(np.pi * u) ** .5, 0), .60), (norm(svf(pink(1.7, r), 420 - 260 * T(1.7) / 1.7, 2.4, 'bp') * np.sin(np.pi * T(1.7) / 1.7) ** .6, 0), .6), (skin(r, .9, 44, 1.4, .24), 1.1, .35), (norm(x, 0), .85, .30), (norm(bubbles(r, 1.9, 200 * np.sin(np.pi * T(1.9) / 1.9) + 5, 180, 1000), 0), .55, .5), (gilt_(r, 2.2, F3 * 1.498, 1.4, .0012), .34, .62), dur=d), naveir(2.2, 1204), .18, 60), 1.45, end=-46, fade=.5)
@sfx('crown_canopy_tear', 1, q=3)
def _(r, i):
    """Four ribs, and that was all that was holding it. Forty metres of velvet with a lead lining goes from one end to the other, and everything that was in it comes down on what it was there to protect."""
    d = 5.4; b = np.zeros((2, N(d))); [add(b, stereo(tear(rng('velvet', c), 1.35, 260, 4200), p), .05 * c, .72) for c, p in enumerate((-.6, .6))]; add(b, stereo(skin(r, .9, 52, 1.4, .2)), .1, .8); add(b, stereo(bigbang(r, 1.1, 112)), 1.05, .55); [add(b, stereo(splash(rng('pond', c), 2.0, 2.8), p), 1.12 + .05 * c, .62) for c, p in enumerate((-.5, .5))]; add(b, stereo(norm(column(r, 1.6) * dec(1.6, .5, .02), 0)), 1.1, .6); add(b, stereo(norm(flaps_(r, 2.2, 6, np.linspace(1, .1, N(2.2)), .55, False), 0), .2), 1.4, .42); add(b, stereo(links(r, 1.8, 14), -.2), 1.3, .24); add(b, stereo(gilt_(r, 3.6, F3 * .749, 2.4, .002)), 1.08, .34)
    return record(space(b, fit(naveir(3.2, 1205, 2), N(3.2)), .20, 40), (-3, 0, 0, -1, -2, -3, -6, -10, -18), (-20, 4, .004, .16), 1.55, -48, 1.2, 28, push=7)
@sfx('crown_rib_break', 3, q=3)
def _(r, i):
    """A rib of the canopy. It looks like gold and goes off like gold for a twentieth of a second; then it is a stick of salt as long as a boat, and it breaks the way salt does; and a quarter of the cloth lets go of its water."""
    d = 3.0; return record(space(mix((bigbang(r, .9), .75), (gilt_(r, 2.2, F3 * 2.245, 1.1, .0004), .62), (burst(r, .12, [(700, .04, 0), (2200, .03, 2), (6500, .02, 1)], .0001), .8), (saltblock(r, .5, 240, .09, .0008), .9, .035), (norm(boulders(r, 1.5, 6, .6, 1.05), 0), .55, .16), (rubble(r, 1.6, 22, .8, 320, 2300), .45, .06), (tear(r, .35, 420, 4000), .35, .10), (splash(r, 1.4, 1.7), .45, .32), dur=d), naveir(2.2, 1206), .18, 42), (-1, 0, -1, -1, -2, -4, -6, -10, -17), (-20, 4, .003, .14), 1.6, -48, .8, 28, push=7)
@sfx('crown_gild', 3, q=3)
def _(r, i):
    """Gold leaf, on or off: a breath, a crackle as thin as it is, and a small shiver of thirds."""
    d = 1.6; x = np.zeros(N(1.2)); [add(x, norm(modal(.35, 2100 * 2 ** (r.random() * 1.4) * np.array([1, 1.5, 2.3]), [1, .5, .25], [.10, .06, .03], .4), 0), t, r.uniform(.3, 1)) for t in np.sort(r.beta(1.1, 1.8, 16) * .75)]; return finish(space(mix((norm(crunch(r, .7, 1500 * np.sin(np.pi * T(.7) / .7), 2600, 9500, .3), 0), .55), (norm(x, 0), .75), (norm(svf(white(.5, r), 4200, 1.2, 'bp') * np.sin(np.pi * T(.5) / .5), 0), .32), (gilt_(r, 1.4, F3 * 3, .6, .0003), .40, .04), dur=d), naveir(1.4, 1207), .16, 250), 1.35, end=-46, fade=.35)
@sfx('crown_plate_break', 3, q=3)
def _(r, i):
    """A plate off an arch: two metres of gilded salt, wet through. It parts like cake with a gong in it."""
    d = 3.4; return record(space(mix((bigbang(r, 1.1), .9), (gilt_(r, 2.8, F3 * (1.498, 1.335, 1.682)[i], 1.6, .0008), .60, .005), (slush(r, 1.1, dec(1.1, .28, .004), 1.7), .8, .02), (norm(boulders(r, 1.8, 9, .8, 1.0), 0), .75, .14), (rubble(r, 1.8, 26, .9, 280, 2100), .45, .05), (splash(r, 1.4, 1.6), .40, .30), (norm(clatter(r, 1.4, 6, (500, 2200), (.05, .24)), 0), .25, .2), dur=d), naveir(2.4, 1208), .18, 40), (-1, 0, 0, -1, -3, -5, -7, -11, -18), (-20, 4, .003, .15), 1.6, -48, .9, 28, push=7)
@sfx('crown_tribute', 2, q=3)
def _(r, i):
    """A collection. The empty middle draws breath, for a second, and all the loose things in the room lean that way; then it has you by the collar."""
    d = 2.4; L = 1.0; u = T(L) / L; M = 1.1; w = T(M) / M; coins = np.zeros(N(L)); [add(coins, norm(modal(.09, r.uniform(2400, 4200) * np.array([1, 2.3]), [1, .4], [.03, .015], .4), 0), t, .3 + .7 * t) for t in np.sort(np.sqrt(r.uniform(0, .8, 18)))]; return finish(space(mix((hollow_(r, L, u ** 1.4 * np.minimum(1, (1 - u) * 30), 103.8 * 2 ** (1.2 * u)), 1), (norm(svf(white(L, r), 500 + 3600 * u ** 2, 1.6, 'bp') * u ** 2, 0), .55), (norm(coins, 0), .30), (norm(sum(np.sin(phase(F3 * k * 2 ** (.585 * u))) * a for k, a in ((1, 1), (2.02, .5), (3, .3))) * u ** 1.5, 0), .30), (gilt_(r, 1.3, F3 * 1.498, .8, .001), .6, L), (whoosh(r, M, 1900, 180, .12, 1, 1.4), .95, L - .06), (thump(.6, 118, 40, .03, .11), .9, L), (norm(chainrun(r, .8, 12, (700, 2200), .05), 0), .32, L + .02), dur=d), naveir(1.8, 1209), .16, 60), 1.5, end=-46, fade=.35)
@sfx('crown_sweep', 3, q=3)
def _(r, i):
    """The coronation. The motor runs up for 1.9 s, and one hears the arches come by quicker and quicker, a chain-carousel before anybody has got on; then they go round for good, eight of them, one after another, each with a note, and there is one that is not there. That is where to be."""
    d = 4.4; W = 1.9; b = np.zeros((2, N(d))); gap = (5, 3, 6)[i]; N_ = (1, 1.12, 1.335, 1.498, 1.682, 2.0, 1.782, 1.498); t, k = .15, 0
    while t < W - .1: u = t / W; x = whoosh(r, .40, 100, 500 + 700 * u, .5, 1.0, 1.6); add(b, stereo(x, math.sin(k * 1.57) * .8), t - .1, .16 + .34 * u); t += .42 - .22 * u; k += 1
    u = T(W + 1.7) / (W + 1.7); f = 30 + 100 * np.clip(T(W + 1.7) / W, 0, 1) ** 1.3; p = phase(f); m = sum(np.sin(p * j + r.uniform(0, 6)) * a for j, a in ((1, .5), (2, .6), (3, .3), (9.5, .18))) * np.minimum(1, u * 12) * np.minimum(1, (1 - u) * 5); add(b, stereo(norm(sat(m, 1.4), 0)), 0, .34)
    for k in range(8):
        if k != gap: q = math.sin(k * 1.57) * .85; add(b, stereo(whoosh(r, .42, 120, 1400 * jit(r, .1), .5, 1.0, 1.6), q), W - .18 + .19 * k, .66); add(b, stereo(gilt_(r, .8, F3 * N_[k], .35, .0012), q), W + .19 * k, .24); add(b, stereo(thump(.3, 112, 52, .02, .06)), W + .19 * k, .36)
    return finish(space(b, fit(naveir(1.8, 1210, 2), N(1.8)), .16, 50), 1.55, end=-46, fade=.35)
@sfx('crown_vacancy_loop', 1, loop=True, q=4)
def _(r, i):
    """The middle, open. There is a chair in it, and a motor going round with nothing on it, and a draught. The draught has a pitch, F, and it wavers, like somebody who has been asked a question."""
    d = 5.0; n = N(d); f = 349.2 * (1 + .016 * np.sin(ptone(np.full(n, 1.2))) + .010 * wander(d, 2, r, True)); L = []; m = ptone(np.full(n, 11.0) * (1 + .03 * wander(d, 1, r, True)))
    for c in range(2): L.append(unit(sum(lsvf(lnoise(d, band(200, 5000, -.3), r), f * k, 26, 'bp') * a for k, a in ((1, 1), (1.5, .55), (2, .45), (3, .2)))) * .20 + unit(np.sin(ptone(f)) + .4 * np.sin(ptone(f * 1.498))) * .055 + unit(lsvf(lnoise(d, band(50, 500, -.4), r), 104, 5, 'bp')) * .12 + unit(np.sin(m * 9 + .8 * np.sin(m)) * (.6 + .4 * np.sin(m)) + .5 * np.sin(m * 2)) * .075)
    b = np.stack(L); [add(b, stereo(relaybox(r, 1100)), t, .09, True) for t in every(d, 10 / 11, r)]; return b
@sfx('crown_hurt', 4, q=3)
def _(r, i):
    """It has been touched."""
    return finish(space(mix((frame_(r, 1.2, ((0, .0008, 1),), 5, 98, .7), .8), (gilt_(r, 1.6, F3 * (2, 2.245, 1.888, 2.12)[i], .7, .0004), .85), (saltblock(r, .3, 360, .04, .0005), .45, .006), (rubble(r, .6, 8, .3, 500, 2600), .24, .03), (links(r, .5, 3), .12, .05)), naveir(1.6, 1211), .15, 55), 1.5, end=-46, fade=.35)
@sfx('crown_die', 1, q=4)
def _(r, i):
    """`crown:dying` to `crown:dead`, ten seconds, cut to `TIMES` in src/crown/finale.js. The gilt goes first, all of it, like a shelf of glasses, and it goes home to the altar on its four chains, slower and slower, and is there at 2.4, and is careful about it. The trumpets begin their fanfare and there is only one, and it stops on the third note, because that is where the others came in. Then the
    salt that has been holding its breath runs off an iron frame, an arch at a time from 3.0 to 6.6, like sand out of a shoe, each arch a tone lower; the ring comes down between 6.8 and 8.6. The motor stops at 9. What is left has a chair in it. A chain touches another; a drop."""
    d = 12.5; b = np.zeros((2, N(d))); add(b, stereo(bigbang(r, 1.3, 116)), 0, .62); [add(b, stereo(gilt_(rng('last gilt', k), 3.6, F3 * f, 2.4, .0008), p), .03 + .05 * k, .30) for k, (f, p) in enumerate(((1, 0), (1.498, -.5), (2.0, .5), (2.245, -.2)))]; q = rng('leaf'); [add(b, stereo(norm(modal(.4, 1900 * 2 ** (q.random() * 1.6) * np.array([1, 1.5, 2.3]), [1, .5, .25], [.10, .06, .03], .4), 0), q.uniform(-.9, .9)), t, .07 * q.uniform(.4, 1)) for t in np.sort(q.beta(1.1, 2.2, 60) * 3.2)]
    t, n = .25, 0
    while t < 2.35: add(b, stereo(norm(ring(hitpulse(N(.5), 0, .0009), bar(280 * jit(r, .05), r, .2, 1900, ratios=DISC[:8])), 0), (-.5, .5, -.2, .2)[n % 4]), t, .20); t += .12 + .022 * n; n += 1
    add(b, stereo(mix((frame_(r, 1.4, ((0, .003, 1), (.31, .003, .35)), 4, 56, .9), 1), (oakboard(r, .5, 84), .4), (gilt_(r, 2.0, F3 * .5, 1.2, .003), .3))), 2.4, .42)
    for t, f, L in ((3.35, 523.25, .16), (3.57, 523.25, .10), (3.71, 523.25, .40)): add(b, stereo(trump(r, f, L, .8), -.45), t, .20)
    for k in range(8): t = 3.0 + 3.6 * k / 7; L = 1.7; g = np.sin(np.pi * (T(L) / L) ** .55) ** 1.2; p = math.sin(k * 2.2) * .7; add(b, stereo(pour(rng('run off', k), L, g, 420, 6200 * .9 ** k), p), t, .16); add(b, stereo(slush(r, .9, dec(.9, .25, .05), 1.6), p), t + .15, .20); add(b, stereo(gilt_(r, 1.6, F3 * 2 * .891 ** k, .7, .002), p), t, .085 * .94 ** k)
    M = 8.6; u = T(M) / M; add(b, stereo(liftmotor(r, M, 30, 58) * (1 - .6 * u)), .4, .18); add(b, stereo(groan(r, 1.9, np.linspace(13, 5, N(1.9)), lattice(r, 58, 16, 1.4))[:N(1.9)]), 6.75, .26); add(b, stereo(mix((frame_(r, 1.1, ((0, .002, 1),), 4, 92, .6), 1), (granite(r, .3, 560), .5))), 8.55, .30); add(b, stereo(hollow_(r, 5.0, np.sin(np.pi * T(5.0) / 5.0) ** 1.4)), 5.8, .13)
    add(b, stereo(relaybox(r, 900)), 9.0, .22); add(b, stereo(links(r, .7, 2), .4), 9.7, .12); add(b, stereo(drop11(r, 900), .1), 10.6, .12); add(b, stereo(drop11(r, 1130), -.3), 11.4, .08)
    return finish(space(b, fit(naveir(3.6, 1212, 2), N(3.6)), .26, 40), 1.4, end=-60, fade=1.2)
