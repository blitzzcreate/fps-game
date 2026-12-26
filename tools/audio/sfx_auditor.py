"""The Auditor: a straddle crane on rails. Foreman is a diesel that growls; she is electric, struck steel and clockwork, everything on an even count.
Her figure, here and in the score, is a tally: four equal strokes and a fifth that falls a tritone."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_machines import whine, slab, groan, lattice, horns
from sfx_char import roar, pops, bubbles, sizzle, whoomp, gush, flicker
from voicing import STEEL, HUGE, BANG

A2, EB2 = 110.0, 77.78; TICK = 0.3125  # an eighth note of the score
def whistle(r, dur, f, rel=0.12):
    """Compressed air through steel pipes, five to a chord: speaks at once, never bends."""
    t = T(dur); e = curve(dur, (0, 0), (0.018, 1), (0.06, 0.86), (dur - rel, 0.9), (dur, 0)); L = []
    for c in range(2):
        x = np.zeros(N(dur))
        for k, a in ((1, 1), (1.5, 0.8), (2, 0.9), (3, 0.7), (4.02, 0.5)): g = f * k * (1 + r.normal(0, 0.0012)); p = phase(np.full(N(dur), g)); x += a * (np.sin(p) + 0.45 * np.sin(2 * p + 0.4) + 0.30 * np.sin(3 * p) + 0.14 * np.sin(5 * p)); x += a * 0.35 * unit(svf(white(dur, r), min(g * 2, 9000), 14, 'bp'))
        ch = bp(white(dur, r), 1200, 5500) * np.exp(-t / 0.02) * 1.6; L.append(sat(norm((x + ch) * e, 0), 1.9, 0.05))
    return np.stack(L)
def relay(r, f=1450, g=1.0): return clack(r, f * jit(r, 0.02), 0.03, 0.00025, 300, 0.5, 0.2, 0.08) * g
def girder(r, f=98, t=1.8, dur=2.4, w=0.001): return norm(ring(hitpulse(N(dur), 0, w), join(bar(f, r, t, 1300, ratios=FREE_BAR), bar(f * 2.52, r, t * 0.7, 2200, ratios=DISC) + (0.6,))), 0)

@sfx('auditor_horn', 2, q=3)
def _(r, i):
    """Four counts and a stroke."""
    d = 4.2; x = np.zeros((2, N(d))); [add(x, whistle(r, 0.20, A2 * (1 if i == 0 else 0.891)), k * TICK, 0.72 + 0.04 * k) for k in range(4)]; add(x, whistle(r, 2.3, EB2 * (1 if i == 0 else 0.891), 0.35), 4 * TICK, 1.0); s = sine(EB2 / 2, 2.2) * curve(2.2, (0, 0), (0.05, 1), (1.8, 0.8), (2.2, 0)); add(x, s, 4 * TICK, 0.35); return finish(space(x, flats(5.0, 140, 1.6, 4.6, 1.3), 0.36, 60), 1.3, end=-50, fade=1.4)
@sfx('auditor_loop', 1, loop=True, q=3)
def _(r, i):
    """At rest she counts: four transformers humming, a relay every eighth note, the crucible simmering overhead."""
    d = 16 * TICK; n = N(d); hum = sum(np.sin(ptone(np.full(n, 55.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, 0.9), (3, 0.5), (4, 0.5), (6, 0.3), (8, 0.16), (12, 0.1))) * (1 + 0.05 * wander(d, 2, r, True)); tk = np.zeros(n)
    for k in range(16): add(tk, relay(r, 1450 if k % 5 != 4 else 940), k * TICK, 1.0 if k % 5 == 4 else 0.6, True)
    fan = whine(r, d, 392, 0.004, 1, ((1, 1), (2, 0.4), (3, 0.25), (5, 0.1))); gr = np.zeros(n); [add(gr, groan(r, 1.8, 28 + 16 * np.sin(np.pi * T(1.8) / 1.8), lattice(r, 70, 16, 1.5)), t, g, True) for t, g in ((0.9, 1), (3.4, 0.7))]; return lsat(unit(hum) * 0.34, 1.4) + unit(tk) * 0.085 + unit(fan) * 0.035 + unit(gr) * 0.08 + roar(r, d, 45, 700, -0.6, 0.35, (2, 10)) * 0.20 + unit(bubbles(r, d, 18, 70, 180)) * 0.07
@sfx('auditor_travel_loop', 1, loop=True, q=4)
def _(r, i):
    """Sixteen flanged wheels on crane rail: gear whine, rolling steel, a joint every quarter second on each side."""
    d = 3.0; n = N(d); mt = whine(r, d, 147, 0.006, 1.5, ((1, 1), (2, 0.8), (3, 0.6), (4, 0.3), (7, 0.35), (14, 0.18), (28, 0.05))); j = np.zeros(n); m = join(bar(276, r, 0.16, 1500, ratios=DISC[:8]), bar(840, r, 0.10, 3000) + (0.5,))
    for t in every(d, 0.25, r, 0.01): h = norm(ring(hitpulse(N(0.35), 0, 0.0009) + hitpulse(N(0.35), 0.062, 0.0009, 0.8), m), 0); add(j, h + 0.7 * thump(0.35, 110, 48, 0.02, 0.05), t, r.uniform(0.75, 1), True)
    roll = lring(lnoise(d, band(120, 4000, -0.4), r) * (0.7 + 0.3 * wander(d, 16, r, True)), bar(190, r, 0.22, 2500, ratios=np.arange(1, 14) * 1.0, tilt=-0.3)); sq = lsvf(lnoise(d, band(900, 5000), r), 2350 * 2 ** (0.04 * wander(d, 2, r, True)), 45, 'bp') * np.maximum(0, wander(d, 1.3, r, True)); return lsat(unit(mt) * 0.26, 1.3) + unit(j) * 0.26 + unit(roll) * 0.24 + unit(sq) * 0.035 + unit(lnoise(d, band(28, 150, -0.6), r)) * 0.22
@sfx('auditor_servo', 5, q=4)
def _(r, i): d = r.uniform(0.7, 1.2); return finish(space(mix((relay(r), 0.6), (servo(r, d, 90, r.uniform(210, 300), 17, 0.12, 0.12, 1.2, 0.008), 0.55, 0.02), (groan(r, d * 0.8, 46, lattice(r, 96, 12, 0.7)), 0.16, 0.08), (clack(r, 520 * jit(r), 0.2, 0.0007, 105, 1.3, 0.1, 0.4, 4), 0.75, d)), flats(1.6, 141, 1, 2.0, 1, 1), 0.17, 60), 1.5, end=-46, fade=0.3)
@sfx('auditor_guns', 5, q=2)
def _(r, i):
    """Twin pods on one trigger: two shots 18 ms apart, tight and identical, with the feed clicking behind them."""
    k = jit(r, 0.02); s = lambda: shot(r, 0.4, [(65, 0.24, 1), (150, 0.2, 2), (380, 0.15, 3), (950, 0.10, 2), (2400, 0.065, 0), (6500, 0.04, -4)], (0.8, 0.0004), (225 * k, 66, 0.014, 0.045, 1.0), (0.9, 0.0035), 3.0, 0.4); return record(space(mix((s(), 1), (s(), 0.85, 0.018), (norm(ring(hitpulse(N(0.4), 0, 0.0004), bar(610 * k, r, 0.16, 2600)), 0), 0.16, 0.002), (relay(r, 1900), 0.24, 0.06)), flats(1.4, 142 + i % 3, 1, 2.2, 0.8, 1), 0.22, 70), (-5, 0, 0, -1, -3, -6, -10, -16, -26), (-20, 4, 0.002, 0.06), 1.7, -46, 0.3, 36)
@sfx('auditor_magnet', 2, q=4)
def _(r, i):
    """A lifting magnet: contactor in, the field swelling, twenty ingots jumping up to meet it."""
    d = 1.9; e = np.minimum(T(d) / 0.35, 1) ** 1.5 * np.minimum((d - T(d)) / 0.6, 1); h = sat(sum(np.sin(phase(np.full(N(d), 100.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, 0.9), (3, 0.7), (4, 0.5), (6, 0.4), (9, 0.2), (12, 0.12))) * 0.35, 2.5) * e; w = sine(370 * 2 ** (np.minimum(T(d) / 1.3, 1) * 0.5)) * e ** 2 * 0.12; rat = norm(ring(bp(white(d, r), 200, 3000) * np.abs(np.sin(phase(np.full(N(d), 50.0)))) ** 6, plate(1.6, 0.9, 0.02, r, 0.12, 1200)), 0) * e ** 2; up = blow(r, 0.9, plate(2.0, 1.2, 0.06, r, 0.5, 1000, 1, 7000, 40), STEEL, (110, 48, 0.02, 0.06), ((0, 0.0007, 1), (0.05, 0.0007, 0.6), (0.09, 0.0008, 0.4)), 0.4, 3); return finish(space(mix((clack(r, 640, 0.12, 0.0006, 130, 1.2, 0.3, 0.3, 4), 0.9), (norm(h + w, 0), 0.55), (rat, 0.20), (up, 0.62, 0.42)), flats(1.4, 145, 1, 1.8, 1, 1), 0.14, 80), 1.5, end=-46, fade=0.3)
@sfx('auditor_release', 3)
def _(r, i): return finish(space(mix((clack(r, 780 * jit(r), 0.12, 0.0005, 150, 1.2, 0.3, 0.3, 4), 1.0), (sparks(r, 0.22, curve(0.22, (0, 900), (0.22, 10)), 2200, 9000), 0.28), (sine(100, 0.12) * dec(0.12, 0.03), 0.4), (whoosh(r, 0.42, 120, 900, 0.95, 1.0, 1.6), 0.35, 0.02)), flats(0.9, 146, 1, 1.4, 1, 1), 0.12, 80), 1.5, end=-46)
def _(r, i):
    """A lifting magnet: contactor in, field swelling for 1.3 s, contactor out. After that, whatever it held is falling."""
    d = 1.3; u = T(d) / d; e = np.minimum(u / 0.25, 1) ** 1.5 * (0.7 + 0.3 * u); h = sat(sum(np.sin(phase(np.full(N(d), 100.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, 0.9), (3, 0.7), (4, 0.5), (6, 0.4), (9, 0.2), (12, 0.12))) * 0.35, 1.5 + 1.0) * e; w = sine(370 * 2 ** (u * 0.5)) * e ** 2 * 0.12; rat = norm(ring(bp(white(d, r), 200, 3000) * np.abs(np.sin(phase(np.full(N(d), 50.0)))) ** 6, plate(1.6, 0.9, 0.02, r, 0.12, 1200)), 0) * e ** 2; return finish(space(mix((clack(r, 640, 0.12, 0.0006, 130, 1.2, 0.3, 0.3, 4), 0.9), (norm(fades(h + w, 0.002, 0.02), 0), 0.6), (rat, 0.22), (clack(r, 780, 0.12, 0.0005, 150, 1.2, 0.3, 0.3, 4), 1.0, d), (sparks(r, 0.2, curve(0.2, (0, 900), (0.2, 10)), 2200, 9000), 0.25, d)), flats(1.4, 145, 1, 1.8, 1, 1), 0.14, 80), 1.5, end=-46, fade=0.2)
@sfx('auditor_drop', 3, q=3)
def _(r, i):
    """Twenty ingots strapped together, landing flat; then the strap lets go."""
    d = 2.6; p = join(plate(2.4, 1.6, 0.08, r, 0.8, 900, 0.95, 7000, 40, keep=140, tilt=0.2), plate(4, 3, 0.012, r, 1.4, 520, 0.95, 5000, 24, keep=180) + (0.8,)); h = blow(r, d, p, HUGE, (98, 30, 0.05, 0.22), ((0, 0.0006, 1), (0.035, 0.0006, 0.6), (0.11, 0.0008, 0.45)), 0.7, 5.5); ing = np.zeros(N(1.6)); [add(ing, norm(ring(hitpulse(N(0.5), 0, 0.0005), bar(r.uniform(420, 980), r, 0.22, 2600)), 0), t, g) for t, g in zip(np.cumsum(r.exponential(0.09, 11)), np.linspace(1, 0.25, 11)) if t < 1.05]; return finish(space(mix((h, 1), (norm(ing, 0), 0.32, 0.07), (burst(r, 0.9, [(150, 0.6, 1), (500, 0.4, 0), (1600, 0.25, -4), (5000, 0.15, -9)], 0.01), 0.25, 0.02)), flats(2.6, 147 + i, 1.2, 2.3, 1, 1), 0.2, 35), 1.5, end=-50, fade=0.6)
@sfx('auditor_hook', 3, q=4)
def _(r, i):
    """The hook block coming through at head height; closest 0.55 s in."""
    d = 1.5; ch = np.zeros(N(d)); [add(ch, norm(ring(hitpulse(N(0.12), 0, 0.0003), bar(r.uniform(900, 2200), r, 0.07, 4500)), 0), t, r.uniform(0.3, 1) * math.exp(-((t - 0.55) / 0.35) ** 2)) for t in np.sort(r.uniform(0.02, d - 0.13, 44))]; w = whoosh(r, d, 110, 760 * jit(r, 0.08), 0.37, 1.3, 2.2); return finish(space(mix((w, 1), (whoosh(r, 0.8, 300, 2100, 0.45, 1.0, 2.0), 0.4, 0.17), (norm(ch, 0), 0.34), (norm(sine(92 - 26 * np.clip((T(d) - 0.4) / 0.4, 0, 1)) * np.exp(-((T(d) - 0.55) / 0.2) ** 2), 0), 0.55), (girder(r, 210, 0.7, 1.0), 0.10, 0.5)), flats(1.4, 150, 1, 1.6, 1, 1), 0.13, 60), 1.6, end=-46, fade=0.3)
@sfx('auditor_pour', 1, loop=True, q=4)
def _(r, i):
    """The crucible running along a marked lane, for as long as it runs. The first splash is ladle_pour."""
    d = 4.0; s = np.zeros(N(d))
    for t in every(d, 0.05, r, 0.4): add(s, burst(r, 0.16, [(70, 0.11, 2), (190, 0.09, 1), (540, 0.055, -1), (1700, 0.03, -6)], 0.004), t, r.uniform(0.3, 1), True)
    return lsat(roar(r, d, 40, 1500, -0.6, 0.3, (3, 16)) * 0.4, 1.4) + unit(s) * 0.36 + unit(bubbles(r, d, 40, 60, 220)) * 0.14 + unit(sparks(r, d, 900, 2200, 11000, True)) * 0.08 + unit(lnoise(d, band(2200, 11000), r)) * flicker(r, d, 3, 20, 0.3) * 0.07
def _(r, i):
    """The crucible tips and a lane of the deck goes under: 2.4 s of it."""
    d = 4.4; z = curve(d, (0, 0), (0.1, 0.9), (2.4, 1), (3.0, 0.4), (d, 0)); return finish(space(mix((gush(r, d, 2.4, 1.3), 1), (thump(0.8, 78, 31, 0.07, 0.24), 0.6, 0.01), (whoomp(r, 1.6, 0.12, 1500, 0.45), 0.45), (sizzle(r, d, z), 0.22), (bubbles(r, d, 30, 60, 220, False), 0.18), (pops(r, d, 60, 300, 3000), 0.16), (groan(r, 2.4, 30 + 10 * T(2.4), lattice(r, 64, 18, 1.4)), 0.15)), flats(2.4, 151, 1.1, 2.0, 1, 1), 0.16, 45), 1.6, end=-48, fade=0.8)
@sfx('auditor_flame_loop', 1, loop=True, q=4)
def _(r, i):
    """A curtain of burners fifteen metres wide: deeper and steadier than a stoker, with a howl from the gap under the bridge."""
    d = 4.0; L = []
    for c in range(2): L.append(lsat(roar(r, d, 38, 1700, -0.55, 0.32, (4, 22)) * 0.5, 1.9) + unit(lsvf(lnoise(d, band(60, 1200), r), 155 * 2 ** (0.10 * wander(d, 2, r, True)), 9, 'bp')) * 0.14 + unit(lnoise(d, band(900, 9000, -0.3), r)) * flicker(r, d, 10, 40, 0.3) * 0.11 + unit(pops(r, d, 50, 300, 2600, True)) * 0.05)
    return np.stack(L)
@sfx('auditor_truck_break', 2, q=3)
def _(r, i):
    """Motor shorts, gearbox sheds its teeth, the leg drops a hand's width onto the rail."""
    d = 3.8; x = punch(boom(r, 1.3, (135 * jit(r), 38, 0.04, 0.15, 1.0), [(50, 0.7, 0), (130, 0.6, 2), (350, 0.5, 2), (1000, 0.34, 2), (3000, 0.22, 1), (8500, 0.12, -1)], 0.007), BANG, 0.12, 5); arc = sparks(r, 1.6, curve(1.6, (0, 2200), (0.3, 700), (0.7, 1200), (1.6, 15)), 1800, 9500) + 0.5 * sat(sine(100, 1.6) * 3, 2) * curve(1.6, (0, 1), (0.35, 0.3), (0.6, 0.8), (1.0, 0), (1.6, 0)); f = 420 * np.exp(-T(1.5) / 0.5) + 30; md = norm(sat(np.sin(phase(f)) + 0.6 * np.sin(phase(f * 3)) + 0.4 * np.sin(phase(f * 7)), 1.8) * dec(1.5, 0.5, 0.01), 0); teeth = np.zeros(N(1.1)); [add(teeth, clack(r, r.uniform(600, 1300), 0.1, 0.0003, 170, 0.9, 0.3, 0.2), t, r.uniform(0.4, 1)) for t in np.sort(r.uniform(0, 0.85, 13))]; land = blow(r, 2.0, plate(5, 2, 0.04, r, 1.6, 560, 0.95, 5000, 26, keep=200, tilt=0.15), HUGE, (90, 29, 0.05, 0.2), ((0, 0.0008, 1), (0.12, 0.001, 0.4)), 0.5, 4.5)
    return finish(space(mix((x, 1), (norm(arc, 0), 0.24), (md, 0.24, 0.05), (norm(teeth, 0), 0.30, 0.12), (land, 0.95, 1.0), (clatter(r, 2.0, 12, (250, 3000), (0.08, 0.6)), 0.15, 0.5), dur=d), flats(2.8, 152 + i, 1.2, 2.6, 1.1), 0.22, 35), 1.4, end=-50, fade=0.8)
