"""The headframe of Number One Pit, seen from the ground in two cutscenes.  run.sh tools/blender/pit/headframe.py   ->  convoy/pit_headframe.glb
Origin: on the ground, in the middle of the legs. The back stays lean towards +Z, where the winding house is. WHEEL_1|2 turn about X (src/environment/pithead.js). Paints are the yard's (M_y_*), light is the scene's."""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, p)) for p in ('..', '../convoy')]
import ykit, kit, hp_lib as hp, math, random
from ykit import *
hp.reset(); s = YSet('pithead'); H = 31.0; rr = random.Random(5); OX, IRON, TIM, CONC, GALV = 'M_y_oxide', 'M_y_iron', 'M_y_wood', 'M_y_concrete', 'M_y_galv'; w = lambda y: 4.6 - 2.2 * y / H; LV_ = [0, 6.4, 12.2, 17.4, 22.2, 26.8, H]
def lattice(a, b, W=.5, step=1.1, mat=OX, t=.07, end=1.0):
    """A leg of four angles laced together."""
    a, b = Vector(a), Vector(b); d = (b - a); L = d.length; d.normalize(); u = d.cross(Vector((0, 0, 1))).normalized(); v = d.cross(u); n = max(2, round(L / step)); c = lambda t_, i, j: a + d * L * t_ + (u * i + v * j) * W / 2 * (1 + (end - 1) * t_)
    s.add([hp.strut(tuple(c(0, i, j)), tuple(c(1, i, j)), t * 1.5, t * 1.5, mat, 0) for i in (-1, 1) for j in (-1, 1)])
    for k in range(n):
        g = 1 if k % 2 else -1
        for (i0, j0), (i1, j1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): p, q = ((i0, j0), (i1, j1)) if g > 0 else ((i1, j1), (i0, j0)); s.add(hp.strut(tuple(c(k / n, *p)), tuple(c((k + 1) / n, *q)), t * .9, t * .35, mat, 0))
bar = lambda a, b, W=.18, h=.18, m=OX: s.add(hp.strut(a, b, W, h, m, 0))
for x in (-1, 1):
    for z in (-1, 1): lattice((x * w(0), .3, z * w(0)), (x * w(H), H, z * w(H)), .62, 1.25, end=.75); s.add(hp.box((1.7, .9, 1.7), at=(x * w(0), .2, z * w(0)), mat=CONC, bevel=.06, seg=1, taper=(.8, .8)))
for y, n in zip(LV_, LV_[1:]):
    for q in (-1, 1): a, b = w(y), w(n); bar((-a, y + .3, q * a), (b, n, q * b), .14, .14); bar((a, y + .3, q * a), (-b, n, q * b), .14, .14); bar((q * a, y + .3, -a), (q * b, n, b), .14, .14); bar((q * a, y + .3, a), (q * b, n, -b), .14, .14); bar((-b, n, q * b), (b, n, q * b), .26, .30); bar((q * b, n, -b), (q * b, n, b), .26, .30); s.add(hp.box((.75, .75, .05), at=(q * b, n, b + .18), mat=OX, bevel=0), hp.box((.75, .75, .05), at=(q * b, n, -b - .18), mat=OX, bevel=0))
for x in (-1, 1): lattice((x * 3.6, .3, 17.4), (x * 2.2, H - .2, 2.3), .72, 1.35, end=.8); s.add(hp.box((1.9, 1.1, 2.1), at=(x * 3.6, .2, 17.6), mat=CONC, bevel=.06, seg=1, taper=(.8, .8)))
P = lambda x, y: (x * (3.6 - 1.4 * y / H), y, 17.4 - 15.1 * y / H); K = [.8, 7, 13, 18.5, 23.5, 28]
for a, b in zip(K, K[1:]): bar(P(-1, b), P(1, b), .24, .28); bar(P(-1, a), P(1, b), .12, .12); bar(P(1, a), P(-1, b), .12, .12)
# The deck at the top: boards, a rail all round, the bearings, a roof of tin over the wheels.
s.add(hp.box((8.2, .30, 7.2), at=(0, H - .05, .4), mat=IRON, bevel=.02, seg=1)); s.add([timber((8.2, .06, .34), (0, H + .14, -3.0 + .37 * i), new=i % 5 == 2, bevel=0) for i in range(19)])
for a, b in (((-4, H + .16, -3.1), (4, H + .16, -3.1)), ((4, H + .16, -3.1), (4, H + .16, 3.9)), ((4, H + .16, 3.9), (-4, H + .16, 3.9)), ((-4, H + .16, 3.9), (-4, H + .16, -3.1))): s.add(kit.railing(a, b, mat='M_y_yellow', post=1.6, feet=False, sides=5))
Y = H + 3.0
for x in (-2.75, -.25, .25, 2.75):
    for z in (-1.9, 1.9): bar((x, H + .1, z), (x, Y - .15, z * .16), .20, .24)
    s.add(hp.box((.34, .46, .62), at=(x, Y, 0), mat=IRON, bevel=.03, seg=1))
