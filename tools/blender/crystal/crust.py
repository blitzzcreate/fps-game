"""What the current leaves on Basin Nine and on the pan fields: crust.   (run by model.py)
Node `halt`, in the frame of that section: crystal on the stove, the table and what lies on it, the chairs, the handrail of the halt, the sill of the canteen, the pylon. Node `works`: on every pipe of the brine works, thickest underneath, and round the pans and the posts. It comes from the works on the flats, so what lies towards -z has it first.
Node `halt_props`: the stove (the canteen has carried it out) and the handrail, which the town has never had; ordinary materials. Node `halt_awning`: the big awning over the table, for the rain. Nodes `tuft_1..8`: small clusters for the game to set along a pan that has been live.
Places come from town.py and breakfast.py."""
from ckit import *
TD = LAYOUT['townY']; HALT, WORKS = (next(c for c in LAYOUT['cars4'] if c['id'] == n) for n in ('halt', 'works')); C_ = lambda S, n: next(c for c in S['colliders'] if c['name'] == n)
T1 = ext(C_(HALT, 'table_1')); CX, CZ, TOP = (T1[0] + T1[1]) / 2, (T1[4] + T1[5]) / 2, T1[3]; STOVE = (-3.72, 24.05); RAIL = [[(7.32, TD, 19.45), (7.32, 1.30, 22.08), (7.08, 1.30, 22.4), (7.08, 1.30, 27.45)]]
RIM = lambda c, q, n, h: [(c[0] + q * math.cos(TAU * i / n), h, c[2] + q * math.sin(TAU * i / n)) for i in range(n + 1)]

class Growth:
    def __init__(s, seed): s.r = random.Random(seed); s.C = []
    def on(s, p, n, size, at, steps=3, k=22): s.C += stair(s.r, p, n, size, min(.98, max(.02, at + s.r.uniform(-.05, .05))), k, steps)
    def tube(s, pts, rad, per, size, at, under=.55, steps=3, sleeve=False):
        """Along a pipe: at is a function of the point, or two numbers from end to end."""
        pts = [V(p) for p in pts]; L = [(b - a).length for a, b in zip(pts, pts[1:])]; T = sum(L); run = 0
        for (a, b), l in zip(zip(pts, pts[1:]), L):
            d = (b - a) / l; u = d.orthogonal().normalized(); w = d.cross(u); bunch = s.r.uniform(0, 9)
            for i in range(max(1, round(l * per))):
                t = (i + s.r.random()) / max(1, round(l * per)); q = a.lerp(b, t); thick = .55 + .9 * max(0, math.sin(t * l * 2.1 + bunch)) ** 2 * s.r.uniform(.6, 1.2); g = s.r.uniform(0, TAU); n = u * math.cos(g) + w * math.sin(g)
                if s.r.random() < under and abs(d.y) < .8: n = (n * .5 + V((0, -1, 0))).normalized()
                n = (n - d * n.dot(d)).normalized(); s.on(q + n * rad, n + d * s.r.uniform(-.2, .2), size * thick * s.r.uniform(.6, 1.15), at(q) if callable(at) else lerp(*at, (run + l * t) / T), steps)
            t = s.r.uniform(0, .2)   # and a sleeve of blocks right round it, broken here and there: the crust the others stand on
            while sleeve and t < l - .05:
                e = min(l - t, s.r.uniform(1.0, 3.6) * max(rad, .03) * 1.5); m = a + d * (t + e / 2); up = V((0, 1, 0)) if abs(d.y) < .8 else V((1, 0, 0)); x = d.cross(up).normalized(); B = Matrix((x, d, d.cross(x) * -1)).transposed(); B = B if B.determinant() > 0 else Matrix((x, d, d.cross(x))).transposed(); k = s.r.uniform(.84, 1.12)
                s.C.append(Cube(m - (V((0, 1, 0)) * rad * s.r.uniform(.05, .3) if abs(d.y) < .8 else V()), (rad * k, e / 2, rad * k * s.r.uniform(.9, 1.15)), B @ turned(0, s.r.uniform(-9, 9), 0) @ near(s.r, 2), min(.98, max(.02, (at(m) if callable(at) else lerp(*at, (run + t) / T)) + s.r.uniform(-.03, .06))))); t += e + (s.r.uniform(.0, .35) ** 2 * 9 * rad if s.r.random() < .6 else 0) + (s.r.uniform(.2, 1.1) if s.r.random() < .16 else 0)
            run += l
    def disc(s, c, q0, q1, n, size, at, up=(0, 1, 0), steps=2):
        for _ in range(n): a = s.r.uniform(0, TAU); q = math.sqrt(lerp(q0 * q0, q1 * q1, s.r.random())); s.on((c[0] + q * math.cos(a), c[1], c[2] + q * math.sin(a)), up, size * s.r.uniform(.5, 1.2), at + .2 * s.r.random(), steps)

