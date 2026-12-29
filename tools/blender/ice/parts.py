"""What the hazards of the ice works are made of.  run.sh tools/blender/ice/parts.py   ->  convoy/ice_parts.glb   (--out <abs path> for a trial, --preview <png>)
Every node is built round its own origin with its front towards -Z, the way a marker with ry 0 looks. src/convoy/ice/gear.js copies, places, hangs and turns them.
main_a, main_b (2 m of brine main along z, middle at the origin, foot at y 0; inside 0.6 x 0.9: the flow lagged on top, the return under it), main_end (closes one at z 0, towards +z), stub (bare pipe, z 0..1, stretched from an end to a post); post (what a cold plate stands on, 0.5 x 1.7), hand (its wheel, turns about y at HAND);
cold_frame, cold_lit, cold_dark: ROUND, a gauge with ears, origin on the marker, 0.3 before the post. salt_frame, salt_lit, salt_dark: SQUARE, a board with a white border, origin on the marker, 1.16 from the middle of its hopper.
hopper (y 0 at the door, 2 m high), door_l, door_r (hinged at x -+DOOR[0], y DOOR[1], hang shut), weight (the counterweight on its arm, turns about z at WEIGHT); hanger (from 2 m up to the track), track (2 m along x, top at y 0), sprocket (about y), link (0.25 along x);
valve_body (foot at y 0), valve_wheel (turns about z, origin in its hub, faces -z), dial, needle (about z, points up at 0)."""
import os, sys, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
IRON, BRIGHT, STRAP, AMBER, DULL, INK, IVORY, BRASS = (f'M_l_{n}' for n in ('iron', 'bright', 'strap', 'amber', 'dull', 'ink', 'ivory', 'brass')); LIT = 'M_l_glow'; LAMP = 'M_l_lamp'
FELT, BAND, RIME, HOPPER, BOARD, WHITE, WHEEL, MARK = (f'M_i_{n}' for n in ('felt', 'band', 'rime', 'hopper', 'board', 'white', 'wheel', 'mark'))
hp.reset(); arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
B = lambda x0, x1, y0, y1, z0, z1, mat=IRON, bevel=.012, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=1, **k)
N = lambda name, *o: hp.group(name, hp.flat(list(o)))
def bolt(at, r=.02, h=.012, normal=(0, 1, 0), mat=DULL):
    o = hp.cyl(r, h, mat=mat, verts=6, bevel=0); n = hp.Vector(normal); o.data.transform(hp.C @ hp.Matrix.Translation(hp.Vector(at) + n.normalized() * h * .4) @ hp.look((0, 0, 0), n) @ hp.CI); return o
hp.bolt = bolt
HAND, DOOR, WEIGHT = (0, 1.70, 0), (.5, .10), (.98, .62, 0)

# ── the main: two pipes on cast saddles. The flow is the one that freezes things
FLOW, RET = (0, .64, .215), (0, .215, .13)   # x, y, radius over the lagging
def lag(p, z0, z1, mat=FELT, r=None, verts=12, caps=False): return hp.cyl(r or p[2], z1 - z0, at=(p[0], p[1], (z0 + z1) / 2), axis='z', mat=mat, verts=verts, bevel=0, caps=caps)
def saddle(z): return [hp.prism([(-.27, 0), (.27, 0), (.24, .06), (.17, .10), (.17, .40), (.235, .52), (.225, .62), (-.225, .62), (-.235, .52), (-.17, .40), (-.17, .10), (-.24, .06)], .09, at=(0, 0, z), mat=IRON, bevel=0)]
def main(name, gap, extra):
    """gap: where the lagging has gone and the bare pipe is white."""
    g0, g1 = gap; o = [lag(FLOW, -1.0, g0, caps=True), lag(FLOW, g1, 1.0, caps=True), lag(FLOW, g0 - .02, g1 + .02, RIME, .155), lag(RET, -1.0, 1.0, verts=10), *saddle(-.55), *saddle(.55)]
    o += [lag(FLOW, z - .03, z + .03, BAND, FLOW[2] + .008) for z in (-.86, -.24, .30, .90) if not g0 - .05 < z < g1 + .05]; o += [lag(FLOW, g0 - .045, g0 + .0, BAND, FLOW[2] + .012), lag(FLOW, g1, g1 + .045, BAND, FLOW[2] + .012)]
    return N(name, o, extra)
