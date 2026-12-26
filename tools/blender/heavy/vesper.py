"""The Vesper's prime mover (car V1): a black iron fortress round a row of furnaces, three stacks, a slit-eyed bridge, and the balcony with the emergency brake.
Run: tools/blender/run.sh tools/blender/heavy/vesper.py [--fast]     Walls are built with hv/parts, the rest and the baked lamp light with convoy/vkit."""
import math, os, random, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '../convoy')]
import vkit, hp_lib as hp, hv, parts as pt
from vkit import *
from hv import Kit, V, TAU, arc, cuts, lerp
hp.reset(5); s = VSet(); C = 'vesper'; k = Kit(5); rr = random.Random(6); put = lambda r: (s.add(r[0]), s.small(r[1]))
RED, GREY, DARK, RUST2, YEL, SD, ST = 'M_paint_white', 'M_paint_grey', 'M_paint_dark', 'M_paint_orange', 'M_paint_yellow', 'M_steel_dark', 'M_steel'; UP, FWD = (0, 1, 0), (0, 0, -1)
X, Y1, YR, Z0, Z1 = 6.2, 14.9, 16.5, -18.0, 19.0       # wall plane, top of the wall, roof, front and rear of the house
FR = [19, 13.7, 8.4, 3.1, -2.2, -7.5, -12.8, -18]
def dial(r):
    """Gauge with a cream face; the needle sits in the red."""
    k.cyl(SD, r, .05, (0, 0, .025), 'z', 18, .008); k.cyl('M_v_dial', r * .84, .004, (0, 0, .051), 'z', 18, 0, hide='a'); [k.box('M_dark', (r * .05, r * .16, .002), (r * .68 * math.sin(q), r * .68 * math.cos(q), .054), rot=(0, 0, -math.degrees(q)), ch=0) for q in (math.radians(a) for a in range(-130, 131, 26))]; q = math.radians(rr.uniform(70, 125)); k.box('M_glow_red', (r * .06, r * .7, .003), (r * .3 * math.sin(q), r * .3 * math.cos(q), .057), rot=(0, 0, -math.degrees(q)), ch=0)
def lamp(p, d, r=.24, size=2.4, watt=0, cone=90, square=False):
    with k.at(p, normal=d): pt.flood(k, r, square=square); pt.lamp_yoke(k, r)
    q = V(p) + V(d).normalized() * .08; s.light(tuple(q), 'white', dir=tuple(d), size=size, watt=watt, cone=cone)
def fire(x, y, z, n, w, h, bars=5, watt=160, size=3.4, mat=SD):
    """Furnace grate on a wall: cast frame, glowing bed behind heavy bars."""
    with k.at((x, y, z), normal=n):
        pt.framed(k, 'M_v_blued', w, h, .16, .14, ch=.03); k.quad('M_fire', (-w / 2, -h / 2, .01), (w / 2, -h / 2, .01), (w / 2, h / 2, .01), (-w / 2, h / 2, .01))
        for i in range(bars): q = lerp(-w / 2, w / 2, (i + .5) / bars); k.box(mat, (.075, h, .07), (q, 0, .07), ch=.015, hide='tb')
        k.box(mat, (w, .08, .09), (0, 0, .1), ch=.015, hide='lr'); k.bolts(ST, [(a * (w / 2 + .08), b * (h / 2 + .08), .14) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b], .035, .03, washer=False); k.decal('scorch', (0, h / 2 + .55, .02), 1.3, w * 1.15)
    p = V((x, y, z)) + V(n) * .25; s.light(tuple(p), 'orange', dir=n, size=size, kind='flicker', intensity=.9, watt=watt, cone=165)

