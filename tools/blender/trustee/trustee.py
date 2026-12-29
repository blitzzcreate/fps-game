"""The Trustee: the works' glazing engine. A riveted brine tank on a frame, four sprung runners with their axle boxes and lids, the spiked wheel, the plough share on two beams that run out, the spray bar, the header it lets down through the ice, three evaporator coils under rime, the seal press with its screw, die and lamp, the charge drum behind two shutters, eight seals, and one length of rime wall (node WALL, drawn many times).
Joints and pivots come from src/trustee/rig.json (its own frame: y 0 is the ice, it looks to -z). What one bumps into is in src/trustee/index.js.
   tools/blender/run.sh tools/blender/trustee/trustee.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The lamp material tells its parts apart by where they are at rest (src/trustee/materials.js): move a lamp and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/trustee/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
TK, RE, ST, SD, BR, BR2, LG, CR, RI, RD, LP = 'M_tr_tank', 'M_tr_tank*', 'M_tr_steel', 'M_tr_steel*', 'M_tr_brass', 'M_tr_brass*', 'M_tr_lag', 'M_tr_lag*', 'M_tr_rime', 'M_tr_rime*', 'M_tr_lamp'
hp.reset(97)
for n_, c in {TK: (.03, .05, .045), ST: (.12, .125, .13), BR: (.5, .3, .08), LG: (.06, .04, .03), RI: (.7, .8, .9), LP: (.43, .05, 1)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'world': None}; COUNT = {}; CY, R = 2.1, 1.4          # the tank: height of its axis, radius

class K(Kit):
    """One mesh per joint: no separate detail nodes. Everything the shared parts bring along is mapped onto the materials of the machine."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': LG, 'M_steel_clean': ST, 'M_steel': ST, 'M_steel_dark': SD, 'M_paint_yellow': BR, 'M_paint_grey': TK, 'M_paint_white': CR, 'M_paint_red': RE, 'M_walkway': ST, 'M_brass': BR, 'M_glow_white': LP, 'M_glow_amber': LP, 'M_glass': SD})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def bar(k, m, a, b, w=.1, h=.1, ch=0): pt.bar(k, m, a, b, w, h, ch)
def ring(k, m, r0, r1, h0, h1, c, axis, n=28): k.lathe(m, [(r0, h0), (r1, h0, 1), (r1, h1, 1), (r0, h1)], c, axis, n)
C6 = [(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]
GLYPH = {'F': [[(0, 0), (0, 1), (.56, 1)], [(0, .52), (.44, .52)]], 'Z': [[(0, 1), (.6, 1), (0, 0), (.6, 0)]], 'W': [[(0, 1), (.14, 0), (.3, .62), (.46, 0), (.6, 1)]], 'G': [C6 + [(.6, .46), (.34, .46)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'U': [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]], 'D': [[(0, 0), (0, 1), (.36, 1), (.6, .76), (.6, .24), (.36, 0), (0, 0)]], 'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]], 'R': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)], [(.3, .5), (.6, 0)]], 'I': [[(.3, 0), (.3, 1)]],
         'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'C': [C6], 'L': [[(0, 1), (0, 0), (.56, 0)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .36), (.48, .36)]], 'S': [[(.58, .84), (.42, 1), (.16, 1), (0, .84), (0, .66), (.6, .34), (.6, .16), (.44, 0), (.16, 0), (0, .16)]], 'O': [C6 + [(.6, .82)]], '0': [C6 + [(.6, .82)]], 'Q': [C6 + [(.6, .82)], [(.34, .3), (.62, -.04)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]], 'P': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)]], 'M': [[(0, 0), (0, 1), (.3, .4), (.6, 1), (.6, 0)]], 'B': [[(0, 0), (0, 1), (.4, 1), (.54, .88), (.54, .64), (.4, .52), (0, .52)], [(.4, .52), (.6, .36), (.6, .14), (.42, 0), (0, 0)]],
         'K': [[(0, 0), (0, 1)], [(.6, 1), (0, .42)], [(.2, .6), (.6, 0)]], 'Y': [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]], '1': [[(.1, .78), (.32, 1), (.32, 0)]], '2': [[(0, .8), (.16, 1), (.44, 1), (.6, .8), (.6, .62), (0, 0), (.6, 0)]], '3': [[(0, .9), (.4, 1), (.6, .8), (.5, .54), (.24, .52)], [(.5, .54), (.6, .24), (.4, 0), (0, .1)]], '4': [[(.46, 0), (.46, 1), (0, .3), (.6, .3)]], '5': [[(.56, 1), (.06, 1), (0, .56), (.4, .6), (.6, .4), (.56, .12), (.36, 0), (0, .1)]], '6': [[(.5, 1), (.14, .7), (0, .3), (.16, 0), (.44, 0), (.6, .2), (.56, .46), (.36, .56), (.06, .42)]], '7': [[(0, 1), (.6, 1), (.2, 0)]], '8': [[(.3, .54), (.06, .7), (.1, .94), (.3, 1), (.5, .94), (.54, .7), (.3, .54), (0, .3), (.08, .06), (.3, 0), (.52, .06), (.6, .3), (.3, .54)]], '9': [[(.1, .06), (.4, .1), (.6, .5), (.6, .8), (.44, 1), (.16, 1), (0, .8), (0, .6), (.16, .44), (.56, .44)]]}
def letters(k, text, h, mat, t=.03, sp=.86, w=.15):
    x = -h * sp * (len(text) - 1) / 2
    for c in text:
        for line in GLYPH.get(c, []):
            P = [(x + (u - .3) * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]):
                with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=.006 if t > .026 else 0, hide='k')
        x += h * sp
