"""The three outriders: A cargo flatbed (orange), B gun truck (teal, armoured), C harpoon tender (yellow, stern winch).
Six-wheeled, 5.2 x 15 m, deck at 6.0 m, cab in front. Run: tools/blender/run.sh tools/blender/heavy/outriders.py [a] [b] [c] [draft]"""
import math, random, sys
import hp_lib as hp, hv, parts as pt
from hv import *
DRAFT = 'draft' in sys.argv; WHICH = [a for a in sys.argv[1:] if a in 'abc'] or ['a', 'b', 'c']
WHITE, GREY, DARK, ORANGE, YEL, SD, ST, GALV, ARM, TEAL = 'M_paint_white', 'M_paint_grey', 'M_paint_dark', 'M_paint_orange', 'M_paint_yellow', 'M_steel_dark', 'M_steel', 'M_galv', 'M_armor', 'M_paint_teal'
UP, FWD, OD = (0, 1, 0), (0, 0, -1), 6.0
SPEC = dict(a=dict(col=ORANGE, trim=DARK, axles=(-5.0, 1.5, 5.2), R=1.6, W=1.1, rim=WHITE, num='num_06', style=0),
            b=dict(col=TEAL, trim=ARM, axles=(-4.9, 0.9, 4.7), R=1.6, W=1.15, rim=ARM, num='num_07', style=1),
            c=dict(col=YEL, trim=DARK, axles=(-5.0, -1.3, 4.6), R=1.72, W=1.25, rim=DARK, num='unit', style=0))

