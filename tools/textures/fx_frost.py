"""Frost and cracks for the effects of part nine: public/assets/textures/fx/frost.webp, 2 x 2 cells of 512.
0 (top left): frost that has grown from the middle outwards, 1 (top right): from the lower edge upwards, repeats along x, 2 (bottom left): cracks from a blow in the middle, 3 (bottom right): long cracks through a sheet, repeats both ways.
R: the line itself, G: when it gets there (0 at the start, 1 at the end), so that a shader can let it grow, B: the breath of white between the lines.
Everything is drawn by growing branches. Run: /home/user/.toolchain/bpy/bin/python tools/textures/fx_frost.py [preview.png]"""
import numpy as np, os, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets/textures/fx'); N, SS = 512, 2; M = N * SS
def paint(segs, wrap=(0, 0), soft=.7, halo=16, far=60):
    """segs: [(x0, y0, x1, y1, width, strength, arrival)] in pixels of the big cell. Later ones go under earlier ones."""
    I = Image.new('F', (M, M), 0); A = Image.new('F', (M, M), 2.0); di, da = ImageDraw.Draw(I), ImageDraw.Draw(A)
    shifts = [(ox * M, oy * M) for ox in ((-1, 0, 1) if wrap[0] else (0,)) for oy in ((-1, 0, 1) if wrap[1] else (0,))]
    for x0, y0, x1, y1, w, s, a in sorted(segs, key=lambda q: -q[6]):
        for ox, oy in shifts:
            if max(x0, x1) + ox < -9 or min(x0, x1) + ox > M + 9 or max(y0, y1) + oy < -9 or min(y0, y1) + oy > M + 9: continue
            di.line((x0 + ox, y0 + oy, x1 + ox, y1 + oy), fill=float(s), width=max(1, int(round(w)))); da.line((x0 + ox, y0 + oy, x1 + ox, y1 + oy), fill=float(a), width=max(1, int(round(w))) + 2)
    m = ['wrap' if w else 'nearest' for w in (wrap[1], wrap[0])]; r = nd.gaussian_filter(np.asarray(I), soft, mode=m); a = np.asarray(A).copy(); hit = a < 1.9
    p = far + 2; big = np.pad(a, p, mode='wrap' if any(wrap) else 'edge'); d, ix = nd.distance_transform_edt(big > 1.9, return_indices=True); near = big[ix[0], ix[1]][p:-p, p:-p]; d = d[p:-p, p:-p] # between the lines: when the nearest one arrived, and a little later
    g = nd.gaussian_filter(np.where(hit, a, near + d / M * .8), 1.2, mode=m); b = nd.gaussian_filter(np.asarray(I), halo, mode=m); b = np.clip(b / np.percentile(b[b > 0], 97), 0, 1) if b.max() > 0 else b
    q = lambda z: z.reshape(N, SS, N, SS).mean((1, 3)); return np.dstack([q(np.clip(r, 0, 1)), q(np.clip(g, 0, 1)), q(b)])
def fern(rng, segs, x, y, a, length, level, t, speed, w):
    """A stem that bends a little, with side needles at sixty degrees that have needles of their own."""
    step = 7 if level < 2 else 5; n = max(2, int(length / step)); bend = rng.normal(0, .010); side = 1
    for i in range(n):
        u = i / n; a += bend + rng.normal(0, .02); nx, ny = x + np.cos(a) * step, y + np.sin(a) * step; segs.append((x, y, nx, ny, w * (1 - .6 * u), (.95 - .22 * level) * (1 - .35 * u), t)); x, y = nx, ny; t += step * speed
        if level < 3 and i > 0 and i % (2 if level else 3) == 0:
            side = -side; fern(rng, segs, x, y, a + side * rng.normal(1.02, .06), length * (1 - u) * (.40 if level == 0 else .36) * rng.uniform(.6, 1.15), level + 1, t, speed * 1.15, w * .62)
