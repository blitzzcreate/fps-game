"""The armoury: four guns made out of company equipment, the feel pass (casings, slag, brick, parts coming off, near misses), the company store.
Same idiom as sfx_guns.py. The hit of every handling sound lies within the first 30 ms, because the guns play them on the frame it is seen."""
from parts import *
from sfx_guns import jit, shot, coil_snap
from sfx_foley import struck, crunch
from sfx_char import bubbles, sizzle, glug, pops, whoomp, flicker
from sfx_run import latch, strike, two, puff
from sfx_ui import tone
from instruments import hz
from voicing import T_

def at0(x, t): return np.concatenate([np.zeros(N(t)), x])
def scr(r, dur, lo, hi, *pts, grit=90, modes=None): return scrape(r, dur, lo, hi, curve(dur, *pts) if pts else None, grit, modes)

# ── Riveter: compressed air throwing a hammer at a bolt ──────────────────────
@sfx('riveter_fire', 5, q=3)
def _(r, i):
    """Valve, hammer, rivet, all inside 12 ms; then the cylinder empties itself through the side."""
    k = jit(r); d = shot(r, 0.6, [(55, 0.26, 0), (120, 0.23, 2), (280, 0.18, 2), (700, 0.12, 1), (1700, 0.08, 0), (4000, 0.05, -2), (9000, 0.03, -6)], (0.8, 0.0004), (190 * k, 52 * k, 0.018, 0.05, 1.1), (1.0, 0.0045), 3.0, 0.4)
    ham = norm(ring(hitpulse(N(0.4), 0, 0.00025), join(bar(438 * k, r, 0.15, 2600, ratios=FREE_BAR[:6], tilt=-0.15), plate(0.34, 0.12, 0.009, r, 0.12, 2400, 1, 9000, 200) + (0.7,))), 0)
    x = mix((d, 1), (ham, 0.42, 0.003), (clack(r, 560 * k, 0.09, 0.0006, 118, 1.3, 0.2, 0.25, 4), 0.34, 0.010), (air(r, 0.42, 0.085, 700, 8500, 0.006, 0.7), 0.24, 0.016), (clack(r, 1250 * k, 0.05, 0.0004, 210, 0.7, 0.15, 0.15), 0.16, 0.115 + r.uniform(0, 0.008)))
    return record(space(x, flats(1.0, 130 + i % 3, 1.1, 1.3, 0.9), 0.17, 80), T_['riveter_fire'], (-20, 4, 0.0025, 0.07), 1.7, -44, 0.22, 34, push=7)
@sfx('riveter_stick', 5)
def _(r, i):
    """Point, bite, and the shank shuddering to a stop."""
    m = plate(0.7, 0.5, 0.016, r, 0.38, 1700, 1, 9000, 110, keep=90, tilt=0.1); sh = 820 * jit(r, 0.1); b = sum(hitpulse(N(0.3), 0.004 + 0.0085 * j * jit(r, 0.2), 0.0004, 0.42 * 0.66 ** j) for j in range(8))
    return finish(mix((struck(r, m, 0.00016, 0.4, 0.4, 0.3, 165 * jit(r, 0.1), 1.0), 1), (norm(ring(b, bar(sh, r, 0.05, 3000, ratios=FREE_BAR[:4])), 0), 0.38), (scr(r, 0.045, 900, 6500, (0, 1), (0.045, 0), grit=170, modes=m), 0.30, 0.002), (crumple(r, 0.1, 8, 0.02, 500, 4000), 0.3)), 1.8, end=-46)
@sfx('riveter_detonate', 6, q=3)
def _(r, i):
    """Little charges that go off in strings: a hard front, hardly any bottom, gone in a quarter of a second."""
    k = jit(r, 0.1); d = shot(r, 0.32, [(140, 0.12, -1), (320, 0.105, 1), (800, 0.08, 2), (2000, 0.055, 1), (5000, 0.036, 0), (11000, 0.022, -3)], (1.2, 0.00028), (300 * k, 110 * k, 0.008, 0.020, 0.8), (0.9, 0.0018), 3.0, 0.5)
    pg = norm(ring(hitpulse(N(0.3), 0, 0.0002), bar(1180 * k, r, 0.11, 4000, ratios=FREE_BAR[:4])), 0); return record(space(mix((d, 1), (pg, 0.20, 0.002), (clatter(r, 0.28, 3, (2200, 6000), (0.01, 0.05), 0.5), 0.14, 0.03)), flats(0.4, 134 + i % 2, 1.0, 0.8, 0.8, 1), 0.09, 200), T_['riveter_detonate'], (-18, 3, 0.0012, 0.03), 1.6, -40, 0.08, 70)
