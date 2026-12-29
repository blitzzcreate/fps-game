"""The Receiver: pontoon on four spud legs, deck gear, three pump engines and their governors, sea-cocks on their racks, ballast tank, suction pipe, machinery house with folding doors and the winding drum, slewing crane with its cab and lantern, a jib that runs out, the fly, the grab, and its six crates.
Joints and pivots come from src/receiver/rig.json (frame of the section `harbour`: quays and deck at y 5.6, +z towards the way in). What one stands on or bumps into is in src/world/layout.js and stays where it is.
   tools/blender/run.sh tools/blender/receiver/receiver.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The lamp material tells its parts apart by where they are at rest (src/receiver/materials.js): move a lamp and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/receiver/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
HU, RE, WH, SL, ST, SD, BR, BR2, DK, WI, WD, PA, LP = 'M_rc_hull', 'M_rc_hull*', 'M_rc_white', 'M_rc_white*', 'M_rc_steel', 'M_rc_steel*', 'M_rc_brass', 'M_rc_brass*', 'M_rc_deck', 'M_rc_deck*', 'M_rc_wood', 'M_rc_wood*', 'M_rc_lamp'
hp.reset(83)
for n_, c in {HU: (.05, .055, .06), WH: (.62, .58, .48), ST: (.12, .125, .13), BR: (.5, .3, .08), DK: (.2, .21, .22), WD: (.3, .2, .1), LP: (0, .8, .35)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
N = {'receiver': None}; COUNT = {}; T, B, KEEL = 5.6, .4, 3.2

class K(Kit):
    """One mesh per joint: no separate detail nodes. Everything the shared parts bring along is mapped onto the materials of the machine."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD, 'M_steel_clean': ST, 'M_steel': ST, 'M_steel_dark': SD, 'M_paint_yellow': WH, 'M_paint_grey': SL, 'M_paint_white': WH, 'M_paint_red': RE, 'M_walkway': DK, 'M_brass': BR, 'M_glow_white': LP, 'M_glow_amber': LP})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def bar(k, m, a, b, w=.1, h=.1, ch=0): pt.bar(k, m, a, b, w, h, ch)
def ring(k, m, r0, r1, h0, h1, c, axis, n=28): k.lathe(m, [(r0, h0), (r1, h0, 1), (r1, h1, 1), (r0, h1)], c, axis, n)
C6 = [(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]
GLYPH = {'W': [[(0, 1), (.14, 0), (.3, .62), (.46, 0), (.6, 1)]], 'G': [C6 + [(.6, .46), (.34, .46)]], 'N': [[(0, 0), (0, 1), (.6, 0), (.6, 1)]], 'U': [[(0, 1), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, 1)]], 'D': [[(0, 0), (0, 1), (.36, 1), (.6, .76), (.6, .24), (.36, 0), (0, 0)]], 'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]], 'R': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)], [(.3, .5), (.6, 0)]], 'I': [[(.3, 0), (.3, 1)]],
         'T': [[(0, 1), (.6, 1)], [(.3, 1), (.3, 0)]], 'C': [C6], 'L': [[(0, 1), (0, 0), (.56, 0)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.12, .36), (.48, .36)]], 'S': [[(.58, .84), (.42, 1), (.16, 1), (0, .84), (0, .66), (.6, .34), (.6, .16), (.44, 0), (.16, 0), (0, .16)]], 'O': [C6 + [(.6, .82)]], '0': [C6 + [(.6, .82)]], 'Q': [C6 + [(.6, .82)], [(.34, .3), (.62, -.04)]], 'V': [[(0, 1), (.3, 0), (.6, 1)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]], 'P': [[(0, 0), (0, 1), (.42, 1), (.6, .86), (.6, .64), (.42, .5), (0, .5)]], 'M': [[(0, 0), (0, 1), (.3, .4), (.6, 1), (.6, 0)]], 'B': [[(0, 0), (0, 1), (.4, 1), (.54, .88), (.54, .64), (.4, .52), (0, .52)], [(.4, .52), (.6, .36), (.6, .14), (.42, 0), (0, 0)]],
         'K': [[(0, 0), (0, 1)], [(.6, 1), (0, .42)], [(.2, .6), (.6, 0)]], 'Y': [[(0, 1), (.3, .5), (.6, 1)], [(.3, .5), (.3, 0)]], '1': [[(.1, .78), (.32, 1), (.32, 0)]], '2': [[(0, .8), (.16, 1), (.44, 1), (.6, .8), (.6, .62), (0, 0), (.6, 0)]], '3': [[(0, .9), (.4, 1), (.6, .8), (.5, .54), (.24, .52)], [(.5, .54), (.6, .24), (.4, 0), (0, .1)]], '4': [[(.46, 0), (.46, 1), (0, .3), (.6, .3)]], '5': [[(.56, 1), (.06, 1), (0, .56), (.4, .6), (.6, .4), (.56, .12), (.36, 0), (0, .1)]], '6': [[(.5, 1), (.14, .7), (0, .3), (.16, 0), (.44, 0), (.6, .2), (.56, .46), (.36, .56), (.06, .42)]], '7': [[(0, 1), (.6, 1), (.2, 0)]], '8': [[(.3, .54), (.06, .7), (.1, .94), (.3, 1), (.5, .94), (.54, .7), (.3, .54), (0, .3), (.08, .06), (.3, 0), (.52, .06), (.6, .3), (.3, .54)]], '9': [[(.1, .06), (.4, .1), (.6, .5), (.6, .8), (.44, 1), (.16, 1), (0, .8), (0, .6), (.16, .44), (.56, .44)]]}
def letters(k, text, h, mat, t=.03, sp=.86, w=.15):
    x = -h * sp * (len(text) - 1) / 2
    for c in text:
        for line in GLYPH.get(c, []):
            P = [(x + (u - .3) * h, (v - .5) * h) for u, v in line]
            for (ax, ay), (bx, by) in zip(P, P[1:]):
                with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (math.hypot(bx - ax, by - ay) + w * h * .7, w * h, t), (0, 0, t / 2), ch=.006 if t > .026 else 0, hide='k')
        x += h * sp
def lattice(k, x0, x1, y0, y1, z0, z1, n, m=WH, chord=.13, web=.07, sides='lrtb', taper=1.0):
    """Riveted four-chord box girder along z. taper: how much of its depth is left at z1."""
    ym = (y0 + y1) / 2; hy = lambda t: (y1 - y0) / 2 * lerp(1, taper, t); P = lambda sx, sy, t: ((x0 + x1) / 2 + sx * (x1 - x0) / 2, ym + sy * hy(t), lerp(z0, z1, t))
    for sx in (-1, 1):
        for sy in (-1, 1): bar(k, m, P(sx, sy, 0), P(sx, sy, 1), chord, chord, .012)
    for i in range(n):
        a, b = i / n, (i + 1) / n; f = i % 2
        for sx in (-1, 1):
            if ('l' if sx < 0 else 'r') in sides: bar(k, m, P(sx, -1 if f else 1, a), P(sx, 1 if f else -1, b), web, web); bar(k, m, P(sx, -1, a), P(sx, 1, a), web, web)
            with k.at((P(sx, 1, a)[0] + sx * chord * .5, P(sx, 1, a)[1] - .06, P(sx, 1, a)[2]), normal=(sx, 0, 0)): k.slab(m, .34, .3, .02, ch=.005); k.rivets(ST, [(e * .1, d * .08, .02) for e in (-1, 1) for d in (-1, 1)], .02, .014)
        for sy in (-1, 1):
            if ('b' if sy < 0 else 't') in sides: bar(k, m, P(-1 if f else 1, sy, a), P(1 if f else -1, sy, b), web, web * .8); bar(k, m, P(-1, sy, a), P(1, sy, a), web, web)
    for q in (0, 1):
        for sy in (-1, 1): bar(k, m, P(-1, sy, q), P(1, sy, q), chord, chord)
        for sx in (-1, 1): bar(k, m, P(sx, -1, q), P(sx, 1, q), chord, chord)

