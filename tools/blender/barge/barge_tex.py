"""Lettering of the barges and of breakfast, all made here: lot numbers in chalk, names in signwriter's cream, draught marks, the board outside the canteen.
/home/user/.toolchain/bpy/bin/python tools/blender/barge/barge_tex.py   ->  public/assets/models/convoy/barge_signs.webp, tools/blender/barge/barge_signs.json
Lots and names lie on a grid (`grid`: first cell, columns, pitch), so that src/convoy/bargeart.js gives every float its own by moving uv."""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = f'{HERE}/../../../public/assets/models/convoy/barge_signs.webp'; F = '/home/user/.toolchain/fonts'; S = 1024; K = 3
FONT = dict(st=f'{F}/SairaStencilOne-Regular.ttf', bold=f'{F}/BarlowCondensed-Bold.ttf', semi=f'{F}/BarlowCondensed-SemiBold.ttf', mono=f'{F}/ShareTechMono-Regular.ttf')
r = np.random.default_rng(8); A = np.zeros((S, S, 4), np.float32); rects = {}
def noise(c, h, w): g = nd.gaussian_filter(r.standard_normal((h, w)).astype(np.float32), c); g = g.ravel().argsort().argsort().reshape(h, w) / (h * w - 1); return g.astype(np.float32)
def font(f, z): return ImageFont.truetype(FONT[f], int(z))
def fit(s, f, w, h):
    z = int(h * 1.6)
    while z > 8:
        b = font(f, z).getbbox(s)
        if b[2] - b[0] <= w and b[3] - b[1] <= h: break
        z -= 1
    return font(f, z)
def letters(lines, w, h, f='bold', sizes=None, pad=.04):
    im = Image.new('L', (w * K, h * K), 0); d = ImageDraw.Draw(im); sz = sizes or [1] * len(lines); y = h * K * pad; H = h * K * (1 - 2 * pad)
    for s, q in zip(lines, sz): b = H * q / sum(sz); n = fit(s, f, w * K * (1 - 2 * pad), b * .78); t = n.getbbox(s); d.text((w * K / 2 - (t[0] + t[2]) / 2, y + b / 2 - (t[1] + t[3]) / 2), s, font=n, fill=255); y += b
    return np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255
def put(name, x, y, rgb, a): h, w = a.shape; assert x + w <= S and y + h <= S, name; A[y:y + h, x:x + w, :3] = rgb; A[y:y + h, x:x + w, 3] = a * 255; rects[name] = [x, y, w, h]
def flat(c, h, w): return np.broadcast_to(np.array(c, np.float32), (h, w, 3))
def chalk(name, lines, x, y, w, h, f='st', sizes=None, col=(236, 234, 224)):
    """Drawn with the side of the chalk on tarred wood: it takes on the grain only."""
    a = letters(lines, w, h, f, sizes); a = nd.map_coordinates(a, np.mgrid[0:h, 0:w] + (nd.gaussian_filter(r.standard_normal((2, h, w)), (0, 7, 7)) * 7), order=1); grain = noise((.7, 5), h, w) * .6 + noise(.8, h, w) * .4; put(name, x, y, flat(col, h, w), np.clip(a * (.35 + 1.15 * grain), 0, 1) * .95 + np.clip(nd.gaussian_filter(a, 5) * .16 * grain, 0, 1) * (1 - a))
def paint(name, lines, x, y, w, h, f='bold', col=(214, 200, 164), shade=(104, 40, 26), sizes=None, worn=.7):
    a = letters(lines, w, h, f, sizes, .10); sh = np.roll(np.roll(a, 2, 0), 2, 1); gone = np.clip((noise((1, 4), h, w) * .6 + noise(5, h, w) * .4 - .70) * 6, 0, 1) * worn; c = flat(shade, h, w) * (1 - a[..., None]) + flat(col, h, w) * (.86 + .2 * noise(3, h, w))[..., None] * a[..., None]; put(name, x, y, c, np.maximum(a, sh * .9) * (1 - gone))
def board(name, lines, x, y, w, h, sizes, bg=(30, 33, 32), frame=(108, 76, 46)):
    a = letters(lines, w, h, 'semi', sizes, .09); g = noise(1, h, w); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) < 7; c = flat(bg, h, w) * (.8 + .4 * noise(14, h, w))[..., None]; k = np.clip(a * (.55 + .7 * g), 0, 1)[..., None]; c = c * (1 - k) + np.array([232, 230, 218]) * k; c = np.where(rim[..., None], np.array(frame) * (.8 + .4 * noise((9, 1), h, w))[..., None], c); put(name, x, y, c, np.ones((h, w), np.float32))
def enamel(name, lines, x, y, w, h, bg, fg, sizes=None):
    a = letters(lines, w, h, 'bold', sizes, .12)[..., None]; yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); line = ((rim > 4) & (rim < 7))[..., None]; c = flat(bg, h, w) * (1 - a) + np.array(fg) * a; c = np.where(line, np.array(fg), c); q = np.clip((noise(1.2, h, w) - (1 - .01 - .2 * np.exp(-rim / 4))) / .03, 0, 1)[..., None]; put(name, x, y, c * (1 - q) + np.array([70, 44, 30]) * q, np.ones((h, w), np.float32))
LOTS = 12; NAMES = ['PRUDENCE', 'FORBEARANCE', 'NET WORTH', 'PETTY CASH', 'SMALL CHANGE', 'SUNDRIES', 'GOODWILL', 'ACCRUED']
for i in range(LOTS): chalk(f'lot_{i}', [f'LOT {118 + i}'], 4 + (i % 4) * 256, 4 + (i // 4) * 96, 244, 84)
for i, n in enumerate(NAMES): paint(f'name_{i}', [n], 4 + (i % 2) * 512, 296 + (i // 2) * 88, 500, 76)
paint('number', ['MERIDIAN SALT Co.', 'BASIN NINE'], 4, 652, 500, 96, col=(200, 192, 168), shade=(20, 20, 20), sizes=[1, .8])
paint('draught', list('654321'), 516, 652, 44, 256, 'bold', (226, 222, 210), (20, 20, 20), worn=.4)
board('menu', ['BREAKFAST', 'EGGS  4d', 'COFFEE  1d', 'BREAD  1d', 'NO SALT'], 572, 652, 210, 290, [1.15, 1, 1, 1, 1])
enamel('open', ['OPEN'], 794, 652, 220, 84, (203, 196, 176), (128, 38, 26)); enamel('wharf', ['BASIN NINE', 'SALT WHARF'], 4, 760, 330, 120, (32, 50, 62), (222, 216, 200), [1, .8]); chalk('withdrawn', ['WITHDRAWN'], 794, 748, 220, 60); chalk('laid', ['TABLE TAKEN'], 794, 816, 220, 60)
Image.fromarray(np.clip(A + .5, 0, 255).astype(np.uint8)).save(OUT, quality=86, method=6, exact=True)
json.dump(dict(size=S, rects=rects, grid=dict(lot=[4, 4, 4, 256, 96, LOTS], name=[4, 296, 2, 512, 88, len(NAMES)])), open(f'{HERE}/barge_signs.json', 'w')); print(os.path.getsize(OUT) // 1024, 'KB')
