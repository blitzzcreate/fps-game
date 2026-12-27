"""The four loose wagons of the yard.  run.sh tools/blender/yard/wagons.py [box tank hopper flat]
Short two-axle stock, 6.4 m over the buffers, 3 m wide, -Z forward, y = 0 at the ballast; rail tops at 0.14.
Nodes: BODY (sprung: pivot over the axles), AXLE_f, AXLE_r (roll about X), DOOR_l, DOOR_r (box: slide along +Z), WHOLE and BURST (tank)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'convoy'))
import kit, hp_lib as hp, math, random
from kit import *
RAIL, WR, AX, PIV = .14, .46, 2.05, (0, 1.1, 0)

def wheelset(name, z):
    y = RAIL + WR; o = [hp.cyl(.075, 1.7, at=(0, y, z), axis='x', mat='M_steel_dark', verts=12, bevel=0)]
    prof = [(.0, .05), (.13, .05), (.15, .03), (.36, .018), (.39, .06), (.455, .062), (.462, .055), (.468, -.045), (.5, -.055), (.5, -.082), (.39, -.082), (.36, -.03), (.13, -.06), (0, -.06)]
    for s in (-1, 1):
        w = hp.lathe([(r, h) for r, h in prof], axis='x', mat='M_steel', verts=28, edge_angle=30); hp.move(w, at=(s * .77, y, z), rot=(0, 0 if s > 0 else 180, 0)); o.append(w)
        for i in range(4): a = math.pi / 2 * i + .4; o.append(hp.cyl(.055, .05, at=(s * .775, y + .25 * math.cos(a), z + .25 * math.sin(a)), axis='x', mat='M_dark', verts=8, bevel=0))
    return hp.group(name, o, pivot=(0, y, z))

def chassis(frame='M_paint_dark'):
    o = []; y0, y1 = .93, 1.19
    for s in (-1, 1):
        o += [rbox(s * .98 - .03, s * .98 + .03, y0, y1, -2.8, 2.8, frame, bevel=.006), *[rbox(min(s * .98, s * 1.08), max(s * .98, s * 1.08), y, y + .03, -2.8, 2.8, frame, bevel=.004) for y in (y0, y1 - .03)]]
        for z in (-AX, AX):
            y = RAIL + WR   # horn plate, axle box, leaf spring
            o += [hp.prism([(z - .34, y0 + .02), (z + .34, y0 + .02), (z + .2, y - .06), (z + .1, y - .06), (z + .1, y + .2), (z - .1, y + .2), (z - .1, y - .06), (z - .2, y - .06)], .03, at=(s * 1.02, 0, 0), plane='zy', mat=frame, bevel=.004), rbox(s * 1.09 - .1, s * 1.09 + .1, y - .1, y + .13, z - .095, z + .095, 'M_steel_dark', bevel=.02), hp.cyl(.075, .05, at=(s * 1.21, y, z), axis='x', mat='M_steel_dark', verts=12, bevel=.01), *bolt_ring((s * 1.235, y, z), .05, 4, .012, .01, (s, 0, 0))]
            for i in range(5): L = .62 - i * .1; o.append(rbox(s * 1.09 - .045, s * 1.09 + .045, y + .13 + i * .022, y + .15 + i * .022, z - L, z + L, 'M_steel_dark', bevel=.003))
            o += [rod((s * 1.09, y + .15, z + k * .6), (s * 1.06, y0 + .06, z + k * .66), .022, 'M_steel', 8) for k in (-1, 1)]
            o += [rbox(s * .77 - .05, s * .77 + .05, y - .17, y + .17, z + k * .5 - .035, z + k * .5 + .035, 'M_rust', bevel=.012) for k in (-1, 1)]
        o += [rod((s * 1.13, .62, -.75), (s * 1.13, .72, .95), .022, 'M_paint_yellow', 8), rbox(s * 1.13 - .015, s * 1.13 + .015, .35, .93, .5, .56, frame, bevel=.003), *stripes((s * 1.085, 1.06, -1.0), (s * 1.085, 1.06, 1.0), .13, (s, 0, 0), 'hazard_thin' if False else 'hazard')]
        o.append(hp.decal('serial_1', (s * 1.085, 1.06, -2.45), (s, 0, 0), height=.09))
    for z in (-2.82, 2.82):
        k = 1 if z > 0 else -1; o += [rbox(-1.38, 1.38, .88, 1.22, z - .05, z + .05, frame, bevel=.01), *stripes((-1.3 * k, 1.05, z + k * .05), (1.3 * k, 1.05, z + k * .05), .26, (0, 0, k), 'hazard')]
        for s in (-1, 1): o += [hp.cyl(.13, .16, at=(s * .87, 1.05, z + k * .13), axis='z', mat='M_steel_dark', verts=14, bevel=.01), hp.cyl(.075, .16, at=(s * .87, 1.05, z + k * .26), axis='z', mat='M_steel_clean', verts=12, bevel=0), hp.cyl(.24, .045, at=(s * .87, 1.05, z + k * .355), axis='z', mat='M_steel', verts=20, bevel=.014)]
        o += [rbox(-.05, .05, .99, 1.09, min(z, z + k * .26), max(z, z + k * .26), 'M_steel_dark', bevel=.01), *[hp.torus(.055, .018, at=(0, .95 - i * .095, z + k * .25), axis='z' if i % 2 else 'x', mat='M_steel_dark', seg=10, sides=6) for i in range(4)], rod((.45, 1.0, z + k * .06), (.45, .62, z + k * .2), .03, 'M_rubber', 8), rbox(.42, .48, .5, .64, z + k * .17, z + k * .23, 'M_steel_dark', bevel=.005)]
        o += [rbox(k * 1.2 - .1, k * 1.2 + .1, .36, .4, z - .08, z + .12, 'M_tread', bevel=.004), *[rod((k * 1.2 + e * .09, .38, z), (k * 1.2 + e * .09, .9, z), .014, 'M_paint_yellow', 6) for e in (-1, 1)]]
    for z in (-1.0, 1.0): o.append(rbox(-.96, .96, .95, 1.15, z - .04, z + .04, frame, bevel=.005))
    o += [hp.cyl(.16, .8, at=(-.4, .78, .1), axis='z', mat='M_paint_dark', verts=14, bevel=.02), rod((-.4, .78, -.3), (0, .7, -1.5), .025, 'M_steel', 8)]
    return o

def floor(mat='M_box_oxide'): return [rbox(-1.42, 1.42, 1.2, 1.28, -2.86, 2.86, mat, bevel=.01)]

def box():
    P, F = 'M_box_oxide', 'M_paint_dark'; o = [rbox(-1.42, 1.42, 1.2, 1.28, -2.86, 2.86, 'M_walkway', bevel=.01)]; y0, y1, x, D = 1.24, 3.02, 1.4, .78
    def wall(s, z0, z1):
        n = 11; h = (y1 - y0) / n; out = [rbox(s * x - .03, s * x + .03, y0 + i * h + .004, y0 + (i + 1) * h - .004, z0, z1, P, bevel=.008, grid=1.2) for i in range(n)]
        return out
    for s in (-1, 1):
        o += wall(s, -2.84, -D) + wall(s, D, 2.84)
        for z in (-2.82, -1.85, -.84, .84, 1.85, 2.82): o += [rbox(min(s * (x + .02), s * (x + .1)), max(s * (x + .02), s * (x + .1)), y0 - .04, y1 + .04, z - .035, z + .035, F, bevel=.006), *rivets((s * (x + .1), y0 + .1, z), (s * (x + .1), y1 - .1, z), .24, (s, 0, 0), .012, F)]
        for za, zb in ((-2.78, -1.88), (1.88, 2.78)): o.append(hp.strut((s * (x + .055), y0 + .08, za if s * za < 0 else zb), (s * (x + .055), y1 - .08, zb if s * za < 0 else za), .06, .03, F))
        o += [rbox(min(s * (x + .03), s * (x + .1)), max(s * (x + .03), s * (x + .1)), y, y + .05, -.9, 2.6, 'M_steel', bevel=.004) for y in (y1 - .02, y0 - .03)]
        o += [hp.decal('haulage', (s * (x + .034), 2.55, -1.36 * s if False else -1.36), (s, 0, 0), height=.2, width=.86), hp.decal('serial_2', (s * (x + .034), 1.55, 2.3), (s, 0, 0), height=.13), hp.decal('max_load', (s * (x + .034), 1.55, -1.36), (s, 0, 0), height=.17), stain('leak_rust_1', (s * (x + .036), 2.4, 1.3), (s, 0, 0), (.5, .9)), stain('leak_rust_2', (s * (x + .036), 2.3, -2.3), (s, 0, 0), (.4, .9))]
    for k in (-1, 1):
        n = 11; h = (y1 - y0) / n; o += [rbox(-1.38, 1.38, y0 + i * h + .004, y0 + (i + 1) * h - .004, k * 2.84 - .03, k * 2.84 + .03, P, bevel=.008) for i in range(n)]
        o += [rbox(e * .5 - .04, e * .5 + .04, y0, y1 + .1, min(k * 2.86, k * 2.93), max(k * 2.86, k * 2.93), F, bevel=.006) for e in (-1, 1)] + [hp.prism([(-1.4, y1 - .01), (1.4, y1 - .01), (.95, y1 + .19), (0, y1 + .28), (-.95, y1 + .19)], .05, at=(0, 0, k * 2.84), mat=P, bevel=.004), hp.decal('num_04' if k > 0 else 'num_06', (.0, 2.35, k * 2.872), (0, 0, k), height=.52)]
    prof = [(-1.52, y1 - .02), (-1.4, y1 + .06), (-.95, y1 + .21), (0, y1 + .3), (.95, y1 + .21), (1.4, y1 + .06), (1.52, y1 - .02)]
    o.append(sweep([(0, 0, 2.98), (0, 0, 1.5), (0, 0, 0), (0, 0, -1.5), (0, 0, -2.98)], prof[::-1] + [(a * .985, b - .035) for a, b in prof], 'M_box_sand', closed_prof=True, caps=True, sharp=20)); o += [sweep([(a, b, z) for a, b in [(p[0], p[1] + .005) for p in prof]], [(-.03, 0), (-.03, .03), (.03, .03), (.03, 0)], 'M_box_sand') for z in (-2, -1, 0, 1, 2)]
    o += [hp.cyl(.11, .1, at=(0, y1 + .34, z), mat='M_galv', verts=12, bevel=.01) for z in (-1.5, 1.5)]
    body = hp.group('BODY', o, pivot=PIV); rests = []
    for s, nm in ((-1, 'DOOR_l'), (1, 'DOOR_r')):
        X = x + .085; d = [rbox(s * X - .025, s * X + .025, y0 + .02 + i * .295, y0 + .02 + (i + 1) * .295 - .006, -.84, .84, 'M_box_orange', bevel=.008) for i in range(6)]
        d += [rbox(min(s * (X + .02), s * (X + .055)), max(s * (X + .02), s * (X + .055)), y0, y1, z - .04, z + .04, F, bevel=.005) for z in (-.81, .81)] + [rbox(min(s * (X + .02), s * (X + .055)), max(s * (X + .02), s * (X + .055)), y, y + .08, -.8, .8, F, bevel=.005) for y in (y0, 2.05, y1 - .08)]
        d += [hp.strut((s * (X + .038), y0 + .08, -.76), (s * (X + .038), 2.06, .76), .06, .025, F), hp.tube([(s * (X + .05), 1.75, -.6), (s * (X + .12), 1.78, -.6), (s * (X + .12), 2.0, -.6), (s * (X + .05), 2.03, -.6)], .014, 'M_steel', 8), *[hp.cyl(.07, .05, at=(s * (X + .03), y1 + .06, z), axis='x', mat='M_steel_dark', verts=12, bevel=.006) for z in (-.6, .6)], hp.decal('keep_clear', (s * (X + .028), 2.45, 0), (s, 0, 0), height=.2)]
        rests.append(hp.group(nm, d, pivot=(s * X, 2.1, 0), parent=body))
    return [body, *rests]

def tank():
    Y, r, L = 2.22, 1.02, 5.3; W = 'M_box_white'
    end = [(.0, L / 2 + .02), (.35, L / 2 - .01), (.7, L / 2 - .1), (.93, L / 2 - .24), (r, L / 2 - .42)]; prof = [(a, -b) for a, b in end] + [(r, z) for z in (-1.7, -1.05, 0, 1.05, 1.7)] + end[::-1]
    shell = [hp.lathe(prof, at=(0, Y, 0), axis='z', mat=W, verts=40), hp.lathe([(r + .006, -.52), (r + .008, -.5), (r + .008, .5), (r + .006, .52)], at=(0, Y, 0), axis='z', mat='M_paint_red', verts=40)]
    for z in (-1.75, -.85, .85, 1.75): shell.append(hp.lathe([(r, z - .045), (r + .022, z - .04), (r + .022, z + .04), (r, z + .045)], at=(0, Y, 0), axis='z', mat='M_steel_dark', verts=40))
    shell += [hp.lathe([(.36, .92), (.36, 1.08), (.33, 1.12), (0, 1.14)], at=(0, Y, 0), mat=W, verts=24), *bolt_ring((0, Y + 1.12, 0), .3, 8), hp.tube([(-.3, Y + 1.13, 0), (0, Y + 1.19, 0), (.3, Y + 1.13, 0)], .02, 'M_steel', 8), hp.cyl(.05, .16, at=(.3, Y + 1.03, .8), mat='M_brass', verts=10), hp.cyl(.05, .16, at=(-.3, Y + 1.03, -.8), mat='M_brass', verts=10)]
    for s in (-1, 1):
        shell += [decal_path('hazmat', [(s * (r + .012) * math.cos(a), Y + (r + .012) * math.sin(a), 0) for a in (0,)] * 1, .1) if False else hp.decal('hazmat', (s * (r + .02), Y + .0, 0), (s, 0, 0), height=.62, offset=.012), hp.decal('explosive', (s * (r + .004), Y, -1.3), (s, 0, 0), height=.2, offset=.012), hp.decal('fuel', (s * (r + .004), Y, 1.3), (s, 0, 0), height=.22, offset=.012), stain('leak_oil_1', (s * (r * .93 + .01), Y - .37, .72), (s * .93, -.37, 0), (.4, .7), offset=.03)]
    # walkway along the top, and a ladder at one end
    shell += [rbox(.42, .78, Y + .93, Y + .955, -2.0, 2.0, 'M_walkway', bevel=.004), *[hp.strut((.6, Y + .94, z), (.6, Y + .8, z), .3, .03, 'M_steel_dark') for z in (-1.6, 0, 1.6)], *hp.ladder((.72, 1.2, 2.6), (.72, Y + .75, 2.62), .36, .018)]
    base = [*[rbox(-1.0, 1.0, 1.2, 1.32, z - .11, z + .11, 'M_paint_dark', bevel=.01) for z in (-1.75, 1.75)], *[hp.prism([(-.95, 1.3), (.95, 1.3), (.9, 1.72), (.55, 1.42), (0, 1.26), (-.55, 1.42), (-.9, 1.72)], .16, at=(0, 0, z), mat='M_paint_dark', bevel=.008) for z in (-1.75, 1.75)], rbox(-1.42, -.98, 1.2, 1.25, -2.8, 2.8, 'M_walkway', bevel=.006), rbox(.98, 1.42, 1.2, 1.25, -2.8, 2.8, 'M_walkway', bevel=.006), rbox(-.98, .98, 1.2, 1.24, -2.8, 2.8, 'M_paint_dark', bevel=.006), *hp.railing((1.4, 1.25, -2.75), (1.4, 1.25, 2.75), h=.62, post=1.8, r=.018, toe=False), *hp.railing((-1.4, 1.25, -2.75), (-1.4, 1.25, 2.75), h=.62, post=1.8, r=.018, toe=False), hp.tube([(-.2, 1.3, .3), (-.2, 1.15, .3), (-1.2, 1.1, .3)], .05, 'M_steel', 10, fillet=.08), hp.cyl(.09, .03, at=(-1.28, 1.1, .3), axis='x', mat='M_paint_red', verts=12)]
    body = hp.group('BODY', base, pivot=PIV); whole = hp.group('WHOLE', shell, pivot=(0, Y, 0), parent=body)
    # Torn open along the top: a trough with petals bent outwards.
    rr = random.Random(5); vs, fs, w = [], [], []; NZ, NA = 22, 15
    for i in range(NZ + 1):
        z = -L / 2 + .25 + (L - .5) * i / NZ; mid = 1 - abs(i / NZ - .5) * 2; tear = [rr.uniform(-.13, .13) for _ in (0, 1)]
        for j in range(NA + 1):
            u = j / NA * 2 - 1; span = math.radians(118 + 26 * mid); a = u * span; out = max(0, abs(u) - .55) / .45; q = 0 if j < NA / 2 else 1; R = r * (1 + (.55 * mid + tear[q]) * out ** 1.6); vs.append((R * math.sin(a), Y - R * math.cos(a) * (1 - .12 * out) + rr.uniform(-.02, .02), z + rr.uniform(-.03, .03)))
    for i in range(NZ):
        for j in range(NA):
            if (j in (0, NA - 1) and rr.random() < .45): continue
            a, b = i * (NA + 1) + j, (i + 1) * (NA + 1) + j; fs.append((a, a + 1, b + 1, b)); w.append(1 if j in (0, 1, NA - 1, NA - 2) else .25)
    outer = mesh(vs, fs, 'M_rust', w, sharp=50); inner = mesh([(x * .975, Y + (y - Y) * .975, z) for x, y, z in vs], [f[::-1] for f in fs], 'M_dark', sharp=50); caps = []
    for k in (-1, 1): c = hp.lathe([(0, .3), (.5, .22), (.9, .06), (r, -.12), (r * .97, -.12), (.88, .03), (0, .27)], axis='z', mat='M_rust', verts=28); hp.move(c, rot=(0, 180 if k < 0 else 0, 0)); hp.move(c, at=(k * .05, Y - .08, k * (L / 2 - .2)), rot=(k * 9, 0, 6)); caps.append(c)
    hp.group('BURST', [outer, inner, *caps, hp.tube([(.2, 1.4, -.9), (.9, 2.0, -.4), (1.35, 2.9, .3)], .05, 'M_rust', 8, fillet=.3), stain('scorch', (0, 1.255, 0), (0, 1, 0), (2.6, 4.6))], pivot=(0, Y, 0), parent=body)
    return [body]

def hopper():
    G, F = 'M_box_green', 'M_paint_dark'; o = []; X0, X1, Z0, Z1, y0, y1, ym = .62, 1.42, 1.5, 2.84, 1.02, 2.95, 1.95
    def shell(k, m, flip):
        lv = [(X0 * k, Z0 * k, y0), (X1 * k, Z1 * k, ym), (X1 * k, Z1 * k, y1)]; vs, fs = [], []; n = 6
        for x, z, y in lv:
            c = [(-x, z), (x, z), (x, -z), (-x, -z)]
            for a, b in zip(c, c[1:] + c[:1]): vs += [(a[0] + (b[0] - a[0]) * i / n, y, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
        N = 4 * n
        for l in range(2):
            for i in range(N): j = (i + 1) % N; f = (l * N + i, l * N + j, (l + 1) * N + j, (l + 1) * N + i); fs.append(f[::-1] if flip else f)
        return mesh(vs, fs, m, sharp=25)
    o += [shell(1, G, False), shell(.97, 'M_rust', True)]
    for s in (-1, 1):
        o += [rbox(min(s * X1, s * (X1 - .1)) - .02, max(s * X1, s * (X1 - .1)) + .02, y1 - .05, y1 + .06, -2.88, 2.88, G, bevel=.015), rbox(-1.44, 1.44, y1 - .05, y1 + .06, s * 2.8 - .06, s * 2.8 + .06, G, bevel=.015)]
        for z in (-2.3, -1.4, -.47, .47, 1.4, 2.3): o += [rbox(min(s * X1, s * (X1 + .07)), max(s * X1, s * (X1 + .07)), ym - .02, y1, z - .04, z + .04, G, bevel=.006), hp.strut((s * (X1 + .02), ym, z), (s * (X0 + .1), y0 + .08, z * Z0 / Z1), .08, .07, G), *rivets((s * (X1 + .07), ym + .08, z), (s * (X1 + .07), y1 - .1, z), .2, (s, 0, 0), .012, G)]
        for x in (-.7, 0, .7): o.append(rbox(x - .04, x + .04, ym - .02, y1, min(s * Z1, s * (Z1 + .05)), max(s * Z1, s * (Z1 + .05)), G, bevel=.006))
        o += [hp.decal('brine', (s * (X1 + .003), 2.45, -.95), (s, 0, 0), height=.26), hp.decal('num_07', (s * (X1 + .003), 2.45, .93), (s, 0, 0), height=.46), hp.decal('serial_3', (s * (X1 + .003), 2.15, 1.85), (s, 0, 0), height=.1), stain('leak_salt_1', (s * (X1 + .005), 2.5, -1.85), (s, 0, 0), (.5, .85)), stain('leak_rust_1', (s * (X1 + .005), 2.5, 0), (s, 0, 0), (.4, .85))]
        o += [hp.strut((s * 1.15, 1.2, k * 2.7), (s * 1.15, ym + .1, k * 2.75), .1, .1, F) for k in (-1, 1)] + [hp.torus(.2, .018, at=(s * 1.3, 1.45, .0), axis='x', mat='M_paint_yellow', seg=20, sides=8), rod((s * .7, 1.45, 0), (s * 1.3, 1.45, 0), .025, 'M_steel', 8)]
    rr = random.Random(9); nx, nz = 12, 22; vs, fs = [], []
    for j in range(nz + 1):
        for i in range(nx + 1): u, v = i / nx * 2 - 1, j / nz * 2 - 1; vs.append((u * 1.34, 2.72 + .48 * (1 - abs(u) ** 2) * (1 - .55 * abs(math.sin(v * math.pi)) ** 1.5) * (1 - v ** 6) + rr.uniform(-.03, .03), v * 2.74))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + nx + 1, a + nx + 2, a + 1))
    o.append(mesh(vs, fs, 'M_salt', sharp=60)); o += [rbox(-1.05, 1.05, 1.18, 1.24, k * 2.5 - .3, k * 2.5 + .3, 'M_walkway', bevel=.006) for k in (-1, 1)]
    return [hp.group('BODY', o, pivot=PIV)]

def flat():
    o = []; n = 17; w = 5.72 / n
    o += [rbox(-1.42, 1.42, 1.2, 1.285 + R.uniform(-.006, .006), -2.86 + i * w + .006, -2.86 + (i + 1) * w - .006, 'M_box_sand', bevel=.01) for i in range(n)]
    for s in (-1, 1):
        o += [rbox(min(s * 1.42, s * 1.48), max(s * 1.42, s * 1.48), 1.1, 1.3, -2.86, 2.86, 'M_paint_dark', bevel=.008)]
        for z in (-2.4, -.85, .85, 2.4): o += [rbox(s * 1.4 - .045, s * 1.4 + .045, 1.1, 3.0, z - .045, z + .045, 'M_paint_orange', bevel=.01), rbox(s * 1.45 - .06, s * 1.45 + .06, 1.05, 1.32, z - .09, z + .09, 'M_steel_dark', bevel=.01)]
    r = .315; pitch = .64; rows = [(1.31 + r + i * pitch * .87, 4 if i % 2 == 0 else 3) for i in range(3)]; rr = random.Random(2)   # pipes, nested
    for i, (y, k) in enumerate(rows):
        for j in range(k):
            x = (j - (k - 1) / 2) * pitch; dz = rr.uniform(-.1, .1); L = 5.3; p = [(r * .82, -L / 2), (r, -L / 2 + .002), (r, -L / 2 + .3), (r, 0), (r, L / 2 - .3), (r, L / 2 - .002), (r * .82, L / 2)]
            o += [hp.lathe(p, at=(x, y, dz), axis='z', mat='M_galv' if (i + j) % 3 else 'M_box_oxide', verts=20), *[hp.lathe([(r * .82, 0), (r * .8, -.7 * e)][::(1 if e > 0 else -1)], at=(x, y, dz + e * L / 2), axis='z', mat='M_dark', verts=16) for e in (-1, 1)], *[hp.cyl(r * .8, .01, at=(x, y, dz + e * (L / 2 - .5)), axis='z', mat='M_dark', verts=16, bevel=0) for e in (-1, 1)]]
    top = rows[2][0] + r
    for z in (-1.6, 0, 1.6): o += [hp.tube([(-1.42, 1.25, z), (-1.32, 1.9, z), (-1.27, rows[2][0], z), (-1.1, top + .0, z), (0, top + .03, z), (1.1, top + .0, z), (1.27, rows[2][0], z), (1.32, 1.9, z), (1.42, 1.25, z)], .022, 'M_steel_dark', 6), rbox(1.36, 1.46, 1.6, 1.85, z - .05, z + .05, 'M_paint_yellow', bevel=.01)]
    for k in (-1, 1): o += [rbox(-1.4, 1.4, 1.28, 1.75, k * 2.82 - .03, k * 2.82 + .03, 'M_paint_orange', bevel=.008), hp.decal('max_load', (0, 1.52, k * 2.853), (0, 0, k), height=.24)]
    return [hp.group('BODY', o, pivot=PIV)]

for kind in [a for a in sys.argv[1:] if not a.startswith('-')] or ['box', 'tank', 'hopper', 'flat']:
    hp.reset(); hp.group('FRAME', chassis()); wheelset('AXLE_f', -AX); wheelset('AXLE_r', AX); dict(box=box, tank=tank, hopper=hopper, flat=flat)[kind]()
    if hasattr(kit, 'refine') and '--fast' not in sys.argv: kit.refine([o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name in ('FRAME', 'BODY')], .8)
    hid = bpy.data.objects.get('BURST')
    if hid: hid.location.x += 12; bpy.context.view_layer.update()
    hp.finish(samples=12 if '--fast' in sys.argv else 32, distance=1.2, ground=0)
    if hid: hid.location.x -= 12; bpy.context.view_layer.update()
    hp.export(f'yard/wagon_{kind}.glb')
