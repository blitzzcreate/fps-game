"""Textures of the Underwriter, all made here: doped cotton in panels, a gas cell in its net, rope netting, sheet girders with lightening holes, and the atlas of enamel signs and stencils.
/home/user/.toolchain/bpy/bin/python tools/blender/ship/ship_tex.py [skin] [cell] [net] [girder] [signs]
-> public/assets/models/convoy/ship_{skin,cell,net,girder}_{a,nr}.webp, ship_signs.webp; rects of the signs in tools/blender/ship/ship_signs.json"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(f'{HERE}/../../..'); OUT = f'{ROOT}/public/assets/models/convoy'; what = sys.argv[1:] or ['skin', 'cell', 'net', 'girder', 'signs']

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
def near(p, step): return np.abs((p + step / 2) % step - step / 2)   # distance to the nearest line
def soft(d, w, e=1.0): return np.clip((w - d) / e + .5, 0, 1)

if 'skin' in what:
    # 8 m, two by two panels of 4 m: 128 pixels a metre. Tape over every joint, stitched seams of the 1.33 m cloth between them, and the slack that gathers towards the corners.
    n = 1024; m = n / 8; Y, X = np.mgrid[0:n, 0:n].astype(np.float32); P = 4 * m; dx, dy = near(X, P), near(Y, P); joint = np.minimum(dx, dy); tape = soft(joint, .055 * m); sew = soft(near(X + 0 * Y, P / 3), 1.6) * (1 - tape); fold = soft(near(X, P / 3), .022 * m) * (1 - tape)
    u, v = (X % P) / P * 2 - 1, (Y % P) / P * 2 - 1; ang = np.arctan2(1 - np.abs(v), 1 - np.abs(u)); far = np.hypot(1 - np.abs(u), 1 - np.abs(v)); q = (X // P + 2 * (Y // P)).astype(int); ph = np.array([.3, 2.1, 4.4, 5.6])[q]
    pull = np.sin(ang * 21 + ph) * np.exp(-far * 2.1) * np.clip(far * 7, 0, 1); drape = (field(n, 46, 3, 3, (1.7, .7)) - .5); weave = (field(n, 1.1, 4, 2) - .5)
    h = pull * 1.35 + drape * 9 + tape * 1.7 + fold * .9 + weave * .55; stitch = soft(np.abs(near(X, P / 3) - .016 * m), .9) * (np.sin(Y * 1.1) > 0) * (1 - tape); h += stitch * .7
    eye = np.zeros_like(h)   # laced along the rings: eyelets either side of the joint
    e = np.hypot(np.abs(dy - .085 * m), near(X, .16 * m)); eye = soft(e, 1.9); h -= eye * 1.6; lace = soft(np.abs(dy - .085 * m * np.abs(((X / (.16 * m)) % 2) - 1)), 1.1) * soft(dy, .09 * m); h += lace * 1.0
    r = np.random.default_rng(8); patch = np.zeros_like(h); rim = np.zeros_like(h)
    for x, y, w, l in ((150, 300, .55, .32), (690, 160, .34, .34), (860, 700, .8, .42), (330, 850, .26, .5), (585, 600, .3, .22)): a, b = np.abs(X - x) - w * m / 2, np.abs(Y - y) - l * m / 2; d = np.maximum(a, b); patch = np.maximum(patch, soft(d, 0)); rim = np.maximum(rim, soft(np.abs(d + 3), 1.2))
    h += patch * 1.1; dirt = field(n, 60, 11, 5); streak = field(n, 26, 12, 4, (.35, 2.6)); g = .60 + .05 * (dirt - .5) + .05 * (streak - .5) - .035 * tape - .10 * sew * .4 + .045 * patch - .07 * rim - .24 * eye - .06 * lace + .03 * (field(n, 2, 13, 2) - .5); lap = nd.gaussian_filter(tape, 6, mode='wrap') * (1 - tape); g -= .07 * lap
    thin = np.clip(1 - .90 * nd.gaussian_filter(tape, 1.2, mode='wrap') * 1.05 - .55 * fold - .55 * patch - .3 * rim - .25 * (dirt - .3) * (dirt > .3), .06, 1) * (.86 + .28 * (field(n, 90, 14, 3) - .5)); save('ship_skin_a', np.dstack([g * 1.0, g * .995, g * .985, thin]), 84); save('ship_skin_nr', np.dstack([normal(nd.gaussian_filter(h, .7, mode='wrap'), .62), np.clip(.46 + .10 * tape + .16 * (dirt - .5) + .08 * patch, .1, 1), np.clip(1 - .30 * lap - .3 * eye - .12 * nd.gaussian_filter(rim, 1), .3, 1)]), 86)

def diamonds(n, count, r):
    """Rope net laid in diamonds: (height of the rope, how much rope, knots, distance to it). Tiles."""
    Y, X = np.mgrid[0:n, 0:n].astype(np.float32); s = n / count; a, b = (X + Y), (X - Y); da, db = near(a, s) / math.sqrt(2), near(b, s) / math.sqrt(2); d = np.minimum(da, db); k = np.hypot(da, db); ha, hb = np.sqrt(np.clip(r * r - da * da, 0, None)), np.sqrt(np.clip(r * r - db * db, 0, None)); lay = np.where(da < db, np.sin(b * 1.5 + da * .8), np.sin(a * 1.5 + db * .8)); h = np.maximum(ha, hb); knot = np.clip(1 - k / (r * 1.9), 0, 1); return h * (1 + .13 * lay) + knot * r * .7, np.clip(np.maximum(soft(d, r), soft(k, r * 1.75)), 0, 1), knot, d, lay
if 'cell' in what:
    # 1.8 m: three diamonds. The cloth is pressed out between the ropes like a cushion.
    n = 512; h, rope, knot, d, lay = diamonds(n, 3, 4.2); half = n / 3 / math.sqrt(2) / 2; puff = np.sqrt(np.clip(1 - (1 - np.clip(d / half, 0, 1)) ** 2, 0, 1)); crease = field(n, 14, 21, 3, (1.6, .7)); H = puff * 19 * (1 - rope) + rope * (h + 4) + (crease - .5) * 5 * puff + (field(n, 1.2, 22, 2) - .5) * .7
    tone = field(n, 40, 23, 4); g = .60 + .07 * (tone - .5) + .05 * (crease - .5) - .16 * np.exp(-d / 5) * (1 - rope); c = np.dstack([g * 1.0, g * .985, g * .955]); w = rope[..., None]; rp = .43 + .10 * lay + .08 * (tone - .5); c = c * (1 - w) + np.dstack([rp * 1.05, rp * .97, rp * .82]) * w
    save('ship_cell_a', c, 84); save('ship_cell_nr', np.dstack([normal(nd.gaussian_filter(H, .8, mode='wrap'), .8), np.clip(.55 + .3 * rope + .12 * (tone - .5), 0, 1), np.clip(1 - .55 * np.exp(-d / 6) * (1 - rope), .2, 1)]), 86)
if 'net' in what:
    n = 512; h, rope, knot, d, lay = diamonds(n, 6, 6.6); tone = field(n, 30, 31, 4); g = .56 + .13 * lay + .10 * (tone - .5) + .05 * knot; a = np.clip(1.15 - d / 13.0, 0, 1); a = np.where(rope > .5, np.maximum(a, .75), np.minimum(a, .47) * .9)
    save('ship_net_a', np.dstack([g * 1.02, g * .93, g * .76, a]), 84); save('ship_net_nr', np.dstack([normal(h, .8), .8 + .1 * tone, .75 + .25 * np.clip(h / 7, 0, 1)]), 84)
if 'girder' in what:
    # One bay, as long as it is wide: a round hole with its flange pressed in, rivets along both edges, the lip that stiffens them.
    n = 256; Y, X = np.mgrid[0:n, 0:n].astype(np.float32); c = n / 2; r = np.hypot(X - c, Y - c); R = n * .315; hole = soft(r, R, 1.5); flange = np.exp(-((r - R - 6) / 5.5) ** 2); edge = np.minimum(X, n - 1 - X); lip = soft(edge, 9, 4); h = flange * 7 + lip * 6; riv = np.zeros_like(h)
    for y in range(16, n, 32): riv = np.maximum(riv, np.maximum(np.sqrt(np.clip(16 - (X - 21) ** 2 - (Y - y) ** 2, 0, None)), np.sqrt(np.clip(16 - (X - n + 22) ** 2 - (Y - y) ** 2, 0, None))) / 4)
    for x, y in ((38, 38), (n - 39, 38), (38, n - 39), (n - 39, n - 39)): q = np.hypot(X - x, Y - y); h -= 3 * soft(q, 7, 3)
    h += riv * 4; tone = field(n, 30, 41, 4); g = .59 + .08 * (tone - .5) + .05 * flange + .04 * lip - .10 * np.exp(-np.abs(r - R - 15) / 4) - .12 * (nd.gaussian_filter(riv, 2.5) - riv * .4).clip(0, 1); a = np.clip((r - R) / 26 + .5, 0, 1)
    save('ship_girder_a', np.dstack([g, g * 1.0, g * 1.005, a]), 88); save('ship_girder_nr', np.dstack([normal(h, .55), np.clip(.42 + .2 * (tone - .5), 0, 1), np.clip(1 - .35 * np.exp(-np.abs(r - R - 15) / 5), 0, 1)]), 88)

if 'signs' in what:
    S = 2048; F = '/home/user/.toolchain/fonts'; NAMES = dict(st='SairaStencilOne-Regular', bold='BarlowCondensed-Bold', semi='BarlowCondensed-SemiBold', mono='ShareTechMono-Regular'); font = lambda n, s: ImageFont.truetype(f'{F}/{NAMES[n]}.ttf', int(s)); random.seed(4); queue = []
    WHITE, INK, SLATE, WAX, AMB, IVORY = (232, 232, 226), (22, 27, 32), (62, 74, 84), (150, 18, 62), (222, 152, 34), (216, 217, 206); NZ = [field(1024, c, 70 + c, 4) for c in (3, 12, 40)]
    def noise(k, h, w): oy, ox = random.randrange(1024), random.randrange(1024); a = np.roll(NZ[k], (oy, ox), (0, 1)); return np.tile(a, (1 + h // 1024, 1 + w // 1024))[:h, :w]
    def fit(d, s, f, w, h):
        z = int(h * 1.45)
        while z > 7:
            q = font(f, z); b = d.textbbox((0, 0), s, font=q)
            if b[2] - b[0] <= w and b[3] - b[1] <= h: break
            z -= 1
        return q
    def text(d, s, q, x, y, fill): b = d.textbbox((0, 0), s, font=q); d.text((x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2), s, font=q, fill=fill)
    def plate(name, w, h, bg, fg, lines, sizes=None, head=None, f='bold'):
        """Enamel, better kept than anything the company owns: a chip here and there at the rim."""
        k = 2; im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = min(w, h) * k; pad = m * .08; d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], m * .05, fill=(*bg, 255)); d.rounded_rectangle([pad * .5, pad * .5, w * k - pad * .5, h * k - pad * .5], m * .03, outline=(*fg, 255), width=max(3, int(pad * .18))); y = pad
        if head: hh = h * k * .28; d.rectangle([pad * .5, pad * .5, w * k - pad * .5, hh + pad * .3], fill=(*head[0], 255)); text(d, head[1], fit(d, head[1], 'bold', w * k - 3 * pad, hh * .56), w * k / 2, (hh + pad * .8) / 2, (*WHITE, 255)); y = hh + pad * .5
        sz = sizes or [1] * len(lines); H = h * k - pad - y
        for s, q in zip(lines, sz): b = H * q / sum(sz); text(d, s, fit(d, s, f, w * k - 2.8 * pad, b * .64), w * k / 2, y + b / 2, (*fg, 255)); y += b
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32).copy(); yy, xx = np.mgrid[0:h, 0:w]; rim = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32); c = np.clip((noise(1, h, w) - (1 - .012 - .13 * np.exp(-rim / 4))) / .03, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - c) + np.array([84, 88, 92]) * c; a[..., :3] *= (.90 + .13 * noise(2, h, w))[..., None]; queue.append((name, a))
    def paint(name, s, w, h, col, f='st', worn=.55):
        """Stencilled on cloth or plate: the dope has taken a little of it."""
        k = 2; im = Image.new('L', (w * k, h * k), 0); d = ImageDraw.Draw(im); L = s if isinstance(s, list) else [s]; b = h * k / len(L)
        for i, t in enumerate(L): text(d, t, fit(d, t, f, w * k * .96, b * .80), w * k / 2, b * (i + .5), 255)
        a = np.asarray(im.resize((w, h), Image.LANCZOS), np.float32) / 255; gone = np.clip((noise(0, h, w) * .5 + noise(1, h, w) * .5 - .74) * 5, 0, 1) * worn; queue.append((name, np.dstack([np.broadcast_to(np.array(col, np.float32), (h, w, 3)) * (.88 + .18 * noise(1, h, w))[..., None], a * (1 - gone) * 240])))
    def seal():
        """The company's mark: a pair of scales, level, in a ring of wax."""
        n = 420; k = 2; im = Image.new('RGBA', (n * k, n * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = n; W = (*WAX, 245); I = (*IVORY, 250); d.ellipse([4, 4, 2 * n - 4, 2 * n - 4], fill=W); d.ellipse([44, 44, 2 * n - 44, 2 * n - 44], outline=I, width=12); d.ellipse([140, 140, 2 * n - 140, 2 * n - 140], outline=I, width=7)
        q = font('bold', 78); s = 'THE UNDERWRITER  *  ALL RISKS EXCEPTED  *  '; L = [d.textlength(ch, font=q) for ch in s]; t = -math.pi / 2 - .62; per = 2 * math.pi / sum(L); r = n - 93
        for ch, l in zip(s, L):
            t += l * per / 2; g = Image.new('L', (110, 110), 0); ImageDraw.Draw(g).text((55, 55), ch, font=q, fill=255, anchor='mm'); g = g.rotate(-math.degrees(t) - 90, Image.BICUBIC); im.paste(Image.new('RGBA', g.size, I), (int(c + r * math.cos(t) - 55), int(c + r * math.sin(t) - 55)), g); t += l * per / 2
        d.rectangle([c - 7, c - 170, c + 7, c + 170], fill=I); d.rectangle([c - 180, c - 122, c + 180, c - 108], fill=I); d.polygon([(c - 80, c + 190), (c + 80, c + 190), (c + 16, c + 150), (c - 16, c + 150)], fill=I); d.ellipse([c - 20, c - 196, c + 20, c - 156], fill=I)
        for g in (-1, 1): x = c + g * 172; [d.line([(x, c - 115), (x + e * 66, c + 40)], fill=I, width=6) for e in (-1, 1)]; d.chord([x - 76, c - 24, x + 76, c + 92], 0, 180, fill=I)
        a = np.asarray(im.resize((n, n), Image.LANCZOS), np.float32).copy(); a[..., :3] *= (.86 + .2 * noise(2, n, n))[..., None]; queue.append(('seal', a))
    seal(); paint('name', 'UNDERWRITER', 1500, 190, (40, 50, 60), worn=.35)
    for i, (t, u) in enumerate((('SECTION 1', 'THE FREIGHT MOUTH'), ('SECTION 2', 'THE KEEL'), ('SECTION 3', 'THE BACK'), ('SECTION 4', 'THE TRIM DECK')), 1): plate(f'sec_{i}', 420, 130, SLATE, WHITE, [t, u], [.62, 1])
    plate('floor', 440, 190, WHITE, INK, ['NO LIABILITY IS ACCEPTED', 'FOR THIS FLOOR'], None, (WAX, 'CLAUSE 14')); plate('rail', 340, 170, WHITE, INK, ['THIS RAIL IS', 'NOT COVERED'], None, (WAX, 'CLAUSE 9 (b)')); plate('fall', 340, 170, WHITE, INK, ['FALLING IS A', 'PRE-EXISTING CONDITION'], None, (WAX, 'CLAUSE 31')); plate('wind', 340, 170, WHITE, INK, ['WIND IS AN', 'ACT OF THE INSURED'], None, (WAX, 'CLAUSE 22')); plate('door', 340, 170, WHITE, INK, ['PASSAGE CONSTITUTES', 'ACCEPTANCE'], None, (WAX, 'CLAUSE 2')); plate('gas', 340, 170, WHITE, INK, ['GAS IS THE PROPERTY', 'OF THE INSURER'], None, (WAX, 'CLAUSE 40'))
    plate('return', 340, 170, SLATE, WHITE, ['RETURN SALT HERE'], None, (INK, 'BALLAST')); plate('premium', 340, 170, IVORY, INK, ['PREMIUMS RECEIVED', '60 YEARS  IN SALT'], [1, .8], (SLATE, 'ACCOUNT 0001')); plate('load', 260, 130, WHITE, INK, ['12 PERSONS', 'AT OWN RISK'], [1, .8]); plate('settle', 440, 190, AMB, INK, ['SETTLING VALVE', 'OPEN IN FULL AND FINAL SETTLEMENT'], [1.3, .7]); plate('riser', 260, 130, AMB, INK, ['RISER', 'STAND CLEAR'], [1.2, 1]); plate('panel', 260, 90, AMB, INK, ['RIP PANEL'])
    paint('outlet', ['KEEP CLEAR', 'OF OUTLET'], 440, 170, WHITE); paint('not_covered', 'NOT COVERED', 520, 100, (150, 24, 60)); paint('not_covered_w', 'NOT COVERED', 520, 100, WHITE); paint('no_step', 'NO STEP', 300, 90, (150, 24, 60)); paint('salt', ['10 T', 'RETURN SALT HERE'], 380, 150, (58, 68, 78)); paint('ten', '10 T', 200, 110, (58, 68, 78)); paint('weather', 'WEATHER SIDE', 420, 90, (58, 68, 78)); paint('lift_here', 'LIFT HERE', 300, 90, (58, 68, 78)); paint('blister', 'ASSESSOR', 320, 80, (150, 24, 60)); paint('ballast_door', 'BALLAST DOOR', 460, 90, (150, 24, 60))
    for i in range(1, 5): paint(f'n_{i}', str(i), 90, 130, (58, 68, 78))
    for c in ('S1', 'S2', 'K1', 'K2', 'K3', 'K4', 'B1', 'B2', 'C1', 'C2', 'C3', 'C4', 'F1', 'F2', 'F3', 'H1', 'H2', 'H3', 'H4'): paint(f'c_{c.lower()}', c, 130, 90, (222, 152, 34), worn=.2)
    for c in ('FR 14', 'FR 19', 'FR 24', 'FR 31', 'FR 37', 'FR 42'): paint('f_' + c[3:], c, 170, 64, (58, 68, 78))
    queue.sort(key=lambda q: (-q[1].shape[0], -q[1].shape[1])); atlas = np.zeros((S, S, 4), np.float32); y = 0; rects = {}; shelves = []
    for n, a in queue:
        h, w = a.shape[:2]; g = next((s for s in shelves if s[1] >= h and s[2] + w <= S), None)
        if not g: assert y + h <= S, f'atlas full at {n}'; g = [y, h, 0]; shelves.append(g); y += h + 4
        atlas[g[0]:g[0] + h, g[2]:g[2] + w] = a; rects[n] = [g[2], g[0], w, h]; g[2] += w + 4
    H = 1024 if y <= 1024 else 2048; a = atlas[..., 3:] / 255; c = atlas[..., :3] * a; bl, bw = np.dstack([nd.gaussian_filter(c[..., i], 6) for i in range(3)]), nd.gaussian_filter(a[..., 0], 6)[..., None]; rgb = np.where(a > .02, atlas[..., :3], np.where(bw > 1e-4, bl / np.maximum(bw, 1e-4), 128))
    Image.fromarray(np.dstack([rgb, atlas[..., 3]]).clip(0, 255).astype(np.uint8)).save(f'{OUT}/ship_signs.webp', quality=86, method=6, exact=True); json.dump(dict(size=S, rects=rects), open(f'{HERE}/ship_signs.json', 'w')); print('signs', len(rects), f'{y}/{S}', os.path.getsize(f'{OUT}/ship_signs.webp') // 1024, 'KB')