@sfx('riveter_mag_out', 2)
def _(r, i): return finish(mix((clack(r, 1250 * jit(r), 0.05, 0.0004, 210, 0.8, 0.2, 0.15), 0.7), (air(r, 0.36, 0.07, 1000, 8000, 0.003), 0.26, 0.012), (scr(r, 0.16, 500, 3800, (0, 0), (0.03, 1), (0.13, 0.7), (0.16, 0), grit=70, modes=plate(0.3, 0.12, 0.003, r, 0.1, 1800)), 0.45, 0.10), (clack(r, 620 * jit(r), 0.11, 0.0008, 125, 1.3, 0.15, 0.3), 0.8, 0.25)), 1.4)
@sfx('riveter_mag_in', 2)
def _(r, i): return finish(mix((scr(r, 0.035, 600, 4600, (0, 0.3), (0.025, 1), (0.035, 0), grit=80, modes=plate(0.3, 0.12, 0.003, r, 0.1, 1800)), 0.4), (clack(r, 660 * jit(r), 0.12, 0.0006, 112, 1.5, 0.3, 0.32, 4), 1.0, 0.025), (thump(0.2, 140, 58, 0.014, 0.05), 0.9, 0.025), (clack(r, 1900 * jit(r), 0.05, 0.00025, 280, 0.5, 0.3, 0.14), 0.55, 0.125), (air(r, 0.3, 0.10, 900, 7000, 0.05, 0.3), 0.20, 0.135)), 1.5)

# ── Ladle: a stoker's nozzle, held in two hands ──────────────────────────────
@sfx('ladle_start', 3, q=4)
def _(r, i): d = 0.75; e = curve(d, (0, 0), (0.05, 0.5), (0.13, 1), (0.4, 0.7), (d, 0)); return finish(mix((clack(r, 720 * jit(r), 0.08, 0.0007, 140, 1.1, 0.2, 0.22), 0.6), (air(r, 0.3, 0.06, 500, 6000, 0.01), 0.3, 0.012), (whoomp(r, d, 0.075, 1100, 0.20), 0.9, 0.01), (norm(svf(brown(d, r) + 0.5 * pink(d, r), 260 + 1700 * e, 0.8) * e, 0), 0.7, 0.03), (bubbles(r, d, 7, 90, 300, False), 0.32, 0.05), (sizzle(r, d, e), 0.09, 0.05)), 1.6, end=-40, fade=0.2)
@sfx('ladle_loop', 1, loop=True, q=5)
def _(r, i):
    """A thick rope of slag under pressure. The slaps and bubbles carry it; the hiss stays low, because this runs for ten seconds at a time."""
    d = 4.0; body = unit(lnoise(d, band(45, 420, -0.5), r)) * flicker(r, d, 3, 14, 0.35); thr = unit(lsvf(lnoise(d, band(120, 3000, -0.35), r), 520 * 2 ** (0.45 * wander(d, 7, r, True)), 1.6, 'bp')) * flicker(r, d, 6, 24, 0.4); s = np.zeros(N(d))
    for t in every(d, 0.0625, r, 0.45): add(s, burst(r, 0.17, [(85, 0.12, 1), (210, 0.10, 2), (560, 0.06, 0), (1500, 0.035, -5)], 0.005), t, r.lognormal(-0.5, 0.45), True)
    return body * 0.42 + thr * 0.34 + unit(s) * 0.44 + unit(bubbles(r, d, 48, 80, 330)) * 0.36 + unit(pops(r, d, 56, 350, 2600, True)) * 0.10 + unit(lnoise(d, band(1500, 8000, -0.5), r)) * flicker(r, d, 4, 18, 0.4) * 0.09
@sfx('ladle_stop', 2, q=5)
def _(r, i):
    d = 1.3; e = curve(d, (0, 1), (0.07, 0.6), (0.4, 0.22), (0.9, 0.05), (d, 0)); g = curve(0.35, (0, 1), (0.08, 0.5), (0.35, 0)); dr = np.zeros(N(d)); t = 0.30
    for v in (0.9, 0.6, 0.42): add(dr, glug(r, r.uniform(210, 380), 0.10), t, v); add(dr, sizzle(r, 0.16, curve(0.16, (0, 0), (0.01, 1), (0.16, 0))), t + 0.09, 0.14 * v); t += r.uniform(0.16, 0.30)
    return finish(mix((clack(r, 640 * jit(r), 0.09, 0.0007, 130, 1.2, 0.2, 0.24), 0.75), (norm(svf(brown(0.35, r), 300 + 1200 * g, 0.8) * g, 0), 0.65), (sizzle(r, d, e), 0.17), (dr, 0.15)), 1.4, end=-44, fade=0.25)
