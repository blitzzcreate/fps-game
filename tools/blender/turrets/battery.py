"""Rail battery: twin autocannon on an armoured carriage. Origin on the deck under the mount, guns forward -Z.
Rails (heavy vehicles): x +-0.65, top at y 0.12; rack in the middle, tooth tips at 0.10. Collider: 1.8 x 0.93 x 2.8 from y 0.12."""
from common import *
hp.reset(5); preview_colours({LP: (1, .4, .04)}); RED = 'M_steel_dark'

# ── carriage
k = K()
k.box(SD, (1.5, .26, 2.62), (0, .5, 0), ch=.03)
for s in (1, -1):
    with k.flip('x', on=s < 0):        # armoured skirts, thicker on the outboard side (-X in the game)
        quad = [(.86, .2, 1.36), (.86, .2, -1.36), (.8, .8, -1.3), (.8, .8, 1.3)]; pt.plated(k, OR, quad, 3, 1, t=.045, gap=.008, rivet=.2, r=.014, seed=3 + s, back=SD, ch=.012); pt.facet(k, OR, [(.8, .8, 1.3), (.8, .8, -1.3), (.62, 1.03, -1.16), (.62, 1.03, 1.16)], .03, .01)
        for z in (-.95, .95): k.box(SD, (.12, .3, .5), (.8, .34, z), ch=.02); k.cyl(ST, .1, .06, (.88, .36, z), 'x', 12, .012)
for z in (-1, 1):
    with k.at((0, 0, z * 1.32), normal=(0, 0, z)):
        k.box(OR, (1.5, .62, .1), (0, .52, 0), ch=.025, hide='k'); k.hazard((-.7, .3, .052), (.7, .3, .052), .14, (0, 0, 1)); [k.cyl('M_steel_dark', .09, .1, (x, .6, .09), 'z', 14, .02) for x in (-.5, .5)]; k.cyl(SD, .055, .08, (.0, .62, .07), 'z', 10, .01); k.box(SD, (.36, .2, .06), (0, .62, .06), ch=.015); lamp(k, (.3, .72, .05)); lamp(k, (-.3, .72, .05)); k.box(ST, (.18, .1, .16), (.65, .17, -.02), ch=.02); k.box(ST, (.18, .1, .16), (-.65, .17, -.02), ch=.02)
for z in (-1, 1): pt.facet(k, OR, [(-.8, .8, z * 1.37), (.8, .8, z * 1.37), (.62, 1.03, z * 1.14), (-.62, 1.03, z * 1.14)][::z], .03, .01, rivet=.2, r=.012); [k.prism(OR, [(0, 0)], 0, 0) if False else pt.facet(k, OR, [(sx * .8, .2, z * 1.37), (sx * .86, .2, z * 1.3), (sx * .8, .8, z * 1.3), (sx * .72, .8, z * 1.37)][::(z * sx)], .02, .006) for sx in (-1, 1)]
k.box(OR, (1.24, .06, 2.32), (0, 1.0, 0), ch=.02); k.box(SD, (1.1, .02, 2.16), (0, 1.035, 0), ch=.006); k.lathe(SD, [(.86, 1.03), (.86, 1.07), (.78, 1.085), (.0, 1.085)], n=40); bolts_on(k, (0, 1.07, 0), '+y', .82, 20, .018, .016)
for z in (-.98, .98): k.box(OR, (.5, .12, .36), (.0, 1.08, z * 1.02), ch=.02); k.decal('lbl_pinch', (0, 1.142, z * 1.02), .16, normal=(0, 1, 0), up=(1, 0, 0))
# deck side: step, controls, cable reel, stencils
k.box(ST, (.26, .03, .7), (1.0, .42, .0), ch=.008); [k.box(SD, (.24, .03, .04), (.98, .36, z), ch=.006, rot=(0, 0, 24)) for z in (-.28, .28)]; k.hazard((1.132, .42, -.35), (1.132, .42, .35), .028, (1, 0, 0), name='hazard_thin')
with k.at((.87, .62, .72), normal=(1, .1, 0)): pt.jbox(k, .34, .3, .1, OR, 2, 'lbl_voltage', L=.16)
k.decal('unit', (.872, .6, -.62), .1, normal=(1, .1, 0)); k.decal('leak_oil_1', (.876, .42, .2), .36, normal=(1, .1, 0)); k.decal('num_02', (-.878, .52, -.55), .34, normal=(-1, .1, 0)); k.decal('leak_rust_2', (-.878, .46, .5), .5, normal=(-1, .1, 0)); k.decal('scorch', (-.7, .93, 0), .5, normal=(-1, .8, 0))
k.cyl(SD, .16, .5, (0, .3, .35), 'x', 14, .02); k.box(SD, (.4, .24, .5), (0, .32, -.2), ch=.03); k.cyl(ST, .12, .14, (0, .22, .0), 'x', 13, .012)        # drive and pinion on the rack
carriage = k.node('carriage')
for i, (x, z) in enumerate(((-.65, -.95), (.65, -.95), (-.65, .95), (.65, .95))):
    k = K()
    with k.at((x, .36, z)): s = 1 if x > 0 else -1; k.lathe(ST, [(0, -.07), (.2, -.07), (.235, -.055), (.24, .055), (.2, .07), (0, .07)], (0, 0, 0), 'x', 24); k.lathe(SD, [(.24, -.02), (.285, -.012), (.285, .012), (.24, .02)], (-s * .062, 0, 0), 'x', 24); [k.box(SD, (.16, .05, .05), (0, .12 * math.cos(TAU * j / 5), .12 * math.sin(TAU * j / 5)), ch=0) for j in range(5)]
    k.node(f'WHEEL_{i + 1}', (x, .36, z), carriage)

