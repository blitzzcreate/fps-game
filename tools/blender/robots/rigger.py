"""Rigger: a hand of the airship, 1.75 m. A slim fuselage of zinc-green sheet with cream bands in a dark harness, a flying helmet over one lens, long limbs with hooks on the boots, a short rivet gun
with a drum in the right hand, and on its back the reel. The cord it hangs from is a part of its own, one metre long here and stretched by the game; at the far end of it a clip with a crimson lamp."""
from robo import *
b = Bot('rigger', 53); B = hp.box

# ── pelvis: the harness runs through between the legs; a pouch of rivets
b.add('pelvis', B((.18, .10, .14), at=(0, .925, .02), mat=CA, bevel=.016, seg=1), plate([(-.090, .985), (.090, .985), (.060, .840), (.022, .815), (-.022, .815), (-.060, .840)], .022, at=(0, 0, -.064), plane='xy', mat=OR, bevel=.004), hp.tube([(-.105, .985, -.04), (-.112, .99, .06), (0, .99, .115), (.112, .99, .06), (.105, .985, -.04), (0, .985, -.085)], .014, RU, 6, closed=True),
      B((.085, .105, .055), at=(-.13, .915, .04), mat=RU, bevel=.012, seg=1), B((.090, .030, .060), at=(-.13, .955, .04), mat=DK, bevel=.005, seg=1), *[hp.tube([(s * .10, .985, -.05), (s * .075, .87, -.075), (s * .03, .81, .02), (s * .07, .88, .10), (s * .10, .985, .09)], .009, RU, 5) for s in (-1, 1)])
for s in (-1, 1): b.add('pelvis', knuckle((s * .088, .89, .01), .050, .05, verts=10))
for i in range(4): b.add('spine', hp.cyl(.044 if i % 2 else .035, .033, at=(0, .995 + i * .033, .03), mat=CA if i % 2 else RU, verts=12, bevel=.005 if i % 2 else 0, seg=1))
for s in (-1, 1): b.add('spine', ram((s * .066, .955, -.01), (s * .10, 1.16, -.03), .012))

# ── chest: a nacelle, wide at the shoulders, with a prow; harness webbing crossed over it, a big ring where the straps meet
b.add('chest', plate([(-.118, 1.150), (-.165, 1.260), (-.150, 1.385), (-.085, 1.435), (.085, 1.440), (.150, 1.390), (.150, 1.200), (.090, 1.115), (-.060, 1.105)], .29, mat=OR, bevel=.030), B((.304, .040, .285), at=(0, 1.345, .0), mat=HULL, bevel=.008, seg=1), B((.40, .055, .090), at=(0, 1.395, .0), mat=CA, bevel=.012, seg=1),
      *[hp.tube(hp.fillet_path([(s * .125, 1.445, .06), (s * .125, 1.452, -.07), (s * .100, 1.375, -.160), (0, 1.235, -.186), (-s * .120, 1.120, -.110), (-s * .125, 1.115, .06)], .04, 3), .013, RU, 6) for s in (-1, 1)], ring(.034, .0085, (0, 1.236, -.196), 'z', ST, 12, 4), hp.cyl(.021, .02, at=(0, 1.236, -.190), axis='z', mat=DK, verts=10, bevel=0),
      hp.decal('num_04', (.078, 1.300, -.1700), (.12, .1, -.99), height=.055), hp.decal('lbl_robot', (-.078, 1.300, -.1700), (-.12, .1, -.99), height=.042), *[studs((s * .148, 1.18, -.08), (s * .148, 1.18, .08), 3, (s, 0, 0), .007) for s in (-1, 1)])