@sfx('auditor_ram_break', 2, q=3)
def _(r, i):
    """A hydraulic cylinder at 300 bar lets go: a crack, a scream of oil, the rod slamming out to its stop."""
    d = 3.4; x = punch(boom(r, 1.0, (190 * jit(r), 46, 0.025, 0.1, 1.0), [(60, 0.5, 0), (160, 0.45, 1), (450, 0.36, 2), (1300, 0.26, 2), (3800, 0.17, 2), (9500, 0.1, 0)], 0.004), STEEL, 0.1, 5); jet = hp(white(1.8, r), 600) * curve(1.8, (0, 0), (0.01, 1), (0.5, 0.6), (1.8, 0)); jet = svf(jet, 9000 * np.exp(-T(1.8) / 0.9) + 600, 0.8); scr = svf(white(1.8, r), 2700 * np.exp(-T(1.8) / 1.6), 26, 'bp') * dec(1.8, 0.45, 0.01); rod = blow(r, 1.8, join(plate(3, 1, 0.05, r, 1.1, 800, 0.95, 6000, 30), bar(147, r, 1.4, 1200) + (0.8,)), BANG, (100, 34, 0.04, 0.15), ((0, 0.0006, 1),), 0.5, 4.5)
    return finish(space(mix((x, 1), (norm(jet, 0), 0.34), (norm(scr, 0), 0.13, 0.02), (rod, 0.9, 0.55), (groan(r, 1.5, 60 - 24 * T(1.5) / 1.5, lattice(r, 66, 18, 1.2)), 0.26, 0.7), (gush(r, 1.6, 0.8), 0.22, 0.2), dur=d), flats(2.6, 154 + i, 1.2, 2.4, 1.1), 0.22, 35), 1.4, end=-50, fade=0.7)
