"""The Crown: eight gilded arches in a ring twelve metres across and seven high, with a ball and cross on top. A band with eight enamel shields, a blue canopy that four ribs hold out over all of it, a cap of the same cloth under the arches, skirts of ermine, four chains of office. Inside, where a head would be, nobody: an iron ring with the chair of a chair lift in it, its motor, and a wheel of valves for the gutters.
Three layers, one over the other, on joints of their own, because the fight takes them off: iron (`bone`, `arch_n`, `leg_n`), salt (`salt_n`), gilt (`gild_n`, `boot_n`, `band`). At the end only `hub` and `chair` are left.
Joints and pivots come from src/crown/rig.json (its own frame: y 0 is under its feet, y its axis, arch_1 and its face to +z). What one bumps into is in src/crown/index.js.
   tools/blender/run.sh tools/blender/crown/crown.py [--fast] [--out file.glb] [--preview file.png]     (--fast: no occlusion bake)
The glow and the salt tell their parts apart by where they are at rest (src/crown/materials.js): move one and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/crown/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
GI, IV, EN, WH, CL, LD, ER, BK, IR, IS, CH, CG, GL, SA = 'M_cr_gilt', 'M_cr_gilt*', 'M_cr_enamel', 'M_cr_enamel*', 'M_cr_cloth', 'M_cr_cloth*', 'M_cr_ermine', 'M_cr_ermine*', 'M_cr_iron', 'M_cr_iron*', 'M_cr_chain', 'M_cr_chain*', 'M_cr_glow', 'M_cr_salt'
hp.reset(177)
for n_, c in {GI: (.8, .5, .12), EN: (.02, .08, .5), CL: (.01, .03, .2), ER: (.85, .82, .75), IR: (.04, .035, .03), CH: (.5, .4, .2), GL: (1, .5, .0), SA: (.9, .92, .95)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'world': None}; COUNT = {}

class K(Kit):
    """One mesh per joint: no separate detail nodes."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': IR, 'M_steel_clean': CH, 'M_steel': IR, 'M_steel_dark': IR, 'M_paint_yellow': IR, 'M_paint_grey': IR, 'M_paint_red': CG})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def rad(a): return math.radians(a)
def pol(a, r, y): return (r * math.sin(rad(a)), y, r * math.cos(rad(a)))
def out(a): return (math.sin(rad(a)), 0, math.cos(rad(a)))
def solid(k, mat, rings, wear=None, g=0.0):
    """A closed skin over loops of points, turned the right way out by its own volume."""
    n = len(rings[0]); c = sum((V(p) for r in rings for p in r), V((0, 0, 0))) / (n * len(rings)); vol = 0
    for j in range(len(rings) - 1):
        for i in range(n):
            q = [V(rings[j][i]) - c, V(rings[j][(i + 1) % n]) - c, V(rings[j + 1][(i + 1) % n]) - c, V(rings[j + 1][i]) - c]; vol += q[0].dot(q[1].cross(q[2])) + q[0].dot(q[2].cross(q[3]))
    k.loft(mat, rings, True, True, True, g, wear, flipn=vol < 0)
def smooth(P, n):
    """Points along a curve through P (Catmull and Rom), n to a stretch."""
    P = [V((*p, 0)) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for j in range(n): t = j / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return [(p.x, p.y) for p in o + [P[-1]]]
def sweep(k, mat, path, a, sec, wear=None, jit=None):
    """A section [(across, out)] along a path [(r, y)] in the upright plane at angle a. jit(i, j) -> how much further out a point is."""
    rings = []; t = V((math.cos(rad(a)), 0, -math.sin(rad(a))))
    for i, (r, y) in enumerate(path):
        p, q = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]; d = V((q[0] - p[0], q[1] - p[1], 0)).normalized(); nr, ny = d.y, -d.x     # outwards of a path that climbs
        s = sec(i / (len(path) - 1)) if callable(sec) else sec; rings.append([V(pol(a, r + nr * h * (1 + (jit(i, m) if jit else 0)), y + ny * h * (1 + (jit(i, m) if jit else 0)))) + t * w * (1 + (jit(i, m) if jit else 0)) for m, (w, h) in enumerate(s)])
    solid(k, mat, rings, wear)
