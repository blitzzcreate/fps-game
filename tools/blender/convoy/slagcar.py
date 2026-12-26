"""Slag car topside (Vesper, car V4): slag troughs, two furnaces, ingots, overhead ladles, blast door.  run.sh tools/blender/convoy/slagcar.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vkit, hp_lib as hp, math
from vkit import *
hp.reset(); s = VSet(); C = 'slagcar'; put = lambda r: (s.add(r[0]), s.small(r[1])); rr = random.Random(4)
def base(name): x0, x1, y0, y1, z0, z1 = ext(col(C, name)); return ((x0 + x1) / 2, y0, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)

# ── deck
SL = cols(C, 'slag'); decking(s, -7, 7, -25, 25, [hole(c) for c in SL], seed=71); fascia(s, 7, -25, 25, 1); fascia(s, -7, -25, 25, -1); end_edge(s, 25, -7, 7, 1); end_edge(s, -25, -7, 7, -1); rails(s, C)
for i, c in enumerate(SL): trough(s, c, 5 + i)
for i, m in enumerate(m for m in CAR[C]['markers'] if m['type'] == 'pour'): pour_mark(s, m, i)
for x, z in ((1.8, 21.8), (6.2, 17.2), (-6.2, 8.0), (2.4, -9.0), (-6.2, -13.2), (2.6, -22.8)): s.small(drain(x, z))
for x, z, w in ((2.2, 17.4, 0), (5.8, 10.0, 90), (3.2, -10.2, 0), (-1.4, -21.2, 90)): s.small(hatch(x, z, yaw=w))
deck_wear(s, [(-3, 6.4, 13, 24), (1.8, 6.4, -1, 12), (-6.4, -1.8, 5, 14), (-6.4, 6.4, -23, -15), (-2, 6, -11, -5)], n=30, seed=9, kinds=(('oil_1', 1.1), ('scorch', 1.5), ('scorch', 2.2), ('oil_2', 1.4), ('heat_2', .8), ('spatter_1', 1.0), ('spatter_2', .8)))
s.small(stripes((6.9, D + .005, 23.9), (6.9, D + .005, 15.6), .34, (0, 1, 0), 'hazard'), hp.decal('num_04', (3.8, D, 18.2), (0, 1, 0), (0, 0, -1), height=1.4, offset=.006), [hp.decal('arrow', (x, D, z), (0, 1, 0), (-1, 0, 0), height=.8, offset=.006) for x, z in ((4.3, 14.6), (4.6, -3.0), (-4.2, -11.0))], hp.decal('keep_clear', (0, D, 13.0), (0, 1, 0), (0, 0, -1), height=.36, offset=.006))
patches(s, [(-3, 6.2, 13.4, 24), (2, 6.2, 0, 11), (-6.2, -2, -1, 4), (-6.2, 6.2, -23, -15)], 16, 7)
s.add([salt_heap(x, D, z, R.uniform(.4, .8), R.uniform(.5, 1.1), R.uniform(.05, .13), mat='M_salt') for x, z in ((-6.5, 6.6), (6.5, 1.8), (-6.5, -5.2), (6.5, -12.9), (-6.4, -18.9), (6.4, 24.3), (6.55, 9.0))])
# Launders: the channels that lead slag from the furnaces into the troughs, covered with grating where you walk.
for c, (xa, xb), z in ((SL[1], (2.2, 2.9), -3.4), (SL[2], (-3.0, -1.8), -12.9)):
    s.add(rbox(xa, xb, D + .0, D + .03, z - .24, z + .24, 'M_v_scale', .008), rbox(xa + .02, xb - .02, D + .03, D + .036, z - .07, z + .07, 'M_glow_hot', 0)); s.add([rbox(q - .02, q + .02, D + .03, D + .05, z - .24, z + .24, 'M_v_blued', .004) for q in (xa + (xb - xa) * (i + .5) / 6 for i in range(6))])

# ── furnaces, ingots, moulds
furnace(s, col(C, 'kiln_1'), mouth=-52, seed=3, number='num_01', ladder_at=95); furnace(s, col(C, 'kiln_2'), mouth=58, seed=4, number='num_02', ladder_at=-100)
for i in range(1, 7): ingots(s, col(C, f'ingot_s{i}'), seed=20 + i, hot=(0, 2, 0, 3, 0, 2)[i - 1])
mould_box(s, col(C, 'mould_1'), True, 5)
# Slag skip: a tipping bucket on its stand, half full of cold skulls.
x0, x1, y0, y1, z0, z1 = ext(col(C, 'skip_1')); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
s.add([hp.prism([(x0 + .02, D + .62), (x0 + .5, D + .2), (x1 - .5, D + .2), (x1 - .02, D + .62), (x1 - .02, D + 1.45), (x0 + .02, D + 1.45)], .09, at=(0, 0, z), plane='xy', mat='M_paint_white', bevel=.02, seg=1) for z in (z0 + .06, z1 - .06)])
for a, b in (((x0 + .04, D + .6), (x0 + .04, D + 1.45)), ((x1 - .04, D + .6), (x1 - .04, D + 1.45)), ((x0 + .04, D + .62), (x0 + .5, D + .22)), ((x1 - .04, D + .62), (x1 - .5, D + .22))): s.add(hp.strut((*a, cz), (*b, cz), z1 - z0 - .16, .06, 'M_paint_white', .006))
s.add([rbox(x0, x1, D + 1.4, D + 1.5, *q, 'M_v_blued', .02, seg=2) for q in ((z0, z0 + .12), (z1 - .12, z1))], [rbox(*q, D + 1.4, D + 1.5, z0 + .12, z1 - .12, 'M_v_blued', .02, seg=2) for q in ((x0, x0 + .12), (x1 - .12, x1))], [rbox(x0 + .2, x1 - .2, D, D + .14, *q, 'M_paint_dark', .02) for q in ((z0 + .1, z0 + .3), (z1 - .3, z1 - .1))], [rbox(x - .06, x + .06, D + .1, D + 1.4, *sorted((z, z + e * .05)), 'M_paint_dark', .012) for x in (x0 + .5, cx, x1 - .5) for z, e in ((z0, 1), (z1, -1))])
s.add(salt_heap(cx, D + 1.2, cz, 1.2, 1.0, .3, n=14, rough=.3), [skull((cx + rr.uniform(-.9, .9), D + 1.36, cz + rr.uniform(-.75, .75)), rr.uniform(.12, .3), rr) for _ in range(14)]); s.small(hp.decal('lbl_hot', (x0 + .82, D + 1.0, z1 + .001), (0, 0, 1), height=.3, offset=.008), hp.decal('num_04', (x1 - .85, D + .95, z1), (0, 0, 1), height=.5, offset=.008))

# ── ladles
P = (21.5, 11.6, .9, -9.6, -20.6); monorail(s, C, P); ladle(s, 1, C, 17.0); ladle(s, 2, C, -12.6)
for z, (a, b) in zip(P, (((-1.8, 14.5), (3.4, 16)), ((3.8, 5), (-4.2, 14)), ((-4, 7), (4.4, -5)), ((-3.6, -7), (3.8, -15.5)), ((-3.2, -18.4), (2.8, -16.4)))):
    for sx, (tx, tz) in ((-1, a), (1, b)):
        y = D + 6.05; s.add(rbox(sx * 5.2 - .05, sx * 5.2 + .05, y + .28, y + .75, z - .05, z + .05, 'M_paint_dark', .01)); flood(s, (sx * 5.2, y + .1, z), (tx, D, tz), .5, .34, size=2.9, watt=620, cone=88)

# ── bulkhead and blast door
for n in ('bulk_l', 'bulk_r'): bulkhead(s, *ext(col(C, n)), mat='M_paint_white')
x0, x1, y0, y1, z0, z1 = ext(col(C, 'bulk_top')); s.add(rbox(x0, x1, y0, y1, z0, z0 + .13, 'M_paint_white', .01), rbox(x0, x1, y0, y1, z1 - .13, z1, 'M_paint_white', .01)); door_frame(s, 1.7, D, D + 2.7, D + 5.55, z0, z1, 'M_paint_yellow', .18)
at, (w, h, d) = base('blast_door'); c = (at[0], at[1] + h / 2, at[2]); s.node('DYN_blast_door', door_panel(w - .02, h, d, 'M_paint_orange', 5, c), c, moved=True)
s.small(hp.decal('num_03', (0, D + 3.06, z1), (0, 0, 1), height=.46, offset=.006), hp.decal('vesper', (-4.4, D + 2.4, z1), (0, 0, 1), height=.66, offset=.008), hp.decal('exit', (2.35, D + 2.35, z1), (0, 0, 1), height=.3, offset=.006), hp.decal('lbl_hammer', (2.4, D + 1.5, z1 - .012), (0, 0, 1), height=.36, offset=.006), hp.decal('lbl_molten', (-2.4, D + 1.5, z1 - .012), (0, 0, 1), height=.36, offset=.006), *[stain(k, (x, D + 1.8, z1 - .012), (0, 0, 1), (.9, 2.2)) for k, x in (('leak_rust_1', -5.8), ('leak_rust_2', 4.6), ('leak_oil_1', 3.4), ('leak_oil_2', -3.3))], junction_box((6.2, D + 1.5, z1), (0, 0, 1), .6, .9, .22, 'M_paint_grey', 'lbl_voltage', .8))
for sx in (-1, 1): beacon(s, (sx * 2.3, D + 3.4, (z0 + z1) / 2), 'red'); bulkhead_lamp(s, (sx * 2.45, D + 2.85, z1), (0, 0, 1), 'white', size=1.6, watt=190); bulkhead_lamp(s, (sx * 5.2, D + 2.85, z1), (0, 0, 1), 'white', size=1.5, watt=150); bulkhead_lamp(s, (sx * 2.45, D + 2.85, z0), (0, 0, -1), 'white', size=1.4)
s.add([hp.tube([(sx * 6.6, D + .1, z1 + .12), (sx * 6.6, D + 3.0, z1 + .12), (sx * 4.6, D + 3.0, z1 + .12)], .06, 'M_galv', 8, fillet=.2) for sx in (-1, 1)], cable_tray((-6.8, D + 3.46, -24.1), (6.8, D + 3.46, -24.1), .3, 5))

# ── freight
at, _ = base('cont_s1'); put(container(at, 'M_box_oxide', 1, name='meridian', tag=2, number='num_04'))
for n, st, m in (('crate_s0', 'steel', 'M_box_oxide'), ('crate_s1', 'steel', 'M_paint_orange'), ('crate_s2', 'steel', 'M_box_oxide'), ('crate_s3', 'case', 'M_box_sand'), ('crate_s4', 'steel', 'M_paint_orange')): at, sz = base(n); put(crate(at, sz, st, m))
for x, z, sd in ((6.88, 24.4, -1), (-6.88, 16.9, 1), (-6.88, -1.2, 1), (6.88, 7.6, -1), (6.88, -11.6, -1), (-6.88, -11.2, 1), (6.88, -22.8, -1)): pole_lamp(s, x, z, h=3.0, side=sd)
for z in (18.0, 5.0, -5.5, -15.6): s.cable((-7.4, D + 6.6, z + 3), (7.4, D + 6.6, z - 3), .016, .5, sway=1.0)
s.export('convoy/slagcar.glb', samples=20, distance=2.4)
