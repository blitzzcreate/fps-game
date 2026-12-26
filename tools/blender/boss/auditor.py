"""The Auditor, the straddle crane of the Vesper's cast house. Joints and pivots come from src/auditor/rig.json (y = height above the deck).
   tools/blender/run.sh tools/blender/boss/auditor.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
Loose nodes BUNDLE (what the magnet drops) and SCREEN (the splash screens at the ends of the car) are taken out and copied by the game."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/auditor/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
RED, SOOT, SD, ST, BL, EYE, VT, ML = 'M_aud_paint', 'M_aud_paint*', 'M_steel_dark', 'M_steel', 'M_aud_blued', 'M_aud_eye', 'M_aud_vent', 'M_aud_melt'
hp.reset(23)
for n_, c in {RED: (.3, .05, .03), BL: (.07, .09, .2), EYE: (1, .05, .02), VT: (1, .2, .02), ML: (1, .3, .05)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
rnd = random.Random(23); N = {'auditor': None}; COUNT = {}

class K(Kit):
    """One mesh per joint: no separate detail nodes. Rubber becomes dark steel, to stay within eight materials."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def ring(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
def bolts(k, c, axis, R, n, r=.03, h=.025, mat=SD):
    nrm = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis[1]]; s = -1 if axis[0] == '-' else 1
    with k.at(c, normal=tuple(s * a for a in nrm), up=(0, 1, 0) if axis[1] != 'y' else (0, 0, -1)): k.bolts(mat, ring(R, n), r, h, washer=False)
def side(k, x): return k.at((x, 0, 0), normal=(-1, 0, 0))          # local x = +z, y = up, extrudes towards -x
def tag(k, name, c, n, h, **o): k.decal(name, c, h, normal=n, off=.008, **o)
def vent(k, w, h, n, d=.05):
    """Glowing opening behind louvre blades, facing +Z of the current frame."""
    pt.framed(k, SD, w, h, .07, d + .05, ch=.012); k.slab(VT, w, h, .012, z=.0, ch=0)
    for i in range(n): y = -h / 2 + h * (i + .5) / n; k.box(BL, (w, h / n * .34, .055), (0, y, d), ch=.006, rot=(-28, 0, 0))

# ───────────────────────── drive trucks
def truck(q):
    x0, _, z0 = J['truck_' + q]; s = 1 if x0 > 0 else -1; k = K(); num = {'fl': 'num_01', 'fr': 'num_02', 'bl': 'num_03', 'br': 'num_04'}[q]
    with k.at((x0, 0, z0)), k.flip('x', on=s < 0):          # local +x = outside
        prof = [(-1.2, .62), (-1.02, .5), (1.02, .5), (1.2, .62), (1.2, 1.32), (.98, 1.56), (-.98, 1.56), (-1.2, 1.32)]
        with side(k, .4): k.prism(RED, prof, 0, .12, ch=.025, back=True, back_ch=True, ring=.16)
        with side(k, -.27): k.prism(RED, prof, 0, .12, ch=.025, back=True, back_ch=True, ring=.16)
        k.box(SD, (.56, .5, 2.2), (.06, 1.28, 0), ch=.03); k.box(SD, (.6, .06, 2.0), (.06, 1.59, 0), ch=.015); [k.cyl(SD, .1, .78, (.065, .83, z), 'x', 14, .02) for z in (-.68, .68)]
        with k.at((-.385, 1.0, 0), normal=(-1, 0, 0)): vent(k, 1.42, .52, 5); k.bolts(ST, [(a, b, .1) for a in (-.745, 0, .745) for b in (-.295, .295)], .024, .018, washer=False)
        for e in (-1, 1):
            with k.at((.065, 1.0, e * 1.2), normal=(0, 0, e)): vent(k, .46, .46, 4); k.bolts(ST, [(a, b, .1) for a in (-.265, .265) for b in (-.265, .265)], .022, .018, washer=False)
            k.box(SD, (.6, .1, .16), (.065, .55, e * 1.27), ch=.02); k.box(ST, (.24, .16, .05), (.065, .53, e * 1.36), ch=.01)      # rail sweep
            for x in (-.17, .3): k.cyl(SD, .055, .14, (x, 1.42, e * 1.24), 'z', 10, .01); k.cyl(ST, .085, .04, (x, 1.42, e * 1.33), 'z', 12, .012)       # buffers
        # Outside: armour slab over the drive, motor and brake hose
        with k.at((.4, 1.02, 0), normal=(1, 0, 0)):
            k.prism(BL, [(-1.0, -.36), (1.0, -.36), (1.06, -.1), (.86, .36), (-.86, .36), (-1.06, -.1)], 0, .06, ch=.02, ring=.14); k.bolts(SD, [(a, b, .06) for a in (-.85, -.3, .3, .85) for b in (-.27, .27)], .028, .022, washer=False); k.cyl(SD, .21, .05, (0, 0, .07), 'z', 18, .012); k.cyl(ST, .12, .07, (0, 0, .09), 'z', 12, .012); tag(k, num, (.58, .02, .062), (0, 0, 1), .3); tag(k, 'lbl_hot', (-.6, .0, .062), (0, 0, 1), .22)
        k.cyl(BL, .4, .1, (0, 1.64, 0), 'y', 24, .015); k.cyl(SD, .32, .1, (0, 1.72, 0), 'y', 20, .01); bolts(k, (0, 1.69, 0), '+y', .36, 10, .022, .02, ST); k.tube(SD, [(.3, 1.45, .95), (.36, 1.72, .8), (.3, 1.72, .5)], .024, 6, fillet=.08); tag(k, 'leak_oil_1', (.465, .75, -.75), (1, 0, 0), .4)
        k.hazard((-.395, .56, -1.0), (-.395, .56, 1.0), .07, (-1, 0, 0), 'hazard_red', off=.006)
    put('truck_' + q, k)
    for w in 'ab':
        k = K(); c = J[f'wheel_{q}_{w}']
        with k.at(c):
            k.lathe(ST, [(.3, -.15), (.44, -.15), (.44, -.11), (.385, -.08), (.38, .08), (.44, .11), (.44, .15), (.3, .15)][::-1], (0, 0, 0), 'x', 26)
            for e in (-1, 1): k.lathe(SD, [(.31, .15), (.27, .1), (.12, .1), (.11, .2), (0, .2)] if e > 0 else [(0, -.2), (.11, -.2), (.12, -.1), (.27, -.1), (.31, -.15)], (0, 0, 0), 'x', 18); [k.cyl(BL, .045, .02, (e * .11, .19 * math.cos(TAU * i / 5), .19 * math.sin(TAU * i / 5)), 'x', 8, 0) for i in range(5)]
        put(f'wheel_{q}_{w}', k)

