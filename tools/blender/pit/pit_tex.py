"""Textures of Number One Pit, all made here: beds of salt, the broken face of it, a trodden floor, belt rubber, and the atlas of enamel signs.
/home/user/.toolchain/bpy/bin/python tools/blender/pit/pit_tex.py [salt] [floor] [belt] [signs]
-> public/assets/models/convoy/pit_{band_a,rock_nr,floor_a,floor_nr,belt_a,belt_nr,signs}.webp; rects of the signs in tools/blender/pit/pit_signs.json"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/models/convoy'; what = sys.argv[1:] or ['salt', 'floor', 'belt', 'signs']

def save(name, a, q=84):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def normal(h, k=1.0):
    """Normal map (Y up, x and y only) of a height field in pixels."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.dstack([.5 - .5 * gx / l, .5 - .5 * gy / l])
def field(n, cell, seed, oct=4, stretch=(1, 1)):
    """Tiling noise, 0..1, equalised. stretch: (down, across)."""
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32)
    for i in range(oct): s = cell / 2 ** i; g = nd.gaussian_filter(r.standard_normal((n, n)).astype(np.float32), (max(.6, s * stretch[0]), max(.6, s * stretch[1])), mode='wrap'); o += g / g.std() * .55 ** i
    return (o.ravel().argsort().argsort().reshape(n, n) / (n * n - 1)).astype(np.float32)
def cells(n, count, seed, warp=0):
    """Cells of a tiling pattern: (which, distance to its border in pixels, dx, dy to its seed)."""
    r = np.random.default_rng(seed); p = r.random((count, 2)) * n; Y, X = np.mgrid[0:n, 0:n].astype(np.float32)
    if warp: X = X + (field(n, 40, seed + 1) - .5) * warp; Y = Y + (field(n, 40, seed + 2) - .5) * warp
    q = np.column_stack([X.ravel() % n, Y.ravel() % n]) % n; d, i = cKDTree(p, boxsize=n).query(q, k=2); w = lambda a: (a + n / 2) % n - n / 2
    return i[:, 0].reshape(n, n), ((d[:, 1] - d[:, 0]) * .5).reshape(n, n).astype(np.float32), w(q[:, 0] - p[i[:, 0], 0]).reshape(n, n).astype(np.float32), w(q[:, 1] - p[i[:, 0], 1]).reshape(n, n).astype(np.float32)
def facets(n, count, seed, tilt, warp=10):
    """Broken crystal: every cell a plane of its own slope."""
    i, e, dx, dy = cells(n, count, seed, warp); r = np.random.default_rng(seed + 9); a, b, c = (r.uniform(-1, 1, count).astype(np.float32) for _ in range(3)); s = math.sqrt(n * n / count); return (a[i] * dx + b[i] * dy) * tilt + c[i] * s * tilt * .5, e, i