# ───────────────────────── the pontoon, its legs, rails, stage
def pontoon():
    k = K(3); W, L = 8.0, 15.0
    wl = 4.55          # tar above, red lead below
    def side(p, n, w, seed):          # riveted plating over one side, two strakes of tar and one of red lead; p: middle of it at y 0
        with k.at(p, normal=n):
            k.box(HU, (w, T - wl - .02, .1), (0, (T + wl) / 2, -.05), ch=.01, hide='k'); k.box(RE, (w, wl - KEEL, .1), (0, (wl + KEEL) / 2, -.05), ch=.01, hide='k')
            r = random.Random(seed); xs = cuts(-w / 2, w / 2, 2.5, .15, r)
            for a, b in zip(xs, xs[1:]):
                k.slab(HU, b - a - .03, .98, .02, (a + b) / 2, 5.07, 0, ch=.008, ring=.2); k.slab(RE, b - a - .03, 1.3, .02, (a + b) / 2, 3.87, 0, ch=.008, ring=.2, g=.25)
                for y in (3.27, 4.49, 4.61, 5.53): k.rivets(HU if y > wl else RE, [(lerp(a + .1, b - .1, i / 8), y, .02) for i in range(9)], .022, .014)
                k.rivets(HU, [(a + .07, 4.66 + .13 * i, .02) for i in range(7)], .022, .014); k.rivets(RE, [(a + .07, 3.32 + .16 * i, .02) for i in range(8)], .022, .014)
            k.box(WD, (w - .3, .22, .14), (0, 5.28, .07), ch=.03); [k.box(ST, (.08, .3, .18), (x, 5.28, .07), ch=0) for x in cuts(-w / 2 + .5, w / 2 - .5, 2.9)]
            for x in cuts(-w / 2 + 2, w / 2 - 2, 5.5): k.box(SD, (.5, .14, .06), (x, 5.02, .03), ch=.02); k.cyl(SD, .05, .1, (x - .32, 4.9, .05), 'z', 8, .01)          # scuppers
            k.box(PA, (w, .05, .012), (0, wl + .02, .025), ch=.004)          # boot-top line
    side((-W, 0, 0), (-1, 0, 0), 2 * L, 1); side((W, 0, 0), (1, 0, 0), 2 * L, 2); side((0, 0, L), (0, 0, 1), 2 * W, 3); side((0, 0, -L), (0, 0, -1), 2 * W, 4)
    # Draught marks at the four corners, a name across each end.
    for sx in (-1, 1):
        for z in (-13.4, 13.4):
            with k.at((sx * (W + .022), 0, z), normal=(sx, 0, 0)): [_num(k, i) for i in range(6)]
    for sz in (-1, 1):
        with k.at((0, 4.97, sz * (L + .03)), normal=(0, 0, sz)): letters(k, 'THE RECEIVER', .42, PA, .02, 1.1)
        with k.at((0, 3.95, sz * (L + .03)), normal=(0, 0, sz)): letters(k, 'BASIN ONE', .26, PA, .014, 1.1)
    k.box(RE, (2 * W, .1, 2 * L), (0, KEEL + .05, 0), ch=.02, hide='t', g=.3)
    for z in cuts(-L + 1, L - 1, 3.5): k.box(RE, (2 * W - .6, .16, .12), (0, KEEL - .06, z), ch=.01, g=.3)
    for x in (-4, 0, 4): k.box(RE, (.14, .2, 2 * L - .6), (x, KEEL - .08, 0), ch=.01, g=.3)
    # Deck: chequer plate in strakes, seams, coamings.
    xs = cuts(-W, W, 2.6); zs = cuts(-L, L, 3.4)
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            with k.at(((a + b) / 2, T - .02, (c + d) / 2), normal=(0, 1, 0), up=(0, 0, -1)): k.slab(DK, b - a - .015, d - c - .015, .02, ch=.004, ring=.35); k.rivets(ST, [(s * ((b - a) / 2 - .09), lerp(-(d - c) / 2 + .15, (d - c) / 2 - .15, i / 6), .02) for s in (-1, 1) for i in range(7)], .02, .007)
    k.box(HU, (2 * W, .3, 2 * L), (0, T - .2, 0), ch=0, hide='tb')
    for s in (-1, 1): k.box(ST, (.12, .09, 2 * L), (s * (W - .06), T + .045, 0), ch=.02); k.box(ST, (2 * W, .09, .12), (0, T + .045, s * (L - .06)), ch=.02)
    # Rails, open at the stage.
    R = lambda a, b: pt.railing(k, a, b, h=.95, post=1.9, mat=WH, r=.026, mid=1, toe=False, sides=5)
    x = W - .05; z = L - .05; R((-x, T, -z), (-x, T, z)); R((x, T, 9), (x, T, z)); R((x, T, -z), (x, T, 4)); R((-x, T, z), (x, T, z)); R((-x, T, -z), (x, T, -z))
    for z0 in (4, 9): k.cyl(ST, .06, 1.1, (x, T + .55, z0), 'y', 10, .01); k.lathe(BR, [(0, 0), (.09, .04), (.09, .1), (0, .16)], (x, T + 1.08, z0), 'y', 12)
    # The stage: oak on iron brackets, a lamp post, tyres for the barge.
    for i in range(12): k.box(WD, (2.55, .09, .38), (9.32, T - .045, 4.21 + i * .417), ch=.012, g=.05 * (i % 3))
    for zz in (4.3, 6.5, 8.7): k.box(ST, (2.5, .18, .14), (9.3, T - .19, zz), ch=.015); bar(k, ST, (8.02, T - 1.3, zz), (10.3, T - .25, zz), .1, .1, .01)
    k.box(WD, (.16, .5, 5), (10.56, T - .3, 6.5), ch=.03); [k.box(PA, (.2, .012, .5), (10.45, T + .004, 4.4 + i * .84), ch=.002) for i in range(6)]
    with k.at((9.0, T + .004, 6.5), normal=(0, 1, 0), up=(-1, 0, 0)): letters(k, 'LOT 1', .5, PA, .008, 1.0)
    k.cyl(SD, .06, 2.7, (10.4, T + 1.35, 4.15), 'y', 10, .01); k.tube(SD, [(10.4, T + 2.6, 4.15), (10.4, T + 2.9, 4.15), (10.2, T + 2.95, 4.3)], .035, 6)
    # Legs under it, spuds over it.
    for lx, lz in ((-6.6, 11), (6.6, 11), (-6.6, -11), (6.6, -11)):
        k.cyl(SD, .8, KEEL - B, (lx, (KEEL + B) / 2, lz), 'y', 28, .02, g=.35); ring(k, ST, .78, 1.05, KEEL - .35, KEEL - .05, (lx, 0, lz), 'y'); ring(k, ST, .78, 1.15, B - .02, B + .22, (lx, 0, lz), 'y')
        for h in (1.2, 2.2): ring(k, ST, .78, .87, h, h + .14, (lx, 0, lz), 'y')
        for i in range(10): a = TAU * i / 10; k.box(ST, (.12, .3, .12), (lx + .98 * math.cos(a), KEEL - .45, lz + .98 * math.sin(a)), ch=.02, rot=(0, -math.degrees(a), 0))
    for sx, sz in ((-7.3, 11), (7.3, 11), (-7.3, -13.6), (7.3, -13.6)):
        k.cyl(ST, .52, 9, (sx, T + 4.5, sz), 'y', 24, .03); [ring(k, SD, .5, .56, T + 2.2 + i * .62, T + 2.42 + i * .62, (sx, 0, sz), 'y', 24) for i in range(11)]; k.lathe(BR, [(.52, T + 8.96), (.6, T + 9, 1), (.6, T + 9.08, 1), (0, T + 9.2)], (sx, 0, sz), 'y', 24)
        # Its collar and hand winch, bolted down.
        k.lathe(WH, [(.98, T), (.98, T + .1, 1), (.72, T + .2, 1), (.7, T + 1.5), (.8, T + 1.56, 1), (.8, T + 1.8, 1), (.56, T + 1.86)], (sx, 0, sz), 'y', 24)
        for i in range(8): a = TAU * (i + .5) / 8; k.box(WH, (.26, .8, .05), (sx + .8 * math.cos(a), T + .5, sz + .8 * math.sin(a)), ch=.01, rot=(0, -math.degrees(a), 0)); k.cyl(ST, .035, .05, (sx + .9 * math.cos(a + .39), T + .12, sz + .9 * math.sin(a + .39)), 'y', 6, .006)
        q = -1 if sx > 0 else 1
        k.cyl(ST, .04, .5, (sx + q * .9, T + 1.25, sz), 'x', 8, .005); k.lathe(BR, [(.24, -.02), (.28, -.02, 1), (.28, .02, 1), (.24, .02)], (sx + q * 1.12, T + 1.25, sz), 'x', 20); [bar(k, BR, (sx + q * 1.12, T + 1.25 - .25 * math.cos(a), sz - .25 * math.sin(a)), (sx + q * 1.12, T + 1.25 + .25 * math.cos(a), sz + .25 * math.sin(a)), .03, .03) for a in (0, 1.05, 2.1)]
    for sx, sz in ((-7.3, 14.4), (7.3, 14.4)): k.cyl(SD, .04, 2.6, (sx * 1.03, T + 1.5, sz + .2), 'y', 8, .005)
    # Bitts, cleats, vents, a coil of rope, a rack of boathooks.
    for bx, bz in ((-7, 14.3), (7, 14.0), (-7, -14.3), (7, -14.6), (7.1, -1.2), (-7.1, 7.6)):
        k.box(ST, (.34, .06, .9), (bx, T + .03, bz), ch=.015); [k.lathe(SD, [(.12, T + .05), (.11, T + .36), (.16, T + .42, 1), (.16, T + .47, 1), (0, T + .5)], (bx, 0, bz + e * .26), 'y', 14) for e in (-1, 1)]; k.lathe(WI, [(.13, T + .12), (.17, T + .15), (.17, T + .3), (.13, T + .33)], (bx, 0, bz - .26), 'y', 12)
    for cx, cz in ((-7.1, -3), (3.4, 13.9), (-3.2, 14.1)): [k.tube(WI, [(cx + (.42 - .05 * j) * math.cos(TAU * i / 16), T + .04 + .055 * j, cz + (.42 - .05 * j) * math.sin(TAU * i / 16)) for i in range(16)], .035, 5, closed=True) for j in range(4)]
    put('pontoon', k)
