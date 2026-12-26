"""Foreman, the bucket-wheel excavator that rebuilt itself into a torso. Joints and pivots come from src/boss/rig.json.
   tools/blender/run.sh tools/blender/boss/foreman.py [--fast] [--out file.glb]     (--fast: no occlusion bake)"""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/boss/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
Y, W_, SD, ST, AR, EYE, FUR, WK = 'M_boss_paint', 'M_boss_paint*', 'M_steel_dark', 'M_steel', 'M_armor', 'M_boss_eye', 'M_boss_furnace', 'M_boss_weak'
def preview_colours(table):
    """Give our own materials distinct preview colours: the GLB optimiser merges materials that look identical."""
    for n_, c in table.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
hp.reset(11); preview_colours({Y: (.58, .29, .02), EYE: (1, .06, .02), FUR: (1, .2, .03), WK: (1, .12, .01)}); rnd = random.Random(11); N = {}; COUNT = {}

class K(Kit):
    """Everything stays in one mesh per joint: no separate detail nodes on a machine this size."""
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k, pivot=None, parent=None): N[name] = k.node(name, pivot or J[name], N.get(parent or PAR.get(name))); return N[name]
def octagon(r, a0=22.5, n=8): return [(r * math.cos(math.radians(a0 + 360 / n * i)), r * math.sin(math.radians(a0 + 360 / n * i))) for i in range(n)]
def ringpts(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
def disc_bolts(k, c, axis, R, n, r=.06, h=.05, mat=SD):
    """Bolt circle on a face looking along a signed axis such as '+x'."""
    nrm = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis[1]]; s = -1 if axis[0] == '-' else 1
    with k.at(c, normal=tuple(s * a for a in nrm), up=(0, 1, 0) if axis[1] != 'y' else (0, 0, -1)): k.bolts(mat, ringpts(R, n), r, h, washer=False)
def side(k, x, s=1): return k.at((x, 0, 0), normal=(-s, 0, 0))          # local x = +z*s, y = up, extrudes towards -x*s
def tag(k, name, c, n, h, **o): k.decal(name, c, h, normal=n, off=.012, **o)

# ───────────────────────── crawler pods
def pod(q):
    x0, _, z0 = J['pod_' + q]; sx = 1 if x0 > 0 else -1; k = K()
    with k.at((x0, 0, z0)), k.flip('x', on=sx < 0):
        for x in (-.86, .86):
            k.box(SD, (1.1, 1.15, 4.3), (x, 1.42, 0), ch=.05, hide='tb'); [k.cyl(SD, .36, 1.34, (x, .56, -2.5 + i), 'x', 12, .05) for i in range(6)]; [k.cyl(ST, .2, 1.2, (x, 2.46, z), 'x', 8, .03) for z in (-1.4, 1.4)]
        k.box(SD, (.16, 1.9, 5.0), (0, 2.1, 0), ch=.02)
        for s in (1, -1):       # track frames seen from outside, with the road wheel caps
            with k.at((s * 1.40, 0, 0), normal=(s, 0, 0)):
                k.prism(Y, [(-2.4, .98), (2.4, .98), (2.62, 1.42), (2.3, 1.95), (1.6, 2.18), (-1.6, 2.18), (-2.3, 1.95), (-2.62, 1.42)], 0, .14, ch=.03, ring=.2); k.box(SD, (4.0, .12, .1), (0, 1.12, .17), ch=.02); [k.box(Y, (.12, .9, .09), (a, 1.56, .17), ch=.02) for a in (-1.9, -.65, .65, 1.9)]; k.bolts(SD, [(a, 1.86, .14) for a in (-1.5, -1.0, -.3, .3, 1.0, 1.5)], .05, .04, washer=False)
                with k.at((0, 1.52, .14)): pt.hatch(k, .8, .5, Y, .04, 8)
            for i in range(6): k.cyl(ST, .17, .1, (s * 1.56, .56, -2.5 + i), 'x', 10, .03); k.cyl(SD, .27, .05, (s * 1.51, .56, -2.5 + i), 'x', 12, .02)
        # Fender deck
        with side(k, 1.95, 1): k.prism(Y, [(-4.85, 2.12), (-3.5, 2.92), (3.5, 2.92), (4.85, 2.12), (4.85, 2.2), (3.52, 3.02), (-3.52, 3.02), (-4.85, 2.2)], 0, 3.9, ch=.02, back=True)
        for z in (-2.9, -1.5, 1.5, 2.9): k.box(SD, (3.7, .16, .14), (0, 2.86, z), ch=.02)
        k.hazard((1.965, 2.97, -3.5), (1.965, 2.97, 3.5), .1, (1, 0, 0), off=.006); k.box(SD, (3.6, .5, .05), (0, 1.95, 4.86), ch=.01); k.box(SD, (3.6, .5, .05), (0, 1.95, -4.86), ch=.01)
        with k.at((.75, 3.02, -2.55)): k.box(Y, (1.5, .55, .9), (0, .275, 0), ch=.05, hide='b'); k.box(SD, (1.54, .06, .94), (0, .5, 0), ch=.02); [k.box(ST, (.1, .12, .05), (a, .4, -.46), ch=.01) for a in (-.4, .4)]
        with k.at((.7, 3.02, 2.5)): k.cyl(SD, .33, 1.7, (0, .36, 0), 'z', 14, .06); [k.box(SD, (.8, .2, .1), (0, .1, z), ch=.02) for z in (-.55, .55)]; k.tube(ST, [(0, .68, -.5), (0, .95, -.5), (-.7, .95, -.5), (-.9, .5, -.9)], .05, 6, fillet=.15)
        pt.railing(k, (1.86, 3.02, -3.3), (1.86, 3.02, 3.3), h=1.05, post=1.65, mat=Y, r=.035, sides=5, toe=False); pt.ladder(k, (1.98, .75, -3.75), (1.98, 2.95, -3.75), w=.5, r=.03, step=.36, mat=Y, out=(1, 0, 0), sides=5)
        # Turntable that carries the leg
        k.cyl(SD, 1.25, .34, (0, 3.18, 0), 'y', 24, .05); k.cyl(ST, 1.0, .22, (0, 3.42, 0), 'y', 24, .04); disc_bolts(k, (0, 3.36, 0), '+y', 1.13, 14, .06, .05)
        for s in (1, -1): k.prism(Y, [(0, 0)], 0, 0) if False else None; k.box(Y, (.5, .55, 2.6), (s * 1.25, 3.2, 0), ch=.08, hide='b')
        # Final drive on the outside of the rear sprocket
        k.cyl(SD, .74, .42, (1.72, 1.42, 3.15), 'x', 20, .06); k.cyl(Y, .5, .5, (2.12, 1.42, 3.15), 'x', 16, .06); k.cyl(SD, .26, .55, (2.4, 1.72, 2.8), 'z', 10, .04); disc_bolts(k, (1.93, 1.42, 3.15), '+x', .62, 10, .05, .05); k.tube(SD, [(2.4, 1.72, 2.5), (2.4, 1.9, 2.1), (1.85, 2.6, 1.8), (1.4, 3.1, 1.2)], .05, 6, fillet=.3); k.tube(SD, [(2.5, 1.62, 2.5), (2.55, 1.8, 2.0), (1.95, 2.5, 1.6), (1.55, 3.1, 1.0)], .04, 6, fillet=.3)
        tag(k, 'lbl_pinch', (1.56, 1.52, -1.3), (1, 0, 0), .34); tag(k, 'leak_oil_1', (1.95, .8, 3.15), (1, 0, 0), .9); tag(k, 'no_step', (1.98, 2.55, 3.9), (1, .3, 0), .2)
    with k.at((x0, 0, z0)): tag(k, {'fl': 'num_01', 'fr': 'num_02', 'bl': 'num_03', 'br': 'num_04'}[q], (sx * 1.565, 1.55, 1.25), (sx, 0, 0), .62)
    put('pod_' + q, k)
    for nm, dz, teeth in (('drive_' + q, 3.15, 13), ('idler_' + q, -3.15, 0)):
        k = K(); c = (x0, 1.42, z0 + dz)
        with k.at(c):
            for x in (-.86, .86):
                k.cyl(SD, 1.1 if teeth else 1.2, 1.3, (x, 0, 0), 'x', 26, .07)
                for s in (-1, 1): k.lathe(ST, [(1.06, .0), (.98, .05), (.5, .05), (.42, .14), (0, .14)] if s > 0 else [(0, -.14), (.42, -.14), (.5, -.05), (.98, -.05), (1.06, 0)], (x + s * .652, 0, 0), 'x', 20); [k.box(SD, (.05, .5, .13), (x + s * .69, .74 * math.cos(TAU * i / 6), .74 * math.sin(TAU * i / 6)), ch=0, rot=(math.degrees(TAU * i / 6), 0, 0)) for i in range(6)]
                for i in range(teeth): a = TAU * i / teeth; k.box(SD, (.9, .24, .2), (x, 1.14 * math.cos(a), 1.14 * math.sin(a)), ch=.03, rot=(math.degrees(a), 0, 0))
        put(nm, k, c, 'pod_' + q)