# ───────────────────────── legs
def leg(sd):
    s = -1 if sd == 'l' else 1; k = K()
    with k.at((s * 7.6, 0, 0)), k.flip('x', on=s < 0):
        # Sill beam over the trucks
        with side(k, .33): k.prism(RED, [(-3.35, 1.8), (3.35, 1.8), (3.35, 2.08), (2.75, 2.42), (-2.75, 2.42), (-3.35, 2.08)], 0, .66, ch=.05, back=True, back_ch=True, ring=.12)
        for z in (-2.7, 2.7): k.cyl(SD, .42, .1, (0, 1.78, z), 'y', 22, .015)
        for e in (-1, 1):
            k.box(SD, (.05, .1, 6.2), (e * .355, 1.85, 0), ch=.012); k.box(SD, (.04, .08, 5.3), (e * .35, 2.39, 0), ch=.01); [k.box(SOOT, (.05, .5, .07), (e * .35, 2.12, z), ch=.01) for z in (-1.7, -.85, 0, .85, 1.7)]
            with k.at((e * .335, 2.13, 0), normal=(e, 0, 0)): k.bolts(ST, [(a, b, 0) for a in (-2.6, -2.2, -1.3, -.42, .42, 1.3, 2.2, 2.6) for b in (-.17, .17)], .024, .02, washer=False)
        k.hazard((.335, 1.98, -3.2), (.335, 1.98, 3.2), .16, (1, 0, 0), 'hazard'); k.hazard((-.335, 1.98, -3.2), (-.335, 1.98, 3.2), .16, (-1, 0, 0), 'hazard'); [k.box(SD, (.5, .3, .06), (0, 1.94, e * 3.37), ch=.02) for e in (-1, 1)]; tag(k, 'keep_clear', (-.337, 2.27, -1.28), (-1, 0, 0), .16); tag(k, 'keep_clear', (.337, 2.27, 1.28), (1, 0, 0), .16)
        # Columns: box sections leaning in, with collars and plating
        for e in (-1, 1):
            a, b = V((0, 2.38, e * 2.45)), V((0, 6.3, e * 1.45)); L = (b - a).length
            with k.at(mat=along(a, b, (1, 0, 0))):          # local z runs up the column, y = outside (x), x = towards the middle or away
                k.box(RED, (.62, .54, L), (0, 0, L / 2), ch=.045); [k.box(SD, (.7, .62, .1), (0, 0, t), ch=.02) for t in (.08, L * .36, L * .7, L - .1)]
                for f in (-1, 1):
                    with k.at((0, f * .272, L / 2), normal=(0, f, 0), up=(0, 0, 1)):
                        for t0, t1 in ((-.47, -.17), (-.11, .17), (.23, .45)): w, h = .44, (t1 - t0) * L - .1; k.slab(SOOT if t0 > 0 else RED, w, h, .018, 0, (t0 + t1) / 2 * L, 0, ch=.008); k.bolts(ST, [(u * .18, (t0 + t1) / 2 * L + v * (h / 2 - .06), .018) for u in (-1, 1) for v in (-1, 0, 1)], .018, .014, washer=False)
                pt.cables(k, [(-.36, .1, .3), (-.38, .1, L * .5), (-.36, .1, L - .2)], 3, .02, .035, mat=SD, seed=3 + e, sides=5)
        pt.ibeam(k, SOOT, (0, 4.25, -1.75), (0, 4.25, 1.75), .3, .34, .035); [pt.rod(k, SD, (.0, 2.6, e * 1.9), (0, 4.1, -e * .1), .06, 8) for e in (-1, 1)]; [pt.rod(k, SD, (0, 4.42, e * .1), (0, 6.05, e * 1.15), .05, 8) for e in (-1, 1)]; [k.box(SD, (.1, .42, .42), (0, 4.25, z), ch=.03) for z in (-.02,)]
        # Hydraulic pack on the sill
        k.box(SD, (.5, .5, 1.0), (0, 2.7, -.35), ch=.04); k.box(RED, (.54, .06, 1.04), (0, 2.96, -.35), ch=.015); k.cyl(BL, .19, .72, (.0, 2.66, .62), 'z', 18, .05); [k.box(SD, (.42, .1, .06), (0, 2.46, z), ch=.01) for z in (.4, .84)]; k.cyl(ST, .1, .34, (.05, 3.14, -.6), 'y', 12, .02); k.cyl(SD, .07, .26, (.0, 3.1, -.2), 'y', 10, .02)
        for x in (-.1, .12): k.tube(ST, [(x, 2.98, -.1), (x, 3.3, -.1), (x, 3.3, .62), (x, 2.84, .62)], .026, 6, fillet=.08)
        with k.at((-.255, 2.7, -.35), normal=(-1, 0, 0)): pt.louvre(k, .7, .3, 4, mat=SD, fmat=SD, back=SD, proud=True)
        with k.at((.255, 2.72, -.35), normal=(1, 0, 0)): pt.hatch(k, .6, .34, SOOT, .02, 4); tag(k, 'lbl_pressure', (0, 0, .03), (0, 0, 1), .16)
        pt.ladder(k, (.52, 2.42, .0), (.52, 7.5, .0), w=.42, r=.02, step=.32, mat=ST, out=(1, 0, 0), sides=5, cage=None, brackets=1.7)
        # Head of the leg: saddle and haunches under the bridge
        k.box(RED, (1.0, .3, 4.0), (0, 6.2, 0), ch=.05); k.box(SD, (1.06, .08, 4.06), (0, 6.06, 0), ch=.02); [k.box(SD, (.9, .1, .5), (0, 6.38, e * 1.6), ch=.02) for e in (-1, 1)]; [pt.gusset(k, SOOT, (-.48, 6.08, e * 1.6), (-1.35, 6.3, e * 1.6), (-.3, 5.2, e * 1.72), .08) for e in (-1, 1)]; bolts(k, (0, 6.36, 0), '+y', .3, 8, .03, .03, ST)
        tag(k, 'num_01' if s < 0 else 'num_02', (.29, 5.35, 1.72), (1, 0, .1), .34); tag(k, 'leak_rust_1', (-.34, 1.95, 1.9), (-1, 0, 0), .7); tag(k, 'scorch', (-.336, 2.05, -2.3), (-1, 0, 0), .6)
    put('leg_' + sd, k)

