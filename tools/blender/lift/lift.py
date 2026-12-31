"""The Lift: the main magnet of a salvage ship. A round yellow pot five metres across, its winding showing between the ribs, a chequered face with one pole in the middle; a cab on a turntable with one lamp and no window; four legs it has never needed; a cage with the eyes of four falls. Round it the forward half of a small steamer, the PROVIDENT, in six plates. Over it a crab on a travelling bridge; beside it an anchor on nine lengths of chain and fourteen things it has picked up.
Joints and pivots come from src/lift/rig.json (its own frame: y 0 is the face, y its axis, its front and the stem of the steamer to +z; bridge, chain and junk stand where the rig has them at rest).
   tools/blender/run.sh tools/blender/lift/lift.py [--fast] [--out file.glb] [--preview file.png --cam x,y,z --at x,y,z --hide wreck,...]     (--fast: no occlusion bake)
The glow tells its parts apart by where they are at rest (src/lift/materials.js): move one and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/lift/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
YE, BL, CR, RO, HU, BO, IR, RU, CH, BR, JU, JO, GL = 'M_lf_pot', 'M_lf_pot*', 'M_lf_cab', 'M_lf_cab*', 'M_lf_hull', 'M_lf_hull*', 'M_lf_iron', 'M_lf_iron*', 'M_lf_chain', 'M_lf_chain*', 'M_lf_junk', 'M_lf_junk*', 'M_lf_glow'
hp.reset(212)
for n_, c in {YE: (.75, .4, .02), CR: (.75, .66, .45), HU: (.03, .04, .045), IR: (.1, .11, .12), CH: (.4, .38, .35), JU: (.15, .2, .17), GL: (.2, .1, 1)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'world': None}; COUNT = {}

class K(Kit):
    """One mesh per joint: no separate detail nodes."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': IR, 'M_steel_clean': CH, 'M_steel': CH, 'M_steel_dark': IR, 'M_paint_yellow': YE, 'M_paint_grey': IR, 'M_paint_red': RO, 'M_brass': BR, 'M_walkway': IR})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def rad(a): return math.radians(a)
def pol(a, r, y): return (r * math.sin(rad(a)), y, r * math.cos(rad(a)))
def out(a): return (math.sin(rad(a)), 0, math.cos(rad(a)))
def tan(a): return V((math.cos(rad(a)), 0, -math.sin(rad(a))))
def ring(k, mat, prof, n=64, c=(0, 0, 0)): k.lathe(mat, prof + [prof[0]], c, n=n)
def dome(k, mat, p, n, r, h=None, seg=6):
    """A rivet of some size, anywhere: on a surface that faces n."""
    with k.at(p, normal=n, up=(0, 1, 0) if abs(V(n).normalized().y) < .9 else (0, 0, 1)): k.lathe(mat, [(r, 0), (r * .8, (h or r * .6) * .7), (0, h or r * .6)], axis='z', n=seg)

# ───────────────────────── the pot
def pot():
    k = K(1); R = 2.5
    # The face: an outer pole shoe, the chequer sunk a little in it, a collar round the hole of the pole.
    ring(k, CH, [(2.16, .0), (2.42, -.02), (2.5, .06), (2.5, .3), (2.16, .3)], 72); ring(k, IR, [(.8, .02), (1.02, -.03), (1.06, .05), (1.06, .3), (.8, .3)], 40)
    def cell(x, z, s, m):
        """A square of the chequer, cut to the ring it lies in."""
        P = []
        for i in range(4):
            a, b = [(-1, -1), (-1, 1), (1, 1), (1, -1)][i], [(-1, 1), (1, 1), (1, -1), (-1, -1)][i]
            for j in range(4): t = j / 4; p = [x + (a[0] + (b[0] - a[0]) * t) * s / 2, z + (a[1] + (b[1] - a[1]) * t) * s / 2]; r = math.hypot(*p) or 1e-6; q = min(2.17, max(1.04, r)); P.append((p[0] * q / r, .06, p[1] * q / r))
        A = sum(P[i][0] * P[(i + 1) % 16][2] - P[(i + 1) % 16][0] * P[i][2] for i in range(16)) / 2
        if abs(A) < .012: return
        k.add(m, P, [list(range(16)) if A > 0 else list(range(15, -1, -1))])
    s = .48
    for i in range(-5, 6):
        for j in range(-5, 6):
            x, z = i * s, j * s
            if math.hypot(max(0, abs(x) - s / 2), max(0, abs(z) - s / 2)) > 2.16 or math.hypot(abs(x) + s / 2, abs(z) + s / 2) < 1.05: continue
            cell(x, z, s, YE if (i + j) % 2 else BL)
    [dome(k, IR, pol(a * 15 + 7.5, 2.31, .0), (0, -1, 0), .06) for a in range(24)]
    # The side: a shoe below, the winding in turns, and a housing over it; between them ribs, one at every seam of the coat and two in each bay.
    ring(k, YE, [(2.3, .26), (2.5, .26), (2.56, .32), (2.56, .46), (2.5, .5), (2.3, .5)], 72); ring(k, YE, [(2.3, 1.5), (2.52, 1.5), (2.58, 1.56), (2.58, 1.95), (2.46, 2.1), (1.9, 2.16), (1.9, 1.9)], 72)
    for j in range(7): y = .565 + j * .145; k.tube(GL, [pol(a, 2.37, y) for a in range(0, 360, 6)], .066, 6, closed=True)
    k.lathe(IR, [(2.3, .4), (2.3, 1.6)], n=48)
    for a in range(0, 360, 20):
        b = a % 60 == 0
        with k.at(pol(a, 2.42, 1.0), normal=out(a)): k.box(YE if not b else IR, (.12 if not b else .2, 1.1, .2 if not b else .3), (0, 0, .02), ch=.02)
    # Chevrons round the housing.
    for a in range(0, 360, 12):
        T = tan(a); q = V(pol(a, 2.592, 0)); k.add(BL, [q + T * x + V((0, y, 0)) for x, y in ((-.13, 1.6), (.13, 1.6), (.26, 1.92), (.0, 1.92))], [[0, 1, 2, 3]])
    [dome(k, IR, pol(a, 2.2, 2.13), (0, 1, 0), .07) for a in range(0, 360, 15)]
    # Hips: a bracket for every leg.
    for a in (45, 135, 225, 315):
        for q in (-.24, .24): p = V(pol(a, 2.3, 1.6)) + tan(a) * q; k.box(IR, (.1, .6, .7), p, ch=.03, rot=(0, a, 0))
        k.cyl(CH, .13, .7, (0, 0, 0), 'x', 14, .02) if False else None
    # A terminal box, and its cables up to the cage.
    for a in (90, 270):
        with k.at(pol(a, 2.5, 1.75), normal=out(a)): k.box(IR, (.6, .34, .26), (0, 0, .1), ch=.03); [k.cyl(BR, .05, .12, (x, .2, .12), 'y', 8, .01) for x in (-.18, 0, .18)]
        for x in (-.18, 0, .18): p = V(pol(a, 2.62, 1.98)) + tan(a) * x; k.tube(IR, [p, p + V((0, .35, 0)), V(pol(a, 1.9, 2.7)) + tan(a) * x * .7, V(pol(a, 1.55, 5.2)) + tan(a) * x * .5], .035, 6, fillet=.25)
    k.cyl(IR, 1.5, .14, (0, 2.2, 0), 'y', 40, .02); [k.box(CH, (.12, .1, .1), pol(a, 1.5, 2.2), ch=.01, rot=(0, a, 0)) for a in range(0, 360, 10)]; put('pot', k)
    # The pole.
    k = K(2); k.lathe(GL, [(0, -.2), (.5, -.2), (.68, -.12), (.72, .05), (.72, .42), (.5, .5), (0, .5)], n=36); ring(k, CH, [(.6, -.24), (.76, -.2), (.8, -.1), (.8, .02), (.7, .02)], 36); [k.box(CH, (.1, .5, .08), pol(a, .74, .24), ch=.01, rot=(0, a, 0)) for a in range(0, 360, 45)]; put('core', k)