def leg(q):
    H, P = V(J['leg_' + q]), V(J['pod_' + q]); d = P - H; L = d.length; k = K(); M = along(H, P)
    with k.at(mat=M):
        prof = arc(0, 0, 1.02, 90, 270, 7) + [(1.6, -.86), (4.6, -.62)] + arc(L - .25, 0, .72, -80, 80, 5) + [(4.9, .98), (3.9, 1.12), (1.5, 1.16)]
        for x in (-.52, .52):
            with k.at((x, 0, 0), normal=(-1, 0, 0)): k.prism(Y, prof, -.16, .16, ch=.05, back=True, back_ch=True, ring=.22)
        k.box(Y, (.9, .12, 3.6), (0, .98, 2.7), ch=.02); k.box(SD, (.9, .12, 3.6), (0, -.7, 2.9), ch=.02); [k.box(SD, (1.32, .1, .16), (0, -.02 + .9, z), ch=.02) for z in (1.6, 2.6)]
        for s in (1, -1):
            with k.at((s * .68, 0, 0), normal=(s, 0, 0)): sg = -s; k.cyl(SD, .62, .16, (0, 0, .06), 'z', 18, .04); k.cyl(ST, .36, .3, (0, 0, .1), 'z', 12, .05); k.bolts(SD, ringpts(.5, 8, .14), .05, .04, washer=False); k.slab(Y, 1.5, .8, .05, sg * 2.5, .15, .0, ch=.02); k.bolts(SD, [(sg * 2.5 + a, .15 + b, .05) for a in (-.66, .66) for b in (-.3, .3)], .045, .04, washer=False); k.box(Y, (.14, 1.5, .08), (sg * 1.45, .1, .03), ch=.02); k.box(Y, (.14, 1.35, .08), (sg * 3.55, .1, .03), ch=.02)
        for x in (-.3, .3):
            with k.at((x, 0, 0), normal=(-1, 0, 0)): k.prism(SD, [(3.8, 1.0), (5.0, .9)] + arc(4.4, 1.15, .3, 0, 180, 5), -.08, .08, ch=.02, back=True)
        for i, x in enumerate((-.32, -.16, .0)): k.tube(SD, [(x, 1.1, .4), (x, 1.16, 1.6), (x, 1.2, 3.2), (x - .1, 1.0, 4.9), (x, .7, 5.6)], .045, 5, fillet=.3)
    k.cyl(SD, .86, 1.25, (P.x, P.y + .72, P.z), 'y', 20, .08); k.cyl(Y, .62, .3, (P.x, P.y + 1.45, P.z), 'y', 16, .06); disc_bolts(k, (P.x, P.y + 1.35, P.z), '+y', .74, 10, .06, .05)
    put('leg_' + q, k)

# ───────────────────────── chassis and turntable
def chassis():
    k = K(); up = dict(normal=(0, 1, 0), up=(0, 0, -1))
    with k.at((0, 0, 0), **up): k.prism(Y, octagon(5.35), 5.9, 7.85, ch=.14, back=True); k.prism(SD, octagon(4.6), 4.95, 5.92, ch=.12, back=True, front=False); k.prism(SD, octagon(5.5), 7.45, 7.62, ch=.03, back=True)
    ap = 5.35 * math.cos(math.radians(22.5))
    for i in range(8):
        a = math.radians(45 * i); c = (ap * math.cos(a), 0, ap * math.sin(a))
        with k.at((c[0], 6.75, c[2]), normal=(math.cos(a), 0, math.sin(a))):
            if i % 2: continue
            pt.wall(k, -1.95, 1.95, -.78, .62, Y, cols=1.3, rows=1.4, t=.04, gap=.03, rivet=.42, r=.034, seed=20 + i)
            if i == 6: k.box(SD, (3.7, .8, .06), (0, -.08, .08), ch=.03); tag(k, 'foreman', (0, -.08, .11), (0, 0, 1), .54)
            if i in (0, 4): pt.louvre(k, 1.5, .7, 5, fmat=SD, proud=True); tag(k, 'lbl_hot', (1.35, 0, .06), (0, 0, 1), .42)
            if i == 2: tag(k, 'serial_2', (-.6, .3, .06), (0, 0, 1), .2); tag(k, 'max_load', (.4, -.4, .06), (0, 0, 1), .26)
    for sx in (1, -1):
        for sz in (1, -1):          # hip brackets and ram towers
            H = (sx * 4.6, 6.6, sz * 4.6); n = V((3.8 * sx, 0, 3.4 * sz)).normalized()
            with k.at(H, normal=tuple(n)):
                for x in (-1.0, 1.0): k.prism(Y, [(-.24, -1.15), (.24, -1.15), (.24, 1.1), (-.24, 1.1)], -1.6, .1, ch=0) if False else k.box(Y, (.5, 2.3, 2.3), (x, 0, -.35), ch=.12); k.cyl(SD, .74, .16, (x * 1.3, 0, .1), 'x', 16, .04)
                k.cyl(ST, .4, 2.9, (0, 0, 0), 'x', 14, .05); k.box(SD, (1.5, 2.0, .3), (0, 0, -1.35), ch=.04)
            with k.at((sx * 4.0, 7.85, sz * 4.0), normal=tuple(n)):
                for x in (-.34, .34): k.box(SD, (.16, 1.0, .9), (x, .3, 0), ch=.05)
                k.cyl(ST, .15, .95, (0, .65, 0), 'x', 10, .03)
    k.lathe(SD, [(4.75, 7.85), (4.75, 8.12), (4.5, 8.2), (4.5, 8.56), (3.2, 8.56)], n=48); [k.box(SD, (.2, .26, .24), (4.82 * math.cos(TAU * i / 60), 8.0, 4.82 * math.sin(TAU * i / 60)), ch=0, rot=(0, -math.degrees(TAU * i / 60), 0)) for i in range(60)]
    # Service platforms with railings, for scale
    for i in (0, 2, 4, 6):
        a = math.radians(45 * i); c = (ap * math.cos(a), 0, ap * math.sin(a))
        with k.at((c[0], 7.86, c[2]), normal=(math.cos(a), 0, math.sin(a))):
            k.box(ST, (4.3, .08, 1.15), (0, .04, .5), ch=.01); [pt.gusset(k, SD, (x, 0, .1), (x, -.7, .1), (x, 0, 1.0), .06) for x in (-1.8, -.6, .6, 1.8)]; pt.railing(k, (-2.1, .08, 1.05), (2.1, .08, 1.05), h=1.05, post=1.05, mat=Y, r=.03, sides=5); [pt.railing(k, (x, .08, .2), (x, .08, 1.05), h=1.05, post=.9, mat=Y, r=.03, sides=5, toe=False) for x in (-2.1, 2.1)]
    pt.ladder(k, (1.5, 3.4, -6.05), (1.5, 8.9, -6.05), w=.5, r=.03, step=.34, mat=Y, out=(0, 0, -1), sides=5); pt.ladder(k, (6.05, 3.6, -1.5), (6.05, 8.9, -1.5), w=.5, r=.03, step=.34, mat=Y, out=(1, 0, 0), sides=5)
    # Belly: gearbox, sump, pipework
    k.cyl(SD, 2.1, .9, (0, 4.6, 0), 'y', 24, .12); k.cyl(Y, 1.0, .7, (0, 3.95, 0), 'y', 18, .1); disc_bolts(k, (0, 4.15, 0), '-y', 1.6, 14, .08, .06); k.box(SD, (2.2, .9, 1.4), (2.6, 4.6, 1.4), ch=.1); k.box(Y, (1.6, .8, 2.2), (-2.6, 4.65, .8), ch=.1); [pt.pipe(k, ST, p, .1, 7, fillet=.35, flanges=(.7, -.7)) for p in ([(-3.6, 5.0, -2.6), (-3.6, 4.4, -2.6), (3.4, 4.4, -2.6), (3.4, 5.0, -2.6)], [(1.4, 5.0, 3.6), (1.4, 4.3, 3.6), (1.4, 4.3, -1.5), (1.4, 5.0, -1.5)])]
    put('chassis', k)

def waist():
    k = K(); k.lathe(Y, [(3.0, 8.55), (4.62, 8.62), (4.7, 8.7), (4.7, 9.02), (4.6, 9.1), (0, 9.1)], n=44); k.lathe(SD, [(4.74, 8.78), (4.8, 8.8), (4.8, 8.92), (4.74, 8.94)], n=44)
    for s in (1, -1):
        with k.flip('x', on=s < 0):
            with side(k, 3.95, 1): k.prism(Y, [(-2.5, 9.05), (2.3, 9.05), (1.5, 9.9)] + [(1.25 * math.cos(math.radians(a)), 9.6 + 1.25 * math.sin(math.radians(a))) for a in (30, 60, 90, 120, 150)] + [(-1.6, 9.9)], 0, .75, ch=.07, back=True)
            k.cyl(SD, .85, .2, (4.02, 9.6, 0), 'x', 20, .05); k.cyl(ST, .5, .36, (4.05, 9.6, 0), 'x', 14, .06); disc_bolts(k, (4.12, 9.6, 0), '+x', .68, 10, .06, .05)
            for z in (-3.35, 3.35): k.cyl(SD, .5, .9, (2.3, 9.5, z) if z > 0 else (1.2, 9.5, -3.7), 'y', 14, .06); k.cyl(Y, .34, .5, (2.3, 10.1, z) if z > 0 else (1.2, 10.1, -3.7), 'y', 12, .06)
            k.box(SD, (.5, .7, .6), (2.75, 9.35, -3.7), ch=.06)
    k.cyl(SD, .52, 1.7, (0, 9.72, 3.5), 'x', 18, .04); [k.cyl(Y, .78, .12, (x, 9.72, 3.5), 'x', 20, .03) for x in (-.9, .9)]; k.box(SD, (2.2, .5, .9), (0, 9.3, 3.5), ch=.05); pt.railing(k, (-2.6, 9.1, 3.95), (2.6, 9.1, 3.95), h=1.05, post=1.3, mat=Y, r=.03, sides=5); tag(k, 'keep_clear', (0, 8.86, -4.72), (0, 0, -1), .2)
    put('waist', k)

