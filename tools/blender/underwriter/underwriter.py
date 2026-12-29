"""The Underwriter: mast and jib, the beam on its knife edge with its two run-out ends, rods, yokes, links and pans, the lantern with its ring of lamps and its shutter, the seal, the works and leaves of the four belly doors, blocks of ballast.
Joints and pivots come from src/underwriter/rig.json (frame of the section `bow`: deck at y 0.4, +z towards the way in).
   tools/blender/run.sh tools/blender/underwriter/underwriter.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The lamp material tells its parts apart by where they are at rest (src/underwriter/materials.js): move a lamp and its rule has to move with it. The foot of the mast up to 1 m and the frames of the doors are the ship's."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/underwriter/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
AL, AL2, EN, OX, ST, SD, BR, BR2, SA, SA2, WX, WX2, LP = 'M_uw_alu', 'M_uw_alu*', 'M_uw_enamel', 'M_uw_enamel*', 'M_uw_steel', 'M_uw_steel*', 'M_uw_brass', 'M_uw_brass*', 'M_uw_salt', 'M_uw_salt*', 'M_uw_wax', 'M_uw_wax*', 'M_uw_lamp'
hp.reset(71)
for n_, c in {AL: (.36, .38, .4), EN: (.55, .5, .36), ST: (.1, .11, .12), BR: (.5, .3, .08), SA: (.7, .62, .56), WX: (.3, .01, .05), LP: (.9, .1, .2)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'underwriter': None}; COUNT = {}; PX, PY, PZ = J['slew']

class K(Kit):
    """One mesh per joint: no separate detail nodes. Everything the shared parts bring along is mapped onto the materials of the machine."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD, 'M_steel_clean': ST, 'M_steel': ST, 'M_steel_dark': SD, 'M_paint_yellow': EN, 'M_paint_grey': AL, 'M_paint_white': EN, 'M_paint_red': OX, 'M_walkway': AL2})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def bar(k, m, a, b, w=.1, h=.1, ch=0): pt.bar(k, m, a, b, w, h, ch)
GLYPH = {'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'U': [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]], 'D': [[(0, 0), (0, 1), (.36, 1), (.6, .76), (.6, .24), (.36, 0), (0, 0)]], 'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]], 'R': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)], [(.3, .5), (.6, 0)]],
         'W': [[(0, 1), (.14, 0), (.3, .62), (.46, 0), (.6, 1)]], 'I': [[(.3, 0), (.3, 1)]], 'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'C': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]], 'L': [[(0, 1), (0, 0), (.56, 0)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .36), (.48, .36)]], 'S': [[(.58, .84), (.42, 1), (.16, 1), (0, .84), (0, .66), (.6, .34), (.6, .16), (.44, 0), (.16, 0), (0, .16)]],
         'G': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .46), (.34, .46)]], 'O': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .82)]], '9': [[(.1, .06), (.4, .1), (.6, .5), (.6, .8), (.44, 1), (.16, 1), (0, .8), (0, .6), (.16, .44), (.56, .44)]], '1': [[(.1, .78), (.32, 1), (.32, 0)]], '2': [[(0, .8), (.16, 1), (.44, 1), (.6, .8), (.6, .62), (0, 0), (.6, 0)]], '3': [[(0, .9), (.4, 1), (.6, .8), (.5, .54), (.24, .52)], [(.5, .54), (.6, .24), (.4, 0), (0, .1)]], '4': [[(.46, 0), (.46, 1), (0, .3), (.6, .3)]]}
def letters(k, text, h, mat, t=.03, sp=.86, w=.15):
    x = -h * sp * (len(text) - 1) / 2
    for c in text:
        for line in GLYPH.get(c, []):
            P = [(x + (u - .3) * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]):
                with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=.006, hide='k')
        x += h * sp
def holed_web(k, m, w, h, r, t=.02):
    """Sheet with one lightening hole, both faces and the flanged rim. Lies in XY, faces +Z."""
    pt.holed(k, m, w, h, r, t / 2, 20)
    with k.at((0, 0, 0), rot=(0, 180, 0)): pt.holed(k, m, w, h, r, t / 2, 20)
    k.lathe(m, [(r, -t / 2 - .02, .6), (r + .02, -t / 2 - .02, 1), (r + .02, t / 2 + .02, 1), (r, t / 2 + .02, .6), (r - .004, 0), (r, -t / 2 - .02)], axis='z', n=20)