# ───────────────────────── bridge
def bridge():
    k = K(); X = 8.15
    for e in (-1, 1):
        z = e * 1.6; k.box(SOOT, (2 * X, 1.2, .5), (0, 6.95, z), ch=.02); [k.box(RED, (2 * X, .07, .74), (0, y, z), ch=.018) for y in (6.33, 7.57)]
        for f in (-1, 1):
            with k.at((0, 0, z + f * .25), normal=(0, 0, f)):
                pt.wall(k, -X + .06, X - .06, 6.4, 7.5, RED, cols=1.7, rows=2, t=.022, gap=.02, rivet=.3, r=.017, seed=30 + 7 * e + f, alt=lambda a, b: SOOT if (int(a * 1.7 + 40) % 4 == 0) else None, rmat=SD); [k.box(SD, (.07, 1.12, .1), (x, 6.95, .06), ch=.015) for x in [-7.2 + 1.44 * i for i in range(11)]]
        k.box(ST, (13.2, .07, .09), (0, 7.64, e * 1.36), ch=.015)          # trolley rail
    for s in (-1, 1):
        k.box(RED, (.5, 1.1, 2.75), (s * 7.95, 6.95, 0), ch=.04); k.box(SD, (.56, .12, 2.8), (s * 7.95, 7.42, 0), ch=.02); k.box(SD, (.9, .22, 2.9), (s * 5.9, 6.3, 0), ch=.03); k.cyl(BL, .42, .14, (s * 5.9, 6.14, 0), 'y', 22, .02)
        k.box(SD, (.12, .3, 2.4), (s * 5.15, 7.74, 0), ch=.02); [k.cyl(SD, .09, .2, (s * 5.02, 7.8, z), 'x', 10, .02) for z in (-1.36, 1.36)]       # stops at the end of the trolley's travel
        tag(k, 'num_04', (s * 8.205, 6.98, 0), (s, 0, 0), .6)
    # Runway of the hoist on the rear face
    for y in (6.52, 7.05): k.box(SD, (12.6, .1, .24), (0, y, 1.98), ch=.012); k.box(ST, (12.6, .05, .06), (0, y + (.075 if y > 6.8 else -.075), 2.08), ch=.01)
    [k.box(SD, (.1, .62, .14), (-6 + 1.5 * i, 6.78, 1.92), ch=.012) for i in range(9)]
    # Walkway on the front face
    pt.deck_grate(k, -7.7, 7.7, -2.75, -2.0, 7.32, mat=ST, frame_mat=SD, panel=1.6, along_z=False); pt.railing(k, (-7.7, 7.32, -2.73), (7.7, 7.32, -2.73), h=1.05, post=1.54, mat=RED, r=.022, sides=5, toe=False); [pt.railing(k, (x, 7.32, -2.73), (x, 7.32, -2.05), h=1.05, post=.7, mat=RED, r=.022, sides=5, toe=False) for x in (-7.7, 7.7)]; [pt.gusset(k, SD, (x, 7.26, -1.86), (x, 6.6, -1.86), (x, 7.26, -2.7), .05) for x in [-7.2 + 1.8 * i for i in range(9)]]
    k.hazard((-7.6, 6.33, -1.975), (7.6, 6.33, -1.975), .07, (0, 0, -1), 'hazard_red'); k.hazard((-6.4, 6.33, 1.975), (6.4, 6.33, 1.975), .07, (0, 0, 1), 'hazard_red'); tag(k, 'haulage', (-4.3, 6.98, -1.99), (0, 0, -1), .34); tag(k, 'max_load', (4.4, 6.98, -1.99), (0, 0, -1), .3); [tag(k, d, (x, y, z), (0, 0, 1 if z > 0 else -1), h) for d, x, y, z, h in (('leak_rust_1', -2.4, 6.9, -1.985, .95), ('leak_rust_2', 2.9, 6.95, -1.985, .9), ('leak_oil_2', 6.6, 6.95, 1.89, .9), ('leak_rust_2', -6.6, 6.95, 1.89, .9), ('scorch', .4, 6.9, -1.985, .8))]
    # Winch house (left) and generator with its stacks (right)
    with k.at((-6.7, 7.62, .1)):
        k.box(RED, (2.0, 1.35, 2.3), (0, .7, 0), ch=.05, hide='b'); k.box(SOOT, (2.2, .1, 2.5), (0, 1.42, 0), ch=.03); [k.box(SD, (.06, 1.3, .06), (x, .68, z), ch=.01) for x in (-1.0, 1.0) for z in (-1.15, 1.15)]
        for f in (-1, 1):
            with k.at((0, .72, f * 1.15), normal=(0, 0, f)): pt.louvre(k, 1.2, .7, 6, mat=SD, fmat=SD, back=SD, proud=True); tag(k, 'lbl_voltage', (.8, .1, .01), (0, 0, 1), .2)
        with k.at((-1.0, 0, 0), normal=(-1, 0, 0)): pt.door(k, .8, 1.15, SOOT, SD, window=False, handle='bar')
        k.cyl(SD, .22, .3, (.4, 1.6, .5), 'y', 14, .03); k.cyl(SD, .3, .06, (.4, 1.78, .5), 'y', 14, .02); pt.jbox(k, .3, .4, .14, SD)
    with k.at((6.7, 7.62, 0)):
        k.box(SD, (2.0, .2, 2.4), (0, .1, 0), ch=.03, hide='b'); k.box(RED, (1.5, .8, 1.9), (-.1, .6, 0), ch=.07); k.box(SD, (1.1, .22, 1.5), (-.1, 1.1, 0), ch=.05); [k.box(ST, (.16, .12, .22), (x, 1.22, z), ch=.02) for x in (-.4, .2) for z in (-.55, -.18, .18, .55)]
        with k.at((-.87, .6, 0), normal=(-1, 0, 0)): pt.louvre(k, 1.5, .55, 5, mat=SD, fmat=SD, back=SD, proud=True)
        for z in (-.7, .7): k.tube(BL, [(.45, .8, z), (.85, .8, z), (.85, 2.35, z)], .15, 14, fillet=.25); k.cyl(SD, .19, .08, (.85, 1.35, z), 'y', 14, .015); k.lathe(SD, [(.15, 2.35), (.2, 2.38), (.2, 2.62), (.17, 2.62), (.15, 2.4)], (.85, 0, z), 'y', 14); k.box(SD, (.36, .03, .36), (.85, 2.74, z), ch=.008, rot=(0, 0, 24))
    # Portal over the trolley that carries the head
    for x in (-1.0, 1.0):
        for e in (-1, 1): k.box(RED, (.3, 1.0, .34), (x, 8.05, e * 1.82), ch=.035); pt.gusset(k, SD, (x, 8.45, e * 1.66), (x, 8.45, e * .95), (x, 7.98, e * 1.66), .06); k.box(SD, (.42, .07, .46), (x, 7.64, e * 1.82), ch=.015)
        k.box(RED, (.34, .26, 3.95), (x, 8.5, 0), ch=.035)
    k.box(SOOT, (2.4, .2, 1.9), (0, 8.52, 0), ch=.03); k.cyl(BL, .82, .1, (0, 8.66, 0), 'y', 32, .02); bolts(k, (0, 8.7, 0), '+y', .74, 14, .026, .02, ST)
    for x in (-.45, .45):          # horns, one for each way
        with k.at((x * 1.6, 8.78, 1.25), normal=(0, .06, 1)): pt.horn(k, 1.1, .24, ST)
        with k.at((x * 3.4, 8.45, -1.7), normal=(0, .06, -1)): pt.horn(k, .8, .18, ST)
    for x in (-7.6, 7.6):
        with k.at((x, 9.02 if x < 0 else 7.8, -.9 if x < 0 else 1.05)): pt.whip(k, 2.6, .018, SD, (.1 * (1 if x > 0 else -1), .2))
    pt.pipe(k, ST, [(-5.5, 7.95, -1.25), (-5.5, 7.8, -1.25), (-5.5, 7.8, -1.95), (5.6, 7.8, -1.95), (5.6, 7.8, -1.1)], .05, 7, fillet=.14, fmat=SD, clamps=(3, 5, 7, 9, 11)); pt.cable_tray(k, (-7.4, 7.66, 1.82), (7.4, 7.66, 1.82), .22, SD, n=4)
    k.tube(SD, [(-6.4, 8.95, .9), (-6.4, 9.2, 1.1), (-2.2, 9.05, 1.3), (-1.1, 8.65, 1.0)], .035, 6, fillet=.3); put('bridge', k)