# ───────────────────────── torso
def torso():
    k = K(); k.cyl(SD, .95, 6.3, (0, 9.6, 0), 'x', 24, .06); k.cyl(ST, .55, 7.7, (0, 9.6, 0), 'x', 18, .05)
    frame_ = [(1.4, 8.75), (3.1, 9.9), (4.6, 12.4), (4.6, 16.2), (3.4, 17.9), (-2.9, 17.9), (-4.3, 16.8), (-4.3, 12.0), (-2.9, 10.0), (-1.3, 8.7)]
    for s in (1, -1):
        with k.flip('x', on=s < 0):
            with side(k, 4.25, 1): k.prism(Y, frame_, 0, .85, ch=.1, back=True, ring=.3)
            with k.at((4.27, 0, 0), normal=(1, 0, 0)):      # local x = -z
                for a, b in zip(frame_, frame_[1:] + frame_[:1]): pt.bar(k, Y, (-a[0] * .965, 13.4 + (a[1] - 13.4) * .965, .06), (-b[0] * .965, 13.4 + (b[1] - 13.4) * .965, .06), .34, .14, .03, up=(0, 0, 1))
                for x, y, r in ((-.2, 11.2, .62), (-2.6, 13.2, .5), (2.2, 13.2, .58)): k.cyl(SD, r + .14, .1, (x, y, .05), 'z', 20, .03); k.cyl('M_steel_dark', r, .04, (x, y, .1), 'z', 18, 0); k.bolts(SD, [(x + p[0], y + p[1], .1) for p in ringpts(r + .07, 10)], .035, .03, washer=False)
                pt.wall(k, -3.3, 3.2, 14.6, 17.1, Y, cols=1.7, rows=1.3, t=.05, gap=.03, rivet=.45, r=.036, seed=41 + s); [k.box(Y, (.2, 5.0, .16), (x, 13.3, .1), ch=.03) for x in (-1.3, .9)]
            # Flank machinery between the frames and the drum
            k.box(SD, (.9, 4.4, 5.4), (3.0, 12.8, .4), ch=.08)
    # The firebox: a locomotive boiler lying on its side, door ring to the front
    k.lathe(FUR, [(0, -2.6), (1.95, -2.6), (2.02, -4.5)], (0, 13, 0), 'z', 36); k.lathe(SD, [(2.02, -4.5), (2.12, -4.55), (2.12, -5.92), (2.2, -5.98), (3.28, -5.98), (3.36, -5.9), (3.36, -5.35), (3.06, -5.3), (3.06, -4.4), (3.2, -4.36), (3.2, -4.05), (3.06, -4.0), (3.06, -1.9), (3.2, -1.86), (3.2, -1.5), (3.06, -1.46), (3.06, 1.8), (2.6, 2.3), (0, 2.3)], (0, 13, 0), 'z', 44)
    disc_bolts(k, (0, 13, -5.98), '-z', 3.08, 26, .085, .08, ST); k.lathe(ST, [(2.3, 0), (2.36, -.07), (2.62, -.07), (2.68, 0)], (0, 13, -5.98), 'z', 44)
    with k.at((0, 13, -4.75), normal=(0, 0, -1)):       # burner nozzles around the throat
        for i in range(12):
            a = TAU * i / 12
            with k.at((1.95 * math.cos(a), 1.95 * math.sin(a), 0), rot=(0, 0, math.degrees(a) + 90)): k.box(SD, (.3, .5, .4), (0, .12, 0), ch=.05); k.cyl(SD, .11, .4, (0, .42, 0), 'y', 8, .02)
    [k.tube(SD, [(-1.9 * math.cos(math.asin(y / 2.0)), 13 + y, -3.5), (1.9 * math.cos(math.asin(y / 2.0)), 13 + y, -3.5)], .09, 6) for y in (-1.2, -.6, 0, .6, 1.2)]
    for s in (1, -1):
        for y in (11.75, 14.25): k.cyl(ST, .21, .75, (s * 2.45, y, -5.95), 'y', 12, .03); k.box(SD, (.75, .5, .7), (s * 2.85, y, -5.75), ch=.07)
        k.box(SD, (.6, .7, .9), (s * 3.75, 13.0, -4.95), ch=.08); k.box(SD, (.8, .8, .8), (s * 2.75, 12.6, -4.25), ch=.1)
    # Chin plate under the furnace, with a slag chute
    pt.plated(k, Y, [(3.2, 9.9, -3.7), (-3.2, 9.9, -3.7), (-3.4, 11.0, -4.7), (3.4, 11.0, -4.7)], 4, 1, t=.08, rivet=.4, r=.04, seed=3); k.box(SD, (1.5, 1.3, 1.0), (0, 10.0, -4.2), ch=.1); k.hazard((1.0, 10.75, -4.72), (-1.0, 10.75, -4.72), .3, (0, 0, -1), off=.02); tag(k, 'scorch', (0, 11.2, -5.99), (0, 0, -1), 1.6)
    # Shoulder yoke
    k.box(Y, (14.4, 3.0, 5.2), (0, 19.15, .1), ch=.3)
    for sz in (-1, 1):
        with k.at((0, 0, .1 + sz * 2.6), normal=(0, 0, sz)): pt.wall(k, -6.8, 6.8, 17.95, 20.35, Y, cols=2.3, rows=1.25, t=.06, gap=.035, rivet=.5, r=.042, seed=7 + sz, holes=[(-2.9, 2.9, 17.9, 19.0)] if sz < 0 else [(-4.4, 4.4, 17.9, 20.4)])
    k.box(SD, (7.3, 1.42, .16), (0, 19.7, -2.6), ch=.05); [k.cyl(ST, .09, .1, (sx * 3.45, 19.7 + sy * .55, -2.7), 'z', 8, .02) for sx in (-1, 1) for sy in (-1, 1)]; tag(k, 'foreman', (0, 19.7, -2.69), (0, 0, -1), 1.08); k.hazard((7.0, 17.98, -2.57), (3.0, 17.98, -2.57), .26, (0, 0, -1), off=.02); k.hazard((-3.0, 17.98, -2.57), (-7.0, 17.98, -2.57), .26, (0, 0, -1), off=.02)
    for x in (-4.9, 4.9): k.box(SD, (.36, 3.3, .3), (x, 19.1, -2.62), ch=.05)
    # Rain and soot
    for x, n_, h in ((-6.1, 'leak_rust_1', 2.0), (-3.9, 'leak_rust_2', 1.7), (3.6, 'leak_rust_1', 1.8), (6.2, 'leak_oil_2', 1.6), (.9, 'leak_oil_1', 1.2)): tag(k, n_, (x, 18.9, -2.61), (0, 0, -1), h)
    for s in (1, -1):               # shoulder bearings and pod pedestals
        with k.flip('x', on=s < 0):
            k.lathe(SD, [(2.25, 6.9), (2.25, 7.35), (2.05, 7.45), (2.05, 7.75), (1.55, 7.85), (0, 7.85)], (0, 19, -.5), 'x', 36); disc_bolts(k, (7.75, 19, -.5), '+x', 1.8, 18, .08, .08); k.cyl(SD, 1.0, .9, (5.7, 21.0, .9), 'y', 24, .08); k.cyl(ST, .8, .5, (5.7, 21.6, .9), 'y', 20, .05); disc_bolts(k, (5.7, 21.45, .9), '+y', .9, 12, .06, .05)
            pt.railing(k, (3.4, 20.65, -2.2), (3.4, 20.65, 2.2), h=1.05, post=1.4, mat=Y, r=.032, sides=5)
    k.box(SD, (3.0, .5, 2.4), (0, 20.85, -1.3), ch=.08); k.cyl(SD, 1.0, .35, (0, 21.15, -1.9), 'y', 24, .05)
    # Back: engine house with radiators and fans
    k.box(Y, (6.9, 6.6, 3.0), (0, 13.9, 3.3), ch=.2)
    with k.at((0, 0, 4.8), normal=(0, 0, 1)):
        for x in (-1.75, 1.75):
            with k.at((x, 15.2, 0)): pt.louvre(k, 2.7, 2.6, 9, fmat=SD, proud=True)
        for x in (-1.75, 1.75): k.lathe(SD, [(1.15, .02), (1.3, .02), (1.3, .3), (1.15, .3), (1.1, .02)], (x, 12.1, 0), 'z', 26); k.cyl(SD, 1.12, .02, (x, 12.1, .04), 'z', 24, 0); [k.box(ST, (.26, 1.9, .05), (x, 12.1, .16), ch=.01, rot=(0, 20, a)) for a in (0, 45, 90, 135)]; k.cyl(SD, .22, .2, (x, 12.1, .2), 'z', 12, .03)
        tag(k, 'coolant', (0, 13.55, .03), (0, 0, 1), .32); tag(k, 'lbl_hot', (0, 12.2, .03), (0, 0, 1), .5)
    # Stacks, scorched at the top
    for x, z, top, r in ((-3.6, 4.4, 28.4, .46), (-1.9, 5.0, 27.4, .46), (-.3, 5.1, 25.6, .38)):
        k.lathe(SD, [(r, 17.2), (r, top - .5), (r + .06, top - .45), (r + .06, top), (r - .06, top), (r - .08, top - 1.2)], (x, 0, z), 'y', 18); k.lathe(ST, [(r + .1, 20.9), (r + .16, 20.95), (r + .16, 23.6), (r + .1, 23.65)], (x, 0, z), 'y', 18); [k.lathe(SD, [(r, y - .12), (r + .1, y - .1), (r + .1, y + .1), (r, y + .12)], (x, 0, z), 'y', 18) for y in (18.4, 20.2, 24.6)]
        with k.at((x, top + .02, z + r * .8), rot=(-38, 0, 0)): k.cyl(SD, r + .05, .05, (0, 0, -r * .8), 'y', 16, .01)
    [k.box(SD, (4.0, .12, .12), (-2.0, y, 4.55), ch=.02) for y in (22.0, 25.0)]
    # The surviving pylon: an A-frame with sheaves at the top, and stays to the arm and the ballast
    ap_ = V((3.6, 32.8, 4.6))
    for x in (1.7, 5.9):
        b = V((x, 20.6, 1.9)); c = V((x + (.3 if x < 3 else -.1), 20.6, 4.0)); pt.bar(k, Y, b, ap_ + V(((x - 3.6) * .08, 0, -.15)), .5, .42, .05); pt.bar(k, Y, c, b.lerp(ap_, .45) + V((0, 0, .15)), .3, .3, .04); k.box(SD, (.9, .5, 2.9), (x, 20.75, 2.8), ch=.08)
    for t0, t1 in ((.18, .18), (.4, .4), (.62, .62), (.82, .82)):
        a, b = V((1.7, 20.6, 1.9)).lerp(ap_, t0), V((5.9, 20.6, 1.9)).lerp(ap_, t1); pt.bar(k, Y, a, b, .22, .22, .03)
    for t0, t1, s in ((.18, .4, 0), (.4, .62, 1), (.62, .82, 0)): p, q = V((1.7, 20.6, 1.9)), V((5.9, 20.6, 1.9)); (p, q) = (q, p) if s else (p, q); pt.rod(k, SD, p.lerp(ap_, t0), q.lerp(ap_, t1), .07, 6)
    pt.ladder(k, (5.55, 21.0, 1.75), (4.05, 32.0, 4.2), w=.45, r=.028, step=.42, mat=Y, out=(0, 0, -1), sides=4); k.box(SD, (1.5, .55, .7), tuple(ap_ + V((0, .1, 0))), ch=.08); [k.cyl(ST, .52, .16, tuple(ap_ + V((x, -.25, .15))), 'x', 18, .04) for x in (-.4, 0, .4)]; k.cyl(SD, .06, 1.6, tuple(ap_ + V((.5, 1.1, 0))), 'y', 6, 0); k.cyl(WK, .11, .2, tuple(ap_ + V((.5, 1.95, 0))), 'y', 10, .03)
    # The other one broke off years ago
    for x, h, lean in ((-2.2, 25.0, .4), (-6.0, 24.2, -.1)):
        b = V((x, 20.6, 1.9)); e = b.lerp(V((-3.9, 32.8, 4.6)), (h - 20.6) / 12.2); pt.bar(k, Y, b, e, .5, .42, .05); f = e + V((lean * 1.4, 1.1, 1.6)); pt.bar(k, Y, e, f, .46, .38, .04); [pt.rod(k, SD, f, f + V((rnd.uniform(-.4, .4), rnd.uniform(.2, .7), rnd.uniform(.1, .6))), .05, 5) for _ in range(3)]; k.box(SD, (.9, .5, 1.6), (x, 20.75, 2.2), ch=.08)
    p, q = V((-2.2, 20.6, 1.9)), V((-6.0, 20.6, 1.9)); g = V((-3.9, 32.8, 4.6)); pt.bar(k, Y, p.lerp(g, .22), q.lerp(g, .2), .22, .22, .03); pt.rod(k, SD, p.lerp(g, .05), q.lerp(g, .2), .07, 6)
    k.tube(SD, [(-4.6, 24.6, 3.0), (-4.9, 25.3, 3.4), (-4.9, 26.3, 3.6)], .06, 6)
    # Cannon barbette and machine-gun bracket on the chest
    k.box(SD, (2.5, 2.5, 1.6), (-4.9, 14.7, -3.2), ch=.25); k.lathe(AR, [(1.02, -4.75), (1.25, -4.6), (1.4, -4.0)], (-4.9, 14.7, 0), 'z', 26); disc_bolts(k, (-4.9, 14.7, -4.0), '-z', 1.22, 12, .06, .06); k.box(SD, (1.3, 1.0, 1.4), (4.7, 11.7, -3.8), ch=.12); k.box(Y, (1.6, .3, 1.8), (4.7, 12.35, -3.7), ch=.06)
    # A walkway with a ladder past the furnace: people used to work here
    k.box(ST, (2.1, .08, 1.3), (4.9, 15.9, -4.6), ch=.01); [pt.gusset(k, SD, (x, 15.86, -4.0), (x, 14.9, -4.0), (x, 15.86, -5.2), .07) for x in (4.1, 5.7)]; pt.railing(k, (5.95, 15.94, -4.0), (5.95, 15.94, -5.2), h=1.05, post=1.1, mat=Y, r=.03, sides=5); pt.railing(k, (3.9, 15.94, -5.2), (5.95, 15.94, -5.2), h=1.05, post=1.0, mat=Y, r=.03, sides=5); pt.ladder(k, (5.4, 12.6, -4.35), (5.4, 16.0, -4.35), w=.5, r=.03, step=.34, mat=Y, out=(0, 0, -1), sides=5); pt.ladder(k, (3.9, 16.0, -2.95), (3.9, 21.2, -2.95), w=.5, r=.03, step=.34, mat=Y, out=(0, 0, -1), sides=5)
    with k.at((4.95, 15.95, -4.02), normal=(0, 0, -1)): pt.door(k, .95, 1.55, Y, SD, window=False)
    # Pipes that go somewhere: steam from the drum to the stacks, hydraulics to the shoulders
    for path, r, fl in (([(1.2, 15.8, -.6), (1.2, 16.9, -.6), (1.2, 17.7, 1.0), (1.2, 17.7, 3.2)], .22, (.6,)), ([(-3.4, 14.9, -4.3), (-3.4, 16.6, -4.0), (-3.4, 17.4, -3.2), (-5.2, 17.6, -3.0), (-6.9, 17.6, -2.7), (-7.4, 18.3, -1.6)], .16, (1.0, -.8)), ([(3.3, 15.2, -4.4), (3.3, 16.9, -3.9), (3.3, 17.6, -3.0), (6.4, 17.6, -2.9), (7.4, 18.1, -1.9)], .14, (.8, -.8)), ([(-3.7, 10.6, -4.0), (-3.9, 12.0, -4.9), (-3.9, 13.6, -4.7), (-4.4, 13.9, -3.9)], .11, ()), ([(3.6, 10.4, -3.8), (4.0, 11.0, -4.3), (4.2, 11.4, -4.2)], .09, ())): pt.pipe(k, ST if r > .15 else SD, path, r, 9, fillet=.45, flanges=fl)
    pt.cables(k, [(-2.9, 20.7, -1.0), (-1.6, 20.9, -.6), (0, 21.0, -.9), (.8, 21.2, -1.4)], 4, .05, .18, SD, .4, 3, 5); pt.cables(k, [(6.9, 17.9, 1.8), (6.0, 17.6, 2.9), (4.0, 17.2, 3.2), (3.4, 16.0, 3.4)], 5, .05, .2, SD, .5, 5, 5)
    tag(k, 'num_01', (6.2, 19.4, -2.6), (0, 0, -1), .9); tag(k, 'lbl_robot', (-6.2, 19.5, -2.6), (0, 0, -1), .62)
    put('torso', k)

    k = K()         # what burns: a caged fuel basket
    with k.at((0, 13, -3.6)):
        k.lathe(FUR, [(0, -.95), (.55, -.85), (1.0, -.35), (1.05, .1), (.8, .6), (0, .8)], (0, 0, 0), 'z', 20); [k.tube(SD, [(1.12 * math.cos(t) * math.cos(a), 1.12 * math.cos(t) * math.sin(a), -1.05 * math.sin(t)) for t in [math.radians(x) for x in range(-20, 91, 22)]], .075, 5) for a in [TAU * i / 7 for i in range(7)]]; k.lathe(SD, [(1.1, -.12), (1.24, -.1), (1.24, .1), (1.1, .12)], (0, 0, 0), 'z', 22)
    put('core', k)
    for q, s in (('l', -1), ('r', 1)):      # doors: half discs with ribs, viewing slots and heavy straps
        k = K()
        with k.flip('x', on=s < 0):
            with k.at((0, 13, -6.05), normal=(0, 0, -1)):   # local x = -x
                half = [(-.05, -2.3)] + [(-2.3 * math.cos(math.radians(a)) - .05, 2.3 * math.sin(math.radians(a))) for a in range(-80, 81, 16)] + [(-.05, 2.3)]; k.prism(AR, half, 0, .34, ch=.07, back=True, ring=.3); k.prism(SD, [(a * .84 - .1, b * .84) for a, b in half], .33, .44, ch=.05); k.box(SD, (.2, 4.3, .16), (-.16, 0, .42), ch=.04)
                for y in (-1.25, 1.25): k.box(ST, (2.15, .42, .2), (-1.35, y, .5), ch=.06); k.bolts(SD, [(x, y + b, .6) for x in (-.6, -1.1, -1.6) for b in (-.12, .12)], .05, .05, washer=False)
                for y in (-.36, 0, .36): k.box(SD, (1.0, .26, .1), (-1.15, y, .48), ch=.03); k.box(FUR, (.82, .11, .05), (-1.15, y, .53), ch=.02)
                k.box(SD, (.5, .4, .3), (-1.5, 0, .56), ch=.05)
            for y in (11.75, 14.25): k.cyl(SD, .27, .5, (2.45, y, -6.0), 'y', 12, .04) if False else k.box(ST, (.7, .4, .3), (2.3, y, -6.45), ch=.06)
        put('door_' + q, k)

    k = K(); k.cyl(SD, .98, .9, (-4.9, 14.7, -4.55), 'z', 24, .1) if False else k.lathe(SD, [(0, -5.35), (.5, -5.35), (.82, -5.0), (1.0, -4.5), (1.0, -4.0), (.8, -3.6)], (-4.9, 14.7, 0), 'z', 24); put('cannon', k)
    k = K(); k.lathe(ST, [(0, -8.35), (.2, -8.35), (.24, -9.28), (.44, -9.3), (.5, -9.2), (.5, -8.55), (.4, -8.45), (.33, -8.4), (.33, -6.6), (.42, -6.55), (.42, -5.2)], (-4.9, 14.7, 0), 'z', 20); [k.box(SD, (.16, 1.12, .2), (-4.9, 14.7, z), ch=.03) for z in (-8.75, -9.0)]; k.box(SD, (.5, .3, 1.7), (-4.9, 15.15, -5.9), ch=.06); put('cannon_barrel', k)
    k = K(); k.box(SD, (.9, .7, 1.1), (4.7, 11.5, -4.6), ch=.1); [k.tube(ST, [(4.7 + x, 11.52, -5.0), (4.7 + x, 11.52, -6.6)], .07, 8) for x in (-.18, .18)]; [k.cyl(SD, .12, .7, (4.7 + x, 11.52, -5.5), 'z', 10, .02) for x in (-.18, .18)]; k.box(AR, (1.3, .9, .1), (4.7, 11.55, -5.05), ch=.04); put('mg', k)

    # Break-away chest armour
    for nm, quad, seed in (('plate_c1', [(-3.5, 15.3, -4.75), (-6.6, 15.6, -3.2), (-6.7, 17.7, -3.0), (-3.7, 18.0, -3.6)], 1), ('plate_c2', [(6.6, 15.9, -3.2), (3.6, 15.5, -4.75), (3.7, 18.0, -3.6), (6.7, 17.8, -3.0)], 2), ('plate_c3', [(2.7, 16.45, -5.5), (-2.7, 16.45, -5.5), (-2.3, 18.7, -3.4), (2.3, 18.7, -3.4)], 4)):
        k = K(); pt.plated(k, AR, quad, 2, 1, t=.2, gap=.02, rivet=.42, r=.05, seed=seed, ch=.05, back=SD); c = sum((V(p) for p in quad), V((0, 0, 0))) / 4; [pt.bar(k, SD, V(a).lerp(c, .12), V(b).lerp(c, .12), .14, .3, .02) for a, b in zip(quad, quad[1:] + quad[:1])]
        if nm == 'plate_c3': n = (V(quad[1]) - V(quad[0])).cross(V(quad[3]) - V(quad[0])).normalized(); k.hazard(V(quad[0]).lerp(V(quad[3]), .12) + n * .24, V(quad[1]).lerp(V(quad[2]), .12) + n * .24, .3, tuple(n), off=.02)
        q_ = [V(p) for p in quad]; up_ = (q_[3] - q_[0]).normalized(); al = (q_[1] - q_[0]).normalized(); n = al.cross(up_).normalized(); at_ = lambda u, v: q_[0].lerp(q_[1], u).lerp(q_[3].lerp(q_[2], u), v)
        for u in ((.18, .5, .82) if nm == 'plate_c3' else (.3, .72)): a_, b_ = at_(u, .06) + n * .26, at_(u, .94) + n * .26; pt.bar(k, SD, a_, b_, .3, .16, .04, up=tuple(n)); [k.cyl(ST, .075, .1, tuple(a_.lerp(b_, t) + n * .1), 'y', 6, 0) if False else None for t in (.1, .9)]
        with k.at(tuple(at_(.5, .52) + n * .2), normal=tuple(n), up=tuple(up_)): w_ = (q_[1] - q_[0]).length; k.slab(AR, w_ * .3, 1.0, .12, -w_ * .165 if nm == 'plate_c3' else 0, 0, 0, ch=.04); nm == 'plate_c3' and k.slab(AR, w_ * .3, 1.0, .12, w_ * .165, 0, 0, ch=.04); k.bolts(SD, [(x_ * w_ * .42, y_ * .72, .02) for x_ in (-1, -.33, .33, 1) for y_ in (-1, 1)], .07, .07)
        put(nm, k)

    k = K()         # counterweight: slabs hung in a frame behind the shoulders
    for x in (-3.0, 3.0): pt.bar(k, Y, (x, 18.6, 2.6), (x, 18.2, 9.9), .5, .8, .06); pt.bar(k, Y, (x, 16.2, 4.7), (x, 17.7, 9.6), .32, .4, .04)
    k.box(SD, (7.0, .5, .5), (0, 18.4, 7.3), ch=.05)
    for i, z in enumerate((7.8, 8.75, 9.7)): k.box(W_ if i == 1 else SD, (6.6 - i * .3, 3.9 - i * .25, .82), (0, 17.0, z), ch=.12); [k.box(SD, (.4, .5, .9), (x, 19.1 - i * .12, z), ch=.05) for x in (-2.4, 2.4)]
    k.hazard((-3.0, 15.7, 10.12), (3.0, 15.7, 10.12), .5, (0, 0, 1), off=.015); tag(k, 'max_load', (0, 17.6, 10.12), (0, 0, 1), .55); tag(k, 'num_01', (2.0, 16.7, 10.12), (0, 0, 1), .9); [k.box(SD, (.3, .4, .3), (x, 19.9, 9.6), ch=.04) for x in (-2.6, 2.6)]; put('ballast', k)

