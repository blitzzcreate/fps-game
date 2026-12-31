"""The Lodestar. A working ship with nobody working in her, and one note under everything: her dynamo runs slow, so the mains are at forty-eight and a half and not at fifty, and what hums on board hums a G that is a little flat (`HUM`, 97 Hz). Whatever is steel answers to that.
So there are three families here. Steel is loose: it rattles, scrapes, and when a coil is on it is all at once very quiet and very far away from where it was. Whatever a coil holds has stopped ringing (`gripped`): the same clang with a hand on it. Brass does not care: it is the only thing aboard with a clear note, a
clean fifth over the hum and in tune with nobody (`brass_`), and one can tell a brass hand from a steel one with one's eyes shut. Teak is wet, and says as little as it can.
A coil switching on is the sound that has to be learned: a contactor that chatters, a hum that climbs into its place, `tock` (`coil_on`, and the `tock` is 1.2 s in: src/audio/lodestar.js starts the file as late as leaves the time there is). Off by itself it sighs; cut, it is simply not there any more, and what one hears is what it was holding."""
from parts import *
from sfx_guns import jit, boom, shot, cloth
from sfx_foley import crunch, box_modes, gear, boot
from sfx_robots import throat, foot, collapse, powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import iron, creak
from sfx_cut import lap_, splash, rush, irn, oakbeam
from sfx_station import bubbles, put_, wetroom, arcing
from sfx_minster import bronze
from voicing import STEEL, HUGE, BANG

HUM = 97.0; G5 = HUM * 8

# ── Where one is ─────────────────────────────────────────────────────────────
@lru_cache(None)
def deckair(dur=1.2, seed=0, ch=1):
    """On deck: the front of a deckhouse, a gantry leg, a hatch, and then nothing at all until Denmark."""
    r = rng('deckair', seed); e = taps(dur, [(t * r.uniform(.98, 1.02), g, f, p) for t, g, f, p in ((.013, .34, 5200, -.5), (.029, .28, 4600, .6), (.047, .24, 4000, -.8), (.083, .17, 3000, .4), (.13, .10, 2200, -.3)) if t < dur - .03]); d = fit(decay_ir(dur, [(90, dur * .30, .5), (300, dur * .34, .9), (1000, dur * .30, .8), (3200, dur * .18, .4)], r, 2, .012, .01), e.shape[-1]); x = e + .22 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def holdair(dur=2.8, seed=0, ch=1):
    """Number two hold: a steel box forty metres by seventy with its lid off. It is bright, it is long, it has a note of its own, and there is a flutter from side to side that goes on after everybody has stopped."""
    r = rng('holdair', seed); e = taps(dur, [(t * r.uniform(.98, 1.02), .46 * .87 ** k, 7600 * .93 ** k, r.uniform(-1, 1)) for k, t in enumerate((.014, .022, .031, .043, .058, .071, .089, .112, .139, .171, .21, .26, .33)) if t < dur - .05])
    for k in range(1, 12):
        if .078 * k < dur - .05: add(e, stereo(lp(fades(np.eye(1, N(.01))[0], 0, .001), 5000 * .90 ** k, 1), .7 * (-1) ** k), .078 * k, .26 * .80 ** k)
    m = np.stack([ring(hitpulse(N(dur), 0, .0009), (HUM * np.array([1, 1.51, 2.02, 3.04, 4.6, 6.1]) * (1 + r.normal(0, .004, 6)), np.array([.8, 1, .9, .6, .4, .25]), dur * np.array([.7, .62, .55, .42, .3, .2]))) for _ in range(2)])
    d = fit(decay_ir(dur, [(80, dur * .62, .55), (250, dur * .74, .9), (800, dur * .72, 1), (2500, dur * .55, .75), (7000, dur * .28, .35)], r, 2, .012, .02), e.shape[-1]); x = e + .62 * d / np.abs(d).max() + .16 * fit(m, e.shape[-1]) / np.abs(m).max(); return x if ch == 2 else x.mean(0)
@lru_cache(None)
def tankair(dur=3.4, seed=0, ch=1):
    """The cable tank: round, so that everything one says comes back to the middle at once, seventeen times a second, a little lower down in the iron each time; twenty-two metres of it."""
    r = rng('tankair', seed); e = np.zeros((2, N(dur)))
    for k in range(1, 26):
        t = .0583 * k * r.uniform(.995, 1.005)
        if t < dur - .05: add(e, stereo(lp(fades(np.eye(1, N(.012))[0], 0, .001), 5200 * .91 ** k, 1), r.uniform(-.6, .6)), t, .70 * .86 ** k)
    m = np.stack([ring(hitpulse(N(dur), 0, .0012), (np.array([61, 97.4, 131, 168, 224, 305.]) * (1 + r.normal(0, .004, 6)), np.array([.7, 1, .9, .7, .5, .3]), dur * np.array([.8, .8, .66, .5, .4, .3]))) for _ in range(2)])
    d = fit(decay_ir(dur, [(75, dur * .85, .8), (220, dur * .86, 1), (700, dur * .64, .8), (2200, dur * .36, .42), (6500, dur * .16, .15)], r, 2, .02, .05), e.shape[-1]); x = e + .55 * d / np.abs(d).max() + .22 * fit(m, e.shape[-1]) / np.abs(m).max(); return x if ch == 2 else x.mean(0)

# ── What she is made of ──────────────────────────────────────────────────────
def u_(d): return T(d) / d
HK = ((1, .30), (2, 1), (4, .75), (6, .52), (8, .40), (10, .20), (12, .30), (16, .16), (20, .10), (24, .08))
def magnet(r, d, e=1.0, k=1.0, drive=1.7, ks=HK):
    """A coil with current in it: the flat G and everything that belongs to it, and the laminations buzzing where a wedge has come loose. k: pitch, a number or a curve."""
    p = phase(np.broadcast_to(np.asarray(k, float) * HUM / 2, N(d))); x = norm(sum(np.sin(p * j + r.uniform(0, 6)) * a for j, a in ks), 0); y = sat(x, drive); return norm((y + .10 * bp(white(d, r), 1800, 7000) * np.maximum(0, np.sin(p * 2)) ** 6) * e, 0)
def lmagnet(r, d, drive=1.7, ks=HK, buzz=.10):
    """The same, going round: whole cycles only."""
    p = ptone(np.full(N(d), HUM / 2)); x = norm(sum(np.sin(p * j + r.uniform(0, 6)) * a * (1 + .18 * wander(d, .7, r, True)) for j, a in ks), 0); return unit(lsat(x, drive) + buzz * lnoise(d, band(1800, 7000), r) * np.maximum(0, np.sin(p * 2)) ** 6)
