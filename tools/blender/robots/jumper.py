"""Jumper: the works' hand, 1.72 m. A black iron frame in red rubber to the elbows and the knees, a cream enamel DANGER plate on its breast, and for a head the top of an insulator, three brown glazed skirts over one lens. On its back, broad as its shoulders, a drum of copper cable with a
blue lamp in either hub; a clamp for a left hand, a short spark pistol in the right. The lead it lays is part of it: a jaw for the bar (jaw), eight lengths of cable, one metre each here and stretched by the game (lead_1..8), and the braid that lies on the boards, four metres by one (web)."""
from robo import *
b = Bot('jumper', 73); B = hp.box
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)

# ── pelvis: a narrow box, a belt with a spare clamp and a coil of tape
b.add('pelvis', B((.200, .110, .150), at=(0, .905, .02), mat=CA, bevel=.016, seg=1), plate([(-.105, .965), (.105, .965), (.080, .850), (.030, .805), (-.030, .805), (-.080, .850)], .022, at=(0, 0, -.066), plane='xy', mat=OR, bevel=.005), B((.250, .036, .205), at=(0, .972, .02), mat=RU, bevel=.008, seg=1), B((.052, .046, .014), at=(0, .972, -.088), mat=BR, bevel=.004, seg=1),
      hp.torus(.040, .017, at=(-.146, .925, .030), axis='x', mat=YE, seg=10, sides=4), hp.cyl(.012, .040, at=(-.140, .925, .030), axis='x', mat=ST, verts=7, bevel=0), B((.030, .110, .046), at=(.142, .910, .020), mat=WARN, bevel=.007, seg=1), B((.036, .024, .052), at=(.142, .958, .020), mat=DK, bevel=.004, seg=1))
for s in (-1, 1): b.add('pelvis', knuckle((s * .098, .870, .01), .048, .056, verts=11))
for i in range(4): b.add('spine', hp.cyl(.056 if i % 2 else .045, .030, at=(0, .985 + i * .030, .03), mat=CA if i % 2 else RU, verts=10, bevel=0))
for s in (-1, 1): b.add('spine', ram((s * .070, .950, -.010), (s * .105, 1.130, -.030), .012))

# ── chest: a tapering box with a rounded breast, the enamel plate, straps of rubber over the shoulders that carry the drum
b.add('chest', plate([(-.120, 1.120), (-.158, 1.230), (-.146, 1.350), (-.080, 1.405), (.080, 1.410), (.135, 1.360), (.135, 1.180), (.085, 1.090), (-.060, 1.080)], .275, mat=OR, bevel=.026), B((.415, .050, .092), at=(0, 1.362, .0), mat=CA, bevel=.012, seg=1), B((.285, .024, .250), at=(0, 1.170, -.010), mat=YE, bevel=.005, seg=1),
      B((.176, .112, .014), at=(0, 1.272, -.160), rot=(-4, 0, 0), mat=HULL, bevel=.006, seg=1), fit('lbl_voltage', (0, 1.294, -.1695), (0, -.07, -1), .135), hp.decal('num_06', (0, 1.244, -.1665), (0, -.07, -1), height=.036), *[stud((s * .076, y, -.166), (0, 0, -1), .006, BR) for s in (-1, 1) for y in (1.228, 1.316)],
      *[hp.tube(hp.fillet_path([(s * .108, 1.395, .130), (s * .108, 1.422, .040), (s * .108, 1.412, -.075), (s * .112, 1.330, -.158), (s * .112, 1.150, -.150), (s * .108, 1.092, -.060), (s * .108, 1.100, .120)], .04, 2), .014, RU, 4) for s in (-1, 1)], *[hp.cyl(.042, .046, at=(s * .198, 1.360, .0), axis='x', mat=CA, verts=10, bevel=0) for s in (-1, 1)])
