"""Textures of the Lodestar, all laid here from noise and drawing: shell plating with its rivets, a laid teak deck, and the atlas of her names, stencils, enamel and chalk.
/home/user/.toolchain/bpy/bin/python tools/blender/lodestar/lodestar_tex.py [plate] [teak] [signs]
-> public/assets/textures/lodestar_{plate,teak}_{a,nr}.webp, lodestar_signs.webp; rects of the signs in tools/blender/lodestar/lodestar_signs.json
The _a pictures are no colours but three masks (src/convoy/lodestarmat.js mixes the paint from them). plate: r tone, g where rust starts (seams, rivets, scars), b where paint has gone; 4.8 m a side. teak: r grain, g the pitch between the planks, b a number a plank; 2.08 m across, 4.16 m along.
nr: normal x, y, roughness, occlusion."""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); what = sys.argv[1:] or ['plate', 'teak', 'signs']
sys.path[:0] = [f'{HERE}/../works', f'{HERE}/../cut']; sys.argv = ['works_tex', 'nothing']; from works_tex import N, X, Y, cells, field, normal, save, smooth   # its helpers, none of its pictures
g_ = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')

if 'plate' in what:   # three strakes 1.6 m high of plates 2.4 m long, lapped along, butted across, riveted all round
    m = N / 4.8; h = N / 3; row = np.floor(Y / h).astype(int) % 3; w = N / 2; x = (X + np.array([0, .45, .2])[row] * w) % N; col = np.floor(x / w).astype(int) % 2; fx, fy = x - col * w, Y - row * h; r = np.random.default_rng(4); T, U, V = (r.random((3, 2))[row, col].astype(np.float32) for _ in range(3))
    fine, mid, big = field(N, 3, 1, 3), field(N, 26, 2, 4), field(N, 90, 3, 4); lap = smooth(0, 3, fy) ; butt = np.exp(-(np.minimum(fx, w - fx) / 1.7) ** 2)
    riv = np.zeros((N, N), np.float32); p = N / 40   # rows of heads: two along every lap, one on either side of a butt
    def heads(d_along, d_across, R=3.7): q = np.hypot(d_along, d_across); return np.sqrt(np.clip(1 - (q / R) ** 2, 0, 1))
    ax = (X + p / 2) % p - p / 2
    for o in (9, 24): riv = np.maximum(riv, heads(ax if o == 9 else (X) % p - p / 2, fy - o))
    ay = (Y + p / 2) % p - p / 2
    for o in (10, -10): riv = np.maximum(riv, heads(ay, np.where(o > 0, fx - o, fx - w - o)) * (fy > 34) * (fy < h - 8))
    dish = (np.sin(np.clip(fx / w, 0, 1) * math.pi * 4 + U * 2) ** 2 * np.sin(np.clip(fy / h, 0, 1) * math.pi)) * 5.5; pits = smooth(.80, .97, field(N, 7, 5, 3)); scar = smooth(.83, .90, nd.map_coordinates(field(N, 9, 6, 3), [Y * .24 % N, X * 1.6 % N], order=1, mode='wrap'))
    H = -3.6 * smooth(26, 0, fy) * (1 - 0) + 3.6 * smooth(3, 0, h - fy) + riv * 5.2 - butt * 3 - dish * (.6 + .8 * V) + 1.2 * mid + .5 * fine - pits * 1.6 - scar * .8
    tone = np.clip(.50 + .20 * (T - .5) + .22 * (mid - .5) + .16 * (big - .5) + .06 * (fine - .5) - .20 * butt - .16 * smooth(5, 0, np.abs(fy - 1)), 0, 1)
    ring = g_(riv, 3.4); line = np.exp(-(np.minimum(fy, h - fy) / 6) ** 2) + butt; rust = np.clip(.30 * line + 1.0 * ring + .55 * pits * mid + .9 * scar * big + .42 * (big - .42) + .25 * (mid - .5), 0, 1); gone = np.clip(.55 * riv + .8 * scar + .6 * pits + .30 * (fine - .4) + .2 * butt, 0, 1)
    save('lodestar_plate_a', np.dstack([tone, rust, gone]), 84); save('lodestar_plate_nr', np.dstack([normal(g_(H, .7), .55), np.clip(.50 + .18 * fine + .28 * rust, 0, 1), np.clip(1 - .45 * butt - .4 * smooth(6, 0, np.abs(fy - 1)) - .25 * np.clip(g_(riv, 2.4) - riv, 0, 1), 0, 1)]), 86)

