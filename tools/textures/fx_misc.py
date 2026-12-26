"""Draws public/assets/textures/fx/misc.webp and noise.webp: small additive and solid sprites, computed, no source images.
misc stores square roots (the shader squares them) in 4 x 4 cells with a different sprite in each colour channel (index = cell + 16 * channel, names in src/fx/puffs.js CELL):
  R 0 soft glow, 1 hot core, 2 star glint, 3 shock ring, 4-7 muzzle star, 8-11 muzzle tongue, 12-15 electric burst
  G 0-3 bolts, 4-7 spark rays, 8-11 strands, 12-15 jet lick
  B 0-3 salt splash, 4-7 crystals, 8-11 oil drops, 12-15 spray
Run: /home/user/.toolchain/bpy/bin/python tools/textures/fx_misc.py [preview.png]
"""
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/textures/fx'); os.makedirs(OUT, exist_ok=True)
N, SS = 256, 2; M = N * SS; y, x = np.mgrid[0:M, 0:M]; u = (x + .5) / M * 2 - 1; v = 1 - (y + .5) / M * 2; r = np.hypot(u, v); th = np.arctan2(v, u)
edge = np.clip((1 - r) / .12, 0, 1); edge = edge * edge * (3 - 2 * edge)
def fnoise(n, beta, rng):
    f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = k ** (-beta / 2); a[0, 0] = 0; z = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * a)); z -= z.mean(); return z / z.std()
def warp(img, rng, amp, beta=3.0): return nd.map_coordinates(img, [y + fnoise(M, beta, rng) * amp * SS, x + fnoise(M, beta, rng) * amp * SS], order=1, mode='constant')
def ring1d(rng, lobes, sharp, lo, hi):
    """Random star outline r(theta): a few lobes of different reach."""
    a0 = rng.uniform(0, 2 * np.pi); out = np.full(th.shape, lo, np.float32)
    for i in range(lobes): a = a0 + (i + rng.uniform(-.25, .25)) * 2 * np.pi / lobes; d = np.angle(np.exp(1j * (th - a))); out = np.maximum(out, lo + (rng.uniform(.55, 1) * hi - lo) * np.exp(-(d / sharp / rng.uniform(.7, 1.3)) ** 2))
    return out
def muzzle(rng):
    R = ring1d(rng, int(rng.integers(5, 8)), .17, .26, .95); q = np.clip(1 - r / R, 0, 1); a = q ** 1.25; a = warp(a, rng, 5.5, 2.6); streak = .75 + .25 * np.sin(th * rng.integers(23, 41) + fnoise(M, 3, rng) * 2); a = a * (.55 + .45 * streak) + 1.1 * np.exp(-(r / .17) ** 2) + .35 * np.exp(-(r / .36) ** 2); a *= .8 + .28 * fnoise(M, 2.4, rng); return np.clip(a, 0, None) * edge
def tongue(rng):
    s = (v + 1) / 2; bulge = rng.uniform(.2, .32); w = .42 * np.interp(s, [0, .04, bulge, .55, .8, 1], [.18, .38, 1, .62, .3, 0]); w *= 1 + .25 * np.sin(s * rng.uniform(9, 14) + rng.uniform(0, 6)); c = np.cumsum(rng.standard_normal(M)); c = nd.gaussian_filter1d(c, M * .09); c = (c - c[-1]) ; c = c / (np.abs(c).max() + 1e-6) * .10
    q = np.clip(1 - np.abs(u - c[:, None] * np.sqrt(s)) / np.maximum(w, 1e-3), 0, 1); a = q ** 1.3 * np.interp(s, [0, .03, bulge, .6, .85, 1], [.4, 1, 1, .62, .3, 0]); a = warp(a, rng, 7, 2.7); core = np.exp(-((u / .1) ** 2 + ((s - .08) / .16) ** 2)); gap = 1 - .45 * np.exp(-((s - rng.uniform(.42, .52)) / .06) ** 2); a = a * gap * (.8 + .3 * fnoise(M, 2.3, rng)) + core * .9; return np.clip(a, 0, None) * np.interp(np.abs(u), [0, .8, .97], [1, 1, 0]) * np.interp(s, [0, .015, .97, 1], [0, 1, 1, 0])
