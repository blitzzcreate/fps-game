"""Bakes the picture the far houses and the brine works of Basin Nine are drawn with, public/assets/textures/env/town.webp (run with the shared bpy Python).
2048 x 1024, colour only (sRGB), 8 x 4 cells of 256. A cell of the first two rows is one bay of a housefront, 3 m wide and one storey (3.4 m) high: the blocks run on from cell to cell.
Row 0: upper storeys. Row 1: ground floors. Row 2: two roofs, the works' brick wall with its window, plain plaster, oxide paint, galvanised sheet, planks. Row 3: blackthorn, brick, linen stripes, shutter boards, shop, coal-black iron.
The cells are the constants CELL in src/environment/town.js. Grain and stains come from CC0 Poly Haven scans (concrete_wall_001, white_plaster_02, weathered_planks).
"""
import numpy as np, os, sys
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(__file__)); from ph_fetch import tex
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/textures/env'); C = 256; S = 2 * C  # drawn at twice the size
R = np.random.default_rng(9); blur = lambda x, s: nd.gaussian_filter(x, s, mode='wrap'); lin = lambda *c: np.array([((v / 255 + .055) / 1.055) ** 2.4 for v in c], np.float32)
def scan(a, crop=1.0):
    im = Image.open(tex(a, '1k')['Diffuse']).convert('RGB'); w = int(im.width * crop); x = np.asarray(im.crop((0, 0, w, w)).resize((S, S), Image.LANCZOS), np.float32) / 255; l = x @ np.array([.2126, .7152, .0722], np.float32); return l / l.mean()
CRACK, PLAST = scan('concrete_wall_001'), scan('white_plaster_02')
def noise(beta, lo, hi, seed, sx=1, sy=1):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(S) * S; fx, fy = np.meshgrid(f * sx, f * sy); k = np.hypot(fx, fy); k[0, 0] = 1; a = k ** (-beta / 2) * (k >= lo) * (k <= hi); a[0, 0] = 0; x = np.real(np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) * a)); return (x / x.std()).astype(np.float32)
SALT = np.array([.735, .715, .665], np.float32); OXIDE = lin(126, 60, 45); PX = S / 3.0; PY = S / 3.4
def rect(x0, y0, x1, y1, soft=0.0):
    """Mask of a rectangle in metres; y from the floor."""
    X, Y = (np.arange(S) + .5) / PX, 3.4 - (np.arange(S) + .5) / PY; e = 0.006; ax = np.clip((X - x0) / e + .5, 0, 1) * np.clip((x1 - X) / e + .5, 0, 1); ay = np.clip((Y - y0) / e + .5, 0, 1) * np.clip((y1 - Y) / e + .5, 0, 1); m = (ay[:, None] * ax[None]).astype(np.float32); return nd.gaussian_filter(m, soft * PX) if soft else m
over = lambda a, c, m: a * (1 - m[..., None]) + np.asarray(c, np.float32) * m[..., None]
def drop(a, x0, y0, x1, y1, k=0.45, off=0.07): return a * (1 - k * np.clip(rect(x0 - off * .7, y0 - off, x1 - off * .3, y1 - off * .2, 0.035) , 0, 1))[..., None]
def blocks(seed):
    """Salt block, ten courses a storey, limewashed so often that the joints are soft."""
    H = np.zeros((S, S), np.float32); T = np.ones((S, S), np.float32); r = np.random.default_rng(seed); tone = r.normal(1, .035, (10, 4)); X, Y = np.meshgrid((np.arange(S) + .5) / S * 4, (np.arange(S) + .5) / S * 10); wob = noise(2.2, 2, 40, 77) * .012; j = np.clip(Y.astype(int), 0, 9); x = (X + (j % 2) * .5 + wob) % 4; i = x.astype(int) % 4; fx, fy = x % 1, (Y + wob * 2) % 1
    d = np.minimum(np.minimum(fx, 1 - fx) * .75, np.minimum(fy, 1 - fy) * .34); joint = np.exp(-(d / .011) ** 2); chip = np.clip(noise(1.6, 6, 120, seed + 5) - 1.5, 0, 1); T = tone[j, i] * (1 - .20 * joint) * (1 - .12 * chip); lit = np.exp(-((1 - fy) * .34 / .02) ** 2) * .03  # upper edge of each block catches light
    t = T * (1 + lit) * (.55 + .45 * PLAST) * (.8 + .2 * CRACK) * (1 + .025 * noise(2, 1, 30, seed + 9)); warm = np.clip(noise(2.4, 1, 10, seed + 3) * .5, -1, 1)[..., None]; return SALT * t[..., None] * (1 + warm * np.array([.012, 0, -.03]))
