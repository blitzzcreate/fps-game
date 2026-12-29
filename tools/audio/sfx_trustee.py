"""The Trustee: the works' glazing engine. Sixty years of keeping floors shiny, and one learns something from that: go slowly past what is asleep and quickly past everything else. Twenty tonnes of brine in riveted plate on four runners as long as
rowing boats, so it does not rumble, it sings; what drives it is a spiked wheel, a crunch eight times a second. In front a plough, behind a spray bar, on its back three coils with a hand's breadth of frost, and in the middle of it, where a driver would
be, the press: a brass screw, a die, a stroke. The press is its heart and its clock (`stamp_`). It never raises its voice. The loudest thing about it is what happens to it when somebody uses salt."""
from parts import *
from sfx_guns import jit, boom, shot
from sfx_foley import crunch, box_modes
from sfx_robots import powerdown
from sfx_machines import whine, groan, lattice, horns
from sfx_yard import RAIL, plank, chainrun, relaybox, railring
from sfx_town import rubble, iron, creak, pour
from sfx_pit import chips, boulders
from sfx_cut import bubbles, lap_, splash, rush, irn, stone
from sfx_works import pew, floe, vat, tick, ticks, crackrun, slabcrack, shards, runner, hoar, frostpipe, drop_, slosh, twobeat, A5, GS5
from voicing import STEEL, HUGE, BANG

@lru_cache(None)
def pondair(dur=1.8, seed=0, ch=1):
    """The pond: brick at one end, banks of rime all round, a sheet of ice for a floor. Two hard answers, and then the floor's own."""
    r = rng('pondair', seed); e = taps(dur, [(t, g, f, p) for t, g, f, p in ((.043, .34, 4600, -.6), (.071, .30, 4000, .7), (.132, .26, 3200, -.3), (.198, .18, 2600, .5), (.29, .11, 1900, 0)) if t < dur - .03]); n = e.shape[-1]
    for t, g, p in ((.10, .5, .8), (.22, .4, -.8), (.42, .28, .2)):
        if t * 1.8 < dur: add(e, stereo(fit(pew(min(dur, 1.8), t, 1200, 260, 5200), n) * 1.3, p) * g, .03)
    d = fit(decay_ir(dur, [(100, dur * .6, .6), (320, dur * .7, .9), (1100, dur * .55, .8), (3600, dur * .32, .4)], r, 2, .04, .05), n); x = e + .28 * d / np.abs(d).max(); return x if ch == 2 else x.mean(0)
def hullm(r, f=64, t=1.2): return join(plate(4.6, 2.2, .016, r, t, 420, .95, 4600, 22, keep=190), bar(f * jit(r, .03), r, t, 1100, ratios=DRUM) + (.8,))
def tank_(r, dur, pulses=((0, .0012, 1),), v=5.5, f=64, t=1.2): return blow(r, dur, hullm(r, f, t), HUGE, (92, 30, .045, .17), pulses, .5, v)
def boomy(r, d, f=64, w=.004): return norm(ring(hitpulse(N(d), 0, w), hullm(r, f, .9)), 0)
def screw(r, d=.7, v=1.0, f=330):
    """A quarter of a turn of the press: brass thread in brass, dry with cold."""
    return norm(mix((creak(r, d, 15, 34, f * jit(r, .05), 10, .09), 1), (norm(bp(white(d, r), 1300, 6000) * np.sin(np.pi * T(d) / d) ** 1.2 * (.5 + .5 * np.abs(wander(d, 40, r))), 0), .10), (clack(r, 1050 * jit(r), .05, .0005, 230, .8, .1, .12, 3), .35, d * .92)), 0) * v
def stamp_(r, v=1.0, dur=1.5, ink=1.0):
    """One stroke: the screw spins down, the die meets whatever it is, and that is now kept. Under it a tuned hum, a low B, from the platen."""
    return norm(mix((norm(hp(scrape(r, .14, 900, 6500, None, 70), 500), 0), .30), (clack(r, 620 * jit(r, .03), .08, .0007, 170, 1.3, .15, .25, 4), .8, .13), (thump(.5, 122 * jit(r, .02), 50, .024, .07, 1, 1.9, .001), 1.1, .13), (plank(r, .3, 170, .06, .0012), .55, .13), (norm(modal(1.3, 123.47 * np.array([1, 1.003, 2.0, 2.99, 5.1]), [1, .8, .45, .3, .12], [1.1, 1.0, .6, .35, .15], .2), 0), .38, .13), (norm(lp(white(.05, r), 2600) * dec(.05, .012, .001), 0), .25 * ink, .19)), 0)[:N(dur)] * v
def purple(r, d=1.0, f=A5 / 2, v=1.0):
    """The lamp over the press, and everything it seals: a fifth with a hair of a beat in it, close and inky, no top."""
    return norm(modal(d, f * np.array([1, 1.004, 1.498, 1.506, 2.0]), [1, .8, .7, .6, .25], np.array([.9, .85, .7, .65, .3]) * max(d, .3), .3), 0) * v
