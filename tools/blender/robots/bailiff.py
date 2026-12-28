"""Bailiff: a repossession machine, 2.2 m and almost as wide as a door. Black enamel and brass, a peaked cap over a small head, a warrant box on the chest with a paper still in the
slot, the company's blue lamp on a bracket over the right shoulder, a buffer plate on two rams where the left shoulder should be, and a short wide gun in the right hand."""
from robo import *
b = Bot('bailiff', 37); B = hp.box
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)

# ── pelvis and waist
b.add('pelvis', B((.36, .18, .28), at=(0, 1.01, .05), mat=CA, bevel=.028, seg=1), plate([(-.17, 1.12), (.17, 1.12), (.14, .885), (.05, .835), (-.05, .835), (-.14, .885)], .034, at=(0, 0, -.115), plane='xy', mat=OR, bevel=.006), hp.box((.10, .070, .012), at=(0, 1.055, -.138), mat=YE, bevel=.004, seg=1), studs((-.13, 1.095, -.133), (.13, 1.095, -.133), 5, (0, 0, -1), .009, BR), B((.28, .12, .09), at=(0, 1.03, .215), mat=DK, bevel=.016, seg=1),
      *[hp.tube([(s * .19, 1.09, -.10), (s * .215, 1.09, .05), (s * .19, 1.09, .19)], .012, RU, 5) for s in (-1, 1)])
for s in (-1, 1): b.add('pelvis', knuckle((s * .185, .96, .03), .092, .10, verts=14))
b.add('spine', *[hp.cyl(.112 if i % 2 else .096, .044, at=(0, 1.135 + i * .042, .06), mat=CA if i % 2 else RU, verts=16, bevel=.006 if i % 2 else 0, seg=1) for i in range(5)], *[ram((s * .145, 1.08, z), (s * .215, 1.36, z * 1.2), .026, .52) for s in (-1, 1) for z in (-.055, .16)])