def streaks(a, x0, x1, y, k, seed): # dirt washed down from an edge
    n = np.clip(noise(1.4, 3, 200, seed, 1, 12) * .5 + .5, 0, 1); Y = 3.4 - (np.arange(S) + .5) / PY; f = np.clip(np.exp(-(y - Y) / .55), 0, 1) * (Y < y); m = rect(x0, 0, x1, y, .03) * f[:, None] * n * k; return a * (1 - m[..., None] * np.array([.55, .66, .80]))
def boards(w, h, col, seed, slats=False):
    a = np.ones((S, S), np.float32); X, Y = (np.arange(S) + .5) / PX, (np.arange(S) + .5) / PY; g = np.exp(-(((X % w) - w / 2) / (w / 2 - .0) ) ** 40) if not slats else None
    line = np.exp(-(np.minimum(X % w, w - X % w) / .010) ** 2)[None] if not slats else (.55 * np.exp(-(np.minimum(Y % h, h - Y % h) / .014) ** 2))[:, None]; r = np.random.default_rng(seed); idx = (X / w).astype(int); t = r.normal(1, .10, 64)[idx][None] if not slats else 1
    f = a * (1 - .65 * line) * t * (1 + .10 * noise(1.5, 4, 220, seed, 1 if not slats else 9, 9 if not slats else 1)); worn = np.clip(noise(1.5, 3, 160, seed + 1, 1, 5) - .9, 0, 1)[..., None]; c = np.asarray(col, np.float32); return (c * f[..., None]) * (1 - worn * .6) + np.array([.42, .36, .30]) * f[..., None] * worn * .6
def window(a, cx, y0, w, h, kind, seed):
    x0, x1, y1 = cx - w / 2, cx + w / 2, y0 + h; a = drop(a, x0 - .1, y0 - .06, x1 + .1, y1 + .14, .28, .10); a = over(a, SALT * 1.08, rect(x0 - .11, y0 - .02, x1 + .11, y1 + .16)); a = over(a, SALT * 1.12, rect(x0 - .16, y0 - .12, x1 + .16, y0)); a = a * (1 - .5 * rect(x0 - .16, y0 - .20, x1 + .16, y0 - .12, .02))[..., None]
    if kind == 'shut': a = over(a, boards(.115, .1, OXIDE, seed), rect(x0, y0, x1, y1)); a = a * (1 - .75 * rect(cx - .012, y0, cx + .012, y1))[..., None]; [a := over(a, OXIDE * .55, rect(x0 + .03, y0 + k, x1 - .03, y0 + k + .09)) for k in (.16, h - .28)]
    elif kind == 'slat': a = over(a, boards(.1, .062, OXIDE * 1.12, seed, True), rect(x0, y0, x1, y1)); a = over(a, OXIDE * .8, np.clip(rect(x0, y0, x1, y1) - rect(x0 + .06, y0 + .06, cx - .035, y1 - .06) - rect(cx + .035, y0 + .06, x1 - .06, y1 - .06), 0, 1))
    else: a = over(a, np.array([.030, .034, .040]), rect(x0, y0, x1, y1)); [a := over(a, np.array([.30, .27, .24]), rect(x0 + w * k - .014, y0, x0 + w * k + .014, y1)) for k in (.02, .25, .5, .75, .98)]
    a = a * (1 - .55 * (rect(x0, y1 - .13, x1, y1, .02) * rect(x0, y0, x1, y1)))[..., None]; return streaks(a, x0 - .12, x1 + .12, y0 - .12, .34, seed + 40)
