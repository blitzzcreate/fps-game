"""The Cut: nine locks in the salt, at night. Every part so far had a dry floor; this one is stone, oak and water, and water is the one thing here that has no sound of its own. It borrows one from whatever stops it.
Still, it is a slap on stone and a second of nothing. Let go, it is a roar with stones in it (`rush`). Close to, it is bubbles: a bubble is a sine that climbs a little while it dies (`bubbles`), and a splash is a few hundred of them after a
smack. Stone and oak give no ring back, only a knock and the other wall (`trench`), so the few things that do ring (a plate, a pawl, a bell) carry a long way. The amber plates are a B here: the fifth of an E that the
music does not get to before the sea gate is open (see music_cut.py). Salt water puts robots out: what lives by it, the legger and the diver, is wood-stiff and quick on top of it, or copper and slow under it."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice
from sfx_yard import RAIL, plank, chainrun, relaybox, railring, splinter
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders, shaftbell
from voicing import STEEL, HUGE, BANG

B5 = 987.77

# ── What it is made of ───────────────────────────────────────────────────────
@lru_cache(None)
def trench(dur=.9, seed=0, ch=1):
    """Two walls of dressed stone with a dozen metres of black water between them: a hard slap, the same from the other side, and a short grey tail off the surface."""
    r = rng('trench', seed); L = [(t, .46 * .74 ** k, 4200 * .84 ** k, (-.8, .8)[k % 2] * r.uniform(.6, 1)) for k, t in enumerate((.031, .058, .089, .121, .16, .21, .27)) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(120, dur * .55, .5), (400, dur * .7, .9), (1300, dur * .6, .8), (4000, dur * .32, .35)], r, 2, .02, .02), e.shape[-1]); x = e + .34 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def shed(dur=2.2, seed=0, ch=1):
    """Under the roof of the graving dock: fifty metres of wet stone, a sheet of water for a floor, and nothing soft anywhere."""
    r = rng('shed', seed); e = taps(dur, [(t, .40 * .82 ** k, 4600 * .88 ** k, r.uniform(-.95, .95)) for k, t in enumerate((.024, .041, .063, .092, .13, .17, .23, .30))])
    d = fit(decay_ir(dur, [(110, dur * .7, .6), (350, dur * .9, 1), (1100, dur * .8, .9), (3400, dur * .45, .4), (8000, dur * .18, .12)], r, 2, .02, .05), e.shape[-1]); x = e + .55 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def bubbles(r, dur, dens, lo=300, hi=2400, loop=False, ring_=6.0, size=.7):
    """Air in water. Small ones are high and short, big ones low and long; each climbs as it thins out. dens: a second, number or curve."""
    m = 40; gl = N(.075); t = np.arange(gl) / SR; bank = np.zeros((m, gl))
    for k in range(m): f = lo * (hi / lo) ** r.random(); d = ring_ / f; bank[k] = fades(np.sin(2 * np.pi * np.cumsum(f * (1 + r.uniform(.05, .5) * t / .05)) / SR) * np.exp(-t / d) * (1 - np.exp(-t / .0008)), .0003, .004) * (lo / f) ** (size * .5)
    at = scatter(dur, dens, r); return grains(N(dur), bank, at, r.lognormal(-1, .8, len(at)), r.uniform(.75, 1.35, len(at)), r.integers(0, m, len(at)), loop)
def lap_(r, d=.5, f=420, v=1.0):
    """One slap of still water against a wall, and what runs back down."""
    u = T(d) / d; e = np.where(u < .16, u / .16, ((1 - u) / .84) ** 2.2) ** 1.2; return norm(mix((norm(svf(pink(d, r), f * (.5 + 1.6 * e), 1.4, 'bp') * e, 0), 1), (norm(bubbles(r, d, curve(d, (0, 0), (d * .12, 160), (d * .5, 30), (d, 0)), 380, 1900), 0), .55, .02), (thump(min(.2, d), 170 * jit(r, .1), 90, .014, .03, 1, 1.2, .004), .4, d * .08)), 0) * v
def splash(r, d=1.0, k=1.0, wet=1.0):
    """Something goes in. The smack, the hole closing (a deep gulp), and the crown of it coming down again. k: size."""
    n = N(d); e = curve(d, (0, 0), (.006, 1), (.09 * k, .5), (min(d * .95, .5 * k), .06), (d, 0)); return norm(mix((burst(r, min(d, .35), [(130 / k, .16, 2), (380 / k, .13, 2), (1200, .09, 1), (3600, .06, 0), (8000, .035, -4)], .0012), .8), (thump(min(d, .5), 150 / k * jit(r), 52 / k ** .5, .03 * k, .07 * k, 1, 1.6, .004), .8), (norm(svf(pink(d, r), 700 + 3000 * e, .8) * e, 0), .6),
        (norm(bubbles(r, d, 900 * wet * curve(d, (0, 0), (.04, 1), (.22 * k, .7), (d * .8, .06), (d, 0)), 260 / k, 2100), 0), .75, .02), (norm(bubbles(r, d, 420 * wet * curve(d, (0, 0), (.12 * k, .2), (.30 * k, 1), (d, 0)), 1400, 5200, False, 4), 0), .22, .05)), 0)
def rush(r, d, body=560, loop=True, bright=1.0, stones=1.0, rag=.24):
    """Water in a great hurry: a roar that comes in lumps, white on top, with everything in it that was lying at the bottom."""
    N_ = (lambda lo, hi, s=0: lnoise(d, band(lo, hi, s), r)) if loop else (lambda lo, hi, s=0: unit(bp(pink(d, r) if s < 0 else white(d, r), lo, hi))); S = lsvf if loop else svf; g = 1 + rag * wander(d, 7, r, loop) + rag * .7 * wander(d, 23, r, loop)
    return (unit(N_(34, 260, -.5)) * .55 * (1 + .3 * wander(d, 5, r, loop)) + unit(S(N_(110, 5200, -.35), body * 2 ** (.4 * wander(d, 4, r, loop)), .8)) * .62 * g + unit(N_(1500, 9500, -.3)) * .15 * bright * g + unit(bubbles(r, d, 1500, 170, 1500, loop)) * .30 + unit(boul_(r, d, loop)) * .10 * stones)
def boul_(r, d, loop):
    x = np.zeros(N(d)); [add(x, modal(.09, r.uniform(130, 420) * np.array([1, 1.7, 2.6]), [1, .5, .3], [.03, .018, .010], .6), t, r.lognormal(-1, .6), loop) for t in np.sort(r.uniform(0, d - (0 if loop else .1), int(14 * d)))]; return x + 1e-9
def dripfall(r, d, dens=9.0, e=None, lo=900, hi=3200): return norm(bubbles(r, d, dens * (e if e is not None else 1), lo, hi, False, 14) + 1e-9, 0)
def stone(r, dur=.24, f=430, w=.0008): return norm(ring(hitpulse(N(dur), 0, w), (np.array([1, 1.71, 2.9, 4.6]) * f * jit(r, .07), np.array([1, .75, .5, .28]), np.array([.024, .018, .012, .008]))), 0)
def oakbeam(r, f=82, dur=.9, t=.2, w=.003):
    """A balance beam or a gate leaf: half a tonne of wet oak. It booms once and stops."""
    return norm(mix((norm(ring(hitpulse(N(dur), 0, w), (np.array([1, 1.58, 2.3, 3.2, 4.5]) * f * jit(r, .05), np.array([1, .8, .55, .35, .2]), t / np.array([1, 1.2, 1.6, 2.1, 2.8]))), 0), 1), (plank(r, min(dur, .3), f * 2.4, .06, .0012), .35)), 0)
def rack(r, dur, hz0, hz1, v=1.0):
    """A pawl going over cast-iron teeth."""
    x = np.zeros(N(dur)); t = .004; k = 0
    while t < dur - .12: add(x, mix((clack(r, (860, 790)[k % 2] * jit(r, .03), .035, .0005, 190, 1.1, .12, .11, 3), 1), (iron(r, 310 * jit(r, .02), .08, .11, .0007), .35)), t, r.uniform(.7, 1)); u = t / dur; t += 1 / (hz0 + (hz1 - hz0) * u) * r.uniform(.92, 1.08); k += 1
    return norm(x, 0) * v
def handbell(r, v=1.0, dur=1.6, f=1318.5):
    k = np.array([.5, 1, 1.003, 1.2, 1.5, 2.0, 2.01, 2.66, 3.0, 4.1]); return norm(mix((norm(ring(hitpulse(N(dur), 0, .0004), (f * k, np.array([.35, 1, .8, .5, .4, .6, .5, .3, .25, .15]), 1.5 * np.array([1.2, 1, .95, .7, .5, .45, .4, .25, .2, .1]))), 0), 1), (clack(r, 2700, .02, .0002, 420, .5, .2, .08, 2), .22)), 0) * v
def pins(r, n=7, hz_=26.0, v=1.0):
    """The ticket printer: pins, and the paper moved on a line."""
    x = np.zeros(N(n / hz_ + .14)); [add(x, clack(r, 2350 * jit(r, .06), .010, .0002, 440, .5, .25, .04, 2), k / hz_, r.uniform(.6, 1)) for k in range(n)]; add(x, clack(r, 960, .02, .0005, 240, 1, .1, .07, 3), n / hz_ + .012, 1); return norm(x, 0) * v
def hullmodes(r, f=61, t=1.2): return join(plate(5.0, 3.0, .022, r, t, 380, .95, 4200, 20, keep=200), bar(f * jit(r, .03), r, t, 1000, ratios=DISC) + (.8,))
def hull(r, dur, pulses=((0, .0014, 1),), v=6.0, f=61): return blow(r, dur, hullmodes(r, f), HUGE, (88, 27, .05, .2), pulses, .5, v)

# ── The night, by still water ────────────────────────────────────────────────
def lapbed(r, d, n, f, pan=.95, H=None, fc=2600, gain=1.0):
    b = np.zeros((2, N(d))); T0 = np.sort(r.uniform(0, d, n))
    for t in T0: add(b, stereo(lp(lap_(r, r.uniform(.35, .8), f * jit(r, .3), r.uniform(.3, 1)), fc), r.uniform(-pan, pan)), t, gain, True)
    return b if H is None else b + H[1] * np.stack([cconv(b[c], H[0][c]) for c in range(2)])
def irn(x): return x / np.sqrt((x ** 2).sum() / 2)
@sfx('cut_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The wharf and the flight at one in the morning. Water against stone, never twice from the same place; far down the hill a pump, four strokes and a breath; a mooring rope taking up and letting off; and over that hardly any air at all."""
    d = 32.0; H = (irn(fit(trench(1.6, 40, 2), N(1.6))), .5); b = lapbed(r, d, 34, 520, .95, H, 2400, .30)
    for k, t in enumerate(np.arange(0, d, .8)): k % 5 < 4 and add(b, stereo(lp(thump(.5, 82, 46, .05, .10, 1, 1.2, .02), 210), .25), t, .055, True)
    for t, p in ((3.1, -.6), (11.4, .7), (19.8, -.5), (27.2, .3)): q = rng('rope', t); add(b, stereo(lp(creak(q, 1.7, 9, 5, 240 * jit(q, .1), 9, .10), 1500), p), t, .075, True)
    for t, p in ((7.7, .8), (15.9, -.8), (24.6, .5)): q = rng('drip', t); add(b, stereo(dripfall(q, 1.0, 5, None, 1100, 2400), p), t, .05, True)
    L = [unit(lsvf(lnoise(d, band(90, 3600, -.8), r), 330 * 2 ** (.5 * wander(d, .2, r, True)), .7)) * (.8 + .2 * wander(d, .25, r, True)) * .022 for _ in range(2)]; return b + np.stack(L)
