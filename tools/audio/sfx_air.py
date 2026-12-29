"""The Underwriter, four hundred metres over the town. Everything so far stood on something, and had a floor to be loud on: steel, slag, gravel, plaster, marble, salt.
Up here nothing does. A blow has no ground to go into, so it has a skin, a wire and a girder as thin as a shelf, and then it is gone; outside there is no wall for it to come back
from. What is big is big because it is hollow: ten thousand square metres of doped cloth with a breath behind it. Two warnings have to be told apart with one's eyes shut. The valve
of a gas cell (`gas_whistle`) is one clean, hard, climbing note at one point, like a kettle; the wind (`gust_warn`) is low, wide, has no note, and flaps. Whatever is usable has
one clean ping in it, as everywhere, and here it is a C sharp: the fifth of a chord whose root nobody up here ever plays (see music_air.py)."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import rubble, pour, iron, creak
from sfx_pit import chips, boulders
from voicing import STEEL, HUGE, BANG

CS6, CS5 = 1108.73, 554.37

# ── What it is made of ───────────────────────────────────────────────────────
@lru_cache(None)
def sky(dur=.8, seed=0, ch=1):
    """Outside. There is the side of the ship, which is cloth, and after that there is the horizon."""
    r = rng('sky', seed); L = [(t, .34 * .7 ** k, 1900 * .8 ** k, r.uniform(-.9, .9)) for k, t in enumerate((.034, .061, .097, .15)) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(120, dur * .6, .5), (400, dur * .5, .7), (1300, dur * .3, .4), (4000, dur * .15, .12)], r, 2, .03, .05), e.shape[-1]); x = e + .22 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def hold(dur=1.4, seed=0, ch=1):
    """Inside, between the cells: forty-six metres of dark with bags in it. Cloth gives back the bottom and keeps the top."""
    r = rng('hold', seed); L = [(t, .5 * .8 ** k, 2300 * .86 ** k, r.uniform(-.95, .95)) for k, t in enumerate((.019, .033, .047, .068, .09, .12, .16, .21)) if t < dur - .03]; e = taps(dur, L)
    d = fit(decay_ir(dur, [(75, dur * 1.0, 1), (220, dur * .85, 1), (700, dur * .55, .6), (2200, dur * .28, .22), (6500, dur * .1, .06)], r, 2, .02, .04), e.shape[-1]); x = e + .5 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def skin(r, dur=.5, f=74, v=1.0, tight=.09):
    """A panel of doped fabric struck by something soft: a drum the size of a room, with no note in it."""
    m = f * DRUM[:9] * (1 + r.normal(0, .03, 9)); x = norm(ring(hitpulse(N(dur), 0, .0045 / v ** .5), (m, np.array([1, .8, .6, .5, .4, .3, .25, .2, .15]), tight * np.linspace(1.6, .6, 9))), 0)
    return norm(mix((x, 1), (thump(dur, f * 1.7, f * .8, .014, .05, 1, 1.4, .003), .7), (burst(r, min(.16, dur), [(240, .08, 1), (700, .05, 0), (2000, .03, -4), (5200, .018, -9)], .0012), .45)), 0) * v
def flap(r, v=1.0, k=1.0):
    """One slap of loose canvas in the wind: the belly of it filling, then the hem."""
    d = r.uniform(.10, .17) / k; a = norm(svf(pink(d, r), 240 * k + 900 * k * np.sin(np.pi * T(d) / d) ** 2, .9) * np.sin(np.pi * T(d) / d) ** 1.3, 0)
    return norm(mix((a, 1), (thump(.16, 150 * k * jit(r, .1), 74 * k, .011, .03, 1, 1.4, .002), .55, d * .55), (norm(bp(white(.022, r), 900 * k, 4200) * dec(.022, .005, .0006), 0), .5, d * .6)), 0) * v
def flaps_(r, d, rate_, env, k=1.0, loop=True):
    x = np.zeros(N(d)); t = 0.0
    while t < d - (0 if loop else .25): e = env[min(N(d) - 1, int(t * SR))]; add(x, flap(r, r.uniform(.4, 1) * e, k * jit(r, .12)), t, 1, loop); t += r.uniform(.5, 1.5) / (rate_ * (.45 + .55 * e))
    return x
def tear(r, dur, lo=700, hi=7000):
    """Cloth going thread by thread, faster than one can count: a zip with no teeth to it."""
    u = T(dur) / dur; e = np.sin(np.pi * u ** .7) ** .6; n = N(dur); z = np.zeros(n); at = scatter(dur, 220 + 900 * e, r); z[np.minimum(at.astype(int), n - 1)] = r.lognormal(-.6, .7, len(at)) * r.choice([-1, 1], len(at)); f = lo * 1.4 + (hi - lo) * .5 * u
    return norm((unit(svf(z, f, 1.1, 'bp')) + .5 * unit(bp(white(dur, r), lo, hi)) * smooth(np.abs(r.standard_normal(n)), .002)) * e, 0)
def alu(r, f=320, t=.35, dur=.7, w=.0005):
    """A girder with holes in it: aluminium, light, rings high and lets go at once."""
    return norm(ring(hitpulse(N(dur), 0, w), join(bar(f * jit(r), r, t, 2600, ratios=RAIL), bar(f * 2.9 * jit(r), r, t * .5, 4200, ratios=FREE_BAR[:5]) + (.5,))), 0)
def wire(r, f, dur=1.6, v=.8, t=2.4):
    """A bracing wire, plucked by something that did not mean to."""
    n = N(dur); e = np.zeros(n); k = N(.0016); e[:k] = np.sin(np.pi * np.arange(k) / k) * (1 + .5 * r.standard_normal(k)); return norm(hp(string(e, f, t, .72, .28, .012, .05), 70), 0) * v
def sing(r, d, f, q=60, move=.4):
    """Wind across a wire: noise that has found a note and keeps losing it."""
    g = np.maximum(0, .35 + .65 * wander(d, move, r, True)); return unit(lsvf(lnoise(d, band(f * .5, f * 2), r), f * 2 ** (.035 * wander(d, move, r, True)), q, 'bp')) * g ** 1.4
def blast(r, d, body, top, loop=False):
    """Gas in a great hurry through half a metre of pipe: a roar with a floor to it, torn at the edges, colder than steam."""
    N_ = (lambda lo, hi, s=0: lnoise(d, band(lo, hi, s), r)) if loop else (lambda lo, hi, s=0: bp(pink(d, r) if s < 0 else white(d, r), lo, hi)); rag = 1 + .30 * wander(d, 34, r, loop) + .16 * wander(d, 90, r, loop); S = lsvf if loop else svf
    return unit(N_(38, 320, -.4)) * .62 * (1 + .3 * wander(d, 13, r, loop)) + unit(S(N_(150, 7000, -.2), body, 1.0, 'bp')) * .75 * rag + unit(N_(1800, 11000)) * top * rag
def salt10(r, dur=1.2): return norm(mix((boulders(r, dur, 9, dur * .5), 1), (chips(r, dur, 40, dur * .8), .4, .01), (norm(crunch(r, dur, curve(dur, (0, 5000), (.15, 1600), (dur, 20)), 700, 7000, .6), 0), .4)), 0)

# ── Lark's skiff, from her deck ──────────────────────────────────────────────
@sfx('skiff_deck_loop', 1, loop=True, q=6)
def _(r, i):
    """Standing on her. Two fans, one on either side of you and not quite the same age, the wind over a plate as high as your hip, and the plates themselves, which are bolted on and would
    rather not be."""
    d = 8.0; L = []; g = .72 + .28 * wander(d, .7, r, True)
    for c, f in ((0, 96.0), (1, 98.7)):
        p = ptone(np.full(N(d), f) * (1 + .005 * wander(d, 2, r, True))); fan = sum(np.sin(p * k + r.uniform(0, 6)) * a for k, a in ((1, 1), (2, .8), (3, .5), (4, .35), (5, .25), (7, .12))); nz = lnoise(d, band(250, 6000, -.3), r) * (.5 + .5 * np.sin(p)) ** 2
        w = unit(lsvf(lnoise(d, band(50, 7000, -.5), r), 620 * 2 ** (.8 * (g - .7)), .75)) * g; lip = unit(lsvf(lnoise(d, band(300, 2400), r), 830 * 2 ** (.12 * wander(d, 1.1, r, True)), 9, 'bp')) * np.maximum(0, wander(d, .8, r, True)); L.append(lsat(unit(fan) * .30 + unit(nz) * .16, 1.4) + w * .24 + lip * .035)
    b = np.stack(L); rt = np.zeros((2, N(d))); [add(rt, stereo(mix((clack(r, 1150 * jit(r, .2), .03, .0004, 250, .8, .1, .1, 3), 1), (skin(r, .2, 130, .4), .4)), r.uniform(-.9, .9)), t, r.lognormal(-1, .5), True) for t in np.sort(r.uniform(0, d, 26))]; return b + unit(rt) * .035
@sfx('skiff_dock', 2, q=3)
def _(r, i):
    """Two rubber fenders and a boat hook: she comes in, leans, and is held."""
    d = 2.0; return finish(space(mix((thump(.7, 104 * jit(r), 46, .03, .09, 1, 1.8, .003), 1), (creak(r, .8, 48, 16, 260 * jit(r), 9, .11), .5, .05), (alu(r, 210, .5, .9, .0014), .5, .02), (thump(.5, 88, 48, .02, .06), .5, .36), (clack(r, 680 * jit(r), .1, .0006, 170, 1.1, .2, .3, 4), .55, .62), (powerdown(r, 1.1, 210, 120, .4, 1.2), .12), dur=d), sky(.8, 1), .14, 60), 1.5, end=-46, fade=.4)
@sfx('skiff_leave', 2, q=3)
def _(r, i):
    """The hook off, and both fans at once."""
    d = 2.4; u = T(2.2) / 2.2; f = 96 + 74 * np.sin(np.pi * np.minimum(u * 1.1, 1)) ** 1.2; e = curve(2.2, (0, .15), (.7, 1), (2.2, 0)); p = phase(f); fan = unit(sum(np.sin(p * k) * a for k, a in ((1, 1), (2, .9), (3, .6), (4, .4), (6, .2)))) * .5 + unit(bp(white(2.2, r), 260, 6500) * (.5 + .5 * np.sin(p)) ** 2) * .5
    return finish(space(mix((clack(r, 900 * jit(r), .08, .0005, 190, 1.1, .2, .25, 4), .6), (norm(chainrun(r, .3, 4), 0), .25, .04), (norm(fan * e, 0), .9, .06), (whoosh(r, 1.6, 120, 1100, .45, .9, 1.4), .5, .2), dur=d), sky(.8, 2), .10, 60), 1.4, end=-46, fade=.5)
@sfx('skiff_gate', 3, q=3)
def _(r, i):
    """The side of her: one plate on two hinges, and a pin on a chain."""
    d = 1.0; return finish(space(mix((creak(r, .3, 70, 34, 540 * jit(r, .08), 8, .07), .35), (clack(r, 1050 * jit(r), .07, .0005, 210, 1, .2, .2, 4), .5, .02), (norm(ring(hitpulse(N(.6), 0, .0009), plate(1.3, .9, .006, r, .28, 1300, 1, 7000, 70)), 0), .8, .27), (thump(.3, 150, 70, .012, .035), .7, .27), (clack(r, 1900 * jit(r), .05, .0003, 330, .7, .2, .12, 3), .4, .40), (norm(chainrun(r, .3, 4, (1200, 2800), .05), 0), .2, .42), dur=d), sky(.6, 3), .12, 90), 1.4, end=-46, fade=.2)
@sfx('skiff_catch', 3, q=3)
def _(r, i):
    """You, on her deck, from a height. The deck is a plate on four rubber feet and gives a little, which is the only reason this is a sound and not an entry."""
    p = plate(2.4, 1.8, .008, r, .5, 700, 1, 6000, 30); d = 1.7; return record(space(mix((boot(r, p, box_modes(r, 62, .2), .03, .0012, .7), 1), (thump(.9, 118 * jit(r), 34, .035, .13, 1, 2, .002), 1.1), (skin(r, .6, 66, 1), .4, .004), (gear(r, .5, 1.6), .3, .02), (creak(r, .5, 40, 20, 210, 9, .12), .3, .10), (norm(ring(hitpulse(N(.9), 0, .0012), bar(164, r, .5, 1500, ratios=DISC)), 0), .35, .002), (thump(.4, 92, 50, .02, .05), .45, .24), dur=d), sky(.8, 4), .12, 50), (-1, 0, -1, -2, -4, -6, -8, -13, -21), (-20, 4, .004, .1), 1.6, -48, .3, 28, push=7)
@sfx('overboard', 2, q=3)
def _(r, i):
    """There was a floor. One scrape of a boot that finds nothing, everything loose about you goes up, and the wind arrives from below."""
    d = 1.6; u = T(1.5) / 1.5; w = svf(pink(1.5, r), 160 + 2600 * u ** 1.7, .8) * u ** 1.1 * curve(1.5, (0, 1), (1.25, 1), (1.5, 0)); return finish(mix((scrape(r, .12, 700, 4600, None, 70), .45), (cloth(r, .5, 220, 2600, 30), .6, .05), (gear(r, .4, 1.8), .30, .08), (norm(w, 0), 1, .06), (thump(.5, 74, 30, .06, .12, 1, 1.4, .01), .5, .09), dur=d), 1.4, end=-46, fade=.25)
@sfx('fall_air_loop', 1, loop=True, q=4)
def _(r, i):
    """Falling, properly, with nothing coming up. Wind on both ears and the straps beating."""
    d = 3.0; L = []
    for c in range(2): fl = 1 + .4 * np.clip(lnoise(d, band(9, 26), r), -1.6, 1.6) / 1.6; L.append(unit(lsvf(lnoise(d, band(60, 9000, -.4), r), 1250 * 2 ** (.5 * wander(d, 3, r, True)), .8)) * fl * .6 + unit(lsvf(lnoise(d, band(400, 5000), r), 1700 * 2 ** (.3 * wander(d, 2, r, True)), 3, 'bp')) * .16)
    s = np.zeros(N(d)); [add(s, flap(r, r.uniform(.4, 1), 2.2), t, 1, True) for t in every(d, 1 / 15, r, .3)]; return np.stack(L) + unit(s) * .10

# ── The air, the wires, the inside ───────────────────────────────────────────
@sfx('air_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Four hundred metres up and no ground in it: thin, wide, nothing under two hundred hertz but the cover breathing, a panel at a time, a long way off along the hull. What is below cannot be heard, and that
    can be heard."""
    d = 28.0; n = N(d); L = []; g = .6 + .4 * wander(d, .22, r, True)
    for c in range(2): a = unit(lsvf(lnoise(d, band(190, 7000, -.45), r), 760 * 2 ** (1.0 * (g - .6) + .3 * wander(d, .5, r, True)), .7)); h = unit(lnoise(d, band(1900, 8000, -.5), r)); L.append((a * .30 + h * .045 * g) * g + sing(r, d, (415.3, 554.4)[c], 34, .3) * .018)
    b = np.stack(L); c_ = np.zeros((2, n))
    for t, p in zip(np.sort(r.uniform(0, d, 13)), r.uniform(-.95, .95, 13)): L_ = r.uniform(.9, 1.8); add(c_, stereo(lp(norm(svf(brown(L_, r), 90 + 130 * np.sin(np.pi * T(L_) / L_) ** 2, .8) * np.sin(np.pi * T(L_) / L_) ** 1.6, 0), 420), p), t, r.uniform(.3, .8), True); add(c_, stereo(lp(skin(r, .5, r.uniform(58, 84), .6), 520), p), t + L_ * .7, r.uniform(.3, .7), True)
    return b + c_ / max(np.abs(c_).max(), 1e-9) * .16
