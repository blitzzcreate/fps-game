"""Bakes the ground of the Terminus, public/assets/textures/env/yard_ground.webp (run with the shared bpy Python). 2048 for 8 m, tiles.
RG normal xy (Y up) of the hardpan, B its tone (stains, grit, cracks; 0.5 is the mean), A height of a bed of ballast (stones of 4 to 7 cm).
The hardpan is scanned (dry_ground_01, dirt, tarred_gravel, CC0 Poly Haven); the ballast is grown here, because it has to be coarser than any scan and tile with it.
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__)); from ph_fetch import tex
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env'); N, T = 2048, 8.0
lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32); blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap')
def rd(p, s): return np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
def tiled(p, n, roll): a = rd(p, N // n); return np.roll(np.tile(a, (n, n, 1)), roll, (0, 1))
def noise(beta, lo, hi, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0; x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return (x / x.std()).astype(np.float32)
flat = lambda x, s: (x - blur(x, s)) / (x - blur(x, s)).std()
A, B, C = tex('dry_ground_01', '2k'), tex('dirt', '2k'), tex('tarred_gravel', '2k')
n = lambda t, k, r: tiled(t['nor_gl'], k, r)[..., :2] * 2 - 1
cr = np.clip(noise(2.4, 1, 12, 3) * 0.6 + 0.35, 0, 1)            # cracked plates come through in patches, elsewhere the surface is rolled and packed
gr = np.clip(noise(2.0, 2, 30, 4) * 0.7 + 0.30, 0, 1)            # spilt grit
nr = n(A, 2, (0, 0)) * (0.25 + 0.85 * cr)[..., None] + n(B, 2, (311, 97)) * 0.55 + n(C, 4, (57, 401)) * (0.7 * gr)[..., None]
la, lb, lc = (flat(lum(tiled(t['Diffuse'], k, r)), 60) for t, k, r in ((A, 2, (0, 0)), (B, 2, (311, 97)), (C, 4, (57, 401))))
tone = 0.5 + 0.075 * la * (0.4 + cr) + 0.05 * lb + 0.055 * lc * gr + 0.075 * noise(2.2, 1, 60, 5) - 0.05 * gr
# Ballast: broken stones, each a tilted facet with a rounded edge; the higher of two layers wins.
gx, gy = np.meshgrid((np.arange(N) + .5) * T / N, (np.arange(N) + .5) * T / N); q = np.stack([gx, gy], -1).reshape(-1, 2)
def stones(count, seed):
    r = np.random.default_rng(seed); p = r.uniform(0, T, (count, 2))
    for _ in range(3):
        s = r.uniform(0, T, (400000, 2)); _, i = cKDTree(p, boxsize=T).query(s, workers=2); d = (s - p[i] + T / 2) % T - T / 2; m = np.zeros((count, 2)); np.add.at(m, i, d); p = (p + 0.8 * m / (np.bincount(i, minlength=count)[:, None] + 1e-6)) % T
    d, i = cKDTree(p, boxsize=T).query(q, k=2, workers=2); v = (p[i[:, 1]] - p[i[:, 0]] + T / 2) % T - T / 2; e = (d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.hypot(v[:, 0], v[:, 1])); o = (q - p[i[:, 0]] + T / 2) % T - T / 2
    h = r.uniform(0.35, 1.0, count)[i[:, 0]] + (o * r.normal(0, 7.0, (count, 2))[i[:, 0]]).sum(-1); return (h * (1 - np.exp(-np.maximum(e, 0) / 0.007))).reshape(N, N).astype(np.float32)
bal = np.maximum(stones(14000, 11), stones(17000, 12) * 0.85); bal = blur(bal, 0.7); lo, hi = np.percentile(bal, 0.5), np.percentile(bal, 99.5); bal = np.clip((bal - lo) / (hi - lo), 0, 1)
im = np.dstack([nr[..., 0] * .5 + .5, nr[..., 1] * .5 + .5, tone, bal]); print('tone', tone.mean(), tone.std(), 'ballast', bal.mean())
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/yard_ground.webp', quality=70, method=6, exact=True, alpha_quality=50); print('yard_ground', os.path.getsize(f'{OUT}/yard_ground.webp') // 1024, 'KB')
