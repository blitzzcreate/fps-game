"""The Terminus: a marshalling yard at dawn, its loose wagons, its points and live rail, and the two robots that work it.
Everything here is older and tidier than the trains: jointed rail, wooden wagons, mechanical bells, relays that click once and mean it."""
from parts import *
from sfx_guns import jit, boom
from sfx_foley import crunch, box_modes, cloth, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_char import whoomp, roar
from voicing import STEEL, HUGE, BANG

RAIL = np.array([1, 2.76, 5.40, 8.93, 13.3])
def railring(r, f=310, t=0.5, dur=0.8, w=0.0007): return norm(ring(hitpulse(N(dur), 0, w), bar(f, r, t, 2600, ratios=RAIL)), 0)
def plank(r, dur=0.3, f=190, t=0.07, w=0.0012):
    """Dry timber: low, short, a little hollow."""
    m = (np.array([1, 1.62, 2.31, 3.4, 4.7, 6.3]) * f * jit(r, 0.12), np.array([1, .8, .6, .5, .3, .2]), t / np.array([1, 1.2, 1.5, 1.9, 2.4, 3])); return norm(ring(hitpulse(N(dur), 0, w), m), 0) * 0.8 + bp(white(dur, r), 700, 4500) * dec(dur, 0.006) * 0.25
def splinter(r, dur, n, span):
    """Boards breaking: each one a tear of small cracks that ends in a snap."""
    x = np.zeros(N(dur))
    for t in np.sort(r.beta(1.0, 2.0, n)) * span:
        L = r.uniform(0.03, 0.12); c = crunch(r, L, curve(L, (0, 900), (L, 4500)), 700, 6000, 0.5); add(x, norm(c, 0), t, r.uniform(0.2, 0.7)); add(x, plank(r, 0.25, r.uniform(150, 420), 0.05, 0.0005), t + L * 0.9, r.uniform(0.4, 1))
    return norm(x, 0)
def gong(r, f, dur=1.6, t=1.4, hard=0.5):
    """The bar of a station gong under a felt hammer."""
    m = (f * np.array([1, 1.0016, 2.756, 5.404, 8.93]), np.array([1, .8, .30 * hard, .14 * hard, .05 * hard]), t * np.array([1, .95, .35, .15, .08])); return norm(ring(hitpulse(N(dur), 0, 0.0022 - 0.0014 * hard), m), 0)
def relaybox(r, f=1500, g=1.0): return clack(r, f * jit(r, 0.03), 0.025, 0.00022, 280, 0.6, 0.2, 0.09) * g
def joint(r, v=1.0):
    """One axle over one rail joint."""
    return mix((norm(ring(hitpulse(N(0.4), 0, 0.0010) + hitpulse(N(0.4), 0.011, 0.0008, 0.6), join(bar(268 * jit(r), r, 0.16, 1600, ratios=DISC[:8]), bar(905 * jit(r), r, 0.09, 3000) + (0.45,))), 0), 0.7), (thump(0.4, 105, 44, 0.02, 0.06), 0.8), (plank(r, 0.3, 160, 0.06), 0.35, 0.008)) * v
def arcing(r, dur, env, f=100):
    """Mains current through air: a buzz torn at a hundred a second, with the spit of it on top."""
    n = N(dur); g = np.abs(np.sin(phase(np.full(n, f / 2.0)))) ** 7; bz = svf(white(dur, r), 1700 + 1500 * wander(dur, 30, r), 1.0, 'bp') * g; lo = sat(sum(np.sin(phase(np.full(n, f * k * 1.0)) + r.uniform(0, 6)) / k ** 0.6 for k in range(1, 9)) * 0.5, 3); return norm((unit(bz) * 0.7 + unit(lo) * 0.5 + unit(sparks(r, dur, 700, 1800, 9000)) * 0.45) * env, 0)
def chainrun(r, dur, n, f=(700, 1900), t60=0.07, loop=False, at=None):
    """Heavy link chain: each link a dull, thick clink."""
    x = np.zeros(N(dur)); at = np.sort(r.uniform(0, dur if loop else max(0.01, dur - 0.13), n)) if at is None else at; [add(x, norm(ring(hitpulse(N(0.13), 0, 0.0005), bar(r.uniform(*f), r, t60, 3200, ratios=DISC[:6])), 0), t, r.lognormal(-0.6, 0.45), loop) for t in at]; return x
def pebbles(r, dur, n, span, lo=900, hi=3800):
    """Ballast the size of a fist, knocking together: duller and fewer than salt."""
    x = np.zeros(N(dur)); [add(x, modal(0.05, lo * (hi / lo) ** r.random() * np.array([1, 1.71, 2.6]), [1, .5, .25], [.016, .009, .005], 0.5) * r.choice([-1, 1]), min(t, dur - 0.05), r.lognormal(-0.9, 0.6)) for t in np.sort(r.beta(1.0, 2.2, n) * span)]; return norm(x, 0)