def bigrun(r, d, f=410, loop=False): return unit(runner(r, d, f, .8, loop, 18)) * .7 + unit(runner(r, d, f * 1.26, .7, loop, 24)) * .5
def iceout(r, d, n=30): return mix((slabcrack(r, min(d, 1.0), 130), 1), (shards(r, d, n, d * .5, 900, 5200, (.02, .12)), .6, .02))

@sfx('trustee_horn', 1, q=3)
def _(r, i):
    """The works hooter, as it blew for six in the morning, with ice in it: it starts on a whistle, breaks, finds its note, holds it a little too long and freezes shut. (The stroke of the press after it is `trustee_stamp`: src/trustee lets it fall when the machine has come to rest, src/audio/works.js when nobody does.)"""
    d = 5.2; b = np.zeros((2, N(d))); L = 3.9; t = T(L); fr = 1 - .12 * np.exp(-t / .10); e = curve(L, (0, 0), (.12, .5), (.5, 1), (3.0, .95), (3.6, .55), (L, 0)); cr = 1 - .55 * (np.abs(wander(L, 26, r)) > .62) * np.clip((t - 2.0) / 1.4, 0, 1); cr = smooth(cr, .003)
    for c in range(2): x = sum(saw(f * fr * (1 + .003 * wander(L, 6, r))) * a for f, a in ((246.94, 1), (329.63, .85), (440.0, .7), (123.47, .5))); x = sat(x * .6, 1.6); x = sum(res(x, fc, q) * g for fc, q, g in ((620, 2.4, 1), (1450, 4, .9), (2700, 5, .7), (4100, 7, .35))) + .3 * lp(x, 420); x = x / np.abs(x).max() + .10 * unit(svf(white(L, r), 3300 + 900 * wander(L, 5, r), 14, 'bp')); add(b[c], norm(x * e * cr, 0), .22, .85)
    add(b, stereo(norm(svf(white(.5, r), 1700 + 1900 * T(.5), 26, 'bp') * np.sin(np.pi * T(.5) / .5), 0)), 0, .22); add(b, stereo(norm(ticks(r, 2.4, 260 * T(2.4) / 2.4, 1800, 7000), 0), .3), 1.9, .20); add(b, stereo(frostpipe(r, .8, 24, 60, 520), .2), 3.4, .25); return finish(space(b, fit(floe(2.4, 100, 2, 1.8), N(2.4)), .30, 80), 1.5, end=-50, fade=1.2)
@sfx('trustee_loop', 1, loop=True, q=5)
def _(r, i):
    """Standing there, meaning well. The brine goes round inside, a pump behind that; frost ticks on its back; the lamp over the press hums its fifth; and every five seconds the screw goes back up a quarter of a turn."""
    d = 10.0; b = np.zeros((2, N(d)))
    for k, t in enumerate(np.arange(0, d, .625)): add(b, stereo(lp(twobeat(r, k, 1, .5), 700)), t, (.20, .14)[k % 2], True)
    for t, p in ((1.0, -.5), (3.6, .4), (6.1, -.2), (8.4, .5)): add(b, stereo(lp(slosh(r, 1.3, 150), 900), p), t, .12, True)
    for t in np.sort(r.uniform(0, d, 26)): add(b, stereo(lp(tick(r), 5200), r.uniform(-.8, .8)), t, .05 * r.uniform(.3, 1), True)
    for t in (2.3, 7.3): add(b, stereo(screw(r, .8), .1), t, .07, True)
    p = ptone(np.full(N(d), 220.0)); q = ptone(np.full(N(d), 329.9)); lamp = np.sin(p) * .7 + np.sin(q) * .5 + .2 * np.sin(2 * p); return b + stereo(unit(lamp)) * .018 * (1 + .3 * wander(d, 1.1, r, True)) + stereo(unit(lring(lnoise(d, band(40, 500, -.5), r) * .3, hullm(r, 64, .6)))) * .05
@sfx('trustee_run_loop', 1, loop=True, q=4)
def _(r, i):
    """Twelve metres a second on four runners: a chord of bowed iron with a hiss for a floor, and the spiked wheel eating the ice, eight bites to the second. It goes round like something that has always gone round."""
    d = 3.0; w = np.zeros(N(d)); [add(w, mix((norm(crunch(r, .10, 4200, 500, 4200, .6), 0), 1), (thump(.14, 112, 66, .012, .03), .9), (clack(r, 700 * jit(r, .05), .04, .0007, 170, 1, .1, .12, 3), .35)), t, (1, .75, .9, .7)[k % 4], True) for k, t in enumerate(every(d, .125, r, .03))]
    return lsat(norm(np.stack([bigrun(r, d, 392, True) * .34 for _ in range(2)]) + stereo(unit(w) * .40 + unit(lring(lnoise(d, band(40, 420, -.4), r) * .3, hullm(r, 64, .5))) * .22 + unit(whine(r, d, 82, .006, 1.5, ((1, 1), (2, .8), (3, .5), (6, .2)))) * .12), 0), 1.9)