def stove(y):
    """Two rings and an oven, on four feet, with the coffee on it."""
    x, z = STOVE; I, D = 'M_b_iron', 'M_b_dark'
    with y.at((x, TD, z), (0, -24, 0)):
        y.box(I, -.30, .30, .20, .66, -.20, .20, .02, 'b'); y.box(I, -.34, .34, .66, .70, -.24, .24, .012); y.box(D, -.25, .10, .28, .60, .200, .206, 0, 'k'); y.box(I, -.23, .08, .30, .58, .20, .222, .008, 'k'); y.box('M_brass', -.19, .04, .53, .545, .235, .25, .004)
        for g in (-1, 1): y.beam((-.16 + (g + 1) * .0, .53 + .0, .22), (-.16, .54, .242), .012, .012, 'M_brass') if g < 0 else None; y.turn(I, [(.105, .70), (.105, .715), (.085, .715), (.085, .702)], (g * .15, 0, 0), 14); y.turn(D, [(.004, .704), (.085, .7035)], (g * .15, 0, 0), 14)
        for i in range(3): y.cyl('M_brass', .018, 0, .022, (.19, .55 - i * .10, .20), 8, axis='z', caps='b')
        for a in (-1, 1):
            for b in (-1, 1): y.turn(I, [(.03, 0), (.018, .05), (.026, .21)], (a * .26, 0, b * .16), 7, caps='a')
        y.tube(I, [(.27, .70, -.18), (.27, 1.06, -.18), (.27, 1.12, -.20), (.27, 1.14, -.36)], .042, 9, False)
        y.turn('M_b_blue', [(.085, .716), (.098, .75), (.092, .86), (.066, .90), (.03, .912), (.012, .915), (.016, .935), (.004, .945)], (-.15, 0, 0), 14); y.tube('M_b_blue', [(-.235, .80, 0), (-.29, .84, 0), (-.31, .895, 0)], .014, 6); y.tube(I, [(-.075, .89, 0), (-.03, .87, 0), (-.035, .80, 0), (-.065, .775, 0)], .008, 5)
def rail(y):
    for line in RAIL:
        for h, r in ((1.02, .024), (.55, .018)): y.tube('M_b_iron', [(p[0], p[1] + h, p[2]) for p in line], r, 7)
        for a, b in zip(line, line[1:]):
            l = math.dist(a, b); n = max(1, round(l / 1.3))
            for i in range(n + 1): p = V(a).lerp(V(b), i / n); y.cyl('M_b_iron', .021, p.y - .02, p.y + 1.02, (p.x, 0, p.z), 7, caps=''); y.cyl('M_b_iron', .05, p.y, p.y + .015, (p.x, 0, p.z), 8, caps='b')
def awning(y):
    """Red and cream, from the wall of the canteen over the table to two poles in the street; wet, so it hangs a little."""
    x0, x1, z0, z1, h0, h1 = -8.18, -3.35, 23.15, 26.55, 3.42, 2.62; n = 10; w = (z1 - z0) / n; H = lambda u, v: lerp(h0, h1, u) - .10 * math.sin(math.pi * u) * (.6 + .4 * math.sin(math.pi * v))
    for i in range(n):
        m = 'M_b_red' if i % 2 else 'M_b_cream'; a, b = i / n, (i + 1) / n
        for up in (1, -1): y.sheet(m, lambda u, v: (lerp(x0, x1, u), H(u, lerp(a, b, v)) + .004 * up, z0 + (z1 - z0) * lerp(a, b, v)), 7, 1, (0, up, 0))
        for g in (1, -1): y.add(m, [(x1 + .004 * g, h1, z0 + w * i), (x1 + .004 * g, h1, z0 + w * (i + 1)), (x1 + .012 + .004 * g, h1 - .17, z0 + w * (i + .85)), (x1 + .02 + .004 * g, h1 - .23, z0 + w * (i + .5)), (x1 + .012 + .004 * g, h1 - .17, z0 + w * (i + .15))], [[0, 1, 2, 3, 4][::-g]])
    for z in (z0 + .04, (z0 + z1) / 2, z1 - .04): y.beam((x0, h0 - .05, z), (x1, h1 - .05, z), .035, .05, RAW)
    y.beam((x1 - .02, h1 - .04, z0), (x1 - .02, h1 - .04, z1), .05, .06, RAW)
    for z in (z0 + .06, z1 - .06): y.cyl(RAW, .035, TD, h1 - .04, (x1 - .03, 0, z), 8); y.box('M_b_iron', x1 - .13, x1 + .07, TD, TD + .05, z - .10, z + .10, .01, 'b')