# ── Wagons ───────────────────────────────────────────────────────────────────
@sfx('wagon_bell', 2, q=4)
def _(r, i):
    """A crossing bell with a clapper on a motor, eleven a second, for as long as the lamps need."""
    d = 2.6; f = 1046 * (1 if i == 0 else 1.004); m = (f * np.array([1, 1.004, 1.52, 2.02, 2.03, 2.74, 3.76, 5.1]), np.array([1, .9, .35, .8, .6, .5, .3, .15]), np.array([.9, .85, .6, .5, .5, .3, .2, .1])); force = np.zeros(N(d)); t, k = 0.004, 0
    while t < 1.58: force += hitpulse(N(d), t, 0.00035, (1.0 if k % 2 == 0 else 0.72) * r.uniform(0.9, 1.05)); t += 0.090 * (1 + 0.35 * max(0, t - 1.4) / 0.18); k += 1
    arm = np.zeros(N(d)); [add(arm, clack(r, 2300, 0.012, 0.0002, 420, 0.5, 0.2, 0.05), 0.004 + 0.09 * j, 0.6) for j in range(17)]; return finish(space(mix((norm(ring(force, m), 0), 1), (relaybox(r, 1200), 0.35), (arm, 0.10)), flats(1.6, 201, 1, 2.6, 1, 1), 0.14, 200), 1.6, end=-46, fade=0.3)
@sfx('wagon_roll_loop', 1, loop=True, q=4)
def _(r, i):
    """Twenty tonnes on four wheels with nobody driving. Two axles over a joint once a second; between them, flanges and loose boards."""
    d = 4.0; n = N(d); j = np.zeros(n); b = np.zeros(n)
    for t in every(d, 1.0, r, 0.012): add(j, joint(r), t, r.uniform(0.85, 1), True); add(j, joint(r), t + 0.40, r.uniform(0.7, 0.9), True)
    for t in np.sort(r.uniform(0, d, 46)): add(b, plank(r, 0.16, r.uniform(240, 700), 0.03, 0.0005), t, r.lognormal(-1.2, 0.6), True)
    roll = lring(lnoise(d, band(90, 3200, -0.4), r) * (0.75 + 0.25 * wander(d, 14, r, True)), bar(172, r, 0.2, 2200, ratios=np.arange(1, 14) * 1.0, tilt=-0.3)); fl = lsvf(lnoise(d, band(900, 5000), r), 1980 * 2 ** (0.06 * wander(d, 2, r, True)), 38, 'bp') * np.maximum(0, wander(d, 1.5, r, True)); return unit(j) * 0.34 + unit(roll) * 0.34 + unit(b) * 0.09 + unit(fl) * 0.045 + unit(lnoise(d, band(26, 130, -0.6), r)) * 0.30
@sfx('wagon_pass', 3, q=4)
def _(r, i):
    """The rush of it going by at arm's length. Nearest 0.40 s in, both axles in it."""
    d = 1.5; e = lambda c, w: np.exp(-((T(d) - c) / w) ** 2); w = svf(brown(d, r) + 0.6 * pink(d, r), 160 + 1900 * e(0.42, 0.24) * jit(r), 0.8) * e(0.42, 0.26); return finish(space(mix((norm(w, 0), 1), (joint(r), 0.75, 0.24), (joint(r), 0.8, 0.60), (norm(bp(white(d, r), 500, 6000) * e(0.40, 0.17), 0), 0.22), (norm(brown(d, r) * e(0.42, 0.3), 0), 0.4), (splinter(r, 0.7, 7, 0.5), 0.10, 0.2)), flats(1.2, 202, 1, 1.6, 1, 1), 0.10, 60), 1.5, end=-44, fade=0.3)
@sfx('wagon_hit', 3, q=3)
def _(r, i):
    """A headstock at thirty kilometres an hour meets something that was standing on the road."""
    d = 1.4; h = blow(r, d, join(plate(2.4, 0.5, 0.03, r, 0.7, 800, 0.95, 6000, 36, keep=150, tilt=0.2), bar(214 * jit(r, .1), r, 0.6, 1500, ratios=DISC[:8]) + (0.7,)), HUGE, (104, 34, 0.035, 0.12), ((0, 0.0006, 1), (0.05, 0.0008, 0.5)), 0.7, 5.5); return finish(space(mix((h, 1), (splinter(r, 0.5, 5, 0.25), 0.3, 0.02), (crumple(r, 0.3, 26, 0.16, 400, 4000), 0.35, 0.01), (clatter(r, 1.1, 7, (400, 3600), (0.04, 0.3)), 0.16, 0.12)), flats(1.6, 203 + i, 1.1, 2, 1, 1), 0.16, 45), 1.6, end=-46, fade=0.3)
@sfx('wagon_crash', 3, q=3)
def _(r, i):
    """Into the stop block: the buffers take it, then the frame does, then the body goes over the top of the frame."""
    d = 3.4; a = blow(r, 2.2, join(plate(3, 1.2, 0.05, r, 1.4, 600, 0.95, 5000, 26, keep=200, tilt=0.15), bar(98 * jit(r), r, 1.3, 1000, ratios=DISC) + (0.6,)), HUGE, (94, 29, 0.05, 0.2), ((0, 0.0008, 1), (0.09, 0.001, 0.7), (0.31, 0.0012, 0.45)), 0.7, 5.5); return finish(space(mix((a, 1), (splinter(r, 1.7, 24, 1.1), 0.62, 0.03), (groan(r, 1.3, 46 - 14 * T(1.3), lattice(r, 74, 16, 1.1)), 0.25, 0.12), (clatter(r, 2.6, 18, (220, 2800), (0.06, 0.6)), 0.22, 0.25), (norm(crunch(r, 1.2, curve(1.2, (0, 2600), (0.4, 1500), (1.2, 30)), 900, 6000), 0), 0.22, 0.05), (railring(r, 262, 1.6, 2.0), 0.14, 0.01), dur=d), flats(2.6, 205 + i, 1.2, 2.6, 1, 1), 0.2, 35), 1.5, end=-48, fade=0.7)