# ───────────────────────── rime: lumps, feathers, icicles
def lump(k, c, size, seed, nu=20, nv=9, e=.55, rough=.1, m=RI, bottom=False):
    """A mass of rime: a box with everything rounded off it, and then grown over."""
    r = random.Random(seed); sx, sy, sz = (s / 2 for s in size); sg = lambda v, p: math.copysign(abs(v) ** p, v); P, F = [], []
    for j in range(nv + 1):
        b = lerp(-math.pi / 2 if bottom else -math.pi / 5 if c[1] else 0, math.pi / 2, j / nv)
        for i in range(nu): a = TAU * i / nu; q = 1 + r.uniform(-rough, rough) + rough * .8 * math.sin(a * 3 + j); P.append((c[0] + sx * sg(math.cos(b), e) * sg(math.cos(a), e) * q, c[1] + sy * sg(math.sin(b), e) * (1 + r.uniform(-rough, rough) * .6), c[2] + sz * sg(math.cos(b), e) * sg(math.sin(a), e) * q))
    for j in range(nv):
        for i in range(nu): u = (i + 1) % nu; F.append([j * nu + i, (j + 1) * nu + i, (j + 1) * nu + u, j * nu + u])
    k.add(m, P, F)
def feather(k, p, n, L, w, r, m=RI):
    """One needle of rime, three-sided."""
    n = V(n).normalized(); u = n.orthogonal().normalized(); v = n.cross(u); a0 = r.random() * TAU; q = [V(p) - n * .02 + (u * math.cos(a0 + TAU * i / 3) + v * math.sin(a0 + TAU * i / 3)) * w for i in range(3)] + [V(p) + n * L]; k.add(m, q, [[0, 1, 3], [1, 2, 3], [2, 0, 3]])
def fur(k, c, size, n, seed, L=(.12, .34), up=.5, lean=(0, 0, .5)):
    """Needles all over a lump, leaning with the wind of its own going."""
    r = random.Random(seed)
    for _ in range(n):
        a, b = r.random() * TAU, math.asin(r.uniform(-.25, 1)); d = V((math.cos(b) * math.cos(a), math.sin(b), math.cos(b) * math.sin(a))); p = V((c[0] + d.x * size[0] / 2 * .93, c[1] + d.y * size[1] / 2 * .93, c[2] + d.z * size[2] / 2 * .93)); feather(k, p, d + V(lean) + V((r.uniform(-.3, .3), up * r.random(), r.uniform(-.3, .3))), r.uniform(*L), r.uniform(.02, .05), r)
def icicles(k, a, b, n, seed, L=(.12, .5), w=.028):
    r = random.Random(seed); a, b = V(a), V(b)
    for i in range(n): p = a.lerp(b, (i + r.random()) / n); feather(k, p, (r.uniform(-.05, .05), -1, r.uniform(-.05, .05)), r.uniform(*L) * (.5 + .5 * r.random()), w * r.uniform(.6, 1.2), r, RI if r.random() < .6 else RD)
def shell(ang, r=R): a = math.radians(ang); return (r * math.cos(a), CY + r * math.sin(a)), (math.cos(a), math.sin(a), 0)

