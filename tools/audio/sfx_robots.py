"""Robots: feet, joints, voices, deaths. Voices are buzzers and motors pushed through throat-like resonances, never speech."""
from parts import *
from sfx_foley import deckplate, box_modes, struck
from sfx_guns import jit, boom
from voicing import STEEL, HUGE, BANG

def throat(r, dur, f0, formants, drive=3.0, growl=0.0, noise=0.15, src='saw'):
    """Buzzer source through three moving resonances. f0 and each formant are curves of N(dur) samples or numbers."""
    f = A(np.broadcast_to(f0, N(dur))) * (1 + 0.012 * wander(dur, 30, r)); x = saw(f) if src == 'saw' else pulse(f, width=0.3); x = x + noise * white(dur, r)
    if growl: x *= 1 - growl * (0.5 + 0.5 * np.sin(phase(np.full(N(dur), 33.0) * jit(r))))
    y = sum(svf(x, np.broadcast_to(fc, N(dur)), q, 'bp') * g for fc, q, g in formants); return norm(sat(norm(y, 0), drive), 0)
def foot(r, m, box, w, dur, sv=(120, 300, 9), svg=0.045, hiss=0.05):
    """A steel foot: sharper than a boot, with the ankle motor and a breath of hydraulics behind it."""
    n = N(dur); t2 = 0.045 * jit(r, 0.3); f = hitpulse(n, 0.0005, w * 0.35) + hitpulse(n, t2, w * 0.6, 0.35); g = hitpulse(n, 0.0005, w * 1.5) + hitpulse(n, t2, w * 2, 0.4); b = burst(r, 0.08, [(300, 0.05, 0), (900, 0.04, 1), (2600, 0.028, 0), (7000, 0.018, -5)], 0.0002); return mix((norm(ring(f, m), 0), 0.9), (norm(ring(g, box), 0), 0.85), (b, 0.45), (b, 0.16, t2), (servo(r, 0.2, *sv), svg, 0.03), (air(r, 0.2, 0.045, 1500, 9000), hiss, 0.03), dur=dur)
def collapse(r, dur, n, f, t60, sub=(120, 46), target=STEEL):
    """A body of metal hitting the deck: knees, then the rest, then what comes off."""
    p = plate(2.2, 1.6, 0.010, r, 0.6, 700, 1, 7000, 28); t2 = 0.15 * jit(r, 0.25); h = blow(r, min(dur, 0.9), p, target, (*sub, 0.025, 0.06), ((0.0, 0.0008, 0.7), (t2, 0.0008, 1.0)), 0.55, 3.0); return mix((h, 0.9), (clatter(r, dur, n, f, t60, 0.45, 0.5), 0.30, 0.02), dur=dur)
def powerdown(r, dur, f0, f1, tau, drive=2.5): f = f1 + (f0 - f1) * np.exp(-T(dur) / tau); x = saw(f * (1 + 0.02 * wander(dur, 22, r))) + 0.6 * saw(f * 1.507); g = np.ones(N(dur)); [g.__setitem__(slice(int(a), int(a) + N(r.uniform(0.01, 0.05))), 0.15) for a in r.uniform(0.1, 0.8, 6) * N(dur)]; return norm(sat(svf(x, 300 + 2600 * np.exp(-T(dur) / tau), 1.6), drive) * smooth(g, 0.002) * dec(dur, tau * 1.1, 0.004), 0)

# ── Drudge: a warehouse worker with a rifle ──────────────────────────────────
@sfx('drudge_step', 5)
def _(r, i): return finish(foot(r, deckplate(r, 0.24), box_modes(r, 84, 0.13), 0.0018, 0.42, (110 * jit(r, 0.15), 270, 9)), 1.5, end=-46)
@sfx('drudge_alert', 4)
def _(r, i):
    a, b = 0.13, 0.30; g = 0.045; k = jit(r, 0.08); lo = throat(r, a, 118 * k, [(520, 4, 1), (1250, 6, 0.8), (2600, 7, 0.4)], 3, 0.3); u = T(b) / b; hi = throat(r, b, (150 + 45 * np.sin(np.pi * u ** 0.7)) * k, [(480 + 520 * u, 4, 1), (1150 + 900 * u, 6, 0.9), (2700, 7, 0.5)], 3.4, 0.35); x = mix((fades(lo, 0.004, 0.02), 0.8), (fades(hi, 0.004, 0.06), 1, a + g)); m = plate(0.4, 0.3, 0.002, r, 0.10, 1500); return finish(space(mix((x, 0.9), (norm(ring(x, m), 0), 0.25), (servo(r, 0.4, 160, 520, 11), 0.10)), flats(0.7, 72, 0.9, 1.2, 1, 1), 0.14, 200), 1.4, end=-46)
