"""What is lead, iron, brass and granite in the hazards of the minster.  run.sh tools/blender/stones/gear.py   ->  convoy/stones_gear.glb   (--out <abs path> for a trial, --preview <png>)
Every node is built round its own origin with its front towards -Z, the way a marker with ry 0 looks. src/convoy/rain/gear.js copies, places, hangs and turns them.
spout_frame, spout_lit, spout_dark: ROUND, a lead dish with a drop on it, origin on the marker; spout_vane (the brass valve in its middle, turns about z);
awning_frame, awning_lit, awning_dark: SQUARE, a board with a white border and a strip of cloth on it; awning_crank (at its side, turns about z, origin at CRANK);
gargoyle (a lead beast, its mouth down at the origin's -0.05, 0.05..0.65 high), jaw (turns about x at JAW), pipe (1 m of down-pipe up from y 0, stretched), collar (closes it at the top, y 0 is the ceiling);
roller (1 m along x, stretched), roller_end (closes one at x 0, towards +x, with its bracket up), rail (1 m along +z from 0, stretched), bar (the front edge, 1 m along x), strip (one strip of lead cloth, 1 m along x, 1 m along +z from 0, hung between its battens, top at y 0);
mast (1 m up from y 0, stretched), arm (1 m along +z from 0, stretched), stay (1 m along +z, thin);
bell (2.2 m, the middle of its box at the origin, its yoke and the pin that sits in the salt above), saint_1, saint_2 (1.5 x 2.4 x 1.5, the middle at the origin), chain (1 m up from y 0, stretched);
dial (the rain dial, back on the wall at z +0.04, 1.1 m), needle (turns about z at NEEDLE, points up at 0);
dish_stand (the penny balance, the dish marker is the origin, which is the rim of the dish), dish (goes down when it is paid), penny, lever (turns about x at LEVER)."""
import os, sys, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
LEAD, GRAN, PALE = 'M_r_lead', 'M_r_granite', 'M_r_pale'; IRON, BRIGHT, DULL, INK, BRASS, LIT = (f'M_l_{n}' for n in ('iron', 'bright', 'dull', 'ink', 'brass', 'glow')); BOARD, WHITE, MARK = (f'M_i_{n}' for n in ('board', 'white', 'mark')); SPENT = 'M_i_spent'; COPPER = 'M_copper'
hp.reset(); arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
B = lambda x0, x1, y0, y1, z0, z1, mat=IRON, bevel=.012, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=1, **k)
def N(name, *o, **k): return hp.group(name, hp.flat(list(o)), **k)
def C(r, h, at, axis='y', mat=IRON, verts=12, bevel=0, **k): return hp.cyl(r, h, at=at, axis=axis, mat=mat, verts=verts, bevel=bevel, seg=1, **k)
def bolt(at, r=.02, h=.012, normal=(0, 0, -1), mat=DULL):
    o = hp.cyl(r, h, mat=mat, verts=6, bevel=0); n = hp.Vector(normal); o.data.transform(hp.C @ hp.Matrix.Translation(hp.Vector(at) + n.normalized() * h * .4) @ hp.look((0, 0, 0), n) @ hp.CI); return o
ringed = lambda n, r, f, a0=0: [f(r * math.cos(a), r * math.sin(a), a) for a in (a0 + 2 * math.pi * i / n for i in range(n))]

# ── the round plate: a lead dish like the mouth of a gutter, a drop of ink on the amber
N('spout_frame', hp.lathe([(.245, -.03), (.255, -.06), (.29, -.07), (.34, -.055), (.40, -.075), (.425, -.05), (.425, .0), (.39, .035), (0, .045)], axis='z', mat=LEAD, verts=22), ringed(8, .375, lambda x, y, a: hp.sphere(.026, at=(x, y, -.066), scale=(1, 1, .6), mat=LEAD, seg=5, rings=3)), C(.05, .10, (0, 0, .06), 'z', IRON, 10))
drop = lambda s, z, y=0: hp.prism([(0, s * 1.35 + y), (s * .55, s * .35 + y), (s * .72, -s * .10 + y), (s * .55, -s * .55 + y), (0, -s * .75 + y), (-s * .55, -s * .55 + y), (-s * .72, -s * .10 + y), (-s * .55, s * .35 + y)], .012, at=(0, 0, z), mat=MARK, bevel=0)
disc = lambda mat: [hp.lathe([(0, -.085), (.12, -.081), (.19, -.071), (.24, -.052), (.24, -.03)], axis='z', mat=mat, verts=22, edge_angle=60), drop(.115, -.088)]
N('spout_lit', disc(LIT)); N('spout_dark', disc(SPENT))
N('spout_vane', [hp.move([hp.prism([(-.02, .245), (.02, .245), (.045, .33), (0, .375), (-.045, .33)], .016, at=(0, 0, -.088), mat=BRASS, bevel=0)], rot=(0, 0, a)) for a in range(0, 360, 90)], hp.torus(.258, .011, at=(0, 0, -.076), axis='z', mat=BRASS, seg=20, sides=4))

