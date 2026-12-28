"""Shotfirer: the pit's blaster, 1.5 m. A salt-white runner bent forward under a hard hat with one lens under its brim, a warning horn over one ear, and on its left hip a red leather satchel full of charges:
that is what one shoots at. A crimping claw on the left hand, a stick of blasting charge in the right."""
from robo import *
b = Bot('shotfirer', 53); B = hp.box

# ── pelvis: hip block, a tool belt with a reel of firing cable at the back
b.add('pelvis', B((.17, .10, .13), at=(0, .745, .02), mat=CA, bevel=.016, seg=1), plate([(-.085, .80), (.085, .80), (.062, .665), (.022, .645), (-.022, .645), (-.062, .665)], .018, at=(0, 0, -.058), plane='xy', bevel=.004), hp.torus(.112, .016, at=(0, .792, .02), axis='y', mat=RU, seg=14, sides=4), B((.040, .034, .014), at=(0, .792, -.112), mat=BR, bevel=.004, seg=1),
      hp.cyl(.060, .10, at=(.02, .755, .155), axis='x', mat=HULL, verts=14, bevel=0), *[hp.cyl(.082, .012, at=(.02 + x, .755, .155), axis='x', mat=OR, verts=16, bevel=.003, seg=1) for x in (-.056, .056)], *[ring(.062, .008, (.02 + x, .755, .155), 'x', WARN, 10, 3) for x in (-.030, 0, .030)], *hp.rod((-.05, .755, .155), (.10, .755, .155), .012, CA, 7, 0), hose([(.075, .755, .215), (.12, .82, .20), (.10, .92, .15)], .005, mat=WARN, clamps=False))
for s in (-1, 1): b.add('pelvis', knuckle((s * .078, .72, .01), .048, .045))
for i in range(3): b.add('spine', hp.cyl(.044 if i % 2 else .036, .034, at=(0, .825 + i * .036, .03), mat=CA if i % 2 else RU, verts=12, bevel=.005 if i % 2 else 0, seg=1))
for s in (-1, 1): b.add('spine', ram((s * .06, .775, -.01), (s * .088, .97, -.03), .014))

# ── chest: a riveted barrel in putty, patched, with a firing box on the front: a plunger, two terminals, a key
b.add('chest', plate([(-.115, .925), (-.155, .985), (-.150, 1.09), (-.105, 1.155), (.085, 1.160), (.130, 1.11), (.130, .97), (.080, .915)], .240, mat=OR, bevel=.016), plate([(-.120, 1.02), (-.165, 1.03), (-.160, 1.045), (.140, 1.045), (.140, 1.02)], .252, mat=CA, bevel=.003), studs((-.105, 1.120, -.128), (.105, 1.120, -.128), 3, (0, 0, -1), .007), studs((-.105, .950, -.148), (.105, .950, -.148), 5, (0, 0, -1), .007),
      B((.150, .095, .050), at=(.018, .985, -.172), mat=DK, bevel=.008, seg=1), *hp.rod((.050, 1.03, -.172), (.050, 1.075, -.172), .008, CH, 6, 0), B((.062, .014, .018), at=(.050, 1.080, -.172), mat=WARN, bevel=.004, seg=1), *[hp.cyl(.010, .018, at=(x, 1.004, -.202), axis='z', mat=BR, verts=7, bevel=0) for x in (-.030, -.004)], hp.cyl(.012, .010, at=(.056, .980, -.199), axis='z', mat=BR, verts=8, bevel=0), hose([(-.030, 1.004, -.212), (-.09, .96, -.215), (-.150, .90, -.12), (-.155, .86, -.03)], .005, mat=WARN, clamps=False),
      hp.decal('lbl_voltage', (.010, .964, -.1978), (0, 0, -1), height=.026), hp.decal('num_04', (-.075, 1.088, -.1465), (0, .1, -1), height=.046), plate([(.0, .0), (.0, .085), (.075, .095), (.085, .010)], .006, at=(.055, .955, .137), plane='xy', mat=HULL, bevel=.002), *[stud((.055 + x, .955 + y, .142), (0, 0, 1), .006) for x, y in ((.01, .01), (.012, .075), (.066, .083), (.074, .018))], hp.decal('leak_rust_1', (-.06, 1.02, .1275), (0, 0, 1), height=.10))