main('main_a', (-.12, .16), [lag((0, .64, 0), -.02, .06, RIME, .19)]); main('main_b', (.36, .46), [B(-.05, .05, .32, .46, -.08, .08, IRON, .01), B(-.14, .14, .84, .872, -.10, .02, BRASS, 0)])
N('main_end', lag(FLOW, -.02, .10, IRON, .235, 14, True), lag(RET, -.02, .08, IRON, .155, 12, True), *[hp.bolt((.195 * math.cos(a), .64 + .195 * math.sin(a), .10), .02, .02, (0, 0, 1), DULL) for a in (math.pi * (2 * i + 1) / 5 for i in range(5))])
N('stub', hp.cyl(.155, 1, at=(0, FLOW[1], .5), axis='z', mat=RIME, verts=12, bevel=0, caps=False), hp.cyl(.10, 1, at=(0, RET[1], .5), axis='z', mat=RIME, verts=8, bevel=0, caps=False))

# ── the post: a globe valve standing on the main, its gauge at the height of the eye
p = [B(-.24, .24, 0, .07, -.24, .24, IRON, .015), hp.lathe([(.17, .07), (.13, .12), (.13, .34), (.20, .42), (.235, .56), (.235, .72), (.20, .86), (.14, .92), (.14, .98), (.19, .99), (.19, 1.05), (.10, 1.08), (.085, 1.30), (.085, 1.52), (.05, 1.54), (0, 1.54)], mat=IRON, verts=18), *hp.bolt_ring((0, 1.05, 0), .165, 6, .018, .02, mat=DULL), *[hp.bolt((a * .19, .07, b * .19), .025, .025, mat=DULL) for a in (-1, 1) for b in (-1, 1)]]
p += [hp.cyl(.028, .30, at=(0, 1.62, 0), mat=BRIGHT, verts=10), B(-.045, .045, 1.24, 1.36, -.25, -.06, IRON, .008), hp.torus(.236, .012, at=(0, .64, 0), mat=RIME, seg=18, sides=5), B(-.10, .10, .52, .76, -.262, -.225, AMBER, .004)]
N('post', p)
N('hand', hp.torus(.19, .021, at=(0, HAND[1], 0), mat=WHEEL, seg=16, sides=5), hp.cyl(.045, .07, at=(0, HAND[1], 0), mat=BRASS, verts=8, bevel=0), [hp.move([B(-.016, .016, HAND[1] - .012, HAND[1] + .012, .03, .19, WHEEL, .003)], rot=(0, a, 0)) for a in range(0, 360, 72)])

# ── the two plates. Never the same shape: round with ears and a star of six arms, square with a white border and a falling wedge
star = lambda r, w, z, mat: [hp.box((w, 2 * r, .010), at=(0, 0, z), rot=(0, 0, a), mat=mat, bevel=0) for a in (0, 60, 120)]
N('cold_frame', hp.lathe([(.305, -.03), (.315, -.10), (.345, -.115), (.375, -.10), (.43, -.055), (.445, -.02), (.43, .02), (0, .07)], axis='z', mat=IRON, verts=26), hp.lathe([(.376, -.104), (.432, -.060), (.436, -.052)], axis='z', mat=BOARD, verts=26), hp.cyl(.306, .02, at=(0, 0, -.03), axis='z', mat=INK, verts=32, bevel=0),
  [hp.bolt((.405 * math.cos(a), .405 * math.sin(a), -.078), .018, .02, (0, 0, -1), BRASS) for a in (math.pi * (2 * i + 1) / 6 for i in range(6))], [hp.cyl(.085, .06, at=(s * .46, 0, -.01), axis='z', mat=IRON, verts=12, bevel=0) for s in (-1, 1)], hp.cyl(.05, .10, at=(0, -.46, 0), mat=BRASS, verts=10), hp.cyl(.045, .16, at=(0, 0, .12), axis='z', mat=IRON, verts=10))
def cold(mat): return [hp.lathe([(0, -.088), (.15, -.083), (.24, -.071), (.298, -.050), (.298, -.03)], axis='z', mat=mat, verts=32, edge_angle=60), star(.21, .044, -.090, MARK), hp.cyl(.055, .014, at=(0, 0, -.092), axis='z', mat=MARK, verts=12, bevel=0)]
N('cold_lit', cold(LIT)); N('cold_dark', cold(DULL))
S, W = .305, .46
def square(r0, r1, z, t, mat): return [B(-r1, r1, r0, r1, z, z + t, mat, 0), B(-r1, r1, -r1, -r0, z, z + t, mat, 0), B(-r1, -r0, -r0, r0, z, z + t, mat, 0), B(r0, r1, -r0, r0, z, z + t, mat, 0)]
N('salt_frame', B(-W, W, -W, W, -.03, .015, BOARD, .01), square(W - .055, W - .015, -.036, .008, WHITE), square(S, S + .035, -.085, .06, IRON), [hp.bolt((a * (W - .09), b * (W - .09), -.03), .02, .02, (0, 0, -1), DULL) for a in (-1, 1) for b in (-1, 1)], [hp.strut((s * .30, .28, .02), (s * .30, .42, .34), .05, .05, IRON, 0) for s in (-1, 1)], [hp.strut((s * .30, -.30, .02), (s * .30, .02, .40), .05, .05, IRON, 0) for s in (-1, 1)])
wedge = lambda y0, y1, w, z: hp.prism([(-w, y1), (0, y0), (w, y1)], .012, at=(0, 0, z), mat=MARK, bevel=0)
def salt(mat): return [B(-S + .004, S - .004, -S + .004, S - .004, -.075, -.03, mat, .012), wedge(-.21, .05, .18, -.081), B(-.18, .18, .10, .17, -.087, -.075, MARK, 0)]
N('salt_lit', salt(LIT)); N('salt_dark', salt(DULL))