# ── the square one: a board with a white border, and on the amber a strip of cloth with rain over it
S, W = .235, .36; CRANK = (.43, 0, -.05)
def square(r0, r1, z, t, mat): return [B(-r1, r1, r0, r1, z, z + t, mat, 0), B(-r1, r1, -r1, -r0, z, z + t, mat, 0), B(-r1, -r0, -r0, r0, z, z + t, mat, 0), B(r0, r1, -r0, r0, z, z + t, mat, 0)]
N('awning_frame', B(-W, W, -W, W, -.03, .015, BOARD, .01), square(W - .05, W - .012, -.036, .008, WHITE), square(S, S + .035, -.085, .035, LEAD), [bolt((a * (W - .08), b * (W - .08), -.03), .018, .02, mat=DULL) for a in (-1, 1) for b in (-1, 1)], B(W - .02, CRANK[0] + .05, -.045, .045, -.03, .015, IRON, .008))
cloth = lambda: [hp.prism([(-.18, .035), (-.12, .012), (-.06, .035), (0, .012), (.06, .035), (.12, .012), (.18, .035), (.18, .09), (-.18, .09)], .012, at=(0, 0, -.081), mat=MARK, bevel=0), B(-.012, .012, -.17, .012, -.087, -.075, MARK, 0), [hp.prism([(x + .02, y + .05), (x + .035, y + .05), (x + .005, y), (x - .010, y)], .012, at=(0, 0, -.081), mat=MARK, bevel=0) for x, y in ((-.13, .125), (-.04, .125), (.05, .125), (.14, .125))]]
plate = lambda mat: [B(-S + .004, S - .004, -S + .004, S - .004, -.075, -.03, mat, .012), cloth()]
N('awning_lit', plate(LIT)); N('awning_dark', plate(SPENT)); N('awning_crank', C(.03, .06, CRANK, 'z', BRASS, 10), B(CRANK[0] - .014, CRANK[0] + .014, 0, .17, CRANK[2] - .035, CRANK[2] - .015, BRIGHT, .004), C(.017, .09, (CRANK[0], .155, CRANK[2] - .065), 'z', INK, 8), pivot=CRANK)

# ── the gargoyle: a lead beast that hangs under its pipe with its mouth over the ring. Its face is to -z
JAW = (0, .20, -.02); wing = lambda s: hp.prism([(.30, .60), (.02, .66), (-.16, .56), (-.10, .46), (-.20, .40), (-.08, .34), (-.12, .24), (.04, .28), (.16, .22), (.28, .34)], .035, at=(s * .27, 0, 0), plane='zy', rot=(0, s * -14, s * 10), mat=LEAD, bevel=.01, seg=1)
eye = lambda s: [hp.sphere(.030, at=(s * .105, .40, -.262), mat=INK, seg=6, rings=4), hp.sphere(.055, at=(s * .105, .425, -.225), scale=(1, .7, 1), mat=LEAD, seg=8, rings=4)]
N('gargoyle', hp.lathe([(0, .66), (.20, .655), (.23, .60), (.21, .50), (.25, .38), (.22, .26), (.15, .18), (.13, .02), (.155, -.03), (.13, -.05), (.10, -.03), (.10, .2)], mat=LEAD, verts=14), hp.sphere(.20, at=(0, .36, -.12), scale=(.95, .85, .95), mat=LEAD, seg=12, rings=7), hp.sphere(.13, at=(0, .29, -.235), scale=(1, .62, .85), mat=LEAD, seg=9, rings=5), [[wing(s), eye(s), hp.lathe([(.05, 0), (.035, .07), (0, .15)], at=(s * .13, .50, -.13), rot=(-24, 0, -s * 26), mat=LEAD, verts=8), hp.sphere(.022, at=(s * .045, .305, -.345), mat=INK, seg=6, rings=4)] for s in (-1, 1)], [hp.torus(.135 + .012 * i, .016, at=(0, .15 - .05 * i, 0), mat=LEAD, seg=12, sides=4) for i in range(3)])
N('jaw', hp.sphere(.12, at=(0, .20, -.20), scale=(.95, .42, .95), mat=LEAD, seg=10, rings=4), [hp.lathe([(.016, 0), (0, .05)], at=(x, .235, -.29 + abs(x) * .5), mat=PALE, verts=5) for x in (-.07, -.025, .025, .07)], pivot=JAW)
N('pipe', C(.095, 1, (0, .5, 0), 'y', LEAD, 14)); N('collar', hp.lathe([(0, -.16), (.115, -.16), (.13, -.13), (.13, -.09), (.20, -.03), (.24, -.02), (.24, .02), (0, .02)], mat=LEAD, verts=16))