# ───────────────────────── the mast, its jib and the stays
def mast():
    k = K(5); zc = -34.0; y0, y1 = .95, 22.4; half = lambda y: lerp(2.72, 1.75, (y - y0) / (y1 - y0)); C4 = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; pt3 = lambda c, y: V((c[0] * half(y), y, zc + c[1] * half(y))); lev = [y0 + (y1 - y0) * i / 7 for i in range(8)]
    for c in C4:          # legs: riveted angle on angle
        a, b = pt3(c, y0), pt3(c, y1); k.loft(AL, [[tuple(p + V((dx * c[0], 0, dz * c[1]))) for dx, dz in ((.2, .2), (-.2, .2), (-.2, -.2), (.2, -.2))][::(1 if c[0] * c[1] > 0 else -1)] for p in (a, b)], closed=True, flipn=True)
        for i in range(24): p = a.lerp(b, (i + .5) / 24); [k.box(ST, (.05, .05, .05), p + V(((.21 if q else e * .1) * c[0], 0, (e * .1 if q else .21) * c[1])), ch=.018) for q in (0, 1) for e in (-1, 1)]
        k.box(ST, (.72, .3, .72), a + V((0, .1, 0)), ch=.05); k.box(ST, (.6, .26, .6), b, ch=.04)
    for i, (a, b) in enumerate(zip(lev, lev[1:])):
        for s in range(4):
            c, d = C4[s], C4[(s + 1) % 4]; p, q, r, t = pt3(c, a), pt3(d, a), pt3(c, b), pt3(d, b); bar(k, AL2, p, t, .11, .11); bar(k, AL2, q, r, .11, .11); bar(k, AL, r, t, .2, .16, .01); m = (p + t) / 2; n = V((c[0] + d[0], 0, c[1] + d[1])).normalized()
            with k.at(m + n * .06, normal=n): k.cyl(AL2, .26, .05, axis='z', n=16, ch=.01, g=.35); k.rivets(ST, [(.2 * math.cos(TAU * j / 8), .2 * math.sin(TAU * j / 8), .025) for j in range(8)], .03, .02)
            if i == 0:          # plated at the bottom: this is where people leaned ledgers
                w = (q - p).length - .5; h = (r - p).length - .3; mid = (p + t) / 2 - n * .1
                with k.at(mid, normal=n, up=(0, 1, 0)): k.slab(OX if s == 2 else EN, w, h, .05, ch=.012, ring=.2); k.rivets(ST, [(sx * (w / 2 - .08), (j / 8 - .5) * (h - .2), .05) for sx in (-1, 1) for j in range(9)] + [((j / 10 - .5) * (w - .2), sy * (h / 2 - .08), .05) for sy in (-1, 1) for j in range(11)], .025, .018)
                if s == 2:
                    with k.at(mid + n * .055 + V((0, .35, 0)), normal=n): letters(k, 'UNDERWRITER', .36, BR, .03); k.box(BR, (4.2, .04, .03), (0, -.36, .015), ch=.008); k.box(BR, (4.2, .04, .03), (0, .36, .015), ch=.008)
                    with k.at(mid + n * .055 + V((0, -.45, 0)), normal=n): letters(k, 'CLAUSE 9', .24, BR, .02)
    pt.ladder(k, (1.2, 1.2, zc - .9), (.9, 21.8, zc - .9), .42, .022, .34, AL, out=(0, 0, -1), standoff=.3); pt.pipe(k, SD, [(-1.6, 1.1, zc - 1.2), (-1.2, 21.6, zc - 1.0)], .11, 10, flanges=(3, 9, 15), fmat=ST); pt.pipe(k, BR2, [(-1.25, 1.1, zc - 1.3), (-.9, 21.6, zc - 1.05)], .06, 8, fmat=ST)
    # Head: a platform, a king post, the jib of two lattice girders, tie rods that carry it, back stays that hold them.
    k.box(AL, (4.2, .3, 4.2), (0, 22.5, zc), ch=.05); k.box(ST, (3.6, .16, 3.6), (0, 22.74, zc), ch=.03); [bar(k, AL, (sx * 1.2, 22.7, zc + sz * 1.2), (sx * .22, 27.4, zc + sz * .22), .2, .2, .02) for sx in (-1, 1) for sz in (-1, 1)]; k.box(ST, (.9, .6, .9), (0, 27.5, zc), ch=.08); k.cyl(BR, .16, 1.0, (0, 28.2, zc), 'y', 12, .03); k.lathe(BR, [(0, 28.6), (.3, 28.75, 1), (.1, 29.0), (.02, 29.9)], (0, 0, zc), 'y', 16)
    zb = -2.0; n = 13; zs = [lerp(zc + 1.6, zb, i / n) for i in range(n + 1)]; hy = lambda z: lerp(1.9, .85, (z - zs[0]) / (zb - zs[0]))
    for s in (-1, 1):
        x = s * .85; bar(k, AL, (x, 22.4, zs[0] - 1.6), (x, 22.4, zb), .2, .16, .015); bar(k, AL, (x, 22.4 + hy(zs[0]), zs[0] - .6), (x, 22.4 + hy(zb), zb), .18, .14, .015); bar(k, ST, (x * .8, 22.27, zc + 3), (x * .8, 22.27, zb), .1, .1, .01)          # the rail the trolley runs on
        for i, (a, b) in enumerate(zip(zs, zs[1:])):
            bar(k, AL2, (x, 22.4, a), (x, 22.4 + hy(a), a), .09, .09); p, q = ((a, 22.4), (b, 22.4 + hy(b))) if i % 2 else ((a, 22.4 + hy(a)), (b, 22.4)); bar(k, AL2, (x, p[1], p[0]), (x, q[1], q[0]), .09, .07)
            with k.at((x + s * .1, 22.42, a), normal=(s, 0, 0)): k.slab(AL, .44, .4, .02, ch=.005); k.rivets(ST, [(e * .13, d * .1, .02) for e in (-1, 1) for d in (-1, 1)], .025, .018)
    for i, z in enumerate(zs): bar(k, AL, (-.85, 22.4 + hy(z), z), (.85, 22.4 + hy(z), z), .1, .08); (i < n) and bar(k, AL2, (-.85, 22.4 + hy(z), z), (.85, 22.4 + hy(zs[i + 1]), zs[i + 1]), .06, .06)
    for s in (-1, 1):
        for z in (-19.5, -5.2): a, b = V((s * .3, 27.5, zc)), V((s * .85, 22.45 + hy(z), z)); k.tube(ST, [a, b], .05, 8); [k.cyl(BR, .1, .7, tuple(a.lerp(b, .5)), 'z', 8, .02)]; k.box(ST, (.16, .3, .4), b, ch=.03)
        k.tube(ST, [(s * .3, 27.5, zc - .2), (s * 2.7, 9.0, -37.5)], .05, 8); k.box(ST, (.3, .3, .3), (s * 2.7, 9.0, -37.5), ch=.04)
    [k.box(ST, (.5, .45, 1.9), (s * .72, 22.12, -4.0), ch=.04) for s in (-1, 1)]; k.lathe(ST, [(.62, 21.5), (1.05, 21.5, 1), (1.05, 21.85, 1), (.62, 21.85)], (0, 0, -4), 'y', 32); [k.box(BR, (.1, .12, .1), (1.06 * math.cos(TAU * i / 28), 21.6, -4 + 1.06 * math.sin(TAU * i / 28)), ch=.02, rot=(0, -math.degrees(TAU * i / 28), 0)) for i in range(28)]
    for s in (-1, 1): k.lathe(SD, [(.02, .0), (.12, .02), (.14, .16, 1), (.1, .2)], (s * 1.1, 22.0, zb), 'y', 12); k.lathe(LP, [(0, -.1), (.08, -.06), (.1, .0)], (s * 1.1, 21.98, zb), 'y', 12)
    put('mast', k)