FONT = os.path.join(os.path.dirname(__file__), '../../public/assets/fonts')
def plate(a, cx, y, s): # enamel number plate: white on dark green-black, no blue, that belongs to Head Office
    a = drop(a, cx - .16, y, cx + .16, y + .2, .4, .03); a = over(a, np.array([.045, .060, .050]), rect(cx - .16, y, cx + .16, y + .20)); im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); d.text((cx * PX, (3.4 - y - .10) * PY), s, fill=255, anchor='mm', font=ImageFont.load_default(size=int(.17 * PY))); return over(a, np.array([.80, .78, .72]), np.asarray(im, np.float32) / 255)
def door(a, cx, w, h, seed, num=None, step=True):
    x0, x1 = cx - w / 2, cx + w / 2; a = drop(a, x0 - .12, 0, x1 + .12, h + .14, .28, .12); a = over(a, SALT * 1.08, rect(x0 - .13, 0, x1 + .13, h + .16)); a = over(a, boards(.15, .1, OXIDE * .92, seed), rect(x0, .08, x1, h)); [a := over(a, OXIDE * .55, rect(x0 + .04, k, x1 - .04, k + .12)) for k in (.35, 1.1, h - .32)]; a = a * (1 - .6 * rect(x0, h - .16, x1, h, .02) * rect(x0, 0, x1, h))[..., None]; a = over(a, SALT * .85, rect(x0 - .2, 0, x1 + .2, .10)); a = over(a, np.array([.10, .09, .08]), rect(x1 - .20, 1.02, x1 - .10, 1.12)); return plate(a, cx, h + .28, num) if num else a
def foot(a, seed): # splash and salt creep at the bottom of a wall
    n = noise(1.8, 2, 80, seed); Y = 3.4 - (np.arange(S) + .5) / PY; m = np.clip(np.exp(-Y / .35)[:, None] * (1 + .5 * n), 0, 1) * .42; return a * (1 - m[..., None] * np.array([.62, .72, .84]))
def pipe(a, x, col): a = drop(a, x - .05, 0, x + .05, 3.4, .5, .05); X = (np.arange(S) + .5) / PX; sh = np.clip(1 - ((X - x) / .055) ** 2, 0, 1) ** .5; return over(a, np.asarray(col, np.float32), rect(x - .05, 0, x + .05, 3.4)) * (1 - rect(x - .05, 0, x + .05, 3.4)[..., None] * (1 - (.45 + .55 * sh))[None, :, None])
b = [blocks(s) for s in (11, 12, 13, 14)]
up = [b[0], streaks(b[1], .2, 2.8, 3.38, .22, 3), window(b[2], 1.5, 1.05, 1.05, 1.45, 'shut', 21), window(b[3], 1.5, 1.05, 1.05, 1.45, 'slat', 22), window(b[0], 1.5, 1.6, .62, .62, 'bars', 23), window(window(b[1], .85, 1.05, .8, 1.35, 'slat', 24), 2.15, 1.05, .8, 1.35, 'slat', 25), pipe(streaks(b[2], 0, 3, 3.38, .28, 5), 2.72, [.33, .31, .28]), window(b[3], 1.5, .35, 1.0, 2.15, 'shut', 26)]
gr = [b[1], door(b[2], 1.5, .98, 2.15, 31, '14'), window(door(b[0], .85, .95, 2.15, 32, '27'), 2.2, 1.05, .85, 1.25, 'shut', 33), window(b[3], 1.5, 1.05, 1.05, 1.35, 'shut', 34), door(b[1], 1.5, 1.9, 2.35, 35), window(b[2], 1.5, 1.5, .62, .55, 'bars', 36), window(b[0], 1.5, 1.05, 1.15, 1.35, 'slat', 37)]
shop = over(drop(b[1], .2, .3, 2.8, 2.55, .3, .12), boards(.1, .085, np.array([.40, .37, .32]), 38, True), rect(.22, .10, 2.78, 2.45)); shop = over(shop, OXIDE * .8, np.clip(rect(.12, 0, 2.88, 2.95) - rect(.24, 0, 2.76, 2.42), 0, 1)); shop = over(shop, np.array([.72, .68, .58]), rect(.24, 2.52, 2.76, 2.86)); gr.append(shop)
gr = [foot(a, 50 + i) for i, a in enumerate(gr)]
def roof(seed, seams): # limewashed screed, patched, 6 m across; wraps
    n1, n2 = noise(2.2, 1, 60, seed), noise(1.7, 2, 200, seed + 1); t = 1 + .035 * n1 + .025 * n2; t *= .6 + .4 * PLAST; a = SALT * np.array([1.0, .995, .985], np.float32) * t[..., None]; r = np.random.default_rng(seed + 2)
    for _ in range(5): # patches of newer and older lime
        x, y, w, h = r.uniform(0, .75), r.uniform(0, .75), r.uniform(.10, .28), r.uniform(.08, .24); m = np.zeros((S, S), np.float32); m[int(y * S):int((y + h) * S), int(x * S):int((x + w) * S)] = 1; m = np.clip(blur(m, 3) + noise(1.6, 4, 90, int(r.integers(1e6))) * .06 * (blur(m, 9) > .05), 0, 1); a = a * (1 + (m * r.choice([-.13, -.08, .06, .07]))[..., None]); edge = np.clip(blur(m, 1) - blur(m, 4), 0, 1); a = a * (1 - .8 * edge)[..., None]
    crack = np.exp(-(np.abs(noise(2.6, 1, 40, seed + 7)) / .018) ** 2) * np.clip(noise(2, 1, 6, seed + 8), 0, 1); a = a * (1 - .30 * np.clip(crack, 0, 1))[..., None]; damp = np.clip(noise(2.6, 1, 14, seed + 12) - .85, 0, 1)[..., None]; a = a * (1 - damp * np.array([.22, .27, .34]))
    if seams:
        X = (np.arange(S) + .5) / S * 4; l = np.exp(-(np.minimum(X % 1, 1 - X % 1) / .012) ** 2); a = a * (1 - .28 * l)[None, :, None]
    return a
