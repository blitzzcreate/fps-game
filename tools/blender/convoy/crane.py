"""Gantry car topside: ore bins, travelling gantry with its load, sniper towers, blast door.  run.sh tools/blender/convoy/crane.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, hp_lib as hp, math
from kit import *
hp.reset(); s = Set(); C = 'crane'; put = lambda r: (s.add(r[0]), s.small(r[1]))
def base(name): x0, x1, y0, y1, z0, z1 = ext(col(C, name)); return ((x0 + x1) / 2, y0, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)

# ── deck
deck(s, -7, 7, -25, 25, mats=(('M_tread', 6), ('M_paint_grey', 3), ('M_steel', .7)), seed=61); fascia(s, 7, -25, 25, 1); fascia(s, -7, -25, 25, -1); end_edge(s, 25, -7, 7, 1); end_edge(s, -25, -7, 7, -1); rails(s, C)
for x, z in ((-1.6, 21.4), (6.0, 17.5), (-1.9, 6.3), (1.9, -4.6), (-1.0, -8.6), (5.9, -12.0), (-4.2, -12.4), (2.4, -22.0)): s.small(drain(x, z))
for x, z, w in ((1.4, 18.4, 0), (3.4, 9.0, 90), (-.6, -6.0, 0), (-3.8, -17.0, 0), (.6, -22.6, 90)): s.small(hatch(x, z, yaw=w))
deck_wear(s, [(-2.2, 6.4, 9, 24), (-2.2, 2.2, -9, 9), (-6.4, 6.4, -23, -10.5)], n=24, seed=9)
for x in (-1.75, 1.75): s.small(paint_line((x, D, 14.4), (x, D, -17.6), .1))   # lane the load sweeps
s.small([stripes((x, D + .005, z), (x + 3.2, D + .005, z), .3, (0, 1, 0), 'hazard') for x, z in ((-1.6, 14.6), (-1.6, -17.8))], [hp.decal('keep_clear', (0, D, z), (0, 1, 0), (0, 0, -1), height=.36, offset=.006) for z in (13.6, 2.6, -8.2)], hp.decal('num_03', (3.8, D, 16.4), (0, 1, 0), (0, 0, -1), height=1.5, offset=.006))
s.small(stripes((6.9, D + .005, 23.9), (6.9, D + .005, 15.6), .34, (0, 1, 0), 'hazard'))
# Gantry rails along both edges, low enough to walk over.
for sx in (-1, 1): X = sx * 6.62; s.add(rbox(X - .035, X + .035, D + .012, D + .05, -18.0, 14.9, 'M_steel_clean', .006), rbox(X - .08, X + .08, D, D + .014, -18.0, 14.9, 'M_steel_dark', 0)); s.small(bolts([(X + a * .065, D + .014, p[2]) for p in line((0, 0, -17.8), (0, 0, 14.7), 34) for a in (-1, 1)], r=.013, h=.012)); [s.add(rbox(X - .16, X + .16, D, D + .46, *sorted((z, z + f * .3)), 'M_paint_yellow', .02), hp.cyl(.09, .16, at=(X, D + .3, z - f * .08), axis='z', mat='M_rubber', verts=12, bevel=.02, seg=1)) for z, f in ((-18.0, -1), (14.9, 1))]
for x0, x1, z0, z1 in ((6.3, 6.6, -23.6, -21.4),): s.add(cable_tray(((x0 + x1) / 2, D + .06, z0), ((x0 + x1) / 2, D + .06, z1), .24, 4))

# ── ore bins heaped with salt
def heap(x0, x1, z0, z1, seed):
    """Salt filling a bin: flat enough in the middle to walk on, banked up against the walls."""
    rr = random.Random(seed); nx, nz = 9, 26; ph = [rr.uniform(0, 6) for _ in range(6)]; vs, fs = [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / nz; x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * v; e = min(x - x0, x1 - x, z - z0, z1 - z); bank = max(0, 1 - e / .5) ** 1.5 * (.26 + .16 * math.sin(v * 9 + ph[0]) + .1 * math.sin(v * 23 + u * 5 + ph[1])); y = D + .5 + .035 * math.sin(u * 7 + ph[2]) * math.sin(v * 17 + ph[3]) + .02 * math.sin(v * 41 + u * 13 + ph[4]) + bank + rr.uniform(-.012, .012); vs.append((x, y, z))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + nx + 1, a + nx + 2, a + 1))
    return mesh(vs, fs, 'M_salt', sharp=80)
for n, m, num, seed in (('bin_l', 'M_box_orange', 'num_03', 5), ('bin_r', 'M_box_orange', 'num_07', 6)):
    f = ext(col(C, f'{n}_fill')); X0, X1, Z0, Z1 = f[0] - .25, f[1] + .25, f[4] - .25, f[5] + .25; H = 1.15; s.add(heap(f[0], f[1], f[4], f[5], seed))
    for a0, a1, b0, b1 in ((X0, X0 + .25, Z0, Z1), (X1 - .25, X1, Z0, Z1), (X0 + .25, X1 - .25, Z0, Z0 + .25), (X0 + .25, X1 - .25, Z1 - .25, Z1)):
        i = .04; s.add(rbox(a0 + i, a1 - i, D, D + H - .05, b0 + i, b1 - i, m, 0, grid=.38), rbox(a0, a1, D + H - .12, D + H, b0, b1, 'M_paint_dark', .022, seg=2, grid=1.2), rbox(a0, a1, D, D + .1, b0, b1, 'M_paint_dark', .014))
    n1 = 10
    for k in range(n1 + 1):
        z = Z0 + .1 + (Z1 - Z0 - .2) * k / n1
        for x, sg in ((X0, 1), (X1, -1)): s.add(rbox(*sorted((x, x + sg * .06)), D + .1, D + H - .12, z - .045, z + .045, 'M_paint_dark', .01), rbox(*sorted((x + sg * .25, x + sg * .2)), D + .45, D + H - .12, z - .04, z + .04, 'M_paint_dark', 0))
    for k in range(1, 3): x = X0 + (X1 - X0) * k / 3; s.add([rbox(x - .045, x + .045, D + .1, D + H - .12, *sorted((z, z + sg * .06)), 'M_paint_dark', .01) for z, sg in ((Z0, 1), (Z1, -1))])
    inner = X1 if X1 < 0 else X0; sg = 1 if X1 < 0 else -1; s.small(stripes((inner, D + H - .06, Z1 if sg > 0 else Z0), (inner, D + H - .06, Z0 if sg > 0 else Z1), .09, (sg, 0, 0), 'hazard_thin')); s.small([hp.decal(num, (inner + sg * -.038, D + .55, z), (sg, 0, 0), height=.62, offset=.006) for z in (Z0 + 1.6, Z1 - 1.6)], [stain(k, (inner + sg * -.038, D + .55, z), (sg, 0, 0), (.8, .8)) for k, z in (('leak_salt_1', Z0 + 4), ('leak_rust_1', Z0 + 6.2), ('leak_salt_2', Z0 + 8.6))], hp.decal('num_03' if n == 'bin_l' else 'num_07', ((X0 + X1) / 2, D + .55, Z1 - .036), (0, 0, 1), height=.62, offset=.006), hp.decal('max_load', ((X0 + X1) / 2 - 1.15, D + .8, Z1 - .036), (0, 0, 1), height=.12, offset=.006))
    s.add([salt_heap(*p, R.uniform(.3, .55), R.uniform(.4, .8), R.uniform(.05, .11)) for p in ((X0 + .1, D, Z1 + .15), (X1 - .4, D, Z0 - .12), ((X0 + X1) / 2, D, Z1 + .1))], salt_heap(inner + sg * .1, D, Z0 + 2.9, .3, .9, .08), salt_heap(inner + sg * .08, D, Z1 - 3.4, .28, 1.1, .07))
    s.add([rbox(x - .05, x + .05, D + H, D + H + .34, z - .05, z + .05, 'M_paint_yellow', .012) for x in (X0 + .125, X1 - .125) for z in (Z0 + .125, Z1 - .125)])
# Outboard conveyor that feeds the bins, dribbling salt over the side.
cz0, cz1 = -7.6, 6.4; X = -8.05; s.add([rbox(X + sx * .5 - .05, X + sx * .5 + .05, D + .9, D + 1.25, cz0, cz1, 'M_paint_yellow', .012) for sx in (-1, 1)], rbox(X - .42, X + .42, D + 1.05, D + 1.09, cz0 + .2, cz1 - .2, 'M_rubber', 0), rbox(X - .4, X + .4, D + .88, D + .92, cz0 + .2, cz1 - .2, 'M_rubber', 0), [o for z in (-6.6, -2, 2.4, 5.6) for o in (rbox(X - .55, -6.98, D - .5, D - .38, z - .06, z + .06, 'M_paint_grey', .012), rbox(X + .45, X + .55, D - .4, D + .95, z - .05, z + .05, 'M_paint_grey', .01), rbox(X - .55, X - .45, D - .4, D + .95, z - .05, z + .05, 'M_paint_grey', .01), hp.tube([(X - .5, D - .3, z), (X + .5, D + .8, z)], .025, 'M_paint_grey', 5))]); [s.node(f'WHEEL_conv{i}', hp.cyl(.07, .84, at=(X, D + .98, p[2]), axis='x', mat='M_steel_dark', verts=10, bevel=0), (X, D + .98, p[2]), radius=1.4) for i, p in enumerate(line((0, 0, cz0 + .15), (0, 0, cz1 - .15), 9))]; s.add([salt_heap(X + R.uniform(-.08, .08), D + 1.09, z, .32, R.uniform(.6, 1.1), R.uniform(.1, .2)) for z in (-6.4, -4.4, -2.6, -.5, 1.4, 3.3, 5.2)])

# ── travelling gantry
GY, DK = 'M_paint_yellow', 'M_paint_dark'; bx0, bx1, by0, by1, bz0, bz1 = ext(col(C, 'gantry_beam')); bc = (0, (by0 + by1) / 2, 0)
b = []; k = lambda *a: b.append(rbox(*a))
for sz in (-1, 1): z0, z1 = sorted((sz * .8, sz * .42)); k(bx0, bx1, by0 + .09, by1 - .09, z0 + .04, z1 - .04, GY, 0, 1, .9); k(bx0, bx1, by0, by0 + .1, z0, z1, GY, .014); k(bx0, bx1, by1 - .1, by1, z0, z1, GY, .014); b += [rbox(p[0] - .02, p[0] + .02, by0 + .1, by1 - .1, *sorted((sz * .8, sz * .75)), GY, .004) for p in line((-7, 0, 0), (7, 0, 0), 12)]; b.append(rbox(bx0 + .1, bx1 - .1, by1, by1 + .05, *sorted((sz * .57, sz * .65)), 'M_steel_clean', .006)); b += stripes((-sz * 7.1, by0 + .24, sz * .765), (sz * 7.1, by0 + .24, sz * .765), .24, (0, 0, sz), 'hazard')
for x in (-7.0, 7.0): k(x - .16, x + .16, by0 + .02, by1 - .02, -.42, .42, GY, .02)
b += [hp.decal('max_load', (-2.6, by0 + .72, .765), (0, 0, 1), height=.44, offset=.006), hp.decal('num_03', (4.9, by0 + .72, .765), (0, 0, 1), height=.6, offset=.006), hp.decal('max_load', (2.6, by0 + .72, -.765), (0, 0, -1), height=.44, offset=.006), hp.decal('leak_rust_1', (.4, by0 + .62, .766), (0, 0, 1), height=.8, width=.9, offset=.005), hp.decal('leak_rust_2', (-5.4, by0 + .62, .766), (0, 0, 1), height=.8, width=.7, offset=.005)]
b += railing((-6.9, by1, .92), (6.9, by1, .92), .95, 2.3, toe=False); b += [rbox(-7.1, 7.1, by1 - .02, by1 + .02, .78, 1.0, 'M_walkway', .006), hp.box((1.3, .8, .5), at=(-5.6, by1 + .42, .2), mat='M_paint_teal', bevel=.03, seg=1), hp.box((.5, .5, .5), at=(5.9, by1 + .28, .1), mat='M_paint_grey', bevel=.03, seg=1)] + cable_tray((-6.8, by1 + .06, -.95), (6.8, by1 + .06, -.95), .2, 4)
beam = s.node('DYN_gantry_beam', b, bc, moved=True)
t = [hp.box((1.7, .36, 1.5), at=(0, by1 + .22, 0), mat='M_paint_orange', bevel=.03, seg=2)] + [hp.cyl(.13, .1, at=(x, by1 + .17, z), axis='z', mat='M_steel_dark', verts=14, bevel=.01, seg=1) for x in (-.6, .6) for z in (-.61, .61)] + [hp.cyl(.27, .95, at=(0, by1 + .62, -.1), axis='x', mat='M_steel_dark', verts=18, bevel=.02, seg=1), hp.box((.55, .5, .55), at=(.72, by1 + .6, -.1), mat=DK, bevel=.03, seg=1), hp.box((.12, .7, .8), at=(-.55, by1 + .55, -.1), mat='M_paint_orange', bevel=.02, seg=1)] + [hp.box((.16, 1.7, .1), at=(x, by0 + .55, 0), mat='M_paint_orange', bevel=.02, seg=1) for x in (-.62, .62)] + [hp.cyl(.16, 1.2, at=(0, by0 - .02, z), axis='x', mat='M_steel_dark', verts=16, bevel=.02, seg=1) for z in (-.3, .3)] + [hp.box((.09, .5, .9), at=(x, by0 + .02, 0), mat='M_paint_orange', bevel=.02, seg=1) for x in (-.62, .62)]
s.node('JOINT_trolley', t, (0, by1, 0), parent=beam)
for sx, n in ((-1, 'gantry_leg_l'), (1, 'gantry_leg_r')):   # legs straddle the handrail: inner and outer shoes joined above it
    x0, x1, y0, y1, z0, z1 = ext(col(C, n)); inn, out = (x1, x0) if sx < 0 else (x0, x1); q = lambda a, b: tuple(sorted((inn + sx * a, inn + sx * b))); L = []; A = lambda *a: L.append(rbox(*a))
    for f in (-1, 1): L.append(hp.prism([(f * .7, D + .5), (f * .42, D + .5), (f * .12, y1 - .3), (f * .12, y1), (f * .52, y1), (f * .52, y1 - .3)], .34, at=(inn + sx * .19, 0, 0), plane='zy', mat=GY, bevel=.018, seg=1)); L.append(rbox(*q(.56, .78), D + 1.15, D + 1.6, *sorted((f * .7, f * .34)), GY, .018))
    A(*q(.0, .32), D + .14, D + .55, -.7, .7, GY, .03); A(*q(.56, .78), D + .12, D + 1.4, -.62, .62, GY, .03); A(*q(.0, .78), D + 1.2, D + 1.62, -.62, .62, GY, .03); A(*q(.02, .36), D + 3.6, D + 3.85, -.34, .34, GY, .015); A(*q(.02, .36), D + 5.4, D + 5.6, -.26, .26, GY, .015)
    L += stripes((inn - sx * .002, D + .36, -.68 * sx), (inn - sx * .002, D + .36, .68 * sx), .3, (-sx, 0, 0), 'hazard_short') + [hp.decal('lbl_pinch', (inn - sx * .002, D + 1.42, 0), (-sx, 0, 0), height=.26, offset=.005)] + [d for f in (-1, 1) for d in stripes((inn + sx * .16 - f * .15, D + .34, f * .702), (inn + sx * .16 + f * .15, D + .34, f * .702), .3, (0, 0, f), 'hazard_short')]
    ox = inn + sx * .78; L += [rbox(*sorted((ox, ox + sx * .03)), D + .62, D + 1.5, *sorted((f * .56, f * .06)), DK if f > 0 else 'M_paint_orange', .01) for f in (-1, 1)] + stripes((ox + sx * .002, D + .36, sx * .6), (ox + sx * .002, D + .36, -sx * .6), .34, (sx, 0, 0), 'hazard') + [hp.decal('num_03', (ox + sx * .031, D + 1.06, -.31), (sx, 0, 0), height=.4, offset=.004)] + bolts([(ox + sx * .03, D + y, z) for y in (.7, 1.42) for z in (.13, .49, -.13, -.49)], (sx, 0, 0), .02, .018) + bolts([(ox, D + 1.56, z) for z in (-.5, -.25, 0, .25, .5)], (sx, 0, 0), .026, .024)
    L += [hp.cyl(.09, .1, at=(ox - sx * .11, D + .1, z), axis='x', mat='M_steel_dark', verts=12, bevel=.01, seg=1) for z in (-.42, .42)] + [hp.prism([(sx * .0, 0), (sx * .24, 0), (sx * .0, -.34)], .05, at=(inn + sx * .02, D + 3.6, z), plane='xy', mat=GY, bevel=.006, seg=1) for z in (-.2, .2)] + [hp.tube([(inn + sx * .1, D + 1.7, -.3), (inn + sx * .06, D + 4.2, -.18), (inn + sx * .06, y1 - .1, -.16)], .022, 'M_rubber', 6)]
    if sx < 0: L += ladder((inn + sx * .19, D + .7, .74), (inn + sx * .19, y1 + .5, .62), normal=(0, 0, 1), standoff=.12)
    leg = s.node(f'DYN_{n}', L, ((x0 + x1) / 2, (y0 + y1) / 2, 0), moved=True)
    for i, z in enumerate((-.44, .44)): s.node(f'WHEEL_{n}_{i}', [hp.cyl(.13, .11, at=(sx * 6.62, D + .18, z), axis='x', mat='M_steel_dark', verts=14, bevel=.012, seg=1)], (sx * 6.62, D + .18, z), parent=leg, radius=.13)
    s.light((inn + sx * .16, D + 2.05, .6), 'amber', name=f'gantry_{n[-1]}', kind='alarm', parent=leg, size=2.4); s.light((inn + sx * .16, D + 2.05, -.6), 'amber', name=f'gantry_{n[-1]}b', kind='alarm', parent=leg, size=2.4)
x0, x1, y0, y1, z0, z1 = ext(col(C, 'gantry_load')); lc = (0, (y0 + y1) / 2, 0); ld = [rbox(x0 + .05, x1 - .05, y0 + .06, y1 - .06, z0 + .05, z1 - .05, 'M_paint_red', 0, grid=.7)]   # a loaded ore skip
for a in ((x0, x1, y1 - .16, y1, z0, z0 + .14), (x0, x1, y1 - .16, y1, z1 - .14, z1), (x0, x0 + .14, y1 - .16, y1, z0 + .14, z1 - .14), (x1 - .14, x1, y1 - .16, y1, z0 + .14, z1 - .14), (x0, x1, y0, y0 + .16, z0, z0 + .14), (x0, x1, y0, y0 + .16, z1 - .14, z1), (x0, x0 + .14, y0, y0 + .16, z0 + .14, z1 - .14), (x1 - .14, x1, y0, y0 + .16, z0 + .14, z1 - .14)): ld.append(rbox(*a, DK, .022))
ld += [rbox(*sorted((sx * 1.2, sx * 1.13)), y0 + .16, y1 - .16, z - .06, z + .06, DK, .012) for sx in (-1, 1) for z in (-2.12, -1.1, 0, 1.1, 2.12)] + [rbox(x - .06, x + .06, y0 + .16, y1 - .16, *sorted((sz * 2.2, sz * 2.13)), DK, .012) for sz in (-1, 1) for x in (-1.12, -.4, .4, 1.12)]
for sz in (-1, 1): ld += stripes((-sz * 1.06, y0 + .36, sz * 2.152), (sz * 1.06, y0 + .36, sz * 2.152), .36, (0, 0, sz), 'hazard'); ld.append(hp.decal('max_load', (0, y0 + 1.35, sz * 2.152), (0, 0, sz), height=.24, offset=.006))
for sx in (-1, 1): ld += stripes((sx * 1.152, y0 + .36, sx * 2.05), (sx * 1.152, y0 + .36, -sx * 2.05), .36, (sx, 0, 0), 'hazard'); ld.append(hp.decal('meridian', (sx * 1.152, y0 + 1.4, 0), (sx, 0, 0), height=.5, offset=.006))
ld.append(salt_heap(0, y1 - .1, 0, 1.12, 2.1, .34, n=14, rough=.12)); ld += [rbox(x0 + .3, x1 - .3, y0 - .02, y0 + .04, z0 + .3, z1 - .3, DK, .01)]
ld += [hp.box((1.0, .2, .8), at=(0, y1 + .62, 0), mat='M_paint_orange', bevel=.03, seg=2), *[hp.cyl(.17, .1, at=(x, y1 + .74, z), axis='x', mat='M_steel_dark', verts=14, bevel=.01, seg=1) for x in (-.42, .42) for z in (-.3, .3)]]; ld += [o for sx in (-1, 1) for sz in (-1, 1) for o in chain((sx * .4, y1 + .56, sz * .34), (sx * 1.05, y1 - .02, sz * 2.0), .022, .17)] + [hp.box((.14, .12, .14), at=(sx * 1.1, y1 + .02, sz * 2.05), mat='M_steel_dark', bevel=.02, seg=1) for sx in (-1, 1) for sz in (-1, 1)]
load = s.node('DYN_gantry_load', ld, lc, moved=True); s.light((0, y0 - .06, 2.0), 'amber', name='gantry_load', kind='alarm', parent=load, size=1.8); s.light((0, y0 - .06, -2.0), 'amber', name='gantry_loadb', kind='alarm', parent=load, size=1.8)

# ── sniper towers
for n, sx in (('tower_l', -1), ('tower_r', 1)):
    x0, x1, y0, y1, z0, z1 = ext(col(C, n)); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; s.add(rbox(x0 + .06, x1 - .06, y0, y1 - .2, z0 + .06, z1 - .06, 'M_paint_grey', 0, grid=.7)); s.add([rbox(*sorted((x, x + a * .16)), y0, y1 - .1, *sorted((z, z + c * .16)), DK, .016) for x, a in ((x0, 1), (x1, -1)) for z, c in ((z0, 1), (z1, -1))], [rbox(x0, x1, y - .06, y + .06, z0, z1, DK, .014) for y in (y0 + .06, y0 + 1.5, y0 + 3.0)])
    for a, w, c in ((0, x1 - x0, z1), (180, x1 - x0, -z0), (90, z1 - z0, x1), (270, z1 - z0, -x0)): s.add(hp.move([hp.box((math.hypot(w - .3, 1.4), .07, .035), at=(0, y, 0), rot=(0, 0, (1 if i % 2 else -1) * math.degrees(math.atan2(1.4, w - .3))), mat=DK, bevel=.006, seg=1) for i, y in enumerate((.78, 2.26, 3.76))], at=(cx + (0 if a % 180 == 0 else math.copysign(1.1 - .045, 90 < a < 271 and -1 or 1)), y0, cz + (0 if a % 180 else (1.1 - .045 if a == 0 else -1.1 + .045))), rot=(0, a, 0)))
    s.add(plate(x0 - .12, x1 + .12, y1, z0 - .12, z1 + .12, .6, 'M_tread', .01, .05, 0), rbox(x0 - .12, x1 + .12, y1 - .2, y1 - .02, z0 - .12, z1 + .12, 'M_paint_yellow', .02)); e = .1; P = [(x0 - e, y1, z1 + e), (x1 + e, y1, z1 + e), (x1 + e, y1, z0 - e), (x0 - e, y1, z0 - e)]; s.add([railing(P[i], P[(i + 1) % 4], .95, 1.2, toe=False, r=.02) for i in range(4)]); inner = x1 if sx < 0 else x0; s.add(ladder((inner - sx * .14, D + .1, cz), (inner - sx * .14, y1 + .9, cz), normal=(-sx, 0, 0), standoff=.13))
    s.small(hp.decal('num_03', (cx, y0 + 2.26, z1 - .04), (0, 0, 1), height=.75, offset=.03), stripes((cx - 1.05, y1 - .11, z1 + .121), (cx + 1.05, y1 - .11, z1 + .121), .15, (0, 0, 1), 'hazard_thin')); beacon(s, (x0 + .2 if sx < 0 else x1 - .2, y1 + .95, z0 - e), 'red', kind='blink', size=2.0); flood(s, (cx + sx * .4, y1 + 1.2, z1 + .12), (cx * .4, D, 0), size=2.6); s.add(hp.tube([(cx + sx * .4, y1, z1 + .1), (cx + sx * .4, y1 + 1.0, z1 + .1)], .025, DK, 6))

# ── bulkhead and blast door
for n in ('bulk_l', 'bulk_r'): bulkhead(s, *ext(col(C, n)), mat='M_paint_grey')
x0, x1, y0, y1, z0, z1 = ext(col(C, 'bulk_top')); s.add(rbox(x0, x1, y0, y1, z0, z0 + .13, 'M_paint_grey', .01), rbox(x0, x1, y0, y1, z1 - .13, z1, 'M_paint_grey', .01)); door_frame(s, 1.7, D, D + 2.7, D + 5.55, z0, z1, 'M_paint_yellow', .18)
at, (w, h, d) = base('blast_door'); c = (at[0], at[1] + h / 2, at[2]); s.node('DYN_blast_door', door_panel(w - .02, h, d, 'M_paint_orange', 5, c), c, moved=True)
s.small(hp.decal('num_02', (0, D + 3.06, z1), (0, 0, 1), height=.46, offset=.006), hp.decal('meridian', (-4.4, D + 2.35, z1), (0, 0, 1), height=.6, offset=.006), hp.decal('exit', (2.35, D + 2.35, z1), (0, 0, 1), height=.3, offset=.006), hp.decal('lbl_robot', (2.4, D + 1.5, z1 - .012), (0, 0, 1), height=.34, offset=.006), hp.decal('lbl_pinch', (-2.4, D + 1.5, z1 - .012), (0, 0, 1), height=.34, offset=.006), *[stain(k, (x, D + 1.8, z1 - .012), (0, 0, 1), (.9, 2.2)) for k, x in (('leak_rust_1', -5.8), ('leak_rust_2', 4.6), ('leak_oil_1', 3.4), ('leak_salt_2', -3.3))], junction_box((6.2, D + 1.5, z1), (0, 0, 1), .6, .9, .22, 'M_paint_grey', 'lbl_voltage', .8))
for sx in (-1, 1): beacon(s, (sx * 2.3, D + 3.4, (z0 + z1) / 2), 'red'); bulkhead_lamp(s, (sx * 2.45, D + 2.85, z1), (0, 0, 1), 'white', size=1.6); bulkhead_lamp(s, (sx * 2.45, D + 2.85, z0), (0, 0, -1), 'white', size=1.4)
s.add([hp.tube([(sx * 6.6, D + .1, z1 + .12), (sx * 6.6, D + 3.0, z1 + .12), (sx * 4.6, D + 3.0, z1 + .12)], .06, 'M_galv', 8, fillet=.2) for sx in (-1, 1)], cable_tray((-6.8, D + 3.46, -24.1), (6.8, D + 3.46, -24.1), .3, 5))

# ── freight and cover
at, _ = base('cont_k1'); put(container(at, 'M_box_blue', 1, name='meridian', tag=2, number='num_05'))
for n, st, m in (('crate_k0', 'steel', 'M_box_oxide'), ('crate_k1', 'steel', 'M_paint_orange'), ('crate_k2', 'case', 'M_box_sand'), ('crate_k3', 'case', 'M_paint_green')): at, sz = base(n); put(crate(at, sz, st, m))
for i in range(1, 5): at, sz = base(f'cover_k{i}'); put(cover(at, sz[0], num=f'num_0{i}'))
for x, z, sd, c in ((-6.88, 23.6, 1, 'white'), (6.88, 24.6, -1, 'white'), (-6.88, -22.6, 1, 'amber'), (6.88, -22.6, -1, 'amber')): pole_lamp(s, x, z, side=sd, color=c)   # none where the gantry legs pass
for a, b, g in (((-6.1, D + 3.72, 23.6), (-4.9, D + 2.66, 22.6), .2), ((-5.6, D + 5.4, -20), (0, D + 5.9, -24.1), .5), ((5.6, D + 5.4, -20), (0, D + 5.9, -24.1), .5)): s.cable(a, b, .014, g, sway=1.0)
tarp(s, -5.8, -3.68, 17.4, 20.8, D + 2.6, 1.6, seed=6)
patches(s, [(-1.9, 6.0, 9.2, 24), (-2.1, 2.1, -9, 8), (-6.2, 6.2, -18.4, -10.8)], 13, 7)
s.export('convoy/crane.glb', samples=20, distance=2.4)
