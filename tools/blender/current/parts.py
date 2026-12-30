"""What the hazards of the electric works are made of.  run.sh tools/blender/current/parts.py   ->  convoy/station_parts.glb   (--out <abs path> for a trial, --preview <png>)
Every node is built round its own origin with its front towards -Z, the way a marker with ry 0 looks. src/convoy/current/gear.js copies, places, hangs and turns them.
breaker_frame, breaker_lit, breaker_dark: ROUND, a slate disc with a copper rim, origin on the marker; knife (the blade with its handle across the plate, turns about x at KNIFE: 0 is home, positive is open);
pipe_frame, pipe_lit, pipe_dark: SQUARE, a riveted board with a white border, origin on the marker, 0.36 from the middle of its pipe; gland (what sits on top of a standpipe, y 0 at 2.4 m), wheel (on its spindle, turns about y, origin in its hub);
edge_wood, edge_slate, edge_stone (the frame of a pan: 2 m along z from 0, its inner face at x 0, the bank towards +x, y 0 at the floor);
slat (one bar of a shutter, 1 m along x, 0.2 high, foot at y 0), rubber_lip (its lowest), hood (what it rolls up in, 1 m along x, foot at y 0, back on the wall at z 0), hood_end (closes one at x 0, towards +x), guide (1 m high, x 0 is the edge of the opening, the wall towards +x);
motor (shaft along x, coming out at x 0, the machine towards +x, back on the wall at z 0), rotor (its fan, turns about x, origin at ROTOR), conduit (1 m along z, stretched), box (where a conduit starts, on the wall at z 0);
walk (1 m of the walkway along z, 2 m wide, top at y 0), pinion (about x), walk_motor (under a gallery, the pinion at its origin);
earth_board (the main earthing switch, back on the wall at z 0, foot at y 0), earth_blade (three blades on one bar, turns about x at EARTH: 0 is home, upright);
meter (the charge dial), meter_needle (about z, origin at its pivot at NEEDLE, points up at 0)."""
import os, sys, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
IRON, BRIGHT, STRAP, AMBER, DULL, INK, IVORY, BRASS, RED = (f'M_l_{n}' for n in ('iron', 'bright', 'strap', 'amber', 'dull', 'ink', 'ivory', 'brass', 'red')); LIT = 'M_l_glow'; LAMP = 'M_l_lamp'
BOARD, WHITE, WHEEL, MARK = (f'M_i_{n}' for n in ('board', 'white', 'wheel', 'mark'))
COPPER, GLAZE, SLATE, MARBLE, TAR, KERB, SHUT, MOTOR, GUM, BLUE = 'M_copper', 'M_o_walnut', BOARD, IVORY, 'M_i_felt', 'M_i_band', 'M_y_galv', 'M_l_pump', INK, 'M_o_blue'   # nothing new: the convoy's palette is full to the last slots
hp.reset(); arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
B = lambda x0, x1, y0, y1, z0, z1, mat=IRON, bevel=.012, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=1, **k)
N = lambda name, *o, **k: hp.group(name, hp.flat(list(o)), **k)
def C(r, h, at, axis='y', mat=IRON, verts=12, bevel=0, **k): return hp.cyl(r, h, at=at, axis=axis, mat=mat, verts=verts, bevel=bevel, seg=1, **k)
def bolt(at, r=.02, h=.012, normal=(0, 1, 0), mat=DULL):
    o = hp.cyl(r, h, mat=mat, verts=6, bevel=0); n = hp.Vector(normal); o.data.transform(hp.C @ hp.Matrix.Translation(hp.Vector(at) + n.normalized() * h * .4) @ hp.look((0, 0, 0), n) @ hp.CI); return o