if 'salt' in what:
    # Beds: 8 m of them, the pattern repeats every 8 m in both directions (the districts step down by multiples of that).
    n = 1024; r = np.random.default_rng(12); W, P, G, D, R = (.86, .85, .82), (.70, .69, .67), (.47, .47, .47), (.23, .225, .22), (.70, .52, .45); y = 0
    order = [(W, 74), (G, 16), (W, 40), (R, 26), (P, 58), (D, 7), (W, 66), (P, 30), (G, 30), (W, 22), (D, 5), (R, 44), (W, 88), (P, 24), (D, 9), (G, 46), (W, 52), (R, 12), (W, 60), (G, 12), (P, 76), (R, 32), (W, 48), (D, 6), (P, 34), (G, 22), (W, 85)]; t = sum(h for _, h in order); line = np.zeros((n, 3), np.float32); line[:] = W
    for c, h in order: a, b = round(y / t * n), round((y + h) / t * n); line[a:b] = np.array(c) * r.uniform(.94, 1.05); y += h
    line = nd.gaussian_filter1d(line, 1.4, axis=0, mode='wrap'); Y, X = np.mgrid[0:n, 0:n].astype(np.float32); fold = (field(n, 120, 3, 3, (1, 1.6)) - .5) * 74 + (field(n, 26, 4, 3, (.8, 1.5)) - .5) * 15 + (field(n, 5, 5, 2) - .5) * 5; yy = (Y + fold) % n
    a = np.dstack([nd.map_coordinates(line[:, k], [yy], order=1, mode='wrap') for k in range(3)]); lum = a.mean(2, keepdims=True); cloud, grain, stain = field(n, 60, 6, 4, (.6, 1.4)), field(n, 1.6, 7, 3), field(n, 34, 8, 4, (2.2, .5)); i, e, _, _ = cells(n, 9000, 21, 6); tone = np.random.default_rng(2).uniform(-1, 1, 9000)[i]
    a = a * (.82 + .26 * cloud + .055 * tone * (.4 + lum[..., 0]) + .10 * (grain - .5))[..., None]; a = a * (1 - .22 * np.clip((stain - .72) * 4, 0, 1)[..., None] * np.array([.55, .85, 1.0])); a = a * (1 - .07 * np.exp(-e / 1.1)[..., None] * (cloud > .5)[..., None]); save('pit_band_a', a, 82)
    # The face of it: 2.5 m. Slabs broken along the bedding, crystals on them, and the shallow grooves a cutting head leaves.
    h1, e1, _ = facets(n, 70, 31, .13, 40); h2, e2, i2 = facets(n, 900, 32, .22, 14); h3, e3, i3 = facets(n, 14000, 33, .30, 4); cut = field(n, 90, 34, 2); w = (field(n, 70, 35, 3) - .5) * 16; groove = np.abs(((Y + w) * 16 / n) % 1 - .5) * 2; groove = groove ** 2.2 * 7 * np.clip((cut - .42) * 5, 0, 1)
    broken = 1 - .75 * np.clip((cut - .42) * 5, 0, 1); h = h1 * broken + h2 * (.35 + .65 * broken) + h3 * .55 + groove + (field(n, 1.4, 36, 2) - .5) * 1.6; h = nd.gaussian_filter(h, .7, mode='wrap'); rr = np.random.default_rng(37).random(14000)[i3]
    rough = np.clip(.66 - .34 * (rr > .80) - .14 * (rr > .5) + .16 * field(n, 24, 38), .16, .95); deep = nd.gaussian_filter(h, 14, mode='wrap') - h; occ = np.clip(1 - .055 * np.clip(deep, 0, 14) - .25 * np.exp(-e1 / 1.6) * broken, .15, 1); save('pit_rock_nr', np.dstack([normal(h, .55), rough, occ]), 84)

if 'floor' in what:
    # Trodden salt: crumbs pressed flat, pans where the wheels go, grit; 3 m.
    n = 1024; pan = field(n, 44, 51, 4); h1, e1, i1 = facets(n, 2600, 52, .10, 10); h2, e2, i2 = facets(n, 30000, 53, .32, 3); size = np.random.default_rng(5).random(30000)[i2]; crumb = np.clip(e2, 0, 3.2) * (size > .55) * (1.1 + size); loose = np.clip((pan - .45) * 3.4, 0, 1)
    h = (h2 * .5 + crumb * 1.5) * (.12 + .88 * loose) + h1 * .6 + pan * 9 + (field(n, 1.3, 54, 2) - .5) * 1.3; h = nd.gaussian_filter(h, .6, mode='wrap'); t = np.random.default_rng(6).uniform(-1, 1, 30000)[i2]; dirt = field(n, 60, 55, 5); g = .57 + .06 * loose + .09 * t * (.4 + loose) - .07 * np.clip((dirt - .5) * 2.2, 0, 1) * (1 - .5 * loose) + .07 * (field(n, 2, 56, 2) - .5)
    pink = np.clip((field(n, 90, 57) - .7) * 3, 0, 1) * .5; a = np.dstack([g * (1 + .05 * pink), g * (.985 - .12 * pink), g * (.955 - .19 * pink)]); save('pit_floor_a', a, 82); save('pit_floor_nr', np.dstack([normal(h, .6), np.clip(.80 - .30 * (1 - loose) * (.4 + .6 * field(n, 12, 58)) - .3 * (size > .93) * loose, .2, .97), np.clip(1 - .05 * np.clip(nd.gaussian_filter(h, 8, mode='wrap') - h, 0, 12), .3, 1)]), 84)