def _num(k, i):
    """One draught mark: feet and a number."""
    y = 3.4 + i * .36; k.box(PA, (.22, .03, .01), (-.28, y, .006), ch=0)
    with k.at((.02, y + .06, 0)): letters(k, str(10 + i)[-2:], .2, PA, .01, .82, .17)

# ───────────────────────── what stands on the deck: mast, engines, tank, pipes
def works():
    k = K(7)
    # The pedestal: a riveted drum with a door in it, bracing at the foot, and the roller path on top.
    k.lathe(WH, [(1.5, T), (1.5, T + .12, 1), (1.2, T + .2, 1), (1.16, T + .9), (1.14, T + 6.3), (1.4, T + 6.6), (1.55, T + 6.75, 1), (1.55, T + 6.95, 1), (1.1, T + 7)], (0, 0, 1), 'y', 40)
    for h in (1.6, 3.2, 4.8, 6.2): ring(k, WH, 1.1, 1.2, T + h, T + h + .1, (0, 0, 1), 'y', 40); [k.box(ST, (.03, .03, .03), (1.17 * math.cos(TAU * i / 24), T + h + .2, 1 + 1.17 * math.sin(TAU * i / 24)), ch=0, rot=(0, -math.degrees(TAU * i / 24), 0)) for i in range(24)]
    k.lathe(SL, [(1.17, T + 1.75), (1.185, T + 1.76, 1), (1.185, T + 2.6, 1), (1.17, T + 2.61)], (0, 0, 1), 'y', 40)
    for a, t_ in ((90, 'LOT 1'), (270, 'LOT 1')):
        with k.at((1.2 * math.cos(math.radians(a)), T + 2.18, 1 + 1.2 * math.sin(math.radians(a))), normal=(math.cos(math.radians(a)), 0, math.sin(math.radians(a)))): letters(k, t_, .28, PA, .06, .9, .17)
    for i in range(12):
        a = TAU * (i + .5) / 12; c, s = math.cos(a), math.sin(a)
        with k.at((c * 1.18, T, 1 + s * 1.18), normal=(-s, 0, c)): k.prism(WH, [(0, .1), (.34, .1), (0, 1.1)], -.025, .025, ch=.006, back=True)
        k.cyl(ST, .045, .08, (1.4 * math.cos(a + .26), T + .15, 1 + 1.4 * math.sin(a + .26)), 'y', 6, .008)
    with k.at((-1.14, T + .15, 1), normal=(-1, 0, 0)): pt.door(k, .72, 1.75, SL, ST, window=False)
    pt.ladder(k, (1.16, T + .2, 1), (1.16, T + 6.6, 1), .42, .02, .3, WH, out=(1, 0, 0), standoff=.2)
    # Three pump engines: an upright cylinder in brass bands, a flywheel, slide rods; the governor is a part of its own.
    for i, (x, z) in enumerate(((-5.2, 10.6), (5.2, 11.6), (-5.2, .6))):
        s = -1 if x > 0 else 1; k.box(ST, (2.1, .12, 2.1), (x, T + .06, z), ch=.03); k.lathe(SL, [(.96, T + .1), (.98, T + .2, 1), (.9, T + .3), (.9, T + 1.45), (.98, T + 1.52, 1), (.98, T + 1.62, 1), (.7, T + 1.72), (.42, T + 1.78), (.4, T + 1.9)], (x, 0, z), 'y', 32); [ring(k, BR, .88, .93, T + h, T + h + .09, (x, 0, z), 'y', 32) for h in (.42, .84, 1.26)]
        for j in range(10): a = TAU * j / 10; k.cyl(ST, .035, .1, (x + .9 * math.cos(a), T + 1.66, z + .9 * math.sin(a)), 'y', 6, .008)
        for j in range(14): a = TAU * j / 14; k.box(SL, (.025, .94, .06), (x + .905 * math.cos(a), T + .85, z + .905 * math.sin(a)), ch=0, rot=(0, -math.degrees(a), 0))
        zz = z - 1.12 if i != 1 else z + 1.12; e = -1 if i != 1 else 1          # flywheel
        k.lathe(ST, [(.56, -.06), (.68, -.07, 1), (.68, .07, 1), (.56, .06)], (x, T + .8, zz), 'z', 28); k.lathe(ST, [(.56, .06), (.56, -.06)], (x, T + .8, zz), 'z', 28); [bar(k, ST, (x, T + .8, zz), (x + .58 * math.cos(a), T + .8 + .58 * math.sin(a), zz), .07, .05) for a in [TAU * j / 5 for j in range(5)]]; k.cyl(BR, .11, .3, (x, T + .8, zz), 'z', 14, .02)
        with k.at((x + s * .93, T + 1.02, z), normal=(s, 0, 0)): k.cyl(BR, .17, .06, (0, .0, .02), 'z', 20, .01); k.cyl(PA, .14, .01, (0, 0, .055), 'z', 20, 0); k.box(SD, (.012, .11, .01), (.02, .03, .065), ch=0, rot=(0, 0, -30)); k.slab(PA, .5, .2, .012, 0, -.34, 0, ch=.003)
        with k.at((x + s * .945, T + .68, z), normal=(s, 0, 0)): letters(k, f'LOT {i + 2}', .13, SD, .012, .82)
        pt.pipe(k, ST, [(x - s * .5, T + 1.3, z + .75 * -e), (x - s * .5, T + 1.3, z + 1.05 * -e), (x - s * .5, T - .1, z + 1.05 * -e)], .13, 12, flanges=(.35,), fmat=BR, fillet=.18)
    # The ballast tank: riveted, belted, a glass on its side, and in the middle of its face the plate that empties it.
    tz = 13.8; k.box(SL, (3.2, 1.12, 1.5), (0, T + .62, tz + .02), ch=.06); [k.box(WH, (3.26, .08, 1.56), (0, T + h, tz + .02), ch=.015) for h in (.12, 1.12)]; [k.box(ST, (.08, 1.1, 1.58), (x, T + .62, tz + .02), ch=.012) for x in (-1.1, 1.1)]
    with k.at((0, T + .7, tz - .74), normal=(0, 0, -1)):
        k.rivets(ST, [(a * 1.5, -.5 + i * .1, 0) for a in (-1, 1) for i in range(10)] + [(-1.4 + i * .14, .36, 0) for i in range(21)], .022, .014); ring(k, BR, .3, .42, 0, .09, (0, 0, 0), 'z', 28); k.lathe(LP, [(.3, .05), (.28, .09), (.12, .12), (0, .125)], axis='z', n=28); k.box(BR, (.44, .06, .05), (0, 0, .13), ch=.015); k.box(BR, (.06, .44, .05), (0, 0, .13), ch=.015)
        with k.at((-.95, -.05, 0)): k.slab(PA, .72, .3, .012, ch=.003); letters(k, 'BALLAST', .11, SD, .014, .84)
        with k.at((.95, 0, 0)): k.box(BR, (.12, .8, .05), (0, -.05, .025), ch=.01); k.box(SD, (.05, .66, .02), (0, -.05, .055), ch=.004)
    pt.pipe(k, ST, [(1.0, T + 1.2, tz), (1.0, T + 1.5, tz), (2.3, T + 1.5, tz), (2.3, T - .05, tz)], .1, 10, flanges=(.2, 1.4), fmat=BR, fillet=.16); k.lathe(ST, [(.2, T + 1.18), (.2, T + 1.3, 1), (0, T + 1.36)], (-.9, 0, tz), 'y', 16)
    # Main along the deck edge on the left to the standpipe, where the suction goes over the side.
    pt.pipe(k, ST, [(-7.35, T + .28, 9.0), (-7.35, T + .28, 0), (-7.35, T + 4.9, 0), (-11, T + 4.9, 0), (-11, T + 4.3, 0)], .24, 16, flanges=(2.5, 5, 7.5, 9.4, 13.5), fmat=BR, fillet=.5); k.lathe(WH, [(.46, 5.42), (.5, 5.42, 1), (.5, 5.6, 1), (.42, 5.7), (.42, 9.7), (.5, 9.8, 1), (.5, 10, 1), (.24, 10.1)], (-11, 0, 0), 'y', 24); k.lathe(SD, [(.42, 9.6), (.42, 5.5)], (-11, 0, 0), 'y', 24)
    for y in (6.2, 9.2): bar(k, ST, (-8, y, -.0), (-10.6, y, 0), .14, .18, .015); bar(k, ST, (-8, y - .0, -1.5), (-10.6, y, 0), .09, .09)
    for zz in (-1.5, 0): k.box(ST, (.16, 4.6, .16), (-7.96, T + 2.1, zz), ch=.015)
    put('works', k)

