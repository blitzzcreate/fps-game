"""What moves in the hoistways: car, paternoster cabin, counterweight, the wreck of a car, sheave and chain wheel.  run.sh tools/blender/office/lift.py [--fast]  ->  convoy/office_lift.glb
Origins as the pooled platforms have them: the middle of the surface one stands on. The car's guides are at +-X, its open side is -Z; `rail_b` closes the far side. src/convoy/hoistart.js turns it."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import okit, hp_lib as hp, math, random
from okit import *
hp.reset(); s = OSet(); s.day, s.lamp = (.26, .5, .06), (.26, .6, .05); H = 1.2; rr = random.Random(3)
def boards(w, d, y, mat=WOOD, n=9): p = 2 * d / n; return [wbox(-w, w, y - .045, y, -d + p * i + .003, -d + p * (i + 1) - .003, new=i % 4 == 1) for i in range(n)]
def floorframe(w, d): return [rbox(-w, w, -.3, -.05, *sorted((g * d, g * (d - .07))), IRON, .008) for g in (-1, 1)] + [rbox(*sorted((g * w, g * (w - .07))), -.3, -.05, -d + .07, d - .07, IRON, .008) for g in (-1, 1)] + [rbox(-w + .07, w - .07, -.24, -.12, z - .04, z + .04, IRON, 0) for z in (-.35, .35)] + [rbox(-w, w, -.012, .004, *sorted((g * d, g * (d - .05))), BRASS, 0) for g in (-1, 1)]
def edge(w, d, y=-.17): return [o for g in (-1, 1) for k in range(8) for o in [hp.box((.13, .10, .006), at=(-w + (k + .5) * 2 * w / 8, y, g * (d + .001)), mat='M_o_yellow' if k % 2 else BLACK, bevel=0)]]
def car():
    o = [boards(H - .02, H - .02, 0), floorframe(H, H), edge(H, H)]
    for g in (-1, 1):   # stiles, guide shoes, the low rail
        o += [rbox(*sorted((g * (H - .10), g * H)), -.55, 2.62, -.07, .07, IRON, .008)] + [rbox(*sorted((g * (H - .02), g * (H + .24))), y, y + .16, -.07, .07, STEEL, .01) for y in (-.5, 2.4)]; X = g * (H - .04)
        o += [hp.tube([(X, 0, -H + .06), (X, 1.02, -H + .06), (X, 1.02, H - .06), (X, 0, H - .06)], .026, BRASS, 7, fillet=.08), hp.tube([(X, .52, -H + .06), (X, .52, H - .06)], .014, IRON, 5), rbox(X - .008, X + .008, .06, .5, -H + .08, H - .08, 'M_o_grey', 0)]
        o += [hp.strut((X, 2.45, 0), (X, 1.05, z), .03, .012, IRON, 0) for z in (-H + .1, H - .1)]
    o += [rbox(-H, H, 2.48, 2.74, -.10, -.06, IRON, .008), rbox(-H, H, 2.48, 2.74, .06, .10, IRON, .008), rbox(-.16, .16, 2.44, 2.80, -.14, .14, BRONZE, .015)] + [hp.cyl(.03, .16, at=(x, 2.86, 0), mat=STEEL, verts=6, bevel=0) for x in (-.1, 0, .1)]
    o += [hp.lathe([(.03, .06), (.05, .03), (.19, -.05), (.195, -.07), (.04, .0), (0, .0)], at=(0, 2.36, 0), mat=GREEN, verts=14), hp.sphere(.05, at=(0, 2.31, 0), mat='M_glow_tungsten', seg=8, rings=5)]
    # The safety gear: jaws on the guides, a cross-shaft, and in the middle the brake plate.
    o += [rbox(-H + .1, H - .1, -.46, -.40, -.03, .03, STEEL, 0)] + [rbox(*sorted((g * (H - .28), g * (H + .16))), -.62, -.36, -.11, .11, 'M_o_red', .02) for g in (-1, 1)] + [hp.strut((g * .30, -.30, z), (g * .30, -.56, z), .05, .02, IRON, 0) for g in (-1, 1) for z in (-.30, .30)] + [rbox(-.33, .33, -.34, -.30, -.33, .33, IRON, 0)]
    root = s.node('car', hp.flat(o), (0, 0, 0)); s.node('rail_b', hp.flat([hp.tube([(-H + .06, 0, H - .04), (-H + .06, 1.02, H - .04), (H - .06, 1.02, H - .04), (H - .06, 0, H - .04)], .026, BRASS, 7, fillet=.08), hp.tube([(-H + .06, .52, H - .04), (H - .06, .52, H - .04)], .014, IRON, 5), rbox(-H + .08, H - .08, .06, .5, H - .048, H - .032, 'M_o_grey', 0)]), (0, 0, 0), parent=root)
    P = lambda m: hp.flat([hp.cyl(.27, .13, at=(0, -.55, 0), mat=m, verts=20, bevel=.025), hp.cyl(.10, .03, at=(0, -.63, 0), mat=STEEL, verts=8, bevel=0), *[hp.move([hp.box((.12, .15, .02), at=(0, -.55, .268), mat=IRON, bevel=0)], rot=(0, a, 0)) for a in (45, 135, 225, 315)]])
    s.node('plate_on', P('M_glow_amber'), (0, -.55, 0), parent=root); s.node('plate_off', P('M_o_black'), (0, -.55, 0), parent=root); s.light((0, 2.2, 0), watt=60); s.tag('LIGHT', (0, 2.24, 0), parent=root)
def pater():
    w = .8; o = [boards(w - .01, w - .01, 0, n=6), rbox(-w, w, -.3, -.045, -w, w, 'M_o_walnut', .01), *edge(w, w, -.13)]
    for g in (-1, 1): o += [rbox(*sorted((g * (w - .04), g * w)), 0, 2.3, *sorted((z * (w - .09), z * w)), BRONZE, 0) for z in (-1, 1)] + [wbox(*sorted((g * (w - .03), g * (w - .005))), .05, 1.0, -w + .09, w - .09), rbox(*sorted((g * (w - .045), g * w)), 1.0, 1.05, -w + .09, w - .09, BRASS, 0), rbox(*sorted((g * (w - .02), g * (w + .08))), 1.9, 2.05, -.08, .08, IRON, 0)] + [wbox(-w, w, 2.22, 2.36, *sorted((g * w, g * (w - .04)))), rbox(-w, w, 2.2, 2.225, *sorted((g * (w + .004), g * (w - .05))), BRASS, 0)]
    o += [rbox(-w, w, 2.33, 2.37, -w, w, 'M_o_walnut', 0), hp.sphere(.06, at=(0, 2.28, 0), mat='M_glow_tungsten', seg=8, rings=5)]; s.node('pater', hp.flat(o), (300, 0, 0)) if False else s.node('pater', hp.move(hp.flat(o), at=(30, 0, 0)), (30, 0, 0)); s.light((30, 2.1, 0), watt=30)
def weight():
    w, h, d = LIFT['weight']; w /= 2; d /= 2; o = [rbox(-w, w, -.05, 0, -d, d, 'M_o_pit', .012)] + [rbox(-w + .05, w - .05, -h + .1 + .25 * i, -h + .1 + .25 * (i + 1) - .012, -d + .03, d - .03, IRON if i % 2 else 'M_o_grey', .02) for i in range(4)] + [rbox(*sorted((g * w, g * (w - .06))), -h, -.04, -d + .1, d - .1, 'M_o_red', .01) for g in (-1, 1)] + [rbox(-w, w, -h, -h + .09, -d + .04, d - .04, 'M_o_red', .01)]
    o += [rbox(a, b, .0, .004, c, e, 'M_o_yellow', 0) for a, b, c, e in ((-w + .02, w - .02, -d + .02, -d + .08), (-w + .02, w - .02, d - .08, d - .02), (-w + .02, -w + .08, -d + .08, d - .08), (w - .08, w - .02, -d + .08, d - .08))] + [rbox(-.4 + .16 * i, -.36 + .16 * i, .0, .006, -d + .14, d - .14, STEEL, 0) for i in range(6)] + [hp.cyl(.035, .10, at=(g * (w - .05), .04, 0), mat=STEEL, verts=6, bevel=0) for g in (-1, 1)]
    o += [sign('load', (0, -.62, g * (d - .028)), (0, 0, g), height=.42, offset=.006) for g in (-1, 1)]; s.node('weight', hp.move(hp.flat(o), at=(40, 0, 0)), (40, 0, 0)); s.light((40, 1.5, 1.6), watt=60); s.light((40, 1.5, -1.6), watt=60)
def wreck():
    """1.4 m of what a car was: the floor broken over the buffers, stiles folded, boards on end. It stands on y = 0."""
    o = []; T = lambda q, at, rot: hp.move(hp.flat(q), at=at, rot=rot)
    for g in (-1, 1): o += T([boards(H * .48, H - .03, 0, n=8), rbox(-H * .48, H * .48, -.26, -.05, -H, H, IRON, .01)], (g * H * .5, .62, 0), (rr.uniform(-3, 3), 0, g * 13))
    o += [rbox(-H + .05, H - .05, 0, .38, -H + .05, H - .05, IRON, .04), rbox(-H, H, .3, .9, -H, -H + .06, 'M_o_grey', .02), rbox(-H, H, .25, .82, H - .06, H, 'M_o_grey', .02)]
    for g in (-1, 1): X = g * (H - .05); o += [hp.tube([(X, .3, -H + .1), (X * .96, 1.0, -H + .2), (X * .86, 1.16, .1), (X * .97, .92, H - .3), (X, .3, H - .1)], .03, BRASS, 7, fillet=.1), rbox(*sorted((X, X - g * .05)), .1, 1.0, -H + .05, H - .05, 'M_o_grey', .02)]
    o += T([rbox(-H, H, -.13, .13, -.10, -.06, IRON, .008), rbox(-H, H, -.13, .13, .06, .10, IRON, .008), rbox(-.16, .16, -.18, .18, -.14, .14, BRONZE, .015)], (.05, 1.18, .12), (18, 24, 5)); o += T([rbox(-.05, .05, 0, 1.9, -.07, .07, IRON, .008)], (-.9, .5, -.5), (62, 20, 24)) + T([rbox(-.05, .05, 0, 1.7, -.07, .07, IRON, .008)], (.95, .6, .6), (-66, 12, -14)); o += [wbox(0, .16, 0, 1.0, 0, .04) for _ in range(0)]
    for i in range(7): o += T([wbox(-.09, .09, -.5, .5, -.02, .02, new=i % 2 == 0)], (rr.uniform(-.8, .8), rr.uniform(.75, 1.0), rr.uniform(-.8, .8)), (rr.uniform(-80, 80), rr.uniform(0, 180), rr.uniform(-60, 60)))
    o += [hp.cyl(.27, .12, at=(.4, 1.05, -.85), rot=(50, 0, 20), mat=BLACK, verts=16, bevel=.02), hp.tube([(-.2, 1.25, .1), (.1, 1.36, -.2), (.45, 1.18, -.4), (.75, 1.1, -.1), (.5, .95, .5), (.0, 1.1, .75)], .018, 'M_o_rope', 6, fillet=.1)]; s.node('wreck', hp.move(hp.flat(o), at=(50, 0, 0)), (50, 0, 0)); s.light((50, 2.6, 1.8), watt=70); s.light((50, 2.6, -1.8), watt=70)
def wheels():
    for n, R, w, x, k in (('sheave', .30, .13, 60, 5), ('chainwheel', .70, .10, 64, 6)):   # axle along Z
        o = [hp.lathe([(R * .84, -w / 2), (R * 1.08, -w / 2), (R, -w * .15), (R, w * .15), (R * 1.08, w / 2), (R * .84, w / 2)], at=(0, 0, 0), axis='z', mat=IRON, verts=24), hp.cyl(R * .2, w * 1.5, at=(0, 0, 0), axis='z', mat=STEEL, verts=10, bevel=0)] + [hp.strut((0, 0, 0), (math.cos(t) * R * .88, math.sin(t) * R * .88, 0), w * .4, R * .16, 'M_o_red' if n == 'sheave' else IRON, 0) for t in (math.tau * i / k for i in range(k))]
        if n == 'chainwheel': o += [hp.box((.06, .05, .05), at=(math.cos(t) * (R + .06), math.sin(t) * (R + .06), 0), rot=(0, 0, math.degrees(t)), mat=STEEL, bevel=0) for t in (math.tau * i / 22 for i in range(22))]
        s.node(n, hp.move(hp.flat(o), at=(x, 0, 0)), (x, 0, 0)); s.light((x, .5, 1.6), watt=50); s.light((x, .5, -1.6), watt=50)
car(); pater(); weight(); wreck(); wheels()
for n, x in (('pater', 30), ('weight', 40), ('wreck', 50), ('sheave', 60), ('chainwheel', 64)): s.later.append((next(o for o, _, _ in s.nodes if o.name == n), (x, 0, 0), (0, 0, 0)))
s.export('convoy/office_lift.glb', samples=8)
