"""The four sections of the Underwriter, each with its piece of the hull.  run.sh tools/blender/ship/ship.py stern|keel|back|bow [--fast | --nobake]   ->  convoy/ship_<section>.glb
Not in here: cells that move, panels, blisters, streamers, needles, ballast (parts.py and src/convoy/shipart.js), tail and nose (ends.py), the mast above one metre, beam, pans, lantern and the leaves of the belly doors (src/underwriter)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = ASet(SEC); C = CAR[SEC]; W, _, L = C['size']; ZC, LOFT = C['at'][2], C['at'][1]; H = Hull(LOFT, ZC); K = lambda k: tkit.cols(SEC, k); q = random.Random(SEC); M = {m['name']: m for m in C['markers']}; Y0, Y1 = AD, AD + ST; WZ = lambda z: z + ZC
def belly(x, z=0, d=-.05):
    """Height of the cloth under a point of the section."""
    lo, hi = 90.0, 180.0; x = abs(x)
    for _ in range(40):
        m = (lo + hi) / 2
        if radius(m, WZ(z)) * math.sin(math.radians(m)) > x: lo = m
        else: hi = m
    return AX + (radius(hi, WZ(z)) + d) * math.cos(math.radians(hi)) - LOFT
def back_y(x, z=0): R = hull_r(WZ(z)); return AX + math.sqrt(max(0, R * R - x * x)) - LOFT
def side_x(y, z=0): a = H.angle(y, WZ(z)); return radius(a, WZ(z)) * math.sin(math.radians(a))

# ── what every section has
for c in C['colliders']:
    k = c['kind']
    out = SEC == 'keel' and c['c'][0] > 15.7
    if k == 'deck' and c['surface'] == 'grate': s.outside(lambda: walk(s, SEC, c)) if out else walk(s, SEC, c)
    elif k == 'rail': s.outside(lambda: rail(s, c)) if out else rail(s, c)
    elif k == 'saltblock': block(s, c)
    elif k == 'cowl': cowl(s, c)
    elif k == 'ladder': steps(s, c)
    elif k == 'rack': rack(s, c)
    elif k == 'screen': screen(s, c)
    elif k == 'pillar': x0, x1, a, b, z0, z1 = ext(c); s.add(rbox(x0 + .03, x1 - .03, a, b, z0 + .03, z1 - .03, SLATE, .02, grid=1), rbox(x0 - .06, x1 + .06, a, a + .03, z0 - .06, z1 + .06, ALU, 0), rbox(x0 - .04, x1 + .04, b - .16, b, z0 - .04, z1 + .04, ALU, 0))
    elif k == 'door': gate(s, c, 'door')
for c in C['cells']: lane(s, SEC, c)
for m in C['markers']:
    if m['type'] == 'climb': hatch(s, m['p'][0], m['p'][2], m['p'][1])
    elif m['type'] == 'anchor': anchor(s, m)
    elif m['type'] == 'rack' and not K('rack'): x, y, z = m['p']; [flat(s, x + a, x + b, z + c, z + d, y, IVORY) for a, b, c, d in ((-.8, .8, -.55, -.47), (-.8, .8, .47, .55), (-.8, -.72, -.47, .47), (.72, .8, -.47, .47))] if on_deck(SEC, x - .8, z, y) and on_deck(SEC, x + .8, z - .5, y) and on_deck(SEC, x, z + .5, y) else None
LAMPS = [m for m in C['markers'] if m['type'] == 'light']
def tagged(cell, x, y, z, n, h=.26): s.add(sign(f'c_{cell}', (x, y, z), n, height=h, offset=.008))

if SEC == 'stern':
    # The covers are off: cloth only over the upper two thirds, and it ends in rags. Below it one looks out between the frames.
    rag = random.Random(3); s.skin(H.cloth(WZ(-24), WZ(24), keep=lambda a, z: abs(a) < 116.6 or (abs(a) < 120 and rag.random() < .6) or (abs(a) < 126.6 and rag.random() < .22) or (z < 61.4 and 90 < abs(a) < 146 and rag.random() < .9)))
    big = (56.3, 72, 88, 103.7)
    for z in big: s.add(H.ring(z, .46, .56, a0=116, a1=244))
    for z in (92, 96, 100): s.add(H.ring(z, .26, .34, a0=164, a1=244))
    for z in (60, 64, 76, 84): s.add(H.ring(z, .26, .34, a0=116, a1=244))
    s.add(H.ring(80, .26, .34, a0=164, a1=244))
    for a in (120, 130, 140): s.add(H.longeron(-a, 56, 104)); s.add(H.longeron(a, 56, 88)); a == 120 and s.add(H.longeron(a, 88, 104))
    s.add(H.longeron(-150, 56, 104), H.longeron(150, 56, 64.6), H.longeron(150, 69.4, 75.6), H.longeron(150, 84.4, 88), [H.longeron(a, 56, 104) for a in (-168, 168, 180)])
    for z0, z1 in ((60, 64), (72, 76), (84, 88), (92, 96), (100, 103.7)):   # wires that carry load
        for g in (-1, 1):
            if g > 0 and z0 > 88: continue
            for a, b in ((120, 130), (130, 140), (140, 150)):
                for p, r in ((a, b), (b, a)): P, R = H.at(g * p, z0, -.25), H.at(g * r, z1, -.25); s.add(wire(P, R)); p == a and s.small(turn(P, R))
    # The ceiling: the undersides of the cells above, in their nets, between cross girders.
    for i in range(12):
        z = -24 + 4 * i
        for j in range(9): x = -18 + 4 * j; pillow(s, lambda u, v, x=x, z=z: (x + 4 * u, 11.0, z + 4 * v), 5, 5, 4, 4, .52, (0, -1, 0), uv0=(x, z))
        X = side_x(10.6, z) - .2; s.add(straight((-X, 10.62, z + .02), (X, 10.62, z + .02), .3, .42))
    s.add([straight((x, 10.70, -23.9), (x, 10.70, 23.9), .24, .3) for x in (-13, 13)], [straight((g * 18.6, 10.7, -23.9), (g * 18.6, 10.7, 23.9), .3, .4) for g in (-1, 1)])
    # The wall in front, as wide as the hull, with the gate in it; its other face is the rear wall of the keel.
    for n, z in ((1, -23.4), (-1, -24)):
        X = 18.9 if n > 0 else 15.4; T = 10.7 if n > 0 else 12.9; bot = lambda x, z=z: max(belly(x, z, 0) + .02, -3.2) if abs(x) < 15 else max(belly(x, z, 0), -3.2)
        bulkhead(s, -X, -2.2, bot, T, z, n); bulkhead(s, 2.2, X, bot, T, z, n); bulkhead(s, -2.2, 2.2, AD + 3.2, T, z, n); bulkhead(s, -2.2, 2.2, bot, AD - .02, z, n); frame(s, -2.2, 2.2, AD, AD + 3.2, z, n)
    s.add([grid(lambda u, v, x=x: (x, AD + 3.2 * v, -24 + .6 * u), 1, 4, IVORY, lambda u, v: (u, v * 3), flip=x < 0) for x in (-2.2, 2.2)], grid(lambda u, v: (-2.2 + 4.4 * u, AD + 3.2, -24 + .6 * v), 4, 1, IVORY, lambda u, v: (u * 4, v)), rbox(-2.2, 2.2, AD - .06, AD + .004, -24, -23.38, PLATE, 0, grid=1))
    for c in K('ring'): ringbox(s, c)
    # Cradle of the cell on the left, hung in the frames.
    s.add([straight((x, .0, -5.2), (x, .0, 5.2), .3, .3) for x in (-13, -7)], [straight((-14.6, .0, z), (-6.9, .0, z), .3, .3) for z in (-5.2, 5.2)], [tube([(x, .1, z), (x, 10.5, z)], .045, ALU, 6) for x in (-13, -7) for z in (-5.2, 5.2)])
    valve(s, M['valve_s1'], .5, feet=[(-7, .1, -.5), (-7, .1, .5)]); valve(s, M['valve_s2'], .9, elbow=[(-10.9, 1.6, -13), (-10.9, 1.6, -17.0), (-10.9, 2.6, -18.2)], feet=[(-9.0, .3, -13)])
    s.add(tube([(-9, 2.1, 5.06), (-9, .1, 5.16)], .035, ALU, 5), tube([(-9, 2.1, 5.06), (-9, 10.4, 5.16)], .02, ALU, 4), tube([(3.0, 2.1, -21.46), (2.6, 2.1, -21.46)], .035, ALU, 5))
    # Lamps, plates.
    for i, m in enumerate(LAMPS, 1):
        x, y, z = m['p']
        if i <= 6: lamp(s, m, i, hang=10.5, watt=210)
        elif i <= 8: lamp(s, m, i, wall=(0, 0, 1), watt=40, size=1.1); s.add(tube([(x, y, z - .15), (x, y, -23.4)], .03, IVORY, 5))
        else: lamp(s, m, i, post=(math.copysign(7.95, x), AD, 10.05), watt=60)
    board(s, 'sec_1', (0, AD + 4.0, -23.4), (0, 0, 1), .62); board(s, 'door', (3.55, AD + 2.0, -23.4), (0, 0, 1), .52); board(s, 'floor', (-6.4, AD + 2.0, -18), (0, 0, 1), .62, .10); board(s, 'gas', (5.6, AD + 2.0, -18), (0, 0, 1), .52, .10); s.add(sign('not_covered', (-8, AD + 5.6, -18.06), (0, 0, 1), height=.9, offset=.12), sign('not_covered', (8, AD + 5.6, -18.06), (0, 0, 1), height=.9, offset=.12), sign('n_1', (0, AD + 7.9, -18.06), (0, 0, 1), height=1.1, offset=.15))
    board(s, 'fall', (-3.6, AD + .56, 10.12), (0, 0, 1), .42, .03); board(s, 'rail', (4.6, AD + .56, 10.12), (0, 0, 1), .42, .03); board(s, 'load', (-1.89, AD + .60, 7.4), (1, 0, 0), .3, .02)
    tagged('s1', -8.4, AD + 2.3, 5.1, (0, 0, 1)); tagged('s2', -5.0, AD + 1.8, -18, (0, 0, 1)); flat(s, 5.9, 7.7, 14.05, 14.25, AD, AMBER); flat(s, 5.9, 7.7, 17.75, 17.95, AD, AMBER); [arrow(s, 6.9, z, AD, (1, 0), .5, AMBER, .14) for z in (15, 17)]
    s.skin(H.decal('seal', -78, 80, 8), H.decal('not_covered', 100, 86, 2.0), H.decal('f_14', 100, 101, 1.0), H.decal('f_19', -100, 58, 1.0, along=-1))

if SEC == 'keel':
    zc = lambda z: round(z, 3)
    alcove = lambda a, z: 120 < a < 140 and -13.4 < z < -6.6
    s.skin(H.cloth(-16, 56, keep=lambda a, z: not alcove(a, z), sag=.08)); s.add(H.cloth(-16, 56, keep=lambda a, z: abs(a) > 136.6 and not alcove(a, z), d=-.06, mat=LINING, inside=True, sag=.05))
    # The frames under the walks, dark against the cloth.
    for i in range(19): z = -16 + 4 * i; z = min(max(z, -15.75), 55.75); m = i % 2 == 0; s.add(H.ring(z, .38 if m else .24, .42 if m else .28, d=-.08, a0=138, a1=222, step=7))
    s.add([H.longeron(g * a, -16, 56, .2, .24, d=-.08) for a in (145, 153, 161, 170) for g in (-1, 1)], H.longeron(180, -16, 56, .36, .5, d=-.08))
    for i in range(0, 18):
        z = -16 + 4 * i
        for g in (-1, 1):
            for a, b in ((145, 153), (161, 170)):
                if i % 2 == (a == 161): s.add(wire(H.at(g * a, z, -.2), H.at(g * b, z + 4, -.2), .009), wire(H.at(g * b, z, -.2), H.at(g * a, z + 4, -.2), .009))
    # Cells on both sides from the ledge girder up, and overhead.
    for g in (-1, 1): s.add(straight((g * 15.28, 3.80, -35.4), (g * 15.28, 3.80, 36), .34, .5)); s.add(straight((g * 15.3, 8.5, -35.4), (g * 15.3, 8.5, 36), .16, .2))
    for i in range(18):
        z = -36 + 4 * i
        for g in (-1, 1):
            if not (g > 0 and i == 1):
                for y, h in ((4.05, 4.4), (8.45, 4.4)): pillow(s, lambda u, v, z=z, y=y, h=h, g=g: (g * 15.62, y + h * v, z + 4 * u), 6, 6, 4, h, .55, (-g, 0, 0), uv0=(z + (50 if g > 0 else 0), y))
            s.add(grid(lambda u, v, g=g, z=z: (g * (15.0 + .8 * v), 13.38 - .70 * v, z + 4 * u), 2, 1, CELL, lambda u, v: (4 * u, v), flip=g > 0))
            s.add(straight((g * 15.22, 4.05, max(z, -35.3)), (g * 15.22, 12.9, max(z, -35.3)), .26, .26, up=(1, 0, 0)))
        for j in range(5): x = -15.2 + 6.08 * j; pillow(s, lambda u, v, x=x, z=z: (x + 6.08 * u, 13.3, z + 4 * v), 7, 5, 6.08, 4, .95, (0, -1, 0), uv0=(x, z))
        s.add(straight((-15.2, 12.72, max(z, -35.3)), (15.2, 12.72, max(z, -35.3)), .3, .5))
    s.add([straight((x, 12.75, -35.4), (x, 12.75, 36), .2, .34) for x in (-9.12, -3.04, 3.04, 9.12)])
    bulkhead(s, -15.4, 15.4, lambda x: belly(x, -35.4, 0) + .02, 12.9, -35.4, 1)
    for c in K('ring'):
        x0, x1, y0, y1, z0, z1 = ext(c); low = (lambda x, z=(z0 + z1) / 2, y0=y0: max(y0, belly(max(min(x, 15), -15), z, 0)))
        ringbox(s, c, low=low)
    # The bay with the side door, and the porch cut into the hull outside it.
    n0 = len(s.big)
    for x, n in ((15.2, -1), (15.6, 1)):
        pc = lambda z0, z1, y0, y1: s.add(grid(lambda u, v: (x, y0 + (y1 - y0) * v, z0 + (z1 - z0) * u), max(1, round((z1 - z0) / .8)), max(1, round((y1 - y0) / .9)), PALE, lambda u, v: (z0 + (z1 - z0) * u, y0 + (y1 - y0) * v), flip=n > 0)); a, b = (-32, -28) if n < 0 else (-33.333, -26.667); t = 12.9 if n < 0 else 9.55; lo = 3.6
        pc(a, -31.2, lo, t); pc(-28.8, b, lo, t); pc(-31.2, -28.8, 7.0, t); pc(-31.2, -28.8, lo, 4.1); X = sorted((x, x + n * .07)); s.add(rbox(*X, Y1, 7.16, -31.36, -31.2, IVORY, 0, grid=1), rbox(*X, Y1, 7.16, -28.8, -28.64, IVORY, 0, grid=1), rbox(*X, 7.0, 7.16, -31.2, -28.8, IVORY, 0)); board(s, 'door', (x, Y1 + 1.7, -28.8 + 1.0 if n < 0 else -32.4), (n, 0, 0), .44)
    s.add(rbox(15.2, 15.6, 7.0, 7.02, -31.2, -28.8, IVORY, 0), rbox(15.2, 15.6, Y1, 7, -31.22, -31.2, IVORY, 0), rbox(15.2, 15.6, Y1, 7, -28.8, -28.78, IVORY, 0))
    for z, n in ((-26.667, -1), (-33.333, 1)):
        rows = 6; edge = [H.at(120 + 20 * i / rows, WZ(z), -.02) for i in range(rows + 1)]; vs = [p for e in edge for p in ((min(15.6, e[0]), e[1], z), ((max(e[0], 15.6) + min(15.6, e[0])) / 2, e[1], z), (max(e[0], min(15.6, e[0])), e[1], z))]; fs = [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(rows) for j in range(2)]; o = uvmesh(vs, fs if n < 0 else [f[::-1] for f in fs], [(p[0], p[1]) for p in vs], PALE); f = o.data.polygons[0]; ((hp.CI.to_3x3() @ f.normal).z * n < 0) and o.data.flip_normals(); s.add(o)
    s.add(grid(lambda u, v: (15.6 + (H.at(120, WZ(-30))[0] - 15.6) * u, 9.52, -33.333 + 6.666 * v), 4, 6, PALE, lambda u, v: (u * 4, v * 6.6))); s.add([straight(H.at(120, WZ(z), -.1), H.at(140, WZ(z), -.1), .3, .3, up=(1, 0, 0)) for z in (-26.6, -33.4)], H.longeron(119, -13.5, -6.5, .3, .3, d=.02)); s.add([tube([(19.2, Y1 - .3, z), H.at(142, WZ(z), -.1)], .05, ALU, 6) for z in (-32.6, -27.4)])
    s.shell += s.big[n0:]; del s.big[n0:]
    s.node('JOINT_step', [rbox(19.4, 19.92, Y1 - .05, Y1 - .01, -31.6, -28.4, PLATE, 0, grid=.8), rbox(19.88, 19.92, Y1 - .07, Y1 + .03, -31.6, -28.4, AMBER, 0)], (19.4, Y1 - .03, -30))
    # Hangers of the galleries; valves; panels where nothing stands behind them.
    for x, z in ((-13, -5), (-6, -5), (-13, -11.6), (-6, -11.6), (-13, -16.6), (-6, -16.6), (-13, -24.8), (-6, -24.8), (9.05, -26.2), (9.05, -33.8), (15.0, -26.2), (15.0, -33.8)): s.add(wire((x, Y1, z), (x, 12.6, z), .016)); s.small(turn((x, Y1, z), (x, Y1 + 5, z)))
    valve(s, M['valve_k1'], .8, elbow=[(13.2, 1.6, 14), (13.4, 1.6, 10.4), (13.4, 2.2, 9.1)], feet=[(11.9, .4, 14.3), (11.9, .4, 13.7)]); valve(s, M['valve_k2'], .28, feet=[(-5.85, .4, -2.2), (-5.85, .4, -1.6)]); valve(s, M['valve_k3'], .8, elbow=[(-4.2, 5.6, -9.7), (-4.0, 5.6, -11.2), (-4.0, 6.0, -12.1)]); riser(s, M['valve_k4'], AD)
    s.add(tube([(3.0, 2.1, 9.06), (2.1, 2.1, 9.06)], .035, ALU, 5), tube([(3.0, 2.1, 4.94), (2.1, 2.1, 4.94)], .035, ALU, 5), tube([(-5.93, 2.1, .8), (-5.93, .4, .8)], .035, ALU, 5), tube([(-7, 6.1, -11.94), (-9.2, 6.1, -11.94)], .035, ALU, 5), tube([(-7, 6.1, -16.06), (-9.2, 6.1, -16.06)], .035, ALU, 5))
    for i, m in enumerate(LAMPS, 1): lamp(s, m, i, hang=9.5 if i == 14 else 12.5, watt=60 if i == 14 else 130 if i in (9, 10, 13) else 230)
    board(s, 'sec_2', (0, 5.6, 9.06), (0, 0, 1), .55, .16); board(s, 'floor', (0, AD + .58, 26.14), (0, 0, 1), 0.5, .03); board(s, 'floor', (4.3, 2.4, 9.0), (0, 0, 1), .5, .14); board(s, 'gas', (-4.4, 2.4, 9.0), (0, 0, 1), .5, .14); board(s, 'premium', (4.6, 2.4, 5.0), (0, 0, -1), .5, .14); board(s, 'fall', (-3.0, AD + .56, -9.86), (0, 0, 1), .42, .03); board(s, 'rail', (4.0, AD + .56, -9.86), (0, 0, 1), .42, .03); board(s, 'fall', (0, AD + .56, -24.14), (0, 0, -1), .42, .03); board(s, 'load', (-13.02 + .1, 4.4 + .58, -20), (1, 0, 0), .3, .02); board(s, 'floor', (3, 3.2, -35.4), (0, 0, 1), .7); board(s, 'premium', (-6, 3.2, -35.4), (0, 0, 1), .6); board(s, 'riser', (8.95, AD + 2.7, -25.23), (0, 0, 1), .24, .02); board(s, 'riser', (8.72, AD + 2.55, -25.4), (-1, 0, 0), .2, .02)
    s.add(sign('not_covered', (-9, 6.6, 9.0), (0, 0, 1), height=1.0, offset=.10), sign('not_covered', (9, 6.6, 9.0), (0, 0, 1), height=1.0, offset=.10), sign('not_covered', (-9, 6.6, -35.4), (0, 0, 1), height=.8, offset=.07), sign('n_2', (9, 7, -35.4), (0, 0, 1), height=1.4, offset=.07))
    tagged('k1', 2.7, 2.62, 9.06, (0, 0, 1), .2); tagged('k2', -5.93, 2.62, .8, (1, 0, 0), .2); tagged('k3', -8.4, 6.35, -11.94, (0, 0, 1), .2)
    s.skin(H.decal('name', 62, 22, 6.2), H.decal('name', -62, 22, 6.2, along=-1), H.decal('blister', 77.4, 34.4, .7), H.decal('blister', -77.4, 2.4, .7, along=-1), H.decal('no_step', 84, 42, .8), H.decal('no_step', -84, -6, .8, along=-1), H.decal('f_24', 100, 40, 1.0), H.decal('f_31', 100, 0, 1.0), H.decal('f_24', -100, 40, 1.0, along=-1), H.decal('f_31', -100, 0, 1.0, along=-1))
    n0 = len(s.big)
    for c, n in (('f1', 1), ('f3', -1)):
        v, p = M[f'valve_{c}'], M[f'panel_{c}']; x, y, z = v['p']; d = -1 if abs(v['ry']) < 1 else 1; hx = side_x(y, z); valve(s, v, 1.1, r=.62, elbow=[(x, y, z - d * 2.0), (n * (hx - .4), y, z - d * 2.6)]); x, y, z = p['p']; hx = side_x(y, z); s.add([tube([(x - n * .02, y + a, z), (n * (hx - .1), y + a * 2, z)], .05, ALU, 5) for a in (-.2, .2)]); s.skin(H.decal(f'c_{c}', n * (H.angle(y, WZ(z)) - 4), WZ(z), .9, along=n))
    s.shell += s.big[n0:]; del s.big[n0:]

if SEC == 'back':
    rag = random.Random(8); hole = lambda a, z: abs(a) < 43.3 and -76 < z < -60
    doors = [M[f'ballast_{i}']['p'][2] + ZC for i in range(1, 5)]
    s.skin(H.cloth(-88, -16, keep=lambda a, z: not hole(a, z), sag=.05))
    # The gap: sixteen metres of cover gone, the cells lie open under it, and what is left of the frames stands out from both edges.
    for z in (-60.25, -75.75): s.add(H.ring(z, .44, .5, d=.06, a0=-44, a1=44, step=8))
    s.add([H.ring(z, .3, .4, d=-.05, a0=g * 24 if g > 0 else -46, a1=46 if g > 0 else -24, step=5.5) for z in (-68,) for g in (-1, 1)], [H.ring(z, .24, .3, d=-.05, a0=g * 33 if g > 0 else -46, a1=46 if g > 0 else -33, step=6) for z in (-64, -72) for g in (-1, 1)], [H.longeron(g * 43.6, -76, -60, .34, .4, d=.04) for g in (-1, 1)])
    for a in range(-40, 41, 10):
        for z, d in ((-60, -1), (-76, 1)):
            l = rag.uniform(.6, 2.2); P0, P1 = Vector(H.at(a, z, -.12)), Vector(H.at(a + rag.uniform(-1, 1), z + d * l, -.12 - .22 * l * l)); s.add(girder([P0, P0.lerp(P1, .5) + V3(0, .04 * l, 0), P1], .2, .22))
            w = rag.uniform(2.2, 3.4); l2 = rag.uniform(.7, 1.9); a2 = a + 5
            if abs(a2) < 42: s.skin([grid(lambda u, v: tuple(Vector(H.at(a2 + (u - .5) * w * 2.4 * (1 - .55 * v), z + d * (.05 + .35 * l2 * v), .0)) - V3(0, l2 * v ** 1.4 + .12 * math.sin(u * 7 + a), 0)), 5, 4, SKIN, lambda u, v: (u * w, v * l2), flip=f, loose=lambda u, v: v) for f in (False, True)])
    for i in range(4):
        for j in range(6): x, z = -15.9 + 5.3 * j, -24 + 4 * i; pillow(s, lambda u, v, x=x, z=z: (x + 5.3 * u, -7.0 - .012 * (x + 5.3 * u) ** 2, z + 4 * v), 7, 6, 5.3, 4, 1.0, (0, 1, 0), uv0=(x, z))
    s.add([straight((x, -6.6 - .012 * x * x, -24), (x, -6.6 - .012 * x * x, -8), .24, .3) for x in (-10.6, -5.3, 0, 5.3, 10.6)], [straight((-15.6, -7.3, z), (15.6, -7.3, z), .3, .5) for z in (-23.9, -16, -8.1)])
    for z, n in ((-8.02, -1), (-23.98, 1)):   # the cut through the ship
        for j in range(6): x = -15.9 + 5.3 * j; T = lambda X: min(back_y(min(abs(X), 15.7), z) - .22, 0); pillow(s, lambda u, v, x=x, T=T, z=z, n=n: (x + 5.3 * u, -7.4 * (1 - v) + T(x + 5.3 * u) * v, z - n * .5), 6, 6, 5.3, 6.5, .6, (0, 0, n), uv0=(x + 40, z)); s.add(straight((x, -7.4, z), (x, T(x) + .3, z), .24, .24, up=(0, 0, 1)))
    # A gusset of cloth from under the edge of the walks down to the cover: there one steps off onto the canvas.
    for z0, z1 in ((-8, 36), (-36, -24)):
        for g in (-1, 1): n = round((z1 - z0) / 1.6); s.skin(grid(lambda u, v: (g * (3.95 + 2.15 * v), .058 - .398 * 2.15 * v + .02 * v, z1 - (z1 - z0) * u), n, 2, SKIN, lambda u, v: (2.2 * v + 9, -z1 + (z1 - z0) * u), flip=g > 0))
    # Legs under the wings, down to the frames of the hull.
    for n in ('wing_in', 'wing_a', 'wing_l', 'deck_c'):
        x0, x1, a, b, z0, z1 = ext(tkit.col(SEC, n))
        for x in lines_(x0 + .4, x1 - .4, (), 2.6):
            if abs(x) < 4.6: continue
            for z in lines_(z0 + .35, z1 - .35, (), 3.6): y = back_y(x, z) - .1; s.add(tube([(x, b - .56, z), (x, y, z)], .05, ALU, 6)); y < -1.6 and s.add(wire((x, b - .5, z), (x - math.copysign(2.4, x), back_y(abs(x) - 2.4, z), z)))
    # Hoops where the swollen cell comes through the cover; the steps in the cloth beside the spine that one must not use.
    for z in (WZ(1.7), WZ(7.3)): s.add([H.ring(z, .22, .26, d=.24, a0=g * 11 if g > 0 else -36, a1=36 if g > 0 else -11, step=5) for g in (-1, 1)])
    for z in (WZ(30), WZ(21), WZ(12), WZ(-29.6)): s.skin([H.decal('no_step', g * 17, z, .75, along=g, d=.035) for g in (-1, 1) if not (g > 0 and z == WZ(30)) and z != WZ(-29.6)])
    for g in (-1, 1): s.skin(H.decal('f_37', g * 24, WZ(16), 1.0, along=g, d=.035), H.decal('f_42', g * 62, -80, 1.2, along=g), H.decal('seal', g * 60, -40, 9.0, along=g))
    # Walls: the one behind the spine and the one before the trim deck, down to the cloth.
    bulkhead(s, -4, 4, lambda x: back_y(x, 35.4), 3.6, 35.4, -1); bulkhead(s, -4, 4, lambda x: back_y(x, 36), 3.6, 36, 1); s.add(rbox(-4.03, 4.03, 3.55, 3.63, 35.36, 36.04, IVORY, 0, grid=1.2), [rbox(*sorted((g * 3.97, g * 4.03)), -.4, 3.6, 35.36, 36.04, IVORY, 0, grid=1.2) for g in (-1, 1)])
    B = lambda x: back_y(x, -35.4) - .05; z = -35.4; bulkhead(s, -13, -2.2, B, 5.6, z, 1); bulkhead(s, 2.2, 13, B, 5.6, z, 1); bulkhead(s, -2.2, 2.2, AD + 3.2, 5.6, z, 1); bulkhead(s, -2.2, 2.2, B, AD - .02, z, 1); frame(s, -2.2, 2.2, AD, AD + 3.2, z, 1); s.add(rbox(-13.03, 13.03, 5.56, 5.66, -36, -35.36, IVORY, 0, grid=1.2), [rbox(*sorted((g * 12.94, g * 13.03)), -4.2, 5.6, -36, -35.36, IVORY, 0, grid=1.2) for g in (-1, 1)])
    s.add([grid(lambda u, v, x=x: (x, AD + 3.2 * v, -36 + .6 * u), 1, 4, IVORY, lambda u, v: (u, v * 3), flip=x < 0) for x in (-2.2, 2.2)], grid(lambda u, v: (-2.2 + 4.4 * u, AD + 3.2, -36 + .6 * v), 4, 1, IVORY, lambda u, v: (u * 4, v)), rbox(-2.2, 2.2, AD - .30, AD + .002, -36, -35.38, PLATE, 0, grid=1))
    valve(s, M['valve_b1'], .8, elbow=[(6.0, 1.6, 11), (6.6, .4, 11), (6.6, -1.2, 11)], feet=[(4.7, -.45, 11.3), (4.7, -.45, 10.7)]); valve(s, M['valve_b2'], .5, elbow=[(-13.5, 1.6, -32.8), (-13.7, 0, -32.8), (-13.7, -4.6, -32.8)], feet=[(-12.75, .4, -32.5), (-12.75, .4, -33.1)])
    s.add(tube([(-1.8, 2.1, 7.14), (-1.8, .4, 7.14)], .035, ALU, 5), tube([(-1.8, 2.1, 1.86), (-1.8, .4, 1.86)], .035, ALU, 5), tube([(-9, 2.1, -34.94), (-9, .4, -34.94)], .035, ALU, 5))
    v, p = M['valve_f2'], M['panel_f2']; x, y, z = v['p']; hx = side_x(y, z); valve(s, v, 1.1, r=.62, elbow=[(x, y, z + 2.0), (hx - .4, y, z + 2.6)]); x, y, z = p['p']; hx = side_x(y, z); s.add([tube([(x - .02, y + a, z), (hx - .1, y + a * 2, z)], .05, ALU, 5) for a in (-.2, .2)]); s.skin(H.decal('c_f2', H.angle(y, WZ(z)) - 4, WZ(z), .9), H.decal('blister', 77.4, -34, .7))
    # Lamps on the rails, the staffs of streamers and gauges.
    for i, m in enumerate(LAMPS, 1):
        x, y, z = m['p']
        if i <= 10: s.add(tube([(x, AD, z), (x, y - .06, z)], .028, IVORY, 6)); lamp(s, dict(p=(x, y + .02, z)), i, watt=62)
        else: lamp(s, m, i, wall=(0, 0, 1), watt=70, size=1.2)
    for m in C['markers']:
        x, y, z = m['p']
        if m['type'] == 'streamer': s.add(tube([(x, AD, z), (x, y + .12, z)], .03, IVORY, 6), hp.sphere(.06, at=(x, y + .16, z), mat=AMBER, seg=8, rings=5))
        if m['type'] == 'gauge': s.add(tube([(x, AD, z), (x, y - .2, z)], .035, IVORY, 6) if abs(z) < 34 else tube([(x, y, z), (x, y, -35.4)], .04, IVORY, 5))
    board(s, 'sec_3', (0, 2.6, 35.4), (0, 0, -1), .6); board(s, 'wind', (2.7, 1.7, 35.4), (0, 0, -1), .48); board(s, 'floor', (-2.7, 1.7, 35.4), (0, 0, -1), .44); board(s, 'door', (3.6, 2.4, -35.4), (0, 0, 1), .5); board(s, 'fall', (3.0, AD + .56, -7.88), (0, 0, 1), .42, .03); board(s, 'rail', (-5, AD + .56, -7.88), (0, 0, 1), .42, .03); board(s, 'sec_4', (0, 4.6, -35.4), (0, 0, 1), .6); s.add(sign('not_covered', (-8, 3.6, -35.4), (0, 0, 1), height=.9, offset=.07), sign('not_covered', (8.4, 3.6, -35.4), (0, 0, 1), height=.9, offset=.07))
    tagged('b1', -1.8, 2.62, 7.12, (0, 0, 1), .2); tagged('b2', -9, 2.62, -34.92, (0, 0, 1), .2); [flat(s, 10.6, 12.6, z - .1, z + .1, AD, AMBER) for z in (28.1, 31.9, -5.9, -2.1, -29.9, -26.7)]; [arrow(s, 11.9, z, AD, (1, 0), .5, AMBER, .14) for z in (29.2, 30.8, -4.9, -3.1, -28.8, -27.2)]
    # Ballast bays under the belly: a frame, and black where the leaves of parts.py shut it.
    for i, z in enumerate(doors): w = 1.25; y = H.at(180, z)[1] - .03; z -= ZC; s.skin(rbox(-w, w, y + .015, y + .04, z - w, z + w, BLACK, 0)); s.add([rbox(*sorted((g * w, g * (w + .2))), y - .10, y + .1, z - w - .2, z + w + .2, IVORY, 0, grid=1) for g in (-1, 1)], [rbox(-w, w, y - .10, y + .1, *sorted((z + g * w, z + g * (w + .2))), IVORY, 0, grid=1) for g in (-1, 1)]); s.skin(H.decal('ballast_door', 172.2, z + ZC, .55))

if SEC == 'bow':
    doors = [(M[f'door_{i}']['p'][0], M[f'door_{i}']['p'][2] + ZC) for i in range(1, 5)]; D0, D1 = 136.7, 143.3
    def well(a, z): return any(D0 < a * math.copysign(1, x) < D1 and abs(z - zz) < 2.68 for x, zz in doors)
    s.skin(H.cloth(-164, -88, keep=lambda a, z: abs(a) > 63.4 and not well(a, z)))
    # The deck, in plates; under its edge the cut hull.
    q2 = random.Random(2); X = lines_(-20.2, 20.2, (), 3.4); Z = lines_(-37.4, 37.4, (), 3.2)
    for i, (a, b) in enumerate(zip(X, X[1:])):
        for c, d in zip(Z, Z[1:]): h = AD - q2.uniform(0, .004); s.add(grid(lambda u, v: (a + (b - a) * u, h, d - (d - c) * v), 4, 4, PLATE, lambda u, v: (a + (b - a) * u, -d + (d - c) * v), new=q2.random() > .22))
    s.add([rbox(x - .03, x + .03, AD - .02, AD + .006, -37.4, 37.4, DULL, 0, grid=1.2) for x in X[1:-1]], [rbox(-20.2, 20.2, AD - .02, AD + .006, z - .03, z + .03, DULL, 0, grid=1.2) for z in Z[1:-1]])
    for g in (-1, 1): s.add(rbox(*sorted((g * 20.16, g * 20.22)), -.95, AD + .01, -37.9, 37.9, IVORY, 0, grid=1.4)); s.add(grid(lambda u, v: (g * (20.2 + .55 * v), -.25 - .5 * v, -38 + 76 * u), 48, 1, SKIN, lambda u, v: (76 * u, v), flip=g < 0)); s.add([straight((g * 17.6, -.45, z), (g * 20.1, -.45, z), .3, .4) for z in range(-36, 37, 4)])
    # Coaming, with stripes where it is open.
    for c in K('coaming'):
        x0, x1, a, b, z0, z1 = ext(c); g = 1 if x0 > 0 else -1; s.add(rbox(x0 + .03, x1 - .03, a, b - .05, z0, z1, PALE, 0, grid=1.1), rbox(x0 - .02, x1 + .02, b - .06, b, z0 - .02, z1 + .02, IVORY, .015, grid=1.1), rbox(x0 + .01, x1 - .01, a, a + .12, z0, z1, SLATE, 0, grid=1.4)); n = max(1, round((z1 - z0) / 1.6)); inner = x0 if g > 0 else x1; s.add([rbox(*sorted((inner + g * .03, inner - g * .005)), a, b - .05, z - .03, z + .03, ALU, 0) for z in lines_(z0 + .04, z1 - .04, (), 1.7)]); s.add([rbox(x0, x1, a, b - .06, *sorted((z, z + k * .10)), INK, 0) for z, k in ((z0, 1), (z1, -1))])
        if z1 - z0 > 6: s.add(sign('not_covered', (inner - g * .0, AD + .45, (z0 + z1) / 2), (-g, 0, 0), height=.34, offset=.0))
    for c in C['cells']:
        if c['lane']['dir'][1] or c['kind'] == 'flank': continue
        x0, z0, x1, z1 = c['lane']['rect']; g = 1 if c['lane']['dir'][0] > 0 else -1; k = 8; s.add([rbox(*sorted((g * 19.75, g * 20.15)), AD, AD + .012, z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k, INK if i % 2 else IVORY, 0) for i in range(k)])
    for g in (-1, 1): s.add([rbox(*sorted((g * 19.6, g * 20.15)), AD, AD + .012, *sorted((z, z + .2)), AMBER, 0) for z in (6.6, 10.2)]); [arrow(s, g * 18.9, z, AD, (g, 0), .6, AMBER, .16) for z in (7.6, 9.4)]
    # The wall behind: the hull's end up to where it is round, and the way in over it; seen from both sides.
    TOP = lambda x: 16.4 if abs(x) < 7 else 16.4 - (abs(x) - 7) * .94
    for z, n in ((37.4, -1), (38, 1)):
        lo = lambda x, n=n: AD if n < 0 else AD - .4
        bulkhead(s, -20.2, -2.2, lo, TOP, z, n); bulkhead(s, 2.2, 20.2, lo, TOP, z, n); bulkhead(s, -2.2, 2.2, lo, 12.1, z, n); bulkhead(s, -2.2, 2.2, 15.6, 16.4, z, n)
        if n < 0: frame(s, -2.2, 2.2, 12.4, 15.6, z, n)
    s.add([grid(lambda u, v, g=g: (g * (7 + 13.2 * u) if u >= 0 else 0, TOP(7 + 13.2 * u) + .03, 37.36 + .68 * v), 10, 1, IVORY, lambda u, v: (13 * u, v), flip=g > 0) for g in (-1, 1)], rbox(-7, 7, 16.36, 16.44, 37.36, 38.04, IVORY, 0, grid=1.2), [grid(lambda u, v, x=x: (x, 12.4 + 3.2 * v, 37.4 + .6 * u), 1, 4, IVORY, lambda u, v: (u, v * 3), flip=x < 0) for x in (-2.2, 2.2)], grid(lambda u, v: (-2.2 + 4.4 * u, 15.6, 37.4 + .6 * v), 4, 1, IVORY, lambda u, v: (u * 4, v)), rbox(-2.2, 2.2, 12.1, 12.402, 37.38, 38, PLATE, 0, grid=1))
    s.add([rbox(*sorted((g * 20.16, g * 20.24)), AD - .4, TOP(20.2) + .03, 37.36, 38.04, IVORY, 0, grid=1.2) for g in (-1, 1)], [straight((g * x, AD, 37.3 - .2), (g * x, TOP(x) - .1, 37.1), .34, .42, up=(0, 0, 1)) for x in (7.2, 12.8, 18.4) for g in (-1, 1)])
    for g in (-1, 1): s.add(tube([(g * 4.8, 12.0, 31.3), (g * 4.8, 8.6, 37.3)], .07, ALU, 6), wire((g * 4.9, 12.2, 31.2), (g * 6.6, 16.2, 37.3), .02))
    CIRC = lambda x: max(3.2, back_y(x, -38) - .04); bulkhead(s, -20.2, 20.2, AD, CIRC, -37.4, 1); s.add(grid(lambda u, v: (-20.2 + 40.4 * u, CIRC(-20.2 + 40.4 * u) + .03, -38.02 + .68 * v), 36, 1, IVORY, lambda u, v: (40 * u, v), flip=True)); s.skin([grid(lambda u, v, g=g: (g * (14 + 6.2 * u), min(AD, 0) + (CIRC(14 + 6.2 * u)) * v, -38), 6, 4, PALE, lambda u, v: (6 * u, 4 * v), flip=g > 0) for g in (-1, 1)])
    # What the mast stands on: a plinth one metre high. From there on it is the Underwriter's own.
    s.add(rbox(-3, 3, AD, AD + .22, -37, -31, SLATE, .03, grid=1), rbox(-2.6, 2.6, AD + .22, AD + 1.0, -36.6, -31.4, PALE, .03, grid=1), rbox(-2.8, 2.8, AD + .86, AD + 1.0, -36.8, -31.2, SLATE, .02, grid=1), [prism for g in (-1, 0, 1) for prism in (hp.prism([(-.0, 0), (.38, 0), (0, .62)], .07, at=(g * 1.7, AD + .22, -31.4), plane='zy', mat=ALU, bevel=0), hp.prism([(0, 0), (.38, 0), (0, .62)], .07, at=(2.6, AD + .22, -34 + g * 1.7), plane='xy', mat=ALU, bevel=0), hp.prism([(0, 0), (-.38, 0), (0, .62)], .07, at=(-2.6, AD + .22, -34 + g * 1.7), plane='xy', mat=ALU, bevel=0))]); s.small(kit.bolts([(g * x, AD + .22, z) for x in (.8, 2.75) for g in (-1, 1) for z in (-31.25, -32.6, -34, -35.4)], r=.05, h=.05, mat=DULL)); s.add(sign('n_4', (0, AD + .55, -31.4), (0, 0, 1), height=.5, offset=.008))
    # The settling valve: the one amber thing that nobody has ever turned.
    x0, x1, a, b, z0, z1 = ext(tkit.col(SEC, 'settle_valve')); s.add(rbox(x0 + .04, x1 - .04, a, a + .62, z0 + .04, z1 - .12, SLATE, .03, grid=.6), rbox(x0, x1, a, a + .07, z0, z1, DULL, 0), hp.cyl(.40, 1.2, at=(7, 1.3, -36.72), axis='x', mat=IVORY, verts=18, bevel=.03, seg=1), [hp.cyl(.47, .07, at=(7 + g * .58, 1.3, -36.72), axis='x', mat=ALU, verts=18, bevel=0) for g in (-1, 1)], tube([(6.4, 1.3, -36.72), (5.5, 1.3, -36.72), (5.5, .3, -36.72)], .26, ALU, 12, fillet=.3), tube([(7.6, 1.3, -36.72), (8.5, 1.3, -36.72), (8.5, 4.6, -36.95), (8.5, 4.9, -37.5)], .26, ALU, 12, fillet=.3)); s.node('JOINT_settle', [hp.torus(.36, .035, at=(7, 1.42, -36.12), axis='z', mat=AMBER, seg=24, sides=6), *[hp.tube([(7, 1.42, -36.12), (7 + .35 * math.cos(t), 1.42 + .35 * math.sin(t), -36.12)], .02, AMBER, 5) for t in (math.tau * i / 5 for i in range(5))], hp.cyl(.06, .14, at=(7, 1.42, -36.14), axis='z', mat=BRASS, verts=10, bevel=0)], (7, 1.42, -36.12)); s.add(hp.cyl(.05, .4, at=(7, 1.42, -36.36), axis='z', mat=BRIGHT, verts=8, bevel=0)); board(s, 'settle', (7, 2.75, -37.4), (0, 0, 1), .72); s.light((7, 1.42, -36.0), 'amber', name='settle', size=1.4, intensity=.5)
    # Collars of the four drums, with the post that carries panel and valve.
    for i in range(1, 5):
        c = tkit.col(SEC, f'cell_c{i}'); x, _, z = c['c']; g = -1 if x > 0 else 1; s.add(hp.torus(3.06, .05, at=(x, AD + .02, z), axis='y', mat=AMBER, seg=36, sides=4), [arrow(s, 0, 0, -99, (1, 0)) for _ in ()]); s.small([hp.box((.16, .05, .16), at=(x + math.cos(t) * 3.12, AD + .025, z + math.sin(t) * 3.12), rot=(0, -math.degrees(t), 0), mat=DULL, bevel=0) for t in (math.tau * k / 12 for k in range(12))]); v = M[f'valve_c{i}']; valve(s, v, .22, r=.44); X = x + g * 3.02; s.add(rbox(X - .07, X + .07, AD, 4.15, z - .07, z + .07, IVORY, 0, grid=1), [tube([(X, .45, z + k * .1), (X + g * .02, .45, z + k * .9), (X, 1.4, z + k * .1)], .03, ALU, 5) for k in (-1, 1)]); tagged(f'c{i}', X + g * .08, 3.2, z, (g, 0, 0), .22)
    # Where the pans and the lantern come down, and the company's mark in the middle of it all.
    for x, z, r, m in ((-10.6, -4, 2.3, SLATE), (10.6, -4, 2.3, SLATE), (0, -21.5, 2.8, SLATE)):
        for k in range(36): t0, t1 = math.tau * k / 36, math.tau * (k + 1) / 36; s.add(mesh([(x + math.cos(t) * R, AD + .008, z + math.sin(t) * R) for t, R in ((t0, r), (t1, r), (t1, r + .16), (t0, r + .16))], [(0, 1, 2, 3)], IVORY if k % 6 else WAX))
    s.add(sign('seal', (0, AD, 9.5), (0, 1, 0), (0, 0, -1), height=6.4, offset=.009))
    for i, m in enumerate(LAMPS, 1):
        x, y, z = m['p']; g = math.copysign(1, x)
        if i <= 2: lamp(s, m, i, post=(g * 4.95, 12.4, 31.05), watt=330, size=1.9)
        elif i in (7, 8, 9, 10): s.add(tube([(g * 14.65, Y1, z), (g * 14.65, y - .05, z)], .028, IVORY, 6)); lamp(s, dict(p=(x, y + .02, z)), i, watt=190)
        elif i in (13, 14): lamp(s, m, i, wall=(0, 0, 1), watt=230, size=1.8)
        elif i == 15: lamp(s, m, i, wall=(0, 0, 1), watt=60, size=1.2)
        else: s.add(tube([(x, AD + .9, z), (x, y - .06, z)], .03, IVORY, 6)); lamp(s, dict(p=(x, y + .02, z)), i, watt=150)
    for m in C['markers']:
        if m['type'] == 'streamer': x, y, z = m['p']; s.add(tube([(x, AD + .8, z), (x, y + .12, z)], .03, IVORY, 6), hp.sphere(.06, at=(x, y + .16, z), mat=AMBER, seg=8, rings=5))
    board(s, 'sec_4', (0, 10.6, 37.4), (0, 0, -1), 1.1); board(s, 'floor', (6.0, 3.6, 37.4), (0, 0, -1), 1.2); board(s, 'premium', (-6.0, 3.6, 37.4), (0, 0, -1), 1.1); board(s, 'return', (-17.6, 2.6, 37.4), (0, 0, -1), .7); board(s, 'return', (17.6, 2.6, 37.4), (0, 0, -1), .7); board(s, 'return', (-17.6, 2.3, -37.4), (0, 0, 1), .7); board(s, 'floor', (-11.6, 3.0, -37.4), (0, 0, 1), 1.5); s.add([straight((g * x, AD, -37.3), (g * x, CIRC(x) - .1, -37.3), .34, .3, up=(0, 0, 1)) for x in (5.0, 9.4, 15.6) for g in (-1, 1)], [straight((g * 5, 8.2, -37.28), (g * 13, 8.2, -37.28), .3, .24, up=(0, 0, 1)) for g in (-1, 1)], sign('n_4', (-7.2, 5.6, -37.4), (0, 0, 1), height=2.6, offset=.07)); board(s, 'door', (3.3, 14.2, 37.4), (0, 0, -1), .5); s.add(sign('not_covered', (11, 5.4, -37.4), (0, 0, 1), height=1.1, offset=.07), sign('not_covered', (-12.4, 8.0, 37.4), (0, 0, -1), height=1.1, offset=.07), sign('not_covered', (12.4, 8.0, 37.4), (0, 0, -1), height=1.1, offset=.07)); board(s, 'load', (-14.58, Y1 + .6, -5.6), (1, 0, 0), .3, .02); board(s, 'load', (14.58, Y1 + .6, -5.6), (-1, 0, 0), .3, .02)
    # Outside, under the flanks: four empty frames for the belly doors, valves beside them.
    for i, (x, z) in enumerate(doors, 1):
        g = math.copysign(1, x); a0, a1, z0, z1 = D0 - .03, D1 + .03, z - 2.667, z + 2.667; s.skin([H.ring(zz, .3, .36, d=.12, a0=g * a0, a1=g * a1, step=3.4, mat=GIRDER) for zz in (z0 - .1, z1 + .1)], [H.longeron(g * a, z0 - .2, z1 + .2, .3, .36, d=.12) for a in (a0 - .3, a1 + .3)])
        P = lambda a, zz, d: H.at(g * a, zz, d)
        for A, B in (((a0, z0), (a1, z0)), ((a1, z0), (a1, z1)), ((a1, z1), (a0, z1)), ((a0, z1), (a0, z0))): vs = [P(*A, 0), P(*B, 0), P(*B, -2.0), P(*A, -2.0)]; o = uvmesh(vs, [(0, 1, 2, 3)], [(0, 0), (3, 0), (3, 2), (0, 2)], SLATE); c = Vector(P((a0 + a1) / 2, z, -1)); f = o.data.polygons[0]; ((hp.CI.to_3x3() @ f.normal).dot(c - hp.CI @ f.center) < 0) and o.data.flip_normals(); s.skin(o)
        o = uvmesh([P(a0, z0, -1.98), P(a1, z0, -1.98), P(a1, z1, -1.98), P(a0, z1, -1.98)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], BLACK); f = o.data.polygons[0]; ((hp.CI.to_3x3() @ f.normal).y > 0) and o.data.flip_normals(); s.skin(o); s.skin(H.decal('ballast_door', g * 133.4, z, .8, along=g), H.decal(f'n_{i}', g * 133.4, z + 3.6, 1.0, along=g))
        c = M[f'panel_h{i}']; v = M[f'valve_h{i}']; x, y, zz = v['p']; hx = side_x(y, zz); valve(s, v, 1.0, r=.6, elbow=[(x, y, zz + 1.9), (g * (hx - .5), y, zz + 2.4)]); x, y, zz = c['p']; hx = side_x(y, zz); s.add([tube([(x - g * .02, y + a, zz), (g * (hx - .1), y + a * 2, zz)], .05, ALU, 5) for a in (-.2, .2)]); s.skin(H.decal(f'c_h{i}', g * (H.angle(y, WZ(zz)) - 5), WZ(zz), .9, along=g))
    for g in (-1, 1): s.skin(H.decal('seal', g * 92, -126, 9, along=g), H.decal('f_42', g * 100, -92, 1.0, along=g))
s.export(f'convoy/ship_{SEC}.glb')
