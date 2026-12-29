"""What moves in the locks of the Cut.  run.sh tools/blender/lock/parts.py   ->  convoy/lock_parts.glb   (--out <abs path> for a trial, --preview <png>)
Every node is built round its own origin with its front towards -Z, the way a marker with ry 0 looks. src/convoy/water/gear.js copies, places, hangs and turns them.
leaf_a (2.2 x 3.8, the gateways), leaf_w (2.2 x 5, between two pounds), leaf_c (2 x 3, the culvert), leaf_sea (7 x 5): hung on a vertical axis at the origin, foot at y 0, reaching to +x, the ribs on the -z side; the other leaf of a pair is the mirror image. sluice (5 x 3): goes up and down, middle of the foot at the origin.
gear (pedestal 0.7 x 1.6 x 0.7, foot at y 0), gear_rack (goes up), gear_wheel (turns about x, at GEAR_AXLE), gear_pawl; plate_frame, plate_lit, plate_dark (the face lies 0.05 before the origin); capstan, capstan_head (turns about y), capstan_lit, chain (links along -z, PITCH apart), fairlead; pump, pump_fly (about y), pump_rod_l|r (up and down), pump_pilot; dial, needle (about z, points up at 0)."""
import os, sys, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
OAK, IRON, BRIGHT, STRAP, AMBER, DULL, INK, IVORY, BRASS, PUMP, WAX = (f'M_l_{n}' for n in ('oak', 'iron', 'bright', 'strap', 'amber', 'dull', 'ink', 'ivory', 'brass', 'pump', 'red')); LIT, LAMP = 'M_l_glow', 'M_l_lamp'
hp.reset(); arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
B = lambda x0, x1, y0, y1, z0, z1, mat=IRON, bevel=.012, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=1, **k)
N = lambda name, *o: hp.group(name, hp.flat(list(o)))
def bolt(at, r=.02, h=.012, normal=(0, 1, 0), mat=DULL):
    o = hp.cyl(r, h, mat=mat, verts=6, bevel=0); n = hp.Vector(normal); o.data.transform(hp.C @ hp.Matrix.Translation(hp.Vector(at) + n.normalized() * h * .4) @ hp.look((0, 0, 0), n) @ hp.CI); return o
hp.bolt = bolt   # six plain sides: there are hundreds of them
PITCH, GEAR_AXLE = .2, (0, 1.02, 0)

# ── leaves: a frame of oak, planks behind it, iron straps, weed up to the high-water line
def leaf(name, w, h, line, rails, brace=True):
    """line: the high-water line over the foot. rails: heights of the ribs."""
    o = [B(-.02, .30, 0, h, -.17, .17, OAK, .05), B(w - .26, w - .01, .0, h, -.15, .15, OAK, .03)]   # heel post, mitre post
    for y in [.14, *rails, h - .15]: o.append(B(.28, w - .24, y - .13, y + .13, -.14, .03, OAK, .02))
    n = max(4, round((w - .5) / .27)); W = (w - .5) / n
    for i in range(n):
        x = .27 + i * W; d = .006 * (i * 7 % 3); lo = B(x + .006, x + W - .006, .02, line, .03 - d * .3, .10 - d, OAK, 0); up = B(x + .006, x + W - .006, line + .006, h - .02, .03 - d * .3, .10 - d, OAK, 0); hp.secondary(lo); o += [lo, up]
    for y in [.14, *rails, h - .15]:   # straps round the heel post and along the ribs, both sides
        L = min(1.1, w * .5); o += [B(-.035, L, y - .045, y + .045, -.19, -.135, STRAP, .006), B(-.035, L * .8, y - .045, y + .045, .10, .175, STRAP, 0), B(-.04, -.012, y - .045, y + .045, -.18, .17, STRAP, 0)]
        o += [hp.bolt((x, y, -.19), .022, .016, (0, 0, -1), DULL) for x in (.12, L * .55, L * .9)]
        o += [B(w - .30, w + .0, y - .04, y + .04, -.17, -.145, STRAP, .005), hp.bolt((w - .2, y, -.17), .02, .014, (0, 0, -1), DULL)]
    if brace: o += hp.strut((.34, h - .34, -.165), (w - .32, .34, -.165), .10, .022, STRAP, .004)
    o += [hp.cyl(.09, .14, at=(.13, h + .03, 0), mat=STRAP, verts=12), hp.cyl(.07, .06, at=(.13, -.01, 0), mat=DULL, verts=10)]
    return N(name, o)