# ───────────────────────── the cab: cream, riveted, one lamp, no window
def cab():
    k = K(3); k.cyl(IR, 1.4, .12, (0, 2.36, 0), 'y', 36, .02); w, h, d = 1.95, 2.05, 2.1; y0 = 2.44; Y = y0 + h / 2
    k.box(CR, (w, h, d), (0, Y, 0), ch=.07); k.box(RO, (w + .06, .3, d + .06), (0, y0 + .15, 0), ch=.03)
    k.box(CR, (w + .34, .12, d + .44), (0, y0 + h + .05, .06), ch=.04); k.box(RO, (w + .1, .07, d + .1), (0, y0 + h - .06, 0), ch=.02)
    for s in (-1, 1):
        for x in (-.62, 0, .62):       # strips over the seams, with their rivets
            for face, n in (((x, Y, s * d / 2), (0, 0, s)), ((s * w / 2, Y, x), (s, 0, 0))):
                with k.at(face, normal=n): k.box(CR, (.12, h - .1, .03), (0, 0, .01), ch=.008, hide='k'); k.rivets(CR, [(q, -h / 2 + .4 + j * .16, .025) for j in range(10) for q in (-.035, .035)], .018, .014)
    # Where a window would be, a plate over it, bolted; and the helpful board under it.
    with k.at((0, y0 + 1.56, d / 2), normal=(0, 0, 1)):
        k.slab(CR, 1.12, .52, .06, ch=.015); k.bolts(IR, [(x, y, .06) for x in (-.48, -.16, .16, .48) for y in (-.19, .19)], .028, .024)
    with k.at((0, y0 + 1.02, d / 2), normal=(0, 0, 1)): k.slab(BL, 1.6, .3, .04, ch=.01); text(k, 'SAFE WITH US', .18, CR, .125, .045)
    # The door, round the back, with a wheel; a rail and a ladder of three rungs.
    with k.at((0, y0 + .98, -d / 2), normal=(0, 0, -1)): k.slab(RO, .8, 1.62, .07, ch=.02); k.tube(BR, [(.15 * math.cos(q), .15 * math.sin(q), .16) for q in [TAU * j / 16 for j in range(16)]], .02, 6, closed=True); [k.tube(BR, [(0, 0, .16), (.15 * math.cos(q), .15 * math.sin(q), .16)], .014, 5) for q in (0, 2.1, 4.2)]; k.cyl(BR, .03, .16, (0, 0, .1), 'z', 8); [k.box(IR, (.16, .1, .06), (-.4, y, .06), ch=.015) for y in (-.55, .55)]
    for s in (-1, 1): k.tube(BR, [(s * 1.0, y0 + 1.5, -.8), (s * 1.09, y0 + 1.5, -.8), (s * 1.09, y0 + 1.5, .8), (s * 1.0, y0 + 1.5, .8)], .022, 6, fillet=.05)
    # The lamp, on the roof over the front.
    c = (0, y0 + h + .46, 1.0); k.lathe(BR, [(.06, -.32), (.2, -.26), (.27, -.1), (.29, .12), (.31, .14), (.31, .18), (.26, .18)], c, 'z', 24); k.lathe(GL, [(.26, .12), (.2, .17), (.1, .2), (0, .205)], c, 'z', 24); k.box(IR, (.1, .3, .1), (0, y0 + h + .2, .98), ch=.02); [k.tube(BR, [(x, c[1] - .27, c[2] + .2), (x, c[1], c[2] + .25), (x, c[1] + .27, c[2] + .2)], .012, 5) for x in (-.12, 0, .12)]
    # The whistle: three pipes and a string.
    for j, (x, l) in enumerate(((.55, .62), (.7, .5), (.85, .4))): k.cyl(BR, .06, l, (x, y0 + h + .1 + l / 2, -.35), 'y', 12, .012); k.cyl(BR, .072, .03, (x, y0 + h + .1 + l * .45, -.35), 'y', 12, .004)
    k.lathe(CR, [(.12, 0), (.12, .3), (.2, .46), (.26, .52)], (-.65, y0 + h + .1, -.4), 'y', 16)
    # What it throws rivets with: a fan of five barrels out of the front of the turntable.
    k.box(IR, (1.3, .34, .5), (0, y0 + .5, d / 2 + .12), ch=.05); k.box(CH, (.5, .4, .5), (0, y0 + .56, d / 2 + .1), ch=.05)
    for j in range(-2, 3): a = rad(j * 9); k.tube(CH, [(j * .22, y0 + .52, d / 2 + .3), (j * .22 + math.sin(a) * .85, y0 + .52, d / 2 + .3 + math.cos(a) * .75)], .06, 10); k.cyl(BR, .085, .1, (j * .22 + math.sin(a) * .85, y0 + .52, d / 2 + .3 + math.cos(a) * .75), 'z', 12, .01)
    put('cab', k)