@sfx('dock_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Under the roof. Drips, each of them with the whole building behind it, and through the end wall the three pumps, not quite in step, more in the feet than in the ears."""
    d = 30.0; H = irn(fit(shed(2.8, 41, 2), N(2.8))); b = np.zeros((2, N(d)))
    for t in np.sort(r.uniform(0, d, 38)): f = r.uniform(700, 2100); x = np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * T(.12) / .12)) / SR) * dec(.12, r.uniform(.006, .02), .001); add(b, stereo(mix((x, 1), (norm(hp(white(.01, r), 2500) * dec(.01, .001, .0001), 0), .2)), r.uniform(-.95, .95)), t, r.uniform(.06, .22), True)
    b = b * .55 + 1.0 * np.stack([cconv(b[c], H[c]) for c in range(2)]) * .55 + lapbed(r, d, 12, 400, .9, (H, .7), 1700, .10); p = np.zeros(N(d))
    for per, f, a in ((1.0, 47, 1), (30 / 29, 52, .8), (30 / 31, 43, .9)): [add(p, thump(.6, f * 1.5, f, .06, .13, 1, 1.4, .03), t, a, True) for t in np.arange(0, d - .01, per)]
    hum = unit(whine(r, d, 49.0, .003, .6, ((1, 1), (2, .8), (3, .4), (6, .12)))); return b + lp(unit(p) * .05 + hum * .016, 260, 2, True) + np.stack([unit(lnoise(d, band(60, 1400, -.9), r)) for _ in range(2)]) * .014
