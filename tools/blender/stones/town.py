"""Basin Nine's salt, which the rain is taking (convoyArt.washed), and the table on the flooded flats (convoyArt.mirror).  run.sh tools/blender/stones/town.py   ->  convoy/stones_town.glb   (--out <abs path> for a trial, --preview <png>)
Each node round its own origin, on the ground, y up; src/convoy/stonetown.js places them. Salt (M_saltstone, instanced): heap (1 m across the radius, 0.85 high, as a shovel leaves it), step (the new step of the bandstand, 1.8 m along x), foot (a sawn block under a plank).
shovel (stuck upright, its blade 0.12 in whatever it stands in), plank (a table top 1.9 m along z with what was put on it, turns about x at the origin, which is under its far end at +z, top at y 0.04), cellar (the salt cellar, empty).
flats (the laid table with its cloth, two chairs, bread, a pot and a lamp that burns; its origin on the ground under the middle of the table; the empties STEAM_1 and LAMP)."""
import os, sys, math, random; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
from mathutils import Vector, noise
SALT = 'M_saltstone'; RAW, RED, SHELL = 'M_t_wood', 'M_l_red', 'M_l_dull'; IRON, BRASS, INK, IVORY, GLOW = 'M_l_iron', 'M_l_brass', 'M_l_ink', 'M_l_ivory', 'M_l_lamp'; WHITE = 'M_i_white'; BREAD, COFFEE = 'M_b_bread', 'M_b_coffee'
hp.reset(); arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d; R = random.Random(4); n3 = lambda x, y, z: noise.noise(Vector((x, y, z)))
B = lambda x0, x1, y0, y1, z0, z1, mat, bevel=.006, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=1, **k)
def heap():
    o = hp.lathe([(0, .85), (.10, .82), (.24, .68), (.40, .50), (.56, .33), (.74, .17), (.90, .06), (1.02, .012), (1.06, 0)], mat=SALT, verts=26, edge_angle=180)
    for v in o.data.vertices:
        p = hp.CI @ v.co; r = math.hypot(p.x, p.z); a = math.atan2(p.z, p.x); f = 1 + .12 * n3(math.cos(a) * 1.3, math.sin(a) * 1.3, 2) + .05 * n3(p.x * 5, p.y * 5, p.z * 5); bite = max(0, 1 - ((a - 1.1) / .55) ** 2) * max(0, 1 - ((r - .55) / .4) ** 2); p.x *= f; p.z *= f; p.y = max(0, p.y * (1 + .10 * n3(p.x * 4, 7, p.z * 4)) - .20 * bite); v.co = hp.P(p)
    lumps = [hp.box([R.uniform(.05, .13) for _ in range(3)], at=(d * math.cos(a), .03, d * math.sin(a)), rot=(R.uniform(0, 40), R.uniform(0, 90), 0), mat=SALT, bevel=.012, seg=1) for a, d in ((R.uniform(0, 6.28), R.uniform(.9, 1.35)) for _ in range(11))]; return [o, lumps]
N = lambda name, *o: hp.group(name, hp.flat(list(o)))
N('heap', heap()); N('step', B(-.9, .9, 0, .24, -.32, .32, SALT, .02), B(-.86, .86, .235, .25, -.28, .28, SALT, .004)); N('foot', B(-.2, .2, 0, .40, -.2, .2, SALT, .018), B(-.17, .17, .40, .72, -.17, .17, SALT, .018))
N('shovel', hp.move([hp.cyl(.017, 1.15, at=(0, .86, 0), mat=RAW, verts=8, bevel=0), hp.prism([(-.13, .30), (.13, .30), (.125, .02), (0, -.12), (-.125, .02)], .012, at=(0, 0, 0), mat=IRON, bevel=.003, seg=1), hp.tube([(-.07, 1.42, 0), (-.07, 1.52, 0), (.07, 1.52, 0), (.07, 1.42, 0), (0, 1.36, 0)], .013, mat=RAW, verts=6), B(-.02, .02, .26, .42, -.018, .018, IRON)], rot=(9, 20, 6)))
def bowl(x, y, z, r=.075): return hp.lathe([(0, y + .006), (r * .5, y + .008), (r * .92, y + .042), (r, y + .046), (r, y + .040), (r * .55, y), (0, y)], at=(x, 0, z), mat=WHITE, verts=14)
def cup(x, y, z, c=True): return [hp.lathe([(.032, y), (.036, y + .07), (.033, y + .07), (.029, y + .055)], at=(x, 0, z), mat=WHITE, verts=12), hp.torus(.018, .005, at=(x + .045, y + .037, z), axis='z', mat=WHITE, seg=10, sides=5), hp.cyl(.030, .004, at=(x, y + .054, z), mat=COFFEE if c else WHITE, verts=10, bevel=0)]
N('plank', B(-.25, -.005, 0, .04, -1.9, 0, RAW, .006), B(.005, .25, 0, .04, -1.9, 0, RAW, .006), [B(-.23, .23, -.035, 0, z - .04, z + .04, RAW, .004) for z in (-.25, -1.65)], bowl(-.08, .04, -.35), bowl(.10, .04, -.72), cup(-.12, .04, -.95), cup(.05, .04, -1.3, False), B(-.10, .06, .04, .13, -1.62, -1.44, BREAD, .03))
N('cellar', hp.lathe([(0, .004), (.034, .004), (.036, .012), (.026, .02), (.032, .05), (.034, .062), (.030, .062), (.024, .026), (0, .022)], mat=BRASS, verts=16))
# ── the table on the flats
T = .78; cloth = hp.box((.98, .008, .98), at=(0, T + .004, 0), mat=WHITE, bevel=0, grid=.11)
for v in cloth.data.vertices:
    p = hp.CI @ v.co; e = max(abs(p.x), abs(p.z)) - .45
    if e > 0: s = p.x if abs(p.z) > abs(p.x) else p.z; p.y -= .20 + .03 * math.sin(s * 17); k = (.462 + .012 * math.sin(s * 21)) / max(abs(p.x), abs(p.z)); p.x *= k; p.z *= k; v.co = hp.P(p)
