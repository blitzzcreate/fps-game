"""The player's body and everything bullets touch."""
from parts import *
from sfx_guns import cloth, jit

def deckplate(r, t0=0.24): return plate(r.uniform(1.3, 1.9), r.uniform(0.9, 1.2), 0.010, r, t0, 620, 1.1, 7000, 40)
def box_modes(r, f=98, t=0.10): return (np.array([f, f * 1.47, f * 2.13, f * 2.9]) * jit(r, 0.05), np.array([1, 0.6, 0.4, 0.25]), np.array([t, t * 0.8, t * 0.6, t * 0.5]))
def gear(r, dur=0.22, g=1.0): return mix((cloth(r, dur, 300, 2200), 0.4 * g), (clatter(r, dur, 3, (2600, 6500), (0.01, 0.04), 0.6), 0.2 * g))
def boot(r, plate_m, box, toe=0.062, hard=0.0009, dur=0.34, scuff=0.12, w=1.0, dead=1.0):
    """Heel, then sole: a hard rubber edge on steel. The plate gives the clank, the hollow deck underneath the weight."""
    n = N(dur); t2 = toe * jit(r, 0.15); f = hitpulse(n, 0.0005, hard, 1) + hitpulse(n, t2, hard * 1.8, 0.45); g = hitpulse(n, 0.0005, hard * 3, 1) + hitpulse(n, t2, hard * 4, 0.6); a, b = norm(ring(f, plate_m), 0), norm(ring(g, box), 0)
    tk = lambda k, v: norm(modal(0.05, [1350 * jit(r, 0.15), 2300 * jit(r, 0.15), 3900 * jit(r, 0.1)], [1, 0.7, 0.35], [0.028, 0.02, 0.012], 0.8), 0) * v; sl = burst(r, 0.05, [(400, 0.03, 0), (1200, 0.025, 1), (3200, 0.018, -1), (7000, 0.012, -6)], 0.0003); s = scrape(r, 0.05, 500, 3600, None, 60); return mix((a, 0.85), (b, 0.8 * w), (tk(1, 1), 0.30), (tk(1, 1), 0.13, t2), (sl, 0.42), (sl, 0.24, t2), (s, scuff * 0.35, toe * 0.35), dur=dur)
@sfx('step_metal', 7)
def _(r, i): return finish(mix((boot(r, deckplate(r), box_modes(r)), 1), (gear(r), 0.045, 0.02)), 1.4, end=-46)
@sfx('step_grate', 7)
def _(r, i):
    dur = 0.36; m = join(*[bar(f * jit(r, 0.06), r, 0.20, 3200, ratios=FREE_BAR[:6], tilt=-0.25) for f in (330, 495, 720)]); t2 = 0.06 * jit(r, 0.15); f = hitpulse(N(dur), 0.0005, 0.0007) + hitpulse(N(dur), t2, 0.0013, 0.45)
    for k in range(7): f += hitpulse(N(dur), r.uniform(0.008, 0.11), 0.0003, r.uniform(0.05, 0.22))
    return finish(mix((norm(ring(f, m), 0), 0.95), (norm(ring(hitpulse(N(dur), 0.0005, 0.003), box_modes(r, 128, 0.07)), 0), 0.45), (norm(ring(f, bar(2700 * jit(r, 0.1), r, 0.07, 6000)), 0), 0.16), (burst(r, 0.05, [(500, 0.03, 0), (1600, 0.022, 0), (4500, 0.015, -4)], 0.0003), 0.35), (gear(r), 0.045, 0.02)), 1.4, end=-46)
def crunch(r, dur, dens, lo=1300, hi=8500, big=0.3):
    """Salt crust breaking: thousands of tiny fractures, a few larger plates among them."""
    m = 40; gl = N(0.009); bank = np.stack([fades(res(white(0.009, r), lo * (hi / lo) ** r.random(), r.uniform(1.0, 4)) * dec(0.009, r.uniform(0.0003, 0.0022)), 0.0001, 0.001) for _ in range(m)]); bank /= np.abs(bank).max(1, keepdims=True); at = scatter(dur, dens, r); g = r.lognormal(-1.6, 0.9, len(at)); rt = r.uniform(0.6, 1.5, len(at)); b = r.random(len(at)) < big * 0.1; g[b] *= 2.6; rt[b] *= 0.5; return grains(N(dur), bank, at, g, rt, r.integers(0, m, len(at)))