@sfx('harbour_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Basin One: the water is wider and takes longer about it. Beyond the gate a bell buoy, which rings when the swell says so and not when one expects it; something on a chain; a gull, once, that thought it was later than it is."""
    d = 36.0; H = (irn(fit(trench(2.2, 42, 2), N(2.2))), .4); b = lapbed(r, d, 24, 330, .95, H, 1900, .30)
    for k in range(7): L_ = r.uniform(3.2, 4.6); e = np.sin(np.pi * T(L_) / L_) ** 1.7; add(b, stereo(svf(brown(L_, r), 120 + 330 * e, .8) * e, (-.6, .5, -.2, .7)[k % 4]), k * d / 7, .10, True)
    for t, v in ((2.2, .8), (3.9, .5), (9.7, .9), (17.1, .7), (18.3, .35), (20.4, .6), (28.8, .8), (31.0, .45)): q = rng('buoy', t); add(b, stereo(lp(norm(ring(hitpulse(N(4.0), 0, .0016), (587.3 * np.array([.5, 1, 1.004, 1.19, 1.5, 2.0, 2.7]), np.array([.5, 1, .8, .5, .3, .4, .15]), np.array([3.6, 3, 2.8, 2, 1.4, 1, .5]))), 0), 1500), -.45), t, .055 * v, True)
    q = rng('gull'); u = T(.42) / .42; g = np.concatenate([norm(throat(q, .42, (690 + 420 * np.sin(np.pi * u ** .6)) * k, [(1500, 5, 1), (2900, 6, .6)], 1.4, .1, .2) * np.sin(np.pi * u) ** .7, 0) * a for k, a in ((1, .7), (.96, 1), (.9, .6))]); add(b, stereo(lp(g, 2600), .75), 24.4, .028, True)
    for t in (6.5, 14.2, 33.4): q = rng('chain', t); add(b, stereo(lp(norm(chainrun(q, 1.1, 5, (400, 1100), .10), 0), 1700), .4), t, .04, True)
    return b + np.stack([unit(lsvf(lnoise(d, band(70, 3200, -.8), r), 300 * 2 ** (.6 * wander(d, .18, r, True)), .7)) * .026 for _ in range(2)])
@sfx('tide_loop', 1, loop=True, q=6)
def _(r, i):
    """Going out. Small waves a long way off on mud, and each of them a little less far up it."""
    d = 24.0; b = np.zeros((2, N(d)))
    for k in range(6): L_ = r.uniform(4.6, 5.8); u = T(L_) / L_; e = np.where(u < .38, (u / .38) ** 1.8, ((1 - u) / .62) ** 1.6); p = r.uniform(-.7, .7); add(b, stereo(unit(svf(pink(L_, r), 260 + 1700 * e, .75)) * e, p), k * 4.0, .20, True); add(b, stereo(norm(bubbles(r, L_, 260 * np.clip(u * 2 - .7, 0, 1) * (1 - u), 900, 4200) + 1e-9, 0), -p), k * 4.0, .05, True)
    return b + np.stack([unit(lnoise(d, band(60, 900, -.8), r)) * .03 for _ in range(2)])
@sfx('breakfast_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The same street as last night, and it has got the hang of it. Shutters up, cups, a pan with something in it, somebody sweeping; sparrows; two people who say good morning as if they did that every day."""
    d = 36.0; H = irn(fit(decay_ir(1.6, [(140, .9, .6), (420, 1.3, 1), (1300, .95, .7), (3600, .5, .3)], rng('street air'), 2, .02, .02), N(1.6))); b = np.zeros((2, N(d)))
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 100), fc), pan), t % d, a, True)
    def word(q, f0, m): return np.concatenate([np.concatenate([throat(q, a, f0 * (1 + .13 * math.sin(j * 2.1) - .08 * j / m), [(q.uniform(340, 720), 4, 1), (q.uniform(950, 2000), 6, .5), (2600, 6, .15)], 1.2, .05, .25) * np.sin(np.pi * T(a) / a) ** .6, np.zeros(N(q.uniform(.01, .07)))]) for j in range(m) for a in (q.uniform(.09, .2),)])
    for k in range(24): q = rng('morning', k); put(word(q, (122, 208, 160, 240)[int(q.integers(4))] * jit(q, .08), int(q.integers(2, 8))), 1.5 * k + q.uniform(-.5, .5), .11 * q.uniform(.5, 1), q.uniform(-.95, .95), 2300)
    for k in range(26): q = rng('cup', k); f = q.uniform(1700, 3400); put(mix((modal(.35, f * np.array([1, 1.7, 2.6]), [1, .5, .3], [.13, .08, .04], .3), 1), (modal(.35, f * 1.31 * np.array([1, 1.7]), [1, .4], [.09, .05], .3), .6, q.uniform(.03, .12))), q.uniform(0, d), .06 * q.uniform(.4, 1), q.uniform(-.7, .8), 5200)
    for k in range(9): q = rng('broom', k); put(bp(white(.34, q), 1200, 5200) * np.sin(np.pi * T(.34) / .34) ** 1.4, 13.0 + .62 * k, .05, -.7, 4200)
    for k in range(20): q = rng('sparrow', k); u = T(.07) / .07; put(np.concatenate([np.sin(phase((3300 + 1500 * np.sin(np.pi * u * q.uniform(.6, 1.4))) * jit(q, .1))) * np.sin(np.pi * u) ** .8 for _ in range(int(q.integers(1, 5)))]), q.uniform(0, d), .022 * q.uniform(.4, 1), q.uniform(-1, 1), 7000)
    q = rng('pan'); fr = norm(sparks(q, 9.0, 160 * np.sin(np.pi * T(9.0) / 9.0) ** .5, 1800, 7000), 0) + .3 * unit(bp(white(9.0, q), 2200, 7000)) * np.sin(np.pi * T(9.0) / 9.0) * .2; put(fr, 22.5, .05, .6, 6000); put(np.concatenate([fit(plank(q, .1, 390 * jit(q, .1), .03, .0005), N(.05)) for _ in range(18)]), 5.2, .08, -.3, 2800); put(np.concatenate([fit(plank(q, .1, 410 * jit(q, .1), .03, .0005), N(.045)) for _ in range(18)]), 30.6, .05, .8, 2200)
    for k in range(18): q = rng('step8', k); put(mix((stone(q, .12, 700), 1), (thump(.1, 170, 100, .008, .018), .6)), q.uniform(0, d), .05 * q.uniform(.4, 1), q.uniform(-.9, .9), 3200)
    return b * .5 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .55 + np.stack([unit(lsvf(lnoise(d, band(90, 2600, -.7), r), 420, .7)) * .009 for _ in range(2)])

# ── Pumps ────────────────────────────────────────────────────────────────────
@sfx('cut_pump_loop', 1, loop=True, q=5)
def _(r, i):
    """One of the three back-pumps: a beam engine's grandchild. Eighty strokes a minute, and it is running the wrong way, so every stroke ends in a knock that is not supposed to be there. (`pump_loop` is the little one on the refinery car.)"""
    d = 3.0; x = np.zeros(N(d))
    for k in range(4): t = k * .75; add(x, mix((thump(.6, 92, 40, .05, .13, 1, 1.8, .012), 1), (norm(svf(pink(.55, r), 260 + 700 * np.sin(np.pi * T(.55) / .55) ** 2, 1.3, 'bp') * np.sin(np.pi * T(.55) / .55) ** 1.5, 0), .5, .08), (clack(r, 410 * jit(r, .03), .1, .0010, 120, 1.4, .1, .3, 4), .5, .39), (iron(r, 176, .25, .4, .0016), .28, .392), (lap_(r, .3, 300), .3, .45)), t, (1, .9, 1, .94)[k], True)
    return norm(x, 0) * .5 + unit(lnoise(d, band(60, 900, -.5), r)) * .05 + unit(whine(r, d, 49.0, .004, 1, ((1, 1), (2, .8), (4, .3)))) * .05
@sfx('pump_stop', 2, q=3)
def _(r, i):
    """Two more strokes, each with less of a point to it, and the pipe drains back."""
    d = 4.2; x = np.zeros(N(d)); [add(x, mix((thump(.7, 92 - 9 * k, 38, .06, .14, 1, 1.6, .015), 1), (clack(r, (400 - 40 * k) * jit(r), .12, .0012, 115, 1.4, .1, .35, 4), .6, .3 + .1 * k)), t, g) for k, (t, g) in enumerate(((0, 1), (.95, .8), (2.15, .5)))]; e = curve(2.8, (0, 0), (.5, 1), (2.8, 0)); return finish(space(mix((x, 1), (norm(bubbles(r, 2.8, 420 * e, 140, 900) + .4 * unit(svf(pink(2.8, r), 500 * e + 90, .9)) * e, 0), .4, 1.2), (creak(r, 1.0, 14, 5, 160, 11, .2), .25, 2.3), dur=d), shed(1.8, 43), .22, 38), 1.4, end=-46, fade=.7)

# ── Paddles, races, pounds, leaves ───────────────────────────────────────────
@sfx('paddle_ping', 4, q=3)
def _(r, i):
    """The plate, hit: enamel on cast iron, a B, and the rack behind it jumps one tooth."""
    f = B5 * (1, 1.005, .994, 1.010)[i]; m = (f * np.array([1, 1.003, 1.5, 2.71, 2.73, 5.0]), np.array([1, .8, .35, .6, .5, .25]), np.array([.8, .7, .4, .32, .3, .14])); return finish(space(mix((norm(ring(hitpulse(N(1.0), 0, .00014), m), 0), .9), (norm(hp(white(.008, r), 3000) * dec(.008, .0013, .00005), 0), .45), (iron(r, 290, .14, .3, .0007), .4, .002), (clack(r, 820 * jit(r), .04, .0005, 190, 1.1, .1, .12, 3), .5, .05)), trench(.7, 1), .16, 180), 1.5, end=-46, fade=.25)