# ───────────────────────── head and brow
def head():
    k = K(); k.cyl(SD, .7, .14, (0, 8.78, 0), 'y', 28, .02); k.cyl(BL, .4, .3, (0, 8.95, 0), 'y', 20, .03)
    with side(k, .95): k.prism(RED, [(-.62, 9.0), (.75, 9.0), (1.02, 9.25), (1.02, 9.82), (.7, 10.12), (-.35, 10.12), (-.7, 9.9)], 0, 1.9, ch=.06, back=True, back_ch=True, ring=.15)
    with k.at((0, 9.52, 1.02), normal=(0, 0, 1)): pt.louvre(k, 1.3, .42, 5, mat=SD, fmat=SD, back=SD, proud=True)
    for s in (-1, 1):
        with k.flip('x', on=s < 0):
            k.box(SD, (.16, .5, .95), (1.02, 9.42, -.2), ch=.04); k.cyl(ST, .13, .34, (1.06, 9.35, -.55), 'x', 14, .02); k.box(SOOT, (.05, .5, .7), (.965, 9.55, .45), ch=.015); tag(k, 'unit', (.96, 9.95, .25), (1, 0, 0), .13)
            k.tube(SD, [(.7, 9.1, .9), (1.2, 9.1, .8), (1.3, 9.2, .1), (1.45, 9.25, -.5)], .035, 6, fillet=.2)
    k.box(SD, (1.2, .1, .9), (0, 10.15, .2), ch=.03); k.cyl(SD, .16, .28, (-.45, 10.3, .3), 'y', 12, .03); [k.tube(ST, [(x, 10.1, -.2), (x, 10.5, -.2), (x, 10.5, .5), (x, 10.1, .5)], .02, 5, fillet=.08) for x in (.2, .6)]
    with k.at((.55, 10.15, .55)): pt.whip(k, 1.9, .014, SD, (.1, .25))
    put('head', k)
    # Brow: seven inspection lamps under a heavy visor. It looks like someone reading over their glasses.
    k = K(); zf = -.98; k.box(SD, (5.0, .66, .42), (0, 9.35, -.76), ch=.05); k.box(RED, (4.6, .5, .2), (0, 9.38, -.5), ch=.04); k.cyl(SD, .16, 2.3, (0, 9.35, -.5), 'x', 16, .02)
    vis = lambda x, q: 9.86 - .2 * (abs(x) / 2.7) ** 2 + q; xs = [-2.72 + 5.44 * i / 16 for i in range(17)]          # the visor droops at the ends
    k.loft(RED, [[(x, vis(x, -.02), -.42) for x in xs], [(x, vis(x, 0), -1.0) for x in xs], [(x, vis(x, -.13), -1.52) for x in xs], [(x, vis(x, -.18), -1.52) for x in xs], [(x, vis(x, -.09), -.98) for x in xs], [(x, vis(x, -.12), -.42) for x in xs]], closed=False, wear=lambda i, j: 1.0 if j == 2 else .1)
    for s in (-1, 1): k.add(RED, [(s * 2.72, vis(2.72, y), z) for y, z in ((-.02, -.42), (0, -1.0), (-.13, -1.52), (-.18, -1.52), (-.09, -.98), (-.12, -.42))], [[0, 1, 4, 5] if s < 0 else [5, 4, 1, 0], [1, 2, 3, 4] if s < 0 else [4, 3, 2, 1]], [1, 1])
    [k.box(SD, (.05, .16, .5), (x, vis(x, -.12), -.95), ch=.01) for x in (-2.31, -1.65, -.99, -.33, .33, .99, 1.65, 2.31)]; k.hazard((-2.6, 9.7, -1.54), (2.6, 9.7, -1.54), .055, (0, 0, -1), 'hazard_red', off=.0)
    for i in range(-3, 4):
        r = .25 if i else .29
        with k.at((i * .66, 9.35, zf), normal=(0, 0, -1)):
            k.lathe(SD, [(r + .07, -.03), (r + .07, .14), (r + .03, .18), (r, .15), (r - .01, .02)], (0, 0, 0), 'z', 20); k.lathe(EYE, [(r, .03), (r * .72, .085), (r * .35, .11), (0, .115)], (0, 0, 0), 'z', 18); [k.tube(SD, [(a * (r + .04), -(r + .04) * .55, .13), (a * r * .4, -(r) * .5, .2), (a * r * .4, r * .5, .2), (a * (r + .04), (r + .04) * .55, .13)], .012, 4, fillet=.05, fn=2) for a in (-1, 1)] if i % 2 else k.tube(SD, [(-(r + .05), 0, .14), (0, 0, .2), (r + .05, 0, .14)], .012, 4)
            k.bolts(ST, ring(r + .05, 6, .17, .3), .016, .012, washer=False)
    with k.at((0, 8.9, -.88), normal=(0, -.3, -1)): pt.louvre(k, 1.7, .22, 3, mat=SD, fmat=SD, back=SD, proud=True)          # the voice
    for s in (-1, 1):
        with k.flip('x', on=s < 0): k.box(RED, (.12, .95, .8), (2.56, 9.36, -.78), ch=.04); k.cyl(BL, .2, .12, (2.66, 9.35, -.76), 'x', 16, .02); bolts(k, (2.625, 9.35, -.76), '+x', .3, 6, .024, .02, ST); k.tube(SD, [(1.2, 9.0, -.7), (1.7, 8.92, -.7), (2.2, 8.95, -.75), (2.35, 9.1, -.8)], .03, 6, fillet=.12); k.box(SD, (.3, .12, .2), (1.75, 8.96, -.8), ch=.02)
    put('brow', k)

