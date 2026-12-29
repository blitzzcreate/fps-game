"""Tail and nose of the Underwriter, to be looked at only.  run.sh tools/blender/ship/ends.py [--nobake]   ->  convoy/ship_tail.glb (in the frame of the section stern), convoy/ship_nose.glb (in the frame of bow)
JOINT_rudder (about y), JOINT_elevator_l|r (about x)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skit import *
FIN = [(138, 0), (150, 7.5), (163, 13.2), (177, 14.4), (177, 0)]; RUD = [(177.4, .8), (177.4, 14.0), (185.5, 12.6), (188, 6.6), (188, .8)]   # z in the world, metres outside the hull's axis line below
def blade(H, prof, a, thick, base=True, n=9):
    """A fin: cloth over ribs, thick at the root. prof: (z, how far out) measured from a line 9 m off the axis."""
    t = math.radians(a); U, N_ = V3(math.sin(t), math.cos(t), 0), V3(math.cos(t), -math.sin(t), 0); z0, z1 = min(p[0] for p in prof), max(p[0] for p in prof)
    def top(z):
        P = sorted((p for p in prof if p[1] > .9 or p[1] == 0), key=lambda p: p[0])
        for p, r in zip(P, P[1:]):
            if p[0] <= z <= r[0]: return p[1] + (r[1] - p[1]) * (z - p[0]) / max(1e-6, r[0] - p[0])
        return P[-1][1]
    def pt(u, v, g): z = z0 + (z1 - z0) * u; h = max(.05, top(min(max(z, z0 + .01), z1 - .02))); r = 9 + (h - 0) * v + (0 if v else -2.5); th = thick * (1 - .72 * v) * (.35 + .65 * math.sin(math.pi * min(1, .12 + u * .80))) / 2; p = U * r + N_ * g * th; return (p.x, AX + p.y - H.loft, z - H.zc)
    return [grid(lambda u, v, g=g: pt(u, v, g), n, 6, SKIN, lambda u, v: ((z1 - z0) * u, 14 * v), sharp=25, flip=g > 0) for g in (-1, 1)] + [grid(lambda u, v: pt(u, 1, 2 * v - 1), n, 1, IVORY, lambda u, v: (u * 20, v), sharp=25), grid(lambda u, v: pt(1, u, 2 * v - 1), 6, 1, IVORY, lambda u, v: (u * 10, v), flip=True)]
def tailcap(H, v=36): return hp.lathe([(0, 1.9), (.25, 1.8), (.45, 1.0), (1.3, .3), (3.0, -1.2), *[(hull_r(z) + .30, z - 196) for z in (193, 192, 191, 190, 189)], (hull_r(189) + .34, -7.02), (hull_r(189) + .34, -7.3), (hull_r(188.6) - .1, -7.4)], at=(0, AX - H.loft, 196 - H.zc), rot=(90, 0, 0), mat=IVORY, verts=v)
def tail():
    hp.reset(); s = ASet(); H = Hull(CAR['stern']['at'][1], CAR['stern']['at'][2]); s.sec = None; s.add(H.cloth(104, 196, sub=2, sag=.08)); s.add(H.ring(104.2, .4, .5, d=.04))
    # A bulkhead of cloth behind the freight mouth, wired like a wheel.
    z = 106; R = hull_r(z) - .1; s.add(grid(lambda u, v: (math.cos(math.tau * u) * R * (.06 + .94 * v), AX - H.loft + math.sin(math.tau * u) * R * (.06 + .94 * v), z - H.zc + .5 * (1 - v)), 36, 6, SKIN, lambda u, v: (math.cos(math.tau * u) * R * v, math.sin(math.tau * u) * R * v), flip=False)); s.add([wire((math.cos(t) * R, AX - H.loft + math.sin(t) * R, z - H.zc - .1), (math.cos(t) * 1.4, AX - H.loft + math.sin(t) * 1.4, z - H.zc - .5), .02) for t in (math.tau * i / 18 for i in range(18))])
    for a in (0, 90, 180, 270): s.add(blade(H, FIN, a, 1.7))
    for n, L in (('JOINT_rudder', (0, 180)), ('JOINT_elevator_r', (90,)), ('JOINT_elevator_l', (270,))): s.node(n, [q for a in L for q in blade(H, RUD, a, .7, n=5)], (0, AX - H.loft, 177.4 - H.zc))
    for g in (-1, 1): s.add(H.decal('seal', g * 72, 122, 9.5, along=g)); s.add(H.decal('not_covered', g * 108, 118, 2.2, along=g), H.decal('n_1', g * 100, 109, 2, along=g))
    s.add(tailcap(H))
    for a in (0, 180): t = math.radians(a); s.add(hp.sphere(.16, at=(0, AX - H.loft + math.cos(t) * 23.6, 176 - H.zc), mat=LENS, seg=10, rings=6)); s.light((0, AX - H.loft + math.cos(t) * 23.7, 176 - H.zc), 'white', name=f'tail_{a}', size=3.2, intensity=.8)
    s.add(hp.sphere(.3, at=(0, AX - H.loft, 198.2 - H.zc), mat=CRIMSON, seg=12, rings=8)); s.light((0, AX - H.loft, 198.6 - H.zc), '#d4145a', name='tail_end', size=4, intensity=.9); s.export('convoy/ship_tail.glb')
def nose():
    hp.reset(); s = ASet(); H = Hull(CAR['bow']['at'][1], CAR['bow']['at'][2]); s.add(H.cloth(-232, -164, sub=2, sag=.08, bay=4)); s.add(H.ring(-164.2, .4, .5, d=.04))
    y = AX - H.loft; s.add(hp.lathe([(0, 1.7), (.5, 1.6), (.75, 1.0), (1.6, .5), (3.4, -.6), (5.6, -2.2), *[(hull_r(z) + .30, -236 - z) for z in (-232, -231, -230, -229, -228)], (hull_r(-228) + .34, -8.02), (hull_r(-228) + .34, -8.3), (hull_r(-227.6) - .1, -8.34)], at=(0, y, -236 - H.zc), rot=(-90, 0, 0), mat=IVORY, verts=36), hp.lathe([(.35, 0), (.35, 1.0), (.2, 1.05), (.2, 1.9), (.42, 2.0), (.42, 2.4), (0, 2.5)], at=(0, y, -237.4 - H.zc), rot=(-90, 0, 0), mat=ALU, verts=12))
    for i in range(18):   # battens that keep the wind from pushing the nose in
        a = i * 20 - 180; s.add(H.longeron(a, -231, -206 + 6 * (i % 2), .22, .18, d=.20, step=4, mat=ALU))
    for g in (-1, 1): s.add(H.decal('seal', g * 70, -188, 10, along=g), H.decal('n_4', g * 96, -170, 2, along=g), H.decal('not_covered', g * 110, -184, 2.2, along=g))
    for g in (-1, 1): p = H.at(g * 90, -196, .15); s.add(hp.sphere(.16, at=p, mat=CRIMSON if g < 0 else LENS, seg=10, rings=6)); s.light(H.at(g * 90, -196, .35), '#d4145a' if g < 0 else 'white', name=f'nose_{"l" if g < 0 else "r"}', size=3.2, intensity=.8)
    s.export('convoy/ship_nose.glb')
if __name__ == '__main__': [f() for n, f in (('tail', tail), ('nose', nose)) if not [a for a in sys.argv[1:] if a[0] != '-'] or n in sys.argv]