@sfx('auditor_cable', 1, q=4)
def _(r, i):
    """Two hoist ropes part, 0.35 s from each other; the second one lets the pot go."""
    crk = lambda g: punch(boom(r, 0.5, (320, 90, 0.012, 0.03, 0.9), [(150, 0.25, 0), (500, 0.18, 1), (1600, 0.12, 2), (5000, 0.07, 1)], 0.002), STEEL, 0.05, 3.5) * g; cab = lambda: norm(ring(hitpulse(N(1.6), 0, 0.0003), bar(131 * jit(r), r, 1.3, 3000, ratios=np.arange(1, 15) * 1.0, tilt=-0.25)), 0); return finish(space(mix((crk(0.7), 1), (cab(), 0.3, 0.01), (crk(1.0), 1, 0.35), (cab(), 0.35, 0.36), (groan(r, 0.5, 80, lattice(r, 90, 14, 0.7)), 0.3, 0.03), (whoosh(r, 0.42, 120, 900, 0.95, 1.0, 1.6), 0.4, 0.38)), flats(1.8, 155, 1, 2.0, 1, 1), 0.16, 60), 1.4, end=-46, fade=0.3)
@sfx('auditor_crucible_fall', 1, q=3)
def _(r, i):
    """Thirty tonnes of pot landing like a bell, and then everything that was in it."""
    d = 6.8; bell = norm(ring(hitpulse(N(4.8), 0, 0.0011), (A2 / 2 * np.array([1, 1.004, 2.0, 2.4, 2.41, 3.0, 4.0, 5.33, 6.67, 8.1, 10.6]), np.array([1, 0.9, 0.9, 0.8, 0.7, 0.6, 0.6, 0.45, 0.35, 0.25, 0.18]), np.array([5.0, 4.8, 4.0, 3.4, 3.3, 2.8, 2.2, 1.6, 1.2, 0.9, 0.6]))), 0); hit = blow(r, 3.6, plate(8, 4, 0.04, r, 2.6, 520, 0.95, 5000, 22, keep=240, tilt=0.15), HUGE, (78, 24, 0.08, 0.42), ((0, 0.0009, 1), (0.19, 0.001, 0.55), (0.42, 0.0012, 0.35)), 0.8, 6)
    return finish(space(mix((hit, 1.0), (bell, 0.55, 0.005), (gush(r, 3.4, 2.2, 1.6), 0.75, 0.12), (whoomp(r, 2.4, 0.25, 2000, 0.6), 0.65, 0.07), (sizzle(r, 4.0, curve(4.0, (0, 0), (0.35, 1), (4.0, 0))), 0.13, 0.2), (bubbles(r, 3.5, 24, 60, 220, False), 0.2, 1.0), (clatter(r, 3.0, 20, (180, 2600), (0.1, 0.8)), 0.14, 0.2), dur=d), flats(4.2, 156, 1.2, 3.6, 1.2), 0.26, 30), 1.4, end=-52, fade=1.4)
