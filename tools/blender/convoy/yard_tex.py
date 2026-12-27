"""Textures of the Terminus: scans (concrete, sleeper timber, cinders; Poly Haven, CC0) and the atlas of enamel signs and lettering.
/home/user/.toolchain/bpy/bin/python tools/blender/convoy/yard_tex.py [scans] [signs]
-> public/assets/models/convoy/yard_{concrete,wood,cinder}_{a,nr}.webp, yard_signs.webp; rects of the signs in tools/blender/convoy/yard_signs.json"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/models/convoy'; sys.path.insert(0, f'{ROOT}/tools/textures')
what = sys.argv[1:] or ['scans', 'signs']; lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)
def save(name, a, q=86): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6, exact=True); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
if 'scans' in what:
    from ph_fetch import tex
    rd = lambda p, s=1024: np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
    def scan(asset, name, desat, mean, flat=0, contrast=1.0, rot=False, size=1024):
        """mean: brightness the albedo is brought to (sRGB), so that the paint colour of the material decides the tone. flat: how much of the large blotches to remove."""
        t = tex(asset); d, n, arm = (rd(t[k], size) for k in ('Diffuse', 'nor_gl', 'arm')); l = lum(d)[..., None]; d = l * desat + d * (1 - desat)
        if flat: low = np.dstack([nd.gaussian_filter(d[..., i], size / 7, mode='wrap') for i in range(3)]); d = d - flat * (low - low.mean((0, 1)))
        d = (d - d.mean((0, 1)).mean()) * contrast + mean
        if rot: d, arm = (np.rot90(x) for x in (d, arm)); n = np.rot90(n).copy(); n[..., 0], n[..., 1] = 1 - n[..., 1].copy(), n[..., 0].copy()
        save(name + '_a', d); save(name + '_nr', np.dstack([n[..., 0], n[..., 1], arm[..., 1], arm[..., 0]]), 88)
    scan('concrete_layers_02', 'yard_concrete', .6, .68, .35, 1.25); scan('rough_wood', 'yard_wood', .35, .62, .5, 1.25); scan('gravel_stones', 'yard_cinder', .3, .62, .5, 1.5, size=512)
if 'signs' in what:
    S = 2048; F = f'{ROOT}/public/assets/fonts'; NAMES = dict(st='saira-stencil-one-400', bold='barlow-condensed-700', semi='barlow-condensed-600', mono='share-tech-mono-400')
    font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.woff2', s); random.seed(5)
    BLUE, WHITE, RED, BLACK, YEL, GREEN, CREAM = (18, 48, 96), (232, 229, 217), (168, 26, 18), (18, 19, 21), (232, 172, 22), (24, 62, 50), (222, 211, 184); detail = np.asarray(Image.open(f'{ROOT}/public/assets/textures/wear_detail.webp').convert('RGBA'), np.float32) / 255; queue = []
    def add(name, im, wear):
        a = np.asarray(im, np.float32).copy(); h, w = a.shape[:2]; oy, ox = random.randrange(1024), random.randrange(1024); m = np.tile(np.roll(detail[..., 1], (oy, ox), (0, 1)), (3, 3))[:h, :w]; a[..., 3] *= np.clip((1 - wear - m) / .05 + .5, 0, 1); queue.append((name, Image.fromarray(a.astype(np.uint8))))
    def fit(d, s, f, w, h):
        z = int(h)
        while z > 8:
            ft = font(f, z); b = d.textbbox((0, 0), s, font=ft)
            if b[2] - b[0] <= w and b[3] - b[1] <= h: return ft
            z -= 2
        return font(f, 8)
    def enamel(name, w, h, bg, fg, lines, frame=True, f='bold', chips=.035, sizes=None, align='mm', head=None):
        """Enamelled plate: rounded, framed, screw holes, glaze chipped to rust at the rim. lines share the height by `sizes`."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = min(w, h) * k * .07; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], r, fill=(70, 34, 18, 255)); d.rounded_rectangle([3, 3, w * k - 4, h * k - 4], r, fill=(*bg, 255)); pad = min(w, h) * k * .09
        if frame: d.rounded_rectangle([pad * .55, pad * .55, w * k - pad * .55, h * k - pad * .55], r * .6, outline=(*fg, 255), width=max(3, int(pad * .22)))
        y0 = pad
        if head: hc, ht = head; hh = h * k * .3; d.rounded_rectangle([pad * .55, pad * .55, w * k - pad * .55, hh + pad * .3], r * .6, fill=(*hc, 255)); ft = fit(d, ht, 'bold', w * k - 3 * pad, hh * .62); d.text((w * k / 2, (hh + pad * .85) / 2), ht, font=ft, fill=(*(WHITE if hc != YEL else BLACK), 255), anchor='mm'); y0 = hh + pad * .5
        sz = sizes or [1] * len(lines); tot = sum(sz); y = y0; H = h * k - pad - y0
        for s, q in zip(lines, sz): b = H * q / tot; ft = fit(d, s, f, w * k - 2.6 * pad, b * .8); bb = d.textbbox((0, 0), s, font=ft); d.text((w * k / 2 - (bb[0] + bb[2]) / 2, y + b / 2 - (bb[1] + bb[3]) / 2), s, font=ft, fill=(*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); oy, ox = random.randrange(1024), random.randrange(1024); m = np.tile(np.roll(detail[..., 1], (oy, ox), (0, 1)), (3, 3))[:h, :w]
        c = np.clip((m - (1 - chips - .22 * np.exp(-rim / 5))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([62, 34, 22]) * c; streak = np.tile(np.roll(detail[..., 3], ox, 1), (3, 3))[:h, :w][..., None]; a[..., :3] *= 1 - .16 * streak
        for x, y in ((pad / k * .9, h / 2), (w - pad / k * .9, h / 2)) if w > 1.6 * h else ((w / 2, pad / k * .8), (w / 2, h - pad / k * .8)): q = np.clip(3.4 - np.hypot(xx - x, yy - y), 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - q) + np.array([120, 112, 100]) * q
        queue.append((name, Image.fromarray(a.clip(0, 255).astype(np.uint8))))
    def stencil(name, s, size, col, f='st', wear=.14, gap=0):
        ft = font(f, size); d = ImageDraw.Draw(Image.new('L', (4, 4))); b = d.textbbox((0, 0), s, font=ft); im = Image.new('RGBA', (b[2] - b[0] + 12, b[3] - b[1] + 12), (*col, 0)); ImageDraw.Draw(im).text((6 - b[0], 6 - b[1]), s, font=ft, fill=(*col, 255)); add(name, im, wear)
    for n, s in (('name_throat', 'YARD THROAT'), ('name_sorting', 'SORTING SIDINGS'), ('name_depot', 'TRANSFER SHED'), ('name_tower', 'DISPATCH')): enamel(n, 760, 150, BLUE, WHITE, [s])
    enamel('company', 640, 120, GREEN, CREAM, ['HAULAGE AUTHORITY', 'TERMINUS YARD  ·  PRIVATE'], sizes=[1.5, .8]); enamel('late', 560, 170, CREAM, GREEN, ['A LATE TRAIN', 'IS A LOST TRAIN']); enamel('time', 560, 170, BLUE, WHITE, ['ALL DEPARTURES', 'ARE FINAL'])
    for c in 'ABCDEGHJ': enamel(f'road_{c}', 150, 190, WHITE, BLACK, ['ROAD', c], sizes=[.5, 1.5]); stencil(f'big_{c}', c, 190, WHITE, wear=.2)
    enamel('danger_wagons', 330, 210, WHITE, BLACK, ['WAGONS MOVE', 'WITHOUT WARNING'], head=(RED, 'DANGER')); enamel('danger_live', 330, 210, WHITE, BLACK, ['LIVE RAIL', '750 V'], head=(RED, 'DANGER')); enamel('red_lamp', 330, 210, WHITE, BLACK, ['RED LAMP', 'STAND CLEAR'], head=(YEL, 'NOTICE')); enamel('points', 330, 210, WHITE, BLACK, ['SET THE ROAD', 'THEN SHUNT'], head=(YEL, 'POINTSMEN')); enamel('overhead', 330, 210, WHITE, BLACK, ['OVERHEAD LINE', 'ALWAYS LIVE'], head=(RED, 'DANGER')); enamel('trespass', 330, 210, BLUE, WHITE, ['TRESPASSERS', 'WILL BE', 'SHUNTED'], sizes=[1, .7, 1])
    enamel('limit', 230, 150, YEL, BLACK, ['LIMIT', 'OF SHUNT']); enamel('whistle', 120, 150, WHITE, BLACK, ['W'], sizes=[1]); enamel('in', 150, 84, GREEN, WHITE, ['IN']); enamel('out', 150, 84, RED, WHITE, ['OUT']); enamel('gauge', 330, 84, WHITE, RED, ['LOADING GAUGE 3.3 m']); enamel('dock', 190, 130, BLUE, WHITE, ['DOCK', 'A']); enamel('dock2', 190, 130, BLUE, WHITE, ['DOCK', 'B']); enamel('hut', 260, 84, GREEN, CREAM, ['SHUNTER']); enamel('waywayout', 260, 100, GREEN, WHITE, ['WAY OUT  >'])
    for i in (1, 2, 3): enamel(f'relay_{i}', 260, 110, BLACK, YEL, [f'RELAY {i}'])
    for s in 'LR':
        for i in range(1, 6): enamel(f'mast_{s}{i}', 92, 110, WHITE, BLACK, [f'{s}{i}'])
    enamel('master', 420, 96, BLACK, WHITE, ['MASTER POINTS']); enamel('main_line', 170, 76, GREEN, WHITE, ['LINE']); enamel('sand_drag', 170, 76, RED, WHITE, ['DRAG']); enamel('matins', 900, 170, GREEN, CREAM, ['MATINS'], chips=.01); enamel('matins_no', 220, 130, RED, CREAM, ['03'], chips=.01)
    stencil('authority', 'HAULAGE AUTHORITY', 150, CREAM, 'bold', .12); stencil('st_matins', 'MATINS', 260, CREAM, 'bold', .06)
    for i, s in enumerate(('HA 40718', 'HA 11392', 'HA 20655')): stencil(f'wagon_{i}', s, 92, WHITE, 'bold', .08)
    stencil('tare', 'TARE 9-4   LOAD 22 T', 48, WHITE, 'bold', .05); stencil('salt', 'SALT', 150, WHITE, 'st', .2); stencil('return', 'RETURN TO TERMINUS YARD', 48, WHITE, 'bold', .06); stencil('perway', 'PERMANENT WAY', 58, YEL, 'bold', .18); stencil('stop', 'STOP', 150, WHITE, 'st', .22); stencil('look', 'LOOK BOTH WAYS', 90, YEL, 'st', .16); stencil('keep_off', 'KEEP OFF THE ROADS', 80, WHITE, 'st', .26); stencil('drum', '500 m  3.3 kV', 60, WHITE, 'st', .2); stencil('push', 'PUSH POLE HERE', 40, WHITE, 'bold', .06)
    queue.sort(key=lambda q: -q[1].height); atlas = Image.new('RGBA', (S, S), (0, 0, 0, 0)); x = y = row = 0; rects = {}
    for n, im in queue:
        w, h = im.size
        if x + w > S: x, y, row = 0, y + row + 6, 0
        assert y + h <= S, f'atlas full at {n}'
        atlas.paste(im, (x, y)); rects[n] = [x, y, w, h]; x += w + 6; row = max(row, h)
    used = y + row; rgb = np.asarray(atlas, np.float32); a = rgb[..., 3:] / 255; c = rgb[..., :3] * a; w = a.copy()   # bleed colour into the transparent parts, or the mips get dark rims
    bl, bw = np.dstack([nd.gaussian_filter(c[..., i], 6) for i in range(3)]), nd.gaussian_filter(w[..., 0], 6)[..., None]; fill = np.where(bw > 1e-4, bl / np.maximum(bw, 1e-4), 128); out = np.where(a > .02, rgb[..., :3], fill); Image.fromarray(np.dstack([out, rgb[..., 3]]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/yard_signs.webp', quality=88, method=6, exact=True)
    json.dump(dict(size=S, rects=rects), open(f'{HERE}/yard_signs.json', 'w')); print('signs', len(rects), f'{used}/{S}', os.path.getsize(f'{OUT}/yard_signs.webp') // 1024, 'KB')
