"""Impulse responses for the three reverb sends: open flats, between steel, down in the service trench. python ir.py"""
from parts import *
import dsp
def trench(r):
    """2.2 m wide, 1.15 m deep steel slot: flutter between parallel walls, open top, so it is short and coloured."""
    d = 0.75; x = decay_ir(d, [(150, 0.35, 0.8), (500, 0.42, 1), (1600, 0.38, 0.9), (5000, 0.2, 0.6)], r, 2, 0.003); f = np.zeros((2, N(d)))
    for k in range(1, 22): t = k * 2.2 / 343; add(f[k % 2], lp(fades(np.eye(1, N(0.01))[0], 0, 0.001), 7000 * 0.86 ** k, 1), t, 0.8 ** k * (1 if k % 4 < 2 else -1))
    x = fit(x, f.shape[-1]); return x / np.abs(x).max() * 0.45 + f / np.abs(f).max()
if __name__ == '__main__':
    out = {'open': flats(2.8, 900, 0.8, 2.2, 1.15), 'steel': steelroom(1.1, 901, 150, 2), 'trench': trench(rng('trench'))}
    for k, x in out.items(): x = fades(norm(x, -1), 0, 0.05); e = dict(files=[f'ir/{k}.mp3'], dur=[round(x.shape[-1] / SR, 4)]); mp3(OUT / f'ir/{k}.mp3', x, 3); write_wav(TMP / 'wav' / f'ir_{k}.wav', x); dsp._pending[k] = e
    dsp.flush('ir'); print('ok')
