"""The prime mover: engine house, stacks, bridge tower and the salt plough. The convoy's face.
Run: tools/blender/run.sh tools/blender/heavy/engine.py [draft]"""
import math, random, sys
import hp_lib as hp, hv, parts as pt
from hv import *
DRAFT = 'draft' in sys.argv
WHITE, GREY, DARK, ORANGE, YEL, SD, ST, GALV, LAG = 'M_paint_white', 'M_paint_grey', 'M_paint_dark', 'M_paint_orange', 'M_paint_yellow', 'M_steel_dark', 'M_steel', 'M_galv', 'M_lagging'
D, X, YW, YR, XR = 7.0, 6.2, 13.6, 15.5, 4.9            # deck, wall plane, top of the wall, roof, half width of the flat roof
FR = [20, 15.2, 10.4, 5.6, .8, -4, -8.8, -13.6, -18]    # frames along the house (z)
UP, FWD = (0, 1, 0), (0, 0, -1)
hp.reset(5); k = Kit(5)
def lamp(p, d, r=.24, inten=1.0, size=2.2, square=False, yoke=True, loc=True, light=0):
    """Floodlight at p shining along d."""
    with k.at(p, normal=d):
        pt.flood(k, r, square=square); yoke and pt.lamp_yoke(k, r)
        if loc: k.light((0, 0, .06), (0, 0, 1), 'white', inten, size, light=light)

# ── deck, balcony and side walkways
def deck():
    q = random.Random(3); zs = cuts(20, 28, 2.0, .12, q); k.box(SD, (14, .5, 56), (0, D - .32, 0), ch=0)
    for a, b in zip(zs, zs[1:]):
        xs = cuts(-7, 7, 2.4, .2, q)
        for c, d in zip(xs, xs[1:]):
            with k.at(((c + d) / 2, D - .05, (a + b) / 2), normal=UP, up=FWD): k.slab('M_tread', d - c - .012, b - a - .012, .05, ch=.008, grid=1.0, g=q.uniform(0, .15)); k.bolts(SD, [(x, y, .05) for x in (-(d - c) / 2 + .08, (d - c) / 2 - .08) for y in (-(b - a) / 2 + .08, (b - a) / 2 - .08)], .02, .01, washer=False)
    for s in (-1, 1):
        with k.flip('x', s < 0):
            pt.deck_grate(k, 6.2, 7.0, -28, 20, D, frame_mat=SD, panel=1.6, support=False); pt.channel(k, DARK, (7.0, D - .32, 28), (7.0, D - .32, -28), .1, .62, .03, side=-1)
            for z in cuts(27.4, -27.4, 1.6): k.box(DARK, (.05, .5, .05), (7.03, D - .32, z), ch=0)
            with k.fine(): k.tube(GALV, [(7.09, D - .2, 27), (7.09, D - .2, -27)], .035, 6); k.tube('M_rubber', [(7.08, D - .42, 27), (7.08, D - .42, -27)], .025, 5)
            for z in (24, 12, 0, -12, -24):
                with k.at((7.06, D - .32, z), normal=(1, 0, 0)): pt.marker_lamp(k, .3, .1); k.light((0, 0, .06), (0, 0, 1), 'amber', .5, .9)
            k.hazard((7.055, D - .06, 27.9), (7.055, D - .06, 20), .1, (1, 0, 0)); pt.railing(k, (6.88, D, 28), (6.88, D, 20)); pt.railing(k, (6.9, D, 19.2), (6.9, D, -18), post=2.0)
    k.hazard((-6.9, D, 27.78), (6.9, D, 27.78), .3, UP); k.box(YEL, (14, .1, .06), (0, D - .05, 28.02), ch=.01); [k.paint((x, D, 27.3), (x, D, 20.4), .1, 'white') for x in (-1.2, 1.2)]; k.decal('keep_clear', (0, D, 25.6), .34, normal=UP, up=FWD)
    for n, x, z, h in (('scorch', -3.6, 24, 2.4), ('oil_1', 3.8, 22.4, 1.7), ('salt_patch', 4.8, 26.4, 2.2), ('salt_patch', -5.4, 21, 1.8)): k.decal(n, (x, D, z), h, normal=UP, up=FWD)