@sfx('trustee_servo', 4, q=3)
def _(r, i):
    """It turns, or leans, or lifts the plough a hand: a rack, a pinion, and the frost on both of them objecting."""
    d = r.uniform(.8, 1.2); return finish(space(mix((clack(r, 540 * jit(r), .09, .0008, 145, 1.3, .15, .28, 4), .8), (servo(r, d, 52, (150, 118)[i % 2] * jit(r), 13, .14, .2, 1.1, .03), 1, .03), (frostpipe(r, d, 26, 44, 420 * jit(r)), .45, .05), (slosh(r, d, 170), .35, .05), (clack(r, 450 * jit(r), .11, .0009, 128, 1.4, .1, .3, 4), .6, d), dur=d + .4), pondair(1.0, 101), .16, 50), 1.45, end=-46, fade=.3)
@sfx('trustee_stamp', 3, q=3)
def _(r, i):
    """FROZEN. The press comes down: it is heard to arrive, 25 ms in, and not to be on its way."""
    d = 1.8; return record(space(mix((stamp_(r, 1, 1.5)[N(.105):], 1), (slabcrack(r, .6, 190), .45, .03), (thump(.8, 96 * jit(r), 40, .035, .11), .6, .025), (norm(ticks(r, .7, 500 * np.linspace(1, 0, N(.7)), 2000, 7000), 0), .10, .055), dur=d), pondair(1.2, 102), .17, 48), (-2, 0, -1, -1, -3, -5, -8, -12, -20), (-20, 4, .004, .12), 1.6, -46, .4, 28, push=7)
@sfx('trustee_seal_fire', 5, q=3)
def _(r, i):
    """A seal leaves the die: the slap of the press, a disc the size of a plate spinning, and its fifth going with it."""
    d = 1.1; k = jit(r, .02); fl = 23 * k; e = dec(.8, .22, .004); return finish(space(mix((stamp_(r, 1, .7, .4)[N(.125):], 1), (whoosh(r, .5, 320, 2300, .25, 1.2, 1.5) * (.6 + .4 * np.sin(phase(np.full(N(.5), fl)))), .7, .01), (purple(r, .8, 440 * k) * (.65 + .35 * np.sin(phase(np.full(N(.8), fl)))) * e, .45, .01), dur=d), pondair(.8, 103), .14, 90), 1.5, end=-46, fade=.2)
@sfx('trustee_seal_hold', 3, q=3)
def _(r, i):
    """It lands and it means you: a die in soft ice, the word coming up in it, and three seconds of somebody else's hand on one's boot. The fifth goes on until it lets go."""
    d = 3.2; e = curve(2.9, (0, 0), (.02, 1), (2.5, .7), (2.9, 0)); return finish(space(mix((stamp_(r, 1, .9)[N(.12):], .9), (slabcrack(r, .5, 220), .5), (crackrun(r, .40, 700, 3000, 700), .55, .02), (purple(r, 2.9, 220, 1) * .5 + norm(sum(np.sin(phase(np.full(N(2.9), f))) for f in (220, 220.9, 330, 331.2)) * e, 0) * .5, .32, .01), (frostpipe(r, 2.4, 9, 5, 380), .22, .4), dur=d), pondair(1.0, 104), .12, 60), 1.4, end=-46, fade=.35)
@sfx('trustee_charge', 2, q=3)
def _(r, i):
    """The plough goes down and it leans into it: the wheel bites, slips, bites, and the note of the runners climbs until it is a scream. It will be past in two seconds, or it will not."""
    d = 3.0; u = T(2.7) / 2.7; x = np.zeros(N(2.7)); t = .05
    while t < 2.5: add(x, mix((norm(crunch(r, .10, 4600, 450, 4200, .6), 0), 1), (thump(.16, 112, 60, .012, .035), 1)), t, .5 + .5 * t / 2.5); t += .24 - .165 * min(1, t / 1.6)
    return finish(space(mix((tank_(r, 1.2, ((0, .0012, 1),), 5, 82, .6), .6), (scrape(r, .5, 200, 2600, None, 26, bar(118, r, .3, 1000, ratios=DISC)), .5, .02), (norm(x, 0), .75), (norm(runner(r, 2.7, 330 * 2 ** (1.25 * u ** .8), 1.0) * u ** .7 * np.minimum(1, (1 - u) * 6), 0), .85), (norm(svf(pink(2.7, r), 90 + 340 * u, .9) * u * np.minimum(1, (1 - u) * 6), 0), .6), dur=d), pondair(1.4, 105), .15, 42), 1.5, end=-46, fade=.35)