# ───────────────────────── head
def head():
    k = K(); pt.bar(k, Y, (0, 20.9, -1.7), (0, 23.0, -3.5), 1.1, .9, .12); k.cyl(SD, .5, 1.9, (0, 21.2, -1.9), 'x', 16, .05); put('neck', k)
    k = K(); C_ = (0, 23.75, -4.45); k.cyl(SD, .55, 1.9, (0, 23.1, -3.6), 'x', 16, .05)
    with side(k, 1.72, 1): k.prism(Y, [(-6.05, 23.0), (-5.75, 22.55), (-3.0, 22.7), (-2.75, 23.2), (-2.75, 24.75), (-5.95, 24.75), (-6.15, 24.3)], 0, 3.44, ch=.1, back=True, ring=.25)
    # Falling-object guard: it looks like a hard hat, and everyone at the pit said so
    dome = [(1.0, 0), (.99, .12), (.93, .42), (.8, .7), (.58, .92), (.3, 1.04), (0, 1.08)]
    rings = [[(2.02 * r * math.cos(a), 24.82 + h * 1.02, -4.45 + 1.98 * r * math.sin(a)) for a in [TAU * i / 28 for i in range(28)]] for r, h in dome[:-1]]; k.loft(W_, rings[::-1], capa=False); k.quad(W_, *[(0, 0, 0)] * 3) if False else None; top = rings[-1]; k.add(W_, top + [(0, 24.82 + 1.08 * 1.02, -4.45)], [[(i + 1) % 28, i, 28] for i in range(28)])
    brim = lambda q, y: [((2.02 + q) * math.cos(a), y - (.1 * max(0, -math.sin(a)) if q > .1 else 0), -4.45 + (1.98 + q + (.55 * max(0, -math.sin(a)) ** 1.5 if q > .1 else 0)) * math.sin(a)) for a in [TAU * i / 28 for i in range(28)]]
    k.loft(W_, [brim(.0, 24.95), brim(.42, 24.9)][::-1], wear=lambda i, j: .3); k.loft(W_, [brim(.42, 24.9), brim(.42, 24.8)][::-1], wear=lambda i, j: 1); k.loft(W_, [brim(.42, 24.8), brim(-.1, 24.78)][::-1])
    for x in (-.55, 0, .55): k.tube(W_, [(x, 24.9 + 1.06 * 1.02 * math.sqrt(max(0, 1 - (x / 2.02) ** 2 - (z / 1.98) ** 2)) + .03, -4.45 + z) for z in (-1.75, -1.3, -.7, 0, .7, 1.3, 1.75)], .09, 6)
    tag(k, 'num_01', (0, 25.45, -6.13), (0, .45, -1), .52)
    # Lamps: two rows, every lens a little different in age
    def lamp(x, y, z, r, tilt=0):
        with k.at((x, y, z), normal=(0, tilt, -1)): k.lathe(SD, [(r + .1, -.06), (r + .1, .2), (r + .03, .24), (r, .2), (r - .02, .04)], (0, 0, 0), 'z', 18); k.lathe(EYE, [(r - .015, .05), (r * .7, .1), (0, .13)], (0, 0, 0), 'z', 16); k.box(SD, (r * 2.3, .05, .3), (0, r + .11, .2), ch=.015)
    k.box(SD, (3.5, .62, .2), (0, 24.32, -6.1), ch=.05); k.box(SD, (3.3, .72, .2), (0, 23.42, -6.05), ch=.05); [lamp(x, 24.32, -6.18, .19) for x in (-1.4, -.84, -.28, .28, .84, 1.4)]; [lamp(x, 23.42, -6.13, .27) for x in (-1.22, -.42, .42, 1.22)]
    k.box(SD, (2.9, .22, .1), (0, 23.88, -6.12), ch=.03)      # slit of the old windscreen
    with k.at((0, 22.78, -5.98), normal=(0, -.35, -1)): pt.louvre(k, 1.9, .42, 3, fmat=SD, proud=True)       # the voice
    for s in (1, -1):
        with k.flip('x', on=s < 0):
            with k.at((1.72, 0, 0), normal=(1, 0, 0)): k.box(SD, (1.3, .75, .05), (4.2, 24.1, .02), ch=.02); pt.hatch(k, .1, .1, Y) if False else None; [k.box(Y, (.1, 1.9, .08), (x, 23.8, .03), ch=.02) for x in (3.3, 5.3)]
            k.tube(SD, [(1.6, 24.5, -5.7), (2.35, 24.6, -6.2), (2.45, 24.1, -6.3)], .04, 5, fillet=.1); k.box(SD, (.34, .75, .08), (2.45, 23.75, -6.3), ch=.03); k.quad(ST, (2.6, 23.42, -6.255), (2.3, 23.42, -6.255), (2.3, 24.08, -6.255), (2.6, 24.08, -6.255))
    for x, L in ((-1.05, 1.25), (-.75, .95)):       # air horns on the roof
        with k.at((x * 1.9, 25.35, -4.2), normal=(0, .1, -1)): pt.horn(k, L, .2, ST)
    with k.at((1.6, 25.2, -3.4)): pt.whip(k, 3.2, .022, SD, (.12, .3))
    with k.at((-1.5, 25.2, -3.2)): pt.whip(k, 2.4, .022, SD, (-.3, .2))
    pt.ladder(k, (1.0, 22.7, -2.72), (1.0, 24.9, -2.72), w=.45, r=.026, step=.34, mat=Y, out=(0, 0, 1), sides=5); tag(k, 'unit', (-1.74, 23.1, -4.4), (-1, 0, 0), .24); tag(k, 'unit', (1.74, 23.1, -4.4), (1, 0, 0), .24); [tag(k, 'leak_rust_2', (x, 23.0, -6.16), (0, 0, -1), .8) for x in (-1.5, .1)]; put('head', k)

