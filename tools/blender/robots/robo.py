"""Shared helpers for the robot scripts (drudge, skitter, bulwark, wasp, lancer, stoker, thumper, mender).

Joints come from src/enemies/joints.json, so the model, the runtime skeleton and the placeholder can not drift apart. Parts are
modelled in absolute game space in the rest pose and added to a joint; Bot.finish() groups them, bakes AO, folds every material
into one per-vertex palette (src/enemies/palette.json) and exports. The result has two draw calls: M_robot_<type> and M_decal.
"""
import sys, os, json, math, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, numpy as np, hp_lib as hp
from mathutils import Vector
JOINTS = json.load(open(os.path.join(hp.ROOT, 'src/enemies/joints.json'))); PAL = json.load(open(os.path.join(hp.ROOT, 'src/enemies/palette.json')))
OR, DK, YE, ST, CA, CH, RU, BR, GL, EYE, HOT, LAMP, CORE, HEAT, BLADE, HULL, WARN = 'M_paint_orange', 'M_paint_dark', 'M_paint_yellow', 'M_steel', 'M_steel_dark', 'M_steel_clean', 'M_rubber', 'M_brass', 'M_glass', 'M_glow_red', 'M_glow_green', 'M_glow_white', 'M_glow_orange', 'M_rust', 'M_tread', 'M_paint_white', 'M_paint_red'

def V(*a): return Vector(a[0]) if len(a) == 1 else Vector(a)
def tris(objs): return sum(len(p.vertices) - 2 for o in hp.flat(objs) for p in o.data.polygons)