# two arms of plate that the drum turns between, a brake, and the horn the cable leaves by
b.add('chest', B((.250, .190, .034), at=(0, 1.270, .142), mat=DK, bevel=.010, seg=1), *[plate([(.130, 1.350), (.250, 1.345), (.345, 1.318), (.345, 1.262), (.250, 1.232), (.130, 1.190)], .016, at=(s * .206, 0, 0), mat=ST, bevel=.004) for s in (-1, 1)], hp.cyl(.026, .040, at=(.232, 1.290, .300), axis='x', mat=CA, verts=9, bevel=.004, seg=1), hp.rod((.226, 1.290, .300), (.226, 1.400, .190), .009, BR, 6, 0), hp.sphere(.017, at=(.226, 1.405, .186), mat=WARN, seg=6, rings=4),
      hp.tube(hp.fillet_path([(-.090, 1.330, .150), (-.200, 1.140, .170), (-.225, 1.060, .220)], .05, 2), .011, ST, 5), hp.lathe([(.010, -.03), (.022, -.026), (.032, .026), (.024, .024), (.012, -.01)], at=(-.232, 1.045, .230), axis='y', rot=(160, 0, 0), mat=BR, verts=10), hose([(.090, 1.200, .150), (.190, 1.150, .120), (.262, 1.160, .070), (.290, 1.080, .080)], .009, n=2))

# ── the drum: copper, wound to the rim; in each hub a lamp that says whether it carries
D = V(*b.j['drum'][:3])
b.add('drum', hp.cyl(.100, .370, at=tuple(D), axis='x', mat=CA, verts=14, bevel=0), *[hp.cyl(.205, .018, at=(s * .186, D.y, D.z), axis='x', mat=DK, verts=18, bevel=0) for s in (-1, 1)], *[ring(.198, .010, (s * .186, D.y, D.z), 'x', YE, 18, 3) for s in (-1, 1)], *[ring(.146 + .006 * (i % 2), .0265, (-.147 + i * .049, D.y, D.z), 'x', BR, 13, 3) for i in range(7)],
      *[B((.008, .150, .034), at=(s * .197, D.y + .085 * math.cos(a), D.z + .085 * math.sin(a)), rot=(math.degrees(a), 0, 0), mat=ST, bevel=0) for s in (-1, 1) for a in (.4, 2.494, 4.589)], *[ring(.046, .010, (s * .199, D.y, D.z), 'x', BR, 14, 4) for s in (-1, 1)], *[hp.cyl(.040, .012, at=(s * .199, D.y, D.z), axis='x', mat=CORE, verts=14, bevel=0) for s in (-1, 1)])

# ── neck and head: porcelain skirts, brown and glossy, a spindle on top, one lens under the lowest, a mouthpiece of louvres
b.add('neck', *hp.rod((0, 1.40, -.010), (0, 1.51, -.055), .030, CA, 10, 0), *[ring(.038, .010, (0, 1.428 + i * .026, -.022 - i * .010), 'y', RU, 8, 3, rot=(-18, 0, 0)) for i in range(3)])
b.add('head', B((.150, .150, .165), at=(0, 1.535, -.085), mat=OR, bevel=.030, seg=1), B((.128, .080, .032), at=(0, 1.555, -.176), mat=GL, bevel=.012, seg=1), lens((0, 1.555, -.200), .036, depth=.020, ring=BR, seg=12), *[B((.076 - i * .010, .008, .012), at=(0, 1.496 - i * .014, -.168 + i * .006), mat=ST, bevel=0) for i in range(3)],
      *[hp.lathe([(.030, y + .046), (r * .60, y + .038), (r * .93, y + .012), (r, y - .008), (r * .94, y - .012), (r * .60, y + .008), (.030, y + .014)], at=(0, 0, -.075), axis='y', mat=HEAT, verts=13, edge_angle=60) for y, r in ((1.620, .150), (1.660, .128), (1.700, .104))], hp.lathe([(.0, 1.785), (.018, 1.782), (.024, 1.770), (.024, 1.735), (.0, 1.730)], at=(0, 0, -.075), axis='y', mat=BR, verts=10), *[hp.cyl(.030, .016, at=(s * .080, 1.548, -.070), axis='x', mat=CA, verts=10, bevel=.004, seg=1) for s in (-1, 1)], hp.decal('num_06', (.0762, 1.515, -.110), (1, 0, 0), height=.032))

