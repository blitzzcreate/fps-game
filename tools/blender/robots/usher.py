"""Usher: the attendant that works the hoists of Head Office, 1.75 m. A livery pressed from sheet steel: claret tunic with two rows of brass buttons, a pillbox cap with its strap, spats. The left
forearm ends in the handle of a lift; the right hand holds a short gun fed from a message canister. On its back it carries the guard it hangs in front of a car's brake plate, folded like a tray."""
from robo import *
b = Bot('usher', 41); B = hp.box
def oval(prof, at=(0, 0, 0), sz=.76, sx=1, mat=OR, verts=18, **k): return hp.move(hp.lathe(prof, mat=mat, verts=verts, **k), at=at, scale=(sx, 1, sz))

# ── pelvis: hip block, belt, the short flared skirt of the tunic
b.add('pelvis', B((.17, .10, .13), at=(0, .895, .02), mat=CA, bevel=.016, seg=1), oval([(.122, 1.000), (.126, .965), (.150, .900), (.172, .845), (.166, .845), (.140, .905), (.112, .985)], at=(0, 0, .018), sz=.80), oval([(.170, .858), (.1755, .856), (.1775, .842), (.170, .840)], at=(0, 0, .018), sz=.80, mat=BR), oval([(.120, 1.004), (.131, 1.002), (.133, .974), (.124, .970)], at=(0, 0, .018), sz=.80, mat=DK), B((.050, .036, .012), at=(0, .987, -.090), mat=BR, bevel=.004, seg=1), B((.030, .018, .014), at=(0, .987, -.092), mat=DK, bevel=0))
for s in (-1, 1): b.add('pelvis', hp.cyl(.046, .05, at=(s * .080, .875, .01), axis='x', mat=CA, verts=10, bevel=.004, seg=1), stud((s * .040, .925, -.117), (0, .2, -1), .009, BR))
for i in range(3): b.add('spine', hp.cyl(.060 if i % 2 else .050, .034, at=(0, .995 + i * .033, .03), mat=CA if i % 2 else RU, verts=12, bevel=0))

# ── tunic: one pressed shell, nipped at the waist; a dark plastron edged in brass with two rows of buttons
b.add('chest', oval([(.092, 1.040), (.112, 1.052), (.128, 1.110), (.150, 1.200), (.168, 1.285), (.166, 1.345), (.138, 1.392), (.080, 1.415), (0, 1.420)], at=(0, 0, .018), sz=.74, verts=20))
def front(y): return -.105 - .024 * max(0, min(1, (y - 1.06) / .22))
bib = [(-.040, 1.062), (.040, 1.062), (.070, 1.200), (.092, 1.345), (-.092, 1.345), (-.070, 1.200)]
b.add('chest', hp.move(hp.prism([(x, y - 1.2) for x, y in bib], .020, plane='xy', mat=DK, bevel=.005, seg=1), at=(0, 1.2, -.100), rot=(5.5, 0, 0)))
for s in (-1, 1):
    b.add('chest', hp.tube([(s * .042, 1.066, front(1.066) + .002), (s * .072, 1.200, front(1.2) + .004), (s * .093, 1.340, front(1.340) + .013)], .0050, BR, 5), *[hp.cyl(.0125, .012, at=(s * (.026 + i * .0135), 1.090 + i * .058, front(1.09 + i * .058) - .003), axis='z', mat=BR, verts=9, bevel=.003, seg=1) for i in range(5)])
b.add('chest', B((.30, .040, .080), at=(0, 1.362, .012), mat=CA, bevel=.010, seg=1), hp.tube(hp.fillet_path([(.165, 1.375, -.045), (.150, 1.270, -.128), (.085, 1.215, -.146), (.030, 1.300, -.140)], .05, 3), .0062, BR, 5), hp.tube(hp.fillet_path([(.165, 1.378, -.040), (.165, 1.235, -.120), (.090, 1.175, -.140), (.022, 1.295, -.140)], .05, 3), .0050, BR, 5), *hp.rod((.022, 1.300, -.140), (.020, 1.262, -.139), .008, BR, 6, 0),
      B((.150, .150, .050), at=(0, 1.255, .150), mat=DK, bevel=.010, seg=1), *[B((.156, .010, .054), at=(0, y, .150), mat=ST, bevel=0) for y in (1.215, 1.295)], hp.decal('num_04', (-.108, 1.300, -.0995), (-.42, .05, -1), height=.034))
