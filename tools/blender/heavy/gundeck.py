"""The gun deck: 16 x 64 m boss arena with battery rails, service trench, bulwarks, rail-lance plinth and capacitor banks.
Walkable surfaces follow the colliders in layout.json; everything else hangs outside the deck edge.
Run: tools/blender/run.sh tools/blender/heavy/gundeck.py [draft]"""
import math, random, sys
import hp_lib as hp, hv, parts as pt
from hv import *
DRAFT = 'draft' in sys.argv
WHITE, GREY, DARK, ORANGE, YEL, SD, ST, GALV, ARM, TEAL = 'M_paint_white', 'M_paint_grey', 'M_paint_dark', 'M_paint_orange', 'M_paint_yellow', 'M_steel_dark', 'M_steel', 'M_galv', 'M_armor', 'M_paint_teal'
D, T, UP, FWD = 7.0, 5.85, (0, 1, 0), (0, 0, -1)
COL = {c['name']: c for c in next(v for v in hp.layout()['cars'] if v['id'] == 'gundeck')['colliders']}
hp.reset(9); k = Kit(9)
floor = lambda x=0, z=0, y=D: k.at((x, y, z), normal=UP, up=FWD)                  # local x = right, y = forward, z = up
def on_deck(name, x, z, h, up=FWD, **o): k.decal(name, (x, D, z), h, normal=UP, up=up, **o)

# ── decking
TR = (1.48, 3.92, -14.0, 18.0)                                                   # trench opening including its coaming (x0, x1, z0, z1)
def course(x0, x1, z0, z1, holes=(), seed=0, step=3.0):
    """One strip of tread plates with its own seams. holes are (x0, x1, z0, z1)."""
    q = random.Random(seed); mats = {}
    def pick(x, y):
        key = (round(x, 2), round(y, 2)); mats.setdefault(key, q.choices(['M_tread', SD, 'M_rust', GREY], [90, 4, 3, 3])[0]); return mats[key]
    with floor(): pt.wall(k, x0, x1, -z1, -z0, 'M_tread', cols=9, rows=step, t=.05, z=-.05, thick=.004, gap=.014, holes=[(a, b, -d, -c) for a, b, c, d in holes], rivet=1.25, r=.02, rmat=SD, jitter=.3, alt=pick, seed=seed, grid=1.5, g=.2, merge=0)
def deck():
    HB = [(.9, 3.95, -22.02, -21.18), (3.95, 4.7, -29.0, -21.18)]; HH = [(-5.3, -3.9, 21.4, 23.2), (-5.3, -3.9, -10.4, -8.6)]; HJ = [(-3.4, -.95, -18.5, -16.6), (-.95, 1.48, -18.5, -16.6)]
    course(-5.88, -3.4, -32, 32, HH, 1); course(-3.4, -.95, -32, 32, HJ[:1], 2); course(-.95, 1.48, -32, 32, HJ[1:] + HB[:1], 3); course(1.48, 3.92, 18, 32, (), 4); course(1.48, 3.92, -32, -14, HB, 5); course(3.92, 6.0, -32, 32, HB[1:], 6); course(6.0, 7.98, -32, 32, (), 7); course(-7.72, -5.88, 28, 31.96, (), 8); course(-7.72, -5.88, -31.96, -28, (), 9)
    for x0, x1, z0, z1 in ((-7.95, 1.2, -31.95, -21.1), (-7.95, 1.2, -21.1, 31.95), (4.75, 7.95, -31.95, 31.95), (1.2, 4.75, 18.1, 31.95), (1.2, 4.75, -21.1, -14.1), (1.2, 4.75, -31.95, -29.1)): k.box(SD, (x1 - x0, .42, z1 - z0), ((x0 + x1) / 2, 6.62, (z0 + z1) / 2), ch=0)
    for x0, x1, z0, z1 in ((1.2, 3.9, -29.1, -22.1), (4.15, 4.75, -14.1, 18.1)): k.box(SD, (x1 - x0, .42, z1 - z0), ((x0 + x1) / 2, 6.62, (z0 + z1) / 2), ch=0)
    k.box(YEL, (.28, .06, 63.9), (-7.86, D - .03, 0), ch=.012); k.hazard((-7.86, D, 31.9), (-7.86, D, -31.9), .24, UP)      # open edge on the left
    # flush ammunition hatches
    for (x0, x1, z0, z1), n in zip(HH, ('explosive', 'explosive')):
        with floor((x0 + x1) / 2, (z0 + z1) / 2, D - .05):
            w, h = x1 - x0, z1 - z0; pt.framed(k, YEL, w - .16, h - .16, .07, .052, ch=.006)
            for s in (-1, 1): k.slab(DARK, w / 2 - .1, h - .18, .045, s * (w / 4 - .045), 0, 0, ch=.008, ring=.1); k.tube(ST, [(s * .14, -.12, .04), (s * .14, -.12, .062), (s * .14, .12, .062), (s * .14, .12, .04)], .011, 5); [k.cyl(SD, .022, .16, (s * (w / 2 - .1), y, .05), 'y', 8, .004) for y in (-h * .3, h * .3)]
            k.decal(n, (0, h * .32, .046), .22); k.decal('lbl_pinch', (-.32, -h * .3, .046), .18)
    # lowered blast deflector behind the lance: three hinged, heat-stained flaps
    with floor(-.96, -17.55, D - .05):
        pt.framed(k, SD, 4.72, 1.74, .08, .05, ch=.005)
        for i in range(3): x = (i - 1) * 1.575; k.slab('M_rust' if i == 1 else ST, 1.55, 1.7, .046, x, 0, 0, ch=.012, ring=.2, g=.15); [k.box(SD, (.05, 1.5, .012), (x + a, 0, .046), ch=.004, hide='k') for a in (-.5, 0, .5)]; [k.cyl(SD, .03, .3, (x + a, -.82, .035), 'x', 8, .005) for a in (-.45, .45)]
        k.hazard((-2.36, .93, .05), (2.36, .93, .05), .16, (0, 0, 1)); k.hazard((-2.36, -.93, .05), (2.36, -.93, .05), .16, (0, 0, 1)); k.decal('scorch', (.3, .2, .06), 2.6); k.decal('no_step', (-1.5, -.45, .06), .16)
    # tie-down pots, drains, lifting points
    for x, z in [(-4.6, 28.6), (-1.0, 28.6), (-4.6, 16.4), (.6, 16.4), (-4.6, 3.4), (.6, 3.4), (-4.6, -3.0), (.6, -9.6), (-4.4, -14.2), (.5, -14.9), (5.0, 21.4), (5.0, 15.6), (5.0, 3.0), (5.0, -8.0), (-4.6, -26.0), (.6, -29.4), (3.0, -30.6), (3.0, 24.0)]:
        with floor(x, z): k.lathe(SD, [(.15, .006), (.15, .012, 1), (.115, .012, 1), (.08, .004), (0, .002)], axis='z', n=12); k.box(ST, (.2, .028, .016), (0, 0, .012), ch=.004, hide='k'); k.box(ST, (.028, .2, .016), (0, 0, .012), ch=.004, hide='k')
    for z in (26.2, 12.4, 5.4, -1.6, -7.4, -15.6, -30.4):
        with floor(7.45, z): pt.framed(k, SD, .3, .5, .03, .014, ch=.003); k.quad('M_dark', (-.15, -.25, .003), (.15, -.25, .003), (.15, .25, .003), (-.15, .25, .003)); [k.box(ST, (.3, .018, .01), (0, y, .008), ch=0, hide='klr') for y in cuts(-.22, .22, .055)]
    # paint
    k.hazard((-5.62, D, 28), (-5.62, D, -28), .22, UP)
    for a, b, w, c, dash in (((-5.4, 28), (-5.4, -28), .07, 'yellow', None), ((1.3, 31), (1.3, 18.4), .1, 'white', None), ((1.3, -14.4), (1.3, -18.0), .1, 'white', None), ((4.1, 31), (4.1, 18.4), .1, 'white', None), ((-1.7, 30.4), (-1.7, -13), .12, 'white', (1.4, 1.2)), ((5.9, 25), (5.9, 12.4), .1, 'yellow', (1.0, .9)), ((5.9, 8.6), (5.9, -1.6), .1, 'yellow', (1.0, .9)), ((5.9, -5.4), (5.9, -15), .1, 'yellow', (1.0, .9)), ((-5.3, 24.2), (1.2, 24.2), .1, 'white', None), ((-5.3, -11.4), (1.2, -11.4), .1, 'white', None)): k.paint((a[0], D, a[1]), (b[0], D, b[1]), w, c, UP, dash)
    on_deck('num_02', -2.2, 27.2, 2.6); on_deck('bay_a', -3.3, 11.4, .8); on_deck('bay_b', -3.3, -2.0, .8); on_deck('max_load', .1, 22.6, .3); on_deck('haulage', 1.0, 30.9, .28); on_deck('target_ring', -.6, 13.0, 1.7)
    for z in (25.2, 9.2, -8.6): on_deck('arrow', .6, z, .62, up=(-1, 0, 0))
    for x, z, h in ((-4.0, -30.6, .3), (6.6, 19.0, .24), (6.6, -11.3, .24)): on_deck('keep_clear', x, z, h)
    for n, x, z, h, q in (('scorch', -4.4, 6.0, 2.8, 0), ('scorch', .2, -11.8, 2.2, 1), ('scorch', 5.2, -11.0, 2.4, 2), ('scorch', -3.0, 18.0, 2.0, 1), ('scorch', 5.0, 7.0, 1.8, 3), ('scorch', -4.6, -21.0, 3.0, 2), ('oil_1', -6.8, 12, 1.9, 0), ('oil_2', -6.7, -9, 2.2, 1), ('oil_1', -6.8, -20, 1.6, 2), ('oil_2', 5.6, -26.3, 1.6, 0), ('oil_1', 6.6, 24.4, 1.5, 1), ('oil_2', .2, 5.6, 1.4, 3), ('salt_patch', -2.6, 30.6, 2.4, 0), ('salt_patch', 6.6, 14.6, 2.2, 1), ('salt_patch', -.4, .4, 1.8, 2), ('salt_patch', 6.9, -20.2, 2.4, 3), ('salt_patch', -3.4, -28.0, 2.6, 1), ('salt_patch', -.2, 20.8, 1.8, 0)): on_deck(n, x, z, h, turn=q)