def lightning(d, p0, ang, L, w, rng, depth=0):
    p = np.array(p0, float); n = max(4, int(L / 7)); step = L / n; a = ang
    for i in range(n):
        a += rng.normal(0, .42); a = ang + (a - ang) * .8; q = p + step * np.array([np.cos(a), -np.sin(a)]); d.line([tuple(p), tuple(q)], fill=int(255 * (1 - .75 * i / n) * (.55 if depth else 1)), width=max(1, int(round(w * (1 - .6 * i / n))))); p = q
        if depth < 2 and rng.random() < .16: lightning(d, p, a + rng.choice([-1, 1]) * rng.uniform(.4, 1), L * (1 - i / n) * rng.uniform(.3, .6), w * .6, rng, depth + 1)
def canvas(): im = Image.new('L', (M, M), 0); return im, ImageDraw.Draw(im)
def glowed(im, sm=1.0, halo=9, k=.55): a = np.asarray(im, np.float32) / 255; return nd.gaussian_filter(a, sm) * 1.25 + nd.gaussian_filter(a, halo) * k * 3
def electric(rng):
    im, d = canvas()
    for i in range(int(rng.integers(5, 9))): lightning(d, (M / 2, M / 2), rng.uniform(0, 2 * np.pi), M * rng.uniform(.22, .44), 5, rng)
    return (glowed(im) + .9 * np.exp(-(r / .1) ** 2)) * edge
def bolt(rng): im, d = canvas(); lightning(d, (M / 2, M - 4), np.pi / 2, M * .97, 6, rng); return glowed(im) * np.interp(np.abs(u), [0, .8, 1], [1, 1, 0])
def rays(rng):
    im, d = canvas()
    for i in range(int(rng.integers(26, 44))):
        a = rng.uniform(0, 2 * np.pi); L = M * .47 * rng.beta(1.4, 2.4) + 10; s = rng.uniform(0, .35) * L; ww = 1 + int(rng.random() < .3)
        for k in range(10): t0, t1 = s + (L - s) * k / 10, s + (L - s) * (k + 1) / 10; d.line([(M / 2 + np.cos(a) * t0, M / 2 - np.sin(a) * t0), (M / 2 + np.cos(a) * t1, M / 2 - np.sin(a) * t1)], fill=int(255 * (1 - k / 10) ** .8 * rng.uniform(.75, 1)), width=ww * SS)
    return (glowed(im, .9, 6, .35) + 1.0 * np.exp(-(r / .075) ** 2) + .3 * np.exp(-(r / .22) ** 2)) * edge
def strand(rng):
    f = fnoise(M, 3.0, rng); a = np.exp(-np.abs(f + u * 1.3 * rng.choice([-1, 1])) * 5.5); f2 = fnoise(M, 2.6, rng); a = a * np.clip(.6 + .5 * f2, 0, 1.4) + .35 * np.exp(-np.abs(f2 + v) * 6); a = nd.gaussian_filter(a, 1.5); return a * np.clip(1 - r ** 2.2, 0, 1) ** 1.2
def lick(rng):
    s = (v + 1) / 2; w = np.interp(s, [0, .1, .6, 1], [.05, .16, .44, .62]); q = np.clip(1 - (np.abs(u) / w) ** 2, 0, 1); n = nd.zoom(fnoise(M, 2.6, rng)[:, ::1], (1, 1)); n = nd.map_coordinates(fnoise(M, 2.7, rng), [y * .35 + 40, x], order=1, mode='wrap'); a = q * np.clip(.62 + .42 * n, 0, 1.3) * np.interp(s, [0, .05, .3, 1], [.7, 1, .8, 0]); return a * np.interp(s, [0, .02, .95, 1], [0, 1, 1, 0])
def grains(rng, n, spread, reach, size, base=True):
    """Grains thrown up from the bottom edge, drawn as short streaks along their flight."""
    im, d = canvas()
    for i in range(n):
        a = np.pi / 2 + rng.normal(0, spread) ; sp = rng.beta(1.6, 1.5) * reach; px, py = np.cos(a) * sp, np.sin(a) * sp - .5 * .55 * (sp / reach) ** 2 * rng.uniform(0, 1); X, Y = M / 2 + px * M / 2, M - 6 - py * M / 2 * 1.02; l = size * rng.uniform(2, 9) * SS * (1.2 - sp / reach * .6); w = max(1, int(round(size * SS * rng.lognormal(0, .5)))); d.line([(X, Y), (X - np.cos(a) * l, Y + np.sin(a) * l)], fill=int(255 * rng.uniform(.45, 1)), width=w)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255