def rect(w, h0, h1, c=.05): w /= 2; return [(-w + c, h0), (w - c, h0), (w, h0 + c), (w, h1 - c), (w - c, h1), (-w + c, h1), (-w, h1 - c), (-w, h0 + c)]
def pearl(k, mat, p, r, n=6): k.lathe(mat, [(0, -r), (r * .72, -r * .7), (r, 0), (r * .72, r * .7), (0, r)], p, 'y', n)
def hoop(k, mat, prof, n=64): k.lathe(mat, prof + [prof[0]], n=n)

# ───────────────────────── the arches: iron, salt over it, gilt over that
ARCH = smooth([(6.2, 3.05), (6.42, 3.9), (6.25, 5.0), (5.45, 6.05), (4.1, 6.72), (2.7, 6.82), (1.5, 6.5), (.72, 6.05)], 4); LEG = smooth([(6.72, .16), (6.78, .7), (6.45, 1.5), (6.2, 2.1), (6.15, 2.75)], 4)
def arch(i):
    a = (i - 1) * 45; r = random.Random(40 + i); k = K(i)
    # Iron: a riveted I with a rusty waist, in two lengths with a plate over the joint.
    for w, h0, h1 in ((.26, -.12, -.08), (.05, -.08, .08), (.26, .08, .12)): sweep(k, IR, ARCH, a, [(-w / 2, h0), (w / 2, h0), (w / 2, h1), (-w / 2, h1)])
    for m in (0, 11, 20): p, q = ARCH[m], ARCH[min(len(ARCH) - 1, m + 2)]; sweep(k, IR, [p, ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), q], a, rect(.34, -.17, .17, .02))
    # What the salt has left on it: a white crust in the corners that never quite goes.
    for m in range(2, len(ARCH) - 2, 2):
        x, y = ARCH[m]
        for _ in range(3): s = r.uniform(.07, .19); q = V(pol(a, x + r.uniform(-.1, .1), y + r.uniform(-.08, .08))) + V((math.cos(rad(a)), 0, -math.sin(rad(a)))) * r.choice((-1, 1)) * r.uniform(.03, .13); k.box(IS, (s, s, s), q, ch=0, rot=(r.uniform(0, 90),) * 3)
    put(f'arch_{i}', k)
    # Salt: sawn blocks set end to end like the stones of a vault, their joints a finger wide.
    k = K(20 + i); P = smooth([p for p in ARCH[::2]], 4); cuts_ = [0, 8, 15, 22, 29, 36, 43, len(P) - 1]
    for u, v in zip(cuts_, cuts_[1:]):
        if v <= u + 1: continue
        w = r.uniform(.6, .66); J_ = {}
        def jit(m, q, J_=J_): return J_.setdefault((m, q), r.uniform(-.1, .05))
        sweep(k, SA, P[u:v] if v < len(P) - 1 else P[u:], a, rect(w, -.24, .27, .07), jit=jit)
    put(f'salt_{i}', k)
    # Gilt: a shell with raised edges, a row of pearls down either side and leaves down the middle.
    k = K(60 + i); shell = lambda t: rect(lerp(.86, .62, t), -.3, .34, .05); sweep(k, GI, ARCH, a, shell, wear=lambda i_, j: 1.0 if i_ % 2 else 0.0)
    for s in (-1, 1): sweep(k, GI, ARCH, a, lambda t, s=s: [(s * lerp(.42, .3, t) + c, h) for c, h in ((-.06, .32), (.06, .32), (.06, .43), (-.06, .43))], wear=lambda i_, j: .6)
    T = V((math.cos(rad(a)), 0, -math.sin(rad(a))))
    for m in range(1, len(ARCH) - 1):
        t = m / (len(ARCH) - 1); p, q = ARCH[m - 1], ARCH[m + 1]; d = V((q[0] - p[0], q[1] - p[1], 0)).normalized(); x, y = ARCH[m][0] + d.y * .4, ARCH[m][1] - d.x * .4
        for s in (-1, 1): pearl(k, IV, V(pol(a, x, y)) + T * s * lerp(.29, .2, t), .062)
        if m % 2:
            n = V(pol(a, d.y, -d.x)); up = V(pol(a, d.x, d.y))
            with k.at(V(pol(a, x, y)) - n * .05, normal=n, up=up): k.prism(GI, [(0, -.17), (.1, -.05), (.13, .06), (.06, .1), (0, .24), (-.06, .1), (-.13, .06), (-.1, -.05)], 0, .07, ch=.03)
    put(f'gild_{i}', k)
    # The leg under it: iron, with a shoe of iron.
    k = K(80 + i)
    for w, h0, h1 in ((.3, -.14, -.09), (.06, -.09, .09), (.3, .09, .14)): sweep(k, IR, LEG, a, [(-w / 2, h0), (w / 2, h0), (w / 2, h1), (-w / 2, h1)])
    k.cyl(IR, .36, .14, pol(a, 6.72, .07), 'y', 12, .03); k.cyl(IR, .2, .2, pol(a, 6.15, 2.5), 'y', 10, .02); put(f'leg_{i}', k)
    # And the gilt on the leg: a lion's paw on a ball.
    k = K(100 + i); sweep(k, GI, LEG[3:], a, lambda t: rect(lerp(.52, .8, t), -.27, lerp(.24, .32, t), .06), wear=lambda i_, j: 1.0 if i_ % 2 else 0.0); k.lathe(GI, [(0, .0), (.34, .02), (.47, .2), (.47, .34), (.34, .52), (0, .56)], pol(a, 6.72, 0), 'y', 16)
    for c in (-.24, 0, .24): p = V(pol(a, 6.72, .5)) + T * c; k.tube(GI, [p, p + V(pol(a, .32, .06)), p + V(pol(a, .5, -.12)), p + V(pol(a, .52, -.34))], lambda t: lerp(.15, .07, t), 7)
    for m in range(4, len(LEG) - 1, 2): [pearl(k, IV, V(pol(a, LEG[m][0] + .33, LEG[m][1])) + T * s * .22, .055) for s in (-1, 1)]
    put(f'boot_{i}', k)