def filings(r, d, e=1.0, dens=900): return norm(sparks(r, d, dens * np.broadcast_to(e, N(d)) + 4, 3800, 10500) + 1e-9, 0)
def contactor_(r, v=1.0, f=640): return norm(mix((clack(r, f * jit(r, .02), .07, .0006, 165, 1.3, .15, .26, 4), 1), (thump(.28, 132, 60, .013, .045), .9), (relaybox(r, 1700), .35, .004)), 0) * v
def steel(r, f=300, t=.6, d=1.0, w=.0006, k=.7): return norm(ring(hitpulse(N(d), 0, w), join(bar(f * jit(r, .05), r, t, 1900, ratios=DISC[:9]), plate(1.5, .9, .008, r, t * .8, 800, .95, 7000, 70, keep=90) + (k,))), 0)
def gripped(r, f=300, d=.4, w=.0007):
    """Steel that a magnet has hold of: all of the blow and none of the ring."""
    return norm(mix((steel(r, f, .07, d, w), 1), (thump(min(d, .35), 138 * jit(r), 54, .014, .05), .9), (burst(r, min(d, .12), [(500, .04, 1), (1600, .03, 1), (5000, .015, -2)], .0002), .5)), 0)
def brass_(r, f=436, t=.35, d=.8, w=.0004, v=1.0):
    """Cast brass, thick, and nobody's hand on it: few partials, all of them clean."""
    return norm(ring(hitpulse(N(d), 0, w), (f * np.array([1, 1.004, 2.02, 2.98, 4.17, 5.4]) * jit(r, .01), np.array([1, .75, .55, .5, .28, .15]) * v ** (np.arange(6) * .2), t * np.array([1, .95, .62, .45, .28, .16]))), 0) * v
def teak(r, d=.3, f=176, v=1.0): return norm(mix((plank(r, d, f * jit(r, .06), .045, .0016), 1), (thump(min(.24, d), 128, 66, .013, .040), .75), (lp(burst(r, .05, [(500, .02, 0), (1800, .014, -3)], .0008), 3000), .35)), 0) * v
def shackle(r, d, n, v=1.0, lo=300, hi=1000): return norm(chainrun(r, d, n, (lo, hi), .09) + 1e-9, 0) * v
def bosun(r, d, f0, f1, v=1.0):
    """Wire rope over a dry sheave."""
    u = T(d) / d; return norm(groan(r, d, f0 + (f1 - f0) * u, (np.array([330, 512, 777, 1180, 1690.]) * jit(r, .05), np.array([1, .8, .6, .35, .2]), np.array([.10, .08, .06, .04, .03])))[:N(d)] * np.sin(np.pi * u) ** .5, 0) * v
def heavyfall(r, d=1.0, f=126): return punch(boom(r, d, (f * jit(r), 38, .034, .13, 1), [(56, .5, 1), (160, .4, 2), (460, .28, 2), (1400, .18, 2), (4500, .1, 0)], .006), BANG, .12, 5)
def hullm(r, f=54, t=1.3): return join(plate(5.2, 2.2, .022, r, t, 460, .95, 5200, 24, keep=160), bar(f * jit(r, .03), r, t, 1200, ratios=FREE_BAR) + (.8,))
def hullblow(r, dur, pulses=((0, .0014, 1),), v=5.5, f=54, t=1.2): return blow(r, dur, hullm(r, f, t), HUGE, (90, 31, .045, .17), pulses, .5, v)
def swell_(d, r, n=4):
    """Long slow water: n of them to a lap."""
    p = ptone(np.full(N(d), n / d)); return .5 + .5 * np.sin(p + .7 * np.sin(p) + .5 * wander(d, n / d, r, True))
def gull(q, L=.42, f0=1150): u = T(L) / L; f = f0 * (1 + .55 * np.sin(np.pi * u ** .6)); return norm((np.sin(phase(f)) + .5 * np.sin(phase(f * 2)) + .25 * np.sin(phase(f * 3))) * np.sin(np.pi * u) ** .7 * (1 + .3 * wander(L, 30, q)), 0)
def aircond(r, d, lo, hi, f, q=.9, rate_=.15, amt=.4, slope=-.8): return unit(lsvf(lnoise(d, band(lo, hi, slope), r), f * 2 ** (amt * wander(d, rate_, r, True)), q))

# ── The places ───────────────────────────────────────────────────────────────
@sfx('sea_loop', 1, loop=True, q=6)
def _(r, i):
    """Open water along a hull: four long swells to a lap. Each one arrives, leans on the plates, hisses along them and goes aft; and there is a moment between them when it has all gone somewhere else."""
    d = 32.0; L = []; s = swell_(d, r, 5)
    for c in range(2): L.append(unit(lsvf(lnoise(d, band(60, 5200, -.55), r), 260 + 900 * np.roll(s, int((.4 * c) * SR)) ** 2, .75)) * (.35 + .75 * s) * .14 + unit(lnoise(d, band(1700, 9000, -.4), r)) * np.roll(s, N(1.1 + .3 * c)) ** 3 * .035 + unit(bubbles(r, d, 220, 420, 2600, True)) * np.roll(s, N(1.4)) ** 2 * .035)
    b = np.stack(L); [put_(b, lap_(r, .9, 230 * jit(r, .2)), t, .10 * r.uniform(.5, 1), r.uniform(-.7, .7), 1500) for t in np.sort(r.uniform(0, d, 16))]; return b
