"""The Charge: the standby battery of the electric works. A steel frame twenty metres long and three storeys high with two hundred glass jars in it (five rows, both faces), copper bars along every row, a switchboard with one big moving-coil meter on either face, the main fuse behind two doors, an earthing link on either flank, four strings of porcelain on top, four collector chains, and the bogie and spreader it hangs from; crystal over its three tiers, one length of crystal wall (node WALL) and a lump for a standpipe (GUARD).
Joints and pivots come from src/charge/rig.json (its own frame: y 0 is its underside, it lies along x, its face to +z). What one bumps into is in src/charge/index.js.
   tools/blender/run.sh tools/blender/charge/charge.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The glass and the lamps tell their parts apart by where they are at rest (src/charge/materials.js): move one and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/charge/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
FR, CR, CU, BR, SL, WH, PO, LD, CH, SH, GL, LP, XT = 'M_ch_frame', 'M_ch_frame*', 'M_ch_copper', 'M_ch_copper*', 'M_ch_slate', 'M_ch_slate*', 'M_ch_porcelain', 'M_ch_porcelain*', 'M_ch_chain', 'M_ch_chain*', 'M_ch_glass', 'M_ch_lamp', 'M_ch_crystal'
hp.reset(131)
for n_, c in {FR: (.05, .045, .04), CU: (.4, .14, .05), SL: (.03, .035, .04), PO: (.1, .03, .01), CH: (.12, .11, .1), GL: (.02, .05, .1), LP: (.03, .1, 1), XT: (.7, .8, .95)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'world': None}; COUNT = {}

class K(Kit):
    """One mesh per joint: no separate detail nodes. Everything the shared parts bring along is mapped onto the materials of the machine."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SL, 'M_steel_clean': CH, 'M_steel': CH, 'M_steel_dark': FR, 'M_paint_yellow': BR, 'M_paint_grey': FR, 'M_paint_white': CR, 'M_paint_red': FR, 'M_walkway': CH, 'M_brass': BR, 'M_glow_white': LP, 'M_glow_amber': LP, 'M_glass': GL})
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

# ───────────────────────── crystal: cubes, hoppers and stairs, the way salt really grows
def cube(k, p, s, r, tilt=9, m=XT):
    """One crystal: a cube, now and then with stairs on it."""
    e = (r.uniform(-tilt, tilt), r.uniform(-tilt, tilt) + (0 if r.random() < .84 else 45), r.uniform(-tilt, tilt)); q = [s * r.uniform(.75, 1.25) for _ in range(3)]
    with k.at(p, rot=e):
        k.box(m, q, (0, 0, 0), ch=0)
        if r.random() < .6:
            ax = r.randrange(3); sg = r.choice((-1, 1)); d = q[ax] / 2
            for i in range(r.choice((1, 2, 2))): f = .68 - .26 * i; t = s * .16; c = [0, 0, 0]; c[ax] = sg * (d + t * (i + .5)); b = [v * f for v in q]; b[ax] = t; k.box(m, b, c, ch=0)
def field(k, x0, x1, y0, y1, z, sg, n, seed, size=(.22, .7), deep=.22):
    """A crust of them on a face that looks along sg * z: big ones first, small ones between them."""
    r = random.Random(seed); w, h = x1 - x0, y1 - y0; nx, ny = max(1, round(w / .62)), max(1, round(h / .62))
    for i in range(nx):
        for j in range(ny): cube(k, (x0 + w * (i + .5) / nx + r.uniform(-.08, .08), y0 + h * (j + .5) / ny + r.uniform(-.08, .08), z + sg * r.uniform(-.1, .1)), r.uniform(.5, .86), r, 3)
    for _ in range(n): cube(k, (r.uniform(x0, x1), r.uniform(y0, y1), z + sg * (r.random() ** 2 * deep + .16)), lerp(size[0], size[1], r.random() ** 2.4), r, 7)

