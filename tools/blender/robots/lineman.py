"""Lineman: a cable inspection unit, 1.75 m on its feet. A red marker drum for a body, a hat of glass-hard insulator discs over one lens, long thin limbs with climbing irons,
a carbine in the right hand, and the trolley it hangs from: two sheaves on a frame with a motor and a handle. The left hand is a hook made for that handle."""
from robo import *
b = Bot('lineman', 31); B = hp.box

# ── pelvis: a harness block with two loops, a tool pouch and a coil of line on the hip
b.add('pelvis', B((.19, .10, .14), at=(0, .925, .02), mat=CA, bevel=.016, seg=1), plate([(-.095, .985), (.095, .985), (.068, .845), (.024, .820), (-.024, .820), (-.068, .845)], .020, at=(0, 0, -.064), plane='xy', mat=DK, bevel=.004), hp.tube([(-.105, .985, -.04), (-.112, .99, .06), (0, .99, .115), (.112, .99, .06), (.105, .985, -.04), (0, .985, -.085)], .011, YE, 6, closed=True),
      B((.10, .09, .05), at=(.03, .92, .115), mat=RU, bevel=.010, seg=1), B((.104, .022, .054), at=(.03, .955, .116), mat=DK, bevel=.004, seg=1), hp.rod((.055, .95, .125), (.062, 1.03, .13), .007, YE, 6, 0), hp.rod((.015, .95, .125), (.010, 1.01, .13), .006, ST, 6, 0))
for i, (R, y) in enumerate(((.074, .900), (.080, .895), (.071, .890))): b.add('pelvis', ring(R, .0085, (-.128 - i * .015, y, .035), 'x', YE if i != 1 else HULL, 10, 3))
for s in (-1, 1): b.add('pelvis', knuckle((s * .088, .89, .01), .050, .05, verts=10))
for i in range(4): b.add('spine', hp.cyl(.046 if i % 2 else .037, .033, at=(0, .995 + i * .033, .03), mat=CA if i % 2 else RU, verts=12, bevel=.005 if i % 2 else 0, seg=1))
for s in (-1, 1): b.add('spine', ram((s * .068, .955, -.01), (s * .105, 1.16, -.03), .013))

# ── chest: a drum like the red and white markers hung on cables, shoulder yoke on top, battery behind
b.add('chest', hp.lathe([(.070, 1.105), (.118, 1.125), (.150, 1.170), (.160, 1.235)], at=(0, 0, .015), mat=OR, verts=16), hp.lathe([(.160, 1.235), (.163, 1.238), (.163, 1.312), (.160, 1.315)], at=(0, 0, .015), mat=HULL, verts=16), hp.lathe([(.160, 1.315), (.150, 1.375), (.115, 1.415), (.058, 1.43), (0, 1.43)], at=(0, 0, .015), mat=OR, verts=16),
      B((.40, .050, .085), at=(0, 1.40, .0), mat=CA, bevel=.012, seg=1), B((.20, .035, .16), at=(0, 1.425, .01), mat=DK, bevel=.010, seg=1), hp.tube(hp.fillet_path([(-.10, 1.41, -.09), (-.155, 1.30, -.125), (-.115, 1.14, -.115)], .04, 3), .012, YE, 6), hp.tube(hp.fillet_path([(.10, 1.41, -.09), (.155, 1.30, -.125), (.115, 1.14, -.115)], .04, 3), .012, YE, 6), ring(.030, .008, (0, 1.17, -.150), 'z', ST, 8, 4), B((.05, .035, .022), at=(0, 1.205, -.145), mat=CA, bevel=0),
      hp.decal('num_02', (.055, 1.275, -.1405), (.32, 0, -.95), height=.05), hp.decal('lbl_robot', (-.055, 1.277, -.1405), (-.32, 0, -.95), height=.040))
b.add('chest', B((.17, .20, .070), at=(0, 1.265, .200), mat=DK, bevel=.012, seg=1), *[B((.178, .016, .078), at=(0, y, .200), mat=CA, bevel=.003, seg=1) for y in (1.20, 1.33)], hp.decal('lbl_voltage', (0, 1.266, .2355), (0, 0, 1), height=.055), *[B((.030, .10, .035), at=(s * .062, 1.40, .215), rot=(-14, 0, 0), mat=CA, bevel=.004, seg=1) for s in (-1, 1)], hose([(.06, 1.17, .22), (.13, 1.13, .19), (.14, 1.10, .08), (.07, 1.05, .05)], .009, n=1))