@sfx('tanker_blast', 2, q=3)
def _(r, i):
    """What a full tank adds to an explosion: the shell rings once like a bell with the bottom out, then the contents breathe in and burn."""
    d = 5.2; x = boom(r, 2.4, (96 * jit(r), 27, 0.08, 0.5, 1.3), [(38, 2.0, 3), (90, 1.7, 4), (230, 1.2, 3), (620, 0.75, 1), (1700, 0.42, -2), (5000, 0.2, -6)], 0.016, 3.0); shell = norm(ring(hitpulse(N(3.0), 0, 0.0009), bar(104 * jit(r), r, 2.6, 900, ratios=DISC)), 0); fl = norm(roar(r, 4.4, 40, 1500, -0.55, 0.45, (3, 16)) * curve(4.4, (0, 0), (0.25, 1), (1.1, 0.8), (4.4, 0)), 0)
    return record(space(mix((x, 1), (shell, 0.42, 0.004), (whoomp(r, 2.4, 0.22, 1900, 0.55), 0.7, 0.10), (fl, 0.42, 0.35), (clatter(r, 3.0, 15, (180, 2400), (0.1, 0.8)), 0.16, 0.5), dur=d), flats(3.8, 208 + i, 1.2, 3.4, 1.1), 0.26, 28), (0, -1, -2, -5, -8, -12, -16, -22, -31), (-20, 3.5, 0.008, 0.25), 1.8, -50, 1.2, 25, 0.25)

# ── Points and signals ───────────────────────────────────────────────────────
@sfx('points_throw', 4, q=3)
def _(r, i):
    """The lever over its quadrant, forty metres of rodding taking up, and the blades home against the stock rail 0.33 s later."""
    rod = np.zeros(N(0.35)); [add(rod, norm(ring(hitpulse(N(0.12), 0, 0.0004), bar(r.uniform(700, 1500), r, 0.06, 3500)), 0), t, r.uniform(0.3, 0.8)) for t in np.sort(r.uniform(0.04, 0.22, 7))]; home = blow(r, 0.9, join(bar(352 * jit(r, .03), r, 0.55, 2600, ratios=RAIL), plate(1.4, 0.3, 0.04, r, 0.4, 1200, 1, 7000, 60, keep=60) + (0.7,)), STEEL, (125, 52, 0.02, 0.05), ((0, 0.0005, 1), (0.024, 0.0005, 0.45)), 0.4, 3.5); return finish(space(mix((clack(r, 820 * jit(r), 0.09, 0.0005, 150, 1.2, 0.3, 0.3, 4), 0.85), (scrape(r, 0.30, 500, 3800, curve(0.30, (0, 0), (0.05, 0.7), (0.26, 1), (0.30, 0)), 50, bar(420, r, 0.1, 2500)), 0.30, 0.03), (norm(rod, 0), 0.24), (home, 1.0, 0.33)), flats(1.3, 211, 1, 2, 1, 1), 0.13, 80), 1.6, end=-46, fade=0.25)
@sfx('points_deny', 2)
def _(r, i):
    """Locked: the lever moves a finger's width and hits the bar. A buzzer says no, once, politely."""
    b = lp(hp(sat(pulse(np.full(N(0.22), 146.8), width=0.25), 2) * curve(0.22, (0, 0), (0.006, 1), (0.2, 0.9), (0.22, 0)), 160), 2400); return finish(mix((clack(r, 560 * jit(r), 0.05, 0.0007, 128, 1.3, 0.2, 0.2, 3), 1), (clack(r, 640 * jit(r), 0.05, 0.0006, 140, 1.1, 0.2, 0.2, 3), 0.6, 0.075), (norm(b, 0), 0.32, 0.10)), 1.5, end=-44)
@sfx('signal_clunk', 4)
def _(r, i):
    """A semaphore arm dropping on its stop, or a lamp changing its glass. Either way one relay and one weight."""
    return finish(space(mix((relaybox(r, 1350), 0.6), (clack(r, 430 * jit(r), 0.14, 0.0009, 112, 1.4, 0.12, 0.35, 3), 1, 0.045), (railring(r, 640, 0.3, 0.5), 0.12, 0.045), (clack(r, 480 * jit(r), 0.08, 0.0008, 130, 1.2, 0.1, 0.2, 2), 0.30, 0.15)), flats(1.0, 212, 1, 1.8, 1, 1), 0.13, 90), 1.5, end=-44, fade=0.15)