@sfx('keel_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Inside. The wind is on the other side of a sheet. Fifteen thousand cubic metres of gas lean on their nets, first this way and then that, each cell with a sigh of its own; the girders tick as the day goes
    out of them; twice in half a minute the whole of it leans, and says so."""
    d = 32.0; n = N(d); H = fit(hold(3.2, 90, 2), N(3.2)); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n))
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 40), fc), pan), t % d, a, True)
    for k, t0 in enumerate(np.arange(0, d, 4.0)): q = rng('cell', k); L_ = q.uniform(3.2, 4.4); e = np.sin(np.pi * T(L_) / L_) ** 1.5; put(svf(brown(L_, q), 110 + 200 * e, .9) * e, t0, .34, (-.7, .6, -.3, .8)[k % 4], 640); put(svf(pink(L_, q), 500 + 500 * e, 1.5, 'bp') * e, t0 + .4, .07, (-.7, .6, -.3, .8)[k % 4], 1500)
    for j, t0 in enumerate((1.7, 4.4, 5.1, 9.8, 12.6, 15.9, 16.5, 21.2, 24.0, 27.7, 30.2)): q = rng('girder', j); put(mix((alu(q, q.uniform(420, 760), .12, .35, .0004), 1), (clack(q, 1700 * jit(q, .2), .02, .0003, 300, .7, .1, .07, 3), .5)), t0, .10 * q.uniform(.5, 1), q.uniform(-.95, .95), 3400)
    for t0, p in ((7.2, -.4), (23.1, .5)): q = rng('lean', t0); put(creak(q, 2.6, 5, 11, 84 * jit(q, .06), 14, .5), t0, .24, p, 900); put(wire(q, 69.3, 2.6, .7, 3), t0 + 1.9, .10, -p, 1200)
    b = b * .5 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .55; L = []
    for c in range(2): L.append(unit(lsvf(lnoise(d, band(35, 900, -.9), r), 190 * 2 ** (.5 * wander(d, .25, r, True)), .7)) * (.8 + .2 * wander(d, .2, r, True)) * .055)
    return b + np.stack(L)
@sfx('wires_loop', 1, loop=True, q=7)
def _(r, i):
    """The rigging. Every wire up here carries load and has therefore got a note; they were tensioned by an engineer and not by a musician, but they are nearly an open fifth, C sharp and G sharp, and a ninth over it."""
    d = 20.0; L = []
    for c in range(2): L.append(sum(sing(r, d, f * cents_(r.uniform(-9, 9)), q, m) * a for f, q, m, a in ((138.6, 40, .3, .5), (207.7, 46, .35, .8), (277.2, 60, .4, 1), (415.3, 70, .45, .8), (554.4, 80, .5, .55), (622.3, 90, .4, .4), (831, 90, .6, .25), (1244, 80, .7, .14))))
    b = np.stack([unit(x) for x in L]) * .5; p = np.zeros((2, N(d))); [add(p, stereo(lp(wire(r, f, 2.4, .6, 2.6), 2400), q), t, .5, True) for t, f, q in ((3.3, 138.6, -.6), (9.1, 207.7, .7), (14.8, 138.6, .2), (17.2, 277.2, -.8))]; return b + p * .22
def cents_(c): return 2 ** (c / 1200)
@sfx('hull_creak', 5, q=4)
def _(r, i):
    """Four hundred and thirty metres of it taking the wind a little differently: a frame, a seam, a wire letting go of a quarter of a turn."""
    d = r.uniform(1.8, 2.7); x = creak(r, d, r.uniform(6, 10), r.uniform(14, 26), r.uniform(74, 104), 14, .42); return finish(space(mix((x, 1), (norm(groan(r, d, r.uniform(7, 14), lattice(r, r.uniform(118, 170), 12, .5))[:N(d)], 0), .4), (cloth(r, d * .8, 160, 1300, 9), .16, .2), (wire(r, r.choice([69.3, 92.5, 103.8]), 1.6, .6), .22, d * .72)), hold(1.8, 6 + i), .24, 45), 1.4, end=-46, fade=.4)

# ── Gas ──────────────────────────────────────────────────────────────────────
@sfx('panel_ping', 4, q=3)
def _(r, i):
    """The rip panel, hit: an enamel plate in a brass ring, C sharp, and the cloth behind it jumping."""
    f = CS6 * (1, 1.006, .994, 1.011)[i]; m = (f * np.array([1, 1.003, 1.5, 2.71, 2.73, 5.0]), np.array([1, .8, .35, .6, .5, .25]), np.array([.8, .7, .4, .32, .3, .14])); return finish(space(mix((norm(ring(hitpulse(N(1.0), 0, .00014), m), 0), .9), (norm(hp(white(.008, r), 3000) * dec(.008, .0013, .00005), 0), .45), (skin(r, .3, 150 * jit(r), .8, .05), .6, .002)), sky(.6, 5), .14, 200), 1.5, end=-46, fade=.25)
@sfx('panel_tear', 3, q=3)
def _(r, i):
    """And going. A yard and a half of seam, sewn to be ripped, and a cord that has waited forty years to be pulled."""
    d = .95; return finish(space(mix((tear(r, .34 * jit(r, .1)), 1), (thump(.22, 210, 86, .012, .035), .7), (tear(r, .16, 500, 4200), .5, .27), (flap(r, 1, .8), .7, .33), (clack(r, 1500 * jit(r), .04, .0003, 300, .7, .2, .12, 3), .4, .31), (air(r, .5, .12, 500, 7000, .01, .6), .45, .30), dur=d), sky(.6, 7), .13, 90), 1.6, end=-46, fade=.2)
@sfx('gas_whistle', 2, q=3)
def _(r, i):
    """Something is about to come out of there. One note, hard, narrow and climbing, a kettle with a policeman in it; it has no flutter and no bottom, so it cannot be taken for the wind. 1.25 s long; whoever plays
    it stretches it to the warning, and the jet cuts it off."""
    d = 1.3; u = np.minimum(T(d) / 1.2, 1); f = CS6 * 1.5 * 2 ** (.75 * u ** 1.4) * (1 + .002 * wander(d, 9, r)); p = phase(f); x = np.sin(p) + .32 * np.sin(2 * p) + .16 * np.sin(3 * p) + .55 * np.sin(p * 1.007 + 1); e = curve(d, (0, 0), (.02, .7), (.9, .9), (1.2, 1), (d, .8)); h = unit(svf(white(d, r), f, 14, 'bp')) * .55 + unit(hp(white(d, r), 3500)) * .10
    return finish(space(norm((unit(x) + h) * e, 0), sky(.6, 9), .10, 500), 1.7, end=-60, fade=.05)
@sfx('gas_jet_loop', 1, loop=True, q=4)
def _(r, i):
    """A thousand cubic metres a minute. It is the loudest thing on the ship that is not alive, it is cold, and it has a direction."""
    d = 3.0; L = []
    for c in range(2): L.append(blast(r, d, 720 * 2 ** (.22 * wander(d, 6, r, True)), .20, True))
    sh = sum(np.sin(ptone(np.full(N(d), f) * (1 + .012 * wander(d, 8, r, True)))) * a for f, a in ((831, 1), (1247, .5), (1660, .3))); return lsat(np.stack(L) * .42, 1.7) + unit(sh) * .045
@sfx('gas_jet_end', 3, q=3)
def _(r, i):
    """The valve falls shut on it. Bang, and the quiet after it is a good part of the sound: one breath out of the pipe, one drop of the flap, nothing."""
    d = 1.15; return finish(space(mix((clack(r, 420 * jit(r), .12, .0009, 128, 1.4, .1, .3, 4), 1), (thump(.4, 126 * jit(r), 48, .02, .06), .9), (alu(r, 240 * jit(r), .4, .8, .0009), .35, .003), (norm(svf(pink(.5, r), 1500 * np.exp(-T(.5) / .10) + 160, .8) * dec(.5, .10, .004), 0), .45, .012), (clack(r, 520 * jit(r), .06, .0009, 150, 1.1, .06, .16, 3), .28, .17), (clack(r, 540 * jit(r), .05, .0009, 150, 1.1, .06, .14, 3), .12, .26), dur=d), hold(1.2, 12), .20, 60), 1.6, end=-46, fade=.25)
@sfx('cell_sag', 3, q=3)
def _(r, i):
    """A wall seven metres high remembers that it is a bag. It folds from the top, the net goes with it, and forty years of dust come out of the seams."""
    d = 2.4; e = curve(d, (0, 0), (.25, 1), (.9, .7), (d, 0)); f = np.zeros(N(d)); [add(f, flap(r, r.uniform(.4, 1), r.uniform(.4, .7)), t, 1) for t in np.sort(r.uniform(.05, 1.5, 9))]
    return finish(space(mix((norm(svf(brown(d, r), 130 + 420 * e, .8) * e, 0), 1), (norm(cloth(r, d, 170, 2300, 12) * e, 0), .5), (norm(f, 0), .6), (norm(creak(r, 1.4, 34, 12, 230 * jit(r), 9, .10), 0), .22, .2), (skin(r, .8, 52, 1, .16), .7, 1.05), (norm(crunch(r, d, 90 * e, 1200, 6000), 0), .10)), hold(1.8, 14), .24, 40), 1.5, end=-46, fade=.5)
@sfx('cell_fill_loop', 1, loop=True, q=4)
def _(r, i):
    """The ship puts it back: a pipe as thick as a thigh, a bag finding its corners, one after the other."""
    d = 3.0; n = N(d); p = np.zeros(n); [add(p, flap(r, r.uniform(.3, .8), .5), t, 1, True) for t in every(d, .5, r, .3)]; return unit(lsvf(lnoise(d, band(90, 3800, -.5), r), 420 * 2 ** (.2 * wander(d, 3, r, True)), 1.6, 'bp')) * .32 * (1 + .2 * wander(d, 11, r, True)) + unit(lnoise(d, band(40, 200, -.4), r)) * .20 + unit(p) * .12 + unit(whine(r, d, 138.6, .008, 2, ((1, 1), (2, .5), (3, .25)))) * .06
@sfx('cell_full', 3, q=3)
def _(r, i):
    """Tight again. The net takes the load, knot by knot, and the skin of it goes: tum."""
    d = 1.4; return finish(space(mix((skin(r, .9, 62 * jit(r), 1, .2), 1), (creak(r, .6, 20, 60, 300 * jit(r), 8, .08), .4), (wire(r, 138.6, 1.0, .7, 1.2), .25, .05), (clack(r, 800 * jit(r), .05, .0005, 200, 1, .12, .14, 3), .3, .03), dur=d), hold(1.4, 16), .20, 45), 1.4, end=-46, fade=.35)
@sfx('riser_loop', 1, loop=True, q=4)
def _(r, i):
    """The same gas, straight up through a grating you are standing on. The bars sing, and the grit goes with you."""
    d = 3.0; gr = np.zeros(N(d)); [add(gr, clack(r, r.uniform(1500, 3800), .02, .0002, 380, .3, .2, .05, 2), t, r.lognormal(-1, .6), True) for t in np.sort(r.uniform(0, d, 60))]; b = np.stack([blast(r, d, 470 * 2 ** (.2 * wander(d, 5, r, True)), .13, True) for _ in range(2)]); bars = unit(lring(lnoise(d, band(200, 4000), r) * .3, bar(415, r, .16, 2800, ratios=RAIL))); return lsat(b * .40, 1.6) + bars * .09 + unit(gr) * .05
@sfx('net_down', 3, q=3)
def _(r, i):
    """Netting coming down the inside of a frame: rope over a round edge, and then forty toggles, one to a knot, and it hangs there and swings."""
    d = 1.9; k = np.zeros(N(1.3)); [add(k, plank(r, .16, 480 * jit(r, .2), .03, .0005), t, r.uniform(.3, 1)) for t in np.sort(r.beta(1.6, 1.4, 22)) * 1.0]; return finish(space(mix((scrape(r, .8, 260, 2600, None, 26), .6), (norm(k, 0), .7, .05), (creak(r, .9, 26, 12, 340 * jit(r), 8, .08), .5, .75), (thump(.4, 110, 60, .02, .06), .7, .92), (cloth(r, 1.2, 200, 2000, 14), .3), dur=d), hold(1.3, 18), .18, 70), 1.4, end=-46, fade=.35)

# ── Wind ─────────────────────────────────────────────────────────────────────
@sfx('gust_warn', 3, q=3)
def _(r, i):
    """It is coming across. No note anywhere: a low swell from one side, and every loose thing on that side beginning to beat, slowly, and then not slowly. 1.4 s, and it does not stop, it is overtaken."""
    d = 1.75; u = np.minimum(T(d) / 1.45, 1); e = u ** 1.5 * curve(d, (0, 1), (1.5, 1), (d, 0)); f = np.zeros(N(d)); t = .04
    while t < 1.5: v = .25 + .75 * t / 1.5; add(f, flap(r, v, .75 + .4 * t / 1.5), t); t += r.uniform(.8, 1.2) * (.24 - .13 * t / 1.5)
    return finish(space(mix((norm(svf(pink(d, r), 130 + 380 * u ** 2, .75) * e, 0), 1), (norm(f, 0), .85), (norm(lp(brown(d, r), 110) * e, 0), .5)), sky(.7, 20), .08, 60), 1.4, end=-60, fade=.15)
@sfx('gust_loop', 1, loop=True, q=4)
def _(r, i):
    d = 4.0; L = []; g = .75 + .25 * wander(d, 1.6, r, True)
    for c in range(2): L.append((unit(lsvf(lnoise(d, band(45, 8000, -.5), r), 640 * 2 ** (.9 * (g - .75) * 2), .75)) * .55 + unit(lsvf(lnoise(d, band(300, 4000), r), 1050 * 2 ** (.35 * wander(d, 1.8, r, True)), 1.8, 'bp')) * .22) * g + sing(r, d, 277.2 * (1, 1.5)[c], 26, 1.0) * .05)
    return lsat(np.stack(L) * 1.0, 1.4)
@sfx('streamer_flap_loop', 1, loop=True, q=4)
def _(r, i):
    """Two metres of red bunting standing straight out."""
    d = 3.0; return unit(flaps_(r, d, 13, .7 + .3 * wander(d, 2, r, True), 1.7)) * .5 + unit(flaps_(r, d, 27, .7 + .3 * wander(d, 3, r, True), 3.0)) * .18

# ── Ballast ──────────────────────────────────────────────────────────────────
@sfx('ballast_doors', 2, q=3)
def _(r, i):
    """A bay in the belly: the lamp's relay, four dogs, and two leaves of riveted sheet falling open over your head."""
    d = 2.2; return finish(space(mix((relaybox(r, 900), .4), (norm(np.concatenate([fit(clack(r, 640 * jit(r, .06), .08, .0007, 160, 1.2, .15, .25, 4), N(.085)) for _ in range(4)]), 0), .7, .08), (creak(r, .7, 22, 60, 190 * jit(r), 11, .16), .6, .35), (blow(r, 1.2, join(plate(2.4, 1.4, .006, r, .9, 700, .95, 6000, 34, keep=150), bar(142 * jit(r), r, .7, 1500, ratios=DISC) + (.6,)), STEEL, (112, 42, .025, .08), ((0, .0009, 1), (.075, .001, .7)), .5, 4.5), 1, .78), (norm(chainrun(r, .7, 9), 0), .2, .85), dur=d), sky(1.0, 22), .16, 50), 1.5, end=-46, fade=.5)
@sfx('ballast_drop', 2, q=3)
def _(r, i):
    """The hook lets go. Ten tonnes leave; the ship, which has been pulled down by them for sixty years, comes up a finger's breadth and says so."""
    d = 2.6; return finish(space(mix((clack(r, 380 * jit(r), .2, .0012, 104, 1.5, .15, .45, 4), 1), (alu(r, 164, .8, 1.3, .0012), .6, .004), (norm(pour(r, .9, curve(.9, (0, 1), (.9, 0)), 500, 6000), 0), .4, .02), (whoosh(r, .9, 90, 500, .35, .9, 1.5), .7, .05), (creak(r, 1.5, 9, 18, 96 * jit(r), 13, .4), .6, .4), (skin(r, .9, 44, 1, .3), .5, .35), dur=d), sky(1.0, 24), .16, 42), 1.5, end=-46, fade=.5)
@sfx('ballast_whistle', 2, q=3)
def _(r, i):
    """On its way down past you: a square thing falls badly and whistles worse. It comes from above and goes down in pitch for as long as you listen to it."""
    d = 3.2; u = T(d) / d; f = 620 * 2 ** (-1.5 * u ** .9); tum = .55 + .45 * np.sin(phase(2.6 + 5 * u)); x = unit(svf(white(d, r), f, 9, 'bp')) * .8 + unit(np.sin(phase(f * (1 + .01 * wander(d, 8, r))))) * .25 + unit(svf(pink(d, r), f * .5, .9)) * .5; return finish(norm(x * tum * curve(d, (0, 0), (.25, 1), (1.4, .6), (d, 0)), 0), 1.4, end=-50, fade=.8)
@sfx('ballast_land_far', 3, q=3)
def _(r, i):
    """Four hundred metres down and a second and a bit ago. Small. Nothing in it but the ground, the ground again from the next street, and what had been standing there. It is the quietest bang in the game and nobody is
    to miss it, so there is no top on it and no hurry in it."""
    d = 3.4; x = mix((thump(1.2, 62 * jit(r), 30, .05, .20, 1, 1.4, .006), 1), (burst(r, 1.0, [(45, .7, 4), (110, .5, 3), (260, .3, 0), (600, .16, -6)], .006), .8), (thump(1.0, 56, 30, .05, .18, 1, 1.2, .01), .30, .19), (thump(.9, 50, 28, .05, .16, 1, 1.2, .012), .16, .43), (lp(rubble(r, 1.6, 26, 1.2, 160, 700), 700), .16, .28), (lp(norm(pour(r, 2.2, curve(2.2, (0, 0), (.3, 1), (2.2, 0)), 200, 1200), 0), 600), .10, .25), dur=d); return finish(lp(x, 900, 2), 1.2, end=-46, fade=1.0)
@sfx('ballast_hit', 3, q=3)
def _(r, i):
    """And when it does not miss: a block two metres high through the middle of a boat."""
    d = 3.0; return record(space(mix((burst(r, 1.2, [(42, .7, 5), (100, .55, 5), (260, .36, 3), (720, .22, 2), (2100, .14, 1), (5600, .08, -2)], .002), 1), (thump(1.1, 98 * jit(r), 28, .045, .19, 1, 2, .002), 1.2), (blow(r, 1.6, join(plate(2.6, 1.8, .008, r, 1.0, 620, .95, 6000, 26, keep=190), bar(118, r, .9, 1300, ratios=DISC) + (.7,)), HUGE, (96, 32, .04, .15), ((0, .0009, 1), (.05, .001, .6)), .7, 5), .9, .002), (salt10(r, 1.6), .6, .03), (crumple(r, .5, 30, .3, 300, 3600), .35, .01), (norm(chainrun(r, .9, 10), 0), .15, .3), dur=d), sky(1.0, 26), .14, 40), (0, 0, -1, -2, -4, -5, -7, -11, -19), (-20, 4, .004, .14), 1.7, -48, .6, 26, .15, push=9)

# ── Gun blisters ─────────────────────────────────────────────────────────────
@sfx('blister_open', 2, q=3)
def _(r, i):
    d = 1.3; return finish(space(mix((clack(r, 760 * jit(r), .08, .0006, 180, 1.2, .2, .25, 4), .7), (servo(r, .7, 120, 420, 11, .15, .25), .5, .05), (scrape(r, .6, 500, 3600, None, 44, bar(330, r, .12)), .35, .08), (alu(r, 280, .5, .8, .0008), .7, .68), (thump(.3, 130, 62, .015, .04), .6, .68), (relaybox(r, 1500), .4, .78), dur=d), sky(.8, 28), .12, 70), 1.5, end=-46, fade=.25)
@sfx('blister_shut', 2, q=3)
def _(r, i): d = 1.1; return finish(space(mix((servo(r, .45, 380, 110, 11, .1, .2), .45), (scrape(r, .4, 500, 3200, None, 44, bar(330, r, .12)), .3, .03), (blow(r, .8, join(plate(1.4, 1.2, .012, r, .4, 800, .95, 6000, 60, keep=110), bar(230, r, .4, 1700, ratios=DISC) + (.6,)), STEEL, (128, 52, .018, .05), ((0, .0008, 1),), .5, 4), 1, .42), dur=d), sky(.8, 29), .12, 70), 1.5, end=-46, fade=.25)
@sfx('blister_fire', 5, q=3)
def _(r, i):
    """A wax gun: a fat, wet cough with a hot edge. Not a rifle. It seals things."""
    k = jit(r, .05); x = shot(r, .5, [(80, .26, 1), (190, .2, 3), (460, .14, 2), (1100, .085, 0), (2700, .05, -4), (7000, .03, -9)], (.3, .0005), (230 * k, 70, .016, .05, 1.2), (.7, .0045), 2.6); return finish(space(mix((x, 1), (norm(svf(pink(.3, r), 1900 * np.exp(-T(.3) / .06) + 300, 2.2, 'bp') * dec(.3, .07, .003), 0), .4, .01), (alu(r, 390 * jit(r), .14, .35, .0005), .22, .002)), sky(.7, 30), .16, 60), 1.6, end=-46, fade=.1)
@sfx('blister_burst', 3, q=3)
def _(r, i):
    """Off the side of the ship in one piece, guns and all, and then it is somebody else's."""
    d = 3.0; x = boom(r, 1.2, (138 * jit(r), 40, .034, .15, 1.15), [(50, .8, 2), (130, .6, 3), (340, .42, 2), (950, .27, 1), (2700, .16, 0), (7500, .09, -4)], .008, 3); return record(space(mix((x, 1), (norm(ring(hitpulse(N(1.6), 0, .0009), plate(2.2, 1.6, .006, r, 1.0, 900, .95, 7000, 40, keep=170)), 0), .6, .004), (tear(r, .5, 400, 5000), .5, .05), (crumple(r, .5, 34, .3, 400, 4200), .4, .01), (clatter(r, 1.8, 13, (300, 3600), (.05, .4)), .3, .12), (creak(r, .9, 60, 14, 180, 11, .2), .3, .3), (norm(chainrun(r, 1.0, 9), 0), .12, .5), dur=d), sky(1.2, 31), .18, 45), (-1, 0, -1, -2, -3, -5, -7, -11, -19), (-20, 4, .004, .12), 1.7, -48, .6, 28, push=8)

# ── Underfoot ────────────────────────────────────────────────────────────────
@sfx('step_canvas', 6)
def _(r, i):
    """Doped cloth over nothing: a drum with no note, and a crackle in the dope. One would rather not."""
    return finish(mix((skin(r, .34, 92 * jit(r, .08), .9, .055), 1), (skin(r, .28, 104 * jit(r, .08), .7, .045), .5, .064 * jit(r, .15)), (norm(crunch(r, .2, curve(.2, (0, 420), (.1, 160), (.2, 10)), 1500, 6000), 0), .13, .004), (scrape(r, .06, 500, 3000, None, 50), .10, .03), (gear(r), .07, .02)), 1.35, end=-46)
@sfx('step_rope', 6)
def _(r, i):
    """Netting: the boot finds a rung, the rung finds its knots."""
    return finish(mix((thump(.18, 168 * jit(r), 92, .010, .026), .8), (creak(r, .20, 90 * jit(r, .2), 44, 430 * jit(r, .1), 7, .05), .65, .01), (plank(r, .18, 410 * jit(r, .15), .03, .0008), .5), (cloth(r, .24, 300, 2600, 24), .4, .01), (plank(r, .14, 620 * jit(r, .2), .02, .0006), .22, .07 * jit(r, .2)), (gear(r), .10, .03)), 1.35, end=-46)
@sfx('imp_canvas', 6, q=3)
def _(r, i):
    """A bullet through doped cloth: in, a slap, a little tear, and out the other side with nothing to show for it."""
    return finish(mix((norm(hp(white(.010, r), 1100) * dec(.010, .0018, .00005), 0), .75), (skin(r, .4, 138 * jit(r, .1), 1, .06), 1, .001), (tear(r, r.uniform(.05, .10), 900, 6500), .5, .004), (flap(r, .8, 2.0 * jit(r, .15)), .35, .05)), 1.55, end=-46, fade=.08)
@sfx('imp_rope', 5, q=3)
def _(r, i): return finish(mix((thump(.16, 240 * jit(r), 104, .009, .022), .9), (burst(r, .1, [(300, .05, 1), (900, .035, 1), (2600, .02, -1), (6500, .012, -6)], .0002), .9), (creak(r, .24, 110, 40, 520 * jit(r, .1), 7, .05), .3, .01), (wire(r, 277 * jit(r, .1), .3, .5, .25), .25)), 1.5, end=-46, fade=.06)

# ── Doors ────────────────────────────────────────────────────────────────────
@sfx('ship_gate', 2, q=3)
def _(r, i):
    """A bulkhead that weighs as much as a bicycle: aluminium, eight latches, a counterweight, and rubber all the way round."""
    d = 2.3; x = np.zeros(N(.55)); [add(x, clack(r, (1150 + 60 * k) * jit(r), .045, .0004, 230, .9, .18, .13, 3), .015 + .055 * k, .7 + .04 * k) for k in range(8)]
    return finish(space(mix((x, .8), (scrape(r, 1.3, 420, 3200, curve(1.3, (0, 0), (.2, 1), (1.1, .8), (1.3, 0)), 36, bar(262, r, .14)), .45, .5), (servo(r, 1.4, 90, 210, 13, .15, .15), .25, .48), (norm(chainrun(r, 1.2, 14, (1100, 2600), .04), 0), .15, .55), (alu(r, 196, .6, 1.0, .0012), .65, 1.75), (thump(.4, 112, 54, .02, .06), .8, 1.75), dur=d), hold(1.2, 33), .18, 60), 1.45, end=-46, fade=.4)
@sfx('ship_door', 2, q=3)
def _(r, i):
    """The door in the side. A wheel, a seal that has not been broken this week, and then four hundred metres of weather come in at once."""
    d = 2.6; u = T(1.9) / 1.9; w = norm(svf(pink(1.9, r), 220 + 1500 * np.minimum(u * 2.4, 1), .8) * curve(1.9, (0, 0), (.25, 1), (.9, .5), (1.9, 0)), 0); return finish(space(mix((norm(np.concatenate([fit(clack(r, 900 * jit(r, .05), .04, .0005, 210, 1, .1, .14, 3), N(.09)) for _ in range(5)]), 0), .55), (clack(r, 520 * jit(r), .12, .0007, 146, 1.3, .2, .3, 4), .9, .5), (air(r, .4, .10, 700, 7000, .004), .5, .52), (w, .9, .56), (creak(r, .8, 24, 46, 260 * jit(r), 10, .12), .4, .6), (alu(r, 178, .6, 1.0, .0013), .55, 1.5), (skin(r, .7, 60, 1, .16), .5, .6), dur=d), hold(1.3, 35), .16, 55), 1.45, end=-46, fade=.5)

# ── Rigger: light, on a line ─────────────────────────────────────────────────
@sfx('rigger_step', 5, q=4)
def _(r, i):
    """Two narrow hooks for feet and a karabiner that is never quite still."""
    p = (np.array([740, 1320, 2250, 3700]) * jit(r, .08), np.array([1, .8, .55, .3]), np.array([.034, .026, .018, .010])); return finish(mix((foot(r, p, box_modes(r, 190, .035), .0007, .24, (260 * jit(r, .1), 560, 11), .06, .04), 1), (alu(r, 520 * jit(r, .1), .07, .2, .0005), .3), (clack(r, 3400 * jit(r, .08), .03, .00018, 600, .3, .2, .08, 3), .28, .04)), 1.35, end=-46)
@sfx('rigger_clip', 3, q=3)
def _(r, i): return finish(space(mix((clack(r, 2900 * jit(r), .05, .0002, 520, .5, .25, .14, 4), 1), (clack(r, 2200 * jit(r), .06, .00025, 430, .7, .25, .16, 4), .9, .055), (wire(r, 415 * jit(r), .5, .7, .5), .4, .06)), sky(.5, 36), .12, 200), 1.4, end=-46, fade=.12)
@sfx('rigger_reel_loop', 1, loop=True, q=4)
def _(r, i):
    """A pawl on a drum, thirty a second, and the line running through a guide."""
    d = 2.0; x = np.zeros(N(d)); [add(x, clack(r, (2100, 2350)[k % 2] * jit(r, .03), .012, .0002, 420, .5, .2, .03, 2), t, (1, .7)[k % 2], True) for k, t in enumerate(every(d, 1 / 32, r, .06))]; return unit(x) * .4 + unit(whine(r, d, 415, .012, 3, ((1, 1), (2, .5), (3, .3)))) * .09 + unit(lnoise(d, band(1200, 7000), r)) * .06
@sfx('rigger_swing', 3, q=3)
def _(r, i):
    """Off the edge and round: the line comes tight, and something of eighty kilos goes by at the end of it."""
    d = 1.3; return finish(space(mix((wire(r, 138.6 * jit(r), 1.0, 1, .9), .7), (creak(r, .5, 30, 80, 360 * jit(r), 8, .07), .35, .02), (whoosh(r, .85, 150, 1700, .55, 1, 1.7), 1, .08), (norm(chainrun(r, .5, 6, (1800, 3600), .04), 0), .2, .3), (clack(r, 1400 * jit(r), .05, .0004, 280, .8, .2, .13, 3), .5, .86), dur=d), sky(.7, 38), .12, 70), 1.4, end=-46, fade=.2)
@sfx('rigger_fire', 5, q=3)
def _(r, i):
    """A rivet gun: compressed air, a set punch, thin and mean."""
    k = jit(r, .06); x = shot(r, .22, [(220, .08, 0), (600, .065, 2), (1500, .05, 3), (3600, .034, 1), (8500, .02, -4)], (.5, .00028), (460 * k, 150 * k, .008, .018, .8), (.4, .0016), 2.2); return finish(space(mix((x, 1), (alu(r, 820 * k, .08, .2, .0003), .35), (air(r, .2, .04, 1500, 9500, .002), .35, .01)), sky(.5, 40), .15, 120), 1.55, end=-46, fade=.08)
@sfx('rigger_cut', 3, q=3)
def _(r, i):
    """The line, shot through. A wire under load says one word."""
    d = 1.3; w = wire(r, 207.7 * jit(r), 1.1, 1, 1.3); return finish(space(mix((norm(hp(white(.010, r), 1500) * dec(.010, .0016, .00005), 0), .8), (warp(w, np.cumsum(1 - .25 * T(1.1) / 1.1)[:N(1.05)]), 1, .001), (whoosh(r, .35, 500, 3800, .2, 1.2, 1.6), .55, .02), (clack(r, 2600, .05, .0002, 480, .5, .2, .12, 3), .4, .22), (norm(chainrun(r, .4, 5, (1800, 3800), .04), 0), .2, .3), dur=d), sky(.7, 42), .15, 90), 1.6, end=-46, fade=.2)
@sfx('rigger_die', 3, q=3)
def _(r, i): return finish(space(mix((collapse(r, 1.0, 9, (700, 4400), (.03, .16), (160, 66)), 1), (powerdown(r, .5, 640 * jit(r, .08), 110, .13), .32), (sparks(r, .5, curve(.5, (0, 700), (.5, 10)), 2500, 9500), .24), (wire(r, 311, .8, .7, .7), .3, .05), (norm(chainrun(r, .6, 6, (1800, 3600), .04), 0), .2, .25)), sky(.8, 44), .14, 80), 1.6, end=-46, fade=.25)

# ── Adjuster: heavy, for as long as it holds the block ───────────────────────
@sfx('adjuster_step', 5, q=3)
def _(r, i):
    """Ten tonnes' worth of care: a wide flat foot on a grating that sags under it."""
    p = join(bar(212 * jit(r), r, .26, 1600, ratios=RAIL), plate(1.6, .9, .008, r, .24, 700, 1, 5000, 40, keep=90) + (.7,)); return finish(mix((foot(r, p, box_modes(r, 60, .17), .0026, .7, (70 * jit(r, .1), 170, 10), .12, .10), 1), (thump(.45, 98 * jit(r), 40, .022, .07), .9), (creak(r, .4, 34, 14, 260 * jit(r), 8, .09), .22, .08), (chips(r, .4, 7, .25), .10, .03)), 1.5, end=-46, fade=.1)
@sfx('adjuster_lift', 2, q=3)
def _(r, i): d = 1.4; return finish(space(mix((servo(r, 1.0, 60, 210, 13, .3, .15), .7), (scrape(r, .5, 260, 2200, None, 30), .45), (norm(crunch(r, .8, curve(.8, (0, 900), (.8, 20)), 600, 4000, .6), 0), .3), (creak(r, .7, 16, 34, 142 * jit(r), 11, .2), .4, .2), (clack(r, 540 * jit(r), .12, .0008, 140, 1.3, .15, .3, 4), .8, .95), (thump(.35, 104, 54, .018, .05), .6, .95), dur=d), sky(.7, 46), .12, 55), 1.45, end=-46, fade=.25)
@sfx('adjuster_heave', 3, q=3)
def _(r, i):
    """Both arms, once, and it is lighter than it has been all day."""
    d = 1.3; return finish(space(mix((servo(r, .35, 90, 420, 11, .1, .3), .6), (clack(r, 460 * jit(r), .14, .0009, 126, 1.4, .15, .3, 4), 1, .10), (whoosh(r, .75, 70, 620, .32, .9, 1.5), 1, .12), (air(r, .4, .09, 600, 6500, .004), .4, .11), (chips(r, .8, 14, .5), .2, .12), (alu(r, 180, .4, .7, .0012), .35, .11), dur=d), sky(.7, 48), .12, 50), 1.5, end=-46, fade=.25)
@sfx('adjuster_swing', 3, q=3)
def _(r, i): d = 1.0; return finish(space(mix((whoosh(r, .6, 80, 900, .55, 1, 1.7), 1), (servo(r, .4, 100, 330, 11, .15, .3), .4), (blow(r, .6, bar(172 * jit(r), r, .3, 1500, ratios=DISC), STEEL, (118, 46, .02, .06), ((0, .0009, 1),), .5, 4.5), .85, .33), (chips(r, .5, 12, .3), .2, .33), dur=d), sky(.7, 50), .12, 55), 1.5, end=-46, fade=.2)
@sfx('adjuster_block_break', 3, q=3)
def _(r, i):
    """The block goes, and with it everything that was holding the poor thing down."""
    d = 1.9; return record(space(mix((burst(r, .7, [(70, .4, 3), (180, .3, 4), (460, .2, 3), (1300, .13, 2), (3800, .08, 0), (8500, .04, -4)], .0006), 1), (thump(.6, 122 * jit(r), 42, .026, .08), .9), (salt10(r, 1.3), .8, .01), (rubble(r, 1.3, 34, .9, 300, 2000), .35, .06), dur=d), sky(.8, 52), .14, 55), (-3, 0, 0, -1, -2, -3, -5, -9, -16), (-20, 4, .003, .09), 1.6, -46, .35, 30, push=10)
@sfx('adjuster_die', 2, q=3)
def _(r, i): d = 2.8; x = punch(boom(r, 1.0, (128 * jit(r), 40, .034, .12, 1), [(58, .5, 1), (155, .42, 2), (430, .3, 1), (1250, .2, 1), (3700, .11, -1)], .007), BANG, .12, 4.5); return finish(space(mix((x, 1), (powerdown(r, 1.2, 176 * jit(r), 28, .36, 3), .5, .02), (creak(r, .9, 40, 9, 128, 12, .24), .35, .35), (collapse(r, 1.6, 12, (260, 2900), (.05, .4), (98, 36), HUGE), 1, .8), (alu(r, 150, .9, 1.4, .0016), .4, .82), dur=d), sky(1.0, 54), .14, 45), 1.5, end=-46, fade=.45)
@sfx('robot_overboard', 4, q=3)
def _(r, i):
    """Off it goes. The surprise, a servo running with nothing under it, and all of it falling away: nobody has ever heard the end of this one."""
    d = 2.6; k = jit(r, .12); u = T(d) / d; run = servo(r, 2.2, 160 * k, 620 * k, 10, .08, .7); cry = throat(r, .34, (260 + 90 * np.sin(np.pi * T(.34) / .34)) * k, [(820, 4, 1), (1900, 6, .8), (3000, 6, .4)], 3, .3); x = mix((cry, .8), (run, .8, .12), (cloth(r, 1.6, 300, 2600, 26), .35, .1), (clack(r, 1500 * k, .05, .0004, 280, .8, .2, .13, 3), .5)); x = fit(x, N(d + .8)); y = warp(x, np.cumsum(1 - .28 * u)); cut = 9000 * np.exp(-3.6 * u) + 260
    return finish(norm(svf(y, cut, .7) * np.exp(-2.5 * u ** 1.3), 0), 1.4, end=-46, fade=.8)

# ── Coming down ──────────────────────────────────────────────────────────────
@sfx('settle_valve', 1, q=3)
def _(r, i):
    """The big one. A wheel the height of a child, a quarter turn at a time, four quarters; on the last of them it is no longer a matter of turning it. A C sharp from the plate, because it is amber."""
    d = 4.2; x = np.zeros(N(d))
    for k in range(4): t = .05 + .62 * k; add(x, creak(r, .42, 18 + 4 * k, 34 + 6 * k, 170 * (1 + .04 * k), 11, .16), t, .55); add(x, clack(r, 470 * jit(r), .14, .0009, 132, 1.4, .15, .35, 4), t + .42, .75 + .08 * k)
    f = CS5; return finish(space(mix((x, 1), (norm(ring(hitpulse(N(1.6), 0, .0005), (f * np.array([1, 1.003, 2.0, 2.71, 5.0]), np.array([1, .8, .5, .4, .15]), np.array([1.4, 1.2, .8, .5, .2]))), 0), .35, 2.33), (blow(r, 1.4, bar(118, r, .9, 1200, ratios=DISC), HUGE, (98, 34, .04, .14), ((0, .0012, 1),), .4, 5), 1, 2.34), (norm(svf(pink(1.7, r), 200 + 900 * np.minimum(T(1.7) / .9, 1), .8) * curve(1.7, (0, 0), (.8, 1), (1.7, .0)), 0), .7, 2.4), dur=d), sky(1.2, 56), .16, 45), 1.5, end=-46, fade=.6)
@sfx('settle_gas_loop', 1, loop=True, q=6)
def _(r, i):
    """All of it, slowly. Not a jet: a breath let out that has been held since the ship was built. Wide, soft, with a low note in it that is nearly a chord."""
    d = 12.0; L = []
    for c in range(2): g = .8 + .2 * wander(d, .4, r, True); L.append(unit(lsvf(lnoise(d, band(60, 5200, -.5), r), 520 * 2 ** (.3 * wander(d, .5, r, True)), .75)) * .40 * g + sum(sing(r, d, f, 18, .3) * a for f, a in ((92.5, .16), (138.6, .14), (207.7, .08))) + unit(lnoise(d, band(1800, 7000, -.4), r)) * .035 * g)
    return np.stack(L)
@sfx('ship_settle', 1, q=5)
def _(r, i):
    """Four hundred and thirty metres of airship sitting down on the salt, tail first, at walking pace. It is not a crash. Frame after frame takes the ground, one a third of a second, each a drum and a crunch; then the cover comes
    down over all of it, and goes on coming down; and one wire, late."""
    d = 13.0; b = np.zeros((2, N(d))); e = curve(d, (0, 0), (.6, .7), (4.5, 1), (7.0, .5), (10.5, .08), (d, 0))
    for c in range(2): q = rng('settle', c); b[c] += norm(svf(brown(d, q), 70 + 170 * e, .8) * e, 0) * .8 + norm(crunch(q, d, 30 + 2600 * e ** 1.5, 500, 5200, .6), 0) * .26 + norm(pour(q, d, e, 300, 4200), 0) * .16
    for k in range(17): t = .3 + .36 * k * 1.02 ** k; p = -.8 + 1.6 * k / 16; a = .5 + .5 * math.sin(math.pi * min(1, (k + 3) / 14)); add(b, stereo(mix((thump(1.1, 74 * jit(r, .08), 28, .05, .16, 1, 1.8, .004), 1), (skin(r, .9, 50 * jit(r, .1), 1, .22), .7), (alu(r, 132 * jit(r, .1), .7, 1.1, .0018), .32, .02), (boulders(r, .7, 4, .4), .3, .03)), p), t, .72 * a)
    for t, p in ((1.6, -.5), (3.4, .2), (5.6, .6), (7.6, -.1)): add(b, stereo(creak(r, 2.2, 14, 5, r.uniform(66, 92), 14, .5), p), t, .34)
    for t in (6.8, 7.7, 8.8, 10.0): add(b, stereo(norm(svf(brown(1.8, r), 260 * np.exp(-T(1.8) / .8) + 60, .8) * np.sin(np.pi * T(1.8) / 1.8) ** 1.2, 0), r.uniform(-.6, .6)), t, .30 * (1 - .12 * (t - 6.8)))
    add(b, stereo(wire(r, 69.3, 2.6, 1, 3.5), .3), 10.4, .16); return finish(space(b, fit(sky(2.4, 58, 2), N(2.4)), .16, 38), 1.45, end=-54, fade=1.6)
@sfx('supper_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """A street with people in it. The first in the game, and they are out of practice: they stand about. Feet on paving, a word too low to catch, somebody answers; a door that is left open; plates; a shutter going up instead of
    down; one laugh, halfway through, that surprises everybody. No wind, no ropeway, and the works are off."""
    d = 36.0; n = N(d); H = decay_ir(1.9, [(140, 1.1, .6), (420, 1.6, 1), (1300, 1.1, .7), (3600, .5, .25)], rng('supper air'), 2, .03, .03); H = H / np.sqrt((H ** 2).sum() / 2); b = np.zeros((2, n))
    def put(x, t, a, pan, fc): add(b, stereo(lp(hp(norm(x, 0), 90), fc), pan), t % d, a, True)
    def murmur(q, f0, m):
        """A few syllables with the consonants left at home: enough to hear that it is a question."""
        L = []; up = q.random() < .3
        for j in range(m): a = q.uniform(.10, .24); u = T(a) / a; f = f0 * (1 + .10 * math.sin(j * 1.7) + (.18 * j / m if up else -.10 * j / m)) * (1 + .03 * np.sin(np.pi * u)); v = [(q.uniform(330, 700), 4, 1), (q.uniform(900, 1900), 6, .5), (2500, 6, .15)]; L += [throat(q, a, f, v, 1.2, .05, .25) * np.sin(np.pi * u) ** .6 * q.uniform(.6, 1), np.zeros(N(q.uniform(.01, .08)))]
        return np.concatenate(L)
    for k in range(34): q = rng('people', k); w = k % 3; f0 = (118, 205, 150, 235)[int(q.integers(4))] * jit(q, .08); put(murmur(q, f0, int(q.integers(3, 9))), 1.05 * k + q.uniform(-.4, .4), .12 * q.uniform(.5, 1), q.uniform(-.95, .95), 1700 + 900 * (w == 0))
    q = rng('laugh'); put(np.concatenate([np.concatenate([throat(q, .10, 240 * .95 ** j, [(760, 4, 1), (1300, 5, .7)], 1.2, .05, .5) * np.sin(np.pi * T(.10) / .10) ** .6 * .9 ** j, np.zeros(N(.07))]) for j in range(6)]), 19.4, .13, .35, 2300)
    for k in range(30): q = rng('feet', k); put(mix((clack(q, 1500 * jit(q, .2), .012, .0005, 280, .8, .2, .05, 2), 1), (thump(.1, 170, 100, .008, .018), .6)), q.uniform(0, d), .05 * q.uniform(.4, 1), q.uniform(-.9, .9), 3200)
    for t0, p in ((4.6, .6), (5.1, .62), (12.8, .55), (23.3, .6), (24.0, .58), (31.2, .63)): q = rng('plates', t0); put(modal(.3, q.uniform(1900, 3100) * np.array([1, 1.7, 2.6]), [1, .5, .3], [.10, .06, .03], .3), t0, .06, p, 4200)
    q = rng('door'); put(mix((creak(q, .5, 40, 60, 420, 8, .07), 1), (plank(q, .3, 150, .06), .5, .5)), 9.2, .08, -.6, 1800); put(np.concatenate([fit(plank(q, .1, 390 * jit(q, .1), .03, .0005), N(.055)) for _ in range(16)]), 15.6, .09, -.2, 2600); put(creak(q, .7, 14, 20, 700, 6, .08), 28.0, .04, .8, 2400)
    b = b * .5 + np.stack([cconv(b[c], H[c]) for c in range(2)]) * .7; air_ = np.stack([unit(lsvf(lnoise(d, band(80, 2400, -.7), r), 360, .7)) * (.8 + .2 * wander(d, .2, r, True)) for _ in range(2)]); return b + air_ * .010