b.add('chest', B((.10, .14, .052), at=(-.055, 1.045, .150), mat=CA, bevel=.010, seg=1), *[B((.106, .008, .010), at=(-.055, 1.00 + i * .022, .178), mat=ST, bevel=0) for i in range(4)], # the strap of the satchel, across the body and over the right shoulder
      hp.tube([(-.170, .93, -.060), (-.090, 1.03, -.158), (.040, 1.150, -.135), (.105, 1.180, -.02), (.070, 1.150, .120), (-.080, .99, .160), (-.170, .90, .110)], .0125, WARN, 5, caps=False))
for s in (-1, 1): b.add('chest', hp.cyl(.040, .080, at=(s * .155, 1.10, 0), axis='x', mat=CA, verts=12, bevel=.005, seg=1), hp.sphere(.060, at=(s * .195, 1.125, 0), mat=OR if s > 0 else HULL, seg=10, rings=5, scale=(1, .72, 1.1)))

# ── head: a hard hat on a swan neck, brim forward, one deep lens under it
b.add('neck', hp.rod((0, 1.140, -.03), (0, 1.255, -.085), .026, CA, 10, 0), *[ring(.032, .009, (0, 1.165 + i * .026, -.042 - i * .012), 'y', RU, 8, 3) for i in range(3)])
Y = 1.32
b.add('head', B((.150, .105, .150), at=(0, 1.300, -.085), mat=CA, bevel=.022, seg=1), hp.cyl(.062, .075, at=(0, Y - .002, -.180), axis='z', mat=DK, verts=16, bevel=.006, seg=1), lens((0, Y - .002, -.224), .047, depth=.018, ring=ST, seg=16), B((.115, .022, .05), at=(0, 1.252, -.150), mat=DK, bevel=.005, seg=1), *[B((.016, .006, .012), at=(-.032 + i * .016, 1.252, -.177), mat=GL, bevel=0) for i in range(5)])
hat = [(.128, 0), (.131, .010), (.124, .050), (.100, .090), (.058, .115), (0, .122)]
b.add('head', hp.move(hp.lathe(hat, mat=HULL, verts=18), at=(0, 1.352, -.082), scale=(1, 1, 1.14)), hp.move(hp.lathe([(.100, .000), (.172, -.006), (.174, .002), (.128, .012)], mat=HULL, verts=20), at=(0, 1.352, -.094), scale=(.92, 1, 1.12)), *[hp.tube([(x, 1.362, -.225), (x * .95, 1.430, -.185), (x * .8, 1.473, -.09), (x * .9, 1.425, .025), (x, 1.362, .055)], .008, HULL, 5) for x in (-.030, .030)], hp.move(hp.lathe([(.1305, .012), (.1335, .013), (.1325, .032), (.1290, .033)], mat=WARN, verts=18), at=(0, 1.352, -.082), scale=(1, 1, 1.14)),
      B((.052, .040, .030), at=(0, 1.402, -.212), mat=CA, bevel=.006, seg=1), hp.cyl(.017, .012, at=(0, 1.402, -.232), axis='z', mat=GL, verts=9, bevel=0), hp.decal('scorch', (-.070, 1.445, -.150), (-.55, .75, -.35), height=.07))
b.add('horn', hp.cyl(.016, .05, at=(.128, 1.385, -.030), axis='x', mat=CA, verts=8, bevel=0), hp.lathe([(.012, -.045), (.016, .010), (.030, .055), (.052, .078), (.054, .074), (.030, .046), (.0, .02)], at=(.160, 1.395, -.045), axis='z', rot=(0, 180, 0), mat=BR, verts=14))