leaf('leaf_a', 2.2, 3.8, 3.1, [1.3, 2.5]); leaf('leaf_w', 2.2, 5.0, 4.3, [1.3, 2.5, 3.7]); leaf('leaf_c', 2.0, 3.0, 2.6, [1.45]); leaf('leaf_sea', 7.0, 5.0, 4.3, [1.35, 2.55, 3.75])
s = [B(-2.48, 2.48, y - .13, y + .13, -.17, .0, OAK, .02) for y in (.14, 1.05, 1.95, 2.84)] + [B(x - .13, x + .13, .0, 2.98, -.15, .02, OAK, .02) for x in (-2.35, 0, 2.35)]
for i in range(18): s.append(hp.secondary(B(-2.48 + i * .2756, -2.48 + (i + 1) * .2756 - .012, .01, 2.97, .02, .10 - .006 * (i * 7 % 3), OAK, 0)))
for x in (-1.2, 1.2): s += [B(x - .07, x + .07, .1, 6.0, -.24, -.17, STRAP, .008), *[B(x - .05, x + .05, 3.1 + j * .16, 3.18 + j * .16, -.285, -.24, STRAP, 0) for j in range(18)], *[hp.bolt((x, y, -.24), .03, .02, (0, 0, -1), DULL) for y in (.3, 1.05, 1.95, 2.7)]]
s += [B(-2.4, 2.4, y - .04, y + .04, -.19, -.165, STRAP, .005) for y in (.5, 2.4)]; N('sluice', s)

# ── paddle gear: two cast cheeks, a rack between them, a wheel with its pawl, a crank
cheek = [(-.31, .06), (.31, .06), (.20, .50), (.17, 1.18), (.24, 1.42), (.24, 1.52), (-.24, 1.52), (-.24, 1.42), (-.17, 1.18), (-.20, .50)]
g = [B(-.35, .35, 0, .07, -.35, .35, IRON, .012), *[hp.prism(cheek, .055, at=(x, 0, 0), plane='zy', mat=IRON, bevel=.012, seg=1) for x in (-.20, .20)], B(-.24, .24, 1.50, 1.58, -.26, .26, IRON, .015), B(-.10, .10, 1.56, 1.60, -.10, .10, DULL, .006)]
g += [hp.bolt((a * .28, .07, b * .28), .03, .025, mat=DULL) for a in (-1, 1) for b in (-1, 1)] + [hp.cyl(.075, .10, at=(x, 1.02, 0), axis='x', mat=IRON, verts=14) for x in (-.24, .24)]
g += [B(-.16, .16, .30, .38, -.12, .12, IRON, .01), B(-.09, .09, 1.22, 1.38, -.42, -.24, IRON, .012), B(-.19, .19, .62, .84, -.225, -.205, AMBER, .004)]   # the arm that holds the plate; a painted number plate
N('gear', g)
N('gear_rack', B(-.045, .045, .12, 1.78, -.035, .035, BRIGHT, .006), [B(-.04, .04, .2 + i * .075, .238 + i * .075, .035, .066, BRIGHT, 0) for i in range(20)], B(-.06, .06, 1.74, 1.82, -.05, .05, AMBER, .01))
ax = GEAR_AXLE[1]; wheel = [hp.cyl(.032, .82, at=(.06, ax, 0), axis='x', mat=BRIGHT, verts=10), hp.cyl(.20, .035, at=(.29, ax, 0), axis='x', mat=IRON, verts=20, bevel=.006, seg=1), *[hp.box((.034, .05, .035), at=(.29, ax + .205 * math.cos(a), .205 * math.sin(a)), rot=(math.degrees(a) + 12, 0, 0), mat=IRON, bevel=0) for a in (2 * math.pi * i / 12 for i in range(12))], hp.cyl(.09, .11, at=(0, ax, .10), axis='x', mat=BRIGHT, verts=12, bevel=.01, seg=1)]
wheel += [B(.42, .46, ax - .03, ax + .34, -.03, .03, IRON, .01), hp.cyl(.026, .20, at=(.55, ax + .30, 0), axis='x', mat=OAK, verts=10)]
hp.group('gear_wheel', hp.flat(wheel), pivot=GEAR_AXLE); hp.group('gear_pawl', [hp.prism([(-.03, -.03), (.03, -.03), (.045, .16), (-.02, .18)], .03, at=(.29, ax + .26, -.15), plane='zy', rot=(-52, 0, 0), mat=BRIGHT, bevel=.005, seg=1)], pivot=(.29, ax + .30, -.18))