# ───────────────────────── the frame and what is in it
ROWS, PITCH, Y0, JAR = 5, .98, .62, .68; BAYS = (-8.4, -4.4, 4.4, 8.4); POSTS = (-10.0, -6.4, -2.52, 2.52, 6.4, 10.0)
def frame_():
    k = K(3)
    # Keel: two girders fore and aft, cross beams, porcelain feet under it.
    for s in (-1, 1):
        pt.ibeam(k, FR, (-10.05, .2, s * 1.75), (10.05, .2, s * 1.75), .26, .4, .04); pt.ibeam(k, FR, (-10.05, 6.3, s * 1.75), (10.05, 6.3, s * 1.75), .24, .36, .035)
        with k.at((0, .2, s * 1.89), normal=(0, 0, s)): k.rivets(CH, [(-9.8 + i * .28, d * .13, 0) for i in range(71) for d in (-1, 1)], .022, .015)
        with k.at((0, 6.3, s * 1.88), normal=(0, 0, s)): k.rivets(CH, [(-9.8 + i * .28, d * .12, 0) for i in range(71) for d in (-1, 1)], .02, .014)
    for x in POSTS:
        pt.ibeam(k, FR, (x, .22, -1.7), (x, .22, 1.7), .2, .3, .03); pt.ibeam(k, FR, (x, 6.28, -1.7), (x, 6.28, 1.7), .18, .26, .03)
        for s in (-1, 1):
            k.box(FR, (.2, 5.8, .22), (x, 3.25, s * 1.92), ch=.02); [k.box(FR, (.34, .34, .05), (x, y, s * 2.04), ch=.01) for y in (.66, 5.9)]
            with k.at((x, 0, s * 2.03), normal=(0, 0, s)): k.rivets(CH, [(e * .06, .95 + i * .3, 0) for e in (-1, 1) for i in range(17)], .018, .012)
    for x in (-9.2, -3.6, 3.6, 9.2):
        for s in (-1, 1): k.lathe(PO, [(.1, -.4), (.24, -.4, 1), (.26, -.34), (.17, -.28), (.24, -.2, 1), (.25, -.15), (.16, -.1), (.22, -.03, 1), (.2, .02)], (x, 0, s * 1.75), 'y', 18, caps=True); k.cyl(CU, .28, .03, (x, -.385, s * 1.75), 'y', 18, .008)
    # The ends: braced, with the earthing link in the middle of each.
    for s in (-1, 1):
        x = s * 9.98
        for a, b in (((.5, -1.8), (6.0, 1.8)), ((6.0, -1.8), (.5, 1.8))): bar(k, FR, (x, a[0], a[1]), (x, b[0], b[1]), .1, .05, .008)
        k.box(FR, (.06, .8, .8), (x + s * .02, 3.25, 0), ch=.01)
        with k.at((s * 10.02, 1.3, 0), normal=(s, 0, 0)):
            k.slab(SL, 1.5, 1.35, .05, ch=.01); [k.box(PO, (.12, .12, .1), (a * .62, b * .54, .04), ch=.02) for a in (-1, 1) for b in (-1, 1)]; ring(k, BR, .3, .42, .04, .13, (0, 0, 0), 'z', 36); k.lathe(LP, [(.32, .06), (.29, .11), (.12, .14), (0, .145)], axis='z', n=32); k.box(BR, (.6, .06, .05), (0, 0, .165), ch=.012); k.cyl(BR, .07, .1, (0, 0, .17), 'z', 14, .01); [k.cyl(CH, .022, .04, (.36 * math.cos(q), .36 * math.sin(q), .13), 'z', 6, .004) for q in [TAU * i / 8 for i in range(8)]]
            with k.at((0, .53, .05)): k.slab(WH, .9, .17, .015, ch=.003); letters(k, 'EARTH', .11, SL, .02, .95)
            # From the plate a copper strap goes down to a shoe that hangs clear of the ground.
            k.box(CU, (.16, .9, .03), (0, -.85, .06), ch=.006); k.box(CU, (.4, .12, .16), (0, -1.36, .08), ch=.02)
    # Shelves, bars and jars.
    for j in range(ROWS + 1):
        y = Y0 + j * PITCH
        for s in (-1, 1):
            for a, b in ((-9.95, -2.6), (2.6, 9.95)): k.box(FR, (b - a, .1, .1), ((a + b) / 2, y - .02, s * 1.84), ch=.012); k.box(FR, (b - a, .08, .08), ((a + b) / 2, y - .02, s * 1.0), ch=0)
            if j < ROWS:
                for a, b in ((-9.9, -2.7), (2.7, 9.9)): k.box(LD, (b - a, .035, .86), ((a + b) / 2, y + .035, s * 1.42), ch=0)
    for j in range(ROWS):
        y = Y0 + j * PITCH
        for s in (-1, 1):
            z = s * 1.42
            for bx in BAYS:
                for i in range(5):
                    x = bx + (i - 2) * JAR; k.box(GL, (.56, .74, .64), (x, y + .425, z), ch=.05); k.box(LD, (.44, .05, .5), (x, y + .815, z), ch=0)
                    for e in (-1, 1): k.cyl(LD, .045, .1, (x + e * .15, y + .87, z + s * .12), 'y', 6, 0, hide='a')
                    if i < 4: k.box(CU, (.42, .03, .07), (x + JAR / 2, y + .915, z + s * .12), ch=0)          # from one jar to the next
                k.tube(CU, [(bx + 2 * JAR + .15, y + .9, z + s * .12), (bx + 2 * JAR + .36, y + .9, z + s * .12), (bx + 2 * JAR + .36, y + .9, s * .4)], .028, 6)
            # The bar the row feeds, on porcelain, in front of the shelf.
            for a, b in ((-9.85, -2.6), (2.6, 9.85)):
                k.box(CU, (b - a, .1, .035), ((a + b) / 2, y - .02, s * 2.0), ch=.008); [k.lathe(PO, [(.05, 0), (.065, .02, 1), (.045, .05), (.065, .08, 1), (.05, .1)], (x, y - .02, s * 1.89 - (.0 if s > 0 else .1)), 'z', 8) for x in cuts(a + .5, b - .5, 1.6)]
    for x in (-8.2, -4.4, 4.4, 8.2): [k.box(CU, (.16, 5.4, .05), (x + e * .3, 3.2, 0), ch=.01) for e in (-1, 1)]          # risers in the middle
    # Between the posts of the switchboard: slate above, a cell with the fuse in it below, on either face alike.
    k.box(SL, (4.9, .08, 3.9), (0, 3.3, 0), ch=0); k.box(SL, (4.9, .08, 3.9), (0, .72, 0), ch=0); [k.box(SL, (.06, 2.5, 3.9), (e * 1.85, 2.0, 0), ch=0) for e in (-1, 1)]; [k.box(CU, (.12, 2.4, .3), (e * 1.4, 2.0, z), ch=.015) for e in (-1, 1) for z in (-.9, .9)]; [k.box(CU, (1.0, .14, .3), (e * .95, 2.0, z), ch=.015) for e in (-1, 1) for z in (-.9, .9)]
    for s in (-1, 1):
        with k.at((0, 0, s * 2.14), normal=(0, 0, s)):
            k.slab(SL, 4.84, 2.3, .06, 0, 4.42, 0, ch=.012); [k.box(BR, (4.9, .07, .07), (0, y, .05), ch=.012) for y in (3.28, 5.58)]; [k.box(BR, (.07, 2.36, .07), (e * 2.44, 4.42, .05), ch=.012) for e in (-1, 1)]; [k.cyl(BR, .04, .04, (a * 2.28, 4.42 + b * 1.0, .07), 'z', 8, .008) for a in (-1, 1) for b in (-1, 1)]
            [k.slab(SL, .62, 2.42, .05, e * 2.1, 2.02, 0, ch=.01) for e in (-1, 1)]; k.slab(SL, 3.6, .22, .05, 0, .76, 0, ch=.01)
            # The meter: a dial a man's height across, a scale that shines, the needle on its own joint.
            c = (0, 4.42); k.cyl(WH, 1.0, .06, (*c, .08), 'z', 56, .01); ring(k, BR, .98, 1.12, .04, .24, (*c, 0), 'z', 56); ring(k, CU, 1.1, 1.18, .02, .1, (*c, 0), 'z', 56); [k.cyl(BR, .03, .05, (c[0] + 1.14 * math.cos(q), c[1] + 1.14 * math.sin(q), .1), 'z', 8, .006) for q in [TAU * (i + .5) / 12 for i in range(12)]]
            P = (0, 4.2); A0, A1 = 90 - 54.4, 90 + 54.4
            for i in range(41):
                a = math.radians(lerp(A1, A0, i / 40)); big = i % 10 == 0; r0, r1 = (.66 if big else .74), .84
                with k.at((P[0] + (r0 + r1) / 2 * math.cos(a), P[1] + (r0 + r1) / 2 * math.sin(a), .112), rot=(0, 0, math.degrees(a))): k.box(SL if not big else LP, (r1 - r0, .034 if big else .014, .012), (0, 0, 0), ch=0, hide='k')
            arcp = [(P[0] + .88 * math.cos(math.radians(a)), P[1] + .88 * math.sin(math.radians(a)), .115) for a in [lerp(A1, A0, i / 32) for i in range(33)]]; k.tube(LP, arcp, .018, 5); k.tube(LP, [(1.05 * math.cos(q), c[1] + 1.05 * math.sin(q), .245) for q in [TAU * i / 48 for i in range(48)]], .02, 5, closed=True)
            with k.at((0, 3.86, .112)): letters(k, 'AMPERES', .13, SL, .012, .88)
            with k.at((0, 3.62, .112)): letters(k, 'ON DEMAND', .09, SL, .012, .88)
            k.cyl(BR, .1, .1, (0, 4.2, .16), 'z', 20, .02); k.cyl(BR, .06, .1, (0, 4.2, .33), 'z', 16, .015)
            # Knife switches on either side, three each, with their handles up.
            for e in (-1, 1):
                for i in range(3):
                    x, y = e * (1.5 + .32 * i), 4.55; k.box(CU, (.05, .72, .03), (x, y, .16), ch=.006); [k.box(BR, (.1, .1, .12), (x, y + d, .1), ch=.012) for d in (-.34, .3)]; k.lathe(PO, [(.03, 0), (.05, .04), (.05, .16), (.02, .2), (0, .2)], (x, y + .36, .16), 'y', 10); k.slab(WH, .2, .09, .01, x, 3.92, .06, ch=.002)
                k.box(BR, (.86, .05, .05), (e * 1.82, 5.02, .18), ch=.01)
            # Eight lamps in a row over it, under a hood.
            k.box(FR, (5.0, .06, .42), (0, 6.02, .2), ch=.01); k.box(SL, (5.0, .34, .06), (0, 5.8, .05), ch=.01)
            for i in range(8): x = -2.1 + i * .6; ring(k, BR, .12, .17, .07, .14, (x, 5.8, 0), 'z', 20); k.lathe(LP, [(.125, .08), (.115, .15), (.06, .19), (0, .2)], (x, 5.8, 0), 'z', 18)
            # Names on the upper girder, over the jars.
            for e, w in ((-1, 'STANDBY'), (1, 'BATTERY')):
                with k.at((e * 6.2, 6.3, -.19)): k.slab(SL, 5.6, .42, .03, ch=.008); letters(k, w, .32, CR, .05, 1.5); [k.box(BR, (5.6, .03, .03), (0, q * .2, .03), ch=.006) for q in (-1, 1)]
    # On top: cross braces, a gangway with rails, the saddles of the strings.
    for a, b in zip(POSTS, POSTS[1:]): bar(k, FR, (a, 6.42, -1.7), (b, 6.42, 1.7), .1, .04, .006); bar(k, FR, (a, 6.42, 1.7), (b, 6.42, -1.7), .1, .04, .006)
    [k.box(CH, (19.4, .035, .16), (0, 6.5, z), ch=0) for z in (-.4, -.2, 0, .2, .4)]; [pt.railing(k, (-9.6, 6.5, z), (9.6, 6.5, z), .7, 2.2, FR, .02, 1, False) for z in (-.6, .6)]
    for i in range(1, 5): x, y, z = J[f'string_{i}']; k.box(FR, (.7, .1, .7), (x, 6.5, z), ch=.015); [k.box(FR, (.05, .3, .5), (x + e * .22, 6.35, z), ch=.01) for e in (-1, 1)]
    # Cables down the inside, and the drums the chains come out of.
    for s in (-1, 1):
        for e in (-1, 1): k.cyl(FR, .34, .5, (e * 9.0, .32, s * 1.55), 'z', 22, .02); ring(k, BR, .3, .38, -.3, -.26, (e * 9.0, .32, s * 1.55), 'z', 22); k.lathe(PO, [(.1, -.06), (.17, -.04, 1), (.17, .06, 1), (.1, .08)], (e * 9.0, .02, s * 1.8), 'y', 14)
        pt.cables(k, [(s * 2.65, 5.9, .2), (s * 2.65, 1.0, .25), (s * 2.65, .55, .9)], 5, .03, .1, SL, .2, 7)
    put('frame', k)
