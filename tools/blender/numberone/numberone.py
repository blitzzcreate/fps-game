"""Number One: the chocks that hold the roof, the rail with the shearer behind its cowl, two booms, three lamps, the bell, three pumps, and the blocks of salt it leaves about. Joints and pivots come from
src/numberone/rig.json (frame of the district `face`: floor at y 0.4; the machine stands across the front and looks towards +Z).
   tools/blender/run.sh tools/blender/numberone/numberone.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The lamp material tells its parts apart by where they are at rest (src/numberone/materials.js): move a lamp and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/numberone/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
IR, IR2, PA, PA2, ST, BR, IV, LP, SA, SA2 = 'M_n1_iron', 'M_n1_iron*', 'M_n1_paint', 'M_n1_paint*', 'M_n1_steel', 'M_n1_brass', 'M_n1_brass*', 'M_n1_lamp', 'M_n1_salt', 'M_n1_salt*'
hp.reset(61)
for n_, c in {IR: (.04, .042, .045), PA: (.05, .09, .065), ST: (.4, .39, .37), BR: (.5, .3, .08), LP: (.8, .9, 1), SA: (.7, .62, .56)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
rnd = random.Random(61); N = {'numberone': None}; COUNT = {}; F, R = .4, 10.4

class K(Kit):
    """One mesh per joint: no separate detail nodes. Everything the shared parts bring along is mapped onto the six materials of the machine."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': IR2, 'M_steel_clean': ST, 'M_steel': ST, 'M_steel_dark': IR, 'M_paint_yellow': PA2, 'M_paint_grey': PA, 'M_paint_white': IV})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def caked(k, x0, x1, y, z0, z1, n=5, h=.07):
    """Salt that has settled on a ledge: low heaps, no two alike."""
    for i in range(n):
        x, w, d = k.r.uniform(x0, x1), k.r.uniform(.14, .34), (z1 - z0) * k.r.uniform(.5, .95); q = h * k.r.uniform(.6, 1.4); x = min(max(x, x0 + w), x1 - w)
        k.lathe(SA, [(w, 0), (w * .8, q * .5), (w * .35, q * .9), (0, q)], (x, y, (z0 + z1) / 2), 'y', 7)
        k.box(SA, (w * 1.5, q * .6, d), (x, y + q * .2, (z0 + z1) / 2), ch=q * .2, hide='b')
def pick(k, at, d, up=(0, 1, 0), s=1.0):
    """A cutting pick: a steel boss and a worn point."""
    with k.at(at, normal=d, up=up): k.lathe(IR, [(.075 * s, -.02), (.07 * s, .09 * s), (.045 * s, .11 * s)], axis='z', n=6); k.lathe(ST, [(.04 * s, .08 * s), (.028 * s, .17 * s), (0, .25 * s)], axis='z', n=5)
GLYPH = {'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'U': [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]], 'M': [[(0, 0), (0, 1), (.3, .4), (.6, 1), (.6, 0)]], 'B': [[(0, 0), (0, 1), (.42, 1), (.56, .86), (.56, .66), (.42, .52), (0, .52)], [(.42, .52), (.6, .36), (.6, .16), (.44, 0), (0, 0)]], 'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]],
         'R': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)], [(.3, .5), (.6, 0)]], 'O': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .82)]], '1': [[(.1, .78), (.32, 1), (.32, 0)]]}
def letters(k, text, h, mat, t=.03, sp=.86, w=.15):
    x = -h * sp * (len(text) - 1) / 2
    for c in text:
        for line in GLYPH.get(c, []):
            P = [(x + (u - .3) * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]):
                with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=.008, hide='k')
        x += h * sp