# ── the hopper: riveted plate, a square mouth, two doors on hinges, a counterweight on a lever
T0, T1, M = .98, .95, .52   # half widths: rim, box, mouth
h = [B(-T1, T1, 1.0, 1.92, -T1, T1, HOPPER, .015), B(-T0, T0, 1.90, 2.0, -T0, T0, IRON, .012), B(-T0, T0, .96, 1.04, -T0, T0, IRON, .012), B(-M - .05, M + .05, .08, .17, -M - .05, M + .05, IRON, .01)]
cone = hp.box((2 * M, .84, 2 * M), at=(0, .56, 0), mat=HOPPER, bevel=0, taper=(T1 / M, T1 / M)); h.append(cone)
for a in range(4):   # stiffeners up the corners and in the middle of every side, rivets along the seams
    side = [B(-.035, .035, 1.03, 1.90, -T0 - .0, -T1 + .01, IRON, 0), *[hp.bolt((x, y, -T1), .022, .018, (0, 0, -1), HOPPER) for y in (1.12, 1.82) for x in (-.80, -.48, -.18, .18, .48, .80)], hp.strut((0, 1.0, -T1), (0, .16, -M - .01), .05, .03, IRON, 0), hp.strut((-T1 + .02, 1.0, -T1 + .02), (-M, .16, -M), .05, .05, IRON, 0)]
    h += hp.move(hp.flat(side), rot=(0, a * 90, 0))
h.append(B(.72, .99, .58, .66, -.05, .05, IRON, .006))   # the bearing of the lever
h += [hp.cyl(.022, 1.02, at=(s * DOOR[0], DOOR[1], 0), axis='z', mat=BRIGHT, verts=8, bevel=0) for s in (-1, 1)]
N('hopper', h)
for k, s in (('l', -1), ('r', 1)): hp.group(f'door_{k}', hp.flat([B(*sorted((s * .50, s * .004)), .035, .075, -.50, .50, HOPPER, 0), *[B(*sorted((s * .49, s * .03)), .010, .036, z - .03, z + .03, IRON, 0) for z in (-.36, 0, .36)], *[B(*sorted((s * .54, s * .46)), .02, .12, z - .04, z + .04, DULL, 0) for z in (-.36, .36)]]), pivot=(s * DOOR[0], DOOR[1], 0))
hp.group('weight', hp.flat([B(.96, 1.0, .59, .65, -.45, .06, IRON, .004), hp.cyl(.12, .16, at=(.98, .62, -.46), axis='x', mat=AMBER, verts=16, bevel=.012, seg=1), hp.cyl(.04, .10, at=(.98, .62, 0), axis='x', mat=BRASS, verts=10)]), pivot=WEIGHT)
# On the pond they hang from a chain that goes round
N('hanger', [B(s * .7 - .04, s * .7 + .04, 1.98, 2.0 + .0, -.3, .3, IRON, 0) for s in (-1, 1)], B(-.80, .80, 1.99, 2.06, -.07, .07, IRON, .01))
N('track', B(-1.0, 1.0, -.03, 0, -.10, .10, IRON, 0), B(-1.0, 1.0, -.21, -.03, -.015, .015, IRON, 0), B(-1.0, 1.0, -.24, -.21, -.10, .10, BRIGHT, 0), [B(x - .02, x + .02, -.21, -.03, -.09, .09, IRON, 0) for x in (-.5, .5)])
N('sprocket', hp.cyl(.44, .05, mat=IRON, verts=24, bevel=.006, seg=1), hp.cyl(.10, .24, mat=BRASS, verts=12), [hp.move([B(-.03, .03, -.022, .022, .43, .50, BRIGHT, 0)], rot=(0, a, 0)) for a in range(0, 360, 30)])
N('link', B(-.115, .115, -.016, .016, -.045, -.025, DULL, 0), B(-.115, .115, -.016, .016, .025, .045, DULL, 0), hp.cyl(.018, .10, at=(.105, 0, 0), axis='z', mat=DULL, verts=6, bevel=0))