# ── an awning
N('roller', C(.085, 1, (0, 0, 0), 'x', LEAD, 14), [C(.10, .035, (x, 0, 0), 'x', IRON, 12) for x in (-.25, .25)]); N('roller_end', C(.13, .06, (.03, 0, 0), 'x', IRON, 16, .012), C(.04, .10, (.09, 0, 0), 'x', BRASS, 8), B(.0, .06, -.03, .26, -.045, .045, IRON, .008), hp.torus(.115, .014, at=(.075, 0, 0), axis='x', mat=BRIGHT, seg=18, sides=5))
N('rail', B(-.03, .03, -.05, .03, 0, 1, IRON, 0), B(-.055, .055, -.06, -.045, 0, 1, IRON, 0)); N('bar', B(-.5, .5, -.07, .05, -.05, .05, IRON, .014), B(-.5, .5, -.15, -.07, -.015, .015, LEAD, 0), [hp.torus(.045, .012, at=(x, -.17, 0), axis='x', mat=BRASS, seg=12, sides=5) for x in (-.33, 0, .33)])
n = 8; sag = [(i / n, -.012 - .085 * math.sin(math.pi * i / n) ** .8) for i in range(n + 1)]; N('strip', hp.prism([(z, y) for z, y in sag] + [(z, y + .014) for z, y in reversed(sag)], 1, plane='zy', mat=LEAD, bevel=0), B(-.5, .5, -.045, .0, -.028, .028, IRON, .006))
N('mast', C(.055, 1, (0, .5, 0), 'y', IRON, 10)); N('arm', B(-.045, .045, -.07, .07, 0, 1, IRON, 0)); N('stay', C(.014, 1, (0, 0, .5), 'z', BRIGHT, 6))