def disc(rng):
    s, c = [], M / 2; k = 17
    for i in range(k): a = (i + rng.uniform(-.3, .3)) / k * 2 * np.pi; r = rng.uniform(.0, .05) * M; fern(rng, s, c + np.cos(a) * r, c + np.sin(a) * r, a, M * .47 * rng.uniform(.55, 1), 0, r / (M * .5), 1 / (M * .5), 4.2)
    for i in range(34): a = rng.uniform(0, 6.283); r = rng.uniform(.16, .36) * M; fern(rng, s, c + np.cos(a) * r, c + np.sin(a) * r, a + rng.normal(0, .5), M * .13 * rng.uniform(.6, 1.2), 1, r / (M * .5) + .05, 1 / (M * .5), 2.8)
    return paint(s)
def edge(rng):
    s = []
    for i in range(15): x = (i + rng.uniform(-.35, .35)) / 15 * M; fern(rng, s, x, M + 2, -np.pi / 2 + rng.normal(0, .22), M * rng.choice([.38, .55, .8, .95]) * rng.uniform(.8, 1), 0, 0, 1 / M, 4)
    for i in range(24): fern(rng, s, rng.uniform(0, M), M + 2, -np.pi / 2 + rng.normal(0, .3), M * rng.uniform(.08, .2), 1, 0, 1 / M, 3)
    return paint(s, (1, 0))
def crack(rng, segs, x, y, a, length, t, speed, w, level=0, jag=.16):
    step = 9; n = max(2, int(length / step)); b = a
    for i in range(n):
        u = i / n
        if rng.random() < .3: b = a + rng.normal(0, jag * 2.2)
        nx, ny = x + np.cos(b) * step, y + np.sin(b) * step; segs.append((x, y, nx, ny, w * (1 - .75 * u), (1 - .16 * level) * (1 - .3 * u), t)); x, y = nx, ny; t += step * speed
        if level < 2 and rng.random() < (.055 if level == 0 else .035): crack(rng, segs, x, y, a + rng.choice([-1, 1]) * rng.uniform(.4, .9), length * (1 - u) * rng.uniform(.3, .75), t, speed, w * .6, level + 1, jag)
def star(rng):
    s, c, k = [], M / 2, 13; an = np.sort((np.arange(k) + rng.uniform(-.35, .35, k)) / k * 2 * np.pi)
    for a in an: crack(rng, s, c + np.cos(a) * 6, c + np.sin(a) * 6, a, M * .47 * rng.uniform(.5, 1), .01, 1 / (M * .5), 7)
    for r in (.05, .10, .17): # the rings between them, broken
        for i in range(k):
            if rng.random() < .8 - 2 * r: a0, a1 = an[i], an[(i + 1) % k] + (2 * np.pi if i == k - 1 else 0); q = r * rng.uniform(.85, 1.15) * M; p = r * rng.uniform(.85, 1.15) * M; s.append((c + np.cos(a0) * q, c + np.sin(a0) * q, c + np.cos(a1) * p, c + np.sin(a1) * p, 3.4, .75, r * 2))
    o = paint(s, soft=.8, halo=9); y, x = np.mgrid[0:N, 0:N]; r = np.hypot(x - N / 2, y - N / 2) / (N / 2); o[..., 2] = np.clip(np.exp(-(r / .13) ** 2) * 1.1 + o[..., 2] * .35 * (1 - r), 0, 1); return o # crushed white in the middle
def sheet(rng):
    s = []
    for i in range(12): crack(rng, s, ((i % 4) + rng.uniform(.1, .9)) / 4 * M, (i // 4 + rng.uniform(.1, .9)) / 3 * M, rng.uniform(0, 6.283), M * rng.uniform(.4, .95), rng.uniform(0, .45), .5 / M, 6, 0, .11)
    return paint(s, (1, 1), soft=.8, halo=7)
c = [f(np.random.default_rng(910 + i)) for i, f in enumerate((disc, edge, star, sheet))]; A = np.vstack([np.hstack(c[:2]), np.hstack(c[2:])])
Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/frost.webp', quality=90, method=6); print('frost', A.shape, os.path.getsize(f'{OUT}/frost.webp') // 1024, 'KB')
if len(sys.argv) > 1: Image.fromarray((np.clip(np.dstack([A[..., 0]] * 3) * .8 + A[..., 2:3] * .25, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