@sfx('drudge_hurt', 4)
def _(r, i): d = r.uniform(0.16, 0.26); u = T(d) / d; x = throat(r, d, (210 - 90 * u) * jit(r, 0.1), [(900 - 350 * u, 4, 1), (1900 - 500 * u, 6, 0.9), (3100, 6, 0.6)], 4, 0.5, 0.3); return finish(mix((fades(x, 0.002, 0.05), 0.85), (sparks(r, 0.25, curve(0.25, (0, 350), (0.25, 20)), 2200, 9000), 0.3), (servo(r, 0.25, 240, 700, 13, 0.1, 0.4), 0.2)), 1.7, end=-46)
@sfx('drudge_die', 4)
def _(r, i): return finish(space(mix((powerdown(r, 0.9, 260 * jit(r, 0.1), 38, 0.24), 0.55), (sparks(r, 0.9, curve(0.9, (0, 700), (0.15, 160), (0.9, 12)), 2000, 9500), 0.32), (burst(r, 0.25, [(200, 0.14, 1), (700, 0.1, 1), (2200, 0.06, 0), (6000, 0.04, -4)]), 0.7), (collapse(r, 1.1, 8, (420, 3200), (0.05, 0.3)), 0.8, 0.30 + r.uniform(0, 0.1))), steelroom(0.5, 3), 0.10), 1.5, end=-46, fade=0.2)
@sfx('robot_servo', 5)
def _(r, i): return finish(servo(r, r.uniform(0.18, 0.42), r.uniform(80, 140), r.uniform(260, 520), int(r.integers(7, 14)), 0.2, 0.3, 0.8, 0.03), 1.3)

# ── Skitter: four sharp feet and one bad hinge ───────────────────────────────
def tick(r, dur=0.09): return ring(hitpulse(N(dur), 0, 0.00015 * jit(r, 0.3)), join(bar(1700 * jit(r, 0.2), r, 0.04, 5000), bar(620 * jit(r, 0.15), r, 0.05, 2500) + (0.6,)))
@sfx('skitter_run', 1, loop=True)
def _(r, i):
    d = 1.2; x = np.zeros(N(d)); m = plate(1.4, 1.0, 0.009, r, 0.12, 800)
    for k in range(24): t = (k + 0.18 * (k % 2) + r.uniform(-0.08, 0.08)) * d / 24; h = norm(tick(r), 0); add(x, h, t, r.uniform(0.5, 1) * (1 if k % 4 == 0 else 0.75), True); add(x, norm(ring(hitpulse(N(0.15), 0, 0.0005), m), 0), t, 0.30, True)
    s = sum(np.sin(ptone(f * (1 + 0.18 * wander(d, 10, r, True)))) * a for f, a in ((310, 0.5), (930, 0.35), (1870, 0.18))); return x + 0.10 * s * (0.6 + 0.4 * wander(d, 20, r, True))
def screech(r, dur, base, press, speed, n=9):
    ra = np.array([1, 1.42, 2.09, 2.74, 3.48, 4.61, 5.83, 7.12, 9.4])[:n]; m = (base * ra * (1 + r.normal(0, 0.02, n)), np.array([1, .8, .9, .6, .55, .4, .3, .2, .12])[:n], 0.12 / (1 + ra * 0.12)); return norm(bowed(speed, press, m, r, 3.0, 0.35), 0)
