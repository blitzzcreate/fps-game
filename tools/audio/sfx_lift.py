"""The Lift. A magnet five metres across that has been in the business for sixty years and is sure that everybody is glad to see it. It has two sounds, and they are never the same size: the hum, which is the ship's, only here it is a man's chest (`magnet`), and what it is holding, which is always a little too much for it.
It is polite: everything that warns of something is one of the noises that a dockside makes to be helpful (a slewing bell, a pawl, a winch that says `mind your heads`), and it is always as long as it takes to get out of the way. What it holds does not ring (`gripped`), and what is taken from it does: so when a plate of the steamer comes off
its back there is suddenly a clear note in the air, and that is the note to shoot at. Phase by phase it holds more and hums flatter. The last thing it does is to put everything down in a row, one after another, each one a little quieter, and then itself."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch
from sfx_robots import throat, powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import chainrun, relaybox, railring
from sfx_town import iron, creak
from sfx_cut import lap_, splash
from sfx_station import arcing
from sfx_lodestar import HUM, deckair, holdair, magnet, lmagnet, filings, contactor_, steel, gripped, brass_, shackle, bosun, heavyfall, hullblow, hullm, u_, gull, BUOY
from sfx_minster import bronze
from voicing import STEEL, HUGE, BANG

def whistle_(r, d, f, v=1.0, crack=.0):
    """A ship's steam whistle, a three-note chime in brass, by somebody in a good mood: it speaks a little under and is up at once."""
    t = T(d); e = curve(d, (0, 0), (.035, .8), (.10, 1), (max(d - .09, .11), .92), (d, 0)); out = np.zeros((2, N(d)))
    for c in range(2):
        for k, a in ((1, 1), (1.26, .8), (1.5, .75), (2, .35)): g = f * k * (1 - .07 * np.exp(-t / .03)) * (1 + .003 * wander(d, 6, r) + r.normal(0, .001)) * (1 + crack * np.clip(t / d - .7, 0, 1)); out[c] += (np.sin(phase(g)) + .28 * np.sin(phase(g * 2)) + .16 * np.sin(phase(g * 3))) * a
        out[c] = sat(out[c] * .4, 1.6) + .16 * unit(svf(white(d, r), f * 3.1, 2.2, 'bp')) * (.6 + .4 * np.exp(-t / .06))
    return norm(out * e, 0) * v
def pawl_(r, v=1.0): return norm(mix((clack(r, 880 * jit(r, .04), .05, .0006, 190, 1.1, .12, .18, 3), 1), (thump(.16, 150, 80, .009, .026), .6)), 0) * v
def slewbell(r, d, rate_=5.0, f=1180):
    """The bell on a crane that is about to move: a small one, going like a bicycle."""
    x = np.zeros(N(d)); [add(x, brass_(r, f, .22, .5, .0002), t, .7 + .3 * (j % 2)) for j, t in enumerate(np.arange(0, d - .06, 1 / rate_))]; return norm(x, 0)
def potm(r, f=48.5, t=1.6):
    """The pot itself: twenty tons of yellow iron with a coil in it."""
    return join(plate(4.6, 4.6, .060, r, t, 420, .95, 4200, 22, keep=140), bar(f * jit(r, .02), r, t * 1.2, 900, ratios=DISC) + (.9,))
def pot(r, dur, pulses=((0, .002, 1),), v=5.5, t=1.4): return blow(r, dur, potm(r, 48.5, t), HUGE, (88, 29, .05, .19), pulses, .45, v)
def scrapload(r, d, n, span, f=(300, 2600)): return norm(clatter(r, d, n, f, (.05, .35), span / d), 0)