b.add('neck', *hp.rod((0, 1.40, .008), (0, 1.52, -.018), .030, CA, 10, 0), oval([(.074, 1.400), (.070, 1.452), (.062, 1.454), (.064, 1.400)], at=(0, 0, .012), sz=.92, verts=14), oval([(.0715, 1.446), (.0735, 1.450), (.0715, 1.458), (.066, 1.458)], at=(0, 0, .012), sz=.92, mat=BR, verts=14), *[stud((s * .030, 1.428, -.054), (s * .4, 0, -1), .0075, BR) for s in (-1, 1)])

# ── head: a cream enamel face with nothing in it but two eyes and a speaking grille, and the cap over one ear
b.add('head', oval([(0, 1.468), (.040, 1.474), (.066, 1.500), (.078, 1.545), (.081, 1.600), (.078, 1.650), (.050, 1.668), (0, 1.670)], at=(0, 0, -.022), sz=1.06, mat=HULL, verts=16), oval([(.0825, 1.542), (.0855, 1.548), (.0855, 1.584), (.0825, 1.590)], at=(0, 0, -.022), sz=1.06, mat=DK, verts=16), *[lens((s * .033, 1.566, -.114), .0205, normal=(s * .24, 0, -1), depth=.014, ring=BR, seg=14) for s in (-1, 1)],
      *[B((.040 - i * .006, .0055, .012), at=(0, 1.522 - i * .012, -.098 + i * .006), mat=DK, bevel=0) for i in range(3)], *[hp.cyl(.024, .016, at=(s * .082, 1.560, -.018), axis='x', mat=BR, verts=10, bevel=.003, seg=1) for s in (-1, 1)])
cap = [hp.lathe([(.086, 1.640), (.090, 1.644), (.093, 1.722), (.086, 1.732), (0, 1.735)], mat=OR, verts=20), hp.lathe([(.091, 1.642), (.0945, 1.644), (.0950, 1.664), (.092, 1.667)], mat=BR, verts=20), hp.lathe([(.0925, 1.712), (.0955, 1.714), (.0955, 1.720), (.0925, 1.722)], mat=BR, verts=20), hp.cyl(.012, .012, at=(0, 1.738, 0), mat=BR, verts=8, bevel=.003, seg=1), hp.cyl(.0165, .006, at=(0, 1.690, -.0935), axis='z', mat=BR, verts=10, bevel=0)]
b.add('head', hp.move(hp.move(cap, at=(0, -1.66, 0)), at=(.010, 1.668, -.022), rot=(-3, 0, -9)))
b.add('head', hp.tube(hp.fillet_path([(-.088, 1.660, -.030), (-.085, 1.530, -.050), (-.040, 1.474, -.078), (.040, 1.470, -.078), (.085, 1.525, -.050), (.094, 1.640, -.030)], .04, 3), .0042, DK, 5))

# ── arms: narrow sleeves with brass cuffs, a fringed board on each shoulder
for s, u in ((-1, 'l'), (1, 'r')):
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'pauldron_{u}', B((.115, .014, .085), at=(s * .215, 1.402, 0), rot=(0, 0, s * -12), mat=OR, bevel=.005, seg=1), hp.tube([(s * .160, 1.416, -.042), (s * .262, 1.395, -.042), (s * .272, 1.392, 0), (s * .262, 1.395, .042), (s * .160, 1.416, .042)], .0052, BR, 5), *[hp.rod((s * .270, 1.392, z), (s * .278, 1.350, z), .0052, BR, 5, 0) for z in (-.036, -.018, 0, .018, .036)], stud((s * .178, 1.417, 0), (s * .2, 1, 0), .009, BR))
    b.add(f'upperarm_{u}', hp.sphere(.048, at=tuple(S), mat=OR, seg=10, rings=6), hp.between(S, E, lambda L: [hp.cyl(.036, L * .82, at=(0, -L * .04, 0), r2=.042, mat=OR, verts=11, bevel=0)]), knuckle(tuple(E), .031, .066, verts=9))
    b.add(f'forearm_{u}', hp.between(E, W, lambda L: [hp.cyl(.040, L * .60, at=(0, -L * .02, 0), r2=.034, mat=OR, verts=11, bevel=0), *[hp.cyl(.0425, .010, at=(0, y, 0), mat=BR, verts=11, bevel=0) for y in (L * .30, L * .22)], hp.cyl(.020, L * .26, at=(0, L * .38, 0), mat=CH, verts=8, bevel=0)]), hp.rod(tuple(E.lerp(W, .30) + V(s * .037, 0, 0)), tuple(E.lerp(W, .30) + V(s * .046, 0, 0)), .008, BR, 7, 0))

