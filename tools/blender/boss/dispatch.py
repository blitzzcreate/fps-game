"""Dispatch: the signal tower, its yard crane, the feeders on the masts and the vents of the relay cabinets. Joints and pivots come from
src/dispatch/rig.json (frame of the section `tower`, floor at y 0.6; the tower looks towards +Z).
   tools/blender/run.sh tools/blender/boss/dispatch.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
Loose nodes CONTAINER (what the crane drops) and RELAY_WRECK (what is left of a relay cabinet) are taken out and copied by the game."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/dispatch/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
EN, SL, SL2, SD, ST, RD, LP, AR = 'M_disp_enamel', 'M_disp_slate', 'M_disp_slate*', 'M_steel_dark', 'M_steel', 'M_paint_red', 'M_disp_lamp', 'M_disp_arc'
hp.reset(31)
for n_, c in {EN: (.6, .55, .42), SL: (.05, .08, .1), LP: (1, .06, .02), AR: (.6, .4, 1)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
rnd = random.Random(31); N = {'dispatch': None}; COUNT = {}; F = .6

class K(Kit):
    """One mesh per joint: no separate detail nodes. Rubber becomes dark steel, to stay within eight materials."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def ring(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
def side(k, x): return k.at((x, 0, 0), normal=(-1, 0, 0))          # local x = +z, y = up, extrudes towards -x
def plan(k, y=0.0): return k.at((0, y, 0), normal=(0, 1, 0), up=(0, 0, -1))          # local x = x, y = -z, extrudes upwards
def tag(k, name, c, n, h, **o): k.decal(name, c, h, normal=n, off=.008, **o)
def rect(hx, z0, z1, ch):          # plan outline with cut corners, for plan(): (x, -z)
    a, b = -z1, -z0; return [(-hx + ch, a), (hx - ch, a), (hx, a + ch), (hx, b - ch), (hx - ch, b), (-hx + ch, b), (-hx, b - ch), (-hx, a + ch)]
GLYPH = {'D': [[(0, 0), (0, 1), (.42, 1), (.6, .8), (.6, .2), (.42, 0), (0, 0)]], 'I': [[(.12, 0), (.12, 1)]], 'S': [[(.6, .86), (.45, 1), (.15, 1), (0, .85), (0, .65), (.15, .52), (.45, .48), (.6, .35), (.6, .15), (.45, 0), (.15, 0), (0, .14)]], 'P': [[(0, 0), (0, 1), (.45, 1), (.6, .87), (.6, .6), (.45, .46), (0, .46)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.1, .32), (.5, .32)]], 'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'C': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]]}
def letters(k, text, h, mat, t=.03, w=.13):
    """Raised letters centred on the current frame, facing +Z."""
    adv = [h * (.3 if c == 'I' else .62) + h * .26 for c in text]; x = -sum(adv) / 2 + h * .13
    for c, a in zip(text, adv):
        for line in GLYPH[c]:
            P = [(x + u * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]): L = math.hypot(bx - ax, by - ay); k.box(mat, (L + w * h * .7, w * h, t), ((ax + bx) / 2, (ay + by) / 2, t / 2), ch=.006, hide='k', rot=None) if abs(by - ay) < 1e-6 else _slant(k, mat, ax, ay, bx, by, w * h, t)
        x += a
def _slant(k, mat, ax, ay, bx, by, w, t):
    L = math.hypot(bx - ax, by - ay); a = math.degrees(math.atan2(by - ay, bx - ax))
    with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, a)): k.box(mat, (L + w * .7, w, t), (0, 0, t / 2), ch=.006, hide='k')
def insul(k, c, axis, r, n, step, mat=EN):
    """A stack of porcelain discs centred on c."""
    p = [];
    for i in range(n): t = (i - (n - 1) / 2) * step; p += [(r * .42, t - step * .5), (r * .5, t - step * .3), (r, t - step * .12, .4), (r * .96, t + step * .02), (r * .5, t + step * .3)]
    k.lathe(mat, p + [(r * .42, (n / 2) * step)], c, axis, 16, caps=True)