# ── chest: a strongbox with sloping shoulders, seams riveted in brass
hull = plate([(-.215, 1.365), (-.300, 1.50), (-.290, 1.76), (-.190, 1.875), (.215, 1.895), (.320, 1.80), (.325, 1.45), (.215, 1.335), (-.10, 1.330)], .74, mat=OR, bevel=.026); b.add('chest', hull)
b.add('chest', B((.56, .075, .36), at=(0, 1.345, .03), mat=DK, bevel=.020, seg=1), *[plate([(-.224, 1.360), (-.312, 1.498), (-.302, 1.768), (-.196, 1.888), (.220, 1.908), (.200, 1.880), (-.180, 1.862), (-.276, 1.752), (-.286, 1.504), (-.205, 1.378)], .030, at=(x, 0, 0), mat=YE, bevel=.004) for x in (-.335, .335)], *[studs((s * .354, 1.54, -.306), (s * .354, 1.74, -.300), 4, (s, 0, -.5), .009, BR) for s in (-1, 1)])
# warrant box: cream enamel, a brass slot, the paper half out of it, a lead seal on a cord
b.add('chest', B((.31, .235, .085), at=(.115, 1.625, -.325), mat=HULL, bevel=.012, seg=1), B((.328, .030, .096), at=(.115, 1.748, -.323), mat=DK, bevel=.005, seg=1), B((.23, .026, .012), at=(.115, 1.560, -.370), mat=YE, bevel=.003, seg=1), B((.19, .010, .014), at=(.115, 1.560, -.374), mat=GL, bevel=0), hp.tube([(.115, 1.560, -.372), (.115, 1.548, -.402), (.115, 1.490, -.412), (.115, 1.440, -.402)], .004, HULL, 4))
b.add('chest', shell([(-.402, 1.560), (-.412, 1.505), (-.402, 1.430)], .003, .17, at=(.115, 0, 0), rot=(0, 90, 0), mat=HULL, bevel=0), fit('service', (.115, 1.690, -.3685), (0, 0, -1), .25), fit('serial_1', (.115, 1.632, -.3685), (0, 0, -1), .16), hp.cyl(.024, .012, at=(.235, 1.500, -.360), axis='z', mat=WARN, verts=10, bevel=.003, seg=1), hp.tube([(.235, 1.51, -.36), (.240, 1.60, -.372), (.235, 1.68, -.369)], .003, WARN, 4))
b.add('chest', hp.grille((.20, .10), at=(.11, 1.445, -.272), rot=(-32, 180, 0), n=4, t=.014, mat=ST, frame=CA), hp.decal('haulage', (.373, 1.475, .06), (1, 0, 0), height=.034), hp.decal('leak_rust_1', (-.373, 1.56, .16), (-1, 0, 0), height=.18))
# back: a radiator, two short stacks, the pump for the rams
b.add('chest', B((.46, .36, .10), at=(.03, 1.62, .345), mat=DK, bevel=.014, seg=1), *[B((.40, .016, .022), at=(.03, 1.485 + i * .045, .400), mat=ST, bevel=0) for i in range(7)], hp.cyl(.070, .26, at=(-.275, 1.56, .335), mat=CA, verts=14, bevel=.012, seg=1), hp.cyl(.076, .030, at=(-.275, 1.62, .335), mat=YE, verts=14, bevel=.004, seg=1), *[hp.tube(hp.fillet_path([(x, 1.84, .23), (x, 1.96, .27), (x, y, .285)], .05, 3), .032, HEAT, 10) for x, y in ((-.10, 2.12), (.02, 2.05))], *[hp.cyl(.040, .05, at=(x, y - .07, .282), mat=CA, verts=10, bevel=.005, seg=1) for x, y in ((-.10, 2.12), (.02, 2.05))],
      hose([(-.275, 1.69, .335), (-.30, 1.82, .28), (-.42, 1.84, .10), (-.42, 1.66, -.10)], .016), hose([(-.275, 1.43, .335), (-.40, 1.38, .25), (-.44, 1.34, .02), (-.42, 1.38, -.14)], .016), hp.decal('lbl_hot', (.03, 1.835, .352), (0, .3, 1), height=.05))
# collar and lamp bracket
b.add('chest', hp.cyl(.125, .06, at=(.04, 1.875, -.11), rot=(-18, 0, 0), mat=CA, verts=16, bevel=.012, seg=1), hp.tube(hp.fillet_path([(.36, 1.86, .10), (.40, 1.93, .10), (.40, 2.10, .10)], .04, 3), .022, YE, 8), B((.08, .03, .10), at=(.35, 1.865, .10), mat=CA, bevel=.006, seg=1))
for s in (-1, 1): b.add('chest', hp.cyl(.105, .12, at=(s * .41, 1.66, .02), axis='x', mat=CA, verts=16, bevel=.012, seg=1))
# the lamp: four panes of blue enamel glass in a dark cage with a pointed cap, as over every company door
x, z = .40, .10
b.add('core', hp.lathe([(.040, 2.135), (.066, 2.150), (.078, 2.285), (.040, 2.30)], at=(x, 0, z), mat=CORE, verts=12), hp.cyl(.056, .030, at=(x, 2.120, z), mat=DK, verts=12, bevel=.005, seg=1), hp.lathe([(.100, 2.283), (.098, 2.297), (.050, 2.340), (.016, 2.352), (.014, 2.385), (0, 2.390)], at=(x, 0, z), mat=DK, verts=12), *[hp.rod((x + .064 * math.cos(a), 2.13, z + .064 * math.sin(a)), (x + .086 * math.cos(a), 2.292, z + .086 * math.sin(a)), .0075, YE, 5, 0) for a in (.785, 2.356, 3.927, 5.498)])