def halt(y):
    G = Growth(31); r = G.r; x, z = STOVE; B = turned(0, -24, 0); S = lambda a, h, b: V((x, TD, z)) + B @ V((a, h, b))
    # the stove first: from its feet up, the edge of its top, round the rings, up the flue
    for a in (-1, 1):
        for b in (-1, 1): [G.on(S(a * .26 + r.uniform(-.05, .05), r.uniform(0, .20), b * .16 + r.uniform(-.05, .05)), (a, r.uniform(-.2, .8), b), .07 * r.uniform(.6, 1.3), .03) for _ in range(6)]
    for p, q, n, m in (((-.34, .24), (.34, .24), (0, -.3, 1), 26), ((-.34, -.24), (.34, -.24), (0, -.3, -1), 16), ((-.34, -.24), (-.34, .24), (-1, -.3, 0), 14), ((.34, -.24), (.34, .24), (1, -.3, 0), 14)): [G.on(S(lerp(p[0], q[0], t), r.uniform(.655, .70), lerp(p[1], q[1], t)), B @ V(n), .052 * r.uniform(.5, 1.5), .10 + .1 * r.random()) for t in (r.random() for _ in range(m))]
    for g in (-1, 1): [G.on(S(g * .15 + .108 * math.cos(a), .705, .108 * math.sin(a)), (math.cos(a), .8, math.sin(a)), .034 * r.uniform(.6, 1.3), .16, 2) for a in (r.uniform(0, TAU) for _ in range(11))]
    G.tube([S(.27, .70, -.18), S(.27, 1.06, -.18), S(.27, 1.14, -.34)], .042, 34, .055, (.14, .36)); [G.on(S(-.24, h, 0) + V((r.uniform(-.02, .02), 0, r.uniform(-.03, .03))), B @ V((-1, -.5, r.uniform(-.6, .6))), .028, .2, 2) for h in (.74, .77, .80, .83, .86)]; [G.on(S(r.uniform(-.3, .3), .20, .2), B @ V((0, -.8, 1)), .05, .07) for _ in range(9)]
    # over the street from there to the table, in a tongue
    for i in range(34): t = r.random(); G.on((lerp(x, CX + .3, t) + r.uniform(-.16, .16), TD, lerp(z, CZ - .1, t) + r.uniform(-.14, .14)), (r.uniform(-.3, .3), 1, r.uniform(-.3, .3)), .06 * r.uniform(.4, 1.4), .10 + .2 * t, 2)
    # the table: hem, rim, round the pot, the cups, the plates and the pan, along the forks
    for i in range(64): a = TAU * i / 64 + r.uniform(-.04, .04); k = .5 + .5 * math.cos(a + .5); G.on((CX + .452 * math.cos(a), TD + .13 + .03 * math.cos(a * 4) + r.uniform(0, .07), CZ + .452 * math.sin(a)), (math.cos(a), -.5, math.sin(a)), .05 * r.uniform(.5, 1.4), .24 + .16 * (1 - k), 3)
    for i in range(44): a = r.uniform(0, TAU); k = .5 + .5 * math.cos(a + .5); G.on((CX + .43 * math.cos(a), TOP - r.uniform(0, .02), CZ + .43 * math.sin(a)), (math.cos(a), r.uniform(-.5, .5), math.sin(a)), .034 * r.uniform(.5, 1.4), .34 + .2 * (1 - k), 3)
    pot = (CX + .02, TOP, CZ + .02); G.disc(pot, .068, .10, 20, .036, .42, steps=3); G.tube([(CX + .09, TOP + .05, CZ + .02), (CX + .15, TOP + .10, CZ + .02), (CX + .08, TOP + .17, CZ + .02)], .010, 70, .020, (.48, .60), .3, 2); [G.on((pot[0] + q * math.cos(a), TOP + h, pot[2] + q * math.sin(a)), (math.cos(a), .2, math.sin(a)), .026 * r.uniform(.6, 1.3), .5 + h, 2) for q, h, a in ((lerp(.085, .058, r.random()) * .97, r.uniform(.03, .2), r.uniform(0, TAU)) for _ in range(24))]
    for px, pz in ((-.04, .22), (.06, -.24)): [G.on((CX + px + .037 * math.cos(a), TOP + .064, CZ + pz + .037 * math.sin(a)), (math.cos(a), .8, math.sin(a)), .013 * r.uniform(.7, 1.4), .55, 2, 30) for a in (TAU * i / 11 + r.uniform(-.2, .2) for i in range(11))]; G.disc((CX + px, TOP, CZ + pz), .028, .045, 9, .020, .5)
    for px, pz in ((-.2, .12), (.2, -.14)): [G.on((CX + px + .12 * math.cos(a), TOP + .02, CZ + pz + .12 * math.sin(a)), (math.cos(a), .5, math.sin(a)), .021 * r.uniform(.6, 1.5), .46, 2) for a in (TAU * i / 20 + r.uniform(-.1, .1) for i in range(20)) if r.random() < .8]
    q = (CX + .235, 0, CZ + .20); [G.on((q[0] + .106 * math.cos(a), TOP + .028, q[2] + .106 * math.sin(a)), (math.cos(a), .4, math.sin(a)), .024 * r.uniform(.6, 1.5), .40, 2) for a in (TAU * i / 18 + r.uniform(-.1, .1) for i in range(18))]; d = V((math.cos(math.radians(38)), 0, -math.sin(math.radians(38)))); G.tube([V((q[0], TOP + .03, q[2])) + d * .10, V((q[0], TOP + .05, q[2])) + d * .27], .009, 90, .022, (.42, .5), .3, 2)
    for fx, fz in ((-.36, .1), (-.05, .1), (.05, -.16), (.36, -.12)): G.tube([(CX + fx, TOP + .006, CZ + fz - .08), (CX + fx, TOP + .006, CZ + fz + .08)], .003, 60, .014, (.5, .6), 0, 2)
    # the chairs: their feet, up their tubes and under their slats
    for at, turn in (((CX + .03, TD, CZ + .86), 7), ((CX - .04, TD, CZ - .84), 176)):
        R = turned(0, turn, 0); W = lambda *p: V(at) + R @ V(p)
        for g in (-1, 1):
            G.tube([W(g * .19, 0, -.2), W(g * .185, .44, -.17)], .012, 24, .034, (.40, .66)); G.tube([W(g * .20, 0, .25), W(g * .185, .45, .12)], .012, 24, .034, (.40, .66)); G.tube([W(g * .19, .5, .19), W(g * .18, .86, .25)], .012, 26, .026, (.62, .8), .2, 2); G.disc(W(g * .19, 0, -.2), 0, .09, 7, .05, .38); G.disc(W(g * .20, 0, .25), 0, .09, 7, .05, .38)
        G.tube([W(-.2, .462, -.19), W(.2, .462, -.19)], .006, 40, .026, (.62, .7), 1, 2); G.tube([W(-.18, .86, .25), W(.18, .86, .25)], .012, 34, .022, (.7, .8), .5, 2)
    # the handrail of the halt, from the far end on; the sill of the canteen; the pylon in the street
    for line in RAIL:
        for h, rr, s in ((1.02, .024, .062), (.55, .018, .048)): G.tube([(p[0], p[1] + h, p[2]) for p in line], rr, 10, s, (.05, .82), sleeve=True)
        for a, b in zip(line, line[1:]):
            n = max(1, round(math.dist(a, b) / 1.3))
            for i in range(n + 1): p = V(a).lerp(V(b), i / n); G.disc(p, .02, .12, 6, .075, .1 + .5 * (p.z - 19) / 8.5, steps=3); G.tube([p, p + V((0, .5, 0))], .021, 9, .05, (.1 + .5 * (p.z - 19) / 8.5, .3 + .5 * (p.z - 19) / 8.5), 0)
    for a, b in ((18.0, 20.7), (22.5, 25.2)): [G.on((-8.13, TD + .74, zz), (1, -.9, 0), .06 * r.uniform(.4, 1.4), .3 + .5 * (zz - 18) / 7) for zz in (r.uniform(a, b) for _ in range(18))]
    p = C_(HALT, 'pylon_a1'); a0, a1, b0, _, c0, c1 = ext(p) if p['type'] == 'box' else (p['c'][0] - p['r'], p['c'][0] + p['r'], p['c'][1] - p['h'] / 2, 0, p['c'][2] - p['r'], p['c'][2] + p['r']); mx, mz = (a0 + a1) / 2, (c0 + c1) / 2; w = (a1 - a0) / 2
    for i in range(44): a = r.uniform(0, TAU); d = V((math.cos(a), 0, math.sin(a))); k = w / max(abs(d.x), abs(d.z)); G.on(V((mx, TD, mz)) + d * k, d + V((0, .9, 0)), .15 * r.uniform(.4, 1.3), .05 + .1 * r.random())
    print('  halt:', emit(y, G.C)); y.node('halt')