F = (0, 0, -1)
def glaze(at, h, r=.05, axis='y', n=3, s=1):
    """A porcelain insulator h long from its foot at `at`, in the brown glaze of the works."""
    p = [(r * .62, 0)]
    for i in range(n): y = h * (i + .5) / n; d = h / n * .5; p += [(r * .62, y - d * .7), (r, y - d * .25), (r * .96, y + d * .2), (r * .62, y + d * .6)]
    return hp.lathe([*p, (r * .62, h), (0, h)], at=at, axis=axis, mat=GLAZE, verts=10 if r < .07 else 14)

# ── the breaker: a slate disc in a copper rim with an amber lamp in its middle, and a knife switch lying right across it
KNIFE = (0, -.27, -.115); EARTH = (0, .72, -.22); ROTOR = (.94, .34, -.30); NEEDLE = (0, -.30, -.075)
N('breaker_frame', hp.lathe([(.245, -.03), (.255, -.055), (.285, -.06), (.375, -.045), (.385, -.03), (.385, .03), (0, .05)], axis='z', mat=BOARD, verts=32), hp.lathe([(.372, -.050), (.384, -.060), (.404, -.056), (.412, -.030), (.412, .012), (.386, .016)], axis='z', mat=COPPER, verts=32), C(.25, .02, (0, 0, -.03), 'z', INK, 28),
  [B(-.075, .075, s * .33 - .045, s * .33 + .045, -.075, -.045, COPPER, .006) for s in (-1, 1)], [B(x - .012, x + .012, .30, .395, -.150, -.07, COPPER, .003) for x in (-.038, .038)], [B(x - .014, x + .014, -.31, -.23, -.140, -.07, COPPER, .003) for x in (-.046, .046)], C(.014, .13, KNIFE, 'x', BRASS, 8),
  [bolt((s * .325 * math.cos(a), .325 * math.sin(a), -.056), .017, .018, F, BRASS) for s in (-1, 1) for a in (-.5, 0, .5)], C(.05, .20, (0, 0, .10), 'z', IRON, 10))
def disc(mat): return [hp.lathe([(0, -.085), (.12, -.081), (.19, -.071), (.24, -.052), (.24, -.03)], axis='z', mat=mat, verts=32, edge_angle=60)]
N('breaker_lit', disc(LIT)); N('breaker_dark', disc(DULL))
N('knife', hp.move([B(-.026, .026, -.03, .66, -.010, .010, COPPER, .003)], at=KNIFE), C(.034, .30, (0, KNIFE[1] + .60, KNIFE[2] - .055), 'x', INK, 12, .008), [C(.018, .075, (x, KNIFE[1] + .60, KNIFE[2] - .025), 'z', BRASS, 8) for x in (-.07, .07)], B(-.095, .095, KNIFE[1] + .575, KNIFE[1] + .625, KNIFE[2] - .014, KNIFE[2] + .014, COPPER, .004), [C(.040, .02, (s * .155, KNIFE[1] + .60, KNIFE[2] - .055), 'x', BRASS, 12) for s in (-1, 1)], B(-.055, .055, -.055, .055, KNIFE[2] - .012, KNIFE[2] - .008, MARK, 0), pivot=KNIFE)