# ── turntable, yoke, ammunition, shield
TY, PY = 1.05, 2.0; k = K()
k.lathe(ST, [(.74, 1.085), (.74, 1.12), (.7, 1.135), (0, 1.135)], n=36); [k.box(ST, (.05, .03, .035), (.75 * math.cos(TAU * i / 44), 1.1, .75 * math.sin(TAU * i / 44)), ch=0, rot=(0, -360 * i / 44, 0)) for i in range(44)]
k.box(SD, (1.2, .14, 1.0), (0, 1.19, .1), ch=.03)
for s in (1, -1):
    with k.flip('x', on=s < 0):
        with side(k, .66): k.prism(DK, [(-.42, 1.18), (.52, 1.18), (.5, 1.5), (.17, 2.02)] + arc(0, PY, .17, 10, 170, 6) + [(-.17, 2.02), (-.36, 1.5)], 0, .1, ch=.018, back=True, back_ch=True)
        k.cyl(ST, .1, .12, (.68, PY, 0), 'x', 18, .015); bolts_on(k, (.665, PY, 0), '+x', .135, 6, .014, .012); k.box(SD, (.05, .36, .5), (.69, 1.4, .08), ch=.012)
        # drum magazine with its feed chute
        k.cyl(DK, .36, .44, (.98, 1.52, .36), 'x', 26, .035); k.cyl(SD, .372, .05, (.86, 1.52, .36), 'x', 26, .01); k.cyl(SD, .372, .05, (1.1, 1.52, .36), 'x', 26, .01); k.cyl(SD, .12, .06, (1.215, 1.52, .36), 'x', 14, .012); bolts_on(k, (1.2, 1.52, .36), '+x', .27, 8, .016, .014); k.decal('explosive', (1.204, 1.69, .36), .055, normal=(1, 0, 0)); k.box(SD, (.36, .1, .34), (.86, 1.2, .36), ch=.02)
        ch_ = [V(p) for p in ((.98, 1.86, .3), (.98, 2.02, .2), (.86, 2.12, .12), (.7, 2.1, .1))]
        for a, b in zip(ch_, ch_[1:]): pt.bar(k, SD, a, b, .2, .07, .01, up=(0, 0, 1)); [k.cyl(ST, .02, .17, tuple(a.lerp(b, t) + V((0, .03, 0))), 'z', 6, 0) for t in (.2, .5, .8)]
        # outer shield: low enough to look over, with its ribs, hooks and stencils on the gunner's side
        q1 = [(.30, 1.2, -.64), (1.3, 1.18, -.3), (1.36, 1.86, -.38), (.30, 1.9, -.76)]; q2 = [(.98, 1.88, -.5), (1.36, 1.87, -.38), (1.28, 2.24, -.26), (1.0, 2.22, -.36)]
        for quad in (q1, q2): pt.facet(k, DK, [tuple(p) for p in quad][::-1], .04, .012, rivet=.16, r=.013, back=True)
        with k.at((.82, 1.55, -.49), normal=(.32, -.02, .95)):      # inside face
            k.box(SD, (.05, .62, .05), (-.36, 0, .02), ch=.01, hide='k'); k.box(SD, (.05, .62, .05), (.36, 0, .02), ch=.01, hide='k'); k.box(SD, (.8, .05, .05), (0, .2, .02), ch=.01, hide='k'); k.slab(OR, .3, .2, .03, -.12, -.06, 0, ch=.01); k.decal('lbl_hot', (-.12, -.06, .034), .13); k.box(SD, (.16, .24, .1), (.2, -.12, .05), ch=.015, hide='k'); k.cyl(ST, .03, .02, (.2, -.06, .11), 'z', 12, .004); k.tube('M_steel_dark', [(.2, -.24, .05), (.16, -.36, .08), (-.2, -.36, .06)], .014, 6, fillet=.05); k.bolts(SD, [(x, .26, 0) for x in (-.4, -.2, 0, .2, .4)], .014, .012)
        pt.bar(k, SD, (.64, 1.35, -.3), (.95, 1.45, -.4), .05, .05, .008); k.decal('scorch', (.8, 1.6, -.565), .7, normal=(-.3, 0, -1)); k.decal('hazard_short', (1.15, 2.14, -.33), .07, normal=(-.3, .3, -1), up=(0, 1, 0))
        k.tube(ST, [(1.3, 1.2, -.24), (1.42, 1.3, .1), (1.42, 1.3, .7), (1.2, 1.2, .95)], .02, 7, fillet=.12)       # guard rail round the gunner
        lamp(k, (1.0, 1.0 + .36, .72), (0, 0, 1), .045)