GLYPH = {'P': [[(0, 0), (0, 1), (.42, 1), (.58, .86), (.58, .62), (.42, .48), (0, .48)]], 'R': [[(0, 0), (0, 1), (.42, 1), (.58, .86), (.58, .62), (.42, .48), (0, .48)], [(.3, .48), (.6, 0)]], 'O': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .82)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]], 'I': [[(.3, 0), (.3, 1)]], 'D': [[(0, 0), (0, 1), (.36, 1), (.6, .76), (.6, .24), (.36, 0), (0, 0)]], 'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.44, .52)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'S': [[(.58, .84), (.44, 1), (.14, 1), (0, .86), (0, .66), (.14, .54), (.46, .48), (.6, .34), (.6, .14), (.46, 0), (.14, 0), (0, .16)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .36), (.48, .36)]], 'F': [[(0, 0), (0, 1), (.56, 1)], [(0, .52), (.44, .52)]], 'W': [[(0, 1), (.14, 0), (.3, .7), (.46, 0), (.6, 1)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]], 'U': [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]]}
def strokes(k, c, h, mat, w=.17, t=.03):
    for line in GLYPH.get(c, []):
        P = [((u - .3) * h, (v - .5) * h) for u, v in line]
        for (ax, ay), (bx, by) in zip(P, P[1:]):
            with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=0, hide='k')
def text(k, words, h, mat, step, z=0.0):
    for n, c in enumerate(words):
        with k.at(((n - (len(words) - 1) / 2) * step, 0, z)): strokes(k, c, h, mat, .19, .02)
def block():
    """The cage over the cab, and the eyes of the falls."""
    k = K(4)
    for a in (45, 135, 225, 315):
        pt.bar(k, YE, pol(a, 1.98, 2.1), pol(a, 1.62, 5.45), .16, .16, .02); k.box(IR, (.36, .1, .36), pol(a, 1.98, 2.2), ch=.02, rot=(0, a, 0)); pt.bar(k, YE, pol(a, 1.68, 5.42), pol(a, .5, 5.52), .16, .22, .02)
        with k.at(pol(a, .9, 5.72), rot=(0, a, 0)): [k.box(IR, (.05, .46, .36), (x, -.05, 0), ch=.02) for x in (-.13, .13)]; k.cyl(CH, .2, .16, (0, 0, 0), 'x', 18, .02); k.cyl(BR, .05, .4, (0, 0, 0), 'x', 10, .01)
    ring(k, YE, [(1.5, 5.36), (1.74, 5.36), (1.74, 5.5), (1.5, 5.5)], 36); k.cyl(IR, .5, .26, (0, 5.5, 0), 'y', 24, .03); [pt.bar(k, IR, pol(a, 1.86, 3.3), pol(a + 90, 1.86, 3.3), .06, .06) for a in (45, 135, 225, 315) if a not in (315,)]; put('block', k)

# ───────────────────────── the PROVIDENT, forward half
TOP, LOW, WL = 4.5, -.9, .55
def hull(a, y):
    """Where her side is, all the way round: a stem at 0 degrees, a square end at the back. a in degrees, y in the frame."""
    a = (a + 180) % 360 - 180; s, q = (1 if a >= 0 else -1), abs(a); v = (y - LOW) / (TOP - LOW); f = .86 + .14 * max(0, v) ** .7; zs = 5.7 + 1.25 * v + .25 * v * v
    if q < 60: t = q / 60; e = V((3.9 * math.sin(rad(60)) * f, 0, 3.9 * .5)); c = V((2.5 * f - .5 * (1 - v), 0, 4.2)); p = V((0, 0, zs)) * (1 - t) ** 2 + c * 2 * t * (1 - t) + e * t * t
    else: p = V((3.9 * math.sin(rad(q)) * f, 0, 3.9 * math.cos(rad(q)))); p.z *= 1.0 if q < 100 else lerp(1, .94, min(1, (q - 100) / 60))
    return V((s * p.x, y, p.z))
