"""Textures of Head Office: board-marked concrete, oiled wood, linoleum, carpet (Poly Haven, CC0), marble and the fronts of cabinets and shelves (made here), and the atlas of
gilt lettering, enamel plates, dials, portraits.
/home/user/.toolchain/bpy/bin/python tools/blender/office/office_tex.py [scans] [made] [signs]
-> public/assets/models/convoy/office_{board,wood,lino,carpet,marble,files,ledgers}_{a,nr}.webp, office_signs.webp; rects of the signs in tools/blender/office/office_signs.json"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/models/convoy'; sys.path.insert(0, f'{ROOT}/tools/textures')
what = sys.argv[1:] or ['scans', 'made', 'signs']; lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)

def save(name, a, q=84):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True)
    print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def normal(h, k=1.0):
    """Normal map (Y up, x and y only) of a height field in pixels."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * k; l = np.sqrt(gx * gx + gy * gy + 1); return np.dstack([.5 - .5 * gx / l, .5 - .5 * gy / l])
def field(n, cell, seed, oct=4):
    """Tiling noise, 0..1, equalised."""
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32)
    for i in range(oct):
        s = max(1.0, cell / 2 ** i); g = nd.gaussian_filter(r.standard_normal((n, n)).astype(np.float32), s, mode='wrap'); o += g / g.std() * .55 ** i
    return (o.ravel().argsort().argsort().reshape(n, n) / (n * n - 1)).astype(np.float32)