# ───────────────────────── legs, portal and mast
def legs():
    k = K()
    for i, (x, z) in enumerate([(-3.4, -27.2), (3.4, -27.2), (-3.4, -33.6), (3.4, -33.6)]):
        s = 1 if x > 0 else -1; e = 1 if z > -30 else -1
        k.box(SL, (1.18, 13.9, 1.18), (x, 7.6, z), ch=.05)
        for a in (-1, 1):
            for b in (-1, 1): k.box(SD, (.2, 13.96, .2), (x + a * .55, 7.6, z + b * .55), ch=.03)
        k.box(EN, (2.2, .28, 2.2), (x, F + .14, z), ch=.05); k.box(SL2, (1.6, .5, 1.6), (x, F + .5, z), ch=.06); k.bolts(ST, [], .03)
        with k.at((x, F + .28, z), normal=(0, 1, 0), up=(0, 0, -1)): k.bolts(ST, [(a, b, 0) for a in (-.95, -.32, .32, .95) for b in (-.95, .95)] + [(a, b, 0) for a in (-.95, .95) for b in (-.32, .32)], .05, .05)
        for n in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)):
            rackside = n[0] == -s; h = Vn(n, x, z, .59)
            for y0, y1 in ((3.5, 5.9), (6.1, 8.5), (8.7, 11.1), (11.3, 13.7)):
                if rackside: continue
                with k.at((h[0], (y0 + y1) / 2, h[2]), normal=n): k.slab(EN, .84, y1 - y0, .035, ch=.012, ring=.14); k.bolts(SD, [(a, b, .035) for a in (-.35, .35) for b in (-(y1 - y0) / 2 + .1, 0, (y1 - y0) / 2 - .1)], .022, .016, washer=False)
            with k.at((h[0], 1.95, h[2]), normal=n): k.slab(EN, .84, 1.1, .035, ch=.012); k.hazard((-.42, 0, .036), (.42, 0, .036), .5, (0, 0, 1), 'hazard_red')
            if n[2] == e or (e < 0 and n[0] == s): tag(k, f'num_0{i + 1}', (h[0] + n[0] * .036, 4.9, h[2] + n[2] * .036), n, .62); tag(k, ('leak_rust_1', 'leak_rust_2')[i % 2], (h[0] + n[0] * .036, 7.6, h[2] + n[2] * .036), n, 1.5)
        # Rack on the inside face
        k.box(ST, (.08, 12.6, .34), (x - s * .63, 7.9, z), ch=.01); [k.box(ST, (.1, .085, .3), (x - s * .71, 1.8 + .17 * q, z), ch=0, hide='l' if s < 0 else 'r') for q in range(73)]
    # Portal: the cabin comes to rest on it
    for z in (-27.2, -33.6):
        k.box(EN, (5.5, .5, .62), (0, 2.95, z), ch=.04, hide='lr'); [k.box(SL, (5.5, .07, .8), (0, y, z), ch=.015, hide='lr') for y in (2.67, 3.23)]; [k.box(SD, (.07, .44, .7), (q, 2.95, z), ch=.01) for q in (-1.9, -.95, 0, .95, 1.9)]
        k.hazard((-2.7, 2.95, z + (.312 if z > -30 else -.312)), (2.7, 2.95, z + (.312 if z > -30 else -.312)), .16, (0, 0, 1 if z > -30 else -1), 'hazard')
    for x in (-3.4, 3.4): k.box(EN, (.62, .5, 5.1), (x, 2.95, -30.4), ch=.04, hide='kf'); [k.box(SL, (.8, .07, 5.1), (x, y, -30.4), ch=.015, hide='kf') for y in (2.67, 3.23)]; [k.box(SD, (.7, .44, .07), (x, 2.95, -30.4 + q), ch=.01) for q in (-1.7, 0, 1.7)]
    for x in (-3.4, 3.4):
        for z in (-27.2, -33.6): s, e = (1 if x > 0 else -1), (1 if z > -30 else -1); pt.gusset(k, SL, (x - s * .6, 2.7, z), (x - s * 1.5, 2.7, z), (x - s * .6, 1.7, z), .12); pt.gusset(k, SL, (x, 2.7, z - e * .6), (x, 2.7, z - e * 1.5), (x, 1.7, z - e * .6), .12); k.cyl(SD, .2, .24, (x - s * 1.3, 3.38, z), 'y', 16, .03)
    # Foot of the mast, hydraulic lines, cable drop, ladder
    k.lathe(SL, [(1.5, F), (1.5, F + .3, 1), (1.15, F + .5), (1.05, F + 1.0, .3), (1.0, F + 1.06, 1), (1.0, 2.9), (1.06, 2.94, 1), (1.06, 3.08, 1), (.95, 3.12)], (0, 0, -30.4), 'y', 32); [k.box(SD, (.12, 1.4, .5), (1.12 * math.cos(a), F + .9, -30.4 + 1.12 * math.sin(a)), ch=.02, rot=(0, -math.degrees(a) + 90, 0)) for a in [TAU * i / 8 + .2 for i in range(8)]]
    for x in (-.9, .9): pt.pipe(k, ST, [(x, F + 1.5, -30.0), (x, F + .35, -29.6), (x * 2.6, F + .35, -29.6), (x * 2.6, F + .35, -33.2), (x * 3.0, 2.5, -33.2)], .07, 8, fillet=.2, fmat=SD)
    pt.ladder(k, (-3.4, F + .2, -34.36), (-3.4, 13.4, -34.36), w=.46, r=.022, step=.32, mat=ST, out=(0, 0, -1), sides=5, cage=None, brackets=2.4)
    with k.at((4.02, 1.9 + F, -27.2), normal=(1, 0, 0)): pt.jbox(k, .6, .9, .24, SL)
    put('legs', k)
def Vn(n, x, z, r): return (x + n[0] * r, 0, z + n[2] * r)
def column():
    for i in range(1, 5):
        r = 1.0 - .13 * i; y0 = J[f'col_{i}'][1]; k = K(); k.cyl(ST if i % 2 else SD, r, 2.8, (0, y0 + 1.4, -30.4), 'y', 28, .02); k.lathe(SL, [(r, y0 + 2.5), (r + .07, y0 + 2.53, 1), (r + .07, y0 + 2.76, 1), (r, y0 + 2.8)], (0, 0, -30.4), 'y', 28); k.cyl(SD, r + .02, .05, (0, y0 + 2.4, -30.4), 'y', 28, .01); put(f'col_{i}', k)

# ───────────────────────── cabin
HX, Z0, Z1, CZ = 4.9, -35.1, -25.7, -30.4
def window(k, w, h):
    """Mullioned window with the lit room behind it, facing +Z."""
    k.quad(AR, (-w / 2, -h / 2, -.32), (w / 2, -h / 2, -.32), (w / 2, h / 2, -.32), (-w / 2, h / 2, -.32)); pt.framed(k, EN, w + .16, h + .16, .16, .1, -.02, ch=.02)
    for i in range(int(w / .34)): x = -w / 2 + .2 + .34 * i; L = .55 + .35 * ((i * 7) % 5) / 5; k.box(SD, (.05, L, .05), (x, -h / 2 + L / 2, -.2), ch=0, rot=(8 if i % 3 else -14, 0, 0)); k.box(SD, (.09, .16, .08), (x, -h / 2 + L, -.2 + (.04 if i % 3 else -.06)), ch=.01)
    n = max(2, round(w / .7)); [k.box(SL, (.06, h, .09), (-w / 2 + w * i / n, 0, .0), ch=.01) for i in range(1, n)]; k.box(SL, (w, .06, .09), (0, h * .18, 0), ch=.01)
