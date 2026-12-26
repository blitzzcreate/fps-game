"""Bakes the salt-flat textures in public/assets/textures/env (run with the shared bpy Python, which has numpy, scipy and Pillow).
salt_crust  (2048, 24 m tile)  RG normal xy (Y up), B height, A albedo tone     Uyuni-style pressure ridges around cracked plates
salt_grain  (1024, 1.6 m tile) RG normal xy, B height, A tone                   scanned crystalline crust (rough_concrete, snow_01, CC0 Poly Haven)
salt_macro  (512, noise)       R large blotches, G brine basins, B streaks, A fine clouds; histogram-equalised, tiles
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__)); from ph_fetch import tex
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(11)
def save(name, a, q=90):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); im.save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True, alpha_quality=60); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def eq(x): r = x.ravel().argsort().argsort().astype(np.float32); return (r / (r.size - 1)).reshape(x.shape)
def noise(N, beta, lo=1, hi=1e9, seed=0):
    """Periodic 1/f^beta noise, unit std, keeping frequencies lo..hi cycles per tile."""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; amp = k ** (-beta / 2) * (k >= lo) * (k <= hi); amp[0, 0] = 0
    x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * amp)); return (x / x.std()).astype(np.float32)
blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap')

# ── Crust: 24 m tile.
N, T = 4096, 24.0; px = T / N
gx, gy = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px)
def cells(count, relax, wx, wy, seed):
    """Voronoi on a torus. Returns distance to the nearest edge (m), second-nearest edge data and the cell index."""
    r = np.random.default_rng(seed); p = r.uniform(0, T, (count, 2))
    for _ in range(relax):                                     # a little Lloyd relaxation: plates of similar size, never regular
        s = r.uniform(0, T, (40000, 2)); _, i = cKDTree(p, boxsize=T).query(s); d = (s - p[i] + T / 2) % T - T / 2; m = np.zeros((count, 2)); c = np.bincount(i, minlength=count)[:, None] + 1e-6
        np.add.at(m, i, d); p = (p + 0.8 * m / c) % T
    q = np.stack([(gx + wx) % T, (gy + wy) % T], -1).reshape(-1, 2); d, i = cKDTree(p, boxsize=T).query(q, k=3, workers=-1)
    def edge(a, b): v = (p[i[:, b]] - p[i[:, a]] + T / 2) % T - T / 2; return (d[:, b] ** 2 - d[:, a] ** 2) / (2 * np.maximum(np.hypot(v[:, 0], v[:, 1]), 1e-6))
    return np.minimum(edge(0, 1), edge(0, 2)).reshape(N, N).astype(np.float32), i[:, 0].reshape(N, N), i[:, 1].reshape(N, N)
w1, w2, w3, w4 = (noise(N, 2.6, 2, 60, s) for s in (1, 2, 3, 4)); f1, f2 = noise(N, 1.6, 40, 500, 5), noise(N, 1.6, 40, 500, 6)
e1, c1, n1 = cells(190, 2, w1 * 0.16 + f1 * 0.018, w2 * 0.16 + f2 * 0.018, 21)      # plates about 1.7 m
e2, c2, n2 = cells(1150, 1, w3 * 0.08 + f2 * 0.012, w4 * 0.08 + f1 * 0.012, 22)    # finer cracks about 0.7 m
r = np.random.default_rng(31); K1, K2 = c1.max() + 1, c2.max() + 1
pair = lambda a, b, K, s: np.random.default_rng(s).random(9973)[(np.minimum(a, b).astype(np.int64) * 7919 + np.maximum(a, b).astype(np.int64) * 104729) % 9973]  # one random per edge
s1, s2 = pair(c1, n1, K1, 41), pair(c2, n2, K2, 42)
crumb = blur(rng.standard_normal((N, N)).astype(np.float32), 3.2); crumb /= crumb.std(); crumb2 = blur(rng.standard_normal((N, N)).astype(np.float32), 7.0); crumb2 /= crumb2.std()
along = noise(N, 1.4, 6, 160, 7)
A1 = np.clip(0.026 + 0.030 * s1 + 0.010 * along, 0.006, 0.08); W1 = 0.050 + 0.055 * s1 + 0.012 * along; W1 = np.clip(W1, 0.03, 0.14)
ridge1 = np.exp(-(np.maximum(e1, 0) / W1) ** 1.25); ridge1 = blur(ridge1, 1.2)
A2 = np.clip(0.013 * (s2 - 0.42) / 0.58 + 0.003 * along, 0, 0.02); W2 = 0.030 + 0.02 * s2; ridge2 = blur(np.exp(-(np.maximum(e2, 0) / W2) ** 1.3), 1.0)
crack = np.exp(-(e1 / 0.010) ** 2) * (0.35 + 0.65 * (along > -0.2)); dish = 1 - np.exp(-np.maximum(e1, 0) / 0.35)
h = A1 * ridge1 * (1 + 0.34 * crumb2 * ridge1 + 0.16 * crumb) + A2 * ridge2 * (1 + 0.3 * crumb) - 0.010 * crack - 0.007 * dish
off = np.random.default_rng(51).normal(0, 1, (K1, 3)); cx = (gx - T / 2) / T; h += blur((off[c1, 0] * 0.0022).astype(np.float32), 14) + 0.0016 * noise(N, 2.2, 8, 300, 8) + 0.0009 * noise(N, 1.2, 200, 1400, 9)
h = h.astype(np.float32); gxh = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gyh = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
slope = np.dstack([-gxh, gyh]) * 1.25; nrm = slope / np.sqrt(1 + (slope ** 2).sum(-1, keepdims=True))
tone = 0.62 + 0.20 * ridge1 * (A1 / 0.06) + 0.10 * ridge2 * (A2 / 0.02) - 0.30 * crack + 0.035 * off[c1, 1].astype(np.float32) + 0.030 * np.random.default_rng(52).normal(0, 1, K2)[c2] + 0.045 * noise(N, 1.8, 3, 400, 10) + 0.018 * crumb
down = lambda a: a.reshape(N // 2, 2, N // 2, 2, *a.shape[2:]).mean((1, 3))
H = down(h); hn = (H - H.min()) / (H.max() - H.min()); print('crust height range (m)', H.min(), H.max(), 'median', np.median(hn)); n2_ = down(nrm)
save('salt_crust', np.dstack([n2_[..., 0] * .5 + .5, n2_[..., 1] * .5 + .5, hn, np.clip(down(tone), 0, 1)]), 84)

# ── Grain: scanned crystalline surface.
def rd(p, s=1024): return np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)
a, b = tex('rough_concrete'), tex('snow_01'); na, nb = rd(a['nor_gl'])[..., :2] * 2 - 1, rd(b['nor_gl'])[..., :2] * 2 - 1; da = lum(rd(a['Displacement'])); la = lum(rd(a['Diffuse'])); lb = lum(rd(b['Diffuse']))
g = na * 0.9 + np.roll(nb, (311, 173), (0, 1)) * 0.7; g -= blur(g[..., 0], 60)[..., None] * np.array([1, 0]) + blur(g[..., 1], 60)[..., None] * np.array([0, 1])
flat = lambda x, s: x - blur(x, s) + x.mean()
t = 0.5 + (flat(la, 40) - la.mean()) * 1.3 + (flat(lb, 40) - lb.mean()) * 0.6
save('salt_grain', np.dstack([g[..., 0] * .5 + .5, g[..., 1] * .5 + .5, eq(flat(da, 60)), np.clip(t, 0, 1)]), 84)

# ── Macro variation.
M = 512; stre = nd.gaussian_filter(np.random.default_rng(61).standard_normal((M, M)), (18, 1.4), mode='wrap')
save('salt_macro', np.dstack([eq(noise(M, 3.0, 1, 40, 71)), eq(noise(M, 2.6, 2, 60, 72) + 0.35 * noise(M, 1.5, 20, 200, 73)), eq(stre), eq(noise(M, 1.9, 4, 200, 74))]), 92)