# ── neck and head: a turned casing, two eyes of different size, a peaked cap with a brass band
b.add('neck', hp.rod((.04, 1.84, -.14), (.04, 1.93, -.25), .052, CA, 12, 0), *[ring(.062, .015, (.04, 1.868 + i * .030, -.165 - i * .030), 'y', RU, 12, 4, rot=(-42, 0, 0)) for i in range(3)])
X = .04
b.add('head', plate([(-.435, 1.885), (-.450, 1.955), (-.430, 2.020), (-.24, 2.030), (-.185, 1.980), (-.20, 1.895), (-.30, 1.860)], .215, at=(X, 0, 0), mat=CA, bevel=.014), B((.155, .070, .014), at=(X, 1.965, -.445), mat=DK, bevel=.004, seg=1), lens((X + .034, 1.965, -.458), .030, depth=.020, ring=ST, seg=14), lens((X - .044, 1.965, -.454), .018, depth=.014, ring=ST, seg=10), *[B((.115, .009, .012), at=(X, 1.892 + i * .017, -.440 - i * .003), mat=ST, bevel=0) for i in range(3)],
      hp.cyl(.146, .046, at=(X, 2.045, -.315), mat=YE, verts=20, bevel=.004, seg=1), hp.lathe([(.146, 2.066), (.186, 2.105), (.180, 2.128), (.10, 2.142), (0, 2.144)], at=(X, 0, -.310), mat=OR, verts=20), plate([(-.128, -.375), (.128, -.375), (.120, -.480), (.070, -.530), (0, -.545), (-.070, -.530), (-.120, -.480)], .012, at=(X, 2.028, 0), plane='xz', mat=DK, bevel=.003), hp.cyl(.026, .016, at=(X, 2.062, -.462), axis='z', mat=CORE, verts=10, bevel=0))
for s in (-1, 1): b.add('head', knuckle((X + s * .118, 1.955, -.275), .034, .026, verts=10))

# ── the ram: a buffer plate on two cylinders, worn bright along its edges
R = lambda *a: b.add('ram', *a); cx, cy = -.42, 1.44
face = plate([(-.300, 1.055), (-.225, .985), (.215, .985), (.290, 1.055), (.300, 1.80), (.235, 1.895), (-.205, 1.915), (-.300, 1.83)], .060, at=(cx, 0, -.585), plane='xy', mat=OR, bevel=.012); R(face)
R(*[B((.63, .070, .055), at=(cx, y, -.630), mat=BLADE, bevel=.012, seg=1) for y in (1.115, 1.44, 1.765)], *[B((.055, .80, .050), at=(cx + x, 1.44, -.625), mat=CA, bevel=.008, seg=1) for x in (-.20, .20)], B((.30, .20, .028), at=(cx, 1.605, -.622), mat=HULL, bevel=.006, seg=1), fit('keep_clear', (cx, 1.605, -.6365), (0, 0, -1), .275), hp.decal('hazard', (cx, 1.27, -.6155), (0, 0, -1), height=.13, width=.34, uspan=(0, .2)), hp.decal('scorch', (cx + .06, 1.44, -.6585), (0, 0, -1), height=.30, offset=.003),
  *[stud((cx + x, y, -.658), (0, 0, -1), .014, ST) for x in (-.26, 0, .26) for y in (1.115, 1.44, 1.765)])