# a yoke on the back: the reel turns between its arms, the cord goes up through an eye behind the neck
b.add('chest', B((.20, .20, .040), at=(0, 1.28, .150), mat=DK, bevel=.010, seg=1), *[plate([(.140, 1.345), (.290, 1.320), (.300, 1.240), (.140, 1.200)], .016, at=(s * .098, 0, 0), mat=ST, bevel=.003) for s in (-1, 1)], hp.tube(hp.fillet_path([(-.060, 1.36, .155), (-.045, 1.52, .235), (.045, 1.52, .235), (.060, 1.36, .155)], .03, 3), .012, ST, 6), ring(.026, .008, (0, 1.525, .250), 'y', BR, 10, 4), hose([(.09, 1.20, .16), (.17, 1.17, .14), (.16, 1.12, .05), (.07, 1.05, .04)], .009, n=1))
b.add('reel', hp.lathe([(.030, -.080), (.128, -.080), (.128, -.066), (.070, -.062), (.070, .062), (.128, .066), (.128, .080), (.030, .080)], at=(0, 1.28, .25), axis='x', mat=YE, verts=18), *[ring(.083 + .003 * (i % 2), .0135, (-.050 + i * .025, 1.28, .25), 'x', HULL, 11, 4) for i in range(5)], hp.cyl(.030, .205, at=(0, 1.28, .25), axis='x', mat=CA, verts=9, bevel=.004, seg=1), *[hp.cyl(.012, .012, at=(s * .084, 1.28 + .095 * math.cos(a), .25 + .095 * math.sin(a)), axis='x', mat=DK, verts=6, bevel=0) for s in (-1, 1) for a in (0, 2.09, 4.19)])

# ── neck and head: a flying helmet with ear cups, goggles pushed down over one lens
b.add('neck', hp.rod((0, 1.42, -.010), (0, 1.54, -.055), .026, CA, 10, 0), *[ring(.034, .010, (0, 1.450 + i * .028, -.022 - i * .010), 'y', RU, 10, 4, rot=(-20, 0, 0)) for i in range(3)])
b.add('head', hp.sphere(.108, at=(0, 1.612, -.075), scale=(.92, 1.0, 1.10), mat=OR, seg=16, rings=10), B((.018, .040, .19), at=(0, 1.704, -.070), mat=HULL, bevel=.006, seg=1), *[hp.cyl(.044, .030, at=(s * .104, 1.600, -.060), axis='x', mat=DK, verts=12, bevel=.008, seg=1) for s in (-1, 1)], *[hp.cyl(.024, .012, at=(s * .123, 1.600, -.060), axis='x', mat=BR, verts=8, bevel=0) for s in (-1, 1)],
      B((.150, .072, .050), at=(0, 1.605, -.165), mat=RU, bevel=.018, seg=1), lens((0, 1.606, -.206), .040, depth=.022, ring=BR, seg=16), B((.075, .045, .070), at=(0, 1.525, -.135), mat=CA, bevel=.012, seg=1), *[B((.055, .006, .008), at=(0, 1.515 + i * .014, -.171), mat=ST, bevel=0) for i in range(3)], hp.rod((.104, 1.630, -.060), (.150, 1.800, -.020), .0045, ST, 5, 0), hp.sphere(.010, at=(.150, 1.803, -.020), mat=WARN, seg=6, rings=4))

