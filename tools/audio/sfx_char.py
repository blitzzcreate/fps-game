"""Part two: the Vesper and the Char. Fire, molten slag, the foundry's hazards, stokers, thumpers and menders, black glass underfoot.
The Meridian's sounds are dry steel in open air; these are heat, weight and liquid. Loops are built periodic."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, deckplate, box_modes, cloth, gear
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import pistons, whine, slab, groan, lattice, horns
from voicing import STEEL, HUGE, BANG

# ── Fire and liquid ──────────────────────────────────────────────────────────
def flicker(r, dur, lo=5, hi=26, depth=0.45): return 1 - depth + depth * np.clip(lnoise(dur, band(lo, hi), r), -1.8, 1.8) / 1.8
def roar(r, dur, lo=50, hi=2400, tilt=-0.55, depth=0.45, speed=(5, 26)):
    """Turbulent flame, periodic: a dark body and a brighter edge that flutter separately."""
    return unit(unit(lnoise(dur, band(lo, hi * 0.35, tilt), r)) * flicker(r, dur, *speed, depth) + 0.45 * unit(lnoise(dur, band(hi * 0.3, hi * 2.5, -0.3), r)) * flicker(r, dur, speed[0] * 2, speed[1] * 2, depth))
def pops(r, dur, n, lo=250, hi=2600, loop=False):
    """Wood-knock crackle of cooling crust: short damped knocks, a few big ones among many small."""
    x = np.zeros(N(dur))
    for t in np.sort(r.uniform(0, dur, n)): f = lo * (hi / lo) ** r.random(); add(x, modal(0.06, [f, f * 1.7, f * 2.9], [1, 0.5, 0.3], [0.03, 0.016, 0.008], 0.7) * r.choice([-1, 1]), t if loop else min(t, dur - 0.06), min(0.8, r.lognormal(-1.3, 0.8)), loop)
    return x / max(np.abs(x).max(), 1e-9)
def glug(r, f, dur=0.22):
    """A gas bubble breaking through something thick: a sine that rises as the skin thins, then bursts."""
    u = T(dur) / dur; b = np.sin(phase(f * (1 + 1.3 * u ** 2.2))) * np.sin(np.pi * np.minimum(u * 1.15, 1)) ** 0.8; add(b, burst(r, 0.05, [(f * 3, 0.03, 0), (f * 9, 0.018, -4)]), dur * 0.8, 0.35); return b
def bubbles(r, dur, n, lo=65, hi=240, loop=True):
    x = np.zeros(N(dur)); [add(x, glug(r, lo * (hi / lo) ** r.random(), r.uniform(0.12, 0.32)), t, min(1.0, r.lognormal(-0.9, 0.5)), loop) for t in np.sort(r.uniform(0, dur if loop else dur * 0.8, n))]; return x / max(np.abs(x).max(), 1e-9)
def sizzle(r, dur, env):
    """Water or skin on something far too hot: dense spitting under a hiss."""
    return unit(sparks(r, dur, 1600 * env + 1, 2200, 11000)) * 0.6 + unit(hp(white(dur, r), 2600)) * env * (0.7 + 0.3 * wander(dur, 24, r))
def whoomp(r, dur, peak_t=0.1, f=900, tail_=0.22):
    """Gas catching: air pushed out of the way, then the flame drawing breath."""
    t = T(dur) - peak_t; e = np.where(t < 0, np.exp(np.minimum(t, 0) / (peak_t * 0.28)), np.exp(-np.maximum(t, 0) / tail_)); return norm(svf(brown(dur, r) + 0.4 * pink(dur, r), 90 + f * e, 0.9) * e, 0) + thump(dur, 95, 38, 0.05, 0.11, 0.0) + fit(np.concatenate([np.zeros(N(peak_t * 0.7)), thump(min(0.5, dur - peak_t), 100, 40, 0.05, 0.1)]), N(dur)) * 0.8

@sfx('fire_loop', 1, loop=True, q=4)
def _(r, i): d = 4.0; return roar(r, d, 70, 1500, -0.5, 0.5, (3, 16)) * 0.42 + unit(pops(r, d, 60, 500, 4200, True)) * 0.16 + unit(sparks(r, d, 60, 1800, 8000, True)) * 0.10 + unit(lnoise(d, band(1800, 9000), r)) * 0.05
@sfx('slag_loop', 1, loop=True, q=4)
def _(r, i): d = 7.0; return unit(lnoise(d, band(28, 190, -0.5), r)) * flicker(r, d, 0.6, 4, 0.3) * 0.34 + unit(bubbles(r, d, 46)) * 0.34 + unit(pops(r, d, 80, 300, 3000, True)) * 0.13 + unit(lnoise(d, band(900, 7000, -0.4), r)) * flicker(r, d, 1, 7, 0.4) * 0.10 + unit(sparks(r, d, 24, 1600, 7000, True)) * 0.05
@sfx('slag_sizzle', 4, q=4)
def _(r, i): d = 1.5; e = curve(d, (0, 0), (0.02, 1), (0.25, 0.7), (0.8, 0.22), (d, 0)); return finish(mix((sizzle(r, d, e), 0.5), (whoomp(r, 0.6, 0.05, 700, 0.12), 0.45), (bubbles(r, d, 9, 120, 420, False), 0.14), (pops(r, d, 26, 500, 4000), 0.28)), 1.5, end=-46, fade=0.3)
@sfx('burn_hurt', 4)
def _(r, i): d = 0.75; e = curve(d, (0, 0), (0.012, 1), (0.16, 0.75), (0.45, 0.2), (d, 0)); return finish(mix((whoomp(r, 0.6, 0.035, 1100 * jit(r, 0.1), 0.12), 0.95), (sizzle(r, d, e), 0.36), (thump(0.26, 170, 58, 0.016, 0.05), 0.6), (cloth(r, 0.35, 250, 2200), 0.25, 0.05), (pops(r, d, 14, 700, 3800), 0.22)), 1.9, end=-46)
@sfx('ember_crackle', 6)
def _(r, i): d = r.uniform(0.6, 1.3); return finish(mix((pops(r, d, int(r.integers(9, 22)), 600, 4500), 0.8), (sparks(r, d, curve(d, (0, 40), (0.1, 160), (d, 6)), 1600, 8500), 0.35), (glug(r, r.uniform(200, 420), 0.12), 0.12, 0.05)), 1.2, end=-44, fade=0.1)

# ── Hazards ──────────────────────────────────────────────────────────────────
@sfx('ladle_move_loop', 1, loop=True, q=4)
def _(r, i):
    """Overhead trolley with six tonnes swinging under it: electric hum, wheels on a dirty rail, slack chain."""
    d = 3.0; mt = whine(r, d, 128, 0.015, 2, ((1, 1), (2, 0.7), (3, 0.6), (5, 0.3), (9, 0.2), (18, 0.07))); w = np.zeros(N(d)); ch = np.zeros(N(d)); m = bar(355, r, 0.12, 1500, ratios=DISC[:7])
    for t in every(d, 0.1875, r, 0.12): add(w, norm(ring(hitpulse(N(0.25), 0, 0.0011), m), 0), t, r.uniform(0.3, 1), True)
    for t in every(d, 0.06, r, 0.4): add(ch, norm(ring(hitpulse(N(0.1), 0, 0.0003), bar(1500 * jit(r, 0.3), r, 0.05, 5000)), 0), t, r.lognormal(-0.8, 0.7), True)
    return unit(mt) * 0.28 + unit(w) * 0.26 + unit(ch) * 0.10 + unit(lnoise(d, band(80, 900, -0.5), r)) * 0.28 + unit(lsvf(lnoise(d, band(600, 3000), r), 1150 * 2 ** (0.12 * wander(d, 1.6, r, True)), 28, 'bp') * np.maximum(0, wander(d, 1, r, True))) * 0.05
def gush(r, dur, stop, w=1.0):
    """Molten metal falling: a heavy rope of it, breaking into slaps, with the deck spitting back."""
    e = curve(dur, (0, 0), (0.05, 1), (stop - 0.12, 0.92), (stop + 0.1, 0.12), (dur, 0)); s = np.zeros(N(dur))
    for t in np.arange(0.02, stop, 0.045): add(s, burst(r, 0.16, [(75, 0.11, 2), (200, 0.09, 1), (560, 0.055, -1), (1700, 0.03, -6)], 0.004), t + r.uniform(0, 0.03), r.uniform(0.4, 1))
    return norm(svf(brown(dur, r) + 0.5 * pink(dur, r), 260 + 1500 * w * e, 0.8) * e, 0) * 0.75 + norm(s, 0) * 0.6
@sfx('ladle_pour', 3, q=4)
def _(r, i): d = 3.0; z = curve(d, (0, 0), (0.05, 0.8), (1.2, 1), (1.6, 0.5), (d, 0)); return finish(space(mix((gush(r, d, 1.2), 1), (thump(0.5, 90, 36, 0.05, 0.14), 0.9, 0.01), (whoomp(r, 1.0, 0.07, 1300, 0.25), 0.55), (sizzle(r, d, z), 0.22), (bubbles(r, d, 14, 90, 300, False), 0.16), (pops(r, d, 34, 400, 3500), 0.18), (groan(r, 0.8, 52, lattice(r, 120, 12, 0.6)), 0.14)), flats(1.6, 110 + i, 1, 1.5, 1, 1), 0.13, 60), 1.6, end=-46, fade=0.5)
@sfx('press_warn', 2)
def _(r, i):
    """0.45 s before it drops: valve opens, relay buzzes twice."""
    b = lambda: lp(hp(sat(pulse(np.full(N(0.11), 233.1), width=0.2) + 0.7 * pulse(np.full(N(0.11), 246.9), width=0.2), 2) * curve(0.11, (0, 0), (0.005, 1), (0.1, 0.9), (0.11, 0)), 200), 3200); return finish(mix((clack(r, 700 * jit(r), 0.08, 0.0006, 150, 1.0, 0.2, 0.2), 0.8), (air(r, 0.5, 0.35, 500, 8500, 0.02, 0.3), 0.55, 0.01), (norm(b(), 0), 0.42, 0.05), (norm(b(), 0), 0.42, 0.24)), 1.6, end=-44, fade=0.05)
@sfx('press_slam', 4, q=3)
def _(r, i):
    """Forty tonnes on an anvil. The first two milliseconds are the drop hammer, the next two seconds are the car."""
    d = 2.8; p = join(plate(5, 3, 0.05, r, 1.7, 650, 0.95, 6000, 24, keep=220, tilt=0.15), bar(118 * jit(r), r, 1.5, 900, ratios=DISC) + (0.55,), bar(521 * jit(r), r, 0.9, 2600) + (0.35,)); h = blow(r, d, p, HUGE, (92, 28, 0.055, 0.26), ((0, 0.0006, 1), (0.05, 0.0008, 0.35)), 0.7, 6.0, 0.12, 0.4)
    return finish(space(mix((h, 1), (sparks(r, 1.1, curve(1.1, (0, 1500), (0.12, 320), (1.1, 10)), 2200, 10000), 0.16, 0.005), (clatter(r, 1.6, 12, (900, 5200), (0.03, 0.2), 0.6, 0.3), 0.09, 0.06), (air(r, 1.0, 0.22, 400, 7000), 0.13, 0.05), (groan(r, 1.2, 44 - 12 * T(1.2), lattice(r, 60, 16, 1.4)), 0.13, 0.3)), flats(2.8, 113 + i % 2, 1.2, 2.4, 1, 1), 0.22, 30), 1.5, end=-50, fade=0.7)
@sfx('press_rise', 3, q=4)
def _(r, i): d = 0.85; return finish(space(mix((servo(r, d, 45, 118, 13, 0.25, 0.12, 1.2, 0.02), 0.45), (air(r, 0.6, 0.2, 700, 8000, 0.01), 0.30), (groan(r, d, 38 + 30 * T(d) / d, lattice(r, 92, 14, 0.6)), 0.30), (lp(clack(r, 400 * jit(r), 0.12, 0.0014, 95, 1.3, 0.1, 0.35, 3), 2600), 0.6, d - 0.03)), steelroom(0.6, 8), 0.12), 1.5, end=-46, fade=0.12)

# ── Brakes and the other train ───────────────────────────────────────────────
@sfx('brake_lever', 1, q=4)
def _(r, i):
    """The big red one: catch, eight teeth of ratchet, home, and the whole brake line emptying."""
    rt = np.zeros(N(0.7)); [add(rt, clack(r, 760 * jit(r, 0.04), 0.07, 0.0005, 135, 1.1, 0.2, 0.18), t, 0.55 + 0.05 * k) for k, t in enumerate(np.cumsum(np.linspace(0.085, 0.05, 8)))]; home = blow(r, 1.4, join(plate(1.6, 1.2, 0.03, r, 0.9, 800, 0.95, 6000, 30), bar(164.8, r, 0.8, 1400, ratios=DISC[:8]) + (0.7,)), BANG, (100, 38, 0.03, 0.12), ((0, 0.0007, 1), (0.06, 0.0009, 0.4)), 0.5, 4)
    return finish(space(mix((clack(r, 1100, 0.07, 0.0004, 180, 0.9, 0.2, 0.2), 0.7), (rt, 0.75, 0.06), (groan(r, 0.55, 60, lattice(r, 130, 12, 0.5)), 0.2, 0.06), (home, 1.0, 0.66), (air(r, 2.6, 0.9, 350, 8000, 0.015), 0.42, 0.72), (thump(0.7, 70, 32, 0.06, 0.2), 0.6, 0.68)), flats(2.2, 116, 1, 2.0, 1), 0.16, 50), 1.4, end=-50, fade=0.8)
@sfx('brake_squeal_loop', 1, loop=True, q=4)
def _(r, i):
    """Two trains braking on forty bogies: chords of squeal that slide past each other, brake blocks smoking under them."""
    d = 8.0; L = []
    for c in range(2):
        b = np.zeros(N(d))
        for f, q in ((523, 34), (784, 42), (1047, 46), (1397, 50), (1865, 56), (2637, 60)): w = np.maximum(0, 0.35 + 0.8 * wander(d, 0.6, r, True)); p = ptone(f * (1 + 0.018 * wander(d, 1.1, r, True))); b += w * (0.6 * np.sin(p + 1.5 * np.sin(p * 0.5)) + 0.5 * unit(lsvf(lnoise(d, band(250, 6000), r), f, q, 'bp'))) * (700 / f) ** 0.7
        g = lring(lnoise(d, band(80, 2500, -0.3), r) * np.abs(wander(d, 28, r, True)), plate(5, 2.5, 0.03, r, 0.6, 600, 1, 4500, 40)); L.append(unit(b) * 0.40 + unit(g) * 0.42 + unit(lnoise(d, band(25, 170, -0.6), r)) * 0.32 + unit(lnoise(d, band(1200, 9000), r)) * 0.06)
    return np.stack(L)
@sfx('train_pass', 1, q=3)
def _(r, i):
    """The Vesper comes up from behind on the right, all of it, and does not stop being there."""
    d = 9.0; n = N(d); t = T(d); near = np.exp(-((t - 4.6) / 2.1) ** 2) * (t < 4.6) + (0.62 + 0.38 * np.exp(-((t - 4.6) / 1.2) ** 2)) * (t >= 4.6); near *= np.minimum((d - t) / 2.6, 1); x = np.zeros((2, n)); fr = 0.90 + 0.12 * (1 - near); ex = fit(np.tile(pistons(r, 3.0, 19, 6, 0.5, 0.013, ((38, 2.5, 1), (76, 3, 0.9), (150, 3, 0.7), (320, 3, 0.35)), 0.4, 0.008, (60, 900)), 4), n + SR); ex = warp(ex, np.cumsum(1.06 - 0.10 * np.clip((t - 3.6) / 2, 0, 1)))[:n]; k = np.zeros(n)
    for j, tt in enumerate(np.arange(0.4, d - 0.6, 0.3125)): add(k, slab(r, 1.8, 1.4, 0.016, 0.35, dur=0.6, pulses=((0, 0.002, 1), (0.075, 0.002, 0.8))), tt, 0.5 + 0.5 * (j % 4 == 0))
    fire = svf(brown(d, r) + 0.4 * pink(d, r), 200 + 2400 * near ** 1.5, 0.8); wash = bp(white(d, r), 500, 7000) * near ** 2.5; sq = sine(1180 * (1 - 0.05 * np.clip((t - 4) / 1.5, 0, 1)) * (1 + 0.006 * wander(d, 7, r))) * np.maximum(0, wander(d, 2, r)) * near ** 2; y = unit(sat(ex * 0.5, 1.5)) * 0.42 + norm(k, 0) * 0.7 + unit(fire) * 0.30 + unit(wash) * 0.06 + sq * 0.035; pan = np.clip((t - 1) / 4.2, 0, 1) * 0.55; a = (pan + 1) * np.pi / 4; y = svf(y, 350 + 11000 * near ** 1.4, 0.7) * (0.12 + 0.88 * near); x = np.stack([y * np.cos(a), y * np.sin(a)]); h = horns(r, 2.3, np.array([138.6, 146.8, 207.7, 220.0]), 2.6, 0.15, 0.04, 1900, 0.5); add(x, h * 0.20, 1.9)
    return finish(space(x, flats(3.6, 117, 1, 3.0, 1), 0.2, 50), 1.3, end=-50, fade=1.4)

# ── The Char ─────────────────────────────────────────────────────────────────
@sfx('ash_wind_loop', 1, loop=True, q=3)
def _(r, i):
    """Cold air over broken glass: lower than the wind on the salt, with edges that sing in thin, wandering partials and ash ticking past."""
    d = 11.0; g = 0.60 + 0.40 * wander(d, 0.45, r, True); L = []
    for c in range(2):
        a = lsvf(lnoise(d, band(35, 5000, -0.6), r), 330 * 2 ** (1.2 * (g - 0.6) * 2 + 0.35 * wander(d, 1.3, r, True)), 0.8); s = np.zeros(N(d))
        for f in (1244.5, 1864.7, 2489, 2959.9, 4186): s += unit(lsvf(lnoise(d, band(700, 7000), r), f * 2 ** (0.035 * wander(d, 0.7, r, True)), 70, 'bp')) * np.maximum(0, wander(d, 0.55, r, True)) ** 1.3 * (1244 / f) ** 0.6
        ash = sparks(r, d, 45, 3500, 11000, True); L.append((unit(a) * 0.62 + unit(s) * 0.085) * g + unit(ash) * 0.016 + unit(lnoise(d, band(1500, 9000, -0.3), r)) * 0.045 * g)
    return np.stack(L)
@sfx('foundry_loop', 1, loop=True, q=3)
def _(r, i):
    """The Vesper's own floor noise: draught fans, furnaces behind walls, and a hammer three cars away that never stops."""
    d = 10.0; L = []; beat = [thump(0.9, 62, 27, 0.07, 0.24, 1, 1.4, 0.006) + 0.35 * lp(slab(r, 4, 3, 0.03, 1.4, dur=0.9, pulses=((0, 0.006, 1),)), 420) for _ in range(4)]
    for c in range(2):
        x = np.zeros(N(d)); [add(x, beat[j % 4], t, 1 if j % 2 == 0 else 0.55, True) for j, t in enumerate(every(d, 1.25, rng('foundry beat'), 0.012))]; fan = sum(np.sin(ptone(np.full(N(d), 29.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 0.8), (2, 1), (3, 0.5), (4, 0.6), (6, 0.25), (8, 0.2))) * (1 + 0.10 * wander(d, 1.6, r, True)); gr = np.zeros(N(d)); [add(gr, groan(r, 2.2, r.uniform(20, 30) + 18 * np.sin(np.pi * T(2.2) / 2.2), lattice(r, 54, 16, 1.6)), t, r.uniform(0.4, 1), True) for t in r.uniform(0, d, 2)]
        L.append(lsat(unit(fan) * 0.26, 1.3) + unit(x) * 0.26 + roar(rng('foundry fire', c), d, 40, 900, -0.7, 0.35, (1, 9)) * 0.30 + unit(gr) * 0.05 + unit(lnoise(d, band(500, 4500, -0.6), r)) * 0.05)
    return np.stack(L)
@sfx('step_char', 6)
def _(r, i):
    """A crust of black glass on ash: brittle, higher and shorter than salt, with a splinter or two that rings."""
    d = 0.36; e = curve(d, (0, 0), (0.005, 1), (0.04, 0.3), (0.07, 0.2), (0.09, 0.8), (0.15, 0.22), (d, 0)); g = np.zeros(N(d)); [add(g, modal(0.12, r.uniform(2300, 6200) * np.array([1, 1.61, 2.4]), [1, 0.5, 0.25], r.uniform(0.02, 0.07)), t, r.uniform(0.3, 1)) for t in (0.003, 0.012, 0.088, 0.1, r.uniform(0.11, 0.2))]; return finish(mix((norm(crunch(r, d, 4200 * e, 2000, 11000, 0.5), 0), 0.75), (norm(g, 0), 0.20), (norm(bp(white(d, r), 350, 2600) * e, 0), 0.26), (thump(0.16, 125, 60, 0.012, 0.03), 0.6), (gear(r), 0.09, 0.02)), 1.4, end=-46)
@sfx('imp_char', 5)
def _(r, i):
    d = 0.6; e = curve(d, (0, 1), (0.02, 0.8), (0.1, 0.2), (0.28, 0.06), (d, 0)); g = np.zeros(N(d)); [add(g, modal(0.2, r.uniform(1900, 7800) * np.array([1, 1.62, 2.41]), [1, 0.5, 0.3], r.uniform(0.03, 0.10)), min(t, d - 0.21), r.uniform(0.2, 1) * math.exp(-t / 0.16)) for t in r.exponential(0.06, 16)]; return finish(mix((thump(0.2, 210, 82, 0.012, 0.03), 0.8), (burst(r, 0.2, [(200, 0.11, 2), (700, 0.08, 1), (2200, 0.05, 1), (6500, 0.04, 0)], 0.0003), 0.8), (norm(crunch(r, d, 4600 * e, 1800, 10000, 0.5), 0), 0.6, 0.002), (norm(g, 0), 0.34, 0.003)), 1.6, end=-48, fade=0.12)

# ── Stoker: a boiler that walks ──────────────────────────────────────────────
@sfx('stoker_step', 5)
def _(r, i): p, b = plate(2.4, 1.8, 0.012, r, 0.42, 420, 1, 3800, 24), box_modes(r, 60, 0.22); sl = svf(pink(0.45, r), 260 + 420 * np.sin(np.pi * T(0.45) / 0.45), 2.2, 'bp') * np.sin(np.pi * T(0.45) / 0.45) ** 2; return finish(mix((foot(r, p, b, 0.0030, 0.75, (70 * jit(r, 0.1), 165, 10), 0.09, 0.10), 1), (thump(0.34, 100, 40, 0.022, 0.075), 0.9), (norm(sl, 0), 0.20, 0.07), (clatter(r, 0.35, 3, (700, 2200), (0.03, 0.1)), 0.11, 0.05)), 1.7, end=-46, fade=0.12)
@sfx('stoker_ignite', 3, q=4)
def _(r, i):
    """Half a second of warning: striker, gas, pilot catching. The flame itself arrives at 0.5 s."""
    d = 1.25; tk = clack(r, 3100 * jit(r), 0.02, 0.0002, 520, 0.3, 0.4, 0.07); gas = svf(hp(white(d, r), 700), 2200 + 5200 * np.minimum(T(d) / 0.5, 1), 0.8) * curve(d, (0, 0), (0.05, 0.5), (0.48, 1), (0.6, 0.35), (d, 0)); w1 = whoomp(r, 0.3, 0.03, 900, 0.05); return finish(space(mix((tk, 0.5), (tk, 0.6, 0.085), (tk, 0.7, 0.165), (norm(gas, 0), 0.38), (w1, 0.35, 0.19), (sine(1480 + 500 * T(0.5) / 0.5) * curve(0.5, (0, 0), (0.45, 1), (0.5, 0)), 0.05), (whoomp(r, 0.8, 0.07, 1900, 0.16), 1.0, 0.43)), flats(1.0, 120, 1, 1.4, 1, 1), 0.12, 100), 1.6, end=-46, fade=0.2)
@sfx('stoker_flame_loop', 1, loop=True, q=4)
def _(r, i):
    """Pressure fire: fuel spray tearing through a nozzle, a hard core, and gulps of air going in from the sides."""
    d = 3.0; core = lsat(roar(r, d, 60, 2600, -0.4, 0.4, (9, 45)) * 0.5, 2.2); jet = unit(lsvf(lnoise(d, band(700, 11000, -0.1), r), 3000 * 2 ** (0.35 * wander(d, 9, r, True)), 0.9)); gulp = unit(lsvf(lnoise(d, band(40, 600, -0.4), r), 170 * 2 ** (0.5 * wander(d, 7, r, True)), 3, 'bp')); return unit(core) * 0.48 + jet * flicker(r, d, 14, 60, 0.3) * 0.24 + gulp * 0.24 + unit(pops(r, d, 50, 400, 3000, True)) * 0.08
@sfx('stoker_hurt', 4)
def _(r, i): d = r.uniform(0.24, 0.36); u = T(d) / d; x = throat(r, d, (118 - 45 * u) * jit(r, 0.1), [(520 - 180 * u, 4, 1), (1180 - 300 * u, 6, 0.8), (2300, 6, 0.4)], 4, 0.55, 0.35); return finish(mix((fades(x, 0.002, 0.06), 0.8), (norm(ring(hitpulse(N(0.5), 0, 0.0006), bar(205 * jit(r, 0.08), r, 0.35, 1500, ratios=DISC[:8])), 0), 0.5), (air(r, 0.4, 0.09, 900, 8000), 0.30, 0.02), (sparks(r, 0.25, curve(0.25, (0, 260), (0.25, 15)), 2200, 9000), 0.18)), 1.5, end=-46, dcut=50)
@sfx('stoker_tank', 3, q=4)
def _(r, i):
    """The seam lets go: a crack, then gas screaming out of a slot that keeps getting wider. The blast itself is the explosion that follows."""
    d = 1.9; u = T(d) / d; crk = blow(r, 0.7, join(plate(1.4, 0.8, 0.006, r, 0.3, 1200, 1, 9000, 60), bar(232 * jit(r), r, 0.7, 1900, ratios=DISC) + (0.7,)), STEEL, (150, 55, 0.018, 0.05), ((0, 0.0004, 1), (0.07, 0.0005, 0.4)), 0.7, 3.5); e = curve(d, (0, 0), (0.015, 1), (0.9, 0.85), (d, 0)); f = (2300 + 900 * np.minimum(u * 2, 1)) * jit(r, 0.06) * (1 + 0.02 * wander(d, 18, r)); scr = unit(svf(white(d, r), f, 16, 'bp')) + 0.6 * unit(svf(white(d, r), f * 1.52, 18, 'bp')); jet = unit(svf(hp(white(d, r), 500), 7000 - 3000 * u, 0.7)); fl = roar(r, d, 70, 1900, -0.4, 0.55, (9, 40))
    return finish(space(mix((crk, 1), (norm(scr * e, 0), 0.26), (norm(jet * e, 0), 0.36), (norm(fl * e, 0), 0.45, 0.03)), flats(1.3, 121 + i, 1, 1.5, 1, 1), 0.14, 80), 1.5, end=-46, fade=0.3)
def _(r, i):
    """The conversation you want to have: seam lets go, vapour goes up, tank skids off across the deck."""
    d = 3.0; x = punch(boom(r, 1.4, (125 * jit(r), 36, 0.045, 0.18, 1.0), [(48, 0.8, 1), (120, 0.75, 2), (320, 0.6, 2), (900, 0.4, 1), (2600, 0.24, 0), (7000, 0.13, -3)], 0.009), BANG, 0.12, 4.8); shell = norm(ring(hitpulse(N(1.6), 0, 0.0005), bar(232 * jit(r), r, 1.1, 1900, ratios=DISC)), 0); ball = whoomp(r, 2.2, 0.16, 1700, 0.42) * (0.75 + 0.25 * np.clip(lnoise(2.2, band(7, 30), r), -1.5, 1.5) / 1.5)
    return finish(space(mix((x, 1), (shell, 0.30, 0.004), (ball, 0.85, 0.05), (scrape(r, 0.9, 300, 4200, curve(0.9, (0, 0), (0.05, 1), (0.9, 0)), 40, plate(1.6, 0.8, 0.005, r, 0.4, 900)), 0.18, 0.75), (clatter(r, 1.8, 9, (350, 3200), (0.05, 0.4)), 0.17, 0.3), (sizzle(r, 1.7, curve(1.7, (0, 0), (0.25, 1), (1.7, 0))), 0.07, 0.2), dur=d), flats(2.4, 121 + i, 1.1, 2.4, 1, 1), 0.24, 40), 1.4, end=-48, fade=0.6)
@sfx('stoker_die', 2, q=4)
def _(r, i): d = 1.5; sp = np.zeros(N(d)); [add(sp, whoomp(r, 0.3, 0.03, 1200, 0.05), t, g) for t, g in ((0, 1), (0.21, 0.7), (0.37, 0.8), (0.62, 0.5), (0.95, 0.35))]; return finish(space(mix((powerdown(r, 1.4, 120 * jit(r), 26, 0.4, 3.2), 0.5), (norm(sp, 0), 0.6), (air(r, 1.6, 0.5, 500, 8000), 0.26, 0.05), (collapse(r, 1.7, 12, (220, 2400), (0.08, 0.6), (100, 36), HUGE), 1.0, 0.72 + r.uniform(0, 0.06)), (sparks(r, 1.2, curve(1.2, (0, 500), (0.2, 120), (1.2, 10)), 2000, 9000), 0.15)), flats(1.7, 124, 1.1, 1.8, 1, 1), 0.18, 40), 1.5, end=-48, fade=0.4)

# ── Thumper: a mortar on three legs ──────────────────────────────────────────
@sfx('thumper_step', 5)
def _(r, i):
    """Three spiked feet, never quite together."""
    p, b = plate(1.8, 1.3, 0.010, r, 0.26, 620, 1, 6000, 36), box_modes(r, 92, 0.13); f = lambda v: foot(r, p, b, 0.0014, 0.34, (150 * jit(r, 0.1), 380, 8), 0.05, 0.04) * v; g = 0.055 * jit(r, 0.2); return finish(mix((f(0.7), 1), (f(1.0), 1, g), (f(0.55), 1, g * 2.3)), 1.6, end=-46)
@sfx('thumper_plant', 3, q=4)
def _(r, i):
    """Folds down, drives its spikes in, unlocks the hatch."""
    sp = blow(r, 0.9, join(plate(2.2, 1.6, 0.014, r, 0.5, 700, 1, 7000, 28), bar(310 * jit(r), r, 0.3, 2200, ratios=DISC[:8]) + (0.5,)), STEEL, (110, 42, 0.024, 0.07), ((0, 0.0005, 1), (0.045, 0.0005, 0.8), (0.10, 0.0006, 0.6)), 0.5, 3.5); return finish(space(mix((servo(r, 0.45, 240, 90, 11, 0.1, 0.2), 0.32), (sp, 1.0, 0.34), (air(r, 0.5, 0.12, 700, 8000), 0.28, 0.40), (clack(r, 890 * jit(r), 0.12, 0.0005, 160, 1.0, 0.2, 0.3, 4), 0.55, 0.80), (servo(r, 0.25, 160, 420, 9), 0.18, 0.72)), steelroom(0.6, 9), 0.12), 1.5, end=-46, fade=0.12)
@sfx('thumper_fire', 4, q=3)
def _(r, i):
    """Not a crack, a cough: a wide tube blowing its lid of air off."""
    k = jit(r); d = shot(r, 0.9, [(55, 0.55, 3), (125, 0.45, 4), (290, 0.28, 2), (700, 0.15, -1), (1800, 0.08, -6), (5000, 0.045, -11)], (0.15, 0.001), (150 * k, 46, 0.03, 0.11, 1.4), (1.0, 0.010), 2.6, 0.12); tube = modal(0.7, np.array([128, 262, 401, 545, 690]) * k, [1, 0.7, 0.45, 0.3, 0.2], [0.30, 0.22, 0.16, 0.12, 0.09], 0.4, drop=0.12, dropt=0.05); return finish(space(mix((d, 1), (norm(tube, 0), 0.55, 0.004), (clack(r, 540 * jit(r), 0.16, 0.0007, 120, 1.2, 0.1, 0.35, 4), 0.28, 0.09), (air(r, 0.6, 0.16, 500, 5000), 0.13, 0.03)), flats(1.8, 126 + i % 2, 1.1, 2.4, 1, 1), 0.24, 50), 1.7, end=-48, fade=0.4)
@sfx('thumper_incoming', 2)
def _(r, i):
    """The last second of a falling shell. Ends where the explosion starts."""
    d = 1.0; u = T(d) / d; f = (2050 - 1150 * u ** 1.3) * jit(r, 0.05) * (1 + 0.012 * np.sin(phase(np.full(N(d), 21.0)))); p = phase(f); w = np.sin(p) + 0.35 * np.sin(2.01 * p) + 0.15 * np.sin(3.02 * p); fl = svf(pink(d, r), f * 0.6, 1.4, 'bp') * (0.6 + 0.4 * np.sin(phase(np.full(N(d), 21.0)))); return finish(fades((w * 0.45 + unit(svf(white(d, r), f, 11, 'bp')) * 0.40 + unit(fl) * 0.55 * u) * (0.04 + 0.96 * u ** 2.1), 0.04, 0.012), 1.4, end=-70, fade=0.01)
@sfx('thumper_die', 2, q=4)
def _(r, i): return finish(space(mix((punch(boom(r, 0.9, (180 * jit(r), 55, 0.02, 0.08, 1), [(80, 0.45, 0), (220, 0.38, 1), (650, 0.26, 1), (2000, 0.15, 0), (6500, 0.08, -3)], 0.005), STEEL, 0.1, 3.5), 0.9), (norm(modal(0.9, np.array([121, 249, 382, 520]), [1, 0.7, 0.4, 0.3], [0.5, 0.35, 0.25, 0.2], 0.3), 0), 0.35, 0.02), (powerdown(r, 1.0, 210 * jit(r), 34, 0.28), 0.38, 0.05), (sparks(r, 0.9, curve(0.9, (0, 600), (0.2, 160), (0.9, 12)), 2100, 9500), 0.22), (collapse(r, 1.4, 9, (300, 2800), (0.05, 0.4)), 0.95, 0.42)), flats(1.5, 128, 1, 1.7, 1, 1), 0.18, 50), 1.5, end=-46, fade=0.3)

# ── Mender: small, busy, green ───────────────────────────────────────────────
@sfx('mender_loop', 1, loop=True, q=4)
def _(r, i):
    """Two little ducted fans and a hum that wavers like a sick refrigerator: softer and higher than a wasp, never threatening."""
    d = 3.0; x = np.zeros(N(d)); nz = lnoise(d, band(900, 8000, -0.2), r)
    for f, a in ((311.1, 1), (316.4, 0.9)): p = ptone(f * (1 + 0.007 * wander(d, 4, r, True))); x += a * sum(np.sin(p * k + r.uniform(0, 6)) * g for k, g in ((1, 1), (2, 0.45), (3, 0.28), (4, 0.12), (6, 0.06))) + a * 0.25 * nz * (0.5 + 0.5 * np.sin(p)) ** 2
    v = ptone(np.full(N(d), 5.0)); h = np.sin(ptone(740 * (1 + 0.02 * wander(d, 1, r, True))) + 1.6 * np.sin(v)) * (0.6 + 0.4 * np.sin(v + 1)); return unit(x) * 0.42 + h * 0.10 + unit(nz) * 0.10
@sfx('mender_beam_loop', 1, loop=True, q=4)
def _(r, i):
    """Welding heard through a bad transformer: a narrow second that beats, and drops of metal."""
    d = 2.0; n = N(d); a = sum(np.sin(ptone(np.full(n, 370.0)) * k + r.uniform(0, 6)) / k for k in (1, 2, 3, 5, 7)); b = sum(np.sin(ptone(np.full(n, 392.0)) * k + r.uniform(0, 6)) / k for k in (1, 2, 3, 5)); t = 0.62 + 0.38 * np.sin(ptone(np.full(n, 11.0))); return lsat((unit(a) + 0.8 * unit(b)) * 0.3 * t, 1.6) * 0.8 + unit(sparks(r, d, 260, 2400, 9500, True)) * 0.13 + unit(lsvf(lnoise(d, band(900, 9000), r), 3100 * 2 ** (0.2 * wander(d, 12, r, True)), 3, 'bp')) * t * 0.11 + unit(np.sin(ptone(np.full(n, 100.0))) + 0.6 * np.sin(ptone(np.full(n, 200.0)))) * 0.08
@sfx('mender_chirp', 5)
def _(r, i):
    """Two to four quick notes, always asking."""
    seq = [(0, 7), (0, 3, 10), (5, 0, 12), (0, 12), (7, 3, 0, 8)][i]; x = np.zeros(N(0.6)); t = 0.0
    for j, s in enumerate(seq): L = 0.075 if j < len(seq) - 1 else 0.13; u = T(L) / L; f = 880 * 2 ** (s / 12) * (1 + (0.10 if j == len(seq) - 1 else 0.02) * u ** 2); y = np.sin(phase(f) + 1.2 * np.sin(phase(f * 1.5))) + 0.3 * np.sin(phase(f * 2.01)); add(x, sat(y * 0.8, 1.6) * np.sin(np.pi * u ** 0.6) ** 0.7, t, 0.8 + 0.2 * (j == len(seq) - 1)); t += L + r.uniform(0.012, 0.03)
    m = plate(0.2, 0.15, 0.001, r, 0.05, 3000); return finish(space(mix((x, 0.8), (norm(ring(x, m), 0), 0.25), (servo(r, 0.3, 300, 900, 9), 0.07)), flats(0.6, 130, 0.9, 1.0, 1, 1), 0.12, 300), 1.2, end=-46)
@sfx('mender_die', 3)
def _(r, i): d = 0.55; u = T(d) / d; f = 1700 * np.exp(-2.4 * u) + 120; x = np.sin(phase(f) + 1.8 * np.sin(phase(f * 1.5))) * (1 - u) * (0.6 + 0.4 * np.sign(np.sin(phase(np.full(N(d), 27.0))))); pop = boom(r, 0.4, (300, 95, 0.012, 0.04, 1), [(150, 0.2, 0), (420, 0.16, 1), (1200, 0.11, 1), (3500, 0.07, 0), (9000, 0.045, -3)], 0.0025); return finish(space(mix((pop, 0.9), (x, 0.45, 0.01), (sparks(r, 0.7, curve(0.7, (0, 900), (0.15, 260), (0.7, 12)), 2300, 10000), 0.32), (clatter(r, 0.8, 5, (1800, 5600), (0.03, 0.11)), 0.35, 0.28)), flats(0.9, 131, 1, 1.3, 1, 1), 0.14, 100), 1.5, end=-46)