# ── balcony deck and side walks
decking(s, -7, 7, 19, 28, seed=31); fascia(s, 7, -28, 28, 1); fascia(s, -7, -28, 28, -1); end_edge(s, 28, -7, 7, 1); rails(s, C); s.add(rbox(-6.9, 6.9, 6.42, 6.94, -28, 19, 'M_paint_dark', 0, grid=2.5))
for sx in (-1, 1): s.add(catwalk(*sorted((sx * 6.2, sx * 7)), -28, 19, D, .2)); s.add(railing((sx * 6.9, D, 18.2), (sx * 6.9, D, -27.6), 1.05, 2.4))
deck_wear(s, [(-6.4, 6.4, 20.6, 27.4)], n=14, seed=5, kinds=(('oil_1', 1.1), ('scorch', 2.0), ('oil_2', 1.4), ('spatter_1', .9))); patches(s, [(-6, 6, 21, 27.4)], 5, 3)
[s.small(paint_line((x, D, 27.5), (x, D, 21.4), .1)) for x in (-1.3, 1.3)]; s.small(hp.decal('arrow', (0, D, 24.4), (0, 1, 0), (-1, 0, 0), height=1.0, offset=.006), hp.decal('num_01', (-4.2, D, 25.8), (0, 1, 0), (0, 0, -1), height=1.3, offset=.006))
c = col(C, 'crate_v1'); put(crate((c['c'][0], D, c['c'][2]), c['s'], 'steel', 'M_box_oxide')); ingots(s, col(C, 'ingot_v1'), 61, 2)

# ── house sides
for sx in (-1, 1):
    with k.flip('x', sx < 0):
        with k.at((X, 0, 0), normal=(1, 0, 0)):   # local x runs forward (-z), y is height
            FH = [(-z - 1.5, -z + 1.5, 9.4, 11.2) for z in (11.05, 5.75, .45, -4.85, -10.15)]; pt.wall(k, -Z1, -Z0, 7, Y1, RED, holes=FH, cols=2.65, rows=2.0, ys=[7, 8.6, 9.4, 11.2, 12.6, Y1], alt=lambda x, y: DARK if y < 9.4 or y > 12.6 else None, seed=17 + sx, rivet=.45, g=0, r=.022); k.quad(SD, (-Z1, 7, -.3), (-Z0, 7, -.3), (-Z0, Y1, -.3), (-Z1, Y1, -.3))
            k.box(DARK, (12.4, 2.3, .1), (1.2, 13.4, .5), ch=.03); k.decal('vesper', (1.2, 13.4, .555), 2.0)
            with k.at((1.2, 13.4, .5)): pt.framed(k, SD, 12.3, 2.2, .1, .11)
            for x in (-4, -.6, 2.8, 6.4): k.box(SD, (.1, 1.9, .42), (x, 13.4, .24), ch=0)
            for y, r, m in ((7.5, .15, 'M_lagging'), (7.95, .09, 'M_galv'), (8.25, .06, 'M_rust')): pt.pipe(k, m, [(-18.2, y, .26), (17.4, y, .26)], r, 10, flanges=(3, 10, 17, 24, 31), fmat=SD)
            for x in cuts(-18, 17, 2.65): k.box(SD, (.06, 1.0, .34), (x, 7.9, .17), ch=0, hide='k')
            for x, y, h, n in ((-15.6, 12.2, 2.4, 'leak_rust_1'), (-7.6, 9.0, 1.5, 'leak_oil_1'), (-2.2, 12.2, 2.0, 'leak_rust_2'), (3.0, 9.0, 1.4, 'leak_oil_2'), (9.0, 12.3, 2.2, 'leak_rust_1'), (14.6, 12.0, 2.6, 'leak_oil_1')): k.decal(n, (x, y - h * .2, .04), h, h * .55)
            for x, n in ((-17.2, 'lbl_hot'), (-8.3, 'lbl_molten'), (7.6, 'lbl_hot'), (15.6, 'lbl_voltage')): k.decal(n, (x, 10.4, .04), .5)
        for i, z in enumerate(FR):   # buttresses with a kink over the roof edge
            e = z + (-.14 if i == 0 else .14 if i == len(FR) - 1 else 0); k.box(DARK, (.42, Y1 - 7, .3), (X + .21, (7 + Y1) / 2, e), ch=.03, hide='lb'); k.box(SD, (.06, Y1 - 7, .52), (X + .42, (7 + Y1) / 2, e), ch=.012, hide='b'); pt.bar(k, DARK, (X + .2, Y1 - .05, e), (5.0, YR + .02, e), .3, .4, .02); pt.gusset(k, DARK, (X + .02, D, e), (X + .75, D, e), (X + .02, D + 1.2, e), .05)
        for i, (a, b) in enumerate(zip(FR, FR[1:])):
            pt.plated(k, RED if i % 3 else DARK, ((X, Y1, a - .2), (X, Y1, b + .2), (5.0, YR, b + .2), (5.0, YR, a - .2)), 2, 1, rivet=.5, seed=40 + i, g=0)
        pt.railing(k, (4.95, YR, 19), (4.95, YR, -18), h=.95, post=2.6, toe=False)
    for z in (11.05, 5.75, .45, -4.85, -10.15): fire(sx * (X - .06), 10.3, z, (sx, 0, 0), 3.0, 1.8, 7, watt=210)
    for z in (16.3, 3.1, -7.5, -15.4): bulkhead_lamp(s, (sx * (X + .03), 12.0, z), (sx, 0, 0), 'white', size=1.5)

