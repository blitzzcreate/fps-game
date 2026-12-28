"""The Paymaster: Head Office's strongroom on four legs. Joints and pivots come from src/paymaster/rig.json (origin on the ground under its middle, forward -Z).
   tools/blender/run.sh tools/blender/boss/paymaster.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
A bank safe as an engineer would build one that had to walk: riveted plate with moulded cornices, brass, numbered drawers, claw feet. Parts that come off (door, seals, rivets, knee housings) are nodes of their own.
Loose nodes TUB (a bucket it throws), SCRIP and TOKEN (what runs out of it in the end) are taken out by the game."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/paymaster/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
VA, VA2, CR, RD, SD, ST, BR, LP, SA = 'M_pm_vault', 'M_pm_vault*', 'M_pm_cream', 'M_pm_cream*', 'M_steel_dark', 'M_steel', 'M_brass', 'M_pm_lamp', 'M_salt'
hp.reset(41)
for n_, c in {VA: (.02, .04, .032), CR: (.55, .48, .33), LP: (.02, .06, 1), BR: (.5, .3, .08)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
N = {'paymaster': None}; COUNT = {}

class K(Kit):
    """One mesh per joint: no separate detail nodes. Rubber becomes dark steel, to stay within eight materials."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD, 'M_steel_clean': ST})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def ring(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
def tag(k, name, c, n, h, **o): k.decal(name, c, h, normal=n, off=.008, **o)
GLYPH = {'P': [[(0, 0), (0, 1), (.45, 1), (.6, .87), (.6, .6), (.45, .46), (0, .46)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.1, .32), (.5, .32)]], 'Y': [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]], 'M': [[(0, 0), (0, 1), (.3, .4), (.6, 1), (.6, 0)]], 'S': [[(.6, .86), (.45, 1), (.15, 1), (0, .85), (0, .65), (.15, .52), (.45, .48), (.6, .35), (.6, .15), (.45, 0), (.15, 0), (0, .14)]], 'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'E': [[(.6, 1), (0, 1), (0, 0), (.6, 0)], [(0, .5), (.48, .5)]], 'R': [[(0, 0), (0, 1), (.45, 1), (.6, .87), (.6, .6), (.45, .46), (0, .46)], [(.32, .46), (.6, 0)]], 'I': [[(.12, 0), (.12, 1)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'B': [[(0, 0), (0, 1), (.42, 1), (.56, .88), (.56, .62), (.42, .52), (0, .52)], [(.42, .52), (.6, .4), (.6, .13), (.44, 0), (0, 0)]]}
def letters(k, text, h, mat, t=.03, w=.13):
    """Raised letters centred on the current frame, facing +Z."""
    adv = [h * (.6 if c == ' ' else .3 if c == 'I' else .62) + h * .26 for c in text]; x = -sum(adv) / 2 + h * .13
    for c, a in zip(text, adv):
        for line in GLYPH.get(c, []):
            P = [(x + u * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]):
                L = math.hypot(bx - ax, by - ay)
                with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (L + w * h * .7, w * h, t), (0, 0, t / 2), ch=.006, hide='k')
        x += a
def studs(k, mat, pts, r=.045, h=.035):
    """Big domed rivets, eight-sided, two steps."""
    for p in pts: k.lathe(mat, [(r, 0), (r * .92, h * .55, .5), (r * .55, h * .92), (0, h)], p, 'z', 8)