@sfx('trustee_bank', 3, q=3)
def _(r, i):
    """Into the bank. It cannot stop on ice either. Forty tonnes of rime come down on the plough, and two of its runners are in the air."""
    d = 3.4; return record(space(mix((tank_(r, 2.0, ((0, .0012, 1), (.07, .0014, .6)), 6, 58, 1.3), 1), (thump(1.4, 92 * jit(r), 27, .055, .24, 1, 2, .002), 1.1), (burst(r, .8, [(60, .5, 3), (180, .36, 3), (540, .25, 2), (1700, .15, 1), (5000, .08, -1)], .002), .6), (iceout(r, 2.0, 50), .6, .03), (boulders(r, 1.6, 12, 1.1), .4, .1), (hoar(r, 1.6, 3600, 500, 5200, np.linspace(1, 0, N(1.6)) ** 1.3), .35, .1), (slosh(r, 1.6, 120), .45, .25), (norm(groan(r, 1.6, np.linspace(18, 7, N(1.6)), lattice(r, 52, 16, 1.2))[:N(1.6)], 0), .4, .4), dur=d), pondair(1.7, 106), .17, 38), (0, 0, -1, -2, -4, -5, -7, -11, -19), (-20, 4, .004, .15), 1.7, -48, .7, 26, .15, push=9)
@sfx('trustee_wall', 2, q=3)
def _(r, i):
    """The spray bar, wide open, and the water does not come down again: it stands there. Length after length, with a crack at every joint."""
    d = 2.8; x = np.zeros(N(2.4)); [add(x, slabcrack(r, .5, 230 - 14 * k), t, .5 + .06 * k) for k, t in enumerate(np.linspace(.35, 1.9, 7))]; u = T(2.2) / 2.2; e = np.minimum(1, u * 8) * (1 - u) ** .5; return finish(space(mix((norm(svf(white(2.2, r), 1300 + 3400 * u, .9, 'bp') * e, 0), .8), (norm(svf(pink(2.2, r), 420, 1.2, 'bp') * e, 0), .6), (norm(ticks(r, 2.2, 1500 * u, 1500, 7000), 0), .6), (norm(x, 0), .85), (crackrun(r, 1.8, 260, 1700, 500), .5, .2), dur=d), pondair(1.3, 107), .16, 60), 1.5, end=-46, fade=.4)
@sfx('trustee_glaze', 2, q=3)
def _(r, i):
    """The other thing the bar does, and what it was built for: a thin film, evenly, with love. A long shush, and the floor tightens."""
    d = 2.4; u = T(2.0) / 2.0; e = np.sin(np.pi * u) ** .6; return finish(space(mix((norm(svf(white(2.0, r), 2600 + 700 * np.sin(phase(np.full(N(2.0), 1.5))), .9, 'bp') * e, 0), 1), (norm(bubbles(r, 2.0, 500 * e, 700, 3400), 0), .35), (norm(ticks(r, 2.0, 900 * u ** 1.5, 2400, 8500), 0), .6), (tick(r, 1100), .5, 2.0), (norm(svf(white(2.0, r), 1300 * 2 ** (.8 * u), 9, 'bp') * u * np.minimum(1, (1 - u) * 10), 0), .25), dur=d), pondair(1.0, 108), .14, 160), 1.35, end=-46, fade=.35)
@sfx('trustee_lock', 2, q=3)
def _(r, i):
    """It has learnt something. A hasp on a hopper, a brass padlock, and a stamp on the padlock: the plate's own G sharp, stopped with a thumb."""
    d = 1.4; return finish(space(mix((clack(r, 760 * jit(r), .08, .0006, 180, 1.1, .2, .25, 4), .8), (iron(r, 262, .2, .4, .0008), .5, .10), (clack(r, 980 * jit(r), .06, .0004, 230, .8, .15, .2, 3), .7, .24), (stamp_(r, 1, .8, .5), 1, .34), (norm(ring(hitpulse(N(.5), 0, .0003), (GS5 * np.array([1, 1.004, 2.71]), np.array([1, .7, .4]), np.array([.10, .09, .05]))), 0), .35, .47), dur=d), pondair(.8, 109), .13, 90), 1.45, end=-46, fade=.2)
def bigbang(r, d=1.0, f=136): return punch(boom(r, d, (f * jit(r), 39, .034, .13, 1), [(56, .5, 1), (160, .4, 2), (460, .28, 2), (1400, .18, 2), (4500, .1, 0)], .006), BANG, .12, 5)
@sfx('trustee_box_break', 3, q=3)
def _(r, i):
    """An axle box: a casting the size of a trunk, packed in grease sixty years ago. The runner under it goes off by itself across the pond, singing, for quite some way."""
    d = 3.4; u = T(2.6) / 2.6; return record(space(mix((bigbang(r), 1), (iron(r, 178 * jit(r), .9, 1.5, .0009), .6, .003), (norm(clatter(r, 1.5, 9, (300, 2600), (.05, .35)), 0), .35, .10), (iceout(r, 1.4, 24), .35, .05), (norm(runner(r, 2.6, 620 * np.exp(-.5 * u), 1.0) * (1 - u) ** 1.4, 0), .20, .35), (tank_(r, 1.4, ((0, .002, 1),), 4.5, 60), .5, .42), dur=d), pondair(1.6, 110), .17, 40), (-1, 0, -1, -2, -4, -5, -7, -11, -18), (-20, 4, .004, .14), 1.65, -48, .8, 28, push=8)