# ── rear wall: what you walk towards at the end of the game
with k.at((0, 0, Z1), normal=(0, 0, 1)):
    FH = [(-4.95, -2.45, 7.9, 10.1), (2.45, 4.95, 7.9, 10.1)]; pt.wall(k, -X, X, 7, Y1, RED, holes=FH, ys=[7, 7.9, 10.1, 11.4, 13.2, Y1], cols=1.7, rows=1.3, alt=lambda x, y: DARK if y < 7.9 or abs(x) < 1.9 and y < 11.4 else None, seed=2, rivet=.3, g=0); k.quad(SD, (-X, 7, -.4), (X, 7, -.4), (X, Y1, -.4), (-X, Y1, -.4))
    pt.plated(k, DARK, ((-X, Y1 + .02, 0), (X, Y1 + .02, 0), (5.0, YR, 0), (-5.0, YR, 0)), 5, 1, rivet=.4, seed=77, g=0); k.box(DARK, (12.5, .22, .3), (0, Y1, .1), ch=.03)
    for x in (-5.7, -2.05, 2.05, 5.7): yt_ = Y1 - .1 if abs(x) > 3 else 13.2; k.box(DARK, (.34, yt_ - 7, .24), (x, (7 + yt_) / 2, .12), ch=.03, hide='kb'); k.bolts(ST, [(x + a * .11, y, .24) for a in (-1, 1) for y in cuts(7.6, yt_ - .3, .75)], .032, .026, washer=False)
    # The boiler door in the middle, over the console.
    R0 = 1.5
    with k.at((0, 11.55, 0)):
        k.lathe('M_v_blued', [(R0 + .32, 0), (R0 + .32, .2), (R0 + .26, .27, 1), (R0 + .04, .27, 1), (R0, .2)], axis='z', n=40); k.lathe(SD, [(R0, .14), (R0 * .96, .3, .6), (R0 * .7, .42), (R0 * .34, .5), (0, .52)], axis='z', n=40); k.bolts(ST, [((R0 + .17) * math.cos(q), (R0 + .17) * math.sin(q), .27) for q in (TAU * i / 24 for i in range(24))], .055, .05, washer=False)
        for i in range(8): q = TAU * (i + .5) / 8; pt.bar(k, DARK, (.35 * math.cos(q), .35 * math.sin(q), .52), ((R0 - .06) * math.cos(q), (R0 - .06) * math.sin(q), .33), .11, .1)
        k.tube('M_v_bright', [(.62 * math.cos(q), .62 * math.sin(q), .74) for q in (TAU * i / 20 for i in range(20))], .035, 8, closed=True); [k.tube('M_v_bright', [(0, 0, .74), (.62 * math.cos(q), .62 * math.sin(q), .74)], .022, 6, caps=False) for q in (TAU * i / 5 for i in range(5))]; k.cyl(SD, .12, .3, (0, 0, .64), 'z', 14, .02)
        for y in (-.8, .8): k.box(DARK, (.6, .24, .2), (-R0 - .3, y, .22), ch=.03); k.cyl(SD, .09, .34, (-R0 - .5, y, .27), 'y', 12, .01)
        for i in range(16): q = TAU * i / 16; k.cyl('M_glow_hot', .05, .02, ((R0 - .13) * math.cos(q), (R0 - .13) * math.sin(q), .27), 'z', 8, 0, hide='a')
    k.decal('vesper', (0, 14.05, .03), 1.25); k.decal('brake', (0, 9.55, .035), .42); k.decal('hazard', (0, 9.18, .035), .16, 3.3, u=(0, .55)); k.decal('auditor', (3.62, 12.5, .035), .19); k.decal('num_01', (-4.0, 12.4, .035), .8)
    for x, y, n in ((-3.0, 11.0, 'lbl_molten'), (4.3, 11.0, 'lbl_hot'), (-1.45, 8.5, 'lbl_plain')): k.decal(n, (x, y, .04), .4)
    for x, y, h, n in ((-5.0, 13.6, 1.9, 'leak_rust_1'), (3.0, 13.6, 1.5, 'leak_rust_2'), (5.1, 13.3, 2.2, 'leak_oil_1'), (-2.8, 7.7, 1.1, 'leak_oil_2')): k.decal(n, (x, y, .045), h, h * .5)
    for x0 in (-1.0, 1.0): pt.pipe(k, 'M_v_brass', [(x0, 7.6, .1), (x0, 9.0, .1), (x0 * 1.7, 9.7, .1), (x0 * 1.95, 13.4, .1)], .05, 8)
    for i, (x, y) in enumerate(((-.75, 8.95), (-.38, 8.72), (0, 8.95), (.38, 8.72), (.75, 8.95))):
        with k.at((x, y, .03)): dial(.15 if i % 2 == 0 else .11)
    pt.pipe(k, 'M_lagging', [(-5.3, 7.2, .3), (-5.3, 13.9, .3), (-4.4, 14.6, .3), (-4.4, 15.4, -.4)], .2, 12, flanges=(1.6, 4.6), clamps=(3,)); pt.pipe(k, 'M_galv', [(5.35, 7.2, .3), (5.35, 14.3, .3), (4.4, 15.6, -.2)], .14, 10, flanges=(1.2, 5), clamps=(3,))