@sfx('step_salt', 6)
def _(r, i): d = 0.34; e = curve(d, (0, 0), (0.008, 1), (0.05, 0.35), (0.075, 0.25), (0.1, 0.85), (0.17, 0.3), (d, 0)); return finish(mix((norm(crunch(r, d, 5200 * e), 0), 0.85), (norm(bp(white(d, r), 700, 4200) * e, 0), 0.22), (thump(0.16, 130, 62, 0.012, 0.03), 0.55), (gear(r), 0.10, 0.02)), 1.3, end=-48)
@sfx('jump', 4)
def _(r, i): return finish(mix((boot(r, deckplate(r, 0.13), box_modes(r, 110, 0.07), 0.03, 0.0011, 0.26, 0.3), 0.8), (scrape(r, 0.07, 700, 4200, None, 80), 0.22, 0.01), (cloth(r, 0.24, 250, 2400, 18), 0.30, 0.02), (whoosh(r, 0.22, 200, 800, 0.35), 0.18, 0.03)), 1.3, end=-46)
@sfx('land_light', 5)
def _(r, i): p, b = deckplate(r, 0.28), box_modes(r, 88, 0.13); return finish(mix((boot(r, p, b, 0.028, 0.0010), 1), (boot(r, p, b, 0.035, 0.0010), 0.75, 0.020 * jit(r, 0.4)), (gear(r, 0.3, 1.4), 0.10, 0.015), (thump(0.2, 115, 64, 0.015, 0.035), 0.7)), 1.6, end=-46)
@sfx('land_hard', 5)
def _(r, i): p, b = plate(2.6, 2.0, 0.010, r, 0.7, 520, 1.0, 6000, 25), box_modes(r, 66, 0.24); return finish(space(mix((boot(r, p, b, 0.020, 0.0010, 0.7), 1), (boot(r, p, b, 0.026, 0.0010, 0.6), 0.85, 0.016), (thump(0.4, 125, 44, 0.022, 0.075), 1.1), (burst(r, 0.2, [(150, 0.14, 1), (450, 0.1, 1), (1300, 0.06, 0), (4000, 0.035, -4)], 0.0004), 0.5), (gear(r, 0.45, 1.6), 0.13, 0.02), (clatter(r, 0.6, 5, (700, 3600), (0.03, 0.15)), 0.14, 0.05), (servo(r, 0.3, 90, 210, 7), 0.05, 0.05)), steelroom(0.6, 1), 0.14), 1.8, end=-48, fade=0.08)
@sfx('slide_start', 4)
def _(r, i):
    p = plate(1.8, 1.2, 0.009, r, 0.3, 900, 1, 9000, 60); d = 0.5; e = curve(d, (0, 0), (0.015, 1), (0.16, 0.6), (d, 0)); rub = np.abs(lp(r.standard_normal(N(d)), 55)); rub = rub / np.percentile(rub, 95); s = bp(white(d, r), 450, 8000) * (0.3 + rub ** 1.5) * e; y = 0.6 * norm(ring(s, p), 0) + 0.35 * norm(s, 0); return finish(mix((boot(r, p, box_modes(r, 84, 0.13), 0.035, 0.0011), 0.95), (thump(0.2, 130, 62, 0.018, 0.04), 0.75), (y, 0.55, 0.012), (gear(r, 0.35, 1.5), 0.10, 0.02), (sparks(r, 0.45, curve(0.45, (0, 60), (0.05, 420), (0.45, 12))), 0.14, 0.015)), 1.5, end=-46)
@sfx('slide_loop', 1, loop=True, q=4)
def _(r, i):
    d = 2.0; n = N(d); p = plate(1.8, 1.2, 0.009, r, 0.22, 800, 1, 9000, 60); c = np.abs(lnoise(d, band(8, 70), r)); c = c / np.percentile(c, 95); w = 0.75 + 0.25 * wander(d, 5, r, True); x = lnoise(d, band(350, 7000, -0.15), r) * (0.35 + 0.85 * c ** 1.6) * w; rub = lnoise(d, band(120, 900, -0.5), r) * (0.7 + 0.3 * wander(d, 9, r, True)); hits = np.zeros(n); at = r.uniform(0, d, 22)
    for t in at: add(hits, hitpulse(N(0.01), 0, r.uniform(0.0003, 0.0012), r.lognormal(-0.8, 0.6)), t, 1, True)
    grit = sparks(r, d, 420, 2600, 10000, True); return unit(lring(x, p)) * 0.55 + unit(x) * 0.5 + unit(rub) * 0.32 + unit(lring(hits, p)) * 0.32 + unit(grit) * 0.20