# ───────────────────────── fork, beam, the ends that run out
def slew():
    k = K(11); k.lathe(ST, [(.5, 21.1), (.98, 21.12, 1), (.98, 21.45, 1), (.5, 21.48)], (0, 0, PZ), 'y', 32)
    for s in (-1, 1):
        z = PZ + s * .78; k.prism(EN, [(-.62, 21.2), (.62, 21.2), (.5, 20.2), (.34, 19.2), (.12, 18.86), (-.12, 18.86), (-.34, 19.2), (-.5, 20.2)], z - .07, z + .07, ch=.02, back=True, back_ch=True); k.cyl(BR, .3, .2, (0, 19.36, z), 'z', 20, .03)
        with k.at((0, 20.35, z + s * .075), normal=(0, 0, s)): k.bolts(ST, [(a * .34, b * .5, 0) for a in (-1, 1) for b in (-1, 0, 1)], .045, .035)
        # A brass arc with sixty marks, and a needle on the beam that says how far it is out.
        k.lathe(BR, [(1.3, -.02), (1.36, -.02, 1), (1.36, .02, 1), (1.3, .02)], (0, 19.4, z + s * .14), 'z', 48)
        for i in range(31): a = math.radians(30 + 4 * i); L = .16 if i % 5 == 0 else .08; k.box(BR, (.018, L, .02), ((1.3 - L / 2) * math.cos(a), 19.4 + (1.3 - L / 2) * math.sin(a), z + s * .14), ch=0, rot=(0, 0, math.degrees(a) - 90))
        [bar(k, BR, (e * .5, 20.4, z), (e * .8, 20.45, z + s * .14), .04, .04) for e in (-1, 1)]
    put('slew', k)
