"""Bullet marks and burns: public/assets/textures/fx/decals_a.webp (albedo, alpha) and decals_n.webp (RG tangent normal, B roughness, A metalness).
4 x 4 cells: 0-3 hole in painted steel, 4-7 strike on armour, 8-9 pock in salt, 10-11 cracked glass, 12-13 scorch, 14-15 soot. Everything is built from height fields.
Run: /home/user/.toolchain/bpy/bin/python tools/textures/fx_decals.py [preview.png]"""
import numpy as np, os, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/textures/fx'); os.makedirs(OUT, exist_ok=True)
N, SS = 256, 2; M = N * SS; y, x = np.mgrid[0:M, 0:M]; u = (x + .5) / M * 2 - 1; v = 1 - (y + .5) / M * 2; r = np.hypot(u, v); th = np.arctan2(v, u)
def ss(a, b, z): t = np.clip((z - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def fn(beta, rng, n=M):
    f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = k ** (-beta / 2); a[0, 0] = 0; z = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * a)); return (z - z.mean()) / z.std()
def polar(rng, octs=5, base=5, fall=.6):
    """Smooth random function of the angle."""
    s = np.zeros_like(th); a = 1.0
    for o in range(octs): k = base * 2 ** o; s += a * np.sin(th * int(k * rng.uniform(.7, 1.3) + 1) + rng.uniform(0, 6.28)); a *= fall
    return s
def normal(h, k): gx = nd.sobel(h, 1) / 8 * M / 256; gy = nd.sobel(h, 0) / 8 * M / 256; nx, ny = -gx * k, gy * k; l = np.sqrt(nx * nx + ny * ny + 1); return nx / l, ny / l
def pack(al, a, h, k, rough, metal): nx, ny = normal(h, k); return np.dstack([al, a]), np.dstack([nx * .5 + .5, ny * .5 + .5, rough, metal])
def mix(a, b, t): return a * (1 - t[..., None]) + np.asarray(b, np.float32) * t[..., None]
def metal(rng):
    w = r * (1 + .055 * polar(rng, 4, 4)) + .012 * fn(2.4, rng); R0 = rng.uniform(.125, .16); hole = 1 - ss(R0 - .02, R0 + .012, w); petals = 1 + .35 * polar(rng, 2, 5, .5); rim = np.exp(-((w - R0 - .045) / .036) ** 2) * np.clip(petals, .25, 1.6); dent = -np.exp(-(w / .34) ** 2) * .55
    chipR = .30 + .085 * polar(rng, 4, 3, .62) + .035 * fn(2.0, rng); chip = 1 - ss(chipR - .02, chipR + .02, r); edge = np.exp(-((r - chipR) / .018) ** 2); flakes = (fn(1.8, rng) > 1.55) * (r < .62) * (r > .2); flakes = nd.gaussian_filter(flakes.astype(np.float32), 1.0); chip = np.maximum(chip, np.clip(flakes * 1.4, 0, 1))
    smudge = np.exp(-(r / .52) ** 2.4) * (.65 + .25 * polar(rng, 4, 7, .7) * ss(.1, .5, r)) * .55; scr = np.clip(.5 + .5 * np.sin(th * 61 + fn(3, rng) * 1.5), 0, 1); c = np.zeros((M, M, 3), np.float32) + np.array([.055, .05, .045]); g = .30 + .12 * fn(1.6, rng) * .5 + .10 * scr
    c = mix(c, [1, 1, 1], chip * 0) ; c = c * (1 - chip[..., None]) + (np.dstack([g, g * .965, g * .92])) * chip[..., None]; c = mix(c, [.78, .76, .72], np.clip(rim, 0, 1) * .85); c = mix(c, [.10, .055, .03], np.clip(edge * chip * .4, 0, 1)); c = mix(c, [.006, .006, .006], hole)
    a = np.clip(np.maximum.reduce([hole, np.clip(rim * 1.2, 0, 1), chip, smudge]), 0, 1) * (1 - ss(.86, .97, r)); h = dent + rim * .75 - hole * 2.4 - chip * .06; ro = np.clip(.55 - .25 * chip - .12 * rim + .5 * hole + .06 * fn(1.6, rng), .16, 1); me = np.clip(chip + rim, 0, 1) * (1 - hole); return pack(c, a, h, 5.5, ro, me)
def armor(rng):
    w = r * (1 + .10 * polar(rng, 4, 4)) + .02 * fn(2.2, rng); pit = np.exp(-(w / .15) ** 2); streak = np.clip(polar(rng, 5, 9, .82) * .5 + .25, 0, 1.4); splash = streak * np.exp(-((r - .12) / .27) ** 2) * ss(.05, .16, r); scr = np.clip(splash * 1.25 + .9 * np.exp(-((w - .15) / .05) ** 2), 0, 1); smear = np.exp(-(r / .46) ** 2.2) * .42 * (.7 + .3 * fn(2.4, rng))
    g = .52 + .14 * fn(1.5, rng) * .5; c = np.zeros((M, M, 3), np.float32) + np.array([.045, .042, .04]); c = c * (1 - scr[..., None]) + np.dstack([g, g * .975, g * .94]) * scr[..., None]; c = mix(c, [.09, .085, .08], np.clip(pit * 1.2 - .25, 0, 1)); a = np.clip(np.maximum.reduce([scr, pit * 1.2, smear]), 0, 1) * (1 - ss(.86, .97, r)); h = -pit * .9 + np.exp(-((w - .17) / .04) ** 2) * .3 + scr * .05; return pack(c, a, h, 5, np.clip(.62 - .36 * scr + .2 * pit, .18, 1), np.clip(scr + pit * .8, 0, 1))