def norm(a, y): u = hull(a + .8, y) - hull(a - .8, y); v = hull(a, y + .05) - hull(a, y - .05); return v.cross(u).normalized() * (1 if v.cross(u).dot(V(out(a))) > 0 else -1)
def plate(i):
    n = i - 1; a0, a1 = n * 60, n * 60 + 60; r = random.Random(300 + i); k = K(20 + i); NU, NV = 14, 14; bow = i in (1, 6)
    # Torn edges: where the seams of the shell let go, they let go along the rivets, more or less.
    ja = [r.uniform(-2.2, .8) for _ in range(NV + 1)]; jb = [r.uniform(-.8, 2.2) for _ in range(NV + 1)]
    if i == 1: ja = [0] * (NV + 1)
    if i == 6: jb = [0] * (NV + 1)
    low = [LOW + (r.uniform(-.1, .45) if j % 2 else r.uniform(.0, .2)) + (0 if bow else .25) for j in range(NU + 1)]; high = [TOP + (0 if bow else r.uniform(-.9, .1) if i in (3, 4) else r.uniform(-.35, .1)) for _ in range(NU + 1)]
    def A(u, v): j = v * NV; m = min(NV - 1, int(j)); t = j - m; return a0 + lerp(ja[m], ja[m + 1], t) + (a1 - a0 + lerp(jb[m], jb[m + 1], t) - lerp(ja[m], ja[m + 1], t)) * u
    def yy(u, v): j = u * NU; m = min(NU - 1, int(j)); t = j - m; return lerp(lerp(low[m], low[m + 1], t), lerp(high[m], high[m + 1], t), v)
    vs = [j / NV for j in range(NV + 1)]; G = [[(A(p / NU, v), yy(p / NU, v)) for p in range(NU + 1)] for v in vs]; O = [[hull(*q) for q in row] for row in G]; I = [[hull(*q) - norm(*q) * .07 for q in row] for row in G]; w = NU + 1; q = lambda c, d: d * w + c
    F = {HU: [], BO: []}
    for d in range(NV):
        for c in range(NU): F[BO if (G[d][c][1] + G[d + 1][c][1]) / 2 < WL else HU].append([q(c, d), q(c + 1, d), q(c + 1, d + 1), q(c, d + 1)])
    # Outside is where the normal says: find out once which way round that is.
    p, b, c = O[4][4], O[4][5], O[5][5]; keep = (b - p).cross(c - b).dot(norm(*G[4][4])) > 0
    for m, f in F.items(): k.add(m, [x for row in O for x in row], [z if keep else z[::-1] for z in f])
    k.add(RU, [x for row in I for x in row], [z[::-1] if keep else z for f in F.values() for z in f])
    rim = [q(c, 0) for c in range(NU + 1)] + [q(NU, d) for d in range(1, NV + 1)] + [q(c, NV) for c in range(NU - 1, -1, -1)] + [q(0, d) for d in range(NV - 1, 0, -1)]; flat = [x for row in O for x in row] + [x for row in I for x in row]; off = w * (NV + 1); L = len(rim); k.add(HU, flat, [([rim[e], off + rim[e], off + rim[(e + 1) % L], rim[(e + 1) % L]] if keep else [rim[e], rim[(e + 1) % L], off + rim[(e + 1) % L], off + rim[e]]) for e in range(L)], [1.0] * L)
    # Lapped strakes: a rib of plate along every seam, and rivets either side of it.
    for y in (-.2, WL, 1.45, 2.4, 3.35):
        P = [a0 + 2.5 + j * 55 / 9 for j in range(10)]; m = BO if y < WL else HU; k.loft(m, [[hull(a, y - .09) + norm(a, y) * .0, hull(a, y - .09) + norm(a, y) * .035, hull(a, y + .07) + norm(a, y) * .035, hull(a, y + .09)] for a in P], False, flipn=False); k.loft(m, [[hull(a, y - .09) + norm(a, y) * .0, hull(a, y - .09) + norm(a, y) * .035, hull(a, y + .07) + norm(a, y) * .035, hull(a, y + .09)] for a in P], False, flipn=True)
        for j in range(26):
            a = a0 + 3 + j * 54 / 25; [dome(k, m, hull(a, y + h) + norm(a, y) * (.03 if h == 0 else 0), norm(a, y), .032, .02, 4) for h in (0, .17)]
    for a in (a0 + 15, a0 + 45):
        for j in range(22): y = -.5 + j * .21; dome(k, BO if y < WL else HU, hull(a, y), norm(a, y), .03, .018, 4)
    # Frames inside, and stringers: the iron one sees when it hangs open.
    for a in [a0 + 6 + j * 12 for j in range(5)]:
        t = r.uniform(.2, .6); k.tube(RU, [hull(a, lerp(LOW + t, TOP - .1, j / 8)) - norm(a, 1.5) * .17 for j in range(9)], .06, 5)
    for y in (.4, 2.2, 3.8): k.tube(RU, [hull(a0 + 3 + j * 9, y) - norm(a0 + 3 + j * 9, y) * .2 for j in range(7)], .05, 5)
    # Bulwark and rubbing strake: cream, and a rail that has seen better days.
    if i not in (3, 4):
        P = [a0 + (1.5 if i != 1 else .0) + j * (57 if not bow else 58) / 12 for j in range(13)]
        if i == 6: P = [a0 + 2 + j * 58 / 12 for j in range(13)]
        for y, h, o, m in ((3.72, .2, .11, CR), (TOP - .06, .14, .09, CR)): sec = lambda a: [hull(a, y) - norm(a, y) * .1, hull(a, y) + norm(a, y) * o, hull(a, y + h) + norm(a, y) * o, hull(a, y + h) - norm(a, y) * .1]; rings = [sec(a) for a in P]; solid(k, m, rings)
    # Scuttles: brass, and nobody has cleaned them.
    for a, y in {1: [(44, 2.85)], 2: [(76, 2.85), (104, 2.85)], 3: [(138, 2.7)], 4: [(222, 2.7)], 5: [(256, 2.85), (284, 2.85)], 6: [(316, 2.85)]}[i]:
        with k.at(hull(a, y), normal=norm(a, y)): k.lathe(BR, [(.27, 0), (.27, .05, 1), (.2, .07), (.18, .03)], axis='z', n=20); k.cyl(BL, .19, .02, (0, 0, .02), 'z', 20, 0); [dome(k, BR, (.235 * math.cos(z), .235 * math.sin(z), .05), (0, 0, 1), .025, .02, 5) for z in [TAU * j / 6 for j in range(6)]]
    # Weed and barnacles below the waterline.
    for _ in range(26): a, y = r.uniform(a0 + 3, a1 - 3), r.uniform(-.6, .45); s = r.uniform(.03, .08); dome(k, CR, hull(a, y), norm(a, y), s, s * .8, 5)
    if bow:
        # Her name, on either bow, and an anchor of her own up in the hawse.
        S = 1 if i == 1 else -1; word = 'PROVIDENT'
        for c, g in enumerate(word): t = (c + .5) / 9; a = lerp(9, 40, t) if S > 0 else lerp(351 - 31, 351, t); a = a if S < 0 else lerp(9, 40, 1 - t); a = a  # left to right as one stands before it
        for c, g in enumerate(word):
            t = (c + .5) / 9; a = lerp(40, 10, t) if False else (lerp(10, 40, 1 - t) if S > 0 else lerp(350, 320, t)); a = (lerp(10, 40, t) if S > 0 else lerp(320, 350, t)); y = 3.12
            with k.at(hull(a, y) + norm(a, y) * .01, normal=norm(a, y)): strokes(k, g, .5, CR, .17, .03)
        a = 14 * S
        with k.at(hull(a, 1.95), normal=norm(a, 1.95)): k.lathe(IR, [(.2, 0), (.34, .02), (.36, .1), (.26, .16), (.2, .1), (.18, .0)], axis='z', n=20); k.tube(CH, [(0, .0, .02), (0, -.1, .22), (0, -1.0, .24)], .075, 8, fillet=.1); k.box(CH, (.9, .24, .2), (0, -1.0, .22), ch=.05); [k.prism(CH, [(-.1, -.12), (.16, 0), (.05, .6), (-.05, .66), (-.12, .4)] if s > 0 else [(.1, -.12), (-.16, 0), (-.05, .6), (.05, .66), (.12, .4)], .12, .26, ch=.03) if False else k.box(CH, (.16, .62, .12), (s * .42, -.72, .24), ch=.04, rot=(0, 0, s * -9)) for s in (-1, 1)]
        if S > 0: k.tube(IR, [V((0, y, 0)) + V((0, 0, hull(0, y).z + .02)) for y in [lerp(LOW + .1, TOP + .25, j / 10) for j in range(11)]], .1, 8)          # the stem bar
        # A piece of foredeck with a bitt on it.
        P = [hull(a_ * S, 4.1) - norm(a_ * S, 4.1) * .1 for a_ in (3, 14, 26, 38, 50)]; I_ = [V((p.x * .35 + S * .02, 4.1, min(p.z, 4.9) - .1 * j)) for j, p in enumerate(P)]; poly = P + I_[::-1]; nrm = 1 if sum(poly[e].x * poly[(e + 1) % 10].z - poly[(e + 1) % 10].x * poly[e].z for e in range(10)) < 0 else -1; f = list(range(10)) if nrm > 0 else list(range(9, -1, -1)); k.add(RU, poly, [f]); k.add(RO, [p - V((0, .08, 0)) for p in poly], [f[::-1]])
        for x in (-.16, .16): p = V((S * 1.0, 4.1, 4.2 + x * 2)); k.lathe(IR, [(.13, 0), (.13, .42), (.19, .46), (.19, .54), (0, .58)], p, 'y', 12)
        k.box(IR, (.5, .06, 1.0), (S * 1.0, 4.13, 4.2), ch=.01)
    if i == 6: k.tube(CR, [(-1.0, 4.0, 3.2), (-1.02, 5.2, 3.15), (-1.12, 6.3, 3.05)], lambda t: lerp(.14, .11, t), 10); k.cyl(BR, .16, .1, (-1.02, 5.2, 3.15), 'y', 12, .02); k.tube(IR, [(-1.12, 6.3, 3.05), (-1.3, 6.42, 2.8), (-1.25, 6.2, 2.4)], .03, 5)
    if i == 5: # the corner of a deckhouse
        k.box(CR, (.09, 1.5, 1.7), (-2.75, 4.6, .3), ch=.02, rot=(0, 0, 4)); k.box(CR, (1.0, 1.3, .09), (-2.25, 4.5, 1.1), ch=.02); k.box(RO, (1.3, .1, 2.0), (-2.3, 5.38, .3), ch=.03, rot=(0, 0, 6)); k.slab(BL, .5, .5, .02, 0, 0, 0) if False else k.box(BL, (.03, .5, .6), (-2.82, 4.75, .3), ch=.01, rot=(0, 0, 4)); k.tube(BR, [(-2.86, 4.48, 0), (-2.86, 5.02, 0), (-2.86, 5.02, .62), (-2.86, 4.48, .62)], .03, 5, closed=True)
    if i == 2: # a lifebuoy on its rack, and a ventilator
        with k.at(hull(84, 2.05), normal=norm(84, 2.05)): k.tube(CR, [(.36 * math.cos(z), .36 * math.sin(z), .1) for z in [TAU * j / 20 for j in range(20)]], .09, 8, closed=True); [k.tube(RO, [(.36 * math.cos(z + e), .36 * math.sin(z + e), .1) for e in (-.2, 0, .2)], .097, 8) for z in (.8, 2.36, 3.93, 5.5)]
        k.lathe(CR, [(.18, 0), (.18, .8)], (2.4, 4.1, .4), 'y', 14); k.tube(CR, [(2.4, 4.85, .4), (2.4, 5.15, .4), (2.4, 5.3, .75)], .22, 12, fillet=.2); k.box(RU, (.9, .06, 1.4), (2.7, 4.1, .4), ch=.01)
    if i == 4: # the funnel, on its side
        with k.at((-1.5, 4.3, -2.3), rot=(-14, 20, 16)): k.lathe(BL, [(.62, 0), (.62, .5)], n=22); k.lathe(CR, [(.62, .5), (.62, 1.1)], n=22); k.lathe(BL, [(.62, 1.1), (.62, 1.45), (.68, 1.48), (.68, 1.56), (.56, 1.56), (.56, .1)], n=22)
    if i == 3: [k.tube(RU, [(x, 3.6, -3.4), (x + .1, 4.6, -3.2), (x - .15 + .3 * j, 5.1 + .2 * j, -2.7 - .2 * j)], .045, 5, fillet=.2) for j, x in enumerate((.6, 1.2, 1.9))]
    put(f'wreck_{i}', k)