# ───────────────────────── the vault
HX, Y0, Y1, HZ, CY = 2.25, 2.45, 6.35, 2.2, 4.6
def body():
    k = K(3); H = Y1 - Y0; M = (Y0 + Y1) / 2
    # Skin: plate on the four sides, floor and roof; dark lining inside, where one can look in through the door
    for n, w in (((1, 0, 0), 2 * HZ), ((-1, 0, 0), 2 * HZ), ((0, 0, 1), 2 * HX)):
        d = HX if n[0] else HZ
        with k.at((n[0] * d, 0, n[2] * d), normal=n): pt.wall(k, -w / 2 + .1, w / 2 - .1, Y0 + .1, Y1 - .1, VA, cols=1.45, rows=1.25, t=.05, gap=.012, rivet=.2, r=.024, seed=3 + n[0], rmat=ST)
        with k.at((n[0] * (d - .32), M, n[2] * (d - .32)), normal=(-n[0], 0, -n[2])): k.slab(SD, w - .6, H - .5, .02, ch=0); [k.box(ST, (.07, H - .5, .07), (q, 0, .03), ch=.01) for q in (-1.4, -.7, 0, .7, 1.4)]
    k.box(VA, (2 * HX - .1, .28, 2 * HZ - .1), (0, Y0 + .16, 0), ch=.03); k.box(VA, (2 * HX - .1, .26, 2 * HZ - .1), (0, Y1 - .15, 0), ch=.03)
    # Front: a plate with a round hole, the jamb in steps like any strongroom door
    with k.at((0, CY, -HZ + .3), normal=(0, 0, -1)):
        pt.holed(k, VA, 4.3, 3.4, 1.2, .3, 40); k.lathe(SD, [(1.2, .3), (1.2, .1), (1.12, .1, 1), (1.12, -.08), (1.04, -.08, 1), (1.04, -.4)], (0, 0, 0), 'z', 40); k.lathe(BR, [(1.31, .3), (1.31, .335, 1), (1.21, .335, 1), (1.19, .28)], (0, 0, 0), 'z', 48)
        k.lathe(VA2, [(1.72, .3), (1.72, .36, 1), (1.33, .36, 1), (1.33, .3)], (0, 0, 0), 'z', 48)
        for i in range(12):          # the face: twelve blue lamps in hooded bezels
            a = TAU * i / 12
            with k.at((1.5 * math.cos(a), 1.5 * math.sin(a), .36)):
                k.lathe(BR, [(.18, 0), (.18, .09, 1), (.15, .13, 1), (.13, .1), (.125, .02)], (0, 0, 0), 'z', 16); k.lathe(LP, [(.135, .03), (.11, .085), (.06, .115), (0, .12)], (0, 0, 0), 'z', 14)
                hood = [math.radians(-10 + 200 * j / 8) for j in range(9)]; k.loft(VA, [[(.185 * math.cos(t), .185 * math.sin(t), .06) for t in hood], [(.18 * math.cos(t), .18 * math.sin(t), .26) for t in hood]], closed=False); k.loft(SD, [[(.17 * math.cos(t), .17 * math.sin(t), .26) for t in hood], [(.17 * math.cos(t), .17 * math.sin(t), .06) for t in hood]], closed=False)
        studs(k, ST, [(x, y, .3) for x in (-2.02, 2.02) for y in (-1.4, -.95, -.5, -.05, .4, .85, 1.3)], .05, .04)
    k.box(VA, (4.3, .5, .3), (0, Y0 + .32, -HZ + .15), ch=.02)
    with k.at((0, 2.78, -HZ), normal=(0, 0, -1)): pt.framed(k, BR, 1.9, .56, .09, .12, 0, ch=.015); k.slab(SD, 1.74, .4, .02, ch=0); [k.box(SD, (.03, .4, .06), (q, 0, .05), ch=0) for q in (-.6, -.3, 0, .3, .6)]; [studs(k, ST, [(s * 1.25, 0, 0), (s * 1.6, 0, 0)], .05, .04) for s in (-1, 1)]
    # Corner posts, belts, and the cornice and plinth of an office safe
    for x in (-1, 1):
        for z in (-1, 1):
            k.box(VA2, (.34, H - .1, .34), (x * (HX - .1), M, z * (HZ - .1)), ch=.09); k.cyl(BR, .05, H - 1.0, (x * (HX + .055), M, z * (HZ + .055)), 'y', 10, .01)
            for y in (Y0 + .42, Y1 - .42): k.lathe(BR, [(.05, y - .1), (.09, y - .06, 1), (.09, y + .06, 1), (.05, y + .1)], (x * (HX + .055), 0, z * (HZ + .055)), 'y', 12)
    prof = [(0, 0), (.08, .02), (.08, .09), (.15, .13), (.15, .2), (0, .24)]
    for y, sg in ((Y1 - .16, 1), (Y0 + .16, -1)):
        loops = [[(x * (HX + o - .02), y + sg * h, z * (HZ + o - .02)) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for o, h in prof]; k.loft(VA, loops if sg > 0 else loops, flipn=sg < 0, wear=lambda i, j: 1.0 if j in (1, 3) else 0.0)
    for y in (3.72, ): [k.box(VA2, (.07, .2, 2 * HZ - .3), (s * (HX + .035), y, 0), ch=.015) for s in (-1, 1)]; [studs_side(k, s, [(z, y) for z in [-1.9 + .38 * i for i in range(11)]]) for s in (-1, 1)]
    # The back: numbered drawers, like the wall of an office
    with k.at((0, 0, HZ + .05), normal=(0, 0, 1)):
        k.box(SD, (3.7, 2.3, .06), (0, 4.0, 0), ch=.01)
        for i in range(6):
            for j in range(6): x, y = -1.5 + .6 * i, 3.04 + .385 * j; k.box(CR if (i * 7 + j * 3) % 11 else RD, (.56, .345, .08), (x, y, .05), ch=.018, hide='k'); k.tube(BR, [(x - .09, y - .06, .09), (x - .09, y - .06, .14), (x + .09, y - .06, .14), (x + .09, y - .06, .09)], .012, 5); k.box(BR, (.2, .08, .012), (x, y + .07, .092), ch=.002, hide='k')
        for x in (-1.1, 1.1): tag(k, 'leak_rust_1', (x, 3.4, .1), (0, 0, 1), .7)
        k.box(VA2, (4.1, .16, .1), (0, 5.27, .03), ch=.02)
    # Roof: horn on its post, a ventilator, lifting eyes, blue lamp over the door as over every company door
    for x in (-1, 1):
        for z in (-1, 1): k.tube(ST, [(x * 1.85 - .13, Y1 + .05, z * 1.8), (x * 1.85 - .1, Y1 + .24, z * 1.8), (x * 1.85 + .1, Y1 + .24, z * 1.8), (x * 1.85 + .13, Y1 + .05, z * 1.8)], .045, 7, fillet=.05)
    for x in (-.62, .62):
        with k.at((x, Y1 + .02, -1.5), normal=(0, .06, -1)): pt.horn(k, .85, .2, BR)
    k.box(SD, (1.7, .12, .4), (0, Y1 + .06, -1.3), ch=.02)
    with k.at((0, 6.2, -HZ - .02), normal=(0, 0, -1)): k.box(SD, (.12, .16, .3), (0, 0, .15), ch=.02); k.lathe(CR, [(.05, .1), (.2, .3, .4), (.21, .34, 1), (.19, .34)], (0, 0, 0), 'z', 16); k.lathe(LP, [(.15, .3), (.1, .37), (0, .4)], (0, 0, 0), 'z', 12)
    for s in (-1, 1):          # the name on the frieze, both sides of the lamp; on the flanks between the legs
        with k.at((s * (HX + .075), 2.98, 0), normal=(s, 0, 0)): k.slab(VA2, 2.0, .42, .03, ch=.01); [k.box(BR, (2.0, .02, .012), (0, y, .036), ch=0) for y in (-.18, .18)]
        with k.at((s * (HX + .11), 2.98, 0), normal=(s, 0, 0)): letters(k, 'PAYMASTER', .22, CR, .025)
        with k.at((s * 1.55, 6.12, -HZ - .005), normal=(0, 0, -1)): letters(k, 'MASTER' if s < 0 else 'PAY', .2, BR, .025)
    # Hips: trunnion blocks, and the rams that stand them up
    for q in ('fl', 'fr', 'hl', 'hr'):
        x, y, z = J[f'hip_{q}']; s = 1 if x > 0 else -1; e = 1 if z > 0 else -1; k.box(VA2, (.24, 1.05, 1.0), (s * (HX + .06), y, z), ch=.06); k.cyl(SD, .36, .22, (s * (HX + .2), y, z), 'x', 24, .03); [k.box(VA, (.2, .14, .8), (s * (HX + .1), y + a, z), ch=.03) for a in (-.46, .46)]
        with k.at((s * (HX + .18), y, z), normal=(s, 0, 0)): k.bolts(ST, [(.41 * math.cos(a), .41 * math.sin(a), 0) for a in [TAU * i / 8 + .39 for i in range(8)]], .035, .04)
        k.box(SD, (.5, .3, .5), (s * 1.9, Y0 - .02, z), ch=.05)
    # Gun sponsons and the chutes that feed them coin
    for s in (-1, 1):
        x, y, z = J['gun_l' if s < 0 else 'gun_r']; k.box(VA2, (.3, .7, .8), (s * (HX + .1), y - .05, z), ch=.07); k.cyl(SD, .3, .3, (x, y - .52, z), 'y', 20, .03); pt.gusset(k, VA, (s * HX, y - .7, z), (x, y - .66, z), (s * HX, y - 1.25, z), .14); k.box(SD, (.62, .1, .62), (x, y - .7, z), ch=.03)
        pts = [(s * (HX + .02), 5.95, -.35), (s * (HX + .36), 5.98, -.4), (x, 5.95, -.75), (x, 5.8, -1.0)]; k.tube(BR, pts, .11, 9, fillet=.12); [k.lathe(SD, [(.11, -.02), (.135, -.02, 1), (.135, .02, 1), (.11, .02)], p, 'x' if i < 1 else 'z', 10) for i, p in enumerate(pts[:3])]
        for j in range(3): pt.pipe(k, ST if j % 2 else BR, [(s * (HX + .06), 2.7 + .0 * j, -.42 + .42 * j), (s * (HX + .1), 2.52, -.42 + .42 * j), (s * 1.6, 2.38 - .02 * j, -.42 + .42 * j), (s * .7, 2.36, -.3 + .3 * j)], .045, 7, fillet=.08, fmat=SD)
        tag(k, 'leak_rust_2', (s * (HX + .056), 4.2, -.4), (s, 0, 0), .9); tag(k, 'serial_2', (s * (HX + .056), 4.05, 1.55), (s, 0, 0), .14)
    # Belly: a pressure vessel in straps, valves
    k.lathe(SD, [(0, -1.35), (.3, -1.33, .3), (.42, -1.2), (.42, 1.2), (.3, 1.33, .3), (0, 1.35)], (0, 2.42, 0), 'z', 24); [k.lathe(BR, [(.42, z - .05), (.45, z - .05, 1), (.45, z + .05, 1), (.42, z + .05)], (0, 2.42, 0), 'z', 24) for z in (-.8, 0, .8)]
    with k.at((0, 2.42, 1.35), normal=(0, 0, 1)): pt.valve(k, .16, RD, .14)
    for x in (-1.1, 1.1): k.box(SD, (.4, .2, 3.6), (x, Y0 - .06, 0), ch=.04); k.hazard((x, Y0 - .162, -1.7), (x, Y0 - .162, 1.7), .3, (0, -1, 0), 'hazard')
    for s in (-1, 1):          # exhausts at the back corners
        k.tube(SD, [(s * 1.95, 5.3, HZ + .02), (s * 1.95, 5.3, HZ + .22), (s * 1.95, 6.45, HZ + .22)], .09, 10, fillet=.12); k.cyl(BR, .115, .1, (s * 1.95, 6.42, HZ + .22), 'y', 12, .01)
    put('body', k)
def studs_side(k, s, zy):
    with k.at((s * (HX + .07), 0, 0), normal=(s, 0, 0)): studs(k, ST, [(-s * z, y, 0) for z, y in zy], .042, .035)

def door():
    k = K(5); z = -HZ
    with k.at((0, CY, z), normal=(0, 0, -1)):
        k.lathe(CR, [(0, -.28), (1.0, -.28), (1.0, -.06), (1.1, -.06, 1), (1.1, .06), (1.17, .06, 1), (1.17, .2, 1), (1.1, .26, .6), (.86, .26), (.82, .21), (.74, .21), (.7, .26, .5), (0, .26)], (0, 0, 0), 'z', 48); k.lathe(BR, [(.83, .215), (.83, .245, 1), (.75, .245, 1), (.75, .215)], (0, 0, 0), 'z', 48)
        for i in range(8): a = TAU * i / 8 + TAU / 16; k.cyl(ST, .09, .34, (1.0 * math.cos(a), 1.0 * math.sin(a), -.17), 'z', 12, .02); studs(k, BR, [(.98 * math.cos(a), .98 * math.sin(a), .26)], .055, .045)
        for i in range(8): a = TAU * i / 8; k.box(SD, (.34, .09, .05), (.42 * math.cos(a) * 1.0, .42 * math.sin(a), .28), ch=.012, rot=(0, 0, math.degrees(a)))
        k.lathe(SD, [(.26, .26), (.26, .34, 1), (.2, .4, 1), (0, .4)], (0, 0, 0), 'z', 24); [k.box(ST, (.12, .56, .1), (q, 0, -.3), ch=.02) for q in (-.6, 0, .6)]
        for y in (-.55, .55): k.box(SD, (.62, .2, .16), (1.18, y, .2), ch=.04)      # hinge straps: this frame looks at the door, so its +x is the machine's left
    for y in (CY - .55, CY + .55): k.cyl(ST, .1, .34, (J['door'][0] - .16, y, z - .2), 'y', 14, .02)
    put('door', k)
    k = K(); x, y, z = J['wheel']
    with k.at((x, y, z), normal=(0, 0, -1)):
        k.cyl(SD, .3, .16, (0, 0, 0), 'z', 28, .03); k.lathe(ST, [(.24, .08), (.24, .16, 1), (.17, .24, 1), (.1, .3), (0, .3)], (0, 0, 0), 'z', 24)
        for i in range(5):
            a = TAU * i / 5 + math.pi / 2; c, s = math.cos(a), math.sin(a); k.tube(ST, [(.18 * c, .18 * s, .1), (.5 * c, .5 * s, .14), (.86 * c, .86 * s, .2)], lambda u: .058 - .018 * u, 10)
            with k.at((.9 * c, .9 * s, .205), rot=(0, 0, math.degrees(a))): k.cyl(BR, .062, .26, (0, 0, 0), 'x', 14, .025)
    put('wheel', k); k = K()
    with k.at((0, 2.78, J['hatch'][2] - .03), normal=(0, 0, -1)): k.box(CR, (1.72, .38, .05), (0, 0, 0), ch=.014); k.box(BR, (.5, .05, .06), (0, -.1, .05), ch=.012); k.cyl(SD, .03, 1.7, (0, .2, 0), 'x', 8, .004); tag(k, 'num_09', (.6, 0, .027), (0, 0, 1), .26) if 'num_09' in hp.DECALS['rects'] else None
    put('hatch', k)

def drum():
    x, y, z = J['drum']; k = K(6); k.cyl(SD, .16, 3.4, (0, y, z), 'x', 16, .01); k.lathe(LP, [(.44, -1.05), (.44, 1.05)], (0, y, z), 'x', 28)
    for s in (-1, 1):
        k.lathe(BR, [(.16, s * 1.12 - .06), (.86, s * 1.12 - .06, 1), (.86, s * 1.12 + .06, 1), (.16, s * 1.12 + .06)], (0, y, z), 'x', 36)
        for i in range(24): a = TAU * i / 24; k.box(ST, (.1, .1, .09), (s * 1.12, y + .89 * math.sin(a), z + .89 * math.cos(a)), ch=.012, rot=(-math.degrees(a), 0, 0))
        k.box(SD, (.2, 1.6, .5), (s * 1.42, y - .3, z), ch=.03)
    for i in range(12):          # tubes of coin, with the light of the thing between them
        a = TAU * i / 12; cy, cz = y + .66 * math.sin(a), z + .66 * math.cos(a)
        for j in range(15): q = -1.0 + 2.0 * (j + .5) / 15; k.cyl(BR if (i + j) % 7 else ST, .135 - .006 * ((i * 3 + j) % 3), .118, (q, cy, cz), 'x', 12, .014)
        b = a + TAU / 24; k.cyl(ST, .03, 2.1, (0, y + .8 * math.sin(b), z + .8 * math.cos(b)), 'x', 6, 0)
    put('drum', k)
def seals():
    for s, sg in (('l', -1), ('r', 1)):
        x, y, z = J[f'seal_{s}']; k = K(8)
        with k.at((sg * (HX + .055), y, z), normal=(sg, 0, 0)):
            u = -sg; k.prism(CR, [(-.92, -.78), (-.78, -.92), (.78, -.92), (.92, -.78), (.92, .78), (.78, .92), (-.78, .92), (-.92, .78)], 0, .08, ch=.02, ring=.14); k.box(VA2, (.2, 2.0, .1), (0, 0, .1), ch=.03); k.box(VA2, (2.0, .2, .1), (0, 0, .1), ch=.03); k.lathe(BR, [(.42, .1), (.42, .17, 1), (.34, .19, 1), (.3, .15), (0, .15)], (0, 0, 0), 'z', 28); k.lathe(RD, [(.29, .15), (.27, .19, .6), (0, .2)], (0, 0, 0), 'z', 24)
            with k.at((0, 0, .2)): letters(k, 'P', .3, BR, .02)
            for i in range(1, 5): p = J[f'riv_{s}{i}']; k.lathe(SD, [(.27, .08), (.27, .11, 1), (.17, .11)], (-sg * (p[2] - z), p[1] - y, 0), 'z', 16)
            # The shield that covers the rivets from ahead
            f = sg * 1.12; k.prism(VA, [(0, -.95), (.34, -.8), (.34, .8), (0, .95)], -.04, .04, ch=.015, back=True, back_ch=True) if False else k.box(VA2, (.09, 1.9, .34), (f, 0, .15), ch=.03); [k.box(VA, (.2, .08, .2), (f - sg * .1, q, .1), ch=.02) for q in (-.6, 0, .6)]
        put(f'seal_{s}', k)
        for i in range(1, 5):
            p = J[f'riv_{s}{i}']; k = K()
            with k.at((sg * (HX + .055), p[1], p[2]), normal=(sg, 0, 0)): rivet(k)
            put(f'riv_{s}{i}', k)
    k = K(9); z = HZ + .05          # the roof seal: a strap from the front of the roof over the back edge
    with k.at((0, Y1 + .09, .55), normal=(0, 1, 0), up=(0, 0, -1)): k.box(CR, (3.0, 3.2, .08), (0, 0, 0), ch=.02); [k.box(VA2, (.2, 3.3, .08), (q, 0, .05), ch=.02) for q in (-1.0, 1.0)]; k.lathe(BR, [(.5, .04), (.5, .1, 1), (.4, .12, 1), (.36, .08), (0, .08)], (0, .1, 0), 'z', 28)
    k.box(CR, (3.0, .16, .16), (0, Y1 + .03, z + .04), ch=.04)
    with k.at((0, 5.85, z), normal=(0, 0, 1)):
        k.box(CR, (3.0, .86, .1), (0, .06, .06), ch=.02); [k.box(VA2, (.14, .96, .06), (q, .06, .13), ch=.02) for q in (-.8, 0, .8)]
        for i in range(1, 5): k.lathe(SD, [(.24, .1), (.24, .13, 1), (.17, .13)], (J[f'riv_top{i}'][0], 0, 0), 'z', 16)
    put('seal_top', k)
    for i in range(1, 5):
        k = K(); p = J[f'riv_top{i}']
        with k.at((p[0], p[1], z + .02), normal=(0, 0, 1)): rivet(k)
        put(f'riv_top{i}', k)
def rivet(k): k.lathe(BR, [(.18, .08), (.18, .14, 1), (.165, .2, .5), (.12, .27, .4), (.05, .3), (0, .3)], (0, 0, 0), 'z', 18); k.box(SD, (.2, .035, .03), (0, 0, .295), ch=.006, rot=(0, 0, 35))

def guns():
    for s, sg in (('l', -1), ('r', 1)):
        x, y, z = J[f'gun_{s}']; k = K(11); k.cyl(SD, .26, .2, (x, y - .42, z), 'y', 20, .02); k.box(VA2, (.1, .66, .6), (x - .24, y - .06, z), ch=.03); k.box(VA2, (.1, .66, .6), (x + .24, y - .06, z), ch=.03); k.cyl(ST, .11, .58, (x, y, z), 'x', 16, .02)
        with k.at((x, y - .02, z + .4), normal=(0, 0, 1)): k.lathe(BR, [(.3, -.1), (.3, .14, 1), (.24, .18, 1), (0, .18)], (0, 0, 0), 'z', 24); k.lathe(CR, [(.2, .18), (.18, .2, 1), (0, .2)], (0, 0, 0), 'z', 20)      # the coin drum behind the breech
        put(f'gun_{s}', k); k = K(12)
        k.box(VA, (.34, .4, .85), (x, y, z - .3), ch=.05); k.box(SD, (.2, .1, .7), (x, y + .23, z - .3), ch=.02); [k.cyl(ST, .055, 1.05, (x + .1 * math.cos(a), y + .1 * math.sin(a), z - 1.15), 'z', 10, .01) for a in (math.pi / 2, math.pi * 7 / 6, -math.pi / 6)]
        for q in (-.8, -1.2, -1.55): k.lathe(BR, [(.12, z + q - .03), (.185, z + q - .03, 1), (.185, z + q + .03, 1), (.12, z + q + .03)], (x, y, 0), 'z', 18)
        k.lathe(SD, [(.2, z - 1.75), (.2, z - 1.58, 1), (.17, z - 1.55)][::1], (x, y, 0), 'z', 18); k.lathe(LP, [(.15, z - 1.72), (0, z - 1.7)][::-1], (x, y, 0), 'z', 14); k.lathe(SD, [(.15, z - 1.6), (.2, z - 1.75, 1)][::-1], (x, y, 0), 'z', 18)
        tag(k, 'num_01' if sg < 0 else 'num_02', (x + sg * .172, y, z - .3), (sg, 0, 0), .24); put(f'barrel_{s}', k)

# ───────────────────────── legs
def leg(q):
    hip, knee, foot = (V(J[f'{n}_{q}']) for n in ('hip', 'knee', 'foot')); x = hip.x; s = 1 if x > 0 else -1; e = -1 if q[0] == 'f' else 1
    k = K(14); L = (knee - hip).length; k.cyl(SD, .44, .54, tuple(hip), 'x', 30, .05); k.cyl(BR, .27, .6, tuple(hip), 'x', 18, .02)
    with k.at(tuple(hip), normal=tuple((knee - hip).normalized()), up=(1, 0, 0)):          # local z runs down the thigh, y across the machine
        k.box(VA, (.86, .52, L - .42), (0, 0, L / 2), ch=.1); k.box(VA2, (.62, .6, L * .5), (0, 0, L * .46), ch=.06); [k.box(SD, (.94, .57, .1), (0, 0, t), ch=.02) for t in (.42, L - .38)]
        for u in (-1, 1): k.box(SD, (.46, .14, .8), (0, u * .25, L - .14), ch=.05)
        k.hazard((0, s * .302, L * .24), (0, s * .302, L * .68), .2, (0, s, 0), 'hazard')
        for a in (-1, 1): pt.piston(k, (a * .53, 0, .12), (a * .44, 0, L - .1), .09, .55, SD, ST)
    put(f'hip_{q}', k)
    k = K(15); d = (foot - knee).normalized(); S = (foot - knee).length; k.cyl(LP, .38, .4, tuple(knee), 'x', 28, .03); k.cyl(BR, .17, .7, tuple(knee), 'x', 18, .02); [k.lathe(SD, [(.45, o - .05), (.45, o + .05, 1), (.36, o + .05), (.36, o - .05)], tuple(V((x, 0, 0)) * 0 + knee), 'x', 24) for o in (-.24, .24)]
    with k.at(tuple(knee), normal=tuple(d), up=(1, 0, 0)):
        k.box(VA, (.74, .54, S * .56), (0, 0, .2 + S * .3), ch=.1); [k.box(SD, (.82, .6, .12), (0, 0, t), ch=.02) for t in (.34, .2 + S * .55)]; k.cyl(SD, .27, .3, (0, 0, .2 + S * .6), 'z', 22, .03); k.box(CR, (.42, .02, .4), (0, s * .275, S * .42), ch=.006)
        tag(k, {'fl': 'num_01', 'fr': 'num_02', 'hl': 'num_03', 'hr': 'num_04'}[q], (0, s * .287, S * .42), (0, s, 0), .3)
    put(f'knee_{q}', k)
    k = K(16)          # housing over the front of the knee
    with k.at(tuple(knee), normal=(0, 0, e)):
        k.loft(VA2, [[(a * .47, b * .56, -.14) for a, b in OCT], [(a * .47, b * .56, .24) for a, b in OCT], [(a * .36, b * .42, .44) for a, b in OCT]], capb=True, wear=lambda i, j: .8 if j else 0); k.lathe(CR, [(.28, .43), (.28, .48, 1), (.24, .49), (0, .49)], (0, 0, 0), 'z', 20); studs(k, BR, [(a * .36, b * .42, .36) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .045, .06)
        k.box(ST, (.98, .12, .34), (0, .36, .1), ch=.02); k.box(ST, (.98, .12, .34), (0, -.36, .1), ch=.02); tag(k, {'fl': 'num_01', 'fr': 'num_02', 'hl': 'num_03', 'hr': 'num_04'}[q], (0, 0, .492), (0, 0, 1), .26)
    put(f'cap_{q}', k)
    k = K(17); a = foot - d * (S * .92); k.tube(ST, [tuple(a), tuple(foot)], .175, 18); k.lathe(BR, [(.125, -.05), (.17, -.05, 1), (.17, .05, 1), (.125, .05)], tuple(foot - V((0, 0, 0))), 'x', 14) if False else None; k.cyl(SD, .22, .56, tuple(foot), 'x', 20, .03); put(f'tele_{q}', k)
    k = K(18); fx, fy, fz = foot          # ball and claw, as under any respectable safe
    k.lathe(SD, [(0, 0), (.44, 0), (.5, .04, 1), (.5, .14, 1), (.42, .2), (.36, .22), (.36, .29, .5), (.27, .38), (.22, .5), (0, .5)], (fx, 0, fz), 'y', 28); [k.box(VA, (.12, .4, .42), (fx + u * .34, fy - .02, fz), ch=.04) for u in (-1, 1)]; k.cyl(BR, .12, .86, tuple(foot), 'x', 14, .02)
    for i in range(6):
        t = TAU * i / 6 + math.pi / 6; c, w = math.cos(t), math.sin(t); k.tube(BR, [(fx + .2 * c, .44, fz + .2 * w), (fx + .4 * c, .37, fz + .4 * w), (fx + .54 * c, .2, fz + .54 * w), (fx + .6 * c, .015, fz + .6 * w)], lambda u: .09 * (1.1 - .55 * u), 7, fillet=.08); studs_up(k, (fx + .4 * c, .42, fz + .4 * w))
    put(f'foot_{q}', k)
OCT = [(-1, -.6), (-.6, -1), (.6, -1), (1, -.6), (1, .6), (.6, 1), (-.6, 1), (-1, .6)]
def studs_up(k, p):
    with k.at(p, normal=(0, 1, 0), up=(0, 0, -1)): k.lathe(BR, [(.07, -.04), (.075, 0), (.05, .04), (0, .05)], (0, 0, 0), 'z', 8)

# ───────────────────────── loose things
def loose():
    k = K(20); W = .82; r = random.Random(3)          # a bucket off the line, heaped with salt; origin in its middle
    for s in (-1, 1):
        for n in ((s, 0, 0), (0, 0, s)):
            with k.at((n[0] * W, 0, n[2] * W), normal=n): k.slab(SD, 2 * W, .95, .05, ch=.012, ring=.2); [k.box(ST, (.08, .95, .05), (q, 0, .06), ch=.012) for q in (-.55, 0, .55)]; k.box(ST, (2 * W + .1, .1, .1), (0, .45, .03), ch=.02)
    k.box(SD, (2 * W, .06, 2 * W), (0, -.45, 0), ch=.02); g = 9; P = [((i / (g - 1) - .5) * 1.6, .4 + .34 * math.cos((i / (g - 1) - .5) * math.pi) * math.cos((j / (g - 1) - .5) * math.pi) + r.uniform(-.03, .03), (j / (g - 1) - .5) * 1.6) for j in range(g) for i in range(g)]; k.add(SA, P, [[j * g + i, (j + 1) * g + i, (j + 1) * g + i + 1, j * g + i + 1] for j in range(g - 1) for i in range(g - 1)])
    N['TUB'] = k.node('TUB', (0, 0, 0), None)
    k = K(21); r = random.Random(5); nr, na, HT = 8, 30, .46          # the slide: highest at the hatch, thinning out ahead; a smooth bed with tokens lying all over it
    def at(R, a): f = max(0, -math.sin(a)); rr = R * (1.15 + 1.9 * f); return (rr * math.cos(a) * (1.05 - .3 * f), HT * (1 - R) ** 1.4 * (1 + .12 * math.sin(a * 5 + R * 9)) - (.02 if R > .99 else 0), rr * math.sin(a) + .25)
    P = [(0, HT, .25)] + [at(j / nr, TAU * i / na) for j in range(1, nr + 1) for i in range(na)]
    F = [[0, 1 + (i + 1) % na, 1 + i] for i in range(na)] + [[1 + (j - 1) * na + i, 1 + (j - 1) * na + (i + 1) % na, 1 + j * na + (i + 1) % na, 1 + j * na + i] for j in range(1, nr) for i in range(na)]; k.add(BR, P, F, None, .5)
    for i in range(1050):
        R = math.sqrt(r.random()) * 1.06; x, y, z = at(min(R, 1), TAU * r.random())
        with k.at((x, max(.012, y + .012), z), rot=(r.uniform(-26, 26), r.uniform(0, 360), r.uniform(-26, 26))): k.cyl(BR if r.random() < .82 else ST, .125, .026, (0, 0, 0), 'y', 9, 0, hide='a')
    N['SCRIP'] = k.node('SCRIP', (0, 0, 0), None)
    k = K(); k.cyl(BR, .125, .028, (0, 0, 0), 'y', 10, 0); N['TOKEN'] = k.node('TOKEN', (0, 0, 0), None)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'boss/paymaster.glb'
body(); door(); drum(); seals(); guns(); [leg(q) for q in ('fl', 'fr', 'hl', 'hr')]; loose()
print('[paymaster]', sum(COUNT.values()), 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1]))); print('[paymaster] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.5)