def works(y):
    G = Growth(47); r = G.r; W = 3.42; at = lambda p: .04 + .80 * (p.z + 15) / 37
    # the pipes of town.py, works()
    for pts, rad in (([(-8.7, W, 22), (-8.7, W, -9.6), (-8.7, W, -13), (-5, W + .1, -13), (-5, W + .1, -14.7)], .13), ([(-7.85, W + .06, 21.6), (-7.85, W + .06, -12.4)], .07), ([(-7.4, W, -2.5), (7.4, W, -2.5)], .1), ([(-7.4, W + .04, -1.75), (7.4, W + .04, -1.75)], .06), ([(13.0, W, 6), (13.0, W, -12)], .12), ([(12.1, W + .05, 6), (12.1, W + .05, -9.4)], .06)): G.tube(pts, rad, 5.2 if rad > .08 else 3, .05 + rad * .85, at, .62, sleeve=True)
    for x, z, dx in ((-8.7, 15.6, 1), (-8.7, 2.6, 1), (13.0, 1.6, -1), (13.0, -4, -1)):
        e = x + dx * 1.5; G.tube([(x, W - .1, z), (x, W - .6, z), (e, W - .6, z), (e, TD + .5, z)], .06, 8, .12, lambda p: at(p) + .10 * (W - p.y) / 3, sleeve=True); [G.on((x + dx * .85 + r.uniform(-.14, .14), W - .6 + r.uniform(-.1, .1), z + r.uniform(-.12, .12)), (r.uniform(-1, 1), r.uniform(-1, .3), r.uniform(-1, 1)), .11, at(V((0, 0, z)))) for _ in range(9)]; G.disc((e, TD + .03, z), .03, .42, 12, .14, at(V((0, 0, z))) + .1, steps=3)
    for x in (-4.9, 4.9): [G.on((x + r.uniform(-.2, .2), W + r.uniform(-.14, .14), -2.5 + r.uniform(-.14, .14)), (r.uniform(-1, 1), r.uniform(-1, .3), r.uniform(-1, 1)), .13, at(V((0, 0, -2.5)))) for _ in range(10)]
    for c in WORKS['colliders']:
        if c['kind'] == 'pillar':
            a0, a1, b0, b1, c0, c1 = ext(c); m = V(((a0 + a1) / 2, TD, (c0 + c1) / 2))
            if m.z < -10: continue
            for _ in range(13): a = r.uniform(0, TAU); d = V((math.cos(a), 0, math.sin(a))); k = (a1 - a0) / 2 / max(abs(d.x), abs(d.z)); h = r.random() ** 2.2 * 1.1; G.on(m + d * k + V((0, h, 0)), d + V((0, .5, 0)), .13 * r.uniform(.5, 1.2) * (1 - h * .45), at(m) + .12 * h)
        elif c['kind'] == 'pan':
            a0, a1, _, _, c0, c1 = ext(c); L = 2 * (a1 - a0 + c1 - c0)
            for _ in range(round(L * 1.9)):
                t = r.uniform(0, L); p, n = ((a0 + t, c0), (0, 1)) if t < a1 - a0 else ((a1, c0 + t - (a1 - a0)), (-1, 0)) if t < L / 2 else ((a1 - (t - L / 2), c1), (0, -1)) if t < L / 2 + a1 - a0 else ((a0, c1 - (t - L / 2 - (a1 - a0))), (1, 0)); q = r.random() ** 2 * .5; G.on((p[0] + n[0] * q, TD + .035, p[1] + n[1] * q), (r.uniform(-.3, .3), 1, r.uniform(-.3, .3)), .12 * r.uniform(.4, 1.3), at(V((0, 0, p[1]))) + .05 + .2 * q, 3)
    print('  works:', emit(y, G.C, TD)); y.node('works')

def tufts(y):
    """A handful of salt for the edge of a pan: its origin is on the floor, its back (+z) against the bank. Few triangles, there are hundreds."""
    for k in range(8):
        G = Growth(70 + k); r = G.r
        for i in range(2 + k % 3): G.C += [Cube((r.uniform(-.16, .16), .0, r.uniform(-.10, .02)), V((1, r.uniform(.6, 1.25), r.uniform(.7, 1.2))) * r.uniform(.022, .062), near(r, 16) @ turned(0, r.uniform(0, 90), 0), 0)]
        for c in G.C[1:]: c.own = False
        print(f'  tuft_{k + 1}:', emit(y, G.C, -.02)); y.node(f'tuft_{k + 1}')
def make(y=None):
    y = y or Yard(9); halt(y); works(y); tufts(y); stove(y); rail(y); y.node('halt_props'); awning(y); y.node('halt_awning')
