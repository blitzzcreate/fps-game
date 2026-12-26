"""The convoy, its machinery, the raiders and Foreman's excavator. Loops are built periodic, so they have no seam to hide."""
from parts import *
from voicing import T_, STEEL, HUGE, BANG
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes

# ── Engines ──────────────────────────────────────────────────────────────────
def pistons(r, dur, rate_hz, cyl, uneven, tp, pipes, noise=0.35, wob=0.004, gas=(90, 900)):
    """Exhaust note: one pressure pulse per firing, every cylinder slightly different, heard through resonant pipes. Loops."""
    n = N(dur); p = ptone(rate_hz * (1 + wob * wander(dur, 3, r, True))) / (2 * np.pi); m = int(round(p[-1])); at = np.interp(np.arange(m), p, np.arange(n) / SR); g = 1 + r.uniform(-uneven, uneven, cyl); dt = r.normal(0, 0.04 / rate_hz, cyl); w = min(6 * tp, 0.9); k = friedlander(w, tp, 1.2); x = np.zeros(n); q = bp(white(w, r), *gas) * np.exp(-T(w) / tp / 1.4)
    for j in range(m): add(x, k * g[j % cyl], at[j] + dt[j % cyl] * 0.5, 1, True); add(x, np.roll(q, int(r.integers(0, 400))), at[j] + dt[j % cyl] * 0.5, noise * g[j % cyl], True)
    return unit(sum(res(x, f, q_, True) * a for f, q_, a in pipes) + 0.4 * lp(x, 1200, 2, True))
def whine(r, dur, f, depth=0.01, rate_=2.0, parts_=((1, 1), (2, 0.45), (3.0, 0.2))): p = ptone(f * (1 + depth * wander(dur, rate_, r, True))); return sum(np.sin(p * k) * a for k, a in parts_)
@sfx('engine_loop', 1, loop=True, q=3)
def _(r, i):
    d = 6.0; L = []
    for c in range(2):
        ex = pistons(rng('eng', c), d, 34, 12, 0.35, 0.008, ((46, 2.5, 1.0), (92, 3, 0.9), (171, 3, 0.7), (330, 3, 0.4), (610, 2, 0.22))); rum = lnoise(d, band(18, 90, -0.8), rng('rum', c)); mech = np.zeros(N(d)); m = bar(1250, r, 0.03, 4000)
        t = tuple(norm(ring(hitpulse(N(0.08), 0, 0.0004), m), 0) for _ in range(1))[0]; ga = r.uniform(0.2, 1, 12)
        for j, tt in enumerate(every(d, 1 / 34, r, 0.05)): add(mech, t, tt, ga[j % 12], True)
        tur = whine(rng('tur', c), d, 1180, 0.006, 1.2) + 0.5 * whine(rng('tur2', c), d, 2730, 0.008, 1.5); gas = lnoise(d, band(250, 2600, -0.6), rng('gas', c)) * (0.8 + 0.2 * wander(d, 2, r, True)); L.append(lsat(ex * 0.34 + unit(rum) * 0.34, 1.3) + unit(mech) * 0.030 + tur * 0.010 + gas * 0.05)
    return np.stack(L)
@sfx('tracks_loop', 1, loop=True, q=3)
def _(r, i):
    d = 5.2; L = []; m = join(bar(410, r, 0.10, 1800, ratios=DISC[:7]), bar(760, r, 0.08, 2500) + (0.7,)); hit = [norm(ring(hitpulse(N(0.2), 0, r.uniform(0.0006, 0.0014)), (m[0] * jit(r, 0.06), m[1] * r.uniform(0.3, 1.2, len(m[1])), m[2])), 0) for _ in range(12)]; thud = [thump(0.16, r.uniform(90, 120), r.uniform(44, 56), 0.018, 0.035, 1, 1.4, 0.004) for _ in range(6)]
    for c in range(2):
        x = np.zeros(N(d)); y = np.zeros(N(d)); sq = np.zeros(N(d))
        for j, t in enumerate(every(d, 0.052, r, 0.16)): add(x, hit[int(r.integers(12))], t, r.lognormal(-0.3, 0.45) * (1.5 if j % 5 == 0 else 1), True); add(y, thud[j % 6], t, r.uniform(0.6, 1.1), True)
        for t in every(d, 0.65, r, 0.1): s = bowed(np.full(N(0.18), 0.5), 220 * np.sin(np.pi * T(0.18) / 0.18), (np.array([640, 1130, 1820]) * jit(r, 0.05), np.array([1, 0.7, 0.4]), np.full(3, 0.1)), r, 3, 0.4); add(sq, norm(s, 0), t, r.uniform(0.2, 1), True)
        salt = unit(lsvf(lnoise(d, band(500, 9000, -0.3), r), 3800, 0.6)) * (0.7 + 0.3 * wander(d, 19.2, r, True)); cr = crunch(r, d, np.full(N(d), 2400.0), 900, 6000); L.append(unit(x) * 0.20 + unit(y) * 0.34 + unit(sq) * 0.022 + salt * 0.11 + unit(cr) * 0.09 + unit(lnoise(d, band(25, 160, -0.6), r)) * 0.16)
    return np.stack(L)
@sfx('wind_loop', 1, loop=True, q=3)
def _(r, i):
    d = 9.0; L = []; g = 0.62 + 0.38 * wander(d, 0.55, r, True)
    for c in range(2):
        a = lsvf(lnoise(d, band(40, 9000, -0.5), r), 520 * 2 ** (1.1 * (g - 0.6) * 2 + 0.35 * wander(d, 1.6, r, True)), 0.7); b = lsvf(lnoise(d, band(500, 6000), r), 1500 * 2 ** (0.8 * wander(d, 1.1, r, True)), 1.6, 'bp'); wh = lsvf(lnoise(d, band(300, 2500), r), 690 * 2 ** (0.25 * wander(d, 0.8, r, True)), 22, 'bp') * np.maximum(0, wander(d, 0.7, r, True)); buf = 0.7 + 0.3 * np.clip(lnoise(d, band(3, 14), r), -1.6, 1.6) / 1.6; L.append((unit(a) * buf * 0.55 + unit(b) * 0.17 + unit(wh) * 0.07) * g)
    return np.stack(L)
@sfx('outrider_loop', 1, loop=True, q=4)
def _(r, i):
    d = 4.0; ex = pistons(r, d, 71, 8, 0.3, 0.0042, ((74, 2.5, 1), (148, 3, 0.9), (290, 3, 0.7), (540, 3, 0.45), (980, 2.5, 0.25)), 0.5, 0.012, (150, 2400)); tk = np.zeros(N(d)); m = bar(620, r, 0.06, 2500, ratios=DISC[:7]); h = [norm(ring(hitpulse(N(0.12), 0, 0.0007), (m[0] * jit(r, 0.08), m[1], m[2])), 0) for _ in range(9)]
    for t in every(d, 0.0333, r, 0.2): add(tk, h[int(r.integers(9))], t, r.lognormal(-0.3, 0.5), True)
    tur = whine(r, d, 1960, 0.02, 1.5); salt = lnoise(d, band(700, 7000, -0.3), r) * (0.7 + 0.3 * wander(d, 12, r, True)); return lsat(ex * 0.42, 1.4) + unit(tk) * 0.11 + tur * 0.018 + unit(salt) * 0.09 + unit(lnoise(d, band(30, 180, -0.6), r)) * 0.13
