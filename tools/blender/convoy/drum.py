"""Explosive drum, whole and burst.  run.sh tools/blender/convoy/drum.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, hp_lib as hp, math
from kit import *
hp.reset(); r, h = .29, .88
prof = [(0, .02), (r - .02, .02), (r - .012, 0), (r + .008, .004), (r + .008, .024), (r - .006, .034), (r - .004, .27), (r + .008, .285), (r + .008, .305), (r - .004, .32), (r - .004, .56), (r + .008, .575), (r + .008, .595), (r - .004, .61), (r - .006, h - .034), (r + .008, h - .024), (r + .008, h - .004), (r - .012, h), (r - .02, h - .022), (0, h - .022)]
o = [hp.lathe(prof, mat='M_paint_red', verts=22, edge_angle=30), hp.cyl(.035, .02, at=(.17, h - .012, 0), mat='M_steel', verts=8, bevel=0), hp.cyl(.02, .016, at=(-.18, h - .014, .03), mat='M_steel', verts=8, bevel=0), hp.lathe([(r + .0, .335), (r + .0, .545)], mat='M_box_white', verts=22)]
for a in (0, 180): o += [decal_path('explosive', ring_pts(0, 0, r + .002, .44, a - 62, a + 62, 10), .15), decal_path('hazmat', ring_pts(0, 0, r - .002, .72, a - 22, a + 22, 4), .2), decal_path('leak_oil_1', ring_pts(0, 0, r - .003, .64, a + 60, a + 100, 4), .4)]
whole = hp.group('drum', o)
rr = random.Random(3); n = 22; vs, fs, w = [], [], []; ring = lambda y, rad: [(rad * math.cos(2 * math.pi * i / n), y, rad * math.sin(2 * math.pi * i / n)) for i in range(n)]
for y, rad in ((0, r + .006), (.03, r), (.2, r + .02), (.34, r + .05)): vs += ring(y, rad)
for k in range(3):
    for i in range(n): j = (i + 1) % n; fs.append((k * n + j, k * n + i, (k + 1) * n + i, (k + 1) * n + j)); w.append(.3 * k)
top = 3 * n; i = 0
while i < n:   # petals peeled outwards
    m = min(n - i, rr.choice([2, 3, 4])); L = rr.uniform(.12, .42); out = rr.uniform(.12, .4); mid = 2 * math.pi * (i + m / 2) / n; k0 = len(vs)
    for t, wd in ((.5, .85), (1, .3)):
        for q in range(m + 1): a = mid + (2 * math.pi * (i + q) / n - mid) * wd; rad = r + .05 + out * t ** 1.6; vs.append((rad * math.cos(a), .34 + L * math.sin(t * 1.5) * (1 - .25 * t) + rr.uniform(-.02, .02), rad * math.sin(a)))
    for q in range(m): a, b = top + (i + q) % n, top + (i + q + 1) % n; c, d, e, f = k0 + q, k0 + q + 1, k0 + m + 1 + q, k0 + m + 2 + q; fs += [(b, a, c, d), (d, c, e, f)]; w += [.6, 1]
    i += m
shell = mesh(vs, fs, 'M_rust', w, sharp=60); inner = mesh(vs, [f[::-1] for f in fs], 'M_paint_dark', [0] * len(fs), sharp=60); inner.data.transform(hp.Matrix.Scale(.985, 4))
burst = hp.group('drum_burst', [shell, inner, hp.cyl(r - .01, .02, at=(0, .015, 0), mat='M_paint_dark', verts=18, bevel=0), stain('scorch', (0, .012, 0), (0, 1, 0), 1.9)], pivot=(0, 0, 0))
burst.location.x += 3; bpy.context.view_layer.update(); hp.finish(samples=48, distance=.8); burst.location.x -= 3; bpy.context.view_layer.update(); hp.export('props/drum.glb')