def beam():
    k = K(12); H = lambda x: lerp(.84, .36, min(1, abs(x) / 10.2) ** 1.15); n = 10; xs = [-10.2 + 20.4 * i / (2 * n) for i in range(2 * n + 1)]
    for s in (-1, 1):
        z = PZ + s * .44
        for e in (-1, 1):          # chords, upper and lower, bent like a bow
            pts = [(x, 19.4 + e * H(x), z) for x in xs]; k.loft(EN, [[(p[0], p[1] + dy, p[2] + dz) for dy, dz in ((-.07, -.1), (-.07, .1), (.07, .1), (.07, -.1))] for p in pts], closed=True, capa=True, capb=True); k.rivets(ST, [], .02)
            with k.at((0, 0, z + s * .1), normal=(0, 0, s)): k.rivets(ST, [(s * (xs[i] + (xs[i + 1] - xs[i]) * t), 19.4 + e * H(xs[i] + (xs[i + 1] - xs[i]) * t), 0) for i in range(2 * n) for t in (.2, .5, .8)], .028, .018)
        for i, (a, b) in enumerate(zip(xs, xs[1:])):          # webs with lightening holes, smaller and smaller
            x = (a + b) / 2; h = 2 * H(x) - .12
            if abs(x) < .6: continue
            with k.at((x, 19.4, z)): holed_web(k, AL, b - a, h, min(h * .34, .33)); k.box(AL2, (.07, h, .12), (-(b - a) / 2, 0, 0), ch=.01)
        k.lathe(BR, [(.52, -.1), (.7, -.1, 1), (.7, .1, 1), (.52, .1)], (0, 19.4, z), 'z', 32); k.lathe(EN, [(.68, -.07), (.98, -.06, 1), (.98, .06, 1), (.68, .07)], (0, 19.4, z), 'z', 32); k.prism(ST, [(-.16, 19.62), (.16, 19.62), (.0, 19.3)], z + s * .1 - .02, z + s * .42 + .02, ch=.01, back=True)          # the knife edge
        with k.at((0, 20.05, z + s * .3)): k.prism(OX, [(-.06, 0), (.06, 0), (.012, .72), (-.012, .72)], -.012, .012, ch=.004, back=True)
        with k.at((s * 3.9, 19.4, z + s * .16), normal=(0, 0, s)): k.slab(OX, 5.0, .62, .03, ch=.01); letters(k, 'THE UNDERWRITER', .32, BR, .05, .93); k.bolts(BR, [(a * 2.38, b * .2, .03) for a in (-1, 1) for b in (-1, 1)], .03, .02, washer=False)
    for x in xs[::2]:
        if abs(x) > .8: [bar(k, AL2, (x, 19.4 + e * H(x), PZ - .44), (x, 19.4 + e * H(x), PZ + .44), .08, .06) for e in (-1, 1)]
    for s in (-1, 1): k.box(ST, (.3, .72, 1.08), (s * 10.1, 19.4, PZ), ch=.05); k.lathe(LP, [(.09, .0), (.07, .08), (0, .1)], (s * 9.6, 19.4 + .43, PZ), 'y', 10)
    put('beam', k)
def ends(s, q):
    x = q * 10.6; k = K(13); z = PZ + q * .24; L = 14.2; k.box(ST, (L, .5, .18), (x - q * L / 2, 19.4, z), ch=.03); [k.box(SD, (.06, .4, .22), (x - q * (.9 + .8 * i), 19.4, z), ch=.01) for i in range(17)]; k.box(BR, (L, .05, .22), (x - q * L / 2, 19.66, z), ch=.01)
    # The mass at the end: a poise of brass discs, a sheave for the rods.
    k.box(ST, (.7, .8, .9), (x, 19.4, PZ), ch=.07); [k.lathe(BR, [(0, d), (.62, d, 1), (.66, d + .04), (.66, d + .16), (.62, d + .2, 1), (0, d + .2)], (x, 19.4, PZ), 'z', 32) for d in (-.74, .54)]; [k.lathe(BR2, [(0, e * .76 - .02), (.4, e * .76 - .02, 1), (.4, e * .76 + .02, 1), (0, e * .76 + .02)], (x, 19.4, PZ), 'z', 24) for e in (-1, 1)]
    k.box(ST, (.34, .36, .8), (x, 18.98, PZ), ch=.05); [k.lathe(SD, [(.05, 18.72), (.12, 18.74, 1), (.12, 18.96), (.05, 18.98)], (x, 0, PZ + e * .25), 'y', 12) for e in (-1, 1)]; [k.lathe(LP, [(0, e * .8 - .01), (.1, e * .8 - .01), (.1, e * .8 + .01), (0, e * .8 + .01)], (x, 19.4, PZ), 'z', 14) for e in (-1, 1)]; put(f'tongue_{s}', k)
    # Two rods, one metre long here: the game stretches them.
    k = K(14); [k.cyl(ST, .05, 1.0, (x, 18.9, PZ + e * .25), 'y', 10, 0) for e in (-1, 1)]; [k.cyl(SD, .02, 1.0, (x + .08, 18.9, PZ + e * .1), 'y', 6, 0) for e in (-1, 1)]; put(f'rod_{s}', k)