@sfx('raider_loop', 1, loop=True, q=4)
def _(r, i): d = 2.4; ex = pistons(r, d, 118, 6, 0.45, 0.0026, ((118, 2, 1), (240, 3, 1), (470, 3, 0.8), (890, 3, 0.55), (1700, 2.5, 0.3)), 0.6, 0.02, (200, 4000)); return lsat(ex * 0.6, 2.2) * 0.6 + whine(r, d, 2650, 0.03, 2) * 0.03 + unit(lnoise(d, band(900, 8000, -0.2), r)) * 0.10 + unit(lnoise(d, band(40, 160, -0.5), r)) * 0.10

@sfx('skiff_loop', 1, loop=True, q=4)
def _(r, i):
    """Lark's hover skiff: two ducted fans, slightly out of tune, and a small turbine."""
    d = 3.0; x = np.zeros(N(d)); nz = lnoise(d, band(250, 9000, -0.2), r)
    for f, a in ((96, 1), (98.7, 0.95)): p = ptone(f * (1 + 0.006 * wander(d, 2, r, True))); x += a * sum(np.sin(p * k + r.uniform(0, 6)) * g for k, g in ((1, 1), (2, 0.9), (3, 0.7), (4, 0.5), (5, 0.4), (7, 0.25), (9, 0.15))); x += a * 0.8 * nz * (0.5 + 0.5 * np.sin(p * 1)) ** 2
    return unit(x) * 0.5 + unit(nz) * 0.28 + whine(r, d, 3120, 0.008, 1.5) * 0.045 + whine(r, d, 1410, 0.01, 1.2) * 0.05
@sfx('brake_loop', 1, loop=True, q=4)
def _(r, i):
    """Thousands of tonnes against the brakes: several squeals that wander in and out over a grinding bed."""
    d = 6.0; b = np.zeros(N(d))
    for f, q in ((742, 40), (1118, 50), (1530, 46), (2290, 60), (3080, 60)): w = np.maximum(0, wander(d, 0.9, r, True)) ** 0.7; p = ptone(f * (1 + 0.012 * wander(d, 2.5, r, True))); b += w * (0.6 * np.sin(p + 1.2 * np.sin(p * 0.5)) + 0.5 * unit(lsvf(lnoise(d, band(300, 6000), r), f, q, 'bp'))) * (900 / f) ** 0.6
    g = lring(lnoise(d, band(120, 3000, -0.3), r) * np.abs(wander(d, 34, r, True)), plate(3, 1.5, 0.02, r, 0.4, 700, 1, 5000, 60)); return unit(b) * 0.42 + unit(g) * 0.34 + unit(lnoise(d, band(30, 200, -0.6), r)) * 0.22 + unit(lnoise(d, band(900, 9000), r)) * 0.05

# ── Small machines standing around on the cars ───────────────────────────────
@sfx('generator_loop', 1, loop=True)
def _(r, i): d = 2.0; ex = pistons(r, d, 46, 2, 0.25, 0.0036, ((92, 2.5, 1), (184, 3, 0.9), (390, 3, 0.7), (810, 3, 0.45), (1500, 2.5, 0.2)), 0.55, 0.008, (200, 3500)); tk = np.zeros(N(d)); [add(tk, clack(r, 2100 * jit(r, 0.1), 0.025, 0.0002, 420, 0.3, 0.1, 0.06), t, r.uniform(0.3, 1), True) for t in every(d, 1 / 23, r, 0.04)]; return lsat(ex * 0.5, 1.4) + unit(tk) * 0.10 + whine(r, d, 640, 0.01, 2) * 0.03 + unit(lnoise(d, band(700, 5000), r)) * 0.07
@sfx('pump_loop', 1, loop=True)
def _(r, i):
    """A brine pump: thud, suck, valve, twice a cycle."""
    d = 2.4; x = np.zeros(N(d)); m = bar(265, r, 0.12, 1500, ratios=DISC[:7])
    for t in every(d, 0.6, r, 0.01): add(x, norm(ring(hitpulse(N(0.35), 0, 0.0012), m), 0), t, 0.8, True); add(x, thump(0.25, 105, 58, 0.02, 0.05), t, 0.9, True); add(x, norm(svf(pink(0.34, r), 420 + 900 * np.sin(np.pi * T(0.34) / 0.34), 2.0, 'bp') * np.sin(np.pi * T(0.34) / 0.34) ** 1.5, 0), t + 0.13, 0.55, True); add(x, clack(r, 1250 * jit(r, 0.05), 0.04, 0.0004, 240, 0.6, 0.1, 0.12), t + 0.33, 0.35, True)
    return unit(x) * 0.5 + whine(r, d, 148, 0.004, 1, ((1, 1), (2, 0.6), (3, 0.35), (6, 0.15))) * 0.16 + unit(lnoise(d, band(150, 1800, -0.4), r)) * 0.12