# ── arms: iron rods, and from below the elbow gauntlets of red rubber with a rolled cuff
for s, u in ((1, 'r'), (-1, 'l')):
    b.add(f'pauldron_{u}', shell([(s * .172, 1.420), (s * .245, 1.428), (s * .300, 1.398), (s * .318, 1.340)][::s], .011, .150, at=(0, 0, .0), mat=YE if s > 0 else OR, bevel=.004))
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'upperarm_{u}', hp.sphere(.044, at=tuple(S), mat=CA, seg=8, rings=4), hp.strut(S, E, .036, .040, CA, .006), hp.between(S.lerp(E, .22), S.lerp(E, .78), lambda L: [B((.062, L, .066), mat=OR, bevel=.012, seg=1), B((.068, .014, .072), at=(0, -L * .30, 0), mat=YE, bevel=.003, seg=1)]), knuckle(tuple(E), .034, .072, verts=9))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .10), E.lerp(W, .92), lambda L: [hp.cyl(.047, L, r2=.036, mat=WARN, verts=10, bevel=.006, seg=1), ring(.047, .012, (0, L * .47, 0), 'y', WARN, 10, 3), ring(.0425, .006, (0, L * .10, 0), 'y', RU, 10, 3)]))
# left hand: two copper-faced jaws on a sprung hinge, the pattern of the one it leaves on the bar
b.add('hand_l', hp.cyl(.034, .034, at=(-.28, .712, -.052), mat=RU, verts=10, bevel=.004, seg=1), B((.096, .036, .058), at=(-.28, .684, -.058), mat=DK, bevel=.008, seg=1), hp.cyl(.014, .100, at=(-.28, .676, -.060), axis='z', mat=BR, verts=8, bevel=0))
def jaw(c, k): m = lambda p: [(c + k * x, y + .020) for x, y in p]; return [plate(m([(-.012, .655), (.018, .650), (.052, .600), (.046, .535), (.010, .490), (-.022, .496), (-.006, .535), (.014, .580), (-.006, .620)]), .046, at=(0, 0, -.06), plane='xy', mat=CA, bevel=.004), *[B((.016, .012, .040), at=(c + k * (.004 + i * .006), .535 + i * .024, -.06), rot=(0, 0, -k * 20), mat=BR, bevel=0) for i in range(3)]]
b.add('claw_a', jaw(-.245, 1)); b.add('claw_b', jaw(-.315, -1))
# right hand: the spark pistol. A coil in ribbed ebonite, a pair of horns with a gap at the muzzle, a cell in the butt
b.add('hand_r', B((.056, .058, .064), at=(.28, .757, -.05), mat=RU, bevel=.010, seg=1), *[B((.013, .056, .024), at=(.28 + x, .727, -.055), mat=WARN, bevel=.004, seg=1) for x in (-.024, 0, .024)])
X, Y = .28, .81; g = lambda *a: b.add('rifle', *a)
g(B((.052, .070, .130), at=(X, Y, -.015), mat=DK, bevel=.010, seg=1), hp.cyl(.040, .190, at=(X, Y, -.170), axis='z', mat=RU, verts=10, bevel=.006, seg=1), *[ring(.040, .0085, (X, Y, z), 'z', HEAT, 10, 3) for z in (-.100, -.140, -.180, -.220)], hp.cyl(.030, .030, at=(X, Y, -.280), axis='z', mat=BR, verts=12, bevel=.004, seg=1), hp.rod((X, Y, -.29), (X, Y, -.360), .012, HULL, 8, 0),
  *[hp.tube(hp.fillet_path([(X, Y + s * .014, -.300), (X, Y + s * .046, -.345), (X, Y + s * .040, -.430), (X, Y + s * .010, -.465)], .03, 1), .0075, BR, 4) for s in (-1, 1)], B((.034, .095, .046), at=(X, Y - .072, -.030), rot=(-14, 0, 0), mat=RU, bevel=.007, seg=1), B((.040, .034, .054), at=(X, Y - .122, -.012), rot=(-14, 0, 0), mat=YE, bevel=.006, seg=1), B((.022, .034, .080), at=(X, Y - .040, -.260), mat=RU, bevel=.006, seg=1), hose([(X, Y + .010, .050), (X + .030, Y + .030, .100), (X + .040, Y - .080, .110), (X + .012, Y - .118, .020)], .008), hp.decal('serial_2', (X - .0265, Y + .004, -.012), (-1, 0, 0), height=.015))