# ───────────────────────── the chocks: powered roof supports, one beside the other, and nobody gets behind them
def chock(k, i):
    x = -20.141 + 2.5176 * i; w = 2.42; r = k.r; pm = PA2 if i in (3, 8, 14) else PA
    for s in (-1, 1): k.box(IR, (.86, .5, 1.95), (x + s * .74, F + .25, -32.45), ch=.06); k.box(pm, (.8, .34, .5), (x + s * .74, F + .3, -31.45), ch=.09); k.bolts(ST, [], .03)          # pontoons with a toe
    k.box(IR, (.6, .3, .6), (x, F + .3, -32.9), ch=.04); pt.piston(k, (x, F + .34, -32.8), (x, F + .3, -31.3), .1, .55, IR, ST, hose=False)          # the ram that pulls it forward
    for s in (-1, 1):          # two front legs in three stages, leaning
        a, b = V((x + s * .66, F + .55, -32.0)), V((x + s * .6, R - .95, -32.25)); L = (b - a).length
        with k.at(mat=along(a, b)): k.cyl(pm, .3, L * .42, (0, 0, L * .21), 'z', 16, .02); k.cyl(IR, .335, .22, (0, 0, L * .42), 'z', 16, .03); k.cyl(ST, .235, L * .34, (0, 0, L * .59), 'z', 16, 0, hide='ab'); k.cyl(IR, .265, .14, (0, 0, L * .75), 'z', 16, .02); k.cyl(ST, .18, L * .27, (0, 0, L * .87), 'z', 14, 0, hide='ab'); k.lathe(IR, [(.18, L - .16), (.3, L - .1, 1), (.3, L, 1), (0, L)], (0, 0, 0), 'z', 14); k.cyl(IR, .34, .16, (0, 0, .06), 'z', 14, .03)
        pt.piston(k, (x + s * .66, F + 2.4, -32.75), (x + s * .6, R - 2.2, -33.0), .09, .6, IR, ST, hose=False)
    # The shield behind, riveted out of plates, and the links that carry it.
    ys = [F + .6, 2.9, 5.2, 7.5, 9.5]
    for j, (y0, y1) in enumerate(zip(ys, ys[1:])):
        z = -33.28 + .05 * j; k.box(pm if (i + j) % 3 else IR, (w, y1 - y0 - .03, .1), (x, (y0 + y1) / 2, z), ch=.02); k.rivets(ST, [(x + s * (w / 2 - .09), lerp(y0 + .12, y1 - .12, q / 5), z + .05) for s in (-1, 1) for q in range(6)], .032, .02)
    for s in (-1, 1): k.box(IR, (.14, 8.3, .24), (x + s * .98, 5.1, -33.1), ch=.02); k.box(IR, (.12, .16, .7), (x + s * .3, 3.6, -32.95), ch=.02, rot=(24, 0, 0))
    # Canopy: a box beam with a hinged tip that reaches over the shearer.
    k.box(pm, (w, .46, 2.1), (x, R - .3, -32.45), ch=.05); k.box(IR, (w - .3, .2, 1.9), (x, R - .6, -32.45), ch=.03); k.box(pm, (w - .06, .3, 1.15), (x, R - .24, -30.85), ch=.05, warp=lambda p: V((p.x, p.y + (.1 if p.z > -30.6 and p.y < R - .24 else 0), p.z))); k.cyl(ST, .1, w - .1, (x, R - .42, -31.42), 'x', 10, .01); [pt.piston(k, (x + s * .7, R - .78, -32.0), (x + s * .7, R - .42, -30.95), .075, .55, IR, ST, hose=False) for s in (-1, 1)]
    caked(k, x - 1.0, x + 1.0, F + .5, -32.0, -31.6, 2, .05)
    # Valve chest, a lamp the size of a coin, hoses that go from chock to chock.
    k.box(IV if i % 4 == 1 else IR, (.42, .5, .16), (x + .02, 3.0, -32.55), ch=.03); [k.cyl(BR, .035, .1, (x - .13 + .09 * q, 3.12, -32.43), 'z', 8, .008) for q in range(4)]; [k.box(ST, (.02, .2, .03), (x - .13 + .09 * q, 3.24, -32.38), ch=0, rot=(-24 + 16 * (q % 3), 0, 0)) for q in range(4)]
    for q in range(4): y = 4.0 + .1 * q; k.tube(IR2, [(x - 1.26, y, -32.72 + .03 * q), (x - .6, y - .13 - .05 * r.random(), -32.6), (x, y - .2 - .06 * r.random(), -32.58), (x + .6, y - .13, -32.6), (x + 1.26, y, -32.72 + .03 * q)], .034, 5, caps=False)
    [k.tube(IR2, [(x + s * .1, 3.25, -32.52), (x + s * .3, 3.7, -32.35), (x + s * .5, 3.4, -32.1), (x + s * .62, 2.9, -31.72)], .026, 5, caps=False) for s in (-1, 1)]
    with k.at((x, R - .28, -30.26), normal=(0, 0, 1)): k.box(IV, (.34, .2, .02), (0, 0, .01), ch=.004); k.rivets(ST, [(a * .14, b * .07, .02) for a in (-1, 1) for b in (-1, 1)], .012, .01)
def chocks():
    for n, odd in (('chocks_a', 0), ('chocks_b', 1)):
        k = K(100 + odd)
        for i in range(17):
            if i % 2 == odd: chock(k, i)
        put(n, k)