# ── engine house sides. Local x runs forward (-z), y is height, z points outwards.
def side(s):
    end = lambda i: -.12 if i == 0 else .12 if i == len(FR) - 1 else 0          # the outer frames sit inside the corners
    with k.flip('x', s < 0):
        with k.at((X, 0, 0), normal=(1, 0, 0)):
            LV = [(-z - 1.95, -z + 1.95, 8.45, 12.6) for z in (12.8, 8.0, 3.2)]; DR = [(-18.05, -16.95, 7, 9.2)] if s > 0 else [(14.4, 15.5, 7, 9.2)]
            pt.wall(k, -20, 18, 7, YW, WHITE, holes=LV + DR, cols=2.4, rows=2.1, ys=[7, 8.45, 9.2, 10.6, 12.6, YW], alt=lambda x, y: DARK if y < 8.45 else ORANGE if y > 12.6 else None, seed=11 + s, rivet=.6, g=.16); k.quad(SD, (-20, 7, -.2), (18, 7, -.2), (18, YW, -.2), (-20, YW, -.2), g=.4)
            for a, b, c, d in LV:                                              # intake louvres with sills and guard bars
                with k.at(((a + b) / 2, (c + d) / 2, .02)): pt.louvre(k, b - a - .3, d - c - .3, 13, .5, fmat=ORANGE, mat=SD, recess=.18, fw=.14, t=.1, mullions=2)
                k.box(DARK, (b - a + .1, .12, .3), ((a + b) / 2, c - .02, .16), ch=.02, hide='k'); k.tube(YEL, [(a + .1, c + 1.1, .05), (a + .1, c + 1.1, .3), (b - .1, c + 1.1, .3), (b - .1, c + 1.1, .05)], .022, 6, fillet=.1); k.decal('leak_oil_1', ((a + b) / 2 - .9, c - .75, .035), 1.3, .7); k.decal('leak_salt_1', (b - .5, c - .6, .035), 1.1, .6)
            for a, b, _, _ in DR:
                with k.at(((a + b) / 2, 7, 0)): pt.door(k, 1.0, 2.05, ORANGE, DARK); k.decal('service', (0, 2.5, .035), .16)
                with k.at(((a + b) / 2, 9.75, .03)): pt.marker_lamp(k, .3, .12); k.light((0, 0, .06), (0, 0, 1), 'amber', .7, 1.0)
            # name board on stand-offs, spanning two bays
            k.box(DARK, (10.4, 1.95, .08), (5.2, 11.35, .5), ch=.02); k.decal('meridian', (5.2, 11.35, .545), 1.52)
            with k.at((5.2, 11.35, .5)): pt.framed(k, ORANGE, 10.3, 1.85, .08, .09)
            for x in (.6, 3.6, 6.8, 9.8): k.box(SD, (.08, 1.7, .42), (x, 11.35, .22), ch=0)
            for x in (1.7, 5.2, 8.7):
                k.tube(SD, [(x, 12.3, .4), (x, 12.75, .5), (x, 12.75, .95)], .025, 6, fillet=.15)
                with k.at((x, 12.72, 1.0), normal=(0, -1, -.5)): pt.flood(k, .13, .16, visor=False, guard=False)
            k.decal('haulage', (2.9, 9.75, .035), .34); k.decal('num_01', (12.0, 10.75, .035), 1.9)
            for x in (.9, 2.4, 5.0, 6.5): k.cyl(DARK, .34, .06, (x, 9.05, .05), 'z', 14, .015, hide='a'); k.cyl('M_glass', .25, .02, (x, 9.05, .075), 'z', 14, 0, hide='a'); k.bolts(SD, [(x + .295 * math.cos(q), 9.05 + .295 * math.sin(q), .08) for q in (TAU * i / 8 for i in range(8))], .014, .01, washer=False)
            for i, (x, y) in enumerate(((-13.9, 7.75), (-7.0, 7.75), (.2, 7.7), (12.6, 7.8), (16.6, 9.8))):
                with k.at((x, y, .035)): pt.hatch(k, .9 if i % 2 else .7, .8, WHITE if i % 2 else 'M_paint_teal' if i == 2 else DARK)
            for x, y, n in ((-16.1, 10.6, 'lbl_voltage'), (-10.9, 9.2, 'lbl_hot'), (12.4, 9.0, 'lbl_plain'), (16.4, 8.8, 'lbl_pinch')): k.decal(n, (x, y, .038), .34)
            for x, y, h, n in ((-18.9, 12.2, 1.5, 'leak_rust_1'), (-15.6, 12.2, 1.9, 'leak_rust_2'), (.7, 12.2, 1.6, 'leak_rust_1'), (8.6, 8.2, 1.2, 'leak_oil_2'), (13.4, 12.1, 2.2, 'leak_rust_2'), (17.2, 12.0, 1.6, 'leak_salt_2')): k.decal(n, (x, y - h * .2, .04), h, h * .5)
            for y, r, m in ((7.42, .085, GALV), (7.68, .06, 'M_rust')): pt.pipe(k, m, [(-19.4, y, .2), (17.6, y, .2)], r, 9, flanges=(4.6, 13.8, 22.4, 31), fmat=SD)   # service lines the length of the house
            for x in cuts(-19, 17, 2.4): k.box(SD, (.05, .5, .3), (x, 7.52, .15), ch=0, hide='k')
            if s > 0: pt.pipe(k, 'M_rust', [(-1.2, 7.68, .2), (-1.2, 7.68, .42), (-1.2, 13.2, .42), (-1.2, 13.9, .1)], .075, 9, clamps=(1.6, 3.6)); pt.cables(k, [(-15.6, 7.2, .1), (-15.6, 9.7, .1), (-15.6, 10.4, .12)], 5, .02, .07, seed=4)
            else: pt.pipe(k, GALV, [(-1.0, 7.42, .2), (-1.0, 7.42, .5), (-1.0, 9.2, .5), (-1.0, 9.2, .1)], .085, 9); pt.pipe(k, GALV, [(14.05, 7.42, .2), (14.05, 13.0, .22), (14.05, 13.9, -.1)], .085, 9, clamps=(1.5, 3.2, 4.8))
            with k.at((-15.75, 10.1, .035)): pt.jbox(k, .5, .7, .2, GREY, 3)
        for i, z in enumerate(FR):                                             # buttress frames carried over the roof edge
            e = z + end(i)
            for h0, h1 in (((7, 10.2), (12.45, YW)) if z == -4 else ((7, YW),)): k.box(DARK, (.3, h1 - h0, .24), (X + .15, (h0 + h1) / 2, e), ch=.02, hide='lb'); k.box(DARK, (.05, h1 - h0, .44), (X + .3, (h0 + h1) / 2, z + end(i) * 1.8), ch=.01, hide='b')      # the frame at z -4 is interrupted by the name board
            pt.bar(k, DARK, (X + .16, YW - .05, e), (XR + .16, YR + .02, e), .24, .3, .02)
            pt.gusset(k, DARK, (X + .02, D, z), (X + .62, D, z), (X + .02, D + 1.0, z), .04)
        for i, (a, b) in enumerate(zip(FR, FR[1:])):                           # sloped roof edge
            pt.plated(k, WHITE, ((X, YW, a - .17), (X, YW, b + .17), (XR, YR, b + .17), (XR, YR, a - .17)), 2, 1, rivet=.62, seed=40 + i)
            with k.at(((X + XR) / 2, (YW + YR) / 2, (a + b) / 2), normal=(YR - YW, X - XR, 0)):
                if i in (1, 3, 5): pt.hatch(k, 1.1, 1.0, ORANGE, .05)
                elif i in (2, 6): pt.louvre(k, 1.6, 1.1, 6, fmat=DARK, proud=True)
                k.decal('leak_rust_2' if i % 2 else 'leak_salt_1', (1.3, -.2, .04), 1.5, .7)
        pt.railing(k, (XR + .05, YR, 20), (XR + .05, YR, -18), h=.95, post=2.4, toe=False); k.box(DARK, (.12, .16, 38), (XR, YR + .04, 1), ch=.02)