@sfx('lift_horn', 1, q=3)
def _(r, i):
    """Good morning! A ship's whistle that has worked out, by itself, over sixty years, how to be friendly: it is the first five notes of the one that everybody knows. Then it waits for somebody to knock twice. Nobody does; so it knocks twice, with a boiler plate."""
    d = 7.0; b = np.zeros((2, N(d))); G = HUM * 2; B_ = .40
    for t, k, L in ((0, 1, .30), (1, .75, .17), (1.5, .75, .17), (2, .842, .30), (3, .75, .52)): add(b, whistle_(r, L + .06, G * k * 1.498, 1), .004 + t * B_, .62); add(b, whistle_(r, L + .06, G * k * .749, .8), .004 + t * B_, .34)
    for t in (5, 6): add(b, stereo(mix((gripped(r, 150, .5, .0014), 1), (pot(r, .8, v=4, t=.5), .7), (steel(r, 236, .4, .8, .0009), .5)), -.1), .004 + t * B_ + .06, .55)
    add(b, stereo(magnet(r, 3.4, np.sin(np.pi * u_(3.4)) ** .8, 1, 2.2)), .004 + 5 * B_, .20); add(b, stereo(shackle(r, 1.4, 9), .3), .004 + 6.2 * B_, .14)
    far = taps(2.8, [(t, g, f, p) for t, g, f, p in ((.30, .24, 2600, -.7), (.74, .18, 1700, .6), (1.32, .12, 1100, -.4), (2.1, .07, 700, .3))]); w = conv(b, far)[:, :b.shape[1]]; return finish(space(b + .5 * w, fit(deckair(1.6, 1400, 2), N(1.6)), .22, 60), 1.4, end=-52, fade=1.4)
@sfx('lift_loop', 1, loop=True, q=5)
def _(r, i):
    """Being there: the flat G, from the chest. Twenty tons on four wires, that creak in turn; a fan on the top of the cab, for a cab with nobody in it; and what it is carrying, touching itself all over to see whether everything is still there."""
    d = 8.0; n = N(d); p = ptone(np.full(n, .5)); L = []
    for c in range(2): L.append(lmagnet(r, d, 2.6) * (.85 + .15 * np.sin(p + .8 * c)) * .20 + unit(lring(lnoise(d, band(24, 260, -.4), r), (np.array([31, 48.5, 73, 97.]), np.array([.7, 1, .8, .6]), np.array([.8, .7, .5, .4])))) * .11 + unit(np.sin(ptone(np.full(n, 13.0)) * 7 + np.sin(ptone(np.full(n, 13.0))))) * .016 + unit(lsvf(lnoise(d, band(90, 1900, -.5), r), 420 * 2 ** (.4 * wander(d, 1.1, r, True)), 1.4, 'bp')) * .05)
    b = np.stack(L); [add(b, stereo(groan(r, 1.0, np.linspace(8, 15, N(1.0)), lattice(r, 70 * 1.12 ** k, 12, .8))[:N(1.0)] * np.sin(np.pi * u_(1.0)), q), t, .075, True) for k, (t, q) in enumerate(((.5, -.5), (2.6, .5), (4.4, -.2), (6.5, .3)))]; [add(b, stereo(gripped(r, r.uniform(200, 520), .25, .001), r.uniform(-.8, .8)), t, .035 * r.uniform(.4, 1), True) for t in np.sort(r.uniform(0, d, 14))]; return b
@sfx('lift_gantry_loop', 1, loop=True, q=4)
def _(r, i):
    """The gantry going along: sixteen wheels on crane rail, a motor with a gear for every joint in it, and the load coming after, late."""
    d = 4.0; x = np.zeros(N(d)); [add(x, mix((railring(r, 268 * jit(r, .03), .14, .35, .0010), 1), (thump(.25, 120, 62, .013, .04), .8)), t + dt, a, True) for t in every(d, .5, r, .03) for dt, a in ((0, 1), (.075, .7))]; return lsat(np.stack([unit(lring(lnoise(d, band(60, 1900, -.5), r) * (.8 + .2 * wander(d, 8, r, True)), hullm(r, 62, .35))) * .20 + unit(lsvf(lnoise(d, band(900, 6000, -.4), r), 2300 * 2 ** (.2 * wander(d, 2, r, True)), 3, 'bp')) * .025 for _ in range(2)]) + stereo(unit(x) * .16 + unit(whine(r, d, 146, .012, 3, ((1, 1), (2, .6), (3.02, .4), (9.1, .16)))) * .085 + unit(chainrun(r, d, 18, (360, 1100), .08, True)) * .05), 1.6)