# ───────────────────────── frame, tank, pipes, the house under the press, the housing of the drum
def chassis():
    k = K(3)
    # Two girders fore and aft, crossed under the tank; outriggers to the springs of the runners.
    for s in (-1, 1):
        pt.ibeam(k, RE, (s * 1.22, .98, -5.55), (s * 1.22, .98, 5.5), .2, .36, .035)
        with k.at((s * 1.33, .98, 0), normal=(s, 0, 0)): k.rivets(ST, [(-5.3 + i * .21, d * .13, .0) for i in range(51) for d in (-1, 1)], .02, .014)
        for z in (-3.6, 3.6):
            k.box(RE, (1.0, .22, .5), (s * 1.75, 1.36, z), ch=.03); k.box(ST, (.5, .1, .7), (s * 2.1, 1.5, z), ch=.02)
            with k.at((s * 1.3, 1.36, z), normal=(0, 0, 1)): [k.prism(RE, [(0, .1), (s * .7, .1), (0, -.5)] if s > 0 else [(0, .1), (0, -.5), (s * .7, .1)], d - .015, d + .015, ch=.004, back=True) for d in (-.22, .22)]
            for d in (-.24, .24): k.cyl(ST, .04, .16, (s * 2.1, 1.6, z + d), 'y', 6, .008)
        # The sleeves the beams of the share run in.
        for z in (-5.3, -3.0, -1.0, 1.4): k.box(ST, (.3, .32, .3), (s * 1.55, .95, z), ch=.03); k.box(RE, (.2, .16, .2), (s * 1.38, .95, z), ch=0)
    for z in cuts(-5.2, 5.2, 1.3): k.box(RE, (2.3, .2, .14), (0, .98, z), ch=.015)
    # The tank: shell in rings with straps, lapped seams, domed ends, saddles.
    z0, z1 = -4.0, 4.55; k.lathe(TK, [(0, z0 - .42), (.6, z0 - .36), (1.1, z0 - .2), (R - .04, z0), (R, z0 + .06)] + [(R, z) for z in cuts(z0 + .3, z1 - .3, .8)] + [(R, z1 - .06), (R - .04, z1), (1.1, z1 + .2), (0, z1 + .4)], (0, CY, 0), 'z', 56)
    Z = cuts(z0 + .1, z1 - .1, 1.4)
    for z in Z:
        ring(k, TK, R - .01, R + .03, z - .13, z + .13, (0, CY, 0), 'z', 56)
        for e in (-.085, .085):
            for i in range(44):
                (x, y), n = shell(360 * i / 44, R + .03)
                with k.at((x, y, z + e), normal=n): k.rivets(TK, [(0, 0, 0)], .024, .016)
    for i, (a, b) in enumerate(zip(Z, Z[1:])):
        for ang in ((28, 152, 208, -28) if i % 2 else (48, 132, 228, -48)):
            (x, y), n = shell(ang, R)
            with k.at((x, y, (a + b) / 2), normal=n, up=(0, 0, 1)): k.box(TK, (.16, b - a - .28, .03), (0, 0, .008), ch=.006, hide='k'); k.rivets(TK, [(e * .05, lerp(a, b, (j + 1.5) / 11) - (a + b) / 2, .02) for e in (-1, 1) for j in range(9)], .02, .013)
    for z in (-3.1, -1.2, 1.2, 3.1):
        for s in (-1, 1):
            with k.at((s * .2, 0, z), normal=(0, 0, 1)): k.prism(RE, [(s * p[0], p[1]) for p in ((.0, .8), (1.1, .8), (1.13, 1.45), (.95, 1.18), (.62, .98), (.2, .86))], -.09, .09, ch=.012, back=True, back_ch=True)
    # Name boards on both flanks, a painted waist, the plates and the maker's.
    for s in (-1, 1):
        (x, y), n = shell(14 if s > 0 else 166, R + .055)
        with k.at((x, y, -.35), normal=n): k.slab(SD, 5.5, .62, .04, ch=.012); [k.box(BR, (5.5, .035, .03), (0, e * .3, .045), ch=.008) for e in (-1, 1)]; letters(k, 'THE TRUSTEE', .4, CR, .06, 1.12)
        (x, y), n = shell(-6 if s > 0 else 186, R + .035)
        with k.at((x, y, -2.55), normal=n): k.slab(BR, .7, .34, .025, ch=.006); letters(k, 'FROZEN', .13, SD, .034, .84); k.rivets(ST, [(a * .3, b * .13, .025) for a in (-1, 1) for b in (-1, 1)], .016, .01)
        # The valve that lets hot gas through: a round plate on a stub, a wheel round it, both flanks.
        k.cyl(ST, .16, .75, (s * 1.62, 1.7, .8), 'x', 16, .01); ring(k, BR, .1, .3, 0, .07, (s * 1.86 - (.07 if s < 0 else 0), 1.7, .8), 'x', 24)
        with k.at((s * 1.93, 1.7, .8), normal=(s, 0, 0)):
            ring(k, BR, .29, .38, -.03, .07, (0, 0, 0), 'z', 32); k.lathe(LP, [(.3, .02), (.27, .07), (.1, .1), (0, .105)], axis='z', n=32); [k.box(BR, (.6, .045, .04), (0, 0, .11), ch=.012, rot=(0, 0, q)) for q in (0, 90)]; [k.cyl(ST, .02, .04, (.335 * math.cos(q), .335 * math.sin(q), .075), 'z', 6, .004) for q in [TAU * i / 8 for i in range(8)]]
        with k.at((s * 1.52, 1.18, .8), normal=(s, 0, 0)): k.slab(CR, .74, .17, .02, ch=.004); letters(k, 'DEFROST', .1, SD, .028, .86)
        # Lagged mains along the flank up to the coils, bare and white at the joints.
        px = s * 1.56; pt.pipe(k, LG, [(px, 3.0, -3.7), (px, 3.0, 3.6)], .13, 14, flanges=(.9, 2.7, 4.5, 6.3), fmat=BR); k.tube(LG, [(px, 3.0, -3.7), (px, 2.6, -4.05), (s * .95, 2.2, -4.3)], .13, 12, fillet=.2)
        for z in (-2.6, 0, 2.6): k.tube(ST, [(px, 3.0, z - .55), (px, 3.5, z - .55), (s * .9, 3.62, z - .55)], .065, 10, fillet=.14); lump(k, (px, 3.04, z - .55), (.42, .4, .5), 40 + int(z * 3) + s, 10, 5, rough=.14, bottom=True); k.cyl(BR, .11, .1, (px, 3.3, z - .55), 'y', 12, .015)
        for z in (-2.9, -1.0, 1.0, 2.9): k.box(ST, (.1, .5, .07), (s * 1.46, 2.92, z), ch=.01, rot=(0, 0, s * 34))
        icicles(k, (px, 2.88, -3.5), (px, 2.88, 3.5), 40, 60 + s, (.05, .2)); icicles(k, (s * 1.3, .82, -5.2), (s * 1.3, .82, 5.2), 40, 62 + s, (.06, .3), .022)
        # A running board and grab rails up to the coils.
        for i in range(2): k.box(LG, (.17, .045, 6.6), (s * (1.02 + i * .19), 3.36 - i * .1, 0), ch=.01, g=.06 * i, rot=(0, 0, -s * 28))
        k.tube(BR, [(s * 1.35, 3.25, -3.5), (s * 1.38, 3.72, -3.5), (s * 1.38, 3.72, 3.5), (s * 1.35, 3.25, 3.5)], .024, 6, fillet=.12); [k.tube(BR, [(s * 1.35, 3.2, z), (s * 1.38, 3.72, z)], .02, 6) for z in (-1.3, 1.3)]
        pt.ladder(k, (s * 1.62, 1.05, 3.1), (s * 1.5, 3.3, 3.1), .36, .018, .28, ST, out=(s, 0, 0), standoff=.12)
    # On top between the coils: a manhole, two safety valves.
    for z in (-1.3, 1.3): k.lathe(BR, [(.26, 3.42), (.28, 3.5, 1), (.2, 3.56), (.1, 3.6), (.09, 3.95), (.13, 3.98, 1), (.13, 4.06, 1), (0, 4.12)], (0, 0, z), 'y', 18)
    # The house under the press: framed plate, louvres, a door for whoever oils it.
    hz0, hz1 = -5.5, -4.15; k.box(TK, (2.1, 2.2, hz1 - hz0), (0, 2.15, (hz0 + hz1) / 2), ch=.05); k.box(RE, (2.24, .14, hz1 - hz0 + .14), (0, 1.12, (hz0 + hz1) / 2), ch=.02); k.box(BR, (2.24, .1, hz1 - hz0 + .14), (0, 3.26, (hz0 + hz1) / 2), ch=.02)
    with k.at((0, 0, hz0), normal=(0, 0, -1)):
        with k.at((0, 2.15, 0)): pt.framed(k, TK, 1.9, 1.9, .06, .05, 0)
        k.rivets(ST, [(e * .98, 1.25 + i * .15, .05) for e in (-1, 1) for i in range(13)], .02, .014)
        with k.at((0, 1.75, .01)): pt.louvre(k, 1.3, .72, 7, mat=SD, fmat=BR, back=SD)
        with k.at((0, 2.72, .02)): k.slab(SD, 1.66, .5, .03, ch=.01); letters(k, 'HELD FOR THE', .13, CR, .042, .92); 
        with k.at((0, 2.56, .02)): letters(k, 'TIME BEING', .13, CR, .042, .92)
    for s in (-1, 1):
        with k.at((s * 1.05, 0, -4.82), normal=(s, 0, 0)): k.slab(TK, 1.05, 1.7, .03, 0, 2.15, 0, ch=.01, ring=.12); k.rivets(ST, [(e * .46, 1.4 + i * .15, .03) for e in (-1, 1) for i in range(11)], .018, .012); pt.panel(k, SD, .5, .6, .02, 0, 1.9, .03); k.cyl(LP, .05, .03, (0, 2.62, .04), 'z', 12, .005)
    k.box(ST, (2.0, .1, 1.5), (0, 3.36, -4.82), ch=.02); ring(k, SD, .62, .8, 3.38, 3.5, (0, 0, -4.8), 'y', 36); [k.cyl(BR, .035, .05, (.71 * math.cos(q), 3.5, -4.8 + .71 * math.sin(q)), 'y', 6, .006) for q in [TAU * i / 16 for i in range(16)]]
    # Behind: the housing of the charge drum, a brass rim, its hinges.
    k.lathe(TK, [(.98, 4.6), (1.2, 4.64), (1.2, 5.62)], (0, 1.9, 0), 'z', 48); k.lathe(BR, [(1.2, 5.58), (1.27, 5.6, 1), (1.27, 5.72, 1), (1.04, 5.72, 1), (1.02, 5.6)], (0, 1.9, 0), 'z', 48); k.lathe(SD, [(1.02, 5.62), (1.02, 4.95), (0, 4.9)], (0, 1.9, 0), 'z', 40)
    for i in range(24): a = TAU * i / 24; k.cyl(ST, .026, .04, (1.15 * math.cos(a), 1.9 + 1.15 * math.sin(a), 5.73), 'z', 6, .005)
    for s in (-1, 1): [k.cyl(ST, .06, .3, (s * 1.2, 1.9 + h, 5.76), 'y', 10, .01) for h in (-.45, .45)]; k.lathe(LP, [(0, -.06), (.07, -.02), (.07, .03), (0, .08)], (s * .85, 3.05, 5.35), 'y', 10); k.cyl(BR, .08, .05, (s * .85, 2.97, 5.35), 'y', 12, .01)
    k.box(RE, (2.6, .3, .16), (0, .98, 5.5), ch=.03); [k.box(ST, (.14, .5, .5), (s * .62, 1.2, 5.75), ch=.02) for s in (-1, 1)]
    # Rime that has never been off it: on the shoulders, thick at the tail, combed back by its going.
    r = random.Random(5)
    for i in range(16): z = r.uniform(-3.8, 4.3); a = r.choice((r.uniform(52, 78), r.uniform(102, 128))); (x, y), n = shell(a, R); w = r.uniform(.4, 1.0); lump(k, (x, y - .05, z), (w, .3, w * r.uniform(1, 1.8)), 100 + i, 12, 5, rough=.16); fur(k, (x, y, z), (w, .34, w * 1.3), 26, 140 + i, (.08, .26), lean=(0, .1, .9))
    for i in range(9): a = TAU * (i + .5) / 9; p = (1.16 * math.cos(a), 1.9 + 1.16 * math.sin(a), 5.1); lump(k, p, (.4, .4, .7), 170 + i, 9, 5, rough=.18, bottom=True); fur(k, p, (.4, .4, .7), 16, 180 + i, (.08, .24), lean=(.6 * math.cos(a), .6 * math.sin(a), .7))
    put('chassis', k)