# ── neck and head: insulator discs over a turned housing with one long lens
b.add('neck', hp.rod((0, 1.42, -.015), (0, 1.56, -.075), .026, CA, 10, 0), *[ring(.033, .010, (0, 1.455 + i * .028, -.030 - i * .011), 'y', RU, 10, 4, rot=(-22, 0, 0)) for i in range(3)])
b.add('head', hp.cyl(.078, .105, at=(0, 1.60, -.115), mat=CA, verts=14, bevel=.012, seg=1), hp.cyl(.052, .11, at=(0, 1.60, -.175), axis='z', mat=DK, verts=14, bevel=.008, seg=1), lens((0, 1.60, -.236), .044, depth=.022, ring=ST, seg=16), lamp((.066, 1.565, -.185), .018, seg=8), B((.05, .022, .06), at=(0, 1.545, -.15), mat=ST, bevel=.004, seg=1))
hat = lambda y, r, m: hp.lathe([(.040, y - .004), (r * .80, y - .012), (r, y - .024), (r * .99, y - .008), (r * .72, y + .014), (.040, y + .024)], at=(0, 0, -.105), mat=m, verts=18)
b.add('head', hat(1.672, .165, WARN), hat(1.712, .118, WARN), hat(1.748, .082, WARN), hp.cyl(.020, .05, at=(0, 1.785, -.105), mat=ST, verts=8, bevel=.004, seg=1), hp.decal('serial_2', (0, 1.602, -.0365), (0, 0, 1), height=.022))

# ── shoulders: a small sheave each, so that a line can run over it
for s, u, m in ((1, 'r', OR), (-1, 'l', HULL)):
    b.add(f'pauldron_{u}', hp.lathe([(.040, -.022), (.074, -.022), (.074, -.014), (.056, -.006), (.056, .006), (.074, .014), (.074, .022), (.040, .022)], at=(s * .268, 1.425, 0), axis='x', mat=m, verts=14), hp.cyl(.026, .060, at=(s * .268, 1.425, 0), axis='x', mat=CA, verts=8, bevel=0))
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'upperarm_{u}', hp.sphere(.044, at=tuple(S), mat=CA, seg=8, rings=5), hp.strut(S, E, .036, .040, CA, .006), hp.between(S.lerp(E, .20), S.lerp(E, .80), lambda L: [hp.cyl(.036, L, mat=OR, verts=10, bevel=.006, seg=1), hp.cyl(.0385, L * .22, mat=HULL, verts=10, bevel=0)]), ram(tuple(S + V(s * .004, -.05, .042)), tuple(E + V(0, .035, .040)), .011), knuckle(tuple(E), .034, .070, verts=8))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .14), E.lerp(W, .82), lambda L: [hp.cyl(.040, L, r2=.032, mat=OR if s < 0 else DK, verts=10, bevel=.006, seg=1), hp.cyl(.043, .018, at=(0, -L * .30, 0), mat=CA, verts=10, bevel=0), hp.cyl(.039, .030, at=(0, L * .22, 0), mat=HULL, verts=10, bevel=0)]), hp.between(E.lerp(W, .80), E.lerp(W, 1.0), lambda L: hp.cyl(.022, L, mat=CH, verts=8, bevel=0)), hose([tuple(E + V(s * .035, .0, .04)), tuple(E + V(s * .065, -.10, .035)), tuple(W + V(s * .034, .03, .02))], .006, verts=4, n=1))

# ── left hand: two jaws that close round the handle of the trolley
b.add('hand_l', hp.cyl(.034, .034, at=(-.28, .695, -.052), mat=CA, verts=10, bevel=.004, seg=1), B((.092, .040, .062), at=(-.28, .664, -.058), mat=DK, bevel=.008, seg=1))
def jaw(c, k): m = lambda p: [(c + k * x, y) for x, y in p]; return [plate(m([(-.012, .655), (.016, .650), (.046, .598), (.040, .540), (.004, .498), (-.030, .500), (-.012, .536), (.012, .578), (-.006, .620)]), .044, at=(0, 0, -.06), plane='xy', mat=CA, bevel=.004), B((.008, .055, .046), at=(c + k * .014, .560, -.06), rot=(0, 0, k * 8), mat=RU, bevel=0)]
b.add('claw_a', jaw(-.245, 1)); b.add('claw_b', jaw(-.315, -1))