@sfx('trustee_sit', 1, q=3)
def _(r, i):
    """If it may not go round it will sit down. Four stumps, a tank that comes to rest on the ice and is heard to be full, and a header let down through the floor on a chain: iron through ice, water, four metres of it, and the bed."""
    d = 7.0; b = np.zeros((2, N(d))); add(b, stereo(tank_(r, 2.2, ((0, .002, 1), (.24, .002, .7)), 5.5, 52, 1.4)), 0, .9); add(b, stereo(thump(1.6, 78, 26, .07, .3)), 0, .8); add(b, stereo(slosh(r, 2.0, 110), .1), .2, .45); add(b, stereo(iceout(r, 1.8, 26), -.2), .06, .45); add(b, stereo(norm(chainrun(r, 2.9, 40, (450, 1500), .07, False, np.sort(r.uniform(.0, 2.8, 40))), 0), .2), 1.5, .32); add(b, stereo(slabcrack(r, 1.2, 100)), 1.95, .8); add(b, stereo(splash(r, 1.2, 1.4), -.1), 2.05, .35); add(b, stereo(norm(bubbles(r, 2.0, 420 * np.sin(np.pi * T(2.0) / 2.0), 110, 700), 0), .1), 2.3, .28)
    add(b, stereo(mix((thump(1.2, 72, 28, .06, .22), 1), (iron(r, 96, .9, 1.6, .002), .6))), 4.35, .9); add(b, stereo(crackrun(r, 1.7, 160, 1500, 700)), 4.6, .45); add(b, stereo(slabcrack(r, 1.2, 84)), 6.0 - .02, .55); return record(space(b, fit(pondair(2.0, 111, 2), N(2.0)), .17, 36), None, (-20, 4, .005, .14), 1.55, -48, .8, 26, push=4)
@sfx('trustee_header_loop', 1, loop=True, q=4)
def _(r, i):
    """The pond going into custody: brine down one pipe and up the other, and the ice round it getting deeper. A low push, two and a half seconds long, and what it does to forty metres of ice."""
    d = 5.0; b = np.zeros((2, N(d)))
    for k in range(4): L_ = 1.25; u = T(L_) / L_; e = np.sin(np.pi * u) ** 1.5; add(b, stereo(norm(svf(pink(L_, r), 120 + 300 * e, 1.4) * e, 0), (-.2, .2)[k % 2]), k * 1.25, .40, True); add(b, stereo(lp(twobeat(r, k, 1, .6), 900)), k * 1.25, .30, True)
    for t in every(d, .5, r, .3): add(b, stereo(frostpipe(r, .7, 16, 6, r.uniform(240, 460)), r.uniform(-.8, .8)), t, .10 * r.uniform(.4, 1), True)
    return b + np.stack([unit(ticks(r, d, 40, 1300, 5200, True)) * .045 for _ in range(2)]) + stereo(unit(whine(r, d, 61.7, .002, .8, ((1, 1), (2, .8), (3, .4), (4, .3))))) * .05
@sfx('trustee_snap_warn', 1, q=3)
def _(r, i):
    """The walls begin to ring. Every length of rime on its own note, and all of them getting nearer the same one. 2.4 s to be behind something, stretched to what src/trustee says there is."""
    L = 2.4; d = L + .1; u = T(L) / L; e = u ** 1.3 * np.minimum(1, (1 - u) * 30); b = np.zeros((2, N(d)))
    for k, (a, z) in enumerate(((700, 1760), (930, 1760), (1240, 1760), (1520, 1770), (2300, 2640), (3100, 2650))): f = a * (z / a) ** (u ** .8); x = np.sin(phase(f * (1 + .012 * (1 - u) * wander(L, 14, r)))) * e * (.6 + .4 * np.sin(phase(7 + 16 * u))); add(b, stereo(x, -.9 + .36 * k), 0, (.5, .45, .4, .32, .18, .12)[k])
    add(b, stereo(norm(svf(white(L, r), 900 * 2 ** (2.4 * u), 2.4, 'bp') * e, 0)), 0, .45); add(b, stereo(norm(svf(brown(L, r), 60 + 200 * u, .9) * e, 0)), 0, .5); add(b, stereo(norm(ticks(r, L, 900 * u ** 2, 2000, 8000), 0)), 0, .35); return finish(b, 1.4, end=-60, fade=.05)
@sfx('trustee_snap', 2, q=3)
def _(r, i):
    """The breath goes out of it. Not a bang: a door opening on to sixty years of winter, a white wall of it, and everything it passes ticks shut behind it."""
    d = 3.6; b = np.zeros((2, N(d))); u = T(2.6) / 2.6; e = np.minimum(1, u * 40) * (1 - u) ** 1.7
    for c in range(2): add(b[c], norm(svf(white(2.6, r), 900 + 7600 * np.exp(-u * 4.5), .8) * e, 0), 0, .8); add(b[c], norm(svf(pink(2.6, r), 260, .9) * e ** .8, 0), 0, .6)
    add(b, stereo(thump(1.6, 88 * jit(r), 27, .07, .28, 1, 1.8, .004)), 0, 1); add(b, stereo(conv(slabcrack(r, .5, 120), pew(2.0, .30, 900, 160, 8000))[:N(2.4)] / 3), 0, .9); add(b, stereo(norm(ticks(r, 2.6, 1700 * u ** .5 * (1 - u) ** 1.5, 1800, 8500), 0)), .1, .45); add(b, stereo(crackrun(r, .8, 500, 2600, 700), .3), .05, .35); return record(space(b, fit(pondair(1.8, 113, 2), N(1.8)), .16, 40), (-1, 0, -1, -1, -2, -3, -4, -6, -12), (-20, 4, .006, .14), 1.55, -46, .8, 28, push=6)