@sfx('paddle_rattle', 3, q=3)
def _(r, i):
    """The warning. The pawl is out and the rack runs up by itself, faster and faster, with the paddle groaning in its frame. No water in it: that is what it is a warning of. 1.25 s, stretched to the time there is."""
    d = 1.45; return finish(space(mix((rack(r, 1.35, 11, 34), 1), (creak(r, 1.2, 16, 48, 210 * jit(r), 11, .12), .45, .02), (norm(chainrun(r, 1.2, 9, (600, 1500), .05), 0), .2, .05), dur=d), trench(.7, 2), .16, 90), 1.5, end=-60, fade=.1)
@sfx('paddle_gush', 3, q=3)
def _(r, i):
    """It is up. A culvert as high as a man coughs out its air, a door of water after it, and the stones it had been keeping."""
    d = 2.4; x = np.zeros(N(d)); e = curve(1.9, (0, 0), (.05, 1), (.6, .75), (1.9, 0)); add(x, norm(rush(r, 1.9, 620, False) * e, 0), .03, 1); return record(space(mix((thump(1.0, 108 * jit(r), 32, .05, .17, 1, 2, .003), 1), (burst(r, .7, [(60, .5, 4), (170, .4, 4), (480, .28, 2), (1400, .18, 1), (4200, .11, -1)], .004), .9), (x, 1), (hull(r, .9, ((0, .0014, 1),), 4, 74), .35), (boulders(r, 1.2, 9, .7), .35, .08), dur=d), trench(1.2, 3), .20, 40), (-1, 0, 0, -2, -3, -5, -7, -11, -19), (-20, 4, .004, .12), 1.6, -46, .6, 28, push=7)
@sfx('race_loop', 1, loop=True, q=4)
def _(r, i):
    """Down the lane, eleven metres a second. It is wide, it is white, and it does not negotiate."""
    d = 3.0; return lsat(np.stack([rush(r, d, 760, True, 1.25) for _ in range(2)]) * .55, 1.6)
@sfx('race_end', 3, q=3)
def _(r, i):
    """The paddle drops. The roar has nothing behind it any more, falls over its own feet, and runs off down the stones."""
    d = 2.6; u = T(2.4) / 2.4; e = np.exp(-3.4 * u) * (1 - u) ** .5; return finish(space(mix((oakbeam(r, 88, .8), .55), (norm(rush(r, 2.4, 420, False) * e, 0), 1), (norm(bubbles(r, 2.4, 420 * np.sin(np.pi * u ** .5) ** 1.2, 300, 2200), 0), .55, .1), (dripfall(r, 1.6, 26, np.linspace(1, .1, N(1.6))), .18, .9), dur=d), trench(1.0, 4), .20, 45), 1.4, end=-46, fade=.6)
@sfx('pound_fall_loop', 1, loop=True, q=4)
def _(r, i):
    """A lock emptying: a drain with four hundred tonnes over it. The swirl is a throat that opens and shuts, and the walls come up out of the water dripping."""
    d = 4.0; m = .5 + .5 * np.sin(ptone(np.full(N(d), .75))); L = []
    for c in range(2): L.append(unit(lsvf(lnoise(d, band(70, 3000, -.5), r), 330 * 2 ** (1.1 * (m - .5) + .3 * wander(d, 3, r, True)), 2.2, 'bp')) * (.55 + .45 * m) * .45 + unit(lnoise(d, band(34, 200, -.4), r)) * .30 + unit(bubbles(r, d, 700 * (.4 + m), 120, 800, True)) * .35 + unit(bubbles(r, d, 60, 1000, 3600, True, 12)) * .06)
    return np.stack(L)
@sfx('pound_rise_loop', 1, loop=True, q=4)
def _(r, i):
    """And filling: it comes from underneath, so one hears not water but the surface lifting: a boil, wide and even, getting at the walls."""
    d = 4.0; L = []
    for c in range(2): g = 1 + .22 * wander(d, 4, r, True); L.append(unit(lsvf(lnoise(d, band(60, 4200, -.45), r), 560 * 2 ** (.35 * wander(d, 2.5, r, True)), .8)) * .42 * g + unit(bubbles(r, d, 1300, 160, 1100, True)) * .42 * g + unit(lnoise(d, band(36, 170, -.4), r)) * .22)
    return np.stack(L)
@sfx('pound_level', 3, q=3)
def _(r, i):
    """It is there. A slap that goes once round the walls, comes back smaller, and the whole surface is true again."""
    d = 2.4; b = np.zeros((2, N(d))); [add(b, stereo(lap_(r, .7 - .06 * k, 430 - 20 * k), p), t, g) for k, (t, p, g) in enumerate(((0, -.7, 1), (.24, .6, .75), (.52, -.3, .5), (.86, .7, .33), (1.25, -.6, .2)))]; add(b, stereo(thump(.9, 74 * jit(r), 40, .06, .16, 1, 1.3, .01)), 0, .5); return finish(space(b, fit(trench(1.4, 5, 2), N(1.4)), .24, 45), 1.35, end=-46, fade=.6)
@sfx('gate_creak', 4, q=3)
def _(r, i):
    """A leaf of oak four metres high feels the weight on it change: the collar, the heel post in its stone cup, and a groan that is mostly wood."""
    d = r.uniform(1.5, 2.1); return finish(space(mix((creak(r, d, r.uniform(9, 13), r.uniform(18, 30), 128 * jit(r, .1), 10, .16), 1), (norm(groan(r, d, r.uniform(8, 13), (np.array([74, 118, 171, 260, 390.]) * jit(r, .08), np.array([1, .9, .7, .5, .3]), np.array([.16, .14, .11, .08, .06])))[:N(d)], 0), .6), (oakbeam(r, 76 * jit(r), .7), .5, d * .8), (dripfall(r, d, 8), .07), dur=d + .5), trench(1.0, 6 + i), .20, 45), 1.4, end=-46, fade=.4)
@sfx('gate_leak_loop', 1, loop=True, q=4)
def _(r, i):
    """Two jets as thin as a finger through a shut gate, sixty years old both of them."""
    d = 3.0; return unit(lsvf(lnoise(d, band(700, 9000, -.3), r), 2700 * 2 ** (.15 * wander(d, 5, r, True)), 1.1, 'bp')) * .30 * (1 + .25 * wander(d, 11, r, True)) + unit(bubbles(r, d, 240, 700, 3400, True)) * .32
@sfx('weir_loop', 1, loop=True, q=5)
def _(r, i):
    """The by-wash: a sheet of water the width of a door over a stone lip, day and night."""
    d = 5.0; return np.stack([unit(lsvf(lnoise(d, band(120, 7000, -.4), r), 1150 * 2 ** (.12 * wander(d, 2, r, True)), .75)) * .34 * (1 + .1 * wander(d, 6, r, True)) + unit(bubbles(r, d, 900, 240, 1900, True)) * .26 + unit(lnoise(d, band(60, 260, -.3), r)) * .09 for _ in range(2)])
@sfx('cut_gate', 2, q=3)
def _(r, i):
    """The way on: an oak door between two sections, a bar as thick as an arm drawn back, and it goes on its own weight."""
    d = 2.6; return finish(space(mix((iron(r, 205, .3, .6, .0012), .7), (scrape(r, .4, 300, 2600, None, 34, bar(205, r, .2)), .5, .05), (clack(r, 430 * jit(r), .14, .0010, 130, 1.4, .15, .35, 4), .9, .42), (creak(r, 1.4, 11, 24, 118 * jit(r), 11, .18), .9, .55), (norm(rush(r, 1.2, 300, False) * np.sin(np.pi * T(1.2) / 1.2), 0), .16, .6), (oakbeam(r, 66, 1.0, .26), 1, 1.85), (thump(.6, 92, 44, .03, .09), .7, 1.85), dur=d), trench(1.2, 11), .20, 50), 1.45, end=-46, fade=.5)