@sfx('lift_step', 4, q=3)
def _(r, i):
    """It walks. It has not needed to before and it puts each foot down as if it might be somebody's: a magnet, so the foot is fetched the last inch. `mmmDUNK`."""
    L = .16; u = u_(L); d = 1.7; return finish(space(mix((magnet(r, L, u ** 1.5, 2 ** (-.3 * (1 - u)), 2.2), .45), (pot(r, 1.1, ((0, .0016, 1),), 5, .7), 1, L), (gripped(r, 132 * (1, 1.12, .94, 1.06)[i], .6, .0018), .75, L), (thump(.7, 100, 34, .035, .12), .8, L), (magnet(r, .6, dec(.6, .14, .01), 1, 2.2), .30, L), (servo(r, .5, 40, 96, 11), .14, L + .10), (scrapload(r, .8, 5, .3), .18, L + .05), dur=d), deckair(1.3, 1401), .16, 42), 1.5, end=-46, fade=.3)
@sfx('lift_drop_warn', 2, q=3)
def _(r, i):
    """Stand clear of the ring, please: a slewing bell, a winch with a pawl that lets out quicker and quicker, and something overhead that is heavier than the winch. 1.7 s, and its end is the deck; it lets go of it 0.55 s before that, and that is `lift_drop`."""
    L = 1.7; u = u_(L); x = np.zeros(N(L + .1)); t, g = .02, .13
    while t < L - .55: add(x, pawl_(r), t, .5 + .5 * t / L); t += g; g = max(.028, g * .90)
    return finish(space(mix((slewbell(r, L - .5, 7), .50), (fit(norm(x, 0), N(L)), .7), (norm(bosun(r, L - .5, 16, 60), 0), .45), (norm(svf(pink(L, r), 180 + 900 * u ** 2, 1.2, 'bp') * u ** 2 * np.minimum(1, (1 - u) * 40), 0), .75), (magnet(r, L - .5, (1 - u_(L - .5)) ** .5), .30)), deckair(.8, 1402), .11, 70), 1.45, end=-56, fade=.03)
@sfx('lift_drop', 3, q=3)
def _(r, i):
    """Let go of; and down. A boiler, a bit of bridge, a safe: it does not matter which. It matters that it was over there and is now over here. The hum lets go at the front, and it is on the deck 0.55 s in."""
    d = 3.8; F = .55; u = u_(F); hit = record(space(mix((heavyfall(r, 1.1, 116), 1), (hullblow(r, 1.6, ((0, .0018, 1), (.10, .0014, .5)), 6, 46, 1.1), 1), (steel(r, 148, .9, 1.7, .0012), .7, .004), (crumple(r, .5, 30, .22, 320, 3600), .55, .01), (thump(1.2, 98, 29, .05, .22, 1, 2, .001), 1.1), (scrapload(r, 1.7, 13, .9), .42, .08), (shackle(r, 1.1, 10), .25, .16), (groan(r, 1.2, np.linspace(26, 8, N(1.2)), lattice(r, 80, 14, .9))[:N(1.2)] * np.sin(np.pi * u_(1.2)) ** .6, .34, .5)), deckair(1.6, 1403), .18, 38), (0, 0, -1, -2, -3, -5, -7, -12, -20), (-20, 4, .003, .15), 1.6, -56, .7, 27, push=8)
    return tail(limit(mix((hit, 1, F), (finish(mix((contactor_(r, 1, 420), .8), (magnet(r, .3, (1 - u_(.3)) ** 1.4, 2 ** (-.7 * u_(.3))), .6), (norm(svf(pink(F, r), 260 + 1100 * u ** 1.6, 1.1, 'bp') * u ** 1.4 * np.minimum(1, (1 - u) * 30), 0), .8), (scrapload(r, F, 4, .3), .25)), 1.3), .34), dur=d), -1.0), -54, .4)