# ───────────────────────── the band
GLYPH = {'B': [[(0, 0), (0, 1), (.4, 1), (.54, .88), (.54, .64), (.4, .52), (0, .52)], [(.4, .52), (.6, .36), (.6, .14), (.42, 0), (0, 0)]], 'O': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .82)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .36), (.48, .36)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]], 'C': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]], 'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'I': [[(.3, 0), (.3, 1)]], '.': [[(.25, .45), (.35, .55)]]}
def text(k, words, h, mat, a0, r, y, step, w=.16, t=.05):
    """Letters round the band, each on a tangent of its own, read from outside."""
    for n, c in enumerate(words):
        a = a0 + (n - (len(words) - 1) / 2) * step
        with k.at(pol(a, r, y), normal=out(a)):
            for line in GLYPH.get(c, []):
                P = [((u - .3) * h, (v - .5) * h) for u, v in line]
                for (ax, ay), (bx, by) in zip(P, P[1:]):
                    with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=0, hide='k')
def charge(k, i):
    """What is on a shield, in gilt on the blue: a penny, a gutter's mouth, a key, a tap, and so on: what it has come for."""
    q = i % 4
    if q == 0: k.lathe(GI, [(.2, 0), (.2, .05, 1), (.15, .06), (.13, .03), (0, .03)], axis='z', n=28); k.box(GI, (.05, .16, .05), (0, 0, .04), ch=.01)
    elif q == 1: [k.box(GI, (.52 - .1 * j, .07, .05), (0, .16 - j * .17, .025), ch=.012) for j in range(3)]; [k.lathe(GI, [(0, 0), (.05, .02), (0, .06)], (x, -.32, 0), 'z', 8) for x in (-.06, .06)]
    elif q == 2: k.tube(GI, [(.13 * math.cos(b), .17 + .13 * math.sin(b), .03) for b in [TAU * j / 14 for j in range(14)]], .035, 6, closed=True); k.box(GI, (.07, .44, .05), (0, -.16, .03), ch=.012); [k.box(GI, (.15, .06, .05), (.09, y, .03), ch=.01) for y in (-.3, -.19)]
    else: [k.box(GI, (.09, .62, .05), (0, 0, .025), ch=.012, rot=(0, 0, s * 38)) for s in (-1, 1)]; [pearl(k, WH, (x, y, .04), .05) for x, y in ((0, .24), (0, -.26), (.24, 0), (-.24, 0))]