# ── the standpipe's plate: a square board, white border, two waves and a drop; the gland and the wheel on top of the pipe
S, W = .235, .36
def square(r0, r1, z, t, mat): return [B(-r1, r1, r0, r1, z, z + t, mat, 0), B(-r1, r1, -r1, -r0, z, z + t, mat, 0), B(-r1, -r0, -r0, r0, z, z + t, mat, 0), B(r0, r1, -r0, r0, z, z + t, mat, 0)]
N('pipe_frame', B(-W, W, -W, W, -.03, .015, BOARD, .01), square(W - .05, W - .012, -.036, .008, WHITE), square(S, S + .035, -.085, .06, IRON), [bolt((a * (W - .08), b * (W - .08), -.03), .018, .02, F, DULL) for a in (-1, 1) for b in (-1, 1)], [hp.torus(.292, .030, at=(0, y, .36), axis='y', mat=IRON, seg=20, sides=6) for y in (-.24, .24)], [B(-.10, .10, y - .035, y + .035, .0, .10, IRON, .006) for y in (-.24, .24)])
wave = lambda y, w: [hp.prism([(x0, y - .018 + a), (x1, y - .018 + b), (x1, y + .018 + b), (x0, y + .018 + a)], .012, at=(0, 0, -.081), mat=MARK, bevel=0) for x0, x1, a, b in ((-w, -w / 2, 0, .035), (-w / 2, 0, .035, 0), (0, w / 2, 0, .035), (w / 2, w, .035, 0))]
drop = lambda: [hp.prism([(0, .175), (.062, .075), (.052, .030), (0, .008), (-.052, .030), (-.062, .075)], .012, at=(0, 0, -.081), mat=MARK, bevel=0)]
def pipe(mat): return [B(-S + .004, S - .004, -S + .004, S - .004, -.075, -.03, mat, .012), drop(), wave(-.065, .17), wave(-.145, .17)]
N('pipe_lit', pipe(LIT)); N('pipe_dark', pipe(DULL))
N('gland', hp.lathe([(.12, -.10), (.15, -.06), (.15, -.01), (.10, .02), (.10, .13), (.135, .15), (.135, .19), (.085, .21), (.085, .24), (0, .25)], mat=IRON, verts=16), [bolt((.112 * math.cos(a), .19, .112 * math.sin(a)), .014, .02, mat=DULL) for a in (math.pi * i / 3 for i in range(6))], C(.026, .32, (0, .34, 0), 'y', BRIGHT, 10), [B(s * .10 - .018, s * .10 + .018, .12, .40, -.018, .018, IRON, .004) for s in (-1, 1)], B(-.12, .12, .38, .42, -.03, .03, IRON, .006))
R = .30; N('wheel', hp.torus(R, .024, axis='y', mat=WHEEL, seg=26, sides=6), C(.055, .08, (0, 0, 0), 'y', BRASS, 10, .008), [hp.move([B(-.018, .018, -.014, .014, .04, R - .01, WHEEL, .004)], rot=(0, a, 0)) for a in range(0, 360, 60)])

# ── the frames of the pans: tarred boards in the fields and the beds, slate in the cell house, concrete in the yard. Two fingers over the clay, so that the brine has something to stand against
def edge(name, prof, mat, *more): N(name, hp.prism(prof, 1.992, at=(0, 0, 1), mat=mat, bevel=0), *more)
edge('edge_wood', [(-.03, -.10), (.06, -.10), (.06, .036), (.05, .045), (-.02, .045), (-.03, .036)], TAR, hp.prism([(.068, -.10), (.17, -.10), (.17, .022), (.16, .030), (.068, .030)], 1.984, at=(0, 0, 1), mat=TAR, bevel=0))
edge('edge_slate', [(-.03, -.10), (.13, -.10), (.13, .030), (.12, .040), (-.018, .040), (-.03, .028)], SLATE)
edge('edge_stone', [(-.03, -.10), (.17, -.10), (.17, .038), (.155, .050), (-.012, .050), (-.03, .032)], KERB)

# ── a shutter: slats that roll up into a hood over the opening
N('slat', B(-.5, .5, .012, .188, -.030, .030, SHUT, 0), B(-.5, .5, .070, .130, -.052, .052, SHUT, .014), B(-.5, .5, -.004, .014, -.018, .018, STRAP, 0))
N('rubber_lip', B(-.5, .5, .0, .07, -.045, .045, GUM, .01), B(-.5, .5, .07, .15, -.062, .062, IRON, .008))
N('hood', hp.prism([(0, 0), (.46, 0), (.52, .06), (.52, .40), (.38, .58), (0, .66)], 1, plane='xy', rot=(0, 90, 0), mat=SHUT, bevel=.012, seg=1), B(-.5, .5, -.025, .012, -.50, -.40, IRON, .004), [B(-.5, .5, .20, .25, -.532, -.51, IRON, 0)], B(-.03, .03, 0, .42, -.545, -.50, IRON, .006))
N('hood_end', hp.prism([(0, -.02), (.50, -.02), (.55, .05), (.55, .42), (.40, .61), (0, .69)], .05, at=(.02, 0, 0), plane='xy', rot=(0, 90, 0), mat=IRON, bevel=.008, seg=1), [bolt((.045, y, -z), .02, .02, (1, 0, 0), DULL) for y, z in ((.08, .10), (.08, .44), (.42, .44), (.55, .12))])
N('guide', B(-.05, .14, 0, 1, -.06, .0, IRON, .006), B(-.05, -.01, 0, 1, -.10, -.06, IRON, .004), [bolt((.09, y, -.06), .018, .018, F, DULL) for y in (.2, .7)])

