"""Textures of the Cut: ashlar and quay flags laid here out of scanned rock, mud (Poly Haven, CC0), and the atlas of enamel, stencils, chalk and depth marks.
/home/user/.toolchain/bpy/bin/python tools/blender/cut/cut_tex.py [stone] [mud] [signs]
-> public/assets/textures/cut_{ashlar,flag,mud}_{a,nr}.webp, cut_signs.webp; rects of the signs in tools/blender/cut/cut_signs.json
nr: normal x, y, roughness, occlusion. The paint colour of the material decides the tone: the albedo here lies round .6."""
import json, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/textures'; sys.path.insert(0, f'{ROOT}/tools/textures')
what = sys.argv[1:] or ['stone', 'mud', 'signs']; lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)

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
def flatten(a, size): return a - nd.gaussian_filter(a, size, mode='wrap') + a.mean()

if 'stone' in what:
    from ph_fetch import tex
    def rock(asset, s=1024):
        t = tex(asset, '1k'); d = np.asarray(Image.open(t['Diffuse']).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255; h = np.asarray(Image.open(t['Displacement']).convert('F').resize((s, s), Image.LANCZOS), np.float32); h = (h - h.min()) / max(h.max() - h.min(), 1e-6)
        l = lum(d); d = d * .35 + l[..., None] * .65; d = np.dstack([flatten(d[..., i], 90) for i in range(3)]); return d / d.mean(), flatten(h, 60) - h.mean()
    A, B = rock('worn_rock_natural_01'), rock('sandstone_cracks')
    def lay(name, metres, rows, widths, seed, joint=.007, soft=.012, tooth=1.0, n=1024):
        """Blocks in courses that tile: every one cut from its own piece of rock, tooled margins, corners worn round, joints packed with salt."""
        r = np.random.default_rng(seed); m = n / metres; Y, X = np.mgrid[0:n, 0:n].astype(np.float32); alb = np.zeros((n, n, 3), np.float32); H = np.zeros((n, n), np.float32); D = np.zeros((n, n), np.float32); tone = np.zeros((n, n), np.float32); y = 0.0; wob = (field(n, 22, seed + 1, 4) - .5) * .010 * m
        rows = np.array(rows, np.float32); rows *= metres / rows.sum()
        for hgt in rows:
            w = []
            while sum(w) < metres - widths[0] * .6: w.append(r.uniform(*widths))
            w = np.array(w) * metres / sum(w); x = r.uniform(0, 1.0)
            for wid in w:
                cx, cy = (x + wid / 2) * m, (y + hgt / 2) * m; dx, dy = (X - cx + n / 2) % n - n / 2, (Y - cy + n / 2) % n - n / 2; ex, ey = wid * m / 2 - np.abs(dx), hgt * m / 2 - np.abs(dy); k = (ex >= -.5) & (ey >= -.5)
                corner = np.hypot(np.clip(.05 * m - ex, 0, None), np.clip(.05 * m - ey, 0, None)); d = np.minimum(np.minimum(ex, ey) + wob, .05 * m - corner + wob * .5)
                P = A if r.random() < .6 else B; ox, oy = r.integers(0, n, 2); f = -1 if r.random() < .5 else 1; tx = (dx.astype(int) * f + ox) % n; ty = (dy.astype(int) + oy) % n; t = r.normal(0, .055); warm = r.normal(0, .012)
                tilt = dx / (wid * m) * r.normal(0, 1.8) + dy / (hgt * m) * r.normal(0, 1.8); alb[k] = (P[0][ty, tx] * (1 + t) * np.array([1 + warm, 1, 1 - warm], np.float32))[k]; H[k] = (P[1][ty, tx] * 30 * tooth + tilt)[k]; D[k] = d[k]; tone[k] = r.random(); x += wid
            y += hgt
        J, W = joint * m, soft * m; body = np.clip((D - J) / W, 0, 1); body = body * body * (3 - 2 * body); margin = np.exp(-((D - J - W * 2.6) / (W * 1.1)) ** 2) * .5; pack = field(n, 9, seed + 2, 4); h = body * (7 + H) + (1 - body) * pack * 3.0 - margin
        dirt = field(n, 50, seed + 3, 5); g = .60 * alb * (.90 + .20 * dirt)[..., None]; salt = np.array([.70, .69, .67]) * (.42 + .62 * nd.gaussian_filter(pack, 2, mode='wrap'))[..., None]; k = (1 - body)[..., None] * .9; g = g * (1 - k) + salt * k; shade = np.exp(-np.clip(D - J * .4, 0, None) / (W * .8)) * body; g *= 1 - .30 * shade[..., None]
        save(f'cut_{name}_a', g, 86); save(f'cut_{name}_nr', np.dstack([normal(nd.gaussian_filter(h, .7, mode='wrap'), .75), np.clip(.70 + .16 * (dirt - .5) + .10 * (tone - .5) + .12 * (1 - body), .1, 1), np.clip(1 - .45 * (1 - body) - .25 * shade, .3, 1)]), 87)
    lay('ashlar', 3.6, [1.05, .95, 1.1, .9, 1, 1.08, .92, 1], (.62, 1.25), 5)
    lay('flag', 4.0, [1, 1.25, .85, 1.1, .9, 1.2, .8], (.65, 1.45), 11, joint=.009, soft=.016, tooth=.7)

if 'mud' in what:
    from ph_fetch import tex
    n = 512; t = tex('brown_mud_03', '1k'); rd = lambda p: np.asarray(Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS), np.float32) / 255; d, nr, arm = (rd(t[k]) for k in ('Diffuse', 'nor_gl', 'arm')); l = lum(d)[..., None]; d = d * .6 + l * .4; d = np.dstack([flatten(d[..., i], 65) for i in range(3)]); d = (d / d.mean() - 1) * .75 + 1
    save('cut_mud_a', d * .58, 84); save('cut_mud_nr', np.dstack([nr[..., 0], nr[..., 1], np.clip(arm[..., 1], 0, 1), arm[..., 0]]), 86)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(4); queue = []
    WHITE, INK, BLUE, GREEN, AMB, IVORY, RED, PAPER = (230, 229, 220), (20, 23, 26), (20, 42, 84), (18, 66, 54), (222, 152, 34), (216, 211, 192), (140, 30, 22), (222, 216, 196); NZ = [field(1024, c, 70 + c, 4) for c in (3, 12, 40)]
    def noise(k, h, w): oy, ox = random.randrange(1024), random.randrange(1024); a = np.roll(NZ[k], (oy, ox), (0, 1)); return np.tile(a, (1 + h // 1024, 1 + w // 1024))[:h, :w]
    def fit(d, s, f, w, h):
        z = int(h * 1.45)
        while z > 7:
            q = font(f, z); b = d.textbbox((0, 0), s, font=q)
            if b[2] - b[0] <= w and b[3] - b[1] <= h: break
            z -= 1
        return q
    def text(d, s, q, x, y, fill): b = d.textbbox((0, 0), s, font=q); d.text((x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), s, font=q, fill=fill)
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.02):
        """Company enamel: framed, chipped to rust at the rim."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - 2.8 * pad, b * .68), w * k / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); c = np.clip((noise(1, h, w) - (1 - chips - .2 * np.exp(-rim / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([72, 38, 24]) * c; a[..., :3] *= (.86 + .17 * noise(2, h, w))[..., None]; queue.append((name, a))
    def paint(name, s, w, h, col, f='st', worn=.55, chalk=False):
        """Stencilled, or written with the side of a stick of chalk."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); L = s if isinstance(s, list) else [s]; b = h * k / len(L)
        for i, t in enumerate(L): text(d, t, fit(d, t, f, w * k * .94, b * .80), w * k / 2, b * (i + .5), 255)
        if chalk:
            im = im.rotate(random.uniform(-3, 3), Image.BICUBIC); a = np.asarray(im, np.float32) / 255; yy, xx = np.mgrid[0:h * k, 0:w * k].astype(np.float32); q = field(1024, 30, random.randrange(999), 2); a = nd.map_coordinates(a, [yy + (q[:h * k, :w * k] - .5) * 9, xx + (q.T[:h * k, :w * k] - .5) * 9], order=1); im = Image.fromarray((a * 255).astype(np.uint8))
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; gone = np.clip((noise(0, h, w) * (.75 if chalk else .5) + noise(1, h, w) * (.25 if chalk else .5) - (.45 if chalk else .74)) * (3 if chalk else 5), 0, 1) * (.8 if chalk else worn); queue.append((name, np.dstack([np.broadcast_to(np.array(col, np.float32), (h, w, 3)) * (.88 + .18 * noise(1, h, w))[..., None], a * (1 - gone) * 240])))
    def tag(name, no):
        """The Receiver's label: pasted on everything that can be carried."""
        w, h = 150, 200; im = Image.new('RGBA', (w * 2, h * 2), (*PAPER, 255)); d = ImageDraw.Draw(im); d.rectangle([0, 0, w * 2, 74], fill=(*GREEN, 255)); text(d, 'IN RECEIVERSHIP', fit(d, 'IN RECEIVERSHIP', 'bold', w * 1.8, 34), w, 37, (*WHITE, 255)); text(d, 'LOT', font('bold', 66), w, 118, (*INK, 255)); text(d, no, fit(d, no, 'bold', w * 1.7, 100), w, 226, (*INK, 255)); d.line([24, 312, w * 2 - 24, 312], fill=(*INK, 255), width=3); text(d, 'NOT TO BE REMOVED', font('semi', 32), w, 340, (*INK, 255)); text(d, 'BEFORE THE SALE', font('semi', 32), w, 374, (*INK, 255))
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); a[..., :3] *= (.78 + .24 * noise(1, h, w))[..., None]; a[..., 3] *= np.clip((rim + noise(1, h, w) * 7 - 2.5) / 1.5, 0, 1); queue.append((name, a))
    def scale(name):
        """Five metres of depth board from the bed up: black and white every decimetre, a red line and a figure at every metre, an amber edge as far up as one can still wade."""
        w, h = 104, 1660; k = 2; im = Image.new('RGBA', (w * k, h * k), (*WHITE, 255)); d = ImageDraw.Draw(im); M = h * k / 5.0
        for i in range(50):
            y1 = h * k - i * M / 10
            if i % 2 == 0: d.rectangle([0, y1 - M / 10, w * k * .34, y1], fill=(*INK, 255))
            if i % 10 == 0 and i: d.rectangle([0, y1 - 7, w * k, y1 + 7], fill=(*RED, 255))
        for i in range(1, 5): text(d, str(i), font('bold', 190), w * k * .62, h * k - i * M - 88, (*INK, 255))
        d.rectangle([w * k * .88, h * k - 1.3 * M, w * k, h * k], fill=(*AMB, 255)); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); a[..., :3] *= (.80 + .22 * noise(1, h, w))[..., None]; c = np.clip((noise(0, h, w) * .5 + noise(1, h, w) * .5 - .78) * 9, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([70, 58, 46]) * c; queue.append((name, a))
    scale('depth')
    for n_, t, u in (('sec_wharf', 'BASIN NINE', 'THE WHARF'), ('sec_flight', 'THE FLIGHT', 'LOCKS 8  7  6'), ('sec_dock', 'GRAVING DOCK', 'AND PUMP HOUSE'), ('sec_harbour', 'BASIN ONE', 'TO THE SEA')): plate(n_, 440, 140, BLUE, WHITE, [t, u], [1, .62])
    for i in (9, 8, 7, 6): plate(f'lock_{i}', 150, 170, BLUE, WHITE, ['LOCK', str(i)], [.42, 1])
    plate('company', 560, 110, GREEN, IVORY, ['MERIDIAN SALT COMPANY', 'CANAL DEPARTMENT'], [1, .6]); plate('race', 330, 170, IVORY, INK, ['STAND CLEAR', 'OF THE RACE'], None, (RED, 'PADDLES')); plate('gates', 330, 170, IVORY, INK, ['NO CROSSING BY', 'THE GATES AT LOW WATER'], None, (RED, 'KEEPER')); plate('deep', 330, 170, IVORY, INK, ['DEEP WATER', 'USE THE LADDERS'], None, (RED, 'DANGER')); plate('toll', 330, 200, BLUE, WHITE, ['SALT   OUT   FREE', 'ANYTHING ELSE   ASK', 'PEOPLE   BY WEIGHT'], None, (INK, 'TOLLS')); plate('pumps', 440, 130, BLUE, WHITE, ['BACK PUMPS', 'THIS WAY UP ONLY'], [1, .6]); plate('keeper', 260, 90, GREEN, IVORY, ['LOCK KEEPER']); plate('hands', 330, 170, IVORY, INK, ['KEEP HANDS OUT', 'OF OTHER PEOPLES WORK'], None, (BLUE, 'NOTICE'))
    plate('order', 300, 380, PAPER, INK, ['THE MERIDIAN SALT CO.', 'IS IN RECEIVERSHIP', 'EVERYTHING HERE', 'IS FOR SALE', 'EXCEPT THE DEBTS'], [.7, 1, .8, 1, .8], (GREEN, 'BY ORDER'), chips=0)
    LOTS = ('114', '115', '116', '121', '127', '133', '140', '152', '168', '199'); [tag(f'tag_{t}', t) for t in LOTS]; [paint(f'lot_{t}', f'LOT {t}', 250, 84, (226, 224, 214), chalk=i % 2 == 0, f='bold') for i, t in enumerate(LOTS)]
    for n_, t, w, h in (('chalk_sold', 'SOLD', 200, 90), ('chalk_nosale', 'NOT FOR SALE', 320, 80), ('chalk_tally', 'IIII IIII III', 260, 70), ('chalk_supper', ['BACK FOR', 'SUPPER'], 230, 130)): paint(n_, t, w, h, (228, 226, 218), 'bold', chalk=True)
    paint('race_floor', ['RACE', 'KEEP OUT'], 420, 230, (232, 230, 220), worn=.7); paint('clear', 'KEEP CLEAR', 470, 90, (232, 230, 220), worn=.7); paint('hulk', 'PATIENCE', 620, 110, (226, 222, 208), 'bold', worn=.6); paint('hulk_port', ['BASIN NINE', 'No 7'], 300, 130, (226, 222, 208), 'bold', worn=.6); paint('salt_co', 'MERIDIAN SALT', 480, 70, (30, 30, 30), worn=.6); paint('sea', 'TO THE SEA', 520, 100, (232, 230, 220), worn=.6); paint('mind', 'MIND YOUR HEAD', 420, 70, (30, 30, 30), worn=.5)
    for i in range(1, 5): paint(f'no_{i}', str(i), 120, 160, (232, 230, 220), worn=.5)
    queue.sort(key=lambda q: -q[1].shape[0]); atlas = np.zeros((S, S, 4), np.float32); rects = {}; P = 6; x = 110; y = row = 0; atlas[0:1660, 0:104] = queue[0][1]; rects['depth'] = [0, 0, 104, 1660]   # the board stands at the left edge, the rest in rows beside it
    for name, a in queue[1:]:
        h, w = a.shape[:2]
        if x + w + P > S: x = 110; y += row + P; row = 0
        assert y + h <= S, 'atlas is full'
        atlas[y:y + h, x:x + w] = a; rects[name] = [x, y, w, h]; x += w + P; row = max(row, h)
    print('atlas used to', y + row); al = atlas[..., 3] > 8; idx = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); atlas[..., :3] = atlas[idx[0], idx[1], :3]; save('cut_signs', atlas / 255, 88); json.dump(dict(size=S, rects=rects), open(f'{HERE}/cut_signs.json', 'w'))
