"""Textures of the electric works, all laid here from noise: clay under its crust of salt, honed slate, thatch; and the atlas of enamel, stencils, chalk and the Charge's own labels.
/home/user/.toolchain/bpy/bin/python tools/blender/station/station_tex.py [clay] [slate] [thatch] [signs]
-> public/assets/textures/station_{clay,slate,thatch}_{a,nr}.webp, station_signs.webp; rects of the signs in tools/blender/station/station_signs.json
nr: normal x, y, roughness, occlusion. Albedo lies round .6: the paint of the material decides the tone (src/convoy/stationmat.js). In station_clay the red of the albedo also says where the crust lies: see M_station_clay."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); what = sys.argv[1:] or ['clay', 'slate', 'thatch', 'signs']
sys.path[:0] = [f'{HERE}/../works', f'{HERE}/../cut']; sys.argv = ['works_tex', 'nothing']; from works_tex import N, X, Y, cells, field, normal, save, smooth, wrap   # its helpers, none of its pictures

if 'clay' in what:   # 3 m: a bank that has dried a thousand times. Plates of clay with cracks between them, and salt that has crept out of the cracks and stands in low rims
    wob = lambda s, a: (field(N, 26, s, 4) - .5) * a; keep = X.copy(), Y.copy()
    import works_tex as wt; wt.X, wt.Y = X + wob(1, 44), Y + wob(2, 44); d, i, p = wt.cells(150, 5); d2, i2, _ = wt.cells(1300, 6); wt.X, wt.Y = keep
    r = np.random.default_rng(7); t, u = r.random(150)[i].astype(np.float32), r.random(1300)[i2].astype(np.float32); gap = d[..., 1] - d[..., 0]; gap2 = d2[..., 1] - d2[..., 0]; fine, mid, big = field(N, 3, 8, 3), field(N, 22, 9, 4), field(N, 90, 10, 4)
    crack = 1 - smooth(1.5, 7.5, gap); hair = (1 - smooth(.6, 3.2, gap2)) * smooth(.35, .75, mid); rim = np.exp(-((gap - 15) / 9) ** 2) * (.35 + .65 * smooth(.3, .7, mid)); crust = smooth(.52, .74, .55 * big + .30 * mid + .15 * fine + .34 * rim)
    lift = smooth(2, 26, gap); H = 8 * lift - 7 * crack - 1.6 * hair + 4.2 * crust * (.6 + .8 * fine) + 2.2 * rim + 2 * mid + .9 * fine + 2.5 * (t - .5) * lift
    g = .56 * (.80 + .34 * t) * (.88 + .24 * mid) * (.92 + .16 * u) * (1 - .45 * crack) * (1 - .22 * hair); A = g[..., None] * np.stack([np.full_like(g, 1.0), np.full_like(g, .97), np.full_like(g, .92)], -1); w = np.clip(crust * .95 + .30 * rim, 0, 1)[..., None]; A = A * (1 - w) + np.array([.90, .885, .86]) * (.86 + .16 * fine)[..., None] * w * .82
    save('station_clay_a', A, 82); save('station_clay_nr', np.dstack([normal(nd.gaussian_filter(H, .8, mode='wrap'), .46), np.clip(.86 + .10 * crust - .06 * (1 - fine), 0, 1), 1 - .6 * crack - .15 * hair]), 84)

if 'slate' in what:   # 3.6 m: honed slabs 1.2 x .9, broken joint, riven where they were not honed; a hair of quartz through some
    m = N / 3.6; W, Hh = 1.2 * m, .9 * m; row = np.floor(Y / Hh).astype(int) % 4; x = (X + (row % 2) * W / 2) % N; col = np.floor(x / W).astype(int) % 3; fx, fy = x - col * W, Y - row * Hh; e = np.minimum(np.minimum(fx, W - fx), np.minimum(fy, Hh - fy)) + (field(N, 9, 3, 3) - .5) * 1.6
    r = np.random.default_rng(12); pick = lambda: r.random((4, 3))[row, col].astype(np.float32); t, u, v = pick(), pick(), pick(); slab = smooth(1.0, 3.2, e); fine, mid = field(N, 2.4, 13, 3), field(N, 26, 14, 4); riv = field(N, 16, 15, 5, (.35, 2.2)); steps = np.floor(riv * 7) / 7
    vein = np.exp(-(np.abs(field(N, 70, 16, 3, (1.8, .7)) - .5 - (u - .5) * .3) / .004) ** 1.4) * (v > .55); chip = smooth(.91, .97, field(N, 12, 17, 3)) * np.exp(-np.clip(e, 0, None) / 9); H = slab * (6 + 1.8 * t) + steps * 3.2 * (.3 + .9 * u) + mid * 1.2 + fine * .5 - chip * 5
    g = .60 * (.80 + .36 * t) * (.90 + .20 * mid) * (.94 + .12 * steps) * (1 - .5 * (1 - slab)); A = g[..., None] * np.stack([.985 + .03 * u, np.ones_like(u), 1.03 - .02 * u], -1); A = A * (1 - .5 * vein[..., None]) + .5 * vein[..., None] * .82; A *= (1 + .35 * chip)[..., None]
    save('station_slate_a', A, 82); save('station_slate_nr', np.dstack([normal(nd.gaussian_filter(H, .7, mode='wrap'), .5), np.clip(.54 + .22 * fine + .14 * steps + .2 * (1 - slab), 0, 1), 1 - .55 * (1 - slab)]), 84)

if 'thatch' in what:   # 1.2 m, stems along v: courses of reed, each lying over the one below
    r = np.random.default_rng(20); H = np.zeros((N, N), np.float32); A = np.zeros((N, N), np.float32); course = N / 4
    for k in range(2600):
        x0, y0, L, w, a, z, c = r.uniform(0, N), r.uniform(0, N), r.uniform(.25, .75) * course * 1.7, r.uniform(1.6, 3.4), r.normal(0, .10), r.uniform(0, 5), r.uniform(.55, 1.08); s = np.arange(0, int(L)); half = int(w + 1.5); yy = (y0 + s) % N; xc = x0 + a * s + 3 * np.sin(s / L * 3 + z)
        for o in range(-half, half + 1):
            xi = (np.floor(xc) + o).astype(int) % N; yi = yy.astype(int); q = 1 - ((np.floor(xc) + o - xc) / w) ** 2; hh = z + 4 * np.sqrt(np.clip(q, 0, 1)) + 5 * ((y0 + s) % course) / course; ok = (q > 0) & (hh > H[yi, xi]); H[yi[ok], xi[ok]] = hh[ok]; A[yi[ok], xi[ok]] = c * (.62 + .38 * np.sqrt(q[ok]))
    eave = smooth(.86, 1.0, (Y % course) / course) + (1 - smooth(0, .05, (Y % course) / course)) * 0; A = .66 * A * (1 - .45 * eave) + .06; fine = field(N, 3, 21, 3); A3 = A[..., None] * np.stack([1.05 + 0 * A, .95 + .04 * fine, .74 + .08 * fine], -1)
    save('station_thatch_a', A3, 80); save('station_thatch_nr', np.dstack([normal(nd.gaussian_filter(H, .8, mode='wrap'), .5), np.full((N, N), .95), np.clip(.35 + H / 13, 0, 1)]), 82)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(10); queue = []
    WHITE, INK, BLUE, GREEN, IVORY, RED, PAPER = (230, 231, 226), (20, 23, 26), (20, 42, 84), (18, 66, 54), (216, 211, 192), (140, 30, 22), (228, 221, 198); SALT = np.array([222, 218, 208])
    NZ = [field(1024, c, 270 + c, 4) for c in (3, 12, 40)]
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
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.02, art=None, salt=.5):
        """Company enamel: framed, chipped to rust at the rim, salt creeping in from its corners."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad; x0 = 0
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        if art: x0 = h * k - y; art(d, x0 * .5 + pad * .3, (y + h * k - pad * .6) / 2, (h * k - y - pad * 1.6) / 2, fg)
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - x0 - 2.8 * pad, b * .68), (w * k + x0) / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); c = np.clip((noise(1, h, w) - (1 - chips - .22 * np.exp(-r / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([72, 38, 24]) * c; a[..., :3] *= (.84 + .19 * noise(2, h, w))[..., None]; crust = (np.clip(noise(0, h, w) * .45 + noise(2, h, w) * .5 + .40 * np.exp(-r / 11) - .74, 0, .3) / .3)[..., None] * salt; a[..., :3] = a[..., :3] * (1 - crust) + SALT * crust; queue.append((name, a))
    def paint(name, s, w, h, col, f='st', worn=.55, chalk=False):
        """Stencilled, or written with the side of a stick of chalk."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); L = s if isinstance(s, list) else [s]; b = h * k / len(L)
        for i, t in enumerate(L): text(d, t, fit(d, t, f, w * k * .94, b * .80), w * k / 2, b * (i + .5), 255)
        if chalk: im = im.rotate(random.uniform(-3, 3), Image.BICUBIC); a = np.asarray(im, np.float32) / 255; yy, xx = np.mgrid[0:h * k, 0:w * k].astype(np.float32); q = field(1024, 30, random.randrange(999), 2); a = nd.map_coordinates(a, [yy + (q[:h * k, :w * k] - .5) * 9, xx + (q.T[:h * k, :w * k] - .5) * 9], order=1); im = Image.fromarray((a * 255).astype(np.uint8))
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; gone = np.clip((noise(0, h, w) * (.75 if chalk else .5) + noise(1, h, w) * (.25 if chalk else .5) - (.45 if chalk else .74)) * (3 if chalk else 5), 0, 1) * (.8 if chalk else worn); queue.append((name, np.dstack([np.broadcast_to(np.array(col, np.float32), (h, w, 3)) * (.88 + .18 * noise(1, h, w))[..., None], a * (1 - gone) * 240])))
    def tag(name, no):
        """The Charge's label: a bank's form with a number filled in. It is pasted over the Trustee's."""
        w, h = 150, 200; im = Image.new('RGBA', (w * 2, h * 2), (*PAPER, 255)); d = ImageDraw.Draw(im); d.rectangle([0, 0, w * 2, 66], fill=(*INK, 255)); text(d, 'FIXED CHARGE', fit(d, 'FIXED CHARGE', 'bold', w * 1.8, 34), w, 33, (*WHITE, 255)); text(d, 'LOT ' + no, fit(d, 'LOT ' + no, 'bold', w * 1.7, 74), w, 126, (*INK, 255)); d.line([24, 182, w * 2 - 24, 182], fill=(*INK, 255), width=3)
        for i, t in enumerate(('THIS ARTICLE IS', 'SECURITY FOR', 'A DEBT')): text(d, t, font('semi', 40), w, 218 + 48 * i, (*INK, 255))
        text(d, 'SIXTY YEARS DUE', font('semi', 30), w, 372, (*RED, 255)); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); a[..., :3] *= (.80 + .22 * noise(1, h, w))[..., None]; a[..., 3] *= np.clip((r + noise(1, h, w) * 7 - 2.5) / 1.5, 0, 1); queue.append((name, a))
    def knife(d, x, y, r, c): d.ellipse([x - r * .86, y - r * .86, x + r * .86, y + r * .86], outline=(*c, 255), width=max(3, int(r * .14))); d.line([x - r * .5, y + r * .5, x + r * .5, y - r * .5], fill=(*c, 255), width=max(4, int(r * .22))); d.ellipse([x + r * .34, y - r * .66, x + r * .66, y - r * .34], fill=(*c, 255))
    def tap(d, x, y, r, c): d.rectangle([x - r * .82, y - r * .82, x + r * .82, y + r * .82], outline=(*c, 255), width=max(3, int(r * .14))); [d.line([x + r * a - r * .22, y + r * .12, x + r * a, y - r * .06, x + r * a + r * .22, y + r * .12], fill=(*c, 255), width=max(3, int(r * .11)), joint='curve') for a in (-.36, .12)]; [d.line([x - r * .55, y + r * v, x + r * .55, y + r * v], fill=(*c, 255), width=max(3, int(r * .11))) for v in (.36, .6)]; d.rectangle([x - r * .12, y - r * .66, x + r * .12, y - r * .2], fill=(*c, 255))
    def bolt(d, x, y, r, c): d.polygon([(x + r * .18, y - r), (x - r * .55, y + r * .12), (x - r * .05, y + r * .12), (x - r * .22, y + r), (x + r * .55, y - r * .16), (x + r * .04, y - r * .16)], fill=(*RED, 255))
    for n_, t, u in (('sec_panfield', 'THE PANS', 'KEEP TO THE BOARDS'), ('sec_cellhouse', 'CELL HOUSE', 'NO WET BOOTS'), ('sec_switchyard', 'SWITCHYARD', 'AUTHORISED MEN ONLY'), ('sec_beds', 'THE BEDS', 'AND BATTERY HOUSE'), ('sec_tunnel', 'BUS TUNNEL', 'TOUCH NOTHING')): plate(n_, 440, 140, BLUE, WHITE, [t, u], [1, .62])
    N_ = dict(w=330, h=170); D_ = dict(bg=IVORY, fg=INK)
    plate('company', 560, 110, GREEN, IVORY, ['MERIDIAN SALT COMPANY', 'ELECTRIC DEPARTMENT'], [1, .6]); plate('breaker', 400, 170, IVORY, INK, ['ROUND PLATE', 'MAKES THE BAR LIVE'], None, (RED, 'DANGER'), art=knife); plate('pipe', 400, 170, IVORY, INK, ['SQUARE PLATE', 'WETS THE PAN'], None, (BLUE, 'BRINE'), art=tap)
    plate('danger', 330, 170, IVORY, INK, ['LIVE BARS', 'DO NOT TOUCH'], [1, .8], (RED, 'DANGER'), art=bolt); plate('boards', **N_, **D_, lines=['BRINE CARRIES', 'BOARDS DO NOT'], head=(BLUE, 'NOTICE')); plate('mat', **N_, **D_, lines=['STAND ON', 'THE RUBBER'], head=(BLUE, 'NOTICE')); plate('hands', **N_, **D_, lines=['ONE HAND', 'IN YOUR POCKET'], head=(RED, 'WHEN SWITCHING')); plate('look', **N_, **D_, lines=['LOOK WHERE IT RUNS', 'THEN SWITCH'], head=(RED, 'BY ORDER')); plate('oil', **N_, **D_, lines=['TRANSFORMER OIL', 'NO LIGHTS'], head=(RED, 'DANGER')); plate('shock', 330, 210, IVORY, INK, ['PULL HIM OFF WITH A BOARD', 'RUB HIS HANDS', 'REPORT THE BOARD'], None, (GREEN, 'ELECTRIC SHOCK'))
    plate('earth', 560, 130, RED, WHITE, ['MAIN EARTHING SWITCH', 'NOT WITHOUT THE BANK\'S CONSENT'], [1, .58]); plate('battery', 440, 130, BLUE, WHITE, ['BATTERY HOUSE', 'ON FLOAT   DO NOT DISCONNECT'], [1, .5]); plate('sluice', 330, 90, GREEN, IVORY, ['SLUICE HOUSE']); plate('ring', 330, 90, GREEN, IVORY, ['RING GANTRY 200 T'])
    plate('order', 300, 400, PAPER, INK, ['THE FLOATING CHARGE', 'HAS BECOME FIXED', 'IT ATTACHES TO', 'ALL PLANT, ALL STOCK', 'AND WHOEVER HOLDS THEM'], [1, 1, .8, .9, .8], (INK, 'DEBENTURE'), chips=0, salt=.3); plate('tariff', 330, 210, BLUE, WHITE, ['LIGHT   1 D A NIGHT', 'POWER   ASK', 'DARK   FREE'], None, (INK, 'TARIFF'))
    LOTS = ('114', '115', '116', '121', '127', '133', '140', '152', '168', '199'); [tag(f'tag_{t}', t) for t in LOTS]; [paint(f'lot_{t}', f'LOT {t}', 250, 84, (226, 224, 214), chalk=i % 2 == 0, f='bold') for i, t in enumerate(LOTS)]
    for n_, t, w, h in (('chalk_sold', 'FIXED', 200, 90), ('chalk_nosale', 'PLEDGED', 230, 80), ('chalk_tally', 'IIII IIII III', 260, 70), ('chalk_amps', ['410', '395', '410', 'WHO IS USING IT'], 210, 220), ('chalk_wet', ['WET BY NOON', 'DRY BY SIX'], 270, 120), ('chalk_float', ['FLOAT 2.15', 'AS EVER'], 230, 120), ('chalk_not', ['NOT THIS ONE', 'AGAIN'], 230, 120)): paint(n_, t, w, h, (228, 226, 218), 'bold', chalk=True)
    WHT, DRK = (232, 233, 228), (30, 30, 30); paint('works', 'ELECTRIC WORKS', 760, 130, WHT, 'bold', worn=.4); paint('co', 'MERIDIAN SALT', 620, 110, WHT, 'bold', worn=.45); paint('battery_w', 'BATTERY HOUSE', 760, 120, WHT, 'bold', worn=.4); paint('cells_w', 'CELL HOUSE', 620, 120, WHT, 'bold', worn=.4); paint('clear', 'KEEP CLEAR', 420, 80, WHT, worn=.7); paint('to_board', 'SWITCHBOARD', 420, 70, DRK, worn=.5); paint('to_tunnel', 'BUS TUNNEL', 420, 70, WHT, worn=.55); paint('aisle_1', 'AISLE 1', 260, 80, DRK, worn=.5); paint('aisle_2', 'AISLE 2', 260, 80, DRK, worn=.5); paint('aisle_3', 'AISLE 3', 260, 80, DRK, worn=.5); paint('insul', 'INSULATED', 330, 64, WHT, worn=.75); paint('volts', '600 V', 220, 80, DRK, 'bold', worn=.5)
    for i in range(1, 10): paint(f'no_{i}', str(i), 110, 150, DRK, worn=.45); paint(f'wn_{i}', str(i), 110, 150, WHT, worn=.5)
    queue.sort(key=lambda q: -q[1].shape[0]); atlas = np.zeros((S, S, 4), np.float32); rects = {}; P = 6; x = y = row = 0
    for name, a in queue:
        h, w = a.shape[:2]
        if x + w + P > S: x = 0; y += row + P; row = 0
        assert y + h <= S, 'atlas is full'
        atlas[y:y + h, x:x + w] = a; rects[name] = [x, y, w, h]; x += w + P; row = max(row, h)
    print('atlas used to', y + row); al = atlas[..., 3] > 8; idx = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); atlas[..., :3] = atlas[idx[0], idx[1], :3]; save('station_signs', atlas / 255, 88); json.dump(dict(size=S, rects=rects), open(f'{HERE}/station_signs.json', 'w'))
