"""Rail lance on the plinth. Origin at the top of its base column (deck + 2.1), barrel forward -Z.
The column (r 0.95) reaches down to the plinth at y -1.7. The barrel assembly is the node 'slide', which recoils."""
from common import *
hp.reset(6); WH, CU, CO = 'M_paint_white', 'M_copper', 'M_lance_coil'; preview_colours({LP: (1, .4, .04), CO: (.04, .5, .8)}); PY = .85

k = K()       # base column
k.lathe(SD, [(.95, -1.7), (.95, -1.56), (.88, -1.52), (.88, -1.2), (.8, -1.14), (.8, -.3), (.88, -.24), (.95, -.16), (.95, 0), (0, 0)], n=36); bolts_on(k, (0, -1.56, 0), '+y', .915, 18, .02, .02)
for i in range(6):
    a = TAU * i / 6; c, s = math.cos(a), math.sin(a)
    with k.at((.8 * c, -.72, .8 * s), normal=(c, 0, s)):
        if i % 2: k.box(WH, (.5, .74, .07), (0, 0, .02), ch=.015, hide='k'); k.decal(('lbl_voltage', 'lbl_robot', 'lbl_voltage')[i // 2], (0, .14, .057), .16); k.bolts(SD, [(x, y, .055) for x in (-.21, .21) for y in (-.32, .32)], .013, .012, washer=False)
        else: pt.louvre(k, .42, .56, 6, fmat=SD, proud=True)
    a2 = a + TAU / 12; k.box(SD, (.09, .84, .1), (.84 * math.cos(a2), -.72, .84 * math.sin(a2)), ch=.015, rot=(0, -math.degrees(a2), 0))
for i, o in enumerate((-.12, 0, .12)): k.tube(CU, [(1.75, -1.62, o), (1.3, -1.62, o), (1.05, -1.5, o), (.93, -1.3, o * .8), (.9, -.35, o * .8)], .03, 7, fillet=.12); k.box(SD, (.12, .05, .4), (.9, -.5 - i * .3, 0), ch=.01)
for a in (50, 130, 230, 310): lamp(k, (.9 * math.cos(math.radians(a)), -.08, .9 * math.sin(math.radians(a))), (math.cos(math.radians(a)), 0, math.sin(math.radians(a))), .045)
k.node('base')

k = K()       # turntable, yoke, seat arm
k.lathe(ST, [(.9, .0), (.9, .05), (.84, .07), (0, .07)], n=40); k.lathe(WH, [(.82, .07), (.82, .16), (.76, .2), (0, .2)], n=36); bolts_on(k, (0, .165, 0), '+y', .79, 16, .016, .014)
for s in (1, -1):
    with k.flip('x', on=s < 0):
        with side(k, .78): k.prism(WH, [(-.55, .18), (.72, .18), (.7, .42), (.26, PY + .05)] + arc(0, PY, .24, 5, 175, 7) + [(-.27, PY + .02), (-.5, .42)], 0, .15, ch=.03, back=True, back_ch=True, ring=.08)
        k.cyl(SD, .15, .1, (.81, PY, 0), 'x', 20, .02); k.cyl(ST, .08, .14, (.82, PY, 0), 'x', 14, .015); bolts_on(k, (.785, PY, 0), '+x', .19, 8, .013, .012); k.box(SD, (.06, .24, .7), (.8, .32, .06), ch=.012); lamp(k, (.8, .56, -.22), (1, .2, 0), .045); k.decal('lbl_pinch', (.784, .56, .16), .1, normal=(1, 0, 0)); k.decal('leak_oil_2', (.785, .4, -.3), .3, normal=(1, 0, 0))
        for p in hp.flat([]): pass
        pt.piston(k, (.5, .24, -.62), (.42, PY - .22, -.95), .045, .55, SD, ST, hose=False)
k.box(SD, (.34, .1, 1.7), (0, .2, 1.3), ch=.02); k.box(SD, (.5, .08, .46), (0, .32, 1.95), ch=.025); k.box('M_steel_dark', (.48, .5, .08), (0, .6, 2.2), ch=.03, rot=(-12, 0, 0)); [k.box(ST, (.16, .02, .24), (x, .3, 1.35), ch=.006, rot=(-25, 0, 0)) for x in (-.25, .25)]; [k.tube(ST, [(x * 1.0, .26, .6), (x * 1.5, .3, .9), (x * 1.5, .3, 1.5)], .018, 6, fillet=.08) for x in (-.25, .25)]
for i in range(4): x = -.18 + i * .12; k.tube(CU if i % 2 else SD, [(x, .2, .5), (x, .34, .72), (x * 1.2, PY - .28, .82), (x * 1.2, PY - .18, .62)], .026, 6, fillet=.12)
yaw = k.node('yaw', (0, 0, 0))

k = K()       # cradle, breech, capacitors, sight
k.cyl(SD, .12, 1.36, (0, PY, 0), 'x', 20, .015); k.box(SD, (.86, .2, 2.0), (0, PY - .3, .1), ch=.03); k.box(WH, (.92, .66, .95), (0, PY + .02, .62), ch=.05); k.box(SD, (.96, .1, .99), (0, PY - .1, .62), ch=.02)
with k.at((0, PY + .36, .62), normal=(0, 1, 0), up=(0, 0, -1)): k.slab(WH, .6, .6, .04, ch=.012); k.bolts(SD, [(x, y, .04) for x in (-.24, 0, .24) for y in (-.24, .24)], .014, .012, washer=False); k.decal('lbl_voltage', (0, 0, .045), .2)
for s in (1, -1):
    for j in range(3): k.cyl(CU, .1, .8, (s * .56, PY - .2 + j * .22, .58), 'z', 14, .012); [k.cyl(SD, .108, .05, (s * .56, PY - .2 + j * .22, z), 'z', 14, .008) for z in (.2, .96)]
    k.box(SD, (.06, .7, .06), (s * .66, PY + .02, .58), ch=.01); k.decal('breaker', (s * .462, PY + .22, .3), .07, normal=(s, 0, 0)); k.tube(CU, [(s * .5, PY + .3, .22), (s * .42, PY + .42, .05), (s * .3, PY + .36, -.22)], .03, 6, fillet=.08); k.tube(SD, [(s * .13, PY + .32, 1.05), (s * .17, PY + .34, 1.28), (s * .17, PY + .2, 1.38), (s * .14, PY + .08, 1.3)], .02, 7, fillet=.05); k.box(CU, (.05, .035, .08), (s * .15, PY + .37, 1.2), ch=.008)
k.lathe(SD, [(0, 1.32), (.24, 1.32), (.3, 1.24), (.3, 1.08)], (0, PY, 0), 'z', 22); k.lathe(CO, [(0, 1.345), (.1, 1.345), (.12, 1.325)], (0, PY, 0), 'z', 14)
# sight: a hooded frame on the eye line (0, 1.08 above the trunnion)
for s in (1, -1): k.box(SD, (.035, .92, .06), (s * .21, PY + .8, -.1), ch=.008); k.box(SD, (.07, .03, .05), (s * .175, PY + 1.08, -.1), ch=.004); pt.rod(k, SD, (s * .21, PY + 1.0, -.1), (s * .3, PY + .36, .3), .014, 6)
k.box(SD, (.455, .035, .3), (0, PY + 1.27, -.02), ch=.01); k.box(SD, (.43, .03, .05), (0, PY + .86, -.1), ch=.008); [k.box(ST, (.006, .05, .01), (x, PY + .9, -.1), ch=0) for x in (-.12, -.06, 0, .06, .12)]; k.box(CO, (.03, .012, .01), (0, PY + .885, -.13), ch=.002)
with k.at((0, PY + .44, .98), normal=(0, .5, 1)):
    k.box(SD, (.5, .16, .05), (0, 0, 0), ch=.012, hide='k'); [k.box(CO, (.036, .02, .012), (-.19 + i * .054, .03, .03), ch=.003) for i in range(8)]; k.cyl(ST, .035, .02, (-.13, -.035, .03), 'z', 12, .004); k.cyl(ST, .035, .02, (.13, -.035, .03), 'z', 12, .004); k.decal('hazard_thin', (0, -.066, .027), .012, w=.4)
pitch = k.node('pitch', (0, PY, 0), yaw)

k = K(); Z1 = -5.2       # rails, ring coils, spine
for s in (1, -1): k.box(ST, (.12, .3, 5.0), (s * .17, PY, -2.7), ch=.02); k.box(CU, (.03, .18, 4.9), (s * .096, PY, -2.7), ch=.006)
k.box(CO, (.05, .035, 4.7), (0, PY, -2.65), ch=.008)       # the channel itself: fills with light as the charge builds
for i in range(8):
    z = -.74 - i * .58; R = .47 - i * .012; o8 = math.pi / 8
    k.lathe(WH, [(R - .14, .13), (R - .14, -.13), (R - .03, -.13), (R, -.1), (R, .1), (R - .03, .13), (R - .14, .13)], (0, PY, z), 'z', 8, phase=o8); k.lathe(CO, [(R - .005, -.035), (R + .012, -.03), (R + .012, .03), (R - .005, .035)], (0, PY, z), 'z', 8, phase=o8)
    for d in (-1, 1): k.lathe(CU, [(R - .13, d * .2), (R - .06, d * .2), (R - .06, d * .13)] if d > 0 else [(R - .06, -.13), (R - .06, -.2), (R - .13, -.2)][::1] if False else [(R - .11, z_) for z_ in (min(d * .13, d * .21), max(d * .13, d * .21))], (0, PY, z), 'z', 16); k.lathe(CO, [(R - .1, d * .131), (R - .06, d * .134)][::d if d < 0 else 1] if False else [(R - .1, d * .132), (R - .065, d * .132)][::(1 if d < 0 else -1)], (0, PY, z), 'z', 8, phase=o8)
    with k.at((0, PY, z)): [k.box(SD, (.12, .06, .2), (R * .93 * math.cos(q), R * .93 * math.sin(q), 0), ch=.012, rot=(0, 0, math.degrees(q) - 90)) for q in (math.radians(a) for a in (-90, 0, 90, 180))]
    if i < 7: [k.tube(CU, [((R - .02) * math.cos(q), PY + (R - .02) * math.sin(q), z - .12), ((R + .06) * math.cos(q), PY + (R + .06) * math.sin(q), z - .29), ((R - .03) * math.cos(q), PY + (R - .03) * math.sin(q), z - .46)], .017, 5) for q in (math.radians(62), math.radians(118))]; [pt.rod(k, SD, (sx * .16, PY - R + .02, z - .1), (-sx * .16, PY - R + .03, z - .48), .018, 5) for sx in (1, -1)]
for s in (1, -1): k.box(SD, (.09, .12, 4.7), (s * .2, PY - .44, -2.66), ch=.015)
k.box(SD, (.3, .1, 4.4), (0, PY - .52, -2.6), ch=.02); [k.box(SD, (.5, .2, .1), (0, PY - .46, z), ch=.02) for z in (-.44, -2.2, -3.9)]
for s in (1, -1):        # open muzzle with field shapers
    k.box(SD, (.2, .46, .36), (s * .21, PY, Z1 + .06), ch=.04); k.box(WH, (.08, .26, .5), (s * .3, PY, Z1 - .12), ch=.025, warp=lambda p: V((p.x, p.y * (1 if p.z > Z1 - .1 else .55) + (0 if p.z > Z1 - .1 else PY * .45), p.z))); k.decal('hazard_short', (s * .302, PY, Z1 + .06), .1, normal=(s, 0, 0))
k.box(SD, (.52, .1, .3), (0, PY + .25, Z1 + .06), ch=.025); k.box(SD, (.52, .1, .3), (0, PY - .25, Z1 + .06), ch=.025); k.decal('scorch', (0, PY + .302, Z1 + .05), .42, normal=(0, 1, 0), up=(0, 0, -1)); k.decal('num_01', (-.468, PY, -.74), .15, normal=(-1, 0, 0))
slide = k.node('slide', (0, PY, 0), pitch); hp.empty('muzzle', (0, PY, Z1 - .4), parent=slide)
done('turrets/lance.glb')