def splash(rng):
    g = grains(rng, 420, .27, 1.75, 1.3) + .8 * grains(rng, 260, .42, 1.2, .9); s = (v + 1) / 2; body = np.clip(1 - np.abs(u) / (.10 + .55 * s), 0, 1) ** .8 * np.interp(s, [0, .06, .35, .8, 1], [.5, 1, .55, .12, 0]) * np.clip(.62 + .38 * fnoise(M, 2.2, rng), 0, 1.4); body = warp(body, rng, 8, 2.6); return np.clip(np.maximum(g * 1.1, body * .85), 0, 1) * np.interp(np.abs(u), [0, .85, 1], [1, 1, 0]) * np.interp(s, [0, .012, .93, 1], [0, 1, 1, 0])
def chunks(rng):
    im, d = canvas()
    for i in range(34):
        a, q = rng.uniform(0, 2 * np.pi), rng.beta(1.2, 1.6) * .84; X, Y = M / 2 * (1 + np.cos(a) * q), M / 2 * (1 + np.sin(a) * q); s = SS * rng.lognormal(.95, .55); k = int(rng.integers(4, 7)); an = np.sort(rng.uniform(0, 2 * np.pi, k)); pts = [(X + np.cos(b) * s * rng.uniform(.7, 1.6), Y + np.sin(b) * s * rng.uniform(.7, 1.3)) for b in an]; sh = rng.uniform(.5, .85); d.polygon(pts, fill=int(255 * sh)); d.polygon([(px * .55 + X * .45 - s * .2, py * .55 + Y * .45 - s * .3) for px, py in pts], fill=int(255 * min(1, sh * 1.35)))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255
def drops(rng):
    im, d = canvas()
    for i in range(46):
        a, q = rng.uniform(0, 2 * np.pi), rng.beta(1.3, 1.9) * .86; X, Y = M / 2 * (1 + np.cos(a) * q), M / 2 * (1 + np.sin(a) * q); s = SS * rng.lognormal(.8, .6); L = s * rng.uniform(1, 4.5) * (.4 + q); d.line([(X, Y), (X - np.cos(a) * L, Y - np.sin(a) * L)], fill=235, width=max(1, int(s * .9))); d.ellipse([X - s, Y - s, X + s, Y + s], fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255
def spray(rng): return np.clip((.5 + .5 * fnoise(M, 1.7, rng)) * np.clip(1 - r ** 1.5, 0, 1) * 1.1 + .5 * chunks(rng), 0, 1) * edge

R = [lambda g: (np.clip(1 - r * r, 0, 1) ** 2) * np.exp(-r * 2.6), lambda g: (np.exp(-(r / .085) ** 2) + .32 * np.exp(-(r / .2) ** 2) + .10 * np.exp(-(r / .42) ** 2)) * edge, lambda g: (np.exp(-np.abs(v) / .008) * np.exp(-np.abs(u) / .25) + .8 * np.exp(-np.abs(u) / .008) * np.exp(-np.abs(v) / .18) + np.exp(-(r / .06) ** 2)) * edge,
     lambda g: (np.exp(-((r - .86) / .026) ** 2) * (.8 + .22 * fnoise(M, 2.6, g)) + .22 * np.clip((r - .3) / .55, 0, 1) ** 3 * (r < .87) * (.75 + .35 * fnoise(M, 2.4, g))) * np.clip((1 - r) / .05, 0, 1)] + [muzzle] * 4 + [tongue] * 4 + [electric] * 4
G = [bolt] * 4 + [rays] * 4 + [strand] * 4 + [lick] * 4
B = [splash] * 4 + [chunks] * 4 + [drops] * 4 + [spray] * 4
sheet = np.zeros((4 * N, 4 * N, 3), np.float32)
for ch, L in enumerate((R, G, B)):
    for i, f in enumerate(L):
        a = np.clip(f(np.random.default_rng(100 * ch + i + 1)), 0, 1).astype(np.float32); a = np.sqrt(a.reshape(N, SS, N, SS).mean((1, 3))); sheet[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N, ch] = a
def save(name, a, q, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, **k); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
save('misc', sheet, 88)
# Tiling noise: R soft clouds, G mid detail, B fine grain, A ridged wisps. Each stretched to use the whole range.
rng = np.random.default_rng(5); n = 256
def eq(z): return z.ravel().argsort().argsort().reshape(z.shape) / (z.size - 1)
ch = [eq(fnoise(n, 3.0, rng)), eq(fnoise(n, 2.3, rng)), eq(fnoise(n, 1.3, rng)), eq(-np.abs(fnoise(n, 2.8, rng)))]; save('noise', np.dstack(ch), 90, exact=True)
if len(sys.argv) > 1: Image.fromarray(np.vstack([np.hstack([(np.clip(sheet[..., c], 0, 1) * 255).astype(np.uint8) for c in range(3)])])).save(sys.argv[1])