def cabin():
    k = K()
    # Undercarriage: slab, beams, sleeves that grip the legs
    with plan(k): k.prism(SL, rect(HX, Z0, Z1, .7), 13.05, 13.5, ch=.06, back=True, back_ch=True, ring=.4); k.prism(EN, rect(HX + .12, Z0 - .12, Z1 + .12, .76), 13.5, 13.62, ch=.03, back=True, back_ch=True)
    for x in (-2.0, 0, 2.0): k.box(SD, (.26, .34, 8.6), (x, 12.9, CZ), ch=.03)
    for z in (-34.3, -32.0, -28.8, -26.4): k.box(SD, (9.2, .22, .2), (0, 12.96, z), ch=.02)
    for x in (-3.4, 3.4):
        s = 1 if x > 0 else -1
        for z in (-27.2, -33.6):
            for y0, y1, w in ((12.35, 13.05, .16), (17.1, 18.25, .16)):
                for a in (-1, 1): k.box(SL, (w, y1 - y0, 1.86), (x + a * .85, (y0 + y1) / 2, z), ch=.03); k.box(SL, (1.56, y1 - y0, w), (x, (y0 + y1) / 2, z + a * .85), ch=.03)
                k.hazard((x - .85, y0 + .2, z + .932), (x + .85, y0 + .2, z + .932), .2, (0, 0, 1), 'hazard'); k.hazard((x + s * .932, y0 + .2, z - .85), (x + s * .932, y0 + .2, z + .85), .2, (s, 0, 0), 'hazard')
            k.box(SD, (1.5, .02, 1.5), (x, 17.5, z), ch=0); k.box(SL2, (.9, .62, .9), (x - s * 1.45, 12.72, z - .75 * (1 if z > -30 else -1)), ch=.05); k.cyl(ST, .24, .6, (x - s * 1.45, 12.72, z - 1.45 * (1 if z > -30 else -1)), 'z', 16, .03)          # drive motors of the pinions
    k.lathe(SD, [(.7, 12.7), (.7, 13.1)], (0, 0, CZ), 'y', 24, caps=True); [pt.pipe(k, ST, [(x, 13.0, -32.6), (x, 12.6, -32.6), (x, 12.6, -29.4), (x + .3, 12.6, -28.6), (x + .3, 13.0, -28.6)], .06, 7, fillet=.14, fmat=SD) for x in (-1.2, .9)]
    # Walls: enamel dado, windows, corner posts
    for n, w, c in (((0, 0, 1), 8.4, (0, 0, Z1)), ((0, 0, -1), 8.4, (0, 0, Z0)), ((1, 0, 0), 8.0, (HX, 0, CZ)), ((-1, 0, 0), 8.0, (-HX, 0, CZ))):
        with k.at(c, normal=n):
            pt.wall(k, -w / 2, w / 2, 13.62, 14.3, EN, cols=.9, rows=1, t=.03, gap=.015, rivet=.2, r=.016, seed=5, rmat=SD); k.box(SL, (w + .3, .12, .16), (0, 14.32, .02), ch=.02); k.box(SL, (w + .3, .26, .16), (0, 16.9, .02), ch=.02); k.slab(SL2, w, 2.7, .02, 0, 15.6, -.5, ch=0)
            if n[2] > 0:
                for x in (-3.3, 3.3):
                    with k.at((x, 15.55, -.02)): window(k, 2.4, 2.3)
                k.box(SL, (3.9, 2.6, .5), (0, 15.6, -.25), ch=.05); [k.box(EN, (.1, 2.5, .12), (x, 15.6, .04), ch=.02) for x in (-1.85, 1.85)]; [k.box(SD, (.3, 2.5, .4), (x, 15.6, -.2), ch=.02) for x in (-4.65, 4.65)]
            elif n[0]:
                with k.at((0, 15.55, -.02)): window(k, 5.6, 2.3)
                [k.box(EN, (.95, 2.5, .3), (x, 15.6, -.15), ch=.03) for x in (-3.4, 3.4)]
                with k.at((0, 13.96, .035)): k.slab(SL, 3.9, .5, .02, ch=.008); letters(k, 'DISPATCH', .34, EN, .045)
            else:
                k.box(EN, (8.2, 2.6, .3), (0, 15.6, -.15), ch=.04)
                with k.at((-2.4, 0, .02)): k.box(SL, (1.1, 2.3, .06), (0, 15.3, 0), ch=.02); k.box(SD, (.1, .3, .1), (.38, 15.2, .06), ch=.02)
                with k.at((1.4, 15.6, .0)): pt.louvre(k, 3.4, 1.7, 9, mat=SD, fmat=SL, back=SD, proud=True)
                pt.deck_grate(k, -3.6, -1.0, .02, 1.1, 13.7, mat=ST, frame_mat=SD, panel=1.3)
    for x in (-1, 1):
        for z in (-1, 1): k.box(SL, (.5, 3.5, .5), (x * (HX - .42), 15.3, CZ + z * 4.28), ch=.05, rot=(0, 45, 0)); k.tube(ST, [(x * (HX + .02), 13.7, CZ + z * 4.45), (x * (HX + .02), 16.8, CZ + z * 4.45)], .045, 7)
    # Chin: the shelf that carries the head, with the name of the place
    k.box(EN, (4.7, .42, 2.7), (0, 13.42, -24.42), ch=.06); k.box(SL, (4.9, .1, 2.9), (0, 13.18, -24.42), ch=.03); k.cyl(SD, 1.0, .16, (0, 13.7, -23.9), 'y', 32, .03); [pt.gusset(k, SL, (x, 13.15, -25.75), (x, 13.15, -23.4), (x, 12.3, -25.75), .12) for x in (-1.7, 1.7)]
    with k.at((0, 13.42, -23.07), normal=(0, 0, 1)): k.slab(SL, 3.9, .4, .02, ch=.008); letters(k, 'DISPATCH', .28, EN, .04)
    # Roof: eaves, hipped slope with standing seams, platform with the horns, the two signals
    with plan(k): k.prism(EN, rect(HX + .75, Z0 - .6, Z1 + .75, .9), 17.02, 17.2, ch=.05, back=True, back_ch=True, ring=.5); k.prism(SL, rect(HX + .66, Z0 - .51, Z1 + .66, .86), 17.2, 17.26, ch=.02)
    lo = [(x, 17.26, -z) for x, z in rect(HX + .5, Z0 - .35, Z1 + .5, .8)]; hi = [(x, 18.5, -z) for x, z in rect(2.5, -32.6, -28.4, .4)]
    k.loft(SL2, [lo, hi], capb=True); [pt.bar(k, SL, a, b, .1, .1, .02) for a, b in zip(lo, hi)]
    for i in (0, 2, 4, 6):          # seams on the four big slopes
        a0, a1, b0, b1 = V(lo[i]), V(lo[i + 1]), V(hi[i]), V(hi[i + 1]); [pt.bar(k, SL, a0.lerp(a1, t), b0.lerp(b1, t), .05, .09, 0) for t in [(j + 1) / 9 for j in range(8)]]
    k.box(EN, (5.1, .1, 4.3), (0, 18.54, -30.5), ch=.02); [pt.railing(k, a, b, h=.95, post=1.4, mat=EN, r=.022, sides=5, toe=False) for a, b in (((-2.45, 18.6, -28.5), (2.45, 18.6, -28.5)), ((-2.45, 18.6, -32.5), (2.45, 18.6, -32.5)), ((-2.45, 18.6, -32.5), (-2.45, 18.6, -28.5)), ((2.45, 18.6, -32.5), (2.45, 18.6, -28.5)))]
    k.box(SL, (1.5, .9, 1.7), (-1.0, 19.0, -31.2), ch=.06)
    with k.at((-.24, 19.05, -31.2), normal=(1, 0, 0)): pt.louvre(k, 1.2, .55, 5, mat=SD, fmat=SD, back=SD, proud=True)
    k.cyl(SD, .16, 1.2, (2.0, 19.1, -31.9), 'y', 14, .02); k.lathe(SD, [(.16, 19.6), (.3, 19.66, 1), (.3, 19.74), (.05, 19.95)], (2.0, 0, -31.9), 'y', 14)
    k.cyl(SD, .09, 1.5, (0, 19.3, -29.2), 'y', 12, .01)          # horn mast: four trumpets, two of them forward
    for dx, dz, L, r, y in ((-.28, 1, 1.25, .33, 19.9), (.28, 1, 1.25, .33, 19.9), (-1, .12, 1.0, .26, 19.5), (1, .12, 1.0, .26, 19.5)):
        with k.at((dx * .5, y, -29.2 + dz * .15), normal=(dx, -.18, dz)): pt.horn(k, L, r, EN); k.cyl(SD, .16, .3, (0, 0, -.1), 'z', 12, .03)
    for x in (-2.5, 2.5):          # doll posts of the two signals, ahead of the legs: the cabin comes down past those
        z = -26.05; s = 1 if x > 0 else -1; k.box(EN, (.2, 3.5, .2), (x, 18.75, z), ch=.03); k.box(SL, (.5, .2, .5), (x, 17.35, z), ch=.03); pt.rod(k, SD, (x, 18.9, z), (x - s * .2, 18.3, -28.2), .035, 6); k.lathe(RD, [(.0, 21.05), (.05, 20.95), (.14, 20.75), (.16, 20.6), (.1, 20.5), (.16, 20.44), (.16, 20.4)][::-1], (x, 0, z), 'y', 12); k.cyl(SD, .1, .28, (x, 20.1, z + .12), 'z', 12, .015); k.tube(ST, [(x - s * .16, 19.8, z + .1), (x - s * .16, 17.3, z + .1)], .018, 5); pt.ladder(k, (x, 17.5, z - .12), (x, 19.9, z - .12), w=.3, r=.014, step=.3, mat=ST, out=(0, 0, -1), sides=4, brackets=2)
    for x in (-4.6, 4.6):          # flood lamps under the front eaves, insulators at the back
        with k.at((x, 16.75, -25.1), normal=(.12 * (1 if x > 0 else -1), -.6, 1)): pt.flood(k, .2, .22, glow=EN, mat=SD)
        insul(k, (x, 17.75, -35.0), 'y', .2, 5, .17); k.cyl(ST, .05, .3, (x, 18.3, -35.0), 'y', 8, .01)
    with k.at((-1.6, 18.6, -32.2)): pt.whip(k, 3.4, .02, SD, (-.1, .2))
    [tag(k, d, c, n, h) for d, c, n, h in (('leak_rust_1', (-1.6, 13.9, -25.655), (0, 0, 1), .6), ('leak_rust_2', (4.95, 13.9, -33.2), (1, 0, 0), .6), ('leak_rust_1', (-4.95, 13.9, -28.0), (-1, 0, 0), .6), ('lbl_voltage', (4.3, 13.96, -25.655), (0, 0, 1), .36), ('lbl_voltage', (-4.3, 13.96, -25.655), (0, 0, 1), .36))]; put('cabin', k)
    for i in range(1, 5):
        x, y, z = J[f'pin_{i}']; k = K(); k.cyl(ST, .25, .3, (x, y, z), 'z', 18, .015); k.cyl(SD, .1, .46, (x, y, z), 'z', 12, .01); [k.box(ST, (.12, .08, .28), (x + .28 * math.cos(a), y + .28 * math.sin(a), z), ch=0, rot=(0, 0, math.degrees(a))) for a in [TAU * j / 12 for j in range(12)]]; put(f'pin_{i}', k)