def canister(r, f=172, t=0.32): return join(bar(f * jit(r), r, t, 800, ratios=DISC[:8]), bar(f * 2.37, r, t * 0.6, 1400, ratios=DISC[:6]) + (0.6,))
@sfx('ladle_tank_out', 2)
def _(r, i): c = canister(r); return finish(mix((clack(r, 880 * jit(r), 0.07, 0.0006, 160, 1.0, 0.2, 0.2), 0.5), (air(r, 0.45, 0.10, 500, 7000, 0.006), 0.35, 0.02), (scr(r, 0.18, 300, 2800, (0, 0), (0.04, 1), (0.18, 0), grit=45, modes=c), 0.2, 0.09), (norm(ring(hitpulse(N(0.6), 0, 0.0014), c), 0), 1.0, 0.26), (thump(0.2, 120, 62, 0.015, 0.045), 1.1, 0.26), (sizzle(r, 0.5, curve(0.5, (0, 0), (0.05, 1), (0.5, 0))), 0.05, 0.10)), 1.4, end=-44)
@sfx('ladle_tank_in', 2)
def _(r, i): c = canister(r, 150, 0.24); return finish(mix((scr(r, 0.035, 300, 3200, (0, 0.3), (0.025, 1), (0.035, 0), grit=50, modes=c), 0.35), (norm(ring(hitpulse(N(0.6), 0, 0.0011), c), 0), 0.8, 0.025), (thump(0.25, 118, 52, 0.02, 0.06), 1.0, 0.025), (clack(r, 760 * jit(r), 0.1, 0.0006, 130, 1.2, 0.25, 0.28, 4), 0.8, 0.03), (clack(r, 1350 * jit(r), 0.06, 0.0003, 210, 0.8, 0.25, 0.18), 0.6, 0.155), (bubbles(r, 0.5, 5, 110, 260, False), 0.26, 0.135)), 1.5, end=-44)

# ── Notice: the paymaster's revolver ─────────────────────────────────────────
@sfx('notice_fire', 5, q=3)
def _(r, i):
    """All front: a dry crack with nothing in its way, one fat body, then the hull hands it back."""
    k = jit(r, 0.03); d = shot(r, 0.7, [(50, 0.34, -1), (115, 0.28, 1), (260, 0.22, 2), (620, 0.16, 2), (1500, 0.115, 3), (3400, 0.08, 2), (7500, 0.052, 0), (13500, 0.032, -4)], (1.6, 0.00042), (240 * k, 58 * k, 0.014, 0.055, 1.0), (1.1, 0.0042), 3.5, 0.65)
    fr = ring(hitpulse(N(0.25), 0, 0.0003), bar(905 * k, r, 0.10, 3500, ratios=FREE_BAR[:5])); x = mix((d, 1), (norm(fr, 0), 0.10, 0.003), (burst(r, 0.4, [(140, 0.22, 0), (380, 0.17, 1), (1000, 0.10, -1)], 0.004), 0.32, 0.012)); hull = taps(0.5, [(0.034, 0.8, 4200, -0.6), (0.052, 0.65, 3500, 0.7), (0.091, 0.5, 2500, -0.3), (0.137, 0.34, 1800, 0.4), (0.21, 0.2, 1200, 0)])
    w = conv(x, hull); y = space(x, flats(1.9, 138 + i % 3, 1.4, 1.9, 1.05), 0.25, 70); return record(mix((y, 1), (w / np.abs(w).max() * np.abs(x).max(), 0.26)), T_['notice_fire'], (-20, 4, 0.003, 0.09), 2.0, -46, 0.45, 32, push=8.5)
@sfx('notice_hammer', 3)
def _(r, i): return finish(mix((clack(r, 1700 * jit(r), 0.035, 0.0003, 260, 0.7, 0.15, 0.1), 0.6), (clack(r, 1150 * jit(r), 0.055, 0.0003, 190, 1.0, 0.25, 0.16, 4), 1.0, 0.048 * jit(r, 0.08))), 1.4)
@sfx('notice_open', 2)
def _(r, i):
    rod = np.zeros(N(0.3)); [add(rod, clack(r, r.uniform(1700, 2700), 0.035, 0.0003, 420, 0.5, 0.1, 0.08), t, g) for t, g in ((0, 1), (0.018, 0.6), (0.041, 0.7), (0.07, 0.4))]
    return finish(mix((clack(r, 1500 * jit(r), 0.05, 0.0004, 230, 0.8, 0.2, 0.15), 0.8), (clack(r, 830 * jit(r), 0.08, 0.0006, 150, 1.1, 0.15, 0.22), 0.8, 0.075), (scr(r, 0.05, 1200, 6000, grit=140), 0.22, 0.29), (rod, 0.13, 0.335)), 1.4)
@sfx('notice_load', 5)
def _(r, i): return finish(mix((scr(r, 0.03, 1300, 5500, (0, 0.3), (0.02, 1), (0.03, 0), grit=120, modes=bar(1900 * jit(r, 0.05), r, 0.03)), 0.32), (clack(r, 1980 * jit(r, 0.06), 0.045, 0.0005, 300, 0.8, 0.12, 0.13), 0.9, 0.022)), 1.3)
@sfx('notice_close', 2)
def _(r, i):
    tk = np.zeros(N(0.4)); t = 0.0
    for j in range(5): add(tk, clack(r, 2700 * jit(r, 0.03), 0.018, 0.0002, 420, 0.3, 0.1, 0.05), t, 0.8 * 0.8 ** j); t += 0.026 * 1.22 ** j
    return finish(mix((tk, 0.32, 0.075), (clack(r, 980 * jit(r), 0.09, 0.0004, 150, 1.2, 0.35, 0.28, 4), 1.0, 0.012), (thump(0.14, 170, 78, 0.01, 0.03), 0.7, 0.012)), 1.5)