for x in (-3.7, 3.7): fire(x, 9.0, Z1 - .06, (0, 0, 1), 2.5, 2.2, 6, watt=420, size=4.4)
for sx in (-1, 1): k.box(DARK, (.8, 3, .56), (sx * 6.6, 8.5, 18.7), ch=.03); lamp((sx * 2.05, 13.3, 19.55), (sx * -.12, -.86, .55), .26, 2.8, 520, 95); lamp((sx * 5.6, 14.4, 19.5), (sx * -.3, -.8, .7), .26, 2.8, 620, 90); beacon(s, (sx * 1.9, YR + .08, 18.8), 'red')

# ── the brake: desk with gauges, warning lamps and the lever
x0, x1, y0, y1, z0, z1 = ext(col(C, 'brake_console')); cz = (z0 + z1) / 2
k.box(DARK, (x1 - x0, .16, z1 - z0), (0, D + .08, cz), ch=.03); k.box(RED, (x1 - x0 - .12, .72, z1 - z0 - .14), (0, D + .52, cz), ch=.03); [k.box(DARK, (.12, .8, z1 - z0 - .02), (x, D + .5, cz), ch=.03) for x in (x0 + .06, x1 - .06)]
with k.at((0, D + 1.02, cz + .05), rot=(24, 0, 0)):   # sloped desk facing the player
    k.box('M_v_blued', (x1 - x0, .1, .92), (0, 0, 0), ch=.025)
    with k.at((0, .05, 0), normal=UP, up=FWD):
        for x, y, r in ((-.86, .2, .13), (-.56, .2, .13), (.56, .2, .13), (.86, .2, .13)):
            with k.at((x, y, 0)): dial(r)
        for i, g in enumerate(('red', 'red', 'amber', 'amber')): x = (-.86, -.68, .68, .86)[i]; k.cyl(SD, .055, .03, (x, -.14, .015), 'z', 12, .005); k.cyl(f'M_glow_{g}', .04, .03, (x, -.14, .035), 'z', 12, .008)
        k.slab(SD, .56, .8, .03, 0, 0, 0, ch=.01); k.box('M_dark', (.12, .64, .01), (0, 0, .03), ch=0); k.hazard((-.24, .37, .034), (.24, .37, .034), .06, (0, 0, 1)); k.hazard((.24, -.37, .034), (-.24, -.37, .034), .06, (0, 0, 1)); k.decal('brake', (0, -.3, .035), .06)
k.decal('brake', (0, D + .5, z1 - .065), .2); k.decal('hazard', (0, D + .18, z1 + .001), .12, 2.0, u=(0, .5))