def shutter(name, w, h, n, dec):
    """Armoured shutter hung from its top edge: thick slats on two hangers."""
    x, y, z = J[name]; k = K(len(name))
    with k.at((x, y, z), normal=n):
        k.box(SL, (w + .2, .16, .16), (0, 0, .02), ch=.03); m = 6
        for i in range(m): c = -.12 - h * (i + .5) / m; k.box(EN if i % 2 else SL2, (w, h / m * .98, .09), (0, c, .05), ch=.025, rot=(-9, 0, 0))
        for a in (-w * .36, w * .36): k.box(SL, (.16, h + .1, .08), (a, -h / 2 - .08, .13), ch=.025); k.bolts(ST, [(a, -.2 - h * j / 5, .17) for j in range(5)], .03, .024, washer=False); k.cyl(SD, .07, .3, (a, 0, .05), 'x', 12, .01)
        k.box(SD, (w + .06, .1, .16), (0, -h - .12, .06), ch=.02); k.hazard((-w / 2, -h * .5 - .1, .118), (w / 2, -h * .5 - .1, .118), .22, (0, 0, 1), 'hazard_red'); tag(k, dec, (0, -h * .25, .125), (0, 0, 1), .4); tag(k, 'scorch', (w * .2, -h * .72, .122), (0, 0, 1), .9)
    put(name, k)