def salt(rng):
    w = np.maximum(r * (1 + .12 * polar(rng, 4, 3)) + .05 * fn(2.2, rng), 0); pit = np.exp(-(w / .26) ** 2.4); rim = np.exp(-((w - .36) / .10) ** 2) * (.7 + .35 * polar(rng, 3, 5)); n = fn(1.8, rng); crumbs = nd.gaussian_filter((fn(1.2, rng) > 1.9).astype(np.float32), 1.2) * np.exp(-(r / .75) ** 4) * 2.2; g = .70 + .05 * n - .20 * pit + .06 * np.clip(rim, 0, 1); c = np.dstack([g, g * .965, g * .92]); a = np.clip(np.maximum.reduce([pit * 1.1, np.clip(rim, 0, 1) * .9, np.clip(crumbs, 0, 1)]), 0, 1) * (1 - ss(.84, .97, r)); return pack(c, a, -pit * 1.4 + rim * .5 + crumbs * .4 + n * .05, 6, np.full((M, M), .92), np.zeros((M, M)))
def glass(rng):
    im = Image.new('L', (M, M), 0); d = ImageDraw.Draw(im); k = int(rng.integers(13, 19)); an = np.sort(rng.uniform(0, 2 * np.pi, k)); rays = []
    for a in an:
        L = rng.uniform(.55, .95) * M / 2; p = np.array([M / 2, M / 2]) + 9 * SS * np.array([np.cos(a), np.sin(a)]); pts = [tuple(p)]; b = a
        for s in range(9): b = a + rng.normal(0, .13); p = p + L / 9 * np.array([np.cos(b), np.sin(b)]); pts.append(tuple(p)); d.line(pts[-2:], fill=int(235 * (1 - s / 10)), width=2 if s < 3 else 1)
        rays.append(pts)
    for ring in (1, 2, 4):
        for i in range(k):
            if rng.random() < .72: d.line([rays[i][ring], rays[(i + 1) % k][ring]], fill=int(rng.uniform(110, 220)), width=1 + (ring == 1))
    cr = np.asarray(im, np.float32) / 255; cr = np.clip(nd.gaussian_filter(cr, .8) * 1.7, 0, 1); fro = np.exp(-(r / .16) ** 2) * np.clip(.7 + .4 * fn(1.5, rng), 0, 1); hole = 1 - ss(.045, .06, r * (1 + .2 * polar(rng, 3, 4))); g = .82 + 0 * r; c = mix(np.dstack([g, g * 1.0, g * 1.02]), [.01, .012, .014], hole); a = np.clip(np.maximum.reduce([cr * .9, fro * .75, hole]), 0, 1); return pack(c, a, cr * .7 + fro * fn(1.6, rng) * .2, 4, np.clip(.35 + .4 * fro + .4 * cr, 0, 1), np.zeros((M, M)))
def scorch(rng, soot=False):
    n, n2 = fn(2.6, rng), fn(1.9, rng); ray = np.clip(.55 + .30 * polar(rng, 6, 5, .78), .05, 1.5); reach = (.50 if soot else .62) + (.22 if soot else .20) * (ray - .55); core = 1 - ss(.0, 1.0, np.clip(r / np.maximum(reach, .1), 0, 1.6) ** 1.35 + .10 * n); a = np.clip(core * 1.35, 0, 1) * (.82 + .14 * n2); a = np.clip(a + .20 * np.exp(-(r / .8) ** 2) * np.clip(.6 + .4 * n, 0, 1) * ray, 0, .97); a *= 1 - ss(.78, .98, r); ash = np.exp(-(r / .2) ** 2) * np.clip(.5 + .5 * n, 0, 1); c = np.zeros((M, M, 3), np.float32) + np.array([.017, .0145, .0125]); c = mix(c, [.045, .032, .022], np.clip(ss(.35, .75, r) * .8, 0, 1)); c = mix(c, [.12, .115, .11], ash * .55); return pack(c, a, n2 * .05, 3, np.clip(.86 + .06 * n, 0, 1), np.zeros((M, M)))
cells = [metal] * 4 + [armor] * 4 + [salt] * 2 + [glass] * 2 + [scorch] * 2 + [lambda g: scorch(g, True)] * 2; A = np.zeros((4 * N, 4 * N, 4), np.float32); B = np.zeros_like(A)
for i, f in enumerate(cells):
    a, b = f(np.random.default_rng(40 + i)); s = np.s_[(i // 4) * N:(i // 4 + 1) * N, (i % 4) * N:(i % 4 + 1) * N]; al = a[..., 3:4]; col = np.clip(a[..., :3], 0, 1) # colour bleeds outward under low alpha so edges do not pick up black
    wt = nd.gaussian_filter(al, (6, 6, 0)) + 1e-4; blur = nd.gaussian_filter(col * al, (6, 6, 0)) / wt; col = col * al + blur * (1 - al); dn = lambda z: z.reshape(N, SS, N, SS, -1).mean((1, 3)); A[s] = np.dstack([dn(col), dn(al)]); B[s] = dn(b)
srgb = np.where(A[..., :3] <= .0031308, A[..., :3] * 12.92, 1.055 * np.clip(A[..., :3], 1e-6, 1) ** (1 / 2.4) - .055); A[..., :3] = srgb
def save(name, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
save('decals_a', A, 88); save('decals_n', B, 88)
if len(sys.argv) > 1: bg = np.array([.55, .53, .5]); Image.fromarray((np.clip(np.hstack([A[..., :3] * A[..., 3:] + bg * (1 - A[..., 3:]), B[..., :3]]), 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