if 'teak' in what:   # sixteen planks of 13 cm; v runs along them at half the scale
    n = 16; w = N / n; c = np.floor(X / w).astype(int) % n; r = np.random.default_rng(8); fx = X - c * w; but = r.uniform(0, N, n)[c]; along = (Y - but) % N; half = (along > N * .53).astype(int); T, U = (r.random((n, 2))[c, half].astype(np.float32) for _ in range(2)); d = np.minimum(along, np.abs(along - N * .53)); d = np.minimum(d, N - along); e = np.minimum(fx, w - fx); wob = (field(N, 18, 9, 3) - .5) * 1.4
    pitch = np.maximum(smooth(3.0, 1.6, e + wob), smooth(2.0, 1.0, d)); s = nd.map_coordinates(field(N, 26, 10, 5), [(Y * .10 + U * 700) % N, (X * 2.4 + T * 500) % N], order=1, mode='wrap'); fib = nd.map_coordinates(field(N, 5, 11, 3), [(Y * .045 + T * 300) % N, (X * 2.0 + U * 500) % N], order=1, mode='wrap'); flow = np.abs(np.sin((s * 9 + (fx / w - .5) * (3 + 5 * T)) * 2.4)); fine = field(N, 3, 12, 3)
    plug = np.zeros((N, N), np.float32)
    for q in (.03, .50, .56, .97): plug = np.maximum(plug, smooth(5.5, 4.2, np.hypot(fx - w * .5, (along - N * q) * 2)))
    open_ = smooth(.80, .93, fib) * .7; tone = np.clip(.30 + .30 * T + .20 * flow + .26 * (fib - .5) - .25 * open_ + .10 * (fine - .5), 0, 1); tone = np.where(plug > .5, np.clip(tone * .75, 0, 1), tone)
    H = (1 - pitch) * (3.2 + 1.8 * T + 1.2 * flow * (1 - pitch) + 1.8 * fib - 2.0 * open_ - 2.2 * (np.abs(fx / w - .5) * 2) ** 3) + pitch * 1.6 + .3 * fine
    save('lodestar_teak_a', np.dstack([tone, pitch, U]), 84); save('lodestar_teak_nr', np.dstack([normal(g_(H, .7), .62), np.clip(.62 + .22 * (fib - .5) + .1 * fine - .25 * pitch, 0, 1), 1 - .45 * pitch * smooth(.0, 1, pitch)]), 84)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(12); queue = []
    WHITE, INK, BLUE, GREEN, IVORY, RED, PAPER, BRASS, CREAM, YEL, OX = (228, 226, 214), (20, 22, 25), (22, 44, 82), (20, 62, 54), (214, 206, 180), (140, 32, 22), (222, 214, 190), (160, 124, 62), (222, 210, 176), (206, 156, 44), (112, 42, 26); NZ = [field(1024, c, 470 + c, 4) for c in (3, 12, 40)]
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
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold', chips=.03, art=None):
        """Enamel that has had sixty years of spray: chipped at the rim, and what is under it has run."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad; x0 = 0
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        if art: x0 = h * k - y; art(d, x0 * .5 + pad * .3, (y + h * k - pad * .6) / 2, (h * k - y - pad * 1.6) / 2, fg)
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - x0 - 2.8 * pad, b * .68), (w * k + x0) / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); r = rim_(h, w); c = np.clip((noise(1, h, w) - (1 - chips - .30 * np.exp(-r / 6))) / .03, 0, 1); run = c.copy()
        for i in range(1, 26): run = np.maximum(run, np.roll(c, i, 0) * (1 - i / 26) * .6)
        a[..., :3] = a[..., :3] * (1 - run[..., None]) + np.array([78, 38, 20]) * run[..., None]; a[..., :3] *= (.80 + .24 * noise(2, h, w))[..., None]; queue.append((name, a))
    def paint(name, lines, w, h, col, f='st', worn=.45, sizes=None, chalk=False):
        """Painted through a stencil, or with a brush by somebody on a stage over the side; or chalked."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); sz = sizes or [1] * len(lines); y = 0
        for s, q in zip(lines, sz): b = h * k * q / sum(sz); text(d, s, fit(d, s, f, w * k * .97, b * .76), w * k / 2, y + b / 2, 255); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; g = noise(0, h, w) * .45 + noise(1, h, w) * .35 + noise(2, h, w) * .30; gone = np.clip((g - (1.02 - .55 * worn)) * 7, 0, 1)
        if chalk: gone = np.clip((noise(0, h, w) - .42) * 3, 0, .85)
        c = np.array(col, np.float32) * (.80 + .3 * noise(2, h, w))[..., None]; queue.append((name, np.dstack([c, a * (1 - gone) * 250])))
    def roundel(d, x, y, r, c): d.ellipse([x - r * .8, y - r * .8, x + r * .8, y + r * .8], outline=(*c, 255), width=max(4, int(r * .2))); [d.line([x + s * r * .30, y - r * .34, x + s * r * .30, y + r * .30], fill=(*c, 255), width=max(4, int(r * .2))) for s in (-1, 1)]; d.arc([x - r * .4, y - r * .1, x + r * .4, y + r * .55], 0, 180, fill=(*c, 255), width=max(4, int(r * .2)))
    def square(d, x, y, r, c): d.rectangle([x - r * .75, y - r * .75, x + r * .75, y + r * .75], outline=(*c, 255), width=max(4, int(r * .2))); d.line([x - r * .4, y + r * .4, x + r * .4, y - r * .4], fill=(*c, 255), width=max(4, int(r * .2)))
    paint('name', ['LODESTAR'], 1300, 200, CREAM, 'bold', .30); paint('name_big', ['LODESTAR'], 900, 150, CREAM, 'st', .55); paint('port', ['HARDPAN BAR'], 620, 110, CREAM, 'bold', .35); paint('motto', ['NO CURE  NO PAY'], 980, 110, CREAM, 'bold', .5)
    paint('hold_2', ['No 2 HOLD'], 520, 120, CREAM, 'st', .5); paint('tank', ['CABLE TANK'], 520, 110, CREAM, 'st', .5); paint('fore', ['FOREDECK'], 420, 100, CREAM, 'st', .5); paint('swl', ['S.W.L. 200 TONS'], 560, 90, INK, 'st', .4); paint('keep', ['KEEP CLEAR', 'STEEL LANDS HERE'], 520, 150, CREAM, 'st', .6, [1.2, .8]); paint('boots', ['STEEL BOOTS', 'THIS WAY UP'], 460, 160, CREAM, 'st', .5)
    for i in range(1, 6): paint(f'lv_{i}', [str(i)], 90, 130, CREAM, 'st', .45)
    for i, t in enumerate(('RECOVERED', 'SAFE WITH US', 'LOT 4 OF 4', 'OWNER UNKNOWN', 'NOT LOST NOW')): paint(f'rec_{i + 1}', [t], 420, 80, WHITE, 'st', .55)
    for i, L in enumerate((['HARBOUR BUOY', '1 off, still lit'], ['ANCHORS 2', 'in use when found'], ['PADDLE STEAMER', 'forward half'], ['BOILERS 2', 'one warm'], ['SUNDRY 411', 'see over'])): paint(f'chalk_{i + 1}', L, 330, 130, WHITE, 'semi', 0, [1.2, .9], True)
    paint('tally', ['IIII IIII IIII IIII II'], 420, 90, WHITE, 'semi', 0, None, True); paint('marks', ['24', '22', '20', '18', '16', '14', '12', '10', '8'], 70, 720, CREAM, 'bold', .3)
    for i, (t, c, b) in enumerate((('PATIENCE', CREAM, (28, 52, 60)), ('GOOD INTENT', CREAM, (92, 34, 26)), ('SECOND WIFE', (40, 36, 32), (186, 178, 156)), ('PRUDENT OWNER', (214, 178, 92), (30, 32, 34)), ('UNSINKABLE III', CREAM, (34, 58, 44)), ('MIND HOW YOU GO', CREAM, (52, 58, 78)))):   # name boards of what she has found
        w, h = 400, 64; im = Image.new('RGBA', (w * 2, h * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle([0, 0, w * 2 - 1, h * 2 - 1], h * .5, fill=(*b, 255)); d.rounded_rectangle([14, 14, w * 2 - 15, h * 2 - 15], h * .4, outline=(*c, 255), width=5); text(d, t, fit(d, t, 'bold', w * 1.8, h * 1.1), w, h, (*c, 255)); a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); q = np.clip((noise(0, h, w) * .5 + noise(1, h, w) * .5 - .55) * 5, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - .75 * q) + np.array([92, 82, 68]) * .75 * q; a[..., :3] *= (.7 + .4 * noise(2, h, w))[..., None]; queue.append((f'wreck_{i + 1}', a))
    for n_, t, u in (('sec_after', 'AFTER DECK', 'PASSENGERS ARE NOT CARRIED'), ('sec_hold', 'WRECK HOLD', 'MIND THE SEVEN METRES'), ('sec_tier', 'CABLE TIER', 'UP IS THAT WAY'), ('sec_house', 'MAGNET HOUSE', 'LEAVE WATCHES HERE')): plate(n_, 440, 140, BLUE, WHITE, [t, u], [1, .55])
    N_ = dict(w=330, h=170, bg=IVORY, fg=INK); plate('round', 400, 170, IVORY, INK, ['ROUND PLATE', 'WAKES THE COIL'], None, (BLUE, 'LIFTING'), art=roundel); plate('square', 400, 170, IVORY, INK, ['SQUARE PLATE', 'CUTS IT DEAD'], None, (RED, 'LETTING GO'), art=square)
    plate('compass', **N_, lines=['COMPASSES DO NOT', 'READ ABOARD'], head=(RED, 'NOTICE')); plate('watch', **N_, lines=['LEAVE KEYS AND', 'WATCHES ASHORE'], head=(BLUE, 'NOTICE')); plate('under', **N_, lines=['DO NOT STAND', 'UNDER A COIL'], head=(RED, 'DANGER')); plate('smoke', **N_, lines=['NO SMOKING', 'IN NUMBER TWO'], head=(RED, 'HOLD')); plate('found', **N_, lines=['FINDERS TELL', 'THE MATE'], head=(GREEN, 'SALVAGE')); plate('brasshand', **N_, lines=['BRASS TOOLS ONLY', 'PAST THIS DOOR'], head=(BLUE, 'NOTICE'))
    plate('terms', 330, 430, PAPER, INK, ['WHAT IS HELD', 'IS SAFE', 'WHAT IS LOST', 'IS OURS TO RECOVER', 'NO CURE NO PAY', 'SIXTY YEARS', 'OUTSTANDING'], [1, 1, 1, 1, 1.2, .8, .8], (INK, 'TERMS OF HIRE'), chips=0); plate('builder', 440, 170, BRASS, INK, ['LODESTAR', 'BUILT FOR ONE LIFT', 'MERIDIAN SALT COMPANY'], [1.4, 1, .8], chips=0); plate('binnacle', 300, 90, BRASS, INK, ['NORTH, WHEN LAST SEEN'], chips=0); plate('muster', 330, 230, INK, CREAM, ['MUSTER', 'OFFICERS 0', 'HANDS 0', 'COILS 15', 'ALL WELL'], [.9, 1, 1, 1, 1], chips=0)
    star = Image.new('RGBA', (640, 640), (0, 0, 0, 0)); d = ImageDraw.Draw(star); c = 320; pts = lambda R, r, n, o=0: [(c + (R if i % 2 == 0 else r) * math.sin(math.pi * i / n + o), c - (R if i % 2 == 0 else r) * math.cos(math.pi * i / n + o)) for i in range(2 * n)]; d.polygon(pts(200, 60, 4, math.pi / 4), fill=(*CREAM, 255)); d.polygon(pts(310, 70, 4), fill=(*CREAM, 255)); d.arc([110, 110, 530, 530], 200, 340, fill=(*CREAM, 255), width=16); q = np.asarray(star.resize((320, 320), Image.LANCZOS), np.float32).copy(); q[..., 3] *= 1 - np.clip((noise(1, 320, 320) - .72) * 6, 0, 1) * .8; queue.append(('star', q))   # the sign on her funnel: a compass that knows one way
    hz = np.zeros((96, 768, 4), np.float32); yy, xx = np.mgrid[0:96, 0:768]; k_ = ((xx + yy) % 96) < 48; hz[..., :3] = np.where(k_[..., None], CREAM, INK); hz[..., :3] *= (.75 + .3 * noise(2, 96, 768))[..., None]; hz[..., 3] = 250 * (1 - np.clip((noise(1, 96, 768) - .70) * 7, 0, 1)); queue.append(('hazard', hz))
    queue.sort(key=lambda q: -q[1].shape[0]); atlas = np.zeros((S, S, 4), np.float32); rects = {}; P = 6; free = [(0, 0, S)]; sky = np.zeros(S, int)
    for name, a in queue:   # each goes as low as it can
        h, w = a.shape[:2]; best = min(((sky[x:x + w + P].max(), x) for x in range(0, S - w - P, 2)), key=lambda t: t); y, x = int(best[0]), best[1]; assert y + h <= S, f'atlas is full at {name}'; atlas[y:y + h, x:x + w] = a; rects[name] = [x, y, w, h]; sky[x:x + w + P] = y + h + P
    print('atlas used to', sky.max()); al = atlas[..., 3] > 8; idx = nd.distance_transform_edt(~al, return_distances=False, return_indices=True); atlas[..., :3] = atlas[idx[0], idx[1], :3]; save('lodestar_signs', atlas / 255, 74); json.dump(dict(size=S, rects=rects), open(f'{HERE}/lodestar_signs.json', 'w'))
