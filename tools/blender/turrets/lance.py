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
        pt.piston(k, (.5, .24, -.62), (.42, PY - .22, -.95), .045, .55, SD, ST, hose=True)
k.box(SD, (.34, .1, 1.7), (0, .2, 1.3), ch=.02); k.box(SD, (.5, .08, .46), (0, .32, 1.95), ch=.025); k.box('M_steel_dark', (.48, .5, .08), (0, .6, 2.2), ch=.03, rot=(-12, 0, 0)); [k.box(ST, (.16, .02, .24), (x, .3, 1.35), ch=.006, rot=(-25, 0, 0)) for x in (-.25, .25)]; [k.tube(ST, [(x * 1.0, .26, .6), (x * 1.5, .3, .9), (x * 1.5, .3, 1.5)], .018, 6, fillet=.08) for x in (-.25, .25)]
for i in range(4): x = -.18 + i * .12; k.tube(CU if i % 2 else 'M_steel_dark', [(x, .2, .5), (x, .34, .72), (x * 1.2, PY - .28, .82), (x * 1.2, PY - .18, .62)], .026, 6, fillet=.12)
yaw = k.node('yaw', (0, 0, 0))

k = K()       # cradle, breech, capacitors, sight
k.cyl(SD, .12, 1.36, (0, PY, 0), 'x', 20, .015); k.box(SD, (.86, .2, 2.0), (0, PY - .3, .1), ch=.03); k.box(WH, (.92, .66, .95), (0, PY + .02, .62), ch=.05); k.box(SD, (.96, .1, .99), (0, PY - .1, .62), ch=.02)
with k.at((0, PY + .36, .62), normal=(0, 1, 0), up=(0, 0, -1)): k.slab(WH, .6, .6, .04, ch=.012); k.bolts(SD, [(x, y, .04) for x in (-.24, 0, .24) for y in (-.24, .24)], .014, .012, washer=False); k.decal('lbl_voltage', (0, 0, .045), .2)
for s in (1, -1):
    for j in range(3): k.cyl(CU, .1, .8, (s * .56, PY - .2 + j * .22, .58), 'z', 14, .012); [k.cyl(SD, .108, .05, (s * .56, PY - .2 + j * .22, z), 'z', 14, .008) for z in (.2, .96)]
    k.box(SD, (.06, .7, .06), (s * .66, PY + .02, .58), ch=.01); k.decal('breaker', (s * .462, PY + .22, .3), .07, normal=(s, 0, 0)); k.tube(CU, [(s * .5, PY + .3, .22), (s * .42, PY + .42, .05), (s * .3, PY + .36, -.22)], .03, 6, fillet=.08); k.tube(SD, [(s * .13, PY + .32, 1.05), (s * .17, PY + .34, 1.28), (s * .17, PY + .2, 1.38), (s * .14, PY + .08, 1.3)], .02, 7, fillet=.05); k.box(OR, (.05, .035, .08), (s * .15, PY + .37, 1.2), ch=.008)
k.lathe(SD, [(0, 1.32), (.24, 1.32), (.3, 1.24), (.3, 1.08)], (0, PY, 0), 'z', 22); k.lathe(CO, [(0, 1.345), (.1, 1.345), (.12, 1.325)], (0, PY, 0), 'z', 14)
# sight: two uprights and a glass, on the eye line (0, .78 above the trunnion)
for s in (1, -1): k.box(SD, (.03, .46, .05), (s * .2, PY + .58, -.1), ch=.008); k.box(SD, (.05, .03, .05), (s * .182, PY + .78, -.1), ch=.004)
k.box(SD, (.43, .03, .05), (0, PY + .97, -.1), ch=.008); k.box(SD, (.43, .03, .05), (0, PY + .6, -.1), ch=.008); [k.box(ST, (.006, .05, .01), (x, PY + .64, -.1), ch=0) for x in (-.12, -.06, 0, .06, .12)]
with k.at((0, PY + .44, .98), normal=(0, .5, 1)):
    k.box(SD, (.5, .16, .05), (0, 0, 0), ch=.012, hide='k'); [k.box(CO, (.036, .02, .012), (-.19 + i * .054, .03, .03), ch=.003) for i in range(8)]; k.cyl(ST, .035, .02, (-.13, -.035, .03), 'z', 12, .004); k.cyl(ST, .035, .02, (.13, -.035, .03), 'z', 12, .004); k.decal('hazard_thin', (0, -.066, .027), .012, w=.4)
pitch = k.node('pitch', (0, PY, 0), yaw)

k = K(); Z1 = -5.2       # rails, coils, truss
for s in (1, -1): k.box(ST, (.13, .3, 5.0), (s * .17, PY, -2.7), ch=.02); k.box(CU, (.035, .16, 4.9), (s * .088, PY, -2.7), ch=.006); k.box(SD, (.1, .12, 4.6), (s * .34, PY - .27, -2.6), ch=.015)
for i in range(8):
    z = -.72 - i * .58; w, h, t = .78 - i * .022, .7 - i * .02, .24
    for y in (-1, 1): k.box(WH, (w, .13, t), (0, PY + y * (h / 2 - .065), z), ch=.03); k.box(CO, (w * .72, .05, t * .42), (0, PY + y * (h / 2 + .012), z), ch=.012)
    for x in (-1, 1): k.box(WH, (.13, h - .2, t), (x * (w / 2 - .065), PY, z), ch=.03); k.box(CO, (.05, h * .56, t * .42), (x * (w / 2 + .012), PY, z), ch=.012)
    for d in (-1, 1): k.box(CU, (w - .1, h - .1, .035), (0, PY, z + d * (t / 2 + .018)), ch=.01) if False else [k.box(CU, (w - .06, .07, .05), (0, PY + y * (h / 2 - .075), z + d * (t / 2 + .022)), ch=.012) for y in (-1, 1)]
    k.box(SD, (.12, .3, .1), (0, PY - h / 2 - .1, z), ch=.015)
    if i < 7: [pt.rod(k, SD, (s * .34, PY - .27, z - .12), (-s * .02, PY - .52 + i * .012, z - .46), .02, 5) for s in (1, -1)]; k.tube(CU, [(.24, PY + h / 2 + .01, z - .1), (.3, PY + h / 2 + .08, z - .29), (.24, PY + h / 2 - .0, z - .48)], .016, 5)
k.box(SD, (.1, .1, 4.4), (0, PY - .5, -2.7), ch=.015)
for s in (1, -1):        # open muzzle with field shapers
    k.box(SD, (.2, .44, .34), (s * .2, PY, Z1 + .06), ch=.04); k.box(WH, (.08, .26, .5), (s * .3, PY, Z1 - .12), ch=.025, warp=lambda p: V((p.x, p.y * (1 if p.z > Z1 - .1 else .55) + (0 if p.z > Z1 - .1 else PY * .45), p.z))); k.decal('hazard_short', (s * .302, PY, Z1 + .06), .1, normal=(s, 0, 0))
k.box(SD, (.52, .1, .3), (0, PY + .25, Z1 + .06), ch=.025); k.box(SD, (.52, .1, .3), (0, PY - .25, Z1 + .06), ch=.025); k.decal('scorch', (0, PY + .302, Z1 + .05), .42, normal=(0, 1, 0), up=(0, 0, -1)); k.decal('longbow' if False else 'num_01', (-.402, PY - .02, -.72), .2, normal=(-1, 0, 0))
slide = k.node('slide', (0, PY, 0), pitch); hp.empty('muzzle', (0, PY, Z1 - .4), parent=slide)
done('turrets/lance.glb')
