"""The four districts of Number One Pit.  run.sh tools/blender/pit/pit.py landing|beltroad|rooms|face [--fast]   ->  convoy/pit_<district>.glb
Not in here: falls and the cage (parts.py), Number One's chocks, cowl, shearer and pumps (src/numberone), bulbs and running belts (src/convoy/pitart.js)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pkit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = PSet(SEC); C = CAR[SEC]; W, _, L = C['size']; X = W / 2 - .6; ZB, ZF = L / 2 - .6, -L / 2 + .6; K = lambda k: tkit.cols(SEC, k); E_ = lambda n: ext(tkit.col(SEC, n)); q = random.Random(SEC); BAYS = C['bays']
s.watt = dict(landing=150, beltroad=190, rooms=190, face=330)[SEC]; s.lamp_k = 1.35; S = [e for e in SOLIDS[SEC]]
def inside(x, y, z): return any(e[0] < x < e[1] and e[2] < y < e[3] and e[4] < z < e[5] for e in S)

hatches = [m for m in C['markers'] if m['type'] == 'climb']; openings = [(m['p'][0] - .7, m['p'][0] + .7, m['p'][2] - .7, m['p'][2] + .7, m['p'][1]) for m in hatches]
for c in C['colliders']:
    if c['kind'] in ('breaker', 'ladder', 'lamprack'): e = ext(c); openings.append((e[0] - .1, e[1] + .1, e[4] - .1, e[5] + .1, e[2] if c['kind'] != 'breaker' else e[2] - BELT['top']))
for m in C['markers']:
    if m['type'] == 'portal': openings.append((m['p'][0] - 1.5, m['p'][0] + 1.5, m['p'][2] - 1.5, m['p'][2] + 1.5, m['p'][1] - BELT['top']))
rock = Rock(s, SEC, dict(landing=.75, beltroad=.8, rooms=.95, face=.95)[SEC], holes=[(*b['rect'], b['roof']) for b in BAYS], openings=openings).build()
for b in BAYS: slab(s, SEC, b); [prop(s, SEC, b, i, steel=SEC == 'face') for i in range(len(b['props']))]
for i, b in enumerate(C['belts']):
    n = 'abcde'.index(b['id']); r = conveyor(s, SEC, b, n)
    for (px, pz), g in ((b['pts'][0], 0), (b['pts'][-1], -1)): a, D, N, l = r[g]; (g == 0 or b['end'] != 'breaker') and drum(s, (px, 0, pz), D, N, b['y'])
    a, D, N, l = r[0]
    if b.get('enter'): portal(s, b['pts'][0], D, b['y'])
    if b['end'] == 'exit': a, D, N, l = r[-1]; portal(s, b['pts'][-1], -D, b['y'])
for c in C['colliders']:
    k = c['kind']
    if k == 'crib': (baulks if c.get('part') == 'low' else crib)(s, c)
    elif k == 'tub': tub(s, c)
    elif k == 'arch': arch(s, c)
    elif k == 'duct': duct(s, c)
    elif k == 'ladder': steps(s, c)
    elif k == 'breaker': d = next(b for b in C['belts'] if b['id'] == c['belt']); (ax, az), (bx, bz) = d['pts'][-2:]; l = math.dist((ax, az), (bx, bz)); breaker(s, SEC, c, ((bx - ax) / l, (bz - az) / l))
    elif k in ('switchbox', 'lampbox'):
        m = next(m for m in C['markers'] if m['type'] == ('switch' if k == 'switchbox' else 'main') and (k == 'lampbox' or m['belt'] == c['belt'])); d = Vector((m['p'][0] - c['c'][0], 0, m['p'][2] - c['c'][2])); d = Vector((math.copysign(1, d.x), 0, 0)) if abs(d.x) > abs(d.z) else Vector((0, 0, math.copysign(1, d.z))); lampbox(s, c, tuple(d), 'switch' if k == 'switchbox' else 'main', k == 'switchbox', c.get('belt', 'main'))
    elif k == 'door': gate(s, c, 0)
nl = [0, 0]
for m in C['markers']:
    if m['type'] == 'light': o = bool(m.get('own')); nl[o] += 1; lamp(s, SEC, m, nl[o], o)
    elif m['type'] == 'climb': hatch(s, m['p'][0], m['p'][2], m['p'][1])
    elif m['type'] == 'drop': roofhole(s, m['p'][0], m['p'][2], m['from'])
for y in sorted({e[2] for e, c in zip(S, [c for c in C['colliders'] if c['kind'] in SOLID and not c.get('rx')]) if c['kind'] == 'roof'}):
    for i in range(-3, 4): bolts(s, SEC, i * 7 - 3.5, i * 7 + 3.5, -L / 2 + .8, L / 2 - .8, y, 1.7 if SEC in ('landing', 'beltroad') else 2.3, [b['rect'] for b in BAYS])
def kerb(x0, x1, z0, z1, y): s.add([wbox(a, b, y - .16, y + .025, c, d, new=q.random() < .15) for a, b, c, d in ([(p + .01, r - .01, z0, z1) for p, r in zip(lines_(x0, x1, (), 3.2), lines_(x0, x1, (), 3.2)[1:])])])   # what keeps the edge of a ledge from crumbling
def wall_z(x, y, z, d, far=30):
    """Where the salt begins from a point, looking along d (the collider's face)."""
    t = 0
    while t < far and not inside(x + d[0] * t, y, z + d[1] * t): t += .02
    return t
def letters(name, at, n, h): p = Vector(at) + Vector(n) * .10; s.add(sign(name, tuple(p), n, height=h, offset=.0))
def run(x, y, z0, z1, side, n=1, r=.018):
    """Cables along a rib that lies on `side` of x."""
    cable_ = [(x - side * .16, y - .10 * i, z) for i in range(1) for z in (z0, z1)]; [cable(s, [(a, b - .11 * i, c) for a, b, c in cable_], r=r * (1.3 if i == 0 else 1)) for i in range(n)]

y1, y2 = LV[1], LV[2]
if SEC == 'landing':
    kerb(-14.3, 11.4, -1.68, -1.46, y1); kerb(-2.95, 2.95, -13.62, -13.4, y1)
    gateframe(s, 0, PD, ZF, 1, title='beltroad'); board(s, 'landing', (0, y1 + 4.35, 15.0), (0, 0, 1), .62, .10)
    # The shaft: guides, a set of timber every three metres, lamps that pass. The gate that keeps people out of it.
    h = 1.3; z = 21.7; top = y1 + LAYOUT['cage']['rise'] + 3.4; g_ = [rbox(*sorted((k * (h - .02), k * (h - .09))), a, b, z - .06, z + .06, STEEL, 0) for k in (-1, 1) for a, b in zip(lines_(y1, top, (), 6), lines_(y1, top, (), 6)[1:])]; s.add(g_)
    for i in range(1, 13):
        y = y1 + 3.1 * i; f = i > 1; s.add([wbox(-h, h, y - .11, y + .11, *sorted((z + k * h, z + k * (h - .085)))) for k in ((-1, 1) if f else (1,))], [wbox(*sorted((k * h, k * (h - .085))), y - .11, y + .11, z - h + .085, z + h - .085) for k in (-1, 1)])
        if i % 3 == 0: p = (-h + .14, y - .5, z + .75); s.small(hp.box((.10, .16, .16), at=(p[0] - .06, p[1], p[2]), mat=IRON, bevel=0)); s.tag(f'BULB_own_s{i}', p, steady=1); s.light((p[0] + .08, p[1], p[2]), 'white', name=f'own_s{i}', size=1.2, intensity=.7, watt=16, own=True)
    x0, x1, a, b, z0, z1 = E_('cage_gate'); m = (z0 + z1) / 2; s.node('DYN_cage_gate', [rbox(x0, x1, y, y + .07, m - .03, m + .03, YELLOW, 0) for y in (a + .08, a + 1.15, b - .5)] + [rbox(x0 + .02 + (x1 - x0 - .08) * i / 12, x0 + .06 + (x1 - x0 - .08) * i / 12, a + .08, b - .45, m - .012, m + .012, IRON, 0) for i in range(13)], tuple(tkit.col(SEC, 'cage_gate')['c']))
    s.add([wbox(*sorted((k * h, k * (h + .30))), y1, y1 + 3.0, 19.96, 20.1) for k in (-1, 1)], wbox(-h - .45, h + .45, y1 + 3.0, y1 + 3.36, 19.92, 20.1)); board(s, 'cage', (2.35, y1 + 2.2, 20.1), (0, 0, -1), .5); board(s, 'bells', (-2.4, y1 + 1.85, 20.1), (0, 0, -1), 1.15)
    s.add(hp.lathe([(.0, .22), (.10, .20), (.16, .10), (.19, .0), (.21, -.02), (.18, -.01), (.0, .1)], at=(1.0, y1 + 3.62, 19.85), mat=BRASS, verts=14), rbox(.97, 1.03, y1 + 3.8, y1 + 3.9, 19.8, 20.12, IRON, 0), tube([(1.0, y1 + 3.6, 19.8), (1.0, y1 + 1.4, 19.9)], .008, IRON, 3))
    track(s, [(0, 19.8), (0, -1.55)], y1); track(s, [(-6.4, 22.8), (-6.4, 18.6)], y1); track(s, [(-5.8, 14.2), (-5.8, 7)], y1); track(s, [(7.6, -8), (7.6, -23)], PD)
    # Lamp room: a rack a man high, a lamp and a number on every hook, all on charge.
    x0, x1, a, b, z0, z1 = E_('lamp_rack'); s.add(rbox(x1 - .08, x1, a, b, z0, z1, OXIDE, 0, grid=1.2), [rbox(x0, x1, y, y + .05, z0, z1, 'M_p_green', .008) for y in (a + .06, a + .72, a + 1.32, b - .05)], [rbox(x0, x1 - .08, a, b, *sorted((z, z + k * .05)), 'M_p_green', 0) for z, k in ((z0, 1), (z1, -1))], rbox(x0 + .05, x1 - .08, a + .11, a + .68, z0 + .1, z1 - .1, GREY, .01)); n = 13
    for r_, y in enumerate((a + .77, a + 1.37)):
        for i in range(n):
            if (r_, i) in ((0, 6), (1, 2), (1, 9)): continue
            z = z0 + .2 + (z1 - z0 - .4) * i / (n - 1); s.small(hp.box((.16, .19, .10), at=(x0 + .20, y + .10, z), mat=DARK, bevel=0), hp.cyl(.055, .07, at=(x0 + .10, y + .30, z), axis='x', mat=BRASS, verts=9, bevel=0), hp.cyl(.044, .012, at=(x0 + .062, y + .30, z), axis='x', mat='M_glow_tungsten' if (i * 5 + r_) % 4 else CREAM, verts=8, bevel=0), tube([(x0 + .14, y + .30, z), (x0 + .24, y + .36, z), (x0 + .22, y + .19, z)], .009, RUB, 3))
    s.light((x0 - .1, a + 1.4, (z0 + z1) / 2), 'white', name='own_rack', size=.9, intensity=.25, watt=14, own=True); board(s, 'lamproom', (7.2, y1 + 3.15, 17.7), (-1, 0, 0), .36); board(s, 'store', (-7.2, y1 + 3.15, 17.7), (1, 0, 0), .36); board(s, 'tally', (14.4, y1 + 2.75, 18.4), (-1, 0, 0), .5)
    s.add(wbox(8.2, 9.6, y1 + .42, y1 + .5, 22.95, 23.38), wbox(8.3, 8.4, y1, y1 + .42, 23.0, 23.3), wbox(9.4, 9.5, y1, y1 + .42, 23.0, 23.3)); [s.small(hp.lathe([(0, .13), (.08, .12), (.13, .04), (.16, .0), (.12, .0), (0, .08)], at=(8.5 + i * .42, y1 + .5, 23.2), mat=(YELLOW, CREAM, OXIDE)[i], verts=10)) for i in range(3)]
    # The store: poles against the wall, coils of rope.
    for i in range(9): z = 16.0 + i * .22 + q.uniform(-.05, .05); s.add(log((-14.14, y1, z), (-14.33, y1 + q.uniform(2.8, 4.2), z + q.uniform(-.1, .1)), q.uniform(.07, .10), 7, new=i % 3 == 0))
    for i in range(3): s.small(hp.torus(.24, .035, at=(-14.22, y1 + 1.7, 20.6 + i * .7), axis='x', mat=RUB if i % 2 else STEEL, seg=14, sides=5))
    run(7.2, y1 + 3.9, 15.3, 23.2, 1, 2); run(-7.2, y1 + 3.9, 15.3, 23.2, -1, 2); run(2.5, y1 + 3.0, .8, 5.5, 1, 2); run(9, y1 + 3.2, 5.8, 14.4, 1, 2); run(-14.4, PD + 3.2, -22.6, -7.4, -1, 2); run(14.4, PD + 3.2, -22.6, -7.4, 1, 2)
    board(s, 'roof', (-9.0, y1 + 1.9, 9.8), (1, 0, 0), .55); board(s, 'days', (9.0, y1 + 1.9, 9.0), (-1, 0, 0), .55); letters('p_out', (-14.4, PD + 2.2, -15), (1, 0, 0), .7); board(s, 'prop', (3.4, y1 + 2.0, 5.6), (0, 0, 1), .42); letters('p_1', (-6, y1 + 2.0, 5.6), (0, 0, 1), 1.0); letters('p_no', (0.4 + 6, PD + 2.4, -13.5), (0, 0, 1), .6)
    s.add([wbox(k * 3 - .13, k * 3 + .13, y1, y1 + 3.4, 14.9, 15.12) for k in (-1, 1)], wbox(-3.35, 3.35, y1 + 3.36, y1 + 3.66, 14.9, 15.14))
if SEC == 'beltroad':
    airdoor(s, SEC, 1); airdoor(s, SEC, 2)
    kerb(-7.9, 7.9, 29.92, 30.14, y2); kerb(4.6, 10.4, -24.12, -23.9, y2)
    gateframe(s, 0, y2, ZB, -1); gateframe(s, 0, PD, ZF, 1, title='rooms'); board(s, 'beltroad', (4.4, y2 + 2.3, ZB), (0, 0, -1), .45)
    track(s, [(5.4, 29.4), (5.4, 13)], y1); track(s, [(4.6, 11.3), (4.6, 7)], y1); track(s, [(-9.4, -23.4), (-9.4, -12)], y1); track(s, [(10, -28.3), (10, -35)], PD)
    for z in (28.2, 23.6, 19.0): s.add([wbox(*sorted((k * 7.98, k * 7.72)), y1, y1 + 8, z - .13, z + .13) for k in (-1, 1)], wbox(-7.98, 7.98, y1 + 7.70, y1 + 8.04, z - .15, z + .15))   # sets of timber along the road
    for k in (-1, 1): run(k * 8, y1 + 3.1, 12.9, 29.6, k, 3); run(k * 11, y1 + 3.1, -23.6, -7, k, 2); run(k * 14.4, PD + 3.1, -34.8, -28.4, k, 2)
    letters('p_arrow', (-8, y1 + 1.9, 22), (1, 0, 0), .7); letters('p_out', (8, y1 + 1.9, 21), (-1, 0, 0), .7); board(s, 'roof', (-8, y1 + 1.9, 17), (1, 0, 0), .55); board(s, 'quota', (8, y1 + 3.6, 26.0), (-1, 0, 0), .7); letters('p_2', (-9.4, y1 + 2.0, 6), (0, 0, -1), 1.0); board(s, 'days', (-4.5, y1 + 2.0, -24), (0, 0, 1), .55); board(s, 'ride', (11, y1 + 1.9, -12.0), (-1, 0, 0), .55); letters('p_no', (-9, PD + 2.3, -28), (0, 0, -1), .7)
    a = next(b for b in C['belts'] if b['id'] == 'b'); s.add(rbox(1.0, 1.7, a['y'] - .05, a['y'] + .05, 2.1, 3.9, IRON, 0))
if SEC == 'rooms':
    kerb(-7.9, 7.9, 31.92, 32.14, y2); kerb(-8.9, 8.9, -31.12, -30.9, y1)
    gateframe(s, 0, y2, ZB, -1); gateframe(s, -14, PD, ZF, 1, title='face'); board(s, 'rooms', (4.4, y2 + 2.3, ZB), (0, 0, -1), .45)
    for c in K('pillar'):
        x0, x1, a, b, z0, z1 = ext(c); n = c['name'][-2:]; r = c.get('robbed', 0); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        letters(f'p_{n[0]}', (cx - .5, PD + 2.2, z1 - r * .15), (0, 0, 1), .8)
        if r: letters('p_robbed', (x0 + r * .2, PD + 1.9, cz), (-1, 0, 0), .55); letters('p_leave', (cx, PD + 3.4, z1 - r * .28), (0, 0, 1), .42)
        else: letters('p_leave', (x1, PD + 2.4, cz), (1, 0, 0), .42)
        if r >= .5:   # what was taken lies at its foot, and somebody has put up two poles
            for g in (-1, 1): x = cx + g * 1.4; s.add(log((x, PD, z0 - .02 - .10), (x, b + .02, z0 - .16), .11, 8, new=g > 0), wbox(x - .3, x + .3, b - .14, b + .03, z0 - .30, z0 + .05))
    run(-19.4, PD + 3.2, -35, -15, -1, 2); run(-19.4, y1 + 2.8, -13.6, 13.2, -1, 2); run(19.4, PD + 3.2, -35, 22.6, 1, 2); track(s, [(-14.6, 22), (-14.6, 11.8)], PD); track(s, [(-14.6, -13.8), (-14.6, -30)], PD); letters('p_out', (-19.4, PD + 2.0, 20.6), (1, 0, 0), .8); board(s, 'roof', (3.0 + 2.2, PD + 2.0, 23.0), (0, 0, -1), .55); letters('p_no', (-6.5, PD + 2.3, 23.0), (0, 0, -1), .7); board(s, 'ride', (19.4, PD + 2.0, 11.0), (-1, 0, 0), .55)
if SEC == 'face':
    gateframe(s, -14, PD, ZB, -1); board(s, 'face', (-14, PD + 4.55, 31.4), (0, 0, -1), .6); s.add([wbox(-14 + k * 3 - .13, -14 + k * 3 + .13, PD, PD + 3.7, 31.2, 31.5) for k in (-1, 1)], wbox(-17.3, -10.7, PD + 3.66, PD + 4.0, 31.18, 31.5))
    for c in K('pillar'): x0, x1, a, b, z0, z1 = ext(c); g = -1 if x0 > 0 else 1; letters('p_leave', ((x1 if g > 0 else x0) - g * c.get('robbed', 0) * .22, PD + 2.5, (z0 + z1) / 2), (g, 0, 0), .48); letters(f'p_{c["name"][-1]}', ((x0 + x1) / 2, PD + 2.4, z1 - c.get('robbed', 0) * .2), (0, 0, 1), .9)
    for k in (-1, 1): run(k * 21.4, y1 + 2.9, -19.6, 25, k, 3)
    x0, x1, a, b, z0, z1 = E_('bell_wire'); s.add(rbox(x0 + .05, x1 - .05, PD, PD + 4.2, z0 + .06, z0 + .14, IRON, 0), rbox(x0 - .35, x1 + .35, PD + 2.15, PD + 2.6, z0 + .02, z0 + .06, IRON, 0)); s.small(sign('wire', (6, PD + 2.375, z1 - .14), (0, 0, 1), height=.42, offset=.01)); s.node('JOINT_bell_wire', [tube([(6, PD + 4.2, z1 - .02), (6, PD + 1.22, z1 - .02)], .009, BRIGHT, 4), hp.torus(.09, .016, at=(6, PD + 1.12, z1 - .02), axis='z', mat=YELLOW, seg=12, sides=5)], (6, PD + 4.2, z1 - .02)); s.add(tube([(6, PD + 4.2, z1 - .02), (6, PD + 9.4, z1 - .3), (6, PD + 9.6, -33)], .008, IRON, 3))
    board(s, 'quota', (11.0, PD + 4.8, 31.4), (0, 0, -1), 1.0); board(s, 'roof', (4.4, PD + 2.1, 31.4), (0, 0, -1), .55); letters('p_out', (-10.0 + 5, PD + 2.1, 31.4), (0, 0, -1), .8); track(s, [(6.4, 31), (6.4, 24)], PD)
s.export(f'convoy/pit_{SEC}.glb', samples=10 if FAST else 20)
