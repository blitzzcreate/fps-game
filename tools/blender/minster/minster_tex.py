"""Textures of the minster, all laid here from noise: granite in courses and in flags, lancets of leaded glass, and the atlas of brass, enamel, epitaphs and notices.
/home/user/.toolchain/bpy/bin/python tools/blender/minster/minster_tex.py [granite] [flag] [glass] [signs]
-> public/assets/textures/minster_{granite,flag}_{a,nr}.webp, minster_glass.webp, minster_signs.webp; rects of the signs in tools/blender/minster/minster_signs.json
nr: normal x, y, roughness, occlusion. Albedo lies round .6: the paint of the material decides the tone (src/convoy/minstermat.js). minster_glass: four lancets side by side, colour of the light that comes through; its lead is black."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); what = sys.argv[1:] or ['granite', 'flag', 'glass', 'signs']
sys.path[:0] = [f'{HERE}/../works', f'{HERE}/../cut']; sys.argv = ['works_tex', 'nothing']; from works_tex import N, X, Y, cells, field, normal, save, smooth   # its helpers, none of its pictures

def grains(seed):
    """Granite seen from a metre away: pale felspar, grey quartz, black mica, each a few millimetres."""
    d, i, _ = cells(78000, seed); r = np.random.default_rng(seed + 1); t = r.random(78000)[i].astype(np.float32); big = field(N, 30, seed + 2, 4); edge = smooth(.1, 1.6, d[..., 1] - d[..., 0])
    g = np.where(t < .20, .38, np.where(t < .62, .60, np.where(t < .9, .74, .96))) * (.88 + .24 * big); return g * (.92 + .08 * edge), t, big
def blocks(rows, cols, seed, bond=.5, joint=2.2, soft=4.5):
    """Where one is in its block: distance to the joint in pixels, and three numbers of the block's own."""
    h, r = N / rows, np.random.default_rng(seed); row = np.floor(Y / h).astype(int) % rows; w = N / cols; x = (X + (row % 2) * w * bond + r.uniform(-.12, .12, rows)[row] * w) % N; col = np.floor(x / w).astype(int) % cols; fx, fy = x - col * w, Y - row * h; wob = (field(N, 11, seed + 3, 3) - .5) * 3.2
    ex, ey = np.minimum(fx, w - fx), np.minimum(fy, h - fy); c = np.hypot(np.clip(12 - ex, 0, None), np.clip(12 - ey, 0, None)); e = np.minimum(np.minimum(ex, ey), 12 - c) + wob; pick = lambda: r.random((rows, cols))[row, col].astype(np.float32); return e, smooth(joint, joint + soft, e), pick(), pick(), pick(), fx / w - .5, fy / h - .5

if 'granite' in what:   # 3.6 m: eight courses of blocks .9 long, rock faced inside a drafted margin
    G, t, big = grains(31); e, body, a, b, c, u, v = blocks(8, 4, 5); fine, mid, rough = field(N, 3, 6, 3), field(N, 20, 7, 4), field(N, 44, 8, 5); face = smooth(9, 22, e); pick_ = np.abs(np.sin((X * .5 + Y * .86) * .21 + 3 * mid)) * .5 + .5 * fine
    H = body * 9 + face * (4.5 * (.4 + .8 * a) + 9 * (rough - .4) * (.5 + .8 * b)) + (1 - face) * body * pick_ * 1.4 + 1.3 * fine + (t < .2) * -.5 + 3 * (u * (b - .5) + v * (c - .5)) * body; A = .60 * G / G.mean() * (.80 + .36 * a) * (.86 + .26 * mid) * (.86 + .14 * face); A = A * body + .30 * (.7 + .5 * fine) * (1 - body); A3 = A[..., None] * np.stack([1.0 + .05 * (c - .5), np.ones_like(A), 1.02 - .06 * (c - .5)], -1)
    save('minster_granite_a', A3, 84); save('minster_granite_nr', np.dstack([normal(nd.gaussian_filter(H, .8, mode='wrap'), .50), np.clip(.66 + .16 * fine - .10 * (t > .9) + .14 * (1 - body), 0, 1), 1 - .55 * (1 - body) - .12 * (1 - face)]), 84)