@sfx('dash', 3)
def _(r, i): return finish(mix((clack(r, 1500 * jit(r), 0.04, 0.0005, 190, 1.0, 0.2, 0.14), 0.35), (air(r, 0.42, 0.09, 500, 9000, 0.006, 0.8), 0.7, 0.008), (whoosh(r, 0.34, 220, 1900, 0.28, 0.9, 1.4), 0.8), (thump(0.22, 150, 60, 0.02, 0.05), 0.75, 0.004), (cloth(r, 0.3, 300, 2600), 0.3)), 1.5, end=-46)
@sfx('mantle', 3)
def _(r, i): p = deckplate(r, 0.14); hand = lambda: mix((norm(ring(hitpulse(N(0.25), 0, 0.004), p), 0), 0.6), (burst(r, 0.08, [(300, 0.05, 0), (900, 0.04, 0), (2500, 0.025, -5)], 0.001), 0.7)); return finish(mix((hand(), 0.8), (hand(), 0.6, 0.05), (cloth(r, 0.45, 200, 2600, 14), 0.26, 0.08), (scrape(r, 0.2, 500, 3800, None, 50, p), 0.3, 0.17), (boot(r, p, box_modes(r), 0.05), 0.7, 0.40), (gear(r, 0.4, 1.2), 0.2, 0.1)), 1.3, end=-46)
@sfx('hurt', 5)
def _(r, i): m = plate(0.4, 0.3, 0.003, r, 0.07, 1500); f = hitpulse(N(0.3), 0, 0.0012); return finish(mix((thump(0.26, 210, 62, 0.014, 0.05), 1.0), (norm(ring(f, m), 0), 0.45), (burst(r, 0.16, [(250, 0.09, 1), (700, 0.07, 1), (1800, 0.05, 0), (4500, 0.03, -4)], 0.0006), 0.75), (gear(r, 0.26, 1.3), 0.06, 0.015)), 2.2, end=-46)
@sfx('heartbeat_loop', 1, loop=True)
def _(r, i):
    d = 1.5; x = np.zeros(N(d)); b = lambda f, g: mix((thump(0.26, f * 1.5, f, 0.03, 0.055, 1, 2.2, 0.008), g), (bp(white(0.2, r), 90, 420) * dec(0.2, 0.03, 0.006), 0.05 * g))
    for k in (0, 1): add(x, b(54, 1.0), 0.02 + k * 0.75, 1, True); add(x, b(68, 0.72), 0.27 + k * 0.75, 1, True)
    return lsat(norm(x, 0), 1.6)
