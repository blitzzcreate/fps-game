"""Builds the decal atlas (public/assets/textures/decals.webp) and its UV map (tools/blender/decals.json, src/render/decals.json).
Rects are in pixels from the top-left of a 2048 atlas. Add new decals with add(...) and rerun: names that are already in the atlas keep
their place and pixels (models carry the UVs), only new ones are drawn into free space. HP_REDRAW=a,b draws these again in their old place.
--rebuild packs everything anew; then every model has to be rebuilt too."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter
HERE = os.path.dirname(__file__); ROOT = os.path.join(HERE, '../..'); FONTS = os.environ.get('HP_FONTS', '/home/user/.toolchain/fonts'); S = 2048
SHIPPED = {'SairaStencilOne-Regular': 'saira-stencil-one-400', 'BarlowCondensed-Bold': 'barlow-condensed-700', 'BarlowCondensed-SemiBold': 'barlow-condensed-600', 'ShareTechMono-Regular': 'share-tech-mono-400'}
font = lambda n, s: ImageFont.truetype(f'{FONTS}/{n}.ttf' if os.path.exists(f'{FONTS}/{n}.ttf') else f'{ROOT}/public/assets/fonts/{SHIPPED[n]}.woff2', s)
STENCIL, BOLD, SEMI, MONO = 'SairaStencilOne-Regular', 'BarlowCondensed-Bold', 'BarlowCondensed-SemiBold', 'ShareTechMono-Regular'
YEL, BLK, WHT, RED, ORG = (226, 164, 20, 255), (20, 21, 22, 255), (222, 217, 205, 255), (164, 34, 22, 255), (206, 88, 18, 255)
atlas = Image.new('RGBA', (S, S), (0, 0, 0, 0)); rects = {}; cur = [0, 0, 0]; queue = []
detail = np.asarray(Image.open(f'{ROOT}/public/assets/textures/wear_detail.webp').convert('RGBA'), np.float32) / 255
def place(w, h):
    x, y, rh = cur
    if x + w > S: x, y, rh = 0, y + rh + 6, 0
    assert y + h <= S, f'atlas full ({[(n, *i.size) for n, i in queue]}) at {w}x{h}'
    cur[0], cur[1], cur[2] = x + w + 6, y, max(rh, h); return x, y
def add(name, im, wear=0.12):
    w, h = im.size; a = np.asarray(im.convert('RGBA'), np.float32).copy()
    if wear > 0:
        oy, ox = random.randrange(1024), random.randrange(1024); m = np.roll(detail[..., 1], (oy, ox), (0, 1)); m = np.tile(m, (3, 3))[:h, :w]; a[..., 3] *= np.clip((1 - wear - m) / 0.05 + 0.5, 0, 1)
    queue.append((name, Image.fromarray(a.astype(np.uint8))))
def text(name, s, size, col=WHT, f=STENCIL, pad=8, wear=0.12, bg=None, border=None):
    ft = font(f, size); l, t, r, b = ft.getbbox(s); im = Image.new('RGBA', (r - l + 2 * pad, b - t + 2 * pad), bg or (*col[:3], 0)); d = ImageDraw.Draw(im)
    if border: d.rectangle([2, 2, im.width - 3, im.height - 3], outline=border, width=max(3, size // 14))
    d.text((pad - l, pad - t), s, font=ft, fill=col); add(name, im, wear)
def stripes(name, w, h, a, b, step, wear):
    im = Image.new('RGBA', (w, h), a); d = ImageDraw.Draw(im)
    for x in range(-h, w + step, step): d.polygon([(x, h), (x + step // 2, h), (x + step // 2 + h, 0), (x + h, 0)], fill=b)
    add(name, im, wear)
def tri(d, cx, cy, r, fill, outline):
    p = [(cx + r * math.sin(a), cy - r * math.cos(a)) for a in (0, 2 * math.pi / 3, 4 * math.pi / 3)]; d.polygon(p, fill=fill); d.line(p + [p[0], p[1]], fill=outline, width=int(r * .14), joint='curve')
def label(name, head, lines, headcol=YEL, w=300, icon=None):
    im = Image.new('RGBA', (w, int(w * .58)), WHT); d = ImageDraw.Draw(im); H = im.height; d.rectangle([0, 0, w, H * .36], fill=headcol); ft = font(BOLD, int(H * .30)); d.text((w / 2, H * .18), head, font=ft, fill=BLK if headcol == YEL else WHT, anchor='mm'); x0 = 12
    if icon: tri(d, H * .32, H * .72, H * .24, YEL, BLK); d.text((H * .32, H * .75), icon, font=font(BOLD, int(H * .26)), fill=BLK, anchor='mm'); x0 = int(H * .60)
    for i, l in enumerate(lines): d.text((x0, H * (.44 + .18 * i)), l, font=font(SEMI, int(H * .17)), fill=BLK)
    d.rectangle([1, 1, w - 2, H - 2], outline=BLK, width=3); add(name, im, 0.09)
random.seed(4)
stripes('hazard', 2048, 96, YEL, BLK, 96, 0.22); stripes('hazard_red', 1024, 72, WHT, RED, 72, 0.2); stripes('hazard_short', 512, 96, YEL, BLK, 96, 0.26); stripes('hazard_thin', 1024, 36, YEL, BLK, 48, 0.22)
for i in range(1, 8): text(f'num_0{i}', f'0{i}', 190, WHT, wear=0.16)
text('meridian', 'MERIDIAN', 210, WHT, wear=0.15); text('meridian_dark', 'MERIDIAN', 120, BLK, wear=0.12); text('haulage', 'HAULAGE AUTHORITY', 84, WHT, wear=0.14); text('unit', 'UNIT 11-C', 96, WHT, wear=0.14)
text('foreman', 'FOREMAN', 200, YEL, wear=0.2); text('breaker', 'BREAKER', 70, WHT, f=BOLD, wear=0.08); text('kestrel', 'KESTREL MK4', 44, WHT, f=BOLD, wear=0.06); text('anvil', 'ANVIL 12', 44, WHT, f=BOLD, wear=0.06); text('longbow', 'LONGBOW 9MJ', 44, WHT, f=BOLD, wear=0.06)
text('no_step', 'NO STEP', 64, RED, wear=0.18); text('keep_clear', 'KEEP CLEAR', 80, YEL, wear=0.18); text('max_load', 'MAX LOAD 40 T', 72, WHT, wear=0.16); text('lift_point', 'LIFT POINT', 52, YEL, f=BOLD, wear=0.12); text('brine', 'BRINE', 130, WHT, wear=0.16); text('fuel', 'FUEL', 130, RED, wear=0.16); text('coolant', 'COOLANT', 90, WHT, wear=0.16)
text('explosive', 'EXPLOSIVE', 80, WHT, f=BOLD, bg=RED, border=WHT, wear=0.1); text('service', 'SERVICE ACCESS', 46, WHT, f=BOLD, wear=0.12); text('bay_a', 'BAY A', 110, WHT, wear=0.16); text('bay_b', 'BAY B', 110, WHT, wear=0.16); text('exit', 'EXIT', 90, WHT, f=BOLD, bg=(24, 92, 54, 255), border=WHT, wear=0.08)
for k in ('serial_1', 'serial_2', 'serial_3'): text(k, f'{random.choice("ABDHKM")}{random.randrange(100, 999)}-{random.randrange(1000, 9999)} / {random.choice(["SQM", "MRD", "HPX"])}', 34, WHT, f=MONO, wear=0.05)
label('lbl_voltage', 'DANGER', ['HIGH VOLTAGE', '3.3 kV DC BUS'], RED, icon='!'); label('lbl_pinch', 'CAUTION', ['PINCH POINT', 'MOVING PARTS'], icon='!'); label('lbl_hot', 'WARNING', ['HOT SURFACE', 'ALLOW 40 MIN'], ORG, icon='!'); label('lbl_pressure', 'WARNING', ['140 BAR STEAM', 'VENT BEFORE USE'], ORG, icon='!'); label('lbl_robot', 'NOTICE', ['AUTONOMOUS', 'UNITS OPERATING'], (30, 78, 128, 255), icon='!'); label('lbl_plain', 'MERIDIAN', ['INSPECT 500 H', 'TORQUE 420 Nm'], (52, 56, 58, 255))
im = Image.new('RGBA', (192, 192), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.polygon([(96, 4), (188, 96), (96, 188), (4, 96)], fill=RED, outline=WHT); d.polygon([(96, 16), (176, 96), (96, 176), (16, 96)], outline=WHT, width=4); d.text((96, 88), 'FLAM', font=font(BOLD, 54), fill=WHT, anchor='mm'); d.text((96, 140), '3', font=font(BOLD, 46), fill=WHT, anchor='mm'); add('hazmat', im, 0.12)
im = Image.new('RGBA', (240, 160), (*YEL[:3], 0)); d = ImageDraw.Draw(im); d.polygon([(6, 52), (140, 52), (140, 6), (234, 80), (140, 154), (140, 108), (6, 108)], fill=YEL); add('arrow', im, 0.2)
im = Image.new('RGBA', (200, 200), (*WHT[:3], 0)); d = ImageDraw.Draw(im); d.ellipse([10, 10, 190, 190], outline=WHT, width=14); d.line([(100, 0), (100, 200)], fill=WHT, width=10); d.line([(0, 100), (200, 100)], fill=WHT, width=10); add('target_ring', im, 0.2)
im = Image.new('RGBA', (220, 90), WHT); d = ImageDraw.Draw(im); x = 8
while x < 210: w = random.choice([2, 2, 3, 5]); d.rectangle([x, 6, x + w - 1, 66], fill=BLK); x += w + random.choice([2, 3, 4])
d.text((110, 78), '4 071882 0419', font=font(MONO, 18), fill=BLK, anchor='mm'); add('barcode', im, 0.04)
# Stains: alpha from the scanned streak channel so they look like real run-off.
def stain(name, w, h, col, seed, power=1.6, side=0.9):
    r = np.random.default_rng(seed); s = np.roll(np.roll(detail[..., 3], r.integers(1024), 0), r.integers(1024), 1)[:h, :w]; yy, xx = np.mgrid[0:h, 0:w]; u = np.abs(xx / w * 2 - 1); v = yy / h
    a = np.clip((s - 0.35) * 2.2, 0, 1) * (1 - v) ** power * np.clip((side - u) * 3, 0, 1); a = np.maximum(a, np.clip(1 - v * 9, 0, 1) * np.clip((side - .1 - u) * 4, 0, 1) * .8); out = np.zeros((h, w, 4), np.uint8); out[..., :3] = col; out[..., 3] = (a * 225).astype(np.uint8); add(name, Image.fromarray(out), 0)
for i, (c, n) in enumerate([((74, 38, 18), 'leak_rust'), ((18, 16, 14), 'leak_oil'), ((205, 198, 186), 'leak_salt')]):
    for k in range(2): stain(f'{n}_{k + 1}', 160, 360, c, i * 10 + k)
def blot(name, s, col, seed, a0=235):
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:s, 0:s]; R = np.hypot(xx - s / 2, yy - s / 2) / (s / 2); d2 = np.roll(np.roll(detail[..., 2], r.integers(1024), 0), r.integers(1024), 1)[:s, :s] * .6 + np.roll(detail[..., 0], r.integers(1024), 1)[:s, :s] * .4; a = np.clip((1 - R) * 1.7 - (1 - d2) * .9, 0, 1); a = a ** .8; out = np.zeros((s, s, 4), np.uint8); out[..., :3] = col; out[..., 3] = (a * a0).astype(np.uint8); add(name, Image.fromarray(out), 0)
blot('oil_1', 256, (12, 11, 10), 1); blot('oil_2', 256, (12, 11, 10), 2); blot('scorch', 300, (10, 9, 8), 3, 245); blot('salt_patch', 300, (214, 207, 196), 5, 215)
# ── Second train (the Vesper). CRM: soot-stained cream lettering.
CRM = (196, 178, 146, 255); OCH = (176, 112, 22, 255); SOOT = (24, 20, 18, 255)
def burnt(im, seed, eat=.5, soot=.75):
    """Paint that has been through the fire: flaked off in patches, sooty from one side."""
    r = np.random.default_rng(seed); a = np.asarray(im.convert('RGBA'), np.float32).copy(); h, w = a.shape[:2]; t = lambda c: np.tile(np.roll(np.roll(detail[..., c], r.integers(1024), 0), r.integers(1024), 1), (1, 3))[:h, :w]; big = gaussian_filter(np.tile(r.random((max(2, h // 24), max(4, w // 24))), (1, 1)), 1); big = np.asarray(Image.fromarray((np.clip((big - big.min()) / (np.ptp(big) + 1e-6), 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    a[..., 3] *= np.clip((big * .8 + .55 * (1 - t(1)) - eat) / .08 + .5, 0, 1); a[..., :3] *= (1 - soot * np.clip(t(2) * 1.1 + big * .5 - .55, 0, 1))[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def bstripes(name, w, h, step, seed, eat):
    im = Image.new('RGBA', (w, h), OCH); d = ImageDraw.Draw(im)
    for x in range(-h, w + step, step): d.polygon([(x, h), (x + step // 2, h), (x + step // 2 + h, 0), (x + h, 0)], fill=SOOT)
    add(name, burnt(im, seed, eat), 0)
def btext(name, s, size, col=CRM, f=STENCIL, seed=1, eat=.36, pad=8):
    ft = font(f, size); l, t, r, b = ft.getbbox(s); im = Image.new('RGBA', (r - l + 2 * pad, b - t + 2 * pad), (*col[:3], 0)); ImageDraw.Draw(im).text((pad - l, pad - t), s, font=ft, fill=col); add(name, burnt(im, seed, eat, .5), 0)
def heat(name, s, seed):
    """Temper colours on hot steel: faint straw to blue in a ragged blot, broken up so that it never reads as a target."""
    r = np.random.default_rng(seed); yy, xx = np.mgrid[0:s, 0:s]; R = np.hypot(xx - s / 2, yy - s / 2) / (s / 2); n = gaussian_filter(r.random((s, s)), 14); n = (n - n.min()) / np.ptp(n); q = np.clip((R * .55 + n * .75) * 3.2, 0, 2.999); c = np.array([(94, 74, 48), (82, 52, 58), (46, 50, 72), (56, 60, 66)], np.float32); i = q.astype(int); k = (q - i)[..., None]; out = np.zeros((s, s, 4), np.uint8); out[..., :3] = c[i] * (1 - k) + c[np.minimum(i + 1, 3)] * k; out[..., 3] = (np.clip((1 - R) * 2, 0, 1) * np.clip(1.5 - n * 1.6, 0, 1) * 120).astype(np.uint8); add(name, Image.fromarray(out), 0)
def spatter(name, s, seed, n=70):
    """Frozen splashes of slag."""
    r = np.random.default_rng(seed); im = Image.new('RGBA', (s * 2, s * 2), (30, 25, 23, 0)); d = ImageDraw.Draw(im)
    for i in range(n): a, q = r.random() * 6.283, r.random() ** .7 * s * .86; w = (1 - q / s) * s * .1 * r.random() + 3; x, y = s + math.cos(a) * q, s + math.sin(a) * q; l = 1 + q / s * 2.5 * r.random(); d.line([(x - math.cos(a) * w * l, y - math.sin(a) * w * l), (x + math.cos(a) * w * l, y + math.sin(a) * w * l)], fill=(int(r.integers(22, 60)), int(r.integers(20, 40)), 26, 255), width=int(w * 1.2) + 1); d.ellipse([x - w, y - w, x + w, y + w], fill=(34, 28, 26, 255))
    add(name, im.resize((s, s), Image.LANCZOS), 0)
label('lbl_molten', 'DANGER', ['MOLTEN SLAG', 'NO WATER'], RED, icon='!'); label('lbl_hammer', 'DANGER', ['DROP HAMMER', '3.4 s CYCLE'], RED, icon='!')
btext('vesper', 'VESPER', 174, seed=21, eat=.3); btext('auditor', 'PROPERTY OF THE AUDITOR', 54, seed=22, eat=.3); btext('brake', 'EMERGENCY BRAKE', 60, (212, 200, 176, 255), BOLD, 23, .22); bstripes('hazard_burnt', 900, 64, 64, 24, .52)
for i in range(1, 5): btext(f'v_0{i}', f'V{i}', 88, seed=30 + i, eat=.32)
heat('heat_1', 166, 41); heat('heat_2', 166, 42); spatter('spatter_1', 166, 43); spatter('spatter_2', 166, 44)
# Pack tallest first. What is in the atlas already stays where it is.
if '--rebuild' not in sys.argv:
    old = json.load(open(f'{ROOT}/tools/blender/decals.json'))['rects']; rects.update(old); atlas = Image.open(f'{ROOT}/public/assets/textures/decals.webp').convert('RGBA'); redo = os.environ.get('HP_REDRAW', '').split(','); [atlas.paste(im.resize(tuple(old[n][2:])), tuple(old[n][:2])) for n, im in queue if n in redo and n in old]; queue = [q for q in queue if q[0] not in old]; cur = [0, max(y + h for _, y, _, h in old.values()) + 6, 0]
for name, im in sorted(queue, key=lambda q: (-q[1].height, -q[1].width)): x, y = place(*im.size); atlas.paste(im, (x, y)); rects[name] = [x, y, *im.size]
# Bleed colour under transparent texels so mips do not get dark fringes.
a = np.asarray(atlas, np.float32).copy(); rgb, al = a[..., :3], a[..., 3:] / 255; acc, wt = rgb * al, al.copy()
for s in (2, 6, 16): f = lambda x: gaussian_filter(x.astype(np.float32), s); W = f(wt[..., 0])[..., None]; C = np.dstack([f(acc[..., i]) for i in range(3)]) / np.maximum(W, 1e-4); m = (wt < .02) & (W > .003); rgb = np.where(m, C, rgb); acc = np.where(m, C * W, acc); wt = np.where(m, W, wt)
out = np.dstack([rgb, a[..., 3:]]); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f'{ROOT}/public/assets/textures/decals.webp', quality=92, method=6, exact=True)
for p in ('tools/blender/decals.json', 'src/render/decals.json'): json.dump({'size': S, 'rects': rects}, open(f'{ROOT}/{p}', 'w'), indent=0)
print(len(rects), 'decals, used height', cur[1] + cur[2], 'KB', os.path.getsize(f'{ROOT}/public/assets/textures/decals.webp') // 1024)
if os.environ.get('HP_PREVIEW'): bg = Image.new('RGBA', (S, S), (70, 74, 76, 255)); bg.alpha_composite(Image.open(f'{ROOT}/public/assets/textures/decals.webp').convert('RGBA')); bg.convert('RGB').resize((1400, 1400)).save(os.environ['HP_PREVIEW'])
