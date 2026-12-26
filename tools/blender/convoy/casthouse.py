"""Cast house topside (Vesper, car V2): the Auditor's arena. Crane rails, low moulds, two slag pans; nothing above 1.3 m on the deck.  run.sh tools/blender/convoy/casthouse.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vkit, hp_lib as hp, math
from vkit import *
hp.reset(); s = VSet(); C = 'casthouse'; rr = random.Random(12); W = 8
def base(name): x0, x1, y0, y1, z0, z1 = ext(col(C, name)); return ((x0 + x1) / 2, y0, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0)

# ── deck: casting bays marked out between the runners
SL = cols(C, 'slag'); decking(s, -W, W, -32, 32, [hole(c) for c in SL], seed=91, colw=2.67, mats=(('M_tread', 5), ('M_v_plate', 4), ('M_v_scale', 1.6), ('M_rust', .4))); fascia(s, W, -32, 32, 1); fascia(s, -W, -32, 32, -1); end_edge(s, 32, -W, W, 1); end_edge(s, -32, -W, W, -1); rails(s, C)
for i, c in enumerate(SL): trough(s, c, 25 + i)
for i, m in enumerate(m for m in CAR[C]['markers'] if m['type'] == 'pour'): pour_mark(s, m, 20 + i)
for x, z in ((-2.2, 28.6), (2.6, 28.4), (6.6, 23.0), (-6.6, 16.0), (0, 13.4), (-.8, -4.2), (6.4, 5.6), (-6.4, -7.4), (.4, -28.6), (-6.4, -29.4)): s.small(drain(x, z))
for x, z, w in ((0, 25.4, 0), (5.8, 11.4, 90), (-1.2, -13.8, 0), (-5.8, -17.6, 90), (1.6, -30.2, 0)): s.small(hatch(x, z, yaw=w, w=1.1, d=1.1))
deck_wear(s, [(-6.8, 6.8, 10, 31), (-4, 4, -14, 14), (-6.8, 6.8, -31, -13)], n=52, seed=5, kinds=(('oil_1', 1.3), ('scorch', 2.0), ('scorch', 3.0), ('oil_2', 1.6), ('heat_2', .9), ('spatter_1', 1.2), ('spatter_2', 1.0)))
patches(s, [(-6.6, 6.6, 10, 31), (-4, 4, -13, 13), (-6.6, 6.6, -31, -13)], 26, 5); s.add([salt_heap(sx * 6.95, D, z, R.uniform(.25, .4), R.uniform(.7, 1.6), R.uniform(.06, .15)) for sx in (-1, 1) for z in (28.4, 19.2, 11, 1.6, -4.6, -15.4, -23.2, -30.2)])
s.small(hp.decal('vesper', (0, D, 22.2), (0, 1, 0), (0, 0, -1), height=1.35, offset=.006), hp.decal('num_02', (-5.4, D, 29.6), (0, 1, 0), (0, 0, -1), height=1.3, offset=.006), hp.decal('auditor', (0, D, -26.8), (0, 1, 0), (0, 0, -1), height=.62, offset=.006), [hp.decal('arrow', (0, D, z), (0, 1, 0), (-1, 0, 0), height=1.0, offset=.006) for z in (30.4, 14.6)], [hp.decal('keep_clear', (sx * 6.4, D, z), (0, 1, 0), (-sx, 0, 0), height=.34, offset=.006) for sx in (-1, 1) for z in (15, -1.5, -19)])
# Cooled runners: brick gutters under bars that cross the floor from the pans.
def runner(x0, x1, z0, z1, glow=None):
    along = x1 - x0 > z1 - z0; s.add(rbox(x0, x1, D - .02, D + .016, z0, z1, 'M_v_scale', .006, grid=.6)); L = max(x1 - x0, z1 - z0); n = round(L / .16)
    if glow: s.add(rbox(*glow[:2], D + .012, D + .019, *glow[2:], 'M_glow_hot', 0))
    s.add(kit.bars([((x0 + (x1 - x0) * (i + .5) / n - .03, x0 + (x1 - x0) * (i + .5) / n + .03, z0 + .02, z1 - .02) if along else (x0 + .02, x1 - .02, z0 + (z1 - z0) * (i + .5) / n - .03, z0 + (z1 - z0) * (i + .5) / n + .03)) for i in range(n)], D, D + .03, 'M_v_blued'))
runner(-4.15, -1.0, 6.3, 6.75, (-4.1, -2.4, 6.45, 6.6)); runner(1.2, 4.15, -9.8, -9.35, (2.6, 4.1, -9.65, -9.5)); runner(-1.45, -1.0, -8.0, 6.3); runner(-1.0, 1.2, -9.8, -9.35)

# ── crane rails: what the Auditor runs on. Inner face burnt ochre, so that the edge of the arena reads.
for sx in (-1, 1):
    x0, x1, y0, y1, z0, z1 = ext(col(C, 'track_l' if sx < 0 else 'track_r')); xc = sx * 7.6; q = lambda a, b: tuple(sorted((xc + sx * a, xc + sx * b)))
    s.add(rbox(*q(-.35, .4), D, D + .1, z0 + .02, z1 - .02, 'M_paint_dark', .014, grid=1.0), rbox(*q(-.29, .29), D + .1, D + .3, z0 + .02, z1 - .02, 'M_paint_white', .01, grid=.8), rbox(*q(-.35, .4), D + .28, D + .35, z0 + .02, z1 - .02, 'M_paint_dark', .012, grid=1.0), rbox(*q(-.1, .1), D + .35, D + .45, z0 + .3, z1 - .3, 'M_v_bright', .02, grid=1.0), rbox(*q(-.19, .19), D + .345, D + .375, z0 + .3, z1 - .3, 'M_v_scale', .006))
    s.add([rbox(*q(-.36, -.28), D + .02, D + .33, z - .035, z + .035, 'M_paint_dark', .006) for z in (z0 + .5 + i * 1.0 for i in range(int(z1 - z0)))]); s.small([bolts([(xc + e * .25, D + .35, z + f * .1) for e in (-1, 1) for f in (-1, 1)], r=.024, h=.03) for z in (z0 + 1 + i * 2.0 for i in range(int((z1 - z0) / 2)))])
    s.small([long_decals(o, 1.2) for o in stripes((xc - sx * .2905, D + .2, z1 - .1 if sx < 0 else z0 + .1), (xc - sx * .2905, D + .2, z0 + .1 if sx < 0 else z1 - .1), .17, (-sx, 0, 0), 'hazard')], [long_decals(o, 1.2) for o in stripes((sx * 6.98, D + .004, z1 - .6 if sx < 0 else z0 + .6), (sx * 6.98, D + .004, z0 + .6 if sx < 0 else z1 - .6), .3, (0, 1, 0), 'hazard')])
    for z, f in ((z0, 1), (z1, -1)): s.add(rbox(*q(-.3, .35), D, D + .44, *sorted((z, z + f * .22)), 'M_paint_yellow', .03), hp.cyl(.14, .26, at=(xc, D + .3, z + f * .33), axis='z', mat='M_rubber', verts=14, bevel=.03, seg=1))
    s.add(hp.tube([(sx * 8.12, D + .12, z0 + .3), (sx * 8.12, D + .12, z1 - .3)], .05, 'M_galv', 7), hp.tube([(sx * 8.1, D - .06, z0 + .3), (sx * 8.1, D - .06, z1 - .3)], .035, 'M_rubber', 6))
    for z in (24, 14, 4.5, -4.5, -14, -24):   # footlights on the outside of the rail, throwing light across the deck under the crane
        s.add(rbox(*sorted((sx * 8.02, sx * 8.32)), D - .1, D + .34, z - .3, z + .3, 'M_paint_dark', .03), rbox(*sorted((sx * 7.94, sx * 8.1)), D + .47, D + .72, z - .36, z + .36, 'M_paint_dark', .025), rbox(*sorted((sx * 7.93, sx * 7.945)), D + .5, D + .69, z - .32, z + .32, 'M_glow_white', 0), rbox(*sorted((sx * 8.0, sx * 8.12)), D + .3, D + .5, z - .06, z + .06, 'M_paint_dark', .01)); s.light((sx * 7.88, D + .6, z), 'white', dir=(-sx, 0, 0), size=2.4, watt=330, cone=140)

# ── moulds: the only cover
def mould_block(c, i):
    """Low ingot mould: ribbed cast walls, trunnions, a slot of metal still cooling along the top."""
    x0, x1, y0, y1, z0, z1 = ext(c); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; hot = i % 3 != 2; m = ('M_v_scale', 'M_paint_white', 'M_v_scale')[i % 3]
    s.add(rbox(x0 + .05, x1 - .05, y0 + .08, y1 - .1, z0 + .05, z1 - .05, m, 0, grid=.4), rbox(x0, x1, y0, y0 + .16, z0, z1, 'M_paint_dark', .03, seg=2)); e = .15
    for a in ((x0, x1, z0, z0 + e), (x0, x1, z1 - e, z1), (x0, x0 + e, z0 + e, z1 - e), (x1 - e, x1, z0 + e, z1 - e)): s.add(rbox(a[0], a[1], y1 - .15, y1, a[2], a[3], 'M_v_blued', .022, seg=2, grid=.5))
    s.add(slag_sheet(x0 + e - .01, x1 - e + .01, y1 - .055, z0 + e - .01, z1 - e + .01, .2) if hot else rbox(x0 + e - .01, x1 - e + .01, y1 - .1, y1 - .05, z0 + e - .01, z1 - e + .01, 'M_v_ash', 0, grid=.2)); s.add([crust((rr.uniform(x0 + .3, x1 - .3), y1 - .052, cz + rr.uniform(-.1, .1)), rr.uniform(.08, .16), rr) for _ in range(8 if hot else 3)])
    n = 5; s.add([rbox(x - .06, x + .06, y0 + .14, y1 - .14, *sorted((z, z + f * .055)), 'M_paint_dark', .014) for x in (x0 + .12 + (x1 - x0 - .24) * k / n for k in range(n + 1)) for z, f in ((z0, 1), (z1, -1))]); s.add([hp.cyl(.13, .1, at=(x, y0 + .66, cz), axis='x', mat='M_v_bright', verts=14, bevel=.015, seg=1) for x in (x0, x1)], [rbox(*sorted((x, x + f * .07)), y0 + .16, y1 - .15, cz - .2, cz + .2, 'M_paint_dark', .015) for x, f in ((x0, 1), (x1, -1))])
    for z, f in ((z1, 1), (z0, -1)): s.small([long_decals(o) for o in stripes((cx - f * 1.36, y0 + .085, z + f * .001), (cx + f * 1.36, y0 + .085, z + f * .001), .13, (0, 0, f), 'hazard')], hp.decal(('num_01', 'num_02', 'num_03', 'num_04')[i % 4], (cx, y0 + .62, z - f * .048), (0, 0, f), height=.24, offset=.006), stain('leak_rust_1', (cx + f * .8, y0 + .6, z - f * .049), (0, 0, f), (.4, .8)))
    s.small(stain('scorch', (cx, y0 + .003, cz), (0, 1, 0), 3.2, rr.uniform(0, 360)), [hp.tube([(x, y1 - .02, cz - .12), (x, y1 + .07, cz - .08), (x, y1 + .07, cz + .08), (x, y1 - .02, cz + .12)], .022, 'M_v_bright', 6, fillet=.03) for x in (x0 + .075, x1 - .075)])
for i in range(1, 12): mould_block(col(C, f'mould_{i}'), i)
# Ladle stands with a pot parked in each.
for n in ('stand_1', 'stand_2'):
    c = col(C, n); x, _, z = c['c']; r, h = c['r'], c['h']; s.add(hp.lathe([(r - .02, 0), (r, .02), (r, .12), (r - .1, .16), (r - .12, .7), (r - .02, .76), (r, .78), (r, .9), (r - .02, .92)], at=(x, D, z), mat='M_paint_dark', verts=28), hp.lathe([(0, .7), (r * .62, .72), (r * .74, .9), (r * .84, h - .02), (r * .84, h), (r * .72, h), (r * .7, h - .06), (r * .6, h - .3)], at=(x, D, z), mat='M_v_scale', verts=26), hp.cyl(r * .7, .02, at=(x, D + h - .12, z), mat='M_slag', verts=22, bevel=0)); s.add([hp.box((.12, .62, .1), at=(x + math.sin(a) * (r - .06), D + .43, z + math.cos(a) * (r - .06)), rot=(0, math.degrees(a), 0), mat='M_paint_yellow', bevel=.015, seg=1) for a in (i * math.pi / 4 for i in range(8))]); s.small(bolt_ring((x, D + .12, z), r - .05, 16, .03, .03), stain('scorch', (x, D + .003, z), (0, 1, 0), 4)); s.light((x, D + h + .1, z), 'orange', size=2.6, kind='flicker', watt=70)

# ── corner masts with floodlights, beyond the crane's travel
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * 8.35, sz * 31.3; s.add(rbox(*sorted((sx * 7.98, sx * 8.6)), 5.9, 6.2, z - .3, z + .3, 'M_paint_dark', .02)); lattice(s, x - .24, x + .24, z - .24, z + .24, 6.2, D + 7.4, 1.2, .07, 'M_paint_dark', .03); s.add(rbox(x - .8, x + .8, D + 7.4, D + 7.5, z - .3, z + .3, 'M_paint_dark', .015)); beacon(s, (x, D + 7.5, z), 'red', kind='blink', size=2.0)
        for k, (tx, tz) in enumerate(((sx * 1.5, sz * 21), (sx * -3, sz * 10))): flood(s, (x + (k - .5) * .9, D + 7.1, z - sz * .4), (tx, D, tz), .6, .42, size=3.2, watt=(1500, 3400)[k], cone=(80, 62)[k])
for sx in (-1, 1):
    for sz in (-1, 1): bulkhead_lamp(s, (sx * 2.4, D + 1.0, sz * 31.88 - sz * .06), (0, 0, -sz), 'white', size=1.3)
s.export('convoy/casthouse.glb', samples=20, distance=2.4)