def yoke(s, q):
    x, y, z = J[f'yoke_{s}']; k = K(15)
    with k.at((x, y, z), normal=(1, 0, 0), up=(0, 1, 0)): k.prism(OX, [(-1.6, .0), (-1.45, .2), (-.5, .34), (.5, .34), (1.45, .2), (1.6, .0), (1.45, -.2), (-1.45, -.2)], -.17, .17, ch=.03, back=True, back_ch=True); [k.box(BR, (2.7, .05, .02), (0, -.13, d * .18), ch=.005) for d in (-1, 1)]
    for d in (-1, 1):
        with k.at((x + d * .172, y + .06, z), normal=(d, 0, 0)): letters(k, 'TARE', .26, BR, .02); k.bolts(ST, [(e * .95, 0, 0) for e in (-1, 1)], .05, .04)
    for e in (-1, 1):
        k.lathe(ST, [(.05, .3), (.12, .3, 1), (.12, .52, 1), (.05, .56)], (x, y, z + e * .25), 'y', 12); zz = z + e * 1.1; k.box(ST, (.5, .16, .5), (x, y - .26, zz), ch=.03); [k.box(ST, (.07, 1.2, .3), (x + d * .3, y - .86, zz), ch=.02) for d in (-1, 1)]; k.cyl(ST, .09, .8, (x, y - 1.36, zz), 'x', 12, .015)
    k.box(ST, (.16, .3, .5), (x, y - .38, z), ch=.04); k.tube(ST, [(x, y - .45, z)] + [(x, y - .62 - .16 * math.sin(math.radians(a)), z + .17 * math.cos(math.radians(a))) for a in range(170, -60, -20)], .055, 8)          # the bare hook
    put(f'yoke_{s}', k)
    for i in (1, 2):          # links: a coil that glows, between two brass caps; a sleeve over it
        lx, ly, lz = J[f'link_{s}{i}']; k = K(16); k.cyl(SD, .16, .9, (lx, ly, lz), 'y', 14, .01); [k.lathe(LP, [(.15, d - .055), (.25, d - .05), (.29, d), (.25, d + .05), (.15, d + .055)], (lx, ly, lz), 'y', 24) for d in (-.3, -.18, -.06, .06, .18, .3)]; [k.lathe(BR, [(0, d - .06), (.3, d - .05, 1), (.3, d + .05, 1), (0, d + .06)], (lx, ly, lz), 'y', 20) for d in (-.42, .42)]; [k.cyl(BR, .025, .8, (lx + .27 * math.cos(a), ly, lz + .27 * math.sin(a)), 'y', 6, 0) for a in (.6, 2.2, 3.7, 5.3)]; put(f'link_{s}{i}', k)
        k = K(17); k.lathe(AL, [(.4, -.48), (.44, -.47, 1), (.44, .45), (.4, .47, 1), (.36, .46), (.36, -.46)], (lx, ly, lz), 'y', 26); [k.lathe(BR, [(.44, d - .03), (.47, d - .025, 1), (.47, d + .025, 1), (.44, d + .03)], (lx, ly, lz), 'y', 26) for d in (-.38, 0, .38)]; [k.box(ST, (.05, .8, .05), (lx + .46 * math.cos(a), ly, lz + .46 * math.sin(a)), ch=.01, rot=(0, -math.degrees(a), 0)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]; put(f'lcov_{s}{i}', k)
def rough(k, c, half, seed, g=5, dent=.045):
    """A block of cut salt: six gridded faces, chipped edges, two bands of darker salt."""
    r = random.Random(900 + seed); idx = {}; P = []; f = {SA: [], SA2: []}
    def vert(*key):
        if key not in idx: q = V([e / g * 2 - 1 for e in key]); m = max(0, sum(abs(e) > .9 for e in q) - 1); idx[key] = len(P); P.append(tuple(V(c) + V([q[i] * half[i] * (1 - .06 * m * r.uniform(.4, 1.6)) + q[i] * dent * r.uniform(-1, 1) for i in range(3)])))
        return idx[key]
    for ax in range(3):
        for sd in (0, g):
            for u in range(g):
                for v in range(g):
                    q = []
                    for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)): t = [0, 0, 0]; t[ax] = sd; t[(ax + 1) % 3] = u + du; t[(ax + 2) % 3] = v + dv; q.append(vert(*t))
                    band = {0: u, 1: None, 2: v}[ax]; f[SA2 if band is not None and band == 1 + seed % 3 else SA].append(q if sd else q[::-1])
    for m, fs in f.items(): k.add(m, P, fs)