# ── legs: thin above, and rubber boots to the knee with a thick ribbed sole
H, K, A = (V(b.j[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
for s, u in ((1, 'r'), (-1, 'l')):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a = m(H), m(K), m(A); q = a.x
    b.add(f'thigh_{u}', hp.strut(h, k, .040, .050, CA, .008), hp.between(h.lerp(k, .10), h.lerp(k, .80), lambda L: [B((.086, L, .026), at=(0, 0, -.038), mat=OR, bevel=.007, seg=1, taper=(1.12, 1)), *[B((.012, L * .9, .056), at=(x, 0, -.010), mat=OR, bevel=0) for x in (-.038, .038)], B((.092, .016, .034), at=(0, L * .30, -.038), mat=YE, bevel=.003, seg=1)]), ram(tuple(h + V(0, -.035, .058)), tuple(k + V(0, .055, .050)), .013, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .036, .096, verts=10), hp.cyl(.040, .050, at=tuple(k + V(0, .002, -.016)), axis='x', mat=YE, verts=10, bevel=.008, seg=1), hp.between(k + V(0, -.030, .008), a + V(0, .010, 0), lambda L: [hp.cyl(.056, L, r2=.046, mat=WARN, verts=10, bevel=.006, seg=1), ring(.056, .014, (0, L * .48, 0), 'y', WARN, 10, 3), ring(.050, .006, (0, -L * .05, 0), 'y', RU, 10, 3)]))
    b.add(f'foot_{u}', hp.sphere(.056, at=tuple(a), mat=WARN, seg=8, rings=5), plate([(-.168, .028), (-.166, .062), (-.095, .102), (-.010, .132), (.075, .118), (.092, .060), (.090, .028)], .098, at=(q, 0, 0), mat=WARN, bevel=.018), B((.112, .030, .278), at=(q, .017, -.036), mat=RU, bevel=.008, seg=1), *[B((.116, .012, .016), at=(q, .008, z), mat=DK, bevel=0) for z in (-.140, -.060, .020)])

# ── the lead. The jaw sits on a copper bar 0.32 m thick: its joint is at the top of the bar, the cable leaves behind it (+z)
x, y, z = b.j['jaw'][:3]; j = lambda *a: b.add('jaw', *a)
for s in (-1, 1): j(plate([(s * px + 0, y + py) for px, py in ((.020, .110), (.105, .100), (.190, .030), (.205, -.110), (.176, -.190), (.150, -.180), (.166, -.100), (.150, .000), (.090, .052), (.020, .058))][::s], .090, at=(x, 0, z), plane='xy', mat=CA, bevel=.008), *[B((.020, .030, .080), at=(x + s * .160, y - .160 + i * .060, z), rot=(0, 0, s * 12), mat=BR, bevel=0) for i in range(2)], hp.rod((x + s * .070, y + .105, z), (x + s * .185, y + .010, z), .014, CH, 6, 0))
j(hp.cyl(.034, .130, at=(x, y + .092, z), axis='z', mat=BR, verts=12, bevel=.006, seg=1), B((.070, .070, .110), at=(x, y + .095, z + .100), mat=WARN, bevel=.012, seg=1), hp.cyl(.030, .090, at=(x, y + .095, z + .190), axis='z', mat=RU, verts=10, bevel=.006, seg=1), hp.cyl(.036, .016, at=(x, y + .095, z + .165), axis='z', mat=CORE, verts=12, bevel=0))
# eight lengths of cable, from the joint one metre up: copper braid with the current showing through the lay
for i in range(1, 9):
    x, y, z = b.j[f'lead_{i}'][:3]; b.add(f'lead_{i}', hp.tube([(x, y, z), (x, y + 1, z)], .024, RU, 6, caps=False), *[hp.tube([(x + .021 * math.cos(q + k * 1.05), y + k / 6, z + .021 * math.sin(q + k * 1.05)) for k in range(7)], .0095, CORE, 3, caps=False) for q in (0, 3.1416)])
# the braid on the boards, unrolled: two hems, a ladder of copper, a zigzag that glows. Its joint is in the middle of it
x, y, z = b.j['web'][:3]; w = lambda *a: b.add('web', *a)
w(*[B((.050, .026, 4.0), at=(x + s * .46, y + .013, z), mat=RU, bevel=.004, seg=1) for s in (-1, 1)], *[B((.90, .010, .055), at=(x, y + .010, z - 1.9 + i * .38), mat=BR, bevel=0) for i in range(11)], *[hp.tube([(x + (.40 if (i + o) % 2 else -.40), y + .021, z - 1.92 + i * .32) for i in range(13)], .011, CORE, 3, caps=False) for o in (0, 1)], *[B((.13, .040, .090), at=(x + s * .46, y + .020, z + e * 1.98), mat=DK, bevel=.008, seg=1) for s in (-1, 1) for e in (-1, 1)])
b.finish(reach=.36)