# ── the satchel: red leather, brass buckles, the ends of nine sticks under the flap, and a tell-tale that blinks
sx = -.295
b.add('satchel', B((.135, .245, .310), at=(sx, .715, .080), mat=WARN, bevel=.022, seg=1), B((.150, .020, .325), at=(sx, .612, .080), mat=DK, bevel=.006, seg=1), plate([(-.105, .862), (.265, .862), (.262, .715), (.232, .690), (-.072, .690), (-.102, .715)], .020, at=(sx - .074, 0, 0), mat=WARN, bevel=.006), B((.150, .022, .330), at=(sx, .852, .080), mat=WARN, bevel=.008, seg=1),
      *[B((.010, .110, .030), at=(sx - .088, .715, z), mat=RU, bevel=.002, seg=1) for z in (-.010, .170)], *[B((.014, .030, .042), at=(sx - .092, .690, z), mat=BR, bevel=.004, seg=1) for z in (-.010, .170)], B((.006, .062, .100), at=(sx - .0855, .775, .080), mat=HULL, bevel=0), hp.decal('lbl_hot', (sx - .0892, .775, .080), (-1, 0, 0), height=.052),
      *[hp.cyl(.020, .11, at=(sx - .036 + (i % 3) * .036, .885 + (i * 7 % 3) * .008, -.030 + (i // 3) * .050), mat=WARN if i % 4 else HULL, verts=7, bevel=0) for i in range(9)], *[hp.tube([(sx - .036 + (i % 3) * .036, .94, -.030 + (i // 3) * .050), (sx - .03, .975, .02), (sx - .015, .955, .10)], .0035, DK, 4) for i in (0, 4, 8)],
      hp.tube([(sx + .055, .845, -.055), (-.200, .905, -.075), (-.170, .930, -.060)], .0125, WARN, 5), hp.tube([(sx + .055, .845, .200), (-.200, .895, .150), (-.170, .900, .110)], .0125, WARN, 5), B((.030, .040, .060), at=(sx + .005, .872, -.085), mat=DK, bevel=.005, seg=1))
b.add('core', hp.lathe([(.017, 0), (.017, .016), (.010, .026), (0, .028)], at=(sx + .005, .892, -.085), mat=CORE, verts=9), hp.cyl(.021, .010, at=(sx + .005, .892, -.085), mat=CA, verts=9, bevel=0), B((.006, .020, .150), at=(sx - .0855, .826, .080), mat=CORE, bevel=0))

# ── arms: thin, one sleeve replaced; crimping pliers on the left
for s, u in ((1, 'r'), (-1, 'l')):
    S, E, W = V(s * .205, 1.10, 0), V(s * .255, .87, .05), V(s * .25, .655, -.045)
    b.add(f'upperarm_{u}', hp.sphere(.044, at=tuple(S), mat=CA, seg=8, rings=5), hp.strut(S, E, .036, .038, CA, .006), hp.between(S.lerp(E, .20), S.lerp(E, .72), lambda L: [B((.060, L, .064), mat=OR if s > 0 else DK, bevel=.012, seg=1), B((.064, .014, .068), at=(0, -L * .3, 0), mat=CA, bevel=0)]), ram(tuple(S + V(s * .002, -.045, .045)), tuple(E + V(0, .03, .045)), .011), knuckle(tuple(E), .031, .062, verts=10))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .14), E.lerp(W, .80), lambda L: [B((.066, L, .070), mat=OR, bevel=.012, seg=1, taper=(1.12, 1.12)), B((.074, .020, .078), at=(0, -L * .34, 0), mat=WARN if s > 0 else CA, bevel=.003, seg=1), *[B((.070, .006, .074), at=(0, L * k, 0), mat=DK, bevel=0) for k in (.05, .18)]]), hp.between(E.lerp(W, .78), E.lerp(W, 1.0), lambda L: hp.cyl(.022, L, mat=CH, verts=9, bevel=0)), hose([tuple(E + V(s * .035, .0, .04)), tuple(E + V(s * .062, -.08, .035)), tuple(W + V(s * .035, .02, .02))], .006))
b.add('hand_l', hp.cyl(.032, .03, at=(-.25, .650, -.047), mat=CA, verts=10, bevel=.004, seg=1), B((.084, .040, .056), at=(-.25, .622, -.062), mat=DK, bevel=.008, seg=1), hp.cyl(.014, .066, at=(-.25, .606, -.075), axis='z', mat=ST, verts=8, bevel=0))
def jaw(c, k): m = lambda p: [(c + k * x, y) for x, y in p]; return [plate(m([(-.014, .612), (.014, .606), (.034, .560), (.022, .505), (-.010, .478), (-.030, .484), (-.022, .505), (-.004, .528), (.010, .560), (-.008, .588)]), .030, at=(0, 0, -.075), plane='xy', mat=CA, bevel=.004), B((.010, .020, .034), at=(c + k * -.020, .492, -.075), mat=ST, bevel=0)]
b.add('claw_a', jaw(-.215, 1)); b.add('claw_b', jaw(-.285, -1))
b.add('hand_r', B((.056, .050, .060), at=(.25, .652, -.045), mat=CA, bevel=.008, seg=1), *[B((.013, .050, .022), at=(.25 + x, .625, -.052), mat=RU, bevel=.004, seg=1) for x in (-.022, 0, .022)])
b.add('stick', hp.rod((.25, .625, .070), (.25, .625, -.170), .0255, WARN, 10, .003), *[hp.cyl(.0265, .010, at=(.25, .625, z), axis='z', mat=HULL, verts=10, bevel=0) for z in (.045, -.140)], hp.cyl(.012, .022, at=(.25, .625, -.180), axis='z', mat=BR, verts=7, bevel=0), hp.tube([(.25, .625, -.188), (.255, .640, -.225), (.245, .668, -.235)], .004, HULL, 4), hp.sphere(.008, at=(.245, .672, -.236), mat=CORE, seg=6, rings=4))

# ── legs: a runner's, with salt-caked rubber soles
H, K, A, T = (V(.105, .72, .01), V(.125, .475, -.13), V(.125, .25, .125), V(.125, .045, -.015))
def leg(s, u, shin):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a, t = m(H), m(K), m(A), m(T)
    b.add(f'thigh_{u}', hp.strut(h, k, .040, .048, CA, .007), hp.between(h.lerp(k, .12), h.lerp(k, .84), lambda l: [B((.078, l, .060), at=(0, 0, -.012), mat=OR, bevel=.014, seg=1), B((.082, .014, .064), at=(0, l * .22, -.012), mat=CA, bevel=0)]), ram((s * .11, .685, .064), (s * .125, .505, -.055), .013))
    b.add(f'shin_{u}', knuckle(tuple(k), .032, .074, verts=10), hp.sphere(.044, at=tuple(k + V(0, .003, -.020)), mat=HULL, seg=8, rings=5, scale=(.95, 1.1, .6)), hp.strut(k, a, .030, .038, CA, .005), hp.between(k.lerp(a, .18), k.lerp(a, .82), lambda l: [B((.058, l, .014), at=(0, 0, .028), mat=shin, bevel=.004, seg=1), B((.060, .014, .016), at=(0, l * .2, .029), mat=CA, bevel=0)]), ram(tuple(k + V(0, -.045, .010)), tuple(a + V(0, -.044, -.038)), .010))
    b.add(f'foot_{u}', knuckle(tuple(a), .027, .060, verts=9), hp.strut(a, t, .028, .034, CA, .005), hp.between(a.lerp(t, .20), a.lerp(t, .78), lambda l: B((.048, l, .012), at=(0, 0, .024), mat=DK, bevel=.004, seg=1)), ram(tuple(a + V(0, .008, -.040)), tuple(t + V(0, .046, -.028)), .009))
    x = s * .125; b.add(f'toe_{u}', knuckle(tuple(t), .024, .072, verts=9), plate([(-.150, .010), (-.143, .034), (-.085, .058), (.010, .056), (.075, .030), (.080, .010)], .080, at=(x, 0, 0), mat=DK, bevel=.007), plate([(-.158, .0), (-.150, .022), (-.120, .026), (-.10, .012), (.055, .012), (.086, .024), (.090, .0)], .094, at=(x, 0, 0), mat=RU, bevel=.004), B((.084, .020, .040), at=(x, .044, -.108), rot=(28, 0, 0), mat=ST, bevel=.005, seg=1))
leg(1, 'r', OR); leg(-1, 'l', HULL)
b.finish()