def brick(base, seed, n=24, m=6): # 3 m of brick, 24 courses
    X, Y = np.meshgrid((np.arange(S) + .5) / S * m * 2, (np.arange(S) + .5) / S * n); j = Y.astype(int); x = (X + (j % 2) * .5) % (m * 2); i = x.astype(int); r = np.random.default_rng(seed); tone = r.normal(1, .16, (n, m * 2)); fx, fy = x % 1, Y % 1; d = np.minimum(np.minimum(fx, 1 - fx) * .25, np.minimum(fy, 1 - fy) * .125); jt = np.exp(-(d / .008) ** 2); a = np.asarray(base, np.float32) * tone[j, i][..., None]; a = over(a, np.array([.36, .33, .29]), jt * .8); eff = np.clip(noise(2.2, 1, 30, seed + 1) - .9, 0, 1)[..., None]; a = a * (1 - eff * .4) + np.array([.55, .52, .47]) * eff * .4; return a * (.7 + .3 * PLAST)[..., None] # salt blooms out of the brick
BR = np.array([.215, .082, .048], np.float32); wb = brick(BR, 61)
def works():
    a = wb.copy(); X, Y = np.meshgrid((np.arange(S) + .5) / PX, 3.4 - (np.arange(S) + .5) / PY); arch = lambda g: ((np.abs(X - 1.5) < .72 + g) & (Y > .55 - g) & (Y < 2.25) | (np.hypot((X - 1.5) / (.72 + g), (Y - 2.25) / (.62 + g)) < 1) & (Y >= 2.25)).astype(np.float32); m, f = blur(arch(0), .8), blur(arch(.13), .8); a = over(a, SALT * .9, f); a = over(a, np.array([.045, .050, .055]), m); r = np.random.default_rng(3); pane = r.uniform(.4, 2.2, (12, 8)); pi = np.clip(((X - .78) / .24).astype(int), 0, 7); pj = np.clip(((Y - .55) / .29).astype(int), 0, 11); a = a * (1 + m * (pane[pj, pi] - 1))[..., None]; bars = np.maximum(np.exp(-((((X - .78) / .24) % 1 - .5) / .5) ** 2 * 0) * ((((X - .78) / .24) % 1) < .10), (((Y - .55) / .29) % 1) < .09).astype(np.float32); a = over(a, np.array([.20, .18, .16]), bars * m); a = over(a, SALT * .85, rect(.62, .38, 2.38, .52)); a = over(a, SALT * .75, rect(0, 3.22, 3, 3.40)); return streaks(a, .6, 2.4, .38, .35, 66)