# ── right hand and carbine: a stamped receiver, a long thin barrel, a short drum
b.add('hand_r', B((.058, .056, .064), at=(.28, .765, -.05), mat=CA, bevel=.008, seg=1), *[B((.013, .056, .024), at=(.28 + x, .735, -.055), mat=RU, bevel=.004, seg=1) for x in (-.024, 0, .024)])
X, Y = .28, .815; g = lambda *a: b.add('rifle', *a)
g(plate([(-.30, Y - .028), (-.30, Y + .022), (-.25, Y + .034), (.05, Y + .034), (.10, Y + .012), (.09, Y - .030), (-.05, Y - .040), (-.22, Y - .040)], .046, at=(X, 0, 0), mat=DK, bevel=.005), B((.052, .020, .12), at=(X, Y + .002, -.10), mat=OR, bevel=.003, seg=1), hp.cyl(.021, .15, at=(X, Y + .062, -.08), axis='z', mat=CA, verts=10, bevel=.004, seg=1), hp.cyl(.027, .03, at=(X, Y + .062, -.165), axis='z', mat=DK, verts=10, bevel=0), hp.cyl(.021, .006, at=(X, Y + .062, -.181), axis='z', mat=GL, verts=10, bevel=0), B((.018, .022, .08), at=(X, Y + .038, -.08), mat=CA, bevel=0),
  hp.rod((X, Y, -.29), (X, Y, -.66), .0125, CA, 9, 0), hp.cyl(.024, .16, at=(X, Y, -.37), axis='z', mat=RU, verts=10, bevel=.005, seg=1), *[hp.cyl(.0265, .010, at=(X, Y, z), axis='z', mat=ST, verts=10, bevel=0) for z in (-.32,)], hp.cyl(.021, .055, at=(X, Y, -.655), axis='z', mat=ST, verts=9, bevel=.004, seg=1),
  hp.cyl(.056, .050, at=(X, Y - .070, -.17), axis='x', mat=CA, verts=14, bevel=.006, seg=1), hp.cyl(.030, .058, at=(X, Y - .070, -.17), axis='x', mat=BR, verts=8, bevel=0), B((.026, .090, .038), at=(X, Y - .075, -.03), rot=(-14, 0, 0), mat=RU, bevel=.006, seg=1), hp.rod((X, Y - .004, .09), (X, Y - .010, .20), .011, CH, 7, 0), B((.030, .085, .022), at=(X, Y - .022, .205), mat=RU, bevel=.006, seg=1), hp.decal('serial_2', (X - .0235, Y + .006, -.02), (-1, 0, 0), height=.016), hp.decal('serial_2', (X + .0235, Y + .006, -.0), (1, 0, 0), height=.016))