# ── Splicer: the longbow's coil, let go of continuously ──────────────────────
COIL = ((0.25, 0.5), (0.5, 0.7), (1, 0.8), (2.003, 0.5), (3.01, 0.36), (4.98, 0.2), (7.02, 0.10))  # the partials of longbow_charge
def tearing(r, dur, rate, loop=False):
    """Air being torn: irregular snaps, each a few milliseconds of bright noise (longbow_fire has one burst of this)."""
    bank = np.stack([norm(bp(white(0.014, r), r.uniform(500, 1100), r.uniform(5000, 9500)) * dec(0.014, r.uniform(0.0016, 0.0035), 0.0002), 0) for _ in range(20)]); at = scatter(dur, rate, r); return grains(N(dur), bank, at, r.lognormal(-0.5, 0.5, len(at)), r.uniform(0.8, 1.25, len(at)), r.integers(0, 20, len(at)), loop)
@sfx('splicer_start', 3, q=4)
def _(r, i):
    d = 0.42; f = 90 + 570 * (1 - np.exp(-T(d) / 0.045)); p = phase(f * 2); x = sum(a * np.sin(p * k + r.uniform(0, 6)) for k, a in COIL); e = curve(d, (0, 0), (0.03, 0.9), (0.09, 1), (d, 0))
    return finish(mix((clack(r, 1400 * jit(r), 0.05, 0.0004, 220, 0.8, 0.2, 0.14), 0.5), (coil_snap(r, 0.06, 8000, 500, 0.005, 0.010), 0.55, 0.012), (sat(x * 0.32 * e, 1.7), 0.5), (tearing(r, d, curve(d, (0, 420), (d, 90))) * e, 0.42, 0.012), (thump(0.16, 210, 70, 0.012, 0.035), 0.55, 0.012)), 1.5, end=-40, fade=0.12)
@sfx('splicer_loop', 1, loop=True, q=6)
def _(r, i):
    d = 3.0; w = 1 + 0.006 * wander(d, 9, r, True); x = sum(a * np.sin(ptone(1320 * k * w) + r.uniform(0, 6)) for k, a in COIL); t = np.arange(N(d)) / N(d); am = 1 - 0.42 * (0.5 + 0.5 * np.sin(ptone(47 * (1 + 0.10 * wander(d, 5, r, True))))); breath = 0.82 + 0.18 * wander(d, 6, r, True)
    hum = sum(a * np.sin(2 * np.pi * round(100 * k * d) * t) for k, a in ((1, 1), (2, 0.8), (3, 0.6), (5, 0.35), (7, 0.2))); return unit(lsat(x * 0.32 * am * breath, 1.7)) * 0.34 + unit(hum) * 0.30 + unit(tearing(r, d, 150 * (1 + 0.6 * wander(d, 8, r, True)), True)) * 0.40 + unit(sparks(r, d, 190, 2400, 8000, True)) * 0.12 + unit(lnoise(d, band(200, 1400, -0.3), r)) * flicker(r, d, 6, 30, 0.45) * 0.22
@sfx('splicer_stop', 3, q=4)
def _(r, i):
    d = 0.6; f = 70 + 590 * np.exp(-T(d) / 0.10); p = phase(f * 2); x = sum(a * np.sin(p * k + r.uniform(0, 6)) for k, a in COIL) * dec(d, 0.10, 0.003)
    return finish(mix((sat(x * 0.32, 1.7), 0.7), (sparks(r, d, curve(d, (0, 420), (0.12, 120), (d, 6)), 2400, 8500), 0.32), (clack(r, 1150 * jit(r), 0.06, 0.0004, 190, 0.9, 0.2, 0.18), 0.55, 0.03), (thump(0.15, 150, 70, 0.012, 0.03), 0.4, 0.03)), 1.4, end=-42, fade=0.12)
@sfx('splicer_arc', 6, q=4)
def _(r, i):
    """The jump: a spark gap closing. Falls like the longbow's zap, a tenth of the size."""
    k = jit(r, 0.14); d = 0.24; pf = (330 + 3600 * np.exp(-T(d) / 0.018)) * k; z = np.sin(phase(pf) + 2.0 * np.sin(phase(pf * 0.503))) * dec(d, 0.030, 0.0003); return finish(mix((hp(white(0.02, r), 2200) * dec(0.02, 0.0016, 0.0001) / 3, 0.8), (z, 0.55), (tearing(r, d, curve(d, (0, 700), (0.05, 260), (d, 10))) * np.exp(-T(d) / 0.06), 0.6, 0.002), (thump(0.1, 260 * k, 120, 0.008, 0.02), 0.6), (sparks(r, d, curve(d, (0, 300), (d, 8)), 2600, 9000), 0.2, 0.02)), 1.5, end=-42, fade=0.04)