for sx in (-1, 1):
    with k.at((sx * 1.45, D + 2.95, Z1 + .03)): k.box(DARK, (.3, .3, .12), (0, 0, .06), ch=.03); k.cyl('M_glow_red', .1, .05, (0, 0, .14), 'z', 14, .015)
    s.light((sx * 1.45, D + 2.95, Z1 + .3), 'red', name='brake', kind='beacon', dir=(0, 0, 1), size=2.6)
s.lamp((0, D + 2.6, cz + 1.6), 160, r=.3)
PV = (0, D + .92, cz + .06); L = [hp.cyl(.11, .5, at=PV, axis='x', mat='M_v_bright', verts=18, bevel=.012, seg=1), *[hp.box((.07, .92, .11), at=(e * .15, PV[1] + .42, PV[2]), mat='M_v_bright', bevel=.015, seg=1) for e in (-1, 1)], hp.box((.4, .12, .14), at=(0, PV[1] + .88, PV[2]), mat='M_v_scale', bevel=.02, seg=1), hp.cyl(.055, .4, at=(0, PV[1] + 1.08, PV[2]), mat='M_v_bright', verts=12, bevel=0), hp.cyl(.085, .62, at=(0, PV[1] + 1.36, PV[2]), axis='x', mat='M_v_lever', verts=18, bevel=.03, seg=3), hp.box((.06, .5, .05), at=(.0, PV[1] + 1.02, PV[2] + .09), mat='M_v_bright', bevel=.01, seg=1)]
s.node('JOINT_brake', L, PV)   # about local X: +28 degrees leans towards the player (+Z) = released train; brake.pull() throws it

# ── roof: boiler drum, manifold, three stacks
with k.at((0, YR, 0), normal=UP, up=FWD): pt.wall(k, -5, 5, -Z1, -Z0, DARK, cols=2.5, rows=2.65, rivet=0, seed=8, g=0, grid=1.3)
STK = [m['p'] for m in CAR[C]['markers'] if m['type'] == 'smoke']
k.lathe('M_v_scale', [(0, -4.6), (.8, -4.5, .5), (1.2, -4.0), (1.25, -3.6), (1.25, 7.6), (1.2, 8.0), (.8, 8.5, .5), (0, 8.6)], (0, YR + 1.5, 7.2), axis='z', n=28)
for z in (4.4, 6.2, 8, 9.9, 11.8, 13.6): k.lathe('M_v_blued', [(1.26, z - .09), (1.33, z - .07, 1), (1.33, z + .07, 1), (1.26, z + .09)], (0, YR + 1.5, 0), axis='z', n=28); k.box(SD, (2.1, .8, .2), (0, YR + .35, z), ch=.02, hide='b')
for i, (x, _, z) in enumerate(STK):
    a = YR; sg = 1 if x > 0 else -1; n = 26
    k.lathe(SD, [(1.62, a), (1.62, a + .18), (1.5, a + .24, 1), (1.3, a + .24), (1.3, a + .5), (1.22, a + .7)], (x, 0, z), n=n); prev = .7
    for j, (y, m) in enumerate(((2.4, 'M_paint_dark'), (4.2, 'M_paint_white'), (6.0, 'M_paint_white'), (7.8, 'M_v_scale'), (9.3, 'M_v_blued'))): r0 = 1.22 - .035 * j; k.lathe(m, [(r0, a + prev), (r0, a + (prev + y) / 2), (r0 - .03, a + y)], (x, 0, z), n=n); k.lathe(SD, [(r0 - .02, a + y - .09), (r0 + .06, a + y - .07, 1), (r0 + .06, a + y + .07, 1), (r0 - .02, a + y + .09)], (x, 0, z), n=n); prev = y
    k.lathe('M_v_scale', [(1.04, a + 9.3), (1.2, a + 9.55, .8), (1.3, a + 9.95, 1), (1.3, a + 10, 1), (1.08, a + 10, 1), (.95, a + 9.5), (.95, a + 8.8)], (x, 0, z), n=n); k.lathe('M_glow_hot', [(.95, a + 9.2), (0, a + 9.2)], (x, 0, z), n=16); s.lamp((x, a + 10.6, z), 260, r=.6); s.light((x, a + 10.1, z), 'orange', size=5, kind='flicker', intensity=.7)
    k.decal('num_01', (x, a + 5.1, z + 1.155), 1.0); k.decal('leak_oil_1', (x + .3, a + 8.4, z + 1.09), 1.8, .8)
    for j in range(6): q = TAU * (j + .5) / 6; c, t = math.cos(q), math.sin(q); pt.gusset(k, SD, (x + c * 1.2, a + .24, z + t * 1.2), (x + c * 1.58, a + .24, z + t * 1.58), (x + c * 1.2, a + 1.5, z + t * 1.2), .06)
    pt.ladder(k, (x + (sg * 1.3 if x else 0), a + .3, z + (0 if x else -1.35)), (x + (sg * 1.24 if x else 0), a + 9.0, z + (0 if x else -1.3)), .42, out=(sg, 0, 0) if x else (0, 0, -1), standoff=.14, brackets=1.8, step=.36); s.emit('smoke', (x, a + 10.2, z), scale=2.0); s.emit('spark', (x, a + 10.2, z), every=2.2, dir=[0, 1, .8], scale=1.2)