# ───────────────────────── gun pods
def pod(sd):
    x0 = J['pod_' + sd][0]; k = K(); k.cyl(SD, .36, .16, (x0, 6.0, 0), 'y', 22, .02); k.box(RED, (1.2, .16, .6), (x0, 5.86, 0), ch=.03)
    for s in (-1, 1):
        with side(k, x0 + s * .56 + .05): k.prism(RED, [(-.3, 5.8), (.3, 5.8), (.2, 5.2), (.08, 5.12), (-.08, 5.12), (-.2, 5.2)], 0, .1, ch=.02, back=True)
        k.cyl(BL, .12, .06, (x0 + s * .64, 5.35, 0), 'x', 14, .012)
    put('pod_' + sd, k); k = K()
    with k.at((x0, 5.35, 0)):
        k.box(SOOT, (.86, .5, 1.2), (0, 0, .05), ch=.06); k.box(RED, (.9, .1, .9), (0, .26, .05), ch=.03); k.box(SD, (.7, .4, .18), (0, 0, -.6), ch=.03); k.cyl(ST, .09, 1.0, (0, 0, 0), 'x', 12, .01)
        for x in (-.21, .21):
            k.cyl(SD, .115, .72, (x, -.05, -.95), 'z', 14, .012); [k.cyl(SD, .135, .035, (x, -.05, -.72 - .13 * i), 'z', 14, .008) for i in range(5)]; k.cyl(BL, .055, .5, (x, -.05, -1.45), 'z', 10, 0); k.lathe(ST, [(.055, -.0), (.085, .02), (.085, .16), (.05, .16), (.05, .02)][::-1], (x, -.05, -1.76), 'z', 12); k.cyl(SD, .048, .02, (x, -.05, -1.72), 'z', 10, 0)
        for s in (-1, 1): k.cyl(SD, .27, .16, (s * .51 * .8, -.12, .42), 'x', 18, .03); k.tube(ST, [(s * .38, -.1, .3), (s * .32, -.02, -.1), (s * .24, -.02, -.45)], .05, 6, fillet=.1)
        with k.at((0, -.03, .66), normal=(0, 0, 1)): pt.louvre(k, .5, .28, 3, mat=SD, fmat=SD, back=SD, proud=True)
        tag(k, 'lbl_pinch', (.435, .06, .1), (1, 0, 0), .16); tag(k, 'lbl_pinch', (-.435, .06, .1), (-1, 0, 0), .16); k.hazard((-.36, .13, -.695), (.36, .13, -.695), .06, (0, 0, -1), 'hazard_red')
    put('gun_' + sd, k)

# ───────────────────────── trolley, cradle, crucible
def trolley():
    k = K()
    for e in (-1, 1):
        k.box(RED, (3.2, .34, .3), (0, 7.93, e * 1.36), ch=.03); [k.cyl(ST, .13, .16, (x, 7.79, e * 1.36), 'z', 14, .015) for x in (-1.35, -.95, .95, 1.35)]; k.box(SD, (.12, .2, .24), (1.66, 7.85, e * 1.36), ch=.02); k.box(SD, (.12, .2, .24), (-1.66, 7.85, e * 1.36), ch=.02)
        k.hazard((-1.5, 7.93, e * 1.515), (1.5, 7.93, e * 1.515), .16, (0, 0, e), 'hazard')
    for x in (-1.32, 1.32):
        k.box(SOOT, (.5, .3, 2.5), (x, 7.95, 0), ch=.03); k.cyl(SD, .2, 1.5, (x, 7.98, 0), 'z', 18, .02); [k.cyl(ST, .235, .05, (x, 7.98, z), 'z', 18, .01) for z in (-.75, 0, .75)]
        for z in (-.98, .98): k.box(RED, (.2, 1.6, .2), (x, 7.02, z), ch=.03); k.box(SD, (.28, .1, .28), (x, 6.26, z), ch=.02)
        k.box(SD, (.14, .16, 1.9), (x, 6.62, 0), ch=.02); pt.rod(k, SD, (x, 6.7, -.9), (x, 7.7, .9), .035, 6)
    for z in (-.98, .98): k.box(SD, (2.6, .16, .14), (0, 6.3, z), ch=.02); pt.rod(k, SD, (-1.2, 6.4, z), (1.2, 7.75, z), .035, 6)
    k.lathe(BL, [(.98, 7.8), (1.05, 7.82), (1.05, 8.02), (.98, 8.04), (.92, 8.0), (.92, 7.82), (.98, 7.8)], n=28); k.box(SD, (.6, .3, .4), (.0, 7.95, 1.1), ch=.03); k.cyl(SD, .13, .5, (.0, 7.98, -1.1), 'x', 12, .02); tag(k, 'lift_point', (-1.42 - .003, 7.3, .98), (-1, 0, 0), .12); put('trolley', k)
    k = K()
    for e in (-1, 1): k.box(RED, (4.3, .32, .24), (0, 5.95, e * 1.16), ch=.03); k.box(SD, (3.4, .06, .3), (0, 6.13, e * 1.16), ch=.015); k.hazard((-2.0, 5.95, e * 1.283), (2.0, 5.95, e * 1.283), .2, (0, 0, e), 'hazard_red')
    for s in (-1, 1):
        with k.flip('x', on=s < 0):
            k.box(RED, (.5, .34, 2.3), (1.95, 5.95, 0), ch=.035); k.box(SD, (.14, .5, .5), (1.95, 5.98, 0), ch=.02); [k.cyl(SD, .06, .5, (1.25, 6.25, z), 'y', 10, .01) for z in (-1.0, 1.0)]
            with side(k, 1.62): k.prism(RED, [(-.75, 5.85), (.75, 5.85), (.34, 4.62), (.3, 4.25), (.12, 4.08), (-.12, 4.08), (-.3, 4.25), (-.34, 4.62)], 0, .13, ch=.025, back=True, back_ch=True, ring=.12)
            k.cyl(SD, .24, .2, (1.56, 4.4, 0), 'x', 20, .02); bolts(k, (1.625, 4.4, 0), '+x', .3, 8, .024, .02, ST); tag(k, 'lbl_hot', (1.624, 5.3, 0), (1, 0, 0), .26)
    put('cradle', k)
