"""Thumper: a rock-blasting mortar that walks. Three legs with spades, a turntable, a short fat tube in a cradle, a magazine drum under a hatch."""
from robo import *
b = Bot('thumper', 17); B = hp.box

# ── hull: a ring with three hip brackets, battery boxes underneath
b.add('body', hp.lathe([(.0, .515), (.13, .52), (.225, .555), (.250, .60), (.250, .665), (.225, .69), (.0, .69)], mat=OR, verts=20, edge_angle=30), hp.cyl(.262, .030, at=(0, .632, 0), mat=CA, verts=20, bevel=.006, seg=1), hp.cyl(.15, .10, at=(0, .485, 0), mat=DK, verts=14, bevel=.02, seg=1), hp.cyl(.05, .06, at=(0, .42, 0), mat=CA, verts=10, bevel=.008, seg=1), *[B((.10, .10, .07), at=(.185 * math.sin(a), .545, .185 * math.cos(a)), rot=(0, math.degrees(a), 0), mat=DK, bevel=.010, seg=1) for a in (1.05, -1.05, 3.14)],
      hp.decal('hazard_thin', (0, .588, -.2475), (0, -.2, -1), height=.026, width=.20, uspan=(0, .25)), hose([(.12, .52, .10), (.17, .45, .13), (.23, .52, .17)], .011), hose([(-.12, .52, .10), (-.17, .45, .13), (-.23, .52, .17)], .011))

# ── turntable, side plates of the cradle, eyes in front
T = lambda *o: b.add('turret', *o)
T(hp.lathe([(.16, .695), (.225, .70), (.232, .735), (.215, .765), (.0, .77)], mat=CA, verts=20), B((.50, .075, .60), at=(0, .795, .11), mat=DK, bevel=.016, seg=1), *[stud((.205 * math.sin(a), .767, .205 * math.cos(a)), (0, 1, 0), .013) for a in (2.4, 2.9, 3.4, 3.9)])
for s in (-1, 1):
    T(plate([(-.19, .80), (-.145, .985), (-.055, 1.095), (.12, 1.105), (.24, 1.02), (.40, 1.02), (.40, .80)], .045, at=(s * .235, 0, 0), mat=OR, bevel=.010), knuckle((s * .238, 1.00, .06), .072, .085, bolts=5, verts=16), plate([(-.13, .84), (-.10, .96), (-.04, 1.03), (.02, .86)], .016, at=(s * .264, 0, 0), mat=DK, bevel=.004), hose([(s * .20, .83, -.16), (s * .24, .80, -.24), (s * .15, .79, -.28), (s * .06, .82, -.27)], .010))
T(B((.28, .145, .12), at=(0, .888, -.255), mat=OR, bevel=.022, seg=1), B((.235, .112, .02), at=(0, .890, -.318), mat=CA, bevel=.006, seg=1), lens((.045, .890, -.338), .043, depth=.020, seg=16), lens((-.045, .905, -.334), .021, depth=.012, seg=10), lens((-.085, .872, -.333), .015, depth=.010, seg=8), plate([(-.375, .945), (-.368, .960), (-.20, .972), (-.20, .957)], .29, mat=CA, bevel=.003), B((.10, .05, .08), at=(0, .815, -.23), mat=CA, bevel=.008, seg=1))
# magazine house: an armoured box behind the tube, open at the top, its lid is the hatch
box = B((.46, .40, .42), at=(0, 1.055, .34), mat=OR, bevel=.026, seg=2); hp.cut(box, [B((.34, .40, .31), at=(0, 1.13, .33), bevel=0)], bevel=.006)
T(box, *[B((.475, .030, .435), at=(0, y, .34), mat=CA, bevel=.006, seg=1) for y in (.885,)], *[B((.030, .32, .08), at=(s * .236, 1.05, .43), mat=DK, bevel=.006, seg=1) for s in (-1, 1)], hp.decal('explosive', (0, 1.13, .5525), (0, 0, 1), height=.072), hp.decal('num_03', (-.2335, 1.10, .28), (-1, 0, 0), height=.10), hp.decal('num_03', (.2335, 1.10, .28), (1, 0, 0), height=.10), hp.decal('leak_oil_2', (.10, .98, .5525), (0, 0, 1), height=.12), *[hp.cyl(.020, .10, at=(s * .13, 1.262, .545), axis='x', mat=ST, verts=8, bevel=0) for s in (-1, 1)],
  *[B((.10, .014, .02), at=(s * .13, 1.0 + i * .03, .554), mat=CA, bevel=0) for s in (-1, 1) for i in range(3)], hp.tube(hp.fillet_path([(-.16, .90, .55), (-.16, .90, .61), (.16, .90, .61), (.16, .90, .55)], .03, 2), .012, YE, 6), hose([(.19, .86, .54), (.28, .86, .50), (.30, .94, .30), (.28, 1.00, .13)], .015), lamp((.19, 1.18, .562), .018, normal=(0, 0, 1), seg=8), *hp.rod((-.19, 1.25, .22), (-.205, 1.62, .27), .0045, CA, 4, 0))