# ───────────────────────── the head: a ring of signal lamps with two semaphore arms for brows
def head():
    X, Y, Z = J['head']; k = K(); k.cyl(SL, .92, .22, (0, 13.88, Z), 'y', 32, .03); k.box(SL, (4.5, .3, .8), (0, 14.02, Z), ch=.06)
    for s in (-1, 1): k.box(EN, (.24, 2.0, .7), (s * 2.12, 14.95, Z), ch=.05); k.box(SL, (.3, .5, .84), (s * 2.12, 15.6, Z), ch=.06); k.cyl(ST, .2, .2, (s * 2.32, 15.6, Z), 'x', 18, .03); pt.gusset(k, SL, (s * 2.0, 14.15, Z), (s * 1.3, 14.15, Z), (s * 2.0, 14.9, Z), .14)
    put('yoke', k); k = K()
    with k.at((0, 15.6, 0)):
        k.lathe(SL, [(0, Z - .62), (.7, Z - .6, .4), (1.0, Z - .42, 1), (1.5, Z - .1), (1.62, Z + .02, 1), (1.62, Z + .3, 1), (1.54, Z + .36, .5), (1.02, Z + .36), (.98, Z + .3), (.9, Z + .05), (0, Z)], (0, 0, 0), 'z', 48)
        k.lathe(EN, [(1.63, Z + .06), (1.7, Z + .09, 1), (1.7, Z + .23, 1), (1.63, Z + .26)], (0, 0, 0), 'z', 48); k.lathe(ST, [(1.04, Z + .355), (1.04, Z + .43, 1), (.98, Z + .43, 1), (.93, Z + .3)], (0, 0, 0), 'z', 40)
        for i in range(12):
            a = TAU * i / 12; c, s = math.cos(a), math.sin(a)
            with k.at((1.29 * c, 1.29 * s, Z + .36), normal=(0, 0, 1)):
                k.lathe(SD, [(.255, 0), (.255, .1), (.225, .16, 1), (.2, .12), (.19, .02)], (0, 0, 0), 'z', 18); k.lathe(LP, [(.2, .04), (.15, .1), (.08, .125), (0, .13)], (0, 0, 0), 'z', 14)
                k.loft(SD, [[(.235 * math.cos(t), .235 * math.sin(t), .1) for t in HOOD], [(.225 * math.cos(t), .225 * math.sin(t), .34) for t in HOOD]], closed=False); k.loft(SD, [[(.215 * math.cos(t), .215 * math.sin(t), .34) for t in HOOD], [(.225 * math.cos(t), .225 * math.sin(t), .1) for t in HOOD]], closed=False)
        with k.at((0, 0, Z + .36)): k.bolts(ST, ring(1.55, 24, 0, .13), .022, .018, washer=False)
        for s in (-1, 1): k.cyl(SD, .2, .3, (s * 1.8, 0, Z), 'x', 16, .02); k.box(SL, (.5, .34 + .56, .3), (s * 1.78, 0, Z + .42), ch=.05); k.cyl(ST, .17, .3, (s * 1.8, .28 * -s, Z + .62), 'z', 16, .02)
        for x in (-.6, 0, .6): k.tube(SD, [(x, -.5, Z - .5), (x * 1.3, -1.1, Z - .8), (x * 1.2, -1.5, Z - .3)], .05, 6, fillet=.2)
        k.box(SD, (1.4, .5, .3), (0, 0, Z - .66), ch=.05)
    put('head', k)
    k = K(); y, z = 15.6, J['core'][2]
    with k.at((0, y, 0)):
        k.lathe(AR, [(.62, z - .1), (.6, z + .08), (.46, z + .2), (.24, z + .27), (0, z + .29)], (0, 0, 0), 'z', 32); k.lathe(ST, [(.62, z - .02), (.72, z, 1), (.72, z + .1, 1), (.62, z + .12)], (0, 0, 0), 'z', 32)
        for i in range(6): a = TAU * i / 6 + .26; k.box(ST, (.18, .07, .16), (.72 * math.cos(a), .72 * math.sin(a), z + .05), ch=.012, rot=(0, 0, math.degrees(a)))
    put('core', k)
    k = K(); z = J['shut_2'][2]          # the visor over the core
    with k.at((0, y, 0)):
        k.lathe(EN, [(.98, z + .0), (.98, z + .05, 1), (.8, z + .14, .2), (.5, z + .2), (0, z + .22)], (0, 0, 0), 'z', 32); k.lathe(SD, [(0, z - .02), (.98, z)], (0, 0, 0), 'z', 32); [k.box(SL, (1.7, .1, .1), (0, 0, z + .18), ch=.02, rot=(0, 0, a)) for a in (0, 60, 120)]; k.cyl(SL, .22, .14, (0, 0, z + .2), 'z', 16, .03)
        with k.at((0, 0, z + .05)): k.bolts(ST, ring(.92, 18, .02), .02, .018, washer=False)
    put('shut_2', k)
    for n, s in (('arm_l', 1), ('arm_r', -1)): blade(n, s, 2.0, .54, .07)
    for n, s in (('sema_l', -1), ('sema_r', 1)): blade(n, s, 2.5, .5, .06, lamp=True)
HOOD = [math.radians(-20 + 220 * j / 10) for j in range(11)]
def blade(name, s, L, w, t, lamp=False):
    """A semaphore arm: red, with a white band and a fishtail, pivot at its root, reaching along s * x."""
    x, y, z = J[name]; k = K()
    with k.at((x, y, z)), k.flip('x', on=s < 0):
        k.prism(RD, [(.18, -w * .36), (L, -w / 2), (L - w * .34, 0), (L, w / 2), (.18, w * .36)], 0, t, ch=.014, back=True, back_ch=True, ring=.06); a, b = L * .68, L * .8; q = lambda u: w * (.36 + .14 * (u - .18) / (L - .18)) + .001
        k.prism(EN, [(a, -q(a)), (b, -q(b)), (b, q(b)), (a, q(a))], t, t + .008, ch=.002); k.prism(EN, [(a, -q(a)), (b, -q(b)), (b, q(b)), (a, q(a))], -.008, 0, ch=0, back=True, front=False)
        k.cyl(SD, .17, t + .1, (0, 0, t / 2), 'z', 18, .02); k.cyl(ST, .08, t + .16, (0, 0, t / 2), 'z', 12, .015); k.box(SD, (L * .55, .06, .04), (L * .36, 0, t + .015), ch=.01); k.bolts(ST, [(.26 + .22 * i, 0, t + .035) for i in range(4)], .024, .02, washer=False)
        k.box(SD, (.5, .16, .05), (-.3, 0, t / 2), ch=.015)
        if lamp:
            for u, m in ((-.38, LP), (-.72, LP)): k.lathe(SD, [(.13, -.04), (.17, -.04), (.17, .1), (.13, .1)][::-1], (u, -.14, 0), 'z', 16); k.cyl(m, .13, .05, (u, -.14, .05), 'z', 16, .01)
        else: k.box(SD, (.18, .3, .1), (-.5, 0, t / 2), ch=.03)
    put(name, k)

