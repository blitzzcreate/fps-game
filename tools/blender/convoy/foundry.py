"""Foundry topside (Vesper, car V3): two drop hammers across the lane, casting floor, catwalks, overhead ladle.  run.sh tools/blender/convoy/foundry.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vkit, hp_lib as hp, math
from vkit import *
hp.reset(); s = VSet(); C = 'foundry'; put = lambda r: (s.add(r[0]), s.small(r[1])); U = D + 3.4; rr = random.Random(8)
def base(name): x0, x1, y0, y1, z0, z1 = ext(col(C, name)); return ((x0 + x1) / 2, y0, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)

# ── deck
SL = cols(C, 'slag'); decking(s, -7, 7, -28, 28, [hole(c) for c in SL], seed=81, mats=(('M_tread', 5), ('M_walkway', 1.4), ('M_v_plate', 2.4), ('M_v_scale', 1))); fascia(s, 7, -28, 28, 1); fascia(s, -7, -28, 28, -1); end_edge(s, 28, -7, 7, 1); end_edge(s, -28, -7, 7, -1); rails(s, C, skip=('cat_rail_1', 'cat_rail_2', 'cat_rail_3'))
for i, c in enumerate(SL): trough(s, c, 15 + i)
for i, m in enumerate(m for m in CAR[C]['markers'] if m['type'] == 'pour'): pour_mark(s, m, 10 + i)
for x, z in ((-6.2, 25.6), (6.2, 25.8), (-6.2, 10.2), (4.2, -4.4), (-1.6, -10.2), (6.2, -26.6)): s.small(drain(x, z))
for x, z, w in ((-1.4, 23.6, 0), (-3.4, 12.8, 90), (1.8, -8.8, 0), (-2.4, -26.4, 90)): s.small(hatch(x, z, yaw=w))
deck_wear(s, [(-6.4, 6.4, 18.6, 27), (-6.4, 4, 9.4, 14.4), (-6.4, 6.2, -10, 6), (-6.4, 6.4, -27, -15)], n=34, seed=5, kinds=(('oil_1', 1.1), ('scorch', 1.5), ('scorch', 2.2), ('oil_2', 1.4), ('heat_2', .8), ('spatter_1', 1.0), ('spatter_2', .8)))
s.small([hp.decal('arrow', (0, D, z), (0, 1, 0), (-1, 0, 0), height=.95, offset=.006) for z in (26.2, 20.2)], hp.decal('num_03', (-4.0, D, 26.4), (0, 1, 0), (0, 0, -1), height=1.2, offset=.006)); [s.small(paint_line((x, D, 27.6), (x, D, 18.6))) for x in (-2.2, 2.2)]
patches(s, [(-6, 6, 18.8, 27), (-6, 4, 9.4, 14.2), (1.6, 6, -9, 5), (-6, 6, -27, -15.6)], 16, 9)
s.add([salt_heap(x, D, z, R.uniform(.35, .7), R.uniform(.5, 1.0), R.uniform(.05, .12)) for x, z in ((-6.5, 22.4), (6.5, 19.4), (-6.5, 9.9), (6.4, -4.4), (-6.5, -15.2), (6.5, -23.2))])

# ── drop hammers
def hammer(i, tall):
    """Frame and hammer of one press. tall: the side blocks are full-height columns; otherwise they stop under the catwalks and only slim guides carry the crown."""
    n = f'press_{i}'; x0, x1, y0, y1, z0, z1 = ext(col(C, f'{n}_block_r')); hx0, hx1, hy0, hy1, hz0, hz1 = ext(col(C, n)); gx0, gx1, gy0, gy1, _, _ = ext(col(C, f'{n}_head')); zc = (z0 + z1) / 2; O, K = 'M_paint_white', 'M_paint_dark'
    for sx in (-1, 1):
        q = lambda a, b: tuple(sorted((sx * a, sx * b)))
        s.add(rbox(*q(x0 + .05, x1 - .05), D, y1 - .05, z0 + .05, z1 - .05, O, 0, grid=.7), rbox(*q(x0, x1), D, D + .3, z0, z1, K, .03, seg=2), rbox(*q(x0, x1), y1 - .22, y1, z0, z1, K, .03, seg=2))
        for x in (x0 + .16, (x0 + x1) / 2, x1 - .16): s.add([rbox(*q(x - .13, x + .13), D + .28, y1 - .2, *sorted((z, z + e * .09)), K, .014) for z, e in ((z0, 1), (z1, -1))])
        if tall:
            s.add([rbox(*q(x0, x1), D + 2.5, D + 2.72, *sorted((z, z + e * .08)), K, .014) for z, e in ((z0, 1), (z1, -1))])
            for z, e in ((z1, 1), (z0, -1)):   # what makes it work: accumulators, valve gear, a door
                s.add([hp.cyl(.2, 1.7, at=(sx * (x0 + .78 + k * .5), D + 3.75, z + e * -.06), mat=['M_paint_red', 'M_galv', 'M_galv'][k], verts=14, bevel=.09, seg=3) for k in range(3)], rbox(*q(x0 + .5, x0 + 2.1), D + 3.9, D + 3.98, *sorted((z - e * .1, z + e * .15)), 'M_steel', .01))
                f = z - e * .04; s.add(louvre((sx * (x0 + 2.95), D + 1.5, f), 1.1, 1.5, (0, 0, e), 9)); s.add(rbox(*q(x0 + 2.45, x0 + 3.45), D + .8, D + 2.2, *sorted((f + e * .008, f + e * .013)), 'M_glow_hot', 0)); s.light((sx * (x0 + 2.95), D + 1.5, z + e * .1), 'orange', dir=(0, 0, e), size=2.6, intensity=.8, kind='flicker', watt=110, cone=165)
                s.small(hp.decal('lbl_hammer', (sx * (x0 + .95), D + 1.6, f), (0, 0, e), height=.5, offset=.008), hp.decal('lbl_voltage', (sx * (x0 + 1.7), D + 1.6, f), (0, 0, e), height=.36, offset=.008), stain('leak_oil_1', (sx * (x0 + 1.4), D + 1.4, f), (0, 0, e), (1.1, 2.0)), stain('leak_rust_1', (sx * (x0 + 3.3), D + 3.6, f), (0, 0, e), (.9, 1.8)))
        else:
            for z, e in ((z1, 1), (z0, -1)): s.small(hp.decal('lbl_hammer', (sx * (x0 + .95), D + 1.7, z - e * .04), (0, 0, e), height=.5, offset=.008), stain('leak_oil_1', (sx * (x0 + 2.6), D + 1.5, z - e * .04), (0, 0, e), (1.1, 1.8)), junction_box((sx * (x0 + 2.7), D + 1.4, z - e * .05), (0, 0, e), .7, .9, .14, 'M_paint_grey', 'lbl_voltage'))
            s.add(plate(*q(x0 + .02, x1 - .02), y1 + .004, z0 + .02, z1 - .02, .8, 'M_walkway', .008, .02, 0)); [s.add(rbox(*q(x0, x0 + .5), y1, gy0 + .3, *sorted((z, z + e * .5)), O, .03, grid=.6), rbox(*q(x0 + .02, x0 + .48), y1, y1 + .14, *sorted((z - e * .02, z + e * .56)), K, .02)) for z, e in ((z0, 1), (z1, -1))]
        # Guide ways on the lane side: oiled steel, burnt stripes low down where people walk past.
        lane = sx * x0; s.add([rbox(*sorted((lane, lane - sx * .07)), D + .02, gy0, z - .16, z + .16, 'M_steel_clean', .012) for z in (hz0 + .35, hz1 - .35)], rbox(*sorted((lane, lane - sx * .03)), D + .3, min(y1, gy0) - .2, hz0 + .6, hz1 - .6, K, .01)); s.small([long_decals(o) for z, e in ((z1, 1), (z0, -1)) for o in stripes((sx * (x0 + .13), D + .05, z + e * .002), (sx * (x0 + .13), D + 2.5, z + e * .002), .24, (0, 0, e), 'hazard')])
        for z, e in ((z1, 1), (z0, -1)):   # warning lamps that the runtime switches with the cycle
            s.add(hp.box((.5, .42, .12), at=(sx * (x0 + .36), D + 2.95, z + e * .04), mat=K, bevel=.03, seg=1), hp.cyl(.15, .06, at=(sx * (x0 + .36), D + 2.95, z + e * .11), axis='z', mat='M_paint_red', verts=16, bevel=.02, seg=1), hp.lathe([(.17, 0), (.2, .02), (.2, .2)], at=(sx * (x0 + .36), D + 2.95, z + e * .1), axis='z', rot=(0, 0 if e > 0 else 180, 0), mat=K, verts=16)); s.light((sx * (x0 + .36), D + 2.95, z + e * .2), 'red', name=n, dir=(0, 0, e), size=4.6, intensity=1.6, kind='alarm')
    # Crown with the steam cylinder.
    s.add(rbox(gx0, gx1, gy0 + .06, gy1 - .06, z0 + .06, z1 - .06, O, 0, grid=.8), [rbox(gx0, gx1, y, y + .16, z0, z1, K, .02) for y in (gy0, gy1 - .16)], [rbox(x - .08, x + .08, gy0 + .1, gy1 - .1, *sorted((z, z + e * .07)), K, .012) for x in (-2.8, -1.4, 0, 1.4, 2.8) for z, e in ((z0, 1), (z1, -1))])
    s.small([hp.decal('vesper' if i == 1 else 'auditor', (0, gy0 + .7, z - e * .055), (0, 0, e), height=.72 if i == 1 else .3, offset=.008) for z, e in ((z1, 1), (z0, -1))], [long_decals(o) for z, e in ((z1, 1), (z0, -1)) for o in stripes((-2.8 * e, gy0 + .08, z + e * .002), (2.8 * e, gy0 + .08, z + e * .002), .15, (0, 0, e), 'hazard')])
    s.add(hp.lathe([(.95, 0), (.95, .16), (.74, .2), (.72, 2.4), (.8, 2.46), (.8, 2.66), (.5, 2.8), (0, 2.84)], at=(0, gy1 - .02, zc), mat='M_v_scale', verts=26), *[hp.lathe([(.73, -.05), (.79, -.04), (.79, .04), (.73, .05)], at=(0, gy1 + q, zc), mat='M_v_blued', verts=26) for q in (.7, 1.3, 1.9)], [hp.cyl(.24, .9, at=(sx * 1.7, gy1 + .42, zc), mat='M_paint_dark', verts=16, bevel=.03, seg=1) for sx in (-1, 1)]); s.small(bolt_ring((0, gy1 + .14, zc), .85, 14, .05, .06))
    for sx in (-1, 1): pipe(s, [(sx * .7, gy1 + 2.1, zc), (sx * 2.5, gy1 + 2.1, zc), (sx * 2.5, gy1 + .1, zc)] if not tall else [(sx * .7, gy1 + 2.1, zc), (sx * 3.6, gy1 + 2.1, zc), (sx * 3.6, y1 - .1, zc)], .13, 'M_lagging', every=2.2)
    s.emit('steam', (.5, gy1 + 2.8, zc), scale=.9, every=3.4, dir=[.2, 1, .5])
    # Anvil: flush, scarred, ringed with stripes.
    s.add(rbox(-2.55, 2.55, D - .02, D + .02, hz0 + .05, hz1 - .05, 'M_v_blued', .01, grid=.5)); [s.add(rbox(-2.6 + a, -2.6 + a + .05, D + .015, D + .026, hz0 + .1, hz1 - .1, 'M_v_scale', .003)) for a in (.9, 1.8, 2.6, 3.4, 4.3)]
    for z, e in ((hz1 + .24, 1), (hz0 - .24, -1)): s.small([long_decals(o) for o in stripes((-2.6 * e, D + .005, z), (2.6 * e, D + .005, z), .42, (0, 1, 0), 'hazard')])
    s.small([hp.decal('keep_clear', (0, D, z), (0, 1, 0), (0, 0, -1), height=.34, offset=.007) for z in (hz1 + .75,)], stain('heat_2', (rr.uniform(-1, 1), D + .021, zc), (0, 1, 0), 1.6), stain('scorch', (rr.uniform(-1.4, 1.4), D + .022, zc + .4), (0, 1, 0), 2.0), stain('spatter_1', (1.4, D + .023, zc - .5), (0, 1, 0), 1.2), stain('spatter_2', (-1.5, D + .023, zc + .2), (0, 1, 0), 1.4))
    # The hammer itself, up. Rods run on into the cylinder.
    cy = (hy0 + hy1) / 2; h = [rbox(hx0 + .06, hx1 - .06, hy0 + .5, hy1 - .04, hz0 + .06, hz1 - .06, O, 0, grid=.6), rbox(hx0 + .02, hx1 - .02, hy0 + .16, hy0 + .56, hz0 + .02, hz1 - .02, 'M_v_scale', .03, seg=2, grid=.6), rbox(hx0 + .1, hx1 - .1, hy0, hy0 + .2, hz0 + .1, hz1 - .1, 'M_v_blued', .03, seg=2, grid=.5), rbox(hx0, hx1, hy1 - .24, hy1, hz0, hz1, K, .03, seg=2)]
    h += [rbox(x - .11, x + .11, hy0 + .5, hy1 - .2, *sorted((z, z + e * .07)), K, .016) for x in (-2.45, -1.2, 1.2, 2.45) for z, e in ((hz0, 1), (hz1, -1))] + [rbox(*sorted((sx * 2.58, sx * 2.82)), hy0 + .3, hy1 - .1, z - .24, z + .24, 'M_v_scale', .02) for sx in (-1, 1) for z in (hz0 + .35, hz1 - .35)]
    for z, e in ((hz1, 1), (hz0, -1)): h += [long_decals(o) for o in stripes((-2.5 * e, hy0 + .36, z - e * .016), (2.5 * e, hy0 + .36, z - e * .016), .34, (0, 0, e), 'hazard')] + [hp.decal('lbl_hammer', (0, hy0 + 1.35, z - e * .056), (0, 0, e), height=.6, offset=.006), hp.decal('leak_oil_1', (-1.8, hy0 + 1.4, z - e * .055), (0, 0, e), height=1.5, width=.8, offset=.006), hp.decal('leak_rust_2', (1.9, hy0 + 1.4, z - e * .055), (0, 0, e), height=1.5, width=.8, offset=.006)]
    h += [hp.cyl(.36, 2.75, at=(0, hy1 + 1.3, zc), mat='M_steel_clean', verts=22, bevel=0), hp.cyl(.58, .2, at=(0, hy1 + .08, zc), mat='M_v_scale', verts=22, bevel=.03, seg=1), *[hp.cyl(.12, 2.75, at=(sx * 1.7, hy1 + 1.3, zc), mat='M_steel_clean', verts=12, bevel=0) for sx in (-1, 1)]]; h += bolts([(x, hy1, z) for x in (-2.3, -1.1, 1.1, 2.3) for z in (hz0 + .3, hz1 - .3)], r=.07, h=.09)
    s.node(f'DYN_{n}', h, (0, cy, zc), moved=True); s.lamp((0, D + 2.2, zc), 60, r=.3)   # a little light under the hammer, so that the anvil reads
hammer(1, True); hammer(2, False)

# ── catwalks, stairs, posts
for n in ('stairs_r', 'stairs_l', 'stairs_r2'): c = col(C, n); put(stairs(c['c'][0], c['s'][0], c['run'], (True, True)))
for n in ('catwalk_r', 'catwalk_x', 'catwalk_l'): x0, x1, y0, y1, z0, z1 = ext(col(C, n)); s.add(catwalk(x0, x1, z0, z1, y1))
for n in ('cat_rail_1', 'cat_rail_2', 'cat_rail_3'): x0, x1, y0, y1, z0, z1 = ext(col(C, n)); s.add(railing(((x0 + x1) / 2, y0, z1), ((x0 + x1) / 2, y0, z0), y1 - y0))
for a, b in (((6.76, U, 7.1), (6.76, U, -17.3)), ((-6.76, U, -6.65), (-6.76, U, -17.3)), ((4.66, U, -6.64), (-6.72, U, -6.64)), ((4.66, U, -8.56), (-4.66, U, -8.56))): s.add(railing(a, b, 1.0, 1.7))
for c in cols(C, 'pillar'):
    x0, x1, y0, y1, z0, z1 = ext(c); xm, zm = (x0 + x1) / 2, (z0 + z1) / 2; s.add(rbox(x0 + .06, x1 - .06, y0, y1, z0, z1, 'M_paint_grey', 0), rbox(x0, x0 + .06, y0, y1, z0, z1, 'M_paint_grey', .008), rbox(x1 - .06, x1, y0, y1, z0, z1, 'M_paint_grey', .008), hp.box((.34, .025, .34), at=(xm, y0 + .012, zm), mat='M_paint_grey', bevel=.005, seg=1)); q = 1 if x0 > 0 else -1; s.add(hp.tube([(xm + q * .1, y1 - .7, zm), (xm + q * .8, y1 - .02, zm)], .035, 'M_paint_grey', 6)); s.small(stripes((xm, D + .3, z1 + .002), (xm, D + 1.5, z1 + .002), .18, (0, 0, 1), 'hazard_short'))
s.add([rbox(6.72, 6.8, D, U - .2, z - .05, z + .05, 'M_paint_grey', .008) for z in (5.4, -1, -9.6)], [rbox(-6.8, -6.72, D, U - .2, z - .05, z + .05, 'M_paint_grey', .008) for z in (-6.8, -9.6)]); s.add(cable_tray((4.95, U - .32, 7), (4.95, U - .32, -10.6), .2, 4))
for x, z in ((5.75, 3.2), (5.75, -4.4), (0, -7.6), (-5.75, -9.2), (3.0, -7.6)): hanging_lamp(s, (x, U - .2, z), .5, 'white', size=1.8); s.lamp((x, U - .95, z), 85)

# ── ladle, roof over the casting floor
P = (12.6, 1.6, -9.2); monorail(s, C, P); ladle(s, 1, C, 9.5, w=4.6); ry = D + 9.9
for z in P:   # rafters on the portals, half the sheeting gone
    s.add([rbox(sx * 7.5 - .07, sx * 7.5 + .07, D + 8.3, ry - .7, z - .07, z + .07, 'M_paint_dark', .012) for sx in (-1, 1)], hp.beam((-7.7, ry - .75, z), (0, ry + .1, z), .16, .22, mat='M_paint_dark'), hp.beam((7.7, ry - .75, z), (0, ry + .1, z), .16, .22, mat='M_paint_dark')); s.add([hp.tube([(sx * 7.4, ry - .8, z), (0, ry - .8, z)], .04, 'M_paint_dark', 6) for sx in (-1, 1)])
for x, y in ((-7.3, ry - .58), (-4.9, ry - .3), (-2.5, ry - .03), (0, ry + .22), (2.5, ry - .03), (4.9, ry - .3), (7.3, ry - .58)): s.add(rbox(x - .05, x + .05, y - .07, y + .07, -10.4, 13.8, 'M_paint_dark', 0))
prof = corr(1.86, .23, .04)
for i in range(13):
    for sx in (-1, 1):
        for k in range(3):
            if rr.random() < .36: continue
            z = -9.6 + i * 1.88; xa, xb = sx * (.1 + k * 2.5), sx * (2.68 + k * 2.5); ya, yb = ry + .33 - (.1 + k * 2.5) * .11, ry + .33 - (2.68 + k * 2.5) * .11; m = rr.choice(['M_paint_white', 'M_paint_white', 'M_rust', 'M_paint_dark']); o = mesh([(x, y - d, z + a) for x, y in ((xa, ya), (xb, yb)) for a, d in prof], [(j, j + 1, len(prof) + j + 1, len(prof) + j) for j in range(len(prof) - 1)], m, sharp=20, fix=True); s.add(o); s.add(mesh([(x, y - d - .012, z + a) for x, y in ((xa, ya), (xb, yb)) for a, d in prof], [(j, len(prof) + j, len(prof) + j + 1, j + 1) for j in range(len(prof) - 1)], 'M_paint_dark', sharp=20))
for z, sd in ((12.6, 1), (1.6, 1), (-9.2, 1)):
    for sx in (-1, 1): y = D + 7.05; s.add(rbox(sx * 5.4 - .05, sx * 5.4 + .05, y + .28, y + .75, z - .05, z + .05, 'M_paint_dark', .01)); flood(s, (sx * 5.4, y + .1, z), (sx * 1.6, D, z + (-4.5 if z > 0 else 4.5) * (1 if sx > 0 else .55)), .5, .34, size=2.9, watt=760, cone=92)

# ── cover, moulds, kiln with its spout
for i, (n, hot) in enumerate((('ingot_f0', 0), ('ingot_f1', 2), ('ingot_f2', 0), ('ingot_f3', 3), ('ingot_f4', 2), ('ingot_f5', 0))): ingots(s, col(C, n), seed=40 + i, hot=hot)
mould_box(s, col(C, 'mould_f1'), True, 6); furnace(s, col(C, 'kiln_f1'), mouth=0, seed=8, number='num_03', ladder_at=180)
for n, st, m in (('crate_f0', 'steel', 'M_box_oxide'), ('crate_f1', 'steel', 'M_paint_orange'), ('crate_f2', 'steel', 'M_box_oxide'), ('crate_f3', 'case', 'M_box_sand'), ('crate_f4', 'steel', 'M_paint_orange')): at, sz = base(n); put(crate(at, sz, st, m))
m = mark(C, 'pour_f4')['p']; k = Vector((0, 0, -22.6)); d = (Vector((m[0], 0, m[2])) - k); L = d.length; d.normalize(); a, b = k + d * 1.45 + Vector((0, D + 3.95, 0)), Vector((m[0], D + 3.45, m[2])) - d * .12
s.add(sweep([a, b], [(-.3, .22), (-.24, .22), (-.16, -.02), (.16, -.02), (.24, .22), (.3, .22), (.2, -.12), (-.2, -.12)], 'M_v_scale', closed_prof=True), sweep([a, b], [(-.19, .03), (.19, .03)], 'M_glow_hot'), hp.box((.5, .55, .3), at=tuple(a + Vector((0, .05, 0))), rot=(0, math.degrees(math.atan2(d.x, d.z)), 0), mat='M_v_blued', bevel=.03, seg=1), hp.tube([tuple(a.lerp(b, .75) - Vector((0, .1, 0))), tuple(k + d * 1.5 + Vector((0, D + 2.7, 0)))], .05, 'M_paint_dark', 7)); s.tag('spout_pour_f4', tuple(b + d * .06)); s.light(tuple(b + Vector((0, .3, 0))), 'amber', name='spout_pour_f4', kind='alarm', size=2.4); s.lamp(tuple(a.lerp(b, .6) + Vector((0, .5, 0))), 60, r=.3)

# ── lamps
for x, z, sd in ((6.88, 26.8, -1), (-6.88, 26.8, 1), (-6.88, 20.4, 1), (-6.88, 9.4, 1), (-6.88, -.4, 1), (6.88, -26.6, -1), (-6.88, -26.8, 1)): pole_lamp(s, x, z, h=3.0, side=sd)
for x, z, t in ((-2.7, 18.0, (-1.5, 24)), (2.7, 18.0, (3, 23)), (-2.7, 15.0, (-3, 10)), (2.7, 15.0, (1, 10.5)), (-2.6, -14.0, (-3.4, -20)), (2.6, -14.0, (3.2, -20)), (-2.6, -11.0, (-3, -5)), (2.6, -11.0, (2.6, -5.5))): e = 1 if t[1] > z else -1; flood(s, (x, D + 6.62, z + e * .3), (t[0], D, t[1]), .46, .32, size=2.7, watt=560, cone=95)
s.export('convoy/foundry.glb', samples=20, distance=2.4)