# ── legs: long and thin, with climbing irons
H, K, A, T = (V(b.j[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot', 'toe'))
def leg(s, u, shin):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a, t = m(H), m(K), m(A), m(T)
    b.add(f'thigh_{u}', hp.strut(h, k, .036, .046, CA, .006), hp.between(h.lerp(k, .12), h.lerp(k, .84), lambda l: [B((.068, l, .014), at=(0, 0, -.032), mat=OR, bevel=.004, seg=1), B((.071, l * .20, .017), at=(0, l * .08, -.032), mat=HULL, bevel=0), *[B((.011, l * .9, .040), at=(x, 0, -.013), mat=OR, bevel=0) for x in (-.030, .030)]]), ram((s * .12, .85, .064), (s * .13, .625, -.070), .013), hp.tube([(s * .165, .80, -.075), (s * .172, .78, .0), (s * .125, .79, .055)], .0075, YE, 5))
    b.add(f'shin_{u}', knuckle(tuple(k), .032, .074, verts=10), hp.cyl(.038, .042, at=tuple(k + V(0, .003, -.014)), axis='x', mat=YE, verts=10, bevel=.007, seg=1), hp.strut(k, a, .028, .036, CA, .005), hp.between(k.lerp(a, .20), k.lerp(a, .80), lambda l: [B((.054, l, .012), at=(0, 0, .026), mat=shin, bevel=.004, seg=1), B((.057, l * .16, .014), at=(0, 0, .027), mat=HULL, bevel=0)]), ram(tuple(k + V(0, -.045, .010)), tuple(a + V(0, -.044, -.038)), .010))
    b.add(f'foot_{u}', knuckle(tuple(a), .027, .060, verts=9), hp.strut(a, t, .026, .034, CA, .005), hp.between(a.lerp(t, .20), a.lerp(t, .80), lambda l: B((.046, l, .012), at=(0, 0, .024), mat=DK, bevel=.004, seg=1)), hp.rod(tuple(a.lerp(t, .25) + V(-s * .032, 0, 0)), tuple(a.lerp(t, .95) + V(-s * .040, 0, .02)), .008, ST, 6, 0), hp.rod(tuple(a.lerp(t, .95) + V(-s * .040, 0, .02)), tuple(t + V(-s * .070, -.005, -.02)), .008, BLADE, 5, 0))
    x = s * .13; b.add(f'toe_{u}', knuckle(tuple(t), .023, .068, verts=9), plate([(-.150, .010), (-.143, .030), (-.075, .054), (.010, .056), (.070, .030), (.075, .010)], .070, at=(x, 0, 0), mat=DK, bevel=.006), B((.078, .012, .225), at=(x, .007, -.038), mat=RU, bevel=.003, seg=1), plate([(-.205, .0), (-.150, .034), (-.120, .030), (-.140, .0)], .020, at=(x, 0, 0), mat=CA, bevel=0))
leg(1, 'r', DK); leg(-1, 'l', OR)

# ── the trolley. The cable is the line x = 0, y = 2.60 along z. Two sheaves ride on it, a keeper runs under it, the motor hangs on the right, the handle at y 2.18
Y = 2.60; t = lambda *a: b.add('trolley', *a)
for z in (-.175, .175): t(hp.lathe([(.030, -.036), (.108, -.036), (.108, -.024), (.074, -.010), (.074, .010), (.108, .024), (.108, .036), (.030, .036)], at=(0, Y + .092, z), axis='x', mat=ST, verts=15), hp.cyl(.032, .104, at=(0, Y + .092, z), axis='x', mat=CA, verts=8, bevel=.004, seg=1))
t(*[plate([(-.235, Y + .125), (-.20, Y + .150), (.20, Y + .150), (.235, Y + .125), (.235, Y + .060), (.10, Y - .10), (.06, Y - .22), (-.06, Y - .22), (-.10, Y - .10), (-.235, Y + .060)], .012, at=(s * .052, 0, 0), mat=OR, bevel=.003) for s in (-1, 1)], hp.cyl(.026, .10, at=(0, Y - .055, 0), axis='x', mat=RU, verts=10, bevel=0), B((.13, .030, .34), at=(0, Y + .158, 0), mat=HULL, bevel=.006, seg=1), hp.decal('hazard_thin', (0, Y + .1735, 0), (0, 1, 0), up=(1, 0, 0), height=.09, width=.30, uspan=(0, .4)))
t(hp.cyl(.062, .15, at=(.135, Y - .035, 0), axis='x', mat=DK, verts=14, bevel=.010, seg=1), *[hp.cyl(.067, .010, at=(.10 + i * .028, Y - .035, 0), axis='x', mat=CA, verts=14, bevel=0) for i in range(3)], B((.05, .06, .13), at=(-.085, Y - .05, 0), mat=YE, bevel=.008, seg=1), hp.cyl(.014, .012, at=(-.112, Y - .035, -.03), axis='x', mat=LAMP, verts=8, bevel=0), hose([(.15, Y - .09, .03), (.13, Y - .17, .06), (.04, Y - .20, .05)], .008))
t(B((.085, .05, .11), at=(0, Y - .225, 0), mat=CA, bevel=.008, seg=1), hp.rod((0, Y - .20, 0), (0, Y - .345, 0), .016, ST, 8, 0), hp.tube(hp.fillet_path([(0, Y - .345, 0), (0, Y - .345, -.085), (0, Y - .42, -.085), (0, Y - .42, .085), (0, Y - .345, .085), (0, Y - .345, 0)], .02, 2), .011, YE, 6), hp.rod((0, Y - .42, -.062), (0, Y - .42, .062), .018, RU, 8, 0))
b.finish()