for x in (-3.5, 3.5):
    for z in (-2.3, 2.3): bar((x, H + .1, z), (x, H + 6.5, z), .18, .18)
    bar((x, H + 6.5, -2.3), (x, H + 7.5, 0), .14, .14); bar((x, H + 6.5, 2.3), (x, H + 7.5, 0), .14, .14); bar((x, H + 3.2, -2.3), (x, H + 6.5, 2.3), .08, .08); bar((x, H + 3.2, 2.3), (x, H + 6.5, -2.3), .08, .08)
for g in (-1, 1): n = 26; pr = [(-4.2 + 8.4 * i / n, (.045 if i % 2 else -.045)) for i in range(n + 1)]; vs = [(x, H + 7.62 + d - (0 if e == 0 else 1.32), g * (3.0 if e else .0)) for e in (0, 1) for x, d in pr]; m = n + 1; f = [(i, i + 1, m + i + 1, m + i) for i in range(n)]; s.add(mesh(vs, [q[::-1] if g > 0 else q for q in f], 'M_y_rust', sharp=20), mesh([(a, b - .03, c) for a, b, c in vs], [q if g > 0 else q[::-1] for q in f], 'M_y_rust', sharp=20))
for i, x in ((1, -1.5), (2, 1.5)):   # the wheels: a grooved rim, twelve spokes
    R = 2.55; o = [hp.lathe([(R - .22, -.13), (R + .10, -.15), (R + .10, -.09), (R - .06, -.02), (R - .06, .02), (R + .10, .09), (R + .10, .15), (R - .22, .13), (R - .22, -.13)], at=(x, Y, 0), axis='x', mat=IRON, verts=48), hp.cyl(.40, .62, at=(x, Y, 0), axis='x', mat=OX, verts=16, bevel=.03, seg=1), hp.cyl(.13, 1.16, at=(x, Y, 0), axis='x', mat='M_y_steel', verts=10, bevel=0)]
    o += [hp.strut((x + g * .20, Y + math.sin(t) * .36, math.cos(t) * .36), (x + g * .07, Y + math.sin(t) * (R - .2), math.cos(t) * (R - .2)), .07, .11, OX, 0) for k in range(12) for t in (math.tau * k / 12,) for g in ((-1, 1) if k % 2 else (1, -1))]; o.append(hp.box((.02, .34, .5), at=(x + .155, Y + R - .05, 0), mat='M_y_cream', bevel=0)); s.node(f'WHEEL_{i}', o, (x, Y, 0))