def solid(k, mat, rings, wear=None, g=0.0):
    """A closed skin over loops of points, turned the right way out by its own volume."""
    n = len(rings[0]); c = sum((V(p) for r in rings for p in r), V((0, 0, 0))) / (n * len(rings)); vol = 0
    for j in range(len(rings) - 1):
        for i in range(n): q = [V(rings[j][i]) - c, V(rings[j][(i + 1) % n]) - c, V(rings[j + 1][(i + 1) % n]) - c, V(rings[j + 1][i]) - c]; vol += q[0].dot(q[1].cross(q[2])) + q[0].dot(q[2].cross(q[3]))
    k.loft(mat, rings, True, True, True, g, wear, flipn=vol < 0)

# ───────────────────────── legs
def leg(i):
    a = 45 + (i - 1) * 90; h, kn, an = V(J[f'leg_{i}']), V(J[f'shin_{i}']), V(J[f'foot_{i}']); T = tan(a); k = K(60 + i)
    def web(k, p, q, w0, w1, d0, d1, m):
        """A plate girder that tapers: two cheeks and a box between."""
        for s in (-1, 1): z = (q - p).normalized(); u = z.cross(T); rings = [[p + T * s * .2 + u * d0, p + T * s * .27 + u * d0, p + T * s * .27 - u * d0, p + T * s * .2 - u * d0], [q + T * s * .2 + u * d1, q + T * s * .27 + u * d1, q + T * s * .27 - u * d1, q + T * s * .2 - u * d1]]; solid(k, m, rings, wear=lambda i_, j: .22)
        pt.bar(k, IR, p, q, w0, w1, .02, up=T)
    web(k, h, kn, .3, .22, .24, .3, YE); put_cyl(k, CH, h, T, .2, .72); put_cyl(k, IR, kn, T, .33, .5); put_cyl(k, BR, kn, T, .12, .66)
    m = (h + kn) / 2; [dome(k, IR, h.lerp(kn, t) + T * s * .275, T * s, .04) for t in (.2, .35, .5, .65, .8) for s in (-1, 1)]
    # A ram over it, and a hose.
    up = V((0, 1, 0)); k.tube(IR, [h + up * .5 + V(out(a)) * -.05, m + up * .42], .11, 10); k.tube(CH, [m + up * .42, kn + up * .34], .06, 10); k.tube(IR, [h + T * .33 + up * .1, m + T * .36 + up * .05, kn + T * .36 + up * .1], .03, 6, fillet=.2); put(f'leg_{i}', k)
    k = K(70 + i); web(k, kn, an, .22, .26, .26, .17, YE); put_cyl(k, CH, an, T, .16, .62)
    for t in (.25, .5, .75):
        p = kn.lerp(an, t)
        for s in (-1, 1): z = (an - kn).normalized(); u = z.cross(T); w = .28; k.add(BL, [p + T * s * .276 + u * x * w * .8 + z * y for x, y in ((-1, -.1), (-1, .06), (1, .16), (1, .0))], [[0, 1, 2, 3] if (z.cross(u)).dot(T * s) * -1 > 0 else [3, 2, 1, 0]]); k.add(BL, [p + T * s * .277 + u * x * w * .8 + z * y for x, y in ((-1, -.1), (-1, .06), (1, .16), (1, .0))], [[3, 2, 1, 0], [0, 1, 2, 3]])
    k.tube(IR, [kn + T * .34, kn.lerp(an, .5) + T * .4, an + T * .34 + up * .1], .03, 6, fillet=.2); put(f'shin_{i}', k)
    # The foot: a small magnet, chequered on top because somebody liked it.
    k = K(80 + i); c = (an.x, -1.4, an.z); k.lathe(YE, [(.5, .5), (.78, .42), (.86, .34), (.86, .3)][::-1], c, 'y', 32); k.lathe(GL, [(.88, .12), (.9, .16), (.9, .26), (.88, .3)], c, 'y', 32); k.lathe(CH, [(.0, .0), (.82, .0), (.92, .05), (.92, .12), (.86, .12)], c, 'y', 32); k.lathe(IR, [(.0, .56), (.3, .56), (.42, .5), (.5, .48)][::-1], c, 'y', 24)
    for j in range(16): b = j * 22.5; k.box(IR if j % 2 else BL, (.16, .24, .06), V(c) + V(pol(b, .885, .21)), ch=.012, rot=(0, b, 0))
    for s in (-1, 1): k.prism(IR, [(-.2, 0), (.2, 0), (.12, .5), (-.12, .5)], 0, .07, ch=.015) if False else k.box(IR, (.08, .4, .42), V((an.x, -.98, an.z)) + T * s * .34, ch=.03, rot=(0, a, 0))
    put(f'foot_{i}', k)