@sfx('trustee_coil_strip', 3, q=3)
def _(r, i):
    """Two tonnes of salt on a frosted coil: a rattle down through copper pipes, a fizz, and the frost lets go of it in one long sheet. Now it is copper."""
    d = 2.6; pipes = np.zeros(N(1.4)); [add(pipes, norm(ring(hitpulse(N(.4), 0, .0007), bar(r.uniform(420, 980), r, .28, 3200, ratios=FREE_BAR[:5])), 0), t, r.uniform(.3, 1)) for t in np.sort(r.beta(1.1, 2, 22) * 1.0)]; return finish(space(mix((pour(r, 1.6, curve(1.6, (0, 0), (.04, 1), (.8, .6), (1.6, 0)), 500, 8500), .7), (norm(pipes, 0), .8, .01), (thump(.6, 100, 44, .03, .09), .8), (norm(ticks(r, 1.6, 1600 * np.linspace(1, 0, N(1.6)), 2400, 9000), 0), .4, .1), (iceout(r, 1.6, 40), .75, .55), dur=d), pondair(1.2, 114), .15, 60), 1.5, end=-46, fade=.45)
@sfx('trustee_coil_break', 3, q=3)
def _(r, i):
    """A coil with eighty pounds of ammonia in it, and then without: copper unrolling like a spring, and a hiss that makes one's eyes water at forty metres."""
    d = 3.8; sp = np.zeros(N(1.6)); t, g = .02, .035
    while t < 1.4: add(sp, norm(ring(hitpulse(N(.5), 0, .0005), bar(310 * (1 + .5 * r.random()), r, .4, 3000, ratios=RAIL)), 0), t, np.exp(-t * 1.6)); t += g; g *= 1.13
    x = boom(r, 1.2, (126 * jit(r), 36, .042, .16, 1.1), [(50, .8, 2), (130, .6, 3), (350, .42, 2), (1000, .28, 2), (3000, .17, 0), (7600, .09, -3)], .008, 3); return record(space(mix((x, 1), (norm(sp, 0), .55, .01), (air(r, 3.0, 1.0, 1300, 11000, .01, .35), .65, .04), (norm(np.sin(phase(2450 * np.exp(-T(2.4) * .45) * (1 + .01 * wander(2.4, 12, r)))) * np.exp(-T(2.4) * 1.3), 0), .10, .06), (norm(clatter(r, 1.6, 10, (400, 3000), (.05, .3)), 0), .3, .15), (iceout(r, 1.4, 20), .3, .05), dur=d), pondair(1.7, 115), .16, 40), (-1, 0, -1, -2, -3, -4, -5, -8, -15), (-20, 4, .004, .14), 1.65, -48, .9, 28, push=8)
@sfx('trustee_floe', 2, q=3)
def _(r, i):
    """The pond comes apart along lines that somebody has ruled. The dark cells first groan, then they are not there."""
    d = 3.0; b = np.zeros((2, N(d))); [add(b, stereo(slabcrack(r, 1.1, r.uniform(84, 130)), p), t, g) for t, p, g in ((0, 0, 1), (.09, -.7, .7), (.17, .7, .75), (.31, -.3, .5), (.44, .4, .4))]; add(b, stereo(thump(1.4, 82, 30, .06, .22)), 0, .9); add(b, stereo(splash(r, 1.6, 2.0), -.4), .16, .55); add(b, stereo(splash(r, 1.4, 1.7), .5), .33, .45); add(b, stereo(norm(bubbles(r, 2.2, 700 * np.linspace(1, 0, N(2.2)) ** 1.4, 110, 900), 0)), .3, .4); add(b, stereo(creak(r, 1.2, 9, 5, 88, 12, .3), .2), .7, .30); return record(space(b, fit(pondair(1.6, 116, 2), N(1.6)), .17, 40), (-1, 0, -1, -1, -3, -4, -6, -10, -18), (-20, 4, .004, .13), 1.6, -46, .7, 28, push=6)