# ── left hand: the handle of a lift. A brass quadrant, a cranked lever with a black knob, a catch
x, y, z = -.25, .775, -.045
b.add('hand_l', hp.cyl(.026, .040, at=(x, .802, -.040), mat=CA, verts=9, bevel=0), hp.cyl(.044, .022, at=(x, y, z), axis='x', mat=BR, verts=16, bevel=.004, seg=1), hp.cyl(.030, .030, at=(x, y, z), axis='x', mat=DK, verts=12, bevel=.003, seg=1), *[stud((x - .011, y + .035 * math.cos(a), z + .035 * math.sin(a)), (-1, 0, 0), .0055, DK) for a in (.5, 1.57, 2.64, 3.7, 4.71, 5.8)])
b.add('claw_a', hp.tube(hp.fillet_path([(x - .020, y, z), (x - .030, y - .050, z - .020), (x - .030, y - .110, z - .062), (x - .030, y - .120, z - .098)], .03, 3), .0085, BR, 7), hp.cyl(.017, .012, at=(x - .020, y, z), axis='x', mat=BR, verts=9, bevel=0), hp.move(hp.lathe([(0, -.030), (.014, -.026), (.021, -.006), (.019, .014), (.010, .026), (0, .028)], mat=RU, verts=11), at=(x - .030, y - .122, z - .116), rot=(78, 0, 0)))
b.add('claw_b', hp.tube([(x + .018, y, z), (x + .024, y - .040, z - .004), (x + .020, y - .078, z - .030)], .0060, ST, 6), hp.cyl(.012, .010, at=(x + .018, y, z), axis='x', mat=ST, verts=8, bevel=0))

# ── right hand and gun: a slim receiver, a brass canister on top like the ones that go through the tubes, a jacketed barrel
b.add('hand_r', B((.050, .054, .060), at=(.25, .800, -.045), mat=HULL, bevel=.009, seg=1), *[B((.0115, .050, .022), at=(.25 + q, .770, -.050), mat=HULL, bevel=.004, seg=1) for q in (-.020, 0, .020)])
X, Y = .25, .850; g = lambda *a: b.add('rifle', *a)
g(plate([(-.235, Y - .024), (-.235, Y + .018), (-.20, Y + .028), (.055, Y + .028), (.085, Y + .008), (.075, Y - .026), (-.05, Y - .034)], .040, at=(X, 0, 0), mat=DK, bevel=.005), B((.045, .012, .20), at=(X, Y - .002, -.09), mat=BR, bevel=.002, seg=1), *hp.rod((X, Y, -.23), (X, Y, -.505), .0115, CA, 9, 0), hp.cyl(.021, .15, at=(X, Y, -.315), axis='z', mat=ST, verts=11, bevel=.004, seg=1), *[hp.cyl(.0232, .009, at=(X, Y, q), axis='z', mat=BR, verts=11, bevel=0) for q in (-.245, -.385)], *[B((.0435, .008, .022), at=(X, Y, q), mat=DK, bevel=0) for q in (-.285, -.315, -.345)], hp.lathe([(.013, -.024), (.019, -.018), (.021, .018), (.014, .024), (.009, .010)], at=(X, Y, -.500), axis='z', rot=(0, 180, 0), mat=BR, verts=10))
g(hp.cyl(.027, .125, at=(X, Y + .056, -.085), axis='z', mat=GL, verts=12, bevel=0), *[hp.cyl(.031, .026, at=(X, Y + .056, q), axis='z', mat=BR, verts=12, bevel=.004, seg=1) for q in (-.155, -.015)], *[hp.cyl(.033, .007, at=(X, Y + .056, q), axis='z', mat=RU, verts=12, bevel=0) for q in (-.155, -.015)], B((.024, .020, .10), at=(X, Y + .030, -.085), mat=CA, bevel=0), B((.024, .080, .034), at=(X, Y - .062, -.030), rot=(-14, 0, 0), mat=RU, bevel=.006, seg=1), B((.026, .024, .060), at=(X, Y - .036, -.300), mat=RU, bevel=.005, seg=1), hp.decal('serial_2', (X + .0205, Y + .016, -.02), (1, 0, 0), height=.014))