def build(v):
    S = SPEC[v]; COL, TRIM, R, W = S['col'], S['trim'], S['R'], S['W']; hp.reset(ord(v)); k = Kit(ord(v)); q = random.Random(ord(v)); XW = 2.62
    COLL = {c['name']: c for c in next(c for c in hp.layout()['outriders'] if c['id'] == f'outrider_{v}')['colliders']}
    floor = lambda x=0, z=0, y=OD: k.at((x, y, z), normal=UP, up=FWD)
    def on_deck(n, x, z, h, up=FWD, **o): k.decal(n, (x, OD, z), h, normal=UP, up=up, **o)

    # ── running gear: ladder frame, axles, struts, mudguards
    def chassis():
        for s in (-1, 1): k.box(TRIM if v != 'b' else DARK, (.26, .8, 15.0), (s * 1.12, 4.82, 0), ch=.025); k.box(SD, (.4, .05, 14.6), (s * 1.12, 5.24, 0), ch=0); [k.cyl('M_dark', .15, .02, (s * 1.255, 4.82, z), 'x', 12, 0, hide='a' if s > 0 else 'b') for z in cuts(-6.6, 6.6, 1.65)]
        for z in cuts(-7.2, 7.2, 1.6): pt.ibeam(k, SD, (-2.5, 5.36, z), (2.5, 5.36, z), .14, .24, .02, caps=False)
        for z in (-6.2, -3.1, -.2, 3.1, 6.9): k.box(DARK, (2.0, .5, .24), (0, 4.75, z), ch=.02)
        for i, z in enumerate(S['axles']):
            k.lathe(SD, [(0, -.5), (.3, -.46), (.42, -.24, .5), (.42, .24, .5), (.3, .46), (0, .5)], (0, R, z), axis='z', n=18); k.cyl(SD, .2, 3.4, (0, R, z), 'x', 14, .01); [k.cyl(SD, .34, .2, (s * 1.62, R, z), 'x', 16, .02) for s in (-1, 1)]
            d = 1 if i == 0 else -1
            for s in (-1, 1):
                pt.bar(k, DARK, (s * 1.3, R - .1, z), (s * 1.1, 3.9, z + d * 1.65), .2, .26, .02); pt.bar(k, DARK, (s * 1.12, 4.5, z + d * 1.65), (s * 1.12, 3.7, z + d * 1.65), .3, .4, .02)          # trailing arms
                pt.piston(k, (s * 1.36, 5.0, z - d * .28), (s * 1.36, R + .1, z - d * .1), .15, .5, hose=False)
                P = [(s * 1.36 + .24 * math.cos(a), 0, z - d * .19 + .24 * math.sin(a)) for a in (TAU * j / 6 for j in range(6 * 4 + 1))]; y0, y1 = R + .55, 4.2; k.tube('M_paint_red' if v == 'a' else ST, [(p[0], lerp(y0, y1, j / 24), p[2]) for j, p in enumerate(P)], .05, 4)           # coil spring
            k.tube(ST, [(0, R + .05, z), (0, 3.6, z + d * 1.1)], .09, 8)
        with k.fine(): k.tube('M_rubber', [(.7, 4.35, -6), (.7, 4.3, -2), (.72, 4.25, 2), (.7, 4.35, 6.5)], .03, 5); k.tube('M_copper', [(-.7, 4.35, -6), (-.7, 4.3, 0), (-.7, 4.35, 6.5)], .02, 5)
        for z in S['axles']:                                                    # mudguards
            if v == 'b': continue
            for s in (-1, 1):
                Rg = R + .3; aa = [math.radians(a) for a in (14, 38, 64, 90, 116, 142, 166)]; w = W / 2 + .06; c = V((s * XW, R, z)); f = lambda a, x, r: c + V((x * s, r * math.sin(a), r * math.cos(a)))
                k.loft(COL, [[f(a, x, Rg + .03) for a in aa] for x in (-w, w)], closed=False, flipn=s > 0); k.loft(COL, [[f(a, x, Rg) for a in aa] for x in (-w, w)], closed=False, flipn=s < 0); k.loft(COL, [[f(a, w, r) for a in aa] for r in (Rg - .09, Rg + .03)], closed=False, flipn=s < 0, wear=lambda i, j: .8)
                for a in (aa[1], aa[5]): p = f(a, -w * .5, Rg); pt.bar(k, SD, p, (s * 1.25, 4.6, p.z * .7 + z * .3), .06, .06)
                k.box('M_rubber', (W, .7, .03), (c.x, R + .2, z + Rg * .99), ch=.005)

    # ── deck: tread plates, amber-lit kerbs, landing marks
    def deck():
        k.box(SD, (5.0, .42, 14.9), (0, 5.72, 0), ch=0); m = 'M_walkway' if v == 'c' else 'M_tread'
        for x0, x1, sd in ((-2.42, -.8, 1), (-.8, .8, 2), (.8, 2.42, 3)):
            with floor(): pt.wall(k, x0, x1, -7.42, 3.96, m, cols=9, rows=2.2, t=.05, z=-.05, thick=.004, gap=.012, rivet=.7, r=.015, rmat=SD, seed=sd + ord(v), grid=.9, g=.2, merge=0, jitter=.3, alt=lambda x, y: q.choices([m, SD, 'M_rust'], [92, 5, 3])[0])
        k.box(SD, (4.9, .04, 3.4), (0, 5.96, -5.7), ch=0)
        for s in (-1, 1):
            k.box(COL, (.15, .22, 11.5), (s * 2.525, 6.11, 1.75), ch=.02, hide='b'); k.hazard((s * 2.525, 6.22, 7.45), (s * 2.525, 6.22, -3.95), .12, UP); k.hazard((s * 2.3, OD, 7.45), (s * 2.3, OD, -3.95), .16, UP)
            k.box(DARK, (.12, .5, 15.0), (s * 2.55, 5.74, 0), ch=.02); [k.box(DARK, (.05, .44, .06), (s * 2.63, 5.74, z), ch=0) for z in cuts(-7.2, 7.2, 1.2)]
            with k.at((s * 2.615, 0, 0), normal=(s, 0, 0)):
                f = -s
                for z in (-3.2, -1.2, .8, 2.8, 4.8, 6.8): k.box(SD, (.36, .14, .04), (f * z, 6.1, 0), ch=.006, hide='k'); k.slab('M_glow_amber', .28, .07, .012, f * z, 6.1, .02, ch=.004); k.light((f * z, 6.1, .06), (0, .25, 1), 'amber', .9, 1.3)
                L = 1.9 if v != 'c' else 2.6; k.slab(COL, L, .42, .03, f * .1, 5.74, .02, ch=.008); k.decal(S['num'], (f * .1, 5.74, .05), .34 if v != 'c' else .3); k.decal('haulage', (f * 3.8, 5.74, .036), .15); k.decal('barcode', (f * -2.6, 5.74, .036), .14)
                for z, n in ((-1.9, 'leak_rust_1'), (2.2, 'leak_rust_2'), (5.8, 'leak_oil_1')): k.decal(n, (f * z, 5.62, .026), .42, .24)
            for z in (-.6, 3.8, 6.6):                                           # lashing rings
                with k.at((s * 2.45, 6.12, z), normal=(-s, 0, 0)): pt.shackle(k, .05, .012)
        k.box(COL, (5.2, .1, .1), (0, 5.95, 7.5), ch=.012); k.hazard((-2.4, OD, 7.32), (2.4, OD, 7.32), .16, UP)
        with k.at((0, 5.74, 7.5), normal=(0, 0, 1)):
            k.box(DARK, (5.1, .5, .12), (0, 0, 0), ch=.02)
            for x in (-2.2, 2.2): k.box(SD, (.5, .3, .08), (x, 0, .08), ch=.012); k.slab('M_glow_amber', .2, .2, .02, x - .1, 0, .12, ch=.006); k.slab('M_glow_amber', .14, .2, .02, x + .13, 0, .12, ch=.006); k.light((x, 0, .16), (0, 0, 1), 'amber', 1.1, 1.6)
        z0, z1 = (.6, 7.0) if v != 'b' else (.2, 7.0)                           # landing box
        for sx in (-1, 1):
            for z, d in ((z0, 1), (z1, -1)): k.paint((sx * 2.05, OD, z), (sx * 2.05, OD, z + d * 1.1), .16, 'yellow', UP); k.paint((sx * 2.12, OD, z), (sx * .95, OD, z), .16, 'yellow', UP)
        if v != 'c': on_deck('target_ring', 0, 3.8, 2.1)
        on_deck('arrow', -.4 if v == 'c' else 0, -.4 if v != 'c' else -2.6, .7, up=(-1, 0, 0)); on_deck('keep_clear', 0 if v != 'c' else 1.4, 6.55, .2)
        for n, x, z, h in (('scorch', -.8, -2.4, 1.6), ('oil_2', .9, 1.2, 1.2), ('salt_patch', .6, 5.2, 1.7), ('salt_patch', -1.4, -.6, 1.3), ('oil_1', -1.5, 4.1, .9)): on_deck(n, x, z, h, turn=q.randrange(4))

    # ── cab: 4.6 x 2.3 x 3.3 m, flat back, raked screen under a full-length roof
    def cab():
        y0, y1, zb, zf = OD, 8.3, -4.0, -7.3; belt = 7.05 if v != 'b' else 7.3; zt = -6.75; X = 2.3; yr = 8.2
        k.box(COL, (4.6, .1, 3.3), (0, 8.25, -5.65), ch=.03); k.box(SD, (4.3, .1, 3.0), (0, 8.16, -5.6), ch=0)
        with floor(0, -5.65, 8.3): k.slab(GREY, 1.0, .9, .02, -.9, -.4, 0, ch=.006); pt.hatch(k, .8, .8, SD, .03); [k.box(SD, (.05, 2.9, .012), (x, 0, 0), ch=0, hide='k') for x in (-1.6, 1.6)]
        k.box(SD, (4.4, .1, 3.2), (0, 6.03, -5.65), ch=0)
        with k.at((0, 0, zb), normal=(0, 0, 1)):                                 # back wall, flush: players bump into it
            W_ = (-.95, .75, 7.1, 7.85); pt.wall(k, -X, X, y0, yr, COL, cols=1.5, rows=1.3, t=.02, z=-.02, rivet=.3, r=.013, holes=[W_], ys=[y0, 6.5, 7.1, 7.85, yr], alt=lambda x, y: DARK if y < 6.5 else None, seed=5, g=.15, thick=.004)
            with k.at((-.1, 7.475, -.02)): pt.framed(k, DARK, 1.58, .63, .06, .035); k.slab('M_glass', 1.58, .63, .01, ch=0); [k.box(DARK, (.04, .63, .03), (x, 0, .01), ch=0, hide='k') for x in (-.4, .4)]
            k.decal(S['num'], (-1.55 if v != 'c' else 1.4, 7.5 if v != 'c' else 6.85, .012), .5 if v != 'c' else .2); k.hazard((-2.2, 6.1, .006), (2.2, 6.1, .006), .14, (0, 0, 1)); k.decal('lbl_robot', (1.35, 7.0, .012), .24); k.decal('leak_rust_1', (-1.6, 7.6, .012), .9, .45)
            with k.at((-1.55 if v == 'c' else 1.35, 6.3 if v == 'c' else 6.28, .0)): pt.louvre(k, .9, .3, 4, .08, fmat=DARK, fw=.04, t=.03, recess=.03)
            k.cyl('M_fabric', .11, 2.6, (-.1, 8.06, .1), 'x', 10, .02); [k.box(DARK, (.05, .26, .24), (x, 8.05, .1), ch=.006) for x in (-1.2, -.1, 1.0)]          # rolled tarpaulin under the roof edge
            with k.fine(): k.tube(GALV, [(-2.2, 6.0, .03), (-2.2, 7.9, .03), (-1.7, 8.15, .03)], .02, 6, fillet=.1); k.tube('M_rubber', [(-2.13, 6.0, .025), (-2.13, 7.7, .025), (-1.6, 7.95, .03)], .014, 5, fillet=.1); k.box(GREY, (.22, .3, .05), (1.22, 7.5, .02), ch=.012, hide='k'); k.decal('lbl_plain', (1.22, 7.52, .046), .1)
            with k.fine(): [k.tube(YEL, [(1.72, y, -.01), (1.72, y, .05), (2.12, y, .05), (2.12, y, -.01)], .014, 5) for y in (6.4, 6.75, 7.1, 7.45, 7.8)]
            for x in (-2.0, 2.0):
                with k.at((x, 8.08, .0)): pt.marker_lamp(k, .2, .08); k.light((0, 0, .06), (0, -.2, 1), 'amber', .8, 1.1, light=.8 if x > 0 else 0)
        for s in (-1, 1):                                                       # flanks
            with k.flip('x', s < 0):
                with k.at((X, 0, 0), normal=(1, 0, 0)):                          # local x = -z: 4.0 (back) .. 7.3 (front)
                    k.prism(COL, [(4.0, y0), (7.3, y0), (7.3, belt), (4.0, belt)], -.06, .0, .012, ring=.2); k.prism(COL, [(4.0, belt), (4.75, belt), (4.75, yr), (4.0, yr)], -.06, 0, .012, ring=.15); k.box(COL, (.14, yr - belt, .1), (6.28, (belt + yr) / 2, -.05), ch=.012); k.quad('M_glass', (4.75, belt, -.07), (6.28, belt, -.07), (6.28, yr, -.07), (4.75, yr, -.07)); k.quad('M_glass', (6.28, belt, -.07), (7.26, belt, -.07), (6.75, yr, -.07), (6.28, yr, -.07)); pt.bar(k, COL, (7.27, belt, -.05), (6.74, yr + .02, -.05), .1, .1, .015, up=(0, 0, 1))
                    k.prism(COL, [(4.82, y0 + .06), (6.2, y0 + .06), (6.2, belt - .02), (4.82, belt - .02)], 0, .022, .01, ring=.12); k.tube(SD, [(5.0, belt - .22, .02), (5.0, belt - .22, .06), (5.28, belt - .22, .06), (5.28, belt - .22, .02)], .014, 5); k.decal('haulage' if v != 'b' else 'meridian', (5.5, y0 + .5, .024), .11 if v != 'b' else .18)
                    [k.box(SD, (.06, .1, .03), (4.8, y, .01), ch=.004) for y in (6.2, belt - .15)]; k.tube(YEL, [(6.42, 6.15, 0), (6.42, 6.15, .08), (6.42, 7.0, .08), (6.42, 7.0, 0)], .016, 6, fillet=.04)
                    k.decal('leak_rust_2', (4.4, 7.4, .004), .9, .4); v != 'c' and k.decal(S['num'], (4.42, 6.72, .004), .4, .7)
                    for y, d in ((5.35, .28), (4.85, .4), (4.35, .46)): k.box('M_walkway', (.9, .04, .3), (5.5, y, d - .1), ch=.006); [k.box(SD, (.04, .56, .04), (5.5 + a, y + .26, d), ch=0) for a in (-.42, .42)]       # steps
                    k.tube(SD, [(7.1, 7.9, 0), (7.45, 7.9, .5), (7.45, 6.95, .52), (7.1, 6.9, 0)], .022, 6, fillet=.08); k.box(DARK, (.06, .62, .3), (7.47, 7.42, .56), ch=.02); k.quad('M_glass', (7.435, 7.14, .43), (7.435, 7.14, .69), (7.435, 7.7, .69), (7.435, 7.7, .43))
        # windscreen: split, raked, with a visor formed by the roof plate
        a0, a1 = V((X - .03, belt, zf + .02)), V((X - .03, yr, zt)); mir = lambda p: V((-p.x, p.y, p.z)); wide = 2 if v != 'c' else 3
        if v == 'b':                                                            # armoured shutter with vision slits
            pt.plated(k, ARM, (a0, mir(a0), mir(a1), a1), 3, 1, t=.05, rivet=.22, r=.022, seed=2, back=SD); up = (a1 - a0).normalized(); n = up.cross(V((1, 0, 0))); n = n if n.z < 0 else -n
            for x in (-1.45, 0, 1.45):
                with k.at((x, (belt + yr) / 2 + .05, (zf + zt) / 2) , normal=n, up=up): k.box(DARK, (1.05, .3, .12), (0, 0, .06), ch=.03, hide='k'); k.box('M_glass', (.88, .13, .02), (0, 0, .125), ch=0, hide='k')
        else:
            k.quad('M_glass', a0, mir(a0), mir(a1), a1)
            for i in range(wide + 1): x = lerp(-X + .06, X - .06, i / wide); pt.bar(k, COL, (x, belt, zf + .02), (x, yr, zt), .12, .1, .015, up=(0, 0, 1))
            pt.bar(k, DARK, (-X, belt, zf + .01), (X, belt, zf + .01), .12, .14, .015)
            for x in (-1.2, 1.0): k.tube('M_rubber', [(x, belt + .06, zf - .05), (x + .5, belt + .62, zf + .22)], .014, 4)
        k.box(COL, (4.6, .1, .62), (0, 8.23, zf + .28), ch=.03); [pt.gusset(k, DARK, (x, 8.18, zt - .05), (x, 8.18, zf + .08), (x, 7.9, zt - .12), .03) for x in (-2.2, 2.2)]
        pt.plated(k, COL, ((X, y0, zf), (-X, y0, zf), (-X, belt, zf), (X, belt, zf)), 3, 1, rivet=.28, seed=9); k.decal('meridian', (0, y0 + .56, zf - .036), .42, normal=FWD)
        for x in (-1.5, -.75, 0, .75, 1.5) if v != 'b' else (-1.8, 1.8):          # roof lamps, kept low and at the front lip
            with k.at((x, 8.47, -7.18), normal=(x * .05, -.1, -1)): pt.flood(k, .14, .16, visor=False); k.box(SD, (.05, .14, .05), (0, -.14, -.08), ch=0); k.light((0, 0, .05), (0, 0, 1), 'white', 1.2, 2.4)
        # chin: grille, headlamps, crash bar, winch
        for s in (-1, 1): k.box(DARK, (.3, 2.0, .7), (s * 1.95, 4.95, -7.4), ch=.05); pt.plated(k, COL, ((s * 2.3, 4.1, -7.1), (s * 2.3, 4.1, -7.75), (s * 2.3, 5.45, -7.75), (s * 2.3, 5.45, -7.1)) if s > 0 else ((-2.3, 4.1, -7.75), (-2.3, 4.1, -7.1), (-2.3, 5.45, -7.1), (-2.3, 5.45, -7.75)), 1, 1, rivet=.3, back=None)
        with k.at((0, 4.78, -7.76), normal=FWD):
            k.box(DARK, (4.6, 1.5, .5), (0, 0, -.26), ch=.05); pt.louvre(k, 2.3, 1.1, 7, .3, fmat=COL, fw=.12, t=.12, recess=.05, back='M_dark'); [k.box(COL, (.08, 1.1, .1), (x, 0, .06), ch=.012, hide='k') for x in (-.4, .4)]
            for s in (-1, 1):
                k.slab(COL, 1.0, 1.3, .04, s * 1.76, 0, 0, ch=.015, ring=.15)
                for y, r in ((.24, .24), (-.3, .18)): k.cyl(DARK, r + .07, .12, (s * 1.76, y, .08), 'z', 18, .02, hide='a'); k.lathe(GALV, [(r + .03, .14), (r + .03, .18, 1), (r - .02, .18, 1), (r - .04, .12)], (s * 1.76, y, 0), axis='z', n=18); k.lathe('M_glow_white', [(r - .02, .13), (r * .5, .17), (0, .18)], (s * 1.76, y, 0), axis='z', n=14); k.light((s * 1.76, y, .22), (0, 0, 1), 'white', 1.8, 3.6)
        bz = -8.35; k.box(DARK, (5.0, .62, .5), (0, 3.75, bz + .1), ch=.06); k.hazard((2.4, 3.75, bz - .155), (-2.4, 3.75, bz - .155), .42, FWD); [k.box(DARK, (.3, .4, .9), (s * 1.12, 3.95, -7.8), ch=.03) for s in (-1, 1)]
        for s in (-1, 1): k.tube(COL if v == 'a' else SD, [(s * 2.2, 4.0, bz), (s * 2.2, 5.6, bz - .05), (s * 1.3, 5.75, bz - .1), (0, 5.75, bz - .1)], .07, 8, fillet=.25); k.tube(COL if v == 'a' else SD, [(s * 2.2, 4.85, bz - .02), (0, 4.85, bz - .08)], .05, 7); k.tube(COL if v == 'a' else SD, [(s * .75, 4.0, bz), (s * .75, 5.74, bz - .1)], .06, 7); k.tube(ST, [(s * 1.7 - .1, 3.7, bz - .15), (s * 1.7 - .1, 3.6, bz - .4), (s * 1.7 + .1, 3.6, bz - .4), (s * 1.7 + .1, 3.7, bz - .15)], .045, 7, fillet=.08)
        k.cyl(ST, .13, .7, (0, 4.2, bz + .02), 'x', 14, .01); [k.cyl(DARK, .2, .05, (x, 4.2, bz + .02), 'x', 16, .01) for x in (-.37, .37)]; k.box(COL, (.3, .36, .36), (.62, 4.2, bz + .02), ch=.03); k.box(DARK, (.34, .14, .1), (0, 4.0, bz - .2), ch=.02)
        k.box(SD, (2.8, 1.5, 3.0), (0, 4.0, -5.7), ch=.1); k.lathe(SD, [(0, -.6), (.5, -.5), (.55, .3), (.3, .7), (.16, 1.6)], (0, 3.6, -4.2), axis='z', n=14)              # engine and gearbox

    # ── things that make each one what it is
    def crate(x, z):
        """1.2 m equipment crate strapped to the deck."""
        with k.at((x, OD, z)):
            k.box(GREY if v != 'b' else DARK, (1.14, 1.14, 1.14), (0, .6, 0), ch=.012, hide='b')
            for a in (-1, 1):
                for b in (-1, 1): k.box(COL if v != 'a' else WHITE, (.1, 1.2, .1), (a * .55, .6, b * .55), ch=.012, hide='b'); k.box(COL if v != 'a' else WHITE, (1.0, .1, .1), (0, .6 + a * .55, b * .55), ch=.012); k.box(COL if v != 'a' else WHITE, (.1, .1, 1.0), (b * .55, .6 + a * .55, 0), ch=.012)
            for n, r in (((0, 0, 1), 0), ((0, 0, -1), 1), ((1, 0, 0), 2), ((-1, 0, 0), 3)):
                with k.at((n[0] * .57, .6, n[2] * .57), normal=n): k.decal(['explosive', 'barcode', 'hazmat', 'lbl_plain'][(r + ord(v)) % 4], (0, .12, .002), .22); [k.box(SD, (.86, .03, .012), (0, y, 0), ch=0, hide='k') for y in (-.3, .3)]
            [k.box('M_fabric', (.07, .012, 1.22), (a, 1.2, 0), ch=0) for a in (-.25, .25)]; [k.box('M_fabric', (.07, 1.2, .012), (a, .6, b * .606), ch=0) for a in (-.25, .25) for b in (-1, 1)]; k.box(SD, (.1, .06, .03), (-.25, .8, .62), ch=.006)
    def cover(c, art):
        """Low armoured barrier, 1.1 m high."""
        (x, _, z), (w, h, d) = c['c'], c['s']
        with k.at((x, OD, z)):
            k.box(SD, (w - .1, h - .08, d * .5), (0, h / 2, 0), ch=.01, hide='b'); k.box(DARK, (w, .1, d), (0, h - .05, 0), ch=.025); [k.box(DARK, (.06, h - .1, d * .78), (s * (w / 2 - .03), (h - .1) / 2, 0), ch=.015, hide='tb') for s in (-1, 1)]
            for s in (-1, 1):
                with k.at((0, 0, s * d * .25), normal=(0, 0, s)):
                    t = d * .25; k.prism(ARM if v == 'b' else GREY, [(-w / 2 + .1, .02), (w / 2 - .1, .02), (w / 2, .12), (w / 2, h - .2), (w / 2 - .14, h - .02), (-w / 2 + .14, h - .02), (-w / 2, h - .2), (-w / 2, .12)], 0, t - .025, ch=.03, ring=.14)
                    for j in (-1, 1): k.slab(COL if j * s > 0 else (ARM if v != 'b' else GREY), w * .42, h * .5, .025, j * w * .235, h * .52, t - .025, ch=.01, ring=.1); k.bolts(ST, [(j * w * .235 + a * (w * .21 - .06), h * .52 + b * (h * .25 - .06), t) for a in (-1, 1) for b in (-1, 1)], .02, .016, washer=False)
                    k.hazard((-w / 2 + .14, h * .14, t - .024), (w / 2 - .14, h * .14, t - .024), .11, (0, 0, 1)); k.decal(art, (-w * .235, h * .55, t + .001), fit(art, w * .36, .3)); k.decal('scorch', (q.uniform(-.4, .4), .6, t + .002), .6)
            with k.at((0, 0, 0), normal=UP, up=FWD): k.slab(SD, w + .06, d + .06, .02, ch=.005); k.bolts(ST, [(a, s * (d / 2 + .005), .02) for a in cuts(-w / 2 + .1, w / 2 - .1, .5) for s in (-1, 1)], .016, .014, washer=False)
    def tanks():
        """Fuel, air and tool boxes slung between the axles."""
        z = (S['axles'][0] + S['axles'][1]) / 2 if v != 'c' else (S['axles'][1] + S['axles'][2]) / 2
        for s in (-1, 1):
            with k.at((s * 2.05, 3.75, z)):
                if s > 0 or v == 'b': k.lathe(GALV if v != 'b' else DARK, [(0, -.95), (.4, -.93, .5), (.56, -.84, .6), (.58, -.76), (.58, .76), (.56, .84, .6), (.4, .93, .5), (0, .95)], axis='z', n=20); [k.lathe(SD, [(.583, a - .05), (.61, a - .04, 1), (.61, a + .04, 1), (.583, a + .05)], axis='z', n=20) for a in (-.5, .5)]; k.decal('fuel', (s * .584, .05, 0), .26, normal=(s, 0, 0)); k.cyl(SD, .09, .1, (s * .2, .58, .1), 'y', 10, .01)
                else: k.box(COL, (1.0, .9, 1.7), (0, -.05, 0), ch=.03); k.decal('service', (s * .505, .22, 0), .09, normal=(s, 0, 0)); [k.box(SD, (.03, .06, .2), (s * .51, -.05, a), ch=.006) for a in (-.4, .4)]; k.lathe(YEL, [(0, -.6), (.16, -.56, .5), (.2, -.48), (.2, .48), (.16, .56, .5), (0, .6)], (0, -.72, 0), axis='z', n=14)
                [pt.bar(k, SD, (-s * .2, .2, a), (-s * .85, 1.1, a), .08, .1) for a in (-.6, .6)]
    def exhaust(x, z, h, r=.13):
        """Stack beside the cab with a perforated shield and a rain flap."""
        y0, y1 = 4.6, 8.3 + h
        with k.at((x, 0, z)):
            k.tube('M_rust', [(-.9 * (1 if x > 0 else -1), y0, 0), (0, y0, 0), (0, y1 - .25, 0), (0, y1, .16)], r * .8, 10, fillet=.2); k.cyl(GALV, r * 1.25, 1.7, (0, 7.6, 0), 'y', 14, .012, hide='ab'); [k.lathe(SD, [(r * 1.26, y - .03), (r * 1.36, y - .02, 1), (r * 1.36, y + .02, 1), (r * 1.26, y + .03)], n=14) for y in (6.8, 7.6, 8.4)]; k.emit('smoke', (0, y1 + .05, .2), 'r' if x > 0 else 'l', scale=.45)
    chassis(); deck(); cab(); tanks()
    if v == 'a':
        crate(1.5, -3.2); cover(COLL['ob_cover'], 'max_load'); [exhaust(s * 2.5, -4.35, 1.4) for s in (-1, 1)]
        c = COLL['ob_tank']['c']                                                # tank in a lifting frame, 1.6 x 1.3 x 2.4
        with k.at((c[0], OD, c[2])):
            k.lathe(WHITE, [(0, -1.12), (.38, -1.08, .4), (.57, -.98, .5), (.62, -.86), (.62, .86), (.57, .98, .5), (.38, 1.08, .4), (0, 1.12)], (0, .64, 0), axis='z', n=24); [k.lathe(SD, [(.623, a - .04), (.65, a - .03, 1), (.65, a + .03, 1), (.623, a + .04)], (0, .64, 0), axis='z', n=24) for a in (-.55, .55)]
            for a in (-1, 1):
                for b in (-1, 1): k.box(ORANGE, (.1, 1.3, .1), (a * .75, .65, b * 1.15), ch=.012, hide='b')
                for y in (.05, 1.25): k.box(ORANGE, (.1, .1, 2.2), (a * .75, y, 0), ch=.012); k.box(ORANGE, (1.4, .1, .1), (0, y, a * 1.15), ch=.012)
                with k.at((a * .755, .37, 0), normal=(a, 0, 0)): pt.panel(k, DARK, 2.16, .54, .03, pitch=.36, r=.014); k.decal('max_load', (-.4, .06, .032), .1); k.hazard((-1.0, -.17, .032), (1.0, -.17, .032), .12, (0, 0, 1))
                with k.at((0, .37, a * 1.155), normal=(0, 0, a)): pt.panel(k, DARK, 1.36, .54, .03, pitch=.34, r=.014)
                pt.bar(k, ORANGE, (a * .75, .62, -1.1), (a * .75, 1.22, -.55), .05, .05); pt.bar(k, ORANGE, (a * .75, .62, 1.1), (a * .75, 1.22, .55), .05, .05)
            k.decal('hazmat', (-.61, .92, .1), .3, normal=(-1, .4, 0)); k.decal('fuel', (.61, .92, .1), .22, normal=(1, .4, 0)); k.box(SD, (.3, .05, .3), (0, 1.25, 0), ch=.008); k.cyl('M_paint_red', .09, .06, (0, 1.27, 0), 'y', 12, .01)
            with k.at((-.2, .9, 1.08), normal=(0, 0, 1)): pt.valve(k, .1, 'M_paint_red', .06)
        for s in (-1, 1): k.box(ORANGE, (.08, 1.3, .1), (s * 2.2, 8.95, -4.08), ch=.012, hide='b');
        for y in (8.7, 9.1, 9.55): k.box(ORANGE, (4.5, .07, .06), (0, y, -4.08), ch=.01)                           # headache rack
        [k.box(SD, (.025, .86, .02), (x, 9.12, -4.08), ch=0) for x in cuts(-2.1, 2.1, .3)]
        with k.at((-1.0, 9.62, -4.08)): pt.beacon(k, .08, .16); k.light((0, .12, 0), None, 'amber', 1.4, 2.4, 0, kind='beacon')
        k.cyl('M_rubber', .8, .42, (0, 3.5, 7.0), 'y', 22, .06); k.cyl(WHITE, .42, .44, (0, 3.5, 7.0), 'y', 18, .02); k.box(SD, (.2, 1.2, .2), (0, 4.2, 7.0), ch=0)        # spare wheel
    if v == 'b':
        crate(-1.5, -3.2); cover(COLL['ob_cover'], 'keep_clear'); cover(COLL['ob_cover2'], 'num_07'); exhaust(-2.52, -4.3, .9, .17)
        for s in (-1, 1):
            with k.flip('x', s < 0):
                zs = [-7.2, -3.0, -.95, 2.8, 6.9]                                # armour skirts over the wheels
                for i, (a, b) in enumerate(zip(zs, zs[1:])):
                    with k.at((3.34, 0, 0), normal=(1, 0, 0)): lo = 2.5 if i in (0, 2, 3) else 3.0; p = [(-b + .05, lo + .35), (-b + .4, lo), (-a - .4, lo), (-a - .05, lo + .35), (-a - .05, 5.3), (-b + .05, 5.3)]; k.prism(ARM if i % 2 else TEAL, p, -.07, 0, .025, back=True, ring=.2); k.bolts(ST, [(-b + .25 + (b - a - .5) * t, y, 0) for t in (0, .33, .66, 1) for y in (5.12,)], .035, .03, washer=False); k.decal('leak_rust_1', (-(a + b) / 2 + .6, 4.4, .004), 1.3, .6); i == 2 and k.decal('num_07', (-(a + b) / 2, 4.2, .004), 1.0); i == 0 and k.hazard((-b + .5, 2.75, .004), (-a - .5, 2.75, .004), .3, (0, 0, 1))
                    [pt.bar(k, DARK, (2.5, 5.3, z), (3.3, 5.0, z), .12, .16, .01) for z in (a + .5, b - .5)]
                with k.at((3.0, 6.75, -5.3)):                                    # gun pods beside the cab
                    k.prism(ARM, [(-.34, -.5), (.34, -.5), (.42, -.3), (.42, .2), (.2, .45), (-.34, .45)], -1.0, .9, .03, back=True, back_ch=True); k.box(DARK, (.5, .2, 1.2), (-.4, -.2, 0), ch=.02)
                    for x, y in ((-.1, .12), (.16, -.12)): k.cyl('M_gun_metal', .075, 1.0, (x, y, -1.4), 'z', 12, .008); k.cyl('M_gun_metal', .05, 1.1, (x, y, -2.2), 'z', 10, .006); k.cyl('M_gun_metal', .07, .2, (x, y, -2.75), 'z', 10, .01); [k.cyl('M_gun_metal', .085, .03, (x, y, -1.1 - .16 * i), 'z', 12, 0) for i in range(5)]
                    k.box(GREY, (.6, .5, .7), (.02, -.1, 1.2), ch=.03); k.tube(SD, [(.1, .1, .9), (.1, .3, .7), (.1, .2, .4)], .06, 6, fillet=.1); k.decal('explosive', (.43, -.05, -.3), .16, normal=(1, 0, 0))
        k.loft(ARM, [[V((x * s, y, z)) for x, y, z in ((3.1, 3.0, -8.4), (3.1, 4.6, -8.3))] for s in (1,)] + [[V((0, 2.8, -9.9)), V((0, 4.7, -9.3))]] + [[V((-3.1, 3.0, -8.4)), V((-3.1, 4.6, -8.3))]], closed=False, flipn=False); k.loft(DARK, [[V((3.1, 3.0, -8.25)), V((3.1, 4.6, -8.15))], [V((0, 2.8, -9.7)), V((0, 4.7, -9.1))], [V((-3.1, 3.0, -8.25)), V((-3.1, 4.6, -8.15))]], closed=False, flipn=True)       # ram
        for s in (-1, 1): pt.bar(k, YEL, (s * 3.1, 4.62, -8.25), (0, 4.75, -9.25), .14, .14, .02); pt.bar(k, SD, (s * 3.1, 2.98, -8.35), (0, 2.76, -9.85), .16, .2, .02); [pt.bar(k, DARK, (s * x, 3.8, -8.0), (s * x, 3.8, -8.4 - (3.1 - x) * .45), .16, .5) for x in (1.0, 2.2)]; k.dquad('hazard', [(s * 3.0, 3.2, -8.47), (s * .15, 3.05, -9.8), (s * .15, 3.75, -9.62), (s * 3.0, 3.85, -8.42)][:: 1 if s > 0 else -1] if s > 0 else [(-.15, 3.05, -9.8), (-3.0, 3.2, -8.47), (-3.0, 3.85, -8.42), (-.15, 3.75, -9.62)], u=(0, .22))
        [k.box(ARM, (.3, .25, .06), (x, 8.4, -4.06), ch=.01) for x in (-1.8, 1.8)]
        with k.at((0, 8.3, -4.25)): pt.beacon(k, .08, .16); k.light((0, .12, 0), None, 'amber', 1.4, 2.4, 0, kind='beacon')
    if v == 'c':
        crate(1.5, -3.2); cover(COLL['ob_shield'], 'lbl_pinch'); exhaust(2.52, -4.3, 1.2, .16)
        with k.at((0, OD, 2.6)):                                                # turntable pedestal, r 0.85, top at y 6.9
            k.lathe(DARK, [(.88, 0), (.88, .05, 1), (.85, .07, 1), (.81, .1), (.78, .55), (.8, .62, .4), (.85, .66, 1), (.85, .76)], n=32); P, F = [], []; n = 44
            for i in range(n):
                a, h = TAU * i / n, TAU / n; o = len(P)
                for y in (.66, .8): P += [(r * math.cos(a + e * h), y, r * math.sin(a + e * h)) for r, e in ((.79, -.34), (.865, -.16), (.865, .16), (.79, .34))]
                F += [[o + 1, o, o + 4, o + 5], [o + 2, o + 1, o + 5, o + 6], [o + 3, o + 2, o + 6, o + 7], [o + 7, o + 6, o + 5, o + 4]]
            k.add(ST, P, F, [.2, 1, .2, .6] * n); k.lathe(YEL, [(.8, .8), (.8, .88, 1), (.77, .9, 1), (.6, .9, 1), (.6, .885)], n=32); k.lathe(SD, [(.6, .885), (0, .885)], n=24)
            with floor(0, 0, .9): k.bolts(ST, [(.685 * math.cos(a), .685 * math.sin(a), 0) for a in (TAU * i / 12 for i in range(12))], .024, .02, washer=False)
            for i in range(6): a = TAU * i / 6 + .3; pt.gusset(k, DARK, (.77 * math.cos(a), .06, .77 * math.sin(a)), (.89 * math.cos(a), .06, .89 * math.sin(a)), (.77 * math.cos(a), .5, .77 * math.sin(a)), .05)
            for i in range(16): a, b = TAU * i / 16, TAU * (i + 1) / 16; k.dquad('hazard', [(r * math.cos(t), .006, r * math.sin(t)) for r, t in ((.96, b), (.96, a), (1.16, a), (1.16, b))], u=((i % 5) / 5 * .5, (i % 5 + 1) / 5 * .5))
        for x in (-.1, .1): k.box(DARK, (.05, .035, 3.9), (x, OD + .015, 5.45), ch=.006, hide='b')           # cable guide in the deck
        k.tube(SD, [(0, OD + .025, 3.5), (0, OD + .025, 7.5), (0, 6.35, 7.95)], .03, 6); [k.cyl(ST, .04, .16, (0, OD - .015, z), 'x', 8, 0) for z in (4.2, 5.4, 6.6)]
        zc, yc = 9.05, 5.05                                                     # stern winch: cheeks, brake, motor, level-wind, A-frame
        for s in (-1, 1):
            k.box(DARK, (.3, .5, 2.6), (s * 1.12, 4.8, 8.6), ch=.03)
            with k.at((s * 1.46, 0, 0), normal=(s, 0, 0)): f = -s; k.prism(YEL, [(f * (zc - 1.0), 4.4), (f * (zc + .8), 4.4), (f * (zc + .55), yc + .35), (f * (zc + .2), yc + .72), (f * (zc - .2), yc + .72), (f * (zc - .6), yc + .3)], -.08, .08, .02, back=True, back_ch=True, ring=.1); k.cyl(SD, .34, .16, (f * zc, yc, .12), 'z', 20, .02); k.bolts(ST, [(f * zc + .27 * math.cos(a), yc + .27 * math.sin(a), .2) for a in (TAU * i / 8 for i in range(8))], .026, .02, washer=False); k.hazard((min(f * (zc - .7), f * (zc + .65)), 4.55, .082), (max(f * (zc - .7), f * (zc + .65)), 4.55, .082), .2, (0, 0, 1))
            pt.bar(k, YEL, (s * 1.46, yc + .3, zc + .55), (s * .5, 8.0, zc - .1), .16, .2, .02); pt.bar(k, YEL, (s * 1.46, yc + .5, zc - .3), (s * .5, 8.0, zc - .2), .1, .12, .015)      # A-frame
            with k.flip('x', s < 0):                                            # folded stabilisers
                k.box(YEL, (.5, .6, .7), (2.3, 4.6, 1.75), ch=.04); pt.bar(k, YEL, (2.6, 4.5, 1.75), (3.15, 2.6, 1.75), .3, .34, .03); pt.piston(k, (2.6, 4.9, 1.5), (3.1, 3.3, 1.5), .09, .5, hose=False); k.cyl(DARK, .42, .1, (3.2, 2.35, 1.75), 'y', 18, .02); k.cyl(DARK, .14, .3, (3.18, 2.5, 1.75), 'y', 12, .02)
        k.box(DARK, (1.3, .24, .3), (0, 8.0, zc - .15), ch=.03); k.cyl(ST, .3, .14, (0, 7.85, zc - .15), 'x', 20, .02); [k.box(DARK, (.04, .5, .5), (x, 7.85, zc - .15), ch=.01) for x in (-.13, .13)]
        k.tube(SD, [(0, yc + .92, zc - .25), (.0, 7.8, zc - .46)], .03, 6); k.tube(SD, [(0, 7.8, zc - .46)] + [(0, 7.85 + .31 * math.sin(math.radians(a)), zc - .15 - .31 * math.cos(math.radians(a))) for a in (0, 45, 90, 135)], .03, 6)
        with k.at((1.62, yc, zc), normal=(1, 0, 0)): k.cyl(ORANGE, .4, .5, (0, 0, .42), 'z', 20, .05); k.cyl(SD, .3, .16, (0, 0, .72), 'z', 16, .02); k.box(GREY, (.5, .3, .4), (.1, .5, .4), ch=.03)
        with k.at((0, 8.13, zc - .15)): pt.beacon(k, .1, .2); k.light((0, .16, 0), None, 'amber', 1.6, 2.6, 0, kind='beacon')
        for s in (-1, 1):
            with k.at((s * .8, 7.4, zc - .25), normal=(-s * .2, -.6, -1)): pt.flood(k, .16, .16); k.light((0, 0, .05), (0, 0, 1), 'white', 1.2, 2.2, light=.8)
    print(f'[outrider_{v}] body', k.tris()); zr = S['axles'][2]; [k.emit('dust', (s * XW, .25, zr + 1.2), 'r' if s > 0 else 'l', scale=1.0, dir=[s * .1, .28, 1]) for s in (-1, 1)]; [k.emit('dust', (s * XW, .25, S['axles'][0] + 1.2), 'fr' if s > 0 else 'fl', scale=.6, dir=[s * .2, .22, 1]) for s in (-1, 1)]
    root = k.node(f'outrider_{v}'); n = 0
    for i, (x, h) in enumerate(((-2.12, 3.0), (2.12, 2.2))): w = Kit(); pt.whip(w, h, .012, lean=(.05, .3)); w.node(f'SWING_whip_{i + 1}', parent=root, extras={'length': .4, 'limit': .35, 'gain': 1.6}, xf=Matrix.Translation((x, 8.3, -4.2)))
    w = Kit(); w.tube(SD, [(0, 0, 0), (0, -.58, 0)], .016, 5); w.tube('M_paint_red', [(0, -.54, 0), (.09, -.66, 0), (0, -.78, 0), (-.08, -.7, 0)], .028, 6, fillet=.05); w.node('SWING_hook', parent=root, extras={'length': .6, 'limit': .5}, xf=Matrix.Translation((0, 3.98, -8.63)))        # winch hook under the bumper
    for z in S['axles']:
        for s in (-1, 1):
            n += 1; w = Kit(n)
            with w.flip('x', s < 0): pt.wheel(w, R, W, rim=S['rim'], lugs=16, bolts=8, seg=30, style=S['style'], hub=COL if v != 'b' else DARK)
            w.node(f'WHEEL_{n}', parent=root, extras={'radius': R}, xf=Matrix.Translation((s * XW, R, z)) @ Matrix.Rotation(n * .7, 4, 'X'))
    if v == 'c':
        d = Kit(3); r = .74; d.cyl(SD, .5, 2.6, (0, 0, 0), 'x', 24, 0, hide='ab')
        for s in (-1, 1): d.lathe(YEL, [(.45, s * 1.26 - .04), (1.0, s * 1.26 - .04, .3), (1.0, s * 1.26 + .04, 1), (.45, s * 1.26 + .04, .3)], axis='x', n=24); [d.box(DARK, (.03, .5, .1), (s * 1.31, .68 * math.cos(a), .68 * math.sin(a)), ch=.006, rot=(math.degrees(a), 0, 0)) for a in (TAU * i / 6 for i in range(6))]
        turns = 17; prof = []
        for i in range(turns): x = lerp(-1.18, 1.18, i / turns); e = 2.36 / turns; prof += [(r + .0, x), (r + .035, x + e * .5)]
        d.lathe(SD, prof + [(r, 1.18)], axis='x', n=20)
        d.node('DRUM_1', parent=hp.empty('JOINT_drum', at=(0, yc, zc), parent=root), extras={'radius': .78}, xf=Matrix.Translation((0, yc, zc)))      # the JOINT_ parent keeps the runtime from merging it
    hv.finish(f'convoy/outrider_{v}.glb', ao=6 if DRAFT else 32, distance=2.5, ground=0)
for v in WHICH: build(v)