@sfx('trustee_swing', 3, q=3)
def _(r, i):
    """The plough, on its pivot, all the way round: five metres of share. Low, one jumps; high, one slides. It takes the frost off the air as it comes. It is round in 2.7 s (SWING in src/trustee/attacks.js), and is loudest half way."""
    d = 3.0; u = T(2.7) / 2.7; e = np.sin(np.pi * np.minimum(1, u * 1.0)) ** 1.7; w = unit(svf(white(2.7, r), 310 * (.75 + .5 * e), 12, 'bp')) + .6 * unit(svf(white(2.7, r), 466 * (.75 + .5 * e), 14, 'bp')); return finish(space(mix((whoosh(r, 2.7, 48, 700, .50, .9, 1.7), 1), (norm(w * e, 0), .30), (norm(groan(r, 2.7, np.linspace(14, 26, N(2.7)), lattice(r, 74, 14, .6))[:N(2.7)] * np.sin(np.pi * u) ** .6, 0), .35), (norm(svf(white(2.7, r), 5200, 1, 'bp') * e ** 2, 0), .22), dur=d), pondair(1.1, 117), .14, 40), 1.5, end=-46, fade=.35)
@sfx('trustee_recharge', 1, q=3)
def _(r, i):
    """It has to stop for breath. The press winds itself right up, turn after turn, and the shutters of the charge drum fall open one after the other; behind them the last of the cold is going round. A clean open fifth: shoot now."""
    d = 3.2; x = np.zeros(N(1.8)); t, k = 0.0, 0
    while t < 1.4: add(x, screw(r, .26, 1, 300 + 34 * k), t, 1); t += .22; k += 1
    sh = np.zeros(N(1.4)); [add(sh, mix((clack(r, 620 * jit(r, .06), .08, .0007, 165, 1.2, .15, .25, 4), 1), (iron(r, 240 * jit(r, .05), .22, .4, .001), .6)), .15 * j, 1 - .08 * j) for j in range(5)]; return finish(space(mix((clack(r, 540 * jit(r), .09, .0008, 145, 1.3, .15, .28, 4), .5), (norm(x, 0), .55), (sh, .9, .25), (air(r, 1.5, .5, 800, 8500, .03, .5), .45, .3), (norm(purple(r, 2.2, 440) + .8 * purple(r, 2.2, 880), 0), .55, .55), (norm(svf(pink(2.4, r), 160 + 420 * T(2.4) / 2.4, .9) * np.minimum(T(2.4), 1) * curve(2.4, (0, 1), (2.0, 1), (2.4, 0)), 0), .35, .5), dur=d), pondair(1.3, 118), .16, 60), 1.45, end=-46, fade=.6)
@sfx('trustee_drum_loop', 1, loop=True, q=4)
def _(r, i):
    """The charge drum, bare: what cold there is left, going round and round in copper, faster than it should. It whistles in fifths and it does not sound well."""
    d = 3.0; x = np.zeros(N(d)); [add(x, mix((thump(.24, 98, 54, .022, .05), 1), (clack(r, 560 * jit(r, .03), .05, .0007, 160, 1, .1, .15, 3), .4)), t, (1, .75, .85)[k % 3], True) for k, t in enumerate(every(d, .1875, r, .02))]; g = .6 + .4 * np.sin(ptone(np.full(N(d), 16 / 3))); return lsat(norm(unit(x) * .34 + unit(lsvf(lnoise(d, band(300, 7000), r), 1320 * (1 + .03 * wander(d, 6, r, True)), 16, 'bp') + .7 * lsvf(lnoise(d, band(300, 7000), r), 880 * (1 + .03 * wander(d, 5, r, True)), 16, 'bp')) * .20 * g + unit(lnoise(d, band(1500, 9000, -.3), r)) * .10 * g + unit(whine(r, d, 73.4, .006, 2, ((1, 1), (2, .8), (4, .4), (9, .15)))) * .15, 0), 1.9)
@sfx('trustee_drum_hit', 5, q=3)
def _(r, i):
    """Into the drum: copper, hollow, with something in it that shivers."""
    m = (232 * jit(r, .05) * np.array([1, 1.005, 1.52, 2.21, 2.93, 4.05, 5.6]), np.array([1, .8, .8, .55, .45, .25, .15]), .36 * np.array([1, .95, .8, .6, .45, .3, .2])); return finish(space(mix((norm(ring(hitpulse(N(.8), 0, .0007), m), 0), 1), (thump(.3, 142, 62, .014, .042), .9), (burst(r, .12, [(420, .05, 0), (1300, .035, 1), (4200, .02, 0)], .0001), .6), (norm(ticks(r, .4, 700 * np.linspace(1, 0, N(.4)), 2400, 8000), 0), .30, .01)), pondair(.8, 119), .13, 80), 1.6, end=-46, fade=.2)
