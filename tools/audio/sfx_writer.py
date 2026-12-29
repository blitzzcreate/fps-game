"""The Underwriter: a balance. Foreman was diesel, the Auditor struck steel, Dispatch relays, the Paymaster coin, the Chairman clockwork, Number One chain and salt. This one is a beam twenty-two metres long on a
knife edge, and everything it does it does by weight: nothing is thrown that could be put down, and nothing is put down gently. So: long slow steel under load, a knife edge that complains, rods that
hum, wax. It is polite, it has no motor worth mentioning, and its bell is a ship's bell, struck once, as they do at an insurer's when one is lost."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown
from sfx_machines import whine, groan, lattice
from sfx_yard import RAIL, chainrun, relaybox, railring
from sfx_town import rubble, iron, creak
from sfx_pit import chips, boulders
from sfx_air import CS5, alu, skin, sky, sing, wire, salt10, flap, tear
from voicing import STEEL, HUGE, BANG

def shipbell(r, vel=1.0, dur=6.0, t=7.0, f=CS5):
    """Bronze, well cast, taken off something that sank. A true minor third, a hum an octave down, and no flaw in it at all."""
    k = np.array([.5, .5008, 1, 1.0018, 1.189, 1.192, 1.5, 2.0, 2.004, 2.52, 3.01, 4.03, 5.2, 6.6]); a = np.array([.6, .5, 1, .8, .7, .5, .35, .85, .6, .32, .30, .2, .12, .07]) * (.4 + .6 * vel) ** (np.arange(14) * .15); d = t * np.array([1.2, 1.15, .85, .8, .6, .55, .42, .4, .37, .22, .18, .11, .07, .05])
    return norm(mix((norm(ring(hitpulse(N(dur), 0, .0007 - .0003 * vel), (f * k, a, d)), 0), 1), (clack(r, 1900 * jit(r, .02), .03, .0003, 260, .9, .16, .16, 4), .28), (norm(hp(white(.006, r), 2800) * dec(.006, .0011, .00005), 0), .18)), 0) * vel
def knife(r, d, a=5, b=11, f=62):
    """The edge the whole thing hangs from: hardened, dry, and with sixty tonnes on it."""
    return norm(mix((creak(r, d, a, b, f, 16, .7), 1), (norm(groan(r, d, np.linspace(a * 1.5, b * 1.5, N(d)), lattice(r, f * 2.3, 14, .7))[:N(d)] * np.sin(np.pi * T(d) / d) ** .6, 0), .5)), 0)
def rod(r, f=104, dur=1.6, t=1.4, w=.0016): return norm(ring(hitpulse(N(dur), 0, w), bar(f * jit(r), r, t, 1500, ratios=RAIL)), 0)
def wax(r, d, env, f0=1500):
    """Hot wax on cold steel: a hiss with bubbles in it that thickens as it sets."""
    b = np.zeros(N(d)); [add(b, np.sin(phase(r.uniform(260, 780) * (1 + .5 * T(.05) / .05))) * dec(.05, .012, .003), t, r.lognormal(-1, .6)) for t in scatter(d, 34 * np.maximum(env, 0), r) / SR if t < d - .06]; return norm(unit(svf(white(d, r), f0 * (.35 + .65 * np.maximum(env, 0)) + 200, .8, 'bp')) * env * .7 + b / max(np.abs(b).max(), 1e-9) * 1.1, 0)
def pan_(r, dur, g=1.0, f=88): return blow(r, dur, join(plate(4.0, 4.0, .03, r, 1.6, 420, .95, 5000, 18, keep=220), bar(f * jit(r), r, 1.4, 1100, ratios=DISC) + (.8,)), HUGE, (90, 27, .05, .22), ((0, .001, 1), (.055, .0012, .55)), .6, 6)
def swing(r, d, f=140, peak_t=.5): return norm(mix((whoosh(r, d, 50, 640, peak_t, .9, 1.6), 1), (norm(sing(r, d, f, 14, 2) * np.sin(np.pi * T(d) / d) ** 1.4, 0), .35)), 0)

@sfx('writer_horn', 2, q=2)
def _(r, i):
    """One stroke, for a loss. Then everything on the deck that hangs, hums it."""
    d = 7.5; x = np.zeros((2, N(d))); add(x, stereo(shipbell(r, 1, 7.0, 8.5)), 0, 1); add(x, stereo(shipbell(r, .8, 7.0, 9.5, CS5 / 2)), .003, (.45, .6)[i]); hm = sum(sing(r, 6.5, f, 60, .5) * a for f, a in ((138.6, 1), (207.7, .8), (277.2, .6))) * curve(6.5, (0, 0), (.6, 1), (2.5, .6), (6.5, 0)); add(x, stereo(norm(hm, 0)), .1, .16)
    return finish(space(x, fit(sky(2.2, 60, 2), N(2.2)), .20, 90), 1.35, end=-50, fade=1.6)
@sfx('writer_loop', 1, loop=True, q=4)
def _(r, i):
    """Hanging there. The beam never quite stops: it goes a hand's breadth down on the left, thinks, and a hand's breadth down on the right, and the knife edge says so each time; four rods hum; under the lantern a kettle of
    wax ticks over."""
    d = 10.0; n = N(d); k_ = np.zeros((2, n)); [add(k_, stereo(knife(r, 2.6, 4, 7, f), p), t, 1, True) for t, f, p in ((.6, 58, -.6), (5.6, 65, .6))]; rods = np.stack([sum(sing(r, d, f, 50, .4) * a for f, a in ((103.8, 1), (138.6, .8), (207.7, .5), (311, .25))) for _ in range(2)])
    kt = np.zeros(n); [add(kt, np.sin(phase(r.uniform(180, 420) * (1 + .4 * T(.09) / .09))) * dec(.09, .02, .005), t, r.lognormal(-.8, .5), True) for t in np.sort(r.uniform(0, d, 34))]; lm = unit(whine(r, d, 100, .001, 1, ((1, .6), (2, 1), (4, .3), (6, .15))))
    return k_ / np.abs(k_).max() * .55 + unit(rods) * .085 + unit(kt) * .035 + lm * .022 + np.stack([unit(lnoise(d, band(40, 260, -.6), r)) for _ in range(2)]) * .05
@sfx('writer_beam_loop', 1, loop=True, q=4)
def _(r, i):
    """The beam going round: eleven metres of it on either side, and the air it has to get out of the way."""
    d = 3.0; L = []; m = .55 + .45 * np.sin(ptone(np.full(N(d), 1 / 1.5))) ** 2
    for c in range(2): L.append(unit(lsvf(lnoise(d, band(40, 3000, -.5), r), 260 * 2 ** (1.2 * (m - .5)), 1.0)) * m * .55 + unit(lring(lnoise(d, band(60, 900), r) * .3, bar(69.3, r, .5, 900, ratios=RAIL))) * .20)
    g = unit(whine(r, d, 69.3, .006, 2, ((1, 1), (2, .9), (3, .7), (5, .4), (8, .15)))); return lsat(np.stack(L) + g * .16, 1.8)
@sfx('writer_servo', 4, q=3)
def _(r, i):
    """It leans. Nothing here is driven; something is let go of at one end."""
    d = r.uniform(1.2, 1.7); return finish(space(mix((knife(r, d, 7, (18, 5)[i % 2], 74 * jit(r, .1)), 1), (clack(r, 480 * jit(r), .12, .0009, 128, 1.4, .1, .3, 4), .55), (swing(r, d, 138.6), .4), (norm(chainrun(r, d * .7, 6, (700, 1700), .07), 0), .16, .1), (thump(.5, 84, 42, .03, .09), .6, d * .8), dur=d + .4), sky(1.0, 61), .16, 45), 1.45, end=-46, fade=.35)
@sfx('writer_pan_slam', 3, q=3)
def _(r, i):
    """A steel tray four metres across with thirty tonnes on it arrives on the deck."""
    d = 3.2; return record(space(mix((pan_(r, 2.2), 1), (thump(1.2, 84 * jit(r), 25, .06, .24, 1, 2, .003), 1), (salt10(r, 1.5), .4, .04), (rod(r, 104, 1.8, 1.6), .35, .01), (norm(chainrun(r, 1.2, 12, (500, 1500), .1), 0), .22, .08), (skin(r, 1.2, 42, 1, .4), .5, .02), dur=d), sky(1.4, 62), .18, 38), (0, 0, -1, -3, -5, -8, -11, -16, -25), (-20, 4, .005, .16), 1.7, -48, .7, 25, .18, push=9.5)
@sfx('writer_block', 3, q=3)
def _(r, i):
    """Ten tonnes, set down on a mark, with regret."""
    d = 2.4; return record(space(mix((salt10(r, 1.4), .9), (thump(1.1, 92 * jit(r), 27, .05, .2, 1, 2, .003), 1.2), (blow(r, 1.4, join(plate(2.2, 2.2, .02, r, .7, 480, .95, 4500, 24, keep=140), bar(96, r, .7, 900, ratios=DISC) + (.7,)), HUGE, (92, 30, .045, .17), ((0, .0013, 1),), .5, 5), .8), (clack(r, 520 * jit(r), .12, .0009, 134, 1.3, .12, .3, 4), .4, .36), (rubble(r, 1.2, 18, .8), .18, .06), dur=d), sky(1.1, 64), .16, 42), (0, 0, -1, -3, -5, -7, -9, -13, -21), (-20, 4, .005, .13), 1.65, -48, .5, 26, .15, push=8)
@sfx('writer_sweep', 3, q=3)
def _(r, i):
    """A pan at the height of the hip, the width of the deck."""
    d = 2.0; return finish(space(mix((swing(r, 1.5, 104, .5), 1), (rod(r, 98, 1.6, 1.4, .003), .3, .1), (norm(chainrun(r, 1.3, 10, (500, 1400), .09), 0), .22, .1), (knife(r, 1.5, 10, 22, 70), .4), (norm(ring(bp(white(1.4, r), 60, 1200) * np.sin(np.pi * T(1.4) / 1.4) ** 2, bar(77, r, .3, 800, ratios=DISC)), 0), .5, .05), dur=d), sky(1.0, 66), .14, 42), 1.5, end=-46, fade=.35)
@sfx('writer_stamp', 3, q=3)
def _(r, i):
    """The seal comes down in its own wax. It is a document now."""
    d = 2.0; return record(space(mix((blow(r, 1.2, join(plate(1.6, 1.6, .06, r, .5, 520, .95, 4500, 34, keep=120), bar(131 * jit(r), r, .6, 1100, ratios=DISC) + (.8,)), HUGE, (104, 33, .035, .13), ((0, .0016, 1),), .6, 5.5), 1), (thump(.7, 112 * jit(r), 38, .03, .1, 1, 2), .9), (norm(svf(pink(.3, r), 1300 * np.exp(-T(.3) / .07) + 200, 1.6, 'bp') * dec(.3, .06, .004), 0), .5, .006), (wax(r, 1.4, curve(1.4, (0, 0), (.05, 1), (1.4, .1))), .13, .05), (skin(r, .8, 50, 1, .2), .35, .004), dur=d), sky(1.0, 68), .14, 45), (-1, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .004, .1), 1.65, -46, .4, 28, push=9.5)
@sfx('writer_wax_hiss', 3, q=4)
def _(r, i): d = 3.0; return finish(norm(wax(r, d, curve(d, (0, 0), (.04, 1), (.5, .7), (1.6, .3), (d, 0)), 2100 * jit(r)), 0), 1.3, end=-46, fade=.8)
@sfx('writer_tip', 2, q=3)
def _(r, i):
    """The ship goes down on one side, and what hangs in it takes its time to notice. Knife edge first, then the rods, one after the other, like somebody running a finger along railings."""
    d = 3.0; x = np.zeros(N(2.4)); [add(x, rod(r, f, 1.6, 1.3, .003), .5 + .22 * k, .55 - .06 * k) for k, f in enumerate((104, 92.5, 82.4, 69.3))]; return finish(space(mix((knife(r, 1.9, 5, 24, 60), 1), (norm(groan(r, 2.4, 6 + 16 * T(2.4) / 2.4, lattice(r, 40, 18, 1.4))[:N(2.4)], 0), .6), (x, .7), (swing(r, 1.6, 92.5, .75), .5, .3), dur=d), sky(1.4, 70), .20, 38), 1.5, end=-46, fade=.7)
@sfx('writer_lock', 2, q=3)
def _(r, i):
    """A lamp out, a bolt across, a clause read. It learns."""
    d = 1.1; return finish(space(mix((relaybox(r, 1200), .45), (clack(r, 700 * jit(r), .1, .0006, 160, 1.2, .2, .3, 4), .9, .09), (scrape(r, .14, 700, 4200, None, 60, bar(430, r, .08)), .25, .16), (clack(r, 440 * jit(r), .15, .0008, 118, 1.5, .2, .4, 4), 1, .30), (norm(ring(hitpulse(N(.7), 0, .0003), (CS5 / 1.4142 * np.array([1, 1.004, 2.71]), np.array([1, .7, .4]), np.array([.5, .4, .2]))), 0), .25, .30), dur=d), sky(.8, 72), .15, 80), 1.45, end=-46, fade=.2)
@sfx('writer_link_break', 3, q=3)
def _(r, i):
    """One link of four. It has held a pan for sixty years, and it goes like a rifle; the rod it held rings for the rest of the sentence."""
    d = 3.2; x = punch(boom(r, .9, (164 * jit(r), 44, .026, .10, 1), [(64, .5, 1), (180, .38, 2), (520, .27, 2), (1600, .18, 2), (5000, .1, 0)], .005), BANG, .12, 5); return finish(space(mix((x, 1), (rod(r, 156, 2.8, 2.6, .0007), .6, .004), (crumple(r, .4, 22, .2, 400, 4200), .3, .01), (wire(r, 138.6, 2.0, 1, 2), .35, .02), (norm(chainrun(r, 1.4, 14, (600, 1900), .09), 0), .3, .12), (knife(r, 1.4, 22, 6, 72), .4, .3), (clatter(r, 1.4, 6, (500, 3200), (.05, .35)), .18, .3), dur=d), sky(1.4, 74), .18, 42), 1.55, end=-48, fade=.7)
@sfx('writer_pan_fall', 2, q=4)
def _(r, i):
    """The pan goes over the side with everything that was in it. It catches the coaming, once. After that one waits, and nothing comes."""
    d = 5.6; b = np.zeros((2, N(d))); add(b, stereo(norm(chainrun(r, .9, 22, (500, 1600), .08), 0)), 0, .4); add(b, stereo(swing(r, 1.2, 92.5, .8)), .1, .6); add(b, stereo(pan_(r, 2.4, 1, 82), .3), .95, 1); add(b, stereo(crumple(r, .6, 34, .4, 280, 3400), .3), .97, .4); add(b, stereo(salt10(r, 1.6), .4), 1.05, .6)
    u = T(3.6) / 3.6; f = 210 * 2 ** (-1.7 * u); add(b, stereo(norm((unit(svf(pink(3.6, r), f * 2.4, 1.6)) + unit(np.sin(phase(f)) * (.6 + .4 * np.sin(phase(2 + 3 * u)))) * .5) * curve(3.6, (0, 0), (.3, 1), (1.6, .4), (3.6, 0)), 0), .5), 1.4, .5); add(b, stereo(groan(r, 2.2, 14 - 4 * T(2.2), lattice(r, 44, 18, 1.4)), -.4), 1.7, .4); return finish(space(b, fit(sky(1.6, 76, 2), N(1.6)), .16, 38), 1.5, end=-50, fade=1.2)
@sfx('writer_doors', 2, q=3)
def _(r, i):
    """A belly door: two leaves of armour plate, let go of at the hinge."""
    d = 2.2; return finish(space(mix((clack(r, 520 * jit(r), .14, .0009, 128, 1.4, .2, .35, 4), .8), (creak(r, .6, 20, 70, 150 * jit(r), 12, .2), .6, .08), (blow(r, 1.6, join(plate(3.0, 2.2, .02, r, 1.1, 520, .95, 5000, 22, keep=180), bar(112 * jit(r), r, .9, 1200, ratios=DISC) + (.7,)), HUGE, (98, 32, .04, .15), ((0, .001, 1), (.09, .0012, .7)), .6, 5.5), 1, .5), (norm(chainrun(r, .9, 10, (600, 1700), .08), 0), .2, .55), dur=d), sky(1.2, 78), .16, 42), 1.5, end=-46, fade=.5)
@sfx('writer_door_break', 2, q=3)
def _(r, i):
    """Both leaves, off, and down."""
    d = 3.6; x = boom(r, 1.3, (126 * jit(r), 35, .045, .18, 1.2), [(48, .9, 2), (125, .7, 3), (330, .48, 2), (920, .3, 2), (2700, .18, 0), (7200, .09, -4)], .009, 3); u = T(2.4) / 2.4; return record(space(mix((x, 1), (norm(ring(hitpulse(N(2.0), 0, .0009), plate(3.0, 2.2, .02, r, 1.5, 520, .95, 5000, 22, keep=180)), 0), .6, .004), (crumple(r, .6, 36, .35, 300, 3600), .4, .01), (norm(chainrun(r, 1.0, 12, (600, 1700), .08), 0), .2, .15), (norm(svf(pink(2.4, r), 900 * 2 ** (-2 * u), 1.6) * np.abs(np.sin(phase(5 + 3 * u))) * curve(2.4, (0, 0), (.2, 1), (2.4, 0)), 0), .4, .5), dur=d), sky(1.4, 80), .16, 42), (0, 0, -1, -2, -4, -6, -8, -12, -20), (-20, 4, .005, .14), 1.7, -48, .8, 26, .15, push=9)
@sfx('writer_fan', 3, q=3)
def _(r, i):
    """A fan of slugs out of a kettle: seven fat coughs in a third of a second."""
    d = 1.4; x = np.zeros(N(d))
    for k in range(7): j = (1 + .05 * (k - 3)) * jit(r, .02); add(x, mix((shot(r, .4, [(85, .22, 1), (210, .17, 3), (520, .12, 2), (1200, .075, 0), (3000, .045, -4)], (.25, .0006), (215 * j, 72, .016, .05, 1.1), (.6, .0045), 2.5), 1), (norm(svf(pink(.2, r), 1500 * np.exp(-T(.2) / .05) + 300, 2, 'bp') * dec(.2, .05, .003), 0), .35, .008)), .048 * k, 1 - .06 * k)
    return finish(space(mix((x, 1), (wax(r, 1.0, curve(1.0, (0, .8), (1.0, 0))), .2, .1), dur=d), sky(1.0, 82), .16, 50), 1.6, end=-46, fade=.25)
@sfx('writer_lantern_down', 1, q=3)
def _(r, i):
    """The lantern comes down on its chain, nineteen metres, hand over hand; ground glass in a frame, shaking; and it touches the deck like a glass being set down on a table."""
    d = 5.6; b = np.zeros((2, N(d))); ck = np.zeros(N(4.4)); t = .05; g = .17
    while t < 4.1: add(ck, mix((iron(r, 236 * jit(r, .06), .16, .3, .0011), 1), (norm(chainrun(r, .16, 2, (700, 1700), .06), 0), .6)), t, r.uniform(.6, 1)); t += g; g *= .985 if t < 2.4 else 1.03
    gl = np.zeros(N(4.6)); [add(gl, modal(.3, r.uniform(1500, 3900) * np.array([1, 1.62, 2.4]), [1, .5, .3], r.uniform(.04, .14)), t, r.lognormal(-1, .5)) for t in np.sort(r.uniform(.1, 4.2, 60))]
    add(b, stereo(ck / np.abs(ck).max()), 0, .55); add(b, stereo(gl / np.abs(gl).max(), .2), .1, .22); add(b, stereo(knife(r, 3.6, 5, 9, 66), -.2), .2, .5); f = np.interp(T(4.2) / 4.2, (0, .15, .85, 1), (60, 118, 104, 40)); add(b, stereo(norm(sat(sum(np.sin(phase(f * k)) * a for k, a in ((1, .8), (2, 1), (3, .5), (5, .25))), 1.6) * curve(4.2, (0, 0), (.3, 1), (3.8, .8), (4.2, 0)), 0)), .05, .26)
    add(b, stereo(blow(r, 1.4, join(plate(1.8, 1.8, .03, r, .8, 520, .95, 4500, 28, keep=130), bar(147, r, .8, 1300, ratios=DISC) + (.8,)), HUGE, (98, 36, .035, .12), ((0, .0014, 1),), .4, 5)), 4.18, 1); add(b, stereo(modal(1.2, np.array([1244, 1865, 3080]), [1, .6, .3], [.9, .6, .3], .3)), 4.19, .2); return finish(space(b, fit(sky(1.4, 84, 2), N(1.4)), .16, 40), 1.45, end=-48, fade=.6)
@sfx('writer_open', 2, q=3)
def _(r, i):
    """The lantern lifts off its seal. The glass rings and the wax lets go with a long wet breath: that is the moment. The fifth, and the note over it that wants to go somewhere."""
    d = 2.6; f = CS5; gl = norm(sum(modal(2.4, f * k * np.array([1, 1.002]), [a, a * .8], [t, t * .9], .4) for k, a, t in ((1, 1, 2.0), (1.4983, .7, 1.7), (2, .6, 1.3), (2.9966, .35, .9), (4.02, .2, .5))), 0); return finish(space(mix((clack(r, 640 * jit(r), .1, .0007, 150, 1.3, .2, .3, 4), .8), (servo(r, .8, 90, 300, 11, .15, .3), .3, .02), (norm(svf(pink(.7, r), 500 + 1500 * T(.7) / .7, 2.2, 'bp') * np.sin(np.pi * T(.7) / .7) ** .8, 0), .5, .06), (gl, .75, .10), (norm(chainrun(r, .7, 7, (700, 1900), .07), 0), .2, .05), dur=d), sky(1.2, 86), .20, 90), 1.4, end=-46, fade=.7)
@sfx('writer_seal_hit', 5, q=3)
def _(r, i):
    """Brass as thick as a table with wax on its face: a deep clear knock, and something wet."""
    f = 233 * jit(r, .05); return finish(space(mix((norm(ring(hitpulse(N(.9), 0, .0006), (f * np.array([1, 1.004, 1.73, 2.33, 3.9, 4.1, 6.3]), np.array([1, .8, .7, .6, .4, .35, .2]), np.array([.7, .65, .5, .4, .25, .22, .12]))), 0), 1), (thump(.3, 140, 62, .014, .04), .8), (burst(r, .12, [(500, .05, 0), (1500, .035, 1), (4200, .02, -1)], .0001), .5), (norm(svf(white(.2, r), 1300, 2, 'bp') * dec(.2, .04, .004), 0), .22, .01)), sky(.8, 88), .13, 90), 1.6, end=-46, fade=.2)
@sfx('writer_hurt', 4, q=3)
def _(r, i):
    """Off balance by a gram. It minds that more than the hole."""
    h = blow(r, 1.4, join(bar(149 * jit(r, .06), r, 1.0, 1700, ratios=RAIL), plate(1.8, 1.2, .02, r, .6, 700, .95, 6000, 36, keep=110) + (.6,)), HUGE, (112, 40, .026, .08), ((0, .0006, 1),), .5, 5); return finish(space(mix((h, 1), (rod(r, 104, 1.4, 1.1), .4, .01), (knife(r, .8, 30, 10, 88), .45, .05), (norm(chainrun(r, .7, 7, (700, 1900), .07), 0), .22, .03)), sky(1.0, 90), .16, 48), 1.5, end=-46, fade=.4)
@sfx('writer_level', 1, q=2)
def _(r, i):
    """The beam comes level. For the first time in sixty years there is nothing on either side of it. The knife edge stops; the rods find one note between them, and it is the C sharp, and the F sharp that has been missing under it is there
    as well, very quietly, for as long as one cares to listen."""
    d = 7.0; b = np.zeros((2, N(d))); add(b, stereo(knife(r, .42, 9, 3, 58)), 0, .4); add(b, stereo(clack(r, 560, .16, .0011, 120, 1.4, .1, .35, 4)), .30, .5)
    for f, a, p in ((92.5, .8, 0), (138.6, 1, -.4), (185, .5, .4), (277.2, .8, .3), (369.99, .35, -.3), (554.4, .3, 0)): add(b, stereo(modal(6.4, [f, f * 1.0016], [1, .8], [7.0, 6.5], .5) * curve(6.4, (0, 0), (.05, 1), (6.4, 1)), p), .34, .16 * a)
    return finish(space(b, fit(sky(2.2, 92, 2), N(2.2)), .22, 45), 1.3, end=-50, fade=2.0)
@sfx('writer_die', 1, q=4)
def _(r, i):
    """Ten seconds, `underwriter:dying` to `underwriter:dead`. The seal cracks. The beam, let go of, swings: down on the left at 0.9, on the right at 2.3, left 3.9, right 5.5, each time less, and is level at 7.6; the lamps go
    out round the ring, one a second, from 0.8 to 7.8; at 8.5 a last drop of wax falls on the deck; then all the cells let out a hand's breadth of gas together, and it is quiet enough to hear the wires. (The beam coming to rest is
    `writer_level`, and is not in here.)"""
    d = 12.5; b = np.zeros((2, N(d))); add(b, stereo(punch(boom(r, 1.4, (112 * jit(r), 32, .05, .2, 1), [(50, .8, 1), (130, .6, 2), (360, .42, 2), (1000, .27, 1), (3000, .15, -1)], .009), BANG, .14, 5)), 0, .8); add(b, stereo(norm(ring(hitpulse(N(2.4), 0, .0007), (196 * np.array([1, 1.01, 1.73, 2.33, 3.9]), np.array([1, .9, .7, .5, .3]), np.array([1.8, 1.6, 1, .7, .4]))), 0)), .003, .5); add(b, stereo(crumple(r, .5, 24, .3, 900, 6000)), .01, .2)
    for k, (t, p, g) in enumerate(((.9, -.75, 1), (2.3, .75, .8), (3.9, -.6, .55), (5.5, .5, .32))):
        L = 1.7; add(b, stereo(swing(r, L, (104, 92.5)[k % 2], .7), p * .8), max(0, t - 1.1), .55 * g); add(b, stereo(knife(r, 1.5, 9 - k, 5 - .5 * k, 62 - 2 * k), p * .4), max(0, t - .7), .55 * g); add(b, stereo(rod(r, (104, 92.5)[k % 2], 2.2, 2.0, .004), p), t, .4 * g); add(b, stereo(norm(chainrun(r, .8, 6, (500, 1300), .09), 0), p), t + .05, .16 * g)
    for k in range(8): t = .8 + k; a = 2 * math.pi * k / 8; h = 100 * 2 ** (-1.8 * T(.8) / .8); add(b, stereo(mix((relaybox(r, 1150), 1), (modal(.3, np.array([2350, 3710]) * jit(r, .06), [1, .5], [.12, .07], .3), .25, .01), (norm(np.sin(phase(h)) * curve(.8, (0, 1), (.8, 0)), 0), .4, .005)), .8 * math.sin(a)), t, .26)
    add(b, stereo(mix((np.sin(phase(330 * (1 + .6 * T(.08) / .08))) * dec(.08, .02, .002), 1), (thump(.12, 160, 90, .01, .02), .6))), 8.5, .30); add(b, stereo(wax(r, .9, curve(.9, (0, 0), (.02, 1), (.9, 0)))), 8.52, .05)
    for p in (-.8, -.3, .4, .85): L = r.uniform(2.0, 2.6); add(b, stereo(norm(svf(brown(L, r), 90 + 260 * np.sin(np.pi * T(L) / L) ** 1.5, .8) * np.sin(np.pi * T(L) / L) ** 1.6, 0), p), 8.55 + r.uniform(0, .3), .30); add(b, stereo(flap(r, .7, .5), p), 8.8 + r.uniform(0, 1.0), .16)
    add(b, stereo(norm(sum(sing(r, 3.2, f, 70, .6) * a for f, a in ((277.2, 1), (415.3, .8), (554.4, .6))) * np.sin(np.pi * T(3.2) / 3.2) ** .7, 0)), 9.3, .09); return finish(space(b, fit(sky(2.0, 94, 2), N(2.0)), .20, 38), 1.45, end=-56, fade=1.2)