# ───────────────────────── runners, wheel
def runner(i):
    x, y, z = J[f'runner_{i}']; s = -1 if x < 0 else 1; k = K(20 + i)
    # The shoe: an oak beam on a steel blade, turned up in front like a skate.
    with k.at((x, 0, z), normal=(1, 0, 0), up=(0, 1, 0)):          # local x = -z: ahead
        nose = [(1.75, .34), (2.0, .5), (2.12, .72), (2.02, .76), (1.86, .6), (1.6, .47)]; k.prism(LG, [(-1.85, .13), (1.35, .13), (1.62, .2)] + nose + [(-1.85, .42)], -.12, .12, ch=.018, back=True, back_ch=True)
        k.prism(ST, [(-1.95, .0), (1.3, .0), (1.62, .06), (1.86, .2), (2.14, .5), (2.24, .8), (2.17, .82), (2.06, .56), (1.8, .28), (1.6, .17), (1.3, .13), (-1.95, .13)], -.045, .045, ch=.012, back=True, back_ch=True)
        for a in (-1.6, -.95, .95, 1.4): k.box(ST, (.12, .34, .28), (a, .29, 0), ch=.012); [k.cyl(BR, .024, .05, (a, .3, d * .15), 'z', 6, .005) for d in (-1, 1)]
        for e in (-1, 1): k.box(ST, (.16, .5, .1), (e * .42, .6, 0), ch=.02); bar(k, ST, (e * .42, .5, 0), (e * 1.05, .42, 0), .06, .06)
        # Leaves of the spring over the box.
        for j in range(6): L = 1.05 - j * .14; y0 = 1.12 + j * .045; k.loft(ST, [[(q * L, y0 + .19 * (q * L) ** 2 + d, w) for q in [t / 6 for t in range(-6, 7)]] for d, w in ((0, -.13), (0, .13), (.035, .13), (.035, -.13), (0, -.13))], closed=False, flipn=True)
        k.box(BR, (.2, .42, .34), (0, 1.22, 0), ch=.02); [k.cyl(ST, .06, .4, (e * 1.05, 1.36, 0), 'z', 12, .01) for e in (-1, 1)]
    # The axle box: a cast housing open to the outside, the bearing glowing in it.
    k.box(RE, (.42, .74, .86), (x - s * .02, .82, z), ch=.05); k.box(BR, (.12, .84, .96), (x + s * .19, .82, z), ch=.03)
    with k.at((x + s * .25, .82, z), normal=(s, 0, 0)): ring(k, BR, .27, .36, -.01, .06, (0, 0, 0), 'z', 28); k.lathe(LP, [(.28, -.0), (.26, .05), (.2, .06), (.17, .03)], axis='z', n=28); k.lathe(LP, [(.14, .02), (.12, .08), (0, .1)], axis='z', n=20); [k.cyl(LP, .034, .06, (.22 * math.cos(a), .22 * math.sin(a), .06), 'z', 8, .008) for a in [TAU * j / 9 for j in range(9)]]; k.bolts(ST, [(a * .38, b * .32, .0) for a in (-1, 1) for b in (-1, 1)], .035, .03)
    icicles(k, (x, .4, z - 1.5), (x, .4, z + 1.8), 14, 30 + i, (.06, .2), .02); lump(k, (x, .52, z + 1.2), (.3, .22, 1.0), 34 + i, 10, 4, rough=.16); fur(k, (x, .55, z + 1.2), (.3, .22, 1.0), 26, 38 + i, (.08, .22), lean=(0, .1, 1.1)); put(f'runner_{i}', k)
    k = K(44 + i); X = x + s * .34
    with k.at((X, .82, z), normal=(s, 0, 0)): k.slab(TK, .84, .74, .05, ch=.015, ring=.12); k.box(TK, (.84, .74, .02), (0, 0, -.005), ch=0); k.lathe(BR, [(.2, .05), (.22, .08, 1), (.1, .11), (0, .12)], axis='z', n=20); k.box(BR, (.3, .05, .05), (0, .28, .07), ch=.012); letters(k, str(i), .16, CR, .125, .8, .2); k.rivets(ST, [(a * .36, b * .3, .05) for a in (-1, 0, 1) for b in (-1, 1)], .022, .015)
    k.cyl(BR, .035, .8, (X, .44, z), 'z', 10, .008); put(f'lid_{i}', k)