@sfx('trustee_defrost', 2, q=3)
def _(r, i):
    """Its own defrost valve. Hot gas into cold pipes, all at once: a bark, a hammering that runs through the whole of it from end to end, and forty square metres of frost come off its sides."""
    d = 3.8; h = np.zeros(N(1.6)); t = .05
    for k in range(9): add(h, mix((iron(r, 150 * jit(r, .12), .22, .4, .0010), 1), (thump(.2, 124, 62, .013, .035), .8)), t, 1 - .07 * k); t += .15 * jit(r, .2)
    return record(space(mix((norm(ring(hitpulse(N(1.0), 0, .00016), (GS5 * np.array([1, 1.003, 2.71]), np.array([1, .8, .5]), np.array([.7, .6, .25]))), 0), .35), (tank_(r, 1.6, ((0, .0012, 1),), 5, 70), .7, .02), (air(r, 2.6, .8, 500, 9500, .006, .5), .85, .03), (norm(h, 0), .7, .10), (iceout(r, 2.2, 70), .7, .55), (slosh(r, 1.6, 140), .3, .6), dur=d), pondair(1.6, 120), .16, 42), (-1, 0, -1, -1, -3, -4, -5, -8, -15), (-20, 4, .004, .14), 1.6, -48, .9, 28, push=8)
@sfx('trustee_hurt', 4, q=3)
def _(r, i):
    """Dear me."""
    return finish(space(mix((tank_(r, 1.4, ((0, .0007, 1),), 5, 98, .8), 1), (slosh(r, .8, 200), .35, .05), (frostpipe(r, .7, 30, 12, 460), .3, .04), (shards(r, .9, 9, .4, 1600, 5600), .22, .02)), pondair(1.0, 121), .15, 48), 1.5, end=-46, fade=.4)
@sfx('trustee_die', 1, q=4)
def _(r, i):
    """`trustee:dying` to `trustee:dead`, ten seconds, cut to src/trustee/finale.js. The drum runs empty; the screw goes up once more (the stroke at 1.5 is `trustee_stamp`, and a soft one: the die is warm). The rime goes off its sides in three sheets, up to 4.6; the seals go out, one a second, from 1.0 on, each
    fifth a tone lower and shorter. At 6.0 the pond lets go (`pond_let_go`, `trustee_settle`); what is left drips, and at 8.8 the lamp over the press goes out: the lowest fifth of all, and the longest."""
    d = 11.5; b = np.zeros((2, N(d))); add(b, stereo(bigbang(r, 1.4, 112)), 0, .75); add(b, stereo(powerdown(r, 2.6, 128, 20, .8, 2.5)), .05, .35); add(b, stereo(air(r, 3.0, .9, 600, 8500, .03, .6), -.2), .1, .30); add(b, stereo(screw(r, .55)), .92, .26)
    for t, p in ((1.9, -.6), (3.0, .6), (4.2, 0)): add(b, stereo(iceout(r, 1.8, 46), p), t, .32); add(b, stereo(splash(r, .9, 1.0), p), t + .4, .10)
    for k in range(6): f = 440 * 2 ** (-2 * k / 12); z = purple(r, 1.6, f) * curve(1.6, (0, 1), (.55 - .05 * k, .8), (.75 - .05 * k, 0), (1.6, 0)); add(b, stereo(z, (-.7, .5, -.2, .8, -.5, .2)[k]), 1.0 + k, .32 - .025 * k)
    t = 4.6
    while t < 10.8: add(b, stereo(drop_(r, r.uniform(700, 1500)), r.uniform(-.7, .7)), t, .05 + .012 * (t - 4)); t += r.uniform(.12, .5) * (1.6 - .1 * t)
    add(b, stereo(purple(r, 2.4, 110) * curve(2.4, (0, 1), (.5, .9), (1.9, .1), (2.4, 0))), 8.8, .42); return finish(space(b, fit(pondair(2.2, 122, 2), N(2.2)), .20, 36), 1.45, end=-58, fade=1.2)
@sfx('trustee_settle', 1, q=4)
def _(r, i):
    """And down, slowly, to the top of its tank: 3.6 s of it. The air comes out of it, politely, the brine goes back into the water it was made from, and it touches bottom and is an island."""
    d = 6.4; b = np.zeros((2, N(d))); L = 3.9; u = T(L) / L; e = np.sin(np.pi * np.minimum(1, u * .97)) ** .6; [add(b[c], norm(bubbles(rng('settle', c), L, (180 + 700 * u) * e, 90, 700), 0), 0, .55) for c in range(2)]; [add(b[c], norm(svf(pink(L, rng('settle p', c)), 260 + 260 * u, .9) * e, 0), 0, .40) for c in range(2)]; add(b, stereo(norm(groan(r, 3.1, np.linspace(5, 14, N(3.1)), lattice(r, 42, 14, 1.4))[:N(3.1)], 0), -.2), .25, .42); add(b, stereo(norm(np.sin(phase(150 * 2 ** (1.1 * T(3.3) / 3.3) * (1 + .01 * wander(3.3, 4, r)))) * np.sin(np.pi * T(3.3) / 3.3) ** 1.2, 0)), .5, .10)
    add(b, stereo(mix((thump(1.6, 62, 24, .09, .34), 1), (boomy(r, 1.8, 48, .008), .7))), 3.55, .85); [add(b, stereo(lap_(r, 1.0, 290), p), t, .22 * v) for t, p, v in ((4.0, -.5, 1), (4.7, .5, .7), (5.3, -.2, .4))]; return finish(space(b, fit(pondair(2.0, 123, 2), N(2.0)), .18, 34), 1.4, end=-50, fade=1.2)