def door(nme, s):
    k = K(20); x0 = J[nme][0]
    with k.at((0, 2.05, s * 2.2), normal=(0, 0, s)):
        k.slab(SL, 3.5, 2.36, .08, ch=.014); k.box(SL, (3.5, 2.36, .02), (0, 0, -.005), ch=0); [k.box(BR, (3.5, .05, .03), (0, q * 1.12, .085), ch=.008) for q in (-1, 1)]; [k.box(BR, (.05, 2.3, .03), (q * 1.7, 0, .085), ch=.008) for q in (-1, 1)]
        k.slab(WH, 1.9, .72, .03, 0, .5, .08, ch=.006); [k.cyl(BR, .03, .03, (a * .88, .5 + b * .28, .11), 'z', 8, .006) for a in (-1, 1) for b in (-1, 1)]
        with k.at((0, .62, .11)): letters(k, 'DANGER', .3, SL, .02, .95)
        with k.at((0, .3, .11)): letters(k, 'SECURED', .13, SL, .02, .95)
        for i in range(9): k.box(FR, (1.9, .05, .05), (0, -.2 - i * .09, .1), ch=.008, rot=(30, 0, 0))
        k.cyl(BR, .16, .05, (1.42, -.1, .11), 'z', 24, .012); [k.box(BR, (.3, .035, .03), (1.42, -.1, .15), ch=.008, rot=(0, 0, q)) for q in (0, 60, 120)]
    [k.cyl(BR, .06, .34, (x0, 2.05 + q, s * 2.24), 'y', 12, .012) for q in (-.8, .8)]; put(nme, k)