for sx in (-1, 1): pt.pipe(k, 'M_lagging', [(sx * 1.2, YR + 1.9, 10), (sx * 2.6, YR + 1.9, 10)], .5, 16, flanges=(.5,), fmat=SD); pt.bar(k, DARK, (sx * 3.6, YR + 6.0, 8.9), (sx * .8, YR + 6.0, 2.9), .14, .2)
pt.bar(k, DARK, (-2.5, YR + 6.0, 10), (2.5, YR + 6.0, 10), .14, .2); k.box(DARK, (2.6, .8, 1.6), (0, YR + .4, 2), ch=.04, hide='b')
for sx in (-1, 1):
    with k.at((sx * 3.3, YR, -2.4)): k.box(DARK, (2.6, .5, 3.4), (0, .25, 0), ch=.04, hide='b'); pt.cowl(k, .75, 1.7, RED)
    with k.at((sx * 4.1, YR, 15.6)): pt.cowl(k, .42, 1.2, DARK)
    pt.cable_tray(k, (sx * 4.55, YR + .1, 18), (sx * 4.55, YR + .1, -5), .4, SD, 5)

# ── bridge: armoured tower with glowing slits
bx0, bx1, by0, by1, bz0, bz1 = ext(col(C, 'bridge')); W, B0, B1 = 4.1, bz0 + .3, bz1 - .3; rg = [(W, B1), (W, B0), (-W, B0), (-W, B1)]
for i, (a, b) in enumerate(zip(rg, rg[1:] + rg[:1])): pt.plated(k, RED, ((a[0], by0, a[1]), (b[0], by0, b[1]), (b[0], by0 + 2.9, b[1]), (a[0], by0 + 2.9, a[1])), 4, 2, rivet=.42, seed=i, g=0); pt.plated(k, DARK, ((a[0] * 1.06, by0 + 4.0, a[1] - (.3 if a[1] == B0 else -.3)), (b[0] * 1.06, by0 + 4.0, b[1] - (.3 if b[1] == B0 else -.3)), (b[0], by1 - .2, b[1]), (a[0], by1 - .2, a[1])), 4, 1, rivet=.42, seed=9 + i, g=0)
k.box(SD, (2 * W + .3, .2, B1 - B0 + .3), (0, by0 + 2.95, (B0 + B1) / 2), ch=.04); k.box('M_dark', (2 * W - .5, .9, B1 - B0 - .5), (0, by0 + 3.5, (B0 + B1) / 2), ch=0); k.box('M_glow_white', (2 * W - .44, .26, B1 - B0 - .44), (0, by0 + 3.5, (B0 + B1) / 2), ch=0); k.box(DARK, (2 * W + .5, .3, B1 - B0 + .6), (0, by1 - .12, (B0 + B1) / 2), ch=.06)
for x in cuts(-W, W, 1.05): [pt.bar(k, SD, (x, by0 + 3.0, z), (x * 1.05, by0 + 4.05, z + e * .25), .16, .16, .01) for z, e in ((B0, -1), (B1, 1))]
for z in cuts(B0, B1, 1.1)[1:-1]: [pt.bar(k, SD, (sx * W, by0 + 3.0, z), (sx * (W + .2), by0 + 4.05, z), .16, .16, .01) for sx in (-1, 1)]
for sx in (-1, 1): s.light((sx * 1.8, by0 + 3.5, B0 - .4), 'white', dir=(0, 0, -1), size=3.2, watt=0); s.light((sx * 1.8, by0 + 3.5, B1 + .4), 'white', dir=(0, 0, 1), size=3.0, watt=120); s.light((sx * (W + .3), by0 + 3.5, (B0 + B1) / 2), 'white', dir=(sx, 0, 0), size=3.2, watt=90); lamp((sx * 3.0, by1 + .45, B0 + .2), (sx * .06, -.16, -1), .36, 6, 0); lamp((sx * 3.4, by1 + .45, B1 - .1), (sx * .1, -.6, 1), .3, 3.4, 900, 90)
pt.truss(k, SD, (0, by1, -10), (0, by1 + 5.4, -10), .7, .7, .045, .025, 7, up=(0, 0, 1), taper=.4); [pt.bar(k, SD, (-a, by1 + y, -10), (a, by1 + y, -10), .08, .08) for y, a in ((2.8, 2.6), (4.2, 1.6))]
for x, y in ((-2.6, by1 + 2.85), (2.6, by1 + 2.85), (0, by1 + 5.45)):
    with k.at((x, y, -10)): pt.beacon(k, .09, .2, 'M_glow_red')
    s.light((x, y + .15, -10), 'red', kind='blink' if x == 0 else 'steady', size=2.8)