@sfx('heal', 2)
def _(r, i): t = sum(modal(0.9, [f, f * 2.0, f * 3.01], [0.6, 0.25, 0.1], [0.9, 0.6, 0.3], at=np.full(3, 0.10 + 0.075 * k)) * 0.8 ** k for k, f in enumerate((329.6, 493.9, 659.3))); return finish(mix((clack(r, 2100, 0.04, 0.0004, 260, 0.8, 0.2, 0.14), 0.55), (air(r, 0.42, 0.11, 1800, 11000), 0.5, 0.03), (t, 0.35), (thump(0.2, 140, 70, 0.02, 0.05), 0.4)), 1.2, end=-50)
@sfx('pickup_ammo', 3)
def _(r, i): p = plate(0.16, 0.06, 0.0016, r, 0.06, 2500); return finish(mix((clack(r, 1450 * jit(r), 0.055, 0.0006, 200, 1.0, 0.2, 0.16), 0.9), (clack(r, 2200 * jit(r), 0.05, 0.0004, 280, 0.7, 0.2, 0.14), 0.8, 0.075 * jit(r, 0.2)), (scrape(r, 0.12, 900, 5200, None, 90, p), 0.35, 0.02), (cloth(r, 0.28), 0.14, 0.04), (clatter(r, 0.25, 4, (2600, 5200), (0.02, 0.06)), 0.25, 0.03)), 1.4, end=-46)
@sfx('pickup_health', 2)
def _(r, i): return finish(mix((clack(r, 1150 * jit(r), 0.06, 0.0009, 210, 1.0, 0.15, 0.16), 0.8), (clack(r, 2700 * jit(r), 0.05, 0.0003, 380, 0.5, 0.2, 0.12), 0.5, 0.085), (cloth(r, 0.26), 0.13, 0.03), (modal(0.5, [659.3, 987.8, 1318], [0.5, 0.35, 0.15], [0.45, 0.35, 0.2]), 0.22, 0.1)), 1.2, end=-48)
@sfx('player_death', 1, q=4)
def _(r, i): p, b = plate(2.6, 2.0, 0.010, r, 0.6, 420, 1.0, 4000, 25), box_modes(r, 62, 0.25); d = 3.2; tone = (sine(110 * np.exp(-T(d) / 1.6) + 28) * 0.6 + lp(saw(55 * np.exp(-T(d) / 1.6) + 14), 400) * 0.5) * dec(d, 0.8, 0.03); return finish(space(mix((boot(r, p, b, 0.05, 0.004, 0.9), 1), (boot(r, p, b, 0.09, 0.005, 0.9), 0.8, 0.31), (thump(0.8, 110, 34, 0.04, 0.2), 1.1), (gear(r, 0.7, 1.6), 0.3, 0.05), (clatter(r, 1.0, 6, (900, 4200), (0.03, 0.2)), 0.2, 0.33), (tone, 0.55, 0.1)), steelroom(1.0, 2, 90), 0.2), 1.6, end=-50, fade=0.6)
@sfx('fall_wind', 1, loop=True)
def _(r, i): d = 3.0; w = wander(d, 3, r, True); a = lsvf(lnoise(d, band(60, 9000, -0.5), r), 700 * 2 ** (0.9 * w), 0.8, 'lp'); fl = 0.6 + 0.4 * lnoise(d, band(6, 24), r).clip(-1.5, 1.5) / 1.5; h = lnoise(d, band(1500, 8000, -0.2), r) * (0.6 + 0.4 * wander(d, 6, r, True)); return unit(a * fl) + unit(h) * 0.28

# ── Impacts ──────────────────────────────────────────────────────────────────
def struck(r, m, w, dur, spall=0.5, tick=0.3, bodyf=240, bodyg=0.5): f = hitpulse(N(dur), 0.0004, w); return mix((norm(ring(f, m), 0), 0.85), (burst(r, 0.12, [(500, 0.05, -4), (1500, 0.045, 0), (4000, 0.035, 0), (9000, 0.02, -2)], 0.0001), spall), (norm(hp(white(0.006, r), 5000) * dec(0.006, 0.0009, 0.00005), 0), tick), (thump(0.08, bodyf * 1.8, bodyf, 0.005, 0.014), bodyg), dur=dur)
@sfx('imp_metal', 7, q=2)
def _(r, i):
    """Three thick, dead plates and four thin ones that sing."""
    thin = i % 2 == 0; a = r.uniform(0.6, 1.4); m = plate(a, a * r.uniform(0.5, 0.9), r.uniform(0.004, 0.006) if thin else r.uniform(0.009, 0.014), r, r.uniform(0.55, 0.95) if thin else r.uniform(0.2, 0.32), 1700, 1, 14000, 200, keep=170, tilt=0.4); s = struck(r, m, 0.00006, 0.7, 0.4, 0.35, 230 * jit(r, 0.2), 0.5); y = norm(ring(hitpulse(N(0.7), 0, 0.00006), m), 0); return finish(mix((s, 1), (y, 0.45), (crumple(r, 0.08, 7, 0.012, 1500, 8000), 0.3), (sparks(r, 0.35, curve(0.35, (0, 300), (0.35, 4)), 3500, 11000), 0.08, 0.012)), 1.6, end=-48, fade=0.08)