# ───────────────────────── missile pods
def msl(q):
    s = -1 if q == 'l' else 1; k = K(); cx = s * 5.7
    with k.at((cx, 0, 0)):
        k.cyl(SD, .85, .3, (0, 22.05, .9), 'y', 20, .05)
        for x in (-1.45, 1.45): k.box(Y, (.34, 1.5, 1.5), (x * 1.02, 22.75, .9), ch=.08)
        k.box(Y, (3.2, .3, 1.7), (0, 22.2, .9), ch=.06); k.box(SD, (3.3, 2.45, 3.9), (0, 23.7, .95), ch=.12); [k.box(Y, (3.44, 2.6, .22), (0, 23.7, z), ch=.05) for z in (-.85, .9, 2.7)]
        with k.at((0, 23.7, -1.0), normal=(0, 0, -1)):
            k.slab(SD, 3.2, 2.35, .06, ch=.02)
            for i in range(4):
                for j in range(2): x, y = -1.12 + i * .747, .52 - j * 1.04; k.lathe(WK, [(.31, .05), (.33, .16), (.29, .19), (.27, .05)], (x, y, 0), 'z', 14); k.lathe(AR, [(.24, .06), (.2, .2), (.1, .34), (0, .4)], (x, y, 0), 'z', 10); k.cyl(SD, .28, .02, (x, y, .07), 'z', 12, 0)
        with k.at((0, 23.7, 2.9), normal=(0, 0, 1)): pt.louvre(k, 2.4, 1.6, 6, fmat=SD, proud=True); tag(k, 'scorch', (0, 0, .02), (0, 0, 1), 2.2)
        k.box(SD, (2.6, .14, 3.2), (0, 24.98, .95), ch=.03); tag(k, 'explosive', (0, 24.985 + .07, .6), (0, 1, 0), .42, up=(0, 0, -1)); k.tube(SD, [(s * -1.3, 22.6, 2.4), (s * -1.5, 21.9, 2.6), (s * -.9, 21.2, 2.2)], .08, 6, fillet=.3)
    put('msl_' + q, k)
    k = K()
    with k.at((cx, 23.12, -1.62), normal=(0, .12, -1)): k.prism(AR, [(-1.85, -1.2), (1.85, -1.2), (1.95, -.2), (1.5, .85), (-1.5, .85), (-1.95, -.2)], 0, .22, ch=.05, back=True, ring=.3); [k.box(SD, (.22, 1.7, .12), (x, -.15, .24), ch=.04) for x in (-1.1, 1.1)]; k.bolts(SD, [(x, y, .22) for x in (-1.55, -.5, .5, 1.55) for y in (-.95, .45)], .06, .05); k.hazard((-1.7, -1.0, .23), (1.7, -1.0, .23), .24, (0, 0, 1), off=.01)
    [k.box(SD, (.2, .2, .7), (cx + x, y, -1.3), ch=.03) for x in (-1.3, 1.3) for y in (22.4, 23.6)]; put(f'plate_{q}_a', k)
    k = K()
    with k.at((s * 7.6, 23.7, .9), normal=(s, .1, 0)): k.prism(AR, [(-2.1, -1.35), (2.1, -1.35), (2.3, 0), (1.7, 1.35), (-1.7, 1.35), (-2.3, 0)], 0, .22, ch=.05, back=True, ring=.3); [k.box(SD, (.24, 2.3, .12), (x, 0, .24), ch=.04) for x in (-1.2, 1.2)]; k.bolts(SD, [(x, y, .22) for x in (-1.7, -.6, .6, 1.7) for y in (-1.0, 1.0)], .06, .05); tag(k, 'num_01' if q == 'l' else 'num_02', (0, 0, .23), (0, 0, 1), 1.0)
    [k.box(SD, (.3, .2, .2), (s * 7.45, y, z), ch=.03) for y in (23.0, 24.4) for z in (0, 1.8)]; put(f'plate_{q}_b', k)