flatc = lambda c, seed, k=1: np.asarray(c, np.float32) * (1 + k * (.05 * noise(2, 1, 60, seed) + .04 * noise(1.4, 6, 220, seed + 1)))[..., None]
def rusted(c, seed, amt): a = flatc(c, seed); r = np.clip(noise(1.9, 2, 120, seed + 2) - amt, 0, 1)[..., None]; dr = np.clip(noise(1.4, 2, 160, seed + 3, 1, 9) - 1.0, 0, 1)[..., None]; rust = np.array([.21, .085, .038]) * (1 + .3 * noise(1.5, 8, 200, seed + 4))[..., None]; return a * (1 - np.clip(r + dr * .6, 0, 1)) + rust * np.clip(r + dr * .6, 0, 1)
planks = scan('weathered_planks'); timber = np.array([.205, .150, .108], np.float32) * (planks ** 1.2)[..., None]
def thorn(): # bundles of blackthorn, crusted with gypsum, dark and wet between
    a = np.zeros((S, S), np.float32)
    for s, k in ((1, 1.), (2, .8), (3, .6)): n = noise(1.1, 6, 256, 90 + s, 1, .35); a = np.maximum(a, np.clip(n * .35 + .3, 0, 1) * k)
    lay = .75 + .25 * np.cos((np.arange(S) + .5) / S * 2 * np.pi * 7)[:, None]; crust = np.clip(noise(2, 2, 50, 97) * .5 + .1, 0, 1); a = a * lay; return (np.array([.085, .066, .050]) * (.25 + 1.6 * a)[..., None]) * (1 - crust * .5)[..., None] + np.array([.40, .36, .31]) * (crust * a * .75)[..., None]
corr = flatc([.44, .43, .41], 71) * (.72 + .28 * np.cos((np.arange(S) + .5) / S * 2 * np.pi * 20))[None, :, None]; corr = corr * (1 - np.clip(noise(1.4, 2, 160, 74, 1, 9) - .9, 0, 1)[..., None] * np.array([.3, .5, .65]))
strip = np.where((((np.arange(S) + .5) / S * 10) % 2 < 1)[None, :, None], np.array([.74, .71, .64]), np.array([.40, .15, .10])).astype(np.float32) * np.ones((S, 1, 1), np.float32) * (1 + .03 * noise(1.5, 3, 200, 81))[..., None]
rows = [up, gr, [roof(101, False), roof(121, True), works(), SALT * (.6 + .4 * PLAST)[..., None] * (1 + .03 * noise(2, 1, 40, 5))[..., None], rusted([.23, .075, .045], 131, 1.3), rusted([.40, .39, .37], 141, 1.6), timber, corr], [thorn(), wb, strip, boards(.14, .1, OXIDE, 151), flatc([.62, .59, .54], 161), flatc([.045, .042, .040], 171), rusted([.52, .49, .43], 181, 1.0), brick(BR * .45, 191)]]
A = np.clip(np.concatenate([np.concatenate(r, 1) for r in rows]), 0, 1); A = A.reshape(4 * C, 2, 8 * C, 2, 3).mean((1, 3)); s = np.where(A <= .0031308, A * 12.92, 1.055 * np.maximum(A, 1e-6) ** (1 / 2.4) - .055)
Image.fromarray((np.clip(s, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/town.webp', quality=86, method=6); print('town', os.path.getsize(f'{OUT}/town.webp') // 1024, 'KB', [round(float(A[y * C:(y + 1) * C, x * C:(x + 1) * C].mean()), 3) for y in range(4) for x in range(8)])