def needle(nme, s):
    k = K(22); x, y, z = J[nme]
    with k.at((x, y, z - s * .02), normal=(0, 0, s)): k.prism(LP, [(-.028, -.2), (.028, -.2), (.016, .55), (.006, .82), (-.006, .82), (-.016, .55)], -.012, .012, ch=.004, back=True); k.cyl(BR, .075, .05, (0, 0, .01), 'z', 20, .012); k.cyl(SL, .05, .03, (0, -.2, 0), 'z', 14, .006)
    put(nme, k)
def fuse():
    """A cartridge as long as the frame is deep: porcelain rings, a glass body with the wire in it, copper caps with rings that shine at both ends."""
    k = K(24); x, y, _ = J['fuse']; k.cyl(LP, .4, 3.0, (x, y, 0), 'z', 30, 0, hide='ab'); [ring(k, PO, .38, .56, z - .07, z + .07, (x, y, 0), 'z', 30) for z in cuts(-1.35, 1.35, .45)]
    for i in range(6): a = TAU * i / 6; bar(k, CU, (x + .5 * math.cos(a), y + .5 * math.sin(a), -1.5), (x + .5 * math.cos(a), y + .5 * math.sin(a), 1.5), .06, .06, .01)
    for s in (-1, 1):
        k.lathe(CU, [(.42, 1.42), (.64, 1.45, 1), (.66, 1.72, 1), (.56, 1.78)] if s > 0 else [(.56, -1.78), (.66, -1.72, 1), (.64, -1.45, 1), (.42, -1.42)], (x, y, 0), 'z', 36); k.cyl(CU, .56, .1, (x, y, s * 1.74), 'z', 36, .01)
        for r in (.16, .3, .44): k.lathe(LP, [(r - .035, 1.78), (r, 1.84), (r + .035, 1.78)][::-1] if s > 0 else [(r - .035, -1.78), (r, -1.84), (r + .035, -1.78)], (x, y, 0), 'z', 32)
        with k.at((x, y, s * 1.8), normal=(0, 0, s)): k.lathe(LP, [(.09, 0), (.08, .1), (.03, .16), (0, .165)], axis='z', n=20); [k.box(BR, (.1, .5, .05), (.0, 0, .02), ch=.012, rot=(0, 0, q)) for q in (0, 60, 120)]
    put('fuse', k)