@sfx('afterdeck_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The stern at half past six. A lot of air. A flag halyard that taps on a pole with no flag; a block that turns over in its sleep; wire rope; and three gulls that have been promised something. Far down, and more in the feet than in the ears, the dynamo."""
    d = 34.0; b = np.zeros((2, N(d))); H = irn(fit(deckair(1.2, 1300, 2), N(1.2))); t = .4
    while t < d - .3: put_(b, brass_(r, 1180 * jit(r, .03), .05, .2, .0003), t, .045 * r.uniform(.3, 1), .65, 5200); t += r.choice([.22, .27, .9, 1.3, 2.1]) * jit(r, .1)
    for t, p in ((3.1, -.6), (12.4, -.5), (21.9, .3), (29.0, -.7)): q = rng('block', t); put_(b, bosun(q, 1.3, 7, 13), t, .055, p, 2600); put_(b, shackle(q, .8, 4), t + .9, .040, p, 1900)
    for t, p, m in ((6.2, -.4, 4), (15.6, .5, 3), (25.3, .1, 5)):
        for j in range(m): put_(b, gull(rng('stern gull', t, j), .44 - .04 * j, 1150 * (1 - .03 * j)), t + .52 * j, .034 * (1 - .12 * j), p + .07 * j, 3600)
    b = wetroom(b, H, .4); return b + np.stack([aircond(r, d, 90, 4200, 520, .8, .22, 1.0, -.6) * .017 + aircond(r, d, 700, 6000, 1700, 2.2, .3, .7) * .004 for _ in range(2)]) + stereo(lmagnet(r, d, 1.1, ((1, .5), (2, 1), (4, .3), (6, .12)), 0) * .008)
@sfx('wreckhold_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The hold. Sixty years of other people's ships stacked up seven metres deep, and they work: every swell goes through the whole heap from one side to the other, a creak that is handed on. A drip into a boiler that has nothing in it. The sky is a long way up and has a gull in it. The coils hum when they are off, too; one only notices down here."""
    d = 36.0; b = np.zeros((2, N(d))); H = irn(fit(holdair(2.8, 1301, 2), N(2.8)))
    for k in range(5):
        for j in range(4): q = rng('heap', k, j); L = q.uniform(.9, 1.7); put_(b, groan(q, L, np.linspace(q.uniform(6, 10), q.uniform(12, 20), N(L)), lattice(q, q.uniform(90, 150), 12, .7))[:N(L)] * np.sin(np.pi * T(L) / L), 7.2 * k + .9 * j + q.uniform(-.2, .2), .062 * q.uniform(.4, 1), -.8 + .53 * j, 1700)
    t = .6
    while t < d - .5: put_(b, modal(.8, 312 * jit(r, .006) * np.array([1, 1.71, 2.6]), [1, .5, .3], [.5, .3, .15], .4), t, .036 * r.uniform(.5, 1), .5, 3200); t += 1.9 * jit(r, .06)
    for t in np.sort(r.uniform(0, d, 9)): put_(b, steel(r, r.uniform(240, 700), .4, .7, .001), t, .030 * r.uniform(.3, 1), r.uniform(-.9, .9), 2400)
    for j in range(3): put_(b, gull(rng('hold gull', j), .4, 1080), 19.5 + .55 * j, .011, -.1, 2200)
    b = wetroom(b, H, .9); return b + stereo(lmagnet(r, d, 1.3, buzz=.04) * .009) + np.stack([aircond(r, d, 50, 1500, 210, 1.1, .16, .7) * .012 for _ in range(2)])
@sfx('cabletier_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """The cable tank. One is standing in a bell. The wind goes over the top of it and blows it like a bottle, and the note is the hum's, near enough to quarrel; wet rope as thick as a leg settles by a finger's breadth; a drop falls the whole way."""
    d = 34.0; b = np.zeros((2, N(d))); H = irn(fit(tankair(3.4, 1302, 2), N(3.4)))
    for t, p in ((2.6, .3), (10.8, -.5), (18.1, .6), (27.4, -.2)): q = rng('cable', t); put_(b, creak(q, 2.0, 5, 8, 150, 9, .14) * np.sin(np.pi * T(2.0) / 2.0), t, .055, p, 1500); put_(b, thump(.4, 92, 48, .03, .08), t + 1.8, .030, p, 500)
    for t in (5.3, 13.7, 22.0, 30.9): put_(b, splash(r, .5, .35), t, .030, r.uniform(-.3, .3), 3400)
    for t in np.sort(r.uniform(0, d, 11)): put_(b, steel(r, r.uniform(200, 460), .3, .6, .0014), t, .026 * r.uniform(.3, 1), r.uniform(-.8, .8), 2000)
    b = wetroom(b, H, 1.0); blow_ = lambda: unit(sum(lsvf(lnoise(d, band(50, 900, -.4), r), f * (1 + .012 * wander(d, .5, r, True)), 22, 'bp') * a for f, a in ((49.6, .8), (99.4, 1), (148.5, .4), (199, .2)))) * (.6 + .4 * wander(d, .2, r, True)); return b + stereo(lmagnet(r, d, 1.2, ((1, .4), (2, 1), (4, .5), (6, .25), (8, .12)), .02) * .012) + np.stack([blow_() * .030 + aircond(r, d, 60, 1200, 180, 1.0, .18, .4) * .012 for _ in range(2)])
@sfx('magnethouse_amb_loop', 1, loop=True, q=7)
def _(r, i):
    """Under the gantry. This is where it lives: the hum is no longer in the feet but in the fillings, and all the loose things on the deck lean on it. Four falls of wire as long as a street, singing a little; a hook block; the bow going down into it and coming up, and the whole of that weight thinking about swinging."""
    d = 32.0; b = np.zeros((2, N(d))); H = irn(fit(deckair(1.3, 1303, 2), N(1.3)))
    for t, p in ((4.2, -.4), (11.7, .5), (20.3, -.1), (27.9, .4)): q = rng('gantry', t); put_(b, groan(q, 2.2, np.linspace(7, 12, N(2.2)), lattice(q, 64, 15, 1.3))[:N(2.2)] * np.sin(np.pi * T(2.2) / 2.2), t, .080, p, 1300); put_(b, shackle(q, 1.2, 6), t + 1.0, .045, p, 2400)
    for t in np.sort(r.uniform(0, d, 26)): put_(b, filings(r, .25, 1, 260), t, .010 * r.uniform(.3, 1), r.uniform(-.9, .9), 7000)
    for f, p, a in ((291, -.6, .010), (388, .5, .008), (437, 0, .006)): b += stereo(unit(lring(lnoise(d, band(200, 1500, -.4), r) * (.5 + .5 * wander(d, .3, r, True)) ** 2, (np.array([f, f * 1.003]), np.array([1, .8]), np.array([2.5, 2.4])))) * a, p)
    b = wetroom(b, H, .45); s = swell_(d, r, 5); return b + stereo(lmagnet(r, d, 1.6, buzz=.08) * .017) + np.stack([aircond(r, d, 70, 3000, 330, .8, .2, .8, -.7) * .013 + unit(lnoise(d, band(60, 700, -.5), r)) * s ** 2 * .018 for _ in range(2)])

# ── Coils ────────────────────────────────────────────────────────────────────
@sfx('coil_ping', 4, q=3)
def _(r, i):
    """A plate on a stanchion: brass on rubber, with a wire behind it. The eighth of the hum, so a G, and a relay a moment later that has heard."""
    f = G5 * (1, 1.004, .996, 1.007)[i]; return finish(space(mix((brass_(r, f, .55, 1.0, .00014), 1), (norm(hp(white(.008, r), 3000) * dec(.008, .0012, .00005), 0), .40), (relaybox(r, 1350), .55, .045), (thump(.12, 210, 120, .006, .02), .35), (magnet(r, .30, dec(.30, .09, .02)), .22, .05)), deckair(.8, 1310), .15, 160), 1.45, end=-46, fade=.15)
@sfx('coil_on', 3, q=3)
def _(r, i):
    """It comes on. A contactor chatters, a hum climbs up the last fourth to where it lives, filings stand up; and then `tock`: a yard of pole face has found out that there is steel in the world. The tock is 1.2 s in."""
    L = 1.2; d = 2.3; u = T(L) / L; k = 2 ** (-5 / 12 * (1 - u ** .6)); e = .10 + .90 * u ** 2.2; ch = np.zeros(N(L)); t, g = .04, .12
    while t < L - .05: add(ch, relaybox(r, 1250 * jit(r, .04)), t, .4 + .6 * t / L); t += g; g = max(.035, g * .90)
    M = d - L; return finish(space(mix((magnet(r, L, e, k), .85), (ch, .45), (filings(r, L, u ** 2, 1300), .30), (contactor_(r, 1, 520), 1.15, L), (hullblow(r, .8, ((0, .0008, 1),), 3.5, 97, .5), .55, L), (magnet(r, M, curve(M, (0, 0), (.02, 1), (.25, .8), (M, 0)), 1, 2.1), .75, L), dur=d), deckair(1.1, 1311), .14, 50), 1.5, end=-46, fade=.4)
@sfx('coil_hum_loop', 1, loop=True, q=4)
def _(r, i):
    """On. The flat G with its sleeves rolled up; a loose wedge; filings that cannot keep still; it goes round every two seconds like something breathing through its teeth."""
    d = 6.0; p = ptone(np.full(N(d), .5)); return np.stack([lmagnet(r, d, 2.3) * (.86 + .14 * np.sin(p + c)) * .24 + np.clip(unit(sparks(r, d, 900, 3800, 10000, True)), -4, 4) * .020 + unit(lsvf(lnoise(d, band(200, 3200, -.3), r), 776, 9, 'bp')) * .018 for c in range(2)])
@sfx('coil_off', 3, q=3)
def _(r, i):
    """And lets go, by itself, as it said that it would: the hum sags by a fifth and is gone, and a thing or two that had been standing to attention falls over."""
    d = 1.6; L = 1.0; u = T(L) / L; return finish(space(mix((magnet(r, L, (1 - u) ** 1.6, 2 ** (-7 / 12 * u ** 1.3)), 1), (contactor_(r, 1, 420), .85, .02), (filings(r, .8, dec(.8, .2, .01), 900), .28, .05), (norm(clatter(r, .7, 4, (600, 2600), (.03, .16)), 0), .24, .18), dur=d), deckair(1.0, 1312), .14, 60), 1.4, end=-46, fade=.3)
@sfx('coil_cut', 3, q=3)
def _(r, i):
    """Cut. A knife switch, a blue spit, and a hole in the air where there was a note. It is so sudden that one hears it as a blow."""
    d = 1.2; return finish(space(mix((magnet(r, .10, 1.0 * (T(.10) < .088), 1, 2.4), .8), (clack(r, 1500 * jit(r, .03), .05, .0002, 240, .9, .35, .16, 4), 1, .085), (norm(arcing(r, .20, dec(.20, .045, .0006)), 0), .55, .088), (thump(.4, 150, 48, .016, .07), 1, .086), (steel(r, 520, .35, .8, .0004), .34, .09), (norm(svf(white(.5, r), 5200 * np.exp(-T(.5) / .12) + 300, 1.1, 'bp') * dec(.5, .11, .002), 0), .24, .09), dur=d), deckair(1.0, 1313), .16, 60), 1.55, end=-46, fade=.25)
@sfx('coil_eat', 5, q=3)
def _(r, i):
    """A bullet goes home. No spark, no ricochet, no opinion: it is drawn in, backwards, and there is a `tup`."""
    L = .060; u = T(L) / L; return finish(space(mix((norm(svf(white(L, r), 900 + 3800 * u ** 2, 2.4, 'bp') * u ** 2.6, 0), .55), (gripped(r, 460 * jit(r, .12), .22, .0005), 1, L), (magnet(r, .26, dec(.26, .06, .004)), .40, L), (rev(steel(r, 900, .12, .12, .0002)), .28, 0)), deckair(.6, 1314), .10, 140), 1.45, end=-46, fade=.08)
@sfx('shot_bend', 5, q=3)
def _(r, i):
    """A shot that has changed its mind. It goes by, and in the middle of going by it goes round: the whine leans over by a fourth and comes back out of another direction."""
    d = .62; u = T(d) / d; f = 1500 * jit(r, .07) * 2 ** (.55 * np.sin(np.pi * np.clip(u * 1.25, 0, 1)) - .75 * u); e = np.sin(np.pi * u ** .65) ** 1.4; x = np.sin(phase(f) + 1.2 * np.sin(phase(f * .5))) + .35 * np.sin(phase(f * 2.02)); n = svf(white(d, r), f * 1.6, 3.5, 'bp'); y = norm(x * e, 0) * .42 + norm(n * e, 0) * .75
    return finish(space(y, deckair(.6, 1341), .10, 300), 1.35, end=-46, fade=.08)

# ── Loose steel ──────────────────────────────────────────────────────────────
@sfx('scrap_lift', 4, q=3)
def _(r, i):
    """A crate that has lain there since the war, called: it shivers, it drags one corner over the plate, and it is off."""
    d = 1.0; L = .42; u = T(L) / L; sh = np.zeros(N(L)); [add(sh, steel(r, r.uniform(280, 520), .05, .15, .0006), t, .45 + 1.3 * t) for t in (.002, *np.sort(r.uniform(.03, L - .06, 12) ** .8))]; return finish(space(mix((norm(sh, 0), .7), (scrape(r, L, 260, 3600, u ** 1.2 * np.minimum(1, (1 - u) * 16), 34, bar(210, r, .12, 1700)), 1, .04), (magnet(r, .5, u_(.5) ** 1.5), .30), (whoosh(r, .5, 160, 1500, .3, 1, 1.4), .8, .36), (thump(.2, 120, 70, .014, .04), .5, .42), (shackle(r, .5, 6), .30, .3), dur=d), deckair(.9, 1315), .14, 70), 1.45, end=-46, fade=.18)
@sfx('scrap_fly_loop', 1, loop=True, q=4)
def _(r, i):
    """In the air, sixteen metres a second, turning over: a wind with corners, and something inside it that was packed badly."""
    d = 2.0; n = N(d); p = ptone(np.full(n, 4.0)); x = np.zeros(n); [add(x, steel(r, r.uniform(380, 900), .10, .25, .0006), t, r.uniform(.4, 1), True) for t in every(d, .125, r, .3)]; return lsat(np.stack([unit(lsvf(lnoise(d, band(90, 5200, -.5), r), 480 * 2 ** (.9 * np.sin(p + c)), 1.1, 'bp')) * (1 + .5 * np.sin(p + c)) * .22 for c in range(2)]) + stereo(unit(x) * .07 + lmagnet(r, d, 1.5) * .035), 1.4)
@sfx('scrap_hit', 4, q=3)
def _(r, i):
    """And somebody was standing in the way. Half a ton, with edges."""
    d = 1.3; return finish(space(mix((heavyfall(r, .7, 140), .75), (steel(r, 230, .30, .8, .0009), .9), (crumple(r, .3, 22, .12, 420, 4600), .8), (thump(.5, 118, 42, .022, .08), 1.1), (norm(clatter(r, .9, 8, (500, 3200), (.03, .2)), 0), .40, .05), dur=d), deckair(1.0, 1316), .15, 50), 1.6, end=-46, fade=.25)
@sfx('scrap_clang', 5, q=3)
def _(r, i):
    """Home: flat against the pole face, `clang`, and the magnet puts its hand on it at once, so that the clang is over before it has begun."""
    d = 1.1; k = (1, 1.16, .88, 1.3, .78)[i]; return finish(space(mix((steel(r, 262 * k, .16, .6, .0006), .8), (gripped(r, 190 * k, .5, .0012), 1), (hullblow(r, .7, ((0, .0008, 1), (.028, .0006, .35)), 4, 78, .30), .75), (magnet(r, .5, dec(.5, .13, .006)), .38, .005), (norm(clatter(r, .4, 5, (800, 3600), (.02, .06)), 0), .26, .03), dur=d), holdair(1.2, 1317), .13, 60), 1.55, end=-46, fade=.2)
@sfx('scrap_drop', 4, q=3)
def _(r, i):
    """Let go of, all of it, from up there: a heap arrives. The first thing is the weight and the last is a pulley that rolls away to see whether anybody minds."""
    d = 2.8; x = np.zeros(N(1.6)); [add(x, steel(r, r.uniform(150, 420), r.uniform(.2, .6), .9, .001), t, r.uniform(.4, 1)) for t in np.sort(r.beta(1.1, 2.4, 9) * .7)]; w = np.zeros(N(1.4)); t, g = 0, .17
    while t < 1.2: add(w, brass_(r, 610, .05, .15, .0004), t, .8 * (1 - t / 1.4)); t += g; g *= .90
    return record(space(mix((heavyfall(r, .9, 118), .85), (norm(x, 0), .9, .015), (hullblow(r, 1.2, ((0, .0016, 1), (.11, .0012, .6), (.24, .001, .35)), 4.5, 58, .9), .8), (norm(clatter(r, 1.6, 14, (340, 2800), (.05, .35)), 0), .55, .06), (shackle(r, 1.0, 14), .35, .10), (w, .13, 1.25), dur=d), holdair(1.7, 1318), .15, 40), (-1, 0, -1, -1, -2, -3, -6, -10, -18), (-20, 4, .003, .13), 1.55, -46, .5, 30, push=7)
@sfx('plating_on', 3, q=3)
def _(r, i):
    """A wall becomes a floor. Forty square metres of plate that have been hanging loose on their rivets are drawn up tight, from one end to the other, and hold. One feels it in one's boots before one has thought of it."""
    d = 1.7; L = .55; x = np.zeros(N(L + .3)); [add(x, gripped(r, 330 * 1.05 ** k, .2, .0006), .03 + .05 * k, .35 + .06 * k) for k in range(10)]; return finish(space(mix((norm(groan(r, L, 24 + 60 * u_(L), lattice(r, 96, 14, .5))[:N(L)] * u_(L) ** .5, 0), .7), (norm(x, 0), .75), (magnet(r, 1.5, curve(1.5, (0, 0), (L, 1), (.8, .6), (1.5, 0)), 1, 2.0), .75), (hullblow(r, .8, ((0, .001, 1),), 4, 82, .45), .8, L), dur=d), holdair(1.3, 1319), .13, 55), 1.5, end=-46, fade=.35)
@sfx('plating_off', 3, q=3)
def _(r, i):
    """And it is a wall again. All the plates sit back on their rivets, `bdrumm`, and what was down is over there."""
    d = 1.5; x = np.zeros(N(.7)); [add(x, steel(r, 210 * jit(r, .15), .22, .5, .0014), .016 * k + r.uniform(0, .02), .4 + .1 * (9 - k)) for k in range(9)]; return finish(space(mix((magnet(r, .35, (1 - u_(.35)) ** 1.5, 2 ** (-.6 * u_(.35))), .55), (norm(x, 0), .85, .03), (thump(.6, 104, 40, .03, .10), 1, .03), (norm(clatter(r, .7, 9, (700, 4200), (.03, .18)), 0), .40, .03), (burst(r, .12, [(700, .05, 0), (2300, .035, 2), (6500, .02, 1)], .0002), .55, .03), dur=d), holdair(1.4, 1320), .15, 55), 1.5, end=-46, fade=.3)
@sfx('lodestar_gate', 2, q=3)
def _(r, i):
    """A watertight door with eight dogs: they go round, one spindle works all of them, then a wheel, then two tons on hinges that somebody greased in the last century."""
    d = 3.2; x = np.zeros(N(1.0)); [add(x, contactor_(r, 1, 520 * jit(r, .05)), .03 + .075 * k, .5 + .06 * k) for k in range(8)]; L = 1.7; return finish(space(mix((norm(x, 0), .75), (groan(r, L, 8 + 14 * np.sin(np.pi * u_(L)), lattice(r, 74, 15, .9))[:N(L)], .85, .75), (scrape(r, L, 160, 1500, None, 22, bar(130, r, .3, 1200)), .35, .8), (hullblow(r, 1.0, ((0, .002, 1),), 4, 62, .9), .85, 2.35), (shackle(r, .5, 4), .22, 2.4), dur=d), holdair(1.9, 1321), .18, 45), 1.45, end=-46, fade=.5)

# ── Underfoot ────────────────────────────────────────────────────────────────
@sfx('step_steel', 7)
def _(r, i):
    """Red oxide over plate an inch thick, with a hold under it: a heel, a short dull clank, and a long way down something that has noticed."""
    return finish(space(mix((boot(r, plate(1.9, 1.1, .014, r, .16, 700, .95, 6000, 60, keep=80), box_modes(r, 88, .13)), 1), (gear(r), .05, .02)), holdair(.7, 1322), .05, 120), 1.4, end=-46)
@sfx('step_teak', 6)
def _(r, i):
    """Deck planks, scrubbed white and wet through: a toe, a heel, and a small kiss of water."""
    return finish(mix((teak(r, .26, 190 * jit(r, .06)), 1), (teak(r, .2, 236 * jit(r, .06)), .42, .060 * jit(r, .15)), (norm(bp(white(.12, r), 900, 5200) * dec(.12, .022, .006), 0), .16, .008), (norm(bubbles(r, .15, 60, 700, 2400) + 1e-9, 0), .10, .05), (gear(r), .05, .02)), 1.3, end=-46)
@sfx('step_chain', 6)
def _(r, i):
    """On chain: every link is somebody else's idea of where the ground is."""
    return finish(mix((shackle(r, .30, 6, 1, 420, 1500), .8), (gripped(r, 380 * jit(r, .1), .2), .55, .004), (thump(.18, 128, 66, .012, .034), .7), (shackle(r, .2, 3, 1, 700, 2100), .4, .075), (gear(r), .05, .02)), 1.35, end=-46)
@sfx('step_plating', 7)
def _(r, i):
    """On the wall. The boot does not arrive, it is fetched: a small pull, `tk-dumm`, and the plate holds on to it; and when one lifts it again it lets go like a kiss from an aunt."""
    L = .045; u = u_(L); return finish(mix((norm(svf(white(L, r), 700 + 2400 * u, 2, 'bp') * u ** 2, 0), .20), (gripped(r, 300 * jit(r, .06), .26, .0007), 1, L), (thump(.24, 112 * jit(r), 52, .016, .045), .7, L), (magnet(r, .28, dec(.28, .07, .008)), .42, L), (clack(r, 2100 * jit(r, .06), .02, .0003, 400, .4, .12, .06, 2), .35, L + .075), (gear(r), .04, L)), 1.45, end=-46)
@sfx('imp_steel', 7, q=3)
def _(r, i): return finish(space(mix((steel(r, 620 * jit(r, .15), .16, .45, .00022), 1), (burst(r, .06, [(900, .025, 0), (3000, .018, 2), (8000, .01, 0)], .0001), .7), (thump(.14, 190, 90, .008, .02), .5)), deckair(.6, 1323), .10, 200), 1.4, end=-46)
@sfx('imp_brass', 6, q=3)
def _(r, i):
    """Into brass: `ding`, for once exactly where one was aiming."""
    return finish(space(mix((brass_(r, 654 * jit(r, .10), .20, .5, .00016), 1), (burst(r, .05, [(1200, .02, 0), (4000, .014, 2), (9000, .008, 0)], .0001), .55), (thump(.12, 200, 110, .007, .018), .5)), deckair(.6, 1324), .10, 220), 1.4, end=-46)
@sfx('imp_teak', 6, q=3)
def _(r, i): return finish(space(mix((teak(r, .22, 250 * jit(r, .12)), 1), (burst(r, .05, [(700, .02, 1), (2400, .014, 1), (6500, .008, -2)], .0001), .65), (norm(crunch(r, .12, dec(.12, .03) * 2600, 900, 4200, .4), 0), .28, .004)), deckair(.5, 1325), .08, 200), 1.4, end=-46)
@sfx('imp_chain', 6, q=3)
def _(r, i): return finish(space(mix((shackle(r, .30, 7, 1, 700, 2600), 1), (burst(r, .05, [(900, .02, 0), (3200, .015, 2), (8500, .009, 0)], .0001), .7), (thump(.12, 170, 96, .008, .02), .45), (shackle(r, .3, 4, 1, 500, 1500), .3, .06)), deckair(.6, 1326), .09, 200), 1.4, end=-46)

# ── Brass hands ──────────────────────────────────────────────────────────────
@sfx('brasshand_step', 6, q=4)
def _(r, i):
    """Bare brass feet, light, in no doubt: `tink`, `tonk`."""
    f = (436, 490, 436, 462, 490, 413)[i]; return finish(mix((brass_(r, f * jit(r, .02), .11, .3, .0005), .9), (brass_(r, f * 1.26, .07, .2, .0004), .35, .042), (thump(.12, 160 * jit(r), 86, .009, .025), .7), (servo(r, .13, 260, 420, 9), .05, .01)), 1.4, end=-46, fade=.05)
@sfx('brasshand_rivet', 5, q=3)
def _(r, i):
    """One rivet, red hot, from an air hammer held at the hip: `tchunk`, and it sizzles across."""
    x = shot(r, .34, [(180, .10, 1), (520, .08, 2), (1500, .05, 1), (4600, .03, -1), (9500, .018, -5)], (.4, .0003), (210, 76, .012, .034, .9), (.7, .003), 2.2, .3); return finish(space(mix((x, 1), (brass_(r, 520 * jit(r, .03), .14, .4, .0004), .42, .002), (air(r, .22, .05, 1300, 8000), .26, .03), (clack(r, 1500, .03, .0004, 260, .6, .1, .1, 3), .30, .10), (norm(svf(white(.24, r), 5200, 2, 'bp') * dec(.24, .07, .004), 0), .16, .02)), deckair(.8, 1327), .13, 80), 1.5, end=-46, fade=.1)
@sfx('brasshand_spike', 3, q=3)
def _(r, i):
    """A marlinspike: a foot and a half of brass with a point, overarm. It hums end over end, seven to the second, and it is meant for whoever is standing on the wall."""
    d = 1.1; L = .85; u = u_(L); tum = .5 + .5 * np.sin(phase(np.full(N(L), 7.5 * jit(r)))); return finish(space(mix((servo(r, .24, 160, 460, 11, .4, .15), .35), (cloth(r, .2, 300, 2600), .25, .08), (brass_(r, 900 * jit(r, .04), .30, .8, .0004), .40, .20), (norm(svf(white(L, r), 1700 * (1 - .3 * u), 2.0, 'bp') * (.25 + .75 * tum) * np.minimum(1, u * 14) * (1 - u) ** .8, 0), 1, .20), (norm(np.sin(phase(np.full(N(L), 870.0))) * tum ** 2 * (1 - u), 0), .20, .20), dur=d), deckair(.8, 1328), .12, 120), 1.4, end=-46, fade=.12)
@sfx('brasshand_die', 3, q=3)
def _(r, i):
    """A deckhand cast in one piece falls over like a set of fire irons: every part of him has a note, they are all in tune, and the head keeps going for the scuppers."""
    d = 2.2; b = np.zeros(N(1.9)); N5 = (1, 1.26, 1.5, .75, 2.0, 1.26, 1, .84); [add(b, brass_(r, 330 * N5[k % 8] * jit(r, .015), .45, 1.0, .0006), t, r.uniform(.45, 1)) for k, t in enumerate(np.sort(r.beta(1.1, 2.0, 9) * .7))]; h = np.zeros(N(1.4)); t, g = 0, .16
    while t < 1.2: add(h, brass_(r, 560, .12, .3, .0004), t, 1 - .7 * t); t += g * jit(r, .1); g *= .90
    return finish(space(mix((norm(b, 0), 1), (thump(.4, 126, 52, .020, .07), .8), (collapse(r, .8, 4, (500, 2600), (.02, .10), (136, 60)), .45), (powerdown(r, .5, 460 * jit(r, .08), 110, .12), .28), (norm(h, 0), .38, .55), dur=d), deckair(1.0, 1329), .15, 80), 1.45, end=-46, fade=.35)

# ── Keepers ──────────────────────────────────────────────────────────────────
@sfx('keeper_step', 5, q=3)
def _(r, i):
    """Four hundredweight of soft iron behind a horseshoe as big as a gate: the foot comes down, the plate comes up to meet it."""
    return finish(mix((thump(.46, 92 * jit(r), 40, .026, .08, 1, 1.7, .0015), 1), (gripped(r, 170 * jit(r, .08), .4, .0014), .9), (hullblow(r, .5, ((0, .001, 1),), 3, 88, .3), .4), (magnet(r, .4, dec(.4, .10, .01)), .26, .01), (servo(r, .3, 50, 116, 9), .12, .02), (shackle(r, .3, 2), .10, .08)), 1.5, end=-46, fade=.1)
@sfx('keeper_eat', 5, q=3)
def _(r, i):
    """Yours, going into his: a gulp with a click at the back of it. They pile up; the takes go up by a step."""
    k = 2 ** ((0, 2, 4, 5, 7)[i] / 12); L = .07; u = u_(L); return finish(space(mix((norm(svf(white(L, r), 700 + 2600 * u ** 2, 2.6, 'bp') * u ** 2, 0), .45), (gripped(r, 340 * k, .2, .0005), 1, L), (norm(np.sin(phase(HUM * 2 * k * 2 ** (.5 * u_(.20)))) * np.sin(np.pi * u_(.20)) ** .7, 0), .60, L), (relaybox(r, 1500 * k), .35, L + .05)), deckair(.6, 1330), .10, 120), 1.45, end=-46, fade=.08)
@sfx('keeper_return_warn', 2, q=3)
def _(r, i):
    """Full. Twenty of your own rounds begin to go round inside the horseshoe, quicker and quicker, and the hum goes up with them. It is 0.9 s long and its end is where one should not be."""
    L = .90; u = u_(L); x = np.zeros(N(L + .1)); t, g = .02, .085
    while t < L: add(x, steel(r, 780 * (1 + .5 * t), .04, .1, .0003), t, .35 + .65 * t / L); t += g; g = max(.014, g * .90)
    return finish(space(mix((magnet(r, L, (.25 + .75 * u) * np.minimum(1, (1 - u) * 40), 2 ** (u ** 1.3), 2.2), 1), (fit(norm(x, 0), N(L)), .75), (norm(svf(pink(L, r), 500 + 2600 * u ** 2, 1.5, 'bp') * u ** 1.5 * np.minimum(1, (1 - u) * 40), 0), .5)), deckair(.7, 1331), .10, 70), 1.45, end=-50, fade=.04)
@sfx('keeper_return', 3, q=3)
def _(r, i):
    """And has it all back, with thanks. Twenty at once and one hears that they are twenty."""
    d = 1.2; x = np.zeros(N(.5)); [add(x, shot(r, .16, [(420, .05, 1), (1400, .035, 2), (4600, .02, 0), (9500, .012, -3)], (.7, .0002), (230, 90, .009, .02, .6)), t, r.uniform(.5, 1)) for t in np.sort(r.beta(1, 1.6, 20) * .22)]; return finish(space(mix((heavyfall(r, .6, 150), .45), (norm(x, 0), 1.2), (magnet(r, .6, dec(.6, .10, .002), 2 ** (1 - 1.6 * u_(.6)), 2.4), .5), (whoosh(r, .4, 2400, 260, .1, 1.1, 1.5), .22, .05), (contactor_(r), .4, .004), dur=d), deckair(1.0, 1332), .16, 60), 1.6, end=-46, fade=.25)
@sfx('keeper_break', 2, q=3)
def _(r, i):
    """It has eaten a grenade, and thought about it. A cough, inside iron; then the horseshoe is two walking sticks."""
    d = 2.4; g = lp(boom(r, .5, (150, 50, .02, .08, 1), [(90, .3, 2), (260, .2, 2), (800, .1, 0), (2600, .05, -4)], .004), 1500); return record(space(mix((norm(g, 0), .9), (heavyfall(r, .8, 128), .9, .10), (steel(r, 196, 1.1, 1.8, .0007), .85, .10), (crumple(r, .4, 26, .16, 380, 4200), .6, .10), (magnet(r, .7, (1 - u_(.7)) ** 1.2 * (.5 + .5 * np.abs(wander(.7, 26, r))), 2 ** (-1.2 * u_(.7)), 2.4), .55, .11), (norm(arcing(r, .4, dec(.4, .10, .001)), 0), .35, .12), (hullblow(r, 1.0, ((0, .0014, 1), (.21, .0012, .6)), 4, 90, .7), .6, .55), (norm(clatter(r, 1.4, 9, (400, 2600), (.05, .3)), 0), .4, .3), dur=d), deckair(1.2, 1333), .16, 50), (-2, 0, 0, -1, -2, -3, -5, -9, -16), (-20, 4, .003, .13), 1.55, -46, .4, 30, push=7)
@sfx('keeper_turn', 3, q=3)
def _(r, i):
    """A bigger magnet than his has called him: he is wrenched round by his own shield, heels first, protesting in iron."""
    d = 1.5; L = .85; u = u_(L); return finish(space(mix((scrape(r, L, 220, 3200, np.sin(np.pi * u) ** 1.4 * (.35 + .65 * np.abs(np.sin(phase(9 - 4 * u)))), 26, bar(176, r, .22, 1500)), .9), (norm(groan(r, L, 60 - 34 * u, lattice(r, 92, 14, .5))[:N(L)], 0), .7), (magnet(r, 1.0, np.sin(np.pi * u_(1.0)) ** .7, 2 ** (.4 * np.sin(np.pi * u_(1.0))), 2.0), .40), (throat(r, .45, 128 * (1 - .3 * u_(.45)), [(380, 4, 1), (900, 5, .6), (1900, 6, .25)], 3, .4) * np.sin(np.pi * u_(.45)) ** .5, .42, .12), (gripped(r, 150, .5, .0014), 1, L), (thump(.4, 110, 46, .022, .075), .8, L), dur=d), deckair(1.0, 1334), .14, 60), 1.5, end=-46, fade=.25)
@sfx('keeper_melee', 3, q=3)
def _(r, i):
    """Shut, like a drawer. The blow lands 0.3 s in."""
    d = 1.1; return finish(space(mix((servo(r, .34, 60, 210, 11, .15, .3), .4), (whoosh(r, .44, 90, 850, .62, 1, 1.8), .9), (magnet(r, .34, u_(.34) ** 2, 2 ** (.5 * u_(.34))), .4), (gripped(r, 150, .5, .0014), 1.1, .30), (thump(.4, 112, 44, .022, .08), 1.1, .30), (steel(r, 330, .14, .5, .0005), .45, .30), dur=d), deckair(.9, 1335), .13, 60), 1.55, end=-46, fade=.15)
@sfx('keeper_die', 2, q=3)
def _(r, i):
    """He goes down behind his magnet, and it, having nobody to hold it, holds the deck: `dunk`; and he is stuck to it."""
    d = 3.2; x = punch(boom(r, .9, (112 * jit(r), 40, .034, .12, 1), [(58, .45, 1), (160, .38, 2), (440, .27, 2), (1300, .17, 1), (4000, .09, -1)], .005), BANG, .12, 4.5); return finish(space(mix((x, .9), (collapse(r, 1.5, 8, (240, 1900), (.05, .3), (102, 40), HUGE), .75, .28), (powerdown(r, 1.2, 170, 36, .4, 2.4), .35, .05), (magnet(r, 1.6, (1 - u_(1.6)) ** 1.4, 2 ** (-1.0 * u_(1.6) ** 1.4), 2.2), .5, .1), (gripped(r, 128, .6, .0018), 1, 1.35), (hullblow(r, .9, ((0, .0014, 1),), 4, 74, .5), .6, 1.35), (norm(clatter(r, 1.0, 5, (500, 2400), (.03, .16)), 0), .3, 1.5), dur=d), deckair(1.2, 1336), .16, 42), 1.5, end=-46, fade=.45)
@sfx('robot_pinned', 4, q=3)
def _(r, i):
    """Off his feet, backwards, up, and flat: heels over the plates, a word that gets shorter, `dunk`."""
    d = 1.3; L = .50; u = u_(L); k = jit(r, .12); cry = throat(r, L, (240 + 260 * u) * k, [(700, 4, 1), (1500, 5, .7), (2700, 6, .3)], 3, .3) * np.minimum(1, u * 30) * np.minimum(1, (1 - u) * 12); return finish(space(mix((scrape(r, .3, 500, 5200, None, 46, bar(520, r, .07, 2600)), .5), (cry, .55, .04), (whoosh(r, L, 160, 1400, .85, 1.1, 1.8), .55), (gripped(r, 330 * k, .5, .0006), 1, L), (steel(r, 520 * k, .12, .4, .0004), .7, L), (burst(r, .1, [(600, .04, 1), (1900, .03, 2), (5600, .016, 0)], .0002), .6, L), (hullblow(r, .5, ((0, .0008, 1),), 3.5, 104, .3), .28, L), (norm(clatter(r, .5, 6, (700, 3000), (.02, .08)), 0), .35, L + .02), (magnet(r, .5, dec(.5, .12, .006)), .35, L), dur=d), deckair(.9, 1337), .13, 70), 1.5, end=-46, fade=.2)
@sfx('robot_unpinned', 4, q=3)
def _(r, i):
    """And down again, in no particular order. He will be a second or two."""
    d = 1.5; k = jit(r, .12); w = throat(r, .30, 330 * k * (1 - .5 * u_(.30)), [(620, 4, 1), (1400, 5, .6)], 2.6, .5) * np.sin(np.pi * u_(.30)); return finish(space(mix((w, .35), (whoosh(r, .3, 900, 260, .5, 1, 1.4), .35), (collapse(r, 1.0, 7, (420, 2900), (.03, .16), (140, 54)), 1, .22), (norm(clatter(r, .6, 4, (900, 3600), (.02, .10)), 0), .3, .45), dur=d), deckair(.9, 1338), .14, 70), 1.5, end=-46, fade=.25)

# ── The buoy and the compass ─────────────────────────────────────────────────
BUOY = 587.3
@sfx('buoy_bell', 3, q=3)
def _(r, i):
    """The harbour buoy. A small bronze bell with four clappers and nobody in charge of them: the sea rings it. One stroke, and most times another one that was not meant. A D: a clean fifth over a G, and it has never been flat in its life."""
    d = 5.0; b = np.zeros(N(d)); hits = (((0, 1), (.46, .42)), ((0, 1), (.31, .30), (.93, .52)), ((0, .9),))[i]; [add(b, mix((bronze(r, BUOY, v, 4.0, 3.0), 1), (clack(r, 2300, .02, .0003, 400, .4, .1, .06, 2), .16)), t, v) for t, v in hits]; return finish(space(b, deckair(1.2, 1339), .16, 150), 1.15, end=-56, fade=1.2)
@sfx('compass_swing', 3, q=3)
def _(r, i):
    """The card in its bowl of spirit, all the way round: a jewel, a brass gimbal, liquid; it goes past, comes back, goes past by less, and has found something."""
    d = 2.6; x = np.zeros(N(2.2)); [add(x, brass_(r, 1560 * jit(r, .01), .04, .12, .0002), t, a) for t, a in ((.0, .5), (.62, .9), (1.10, .7), (1.45, .5), (1.70, .35))]; s = np.zeros(N(2.2)); [add(s, norm(svf(pink(L, r), 700 + 900 * np.sin(np.pi * u_(L)), 2.6, 'bp') * np.sin(np.pi * u_(L)) ** 1.3, 0), t, a) for t, L, a in ((0, .62, 1), (.60, .50, .75), (1.08, .38, .5), (1.44, .28, .32))]; return finish(space(mix((lp(norm(s, 0), 2200), .26), (norm(x, 0), .42), (norm(bubbles(r, 1.8, 70 * (1 - u_(1.8)) + 3, 500, 1800) + 1e-9, 0), .34), (brass_(r, 872, 1.1, 2.0, .0008), .30, .0), (brass_(r, 1163, .9, 1.6, .0008), .22, .62), (creak(r, .6, 14, 26, 700, 6, .05), .14, .1), dur=d), deckair(.8, 1340), .12, 160), 1.25, end=-50, fade=.4)