@sfx('lift_chain', 2, q=3)
def _(r, i):
    """Hop! An anchor on its chain, every link as long as a leg: 1.7 s in which it is taken up, link by link, with the bell going; and then the whole of it goes round, once and a bit in four seconds, at the height of an ankle, roaring on the steel, and past one's own two feet a second and a half after it has started."""
    W = 1.7; L = 4.2; d = W + L + .5; b = np.zeros((2, N(d))); x = np.zeros(N(W)); t, g = .02, .20
    while t < W - .06: add(x, steel(r, 270 * jit(r, .1), .12, .3, .0011), t, .35 + .65 * t / W); t += g; g = max(.045, g * .90)
    add(b, stereo(norm(x, 0)), 0, .50); add(b, stereo(slewbell(r, W, 6)), 0, .20); add(b, stereo(magnet(r, W, u_(W) ** 1.4, 1, 2.2)), 0, .13); T_ = T(L); e = np.minimum(1, T_ / .4) * np.minimum(1, (L - T_) / .8) * (.42 + .58 * np.exp(-((T_ - 1.45) / .42) ** 2) + .25 * np.exp(-((T_ - 3.6) / .5) ** 2)); m = norm(chainrun(r, L, 120, (240, 1300), .12) + 1e-9, 0); s = scrape(r, L, 200, 4200, np.ones(N(L)), 30, join(hullm(r, 70, .3), bar(330, r, .16, 1800) + (.8,))); w = norm(svf(pink(L, r), 260 + 900 * e, 1, 'bp'), 0)
    add(b, np.stack([(m * 1.1 + s * .42 + w * .34) * e] * 2), W - .06, .85); add(b, stereo(hullblow(r, .9, ((0, .0014, 1),), 4, 80, .5)), W + L - .7, .35); return finish(space(b, fit(deckair(1.2, 1404, 2), N(1.2)), .15, 50), 1.5, end=-46, fade=.35)
@sfx('lift_rivet', 5, q=3)
def _(r, i):
    """Do have some! A handful of cold rivets off the pole face, by turning a part of it round to the wrong way: `thupp`, and then they are in the air like starlings."""
    x = np.zeros(N(.4)); [add(x, brassless(r), t, r.uniform(.4, 1)) for t in np.sort(r.uniform(0, .09, 7))]; return finish(space(mix((magnet(r, .16, dec(.16, .04, .001), 2 ** (.8 * u_(.16)), 2.5), .8), (heavyfall(r, .4, 170), .55), (norm(x, 0), .75, .004), (whoosh(r, .34, 2600, 700, .12, 1.6, 1.5), .55, .02)), deckair(.8, 1405), .12, 90), 1.5, end=-46, fade=.1)
def brassless(r): return shot(r, .12, [(700, .03, 1), (2100, .02, 1), (5600, .012, 0)], (.5, .0002), (260, 110, .008, .016, .5), snap=.25)
@sfx('lift_strip', 3, q=3)
def _(r, i):
    """I say, that was ours! A plate of steamer, four metres by three, is peeled off its back by a stronger friend: rivets first, in a row, then it tears; and it rings, the first thing here that does."""
    d = 3.4; x = np.zeros(N(.9)); [add(x, clack(r, 1500 * jit(r, .1), .05, .0002, 300, .8, .2, .14, 3), .03 + .055 * k, .5 + .04 * k) for k in range(11)]; L = .75; return record(space(mix((norm(x, 0), .75), (norm(groan(r, L, 40 + 80 * u_(L), lattice(r, 110, 14, .5))[:N(L)], 0), .7, .05), (magnet(r, .9, np.sin(np.pi * u_(.9)), 2 ** (.4 * u_(.9)), 2.3), .4), (heavyfall(r, .9, 130), .85, .62), (steel(r, 187, 2.2, 2.6, .0006), 1, .62), (steel(r, 281, 1.6, 2.2, .0005), .5, .63), (crumple(r, .4, 30, .18, 380, 4600), .6, .60), (scrapload(r, 1.6, 12, .8), .4, .72), dur=d), deckair(1.5, 1406), .17, 45), (-3, 0, 0, -1, -1, -3, -5, -9, -16), (-20, 4, .003, .14), 1.55, -48, .8, 28, push=7)