def wheel():
    x, y, z = J['wheel']; k = K(50); k.lathe(ST, [(.2, -.36), (.7, -.36, 1), (.74, -.3), (.74, .3), (.7, .36, 1), (.2, .36)], (0, y, z), 'x', 36); [ring(k, SD, .73, .77, e - .03, e + .03, (0, y, z), 'x', 36) for e in (-.22, 0, .22)]; k.cyl(BR, .2, .9, (0, y, z), 'x', 18, .03); k.cyl(ST, .1, 2.3, (0, y, z), 'x', 12, .01)
    for j, e in enumerate((-.22, 0, .22)):
        for i in range(15):
            a = TAU * (i + j / 3) / 15; c, s_ = math.cos(a), math.sin(a)
            with k.at((e, y + c * .75, z + s_ * .75), normal=(0, c, s_)): k.lathe(SD, [(.05, 0), (.045, .05), (0, .2)], axis='z', n=6)
    for s in (-1, 1): [k.box(RE, (.05, .5, .12), (s * .37, y + .42 * math.cos(a), z + .42 * math.sin(a)), ch=.01, rot=(math.degrees(a), 0, 0)) for a in [TAU * i / 6 for i in range(6)]]
    put('wheel', k)

# ───────────────────────── the share, the spray bar, the header
def plough():
    k = K(60); W = 2.25; nx = 14; prof = [(-.62, .02), (-.46, .1), (-.3, .26), (-.2, .48), (-.2, .74), (-.32, .98), (-.5, 1.12)]; fr = lambda u: -6.42 - .62 * (1 - abs(u) ** 1.5)          # bowed forward in the middle
    face = lambda off: [[(u * W * (1 + .03 * (q[1] - .5)), q[1], fr(u) + q[0] * .62 + .3 + off) for u in [i / nx * 2 - 1 for i in range(nx + 1)]] for q in prof]
    k.loft(TK, face(0), closed=False, flipn=False); k.loft(SD, face(.06), closed=False, flipn=True); a, b = face(0), face(.06); k.loft(BR, [a[-1], [(p[0], p[1] + .03, p[2] + .03) for p in a[-1]], b[-1]], closed=False); [k.loft(ST, [[p[e] for p in a], [p[e] for p in b]], closed=False, flipn=e == 0) for e in (0, nx)]
    for i in range(nx): p, q = a[0][i], a[0][i + 1]; bar(k, ST, (p[0], .07, p[2] - .0), (q[0], .07, q[2] - .0), .06, .15, .01)          # cutting edge
    for i in range(1, nx, 2): [k.tube(ST, [(a[j][i][0], a[j][i][1], a[j][i][2] + .05) for j in range(len(prof))], .03, 6)]
    for i in range(nx + 1):
        for j in (1, 4): p = a[j][i]; k.lathe(ST, [(.03, 0), (.02, .02), (0, .025)], (p[0], p[1], p[2] - .0), 'y', 6)
    for i, c in enumerate('STAY'):
        u = (i - 1.5) * .34
        with k.at((u * W, .62, fr(u) + .165), normal=(-u * .55, 0, -1)): letters(k, 'STAY'[3 - i], .44, CR, .03, 1, .17)
    # Its frame and the two beams, racked, that run back through the sleeves.
    k.box(RE, (3.6, .22, .2), (0, .9, -5.9), ch=.03); k.box(RE, (3.2, .16, .16), (0, .45, -6.1), ch=.02)
    for s in (-1, 1):
        k.box(ST, (.17, .19, 8.1), (s * 1.55, .95, -1.95), ch=.02); [k.box(SD, (.1, .05, .06), (s * 1.55, 1.07, -5.4 + j * .2), ch=0, hide='b') for j in range(38)]; bar(k, RE, (s * .7, .5, -6.0), (s * 1.5, .92, -5.3), .12, .12, .015); bar(k, RE, (s * 1.7, .45, -6.15), (s * 1.55, .92, -5.3), .1, .1, .01); k.lathe(LP, [(0, -.07), (.08, -.02), (.08, .04), (0, .09)], (s * 1.9, 1.22, -6.05), 'y', 10); k.cyl(BR, .09, .06, (s * 1.9, 1.13, -6.05), 'y', 12, .01); k.box(ST, (.08, .2, .08), (s * 1.9, 1.02, -6.05), ch=.01)
    r = random.Random(8); [feather(k, (r.uniform(-2, 2), .16 + r.random() * .1, -6.35 - .3 * r.random()), (r.uniform(-.4, .4), .7, .5), r.uniform(.1, .3), .04, r) for _ in range(60)]; put('plough', k)
