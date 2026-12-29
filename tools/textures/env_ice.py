"""Bakes the texture of the frozen sea in public/assets/textures/env (part nine). Run with the shared bpy Python: tools/lock.sh /home/user/.toolchain/bpy/bin/python tools/textures/env_ice.py [preview.png]
sea_ice  (2048, 48 m tile)  RG normal xy (Y up), B how readily rime lies there (0 bare glass .. 1 deep), A cracks and broken edges, white in clear ice
Plates that broke in the swell and froze together again with their edges rafted; rime blown over them in long tails; hair cracks. Nothing scanned, all of it made here.
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env')
N, T = 2048, 48.0; px = T / N
gx, gy = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px)
blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap')
def noise(beta, lo=1, hi=1e9, seed=0, sx=1.0, sy=1.0):
    """Periodic 1/f^beta noise, unit std; sx, sy > 1 stretch it along that axis."""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; fx, fy = np.meshgrid(f, f); k = np.hypot(fx * sx, fy * sy); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0
    x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return (x / x.std()).astype(np.float32)
def cells(count, relax, wx, wy, seed):
    """Voronoi on a torus: distance to the nearest edge (m), the cell, its neighbour across that edge."""
    r = np.random.default_rng(seed); p = r.uniform(0, T, (count, 2))
    for _ in range(relax):
        s = r.uniform(0, T, (40000, 2)); _, i = cKDTree(p, boxsize=T).query(s); d = (s - p[i] + T / 2) % T - T / 2; m = np.zeros((count, 2)); c = np.bincount(i, minlength=count)[:, None] + 1e-6; np.add.at(m, i, d); p = (p + 0.7 * m / c) % T
    q = np.stack([(gx + wx) % T, (gy + wy) % T], -1).reshape(-1, 2); d, i = cKDTree(p, boxsize=T).query(q, k=3, workers=2)
    def edge(b): v = (p[i[:, b]] - p[i[:, 0]] + T / 2) % T - T / 2; return (d[:, b] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(np.hypot(v[:, 0], v[:, 1]), 1e-6))
    return np.minimum(edge(1), edge(2)).reshape(N, N).astype(np.float32), i[:, 0].reshape(N, N), i[:, 1].reshape(N, N)
w1, w2, f1, f2 = noise(2.6, 2, 40, 1), noise(2.6, 2, 40, 2), noise(1.7, 30, 400, 3), noise(1.7, 30, 400, 4)
e1, c1, n1 = cells(46, 1, w1 * 0.35 + f1 * 0.03, w2 * 0.35 + f2 * 0.03, 7)      # plates about 7 m
e2, c2, n2 = cells(330, 0, w2 * 0.30 + f2 * 0.02, w1 * 0.30 + f1 * 0.02, 8)     # cracks within them, 2.6 m
r = np.random.default_rng(9).random(9973); pair = lambda a, b, s: r[(np.minimum(a, b).astype(np.int64) * 7919 + np.maximum(a, b).astype(np.int64) * 104729 + s) % 9973]
s1, s2, lift = pair(c1, n1, 0), pair(c2, n2, 5), np.random.default_rng(10).normal(0, 1, c1.max() + 1)[c1].astype(np.float32)
# Rafted edges: one plate rides on the other, so the edge is a step with rubble on it, and only some edges have it.
rub = noise(1.2, 60, 700, 11); along = noise(1.6, 4, 60, 12); high = c1 > n1
raft = np.clip(s1 * 1.5 - 0.35, 0, 1) * np.clip(0.75 + 0.5 * along, 0, 1.4); w = 0.14 + 0.30 * raft
edge = np.exp(-(np.maximum(e1, 0) / w) ** 1.4) * raft * np.where(high, 1.0, 0.45)
hair1 = np.exp(-(e1 / 0.035) ** 2); hair2 = np.exp(-(e2 / 0.022) ** 2) * (s2 > 0.42) * np.clip(0.6 + 0.6 * along, 0, 1)
tails = noise(2.9, 3, 130, 13, sx=2.6, sy=1.0); tails2 = noise(2.4, 12, 420, 14, sx=2.4, sy=1.0); fine = noise(0.9, 160, 1000, 15); flowers = noise(1.0, 90, 420, 16)
rime = 0.52 + 0.20 * tails + 0.085 * tails2 + 0.014 * fine + 0.30 * blur(edge, 9) + 0.12 * edge + 0.05 * lift + 0.05 * np.clip(flowers, 0, 3)
deep = np.clip((rime - 0.42) / 0.3, 0, 1); deep = blur(deep * deep * (3 - 2 * deep), 1.2)
h = 0.10 * blur(edge * (1 + 0.45 * rub), 0.8) + 0.035 * deep * (1 + 0.22 * tails2) + deep * 0.0022 * fine + deep * 0.006 * noise(1.3, 40, 300, 17, sx=3, sy=1) + 0.010 * blur(lift, 5) - 0.012 * (hair1 * (1 - raft) + 0.6 * hair2) * (1 - 0.7 * deep) + 0.004 * noise(2.2, 4, 60, 18)
h = h.astype(np.float32); sx_ = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); sy_ = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); s = np.dstack([-sx_, sy_]) * 1.6; nrm = s / np.sqrt(1 + (s ** 2).sum(-1, keepdims=True))
clouds = np.clip(noise(1.8, 6, 200, 19) * 0.5 - 0.3, 0, 1); bubbles = np.clip(noise(0.4, 300, 1000, 20) - 2.3, 0, 1) * np.clip(noise(2, 4, 40, 21), 0, 1)
crack = np.clip(hair1 * 0.9 + hair2 * 0.75 + 0.8 * edge + 0.28 * clouds + 0.8 * bubbles, 0, 1)
a = np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, np.clip(rime, 0, 1), crack])
Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/sea_ice.webp', quality=82, method=6, exact=True, alpha_quality=60); print('sea_ice', os.path.getsize(f'{OUT}/sea_ice.webp') // 1024, 'KB', 'rime mean', a[..., 2].mean(), 'crack mean', crack.mean())
if len(sys.argv) > 1: Image.fromarray((np.clip(np.concatenate([np.concatenate([np.dstack([a[..., 0], a[..., 1], np.ones((N, N))]), np.dstack([a[..., 2]] * 3)], 1), np.concatenate([np.dstack([crack] * 3), np.dstack([deep * 0.9 + 0.1 * crack] * 3)], 1)], 0)[::4, ::4], 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