# ── Live rail ────────────────────────────────────────────────────────────────
@sfx('live_hum_loop', 1, loop=True, q=4)
def _(r, i):
    d = 3.0; n = N(d); h = sum(np.sin(ptone(np.full(n, 100.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, .9), (3, .8), (4, .35), (5, .5), (7, .35), (9, .22), (12, .14), (17, .08))); g = np.abs(np.sin(ptone(np.full(n, 50.0)))) ** 6; return lsat(unit(h) * 0.42 * (1 + 0.06 * wander(d, 4, r, True)), 2.0) + unit(lnoise(d, band(1200, 6500), r) * g) * 0.13 + unit(sparks(r, d, 26, 1500, 7500, True)) * 0.13
@sfx('live_on', 2)
def _(r, i): d = 0.9; return finish(space(mix((clack(r, 590 * jit(r), 0.12, 0.0007, 105, 1.4, 0.3, 0.35, 4), 1), (arcing(r, d, curve(d, (0, 0), (0.01, 1), (0.12, 0.45), (0.5, 0.18), (d, 0))), 0.65, 0.012), (thump(0.4, 100, 50, 0.04, 0.08), 0.6, 0.005)), steelroom(0.6, 21), 0.12), 1.6, end=-44, fade=0.15)
@sfx('live_zap', 4, q=3)
def _(r, i): d = 0.42; return finish(space(mix((burst(r, 0.12, [(300, .06, 0), (1100, .04, 1), (3300, .025, 1), (8500, .015, -1)], 0.0002), 0.8), (arcing(r, d, curve(d, (0, 1), (0.05, 0.8), (0.12, 0.25), (0.17, 0.9), (0.26, 0.3), (d, 0))), 0.9), (thump(0.2, 170, 70, 0.012, 0.03), 0.4)), flats(0.8, 214, 1, 1.2, 1, 1), 0.12, 120), 1.7, end=-44, fade=0.08)
@sfx('shock_hurt', 4)
def _(r, i):
    """From the inside: every muscle at once, a hundred times a second, and the teeth."""
    d = 0.6; e = curve(d, (0, 0), (0.006, 1), (0.22, 0.75), (0.34, 0.2), (d, 0)); f = 100 * jit(r, 0.02); body = throat(r, d, np.full(N(d), f), [(260, 3, 1), (720, 4, 0.7), (1700, 5, 0.35)], 4, 0.5, 0.2, 'pulse'); return finish(mix((body * e, 0.7), (arcing(r, d, e, f), 0.55), (thump(0.24, 150, 56, 0.015, 0.05), 0.8), (cloth(r, 0.35, 250, 2400, 60), 0.3, 0.02), (clatter(r, 0.3, 4, (2600, 6000), (0.01, 0.03)), 0.10, 0.03)), 1.8, end=-46)

# ── Ground ───────────────────────────────────────────────────────────────────
@sfx('step_gravel', 6)
def _(r, i): d = 0.36; e = curve(d, (0, 0), (0.007, 1), (0.05, 0.4), (0.08, 0.3), (0.105, 0.8), (0.18, 0.25), (d, 0)); a = pebbles(r, d, 20, 0.12); b = pebbles(r, 0.24, 13, 0.12); return finish(mix((a, 0.8, 0.002), (b, 0.6, 0.095), (norm(crunch(r, d, 1900 * e, 600, 4500, 0.6), 0), 0.55), (norm(bp(white(d, r), 350, 2600) * e, 0), 0.20), (thump(0.18, 118, 58, 0.013, 0.034), 0.65), (gear(r), 0.09, 0.02)), 1.4, end=-46)
@sfx('step_concrete', 5)
def _(r, i): return finish(mix((boot(r, (np.array([410, 760, 1230, 2100]) * jit(r, .06), np.array([1, .7, .5, .3]), np.array([.02, .016, .012, .008])), box_modes(r, 118, 0.045), 0.030, 0.0009, 0.24, 0.3), 1), (norm(crunch(r, 0.2, curve(0.2, (0, 900), (0.06, 300), (0.2, 10)), 2200, 8000), 0), 0.13, 0.004), (gear(r), 0.09, 0.02)), 1.4, end=-46)
@sfx('imp_gravel', 5)
def _(r, i): d = 0.7; return finish(mix((thump(0.2, 190, 76, 0.012, 0.032), 0.85), (burst(r, 0.2, [(200, .11, 2), (600, .08, 1), (1900, .05, 0), (5200, .03, -3)], 0.0003), 0.7), (pebbles(r, d, 34, 0.42), 0.55, 0.003), (norm(crunch(r, d, curve(d, (0, 3000), (0.05, 1200), (0.2, 200), (d, 10)), 600, 4800, 0.6), 0), 0.45, 0.003)), 1.6, end=-46, fade=0.12)
@sfx('imp_concrete', 5)
def _(r, i): d = 0.55; return finish(mix((burst(r, 0.16, [(260, .06, 0), (800, .045, 2), (2400, .03, 2), (7000, .02, -1)], 0.00015), 1), (thump(0.14, 230, 100, 0.008, 0.022), 0.6), (norm(crunch(r, d, curve(d, (0, 4200), (0.04, 900), (0.2, 120), (d, 8)), 1500, 8000, 0.4), 0), 0.45, 0.002), (pebbles(r, d, 9, 0.35, 1600, 5200), 0.20, 0.03)), 1.7, end=-46, fade=0.1)
@sfx('gate_move', 2, q=4)
def _(r, i):
    """A steel gate on rollers in a floor channel: motor, chain, and a wheel with a flat on it. The slam at the end is door_slam."""
    d = 2.3; w = np.zeros(N(d)); [add(w, clack(r, 330 * jit(r), 0.10, 0.0011, 100, 1.2, 0.05, 0.25, 3), t, 0.7 + 0.3 * r.random()) for t in np.arange(0.10, d - 0.2, 0.145)]; ch = chainrun(r, d, 0, (900, 1700), 0.05, at=np.arange(0.05, d - 0.13, 0.048)); rum = norm(ring(bp(white(d, r), 80, 1800) * curve(d, (0, 0), (0.2, 1), (d - 0.2, 0.9), (d, 0)), plate(4.4, 3.2, 0.006, r, 0.5, 500, 1, 3500, 30)), 0); return finish(space(mix((clack(r, 520, 0.12, 0.0007, 115, 1.3, 0.2, 0.35, 4), 0.8), (servo(r, d, 60, 128, 13, 0.12, 0.1, 1.0, 0.01), 0.42, 0.01), (norm(w, 0), 0.50), (norm(ch, 0), 0.22), (rum, 0.34)), flats(1.6, 216, 1, 2, 1, 1), 0.14, 50), 1.5, end=-46, fade=0.25)

# ── The first silence in the game ────────────────────────────────────────────
@sfx('yard_amb_loop', 1, loop=True, q=5)
def _(r, i):
    """Dawn. Nothing under the feet moves. A mile of yard: wind in chain-link, one slack wire ticking its post, wagons being set back somewhere
    a long way off, another yard's bell, the town: a works' hum and a dog. Each has air around it, and most of the time there is only the air."""
    d = 24.0; n = N(d); H = decay_ir(3.6, [(120, 2.2, .7), (400, 3.0, 1), (1200, 2.0, .6), (3500, .8, .2)], rng('yard air'), 2, 0.12, 0.10); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n)); g = 0.55 + 0.45 * wander(d, 0.18, r, True)
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 90), fc), pan), t, a, True)
    # Wagons set back into a standing rake: each knocks the next, running away up the siding
    for t0, a, pan, k in ((3.2, .40, -.7, 7), (13.6, .55, .5, 9), (20.3, .25, -.3, 5)):
        for j in range(k): put(joint(r) + slab(r, 1.8, 1.0, 0.03, 0.5, dur=0.4) * 0.4, t0 + sum(0.30 * 0.93 ** q for q in range(j)), a * 0.86 ** j, pan + 0.05 * j * (-1 if pan > 0 else 1), 900)
    put(gong(r, 1046, 1.2, 0.7), 10.2, .16, -.8, 1700); put(gong(r, 1046, 1.2, 0.7), 10.55, .13, -.8, 1700)
    for t0, v in ((7.4, .5), (7.75, .7), (17.9, .4)): put(throat(r, 0.16, 330 * np.exp(-T(0.16) * 2.2), [(620, 4, 1), (1250, 5, .6)], 2, 0.2, 0.3), t0, .15 * v, .75, 1300)
    b = b * 0.5 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * 0.75; tick = np.zeros((2, n)); one = lambda f, t: stereo(norm(ring(hitpulse(N(0.5), 0, 0.0004), bar(f, r, t, 5000, ratios=RAIL[:4])), 0), 0.35)
    for t in np.arange(0.6, d, 1.0) + r.normal(0, 0.06, 24):
        k = r.random(); add(tick, one(1880, 0.35), t, (0.25 + 0.75 * k ** 2) * (0.4 + 0.6 * g[int(t * SR) % n]), True)
        if k > 0.6: add(tick, one(1900, 0.3), t + 0.13, 0.3 * k, True)
    L = []
    for c in range(2):
        a = unit(lsvf(lnoise(d, band(60, 3000, -0.7), r), 300 * 2 ** (1.3 * (g - 0.55) + 0.3 * wander(d, 1.1, r, True)), 0.7)) * (0.35 + 0.65 * g); fence = sum(unit(lsvf(lnoise(d, band(500, 5000), r), f * 2 ** (0.03 * wander(d, 0.8, r, True)), 45, 'bp')) * np.maximum(0, wander(d, 0.4, r, True)) ** 1.4 for f in (690, 1030, 1545)) * g ** 1.5; town = sum(np.sin(ptone(np.full(n, f)) + r.uniform(0, 6)) * a_ for f, a_ in ((50, .6), (100, 1), (150, .35), (199.5, .35), (301, .12))) * (1 + 0.15 * wander(d, 0.3, r, True))
        L.append(a * 0.060 + fence * 0.011 + unit(town) * 0.018 + unit(lnoise(d, band(40, 260, -0.8), r)) * 0.028 + b[c] * 0.62 + tick[c] * 0.10)
    return np.stack(L)