@sfx('lift_foot_hold', 2, q=3)
def _(r, i):
    """That foot appears to be taken. One magnet has hold of another and they agree entirely: `DUNK`, and then two hums a hair apart that beat against each other while it pulls, for five seconds, a little less every time."""
    d = 5.4; M = 5.0; e = curve(M, (0, 0), (.02, 1), (1.6, .75), (4.6, .55), (M, 0)); p = magnet(r, M, e, 1, 2.3) + .8 * magnet(r, M, e, 1.022, 2.3); x = np.zeros(N(5.0)); [add(x, groan(r, .6, 30 + 22 * np.sin(np.pi * u_(.6)), lattice(r, 74 * jit(r, .1), 13, .7))[:N(.6)] * np.sin(np.pi * u_(.6)) ** .7, t, a) for t, a in ((.35, .9), (.95, 1), (1.55, .8), (2.3, .7), (3.1, .7), (3.8, .5))]; return finish(space(mix((pot(r, 1.2, v=5, t=.6), 1), (gripped(r, 118, .7, .002), .9), (norm(p, 0), .55), (norm(x, 0), .65), (servo(r, .5, 60, 160, 11), .16, .5), (servo(r, .5, 60, 180, 11), .16, 1.2), (servo(r, .5, 60, 170, 11), .14, 2.6), dur=d), deckair(1.3, 1407), .14, 45), 1.5, end=-46, fade=.5)
@sfx('lift_foot_break', 2, q=3)
def _(r, i):
    """A foot goes. The coil in it shorts, there is a blue noise, a ton and a half of pole piece falls over; and the other legs hurry up."""
    d = 3.6; return record(space(mix((heavyfall(r, 1.0, 124), .95), (norm(arcing(r, .5, dec(.5, .13, .0008)), 0), .55), (magnet(r, 1.0, (1 - u_(1.0)) ** 1.2 * (.4 + .6 * np.abs(wander(1.0, 24, r))), 2 ** (-1.3 * u_(1.0)), 2.6), .6), (steel(r, 156, 1.1, 1.9, .0008), .8, .01), (crumple(r, .4, 26, .2, 340, 4200), .55, .01), (hullblow(r, 1.4, ((0, .002, 1), (.26, .0016, .4)), 5, 50, .9), .9, .85), (pot(r, .8, v=4, t=.4), .45, 1.45), (pot(r, .8, v=4, t=.4), .35, 1.68), (scrapload(r, 1.7, 11, .9), .4, .3), dur=d), deckair(1.6, 1408), .17, 42), (-1, 0, -1, -1, -2, -3, -5, -9, -17), (-20, 4, .003, .15), 1.6, -48, .9, 28, push=7)
@sfx('lift_salvage', 2, q=3)
def _(r, i):
    """Everything to us, please! For one second the whole deck listens: the hum goes up, every loose thing on it shivers where it lies. Then all of it goes past one's ears together."""
    d = 3.6; L = 1.0; u = u_(L); sh = np.zeros(N(L)); [add(sh, steel(r, r.uniform(260, 1300), .05, .14, .0004), t, .2 + t) for t in np.sort(np.sqrt(r.uniform(0, .86, 44)))]; M = 1.4; w = u_(M); x = np.zeros((2, N(M + .6))); [add(x, stereo(whoosh(r, .5, 160, 1500 * jit(r, .3), .5, 1, 1.8), p), t, .7) for t, p in zip(np.linspace(0, 1.05, 9), (-.8, .5, -.2, .9, -.6, .1, .7, -.9, .3))]; b = np.zeros((2, N(d))); add(b, stereo(magnet(r, L + .3, np.minimum(1, u_(L + .3) * 1.3) ** 1.6 * np.minimum(1, (1 - u_(L + .3)) * 8), 2 ** (.5 * u_(L + .3) ** 1.4), 2.4)), 0, .75); add(b, stereo(norm(sh, 0), .1), 0, .55); add(b, stereo(filings(r, L, u ** 1.6, 1500)), 0, .25); add(b, norm(x, 0), L - .15, .8)
    for t in np.sort(r.uniform(L + .25, L + 1.35, 9)): add(b, stereo(gripped(r, r.uniform(130, 300), .4, .0012), r.uniform(-.4, .4)), t, .42 * r.uniform(.5, 1))
    add(b, stereo(pot(r, 1.0, v=5, t=.6)), L + 1.3, .6); return finish(space(b, fit(deckair(1.3, 1409, 2), N(1.3)), .15, 50), 1.5, end=-46, fade=.35)