@sfx('hum_loop', 1, loop=True)
def _(r, i): d = 2.0; h = sum(np.sin(ptone(np.full(N(d), 100.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, 0.8), (3, 0.6), (4, 0.25), (5, 0.35), (6, 0.2), (7, 0.22), (9, 0.12), (11, 0.10), (13, 0.06))); return lsat(h * 0.4 * (1 + 0.08 * wander(d, 3, r, True)), 1.6) + unit(sparks(r, d, 14, 1800, 7000, True)) * 0.05 + unit(lnoise(d, band(300, 3000), r)) * 0.03
@sfx('rattle_loop', 1, loop=True)
def _(r, i):
    """Lashing chains and a loose tarpaulin working in the wind."""
    d = 6.0; x = np.zeros(N(d)); g = np.maximum(0.12, wander(d, 1.4, r, True))
    for t in np.sort(r.uniform(0, d, 70)): add(x, norm(ring(hitpulse(N(0.18), 0, r.uniform(0.0002, 0.0006)), bar(r.uniform(1500, 3400), r, 0.06, 5000)), 0), t, r.lognormal(-1, 0.6) * g[min(N(d) - 1, int(t * SR))], True)
    fl = np.zeros(N(d)); [add(fl, burst(r, 0.12, [(90, 0.08, 0), (260, 0.06, 1), (800, 0.04, -2), (2500, 0.025, -8)], 0.003), t, r.uniform(0.3, 1) * g[min(N(d) - 1, int(t * SR))], True) for t in np.sort(r.uniform(0, d, 34))]; return unit(x) * 0.5 + unit(fl) * 0.45

# ── Couplings, structure, steam, doors ───────────────────────────────────────
def slab(r, w=2.4, h=2.0, t=0.012, ringt=0.8, f=None, dur=1.4, pulses=((0, 0.0016, 1), (0.05, 0.002, 0.4))): f_ = sum(hitpulse(N(dur), a, b, c) for a, b, c in pulses); return norm(ring(f_, plate(w, h, t, r, ringt, 420, 0.95, 5500, 24, keep=190)), 0)
@sfx('coupler_clank', 6)
def _(r, i): g = r.uniform(0.045, 0.1); p = join(plate(1.6, 1.0, 0.03, r, 0.6, 900, 0.95, 7000, 40, keep=120, tilt=0.2), bar(287 * jit(r, 0.12), r, 0.55, 1800, ratios=DISC[:8]) + (0.8,)); h = blow(r, 1.2, p, STEEL, (110, 46, 0.022, 0.06), ((0, 0.0005, 0.5), (g, 0.0005, 1), (g + 0.12, 0.0006, 0.22)), 0.45, 3.5); return finish(space(mix((h, 1), (clatter(r, 0.6, 4, (900, 3000), (0.04, 0.2)), 0.08, g)), steelroom(0.7, 4), 0.14), 1.3, end=-46, fade=0.15)
def groan(r, dur, rate_, modes, press=None, grit=0.25):
    """Stick-slip creak: a catch-and-release pulse train of drifting rate rung through big slow steel."""
    n = N(dur); f = A(np.broadcast_to(rate_, n)) * (1 + 0.10 * wander(dur, 9, r)); p = np.cumsum(f) / SR; k = np.nonzero(np.diff(np.floor(p)) > 0)[0]; x = np.zeros(n); x[k] = r.lognormal(0, 0.45, len(k)); x = lp(x, 2600) + grit * 0.1 * bp(white(dur, r), 200, 3000) * (p % 1) ** 2; e = np.sin(np.pi * np.arange(n) / n) ** 0.6 if press is None else press; return norm(ring(x * e, modes, 1.2), 0)
def lattice(r, f=70, n=16, t=1.1): a = f * np.cumprod(np.concatenate([[1], r.uniform(1.12, 1.42, n - 1)])); return a, (a / f) ** -0.35 * r.uniform(0.4, 1, n), t / (1 + (a / 700)) * r.uniform(0.7, 1.3, n)
@sfx('metal_groan', 6, q=4)
def _(r, i): d = r.uniform(1.6, 2.8); a, b = r.uniform(22, 38), r.uniform(45, 85); u = T(d) / d; x = groan(r, d, a + (b - a) * np.sin(np.pi * u ** r.uniform(0.6, 1.3)), lattice(r, r.uniform(64, 96))); return finish(space(fades(x, 0.05, 0.3), flats(1.8, 80, 1, 1.8, 1, 1), 0.25), 1.3, end=-46, fade=0.4)
@sfx('sever_blast', 1, q=3)
def _(r, i):
    d = 6.5; y = np.zeros(N(d)); b = [(45, 0.9, 1), (110, 0.8, 2), (280, 0.6, 2), (800, 0.42, 1), (2300, 0.27, 1), (6500, 0.16, -1), (13000, 0.09, -5)]; [add(y, punch(boom(r, 1.8, (140 * jit(r), 38, 0.04, 0.2, 1.0), b, 0.009, 3.2), BANG, 0.12, 4.5), t, g) for t, g in ((0, 0.75), (0.12, 0.65), (0.30, 1.0))]; tear = norm(ring(bp(white(2.4, r), 80, 3000) * np.abs(wander(2.4, 45, r)) ** 3 * curve(2.4, (0, 0), (0.2, 1), (2.4, 0)), plate(5, 3, 0.02, r, 1.8, 330, 0.9, 3200, 24, keep=200, tilt=0.2)), 0); gr = groan(r, 3.2, 30 + 40 * np.sin(np.pi * T(3.2) / 3.2), lattice(r, 58, 18, 1.6)); cab = norm(ring(hitpulse(N(1.5), 0, 0.0004), bar(148, r, 1.2, 2500, ratios=np.arange(1, 14) * 1.0, tilt=-0.3)), 0)
    return finish(space(mix((y, 1), (tear, 0.35, 0.35), (air(r, 2.4, 0.7, 500, 8500, 0.01), 0.16, 0.33), (cab, 0.18, 0.32), (gr, 0.32, 1.5), (clatter(r, 3.0, 20, (250, 3000), (0.1, 0.8)), 0.12, 0.6), dur=d), flats(4.0, 81, 1.2, 3.2, 1.1), 0.26, 35), 1.25, end=-50, fade=1.2)
@sfx('steam_vent', 4, q=4)
def _(r, i): d = 1.7; e = curve(d, (0, 0), (0.012, 1), (0.25, 0.85), (0.7, 0.35), (d, 0)); h = svf(hp(white(d, r), 900), 9500 * (0.45 + 0.55 * e), 0.6) * e; ro = svf(pink(d, r), 520 + 500 * e, 1.4, 'bp') * e; w = svf(white(d, r), 2850 * jit(r, 0.1) * (0.9 + 0.1 * e), 28, 'bp') * e; return finish(mix((clack(r, 1000 * jit(r), 0.08, 0.0006, 170, 1, 0.2, 0.2), 0.5), (unit(h), 0.20), (unit(ro), 0.17), (unit(w), 0.03), (thump(0.2, 130, 60, 0.02, 0.05), 0.5)), 1.4, end=-46, fade=0.3)
@sfx('steam_loop', 1, loop=True, q=4)
def _(r, i): d = 3.0; return unit(lnoise(d, band(1100, 12000), r)) * (0.85 + 0.15 * wander(d, 8, r, True)) + 0.6 * unit(lsvf(lnoise(d, band(150, 3000, -0.4), r), 600 * 2 ** (0.3 * wander(d, 4, r, True)), 1.3, 'bp')) + 0.12 * unit(lsvf(lnoise(d, band(900, 6000), r), 2700 * 2 ** (0.06 * wander(d, 5, r, True)), 26, 'bp'))
@sfx('alarm_loop', 1, loop=True)
def _(r, i):
    d = 2.4; x = np.zeros(N(d)); on = 0.74
    for k in (0, 1): f = np.full(N(on), 277.0) * (1 + 0.06 * (1 - np.exp(-T(on) / 0.03)) - 0.06); y = pulse(f, width=0.22) + 0.8 * pulse(f * 1.498, width=0.3) + 0.4 * pulse(f * 0.5, width=0.4); y = lsat(y * 0.6, 3.0) * curve(on, (0, 0), (0.02, 1), (on - 0.05, 0.95), (on, 0)); add(x, y, 0.02 + k * 1.2, 1, True)
    x = peak(peak(lp(hp(x, 380, 3, True), 4200, 3, True), 1250, 7, 2.5, True), 2600, 5, 2, True); e = np.zeros(N(0.9)); e[0] = 1; e[N(0.11)] = 0.32; e[N(0.23)] = 0.2; e[N(0.41)] = 0.12; e[N(0.7)] = 0.06; return cconv(x, lp(e, 3500, 1))
@sfx('door_move', 2, q=4)
def _(r, i):
    d = 2.6; e = curve(d, (0, 0), (0.12, 1), (d - 0.15, 1), (d, 0)); m = servo(r, d, 40, 96, 13, 0.08, 0.06, 1.2, 0.015); rail = np.zeros(N(d)); t = 0.1
    while t < d - 0.12: add(rail, norm(ring(hitpulse(N(0.25), 0, r.uniform(0.0005, 0.0012)), bar(480 * jit(r, 0.2), r, 0.10, 2200, ratios=DISC[:7])), 0), t, r.uniform(0.25, 0.9)); t += 0.082 * jit(r, 0.1)
    sc = scrape(r, d, 250, 4200, e, 40, plate(3, 2.5, 0.01, r, 0.3, 600, 1, 5000, 40)); return finish(space(mix((clack(r, 420, 0.2, 0.0009, 90, 1.4, 0.1, 0.4, 4), 0.8), (m * e, 0.32), (rail, 0.40), (sc, 0.42), (groan(r, 1.2, 45 + 20 * T(1.2), lattice(r, 110, 12, 0.6)), 0.14, 0.5), dur=d), steelroom(0.6, 5), 0.10), 1.5, end=-50, fade=0.12)
@sfx('door_slam', 3, q=4)
def _(r, i): p = join(plate(3.4, 2.7, 0.02, r, 1.2, 600, 0.95, 6000, 24, keep=190, tilt=0.15), bar(196 * jit(r), r, 0.7, 1500, ratios=DISC[:8]) + (0.5,)); h = blow(r, 1.8, p, BANG, (105, 34, 0.035, 0.14), ((0, 0.0006, 1), (0.07, 0.0008, 0.35)), 0.6, 4.5); return finish(space(mix((h, 1), (clack(r, 360, 0.3, 0.0008, 80, 1.2, 0.3, 0.5, 4), 0.25, 0.10), (clatter(r, 0.8, 4, (700, 2600), (0.05, 0.25)), 0.07, 0.06), (air(r, 0.6, 0.12, 500, 5000), 0.10, 0.02)), flats(1.6, 82, 1.1, 1.5, 1, 1), 0.2, 40), 1.4, end=-48, fade=0.3)
@sfx('gantry_loop', 1, loop=True, q=4)
def _(r, i):
    d = 4.0; mt = whine(r, d, 86, 0.02, 2, ((1, 1), (2, 0.8), (3, 0.5), (4, 0.35), (6, 0.2), (11, 0.22), (22, 0.08))); w = np.zeros(N(d)); m = bar(240, r, 0.14, 1200, ratios=DISC[:7])
    for t in every(d, 0.25, r, 0.2): add(w, norm(ring(hitpulse(N(0.3), 0, 0.0016), m), 0), t, r.uniform(0.3, 1), True)
    rl = unit(lnoise(d, band(60, 700, -0.6), r)) * (0.75 + 0.25 * wander(d, 6, r, True)); sq = lsvf(lnoise(d, band(800, 3000), r), 1480 * 2 ** (0.1 * wander(d, 2, r, True)), 30, 'bp') * np.maximum(0, wander(d, 1.2, r, True)); ch = np.zeros(N(d)); [add(ch, norm(ring(hitpulse(N(0.1), 0, 0.0003), bar(1900 * jit(r, 0.2), r, 0.05, 5000)), 0), t, r.uniform(0.1, 0.8), True) for t in every(d, 0.0833, r, 0.3)]; return unit(mt) * 0.30 + unit(w) * 0.2 + rl * 0.34 + unit(sq) * 0.03 + unit(ch) * 0.07
@sfx('gantry_hit', 3, q=4)
def _(r, i): p = join(plate(4.4, 2.4, 0.010, r, 1.6, 600, 0.95, 6000, 24, keep=200, tilt=0.15), bar(158 * jit(r), r, 0.9, 1100, ratios=DISC[:9]) + (0.6,)); h = blow(r, 2.2, p, HUGE, (98, 31, 0.045, 0.18), ((0, 0.0007, 1), (0.09, 0.0008, 0.5), (0.24, 0.0009, 0.2)), 0.65, 5.0); return finish(space(mix((h, 1), (clatter(r, 1.4, 8, (300, 2400), (0.1, 0.5)), 0.11, 0.08), (groan(r, 1.0, 40, lattice(r, 75, 12)), 0.16, 0.3)), flats(2.2, 83, 1.1, 1.8, 1, 1), 0.2, 35), 1.5, end=-48, fade=0.5)
def horns(r, dur, freqs, drive=2.5, growl=0.0, bend=0.03, bright=2600, rel=0.18):
    """Air horns: reeds that speak a little flat, lock on, then sag as the pressure drops."""
    t = T(dur); e = curve(dur, (0, 0), (0.05, 0.7), (0.16, 1), (dur - rel, 0.92), (dur, 0)); L = []
    for c in range(2):
        x = np.zeros(N(dur))
        for f in freqs: on = r.uniform(0, 0.05); g = f * (1 - bend * np.exp(-np.maximum(t - on, 0) / 0.05) - 0.02 * np.maximum(0, t - (dur - rel)) / rel) * (1 + 0.0025 * wander(dur, 7, r) + r.normal(0, 0.0015)); s = saw(g) + 0.35 * pulse(g, width=0.2) + 0.10 * white(dur, r); x += svf(s, np.minimum(g * 3.2, 5000), 1.2) + 0.35 * svf(s, bright, 2.2, 'bp')
        if growl: x *= 1 - growl * (0.5 + 0.5 * np.sin(phase(np.full(N(dur), 29.0) * (1 + 0.05 * wander(dur, 5, r)))))
        L.append(sat(norm(x * e, 0), drive))
    return np.stack(L)
@sfx('horn', 2, q=3)
def _(r, i): return finish(space(horns(r, 2.6 + 0.8 * i, np.array([311.1, 370, 415.3, 493.9, 622.3]) * 0.5, 2.4), flats(4.5, 84, 1.5, 4.5, 1.2), 0.34, 80), 1.1, end=-50, fade=1.0)

# ── Turret mechanics and raiders ─────────────────────────────────────────────
@sfx('turret_mount', 2, q=4)
def _(r, i): return finish(mix((clack(r, 520 * jit(r), 0.16, 0.0008, 105, 1.3, 0.2, 0.35, 4), 0.9), (servo(r, 0.75, 70, 260, 13, 0.25, 0.2), 0.34, 0.10), (clack(r, 760 * jit(r), 0.14, 0.0005, 130, 1.1, 0.3, 0.3, 4), 0.95, 0.80), (thump(0.25, 110, 48, 0.02, 0.05), 0.8, 0.80), (sine(120 + 340 * (1 - np.exp(-T(0.7) / 0.2))) * curve(0.7, (0, 0), (0.1, 1), (0.7, 0)), 0.10, 0.85), (clack(r, 2300, 0.05, 0.0002, 300, 0.4, 0.2, 0.12), 0.4, 0.93)), 1.5, end=-48)
@sfx('turret_dismount', 2)
def _(r, i): return finish(mix((clack(r, 700 * jit(r), 0.12, 0.0006, 120, 1.2, 0.2, 0.3, 4), 0.9), (servo(r, 0.45, 60, 190, 13, 0.15, 0.5), 0.3, 0.05), (air(r, 0.45, 0.1, 900, 7000), 0.3, 0.02), (clack(r, 460, 0.14, 0.0009, 95, 1.4, 0.1, 0.3, 4), 0.7, 0.42)), 1.4, end=-48)
@sfx('battery_slide_loop', 1, loop=True, q=4)
def _(r, i):
    d = 2.0; mt = whine(r, d, 212, 0.012, 3, ((1, 1), (2, 0.7), (3, 0.45), (7, 0.3), (14, 0.12))); rl = np.zeros(N(d)); m = bar(330, r, 0.09, 1600, ratios=DISC[:7]); [add(rl, norm(ring(hitpulse(N(0.2), 0, 0.001), m), 0), t, r.uniform(0.3, 1), True) for t in every(d, 0.0909, r, 0.25)]; return unit(mt) * 0.30 + unit(rl) * 0.26 + unit(lnoise(d, band(90, 900, -0.5), r)) * 0.32 + unit(lring(lnoise(d, band(700, 6000), r) * (0.4 + 0.6 * np.abs(wander(d, 30, r, True))), plate(1.5, 0.6, 0.01, r, 0.12, 1500, 1, 7000, 100))) * 0.10
@sfx('harpoon_reel_loop', 1, loop=True, q=4)
def _(r, i):
    d = 2.0; mt = whine(r, d, 98, 0.02, 3, ((1, 1), (2, 0.9), (3, 0.6), (5, 0.35), (9, 0.3), (18, 0.12))); rt = np.zeros(N(d)); [add(rt, clack(r, 880 * jit(r, 0.05), 0.05, 0.0004, 160, 0.9, 0.2, 0.12), t, r.uniform(0.6, 1), True) for t in every(d, 0.0625, r, 0.05)]; cab = lring(lnoise(d, band(300, 5000), r) * np.abs(wander(d, 40, r, True)) ** 2, bar(180, r, 0.3, 2500, ratios=np.arange(1, 16) * 1.0, tilt=-0.2)); gr = lap(lambda v: v, cconv(fit(groan(r, 1.6, np.full(N(1.6), 44.0), lattice(r, 88, 14, 0.7)), N(d)), np.eye(1, 8)[0])); return lsat(unit(mt) * 0.36, 1.5) + unit(rt) * 0.26 + unit(cab) * 0.14 + unit(gr) * 0.12
@sfx('raider_die', 3, q=4)
def _(r, i): x = punch(boom(r, 1.5, (135 * jit(r), 42, 0.04, 0.16, 1.0), [(50, 0.8, 0), (120, 0.7, 2), (320, 0.55, 2), (900, 0.38, 1), (2500, 0.24, 0), (7000, 0.13, -3)], 0.008), BANG, 0.12, 4.5); s = svf(saw(40 + 260 * np.exp(-T(1.3) / 0.35)), 2200 * np.exp(-T(1.3) / 0.4) + 200, 1.2) * dec(1.3, 0.4, 0.02); h = blow(r, 1.2, plate(2.6, 1.4, 0.004, r, 0.6, 900, 0.95, 7000, 30, keep=160, tilt=0.2), STEEL, (110, 50, 0.02, 0.05), ((0, 0.0005, 1), (0.13, 0.0006, 0.6), (0.34, 0.0007, 0.35)), 0.4, 3); return finish(space(mix((x, 1), (norm(s, 0), 0.16, 0.05), (h, 0.42, 0.2), (clatter(r, 1.8, 14, (300, 3200), (0.06, 0.4)), 0.18, 0.2)), flats(2.4, 85 + i, 1.1, 2.6, 1, 1), 0.28, 40), 1.35, end=-48, fade=0.5)
# ── Foreman ──────────────────────────────────────────────────────────────────
def klaxon(r, dur, freqs, bite=1.0, growl=0.4, rel=0.5):
    """Diaphragm horns driven past their limit: hard-edged pulses through steel trumpets, a flutter from the failing valve, all of it clipping together."""
    t = T(dur); e = curve(dur, (0, 0), (0.03, 1), (0.10, 0.82), (0.30, 1), (dur - rel, 0.94), (dur, 0)); L = []; fl = 1 - growl * (0.5 + 0.5 * np.sin(phase(np.full(N(dur), 27.0) * (1 + 0.10 * wander(dur, 6, r))))) ** 1.5
    for c in range(2):
        x = np.zeros(N(dur))
        for k, f in enumerate(freqs):
            on = r.uniform(0, 0.07); g = f * (1 - 0.085 * np.exp(-np.maximum(t - on, 0) / 0.06) - 0.05 * np.clip((t - (dur - rel)) / rel, 0, 1) ** 2) * (1 + 0.003 * wander(dur, 8, r) + r.normal(0, 0.002)); w = pulse(g, width=0.14) + 0.55 * saw(g) + 0.06 * white(dur, r); w = w * np.clip((t - on) / 0.012, 0, 1)
            x += sum(svf(w, fr * r.uniform(0.96, 1.04), q, 'bp') * a for fr, q, a in ((max(260, f * 2), 1.2, 1.0), (560, 2.6, 0.9), (1180, 3.2, 1.0 * bite), (2350, 3.0, 0.9 * bite), (3700, 2.5, 0.45 * bite))) + 0.5 * lp(w, f * 2.5, 2)
        L.append(sat(sat(norm(x * e * fl, 0), 4.0, 0.15), 1.6))
    return np.stack(L)
@sfx('boss_horn', 2, q=3)
def _(r, i):
    """E, F, B flat and B at once: the whole of Foreman's motif in one breath."""
    d = 3.4 + 0.7 * i; f = np.array([82.4, 87.3, 116.5, 123.5, 164.8, 174.6]) * (1 if i == 0 else 0.891); h = klaxon(r, d, f); s = np.sin(phase(np.full(N(d), f[0] / 2))) * curve(d, (0, 0), (0.15, 1), (d - 0.4, 0.9), (d, 0)); x = match(h, (-9, -3, -1, 0, -1, -2, -6, -14, -26), 1.0, 0.9) ; x = x / np.abs(x).max() + 0.28 * s; blast_ = burst(r, 0.35, [(200, 0.2, 0), (700, 0.16, 0), (2500, 0.12, 0), (7000, 0.08, -4)], 0.004); return finish(space(mix((x, 1), (blast_, 0.25)), flats(6.0, 90, 1.7, 5.5, 1.4), 0.42, 60), 1.3, end=-50, fade=1.6)
@sfx('boss_loop', 1, loop=True, q=3)
def _(r, i):
    d = 8.0; n = N(d); ex = pistons(r, d, 22, 8, 0.5, 0.012, ((38, 2.5, 1), (77, 3, 0.8), (140, 3, 0.6), (290, 2, 0.3)), 0.4, 0.01, (60, 700)); wheel = np.zeros(n); ch = np.zeros(n)
    for j, t in enumerate(every(d, 0.5, r, 0.04)): add(wheel, slab(r, 2.2, 1.6, 0.012, 0.5, dur=0.9, pulses=((0, 0.004, 1),)), t, r.uniform(0.5, 1), True); add(wheel, norm(svf(pink(0.5, r), 300 + 500 * np.sin(np.pi * T(0.5) / 0.5), 1, 'bp') * np.sin(np.pi * T(0.5) / 0.5) ** 2, 0), t + 0.1, 0.9, True)
    m = bar(520, r, 0.09, 2200, ratios=DISC[:7]); hs = [norm(ring(hitpulse(N(0.15), 0, 0.0008), (m[0] * jit(r, 0.1), m[1], m[2])), 0) for _ in range(8)]; [add(ch, hs[int(r.integers(8))], t, r.uniform(0.3, 1), True) for t in every(d, 0.1, r, 0.25)]; gr = np.zeros(n); [add(gr, groan(r, 2.0, r.uniform(24, 34) + 26 * np.sin(np.pi * T(2.0) / 2.0), lattice(r, 48, 18, 1.8)), t, r.uniform(0.5, 1), True) for t in (0.7, 3.6, 6.1)]; hy = whine(r, d, 168, 0.05, 0.7, ((1, 1), (2, 0.6), (9, 0.35), (18, 0.1))) * (0.5 + 0.5 * wander(d, 0.6, r, True)); return lsat(ex * 0.36, 1.6) + unit(wheel) * 0.20 + unit(ch) * 0.07 + unit(gr) * 0.12 + unit(hy) * 0.05 + unit(lnoise(d, band(20, 100, -0.8), r)) * 0.20
@sfx('boss_servo', 5, q=4)
def _(r, i): d = r.uniform(1.2, 1.9); s = servo(r, d, 34, r.uniform(80, 130), 15, 0.2, 0.25, 1.3, 0.03); return finish(space(mix((s, 0.55), (groan(r, d * 0.9, 26 + 34 * np.sin(np.pi * T(d * 0.9) / (d * 0.9)), lattice(r, 62, 16, 1.0)), 0.5, 0.08), (air(r, 0.9, 0.22, 400, 6500, 0.02), 0.32, d * 0.82), (clack(r, 260, 0.35, 0.0014, 62, 1.5, 0.1, 0.6, 4), 0.55, d * 0.85)), flats(2.0, 91, 1, 2.6, 1, 1), 0.2, 40), 1.6, end=-46, fade=0.4)
@sfx('boss_slam', 3, q=3)
def _(r, i):
    d = 3.4; p = join(plate(9, 4, 0.02, r, 2.6, 500, 0.95, 5000, 24, keep=240, tilt=0.15), bar(88 * jit(r), r, 2.0, 700, ratios=DISC) + (0.5,)); h = blow(r, d, p, HUGE, (88, 27, 0.07, 0.36), ((0, 0.0009, 1), (0.08, 0.001, 0.5), (0.21, 0.001, 0.3)), 0.8, 6.0, 0.15, 0.5); w = burst(r, 1.6, [(60, 1.0, 1), (160, 0.8, 2), (450, 0.55, 0), (1300, 0.3, -3), (4000, 0.16, -8)], 0.004)
    return finish(space(mix((h, 1), (w, 0.35, 0.01), (clatter(r, 2.6, 16, (180, 2600), (0.1, 0.9)), 0.12, 0.12), (groan(r, 1.8, 48 - 14 * T(1.8), lattice(r, 52, 18, 1.8)), 0.17, 0.5)), flats(3.4, 92, 1.2, 3.0, 1.1, 1), 0.24, 28), 1.5, end=-50, fade=0.9)
@sfx('boss_saw_loop', 1, loop=True, q=4)
def _(r, i):
    d = 3.0; n = N(d); x = np.zeros(n); nz = lnoise(d, band(90, 5000, -0.45), r); tooth = 0.5 - 0.5 * np.cos(ptone(np.full(n, 12.0))); y = lsvf(nz * (0.25 + tooth ** 2), 380 + 1500 * tooth, 0.9); gr = lring(lnoise(d, band(120, 4000), r) * tooth ** 3 * (0.6 + 0.4 * wander(d, 25, r, True)), plate(4, 2.5, 0.02, r, 0.5, 500, 1, 4500, 40, keep=180)); mt = lsat(sum(np.sin(ptone(np.full(n, 48.0)) * k) / k for k in (1, 2, 3, 4, 5, 7)), 1.8)
    for t in every(d, 0.25, r, 0.05): add(x, slab(r, 1.2, 0.9, 0.014, 0.22, dur=0.4, pulses=((0, 0.0016, 1),)), t, r.uniform(0.5, 1), True)
    return unit(y) * 0.34 + unit(gr) * 0.26 + unit(mt) * 0.20 + unit(x) * 0.20 + unit(lnoise(d, band(22, 90, -0.6), r)) * 0.16
@sfx('boss_saw_hit', 4, q=4)
def _(r, i): d = 1.5; e = curve(d, (0, 1), (0.5, 0.75), (1.0, 0.3), (d, 0)); tooth = (0.5 - 0.5 * np.cos(phase(np.full(N(d), 26.0) * (1 - 0.3 * T(d) / d)))) ** 2; g = norm(ring(bp(white(d, r), 150, 7000) * (0.2 + tooth) * e, plate(3, 2, 0.012, r, 0.35, 900, 1, 9000, 50, keep=200, tilt=0.2)), 0); return finish(space(mix((g, 0.9), (slab(r, 3, 2, 0.014, 0.7, dur=1.2), 0.7), (thump(0.5, 130, 38, 0.03, 0.12), 1.0), (sparks(r, d, 900 * e + 1, 2500, 11000), 0.32), (clatter(r, 1.4, 9, (400, 3200), (0.05, 0.4)), 0.25, 0.1)), flats(1.6, 93, 1.1, 1.8, 1, 1), 0.15, 50), 2.0, end=-46, fade=0.3)
@sfx('boss_missile', 4, q=4)
def _(r, i): d = 1.7; e = curve(d, (0, 0), (0.012, 1), (0.25, 0.8), (d, 0)); h = svf(white(d, r), 6500 * np.exp(-T(d) / 0.7) + 500, 0.7) * e; ro = sat(svf(brown(d, r), 700 * np.exp(-T(d) / 0.8) + 120, 0.9) * e, 2.0); return finish(space(mix((boom(r, 0.6, (170 * jit(r), 55, 0.02, 0.07, 1), [(80, 0.35, 1), (220, 0.28, 2), (650, 0.2, 1), (2000, 0.12, 0), (6000, 0.07, -3)], 0.005), 0.8), (unit(h), 0.17), (unit(ro), 0.22), (clack(r, 620, 0.1, 0.0006, 130, 1, 0.2, 0.25), 0.3)), flats(1.8, 94 + i % 2, 1, 2.6, 1, 1), 0.22, 60), 1.5, end=-46, fade=0.5)
@sfx('missile_loop', 1, loop=True, q=4)
def _(r, i): d = 2.0; c = 0.75 + 0.25 * np.clip(lnoise(d, band(18, 70), r), -2, 2) / 2; return lsat(unit(lnoise(d, band(70, 1500, -0.5), r)) * c * 0.5, 1.8) + unit(lnoise(d, band(1500, 11000, -0.1), r)) * 0.16 * c + 0.05 * whine(r, d, 420, 0.03, 4)
@sfx('boss_cannon', 3, q=3)
def _(r, i): k = jit(r); d = shot(r, 2.0, [(38, 1.6, 4), (85, 1.3, 5), (200, 0.95, 3), (520, 0.6, 2), (1400, 0.35, 0), (4000, 0.19, -3), (10000, 0.09, -8)], (0.7, 0.0012), (130 * k, 27, 0.05, 0.34, 1.5), (1.1, 0.014), 3.4); return record(space(mix((d, 1), (slab(r, 4, 2.4, 0.03, 1.6, dur=2), 0.35, 0.01), (clack(r, 230, 0.5, 0.0014, 60, 1.6, 0.1, 0.9, 4), 0.35, 0.16), (air(r, 1.0, 0.25, 400, 5000), 0.14, 0.2)), flats(4.2, 96, 1.2, 4.0, 1.1), 0.30, 32), T_['boss_cannon'], (-20, 4, 0.006, 0.2), 1.9, -50, 1.0, 26, 0.2)
@sfx('boss_beam_charge', 1, q=4)
def _(r, i): d = 2.6; u = T(d) / d; f = 42 * (170 / 42) ** (u ** 1.4); p = phase(f); x = sat(sum(np.sin(p * k + r.uniform(0, 6)) / k ** 0.8 for k in range(1, 9)) * 0.4 * (1 + 4 * u), 1.0); fu = svf(brown(d, r), 150 + 2600 * u ** 2, 1.1) * (0.2 + 0.8 * u); w = np.sin(phase(280 * (2900 / 280) ** (u ** 1.8))); return finish(fades(mix((x * (0.25 + 0.75 * u), 0.6), (unit(fu), 0.22), (w * u ** 2, 0.12), (sparks(r, d, 5 + 500 * u ** 3, 1800, 9000), 0.25), (clack(r, 280, 0.4, 0.0012, 66, 1.5, 0.1, 0.7, 4), 0.5)), 0.003, 0.03), 1.5)
@sfx('boss_beam_loop', 1, loop=True, q=4)
def _(r, i): d = 2.0; n = N(d); p = ptone(np.full(n, 85.0)); fl = 0.8 + 0.2 * np.clip(lnoise(d, band(10, 50), r), -2, 2) / 2; x = lsat(sum(np.sin(p * k + r.uniform(0, 6)) / k ** 0.7 for k in range(1, 14)) * 0.5 * fl, 3.5); y = lsat(sum(np.sin(ptone(np.full(n, 86.5)) * k + r.uniform(0, 6)) / k ** 0.7 for k in range(1, 14)) * 0.5, 3); return unit(x) * 0.28 + unit(y) * 0.22 + unit(lsvf(lnoise(d, band(200, 9000, -0.2), r), 2400 * (1 + 0.4 * wander(d, 14, r, True)), 0.8)) * fl * 0.30 + unit(sparks(r, d, 700, 1800, 9000, True)) * 0.14 + 0.2 * np.sin(ptone(np.full(n, 42.5)))
@sfx('boss_hurt', 4, q=4)
def _(r, i): d = 1.2; u = T(d) / d; y = groan(r, d, (95 - 45 * u) * jit(r, 0.1), lattice(r, 82, 16, 0.8), np.exp(-T(d) / 0.35)); h = blow(r, 1.3, join(plate(3, 2, 0.02, r, 0.9, 800, 0.95, 7000, 30, keep=180, tilt=0.2), bar(172 * jit(r, 0.1), r, 0.7, 1400, ratios=DISC) + (0.6,)), (-5, -1, 0, -1, -3, -5, -8, -12, -20), (150, 52, 0.02, 0.06), ((0, 0.0004, 1),), 0.7, 4.5); return finish(space(mix((h, 1), (y, 0.36, 0.02), (sparks(r, 0.8, curve(0.8, (0, 700), (0.8, 20)), 2200, 10000), 0.14), (horns(r, 0.55, np.array([98, 103.8, 146.8]), 4, 0.5, 0.05, 1800, 0.35).mean(0), 0.24, 0.04)), flats(1.8, 97, 1.1, 2.2, 1, 1), 0.2, 45), 1.4, end=-46, fade=0.4)
@sfx('boss_armor_break', 2, q=3)
def _(r, i): sh = np.zeros(N(1.0)); [add(sh, clack(r, r.uniform(700, 1600), 0.12, 0.0002, 160, 0.8, 0.5, 0.25, 4), t, g) for t, g in zip(np.cumsum(r.uniform(0.02, 0.09, 8)), np.linspace(0.5, 1, 8))]; x = punch(boom(r, 1.4, (140, 38, 0.04, 0.16, 1.0), [(50, 0.7, 0), (130, 0.6, 2), (350, 0.5, 2), (1000, 0.35, 2), (3000, 0.22, 1), (8500, 0.12, -1)], 0.008), BANG, 0.12, 5); h = blow(r, 2.6, plate(5, 3, 0.014, r, 2.2, 600, 0.95, 6000, 26, keep=220, tilt=0.2), HUGE, (95, 32, 0.04, 0.16), ((0, 0.0006, 0.8), (0.42, 0.0008, 1.0), (0.85, 0.001, 0.4)), 0.5, 4.5); return finish(space(mix((x, 1), (sh, 0.35, 0.05), (h, 0.75, 0.12), (clatter(r, 2.4, 18, (200, 2800), (0.1, 0.8)), 0.18, 0.5)), flats(3.0, 98, 1.2, 2.8, 1.1), 0.24, 35), 1.4, end=-50, fade=0.8)
@sfx('boss_arm_rip', 1, q=3)
def _(r, i):
    """Three seconds of cable tension, the snap, then the arm landing."""
    d = 7.0; u = T(3.0) / 3.0; ten = match(groan(r, 3.0, 24 + 90 * u ** 2, lattice(r, 58, 20, 1.6), 0.2 + 0.8 * u), (-6, -1, 0, -2, -4, -7, -12, -20, -30), 0.5, 0.7); hi = groan(r, 2.4, 60 + 160 * (T(2.4) / 2.4) ** 2, lattice(r, 260, 14, 0.5), (T(2.4) / 2.4) ** 1.5); pops = np.zeros(N(3.2)); [add(pops, punch(boom(r, 0.4, (300, 90, 0.012, 0.03, 0.8), [(150, 0.2, 0), (500, 0.15, 1), (1600, 0.1, 1), (5000, 0.06, 0)], 0.002), STEEL, 0.05, 3), t, g) for t, g in ((1.2, 0.3), (1.75, 0.4), (2.2, 0.5), (2.45, 0.6), (2.65, 0.7), (2.8, 0.85))]
    snap = punch(boom(r, 2.4, (120, 32, 0.06, 0.3, 1.1), [(40, 1.3, 1), (100, 1.1, 2), (260, 0.85, 2), (750, 0.6, 1), (2200, 0.36, 1), (6500, 0.2, -1)], 0.012, 3.2), BANG, 0.15, 5); tear = norm(ring(bp(white(1.8, r), 90, 4000) * np.abs(wander(1.8, 40, r)) ** 2.5 * curve(1.8, (0, 1), (1.8, 0)), plate(7, 3, 0.02, r, 2.0, 340, 0.9, 4000, 24, keep=220, tilt=0.25)), 0); fall = blow(r, 2.6, plate(9, 4, 0.02, r, 2.4, 520, 0.95, 5000, 24, keep=240, tilt=0.15), HUGE, (80, 26, 0.07, 0.34), ((0, 0.0009, 1), (0.16, 0.001, 0.6), (0.5, 0.0012, 0.35)), 0.7, 6)
    return finish(space(mix((norm(ten, 0), 0.42), (hi, 0.2, 0.6), (pops, 0.5), (snap, 1.0, 3.0), (tear, 0.45, 3.02), (whoosh(r, 0.9, 200, 1400, 0.6), 0.25, 3.4), (fall, 1.0, 4.3), (clatter(r, 2.2, 18, (180, 2600), (0.1, 0.9)), 0.17, 4.45), dur=d), flats(3.8, 99, 1.2, 3.2, 1.1), 0.26, 32), 1.4, end=-50, fade=1.0)
@sfx('boss_core_open', 1, q=3)
def _(r, i):
    """Latches, slow doors, then the furnace catches."""
    d = 4.4; w = 1.75; f = np.maximum(0, T(d) - w); whoomp = np.exp(-((f - 0.16) / 0.30) ** 2) * (f > 0); roar = svf(brown(d, r) + 0.35 * pink(d, r), 160 + 2600 * whoomp + 420 * (f > 0), 0.9) * np.where(f > 0, np.minimum(f / 0.05, 1) * (0.5 + 0.5 * np.exp(-f / 0.6)), 0) * (1 + 0.25 * np.clip(bp(white(d, r), 6, 24) * 6, -1, 1)) * taper(N(d), 0.42); op = blow(r, 2.0, plate(5, 3, 0.03, r, 1.5, 600, 0.95, 5000, 26, keep=200, tilt=0.15), HUGE, (95, 30, 0.05, 0.2), ((0, 0.0008, 1), (0.11, 0.001, 0.4)), 0.5, 4.5); lk = blow(r, 0.8, plate(1.2, 0.8, 0.02, r, 0.5, 900, 1, 6000, 60), STEEL, (110, 50, 0.02, 0.05), ((0, 0.0006, 1), (0.09, 0.0007, 0.6)), 0.4, 3)
    return finish(space(mix((lk, 0.75), (servo(r, 1.6, 30, 88, 15, 0.15, 0.15, 1.3, 0.03), 0.28, 0.12), (groan(r, 1.5, 34 + 30 * T(1.5), lattice(r, 60, 18, 1.2)), 0.32, 0.2), (air(r, 1.4, 0.4, 400, 7500, 0.03), 0.16, 0.1), (op, 0.9, 1.68), (norm(roar, 0), 0.85), (thump(1.2, 80, 30, 0.08, 0.3), 0.6, 1.76), dur=d), flats(3.2, 100, 1.2, 3.0, 1.1), 0.22, 32), 1.5, end=-50, fade=0.9)
@sfx('boss_roar', 2, q=3)
def _(r, i): d = 3.4; u = T(d) / d; e = np.sin(np.pi * u ** 0.55) ** 0.7; g = groan(r, d, 38 + 52 * np.sin(np.pi * u ** 0.6), lattice(r, 54, 20, 1.2), e); h = klaxon(r, d, np.array([41.2, 43.65, 58.3, 61.7, 87.3]) * (1 + 0.03 * i) , 0.6, 0.6, 1.2).mean(0) * e; f = svf(brown(d, r), 200 + 1900 * e, 1.3, 'lp') * e; return finish(space(mix((g, 0.6), (norm(h, 0), 0.75), (norm(f, 0), 0.6), (norm(sine(34 + 10 * e) * e, 0), 0.5)), flats(4.4, 101, 1.4, 4.0, 1.2), 0.32, 32), 2.2, end=-50, fade=1.2)
@sfx('boss_die', 1, q=3)
def _(r, i):
    """Seven blasts running through it while the turbines sag, then eleven thousand rivets meet the salt."""
    d = 9.0; y = np.zeros(N(d)); b = [(50, 0.7, 0), (130, 0.65, 2), (360, 0.5, 2), (1000, 0.35, 1), (3000, 0.21, 0), (8500, 0.11, -3)]; [add(y, punch(boom(r, 1.4, (130 * jit(r), 38, 0.04, 0.16, 1.0), b, 0.008), BANG, 0.12, 4.5), t, g) for t, g in ((0, 0.85), (0.55, 0.5), (1.1, 0.6), (1.42, 0.5), (2.3, 0.7), (3.0, 0.6), (3.2, 0.85))]; f = 88 * np.exp(-T(5.5) / 2.0) + 16; pd = sat(svf(saw(f) + 0.7 * saw(f * 1.06) + 0.5 * saw(f * 1.5), 2400 * np.exp(-T(5.5) / 1.6) + 200, 1.4) * dec(5.5, 2.4, 0.05), 3.0); g1 = groan(r, 5.0, 70 * np.exp(-T(5.0) / 2.5) + 14, lattice(r, 50, 22, 2.0))
    fall = blow(r, 3.8, join(plate(10, 5, 0.022, r, 3.0, 480, 0.95, 5000, 22, keep=260, tilt=0.15), bar(74, r, 2.4, 600, ratios=DISC) + (0.5,)), HUGE, (75, 24, 0.09, 0.5), ((0, 0.001, 1), (0.2, 0.0012, 0.7), (0.55, 0.0012, 0.5), (1.0, 0.0014, 0.3)), 0.9, 6.0, 0.2, 0.5)
    return finish(space(mix((y, 0.85), (hp(norm(pd, 0), 45), 0.34, 0.1), (g1, 0.42, 0.4), (fall, 1.0, 5.0), (burst(r, 3.0, [(60, 1.8, 0), (170, 1.5, 1), (480, 1.0, -1), (1400, 0.6, -5), (4500, 0.35, -10)], 0.01), 0.4, 5.02), (clatter(r, 3.4, 26, (150, 2400), (0.15, 1.2)), 0.18, 5.1), (air(r, 3.5, 1.0, 300, 6000, 0.05), 0.12, 1.2), dur=d), flats(5.0, 102, 1.2, 4.2, 1.2), 0.28, 28), 1.4, end=-52, fade=1.5)
# ── Weather ──────────────────────────────────────────────────────────────────
@sfx('storm_loop', 1, loop=True, q=3)
def _(r, i):
    d = 10.0; g = 0.65 + 0.35 * wander(d, 0.5, r, True); L = []
    for c in range(2): a = lsvf(lnoise(d, band(30, 6000, -0.6), r), 420 * 2 ** (1.0 * (g - 0.6) * 2 + 0.4 * wander(d, 1.4, r, True)), 0.8); s = lnoise(d, band(2500, 12000), r) * (0.45 + 0.55 * np.abs(wander(d, 2.2, r, True))); h = lsvf(lnoise(d, band(150, 1500), r), 330 * 2 ** (0.5 * wander(d, 0.7, r, True)), 9, 'bp') * (0.4 + 0.6 * np.abs(wander(d, 0.9, r, True))); gr = sparks(r, d, 260, 3000, 11000, True); L.append((unit(a) * 0.62 + unit(h) * 0.20) * g + unit(s) * 0.10 * g + unit(gr) * 0.035 + unit(lnoise(d, band(18, 70, -0.6), r)) * 0.22)
    return np.stack(L)
@sfx('thunder', 4, q=3)
def _(r, i):
    d = 6.5; x = np.zeros((2, N(d))); t = 0.0; near = i % 2 == 0
    if near: add(x, stereo(boom(r, 1.6, (150, 40, 0.04, 0.2, 0.9), [(60, 1.0, 1), (160, 0.85, 2), (450, 0.6, 2), (1300, 0.4, 1), (4000, 0.24, 0), (10000, 0.12, -4)], 0.004, 2.6), r.uniform(-0.3, 0.3)), 0.0, 0.9)
    for k in range(26): t = r.exponential(1.1) + (0.05 if near else 0.12); b = burst(r, 1.1, [(35, 1.1, 3), (80, 0.9, 3), (190, 0.6, 1), (480, 0.35, -3), (1200, 0.18, -10)], r.uniform(0.01, 0.08)); add(x, stereo(lp(b, 900 * math.exp(-t / 1.6) + 160), r.uniform(-0.8, 0.8)), t, r.uniform(0.25, 0.8) * math.exp(-t / 2.4))
    rum = np.stack([svf(brown(d, r), 60 + 300 * np.exp(-T(d) / 1.8), 0.7) for _ in range(2)]) * curve(d, (0, 0), (0.25, 1), (2, 0.6), (d, 0)); return finish(x + norm(rum, 0) * 0.5, 1.5, end=-46, fade=2.0)