# ───────────────────────── rail, cowl, name
def rail():
    k = K(5); k.box(ST, (42.4, .16, .2), (0, F + .3, -29.0), ch=.03); k.box(IR, (42.4, .22, .5), (0, F + .11, -29.0), ch=.03); k.box(IR, (42.4, .1, 1.3), (0, F + .05, -30.0), ch=.02)
    [k.box(IR, (.1, .16, .16), (-21.1 + .34 * i, F + .46, -29.0), ch=.02, hide='b') for i in range(125)]; k.box(IR, (42.4, .5, .08), (0, F + .3, -30.75), ch=.02); k.tube(IR2, [(-21, F + .62, -30.6), (-7, F + .56, -30.55), (7, F + .6, -30.6), (21, F + .62, -30.6)], .06, 6)
    for i in range(18): caked(k, -21 + 2.35 * i, -19.2 + 2.35 * i, F + .1, -30.5, -29.4, 2, .1)
    # A name board across the middle, under the big lamp: brass letters on works green.
    k.box(PA, (6.6, 1.0, .12), (0, 7.3, -31.36), ch=.03); k.box(BR, (6.7, .06, .16), (0, 7.82, -31.34), ch=.015); k.box(BR, (6.7, .06, .16), (0, 6.78, -31.34), ch=.015); [k.box(IR, (.12, 1.3, .3), (s * 3.0, 7.3, -31.5), ch=.03) for s in (-1, 1)]
    with k.at((0, 7.3, -31.3), normal=(0, 0, 1)): letters(k, 'NUMBER ONE', .62, BR, .05); k.bolts(ST, [(a * 3.15, b * .36, 0) for a in (-1, 1) for b in (-1, 1)], .05, .04)
    for s in (-1, 1): k.tube(IR, [(s * 1.75, 8.35, -31.5), (s * 1.75, 8.35, -31.2)], .05, 6); k.lathe(IR, [(.13, -.02), (.13, .1, 1), (.1, .12)], (s * 1.75, 8.35, -31.2), 'z', 12); k.lathe(LP, [(0, .1), (.095, .09)][::-1], (s * 1.75, 8.35, -31.18), 'z', 12)          # two pilot lamps
    put('rail', k)
def cowl(i):
    n = f'cowl_{i}'; x, y0, _ = J[n]; w = 7.08; k = K(20 + i); z = -28.62; m = 5
    prof = [(-.0, 0), (.08, .25), (.08, 1.55), (-.12, 2.02), (-.62, 2.2), (-1.5, 2.2)]          # a steel apron with a shoulder
    for a, b in zip(prof, prof[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1]); c = V((x, y0 + (a[1] + b[1]) / 2, z + (a[0] + b[0]) / 2)); nrm = V((0, -(b[0] - a[0]), (b[1] - a[1])))
        with k.at(c, normal=nrm, up=(0, b[1] - a[1], b[0] - a[0])):
            for j in range(m): pm = PA2 if (i * 7 + j * 3 + int(L * 10)) % 11 == 0 else PA; k.box(pm, (w / m - .03, L + .01, .06), (-w / 2 + w / m * (j + .5), 0, -.03), ch=.012, g=.1)
            if L > .4: k.rivets(ST, [(-w / 2 + w / m * j + s * .07, (q / 6 - .5) * (L - .14), 0) for j in range(m + 1) for s in (-1, 1) for q in range(7) if abs(-w / 2 + w / m * j + s * .07) < w / 2], .026, .02)
    for j in range(m + 1): xx = x - w / 2 + .06 + (w - .12) * j / m; k.box(IR, (.1, 1.75, .12), (xx, y0 + .98, z + .12), ch=.025); k.box(IR, (.1, .1, .62), (xx, y0 + 2.1, z - .3), ch=.02, rot=(16, 0, 0))
    k.box(IR, (w, .14, .16), (x, y0 + .07, z + .06), ch=.03); k.box(ST, (w, .07, .1), (x, y0 + 1.58, z + .12), ch=.02); [k.tube(ST, [(x + s * 1.7 - .25, y0 + 1.15, z + .1), (x + s * 1.7 - .25, y0 + 1.15, z + .24), (x + s * 1.7 + .25, y0 + 1.15, z + .24), (x + s * 1.7 + .25, y0 + 1.15, z + .1)], .028, 6, fillet=.05) for s in (-1, 1)]
    with k.at((x, y0 + .92, z + .085), normal=(0, 0, 1)): k.lathe(IV, [(.3, 0), (.3, .02, 1), (0, .025)], axis='z', n=22); k.lathe(BR, [(.33, 0), (.33, .03, 1), (.29, .035), (.29, .02)], axis='z', n=22); letters(k, '1', .36, IR, .03)
    caked(k, x - 3.3, x + 3.3, y0 + 2.2, z - 1.3, z - .7, 7, .11); caked(k, x - 3.3, x + 3.3, y0, z + .1, z + .5, 5, .12); put(n, k)