# ── arms: sheet sleeves with a cream cuff
for s, u in ((1, 'r'), (-1, 'l')):
    b.add(f'pauldron_{u}', hp.lathe([(.0, -.036), (.058, -.034), (.080, -.010), (.076, .020), (.050, .040), (0, .046)], at=(s * .262, 1.41, 0), axis='x', rot=(0, 0 if s > 0 else 180, 0), mat=OR if s > 0 else HULL, verts=14))
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'upperarm_{u}', hp.sphere(.043, at=tuple(S), mat=CA, seg=8, rings=5), hp.strut(S, E, .034, .038, CA, .006), hp.between(S.lerp(E, .22), S.lerp(E, .80), lambda L: [hp.cyl(.037, L, r2=.033, mat=OR, verts=10, bevel=.006, seg=1)]), ram(tuple(S + V(s * .004, -.05, .042)), tuple(E + V(0, .035, .040)), .011), knuckle(tuple(E), .034, .070, verts=8))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .14), E.lerp(W, .84), lambda L: [hp.cyl(.041, L, r2=.031, mat=OR, verts=10, bevel=.006, seg=1), hp.cyl(.040, L * .24, at=(0, L * .30, 0), r2=.036, mat=HULL, verts=10, bevel=0), hp.cyl(.044, .018, at=(0, -L * .34, 0), mat=CA, verts=10, bevel=0)]), hp.between(E.lerp(W, .80), E.lerp(W, 1.0), lambda L: hp.cyl(.022, L, mat=CH, verts=8, bevel=0)), hose([tuple(E + V(s * .035, .0, .04)), tuple(E + V(s * .062, -.10, .035)), tuple(W + V(s * .034, .03, .02))], .006, verts=4, n=1))
# left hand: jaws lined with leather, for the line
b.add('hand_l', hp.cyl(.032, .034, at=(-.28, .725, -.052), mat=CA, verts=10, bevel=.004, seg=1), B((.090, .038, .060), at=(-.28, .695, -.058), mat=DK, bevel=.008, seg=1))
def jaw(c, k): m = lambda p: [(c + k * x, y + .030) for x, y in p]; return [plate(m([(-.012, .655), (.016, .650), (.044, .600), (.036, .548), (.002, .515), (-.026, .518), (-.010, .550), (.010, .585), (-.006, .620)]), .044, at=(0, 0, -.06), plane='xy', mat=CA, bevel=.004), B((.008, .050, .046), at=(c + k * .012, .600, -.06), rot=(0, 0, k * 8), mat=RU, bevel=0)]
b.add('claw_a', jaw(-.245, 1)); b.add('claw_b', jaw(-.315, -1))

# ── right hand and rivet gun: a fat pneumatic body, a stub of a barrel with a collar, the drum of rivets on top, the air bottle under it
b.add('hand_r', B((.056, .056, .064), at=(.28, .775, -.05), mat=CA, bevel=.008, seg=1), *[B((.013, .056, .024), at=(.28 + x, .745, -.055), mat=RU, bevel=.004, seg=1) for x in (-.024, 0, .024)])
X, Y = .28, .83; g = lambda *a: b.add('rifle', *a)
g(hp.cyl(.036, .30, at=(X, Y, -.13), axis='z', mat=DK, verts=14, bevel=.008, seg=1), *[hp.cyl(.040, .012, at=(X, Y, z), axis='z', mat=ST, verts=14, bevel=0) for z in (-.02, -.10, -.24)], hp.cyl(.040, .030, at=(X, Y, .030), axis='z', mat=OR, verts=14, bevel=.006, seg=1), hp.cyl(.017, .20, at=(X, Y, -.37), axis='z', mat=CH, verts=10, bevel=0), hp.lathe([(.020, -.03), (.031, -.025), (.031, .02), (.024, .032), (.014, .03)], at=(X, Y, -.495), axis='z', mat=ST, verts=12),
  hp.cyl(.060, .046, at=(X, Y + .070, -.17), axis='y', mat=YE, verts=16, bevel=.007, seg=1), hp.cyl(.026, .060, at=(X, Y + .072, -.17), axis='y', mat=CA, verts=8, bevel=0), *[hp.cyl(.0085, .052, at=(X + .042 * math.cos(a), Y + .070, -.17 + .042 * math.sin(a)), axis='y', mat=BR, verts=6, bevel=0) for a in [i * 1.047 for i in range(6)]],
  hp.cyl(.024, .15, at=(X, Y - .062, -.27), axis='z', mat=HULL, verts=12, bevel=.010, seg=1), hp.rod((X, Y - .062, -.20), (X, Y - .02, -.15), .009, BR, 6, 0), B((.026, .085, .038), at=(X, Y - .070, -.03), rot=(-14, 0, 0), mat=RU, bevel=.006, seg=1), hose([(X, Y, .05), (X + .02, Y - .02, .11), (X + .03, Y - .10, .10), (X + .015, Y - .12, .02)], .008), hp.decal('serial_2', (X - .0365, Y + .004, -.17), (-1, 0, 0), height=.018))