def put_cyl(k, m, p, d, r, L):
    with k.at(p, normal=d): k.cyl(m, r, L, (0, 0, 0), 'z', 18, .02)

# ───────────────────────── bridge, crab, falls
def bridge():
    k = K(90)
    for z in (-1.5, 1.5): pt.truss(k, YE, (-22.6, 20.1, z), (22.6, 20.1, z), .5, 1.5, .075, .035, bays=22); k.box(CH, (45.4, .1, .14), (0, 19.28, z), ch=.02); k.box(YE, (45.4, .1, .4), (0, 19.2, z), ch=.02)
    for x in range(-20, 21, 5): [pt.bar(k, IR, (x, y, -1.4), (x, y, 1.4), .09, .09) for y in (20.85,)]
    for s in (-1, 1):
        k.box(YE, (.9, .5, 5.0), (s * 22.9, 19.55, 0), ch=.05); k.box(IR, (.5, .9, 3.4), (s * 22.6, 20.2, 0), ch=.05)
        for z in (-1.9, 1.9): k.cyl(CH, .3, .16, (s * 22.9, 19.3, z), 'x', 22, .03); k.box(IR, (.3, .3, .5), (s * 22.9, 19.45, z), ch=.03)
        for j in range(8): z = -2.2 + j * .6; k.add(BL, [(s * 23.355, 19.33, z), (s * 23.355, 19.33, z + .28), (s * 23.355, 19.77, z + .5), (s * 23.355, 19.77, z + .22)], [[0, 1, 2, 3], [3, 2, 1, 0]])
    k.box(IR, (44, .06, .7), (0, 19.42, -2.15), ch=.01); [k.tube(CH, [(x, 19.4, -2.45), (x, 20.4, -2.45)], .022, 5) for x in range(-22, 23, 2)]; [k.tube(CH, [(-22, y, -2.45), (22, y, -2.45)], .02, 5) for y in (19.9, 20.4)]; put('bridge', k)
    k = K(91); k.box(IR, (3.0, .26, 2.7), (0, 18.95, 0), ch=.04)
    for a in (45, 135, 225, 315):
        with k.at(pol(a, 1.1, 18.62), rot=(0, a, 0)): [k.box(YE, (.05, .6, .44), (x, .06, 0), ch=.02) for x in (-.14, .14)]; k.cyl(CH, .24, .18, (0, 0, 0), 'x', 20, .03)
    for x in (-1.2, 1.2): [k.cyl(CH, .2, .14, (x, 19.5 if False else 19.48, z), 'z', 18, .03) for z in (-1.5, 1.5)]; [k.box(IR, (.24, .5, .1), (x, 19.24, z), ch=.02) for z in (-1.33, 1.33)]
    k.cyl(CH, .5, 1.5, (0, 19.75, 0), 'z', 26, .03); [k.cyl(YE, .66, .08, (0, 19.75, z), 'z', 28, .02) for z in (-.8, .8)]; [k.tube(CH, [(.52 * math.cos(q), 19.75 + .52 * math.sin(q), z) for q in [TAU * j / 18 for j in range(18)]], .04, 5, closed=True) for z in [-.65 + j * .13 for j in range(11)]]; k.box(RO, (.9, .8, 1.0), (1.05, 19.6, 0), ch=.06); k.box(CR, (.8, .7, 1.2), (-1.05, 19.55, 0), ch=.05); put('trolley', k)
    for i in range(1, 5): x, y, z = J[f'fall_{i}']; k = K(92); k.cyl(CH, .05, 1.0, (x, y + .5, z), 'y', 7, 0); put(f'fall_{i}', k)

