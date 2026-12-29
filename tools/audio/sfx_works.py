"""The ice works: a mole of stone and brick in a sea that has stopped. Ice is the first floor in the game that carries sound, and it carries it the wrong way round: the treble runs ahead and the bass comes after, so a crack a mile
off arrives as a falling chirp, `pew` (that is what lakes really do). Everything large out here is answered by it. Close to, ice is two things, a tick and a scrape: it is stiff and has no ring worth mentioning until there is a
great deal of it. Water that sets is a crack that climbs as it runs; water that is let go is dull, black and quick to be over. Rime is dry and creaks. Cork swallows everything, and brick gives it back in the face.
The two amber plates undo each other, and so do their notes: the round one is an A, stopped short, as if by a hand; the square one is a G sharp and rings out. (That is the one step the music of this part tries to take and may not: see
music_works.py.) Nothing in here is made of salt except the salt."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice
from sfx_yard import RAIL, plank, chainrun, relaybox, railring, splinter
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders
from sfx_cut import bubbles, lap_, splash, rush, dripfall, stone, irn
from voicing import STEEL, HUGE, BANG

A5, GS5 = 880.0, 830.61

# ── What it is made of ───────────────────────────────────────────────────────
@lru_cache(None)
def pew(dur=1.6, t0=.3, f0=1400, lo=300, hi=7000):
    """One knock that has crossed a sheet of ice: what is at f0 arrives at t0, what is higher earlier, what is lower later, as the square root of it. An impulse response, a second or so long; it starts at the first treble."""
    n = N(dur); f = np.fft.rfftfreq(n, 1 / SR); g = np.maximum(f, 40.0); tau = np.minimum(t0 * np.sqrt(f0 / g), dur * .92); tau = tau - t0 * np.sqrt(f0 / hi) + .002; mag = 1 / np.sqrt(1 + (lo / g) ** 8) / np.sqrt(1 + (g / hi) ** 10) * (g / 1000) ** -.35; x = np.fft.irfft(mag * np.exp(-2j * np.pi * np.cumsum(np.maximum(tau, 0)) * (f[1] - f[0])), n); return fades(x / np.sqrt((x ** 2).sum()), 0, .05)
@lru_cache(None)
def floe(dur=1.6, seed=0, ch=1, near=1.0):
    """Out on the mole: one flat slap off the quay, one off a hull, and the sea: four chirps from four directions, each further and lower, with nothing between them."""
    r = rng('floe', seed); e = taps(dur, [(t * near, g, f, p) for t, g, f, p in ((.019, .42, 6200, -.6), (.047, .34, 5200, .7), (.083, .24, 4300, -.2), (.131, .16, 3600, .5)) if t * near < dur - .03]); n = e.shape[-1]
    for k, (t, g, p) in enumerate(((.07, .5, -.8), (.15, .42, .8), (.31, .34, -.4), (.55, .24, .5))):
        if t * 1.7 < dur: add(e, stereo(fit(pew(min(dur, 1.8), t * r.uniform(.9, 1.1), 1500 / (1 + .15 * k), 420, 6500 / (1 + .3 * k)), n) * 1.3, p) * g, .02 * k)
    d = fit(decay_ir(dur, [(150, dur * .4, .4), (500, dur * .5, .7), (1700, dur * .45, .8), (5000, dur * .3, .5)], r, 2, .03, .03), n); x = e + .16 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def vat(dur=1.2, seed=0, ch=1):
    """The tank room and the engine house: whitewashed brick, wet, under no roof or a glass one. Hard, close and all in the middle."""
    r = rng('vat', seed); e = taps(dur, [(t, .55 * .83 ** k, 6800 * .90 ** k, r.uniform(-.9, .9)) for k, t in enumerate((.016, .027, .044, .058, .083, .104, .139, .18, .23)) if t < dur - .03]); d = fit(decay_ir(dur, [(130, dur * .7, .5), (420, dur * .85, 1), (1400, dur * .8, 1), (4200, dur * .5, .6), (9000, dur * .25, .25)], r, 2, .012, .02), e.shape[-1]); x = e + .5 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def corkroom(dur=.5, seed=0, ch=1):
    """The cold store: a foot of cork on every wall. The first answer is the floor, and there is hardly a second."""
    r = rng('corkroom', seed); e = taps(dur, [(t, .40 * .62 ** k, 2600 * .75 ** k, r.uniform(-.8, .8)) for k, t in enumerate((.009, .021, .038, .061, .094))]); d = fit(decay_ir(dur, [(90, dur * .8, 1), (260, dur * .55, .8), (800, dur * .3, .4), (2600, dur * .14, .12)], r, 2, .01, .01), e.shape[-1]); x = e + .35 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def tick(r, f=None, v=1.0):
    """Ice, thinking: a grain boundary lets go. A few milliseconds, and the pitch falls while it dies."""
    f = f or 1700 * 3.2 ** r.random(); return norm(modal(.07, f * np.array([1, 1.58, 2.41]), [1, .5, .25], np.array([.016, .010, .006]) * r.uniform(.6, 1.6), .5, drop=.22, dropt=.006) + .3 * fit(hp(white(.004, r), 3000) * dec(.004, .0007, .00005), N(.07)), 0) * v
def ticks(r, dur, dens, lo=1500, hi=6500, loop=False, size=.5):
    m = 40; gl = N(.05); bank = np.zeros((m, gl))
    for k in range(m): f = lo * (hi / lo) ** r.random(); bank[k] = fades(modal(.05, f * np.array([1, 1.58, 2.41]), [1, .5, .22], np.array([.014, .009, .005]) * r.uniform(.5, 1.7), .4, drop=.2, dropt=.005), .0001, .004) * (lo / f) ** size
    at = scatter(dur, dens, r); return grains(N(dur), bank, at, r.lognormal(-1.1, .85, len(at)), r.uniform(.8, 1.25, len(at)), r.integers(0, m, len(at)), loop) + 1e-12
def crackrun(r, d, f0=500, f1=2600, dens=900):
    """The front of the ice going across: thousands of small cracks, each a little higher than the last, over one that never quite stops. It gets louder until it is there."""
    u = T(d) / d; e = u ** .7 * np.minimum(1, (1 - u) * 24); x = np.zeros(N(d))
    for t in np.sort(r.uniform(0, 1, int(dens * d))) ** .75: f = f0 * (f1 / f0) ** t * r.uniform(.75, 1.4); add(x, modal(.03, f * np.array([1, 1.62]), [1, .45], [.010, .006], .4, drop=.25, dropt=.004), min(t * d, d - .031), r.lognormal(-1, .6) * (.35 + .65 * t))
    s = svf(white(d, r), f0 * (f1 / f0) ** u * 1.6, 3.2, 'bp'); return norm(mix((norm(x, 0), 1), (norm(s * (.5 + .5 * np.abs(wander(d, 60, r))), 0), .45), (norm(np.sin(phase(f0 * .6 * (f1 / f0) ** (u * .8))) * (.6 + .4 * wander(d, 30, r)), 0), .16)) * e, 0)
def slabcrack(r, d=1.2, f=150, v=1.0):
    """A plate of ice a foot thick gives, all at once: a rifle shot with a floor in it."""
    m = join(plate(3.2, 2.2, .20, r, .16, 900, .8, 9000, 60, keep=120, mat=700.0), (f * np.array([1, 1.6, 2.4, 3.7]) * jit(r, .06), np.array([1, .7, .5, .3]), np.array([.12, .09, .06, .04]), 1.0)); return norm(mix((norm(ring(hitpulse(N(d), 0, .0003), m), 0), .9), (burst(r, min(d, .4), [(140, .16, 1), (420, .12, 2), (1300, .08, 2), (4000, .045, 1), (9000, .022, -2)], .0001), .9), (thump(min(d, .6), f * 1.1 * jit(r), f * .42, .02, .06, 1, 1.6), .8)), 0) * v
def shards(r, dur, n, span, lo=1500, hi=6200, t=(.02, .11)):
    """What is left of it, coming down on more of it: hard, light, skating away."""
    x = np.zeros(N(dur))
    for at in np.sort(r.beta(1.0, 2.1, n) * span):
        f = lo * (hi / lo) ** r.random(); g = r.uniform(.05, .14); v = r.lognormal(-1, .55); d = r.uniform(*t)
        for _ in range(4):
            if at > dur - .13 or v < .03: break
            add(x, modal(.12, f * np.array([1, 1.71, 2.63]) * jit(r, .01), [1, .55, .3], d * np.array([1, .7, .45]), .3), at, v); at += g; g *= .62; v *= .5
    return norm(x + 1e-12, 0)
def runner(r, d, f=1050, bright=1.0, loop=False, q=22):
    """Steel, sharpened, on ice. It sings: a note that hangs on the speed, in a hiss that hangs on the edge."""
    n = (lambda lo, hi, s=0: lnoise(d, band(lo, hi, s), r)) if loop else (lambda lo, hi, s=0: unit(bp(white(d, r), lo, hi))); S = lsvf if loop else svf; w = 1 + .035 * wander(d, 5, r, loop); return unit(sum(unit(S(n(300, 9000), f * k * w, q, 'bp')) * a for k, a in ((1, 1), (1.505, .6), (2.76, .35)))) * .55 + unit(S(n(1200, 11000, -.2), 3600 * w, .8, 'bp')) * .5 * bright * (1 + .3 * wander(d, 17, r, loop)) + unit(n(130, 700, -.3)) * .16
def hoar(r, d, dens=1300, lo=900, hi=5200, e=None): return norm(crunch(r, d, (e if e is not None else np.sin(np.pi * T(d) / d)) * dens, lo, hi, .35) + 1e-12, 0)
def frostpipe(r, d, a, b, f=640):
    """Iron taking the cold: it shrinks a hair at a time, and every hair is a crack along the whole length of the pipe."""
    x = groan(r, d, np.linspace(a, b, N(d)), (f * np.array([1, 1.504, 2.02, 2.74, 3.9, 5.3]) * jit(r, .02), np.array([1, .8, .6, .5, .35, .2]), np.array([.16, .13, .10, .08, .05, .03])), np.minimum(1, T(d) / d * 5) * curve(d, (0, .4), (d * .85, 1), (d, .5)), .3)[:N(d)]; return norm(x, 0)
def drop_(r, f=1100, v=1.0): u = T(.10) / .10; return norm(mix((np.sin(2 * np.pi * np.cumsum(f * (1 + .5 * u)) / SR) * dec(.10, r.uniform(.008, .02), .0008), 1), (norm(hp(white(.008, r), 2500) * dec(.008, .001, .0001), 0), .25)), 0) * v
def twobeat(r, k=0, v=1.0, clat=1.0):
    """One stroke and its return of an ammonia compressor: a cylinder as big as a barrel, a crosshead, two plate valves that clap."""
    return norm(mix((thump(.55, 74 * jit(r, .02), 36, .05, .13, 1, 1.8, .012), 1), (norm(svf(pink(.5, r), 180 + 520 * np.sin(np.pi * T(.5) / .5) ** 2, 1.2, 'bp') * np.sin(np.pi * T(.5) / .5) ** 1.4, 0), .35, .04), (clack(r, (520, 470)[k % 2] * jit(r, .02), .07, .0008, 150, 1.1, .1, .2, 4), .34 * clat, .20), (clack(r, (760, 700)[k % 2] * jit(r, .02), .05, .0005, 190, .9, .12, .15, 3), .24 * clat, .255), (iron(r, 142, .22, .4, .0018), .22 * clat, .205)), 0) * v
def put_(b, x, t, a, pan=0.0, fc=None): add(b, stereo(lp(norm(x, 0), fc) if fc else norm(x, 0), pan), t, a, True)

# ── The morning, stopped ─────────────────────────────────────────────────────
@sfx('mole_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The fish quay, with the harbour held still. Near: the ice ticks, singly, as it takes the cold. Far: it booms, and what one hears of that is the chirp. A halyard with frost on it taps a mast, not quite in time. There ought to be gulls, and there are none."""
    d = 34.0; b = np.zeros((2, N(d))); H = irn(fit(floe(1.6, 60, 2), N(1.6)))
    for t in np.sort(r.uniform(0, d, 46)): put_(b, tick(r), t, .05 * r.lognormal(-.4, .7), r.uniform(-.95, .95), 5200)
    for t, p, v in ((2.6, -.7, .8), (9.3, .6, 1), (17.9, -.3, .7), (24.4, .85, .9), (30.7, -.85, .5)): q = rng('far boom', t); x = conv(slabcrack(q, .5, 90), pew(2.4, q.uniform(.45, .8), 700, 130, 2600))[:N(2.8)]; put_(b, x, t, .13 * v, p, 2200); put_(b, thump(1.6, 58, 34, .1, .4, 1, 1.2, .03), t + .5, .10 * v, p * .5, 160)
    t = 1.1
    while t < d - .8: q = rng('halyard', round(t, 2)); [put_(b, mix((modal(.7, 1174 * jit(q, .004) * np.array([1, 2.01, 2.76, 4.1]), [1, .4, .45, .2], [.5, .3, .2, .1], .3), 1), (clack(q, 1500, .03, .0004, 300, .6, .1, .1, 2), .4)), t + o, .032 * v, .45, 3400) for o, v in ((0, 1), (.31 * jit(q, .1), .6))[:int(q.integers(1, 3))]]; t += q.uniform(2.6, 5.2)
    b += np.stack([cconv(b[c], H[c]) for c in range(2)]) * .45; L = [unit(lsvf(lnoise(d, band(220, 5200, -.7), r), 620 * 2 ** (.5 * wander(d, .16, r, True)), .8)) * (.75 + .25 * wander(d, .2, r, True)) * .016 for _ in range(2)]; return b + np.stack(L)
