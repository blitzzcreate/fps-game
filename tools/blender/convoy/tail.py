"""Cargo tail topside: container stacks, the fallen gantry girder, the torn-open deck.  run.sh tools/blender/convoy/tail.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, hp_lib as hp, math
from kit import *
hp.reset(); s = Set(); C = 'tail'; put = lambda r: (s.add(r[0]), s.small(r[1]))
def base(name): x0, x1, y0, y1, z0, z1 = ext(col(C, name)); return ((x0 + x1) / 2, y0, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)

# ── deck
MIX = (('M_tread', 6), ('M_paint_grey', 2.6), ('M_steel', .8))
deck(s, -7, 7, -3, 23, mats=MIX, seed=21); deck(s, -7, 7, -23, -6.6, mats=MIX, seed=22); deck(s, 5.6, 7, -6.6, -3, colw=1.4, row=1.8, mats=(('M_walkway', 1),), seed=2)
for sx in (-1, 1): fascia(s, sx * 7, -23, 23, sx) if sx > 0 else [fascia(s, -7, a, b, -1) for a, b in ((-23, -6.6), (-3, 23))]
end_edge(s, 23, -7, 7, 1); end_edge(s, -23, -7, 7, -1); rails(s, C)
# Working lanes, arrows and warnings painted on the plates.
for x in (-3.62, -1.3, 1.3, 3.62): s.small(paint_line((x, D, 14.6), (x, D, 8.1)))
for x in (-2.46, 2.46): s.small([hp.decal('arrow', (x, D, z), (0, 1, 0), (-1, 0, 0), height=.95, offset=.006) for z in (12.9, 10.6)]); s.small(hp.decal('keep_clear', (x, D, 15.5), (0, 1, 0), (0, 0, -1), height=.3, offset=.006))
for x in (-6.35, 6.35): s.small(paint_line((x, D, 22.4), (x, D, -2.8), .07, 'M_paint_white'), paint_line((x, D, -6.8), (x, D, -22.4), .07, 'M_paint_white')) if x < 0 else s.small(paint_line((x, D, 22.4), (x, D, -22.4), .07, 'M_paint_white'))
s.small(hp.decal('num_05', (0, D, 17.6), (0, 1, 0), (0, 0, -1), height=1.5, offset=.006), hp.decal('bay_a', (0, D, 4.6), (0, 1, 0), (0, 0, -1), height=.5, offset=.006), hp.decal('bay_b', (0, D, -8.3), (0, 1, 0), (0, 0, -1), height=.5, offset=.006))
for x, z, w in ((2.6, 19.2, 0), (-1.8, 17.2, 90), (2.9, 4.4, 0), (-.2, -13.9, 0), (1.9, -19.0, 90)): s.small(hatch(x, z, yaw=w))
for x, z in ((6.2, 15.6), (-6.2, 6.0), (6.2, -1.8), (-6.2, -8.4), (6.2, -17.6), (.4, 16.0), (0, -2.0)): s.small(drain(x, z))
deck_wear(s, [(-6.6, 6.6, 14.4, 22.4), (-6.6, 6.6, -2.6, 6.6), (-6.6, 6.6, -22.4, -7)], n=30, seed=4)
s.small(stain('scorch', (1.5, D + .003, 7.3), (0, 1, 0), 2.6, 20), stain('scorch', (-3.4, D + .003, 6.4), (0, 1, 0), 2.2, 80), stain('scorch', (-1, D + .004, -2.4), (0, 1, 0), 2.4, 10), stain('scorch', (2.6, D + .004, -7.3), (0, 1, 0), 2.6, 140), stain('scorch', (-4.4, D + .004, -7.6), (0, 1, 0), 2.0, 40))
for x0, x1, z0, z1 in ((6.45, 6.74, 14.4, 20.6), (6.45, 6.74, -2.6, 2.8), (-6.74, -6.45, 14.4, 21.3), (-6.74, -6.45, -2.6, 6.6), (6.45, 6.74, -21.4, -16.6), (-6.74, -6.45, -20.8, -16.6)): s.add(cable_tray(((x0 + x1) / 2, D + .06, z0), ((x0 + x1) / 2, D + .06, z1), .26, 4))

# ── containers
for n, m, name, tag, num, door in (('cont_1', 'M_box_oxide', 'meridian', 1, 'num_02', 1), ('cont_2', 'M_box_blue', 'haulage', 2, None, 1), ('cont_2_top', 'M_box_sand', 'meridian', 3, 'num_07', 1), ('cont_3', 'M_box_green', 'meridian', 2, 'num_04', 1), ('cont_4', 'M_box_orange', 'meridian', 1, 'num_06', 1), ('cont_5', 'M_box_blue', 'meridian', 3, 'num_03', -1), ('cont_6', 'M_box_white', 'haulage', 2, None, 1)):
    at, _ = base(n); put(container(at, m, door, name=name, tag=tag, number=num, roof=n not in ('cont_2', 'cont_4'))); s.small(twistlocks(at) if n.endswith('top') or n == 'cont_5' else [])
for x, z, sg in ((0, 14.03, 1), (-5.1, -9.97, 1), (-5.1, -16.03, -1)):   # cross lashings on the stacked bays
    for a, b in ((-1, 1), (1, -1)): s.small(lashing((x + a * 1.12, D + .08, z + sg * .16), (x + b * 1.1, D + 2.66, z + sg * .05)))
    s.small([hp.box((.16, .05, .16), at=(x + a * 1.12, D + .03, z + sg * .16), mat='M_steel_dark', bevel=.01, seg=1) for a in (-1, 1)])
def tarp(x0, x1, z0, z1, y, drape, mat='M_fabric'):   # tarpaulin over a container roof, hanging down one side with folds
    n, m = 16, 7; vs, fs = [], []
    for j in range(n + 1):
        z = z0 + (z1 - z0) * j / n; f = math.sin(j * 1.9) * .05 + R.uniform(-.02, .02)
        for i in range(m + 1):
            t = i / m
            if t < .45: vs.append((x0 + (x1 - x0) * t / .45, y + .03 + abs(f) * .5 * math.sin(t / .45 * 3), z))
            else: k = (t - .45) / .55; vs.append((x1 + math.copysign(.018 + (f + .07) * .3 * min(1, k * 1.6), x1 - x0), y + .02 - drape * k * (1 + .12 * math.sin(j * .8)), z + math.sin(k * 3 + j) * .03))
    for j in range(n):
        for i in range(m): a = j * (m + 1) + i; fs.append((a, a + m + 1, a + m + 2, a + 1))
    return mesh(vs, fs, mat, sharp=80, fix=True)
s.add(tarp(5.9, 3.68, 8.4, 13.2, D + 2.6, 1.5)); s.add(tarp(-4.2, -6.32, -15.4, -12.6, D + 5.2, 1.9))
for z in (8.9, 10.8, 12.7): s.small(hp.tube([(3.62, D + 1.12, z), (3.6, D + 2.6, z), (4.4, D + 2.67, z), (6.1, D + 2.66, z), (6.16, D + 1.9, z)], .011, 'M_paint_orange', 5))

# ── the fallen girder: 1.05 m of clearance, painted so nobody misses it
(gx, gy, gz), (gw, gh, gd) = base('slide_beam_1'); z0, z1 = gz - gd / 2, gz + gd / 2; top = gy + gh; A, B = -8.6, 7.9
s.add(rbox(A, B, gy + .07, top - .07, z0 + .05, z1 - .05, 'M_paint_yellow', 0, grid=.7), rbox(A, B, gy, gy + .08, z0, z1, 'M_paint_yellow', .014, seg=2, grid=1), rbox(A, B, top - .08, top, z0, z1, 'M_paint_yellow', .014, seg=2, grid=1)); n = 13
for i in range(n + 1):
    x = A + .06 + (B - A - .12) * i / n
    for sz in (-1, 1): s.add(rbox(x - .02, x + .02, gy + .08, top - .08, *sorted((gz + sz * gd / 2 - sz * .01, gz + sz * (gd / 2 - .05))), 'M_paint_yellow', .004)); s.small(rivets((x + .1, gy + .12, gz + sz * (gd / 2 - .05)), (x + .1, top - .12, gz + sz * (gd / 2 - .05)), .3, (0, 0, sz), .018, 'M_paint_yellow'))
for sz in (-1, 1): a, b = (-6.9, 6.9) if sz > 0 else (6.9, -6.9); s.small(stripes((a, gy + .215, gz + sz * (gd / 2 - .048)), (b, gy + .215, gz + sz * (gd / 2 - .048)), .25, (0, 0, sz), 'hazard')); s.small(stripes((a, gy + .04, gz + sz * gd / 2), (b, gy + .04, gz + sz * gd / 2), .07, (0, 0, sz), 'hazard_thin'))
s.small(hp.decal('max_load', (-3.0, gy + 1.05, z1 - .05), (0, 0, 1), height=.42, offset=.006), hp.decal('meridian', (3.1, gy + 1.05, z1 - .05), (0, 0, 1), height=.55, offset=.006), hp.decal('scorch', (.4, gy + .9, z1 - .05), (0, 0, 1), height=1.2, offset=.007), hp.decal('max_load', (2.6, gy + 1.05, z0 + .05), (0, 0, -1), height=.42, offset=.006))
s.add(hp.tube([(A, top + .06, gz - .2), (B, top + .06, gz - .2)], .035, 'M_steel', 6), hp.tube([(A, top + .06, gz + .2), (B, top + .06, gz + .2)], .035, 'M_steel', 6))   # trolley rails on what used to be the underside
def shards(x, sg, seed):   # torn end of the box section
    rr = random.Random(seed); o = []
    for a, b, c, d in ((gy, gy + .08, z0, z1), (top - .08, top, z0, z1), (gy + .1, top - .1, z0 + .04, z0 + .06), (gy + .1, top - .1, z1 - .06, z1 - .04)):
        for k in range(3): u0, u1 = k / 3, (k + 1) / 3; L = rr.uniform(.15, .8); flat = b - a < .2; ya, yb = (a, b) if flat else (a + (b - a) * u0, a + (b - a) * u1); za, zb = (c + (d - c) * u0, c + (d - c) * u1) if flat else (c, d); bend = rr.uniform(-.3, .3); xe = x + sg * L; p = [(x, ya, za), (x, yb, za), (x, yb, zb), (x, ya, zb)]; my, mz = (ya + yb) / 2, (za + zb) / 2; q = [(xe, my + (yy - my) * .25 + bend, mz + (zz - mz) * .25 + (0 if flat else bend * .8)) for _, yy, zz in p]; o.append(mesh(p + q, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], 'M_paint_yellow', [.5, .5, .5, .5, 1], fix=True))
    return o
s.add(shards(A, -1, 1), shards(B, 1, 2)); s.add(rbox(A + .02, A + .05, gy + .1, top - .1, z0 + .07, z1 - .07, 'M_dark', 0), rbox(B - .05, B - .02, gy + .1, top - .1, z0 + .07, z1 - .07, 'M_dark', 0))
for i, (x, y) in enumerate(((-8.5, gy + .4), (-8.3, gy + 1.2), (-8.55, gy + .9), (7.8, gy + .5), (7.85, gy + 1.1))): L = 1.1 + i * .22; s.node(f'SWING_strand{i}', hp.tube([(x, y, gz), (x - math.copysign(.12, -x), y - .12, gz + .05), (x + math.copysign(.02, x), y - L * .6, gz + .08), (x - math.copysign(.06, x), y - L, gz)], .018 if i % 2 else .03, 'M_steel_dark', 6, fillet=.1), (x, y, gz), length=L, gain=1.2)
for x in (-4.9, -2.46, 2.46, 4.9): s.small(hp.box((.2, .07, .05), at=(x, gy + .42, z1 - .02), mat='M_paint_dark', bevel=.008, seg=1), hp.box((.15, .045, .02), at=(x, gy + .42, z1 + .01), mat='M_glow_amber', bevel=0)); s.light((x, gy + .42, z1 + .04), 'amber', dir=(0, 0, 1), size=1.5, kind='blink' if abs(x) < 3 else 'steady')
flood(s, (5.35, D + 1.86, 8.45), (2.4, D + .3, 6.4), size=2.6); s.add(hp.tube([(5.35, D + 1.6, 8.45), (5.35, D + .02, 8.45)], .025, 'M_paint_dark', 6), *[hp.tube([(5.35, D + .7, 8.45), (5.35 + math.cos(t) * .42, D + .01, 8.45 + math.sin(t) * .3)], .018, 'M_paint_dark', 5) for t in (.5, 2.6, 4.7)]) if False else None
flood(s, (-2.46, top + .42, gz + .12), (-2.46, D, 11.2), size=2.4, name='slide_l'); flood(s, (2.46, top + .42, gz + .12), (2.46, D, 11.2), size=2.4, name='slide_r')
for n in ('beam_prop_l', 'beam_prop_r'): at, sz = base(n); put(crate(at, sz, 'steel', 'M_box_oxide'))

# ── mid deck
at, sz = base('crate_b1'); put(crate(at, sz, 'case', 'M_box_sand')); at, sz = base('crate_b2'); put(crate(at, sz, 'case', 'M_paint_green')); at, sz = base('cover_b1'); put(cover(at, sz[0], num='num_05')); at, sz = base('cover_b2'); put(cover(at, sz[0], num='num_02'))
x0, x1, y0, y1, gz0, gz1 = ext(col(C, 'generator_1')); housing(s, x0, x1, y0, y1, gz0, gz1, 'M_paint_yellow', vents='sn'); s.add(hp.tube([(5.9, y1, 3.6), (5.9, y1 + .75, 3.6), (6.12, y1 + 1.0, 3.6)], .07, 'M_rust', 10, fillet=.12), hp.cyl(.13, .5, at=(5.9, y1 + .35, 3.6), mat='M_rust', verts=14, bevel=.03, seg=1)); s.emit('smoke', (6.15, y1 + 1.05, 3.6), scale=.35, dir=[.2, 1, .5]); s.small(hp.decal('lbl_voltage', (4.55, y1 - .5, gz1 + .002), (0, 0, 1), height=.2, offset=.03)); beacon(s, (4.4, y1, 4.35))
s.add(hp.tube([(4.2, D + .3, 4.72), (4.0, D + .04, 5.2), (3.2, D + .035, 5.9), (3.0, D + .035, 6.7), (3.1, D + .035, 7.9)], .03, 'M_rubber', 7, fillet=.3), hp.tube([(4.5, D + .3, 4.72), (4.4, D + .04, 5.0), (6.0, D + .035, 5.8), (6.3, D + .035, 6.6)], .024, 'M_paint_orange', 7, fillet=.3))

# ── stern: winch, mast, sign
x0, x1, y0, y1, wz0, wz1 = ext(col(C, 'stern_winch')); wc = (wz0 + wz1) / 2; housing(s, x0, x0 + 1.05, y0, y1, wz0, wz1, 'M_paint_yellow', vents='w'); dx0, dx1 = x0 + 1.05, x1
for x in (dx0 + .04, dx1 - .06): s.add(hp.prism([(wz0, y0), (wz1, y0), (wz1, y0 + .55), (wz1 - .35, y1 - .02), (wz0 + .35, y1 - .02), (wz0, y0 + .55)], .1, at=(x + .02, 0, 0), plane='zy', mat='M_paint_yellow', bevel=.015, seg=1))
rows = 14; prof = [(.3, 0)] + [p for i in range(rows) for p in ((.36, (i + .1) * 1.3 / rows), (.40, (i + .5) * 1.3 / rows), (.36, (i + .9) * 1.3 / rows))] + [(.3, 1.3)]; s.add(hp.lathe(prof, at=(dx0 + .13, y0 + .62, wc), axis='x', mat='M_steel_dark', verts=20, edge_angle=80), *[hp.cyl(.56, .05, at=(x, y0 + .62, wc), axis='x', mat='M_paint_dark', verts=22, bevel=.01, seg=1) for x in (dx0 + .15, dx1 - .17)])
s.add(rbox(dx0, dx1, y1 - .05, y1, wz0 + .3, wz1 - .3, 'M_tread', .01), hp.tube([(-3.7, y0 + .95, wc - .2), (-3.6, y0 + .3, 21.8), (-3.6, y0 + .12, 22.7)], .028, 'M_steel_dark', 7)); s.small(hp.decal('lbl_pinch', (x1 + .003, y0 + .45, wc), (1, 0, 0), height=.24), *stripes((dx0 + .1, y1 - .1, wz1 - .33), (dx1 - .1, y1 - .1, wz1 - .33), .08, (0, 0, 1), 'hazard_thin'))
x0, x1, y0, y1, mz0, mz1 = ext(col(C, 'stern_mast')); lattice(s, x0, x1, mz0, mz1, y0, y1, 1.05, .08); s.add(rbox(x0 - .06, x1 + .06, y0, y0 + .04, mz0 - .06, mz1 + .06, 'M_steel_dark', .01)); mx, mz = (x0 + x1) / 2, (mz0 + mz1) / 2
s.add(rbox(x0 - .25, x1 + .25, y1 - .02, y1 + .04, mz0 - .25, mz1 + .25, 'M_walkway', .01), hp.tube([(mx, y1, mz), (mx, y1 + 2.4, mz)], .03, 'M_steel', 7), hp.tube([(mx - .5, y1 + 1.2, mz), (mx + .5, y1 + 1.2, mz)], .018, 'M_steel', 5), *[hp.tube([(mx + dx, y1 + 1.2, mz), (mx + dx, y1 + 1.75, mz)], .01, 'M_steel', 4) for dx in (-.48, -.2, .24, .48)], hp.lathe([(.05, 0), (.09, .1), (.26, .34), (.27, .36)], at=(mx - .3, y1 - .55, mz - .35), axis='z', rot=(0, 180, 0), mat='M_paint_red', verts=16)); s.small(junction_box((mx, D + 1.45, mz1), (0, 0, 1), .5, .7, .2, 'M_paint_grey', 'lbl_voltage', .7)); beacon(s, (mx, y1 + 2.4, mz), 'red', kind='blink', size=2.6)
for dx, sg in ((-.32, -1), (.32, 1)): flood(s, (mx + dx, y1 - .45, mz - .42), (mx + sg * 5 - 4, D, 13), size=2.4)
s.add(rbox(-3.2, 3.2, D + .18, D + .98, 23.0, 23.05, 'M_box_oxide', .012, grid=1)); s.small(hp.decal('meridian', (-.6, D + .58, 23.05), (0, 0, 1), height=.62), hp.decal('num_05', (2.5, D + .58, 23.05), (0, 0, 1), height=.6)); [s.small(hp.cyl(.11, .08, at=(x, D + .6, 23.06), axis='z', mat='M_glow_red', verts=14, bevel=.015, seg=1)) or s.light((x, D + .6, 23.16), 'red', dir=(0, 0, 1), size=2.2) for x in (-6.2, -5.7, 5.7, 6.2)]

# ── the hole in the deck
p0, p1, q0, q1 = -7, 5.6, -6.6, -3.0; F = 4.65
s.add(rbox(-7, 5.6, 4.35, 4.42, q0 - .3, q1 + .3, 'M_paint_dark', 0) if False else rbox(-6.7, -1.62, 4.4, 4.6, q0, q1, 'M_paint_dark', 0, grid=1), rbox(2.42, 5.6, 4.4, 4.6, q0, q1, 'M_paint_dark', 0, grid=1)); s.add(plate(-6.7, -4.2, F, q0, q1, .6, 'M_tread'), plate(-4.19, -1.62, F, q0, q1, .6, 'M_paint_grey'), plate(2.42, 5.6, F, q0, q1, .6, 'M_tread')); s.add(grate(-1.55, 2.35, q0 + .02, q1 - .02, F, .1, along='x', depth=.07, t=.012)); s.add([rbox(x - .06, x + .06, 4.35, 4.58, q0, q1, 'M_paint_dark', .01) for x in (-1.6, -.25, 1.05, 2.4)])
for z, f in ((q1, -1), (q0, 1)):   # torn frames and broken bays of the hull behind the lips
    s.add(rbox(-7, 5.6, F - .3, 6.4, *sorted((z + .0 * f, z - f * .3)), 'M_box_oxide', 0, grid=.7), rbox(-7, 5.9, 6.38, 6.62, *sorted((z - f * .02, z - f * .3)), 'M_paint_dark', .02)); fr = f
    for i, x in enumerate((-6.2, -4.5, -2.75, -1.0, .75, 2.5, 4.3)):
        L = .16 + (i * 37 % 10) * .042; s.add(rbox(x - .03, x + .03, F, 6.6, *sorted((z, z + fr * .12)), 'M_paint_dark', .008)); s.add(*[rbox(x - .12, x + .12, y, y + .03, *sorted((z, z + fr * L * k)), 'M_rust', .006) for y, k in ((6.55, 1), (6.86, .8))], rbox(x - .015, x + .015, 6.58, 6.86, *sorted((z, z + fr * L * .9)), 'M_rust', .004))
    s.add(torn_edge(-7, 5.5, z, f, n=13, seed=7 + f, reach=(.16, .46), drop=(.2, .62))); s.small(stain('leak_rust_1', (-3.4, 5.7, z + f * .004), (0, 0, f), (1.4, 1.5)), stain('leak_oil_1', (1.6, 5.8, z + f * .004), (0, 0, f), (1.2, 1.4)), stain('leak_salt_1', (4.0, 5.7, z + f * .004), (0, 0, f), (1.0, 1.5)), stain('scorch', (-.6, 5.6, z + f * .005), (0, 0, f), 1.6))
for y, r, m in ((5.95, .09, 'M_galv'), (5.62, .06, 'M_paint_red'), (5.3, .12, 'M_lagging')):   # cut pipes
    for z, f, L in ((q1, -1, R.uniform(.2, .5)), (q0, 1, R.uniform(.2, .6))): x = -6.0 + y; s.add(hp.tube([(x, y, z - f * .1), (x, y, z + f * L)], r, m, 10, caps=False), hp.torus(r, .012, at=(x, y, z + f * L), axis='z', mat='M_rust', seg=10, sides=4), rbox(x - r * .7, x + r * .7, y - r * .7, y + r * .7, *sorted((z + f * (L - .04), z + f * (L - .05))), 'M_dark', 0))
s.add(rbox(-7, -6.7, F - .25, 6.4, q0 - .3, q1 + .3, 'M_box_oxide', .02, grid=.8), rbox(5.6, 5.9, F - .25, 6.42, q0 - .3, q1 + .3, 'M_box_oxide', .02, grid=.8)); s.add([rbox(-6.7, -6.62, F, 6.4, z - .03, z + .03, 'M_paint_dark', 0) for z in (-5.9, -4.8, -3.7)], [rbox(5.52, 5.6, F, 6.4, z - .03, z + .03, 'M_paint_dark', 0) for z in (-5.9, -4.8, -3.7)]); s.small(stripes((5.6, 6.72, q0), (5.6, 6.72, q1), .3, (-1, 0, 0), 'hazard'), stripes((5.78, D + .004, q1), (5.78, D + .004, q0), .22, (0, 1, 0), 'hazard'))
for z, f in ((q1 + .28, 1), (q0 - .28, -1)): s.small(stripes((-6.9 if f > 0 else 5.5, D + .0045, z), (5.5 if f > 0 else -6.9, D + .0045, z), .3, (0, 1, 0), 'hazard'))
at, sz = base('pit_crate'); put(crate(at, sz, 'steel', 'M_paint_orange')); s.add(hp.box((1.1, .05, .5), at=(1.6, F + .03, -5.7), rot=(0, 24, 0), mat='M_rust', bevel=.008, seg=1), hp.box((.9, .035, .7), at=(-5.6, F + .03, -3.6), rot=(3, -30, 0), mat='M_tread', bevel=.006, seg=1), hp.tube([(3.2, F + .07, -3.5), (4.9, F + .07, -4.6)], .06, 'M_rust', 8), hp.strut((4.5, F + .06, -6.2), (5.3, F + .5, -5.6), .1, .1, 'M_rust')); s.add(salt_heap(-6.1, F, -5.9, .5, .6, .14), salt_heap(5.1, F, -3.5, .45, .4, .12)); s.small(coil((3.6, F, -5.9)))
for i, (x, z, y, L) in enumerate(((-5.2, q1 - .1, 6.5, 1.1), (-1.9, q1 - .12, 6.45, .8), (3.3, q1 - .1, 6.5, 1.25), (4.9, q0 + .12, 6.5, .9), (-.4, q0 + .1, 6.45, 1.15), (-5.6, q0 + .12, 6.5, .7))): s.node(f'SWING_cable{i}', [hp.tube([(x, y, z), (x + .04, y - L * .4, z), (x - .05, y - L * .75, z), (x + .02, y - L, z)], .016 + .006 * (i % 3), 'M_rubber' if i % 3 else 'M_paint_orange', 6, fillet=.1), hp.cyl(.02, .05, at=(x + .02, y - L, z), mat='M_copper', verts=6, bevel=0)], (x, y, z), length=L, gain=1.3)
s.emit('spark', (3.35, 5.25, q1 - .15), every=3.5, scale=.8); s.emit('spark', (-.4, 5.3, q0 + .15), every=6, scale=.6); s.emit('steam', (-.7, 5.3, q1 - .4), every=5, scale=.5, dir=[0, .3, -1]); bulkhead_lamp(s, (-6.68, 5.9, -4.8), (1, 0, 0), 'red', size=2, kind='flicker'); bulkhead_lamp(s, (2.6, 5.9, q0 + .02), (0, 0, 1), 'amber', size=1.6)

# ── front half
for n, w in (('cover_c1', 'num_04'), ('cover_c2', 'num_06')): at, sz = base(n); put(cover(at, sz[0], num=w))
for n, st, m in (('crate_c1', 'steel', 'M_paint_orange'), ('crate_c2', 'case', 'M_paint_green'), ('crate_c3', 'case', 'M_box_sand')): at, sz = base(n); put(crate(at, sz, st, m))
for x, z, sd, c in ((-6.88, 17.4, 1, 'white'), (6.88, 9.0, -1, 'white'), (-6.88, 2.6, 1, 'amber'), (6.88, -7.4, -1, 'white'), (-6.88, -18.6, 1, 'white'), (6.88, -21.2, -1, 'amber')): pole_lamp(s, x, z, side=sd, color=c)
for a, b in (((-6.1, D + 3.72, 17.4), (-1.1, D + 5.3, 13.9)), ((1.1, D + 5.3, 13.6), (6.1, D + 3.72, 9.0)), ((-6.1, D + 3.72, 2.6), (-3.9, D + 2.65, 8.2)), ((6.1, D + 3.72, -7.4), (5.0, D + 2.66, -10.1)), ((-6.1, D + 3.72, -18.6), (-5.1, D + 5.25, -15.9)), ((-3.9, D + 5.24, -11), (3.8, D + 2.7, -10.6))): s.cable(a, b, .014, .55, sway=1.0)
s.export('convoy/tail.glb', samples=20, distance=2.2)