# ── the motor on the wall beside it: gearbox, ribbed barrel, terminal box, fan cowl
m = [B(.02, 1.06, -.02, .06, -.52, 0, IRON, .012), B(.05, .32, .06, .62, -.50, -.08, MOTOR, .03), [bolt((x, y, -.50), .018, .018, F, DULL) for x in (.09, .28) for y in (.11, .57)], C(.045, .12, (.0, .34, -.30), 'x', BRIGHT, 12), C(.09, .05, (.04, .34, -.30), 'x', IRON, 14)]
m += [C(.205, .50, (.58, .34, -.30), 'x', MOTOR, 20, .012)] + [hp.move([B(.36, .80, .195, .245, -.012, .012, MOTOR, 0)], at=(0, .34, -.30), rot=(a, 0, 0)) for a in range(0, 360, 30)] + [C(.225, .05, (.345, .34, -.30), 'x', IRON, 20), C(.225, .04, (.82, .34, -.30), 'x', IRON, 20), B(.42, .72, .08, .16, -.46, -.14, IRON, .01), B(.46, .70, .56, .70, -.38, -.20, MOTOR, .015), B(.50, .66, .60, .66, -.388, -.378, BRASS, 0)]
m += [hp.torus(.21, .012, at=(1.02, .34, -.30), axis='x', mat=IRON, seg=20, sides=5), hp.torus(.12, .009, at=(1.02, .34, -.30), axis='x', mat=IRON, seg=16, sides=5), [hp.strut((.83, .34 + .21 * math.sin(a), -.30 + .21 * math.cos(a)), (1.02, .34 + .21 * math.sin(a), -.30 + .21 * math.cos(a)), .016, .016, IRON, 0) for a in (math.pi * i / 3 for i in range(6))], B(1.012, 1.028, .13, .55, -.308, -.292, IRON, 0), B(1.012, 1.028, .332, .348, -.51, -.09, IRON, 0)]
N('motor', m)
N('rotor', C(.05, .10, ROTOR, 'x', BRASS, 10), [hp.move([B(-.008, .008, .04, .185, -.055, .055, AMBER, .003)], at=ROTOR, rot=(a, 0, 0)) for a in range(0, 360, 60)], pivot=ROTOR)
N('conduit', C(.030, 1, (0, 0, .5), 'z', GUM, 8, caps=False)); N('box', B(-.13, .13, -.16, .16, -.14, 0, BOARD, .012), square(.10, .115, -.148, .01, COPPER), hp.move(glaze((0, 0, 0), .11, .05, 'y', 2), at=(0, 0, -.13), rot=(-90, 0, 0)), C(.03, .10, (0, -.21, -.06), 'y', GUM, 8))

