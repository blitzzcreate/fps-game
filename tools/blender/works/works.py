"""The four sections of the ice works.  run.sh tools/blender/works/works.py mole|tankroom|coldstore|pond [--fast | --nobake]   ->  convoy/works_<section>.glb
Not in here: what docs/handoff/worksart.md lists as somebody else's (sheets, mains and their plates, hoppers and their chain, the stop wheel, the dial, blocks of ice, boats, the Trustee)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wkit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = WSet(SEC); C = CAR[SEC]; W, _, L = C['size']; X, Z = W / 2, L / 2; T = WD; K = lambda *k: [c for c in C['colliders'] if c['kind'] in k]; N = lambda n: next(c for c in C['colliders'] if c['name'] == n); q = random.Random(SEC); M = {m['name']: m for m in C['markers']}; LAMPS = [m for m in C['markers'] if m['type'] == 'light']
THEIRS = {'ice', 'header', 'hopper', 'block', 'blockstack', 'boat'}; s.ghost += [ext(c) for c in C['colliders'] if c['kind'] in THEIRS - {'ice'} or c['name'].startswith('boat_') or c['name'] == 'stop_wheel']
def lamps(watt=300, own=lambda i, m: {}):
    for i, m in enumerate(LAMPS, 1): k = dict(watt=watt); k.update(own(i, m)); lamp(s, h, m, i, **k)
def ends(p, n, top=None):
    """The outside, the foot, and the ends that stand against the next section. top: over this height an end is seen over the neighbour's wall."""
    x, y, z = p
    if y < -.55: return True
    if abs(abs(x) - X) < .02 and n[0] * x > 0 or abs(abs(z) - Z) < .02 and n[2] * z > 0: return top is None or y < top(p)
    return False
def common():
    for c in C['colliders']:
        k = c['kind']
        if k == 'rail': rail(s, c)
        elif k == 'bars': bars9(s, c)
        elif k == 'bollard': ck.bollard(s, c); hoar(s, c['c'][0] + .1, c['c'][2] + .2, c['c'][1] - c['h'] / 2, .8, .7, .14)
        elif k == 'crate': lot(s, c); x0, x1, y0, y1, z0, z1 = ext(c); hoar(s, (x0 + x1) / 2, z1 + .1, y0, (x1 - x0) * .55, .34, .20); q.random() < .8 and s.small(sign(q.choice(('frozen', 'frozen_2')), (c['c'][0] + q.uniform(-.2, .2), y1 + .012, c['c'][2]), (0, 1, 0), (q.uniform(-.3, .3), 0, -1), height=.36, offset=.010))
        elif k == 'door': sliding(s, c, None); 
        elif k == 'colddoor': colddoor(s, c)
        elif k == 'stairs' and c.get('run') and c['name'] != 'slip_walk': steps(s, c)
    for m in C['markers']:
        if m['type'] == 'rung': ck.rungs(s, {**m, 'p': [m['p'][0], max(m['p'][1], m['top'] - 2.9), m['p'][2]]})
    glazes(s, SEC)
def edges(kinds=('stone',), fender=True, step=4.2):
    """Coping, oak fenders and mooring rings where a quay ends over ice."""
    busy = [m['p'] for m in C['markers'] if m['type'] == 'rung'] + [c['c'] for c in C['colliders'] if c['kind'] == 'stairs']; r = random.Random(7)
    for ax, at, n, a, b, y in h.edges():
        i = h.at(*((at - n * .05, y - .1, (a + b) / 2) if ax == 'x' else ((a + b) / 2, y - .1, at - n * .05)))
        if i < 0 or h.surf.get(h.boxes[i][2]) not in kinds or b - a < .6 or abs(abs(at) - (X if ax == 'x' else Z)) < .1: continue
        P = Side(ax, at, n); s.add(second(P.box(a, b, 0, .06, y - .34, y - .012, STONE, 0, 1.2))); icicles(s, P(a, .05, y - .34), P(b, .05, y - .34), round((b - a) * 4), (.06, .5)); k = max(1, round((b - a) / step))
        for j in range(k):
            u = a + (b - a) * (j + .5) / k; w = (at, u) if ax == 'x' else (u, at)
            if any(math.hypot(p[0] - w[0], p[2] - w[1]) < 1.6 for p in busy) or b - a < 1.6 or not fender: continue
            lo = 3.4; s.add(P.box(u - .15, u + .15, 0, .11, lo, y - .4, TIMBER, 0, 1.2)); s.small([P.box(u - .18, u + .18, 0, .125, v, v + .07, IRON) for v in (y - .62, y - 1.25)]); r.random() < .5 and s.small(hp.torus(.14, .022, at=P(u + .7, .07, y - .62), axis=ax, mat=IRON, seg=12, sides=5))
def drifts(n, rects):
    """Rime the wind has packed along the foot of walls: (x0, x1, z0, z1, y)."""
    for _ in range(n):
        x0, x1, z0, z1, y = q.choice(rects); x, z = q.uniform(x0, x1), q.uniform(z0, z1)
        if not stands(SEC, x, z, y, .5): hoar(s, x, z, y, *((.5, q.uniform(.9, 2.0)) if x1 - x0 < z1 - z0 else (q.uniform(.9, 2.0), .5)), q.uniform(.12, .26))
def floorpaint(name, x, z, y=T, up=(0, 0, -1), height=.6): s.add(sign(name, (x, y + .004, z), (0, 1, 0), up, height=height, offset=.006))
def order(P, a, y, h_=.95): stick(s, 'order', P, a, y, h_, .006, q.uniform(-.04, .04))
def feed(P, a, y0, y1, r=.09, seed=1): pipe(s, [P(a, .16, y0), P(a, .16, y1)], r, True, .45, seed)