@sfx('skitter_screech', 4)
def _(r, i):
    d = r.uniform(0.55, 0.8); u = T(d) / d; b = r.uniform(820, 1100); x = screech(r, d, b, 420 * np.sin(np.pi * u ** 0.6) + 40, 0.35 + 0.5 * u); f = b * (1.2 + 1.1 * np.sin(np.pi * u ** 0.8)) * (1 + 0.05 * np.sin(phase(np.full(N(d), 61.0)))); y = throat(r, d, f / 4, [(f * 1.0, 7, 1), (f * 2.02, 9, 0.9), (f * 3.1, 9, 0.6)], 4, 0.4, 0.5); return finish(space(fades(mix((x, 0.55), (y, 0.75)), 0.01, 0.12), flats(0.9, 74, 1, 1.3, 1, 1), 0.14, 300), 1.5, end=-46)
@sfx('skitter_leap', 3)
def _(r, i): sp = ring(hitpulse(N(0.4), 0, 0.0005), bar(410 * jit(r), r, 0.2, 2500, ratios=np.array([1, 1.51, 2.03, 2.55, 3.1, 3.6]), tilt=0)); return finish(mix((norm(sp, 0), 0.45), (whoosh(r, 0.36, 300, 2300, 0.3), 0.75, 0.01), (servo(r, 0.28, 300, 1100, 9, 0.1, 0.5), 0.28), (norm(tick(r), 0), 0.6), (screech(r, 0.3, 1200 * jit(r), 260 * np.sin(np.pi * T(0.3) / 0.3), np.full(N(0.3), 0.6)), 0.25, 0.04)), 1.5, end=-46)
@sfx('skitter_bite', 4)
def _(r, i): return finish(mix((clack(r, 1300 * jit(r, 0.1), 0.06, 0.00025, 210, 1.0, 0.4, 0.2, 4), 1), (clack(r, 1900 * jit(r, 0.1), 0.05, 0.0002, 280, 0.7, 0.4, 0.15), 0.7, 0.035), (sparks(r, 0.22, curve(0.22, (0, 900), (0.22, 30)), 2000, 9000), 0.4, 0.01), (thump(0.15, 220, 80, 0.012, 0.03), 0.8)), 2.0, end=-44)
@sfx('skitter_die', 4)
def _(r, i): d = 0.45; u = T(d) / d; s = screech(r, d, 1000 * jit(r, 0.1), 380 * (1 - u) + 10, 0.8 - 0.6 * u); return finish(mix((s * (1 - u), 0.5), (burst(r, 0.2, [(300, 0.11, 0), (900, 0.08, 1), (2800, 0.05, 0), (7000, 0.035, -3)]), 0.9), (sparks(r, 0.5, curve(0.5, (0, 800), (0.5, 15)), 2400, 10000), 0.35), (clatter(r, 0.8, 9, (900, 4800), (0.03, 0.16), 0.5, 0.3), 0.6, 0.06), (thump(0.15, 230, 90, 0.012, 0.03), 0.7)), 1.7, end=-46)

# ── Bulwark: a door that walks ───────────────────────────────────────────────
@sfx('bulwark_step', 5)
def _(r, i): p, b = plate(3.0, 2.2, 0.012, r, 0.55, 360, 1, 3500, 22), box_modes(r, 52, 0.26); return finish(mix((foot(r, p, b, 0.0034, 0.85, (60 * jit(r, 0.1), 150, 11), 0.12, 0.16), 1), (thump(0.4, 95, 34, 0.025, 0.09), 1.1), (clatter(r, 0.4, 3, (800, 2600), (0.03, 0.1)), 0.12, 0.05)), 1.8, end=-46, fade=0.15)
@sfx('bulwark_slam', 3, q=4)
def _(r, i): p = join(plate(3.4, 2.4, 0.016, r, 1.3, 600, 0.95, 7000, 22, keep=200, tilt=0.2), bar(131 * jit(r), r, 1.0, 1400, ratios=DISC) + (0.6,)); h = blow(r, 1.9, p, BANG, (125, 36, 0.032, 0.13), ((0, 0.0005, 1), (0.055, 0.0006, 0.45)), 0.7, 5.0); return finish(space(mix((h, 1), (clatter(r, 0.9, 6, (700, 3200), (0.04, 0.25)), 0.09, 0.08)), flats(1.6, 76, 1.1, 1.6, 1, 1), 0.18, 40), 1.4, end=-48, fade=0.4)
@sfx('bulwark_die', 2, q=4)
def _(r, i): x = punch(boom(r, 1.2, (120, 40, 0.04, 0.12, 0.9), [(60, 0.5, 0), (150, 0.45, 1), (420, 0.34, 1), (1200, 0.22, 1), (3600, 0.12, -1), (9000, 0.07, -5)], 0.008), BANG, 0.1, 4); return finish(space(mix((x, 0.9), (powerdown(r, 1.6, 150 * jit(r), 24, 0.45, 3.5), 0.45, 0.05), (collapse(r, 1.9, 14, (180, 2200), (0.1, 0.7), (95, 34), HUGE), 1.0, 0.75), (sparks(r, 1.6, curve(1.6, (0, 600), (0.3, 140), (1.6, 15)), 2000, 9000), 0.16)), flats(1.8, 77, 1.1, 1.8, 1, 1), 0.2, 40), 1.4, end=-48, fade=0.5)