# ───────────────────────── the machinery house
def house():
    k = K(11); x, y1 = 5.2, T + 4; z0, z1 = -12.0, -4.0
    for s in (-1, 1):          # sides: framed plate, three portholes, and the inside as well
        with k.at((s * x, 0, -8), normal=(s, 0, 0)):
            pt.wall(k, -4, 4, T, y1, WH, cols=2, rows=2, holes=[(a - .4, a + .4, T + 1.9, T + 2.7) for a in (-2.4, 0, 2.4)], seed=5 + s, grid=0, merge=0, z=0); k.box(SL, (8, .7, .02), (0, T + .36, .012), ch=.004)
            for a in (-2.4, 0, 2.4): ring(k, BR, .3, .43, 0, .08, (a, T + 2.3, 0), 'z', 24); k.cyl(SD, .31, .02, (a, T + 2.3, -.02), 'z', 24, 0); k.bolts(BR, [(a + .37 * math.cos(TAU * j / 8), T + 2.3 + .37 * math.sin(TAU * j / 8), .08) for j in range(8)], .025, .02, washer=False)
        with k.at((s * 4.72, 0, -8), normal=(-s, 0, 0)): k.box(SL, (7.4, 4, .04), (0, T + 2, -.02), ch=0, hide='k'); [k.box(WH, (.1, 4, .14), (a, T + 2, .05), ch=.01) for a in (-3, -1, 1, 3)]
        k.box(ST, (.52, 4, .16), (s * 4.95, T + 2, z1 - .06), ch=.03); k.box(ST, (.52, 4, .16), (s * 4.95, T + 2, z0 + .06), ch=.03)
    with k.at((0, 0, z0), normal=(0, 0, -1)): pt.wall(k, -5.2, 5.2, T, y1, WH, cols=2.1, rows=2, seed=9, grid=0, merge=0); k.box(SL, (10.4, .7, .02), (0, T + .36, .012), ch=.004)
    with k.at((0, T + 2.3, z0 - .03), normal=(0, 0, -1)): k.slab(SL, 8.4, .8, .03, ch=.01); letters(k, 'IN LIQUIDATION', .5, PA, .045, 1.05)
    with k.at((0, 0, -11.5), normal=(0, 0, 1)): k.box(SL, (9.4, 4, .04), (0, T + 2, -.02), ch=0, hide='k'); [k.box(WH, (.1, 4, .14), (a, T + 2, .05), ch=.01) for a in (-3.5, -1.2, 1.2, 3.5)]
    # Roof: plate on beams, a rim, two mushroom vents, a slot where the ropes leave.
    k.box(SL, (10.7, .1, 8.3), (0, y1 + .42, -8), ch=.03); k.box(ST, (10.5, .3, 8.1), (0, y1 + .2, -8), ch=.03); k.box(WH, (10.8, .14, .12), (0, y1 + .42, z1 + .12), ch=.02); [k.box(ST, (9.4, .16, .12), (0, y1 - .02, z), ch=.01) for z in (-10.5, -8, -5.6)]
    for vx, vz in ((-3.6, -10.4), (3.6, -10.4), (3.8, -6)):
        with k.at((vx, y1 + .46, vz)): pt.cowl(k, .26, .55, WH)
    k.box(SD, (1.5, .1, 1.0), (0, y1 + .5, -6.4), ch=.02); [k.lathe(BR, [(.12, -.5), (.16, -.48, 1), (.12, 0), (.16, .48, 1), (.12, .5)], (0, y1 + .62, -6.4 + e * .32), 'x', 14) for e in (-1, 1)]
    k.box(SL, (9.5, .5, .1), (0, y1 - .27, z1 - .05), ch=.02); [k.box(WH, (9.5, .05, .13), (0, y1 - .27 + e * .24, z1 - .05), ch=.01) for e in (-1, 1)]
    with k.at((0, y1 - .27, z1 + .005), normal=(0, 0, 1)): letters(k, 'WINDING HOUSE', .3, PA, .02, 1.1)
    # The bed of the drum: cheeks with bearings, the engine that turns it, a brake band.
    k.box(ST, (6.4, .24, 3.4), (0, T + .12, -8), ch=.03)
    for s in (-1, 1):
        with k.at((s * 2.55, T, -8), normal=(s, 0, 0)): k.prism(SL, [(-1.4, .24), (1.4, .24), (.42, 2.1), (-.42, 2.1)], -.11, .11, ch=.02, back=True, back_ch=True); k.cyl(BR, .34, .34, (0, 1.7, 0), 'z', 20, .03); k.bolts(ST, [(a * .28, 1.7 + b * .28, .12) for a in (-1, 1) for b in (-1, 1)], .04, .035)
    k.cyl(ST, .5, 1.1, (3.6, T + 1.7, -8), 'x', 24, .04); k.cyl(SD, .62, .22, (3.35, T + 1.7, -8), 'x', 28, .03); k.box(ST, (1.1, .9, .9), (3.65, T + .7, -8), ch=.04); k.cyl(ST, .4, 1.3, (-3.6, T + .85, -9.9), 'x', 20, .04); k.box(SL, (1.4, .4, 1.0), (-3.6, T + .3, -9.9), ch=.03)
    k.lathe(BR, [(1.36, -.12), (1.42, -.12, 1), (1.42, .12, 1), (1.36, .12)], (2.12, T + 1.7, -8), 'x', 36)
    with k.at((-4.68, T + 1.2, -6.2), normal=(1, 0, 0)): pt.jbox(k, .7, 1.0, .2, SL)
    put('house', k)
    for n, s, x0, w in (('hdoor_l', 1, -4.7, 2.33), ('hdoor_l2', 1, -2.35, 2.33), ('hdoor_r', -1, 4.7, 2.33), ('hdoor_r2', -1, 2.35, 2.33)):
        k = K(13); cx = x0 + s * w / 2; k.box(SL, (w - .02, 3.94, .12), (cx, T + 2, -4.3), ch=.02)
        for f in (-1, 1):
            with k.at((cx, T + 2, -4.3 + f * .06), normal=(0, 0, f)): pt.framed(k, WH, w - .06, 3.9, .14, .04); k.box(WH, (w - .2, .12, .04), (0, -.3, .02), ch=.008); k.box(WH, (.1, 1.6, .035), (0, -1.1, .02), ch=.006, rot=(0, 0, 45)); k.rivets(ST, [(a * (w / 2 - .1), -1.8 + i * .24, .04) for a in (-1, 1) for i in range(16)], .02, .014)
        k.lathe(BR, [(.2, .0), (.28, .0, 1), (.28, .06, 1), (.2, .06)], (cx, T + 2.9, -4.24), 'z', 20); k.cyl(LP, .2, .03, (cx, T + 2.9, -4.23), 'z', 20, 0); [k.cyl(BR, .06, .4, (x0, T + h, -4.3), 'y', 10, .01) for h in (.6, 2, 3.4)]; put(n, k)
