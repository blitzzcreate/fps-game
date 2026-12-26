"""Skitter: knee-high inspection crawler. Overlapping shell plates, hydraulic shears for jaws, a scorpion tail with a beacon."""
from robo import *
b = Bot('skitter', 3); B = hp.box

# ── body: dark tub, three bent plates that overlap like an armadillo
b.add('body', plate([(-.235, .305), (-.27, .355), (-.20, .415), (.26, .425), (.335, .385), (.325, .305), (.23, .268), (-.15, .268)], .27, mat=DK, bevel=.012), B((.20, .02, .40), at=(0, .262, .03), mat=CA, bevel=.004, seg=1))
def carapace(z, w, y, d, tilt, mat): return [shell([(-w, y - .085), (-w * .86, y - .022), (-w * .42, y + .008), (w * .42, y + .008), (w * .86, y - .022), (w, y - .085)], .014, d, at=(0, 0, z), mat=mat, bevel=.004, rot=(0, 0, 0)) if not tilt else hp.move([shell([(-w, -.085), (-w * .86, -.022), (-w * .42, .008), (w * .42, .008), (w * .86, -.022), (w, -.085)], .014, d, mat=mat, bevel=.004)], (0, y, z), (tilt, 0, 0))]
b.add('body', carapace(-.145, .185, .452, .20, 6, OR), carapace(.045, .205, .476, .22, 0, OR), carapace(.225, .19, .458, .20, -9, OR))
b.add('body', hp.decal('hazard_short', (0, .4858, .045), (0, 1, 0), up=(1, 0, 0), height=.155, width=.165, uspan=(0, .22)), hp.decal('num_03', (-.128, .4705, .235), (-.50, .86, .13), up=(0, 0, -1), height=.055), hp.decal('lbl_pinch', (.128, .4745, -.14), (.50, .86, -.1), up=(0, 0, -1), height=.055), studs((-.10, .464, -.215), (.10, .464, -.215), 4, (0, 1, 0), .007))
for s in (-1, 1):
    b.add('body', hp.cyl(.033, .17, at=(s * .165, .335, .03), axis='z', mat=HULL, verts=10, bevel=.008, seg=1), ring(.035, .005, (s * .165, .335, -.01), 'z', CA, 10, 4), ring(.035, .005, (s * .165, .335, .07), 'z', CA, 10, 4), hose([(s * .165, .335, -.06), (s * .185, .345, -.10), (s * .16, .37, -.13)], .007), hose([(s * .165, .335, .12), (s * .19, .345, .16), (s * .15, .375, .20)], .007))
    for z in (-.17, .23): b.add('body', hp.cyl(.048, .085, at=(s * .19, .36, z), mat=CA, verts=12, bevel=.006, seg=1), hp.cyl(.026, .10, at=(s * .19, .36, z), mat=ST, verts=8, bevel=0))
b.add('body', B((.12, .045, .05), at=(0, .36, .335), mat=CA, bevel=.008, seg=1), *[B((.16, .006, .012), at=(0, .330 + i * .014, .333), mat=ST, bevel=0) for i in range(3)], hp.rod((0, .36, -.20), (0, .355, -.27), .042, CA, 12, 0))

# ── head: a wedge with a cluster of eyes under a yellow brow
b.add('head', plate([(-.395, .312), (-.435, .350), (-.415, .392), (-.30, .405), (-.235, .372), (-.25, .312)], .185, mat=DK, bevel=.010), plate([(-.452, .388), (-.445, .404), (-.31, .428), (-.225, .400), (-.225, .388), (-.31, .412)], .215, mat=OR, bevel=.004), lens((0, .367, -.432), .025, depth=.016, seg=12), *[lens((s * .062, .372, -.424), .0125, depth=.010, seg=8) for s in (-1, 1)], *[lamp((s * .062, .338, -.424), .014, seg=8) for s in (-1, 1)], B((.09, .018, .02), at=(0, .326, -.415), mat=CA, bevel=.003, seg=1), hp.decal('serial_1', (0, .4245, -.27), (0, .96, .26), up=(0, 0, -1), height=.016))
for s in (-1, 1): b.add('head', pin((s * .085, .33, -.405), (0, 1, 0), .026, .062, verts=10), ram((s * .098, .325, -.27), (s * .118, .325, -.40), .012))
def shear(s):
    m = lambda p: [(x * s, z) for x, z in p]; T = lambda z0, x0, z1, x1: plate(m([(x0, z0), (x1, z1), ((x0 + x1) / 2 - .013, (z0 + z1) / 2)]), .014, at=(0, .33, 0), plane='xz', mat=BLADE, bevel=0)
    return [plate(m([(.062, -.395), (.112, -.400), (.158, -.500), (.152, -.600), (.095, -.690), (.040, -.722), (.030, -.712), (.072, -.665), (.108, -.590), (.108, -.510), (.072, -.445)]), .026, at=(0, .33, 0), plane='xz', mat=CA, bevel=.005), plate(m([(.108, -.590), (.072, -.665), (.030, -.712), (.018, -.716), (.052, -.655), (.088, -.586)]), .012, at=(0, .33, 0), plane='xz', mat=BLADE, bevel=.002), *[T(-.50 - i * .032, .108, -.532 - i * .032, .108) for i in range(3)], plate(m([(.075, -.41), (.118, -.415), (.155, -.498), (.128, -.505)]), .012, at=(0, .348, 0), plane='xz', mat=OR, bevel=.003)]