def spray():
    k = K(64); k.cyl(BR, .1, 4.5, (0, .55, 6.4), 'x', 16, .015); [k.lathe(BR, [(.1, -.04), (.14, -.04, 1), (.14, .04, 1), (.1, .04)], (e * .56, .55, 6.4), 'x', 16) for e in range(-4, 5)]
    for i in range(17): x = -2.1 + i * .2625; k.tube(ST, [(x, .5, 6.42), (x, .34, 6.5)], .035, 8); k.lathe(BR, [(.03, .0), (.06, -.06, 1), (.03, -.07)][::-1], (x, .33, 6.51), 'y', 10)
    for s in (-1, 1): bar(k, RE, (s * .62, 1.25, 5.9), (s * .9, .6, 6.36), .1, .14, .015); k.cyl(BR, .1, .24, (s * .62, 1.25, 5.9), 'x', 14, .015); k.tube(LG, [(s * .3, 1.4, 5.8), (s * .3, 1.3, 6.3), (s * .4, .9, 6.55), (s * .4, .6, 6.42)], .06, 9, fillet=.12); k.box(TK, (.05, .5, .5), (s * 2.27, .56, 6.42), ch=.012)
    k.loft(TK, [[(-2.2, y_, z_) for y_, z_ in HOOD] , [(2.2, y_, z_) for y_, z_ in HOOD]], closed=False, flipn=True); k.loft(SD, [[(-2.2, y_ - .02, z_ - .01) for y_, z_ in HOOD] , [(2.2, y_ - .02, z_ - .01) for y_, z_ in HOOD]], closed=False)
    icicles(k, (-2.2, .46, 6.38), (2.2, .46, 6.38), 60, 66, (.08, .36)); lump(k, (0, .74, 6.42), (4.0, .16, .34), 67, 40, 4, rough=.2); fur(k, (0, .76, 6.45), (4.1, .18, .36), 110, 68, (.08, .24), lean=(0, .1, 1)); put('spray', k)
HOOD = [(.46, 6.72), (.66, 6.7), (.78, 6.56), (.8, 6.36), (.72, 6.2)]
def header():
    """The coil it lets down through the ice: hairpins between two risers, a collar of rime where it goes in."""
    k = K(70); z = J['header'][2]
    for x in (-.5, .5): k.cyl(ST, .07, 2.75, (x, 2.0, z), 'y', 12, .01)
    for i in range(11): y = .82 + i * .19; k.tube(BR, [(-.5, y, z), (-.3, y, z + .26 * (1 if i % 2 else -1)), (.3, y, z + .26 * (1 if i % 2 else -1)), (.5, y, z)], .035, 7, fillet=.12)
    k.box(ST, (1.1, .1, .16), (0, .74, z), ch=.02); lump(k, (0, 3.12, z), (1.5, .24, 1.1), 71, 18, 5, rough=.2); fur(k, (0, 3.12, z), (1.4, .24, 1.0), 50, 72, (.08, .22), lean=(0, .5, 0)); put('header', k)