# ───────────────────────── yard crane
def crane():
    k = K()
    for s in (-1, 1):
        x = s * 18.6; k.box(EN, (.12, .34, 67.4), (x, 10.83, .2), ch=0, hide='kf'); [k.box(SL, (.46, .07, 67.4), (x, y, .2), ch=.012) for y in (10.65, 11.0)]; k.box(ST, (.1, .08, 67.4), (x, 11.07, .2), ch=.01)
        [k.box(SL, (.4, .3, .05), (x, 10.82, -33 + 2.1 * i), ch=0) for i in range(32)]
        for z in (32, 16, -5, -19, -31): k.box(SL, (.9, .14, .9), (x, 10.56, z), ch=.03); k.box(SD, (1.0, .1, .12), (x - s * .75, 9.75, z), ch=.02); pt.rod(k, SD, (x - s * 1.2, 9.75, z), (x - s * .2, 10.5, z), .035, 6); insul(k, (x - s * 1.1, 9.55, z), 'y', .13, 3, .12); [pt.gusset(k, SL, (x, 10.6, z + e * .4), (x, 10.6, z + e * 1.4), (x, 9.9, z + e * .36), .1) for e in (-1, 1)]
        for z in (-33.3, 33.7): k.box(RD, (.6, .6, .3), (x, 11.3, z), ch=.05); k.cyl(SD, .14, .3, (x, 11.35, z - math.copysign(.28, z)), 'z', 14, .03)
        k.hazard((x - s * .235, 10.65, -33), (x - s * .235, 10.65, 33.5), .07, (-s, 0, 0), 'hazard_red')
    put('runway', k); k = K(); X = 17.9
    for e in (-1, 1):
        z = e * 1.72; k.box(EN, (2 * X, 1.2, .42), (0, 12.05, z), ch=.03); [k.box(SL, (2 * X, .08, .62), (0, y, z), ch=.02) for y in (11.42, 12.68)]; [k.box(SL, (.08, 1.12, .54), (-17.2 + 2.15 * i, 12.05, z), ch=.015) for i in range(17)]; k.box(ST, (34, .08, .1), (0, 12.76, z), ch=.015)
        with k.at((0, 12.05, z + e * .21), normal=(0, 0, e)): k.bolts(SD, [(-17.2 + 2.15 * i + q, b, 0) for i in range(16) for q in (.2, 1.95) for b in (-.42, .42)], .028, .02, washer=False)
        k.hazard((-17.6, 11.6, z + e * .213), (17.6, 11.6, z + e * .213), .14, (0, 0, e), 'hazard'); tag(k, 'max_load', (-6.4, 12.2, z + e * .212), (0, 0, e), .42); tag(k, 'keep_clear', (9.4, 12.2, z + e * .212), (0, 0, e), .4); [tag(k, d, (q, 12.0, z + e * .213), (0, 0, e), .9) for d, q in (('leak_rust_1', -12.2), ('leak_rust_2', 3.3), ('leak_oil_1', 13.6))]
    for s in (-1, 1):
        k.box(SL, (.7, .62, 5.4), (s * 18.6, 11.75, 0), ch=.06); k.box(EN, (.76, .1, 5.0), (s * 18.6, 12.1, 0), ch=.02); [k.box(SD, (.3, .3, .2), (s * 18.6, 11.55, e * 2.8), ch=.04) for e in (-1, 1)]; k.box(RD, (.5, .5, .9), (s * 18.55, 12.4, -.9), ch=.05); k.cyl(SD, .2, .6, (s * 18.55, 12.4, .1), 'z', 16, .03)
        k.hazard((s * 18.247, 11.62, -2.6), (s * 18.247, 11.62, 2.6), .2, (-s, 0, 0), 'hazard')
    pt.deck_grate(k, -17.4, 17.4, 2.05, 2.85, 12.62, mat=ST, frame_mat=SD, panel=2.0, along_z=False); pt.railing(k, (-17.4, 12.65, 2.83), (17.4, 12.65, 2.83), h=1.0, post=2.0, mat=EN, r=.022, sides=5, toe=False); pt.cable_tray(k, (-17, 12.85, -2.1), (17, 12.85, -2.1), .24, SD, n=3)
    with k.at((15.4, 12.72, 0)): k.box(EN, (1.8, 1.3, 2.4), (0, .75, 0), ch=.06); k.box(SL, (2.0, .1, 2.6), (0, 1.44, 0), ch=.03)
    with k.at((14.48, 13.5, 0), normal=(-1, 0, 0)): pt.louvre(k, 1.5, .8, 5, mat=SD, fmat=SD, back=SD, proud=True)
    put('bridge', k)
    for q in ('fl', 'bl', 'fr', 'br'):
        x, y, z = J['wheel_' + q]; k = K(); k.lathe(ST, [(.1, -.12), (.36, -.12), (.36, -.07), (.28, -.05), (.28, .05), (.36, .07), (.36, .12), (.1, .12)][::-1], (x, y, z), 'x', 22, caps=True); [k.cyl(SD, .05, .26, (x, y + .17 * math.cos(TAU * i / 5), z + .17 * math.sin(TAU * i / 5)), 'x', 8, 0) for i in range(5)]; put('wheel_' + q, k)
    k = K()
    for x in (-1.3, 1.3): k.box(SL, (.3, .26, 4.1), (x, 12.98, 0), ch=.03); [k.cyl(ST, .14, .14, (x, 12.92, e * 1.72), 'x', 14, .015) for e in (-1, 1)]
    for e in (-1, 1): k.box(EN, (3.0, .24, .24), (0, 13.05, e * 1.35), ch=.03); k.hazard((-1.4, 13.05, e * 1.472), (1.4, 13.05, e * 1.472), .14, (0, 0, e), 'hazard')
    for e in (-1, 1): k.cyl(SD, .34, 2.2, (0, 13.5, e * .55), 'x', 22, .02); [k.cyl(ST, .42, .05, (x, 13.5, e * .55), 'x', 22, .012) for x in (-1.08, 0, 1.08)]; [k.cyl(SD, .355, .03, (.12 * x, 13.5, e * .55), 'x', 18, .008) for x in range(-8, 9) if x]
    k.box(EN, (.5, .8, 2.0), (1.45, 13.5, 0), ch=.05); k.box(SL, (.4, .6, 1.8), (-1.45, 13.4, 0), ch=.04); k.cyl(RD, .24, .8, (1.45, 14.1, 0), 'z', 18, .04); k.box(SL, (2.6, .06, 2.4), (0, 13.98, 0), ch=.02); put('trolley', k)
    k = K(); k.box(SD, (2.0, .1, .1), (0, 13.12, -.5), ch=.02); k.box(SD, (2.0, .1, .1), (0, 13.12, .5), ch=.02); put('sling', k)
    k = K()
    for x in (-.9, .9): [k.cyl(ST, .22, .06, (x, 9.85, z), 'x', 18, .012) for z in (-.5, .5)]; k.box(SL, (.14, .5, 1.5), (x + .1, 9.75, 0), ch=.03)
    k.box(EN, (3.0, .3, .5), (0, 9.45, 0), ch=.04); [k.box(EN, (.4, .3, 2.0), (x, 9.42, 0), ch=.04) for x in (-1.35, 1.35)]; k.box(SL, (1.5, .36, 1.1), (0, 9.7, 0), ch=.05); [k.box(RD, (2.6, .2, .16), (0, 9.4, e * .85), ch=.025) for e in (-1, 1)]; [k.hazard((-1.25, 9.4, e * .932), (1.25, 9.4, e * .932), .18, (0, 0, e), 'hazard') for e in (-1, 1)]; k.cyl(ST, .12, .9, (0, 9.98, 0), 'x', 12, .02); k.lathe(LP, [(.14, 9.24), (.12, 9.16), (0, 9.13)][::-1], (0, 0, 0), 'y', 16); k.lathe(SD, [(.2, 9.3), (.2, 9.15, 1), (.15, 9.15)][::-1], (0, 0, 0), 'y', 16); put('grab', k)
    for i in range(1, 5):          # claws: hinged arms with a hook turned inwards
        x, y, z = J[f'claw_{i}']; s = 1 if x > 0 else -1; k = K()
        with k.at((x, y, z)), k.flip('x', on=s < 0):
            with k.at((0, 0, .11)): k.prism(SL, [(-.12, .16), (.14, .16), (.3, -.35), (.3, -1.1), (.12, -1.55), (-.3, -1.62), (-.3, -1.5), (.02, -1.38), (.12, -1.05), (.12, -.4)], -.22, 0, ch=.025, back=True, back_ch=True)
            k.cyl(ST, .1, .34, (0, 0, 0), 'z', 14, .015); k.box(RD, (.06, .5, .24), (.31, -.72, 0), ch=.015); pt.rod(k, ST, (-.1, .3, 0), (.18, -.3, 0), .04, 7)
        put(f'claw_{i}', k)