def crucible():
    k = K(); n = 36
    k.lathe(SOOT, [(0, 3.2), (.62, 3.2), (.84, 3.27), (.98, 3.48), (1.05, 3.62)], n=n); k.lathe(ML, [(1.05, 3.62), (1.035, 3.64), (1.04, 3.67), (1.058, 3.69)], n=n); k.lathe(SOOT, [(1.06, 3.69), (1.14, 4.16)], n=n); k.lathe(BL, [(1.14, 4.16), (1.27, 4.18, 1), (1.27, 4.62, .2), (1.16, 4.64, 1)], n=n); k.lathe(SOOT, [(1.16, 4.64), (1.21, 5.1)], n=n); k.lathe(SD, [(1.21, 5.1), (1.3, 5.12, 1), (1.31, 5.32, .3), (1.27, 5.36, 1), (1.12, 5.36, .2), (1.06, 5.24), (1.03, 5.05)], n=n); k.lathe(ML, [(1.09, 5.17), (.6, 5.18), (0, 5.185)], n=n)
    for i in range(18):          # ribs, and slag that ran down between them
        a = TAU * (i + .5) / 18; c, s = math.cos(a), math.sin(a); k.tube(SD, [(1.0 * c, 3.45, 1.0 * s), (1.13 * c, 4.17, 1.13 * s)], .035, 5); k.tube(SD, [(1.17 * c, 4.64, 1.17 * s), (1.22 * c, 5.12, 1.22 * s)], .035, 5)
        if i % 3 == 0: h = rnd.uniform(.2, .75); k.tube(ML if i % 2 else SD, [(1.31 * c, 5.34, 1.31 * s), (1.32 * c, 5.2, 1.32 * s), (1.25 * c, 5.2 - h, 1.25 * s)], lambda t: .05 * (1 - .6 * t), 5)
    for e in (-1, 1):          # a pouring lip on either side
        P = [(-.34, 5.34, e * 1.12), (.34, 5.34, e * 1.12), (.2, 5.4, e * 1.58), (-.2, 5.4, e * 1.58)]; L = [(-.36, 5.02, e * 1.16), (.36, 5.02, e * 1.16), (.2, 5.24, e * 1.56), (-.2, 5.24, e * 1.56)]
        f = lambda *q: q if e < 0 else q[::-1]; k.quad(ML, *f(P[1], P[0], P[3], P[2])); k.quad(SD, *f(L[0], L[1], L[2], L[3])); k.quad(SD, *f(P[3], P[2], L[2], L[3])[::-1]); [k.box(SD, (.07, .3, .5), (x * .29, 5.27, e * 1.35), ch=.02, rot=(0, x * e * 16, 0)) for x in (-1, 1)]
    for s in (-1, 1):
        with k.flip('x', on=s < 0):
            k.cyl(ST, .15, .9, (1.6, 4.4, 0), 'x', 18, .02); k.lathe(SD, [(.34, 1.24), (.3, 1.36), (.2, 1.4)], (0, 4.4, 0), 'x', 20)
            with side(k, 2.02): k.prism(RED, [(-.2, 4.5), (0, 4.62), (.2, 4.5), (.2, 4.25), (.12, 3.4), (.1, 3.28), (-.1, 3.28), (-.12, 3.4), (-.2, 4.25)], 0, .14, ch=.025, back=True, back_ch=True)
            k.cyl(SD, .1, .24, (1.95, 3.35, 0), 'x', 12, .015)
    with k.at((0, 4.4, -1.275), normal=(0, 0, -1)): tag(k, 'num_04', (0, .02, 0), (0, 0, 1), .26)
    with k.at((0, 4.4, 1.275), normal=(0, 0, 1)): tag(k, 'num_04', (0, .02, 0), (0, 0, 1), .26)
    put('crucible', k)
    for s in 'lr':
        x = J['RAM_tilt_' + s][0]; k = K()
        with k.at((x, 0, 0)):
            k.cyl(SD, .13, .34, (0, 6.0, 0), 'x', 14, .015); k.cyl(BL, .19, 1.35, (0, 5.2, 0), 'y', 20, .02); k.cyl(SD, .225, .1, (0, 5.84, 0), 'y', 20, .015); k.cyl(SD, .235, .12, (0, 4.52, 0), 'y', 20, .015); k.cyl(VT, .215, .12, (0, 4.64, 0), 'y', 20, .01); k.cyl(SD, .235, .08, (0, 4.74, 0), 'y', 20, .015); k.cyl(VT, .2, .05, (0, 5.42, 0), 'y', 20, 0); k.cyl(SD, .235, .07, (0, 5.48, 0), 'y', 20, .012); k.cyl(SD, .235, .07, (0, 5.36, 0), 'y', 20, .012)
            for z in (-.22, .22): k.tube(ST, [(0, 5.75, z * .8), (0, 5.72, z * 1.25), (0, 4.7, z * 1.25), (0, 4.6, z * .9)], .024, 6, fillet=.06)
        put('RAM_tilt_' + s, k); k = K(); k.cyl(ST, .1, 1.75, (x, 4.22, 0), 'y', 14, 0); k.cyl(SD, .14, .22, (x, 3.35, 0), 'x', 14, .015); k.cyl(SD, .13, .14, (x, 3.5, 0), 'y', 14, .015); put('ROD_tilt_' + s, k)