k.decal('vesper', (0, by0 + 1.7, B1 + .04), 1.3); k.decal('vesper', (0, by0 + 1.7, B0 - .04), 1.3, normal=FWD)
for sx, (z, e) in ((a, b) for a in (-1, 1) for b in ((B1, 1),)): pt.ladder(k, (sx * 3.2, by0, z + .16), (sx * 3.2, by0 + 2.8, z + .16), .46, standoff=.14)

# ── nose: a ram with a furnace mouth between two banks of headlamps
yt = D + 5; zf, zk = -28.0, -24.6
for sx in (-1, 1):
    with k.flip('x', sx < 0):
        pt.plated(k, DARK, ((6.55, D, Z0), (6.55, D, -25.5), (6.55, yt, -23.6), (6.55, yt, Z0)), 4, 2, rivet=.45, seed=22, g=0); pt.plated(k, RED, ((6.55, D, -25.5), (4.2, D, zf + .05), (3.6, yt, zk), (6.55, yt, -23.6)), 2, 2, rivet=.4, seed=23, g=0)
        for a, b in (((6.55, D, -25.5), (6.55, yt, -23.6)), ((4.2, D, zf + .05), (3.6, yt, zk)), ((6.55, yt, -23.6), (3.6, yt, zk)), ((6.55, yt, -23.6), (6.55, yt, Z0))): pt.bar(k, SD, a, b, .26, .26, .05)
        k.hazard((6.6, 7.2, -18.4), (6.6, 7.2, -25), .3, (1, 0, 0)); k.decal('vesper', (6.62, 9.6, -21.4), 1.0, normal=(1, 0, 0))
a, b = V((0, D, zf + .05)), V((0, yt, zk)); up = (b - a).normalized(); H = (b - a).length; nm = V((0, up.z, -up.y))
k.quad(SD, (4.2, D, zf + .3), (-4.2, D, zf + .3), (-3.6, yt, zk + .3), (3.6, yt, zk + .3))
with k.at((a + b) / 2, normal=nm, up=up):
    pt.framed(k, 'M_v_blued', 3.0, H - 1.7, .3, .4, ch=.05); k.quad('M_fire', (-1.5, -H / 2 + .85, -.1), (1.5, -H / 2 + .85, -.1), (1.5, H / 2 - .85, -.1), (-1.5, H / 2 - .85, -.1)); [k.box(SD, (3.0, .2, .34), (0, y, .18), ch=.04, rot=(-24, 0, 0), hide='lr') for y in cuts(-H / 2 + 1.1, H / 2 - 1.1, .42)]
    for sx in (-1, 1):
        k.prism(DARK, [(sx * 1.85, -H / 2 + .1), (sx * 4.0, -H / 2 + .1), (sx * 3.5, H / 2 - .1), (sx * 1.85, H / 2 - .1)], 0, .3, .05, ring=.2)
        for y, r in ((-1.25, .42), (-.1, .42), (1.0, .42)): k.lathe(SD, [(r + .08, .28), (r + .08, .5, 1), (r, .52, 1), (r - .05, .34)], (sx * 2.72, y, 0), axis='z', n=24); k.lathe('M_glow_white', [(r - .03, .36), (r * .6, .42), (0, .45)], (sx * 2.72, y, 0), axis='z', n=18)
    k.box(DARK, (8.2, .5, .7), (0, H / 2 - .1, .2), ch=.07); k.box(DARK, (8.8, .6, .7), (0, -H / 2 + .2, .2), ch=.07)