def string(i):
    x, y, z = J[f'string_{i}']; k = K(30 + i); k.cyl(CH, .09, .2, (x, 6.6, z), 'y', 12, .01); k.cyl(CH, .06, .24, (x, 7.86, z), 'y', 10, .01)
    for j in range(5): h = 6.74 + j * .21; k.lathe(PO, [(.09, h), (.3, h - .03, 1), (.33, h + .02, 1), (.3, h + .06), (.14, h + .12), (.1, h + .2)], (x, 0, z), 'y', 24); k.cyl(CH, .11, .06, (x, h + .19, z), 'y', 12, .008)
    k.box(CH, (.36, .06, .1), (x, 7.95, z), ch=.012); put(f'string_{i}', k)
def chain(i):
    x, y, z = J[f'chain_{i}']; N[f'chain_{i}'] = hp.empty(f'chain_{i}', at=(x, y, z), parent=N['frame'])
    for n in range(1, 6):
        k = K(40); pt.chain(k, CH, (x, y, z), (x, y - 1.8, z), .085, .022)
        if n == 5: k.box(SH, (.34, .26, .34), (x, y - 1.72, z), ch=.05); k.lathe(SH, [(0, -.24), (.1, -.22), (.2, -.1), (.17, 0)], (x, y - 1.8, z), 'y', 12); [k.tube(SH, [(x + .1 * math.cos(a), y - 1.8, z + .1 * math.sin(a)), (x + .26 * math.cos(a), y - 2.02, z + .26 * math.sin(a))], .018, 5) for a in [TAU * q / 6 for q in range(6)]]
        put(f'chain_{i}_{n}', k)