def drum():
    y, z = J['drum'][1:]; k = K(17); k.cyl(ST, .7, 4.3, (0, y, z), 'x', 32, .02); [k.cyl(SD, .72, .05, (x, y, z), 'x', 32, 0) for x in (-1.2, -.4, .4, 1.2)]
    for s in (-1, 1):
        k.lathe(WH, [(.7, -.06), (1.3, -.05, 1), (1.34, 0), (1.3, .05, 1), (.7, .06)], (s * 1.95, y, z), 'x', 40); [k.box(ST, (.08, .5, .12), (s * 2.03, y + .98 * math.cos(a), z + .98 * math.sin(a)), ch=.015, rot=(math.degrees(a), 0, 0)) for a in [TAU * i / 8 for i in range(8)]]; k.cyl(ST, .2, .9, (s * 2.4, y, z), 'x', 16, .02)
    for s in (-1, 1): k.lathe(LP, [(1.16, s * 1.87 - .03), (1.24, s * 1.87), (1.16, s * 1.87 + .03)], (0, y, z), 'x', 40)
    k.lathe(LP, [(.74, -1.88), (.76, -1.8), (.76, 1.8), (.74, 1.88)], (0, y, z), 'x', 36)          # the glow between the turns
    put('drum', k); k = K(18); n = 26
    for i in range(n): x = -1.8 + 3.6 * (i + .5) / n; r = 1.12 + .05 * (i % 2); k.lathe(WI, [(r - .06, -.062), (r, -.045), (r + .02, 0), (r, .045), (r - .06, .062)], (x, y, z), 'x', 30)
    [k.lathe(LP, [(1.08, x - .034), (1.135, x), (1.08, x + .034)], (0, y, z), 'x', 30) for x in [-1.8 + 3.6 * j / n for j in range(1, n)]]; put('coil', k)

# ───────────────────────── sea-cocks, governors, suction
def cock(i):
    x, y, z = J[f'cock_{i}']; s = -1 if x < 0 else 1; k = K(20 + i)
    with k.at((x, y, z), normal=(s, 0, 0)):          # z out of the hull
        k.box(ST, (.98, .98, .1), (0, 0, -.08), ch=.03); k.bolts(BR, [(a * .4, b * .4, -.03) for a in (-1, 1) for b in (-1, 1)], .045, .04); k.lathe(BR, [(.44, -.05), (.44, .08, 1), (.36, .12), (.34, .3), (.42, .34, 1), (.42, .42, 1), (.3, .44)], axis='z', n=28)
        k.lathe(LP, [(.445, -.02), (.5, .0), (.52, .06), (.5, .12), (.38, .14)], axis='z', n=28); k.lathe(LP, [(.3, .42), (.26, .5), (.12, .55), (0, .56)], axis='z', n=24); [k.box(BR, (.06, .62, .05), (0, 0, .5), ch=.012, rot=(0, 0, a)) for a in (0, 60, 120)]
        [k.tube(BR, [(.4 * math.cos(a), .4 * math.sin(a), .1), (.44 * math.cos(a), .44 * math.sin(a), .3), (.3 * math.cos(a), .3 * math.sin(a), .56)], .028, 6) for a in [TAU * j / 6 for j in range(6)]]; k.cyl(ST, .07, .34, (0, .0, .66), 'z', 10, .015)
        for e in (-1, 1): k.box(ST, (.08, 2.9, .12), (e * .56, -1.0, -.06), ch=.012); [k.box(SD, (.06, .05, .05), (e * .56, -2.35 + j * .12, .02), ch=0, hide='k') for j in range(20)]          # its rack: goes up with it
    put(f'cock_{i}', k)