# ── the wall you look at during the whole boss fight: two radiator fans, a door, a ladder, lamps
FAN_Y, FAN_X = 11.6, 3.55
def rear():
    with k.at((0, 0, 20), normal=(0, 0, 1)):
        FH = [(s * FAN_X - 1.95, s * FAN_X + 1.95, 9.65, 13.55) for s in (-1, 1)]; pt.wall(k, -X, X, 7, YW, WHITE, holes=FH + [(-.65, .65, 7, 9.25)], ys=[7, 8.1, 9.25, 9.65, 11.6, 13.55, YW], cols=1.7, rows=1.2, alt=lambda x, y: DARK if y < 8.1 else GREY if abs(x) < 1.6 and y > 9.6 else None, seed=2, t=.012, thick=.012, rivet=.3, g=.14, merge=.3); k.quad(SD, (-X, 7, -.62), (X, 7, -.62), (X, YW, -.62), (-X, YW, -.62), g=.5)
        pt.plated(k, ORANGE, ((-X, YW + .02, 0), (X, YW + .02, 0), (XR, YR, 0), (-XR, YR, 0)), 5, 1, t=.02, thick=.003, rivet=.45, seed=77); k.prism(DARK, [(-X - .06, YW - .06), (X + .06, YW - .06), (X + .06, YW + .1), (-X - .06, YW + .1)], 0, .16, .02); k.decal('meridian', (0, YW + .95, .034), 1.3); [k.decal('hazard_short', (x, YW + .55, .034), .5, 1.0) for x in (-5.0, 5.0)]
        for s in (-1, 1):
            with k.at((s * FAN_X, FAN_Y, 0)):
                pt.holed(k, WHITE, 3.9, 3.9, 1.86, .05); pt.framed(k, DARK, 3.8, 3.8, .1, .09); k.lathe(ORANGE, [(1.95, .04), (1.95, .34), (1.9, .42, 1), (1.8, .42, 1), (1.75, .34)], axis='z', n=36); k.lathe(SD, [(1.75, .34), (1.75, -.5)], axis='z', n=36); k.lathe(SD, [(1.75, -.5), (0, -.5)], axis='z', n=20, g=.6)
                for r in (.62, .98, 1.34, 1.68): k.lathe(GALV, [(r + .018, .36), (r, .39), (r - .018, .36)], axis='z', n=30)
                for i in range(4): a = math.radians(45 + 90 * i); pt.bar(k, SD, (.3 * math.cos(a), .3 * math.sin(a), .33), (1.76 * math.cos(a), 1.76 * math.sin(a), .33), .07, .08, caps=False)
                k.cyl(DARK, .34, .2, (0, 0, .33), 'z', 16, .03); k.bolts(ST, [(1.85 * math.cos(q), 1.85 * math.sin(q), .42) for q in (TAU * i / 16 for i in range(16))], .028, .02, washer=False); k.bolts(ST, [(x, y, .05) for x in (-1.72, 1.72) for y in (-1.72, 1.72)], .05, .04)
                k.decal('leak_oil_1', (.5, -2.25, .03), 1.1, .6); k.decal('leak_salt_2', (-1.1, -2.3, .03), 1.2, .6); k.decal('lbl_pinch', (-1.3 * s, -1.77, .095), .24)
        with k.at((0, 7, 0)): pt.door(k, 1.1, 2.08, ORANGE, DARK, t=.035)
        k.box(DARK, (2.2, .1, .9), (0, 9.52, .45), ch=.02); [pt.gusset(k, DARK, (x, 9.47, 0), (x, 9.47, .8), (x, 9.05, 0), .04) for x in (-1.0, 1.0)]
        for x in (-.75, .75):
            with k.at((x, 9.32, .05)): pt.marker_lamp(k, .3, .1); k.light((0, -.05, .1), (0, -.3, 1), 'amber', .9, 1.3, light=1)
        pt.ladder(k, (0, 9.6, .28), (0, 11.75, .28), .5, standoff=.26, brackets=.9); pt.deck_grate(k, -.95, .95, 0, .75, 11.62, frame_mat=DARK, panel=.8); pt.railing(k, (-.93, 11.62, .73), (-.28, 11.62, .73), .95, .7, toe=False); pt.railing(k, (.28, 11.62, .73), (.93, 11.62, .73), .95, .7, toe=False); [pt.railing(k, (x, 11.62, .03), (x, 11.62, .73), .95, .7, toe=False) for x in (-.93, .93)]
        with k.at((0, 11.62, .02)): pt.door(k, .8, 1.7, GREY, SD, window=False)
        with k.at((0, 13.45, .03)): pt.marker_lamp(k, .34, .1); k.light((0, 0, .08), (0, -.3, 1), 'amber', 1.0, 1.4)
        k.decal('num_01', (-2.82, 8.68, .03), .8); k.decal('exit', (1.2, 8.85, .03), .22); k.decal('lbl_robot', (1.25, 8.35, .03), .34)
        for x, y, w, h, m in ((-5.35, 8.6, 1.2, .72, WHITE), (4.6, 8.6, .8, .8, ORANGE), (5.65, 8.6, .7, .8, WHITE), (-1.55, 7.62, .8, .6, DARK), (2.6, 7.6, 1.5, .62, DARK)):
            with k.at((x, y, .022)): pt.hatch(k, w, h, m, .018)
        for x in (-4.0, 4.9):
            with k.at((x, 7.62, 0)): pt.louvre(k, 1.7, .68, 6, .3, fmat=DARK, fw=.05, t=.035, recess=.06)
        for x, n in ((-5.35, 'lbl_voltage'), (3.55, 'lbl_plain')): k.decal(n, (x, 8.62, .045), .36)
        for s in (-1, 1):                                                       # corner pipes climbing to the roof
            pt.pipe(k, GALV if s > 0 else 'M_rust', [(s * 5.95, 9.7, .16), (s * 5.95, 13.4, .16), (s * 4.95, 15.0, .16), (s * 4.95, 16.0, .16), (s * 4.4, 16.0, -.8)], .1, 10, flanges=(.5, 3.4), clamps=(2, 5), fillet=.3); pt.cables(k, [(s * 1.35, 9.75, .07), (s * 1.35, 13.5, .07), (s * 1.35, 15.4, .07)], 4, .022, .06, seed=9)
        for x, h in ((-4.6, 1.5), (-.95, 2.4), (.9, 1.8), (5.0, 1.6)): k.decal('leak_rust_1', (x, YW - .15 - h / 2, .035), h, h * .45)
        k.hazard((-6.1, 7.12, .03), (-.75, 7.12, .03), .2, (0, 0, 1)); k.hazard((.75, 7.12, .03), (6.1, 7.12, .03), .2, (0, 0, 1))
    for s in (-1, 1):                                                           # wing walls beside the house (colliders side_l, side_r)
        k.box(DARK, (.8, 3, .56), (s * 6.6, 8.5, 19.7), ch=.02)
        with k.at((s * 6.6, 8.5, 19.98), normal=(0, 0, 1)): pt.panel(k, WHITE, .66, 2.7, .02, pitch=.3, r=.016); k.hazard((-.3, -1.1, .02), (.3, -1.1, .02), .3, (0, 0, 1)); k.decal('leak_rust_2', (0, .5, .026), 1.4, .6)
    # parapet with floodlights over the gun deck, horns in the middle
    k.box(DARK, (9.8, .2, .3), (0, YR + .08, 19.9), ch=.02); pt.railing(k, (-4.9, YR + .1, 19.9), (-.5, YR + .1, 19.9), .95, 1.5, toe=False); pt.railing(k, (.5, YR + .1, 19.9), (4.9, YR + .1, 19.9), .95, 1.5, toe=False)
    for x in (-4.3, -2.2, 2.2, 4.3): lamp((x, YR + .55, 20.25), (0, -.36, 1), .3, 1.4, 3.2)
    for i, x in enumerate((-1.5, -1.18, 1.2)):
        with k.at((x, YR + .5 + .12 * (i % 2), 19.7), normal=(x * .06, .05, 1)): pt.horn(k, 1.1 - .2 * (i % 2), .2)

# ── roof furniture and the four stacks
def stack(x, z, i):
    s = 1 if x > 0 else -1; a = YR
    k.lathe(SD, [(1.42, a), (1.42, a + .14), (1.38, a + .18, 1), (1.12, a + .18), (1.12, a + .3), (1.0, a + .42), (.98, a + 2.2), (1.06, a + 2.3, 1), (1.1, a + 2.45), (1.1, a + 5.5), (1.06, a + 5.65, 1), (.96, a + 5.8), (.96, a + 6.3)], (x, 0, z), n=22); k.lathe(SD, [(.96, a + 7.4), (.96, a + 7.9), (1.0, a + 7.95, .6), (1.0, a + 8.1, .6), (.96, a + 8.15), (.96, a + 8.72), (1.08, a + 8.82, 1), (1.1, a + 9.0, 1), (1.0, a + 9.0, 1), (.86, a + 8.8), (.84, a + 7.4)], (x, 0, z), n=22); k.lathe('M_dark', [(.84, a + 7.4), (0, a + 7.4)], (x, 0, z), n=12)
    for m, y0, y1 in ((ORANGE, 6.3, 6.66), (WHITE, 6.66, 7.04), (ORANGE, 7.04, 7.4)): k.lathe(m, [(.96, a + y0), (.96, a + y1)], (x, 0, z), n=22)      # company bands
    for y in cuts(a + .75, a + 2.1, .65): k.lathe(SD, [(.985, y - .04), (1.02, y - .03, 1), (1.02, y + .03, 1), (.985, y + .04)], (x, 0, z), n=22)
    for j in range(12):                                                         # heat shield segments around the silencer
        q = TAU * j / 12; seg = [math.radians(math.degrees(q) + e) for e in (-13.6, 0, 13.6)]
        for y0, y1 in ((2.55, 3.92), (4.08, 5.4)): pt.k_shell(k, 'M_rust' if (j * 5 + i + (y0 > 3)) % 11 == 0 else GALV, (x, a, z), 1.135, seg, y0, y1)
    for y in (a + 2.75, a + 4.0, a + 5.25): k.lathe(SD, [(1.135, y - .05), (1.165, y - .04, 1), (1.165, y + .04, 1), (1.135, y + .05)], (x, 0, z), n=22)
    k.decal('leak_rust_1', (x, a + 3.2, z + 1.17), 1.6, .7); k.decal('leak_salt_1', (x + .1, a + 6.9, z + .985), 1.2, .5)
    with k.at((x, a + .18, z), normal=UP, up=FWD): k.bolts(ST, [(1.27 * math.cos(q), 1.27 * math.sin(q), 0) for q in (TAU * j / 12 for j in range(12))], .04, .04, washer=False)
    for j in range(6): q = TAU * (j + .5) / 6; c, t = math.cos(q), math.sin(q); pt.gusset(k, SD, (x + c * 1.0, a + .18, z + t * 1.0), (x + c * 1.36, a + .18, z + t * 1.36), (x + c * 1.0, a + 1.0, z + t * 1.0), .05)
    with k.at((x, 0, z), rot=(0, 90 * s, 0)): pt.ladder(k, (0, a + .2, 1.3), (0, a + 8.6 if z > 8 else a + 6.2, 1.3), .42, cage=2.2 if z > 8 else None, standoff=.24, brackets=2.0, step=.36)
    k.emit('smoke', (x, a + 9.1, z), str(i), scale=1.6)