def crust(i):
    k = K(60 + i); r = random.Random(60 + i)
    for bx in ((-8.4,), (-4.4, 4.4), (8.4,))[i - 1]:
        for s in (-1, 1): field(k, bx - 1.75, bx + 1.75, .5, 5.65, s * 1.95, s, 150, 61 + i * 7 + s + int(bx), deep=.3)
        if abs(bx) > 6:
            sx = 1 if bx > 0 else -1
            with k.at((sx * 10.0, 0, 0), normal=(sx, 0, 0)): field(k, -1.7, 1.7, 2.3, 5.6, 0, 1, 60, 90 + i, deep=.2)
    put(f'crust_{i}', k)

# ───────────────────────── what it hangs from
def carriage():
    k = K(70)
    for s in (-1, 1): pt.ibeam(k, FR, (-8.5, 17.42, s * 1.6), (8.5, 17.42, s * 1.6), .2, .34, .03)
    for x in cuts(-8.4, 8.4, 2.1): k.box(FR, (.14, .2, 3.1), (x, 17.42, 0), ch=.015)
    for a, b in zip(cuts(-8.4, 8.4, 2.1), cuts(-8.4, 8.4, 2.1)[1:]): bar(k, FR, (a, 17.5, -1.5), (b, 17.5, 1.5), .08, .03)
    for x in (-8, 8):
        for z in (-1.6, 1.6): k.cyl(CH, .24, .14, (x, 17.2, z), 'z', 22, .02); [k.box(FR, (.3, .5, .04), (x, 17.25, z + e * .12), ch=.01) for e in (-1, 1)]; k.lathe(PO, [(.1, 17.52), (.2, 17.54, 1), (.12, 17.6), (.2, 17.66, 1), (.1, 17.7)], (x, 0, z), 'y', 16)
    # The bogie: two trucks with wheels on the flanges of the rail, a king pin, the winch.
    for x in (-1.1, 1.1):
        k.box(FR, (.9, .16, 1.3), (x, 17.72, 0), ch=.02); [k.box(FR, (.8, .9, .07), (x, 18.2, e * .52), ch=.02) for e in (-1, 1)]
        for e in (-1, 1): [k.cyl(CH, .17, .16, (x + d, 18.44, e * .4), 'z', 22, .02) for d in (-.24, .24)]; k.box(CU, (.5, .1, .05), (x, 18.68, e * .5), ch=.01)
    k.box(FR, (3.2, .14, .5), (0, 17.6, 0), ch=.02); k.cyl(CH, .3, 1.4, (0, 17.9, 0), 'z', 24, .02); [k.cyl(BR, .4, .06, (0, 17.9, e * .72), 'z', 28, .015) for e in (-1, 1)]; put('carriage', k)
    for i in range(1, 5):
        x, y, z = J[f'cable_{i}']; k = K(80 + i); [k.tube(CH, [(x + e * .06, y, z), (x + e * .06, y - 1, z)], .026, 5) for e in (-1, 1)]; put(f'cable_{i}', k)