@sfx('splicer_cell_out', 2)
def _(r, i): w = sine(160 + 1100 * np.exp(-T(0.34) / 0.09)) * dec(0.34, 0.11, 0.004); return finish(mix((clack(r, 1500 * jit(r), 0.06, 0.0004, 220, 0.9, 0.2, 0.18), 0.8), (w, 0.17, 0.008), (scr(r, 0.10, 800, 5200, grit=90, modes=plate(0.18, 0.07, 0.002, r, 0.08, 2200)), 0.38, 0.06), (clack(r, 1020 * jit(r), 0.07, 0.0006, 180, 1.0, 0.2, 0.2), 0.75, 0.155)), 1.3)
@sfx('splicer_cell_in', 2)
def _(r, i): w = sine(220 + 1100 * (1 - np.exp(-T(0.4) / 0.11))) * curve(0.4, (0, 0), (0.04, 1), (0.2, 0.55), (0.4, 0)); return finish(mix((scr(r, 0.035, 900, 5600, (0, 0.3), (0.025, 1), (0.035, 0), grit=100, modes=plate(0.18, 0.07, 0.002, r, 0.08, 2200)), 0.34), (clack(r, 1180 * jit(r), 0.08, 0.0004, 165, 1.2, 0.3, 0.24, 4), 1.0, 0.025), (thump(0.15, 160, 74, 0.012, 0.035), 0.7, 0.025), (w, 0.14, 0.055), (sparks(r, 0.2, curve(0.2, (0, 160), (0.2, 10)), 2600, 8000), 0.12, 0.045)), 1.5)

# ── Feel: what falls, what splashes, what comes off ──────────────────────────
def shell_modes(r, f): return bar(f * jit(r, 0.10), r, 0.11, 6000, ratios=np.array([1, 1.47, 2.09, 2.56]), tilt=-0.45, split=0.012)
@sfx('casing_deck', 8, peak=-3)
def _(r, i):
    """Brass on plate, heard from standing height: two or three touches and a short roll. No bell in it, there are ten of these a second."""
    d = 0.5; m, p = shell_modes(r, r.uniform(2300, 3100)), plate(1.3, 0.9, 0.010, r, 0.09, 900); x = np.zeros(N(d)); t, v, g = 0.0, 1.0, r.uniform(0.07, 0.12)
    for _ in range(int(r.integers(2, 5))): h = hitpulse(N(d), t, 0.00022 * r.uniform(0.8, 1.6), 1); x += (norm(ring(h, (m[0], m[1] * r.uniform(0.3, 1.2, len(m[1])), m[2])), 0) + 0.42 * norm(ring(h, p), 0)) * v; t += g; g *= r.uniform(0.45, 0.75); v *= r.uniform(0.35, 0.55)
    if i % 2: add(x, scrape(r, 0.10, 1400, 4200, None, 60, m), min(t, 0.3), 0.10)
    return finish(x, 1.0, -3, end=-40, fade=0.05)
@sfx('casing_grate', 8, peak=-3)
def _(r, i):
    """On the bars, then through them: the last touch is a storey lower."""
    d = 0.55; m, g = shell_modes(r, r.uniform(2300, 3100)), join(bar(690 * jit(r, 0.1), r, 0.12, 3600, ratios=FREE_BAR[:4]), bar(1130 * jit(r, 0.1), r, 0.10, 3600, ratios=FREE_BAR[:4])); x = np.zeros(N(d)); t = 0.0
    for v in (1.0, r.uniform(0.35, 0.6), r.uniform(0.15, 0.3))[:int(r.integers(2, 4))]: h = hitpulse(N(d), t, 0.0002); x += (norm(ring(h, m), 0) * 0.7 + 0.6 * norm(ring(h, g), 0)) * v; t += r.uniform(0.035, 0.08)
    low = lp(norm(ring(hitpulse(N(0.2), 0, 0.0006), join(m, bar(420, r, 0.1, 1500) + (0.8,))), 0), 1900); add(x, low, t + r.uniform(0.10, 0.17), 0.34); return finish(x, 1.0, -3, end=-40, fade=0.05)
@sfx('imp_slag', 6)
def _(r, i):
    """A round into something thick at 1300 degrees: a plop, a spit of droplets, the skin closing with a hiss."""
    d = 0.6; e = curve(d, (0, 0), (0.008, 1), (0.10, 0.5), (0.32, 0.14), (d, 0)); return finish(mix((glug(r, r.uniform(130, 210), 0.13), 0.42), (thump(0.14, 190, 74, 0.012, 0.03), 0.8), (burst(r, 0.14, [(260, 0.09, 1), (700, 0.07, 0), (1900, 0.045, -2), (5000, 0.03, -5)], 0.0006), 0.55), (sizzle(r, d, e), 0.15, 0.006), (pops(r, 0.4, 9, 500, 2600), 0.30, 0.03), (glug(r, r.uniform(260, 420), 0.09), 0.11, r.uniform(0.09, 0.15))), 1.6, end=-44, fade=0.12)