# ── the plate: an amber lens in an iron ring, a black paddle on it
ring = lambda r0, r1, z0, z1: [(r1, z0), (r1, z1), (r0, z1), (r0, z0), (r1, z0)]
N('plate_frame', hp.lathe([(.29, -.02), (.30, -.09), (.36, -.09), (.365, -.02), (.33, .05), (.16, .09), (0, .09)], axis='z', mat=IRON, verts=28), hp.cyl(.29, .02, at=(0, 0, -.025), axis='z', mat=INK, verts=28, bevel=0), [hp.bolt((.332 * math.cos(a), .332 * math.sin(a), -.09), .019, .016, (0, 0, -1), DULL) for a in (math.pi * (2 * i + 1) / 8 for i in range(8))], hp.prism([(-.12, .30), (.12, .30), (.2, .44), (-.2, .44)], .16, at=(0, 0, -.06), mat=IRON, bevel=.012, seg=1))
def face(mat): return [hp.lathe([(0, -.075), (.14, -.071), (.23, -.060), (.283, -.042), (.283, -.02)], axis='z', mat=mat, verts=28, edge_angle=60), B(-.035, .035, -.19, .02, -.083, -.066, INK, 0), B(-.10, .10, .02, .15, -.083, -.066, INK, 0)]
N('plate_lit', face(LIT)); N('plate_dark', face(DULL))

# ── capstan, and the chain that holds the sea gate
N('capstan', hp.lathe([(.75, 0), (.75, .10), (.70, .14), (.52, .16), (.52, .20), (0, .20)], mat=IRON, verts=28), [B(-.06, .06, .10, .19, .56, .72, BRIGHT, .01) if not i else hp.move([B(-.06, .06, .10, .19, .56, .72, BRIGHT, .01)], rot=(0, i * 60, 0)) for i in range(6)], hp.bolt_ring((0, .14, 0), .66, 12, .028, .02, mat=DULL, phase=.26))
bars = [hp.move([B(-.04, .04, .90, .98, -1.06, -.34, OAK, .014), B(-.055, .055, .885, .995, -.60, -.52, STRAP, .006)], rot=(0, i * 60, 0)) for i in range(6)]
N('capstan_head', hp.lathe([(.44, .20), (.47, .24), (.36, .36), (.33, .52), (.37, .70), (.50, .80), (.58, .84), (.58, 1.02), (.50, 1.07), (.30, 1.10), (0, 1.10)], mat=IRON, verts=28), hp.lathe([(.585, .86), (.598, .865), (.598, .885), (.585, .89)], mat=AMBER, verts=28), hp.lathe([(.585, .985), (.598, .99), (.598, 1.01), (.585, 1.015)], mat=AMBER, verts=28), bars, [hp.torus(.385 - .018 * abs(i - 1), .036, at=(0, .36 + i * .085, 0), mat=DULL, seg=24, sides=5) for i in range(3)], [hp.move([B(-.03, .03, .22, .80, -.42, -.35, IRON, .012)], rot=(0, i * 60 + 30, 0)) for i in range(6)])
N('capstan_lit', hp.lathe([(.30, 1.101), (.34, 1.112), (.44, 1.100), (.45, 1.085)], mat=LIT, verts=28))
def link(z, flat): o = hp.torus(.060, .017, mat=DULL, seg=8, sides=3); o.data.transform(hp.xf() @ hp.Matrix.Diagonal((.8, 1.85, 1, 1))); hp.move([o], at=(0, 0, z), rot=(0, 0, 0 if flat else 90)); return o
N('chain', [link(-i * PITCH * .5, i % 2) for i in range(66)]); N('fairlead', B(-.26, .26, 0, .06, -.2, .2, IRON, .01), B(-.24, -.15, .05, .36, -.10, .10, IRON, .012), B(.15, .24, .05, .36, -.10, .10, IRON, .012), hp.cyl(.09, .30, at=(0, .15, 0), axis='x', mat=BRIGHT, verts=14, r2=.09), B(-.24, .24, .30, .37, -.08, .08, IRON, .012))