def pan(s, q):
    x, y, z = J[f'pan_{s}']; k = K(18); k.box(AL, (3.9, .1, 3.9), (x, y + .17, z), ch=.02); k.box(ST, (3.5, .1, .16), (x, y + .05, z), ch=.02)
    for i in range(-3, 4): k.box(AL2, (.1, .14, 3.7), (x + i * .58, y + .07, z), ch=.015)
    for d in (-1, 1): k.box(EN, (4.1, .34, .09), (x, y + .2, z + d * 1.98), ch=.02); k.box(EN, (.09, .34, 4.1), (x + d * 1.98, y + .2, z), ch=.02); k.box(BR, (4.14, .05, .11), (x, y + .37, z + d * 1.98), ch=.012); k.box(BR, (.11, .05, 4.14), (x + d * 1.98, y + .37, z), ch=.012)
    for n_ in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)):
        with k.at((x + n_[0] * 2.026, y + .19, z + n_[2] * 2.026), normal=n_): k.rivets(ST, [((i / 14 - .5) * 3.9, d * .12, 0) for i in range(15) for d in (-1, 1)], .022, .015); k.slab(OX, 1.5, .24, .015, ch=.004); letters(k, 'GROSS' if n_[0] else 'NET', .15, BR, .025)
    for i, (dx, dz) in enumerate(((-.8, -.8), (.8, -.8), (.8, .8), (-.8, .8))):
        rough(k, (x + dx, y + .7, z + dz), (.72, .46, .72), 10 + i + (4 if q > 0 else 0), 4)
        for e in (-1, 1): bar(k, SD, (x + dx - .76, y + 1.17, z + dz + e * .3), (x + dx + .76, y + 1.17, z + dz + e * .3), .07, .03)
    for e in (-1, 1):          # four rods from the corners to the two bails that the links hold
        b = V((x, y + 1.58, z + e * 1.1)); k.box(ST, (.5, .2, .24), b, ch=.04); k.box(ST, (.12, .3, .2), b + V((0, .1, 0)), ch=.03)
        for d in (-1, 1): a = V((x + d * 1.84, y + .3, z + e * 1.84)); k.tube(ST, [a, b + V((d * .18, 0, 0))], .045, 8); k.box(ST, (.26, .2, .26), a, ch=.04); k.cyl(BR, .075, .34, tuple(a.lerp(b, .45)), 'y', 8, .015)
    put(f'pan_{s}', k); k = K(19); k.box(ST, (.2, .05, .2), (x, y + .26, z), ch=.01); put(f'load_{s}', k)

# ───────────────────────── trolley, chain, lantern, seal
def trolley():
    x, y, z = J['trolley']; k = K(21); k.box(OX, (1.0, .24, 1.2), (0, y - .02, z), ch=.05); [k.lathe(ST, [(0, -.06), (.15, -.06, 1), (.15, .06, 1), (0, .06)], (sx * .66, y + .1, z + sz * .42), 'x', 16) for sx in (-1, 1) for sz in (-1, 1)]; k.lathe(BR, [(0, -.42), (.24, -.42, 1), (.24, -.34, 1), (.16, -.3), (.16, .3), (.24, .34, 1), (.24, .42, 1), (0, .42)], (0, y - .24, z), 'x', 24); put('trolley', k)
    k = K(22); [k.cyl(ST, .035, 1.0, (.07 * math.cos(a), 21.1, PZ + .07 * math.sin(a)), 'y', 8, 0) for a in (0, TAU / 3, 2 * TAU / 3)]; put('chain', k)
def drips(k, r, y, n, seed, z0=PZ, lo=.12, hi=.5):
    """Runs of wax over an edge of radius r at height y."""
    q = random.Random(seed)
    for i in range(n):
        a = TAU * (i + q.uniform(-.3, .3)) / n; L = q.uniform(lo, hi) * q.uniform(.5, 1); w = q.uniform(.03, .065); c = (r * math.cos(a), z0 + r * math.sin(a)); k.lathe(WX if i % 3 else WX2, [(0, -L - w * 1.4), (w * .9, -L - w * .7), (w * 1.1, -L), (w * .7, -L + w * 2), (w * .75, -.04), (w * 1.7, .02), (w * 1.2, .06), (0, .08)], (c[0], y, c[1]), 'y', 7)
