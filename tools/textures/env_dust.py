"""Bakes public/assets/textures/env/dust.webp (1024, tiles): cauliflower billows for the storm front, dust overhead and far plumes.
R height (creases 0, crowns 1), G normal x, B normal y (up), A soft torn wisps. Synthetic. Run with the shared bpy Python."""
import numpy as np, os
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env'); N = 1024
gx, gy = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N)
def noise(beta, lo, hi, seed):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0; x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((N, N))) * a)); return (x / x.std()).astype(np.float32)
def lobes(n, seed, warp, soft):
    """Rounded lumps: height falls off from each cell centre like a dome, lumps meet in creases."""
    r = np.random.default_rng(seed); p = r.random((n, 2)); s = r.uniform(0.75, 1.3, n); wx, wy = noise(2.4, 2, 40, seed + 1) * warp, noise(2.4, 2, 40, seed + 2) * warp; q = np.stack([(gx + wx) % 1, (gy + wy) % 1], -1).reshape(-1, 2); d, i = cKDTree(p, boxsize=1).query(q, k=6, workers=-1); R = 1.18 / np.sqrt(n); h = np.sqrt(np.clip(1 - (d / (R * s[i])) ** 2, 0, 1)) * s[i]; m = np.log(np.exp(h * soft).sum(1)) / soft; return m.reshape(N, N).astype(np.float32)
a, b, c, e = lobes(15, 3, .016, 14), lobes(85, 13, .008, 14), lobes(520, 23, .003, 13), lobes(3000, 33, .0012, 12); n1 = lambda x: (x - x.min()) / (x.max() - x.min())
a, b, c, e = map(n1, (a, b, c, e)); H = a * 0.74 + b * (0.13 + 0.13 * a) + c * (0.030 + 0.045 * b) + e * (0.007 + 0.013 * c); H = n1(nd.gaussian_filter(H, 1.0, mode='wrap'))
px = 900.0 / N; amp = 130.0; dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * amp / (2 * px); dy = -(np.roll(H, -1, 0) - np.roll(H, 1, 0)) * amp / (2 * px); l = np.sqrt(1 + dx * dx + dy * dy); nx, ny = -dx / l, -dy / l
w = noise(2.0, 2, 300, 77) + 0.5 * nd.gaussian_filter(noise(1.2, 6, 400, 78), (1.2, 5), mode='wrap'); w = w.ravel().argsort().argsort().reshape(N, N) / (N * N - 1.0)
im = np.dstack([H, nx * .5 + .5, ny * .5 + .5, w]); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/dust.webp', quality=88, method=6, exact=True, alpha_quality=70); print('dust', os.path.getsize(f'{OUT}/dust.webp') // 1024, 'KB')
nz = np.sqrt(np.maximum(0, 1 - nx * nx - ny * ny)); L = np.array([-.55, .6, .35]); L /= np.linalg.norm(L); s = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1); prev = np.clip((0.12 + 0.8 * s) * (0.35 + 0.65 * np.clip(H * 2.2, 0, 1)), 0, 1); Image.fromarray((prev * 255).astype(np.uint8)).save('/tmp/claude-0/s/617638317287/scratchpad/render/dust_prev.png')