b.add('mandible_l', shear(-1)); b.add('mandible_r', shear(1))

# ── tail: two-piece boom with cable reel and beacon
b.add('tail', pin((0, .40, .34), (1, 0, 0), .024, .09), *hp.rod((0, .40, .34), (0, .505, .42), .013, CA, 8, 0), *hp.rod((0, .505, .42), (0, .60, .40), .009, ST, 6, 0), pin((0, .505, .42), (1, 0, 0), .017, .04, verts=8), hp.cyl(.032, .05, at=(0, .455, .405), axis='x', mat=OR, verts=12, bevel=0), *[hp.cyl(.040, .006, at=(s * .027, .455, .405), axis='x', mat=CA, verts=12, bevel=0) for s in (-1, 1)], hp.sphere(.017, at=(0, .612, .397), mat=EYE, seg=10, rings=6), ring(.017, .004, (0, .603, .399), 'y', CA, 8, 4), hose([(.02, .43, .37), (.03, .50, .45), (.012, .56, .415)], .005))

# ── legs
for i in ('fl', 'fr', 'bl', 'br'):
    C, F, T, P = (V(b.j[f'{n}_{i}'][:3]) for n in ('coxa', 'femur', 'tibia', 'tip')); out = V(P.x - C.x, 0, P.z - C.z).normalized(); ax = V(out.z, 0, -out.x); s = 1 if C.x > 0 else -1
    b.add(f'coxa_{i}', hp.between(C.lerp(F, .15), F, lambda L: B((.050, L, .060), mat=CA, bevel=.008, seg=1)), hp.rod(C - V(0, .052, 0), C + V(0, .052, 0), .020, ST, 8, 0), *[hp.between(F - out * .03 + ax * k, F + out * .012 + ax * k, lambda L: B((.012, L, .058), mat=DK, bevel=.004, seg=1)) for k in (-.036, .036)])
    d = (T - F).normalized(); b.add(f'femur_{i}', pin(F, ax, .024, .092), hp.between(F, T, lambda L: [B((.040, L * .96, .044), mat=CA, bevel=.007, seg=1), B((.058, L * .74, .012), at=(0, .0, -.030), mat=OR, bevel=.004, seg=1), *[B((.010, L * .66, .040), at=(k, 0, -.012), mat=OR, bevel=.003, seg=1) for k in (-.028, .028)]]), ram(tuple(F + V(0, -.040, 0) + out * .02), tuple(T + V(0, -.055, 0) - out * .012), .012, .5))
    t = (P - T).normalized(); K = T.lerp(P, .52); b.add(f'tibia_{i}', pin(T, ax, .026, .078), hp.between(T, K, lambda L: [B((.044, L, .056), mat=DK, bevel=.007, seg=1, taper=(1.12, 1.25) if False else (.72, .66)), B((.034, L * .62, .010), at=(0, -L * .04, -.030), mat=OR if i != 'bl' else HULL, bevel=.003, seg=1)]), hp.between(K - t * .02, P - t * .055, lambda L: B((.030, L, .034), mat=CA, bevel=.004, seg=1, taper=(.62, .62))), hp.between(P - t * .10, P, lambda L: hp.cyl(.017, L, mat=BLADE, verts=7, r2=.004, bevel=0)), hp.between(K - t * .03, K + t * .012, lambda L: B((.052, L, .060), mat=CA, bevel=.004, seg=1)), ram(tuple(T + out * -.030 + t * .05), tuple(T.lerp(P, .60) - out * .022), .0095, .5), hose([tuple(T + ax * .040), tuple(T.lerp(P, .20) + ax * .040 + out * .012), tuple(T.lerp(P, .45) + ax * .026)], .005, clamps=False))
b.finish()