@sfx('imp_grate', 6)
def _(r, i): m = join(*[bar(f * jit(r, 0.1), r, 0.34, 4500, ratios=FREE_BAR[:6], tilt=-0.1) for f in (520, 840, 1310, 1900)]); x = struck(r, m, 0.00008, 0.6, 0.45, 0.3, 280, 0.4); f = sum(hitpulse(N(0.5), t, 0.0002, g) for t, g in zip(np.sort(r.uniform(0.010, 0.16, 9)), np.linspace(0.32, 0.05, 9) * r.uniform(0.6, 1.3, 9))); return finish(mix((x, 1), (norm(ring(f, m), 0), 0.30)), 1.5, end=-48, fade=0.06)
@sfx('imp_salt', 5)
def _(r, i): d = 0.55; e = curve(d, (0, 1), (0.02, 0.8), (0.12, 0.25), (0.3, 0.08), (d, 0)); return finish(mix((thump(0.2, 200, 84, 0.012, 0.03), 0.8), (burst(r, 0.22, [(200, 0.12, 2), (600, 0.09, 1), (1800, 0.06, 0), (5000, 0.045, -2)], 0.0004), 0.75), (norm(crunch(r, d, 5200 * e, 1200, 7500), 0), 0.7, 0.003), (norm(hp(white(d, r), 3500) * e ** 2, 0), 0.14, 0.02), (norm(crunch(r, d, curve(d, (0, 0), (0.1, 260), (d, 20)), 2500, 9000), 0), 0.2, 0.03)), 1.5, end=-48, fade=0.12)
@sfx('imp_robot', 7, q=2)
def _(r, i):
    """What the player hears most when shooting well: a hard tonk, the shell crumpling, something electrical giving up."""
    m = join(plate(0.36, 0.26, 0.0032, r, 0.12, 2400, 1, 11000, 200, tilt=0.3), bar(620 * jit(r, 0.16), r, 0.10, 2600, ratios=DISC[:8]) + (0.7,)); return finish(mix((struck(r, m, 0.00010, 0.3, 0.5, 0.35, 180 * jit(r, 0.15), 1.0), 1), (crumple(r, 0.12, 14, 0.030, 600, 5000), 0.55, 0.001), (burst(r, 0.12, [(300, 0.07, 0), (900, 0.055, 1), (2600, 0.04, 0), (7000, 0.025, -4)], 0.0002), 0.4), (sparks(r, 0.2, curve(0.2, (0, 520), (0.2, 12)), 2200, 8000), 0.30, 0.006), (clatter(r, 0.3, 2, (2400, 5200), (0.02, 0.06)), 0.05, 0.03)), 1.9, end=-46)
@sfx('imp_armor', 6, q=2)
def _(r, i): m = plate(0.9, 0.7, 0.028, r, 0.36, 1900, 1, 12000, 150, keep=90, tilt=0.25); return finish(mix((struck(r, m, 0.00014, 0.55, 0.45, 0.45, 150 * jit(r), 0.9), 1), (norm(sine(3600 * (1 - 0.35 * T(0.22) / 0.22) * jit(r, 0.12)) * dec(0.22, 0.045, 0.002), 0), 0.13, 0.004), (sparks(r, 0.2, curve(0.2, (0, 260), (0.2, 5)), 3500, 11000), 0.12, 0.01)), 1.9, end=-48, fade=0.05)
@sfx('imp_shield', 5)
def _(r, i): m = plate(1.5, 1.0, 0.020, r, 0.8, 900, 1, 9000, 70, keep=120, tilt=0.15); return finish(mix((struck(r, m, 0.00018, 0.9, 0.4, 0.35, 120 * jit(r), 1.0), 1), (norm(ring(hitpulse(N(0.9), 0, 0.0005), bar(216 * jit(r), r, 0.7, 1200, ratios=DISC[:7])), 0), 0.45)), 1.8, end=-48, fade=0.2)
@sfx('imp_glass', 4)
def _(r, i):
    d = 0.7; x = np.zeros(N(d)); crk = hp(white(0.02, r), 2500) * dec(0.02, 0.003, 0.00005)
    for _ in range(26): t = r.exponential(0.075); f = r.uniform(2600, 9500); add(x, modal(0.25, f * np.array([1, 1.62, 2.41]), [1, 0.5, 0.3], r.uniform(0.03, 0.12)), t, r.uniform(0.1, 0.6) * math.exp(-t / 0.25))
    return finish(mix((norm(crk, 0), 1), (norm(x, 0), 0.7), (thump(0.08, 420, 220, 0.005, 0.01), 0.4)), 1.3, end=-46)