def lantern():
    k = K(31); c = (0, 0, PZ)
    k.lathe(EN, [(1.02, 17.52), (1.3, 17.56, 1), (1.32, 17.9), (1.3, 18.0, 1), (1.12, 18.06), (.98, 18.2, .6), (.6, 18.42), (.26, 18.5, 1), (.24, 18.62)], c, 'y', 48); k.lathe(BR, [(1.3, 17.98), (1.36, 18.0, 1), (1.36, 18.06, 1), (1.28, 18.08)], c, 'y', 48); k.lathe(BR, [(1.3, 17.52), (1.36, 17.54, 1), (1.36, 17.6, 1), (1.31, 17.62)], c, 'y', 48); k.lathe(ST, [(.24, 18.5), (.3, 18.52, 1), (.3, 18.7, 1), (.1, 18.76)], c, 'y', 20)
    for i in range(8):          # the ring of lamps, the first one in front
        a = TAU * i / 8; d = V((math.sin(a), 0, math.cos(a)))
        with k.at(V((0, 17.8, PZ)) + d * 1.29, normal=d): k.lathe(BR, [(.12, 0), (.21, .0, 1), (.21, .06, 1), (.17, .1, 1), (.15, .08)], axis='z', n=20); k.lathe(LP, [(.155, .07), (.13, .13), (.07, .17), (0, .18)], axis='z', n=16); k.rivets(ST, [(.24 * math.cos(t), .24 * math.sin(t) * .6, .0) for t in (.4, 2.7, 3.6, 5.9)], .02, .015)
        a += TAU / 16; e = V((math.sin(a), 0, math.cos(a))); p = V((0, 0, PZ)) + e * 1.0
        k.tube(BR, [p + V((0, 15.5, 0)), p + V((0, 17.55, 0))], .035, 6)
    k.lathe(LP, [(.93, 15.52), (.95, 15.7), (.95, 17.35), (.93, 17.5)], c, 'y', 40, ); [k.lathe(BR, [(.95, h - .02), (.99, h - .015, 1), (.99, h + .015, 1), (.95, h + .02)], c, 'y', 40) for h in (16.15, 16.85)]
    k.lathe(EN, [(.9, 15.2), (1.16, 15.22, 1), (1.18, 15.42), (1.14, 15.52, 1), (.92, 15.54)], c, 'y', 48); k.lathe(BR, [(1.15, 15.3), (1.21, 15.31, 1), (1.21, 15.36, 1), (1.17, 15.38)], c, 'y', 48)
    # The kettle under it, never quite clean.
    k.lathe(BR2, [(0, 14.98), (.5, 14.99), (.86, 15.05), (1.0, 15.16, .6), (.98, 15.24)], c, 'y', 40); k.lathe(WX, [(.99, 15.1), (1.05, 15.12), (1.07, 15.2), (1.02, 15.26)], c, 'y', 40); drips(k, 1.04, 15.16, 22, 4, lo=.1, hi=.34)
    for i in range(4): a = TAU * (i + .5) / 4; d = V((math.sin(a), 0, math.cos(a))); p = V((0, 15.1, PZ)) + d * .95; k.tube(BR, [p, p + d * .22 + V((0, .02, 0)), p + d * .32 + V((0, -.14, 0))], .06, 8, fillet=.08); k.lathe(WX, [(0, -.24), (.045, -.18), (.05, -.05), (.06, 0)], tuple(p + d * .32 + V((0, -.12, 0))), 'y', 8)
    with k.at((0, 15.38, PZ + 1.18), normal=(0, 0, 1)): k.slab(OX, .9, .2, .03, ch=.008); letters(k, 'CLAUSE 1', .1, BR, .04)
    put('hood', k); k = K(30); k.tube(ST, [(0, 15.0, PZ), (0, 14.9, PZ)], .3, 14); put('head', k)
    for n, sd, r in (('shut_a', 1, 1.09), ('shut_b', -1, 1.125)):          # two halves of a curved shutter in slats
        k = K(32); A = [math.radians(a) for a in range(0, 181, 12)]; ring = lambda R, y: [(sd * R * math.sin(a), y, PZ + R * math.cos(a)) for a in A]
        for j in range(9): y0 = 15.6 + j * .21; k.loft(OX if j % 4 else EN, [ring(r, y0), ring(r + .03, y0 + .03), ring(r + .03, y0 + .17), ring(r, y0 + .2)], closed=False, flipn=sd < 0); k.loft(SD, [ring(r - .012, y0 + .2), ring(r - .012, y0)], closed=False, flipn=sd < 0)
        [k.tube(BR, [(0, 15.58, PZ + e * (r + .02)), (0, 17.5, PZ + e * (r + .02))], .035, 6) for e in (-1, 1)]; k.tube(BR, ring(r + .03, 15.6), .03, 6); k.tube(BR, ring(r + .03, 17.48), .03, 6); put(n, k)
    # The seal: a stamp as wide as a cartwheel. Its face looks down until it is turned to the front; on it, back to front as on every stamp, a pair of scales.
    k = K(33); k.lathe(ST, [(1.05, 14.5), (1.24, 14.46, 1), (1.31, 14.52, 1), (1.33, 14.7), (1.28, 14.86, 1), (.8, 14.92), (.3, 14.94)], c, 'y', 56); k.lathe(BR, [(1.31, 14.6), (1.37, 14.62, 1), (1.37, 14.7, 1), (1.32, 14.72)], c, 'y', 56); k.lathe(LP, [(0, 14.565), (.5, 14.565), (1.06, 14.56)], c, 'y', 48); [k.box(BR, (.03, .05, .14), (1.17 * math.sin(TAU * i / 48), 14.47, PZ + 1.17 * math.cos(TAU * i / 48)), ch=.008, rot=(0, math.degrees(TAU * i / 48), 0)) for i in range(48)]
    with k.at((0, 14.56, PZ), normal=(0, -1, 0), up=(0, 0, 1)): k.box(ST, (.07, 1.2, .07), (0, -.12, .02), ch=.015); k.box(ST, (.6, .09, .08), (0, -.72, .02), ch=.015); k.box(ST, (1.3, .08, .08), (0, .42, .02), ch=.015, rot=(0, 0, 9)); k.cyl(ST, .1, .1, (0, .42, .03), 'z', 14, .02); [(k.tube(ST, [(e * .62, .42 + e * .1, .03), (e * .8, .0 + e * .1, .03)], .018, 5), k.tube(ST, [(e * .62, .42 + e * .1, .03), (e * .44, .0 + e * .1, .03)], .018, 5), k.prism(ST, [(e * .62 - .23, e * .1), (e * .62 - .12, e * .1 - .12), (e * .62 + .12, e * .1 - .12), (e * .62 + .23, e * .1)], 0, .06, ch=.012)) for e in (-1, 1)]
    drips(k, 1.3, 14.66, 18, 9, lo=.05, hi=.2); k.lathe(WX, [(0, 15.0), (.4, 14.99), (.9, 14.95), (1.15, 14.9), (1.1, 14.86)][::-1], c, 'y', 32); put('seal', k)