@sfx('lift_sweep', 2, q=3)
def _(r, i):
    """Swinging round! The slewing motor runs up for 1.9 s, with its bell, and then the whole coat of scrap goes round it in two halves, twice, in seven seconds, like a carousel with things on it that are not horses: low, and high right behind it, and then for a while nothing, and that is the gap; and once more."""
    W = 1.9; L = W + 7.0; d = L + .3; b = np.zeros((2, N(d))); u = u_(L); f = 34 + 92 * np.clip(T(L) / W, 0, 1) ** 1.3 * np.clip((L - T(L)) / 1.2, .3, 1); p = phase(f); m = sum(np.sin(p * j + r.uniform(0, 6)) * a for j, a in ((1, .5), (2, .6), (3, .3), (11, .18))) * np.minimum(1, u * 14) * np.minimum(1, (1 - u) * 9); add(b, stereo(norm(sat(m, 1.4), 0)), 0, .24); add(b, stereo(slewbell(r, W, 6)), 0, .26); add(b, stereo(magnet(r, L, np.minimum(1, u * 9) * np.minimum(1, (1 - u) * 6), 1 + .02 * np.sin(phase(np.full(N(L), 1.9))), 2.4)), 0, .16)
    for t in np.arange(0, 6.6, .24): q = r.uniform(-.8, .8); add(b, stereo(whoosh(r, .5, 110, 620 * jit(r, .2), .5, 1, 1.6), q), W + t, .16); add(b, stereo(gripped(r, r.uniform(180, 420), .2, .001), q), W + t + .1, .07)
    for t, hi in ((1.35, 0), (2.65, 1), (4.65, 0), (5.95, 1)): add(b, stereo(whoosh(r, .80, 100, (1000, 2100)[hi] * jit(r, .08), .5, 1.0, 1.9)), W + t - .40, 1.0); [add(b, stereo(mix((gripped(r, (170, 320)[hi] * jit(r, .2), .3, .001), 1), (shackle(r, .25, 5, 1, 420, 1500), .5)), r.uniform(-.6, .6)), W + t + dt, .34) for dt in (-.10, -.02, .06)]; hi or add(b, stereo(thump(.4, 104, 44, .024, .09)), W + t, .5)
    return finish(space(b, fit(deckair(1.3, 1410, 2), N(1.3)), .14, 50), 1.5, end=-46, fade=.5)
@sfx('lift_core_loop', 1, loop=True, q=4)
def _(r, i):
    """The middle of its face, open: a pole as bright as a spoon. It is the one part of it that is not holding anything, and it sounds like that: the hum an octave up, thin, shaking a little, a winding that ticks as it gets hot, and filings that come and go away again."""
    d = 4.0; n = N(d); p = ptone(np.full(n, HUM) * (1 + .012 * np.sin(ptone(np.full(n, 5.5))))); L = []
    for c in range(2): L.append(unit(sum(np.sin(p * k + r.uniform(0, 6)) * a for k, a in ((2, 1), (3, .45), (4, .7), (5, .3), (8, .5), (12, .25)))) * (.75 + .25 * np.sin(ptone(np.full(n, 11.0)) + c)) * .20 + unit(lsvf(lnoise(d, band(300, 6000, -.3), r), 1550 * 2 ** (.3 * wander(d, 3, r, True)), 5, 'bp')) * .060 + unit(sparks(r, d, 260, 3800, 9500, True)) * .018)
    b = np.stack(L); [add(b, stereo(clack(r, 1900 * jit(r, .06), .02, .0003, 420, .5, .1, .06, 2)), t, .07, True) for t in every(d, .25, r, .2)]; return b
@sfx('lift_hurt', 4, q=3)
def _(r, i):
    """Steady on. A bullet in the iron, and the hum hiccups."""
    d = 1.1; k = (1, 1.12, .9, 1.26)[i]; H_ = .5; e = (1 - u_(H_)) ** .8 * (1 - .9 * np.exp(-((T(H_) - .07) / .03) ** 2)); return finish(space(mix((steel(r, 208 * k, .5, .9, .0005), .85), (pot(r, .8, ((0, .0009, 1),), 4, .5), .6), (magnet(r, H_, e, 2 ** (.18 * np.exp(-T(H_) / .06)), 2.4), .55, .004), (burst(r, .1, [(800, .03, 0), (2600, .022, 2), (7000, .012, 0)], .0001), .6), (scrapload(r, .6, 4, .3), .2, .04), dur=d), deckair(1.0, 1411), .14, 60), 1.5, end=-46, fade=.2)