@sfx('auditor_charge', 2, q=3)
def _(r, i):
    """Four strokes on the bell and one that falls, then both motors at everything they have. She leaves the mark 1.6 s in."""
    d = 3.9; b = np.zeros(N(2.9)); [add(b, girder(r, (220, 155.6)[k == 4], 0.5 + 0.7 * (k == 4), 0.9 + 0.6 * (k == 4), 0.0006), k * TICK, 0.7 + 0.075 * k) for k in range(5)]; u = np.clip((T(d) - 0.5) / 2.2, 0, 1); f = 60 * (520 / 60) ** (u ** 0.9); p = phase(f); m = sat((np.sin(p) + 0.7 * np.sin(2 * p) + 0.5 * np.sin(3 * p) + 0.35 * np.sin(7 * p) + 0.2 * np.sin(14 * p)) * 0.45, 2.0) * (0.2 + 0.8 * u) * np.minimum((d - T(d)) / 0.9, 1); roll = np.zeros(N(d)); t = 1.6
    while t < 3.5: add(roll, slab(r, 1.6, 1.0, 0.03, 0.25, dur=0.4, pulses=((0, 0.001, 1),)), t, 0.5 + 0.2 * (t - 1.6)); t += max(0.055, 0.20 - 0.09 * (t - 1.6))
    return finish(space(mix((b, 1.0), (norm(m * np.minimum(T(d) / 1.0, 1) ** 1.5, 0), 0.46), (norm(roll, 0), 0.6), (svf(brown(d, r), 120 + 1500 * u ** 2, 0.9) * u * np.minimum((d - T(d)) / 0.9, 1) * 0.35, 1), (sparks(r, d, 20 + 900 * u ** 3 * (T(d) < 3.3), 2200, 9500), 0.12)), flats(2.4, 157, 1.1, 2.4, 1, 1), 0.18, 45), 1.7, end=-48, fade=0.6)