# ── the main stop valve: the size of a man, its wheel facing whoever comes to shut it
v = [hp.lathe([(.58, 0), (.58, .07), (.52, .09), (.30, .14), (.26, .22), (.26, .34), (.38, .46), (.46, .64), (.46, .84), (.38, 1.02), (.28, 1.10), (.28, 1.14)], mat=IRON, verts=28), *hp.bolt_ring((0, .07, 0), .52, 12, .032, .03, mat=DULL)]
v += [hp.cyl(.30, .10, at=(0, 1.2, -.34), axis='z', mat=IRON, verts=24, bevel=.012, seg=1), hp.cyl(.24, .5, at=(0, 1.2, -.06), axis='z', mat=IRON, verts=20), *[hp.bolt((.26 * math.cos(a), 1.2 + .26 * math.sin(a), -.39), .024, .02, (0, 0, -1), DULL) for a in (math.pi * (2 * i + 1) / 8 for i in range(8))], hp.cyl(.05, .34, at=(0, 1.2, -.50), axis='z', mat=BRIGHT, verts=12), hp.lathe([(.30, 1.14), (.30, 1.22), (.26, 1.36), (.16, 1.48), (0, 1.52)], mat=IRON, verts=24)]
v += [hp.tube([(s * .30, .55, .10), (s * .86, .55, .10), (s * .86, .55, .62)], .17, FELT, 12, fillet=.2) for s in (-1, 1)] + [hp.torus(.18, .03, at=(s * .62, .55, .10), axis='x', mat=RIME, seg=14, sides=5) for s in (-1, 1)] + [B(-.17, .17, .60, .80, -.475, -.44, BRASS, .004), B(-.12, .12, .67, .69, -.481, -.474, INK, 0), B(-.12, .12, .72, .74, -.481, -.474, INK, 0)]
N('valve_body', v)
R = .56; N('valve_wheel', hp.torus(R, .036, axis='z', mat=WHEEL, seg=36, sides=8), hp.cyl(.10, .12, axis='z', mat=BRASS, verts=14, bevel=.01, seg=1), [hp.move([B(-.028, .028, .08, R - .01, -.018, .018, WHEEL, .006)], rot=(0, 0, a)) for a in range(0, 360, 60)], [hp.move([hp.cyl(.026, .16, at=(0, R, -.09), axis='z', mat=IVORY, verts=10)], rot=(0, 0, a)) for a in (30, 210)])

# ── the cold dial: how far up the Cut the frost stands. 0 at the lower left, 270 degrees round to the lower right; five long marks: the sea gate, the dock, the flight, Basin Nine, the street
R = .56; ang = lambda k: math.radians(225 - 270 * k); at = lambda k, r: (-r * math.cos(ang(k)), r * math.sin(ang(k)))   # seen from the front (-z), left is +x
d = [hp.lathe([(R - .02, -.10), (R + .02, -.13), (R + .07, -.12), (R + .09, -.02), (R + .09, .10), (0, .10)], axis='z', mat=BRASS, verts=40), hp.cyl(R - .015, .05, at=(0, 0, -.02), axis='z', mat=IVORY, verts=40, bevel=0)]
for i in range(21):
    k = i / 20; big = i % 5 == 0; r1 = R - .04; r0 = r1 - (.15 if big else .06); a, b = at(k, r0), at(k, r1); d.append(hp.box((.026 if big else .012, r1 - r0, .006), at=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -.047), rot=(0, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90), mat=INK, bevel=0))
d += [hp.tube([(*at(.0 + i / 24, R - .245), -.047) for i in range(25)], .008, INK, 4), hp.move(star(.075, .014, 0, INK), at=(0, -.25, -.05)), B(-.24, .24, R + .05, R + .11, -.32, .02, IRON, .012), B(-.19, .19, R + .035, R + .05, -.28, -.10, LAMP, 0)]
N('dial', d); N('needle', hp.prism([(-.020, -.13), (.020, -.13), (.026, 0), (.008, .43), (-.008, .43), (-.026, 0)], .010, at=(0, 0, -.072), mat=INK, bevel=0), hp.cyl(.045, .03, at=(0, 0, -.072), axis='z', mat=BRASS, verts=14))

import bpy
spread = {}; x = 0   # apart, so that nothing shades anything else while it is baked
for o in sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name): spread[o] = o.location.copy(); o.location.x += x; x += 8
for o in spread: print(o.name, len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
hp.finish(samples=24, distance=.6)
if arg('--preview'):
    x = 0
    for o in spread: b = [o.matrix_world @ hp.Vector(c) for c in o.bound_box]; o.location.x += x - min(v.x for v in b); x += max(v.x for v in b) - min(v.x for v in b) + .3; bpy.context.view_layer.update()
    hp.preview(arg('--preview'), res=(1800, 420), samples=12, fov=30)
for o, l in spread.items(): o.location = l
bpy.context.view_layer.update(); hp.export(arg('--out', 'convoy/ice_parts.glb'))