# ── Barges ───────────────────────────────────────────────────────────────────
@sfx('barge_ground', 2, q=3)
def _(r, i):
    """Two hundred tonnes sit down in the mud: the keel first, then the turn of the bilge, a sigh out of the hold, and the salt in her settling."""
    d = 3.4; return record(space(mix((thump(1.4, 66 * jit(r), 26, .08, .28, 1, 1.8, .008), 1.2), (hull(r, 1.8, ((0, .003, 1), (.22, .003, .5)), 4.5, 52), .8), (squelch(r, .7), .6, .03), (creak(r, 1.7, 12, 5, 96 * jit(r), 12, .3), .5, .25), (norm(pour(r, 1.6, curve(1.6, (0, 0), (.15, 1), (1.6, 0)), 400, 4200), 0), .16, .15), (lap_(r, .9, 330), .4, .2), dur=d), trench(1.2, 13), .20, 36), (0, 0, -1, -3, -5, -8, -11, -16, -25), (-20, 4, .005, .14), 1.55, -46, .7, 25, .15, push=6)
def squelch(r, d=.3, k=1.0):
    """Mud: it takes the thing, and gives it back unwillingly. No crack in it anywhere."""
    u = T(d) / d; return norm(mix((norm(svf(pink(d, r), (240 + 520 * u) * k, 2.4, 'bp') * np.sin(np.pi * u ** .6) ** 1.2, 0), 1), (norm(bubbles(r, d, 170 * np.sin(np.pi * u) + 20, 170 * k, 760 * k, False, 4) + 1e-9, 0), .8), (thump(min(d, .25), 120 * k, 58 * k, .02, .045, 1, 1.3, .004), .7)), 0)
@sfx('barge_float', 2, q=3)
def _(r, i):
    """And let go again: the mud gives her up with a kiss, she rolls a hand's breadth, and every fender on the wall has an opinion."""
    d = 3.0; return finish(space(mix((squelch(r, 1.0, .7), 1), (thump(1.0, 58, 34, .07, .2, 1, 1.4, .02), .7, .35), (creak(r, 1.6, 6, 15, 110 * jit(r), 12, .28), .7, .5), (lap_(r, .8, 380), .5, .8), (norm(chainrun(r, .8, 6, (500, 1400), .07), 0), .2, 1.2), (oakbeam(r, 92, .6), .3, 1.7), dur=d), trench(1.2, 14), .20, 40), 1.4, end=-46, fade=.6)
@sfx('barge_creak', 5, q=4)
def _(r, i):
    """Moored, and working at it."""
    d = r.uniform(1.4, 2.4); return finish(space(mix((creak(r, d, r.uniform(5, 9), r.uniform(9, 17), r.uniform(120, 210), 10, .16), 1), (norm(groan(r, d, r.uniform(6, 12), lattice(r, r.uniform(66, 92), 10, .5))[:N(d)], 0), .35), (lap_(r, .5, 420), .3, d * .4)), trench(1.0, 15 + i), .20, 50), 1.35, end=-46, fade=.4)

# ── Underfoot, and in it ─────────────────────────────────────────────────────
@sfx('step_stone', 6)
def _(r, i):
    """Dressed stone, wet, worn to a dish: a flat close knock with a film of water under the sole."""
    return finish(mix((boot(r, (np.array([460, 820, 1390, 2300]) * jit(r, .07), np.array([1, .75, .5, .28]), np.array([.018, .014, .010, .007])), box_modes(r, 118, .028), .034, .0008, .24, .16), 1), (norm(bp(white(.09, r), 1500, 7500) * dec(.09, .016, .003), 0), .12, .004), (norm(bubbles(r, .2, curve(.2, (0, 220), (.08, 60), (.2, 0)), 900, 2900), 0), .13, .01), (gear(r), .07, .02)), 1.4, end=-46)
@sfx('step_timber', 6)
def _(r, i):
    """A plank walk over nothing, or the deck of a barge: thicker and wetter than the floors in town."""
    return finish(mix((plank(r, .34, 128, .10, .0022), 1), (plank(r, .3, 152, .08, .0028), .5, .058 * jit(r, .15)), (norm(ring(hitpulse(N(.34), 0, .004), box_modes(r, 74, .09)), 0), .7), (creak(r, .22, 30, 55, 380, 7, .06), .10 if i % 3 == 0 else .03, .06), (norm(bubbles(r, .2, 90, 800, 2400) + 1e-9, 0), .05, .01), (gear(r), .08, .02)), 1.4, end=-46)
@sfx('step_mud', 6)
def _(r, i):
    """The bottom of a drained pound."""
    return finish(mix((squelch(r, .30 * jit(r, .12), jit(r, .1)), 1), (squelch(r, .16, 1.7 * jit(r, .1)), .45, .16 * jit(r, .15)), (thump(.2, 104, 54, .016, .04), .6), (gear(r), .06, .03)), 1.35, end=-46)
@sfx('step_water', 6)
def _(r, i):
    """Up to the knee: in with the heel, a push, and out with the toe."""
    d = .55; return finish(mix((splash(r, .4, .55 * jit(r, .1), .7), 1), (norm(svf(pink(.3, r), 500 + 900 * T(.3) / .3, 1.2, 'bp') * np.sin(np.pi * T(.3) / .3) ** 1.5, 0), .5, .09), (norm(bubbles(r, .3, curve(.3, (0, 120), (.3, 10)), 1300, 3800, False, 9), 0), .22, .22), (stone(r, .12, 420), .12, .01), dur=d), 1.35, end=-46, fade=.12)
@sfx('wade_loop', 1, loop=True, q=4)
def _(r, i):
    """To the chest: the body is a bow and has a wave in front of it. Two pushes in two seconds."""
    d = 2.4; x = np.zeros(N(d)); [add(x, mix((norm(svf(pink(.9, r), 280 + 620 * np.sin(np.pi * T(.9) / .9) ** 1.6, 1.1, 'bp') * np.sin(np.pi * T(.9) / .9) ** 1.5, 0), 1), (norm(bubbles(r, .9, 260 * np.sin(np.pi * T(.9) / .9), 260, 1500), 0), .7, .05)), t, g, True) for t, g in ((.0, 1), (1.2, .88))]; return norm(x, 0) * .5 + unit(lnoise(d, band(90, 1500, -.5), r)) * .035
@sfx('swim_loop', 1, loop=True, q=4)
def _(r, i):
    """Afloat, moving: water along the ears, higher and closer than wading, with no floor in it."""
    d = 3.0; return np.stack([unit(lsvf(lnoise(d, band(130, 3200, -.5), r), 520 * 2 ** (.7 * wander(d, 1.6, r, True)), 1.3, 'bp')) * .34 * (.7 + .3 * wander(d, 1.6, r, True)) + unit(bubbles(r, d, 190, 340, 2300, True)) * .30 for _ in range(2)])
@sfx('swim_stroke', 4, q=3)
def _(r, i):
    """One arm, properly: the reach, the pull, a wash of bubbles going past the ear."""
    d = 1.0; u = T(.6) / .6; return finish(mix((splash(r, .35, .7, .5), .6), (norm(svf(pink(.6, r), 240 + 1300 * np.sin(np.pi * u) ** 1.5, 1.2, 'bp') * np.sin(np.pi * u) ** 1.2, 0), 1, .05), (norm(bubbles(r, .7, 620 * np.sin(np.pi * T(.7) / .7) ** 1.3, 230, 1700), 0), .8, .10), (thump(.4, 96, 50, .04, .09, 1, 1.2, .02), .5, .05), dur=d), 1.35, end=-46, fade=.2)