def governor(i):
    x, y, z = J[f'pump_{i}']; k = K(30 + i); k.lathe(BR, [(.44, y - .06), (.46, y, 1), (.34, y + .06, 1), (.2, y + .1)], (x, 0, z), 'y', 28); k.cyl(LP, .36, .6, (x, y - .34, z), 'y', 28, .01); [k.box(BR, (.05, .6, .05), (x + .37 * math.cos(a), y - .34, z + .37 * math.sin(a)), ch=.01, rot=(0, -math.degrees(a), 0)) for a in [TAU * j / 8 for j in range(8)]]
    k.cyl(ST, .06, .95, (x, y + .5, z), 'y', 12, .01); k.lathe(BR, [(.06, y + .9), (.13, y + .92, 1), (.13, y + 1.0, 1), (0, y + 1.08)], (x, 0, z), 'y', 14); k.lathe(LP, [(.13, y + .16), (.17, y + .2), (.13, y + .24)], (x, 0, z), 'y', 18); put(f'pump_{i}', k)
    k = K(34); yy = J[f'balls_{i}'][1]
    for e in (-1, 1): k.tube(ST, [(x + e * .06, yy + .42, z), (x + e * .42, yy + .04, z)], .02, 6); k.tube(ST, [(x + e * .3, yy + .17, z), (x + e * .07, yy - .1, z)], .016, 6); k.lathe(BR, [(0, -.13), (.09, -.09), (.13, 0), (.09, .09), (0, .13)], (x + e * .44, yy, z), 'y', 16)
    k.cyl(BR, .1, .1, (x, yy + .42, z), 'y', 12, .015); put(f'balls_{i}', k)
def suction():
    x, y, z = J['suction']; k = K(40); k.cyl(ST, .34, 4.9, (x, 7.9, z), 'y', 24, .01); [ring(k, BR, .32, .39, h, h + .12, (x, 0, z), 'y', 24) for h in (5.7, 7.4, 9.1)]; k.lathe(ST, [(.62, 5.0), (.66, 5.02, 1), (.6, 5.3), (.36, 5.6)], (x, 0, z), 'y', 24); k.lathe(SD, [(.34, 5.3), (.6, 5.05)], (x, 0, z), 'y', 24); [k.cyl(SD, .025, .36, (x + .56 * math.cos(a), 4.86, z + .56 * math.sin(a)), 'y', 6, 0) for a in [TAU * i / 14 for i in range(14)]]; ring(k, ST, .5, .62, 4.68, 4.74, (x, 0, z), 'y', 24); k.lathe(LP, [(.61, 5.32), (.64, 5.36), (.58, 5.4)], (x, 0, z), 'y', 24); put('suction', k)

# ───────────────────────── the crane
def slew():
    k = K(50); k.lathe(ST, [(1.2, 12.6), (1.62, 12.62, 1), (1.66, 12.8), (1.62, 12.98, 1), (.8, 13)], (0, 0, 1), 'y', 44); [k.box(BR, (.09, .16, .09), (1.66 * math.cos(TAU * i / 48), 12.72, 1 + 1.66 * math.sin(TAU * i / 48)), ch=.015, rot=(0, -math.degrees(TAU * i / 48), 0)) for i in range(48)]
    # The bed: two girders fore and aft, the feet of the jib in front, the frame and the counterweight behind.
    for s in (-1, 1): k.box(WH, (.26, .42, 7.0), (s * 1.42, 13.1, .1), ch=.03); k.box(ST, (.34, .06, 7.0), (s * 1.42, 13.33, .1), ch=.01); k.box(WH, (.4, .8, .8), (s * 1.42, 13.36, 2.75), ch=.05); k.cyl(BR, .22, .56, (s * 1.42, 13.4, 2.6), 'x', 20, .03)
    k.box(ST, (3.0, .1, 5.4), (0, 13.02, .2), ch=.02); k.box(SL, (3.3, 1.75, 1.5), (0, 14.05, -2.75), ch=.09); [k.box(ST, (3.36, .1, 1.56), (0, h, -2.75), ch=.015) for h in (13.35, 14.05, 14.75)]
    with k.at((0, 14.38, -3.51), normal=(0, 0, -1)): letters(k, '40 TONS', .4, PA, .02, 1.0)
    for s in (-1, 1):
        with k.at((s * 1.66, 14.4, -2.75), normal=(s, 0, 0)): letters(k, 'LOT 1', .34, PA, .02)
    # The cab under the lantern: planked, glazed on three sides, slate roof; the printer under its front window.
    k.box(WH, (2.2, .8, 2.5), (0, 13.45, 1.1), ch=.03); k.box(SD, (2.02, .72, 2.32), (0, 14.2, 1.1), ch=.02); k.box(SL, (2.5, .14, 2.8), (0, 14.66, 1.1), ch=.04); k.lathe(SL, [(1.1, 14.72), (.95, 14.82, 1), (.8, 14.9)], (0, 0, 1), 'y', 32)
    for z in (-.1, .7, 1.5, 2.3): [k.box(WH, (.1, .76, .1), (s * 1.05, 14.2, z), ch=.015) for s in (-1, 1)]
    for x in (-1.05, -.35, .35, 1.05): k.box(WH, (.1, .76, .1), (x, 14.2, 2.3), ch=.015)
    for i in range(9): k.box(SL, (.015, .7, .02), (-1.0 + i * .25, 13.45, 2.355), ch=0)
    k.box(BR, (.66, .34, .3), (0, 13.66, 2.45), ch=.03); k.box(SD, (.42, .05, .06), (0, 13.57, 2.6), ch=.01); k.box(LP, (.1, .04, .02), (.24, 13.74, 2.605), ch=.004); k.lathe(BR, [(.06, -.03), (.12, -.03, 1), (.12, .03, 1), (.06, .03)], (.4, 13.68, 2.45), 'x', 16)
    # A-frame: two legs up to the head, two back stays, the sheaves the stays of the jib run over, a siren.
    for s in (-1, 1):
        a, b = V((s * 1.42, 13.3, 1.7)), V((s * .55, 20.6, -.6)); c = V((s * 1.42, 13.3, -3.1))
        for d in (-.16, .16): bar(k, WH, a + V((0, 0, d)), b + V((0, 0, d * .5)), .12, .12, .012)
        for i in range(12): p, q = a.lerp(b, i / 12), a.lerp(b, (i + 1) / 12); e = .16 * (1 if i % 2 else -1); bar(k, WH, p + V((0, 0, e)), q - V((0, 0, e)), .06, .05)
        bar(k, ST, c, b, .16, .16, .015)
    for t_ in (.3, .55, .78): p, q = V((-1.42, 13.3, 1.7)).lerp(V((-.55, 20.6, -.6)), t_), V((1.42, 13.3, 1.7)).lerp(V((.55, 20.6, -.6)), t_); bar(k, WH, p, q, .1, .1, .01)
    k.box(ST, (1.6, .36, .5), (0, 20.6, -.6), ch=.05); [k.lathe(BR, [(.12, -.05), (.34, -.06, 1), (.29, 0), (.34, .06, 1), (.12, .05)], (x, 20.62, -.45), 'x', 24) for x in (-.55, .55)]; k.cyl(SD, .04, 1.3, (0, 21.4, -.6), 'y', 8, .01); k.lathe(LP, [(0, 22.0), (.09, 22.04), (.1, 22.14), (0, 22.24)], (0, 0, -.6), 'y', 12); k.lathe(BR, [(.1, 22.24), (.12, 22.26, 1), (0, 22.34)], (0, 0, -.6), 'y', 12)
    pt.ladder(k, (-.9, 13.4, -2.9), (-.35, 20.4, -.8), .34, .016, .3, WH, out=(0, 0, -1), standoff=.12)
    with k.at((1.25, 14.95, .1), normal=(.25, .1, 1)): pt.horn(k, .8, .2, BR)
    with k.at((-1.25, 14.95, .1), normal=(-.25, .1, 1)): pt.horn(k, .6, .15, BR)
    put('slew', k)
    k = K(52); x, y, z = J['ticket']; k.box(PA, (.34, 1.0, .012), (0, y - .5, z + .03), ch=0)
    with k.at((0, y - .3, z + .038), normal=(0, 0, 1)): letters(k, 'LOT 1', .1, SD, .004, .62)
    [k.box(SD, (.24, .012, .004), (0, y - .5 - .07 * i, z + .038), ch=0) for i in range(6)]; put('ticket', k)