@sfx('imp_brick', 6)
def _(r, i):
    """Firebrick: no ring at all. A dull crack, a piece letting go, grit running down."""
    d = 0.55; f = 430 * jit(r, 0.14); k = modal(0.12, [f, f * 1.83, f * 2.71, f * 4.1], [1, 0.8, 0.5, 0.3], [0.028, 0.020, 0.013, 0.008], 0.7); g = curve(d, (0, 0), (0.03, 420), (0.14, 170), (d, 6)); return finish(mix((norm(k, 0), 0.9), (thump(0.1, 260, 125, 0.007, 0.018), 0.8), (burst(r, 0.12, [(300, 0.05, 0), (900, 0.045, 2), (2400, 0.03, 1), (6000, 0.018, -3)], 0.0002), 0.8), (norm(crunch(r, d, g, 900, 4200), 0), 0.34, 0.012), (norm(modal(0.05, [f * 1.4, f * 2.6], [1, 0.6], [0.02, 0.012], 0.7), 0), 0.30, r.uniform(0.07, 0.17))), 1.6, end=-44, fade=0.1)
@sfx('part_off', 5, q=5)
def _(r, i):
    """Bolts shear, a hinge screams for a tenth of a second, and the piece lands."""
    d = 1.15; m = join(plate(0.5, 0.35, 0.004, r, 0.28, 1700, 1, 9000, 140, keep=120), bar(310 * jit(r, 0.12), r, 0.22, 1800, ratios=DISC[:8]) + (0.6,)); w = 0.17; v = curve(w, (0, 0.4), (0.03, 1), (w, 0.2)); sc = norm(bowed(v * 0.6, curve(w, (0, 1), (w, 0.3)), m, r, 8, 0.4), 0) * np.sin(np.pi * T(w) / w) ** 0.6
    return finish(mix((struck(r, m, 0.00022, 0.6, 0.6, 0.4, 150 * jit(r), 1.2), 1.0), (crumple(r, 0.16, 18, 0.05, 400, 4200), 0.6), (sc, 0.34, 0.012), (scr(r, 0.13, 500, 5000, (0, 1), (0.13, 0), grit=110, modes=m), 0.30, 0.01), (sparks(r, 0.3, curve(0.3, (0, 420), (0.3, 8)), 2400, 8000), 0.18, 0.01), (clatter(r, 0.85, 3 + i % 3, (420, 2600), (0.06, 0.26), 0.4, 0.5), 0.55, 0.20 + r.uniform(0, 0.06))), 1.8, end=-44, fade=0.12)
@sfx('near_miss', 6)
def _(r, i):
    """Too close: the shock itself, dry and white, with the air folding shut behind it. bolt_whizz hums past; this one snaps."""
    d = 0.36; k = jit(r, 0.12); s = nwave(d, 0.00034 * k, 0.002) * 1.2 + nwave(d, 0.0003, 0.002 + 0.0052 * k) * 0.45; n = hp(white(d, r), 1700) * fit(at0(dec(d, 0.0042, 0.0001), 0.002), N(d)); rip = norm(svf(white(d, r), 500 + 5200 * k * np.exp(-T(d) / 0.075), 1.6, 'bp') * curve(d, (0, 0), (0.004, 0.8), (0.03, 1), (0.12, 0.4), (d, 0)), 0)
    return finish(mix((s, 0.8), (n / np.abs(n).max(), 0.8), (rip, 0.85), (thump(0.09, 330 * k, 130, 0.008, 0.016), 0.3, 0.003)), 1.5, end=-42, fade=0.05)