# ── legs: pressed dark trousers with a brass stripe, cream spats, black shoes
for s, u in ((-1, 'l'), (1, 'r')):
    H, K, A = (V(b.j[f'{n}_{u}'][:3]) for n in ('thigh', 'shin', 'foot'))
    b.add(f'thigh_{u}', hp.between(H, K, lambda L: [hp.cyl(.062, L * .92, at=(0, -L * .01, 0), r2=.046, mat=DK, verts=12, bevel=0)]), hp.between(H.lerp(K, .06) + V(s * .058, 0, 0), H.lerp(K, .92) + V(s * .046, 0, 0), lambda L: B((.008, L, .020), mat=BR, bevel=0)), knuckle(tuple(K), .040, .080, verts=10))
    b.add(f'shin_{u}', hp.between(K, A, lambda L: [hp.cyl(.047, L * .62, at=(0, -L * .13, 0), r2=.040, mat=DK, verts=12, bevel=0), hp.cyl(.046, L * .24, at=(0, L * .30, 0), r2=.056, mat=HULL, verts=12, bevel=.004, seg=1)]), hp.between(K.lerp(A, .06) + V(s * .045, 0, 0), K.lerp(A, .64) + V(s * .039, 0, 0), lambda L: B((.008, L, .018), mat=BR, bevel=0)), *[stud(tuple(K.lerp(A, q) + V(s * .049, 0, -.004)), (s, 0, 0), .0065, DK) for q in (.74, .80, .86)])
    q = s * .108; b.add(f'foot_{u}', plate([(-.150, .022), (-.146, .050), (-.110, .074), (-.040, .090), (-.012, .116), (.068, .116), (.082, .080), (.084, .022)], .090, at=(q, 0, 0), mat=DK, bevel=.014), plate([(-.060, .060), (-.030, .105), (-.012, .128), (.070, .128), (.086, .078), (.060, .064)], .098, at=(q, 0, 0), mat=HULL, bevel=.008), B((.096, .022, .240), at=(q, .012, -.036), mat=RU, bevel=.005, seg=1), B((.094, .030, .066), at=(q, .016, .056), mat=RU, bevel=.004, seg=1))

# ── the guard: a steel apron with two wings, brass all round, and two clamps for the edge of a car's floor. Modelled open; it is folded on the back
Z = .235; Y = 1.16; edge = lambda x0, x1, y0, y1, z=Z: hp.tube([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], .0075, BR, 5, closed=True)
b.add('guard', B((.336, .460, .012), at=(0, Y, Z), mat=OR, bevel=.003, seg=1), edge(-.168, .168, Y - .230, Y + .230), *[B((.300, .016, .020), at=(0, Y + q, Z), mat=CA, bevel=.003, seg=1) for q in (-.150, .150)], *[hp.rod((q, Y + .215, Z), (q, Y + .300, Z), .010, ST, 7, 0) for q in (-.11, .11)], *[B((.050, .016, .050), at=(q, Y + .305, Z + .012), mat=CA, bevel=.004, seg=1) for q in (-.11, .11)], hp.decal('keep_clear', (0, Y, Z - .0065), (0, 0, -1), height=.044), hp.decal('num_04', (0, Y + .02, Z + .0065), (0, 0, 1), height=.10))
for s, n in ((-1, 'wing_l'), (1, 'wing_r')): b.add(n, B((.244, .430, .010), at=(s * .296, Y, Z), mat=OR, bevel=.003, seg=1), edge(s * .176, s * .418, Y - .215, Y + .215), *[hp.cyl(.011, .070, at=(s * .170, Y + q, Z), mat=ST, verts=7, bevel=0) for q in (-.15, .15)], hp.decal('hazard_short', (s * .296, Y - .12, Z - .0055), (0, 0, -1), height=.05, uspan=(0, .6)), B((.150, .120, .008), at=(s * .296, Y + .04, Z - .006), mat=HULL, bevel=.002, seg=1))
b.finish()