@sfx('water_in', 4, q=3)
def _(r, i):
    """You, from a quay. It does not hurt, and says so."""
    d = 1.7; return record(space(mix((splash(r, 1.5, 1.7 * jit(r)), 1), (thump(.9, 96 * jit(r), 34, .05, .16, 1, 1.6, .005), .7), (cloth(r, .4, 220, 2200, 20), .15, .02), dur=d), trench(.9, 20), .16, 45), (-3, 0, 0, -1, -3, -4, -6, -10, -17), (-20, 3.5, .004, .1), 1.4, -46, .35, 30, push=5)
@sfx('water_out', 3, q=3)
def _(r, i):
    """Out over the edge. Most of it comes with you, and then goes back, off the elbows."""
    d = 1.9; return finish(space(mix((norm(svf(pink(.6, r), 400 + 2100 * T(.6) / .6, .9) * np.sin(np.pi * T(.6) / .6) ** .9, 0), .8), (norm(bubbles(r, 1.7, 520 * curve(1.7, (0, .2), (.35, 1), (.9, .3), (1.7, .02)), 700, 3300, False, 8), 0), 1, .1), (cloth(r, .5, 200, 1900, 16), .3, .1), (squelch(r, .2, 1.5), .35, .55), (gear(r, .4, 1.4), .12, .5), dur=d), trench(.7, 21), .12, 90), 1.35, end=-46, fade=.4)
@sfx('under_loop', 1, loop=True, q=5)
def _(r, i):
    """The head under. No top at all, one's own blood, and bubbles going the right way without one."""
    d = 4.0; return np.stack([unit(lnoise(d, band(30, 260, -.7), r)) * .36 * (1 + .2 * wander(d, 1.5, r, True)) + lp(unit(bubbles(r, d, 34, 130, 620, True, 9)) * .30, 700, 2, True) + unit(lsvf(lnoise(d, band(120, 900), r), 330 * 2 ** (.4 * wander(d, 1, r, True)), 4, 'bp')) * .06 for _ in range(2)])
@sfx('washed', 2, q=3)
def _(r, i):
    """It has got you: the feet go first, then up is somewhere else."""
    d = 2.0; u = T(1.8) / 1.8; e = curve(1.8, (0, 0), (.10, 1), (1.0, .9), (1.8, 0)); return finish(mix((splash(r, .8, 1.4), .8), (norm(rush(r, 1.8, 620, False) * e * (.7 + .3 * np.sin(phase(1.9 + u))), 0), 1, .03), (norm(bubbles(r, 1.8, 900 * e, 140, 900), 0), .6, .1), (gear(r, .6, 1.8), .15, .05), (thump(.6, 90, 34, .06, .14, 1, 1.5, .006), .7, .02), dur=d), 1.5, end=-46, fade=.4)
@sfx('boathook', 3, q=3)
def _(r, i):
    """Lark has you: an iron hook in a strap, the pole bending, and a great deal of water going back where it belongs."""
    d = 2.0; return finish(space(mix((clack(r, 980 * jit(r), .09, .0005, 230, .9, .2, .25, 4), .9), (plank(r, .3, 230, .09, .0014), .7, .012), (creak(r, .55, 46, 20, 360 * jit(r), 8, .08), .5, .04), (cloth(r, .4, 260, 2600, 26), .45, .03), (norm(bubbles(r, 1.6, 640 * curve(1.6, (0, 0), (.25, 1), (1.6, .03)), 600, 3400, False, 8), 0), .8, .2), (norm(svf(pink(.6, r), 1500 * (1 - .6 * T(.6) / .6), .9) * np.sin(np.pi * T(.6) / .6), 0), .5, .12), (thump(.4, 128, 60, .02, .05), .6, .5), dur=d), trench(.7, 22), .12, 70), 1.4, end=-46, fade=.4)

# ── Bullets ──────────────────────────────────────────────────────────────────
@sfx('imp_water', 6, q=3)
def _(r, i):
    """A spit, a hole, and the hole closing: tk-poonk."""
    f = 420 * jit(r, .25); d = .5; g = np.sin(phase(f * (1 + .9 * np.minimum(T(.09) / .06, 1)))) * dec(.09, .016, .003); return finish(mix((norm(hp(white(.012, r), 1800) * dec(.012, .002, .00005), 0), .8), (splash(r, .4, .5, .8), .8, .001), (g, .55, .035), (norm(bubbles(r, .4, curve(.4, (0, 0), (.1, 130), (.4, 5)), 1700, 5200, False, 7), 0), .25, .06), dur=d), 1.5, end=-46, fade=.1)
@sfx('imp_stone', 6, q=3)
def _(r, i):
    d = .55; return finish(mix((burst(r, .14, [(280, .05, 0), (900, .042, 2), (2700, .03, 2), (7500, .018, 0)], .00012), 1), (stone(r, .14, 1150 * jit(r, .12), .00025), .5), (thump(.12, 230, 108, .007, .018), .55), (chips(r, d, 12, .35, 1500, 5200), .30, .02), (norm(crunch(r, d, curve(d, (0, 2600), (.05, 500), (d, 8)), 1600, 8000, .4), 0), .28, .002)), 1.7, end=-46, fade=.1)
@sfx('imp_timber', 6, q=3)
def _(r, i):
    """Oak that has been wet for two hundred years: it takes the ball and shuts behind it."""
    return finish(mix((plank(r, .34, 215 * jit(r, .15), .07, .0004), 1), (burst(r, .1, [(260, .05, 1), (800, .04, 2), (2400, .024, 0), (6000, .012, -5)], .0001), .75), (splinter(r, .4, 4, .10), .28, .002), (thump(.14, 200, 96, .009, .022), .6), (squelch(r, .10, 2.6), .18, .01)), 1.65, end=-46, fade=.08)
@sfx('imp_mud', 6, q=3)
def _(r, i): return finish(mix((thump(.2, 170 * jit(r, .1), 62, .013, .034), 1), (squelch(r, .18, 1.6 * jit(r, .15)), .9, .004), (burst(r, .1, [(200, .05, 2), (650, .035, 1), (2000, .02, -3)], .0004), .7), (rubble(r, .45, 8, .3, 300, 1300), .2, .06)), 1.5, end=-46, fade=.1)

# ── Legger: light, on the water ──────────────────────────────────────────────
def spindle(r, f, t=.035): return (np.array([1, 1.9, 3.1, 4.8]) * f * jit(r, .07), np.array([1, .75, .5, .3]), np.array([t, t * .75, t * .5, t * .3]))
@sfx('legger_step_water', 6, q=4)
def _(r, i):
    """A pontoon the size of a loaf put down flat on the surface: a pat, a ring, a suck."""
    return finish(mix((thump(.16, 210 * jit(r, .08), 118, .012, .028, 1, 1.3, .002), .9), (norm(ring(hitpulse(N(.2), 0, .0016), spindle(r, 340, .05)), 0), .5), (splash(r, .26, .42, .5), .55), (norm(bubbles(r, .2, 130, 800, 2600, False, 9) + 1e-9, 0), .3, .06), (servo(r, .14, 320, 620, 9), .07, .02)), 1.35, end=-46)
@sfx('legger_step_dry', 5, q=4)
def _(r, i):
    """The same foot on a bed. It is the wrong foot, and it knows."""
    return finish(mix((norm(ring(hitpulse(N(.3), 0, .0012), spindle(r, 260, .07)), 0), 1), (squelch(r, .2, 1.3), .5, .01), (creak(r, .22, 60, 26, 460 * jit(r, .1), 7, .05), .35, .03), (clack(r, 1500 * jit(r, .08), .03, .0004, 300, .6, .15, .09, 3), .4, .06)), 1.35, end=-46)