# More takes of older impacts, numbered after the shipped ones (python build.py --more). The first takes stay byte for byte what they were.
def salt_deep(r): d = 0.6; e = curve(d, (0, 1), (0.03, 0.7), (0.2, 0.2), (d, 0)); return finish(mix((thump(0.24, 150, 62, 0.016, 0.045), 1.0), (burst(r, 0.26, [(140, 0.15, 3), (420, 0.11, 1), (1300, 0.07, -2), (4000, 0.04, -6)], 0.0006), 0.8), (norm(crunch(r, d, 2600 * e, 700, 4200), 0), 0.6, 0.006), (norm(crunch(r, d, curve(d, (0, 0), (0.16, 320), (d, 10)), 1500, 5000), 0), 0.34, 0.05)), 1.5, end=-46, fade=0.12)
def salt_crust(r): d = 0.4; f = 760 * jit(r, 0.12); return finish(mix((norm(modal(0.09, [f, f * 1.9, f * 3.1], [1, 0.7, 0.4], [0.02, 0.013, 0.008], 0.7), 0), 0.8), (burst(r, 0.12, [(300, 0.06, 0), (900, 0.05, 2), (2800, 0.035, 2), (7000, 0.025, 0)], 0.0002), 0.9), (norm(crunch(r, d, curve(d, (0, 1800), (0.05, 700), (d, 12)), 2200, 9000), 0), 0.45, 0.004), (thump(0.1, 230, 110, 0.008, 0.02), 0.5)), 1.5, end=-46, fade=0.08)
def robot_hollow(r): m = join(bar(330 * jit(r, 0.12), r, 0.16, 1500, ratios=DISC[:8]), plate(0.42, 0.3, 0.0024, r, 0.14, 1600, 1, 7000, 150) + (0.6,)); return finish(mix((struck(r, m, 0.00026, 0.35, 0.35, 0.2, 130 * jit(r), 1.3), 1), (crumple(r, 0.14, 16, 0.045, 350, 2800), 0.55, 0.002), (sparks(r, 0.26, curve(0.26, (0, 700), (0.26, 14)), 1900, 6500), 0.34, 0.01), (clatter(r, 0.3, 2, (900, 2400), (0.03, 0.07)), 0.12, 0.05)), 1.9, end=-44)
def armor_dead(r): m = plate(0.6, 0.5, 0.040, r, 0.34, 1700, 1, 9000, 200, keep=60, tilt=0.1); return finish(mix((struck(r, m, 0.00026, 0.4, 0.5, 0.3, 118 * jit(r), 1.3), 1), (norm(sine(2100 * (1 - 0.45 * T(0.16) / 0.16) * jit(r, 0.1)) * dec(0.16, 0.03, 0.002), 0), 0.10, 0.004), (scr(r, 0.05, 1200, 6000, (0, 1), (0.05, 0), grit=150), 0.22, 0.003)), 1.9, end=-46, fade=0.05)
MORE = {'imp_salt': (5, [salt_deep, salt_crust, salt_deep, salt_crust]), 'imp_robot': (7, [robot_hollow] * 3), 'imp_armor': (6, [armor_dead] * 3)}

# ── The company store, mastery, requisitions: flat on the ui bus, like sfx_run ─
@sfx('store_open', 1, q=6)
def _(r, i):
    """A counter shutter going up: slats over the roller, faster and faster, home against the stop, and the lamp above the counter."""
    d = 1.6; out = np.zeros((2, N(d))); add(out, two(latch(r, 1250, 180)), 0, 0.55); t = 0.09
    for k in range(13): add(out, stereo(clack(r, 900 * jit(r, 0.12), 0.05, 0.0006, 170 * jit(r, 0.1), 0.9, 0.12, 0.14), r.uniform(-0.6, 0.6)), t, 0.30 + 0.022 * k); t += 0.062 * 0.915 ** k + 0.008
    add(out, two(scrape(r, t - 0.09, 400, 3200, None, 40, plate(1.8, 0.4, 0.0016, r, 0.16, 1200, keep=120))), 0.09, 0.22); add(out, two(latch(r, 560, 112, 0.0009)), t, 1.0); add(out, two(thump(0.3, 112, 54, 0.02, 0.06)), t, 0.8); add(out, two(tone(hz('E3'), 0.7, 0.2, ((1, 1), (2, 0.4), (3.01, 0.15)), 0.015)), t + 0.05, 0.26); return finish(space(out, steelroom(0.8, 31, 180, 2), 0.16, 200), 1.2, end=-48, fade=0.25)
@sfx('store_buy', 1, q=6)
def _(r, i):
    """Signed for: the stamp comes down on the pad of forms, then the till, whose bell has been hit too often to ring for long."""
    d = 1.6; out = np.zeros(N(d)); add(out, latch(r, 480, 108, 0.0014), 0.0, 0.9); add(out, thump(0.25, 135, 58, 0.018, 0.05), 0.0, 1.0); add(out, burst(r, 0.09, [(300, 0.05, 0), (900, 0.04, 0), (2500, 0.025, -5)], 0.001), 0.0, 0.5); add(out, clack(r, 1500, 0.03, 0.0005, 240, 0.7, 0.1, 0.1), 0.10, 0.3); t = 0.34
    add(out, latch(r, 1500, 230), t, 0.55); add(out, latch(r, 1050, 170), t + 0.07, 0.7); bell = (np.array([1318.5, 1323, 2660, 3730, 5290]), np.array([1, 0.8, 0.5, 0.3, 0.15]), np.array([0.55, 0.5, 0.3, 0.2, 0.1])); add(out, norm(ring(hitpulse(N(0.8), 0, 0.0005), bell), 0), t + 0.085, 0.13); add(out, scrape(r, 0.12, 400, 3000, None, 60, plate(0.4, 0.3, 0.003, r, 0.1, 1500)), t + 0.10, 0.25); add(out, latch(r, 700, 130, 0.0008), t + 0.23, 0.75); add(out, clatter(r, 0.25, 5, (1300, 3000), (0.015, 0.04), 0.4), t + 0.235, 0.22)
    return finish(space(out, steelroom(0.8, 32, 170, 2), 0.15, 200), 1.25, end=-48, fade=0.25)