# gunner's seat, pedals and floor
k.box(SD, (.9, .05, 1.0), (0, 1.17, 1.0), ch=.012); k.box(SD, (.1, .5, .1), (0, 1.4, 1.12), ch=.015); k.box('M_steel_dark', (.46, .09, .42), (0, 1.66, 1.16), ch=.03); k.box('M_steel_dark', (.44, .5, .09), (0, 1.98, 1.4), ch=.03, rot=(-10, 0, 0)); [k.box(ST, (.16, .02, .26), (x, 1.27, .62), ch=.006, rot=(-28, 0, 0)) for x in (-.24, .24)]
yaw = k.node('yaw', (0, TY, 0))

# ── cradle with sight, grips and receivers
k = K(); k.cyl(SD, .09, 1.24, (0, PY, 0), 'x', 18, .012); k.box(DK, (.62, .16, .8), (0, PY - .02, .12), ch=.025)
for s in (1, -1):
    with k.flip('x', on=s < 0):
        k.box(SD, (.24, .28, 1.05), (.45, PY, .34), ch=.022); k.box(ST, (.2, .05, .72), (.45, PY + .16, .42), ch=.012); k.box(DK, (.26, .12, .3), (.45, PY + .02, .98), ch=.03); [k.box(ST, (.255, .025, .04), (.45, PY + .06, z), ch=.006) for z in (.0, .12, .24)]; k.cyl(SD, .1, .34, (.45, PY, -.28), 'z', 18, .014); k.lathe(SD, [(.125, -.5), (.125, -.42), (.1, -.4)], (.45, PY, 0), 'z', 18); k.box(SD, (.05, .14, .24), (.585, PY - .02, .28), ch=.012); k.tube(ST, [(.45, PY + .19, .62), (.45, PY + .25, .62), (.36, PY + .25, .7)], .014, 6)
        coil_spring(k, (.45, PY + .115, -.14), (.45, PY + .115, -.52), .032, .008, 9)
        # spade grips with triggers
        k.tube(SD, [(.12, PY + .06, .58), (.16, PY + .1, .78), (.16, PY + .02, .86), (.15, PY - .12, .84), (.12, PY - .12, .62)], .02, 7, fillet=.04, fn=3); k.box(OR, (.05, .03, .07), (.12, PY + .1, .72), ch=.008); k.decal('kestrel' if False else 'serial_1', (.584, PY + .05, .6), .035, normal=(1, 0, 0))
        pt.facet(k, DK, [(.08, PY - .24, -.38), (.74, PY - .26, -.24), (.74, PY + .2, -.28), (.08, PY + .2, -.44)][::-1], .035, .01, rivet=.12, r=.011, back=True); k.box(SD, (.5, .04, .04), (.42, PY + .19, -.33), ch=.01, rot=(0, -13, 0)); k.decal('lbl_pinch', (.72, PY + .06, -.235), .08, normal=(.2, 0, 1))     # mantlet halves