# ── Pointsman: a railwayman's lamp on two quick legs ─────────────────────────
@sfx('pointsman_step', 5)
def _(r, i): p = join(plate(0.5, 0.3, 0.004, r, 0.07, 1800, 1, 9000, 150), (np.array([420, 810]), np.array([.6, .4]), np.array([.02, .015]))); return finish(mix((norm(ring(hitpulse(N(0.2), 0.0005, 0.0005), p), 0), 0.7), (pebbles(r, 0.2, 7, 0.06), 0.5), (thump(0.1, 210, 100, 0.008, 0.018), 0.5), (servo(r, 0.12, 520, 900, 7), 0.10, 0.02)), 1.5, end=-44)
@sfx('pointsman_squeal', 4)
def _(r, i):
    """Delighted. A steam whistle the size of a thumb, going up."""
    d = r.uniform(0.42, 0.56); u = T(d) / d; f = 1350 * jit(r, .06) * 2 ** (0.62 * u ** 0.7 + 0.10 * np.sin(phase(np.full(N(d), 17.0)))); p = phase(f); w = (np.sin(p) + 0.4 * np.sin(2 * p) + 0.2 * np.sin(3 * p) + 0.45 * unit(svf(white(d, r), f, 9, 'bp'))) * curve(d, (0, 0), (0.012, 1), (d * 0.4, 0.8), (d * 0.47, 0.25), (d * 0.52, 1), (d - 0.05, 0.9), (d, 0)); return finish(space(mix((norm(w, 0), 0.85), (servo(r, d, 420, 980, 9), 0.14), (relaybox(r, 2100), 0.35)), flats(0.8, 221, 1, 1.3, 1, 1), 0.14, 250), 1.6, end=-44)