# ── the walkway: grating between two channels, and what drives it out
N('walk', [B(s * .97 - .03, s * .97 + .03, -.19, .0, 0, 1, IRON, .006) for s in (-1, 1)], [B(s * .985 - .012, s * .985 + .012, 0, .06, 0, 1, AMBER, 0) for s in (-1, 1)], [B(-.94, .94, -.035, -.004, z - .009, z + .009, DULL, 0) for z in (i * .1 + .05 for i in range(10))], [B(x - .007, x + .007, -.03, -.006, 0, 1, DULL, 0) for x in (i * .16 - .80 for i in range(11))], B(-.94, .94, -.15, -.04, .46, .54, IRON, 0), B(.55, .63, -.19, -.14, 0, 1, BRIGHT, 0), [B(.55, .63, -.22, -.19, z, z + .05, BRIGHT, 0) for z in (i * .1 + .02 for i in range(10))])
N('pinion', C(.13, .09, (0, 0, 0), 'x', BRIGHT, 20), [hp.move([B(-.045, .045, .12, .165, -.022, .022, BRIGHT, 0)], rot=(a, 0, 0)) for a in range(0, 360, 30)], C(.045, .16, (0, 0, 0), 'x', BRASS, 10))
N('walk_motor', B(.12, .40, -.24, .20, -.20, .16, MOTOR, .025), C(.16, .44, (.62, 0, 0), 'x', MOTOR, 18, .012), [hp.move([B(.42, .82, .15, .19, -.010, .010, MOTOR, 0)], at=(0, 0, 0), rot=(a, 0, 0)) for a in range(0, 360, 36)], C(.175, .05, (.86, 0, 0), 'x', IRON, 18), C(.04, .20, (.06, 0, 0), 'x', BRIGHT, 10), B(.14, .84, .18, .30, -.10, .22, IRON, .01))

# ── the main earthing switch: three blades as long as an arm on a marble board, jaws above, the bus coming down from the roof and the strap going into the ground
e = [B(-1.12, 1.12, .20, 2.55, -.06, 0, MARBLE, .02), B(-1.20, 1.20, .12, .20, -.12, 0, IRON, .012), B(-1.20, 1.20, 2.55, 2.63, -.12, 0, IRON, .012), [B(s * 1.16 - .04, s * 1.16 + .04, .12, 2.63, -.10, 0, IRON, .01) for s in (-1, 1)], [bolt((s * 1.02, y, -.06), .035, .03, F, BRASS) for s in (-1, 1) for y in (.32, 2.43)]]
for x in (-.62, 0, .62):
    e += [hp.move(glaze((0, 0, 0), .12, .075, 'y', 2), at=(x, 1.70, -.06), rot=(-90, 0, 0)), hp.move(glaze((0, 0, 0), .12, .075, 'y', 2), at=(x, EARTH[1], -.06), rot=(-90, 0, 0))]
    e += [B(x - .085, x + .085, 1.62, 1.80, -.20, -.17, COPPER, .006), [B(x + a - .012, x + a + .012, 1.60, 1.82, -.33, -.19, COPPER, .004) for a in (-.042, .042)], B(x - .06, x + .06, 1.80, 2.55, -.20, -.175, COPPER, .004), B(x - .085, x + .085, EARTH[1] - .12, EARTH[1] + .09, -.20, -.17, COPPER, .006), [B(x + a - .012, x + a + .012, EARTH[1] - .07, EARTH[1] + .07, -.29, -.19, COPPER, .004) for a in (-.046, .046)], B(x - .06, x + .06, .36, EARTH[1] - .10, -.20, -.175, COPPER, .004)]
