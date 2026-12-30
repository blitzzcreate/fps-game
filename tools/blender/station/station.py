"""The four sections of the electric works.  run.sh tools/blender/station/station.py panfield|cellhouse|switchyard|beds [--fast | --nobake]   ->  convoy/station_<section>.glb
Not in here: what docs/handoff/stationart.md lists as somebody else's (floors of the pans, plates, knives, wheels, motors, shutters, the walkway, the earthing switch, the dial, pillars, the Charge)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stkit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = SSet(SEC); C = CAR[SEC]; W, _, L = C['size']; X, Z = W / 2, L / 2; K = lambda *k: [c for c in C['colliders'] if c['kind'] in k]; N = lambda n: next(c for c in C['colliders'] if c['name'] == n); q = random.Random(SEC); LAMPS = list(enumerate([m for m in C['markers'] if m['type'] == 'light'], 1))
OWN = {'panfield': {'fence_l', 'fence_r', 'fence_rear', 'wall_sluice_l', 'wall_sluice_r', 'wall_sluice_t'}, 'cellhouse': {'roof'}, 'switchyard': {'fence_l', 'fence_r'}, 'beds': {'mound_l', 'mound_r'}}[SEC]
h = Hall(SEC, own=OWN)
def ends(p, n):
    """The outside, the foot, and the ends that stand against the next section."""
    x, y, z = p; return y < -.55 or abs(abs(x) - X) < .02 and n[0] * x > 0 or abs(abs(z) - Z) < .02 and n[2] * z > 0
def common(base, frame, crust=1.0):
    for c in C['colliders']:
        k = c['kind']
        if k == 'boards': duckboards(s, c)
        elif k == 'mat': matting(s, c)
        elif k == 'rick': rick(s, c)
        elif k == 'crate': lots(s, c); x0, x1, y0, y1, z0, z1 = ext(c); s.small(salt(kit.salt_heap((x0 + x1) / 2, y0 - .02, z1 + .05, (x1 - x0) * .55, .3, .16, n=10, mat=CLAY)))
        elif k == 'door': gate(s, c)
        elif k == 'kerb': s.add(variant(rbox(*ext(c), CONC, .015, grid=1.1), 1), rbox(*(lambda e: (e[0] - .002, e[1] + .002, e[3] - .05, e[3] + .003, e[4] - .002, e[5] + .002))(ext(c)), WHITE, 0, grid=1.3))
        elif k == 'rail': ck.rail(s, c, BRASS)
    for p in C['pans']: p.get('trench') or panframe(s, h, p['box'], frame, crust=crust)
    mains(s, SEC, base); standpipes(s, SEC)
    global used; used = breakers(s, h, SEC, LAMPS)
def fences(at, step=1):
    for nme, g in (('l', -1), ('r', 1)): palings(s, N(f'fence_{nme}'), ('x', g * at, -g), N(f'wire_{nme}'), seed=g + 3)
def sunk(pts, r=.085):
    """A pipe laid in the ground, half of it showing, with a collar where two lengths meet."""
    P = [(x, SD + .02, z) for x, z in pts]; s.add(ck.tube(P, r, GREY, 8, fillet=.25)); s.small([hp.between(tuple(a.lerp(b, (i + .5) / k)), tuple(a.lerp(b, (i + .5) / k + .10 / (b - a).length)), lambda l: hp.cyl(r * 1.35, l, mat=IRON, verts=10, bevel=0)) for a, b in ((V3(*a), V3(*b)) for a, b in zip(P, P[1:])) if (b - a).length > 1.5 for k in (max(1, round((b - a).length / 2.6)),) for i in range(k)])
def wallmain(x, z0, z1, g, y=SD + .92, r=.10): s.add(ck.tube(pl((x, y, z0), (x, y, z1), 2.4), r, GREY, 9)); s.add([rbox(*sorted((x - g * .02, x + g * .16)), y - .15, y - .10, z - .05, z + .05, IRON, 0) for z in np.arange(z0 + .8, z1, 2.6)]); s.small([hp.cyl(r * 1.4, .06, at=(x, y, z), axis='z', mat=IRON, verts=12, bevel=0) for z in np.arange(z0 + 2, z1, 5.2)])

if SEC == 'panfield':
    def mat(p, n, kind, name, surf):
        if kind == 'bed': return None
        if name.startswith('wall_front'): return (BRICK, 1) if name != 'wall_front_sill' else (STONE, 1)
        return CLAY, 1
    h.build(s, mat, ends, cell=1.1); common('timber', 'board'); fences(23.4); palings(s, N('fence_rear'), ('z', 35.4, -1), N('wire_rear'), seed=9)
    # The way in: sleepers and the two brine mains the track is named after.
    s.add([bare(ck.oak(8.75 + q.uniform(-.1, .1), 11.25 + q.uniform(-.1, .1), SD - .06, SD + .025, z - .11, z + .11, bevel=0)) for z in np.arange(28.3, 35.3, .72)]); [sunk([(x, 35.4), (x, z), (23.3, z)]) for x, z in ((11.75, 33.3),)]; sunk([(8.25, 35.4), (8.25, 33.7), (-23.3, 33.7)]); [wallmain(g * 23.24, -35.2, 34.6, g) for g in (-1, 1)]
    sunk([(4, 12.3), (4, 13.9), (23.3, 13.9)]); sunk([(9.2, -3.7), (9.2, -3.3), (23.3, -3.3)]); sunk([(9, -21.5), (9, -20.6), (23.3, -20.6)]); sunk([(-18.15, .4), (-16.2, .4), (-16.2, 13.4), (-23.3, 13.4)]); sunk([(20.85, 15.0), (20.85, 14.4), (23.3, 14.4)]); sunk([(22.25, -27.0), (22.25, -25.4), (23.3, -25.4)])
    # The sluice wall, and the house over its door that the shutter goes up into.
    for P, sd in ((Side('z', -19.0, 1), 1), (Side('z', -19.6, -1), 2)):
        for a, b, y0 in ((-23.4, 0, SD), (4.4, 23.4, SD), (0, 4.4, SD + 3.2)): wk.boards(s, P, a, b, y0, SD + 4, d=-.03, step=.25, new=.0, seed=sd * 10 + int(a)); backing(s, P, a, b, y0, SD + 4)
        s.add([P.box(u - .12, u + .12, -.02, .09, SD, SD + 4.0, BOARD, 0, 1.3) for u in (-23.2, -20, -16.6, -13.2, -9.8, -6.4, -3.2, 7.8, 11, 14.2, 17.4, 20.6, 23.2)], [P.box(a, b, -.02, .055, SD + v, SD + v + .16, BOARD, 0, 1.4) for v in (.5, 2.9) for a, b in ((-23.4, -.3), (4.7, 23.4))], [P.box(*sorted((u, u + g * .30)), -.06, .10, SD, SD + 7.0, BOARD, .012, 1.2) for u, g in ((0, -1), (4.4, 1))], [P.box(*sorted((u - g * .001, u - g * .05)), .10, .106, SD + .1 + .36 * i, SD + .28 + .36 * i, AMBER if i % 2 == 0 else BLACK) for u, g in ((0, 1), (4.4, -1)) for i in range(8)])
        wk.boards(s, P, .0, 4.4, SD + 4.0, SD + 6.5, d=.02, step=.24, new=.0, seed=sd + 40); backing(s, P, .0, 4.4, SD + 4.0, SD + 6.5, .02); s.add(P.box(-.3, 4.7, .0, .10, SD + 3.2, SD + 3.42, BOARD, .012, 1.2)); windowbay(s, Side('z', P.at + P.n * .06, P.n), 1.15, SD + 4.9, .7, 1.1, bars=2) if sd == 2 else None
    s.add([rbox(*sorted((x, x + g * .06)), SD + 4, SD + 6.9, -19.6, -19.0, BOARD, 0, 1.2) for x, g in ((-.02, -1), (4.42, 1))], ck.oak(-23.4, -.3, SD + 4, SD + 4.08, -19.68, -18.92, g=1.6), ck.oak(4.7, 23.4, SD + 4, SD + 4.08, -19.68, -18.92, g=1.6))
    for g in (-1, 1): a, b = (-19.3 + g * .95, SD + 6.35), (-19.3, SD + 7.35); s.add([variant(ck.grid(lambda u, v: (-.65 + 5.7 * u, a[1] + (b[1] - a[1]) * v - t, a[0] + (b[0] - a[0]) * v), 5, 3, m, lambda u, v: (5.7 * u, 1.38 * v), flip=(g < 0) == (t == 0)), k) for t, m, k in ((0, SLATE, .25), (.07, BOARD, 1))], rbox(-.65, 5.05, a[1] - .09, a[1] + .02, *sorted((a[0], a[0] - g * .04)), BOARD, 0, 1.4)); s.add([sheet([([(x, SD + 6.4, -19.3 - .9), (x, SD + 6.4, -19.3 + .9), (x, SD + 7.32, -19.3)], (n, 0, 0))], BOARD, 'gable') for x, n in ((-.3, -1), (4.7, 1))])
    P = Side('z', -18.92, 1); board(s, 'sluice', P(1.55, 0, SD + 5.55), P.N, .5, .05); s.add(ck.tube([(3.4, SD + 5.5, -18.95), (3.4, SD + 5.5, -18.55)], .035, IRON, 7), hp.torus(.42, .035, at=(3.4, SD + 5.5, -18.55), axis='z', mat=RED, seg=20, sides=6), sticks([((3.4 + math.cos(t) * .42, SD + 5.5 + math.sin(t) * .42, -18.55), (3.4 - math.cos(t) * .42, SD + 5.5 - math.sin(t) * .42, -18.55), .035) for t in (0, 1.047, 2.094)], RED))
    s.add([variant(P.box(-2.12, -1.48, -.02, .06, SD + .02, SD + 1.12, SLATE, .012), .75) for P in (Side('z', -19.0, 1), Side('z', -19.6, -1))])   # where the bar goes through
    # The wall of the works, with its name on it, and the gable the gate goes up into.
    P = Side('z', -35.4, 1); piers(s, P, -23.4, 23.4, SD, SD + 5, 5.2, skip=((-1.2, 5.2),), clear=((-17.4, -8.4),)); gateway(s, 2, -35.4, 1); gatehood(s, 2, -35.4, 1, SD + 5, title='sec_cellhouse'); letters(s, 'co', P, -12.9, SD + 3.9, .62); letters(s, 'works', P, -12.9, SD + 3.0, .78); board(s, 'tariff', P(-6.0, 0, SD + 2.4), P.N, .8, .10); [windowbay(s, P, x, SD + 1.9, 1.3, 2.1, lit=i == 1) for i, x in enumerate((9.9, 15.0, 20.4))]
    for i, z, x, g in ((1, .4, -18.6, 1), (2, 16, 20.4, 1), (3, -28, 21.8, 1)): windpump(s, N(f'mill_{i}'), i, (0, 0, g), .55 + .08 * i)
    Pl, Pr, Pw = Side('x', -23.36, 1), Side('x', 23.36, -1), Side('z', -18.92, 1); [board(s, nme, P(a, 0, y), P.N, H, .07) for nme, P, a, y, H in (('boards', Pw, -9.8, SD + 2.35, .62), ('danger', Pw, -4.8, SD + 2.35, .55), ('look', Pw, 9.4, SD + 2.35, .58), ('shock', Pw, 15.8, SD + 2.3, .7), ('breaker', Side('z', -19.68, -1), -3.0, SD + 3.35, .46), ('sec_panfield', Side('z', 35.4, -1), 15.2, SD + 1.9, .55), ('pipe', Side('z', 35.4, -1), 4.6, SD + 1.9, .55))]
    [s.add(P.box(a - .05, a + .05, .0, .06, SD + 1.0, SD + 2.2, BOARD)) for P, a in ((Side('z', 35.38, -1), 14.6), (Side('z', 35.38, -1), 15.8), (Side('z', 35.38, -1), 4.1), (Side('z', 35.38, -1), 5.1))]
    for nme, x, z, dx in (('breaker', *used['post_b_p1_1'][::2], 0), ('pipe', *used['post_b_p3_1'][::2], 0), ('breaker', *used['post_b_p4_1'][::2], 0)): [board(s, nme, (x, SD + 3.28, z + g * .02), (0, 0, g), .42, .03) for g in (1, -1)]; s.add(sticks([((x, SD + 2.7, z), (x, SD + 3.5, z), .06)], BLACK))
    stick(s, 'order', Side('z', -18.90, 1), -1.3, SD + 2.0, .85, .01, .03); stick(s, 'chalk_wet', Side('z', -18.90, 1), 6.2, SD + 1.8, .55, .01); stick(s, 'order', Side('z', -35.26, 1), 6.6, SD + 1.8, .85)
    s.add([sticks([((x, SD, z), (x + dx, SD + 2.1, z + dz), .035)], 'M_c_rope') for x, z, dx, dz in ((-16.35, 6.4, -.18, 0), (-16.9, -1.0, 0, -.2), (18.0, -7.2, .2, 0))], [bar((x - .02, SD + .03, z - .4), (x + .02, SD + .03, z + .4), .05, .10) for x, z in ((-16.35, 6.4), (18.0, -7.2))])
    heaps(s, SEC, 60, [(-23.2, -23.0, -34, 34, SD), (23.0, 23.2, -34, 34, SD), (-22, 22, 35.0, 35.2, SD), (-22, -1, -18.8, -18.6, SD), (6, 22, -18.8, -18.6, SD), (-22, -1, -20.0, -19.8, SD), (6, 22, -20.0, -19.8, SD), (-22, -2, -35.2, -35.0, SD), (6, 22, -35.2, -35.0, SD)])
    for i, m in LAMPS:
        if i not in used: lantern(s, h, m, i, 220, ('wall', (0, -1 if abs(m['p'][2] + 35.2) < 1 or m['p'][2] > -19 else 1), .2))

if SEC == 'cellhouse':
    s.wg = 1.7; s.gamma = .85; H = SD + 8; T, pitch, rise = 10, L / 10, 2.35
    line = lambda z: H + .22 + rise * (1 - (((Z - z) / pitch) % 1.0))   # height of the slope over a place
    inside = lambda p, n: abs(abs(p[0]) - X) < .02 and n[0] * p[0] > 0 or abs(abs(p[2]) - Z) < .02 and n[2] * p[2] > 0
    def mat(p, n, kind, name, surf):
        if kind == 'bed' or n[1] < 0 and p[1] < 1: return None
        if name.endswith('sill'): return STONE, 1
        if kind == 'quay': return (SLATE, 1) if n[1] > 0 else None
        if kind == 'stage': return (SLATE, 1) if n[1] > 0 else (BRICK, .5)
        return BRICK, 1
    h.build(s, mat, lambda p, n: ends(p, n) or p[1] > H - .01, cell=1.1); s.outside(lambda: h.build(s, mat, lambda p, n: not (inside(p, n) and p[1] > SD + 3.4), cell=2.6)); common('slate', 'slate', .35)
    # The sawtooth roof: ten lights that look back towards the sun, boarded slopes with slate on them, a gutter and a girder in every valley.
    def roof_():
        for k in range(T):
            zr, zf = Z - pitch * k, Z - pitch * (k + 1); y0, y1 = H + .22, H + .22 + rise; nx = 16
            for t, m, v, up in ((0, SLATE, .25, True), (.10, BOARD, .004, False)): s.add(variant(ck.grid(lambda u, w: (-X + 2 * X * u, y1 - t + (y0 - y1) * w, zr + (zf - zr) * w), nx, 3, m, lambda u, w: (2 * X * u, 6.8 * w), flip=not up), v))
            s.add(ck.grid(lambda u, w: (-X + .3 + (2 * X - .6) * u, y0 + .20 + (y1 - .22 - y0 - .2) * w, zr - .05), nx, 2, GLASS, lambda u, w: (43.4 * u + k * 7, 2 * w))); s.add(sticks([((x, y0, zr - .05), (x, y1 - .1, zr - .05), (.05, .07)) for x in np.arange(-X + .3, X, .775)] + [((-X, y0 + 1.15, zr - .05), (X, y0 + 1.15, zr - .05), .05)], WHITE), rbox(-X, X, y1 - .26, y1 + .04, zr - .16, zr + .03, BOARD, 0, grid=2.2), rbox(-X, X, y0 - .06, y0 + .22, zr - .14, zr + .12, IRON, 0, grid=2.2))
            for x in (-X, X):
                for xx, g in ((x, math.copysign(1, x)), (x - math.copysign(.6, x), -math.copysign(1, x))): s.add(variant(sheet([([(xx, H - .02, zr), (xx, H - .02, zf), (xx, y0 - .1, zf), (xx, y1 - .1, zr)], (g, 0, 0))], BRICK, 'gable'), 1))
        s.add([second(rbox(-X - .06, X + .06, H - .08, H + .24, *sorted((g * Z, g * (Z - .7))), STONE, .012, grid=2)) for g in (-1, 1)])
    s.outside(roof_)
    for k in range(T):   # a girder under each valley, rafters and a tie at every bay
        zr, zf = Z - pitch * k, Z - pitch * (k + 1); y0, y1 = H + .16, H + .16 + rise; k and s.add(lattice((-X + .6, H - .10, zr), (X - .6, H - .10, zr), .22, .52, 1.35, .07, .04, IRON)); s.add(sticks([v for x in np.arange(-18.7, 19, 5.35) for v in (((x, y1 - .14, zr - .1), (x, y0 - .02, zf + .1), (.09, .16)), ((x, y0 + .02, zr - .1), (x, y0 + .02, zf + .1), .045), ((x, y0 + .02, zr - pitch * .42), (x, y0 + rise * .56, zr - pitch * .42), .05))], IRON))
    zh = -2.1; s.add([variant(sheet([([(a, H - .02, z), (b, H - .02, z), (b, line(z), z), (a, line(z), z)], (0, 0, n))], BRICK, 'wall'), 1) for z, n in ((-1.8, 1), (-2.4, -1)) for a, b in [(-21.4 + 5.35 * i, -21.4 + 5.35 * (i + 1)) for i in range(8)]])
    # Walls.
    wl, wr, wb, wf = Side('x', -21.4, 1), Side('x', 21.4, -1), Side('z', 31.4, -1), Side('z', -31.4, 1); m1, m2 = Side('z', -1.8, 1), Side('z', -2.4, -1)
    piers(s, wl, 13.1, 31.4, SD, H, 4.6, cap=False); piers(s, wr, -1.8, 31.4, SD, H, 4.75, cap=False, skip=((18.8, 24.2),)); piers(s, wl, -31.4, -14.1, SD, H, 4.3, cap=False); piers(s, wr, -31.4, -2.4, SD, H, 4.8, cap=False, skip=((-20.2, -12.8),)); piers(s, wb, -21.4, 21.4, SD, H, 5.6, cap=False, skip=((-1, 5),)); piers(s, wf, -21.4, 21.4, SD, H, 5.6, cap=False, skip=((-3, 3),)); piers(s, m1, -15.2, 21.4, SD, H, 5.2, cap=False, clear=((-1, 8),)); piers(s, m2, -15.2, 21.4, SD, H, 5.2, cap=False)
    gateway(s, 2, 31.4, -1); gateway(s, 0, -31.4, 1); board(s, 'sec_cellhouse', (2, SD + 4.4, 31.4), (0, 0, -1), .62, .14); board(s, 'sec_switchyard', (0, SD + 4.4, -31.4), (0, 0, 1), .62, .14); letters(s, 'cells_w', m1, 3.6, SD + 5.6, 1.15, .01)
    for c in K('cell'): cell(s, c)
    for c in K('stairs'): slatesteps(s, c)
    P1 = Side('x', 21.0, -1); switchboard(s, N('board_1'), P1, seed=3); switchboard(s, N('board_2'), P1, seed=4); switchboard(s, N('board_b_c2'), Side('z', 1.9, 1), free=(-20.75, -20.05), seed=6)
    for z0, z1 in ((18.8, 24.2), (-20.2, -12.8)):   # behind a board: glazed brick, meters' conduits, a lamp of its own
        A = lines_(z0, z1, (), .9); Y = lines_(SD + 2, SD + 4.4, (), .8); s.add(variant(sheet([([wr(a, .02, u), wr(b, .02, u), wr(b, .02, v), wr(a, .02, v)], wr.N) for a, b in zip(A, A[1:]) for u, v in zip(Y, Y[1:])], BRICK, 'tile'), .004), second(wr.box(z0 - .1, z1 + .1, 0, .08, SD + 4.4, SD + 4.5, STONE, 0, 1.4)), [ck.tube([(21.3, SD + 2, z), (21.3, H - .1, z)], .045, COPPER if i % 2 else IRON, 7) for i, z in enumerate(np.linspace(z0 + .5, z1 - .5, 6))])
    s.add([wl.box(z - .02, z + .02, -.01, .03, SD, SD + 3.6, STONE) for z in ()], [rbox(-21.4, -15.34, SD + 3.42, SD + 3.6, *sorted((z, z + g * .07)), STONE, .01, grid=1.4) for z, g in ((13.0, 1), (1.0, -1), (-6.0, 1), (-14.0, -1))], [rbox(-15.4, -15.33, SD + 3.42, SD + 3.6, a, b, STONE, .01, grid=1.4) for a, b in ((1, 13), (-14, -6))])
    for z, P in ((-1.8, m1), (-2.4, m2)): s.add([P.box(*sorted((x, x + g * .16)), -.02, .08, SD + 3.6, SD + 6.6, IRON, .01, 1.2) for x, g in ((-19.6, -1), (-17.2, 1))], P.box(-19.8, -17.0, -.02, .10, SD + 6.4, SD + 6.66, IRON, .01, 1.2), [P.box(-19.6 + .3 * i, -19.45 + .3 * i, .10, .105, SD + 6.46, SD + 6.60, AMBER, 0) for i in range(8)])
    # Copper along the roof: a trunk over every row of cells on hanging porcelain, and what comes down from it.
    for x, z0, z1, cells in ((-8.4, 8.0, 27.6, ('cell_1', 'cell_2')), (12.4, 8.0, 27.6, ('cell_3', 'cell_4')), (-4.75, -28.4, -4.0, ('cell_5', 'cell_6', 'cell_7', 'cell_8')), (6.75, -28.4, -4.0, ('cell_9', 'cell_10', 'cell_11', 'cell_12'))):
        y = H - 1.5
        for e in (-.26, .26): s.add(ck.tube(pl((x + e, y, z0), (x + e, y, z1), 2.2), .06, COPPER, 8, caps=True)); s.add([istring((x + e, y + .60, z), (x + e, y + .10, z), 3, .10, 8) for z in np.linspace(z0 + .5, z1 - .5, max(3, round((z1 - z0) / 4.6)))])
        s.add([sticks([((x - .55, y + .66, z), (x + .55, y + .66, z), (.08, .12)), ((x - .5, y + .66, z), (x - .5, line(z) - .1, z), .03), ((x + .5, y + .66, z), (x + .5, line(z) - .1, z), .03)], IRON) for z in np.linspace(z0 + .5, z1 - .5, max(3, round((z1 - z0) / 4.6)))])
        for nme in cells: c = N(nme); zc = c['c'][2] + c['s'][2] / 2 - .22; s.add([ck.tube([(x + e, y, zc), (x + e, SD + 2.6, zc), (x + g * .82, SD + 2.0, zc), (x + g * .82, SD + 1.06, zc)], .035, COPPER, 7, fillet=.18) for e, g in ((-.26, -1), (.26, 1))])
    for x, t in ((-10.2, 'aisle_1'), (1.0, 'aisle_2'), (12.5, 'aisle_3')): [s.add(sign(t, (x, SD + 5.2, -5.2 + g * .02), (0, 0, g), height=.42, offset=.005)) for g in (-1, 1)]; s.add(rbox(x - .8, x + .8, SD + 4.93, SD + 5.47, -5.215, -5.185, WHITE, .004), sticks([((x + g * .7, SD + 5.47, -5.2), (x + g * .7, line(-5.2) - .1, -5.2), .02) for g in (-1, 1)], IRON))
    # Drains along the wet floors.
    for x0, z0, x1, z1 in (p['box'] for p in C['pans']): s.add(rbox(x0 + .3, x1 - .3, SD - .02, SD + .005, z1 + .2, z1 + .42, BLACK, 0, grid=1.4)); s.small(okit.slim([(u - .012, u + .012, z1 + .2, z1 + .42) for u in np.arange(x0 + .35, x1 - .3, .09)], SD, SD + .016, IRON), sheet([([(u - .012, SD + .016, z1 + .2), (u + .012, SD + .016, z1 + .2), (u + .012, SD + .016, z1 + .42), (u - .012, SD + .016, z1 + .42)], (0, 1, 0)) for u in np.arange(x0 + .35, x1 - .3, .09)], IRON, 'grate'))
    sunk([(1, -4.3), (1, -3.2), (20.9, -3.2)], .07); wallpipe = lambda P, a, b, y, r=.09, m=GREY: (s.add(ck.tube(pl(P(a, .22, y), P(b, .22, y), 2.4), r, m, 8)), s.add([P.box(u - .04, u + .04, 0, .24, y - r - .05, y - r, IRON, 0) for u in np.arange(a + .6, b, 2.9)])); wallpipe(wl, 14.4, 31, SD + 5.4); wallpipe(wl, -31, -14.4, SD + 5.4); wallpipe(wr, -31, -2.6, SD + 5.0); wallpipe(wr, -1.6, 31, SD + 5.0); wallpipe(m1, -14.8, 21, SD + 7.2, .06, COPPER)
    [board(s, nme, at, n, H_, .15) for nme, at, n, H_ in (('boards', (-6.4, SD + 2.4, 31.4), (0, 0, -1), .6), ('mat', (21.4, SD + 2.6, 17.4), (-1, 0, 0), .55), ('hands', (21.4, SD + 2.6, 25.7), (-1, 0, 0), .55), ('danger', (-9.4, SD + 2.4, -1.8), (0, 0, 1), .6), ('look', (14.2, SD + 2.4, -1.8), (0, 0, 1), .6), ('shock', (9.4, SD + 2.4, 31.4), (0, 0, -1), .72), ('company', (13.4, SD + 4.6, 31.4), (0, 0, -1), .62), ('danger', (8.4, SD + 2.4, -31.4), (0, 0, 1), .6), ('mat', (21.4, SD + 2.6, -21.4), (-1, 0, 0), .55), ('hands', (-21.4, SD + 5.6, 8.6), (1, 0, 0), .5), ('boards', (6.0, SD + 2.4, -2.4), (0, 0, -1), .6))]
    s.add(sign('to_board', wl(17.6, .012, SD + 4.7), wl.N, height=.55, offset=.006)); stick(s, 'order', wb, -3.6, SD + 1.95, .9, .06); stick(s, 'order', wf, -4.6, SD + 1.95, .9, .06); stick(s, 'order', m1, -13.0, SD + 2.0, .9, .06); stick(s, 'chalk_amps', m1, 10.9, SD + 2.2, .85); stick(s, 'chalk_not', m2, -9.6, SD + 2.2, .6); stick(s, 'chalk_float', wl, 26.4, SD + 2.2, .6)
    heaps(s, SEC, 26, [(-21.2, -21.0, 23, 31, SD), (20.9, 21.1, 25, 31, SD), (20.9, 21.1, 0, 17, SD), (-20, -1, 30.9, 31.1, SD), (6, 20, 30.9, 31.1, SD), (-14, 20, -1.6, -1.4, SD), (-14, 20, -2.8, -2.6, SD), (-20, -3, -31.1, -30.9, SD), (3, 20, -31.1, -30.9, SD), (20.9, 21.1, -30, -21, SD)])
    for i, m in LAMPS:
        if i in used: continue
        x, y, z = m['p']; near = abs(z) > 31; hangs = ('wall', (0, math.copysign(1, z)), .2) if near else ('hang', line(z) - .1); lantern(s, h, m, i, 300 if near else 1900, hangs, 1.5 if near else 1.9)

if SEC == 'switchyard':
    tun = lambda p: p[2] < -20.99 and p[2] > -35.41 and -3.42 < p[0] < 20.02 and p[1] < SD + 4.21
    def mat(p, n, kind, name, surf):
        if kind == 'bed': return None
        if name.endswith('sill'): return STONE, 1
        if kind == 'quay': return (GRAVEL, 1) if n[1] > 0 else (CONC, 1)
        if kind in ('blastwall', 'roof'): return CONC, 1
        if tun(p) and n[1] == 0: return BRICK, .004
        return BRICK, 1
    h.build(s, mat, lambda p, n: ends(p, n) or p[1] > 6.5 and n[1] > 0, cell=1.4); s.outside(lambda: h.build(s, mat, lambda p, n: not (p[1] > 6.5 and n[1] > 0), cell=2.6)); common('concrete', 'concrete'); fences(25.4)
    y1 = next(p for p in C['pans'] if p.get('trench'))['box']; grating(s, y1[0], y1[2], y1[1], y1[3], SD)
    # Transformers, and the walls that would keep one that burns from the next.
    tops = [transformer(s, N(f'transformer_{i}'), i, 1 if i % 2 else -1) for i in range(1, 7)]
    for c in K('blastwall'):
        x0, x1, a, b, z0, z1 = ext(c); s.add([rbox(u - .16, u + .16, a, b - .12, z0 - .06, z1 + .06, CONC, .02, grid=1.2) for u in np.linspace(x0 + .16, x1 - .16, max(2, round((x1 - x0) / 2.9)))], variant(rbox(x0 - .05, x1 + .05, b - .12, b + .03, z0 - .09, z1 + .09, CONC, .015, grid=1.2), 1)); [s.add(sign('danger' if c['name'] == 'blast_5' else 'oil', ((x0 + x1) / 2 + g * .7, SD + 1.95, (z1 if g > 0 else z0) + g * .062), (0, 0, g), height=.6, offset=.006)) for g in (-1, 1)]
    # Two gantries, six wires through the whole yard on strings of discs, and a lead up from every bushing.
    WX = (-10, -7.4, -4.8, 4.8, 7.4, 10); Y = SD + 7.15
    def gantries():
        for i in range(1, 5): x0, x1, a, b, z0, z1 = ext(N(f'column_{i}')); x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(rbox(x0 - .04, x1 + .04, SD, SD + .34, z0 - .04, z1 + .04, CONC, .02, grid=1), lattice((x, SD + .3, z), (x, b + .8, z), .58, .58, .62, .085, .05), [rbox(x + g * .24 - .05, x + g * .24 + .05, b + .8, b + 2.2, z - .05, z + .05, GREY, 0, grid=1.2) for g in (0,)], sticks([((x, b + 2.15, z), (x - math.copysign(4.5, x), b + .85, z), .03)], IRON), hp.sphere(.09, at=(x, b + 2.25, z), mat=BRASS, seg=8, rings=6))
        for nme in ('beam_1', 'beam_2'): x0, x1, a, b, z0, z1 = ext(N(nme)); z = (z0 + z1) / 2; s.add(lattice((x0, (a + b) / 2, z), (x1, (a + b) / 2, z), .78, .78, .82, .085, .05)); s.add([istring((x, a, z), (x, Y + .06, z), 7, .13) for x in WX])
        for x in WX:
            r = 5.1 if x else 0
            for a, b, n in (((x, Y, 17.6), (x, Y, 1.2), 12), ((x, Y, 17.6), (x, SD + 5.5, 34.6), 12), ((x, Y, 1.2), (x, SD + 6.45, -20.1), 14)): lead(s, a, b, .014, .012, n)
            s.add(insulator((x, SD + 6.0, -20.25), .42, .12, 3), rbox(x - .1, x + .1, SD + 5.94, SD + 6.0, -20.42, -20.1, IRON), istring((x, SD + 5.5, 34.6), (x, SD + 5.2, 35.4), 4, .12))
    s.outside(gantries)
    for i, tp in enumerate(tops):
        for j, p in enumerate(tp): x = WX[j] if p[0] < 0 else WX[5 - j]; z = p[2] + (0 if i < 2 else -1.2 * (j - 1) * 0); yz = Y - (.012 * 4 * 16.4 * .25) if 1.2 < z < 17.6 else SD + 5.5 + (Y - SD - 5.5) * (34.6 - z) / 17 if z > 17.6 else Y; lead(s, p, (x, yz - .05, z), .011, .05, 7)
    s.add([variant(P.box(17.28, 17.92, -.02, .08, SD + .02, SD + 1.12, SLATE, .012), .75) for P in (Side('z', -20.4, 1), Side('z', -21.0, -1))])
    # The wall across, the hood the shutter goes up into, the bus tunnel.
    w1, w2, wr, wfr = Side('z', -20.4, 1), Side('z', -21.0, -1), Side('z', 35.4, -1), Side('z', -35.4, 1); piers(s, w1, -25.4, 25.4, SD, SD + 6, 5.4, skip=((11.2, 16.8),), clear=((-9, 9),)); piers(s, wr, -26, 26, SD, SD + 5, 5.2, skip=((-3, 3),)); gateway(s, 14, -20.4, 1); gateway(s, 14, -21.0, -1); gateway(s, 0, 35.4, -1); gateway(s, 0, -35.4, 1); board(s, 'sec_switchyard', (0, SD + 4.35, 35.4), (0, 0, -1), .55, .14); board(s, 'sec_tunnel', (14, SD + 4.42, -20.4), (0, 0, 1), .62, .14)
    s.outside(lambda: gatehood(s, 0, -35.4, 1, SD + 6, y1=SD + 7.05))
    letters(s, 'works', w1, -.6, SD + 4.5, 1.05); letters(s, 'co', w1, -.6, SD + 3.3, .7)
    for P, a, b in ((Side('z', -27.4, 1), 3.4, 20), (Side('z', -21, -1), -3.4, 11.4), (Side('x', 3.4, -1), -35.4, -27.4), (Side('x', -3.4, 1), -35.4, -21)):
        for j, y in enumerate((SD + 3.32, SD + 3.64, SD + 3.96)): s.add(ck.tube(pl(P(a + .1, .22, y), P(b - .1, .22, y), 2.4), .038, COPPER, 7)); s.add([hp.lathe([(.05, 0), (.075, .03), (.05, .07), (.07, .11), (.04, .17), (0, .17)], at=P(u, .02, y), axis=P.axis, rot=(0, 0, 0) if P.n > 0 else ((0, 180, 0) if P.axis == 'x' else (180, 0, 0)), mat=GLAZE, verts=8) for u in np.arange(a + .7, b - .3, 2.1)])
        s.add(variant(P.box(a, b, 0, .035, SD, SD + 1.15, BRICK, 0, 1.6), .5), P.box(a, b, 0, .05, SD + 1.15, SD + 1.21, BRASS, 0, 2))
    P = Side('z', -27.4, 1); s.add(P.box(7.0, 10.2, -.01, .045, SD + .75, SD + 2.95, IRON, .01, 1.2), variant(P.box(7.08, 10.12, .03, .055, SD + .83, SD + 2.87, SLATE, 0, .9), .5)); s.add([rbox(x - .1, x + .1, SD + 4.05, SD + 4.2, *z, CONC, 0, grid=1.6) for x, z in [(u, (-27.4, -21)) for u in (6, 10.4, 17.6)]], [rbox(-3.4, 3.4, SD + 4.05, SD + 4.2, z - .1, z + .1, CONC, 0, grid=1.6) for z in (-23.6, -28.2, -32.6)])
    board(s, 'sec_beds', (0, SD + 3.72, -35.4), (0, 0, 1), .42, .13); board(s, 'look', (12.4, SD + 2.1, -27.4), (0, 0, 1), .5, .07); s.add(sign('to_tunnel', w1(8.4, .012, SD + 2.4), w1.N, height=.5, offset=.006))
    [board(s, nme, at, n, H_, .1) for nme, at, n, H_ in (('danger', (5.4, SD + 2.1, 35.4), (0, 0, -1), .6), ('look', (-5.4, SD + 2.1, 35.4), (0, 0, -1), .6), ('boards', (-3.6, SD + 2.1, -20.4), (0, 0, 1), .6), ('breaker', (2.6, SD + 2.1, -20.4), (0, 0, 1), .55), ('shock', (22.4, SD + 2.3, -20.4), (0, 0, 1), .7), ('pipe', (-20.6, SD + 2.1, -20.4), (0, 0, 1), .55))]; stick(s, 'order', wr, 8.6, SD + 1.9, .9, .06); stick(s, 'order', w1, 19.4, SD + 1.8, .9, .06); stick(s, 'order', Side('x', -3.4, 1), -25.4, SD + 1.9, .85, .04); stick(s, 'chalk_amps', Side('x', 3.4, -1), -30.4, SD + 2.2, .8, .01)
    sunk([(-14, 25.7), (-14, 26.6), (-25.3, 26.6)]); sunk([(9, 13.7), (9, 15.6), (25.3, 15.6)]); sunk([(-5.6, -2.5), (-5.6, 2.4), (-25.3, 2.4)]); sunk([(17, -2.5), (17, -1.8), (25.3, -1.8)]); [wallmain(g * 25.24, -20.2, 35.0, g) for g in (-1, 1)]
    s.add([rbox(x0, x1, SD - .05, SD + .03, z0, z1, CONC, .01, grid=1.1) for g in (-1, 1) for x0, x1 in (sorted((g * 15.6, g * 15.9)),) for z0, z1 in ((24.3, 35.3), (13.6, 22.9), (3.4, 12.2))])   # kerbs round the bays, flush
    heaps(s, SEC, 60, [(-25.2, -25.0, -20, 34, SD), (25.0, 25.2, -20, 34, SD), (-25, -3, 35.0, 35.2, SD), (3, 25, 35.0, 35.2, SD), (-25, 11, -20.2, -20.0, SD), (-24, -16, 22.9, 23.1, SD), (16, 24, 22.9, 23.1, SD), (-24, -16, 12.3, 12.5, SD), (16, 24, 13.3, 13.5, SD), (-2.6, 2.6, 19.3, 19.5, SD)])
    for i, m in LAMPS:
        x, y, z = m['p']
        if i in used: continue
        fix = ('hang', SD + 4.2) if i in (11, 12, 13, 14) and z < -21 else ('wall', (math.copysign(1, x), 0), .40) if abs(z - 23.6) < .1 else ('wall', (math.copysign(1, x), 0), .12) if abs(abs(x) - 12.4) < .1 and z > 0 else ('wall', (0, 1 if z > 0 else -1), .2); lantern(s, h, m, i, 210 if z < -20.5 else 170, fix)

if SEC == 'beds':
    def mat(p, n, kind, name, surf):
        if kind == 'bed': return None
        if name.endswith('sill'): return STONE, 1
        if kind == 'bank': return CLAY, 1
        if name.startswith('fence'): return (CLAY, 1) if n[1] > 0 else None
        return BRICK, 1
    h.build(s, mat, ends, cell=1.15); common('timber', 'board', .5); fences(29.6)
    wb, wf = Side('z', 39.4, -1), Side('z', -34.1, 1); piers(s, wb, -5, 5, SD, SD + 5, 5, skip=((-3, 3),)); s.add(second(wb.box(-32, 32, -.3, .2, SD + 4.94, SD + 5.07, STONE, 0, 1.8)), variant(wb.box(-32, 32, 0, .05, SD + 4.64, SD + 4.94, BRICK, 0, 1.8), 1)); gateway(s, 0, 39.4, -1); board(s, 'sec_beds', (0, SD + 4.35, 39.4), (0, 0, -1), .55, .14)
    # What was scraped off the beds and never sent: two mounds behind boards.
    for nme, g in (('mound_l', -1), ('mound_r', 1)):
        x0, x1, y0, y1, z0, z1 = ext(N(nme)); P = Side('z', z0, -1); wk.boards(s, P, x0, x1, y0, y1 - .05, d=-.03, step=.26, new=0, seed=g + 5); inner = x1 if g < 0 else x0; Pi = Side('x', inner, -g); wk.boards(s, Pi, z0, z1, y0, y1 - .05, d=-.03, step=.26, new=0, seed=g + 8); s.add([P.box(u - .11, u + .11, -.02, .10, y0, y1 + .05, BOARD, 0, 1.2) for u in np.linspace(x0 + .2, x1 - .2, 9)], [P.box(x0, x1, -.02, .06, y0 + v, y0 + v + .16, BOARD, 0, 1.4) for v in (.45, 1.9)], [Pi.box(z0, z1, -.02, .06, y0 + v, y0 + v + .16, BOARD, 0, 1.4) for v in (.45, 1.9)])
        s.add(salt(ck.grid(lambda u, v: (x0 + (x1 - x0) * u, y1 - .02 + (1.35 * math.sin(math.pi * v) ** .8 * (.72 + .28 * math.sin(u * 13 + g) * math.sin(u * 5.3)) + .06 * math.sin(u * 61 + v * 9)) * min(1, 7 * u, 7 * (1 - u)), z0 + (z1 - z0) * v), 26, 7, CLAY, lambda u, v: ((x1 - x0) * u, 5.6 * v), flip=True)))
    # The battery house: tall windows with nobody behind them, its name, and in the middle of the wall the marble the earthing switch sits on.
    B1 = SD + 9; piers(s, wf, -22, 22, SD, B1, 5.5, w=.95, d=.2, skip=((-2.7, 2.7),), clear=((-6.3, 6.3),)); piers(s, wf, -29.6, -22.1, SD, SD + 5, 3.7); piers(s, wf, 22.1, 29.6, SD, SD + 5, 3.7); [windowbay(s, wf, x, SD + 2.5, 2.1, 4.4, lit=False, bars=4) for x in (-19.25, -13.75, -8.25, 8.25, 13.75, 19.25)]; [windowbay(s, wf, x, SD + 5.3, 1.1, 1.8, lit=False, bars=2) for x in (-4.4, 4.4)]
    letters(s, 'battery_w', wf, 0, SD + 7.75, 1.05); board(s, 'earth', (0, SD + 3.55, -34.1), (0, 0, 1), .62, .10); board(s, 'battery', (-4.5, SD + 2.3, -34.1), (0, 0, 1), .55, .10); board(s, 'mat', (4.6, SD + 2.3, -34.1), (0, 0, 1), .55, .10); stick(s, 'chalk_float', wf, 7.0, SD + 1.95, .5, .05)
    s.add(wf.box(-1.25, 1.25, -.01, .035, SD + .30, SD + 2.95, IRON, .01, 1), variant(wf.box(-1.15, 1.15, .02, .05, SD + .40, SD + 2.85, SLATE, 0, .8), .5), [wf.box(g * 1.5 - .06, g * 1.5 + .06, 0, .05, SD, SD + 4.6, COPPER, 0, 1.2) for g in (-1, 1)], [wf.box(*sorted((g * 1.1, g * 1.56)), .035, .06, SD + 2.2, SD + 2.32, COPPER) for g in (-1, 1)], [rbox(g * 1.5 - .3, g * 1.5 + .3, SD - .04, SD + .03, -34.1, -33.5, IRON, .01) for g in (-1, 1)], [wf.box(g * 1.5 - .1, g * 1.5 + .1, 0, .07, SD + v, SD + v + .07, GLAZE) for g in (-1, 1) for v in (1.1, 2.6, 3.9)])
    s.add([second(rbox(-22.1, 22.1, B1, B1 + .16, *z, STONE, .012, grid=1.8)) for z in ((-34.35, -33.9),)], [rbox(x - .35, x + .35, B1 - .02, B1 + 1.0, -36.6, -35.9, BRICK, 0, grid=1) for x in (-16, 16)], [hp.lathe([(.18, 0), (.16, .5), (.26, .52), (0, .75)], at=(x, B1 + 1.0, -36.25), mat=GREY, verts=10) for x in (-16, 16)])
    # The ring gantry.
    def ring():
        RAIL = C['charge']['ring']['y']; pts = [V3(x, 0, z) for x, z in C['charge']['ring']['pts']]
        for i in range(1, 9):
            x0, x1, a, b, z0, z1 = ext(N(f'leg_{i}')); x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(rbox(x0 - .03, x1 + .03, SD, SD + .55, z0 - .03, z1 + .03, CONC, .03, grid=1), lattice((x, SD + .5, z), (x, b, z), .96, .96, 1.18, .13, .07), [sticks([((x0 + a * .94 + .03, y, z0 + b * .94 + .03), (x0 + c * .94 + .03, y, z0 + d * .94 + .03), .14) for a, b, c, d in ((0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0))], GREY) for y in (SD + 6.2, SD + 12.4)], lattice((x, b, z), (x, b + 3.4, z), .5, .5, .85, .09, .05))
            e = ext(N(f'arm_{i}')); X_ = i <= 4; y = (e[2] + e[3]) / 2; far = (e[1] if abs(e[1]) < abs(e[0]) else e[0]) if X_ else (e[5] if abs(e[5]) < abs(e[4]) else e[4]); near = x if X_ else z; pt = lambda u, yy: (u, yy, z) if X_ else (x, yy, u); s.add(lattice(pt(near, y), pt(far, y), .56, .76, 1.0, .10, .055)); g = math.copysign(1, near)
            for f in (.45, .92): u = near + (far - near) * f; a_, b_ = V3(*pt(near, b + 3.3)), V3(*pt(u, e[3])); m0, m1 = a_.lerp(b_, .72), a_.lerp(b_, .90); s.add(sticks([(tuple(a_), tuple(m0), .035), (tuple(m1), tuple(b_), .035)], IRON), istring(tuple(m0), tuple(m1), 8, .15, 8))
            s.add(sticks([(pt(near - g * .5, SD + 14.6), pt(near - g * 4.6, e[2]), .13)], GREY))
        for p, r in zip(pts, pts[1:] + pts[:1]): a, b = p + V3(0, RAIL + .44, 0), r + V3(0, RAIL + .44, 0); s.add(lattice(tuple(a), tuple(b), .58, .72, .9, .09, .05), bar(tuple(p + V3(0, RAIL + .02, 0)), tuple(r + V3(0, RAIL + .02, 0)), .30, .05, IRON), bar(tuple(p + V3(0, RAIL + .10, 0)), tuple(r + V3(0, RAIL + .10, 0)), .05, .14, STEEL))
        s.add([hp.lathe([(.34, -.03), (.34, .03), (0, .03)], at=tuple(p + V3(0, RAIL + .80, 0)), mat=GREY, verts=10) for p in pts])
    s.outside(ring)
    for i, x, z, n in ((2, -24.2, 11.9, (0, 0, -1)), (4, 24.2, 11.9, (0, 0, -1)), (6, -10, 27.9, (0, 0, -1)), (8, 10, 27.9, (0, 0, -1))): board(s, 'ring', (x, SD + 3.0, z), n, .30, .06); s.add(sign(f'wn_{i}', (x, SD + 3.6, z - .01), n, height=.5, offset=.004) if False else rbox(x - .5, x + .5, SD + 2.8, SD + 3.2, z - .02, z + .02, BLACK, 0))
    [board(s, nme, P(a, 0, y), P.N, H_, .09) for nme, P, a, y, H_ in (('look', Side('z', 34.4, -1), -7.4, SD + 1.75, .6), ('boards', Side('z', 34.4, -1), 7.4, SD + 1.75, .6), ('breaker', Side('z', 34.4, -1), -13.6, SD + 1.7, .55), ('pipe', Side('z', 34.4, -1), 13.6, SD + 1.7, .55), ('danger', wf, -26, SD + 2.4, .6), ('shock', wf, 26, SD + 2.4, .7))]; stick(s, 'order', wb, -4.3, SD + 1.9, .9, .06); stick(s, 'order', wf, -2.0, SD + 1.9, .85, .06)
    [wallmain(g * 29.44, -33.8, 39.2, g) for g in (-1, 1)]; sunk([(5.2, 25.3), (5.2, 26.2), (29.5, 26.2)]); sunk([(20.8, -5.2), (29.5, -5.2)]); sunk([(-5.2, -25.3), (-5.2, -26.2), (-29.5, -26.2)]); sunk([(-20.8, 5.2), (-29.5, 5.2)])
    heaps(s, SEC, 70, [(-29.4, -29.2, -33, 38, SD), (29.2, 29.4, -33, 38, SD), (-29, -5, 33.9, 34.2, SD), (5, 29, 33.9, 34.2, SD), (-28, -3, -33.8, -33.6, SD), (3, 28, -33.8, -33.6, SD)])
    for i, m in LAMPS:
        x, y, z = m['p']
        if i in used: continue
        fix = ('wall', (0, 1 if z > 0 else -1), .2) if abs(x) < 4 else ('wall', (math.copysign(1, x), 0), .12) if abs(x) > 20 else ('wall', (0, math.copysign(1, z)), .12); lantern(s, h, m, i, 200, fix)
s.export(f'convoy/station_{SEC}.glb')