if 'flag' in what:   # 3.6 m: flags 1.2 x .9, honed by sixty years of feet, hollow in the middle
    G, t, big = grains(47); e, body, a, b, c, u, v = blocks(4, 3, 15, joint=1.8, soft=3.2); fine, mid = field(N, 2.6, 16, 3), field(N, 26, 17, 4); chip = smooth(.92, .98, field(N, 12, 18, 3)) * np.exp(-np.clip(e, 0, None) / 10); hollow = 1 - 4 * (u * u + v * v) * .5
    H = body * (7 + 2.2 * a) - 2.6 * hollow * body + 1.4 * mid + .5 * fine - 5 * chip + 5 * (u * (b - .5) + v * (c - .5)) * body; A = .60 * G / G.mean() * (.78 + .40 * a) * (.90 + .20 * mid); A = A * body + .28 * (.7 + .5 * fine) * (1 - body); A *= 1 + .3 * chip; A3 = A[..., None] * np.stack([1.0 + .05 * (c - .5), np.ones_like(A), 1.02 - .06 * (c - .5)], -1)
    save('minster_flag_a', A3, 84); save('minster_flag_nr', np.dstack([normal(nd.gaussian_filter(H, .7, mode='wrap'), .5), np.clip(.50 + .22 * fine + .10 * mid + .2 * (1 - body), 0, 1), 1 - .5 * (1 - body)]), 84)