# ───────────────────────── what it grows
def wall():
    """Three metres of it: its foot at y 0, its long side along x."""
    k = K(150); r = random.Random(12)
    for i in range(5):
        for j in range(3): cube(k, (-1.22 + i * .61, .26 + j * .5, r.uniform(-.03, .03)), r.uniform(.5, .58), r, 5)
    for _ in range(150): s = r.choice((-1, 1)); v = r.random() ** 1.4; cube(k, (r.uniform(-1.42, 1.42), .06 + v * 1.4, s * r.uniform(.2, .3)), lerp(.1, .4, r.random() ** 2), r, 7)
    for _ in range(36): cube(k, (r.uniform(-1.36, 1.36), r.uniform(1.44, 1.56), r.uniform(-.16, .16)), r.uniform(.14, .36), r, 8)
    COUNT['WALL'] = k.tris(); Kit.node(k, 'WALL')
def guard():
    """A lump round the head of a standpipe, over both its plates; its middle 1.65 m over the ground."""
    k = K(160); r = random.Random(14); c = V((0, 1.65, 0))
    for i in range(120):
        a, b = r.random() * TAU, math.asin(r.uniform(-.9, .95)); d = V((math.cos(b) * math.cos(a), math.sin(b), math.cos(b) * math.sin(a))); big = i < 46; cube(k, c + d * (.5 if big else .64), r.uniform(.34, .5) if big else r.uniform(.12, .28), r, 20)
    COUNT['GUARD'] = k.tris(); Kit.node(k, 'GUARD')

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'charge/charge.glb'
N['charge'] = hp.empty('charge'); frame_(); door('door_f', 1); door('door_b', -1); fuse(); needle('needle_f', 1); needle('needle_b', -1); [crust(i) for i in (1, 2, 3)]; [string(i) for i in range(1, 5)]; [chain(i) for i in range(1, 5)]; carriage(); wall(); guard()
total = sum(COUNT.values()); print('[charge]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[charge] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