def chair(z, turn):
    q = [hp.tube([(g * .19, 0, -.2), (g * .185, .44, -.17), (g * .185, .455, -.1), (g * .185, .455, .15), (g * .19, .5, .19), (g * .18, .86, .25)], .012, mat=IRON, verts=6) for g in (-1, 1)] + [hp.tube([(g * .185, .45, .12), (g * .20, 0, .25)], .012, mat=IRON, verts=6) for g in (-1, 1)] + [hp.tube([(-.18, .86, .25), (.18, .86, .25)], .012, mat=IRON, verts=6)] + [B(-.21, .21, .462, .482, -.19 + i * .088, -.112 + i * .088, RAW, .004) for i in range(5)] + [B(-.185, .185, h, h + .075, z0 - .012, z0 + .006, RAW, .004) for h, z0 in ((.62, .198), (.74, .216))]
    return hp.move(q, at=(0, 0, z), rot=(0, turn, 0))
top = T + .009; plate = lambda x, z: hp.lathe([(0, top + .006), (.07, top + .006), (.115, top + .018), (.118, top + .014), (.075, top), (0, top)], at=(x, 0, z), mat=WHITE, verts=20)
lamp = [hp.lathe([(.075, 0), (.08, .02), (.075, .055), (.035, .07), (.035, .085), (0, .085)], at=(-.24, top, 0), mat=RED, verts=16), hp.lathe([(.034, .085), (.048, .12), (.05, .165), (.036, .205)], at=(-.24, top, 0), mat=GLOW, verts=14), hp.lathe([(.045, .205), (.05, .215), (.03, .25), (.018, .26), (0, .262)], at=(-.24, top, 0), mat=RED, verts=14), hp.tube([(-.24, top + .06, -.075), (-.24, top + .2, -.082), (-.24, top + .30, -.05), (-.24, top + .32, 0), (-.24, top + .30, .05), (-.24, top + .2, .082), (-.24, top + .06, .075)], .004, mat=IRON, verts=5)]
pot = [hp.lathe([(.055, 0), (.072, .015), (.066, .08), (.05, .14), (.052, .15), (.03, .165), (.012, .172), (.014, .19), (0, .195)], at=(.24, top, .05), mat=IRON, verts=16), hp.tube([(.24, top + .05, -.01), (.24, top + .09, -.05), (.24, top + .14, -.075)], .012, mat=IRON, verts=6), hp.tube([(.24, top + .13, .10), (.24, top + .12, .155), (.24, top + .05, .15), (.24, top + .035, .11)], .008, mat=INK, verts=6)]
st = N('flats', cloth, B(-.37, .37, T - .045, T - .012, -.37, .37, RAW), [B(a * .34 - .028, a * .34 + .028, 0, T - .04, b * .34 - .028, b * .34 + .028, RAW, .004) for a in (-1, 1) for b in (-1, 1)], [B(-.36, .36, T - .13, T - .04, b * .36 - .012, b * .36 + .012, RAW, .003) for b in (-1, 1)], chair(.92, 6), chair(-.90, 173), plate(0, .27), plate(0, -.27), cup(.13, top, .20), cup(-.12, top, -.20), lamp, pot, B(-.07, .06, top, top + .07, -.06, .05, BREAD, .025), hp.lathe([(0, .004), (.034, .004), (.036, .012), (.026, .02), (.032, .05), (.034, .062), (.030, .062), (.024, .026), (0, .022)], at=(.06, top, .14), mat=BRASS, verts=14))
hp.empty('STEAM_1', at=(.24, top + .20, .05), parent=st); hp.empty('LAMP', at=(-.24, top + .15, 0), parent=st)
objs = [o for o in hp.bpy.context.scene.objects if o.type == 'MESH' and not o.parent]
for i, o in enumerate(objs): o.location = hp.P((i * 6., 0, 0))
hp.finish(samples=32, distance=.7, ground=0)
for o in objs:   # salt: no grime in the masks but how thin it is
    if o.data.materials[0].name != SALT: continue
    ca = o.data.color_attributes['masks']
    for d in ca.data: c = d.color; d.color = (c[0] if o.name == 'heap' else .74 + .26 * c[0], c[1], .12, 0)
if arg('--preview'):
    for i, o in enumerate(objs): o.location = hp.P(((i % 4) * 2.6, 0, (i // 4) * 2.8))
    hp.preview(arg('--preview'), cam=(2, 3.6, -5.5), target=(3.9, .3, 1), res=(1500, 800), samples=16, fov=58)
for o in objs: o.location = (0, 0, 0)
hp.bpy.context.view_layer.update(); hp.export(arg('--out', 'convoy/stones_town.glb'))