# ───────────────────────── the belly doors
def door(i):
    c = J[f'door_{i}']; s = 1 if c[0] > 0 else -1; n = V((s * .6435, -.7652, 0)); fr = frame(c, n, (0, 0, 1)); k = K(40 + i)
    with k.at(mat=fr):          # local x across the hull, y along the ship, z out of it
        z = -.55; k.cyl(SD, .22, 3.7, (0, 0, z), 'y', 18, .02); [k.lathe(LP, [(.22, y - .16), (.4, y - .15), (.46, y), (.4, y + .15), (.22, y + .16)], (0, 0, z), 'y', 28) for y in (-1.3, -.78, -.26, .26, .78, 1.3)]; [k.lathe(BR, [(.2, y - .05), (.52, y - .04, 1), (.52, y + .04, 1), (.2, y + .05)], (0, 0, z), 'y', 28) for y in (-1.6, -1.04, -.52, 0, .52, 1.04, 1.6)]
        for e in (-1, 1): k.box(ST, (.5, .18, .8), (0, e * 1.86, z - .1), ch=.03); [k.tube(ST, [(d * .5, e * 1.4, z - .3), (d * 1.0, e * 1.4, z + .1), (d * .72, e * 1.4, z + .62)], .07, 8, fillet=.15) for d in (-1, 1)]          # the claws that hold a block
        k.box(SD, (2.9, 4.2, .06), (0, 0, z - .75), ch=.01)
        with k.at((0, 2.62, .06)): k.lathe(BR, [(0, 0), (.24, 0, 1), (.24, .08, 1), (.18, .12)], axis='z', n=20); k.lathe(LP, [(.18, .1), (.14, .18), (0, .22)], axis='z', n=16)
    put(f'door_{i}', k)
    for nme, e in (('a', -1), ('b', 1)):
        k = K(50 + i); d = e * s          # which way (local x) its hinge lies
        with k.at(mat=fr):
            w = 1.5; x = d * (1.55 - w / 2); k.box(EN if nme == 'a' else AL, (w - .02, 4.3, .06), (x, 0, .02), ch=.012, g=.1); k.box(OX, (.26, 4.3, .075), (d * .16, 0, .02), ch=.012)
            [k.box(AL2, (w - .1, .08, .1), (x, y, -.06), ch=.012) for y in (-1.9, -1.1, -.3, .5, 1.3, 1.95)]; [k.box(AL2, (.08, 4.2, .1), (x + q * .5, 0, -.06), ch=.012) for q in (-1, 1)]; [k.cyl(ST, .06, .4, (d * 1.55, y, .02), 'y', 10, .01) for y in (-1.8, -.6, .6, 1.8)]; [k.box(ST, (.5, .16, .03), (d * 1.32, y, .06), ch=.01) for y in (-1.8, -.6, .6, 1.8)]
            k.rivets(ST, [(x + q * (w / 2 - .06), -2.05 + 4.1 * j / 18, .05) for q in (-1, 1) for j in range(19)], .022, .015)
            if nme == 'a':
                with k.at((x + d * .1, .1, .055), rot=(0, 0, 90)): letters(k, f'CLAUSE {i}', .34, OX, .012)
        put(f'dleaf_{i}_{nme}', k)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'underwriter/underwriter.glb'
mast(); slew(); beam()
for s, q in (('l', -1), ('r', 1)): ends(s, q); yoke(s, q); pan(s, q)
# hood hangs on head, so head has to be there first
_put = put; order = []
def put(name, k):
    if name == 'hood': order.append((name, k)); return
    if name == 'head':
        _put(name, k)
        for a, b in order: _put(a, b)
        return
    _put(name, k)
trolley(); lantern(); put = _put; [door(i) for i in (1, 2, 3, 4)]
for i in range(1, 9): k = K(80 + i); rough(k, J[f'block_{i}'], (.75, .575, .75), i, 6); [bar(k, SD, (J[f'block_{i}'][0] - .78, J[f'block_{i}'][1] + e, J[f'block_{i}'][2]), (J[f'block_{i}'][0] + .78, J[f'block_{i}'][1] + e, J[f'block_{i}'][2]), .09, .03) for e in (.59,)]; put(f'block_{i}', k)
total = sum(COUNT.values()); print('[underwriter]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[underwriter] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