e += [C(.022, 1.62, EARTH, 'x', BRASS, 10), B(-.80, .80, .30, .40, -.21, -.165, COPPER, .008), B(-.07, .07, -.02, .32, -.20, -.14, COPPER, .006), hp.torus(.05, .012, at=(0, .10, -.21), axis='z', mat=BRASS, seg=14, sides=5)]
# the sign of earth, the only writing on it: a line down and three bars, each shorter
e += [B(.292, .328, 2.18, 2.38, -.066, -.058, INK, 0), [B(.31 - w, .31 + w, y - .018, y + .018, -.066, -.058, INK, 0) for y, w in ((2.18, .17), (2.11, .11), (2.04, .05))]]
for s in (-1, 1): e += [C(.075, .05, (s * .90, 2.12, -.08), 'z', IRON, 16), C(.055, .02, (s * .90, 2.12, -.11), 'z', LAMP if s < 0 else IVORY, 16)]
N('earth_board', e)
y0 = EARTH[1]; z0 = EARTH[2] - .03
N('earth_blade', [[B(x - .028, x + .028, y0 - .05, y0 + 1.06, z0 - .013, z0 + .043, COPPER, .004)] for x in (-.62, 0, .62)], B(-.72, .72, y0 + .58, y0 + .66, z0 - .075, z0 - .025, INK, .012), [C(.026, .20, (x, y0 + .62, z0 - .15), 'z', BRASS, 10) for x in (-.26, .26)], C(.036, .74, (0, y0 + .62, z0 - .26), 'x', RED, 14, .010), [C(.044, .025, (s * .37, y0 + .62, z0 - .26), 'x', BRASS, 14) for s in (-1, 1)], pivot=EARTH)

# ── the charge dial: a moving-coil meter the size of a window. 0 on the left, 45 degrees either way; five long marks; the last fifth is blue
cy = NEEDLE[1]; ang = lambda k: math.radians(135 - 90 * k); at = lambda k, r: (-r * math.cos(ang(k)), cy + r * math.sin(ang(k)))   # seen from the front (-z), left is +x
d = [B(-.70, .70, -.52, .54, -.10, .06, BOARD, .03), B(-.62, .62, -.18, .46, -.108, -.02, IVORY, .004), [B(-.66, .66, .46, .50, -.135, -.09, BRASS, .006), B(-.66, .66, -.22, -.18, -.135, -.09, BRASS, .006), B(-.66, -.62, -.18, .46, -.135, -.09, BRASS, .006), B(.62, .66, -.18, .46, -.135, -.09, BRASS, .006)]]
for i in range(21):
    k = i / 20; big = i % 5 == 0; r1 = .70; r0 = r1 - (.11 if big else .05); a, b = at(k, r0), at(k, r1); d.append(hp.box((.020 if big else .009, r1 - r0, .006), at=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -.111), rot=(0, 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90), mat=INK, bevel=0))
d += [hp.tube([(*at(i / 24, .575), -.110) for i in range(20)], .006, INK, 4), hp.tube([(*at(.8 + i / 30, .575), -.111) for i in range(7)], .020, BLUE, 6), C(.10, .05, (0, cy, -.115), 'z', INK, 20, .008), C(.03, .03, (0, -.42, -.105), 'z', BRASS, 10), [bolt((s * .60, y, -.10), .03, .025, F, BRASS) for s in (-1, 1) for y in (-.44,)], B(-.34, .34, .56, .62, -.36, .02, IRON, .012), B(-.28, .28, .545, .56, -.32, -.14, LAMP, 0), [glaze((s * .42, -.64, 0), .12, .055) for s in (-1, 1)], [C(.03, .10, (s * .42, -.68, 0), 'y', COPPER, 8) for s in (-1, 1)]]
N('meter', d); N('meter_needle', hp.prism([(-.012, 0), (.012, 0), (.005, .66), (-.005, .66)], .008, at=(NEEDLE[0], NEEDLE[1], -.124), mat=INK, bevel=0), pivot=NEEDLE)

import bpy
spread = {}; x = 0   # apart, so that nothing shades anything else while it is baked
for o in sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name): spread[o] = o.location.copy(); o.location.x += x; x += 8
for o in spread: print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
hp.finish(samples=24, distance=.6)
if arg('--preview'):
    x = 0
    for o in spread: b = [o.matrix_world @ hp.Vector(c) for c in o.bound_box]; o.location.x += x - min(v.x for v in b); x += max(v.x for v in b) - min(v.x for v in b) + .3; bpy.context.view_layer.update()
    hp.preview(arg('--preview'), res=(1800, 420), samples=12, fov=30)
for o, l in spread.items(): o.location = l
bpy.context.view_layer.update(); hp.export(arg('--out', 'convoy/station_parts.glb'))