@sfx('pointsman_baton', 3, q=3)
def _(r, i): return finish(space(mix((whoosh(r, 0.22, 300, 1900, 0.6, 1.1, 1.8)[N(0.05):], 0.5), (clack(r, 760 * jit(r), 0.06, 0.0004, 170, 1.1, 0.4, 0.2, 3), 0.8, 0.02), (arcing(r, 0.38, curve(0.38, (0, 0), (0.004, 1), (0.09, 0.7), (0.2, 0.25), (0.38, 0))), 1.0, 0.018)), flats(0.7, 222, 1, 1.2, 1, 1), 0.12, 150), 1.7, end=-44, fade=0.08)
@sfx('pointsman_die', 3, q=4)
def _(r, i):
    """The whistle runs out of pressure, the lamp glass goes, and there was not much else to it."""
    d = 0.8; u = T(d) / d; f = 1700 * jit(r) * 2 ** (-2.1 * u ** 0.8) * (1 + 0.03 * wander(d, 25, r)); w = (np.sin(phase(f)) + 0.6 * unit(svf(white(d, r), f, 6, 'bp'))) * curve(d, (0, 0), (0.01, 1), (0.5, 0.5), (d, 0)); gl = np.zeros(N(0.6)); [add(gl, modal(0.2, r.uniform(2400, 7600) * np.array([1, 1.6, 2.4]), [1, .5, .3], r.uniform(.03, .09)), min(t, 0.39), r.uniform(.3, 1)) for t in r.exponential(0.07, 13)]; return finish(space(mix((punch(boom(r, 0.4, (210, 80, 0.012, 0.04, 1), [(200, .2, 0), (650, .14, 1), (2000, .09, 1), (6500, .05, -1)], 0.003), STEEL, 0.06, 3), 0.8), (norm(w, 0), 0.40, 0.02), (norm(gl, 0), 0.30, 0.03), (collapse(r, 0.9, 7, (600, 4200), (0.03, 0.2), (170, 80)), 0.55, 0.26), (sparks(r, 0.6, curve(0.6, (0, 500), (0.6, 10)), 2200, 9000), 0.15)), flats(0.9, 223, 1, 1.4, 1, 1), 0.14, 90), 1.6, end=-46, fade=0.2)

# ── Coupler: a shunting tractor that wants you ───────────────────────────────
@sfx('coupler_step', 5)
def _(r, i): p, b = plate(1.6, 1.1, 0.02, r, 0.22, 520, 1, 4500, 34), box_modes(r, 70, 0.16); return finish(mix((foot(r, p, b, 0.0024, 0.6, (62 * jit(r, .1), 140, 11), 0.08, 0.05), 1), (thump(0.3, 104, 42, 0.02, 0.06), 0.8), (pebbles(r, 0.4, 16, 0.2, 600, 2600), 0.35, 0.004), (norm(chainrun(r, 0.35, 5), 0), 0.14, 0.05)), 1.7, end=-46, fade=0.12)
@sfx('coupler_winch_loop', 1, loop=True, q=4)
def _(r, i):
    """The drum on its back: a slow heavy motor, a pawl over a ratchet, the chain coming in link by link."""
    d = 2.0; mt = whine(r, d, 88, 0.008, 2, ((1, 1), (2, .9), (3, .7), (5, .4), (9, .28), (18, .12))); pw = np.zeros(N(d)); [add(pw, clack(r, 980 * jit(r, .03), 0.035, 0.0004, 190, 0.9, 0.2, 0.09, 3), t, 0.7 + 0.3 * (k % 2), True) for k, t in enumerate(every(d, 1 / 14, r, 0.03))]; return lsat(unit(mt) * 0.30, 1.8) + unit(pw) * 0.28 + unit(chainrun(r, d, 40, loop=True, at=every(d, 1 / 20, r, 0.25))) * 0.20 + unit(lnoise(d, band(60, 900, -0.5), r)) * 0.12
