"""Builds the shared material textures in public/assets/textures from CC0 Poly Haven scans.
wear_detail (RGBA, histogram-equalised so a threshold equals a coverage fraction):
  R fine speckle, G paint chips / peeling, B large soft blotches, A vertical streaks
*_nr: RG = tangent normal xy, B = roughness, A = AO.   *_a: albedo (sRGB)
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(__file__)); from ph_fetch import tex
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures'); os.makedirs(OUT, exist_ok=True)
def rd(p, size=1024): return np.asarray(Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS), np.float32) / 255
def eq(x):
    r = x.ravel().argsort().argsort().astype(np.float32); return (r / (r.size - 1)).reshape(x.shape)
def blur(x, s): return nd.gaussian_filter(x, s, mode='wrap')
def save(name, a, q=90): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)

peel = rd(tex('rusty_metal_04')['Diffuse']); speck = rd(tex('rusty_metal_02')['Diffuse']); blot = rd(tex('rusty_metal_sheet')['Diffuse']); stre = rd(tex('rusty_metal_03')['Diffuse']); scr = rd(tex('metal_plate_02')['Diffuse'])
G = eq(blur(peel[..., 0] - peel[..., 2] * 0.9, 0.7) + 0.35 * (lum(scr) - blur(lum(scr), 12)))      # brown (rust) high, blue-white paint low
R = eq(blur(speck[..., 0] - speck[..., 2], 0.6))
B = eq(blur(lum(blot) - 0.5 * blot[..., 0] + 0.6 * lum(rd(tex('rust_coarse_01')['Diffuse'])), 14))
A = eq(nd.gaussian_filter(1 - lum(stre), (10, 1.0), mode='wrap'))
save('wear_detail', np.dstack([R, G, B, A]), 92)

# Micro surface: seamless. Scanned metal grain plus synthetic low-frequency plate waviness and hairline scratches.
rng = np.random.default_rng(7); N = 1024
def fft_noise(beta, lo=0):
    f = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; amp = k ** (-beta / 2) * (k > lo); amp[0, 0] = 0
    x = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * amp)); return (x / x.std()).astype(np.float32)
h = fft_noise(3.4, 2) * 1.6; scr_h = np.zeros((N, N), np.float32)
for _ in range(900):                                   # wrapped hairline scratches
    x, y = rng.uniform(0, N, 2); ang = rng.normal(0, .5) + (np.pi / 2 if rng.random() < .35 else 0); L = rng.exponential(60) + 12; d = rng.uniform(.15, 1) ** 2; t = np.arange(0, L, .5)
    scr_h[np.int32(y + np.sin(ang) * t) % N, np.int32(x + np.cos(ang) * t) % N] -= d
scr_h = blur(scr_h, 0.6); H = h + scr_h * 1.5; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2
g = rd(tex('rust_coarse_01')['nor_gl'])[..., :2] - .5; xy = np.dstack([-gx, gy]) * 0.55 + g * 0.55
rough = np.clip(0.5 + fft_noise(2.2, 1) * 0.09 - scr_h * 0.35 + (eq(blur(G, 1)) - .5) * 0.12, 0, 1)
save('micro_nr', np.dstack([np.clip(xy[..., 0] + .5, 0, 1), np.clip(xy[..., 1] + .5, 0, 1), rough]), 92)

r = tex('rust_coarse_01'); save('rust_a', rd(r['Diffuse']), 88); n = rd(r['nor_gl']); arm = rd(r['arm']); save('rust_nr', np.dstack([n[..., 0], n[..., 1], arm[..., 1]]), 90)
def nr(asset, name, desat=None, gain=1.0):
    t = tex(asset); n = rd(t['nor_gl']); arm = rd(t['arm']); save(name + '_nr', np.dstack([n[..., 0], n[..., 1], arm[..., 1], arm[..., 0]]), 90); d = rd(t['Diffuse'])
    if desat is not None: l = lum(d)[..., None]; d = l * (1 - desat) + d * desat
    d = np.clip(d * gain, 0, 1); save(name + '_a', d, 86)
nr('metal_plate', 'tread', 0.35, 1.9); nr('metal_grate_rusty', 'walkway', 0.45, 0.95); nr('box_profile_metal_sheet', 'profile', 0.0, 3.0)