# ring sight on a post, with a glass plate behind it; aligned with the eye at (0, .62, .92)
[k.tube(SD, [(x, PY + .06, -.16), (x * .9, PY + .3, -.24), (x * .5, PY + .405, -.33)], .012, 6, fillet=.05) for x in (-.3, .3)]; k.tube(ST, [(0.2 * math.cos(TAU * i / 28), PY + .62 + .2 * math.sin(TAU * i / 28), -.35) for i in range(28)], .0075, 5, closed=True); [k.box(ST, (.004, .11, .006), (0.145 * math.cos(a), PY + .62 + .145 * math.sin(a), -.35), ch=0, rot=(0, 0, math.degrees(a) + 90)) for a in (0, math.pi / 2, math.pi, -math.pi / 2)]; k.box(SD, (.36, .02, .03), (0, PY + .405, -.35), ch=.006)
# instrument panel in front of the gunner
with k.at((0, PY + .13, .3), normal=(0, .75, 1)):
    k.box(SD, (.42, .2, .07), (0, 0, 0), ch=.015, hide='k'); [(k.cyl(ST, .05, .02, (x, .02, .04), 'z', 14, .004), k.cyl('M_steel_dark', .042, .004, (x, .02, .052), 'z', 14, 0)) for x in (-.13, .13)]; k.box(LP, (.05, .02, .01), (0, .05, .038), ch=.003); k.box(LP, (.05, .02, .01), (0, .0, .038), ch=.003); k.decal('lbl_hot', (0, -.055, .037), .045)
k.tube('M_steel_dark', [(-.2, PY + .05, .25), (-.3, PY - .15, .3), (-.35, PY - .45, .2), (-.45, PY - .65, .05)], .02, 6, fillet=.08); k.tube('M_steel_dark', [(.2, PY + .05, .25), (.28, PY - .15, .35), (.4, PY - .5, .3), (.5, PY - .7, .1)], .018, 6, fillet=.08)
pitch = k.node('pitch', (0, PY, 0), yaw)
for nm, x in (('barrel_l', -.45), ('barrel_r', .45)):
    k = K()
    with k.at((x, PY, 0)):
        k.lathe(ST, [(.045, -3.42), (.118, -3.42), (.13, -3.4), (.13, -2.98), (.105, -2.94), (.075, -2.9), (.072, -1.7), (.09, -1.66), (.09, -.45), (0, -.45)], (0, 0, 0), 'z', 20); k.lathe('M_steel_dark', [(0, -3.2), (.045, -3.2), (.045, -3.42)], (0, 0, 0), 'z', 12)
        for z in (-3.32, -3.2, -3.08): [k.box(SD, (.265, .06, .055), (0, 0, z), ch=0, rot=(0, 0, a)) for a in (0, 90)]
        k.lathe(DK, [(.128, -1.78), (.136, -1.76), (.136, -.56), (.128, -.54)], (0, 0, 0), 'z', 20)       # jacket with cooling slots
        for j in range(6):
            for i in range(8): a = TAU * i / 8 + (j % 2) * TAU / 16; k.box(SD, (.034, .012, .11), (.132 * math.cos(a), .132 * math.sin(a), -.68 - j * .19), ch=0, rot=(0, 0, math.degrees(a) + 90))
        k.lathe(SD, [(.1, -1.9), (.146, -1.88), (.146, -1.8), (.11, -1.78)], (0, 0, 0), 'z', 20); k.decal('scorch', (0, .131, -3.2), .26, normal=(0, 1, 0), up=(0, 0, -1))
    b = k.node(nm, (x, PY, -.45), pitch); hp.empty('muzzle_' + nm[-1], (x, PY, -3.46), parent=b)
for nm, x in (('eject_l', -.62), ('eject_r', .62)): hp.empty(nm, (x, PY, .3), parent=pitch)
done('turrets/battery.glb')