# ── Wasp: four fans and a small gun ──────────────────────────────────────────
@sfx('wasp_loop', 1, loop=True, q=4)
def _(r, i):
    d = 2.0; x = np.zeros(N(d)); nz = lnoise(d, band(700, 7000), r)
    for f, a in ((187, 1), (191.5, 0.9), (196, 0.95), (202.5, 0.85)): p = ptone(f * (1 + 0.012 * wander(d, 5, r, True))); x += a * sum(np.sin(p * k + r.uniform(0, 6)) * g for k, g in ((1, 1), (2, 0.8), (3, 0.62), (4, 0.4), (5, 0.3), (6, 0.2), (8, 0.13), (11, 0.08))); x += a * 0.35 * nz * (0.5 + 0.5 * np.sin(p * 2)) ** 3
    w = np.sin(ptone(1430 * (1 + 0.02 * wander(d, 6, r, True)))) + 0.5 * np.sin(ptone(2875 * (1 + 0.02 * wander(d, 6, r, True)))); return lsat(unit(x) * 0.5, 1.5) + 0.05 * w
@sfx('wasp_die', 3)
def _(r, i): d = 0.9; f = 60 + 170 * np.exp(-T(d) / 0.3); x = sum(saw(f * k * (1 + 0.05 * wander(d, 15, r))) for k in (1, 1.03, 0.96)); x = svf(x, 400 + 3500 * np.exp(-T(d) / 0.25), 1) * dec(d, 0.26, 0.004) * (0.7 + 0.3 * np.sin(phase(np.full(N(d), 23.0)))); pop = boom(r, 0.5, (260, 80, 0.015, 0.05, 1), [(120, 0.25, 0), (350, 0.2, 1), (1000, 0.14, 1), (3000, 0.08, 0), (8000, 0.05, -4)], 0.003); return finish(space(mix((pop, 0.9), (norm(x, 0), 0.5, 0.01), (sparks(r, 0.6, curve(0.6, (0, 700), (0.6, 20)), 2500, 10000), 0.3), (clatter(r, 0.8, 5, (1500, 5000), (0.03, 0.12)), 0.35, 0.3)), flats(1.0, 78, 1, 1.4, 1, 1), 0.15, 80), 1.5, end=-46)
@sfx('lancer_die', 2)
def _(r, i): d = 1.0; w = sine(180 + 2300 * np.exp(-T(d) / 0.18)) * dec(d, 0.25, 0.002); x = boom(r, 0.8, (170, 50, 0.02, 0.08, 1), [(80, 0.45, 0), (220, 0.35, 1), (650, 0.24, 1), (2000, 0.14, 0), (6500, 0.08, -3)], 0.005); return finish(space(mix((x, 0.9), (w, 0.3), (sparks(r, 1.0, curve(1.0, (0, 900), (0.2, 250), (1.0, 15)), 2300, 10000), 0.35), (collapse(r, 1.2, 8, (380, 3000), (0.06, 0.35)), 0.8, 0.35)), flats(1.4, 79, 1, 1.6, 1, 1), 0.18, 60), 1.5, end=-46, fade=0.3)
