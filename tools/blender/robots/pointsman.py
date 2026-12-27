"""Pointsman: 1.45 m yard hand. A signal lamp on a black target disc for a head, a hi-vis tabard for a chest, a lever claw and a shock baton."""
from robo import *
b = Bot('pointsman', 23); B = hp.box

# ── pelvis and spine
b.add('pelvis', B((.17, .10, .13), at=(0, .745, .02), mat=CA, bevel=.016, seg=1), plate([(-.085, .80), (.085, .80), (.062, .665), (.022, .645), (-.022, .645), (-.062, .665)], .018, at=(0, 0, -.058), plane='xy', bevel=.004), B((.13, .07, .045), at=(0, .76, .10), mat=DK, bevel=.010, seg=1), studs((-.055, .782, -.067), (.055, .782, -.067), 3, (0, 0, -1), .006, CA), hose([(-.05, .755, .12), (-.09, .71, .14), (-.10, .70, .07)], .007), hose([(.05, .755, .12), (.09, .71, .14), (.10, .70, .07)], .007))
for s in (-1, 1): b.add('pelvis', knuckle((s * .078, .72, .01), .048, .045))
for i in range(3): b.add('spine', hp.cyl(.044 if i % 2 else .036, .034, at=(0, .825 + i * .036, .03), mat=CA if i % 2 else RU, verts=12, bevel=.005 if i % 2 else 0, seg=1))
for s in (-1, 1): b.add('spine', ram((s * .06, .775, -.01), (s * .088, .97, -.03), .014))

# ── chest: a narrow housing in a hi-vis tabard with white bands, a dead man's handle and a ticket pouch
b.add('chest', plate([(-.10, .925), (-.135, .99), (-.130, 1.10), (-.085, 1.155), (.085, 1.155), (.115, 1.11), (.115, .97), (.075, .915)], .235, mat=DK, bevel=.012))
def tabard(z, n): # front or back sheet, slightly proud of the housing
    return [plate([(-.125, 1.165), (-.045, 1.165), (-.030, 1.125), (.030, 1.125), (.045, 1.165), (.125, 1.165), (.138, 1.10), (.122, .925), (-.122, .925), (-.138, 1.10)], .014, at=(0, 0, z), plane='xy', mat=OR, bevel=.003), *[B((.256 - i * .010, .024, .006), at=(0, 1.055 - i * .065, z + n * .009), mat=HULL, bevel=0) for i in range(2)]]
b.add('chest', tabard(-.146, -1), tabard(.126, 1), *[plate([(-.145, 1.150), (-.142, 1.166), (.122, 1.166), (.125, 1.150)], .062, at=(s * .092, 0, 0), mat=OR, bevel=.003) for s in (-1, 1)],
      B((.070, .050, .018), at=(-.055, .955, -.160), mat=CA, bevel=.004, seg=1), hp.cyl(.013, .016, at=(-.070, .955, -.173), axis='z', mat=WARN, verts=8, bevel=0), hp.cyl(.010, .012, at=(-.042, .955, -.172), axis='z', mat=BR, verts=8, bevel=0), B((.055, .062, .022), at=(.068, .957, -.160), mat=RU, bevel=.006, seg=1), B((.060, .020, .026), at=(.068, .980, -.161), mat=DK, bevel=.004, seg=1),
      hp.decal('lbl_robot', (.075, 1.105, -.1545), (0, 0, -1), height=.034), hp.decal('num_04', (-.072, 1.106, -.1545), (0, 0, -1), height=.042), hp.decal('hazard_thin', (0, .929, -.1545), (0, 0, -1), height=.012, width=.20, uspan=(0, .3)))