if 'belt' in what:
    # Rubber belt, 1.8 m across (u) and along (v): low chevrons worn off in the middle, a mended splice, salt pressed into it.
    n = 512; Y, X = np.mgrid[0:n, 0:n].astype(np.float32); u = np.abs(X / n - .5) * 2; ch = ((Y / n * 6 + u * 1.2) % 1); rib = np.clip((.16 - np.abs(ch - .5)) * 16, 0, 1) * np.clip((u - .10) * 6, 0, 1) * np.clip((.93 - u) * 20, 0, 1); wear = field(n, 22, 61); rib *= .45 + .55 * wear; h = rib * 5 + (field(n, 1.3, 62, 2) - .5) * 1.4; splice = np.exp(-((Y - n * .5 - (X - n / 2) * .22) / 3.0) ** 2); h += splice * 3
    salt = np.clip((field(n, 5, 63, 5) + .32 * u ** 3 + .20 * (nd.gaussian_filter(rib, 5, mode='wrap') - rib) - .84) * 3.2, 0, 1) * (.35 + .65 * field(n, 1.6, 65, 2)); g = .115 + .06 * wear - .03 * rib + .05 * splice; g = g * (1 - salt) + salt * (.60 + .12 * wear); save('pit_belt_a', np.dstack([g, g * .985, g * .955]), 82); save('pit_belt_nr', np.dstack([normal(h + salt * 1.4 * field(n, 1.5, 64, 2), .7), np.clip(.50 + .22 * wear * (1 - salt) + .36 * salt, 0, 1), np.clip(1 - .3 * (nd.gaussian_filter(rib, 4, mode='wrap') - rib), 0, 1)]), 84)

