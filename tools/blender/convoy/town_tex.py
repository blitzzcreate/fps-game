"""Textures of Basin Nine: scans (salt block, limewash, setts, flagstones, brick; Poly Haven, CC0) and the atlas of enamel signs, posters and lettering.
/home/user/.toolchain/bpy/bin/python tools/blender/convoy/town_tex.py [scans] [signs]
-> public/assets/models/convoy/town_{block,plaster,sett,flag,brick}_{a,nr}.webp, town_signs.webp; rects of the signs in tools/blender/convoy/town_signs.json"""
import json, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/models/convoy'; sys.path.insert(0, f'{ROOT}/tools/textures')
what = sys.argv[1:] or ['scans', 'signs']; lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)

def save(name, a, q=84):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True)
    print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')

if 'scans' in what:
    from ph_fetch import tex
    rd = lambda p, s: np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
    def scan(asset, name, desat, mean, flat=0, contrast=1.0, size=1024, lift=0):
        """mean: brightness the albedo is brought to (sRGB), the paint colour of the material decides the tone. flat: how much of the large blotches to remove.
        lift: raise the darkest parts (moss, holes) towards the mean: nothing green or black grows on salt."""
        t = tex(asset); d, n, arm = (rd(t[k], size) for k in ('Diffuse', 'nor_gl', 'arm')); l = lum(d)[..., None]; d = l * desat + d * (1 - desat)
        if flat: low = np.dstack([nd.gaussian_filter(d[..., i], size / 7, mode='wrap') for i in range(3)]); d = d - flat * (low - low.mean((0, 1)))
        m = d.mean()
        if lift: d = np.where(d < m, m + (d - m) * (1 - lift), d)
        d = (d - d.mean()) * contrast + mean
        save(name + '_a', d); save(name + '_nr', np.dstack([n[..., 0], n[..., 1], arm[..., 1], arm[..., 0]]), 86)
    scan('white_sandstone_bricks_03', 'town_block', .8, .69, .5, .72, lift=.25)
    scan('white_rough_plaster', 'town_plaster', .75, .70, .65, .38, lift=.5)
    scan('cobblestone_square', 'town_sett', .7, .62, .4, .85, lift=.2)
    scan('large_grey_tiles', 'town_flag', .7, .64, .5, .8, lift=.3, size=512)
    scan('red_brick_03', 'town_brick', .55, .58, .4, .9, size=512)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular')
    font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(9)
    BLUE, WHITE, RED, BLACK, YEL, GREEN, CREAM, PAPER, OXIDE = (18, 40, 92), (232, 229, 217), (150, 34, 22), (18, 19, 21), (232, 172, 22), (24, 62, 50), (222, 211, 184), (214, 203, 172), (122, 48, 30)
    detail = np.asarray(Image.open(f'{ROOT}/public/assets/textures/wear_detail.webp').convert('RGBA'), np.float32) / 255; queue = []
    def noise(k, h, w): oy, ox = random.randrange(1024), random.randrange(1024); return np.tile(np.roll(detail[..., k], (oy, ox), (0, 1)), (3, 3))[:h, :w]
    def fit(d, s, f, w, h):
        z = int(h * 1.35)
        while z > 7:
            b = d.textbbox((0, 0), s, font=font(f, z))
            if b[2] - b[0] <= w and b[3] - b[1] <= h: break
            z -= 1
        return font(f, z)
    def centred(d, s, ft, x, y, fill): b = d.textbbox((0, 0), s, font=ft); d.text((x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), s, font=ft, fill=fill)
    def enamel(name, w, h, bg, fg, lines, sizes=None, head=None, frame=True, f='bold', chips=.03, round_=.07):
        """Enamelled plate: rounded, framed, screw holes, glaze chipped to rust at the rim. head: (colour, text) of a band across the top."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; r = m * round_; pad = m * .09
        d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], r, fill=(70, 34, 18, 255)); d.rounded_rectangle([3, 3, w * k - 4, h * k - 4], r, fill=(*bg, 255))
        if frame: d.rounded_rectangle([pad * .55, pad * .55, w * k - pad * .55, h * k - pad * .55], r * .7, outline=(*fg, 255), width=max(3, int(pad * .22)))
        y = pad
        if head: hh = h * k * .28; d.rounded_rectangle([pad * .55, pad * .55, w * k - pad * .55, hh + pad * .3], r * .6, fill=(*head[0], 255)); centred(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .55), w * k / 2, (hh + pad * .85) / 2, (*(BLACK if head[0] == YEL else WHITE), 255)); y = hh + pad * .5
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); centred(d, s, fit(d, s, f, w * k - 2.6 * pad, b * .7), w * k / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32)
        c = np.clip((noise(1, h, w) - (1 - chips - .2 * np.exp(-rim / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([72, 36, 22]) * c; a[..., :3] *= 1 - .14 * noise(3, h, w)[..., None]
        queue.append((name, a))
    def paper(name, w, h, head, lines, small=0, ink=BLACK, bg=PAPER):
        """Bill pasted on a wall: a heading, some lines, and body text too small for anybody to read."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (*bg, 255)); d = ImageDraw.Draw(im); pad = w * k * .07; y = pad
        hh = h * k * .16; centred(d, head, fit(d, head, 'bold', w * k - 2 * pad, hh * .8), w * k / 2, y + hh / 2, (*ink, 255)); y += hh; d.rectangle([pad, y, w * k - pad, y + 4], fill=(*ink, 255)); y += pad * .6
        for s in lines: b = h * k * .1; centred(d, s, fit(d, s, 'semi', w * k - 2 * pad, b * .62), w * k / 2, y + b / 2, (*ink, 255)); y += b
        y += pad * .4; g = tuple(int(b + (i - b) * .7) for b, i in zip(bg, ink))
        for i in range(small):
            if y > h * k - pad * 1.6: break
            x = pad; end = w * k - pad - (random.random() * w * k * .5 if i % 5 == 4 else 0)
            while x < end: l = random.uniform(.02, .09) * w * k; d.rectangle([x, y, min(end, x + l), y + 5], fill=(*g, 255)); x += l + 7
            y += 13 if i % 5 != 4 else 22
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32)
        n = noise(0, h, w); a[..., :3] *= (.86 + .2 * n)[..., None] * (1 - .25 * noise(3, h, w)[..., None]); a[..., 3] *= np.clip((rim - 5 * noise(1, h, w) + 1) / 1.5, 0, 1); queue.append((name, a))
    def stencil(name, s, size, col, f='st', wear=.16):
        ft = font(f, size); d = ImageDraw.Draw(Image.new('L', (4, 4))); b = d.textbbox((0, 0), s, font=ft); im = Image.new('RGBA', (int(b[2] - b[0] + 12), int(b[3] - b[1] + 12)), (*col, 0)); ImageDraw.Draw(im).text((6 - b[0], 6 - b[1]), s, font=ft, fill=(*col, 255))
        a = np.asarray(im, np.float32).copy(); h, w = a.shape[:2]; a[..., 3] *= np.clip((1 - wear - noise(1, h, w)) / .05 + .5, 0, 1); queue.append((name, a))
    enamel('basin', 1000, 170, BLUE, WHITE, ['BASIN NINE'], round_=.1); enamel('hall', 880, 170, BLUE, CREAM, ['PAY HALL'], chips=.015); enamel('store', 760, 130, OXIDE, CREAM, ['COMPANY STORE']); enamel('canteen', 620, 130, GREEN, CREAM, ['CANTEEN No. 2'])
    enamel('works', 620, 130, BLUE, WHITE, ['BRINE WORKS']); enamel('square', 560, 110, BLUE, WHITE, ['COMPANY SQUARE']); enamel('rows', 420, 110, BLUE, WHITE, ['THE ROWS'])
    for n, s in (('st_market', 'MARKET STREET'), ('st_first', 'FIRST ROW'), ('st_second', 'SECOND ROW'), ('st_pump', 'PUMP COURT'), ('st_works', 'WORKS ROAD')): enamel(n, 330, 74, BLUE, WHITE, [s])
    enamel('curfew', 420, 210, WHITE, BLACK, ['ALL RESIDENTS INDOORS', 'WHEN THE CHIME SOUNDS'], head=(RED, 'CURFEW')); enamel('closed', 330, 100, RED, WHITE, ['CLOSED BY ORDER']); enamel('water', 300, 170, WHITE, BLACK, ['ONE PAIL', 'EACH HOUSEHOLD'], head=(BLUE, 'WATER'))
    enamel('drop', 330, 210, WHITE, BLACK, ['KEEP CLEAR', 'BELOW LOADS'], head=(YEL, 'ROPEWAY')); enamel('noride', 200, 110, YEL, BLACK, ['NO RIDING']); enamel('brine', 330, 210, WHITE, BLACK, ['HOT BRINE', '104 °C'], head=(RED, 'DANGER')); enamel('steam', 330, 210, WHITE, BLACK, ['STEAM VENTS', 'STAND CLEAR'], head=(RED, 'DANGER')); enamel('credit', 330, 170, CREAM, GREEN, ['CREDIT IS', 'A PRIVILEGE'])
    enamel('salt', 330, 170, BLUE, WHITE, ['SALT IS TIME', 'TIME IS SALT']); enamel('paid', 420, 150, BLUE, CREAM, ['WAGES ARE PAID', 'LESS DEDUCTIONS']); enamel('tickets', 260, 84, GREEN, CREAM, ['TICKETS']); enamel('whistle', 420, 96, BLACK, YEL, ['WORKS WHISTLE'])
    for i in range(1, 5): enamel(f'boiler_{i}', 200, 90, BLACK, CREAM, [f'BOILER {i}'])
    for i in range(1, 7): enamel(f'window_{i}', 84, 84, WHITE, BLACK, [str(i)])
    for i in range(1, 41): enamel(f'no_{i}', 62, 62, BLUE, WHITE, [str(i)], frame=False, round_=.2, chips=.02)
    enamel('regulations', 300, 420, CREAM, BLACK, ['1. DOORS ARE THE', "COMPANY'S.", '2. SO ARE WINDOWS.', '3. NOISE IS METERED.', '4. COMPLAINTS ARE', 'CHARGED BY THE LINE.', '5. CHILDREN COUNT.'], head=(GREEN, 'REGULATIONS'), f='semi')
    paper('bill_rules', 210, 300, 'BY ORDER', ['HOUSEHOLDS IN ARREARS', 'WILL BE COLLECTED'], 22); paper('bill_arrears', 210, 300, 'ARREARS', ['BASIN NINE  17 WEEKS'], 26, RED); paper('bill_shift', 230, 300, 'SHIFT LIST', ['A   04:00     B   12:00', 'C   20:00     D   ALWAYS'], 20); paper('bill_concert', 210, 300, 'CONCERT', ['WORKS BAND', 'THURSDAY', 'ATTENDANCE IS NOTED'], 8, GREEN); paper('bill_lost', 170, 230, 'LOST', ['GREY CAT', 'ANSWERS TO "TARE"'], 5, bg=(206, 206, 196)); paper('menu', 170, 260, 'TODAY', ['BREAD', 'SOUP', 'BREAD IN SOUP', 'COFFEE (HOT)'], 0, WHITE, (32, 40, 36)); paper('timetable', 300, 400, 'DEPARTURES', ['ALL TRAINS   ON TIME'], 30)
    for c in '0123456789': stencil(f'big_{c}', c, 210, (92, 52, 40), wear=.24)
    stencil('st_salt', 'SALT', 130, OXIDE, 'st', .2); stencil('st_b9', 'B 9', 110, WHITE, 'st', .2); stencil('st_scrip', 'SCRIP ONLY', 70, WHITE, 'bold', .14); stencil('st_company', 'PROPERTY OF THE COMPANY', 46, (60, 44, 34), 'bold', .12); stencil('st_ropeway', 'LOOK UP', 150, YEL, 'st', .2); stencil('st_queue', 'QUEUE HERE', 110, WHITE, 'st', .24); stencil('st_brick', 'BASIN NINE  BRINE WORKS', 170, CREAM, 'bold', .24); stencil('st_closed', 'STREET CLOSED', 170, WHITE, 'st', .16); stencil('st_ledger', 'EVERY HOUSE AN ACCOUNT', 120, BLUE, 'bold', .3)
    queue.sort(key=lambda q: (-q[1].shape[0], -q[1].shape[1])); atlas = np.zeros((S, S, 4), np.float32); x = y = row = 0; rects = {}
    shelves = []   # first fit on shelves
    for n, a in queue:
        h, w = a.shape[:2]; g = next((s for s in shelves if s[1] >= h and s[2] + w <= S), None)
        if not g: assert y + h <= S, f'atlas full at {n}'; g = [y, h, 0]; shelves.append(g); y += h + 6
        atlas[g[0]:g[0] + h, g[2]:g[2] + w] = a; rects[n] = [g[2], g[0], w, h]; g[2] += w + 6
    a = atlas[..., 3:] / 255; c = atlas[..., :3] * a   # bleed colour into the transparent parts, or the mips get dark rims
    bl, bw = np.dstack([nd.gaussian_filter(c[..., i], 6) for i in range(3)]), nd.gaussian_filter(a[..., 0], 6)[..., None]; rgb = np.where(a > .02, atlas[..., :3], np.where(bw > 1e-4, bl / np.maximum(bw, 1e-4), 128))
    Image.fromarray(np.dstack([rgb, atlas[..., 3]]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/town_signs.webp', quality=86, method=6, exact=True)
    json.dump(dict(size=S, rects=rects), open(f'{HERE}/town_signs.json', 'w')); print('signs', len(rects), f'{y}/{S}', os.path.getsize(f'{OUT}/town_signs.webp') // 1024, 'KB')