@sfx('auditor_overheat', 1, q=3)
def _(r, i):
    """Breakers trip in a row, motors run down, she stands there boiling. This is the invitation."""
    d = 4.2; br = np.zeros(N(0.9)); [add(br, clack(r, 700 - 60 * k, 0.12, 0.0005, 140 - 8 * k, 1.2, 0.3, 0.28, 4), k * 0.15625, 1 - 0.08 * k) for k in range(5)]; f = 480 * np.exp(-T(2.8) / 0.75) + 24; p = phase(f); m = sat((np.sin(p) + 0.6 * np.sin(2 * p) + 0.4 * np.sin(7 * p)) * 0.5, 1.8) * curve(2.8, (0, 1), (1.6, 0.5), (2.8, 0)); return finish(space(mix((br, 0.9), (norm(m, 0), 0.45), (air(r, 3.2, 1.1, 500, 9500, 0.03, 0.4), 0.42, 0.55), (air(r, 1.2, 0.3, 1200, 11000, 0.01), 0.24, 1.3), (groan(r, 2.0, 40 - 9 * T(2.0), lattice(r, 62, 18, 1.4)), 0.26, 0.5), (whoomp(r, 1.2, 0.12, 1000, 0.3), 0.32, 0.75), (pops(r, 3.0, 40, 400, 3000), 0.14, 1.0), dur=d), flats(2.6, 158, 1.1, 2.4, 1, 1), 0.18, 50), 1.5, end=-48, fade=0.8)