R = 2.5
for x in (-1.5, 1.5): s.add(hp.tube([(x, Y + .2, -R), (x, 6.2, -R + .35)], .035, 'M_y_steel', 5), hp.tube([(x, Y + R * .92, R * .42), (x * .6, 5.4, 24.6)], .035, 'M_y_steel', 5)); s.add([hp.cyl(.28, .16, at=(x * (1 - .4 * t), Y + R * .92 + (5.4 - Y - R * .92) * t - .26, R * .42 + (24.6 - R * .42) * t), axis='x', mat=IRON, verts=12, bevel=0) for t in (.33, .66)])
# The shaft house round the foot, the winding house behind, both of company concrete and tin.
def house(x0, x1, z0, z1, h, ridge, wins=(), axis='x'):
    s.add(rbox(x0, x1, -.2, h, z0, z1, CONC, .04, grid=2.2), rbox(x0 - .06, x1 + .06, -.2, .6, z0 - .06, z1 + .06, CONC, .02, grid=2.6), rbox(x0 - .1, x1 + .1, h - .25, h, z0 - .1, z1 + .1, CONC, .02, grid=2.6)); m = (x0 + x1) / 2; n = max(4, round((z1 - z0) / .42))
    for g in (-1, 1): e = m + g * ((x1 - x0) / 2 + .4); vs = [(a, b + (.035 if i % 2 else -.035), z0 - .4 + (z1 - z0 + .8) * i / n) for a, b in ((m, h + ridge), (e, h - .12)) for i in range(n + 1)]; k = n + 1; f = [(i, i + 1, k + i + 1, k + i) for i in range(n)]; s.add(mesh(vs, [q[::-1] if g < 0 else q for q in f], 'M_y_rust', sharp=20))
    s.add([mesh([(x0, h, z), (x1, h, z), (m, h + ridge - .06, z)], [(0, 1, 2) if g > 0 else (2, 1, 0)], CONC) for z, g in ((z0, -1), (z1, 1))])
    for side, a, y, w_, h_ in wins:
        T = dict(l=lambda d, u, v: (x0 - d, v, a + u), r=lambda d, u, v: (x1 + d, v, a + u), f=lambda d, u, v: (a + u, v, z0 - d), b=lambda d, u, v: (a + u, v, z1 + d))[side]; B = lambda d0, d1, u0, u1, v0, v1, mat: s.add(rbox(*[c for i in range(3) for c in sorted((T(d0, u0, v0)[i], T(d1, u1, v1)[i]))], mat, 0)); B(.0, .02, -w_ / 2, w_ / 2, y, y + h_, 'M_y_dark'); [B(0, .06, u - .05, u + .05, y, y + h_, IRON) for u in (-w_ / 2, -w_ / 6, w_ / 6, w_ / 2)]; [B(0, .06, -w_ / 2, w_ / 2, v - .05, v + .05, IRON) for v in (y, y + h_ / 2, y + h_)]; B(0, .16, -w_ / 2 - .15, w_ / 2 + .15, y - .18, y - .05, CONC)
house(-5.6, 5.6, -5.6, 5.6, 5.0, 1.3, [('l', -2.8, 2.0, 2, 1.9), ('l', 2.8, 2.0, 2, 1.9), ('r', -2.8, 2.0, 2, 1.9), ('r', 2.8, 2.0, 2, 1.9), ('f', -3.6, 2.0, 1.8, 1.9), ('f', 3.6, 2.0, 1.8, 1.9)])
house(-5.0, 5.0, 24, 36, 6.2, 2.0, [(k, z, 1.6, 1.9, 3.2) for k in 'lr' for z in (26.4, 30, 33.6)])
s.add(rbox(-1.9, 1.9, 0, 3.6, -5.74, -5.6, OX, .02), [rbox(x - .1, x + .1, 0, 3.8, -5.82, -5.6, IRON, 0) for x in (-1.9, 0, 1.9)], rbox(-2.1, 2.1, 3.6, 3.85, -5.86, -5.6, IRON, 0)); s.add(rbox(-3.0, 3.0, 4.5, 5.4, 23.72, 24.0, 'M_y_dark', 0))
s.add(rbox(3.4, 4.6, 6, 11.5, 33, 34.2, 'M_y_oxide', .02), rbox(3.25, 4.75, 11.3, 11.7, 32.85, 34.35, CONC, .03))
x, z = -4.9, -2.0; s.add(kit.ladder((-w(6) - .5, 5.4, 0), (-w(H) - .5, H + .9, 0), normal=(-1, 0, 0), mat='M_y_yellow', step=.5))
for g in (-1, 1): s.add(hp.box((4.6, 1.35, .08), at=(0, H + 5.55, g * 2.42), mat='M_y_blue', bevel=.01, seg=1))
import bpy
font = bpy.data.fonts.load('/home/user/.toolchain/fonts/BarlowCondensed-Bold.ttf', check_existing=True)
def text(word, at, h, g, mat='M_y_cream'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = word; c.font = font; c.align_x = 'CENTER'; c.size = h * 1.45; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh(); vs = [(at[0] + g * v.co.x, at[1] + v.co.y, at[2]) for v in me.vertices]; fs = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o); s.add(mesh(vs, fs, mat))
for g in (-1, 1): text('NUMBER ONE PIT', (0, H + 5.22, g * 2.47), .72, g)
s.export('convoy/pit_headframe.glb', samples=16, distance=4)
