"""Harpoon gun for the tender. Origin on top of its pedestal (ring radius 0.8), barrel forward -Z. 'bolt' is hidden once fired."""
from common import *
hp.reset(8); YE = 'M_paint_yellow'; preview_colours({LP: (1, .4, .04)}); PY = .8

k = K(); k.lathe(SD, [(.8, 0), (.8, .05), (.74, .08), (0, .08)], n=36); k.lathe(YE, [(.72, .08), (.72, .17), (.66, .2), (0, .2)], n=32); bolts_on(k, (0, .17, 0), '+y', .69, 14, .018, .016)
for s in (1, -1):
    with k.flip('x', on=s < 0):
        with side(k, .5): k.prism(YE, [(-.4, .18), (.5, .18), (.46, .42), (.17, PY + .02)] + arc(0, PY, .17, 5, 175, 6) + [(-.17, PY + .02), (-.34, .42)], 0, .1, ch=.02, back=True, back_ch=True)
        k.cyl(SD, .1, .1, (.52, PY, 0), 'x', 18, .015); bolts_on(k, (.505, PY, 0), '+x', .13, 6, .013, .012); lamp(k, (.52, .46, .22), (1, .2, 0), .045); k.decal('lbl_pinch', (.504, .36, -.12), .1, normal=(1, 0, 0)); k.decal('leak_rust_1', (.504, .34, .1), .26, normal=(1, 0, 0)); k.box(SD, (.05, .1, .7), (.52, .24, .05), ch=.01)
k.box(SD, (.8, .3, .5), (0, .32, .74), ch=.03); [k.prism(YE, [(0, 0)], 0, 0) if False else k.cyl(YE, .38, .05, (x, .52, .82), 'x', 26, .012) for x in (-.36, .36)]; k.box(SD, (.12, .3, .3), (.5, .5, .82), ch=.03); k.cyl(SD, .12, .2, (.6, .52, .82), 'x', 14, .02)
[k.cyl(SD, .055, .1, (x, .3, .4), 'z', 10, .01) for x in (-.2, .2)]
yaw = k.node('yaw')
k = K(); k.cyl(SD, .14, .66, (0, .52, .82), 'x', 18, .01); [k.lathe(ST, [(.25, -.028), (.262, -.014), (.262, .014), (.25, .028)], (-.29 + i * .0575, .52, .82), 'x', 24) for i in range(11)]; k.cyl(SD, .25, .64, (0, .52, .82), 'x', 24, 0); [k.box(SD, (.02, .34, .06), (x, .52, .82), ch=0, rot=(a, 0, 0)) for x in (-.33, .33) for a in (0, 60, 120)]; k.node('drum', (0, .52, .82), yaw)

k = K()
k.cyl(SD, .1, .92, (0, PY, 0), 'x', 18, .012); k.box(SD, (.34, .2, 1.5), (0, PY - .13, -.05), ch=.025)
k.lathe(OR, [(.17, -1.55), (.19, -1.53), (.19, -1.42), (.165, -1.4), (.165, .3), (.19, .34), (.19, .62), (.15, .68), (0, .68)], (0, PY + .12, 0), 'z', 26); k.lathe(SD, [(.1, -1.2), (.1, -1.55), (.17, -1.55)], (0, PY + .12, 0), 'z', 20); [k.lathe(SD, [(.165, z - .05), (.185, z - .04), (.185, z + .04), (.165, z + .05)], (0, PY + .12, 0), 'z', 26) for z in (-1.1, -.6, -.1)]
for s in (1, -1):
    with k.flip('x', on=s < 0):
        k.cyl(ST, .085, .95, (.2, PY - .14, -.55), 'z', 16, .03); [k.lathe(SD, [(.085, z - .02), (.095, z - .015), (.095, z + .015), (.085, z + .02)], (.2, PY - .14, 0), 'z', 16) for z in (-.85, -.3)]; k.tube('M_steel_dark', [(.2, PY - .14, -.06), (.24, PY - .08, .12), (.17, PY + .06, .3)], .024, 7, fillet=.08)
        pt.facet(k, YE, [(.2, PY - .22, -.86), (.72, PY - .26, -.66), (.74, PY + .34, -.62), (.2, PY + .4, -.82)][::-1], .035, .012, rivet=.13, r=.012, back=True); pt.bar(k, SD, (.24, PY + .05, -.5), (.5, PY + .05, -.72), .04, .04, .006); k.hazard((.7, PY - .2, -.705), (.26, PY - .18, -.875), .07, (-.35, 0, -1), off=.012)
        k.tube(SD, [(.13, PY + .02, .62), (.2, PY + .06, .86), (.2, PY - .02, 1.0), (.17, PY - .16, .96)], .022, 7, fillet=.05); k.box(OR, (.05, .035, .08), (.185, PY + .09, .8), ch=.008)
k.box(SD, (.05, .24, .05), (0, PY + .38, -.3), ch=.008); k.tube(ST, [(.15 * math.cos(TAU * i / 24), PY + .52 + .15 * math.sin(TAU * i / 24), -.42) for i in range(24)], .007, 5, closed=True); k.box(SD, (.06, .05, .2), (0, PY + .33, -.36), ch=.01); k.box(ST, (.004, .06, .006), (0, PY + .4, -.42), ch=0)
with k.at((0, PY + .33, .5), normal=(0, .7, 1)): k.cyl(ST, .075, .03, (0, .02, 0), 'z', 18, .006); k.cyl('M_steel_dark', .062, .004, (0, .02, .017), 'z', 18, 0); k.box(LP, (.004, .05, .003), (.012, .035, .021), ch=0, rot=(0, 0, -30)); k.decal('lbl_pressure', (0, -.09, .004), .06)
k.cyl(ST, .05, .24, (0, PY - .3, -1.35), 'x', 14, .01); [k.box(SD, (.03, .16, .12), (x, PY - .24, -1.35), ch=.008) for x in (-.13, .13)]; k.decal('unit', (.168, PY + .16, -.35), .045, normal=(1, .3, 0)); k.decal('unit', (-.168, PY + .16, -.35), .045, normal=(-1, .3, 0)); k.decal('scorch', (0, PY + .29, -1.35), .3, normal=(0, 1, 0), up=(0, 0, -1))
pitch = k.node('pitch', (0, PY, 0), yaw)
k = K()     # the bolt: shaft, folded barbs, forged head
with k.at((0, PY + .12, 0)):
    k.cyl(ST, .045, 1.9, (0, 0, -1.1), 'z', 12, 0); k.lathe(SD, [(.06, -2.05), (.09, -2.0), (.09, -1.7), (.06, -1.65)], (0, 0, 0), 'z', 14); k.lathe(ST, [(0, -2.62), (.02, -2.55), (.1, -2.22), (.075, -2.05)][::1], (0, 0, 0), 'z', 4, phase=math.pi / 4)
    for i in range(4):
        with k.at((0, 0, 0), rot=(0, 0, 90 * i)): k.box(ST, (.025, .16, .42), (0, .11, -1.86), ch=.006, warp=lambda p: V((p.x, p.y if p.z > -1.8 else .05 + (p.y - .03) * .3, p.z)))
k.node('bolt', (0, PY + .12, 0), pitch); hp.empty('muzzle', (0, PY + .12, -1.6), parent=pitch); hp.empty('cable', (0, PY - .3, -1.38), parent=pitch)
done('turrets/harpoon.glb')