# ── rails and rack for the sliding battery (interface: rail tops at y 7.12, rack at x -6.8)
RX, RZ = (-7.45, -6.15), 27.5
def rails():
    k.box(SD, (1.84, .05, 56), (-6.8, D - .035, 0), ch=0); prof = [(-.13, 0), (.13, 0), (.13, .018), (.03, .036), (.022, .07), (.055, .082), (.055, .112), (.045, .12), (-.045, .12), (-.055, .112), (-.055, .082), (-.022, .07), (-.03, .036), (-.13, .018)]
    for x in RX:
        zs = [-RZ, -18.6, -9.1, .4, 9.6, 18.9, RZ]
        for a, b in zip(zs, zs[1:]):
            with k.at((x, D, b - .01), normal=FWD): k.prism(ST, prof, 0, b - a - .02, ch=0, back=True)
        for z in zs[1:-1]: [k.box(SD, (.022, .045, .62), (x + s * .036, D + .055, z), ch=.004) for s in (-1, 1)]
        for z in cuts(-27, 27, 1.35):                                            # chairs with clips
            k.box(SD, (.42, .022, .2), (x, D + .004, z), ch=0, hide='b'); [k.box(SD, (.075, .035, .09), (x + s * .115, D + .03, z), ch=0, hide='b') for s in (-1, 1)]
            with floor(x, z, D + .014): k.bolts(ST, [(-.17, 0, 0), (.17, 0, 0)], .018, .016, washer=False)
    k.box(SD, (.24, .05, 2 * RZ), (-6.8, D + .02, 0), ch=.006, hide='b'); P, F = [], []; w = .085                 # rack
    for i in range(int(2 * RZ / .25)): z = -RZ + .125 + i * .25; o = len(P); P += [(-6.8 - w, D + .045, z - .1), (-6.8 + w, D + .045, z - .1), (-6.8 + w, D + .045, z + .1), (-6.8 - w, D + .045, z + .1), (-6.8 - w, D + .1, z - .042), (-6.8 + w, D + .1, z - .042), (-6.8 + w, D + .1, z + .042), (-6.8 - w, D + .1, z + .042)]; F += [[o + j for j in f] for f in ([7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4])]
    k.add(ST, P, F, [1.0, .3, .3, 0, 0] * (len(F) // 5))
    for s in (-1, 1):                                                            # buffers at both ends, low enough to step over
        for x in RX:
            k.box(YEL, (.3, .14, .5), (x, D + .07, s * (RZ + .45)), ch=.03, hide='b'); k.cyl('M_rubber', .055, .12, (x, D + .085, s * (RZ + .14)), 'z', 12, .015); k.cyl(ST, .035, .2, (x, D + .085, s * (RZ + .22)), 'z', 8, 0)
        k.hazard((-7.7, D + .003, s * 28.5), (-5.9, D + .003, s * 28.5), .3, UP); k.tube('M_rubber', [(-5.95, D + .02, s * 28.2), (-6.4, D + .02, s * 28.1), (-6.5, D + .02, s * 27.7)], .03, 6, fillet=.15)
    pt.cable_tray(k, (-6.45, D - .012, 27.2), (-6.45, D - .012, -27.2), .2, SD, 3, rungs=1.4, seed=5)

# ── service trench
def trench():
    x0, x1, zb, zf = 1.6, 3.8, 18.0, -14.0; zs = cuts(14, -10, 1.2)
    k.box(SD, (2.9, .1, 32.3), (2.7, 5.42, 2), ch=0)
    pt.deck_grate(k, x0 + .01, x1 - .01, -10, 14, T, panel=1.2, support=False); [k.box(SD, (2.2, .1, .06), (2.7, T - .08, z), ch=0) for z in zs]
    for z0, z1, y0, y1 in ((18, 14, D, T), (-14, -10, D, T)):                    # ramps with cleats
        a, b = V((2.7, y0, z0)), V((2.7, y1, z1)); L = (b - a).length; n = V((0, 4.0, 1.15 * (-1 if z0 > z1 else 1))).normalized(); m = (a + b) / 2; up = (a - b).normalized()
        with k.at(m, normal=n, up=up):
            k.slab('M_walkway', 2.0, L - .02, .05, z=-.05, ch=.006, grid=.8); [k.box(YEL, (.09, L, .055), (s * 1.05, 0, -.026), ch=.008) for s in (-1, 1)]; [k.box(ST, (1.9, .035, .022), (0, y, .008), ch=.006, hide='k') for y in cuts(-L / 2 + .25, L / 2 - .25, .36)]; k.decal('salt_patch', (.3, -.6, .012), 1.5)
        k.hazard((1.6, D, z0 + (.14 if z0 > 0 else -.14)), (3.8, D, z0 + (.14 if z0 > 0 else -.14)), .22, UP)
    for s in (-1, 1):
        X = x0 if s < 0 else x1
        with k.at((X, 0, 0), normal=(-s, 0, 0)):                                 # wall facing into the trench; local x = z on the left wall, -z on the right
            L = (lambda z: -z) if s < 0 else (lambda z: z); a, b = sorted((L(18.02), L(-14.02))); ra, rb = sorted((L(13.9), L(-9.9)))
            for u0, u1 in ((a, ra), (rb, b)):                                    # plain plates beside the ramps
                with k.at((0, 0, -.03)): pt.wall(k, u0, u1, 5.6, 6.92, GREY, cols=1.4, rows=2, t=.022, thick=.004, rivet=.3, r=.013, seed=int(u0 * 3) + s, g=.2)
            k.quad(SD, (ra, 5.7, -.31), (rb, 5.7, -.31), (rb, 6.95, -.31), (ra, 6.95, -.31), g=.25); k.quad(SD, (rb, 6.93, 0), (ra, 6.93, 0), (ra, 6.93, -.31), (rb, 6.93, -.31), g=.3)
            ribs = cuts(ra, rb, 1.5)
            for i, u in enumerate(ribs): k.box(GREY, (.1, 1.12, .3), (u, 6.37, -.15), ch=.012, hide='kb'); k.box(SD, (.26, .05, .3), (u, 5.9, -.15), ch=.008, hide='kb')
            k.box(YEL, (b - a, .1, .1), ((a + b) / 2, 6.95, -.05), ch=.012); k.box(SD, (rb - ra, .1, .035), ((ra + rb) / 2, 5.88, -.012), ch=.008, hide='k')
            for u0, u1 in zip(ribs, ribs[1:]): k.quad(SD, (u0, 5.9, 0), (u1, 5.9, 0), (u1, 5.9, -.31), (u0, 5.9, -.31), g=.5)        # sill of each niche
            q = random.Random(20 + s)
            for y, r, m, z in ((6.03, .07, GALV, -.17), (6.21, .05, 'M_rust' if s > 0 else 'M_copper', -.19), (6.36, .04, GALV, -.2)): pt.pipe(k, m, [(ra + .06, y, z), (rb - .06, y, z)], r, 8, flanges=(3.6 + s, 11.2, 18.4 + s) if r > .045 else (), clamps=[(u - ra) for u in ribs[1:-1:3]], fmat=SD)
            pt.cables(k, [(ra + .1, 6.66, -.18)] + [(lerp(ra, rb, t), 6.66 + q.uniform(-.03, .02), -.18) for t in (.12, .25, .38, .5, .63, .76, .88)] + [(rb - .1, 6.66, -.18)], 6, .02, .05, seed=3 + s, fillet=.05); k.box(SD, (rb - ra, .02, .24), ((ra + rb) / 2, 6.575, -.18), ch=0)
            for i in range(len(ribs) - 1):
                u = (ribs[i] + ribs[i + 1]) / 2; p = (i * 7 + (s > 0) * 3) % 8
                if p == 1:
                    with k.at((u, 6.42, -.27)): pt.jbox(k, .5, .4, .2, TEAL if i % 2 else GREY, 2, L=.3); k.decal('lbl_voltage', (0, 0, .215), .2)
                elif p == 3:
                    with k.at((u, 6.24, -.13)): pt.valve(k, .1, 'M_paint_red', .09)
                    with k.at((u + .34, 6.42, -.2)): pt.gauge(k, .07)
                elif p == 5: k.slab(DARK, 1.2, .5, .03, u, 6.38, -.1, ch=.008, ring=.1); k.decal('lbl_pressure', (u, 6.4, -.068), .24); k.bolts(ST, [(u + a_ * .54, 6.38 + b_ * .2, -.07) for a_ in (-1, 1) for b_ in (-1, 1)], .014, .01, washer=False)
                if p in (0, 4):
                    with k.at((u, 6.84, -.06), normal=(0, -.75, .7)): pt.marker_lamp(k, .55, .07); k.light((0, 0, .05), (0, 0, 1), 'amber', .9, 1.0, light=.7)
            for u, n in ((ra + 2.2, 'leak_oil_2'), (ra + 9.4, 'leak_rust_1'), (rb - 5.1, 'leak_rust_2')): k.decal(n, (u, 6.45, -.305), .7, .4)
    k.emit('steam', (3.5, 6.2, 8.6), 'trench_1', every=7, scale=.5, dir=[-.6, .8, 0]); k.emit('steam', (1.9, 6.1, -4.2), 'trench_2', every=9, scale=.5, dir=[.6, .8, 0])

# ── armoured bulwarks
def bulwark(i, x, z, art):
    """2.8 x 1.2 x 0.7 m. A thick shell-proof slab faces the enemy (-Z); behind it ribs, shelves and a full-depth ledge to crouch under."""
    q = random.Random(i); W, H, DD = 2.8, 1.2, .7; hx = W / 2
    with k.at((x, D, z)):
        k.box(SD, (W - .05, H - .08, .2), (0, (H - .08) / 2, -.09), ch=0, hide='tbk'); k.box(DARK, (W, .13, DD), (0, H - .065, 0), ch=.03); k.box('M_rubber', (W - .3, .02, DD - .24), (0, H + .006, 0), ch=.008, hide='b')
        for s in (-1, 1): k.hazard((-s * (hx - .06), H - .065, s * (DD / 2 + .002)), (s * (hx - .06), H - .065, s * (DD / 2 + .002)), .1, (0, 0, s))
        with k.at((0, 0, -.17), normal=FWD):                                    # the slab with applique plates, dents and scars
            k.prism(ARM, [(-hx + .08, .02), (hx - .08, .02), (hx, .14), (hx, H - .13), (-hx, H - .13), (-hx, .14)], 0, .15, ch=.04, ring=.16, g=.05)
            for j, (a, b) in enumerate(((-.93, .84), (0, .9), (.93, .84))): k.slab([ARM, GREY, ARM, ORANGE][(i + j) % 4], b, .74, .035, a, .56, .15, ch=.014, ring=.12, g=q.uniform(0, .2)); k.bolts(ST, [(a + u * (b / 2 - .07), .56 + v * .3, .185) for u in (-1, 1) for v in (-1, 1)], .028, .022, washer=False)
            for u in (-hx + .035, hx - .035): k.box(ARM, (.07, .8, .05), (u, .58, .16), ch=.012, hide='k')
            k.decal(art[0], (.93, .56, .187), fit(art[0], .7, .3)); k.decal('scorch', (q.uniform(-1, .4), .6, .189), q.uniform(.6, 1.0)); k.decal('leak_rust_1', (-.4, .5, .188), .7, .4)
            with k.fine(): [k.lathe(ST, [(.05, .004), (.034, .014, 1), (.018, -.004), (0, -.01)], (q.uniform(-1.2, 1.2), q.uniform(.3, .85), .186), axis='z', n=7) for _ in range(4)]
        ribs = [-hx + .05, -.7, 0, .7, hx - .05]
        for a in ribs: k.box(DARK, (.1, H - .13, .34), (a, (H - .13) / 2, .18), ch=.016, hide='tbk')
        for j, (a, b) in enumerate(zip(ribs, ribs[1:])):                        # recessed bays, pale so they read in the shade
            m, w = (a + b) / 2, b - a - .1
            with k.at((m, 0, .2), normal=(0, 0, 1)):
                k.slab([WHITE, WHITE, TEAL, WHITE, GREY][(i * 2 + j) % 5], w, .9, .02, 0, .6, 0, ch=.004, ring=.1, g=q.uniform(0, .1)); k.box(SD, (w, .05, .13), (0, .2, .075), ch=.01, hide='klr'); p = (i + j) % 4
                if p == 0: k.decal(art[1], (0, .66, .022), fit(art[1], w * .84, .34))
                elif p == 1: k.box(GREY, (w * .74, .26, .1), (0, .36, .07), ch=.02); k.box(SD, (w * .5, .03, .03), (0, .42, .13), ch=0); k.decal('explosive', (0, .34, .122), .08); k.decal('serial_3', (0, .8, .022), .05)
                elif p == 2: k.decal('num_02', (0, .7, .022), .3); k.tube('M_rubber', [(-w * .3, .24, .1), (-w * .3, .46, .06), (0, .5, .06), (w * .3, .42, .06), (w * .3, .24, .1)], .02, 6, fillet=.08)
                else: k.box('M_paint_red', (.14, .44, .1), (-w * .22, .48, .07), ch=.03); k.decal('lbl_robot', (w * .16, .66, .022), .17)
                k.decal('leak_rust_2', (w * .2, .74, .024), .55, .28)
        k.box(YEL, (W, .1, .05), (0, .09, .335), ch=.012, hide='k'); k.box(SD, (W + .04, .03, DD + .05), (0, .012, 0), ch=.005, hide='b')
        with k.at((0, .028, 0), normal=UP, up=FWD): k.bolts(ST, [((a + b) / 2 + e, -.29, 0) for a, b in zip(ribs, ribs[1:]) for e in (-.16, .16)], .024, .02)

# ── rail-lance plinth, busbars and capacitor banks
PX, PZ = -1.4, -21.5
def lance():
    n = 72; R = 2.4; ang = [TAU * i / n for i in range(n)]
    with k.at((PX, D, PZ)):
        k.lathe(SD, [(R + .03, 0), (R + .03, .05, 1), (R, .07, 1), (R - .03, .09), (R - .03, .17)], n=48); k.lathe(ARM, [(R - .13, .17), (R - .13, .36), (R - .16, .39, 1), (R - .3, .4, 1), (R - .3, .392)], n=48)
        P, F, E = [], [], []                                                     # ring gear
        for i in range(n):
            a = TAU * i / n; h = TAU / n; o = len(P)
            for y in (.17, .345): P += [((R - .14) * math.cos(a - h * .36), y, (R - .14) * math.sin(a - h * .36)), ((R - .0) * math.cos(a - h * .17), y, R * math.sin(a - h * .17)), (R * math.cos(a + h * .17), y, R * math.sin(a + h * .17)), ((R - .14) * math.cos(a + h * .36), y, (R - .14) * math.sin(a + h * .36))]
            F += [[o + 1, o, o + 4, o + 5], [o + 2, o + 1, o + 5, o + 6], [o + 3, o + 2, o + 6, o + 7], [o + 7, o + 6, o + 5, o + 4]]; E += [.2, 1, .2, .6]
        k.add(ST, P, F, E); k.lathe('M_tread', [(R - .3, .392), (1.32, .392)], n=36); k.lathe(DARK, [(1.32, .392), (1.32, .4, 1), (1.18, .4, 1), (1.18, .385), (1.12, .385), (1.12, .398, 1), (0, .398)], n=36)
        with k.at((0, .4, 0), normal=UP, up=FWD): k.bolts(ST, [(2.17 * math.cos(a), 2.17 * math.sin(a), 0) for a in ang[::3]], .034, .022, washer=False); k.bolts(ST, [(1.25 * math.cos(a), 1.25 * math.sin(a), 0) for a in ang[::4]], .026, .02, washer=False)
        for i in range(24):                                                      # hazard ring painted on the deck
            a, b = TAU * i / 24, TAU * (i + 1) / 24; r0, r1 = 2.5, 2.76; k.dquad('hazard', [(r * math.cos(q), .006, r * math.sin(q)) for r, q in ((r0, b), (r0, a), (r1, a), (r1, b))], u=((i % 6) / 6 * .9, (i % 6 + 1) / 6 * .9))
        for a in (35, 155, 275): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); k.decal('lbl_pinch', (1.8 * c, .394, 1.8 * s), .24, normal=UP, up=(-c, 0, -s))
        with k.at((R - .03, .2, 0), normal=(1, 0, 0)): k.box(ORANGE, (.9, .3, .06), (0, 0, .02), ch=.02, hide='k'); k.decal('lbl_voltage', (.26, 0, .051), .2); [k.cyl('M_copper', .035, .05, (x, 0, .05), 'z', 10, .006) for x in (-.32, -.18, -.04)]
    # busbars in a grated floor duct from the banks to the plinth
    k.box(SD, (3.1, .02, .9), (2.45, 6.83, -21.6), ch=0); k.box(SD, (.8, .02, 7.9), (4.32, 6.83, -25.1), ch=0)
    for x0, x1, z0, z1 in ((.95, 3.95, -21.18, -21.18), (.95, 3.95, -22.02, -22.02), (3.95, 3.95, -22.02, -29.0), (4.7, 4.7, -21.18, -29.0), (3.95, 4.7, -29.0, -29.0), (3.95, 4.7, -21.18, -21.18)): k.box(YEL, (abs(x1 - x0) + .05, .18, abs(z1 - z0) + .05), ((x0 + x1) / 2, D - .09, (z0 + z1) / 2), ch=.008)
    for i, o in enumerate((-.21, 0, .21)):
        k.box('M_copper', (4.32 + o - .95, .04, .13), ((4.32 + o + .95) / 2, 6.935, -21.6 - o), ch=.006, hide='b'); k.box('M_copper', (.13, .04, 7.2 - o), (4.32 + o, 6.935, -21.6 - o - (7.2 - o) / 2), ch=.006, hide='b')
        for x in (1.4, 2.2, 3.0, 3.7): k.cyl(WHITE, .045, .06, (x, 6.865, -21.6 - o), 'y', 8, .01)
        for z in cuts(-23, -28.4, 1.3): k.cyl(WHITE, .045, .06, (4.32 + o, 6.865, z), 'y', 8, .01)
    for x in cuts(1.05, 3.85, .15): k.box(GALV, (.012, .03, .86), (x, D - .016, -21.6), ch=0, hide='bfk')
    for z in cuts(-21.28, -28.9, .15): k.box(GALV, (.76, .03, .012), (4.325, D - .016, z), ch=0, hide='blr')
    for x in (1.9, 2.95): k.box(GALV, (.05, .036, .86), (x, D - .017, -21.6), ch=0, hide='b')
    for z in (-23.1, -25.0, -26.9): k.box(GALV, (.76, .036, .05), (4.325, D - .017, z), ch=0, hide='b')
    on_deck('lbl_voltage', 2.5, -22.4, .3); on_deck('lbl_voltage', 3.6, -26.4, .3, up=(1, 0, 0))
def capacitor(z, i):
    """1.6 x 2.2 x 1.6 m cage of four cans with ceramic insulators and copper on top."""
    with k.at((5.6, D, z)):
        for x in (-1, 1):
            for w in (-1, 1): k.box(DARK, (.1, 2.2, .1), (x * .75, 1.1, w * .75), ch=.012, hide='b')
        for y, h in ((.07, .14), (.98, .07), (2.16, .08)):
            for s in (-1, 1): k.box(DARK, (1.42, h, .08), (0, y, s * .75), ch=.01); k.box(DARK, (.08, h, 1.42), (s * .75, y, 0), ch=.01)
        k.box(SD, (1.5, .06, 1.5), (0, .17, 0), ch=.01)
        with k.at((0, 2.16, 0), normal=UP, up=FWD): [k.slab('M_walkway', .72, 1.44, .03, x, 0, 0, ch=.006, ring=.12) for x in (-.37, .37)]; k.decal('no_step', (0, -.45, .034), .16)
        for x in (-1, 1):
            for w in (-1, 1):
                with k.at((x * .355, .2, w * .355)):
                    k.lathe(TEAL if (i + x + w) % 4 else WHITE, [(.33, 0), (.33, .04, 1), (.315, .06), (.315, .5), (.325, .52, 1), (.325, .56, 1), (.315, .58), (.315, 1.28), (.33, 1.3, 1), (.33, 1.36, 1), (.27, 1.4), (.1, 1.42)], n=16); k.lathe('M_glow_cyan', [(.322, .94), (.322, .99)], n=16)
                    k.lathe(WHITE, [(.1, 1.42), (.1, 1.45), (.075, 1.47), (.1, 1.5), (.075, 1.53), (.1, 1.56), (.075, 1.59), (.05, 1.62), (.05, 1.7)], n=8); k.cyl('M_copper', .07, .05, (0, 1.72, 0), 'y', 10, .008)
        for w in (-1, 1): k.box('M_copper', (1.1, .1, .045), (0, 1.98, w * .355), ch=.008)
        k.box('M_copper', (.05, .12, .8), (-.47, 2.0, 0), ch=.008); [k.tube('M_copper', [(-.47, 2.0, o), (-.66, 2.0, o), (-.69, 1.85, o), (-.69, .1, o)], .03, 6, fillet=.08) for o in (-.2, 0, .2)]; [k.box(WHITE, (.1, .05, .56), (-.7, y, 0), ch=.01) for y in (.45, 1.25)]
        for s, a in ((1, 0), (-1, 1)):                                           # mesh screens on the long faces, sign plates
            with k.at((0, 0, s * .775), normal=(0, 0, s)):
                for x in cuts(-.68, .68, .115): k.box(GALV, (.008, .84, .006), (x, .56, 0), ch=0, hide='tbk')
                for y in cuts(.17, .94, .115): k.box(GALV, (1.4, .008, .006), (0, y, 0), ch=0, hide='lrk')
                k.slab(YEL, .6, .4, .014, .3, 1.58, 0, ch=.004); k.decal('lbl_voltage', (.3, 1.58, .015), .32); k.box(DARK, (1.4, .05, .03), (0, 1.36, 0), ch=.006); k.box(DARK, (1.4, .05, .03), (0, 1.8, 0), ch=.006)
        with k.at((.79, 0, 0), normal=(1, 0, 0)): pt.panel(k, GREY, 1.36, 1.02, .02, 0, 1.5, 0, pitch=.3, r=.013); k.decal('serial_1', (0, 1.8, .022), .07); pt.panel(k, GREY, 1.36, .74, .02, 0, .54, 0, pitch=.3, r=.013); k.decal('leak_rust_2', (.3, 1.5, .024), .8, .4)
        with k.at((-.78, 1.6, .55), normal=(-1, 0, 0)): k.box(DARK, (.28, .36, .06), (0, 0, 0), ch=.012); k.slab('M_glow_cyan', .16, .05, .008, 0, .1, .03, ch=.002); k.light((0, .1, .08), (0, 0, 1), 'cyan', .8, .9, light=.6); [k.cyl(ST, .018, .03, (x, -.06, .04), 'z', 6, 0) for x in (-.07, 0, .07)]

# ── gunnery hut (3.0 x 3.0 x 4.4 m)
def hut():
    c, (w, h, d) = COL['hut']['c'], COL['hut']['s']; x, z = c[0], c[2]
    with k.at((x, D, z)):
        k.box(SD, (w - .1, h - .1, d - .1), (0, h / 2, 0), ch=0)
        for sx in (-1, 1):
            for sz in (-1, 1): k.box(DARK, (.16, h, .16), (sx * (w / 2 - .06), h / 2, sz * (d / 2 - .06)), ch=.03, hide='b')
        for sx in (-1, 1): k.box(DARK, (.1, .14, d - .2), (sx * (w / 2 - .03), h - .07, 0), ch=.02); k.box(DARK, (.1, .16, d - .2), (sx * (w / 2 - .03), .08, 0), ch=.02)
        for sz in (-1, 1): k.box(DARK, (w - .2, .14, .1), (0, h - .07, sz * (d / 2 - .03)), ch=.02); k.box(DARK, (w - .2, .16, .1), (0, .08, sz * (d / 2 - .03)), ch=.02)
        def window(u, v, a, b, shut=True):                                       # armoured window with a raised shutter
            pt.framed(k, DARK, a, b, .07, .05, ch=.012); k.slab('M_glass', a, b, .008, u * 0, 0, 0, ch=0); [k.box(DARK, (.05, b, .04), (t, 0, .015), ch=.008, hide='k') for t in cuts(-a / 2, a / 2, .8)[1:-1]]
            if shut:
                with k.at((0, b / 2 + .1, .05), rot=(62, 0, 0)): k.box(ARM, (a + .1, .05, b * .9), (0, .02, b * .45), ch=.014); [k.box(SD, (.06, .02, b * .8), (t, .05, b * .45), ch=.004) for t in (-a * .35, a * .35)]
                [k.cyl(SD, .03, .16, (t, b / 2 + .1, .04), 'x', 8, .005) for t in (-a * .38, a * .38)]
        def skin(W, holes, seed, m=WHITE): pt.wall(k, -W / 2 + .1, W / 2 - .1, .16, h - .14, m, cols=1.0, rows=1.2, t=.018, thick=.006, rivet=.26, r=.014, holes=holes, seed=seed, g=.15, alt=lambda a, b: ORANGE if b > 2.42 else DARK if b < .72 else None, ys=[.16, .72, 1.42, 2.42, h - .14])
        with k.at((0, 0, -d / 2 + .03), normal=FWD):                             # front, towards the enemy
            skin(w, [(-1.2, 1.2, 1.42, 2.42)], 1)
            with k.at((0, 1.92, 0)): window(0, 0, 2.2, .84)
            k.decal('num_02', (-.62, 1.07, .025), .5); k.decal('leak_rust_1', (.8, .95, .025), .8, .5); k.decal('lbl_robot', (.7, 1.08, .025), .3)
        with k.at((-w / 2 + .03, 0, 0), normal=(-1, 0, 0)):                      # left side with the door; local x = z
            skin(d, [(.45, 1.45, .16, 2.42), (-1.45, -.45, 1.42, 2.42)], 2)
            with k.at((.95, .1, -.01)): pt.door(k, .86, 2.02, ORANGE, DARK, t=.03)
            with k.at((-.95, 1.92, 0)): window(0, 0, .84, .84)
            k.box(DARK, (1.2, .05, .34), (.95, 2.5, .17), ch=.012); k.decal('breaker', (-.95, 1.1, .025), .24); k.decal('hazard_short', (-.95, .44, .025), .2, 1.4)
            with k.at((.95, 2.62, .02)): pt.marker_lamp(k, .3, .1); k.light((0, -.02, .1), (0, -.4, 1), 'amber', 1.0, 1.5, light=1)
            with k.at((.2, 1.32, .02)): k.box('M_paint_red', (.2, .32, .05), (0, 0, .025), ch=.012, hide='k'); k.box(ST, (.04, .12, .03), (0, 0, .06), ch=.006, hide='k')
        with k.at((0, 0, d / 2 - .03), normal=(0, 0, 1)):                        # rear
            skin(w, [(-.55, .75, .72, 1.42)], 3)
            with k.at((.1, 1.07, 0)): pt.louvre(k, 1.16, .56, 5, .1, fmat=DARK, fw=.06, t=.04, recess=.05)
            k.decal('unit', (0, 2.05, .025), .22); k.decal('lbl_plain', (-.95, 1.9, .025), .26); k.decal('leak_salt_1', (.9, 1.9, .026), .8, .4)
        with k.at((w / 2 - .03, 0, 0), normal=(1, 0, 0)):                        # right side
            skin(d, [(-1.5, -.6, 1.42, 2.42)], 4)
            with k.at((-1.05, 1.92, 0)): window(0, 0, .74, .84, False)
            pt.pipe(k, GALV, [(1.6, .1, .03), (1.6, 2.9, .03)], .03, 6); pt.pipe(k, GALV, [(1.45, .1, .03), (1.45, 2.2, .03)], .022, 6); k.decal('service', (.6, 1.1, .025), .1); k.decal('leak_rust_2', (.4, 1.9, .026), 1.0, .5)
        with k.at((0, h, 0), normal=UP, up=FWD): pt.wall(k, -w / 2 + .02, w / 2 - .02, -d / 2 + .02, d / 2 - .02, WHITE, cols=1.5, rows=1.5, t=.02, z=-.02, rivet=.4, r=.013, seed=6, g=.3); k.hazard((-w / 2 + .1, d / 2 - .1, .01), (w / 2 - .1, d / 2 - .1, .01), .1, (0, 0, 1))
        with k.at((.55, h, 1.2)):                                                # cooler, aerials, searchlight and cable drop on the roof
            k.box(GREY, (1.3, .62, 1.0), (0, .39, 0), ch=.03); [k.box(SD, (.1, .1, 1.0), (a, .05, 0), ch=0) for a in (-.45, .45)]; k.lathe(SD, [(.4, .7), (.4, .76, 1), (.36, .76, 1), (.36, .7)], n=20); k.cyl('M_dark', .36, .01, (0, .705, 0), 'y', 16, 0, hide='a')
            with k.at((-.65, .4, 0), normal=(-1, 0, 0)): pt.louvre(k, .8, .4, 5, .05, fmat=GREY, fw=.04, t=.03)
        with k.at((-1.1, h, 1.7)): pt.whip(k, 3.4, .014, lean=(.05, .2))
        with k.at((1.15, h, -.4)): pt.whip(k, 2.4, .012, lean=(-.05, .15))
        with k.at((-.9, h, -1.5)): k.cyl(DARK, .06, .5, (0, .25, 0), 'y', 10, 0, hide='a')
        with k.at((-.9, h + .72, -1.62), normal=(-.3, -.15, -1)): pt.flood(k, .26, .26); pt.lamp_yoke(k, .26); k.light((0, 0, .08), (0, 0, 1), 'white', 1.6, 3)
        with k.at((.9, h, -1.7)): pt.beacon(k, .09, .2); k.light((0, .16, 0), None, 'amber', 1.3, 2.0, 0, kind='beacon')
        pt.pipe(k, SD, [(1.2, h + .04, .6), (1.2, h + .04, -.9), (1.44, h + .04, -.9), (1.52, h - .1, -.9), (1.52, .1, -.9)], .035, 6)

# ── right edge: railing, blast panels, ammunition hoists, light masts
def right_edge():
    x = 7.88; blast = [(31.9, 24.6), (12.6, 8.4), (-1.5, -5.5), (-15.4, -19.4), (-24.0, -31.9)]; gates = [(23.0, 20.0), (-13.0, -15.4)]; z = 31.9
    for a, b in sorted(blast + gates, reverse=True):
        if z - a > .4: pt.railing(k, (x, D, z), (x, D, a), 1.05, 1.5)
        z = b
        if (a, b) in gates: pt.railing(k, (x, D, a), (x, D, b), 1.05, 1.5, 'M_paint_red', mid=2, toe=False); k.hazard((7.7, D, a), (7.7, D, b), .18, UP); continue
        n = max(1, round((a - b) / 2.05))
        for i in range(n):
            u0, u1 = lerp(a, b, i / n), lerp(a, b, (i + 1) / n); L = u0 - u1; c = (u0 + u1) / 2
            with k.at((x, D, c), normal=(-1, 0, 0)): k.prism(ARM, [(-L / 2 + .015, .02), (L / 2 - .015, .02), (L / 2 - .015, .93), (L / 2 - .13, 1.05), (-L / 2 + .13, 1.05), (-L / 2 + .015, .93)], -.055, .055, ch=.02, back=True, back_ch=True, ring=.12); k.box(DARK, (.1, .98, .03), (0, .5, .06), ch=.008, hide='k'); k.bolts(ST, [(s * (L / 2 - .12), y, .055) for s in (-1, 1) for y in (.18, .82)], .024, .02, washer=False); (i + int(a)) % 2 and k.hazard((-L / 2 + .1, .13, .056), (L / 2 - .1, .13, .056), .12, (0, 0, 1)); i == 0 and k.decal('leak_rust_2', (.4, .6, .058), .6, .35)
            with k.at((x, D, c), normal=(1, 0, 0)): [pt.gusset(k, DARK, (s * L * .3, -.06, .055), (s * L * .3, -.06, .12), (s * L * .3, .7, .055), .05) for s in (-1, 1)]; k.decal('scorch', (.2, .5, .058), .8) if i % 2 else k.decal('meridian', (0, .55, .058), .24)
    if -31.9 < z - .4: pt.railing(k, (x, D, z), (x, D, -31.9), 1.05, 1.5)
def hoist(z, seed):
    """Ammunition lift climbing the outside of the hull, standing at deck height with shells in the cradle."""
    with k.at((8.05, D, z), normal=(1, 0, 0)):                                   # local x = -z, y up, z outboard
        for s in (-1, 1):
            pt.channel(k, ORANGE, (s * .78, -1.7, .75), (s * .78, 3.1, .75), .14, .2, .02, up=(0, 0, 1), side=-s); pt.bar(k, DARK, (s * .78, -.35, .02), (s * .78, -.35, .68), .1, .12, .01); pt.bar(k, DARK, (s * .78, -.05, .04), (s * .78, 1.45, .7), .07, .09, .008)
            pt.gusset(k, DARK, (s * .78, -.4, .02), (s * .78, -.4, .64), (s * .78, -1.1, .02), .04)
        for y in (-1.5, -.6): k.box(ORANGE, (1.5, .1, .1), (0, y, .8), ch=.012)
        k.box(ORANGE, (1.9, .3, .34), (0, 3.1, .75), ch=.03); k.cyl(DARK, .2, .5, (.3, 3.42, .75), 'x', 16, .02); k.box(GREY, (.44, .34, .4), (-.35, 3.42, .75), ch=.03); k.cyl(SD, .16, .1, (0, 2.94, .75), 'x', 16, .01); k.decal('max_load', (0, 3.1, .922), .11)
        k.box(DARK, (1.5, .7, .04), (0, -1.05, .98), ch=.01); k.hazard((-.7, -1.05, 1.002), (.7, -1.05, 1.002), .4, (0, 0, 1)); pt.cables(k, [(.95, 3.0, .6), (.95, 1.0, .55), (.95, -1.2, .5)], 3, .018, .03, seed=seed)
        with k.at((.98, 1.35, .25)): pt.jbox(k, .3, .42, .14, YEL, 2, L=1.2); [k.cyl(c, .03, .03, (0, y, .16), 'z', 8, .005) for c, y in (('M_paint_red', .1), (ST, 0), (ST, -.1))]
        with k.at((-.62, 2.75, .6), normal=(0, -.6, -1)): pt.flood(k, .12, .14, visor=False); k.light((0, 0, .05), (0, 0, 1), 'white', 1.0, 1.8, light=1)
def cradle(z, i, root):
    """Shell cradle hanging from the hoist; its origin is the sheave."""
    c = Kit(i); [c.tube(SD, [(x, 0, 0), (x, -1.86, 0)], .011, 4, caps=False) for x in (-.04, .04)]; c.box(YEL, (.24, .2, .12), (0, -1.94, 0), ch=.02); y0 = -2.98
    c.box(DARK, (1.3, .08, .8), (0, y0, 0), ch=.015); [c.box(YEL, (.05, .95, .05), (x, y0 + .5, y), ch=0, hide='b') for x in (-.62, .62) for y in (-.33, .33)]; [c.box(YEL, (1.28, .05, .05), (0, y0 + .96, y), ch=0) for y in (-.33, .33)]; [c.box(YEL, (.05, .05, .62), (x, y0 + .96, 0), ch=0) for x in (-.62, 0, .62)]
    for a, sx in enumerate((-.42, -.14, .14, .42)):
        for b, sy in enumerate((-.15, .15)):
            if (a, b) == (2, 0) and i: continue
            c.lathe('M_brass', [(.1, 0), (.11, .02, 1), (.11, .04), (.1, .05), (.1, .5), (.088, .56)], (sx, y0 + .04, sy), n=9); c.lathe(DARK, [(.086, .56), (.086, .64), (.05, .82), (0, .92)], (sx, y0 + .04, sy), n=9); c.lathe(YEL, [(.0895, .6), (.0895, .635)], (sx, y0 + .04, sy), n=9)
    c.node(f'SWING_cradle_{i + 1}', parent=root, extras={'length': 2.9, 'limit': .07, 'gain': .5}, xf=frame((8.8, D + 2.94, z), (1, 0, 0)))
def fender(z, i, root):
    """Tyre hung on chains over the open side."""
    r = .42 + .05 * (z % 2); t = Kit(i)
    with t.at((0, -r * 1.5, 0)): pt.tyre_fender(t, r, .24)
    t.node(f'SWING_tyre_{i + 1}', parent=root, extras={'length': .7, 'limit': .16, 'gain': .7}, xf=frame((-8.13, 6.92, z), (-1, 0, 0)))
def mast(z, h=6.6, seed=0, x=8.32):
    """Light mast bolted to the deck edge, lamps turned to the deck."""
    s = 1 if x > 0 else -1; q = random.Random(seed)
    with k.flip('x', s < 0):
        x = abs(x); k.box(DARK, (.36, .55, .42), (x - .12, 6.72, z), ch=.03); k.box(DARK, (.5, .06, .5), (x, 7.02, z), ch=.01); [pt.gusset(k, DARK, (x, 7.05, z + a), (x, 7.05, z + a * 2.6), (x, 7.7, z + a), .04) for a in (-.09, .09)]
        k.cyl(GALV, .1, 2.6, (x, 8.3, z), 'y', 12, .01, r2=.085); k.cyl(DARK, .12, .1, (x, 9.62, z), 'y', 12, .015); k.cyl(GALV, .078, h - 2.7, (x, 9.6 + (h - 2.7) / 2, z), 'y', 10, .008, r2=.055)
        for i in range(int((h - 1.4) / .34)): y = 7.9 + i * .34; a = 1 if i % 2 else -1; k.tube(SD, [(x, y, z), (x, y, z + a * .22)], .012, 4)
        top = 7 + h; k.box(DARK, (.12, .12, 2.0), (x - .02, top - .1, z), ch=.015); k.box(DARK, (.12, .12, 1.5), (x - .02, top - .85, z), ch=.015); [pt.bar(k, DARK, (x, top - .85, z + a * .1), (x, top - .16, z + a * .8), .05, .05) for a in (-1, 1)]
        for y, zz, tilt in ((top + .16, -.72, .62), (top + .16, 0, .75), (top + .16, .72, .62), (top - .58, -.5, .85), (top - .58, .5, .85)):
            with k.at((x - .12, y, z + zz), normal=(-1, -tilt, zz * .35)): pt.flood(k, .2, .2, square=True); k.light((0, 0, .05), (0, 0, 1), 'white', 1.2, 2.4)
        with k.at((x - .1, 8.5, z), normal=(-1, 0, 0)): pt.jbox(k, .3, .4, .14, GREY, 1, label='lbl_voltage', L=.9)
        pt.cables(k, [(x + .1, 7.1, z + .08), (x + .1, 9.6, z + .08), (x + .06, top - .2, z + .04)], 2, .016, .02, seed=seed)
        with k.at((x, top + .02, z + 1.0)): pt.beacon(k, .06, .14, 'M_glow_amber'); k.light((0, .1, 0), None, 'amber', .9, 1.6, 0, kind='blink')

# ── deck edges
def edges():
    for s in (-1, 1):
        with k.flip('x', s < 0):
            pt.channel(k, DARK, (7.98, 6.7, 31.95), (7.98, 6.7, -31.95), .12, .6, .03, side=1); skip = [21.5, -14.0] if s > 0 else []
            for z in cuts(31.6, -31.6, 1.05):
                if all(abs(z - q) > .9 for q in skip): k.box(DARK, (.1, .54, .045), (8.04, 6.7, z), ch=0, hide='l')
            with k.fine(): k.tube(GALV, [(8.05, 6.86, 31.5), (8.05, 6.86, -31.5)], .03, 6); k.tube('M_rubber', [(8.05, 6.52, 31.5), (8.05, 6.52, -31.5)], .022, 5); k.tube('M_rust', [(8.05, 6.6, 31.5), (8.05, 6.6, -31.5)], .02, 5)
            for z in (29.5, 18.0, 6.0, -6.0, -18.0, -29.5):
                with k.at((8.11, 6.7, z), normal=(1, 0, 0)): k.box(DARK, (.4, .22, .04), (0, 0, -.02), ch=.008); pt.marker_lamp(k, .28, .1); k.light((0, 0, .05), (0, 0, 1), 'amber', .7, 1.1)
            for z, n, h in ((24.6, 'num_02', .44), (-19.4 if s > 0 else -21.0, 'num_02', .44), (14.8, 'haulage', .22)):
                L = h * hp.DECALS['rects'][n][2] / hp.DECALS['rects'][n][3] + .5
                with k.at((8.1, 6.7, z), normal=(1, 0, 0)): k.slab(ORANGE if n == 'num_02' else DARK, L, .54, .025, ch=.008, ring=.1); k.decal(n, (0, 0, .025), h)
            for z in (27, 13.0, 3.2 if s < 0 else -3.0, -8.2, -20.4, -27.6): k.decal('leak_rust_1' if z > 0 else 'leak_rust_2', (8.125, 6.55, z), .55, .3, normal=(1, 0, 0))
    for s in (-1, 1):
        pt.channel(k, DARK, (-8, 6.7, s * 31.98), (8, 6.7, s * 31.98), .1, .6, .03, side=-s); k.box(YEL, (15.9, .06, .2), (0, D - .03, s * 31.9), ch=.012); k.hazard((-7.9, D, s * 31.88), (7.9, D, s * 31.88), .17, UP)
        with k.at((0, 6.7, s * 32.06), normal=(0, 0, s)):
            for x in (-6.4, -3.2, 3.2, 6.4): k.box('M_rubber', (.5, .42, .16), (x, 0, .06), ch=.04, hide='k'); k.bolts(ST, [(x - .15, 0, .14), (x + .15, 0, .14)], .03, .02)
            for x in cuts(-7.7, 7.7, 1.1): k.box(DARK, (.045, .54, .08), (x, 0, 0), ch=0)
            k.slab(ORANGE, 3.0, .5, .03, 0, 0, .05, ch=.008); k.decal('num_02', (0, 0, .081), .42)
            for x in (-7.4, 7.4):
                with k.at((x, 0, .06)): pt.marker_lamp(k, .3, .12); k.light((0, 0, .05), (0, 0, 1), 'amber', .9, 1.4)
def loose():
    """Things lying about: spent cases by the battery, a hose, a jerrycan rack behind the hut."""
    q = random.Random(77)
    with k.fine():
        for cx, cz, n in ((-5.2, 14.6, 7), (-5.0, -16.6, 9), (-5.1, -3.9, 5), (-5.3, 25.8, 6)):
            for _ in range(n): a = q.uniform(0, TAU); p = V((cx + q.gauss(0, .35), D + .038, cz + q.gauss(0, .5))); d = V((math.cos(a), 0, math.sin(a))) * .13; k.tube('M_brass', [p - d, p + d], .036, 7)
        k.tube('M_rubber', [(7.5, D + .03, 6.8), (6.9, D + .03, 6.2), (7.3, D + .03, 5.4), (6.8, D + .03, 4.6), (7.45, D + .03, 3.9), (7.6, D + .03, 2.6)], .028, 6, fillet=.4)

deck(); rails(); trench()
for i, art in enumerate((('num_02', 'bay_a'), ('barcode', 'lbl_plain'), ('unit', 'bay_a'), ('num_02', 'keep_clear'), ('haulage', 'bay_b'), ('barcode', 'bay_b'))): c = COL[f'bulwark_{i + 1}']['c']; bulwark(i, c[0], c[2], art)
lance(); capacitor(-24.4, 0); capacitor(-28.2, 1); hut(); right_edge(); hoist(21.5, 0); hoist(-14.2, 1); [mast(z, h, i) for i, (z, h) in enumerate(((25.2, 6.6), (6.6, 7.0), (-20.6, 6.6)))]; mast(31.4, 3.6, 7, -8.3); mast(-31.4, 3.6, 8, -8.3); edges(); loose(); print('[gundeck] static', k.tris())
for a, b, r, sag, y in ((25.2, 6.6, .022, .9, 12.2), (25.2, 6.6, .014, 1.3, 11.9), (6.6, -20.6, .022, 1.5, 12.2), (6.6, -20.6, .014, 2.0, 11.9), (-20.6, -31.2, .018, .7, 11.4)): k.loc('CABLE_', (8.36, y, a), to=[8.36, y if b > -31 else 9.0, b], r=r, sag=sag, mat='M_rubber')       # power lines from mast to mast
root = k.node('gundeck'); [cradle(z, i, root) for i, z in enumerate((21.5, -14.2))]; [fender(z, i, root) for i, z in enumerate((28.0, 20.2, 12.4, 10.6, -10.4, -13.6, -27.0))]      # hanging things move with the car
hv.finish('convoy/gundeck.glb', ao=6 if DRAFT else 32, distance=2.5)