def band():
    k = K(5); hoop(k, GI, [(5.72, 2.42), (6.12, 2.42), (6.2, 2.5), (6.2, 3.1), (6.12, 3.2), (5.72, 3.2)], 72)
    for y, h in ((2.42, .15), (3.12, .15)): hoop(k, GI, [(6.1, y - .02), (6.36, y - .02), (6.42, y + h / 2), (6.36, y + h), (6.1, y + h)], 72)
    for j in range(120):
        if j % 15 in (0, 1, 14): continue
        pearl(k, IV, pol(j * 3, 6.42, 2.5), .06, 5); pearl(k, IV, pol(j * 3, 6.42, 3.2), .06, 5)
    for i in range(8):
        a = i * 45 + 22.5
        with k.at(pol(a, 6.2, 2.86), normal=out(a)):
            sh = [(-.46, .42), (.46, .42), (.46, -.02), (.34, -.3), (0, -.52), (-.34, -.3), (-.46, -.02)]; k.prism(GI, sh, -.05, .16, ch=.03); k.prism(EN if i % 2 == 0 else WH, inset(ccw(sh), .07), .1, .185, ch=.012)
            if i % 2: k.prism(EN, [(-.39, .04), (.39, .04), (.39, .35), (-.39, .35)], .18, .2, ch=.006)
            with k.at((0, .0, .19)): charge(k, i)
        for s in (-1, 1): text(k, 'BONA' if s < 0 else 'VAC.', .26, IV, a + s * 11.4, 6.2, 2.86, 3.4)
        # A lamp of its own on either side of the foot of every arch.
        for s in (-1, 1):
            b = i * 45 + s * 5.1
            with k.at(pol(b, 6.2, 2.86), normal=out(b)): k.lathe(GI, [(.17, 0), (.19, .06, 1), (.14, .1)], axis='z', n=16); k.lathe(GL, [(.14, .08), (.11, .16), (.05, .2), (0, .205)], axis='z', n=16)
        # On the rim: crosses with spread arms, and lilies between them where a rib goes out.
        if i % 2:
            for q in range(4):
                with k.at(pol(a, 6.2, 3.95), normal=out(a)):
                    with k.at((0, 0, 0), rot=(0, 0, q * 90)): k.prism(GI, [(-.05, .08), (.05, .08), (.2, .46), (0, .4), (-.2, .46)], -.07, .07, ch=.03, back=True, back_ch=True)
            pearl(k, GL, pol(a, 6.28, 3.95), .13, 14); k.lathe(GI, [(.16, 3.2), (.1, 3.4), (.12, 3.6), (0, 3.62)], (pol(a, 6.2, 0)), 'y', 12)
    put('band', k); k = K(6)
    # Under it a hoop of iron, and what holds the middle: eight pipes, one from the wheel to every gutter.
    hoop(k, IR, [(5.62, 2.5), (5.74, 2.5), (5.74, 3.12), (5.62, 3.12)], 64); [hoop(k, IR, [(5.5, y), (5.9, y), (5.9, y + .06), (5.5, y + .06)], 64) for y in (2.44, 3.12)]
    for i in range(8): a = i * 45 + 12; k.tube(IR, [pol(a, 1.0, 5.95), pol(a, 2.2, 5.75), pol(a, 4.4, 4.3), pol(a, 5.6, 3.1)], .085, 9, fillet=.6); k.cyl(CG, .17, .14, pol(a, 5.5, 3.24), 'y', 12, .02)
    for i in range(8):
        a = i * 45; k.box(IR, (.5, .72, .5), pol(a, 5.98, 2.8), ch=.04)
        r = random.Random(i); [k.box(IS, (s, s, s), pol(a + r.uniform(4, 40), 5.8, r.choice((2.5, 3.14))), ch=0, rot=(r.uniform(0, 90), r.uniform(0, 90), 0)) for s in [r.uniform(.06, .16) for _ in range(9)]]
    put('bone', k)