def lantern():
    x, y, z = J['lantern']; c = (0, 0, z); k = K(54); k.lathe(BR, [(.5, 14.9), (.86, 14.9, 1), (.9, 14.96), (.86, 15.04, 1), (.6, 15.08)], c, 'y', 40)
    # The lens: prisms in steps, a drum of glass with a bull's eye in front.
    pr = [(.60, 15.04)]
    for i in range(11): h = 15.06 + i * .1; b = .66 + .1 * math.sin(math.pi * (i + .5) / 11); pr += [(b, h + .01), (b + .045, h + .05), (b, h + .09)]
    k.lathe(LP, pr + [(.60, 16.18)], c, 'y', 44)
    for i in range(8): a = TAU * (i + .5) / 8; k.tube(BR, [(.84 * math.sin(a), 15.0, z + .84 * math.cos(a)), (.84 * math.sin(a), 16.2, z + .84 * math.cos(a))], .03, 6)
    with k.at((0, y, z + .74), normal=(0, 0, 1)): ring(k, BR, .36, .46, .0, .16, (0, 0, 0), 'z', 32); [k.lathe(LP, [(r + .05, .06), (r, .14 - r * .1), (r - .03, .06)], axis='z', n=32) for r in (.3, .22, .14)]; k.lathe(LP, [(.11, .06), (.08, .15), (0, .18)], axis='z', n=20)
    [ring(k, BR, .82, .88, h, h + .04, c, 'y', 40) for h in (15.38, 15.8)]; k.lathe(BR, [(.62, 16.16), (.9, 16.16, 1), (.94, 16.22), (.9, 16.28, 1), (.66, 16.42), (.34, 16.62), (.16, 16.66)], c, 'y', 40); k.lathe(BR, [(.16, 16.62), (.22, 16.7, 1), (.14, 16.82), (.2, 16.9), (0, 17.04)], c, 'y', 18); k.cyl(BR, .015, .7, (0, 17.3, z), 'y', 6, 0)
    [k.box(BR, (.06, .05, .16), (.9 * math.sin(a), 16.3, z + .9 * math.cos(a)), ch=.01, rot=(0, math.degrees(a), 0)) for a in [TAU * i / 16 for i in range(16)]]; put('lantern', k)
def jib():
    y = 13.4; z0 = 2.6; k = K(60)
    # Two legs from the feet, meeting in the box the inner jib runs in.
    for s in (-1, 1): 
        a, b = (s * 1.42, y), (s * .62, y); zz = [z0, z0 + 6.4]; P = lambda t, d: (lerp(a[0], b[0], t), y + d * lerp(.12, .52, t), lerp(zz[0], zz[1], t))
        for d in (-1, 1): bar(k, WH, P(0, d), P(1, d), .14, .14, .012)
        for i in range(8): bar(k, WH, P(i / 8, -1 if i % 2 else 1), P((i + 1) / 8, 1 if i % 2 else -1), .07, .06); bar(k, WH, P((i + 1) / 8, -1), P((i + 1) / 8, 1), .06, .06)
        k.lathe(BR, [(.12, -.16), (.24, -.16, 1), (.24, .16, 1), (.12, .16)], (s * 1.42, y, z0), 'x', 20)
    for t in (.35, .7): bar(k, WH, (-lerp(1.42, .62, t), y, z0 + 6.4 * t), (lerp(1.42, .62, t), y, z0 + 6.4 * t), .1, .1, .01)
    lattice(k, -.62, .62, y - .52, y + .52, z0 + 6.4, z0 + 16, 9)
    for zz in (z0 + 6.5, z0 + 15.9): [k.box(ST, (.1, 1.24, .22), (s * .7, y, zz), ch=.015) for s in (-1, 1)]; [k.box(ST, (1.5, .1, .22), (0, y + s * .6, zz), ch=.015) for s in (-1, 1)]
    for s in (-1, 1): k.box(ST, (.12, .5, .5), (s * .55, y + .7, z0 + 15.5), ch=.03); k.cyl(BR, .12, .3, (s * .55, y + .78, z0 + 15.5), 'x', 14, .02)
    with k.at((0, y + .02, z0 + 11)):
        for s in (-1, 1):
            with k.at((s * .71, 0, 0), normal=(s, 0, 0)): k.slab(SL, 5.4, .72, .03, ch=.01, ring=.15); k.rivets(ST, [(a * 2.6, b * .27, .03) for a in (-1, 1) for b in (-1, 0, 1)], .03, .02); letters(k, 'THE RECEIVER', .4, PA, .045, 1.02)
    k.lathe(LP, [(0, -.08), (.08, -.04), (.09, .03), (0, .1)], (0, y + .74, z0 + 15.9), 'y', 10); put('jib', k)
    k = K(61); lattice(k, -.42, .42, y - .36, y + .36, z0 + 1.2, z0 + 16.6, 15, chord=.1, web=.055)
    for i in range(38): k.box(ST, (.1, .05, .07), (0, y + .43, z0 + 1.5 + i * .4), ch=.01)
    k.box(ST, (.1, .06, 15.2), (0, y + .39, z0 + 8.9), ch=.01); k.box(ST, (.98, .9, .3), (0, y, z0 + 16.75), ch=.05); [k.box(ST, (.12, .7, .6), (s * .36, y, z0 + 16.95), ch=.04) for s in (-1, 1)]; k.cyl(BR, .17, 1.0, (0, y, z0 + 17), 'x', 18, .02); put('jib_in', k)
    # The fly: hangs a man's height lower, lies level when it sweeps, tapers to the sheaves.
    x, yy, zk = J['fly']; ya = yy - 1.3; k = K(62)
    for s in (-1, 1):
        with k.at((s * .52, yy, zk), normal=(s, 0, 0)): k.prism(SL, [(-.3, .3), (.3, .3), (.55, -.9), (.5, -1.75), (-.5, -1.75), (-.55, -.9)], -.045, .045, ch=.015, back=True, back_ch=True); k.cyl(BR, .24, .14, (0, 0, .02), 'z', 20, .02); k.rivets(ST, [(a * .42, -1.0 - b * .2, .045) for a in (-1, 1) for b in range(4)], .03, .02)
    lattice(k, -.56, .56, ya - .42, ya + .42, zk + .2, zk + 13.4, 13, taper=.72, chord=.12, web=.065)
    # A fender of oak along its underside: this is what goes down a quay.
    k.box(WD, (.5, .12, 12.8), (0, ya - .43, zk + 6.9), ch=.03); [k.box(ST, (.56, .16, .1), (0, ya - .42, zk + 1 + i * 1.5), ch=.015) for i in range(9)]; [k.box(PA, (.52, .125, .4), (0, ya - .432, zk + 1.7 + i * 1.5), ch=.006) for i in range(8)]
    for s in (-1, 1):
        for i in range(6): k.lathe(LP, [(0, -.05), (.05, -.03), (.06, .02), (0, .05)], (s * .66, ya, zk + 1.6 + 2.1 * i), 'x', 8)
    k.box(ST, (1.2, .5, .5), (0, ya, zk + 13.6), ch=.05)
    for e in (-1, 1):
        for d in (-1, 1): k.lathe(BR, [(.1, -.05), (.32, -.06, 1), (.27, 0), (.32, .06, 1), (.1, .05)], (e * .42, ya - .15, zk + 13.85 + d * .32), 'x', 22)
    for s in (-1, 1): k.box(ST, (.08, .5, 1.1), (s * .6, ya - .1, zk + 13.9), ch=.03); k.lathe(LP, [(0, -.1), (.1, -.05), (.12, .03), (0, .1)], (s * .6, ya + .28, zk + 13.9), 'y', 12)
    put('fly', k)
    for s, xx in (('l', -.55), ('r', .55)): a = J[f'luff_{s}']; k = K(63); k.cyl(SD, .035, 1.0, (a[0], a[1] - .5, a[2]), 'y', 8, 0); put(f'luff_{s}', k)