# ───────────────────────── right arm
def arm_r():
    x0, z0 = 9.2, -.5; k = K()
    k.lathe(SD, [(0, 7.9), (1.5, 7.9), (1.85, 8.05), (1.85, 8.5), (1.7, 8.6), (1.7, 9.9), (1.55, 10.05), (.9, 10.1), (.8, 10.3), (0, 10.3)], (0, 19, z0), 'x', 34); disc_bolts(k, (10.08, 19, z0), '+x', 1.3, 14, .08, .08); k.box(Y, (1.9, 2.0, 3.1), (9.2, 18.4, z0), ch=.3)
    def tele(a, b, w, d, mat, col=True):    # one stage of the telescope: box with ribs and a collar at its lower end
        k.box(mat, (w, a - b, d), (x0, (a + b) / 2, z0), ch=.08)
        if col: k.box(SD, (w + .28, .55, d + .28), (x0, b + .3, z0), ch=.07); [k.box(ST, (.5, .5, .1), (x0 + s * w * .28, b + .3, z0 + t * (d / 2 + .17)), ch=.02) for s in (-1, 1) for t in (-1, 1)]
    tele(18.0, 11.5, 2.0, 1.75, Y); [k.box(Y, (2.14, .18, 1.89), (x0, y, z0), ch=.04) for y in (17.2, 15.6, 14.0, 12.7)]
    for s in (1, -1):
        with k.at((x0 + s * 1.0, 0, z0), normal=(s, 0, 0)): k.slab(Y, 1.1, 1.1, .05, 0, 16.4, 0, ch=.02); k.slab(Y, 1.1, 1.1, .05, 0, 14.8, 0, ch=.02); k.bolts(SD, [(a, y + b, .05) for y in (16.4, 14.8) for a in (-.44, .44) for b in (-.44, .44)], .045, .04, washer=False)
    k.box(SD, (.05, .42, 1.62), (x0 + 1.02, 13.35, z0), ch=.02); tag(k, 'foreman', (x0 + 1.045, 13.35, z0), (1, 0, 0), .24); tag(k, 'hazard_short', (x0, 11.8, z0 - 1.05), (0, 0, -1), .28); tag(k, 'leak_oil_1', (x0 + .3, 12.6, z0 - .885), (0, 0, -1), 1.6); k.box(SD, (.8, .7, .6), (x0, 20.4, .5), ch=.08)
    [k.tube(SD, [(x0 - .3 + i * .16, 18.2, z0 + 1.15), (x0 - .3 + i * .16, 15.0, z0 + 1.0), (x0 - .3 + i * .16, 12.2, z0 + 1.1)], .05, 5) for i in range(4)]; put('up_r', k)
    k = K(); tele(17.6, 11.1, 1.62, 1.4, ST); put('mid_r', k)
    k = K(); k.box(ST, (1.28, 7.0, 1.08), (x0, 14.4, z0), ch=.06); k.box(Y, (2.3, 1.1, 1.5), (x0, 11.3, z0), ch=.12)
    for s in (1, -1):
        with k.at((x0 + s * 1.12, 0, z0), normal=(-s, 0, 0)): k.prism(Y, [(-.75, 11.4), (-.95, 10.2)] + [(.95 * math.cos(math.radians(a)), 10 + .95 * math.sin(math.radians(a))) for a in (190, 215, 240, 270, 300, 325, 350)] + [(.95, 10.2), (.75, 11.4)], -.16, .16, ch=.05, back=True)
        k.cyl(SD, .6, .2, (x0 + s * 1.36, 10, z0), 'x', 18, .05); disc_bolts(k, (x0 + s * 1.46, 10, z0), '+x' if s > 0 else '-x', .44, 8, .05, .05)
    for x in (-.3, .3): k.box(SD, (.14, .7, .8), (x0 + x, 14.3, z0 + .85), ch=.03)
    k.box(SD, (.8, .9, .4), (x0, 14.3, z0 + .65), ch=.04); k.cyl(WK, .13, .7, (x0 + .75, 11.9, z0 + .5), 'y', 8, .03); k.cyl(WK, .13, .7, (x0 - .75, 11.9, z0 + .5), 'y', 8, .03); put('ext_r', k)

    k = K()         # the conveyor gantry; s runs from the elbow to the wrist
    with k.at((x0, 10, z0), rot=(0, 180, 0)):       # local z = s, local x = -x
        k.lathe(SD, [(0, -.94), (.62, -.94), (.95, -.55), (1.02, 0), (.95, .55), (.62, .94), (0, .94)], (0, 0, 0), 'x', 22); [k.lathe(WK, [(.56, 0), (.66, -.09 * s_), (.86, -.09 * s_), (.92, 0)][::s_], (s_ * .93, 0, 0), 'x', 22) for s_ in (1, -1)]; [k.box(WK, (.5, .1, .06), (0, 1.0 * math.cos(q), 1.0 * math.sin(q)), ch=.015, rot=(math.degrees(q), 0, 0)) for q in (TAU * i / 9 for i in range(1, 9))]
        with k.at((0, 0, 0), normal=(-1, 0, 0)): k.prism(Y, [(.5, -.42), (2.9, -.4), (2.9, .4), (2.3, .62), (.5, .62)], -.74, .74, ch=.08, back=True)          # local x = s
        k.box(SD, (.9, .55, 1.0), (0, .85, 1.35), ch=.08); k.cyl(Y, .3, .9, (0, .95, 1.35), 'x', 12, .04); [k.box(SD, (.16, .9, .5), (x, .35, -.95), ch=.04) for x in (-.25, .25)]; k.box(SD, (.7, .5, .7), (0, .3, -.6), ch=.06)
        for x in (-.45, .45): pt.bar(k, Y, (x * 1.4, .4, 1.0), (x, 2.7, 1.6), .16, .16, .02); pt.bar(k, Y, (x * 1.4, .4, 2.5), (x, 2.7, 1.6), .13, .13, .02); [k.tube(SD, [(x, 2.65, 1.62), (x * 1.45, .4, sz_)], .035, 5) for sz_ in (7.6, 14.0)]
        k.box(SD, (1.2, .2, .26), (0, 2.68, 1.6), ch=.03)
        n = 12; s0, s1 = 2.9, 14.55; st = (s1 - s0) / n
        for x in (-.68, .68):
            for y in (-.31, .31): k.box(Y, (.16, .16, s1 - s0), (x, y, (s0 + s1) / 2), ch=.025, hide='kf')
            for i in range(n):
                a, b = s0 + i * st, s0 + (i + 1) * st; k.box(Y, (.11, .5, .11), (x, 0, b), ch=.015, hide='tb')
                if i % 3 == 1: k.box(Y, (.06, .56, st - .1), (x * 1.02, 0, (a + b) / 2), ch=.015); tag(k, 'hazard_short', (x * 1.02 + math.copysign(.03, x), 0, (a + b) / 2), (math.copysign(1, x), 0, 0), .34, w=st - .18, u=(0, .5))
                else: pt.bar(k, Y, (x, -.27 if i % 2 else .27, a + .05), (x, .27 if i % 2 else -.27, b - .05), .09, .09, 0, caps=False)
        for i in range(n + 1): s = s0 + i * st; k.box(Y, (1.3, .1, .1), (0, -.33, s), ch=0, hide='lr'); i % 2 == 0 and k.box(Y, (1.3, .08, .08), (0, .33, s), ch=0, hide='lr')
        k.box(SD, (1.0, .05, s1 - s0 + .4), (0, .16, (s0 + s1) / 2), ch=0); [k.cyl(ST, .075, 1.24, (0, .1, s0 + .4 + i * .97), 'x', 7, 0) for i in range(12)]          # belt and rollers
        for x in (-.5, .5): k.box(ST, (.2, .1, s1 - s0 - .2), (x, -.4, (s0 + s1) / 2), ch=.03)        # wear bars that skate over the deck
        for i in range(4): s = 3.5 + i * 3.45; [k.box(WK, (.05, .1, .26), (x, .31, s), ch=.015) for x in (-.79, .79)]
        k.box(Y, (1.5, .9, .5), (0, 0, 14.65), ch=.07); disc_bolts(k, (0, 0, 14.9), '+z', .58, 10, .05, .05); pt.cables(k, [(.5, .45, .6), (.6, .5, 3.0), (.6, .46, 8.0), (.55, .45, 14.2)], 3, .04, .1, SD, .3, 9, 5)
    put('fore_r', k)
    k = K(); k.cyl(SD, .7, .5, (x0, 10, -15.55), 'z', 22, .06); k.cyl(ST, .56, .5, (x0, 10, -15.95), 'z', 18, .04); disc_bolts(k, (x0, 10, -15.8), '-z', .62, 12, .045, .05); k.box(SD, (1.0, .9, .4), (x0, 10, -16.1), ch=.08); put('wrist_r', k)
    k = K(); xc = 10.55     # carrier: the wheel hangs on one side of it, like on the real machines
    k.cyl(SD, .5, 2.3, (x0 + .35, 10, -15.6), 'x', 18, .05); k.box(Y, (1.9, .9, .8), (x0 + .6, 10, -16.0), ch=.12)
    with k.at((xc, 10, -15.6), normal=(-1, 0, 0)): k.prism(Y, [(-7.1, -.62), (-6.3, -.85), (-5.6, -.7), (-1.0, -.42), (-.2, -.5), (-.2, .5), (-1.0, .52), (-5.4, .95), (-6.3, 1.0), (-7.1, .7)], -.27, .27, ch=.07, back=True, ring=.2)            # local x = z
    for z in (-17.0, -18.3, -19.6): k.box(Y, (.68, 1.2 + (-17 - z) * .12, .14), (xc, 10.06, z), ch=.03)
    k.lathe(SD, [(0, 10.0), (.95, 10.0), (1.1, 10.1), (1.1, 10.3), (.95, 10.36)], (0, 10, -21.9), 'x', 26); k.lathe(SD, [(1.15, 10.8), (1.2, 10.85), (1.2, 11.15), (1.05, 11.3), (.5, 11.35), (.45, 11.55), (0, 11.55)], (0, 10, -21.9), 'x', 26); disc_bolts(k, (11.33, 10, -21.9), '+x', .8, 12, .07, .06); k.cyl(Y, .4, 1.5, (11.05, 10.85, -20.6), 'z', 14, .06); k.cyl(SD, .46, .2, (11.05, 10.85, -21.2), 'z', 14, .03); [k.tube(SD, [(11.0 + i * .12, 10.9, -19.9), (10.95, 11.05, -18.6), (10.9 - i * .1, 10.55, -16.6), (10.3, 10.5, -15.7)], .045, 5, fillet=.4) for i in range(3)]
    k.box(SD, (.05, .62, 3.0), (xc + .28, 10.05, -18.4), ch=.02); tag(k, 'foreman', (xc + .306, 10.05, -18.4), (1, 0, 0), .44); tag(k, 'hazard_short', (xc - .275, 10.05, -18.6), (-1, 0, 0), .34); k.cyl(WK, .13, .22, (xc, 11.12, -20.9), 'y', 10, .03); put('carrier', k)
    wheel(x0)