@sfx('tank_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The tank room. Under the lids the brine is kept moving: a paddle, a turn every two seconds and a half, and the wash of it along the cans. Drips on brick. The chain of the crane, which hangs in a draught."""
    d = 30.0; b = np.zeros((2, N(d))); H = irn(fit(vat(1.6, 61, 2), N(1.6)))
    for k, t in enumerate(np.arange(0, d, 2.5)): L_ = 1.9; u = T(L_) / L_; e = np.sin(np.pi * u) ** 1.6; put_(b, svf(pink(L_, r), 170 + 420 * e, 1.3, 'bp') * e, t, .13, (-.5, .4)[k % 2], 1300); put_(b, bubbles(r, 1.4, 70 * np.sin(np.pi * T(1.4) / 1.4), 200, 900, False, 7) + 1e-9, t + .5, .05, (.3, -.4)[k % 2], 1500); put_(b, thump(.5, 70, 44, .04, .1, 1, 1.2, .02), t + .05, .07, 0, 220)
    for t in np.sort(r.uniform(0, d, 26)): put_(b, drop_(r, r.uniform(700, 1700)), t, r.uniform(.03, .10), r.uniform(-.95, .95))
    for t in (4.4, 12.9, 19.2, 26.6): q = rng('crane chain', t); put_(b, chainrun(q, 1.3, 7, (700, 1900), .10), t, .045, .6, 3200); put_(b, creak(q, .9, 7, 11, 420, 8, .08), t + .2, .03, .6, 2600)
    for t in np.sort(r.uniform(0, d, 14)): put_(b, tick(r), t, .03 * r.uniform(.3, 1), r.uniform(-.9, .9), 5000)
    hum = unit(whine(r, d, 48.0, .003, .5, ((1, 1), (2, .9), (3, .5), (6, .2)))); return b * .8 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .6 + lp(hum, 420, 2, True) * .020 + np.stack([unit(lnoise(d, band(90, 1800, -.9), r)) for _ in range(2)]) * .010
@sfx('store_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The cold store. Cork: one hears one's own collar. The coils hum along the ceiling, a flat A with a flutter in it; behind the end wall is the plant, two beats at a time, and one hears that with the feet. Now and then a block settles on the block under it."""
    d = 30.0; b = np.zeros((2, N(d))); H = irn(fit(corkroom(.6, 62, 2), N(.6)))
    for k, t in enumerate(np.arange(0, d, 1.25)): add(b, stereo(lp(twobeat(r, k, 1, .5), 130, 3)), t, (.16, .11)[k % 2], True)
    for c in range(2): p = ptone(np.full(N(d), 110.0) * (1 + .0012 * wander(d, .7, r, True))); h = sum(np.sin(p * k + r.uniform(0, 6)) * a for k, a in ((1, .8), (2, 1), (3, .35), (4, .3), (7, .08))); b[c] += unit(h) * .024 * (1 + .25 * wander(d, 1.4, r, True))
    for t, p in ((3.7, -.7), (8.8, .5), (14.1, .8), (19.5, -.4), (25.9, .2)): q = rng('settle', t); put_(b, mix((stone(q, .24, 190, .003), 1), (frostpipe(q, .5, 20, 7, 420), .35, .03)), t, .05, p, 1500)
    for t in np.sort(r.uniform(0, d, 18)): put_(b, tick(r), t, .028 * r.uniform(.3, 1), r.uniform(-.9, .9), 3600)
    return b + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .3 + np.stack([unit(lnoise(d, band(70, 900, -.9), r)) for _ in range(2)]) * .008
@sfx('pond_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The spray pond: open sky, brick at the far end with the plant behind it, a conveyor overhead that creeps and drops a pinch of salt from time to time. Under all of it a sheet of ice forty-six metres wide, stretched, humming when it is let alone."""
    d = 32.0; b = np.zeros((2, N(d))); H = irn(fit(floe(1.8, 63, 2, 1.4), N(1.8)))
    for k, t in enumerate(np.arange(0, d, 1.25)): add(b, stereo(lp(twobeat(r, k, 1, .8), 420, 2), .1), t, (.075, .05)[k % 2], True)
    for t in np.sort(r.uniform(0, d, 34)): put_(b, tick(r), t, .04 * r.lognormal(-.4, .6), r.uniform(-.95, .95), 5200)
    for t, p in ((5.1, -.6), (13.6, .7), (21.8, -.8), (28.3, .3)): q = rng('sheet hum', t); put_(b, conv(tick(q, 1500), pew(1.8, q.uniform(.25, .5), 900, 180, 4200))[:N(2.0)], t, .07, p, 3400)
    for t, p in ((2.2, .5), (10.4, -.4), (18.7, .2), (25.0, -.7)): q = rng('chain9', t); put_(b, chainrun(q, 1.0, 6, (500, 1500), .08), t, .035, p, 2600); put_(b, pour(q, .8, np.sin(np.pi * T(.8) / .8) ** 1.4, 1500, 8000), t + .4, .018, p, 6000)
    b += np.stack([cconv(b[c], H[c]) for c in range(2)]) * .35; return b + np.stack([unit(lsvf(lnoise(d, band(160, 4200, -.7), r), 480 * 2 ** (.5 * wander(d, .2, r, True)), .8)) * .015 for _ in range(2)])
@sfx('thaw_loop', 1, loop=True, q=7)
def _(r, i):
    """Noon. Every edge in the harbour drips, no two at the same rate, and behind the drips the gutters have begun to run. Slush comes off a roof. It is the most cheerful noise in the works, and it is all water."""
    d = 28.0; b = np.zeros((2, N(d))); H = irn(fit(vat(1.0, 64, 2), N(1.0)))
    for k in range(17):
        q = rng('eaves', k); n = int(q.integers(14, 46)); f = q.uniform(620, 2100); p = q.uniform(-.95, .95); v = q.uniform(.25, 1); o = q.uniform(0, 1)
        for j in range(n): put_(b, drop_(q, f * jit(q, .06)), ((j + o) * d / n + q.normal(0, .02)) % d, .065 * v * q.uniform(.6, 1), p, 6500)
    for t, p in ((3.9, .6), (11.2, -.7), (16.8, .3), (23.5, -.4)): q = rng('slush', t); put_(b, mix((norm(svf(pink(.7, q), 900 * np.exp(-T(.7) * 3) + 200, .9) * np.sin(np.pi * T(.7) / .7) ** .7, 0), .7), (hoar(q, .5, 2200, 600, 3200), .5), (splash(q, .6, .8, 1), .6, .45)), t, .10, p, 4200)
    b = b * .75 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .35; return b + np.stack([(unit(lsvf(lnoise(d, band(300, 6000, -.4), r), 1100 * 2 ** (.3 * wander(d, .5, r, True)), .8)) * .011 + unit(bubbles(r, d, 420, 500, 2600, True)) * .022) * (1 + .25 * wander(d, .4, r, True)) for _ in range(2)])

# ── The plant ────────────────────────────────────────────────────────────────
@sfx('plant_loop', 1, loop=True, q=5)
def _(r, i):
    """The compressors, through glass: a stroke, a return, a stroke. Forty-eight to the minute, two flywheels three metres across that make nothing of it, and plate valves clapping a moment behind."""
    d = 5.0; b = np.zeros((2, N(d))); [add(b, stereo(twobeat(r, k), (-.35, .35)[k % 2]), t, (1, .82, .95, .80)[k], True) for k, t in enumerate(np.arange(0, d, 1.25))]; [add(b, stereo(twobeat(r, k + 1, 1, .7), (.5, -.5)[k % 2]), t, .34, True) for k, t in enumerate(np.arange(.56, d, 1.25))]
    fly = unit(lsvf(lnoise(d, band(40, 700, -.5), r), 170 * 2 ** (.7 * np.sin(ptone(np.full(N(d), .8)))), .9)); return b * .5 + stereo(fly) * .055 + stereo(unit(whine(r, d, 52, .003, .8, ((1, 1), (2, .7), (3, .5), (5, .2))))) * .040 + np.stack([unit(lnoise(d, band(900, 6000, -.4), r)) * .010 for _ in range(2)])
@sfx('plant_stop', 1, q=4)
def _(r, i):
    """Somebody has shut the main valve. The strokes come further and further apart, the last one does not get over the top and falls back; the wheels go on for a long time, because nobody told them; and then one can hear the drip."""
    d = 13.0; b = np.zeros((2, N(d))); t, g, k = 0.0, 1.25, 0
    while t < 7.4: add(b, stereo(twobeat(r, k, 1, max(.2, 1 - t / 9)), (-.3, .3)[k % 2]), t, max(.25, 1 - t / 10)); t += g * (.52 + .02 * k) if k < 3 else g; g *= 1.075; k += 1
    add(b, stereo(creak(r, 1.4, 14, 4, 120, 11, .24)), 7.6, .22); add(b, stereo(twobeat(r, 0, 1, .3)), 8.6, .20); L = 11.4; u = T(L) / L; f = 2.6 * (1 - u) ** 1.2 + .15; w = svf(pink(L, r), 130 + 330 * (1 - u), .9) * (.55 + .45 * np.sin(phase(f))) * (1 - u) ** .8 * np.minimum(1, u * 12); add(b, stereo(norm(w, 0), .1), .2, .30); add(b, stereo(norm(np.sin(phase(104 * (1 - .75 * u ** .8))) * (1 - u) ** 1.2 + .5 * np.sin(phase(208 * (1 - .75 * u ** .8))) * (1 - u) ** 1.4, 0)), 0, .16); add(b, stereo(air(r, 3.2, .9, 700, 6000, .2, .6), -.2), .3, .12)
    for t, f, v in ((9.7, 1100, .6), (10.9, 930, .8), (11.6, 1240, .7), (12.1, 1010, 1)): add(b, stereo(drop_(r, f), .3), t, .07 * v)
    return finish(space(b, fit(vat(1.8, 65, 2), N(1.8)), .20, 36), 1.4, end=-52, fade=1.2)
@sfx('frost_creep', 3, q=3)
def _(r, i):
    """Over the coffee pot, over the cup, over the hand of a chair. Feathers growing, close enough to hear: dry, tiny, in a hurry, and at the end a creak because it has all closed."""
    d = 3.4; u = T(3.0) / 3.0; e = np.sin(np.pi * u ** .8) ** .8; return finish(space(mix((norm(ticks(r, 3.0, 420 * e + 5, 2200, 8500), 0), 1), (hoar(r, 3.0, 1500, 2400, 9000, e), .4), (norm(np.sin(phase(1760 * (1 + .5 * u + .01 * wander(3.0, 9, r)))) * e ** 2 + .6 * np.sin(phase(2640 * (1 + .5 * u + .01 * wander(3.0, 8, r)))) * e ** 2, 0), .035), (frostpipe(r, .7, 34, 60, 1200), .16, 2.3), dur=d), floe(1.0, 66), .14, 400), 1.3, end=-46, fade=.5)

# ── Cold plates and sheets ───────────────────────────────────────────────────
@sfx('cold_ping', 4, q=3)
def _(r, i):
    """The round one: thick glass over a needle, on an iron main full of brine. An A, and it is stopped at once, by the cold or by a hand."""
    f = A5 * (1, 1.004, .995, 1.008)[i]; m = (f * np.array([1, 1.004, 2.32, 2.33, 4.25, 6.63]), np.array([1, .9, .55, .4, .35, .2]), np.array([.9, .8, .4, .35, .2, .1])); x = norm(ring(hitpulse(N(.9), 0, .00012), m), 0) * curve(.9, (0, 1), (.15, 1), (.19, .10), (.5, .02), (.9, 0)); return finish(space(mix((x, 1), (norm(hp(white(.008, r), 3500) * dec(.008, .0011, .00005), 0), .45), (iron(r, 330, .10, .25, .0006), .35, .002), (tick(r, 2600), .22, .16), (tick(r, 1900), .16, .21)), floe(.8, 67), .15, 200), 1.45, end=-46, fade=.12)
@sfx('cold_creak', 3, q=3)
def _(r, i):
    """The warning. The brine is let into the main and the main goes white: the pipe shrinks, faster and faster, from the plate outwards. 1.25 s, stretched to the time there is."""
    d = 1.45; u = T(1.35) / 1.35; return finish(space(mix((tick(r, 1300), .55), (iron(r, 520, .08, .2, .0006), .35), (frostpipe(r, 1.35, 12, 62, 520 * jit(r, .04)), 1), (norm(ticks(r, 1.35, 60 + 700 * u ** 2, 1800, 7000), 0), .6), (norm(svf(white(1.35, r), 1400 + 3800 * u, 1.6, 'bp') * u ** 1.4 * np.minimum(1, (1 - u) * 20), 0), .35), (norm(np.sin(phase(440 * 2 ** (u * .5))) * u * np.minimum(1, (1 - u) * 20), 0), .12), dur=d), floe(.8, 68), .15, 120), 1.45, end=-60, fade=.1)
@sfx('freeze_run', 3, q=3)
def _(r, i):
    """And across: from the main to the far side in six tenths of a second. A crack that climbs as it runs, with the whole sheet drawing tight behind it."""
    d = 1.8; x = crackrun(r, .66, 380 * jit(r), 3000); return finish(space(mix((slabcrack(r, .6, 190), .6), (x, 1, .01), (conv(slabcrack(r, .3, 220), pew(1.0, .22, 1500, 300, 7000))[:N(1.2)] * 1.0, .30, .45), (norm(np.sin(phase(140 * 2 ** (1.4 * T(.66) / .66))) * (T(.66) / .66) ** .8 * np.minimum(1, (1 - T(.66) / .66) * 20), 0), .28, .01), dur=d), floe(1.2, 69), .18, 70), 1.55, end=-46, fade=.35)
@sfx('freeze_set', 3, q=3)
def _(r, i):
    """It is there. One dull knock, wall to wall, and two or three afterthoughts: it bears."""
    d = 1.5; return finish(space(mix((thump(.6, 128 * jit(r), 62, .025, .07, 1, 1.6), 1), (stone(r, .3, 260, .0014), .8), (slabcrack(r, .4, 230), .4), (frostpipe(r, .5, 36, 9, 360), .35, .05), *[(tick(r), .30 * r.uniform(.4, 1), t) for t in r.uniform(.12, .9, 5)], dur=d), floe(1.2, 70), .20, 60), 1.4, end=-46, fade=.3)
@sfx('ice_boom', 4, q=4)
def _(r, i):
    """The sea ice, a long way out, shifting its weight: a chirp that starts over one's head and ends under one's feet. Nobody has done anything. It does that."""
    d = 3.6; t0 = r.uniform(.42, .8); b = np.zeros((2, N(d))); s = slabcrack(r, .5, 80); p = r.uniform(-.6, .6); add(b, stereo(norm(conv(s, pew(2.6, t0, 620, 110, 5200))[:N(3.0)], 0), p), 0, 1); add(b, stereo(norm(conv(s, pew(2.6, t0 * 1.45, 520, 110, 2600))[:N(3.0)], 0), -p), .16, .5); add(b, stereo(thump(2.4, 62 * jit(r), 31, .12, .5, 1, 1.4, .04), p * .3), t0 * 1.1, .75); return finish(b, 1.35, end=-48, fade=.8)
@sfx('ice_tick', 6, q=4)
def _(r, i):
    """Near by: one, or one and its echo."""
    x = [(tick(r, 1300 * jit(r, .3)), 1)] + [(tick(r), r.uniform(.2, .6), t) for t in r.uniform(.05, .3, int(r.integers(0, 3)))]; return finish(space(mix(*x, (conv(tick(r), pew(.6, .08, 1500, 400, 7000)), .35, .004), dur=.7), floe(.6, 71), .15, 200), 1.2, end=-46, fade=.15)

# ── Hoppers and salt ─────────────────────────────────────────────────────────
@sfx('hopper_ping', 4, q=3)
def _(r, i):
    """The square one: a plate of enamelled iron on a counterweight. A G sharp, and it rings out; behind it the hopper is full and says so, dully."""
    f = GS5 * (1, 1.005, .994, 1.009)[i]; m = (f * np.array([1, 1.003, 1.48, 2.71, 2.73, 5.1]), np.array([1, .8, .4, .6, .5, .22]), np.array([1.1, 1.0, .5, .4, .36, .15])); return finish(space(mix((norm(ring(hitpulse(N(1.3), 0, .00014), m), 0), .9), (norm(hp(white(.008, r), 3000) * dec(.008, .0013, .00005), 0), .45), (thump(.2, 170, 96, .012, .03), .45, .001), (iron(r, 250, .16, .3, .0008), .35, .002), (clack(r, 760 * jit(r), .04, .0005, 180, 1.1, .1, .12, 3), .45, .05)), floe(.9, 72), .15, 180), 1.5, end=-46, fade=.3)
@sfx('hopper_door', 3, q=3)
def _(r, i):
    """The counterweight drops, two iron leaves fall open and two tonnes start to move. Half a second later they arrive (`hopper_load`)."""
    d = 1.1; u = T(.62) / .62; return finish(space(mix((clack(r, 480 * jit(r), .12, .0009, 135, 1.4, .15, .3, 4), .9), (iron(r, 176 * jit(r), .5, .8, .0012), 1, .03), (iron(r, 191 * jit(r), .4, .7, .0012), .7, .075), (thump(.35, 120, 56, .02, .06), .8, .03), (norm(chainrun(r, .5, 8, (600, 1700), .05), 0), .28, .04), (pour(r, .62, u ** 1.2 * np.minimum(1, (1 - u) * 8), 380, 7000), .8, .10), dur=d), floe(.9, 73), .15, 60), 1.5, end=-46, fade=.18)
@sfx('hopper_load', 3, q=3)
def _(r, i):
    """Two tonnes of coarse salt in one lump, from four metres: a punch, and then the rest of it, which takes a second and a half to finish arriving and runs off in all directions. (`salt_fall` is a bucket of the town's; whoever asks for that here gets this.)"""
    d = 2.8; e = curve(1.9, (0, 0), (.02, 1), (.7, .75), (1.9, 0)); return record(space(mix((thump(1.0, 104 * jit(r), 34, .045, .15, 1, 2, .002), 1.1), (burst(r, .7, [(70, .4, 3), (200, .32, 3), (600, .22, 2), (1800, .13, 1), (5200, .08, 0)], .002), .9), (pour(r, 1.9, e, 320, 8000), .75, .01), (rubble(r, 1.6, 40, 1.1), .45, .03), (chips(r, 1.8, 40, 1.4), .30, .05), dur=d), floe(1.2, 74), .16, 42), (-1, 0, 0, -1, -3, -4, -6, -9, -16), (-20, 4, .004, .12), 1.6, -46, .5, 28, .15, push=8)
@sfx('salt_hiss', 3, q=3)
def _(r, i):
    """Salt on ice. It is not steam and it is not hot: ten thousand crystals each eating a hole, a fizz that sinks as the ice does."""
    d = 2.6; u = T(2.4) / 2.4; e = np.minimum(1, u * 14) * (1 - u) ** 1.3; return finish(space(mix((norm(ticks(r, 2.4, 2600 * e + 10, 2400, 9000, size=.3), 0), .8), (norm(svf(white(2.4, r), 7200 * np.exp(-1.6 * u) + 900, .9, 'bp') * e, 0), .7), (norm(bubbles(r, 2.4, 260 * u * (1 - u) * 4 + 4, 500, 2600), 0), .35), (frostpipe(r, .6, 30, 12, 300), .18, .5)), floe(.8, 75), .12, 260), 1.3, end=-46, fade=.6)
@sfx('hole_break', 3, q=3)
def _(r, i):
    """The circle goes: it has been dark for a moment, and it drops out in four pieces that turn over once in black water."""
    d = 2.3; return record(space(mix((slabcrack(r, 1.0, 118 * jit(r)), 1), (slabcrack(r, .6, 170), .5, .06), (splash(r, 1.3, 1.6), .75, .09), (norm(bubbles(r, 1.5, 500 * np.linspace(1, 0, N(1.5)) ** 1.4, 130, 1000), 0), .5, .15), (shards(r, 1.5, 12, .8, 900, 3600), .35, .12), (stone(r, .3, 210, .002), .4, .30), (lap_(r, .7, 330), .3, .8), dur=d), floe(1.2, 76), .17, 48), (-2, 0, 0, -1, -2, -3, -6, -10, -18), (-20, 4, .004, .12), 1.5, -46, .5, 30, push=6)
@sfx('hole_skin', 3, q=3)
def _(r, i):
    """And closes over, from the rim inwards, in a second: thin, glassy, and the last of it is a kiss."""
    d = 1.6; u = T(1.0) / 1.0; return finish(space(mix((norm(ticks(r, 1.0, 120 + 900 * u, 2000, 7500), 0), 1), (norm(svf(white(1.0, r), 1500 * 2 ** (1.5 * u), 5, 'bp') * np.sin(np.pi * u ** 1.4), 0), .5), (modal(.3, np.array([1240, 1980, 3120]) * jit(r), [1, .6, .3], [.10, .06, .03], .4, drop=-.12, dropt=.05), .55, .97), (stone(r, .2, 420), .4, .98), dur=d), floe(.9, 77), .15, 180), 1.4, end=-46, fade=.25)

# ── Underfoot ────────────────────────────────────────────────────────────────
@sfx('step_ice', 6)
def _(r, i):
    """A boot on a sheet: a flat hard tap with nothing in it, a short slip of the sole, and the sheet taking note."""
    return finish(mix((boot(r, (np.array([640, 1130, 1870, 3300]) * jit(r, .07), np.array([1, .75, .5, .3]), np.array([.022, .016, .010, .006])), box_modes(r, 142, .030), .030, .0007, .24, .05), 1), (norm(bp(white(.11, r), 1400, 5200) * np.sin(np.pi * T(.11) / .11) ** 1.3, 0), .045, .03), (conv(tick(r, 1900), pew(.3, .035, 1600, 500, 7000))[:N(.3)], .16, .004), (tick(r), .10, r.uniform(.05, .14)), (gear(r), .05, .02)), 1.4, end=-46)
@sfx('step_grit', 6)
def _(r, i):
    """Rock salt on ice, brown and coarse: it bites, it crunches, and one is glad of it."""
    return finish(mix((norm(crunch(r, .26, curve(.26, (0, 0), (.02, 5200), (.09, 1500), (.14, 2600), (.26, 0)), 700, 6000, .6), 0), 1), (chips(r, .24, 9, .14, 1500, 5200), .40, .01), (thump(.16, 130 * jit(r), 78, .012, .028), .65), (stone(r, .14, 520), .2), (gear(r), .06, .02)), 1.45, end=-46)
@sfx('step_rime', 6)
def _(r, i):
    """Hoar frost over timber or stone, an inch of it: a dry squeak as it packs, and it does not come back up."""
    f = 940 * jit(r, .12); d = .16; u = T(d) / d; sq = norm(svf(white(d, r) * (.3 + .7 * (np.sin(phase(np.full(N(d), 145.0 * jit(r, .2)))) > .3)), f * (1 + .35 * u), 6, 'bp') * np.sin(np.pi * u) ** .8, 0); return finish(mix((sq, .8, .005), (hoar(r, .20, 3600, 900, 5200), .8), (thump(.16, 122 * jit(r), 74, .014, .032), .7), (norm(ring(hitpulse(N(.2), 0, .003), box_modes(r, 128, .03)), 0), .3), (gear(r), .06, .02)), 1.4, end=-46)
@sfx('step_brick', 6)
def _(r, i):
    """Engine-room brick, swept: a dry clap, a grain of sand under the heel."""
    return finish(mix((boot(r, (np.array([560, 930, 1610, 2700]) * jit(r, .06), np.array([1, .8, .5, .28]), np.array([.014, .011, .008, .005])), box_modes(r, 126, .024), .034, .0007, .22, .10), 1), (norm(crunch(r, .14, curve(.14, (0, 2200), (.05, 500), (.14, 0)), 1800, 7000, .3), 0), .22, .004), (gear(r), .06, .02)), 1.4, end=-46)
@sfx('skid_loop', 1, loop=True, q=4)
def _(r, i):
    """Two soles that would like to stop. A hiss with a stutter in it, low, because it is leather and not steel."""
    d = 2.6; g = np.maximum(.25, 1 + .5 * wander(d, 11, r, True)); return unit(lsvf(lnoise(d, band(400, 7500, -.3), r), 1500 * 2 ** (.4 * wander(d, 6, r, True)), 1.1, 'bp')) * .42 * g + unit(lnoise(d, band(90, 420, -.3), r)) * .22 * g + unit(ticks(r, d, 60, 1500, 5200, True)) * .10
@sfx('slide_ice_loop', 1, loop=True, q=4)
def _(r, i):
    """Down on one hip, and it does not slow. Cloth and a boot heel on ice, a steady rushing hiss, a line being scored, the sheet humming underneath; the note goes with the speed."""
    d = 3.2; L = []
    for c in range(2): L.append(unit(lsvf(lnoise(d, band(500, 11000, -.25), r), 2300 * 2 ** (.25 * wander(d, 4, r, True)), .8, 'bp')) * .42 * (1 + .18 * wander(d, 13, r, True)) + unit(ticks(r, d, 240, 1700, 6500, True)) * .14)
    return np.stack(L) + stereo(unit(lsvf(lnoise(d, band(200, 3000), r), 620 * (1 + .05 * wander(d, 3, r, True)), 14, 'bp')) * .12 + unit(lnoise(d, band(70, 330, -.4), r)) * .24)
@sfx('slip_loop', 1, loop=True, q=4)
def _(r, i):
    """The slip, sitting down: an iced trough between boards. The hiss comes back from both sides, the joints go by under one's spine, and it is steeper than it looked."""
    d = 3.0; b = np.stack([unit(lsvf(lnoise(d, band(300, 9000, -.3), r), 1500 * 2 ** (.3 * wander(d, 4, r, True)), .9, 'bp')) * .42 * (1 + .25 * wander(d, 9, r, True)) + unit(lnoise(d, band(50, 360, -.4), r)) * .36 for _ in range(2)])
    for k, t in enumerate(every(d, .25, r, .08)): add(b, stereo(mix((thump(.16, 118, 66, .012, .03), 1), (plank(r, .2, 170 * jit(r, .06), .05, .002), .7)), (-.2, .2)[k % 2]), t, .55 * r.uniform(.6, 1), True)
    return lsat(norm(b, 0), 1.5)
@sfx('held_in', 3, q=3)
def _(r, i):
    """It has you by the feet. Ice closes on leather: up over the instep, round the ankle, click."""
    d = 1.3; u = T(.42) / .42; return finish(mix((slabcrack(r, .4, 210), .6), (crackrun(r, .42, 700, 3200, 700), .9, .01), (thump(.4, 140 * jit(r), 70, .02, .05), .8, .40), (stone(r, .2, 620), .8, .40), (frostpipe(r, .7, 50, 14, 560), .5, .42), (cloth(r, .3, 260, 2200, 24), .25, .05), *[(tick(r), .3, t) for t in (.62, .75, .97)], dur=d), 1.5, end=-46, fade=.25)
@sfx('held_break', 3, q=3)
def _(r, i):
    """And out: one heave, a crack, a collar of ice in six pieces."""
    d = 1.2; return finish(mix((slabcrack(r, .7, 240 * jit(r)), 1), (shards(r, 1.0, 18, .5, 1400, 6000), .6, .015), (whoosh(r, .35, 300, 2200, .35, 1.1, 1.6), .5, .0), (hoar(r, .3, 3000, 1200, 6000), .4, .01), (gear(r, .4, 1.4), .12, .05), dur=d), 1.55, end=-46, fade=.2)

# ── Bullets, and what they do to things that have been frozen ────────────────
@sfx('imp_ice', 6, q=3)
def _(r, i):
    """A white star: tk, and the note goes off along the sheet."""
    d = .7; return finish(mix((burst(r, .10, [(500, .035, 0), (1500, .028, 2), (4200, .02, 2), (9500, .012, 0)], .0001), 1), (modal(.12, np.array([1380, 2210, 3490, 5100]) * jit(r, .12), [1, .7, .5, .3], [.030, .020, .013, .008], .4, drop=.15, dropt=.004), .7), (thump(.1, 260, 130, .006, .016), .45), (conv(tick(r, 2200), pew(.6, .09, 1700, 500, 8000))[:N(.6)], .45, .003), (shards(r, .6, 7, .3, 2200, 7500, (.01, .05)), .28, .02), dur=d), 1.65, end=-46, fade=.12)
@sfx('imp_rime', 6, q=3)
def _(r, i):
    """Into frost: a puff with a knock at the back of it."""
    return finish(mix((hoar(r, .22, 5200, 1200, 7500, np.exp(-T(.22) / .05)), 1), (burst(r, .10, [(260, .045, 1), (800, .032, 1), (2600, .02, -1)], .0004), .8), (thump(.14, 190 * jit(r, .1), 92, .009, .022), .7), (shards(r, .4, 4, .2, 2600, 7000, (.008, .03)), .15, .03), (norm(bp(white(.3, r), 2500, 9000) * dec(.3, .07, .004), 0), .22, .004)), 1.5, end=-46, fade=.1)
@sfx('imp_cork', 6, q=3)
def _(r, i):
    """Cork, a foot of it: it takes the ball, and that is all one ever hears of either."""
    return finish(mix((thump(.16, 176 * jit(r, .1), 84, .010, .024, 1, 1.4, .0015), 1), (norm(lp(burst(r, .08, [(260, .035, 2), (700, .022, 0), (1800, .012, -5)], .0006), 2600), 0), .8), (norm(crunch(r, .16, curve(.16, (0, 900), (.05, 200), (.16, 0)), 500, 2600, .5), 0), .25, .006)), 1.35, end=-46, fade=.05)
@sfx('shatter', 4, q=3)
def _(r, i):
    """A machine that was one piece of ice a moment ago. It does not fall over, it stops being there: glass, tin inside it, and a long skitter over the sheet."""
    d = 2.2; return record(space(mix((slabcrack(r, .8, 165 * jit(r)), .9), (burst(r, .35, [(300, .10, 0), (1000, .08, 2), (3200, .06, 2), (8500, .035, 0)], .0001), .8), (shards(r, 2.0, 60, .9, 1100, 6800, (.02, .16)), .9, .01), (norm(clatter(r, 1.5, 7, (600, 3000), (.03, .16)), 0), .45, .03), (thump(.4, 120, 54, .02, .06), .6), dur=d), floe(1.2, 78), .17, 70), (-10, -3, -1, 0, 0, 0, -1, -4, -11), (-20, 4, .002, .1), 1.5, -46, .5, 34, push=6)
@sfx('robot_frozen', 4, q=3)
def _(r, i):
    """The water sets round a light machine and it is in the middle of a word: a squeal that climbs, is squeezed, and is cut off with a click. Then only the servo, trying, once."""
    d = 1.5; k = jit(r, .12); u = T(.40) / .40; cry = throat(r, .40, (300 + 420 * u ** 1.5) * k, [(900, 4, 1), (2200, 6, .8), (3400, 6, .4)], 3, .3) * np.minimum(1, u * 20) * (1 - .3 * u); cry[-N(.004):] *= np.linspace(1, 0, N(.004)); return finish(space(mix((cry, .7), (crackrun(r, .42, 600, 3400, 800), .9), (slabcrack(r, .5, 230), .8, .40), (servo(r, .45, 210 * k, 120 * k, 10, .1, .7), .28, .62), (sparks(r, .4, curve(.4, (0, 300), (.4, 5)), 2500, 8000), .15, .42), (frostpipe(r, .5, 40, 10, 700), .3, .45), dur=d), floe(1.0, 79), .16, 80), 1.5, end=-46, fade=.25)
@sfx('robot_skid', 4, q=3)
def _(r, i):
    """Hit on ice, and off it goes: feet that find nothing, tin on glass, further and further away. It minds."""
    d = 1.9; k = jit(r, .14); u = T(1.5) / 1.5; e = np.minimum(1, u * 14) * (1 - u) ** 1.1; return finish(space(mix((norm(runner(r, 1.5, 760 * k, .8) * e, 0), 1), (norm(clatter(r, 1.2, 6, (700 * k, 3200), (.02, .09), .8), 0), .5, .02), (throat(r, .32, (520 - 200 * T(.32) / .32) * k, [(950, 4, 1), (2300, 6, .7)], 2.6, .25) * np.sin(np.pi * T(.32) / .32) ** .6, .45, .05), (servo(r, .9, 260 * k, 700 * k, 9, .08, .5), .25, .06), (thump(.2, 130, 70, .014, .03), .5), dur=d), floe(1.0, 80), .15, 90), 1.45, end=-46, fade=.4)
@sfx('icicle', 5, q=4)
def _(r, i):
    """One off the gutter: a glass rod, a metre long, all the way down and then all over the floor."""
    d = 1.3; f = 1500 * jit(r, .25); return finish(space(mix((norm(tick(r, f), 0), .4), (modal(.3, f * .9 * np.array([1, 2.76, 5.4]), [1, .5, .3], [.12, .06, .03], .3), .8, .16), (shards(r, .9, 16, .35, 1600, 7000, (.02, .12)), 1, .165), (burst(r, .06, [(900, .02, 0), (3000, .016, 1), (8000, .01, 0)], .0001), .5, .16), dur=d), floe(.9, 81), .15, 200), 1.35, end=-46, fade=.25)

# ── Blocks, doors, the valve ─────────────────────────────────────────────────
@sfx('block_slide_loop', 1, loop=True, q=4)
def _(r, i):
    """A hundredweight and a half of ice going by on more ice: a low even grind with a squeak on top, wet at the edges."""
    d = 3.0; return unit(lsvf(lnoise(d, band(70, 2600, -.5), r), 420 * 2 ** (.4 * wander(d, 3, r, True)), 1.0)) * .42 * (1 + .2 * wander(d, 9, r, True)) + unit(lsvf(lnoise(d, band(500, 5000), r), 1250 * (1 + .06 * wander(d, 4, r, True)), 18, 'bp')) * .15 * np.maximum(0, .4 + wander(d, 2, r, True)) + unit(lnoise(d, band(2000, 8000, -.3), r)) * .06
@sfx('block_hit', 4, q=3)
def _(r, i):
    """Block against block. They do not ring; they agree."""
    d = 1.1; return finish(space(mix((stone(r, .3, 175 * jit(r), .0022), 1), (thump(.5, 104 * jit(r), 46, .024, .075, 1, 1.7), 1), (slabcrack(r, .4, 200), .40), (shards(r, .7, 7, .3, 1500, 5200, (.01, .05)), .20, .02), dur=d), floe(.9, 82), .15, 50), 1.5, end=-46, fade=.2)
@sfx('store_door', 2, q=3)
def _(r, i):
    """A cold-store door: a brass latch as long as an arm, a rubber lip that lets go with a sob, a foot of cork on two hinges with frost in them, and it goes home against its frame like a boat against a quay."""
    d = 3.0; return finish(space(mix((clack(r, 700 * jit(r), .10, .0006, 170, 1.1, .15, .3, 4), .8), (iron(r, 292, .22, .5, .0008), .5, .06), (norm(svf(pink(.5, r), 260 + 900 * T(.5) / .5, 2.2, 'bp') * np.sin(np.pi * T(.5) / .5) ** .7, 0), .42, .22), (hoar(r, .5, 2600, 1000, 6000), .5, .25), (creak(r, 1.6, 7, 13, 170 * jit(r), 11, .16), .7, .45), (norm(svf(pink(1.7, r), 170, .9) * np.sin(np.pi * T(1.7) / 1.7), 0), .35, .5), (thump(.7, 88, 42, .035, .11), 1, 2.15), (stone(r, .3, 180, .003), .6, .0 + 2.15), (clack(r, 600 * jit(r), .10, .0007, 150, 1.1, .1, .25, 4), .35, 2.28), dur=d), corkroom(.6, 83), .30, 45), 1.45, end=-46, fade=.35)
@sfx('valve_wheel_loop', 1, loop=True, q=4)
def _(r, i):
    """The main stop valve, by hand: an iron wheel as wide as one's arms, a brass spindle that has not been turned since it was fitted, a grunt from it at every quarter."""
    d = 3.2; x = np.zeros(N(d)); [add(x, creak(r, .95, 9 + k, 22, 205 * jit(r, .05), 10, .14), t, (1, .8, .95, .85)[k], True) for k, t in enumerate((0, .8, 1.6, 2.4))]; g = np.zeros(N(d)); [add(g, iron(r, 158 * jit(r, .02), .25, .4, .0016), t, r.uniform(.6, 1), True) for t in (.62, 1.44, 2.22, 3.02)]; return norm(x, 0) * .50 + norm(g, 0) * .25 + unit(lsvf(lnoise(d, band(300, 7000, -.3), r), 2100 * 2 ** (.4 * wander(d, 3, r, True)), 1.2, 'bp')) * .07 + unit(lnoise(d, band(70, 500, -.4), r)) * .06
@sfx('valve_shut', 1, q=3)
def _(r, i):
    """Home. Brass on brass, and forty tonnes of brine come to a stop on the other side of it, all the way down to the sea gate and back."""
    d = 5.0; x = np.zeros(N(d)); add(x, mix((clack(r, 420, .2, .0010, 118, 1.5, .15, .4, 4), .8), (iron(r, 118, 1.0, 1.8, .0014), 1), (thump(1.0, 86, 34, .05, .16), 1)), 0); [add(x, mix((iron(r, 132 * k, .6, 1.2, .002), 1), (thump(.7, 78, 40, .04, .12), .9)), t, g) for t, g, k in ((.42, .5, 1), (.92, .34, .97), (1.56, .2, .93), (2.3, .11, .9))]; add(x, norm(groan(r, 2.4, np.linspace(16, 4, N(2.4)), lattice(r, 58, 16, 1.2))[:N(2.4)], 0), .5, .35); add(x, air(r, 2.6, .8, 600, 7000, .05, .6), .3, .22); return finish(space(x, vat(1.8, 84), .20, 38), 1.5, end=-48, fade=1.0)
@sfx('pond_let_go', 1, q=4)
def _(r, i):
    """One crack from bank to bank, left to right, forty-six metres in a tenth of a second; then every piece of it finds out, and the water comes up through the cracks and says what it has wanted to say since the morning."""
    d = 8.5; b = np.zeros((2, N(d)))
    for k in range(9): add(b, stereo(slabcrack(rng('let go', k), 1.4, 78 + 11 * k), -.9 + .225 * k), .016 * k, .9 - .04 * k)
    add(b, stereo(thump(2.6, 74, 24, .10, .5, 1, 2, .004)), .05, 1); s = slabcrack(r, .6, 90); [add(b, stereo(norm(conv(s, pew(2.6, t, 560, 110, 5600))[:N(3.0)], 0), p), .15, g) for t, p, g in ((.34, -.8, .6), (.58, .8, .5), (.95, 0, .35))]
    for t in np.sort(.4 + 3.6 * r.beta(1.1, 2.0, 26)): add(b, stereo(slabcrack(r, .7, r.uniform(90, 210)), r.uniform(-.9, .9)), t, r.uniform(.12, .42))
    e = curve(6.6, (0, 0), (1.4, 1), (3.4, .7), (6.6, 0)); [add(b[c], norm(rush(rng('pond up', c), 6.6, 360, False, .5, .4, .18) * e, 0), 1.0, .42) for c in range(2)]; [add(b[c], norm(bubbles(rng('pond air', c), 5.5, 800 * curve(5.5, (0, 0), (1.2, 1), (5.5, 0)), 110, 1100), 0), 1.2, .32) for c in range(2)]
    [add(b, stereo(lap_(r, 1.0, 300), p), t, .16) for t, p in ((4.6, -.6), (5.5, .5), (6.4, -.2), (7.3, .7))]; return record(space(b, fit(floe(2.0, 85, 2), N(2.0)), .16, 34), None, (-20, 4, .004, .14), 1.6, -50, 1.4, 26, push=5)

# ── Packer: two runners and a spike ──────────────────────────────────────────
@sfx('packer_run_loop', 1, loop=True, q=4)
def _(r, i):
    """At nine metres a second. Left, right: each push is a hiss that opens, and under the pushes the steel holds two notes a fifth apart, like a wet finger on two glasses. One hears where it is and that it is coming round."""
    d = 2.4; x = np.zeros(N(d))
    for k, t in enumerate((0, .6, 1.2, 1.8)): u = T(.62) / .62; e = np.minimum(1, u * 6) * (1 - u) ** .8; add(x, norm(runner(r, .62, (980, 1080)[k % 2], 1.1) * e, 0), t, (1, .85)[k % 2], True); add(x, clack(r, 1700 * jit(r, .06), .03, .0004, 300, .5, .3, .1, 3), t, .28, True)
    return unit(x) * .30 + unit(runner(r, d, 1030, .5, True, 40)) * .085 + unit(whine(r, d, 410, .01, 2, ((1, 1), (2, .5), (3.01, .3)))) * .03
@sfx('packer_kick', 5, q=4)
def _(r, i):
    """The spike between the runners goes in and it is somewhere else."""
    d = .6; return finish(mix((tick(r, 1500), .5), (norm(crunch(r, .08, 5200, 1500, 8000, .4), 0), .9), (clack(r, 1250 * jit(r), .04, .0004, 260, .8, .2, .12, 3), .8), (norm(runner(r, .42, 1150 * jit(r), 1.2) * np.sin(np.pi * T(.42) / .42) ** .8 * np.exp(-3 * T(.42)), 0), .8, .02), (thump(.12, 190, 110, .009, .02), .4), dur=d), 1.45, end=-46, fade=.12)
@sfx('packer_fire', 6, q=3)
def _(r, i):
    """It packs. A bolt for nailing crates, thrown by compressed air, and here it is not nailing crates: a dry double clap, tock-tss, high enough to be told from a drudge at once."""
    k = jit(r, .05); return finish(space(mix((clack(r, 1120 * k, .045, .0004, 240, 1.1, .3, .15, 4), 1), (thump(.16, 230 * k, 96, .010, .026), .8), (burst(r, .10, [(420, .04, 0), (1300, .03, 2), (4000, .02, 1), (9000, .012, -1)], .0001), .85), (air(r, .16, .030, 1800, 11000, .001), .55, .008), (plank(r, .14, 460 * k, .03, .0003), .5, .001)), floe(.7, 86), .15, 110), 1.6, end=-46, fade=.08)
@sfx('packer_scrape', 4, q=3)
def _(r, i):
    """Off the ice and on to the stone: two sharpened runners, no use at all, and it walks on them."""
    d = r.uniform(.45, .65); return finish(space(mix((scrape(r, d, 1400, 9000, None, 90, bar(1240 * jit(r, .06), r, .10, 5200, ratios=RAIL)), 1), (clack(r, 1500 * jit(r, .08), .06, .0004, 300, .7, .2, .15, 3), .7), (clack(r, 1330 * jit(r, .08), .05, .0004, 280, .7, .2, .12, 3), .5, d * .7), (sparks(r, d, 300, 3000, 9500), .2)), vat(.6, 87), .14, 180), 1.45, end=-46, fade=.12)
@sfx('packer_die', 3, q=3)
def _(r, i):
    """The runners cross. It goes down at full speed and keeps going."""
    d = 1.9; return finish(space(mix((collapse(r, 1.0, 9, (700, 4200), (.03, .13), (165, 70)), 1), (norm(runner(r, 1.3, 820 * np.exp(-1.0 * T(1.3)), 1.2) * (1 - T(1.3) / 1.3) ** 1.2, 0), .6, .03), (powerdown(r, .5, 720 * jit(r, .08), 120, .12), .35), (sparks(r, .4, curve(.4, (0, 600), (.4, 10)), 2200, 8500), .2), (shards(r, 1.2, 14, .7, 1800, 6500), .35, .05), dur=d), floe(1.0, 88), .16, 80), 1.55, end=-46, fade=.35)

# ── Sealer: a tank with legs ─────────────────────────────────────────────────
def tankmodes(r, f=92, t=.7): return join(plate(2.0, 1.4, .012, r, t, 480, .95, 5200, 34, keep=130), bar(f * jit(r, .03), r, t * .9, 1200, ratios=DRUM) + (.8,))
def tankhit(r, dur=.9, f=92, w=.0014, t=.7): return norm(ring(hitpulse(N(dur), 0, w), tankmodes(r, f, t)), 0)
def slosh(r, d=.8, f=260): u = T(d) / d; return norm(mix((norm(svf(pink(d, r), f * (.6 + 1.4 * np.sin(np.pi * u) ** 1.5), 2.2, 'bp') * np.sin(np.pi * u) ** 1.2, 0), 1), (norm(bubbles(r, d, 120 * np.sin(np.pi * u) + 3, f * .8, f * 4, False, 7) + 1e-9, 0), .5)), 0)
@sfx('sealer_step', 5, q=3)
def _(r, i):
    """Flat feet with studs in them, a boiler's worth of brine on the back that arrives a moment later than the foot does."""
    return finish(mix((thump(.5, 88 * jit(r), 34, .026, .085, 1, 1.8, .002), 1), (tankhit(r, .6, 104 * jit(r, .05), .002, .22), .55), (slabcrack(r, .3, 260), .30), (slosh(r, .5, 230), .15, .09), (norm(crunch(r, .14, 2600, 1000, 5200, .5), 0), .3, .005), (creak(r, .3, 26, 13, 240, 8, .07), .14, .10)), 1.5, end=-46, fade=.12)
@sfx('sealer_pump_loop', 1, loop=True, q=4)
def _(r, i):
    """What it carries has to be kept moving or it sets: a small double-acting pump, never quite even, and the tank singing round it."""
    d = 2.4; x = np.zeros(N(d)); [add(x, mix((clack(r, (430, 390)[k % 2] * jit(r, .02), .06, .0009, 140, 1.3, .1, .2, 4), .8), (norm(svf(pink(.28, r), 420, 1.6, 'bp') * np.sin(np.pi * T(.28) / .28) ** 1.5, 0), .6, .03), (thump(.25, 104, 60, .018, .045), .8)), t, (1, .7)[k % 2], True) for k, t in enumerate((.04, .31, .64, .91, 1.24, 1.51, 1.84, 2.11))]; return norm(x, 0) * .42 + unit(lring(lnoise(d, band(60, 900, -.4), r) * .3, tankmodes(r, 92, .4))) * .07 + unit(bubbles(r, d, 90, 220, 900, True, 7)) * .07
@sfx('sealer_spray', 3, q=3)
def _(r, i):
    """The lance opens: brine and air through a slot as wide as a hand. It leaves as water and arrives as ice, and one hears it change its mind on the way."""
    d = 2.1; u = T(1.7) / 1.7; e = np.minimum(1, u * 16) * curve(1.7, (0, 1), (1.1, 1), (1.7, 0)); return finish(space(mix((clack(r, 560 * jit(r), .09, .0008, 150, 1.2, .2, .25, 4), .7), (norm(svf(white(1.7, r), 1500 + 3600 * u, .9, 'bp') * e, 0), 1), (norm(svf(pink(1.7, r), 480 + 200 * wander(1.7, 9, r), 1.4, 'bp') * e, 0), .8), (norm(ticks(r, 1.7, 1500 * u * e + 5, 2000, 8000), 0), .7), (crackrun(r, .9, 600, 3000, 700), .5, .6), (thump(.4, 120, 60, .02, .06), .5), dur=d), floe(1.0, 89), .14, 70), 1.5, end=-46, fade=.35)
@sfx('sealer_rime', 2, q=3)
def _(r, i):
    """The coat, growing back: quick feathers over a hollow tank, closing from the feet up, and a last creak as it takes the strain."""
    d = 2.0; u = T(1.5) / 1.5; e = np.sin(np.pi * np.minimum(1, u * .9)) ** .7; x = hoar(r, 1.5, 3400, 900, 6500, e); return finish(space(mix((x, 1), (norm(ring(x * .2, tankmodes(r, 110, .3)), 0), .5), (norm(ticks(r, 1.5, 700 * e + 3, 1800, 7500), 0), .6), (frostpipe(r, .6, 22, 48, 480), .5, 1.25), (stone(r, .2, 300), .5, 1.80), dur=d), floe(.9, 90), .13, 90), 1.4, end=-46, fade=.25)
@sfx('sealer_shed', 3, q=3)
def _(r, i):
    """And off, in plates, as salt gets under it: a slither, a crash of thin ice at its feet, and it is only a tank again. Shoot now."""
    d = 1.9; return finish(space(mix((slabcrack(r, .7, 180 * jit(r)), .9), (norm(svf(pink(.5, r), 700 + 1600 * T(.5) / .5, 1, 'bp') * np.sin(np.pi * T(.5) / .5), 0), .6, .03), (shards(r, 1.7, 44, .9, 900, 5200, (.02, .11)), 1, .10), (tankhit(r, 1.0, 118, .0012, .6), .6, .06), (thump(.4, 110, 52, .02, .06), .6, .12), dur=d), floe(1.0, 91), .15, 70), 1.5, end=-46, fade=.35)
@sfx('sealer_tank_burst', 2, q=3)
def _(r, i):
    """The tank goes. A shell plate lets go along its rivets, the brine comes out in every direction at once, and none of it gets very far: it freezes on the way, with the sealer in it."""
    d = 3.0; riv = np.zeros(N(.4)); [add(riv, clack(r, 1500 * jit(r, .2), .05, .0003, 300, .6, .2, .1, 2), t, 1) for t in np.sort(r.uniform(0, .16, 9))]; x = boom(r, 1.0, (128 * jit(r), 40, .036, .13, 1), [(60, .5, 1), (170, .4, 2), (480, .28, 2), (1500, .18, 1), (4800, .10, 0)], .006); return record(space(mix((x, 1), (riv, .35), (tankhit(r, 1.8, 76, .0010, 1.3), .7, .003), (splash(r, 1.4, 1.9), .7, .05), (norm(svf(white(1.0, r), 6500 * np.exp(-2 * T(1.0)) + 600, .8) * (1 - T(1.0)) ** 1.2, 0), .5, .03), (crackrun(r, .9, 420, 3000, 1000), .75, .45), (slabcrack(r, .7, 140), .7, 1.33), (shards(r, 1.4, 16, .8, 1400, 5600), .3, 1.4), dur=d), floe(1.4, 92), .16, 42), (-1, 0, -1, -1, -3, -4, -5, -9, -17), (-20, 4, .004, .13), 1.6, -46, .6, 28, push=8)
@sfx('sealer_lance', 3, q=3)
def _(r, i): d = 1.0; return finish(space(mix((servo(r, .35, 74, 250, 11, .15, .3), .4), (whoosh(r, .50, 130, 1250, .55, 1, 1.7), 1, .02), (iron(r, 262 * jit(r), .25, .5, .0008), .8, .29), (thump(.3, 128, 52, .02, .05), .8, .29), (slosh(r, .5, 260), .3, .1), (shards(r, .5, 6, .2, 1800, 5600), .2, .30), dur=d), floe(.9, 93), .14, 60), 1.5, end=-46, fade=.2)
@sfx('sealer_die', 2, q=3)
def _(r, i):
    """It kneels, the pump takes three more strokes, and it sets."""
    d = 3.4; p = np.zeros(N(1.8)); [add(p, mix((clack(r, 410 - 60 * k, .08, .0010, 130, 1.4, .1, .25, 4), 1), (thump(.3, 100 - 12 * k, 52, .02, .05), .8)), t, 1 - .25 * k) for k, t in enumerate((.15, .55, 1.15))]; x = punch(boom(r, 1.0, (112 * jit(r), 38, .036, .13, 1), [(56, .5, 1), (150, .42, 2), (420, .3, 1), (1200, .2, 1), (3600, .11, -1)], .007), BANG, .12, 4.5); return finish(space(mix((x, .9), (tankhit(r, 2.0, 70, .0024, 1.4), .8, 1.0), (thump(.9, 78, 30, .05, .16), .9, 1.0), (p, .5), (powerdown(r, 1.2, 160 * jit(r), 28, .36, 3), .35, .05), (slosh(r, 1.2, 180), .5, 1.05), (crackrun(r, .9, 300, 1500, 600), .5, 1.6), (slabcrack(r, .5, 130), .5, 2.48), dur=d), floe(1.4, 94), .16, 40), 1.5, end=-46, fade=.5)