@sfx('lift_die', 1, q=4)
def _(r, i):
    """`lift:dying` to `lift:dead`, and a little after. It stops pulling, and everything it has goes slack, and it catches it again, because one does not drop things. Then it sets them down, in a row: fourteen of them, four to a second, each a `tock` and most of them a wire that pays out, and with every one a hum that is a little flatter and a little less every time. Then a winch, for itself: twenty tons go
    down on to the bed as if there were somebody asleep in it. A contactor; the hum goes down, down, and at the end one can count it; and is not there. That is the first time since one came aboard. The sea was there all along. A lamp ticks as it stays on."""
    d = 14.5; b = np.zeros((2, N(d))); S = SET; Z = DARK; u = u_(Z); add(b, stereo(heavyfall(r, 1.2, 112)), 0, .55); add(b, stereo(steel(r, 146, 1.8, 2.6, .001)), 0, .40); add(b, stereo(scrapload(r, 1.4, 14, .7), .2), .12, .32)
    step = np.ones(N(Z)); k = np.ones(N(Z))
    for j, t in enumerate((*S, BED)): step[N(t):] = .91 ** (j + 1); k[N(t):] = 2 ** (-.14 * (j + 1) / 12)
    dip = 1 - .85 * np.exp(-((T(Z) - .30) / .13) ** 2); fall = np.clip((T(Z) - OFF) / (Z - OFF), 0, 1); add(b, stereo(magnet(r, Z, smooth(step, .08) * dip * np.minimum(1, u * 60) * (1 - fall) ** .7, smooth(k, .10) * 2 ** (-2.6 * fall ** 1.5), 2.2)), 0, .20)
    for j, t in enumerate(S): p = -.8 + 1.6 * j / 13; a = .955 ** j; j % 2 or add(b, stereo(bosun(r, .5, 26, 12), p), t - .52, .18 * a); add(b, stereo(mix((gripped(r, (150, 210, 128, 260, 175, 330)[j % 6], .5, .0018), 1), (hullblow(r, .8, ((0, .0022, 1),), 3, 72, .5), .55), (steel(r, (262, 330, 233, 392, 294, 523)[j % 6], .8, 1.2, .0010), .65)), p), t, .62 * a)
    W = BED - S[-1] - .35; add(b, stereo(norm(sum(fit(np.concatenate([np.zeros(N(t)), pawl_(r)]), N(W)) for t in np.arange(0, W - .2, .13)), 0) * (1 - .4 * u_(W))), S[-1] + .3, .14); add(b, stereo(groan(r, W, np.linspace(15, 6, N(W)), lattice(r, 58, 16, 1.2))[:N(W)]), S[-1] + .3, .16)
    add(b, stereo(mix((pot(r, 2.0, ((0, .004, 1), (.34, .004, .28)), 4, 1.6), 1), (thump(1.2, 84, 27, .06, .24), .8), (shackle(r, 1.4, 7), .10, .35))), BED, .60); add(b, stereo(contactor_(r, 1, 420)), OFF, .30)
    for t, a in ((OFF + .9, .8), (OFF + 2.4, 1), (OFF + 4.0, .8)): x = lap_(r, 1.1, 210, a); add(b, stereo(lp(x, 1500), .3), t, .10)
    for t in np.arange(Z + .5, d - .5, .62): add(b, stereo(clack(r, 2600, .012, .0003, 500, .3, .1, .05, 2), -.1), t, .05)
    return finish(space(b, fit(deckair(1.8, 1412, 2), N(1.8)), .18, 40), 1.4, end=-62, fade=1.4)
"""When it sets each thing down, when it is down itself, when it switches off and when it is dark: `TIMES` in src/lift/finale.js."""
SET = tuple(2.6 + 3.4 * k / 13 for k in range(14)); BED = 8.2; OFF = 8.8; DARK = 10.0