class Bot:
    def __init__(self, kind, seed=1): hp.reset(seed); self.kind = kind; self.j = JOINTS[kind]; self.parts = {n: [] for n in self.j}
    def at(self, n, dx=0, dy=0, dz=0): p = self.j[n]; return (p[0] + dx, p[1] + dy, p[2] + dz)
    def add(self, node, *objs): self.parts[node] += hp.flat(objs); return objs
    def mirror(self, node, onto, *objs):
        """Add parts to one side and their mirror image to the other. Decals stay on the first side only."""
        o = hp.flat(objs); self.parts[node] += o; self.parts[onto] += hp.mirror(o); return o
    def finish(self, path=None, samples=36, reach=.42, count=True):
        nodes = {}
        for n, (x, y, z, parent) in self.j.items():
            P = nodes[parent] if parent else None
            if count and self.parts[n]: print(f'  {n:12s} {tris(self.parts[n]):6d} tris')
            nodes[n] = hp.group(n, self.parts[n], pivot=(x, y, z), parent=P) if self.parts[n] else hp.empty(n, at=(x, y, z), parent=P)
        self._strip(); total = hp.finish(ao=False); self.ao = self._occlusion(samples, reach); self._palette(); out = path or f'robots/{self.kind}.glb'; hp.export(out); print(f'[robo] {self.kind}: {total} triangles'); return total
    def _strip(self):
        """Delete faces that lie entirely inside another solid of the same joint. They can never be seen, whatever the pose."""
        import bmesh; from mathutils.bvhtree import BVHTree; cut = was = 0; dirs = [V(math.cos(i * 2.4) * math.sqrt(1 - z * z), math.sin(i * 2.4) * math.sqrt(1 - z * z), z) for i in range(9) for z in [(i + .5) / 4.5 - 1]]
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
            bm = bmesh.new(); bm.from_mesh(o.data); dec = {i for i, m in enumerate(o.data.materials) if m and m.name.startswith('M_decal')}; solid = [f for f in bm.faces if f.material_index not in dec]; vs = [v.co.copy() for v in bm.verts]; bm.verts.index_update(); tree = BVHTree.FromPolygons(vs, [[v.index for v in f.verts] for f in solid]); gone = []
            def inside(p):
                yes = 0
                for k, d in enumerate(dirs): # surfaces left minus surfaces entered on the way out: more than zero means enclosed
                    q, w = p, 0
                    for _ in range(40):
                        loc, nrm, _, _ = tree.ray_cast(q, d)
                        if loc is None: break
                        w += 1 if nrm.dot(d) > 0 else -1; q = loc + d * 2e-5
                    yes += w > 0
                    if yes + len(dirs) - 1 - k < 8: return False
                return yes >= 8
            for f in solid:
                c = f.calc_center_median(); n = f.normal
                if all(inside(q + n * .0012) for q in [c, *[v.co.lerp(c, k) for k in (.06, .22, .4, .6, .8) for v in f.verts], *[(e.verts[0].co + e.verts[1].co) / 2 * .9 + c * .1 for e in f.edges]]): gone.append(f)
            was += sum(len(f.verts) - 2 for f in solid); cut += sum(len(f.verts) - 2 for f in gone); bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.update()
        print(f'[robo] stripped {cut} hidden triangles of {was}')
    def _occlusion(self, samples=36, reach=.42, inset=.24):
        """Ambient occlusion for low-poly hard-surface parts. Sampling exactly at the vertices would test the crevice between two parts and
        smear its darkness over the whole panel, so every face corner is tested a little way into its face. Returns {object: ao per loop}."""
        from mathutils.bvhtree import BVHTree
        t = time.time(); obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']; vs, ps, out = [], [], {}
        for o in obs:
            me, mw, k = o.data, o.matrix_world, len(vs); dec = {i for i, m in enumerate(me.materials) if m and m.name.startswith('M_decal')}; vs += [mw @ v.co for v in me.vertices]; ps += [[k + i for i in p.vertices] for p in me.polygons if p.material_index not in dec]
        tree = BVHTree.FromPolygons(vs, ps); dirs = []
        for i in range(samples): u = (i + .5) / samples; ph = i * 2.399963; r = math.sqrt(u); dirs.append((r * math.cos(ph), r * math.sin(ph), math.sqrt(1 - u)))
        for o in obs:
            me, mw = o.data, o.matrix_world; dec = {i for i, m in enumerate(me.materials) if m and m.name.startswith('M_decal')}; ao = np.ones(len(me.loops), np.float32); per = [[] for _ in me.vertices]
            for p in me.polygons:
                if p.material_index in dec: continue
                n = (mw.to_3x3() @ p.normal).normalized(); c = mw @ p.center; x = n.orthogonal().normalized(); y = n.cross(x)
                for li in p.loop_indices:
                    v = me.loops[li].vertex_index; q = (mw @ me.vertices[v].co).lerp(c, inset) + n * .0015; hit = 0.0; back = 0
                    for dx, dy, dz in dirs:
                        d = x * dx + y * dy + n * dz; loc, hn, idx, dist = tree.ray_cast(q, d, reach)
                        if loc is not None:
                            if hn.dot(d) > 0: back += 1
                            else: hit += 1 - (dist / reach) ** 1.5
                    a = -1.0 if back > samples * .35 else 1 - hit / samples; ao[li] = a; per[v].append((n, a, li))
            for lst in per: # smooth over the faces that shade together, ignoring corners buried in another part
                for n, a, li in lst:
                    g = [w for m, w, _ in lst if w >= 0 and m.dot(n) > .78]; ao[li] = sum(g) / len(g) if g else -1
            for p in me.polygons: # buried corners take the mean of the visible ones of their face
                good = [ao[li] for li in p.loop_indices if ao[li] >= 0]; f = (sum(good) / len(good) if good else .6)
                for li in p.loop_indices:
                    if ao[li] < 0: ao[li] = f * .92
            out[o.name] = ao
        print(f'[robo] occlusion {time.time() - t:.1f}s'); return out
    def _palette(self):
        """One material for everything: the surface index goes into the alpha of the masks."""
        idx = {k: PAL['surfaces'].index(v) for k, v in PAL['from'].items()}; body = hp.mat(f'M_robot_{self.kind}'); dec = hp.mat('M_decal')
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
            me = o.data; names = [m.name.split('.')[0] if m else 'M_paint_grey' for m in me.materials]; ca = me.color_attributes['masks']; n = len(me.loops); buf = np.empty(n * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
            for nm in set(names): assert nm == 'M_decal' or nm in idx, f'no palette entry for {nm}'
            ao = self.ao[o.name]; buf[:, 0] = ao; buf[:, 2] = np.clip(buf[:, 2] + .55 * (1 - ao), 0, 1)
            for p in me.polygons:
                nm = names[mi[p.index]]
                if nm != 'M_decal':
                    for li in p.loop_indices: buf[li, 3] = idx[nm] / 15.0
                    if nm in (EYE, HOT): # the grime mask marks the hot middle of an eye
                        for li in p.loop_indices: buf[li, 2] = 1.0 if nm == HOT else 0.0
            ca.data.foreach_set('color', buf.ravel()); isd = np.array([names[i] == 'M_decal' for i in mi]); has = bool(isd.any()); me.materials.clear(); me.materials.append(body)
            if has: me.materials.append(dec)
            me.polygons.foreach_set('material_index', isd.astype(np.int32) if has else np.zeros(len(mi), np.int32)); me.update()

# ── details used on several robots
def lens(at, r, normal=(0, 0, -1), glow=EYE, depth=.02, ring=CA, seg=14):
    """Recessed glowing lens in a turned metal ring."""
    n = V(normal).normalized(); a = V(at)
    def mk(L): return [hp.lathe([(r * 1.42, -depth), (r * 1.40, depth * .65), (r * 1.30, depth * .8), (r * 1.06, depth * .8), (r * .98, depth * .1)], mat=ring, verts=seg), hp.lathe([(r * 1.0, 0), (r * .44, depth * .34)], mat=glow, verts=seg, edge_angle=80), hp.lathe([(r * .44, depth * .34), (0, depth * .42)], mat=HOT if glow == EYE else glow, verts=seg, edge_angle=80)]
    return hp.between(a - n * depth, a + n * depth, mk)
def lamp(at, r, normal=(0, 0, -1), body=DK, seg=10):
    """Small work lamp: dark bucket, bright lens."""
    n = V(normal).normalized(); a = V(at); return hp.between(a - n * r * 1.5, a, lambda L: [hp.lathe([(r * .6, -L / 2), (r * 1.18, L * .42), (r * 1.16, L / 2), (r * .97, L * .38)], mat=body, verts=seg), hp.lathe([(r * .97, L * .38), (0, L * .47)], mat=LAMP, verts=seg, edge_angle=80)])
def knuckle(at, r, w, axis='x', mat=CA, cap=ST, bolts=0, verts=12):
    """Pivot: drum with a cap on both ends."""
    a = V(at); d = V({'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]); o = [hp.cyl(r, w, at=tuple(a), axis=axis, mat=mat, verts=verts, bevel=r * .12, seg=1)]
    for s in (-1, 1): o.append(hp.cyl(r * .55, r * .22, at=tuple(a + d * s * (w / 2 + r * .08)), axis=axis, mat=cap, verts=8, bevel=0))
    if bolts: o += [stud(tuple(a + d * w / 2 + (V(0, math.cos(t), math.sin(t)) if axis == 'x' else V(math.cos(t), math.sin(t), 0)) * r * .76), tuple(d), r * .12) for t in (2 * math.pi * i / bolts for i in range(bolts))]
    return o
def stud(at, n=(0, 1, 0), r=.008, mat=ST):
    """Bolt head: five-sided, no bevel, no underside worth mentioning."""
    a, n = V(at), V(n).normalized(); return hp.between(a, a + n * r * .9, lambda L: hp.cyl(r, L, mat=mat, verts=5, bevel=0))
def studs(a, b, k, n=(0, 1, 0), r=.008, mat=ST): a, b = V(a), V(b); return [stud(a.lerp(b, (i + .5) / k), n, r, mat) for i in range(k)]
def ring(R, r, at, axis='x', mat=CA, seg=12, sides=4, rot=(0, 0, 0)): return hp.torus(R, r, at=at, axis=axis, mat=mat, seg=seg, sides=sides, rot=rot)
def ram(a, b, r=.02, body=.55, mat=DK):
    """Light hydraulic cylinder: fewer triangles than hp.piston."""
    a, b = V(a), V(b); m = a.lerp(b, body); o = [*hp.rod(a, m, r, mat, 8, 0), *hp.rod(a.lerp(m, .9), m.lerp(b, .05), r * 1.2, CA, 8, 0), *hp.rod(m, b, r * .55, CH, 6, 0)]
    for p in (a, b): o.append(hp.cyl(r * .95, r * 2.2, at=tuple(p), axis='x', mat=CA, verts=7, bevel=0))
    return o
def hose(pts, r=.009, mat=RU, verts=5, fillet=.05, clamps=True, n=2):
    """Hydraulic hose with a crimped fitting at both ends."""
    o = [hp.tube(hp.fillet_path(pts, fillet, n), r, mat, verts, caps=False)]; p = [V(q) for q in pts]
    if clamps:
        for a, b in ((p[0], p[1]), (p[-1], p[-2])): d = (b - a).normalized(); o += hp.rod(a - d * r, a + d * r * 3, r * 1.5, BR, 5, 0)
    return o
def sag(a, b, drop=.05, r=.009, mat=RU, n=7, verts=6, side=(0, -1, 0)):
    """Hose that hangs in a curve between two points."""
    a, b, s = V(a), V(b), V(side); return hp.tube([a.lerp(b, i / n) + s * (4 * drop * (i / n) * (1 - i / n)) for i in range(n + 1)], r, mat, verts, caps=False)
def plate(pts, t, at=(0, 0, 0), plane='zy', mat=OR, bevel=.006, rot=(0, 0, 0)): return hp.prism(pts, t, at=at, plane=plane, mat=mat, bevel=bevel, seg=1, rot=rot)
def pin(at, d, r, w, mat=CA, cap=ST, verts=10):
    """Hinge pin through a joint along any direction, with a lighter cap at both ends."""
    a, d = V(at), V(d).normalized(); return [*hp.rod(a - d * w / 2, a + d * w / 2, r, mat, verts, r * .12), *hp.rod(a - d * (w / 2 + r * .22), a + d * (w / 2 + r * .22), r * .55, cap, 7, 0)]
def shell(outer, t, depth, at=(0, 0, 0), mat=OR, bevel=.004, rot=(0, 0, 0)):
    """Bent sheet: an open outline in the xy plane given thickness t downwards/inwards and extruded along z."""
    p = [V(x, y, 0) for x, y in outer]; inner = []
    for i, q in enumerate(p):
        a = p[max(0, i - 1)]; b = p[min(len(p) - 1, i + 1)]; d = (b - a).normalized(); n = V(d.y, -d.x, 0); inner.append(q + n * t)
    return hp.prism([(v.x, v.y) for v in p] + [(v.x, v.y) for v in reversed(inner)], depth, at=at, plane='xy', mat=mat, bevel=bevel, seg=1, rot=rot)