@sfx('coupler_throw', 3, q=4)
def _(r, i):
    """The brake comes off the drum and the hook takes the chain with it."""
    d = 1.0; at = np.cumsum(np.linspace(0.013, 0.034, 40)); return finish(space(mix((clack(r, 480 * jit(r), 0.12, 0.0007, 108, 1.4, 0.3, 0.35, 4), 1), (thump(0.3, 130, 50, 0.02, 0.05), 0.7), (norm(chainrun(r, d, 0, (800, 2200), 0.045, at=at[at < d - 0.14]), 0), 0.62, 0.02), (whoosh(r, 0.55, 180, 1300, 0.25, 1.2, 1.8), 0.55, 0.01), (servo(r, 0.8, 900, 260, 7, 0.02, 0.5), 0.18, 0.02)), flats(1.2, 226, 1, 1.6, 1, 1), 0.13, 80), 1.6, end=-46, fade=0.2)
@sfx('coupler_hook', 3, q=3)
def _(r, i):
    """Twelve kilos of forged steel closing on something, and the chain snapping tight behind it."""
    h = blow(r, 1.0, bar(276 * jit(r, .06), r, 0.6, 2200, ratios=RAIL), STEEL, (128, 50, 0.02, 0.055), ((0, 0.0004, 1), (0.055, 0.0004, 0.5)), 0.5, 4); tw = norm(ring(hitpulse(N(0.8), 0, 0.0008), (np.array([92., 184, 277, 371, 556]), np.array([1, .7, .5, .4, .2]), np.array([.5, .4, .3, .2, .15]))), 0); return finish(space(mix((h, 1), (norm(chainrun(r, 0.4, 9), 0), 0.35, 0.04), (clack(r, 640, 0.10, 0.0005, 140, 1.2, 0.2, 0.3, 4), 0.7, 0.13), (tw, 0.35, 0.13)), flats(1.0, 227, 1, 1.6, 1, 1), 0.13, 70), 1.7, end=-46, fade=0.2)
@sfx('coupler_chain_break', 3, q=3)
def _(r, i):
    """One link opens. The rest finds out in order."""
    crk = punch(boom(r, 0.4, (290, 95, 0.010, 0.028, 0.9), [(200, .2, 0), (650, .14, 1), (2100, .09, 2), (6500, .05, 1)], 0.002), STEEL, 0.05, 3.5); wh = norm(ring(hitpulse(N(0.9), 0, 0.0003), bar(410 * jit(r), r, 0.7, 3000, ratios=RAIL, split=0.012)), 0); return finish(space(mix((crk, 1), (wh, 0.38, 0.002), (whoosh(r, 0.35, 300, 2400, 0.3, 1.3, 1.8), 0.4, 0.01), (norm(chainrun(r, 0.9, 0, at=0.08 + np.sort(r.beta(1.2, 2, 22)) * 0.66), 0), 0.42)), flats(1.1, 228, 1, 1.6, 1, 1), 0.14, 90), 1.6, end=-46, fade=0.2)
@sfx('coupler_die', 2, q=3)
def _(r, i):
    """The drum lets go of everything it was holding, then the frame sits down on it."""
    d = 3.0; at = 0.10 + np.cumsum(np.linspace(0.014, 0.060, 40)); return finish(space(mix((punch(boom(r, 1.1, (145 * jit(r), 40, 0.03, 0.12, 1), [(60, .55, 0), (170, .48, 2), (480, .34, 1), (1500, .2, 0), (5000, .1, -3)], 0.006), BANG, 0.12, 4.5), 1), (powerdown(r, 1.5, 150 * jit(r), 24, 0.45), 0.42, 0.04), (norm(chainrun(r, 1.9, 0, at=at[at < 1.7]), 0), 0.40, 0.03), (collapse(r, 1.7, 13, (220, 2600), (0.08, 0.6), (96, 33), HUGE), 1.0, 0.92 + r.uniform(0, .05)), (sparks(r, 1.2, curve(1.2, (0, 700), (0.3, 150), (1.2, 10)), 2000, 9000), 0.13), dur=d), flats(1.9, 229 + i, 1.1, 2, 1, 1), 0.18, 40), 1.5, end=-48, fade=0.5)

# ── The third train and the last lever ───────────────────────────────────────
@sfx('matins_horn', 1, q=3)
def _(r, i):
    """Two notes, a long and a longer. A fine old whistle on a very large engine: G and D, and a sixth that is not quite in tune."""
    d = 4.6; w = lambda L: norm(horns(r, L, np.array([196.0, 293.7, 329.0, 392.0]), 1.7, 0.0, 0.05, 1500, 0.35) + 0.30 * np.stack([unit(svf(white(L, r), 392, 9, 'bp')) * 0.4 * curve(L, (0, 0), (0.08, 1), (L - .3, .9), (L, 0)) for _ in range(2)]), 0); b = np.zeros((2, N(d))); add(b, w(0.85), 0, .8); add(b, w(2.3), 1.25, 1); return finish(space(b, flats(5.0, 231, 1.5, 4.6, 1.2), 0.42, 60), 1.3, end=-50, fade=1.4)
