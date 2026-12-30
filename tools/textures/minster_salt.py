"""Bakes the texture of sawn salt in public/assets/textures (part eleven). Run with the shared bpy Python: tools/lock.sh /home/user/.toolchain/bpy/bin/python tools/textures/minster_salt.py [preview.png]
minster_salt  (1024, 1.2 m tile)  RG normal xy (Y up), B tone and pits (0.5 even, dark in a pit), A how clear the salt is just under the skin: veins and big crystals (0 milk .. 1 clear)
Faces dressed with a claw chisel in slanting bands, crystals broken out here and there, bands of clearer salt as it was laid down in the pan. Nothing scanned, all of it made here.
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures')
N, T = 1024, 1.2; px = T / N
gx, gy = np.meshgrid((np.arange(N) + .5) * px, (np.arange(N) + .5) * px); blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(beta, lo=1, hi=1e9, seed=0, sx=1.0, sy=1.0):
    """Periodic 1/f^beta noise, unit std; sx, sy > 1 stretch it along that axis."""
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; fx, fy = np.meshgrid(f, f); k = np.hypot(fx * sx, fy * sy); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0
    x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return (x / x.std()).astype(np.float32)
def cells(count, seed):
    r = np.random.default_rng(seed); p = r.uniform(0, T, (count, 2)); q = np.stack([gx % T, gy % T], -1).reshape(-1, 2); d, i = cKDTree(p, boxsize=T).query(q, k=2, workers=2); return (d[:, 1] - d[:, 0]).reshape(N, N).astype(np.float32), i[:, 0].reshape(N, N), d[:, 0].reshape(N, N).astype(np.float32)
# Bands of strokes, 7 bands to the tile; in each the teeth of the claw run at their own slant, and the mason leaned harder at the top of a stroke.
r = np.random.default_rng(11); w1, w2 = noise(2.4, 1, 24, 1), noise(2.2, 2, 60, 2); BANDS = 7; v = (gy / T) * BANDS + 0.10 * w1; b = np.floor(v).astype(int) % BANDS; f = v - np.floor(v)
slant = np.array([1, -1, 1, 1, -1, 1, -1])[b] * 14.0; teeth = 74; phase = r.uniform(0, 6.28, BANDS)[b]
s = np.sin(2 * np.pi * (teeth * gx / T + slant * f * 0.35) + phase + 0.8 * w2); press = np.clip(0.75 + 0.45 * noise(1.8, 3, 40, 3), 0, 1.5) * smooth(0.0, 0.16, f) * (1 - 0.65 * smooth(0.55, 1.0, f))
stroke = -np.clip(0.5 + 0.5 * s, 0, 1) ** 2.2 * press; lip = np.exp(-(np.minimum(f, 1 - f) / 0.035) ** 2)
# Crystals: a mosaic a centimetre across; a few have come out and left square pits.
e1, c1, d1 = cells(5200, 5); tone = r.normal(0, 1, 5200)[c1].astype(np.float32); out = (r.random(5200) < 0.035)[c1]; pit = blur((out * smooth(0.0, 0.004, e1)).astype(np.float32), 0.8)
big, cb, _ = cells(70, 6); clear = (r.random(70) < 0.30)[cb] * smooth(0.0, 0.02, big)
layers = noise(1.9, 2, 90, 7, sx=9.0, sy=1.0); fine = noise(0.7, 120, 500, 8)
h = 0.0022 * stroke + 0.0010 * lip - 0.0052 * pit + 0.00022 * tone + 0.0007 * w2 + 0.00016 * fine
h = h.astype(np.float32); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); sl = np.dstack([-dx, dy]) * 1.25; nrm = sl / np.sqrt(1 + (sl ** 2).sum(-1, keepdims=True))
B = np.clip(0.52 + 0.045 * tone + 0.07 * w1 + 0.12 * stroke * 0.8 - 0.42 * pit + 0.03 * fine + 0.05 * layers, 0, 1); A = np.clip(0.30 + 0.20 * layers + 0.38 * blur(clear.astype(np.float32), 3) + 0.07 * tone * 0.6 + 0.10 * w1, 0, 1)
a = np.dstack([nrm[..., 0] * .5 + .5, nrm[..., 1] * .5 + .5, B, A]); Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/minster_salt.webp', quality=84, method=6, exact=True, alpha_quality=70)
print('minster_salt', os.path.getsize(f'{OUT}/minster_salt.webp') // 1024, 'KB', 'tone', B.mean(), 'clear', A.mean(), 'slope', np.abs(sl).mean())
if len(sys.argv) > 1: lit = np.clip(0.55 + 0.6 * nrm[..., 0] * -0.6 + 0.5 * nrm[..., 1], 0, 1) * (0.6 + 0.7 * B); Image.fromarray((np.clip(np.concatenate([np.dstack([lit] * 3), np.dstack([A] * 3)], 1), 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
