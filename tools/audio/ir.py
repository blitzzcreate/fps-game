"""Impulse responses for the reverb sends: open flats, between steel, down in the service trench; and for Basin Nine a street between plastered houses and a
room in one of them. python ir.py [name ...]"""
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
if __name__ == '__main__':
    import sys; want = sys.argv[1:]; out = {'open': flats(2.8, 900, 0.8, 2.2, 1.15), 'steel': steelroom(1.1, 901, 150, 2), 'trench': trench(rng('trench')), 'street': street(rng('street')), 'house': house(rng('house'))}
    for k, x in out.items():
        if want and k not in want: continue
        x = fades(norm(x, -1), 0, 0.05); e = dict(files=[f'ir/{k}.mp3'], dur=[round(x.shape[-1] / SR, 4)]); mp3(OUT / f'ir/{k}.mp3', x, 3); write_wav(TMP / 'wav' / f'ir_{k}.wav', x); dsp._pending[k] = e
    dsp.flush('ir'); print('ok')