b.add('chest', B((.205, .165, .075), at=(-.005, 1.045, .172), mat=CA, bevel=.014, seg=1), *[B((.024, .185, .082), at=(x, 1.045, .172), mat=YE, bevel=.004, seg=1) for x in (-.070, .055)], *[B((.055, .008, .010), at=(-.008, 1.0 + i * .022, .211), mat=ST, bevel=0) for i in range(4)], hp.cyl(.018, .025, at=(-.055, 1.138, .168), mat=BR, verts=8, bevel=0), hp.decal('lbl_voltage', (-.008, 1.098, .2115), (0, 0, 1), height=.036),
      hose([(-.055, 1.145, .168), (-.075, 1.19, .13), (-.05, 1.20, .04), (-.02, 1.17, .0)], .008), hose([(.09, .985, .19), (.165, .96, .17), (.19, 1.03, .08), (.20, 1.09, .03)], .009))
for s in (-1, 1): b.add('chest', hp.cyl(.040, .075, at=(s * .150, 1.10, 0), axis='x', mat=CA, verts=12, bevel=.005, seg=1), B((.012, .13, .15), at=(s * .124, 1.01, -.01), mat=CA, bevel=.004, seg=1))

# ── mast on the pack: a whip with a beacon that shows over a stack of sleepers
b.add('mast', hp.cyl(.022, .05, at=(.09, 1.11, .15), mat=CA, verts=10, bevel=.004, seg=1), hp.cyl(.030, .012, at=(.09, 1.135, .15), mat=RU, verts=10, bevel=0), hp.tube([(.09, 1.13, .15), (.09, 1.45, .155), (.09, 1.655, .168)], .0075, HULL, 6), *[hp.rod((.09, y, .152 + (y - 1.2) * .012), (.09, y + .06, .153 + (y - 1.2) * .012), .0085, WARN, 6, 0) for y in (1.24, 1.38, 1.52)], hp.cyl(.030, .022, at=(.09, 1.662, .168), mat=DK, verts=10, bevel=.004, seg=1),
      plate([(.0, 1.585), (.0, 1.635), (.125, 1.622), (.125, 1.575)], .004, at=(.09, 0, .163), plane='zy', mat=YE, bevel=0)) # little signal flag
b.add('core', hp.lathe([(.026, 1.672), (.027, 1.715), (.018, 1.742), (.0, 1.748)], at=(.09, 0, .168), mat=CORE, verts=10), *[hp.tube([(.09 + .030 * math.cos(a), 1.672, .168 + .030 * math.sin(a)), (.09 + .032 * math.cos(a), 1.722, .168 + .032 * math.sin(a)), (.09, 1.757, .168)], .003, CA, 4) for a in (0, 1.57, 3.14, 4.71)])

# ── neck and the signal: a black target disc with a white rim, a long hood, one red lens
b.add('neck', hp.rod((0, 1.145, -.02), (0, 1.265, -.045), .026, CA, 10, 0), *[ring(.032, .009, (0, 1.17 + i * .026, -.024 - i * .006), 'y', RU, 10, 4) for i in range(3)], hose([(.035, 1.17, .02), (.075, 1.23, .06), (.05, 1.30, .03)], .006))
Y = 1.34
b.add('head', hp.cyl(.172, .012, at=(0, Y, -.075), axis='z', mat=DK, verts=26, bevel=.003, seg=1), hp.torus(.166, .0085, at=(0, Y, -.0815), axis='z', mat=HULL, seg=26, sides=4), hp.cyl(.092, .135, at=(0, Y, -.01), axis='z', mat=CA, verts=16, bevel=.018, seg=1), hp.cyl(.060, .03, at=(0, Y, .068), axis='z', mat=OR, verts=12, bevel=.008, seg=1), B((.09, .055, .10), at=(0, 1.265, -.02), mat=DK, bevel=.010, seg=1),
      hp.lathe([(.080, -.06), (.086, .035), (.078, .037), (.070, -.02)], at=(0, Y, -.115), axis='z', rot=(0, 180, 0), mat=CA, verts=18), lens((0, Y, -.122), .066, depth=.022, ring=ST, seg=18), hp.cyl(.020, .03, at=(0, 1.515, -.045), mat=CA, verts=8, bevel=.004, seg=1))