def wheel(x0):
    k = K(); NB = 12
    with k.at((x0, 10, -21.9)):
        for s in (1, -1): k.lathe(Y, [(0, .62 * s), (.8, .62 * s), (.95, .5 * s), (2.6, .3 * s), (3.75, .24 * s)][::s], (0, 0, 0), 'x', 36); k.lathe(SD, [(0, .74), (.62, .74), (.7, .64), (.7, .55)][::-1] if s > 0 else [(0, -.74), (.62, -.74), (.7, -.64), (.7, -.55)], (0, 0, 0), 'x', 20)
        k.lathe(SD, [(3.55, -.66), (4.2, -.66), (4.2, .66), (3.55, .66), (3.55, -.66)][0:4], (0, 0, 0), 'x', 48); k.lathe(SD, [(3.55, .66), (3.55, -.66)], (0, 0, 0), 'x', 48)
        for s in (1, -1):
            for i in range(10):
                a = TAU * i / 10
                with k.at((0, 0, 0), rot=(math.degrees(a), 0, 0)): k.box(Y, (.12, 2.8, .16), (s * .46, 2.2, 0), ch=.03, warp=lambda p: V((p.x - s * (p.y - 1.0) * .075, p.y, p.z))); k.cyl(SD, .3, .05, (s * .36, 2.35, 0), 'x', 12, .01) if i % 2 else None
            disc_bolts(k, (s * .63, 0, 0), '+x' if s > 0 else '-x', .84, 12, .06, .06)
        for i in range(NB):         # buckets: open mouths and four teeth, all biting towards -Z at the top
            with k.at((0, 0, 0), rot=(-360 * i / NB, 0, 0)):
                m = Y; w = .78; prof = [(.52, 4.12), (-.42, 4.12), (-.86, 4.86), (-.78, 4.98), (-.1, 4.86), (.42, 4.55)]      # (z, y)
                with k.at((0, 0, 0), normal=(-1, 0, 0)): [k.prism(m, prof, x - .05, x + .05, ch=.02, back=True) for x in (-w, w)]
                k.quad(m, (-w, 4.12, .52), (w, 4.12, .52), (w, 4.55, .42), (-w, 4.55, .42)); k.quad(m, (-w, 4.55, .42), (w, 4.55, .42), (w, 4.86, -.1), (-w, 4.86, -.1)); k.quad(m, (-w, 4.86, -.1), (w, 4.86, -.1), (w, 4.98, -.78), (-w, 4.98, -.78)); k.quad(SD, (w, 4.12, .5), (-w, 4.12, .5), (-w, 4.8, -.1), (w, 4.8, -.1), g=.6); k.quad(SD, (w, 4.8, -.1), (-w, 4.8, -.1), (-w, 4.9, -.76), (w, 4.9, -.76), g=.5)
                for x in (-w - .05, w + .05):       # stiffened cheeks, bolted on
                    sg = 1 if x > 0 else -1
                    with k.at((x, 0, 0), normal=(sg, 0, 0)): k.bolts(SD, [(-sg * z_, y_, 0) for z_, y_ in ((.38, 4.24), (0, 4.24), (-.32, 4.24), (.3, 4.46), (-.62, 4.72))], .045, .035, washer=False); k.box(Y, (.09, .62, .05), (-sg * .02, 4.5, .02), ch=.015, rot=(0, 0, sg * 16)); k.box(ST, (.5, .1, .05), (sg * .56, 4.84, .02), ch=.015, rot=(0, 0, sg * -14))
                for x in (-.4, 0, .4): k.box(Y, (.07, .1, .5), (x, 4.76, .2), ch=.015, rot=(40, 0, 0)); k.box(Y, (.07, .08, .6), (x, 4.97, -.42), ch=.015, rot=(-9, 0, 0))
                i % 4 == 1 and tag(k, 'salt_patch', (.1, 4.965, -.36), (0, 1, .18), .55, up=(0, 0, -1)); i % 3 == 2 and tag(k, 'leak_rust_2', (-.3, 4.34, .515), (0, .2, 1), .42)
                k.box(ST, (1.72, .12, .26), (0, 4.95, -.82), ch=.03, rot=(-10, 0, 0))
                for x in (-.63, -.21, .21, .63):
                    with k.at((x, 4.96, -.9), rot=(-12, 0, 0)): k.box(ST, (.2, .17, .52), (0, 0, -.16), ch=.03, warp=lambda p: V((p.x * (1 - .45 * max(0, -p.z - .1) / .32), p.y * (1 - .7 * max(0, -p.z - .1) / .32), p.z)))
        for i in range(NB):
            if i % 3 == 0: a = TAU * i / NB; tag(k, 'hazard_short', (.665, 3.87 * math.cos(a), 3.87 * math.sin(a)), (1, 0, 0), .26, up=(0, math.cos(a), math.sin(a))); tag(k, 'hazard_short', (-.665, 3.87 * math.cos(a), 3.87 * math.sin(a)), (-1, 0, 0), .26, up=(0, math.cos(a), math.sin(a)))
    put('wheel', k)