# ───────────────────────── core
def core():
    k = K(); k.lathe(ML, [(0, 6.2), (.4, 6.24), (.6, 6.42), (.63, 6.9), (.6, 7.38), (.4, 7.55), (0, 7.6)], n=28)
    k.lathe(SD, [(0, 5.95), (.42, 5.95), (.66, 6.02, .6), (.76, 6.14, 1), (.76, 6.24), (.6, 6.3), (.35, 6.3)], n=28); k.lathe(BL, [(.7, 5.985), (.8, 6.08, 1), (.8, 6.18, 1), (.76, 6.2)], n=28); k.lathe(SD, [(.35, 7.5), (.6, 7.5), (.7, 7.55), (.78, 7.6, .8), (.78, 7.72, 1), (.6, 7.82), (.3, 7.88), (0, 7.88)], n=28)
    for i in range(8): a = TAU * (i + .5) / 8; c, s = math.cos(a), math.sin(a); k.tube(BL, [(.7 * c, 6.2, .7 * s), (.74 * c, 6.9, .74 * s), (.7 * c, 7.56, .7 * s)], .032, 6)
    for y in (6.62, 7.18): k.tube(BL, [(.72 * math.cos(TAU * i / 24), y, .72 * math.sin(TAU * i / 24)) for i in range(24)], .024, 5, closed=True)
    for x in (-.55, .55):
        for z in (-.55, .55): k.box(SD, (.14, .2, .14), (x, 7.75, z), ch=.02); k.tube(ST, [(x - .06, 7.82, z), (x, 7.95, z), (x + .06, 7.82, z)], .02, 5)
    put('core', k)
    for i in range(4):          # shutters: a quarter of the jacket each, hinged at the top
        k = K(); mid = [-math.pi / 2, 0, math.pi / 2, math.pi][i]; an = [mid - .52 + 1.04 * j / 8 for j in range(9)]; pt.k_shell(k, RED, (0, 0, 0), .93, an, 6.12, 7.56, .05)
        for y in (6.2, 6.84, 7.48): pt.k_shell(k, SD, (0, 0, 0), .965, an, y - .05, y + .05, .04)
        c, s = math.cos(mid), math.sin(mid); k.cyl(ST, .05, .8, (.86 * c, 7.6, .86 * s), 'x' if i % 2 == 0 else 'z', 10, .01)
        with k.at((.965 * c, 6.84, .965 * s), normal=(c, 0, s)): k.box(SD, (.2, 1.1, .05), (0, 0, .01), ch=.015); tag(k, 'lbl_hot', (0, .36, .036), (0, 0, 1), .16)
        put(f'shut_{i}', k)

# ───────────────────────── hoist, lifting beam with magnet, burner bar
def hoist():
    k = K(); k.box(RED, (1.7, .12, .8), (0, 6.98, 2.6), ch=.02); [k.box(RED, (.1, .85, .8), (x, 6.7, 2.6), ch=.025) for x in (-.8, .8)]; k.box(SD, (1.7, .7, .08), (0, 6.75, 2.2), ch=.02); [k.cyl(ST, .1, .12, (x, y, 2.14), 'z', 12, .012) for x in (-.6, .6) for y in (7.18, 6.38)]
    k.cyl(SD, .22, 1.3, (0, 6.62, 2.62), 'x', 20, .015); [k.cyl(ST, .29, .05, (x, 6.62, 2.62), 'x', 20, .012) for x in (-.62, 0, .62)]; [k.cyl(SD, .232, .022, (x * .055, 6.62, 2.62), 'x', 16, .006) for x in range(-10, 11) if x]; k.cyl(BL, .2, .5, (1.1, 6.62, 2.62), 'x', 18, .03); k.cyl(SD, .22, .06, (1.02, 6.62, 2.62), 'x', 18, .012); k.box(SD, (.3, .3, .3), (-.98, 6.62, 2.62), ch=.03); k.hazard((-.8, 6.98, 3.005), (.8, 6.98, 3.005), .1, (0, 0, 1), 'hazard'); put('hoist', k)
    k = K(); k.box(SD, (.3, .12, .2), (0, 6.2, 2.6), ch=.02); put('sling', k); k = K()          # the ropes swing from this block
    with k.at((0, 0, 2.6)):
        for x in (-.5, .5): [k.cyl(ST, .2, .06, (x, 5.12, z), 'z', 18, .012) for z in (-.1, .1)]; k.box(SD, (.1, .5, .44), (x - .13 * (1 if x > 0 else -1) * -1, 5.05, 0), ch=.02); k.cyl(SD, .06, .42, (x, 5.12, 0), 'z', 10, .01)
        k.box(RED, (1.3, .24, .4), (0, 4.84, 0), ch=.03)
        with k.at((0, 0, -.18)): k.prism(RED, [(-1.6, 4.4), (-1.35, 4.36), (1.35, 4.36), (1.6, 4.4), (1.6, 4.6), (.75, 4.78), (-.75, 4.78), (-1.6, 4.6)], 0, .36, ch=.03, back=True, back_ch=True)
        for e in (-1, 1): k.hazard((-1.5, 4.49, e * .182), (1.5, 4.49, e * .182), .2, (0, 0, e), 'hazard'); [k.box(SD, (.12, .5, .44), (x, 4.56, 0), ch=.02) for x in (-1.0, 1.0)] if e > 0 else None
        for s in (-1, 1): k.box(SD, (.08, .3, .44), (s * 1.58, 4.5, 0), ch=.02); k.tube(ST, [(s * 1.4, 4.38, 0), (s * 1.4, 4.24, 0), (s * 1.5, 4.18, 0), (s * 1.6, 4.24, 0), (s * 1.58, 4.32, 0)], .035, 6, fillet=.05)
        k.lathe(BL, [(0, 4.17), (.2, 4.17), (.22, 4.2), (.46, 4.2), (.48, 4.17), (.68, 4.17), (.73, 4.21, 1), (.73, 4.42), (.68, 4.47, 1), (.4, 4.6), (.3, 4.68)], n=32); k.lathe(SD, [(.735, 4.26), (.755, 4.27), (.755, 4.36), (.735, 4.37)], n=32); [k.box(SD, (.4, .1, .06), (.48 * math.cos(TAU * i / 8), 4.52, .48 * math.sin(TAU * i / 8)), ch=.01, rot=(0, -math.degrees(TAU * i / 8), -24)) for i in range(8)]; k.box(SD, (.3, .16, .24), (.3, 4.72, .28), ch=.02); tag(k, 'lbl_pinch', (-.3, 4.5, .19), (0, 0, 1), .2); tag(k, 'lbl_pinch', (.3, 4.5, -.19), (0, 0, -1), .2)
    put('hook', k)
