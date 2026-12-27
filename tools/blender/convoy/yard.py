"""The four sections of the Terminus.  run.sh tools/blender/convoy/yard.py throat|sorting|depot|tower [--fast]   ->  convoy/yard_<section>.glb"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ykit, hp_lib as hp, math
from ykit import *
SEC = sys.argv[1]; FAST = '--fast' in sys.argv; hp.reset(); s = YSet(SEC); C = CAR[SEC]; W, _, L = C['size']; put = lambda r: (s.add(r[0]), s.small(r[1])); rr = random.Random(9)

def paint_big(letter, x, z, h=1.5): s.small(sign(f'big_{letter}', (x, YD + .083, z), (0, 1, 0), (0, 0, -1), height=h, offset=.004))
def oil(n, area, seed=2):
    q = random.Random(seed)
    for i in range(n): k, z = q.choice((('oil_1', 1.1), ('oil_2', .8), ('oil_2', 1.6), ('scorch', 1.3))); s.small(stain(k, (q.uniform(area[0], area[1]), YD + .004 + i * .0002, q.uniform(area[2], area[3])), (0, 1, 0), z * q.uniform(.6, 1.2), q.uniform(0, 360)))
def signboard(name, side, z, y=YD + 2.45, h=.68): board(s, name, (side * (W / 2 - .47), y, z), (-side, 0, 0), h)

def throat():
    roads(s, SEC); wall_ = wall(s, 'z', L / 2 - .4, -1, -W / 2 + .4, W / 2 - .4); trough(s, -1, W, -L / 2 + .4, .4); trough(s, -1, W, 5.6, L / 2 - .5)
    c = col(SEC, 'hut_t'); x0, x1, y0, y1, z0, z1 = ext(c); s.add(rbox(x0 - .12, x1 + .12, YD - .1, YD + .1, z0 - .12, z1 + .12, 'M_y_concrete', .03)); cabin(s, x0, x1, y0, y1, z0, z1, 'M_paint_white', 'e', 'sen'); board(s, 'hut', ((x0 + x1) / 2, y1 - .3, z1), (0, 0, 1), .26); board(s, 'hut', (x1, y1 - .3, z0 + .85), (1, 0, 0), .22)
    s.add(hp.tube([(x0 + .5, y1 - .05, z1 - .5), (x0 + .5, y1 + 1.1, z1 - .5)], .07, 'M_y_iron', 10), hp.lathe([(.16, 0), (.02, .12), (0, .12)], at=(x0 + .5, y1 + 1.16, z1 - .5), mat='M_y_iron', verts=12)); s.emit('smoke', (x0 + .5, y1 + 1.2, z1 - .5), scale=.22); s.add([timber((1.5, .06, .3), (x1 - .9, y0 + .45, z1 + .3), new=True)], [timber((.08, .42, .28), (x1 - .9 + q, y0 + .21, z1 + .3), new=True) for q in (-.6, .6)])
    crossing(s, -1.3, 1.3, 3); s.small(sign('look', (0, YD + .003, 5.4), (0, 1, 0), (0, 0, -1), height=.34, offset=.006)); paint_big('A', 0, 3, .95)
    gate(s, SEC, 'gate', 'name_sorting'); board(s, 'name_throat', (0, YD + 3.1, L / 2 - .47), (0, 0, -1), .72); board(s, 'company', (-6.6, YD + 3.1, L / 2 - .47), (0, 0, -1), .66); clock(s, (6.4, YD + 3.2, L / 2 - .5), (0, 0, -1), .5)
    signboard('danger_wagons', 1, 7.6); signboard('danger_wagons', -1, 7.4); signboard('points', -1, 11.2); signboard('red_lamp', 1, -.6); signboard('trespass', 1, 15); signboard('company', -1, -10, h=.5); signboard('late', 1, -15, h=.6)
    s.add(junction_box((W / 2 - .42, YD + 1.5, -4.6), (-1, 0, 0), .6, .9, .25, 'M_paint_grey', 'lbl_voltage', 1.2), junction_box((-W / 2 + .42, YD + 1.5, 9.6), (1, 0, 0), .5, .7, .2, 'M_paint_grey', None, 1.2)); buckets(s, (-W / 2 + .46, YD + 1.1, -6), (1, 0, 0), 4)
    floor(s, -W / 2 + .2, W / 2 - .2, -L / 2, L / 2, holes=[(x0, x1, z0, z1)]); oil(14, (-12, 12, -20, 20)); s.oil += [(-6.4, 6.6, 1.2, .5), (0, 21, 2, .2)]; stones(s, 380, (-14, 14, -23, 23))

def sorting():
    roads(s, SEC); trough(s, 1, W, -L / 2 + .2, -20.4); trough(s, 1, W, -15.6, 1.4); trough(s, 1, W, 6.6, 24.4)
    y = CAR[SEC]; c = col(SEC, 'catwalk_x'); x0, x1, y0, y1, z0, z1 = ext(c); s.add(catwalk(x0, x1, z0, z1, y1, .2, 'M_paint_green')); rails(s, SEC, mat='M_paint_white')
    for n in ('stairs_l', 'stairs_r'): q = col(SEC, n); b, m = stairs(q['c'][0], q['s'][0], q['run'], mat='M_paint_green', railmat='M_paint_white'); s.add(b); s.small(m); za, ya = q['run'][0], q['run'][1]; s.add(rbox(q['c'][0] - 1.0, q['c'][0] + 1.0, YD - .1, YD + .02, za - .2, za + .7, 'M_y_concrete', .02))
    for q in cols(SEC, 'pillar'):
        a0, a1, b0, b1, d0, d1 = ext(q); lattice(s, a0, a1, d0, d1, b0 + .1, b1, .55, .05, 'M_paint_green', .022); s.add(rbox(a0 - .1, a1 + .1, YD - .05, YD + .12, d0 - .1, d1 + .1, 'M_y_concrete', .03)); cx = (a0 + a1) / 2; s.add(hp.flat([hp.strut((cx + e * .05, b1 - 1.0, 14), (cx + e * 1.1, b1 - .06, 14), .06, .08, 'M_paint_green', .006) for e in (-1, 1)]))
    s.add([rbox(x0, x1, y0 - .22, y0, z - .05, z + .05, 'M_paint_green', .01) for z in (z0 + .16, z1 - .16)])
    for f, n in ((z1, 1), (z0, -1)): board(s, 'road_B', (6.2, y0 - .34, f), (0, 0, n), .5); board(s, 'danger_wagons', (-1.0 * n, y0 - .36, f), (0, 0, n), .52); board(s, 'company', (-8 * n, y0 - .3, f), (0, 0, n), .4)
    for x in (-9, 0, 9): bulkhead_lamp(s, (x, y0 - .22, 14), (0, -1, 0), size=1.2)
    for r, z in (('B', 27), ('C', 4), ('D', -18)): crossing(s, -1.4 if r != 'C' else 1.0 - 3, 1.4 if r != 'C' else .8, z); paint_big(r, 0 if r != 'C' else -.6, z, .95)
    gate(s, SEC, 'gate', 'name_depot'); [signboard('danger_wagons', a, z) for a, z in ((1, 23.4), (-1, 7.2), (1, -14.6), (-1, -21.6))]; signboard('name_sorting', -1, 32.6, YD + 3.0, .7); signboard('name_sorting', 1, -2.6, YD + 3.0, .7); signboard('points', 1, 8.2); signboard('late', 1, 19.6, h=.6); signboard('time', -1, -12.6, h=.6); signboard('red_lamp', -1, 22.6); signboard('trespass', 1, -25); signboard('company', -1, -26.6)
    s.add(junction_box((W / 2 - .42, YD + 1.5, -21.4), (-1, 0, 0), .6, .9, .25, 'M_paint_grey', 'lbl_voltage', 1.2), junction_box((-W / 2 + .42, YD + 1.5, 23.4), (1, 0, 0), .5, .7, .2, 'M_paint_grey', None, 1.2)); buckets(s, (W / 2 - .46, YD + 1.1, 10.6), (-1, 0, 0), 5); clock(s, (-W / 2 + .5, YD + 3.2, -4), (1, 0, 0), .45, (5, 52))
    s.small(sign('keep_off', (0, YD + .003, 30), (0, 1, 0), (0, 0, -1), height=.36, offset=.006)); floor(s, -W / 2 + .2, W / 2 - .2, -L / 2, L / 2); oil(22, (-12, 12, -34, 34), 4); stones(s, 520, (-14, 14, -35, 35), 2)

def depot():
    roads(s, SEC); K = YD + 1.2; docks = [ext(c) for c in cols(SEC, 'dock')]
    for q, c in enumerate(cols(SEC, 'dock')):
        x0, x1, y0, y1, z0, z1 = ext(c); side = -1 if x0 < 0 else 1; e = x1 if side < 0 else x0; o = lambda d: e + side * d; n = round((z1 - z0) / 2.2); w = (z1 - z0) / n   # e: the edge towards the floor; o(d): d metres in from it
        for i in range(n):
            a, b = z0 + w * i + .008, z0 + w * (i + 1) - .008; s.add(rbox(*sorted((o(.06), o(.4))), YD - .05, K - .2, a, b, 'M_y_concrete', .015, grid=.8), rbox(*sorted((o(0), o(.45))), K - .2, K, a, b, 'M_y_white' if i % 2 else 'M_y_yellow', .025), rbox(*sorted((o(.46), o(abs(x1 - x0)))), K - .2, K, a, b, 'M_y_concrete', .012, grid=.8))
            if i % 2 == 0: s.add(rbox(*sorted((o(-.0), o(.07))), YD + .45, YD + .85, (a + b) / 2 - .16, (a + b) / 2 + .16, 'M_y_rubber', .03, seg=2))
        s.add([rbox(*sorted((o(.06), o(abs(x1 - x0)))), YD - .05, K - .2, *sorted((z, z + d)), 'M_y_concrete', .012, grid=.8) for z, d in ((z0, .06), (z1, -.06))]); s.add(rbox(*sorted((o(.0), o(.05))), K - .06, K + .002, z0, z1, 'M_y_steel', .01))
        board(s, 'dock' if side < 0 else 'dock2', (o(.05), YD + .62, (z0 + z1) / 2 + 1.1), (-side, 0, 0), .3)
    for c in cols(SEC, 'ramp'):
        x, w = c['c'][0], c['s'][0]; za, ya, zb, yb = c['run']; lo, hi = ((za, ya), (zb, yb)) if ya < yb else ((zb, yb), (za, ya)); n = 5
        vs = [(x + q * w / 2, a, b) for b, a in (lo, hi) for q in (-1, 1)]; g = [(x + q * w / 2, YD - .06, b) for b in (lo[0], hi[0]) for q in (-1, 1)]; o = mesh([*[(x - w / 2 + w * i / 6, lo[1] + (hi[1] - lo[1]) * j / 5, lo[0] + (hi[0] - lo[0]) * j / 5) for j in range(6) for i in range(7)]], [(j * 7 + i, j * 7 + i + 1, (j + 1) * 7 + i + 1, (j + 1) * 7 + i) if hi[0] < lo[0] else (j * 7 + i, (j + 1) * 7 + i, (j + 1) * 7 + i + 1, j * 7 + i + 1) for j in range(5) for i in range(6)], 'M_y_concrete'); s.add(o)
        for q in (-1, 1): s.add(mesh([(x + q * w / 2, YD - .06, lo[0]), (x + q * w / 2, YD - .06, hi[0]), (x + q * w / 2, hi[1], hi[0]), (x + q * w / 2, lo[1], lo[0])], [(0, 1, 2, 3)], 'M_y_concrete', fix=False) if (q > 0) == (hi[0] < lo[0]) else mesh([(x + q * w / 2, YD - .06, lo[0]), (x + q * w / 2, hi[1], hi[0]), (x + q * w / 2, YD - .06, hi[0])], [(0, 1, 2)], 'M_y_concrete'))
        for q in (-1, 1): X = x + q * (w / 2 - .06); s.add(hp.between((X, lo[1] + .02, lo[0]), (X, hi[1] + .02, hi[0]), lambda l: hp.box((.12, l, .06), mat='M_y_yellow', bevel=.012, seg=1)))
        for j in range(1, 12): t = j / 12; s.small(hp.box((w - .4, .016, .05), at=(x, lo[1] + (hi[1] - lo[1]) * t + .006, lo[0] + (hi[0] - lo[0]) * t), mat='M_y_concrete', bevel=0))
    shed(docks); crossing(s, -7.5 + .2, -4.7, 0) if False else None
    for z in (12.8,): s.add([timber((.21, .07, 2.6), (-6 + q, YD + .045, z), new=True) for q in [-1.4, -1.19, -.98, *[-.5 + .2 * i for i in range(6)], .98, 1.19, 1.4]])
    paint_big('E', -6, 12.8, .95); gate(s, SEC, 'shed_door', 'name_tower'); signboard('danger_live', 1, 14.6); signboard('danger_live', -1, 15.6); signboard('danger_wagons', -1, 17.6); signboard('danger_live', 1, -14.4); signboard('danger_wagons', -1, -17.6)
    signboard('late', -1, 3, K + 2.1, .62); signboard('company', 1, 3, K + 2.1, .66); clock(s, (W / 2 - .5, K + 2.6, -4), (-1, 0, 0), .5, (5, 58)); buckets(s, (W / 2 - .46, K + 1.1, 9.6), (-1, 0, 0), 5); s.add(junction_box((W / 2 - .42, K + 1.2, -10.6), (-1, 0, 0), .9, 1.3, .3, 'M_paint_grey', 'lbl_voltage', 1.1), junction_box((-W / 2 + .42, K + 1.2, 11.6), (1, 0, 0), .6, .9, .25, 'M_paint_grey', None, 1.2))
    for z in (5.8, 2.4, -3.4, -6.8): pass
    floor(s, -W / 2 + .2, W / 2 - .2, -L / 2, L / 2, holes=[(a + .1, b - .1, e + .1, f - .1) for a, b, _, _, e, f in docks]); oil(18, (-8, 8.4, -24, 24), 6); stones(s, 240, (-8.6, 8.6, -25, 25), 3)

def shed(docks):
    """Roof on trusses: columns on the walls, rooflights in both slopes, a glazed band above the left wall where the morning comes from."""
    E, RH, H = YD + 8.55, 3.0, W / 2; T = YD + WALL + .12; n = 8; bay = L / n; Z = [-L / 2 + bay * i for i in range(n + 1)]; slope_ = math.atan2(RH, H); up = lambda x: E + .5 + RH * (1 - abs(x) / H)
    for i, z in enumerate(Z):
        z = min(max(z, -L / 2 + .18), L / 2 - .18); end = i in (0, n)
        for q in (-1, 1):
            X = q * (H - .2); s.add(rbox(X - .1, X + .1, T - .02, E + .1, z - .13, z + .13, 'M_paint_green', .012), rbox(X - .2, X + .2, T - .02, T + .03, z - .2, z + .2, 'M_y_iron', .008)); s.add(hp.strut((q * (H - .3), E - 1.7, z), (q * (H - 1.9), E - .02, z), .1, .12, 'M_paint_green', .008))
        s.add(rbox(-H + .1, H - .1, E - .09, E + .03, z - .09, z + .09, 'M_paint_green', .01)); s.add([hp.strut((0, up(0) - .1, z), (q * (H - .1), up(H) - .1, z), .16, .14, 'M_paint_green', .008) for q in (-1, 1)])
        xs = [-H + .1 + (2 * H - .2) * k / 10 for k in range(11)]
        for k, x in enumerate(xs[1:-1], 1): s.add(hp.strut((x, E, z), (x, up(x) - .14, z), .07, .07, 'M_paint_green', .005)); x2 = xs[k - 1] if x <= 0 else xs[k + 1]; s.add(hp.strut((x, E, z), (x2 if abs(x2) < H - .2 else x2, up(x2) - .14, z), .06, .06, 'M_paint_green', .005)) if abs(x) > .1 else None
        s.small([bolt_ring((x, E - .03, z + g * .09), .05, 4, .016, .016, (0, 0, g), 'M_y_iron') for x in xs[1:-1:2] for g in (-1, 1)])
    s.add([rbox(x - .04, x + .04, up(x) - .06, up(x) + .06, -L / 2, L / 2, 'M_paint_green', 0, grid=1.6) for q in (-1, 1) for x in (q * d for d in (.5, 3.2, 6.2, 9.4, 12.4, 14.7))])
    # Roof sheets with a rooflight in every bay on both sides, x 6.2 to 9.4 and 12.4 to 14.6 on the sunny side.
    for q in (-1, 1):
        for i in range(n):
            lights = [(3.3, 9.3)] if q < 0 else [(6.3, 9.3)]; z0, z1 = Z[i], Z[i + 1]; g0, g1 = z0 + 1.35, z1 - 1.35; edge = sorted({.0, H + .35, *[v for l in lights for v in l]})
            def sheet(a, b, c0, c1):
                pr = corr(c1 - c0, .33, .055); zz = (c0 + c1) / 2; m = max(1, round((b - a) / 2.6)); s.add(corr_wall(pr, [a + (b - a) * k / m for k in range(m + 1)], lambda t, d, v: (q * v, up(v) + .1 - d, zz + t * q), 'M_y_roof'))
            for a, b in zip(edge, edge[1:]):
                if (a, b) in lights:
                    sheet(a, b, z0, g0); sheet(a, b, g1, z1); s.add([hp.strut((q * a, up(a) + .12, z), (q * b, up(b) + .12, z), .06, .1, 'M_paint_white', .006) for z in (g0, (g0 * 2 + g1) / 3, (g0 + 2 * g1) / 3, g1)], [rbox(*sorted((q * v - .04, q * v + .04)), up(v) + .06, up(v) + .18, g0, g1, 'M_paint_white', .006) for v in (a, (a + b) / 2, b)]); pane(q, a, b, g0, g1, up)
                else: sheet(a, b, z0, z1)
    s.add(rbox(-.3, .3, up(0) + .1, up(0) + .2, -L / 2, L / 2, 'M_y_galv', .02, grid=3)); [s.add(hp.lathe([(.3, 0), (.3, .5), (.5, .62), (.05, .85), (0, .85)], at=(0, up(0) + .2, z), mat='M_y_galv', verts=16)) for z in (-19, -6, 7, 20)]
    # Left: glazed band. Right: sheeting. Gables: sheeting above the walls.
    x = -H + .2; s.add(rbox(x - .08, x + .08, T, T + .5, -L / 2, L / 2, 'M_paint_green', .01, grid=2), rbox(x - .08, x + .08, E - .12, E + .1, -L / 2, L / 2, 'M_paint_green', .01, grid=2)); nz = 32
    s.add([rbox(x - .03, x + .03, T + .5, E - .12, z - .025, z + .025, 'M_paint_white', 0) for z in (-L / 2 + L * k / nz for k in range(1, nz)) ], [rbox(x - .03, x + .03, y - .025, y + .025, -L / 2, L / 2, 'M_paint_white', 0, grid=3) for y in (T + 1.5, T + 2.5)]); glass = []
    for k in range(nz):
        for j, (a, b) in enumerate(((T + .5, T + 1.5), (T + 1.5, T + 2.5), (T + 2.5, E - .12))):
            if rr.random() < .1: continue
            u0, u1 = -L / 2 + L * k / nz, -L / 2 + L * (k + 1) / nz; glass.append([(x, a, u0), (x, a, u1), (x, b, u1), (x, b, u0)])
    quads(glass); pr = corr(L, .33, .055)
    for sgn in (1,): s.add(corr_wall(pr, [T - .1, E + .15], lambda t, d, y: (H - .2 + sgn * (.06 - d), y, -t * sgn), 'M_y_roof'))
    for g in (-1, 1):
        z = g * (L / 2 - .1)
        for sgn in (1,):
            pr = corr(W - .4, .33, .055); m = 3; vs, fs = [], []
            for a, d in pr: yb = T - .1 if g < 0 else T - .1; yt = up(a) + .08; vs += [(a * sgn * g, yb + (yt - yb) * k / m, z + sgn * g * (.05 - d)) for k in range(m + 1)]
            for i in range(len(pr) - 1): fs += [(i * (m + 1) + k, (i + 1) * (m + 1) + k, (i + 1) * (m + 1) + k + 1, i * (m + 1) + k + 1) for k in range(m)]
            s.add(mesh(vs, fs, 'M_y_roof', sharp=20))
    s.add(rbox(-H, H, T - .12, T + .1, L / 2 - .25, L / 2, 'M_paint_green', .02, grid=2)); board(s, 'name_depot', (0, YD + 9.1, L / 2 - .03), (0, 0, 1), 1.5); board(s, 'company', (0, YD + 6.9, -L / 2 + .2), (0, 0, 1), .9)
    for z in (15.5, 2.5, -9.5): [hanging_lamp(s, (x, E - .1, z), 1.5, size=2.2, r=.26) for x in (-3.5, 6)]
    s.occlude(-H, H, E + 3.8, E + 4, -L / 2, L / 2)
def quads(rows, mat='M_y_pane'):
    vs = [p for q in rows for p in q]; s.add(mesh(vs, [tuple(range(4 * i, 4 * i + 4)) for i in range(len(rows))], mat))
def pane(q, a, b, g0, g1, up):
    r = []
    for i in range(3):
        for u, v in ((a, (a + b) / 2), ((a + b) / 2, b)):
            if rr.random() < .22: continue
            c, d = g0 + (g1 - g0) * i / 3, g0 + (g1 - g0) * (i + 1) / 3; p = [(q * u, up(u) + .13, c), (q * v, up(v) + .13, c), (q * v, up(v) + .13, d), (q * u, up(u) + .13, d)]; r.append(p[::-1] if q > 0 else p)
    if r: quads(r)

def tower():
    roads(s, SEC); wall(s, 'z', -L / 2 + .4, 1, -W / 2 + .4, W / 2 - .4)
    for c in cols(SEC, 'mast'):
        x, _, z = c['c']; side = -1 if x < 0 else 1; y0 = YD; h = .35; s.add(rbox(x - .35, x + .35, YD - .1, YD + .5, z - .35, z + .35, 'M_y_concrete', .03)); lattice(s, x - .28, x + .28, z - .28, z + .28, YD + .5, YD + 9.55, .92, .085, 'M_paint_green', .034); s.small(bolts([(x + a * .3, YD + .5, z + b * .3) for a in (-1, 1) for b in (-1, 1)], r=.03, h=.06, mat='M_y_iron'))
        s.add(rbox(x - .35, x + .35, YD + 9.5, YD + 9.6, z - .35, z + .35, 'M_paint_green', .012), rbox(x - .2, x + .2, YD + 9.6, YD + 9.98, z - .3, z + .3, 'M_paint_green', .015)); n = c['name'].split('_')[1].upper(); board(s, f'mast_{n}', (x - side * .3, YD + 2.3, z), (-side, 0, 0), .42); s.small(stripes((x - side * .352, YD + .28, z - .33), (x - side * .352, YD + .28, z + .33), .4, (-side, 0, 0), 'hazard_short'))
        s.add(hp.flat([hp.strut((x, YD + 8.3, z + q * .25), (x, YD + 9.95, z + q * 1.7), .1, .1, 'M_paint_green', .008) for q in (-1, 1)]))
    for side in (-1, 1):   # crane runway: girder on the masts, crane rail on top (rail head at YD + 10.5), end stops
        x = side * 18.6; a, b = -34, 35.5; n = 24
        s.add(rbox(x - .2, x + .2, YD + 9.98, YD + 10.02, a, b, 'M_paint_green', .008, grid=1.5), rbox(x - .2, x + .2, YD + 10.34, YD + 10.38, a, b, 'M_paint_green', .008, grid=1.5), rbox(x - .02, x + .02, YD + 10.02, YD + 10.34, a, b, 'M_paint_green', 0, grid=1.5), [rbox(x - .18, x + .18, YD + 10.02, YD + 10.34, z - .012, z + .012, 'M_paint_green', 0) for z in (a + (b - a) * (i + .5) / n for i in range(n))]); s.add(sweep([(x, YD + 10.38, a + (b - a) * i / 24) for i in range(25)], RAIL, 'M_y_rail', closed_prof=True, caps=True))
        s.add([rbox(x - .25, x + .25, YD + 10.38, YD + 11.0, z - .15, z + .15, 'M_paint_yellow', .03) for z in (a + .2, b - .2)]); s.small(stripes((x - side * .205, YD + 10.18, a + .1), (x - side * .205, YD + 10.18, a + 3), .24, (-side, 0, 0), 'hazard_short'), stripes((x - side * .205, YD + 10.18, b - 3), (x - side * .205, YD + 10.18, b - .1), .24, (-side, 0, 0), 'hazard_short'))
    for i in (1, 2, 3): relay(i)
    console()
    for r, z, x in (('G', 22, 0), ('H', 2, 0), ('J', -14, 0)): crossing(s, x - 1.6, x + 1.6, z); paint_big(r, x, z, .95)
    board(s, 'name_tower', (0, YD + 3.2, -L / 2 + .47), (0, 0, 1), .9); [board(s, n, (x, YD + 2.9, -L / 2 + .47), (0, 0, 1), .6) for n, x in (('time', -7.5), ('late', 7.5), ('company', -13.5), ('company', 13.5))]; [signboard(n, a, z) for n, a, z in (('danger_wagons', 1, 18.2), ('danger_wagons', -1, 5.8), ('overhead', 1, 7), ('overhead', -1, -13 + 1.4 - .2), ('overhead', -1, 25.6), ('danger_wagons', 1, -10.2), ('overhead', 1, -17), ('name_tower', 1, 29), ('trespass', -1, -26))]
    trough(s, -1, W, 26, 35); trough(s, 1, W, -33, -26.6)
    # The wide wall continues the narrow one of the shed: a return on both sides, seen from inside when you come through the door.
    for q in (-1, 1): a, b = sorted((q * 15, q * (W / 2 - .4))); wall(s, 'z', L / 2 - .4, -1, a, b)
    # Concrete raft under the signal tower and the console, with the tower's own drain marks.
    s.add([rbox(-5.2 + 2.6 * i + .01, -5.2 + 2.6 * (i + 1) - .01, YD - .15, YD + .03, z0 + .01, z1 - .01, 'M_y_concrete', .015, grid=.9) for i in range(4) for z0, z1 in ((-36, -32.6), (-32.6, -29.2), (-29.2, -25.8), (-25.8, -23.4))]); s.small(stripes((-5.2, YD + .031, -23.5), (5.2, YD + .031, -23.5), .22, (0, 1, 0), 'hazard'))
    floor(s, -W / 2 + .2, W / 2 - .2, -L / 2, L / 2); oil(26, (-17, 17, -20, 34), 8); stones(s, 560, (-19, 19, -37, 37), 4)

def relay(i):
    c = col(SEC, f'relay_{i}'); x0, x1, y0, y1, z0, z1 = ext(c); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; d = -1 if cx > 0 else 1; f = x0 if d < 0 else x1; X = lambda a, b: tuple(sorted((f - d * a, f - d * b))); w = 1.8; T = y1 - .16   # f: the face towards the road, X(a, b): from a to b metres in from it
    o = [rbox(x0, x1, y0 - .05, y0 + .2, z0, z1, 'M_y_concrete', .03), rbox(*X(w - .05, w), y0 + .2, T, z0 + .04, z1 - .04, 'M_y_armor', .01), rbox(*X(.02, w), T - .06, T, z0 + .02, z1 - .02, 'M_y_armor', .02), rbox(*X(-.0, w), T, y1 - .06, z0, z1, 'M_y_armor', .03, seg=2), *[rbox(*X(.04, w - .04), y0 + .2, T, *sorted((z, z + e * .05)), 'M_y_armor', .01, grid=.7) for z, e in ((z0 + .04, 1), (z1 - .04, -1))]]
    o += [rbox(*X(.0, .12), y0 + .2, T, *sorted((z, z + e * .14)), 'M_y_dark', .014) for z, e in ((z0 + .02, 1), (z1 - .02, -1))] + [rbox(*X(.0, .12), y0 + .2, y0 + .34, z0 + .16, z1 - .16, 'M_y_dark', .012), rbox(*X(.0, .12), T - .12, T, z0 + .16, z1 - .16, 'M_y_dark', .012)]
    # inside: racks of relays and glowing coils on a black back
    o += [rbox(*X(.75, .8), y0 + .2, T - .06, z0 + .1, z1 - .1, 'M_y_soot', 0)] + [rbox(*X(.32, .74), y - .02, y, z0 + .1, z1 - .1, 'M_y_iron', 0) for y in (y0 + .9, y0 + 1.45, y0 + 1.95)] + [hp.cyl(.09, .3, at=(f - d * .5, y + .17, z), mat='M_y_brass', verts=12, bevel=.01, seg=1) for y in (y0 + .9, y0 + 1.45) for z in (z0 + .3 + .4 * k for k in range(7))] + [hp.cyl(.05, .34, at=(f - d * .5, y + .19, z), mat='M_glow_violet', verts=8, bevel=0) for y in (y0 + .9, y0 + 1.45) for z in (z0 + .5 + .4 * k for k in range(6))] + [rbox(*X(.36, .7), y0 + .26, y0 + .8, z0 + .3 + .85 * k, z0 + 1.0 + .85 * k, 'M_y_grey', .02) for k in range(3)]
    for z in (cz - .8, cz, cz + .8): o += [hp.lathe([(.05, 0), *[p for k in range(5) for p in ((.12, .05 + k * .09), (.05, .09 + k * .09))], (.04, .5), (0, .5)], at=(cx, y1 - .06, z), mat='M_y_ceramic', verts=14), hp.tube([(cx, y1 + .42, z), (cx - d * .5, y1 + .62, z), (cx - d * .95, y1 + 1.0, z + .1)], .025, 'M_y_rubber', 6, fillet=.3)]
    o += [q for sd, z in ((1, z1 - .04), (-1, z0 + .04)) for q in louvre((cx, y0 + 1.5, z), 1.0, 1.0, (0, 0, sd), 8, 'M_y_dark', 'M_y_dark')]
    # Oil-filled pots at the foot, and the frame between the doors.
    root = s.node(f'relay_{i}', o, (cx, y0, cz), own=1); yb, yt = y0 + .36, T - .14; za, zb = z0 + .17, z1 - .17
    for k, (a, b, hinge) in enumerate(((za, cz - .008, za), (cz + .008, zb, zb))):   # two leaves; the upper half of each is a vent of its own
        v0, v1 = y0 + 1.42, yt - .1; p = [rbox(*X(-.03, .02), yb, v0 - .06, a, b, 'M_y_armor', .012), rbox(*X(-.03, .02), v0 - .06, yt, a, a + .1, 'M_y_armor', .01), rbox(*X(-.03, .02), v0 - .06, yt, b - .1, b, 'M_y_armor', .01), rbox(*X(-.03, .02), yt - .1, yt, a + .1, b - .1, 'M_y_armor', .01), hp.box((.07, .3, .06), at=(f + d * .05, y0 + 1.15, (b - .16) if hinge == a else (a + .16)), mat='M_y_yellow', bevel=.012, seg=1), *[hp.cyl(.03, .16, at=(f + d * .025, y, hinge), mat='M_y_iron', verts=8, bevel=0) for y in (yb + .2, y0 + 1.2, yt - .2)]]
        p.append(hp.decal('lbl_voltage', (f + d * .031, y0 + .95, (a + b) / 2), (d, 0, 0), height=.3, offset=.006)); dr = s.node(f'JOINT_relay_{i}_door_{"ab"[k]}', p, (f, y0 + 1, hinge), parent=root, side=float(d * (1 if k == 0 else -1)))
        n = 7; sl = [hp.box((.02, (v1 - v0) / n * 1.25, b - a - .22), at=(f - d * .01, v0 + (v1 - v0) * (j + .5) / n, (a + b) / 2), rot=(0, 0, d * 24), mat='M_y_dark', bevel=0) for j in range(n)] + [rbox(*X(-.02, .015), v0, v1, z - .02, z + .02, 'M_y_dark', .005) for z in (a + .13, b - .13)]; s.node(f'JOINT_relay_{i}_vent_{"ab"[k]}', sl, (f, v1, (a + b) / 2), parent=dr, side=float(d))
    board(s, f'relay_{i}', (cx, y1 + .22, z1 + .0), (0, 0, 1), .32) if False else None; s.small(sign(f'relay_{i}', (f + d * .012, T + .05, cz), (d, 0, 0), height=.2, offset=.014)); s.light((f + d * .12, y1 - .08, cz), 'red', name=f'relay_{i}', dir=(d, .2, 0), size=1.5); s.add(hp.cyl(.06, .06, at=(f + d * .03, y1 + .0, cz), axis='x', mat='M_glow_red', verts=12, bevel=.01, seg=1))
    s.tag(f'relay_{i}_core', (f - d * .5, y0 + 1.55, cz), (0, 90 if d < 0 else -90, 0)); s.oil.append((f + d * .6, cz, 1.8, .5))

def console():
    c = col(SEC, 'master_console'); x0, x1, y0, y1, z0, z1 = ext(c); cz = (z0 + z1) / 2; o = [hp.prism([(z0, YD), (z1, YD), (z1, YD + .72), (z1 - .1, YD + .8), (z0 + .26, y1 - .06), (z0, y1 - .06)], 2.16, plane='zy', mat='M_y_green', bevel=.02), rbox(x0, x1, YD, YD + .12, z0, z1, 'M_y_dark', .02), rbox(x0, x1, y1 - .07, y1, z0 - .0, z0 + .3, 'M_y_dark', .02)]
    a = math.atan2((y1 - .06) - (YD + .8), (z1 - .1) - (z0 + .26)); m = Vector((0, (y1 - .06 + YD + .8) / 2, (z1 - .1 + z0 + .26) / 2)); N = Vector((0, math.cos(a), math.sin(a))); U = Vector((0, math.sin(a), -math.cos(a)))
    for i, x in enumerate((-.9, -.7, -.5, .5, .7, .9)):   # the small levers of the yard's roads, and their lamps
        p = m + Vector((x, 0, 0)) - U * .1; o += [*rod(tuple(p), tuple(p + N * .26 + U * (.06 if i % 2 else -.06)), .014, 'M_y_bright', 8), hp.sphere(.032, at=tuple(p + N * .27 + U * (.06 if i % 2 else -.06)), mat=('M_y_red', 'M_y_white', 'M_y_blue')[i % 3], seg=12, rings=8), hp.box((.09, .012, .22), at=tuple(p), rot=(math.degrees(a), 0, 0), mat='M_y_iron', bevel=0)]; q = p + U * .24; o.append(hp.sphere(.022, at=tuple(q), mat='M_glow_red', seg=10, rings=6))
    o += [hp.box((.5, .03, .52), at=tuple(m), rot=(math.degrees(a), 0, 0), mat='M_y_iron', bevel=.008, seg=1), *[hp.prism([(cz + math.cos(t) * r, YD + .72 + math.sin(t) * r) for t, r in [(math.radians(35 + 11 * k), .62) for k in range(11)] + [(math.radians(145 - 11 * k), .54) for k in range(11)]], .03, at=(x, 0, 0), plane='zy', mat='M_y_brass', bevel=.004, seg=1) for x in (-.13, .13)]]
    s.add(o); board(s, 'master', (0, YD + .45, z1 - .03), (0, 0, 1), .3); s.small(sign('main_line', (.36, YD + 1.03, cz + .2), tuple(N), tuple(U), height=.13, offset=.012), sign('sand_drag', (-.36, YD + 1.03, cz + .2), tuple(N), tuple(U), height=.13, offset=.012))
    P = (0, YD + .72, cz); lv = [hp.box((.08, .95, .05), at=(0, P[1] + .48, cz), mat='M_y_lever', bevel=.012, seg=2, taper=(.7, .8)), hp.cyl(.035, .36, at=(0, P[1] + 1.05, cz), mat='M_y_bright', verts=14, bevel=.015), hp.sphere(.06, at=(0, P[1] + 1.27, cz), mat='M_y_lever', seg=16, rings=10), hp.tube([(0, P[1] + .82, cz + .05), (0, P[1] + .92, cz + .1), (0, P[1] + 1.2, cz + .1)], .013, 'M_y_bright', 7, fillet=.04), hp.cyl(.09, .2, at=P, axis='x', mat='M_y_iron', verts=16, bevel=.012)]
    s.node('JOINT_master', lv, P); s.light((0, y1 + .06, z0 + .1), 'amber', name='master', size=1.6); s.add(hp.sphere(.05, at=(0, y1 + .02, z0 + .12), mat='M_glow_amber', seg=12, rings=8)); [s.add(hp.tube([(x, YD + .2, z0 - .02), (x, YD + .06, z0 - .3), (x, YD + .06, -27)], .035, 'M_y_rubber', 7, fillet=.12)) for x in (-.7, -.5, .55)]

shell(s, SEC); {'throat': throat, 'sorting': sorting, 'depot': depot, 'tower': tower}[SEC](); plain(s, SEC)
s.export(f'convoy/yard_{SEC}.glb', samples=6 if FAST else 20, distance=2.4)