@sfx('legger_fire', 5, q=3)
def _(r, i):
    """The boat-hook gun: a spring, a bow and an iron dart. A twang with a thud in front of it, and hardly any powder."""
    k = jit(r, .05); st = norm(string(hitpulse(N(.5), 0, .0011) * 30 + 0, 146 * k, .5, .5, .1, .03, .04), 0); return finish(space(mix((clack(r, 700 * k, .06, .0006, 170, 1.3, .2, .2, 4), 1), (st, .55), (thump(.25, 190 * k, 70, .014, .04), .9), (air(r, .22, .04, 900, 8000, .002), .5, .003), (whoosh(r, .22, 900, 4200, .2, 1.2, 1.5), .4, .012)), trench(.6, 24), .16, 90), 1.55, end=-46, fade=.1)
@sfx('legger_strand', 3, q=3)
def _(r, i):
    """The floor has gone. Four long legs come down on mud at four different times, a squawk, and a lot of gears looking for the water."""
    d = 1.5; x = np.zeros(N(.9)); [add(x, mix((norm(ring(hitpulse(N(.3), 0, .0012), spindle(r, 240 * jit(r, .1), .07)), 0), 1), (squelch(r, .24), .6)), t, g) for t, g in ((0, 1), (.09, .8), (.21, .9), (.42, .6))]; u = T(.4) / .4; return finish(space(mix((x, 1), (throat(r, .4, (520 - 240 * u) * jit(r), [(950, 4, 1), (2200, 6, .7), (3400, 6, .4)], 2.6, .2) * np.sin(np.pi * u) ** .6, .5, .08), (servo(r, .8, 260, 880, 9, .1, .4), .35, .3), (splash(r, .6, .8, .8), .4), dur=d), trench(.8, 25), .16, 80), 1.5, end=-46, fade=.25)
@sfx('legger_die', 3, q=3)
def _(r, i): return finish(space(mix((collapse(r, .9, 8, (500, 3200), (.03, .14), (150, 62)), 1), (splash(r, .9, 1.0), .6, .06), (powerdown(r, .5, 560 * jit(r, .08), 90, .13), .35), (sparks(r, .4, curve(.4, (0, 600), (.4, 10)), 2000, 8000), .2), (creak(r, .4, 60, 16, 420, 8, .07), .3, .05), (norm(bubbles(r, .9, 260 * np.linspace(1, 0, N(.9)), 220, 1200), 0), .35, .35)), trench(.9, 26), .16, 70), 1.55, end=-46, fade=.3)

# ── Diver: copper, slow, underneath ──────────────────────────────────────────
def copper(r, dur=.7, f=172, t=.32, w=.0016): return norm(ring(hitpulse(N(dur), 0, w), (f * np.array([1, 1.004, 1.52, 2.21, 2.93, 4.05, 5.6]) * jit(r, .03), np.array([1, .8, .8, .55, .45, .25, .15]), t * np.array([1, .95, .8, .6, .45, .3, .2]))), 0)
@sfx('diver_step', 5, q=3)
def _(r, i):
    """Lead soles. Heard on stone and through a metre of water alike, because it is mostly below everything."""
    return finish(mix((thump(.5, 92 * jit(r), 36, .026, .08, 1, 1.8, .002), 1), (copper(r, .5, 150 * jit(r, .08), .16, .003), .7), (squelch(r, .3, .8), .4, .01), (stone(r, .16, 300, .0016), .5), (creak(r, .35, 26, 12, 230, 8, .08), .16, .10)), 1.5, end=-46, fade=.1)
@sfx('diver_bubbles_loop', 1, loop=True, q=4)
def _(r, i):
    """Its air, coming up. A handful, then three, then a handful: a breath one can count."""
    d = 3.0; e = np.maximum(.06, np.sin(np.pi * ((T(d) % 1.5) / 1.5)) ** 2); return unit(bubbles(r, d, 130 * e, 240, 1300, True, 9)) * .5 + unit(lnoise(d, band(200, 2200, -.4), r)) * .03 * e
@sfx('diver_surface', 3, q=3)
def _(r, i):
    """First the water boils, then there is a helmet in it."""
    d = 2.4; return finish(space(mix((norm(bubbles(r, .9, 1300 * curve(.9, (0, .3), (.8, 1), (.9, 0)), 130, 900), 0), .7), (splash(r, 1.4, 1.9), 1, .42), (copper(r, .9, 140, .45), .5, .48), (thump(.8, 84, 34, .05, .14), .8, .44), (norm(bubbles(r, 1.2, 520 * np.linspace(1, 0, N(1.2)) ** 1.5, 800, 3400, False, 8), 0), .4, .9), (air(r, .7, .18, 500, 6000, .02, .7), .4, .8), dur=d), trench(1.0, 28), .16, 45), 1.5, end=-46, fade=.5)
@sfx('diver_hook', 3, q=3)
def _(r, i): d = 1.1; return finish(space(mix((servo(r, .4, 70, 240, 11, .15, .3), .45), (whoosh(r, .55, 110, 1100, .55, 1, 1.7), 1, .02), (iron(r, 300 * jit(r), .22, .5, .0008), .7, .31), (thump(.3, 124, 50, .02, .05), .8, .31), (norm(chainrun(r, .5, 5, (900, 2200), .05), 0), .25, .2), (dripfall(r, .7, 30, None, 900, 3600), .16, .3), dur=d), trench(.8, 31), .15, 60), 1.5, end=-46, fade=.2)
@sfx('diver_heave', 3, q=3)
def _(r, i):
    """The grapnel goes: a coil of chain off a copper shoulder, and it is a long chain."""
    d = 1.4; return finish(space(mix((clack(r, 480 * jit(r), .12, .0009, 130, 1.4, .15, .3, 4), .9), (whoosh(r, .7, 120, 1500, .3, 1, 1.6), 1, .03), (norm(chainrun(r, .9, 30, (700, 2100), .05, False, np.sort(.05 + .75 * r.beta(1.2, 1.6, 30))), 0), .75), (copper(r, .5, 165, .2), .4), (air(r, .4, .08, 700, 6500, .004), .35, .02), dur=d), trench(.8, 34), .15, 55), 1.5, end=-46, fade=.25)
@sfx('diver_chain_loop', 1, loop=True, q=4)
def _(r, i):
    """Hauling: a winch on its chest, link after link over a brass lip."""
    d = 2.0; x = np.zeros(N(d)); [add(x, mix((norm(ring(hitpulse(N(.14), 0, .0005), bar(r.uniform(760, 1250), r, .06, 3000, ratios=DISC[:6])), 0), 1), (thump(.12, 150, 86, .010, .025), .5)), t, (1, .75)[k % 2], True) for k, t in enumerate(every(d, 1 / 9, r, .06))]; return lsat(norm(lap(lambda v: comp(v, -26, 8, .001, .05), unit(x) * .4 + unit(whine(r, d, 87, .01, 3, ((1, 1), (2, .8), (3, .5), (5, .3), (9, .15)))) * .14 + unit(lring(lnoise(d, band(200, 3000), r) * .3, bar(172, r, .2, 1500, ratios=DISC))) * .10), 0), 2.5)
@sfx('diver_chain_snap', 2, q=3)
def _(r, i):
    d = 1.4; return finish(space(mix((norm(hp(white(.010, r), 1200) * dec(.010, .0018, .00005), 0), .8), (iron(r, 520 * jit(r), .3, .7, .0004), 1, .001), (thump(.25, 200, 70, .012, .035), .8), (whoosh(r, .4, 400, 3000, .2, 1.1, 1.6), .5, .02), (norm(chainrun(r, .9, 16, (900, 2600), .06), 0), .5, .05), (splash(r, .5, .7), .3, .5), dur=d), trench(.9, 36), .16, 70), 1.6, end=-46, fade=.25)