if SEC == 'mole':
    h = Hall('mole', own={'loft_a', 'loft_b', 'ridge_l', 'ridge_gap', 'sea_gate'})
    def mat(p, n, kind, name, surf):
        if name.startswith('wall_front') and kind == 'wall': return BRICK, 1
        if n[1] > 0 and kind != 'wall': return FLAG, 1
        if kind == 'bed': return FLAG, 1
        return STONE, 1 if n[1] > 0 else 0
    h.build(s, mat, lambda p, n: ends(p, n) or p[1] < 3.2 and p[0] < -13.9)
    common(); edges()
    # Behind: the sea gate, shut, with what came through it before it froze.
    x0, x1, a, b, z0, z1 = ext(N('sea_gate')); P = Side('z', z0, -1); m = (x0 + x1) / 2
    for i in range(18): y = 5.9 + i * .26; [s.add(ck.oak(*sorted((m + g * .03, m + g * 4.38)), y, y + .25, z0 + .02 + (.02 if i % 5 == 2 else 0), z0 + .14, new=q.random() < .1, g=1.4)) for g in (-1, 1)]
    s.add([P.box(*sorted((m + g * u, m + g * (u + .34))), 0, .10, 5.9, 10.4, TIMBER, .015, 1.2) for g in (-1, 1) for u in (.03, 4.0)], [P.box(*sorted((m + g * .1, m + g * 4.2)), .02, .115, y, y + .12, IRON, .01, 1.2) for g in (-1, 1) for y in (6.5, 8.2, 9.8)]); cascade(s, P, m, T, 9.4, 1.5, .28, 3); cascade(s, P, m - 3.2, T, 8.0, .8, .2, 4); cascade(s, P, m + 2.7, T, 7.6, .7, .18, 5)
    Pg = Side('z', 35.4, -1); ck.gateway(s, 2, T, 35.4, -1, w=4.4, h=4.4); board(s, 'sec_mole', (2, 11.35, 35.4), (0, 0, -1), .72, .16); [cascade(s, Pg, a, T, y, w, .2, i) for i, (a, y, w) in enumerate(((-9.4, 10.6, 1.2), (14.5, 9.4, 1.4)))]; s.add([second(P2.box(a, b, 0, .12, 11.7, 12.0, STONE, 0, 1.5)) for P2 in (Pg,) for a, b in ((-23.9, 23.9),)]); icicles(s, (-23, 11.7, 35.3), (23, 11.7, 35.3), 170, (.15, 1.1))
    # Sheds. White brick, tarred roofs, their doors to the quay.
    cabin(s, N('shed_1'), doors=[('l', 26.2, BLUE), ('f', 21.2)], windows=[('l', 24.6), ('l', 29.2), ('l', 32), ('f', 18.6, 1.3, False)], ridge='z', rise=1.9, chimney=(21.6, 31), name=('l', 26.2, 'salthouse', 2.6)); cabin(s, N('shed_2'), doors=[('l', 10.4), ('l', 16.4, BLUE)], windows=[('l', 8.8), ('l', 12.4, 1.15, False), ('l', 14.4), ('b', 19), ('f', 20)], ridge='z', rise=1.8, chimney=(22, 12.8), name=('l', 10.4, 'fish', 2.6)); cabin(s, N('shed_3'), doors=[('l', -14.6)], windows=[('l', -17), ('f', 20), ('b', 21.6)], ridge='z', rise=1.7, chimney=(21.8, -17.4), name=('l', -14.6, 'company', 2.55))
    for c in K('cabin'):
        if c['name'].startswith('shed'): x0, x1, y0, y1, z0, z1 = ext(c); fringe(s, x0 - .28, x1, y1 - .26, z0, z1, 7, (.12, .8), 'l'); hoar(s, x0 + .1, z0 + 1.3, T, .4, 1.4, .25); letters(s, 'fishco' if c['name'] != 'shed_1' else 'co', Side('x', x0, -1), (z0 + z1) / 2 + .4, y0 + 3.62, .52)
    # The salt conveyor over it all, and fish on lines wherever two posts stand near enough.
    conveyor(s, N('conveyor'), [c for c in K('trestle') if c['name'] != 'conveyor'], 'z'); fishline(s, (5.9, 11.2, 22.6), (17.0, 9.7, 24.8), 17, 1); fishline(s, (5.9, 10.9, 10.4), (17.4, 9.8, 12), 18, 2); fishline(s, (5.9, 11.3, 22.2), (17.4, 9.8, 17.6), 18, 3); fishline(s, (-1.9, 11.1, 22.7), (-13.2, 9.9, 18.2), 17, 4); fishline(s, (4.5, 11.2, -18.6), (17.2, 9.6, -17.4), 20, 5)
    s.add(hp.lathe([(.16, 0), (.16, .08), (.08, .2), (.06, 3.7), (.10, 3.76), (0, 3.86)], at=(-13.2, T, 18), mat=BLACK, verts=9))
    # The curing loft: tarred boards and louvres, the deck one slides off.
    for nme in ('loft_a', 'loft_b'):
        x0, x1, y0, y1, z0, z1 = ext(N(nme)); s.add([ck.oak(x0 + (x1 - x0) * i / 9 + .006, x0 + (x1 - x0) * (i + 1) / 9 - .006, y1 - .07, y1 - .004, z0, z1, new=q.random() < .5, g=1.4) for i in range(9)])
        for ax, at, n, a, b in (('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1)):
            if nme == 'loft_b' and ax == 'x' and n < 0: continue
            P = Side(ax, at, n); boards(s, P, a, b, T, T + 1.25, seed=round(at * 7 + n)); s.add(P.box(a, b, -.02, .05, y1 - .3, y1 - .07, TIMBER, 0, 1.2), [P.box(u, u + .16, -.02, .05, T, y1 - .07, TIMBER, 0, 1.2) for u in (a, b - .16)], P.box(a, b, -.12, -.10, T + 1.25, y1 - .3, VOID, 0, 1.2)); k = 9; dy = (y1 - .3 - T - 1.25) / k
            s.add([sheet([([P(a + .16, .03, T + 1.25 + dy * i), P(b - .16, .03, T + 1.25 + dy * i), P(b - .16, -.09, T + 1.25 + dy * (i + 1.25)), P(a + .16, -.09, T + 1.25 + dy * (i + 1.25))], (P.N[0], .6, P.N[2]))], TIMBER, 'louvre') for i in range(k)]); icicles(s, P(a, .04, y1 - .3), P(b, .04, y1 - .3), round((b - a) * 6), (.08, .5))
    x0, x1 = 8.4, 12.6; [s.add(bar((x, 9.0 - .16, -10), (x, 5.9, -16.1), .16, .22)) for x in (x0 + .1, (x0 + x1) / 2, x1 - .1)]; s.add([bar((x, T, -12), (x, 8.0, -12), .16, .16) for x in (x0 + .1, x1 - .1)], bar((x0, 7.75, -12), (x1, 7.75, -12), .12, .2), [ck.oak(*sorted((x, x + g * .1)), 6.0, 6.55, -18.2, -20.0, g=1.2) for x, g in ()])
    P = Side('z', -20, -1); s.add([sheet([([(x, T, -18), (x, T, -20), (x, 6.65, -20)], (g, 0, 0))], TIMBER, 'cheek') for x, g in ((x0, -1), (x1, 1))], P.box(x0, x1, -.06, .0, T, 6.66, TIMBER, 0, 1.2), P.box(x0, x1, 0, .012, 6.42, 6.60, AMBER)); [chevron(s, 10.5, z, T + .024, (0, -1), 1.0) for z in (-29.7, -30.9)]; icicles(s, (x0, 6.62, -20.02), (x1, 6.62, -20.02), 34, (.08, .5))
    # Ice the sea has pushed up, along the left and at the end of the gap.
    def ridge(P, a, b, y0, hgt, seed):
        r = random.Random(seed); hh = lambda u: hgt * (.62 + .22 * math.sin(u * .55 + seed) + .16 * math.sin(u * 1.7)); s.add(ck.grid(lambda u, v: P(a + (b - a) * u, (-.75 * v ** 1.4 + .16 * math.sin(u * (b - a) * 2.1 + v * 5) * math.sin(v * 6) - .05), y0 - .1 + hh(a + (b - a) * u) * v), max(4, round((b - a) / .9)), 4, HOAR, lambda u, v: (u * (b - a), v * hgt), flip=(P.n < 0) == (P.axis == 'z')))
        for i in range(round((b - a) * 1.5)):
            u = r.uniform(a + .5, b - .5); t = r.random(); w, d, e = r.uniform(.7, 1.9), r.uniform(.5, 1.2), r.uniform(.16, .34); o = rbox(-w / 2, w / 2, -e / 2, e / 2, -d / 2, d / 2, ICICLE, .03); s.add(variant(hp.move(o, at=P(u, -.42 - .35 * t, y0 + hh(u) * t * .95 + .05), rot=(r.uniform(-50, 50), r.uniform(0, 180), r.uniform(-45, 45))), .6))
    ridge(Side('x', -23, 1), -36, 36, 4.4, 3.2, 1); ridge(Side('x', 23.4, -1), -29, -20, 4.4, 3.0, 2)
    for i in range(46):   # plates broken off along the foot of the quay
        side = q.random() < .72; x, z = (q.uniform(-14.9, -14.2), q.uniform(-35, 35)) if side else (q.uniform(-13, 23), q.choice((-20.5, -28.6)) + q.uniform(-.25, .25))
        if any(math.hypot(m_['p'][0] - x, m_['p'][2] - z) < 1.5 for m_ in C['markers'] if m_['type'] == 'rung') or 8 < x < 13 and not side: continue
        w, d = q.uniform(.5, 1.3), q.uniform(.4, .8); s.small(variant(hp.move(rbox(-w / 2, w / 2, -.06, .06, -d / 2, d / 2, ICICLE, .02), at=(x, 4.44, z), rot=(q.uniform(-14, 14), q.uniform(0, 180), q.uniform(-14, 14))), .6))
    # The front of the ice works.
    P = Side('z', -35.4, 1); pilasters(s, P, -23.9, 23.4, T, 11, 5.9, skip=((1.0, 7.0),), clear=((-12, -5), (9, 16.2))); ck.gateway(s, 4, T, -35.4, 1); letters(s, 'works', P, 12.6, 9.3, 1.5); letters(s, 'co', P, -8.4, 9.4, 1.0); [archwin(s, P, a, 7.6, 1.5, 2.3, lit=i % 2 == 0) for i, a in enumerate((-20.6, -14.8, 18.4))]; board(s, 'sec_tankroom', (4, T + 4.45, -35.4), (0, 0, 1), .62, .14); board(s, 'price', (8.6, T + 1.9, -35.4), (0, 0, 1), .7, .14); order(P, -.4, T + 1.8); cascade(s, P, -3.0, T, 10.6, .8, .2, 8)
    [board(s, nme, at, n, .55, .14) for nme, at, n in (('hopper', (-1.8, 8.5, 22.95), (0, 0, 1)), ('cold', (5.8, 8.5, 22.95), (0, 0, 1)), ('cold', (5.8, 8.5, 10.85), (0, 0, 1)), ('thin', (-1.8, 8.5, 10.85), (0, 0, 1)), ('grit', (16.95, 8.1, 29.6), (-1, 0, 0)))]; order(Side('x', 17.0, -1), 28.0, T + 1.75, .85); order(Side('z', 35.4, -1), 9.4, T + 1.85); order(Side('x', 17.4, -1), -13.0, T + 1.7, .8)
    drifts(46, [(23.1, 23.3, 21, 34.8, T), (-13.6, 22, 34.9, 35.1, T), (-13.4, 23, -35.2, -34.9, T), (16.7, 16.9, 24.5, 33, T), (17.3, 17.5, 8, 19, T), (17.1, 17.3, -19, -12.6, T), (23.1, 23.3, -12, -7, T), (8.4, 15, -10.6, -10.3, T)])
    lamps(300, lambda i, m: dict(watt=200) if i in (1, 2, 12, 13) else {}); s.emit('steam', (21.6, 13.0, 31), every=6, scale=.6, dir=[.3, 1, 0])

if SEC == 'tankroom':
    h = Hall('tankroom', own={'lids', 'lidstep', 'lidstep_r', 'tip'})
    def mat(p, n, kind, name, surf):
        if kind == 'coldwall': return CORK, 1 if p[1] < 9.6 else .5
        if kind == 'wall': return BRICK, 1
        if kind == 'bed': return BRICK, .5
        if n[1] > 0: return (BRICK, .5) if surf == 'brick' else (FLAG, 1)
        return (BRICK, 0) if surf == 'brick' else (STONE, 0)
    outer = lambda p, n: (abs(abs(p[0]) - X) < .02 or abs(p[2] - Z) < .02) and p[1] > 10.4 and not ends(p, n, lambda p: 10.4 if p[2] > 0 or abs(p[0]) > 21 else 99); s.outside(lambda: h.build(s, mat, lambda p, n: not outer(p, n), cell=2.0))   # what rises over the front of the mole
    h.build(s, mat, lambda p, n: ends(p, n) or p[2] < -20.6 and n[1] > 0 and p[1] > 13 and abs(p[0] - 14) > 3.6)
    common(); wl, wr, wb, wf = Side('x', -21.4, 1), Side('x', 21.4, -1), Side('z', 31.4, -1), Side('z', -20, 1)
    pilasters(s, wl, -20, 31.4, T, 14, 5.7); pilasters(s, wr, -20, 31.4, T, 14, 5.7); pilasters(s, wb, -21.4, 21.4, T, 14, 6.1, skip=((1.0, 7.0),)); pilasters(s, wf, -21.4, 9.0, 6.8, 14, 6.1); pilasters(s, wf, 9.0, 21.4, 8.4, 14, 6.2, skip=((10.9, 17.1),))
    for i, z in enumerate(np.linspace(-17.1, 28.5, 9)): archwin(s, wl, z, 9.4, 1.8, 3.0, sill=True); archwin(s, wr, z, 9.4, 1.8, 3.0)
    [archwin(s, wb, x, 9.4, 1.8, 3.0) for x in (-18.4, -12.3, -6.2, 12.2, 18.3)]; [archwin(s, wf, x, 9.6, 1.8, 2.9) for x in (-18.3, -12.2, -6.1, 0, 6.1)]
    ck.gateway(s, 4, T, 31.4, -1); ck.gateway(s, 14, 8.4, -20, 1); board(s, 'sec_tankroom', (4, T + 4.4, 31.4), (0, 0, -1), .62, .14); board(s, 'sec_coldstore', (14, 8.4 + 4.35, -20), (0, 0, 1), .62, .14)
    # A flush kerb of stone round both pits, iron rims, and pipes that go down into them.
    for i in ('t1', 't2'):
        a, c, b, d = next(q_['box'] for q_ in C['sheets'] if q_['id'] == i); lv = T; s.add([rbox(*e, lv - .10, lv + .006, *f, STONE, .008, grid=1.1) for e, f in (((a - .34, a), (c - .34, d + .34)), ((b, b + .34), (c - .34, d + .34)), ((a, b), (c - .34, c)), ((a, b), (d, d + .34)))], [rbox(*e, lv - .12, lv + .014, *f, AMBER, 0, grid=1.4) for e, f in (((a - .05, a + .012), (c, d)), ((b - .012, b + .05), (c, d)), ((a, b), (c - .05, c + .012)), ((a, b), (d - .012, d + .05)))])
        for x in np.linspace(a + 2.2, b - 2.2, 4 if i == 't1' else 3): s.add(rbox(x - .03, x + .03, 5.0, 5.05, c + .1, d - .1, IRON, 0, grid=1.6))
    # The can floor: lids of scrubbed timber in iron frames, numbered; under them the cans hang in the brine.
    x0, x1, y0, y1, z0, z1 = ext(N('lids')); zs = 1.4; s.add(rbox(x0, x1, y1 - .06, y1 - .022, z0, zs, IRON, 0, grid=1.6)); nx, nz = 26, 20; dx, dz = (x1 - x0) / nx, (zs - z0) / nz; no = 0
    for i in range(nx):
        for j in range(nz):
            x, z = x0 + dx * i, z0 + dz * j; t = q.uniform(0, .006); u = q.random() < .84; s.add(ck.oak(x + .022, x + dx - .022, y1 - .05, y1 - t, z + .022, z + dz - .022, new=u, bevel=0)); no += 1
            if (i + j * 2) % 7 == 0: v = f'{(i * nz + j) % 90 + 10}'; [s.small(sign(f'can_{e}', (x + dx * .5 + (-.09 if k == 0 else .09), y1 + .003, z + dz * .62), (0, 1, 0), (0, 0, -1), height=.22, offset=.004)) for k, e in enumerate(v)]
            if (i * 3 + j) % 4 == 0: s.small(rbox(x + dx * .36, x + dx * .64, y1 - .004, y1 + .012, z + dz * .24, z + dz * .28, IRON, 0))
    for nme in ('lidstep', 'lidstep_r'): e = ext(N(nme)); s.add(ck.oak(e[0], e[1], e[2], e[3], e[4], e[5], new=True, g=1.2), rbox(*((e[0], e[1], e[3] - .05, e[3] + .006, e[5] - .05, e[5] + .004) if nme == 'lidstep' else (e[1] - .05, e[1] + .004, e[3] - .05, e[3] + .006, e[4], e[5])), WHITE, 0, grid=1.4))
    for a, b in ((x0, x1),): P = Side('z', 1.4, 1); s.add(P.box(a, b, -.03, 0, 6.4, 6.8, TIMBER, 0, 1.2)); P = Side('x', 9.0, 1); s.add(P.box(-9.4, 1.4, -.03, 0, 6.4, 6.8, TIMBER, 0, 1.2))
    # The travelling crane with a row of cans on its beam, its two runways, and what is left of the roof.
    x0, x1, y0, y1, z0, z1 = ext(N('crane'))
    for z in (z0 + .12, z1 - .12):
        s.add(rbox(x0, x1, y1 - .14, y1, z - .1, z + .1, GREEN, 0, grid=1.6), rbox(x0, x1, y0, y0 + .12, z - .1, z + .1, GREEN, 0, grid=1.6)); n = 19; d = (x1 - x0) / n; s.add([bar((x0 + d * i, y0 + .1 if i % 2 else y1 - .1, z), (x0 + d * (i + 1), y1 - .1 if i % 2 else y0 + .1, z), .06, .06, GREEN, grid=0) for i in range(n)])
    s.add([rbox(*sorted((x, x + g * .5)), y0 - .22, y1 + .02, z0 - .5, z1 + .5, GREEN, .02, grid=1.2) for x, g in ((x0, 1), (x1, -1))]); [s.add(hp.cyl(.2, .1, at=(x, y0 - .24, z), axis='x', mat=IRON, verts=14, bevel=.01)) for x in (x0 + .22, x1 - .22) for z in (z0 - .3, z1 + .3)]
    [s.add(ibar((x, 11.0 - .02, -20), (x, 11.0 - .02, zz), .2, .16, IRON)) for x, zz in ((x0 + .22, 22), (x1 - .22, 7.2))]; s.add([wl.box(z - .1, z + .1, 0, .34, 10.6, 11.0, IRON, .02) for z in np.arange(-18, 23, 5.7)], [ck.tube([(x1 - .22, 11.18, z), (x1 - .22, 12.02, z)], .03, IRON, 6) for z in (6.4, 7.0)], wf.box(x1 - .4, x1 - .04, 0, .4, 10.5, 11.0, IRON, .02))
    c = -8.0; s.add(rbox(c - 1.0, c + 1.0, y1, y1 + .5, z0 + .05, z1 - .05, BLACK, .03, grid=1), hp.cyl(.28, 1.3, at=(c, y1 + .72, (z0 + z1) / 2), axis='x', mat=IRON, verts=16, bevel=.02), [ck.tube([(c + g * .5, y1 + .4, -5.3), (c + g * .5, 10.35, -5.3)], .018, STEEL, 4) for g in (-1, 1)], rbox(c - 1.9, c + 1.9, 10.2, 10.36, -5.38, -5.22, AMBER, .02), [can((c - 1.5 + 1.0 * i, 8.86, -5.3)) for i in range(4)], [ck.tube([(c - 1.5 + 1.0 * i, 10.06, -5.3), (c - 1.5 + 1.0 * i, 10.2, -5.3)], .02, IRON, 5) for i in range(4)]); [icicles(s, (c - 1.7 + i, 8.88, -5.3), (c - 1.3 + i, 8.88, -5.3), 6, (.05, .3), .08) for i in range(4)]; icicles(s, (x0, y0, z0 + .12), (x1, y0, z0 + .12), 150, (.1, .6)); icicles(s, (x0, y0, z1 - .12), (x1, y0, z1 - .12), 150, (.1, .6))
    s.outside(lambda: ([truss(s, -21.4, 21.4, 14.0, z) for z in (-15.5, -4.5, 6.8, 17.5, 26.5)], s.add([rbox(x - .05, x + .05, 14.0 + 2.2 * (1 - abs(x) / 21.4) + .1, 14.0 + 2.2 * (1 - abs(x) / 21.4) + .22, -20, 31.2, IRON, 0, grid=2.4) for x in (-14, -7, 7, 14)])))
    conveyor(s, N('conveyor'), [c for c in K('trestle') if c['name'].startswith('trestle')], 'x')
    # The tip: where the cans are turned out, and the blocks go down.
    x0, x1, y0, y1, z0, z1 = ext(N('tip')); s.add([ck.oak(x0 + (x1 - x0) * i / 40 + .006, x0 + (x1 - x0) * (i + 1) / 40 - .006, y1 - .07, y1 - q.uniform(0, .006), z0, z1, new=q.random() < .7, g=1.6, bevel=0) for i in range(40)])
    for P, a, b, lo in ((Side('z', z1, 1), x0, x1, T), (Side('x', x0, -1), z0, -9.4, 6.8), (Side('x', x0, -1), -9.4, z1, T)): boards(s, P, a, b, lo, y1 - .3, seed=round(a)); s.add(P.box(a, b, -.02, .05, y1 - .3, y1 - .07, TIMBER, 0, 1.2), P.box(a, b, .05, .06, y1 - .22, y1 - .12, AMBER, 0, 1.4)); icicles(s, P(a, .05, y1 - .3), P(b, .05, y1 - .3), round((b - a) * 6), (.08, .5))
    floorpaint('slip_floor', 17.3, -12.2, 8.4, height=.5); board(s, 'slip', (10.4, 8.4 + 1.9, -20), (0, 0, 1), .55, .14)
    # The slip, between walls of cork: ice to sit on, cleats to walk on, a rail between them.
    incline(s, N('slip_walk'), HOAR, .12, 1); c = N('slip_walk'); za, ya, zb, yb = c['run']; f = lambda k: (ya + (yb - ya) * k, za + (zb - za) * k); s.add([ck.oak(16.24, 17.38, f(k)[0] + .005, f(k)[0] + .05, f(k)[1] - .05, f(k)[1] + .05, new=True, bevel=0) for k in np.linspace(.03, .97, 20)]); railing(s, (17.32, 8.4, -20.8), (17.32, 6.04, -30.0), 1.0); bl, br = Side('x', 11.8, 1), Side('x', 17.4, -1)
    for P in (bl, br): s.add([P.box(z - .07, z + .07, 0, .07, T, 14, TIMBER, 0, 1.4) for z in np.arange(-30.6, -20.6, 2.45)], P.box(-31.4, -20.6, 0, .06, 9.55, 9.7, TIMBER, 0, 1.4)); coilbank(s, P, -30.8, -21.2, (11.0, 11.28, 11.56, 11.84, 12.12), seed=round(P.at))
    s.add([rbox(11.8, 17.4, 13.2, 13.5, z - .1, z + .1, TIMBER, 0, grid=1.6) for z in (-30, -26, -22.4)]); [icicles(s, (11.8, 13.2, z), (17.4, 13.2, z), 30, (.1, .9)) for z in (-30, -26, -22.4)]; P = Side('z', -31.4, 1); ck.gateway(s, 14, T, -31.4, 1); board(s, 'sec_coldstore', (14, T + 4.35, -31.4), (0, 0, 1), .62, .14); cascade(s, bl, -23.4, 7.4, 13.4, .9, .24, 2); cascade(s, br, -28.2, T, 12.8, .8, .2, 3)
    # Brine: down from the wall into the pits, and round the tank.
    for i, (P, a) in enumerate(((wl, 22.8), (wl, 11.2), (wr, 12.8), (wr, 2.6))): feed(P, a, T, 9.0, .11, i); s.add(P.box(a - .22, a + .22, 0, .30, 7.0, 7.08, IRON, .01))
    pipe(s, [(-21.1, 9.05, 29.8), (-21.1, 9.05, -19.6)], .13, True, .55, 21); pipe(s, [(21.1, 9.05, 29.8), (21.1, 9.05, -8)], .13, True, .55, 22); [icicles(s, (x, 8.92, 29), (x, 8.92, z), 130, (.1, .8)) for x, z in ((-21.1, -19), (21.1, -8))]
    [board(s, nme, at, n, .55, .14) for nme, at, n in (('cold', (-1.6, T + 2.0, 31.4), (0, 0, -1)), ('hopper', (21.4, T + 1.9, 18.6), (-1, 0, 0)), ('cans', (-21.4, 6.8 + 1.9, .0), (1, 0, 0)), ('cans', (3.0, 6.8 + 1.9, -20), (0, 0, 1)), ('thin', (-21.4, T + 1.9, 14.2), (1, 0, 0)))]; order(wb, 9.0, T + 1.85); order(wr, 24.6, T + 1.85); order(wf, -3.0, 6.8 + 1.8); stick(s, 'chalk_temp', wl, 25.8, T + 1.9, .9); stick(s, 'chalk_cold', wr, 7.6, T + 1.9, .6)
    [cascade(s, P, a, y, y + d, w, .2, i) for i, (P, a, y, d, w) in enumerate(((wl, 8.4, T, 6.4, .9), (wr, 28.6, T, 7, 1.0), (wb, -9.3, T, 7, 1.1), (wf, -15.3, 6.8, 6.4, .9)))]
    drifts(44, [(-21.1, -20.9, 2, 31, T), (20.9, 21.1, 0, 31, T), (-20, 0, 30.9, 31.1, T), (8, 20, 30.9, 31.1, T), (-21, 8, -19.8, -19.6, 6.8), (-21.1, -20.9, -19, 0, 6.8), (10, 18, -9.7, -9.5, T), (17, 21, -19.7, -19.5, 8.4)])
    lamps(300, lambda i, m: dict(watt=520, hang=14.1) if i in (3, 4, 7, 8) else dict(watt=420, hang=14.1) if i in (9, 10) else dict(watt=320, hang=13.2) if i == 14 else {}); s.emit('steam', (-7, 6.0, 17), every=8, scale=.8, dir=[0, 1, 0])

if SEC == 'coldstore':
    s.wg = 1.7; s.gamma = .95; R = 13.0
    h = Hall('coldstore', own={'glass'})
    def mat(p, n, kind, name, surf):
        plant = p[2] < -25.99
        if n[1] < 0: return (CORK, .5)
        if kind == 'roof': return 'M_c_tar', None
        if name == 'floor_kf' and n[1] > 0: return (BRICK, .5) if plant else (CORK, .02)
        if kind == 'wall' or plant and kind == 'coldwall': return BRICK, 1
        if kind in ('coldwall', 'pillar'): return CORK, 1 if p[1] < 9.4 else .5
        if kind == 'bed': return STONE, 1
        if n[1] > 0: return (CORK, .02) if surf == 'cork' else (STONE, 1)
        return STONE, 0
    out = lambda p, n: abs(abs(p[0]) - 26) < .02 and n[0] * p[0] > 0 or abs(abs(p[2]) - 36) < .02 and n[2] * p[2] > 0 or p[1] > 13.5
    h.build(s, mat, lambda p, n: ends(p, n) or out(p, n)); s.outside(lambda: h.build(s, mat, lambda p, n: not (p[1] > 13.5 or p[1] > 11.4 and out(p, n)), cell=2.6)); common()
    wl, wr, wb, wf = Side('x', -25.4, 1), Side('x', 25.4, -1), Side('z', 35.4, -1), Side('z', -35.4, 1); battens = lambda P, a, b, y0, y1, st=2.7, skip=(): s.add([P.box(u - .06, u + .06, 0, .06, y0, y1, TIMBER, 0, 1.4) for u in np.linspace(a + .06, b - .06, max(2, round((b - a) / st) + 1)) if not any(p < u < r for p, r in skip)], [P.box(u, v, 0, .055, y, y + .14, TIMBER, 0, 1.8) for y in (9.3,) for u, v in runs(a, b, skip)], [P.box(u, v, 0, .05, y0, y0 + .22, TAR, 0, 1.6) for u, v in runs(a, b, skip)])
    def runs(a, b, skip):
        out = []; x = a
        for p, r in sorted(skip):
            if p > x: out.append((x, min(p, b)))
            x = max(x, r)
        return out + ([(x, b)] if b > x else [])
    A = lambda at, n: Side('z', at, n)
    battens(wl, 8, 35.4, T, R); battens(wr, 8, 35.4, T, R); battens(wl, -25.4, 1, T, R); battens(wr, -25.4, 1, T, R); pilasters(s, wb, -25.4, 25.4, T, R, 6.3, skip=((11, 17),), cap=False); battens(A(8.0, 1), -25.4, 25.4, T, R, skip=((16.4, 21.6),)); battens(A(1.0, -1), -25.4, 25.4, T, R, skip=((-21.6, -16.4),)); battens(A(-25.4, 1), -25.4, 25.4, T, R, skip=((17.4, 22.6),)); battens(A(7.4, -1), -25.4, 25.4, T, 10.2, skip=((16.4, 21.6),)); battens(A(1.6, 1), -25.4, 25.4, T, 10.2, skip=((-21.6, -16.4),))
    # Joists, and under them the coils that make the cold, a hand thick in frost.
    for z0, z1, st in ((8.0, 35.4, 3.42), (-25.4, 1.0, 3.3), (-35.4, -26.0, 3.1)): n = round((z1 - z0) / st); [s.add(ck.oak(-25.4, 25.4, R - .30, R, z - .11, z + .11, g=1.9)) for z in np.linspace(z0, z1, n + 1)[1:-1]]
    def grids(x0, x1, z0, z1, y, k, seed):
        for i in range(k): z = z0 + (z1 - z0) * (i + .5) / k; s.add(ck.tube(pl((x0, y, z), (x1, y, z), 2.2), .035, WHITE, 5), frosttube([(x0 + .1, y, z), (x1 - .1, y, z)], .085, .6, 5, seed * 17 + i, .16, .8)); icicles(s, (x0, y - .06, z), (x1, y - .06, z), round((x1 - x0) * 2.6), (.06, .5), seed=seed * 7 + i)
        s.add([rbox(x - .03, x + .03, y - .06, y - .03, z0, z1, IRON, 0, grid=2) for x in np.linspace(x0 + .5, x1 - .5, max(2, round((x1 - x0) / 5)))], [ck.tube([(x, y, z), (x, R, z)], .014, IRON, 4) for x in np.linspace(x0 + .5, x1 - .5, max(2, round((x1 - x0) / 5))) for z in (z0 + .1, z1 - .1)])
    grids(-21, 11, 24.0, 26.2, 12.1, 5, 1); grids(-21, 21, 16.6, 18.8, 12.1, 5, 2); grids(-24, -3, -4.6, -2.0, 12.1, 5, 3); grids(3, 24, -22.6, -20.0, 12.1, 5, 4)
    coilbank(s, wr, 10, 34, (10.0, 10.3, 10.6, 10.9, 11.2, 11.5), seed=5); coilbank(s, wl, 10, 34, (10.0, 10.3, 10.6, 10.9, 11.2, 11.5), seed=6); coilbank(s, wl, -24, -.5, (10.0, 10.3, 10.6, 10.9, 11.2), seed=7); coilbank(s, wr, -24, -.5, (10.0, 10.3, 10.6, 10.9, 11.2), seed=8)
    # Ways through: from the slip, into the tunnel, into the sump room, to the engines.
    ck.gateway(s, 14, T, 35.4, -1); board(s, 'sec_coldstore', (14, T + 4.5, 35.4), (0, 0, -1), .62, .14); storeframe(s, 19, 8.0, 1); storeframe(s, 19, 7.4, -1); storeframe(s, -19, 1.0, -1); storeframe(s, -19, 1.6, 1); storeframe(s, 20, -25.4, 1); storeframe(s, 20, -26.0, -1); ck.gateway(s, 0, T, -35.4, 1); board(s, 'sec_pond', (0, T + 4.45, -35.4), (0, 0, 1), .62, .14)
    letters(s, 'to_tunnel', A(8.0, 1), 14.0, 10.1, .62, .07); letters(s, 'to_sump', A(1.6, 1), -14.0, 9.78, .5, .07); letters(s, 'to_plant', A(-25.4, 1), 14.6, 10.1, .62, .07)
    # The blast tunnel: ribs, a fan at each end behind its guard, frost blown the length of it.
    for x in np.arange(-23, 24, 4.6):
        if abs(x - 19) < 2.4 or abs(x + 19) < 2.4: continue
        s.add(rbox(x - .08, x + .08, 10.02, 10.2, 1.6, 7.4, TIMBER, 0, grid=1.4)); icicles(s, (x, 10.02, 1.8), (x, 10.02, 7.2), 22, (.06, .45))
    for g, P in ((1, wr), (-1, wl)):
        x = P.at + P.n * .16; s.add(hp.cyl(1.45, .30, at=(P.at + P.n * .15, 8.3, 4.5), axis='x', mat=IRON, verts=28, caps=False, bevel=0), hp.lathe([(1.45, 0), (1.62, .02), (1.62, .14), (1.45, .30)], at=(P.at, 8.3, 4.5), axis='x', rot=(0, 0, 0) if P.n > 0 else (0, 180, 0), mat=GREEN, verts=28), P.box(3.0, 6.0, 0, .02, 6.8, 9.8, VOID, 0)); s.small([hp.torus(r, .012, at=(P.at + P.n * .31, 8.3, 4.5), axis='x', mat=IRON, seg=22, sides=4) for r in (.35, .75, 1.15)], [ck.tube([(P.at + P.n * .31, 8.3 + math.sin(t) * 1.5, 4.5 + math.cos(t) * 1.5), (P.at + P.n * .31, 8.3 - math.sin(t) * 1.5, 4.5 - math.cos(t) * 1.5)], .012, IRON, 4) for t in (0, 1.05, 2.09)])
        bl = [hp.move(hp.box((.03, 1.05, .46), at=(0, .74, 0), rot=(0, 28, 0), mat=STEEL, bevel=.004, seg=1), rot=(60 * k, 0, 0)) for k in range(6)] + [hp.cyl(.24, .16, axis='x', mat=BLACK, verts=16, bevel=.02)]; s.node(f'FLY_fan_{"r" if g > 0 else "l"}', hp.move(hp.flat(bl), at=(x, 8.3, 4.5)), (x, 8.3, 4.5), own=True, rate=5.0)
    # The sump room: two piers in the water, the conveyor over it.
    for nme in ('pier_1', 'pier_2'): x0, x1, y0, y1, z0, z1 = ext(N(nme)); s.add([rbox(x0 - .02, x1 + .02, y, y + .10, z0 - .02, z1 + .02, IRON, 0, grid=1) for y in (6.6, 8.2, 9.8)], [rbox(x0 - .012, x1 + .012, 5.75 + .5 * i, 5.98 + .5 * i, z0 - .012, z1 + .012, AMBER if i % 2 == 0 else BLACK, 0, grid=1) for i in range(1)], rbox(x0 - .2, x1 + .2, R - .55, R - .3, z0 - .2, z1 + .2, TIMBER, .02, grid=1)); fringe(s, x0 - .2, x1 + .2, R - .55, z0 - .2, z1 + .2, 7)
    s.add([second(rbox(*a, T - .10, T + .006, *b, STONE, .008, grid=1.1)) for a, b in (((-14.34, -14), (-21.34, -3.66)), ((14, 14.34), (-21.34, -3.66)), ((-14, 14), (-21.34, -21)), ((-14, 14), (-4, -3.66)))], [rbox(*a, T - .3, T + .014, *b, AMBER, 0, grid=1.4) for a, b in (((-14.05, -13.99), (-21, -4)), ((13.99, 14.05), (-21, -4)), ((-14, 14), (-21.05, -20.99)), ((-14, 14), (-4.01, -3.95)))]); conveyor(s, N('conveyor'), [], 'x'); s.add([ck.tube([(x, 13, z), (x, 12.9, z)], .03, IRON, 5) for x in np.linspace(-22, 22, 7) for z in (-13.6, -11.4)])
    # Rows, numbers, chalk.
    for i, x in enumerate((-18.4, -12, -5.6, .8, 7.2)): s.add(rbox(x - .34, x + .34, 11.0, 11.5, 27.0, 27.03, WHITE, .004), [ck.tube([(x + g * .28, 11.5, 27.015), (x + g * .28, R, 27.015)], .008, IRON, 3) for g in (-1, 1)], [sign(f'row_{"ABCDE"[i]}', (x, 11.25, 27.015 + g * .016), (0, 0, g), height=.4, offset=.004) for g in (-1, 1)])
    [board(s, nme, at, n, .55, .08) for nme, at, n in (('grit', (-25.4, T + 1.9, 20.9), (1, 0, 0)), ('grit', (25.4, T + 1.9, 20.9), (-1, 0, 0)), ('hopper', (-17, T + 2.0, 1.0), (0, 0, -1)), ('cold', (-6.4, T + 2.0, 1.0), (0, 0, -1)), ('thin', (25.4, T + 1.9, -8.6), (-1, 0, 0)), ('thin', (9.0, T + 2.0, -25.4), (0, 0, 1)), ('ammonia', (14.6, T + 1.9, -26.0), (0, 0, -1)), ('engine', (-14.7, 9.0, -26.0), (0, 0, -1)))]; order(wb, 5.4, T + 1.85); order(A(8.0, 1), 14.0, T + 1.8); order(A(-25.4, 1), -12, T + 1.85); order(wf, 8.4, T + 1.85); stick(s, 'chalk_temp', wr, 26.4, T + 1.9, .95, .07); stick(s, 'chalk_cold', wl, -13.4, T + 1.8, .6, .07); stick(s, 'seal', A(8.0, 1), 4.0, T + 1.9, 1.3, .07); stick(s, 'seal', A(-25.4, 1), 3.4, T + 2.0, 1.4, .07)
    [cascade(s, P, a, T, y, w, d, i) for i, (P, a, y, w, d) in enumerate(((wl, 28.0, 9.8, 1.0, .22), (wr, 13.4, 9.8, .9, .2), (wb, -16, 12, 1.0, .22), (wl, -21.4, 9.8, 1.0, .24), (wr, -3.0, 9.8, .9, .22), (A(8.0, 1), -21.0, 11, 1.1, .22), (A(-25.4, 1), -20, 11, 1.1, .22)))]
    # The engine house behind its glass: two compressors, their flywheels, gas and brine pipes, a tiled foot.
    x0, x1, y0, y1, z0, z1 = ext(N('glass')); m = (x0 + x1) / 2; s.add(rbox(x0, x1, y0, y0 + .55, z0, z1, BRICK, 0, grid=1.2), rbox(x0 - .04, x1 + .04, y0 + .55, y0 + .63, z0, z1, STONE, .01, grid=1.4), rbox(x0 - .03, x1 + .03, y1 - .25, y1, z0, z1, GREEN, .01, grid=1.4)); n = 6; d = (z1 - z0) / n
    s.add([rbox(x0 - .02, x1 + .02, y0 + .6, y1 - .2, min(z1 - .08, max(z0, z0 + d * i - .04)), min(z1, max(z0 + .08, z0 + d * i + .04)), GREEN, 0, grid=1.4) for i in range(n + 1)], [rbox(m - .05, m + .05, y - .025, y + .025, z0, z1, GREEN, 0, grid=1.4) for y in (8.4, 10.2, 11.6)]); s.add(sheet([([(m, u, a), (m, u, b), (m, v, b), (m, v, a)], (1, 0, 0)) for a, b in [(z0 + d * i, z0 + d * (i + 1)) for i in range(n)] for u, v in ((6.6, 8.4), (8.4, 10.2), (10.2, 11.6), (11.6, 12.8))], GLASS, 'pane')); s.add([rbox(x0 - .03, x1 + .03, 8.1, 8.2, z0, z1, BRASS, 0, grid=1.4)])
    pilasters(s, A(-26.0, -1), -25.4, -6.2, T, R, 4.8, cap=False); pilasters(s, wf, -25.4, -6.2, T, R, 4.8, cap=False, skip=((-6.4, 0),)); pilasters(s, A(-26.0, -1), -6.0, 25.4, T, R, 5.2, skip=((17, 23),), cap=False); pilasters(s, wf, -6.0, 25.4, T, R, 5.2, skip=((-3.1, 3.1),), cap=False); [archwin(s, wf, x, 9.2, 1.5, 2.4, lit=False, sill=False) for x in (-22.6, -17.8, -13, 8.6, 13.8, 19.0)]
    for i, nme in enumerate(('compressor_1', 'compressor_2')):
        x, _, z = N(nme)['c']; s.add(rbox(x - 1.5, x + 1.3, T, T + .5, z - 2.0, z + 2.0, STONE, .03, grid=1), rbox(x - .7, x + .7, T + .5, T + 1.5, z - 1.35, z + 1.35, GREEN, .06, grid=.8))
        for g in (-1, 1): Zc = z + g * .72; s.add(hp.lathe([(.50, 0), (.50, .06), (.40, .12), (.38, 1.0), (.50, 1.06), (.50, 1.16), (.36, 1.2), (.34, 1.62), (.46, 1.66), (.46, 1.78), (.30, 1.86), (0, 1.88)], at=(x, T + 1.5, Zc), mat=GREEN, verts=18)); s.add([hp.torus(.42, .022, at=(x, T + y, Zc), axis='y', mat=BRASS, seg=18, sides=5) for y in (2.62, 3.28)]); pipe(s, [(x, T + 3.3, Zc), (x, 11.4, Zc)], .11, False, .75 if g > 0 else 0, i * 2 + g, 8)
        s.add(ck.tube([(x, 11.4, z - .72), (x, 11.4, z + .72)], .13, IRON, 9), hp.cyl(.09, 1.5, at=(x + 1.1, T + 1.2, z), axis='x', mat=STEEL, verts=10, bevel=0), rbox(x + .72, x + 1.0, T + .5, T + 1.4, z - .2, z + .2, IRON, .03), hp.cyl(.13, .05, at=(x - .0, T + 2.1, z + 1.42), axis='z', mat=BRASS, verts=12, bevel=.01))
        rim = hp.lathe([(1.38, -.13), (1.5, -.13), (1.5, .13), (1.38, .13), (1.38, -.13)], axis='x', mat=RED, verts=36); sp = [hp.move(hp.box((.09, 1.24, .13), at=(0, .74, 0), mat=RED, bevel=.012, seg=1), rot=(60 * k, 0, 0)) for k in range(6)]; hub = hp.cyl(.22, .34, axis='x', mat=RED, verts=16, bevel=.02); lug = hp.cyl(.05, .30, at=(0, .55, 0), axis='x', mat=BRASS, verts=8, bevel=0); at = (x + 1.62, T + 1.62, z); s.node(f'FLY_wheel_{i + 1}', hp.move(hp.flat([rim, sp, hub, lug]), at=at), at, own=True, rate=3.4)
    pipe(s, [(-24.6, 11.4, -30.7), (-7.0, 11.4, -30.7)], .16, False, .3, 31, 9); pipe(s, [(-24.6, 11.9, -27.0), (-6.4, 11.9, -27.0)], .18, True, .6, 32, 9); pipe(s, [(-6.4, 11.9, -27.0), (25, 11.9, -27.0)], .18, True, .6, 33, 9); pipe(s, [(-5.6, 12.2, -34.8), (25, 12.2, -34.8)], .14, True, .5, 34, 9); icicles(s, (-5, 11.74, -27), (24, 11.74, -27), 90, (.08, .6))
    drifts(52, [(-25.1, -24.9, 9, 35, T), (24.9, 25.1, 9.5, 35, T), (-24, 10, 34.9, 35.1, T), (-24, 15, 8.3, 8.5, T), (-24, 24, 7.0, 7.2, T), (-15, 24, 1.8, 2.0, T), (-25.1, -24.9, -25, 0, T), (24.9, 25.1, -25, 0, T), (-24, 16, -25.1, -24.9, T), (-15, 24, .5, .7, T), (17.0, 25, 34.9, 35.1, T)])
    tun = (11, 12, 13, 14); hot = {1: 260, 2: 260, 10: 170, 21: 170, 24: 900}; lamps(620, lambda i, m: dict(watt=330, hang=10.2) if i in tun else dict(watt=hot[i], **({'hang': R} if i == 24 else {})) if i in hot else dict(hang=R, size=2.0)); s.emit('steam', (-20, 12.2, -29.6), every=5, scale=.5, dir=[0, 1, 0])

if SEC == 'pond':
    h = Hall('pond', own={'stage_l', 'stage_r', 'kiosk_1', 'kiosk_2', 'kiosk_3', 'kiosk_4'})
    def mat(p, n, kind, name, surf):
        if name == 'engine_house': return BRICK, 0
        if name.startswith('wall_rear') and kind == 'wall': return BRICK, 1
        if kind == 'bank' and n[1] > 0: return HOAR, 1
        if n[1] > 0: return FLAG, 1
        return STONE, 0
    h.build(s, mat, lambda p, n: ends(p, n)); common(); wb, wf = Side('z', 39.4, -1), Side('z', -39.4, 1)
    pilasters(s, wb, -31.4, 31.4, T, 12, 6.3, skip=((-3, 3),)); ck.gateway(s, 0, T, 39.4, -1); board(s, 'sec_pond', (0, T + 4.45, 39.4), (0, 0, -1), .62, .14); [archwin(s, wb, x, 7.8, 1.7, 2.6, lit=False) for x in (-22, -15.7, -9.4, 9.4, 15.7, 22)]; [second(s.add(Side('x', g * 31.4, -g).box(-39, 39, -.05, .05, 6.98, 7.1, STONE, .01, 1.8))) for g in (-1, 1)]
    # Coping along the pond, an amber line on it, rings, frozen spray hanging over the edge.
    for ax, at, n, a, b, y in h.edges_bank():
        P = Side(ax, at, n); s.add(second(P.box(a, b, -.36, .03, y - .16, y + .012, STONE, .012, 1.3)), P.box(a, b, .028, .036, y - .12, y - .04, AMBER, 0, 1.8)); icicles(s, P(a, .03, y - .15), P(b, .03, y - .15), round((b - a) * 7), (.05, .36))
    # The engine house: red brick, tall windows with light in them, the main coming down to the stop valve.
    pilasters(s, wf, -31.4, 31.4, T, 14.9, 6.98, w=.9, d=.2, skip=((-3.4, 3.4),), foot=1.2, v=0); s.add(second(wf.box(-31.4, 31.4, 0, .10, 14.62, 14.84, STONE, 0, 1.6)), second(wf.box(-31.4, 31.4, 0, .05, 8.1, 8.25, STONE, 0, 1.8)))
    for i, x in enumerate((-27.9, -20.9, -13.95, -7, 7, 13.95, 20.9, 27.9)): archwin(s, wf, x, 8.6, 2.6, 3.9, lit=i not in (0, 6), bars=5)
    s.add(wf.box(-4.2, 4.2, 0, .12, 12.62, 14.42, WHITE, .01, 1.2)); s.add(sign('works', (0, 13.5, -39.28), (0, 0, 1), height=1.7, offset=.006)); board(s, 'valve', (-2.7, 9.2, -39.4), (0, 0, 1), .6, .12); board(s, 'engine', (-10.5, 7.4, -39.4), (0, 0, 1), .5, .22); board(s, 'ammonia', (10.5, 7.4, -39.4), (0, 0, 1), .55, .22)
    pipe(s, [(0, 6.6, -39.14), (0, 11.4, -39.14)], .20, False, .5, 41, 12); pipe(s, [(0, 11.4, -39.0), (-23.5, 11.4, -39.0), ], .2, True, .5, 42, 10); pipe(s, [(0, 11.4, -39.0), (23.5, 11.4, -39.0)], .2, True, .5, 43, 10); s.add([hp.cyl(.30, .07, at=(0, y, -39.14), mat=IRON, verts=16, bevel=.01) for y in (7.9, 8.0, 11.0)], [wf.box(x - .05, x + .05, 0, .46, 11.10, 11.18, IRON, 0) for x in np.arange(-22, 23, 4.4)]); icicles(s, (-23, 11.2, -39), (23, 11.2, -39), 240, (.12, 1.3))
    for g in (-1, 1): pipe(s, [(g * 23.5, 11.4, -39.0), (g * 23.5, 11.4, -30), ], .2, True, .4, 44 + g, 10); s.add(bar((g * 23.5, 11.1, -30.2), (g * 31.2, 11.1, -30.2), .16, .24), bar((g * 31.2, 7, -30.2), (g * 31.2, 11.2, -30.2), .24, .24)); pipe(s, [(g * 23.5, 11.4, -30), (g * 31.0, 11.4, -30), (g * 31.0, 11.4, 34)], .16, True, .55, 47 + g, 9)
    # Spray mains along both sides on posts of the parapet, their roses over the bank, a curtain of ice under each.
    for g in (-1, 1):
        P = Side('x', g * 31.4, -g); s.soft += [ck.tube([(g * 31.55, 7.1, z), (g * 31.55, 11.6, z)], .07, IRON, 7) for z in np.arange(-26, 35, 7.4)]; icicles(s, (g * 31.0, 11.24, -29), (g * 31.0, 11.24, 33), 330, (.15, 1.5))
        for z in np.arange(-22.3, 32, 7.4): s.add(ck.tube([(g * 31.0, 11.4, z), (g * 30.2, 12.1, z), (g * 29.4, 12.2, z)], .05, IRON, 7, fillet=.3), hp.lathe([(.05, 0), (.16, .10), (.17, .14), (0, .16)], at=(g * 29.4, 12.18, z), mat=BRASS, verts=10)); s.add(frosttube([(g * 30.9, 11.5, z), (g * 30.2, 12.1, z), (g * 29.4, 12.2, z)], .12, .7, 7, round(z) + 99, 0, .2)); icicles(s, (g * 30.7, 11.7, z), (g * 29.3, 12.15, z), 16, (.3, 1.4), .06)
    # Four pump kiosks, each with a ring of roses round its roof.
    for i in range(1, 5):
        c = N(f'kiosk_{i}'); x0, x1, y0, y1, z0, z1 = ext(c); x, z = c['c'][0], c['c'][2]; inn = 1 if z > 0 else -1
        for k, P in enumerate((Side('x', x0, -1), Side('x', x1, 1), Side('z', z0, -1), Side('z', z1, 1))):
            a, b = (z0, z1) if P.axis == 'x' else (x0, x1); q4 = lines_(a, b, (), .95); v4 = lines_(y0, y1, (), .95); s.add(variant(sheet([([P(u, 0, e), P(v, 0, e), P(v, 0, f), P(u, 0, f)], P.N) for u, v in zip(q4, q4[1:]) for e, f in zip(v4, v4[1:])], BRICK, 'wall'), 1)); s.add(P.box(a, b, 0, .035, y0, y0 + .5, TAR, 0, 1.2), [variant(P.box(*sorted((u, u + e * .3)), 0, .05, y0, y1, BRICK, 0, 1.4), 0) for u, e in ((a, 1), (b, -1))]); cascade(s, P, (a + b) / 2 + (.75 if k % 2 else -.7), y0, y1 - .1, .55, .17, i * 5 + k)
        door(s, Side('z', z0 if inn > 0 else z1, -inn), x, y0, mat=GREEN); [stick(s, f'no_{i}', P, a, y0 + 2.0, .7) for P, a in ((Side('x', x0, -1), z + .55), (Side('x', x1, 1), z - .55))]
        s.add(second(rbox(x0 - .3, x1 + .3, y1, y1 + .14, z0 - .3, z1 + .3, STONE, .02, grid=1)), rbox(x0 - .22, x1 + .22, y1 + .14, y1 + .17, z0 - .22, z1 + .22, TAR, 0, grid=1)); fringe(s, x0 - .28, x1 + .28, y1 + .01, z0 - .28, z1 + .28, 9, (.12, .9)); r = 1.55; s.add(hp.torus(r, .055, at=(x, y1 + .42, z), axis='y', mat=IRON, seg=26, sides=7)); s.add(frosttube([(x + math.cos(t) * r, y1 + .42, z + math.sin(t) * r) for t in np.linspace(0, math.tau, 25)], .10, .7, 6, i, .1, .4))
        for t in np.linspace(0, math.tau, 9)[:-1]: u, v = x + math.cos(t) * r, z + math.sin(t) * r; s.add(ck.tube([(u, y1 + .14, v), (u, y1 + .42, v)], .03, IRON, 5), ck.tube([(u, y1 + .42, v), (u + math.cos(t) * .12, y1 + .78, v + math.sin(t) * .12)], .028, IRON, 5), hp.lathe([(.03, 0), (.085, .06), (.09, .09), (0, .10)], at=(u + math.cos(t) * .13, y1 + .77, v + math.sin(t) * .13), mat=BRASS, verts=8)); icicles(s, (u, y1 + .36, v), (u + math.cos(t + .7) * .3 - math.cos(t) * .2, y1 + .36, v + math.sin(t + .7) * .3 - math.sin(t) * .2), 6, (.08, .3))
        px0, px1, _, _, pz0, pz1 = ext(N(f'plinth_{i}')); [hoar(s, x + a, z + b, T, .7, .5, .22) for a, b in ((x1 - x + .1, .4), (x0 - x - .1, -.5))]
    # The conveyor with the round of the chain under it, and the two stages one can shoot from.
    conveyor(s, N('conveyor'), [c for c in K('trestle') if c['name'].startswith('trestle')], 'x', knees=True); s.add([rbox(-20.6, 20.6, 12.86, 13.0, z - .05, z + .05, IRON, 0, grid=1.8) for z in (-1, 1)], [rbox(x - .05, x + .05, 12.86, 13.0, -1, 1, IRON, 0) for x in (-20, 20)]); [s.add(hp.torus(1.0, .05, at=(g * 20, 12.93, 0), axis='y', mat=IRON, seg=20, sides=5)) for g in (-1, 1)]
    for nme, g in (('stage_l', -1), ('stage_r', 1)):
        x0, x1, y0, y1, z0, z1 = ext(N(nme)); s.add([ck.oak(x0, x1, y1 - .07, y1 - q.uniform(0, .006), z0 + (z1 - z0) * i / 22 + .006, z0 + (z1 - z0) * (i + 1) / 22 - .006, new=q.random() < .6, bevel=0, g=1.5) for i in range(22)])
        for P, a, b in ((Side('x', x0, -1), z0, z1), (Side('x', x1, 1), z0, z1), (Side('z', z0, -1), x0, x1), (Side('z', z1, 1), x0, x1)): boards(s, P, a, b, y0, y1 - .32, seed=round(P.at * 3)); s.add(P.box(a, b, -.02, .05, y1 - .32, y1 - .07, TIMBER, 0, 1.2), P.box(a, b, .05, .058, y1 - .24, y1 - .14, WHITE, 0, 1.4)); icicles(s, P(a, .05, y1 - .32), P(b, .05, y1 - .32), round((b - a) * 6), (.08, .6))
        c = N('stairs_' + nme[-1]); w = c['s'][0] / 2; cx = c['c'][0]; [railing(s, (cx + e * (w - .03), T, 13), (cx + e * (w - .03), 10, 3), .95, IRON) for e in (-1, 1)]; board(s, 'hopper', (cx, 8.6, z0), (0, 0, -1), .55, .08)
    [board(s, nme, at, n, .55, .14) for nme, at, n in (('spray', (4.2, T + 1.9, 39.4), (0, 0, -1)), ('cold', (-4.4, T + 1.9, 39.4), (0, 0, -1)), ('thin', (12.6, T + 1.8, 39.4), (0, 0, -1)))]; order(wb, 7.0, T + 1.8); order(wf, 4.2, T + 1.9, 1.05); order(wf, -4.2, T + 1.9, 1.05); stick(s, 'seal', wf, -17.4, T + 1.35, 1.3, .035)
    [cascade(s, P, a, T, y, w, .24, i) for i, (P, a, y, w) in enumerate(((wf, -24.4, 11, 1.3), (wf, 17.4, 11, 1.3), (wf, 3.0, 11, .7), (wb, -26.6, 11.4, 1.2), (wb, 26.6, 11.4, 1.2)))]
    drifts(60, [(-31.1, -30.9, -38, 38, T), (30.9, 31.1, -38, 38, T), (-30, -4, 38.9, 39.1, T), (4, 30, 38.9, 39.1, T), (-30, -4, -39.1, -38.9, T), (4, 30, -39.1, -38.9, T)])
    lamps(320, lambda i, m: dict(watt=220) if i in (1, 2) else {}); s.emit('steam', (13.95, 13.6, -38.9), every=4, scale=.7, dir=[0, 1, .3])
s.export(f'convoy/works_{SEC}.glb')