# ── back-pump: a lift pump in a riveted case, its flywheel on top, its delivery pipe up to the roof
flange = lambda y, r, x=0, z=0: [hp.cyl(r, .09, at=(x, y, z), mat=PUMP, verts=24, bevel=.012, seg=1), *hp.bolt_ring((x, y + .045, z), r - .05, 10, .026, .025, mat=DULL)]
p = [hp.lathe([(1.86, 0), (1.86, .16), (1.72, .20), (1.62, .24), (1.62, .95), (1.72, 1.12), (1.80, 1.42), (1.72, 1.72), (1.60, 1.90), (1.52, 2.30), (1.20, 2.62), (.74, 2.80), (.58, 2.86), (.58, 3.10), (0, 3.10)], mat=PUMP, verts=36, edge_angle=52)]
p += [hp.lathe([(1.625, y - .05), (1.66, y - .04), (1.66, y + .04), (1.625, y + .05)], mat=IRON, verts=40) for y in (.42, .86)] + [hp.bolt((1.66 * math.cos(a), .42 + .44 * (i % 2), 1.66 * math.sin(a)), .022, .02, (math.cos(a), 0, math.sin(a)), DULL) for i, a in ((i, 2 * math.pi * i / 40) for i in range(40))] + hp.bolt_ring((0, .16, 0), 1.79, 16, .045, .05, mat=DULL)
p += [hp.move([B(-.05, .05, .2, 1.1, 1.58, 1.82, PUMP, .015)], rot=(0, a, 0)) for a in range(22, 360, 45)]   # ribs
p += [hp.cyl(.34, .16, at=(0, .72, -1.62), axis='z', mat=PUMP, verts=20), hp.cyl(.27, .04, at=(0, .72, -1.71), axis='z', mat=BRASS, verts=20), *hp.bolt_ring((0, .72, -1.70), .305, 8, .022, .02, (0, 0, -1), DULL)]   # handhole
p += [B(-.34, -.22, 2.76, 3.98, -.12, .12, IRON, .02), B(.22, .34, 2.76, 3.98, -.12, .12, IRON, .02), B(-.36, .36, 3.96, 4.12, -.16, .16, IRON, .02), hp.cyl(.10, .16, at=(0, 4.16, 0), mat=BRASS, verts=16)]
pipe = hp.tube([(0, 1.45, 1.35), (0, 2.6, 1.42), (0, 13.4, 1.42)], .40, PUMP, 18, fillet=.5); p += [pipe, *[flange(y, .52, 0, 1.42) for y in (2.9, 5.4, 8.0, 10.6)]]
p += [hp.tube([(-1.1, 2.2, -.95), (-1.1, 2.75, -.95), (-.45, 2.95, -.3)], .05, BRASS, 8, fillet=.2), hp.tube([(1.1, 2.2, -.95), (1.1, 2.75, -.95), (.45, 2.95, -.3)], .05, BRASS, 8, fillet=.2), hp.cyl(.17, .08, at=(0, 2.32, -1.42), axis='z', rot=(-14, 0, 0), mat=BRASS, verts=18), hp.cyl(.145, .02, at=(0, 2.32, -1.465), axis='z', rot=(-14, 0, 0), mat=IVORY, verts=18)]
N('pump', p)
N('pump_fly', hp.torus(1.02, .085, at=(0, 3.44, 0), mat=IRON, seg=32, sides=6), [hp.move([B(-.045, .045, 3.40, 3.48, -1.0, -.1, IRON, .012)], rot=(0, a, 0)) for a in range(0, 360, 60)], hp.cyl(.15, .22, at=(0, 3.44, 0), mat=IRON, verts=16), hp.cyl(.055, 1.0, at=(0, 3.46, 0), mat=BRIGHT, verts=12), hp.move([B(-.16, .16, 3.36, 3.52, -1.10, -.94, AMBER, .01)], rot=(0, 30, 0)))
for k, x in (('l', -.78), ('r', .78)): N(f'pump_rod_{k}', hp.cyl(.05, .95, at=(x, 2.95, -.35), mat=BRIGHT, verts=12), hp.cyl(.085, .10, at=(x, 3.42, -.35), mat=BRASS, verts=12))
N('pump_pilot', hp.sphere(.055, at=(0, 2.62, -1.24), mat=LAMP, seg=12, rings=8))