# ───────────────────────── feeders and relay vents
def feeders():
    for q in ('l2', 'r2', 'l4', 'r4'):
        x0, y0, z0 = J['feeder_' + q]; s = 1 if x0 < 0 else -1; k = K()
        with k.at((x0, 0, z0)), k.flip('x', on=s < 0):          # local +x = into the arena
            k.box(SL, (.14, 2.2, .9), (.05, 5.5, 0), ch=.03); [k.box(SL, (.8, .14, .7), (.36, y, 0), ch=.03) for y in (4.62, 6.24)]; [pt.gusset(k, SL, (.1, 4.55, z), (.75, 4.55, z), (.1, 3.95, z), .06) for z in (-.28, .28)]
            [k.cyl(SD, .06, .1, (.12, y, z), 'x', 10, .01) for y in (4.7, 6.3) for z in (-.36, .36)]
            k.cyl(SD, .2, 1.5, (.75, 5.45, 0), 'y', 18, .02)
            for i in range(6): k.lathe(AR, [(.2, 4.82 + .22 * i), (.37, 4.85 + .22 * i), (.4, 4.92 + .22 * i), (.37, 4.99 + .22 * i), (.2, 5.02 + .22 * i)], (.75, 0, 0), 'y', 20)
            for y in (4.74, 6.18): k.cyl(ST, .46, .06, (.75, y, 0), 'y', 24, .015)
            [k.cyl(ST, .035, 1.44, (.75 + .42 * math.cos(a), 5.46, .42 * math.sin(a)), 'y', 8, 0) for a in (.0, 2.2, -2.2)]
            insul(k, (.75, 6.62, 0), 'y', .27, 4, .16); k.cyl(ST, .06, .3, (.75, 7.0, 0), 'y', 10, .01); insul(k, (.4, 6.7, .3), 'y', .14, 3, .14)
            tag(k, 'lbl_voltage', (.13, 5.5, .0), (1, 0, 0), .3); pt.pipe(k, ST, [(.4, 6.95, .3), (.4, 7.25, .3), (.1, 7.25, .3), (.1, 8.6, .3)], .04, 6, fillet=.08, fmat=SD)
        put('feeder_' + q, k)
        for h, e in (('a', -1), ('b', 1)):          # clamshell armour, hinged at the sides
            k = K()
            with k.at((x0, 0, z0)), k.flip('x', on=s < 0), k.flip('z', on=e < 0):
                A = [math.radians(a) for a in range(0, 131, 13)]; pt.k_shell(k, EN, (.75, 0, 0), .56, A, 4.72, 6.2, .06); k.loft(SL2, [[(.75 + .5 * math.cos(a), y, .5 * math.sin(a)) for a in A] for y in (4.72, 6.2)], closed=False); k.loft(SL2, [[(.75 + .5 * math.cos(a), y, .5 * math.sin(a)) for a in A[::-1]] for y in (4.72, 6.2)], closed=False); [pt.k_shell(k, SL, (.75, 0, 0), .6, A, y - .06, y + .06, .05) for y in (4.84, 5.46, 6.08)]
                k.cyl(SD, .06, 1.6, (.42, 5.46, .56), 'y', 10, .01); k.box(SL, (.16, 1.1, .05), (.75 + .42, 5.46, .42), ch=.015, rot=(0, 45, 0))
            put(f'clam_{q}_{h}', k)