@sfx('auditor_hurt', 4, q=4)
def _(r, i):
    """Her steel takes it like a struck rail; a count skips."""
    h = blow(r, 1.4, join(plate(3, 1.4, 0.03, r, 0.9, 900, 0.95, 7000, 34, keep=160, tilt=0.2), bar(233 * jit(r, 0.12), r, 0.9, 1800) + (0.8,)), (-7, -2, 0, -1, -2, -4, -7, -11, -19), (150, 54, 0.02, 0.055), ((0, 0.0004, 1),), 0.6, 4.5); return finish(space(mix((h, 1), (whistle(r, 0.34, EB2 * 2 * jit(r, 0.05), 0.2).mean(0), 0.20, 0.03), (sparks(r, 0.7, curve(0.7, (0, 800), (0.7, 15)), 2200, 10000), 0.15), (relay(r), 0.3, 0.12), (relay(r), 0.3, 0.17)), flats(1.6, 159, 1.1, 2.0, 1, 1), 0.18, 50), 1.4, end=-46, fade=0.35)
@sfx('auditor_die', 1, q=3)
def _(r, i):
    """Ten seconds, to the picture (src/auditor/finale.js): wheels screaming on the rails until 1.8 s, seized; the bridge gives way from 2.5;
    the trolley drops at 5.7 and lands at 6.3; then the relays go out one by one, slower and slower, and the last count has no stroke after it.
    The blasts in between are explosions of their own and are not in here."""
    d = 12.0; w = 1.85; tw = T(w); p = phase(330 * (1 + 0.10 * wander(w, 9, r)) * (1 - 0.35 * (tw / w) ** 2)); scream = bowed(0.45 + 0.35 * np.sin(np.pi * tw / w), 330 * np.minimum((w - tw) / 0.12, 1), (np.array([610, 922, 1385, 1990, 2870.]), np.array([1, .8, .7, .5, .3]), np.array([.35, .3, .25, .2, .15])), r, 3, .35); mot = sat((np.sin(p) + 0.6 * np.sin(3 * p) + 0.4 * np.sin(7 * p)) * 0.5, 2.6) * (0.7 + 0.3 * np.sign(np.sin(phase(np.full(N(w), 13.0))))) * np.minimum((w - tw) / 0.05, 1)
    lock = blow(r, 1.8, join(plate(5, 2, 0.05, r, 1.4, 600, 0.95, 5000, 26, keep=200), bar(EB2, r, 1.8, 900, ratios=DISC) + (0.6,)), HUGE, (92, 30, 0.05, 0.2), ((0, 0.0008, 1), (0.10, 0.001, 0.5)), 0.6, 5); dwn = 260 * np.exp(-T(2.6) / 0.8) + 24; run = sat((np.sin(phase(dwn)) + 0.5 * np.sin(phase(dwn * 3))) * 0.5, 1.8) * dec(2.6, 1.0, 0.02); sag = groan(r, 3.5, 24 + 52 * (T(3.5) / 3.5) ** 1.6, lattice(r, 52, 22, 2.0), 0.25 + 0.75 * T(3.5) / 3.5)
    fall = blow(r, 3.4, join(plate(7, 3, 0.03, r, 2.6, 520, 0.95, 5000, 22, keep=240, tilt=0.15), bar(A2 / 2, r, 2.8, 700, ratios=DISC) + (0.7,)), HUGE, (76, 24, 0.08, 0.42), ((0, 0.0009, 1), (0.22, 0.0012, 0.6), (0.6, 0.0012, 0.4)), 0.8, 6); lamps = np.zeros(N(4.6)); t = 0.0
    for k in range(9): add(lamps, clack(r, 1300 - 70 * k, 0.05, 0.0003, 250 - 12 * k, 0.8, 0.2, 0.16), t, 1 - 0.05 * k); add(lamps, sparks(r, 0.18, curve(0.18, (0, 700), (0.18, 10)), 2500, 9500), t, 0.35); t += TICK * 1.09 ** k
    fire = roar(r, 7.0, 45, 1500, -0.55, 0.45, (4, 20)) * curve(7.0, (0, 0), (0.6, 0.5), (3.6, 1), (5, 0.6), (7.0, 0)); return finish(space(mix((norm(scream, 0), 0.32), (norm(mot, 0), 0.20), (lock, 0.8, 1.82), (norm(run, 0), 0.24, 1.85), (sag, 0.46, 2.4), (whoosh(r, 0.55, 150, 1000, 0.92), 0.3, 5.73), (fall, 1.0, 6.28), (gush(r, 2.4, 1.2, 1.2), 0.3, 6.4), (clatter(r, 3.0, 22, (160, 2600), (0.1, 1.0)), 0.16, 6.35), (norm(fire, 0), 0.24, 2.6), (norm(lamps, 0), 0.40, 7.4), dur=d), flats(5.0, 160, 1.2, 4.0, 1.2), 0.26, 28), 1.4, end=-54, fade=1.2)
