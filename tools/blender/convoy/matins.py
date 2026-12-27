"""The Matins and its road.  run.sh tools/blender/convoy/matins.py engine|line [--fast]  ->  convoy/matins.glb, convoy/mainline.glb
Engine: forward is -Z, origin between its two roads on the ground, rail heads at RT. It is so wide that it takes both roads of the main line (centres at x = -2.8 and 2.8).
Line: world coordinates; x 34 and 39.6 along the yard, a turnout at z 44, the sand drag at z 122 to 168. The numbers are those of src/convoy/matins.js and src/environment/sidings.js."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ykit, hp_lib as hp, math
from ykit import *
what = sys.argv[1]; FAST = '--fast' in sys.argv; hp.reset(); s = YSet('line'); BED, RT = .22, .36; G = 2.8

def engine():
    A = lambda *a, **k: s.add(rbox(*a, **k)); N = 23; Wd = 4.5; gr, cr, dk, ye = 'M_y_green', 'M_y_cream', 'M_y_dark', 'M_y_yellow'
    # Running gear: four trucks on each road, three axles each.
    for q in (-1, 1):
        for zc in (-16.4, -8.2, 8.2, 16.4):
            x = q * G
            for z in (zc - 2.0, zc, zc + 2.0):
                w = [hp.cyl(.11, 1.9, at=(x, RT + .74, z), axis='x', mat='M_y_iron', verts=12, bevel=0)]
                for e in (-1, 1): w += [hp.lathe([(.6, -.08), (.74, -.08), (.74, .06), (.79, .07), (.79, .1), (.6, .1)], at=(x + e * .75, RT + .74, z), axis='x', rot=(0, 0 if e < 0 else 180, 0), mat='M_y_rail', verts=28), hp.cyl(.62, .07, at=(x + e * .75, RT + .74, z), axis='x', mat='M_y_red', verts=26, bevel=0), hp.cyl(.2, .26, at=(x + e * .78, RT + .74, z), axis='x', mat='M_y_iron', verts=14, bevel=.02, seg=1), *[hp.cyl(.09, .09, at=(x + e * .75, RT + .74 + math.cos(t) * .42, z + math.sin(t) * .42), axis='x', mat='M_y_soot', verts=8, bevel=0) for t in (math.tau * k / 6 for k in range(6))]]
                s.node(f'WHEEL_{s.count("wheel")}', w, (x, RT + .74, z), radius=.74)
            for e in (-1, 1):   # truck side frames with springs
                X = x + e * 1.12; s.add(hp.prism([(zc - 3.1, RT + .95), (zc - 2.6, RT + .6), (zc + 2.6, RT + .6), (zc + 3.1, RT + .95), (zc + 2.9, RT + 1.35), (zc + 1.2, RT + 1.6), (zc - 1.2, RT + 1.6), (zc - 2.9, RT + 1.35)], .16, at=(X, 0, 0), plane='zy', mat='M_y_iron', bevel=.03, seg=1)); s.add([hp.box((.24, .5, .5), at=(X, RT + .74, z), mat='M_y_iron', bevel=.05, seg=1) for z in (zc - 2.0, zc, zc + 2.0)], [hp.cyl(.17, .34, at=(X, RT + 1.5 + .1, z), mat='M_y_yellow' if e == q else 'M_y_iron', verts=12, bevel=.02, seg=1) for z in (zc - 1.0, zc + 1.0)])
            A(x - 1.3, x + 1.3, RT + 1.2, RT + 1.55, zc - .5, zc + .5, dk, .04)
    # Frame: two deep girders and a deck.
    for q in (-1, 1):
        F = lambda a, b: tuple(sorted((q * a, q * b))); A(*F(4.05, 4.2), 1.95, 3.35, -N + .8, N - .8, dk, .02, grid=1.6); A(*F(3.95, 4.42), 3.25, 3.38, -N + .6, N - .6, ye, .02); A(*F(3.95, 4.4), 1.9, 2.02, -N + .6, N - .6, dk, .02); s.add([rbox(*F(4.18, 4.36), 2.02, 3.25, z - .04, z + .04, dk, .01) for z in (-21 + 2.0 * k for k in range(22))])
        s.add([rbox(*F(3.2, 4.0), .75 + RT, 1.9, z0, z1, dk, .05, seg=2) for z0, z1 in ((-3.8, -.4), (.2, 3.8))], [hp.cyl(.4, 3.0, at=(q * 4.0, 1.5, z), axis='z', mat='M_y_red', verts=20, bevel=.08, seg=2) for z in (-2.1, 2.1)]); s.small(rivets((q * 4.2, 3.12, 21), (q * 4.2, 3.12, -21), .4, (q, 0, 0), .03, dk))
        s.add(railing((q * 4.35, 3.38, N - 1.2), (q * 4.35, 3.38, -N + 1.2), 1.05, 2.2, .03, 'M_y_white', toe=False)); s.add(ladder((q * 4.45, .7, 5.2), (q * 4.45, 3.5, 5.2), .6, .33, (q, 0, 0), .1, 'M_y_white'), ladder((q * 4.45, .7, -20), (q * 4.45, 3.5, -20), .6, .33, (q, 0, 0), .1, 'M_y_white'))
    s.add(plate(-4.1, 4.1, 3.38, -N + .7, N - .7, 1.5, 'M_y_walkway', .02, .1))
    # Buffer beams: a wall at either end, striped, with two heads and a coupling jaw. The front one is the taller.
    for e, top in ((-1, 5.3), (1, 4.3)):
        Z = lambda a, b: tuple(sorted((e * a, e * b))); A(-4.7, 4.7, .75, top, *Z(N - .75, N), 'M_y_orange', .07, seg=2, grid=1.2); s.add([rbox(x - .11, x + .11, .85, top - .05, *Z(N - .1, N + .07), dk, .02) for x in (-4.55, -1.45, 1.45, 4.55)], rbox(-4.6, 4.6, top - .28, top - .02, *Z(N - .1, N + .07), dk, .02), rbox(-4.6, 4.6, .8, 1.06, *Z(N - .1, N + .07), dk, .02))
        for y in ((3.75, 4.7) if e < 0 else (3.7,)): s.small([stripes((-e * a, y, e * (N + .004)), (-e * b, y, e * (N + .004)), .8, (0, 0, e), 'hazard') for a, b in ((-4.4, -1.6), (-1.3, 1.3), (1.6, 4.4))])
        for x in (-G, G): s.add(hp.cyl(.55, .5, at=(x, 2.3, e * (N + .2)), axis='z', mat=dk, verts=26, bevel=.04, seg=1), hp.cyl(.36, .5, at=(x, 2.3, e * (N + .6)), axis='z', mat='M_y_bright', verts=22, bevel=0), hp.lathe([(0, .12), (.5, .1), (.86, .03), (.9, -.02), (.88, -.08), (.3, -.1), (0, -.1)], at=(x, 2.3, e * (N + .9)), axis='z', rot=(0, 0 if e > 0 else 180, 0), mat='M_y_iron', verts=34)); s.small(bolt_ring((x, 2.3, e * N), .74, 10, .05, .07, (0, 0, e), 'M_y_iron'))
        s.add([rbox(-.5, .5, 1.5, 2.9, *Z(N, N + .25), 'M_y_iron', .05, seg=2), rbox(-.42, -.14, 1.7, 2.7, *Z(N + .2, N + .95), 'M_y_steel', .06, seg=2), rbox(.14, .42, 1.7, 2.7, *Z(N + .2, N + .7), 'M_y_steel', .06, seg=2)]); s.add([hp.strut((x, 3.4, e * (N - 2.6)), (x, top - .3, e * (N - .7)), .3, .24, dk, .02) for x in (-3.6, -1.2, 1.2, 3.6)])
        s.add([rbox(x - .6, x + .6, .35 + RT, .85, *Z(N - .6, N - .5), dk, .02) for x in (-3.4, -1.9, 1.9, 3.4)])   # guard irons
        for x in (-4.0, 4.0): s.add(hp.cyl(.24, .16, at=(x, top + .28, e * (N - .4)), axis='z', mat=dk, verts=18, bevel=.03, seg=1), hp.cyl(.19, .02, at=(x, top + .28, e * (N - .31)), axis='z', mat='M_glow_white' if e < 0 else 'M_glow_red', verts=16, bevel=0)); s.light((x, top + .28, e * (N - .2)), 'white' if e < 0 else 'red', dir=(0, 0, e), size=3.4 if e < 0 else 1.8, intensity=1.2)
    # Engine house: long hood with doors and louvres between ribs, roof with fans and four stacks.
    h0, h1, z0, z1 = 3.38, 7.7, -20.6, -3.6; A(-3.3, 3.3, h0, h1 - .5, z0, z1, gr, .03, grid=1.2); s.add(hp.prism([(-3.3, h1 - .5), (3.3, h1 - .5), (2.5, h1), (-2.5, h1)], z1 - z0, at=(0, 0, (z0 + z1) / 2), plane='xy', mat=gr, bevel=.05)); n = 8; b = (z1 - z0) / n
    for q in (-1, 1):
        yaw = (q, 0, 0); F = lambda a, c: tuple(sorted((q * a, q * c))); A(*F(3.29, 3.33), 4.85, 5.35, z0 + .02, z1 - .02, cr, .008, grid=1.5)
        for i in range(n):
            zc = z0 + b * (i + .5); s.add(rbox(*F(3.28, 3.4), h0, h1 - .5, z0 + b * i - .05, z0 + b * i + .05, gr, .012)); s.add([rbox(*F(3.3, 3.37), h0 + .15, 4.7, zc + c - .44, zc + c + .44, gr, .025) for c in (-.5, .5)], [hp.box((.05, .22, .06), at=(q * 3.4, 4.1, zc + c * .12), mat='M_y_bright', bevel=.01, seg=1) for c in (-1, 1)])
            s.add(louvre((q * 3.32, 6.25, zc), b - .5, 1.3, yaw, 9, dk, gr, .05)) if i not in (3, 4) else None
        s.small(sign('st_matins', (q * 3.33, 6.28, z0 + b * 4), yaw, height=1.35, offset=.03))
    A(-3.35, 3.35, h1 - .62, h1 - .5, z0 - .02, z1, dk, .02); s.add([rbox(-2.5, 2.5, h1 - .02, h1 + .1, z - .07, z + .07, dk, .01) for z in (z0 + b * i for i in range(n + 1))])
    for i, z in enumerate((-18.4, -15.6, -12.8)): s.add(hp.cyl(1.05, .3, at=(0, h1 + .15, z), mat=gr, verts=30, bevel=.04, seg=1), hp.cyl(.98, .02, at=(0, h1 + .3, z), mat='M_dark', verts=30, bevel=0), *[hp.tube([(math.cos(t) * 1.0, h1 + .34, z + math.sin(t) * 1.0), (-math.cos(t) * 1.0, h1 + .34, z - math.sin(t) * 1.0)], .02, 'M_y_steel', 5, caps=False) for t in (0, .52, 1.05, 1.57, 2.09, 2.62)], hp.torus(.6, .02, at=(0, h1 + .34, z), mat='M_y_steel', seg=24, sides=5))
    for x in (-1.5, 1.5):
        for z in (-9.6, -6.6): s.add(hp.lathe([(.5, 0), (.5, .15), (.36, .3), (.36, 1.7), (.46, 1.78), (.46, 2.0), (.38, 2.0), (.34, 1.0)], at=(x, h1 - .1, z), mat='M_y_iron', verts=22)); s.emit('smoke', (x, h1 + 1.95, z), scale=.8) if z < -9 else None
    s.add(louvre((0, 5.4, z0), 5.2, 3.0, (0, 0, -1), 12, dk, gr, .08), [hp.cyl(.42, .3, at=(x, 7.0, z0 - .05), axis='z', mat=dk, verts=24, bevel=.04, seg=1) for x in (-.55, .55)], [hp.cyl(.35, .03, at=(x, 7.0, z0 - .21), axis='z', mat='M_glow_white', verts=22, bevel=0) for x in (-.55, .55)]); [s.light((x, 7.0, z0 - .3), 'white', dir=(0, 0, -1), size=5.5, intensity=1.7) for x in (-.55, .55)]
    # Cab: a blockhouse, slits for windows all round, horns on the roof.
    c0, c1, t = -3.4, 4.0, 9.1; A(-4.0, 4.0, h0, t - .4, c0, c1, gr, .06, seg=2, grid=1.1); A(-4.15, 4.15, t - .42, t - .1, c0 - .3, c1 + .3, cr, .06, seg=2, grid=1.4); A(-3.4, 3.4, t - .1, t, c0 + .3, c1 - .3, dk, .03); A(-4.03, 4.03, 5.0, 5.5, c0 - .03, c1 + .03, cr, .01, grid=1.2)
    for q in (-1, 1):
        s.add(rbox(*sorted((q * 3.98, q * 4.02)), 6.9, 7.8, c0 + .7, c1 - .7, 'M_glass', 0), *[rbox(*sorted((q * 3.96, q * 4.1)), 6.75, 7.95, z - .09, z + .09, gr, .02) for z in (c0 + .7 + (c1 - c0 - 1.4) * k / 5 for k in range(6))], rbox(*sorted((q * 3.96, q * 4.14)), 7.8, 7.98, c0 + .5, c1 - .5, gr, .02), rbox(*sorted((q * 3.96, q * 4.12)), 6.72, 6.9, c0 + .5, c1 - .5, gr, .02)); board(s, 'matins_no', (q * 4.03, 6.1, .3), (q, 0, 0), .85); s.small(sign('company', (q * 4.03, 4.3, .3), (q, 0, 0), height=.75, offset=.02)); s.add(rbox(*sorted((q * 4.0, q * 4.06)), 3.5, 5.7, 2.5, 3.4, gr, .03))
    for z, e in ((c0, -1), (c1, 1)): s.add(rbox(-3.3, 3.3, 7.85, 8.5, *sorted((z, z + e * .02)), 'M_glass', 0) if e < 0 else rbox(-3.3, 3.3, 6.9, 7.9, *sorted((z, z + e * .02)), 'M_glass', 0), *[rbox(x - .08, x + .08, 6.8 if e > 0 else 7.8, 8.0 if e > 0 else 8.55, *sorted((z, z + e * .1)), gr, .02) for x in (-3.3, -1.65, 0, 1.65, 3.3)])
    for x, y in ((-1.0, 0), (0, .25), (1.0, 0)): s.add(hp.lathe([(.06, 0), (.09, .3), (.16, .75), (.42, 1.1), (.44, 1.1), (.18, .72)], at=(x, t + .4 + y, .8), axis='z', rot=(0, 180, 0), mat='M_y_brass', verts=20), hp.strut((x, t - .05, .6), (x, t + .36 + y, .6), .09, .09, dk, .01))
    beacon(s, (-2.8, t, -2.2), 'red', kind='blink', size=3); beacon(s, (2.8, t, 2.6), 'red', kind='blink', size=3); s.add(hp.tube([(3.0, t - .1, -1.5), (3.0, t + 2.2, -1.5)], .03, 'M_y_steel', 6))
    # Rear: cast ballast blocks, strapped down. It is weight that it was built for.
    k = 5; zz = 4.6; d = 3.35
    for i in range(k):
        a = zz + d * i
        for y0, y1, w in ((3.4, 4.75, 3.7), (4.78, 6.1, 3.5)) + (((6.13, 7.1, 3.1),) if i in (0, 1, 2) else ()):
            s.add(rbox(-w, w, y0, y1, a + .05, a + d - .05, 'M_y_concrete', .06, seg=2, grid=1.2)); s.add([hp.torus(.16, .035, at=(x, y1 + .03, a + d / 2), axis='x', mat='M_y_iron', seg=14, sides=6) for x in (-w * .6, w * .6)] if y0 > 4 else [])
        top = 7.1 if i < 3 else 6.1; w = 3.1 if i < 3 else 3.5; s.add([rbox(-w - .05, w + .05, top, top + .06, a + e - .12, a + e + .12, ye, .01) for e in (d * .25, d * .75)], [rbox(*sorted((q * (3.7), q * (3.78))), 3.4, 6.15, a + e - .12, a + e + .12, ye, .01) for q in (-1, 1) for e in (d * .25, d * .75)])
        for q in (-1, 1): s.small(sign('perway' if i % 2 else 'stop', (q * 3.7, 4.1, a + d / 2), (q, 0, 0), height=.35 if i % 2 else .7, offset=.01))
    s.export('convoy/matins.glb', samples=6 if FAST else 16, distance=4)

def line():
    X = (34.0, 39.6); Z0, Z1 = -204, 164; F0, C, W = 44, 66, 18; ss = lambda k: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, k))); bank = lambda z: 2.6 * ss((z + 196) / 34) * (1 - ss((z + 58) / 92))   # the line stands on a bank beside the arena, so that what is on it shows over the wall
    bend = lambda z: W * (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (z - F0) / C)))
    prof = [(-3.6 - G, -.05), (-2.2 - G, BED), (-G, BED + .01), (0, BED - .05), (G, BED + .01), (2.2 + G, BED), (3.6 + G, -.05)]
    def bed(z0, z1, f, lift=0):
        n = round((z1 - z0) / 1.5); vs = []
        for i in range(n + 1):
            z = z0 + (z1 - z0) * i / n; k = min(1, (z - Z0) / 12, (Z1 - z) / 12); q = [(prof[j][0] + (prof[j + 1][0] - prof[j][0]) * t, prof[j][1] + (prof[j + 1][1] - prof[j][1]) * t) for j in range(6) for t in ((0, .5) if j in (0, 5) else (0, .34, .67))] + [prof[-1]]
            h = bank(z); vs += [(36.8 + f(z) + a * (1 if abs(a) < 6.3 else 1 + h / 6.4), (b * max(k, .1) + lift + RR.uniform(-.012, .012) + h) if abs(a) < 6.3 else -.05, z) for a, b in q]
        m = len(vs) // (n + 1); s.add(mesh(vs, [(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)], 'M_y_ballast', sharp=180))
    bed(Z0, Z1, lambda z: 0); bed(F0 - 2, 130, bend, -.004); s.lines = [[(x, Z0), (x, Z1)] for x in X] + [[(x + bend(z), z) for z in range(F0, 125, 4)] for x in X]
    for x in X:
        for q in (-.75, .75): rail(s, [(x + q, z) for z in range(Z0, Z1 + 1, 4)], [BED + .02 + bank(z) for z in range(Z0, Z1 + 1, 4)]); rail(s, [(x + q + bend(F0 + 1.6 * i), F0 + 1.6 * i) for i in range(1, 54)], BED + .02)
        rows = []; z = Z0 + .3
        while z < Z1: rows.append((x - 1.3 + RR.uniform(-.05, .05), x + 1.3, z - .125, z + .125, BED - .05 + bank(z), BED + .025 + bank(z))); z += .66
        s.add(bars(rows, BED - .05, BED + .025, 'M_y_wood')); z = F0 + 14
        while z < 128: yaw = math.degrees(math.atan2(bend(z + .5) - bend(z - .5), 1)); s.add(hp.box((2.6, .07, .25), at=(x + bend(z), BED - .008, z), rot=(0, yaw, 0), mat='M_y_wood', bevel=0)); z += .66
    # The sand drag: a bed of sand between timber walls, rising to a bank at the end.
    cx, a, b, w = 36.8 + W, 122, 174, 6.6; nx, nz = 24, 80; vs = []; rr = random.Random(4)
    H = lambda u, z: (lambda t: (.12 + 2.1 * min(1, t * 2.4) ** 1.4 + 2.2 * max(0, t - .55) / .3) * (1 - (.55 + .45 * ss((z - 160) / 6)) * abs(u) ** 2.4) * (1 - ss((t - .84) / .16)))((z - a) / (b - a)) - .12 * (z > b - .5) + .28 * float(F1([u * w * .6], [z * .6])[0]) * min(1, (z - a) / 5) + .1 * float(F2([u * w * .5], [z * .5])[0]) * min(1, (z - a) / 3)
    vs = [(cx + w * (2 * i / nx - 1), H(2 * i / nx - 1, a + (b - a) * j / nz) + .06, a + (b - a) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; s.add(mesh(vs, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], 'M_y_sandheap', sharp=180))
    for q in (-1, 1):
        n = 14
        for i in range(n + 1): z = a + 1 + (b - a - 9) * i / n; s.add(timber((.3, 2.5, .3), (cx + q * (w + .2), 1.15, z), (0, 0, RR.uniform(-3, 3) - q * 2)))
        for i in range(n): z0 = a + 1 + (b - a - 9) * i / n; s.add([timber((.1, .3, (b - a - 8) / n - .04), (cx + q * (w + .02), .2 + .33 * k, z0 + (b - a - 9) / n / 2), new=k % 3 == 1) for k in range(2 + min(4, i // 2))])
    s.add([hp.lathe([(.001, h), *[(r, y) for r, y in ((1.2, h * .75), (2.4, h * .3), (3.4, 0), (3.6, -.1))]], at=(cx + x, 0, z), mat='M_y_sandheap', verts=18) for x, z, h in ((10.5, 140, 1.5), (11.5, 150, 1.1), (-11, 158, 1.3))])
    board(s, 'sand_drag', (cx - 8.2, 2.6, a - 1), (0, 0, -1), 1.1, posts=3); board(s, 'sand_drag', (cx + 8.2, 2.6, a - 1), (0, 0, -1), 1.1, posts=3); board(s, 'limit', (30, 2.4, F0 - 4), (0, 0, -1), .9, posts=2.4); board(s, 'whistle', (44.6, 4.4, -72), (0, 0, -1), .9, posts=4.4)
    for z in range(-180, 120, 38):   # posts along the line
        h = bank(z) * .8; s.add(hp.tube([(43.6, 0, z), (43.6, 8.5 + h, z), (41.4, 9.0 + h, z)], .08, 'M_y_green', 8, fillet=.8), hp.lathe([(.05, .2), (.12, .08), (.4, -.08), (.38, -.1)], at=(41.2, 8.95 + h, z), mat='M_y_green', verts=14), rbox(43.25, 43.95, -.1, .5 + h, z - .35, z + .35, 'M_y_concrete', .04))
    s.export('convoy/mainline.glb', samples=4 if FAST else 10, distance=2.5)
{'engine': engine, 'line': line}[what]()
