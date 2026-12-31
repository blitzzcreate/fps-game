"""Impulse responses for the reverb sends: open flats, between steel, down in the service trench; for Basin Nine a street between plastered houses and a
room in one of them; for Head Office a hall in marble and concrete, and the boardroom; for Number One Pit a
roadway in salt and the old rooms; for the Underwriter the inside of a hull made of cloth; for the Cut a lock chamber open to the sky, and the graving dock; for the ice works a mole in
a frozen sea, a tank room in wet brick, and a store lined with cork; for the electric works the cell house, brick, slate and glass; for the minster the nave, and the crypt under it. python ir.py [name ...]"""
from parts import *
import dsp
def trench(r):
    """2.2 m wide, 1.15 m deep steel slot: flutter between parallel walls, open top, so it is short and coloured."""
    d = 0.75; x = decay_ir(d, [(150, 0.35, 0.8), (500, 0.42, 1), (1600, 0.38, 0.9), (5000, 0.2, 0.6)], r, 2, 0.003); f = np.zeros((2, N(d)))
    for k in range(1, 22): t = k * 2.2 / 343; add(f[k % 2], lp(fades(np.eye(1, N(0.01))[0], 0, 0.001), 7000 * 0.86 ** k, 1), t, 0.8 ** k * (1 if k % 4 < 2 else -1))
    x = fit(x, f.shape[-1]); return x / np.abs(x).max() * 0.45 + f / np.abs(f).max()
def street(r):
    """Twelve metres from wall to wall, open at the top, and the rest of the town behind it."""
    from sfx_town import lane
    return lane(1.9, 910, 12.0, 2, .45)
def house(r):
    """A room five by four with a low ceiling, bare plaster, a table: short, bright for a moment, boxy at 200 Hz."""
    d = .55; x = decay_ir(d, [(130, .42, .9), (400, .40, 1), (1300, .32, .9), (4000, .20, .5)], r, 2, .004); e = taps(d, [(t, g, f, p) for t, g, f, p in ((.009, .8, 5000, -.7), (.013, .7, 4600, .7), (.017, .6, 4200, .1), (.026, .45, 3400, -.4), (.031, .4, 3000, .5), (.044, .3, 2400, 0))]); x = fit(x, e.shape[-1]); return x / np.abs(x).max() * .5 + e
def hall(r):
    """Thirty by sixty metres of marble, concrete and glass, four storeys with a gallery round each: separate, bright first reflections, galleries that flutter, and nearly
    three seconds of tail that hardly loses its treble. The longest room in the game, and the brightest."""
    d = 3.2; L = [(t, .62 * .86 ** k, 11000 * .94 ** k, r.uniform(-1, 1)) for k, t in enumerate((.017, .026, .044, .052, .071, .088, .097, .123, .147, .171, .196, .231, .27)) for t in [t * r.uniform(.97, 1.03)]]; e = taps(d, L)
    for k in range(1, 9): add(e, stereo(lp(fades(np.eye(1, N(.01))[0], 0, .001), 8000 * .9 ** k, 1), .85 * (-1) ** k), .0233 * k + .03, .26 * .8 ** k)  # floor to gallery, four metres
    x = fit(decay_ir(d, [(90, 1.9, .5), (250, 2.6, .8), (800, 2.8, 1), (2500, 2.3, .95), (6000, 1.4, .7), (12000, .7, .4)], r, 2, .024, .035), e.shape[-1]); return x / np.abs(x).max() * .55 + e
def board(r):
    """The same building with a carpet, forty chairs in leather and curtains to the floor: a few late, soft returns and next to nothing after them."""
    d = .8; e = taps(d, [(t, g, f, p) for t, g, f, p in ((.031, .55, 3200, -.8), (.047, .5, 2700, .8), (.064, .42, 2400, 0), (.079, .34, 2000, -.5), (.118, .25, 1500, .6), (.152, .16, 1200, -.2))]); x = fit(decay_ir(d, [(90, .75, .9), (250, .62, 1), (800, .42, .6), (2500, .24, .28), (7000, .12, .08)], r, 2, .012, .01), e.shape[-1]); return x / np.abs(x).max() * .5 + e
def roadway(r):
    """Four metres square and as long as you like: a dense, bright-ish slap out of raw salt, a flutter from floor to roof, and what is left goes away down the road and does not come back."""
    d = 1.3; L = [(t, .72 * .84 ** k, 6200 * .90 ** k, r.uniform(-1, 1)) for k, t in enumerate(np.cumsum(r.uniform(.0075, .0135, 18)))]; e = taps(d, L)
    for k in range(1, 9): add(e, stereo(lp(fades(np.eye(1, N(.01))[0], 0, .001), 4200 * .88 ** k, 1), .5 * (-1) ** k), .0233 * k, .30 * .76 ** k)
    x = fit(decay_ir(d, [(90, 1.0, .9), (260, 1.1, 1), (800, .85, .8), (2500, .5, .45), (7000, .22, .18)], r, 2, .008, .008), e.shape[-1]); return x / np.abs(x).max() * .55 + e
