"""Textures of the ice works, all laid here from noise: brick, cork, grit; and the atlas of enamel, stencils, chalk, labels and FROZEN stamps.
/home/user/.toolchain/bpy/bin/python tools/blender/works/works_tex.py [brick] [cork] [grit] [signs]
-> public/assets/textures/works_{brick,cork,grit}_{a,nr}.webp, works_signs.webp; rects of the signs in tools/blender/works/works_signs.json
nr: normal x, y, roughness, occlusion. Albedo lies round .6: the paint of the material decides the tone (src/convoy/worksmat.js)."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); what = sys.argv[1:] or ['brick', 'cork', 'grit', 'signs']
sys.path.insert(0, f'{HERE}/../cut'); sys.argv = ['cut_tex', 'nothing']; from cut_tex import field, normal, save   # its helpers, none of its pictures
N = 1024; Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); wrap = lambda d: (d + N / 2) % N - N / 2

def cells(n, seed, k=2, squash=1.0):
    """Voronoi cells that tile: distances to the k nearest of n points, number of the nearest."""
    r = np.random.default_rng(seed); p = r.uniform(0, N, (n, 2)); q = np.vstack([p + (a, b) for a in (-N, 0, N) for b in (-N, 0, N)]); d, i = cKDTree(q * (1, squash)).query(np.column_stack([X.ravel(), Y.ravel() * squash]), k=k); return d.reshape(N, N, k).astype(np.float32), (i[:, 0] % n).reshape(N, N), p

if 'brick' in what:   # English bond, 1.8 m: a row of stretchers, a row of headers
    m = N / 1.8; h = 1.8 / 24; r = np.random.default_rng(3); wob = (field(N, 14, 4, 4) - .5) * 4.5; row = np.floor(Y / (h * m)).astype(int) % 24; head = row % 2; w = np.where(head, .1125, .225) * m; x = (X + np.where(head, .05625 * m, 0) + r.uniform(-2, 2, 24)[row]) % N; col = np.floor(x / w).astype(int) % 16
    fx, fy = x - col * w, Y - row * h * m; ex, ey = np.minimum(fx, w - fx), np.minimum(fy, h * m - fy); c = np.hypot(np.clip(7 - ex, 0, None), np.clip(7 - ey, 0, None)); d = np.minimum(np.minimum(ex, ey), 7 - c) + wob * .5
    T, U, V = (r.random((24, 16))[row, col].astype(np.float32) for _ in range(3)); body = smooth(1.6, 4.4, d); fine, mid = field(N, 3, 5, 3), field(N, 24, 6, 5); pit = smooth(.90, .98, field(N, 5, 7, 2)) * body; tilt = (fx / w - .5) * (U - .5) * 5 + (fy / (h * m) - .5) * (V - .5) * 3
    H = body * (6 + tilt + 1.6 * T) + (1 - body) * 2 * fine + mid * 1.6 + fine * .9 - pit * 3; A = (.62 * (.80 + .32 * T) * (.90 + .20 * mid))[..., None] * np.stack([1 + .06 * (U - .5), np.ones_like(U), 1 - .06 * (U - .5)], -1); A = A * (1 - .30 * (1 - body))[..., None] * (1 - .35 * pit)[..., None]
    save('works_brick_a', A, 84); save('works_brick_nr', np.dstack([normal(nd.gaussian_filter(H, .8, mode='wrap'), .60), np.clip(.80 + .14 * (fine - .5) + .10 * (1 - body), 0, 1), 1 - .45 * (1 - body) - .3 * pit]), 86)

if 'cork' in what:   # slabs of pressed cork, .9 x .45 m, set in pitch
    m = N / 1.8; n = 21000; d, i, _ = cells(n, 8); r = np.random.default_rng(9); t = r.random(n)[i].astype(np.float32); u = r.random(n)[i].astype(np.float32); edge = nd.gaussian_filter(smooth(.2, 3.0, d[..., 1] - d[..., 0]), .7, mode='wrap'); W, Hh = .9 * m, .45 * m; row = np.floor(Y / Hh).astype(int) % 4; x = (X + (row % 2) * W / 2) % N; col = np.floor(x / W).astype(int) % 2; fx, fy = x - col * W, Y - row * Hh; e = np.minimum(np.minimum(fx, W - fx), np.minimum(fy, Hh - fy)) + (field(N, 10, 10, 3) - .5) * 7; slab = smooth(2.0, 6.5, e); tone = r.random((4, 2))[row, col].astype(np.float32); fine, mid = field(N, 3, 11, 3), field(N, 40, 12, 4)
    gone = smooth(.93, .97, r.random(n)[i].astype(np.float32)); H = slab * (5 + edge * (1.6 + 2.2 * t) - gone * 4) + fine * .8 + mid * 2; g = .62 * (.80 + .40 * t) * (.72 + .28 * edge) * (.86 + .26 * tone) * (.86 + .28 * mid) * (1 - .5 * gone); A = g[..., None] * np.stack([1 + .08 * (u - .3), np.ones_like(u), .96 - .08 * (u - .3)], -1); pitch = np.array([.10, .085, .075]) * (.8 + .5 * fine)[..., None]; A = A * slab[..., None] + pitch * (1 - slab)[..., None]
    save('works_cork_a', A, 82); save('works_cork_nr', np.dstack([normal(nd.gaussian_filter(H, .7, mode='wrap'), .55), np.clip(.92 - .10 * edge * t - .42 * (1 - slab) * fine, 0, 1), 1 - .35 * (1 - edge) * slab - .4 * (1 - slab)]), 84)

if 'grit' in what:   # rock salt as it comes out of the pit, 1.5 m: lumps, crumbs, and where it has been kicked away
    lay = []; H = np.zeros((N, N), np.float32); A = np.full((N, N, 3), .18, np.float32); thick = field(N, 60, 20, 4)
    for n, seed, size, keep in ((15000, 21, 3.6, .95), (5200, 22, 6.2, .60), (1300, 23, 11, .40)):   # salt breaks into cubes: every lump is a tilted square with its own turn
        d, i, p = cells(n, seed); r = np.random.default_rng(seed + 50); pick = lambda v: v[i].astype(np.float32); on = pick(r.random(n)) < keep * (.55 + .75 * thick); t, a, k1 = pick(r.random(n)), pick(r.uniform(0, 1.57, n)), pick(r.uniform(.62, 1, n)); gx, gy = pick(r.normal(0, .42, n)), pick(r.normal(0, .42, n)); px, py = wrap(X - pick(p[:, 0])), wrap(Y - pick(p[:, 1])); u, v = px * np.cos(a) + py * np.sin(a), py * np.cos(a) - px * np.sin(a); R = size * (.65 + .6 * t); q = np.minimum(R - np.abs(u), R * k1 - np.abs(v)); z = np.minimum(q * 2.2, size * .5) + u * gx + v * gy + size * .45; k = (q > 0) & on & (z > H); H = np.where(k, z, H); f = np.where(q * 2.2 < size * .5, .82, 1.0); pink = np.stack([.78 + .18 * t, .52 + .26 * t, .45 + .27 * t], -1) * (.62 + .55 * pick(r.random(n)))[..., None]; A = np.where(k[..., None], pink * f[..., None], A)
    save('works_grit_a', A * .8, 82); save('works_grit_nr', np.dstack([normal(nd.gaussian_filter(H, .6, mode='wrap'), .5), np.clip(.62 + .3 * field(N, 3, 24, 2) - .3 * (H < .5), 0, 1), np.clip(.55 + H / 12, 0, 1)]), 84)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(9); queue = []
    WHITE, INK, BLUE, GREEN, AMB, IVORY, RED, PAPER, STAMP = (230, 231, 226), (20, 23, 26), (20, 42, 84), (18, 66, 54), (222, 152, 34), (216, 211, 192), (140, 30, 22), (226, 222, 206), (112, 34, 150)
    NZ = [field(1024, c, 170 + c, 4) for c in (3, 12, 40)]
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
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.02, art=None):
        """Company enamel: framed, chipped to rust at the rim, frost creeping in from its corners."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad; x0 = 0
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        if art: x0 = h * k - y; art(d, x0 * .5 + pad * .3, (y + h * k - pad * .6) / 2, (h * k - y - pad * 1.6) / 2, fg)
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - x0 - 2.8 * pad, b * .68), (w * k + x0) / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); c = np.clip((noise(1, h, w) - (1 - chips - .2 * np.exp(-r / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([72, 38, 24]) * c; a[..., :3] *= (.86 + .17 * noise(2, h, w))[..., None]; hoar = (np.clip(noise(0, h, w) * .5 + noise(2, h, w) * .5 + .42 * np.exp(-r / 13) - .74, 0, .3) / .3)[..., None] * .55; a[..., :3] = a[..., :3] * (1 - hoar) + np.array([214, 226, 236]) * hoar; queue.append((name, a))
    def paint(name, s, w, h, col, f='st', worn=.55, chalk=False):
        """Stencilled, or written with the side of a stick of chalk."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); L = s if isinstance(s, list) else [s]; b = h * k / len(L)
        for i, t in enumerate(L): text(d, t, fit(d, t, f, w * k * .94, b * .80), w * k / 2, b * (i + .5), 255)
        if chalk: im = im.rotate(random.uniform(-3, 3), Image.BICUBIC); a = np.asarray(im, np.float32) / 255; yy, xx = np.mgrid[0:h * k, 0:w * k].astype(np.float32); q = field(1024, 30, random.randrange(999), 2); a = nd.map_coordinates(a, [yy + (q[:h * k, :w * k] - .5) * 9, xx + (q.T[:h * k, :w * k] - .5) * 9], order=1); im = Image.fromarray((a * 255).astype(np.uint8))
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; gone = np.clip((noise(0, h, w) * (.75 if chalk else .5) + noise(1, h, w) * (.25 if chalk else .5) - (.45 if chalk else .74)) * (3 if chalk else 5), 0, 1) * (.8 if chalk else worn); queue.append((name, np.dstack([np.broadcast_to(np.array(col, np.float32), (h, w, 3)) * (.88 + .18 * noise(1, h, w))[..., None], a * (1 - gone) * 240])))
    def stamp(name, lines, w, h, tilt=0, ring=False):
        """The Trustee's die: a rubber stamp in indelible purple, heavier on one side than on the other."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); m = min(w, h) * k; e = m * .05
        if ring: d.ellipse([e, e, w * k - e, h * k - e], outline=255, width=int(m * .035)); d.ellipse([e + m * .06, e + m * .06, w * k - e - m * .06, h * k - e - m * .06], outline=255, width=int(m * .012)); box = (w * k * .74, h * k * .56)
        else: d.rounded_rectangle([e, e, w * k - e, h * k - e], m * .08, outline=255, width=int(m * .05)); box = (w * k * .84, h * k * .72)
        tot = sum(q for _, q in lines); y = h * k / 2 - box[1] / 2
        for t, q in lines: b = box[1] * q / tot; text(d, t, fit(d, t, 'bold', box[0], b * .82), w * k / 2, y + b / 2, 255); y += b
        im = im.rotate(tilt, Image.BICUBIC); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; xx = np.linspace(0, 1, w)[None]; ink = np.clip(1.15 - .45 * xx - np.clip((noise(0, h, w) * .6 + noise(1, h, w) * .4 - .62) * 3.4, 0, 1), .12, 1); queue.append((name, np.dstack([np.broadcast_to(np.array(STAMP, np.float32), (h, w, 3)) * (.8 + .4 * noise(1, h, w))[..., None], a * ink * 245])))
    def tag(name, no):
        """The Trustee's label. It is pasted over the Receiver's."""
        w, h = 150, 200; im = Image.new('RGBA', (w * 2, h * 2), (*PAPER, 255)); d = ImageDraw.Draw(im); d.rectangle([0, 0, w * 2, 66], fill=(*INK, 255)); text(d, 'HELD IN TRUST', fit(d, 'HELD IN TRUST', 'bold', w * 1.8, 32), w, 33, (*WHITE, 255)); text(d, 'LOT ' + no, fit(d, 'LOT ' + no, 'bold', w * 1.7, 66), w, 124, (*INK, 255)); d.line([24, 176, w * 2 - 24, 176], fill=(*INK, 255), width=3)
        t = Image.new('RGBA', im.size, (0, 0, 0, 0)); q = ImageDraw.Draw(t); q.rounded_rectangle([18, 206, w * 2 - 18, 300], 12, outline=(*STAMP, 235), width=8); text(q, 'FROZEN', font('bold', 88), w, 253, (*STAMP, 235)); t = t.rotate(random.uniform(-7, 7), Image.BICUBIC, center=(w, 253)); im.alpha_composite(t); text(d := ImageDraw.Draw(im), 'NOT TO BE MOVED', font('semi', 32), w, 340, (*INK, 255)); text(d, 'FOR THE TIME BEING', font('semi', 32), w, 372, (*INK, 255))
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); a[..., :3] *= (.80 + .22 * noise(1, h, w))[..., None]; a[..., 3] *= np.clip((r + noise(1, h, w) * 7 - 2.5) / 1.5, 0, 1); queue.append((name, a))
    def bar(d, x, y, r, c): d.rectangle([x - r, y - r * .16, x + r, y + r * .16], fill=(*c, 255)); [d.line([x + r * a, y - r * .2, x + r * (a + .18), y - r * .85], fill=(*c, 255), width=max(3, int(r * .1))) for a in (-.7, -.1, .5)]
    def ring(d, x, y, r, c): d.ellipse([x - r * .8, y - r * .2, x + r * .8, y + r * .9], outline=(*c, 255), width=max(3, int(r * .16))); d.polygon([(x - r * .4, y - r), (x + r * .4, y - r), (x, y - r * .1)], fill=(*c, 255))
    for n_, t, u in (('sec_mole', 'THE MOLE', 'FISH QUAY'), ('sec_tankroom', 'TANK ROOM', 'ICE BY THE BLOCK'), ('sec_coldstore', 'COLD STORE', 'SHUT THE DOOR'), ('sec_pond', 'SPRAY POND', 'AND ENGINE HOUSE')): plate(n_, 440, 140, BLUE, WHITE, [t, u], [1, .62])
    plate('company', 560, 110, GREEN, IVORY, ['MERIDIAN SALT COMPANY', 'ICE AND COLD STORAGE'], [1, .6]); plate('slip', 330, 170, IVORY, INK, ['THE SLIP', 'BLOCKS ONLY'], [1, .7], (RED, 'KEEP OFF')); plate('cold', 400, 170, IVORY, INK, ['ROUND PLATE', 'FREEZES THE SHEET'], None, (BLUE, 'BRINE'), art=bar); plate('hopper', 400, 170, IVORY, INK, ['SQUARE PLATE', 'DROPS THE SALT'], None, (RED, 'STAND CLEAR'), art=ring); plate('grit', 330, 170, IVORY, INK, ['KEEP TO THE GRIT', 'THE REST IS ICE'], None, (BLUE, 'NOTICE')); plate('thin', 330, 170, IVORY, INK, ['DARK ICE', 'IS NOT ICE YET'], None, (RED, 'DANGER')); plate('doors', 330, 170, IVORY, INK, ['THIS DOOR IS', 'TO BE KEPT SHUT'], None, (BLUE, 'NOTICE')); plate('engine', 440, 130, BLUE, WHITE, ['ENGINE HOUSE', 'NO SPIRITS'], [1, .6]); plate('ammonia', 330, 170, IVORY, INK, ['AMMONIA', 'IF YOU SMELL IT RUN'], [1, .7], (RED, 'DANGER')); plate('valve', 440, 130, RED, WHITE, ['MAIN STOP VALVE', 'NOT TO BE TOUCHED'], [1, .6]); plate('price', 330, 210, BLUE, WHITE, ['ICE   PER BLOCK   4 D', 'SALT   FREE WITH ICE', 'CREDIT   NOT AT PRESENT'], None, (INK, 'PRICES')); plate('cans', 330, 170, IVORY, INK, ['LIDS ON', 'KEEP THE COLD IN'], None, (BLUE, 'CAN FLOOR')); plate('spray', 330, 170, IVORY, INK, ['SPRAY POND', 'NO SKATING'], None, (RED, 'BY ORDER')); plate('fish', 330, 90, GREEN, IVORY, ['SALT FISH STORE']); plate('salthouse', 330, 90, GREEN, IVORY, ['ICE AND SALT STORE'])
    plate('order', 300, 400, PAPER, INK, ['ALL ASSETS', 'ARE FROZEN', 'NOTHING HERE', 'IS TO BE MOVED', 'PERSONS INCLUDED'], [1, 1, .8, .8, .7], (STAMP, 'BY ORDER'), chips=0)
    LOTS = ('114', '115', '116', '121', '127', '133', '140', '152', '168', '199'); [tag(f'tag_{t}', t) for t in LOTS]; [paint(f'lot_{t}', f'LOT {t}', 250, 84, (226, 224, 214), chalk=i % 2 == 0, f='bold') for i, t in enumerate(LOTS)]
    for n_, t, w, h in (('chalk_sold', 'SOLD', 200, 90), ('chalk_nosale', 'HELD', 200, 80), ('chalk_tally', 'IIII IIII III', 260, 70), ('chalk_cold', ['COLD ENOUGH', 'FOR YOU'], 250, 120), ('chalk_temp', ['MINUS 9', 'MINUS 9', 'MINUS 14', 'MINUS 31'], 190, 210)): paint(n_, t, w, h, (228, 226, 218), 'bold', chalk=True)
    stamp('frozen', [('FROZEN', 1)], 330, 124, 2); stamp('frozen_2', [('FROZEN', 1), ('AS IT STANDS', .5)], 300, 160, -5); stamp('seal', [('THE TRUSTEE', .5), ('FROZEN', 1), ('MERIDIAN SALT CO', .42)], 260, 260, 7, True)
    WHT, DRK = (232, 233, 228), (30, 30, 30); paint('ways', 'KEEP TO THE GRIT', 520, 80, WHT, worn=.7); paint('clear', 'KEEP CLEAR', 420, 84, WHT, worn=.7); paint('slip_floor', 'TO THE SLIP', 460, 90, DRK, worn=.7); paint('mind', 'MIND YOUR HEAD', 420, 70, DRK, worn=.5); paint('co', 'MERIDIAN ICE', 620, 110, DRK, 'bold', worn=.45); paint('fishco', 'MERIDIAN SALT FISH', 760, 100, DRK, 'bold', worn=.45); paint('works', 'ICE WORKS', 620, 150, DRK, 'bold', worn=.4); paint('to_plant', 'ENGINE HOUSE', 420, 70, DRK, worn=.55); paint('to_sump', 'SUMP ROOM', 360, 70, DRK, worn=.55); paint('to_tunnel', 'BLAST TUNNEL', 420, 70, DRK, worn=.55)
    for i in range(10): paint(f'can_{i}', str(i), 56, 76, DRK, worn=.45)
    for i in range(1, 5): paint(f'no_{i}', str(i), 110, 150, DRK, worn=.45)
    for t in 'ABCDEFG': paint(f'row_{t}', t, 90, 124, DRK, 'bold', worn=.45)
    queue.sort(key=lambda q: -q[1].shape[0]); atlas = np.zeros((S, S, 4), np.float32); rects = {}; P = 6; x = y = row = 0
    for name, a in queue:
        h, w = a.shape[:2]
        if x + w + P > S: x = 0; y += row + P; row = 0
        assert y + h <= S, 'atlas is full'
        atlas[y:y + h, x:x + w] = a; rects[name] = [x, y, w, h]; x += w + P; row = max(row, h)
    print('atlas used to', y + row); al = atlas[..., 3] > 8; idx = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); atlas[..., :3] = atlas[idx[0], idx[1], :3]; save('works_signs', atlas / 255, 88); json.dump(dict(size=S, rects=rects), open(f'{HERE}/works_signs.json', 'w'))