# ───────────────────────── coils and their rime
def coil(i):
    x, y, z = J[f'coil_{i}']; k = K(80 + i)
    for s in (-1, 1): k.cyl(BR, .1, 1.95, (s * .82, 3.72, z), 'z', 16, .015); [k.lathe(BR, [(.1, -.03), (.14, -.03, 1), (.14, .03, 1), (.1, .03)], (s * .82, 3.72, z + e), 'z', 16) for e in (-.9, -.3, .3, .9)]
    for j in range(7):
        zz = z - .84 + j * .28; P = [(-.82, 3.72, zz), (-.82, 4.0 + .05, zz), (-.72, 4.5, zz), (-.4, 4.52, zz), (-.4, 3.8, zz), (0, 3.8, zz), (0, 4.56, zz), (.4, 4.52, zz), (.4, 3.8, zz), (.72, 3.86, zz), (.82, 4.05, zz), (.82, 3.72, zz)]; k.tube(ST, P, .048, 8, fillet=.12, fn=3)
    for j in range(6):
        zz = z - .7 + j * .28; k.tube(LP, [(-.62, 3.72, zz), (-.6, 4.3, zz), (-.2, 4.36, zz), (-.2, 3.74, zz), (.2, 3.74, zz), (.2, 4.36, zz), (.6, 4.3, zz), (.62, 3.72, zz)], .05, 7, fillet=.1, fn=3)
    k.box(SD, (1.8, .1, 2.06), (0, 3.6, z), ch=.02); [k.box(RE, (.06, 1.02, .06), (a * .93, 4.06, z + b * 1.0), ch=.01) for a in (-1, 1) for b in (-1, 1)]; [k.box(RE, (1.9, .05, .05), (0, 4.57, z + b * 1.0), ch=.01) for b in (-1, 1)]; put(f'coil_{i}', k)
    k = K(84 + i); c = (0, 3.86, z); lump(k, c, (2.2, 1.72, 2.42), 85 + i, 40, 16, .72, .1); [lump(k, (V(c) + V((q.uniform(-.7, .7), q.uniform(.5, .72), q.uniform(-.8, .8)))), (.7, .4, .8), 90 + i * 9 + j, 11, 5, rough=.18) for q in [random.Random(i)] for j in range(10)]; fur(k, c, (2.3, 1.78, 2.5), 640, 88 + i, (.12, .38), lean=(0, .1, .9)); icicles(k, (-1.02, 3.62, z - 1), (-1.02, 3.62, z + 1), 14, 30 + i, (.1, .34)); icicles(k, (1.02, 3.62, z - 1), (1.02, 3.62, z + 1), 14, 33 + i, (.1, .34)); put(f'rime_{i}', k)

# ───────────────────────── the head: a seal press with a lamp over it
def press():
    k = K(110); z = J['press'][2]; k.lathe(BR, [(.66, 3.5), (.7, 3.52, 1), (.7, 3.6, 1), (.5, 3.64)], (0, 0, z), 'y', 36); k.box(TK, (.9, .3, 1.25), (0, 3.76, z + .08), ch=.05)
    # Two cheeks like swans' necks, carrying the nut over the die.
    for s in (-1, 1):
        with k.at((s * .3, 0, z), normal=(1, 0, 0)): k.prism(TK, [(-.55, 3.7), (.1, 3.7), (.16, 4.0), (.34, 4.24), (.92, 4.28), (.95, 4.52), (.2, 4.56), (-.12, 4.42), (-.4, 4.16), (-.62, 3.95)], -.07, .07, ch=.025, back=True, back_ch=True)
        with k.at((s * .378, 0, z), normal=(s, 0, 0)): k.lathe(BR, [(.12, 0), (.14, .02, 1), (.06, .05), (0, .055)], (0, 4.28, 0), 'z', 18)
    k.lathe(BR, [(.16, 4.18), (.22, 4.2, 1), (.22, 4.58, 1), (.15, 4.62)], (0, 0, -5.5), 'y', 24); [k.box(BR, (.7, .07, .12), (0, h, -5.5), ch=.015) for h in (4.28, 4.48)]
    # A desk behind, with the order on it; the counterweight; the hooter.
    with k.at((0, 4.0, z + .62), rot=(-24, 0, 0)): k.box(LG, (.8, .05, .5), (0, 0, 0), ch=.012); k.slab(CR, .4, .02, .3, 0, .03, -.15, ch=0); [k.box(CR, (.34, .012, .42), (a, .035 + .01 * j, .02), ch=0, rot=(0, 9 * j - 8, 0)) for j, a in enumerate((-.12, .02, .16))]
    k.box(SD, (.8, .42, .3), (0, 3.86, z + .78), ch=.04)
    for s, L in ((1, .52), (-1, .4)):
        with k.at((s * .62, 4.3, z + .25), normal=(s * .3, .18, -1)): pt.horn(k, L, .13, BR)
        bar(k, BR, (s * .35, 4.1, z + .25), (s * .62, 4.3, z + .3), .05, .05)
    ring(k, SD, .2, .3, 4.56, 4.66, (0, 0, z), 'y', 24); lump(k, (0, 3.95, z + .82), (.86, .26, .4), 111, 12, 4, rough=.2); fur(k, (0, 3.95, z + .82), (.86, .3, .4), 34, 112, (.08, .22), lean=(0, .1, 1)); put('press', k)
    k = K(114); zz = -5.5; k.cyl(ST, .075, 1.45, (0, 4.28, zz), 'y', 14, .01); [k.lathe(ST, [(.07, h - .02), (.1, h), (.07, h + .02)], (0, 0, zz), 'y', 14) for h in [3.72 + .06 * i for i in range(21)]]
    k.lathe(BR, [(.38, 3.535), (.43, 3.55, 1), (.43, 3.63, 1), (.2, 3.7), (.1, 3.74)], (0, 0, zz), 'y', 36); k.lathe(LP, [(0, 3.5), (.34, 3.5), (.4, 3.52), (.4, 3.545)], (0, 0, zz), 'y', 36); k.lathe(LP, [(.432, 3.57), (.445, 3.59), (.432, 3.61)], (0, 0, zz), 'y', 36)
    k.box(BR, (1.3, .08, .1), (0, 4.98, zz), ch=.02); [k.lathe(BR, [(0, -.12), (.09, -.08), (.13, 0), (.09, .08), (0, .12)], (e * .62, 4.98, zz), 'y', 18) for e in (-1, 1)]; k.lathe(BR, [(.1, 4.92), (.12, 4.94, 1), (.12, 5.04, 1), (0, 5.08)], (0, 0, zz), 'y', 16); put('screw', k)
    k = K(116); x, y, z = J['lamp']; pr = [(.2, 4.66)]
    for i in range(6): h = 4.68 + i * .08; b = .25 + .05 * math.sin(math.pi * (i + .5) / 6); pr += [(b, h + .005), (b + .03, h + .04), (b, h + .075)]
    k.lathe(LP, pr + [(.18, 5.18)], (0, 0, z), 'y', 32); [k.tube(BR, [(.33 * math.sin(a), 4.66, z + .33 * math.cos(a)), (.33 * math.sin(a), 5.2, z + .33 * math.cos(a))], .016, 6) for a in [TAU * (i + .5) / 6 for i in range(6)]]
    with k.at((0, y, z - .27), normal=(0, 0, -1)): ring(k, BR, .15, .2, 0, .1, (0, 0, 0), 'z', 24); k.lathe(LP, [(.15, .04), (.11, .09), (0, .11)], axis='z', n=24)
    k.lathe(BR, [(.2, 4.6), (.36, 4.62, 1), (.37, 4.67, 1), (.2, 4.68)], (0, 0, z), 'y', 28); k.lathe(BR, [(.2, 5.17), (.37, 5.18, 1), (.37, 5.22, 1), (.22, 5.3), (.06, 5.34), (0, 5.35)], (0, 0, z), 'y', 28); put('lamp', k)