STACKS = [(-3.4, 12), (3.4, 12), (-3.4, 4), (3.4, 4)]
def rooftop():
    with k.at((0, YR, 0), normal=UP, up=FWD): pt.wall(k, -XR, XR, -20, 18, WHITE, cols=2.3, rows=2.4, rivet=0, seed=8, t=.02, g=.3, grid=1.2); k.quad(SD, (-XR, -20, -.2), (XR, -20, -.2), (XR, 18, -.2), (-XR, 18, -.2))
    for i, (x, z) in enumerate(STACKS): stack(x, z, i + 1)
    k.lathe(LAG, [(0, 0), (.7, .12, .6), (.98, .5, .5), (1.05, .9), (1.05, 12.1), (.98, 12.5, .5), (.7, 12.88, .6), (0, 13)], (0, YR + 1.65, 1.5), axis='z', n=26)      # exhaust manifold
    for z in (3.2, 6, 10, 12.8): k.lathe(SD, [(1.06, z - .09), (1.13, z - .07, 1), (1.13, z + .07, 1), (1.06, z + .09)], (0, YR + 1.65, 0), axis='z', n=26); k.box(SD, (1.7, .9, .16), (0, YR + .4, z), ch=.02, hide='b')
    for x, z in STACKS: s = 1 if x > 0 else -1; pt.pipe(k, LAG, [(s * .7, YR + 1.9, z), (s * 2.45, YR + 1.9, z)], .52, 16, flanges=(.55,), fmat=SD)
    for s in (-1, 1): k.decal('lbl_hot', (s * 1.062, YR + 1.75, 8), .6, normal=(s, 0, 0))
    for z in (12, 4):                                                           # tie platforms and bracing between each pair of stacks
        y = YR + 6.0; pt.deck_grate(k, -2.45, 2.45, z - .6, z + .6, y, frame_mat=DARK, panel=1.7, along_z=False); [pt.railing(k, (-2.35, y, z + q), (2.35, y, z + q), 1.0, 1.6, toe=False) for q in (-.58, .58)]
        for s in (-1, 1): pt.bar(k, DARK, (s * 2.4, y - 2.6, z), (0, y - .15, z), .1, .14); k.lathe(DARK, [(1.12, y - .28), (1.3, y - .26, 1), (1.3, y - .1, 1), (1.12, y - .08)], (s * 3.4, 0, z), n=24)
    for x in (-3.4, 3.4): pt.bar(k, DARK, (x, YR + 6.0, 11), (x, YR + 6.0, 5), .12, .2); pt.bar(k, DARK, (x, YR + 3.2, 10.9), (x, YR + 5.9, 8), .08, .1); pt.bar(k, DARK, (x, YR + 3.2, 5.1), (x, YR + 5.9, 8), .08, .1)
    for x in (-1, 1):
        for z, dz in ((12, 6.8), (4, -4.6)): k.tube(SD, [(x * 4.2, YR + 8.0, z), (x * 4.75, YR + .1, z + dz)], .018, 4, caps=False)
    for s in (-1, 1):                                                           # two big roof fans ahead of the stacks
        with k.at((s * 2.35, YR, -3.6)):
            k.box(DARK, (4.4, .55, 4.6), (0, .27, 0), ch=.04, hide='b')
            with k.at((0, .95, 0)): pt.shroud(k, 1.95, .8, WHITE, .16, SD, 36, .08, lipmat=ORANGE, flare=.1); pt.guard(k, 1.95, .5, 5, 8, GALV, .016, 32)
            k.cyl('M_dark', 1.95, .02, (0, .56, 0), 'y', 20, 0, hide='a')
            for q in range(4): c = V((math.cos(TAU * (q + .5) / 4), 0, math.sin(TAU * (q + .5) / 4))); pt.gusset(k, DARK, c * 2.04 + V((0, .55, 0)), c * 2.75 + V((0, .55, 0)), c * 2.04 + V((0, 1.2, 0)), .06)
            k.hazard((-2.1, .56, 2.12), (2.1, .56, 2.12), .16, UP); k.decal('lbl_pinch', (1.3, .28, 2.305), .36)
        with k.at((s * 2.6, YR + .95, 17.0)): k.lathe(WHITE, [(0, -1.55), (.45, -1.48, .4), (.62, -1.25, .5), (.66, -1.1), (.66, 1.1), (.62, 1.25, .5), (.45, 1.48, .4), (0, 1.55)], axis='x', n=22); [k.box(SD, (.14, .95, 1.2), (x, -.5, 0), ch=.02, hide='b') for x in (-.9, .9)]; [k.lathe(SD, [(.665, x - .05), (.69, x - .04, 1), (.69, x + .04, 1), (.665, x + .05)], axis='x', n=22) for x in (-.9, .9)]
        k.decal('coolant', (s * 2.6, YR + 1.05, 17.665), .34); pt.pipe(k, GALV, [(s * 1.0, YR + 1.0, 17), (s * .5, YR + 1.0, 17), (s * .5, YR + .1, 17)], .09, 9, flanges=(.15,))
        with k.at((s * 4.2, YR, 8)): pt.cowl(k, .3, 1.1, WHITE)
        with k.at((s * 4.2, YR, .3)): pt.cowl(k, .36, .9, ORANGE)
    with k.at((0, YR + .03, 15.2), normal=UP, up=FWD): pt.hatch(k, 1.1, 1.1, ORANGE, .1)
    pt.cable_tray(k, (-4.3, YR + .1, 19), (-4.3, YR + .1, -7.5), .4, SD, 5); pt.pipe(k, 'M_rust', [(4.35, YR + .2, 18.6), (4.35, YR + .2, 14.4)], .1, 9, flanges=(1.2, 3)); pt.pipe(k, 'M_rust', [(1.6, YR + .25, 1.0), (1.6, YR + .25, -.9)], .12, 9)

