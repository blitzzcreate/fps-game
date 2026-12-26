"""Bakes the ground of the Char, public/assets/textures/env/char_glass.webp (run with the shared bpy Python). Synthetic, tiles, 2048 for 24 m.
RG normal xy (Y up), B height, A closeness to an open crack (1 in the crack, falling off over a hand's width; drives the glow from below).
Cooled volcanic glass: big curled plates split by open cracks, broken inside into flat shell-shaped facets, with ropy folds where the skin wrinkled.
"""
import numpy as np, os
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env'); N, T = 4096, 24.0; px = T / N
gx, gy = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px); gx, gy = gx.astype(np.float32), gy.astype(np.float32)
blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap')
def noise(beta, lo, hi, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0; x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return (x / x.std()).astype(np.float32)
def cells(count, relax, wx, wy, seed):
    """Voronoi on a torus: distance to the nearest edge (m), cell index, offset from the cell centre, index of the neighbour across that edge."""
    r = np.random.default_rng(seed); p = r.uniform(0, T, (count, 2))
    for _ in range(relax):
        s = r.uniform(0, T, (40000, 2)); _, i = cKDTree(p, boxsize=T).query(s); d = (s - p[i] + T / 2) % T - T / 2; m = np.zeros((count, 2)); np.add.at(m, i, d); p = (p + 0.7 * m / (np.bincount(i, minlength=count)[:, None] + 1e-6)) % T
    q = np.stack([(gx + wx) % T, (gy + wy) % T], -1).reshape(-1, 2).astype(np.float64); d, i = cKDTree(p, boxsize=T).query(q, k=3, workers=2)
    def edge(b): v = (p[i[:, b]] - p[i[:, 0]] + T / 2) % T - T / 2; return (d[:, b] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(np.hypot(v[:, 0], v[:, 1]), 1e-6))
    o = (q - p[i[:, 0]] + T / 2) % T - T / 2; sh = (N, N); return np.minimum(edge(1), edge(2)).reshape(sh).astype(np.float32), i[:, 0].reshape(sh), o.reshape(N, N, 2).astype(np.float32), i[:, 1].reshape(sh)
f1, f2, w1, w2 = noise(1.5, 30, 420, 5), noise(1.5, 30, 420, 6), noise(2.6, 2, 40, 1), noise(2.6, 2, 40, 2)
e1, c1, o1, n1 = cells(64, 1, w1 * 0.34 + f1 * 0.022, w2 * 0.34 + f2 * 0.022, 21)     # plates about 3 m
e2, c2, o2, n2 = cells(620, 0, w2 * 0.10 + f2 * 0.010, w1 * 0.10 + f1 * 0.010, 22)   # splits about 1 m
e3, c3, o3, _ = cells(5200, 0, f1 * 0.006, f2 * 0.006, 23)                          # facets about 0.33 m
R = lambda n, k, s: np.random.default_rng(s).normal(0, 1, (n, k)).astype(np.float32)
pair = lambda a, b, s: np.random.default_rng(s).random(9973)[(np.minimum(a, b).astype(np.int64) * 7919 + np.maximum(a, b).astype(np.int64) * 104729) % 9973].astype(np.float32)
s1, s2 = pair(c1, n1, 41), pair(c2, n2, 42); along = noise(1.5, 5, 140, 7)
W1 = np.clip(0.030 + 0.075 * s1 ** 2 + 0.016 * along, 0.012, 0.14); W2 = np.clip(0.026 * (s2 - 0.45) / 0.55 + 0.006 * along, 0, 0.034)
gap1 = 1 / (1 + np.exp(np.clip((e1 - W1) / 0.007, -40, 40))); gap2 = np.where(W2 > 0, 1 / (1 + np.exp(np.clip((e2 - W2) / 0.005, -40, 40))), 0)
tilt = lambda o, k, a: (o * k).sum(-1) * a
h = tilt(o1, R(64, 2, 51)[c1], 0.018) + R(64, 1, 52)[c1][..., 0] * 0.020                # plates sit at their own height and angle
h += tilt(o2, R(620, 2, 53)[c2], 0.035) + R(620, 1, 54)[c2][..., 0] * 0.007
facet = tilt(o3, R(5200, 2, 55)[c3], 0.085) - 0.10 * (o3 ** 2).sum(-1); fz = np.clip(noise(2.2, 2, 30, 8) * 0.8 + 0.35, 0, 1); h += facet * fz    # shell-shaped breaks, in patches
h += 0.030 * np.exp(-np.maximum(e1 - W1, 0) / 0.16) * (0.4 + s1)                        # rims curl up
fold = noise(2.8, 1, 14, 9) * 1.1 + gx / T * 2 * np.pi * 13; rope = np.abs(np.sin(fold * 4 + w1 * 1.2)) ** 0.7; h += 0.026 * rope * np.clip(-fz + 0.55, 0, 0.55) / 0.55 * np.clip((e1 - W1) / 0.3, 0, 1)
h += 0.0016 * noise(1.6, 60, 900, 10); h = blur(h.astype(np.float32), 0.9); h -= 0.11 * gap1 + 0.050 * gap2; h = blur(h, 0.7)
gxh = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gyh = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); sl = np.clip(np.dstack([-gxh, gyh]), -2.2, 2.2); nrm = sl / np.sqrt(1 + (sl ** 2).sum(-1, keepdims=True))
near = np.maximum(np.exp(-np.maximum(e1 - W1, 0) / 0.055) * (0.45 + 0.55 * s1), np.where(W2 > 0.004, np.exp(-np.maximum(e2 - W2, 0) / 0.030) * 0.62 * np.clip(W2 / 0.02, 0, 1), 0))
down = lambda a: a.reshape(N // 2, 2, N // 2, 2, *a.shape[2:]).mean((1, 3)); H = down(h); lo, hi = np.percentile(H, 0.2), np.percentile(H, 99.9); n_ = down(nrm)
im = np.dstack([n_[..., 0] * .5 + .5, n_[..., 1] * .5 + .5, np.clip((H - lo) / (hi - lo), 0, 1), np.clip(down(near), 0, 1)]); print('height range (m)', lo, hi, 'median', np.median(im[..., 2]), 'mean crack', im[..., 3].mean())
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/char_glass.webp', quality=80, method=6, exact=True, alpha_quality=60); print('char_glass', os.path.getsize(f'{OUT}/char_glass.webp') // 1024, 'KB')