# ───────────────────────── the charge drum and its shutters
def drum():
    x, y, z = J['drum']; k = K(120); k.cyl(SD, .8, .62, (0, y, z - .05), 'z', 36, .02); [k.lathe(ST, [(r, .27), (r + .035, .3), (r + .07, .27)], (0, y, z), 'z', 40) for r in (.3, .46, .62, .78)]
    for r in (.37, .53, .69): k.lathe(LP, [(r - .03, .275), (r + .02, .3), (r + .07, .275)][::-1], (0, y, z), 'z', 40)
    for i in range(12): a = TAU * i / 12; bar(k, ST, (.2 * math.cos(a), y + .2 * math.sin(a), z + .31), (.86 * math.cos(a), y + .86 * math.sin(a), z + .31), .05, .04, .006)
    k.lathe(LP, [(.2, .26), (.17, .34), (.1, .38), (0, .39)][::-1], (0, y, z), 'z', 28); ring(k, BR, .19, .26, .24, .36, (0, y, z), 'z', 28); put('drum', k)
    for nme, s, words in (('shut_l', -1, ('NOT', 'AT')), ('shut_r', 1, ('PRE', 'SENT'))):
        k = K(122); P = [(s * 1.02 * math.cos(a) * 1.0, 1.02 * math.sin(a)) for a in [math.radians(-90 + 180 * i / 16) for i in range(17)]]
        with k.at((0, y, 5.76)): k.prism(TK, P, 0, .07, ch=.015, back=True, back_ch=True); [k.box(BR, (.045, 1.9, .03), (s * .04, 0, .08), ch=.008)]; k.rivets(ST, [(s * .94 * math.cos(a), .94 * math.sin(a), .07) for a in [math.radians(-80 + 160 * i / 12) for i in range(13)]], .024, .016); [k.box(RE, (.85, .07, .03), (s * .52, h, .08), ch=.008) for h in (-.42, .42)]
        with k.at((s * .5, y + .14, 5.83)): letters(k, words[0], .2, CR, .02, .9)
        with k.at((s * .5, y - .14, 5.83)): letters(k, words[1], .2, CR, .02, .9)
        [k.box(ST, (.22, .1, .05), (s * 1.08, y + h, 5.8), ch=.01) for h in (-.45, .45)]; put(nme, k)

# ───────────────────────── what it leaves about: seals; a length of wall
def seal(i):
    x, y, z = J[f'seal_{i}']; k = K(130 + i); k.lathe(RI, [(.92, y - .02), (.9, y + .02), (.8, y + .045), (0, y + .05)][::1], (x, 0, z), 'y', 30); k.lathe(LP, [(.78, y + .048), (.75, y + .06), (.7, y + .048)][::1], (x, 0, z), 'y', 40)
    with k.at((x, y + .046, z), normal=(0, 1, 0), up=(0, 0, -1)): letters(k, 'FROZEN', .26, LP, .02, .86, .17); [k.box(LP, (.9, .02, .012), (0, e * .26, .006), ch=0) for e in (-1, 1)]
    put(f'seal_{i}', k)
def wall():
    """A length of wall as the spray bar leaves it: five heaps run together, furred on top and down the lee side. Its foot is at y 0, its long side along x."""
    k = K(150); r = random.Random(9); L, H, T_ = 3.1, 1.6, .9
    for i, x in enumerate((-1.2, -.62, .02, .66, 1.2)): lump(k, (x, 0, r.uniform(-.04, .04)), (.98 if i in (0, 4) else 1.1, 2 * H * (1 - .06 * (i % 2)), T_ * (1 - .08 * ((i + 1) % 2))), 151 + i, 14, 6, .5, .045)
    for i in range(110): s = r.choice((-1, 1)); v = r.random() ** .6; feather(k, (r.uniform(-1.5, 1.5), v * 1.3 + .1, s * T_ * .46), (r.uniform(.2, .9), r.uniform(.2, .8), s * .7), r.uniform(.08, .2), r.uniform(.025, .05), r)
    for i in range(40): feather(k, (r.uniform(-1.5, 1.5), 1.46, r.uniform(-.26, .26)), (r.uniform(.1, .7), 1, r.uniform(-.3, .3)), r.uniform(.08, .2), .04, r)
    COUNT['WALL'] = k.tris(); Kit.node(k, 'WALL')

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'trustee/trustee.glb'
N['trustee'] = hp.empty('trustee'); chassis(); [runner(i) for i in (1, 2, 3, 4)]; wheel(); plough(); spray(); header(); [coil(i) for i in (1, 2, 3)]; press(); drum(); [seal(i) for i in range(1, 9)]; wall()
total = sum(COUNT.values()); print('[trustee]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[trustee] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