def burner():
    k = K(); z = J['burner'][2]; k.cyl(BL, .13, 13.7, (0, 5.7, z), 'x', 16, .02); k.cyl(SD, .06, 13.2, (0, 5.92, z - .06), 'x', 10, .01); k.box(SD, (13.4, .05, .5), (0, 5.55, z), ch=.01, hide=''); [k.cyl(SD, .17, .07, (x, 5.7, z), 'x', 16, .012) for x in (-6.85, -5, -3, -1, 1, 3, 5, 6.85)]
    for i in range(7):
        x = -6 + 2 * i; k.lathe(SD, [(.07, 5.62), (.075, 5.5), (.2, 5.36, 1), (.2, 5.33, 1), (.17, 5.34), (.06, 5.46)][::-1], (x, 0, z), 'y', 16); k.box(SD, (.26, .24, .34), (x, 5.76, z), ch=.03); k.tube(ST, [(x, 5.92, z), (x + .2, 5.92, z), (x + .2, 5.42, z + .1), (x + .1, 5.38, z + .06)], .016, 5, fillet=.05); k.cyl(RED, .06, .03, (x, 5.9, z + .16), 'z', 10, .006)
    for s in (-1, 1): k.box(RED, (.2, .3, .3), (s * 4.6, 5.78, z), ch=.03)
    k.hazard((-6.6, 5.55, z + .253), (6.6, 5.55, z + .253), .05, (0, 0, 1), 'hazard_red'); put('burner', k)
    for s in 'lr':
        a, b = V(J['RAM_burn_' + s]), V(J['ROD_burn_' + s]); L = (b - a).length; k = K()
        with k.at(mat=along(a, b)): k.cyl(BL, .1, 1.75, (0, 0, .9), 'z', 14, .012); k.cyl(SD, .125, .1, (0, 0, 1.74), 'z', 14, .012); k.cyl(SD, .09, .3, (0, 0, 0), 'x', 12, .012)
        k.box(SD, (.4, .3, .25), (a.x, a.y, a.z - .1), ch=.03); put('RAM_burn_' + s, k); k = K()
        with k.at(mat=along(b, a)): k.cyl(ST, .055, 2.0, (0, 0, 1.0), 'z', 10, 0); k.cyl(SD, .09, .26, (0, 0, 0), 'x', 12, .012)
        put('ROD_burn_' + s, k)

# ───────────────────────── loose things
def loose():
    k = K(5)          # ingots, five to a layer, each a truncated bar with its casting seam
    for r in range(3):
        for i in range(4):
            y = .03 + r * .35; al = r % 2 == 0; w, L = (.27, 1.6) if al else (.385, 1.12); o = -.435 + .29 * i if al else -.6 + .4 * i; m = [ST, BL, SD][(r * 5 + i * 3 + 1) % 3]
            with k.at((0, y, o) if al else (o, y, 0), rot=(0, 0 if al else 90, 0)): j = rnd.uniform(-.02, .02); k.box(m, (L + j, .33, w), (0, .165, 0), ch=.03, warp=lambda p: V((p.x * (1 - .06 * p.y / .33), p.y, p.z * (1 - .16 * p.y / .33))))
    for x in (-.45, .45): k.tube(SD, [(x, .02, -.6), (x, 1.09, -.55), (x, 1.09, .55), (x, .02, .6)], .022, 5, closed=True)
    tag(k, 'serial_1', (0, .2, .585), (0, .1, 1), .1); N['BUNDLE'] = k.node('BUNDLE', (0, 0, 0), None)
    k = K(9); W, H = 15.9, 3.4
    for f in (-1, 1):
        with k.at((0, H / 2, f * .02), normal=(0, 0, f)): pt.corrugated(k, SOOT, W - .3, H - .2, .4, .05, grid=1.7)
    for x in [-W / 2 + .1 + (W - .2) * i / 6 for i in range(7)]: k.box(SD, (.2, H, .16), (x, H / 2, 0), ch=.02)
    for y in (.1, H * .5, H - .1): k.box(RED if y > 3 else SD, (W, .2, .18), (0, y, 0), ch=.025)
    for f in (-1, 1): k.hazard((-W / 2 + .2, H - .1, f * .092), (W / 2 - .2, H - .1, f * .092), .16, (0, 0, f), 'hazard'); [tag(k, 'scorch', (x, 1.1, f * .075), (0, 0, f), 1.7) for x in (-5.2, 1.0, 4.4)]; tag(k, 'keep_clear', (f * 2.5, 2.45, f * .08), (0, 0, f), .3); [tag(k, 'leak_rust_1', (x, 2.7, f * .078), (0, 0, f), 1.0) for x in (-3.1, 6.2)]
    N['SCREEN'] = k.node('SCREEN', (0, 0, 0), None)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'boss/auditor.glb'
def hollow(name): N[name] = hp.empty(name, J[name], parent=N.get(PAR[name]))          # a joint with no art of its own
hollow('frame'); [leg(s) for s in 'lr']; bridge(); head(); [pod(s) for s in 'lr']; trolley(); crucible(); core(); hoist(); burner(); [truck(q) for q in ('fl', 'fr', 'bl', 'br')]; loose()
total = sum(COUNT.values()); print('[auditor]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1]))); print('[auditor] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=3.0)