# ── bridge tower
def bridge():
    z0, z1, w, y0, y1 = -16.0, -8.6, 3.1, YR, 19.3; ring = [(w, z1), (w, z0), (-w, z0), (-w, z1)]                          # loops run counter-clockwise seen from above
    for i, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])): pt.plated(k, WHITE, ((a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])), 3, 2, rivet=.36, seed=i, alt=(lambda i, j: GREY if i == 1 else None) if i == 3 else None)
    for sx in (-1, 1):
        for z in (z0, z1): k.box(DARK, (.26, y1 - y0, .26), (sx * w, (y0 + y1) / 2, z), ch=.03, hide='bt')
        for z in (z0 + .3, (z0 + z1) / 2, z1 - .3): pt.bar(k, DARK, (sx * w, y1 - 1.7, z), (sx * 4.6, y1 - .05, z), .14, .22, .015)
    k.box(DARK, (7.9, .35, 9.3), (0, y1 + .17, -12.2), ch=.04); [k.box(SD, (7.6, .16, .12), (0, y1 - .06, z), ch=0, hide='t') for z in (-16.4, -8.1)]; [k.box(SD, (.7, .16, .1), (s * 3.45, y1 - .06, z), ch=0, hide='t') for s in (-1, 1) for z in cuts(-15.8, -8.8, 1.0)]
    # cabin: windows raked outwards all round
    F, B, W = -16.4, -8.2, 3.75; ys = [y1 + .34, 20.75, 22.35, 22.75]; r = .42; half = [(W - .5, B), (W, B - .5), (W, F + .9), (W - .6, F)]; base = half + [(-x, z) for x, z in reversed(half)]
    def loop(off, y): out = []; n = len(base); [out.append(V((x + off * nx, y, z + off * nz))) for (x, z), (nx, nz) in zip(base, [(1 if x > 0 else -1, 1 if z > -12 else -1) for x, z in base])]; return out
    lo, sill, head, top = loop(-.08, ys[0]), loop(0, ys[1]), loop(r, ys[2]), loop(r + .06, ys[3]); n = len(lo)
    for i in range(n):
        j = (i + 1) % n; L = (lo[j] - lo[i]).length; side_ = abs((sill[j] - sill[i]).x) < abs((sill[j] - sill[i]).z); pt.plated(k, WHITE, (lo[i], lo[j], sill[j], sill[i]), max(1, round(L / 1.6)), 1, rivet=.3, seed=60 + i); k.quad('M_glass', sill[i], sill[j], head[j], head[i]); m = max(1, round(L / 1.25))
        for t in range(m + 1): pt.bar(k, DARK, sill[i].lerp(sill[j], t / m), head[i].lerp(head[j], t / m), .1, .1, .012, up=(1, 0, 0) if side_ else (0, 0, 1))
        pt.bar(k, DARK, sill[i], sill[j], .14, .14, .015); pt.bar(k, DARK, head[i], head[j], .12, .12, .015); pt.plated(k, ORANGE, (head[i], head[j], top[j], top[i]), max(1, round(L / 2.4)), 1, rivet=.3, seed=80 + i)
    eave = [loop(r + .5, y) for y in (ys[3], ys[3] + .16)]; k.loft(DARK, eave, capa=True, capb=True, wear=lambda i, j: .4); k.box(WHITE, (6.8, .3, 7.3), (0, ys[3] + .3, -12.2), ch=.1, hide='b'); T = ys[3] + .45
    for s in (-1, 1):                                                           # bridge wings with searchlights
        with k.flip('x', s < 0):
            y = y1 + .34; pt.deck_grate(k, 3.7, 6.5, -15.2, -11.4, y, frame_mat=DARK, panel=1.3); pt.railing(k, (6.45, y, -11.45), (6.45, y, -15.15), 1.1, 1.3, WHITE); [pt.railing(k, (4.2, y, z), (6.45, y, z), 1.1, 1.3, WHITE) for z in (-11.45, -15.15)]
            with k.at((6.52, y + .55, -13.3), normal=(1, 0, 0)): k.slab(ORANGE, 3.6, .95, .03, ch=.01); k.decal('num_01', (0, 0, .032), .8)
            for z in (-15.0, -11.6): pt.bar(k, DARK, (3.1, y - 2.5, z), (6.2, y - .12, z), .12, .16, .012)
            k.cyl(DARK, .05, .5, (6.1, y + 1.2, -14.6), 'y', 8, 0); lamp((6.1, y + 1.65, -14.75), (.12, -.12, -1), .34, 2.2, 5)
            for z, n in ((-10, 'leak_rust_1'), (-14.4, 'leak_rust_2')): k.decal(n, (w + .035, 18.2, z), 1.4, .6, normal=(1, 0, 0))
    k.box(DARK, (.9, .3, .9), (0, T + .1, -11.2), ch=.03, hide='b'); pt.truss(k, WHITE, (0, T, -11.2), (0, T + 5.2, -11.2), .62, .62, .035, .02, 7, up=(0, 0, 1), taper=.45)      # mast with yards
    for y, a in ((T + 2.9, 2.6), (T + 4.3, 1.7)): pt.bar(k, WHITE, (-a, y, -11.2), (a, y, -11.2), .08, .08); [k.tube(SD, [(x * a, y, -11.2), (x * a * .1, y + 1.0, -11.2)], .012, 4, caps=False) for x in (-1, 1)]
    k.box(SD, (.5, .3, .5), (0, T + 3.35, -11.6), ch=.03)
    for i, (x, y) in enumerate(((-2.6, T + 2.95), (2.6, T + 2.95), (0, T + 5.2))):
        with k.at((x, y, -11.2)): pt.beacon(k, .08, .2); k.light((0, .15, 0), None, 'amber', 1.2, 2.4, 0, kind='blink' if i == 2 else 'steady')
    for x in (-2.2, -1.1, 1.1, 2.2): lamp((x, T + .42, -15.5), (x * .05, -.22, -1), .27, 1.6, 3.4)
    with k.at((-1.7, T, -9.6)): k.cyl(WHITE, .36, 1.2, (0, .42, 0), 'z', 16, .06); k.box(SD, (.6, .1, .9), (0, .05, 0), ch=0)
    with k.at((1.4, T, -9.7)): pt.cowl(k, .28, .6, ORANGE)
    with k.at((0, T, -13.6)): k.lathe(WHITE, [(.42, 0), (.42, .3), (.5, .32, .5), (.5, .5), (.4, .82), (.22, .98), (0, 1.03)], n=18)
    pt.railing(k, (-3.2, T - .02, -8.7), (3.2, T - .02, -8.7), .9, 1.6, toe=False); [pt.railing(k, (s * 3.2, T - .02, -8.7), (s * 3.2, T - .02, -15.5), .9, 1.7, toe=False) for s in (-1, 1)]
    with k.at((0, 0, z1), normal=(0, 0, 1)):                                    # back of the tower
        with k.at((0, y0, .03)): pt.door(k, .95, 2.05, ORANGE, DARK)
        k.decal('no_step', (2.0, 16.4, .036), .22); pt.ladder(k, (-1.9, y0, .28), (-1.9, y1 + .3, .28), .45, standoff=.24); pt.pipe(k, GALV, [(2.8, y0, .12), (2.8, y1, .12)], .07, 8, clamps=(1, 2.6)); pt.cables(k, [(2.45, y0, .08), (2.45, y1, .08)], 5, .02, .05)