# ───────────────────────── cloth and ermine
def sheet(k, mat, back, f, nu, nv, t=.03):
    """A cloth: f(u, v) -> point, 0..1 both ways, with a back a little behind it. Outside is where u x v points."""
    G = [[V(f(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]; q = lambda i, j: j * (nu + 1) + i; P = [p for r in G for p in r]; F = [[q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)] for j in range(nv) for i in range(nu)]; k.add(mat, P, F)
    n = [(G[min(nv, j + 1)][i] - G[max(0, j - 1)][i]) for j in range(nv + 1) for i in range(nu + 1)]; m = [(G[j][min(nu, i + 1)] - G[j][max(0, i - 1)]) for j in range(nv + 1) for i in range(nu + 1)]; k.add(back, [p - a.cross(b).normalized() * t for p, a, b in zip(P, m, n)], [f_[::-1] for f_ in F])
def tuft(k, mat, p, d, l, r, rnd_):
    """A lock of bristle: three sides and a point."""
    p, d = V(p), V(d).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); b = rnd_.uniform(0, TAU); k.add(mat, [p + (u * math.cos(b + TAU * j / 3) + w * math.sin(b + TAU * j / 3)) * r for j in range(3)] + [p + d * l], [[0, 1, 3], [1, 2, 3], [2, 0, 3]])
def cloth():
    # The cap under the arches: eight cushions of lead cloth.
    k = K(7); C = smooth([(5.7, 3.25), (5.75, 4.0), (5.35, 5.0), (4.4, 5.75), (3.0, 6.1), (1.6, 5.95), (.5, 5.7)], 3)
    def f(u, v): r, y = C[min(len(C) - 1, round(v * (len(C) - 1)))]; a = u * 360; p = abs(math.sin(rad(a * 4))) ** .6; return pol(a, r * lerp(.9, 1.03, p), y - lerp(.22, 0, p))
    sheet(k, CL, LD, f, 72, len(C) - 1, .04); put('cap', k)
    # The same cloth when it is full of water and hangs through the ring.
    k = K(8); B = smooth([(5.6, 3.25), (5.2, 2.7), (4.2, 1.95), (2.6, 1.4), (1.0, 1.15), (.02, 1.1)], 3)
    def b(u, v): r, y = B[min(len(B) - 1, round((1 - v) * (len(B) - 1)))]; a = u * 360; return pol(a, r, y - .12 * abs(math.sin(rad(a * 4))) * min(1, r / 3))
    sheet(k, CL, LD, b, 48, len(B) - 1, .04); put('bag', k)
    # The canopy outside the arches, in four lengths, each from halfway between two ribs to halfway to the next: it hangs over everything and keeps it dry.
    for i in range(1, 5):
        k = K(110 + i); a0 = (i - 1) * 90 + 22.5; r = random.Random(i)
        def c(u, v):
            a = a0 + (u - .5) * 90; e = abs(u - .5) * 2; sag = .34 * math.sin(math.pi * e) * v; return pol(a, lerp(5.95, 7.7 - .3 * e * (1 - e) * 4 * .5, v), lerp(3.62, 3.3, v ** 1.4) - sag + .05 * math.sin(u * 60) * v)
        sheet(k, CL, LD, lambda u, v: c(u, 1 - v), 36, 5, .05)
        # Its edge: a valance in scallops with a roll of ermine along it.
        def val(u, v): p = V(c(u, 1)); s = abs(math.sin(u * math.pi * 6)); return p + V((0, -(1 - v) * lerp(.16, .5, s ** .7), 0)) + V(out(a0 + (u - .5) * 90)) * .05 * (1 - v)
        sheet(k, CL, LD, val, 48, 2, .04); k.tube(ER, [V(c(j / 30, 1)) + V((0, .02, 0)) for j in range(31)], .1, 7)
        for j in range(46): u = r.random(); p = V(c(u, 1)); d = V(out(a0 + (u - .5) * 90)); tuft(k, BK if j % 5 == 0 else ER, p + V((0, .05, 0)), d * r.uniform(.4, 1) + V((0, r.uniform(-1, .7), 0)), r.uniform(.16, .26), .045, r)
        for j in range(6): p = V(c((j + .5) / 6, 1)) + V((0, -.52, 0)); pearl(k, GI, p, .075, 8); k.lathe(GI, [(.05, -.3), (.07, -.28), (.03, -.06), (0, -.04)], p, 'y', 7)
        put(f'brim_{i}', k)
        # The rib that holds it out: a gilt bar with a stay under it, and at its knuckle the lamp one shoots at.
        k = K(120 + i); a = a0; T = V((math.cos(rad(a)), 0, -math.sin(rad(a)))); pt.bar(k, GI, pol(a, 6.0, 3.2), pol(a, 7.9, 3.55), .2, .16, .03); pt.bar(k, GI, pol(a, 6.2, 2.45), pol(a, 7.2, 3.3), .13, .13, .02); k.cyl(IR, .13, .5, pol(a, 6.25, 3.24), 'y', 10, .02)
        with k.at(pol(a, 7.35, 3.5), normal=out(a)): [k.lathe(GI, [(.3, s * .17 - .05), (.42, s * .17 - .04, 1), (.42, s * .17 + .04, 1), (.3, s * .17 + .05)], axis='z', n=22) for s in (-1, 1)]; k.lathe(GL, [(0, -.36), (.2, -.31), (.33, -.14), (.35, 0), (.33, .14), (.2, .31), (0, .36)], axis='z', n=22); [k.box(GI, (.05, .05, .5), (.37 * math.cos(q), .37 * math.sin(q), 0), ch=.01) for q in [TAU * (j + .5) / 6 for j in range(6)]]
        k.lathe(GI, [(0, -.05), (.12, 0), (.15, .12), (.09, .24), (.03, .4), (0, .46)], pol(a, 7.9, 3.5), 'y', 12); put(f'rib_{i}', k)
    # Skirts: rows of white bristle on a strip of cloth, with the black tails of the ermine in every third row.
    for i in range(1, 9):
        k = K(130 + i); a0 = (i - 1) * 45 + 22.5; r = random.Random(70 + i); f = lambda u, v: pol(a0 + (u - .5) * 35, 5.72 + .16 * (1 - v) + .07 * math.sin(u * 22), lerp(.72, 2.42, v)); sheet(k, ER, LD, f, 14, 3, .05)
        for q in range(9):
            for j in range(24): u = (j + r.random()) / 24; v = (q + .5) / 9; tuft(k, BK if q % 3 == 1 and j % 6 == (q // 3) * 2 else ER, f(u, v), V(out(a0 + (u - .5) * 35)) * r.uniform(.12, .5) + V((r.uniform(-.1, .1), -1, 0)), r.uniform(.3, .46), r.uniform(.05, .09), r)
        put(f'skirt_{i}', k)

# ───────────────────────── on top, and inside
def orb():
    # Not as big as it could be: it has to go under the awnings.
    k = K(11); k.stack.append(Matrix.Translation(V((0, 1.98, 0))) @ Matrix.Diagonal((.68, .68, .68, 1))); k.lathe(GI, [(.95, 6.15), (1.05, 6.3, 1), (.85, 6.55), (.45, 6.75), (.4, 6.9)], n=32); k.lathe(GI, [(.3, 6.86), (.55, 7.0), (.72, 7.3), (.72, 7.55), (.55, 7.86), (.3, 8.02), (0, 8.06)], n=32); hoop(k, IV, [(.7, 7.36), (.78, 7.38), (.78, 7.5), (.7, 7.52)], 40); k.tube(IV, [(.75 * math.cos(q), 7.43 + .66 * math.sin(q), 0) for q in [math.pi * j / 16 for j in range(17)]], .05, 6)
    for q in range(4):
        if q == 2: continue
        with k.at((0, 8.66, 0), rot=(0, 0, q * 90)): k.prism(GI, [(-.06, .08), (.06, .08), (.24, .56), (0, .48), (-.24, .56)], -.08, .08, ch=.03, back=True, back_ch=True)
    k.box(GI, (.14, .7, .14), (0, 8.3, 0), ch=.02); pearl(k, GL, (0, 8.66, 0), .16, 14); [pearl(k, IV, p, .09, 10) for p in ((.6, 8.66, 0), (-.6, 8.66, 0), (0, 9.26, 0))]
    for i in range(16): pearl(k, IV, pol(i * 22.5, 1.02, 6.32), .075, 8)
    k.stack.pop(); put('orb', k)
def hub():
    # An iron ring with a seat for one hanging in it: nobody has ever sat there.
    k = K(12); R = 1.35; k.tube(IR, [pol(a, R, 5.35) for a in range(0, 360, 12)], .09, 9, closed=True); [k.cyl(IR, .13, .16, pol(a, R, 5.35), 'y', 10, .02) for a in range(0, 360, 45)]; put('hub', k); k = K(17)
    k.tube(IR, [(0, 6.0, -.1), (0, 5.4, -.55), (0, 4.6, -.62), (0, 3.92, -.5)], .055, 8, fillet=.3); [k.tube(IR, [(x, 3.86, -.42), (x, 3.84, .42), (x, 3.6, .56)], .035, 6, fillet=.1) for x in (-.42, .42)]; [k.tube(IR, [(x, 3.86, -.4), (x, 4.75, -.56)], .035, 6) for x in (-.42, .42)]; [k.box(CG, (.96, .035, .12), (0, 3.9, -.3 + j * .15), ch=.01) for j in range(5)]; [k.box(CG, (.96, .12, .035), (0, 4.14 + j * .17, -.47 - j * .027), ch=.01) for j in range(4)]
    [k.tube(IR, [(x, 4.3, -.48), (x, 4.32, .3), (x, 3.9, .34)], .028, 6, fillet=.08) for x in (-.5, .5)]
    # Where a head would be: a lamp in a cage, the only thing in there that shines.
    put('chair', k); k = K(18); k.lathe(GL, [(0, 4.42), (.2, 4.47), (.34, 4.62), (.38, 4.78), (.33, 4.95), (.18, 5.07), (0, 5.1)], n=22); put('core', k); k = K(13); [k.tube(IR, [(s * R, 5.35, 0), (s * .5, 5.1, -.4), (0, 5.0, -.6)], .04, 6, fillet=.2) for s in (-1, 1)]
    k.cyl(IR, .5, .9, (0, 6.45, 0), 'y', 20, .03); [k.cyl(IR, .57, .035, (0, 6.12 + j * .11, 0), 'y', 20, .006) for j in range(7)]; k.cyl(CG, .3, .2, (0, 6.95, 0), 'y', 16, .02); k.box(IR, (.5, .34, .3), (.55, 6.4, 0), ch=.02); put('engine', k); k = K(14)
    # The wheel of valves: one cock for every gutter of the minster.
    k.tube(CG, [pol(a, 1.05, 5.95) for a in range(0, 360, 10)], .06, 8, closed=True); [k.tube(CG, [pol(a, .2, 5.95), pol(a, 1.05, 5.95)], .035, 6) for a in range(0, 360, 45)]; k.cyl(IR, .24, .2, (0, 5.95, 0), 'y', 14, .02)
    for a in range(22, 382, 45): k.cyl(CG, .1, .3, pol(a, 1.22, 5.95), 'y', 10, .015); k.box(IR, (.3, .05, .06), pol(a, 1.22, 6.14), ch=.01, rot=(0, a, 0))
    put('wheel', k)
def chain(i):
    x, y, z = J[f'chain_{i}']; k = K(15); k.cyl(IR, .26, .3, (x, y, z), 'y', 14, .03); k.tube(CH, [(x + .34 * math.cos(q), y + .3 + .34 * math.sin(q), z) for q in [TAU * j / 16 for j in range(16)]], .075, 7, closed=True); put(f'chain_{i}', k)
    for n in range(1, 11):
        # A length of 3.1 m: links as thick as a wrist, and a gilt rose with a stone of enamel in it: it is a chain of office.
        k = K(16); pt.chain(k, CH, (x, y, z), (x, y + 2.62, z), .17, .05); h = y + 2.86
        for s in (-1, 1):
            with k.at((x, h, z), normal=(0, 0, s)): [k.box(CG, (.2, .2, .08), (.24 * math.cos(q), .24 * math.sin(q), .04), ch=.03, rot=(0, 0, math.degrees(q))) for q in [TAU * j / 6 for j in range(6)]]; k.lathe(EN, [(.17, .06), (.15, .12), (.08, .16), (0, .17)], axis='z', n=14)
        put(f'chain_{i}_{n}', k)

args = sys.argv[1:]; fast = '--fast' in args; dest = args[args.index('--out') + 1] if '--out' in args else 'crown/crown.glb'
N['crown'] = hp.empty('crown'); N['frame'] = hp.empty('frame', parent=N['crown']); band(); [arch(i) for i in range(1, 9)]; cloth(); orb(); hub(); [chain(i) for i in range(1, 5)]
total = sum(COUNT.values()); print('[crown]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:16])); print('[crown] joints without art:', [j for j in J if j not in N])
if '--preview' in args:
    # --state in | salt | iron | full | ring: which layers are on it for the picture.
    st = args[args.index('--state') + 1] if '--state' in args else 'in'; gone = {'in': ('bag',), 'full': ('cap',), 'salt': ('bag', 'cap', 'brim', 'rib', 'gild', 'chain'), 'iron': ('bag', 'cap', 'brim', 'rib', 'gild', 'salt', 'boot', 'band', 'skirt', 'chain'), 'ring': [n for n in J if n not in ('hub',)]}[st]
    for o in __import__('bpy').data.objects:
        if o.name.split('_')[0] in gone or o.name in gone: o.hide_render = True
    cam = [float(v) for v in args[args.index('--cam') + 1].split(',')] if '--cam' in args else (10, 6, 22); hp.preview(args[args.index('--preview') + 1], cam=cam, target=(0, 4, 0), samples=12); sys.exit()
if fast: hp.finish(ao=False); hp.export(dest)
else: hv.finish(dest, ao=20, distance=2.0)
