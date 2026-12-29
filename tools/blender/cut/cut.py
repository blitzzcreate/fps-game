"""The four sections of the Cut.  run.sh tools/blender/cut/cut.py wharf|flight|dock|harbour [--fast | --nobake]   ->  convoy/cut_<section>.glb
Not in here: what docs/handoff/canalart.md lists as somebody else's (leaves, paddle gear, plates, pumps, dials, capstan, water, barges, the Receiver)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ckit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = CSet(SEC); C = CAR[SEC]; W, _, L = C['size']; X, Z = W / 2, L / 2; K = lambda k: tkit.cols(SEC, k); N = lambda n: next(c for c in C['colliders'] if c['name'] == n); q = random.Random(SEC); M = {m['name']: m for m in C['markers']}; T = CD + LOCK['quay']; Q1, Q2 = T + 4, T + 8
kit.ALIAS['M_t_white'] = WHITE
RECEIVER = ('pontoon', 'leg_', 'spud_', 'house_', 'mast', 'engine_', 'tank', 'rail_d', 'stage'); theirs = lambda c: SEC == 'harbour' and c['name'].startswith(RECEIVER)
h = Shell(SEC)
def skip(p, n):
    """Faces nobody can get to see: the outside of the trench, the foot, the ends that stand against the next section."""
    x, y, z = p
    if abs(abs(x) - X) < .01 and n[0] or y < -.59: return True
    if abs(abs(z) - Z) < .01 and n[2] * z > 0: return not (SEC == 'harbour' and z < 0)
    return False
h.build(s, skip=skip, cell=1.0 if SEC == 'harbour' else .9, mat=lambda p, n, kind, name: (FLAG, 0) if name in ('bed_d2', 'bed_sluice') and n[1] > 0 else None)   # a dry dock has a floor
if SEC == 'dock': s.outside(lambda: h.build(s, skip=lambda p, n: not (abs(abs(p[2]) - Z) < .01 and n[2] * p[2] > 0 and p[1] > 7), cell=1.6))   # its two ends, seen from the flight and from the basin

# ── what every section has
for c in C['colliders']:
    k = c['kind']
    if theirs(c):
        if not c['name'].startswith('rail'): s.ghost.append(ext(c))
        continue
    if k == 'rail': rail(s, c)
    elif k == 'bars': bars(s, c)
    elif k == 'bollard': bollard(s, c); q.random() < .6 and coil(s, c['c'][0] + (.9 if c['c'][0] > 0 else -.9), c['c'][2] + .3, c['c'][1] - c['h'] / 2)
    elif k == 'beam': beam(s, c, 1 if (c['c'][0] > 0) else -1)
    elif k == 'gatewalk': planks(s, c)
    elif k == 'blocks': blocks(s, c)
    elif k == 'crate': lot(s, c)
    elif k in ('ladder', 'stairs'): tkit.flight(s, c, ASHLAR)
    elif k == 'door': sliding(s, c, 'company')
    elif k in ('gate', 'pumpcase'): s.ghost.append(ext(c)) if k == 'pumpcase' or c['name'] not in ('leaf_d2',) else None
for m in C['markers']:
    if m['type'] == 'rung': rungs(s, m)
    elif m['type'] == 'post': depth(s, m)
for g in C['gates']: mouth(s, h, g, M[g['valve']], sgn=g['id'] not in ('d1',)); lane(s, h, g)
quayface(s, h)
LAMPS = [m for m in C['markers'] if m['type'] == 'light']
def lamps(watt=330, own=lambda i, m: {}, only=None):
    for i, m in enumerate(LAMPS, 1):
        if only and i not in only: continue
        k = dict(watt=watt); k.update(own(i, m)); lamp(s, h, m, i, **k)
def drifts(n, rects):
    """Salt the wind has left along the foot of walls: (x0, x1, z0, z1, y), long and low."""
    for _ in range(n): x0, x1, z0, z1, y = q.choice(rects); x, z = q.uniform(x0, x1), q.uniform(z0, z1); stands(SEC, x, z, y, .5) or drift(s, x, z, y, *((.5, q.uniform(.8, 1.7)) if x1 - x0 < z1 - z0 else (q.uniform(.8, 1.7), .5)), q.uniform(.10, .20))
def sidewalls(names, y=None):
    for n in names: c = N(n); x0, x1, y0, y1, z0, z1 = ext(c); g = -1 if x0 > 0 else 1; wall(s, 'x', x1 if g > 0 else x0, g, z0, z1, y if y is not None else y0, y1)
def bill(at, n, height=.95): s.small(sign('order', at, n, height=height, offset=.008))
def paintfloor(name, x, z, y, up=(0, 0, -1), height=.6): s.add(sign(name, (x, y + .004, z), (0, 1, 0), up, height=height, offset=.006))

if SEC == 'wharf':
    sidewalls(('wall_l1', 'wall_l2', 'wall_r1', 'wall_r2')); wall(s, 'z', 23.4, -1, -21.4, 21.4, T, T + 5)
    gateway(s, 0, CD + 1.2, -23.4, 1, title=None); s.add([rbox(-22, 22, T + 1.04, T + 1.16, -24, -23.36, ASHLAR, .02, grid=.95)])
    x0, x1, a, b, z0, z1 = ext(N('swing')); s.add([rbox(x - .06, x + .06, T - .62, T - .02, z0 + .02, z1 - .02, IRON, .01, grid=.9) for x in (x0 + .22, x1 - .22)], hp.lathe([(.9, -.62), (.9, -.45), (.5, -.40), (.5, -.2), (0, -.2)], at=((x0 + x1) / 2, T, -.9), mat=IRON, verts=18))
    cabin(s, N('cabin_1'), doors=[('l', -18.1), ('b', 16.6, BLUE)], windows=[('l', -16.6), ('l', -19.7), ('b', 18.6), ('f', 17.9)], chimney=(19.2, -17.0), name=('l', -18.1, 'keeper', 2.45)); cabin(s, N('cabin_2'), doors=[('r', -1.9)], windows=[('r', .3), ('b', -19), ('f', -19, 1.15, False)], ridge='z', chimney=(-19.9, .4), name=('r', -1.9, 'toll', 2.72))
    # Where the ropeway tips: a shoot of boards out over Basin Nine, higher than a head, and what has missed the barge.
    y0, y1 = T + 4.7, T + 3.0; z0, z1 = 23.4, 18.6
    for i in range(5): x = -8.8 + .44 * i; s.add(hp.between((x, y0, z0), (x, y1, z1), lambda l: timber((.42, l, .05), (0, 0, 0), (0, 0, 0), OAK, .006, .9, i % 2 == 0)))
    for x in (-9.05, -6.8): s.add(hp.between((x, y0 + .28, z0), (x, y1 + .28, z1), lambda l: timber((.06, l, .62), (0, 0, 0), (0, 0, 0), OAK, .01, .9))); s.add(tube([(x, y1 - .1, z1 + .4), (x, T + 1.7, 23.4)], .05, IRON, 6), tube([(x, y1 + .5, z1 + .3), (x, T + 5, 23.3)], .018, IRON, 4))
    s.add(kit.salt_heap(-7.9, T + 3.5, 20.6, .85, 1.6, .5, n=11, mat=SALT)); [drift(s, x, z, T, rx, rz, .20) for x, z, rx, rz in ((-7.6, 20.7, 1.5, .6), (-9.6, 21.2, .9, .8), (-6.2, 21.3, .8, .6))]
    board(s, 'company', (-13.6, T + 3.6, 23.4), (0, 0, -1), .62, .14); board(s, 'sec_wharf', (13, T + 3.3, 23.4), (0, 0, -1), .75, .14); board(s, 'sec_flight', (0, CD + 4.4 + .55, -23.4), (0, 0, 1), .62, .12); board(s, 'lock_9', (-3.6, T - .95, -17), (0, 0, 1), .62); board(s, 'lock_9', (3.6, T - .95, 2.6), (0, 0, -1), .62); board(s, 'deep', (21.4, T + 1.9, 11), (-1, 0, 0), .55, .14); board(s, 'gates', (-21.4, T + 1.9, -17.8), (1, 0, 0), .55, .14); board(s, 'race', (21.4, T + 1.9, .9), (-1, 0, 0), .55, .14); board(s, 'hands', (4.6, T + 2.1, 23.4), (0, 0, -1), .55, .14)
    bill((9.6, T + 1.85, 23.26), (0, 0, -1)); bill((15.38, T + 1.55, -20.1), (-1, 0, 0), .8); bill((-16.96, T + 1.6, 1.0), (1, 0, 0), .8); s.small(sign('chalk_supper', (21.26, T + 1.7, 7.4), (-1, 0, 0), height=.6, offset=.01))
    paintfloor('race_floor', 11.5, .2, T, height=.9); paintfloor('race_floor', 11.5, -6.0, T, up=(0, 0, 1), height=.9); paintfloor('sea', 7.6, -8.2, T, height=.55); [chevron(s, 7.6, z, T, (0, -1), .8) for z in (-9.4, -10.4)]
    drifts(26, [(-21.1, -20.9, -23, 23, T), (20.9, 21.1, 0, 23, T), (20.9, 21.1, -23, -6, T), (-20, 20, 22.9, 23.1, T), (-20, -6, -23.1, -22.9, T), (6, 20, -23.1, -22.9, T)])
    lamps(310, lambda i, m: dict(watt=170) if i in (9, 10) else dict(watt=260) if i in (11, 12) else {})

if SEC == 'flight':
    sidewalls(('wall_l1', 'wall_r1', 'wall_l2', 'wall_r2', 'wall_l3', 'wall_r3')); wall(s, 'z', 35.4, -1, -21.4, 21.4, Q2, Q2 + 5, skip=((-3, 3),)); gateway(s, 0, Q2, 35.4, -1, title='sec_flight', H=.62); gateway(s, 14, CD + 1.2, -35.4, 1); board(s, 'sec_dock', (14, CD + 4.4 + .55, -35.4), (0, 0, 1), .62, .12); s.add(rbox(-22, 22, T + 1.04, T + 1.16, -36, -35.36, ASHLAR, .02, grid=.95))
    # The houses over the second lock: three gables a side, their backs to the trench and their windows on the water.
    for n, g in (('cabins_l', -1), ('cabins_r', 1)):
        c = N(n); x0, x1, y0, y1, z0, z1 = ext(c); inn, D = ('r' if g < 0 else 'l'), (z1 - z0) / 3; cen = [z0 + D * (i + .5) for i in range(3)]
        cabin(s, c, doors=[('b', g * 8.6), ('b', g * 14.4, BLUE)], windows=[(inn, z + d, 1.35, (i + (d > 0)) % 3 != 1) for i, z in enumerate(cen) for d in (-1.35, 1.35)] + [('b', g * v, 1.15, v != 17) for v in (6.95 + .2, 10.6, 12.4, 17)] + [('f', g * v, 1.3, v in (8, 15)) for v in (8, 11.5, 15)], rise=0)
        for i, z in enumerate(cen): roof(s, x0, x1, z - D / 2, z + D / 2, y1, 1.9, 'x', .16); s.add(second(rbox(g * 13 - .4, g * 13 + .4, y1 + .2, y1 + 3.0, z - .3 + .9, z + .3 + .9, ASHLAR, .02, grid=.9)), [hp.lathe([(.13, 0), (.11, .42), (0, .4)], at=(g * 13 + e, y1 + 3.0, z + .9), mat=RUST, verts=9) for e in (-.2, .2)])
        P = Side('x', g * 6, -g); s.add(second(P.box(z0, z1, 0, .05, y0 - .012, y0 + .16, ASHLAR, .01, .95)), P.box(z0, z1, 0, .06, y1 - .2, y1, WHITE, 0, 1.4)); board(s, 'keeper', (g * 8.6, y0 + 2.5, z1), (0, 0, 1), .3); s.small([P.box(z - 1.35 - .55, z - 1.35 + .55, .06, .30, y0 + .90, y0 + 1.10, OAK) for z in cen])
        # washing line and a drain, for somebody lives here
        s.add([tube([(g * 5.90, y1 - .1, z), (g * 5.90, y0 + .1, z), (g * 5.90, y0 - .6, z)], .045, IRON, 7) for z in (cen[0] + D / 2, cen[1] + D / 2)])
    cabin(s, N('cabin_0'), doors=[('l', -22.9)], windows=[('l', -20.9), ('b', 19), ('f', 19)], ridge='z', chimney=(20, -20.6), name=('l', -22.9, 'keeper', 2.45)); cabin(s, N('pumphouse'), doors=[('r', -30.2)], windows=[('r', -28.6), ('b', -17.4)], chimney=None, name=('b', -17.4, 'company', 2.55))
    board(s, 'lock_8', (3.9, Q2 - .95, 16.2), (0, 0, 1), .62); board(s, 'lock_7', (3.9, Q1 - .9, 9), (0, 0, -1), .62); board(s, 'lock_6', (-5.6, T - .9, -17), (0, 0, -1), .62); board(s, 'gates', (-14, Q2 + 1.9, 35.4), (0, 0, -1), .55, .14); board(s, 'hands', (12, Q2 + 1.9, 35.4), (0, 0, -1), .55, .14); board(s, 'deep', (-21.4, Q2 + 1.9, 23), (1, 0, 0), .55, .14); board(s, 'race', (-21.4, T + 1.9, -29), (1, 0, 0), .55, .14); board(s, 'deep', (21.4, T + 1.9, -18), (-1, 0, 0), .55, .14); board(s, 'company', (21.4, Q1 + 3.0, 9), (-1, 0, 0), .6, .14)
    bill((6.6, Q2 + 1.85, 35.26), (0, 0, -1)); bill((21.26, Q1 + 1.85, 12.4), (-1, 0, 0)); bill((16.96, T + 1.5, -24.1), (-1, 0, 0), .8); s.small(sign('chalk_supper', (-21.26, Q1 + 1.7, 8.4), (1, 0, 0), height=.6, offset=.01)); s.add(sign('mind', (3.4, T + 3.2, -12.4), (0, 0, -1), height=.26, offset=.01)) if False else None
    paintfloor('sea', 19.6, 16.4, Q2, height=.5); paintfloor('sea', -19.6, 16.4, Q2, height=.5); paintfloor('sea', 14, -24.0, T, height=.8); [chevron(s, x, 17.4, Q2, (0, -1), .8) for x in (-19.6, 19.6)]; paintfloor('race_floor', -12.4, -30.7 + 0, T, height=.8) if not stands(SEC, -12.4, -30.7, T, .4) else None
    drifts(34, [(-21.1, -20.9, 16, 35, Q2), (20.9, 21.1, 16, 35, Q2), (-21.1, -20.9, 4, 10, Q1), (20.9, 21.1, 4, 10, Q1), (-21, 21, 34.9, 35.1, Q2), (20.9, 21.1, -35, -14, T), (-21.2, -20.8, -31, -17, T), (-20, -8, -13.9, -13.7, T), (8, 20, -13.9, -13.7, T), (-7, 11, -35.2, -35, T)])
    s.ghost += [ext(N('leaf_f1'))]; lamps(310, lambda i, m: dict(watt=170) if i in (3, 4, 15, 16) else dict(watt=230) if i in (8, 9) else {})

if SEC == 'dock':
    s.wg = 1.7; R = 15.0; S = CD + 1.2; HALLS = ((22, 35.4), (-15, 20), (-35.4, -17))
    for z0, z1 in HALLS:   # boards under the slates, and what carries them
        s.add(sheet([([(a, R, c), (b, R, c), (b, R, d), (a, R, d)], (0, -1, 0)) for a, b in zip(lines_(-25.4, 25.4, (), 2.6), lines_(-25.4, 25.4, (), 2.6)[1:]) for c, d in zip(lines_(z0, z1, (), 2.6), lines_(z0, z1, (), 2.6)[1:])], OAK, 'stone')); s.add([rbox(-25.4, 25.4, R - .16, R, z - .06, z + .06, IRON, 0, grid=2.2) for z in ()])
        n = max(2, round((z1 - z0) / 7.2)); s.add([oak(x - .09, x + .09, R - .24, R, z0, z1, g=2) for x in np.linspace(-24, 24, 13)])
        for i in range(n):
            z = z0 + (z1 - z0) * (i + .5) / n; b = R - 1.75; A = lambda x: R - .30; s.add([rbox(-25.4, 25.4, y, y + .10, z - .11, z + .11, IRON, 0, grid=2) for y in (b, R - .36)], [rbox(*sorted((g * 25.4, g * 25.0)), b - 1.2, b + .1, z - .16, z + .16, IRON, .01) for g in (-1, 1)]); m = 16; w = 50.8 / m
            for j in range(m): x = -25.4 + w * j; up = j % 2 == 0; s.add(hp.between((x, b + .1 if up else R - .3, z), (x + w, R - .3 if up else b + .1, z), lambda l: rbox(-.035, .035, -l / 2, l / 2, -.05, .05, IRON, 0)))
            s.add([rbox(x - .03, x + .03, b, R - .3, z - .05, z + .05, IRON, 0) for x in np.linspace(-19.05, 19.05, 7)])
    n0 = len(s.big)
    # The outside: four spans of slate with lit lanterns along their ridges, seen from the flight above and from the basin below.
    for i in range(4):
        x0 = -26 + 13 * i; roof(s, x0, x0 + 13, -36, 36, R + .6, 2.4, 'z', 0); m = x0 + 6.5; s.add(rbox(m - .8, m + .8, R + 2.75, R + 3.0, -30, 30, OAK, 0, grid=2.4), rbox(m - .95, m + .95, R + 3.75, R + 3.86, -30.2, 30.2, LEAD, 0, grid=2.4))
        for g in (-1, 1): P = Side('x', m + g * .72, g); s.add(second(P.box(-30, 30, -.02, .0, R + 3.0, R + 3.75, LENS, 0, 2.4)), [P.box(z - .03, z + .03, 0, .05, R + 3.0, R + 3.75, WHITE) for z in np.linspace(-30, 30, 16)])
        s.add([P2.box(m - .72, m + .72, -.02, 0, R + 2.95, R + 3.76, OAK) for P2 in (Side('z', -30, -1), Side('z', 30, 1))])
    s.add([rbox(-26, 26, R, R + .62, *sorted((g * 36, g * 35.96)), ASHLAR, 0, grid=1.4) for g in (-1, 1)], [rbox(-26.04, 26.04, R + .45, R + .66, *sorted((g * 35.9, g * 36.14)), ASHLAR, .02, grid=1.4) for g in (-1, 1)], [rbox(*sorted((g * 25.96, g * 26)), R, R + .62, -36, 36, ASHLAR, 0, grid=2) for g in (-1, 1)])
    for g in (-1, 1):
        for i in range(8): x = -22.75 + 6.5 * i; window(s, Side('z', g * 36, g), x, 11.3, 1.9, 2.1, lit=i % 3 != 1)
    board(s, 'sec_dock', (14, 10.2, 36), (0, 0, 1), .9); board(s, 'company', (0, 9.6, -36), (0, 0, -1), 1.3); s.shell += s.big[n0:]; del s.big[n0:]
    # Walls inside.
    for g, n in ((-1, 'wall_l'), (1, 'wall_r')):
        f = g * 25.4; [wall(s, 'x', f, -g, z0, z1, y, R - .3, course=1.18) for z0, z1, y in ((22, 35.4, T), (-15, 20, T), (-35.4, -21 if g > 0 else -17, S))]
    wall(s, 'z', 35.4, -1, -25.4, 25.4, T, R - .3, skip=((11, 17), (-20.5, 2.5))); gateway(s, 14, T, 35.4, -1, title='sec_dock', H=.62); wall(s, 'z', 22, 1, -25.4, 25.4, T, R - .3, course=2.4, skip=((-10, -4), (16, 19))); wall(s, 'z', 20, -1, -25.4, 25.4, T, R - .3); wall(s, 'z', -15, 1, -25.4, 25.4, T, R - .3, skip=((-14, -7), (16, 22))); wall(s, 'z', -17, -1, -7.8, 16.6, S, R - .3, course=2.2); wall(s, 'z', -35.4, 1, -25.4, 25.4, S, R - .3, skip=((-3, 3),))
    gateway(s, 19, T, -15, 1, w=2, title='pumps', H=.6); gateway(s, 19, T, -17, -1, w=2); gateway(s, 0, S, -35.4, 1, title='sec_harbour', H=.62)
    for z, n in ((22 + 1, 1), (14, -1)): P = Side('z', z, n); s.add([second(P.box(*sorted((-7 + g * 2, -7 + g * 2.5)), -.01, .08, CD + .02, CD + 3.0, ASHLAR, .015, .9)) for g in (-1, 1)], second(P.box(-9.5, -4.5, -.01, .10, CD + 3.0, CD + 3.45, ASHLAR, .02, .9)), sign('mind', P(-7, .10, CD + 3.23), P.N, height=.26, offset=.005))
    for z, n in ((-15, 1), (-17, -1)): P = Side('z', z, n); s.add([second(P.box(*sorted((-10.5 + g * 2.5, -10.5 + g * 2.95)), -.01, .08, CD + .02 if n > 0 else CD - .9, CD + 3.0, ASHLAR, .015, .9)) for g in (-1, 1)], second(P.box(-13.4, -7.6, -.01, .10, CD + 3.0, CD + 3.45, ASHLAR, .02, .9)))
    # The travelling crane over the dock: a plate girder between the two columns, its block hanging high over the hulk.
    for g in (-1, 1): x0, x1, a, b, z0, z1 = ext(N('sheerlegs' if g > 0 else 'sheerlegs_2')); s.add(rbox(x0 + .06, x1 - .06, a, b, z0 + .06, z1 - .06, GREEN, 0, grid=1.2), [rbox(*sorted((x, x + e * .08)), a, b, *sorted((z, z + k * .08)), GREEN, 0, grid=1.4) for x, e in ((x0, 1), (x1, -1)) for z, k in ((z0, 1), (z1, -1))], rbox(x0 - .06, x1 + .06, a, a + .12, z0 - .06, z1 + .06, BLACK, .01), rbox(x0 - .12, x1 + .12, 11.1, 11.4, z0 - .12, z1 + .12, BLACK, .01), [rbox(x0 - .004, x1 + .004, a + .2 + .36 * i, a + .38 + .36 * i, z0 - .004, z1 + .004, AMBER, 0) for i in range(4)])
    s.add(rbox(-23, 23, 11.4, 12.2, 2.26, 2.34, GREEN, 0, grid=1.6), [rbox(-23, 23, y, y + .07, 2.06, 2.54, GREEN, 0, grid=1.6) for y in (11.4, 12.2)], [rbox(x - .03, x + .03, 11.45, 12.2, 2.1, 2.5, GREEN, 0) for x in np.linspace(-22, 22, 23)]); s.add([sign('company', (0, 11.83, 2.3 + g * .04), (0, 0, g), height=.55, offset=.006) for g in (-1, 1)])
    s.add(rbox(-2.6, -1.2, 11.0, 11.42, 1.9, 2.7, BLACK, .03), tube([(-1.9, 11.0, 2.2), (-1.9, 8.6, 2.2)], .022, STEEL, 4), tube([(-1.9, 11.0, 2.4), (-1.9, 8.6, 2.4)], .022, STEEL, 4), rbox(-2.05, -1.75, 8.1, 8.7, 2.15, 2.45, AMBER, .04), hp.tube([(-1.9, 8.12, 2.3), (-1.9, 7.9, 2.3), (-1.76, 7.75, 2.3), (-1.9, 7.6, 2.3), (-2.08, 7.72, 2.3)], .035, IRON, 6))
    # The hulk: Patience, No 7 of the salt barges, dry since the day the yard shut.
    n1 = len(s.big); x0, x1, y0, y1, z0, z1 = ext(N('hulk')); m = (x0 + x1) / 2; H2 = (x1 - x0) / 2; prof = [(H2 - .5, y0), (H2 - .06, y0 + .42), (H2, y0 + .9), (H2, y1 - .12)]
    for g in (-1, 1):
        for i, ((a, u), (b, v)) in enumerate(zip(prof, prof[1:])):
            rows = max(1, round((v - u) / .3))
            for j in range(rows):
                p, r = (a + (b - a) * j / rows, u + (v - u) * j / rows), (a + (b - a) * (j + 1) / rows, u + (v - u) * (j + 1) / rows); gone = q.random() < .10; e = z0 if not gone else z0 + q.uniform(3, 12); parts = [(z0, z1)] if not gone else [(z0, e), (e + q.uniform(1.0, 2.0), z1)]
                for c, d in parts:
                    Zs = lines_(c, d, (), 1.1); vs = [(m + g * k, w, z) for z in Zs for k, w in ((p[0], p[1] + .008), (r[0], r[1] - .008))]; s.add(uvmesh(vs, [((2 * t, 2 * t + 1, 2 * t + 3, 2 * t + 2) if g < 0 else (2 * t, 2 * t + 2, 2 * t + 3, 2 * t + 1)) for t in range(len(Zs) - 1)], [(w * 1.0 + i, z) for z in Zs for w in (p[1], r[1])], OAK, 30, new=q.random() > .4))
        s.add([rbox(*sorted((m + g * (H2 - .02), m + g * (H2 + .05))), y, y + .13, z0 - .02, z1 + .02, OAK, .02, grid=1.1) for y in (y1 - .5, y0 + .86)]); s.add([rbox(*sorted((m + g * (H2 - .62), m + g * (H2 - .10))), y0 + .02, y1 - .1, z - .07, z + .07, RUST, 0) for z in np.arange(z0 + .8, z1, 1.5)])
        s.add(sign('hulk', (m + g * (H2 + .012), y1 - .22 - .36 + .36, z0 + 3.0), (g, 0, 0), height=.30, offset=.012), sign('hulk_port', (m + g * (H2 + .012), y0 + .66, z1 - 2.0), (g, 0, 0), height=.5, offset=.02), sign('lot_168', (m + g * (H2 + .012), y0 + .64, .4), (g, 0, 0), height=.34, offset=.02))
    for z, n in ((z0, -1), (z1, 1)): s.add(sheet([([(m + g * a, u, z), (m + g * b, v, z), (m, v, z), (m, u, z)], (0, 0, n)) for g in (-1, 1) for (a, u), (b, v) in zip(prof, prof[1:])], OAK, 'end')); s.add(oak(m - .13, m + .13, y0, y1 + .02, *sorted((z, z + n * .06)), g=1), hp.torus(.13, .025, at=(m - 1.1, y1 - .7, z + n * .05), axis='z', mat=IRON, seg=12, sides=5))
    s.add(oak(x0 + .5, x1 - .5, y0 - .0, y0 + .04, z0, z1, g=1.2), [oak(x0 + (x1 - x0) * i / 12 + .006, x0 + (x1 - x0) * (i + 1) / 12 - .006, y1 - .07, y1 - (.0 if i % 3 else .012), z0, z1, new=q.random() < .5, bevel=.006, g=1.2) for i in range(12)], [oak(*sorted((m + g * (H2 - .02), m + g * (H2 - .28))), y1 - .13, y1 + .015, z0, z1, g=1.2) for g in (-1, 1)], [rbox(m - 1.7, m + 1.7, y1, y1 + .02, z - .05, z + .05, IRON, 0) for z in (-6, -2, 2, 6)]); dry([o for o in s.big[n1:] if not o.get('decal')])
    board(s, 'deep', (-10.6, T + 1.9, 20), (0, 0, -1), .55, .14); board(s, 'gates', (9.6, T + 1.9, 20), (0, 0, -1), .55, .14); board(s, 'race', (25.4, T + 1.9, 27.4), (-1, 0, 0), .55, .14); board(s, 'hands', (-25.4, S + 1.9, -24), (1, 0, 0), .55, .14); board(s, 'pumps', (0, 6.9, -17), (0, 0, -1), .8, .14); board(s, 'company', (-10, 9.8, 22), (0, 0, 1), .8, .14); board(s, 'deep', (6.4, T + 1.9, 22), (0, 0, 1), .55, .14)
    bill((9.8, T + 1.85, 35.26), (0, 0, -1)); bill((14.6, T + 1.8, -14.86), (0, 0, 1)); bill((13.6, S + 1.8, -35.26), (0, 0, 1)); bill((4.4, T + 1.8, 19.86), (0, 0, -1)); paintfloor('race_floor', 18.9, 26.2, T, up=(-1, 0, 0), height=.8); paintfloor('sea', 19, -13.6, T, height=.6); paintfloor('sea', 0, -31.4, S, height=.8); [chevron(s, x, z, y, (0, -1), .9) for x, z, y in ((0, -32.6, S), (19, -14.4, T))]
    drifts(30, [(-25.1, -24.9, -14, 19, T), (24.9, 25.1, -14, 19, T), (-25.1, -24.9, -35, -18, S), (24.9, 25.1, -35, -22, S), (-24, 24, 19.5, 19.7, T), (3, 19, 34.9, 35.1, T), (-24, -4, -35.1, -34.9, S), (4, 24, -35.1, -34.9, S)])
    s.ghost += [ext(N('leaf_d1'))]; hung = {3: 330, 4: 330, 5: 420, 12: 2400, 15: 520, 16: 520, 17: 520}; s.gamma = 1.0; lamps(380,   # over the hulk hangs an arc lamp, the rest are bulbs
         lambda i, m: dict(watt=hung[i], hang=13.3, size=2.0) if i in hung else dict(watt=60, hang=CD + 3.0, size=1.1) if i == 6 else dict(watt=170) if i in (1, 2, 13, 14, 18, 19) else {})
    s.emit('steam', (-22, S + .1, -33.6), every=7, scale=.7, dir=[0, 1, 0]); s.emit('steam', (17.5, S + .1, -24), every=9, scale=.6, dir=[0, 1, 0])

if SEC == 'harbour':
    sidewalls(('wall_l', 'wall_r')); wall(s, 'z', 39.4, -1, -31.4, 31.4, T, T + 6, skip=((-3, 3),)); gateway(s, 0, T, 39.4, -1, title='sec_harbour', H=.62); s.add([rbox(a, b, T + 1.04, T + 1.16, -40.04, -39.36, ASHLAR, .02, grid=.95) for a, b in ((-32, -7), (7, 32))])
    cabin(s, N('shed_1'), doors=[('l', 18.4)], windows=[('l', 16), ('f', 28), ('b', 28)], ridge='z', chimney=(29.6, 15.2), name=('l', 18.4, 'keeper', 2.45)); cabin(s, N('shed_2'), doors=[('r', -19.6, BLUE)], windows=[('r', -22), ('b', -28), ('f', -28, 1.15, False)], ridge='z', name=('r', -19.6, 'toll', 2.72))
    for g in (-1, 1):   # the two piers of the sea gate, each with its light iron over the way out
        x = g * 7.0; s.add(second(rbox(*sorted((x + g * .02, x + g * 1.1)), T, T + .34, -39.36, -38.2, ASHLAR, .03)) if False else None) if False else None; P = Side('x', x, -g); s.add([second(P.box(-39.9, -38.95, 0, .05, CD + .1 + .5 * i, CD + .56 + .5 * i, ASHLAR, .012)) for i in range(0, 10, 2)])
    s.add(second(hp.cyl(1.25, .05, at=(12, T + .015, -33.4), mat=ASHLAR, verts=28, bevel=.02, seg=1))); s.small([hp.sphere(.05, at=(12 + 1.08 * math.cos(t), T + .04, -33.4 + 1.08 * math.sin(t)), mat=IRON, seg=6, rings=4) for t in np.linspace(0, math.tau, 13)[:-1]])
    board(s, 'company', (-14, T + 4.2, 39.4), (0, 0, -1), .8, .14); board(s, 'deep', (31.4, T + 1.9, 9.4), (-1, 0, 0), .55, .14); board(s, 'deep', (-31.4, T + 1.9, -4), (1, 0, 0), .55, .14); board(s, 'race', (-13, T + 1.9, 39.4), (0, 0, -1), .55, .14); board(s, 'gates', (31.4, T + 1.9, -34), (-1, 0, 0), .55, .14); board(s, 'hands', (12.6, T + 1.9, 39.4), (0, 0, -1), .55, .14)
    bill((6.6, T + 1.85, 39.26), (0, 0, -1)); bill((25.36, T + 1.6, 14.7), (-1, 0, 0), .8); bill((-31.26, T + 1.85, 6), (1, 0, 0)); paintfloor('sea', 8.6, -30.2, T, height=.6); [chevron(s, 8.6, z, T, (0, -1), .8) for z in (-31.3, -32.2)]; paintfloor('clear', 0, 28.0, T, height=.5); [paintfloor('no_%d' % (i + 1), x, z, T, up=u, height=.9) for i, (x, z, u) in enumerate(((-24.6, 6, (1, 0, 0)), (24.6, 6, (-1, 0, 0)), (-24.6, -6.6, (1, 0, 0)), (24.6, -6.6, (-1, 0, 0))))]
    drifts(44, [(-31.1, -30.9, -38, 38, T), (30.9, 31.1, -38, 38, T), (-30, -4, 38.9, 39.1, T), (4, 30, 38.9, 39.1, T), (-30, -9, -39.1, -38.9, T), (9, 30, -39.1, -38.9, T)])
    s.ghost += [ext(N('leaf_sea'))]; lamps(500, lambda i, m: dict(watt=200) if i in (1, 2) else dict(watt=300) if i in (11, 12) else {}, only=range(1, 13))
s.export(f'convoy/cut_{SEC}.glb')
