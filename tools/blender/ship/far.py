"""The whole Underwriter in one model for the cutscenes, no collision.  run.sh tools/blender/ship/far.py [--fast | --nobake]   ->  convoy/ship_far.glb
Node `ship`: flying, origin on the axis at the world's z 0 (put it at y 421 and it lies over the sections). Node `settled`: the same ship out of lift, lying on her belly; its origin is on the ground under the axis. LANTERN, LIGHT_* belong to `ship`, LIGHT_s_* to `settled`."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skit import *
import ends
hp.reset(); s = ASet(); s.lamp_k = 1.6; H = Hull(AX, 0); ends.H = H; SECS = {k: CAR[k] for k in ('stern', 'keel', 'back', 'bow')}
def open_(a, z): return (56 < z < 104 and abs(a) > 120) or (-76 < z < -60 and abs(a) < 40) or (-164 < z < -88 and abs(a) < 60)
def body(H, settled=False):
    o = H.cloth(-232, 196, keep=lambda a, z: not open_(a, z), sub=1, patch=.12)
    for z in (56.2, 72, 88, 103.8): o.append(H.ring(z, .5, .6, a0=120, a1=240, step=15, mat=ALU))
    for a in (135, 150, 168, 180, 192, 210, 225): o.append(H.longeron(a, 56, 88 if a in (135, 150) else 104, .3, .3, step=16, mat=ALU))
    for z in (-60.2, -75.8): o.append(H.ring(z, .5, .6, d=.06, a0=-42, a1=42, step=10.5, mat=ALU))
    o.append(H.ring(-68, .3, .4, a0=-42, a1=-24, step=9, mat=ALU)); o.append(H.ring(-68, .3, .4, a0=24, a1=42, step=9, mat=ALU)); return o
def slab(x0, x1, y0, y1, z0, z1, mat, grid=0): return rbox(x0, x1, y0, y1, z0, z1, mat, 0, grid=grid)
def world(sec, e): x, y, z = SECS[sec]['at']; return e[0], e[1], e[2] + y - AX, e[3] + y - AX, e[4] + z, e[5] + z
def node(name, objs, pivot=(0, 0, 0)): return s.node(name, hp.flat([q for q in hp.flat(objs) if q]), pivot)

# ── as she flies
o = [body(H)]
for sec in SECS:
    for c in SECS[sec]['colliders']:
        k = c['kind']; e = world(sec, ext(c)) if not (c.get('rx') or c.get('rz')) else None
        if not e or sec == 'keel' and k not in ('deck',): continue
        if sec == 'keel' and c['name'] != 'landing_out': continue
        if k == 'deck': o.append(slab(*e, PLATE if sec == 'bow' else PALE, 4 if sec == 'bow' else 3))
        elif k == 'rail': x0, x1, y0, y1, z0, z1 = e; o.append([slab(x0, x1, y1 - .07, y1, z0, z1, IVORY), slab(x0, x1, y0 + .4, y0 + .45, z0, z1, IVORY)])
        elif k in ('coaming', 'saltblock', 'cowl'): o.append(slab(*e, IVORY if k != 'saltblock' else SALT))
        elif k == 'ring' and sec == 'stern': o.append(slab(*e, SKIN, 3))
        elif k == 'bulkhead' and not (sec == 'bow' and 'rear' in c['name']) and c['name'] != 'wall_front': x0, x1, y0, y1, z0, z1 = e; o.append(slab(x0, x1, max(y0, -23.6) if sec == 'stern' else max(y0, 17), y1, z0, z1, PALE, 3))
o.append(slab(-19, 19, -10.6, -10.4, 56, 104, CELL, 4)); o.append([slab(-15.6, 15.6, 15.4, 15.8, -76, -60, CELL, 4)]); o.append(slab(-13, -7, -20.6, -12.6, 75, 85, CELL, 2)); o.append(slab(-13.4, 13.4, 18, 27.6, -50, -45, CELL, 2.4))
for z, n in ((-88.6, -1), (-88, 1)): o.append(grid(lambda u, v: ((40.4 * u - 20.2), 11.4 * (1 - v) + (27.4 if abs(40.4 * u - 20.2) < 7 else 27.4 - (abs(40.4 * u - 20.2) - 7) * .94) * v, z), 12, 4, PALE, lambda u, v: (40 * u, 16 * v), flip=n < 0))
o.append(grid(lambda u, v: (40.4 * u - 20.2, 11.4 * (1 - v) + max(14.4, math.sqrt(max(0, 529 - (40.4 * u - 20.2) ** 2))) * v, -163.4), 14, 3, PALE, lambda u, v: (40 * u, 12 * v)))
for i, (x, z) in enumerate(((-13, 14), (13, 22), (-13, -26), (13, -17))): o.append(hp.cyl(3, 7, at=(x, 14.9, z - 126), mat=CELL, verts=18, bevel=.4, seg=1))
# Mast, beam, pans and the lantern, as large as the real one (src/underwriter), and no more than an outline.
o.append([slab(-2.2, 2.2, 11.4, 34, -162.2, -157.8, SLATE, 4), hp.strut((0, 33.4, -160), (0, 31.6, -130), .9, 1.3, mat=SLATE, bevel=0), hp.strut((-11, 30.4, -130), (11, 30.4, -130), 1.0, 1.2, mat=SLATE, bevel=0), [[hp.strut((g * 10.6, 30.2, -130), (g * 10.6, 17, -130), .16, .16, mat=ALU, bevel=0), hp.cyl(2, .5, at=(g * 10.6, 16.8, -130), mat=SLATE, verts=16, bevel=0), slab(g * 10.6 - 1.2, g * 10.6 + 1.2, 17, 18.6, -131.2, -128.8, SALT)] for g in (-1, 1)], hp.cyl(1.5, 2.4, at=(0, 28.4, -130), mat=IVORY, verts=14, bevel=0), hp.torus(1.55, .16, at=(0, 28.4, -130), axis='y', mat=CRIMSON, seg=18, sides=5), hp.sphere(1.0, at=(0, 27.0, -130), mat=CRIMSON, seg=12, rings=8)])
for a in (0, 90, 180, 270): o.append(ends.blade(H, ends.FIN, a, 1.7, n=6)); o.append(ends.blade(H, ends.RUD, a, .7, n=3))
o.append(hp.lathe([(0, 1.7), (.75, 1.0), (1.6, .5), (3.4, -.6), (hull_r(-232) + .30, -4.0), (hull_r(-229) + .30, -7.0), (hull_r(-228) + .34, -8.3)], at=(0, 0, -236), rot=(-90, 0, 0), mat=IVORY, verts=36)); o.append(ends.tailcap(H)); o.append(hp.lathe([(.35, 0), (.35, 1.2), (.42, 2.4), (0, 2.5)], at=(0, 0, -237.4), rot=(-90, 0, 0), mat=ALU, verts=8)); o.append([H.longeron(i * 40 - 180, -231, -206, .22, .18, d=.2, step=8, mat=ALU) for i in range(9)])
for x, y, z in ((22.6, 5, 28), (22.6, 5, -40), (-22.6, 5, 8)): o.append(hp.sphere(1.25, at=(x, y, z), mat=SLATE, seg=14, rings=8)); 
for x, z in ((14.8, -112), (14.8, -140), (-14.8, -112), (-14.8, -140)): g = math.copysign(1, x); o.append([H.ring(z + k * 2.7, .3, .36, d=.12, a0=g * 136.6, a1=g * 143.4, step=7, mat=ALU) for k in (-1, 1)]); o.append([H.longeron(g * a, z - 2.8, z + 2.8, .3, .36, d=.12, step=6, mat=ALU) for a in (136.4, 143.6)])
for g in (-1, 1): o.append([H.decal('name', g * 62, 42, 6.2, along=g, d=.10), H.decal('seal', g * 60, -40, 9, along=g, d=.10), H.decal('seal', g * 92, -126, 9, along=g, d=.10), H.decal('seal', g * 70, -188, 10, along=g, d=.12), H.decal('seal', g * 72, 122, 9.5, along=g, d=.10)])
ship = node('ship', o); i = 0
for sec in ('stern', 'back', 'bow'):
    x0, y0, z0 = SECS[sec]['at']
    for m in SECS[sec]['markers']:
        if m['type'] == 'light': i += 1; x, y, z = m['p']; s.light((x + x0, y + y0 - AX, z + z0), 'white', name=f'l{i}', parent=ship, watt=170 if sec != 'back' else 70, size=2.6, intensity=.8)
s.tag('LANTERN', (0, 28.0, -130), parent=ship); s.light((0, 28.0, -130), '#d4145a', name='lantern', parent=ship, size=9, intensity=1.4); s.light((0, 0, 196.5), '#d4145a', name='tail', parent=ship, size=5, intensity=.9); [s.light((g * (hull_r(-196) + .3), 0, -196), '#d4145a' if g < 0 else 'white', name=f'nose{g + 1}', parent=ship, size=4, intensity=.8) for g in (-1, 1)]

# ── as she lies: every frame has sunk into the salt under her, the cloth hangs between them. Baked beside the other one, then put back.
OFF = 400.0
def slump(p, a):
    x, y, z = p; R = max(.01, hull_r(z)); t = min(1, max(0, (y - (AX - R * 1.06)) / (2.06 * R))); q = .5 - .5 * math.cos(math.tau * z / 16); lie = .70 - .10 * q * t ** 2 + .03 * math.sin(z * .043 + 1) + .02 * math.sin(z * .19); w = 1.13 + .13 * (1 - t) ** 2 + .02 * math.sin(z * .11)
    if -110 < z < -20: lie -= .10 * smooth(1 - abs(z + 66) / 45)   # the back is broken where the cover was open
    return (x * w + 1.6 * math.sin(z * .017) * t, 2 * R * lie * t ** 1.22 - .25, z)
J = Hull(-OFF, 0, squash=slump, cy=OFF + 9); at = lambda x, y, z: (lambda p: (p[0], p[1] + OFF, p[2]))(slump((x, y + AX, z), 0)); o = [body(J, True)]
def drape(x0, x1, y, z0, z1, nx, nz, mat, down=False): return grid(lambda u, v: at(x0 + (x1 - x0) * u, y, z1 - (z1 - z0) * v), nx, nz, mat, lambda u, v: (x0 + (x1 - x0) * u, (z1 - z0) * v), flip=down, sharp=30)
o.append(drape(-20, 20, 11.4, -163.6, -88.4, 10, 16, PLATE)); o.append(drape(-15, 15, 13.6, -76, -60, 6, 4, CELL)); o.append(drape(-4, 4, 23.5, -60, -16, 3, 12, PALE)); o.append(drape(-13, 13, 23.5, -87.4, -76, 6, 3, PALE)); o.append(drape(-19, 19, -10.4, 56, 104, 6, 10, CELL, True))
for z, n in ((-88.5, -1), (-88, 1)): o.append(grid(lambda u, v: at(40 * u - 20, 11.4 + (15 if abs(40 * u - 20) < 7 else 15 - (abs(40 * u - 20) - 7) * .9) * v, z + 1.5 * v * n), 10, 3, PALE, lambda u, v: (40 * u, 15 * v), flip=n < 0))
for g in (-1, 1): o.append(grid(lambda u, v: tuple(Vector(at(g * 20, 11.2, -163.5 + 75 * u)) + V3(0, v * .9, 0)), 16, 1, IVORY, lambda u, v: (75 * u, v), flip=g > 0)); o.append(grid(lambda u, v: tuple(Vector(at(g * 20, 11.2, -163.5 + 75 * u)) + V3(0, v * .9, 0)), 16, 1, IVORY, lambda u, v: (75 * u, v), flip=g < 0))
B = Vector(at(0, 11.4, -160)); o.append([hp.strut(tuple(B), tuple(B + V3(3.4, 20.6, 4)), 3.8, 3.8, mat=SLATE, bevel=0), hp.strut(tuple(B + V3(3.3, 20, 4)), tuple(B + V3(4.0, 14, 28)), .9, 1.2, mat=SLATE, bevel=0), hp.strut(tuple(B + V3(-6, 1.0, 26)), tuple(B + V3(13, 12.4, 32)), 1.0, 1.2, mat=SLATE, bevel=0), hp.cyl(1.5, 2.4, at=tuple(B + V3(1.0, 1.0, 31)), rot=(0, 0, 38), mat=IVORY, verts=14, bevel=0)])
for i, (x, z) in enumerate(((-13, 14), (13, 22), (-13, -26), (13, -17))): p = Vector(at(x, 11.4, z - 126)); o.append(hp.sphere(3.2, at=tuple(p), scale=(1, .25, 1), mat=CELL, seg=14, rings=6))
def lay(objs, a):   # a fin goes with the hull it is fastened to, and hangs
    for q in hp.flat(objs):
        for v in q.data.vertices:
            p = hp.CI @ v.co; r = math.hypot(p.x, p.y); k = max(0, r - hull_r(p.z)); t = math.radians(a); b = Vector(at(math.sin(t) * min(r, hull_r(p.z)), math.cos(t) * min(r, hull_r(p.z)), p.z)); off = V3(math.cos(t), -math.sin(t), 0) * (p.x * math.cos(t) - p.y * math.sin(t))
            d = V3(0, math.cos(t) * k, 0) + V3(.02 * k * k, 0, 0) if a == 0 else V3(math.sin(t) * k * .82, -.034 * k * k, 0); c = b + off + d; v.co = hp.P((c.x, max(OFF - .2, c.y), c.z))
    return objs
for a in (0, 90, 270): o.append(lay(ends.blade(H, ends.FIN, a, 1.7, n=6) + ends.blade(H, ends.RUD, a, .7, n=3), a))
p = Vector(at(0, 0, -234)); o.append(hp.lathe([(0, 1.7), (.75, 1.0), (1.6, .5), (3.4, -.6), (5.4, -3.4)], at=(0, max(p.y, OFF + 4.6), -235), rot=(-84, 0, 0), mat=IVORY, verts=20))
for g in (-1, 1): o.append([J.decal('name', g * 62, 42, 6.2, along=g, d=.14), J.decal('seal', g * 70, -188, 10, along=g, d=.14), J.decal('seal', g * 72, 122, 9.5, along=g, d=.14)])
# The salt she has pushed up along her belly.
rr = random.Random(4)
for g in (-1, 1): o.append(grid(lambda u, v: (lambda z: (g * (max(1.2, hull_r(z)) * 1.10 + (-1.2 + 3.4 * v) * (.7 + .5 * math.sin(z * .21))), OFF + (1.1 - 1.3 * v) * (.75 + .35 * math.sin(z * .37 + g)), z))(-228 + 420 * u), 84, 2, SALT, lambda u, v: (420 * u, 4 * v), flip=g < 0))
sett = node('settled', o, (0, OFF, 0))
for i, (x, y, z) in enumerate(((-4, 24, -36), (4, 24, -46), (-19.9, 13, -98), (19.9, 13, -108), (-19.9, 13, -148), (0, -11, 74), (0, -11, 92), (3, 20, -157))): p = at(x, y, z); s.light((p[0], p[1] + 1.2, p[2]), 'white', name=f's_{i}', parent=sett, watt=200, size=2.4, intensity=.7)
_exp = hp.export
def export(path, *a, **k): sett.location -= Vector((0, 0, OFF)); bpy.context.view_layer.update(); return _exp(path, *a, **k)
hp.export = export; tri = lambda q: sum(len(p.vertices) - 2 for p in q.data.polygons); print('[far] ship', tri(ship), 'settled', tri(sett)); s.export('convoy/ship_far.glb')