# ── nose: raked bonnet, grille and lamp clusters
def nose():
    zb, zt, zc = -28.0, -25.4, -18.0; wf, wr = 4.9, 6.6; yk, yt = 8.3, 11.5     # yk: knee between the apron and the raked face
    A = [V((wf, D, zb)), V((wf, yk, zb)), V((wf - .5, yt, zt))]; B = [V((wr, D, zb + 3)), V((wr, yk + .4, zb + 3)), V((wr - .7, yt, zb + 4.6))]; C = [V((wr, D, zc)), V((wr, yk + 1.6, zc)), V((wr - .7, yt, zc))]
    for s in (-1, 1):
        with k.flip('x', s < 0):
            pt.plated(k, DARK, (B[0], A[0], A[1], B[1]), 2, 1, rivet=.3, seed=20); pt.plated(k, ORANGE, (B[1], A[1], A[2], B[2]), 2, 2, rivet=.3, seed=21); pt.plated(k, DARK, (C[0], B[0], B[1], C[1]), 4, 1, rivet=.36, seed=22); pt.plated(k, ORANGE, (C[1], B[1], B[2], C[2]), 4, 1, rivet=.36, seed=23)
            for a, b in ((B[1], A[1]), (A[1], A[2]), (B[1], B[2]), (B[2], A[2]), (C[1], B[1])): pt.bar(k, DARK, a, b, .16, .16, .04)
            with k.at((6.62, 7.75, -20.4), normal=(1, 0, 0)): pt.louvre(k, 2.8, .9, 5, .2, fmat=GREY, fw=.09, t=.07)
            k.decal('unit', (6.64, 8.0, -23.4), .34, normal=(1, 0, 0)); k.hazard((6.66, 7.12, -18.2), (6.66, 7.12, -24.8), .2, (1, 0, 0))
    a, b = V((0, yk, zb)), V((0, yt, zt)); up = (b - a).normalized(); H = (b - a).length; nrm = V((0, -up.z, up.y)) * -1
    k.quad(SD, (wf, D, zb + .2), (-wf, D, zb + .2), (-wf, yk, zb + .2), (wf, yk, zb + .2), g=.3); k.quad(SD, (wf, yk, zb + .2), (-wf, yk, zb + .2), (-wf + .5, yt, zt + .2), (wf - .5, yt, zt + .2), g=.3)
    with k.at((a + b) / 2, normal=nrm, up=up):                                  # the raked face: spine, two intakes, two armoured lamp banks
        for s in (-1, 1):
            with k.at((s * 1.42, -.1, 0)): pt.louvre(k, 1.9, H - .75, 6, .5, mat=GALV, fmat=DARK, back='M_dark', angle=52, recess=-.12, fw=.13, t=.26, mullions=0)
            k.prism(ORANGE, [(s * 2.52, -H / 2 + .02), (s * 4.86, -H / 2 + .02), (s * 4.42, H / 2 - .02), (s * 2.52, H / 2 - .02)], 0, .05, .02, ring=.2)
            box = [(-1.0, -.95), (.86, -.95), (1.04, -.7), (.92, .86), (.6, 1.12), (-1.0, 1.12)]; box = [(x * s, y) for x, y in box]      # housing with a hooded front
            with k.at((s * 3.52, -.12, .05)):
                k.prism(DARK, box, 0, .34, .06, ring=.12); k.prism(SD, hv.inset(ccw(box), .13), .3, .36, .02, front=True)
                for x, y, r in ((-.52, -.45, .37), (.38, -.45, .37), (-.52, .42, .37), (.34, .42, .3)):
                    x *= s; k.lathe(GALV, [(r + .05, .36), (r + .05, .46, 1), (r - .02, .47, 1), (r - .06, .36)], (x, y, 0), axis='z', n=22); k.lathe('M_glow_white', [(r - .04, .38), (r * .6, .43), (0, .45)], (x, y, 0), axis='z', n=16); k.light((x, y, .5), (0, 0, 1), 'white', 2.0 if r > .35 else 1.0, 4.5 if r > .35 else 2.5)
                for y in (-.02, .86): k.box(DARK, (1.9, .07, .62), (-.03 * s, y, .6), ch=.02, rot=(-16, 0, 0)) if y > .5 else None
                k.box(DARK, (2.06, .1, .7), (-.02 * s, 1.14, .5), ch=.03, rot=(-14, 0, 0)); k.box(DARK, (.08, 1.5, .5), (1.02 * s, .2, .4), ch=.02); [k.box(SD, (1.75, .035, .035), (-.06 * s, y, .52), ch=0) for y in (-.62, -.28, .25, .6)]
        k.box(DARK, (.74, H + .1, .56), (0, 0, .26), ch=.07); k.box(ORANGE, (.46, H - .3, .1), (0, 0, .56), ch=.03, hide='k'); k.bolts(ST, [(x, y, .61) for x in (-.16, .16) for y in cuts(-H / 2 + .4, H / 2 - .4, .42)], .035, .025, washer=False)      # the spine
        k.box(DARK, (9.1, .4, .66), (0, H / 2 + .04, .2), ch=.06); k.box(ORANGE, (8.7, .24, .08), (0, H / 2 + .05, .55), ch=.02, hide='k')
    with k.at((0, 0, zb), normal=FWD):                                          # apron with a catwalk along the bumper
        k.slab(DARK, 9.7, yk - D - .04, .05, y=(yk + D) / 2, ch=.02, ring=.24); [k.decal('hazard_short', (x, 7.72, .055), .42, 2.4) for x in (-3.4, 3.4)]; k.decal('num_01', (0, 7.68, .055), .78); [k.box(SD, (.9, .1, .16), (x, 8.05, .1), ch=.02) for x in (-1.6, 1.6)]
        pt.railing(k, (-7.1, D, .92), (7.1, D, .92), 1.0, 1.6)
    with k.at((0, yt, -21.8), normal=UP, up=FWD): pt.wall(k, -5.9, 5.9, -3.8, 3.5, 'M_tread', cols=2.2, rows=2.0, rivet=0, seed=31, g=.2); k.quad(SD, (-5.9, -3.8, -.2), (5.9, -3.8, -.2), (5.3, 3.4, -.2), (-5.3, 3.4, -.2))
    with k.at((0, yt, -22.6)):                                                  # anchor windlass on the foredeck
        k.cyl(SD, .5, 2.4, (0, .72, 0), 'x', 22, .02); [k.cyl(DARK, .72, .1, (x, .72, 0), 'x', 24, .02) for x in (-1.2, 0, 1.2)]; k.box(DARK, (3.4, .24, 1.5), (0, .12, 0), ch=.03, hide='b'); k.box(ORANGE, (.8, 1.0, 1.1), (1.9, .6, 0), ch=.06, hide='b'); k.box(ORANGE, (.3, 1.1, 1.0), (-1.55, .55, 0), ch=.04, hide='b'); [k.lathe(ST, [(.505, x - .5), (.56, x - .4), (.56, x + .4), (.505, x + .5)], (0, .72, 0), axis='x', n=22) for x in (-.6, .6)]
    for s in (-1, 1):
        with k.at((s * 4.4, yt, -20.4)): pt.cowl(k, .42, 1.2, WHITE)
        with k.at((s * 3.6, yt + .02, -23.2), normal=UP, up=FWD): pt.hatch(k, 1.2, 1.1, ORANGE, .08)
        k.cyl(SD, .22, .6, (s * 2.9, yt + .3, -20), 'y', 14, .05, hide='a'); pt.railing(k, (s * 5.8, yt, -18.2), (s * 5.8, yt, -23.2), .95, 1.6, toe=False)
    pt.railing(k, (-4.3, yt, -25.2), (4.3, yt, -25.2), .95, 1.7, toe=False)
    pt.plated(k, WHITE, ((X, yt, -18), (-X, yt, -18), (-X, YW, -18), (X, YW, -18)), 5, 1, rivet=.36, seed=35); pt.facet(k, ORANGE, ((X, YW, -18), (-X, YW, -18), (-XR, YR, -18), (XR, YR, -18)), .04, rivet=.4)      # house front above the foredeck
    for x in (-4.4, -3.0, 3.0, 4.4): k.box(DARK, (1.1, .8, .08), (x, 12.7, -18.05), ch=.02); k.box('M_glass', (.92, .62, .03), (x, 12.7, -18.09), ch=0)
    with k.at((0, yt, -18.02), normal=FWD): pt.door(k, 1.0, 1.95, ORANGE, DARK)
    k.decal('num_01', (0, YW + .95, -18.045), 1.3, normal=FWD)
    for x in (-3.6, -2.4, 2.4, 3.6): lamp((x, YR + .35, -18.3), (x * .04, -.2, -1), .26, 1.4, 3, loc=abs(x) > 3)

