"""Bakes the thunderhead of part ten in public/assets/textures/env. Run with the shared bpy Python: tools/lock.sh /home/user/.toolchain/bpy/bin/python tools/textures/env_cloud.py [preview.png]
thunderhead (1536x768, RGB and alpha)  the cloud as it stands ahead over the flats, sun low over the left shoulder. The picture is 2 wide and 1 high, its foot is the horizon.
  R sunlight scattered towards the eye (0..1), G light of the open sky that gets to it, B how much of the cloud lies there (what lightning inside lights up; the rain under the base has little), A cover
A real volume, marched slice by slice from the eye into the depth: heaps of spheres, eaten away by billowy noise. Sunlight goes through the slices sheared by its direction, sky light comes down from above. Anvil, shelf and rain are laid over that. Nothing scanned.
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env')
Q = 2 if '--draft' in sys.argv else 1; W, H = 1536 // Q, 768 // Q; S = H; rng = np.random.default_rng(10)
SUN = np.array([-0.60, 0.40, 0.68]); SUN /= np.linalg.norm(SUN) # x right, y up, z towards the eye
BASE, TOP = 0.20, 0.80; DZ = 1 / 230 * Q; Z0, Z1 = 0.34, -0.40
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(beta, lo, hi, seed, sx=1.0, sy=1.0):
    """1/f noise, unit std; sx, sy > 1 stretch it along that axis. lo, hi: waves over the height of the picture."""
    r = np.random.default_rng(seed); fy, fx = np.meshgrid(np.fft.fftfreq(H) * H, np.fft.fftfreq(W) * H, indexing='ij'); k = np.hypot(fx * sx, fy * sy); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0
    x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((H, W))) * a)); return (x / x.std()).astype(np.float32)
X, Y = np.meshgrid((np.arange(W) + .5) / S - 1.0, 1 - (np.arange(H) + .5) / S); X = X.astype(np.float32); Y = Y.astype(np.float32)

# Billows: distance to the nearest of a few hundred points in a box that repeats, as a volume; round outside, creased between.
def billow(n, seed, N=96):
    p = np.random.default_rng(seed).uniform(0, 1, (n, 3)); g = (np.stack(np.meshgrid(*[np.arange(N)] * 3, indexing='ij'), -1).reshape(-1, 3) + .5) / N; d, _ = cKDTree(p, boxsize=1).query(g, workers=2); d = d.reshape(N, N, N) * n ** (1 / 3); return (1 - np.clip(d / 1.05, 0, 1)).astype(np.float32)
V = [billow(60, 1), billow(75, 2)]
def look(v, z, f, o): N = v.shape[0]; return nd.map_coordinates(v, [(((z * f + o) % 1) * N) * np.ones(X.size, np.float32), ((Y.ravel() * f + o * 1.7) % 1) * N, ((X.ravel() * f + o * 0.3) % 1) * N], order=1, mode='grid-wrap').reshape(H, W)

# The heaps: x, y, z, r. A main tower that leans with the wind, shoulders to both sides that get lower outwards.
P = []
for i in range(60):
    t = i / 59; w = 0.150 + 0.040 * np.sin(t * 9.0 + 0.6) - 0.075 * t + 0.16 * max(t - 0.82, 0) / 0.18; P.append([0.02 + 0.10 * t + rng.uniform(-1, 1) * w, BASE + 0.02 + (TOP - BASE - 0.05) * t, rng.uniform(-0.8, 1) * w, rng.uniform(0.055, 0.115) * (1.10 - 0.25 * t)])
for cx, cz, h, w, n in ((-0.27, 0.04, 0.33, 0.10, 26), (-0.47, -0.06, 0.20, 0.10, 20), (-0.66, 0.0, 0.10, 0.09, 14), (-0.84, -0.1, 0.05, 0.05, 6), (0.34, -0.02, 0.42, 0.09, 28), (0.55, 0.05, 0.21, 0.10, 20), (0.74, -0.05, 0.10, 0.08, 12), (-0.10, 0.16, 0.24, 0.10, 18), (0.18, 0.17, 0.15, 0.09, 12)):
    for i in range(n): t = rng.uniform() ** 0.9; q = w * (1 - 0.6 * t); P.append([cx + rng.normal() * q * 0.7, BASE + 0.01 + h * t, cz + rng.normal() * q * 0.7, rng.uniform(0.030, 0.070) * (1.15 - 0.45 * t)])
kids = []
for x, y, z, r in P:
    for _ in range(9): v = rng.normal(size=3); v /= np.linalg.norm(v); v[1] = abs(v[1]) if v[1] < -0.4 else v[1]; kids.append([x + v[0] * r * 0.9, y + v[1] * r * 0.9, z + v[2] * r * 0.9, r * rng.uniform(0.28, 0.55)])
P = np.array(P + kids); M = 0.03
def heaps(z):
    F = np.full((H, W), -M, np.float32)
    for x, y, cz, r in P[np.abs(P[:, 2] - z) < P[:, 3] + M]:
        R = r + M; x0, x1, y0, y1 = int(max((x - R + 1) * S, 0)), int(min((x + R + 1) * S + 2, W)), int(max((1 - y - R) * S, 0)), int(min((1 - y + R) * S + 2, H))
        if x1 > x0 and y1 > y0: d = r - np.sqrt((X[y0:y1, x0:x1] - x) ** 2 + (Y[y0:y1, x0:x1] - y) ** 2 + (z - cz) ** 2); np.maximum(F[y0:y1, x0:x1], d, out=F[y0:y1, x0:x1])
    return F
tau = np.zeros((H, W), np.float32); T = np.ones((H, W), np.float32); R, G, mass = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); sh = (SUN[1] / SUN[2] * DZ * S, -SUN[0] / SUN[2] * DZ * S); THICK = 150.0; n = 0
for z in np.arange(Z0, Z1, -DZ):
    f = heaps(z); n += 1; tau = nd.shift(tau, sh, order=1, mode='constant', cval=0.0) # one slice on, away from the sun
    if (f > -M).any():
        e = 0.50 * look(V[0], z, 7.0, 0.1) + 0.27 * look(V[1], z, 15.0, 0.4) + 0.15 * look(V[0], z, 33.0, 0.7) + 0.08 * look(V[1], z, 71.0, 0.2); soft = 0.010 + 0.012 * smooth(BASE + 0.1, TOP, Y)
        d = smooth(0.0, 1.0, (f + (e - 0.52) * 0.085 + 0.004) / soft) * smooth(-M, -M + 0.012, f) * smooth(BASE - 0.006, BASE + 0.012, Y + (e - 0.5) * 0.02); step = d * THICK * DZ
        up = np.cumsum(nd.gaussian_filter(d, 5 / Q), 0) / S * THICK # what lies above
        a = 1 - np.exp(-step); s = 0.62 * np.exp(-tau * 0.55) + 0.30 * np.exp(-tau * 0.14) + 0.08 * np.exp(-tau * 0.03); powder = 1 - 0.40 * np.exp(-3.2 * np.clip(f + 0.02, 0, 1) / 0.03); k = 0.30 + 0.45 * np.exp(-0.10 * up) + 0.25 * smooth(BASE, TOP, Y)
        R += T * a * s * powder; G += T * a * k; mass += step; T *= 1 - a; tau += step / SUN[2]
A0 = 1 - T; print(n, 'slices'); R = np.where(A0 > 1e-3, R / np.maximum(A0, 1e-3), 0); G = np.where(A0 > 1e-3, G / np.maximum(A0, 1e-3), 0)
# Edges of the picture keep the colour next to them, or the filter draws a dark line round the cloud.
i = nd.distance_transform_edt(A0 < 0.25, return_indices=True, return_distances=False); R, G = R[tuple(i)], G[tuple(i)]
low = smooth(BASE - 0.005, BASE + 0.24, Y); R *= 0.06 + 0.94 * low; G *= 0.34 + 0.66 * low; B = np.clip(mass / 30, 0, 1)

# The anvil: ice, combed out from the top of the tower, further to the right, where the wind goes; its underside is dark near the tower.
ax, ay = X - 0.12, Y - TOP; r = np.abs(ax) / np.where(ax > 0, 0.86, 0.72); wave = noise(2.6, 2, 24, 7, sx=2.0); comb = 0.6 * noise(2.2, 3, 200, 5, sx=9.0) + 0.4 * noise(1.9, 8, 380, 6, sx=6.0); pouch = noise(2.0, 20, 70, 9, sx=0.8)
under = 0.030 - 0.135 * np.exp(-(r / 0.36) ** 1.15) + 0.009 * wave; over = 0.018 + 0.060 * np.clip(1 - r, 0, 1) ** 0.55 + 0.024 * np.exp(-((ax + 0.02) / 0.09) ** 2) + 0.007 * noise(2.6, 3, 90, 8)
anv = smooth(-0.012, 0.030, ay - under + 0.007 * comb + 0.004 * pouch) * smooth(0.010, -0.035, ay - over + 0.008 * comb) * smooth(1.05, 0.35, r + 0.10 * comb * r)
depth = np.clip((ay - under) / np.maximum(over - under, 0.02), 0, 1); a_sun = np.clip(0.24 + 0.54 * depth ** 0.8 + 0.085 * comb + 0.05 * wave + 0.035 * pouch * (1 - depth), 0, 1) * np.where(ax > 0, 1 - 0.30 * r, 1.0); a_sky = np.clip(0.45 + 0.45 * depth + 0.03 * comb + 0.05 * pouch * (1 - depth), 0, 1)
into = smooth(-0.13, 0.005, ay + 0.010 * comb + 0.012 * wave) # the tower goes up into it
c0 = A0 * (1 - into); A = c0 + (1 - c0) * anv * 0.95; k = np.clip(c0 / np.maximum(A, 1e-3), 0, 1); k = np.where(A < 0.02, (ay < -0.09) * 1.0, k); R = R * k + a_sun * (1 - k); G = G * k + a_sky * (1 - k); B = B * k + 0.40 * (1 - k)

# The base: one flat dark shelf with torn scraps under it, and the rain in shafts down to the horizon, which it hides.
rag = 0.007 * noise(2.2, 5, 200, 11, sx=1.8); long_ = noise(2.4, 2, 40, 12, sx=2.5); shelf = smooth(BASE + 0.060, BASE + 0.012, Y + 0.6 * rag) * smooth(BASE - 0.034, BASE - 0.006, Y + rag) * smooth(0.99, 0.70, np.abs(X - 0.02) + 0.04 * long_)
col = noise(2.2, 2, 160, 13, sy=26.0) * 0.6 + noise(2.6, 1, 14, 14, sy=9.0) * 0.8; slant = nd.map_coordinates(col, [np.arange(H)[:, None] * np.ones((1, W)), (np.arange(W)[None] + (BASE - Y) * 0.35 * S) % W], order=1, mode='wrap')
rain = smooth(BASE + 0.012, BASE - 0.02, Y) * smooth(-0.9, 1.7, slant * 0.5 + 1.6 * np.exp(-((X - 0.10) / 0.30) ** 2) + 0.7 * np.exp(-((X + 0.52) / 0.10) ** 2) - 0.2) * smooth(0.90, 0.55, np.abs(X - 0.02)) * 0.92
for c, v in ((rain, (0.03, 0.30, 0.14)), (shelf * 0.98, (0.012, 0.15, 0.5))): R = R * (1 - c) + v[0] * c; G = G * (1 - c) + (v[1] + 0.012 * long_) * c; B = B * (1 - c) + v[2] * c; A = A + (1 - A) * c
A = np.clip(A * smooth(1.0, 0.94, np.abs(X)) * smooth(1.0, 0.97, Y), 0, 1); im = np.clip(np.dstack([R, G, B, A]), 0, 1)
if Q == 1: Image.fromarray((im * 255 + .5).astype(np.uint8)).save(f'{OUT}/thunderhead.webp', quality=88, method=6, exact=True, alpha_quality=85); print('thunderhead', os.path.getsize(f'{OUT}/thunderhead.webp') // 1024, 'KB', 'sun', R[A > .5].mean(), 'sky', G[A > .5].mean())
if len(sys.argv) > 1 and sys.argv[1].endswith('.png'):
    bg = np.array([0.055, 0.085, 0.14]) * (1 + 1.2 * np.exp(-Y * 6))[..., None]; c = R[..., None] * np.array([1.5, 1.18, 0.78]) + G[..., None] * np.array([0.13, 0.17, 0.24]); o = bg * (1 - A[..., None]) + c * A[..., None]; Image.fromarray((np.clip(o / (1 + 0.35 * o), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((1152, 576)).save(sys.argv[1])