@sfx('ricochet', 6)
def _(r, i):
    d = r.uniform(0.45, 0.8); u = T(d) / d; f0 = r.uniform(2100, 3900); f = f0 * (1 - r.uniform(0.35, 0.6) * u ** r.uniform(0.6, 1.1)) * (1 + 0.035 * np.sin(phase(r.uniform(38, 70) * (1 - 0.5 * u)))); p = phase(f); w = np.sin(p) + 0.45 * np.sin(2.02 * p) + 0.22 * np.sin(3.05 * p); fl = 1 - 0.55 * (0.5 + 0.5 * np.sin(phase(r.uniform(38, 70) * (1 - 0.5 * u)))); nz = svf(white(d, r), f, 9, 'bp'); y = (w * 0.6 + nz * 0.9) * fl * curve(d, (0, 0.25), (0.05, 1), (d * 0.5, 0.45), (d, 0)); a = plate(0.7, 0.5, 0.008, r, 0.10, 1800, 1, 12000, 200, tilt=0.4); return finish(space(mix((struck(r, a, 0.00006, 0.2, 0.5, 0.4, 260, 0.3), 0.55), (y, 0.55, 0.004)), flats(0.8, 70, 1.0, 1.6, 1, 1), 0.10, 500), 1.2, end=-44)
@sfx('bolt_whizz', 5)
def _(r, i):
    d = 0.42; t = T(d) - 0.12; v, b = r.uniform(110, 160), r.uniform(0.8, 1.8); dist = np.sqrt(b * b + (v * t) ** 2); dop = 1 / (1 + (v * v * t / dist) / 343 * 0.85); a = (b / dist) ** 1.1; p = phase(190 * r.uniform(0.9, 1.2) * dop); hum = sat(np.sin(p) + 0.6 * np.sin(2.01 * p) + 0.4 * np.sin(3.03 * p), 1.5); n = svf(pink(d, r), np.clip(2400 * dop, 200, 9000), 0.9, 'bp'); ck = nwave(d, 0.0003, 0.12) + hp(white(d, r), 2500) * np.where(t > 0, np.exp(-np.maximum(t, 0) / 0.006), 0) * 0.5; return finish(fades(unit(hum) * a * 0.32 + unit(n) * a * 0.55 + ck * 0.9, 0.02, 0.1), 1.4, end=-44)

# ── Feedback the player feels rather than notices ────────────────────────────
@sfx('hitmark', 4, q=2)
def _(r, i): return finish(mix((modal(0.07, [2350 * jit(r, 0.03), 3480, 5200], [1, 0.55, 0.3], [0.035, 0.028, 0.02], 0.8), 0.8), (norm(bp(white(0.03, r), 1800, 8000) * dec(0.03, 0.004, 0.0001), 0), 0.7), (thump(0.05, 520, 260, 0.005, 0.010), 0.55)), 1.6, end=-44, fade=0.01)
@sfx('hitmark_crit', 4, q=2)
def _(r, i): return finish(mix((modal(0.26, np.array([2637, 3951, 5274, 7902]) * jit(r, 0.004), [1, 0.7, 0.3, 0.15], [0.16, 0.13, 0.08, 0.05], 0.8), 0.6), (norm(bp(white(0.04, r), 1500, 9000) * dec(0.04, 0.005, 0.0001), 0), 0.8), (thump(0.08, 420, 170, 0.008, 0.018), 0.8), (clatter(r, 0.12, 3, (3000, 7000), (0.01, 0.04)), 0.22, 0.01)), 1.6, end=-46, fade=0.03)
@sfx('killconfirm', 3, q=2)
def _(r, i): return finish(mix((thump(0.22, 200, 72, 0.016, 0.05), 1.0), (norm(ring(hitpulse(N(0.7), 0, 0.0004), (np.array([329.6, 493.9, 659.3, 987.8, 1481, 2637]), np.array([0.8, 1, 0.7, 0.5, 0.25, 0.15]), np.array([0.5, 0.5, 0.42, 0.3, 0.2, 0.1]))), 0), 0.42), (norm(bp(white(0.05, r), 900, 7000) * dec(0.05, 0.007, 0.0001), 0), 0.65)), 1.5, end=-46, fade=0.08)