# ── the salt plough: two concave mouldboards meeting in a prow
V0, V1, XW = -41.6, -30.2, 9.6                                                  # z of apex and wing tips, half width
def plough():
    D0 = V((XW, 0, V1 - V0)); L = D0.length; D0 /= L; N = V((D0.z, 0, -D0.x))   # along the blade; forward and outward
    prof = [(0, 0), (.07, -.62), (.17, -1.1), (.3, -1.42), (.45, -1.5), (.6, -1.36), (.75, -1.02), (.88, -.55), (1, -.12)]      # height fraction, depth
    def off(v):
        for (a, p), (b, q) in zip(prof, prof[1:]):
            if v <= b: t = (v - a) / (b - a); t = t * t * (3 - 2 * t) * .35 + t * .65; return lerp(p, q, t)
        return prof[-1][1]
    def S(s, v, o=0.0):                                                         # s 0 prow .. 1 wing tip, v 0 edge .. 1 top, o = offset in front of the skin
        d = off(v) + o; t0 = -N.x * d / D0.x; p = V((0, 0, V0)) + D0 * lerp(t0, L, s) + N * d; return V((max(0, p.x), .1 + v * lerp(4.7, 7.0, s ** 1.2), p.z))
    def nor(s, v): e = 1e-2; a = S(min(1, s + e), v) - S(max(0, s - e), v); b = S(s, min(1, v + e)) - S(s, max(0, v - e)); return b.cross(a).normalized()
    def patch(mat, s0, s1, v0, v1, t=.03, o=.02, nu=2, nv=2, g=0.0, bolts=0):
        """Curved wear plate."""
        w = nu + 1; uv = [(lerp(s0, s1, i / nu), lerp(v0, v1, j / nv)) for j in range(nv + 1) for i in range(w)]; P = [S(a, b) + nor(a, b) * (o + t) for a, b in uv]; F = [[j * w + i + 1, j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1] for j in range(nv) for i in range(nu)]; E = [0.0] * len(F)
        rim = list(range(w)) + [j * w + nu for j in range(1, nv + 1)] + [nv * w + i for i in range(nu - 1, -1, -1)] + [j * w for j in range(nv - 1, 0, -1)]; b = len(P); n = len(rim); P += [S(*uv[i]) + nor(*uv[i]) * (o - .03) for i in rim]; F += [[rim[i], rim[(i + 1) % n], b + (i + 1) % n, b + i] for i in range(n)]; E += [.7] * n; k.add(mat, P, F, E, g)
        for i in range(bolts):
            for v in (lerp(v0, v1, .1), lerp(v0, v1, .9)):
                s = lerp(s0, s1, (i + .5) / bolts)
                with k.at(S(s, v) + nor(s, v) * (o + t), normal=nor(s, v)): k.bolts(SD, [(0, 0, 0)], .045, .03, washer=False)
    def art(name, s0, s1, v0, v1, nu, nv, o=.085, u=(0, 1), rev=False):
        """Decal wrapped over the curved plating."""
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = lerp(s1, s0, i / nu), lerp(s1, s0, (i + 1) / nu), lerp(v0, v1, j / nv), lerp(v0, v1, (j + 1) / nv); uu = (lerp(*u, i / nu), lerp(*u, (i + 1) / nu)); uu = (u[0] + u[1] - uu[0], u[0] + u[1] - uu[1]) if rev else uu; k.dquad(name, [S(*q) + nor(*q) * o for q in ((a, c), (b, c), (b, d), (a, d))], uu, (1 - (j + 1) / nv, 1 - j / nv))
    FIX = {(1, 2, 3): 'M_rust', (1, 5, 2): 'M_paint_red', (-1, 3, 2): 'M_rust', (-1, 4, 2): ST, (-1, 1, 4): 'M_paint_red', (1, 7, 5): ORANGE}          # replaced wear plates: (side, column, row)
    ss = [0, .1, .21, .33, .45, .57, .68, .79, .9, 1]; vs = [0, .1, .23, .4, .58, .76, .9, 1]; q = random.Random(4)
    for s in (-1, 1):
        with k.flip('x', s < 0):
            ns, nv = 18, 14; w = ns + 1
            for sg in (1, -1): k.add(SD if sg > 0 else DARK, [S(i / ns, j / nv, 0 if sg > 0 else -.12) for j in range(nv + 1) for i in range(w)], [([j * w + i + 1, j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1])[::sg] for j in range(nv) for i in range(ns)])
            for i in range(len(ss) - 1):
                for j in range(len(vs) - 1): m = ST if j < 2 else ORANGE if j < 6 else DARK; m = FIX.get((s, i, j), m); patch(m, ss[i] + .0016, ss[i + 1] - .0016, vs[j] + .0035, vs[j + 1] - .0035, .03, .01 + q.uniform(0, .015), 2, 2 if j else 3, q.uniform(0, .15), bolts=2 if j < 5 else 0)
            art('hazard', .03, .97, .915, .985, 14, 1, u=(0, .98)); art('num_01', .6, .82, .36, .68, 4, 5, rev=s < 0); [art(n, a, a + w_, b, b + h_, 3, 3, o=.075 + .004 * e) for e, (n, a, w_, b, h_) in enumerate((('salt_patch', .06, .2, .1, .34), ('salt_patch', .34, .2, .04, .36), ('salt_patch', .72, .22, .06, .4), ('scorch', .42, .16, .5, .3), ('leak_rust_1', .2, .07, .5, .32), ('leak_rust_2', .5, .06, .56, .3), ('leak_salt_1', .86, .08, .42, .46)))]
            for i in range(14):                                                 # digging teeth
                with k.at(S((i + .6) / 14, .015) + N * .1, normal=N): k.prism(ST, [(-.17, -.12), (.17, -.12), (.17, .34), (-.17, .34)], -.3, .02, .02); k.add(ST, [(-.15, -.14, 0), (.15, -.14, 0), (.15, .16, .02), (-.15, .16, .02), (-.06, -.15, .5), (.06, -.15, .5)], [[1, 0, 4, 5], [2, 5, 4, 3], [1, 5, 2], [3, 4, 0]], [0, .8, .5, .5])
            k.tube(YEL, [S(i / 12, 1, -.05) + V((0, .1, 0)) for i in range(13)], .15, 10); k.tube(SD, [S(i / 12, .9, -.32) for i in range(13)], .1, 8)
            for i in range(9):                                                  # ribs behind the skin
                s_ = (i + .5) / 9; h = [S(s_, v, -.12) for v in (0, .1, .2, .32, .45, .6, .75, .88, 1)]; b0, b1 = S(s_, 0, -2.3), S(s_, 1, -1.3); pr = h + [V((b1.x, h[-1].y, b1.z)), V((b1.x, h[-1].y * .62, b1.z)), V((b0.x, .9, b0.z))]; m = len(pr); t = D0 * .04
                if min(p.x for p in pr) > .05: k.add(DARK, [p - t for p in pr] + [p + t for p in pr], [list(range(m)), list(range(2 * m - 1, m - 1, -1))] + [[e, m + e, m + (e + 1) % m, (e + 1) % m] for e in range(m)])
            for v, o, a, b in ((.12, -2.0, .55, .6), (.62, -1.95, .5, .5)): pt.bar(k, SD, S(.12, v, o), S(1, v, o), a, b, .04)
            tip = [S(1, v / 8, .06) for v in range(9)]; k.loft(YEL, [[p + D0 * .02 for p in tip], [p + D0 * .12 for p in tip], [p + D0 * .12 - N * .45 for p in tip], [p + D0 * .02 - N * .45 for p in tip]], closed=False, flipn=True)
            e = S(.46, .3) - N * 1.1; pt.bar(k, ORANGE, (4.3, 3.5, -27.4), e, .7, .9, .06); k.cyl(SD, .5, 1.0, (4.3, 3.5, -27.6), 'x', 18, .04); k.cyl(SD, .42, 1.0, e, 'x', 18, .04); pt.bar(k, DARK, (4.3, 3.0, -29.5), S(.16, .32) - N * .8, .4, .5, .03); e = S(.36, .78) - N * .62; pt.piston(k, (3.0, 6.9, -29.1), e, .24, .55); k.box(DARK, (.9, .9, .8), (3.0, 6.9, -28.9), ch=.06); k.box(DARK, (.7, .6, .7), e, ch=.05)
            for i, e in enumerate((.25, .6, .95)): p = S(e, .03, .5); k.emit('dust', (p.x, .3, p.z), f'plough_{"r" if s > 0 else "l"}{i + 1}', scale=1.5)
            p = S(.5, 0, .3); k.emit('spark', (p.x, .15, p.z), f'plough_{"r" if s > 0 else "l"}', every=2.5)
    tab = [q.random() * 2 - 1 for _ in range(512)]
    def noise(x, k_=0): i = math.floor(x); f = x - i; f = f * f * (3 - 2 * f); return lerp(tab[(i + k_ * 37) % 512], tab[(i + 1 + k_ * 37) % 512], f)
    for s in (-1, 1):                                                           # bow wave: crust broken up and pushed along by the blade
        with k.flip('x', s < 0):
            nu, os_ = 64, [-1.0, -.65, -.35, -.05, .22, .48, .74, 1.0, 1.25, 1.5]; m = len(os_); kk = 2 + s
            def heap(u, o, fine_=True):
                w = .55 + .7 * u; h = lerp(.7, 1.45, u) * (1 + .2 * noise(u * 7, kk) + .1 * noise(u * 19, kk + 1)); t = min(1, max(0, (o + .45) / (1.75 + .3 * noise(u * 11, kk + 2)))); y = h * (1 - t * t * (3 - 2 * t)) + (.06 * noise(u * 46 + o * 5, kk + 3) + .05 * noise(o * 9 - u * 31, kk + 4) if fine_ else 0); p = S(u, 0) + N * o * w; p.x = min(p.x, 10.9); p.y = max(-.1, y - .08); return p
            rows = [[heap(lerp(.015, 1.0, i / nu), o) for o in os_] for i in range(nu + 1)]; tip = rows[-1]
            for e in range(1, 13):                                              # the windrow left behind the wing tip: a ridge that falls off to both sides
                b = min(1, e / 3); H = 1.35 * (1 - e / 13.5) ** 1.15 * (1 + .28 * noise(e * .8, 6)); rows.append([V((lerp(tp.x, lerp(8.9, 10.9, j / (m - 1)) + .16 * noise(e * 1.1 + j * .6, 8), b), max(-.1, lerp(tp.y, H * math.sin(math.pi * j / (m - 1)) ** .8 - .1, b) + .07 * noise(e * 1.7 + j * 2.3, 9) * b), lerp(tp.z, tip[0].z, b) + .44 * e)) for j, tp in enumerate(tip)])
            k.add('M_salt', [p for r in rows for p in r], [[i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1] for i in range(len(rows) - 1) for j in range(m - 1)])
            for i in range(120):                                                # plates of crust riding on it
                u = q.random() ** .85; o = q.triangular(-.6, 1.6, .7); r = .1 + .5 * q.random() ** 3; tilt = q.uniform(8, 62); a = q.uniform(0, 360); p = heap(u, o, False) + V((0, r * .12, 0)); e = q.choice((4, 5, 5, 6)); b = q.random()
                if i > 104: p = rows[nu + 1 + int(b * 9)][q.randrange(3, 8)] + V((0, r * .1, 0)); r *= .7
                M = Matrix.Translation(p) @ Matrix.Rotation(math.radians(a), 4, 'Y') @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(-90), 4, 'X')
                with k.at(mat=M): k.prism('M_salt', [(r * q.uniform(.7, 1.15) * math.cos(TAU * (j + q.uniform(-.2, .2)) / e), r * q.uniform(.7, 1.15) * math.sin(TAU * (j + q.uniform(-.2, .2)) / e)) for j in range(e)], -r * .07 - .02, r * .05 + .015, ch=0, back=True)
    c = [S(0, v / 12, .02) for v in range(13)]; rings = []                      # cutwater along the prow
    for i, p in enumerate(c): t = (c[min(12, i + 1)] - c[max(0, i - 1)]).normalized(); f = V((1, 0, 0)).cross(t); f = -f if f.z > 0 else f; w = lerp(.42, .26, i / 12); rings.append([p + V((w, 0, .55)), p + V((w * .9, 0, .05)) + f * .1, p + V((.07, 0, 0)) + f * .5, p + V((-.07, 0, 0)) + f * .5, p + V((-w * .9, 0, .05)) + f * .1, p + V((-w, 0, .55))])
    k.loft(ST, rings, closed=False, wear=lambda i, j: .6 if i in (1, 2, 3) else 0)
    with k.at(c[0] + V((0, .22, .25)), normal=(0, -.2, -1)): k.add(ST, [(-.5, -.3, -.5), (.5, -.3, -.5), (.44, .62, -.1), (-.44, .62, -.1), (-.13, -.12, 1.55), (.13, -.12, 1.55), (.1, .08, 1.5), (-.1, .08, 1.5)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], [.6] * 5)
    k.box(DARK, (14.6, 1.7, .9), (0, 6.12, -28.5), ch=.08); k.box('M_walkway', (14.5, .05, .95), (0, 6.985, -28.48), ch=.01)      # bumper beam under the nose, its top is the front catwalk
    with k.at((0, 6.12, -28.95), normal=FWD): [k.slab(ORANGE, 2.3, 1.5, .05, x, 0, 0, ch=.02, ring=.2) for x in (-2.45, 0, 2.45)]; k.decal('meridian', (0, 0, .055), 1.02); [k.hazard((x * 5.5 - 1.7, 0, .004), (x * 5.5 + 1.7, 0, .004), 1.0, (0, 0, 1)) for x in (-1, 1)]; k.box(DARK, (14.7, .14, .16), (0, .8, .04), ch=.03); k.box(DARK, (14.7, .14, .16), (0, -.8, .04), ch=.03)
    for s in (-1, 1):
        with k.at((s * 5.6, 5.9, -29.0), normal=FWD): k.box(SD, (.8, .6, .3), (0, 0, .1), ch=.04); k.tube(ST, [(-.18, 0, .2), (-.18, -.1, .5), (.18, -.1, .5), (.18, 0, .2)], .07, 8, fillet=.15)
        with k.at((s * 6.75, 6.25, -28.98), normal=FWD): pt.marker_lamp(k, .4, .3); k.light((0, 0, .06), (0, 0, 1), 'amber', 1, 2)