# ───────────────────────── the anchor on its chain, and what it has picked up
def chain():
    x, y, z = J['chain_1']
    for n in range(1, 10): k = K(100); pt.chain(k, CH, (x, y, z), (x, y, z + 3), .17, .05); put(f'chain_{n}', k)
    x, y, z = J['anchor']; k = K(101)
    with k.at((x, y, z)):
        k.tube(CH, [(0, 0, -.2), (0, 0, 1.7)], lambda t: lerp(.1, .14, t), 10); k.tube(CH, [(.18 * math.cos(q), .18 * math.sin(q), -.32) for q in [TAU * j / 14 for j in range(14)]], .05, 7, closed=True); k.tube(IR, [(-.95, .0, .12), (.95, .0, .12)], .06, 8); [k.lathe(IR, [(0, -.1), (.09, -.05), (.09, .05), (0, .1)], (s * .95, 0, .12), 'x', 8) for s in (-1, 1)]
        P = [(1.15 * math.sin(q), .02, 1.75 - 1.15 + 1.15 * math.cos(q) * 1.0) for q in [rad(-62 + j * 124 / 14) for j in range(15)]]; k.tube(CH, P, lambda t: .15 - .07 * abs(2 * t - 1), 10)
        for s in (-1, 1): p = V((s * 1.02, .02, 1.14)); q = V((s * .85, 0, -.55)).normalized(); w = V((-q.z, 0, q.x)); k.prism(CH, [(0, 0)] * 3, 0, .1) if False else solid(k, CH, [[p + V((0, h, 0)) + w * u_ + V((-s * .35, 0, -.38)) * v_ for u_, v_ in ((-.26, .1), (.26, .1), (.05, 1.0), (-.05, 1.0))] for h in (-.05, .05)])
    put('anchor', k)