# ── hatch, hinged at the back
b.add('hatch', B((.44, .036, .40), at=(0, 1.278, .335), mat=OR, bevel=.012, seg=1), B((.33, .030, .30), at=(0, 1.252, .33), mat=CA, bevel=.006, seg=1), B((.36, .020, .06), at=(0, 1.302, .20), mat=DK, bevel=.005, seg=1), *[B((.05, .05, .07), at=(s * .13, 1.283, .535), mat=CA, bevel=.008, seg=1) for s in (-1, 1)], hp.tube(hp.fillet_path([(-.07, 1.29, .30), (-.07, 1.345, .30), (.07, 1.345, .30), (.07, 1.29, .30)], .02, 2), .010, YE, 6), hp.decal('hazard_short', (0, 1.2965, .42), (0, 1, 0), up=(0, 0, -1), height=.07, width=.36, uspan=(0, .75)))

# ── magazine: six shells round a glowing charge column. Comes up through the hatch
C = V(0, 1.12, .33); b.add('core', hp.cyl(.048, .30, at=(0, 1.10, .33), mat=CORE, verts=12, bevel=0), hp.cyl(.145, .022, at=(0, 1.245, .33), mat=CA, verts=12, bevel=.004, seg=1), hp.cyl(.145, .022, at=(0, .965, .33), mat=CA, verts=12, bevel=.004, seg=1), hp.cyl(.03, .035, at=(0, 1.27, .33), mat=ST, verts=8, bevel=0))
for i in range(6):
    a = i * math.pi / 3; x, z = C.x + .104 * math.sin(a), C.z + .104 * math.cos(a); b.add('core', hp.lathe([(.0, -.12), (.026, -.118), (.036, -.09), (.038, .05), (.028, .105), (.010, .135), (.0, .137)], at=(x, 1.10, z), mat=YE if i % 2 else HULL, verts=8), hp.cyl(.0395, .030, at=(x, 1.10, z), mat=CORE, verts=8, bevel=0))

# ── tube: breech, recoil cylinders, three bands, thick muzzle ring that has seen heat
t = lambda *o: b.add('tube', *o)
t(hp.lathe([(.0, .27), (.085, .265), (.118, .22), (.122, .06), (.106, .03), (.100, -.10), (.098, -.88), (.126, -.90), (.130, -1.0), (.120, -1.02), (.084, -1.02), (.080, -.80), (.0, -.78)], at=(0, 1.0, .02), axis='z', rot=(0, 0, 0), mat=DK, verts=18, edge_angle=30))
t(hp.cyl(.128, .20, at=(0, 1.0, .06), axis='x', mat=CA, verts=16, bevel=.014, seg=1), *[hp.cyl(.108, .036, at=(0, 1.0, z), axis='z', mat=m, verts=18, bevel=.004, seg=1) for z, m in ((-.20, CA), (-.46, YE), (-.72, YE))], hp.cyl(.1035, .16, at=(0, 1.0, -.59), axis='z', mat=OR, verts=18, bevel=0), hp.cyl(.1315, .055, at=(0, 1.0, -.955), axis='z', mat=HEAT, verts=18, bevel=.004, seg=1), hp.cyl(.05, .04, at=(0, 1.0, .27), axis='z', mat=ST, verts=8, bevel=.006, seg=1))
for s in (-1, 1): t(ram((s * .085, 1.095, .02), (s * .085, 1.105, -.46), .024, .5), B((.05, .05, .05), at=(s * .085, 1.10, -.46), mat=CA, bevel=.008, seg=1))
t(B((.06, .040, .20), at=(0, .885, -.30), mat=CA, bevel=.008, seg=1), hp.decal('hazard_short', (.1045, 1.0, -.33), (1, 0, 0), height=.06, uspan=(0, .4)), hp.decal('hazard_short', (-.1045, 1.0, -.33), (-1, 0, 0), height=.06, uspan=(0, .4)), hp.decal('scorch', (0, 1.103, -.82), (0, 1, 0), up=(0, 0, -1), height=.2), *[stud((.128 * math.cos(a), 1.0 + .128 * math.sin(a), -.915), (math.cos(a), math.sin(a), 0), .010, ST) for a in (0, 1.05, 2.1, 3.14, 4.2, 5.24)])