# ── what hangs: a bell 2.2 m wide with its yoke; two evangelists in granite, one with a book, one with a lantern
prof = [(.0, .98), (.20, .98), (.42, .94), (.55, .83), (.60, .62), (.63, .30), (.68, -.05), (.76, -.42), (.90, -.78), (1.04, -.98), (1.08, -1.06), (1.06, -1.10), (.98, -1.08), (.88, -.86), (.70, -.40), (.58, .10), (.52, .60), (.36, .80), (0, .84)]
N('bell', hp.lathe(prof, mat=BRASS, verts=28, edge_angle=50), [hp.torus(r, .016, at=(0, y, 0), mat=BRASS, seg=28, sides=4) for r, y in ((.615, .50), (.622, .43), (.80, -.56), (.835, -.63), (1.0, -.93))], [hp.torus(.13, .035, at=(.10 * math.cos(a), 1.02, .10 * math.sin(a)), axis='x' if i % 2 else 'z', mat=IRON, seg=10, sides=5) for i, a in enumerate((0, 1.57, 3.14, 4.71))], C(.045, .55, (0, 1.36, 0), 'y', IRON, 10), C(.04, 1.35, (0, .1, 0), 'y', IRON, 8), hp.sphere(.17, at=(0, -.72, 0), scale=(1, 1.25, 1), mat=IRON, seg=12, rings=8), [hp.box((.05, .22, .015), at=(.655 * math.cos(a), .14, .655 * math.sin(a)), rot=(0, -math.degrees(a) + 90, 0), mat=BRASS, bevel=.004, seg=1) for a in (2 * math.pi * i / 10 for i in range(10))])
def saint(k):
    folds = []; V = 26
    robe = hp.lathe([(.0, 1.0), (.10, .99), (.13, .90), (.30, .82), (.36, .70), (.34, .45), (.33, .20), (.38, -.15), (.45, -.55), (.52, -.86), (.50, -.90), (0, -.90)], mat=GRAN, verts=V, edge_angle=70)
    for v in robe.data.vertices:
        p = hp.CI @ v.co; a = math.atan2(p.z, p.x); r = math.hypot(p.x, p.z); t = max(0, min(1, (.75 - p.y) / 1.1)); f = 1 + t * .11 * math.sin(a * 9 + 1.3 * math.sin(p.y * 2 + k)); p.x *= f * (1.12 - .1 * t); p.z *= f * .86; v.co = hp.P(p)
    head_ = [hp.sphere(.17, at=(0, .97, -.03), scale=(.88, 1.12, .98), mat=GRAN, seg=14, rings=10), hp.lathe([(.205, -.16), (.215, .0), (.17, .15), (0, .215)], at=(0, .98, .03), mat=GRAN, verts=14), hp.sphere(.13, at=(0, .82, -.13), scale=(.75, 1.15, .55), mat=GRAN, seg=10, rings=6), B(-.018, .018, .93, .99, -.215, -.18, GRAN, .008)]
    halo = [hp.torus(.30, .022, at=(0, 1.0, .16), axis='z', mat=BRASS, seg=26, sides=5)]
    arm = lambda s, h: [hp.tube([(s * .33, .70, 0), (s * .44, .36, -.05), (s * .16, h, -.36)], .095, mat=GRAN, verts=9, fillet=.10), hp.sphere(.075, at=(s * .13, h, -.38), mat=GRAN, seg=8, rings=6), hp.prism([(-.02, .06), (.08, -.02), (.05, -.34), (-.06, -.26)], .12, at=(s * .36, h, -.12), plane='zy', mat=GRAN, bevel=.03, seg=1)]
    out = [robe, head_, halo, arm(1, .30), arm(-1, .24 if k else .30), B(-.75, .75, -1.20, -1.02, -.75, .75, GRAN, .02), B(-.62, .62, -1.02, -.90, -.62, .62, GRAN, .025)]
    out += [hp.box((.46, .34, .09), at=(0, .36, -.44), rot=(-24, 0, 0), mat=GRAN, bevel=.012, seg=1), hp.box((.42, .30, .02), at=(0, .377, -.488), rot=(-24, 0, 0), mat=PALE, bevel=0)] if not k else [C(.022, 1.7, (-.15, .02, -.42), 'y', IRON, 8), B(-.29, -.01, .62, .66, -.56, -.28, IRON, .006), [B(-.15 + a * .12 - .012, -.15 + a * .12 + .012, .66, .98, -.42 + b * .12 - .012, -.42 + b * .12 + .012, IRON, 0) for a in (-1, 1) for b in (-1, 1)], hp.lathe([(.19, 0), (.03, .14), (0, .15)], at=(-.15, .98, -.42), mat=IRON, verts=4), B(-.21, -.09, .68, .94, -.48, -.36, PALE, .01)]
    # a lion or an eagle at the feet, as it should be
    out += [hp.sphere(.17, at=(.34, -.72, -.42), scale=(.9, .95, 1.25), mat=GRAN, seg=10, rings=8), hp.sphere(.115, at=(.34, -.50, -.58), mat=GRAN, seg=10, rings=8), hp.lathe([(.05, 0), (0, .09)], at=(.34, -.52, -.68), axis='z', rot=(0, 180, 0), mat=GRAN, verts=6), [B(.34 + s * .10 - .04, .34 + s * .10 + .04, -.90, -.72, -.66, -.50, GRAN, .02) for s in (-1, 1)]]
    N(f'saint_{k + 1}', out)