# ── dial: how high the water stands in a shaft. 0 at the lower left, 270 degrees round to the lower right
R = .74; ang = lambda k: math.radians(225 - 270 * k); at = lambda k, r: (-r * math.cos(ang(k)), r * math.sin(ang(k)))   # seen from the front (-z), left is +x
d = [hp.lathe([(R - .02, -.10), (R + .02, -.13), (R + .08, -.12), (R + .10, -.02), (R + .10, .10), (0, .10)], axis='z', mat=BRASS, verts=44), hp.cyl(R - .015, .05, at=(0, 0, -.02), axis='z', mat=IVORY, verts=44, bevel=0)]
for i in range(41):
    k = i / 40; big = i % 10 == 0; mid = i % 5 == 0; r1 = R - .05; r0 = r1 - (.17 if big else .11 if mid else .06); a, b = at(k, r0), at(k, r1); w = .026 if big else .014; c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -.047); d.append(hp.box((w, r1 - r0, .006), at=c, rot=(0, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90), mat=WAX if k >= .75 else INK, bevel=0))
arc = [at(.75 + .25 * i / 10, R - .27) for i in range(11)]; d += [hp.tube([(x, y, -.048) for x, y in arc], .013, WAX, 4), B(-.17, .17, -.42, -.36, -.054, -.045, INK, 0), B(-.12, .12, -.50, -.47, -.054, -.045, INK, 0)]
d += [B(-.30, .30, R + .06, R + .13, -.34, .02, IRON, .012), B(-.24, .24, R + .045, R + .06, -.30, -.10, LAMP, 0), *[hp.bolt((x, y, -.12), .03, .03, (0, 0, -1), DULL) for x, y in ((R * .76 + .02, R * .76 + .02), (-R * .76 - .02, -R * .76 - .02), (R * .76 + .02, -R * .76 - .02), (-R * .76 - .02, R * .76 + .02))]]
N('dial', d); N('needle', hp.prism([(-.022, -.16), (.022, -.16), (.030, 0), (.010, .56), (-.010, .56), (-.030, 0)], .010, at=(0, 0, -.075), mat=INK, bevel=0), hp.cyl(.055, .03, at=(0, 0, -.075), axis='z', mat=BRASS, verts=16))

import bpy
# Apart, so that nothing shades anything else while it is baked.
spread = {}; x = 0
for o in sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name): spread[o] = o.location.copy(); o.location.x += x; x += 16
for o in spread: print(o.name, len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
hp.finish(samples=24, distance=.8)
if arg('--preview'): 
    x = 0
    for o in spread: b = [o.matrix_world @ hp.Vector(c) for c in o.bound_box]; o.location.x += x - min(v.x for v in b); x += max(v.x for v in b) - min(v.x for v in b) + .4; bpy.context.view_layer.update()
    hp.preview(arg('--preview'), res=(1600, 500), samples=12, fov=30)
for o, l in spread.items(): o.location = l
bpy.context.view_layer.update(); hp.export(arg('--out', 'convoy/lock_parts.glb'))