# ── legs: long, with a climbing hook at the heel of each boot
H, K, A, T = (V(b.j[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot', 'toe'))
def leg(s, u, shin):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a, t = m(H), m(K), m(A), m(T)
    b.add(f'thigh_{u}', hp.strut(h, k, .036, .046, CA, .006), hp.between(h.lerp(k, .10), h.lerp(k, .86), lambda l: [B((.070, l, .022), at=(0, 0, -.030), mat=OR, bevel=.008, seg=1, taper=(1.1, 1)), *[B((.011, l * .9, .044), at=(x, 0, -.012), mat=OR, bevel=0) for x in (-.031, .031)], B((.082, .024, .062), at=(0, l * .12, -.012), mat=RU, bevel=.004, seg=1)]), ram((s * .12, .85, .064), (s * .13, .625, -.070), .013))
    b.add(f'shin_{u}', knuckle(tuple(k), .032, .074, verts=10), hp.cyl(.038, .042, at=tuple(k + V(0, .003, -.014)), axis='x', mat=HULL, verts=10, bevel=.007, seg=1), hp.strut(k, a, .028, .036, CA, .005), hp.between(k.lerp(a, .18), k.lerp(a, .82), lambda l: B((.056, l, .014), at=(0, 0, .026), mat=shin, bevel=.005, seg=1)), ram(tuple(k + V(0, -.045, .010)), tuple(a + V(0, -.044, -.038)), .010))
    b.add(f'foot_{u}', knuckle(tuple(a), .027, .060, verts=9), hp.strut(a, t, .026, .034, CA, .005), hp.between(a.lerp(t, .18), a.lerp(t, .82), lambda l: B((.048, l, .014), at=(0, 0, .024), mat=OR, bevel=.005, seg=1)), hp.tube(hp.fillet_path([tuple(a.lerp(t, .55) + V(0, 0, .035)), tuple(a.lerp(t, .75) + V(0, 0, .095)), tuple(t + V(0, .02, .125)), tuple(t + V(0, .065, .150))], .03, 2), .009, BLADE, 5))
    x = s * .13; b.add(f'toe_{u}', knuckle(tuple(t), .023, .068, verts=9), plate([(-.150, .010), (-.146, .034), (-.080, .056), (.010, .060), (.070, .034), (.075, .010)], .074, at=(x, 0, 0), mat=DK, bevel=.010), B((.080, .012, .225), at=(x, .007, -.038), mat=RU, bevel=.003, seg=1))
leg(1, 'r', DK); leg(-1, 'l', HULL)

# ── the cord, one metre upwards from its joint, thick enough to be seen at twenty metres; and the clip: a snap hook, a swivel and the lamp
b.add('cord', hp.tube([(0, 2.0, .25), (0, 2.5, .25), (0, 3.0, .25)], .024, HULL, 6, caps=False))
c = lambda *a: b.add('clip', *a); Z = .25
c(hp.tube(hp.fillet_path([(0, 3.20, Z), (.055, 3.26, Z), (.055, 3.36, Z), (0, 3.40, Z), (-.055, 3.36, Z), (-.055, 3.26, Z), (0, 3.20, Z)], .03, 2), .014, ST, 5), hp.cyl(.030, .055, at=(0, 3.185, Z), mat=CA, verts=10, bevel=.006, seg=1), hp.cyl(.052, .060, at=(0, 3.120, Z), mat=CORE, verts=12, bevel=.010, seg=1), *[hp.cyl(.060, .014, at=(0, y, Z), mat=DK, verts=12, bevel=0) for y in (3.083, 3.157)], *[hp.rod((.057 * math.cos(q), 3.083, Z + .057 * math.sin(q)), (.057 * math.cos(q), 3.157, Z + .057 * math.sin(q)), .005, DK, 4, 0) for q in (.5, 2.6, 4.7)])
b.finish()