if 'scans' in what:
    from ph_fetch import tex
    rd = lambda p, s: np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
    # Concrete keeps the print of the boards it was cast against: relief of a plank wall, colour of a concrete one. 14 boards on 3.2 m.
    n = 1024; w, c = tex('wood_shutter'), tex('concrete_wall_006'); wd, wn, wh = (np.rot90(rd(w[k], n // 2)) for k in ('Diffuse', 'nor_gl', 'Displacement')); wh, wl = wh[..., 0], lum(wd); B = n // 14
    def two(a, s): return np.vstack([np.hstack([np.roll(a, s * i + 97 * j, 1) for i in (0, 1)]) for j in (0, 1)])
    H, Lw = two(wh, 131), two(wl, 131); H = (H - H.mean()) / H.std(); Lw = (Lw - nd.gaussian_filter(Lw, 40, mode='wrap')); cd = lum(rd(c['Diffuse'], n)); cd = cd - .75 * (nd.gaussian_filter(cd, 90, mode='wrap') - cd.mean()); ca = rd(c['arm'], n)
    rr = np.random.default_rng(5); row = np.zeros((n, n), np.float32); edge = np.zeros((n, n), np.float32); yy = np.arange(n); k = 14
    for i in range(k):   # every board a shade of its own, a fin of grout between two
        a, b = round(n * i / k), round(n * (i + 1) / k); row[a:b] += rr.uniform(-.045, .045); cut = rr.integers(0, n); row[a:b, :cut] += rr.uniform(-.03, .03); edge[a:a + 2] = 1; edge[a:b, max(0, cut - 1):cut + 1] = 1
    holes = np.zeros((n, n), np.float32)
    for y in (.25, .75):
        for x in (.125, .625): X, Y = np.meshgrid(np.arange(n), np.arange(n)); holes = np.maximum(holes, np.clip(9 - np.hypot(X - x * n, Y - (round(y * k) + .5) / k * n), 0, 1.5) / 1.5)
    h = nd.gaussian_filter(H, .8) * .9 + row * 30 + edge * 2.2 - holes * 7 + (cd - cd.mean()) * 6; l = .62 + (cd - cd.mean()) * .8 + row * .9 + Lw * .45 - edge * .05 - holes * .28; pits = np.clip((field(n, 1.6, 8, 2) - .987) * 90, 0, 1); h -= pits * 2; l -= pits * .12
    save('office_board_a', np.dstack([l * 1.012, l, l * .972])); save('office_board_nr', np.dstack([normal(h, .55), np.clip(ca[..., 1] * .5 + .42, 0, 1), np.clip(1 - holes * .6 - pits * .4 - edge * .12, 0, 1)]), 86)
    def scan(asset, name, desat, mean, contrast=1.0, size=1024, rot=0, rough=None):
        t = tex(asset); d, nn, arm = (np.rot90(rd(t[k], size), rot) for k in ('Diffuse', 'nor_gl', 'arm')); nn = nn.copy()
        if rot == 1: nn[..., 0], nn[..., 1] = 1 - nn[..., 1].copy(), nn[..., 0].copy()
        q = lum(d)[..., None]; d = q * desat + d * (1 - desat); d = (d - d.mean()) * contrast + mean; r = arm[..., 1] if rough is None else np.clip(rough + (arm[..., 1] - arm[..., 1].mean()), 0, 1); save(name + '_a', d); save(name + '_nr', np.dstack([nn[..., 0], nn[..., 1], r, arm[..., 0]]), 86)
    scan('dark_wood', 'office_wood', .55, .52, 1.25, 1024, 1, .42); scan('linoleum_brown', 'office_lino', .85, .60, 1.2, 512, 0, .34); scan('dirty_carpet', 'office_carpet', .9, .52, .85, 512, 0, .95)

if 'made' in what:
    # Marble: veins are the zero lines of warped noise. One slab of 2.4 m; the material cuts it into flags.
    n = 1024; w1, w2 = field(n, 90, 11, 5) - .5, field(n, 90, 12, 5) - .5; Y, X = np.mgrid[0:n, 0:n].astype(np.float32); warp = lambda f, a: nd.map_coordinates(f, [(Y + w1 * a) % n, (X + w2 * a) % n], order=1, mode='grid-wrap')
    v = np.zeros((n, n), np.float32)
    for s, c, a, k, t in ((21, 150, 110, .9, .012), (22, 110, 90, .55, .008), (23, 70, 60, .3, .008)): f = warp(field(n, c, s, 1), a); v = np.maximum(v, k * np.exp(-np.abs(f - .5) / t) * (.35 + .65 * warp(field(n, 70, s + 30), 80)))
    cloud = warp(field(n, 70, 31), 160); l = .74 + .10 * (cloud - .5) - .40 * v; save('office_marble_a', np.dstack([l + .03 * v, l + .012 * v, l * .985])); g = field(n, 1.2, 40, 2); save('office_marble_nr', np.dstack([np.full((n, n, 2), .5, np.float32), .16 + .10 * g + .12 * v, np.ones((n, n))]), 86)
    # Fronts of filing cabinets: 4 x 4 drawers of 0.5 x 0.36 m. Painted steel, a brass card holder and a cup pull each.
    def draw(w, h, k=2): return Image.new('F', (w * k, h * k), 0), k
    n = 1024; k = 2; N = n * k; hg = Image.new('L', (N, N), 90); al = Image.new('L', (N, N), 150); me = Image.new('L', (N, N), 0); dh, da, dm = ImageDraw.Draw(hg), ImageDraw.Draw(al), ImageDraw.Draw(me); rr = random.Random(3); S = N // 4; ft = lambda s, f='BarlowCondensed-SemiBold': ImageFont.truetype(f'/home/user/.toolchain/fonts/{f}.ttf', s)
    for j in range(4):
        for i in range(4):
            x, y = i * S, j * S; t = rr.randint(-9, 9); dh.rectangle([x, y, x + S, y + S], fill=30); da.rectangle([x, y, x + S, y + S], fill=58); m = 9; q = rr.choice((0, 0, 0, 26)); dh.rounded_rectangle([x + m, y + m, x + S - m, y + S - m], 10, fill=122 + q); dh.rounded_rectangle([x + m + 22, y + m + 26, x + S - m - 22, y + S - m - 26], 8, fill=112 + q); da.rounded_rectangle([x + m, y + m, x + S - m, y + S - m], 10, fill=150 + t)
            cx = x + S // 2; cw, ch = 88, 50; cy = y + 150; dh.rounded_rectangle([cx - cw - 10, cy - ch - 10, cx + cw + 10, cy + ch + 10], 8, fill=175 + q); dm.rounded_rectangle([cx - cw - 10, cy - ch - 10, cx + cw + 10, cy + ch + 10], 8, fill=255); da.rounded_rectangle([cx - cw - 10, cy - ch - 10, cx + cw + 10, cy + ch + 10], 8, fill=150)
            dh.rectangle([cx - cw, cy - ch, cx + cw, cy + ch], fill=150 + q); dm.rectangle([cx - cw, cy - ch, cx + cw, cy + ch], fill=0); da.rectangle([cx - cw, cy - ch, cx + cw, cy + ch], fill=rr.randint(196, 226)); s = rr.choice(('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'W')); da.text((cx, cy), f'{s}{rr.randint(100, 989)}', font=ft(74), fill=44, anchor='mm')
            py = y + 330; dm.rounded_rectangle([cx - 100, py - 34, cx + 100, py + 44], 34, fill=255); da.rounded_rectangle([cx - 100, py - 34, cx + 100, py + 44], 34, fill=140); dh.rounded_rectangle([cx - 100, py - 34, cx + 100, py + 44], 34, fill=205 + q); dh.rounded_rectangle([cx - 86, py + 8, cx + 86, py + 52], 20, fill=36); da.rounded_rectangle([cx - 80, py + 22, cx + 80, py + 50], 14, fill=46)
    rs = lambda im: np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255; H, A, M = rs(hg), rs(al), rs(me); wear = field(n, 5, 71); A = A * (.93 + .14 * field(n, 50, 72)) - .05 * np.clip((wear - .9) * 12, 0, 1) * (1 - M); tint = np.dstack([A, A, A]); tint = tint * (1 - M[..., None]) + M[..., None] * np.dstack([A * 1.12, A * .86, A * .46]); save('office_files_a', tint); occ = np.clip(1 - 2.2 * np.clip(nd.gaussian_filter(H, 7, mode='wrap') - H, 0, 1), 0, 1); save('office_files_nr', np.dstack([normal(nd.gaussian_filter(H, .9, mode='wrap') * 16, .8), np.clip(.46 - .16 * M + .14 * wear, 0, 1), occ]), 86)
    # Shelves of ledgers and box files: five shelves on 1.8 m, 2 m long.
    hg = Image.new('L', (N, N), 20); al = Image.new('RGB', (N, N), (20, 17, 14)); dh, da = ImageDraw.Draw(hg), ImageDraw.Draw(al); R = N // 5; P = N / 2.0   # pixels a metre along
    INK = [(92, 34, 26), (44, 56, 46), (38, 44, 62), (104, 82, 52), (120, 104, 78), (70, 48, 34), (54, 52, 50)]
    for j in range(5):
        y0, y1 = j * R, (j + 1) * R; dh.rectangle([0, y1 - 44, N, y1], fill=215); da.rectangle([0, y1 - 44, N, y1], fill=(112, 112, 106)); da.rectangle([0, y1 - 12, N, y1], fill=(60, 60, 56)); x = 0
        while x < N:
            kind = rr.random(); run = rr.randint(3, 9); ink = rr.choice(INK)
            if kind < .16: x += rr.randint(20, 90); continue
            for _ in range(run):
                if kind < .62: w = int(rr.uniform(.030, .062) * P); h = int(R * rr.uniform(.66, .80)); lean = 0
                else: w = int(rr.uniform(.07, .10) * P); h = int(R * .78); lean = 0
                if x + w > N: x = N; break
                t = rr.uniform(.8, 1.15); col = tuple(int(c * t) for c in ink); top = y1 - 44 - h; z = rr.randint(110, 165); dh.rounded_rectangle([x + 2, top, x + w - 2, y1 - 44], 10 if kind < .62 else 3, fill=z); da.rounded_rectangle([x + 2, top, x + w - 2, y1 - 44], 6, fill=col); lab = (206, 194, 160)
                if kind < .62: [da.rectangle([x + 4, top + q, x + w - 4, top + q + 5], fill=(158, 124, 60)) for q in (26, 40, h - 40)]; da.rectangle([x + 8, top + 70, x + w - 8, top + 150], fill=lab)
                else: da.rectangle([x + 12, top + 34, x + w - 12, top + 110], fill=lab); da.ellipse([x + w // 2 - 20, y1 - 130, x + w // 2 + 20, y1 - 90], fill=(20, 18, 16), outline=(150, 126, 70), width=6); dh.ellipse([x + w // 2 - 20, y1 - 130, x + w // 2 + 20, y1 - 90], fill=60); [da.line([x + 20, top + 52 + 16 * q, x + w - 24, top + 52 + 16 * q], fill=(80, 70, 60), width=4) for q in range(3)]
                x += w
            x += rr.choice((0, 0, 8, 30))
    H, A = rs(hg), np.asarray(al.resize((n, n), Image.LANCZOS), np.float32) / 255; A = A * (.86 + .28 * field(n, 24, 81))[..., None]; occ = np.clip(1 - 1.7 * np.clip(nd.gaussian_filter(H, 12, mode='wrap') - H, 0, 1), .1, 1); save('office_ledgers_a', A); save('office_ledgers_nr', np.dstack([normal(nd.gaussian_filter(H, 1.0, mode='wrap') * 16, .7), np.full((n, n), .62, np.float32) + .1 * field(n, 6, 82), occ]), 86)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(4)
    INKB, WHITE, RED, BLACK, YEL, CREAM, PAPER, GILT, GREEN = (18, 34, 92), (232, 229, 217), (146, 34, 24), (18, 18, 20), (226, 160, 30), (222, 211, 184), (212, 202, 172), (204, 158, 74), (26, 56, 46); queue = []
    detail = np.asarray(Image.open(f'{ROOT}/public/assets/textures/wear_detail.webp').convert('RGBA'), np.float32) / 255
    def noise(k, h, w): oy, ox = random.randrange(1024), random.randrange(1024); return np.tile(np.roll(detail[..., k], (oy, ox), (0, 1)), (3, 3))[:h, :w]
    def spaced(d, s, ft, sp): return sum(d.textlength(c, font=ft) for c in s) + sp * (len(s) - 1)
    def fit(d, s, f, w, h, sp=0):
        z = int(h * 1.35)
        while z > 7:
            q = font(f, z); b = d.textbbox((0, 0), s, font=q)
            if spaced(d, s, q, sp * z) <= w and b[3] - b[1] <= h: break
            z -= 1
        return q, sp * z
    def put(d, s, q, x, y, fill, sp=0):
        b = d.textbbox((0, 0), s, font=q); X = x - spaced(d, s, q, sp) / 2; yy = y - (b[1] + b[3]) / 2
        for c in s: d.text((X, yy), c, font=q, fill=fill); X += d.textlength(c, font=q) + sp
    def gilt(name, s, w, h, f='bold', sp=.12, rule=False, col=GILT):
        """Gold leaf lettering: a lit upper half, a dark rim, a leaf here and there gone."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); L = s if isinstance(s, list) else [s]
        for i, t in enumerate(L): q, z = fit(d, t, f, w * k * .94, h * k / len(L) * (.62 if rule else .74), sp); put(d, t, q, w * k / 2, h * k * (i + .5) / len(L), 255, z)
        if rule: [d.rectangle([w * k * .03, y, w * k * .97, y + 5], fill=255) for y in (6, h * k - 12)]
        rim = im.filter(ImageFilter.MaxFilter(7)); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; r = np.asarray(rim.resize((w, h), Image.LANCZOS), np.float32) / 255; g = np.linspace(1.18, .72, h)[:, None] * (.88 + .24 * noise(0, h, w)); g = g * np.where((np.linspace(0, 1, h)[:, None] > .5), .9, 1.06)
        gone = np.clip((noise(1, h, w) - .965) / .02, 0, 1); rgb = np.array(col, np.float32) * g[..., None] * a[..., None] + np.array([26, 18, 10], np.float32) * (1 - a[..., None]); queue.append((name, np.dstack([rgb, np.maximum(a, r * .8) * (1 - gone) * 255])))
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.012, round_=.05, frame=True, sp=.04):
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; r = m * round_; pad = m * .09; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], r, fill=(*bg, 255))
        if frame: d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], r * .7, outline=(*fg, 255), width=max(3, int(pad * .2)))
        y = pad
        if head: hh = h * k * .26; d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], r * .6, fill=(*head[0], 255)); q, z = fit(d, head[1], 'bold', w * k - 3 * pad, hh * .55, sp); put(d, head[1], q, w * k / 2, (hh + pad * .85) / 2, (*(BLACK if head[0] == YEL else WHITE), 255), z); y = hh + pad * .5
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q_ in zip(lines, sz): b = H * q_ / sum(sz); q, z = fit(d, s, f, w * k - 2.6 * pad, b * .68, sp); put(d, s, q, w * k / 2, y + b / 2, (*fg, 255), z); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); c = np.clip((noise(1, h, w) - (1 - chips - .1 * np.exp(-rim / 4))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([60, 40, 26]) * c; a[..., :3] *= 1 - .10 * noise(3, h, w)[..., None]; queue.append((name, a))
    def paper(name, w, h, head, lines, small=0, ink=BLACK, bg=PAPER):
        k = 2; im = Image.new('RGBA', (w * k, h * k), (*bg, 255)); d = ImageDraw.Draw(im); pad = w * k * .08; y = pad; hh = h * k * .11
        if head: q, z = fit(d, head, 'bold', w * k - 2 * pad, hh * .8, .05); put(d, head, q, w * k / 2, y + hh / 2, (*ink, 255), z); y += hh; d.rectangle([pad, y, w * k - pad, y + 4], fill=(*ink, 255)); y += pad * .5
        for s in lines: b = h * k * .085; q, z = fit(d, s, 'semi', w * k - 2 * pad, b * .62); put(d, s, q, w * k / 2, y + b / 2, (*ink, 255), z); y += b
        y += pad * .3; g = tuple(int(b + (i - b) * .7) for b, i in zip(bg, ink))
        for i in range(small):
            if y > h * k - pad * 1.4: break
            x = pad; end = w * k - pad - (random.random() * w * k * .5 if i % 5 == 4 else 0)
            while x < end: l = random.uniform(.02, .09) * w * k; d.rectangle([x, y, min(end, x + l), y + 5], fill=(*g, 255)); x += l + 7
            y += 14 if i % 5 != 4 else 24
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); a[..., :3] *= (.9 + .16 * noise(0, h, w))[..., None]; queue.append((name, a))
    def raw(name, im): queue.append((name, np.asarray(im.convert('RGBA'), np.float32).copy()))
    gilt('head_office', 'HEAD OFFICE', 1100, 150, sp=.22); gilt('motto', 'EVERY MINUTE IS MINUTED', 940, 74, 'semi', .2); gilt('records', 'RECORDS', 560, 116, sp=.26); gilt('counting', 'COUNTING HOUSE', 860, 116, sp=.2); gilt('boardroom', 'THE BOARDROOM', 860, 116, sp=.2); gilt('enquiries', 'ENQUIRIES', 520, 96, sp=.2, rule=True)
    for n, s in dict(g_secretary='SECRETARY', g_accounts='ACCOUNTS', g_wages='WAGES', g_deductions='DEDUCTIONS', g_audit='AUDIT', g_dispatch='DISPATCH', g_private='PRIVATE', g_towns='TOWNS', g_persons='PERSONS', g_salt='SALT', g_lines='LINES', g_silence='SILENCE', g_noentry='NO ADMITTANCE', g_registrar='REGISTRAR', g_cashier='CASHIER', g_board='BOARD ONLY').items(): gilt(n, s, 300, 56, sp=.14)
    for i in range(5): gilt(f'level_{i}', 'G1234'[i], 104, 120, 'bold', 0)
    for c in 'abcdefghj': plate(f'hoist_{c}', 190, 110, INKB, CREAM, ['HOIST', c.upper()], [1, 1.7])
    plate('load', 300, 190, WHITE, BLACK, ['GOODS ONLY', 'NO PERSONS', '40 CWT'], head=(YEL, 'HOIST')); plate('clear', 330, 190, YEL, BLACK, ['STAND CLEAR', 'OF THE PIT'], [1, 1]); plate('stacks', 330, 200, WHITE, BLACK, ['WHEN THE BELL RINGS', 'LEAVE THE AISLE'], head=(RED, 'ROLLING STACKS')); plate('pater', 330, 200, WHITE, BLACK, ['DOES NOT STOP', 'DOES NOT WAIT'], head=(INKB, 'PATERNOSTER')); plate('visitors', 420, 200, INKB, CREAM, ['VISITORS ARE RECEIVED', 'BY APPOINTMENT', 'THERE ARE NO APPOINTMENTS'], [1, 1, .8]); plate('silence', 300, 90, INKB, CREAM, ['SILENCE']); plate('time', 420, 130, INKB, CREAM, ["THE TIME IS THE COMPANY'S"]); plate('tube', 210, 90, BLACK, CREAM, ['MESSAGES ONLY']); plate('exit', 260, 90, INKB, CREAM, ['NO WAY OUT'])
    for r in ('A - C', 'D - G', 'H - L', 'M - P', 'Q - S', 'T - Z', 'CLOSED', 'PENDING', 'DISCONTINUED'): plate('f_' + r.replace(' ', '').replace('-', '').lower(), 170, 62, CREAM, BLACK, [r], frame=False, chips=.0)
    paper('minutes', 230, 320, 'MINUTES', ['1. APOLOGIES', '2. NONE RECEIVED', '3. MOTION CARRIED'], 18); paper('sheet_1', 200, 280, '', [], 30); paper('sheet_2', 200, 280, 'ACCOUNT', ['BASIN NINE'], 24, RED); paper('sheet_3', 200, 280, 'FORM 9', [], 26, INKB, (220, 218, 206)); paper('agenda', 230, 320, 'AGENDA', ['THE TIMETABLE', 'TO BE RESUMED', 'UNMANNED', 'ANY OTHER BUSINESS'], 10, INKB, (226, 222, 208)); paper('notice', 300, 220, 'ALL STAFF', ['HAVE BEEN THANKED'], 5, BLACK)
    # The dial of every clock in the house.
    D = 400; k = 2; im = Image.new('RGBA', (D * k, D * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = D * k / 2; d.ellipse([0, 0, D * k - 1, D * k - 1], fill=(226, 218, 196, 255)); d.ellipse([c * .06, c * .06, c * 1.94, c * 1.94], outline=(24, 22, 20, 255), width=7); d.ellipse([c * .17, c * .17, c * 1.83, c * 1.83], outline=(24, 22, 20, 255), width=4)
    for i in range(60):
        t = math.tau * i / 60; r0, r1 = (.72, .94) if i % 5 == 0 else (.86, .94); w = 22 if i % 5 == 0 else 5; d.line([c + math.sin(t) * c * r0, c - math.cos(t) * c * r0, c + math.sin(t) * c * r1, c - math.cos(t) * c * r1], fill=(24, 22, 20, 255), width=w)
    q, z = fit(d, 'COMPANY TIME', 'semi', c * .62, c * .09, .12); put(d, 'COMPANY TIME', q, c, c * 1.34, (24, 22, 20, 255), z); raw('dial', im.resize((D, D), Image.LANCZOS))
    # The company seal: a wheel, a scale, a ring of words.
    D = 340; im = Image.new('L', (D * k, D * k), 0); d = ImageDraw.Draw(im); c = D * k / 2
    for r, w in ((.98, 14), (.74, 7), (.36, 9)): d.ellipse([c - c * r, c - c * r, c + c * r, c + c * r], outline=255, width=w)
    for i in range(12): t = math.tau * i / 12; d.line([c + math.sin(t) * c * .36, c - math.cos(t) * c * .36, c + math.sin(t) * c * .72, c - math.cos(t) * c * .72], fill=255, width=9)
    d.ellipse([c - c * .1, c - c * .1, c + c * .1, c + c * .1], fill=255); word = 'MERIDIAN COMPANY · HEAD OFFICE · '; q = font('bold', 74)
    for i, ch in enumerate(word): t = math.tau * i / len(word); g = Image.new('L', (120, 120), 0); ImageDraw.Draw(g).text((60, 60), ch, font=q, fill=255, anchor='mm'); g = g.rotate(-math.degrees(t), resample=Image.BICUBIC); im.paste(255, (int(c + math.sin(t) * c * .86 - 60), int(c - math.cos(t) * c * .86 - 60)), g)
    a = np.asarray(im.resize((D, D), Image.LANCZOS), np.float32) / 255; g = np.linspace(1.15, .75, D)[:, None] * (.9 + .2 * noise(0, D, D)); queue.append(('seal', np.dstack([np.array(GILT, np.float32) * g[..., None], a * 255])))
    # Past chairmen: the same chair, nobody in it, in three different centuries.
    for i, (bg, w_) in enumerate((((44, 34, 24), 1.0), ((30, 38, 36), 1.12), ((46, 26, 22), .9))):
        w, h = 260, 340; im = Image.new('RGB', (w * k, h * k), bg); d = ImageDraw.Draw(im); X = w * k / 2; Y = h * k; b = 78 * w_ * k / 2; dk = tuple(int(v * .45) for v in bg); br = (118, 74, 40)
        glow = Image.new('L', im.size, 0); ImageDraw.Draw(glow).ellipse([X - 170, Y * .08, X + 170, Y * .72], fill=130); im.paste((112, 88, 58), (0, 0), glow.filter(ImageFilter.GaussianBlur(70))); d = ImageDraw.Draw(im); d.rectangle([0, Y * .86, w * k, Y], fill=dk); d.rounded_rectangle([X - b, Y * .17, X + b, Y * .66], 34, fill=tuple(int(v * .5) for v in br)); d.rounded_rectangle([X - b * .74, Y * .22, X + b * .74, Y * .6], 26, fill=br); d.rectangle([X - b * 1.25, Y * .6, X + b * 1.25, Y * .69], fill=tuple(int(v * .8) for v in br)); [d.rectangle([X + s * b * 1.25 - 12, Y * .47, X + s * b * 1.25 + 12, Y * .9], fill=tuple(int(v * .42) for v in br)) for s in (-1, 1)]
        d.ellipse([X - b * .2, Y * .1, X + b * .2, Y * .1 + b * .4], outline=(150, 112, 56), width=8); im = im.filter(ImageFilter.GaussianBlur(3)); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) * (.82 + .3 * noise(0, h, w))[..., None] * (.9 + .2 * noise(2, h, w))[..., None]; queue.append((f'portrait_{i + 1}', np.dstack([a, np.full((h, w), 255, np.float32)])))
    # The line, as Head Office sees it.
    w, h = 620, 400; im = Image.new('RGB', (w * k, h * k), (206, 192, 156)); d = ImageDraw.Draw(im); r = random.Random(8); d.rectangle([16, 16, w * k - 16, h * k - 16], outline=(60, 48, 34), width=5); p = [(120, 640), (330, 520), (470, 540), (640, 380), (820, 360), (980, 220), (1130, 130)]
    for _ in range(26): x, y = r.uniform(40, w * k - 40), r.uniform(120, h * k - 40); [d.arc([x - q, y - q * .5, x + q, y + q * .5], 200, 340, fill=(170, 150, 112), width=3) for q in range(24, 90, 18)]
    d.line(p, fill=(140, 34, 24), width=13, joint='curve')
    for (x, y), s in zip(p, ('', 'THE FLATS', '', 'TERMINUS', '', 'BASIN NINE', 'HEAD OFFICE')): d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(232, 224, 200), outline=(40, 30, 24), width=6); d.text((x + 24, y + 12) if s != 'HEAD OFFICE' else (x - 190, y - 20), s, font=font('semi', 34), fill=(40, 30, 24))
    q, z = fit(d, 'THE COMPANY LINE', 'bold', 500, 50, .1); put(d, 'THE COMPANY LINE', q, 330, 80, (40, 30, 24), z); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) * (.88 + .2 * noise(0, h, w))[..., None]; queue.append(('map', np.dstack([a, np.full((h, w), 255, np.float32)])))
    queue.sort(key=lambda q: (-q[1].shape[0], -q[1].shape[1])); atlas = np.zeros((S, S, 4), np.float32); y = 0; rects = {}; shelves = []
    for n, a in queue:
        h, w = a.shape[:2]; g = next((s for s in shelves if s[1] >= h and s[2] + w <= S), None)
        if not g: assert y + h <= S, f'atlas full at {n}'; g = [y, h, 0]; shelves.append(g); y += h + 6
        atlas[g[0]:g[0] + h, g[2]:g[2] + w] = a; rects[n] = [g[2], g[0], w, h]; g[2] += w + 6
    a = atlas[..., 3:] / 255; c = atlas[..., :3] * a; bl, bw = np.dstack([nd.gaussian_filter(c[..., i], 6) for i in range(3)]), nd.gaussian_filter(a[..., 0], 6)[..., None]; rgb = np.where(a > .02, atlas[..., :3], np.where(bw > 1e-4, bl / np.maximum(bw, 1e-4), 128))
    Image.fromarray(np.dstack([rgb, atlas[..., 3]]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/office_signs.webp', quality=86, method=6, exact=True); json.dump(dict(size=S, rects=rects), open(f'{HERE}/office_signs.json', 'w')); print('signs', len(rects), f'{y}/{S}', os.path.getsize(f'{OUT}/office_signs.webp') // 1024, 'KB')
