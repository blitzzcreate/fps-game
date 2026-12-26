"""Shared start for the gun and raider scripts: hp_lib, the heavy-vehicle mesh kit, and a Kit that keeps each joint in one mesh."""
import math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

OR, DK, SD, ST, LP = 'M_paint_orange', 'M_paint_orange*', 'M_steel_dark', 'M_steel', 'M_turret_lamp'
COUNT = {}
def preview_colours(table):
    """Distinct preview colours for our own materials: the GLB optimiser merges materials that look identical."""
    for n_, c in table.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)
class K(Kit):
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def ringpts(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
def bolts_on(k, c, axis, R, n, r=.02, h=.016, mat=SD, a0=0.0):
    """Bolt circle on a face looking along a signed axis such as '+x'."""
    nrm = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis[1]]; s = -1 if axis[0] == '-' else 1
    with k.at(c, normal=tuple(s * a for a in nrm), up=(0, 1, 0) if axis[1] != 'y' else (0, 0, -1)): k.bolts(mat, ringpts(R, n, 0, a0), r, h, washer=False)
def side(k, x, s=1):
    """Frame for side profiles: local x = +z, local y = up; a prism from 0 to t grows inwards from x."""
    return k.at((x, 0, 0), normal=(-s, 0, 0))
def lamp(k, p, n=(0, 0, 1), r=.055):
    """Amber lamp in a steel cup: lit while the gun is usable."""
    with k.at(p, normal=n, up=(0, 1, 0) if abs(n[1]) < .9 else (0, 0, -1)): k.lathe(SD, [(r + .022, 0), (r + .022, .05), (r + .004, .062), (r, .04)], (0, 0, 0), 'z', 14); k.lathe(LP, [(r - .002, .03), (r * .8, .06), (r * .4, .078), (0, .084)], (0, 0, 0), 'z', 14)
def coil_spring(k, a, b, R, r, turns, mat=ST, n=10):
    a, b = V(a), V(b)
    with k.at(mat=along(a, b)): L = (b - a).length; k.tube(mat, [(R * math.cos(TAU * t / n), R * math.sin(TAU * t / n), L * t / (turns * n)) for t in range(turns * n + 1)], r, 5)
def done(path, ao=24, distance=1.6):
    fast = '--fast' in sys.argv; print('[turrets]', path, sum(COUNT.values()), 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:14]))
    if fast: hp.finish(ao=False); hp.export(path)
    else: hv.finish(path, ao=ao, distance=distance)