deck(); [side(s) for s in (1, -1)]; rear(); rooftop(); bridge(); nose(); plough(); print('[engine] static', k.tris())
root = k.node('engine')
for s, n in ((-1, 'l'), (1, 'r')):                                              # fans: wall-mounted at the back, flat on the roof
    f = Kit(); pt.rotor(f, 1.72, .2, 8, 30, .34, GALV, ORANGE); f.node(f'FAN_rear_{n}', parent=root, extras={'speed': 9.0 * s}, xf=Matrix.Translation((s * FAN_X, FAN_Y, 20.0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    f = Kit(); pt.rotor(f, 1.9, .18, 9, 26, .32, GALV, ORANGE); f.node(f'FAN_roof_{n}', parent=root, extras={'speed': 11.0}, xf=Matrix.Translation((s * 2.35, YR + 1.05, -3.6)))
for i, (x, z, h) in enumerate(((-2.7, -9.4, 4.4), (2.6, -9.0, 3.6), (2.9, -14.6, 2.6))): f = Kit(); pt.whip(f, h, .016, lean=(.1, .25)); f.node(f'SWING_whip_{i + 1}', parent=root, extras={'length': .5, 'limit': .3, 'gain': 1.4}, xf=Matrix.Translation((x, 23.2, z)))
f = Kit(); f.box(WHITE, (2.8, .22, .16), (0, 0, 0), ch=.04); f.box(DARK, (.3, .3, .3), (0, -.12, 0), ch=.03); f.node('FAN_radar', parent=root, extras={'speed': 2.4}, xf=Matrix.Translation((0, 26.87, -11.6)))
hv.finish('convoy/engine.glb', ao=6 if DRAFT else 32, distance=3.5)