@sfx('diver_float_pop', 3, q=3)
def _(r, i):
    """A cork ball the size of a head, painted red, with all its air in it."""
    d = 1.5; return finish(space(mix((burst(r, .2, [(240, .07, 1), (700, .055, 2), (2000, .035, 2), (6000, .02, 0)], .0001), 1), (modal(.2, np.array([310, 505, 790]) * jit(r), [1, .6, .3], [.05, .035, .02], .5, drop=.3, dropt=.02), .8), (air(r, .8, .22, 1100, 9500, .002, .4), .6, .01), (norm(bubbles(r, 1.1, 700 * np.linspace(1, 0, N(1.1)) ** 1.4, 250, 1700), 0), .7, .08), dur=d), trench(.8, 38), .15, 90), 1.55, end=-46, fade=.3)
@sfx('diver_die', 2, q=3)
def _(r, i):
    """The glass, then the sea in it. It goes over backwards like a bell buoy."""
    d = 3.2; gl = np.zeros(N(.8)); [add(gl, modal(.25, r.uniform(2200, 5200) * np.array([1, 1.6]), [1, .4], r.uniform(.02, .09)), t, r.lognormal(-1, .5)) for t in np.sort(r.beta(1, 3, 26) * .5)]
    x = punch(boom(r, 1.0, (116 * jit(r), 38, .036, .13, 1), [(56, .5, 1), (150, .42, 2), (420, .3, 1), (1200, .2, 1), (3600, .11, -1)], .007), BANG, .12, 4.5); return finish(space(mix((x, .9), (norm(gl, 0), .35), (norm(bubbles(r, 1.6, 900 * curve(1.6, (0, .2), (.3, 1), (1.6, 0)), 110, 800), 0), .7, .1), (powerdown(r, 1.2, 150 * jit(r), 26, .36, 3), .4, .05), (copper(r, 2.0, 118, 1.2, .003), .9, 1.05), (thump(.9, 78, 30, .05, .16), .9, 1.05), (splash(r, 1.2, 1.7), .5, 1.1), dur=d), trench(1.2, 39), .17, 40), 1.5, end=-46, fade=.6)
@sfx('robot_drown', 4, q=3)
def _(r, i):
    """Salt water in the works. It buzzes, it buzzes under water, and one last bubble."""
    d = 1.9; k = jit(r, .1); e = curve(.9, (0, 1), (.5, .7), (.9, 0)); z = sparks(r, .9, 900 * e, 1200, 6000) * (.6 + .4 * np.sign(np.sin(phase(np.full(N(.9), 100.0))))); hum = sat(np.sin(phase(np.full(N(.9), 100.0) * k)) * e * 1.4, 2.5); f = 170 * (1 + .8 * T(.3) / .3)
    return finish(space(mix((norm(z, 0), .6), (hum, .35), (lp(throat(r, .7, 210 * k * (1 - .5 * T(.7) / .7), [(500, 3, 1), (1100, 5, .6)], 3, .3) * dec(.7, .3, .01), 1200), .5, .05), (norm(bubbles(r, 1.3, 420 * curve(1.3, (0, .2), (.5, 1), (1.3, 0)), 180, 1000), 0), .9, .1), (np.sin(phase(f)) * np.sin(np.pi * T(.3) / .3) ** 1.5, .6, 1.42), dur=d), trench(.8, 45), .14, 60), 1.45, end=-46, fade=.3)
@sfx('robot_washed', 4, q=3)
def _(r, i):
    """Off it goes, down the drain: a cry with the feet knocked out from under it, and tin against stone, getting further away."""
    d = 2.3; k = jit(r, .12); u = T(d) / d; cry = throat(r, .36, (250 + 110 * np.sin(np.pi * T(.36) / .36)) * k, [(800, 4, 1), (1900, 6, .8), (3000, 6, .4)], 3, .3); x = fit(mix((cry, .8), (splash(r, .9, 1.2), .8, .02), (norm(clatter(r, 1.7, 7, (380 * k, 2400), (.04, .2), .8), 0), .7, .15), (servo(r, 1.4, 180 * k, 560 * k, 10, .08, .6), .35, .2), (norm(rush(r, 1.9, 600, False) * np.sin(np.pi * T(1.9) / 1.9), 0), .45, .05)), N(d))
    return finish(space(norm(svf(x, 8500 * np.exp(-3.0 * u) + 300, .7) * np.exp(-2.1 * u ** 1.3), 0), trench(1.0, 49), .22, 60), 1.4, end=-46, fade=.6)

# ── The capstan, and all of it going home ────────────────────────────────────
@sfx('capstan_pawl', 5, q=3)
def _(r, i): return finish(space(mix((clack(r, 620 * jit(r, .04), .09, .0008, 170, 1.3, .15, .25, 4), 1), (iron(r, 248 * jit(r, .02), .3, .6, .001), .6, .002), (oakbeam(r, 104, .4), .35)), trench(.9, 53), .18, 70), 1.45, end=-46, fade=.2)
@sfx('capstan_loop', 1, loop=True, q=4)
def _(r, i):
    """Walked round: a pawl, a pawl, and oak on iron under the chain."""
    d = 3.0; x = np.zeros(N(d)); [add(x, mix((clack(r, (640, 600)[k % 2] * jit(r, .02), .08, .0008, 170, 1.3, .15, .22, 4), 1), (iron(r, 248, .22, .4, .001), .5)), t, (1, .85)[k % 2], True) for k, t in enumerate(every(d, .5, r, .02))]; g = np.zeros(N(d)); [add(g, creak(r, 1.3, 12, 17, 140 * jit(r, .05), 11, .2), t, 1, True) for t in (0, 1.0, 2.0)]; return lsat(norm(norm(x, 0) * .5 + unit(g) * .09 + unit(chainrun(r, d, 26, (420, 1200), .08, True)) * .10, 0), 2.4)
@sfx('sea_gate_open', 1, q=4)
def _(r, i):
    """The big one, once. Two leaves nine metres high that have held the sea off for a hundred years, and are asked to let it have its water back: iron, oak, a crack of light, and then the noise."""
    d = 9.0; b = np.zeros((2, N(d))); add(b, stereo(hull(r, 2.6, ((0, .002, 1), (.16, .002, .6)), 5, 48)), 0, .9); add(b, stereo(creak(r, 3.4, 5, 17, 76, 14, .45), -.3), .25, .8); add(b, stereo(norm(groan(r, 3.2, np.linspace(6, 20, N(3.2)), lattice(r, 44, 18, 1.4))[:N(3.2)], 0), .3), .4, .6)
    e = curve(7.4, (0, 0), (.7, .35), (1.8, 1), (4.5, .8), (7.4, 0)); [add(b[c], norm(rush(rng('gate', c), 7.4, 430, False, .8) * e, 0), 1.3, .85) for c in range(2)]; add(b, stereo(thump(2.2, 70, 24, .1, .45, 1, 1.8, .02)), 2.2, .9); add(b, stereo(boulders(r, 3.0, 22, 2.2), .2), 2.2, .25); return finish(space(b, fit(trench(2.2, 55, 2), N(2.2)), .20, 34), 1.5, end=-50, fade=1.6)
@sfx('flight_run_loop', 1, loop=True, q=6)
def _(r, i):
    """Nine basins, one after the other, going downhill past you: a roar with steps in it. Not angry. It is on its way home."""
    d = 10.0; L = []
    for c in range(2): L.append(rush(r, d, 470 * 2 ** (.25 * wander(d, .8, r, True)), True, .7, 1.2, .16) * (1 + .12 * wander(d, .6, r, True)))
    s = np.zeros((2, N(d))); [add(s, stereo(norm(svf(brown(2.0, r), 120 + 420 * np.sin(np.pi * T(2.0) / 2.0) ** 2, .8) * np.sin(np.pi * T(2.0) / 2.0) ** 1.6, 0), p), t, 1, True) for t, p in zip(np.arange(0, 10, 10 / 9), (-.9, -.6, -.4, -.1, .1, .3, .5, .7, .9))]; return lsat(norm(np.stack(L) * .5 + s / np.abs(s).max() * .5, 0), 2.2)