R(*[hp.cyl(.052, .24, at=(cx, y, -.445), axis='z', mat=CH, verts=12, bevel=0) for y in (1.27, 1.61)], *[hp.cyl(.080, .20, at=(cx, y, -.275), axis='z', mat=DK, verts=14, bevel=.010, seg=1) for y in (1.27, 1.61)], *[hp.cyl(.088, .030, at=(cx, y, -.375), axis='z', mat=YE, verts=14, bevel=.004, seg=1) for y in (1.27, 1.61)], B((.34, .070, .050), at=(cx, 1.44, -.535), mat=CA, bevel=.010, seg=1), *[hp.strut((cx + s * .20, 1.80, -.545), (cx, 1.62, -.40), .035, .035, CA, .005) for s in (-1, 1)])
R(hp.rod((cx - .20, 1.11, -.26), (cx + .06, 1.11, -.26), .020, RU, 8, 0), *[hp.rod((x, 1.11, -.26), (x, 1.13, -.55), .016, ST, 7, 0) for x in (cx - .20, cx + .06)])
b.add('chest', B((.22, .50, .22), at=(-.42, 1.44, -.16), mat=CA, bevel=.020, seg=1), plate([(-.30, 1.86), (-.26, 1.915), (.17, 1.915), (.24, 1.84), (.20, 1.82), (-.27, 1.83)], .34, at=(-.46, 0, 0), mat=OR, bevel=.008), B((.35, .012, .30), at=(-.46, 1.922, -.04), mat=YE, bevel=.004, seg=1), hp.decal('num_06', (-.46, 1.930, -.04), (0, 1, 0), up=(0, 0, -1), height=.14))

# ── right shoulder: a rounded pauldron, three lames deep
for r0, y0, m in ((0, 0, OR), (.018, -.085, OR), (.030, -.165, DK)):
    o = [(.40, 1.915 + y0), (.545, 1.925 + y0), (.690 + r0 * .4, 1.850 + y0), (.745 + r0 * .3, 1.735 + y0), (.742 + r0 * .3, 1.660 + y0)]; b.add('pauldron_r', shell(o, .020, .43 - r0 * 2.2, at=(0, 0, .02), mat=m, bevel=.005))
b.add('pauldron_r', *[studs((.52, 1.927, z), (.62, 1.888, z), 2, (.3, 1, 0), .010, BR) for z in (-.15, .19)], hp.decal('num_06', (.742, 1.725, .02), (1, .05, 0), height=.12))

# ── arms
for s, u in ((-1, 'l'), (1, 'r')):
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'upperarm_{u}', hp.sphere(.098, at=tuple(S), mat=CA, seg=12, rings=7), hp.strut(S, E, .120, .130, CA, .016), hp.between(S.lerp(E, .30), S.lerp(E, .86), lambda L: [B((.150, L, .034), at=(0, 0, -.074), mat=OR, bevel=.007, seg=1), B((.034, L * .92, .120), at=(s * .078, 0, .0), mat=OR, bevel=.006, seg=1)]), ram(tuple(S + V(s * .02, -.10, .11)), tuple(E + V(0, .06, .085)), .028), pin(E, (1, 0, 0), .070, .19, verts=12))
    b.add(f'forearm_{u}', hp.strut(E, W, .105, .115, CA, .014), hp.between(E.lerp(W, .18), E.lerp(W, .86), lambda L: [B((.150, L, .155), mat=OR, bevel=.018, seg=1, taper=(1.08, 1.08)), B((.162, .024, .168), at=(0, -L * .30, 0), mat=YE, bevel=.004, seg=1)]), hose([tuple(E + V(s * .07, .02, .07)), tuple(E + V(s * .13, -.08, .05)), tuple(W + V(s * .08, .05, .06))], .012))
b.add('hand_l', B((.12, .10, .12), at=(-.50, 1.10, -.20), mat=CA, bevel=.014, seg=1), *[B((.026, .085, .050), at=(-.50 + x, 1.085, -.275), mat=RU, bevel=.008, seg=1) for x in (-.040, 0, .040)])