if 'signs' in what:
    S = 1024; Z = .74; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(4); queue = []
    WHITE, BLACK, BLUE, RED, YEL, CREAM, GREEN = (228, 225, 214), (20, 20, 21), (20, 40, 92), (146, 36, 24), (222, 158, 34), (216, 206, 180), (28, 62, 48); NZ = [field(S, c, 70 + c, 4) for c in (3, 12, 40)]
    def noise(k, h, w): oy, ox = random.randrange(S), random.randrange(S); return np.roll(NZ[k], (oy, ox), (0, 1))[:h, :w]
    def fit(d, s, f, w, h):
        z = int(h * 1.4)
        while z > 7:
            q = font(f, z); b = d.textbbox((0, 0), s, font=q)
            if b[2] - b[0] <= w and b[3] - b[1] <= h: break
            z -= 1
        return q
    def text(d, s, q, x, y, fill): b = d.textbbox((0, 0), s, font=q); d.text((x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), s, font=q, fill=fill)
    def worn(a, chips):
        h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); c = np.clip((noise(1, h, w) - (1 - chips - .22 * np.exp(-rim / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([64, 38, 24]) * c * (.6 + .8 * noise(0, h, w)[..., None]); salt = np.clip((noise(2, h, w) + .25 * yy / h - .92) * 5, 0, 1)[..., None] * .5; a[..., :3] = a[..., :3] * (1 - salt) + 205 * salt; a[..., :3] *= (.86 + .2 * noise(2, h, w))[..., None]; return a
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.03):
        k = 2; w, h = int(w * Z), int(h * Z); im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .06, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .04, outline=(*fg, 255), width=max(3, int(pad * .22))); y = pad
        if head: hh = h * k * .27; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .58), w * k / 2, (hh + pad * .8) / 2, (*(BLACK if head[0] == YEL else WHITE), 255)); y = hh + pad * .5
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - 2.8 * pad, b * .64), w * k / 2, y + b / 2, (*fg, 255)); y += b
        queue.append((name, worn(np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(), chips)))
    def paint(name, s, w, h, col, f='st'):
        """Letters painted straight on the rock: brush edges, half of it gone."""
        k = 2; w, h = int(w * Z), int(h * Z); im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); text(d, s, fit(d, s, f, w * k * .94, h * k * .84), w * k / 2, h * k / 2, 255); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; gone = np.clip((noise(0, h, w) * .55 + noise(1, h, w) * .45 - .60) * 5, 0, 1) * .85; queue.append((name, np.dstack([np.broadcast_to(np.array(col, np.float32), (h, w, 3)) * (.8 + .3 * noise(1, h, w))[..., None], a * (1 - gone) * 235])))
    plate('landing', 420, 120, BLUE, WHITE, ['NUMBER ONE PIT', 'LANDING'], [1, .7]); plate('beltroad', 420, 120, BLUE, WHITE, ['BELT ROAD']); plate('rooms', 420, 120, BLUE, WHITE, ['OLD ROOMS', 'WORKED OUT'], [1, .55]); plate('face', 420, 120, BLUE, WHITE, ['THE FACE'])
    plate('lamproom', 330, 100, WHITE, BLACK, ['LAMP ROOM']); plate('store', 330, 100, WHITE, BLACK, ['STORE']); plate('tally', 240, 170, WHITE, BLACK, ['NO LAMP', 'NO SHIFT'], None, (RED, 'TAKE ONE'))
    plate('bells', 300, 400, CREAM, BLACK, ['1   STOP', '2   LOWER', '3   RAISE', '2 + 2   LOWER, LOWER', '3 + 3   MEN'], None, (BLACK, 'SHAFT SIGNALS')); plate('cage', 300, 170, WHITE, BLACK, ['8 PERSONS', 'OR 20 CWT'], None, (YEL, 'CAGE'))
    plate('prop', 300, 170, YEL, BLACK, ['THIS PROP', 'HOLDS THE ROOF']); plate('roof', 300, 170, WHITE, BLACK, ['DO NOT STAND', 'UNDER THE ROOF'], None, (RED, 'DANGER')); plate('ride', 300, 170, WHITE, BLACK, ['PERSONS MUST NOT', 'RIDE THE BELT'], None, (RED, 'FORBIDDEN')); plate('airdoor', 300, 120, YEL, BLACK, ['AIR DOOR', 'KEEP SHUT']); plate('breaker', 300, 170, WHITE, BLACK, ['BREAKER', 'KEEP HANDS CLEAR'], [1.2, 1], (RED, 'DANGER')); plate('quota', 420, 170, GREEN, CREAM, ['TONNAGE THIS SHIFT', 'MORE'], [1, 1.5]); plate('days', 300, 170, WHITE, BLACK, ['DAYS SINCE LAST FALL', '0'], [.8, 1.6]); plate('main', 200, 90, RED, WHITE, ['LIGHTING']); plate('switch', 200, 90, YEL, BLACK, ['BELT']); plate('wire', 260, 110, WHITE, BLACK, ['BELL WIRE', 'ONE STROKE = STOP'], [1, .7])
    paint('p_out', 'OUT', 260, 110, (222, 216, 200)); paint('p_1', '1', 90, 140, (222, 216, 200)); paint('p_2', '2', 90, 140, (222, 216, 200)); paint('p_3', '3', 90, 140, (222, 216, 200)); paint('p_leave', 'LEAVE THIS PILLAR', 520, 90, (170, 46, 28)); paint('p_robbed', 'ROBBED', 330, 100, (170, 46, 28)); paint('p_no', 'NO FURTHER', 420, 100, (170, 46, 28)); paint('p_arrow', '>>', 160, 110, (222, 216, 200), 'bold')
    queue.sort(key=lambda q: (-q[1].shape[0], -q[1].shape[1])); atlas = np.zeros((S, S, 4), np.float32); y = 0; rects = {}; shelves = []
    for n, a in queue:
        h, w = a.shape[:2]; g = next((s for s in shelves if s[1] >= h and s[2] + w <= S), None)
        if not g: assert y + h <= S, f'atlas full at {n}'; g = [y, h, 0]; shelves.append(g); y += h + 4
        atlas[g[0]:g[0] + h, g[2]:g[2] + w] = a; rects[n] = [g[2], g[0], w, h]; g[2] += w + 4
    a = atlas[..., 3:] / 255; c = atlas[..., :3] * a; bl, bw = np.dstack([nd.gaussian_filter(c[..., i], 6) for i in range(3)]), nd.gaussian_filter(a[..., 0], 6)[..., None]; rgb = np.where(a > .02, atlas[..., :3], np.where(bw > 1e-4, bl / np.maximum(bw, 1e-4), 128))
    Image.fromarray(np.dstack([rgb, atlas[..., 3]]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/pit_signs.webp', quality=86, method=6, exact=True); json.dump(dict(size=S, rects=rects), open(f'{HERE}/pit_signs.json', 'w')); print('signs', len(rects), f'{y}/{S}', os.path.getsize(f'{OUT}/pit_signs.webp') // 1024, 'KB')