hood = [(math.cos(math.radians(a)) * .094, math.sin(math.radians(a)) * .094) for a in range(200, -21, -20)]
b.add('head', shell(hood, .006, .165, at=(0, Y, -.165), mat=OR, bevel=.0015), shell([(x * 1.02, y * 1.02) for x, y in hood], .010, .014, at=(0, Y, -.243), mat=YE, bevel=0))
for s in (-1, 1): b.add('head', lamp((s * .122, 1.395, -.092), .0165, seg=8), hp.cyl(.012, .014, at=(s * .122, 1.285, -.086), axis='z', mat=GL, verts=8, bevel=0), B((.018, .06, .05), at=(s * .085, 1.30, -.035), mat=ST, bevel=.004, seg=1))
b.add('head', *[stud((.140 * math.cos(a), Y + .140 * math.sin(a), -.082), (0, 0, -1), .007) for a in (.35, 1.2, 1.94, 2.79, 3.9, 5.5)], hp.decal('serial_1', (0, 1.205 + .012, -.0825), (0, 0, -1), height=.016), hp.decal('num_04', (0, Y, .0845), (0, 0, 1), height=.055))

# ── arms. Left: a hook-shaped claw made to fit a points lever. Right: the baton
for s, u in ((1, 'r'), (-1, 'l')):
    S, E, W = V(s * .205, 1.10, 0), V(s * .255, .87, .05), V(s * .25, .655, -.045)
    b.add(f'upperarm_{u}', hp.sphere(.046, at=tuple(S), mat=CA, seg=10, rings=6), hp.strut(S, E, .042, .044, DK, .008), hp.between(S.lerp(E, .16), S.lerp(E, .74), lambda L: [B((.016, L, .066), at=(s * .030, 0, 0), mat=OR, bevel=.004, seg=1), B((.018, .018, .070), at=(s * .031, L * .22, 0), mat=HULL, bevel=0)]), ram(tuple(S + V(s * .002, -.045, .045)), tuple(E + V(0, .03, .045)), .012), knuckle(tuple(E), .033, .066, verts=10))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .14), E.lerp(W, .80), lambda L: [B((.070, L, .074), mat=OR if s < 0 else DK, bevel=.012, seg=1, taper=(1.1, 1.1)), B((.076, .016, .080), at=(0, -L * .28, 0), mat=HULL, bevel=0), B((.076, .012, .080), at=(0, L * .34, 0), mat=CA, bevel=0)]), hp.between(E.lerp(W, .78), E.lerp(W, 1.0), lambda L: hp.cyl(.024, L, mat=CH, verts=9, bevel=0)), hose([tuple(E + V(s * .035, .0, .04)), tuple(E + V(s * .065, -.08, .035)), tuple(W + V(s * .035, .02, .02))], .006))
b.add('hand_l', hp.cyl(.034, .03, at=(-.25, .650, -.047), mat=CA, verts=10, bevel=.004, seg=1), B((.088, .040, .060), at=(-.25, .622, -.062), mat=DK, bevel=.008, seg=1))
def jaw(c, k): m = lambda p: [(c + k * x, y) for x, y in p]; return [plate(m([(-.012, .612), (.014, .608), (.040, .560), (.036, .510), (.008, .468), (-.020, .462), (-.004, .505), (.012, .548), (-.006, .585)]), .034, at=(0, 0, -.075), plane='xy', mat=CA, bevel=.004), B((.008, .05, .036), at=(c + k * .010, .525, -.075), rot=(0, 0, k * 6), mat=RU, bevel=0)]
b.add('claw_a', jaw(-.215, 1)); b.add('claw_b', jaw(-.285, -1))
b.add('hand_r', B((.058, .052, .062), at=(.25, .652, -.045), mat=CA, bevel=.008, seg=1), *[B((.013, .052, .022), at=(.25 + x, .625, -.050), mat=RU, bevel=.004, seg=1) for x in (-.024, 0, .024)])
X, Yb = .25, .665; g = lambda *a: b.add('baton', *a)
g(hp.rod((X, Yb, .085), (X, Yb, -.085), .0165, RU, 9, 0), hp.cyl(.021, .02, at=(X, Yb, .092), axis='z', mat=CA, verts=9, bevel=.004, seg=1), hp.cyl(.030, .014, at=(X, Yb, -.095), axis='z', mat=YE, verts=12, bevel=.003, seg=1), hp.rod((X, Yb, -.10), (X, Yb, -.50), .0145, DK, 8, 0), *[hp.cyl(.0195, .016, at=(X, Yb, -.17 - i * .062), axis='z', mat=BR if i % 2 else HULL, verts=10, bevel=0) for i in range(5)],
  hp.cyl(.022, .03, at=(X, Yb, -.495), axis='z', mat=CA, verts=10, bevel=.004, seg=1), hp.rod((X, Yb, -.505), (X, Yb, -.585), .0105, CORE, 7, 0), *[hp.tube([(X + s * .015, Yb, -.50), (X + s * .023, Yb, -.55), (X + s * .009, Yb, -.622)], .0048, CH, 5) for s in (-1, 1)], hose([(X, Yb + .012, .095), (X + .03, Yb + .05, .13), (X + .035, Yb + .12, .10), (X + .02, Yb + .19, .095)], .006))