@sfx('store_deny', 2)
def _(r, i):
    """The drawer does not open: pulled once against its lock, and the relay says no."""
    b = lp(hp(sat(pulse(np.full(N(0.17), 155.6), width=0.22) + 0.7 * pulse(np.full(N(0.17), 164.8), width=0.22), 2) * curve(0.17, (0, 0), (0.006, 1), (0.15, 0.9), (0.17, 0)), 170), 2400); return finish(mix((latch(r, 620 * jit(r), 120, 0.0009), 0.9), (latch(r, 540, 105, 0.0009), 0.6, 0.075), (norm(b, 0), 0.34, 0.10)), 1.3, end=-42)
@sfx('scrip_pay', 1, q=6)
def _(r, i):
    """Pay: stamped tin tokens tipped into a tray. They do not ring, which is how you know. The counter ticks them off and stops."""
    d = 1.7; out = np.zeros((2, N(d)))
    for t in np.sort(r.beta(1.5, 2.2, 26)) * 0.85 - 0.06: t = max(t, 0.0); f = r.uniform(950, 2100); m = bar(f, r, 0.028, 2600, ratios=DISC[:5], tilt=-0.5); y = norm(ring(hitpulse(N(0.12), 0, r.uniform(0.0005, 0.0012)), m), 0); add(out, stereo(y, r.uniform(-0.5, 0.5)), t, r.uniform(0.25, 0.7)); add(out, stereo(y, 0.2), t + r.uniform(0.02, 0.05), 0.14)
    add(out, two(scrape(r, 0.7, 500, 2600, None, 30, plate(0.4, 0.3, 0.002, r, 0.06, 1500))), 0.05, 0.14); [add(out, two(clack(r, 2000, 0.018, 0.0003, 330, 0.6, 0.05, 0.06)), 0.10 + 0.078125 * k, 0.24) for k in range(11)]; add(out, two(latch(r, 760, 140, 0.0008)), 1.0, 0.6); add(out, two(tone(hz('B3'), 0.5, 0.09)), 1.0, 0.07); return finish(space(out, steelroom(0.7, 33, 190, 2), 0.13, 220), 1.2, end=-46, fade=0.2)
def strain(r, dur): return norm(bowed(np.full(N(dur), 0.45), curve(dur, (0, 0.3), (dur, 1)), bar(420, r, 0.12, 2200, ratios=DISC[:5]), r, 8, 0.2) * np.sin(np.pi * T(dur) / dur), 0)
@sfx('mastery_level', 1, q=6)
def _(r, i):
    """A fitting run home: three pulls on the ratchet, the wrench gives its click, and one struck E because somebody in the armoury approves."""
    d = 1.9; out = np.zeros(N(d)); t = 0.0
    for p in range(3):
        for k in range(4 - p): add(out, clack(r, (2100 - 160 * p) * jit(r, 0.03), 0.02, 0.0003, 340 - 30 * p, 0.6, 0.08, 0.07), t, 0.20 + 0.05 * p); t += 0.026 + 0.010 * p
        t += 0.055
    add(out, strain(r, 0.12), t - 0.07, 0.14); add(out, latch(r, 1250, 185), t, 1.0); add(out, thump(0.2, 140, 70, 0.014, 0.04), t, 0.75); add(out, strike(r, 'E4', 1, 1.2, 1.2), t + 0.05, 0.50); add(out, strike(r, 'B4', 1, 1.2, 0.9), t + 0.055, 0.26); return finish(space(out, steelroom(1.0, 34, 160, 2), 0.18, 180), 1.15, end=-48, fade=0.35)
@sfx('requisition', 1, q=6)
def _(r, i):
    """A crate is set down in front of you and both catches are thrown."""
    d = 1.7; out = np.zeros((2, N(d))); wood = (np.array([92, 141, 206, 288, 395, 540.]), np.array([1, .9, .7, .5, .35, .25]), np.array([.13, .11, .09, .07, .05, .04])); add(out, two(norm(ring(hitpulse(N(0.4), 0, 0.003) + hitpulse(N(0.4), 0.03, 0.003, 0.5), wood), 0)), 0, 0.9); add(out, two(thump(0.4, 104, 46, 0.025, 0.08)), 0, 0.8); add(out, two(clatter(r, 0.3, 3, (900, 2600), (0.02, 0.07))), 0.02, 0.16)
    for t, p in ((0.30, -0.6), (0.43, 0.6)): add(out, stereo(latch(r, 1350, 200), p), t, 0.75)
    add(out, two(puff(r, 0.4, 0.07)), 0.45, 0.14); add(out, two(strike(r, 'E3', 1, 1.1, 1.3)), 0.47, 0.40); add(out, two(strike(r, 'B3', 1, 1.1, 1.0)), 0.475, 0.26); return finish(space(out, steelroom(0.9, 35, 150, 2), 0.17, 180), 1.2, end=-48, fade=0.3)