if 'glass' in what:   # four lancets of 256 x 1024 px, drawn four times as large: quarries of old grey glass, borders and medallions in amber
    k = 3; W, Hh = 256 * k, 1024 * k; r = random.Random(11); out = np.zeros((1024, 1024, 3), np.float32); lead = (6, 6, 7); L = 5 * k // 2 + 2
    GREY = [(160, 156, 144), (176, 172, 158), (138, 136, 128), (194, 188, 170), (148, 145, 134), (122, 120, 114)]; AMB = [(236, 150, 38), (214, 118, 20), (248, 184, 78), (186, 92, 14), (240, 168, 58)]; PALE = [(222, 214, 190), (206, 200, 180)]
    g = lambda: r.choice(GREY); a = lambda: r.choice(AMB)
    for n in range(4):
        im = Image.new('RGB', (W, Hh), lead); d = ImageDraw.Draw(im); qw, qh = W / 6, W / 6 * 1.45
        for j in range(-1, int(Hh / qh) * 2 + 3):   # the ground: quarries set on their points
            for i in range(-1, 8): x, y = (i + .5 * (j % 2)) * qw, j * qh / 2; c = g() if r.random() < .94 else r.choice(PALE); d.polygon([(x, y - qh / 2), (x + qw / 2, y), (x, y + qh / 2), (x - qw / 2, y)], fill=c, outline=lead, width=L)
        b = W * .085; m = round((Hh - 2 * b) / (b * 2.1))
        for s in (0, W - b):   # borders: amber and grey by turns
            for i in range(m): y = b + (Hh - 2 * b) * i / m; d.rectangle([s, y, s + b, y + (Hh - 2 * b) / m], fill=a() if i % 3 else g(), outline=lead, width=L)
        for y in (0, Hh - b): d.rectangle([0, y, W, y + b], fill=a(), outline=lead, width=L)
        def ring(cx, cy, R, parts, f, r0=0):
            for i in range(parts): t0, t1 = math.tau * i / parts, math.tau * (i + 1) / parts; P = [(cx + math.cos(t0 + (t1 - t0) * q / 8) * R, cy + math.sin(t0 + (t1 - t0) * q / 8) * R) for q in range(9)] + ([(cx + math.cos(t1 - (t1 - t0) * q / 8) * r0, cy + math.sin(t1 - (t1 - t0) * q / 8) * r0) for q in range(9)] if r0 else [(cx, cy)]); d.polygon(P, fill=f(i), outline=lead, width=L)
        for q in range(3):   # medallions, one above the other: what the company thought worth a window
            cx, cy, R = W / 2, Hh * (.22 + .28 * q), W * .33; ring(cx, cy, R, 16, lambda i: a() if i % 2 else r.choice(PALE), R * .78); ring(cx, cy, R * .78, 12, lambda i: g()); what_ = (n + q) % 4; e = R * .5; am = a(); pl = r.choice(PALE)
            if what_ == 0: d.polygon([(cx - e, cy + e * .6), (cx - e, cy - e * .5), (cx - e * .5, cy), (cx, cy - e * .8), (cx + e * .5, cy), (cx + e, cy - e * .5), (cx + e, cy + e * .6)], fill=am, outline=lead, width=L); d.line([cx - e, cy + e * .25, cx + e, cy + e * .25], fill=lead, width=L)   # a crown
            elif what_ == 1: ring(cx, cy, e * .95, 8, lambda i: a(), e * .55); ring(cx, cy, e * .55, 1, lambda i: pl); d.line([cx, cy - e * .3, cx, cy + e * .3], fill=lead, width=L * 2)   # a penny
            elif what_ == 2: [d.polygon([(cx + s * e * .5 - e * .42, cy + t * e * .5 - e * .42), (cx + s * e * .5 + e * .42, cy + t * e * .5 - e * .42), (cx + s * e * .5 + e * .42, cy + t * e * .5 + e * .42), (cx + s * e * .5 - e * .42, cy + t * e * .5 + e * .42)], fill=pl if s * t > 0 else am, outline=lead, width=L) for s in (-1, 1) for t in (-1, 1)]   # salt, sawn in blocks
            else: d.polygon([(cx - e * .7, cy + e * .6), (cx - e * .45, cy - e * .2), (cx - e * .2, cy - e * .7), (cx + e * .2, cy - e * .7), (cx + e * .45, cy - e * .2), (cx + e * .7, cy + e * .6)], fill=am, outline=lead, width=L); d.ellipse([cx - e * .16, cy + e * .5, cx + e * .16, cy + e * .84], fill=pl, outline=lead, width=L)   # a bell
        p = np.asarray(im.resize((256, 1024), Image.LANCZOS), np.float32) / 255; seeds, grime = field(1024, 2.5, 60 + n, 2)[:, :256], field(1024, 60, 70 + n, 4)[:, :256]; p = p ** 1.6 * (.80 + .28 * seeds)[..., None] * (.55 + .6 * grime)[..., None]; out[:, n * 256:n * 256 + 256] = p
    save('minster_glass', out, 88)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(11); queue = []
    WHITE, INK, BLUE, GREEN, IVORY, RED, PAPER, BRASS, CUT = (230, 231, 226), (20, 23, 26), (20, 42, 84), (18, 66, 54), (216, 211, 192), (140, 30, 22), (228, 221, 198), (150, 118, 66), (158, 140, 104); NZ = [field(1024, c, 370 + c, 4) for c in (3, 12, 40)]
    def noise(k, h, w): oy, ox = random.randrange(1024), random.randrange(1024); a = np.roll(NZ[k], (oy, ox), (0, 1)); return np.tile(a, (1 + h // 1024, 1 + w // 1024))[:h, :w]
    def fit(d, s, f, w, h):
        z = int(h * 1.45)
        while z > 7:
            q = font(f, z); b = d.textbbox((0, 0), s, font=q)
            if b[2] - b[0] <= w and b[3] - b[1] <= h: break
            z -= 1
        return q
    def text(d, s, q, x, y, fill): b = d.textbbox((0, 0), s, font=q); d.text((x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), s, font=q, fill=fill)
    rim_ = lambda h, w: (lambda yy, xx: np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32))(*np.mgrid[0:h, 0:w])
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.02, art=None, green=0):
        """Company enamel, or engraved brass gone green at its edges."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad; x0 = 0
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        if art: x0 = h * k - y; art(d, x0 * .5 + pad * .3, (y + h * k - pad * .6) / 2, (h * k - y - pad * 1.6) / 2, fg)
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - x0 - 2.8 * pad, b * .68), (w * k + x0) / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); c = np.clip((noise(1, h, w) - (1 - chips - .22 * np.exp(-r / 5))) / .03, 0, 1)[..., None] * (0 if green else 1); a[..., :3] = a[..., :3] * (1 - c) + np.array([72, 38, 24]) * c; a[..., :3] *= (.80 + .24 * noise(2, h, w))[..., None]
        if green: v = (np.clip(noise(0, h, w) * .45 + noise(2, h, w) * .5 + .45 * np.exp(-r / 12) - .70, 0, .3) / .3)[..., None] * green; a[..., :3] = a[..., :3] * (1 - v) + np.array([62, 96, 78]) * v
        queue.append((name, a))
    def cut(name, lines, w, h, col=CUT, f='semi', sizes=None, worn=.35):
        """Letters cut into granite; what is left of the gilding in them."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); sz = sizes or [1] * len(lines); y = 0
        for s, q in zip(lines, sz): b = h * k * q / sum(sz); text(d, s, fit(d, s, f, w * k * .96, b * .66), w * k / 2, y + b / 2, 255); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; shade = np.roll(a, (-2, -1), (0, 1)); gone = np.clip((noise(0, h, w) * .5 + noise(1, h, w) * .5 - .60) * 5, 0, 1) * worn; c = np.array(col, np.float32) * (.75 + .35 * noise(1, h, w))[..., None]; c = c * (1 - gone[..., None]) + np.array([24, 24, 26]) * gone[..., None]; lo = np.clip(shade - a, 0, 1)[..., None]; c = c * (1 - lo) + 8 * lo; queue.append((name, np.dstack([c, np.maximum(a, shade * .8) * 250])))
    def spout(d, x, y, r, c): d.ellipse([x - r * .9, y - r * .9, x + r * .9, y + r * .9], outline=(*c, 255), width=max(3, int(r * .14))); d.rectangle([x - r * .5, y - r * .5, x + r * .2, y - r * .22], fill=(*c, 255)); [d.line([x + r * v, y - r * .22, x + r * v, y + r * .55], fill=(*c, 255), width=max(3, int(r * .12))) for v in (-.1, .1, .3)]
    def cloth(d, x, y, r, c): d.rectangle([x - r * .85, y - r * .85, x + r * .85, y + r * .85], outline=(*c, 255), width=max(3, int(r * .14))); d.line([x - r * .55, y + r * .05, x + r * .55, y + r * .05], fill=(*c, 255), width=max(4, int(r * .2))); [d.line([x + r * v, y - r * .6, x + r * v, y - r * .2], fill=(*c, 255), width=max(3, int(r * .11))) for v in (-.4, 0, .4)]
    for n_, t, u in (('sec_close', 'THE CLOSE', 'CLOSES AT DUSK'), ('sec_nave', 'THE NAVE', 'WIPE YOUR FEET'), ('sec_chapter', 'CHAPTER HOUSE', 'AND BELLS'), ('sec_crossing', 'THE CROSSING', 'THE ALTAR IS AT THE FAR END'), ('sec_tower', 'TOWER', 'SHUT UNTIL IT STOPS'), ('sec_crypt', 'CRYPT', 'STAIRS AT BOTH ENDS')): plate(n_, 440, 140, BLUE, WHITE, [t, u], [1, .58])
    N_ = dict(w=330, h=170, bg=IVORY, fg=INK); plate('company', 560, 110, BRASS, INK, ['BUILT OF ITS OWN SALT BY THE', 'MERIDIAN SALT COMPANY'], [.6, 1], green=.8); plate('spout', 400, 170, IVORY, INK, ['ROUND PLATE', 'OPENS THE SPOUT'], None, (BLUE, 'WATER'), art=spout); plate('awning', 400, 170, IVORY, INK, ['SQUARE PLATE', 'LETS DOWN THE LEAD'], None, (GREEN, 'KEEP DRY'), art=cloth)
    plate('lick', **N_, lines=['PLEASE DO NOT', 'LICK THE SAINTS'], head=(RED, 'BY ORDER')); plate('umbrella', **N_, lines=['UMBRELLAS', 'IN THE STAND'], head=(BLUE, 'NOTICE')); plate('floor', **N_, lines=['WHITE GOES', 'DARK STAYS'], head=(RED, 'MIND THE FLOOR')); plate('bells', **N_, lines=['DO NOT STAND', 'UNDER THE BELLS'], head=(RED, 'DANGER')); plate('buckets', **N_, lines=['EMPTY THE BUCKETS', 'BEFORE EVENSONG'], head=(BLUE, 'VERGERS')); plate('drain', **N_, lines=['DEEP DRAIN', 'STEPS BOTH SIDES'], head=(RED, 'MIND'))
    plate('hymns', 210, 300, INK, IVORY, ['HYMNS', '214', '37', '8', '390'], [.7, 1, 1, 1, 1], chips=0); plate('ringers', 330, 230, INK, CUT, ['RUNG HERE', '5040 CHANGES', 'IN 3 HOURS', 'AND IT DID NOT RAIN'], [.8, 1, .8, .8], chips=0)
    plate('order', 300, 400, PAPER, INK, ['WHAT WAS THE COMPANY\'S', 'AND IS NOBODY\'S', 'IS THE CROWN\'S', 'THE COMPANY IS TO BE', 'DISSOLVED'], [.8, .8, 1, .8, 1.2], (INK, 'BONA VACANTIA'), chips=0); plate('benefactor', 480, 120, BRASS, INK, ['THIS BAY WAS GIVEN BY THE PAY OFFICE', 'AND STOPPED OUT OF WAGES'], [1, 1], green=.6); plate('font', 300, 110, BRASS, INK, ['ALTAR   DO NOT SALT', 'IT IS SALT ENOUGH'], [1, .8], green=.7)
    cut('minster', ['SAL TERRAE'], 760, 150, f='bold'); cut('founded', ['IT HAS NEVER RAINED HERE', 'SO WE BUILT IN WHAT WE HAD'], 760, 150); cut('ground', ['ALL THIS WILL KEEP'], 620, 110); cut('chapter_w', ['EVERY MAN HIS SAY AND THEN THE BELL'], 900, 90); cut('altar', ['ONE PENNY'], 420, 110, f='bold'); cut('crypt', ['DOWN HERE IT IS GRANITE'], 620, 90, worn=.2)
    for i, L in enumerate((['IDA MARSH', 'PANWOMAN', 'DRY AT LAST'], ['T. ORME', 'WINDER', 'SLOWLY'], ['JOSEPH PELL', 'CLERK', 'SEE OVERLEAF'], ['A STRANGER', 'WHO ASKED', 'FOR WATER'], ['HETTY LUND', 'CARTER', 'BACK BY SIX'], ['THE THIRD SHIFT', 'ALL OF THEM'])): cut(f'grave_{i + 1}', L, 260, 200, sizes=[1.2] + [.8] * (len(L) - 1), worn=.5)
    for i, t in enumerate(('I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII')): cut(f'no_{i + 1}', [t], 110, 100, f='bold', worn=.2)
    queue.sort(key=lambda q: -q[1].shape[0]); atlas = np.zeros((S, S, 4), np.float32); rects = {}; P = 6; x = y = row = 0
    for name, a in queue:
        h, w = a.shape[:2]
        if x + w + P > S: x = 0; y += row + P; row = 0
        assert y + h <= S, 'atlas is full'
        atlas[y:y + h, x:x + w] = a; rects[name] = [x, y, w, h]; x += w + P; row = max(row, h)
    S1 = next(v for v in (512, 1024, 2048) if v >= y + row); print('atlas used to', y + row); al = atlas[..., 3] > 8; idx = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); atlas[..., :3] = atlas[idx[0], idx[1], :3]; save('minster_signs', atlas / 255, 86); json.dump(dict(size=S, rects=rects), open(f'{HERE}/minster_signs.json', 'w'))