# ── the gun: a wide short bore like a counter window, a hopper of slugs on top
x = .60; h = lambda *a: b.add('hand_r', *a)
h(plate([(-.34, .915), (-.36, 1.115), (-.28, 1.150), (.06, 1.150), (.14, 1.090), (.13, .950), (.02, .900), (-.26, .900)], .190, at=(x, 0, 0), mat=DK, bevel=.014), B((.204, .080, .17), at=(x, 1.03, -.02), mat=OR, bevel=.010, seg=1), B((.205, .022, .28), at=(x, 1.030, -.19), mat=YE, bevel=.004, seg=1), hp.lathe([(.082, -.02), (.088, .20), (.112, .30), (.124, .345), (.106, .345), (.078, .26), (.070, .10), (0, .10)], at=(x, 1.03, -.445), axis='z', rot=(0, 180, 0), mat=CA, verts=16), *[hp.cyl(.098, .020, at=(x, 1.03, z), axis='z', mat=ST, verts=16, bevel=.004, seg=1) for z in (-.48, -.55, -.62)],
  plate([(-.24, 1.14), (-.29, 1.285), (-.03, 1.285), (-.08, 1.14)], .125, at=(x, 0, 0), mat=YE, bevel=.008), B((.140, .018, .275), at=(x, 1.290, -.16), mat=DK, bevel=.005, seg=1), *[hp.cyl(.030, .008, at=(x, 1.302, -.24 + i * .075), mat=BR, verts=10, bevel=0) for i in range(3)], hose([(x + .09, 1.08, .10), (x + .16, 1.12, .16), (x + .12, 1.24, .15), (x + .05, 1.28, .08)], .012), hp.decal('explosive', (x + .0965, .985, -.24), (1, 0, 0), height=.05), hp.decal('hazard_short', (x - .0965, 1.09, -.20), (-1, 0, 0), height=.045, uspan=(0, .5)))

# ── legs: greatcoat plates to the knee, wide feet
H, K, A = (V(b.j[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
def leg(s, u):
    m = lambda v: V(v[0] * s, v[1], v[2]); h_, k, a = m(H), m(K), m(A)
    b.add(f'thigh_{u}', hp.strut(h_, k, .140, .155, CA, .018), hp.between(h_.lerp(k, .06), h_.lerp(k, .88), lambda L: [B((.225, L, .034), at=(0, 0, -.100), mat=OR, bevel=.009, seg=1, taper=(1.12, 1)), B((.034, L * .94, .165), at=(s * .108, 0, -.015), mat=OR, bevel=.007, seg=1), B((.232, .026, .040), at=(0, -L * .40, -.100), mat=YE, bevel=.004, seg=1)]), ram(tuple(h_ + V(0, -.03, .16)), tuple(k + V(0, .11, .13)), .030, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .080, .225, verts=12), plate([(-.185, .490), (-.195, .615), (-.13, .670), (-.06, .655), (-.075, .490)], .150, at=(s * .28, 0, 0), mat=YE, bevel=.009), hp.between(k + V(0, -.05, .01), a + V(0, .05, 0), lambda L: [B((.190, L, .195), mat=OR, bevel=.020, seg=1, taper=(.88, .82)), B((.205, .026, .210), at=(0, L * .28, 0), mat=CA, bevel=.005, seg=1), B((.090, L * .5, .018), at=(0, -L * .04, -.100), mat=DK, bevel=.004, seg=1)]), ram(tuple(k + V(0, -.02, .125)), tuple(a + V(0, .06, .165)), .024, .5))
    f = [pin(a, (1, 0, 0), .056, .22, verts=10), plate([(-.245, .032), (-.235, .090), (-.12, .155), (.09, .185), (.19, .120), (.215, .032)], .220, at=(s * .28, 0, 0), mat=CA, bevel=.014), B((.250, .032, .470), at=(s * .28, .016, -.015), mat=RU, bevel=.007, seg=1), plate([(-.325, .004), (-.312, .070), (-.215, .112), (-.175, .030), (-.19, .004)], .225, at=(s * .28, 0, 0), mat=OR, bevel=.010), B((.228, .018, .075), at=(s * .28, .088, -.262), rot=(24, 0, 0), mat=BLADE, bevel=.005, seg=1)]; b.add(f'foot_{u}', f)
leg(1, 'r'); leg(-1, 'l')
b.finish(reach=.55)