for sx in (-1, 1): [s.light(tuple((a + b) / 2 + up * y + nm * .6 + V((sx * 2.72, 0, 0))), 'white', dir=(0, -.05, -1), size=6.5, intensity=1.6, watt=0) for y in (-1.25, -.1, 1.0)]
s.light(tuple((a + b) / 2 + nm * .7), 'orange', dir=(0, 0, -1), size=9, kind='flicker', watt=700, cone=160)
with k.at((0, yt, -21.4), normal=UP, up=FWD): pt.wall(k, -6.5, 6.5, -3.4, 3.3, 'M_tread', cols=2.2, rows=2.2, rivet=0, seed=31, g=0)
pt.railing(k, (-6.4, yt, -23.7), (6.4, yt, -23.7), .95, 1.7, toe=False); pt.plated(k, RED, ((X, yt, Z0), (-X, yt, Z0), (-X, Y1, Z0), (X, Y1, Z0)), 5, 2, rivet=.42, seed=35, g=0); pt.facet(k, DARK, ((X, Y1, Z0), (-X, Y1, Z0), (-5, YR, Z0), (5, YR, Z0)), .04, rivet=.4); k.decal('num_01', (0, 13.4, Z0 - .05), 1.5, normal=FWD)
for x in (-4.4, 4.4):
    with k.at((x, yt, -20.4)): pt.cowl(k, .5, 1.4, DARK)
# Ram: two slab blades meeting in a prow, polished by what they push.
for sx in (-1, 1):
    with k.flip('x', sx < 0):
        P0, P1 = V((.1, 0, -36.2)), V((8.6, 0, -29.6)); d = (P1 - P0).normalized(); n = V((d.z, 0, -d.x)); n = n if n.z < 0 else -n; S = lambda t, y, o=0: P0.lerp(P1, t) + V((0, y, 0)) + n * o
        rows = [(.25, .5), (1.2, -.1), (2.6, -.25), (4.0, .1), (5.2, .7)]; q = random.Random(3)
        for j, ((ya, oa), (yb, ob)) in enumerate(zip(rows, rows[1:])): pt.plated(k, ('M_v_bright', 'M_v_blued', RED, DARK)[j], (S(1, ya, oa), S(0, ya, oa), S(0, yb, ob), S(1, yb, ob)), 6, 1, rivet=.5, r=.04, seed=50 + j, g=0, jitter=.05)
        for y, o in rows[1:]: pt.bar(k, SD, S(1, y, o - .02), S(0, y, o - .02), .12, .12, .02)
        for i in range(9): e = S((i + .5) / 9, .2, .45); k.box('M_v_bright', (.34, .5, .34), tuple(e), ch=.05, rot=(20, 38, 0))
        for t in (.25, .6, .92): pt.bar(k, SD, S(t, 3.4, -.1), (4.2, 5.2, -28.2), .3, .34, .04); pt.bar(k, SD, S(t, 1.4, -.1), (4.2, 3.2, -28.2), .3, .34, .04)
        for i, t in enumerate((.25, .6, .95)): p = S(t, .3, .7); s.emit('dust', (sx * p.x, .3, p.z), scale=1.5)
        p = S(.5, .15, .6); s.emit('spark', (sx * p.x, .15, p.z), every=1.8)
k.box(DARK, (13.4, 1.8, .9), (0, 6.0, -28.4), ch=.1); k.decal('auditor', (0, 6.0, -28.86), .62, normal=FWD); [k.hazard((x - 1.2, 6.0, -28.856), (x + 1.2, 6.0, -28.856), 1.1, FWD) for x in (-5.2, 5.2)]

s.lamp((0, 10.6, -31.5), 700, r=.5)   # the headlamps on the ram
s.add([o for o in k.objects()]); s.small([o for o in k.objects(k.ns)]); k.locs = []
for o in s.big + s.little:
    if o.data.attributes.get('hv_g'): o.data.attributes.remove(o.data.attributes['hv_g'])
s.export('convoy/vesper.glb', samples=20, distance=3.2)