# ───────────────────────── left arm and grab
def arm_l():
    x0, z0 = -8.6, -.5; k = K()
    k.lathe(SD, [(0, -9.6), (.7, -9.6), (.8, -9.45), (1.35, -9.35), (1.5, -9.2), (1.5, -8.1), (1.65, -8.0), (1.65, -7.8), (1.4, -7.75), (0, -7.75)], (0, 19, z0), 'x', 30); disc_bolts(k, (-9.38, 19, z0), '-x', 1.1, 12, .07, .07); k.box(Y, (1.6, 1.8, 2.6), (x0, 18.5, z0), ch=.25); k.box(Y, (1.7, 5.4, 1.55), (x0, 15.5, z0), ch=.08); [k.box(Y, (1.84, .16, 1.69), (x0, y, z0), ch=.04) for y in (17.4, 16.0, 14.6)]; k.box(SD, (1.96, .5, 1.8), (x0, 13.05, z0), ch=.07); [k.box(ST, (.45, .45, .1), (x0 + s * .5, 13.05, z0 + t * .93), ch=.02) for s in (-1, 1) for t in (-1, 1)]; tag(k, 'num_02', (x0 - .87, 15.3, z0), (-1, 0, 0), .8); tag(k, 'leak_oil_2', (x0 - .2, 13.9, z0 - .79), (0, 0, -1), 1.4); [k.tube(SD, [(x0 - .2 + i * .15, 18.0, z0 + 1.0), (x0 - .2 + i * .15, 15.0, z0 + .88), (x0 - .2 + i * .15, 13.2, z0 + .98)], .045, 5) for i in range(3)]; put('up_l', k)
    k = K(); k.box(ST, (1.36, 5.6, 1.22), (x0, 15.1, z0), ch=.06); k.box(SD, (1.6, .45, 1.46), (x0, 12.55, z0), ch=.06); put('mid_l', k)
    k = K(); k.box(ST, (1.05, 6.0, .92), (x0, 14.9, z0), ch=.05); k.box(Y, (1.9, .9, 1.3), (x0, 12.1, z0), ch=.1)
    for s in (1, -1):
        with k.at((x0 + s * .92, 0, z0), normal=(-s, 0, 0)): k.prism(Y, [(-.62, 12.2), (-.8, 11.2)] + [(.8 * math.cos(math.radians(a)), 11 + .8 * math.sin(math.radians(a))) for a in (190, 225, 270, 315, 350)] + [(.8, 11.2), (.62, 12.2)], -.14, .14, ch=.05, back=True)
        k.cyl(SD, .5, .18, (x0 + s * 1.12, 11, z0), 'x', 16, .04)
    k.box(SD, (.7, .8, .5), (x0, 14.6, z0 + .85), ch=.05); put('ext_l', k)
    k = K()
    with k.at((x0, 11, z0), rot=(0, 180, 0)):       # local z = along the forearm
        k.lathe(SD, [(0, -.76), (.52, -.76), (.78, -.45), (.84, 0), (.78, .45), (.52, .76), (0, .76)], (0, 0, 0), 'x', 20); k.box(SD, (.6, .9, .7), (0, .35, -.6), ch=.06)
        with k.at((0, 0, 0), normal=(-1, 0, 0)): k.prism(Y, [(.4, -.55), (2.0, -.72), (6.8, -.45), (8.0, -.42), (8.0, .42), (6.8, .5), (3.0, .85), (.4, .62)], -.6, .6, ch=.09, back=True, ring=.25)
        for s in (1, -1):
            with k.at((s * .6, 0, 0), normal=(s, 0, 0)):
                for a in (1.7, 3.6, 5.5): k.slab(Y, 1.5, .8, .05, -s * a, .05, 0, ch=.02); k.bolts(SD, [(-s * a + p, .05 + q, .05) for p in (-.64, .64) for q in (-.3, .3)], .045, .04, washer=False)
        k.box(SD, (1.4, 1.1, .5), (0, 0, 7.9), ch=.07); k.cyl(SD, .3, 2.2, (0, .95, 3.6), 'z', 14, .05); k.cyl(ST, .16, 1.6, (0, .95, 5.4), 'z', 12, .02); k.box(SD, (.7, .6, .4), (0, .8, 6.3), ch=.05); [k.tube(SD, [(x, .75, .8), (x, 1.0, 2.4), (x * 1.6, .85, 5.0), (x * 1.6, .55, 7.6)], .045, 5, fillet=.3) for x in (-.45, .45)]; tag(k, 'lift_point', (-.655, .1, 3.6), (-1, 0, 0), .22); tag(k, 'hazard_short', (.655, .05, 7.0), (1, 0, 0), .3); tag(k, 'hazard_short', (-.655, .05, 7.0), (-1, 0, 0), .3)
    put('fore_l', k)
    k = K(); gx, gz = J['grab'][0], J['grab'][2]
    with k.at((gx, 0, gz)):
        k.cyl(SD, .52, 1.5, (0, 11, 0), 'x', 18, .05); k.cyl(ST, .5, .8, (0, 10.5, 0), 'y', 18, .04); k.lathe(SD, [(0, 9.05), (.7, 9.05), (1.0, 9.25), (1.12, 9.6), (1.05, 9.95), (.75, 10.15), (.62, 10.3)], n=26); k.lathe(Y, [(1.13, 9.5), (1.2, 9.55), (1.2, 9.75), (1.12, 9.8)], n=26)
        for i in range(5): a = -math.pi / 2 + TAU * i / 5; c, s = math.cos(a), math.sin(a); t = (-s, 0, c); [k.box(Y, (.55, .6, .14), (1.0 * c + t[0] * o, 9.5, 1.0 * s + t[2] * o), ch=.03, rot=(0, -math.degrees(a), 0)) for o in (-.3, .3)]; k.tube(ST, [(1.02 * c - t[0] * .42, 9.5, 1.02 * s - t[2] * .42), (1.02 * c + t[0] * .42, 9.5, 1.02 * s + t[2] * .42)], .13, 8); k.cyl(SD, .16, .5, (.62 * c, 10.35, .62 * s), 'y', 8, .03)
    put('grab', k)
    def smooth(P, m=3):      # Catmull-Rom through the control points
        out = []
        for i in range(len(P) - 1):
            p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
            for t in (j / m for j in range(m)): out.append(tuple(.5 * ((2 * b_) + (-a_ + c_) * t + (2 * a_ - 5 * b_ + 4 * c_ - d_) * t * t + (-a_ + 3 * b_ - 3 * c_ + d_) * t ** 3) for a_, b_, c_, d_ in zip(p0, p1, p2, p3)))
        return out + [P[-1]]
    for i in range(5):      # tines: curved shells with a spine, worn bright at the tips
        p = J[f'finger_{i}']; a = -math.pi / 2 + TAU * i / 5; k = K()
        spine = smooth([(0, 0, .30, .44), (.42, -.42, .36, .56), (.72, -1.0, .34, .64), (.74, -1.75, .3, .58), (.48, -2.5, .24, .44), (.08, -3.1, .16, .26), (-.22, -3.45, .05, .07)])      # (out, down, half thickness, half width)
        with k.at(p, rot=(0, -math.degrees(a), 0)):      # local x = radially outwards, z = sideways
            rings = []
            for j, (o, y, t, w) in enumerate(spine):
                q0, q1 = spine[max(0, j - 1)], spine[min(len(spine) - 1, j + 1)]; d = V((q1[0] - q0[0], q1[1] - q0[1], 0)).normalized(); n_ = V((-d.y, d.x, 0)); c = V((o, y, 0)); P_ = lambda u, v: c + n_ * (t * u) + V((0, 0, w * v))
                rings.append([P_(1.0, -.3), P_(1.0, .3), P_(.72, .78), P_(.5, .86), P_(0, 1), P_(-.32, .95), P_(-.5, .8), P_(-.28, .3), P_(-.28, -.3), P_(-.5, -.8), P_(-.32, -.95), P_(0, -1), P_(.5, -.86), P_(.72, -.78)])
            n_r = len(rings[0]); edge = {1, 3, 4, 5, 10, 11, 12}; cutj = 13; k.loft(Y, rings[:cutj], capa=True, wear=lambda i_, j_: .75 if i_ in edge else .08); k.loft(ST, rings[cutj - 1:], capb=True, wear=lambda i_, j_: .8)
            for j in range(1, 12): (o0, y0, t0, _), (o1, y1, t1, _) = spine[j], spine[j + 1]; d = V((o1 - o0, y1 - y0, 0)).normalized(); n_ = V((-d.y, d.x, 0)); pt.bar(k, Y, V((o0, y0, 0)) + n_ * (t0 + .03), V((o1, y1, 0)) + n_ * (t1 + .03), .12, .1, 0, up=tuple(n_), caps=j in (1, 11))
            for y_, o_ in ((-1.0, 1.09), (-1.75, 1.05)): [k.cyl(SD, .055, .06, (o_ - .06, y_, z_), 'x', 6, 0) for z_ in (-.32, .32)]
            k.cyl(SD, .32, .84, (0, 0, 0), 'z', 18, .04); k.cyl(ST, .16, .98, (0, 0, 0), 'z', 12, .03); k.box(SD, (.24, .5, .34), (.42, .05, 0), ch=.04); k.tube(ST, [(.45, .12, 0), (-.2, .85, 0)], .08, 8); tag(k, ('leak_rust_1', 'salt_patch', 'leak_oil_1', 'leak_rust_2', 'salt_patch')[i], (1.06, -1.5, .05), (1, .05, 0), .9)
        put(f'finger_{i}', k)

# ───────────────────────── hydraulics: RAM_ (cylinder) on one joint, ROD_ on the other, aimed at each other by the game
def rams():
    for r in RIG['rams']:
        (ja, a), (jb, b), R = r['a'], r['b'], r['r']; a, b = V(a), V(b); L = (b - a).length; B = L * .62; k = K()
        with k.at(mat=along(a, b)): k.cyl(Y if R > .2 else SD, R, B - R * .9, (0, 0, (B + R * .9) / 2), 'z', 16, R * .12); k.cyl(SD, R * 1.16, R * .8, (0, 0, B - R * .4), 'z', 16, R * .1); k.cyl(SD, R * .95, R * 1.5, (0, 0, 0), 'x', 12, R * .1); k.tube(SD, [(0, R * .95, R), (0, R * 1.6, R * 1.3), (0, R * 1.5, B * .7), (0, R * .95, B * .9)], R * .16, 5, fillet=R * .6, fn=2)
        put('RAM_' + r['id'], k, tuple(a), ja); k = K()
        with k.at(mat=along(b, a)): k.cyl(ST, R * .56, L * .66, (0, 0, L * .33), 'z', 12, 0, hide='b'); k.cyl(SD, R * .9, R * 1.4, (0, 0, 0), 'x', 12, R * .1)
        put('ROD_' + r['id'], k, tuple(b), jb)
def shoe():
    """One link of the crawler belts, outside facing down; the game walks copies of it around the pods."""
    k = K(); k.box(SD, (1.6, .1, .56), (0, 0, 0), ch=.02, hide='t'); k.box(ST, (1.58, .1, .1), (0, -.09, -.16), ch=.03, hide='t'); k.box(SD, (.24, .16, .5), (-.42, .1, 0), ch=.02, hide='b'); k.box(SD, (.24, .16, .5), (.42, .1, 0), ch=.02, hide='b'); N['SHOE'] = k.node('SHOE', (0, 0, 0), None)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'boss/foreman.glb'
for n_ in ['foreman']: N[n_] = None
for q in ('fl', 'fr', 'bl', 'br'): N['leg_' + q] = None
chassis(); [leg(q) for q in ('fl', 'fr', 'bl', 'br')]; [pod(q) for q in ('fl', 'fr', 'bl', 'br')]; waist(); torso(); head(); msl('l'); msl('r'); arm_r(); arm_l(); rams(); shoe()
total = sum(COUNT.values()); print('[foreman]', total, 'triangles:', ', '.join(f'{k_} {v}' for k_, v in sorted(COUNT.items(), key=lambda q: -q[1])[:40])); missing = [j for j in J if j != 'foreman' and j not in N]; print('[foreman] joints without art:', missing)
bpy = hp.bpy
if fast:
    hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=4.0)