# ── legs: crane outriggers. Short femur, straight shin with a ram, a spade that bites into the deck
for i in 'abc':
    C, F, K, P = (V(b.j[f'{n}_{i}'][:3]) for n in ('coxa', 'femur', 'tibia', 'tip')); out = V(P.x - C.x, 0, P.z - C.z).normalized(); ax = V(out.z, 0, -out.x); d = (P - K).normalized()
    b.add(f'coxa_{i}', hp.cyl(.060, .13, at=tuple(C), mat=CA, verts=12, bevel=.010, seg=1), hp.between(C, F, lambda L: B((.10, L, .085), mat=DK, bevel=.012, seg=1)))
    b.add(f'femur_{i}', pin(F, ax, .046, .17, verts=12), hp.between(F, K, lambda L: [B((.082, L * .98, .080), mat=CA, bevel=.012, seg=1), B((.128, L * .74, .024), at=(0, 0, -.052), mat=OR, bevel=.007, seg=1), *[B((.018, L * .66, .080), at=(k, 0, -.014), mat=OR, bevel=.005, seg=1) for k in (-.058, .058)]]), ram(tuple(F + V(0, -.085, 0) + out * .03), tuple(K + V(0, -.13, 0) + out * .005), .024, .5))
    at = lambda k: K.lerp(P, k); D = [pin(K, ax, .052, .15, verts=12), hp.between(K, at(.66), lambda L: [B((.092, L, .095), mat=DK, bevel=.012, seg=1), B((.112, L * .62, .022), at=(0, L * .03, .052), mat=OR, bevel=.006, seg=1), B((.112, L * .62, .022), at=(0, L * .03, -.052), mat=OR, bevel=.006, seg=1)]), hp.between(at(.58), at(.93), lambda L: B((.060, L, .062), mat=ST, bevel=.006, seg=1)), hp.between(at(.62), at(.70), lambda L: B((.118, L, .120), mat=CA, bevel=.010, seg=1)), hose([tuple(K + ax * .075), tuple(at(.25) + ax * .085), tuple(at(.58) + ax * .068)], .010)]
    f = hp.rod((0, .11, 0), (0, .02, 0), .05, CA, 10, .008) + [hp.cyl(.125, .026, at=(0, .024, 0), mat=CA, verts=10, bevel=.006, seg=1), hp.cyl(.105, .012, at=(0, .006, 0), mat=RU, verts=10, bevel=0), B((.17, .055, .030), at=(0, .055, .105), rot=(-28, 0, 0), mat=BLADE, bevel=.005, seg=1), B((.17, .075, .016), at=(0, .040, .128), rot=(-28, 0, 0), mat=BLADE, bevel=.003, seg=1), *[B((.018, .055, .10), at=(x, .058, .055), mat=CA, bevel=.004, seg=1) for x in (-.06, .06)]]
    hp.move(f, at=(P.x, 0, P.z), rot=(0, math.degrees(math.atan2(out.x, out.z)), 0)); b.add(f'tibia_{i}', D, f)
b.add('tibia_a', hp.decal('num_03', tuple(V(b.j['tibia_a'][:3]).lerp(V(b.j['tip_a'][:3]), .30) + V(-.62, .1, -.52).normalized() * .068), (-.62, .22, -.52), height=.065))
b.finish()