# ── legs: a runner's, thin, with big rubber soles for the ballast
H, K, A, T = (V(.105, .72, .01), V(.125, .475, -.13), V(.125, .25, .125), V(.125, .045, -.015))
def leg(s, u, shin):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a, t = m(H), m(K), m(A), m(T)
    b.add(f'thigh_{u}', hp.strut(h, k, .040, .050, CA, .007), hp.between(h.lerp(k, .12), h.lerp(k, .84), lambda l: [B((.074, l, .014), at=(0, 0, -.034), mat=OR, bevel=.004, seg=1), B((.076, .020, .016), at=(0, l * .20, -.035), mat=HULL, bevel=0), *[B((.012, l * .9, .044), at=(x, 0, -.014), mat=OR, bevel=.003, seg=1) for x in (-.033, .033)]]), ram((s * .11, .685, .064), (s * .125, .505, -.055), .013))
    b.add(f'shin_{u}', knuckle(tuple(k), .032, .074, verts=10), hp.cyl(.038, .042, at=tuple(k + V(0, .003, -.014)), axis='x', mat=DK, verts=10, bevel=.007, seg=1), hp.strut(k, a, .030, .038, CA, .005), hp.between(k.lerp(a, .18), k.lerp(a, .82), lambda l: [B((.060, l, .012), at=(0, 0, .028), mat=shin, bevel=.004, seg=1), B((.062, .018, .014), at=(0, 0, .029), mat=HULL if shin == OR else YE, bevel=0)]), ram(tuple(k + V(0, -.045, .010)), tuple(a + V(0, -.044, -.038)), .010))
    b.add(f'foot_{u}', knuckle(tuple(a), .027, .060, verts=9), hp.strut(a, t, .028, .034, CA, .005), hp.between(a.lerp(t, .20), a.lerp(t, .78), lambda l: B((.048, l, .012), at=(0, 0, .024), mat=DK, bevel=.004, seg=1)), ram(tuple(a + V(0, .008, -.040)), tuple(t + V(0, .046, -.028)), .009))
    x = s * .125; b.add(f'toe_{u}', knuckle(tuple(t), .024, .072, verts=9), plate([(-.150, .010), (-.143, .030), (-.075, .054), (.010, .056), (.075, .030), (.080, .010)], .078, at=(x, 0, 0), mat=DK, bevel=.007), plate([(-.158, .0), (-.150, .022), (-.120, .026), (-.10, .012), (.055, .012), (.086, .024), (.090, .0)], .092, at=(x, 0, 0), mat=RU, bevel=.004), B((.080, .012, .030), at=(x, .044, -.095), rot=(22, 0, 0), mat=YE, bevel=.003, seg=1))
leg(1, 'r', DK); leg(-1, 'l', OR)
b.finish()
