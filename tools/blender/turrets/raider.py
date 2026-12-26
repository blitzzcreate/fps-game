"""Raiders: wheeled interceptors with a gunner bolted to a ring mount. Two builds: raider.glb (four wheels, twin bolter) and raider_heavy.glb (six wheels, rocket rack).
Origin on the ground under the middle, forward -Z. Wheels, body, gunner, gun and rack are joints."""
from common import *
RP, RD, EY = 'M_raider_paint', 'M_raider_paint*', 'M_raider_eye'

def build(heavy):
    COUNT.clear(); hp.reset(21 + heavy); preview_colours({RP: (.3, .05, .015), EY: (1, .06, .02)}); rnd = random.Random(4 + heavy); L = 3.3 if heavy else 2.75; W = 1.5 if heavy else 1.36; R = .72 if heavy else .66; axles = (-2.35, .35, 2.1) if heavy else (-1.85, 1.75); k = K(); BY = 1.0
    T = lambda pts, r=.045, m=RD, f=.12, n=7: k.tube(m, pts, r, n, fillet=f, fn=3)
    # ladder frame and belly
    for s in (1, -1): pt.bar(k, SD, (s * .52, .78, -L + .35), (s * .52, .78, L - .25), .14, .2, .02); [pt.bar(k, SD, (s * .5, .8, z), (s * (W - .32), .74, z), .16, .12, .02) for z in axles]; [(pt.piston(k, (s * .6, 1.28, z + .12), (s * (W - .28), .8, z + .05), .05, .55, 'M_paint_yellow' if False else SD, ST, hose=False), coil_spring(k, (s * .62, 1.24, z + .12), (s * (W - .33), .86, z + .06), .085, .016, 6)) for z in axles]
    [k.box(SD, (1.1, .1, .14), (0, .78, z), ch=.02) for z in (-L + .5, -.9, .7, L - .5)]; k.box(SD, (.9, .05, 2 * L - 1.2), (0, .7, 0), ch=.01)
    # nose: a wedge of salvaged plate with a ram bar
    n0 = -L - .12; prof = [(n0, .72), (n0 + .12, 1.02), (-L + 1.15, 1.42), (-L + 1.55, 1.44), (-L + 1.55, .7)]
    with side(k, .62): k.prism(RP, prof, 0, 1.24, ch=.04, back=True, ring=.1)
    for s in (1, -1):
        with k.flip('x', on=s < 0):
            pt.facet(k, RP, [(.62, .72, n0 + .1), (.62, 1.38, -L + 1.2), (W - .42, 1.12, -L + 1.28), (W - .5, .74, -L + .5)][::-1], .03, .01, rivet=.16, r=.014, back=True); k.cyl(SD, .13, .1, (.38, 1.0, n0 + .05), 'z', 14, .02); k.cyl(EY, .085, .04, (.38, 1.0, n0 - .0), 'z', 12, .01)
            T([(.7, .62, n0 + .06), (.78, .95, n0 - .1), (.55, 1.2, n0 + .16), (.4, 1.2, n0 + .3)], .04, SD)
    k.box(SD, (1.7, .16, .14), (0, .66, n0 - .06), ch=.03); [k.box(ST, (.09, .22, .32), (x, .7, n0 - .22), ch=.02, warp=lambda p: V((p.x, p.y if p.z > n0 - .2 else .7 + (p.y - .7) * .15, p.z))) for x in (-.66, -.22, .22, .66)]
    with k.at((0, 1.19, -L + .55), normal=(0, 1, -.42)): pt.louvre(k, .62, .5, 5, fmat=SD, proud=True)
    k.decal('num_0%d' % (7 if heavy else 5), (-.3, 1.36, -L + 1.05), .3, normal=(0, 1, -.42), up=(0, .42, 1)); k.hazard((.56, .85, n0 + .045), (-.56, .85, n0 + .045), .11, (0, .4, -1), off=.03)
    # cage around the gun ring
    c0, c1, top = -L + 1.5, (.9 if not heavy else .55), 1.98
    for s in (1, -1):
        T([(s * .66, .84, c0 - .2), (s * .7, 1.45, c0), (s * .56, top - .25, c0 + .55), (s * .56, top - .25, c1 - .1), (s * .7, 1.35, c1 + .5), (s * .6, .84, c1 + .75)], .05); T([(s * .7, 1.45, c0), (s * .74, 1.3, c1 + .5)], .04); T([(s * .56, top - .25, c1 - .1), (s * .72, .86, c0 + 1.0)], .032)
        pt.facet(k, RP, [(s * .76, .82, c0 + .1), (s * .76, .82, c1 + .45), (s * .74, 1.26, c1 + .4), (s * .73, 1.4, c0 + .1)][::1 if s < 0 else -1], .03, .01, rivet=.18, r=.014, back=True); k.decal('unit' if s < 0 else 'haulage', (s * .775, 1.08, (c0 + c1) / 2 + .2), .1, normal=(s, 0, 0)); k.decal('leak_rust_1', (s * .772, 1.05, c0 + .35), .36, normal=(s, 0, 0))
    [T([(-.56, top - .25, z), (.56, top - .25, z)], .045) for z in (c0 + .55, c1 - .1)]; k.box(SD, (1.3, .08, c1 - c0 + .4), (0, .88, (c0 + c1) / 2 + .1), ch=.015); k.lathe(SD, [(.44, 1.68), (.44, 1.74), (.34, 1.74), (.34, 1.68)], (0, 0, .1), n=26); [pt.bar(k, SD, (s * .56, 1.71, .1 + d), (s * .36, 1.71, .1 + d * .5), .07, .05, .01) for s in (1, -1) for d in (-.35, .35)]
    # engine: exposed block, headers, twin upswept pipes, cooling fan at the tail
    ez = c1 + 1.05 if not heavy else c1 + .75
    if not heavy or True:
        k.box(SD, (.62, .5, .95), (0, 1.12, ez), ch=.05); [k.box(ST, (.2, .2, .9), (s * .24, 1.42, ez), ch=.03, rot=(0, 0, -s * 24)) for s in (1, -1)]; k.box(RP, (.26, .16, .7), (0, 1.5, ez), ch=.04); k.cyl(SD, .16, .16, (0, 1.62, ez - .12), 'y', 16, .02)
        for s in (1, -1):
            for i in range(4): T([(s * .33, 1.36, ez - .33 + i * .22), (s * .5, 1.3, ez - .3 + i * .22), (s * .58, 1.12, ez + .3 + i * .05)], .03, ST, .08, 6)
            T([(s * .58, 1.12, ez + .1), (s * .6, 1.12, ez + .62), (s * .64, 1.75, ez + .86), (s * .64, 2.02, ez + 1.02)], .065, SD, .16, 9); k.lathe(ST, [(.07, -.1), (.082, -.08), (.082, .16), (.05, .16), (.05, 0)], (0, 0, 0), 'y', 10) if False else None
    if not heavy:
        with k.at((0, 1.15, L - .06), normal=(0, .12, 1)): k.lathe(SD, [(.4, 0), (.44, .02), (.44, .1), (.38, .1), (.36, 0)], (0, 0, 0), 'z', 22); k.cyl(SD, .37, .01, (0, 0, .01), 'z', 20, 0); [k.box(ST, (.09, .66, .02), (0, 0, .04), ch=0, rot=(0, 18, a)) for a in (0, 60, 120)]; k.cyl(SD, .08, .08, (0, 0, .05), 'z', 10, .01)
    else: k.box(SD, (1.3, .7, 1.5), (0, 1.08, L - .75), ch=.05); k.hazard((-.62, .86, L + .003), (.62, .86, L + .003), .14, (0, 0, 1))
    k.box(SD, (1.5, .12, .12), (0, .72, L - .02), ch=.025); [k.box(EY, (.18, .06, .03), (x, .86, L + .01), ch=.008) for x in (-.6, .6)]; T([(-.72, .74, L), (-.72, 1.5, L - .05), (.72, 1.5, L - .05), (.72, .74, L)], .035, SD)
    # fuel, ammunition, clutter
    k.cyl(RP, .2, .8, (.86 if heavy else .9, 1.06, c1 + .1), 'z', 16, .03); [k.lathe(SD, [(.2, z - .03), (.212, z - .025), (.212, z + .025), (.2, z + .03)], (.86 if heavy else .9, 1.06, c1 + .1), 'z', 16) for z in (-.25, .25)]; k.box(RD, (.3, .34, .5), (-.9, 1.06, c1 + .05), ch=.03); k.decal('explosive', (-1.052, 1.08, c1 + .05), .07, normal=(-1, 0, 0)); k.tube('M_steel_dark', [(-.9, 1.23, c1 + .05), (-.8, 1.6, .5), (-.4, 1.74, .3)], .04, 7, fillet=.15)
    with k.at((.5, top - .25, c1 - .1)): pt.whip(k, 1.7, .012, SD, (.1, .35))
    # mudguards
    for z in axles:
        for s in (1, -1):
            if z == axles[0] and not heavy: continue
            a = [math.radians(q) for q in (20, 50, 80, 110, 140, 165)]; P = [(R + .13) * math.cos(q) for q in a]; Q = [(R + .13) * math.sin(q) for q in a]; k.loft(RP, [[(s * W - .24, R + Q[i], z + P[i]) for i in range(6)], [(s * W + .24, R + Q[i], z + P[i]) for i in range(6)]], closed=False, flipn=s > 5); k.loft(SD, [[(s * W + .24, R + Q[i] * .985, z + P[i] * .985) for i in range(6)], [(s * W - .24, R + Q[i] * .985, z + P[i] * .985) for i in range(6)]], closed=False)
    body = k.node('body', (0, BY, 0))
    names = ('f', 'm', 'b') if heavy else ('f', 'b')
    for z, q in zip(axles, names):
        for s in (-1, 1):
            k = K()
            with k.at((s * W, R, z)), k.flip('x', on=s < 0): pt.wheel(k, R, .46 if not heavy else .5, rim='M_steel', lugs=14, bolts=6, seg=24, style=0)
            k.node(f"wheel_{q}{'l' if s < 0 else 'r'}", (s * W, R, z), body)
    # the gunner: a torso on a pintle, wired straight into the truck
    GP = (0, 1.72, .1); k = K(); k.cyl(SD, .2, .24, (0, 1.8, .1), 'y', 16, .03); k.box(RD, (.42, .3, .3), (0, 2.02, .12), ch=.05); k.box(RP, (.58, .34, .4), (0, 2.28, .1), ch=.07); k.box(SD, (.3, .22, .06), (0, 2.27, -.12), ch=.03); k.cyl(SD, .06, .12, (0, 2.5, .08), 'y', 10, .015)
    k.box(RD, (.26, .24, .3), (0, 2.66, .05), ch=.05); k.box(SD, (.2, .1, .04), (0, 2.68, -.11), ch=.015); k.box(EY, (.17, .035, .02), (0, 2.695, -.135), ch=.006); k.box(RP, (.3, .06, .34), (0, 2.79, .05), ch=.025)
    for s in (1, -1): k.cyl(SD, .1, .14, (s * .36, 2.36, .08), 'x', 12, .02); k.box(RP, (.16, .1, .24), (s * .4, 2.47, .08), ch=.03); k.tube(SD, [(s * .38, 2.34, .06), (s * .44, 2.12, .0), (s * .2, 2.14, -.36)], .045, 7, fillet=.06); k.tube('M_steel_dark', [(s * .12, 2.12, .28), (s * .2, 1.95, .38), (s * .16, 1.75, .3)], .022, 6, fillet=.08)
    gunner = k.node('gunner', GP, body); k = K(); gy, gz = 2.16, -.12; k.box(SD, (.3, .16, .6), (0, gy, gz - .1), ch=.03)
    for s in (1, -1): k.lathe(ST, [(.018, -1.05), (.034, -1.05), (.034, -.86), (.024, -.84), (.024, -.38)], (s * .075, gy, gz), 'z', 10); k.cyl(SD, .042, .4, (s * .075, gy, gz - .55), 'z', 10, .008)
    k.box(RD, (.62, .42, .04), (0, gy + .1, gz - .36), ch=.015); k.box(SD, (.2, .2, .26), (.24, gy - .02, gz + .02), ch=.025); k.box(RP, (.05, .1, .2), (0, gy + .13, gz), ch=.012); gun = k.node('gun', (0, gy, gz), gunner); hp.empty('muzzle', (0, gy, gz - 1.1), parent=gun)
    if heavy:
        k = K(); ry, rz = 1.62, L - .8; k.cyl(SD, .3, .16, (0, 1.5, rz), 'y', 20, .02); k.box(SD, (.2, .3, .6), (0, 1.66, rz), ch=.03)
        with k.at((0, 2.0, rz), rot=(14, 0, 0)):
            k.box(RD, (1.5, .72, 1.35), (0, 0, 0), ch=.05); [k.box(RP, (1.56, .78, .1), (0, 0, z), ch=.02) for z in (-.5, .0, .5)]; k.decal('explosive', (.752, .0, .25), .13, normal=(1, 0, 0)); k.decal('explosive', (-.752, .0, .25), .13, normal=(-1, 0, 0))
            for i in range(5):
                for j in range(2): c = (-.56 + i * .28, .17 - j * .34, -.68); k.lathe(ST, [(.115, .0), (.125, -.05), (.1, -.06), (.095, 0)][::-1], c, 'z', 12); k.cyl(SD, .095, .01, (c[0], c[1], c[2] - .004), 'z', 12, 0); k.lathe(EY if (i + j) % 3 == 0 else SD, [(0, -.12), (.03, -.09), (.065, -.005)], c, 'z', 8)
            k.decal('scorch', (0, 0, .69), 1.0, normal=(0, 0, 1))
        rack = k.node('rack', (0, 1.6, rz), body); hp.empty('muzzle_r', (0, 2.2, rz - .85), parent=rack)
    done('turrets/raider_heavy.glb' if heavy else 'turrets/raider.glb', ao=20, distance=1.2)
which = [a for a in sys.argv[1:] if a in ('light', 'heavy')] or ['light', 'heavy']
for w in which: build(w == 'heavy')