@sfx('matins_loop', 1, loop=True, q=4)
def _(r, i):
    """A banking engine at a walk: four slow beats to the turn, each a wall of air; rods, and the ground under it."""
    d = 5.0; n = N(d); x = np.zeros(n); rod = np.zeros(n)
    for k, t in enumerate(every(d, 0.625, r, 0.012)): add(x, burst(r, 0.6, [(48, .42, 4), (110, .34, 4), (260, .24, 2), (700, .16, -1), (2000, .10, -6)], 0.02), t, (1, .78, .9, .72)[k % 4], True); add(x, thump(0.5, 70, 32, 0.05, 0.14, 1, 1.5, 0.008), t, .55, True); add(rod, slab(r, 1.4, 0.4, 0.05, 0.3, dur=0.4, pulses=((0, .0016, 1),)), t + 0.21, .7 + .3 * (k % 2), True)
    return lsat(unit(x) * 0.42, 1.5) + unit(lp(rod, 1800, 2, True)) * 0.10 + whine(r, d, 118, 0.004, 1, ((1, 1), (2, .7), (3, .4), (6, .15))) * 0.05 + unit(lnoise(d, band(22, 120, -0.6), r)) * 0.24 + unit(lnoise(d, band(400, 3500, -0.4), r)) * 0.04
@sfx('matins_derail', 1, q=3)
def _(r, i):
    """Four thousand tonnes into a bed of sand: no crash. A flange climbs, then a long, long, grinding stop; it heels over at 6.35 s; the sand comes down."""
    d = 9.5; t = T(d); e = curve(d, (0, 0), (0.25, .5), (1.2, 1), (3.8, .75), (5.6, .28), (6.4, 0), (d, 0)); sand = norm(svf(brown(d, r) + 0.7 * pink(d, r), 220 + 2300 * e, 0.8) * e * (0.8 + 0.2 * wander(d, 9, r)), 0); hiss = norm(bp(white(d, r), 1800, 9000) * curve(d, (0, 0), (1.0, .7), (4, .8), (6.4, .5), (d, 0)) * (0.75 + .25 * wander(d, 14, r)), 0); v = 3.4; sq = norm(bowed(0.5 + 0.3 * np.sin(np.pi * T(v) / v), 300 * curve(v, (0, 0), (0.1, 1), (2.6, .8), (v, 0)), (np.array([392, 587, 910, 1480, 2330.]), np.array([1, .8, .6, .4, .25]), np.array([.5, .4, .3, .2, .15])), r, 3, .35), 0)
    j = np.zeros(N(6)); tt, g = 0.0, 0.11
    while tt < 5.4: add(j, slab(r, 2.2, 1.6, 0.03, 0.6, dur=0.7, pulses=((0, .0016, 1), (.03, .002, .5))), tt, r.uniform(.5, 1)); tt += g; g *= 1.11
    heel = blow(r, 3.0, join(plate(8, 3, 0.03, r, 2.2, 480, 0.95, 5000, 22, keep=230, tilt=.15), bar(73.4, r, 2.2, 700, ratios=DISC) + (.6,)), HUGE, (74, 24, .09, .45), ((0, .0012, 1), (.26, .0014, .5)), .6, 5.5); fall = norm(crunch(r, 3.0, curve(3.0, (0, 0), (.3, 5200), (3.0, 200)), 1200, 7000), 0); return finish(space(mix((slab(r, 1.6, 0.6, 0.05, 0.5, dur=0.9, pulses=((0, .0012, 1), (.04, .0014, .6))), .8), (sand, 1), (hiss, .16), (sq, .20, .05), (norm(j, 0), .55, .1), (groan(r, 2.4, 20 + 40 * (T(2.4) / 2.4) ** 1.6, lattice(r, 48, 22, 2.0)), .45, 4.1), (heel, .95, 6.35), (fall, .16, 6.5), (air(r, 2.5, .8, 400, 7000, .03), .22, 6.9), dur=d), flats(5.0, 232, 1.2, 4.2, 1.2), .24, 28), 1.4, end=-52, fade=1.5)
@sfx('master_lever', 1, q=4)
def _(r, i):
    """Taller than the player. Catch, a long pull, home at 1.0 s; then rodding running away down the yard, and one bell."""
    d = 4.2; rt = np.zeros(N(1.0)); [add(rt, clack(r, 610 * jit(r, .04), .09, .0006, 118, 1.2, .2, .22), t, .5 + .05 * k) for k, t in enumerate(np.cumsum(np.linspace(.12, .075, 8)))]; home = blow(r, 1.8, join(plate(2.0, .6, .05, r, 1.0, 700, .95, 6000, 30), bar(98, r, 1.4, 1300, ratios=DISC) + (.7,)), HUGE, (96, 33, .04, .16), ((0, .0008, 1), (.07, .001, .4)), .5, 4.5); away = np.zeros(N(2.4)); [add(away, lp(clack(r, 720 * jit(r, .1), .08, .0005, 150, 1, .2, .2), 5200 * .8 ** k), .14 * k + .004 * k * k, .8 * .82 ** k) for k in range(11)]; return finish(space(mix((clack(r, 900, .08, .0004, 160, 1.1, .2, .25, 4), .7), (rt, .7, .07), (groan(r, .9, 40 + 14 * T(.9), lattice(r, 88, 14, .7)), .3, .08), (home, 1, 1.0), (away, .45, 1.1), (gong(r, 392, 2.4, 2.2, .7), .30, 1.75), dur=d), flats(3.0, 233, 1, 2.6, 1), .18, 45), 1.4, end=-50, fade=1.0)