def grab():
    x, y, z = J['grab']; k = K(70); k.box(ST, (1.3, .34, .9), (0, y + .3, z), ch=.06); k.box(SD, (1.5, .16, .3), (0, y + .06, z), ch=.03)
    for sx in (-1, 1):
        for sz in (-1, 1): k.lathe(BR, [(.08, -.04), (.2, -.045, 1), (.16, 0), (.2, .045, 1), (.08, .04)], (sx * .42, y + .55, z + sz * .42), 'x', 18); k.box(ST, (.16, .3, .1), (sx * .42, y + .46, z + sz * .42), ch=.02)
    for s in (-1, 1): k.box(ST, (.12, .7, .34), (s * .68, y - .2, z), ch=.03); k.cyl(BR, .13, .22, (s * .68, y - .45, z), 'x', 16, .02)
    with k.at((0, y + .3, z + .455), normal=(0, 0, 1)): letters(k, 'SOLD', .2, PA, .015, .95)
    with k.at((0, y + .3, z - .455), normal=(0, 0, -1)): letters(k, 'SOLD', .2, PA, .015, .95)
    k.box(LP, (.5, .05, .04), (0, y + .5, z + .44), ch=.01); k.box(LP, (.5, .05, .04), (0, y + .5, z - .44), ch=.01); put('grab', k)
    # Jaws: two buckets of curved plate, ribbed, with teeth that pass between each other. p: the pin; shut they reach 1.15 m under it.
    for nme, s in (('jaw_a', 1), ('jaw_b', -1)):
        k = K(71); py = J[nme][1]; A = [math.radians(a) for a in range(0, 101, 10)]; R = 1.15
        arc_ = lambda r, xx: [(xx, py - r * math.cos(a) * (1.0), z + s * r * math.sin(a)) for a in A]
        k.loft(SL, [arc_(R, -.82), arc_(R, .82)], closed=False, flipn=s > 0); k.loft(SD, [arc_(R - .05, -.82), arc_(R - .05, .82)], closed=False, flipn=s < 0)
        for xx in (-.82, -.28, .28, .82): r_ = [arc_(R + .06, xx - .04), arc_(R + .06, xx + .04)]; k.loft(ST, r_, closed=False, flipn=s > 0); k.loft(ST, [arc_(R - .02, xx - .04), r_[0]], closed=False, flipn=s > 0); k.loft(ST, [r_[1], arc_(R - .02, xx + .04)], closed=False, flipn=s > 0)
        for e in (-1, 1):          # cheeks
            pts = [(0, 0)] + [(R * math.sin(a), -R * math.cos(a)) for a in A]
            with k.at((e * .84, py, z), normal=(1, 0, 0) if s < 0 else (-1, 0, 0)): k.prism(SL, pts, -.03, .03, ch=.01, back=True, back_ch=True)
            k.cyl(BR, .15, .14, (e * .84, py, z), 'x', 16, .02); bar(k, ST, (e * .7, py + .02, z + s * .1), (e * .7, py - .15, z + s * 1.02), .1, .1, .015)
        for j in range(5): xx = -.7 + .35 * j + (.09 if s > 0 else -.09); k.box(ST, (.13, .36, .1), (xx, py - R + .03, z + s * .03), ch=.02, warp=lambda p, c=py - R: V((p.x, p.y, p.z)) if p.y > c else V((xx + (p.x - xx) * .35, p.y, z + s * .03 + (p.z - z - s * .03) * .5)))
        bar(k, ST, (-.8, py - .12, z + s * 1.12), (.8, py - .12, z + s * 1.12), .14, .14, .02); put(nme, k)
    for i in range(4): a = J[f'rope_{i + 1}']; k = K(73); k.cyl(WI, .032, 1.0, (a[0], a[1] - .5, a[2]), 'y', 7, 0); put(f'rope_{i + 1}', k)
def crate(i):
    """A crate of salt: boards on a frame, iron corners, rope handles, a number, and the green label that says it is taken."""
    x, y, z = J[f'lot_{i}']; k = K(80 + i); h = (.75, .575, .75); k.box(WD, (1.4, 1.05, 1.4), (x, y, z), ch=.01)
    for n_, w in (((0, 0, 1), 1), ((0, 0, -1), 1), ((1, 0, 0), 1), ((-1, 0, 0), 1)):
        with k.at((x + n_[0] * .7, y, z + n_[2] * .7), normal=n_):
            for j in range(5): k.slab(WD, 1.38, .19, .02, 0, -.41 + j * .205, 0, ch=.006, g=.06 * ((i + j) % 3))
            for e in (-1, 1): k.box(WD, (.16, 1.14, .05), (e * .66, 0, .025), ch=.008); k.bolts(ST, [(e * .66, d * .41, .05) for d in (-1, 0, 1)], .022, .015, washer=False)
            k.box(WD, (1.2, .15, .05), (0, .49, .025), ch=.008); k.box(WD, (1.2, .15, .05), (0, -.49, .025), ch=.008)
            if n_[0]: k.tube(WI, [(-.22, .1, .03), (-.16, -.02, .08), (.16, -.02, .08), (.22, .1, .03)], .025, 6, fillet=.04)
            else: letters(k, f'LOT {113 + i}', .2, PA, .024, .82)
            # the label
            with k.at((.44, .27 if n_[0] else .3, .055)): k.slab(ST, .26, .16, .012, ch=.004); k.slab(LP, .22, .12, .02, ch=.006)
    with k.at((x, y + .525, z), normal=(0, 1, 0)): [k.slab(WD, 1.46, .27, .045, 0, -.58 + j * .29, 0, ch=.01) for j in range(5)]
    for sx in (-1, 1):
        for sz in (-1, 1): [k.box(ST, (.2, .12, .2), (x + sx * .67, y + e * .53, z + sz * .67), ch=.02) for e in (-1, 1)]
    put(f'lot_{i}', k)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'receiver/receiver.glb'
pontoon(); works(); house(); drum(); [cock(i) for i in (1, 2, 3, 4)]; [governor(i) for i in (1, 2, 3)]; suction(); slew(); lantern(); jib(); grab(); [crate(i) for i in range(1, 7)]
total = sum(COUNT.values()); print('[receiver]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[receiver] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