def cavern(r):
    """The old rooms: forty by seventy metres, ten high, pillars the size of houses. The first answer is late, no two walls are the same distance away, and the last three seconds are a hum."""
    d = 3.8; e = taps(d, [(t * r.uniform(.98, 1.02), .50 * .87 ** k, 4200 * .92 ** k, r.uniform(-1, 1)) for k, t in enumerate((.026, .037, .052, .068, .083, .104, .131, .158, .192, .23, .28, .34, .41, .52))])
    x = fit(decay_ir(d, [(70, 3.4, .8), (200, 3.3, 1), (600, 2.5, .85), (1800, 1.5, .5), (5000, .7, .22), (11000, .3, .08)], r, 2, .03, .05), e.shape[-1]); return x / np.abs(x).max() * .62 + e
def hull(r):
    """The keel of an airship: forty-six metres across, bags of gas on every side, cloth outside that. Nothing in it is hard, so nothing in it comes back sharp: a dark bloom after thirty milliseconds, all below a kilohertz, that leans on whatever was said."""
    d = 2.2; e = taps(d, [(t, .40 * .82 ** k, 2400 * .86 ** k, r.uniform(-1, 1)) for k, t in enumerate((.021, .034, .049, .071, .094, .128, .17, .23))]); x = fit(decay_ir(d, [(70, 1.9, .9), (200, 1.7, 1), (600, 1.1, .7), (1800, .55, .3), (5000, .22, .09), (11000, .1, .03)], r, 2, .028, .05), e.shape[-1]); return x / np.abs(x).max() * .62 + e
def chamber8(r):
    """Between two quays of dressed stone with water for a floor: slap, slap, slap from side to side, and a grey tail that goes out at the top."""
    from sfx_cut import trench as stone_
    x = np.array(stone_(1.7, 920, 2)); add(x, .5 * stone_(1.5, 921, 2)[::-1], .046); return x
def graving(r):
    """The graving dock: fifty metres of wet stone under a roof, brighter than the old rooms and nearly as long."""
    from sfx_cut import shed
    return np.array(shed(3.3, 922, 2))
def frozen(r):
    """The mole, and the pond: a quay, a hull, and then the sea, which gives everything back as a chirp, the treble first. Hardly any tail: there is nothing out there to hold one."""
    from sfx_works import floe
    x = np.array(floe(2.2, 930, 2)); add(x, .4 * floe(1.8, 931, 2, 1.6)[::-1], .09); return x
def tankroom(r):
    from sfx_works import vat
    return np.array(vat(1.7, 932, 2))
def store(r):
    from sfx_works import corkroom
    return np.array(corkroom(.7, 933, 2))
def cellhouse(r):
    from sfx_station import cells
    return np.array(cells(2.3, 1040, 2))
def nave11(r):
    from sfx_minster import naveir
    return np.array(naveir(4.4, 1290, 2))
def crypt11(r):
    from sfx_minster import cryptir
    return np.array(cryptir(1.8, 1291, 2))
def wreck12(r):
    from sfx_lodestar import holdair
    return np.array(holdair(3.0, 1390, 2))
def tank12(r):
    from sfx_lodestar import tankair
    return np.array(tankair(3.6, 1391, 2))
if __name__ == '__main__':
    import sys; want = sys.argv[1:]; out = {'open': flats(2.8, 900, 0.8, 2.2, 1.15), 'steel': steelroom(1.1, 901, 150, 2), 'trench': trench(rng('trench')), 'street': street(rng('street')), 'house': house(rng('house')), 'hall': hall(rng('hall')), 'board': board(rng('board')), 'road': roadway(rng('roadway')), 'cavern': cavern(rng('cavern')), 'hull': hull(rng('hull')), 'lock': chamber8(rng('lock')), 'graving': graving(rng('graving')), 'floe': frozen(rng('floe9')), 'vat': tankroom(rng('vat9')), 'cork': store(rng('cork9')), 'cells': cellhouse(rng('cells10')), 'nave': nave11(rng('nave11')), 'crypt': crypt11(rng('crypt11')), 'wreck': wreck12(rng('wreck12')), 'tank': tank12(rng('tank12'))}
    for k, x in out.items():
        if want and k not in want: continue
        x = fades(norm(x, -1), 0, 0.05); e = dict(files=[f'ir/{k}.mp3'], dur=[round(x.shape[-1] / SR, 4)]); mp3(OUT / f'ir/{k}.mp3', x, 3); write_wav(TMP / 'wav' / f'ir_{k}.wav', x); dsp._pending[k] = e
    dsp.flush('ir'); print('ok')