def junk(n):
    x, y, z = J[f'junk_{n}']; k = K(110 + n); r = k.r; m = (n - 1) % 7; A, B = (JU, JO) if n % 2 else (JO, JU)
    with k.at((x, y, z)):
        if m == 0:      # a crate of steel, one corner in
            k.box(A, (1.3, 1.1, 1.1), ch=.05, warp=lambda p: p * (.82 if p.x > .3 and p.y > .2 and p.z > .2 else 1)); [k.box(A, (.07, 1.0, 1.16), (q, 0, 0), ch=.02) for q in (-.45, -.15, .15, .45)]; [k.box(B, (1.36, .1, 1.16), (0, q, 0), ch=.02) for q in (-.5, .5)]
        elif m == 1:    # drums, lashed
            for u, v in ((-.33, -.3), (.33, -.3), (0, .28)): k.cyl(B if v > 0 else A, .32, 1.05, (u, v, 0), 'z', 18, .03); [k.cyl(IR, .335, .05, (u, v, q), 'z', 18, .015) for q in (-.2, .2)]
            k.tube(CH, [(-.7, -.4, .3), (-.45, .3, .3), (0, .64, .3), (.45, .3, .3), (.7, -.4, .3), (0, -.66, .3)], .03, 5, closed=True)
        elif m == 2:    # a screw: brass, three blades
            k.lathe(BR, [(0, -.3), (.16, -.24), (.2, 0), (.17, .22), (0, .3)], axis='z', n=16)
            for j in range(3): q = TAU * j / 3; rings = [[(math.cos(q + t * w) * R_, math.sin(q + t * w) * R_, (t * .32 + .02 * e) * (1.1 - R_ * .5)) for t, e in ((-1, 0), (0, 1), (1, 0), (0, -1))] for R_, w in ((.16, .7), (.4, .52), (.65, .42), (.8, .22))]; solid(k, BR, rings)
        elif m == 3:    # bent plates
            for j in range(4): k.box([A, RU, B, HU][j], (1.4, .06, 1.0), (.04 * j, -.24 + j * .17, .05 * (j % 2)), ch=.01, rot=(r.uniform(-7, 7), r.uniform(-20, 20), r.uniform(-9, 9)), warp=None)
            k.tube(CH, [(0, -.35, -.6), (0, .42, -.6), (0, .42, .6), (0, -.35, .6)], .03, 5, closed=True)
        elif m == 4:    # a capstan
            k.lathe(A, [(.5, -.55), (.5, -.42), (.3, -.3), (.24, .1), (.36, .36), (.46, .42), (.46, .55), (0, .58)], n=22); k.cyl(IR, .52, .06, (0, -.56, 0), 'y', 22, .01); [k.box(B, (.06, .7, .08), pol(q, .3, -.02), ch=.015, rot=(0, q, 0)) for q in range(0, 360, 60)]; [k.box(IR, (.12, .1, .06), pol(q, .46, .48), ch=.01, rot=(0, q, 0)) for q in range(0, 360, 45)]
        elif m == 5:    # a coil of wire
            [k.tube(CH if j % 2 else RU, [((.48 + .06 * math.sin(j * 2.1)) * math.cos(q), -.24 + j * .08, (.48 + .06 * math.sin(j * 2.1)) * math.sin(q)) for q in [TAU * i / 18 for i in range(18)]], .055, 6, closed=True) for j in range(7)]; [k.box(IR, (.06, .7, .28), pol(q, .5, 0), ch=.015, rot=(0, q + 90, 0)) for q in (20, 140, 260)]
        else:           # a piece of boiler, with its door
            k.lathe(A, [(.5, -.6), (.52, -.55), (.52, .55), (.5, .6)], axis='x', n=22); k.lathe(RU, [(.46, .6), (.46, -.6)], axis='x', n=22); k.lathe(IR, [(0, .56), (.3, .6), (.46, .5), (.5, .5)][::-1], axis='x', n=22); [k.lathe(B, [(.52, q - .05), (.56, q - .05), (.56, q + .05), (.52, q + .05)], axis='x', n=22) for q in (-.3, .3)]; k.box(IR, (.1, .1, .5), (.62, 0, 0), ch=.02)
    put(f'junk_{n}', k)

args = sys.argv[1:]; fast = '--fast' in args; dest = args[args.index('--out') + 1] if '--out' in args else 'lift/lift.glb'
N['lift'] = hp.empty('lift'); N['frame'] = hp.empty('frame', J['frame'], parent=N['lift']); pot(); cab(); block(); [plate(i) for i in range(1, 7)]; [leg(i) for i in range(1, 5)]; bridge(); chain(); [junk(n) for n in range(1, 15)]
total = sum(COUNT.values()); print('[lift]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:18])); print('[lift] joints without art:', [j for j in J if j not in N])
if '--preview' in args:
    v3 = lambda n, d: [float(v) for v in args[args.index(n) + 1].split(',')] if n in args else d; gone = args[args.index('--hide') + 1].split(',') if '--hide' in args else []
    for o in __import__('bpy').data.objects:
        if any(o.name.startswith(g) for g in gone): o.hide_render = True
    hp.preview(args[args.index('--preview') + 1], cam=v3('--cam', (7, 4, 15)), target=v3('--at', (0, 2, 0)), samples=12); sys.exit()
if fast: hp.finish(ao=False); hp.export(dest)
else: hv.finish(dest, ao=20, distance=1.6)