def vents():
    for i in (1, 2, 3):
        x, y, z = J[f'vent_{i}']; s = 1 if x < 0 else -1; k = K()
        with k.at((x, y, z), normal=(s, 0, 0)):
            pt.framed(k, SL, 2.5, 1.0, .12, .14, ch=.02); k.slab(AR, 2.3, .8, .02, ch=0); [k.box(SD, (2.3, .05, .1), (0, -.32 + .16 * j, .06), ch=.008, rot=(-30, 0, 0)) for j in range(5)]; [k.box(SD, (.06, .8, .12), (a, 0, .06), ch=.01) for a in (-.57, 0, .57)]; k.bolts(ST, [(a, b, .14) for a in (-1.19, 0, 1.19) for b in (-.44, .44)], .024, .02, washer=False)
            for a in (-1.0, 1.0): k.cyl(SD, .05, .3, (a, .47, .14), 'x', 10, .01)
        put(f'vent_{i}', k); k = K()
        with k.at((x, y, z), normal=(s, 0, 0)): k.box(EN, (2.4, .92, .07), (0, 0, .19), ch=.025); [k.box(SL, (.12, .86, .05), (a, 0, .24), ch=.015) for a in (-.95, .95)]; tag(k, f'num_0{i}', (-.45, 0, .226), (0, 0, 1), .5); tag(k, 'lbl_voltage', (.42, 0, .226), (0, 0, 1), .42)
        put(f'flap_{i}', k)

# ───────────────────────── loose things
def loose():
    k = K(5); W, H, D = 3.0, 1.15, 2.0          # half-height container full of scrap
    k.box(SD, (W, .14, D), (0, .1, 0), ch=.03); k.box(SD, (W - .2, .3, D - .2), (0, .72, 0), ch=.05)
    for n, w, c in (((0, 0, 1), W, D), ((0, 0, -1), W, D), ((1, 0, 0), D, W), ((-1, 0, 0), D, W)):
        with k.at((n[0] * (c / 2 - .07), .62, n[2] * (c / 2 - .07)), normal=n): pt.corrugated(k, SL2 if n[2] else SL, w - .2, .92, .26, .05, grid=1.0); k.box(EN, (w - .1, .1, .12), (0, .47, .03), ch=.02); k.box(SL, (w - .1, .12, .12), (0, -.47, .03), ch=.02)
    for x in (-1, 1):
        for z in (-1, 1): k.box(SL, (.17, H, .17), (x * (W / 2 - .085), H / 2, z * (D / 2 - .085)), ch=.02); [k.box(EN, (.22, .16, .22), (x * (W / 2 - .11), y, z * (D / 2 - .11)), ch=.02) for y in (.08, H - .08)]
    r = random.Random(4)
    for i in range(26): k.box(r.choice([ST, SD, SL, RD]), (r.uniform(.2, .9), r.uniform(.05, .2), r.uniform(.1, .4)), (r.uniform(-1.05, 1.05), r.uniform(.86, 1.02), r.uniform(-.62, .62)), ch=.02, rot=(r.uniform(-25, 25), r.uniform(0, 180), r.uniform(-25, 25)))
    for e in (-1, 1): k.hazard((-1.3, .2, e * (D / 2 + .012)), (1.3, .2, e * (D / 2 + .012)), .1, (0, 0, e), 'hazard'); tag(k, 'serial_2', (.75, .72, e * (D / 2 + .006)), (0, 0, e), .16); tag(k, 'max_load', (-.7, .68, e * (D / 2 + .006)), (0, 0, e), .3)
    N['CONTAINER'] = k.node('CONTAINER', (0, 0, 0), None)
    k = K(8); r = random.Random(8); k.box(SL, (1.8, .22, 3.0), (0, .11, 0), ch=.04)          # what is left of a relay cabinet: bent plates round burnt racks
    for z in (-.95, -.3, .35, 1.0):
        h = r.uniform(.7, 1.5); k.box(SD, (1.1, h, .4), (r.uniform(-.15, .15), .2 + h / 2, z), ch=.03, rot=(r.uniform(-8, 8), r.uniform(-12, 12), r.uniform(-16, 16))); [k.box(ST, (.9, .04, .44), (0, .4 + .22 * j, z), ch=.008, rot=(0, r.uniform(-9, 9), r.uniform(-14, 14))) for j in range(int(h / .24))]
    for x, z, w, h, a, b in ((-.86, .2, 2.7, 1.25, 14, 0), (.86, -.1, 2.8, 1.9, -9, 0), (0, 1.5, 1.7, .95, 0, 18), (0, -1.5, 1.7, 1.6, 0, -11)):
        with k.at((x, .2, z), normal=(1 if x > 0 else -1, 0, 0) if x else (0, 0, 1 if z > 0 else -1)):
            with k.at((0, 0, 0), rot=((a or b) * 1.0, 0, 0)):
                n = 7; top = [(-w / 2 + w * i / n, h * r.uniform(.62, 1.05)) for i in range(n + 1)]; k.prism(SL, [(-w / 2, 0), (w / 2, 0)] + top[::-1], -.03, .03, ch=.01, back=True); k.box(EN, (w * .8, .1, .05), (0, .2, .04), ch=.01)
    for i in range(9): k.tube(SD, [(r.uniform(-.5, .5), r.uniform(.6, 1.2), r.uniform(-1.2, 1.2)), (r.uniform(-1, 1), r.uniform(1.2, 1.9), r.uniform(-1.4, 1.4)), (r.uniform(-1.2, 1.2), r.uniform(.5, 1.4), r.uniform(-1.6, 1.6))], .025, 5, fillet=.2)
    with k.at((.2, .9, 2.0), rot=(70, 20, 8)): k.box(EN, (1.5, 1.1, .05), (0, 0, 0), ch=.015); tag(k, 'scorch', (0, 0, .03), (0, 0, 1), .8)
    [tag(k, 'scorch', (0, .225, z), (0, 1, 0), 1.3) for z in (-.7, .8)]; N['RELAY_WRECK'] = k.node('RELAY_WRECK', (0, 0, 0), None)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'boss/dispatch.glb'
legs(); column(); cabin(); [shutter(n, w, 2.5, v, d) for n, w, v, d in (('shut_1', 2.6, (0, 0, 1), 'num_01'), ('shut_3', 2.6, (0, 0, 1), 'num_03'), ('shut_4', 5.8, (-1, 0, 0), 'keep_clear'), ('shut_5', 5.8, (1, 0, 0), 'keep_clear'))]; head(); crane(); feeders(); vents(); loose()
total = sum(COUNT.values()); print('[dispatch]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1]))); print('[dispatch] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=3.0)