saint(0); saint(1)
N('chain', [hp.move([hp.torus(.055, .015, axis='z', mat=IRON, seg=6, sides=3)], at=(0, .0625 + i * .125, 0), rot=(0, 90 * (i % 2), 0), scale=(1, 1.5, 1)) for i in range(8)])

# ── the rain dial: how much of the town is left. White from the right round to the left, the last of it ruled in ink
NEEDLE = (0, -.16, -.055); tick = lambda a, r0, r1, w, mat: hp.move([B(-w / 2, w / 2, r0, r1, -.052, -.046, mat, 0)], at=(0, NEEDLE[1], 0), rot=(0, 0, a))
N('dial', hp.lathe([(0, -.045), (.47, -.045), (.485, -.06), (.55, -.05), (.56, -.02), (.56, .04), (0, .04)], axis='z', mat=BRASS, verts=40), C(.468, .006, (0, 0, -.045), 'z', WHITE, 40), [tick(a, .42 if a % 30 else .39, .47, .009 if a % 30 else .018, MARK) for a in range(-75, 76, 15)], [tick(a, .47, .535, .05, BOARD) for a in range(45, 79, 5)],
  [B(x, x + w, -.36, -.36 + h, -.052, -.046, MARK, 0) for x, w, h in ((-.26, .10, .07), (-.15, .07, .12), (-.07, .12, .08), (.06, .05, .15), (.12, .13, .06))], B(-.30, .29, -.385, -.36, -.052, -.046, MARK, 0), drop(.05, -.049, .335), ringed(6, .52, lambda x, y, a: bolt((x, y, -.056), .014, .012, mat=IRON)))
N('needle', B(-.011, .011, -.09, .46, -.012, -.004, INK, 0), hp.prism([(-.03, .40), (.03, .40), (0, .52)], .008, at=(0, 0, -.008), mat=INK, bevel=0), C(.035, .03, (0, 0, -.01), 'z', BRASS, 12, .004))

# ── the altar: a balance. The dish on one side, a weight with a crown on it on the other; behind it the lever that shuts the gutters
LEVER = (.34, -.02, .10)
N('dish_stand', B(-.34, .44, -.05, -.018, -.12, .16, GRAN, .008), hp.lathe([(.07, -.02), (.05, .0), (.018, .03), (.018, .16), (.03, .18), (0, .20)], at=(.20, -.02, .06), mat=BRASS, verts=12), C(.055, .10, (.20, .03, -.05), 'y', BRASS, 14, .008), hp.lathe([(.05, 0), (.062, .035), (.0, .05)], at=(.20, .08, -.05), mat=BRASS, verts=8), B(.30, .38, -.03, .03, .06, .14, IRON, .01))
N('dish', hp.lathe([(0, -.016), (.07, -.014), (.115, .004), (.135, .012), (.13, .016), (.108, .009), (.065, -.008), (0, -.010)], mat=BRASS, verts=28), C(.013, .05, (0, -.035, 0), 'y', BRASS, 8)); N('penny', C(.032, .005, (0, 0, 0), 'y', COPPER, 18, .001)); N('lever', B(-.012, .012, 0, .24, -.012, .012, BRIGHT, .003), hp.sphere(.028, at=(0, .25, 0), mat=INK, seg=10, rings=6))

if arg('--preview'):
    keep = {}
    for i, o in enumerate(hp.bpy.context.scene.objects): keep[o.name] = o.location.copy(); o.location = o.location + hp.P(((i % 9) * 3., 0, (i // 9) * 3.6))
    hp.preview(arg('--preview'), cam=(12, 9, -13), target=(12, 0, 6), res=(1500, 900), samples=12, fov=62)
    for o in hp.bpy.context.scene.objects:
        if o.name in keep: o.location = keep[o.name]
    hp.bpy.context.view_layer.update()
objs = [o for o in hp.bpy.context.scene.objects if o.type == 'MESH']; at = [o.location.copy() for o in objs]
for i, o in enumerate(objs): o.location = o.location + hp.P((0, 0, 40. * i))   # nobody shades anybody else in the bake
print(' '.join(f'{o.name}:{sum(len(p.vertices) - 2 for p in o.data.polygons)}' for o in objs)); hp.finish(samples=24, distance=.8)
for o, p in zip(objs, at): o.location = p
hp.bpy.context.view_layer.update(); hp.export(arg('--out', 'convoy/stones_gear.glb'))