# ───────────────────────── the shearer
def shearer():
    k = K(31); y, z = F, -29.9
    k.box(IR, (3.3, .32, 1.2), (0, y + .5, z), ch=.06); [k.box(IR, (.5, .34, .4), (s * 1.3, y + .28, -29.15), ch=.05) for s in (-1, 1)]; [k.lathe(ST, [(0, -.12), (.26, -.12), (.3, -.06, 1), (.3, .06, 1), (.26, .12), (0, .12)], (s * 1.3, y + .5, -28.98), 'z', 18) for s in (-1, 1)]          # skids and haulage wheels
    for s in (-1, 1):
        k.cyl(PA, .5, 1.05, (s * 1.45, y + 1.2, z - .05), 'x', 22, .05); [k.lathe(IR, [(.5, q - .02), (.56, q - .01, 1), (.56, q + .01, 1), (.5, q + .02)], (s * 1.45, y + 1.2, z - .05), 'x', 22) for q in (-.4, -.28, -.16, -.04, .08, .2, .32)]; k.lathe(BR, [(.3, .52), (.3, .56, 1), (.2, .6), (0, .61)] if s > 0 else [(0, -.61), (.2, -.6), (.3, -.56, 1), (.3, -.52)], (s * 1.45, y + 1.2, z - .05), 'x', 16)
        k.box(IR, (.34, .6, .34), (s * .98, y + 1.95, z), ch=.05); pt.piston(k, (s * 1.2, y + 1.8, -30.3), (s * .55, y + 2.75, -30.2), .08, .55, IR, ST)
    k.box(PA2, (1.6, 1.8, .7), (0, y + 1.25, z - .2), ch=.08); k.lathe(IR, [(.72, -29.85), (.72, -29.6, 1), (.5, -29.5), (.5, -29.4)], (0, 1.6, 0), 'z', 28)
    with k.at((0, 1.6, -29.58), normal=(0, 0, 1)): k.bolts(ST, [(.61 * math.cos(TAU * i / 14), .61 * math.sin(TAU * i / 14), 0) for i in range(14)], .045, .04, washer=False)
    pt.cables(k, [(.5, y + 1.9, -30.4), (1.3, y + 1.6, -30.55), (1.9, y + .6, -30.6)], 4, .035, .07, IR2); caked(k, -1.4, 1.4, y + .66, z - .3, z + .5, 4, .1); put('shearer', k)
    # The drum: a disc with three vanes wound round it, set with picks, and works in the middle that glow when it chokes.
    k = K(32); c = (0, 1.6, 0); k.lathe(IR, [(0, -29.4), (.98, -29.4, .8), (1.0, -29.3, .8), (.94, -29.22), (.62, -29.18), (.6, -28.74, .8), (.5, -28.66, .8), (.46, -28.72)], c, 'z', 40); k.lathe(LP, [(.46, -28.74), (.44, -28.66), (.3, -28.7), (.16, -28.64), (0, -28.62)], c, 'z', 28); k.lathe(LP, [(.605, -29.14), (.63, -29.1), (.63, -28.9), (.605, -28.86)], c, 'z', 36)
    for i in range(6): a = TAU * i / 6; k.box(ST, (.07, .34, .1), (.31 * math.cos(a), 1.6 + .31 * math.sin(a), -28.66), ch=.015, rot=(0, 0, math.degrees(a) + 90))
    for v in range(3):
        n = 16; ins, outs = [], []
        for t in range(n + 1): a = TAU * (v / 3 + .42 * t / n); zz = lerp(-29.26, -28.78, t / n); ins.append((a, .58, zz)); outs.append((a, lerp(1.0, .92, t / n), zz))
        P = lambda q, dz: (q[1] * math.cos(q[0]), 1.6 + q[1] * math.sin(q[0]), q[2] + dz); k.loft(ST, [[P(i_, -.05), P(o, -.05), P(o, .05), P(i_, .05)] for i_, o in zip(ins, outs)], closed=True, capa=True, capb=True)
        for t in range(0, n + 1, 2): a, r, zz = outs[t]; d = V((math.cos(a) - .5 * math.sin(a), math.sin(a) + .5 * math.cos(a), .35)); pick(k, (r * math.cos(a), 1.6 + r * math.sin(a), zz), d, (0, 0, 1), .85)
    for i in range(18): a = TAU * i / 18; pick(k, (.97 * math.cos(a), 1.6 + .97 * math.sin(a), -29.32), (math.cos(a) - .5 * math.sin(a), math.sin(a) + .5 * math.cos(a), -.1), (0, 0, 1), .8)
    put('drum', k)
    # The chute that throws blocks over the cowl.
    k = K(33); x, y, z = J['spout']; pts = [V((0, y - .9, z - .1)), V((0, y, z - .05)), V((0, y + .55, z + .2)), V((0, y + .8, z + .75))]
    rings = []
    for i, p in enumerate(pts): d = (pts[min(i + 1, 3)] - pts[max(i - 1, 0)]).normalized(); u = V((0, -d.z, d.y)); q = [.52, .46, .44, .5][i]; rings.append([tuple(p + V((sx * q, 0, 0)) + u * (sy * q * .85)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    k.loft(PA, rings, closed=True); k.loft(IR2, [r_[::-1] for r_ in [[tuple(V(v) * .985 + V((0, (y + .5) * .015, (z + .3) * .015))) for v in r] for r in rings]], closed=True); [k.tube(IR, [*r_, r_[0]], .05, 5, caps=False) for r_ in rings[1:]]; k.box(SA, (.7, .5, .5), (0, y + .5, z + .25), ch=.12); [k.cyl(ST, .09, .16, (s * .52, y - .1, z), 'x', 12, .01) for s in (-1, 1)]; put('spout', k)

# ───────────────────────── the lamps and the bell
def searchlight(k, c, r, depth, fins=6):
    """A carbide searchlight looking at +Z: drum with fins, bezel, lens, three guard bars, a chimney."""
    x, y, z = c; k.lathe(IR, [(0, -depth), (r * .55, -depth, .8), (r * .8, -depth * .82, .6), (r, -depth * .5, .8), (r, -.06), (r * 1.1, -.05, 1), (r * 1.1, .1, 1), (r * .96, .12, 1), (r * .93, .0)], c, 'z', 32)
    [k.lathe(PA, [(r * .98, zz - .03), (r * 1.12, zz - .02, 1), (r * 1.12, zz + .02, 1), (r * .98, zz + .03)], (x, y, z), 'z', 32) for zz in [-depth * .5 + (depth * .42) * i / (fins - 1) for i in range(fins)]]
    k.lathe(LP, [(r * .93, .0), (r * .85, .035), (r * .5, .075), (0, .09)], c, 'z', 32); [k.box(IR, (r * 1.95, .035, .04), (x, y + q * r * .5, z + .14), ch=.008) for q in (-1, 0, 1)]
    with k.at((x, y, z + .1), normal=(0, 0, 1)): k.bolts(BR, [(r * 1.03 * math.cos(TAU * i / 12), r * 1.03 * math.sin(TAU * i / 12), 0) for i in range(12)], .03, .025, washer=False)
    k.lathe(IR, [(r * .3, r * .9), (r * .3, r * 1.35, .6), (r * .42, r * 1.38, 1), (r * .42, r * 1.46, 1), (0, r * 1.6)], (x, y, z - depth * .35), 'y', 14); k.lathe(BR, [(0, -r * 1.35), (r * .2, -r * 1.33, .8), (r * .26, -r * 1.1), (r * .2, -r * .9)], (x, y, z - depth * .5), 'y', 14)          # chimney, carbide pot
def eyes():
    c = J['crown']; k = K(41); searchlight(k, (c[0], c[1], c[2] + .15), .72, .75, 7); put('crown', k)
    for s in 'lr':
        x, y, z = J[f'lamp_{s}']; k = K(42); searchlight(k, (x, y, z + .1), .4, .5, 5); put(f'lamp_{s}', k); x, y, z = J[f'bracket_{s}']; k = K(43); k.box(IR, (1.3, .5, .3), (x, y + .1, z - .12), ch=.04)
        for q in (-1, 1): k.box(PA, (.09, 1.15, .22), (x + q * .52, 8.1, -30.72), ch=.02); k.box(PA, (.09, .2, .9), (x + q * .52, y + .1, -31.05), ch=.02); k.cyl(BR, .09, .16, (x + q * .5, 8.1, -30.6), 'x', 12, .01)
        pt.cables(k, [(x + .3, y + .3, -31.4), (x + .7, y + .1, -31.1), (x + .6, 7.4, -30.95), (x + .2, 7.5, -30.9)], 3, .028, .06, IR2); put(f'bracket_{s}', k)
    x, y, z = J['bell']; k = K(44); k.lathe(BR, [(0, -.08), (.12, -.1), (.2, -.2), (.25, -.42), (.33, -.6), (.42, -.7, 1), (.4, -.73, 1), (.3, -.62), (.22, -.42), (.1, -.2)], (x, y, z), 'y', 30); k.lathe(BR, [(.24, -.36), (.27, -.38, 1), (.27, -.42, 1), (.25, -.44)], (x, y, z), 'y', 30); k.cyl(IR, .05, .7, (x, y, z), 'x', 10, .01); k.tube(ST, [(x, y - .15, z), (x, y - .62, z)], .025, 6); k.hp(hp.sphere(.085, at=(x, y - .68, z), mat=ST, seg=12, rings=8)); put('bell', k)

# ───────────────────────── the booms
def boom(s):
    x, y, z = J[f'slew_{s}']; k = K(51)
    # Slewing ring, with the works inside: coils that glow when the shells are open.
    k.lathe(IR, [(0, -1.05), (1.12, -1.05, 1), (1.12, -.82, 1), (.8, -.78), (.8, .78), (1.12, .82, 1), (1.12, 1.05, 1), (.5, 1.1), (0, 1.1)][::-1], (x, y, z), 'y', 36); [k.box(ST, (.1, .16, .08), (x + 1.14 * math.cos(TAU * i / 36), y - .93, z + 1.14 * math.sin(TAU * i / 36)), ch=.015, rot=(0, -math.degrees(TAU * i / 36), 0)) for i in range(36)]
    for q in range(5): yy = -.62 + .31 * q; k.lathe(LP, [(.8, yy - .1), (.92, yy - .08), (.95, yy), (.92, yy + .08), (.8, yy + .1)], (x, y, z), 'y', 36)
    [k.box(BR, (.1, 1.5, .1), (x + .93 * math.cos(a), y, z + .93 * math.sin(a)), ch=.02, rot=(0, -math.degrees(a), 0)) for a in [math.radians(d) for d in (5, 60, 120, 175)]]
    with k.at((x, y + 1.08, z), normal=(0, 1, 0), up=(0, 0, -1)): k.bolts(ST, [(.9 * math.cos(TAU * i / 12), .9 * math.sin(TAU * i / 12), 0) for i in range(12)], .05, .04, washer=False); k.lathe(BR, [(.3, 0), (.3, .05, 1), (.12, .12), (0, .13)], axis='z', n=18)
    put(f'slew_{s}', k)
    for c, d in (('a', -1), ('b', 1)):          # shells over the coils
        A = [math.radians(90 - d * a) for a in (1, 14, 28, 42, 56, 70, 80)]; k = K(52); ring = lambda R_, yy: [(x + R_ * math.cos(a), y + yy, z + R_ * math.sin(a)) for a in A]; k.loft(PA, [ring(1.06, .76), ring(1.09, .7), ring(1.09, -.7), ring(1.06, -.76)], closed=False, flipn=d < 0); k.loft(IR, [ring(1.02, .74), ring(1.02, -.74)], closed=False, flipn=d > 0)
        [k.tube(IR, ring(1.09, yy), .04, 5) for yy in (-.72, 0, .72)]; [k.rivets(ST, [], .02)]; [k.cyl(BR, .05, .34, (J[f'scov_{s}_{c}'][0] + d * .27, y + yy, z + .32), 'y', 10, .01) for yy in (-.5, .5)]; put(f'scov_{s}_{c}', k)
    # The arm: a box girder with a jacket, rams and hoses; out of it slide four tubes, each with a collar.
    k = K(53); k.box(PA, (.86, .9, 6.0), (x, y, z + 4.3), ch=.1, warp=lambda p: V((x + (p.x - x) * lerp(1.05, .92, (p.z - z - 1.3) / 6), y + (p.y - y) * lerp(1.1, .9, (p.z - z - 1.3) / 6), p.z))); k.lathe(IR, [(.44, 7.2), (.54, 7.24, 1), (.54, 7.44, 1), (.42, 7.48)], (x, y, z), 'z', 24); k.box(IR, (1.0, .5, .6), (x, y, z + 1.25), ch=.06)
    for q in (-1, 1): k.box(IR, (.06, .2, 5.7), (x + q * .45, y, z + 4.3), ch=.02); [k.box(IR, (.05, .8, .09), (x + q * .45, y, z + 1.9 + .9 * i), ch=.015) for i in range(6)]; k.rivets(ST, [(x + q * .48, y + e * .05, z + 1.7 + .2 * i) for i in range(27) for e in (-1, 1)][::2], .02, .015); pt.piston(k, (x + q * .3, y - .55, z + 1.2), (x + q * .3, y - .5, z + 5.6), .1, .6, IR, ST)
    [k.box(IR, (.9, .07, .1), (x, y + .47, z + 1.9 + 1.1 * i), ch=.02) for i in range(5)]; pt.cables(k, [(x + .2, y + .55, z + .7), (x + .22, y + .62, z + 2.6), (x + .18, y + .56, z + 5.0), (x + .24, y + .5, z + 7.1)], 4, .035, .08, IR2); caked(k, x - .35, x + .35, y + .46, z + 1.6, z + 6.6, 4, .06); put(f'arm_{s}', k)
    for i, r in ((1, .39), (2, .34), (3, .29), (4, .245)): k = K(); k.cyl(ST if i % 2 else IR, r, 7.4, (x, y, z + 3.8), 'z', 20, .02); k.lathe(BR if i == 4 else IR, [(r, 7.32), (r + .05, 7.34, 1), (r + .05, 7.52, 1), (r, 7.54)], (x, y, z), 'z', 20); put(f's{i}_{s}', k)
    # Knuckle: a coil in a fork, the motor of the head, hoses.
    x, y, z = J[f'knuckle_{s}']; k = K(54); [k.lathe(LP, [(.3, q - .07), (.46, q - .06), (.5, q), (.46, q + .06), (.3, q + .07)], (x, y, z), 'x', 28) for q in (-.32, -.11, .11, .32)]; k.cyl(BR, .2, 1.02, (x, y, z), 'x', 16, .03); k.cyl(IR, .3, .9, (x, y, z), 'x', 20, .02); k.box(IR, (.7, .5, .3), (x, y, z - .42), ch=.06)
    k.box(PA, (.62, .66, 1.05), (x, y, z + .95), ch=.09); k.lathe(IR, [(.3, 1.3), (.42, 1.36, 1), (.42, 1.7, 1), (.36, 1.76), (.3, 2.08)], (x, y, z), 'z', 24); [k.box(IR, (.7, .05, .06), (x, y + .34, z + .6 + .16 * i), ch=.012) for i in range(5)]
    with k.at((x, y, z + 1.72), normal=(0, 0, 1)): k.bolts(ST, [(.38 * math.cos(TAU * i / 10), .38 * math.sin(TAU * i / 10), 0) for i in range(10)], .035, .03, washer=False)
    [k.tube(IR2, [(x + q * .25, y + .3, z - .4), (x + q * .5, y + .62, z), (x + q * .36, y + .5, z + .7), (x + q * .25, y + .3, z + .9)], .04, 6, caps=False) for q in (-1, 1)]; put(f'knuckle_{s}', k)
    for c, d in (('a', -1), ('b', 1)):          # clams over it
        px = J[f'kcov_{s}_{c}'][0]; k = K(55); k.lathe(PA, [(.56, 0), (.56, .05, 1), (.4, .11), (0, .13)] if d > 0 else [(0, -.13), (.4, -.11), (.56, -.05, 1), (.56, 0)], (px, y, z), 'x', 24); A = [math.radians(a) for a in range(-140, 141, 20)]
        o = [(y + .57 * math.sin(a), z + .57 * math.cos(a)) for a in A]; L = [[(x + d * e, yy, zz) for yy, zz in o] for e in (.02, .55)]; k.loft(PA, L, closed=False, flipn=d < 0); k.loft(IR, [[(p[0], y + (p[1] - y) * .95, z + (p[2] - z) * .95) for p in r_] for r_ in L], closed=False, flipn=d > 0); k.lathe(BR, [(.16, .1), (.16, .17, 1), (0, .19)] if d > 0 else [(0, -.19), (.16, -.17, 1), (.16, -.1)], (px, y, z), 'x', 14); put(f'kcov_{s}_{c}', k)
    # The head: an egg of steel wound with picks.
    x, y, z = J[f'head_{s}']; k = K(56); prof = [(0, 0), (.36, 0, .6), (.56, .12), (.62, .42), (.56, .78), (.38, 1.04), (.18, 1.16), (0, 1.2)]; k.lathe(IR, prof[::-1], (x, y, z), 'z', 26); egg = [p[:2] for p in prof[2:7]]
    for v in range(3):
        for t in range(12):
            u = t / 11 * (len(egg) - 1); i = min(int(u), len(egg) - 2); r_, h = lerp(egg[i][0], egg[i + 1][0], u - i), lerp(egg[i][1], egg[i + 1][1], u - i); a = TAU * (v / 3 + .9 * t / 12); pick(k, (x + r_ * math.cos(a), y + r_ * math.sin(a), z + h), (math.cos(a) - .55 * math.sin(a), math.sin(a) + .55 * math.cos(a), lerp(-.2, 1.1, t / 11)), (0, 0, 1), .8)
    caked(k, x - .2, x + .2, y + .5, z + .1, z + .4, 1, .05); put(f'head_{s}', k)

# ───────────────────────── the pumps
def pump(i):
    x, y, z = J[f'pump_{i}']; k = K(60 + i); k.box(IR, (2.16, .2, 2.16), (x, y + .1, z), ch=.04)
    for s in (-1, 1): k.box(PA, (.2, .72, 1.9), (x + s * .92, y + .54, z), ch=.05); k.lathe(BR, [(.22, .0), (.22, .1, 1), (.1, .16), (0, .17)] if s > 0 else [(0, -.17), (.1, -.16), (.22, -.1, 1), (.22, 0)], (x + s * 1.0, y + .9, z), 'x', 16); k.box(PA, (1.7, .55, .16), (x, y + .46, z + s * .92), ch=.04); [k.cyl(IR, .15, .8, (x + e * .5, y + .36, z + s * .6), 'x', 12, .02) for e in (-1, 1)]
    for e in (-1, 0, 1): k.cyl(IR, .17, .5, (x + e * .5, y + .55, z + .72), 'z', 14, .02, ); k.cyl(BR, .12, .1, (x + e * .5, y + .55, z + 1.02), 'z', 12, .015)          # three plungers
    [k.tube(IR, [(x + e * .72, y + .3, z - .8), (x + e * .72, y + .12, z - 1.06), (x + e * .3, y + .12, z - 1.06)], .07, 8, fillet=.1) for e in (-1, 1)]
    with k.at((x - .55, y + .46, z + 1.0), normal=(0, 0, 1)): pt.gauge(k, .1)
    [k.rivets(ST, [(x - .8 + .2 * q, y + .66, z + s * 1.0) for q in range(9)], .02, .015) for s in (1,)]; caked(k, x - .9, x + .9, y + .2, z - 1.0, z - .84, 3, .06); put(f'pump_{i}', k)
    x, y, z = J[f'prot_{i}']; k = K(); k.cyl(ST, .1, 1.7, (x, y, z), 'x', 14, .01)          # crankshaft between two flywheels, a glowing winding in the middle
    for q in (-1, 1): k.lathe(IR, [(.2, q * .62 - .06), (.44, q * .62 - .07), (.58, q * .62 - .09, 1), (.58, q * .62 + .09, 1), (.44, q * .62 + .07), (.2, q * .62 + .06)], (x, y, z), 'x', 28); [k.box(IR, (.1, .5, .12), (x + q * .62, y + .28 * math.cos(a), z + .28 * math.sin(a)), ch=.02, rot=(math.degrees(a), 0, 0)) for a in [TAU * j / 5 for j in range(5)]]
    [k.lathe(LP, [(.1, q - .08), (.44, q - .07), (.5, q), (.44, q + .07), (.1, q + .08)], (x, y, z), 'x', 26) for q in (-.36, -.18, 0, .18, .36)]; [k.box(BR, (.96, .06, .06), (x, y + .5 * math.cos(a), z + .5 * math.sin(a)), ch=.012, rot=(math.degrees(a), 0, 0)) for a in [TAU * j / 4 for j in range(4)]]; put(f'prot_{i}', k)
    # The lid: a riveted hood, hinged at the back.
    x, y, z = J[f'pcov_{i}']; k = K(66); zc = z + 1.0; A = [math.radians(a) for a in range(0, 181, 15)]; arc_ = lambda R_, xx: [(xx, 1.22 + R_ * math.sin(a) * .82, zc - R_ * math.cos(a)) for a in A]
    k.loft(PA, [arc_(1.02, x - 1.06), arc_(1.02, x + 1.06)], closed=False); k.loft(IR, [arc_(.97, x + 1.05), arc_(.97, x - 1.05)], closed=False)
    for s in (-1, 1): p = arc_(1.02, x + s * 1.06); k.add(PA, p, [list(range(len(p)))[::s]]); k.add(IR, [(q[0] - s * .02, q[1], q[2]) for q in p], [list(range(len(p)))[::-s]]); k.tube(IR, arc_(1.03, x + s * 1.04), .04, 6)
    k.tube(IR, arc_(1.04, x), .035, 6); [k.rivets(ST, [], .02)]; [k.box(IR, (.24, .12, .16), (x + s * .7, 1.3, z - .04), ch=.03) for s in (-1, 1)]; k.tube(ST, [(x - .3, 1.42, zc + 1.0), (x - .3, 1.42, zc + 1.12), (x + .3, 1.42, zc + 1.12), (x + .3, 1.42, zc + 1.0)], .03, 6, fillet=.06); k.lathe(IR, [(.2, 1.98), (.2, 2.12, .8), (.28, 2.14, 1), (.28, 2.2, 1), (0, 2.26)], (x + .5, 0, zc), 'y', 14)
    with k.at((x, 1.62, zc + .9), normal=(0, .45, .9)): k.box(IV, (.5, .3, .02), (0, 0, .03), ch=.005); letters(k, '1' * i, .2, IR, .045, .5)
    caked(k, x - .8, x + .8, 2.03, zc - .3, zc + .3, 4, .07); put(f'pcov_{i}', k)

# ───────────────────────── blocks of cut salt
def block(i):
    n = f'block_{i}'; c = J[n]; k = K(80 + i); r = random.Random(900 + i); S = .65; g = 6; idx = {}; P = []; f = {SA: [], SA2: []}
    def vert(a, b, d):
        key = (a, b, d)
        if key not in idx: q = V((a / g * 2 - 1, b / g * 2 - 1, d / g * 2 - 1)); m = max(0, sum(abs(e) > .9 for e in q) - 1); w = .05 * r.uniform(-1, 1); idx[key] = len(P); P.append(tuple(V(c) + q * S * (1 - .07 * m * r.uniform(.4, 1.6)) + q * w))
        return idx[key]
    for ax in range(3):
        for sd in (0, g):
            for u in range(g):
                for v in range(g):
                    q = []
                    for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)): t = [0, 0, 0]; t[ax] = sd; t[(ax + 1) % 3] = u + du; t[(ax + 2) % 3] = v + dv; q.append(vert(*t))
                    band = {0: u, 1: None, 2: v}[ax]; m = SA2 if band is not None and band in (1 + i % 2, 4) else SA; f[m].append(q if sd else q[::-1])
    for m, fs in f.items(): k.add(m, P, fs)
    put(n, k)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'numberone/numberone.glb'
chocks(); rail(); [cowl(i) for i in range(1, 7)]; shearer(); eyes(); boom('l'); boom('r'); [pump(i) for i in (1, 2, 3)]; [block(i) for i in range(1, 9)]
total = sum(COUNT.values()); print('[numberone]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[numberone] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
