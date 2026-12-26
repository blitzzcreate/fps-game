"""Shared pieces for the first-person weapons. Game space metres: +X right, +Y up, -Z towards the muzzle."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix
import hp_lib as hp

OUT = 'weapons/'
# Preview colours. They also keep the materials apart: the GLB optimiser merges materials that look identical.
VM = {'M_vm_bone': ((.42, .38, .31), 0, .5), 'M_vm_orange': ((.45, .07, .005), 0, .5), 'M_vm_metal': ((.018, .02, .022), .9, .4), 'M_vm_poly': ((.008, .009, .01), 0, .65), 'M_vm_copper': ((.4, .13, .05), 1, .3), 'M_vm_glow': ((.1, .7, 1), 0, .3), 'M_vm_lamp': ((1, .4, .02), 0, .3), 'M_vm_lamp_green': ((.1, 1, .2), 0, .3), 'M_vm_glass': ((.3, .6, .6), 0, .02), 'M_vm_lens': ((.03, .02, .08), .4, .03), 'M_vm_sleeve': ((.105, .083, .052), 0, .95), 'M_vm_glove': ((.02, .018, .014), 0, .75), 'M_vm_strap': ((.011, .011, .01), 0, .8), 'M_vm_guard': ((.025, .029, .031), .2, .5), 'M_vm_red': ((.15, .012, .008), 0, .45), 'M_vm_trouser': ((.04, .042, .044), 0, .94), 'M_vm_coilglow': ((.12, .75, 1), 0, .31), 'M_vm_yellow': ((.6, .3, .008), 0, .5), 'M_vm_brass': ((.5, .28, .07), 1, .28), 'M_vm_blued': ((.05, .07, .14), 1, .3), 'M_vm_bakelite': ((.09, .02, .012), 0, .35), 'M_vm_soot': ((.03, .026, .023), .3, .7), 'M_vm_slag': ((1, .3, .03), 0, .32), 'M_vm_brick': ((.55, .4, .27), 0, .9), 'M_vm_ivory': ((.7, .63, .48), 0, .3)}
def start(seed=1):
    hp.reset(seed)
    for n, (c, me, r) in VM.items():
        b = hp.mat(n).node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = r

def densify(objs, step=.016):
    """Split long edges on flat faces so that the per-vertex AO bake has something to hold on to."""
    for o in hp.flat(objs):
        if o.get('decal') or o.name.split('.')[0] not in ('box', 'prism'): continue
        me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces)
        for _ in range(6):
            es = [e for e in bm.edges if e.calc_length() > step * 1.35]
            if not es: break
            bmesh.ops.subdivide_edges(bm, edges=es, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
    return objs

def section(pts, z0, z1, mat, bevel=.001, seg=2, at=(0, 0), wear=1.0):
    """Cross-section in XY (list of (x,y), mirrored automatically if only x>=0 points are given) extruded from z0 to z1."""
    if all(p[0] >= 0 for p in pts): pts = list(pts) + [(-x, y) for x, y in reversed(pts) if x > 1e-6]
    return hp.prism(pts, abs(z1 - z0), at=(at[0], at[1], (z0 + z1) / 2), plane='xy', mat=mat, bevel=bevel, seg=seg, wear=wear)

def side(pts, w, mat, bevel=.001, seg=2, x=0, wear=1.0):
    """Side profile given as (z,y) points, w wide along X."""
    return hp.prism(pts, w, at=(x, 0, 0), plane='zy', mat=mat, bevel=bevel, seg=seg, wear=wear)

def ribbon(path, t, w, mat, x=0, bevel=.0008, seg=2):
    """Bent strip: a polyline of (z,y) points, t thick, w wide along X. Trigger guards, triggers, clips."""
    p = [Vector((a, b)) for a, b in path]; L, R = [], []
    for i, q in enumerate(p):
        d = ((p[i + 1] - q).normalized() if i < len(p) - 1 else Vector((0, 0))) + ((q - p[i - 1]).normalized() if i else Vector((0, 0))); d.normalize(); n = Vector((-d.y, d.x)); k = 1.0
        if 0 < i < len(p) - 1: k = 1 / max(.6, n.dot(Vector((-(p[i + 1] - q).normalized().y, (p[i + 1] - q).normalized().x))))
        L.append(q + n * t / 2 * k); R.append(q - n * t / 2 * k)
    return side([tuple(v) for v in L] + [tuple(v) for v in reversed(R)], w, mat, bevel, seg, x)

def arc(cx, cy, r, a0, a1, n=8): return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def rrect(w, h, r, cx=0, cy=0, n=5):
    """Rounded rectangle outline."""
    x, y = w / 2 - r, h / 2 - r; return [*arc(cx + x, cy + y, r, 0, 90, n), *arc(cx - x, cy + y, r, 90, 180, n), *arc(cx - x, cy - y, r, 180, 270, n), *arc(cx + x, cy - y, r, 270, 360, n)]
def chamfered(hw, y0, y1, c0, c1):
    """Right half of a section with chamfered bottom (c0) and top (c1) corners; section() mirrors it."""
    return [(hw - c0, y0), (hw, y0 + c0), (hw, y1 - c1), (hw - c1, y1)]

def screw(at, normal=(1, 0, 0), r=.0032, h=.0016, mat='M_vm_metal', kind='hex', bright=True):
    """Cap screw with a dark socket."""
    n = Vector(normal).normalized(); a = Vector(at); m = hp.C @ Matrix.Translation(a) @ hp.look((0, 0, 0), n) @ hp.CI
    o = [hp.cyl(r, h, at=(0, h / 2, 0), mat=mat, verts=14, bevel=min(.0005, h * .3), seg=1)]
    if kind == 'hex': o.append(hp.cyl(r * .5, h * .3, at=(0, h * .98, 0), mat='M_dark', verts=6, bevel=0))
    elif kind == 'slot': o.append(hp.box((r * 1.7, h * .3, r * .32), at=(0, h * .98, 0), mat='M_dark', bevel=0))
    for x in o: x.data.transform(m)
    if bright: hp.secondary(o[0])
    return o

def box(size, **k):
    """hp.box with one bevel step on small parts: nobody can see the second."""
    if max(size) < .036 and 'seg' not in k: k['seg'] = 1
    return hp.box(size, **k)
def cyl(r, h, **k):
    if r < .013: k.setdefault('seg', 1); k['verts'] = min(k.get('verts', 32), 18 if r > .006 else 12)
    return hp.cyl(r, h, **k)

def pin(at, r=.0025, w=.03, mat='M_vm_metal'):
    o = hp.cyl(r, w, at=at, axis='x', mat=mat, verts=12, bevel=.0005, seg=1); hp.secondary(o); return o

def top_rail(z0, z1, y, mat='M_vm_metal', pitch=.010, w=.0212, base=.0158, h=.0045, b=.0055, skip=()):
    """Accessory rail along Z with real teeth. y is the seat; the top ends up at y + h + b."""
    lo, hi = min(z0, z1), max(z0, z1); o = [hp.box((base, b, hi - lo), at=(0, y + b / 2, (lo + hi) / 2), mat=mat, bevel=.0006, seg=1)]; n = int((hi - lo) / pitch)
    for i in range(n):
        z = hi - (i + .5) * pitch
        if any(a <= z <= c for a, c in skip): continue
        o.append(hp.prism([(base / 2 - .0006, 0), (w / 2, h * .42), (w / 2, h * .62), (w / 2 - h * .4, h), (-w / 2 + h * .4, h), (-w / 2, h * .62), (-w / 2, h * .42), (-base / 2 + .0006, 0)], pitch * .53, at=(0, y + b - .0002, z), plane='xy', mat=mat, bevel=.0004, seg=1))
    return o

def coil(z0, z1, r, turns, wire, mat='M_vm_copper', axis_y=0, x=0, verts=22):
    """Copper winding along Z drawn as a ribbed lathe."""
    lo, hi = min(z0, z1), max(z0, z1); L = hi - lo; prof = [(r * .8, -L / 2)]; st = L / turns
    for i in range(turns):
        c = -L / 2 + (i + .5) * st
        for a in (-75, 0, 75): prof.append((r + wire * math.cos(math.radians(a)) - wire * .5, c + st * .5 * math.sin(math.radians(a))))
    prof.append((r * .8, L / 2)); return thin_wear(hp.lathe(prof, at=(x, axis_y, (lo + hi) / 2), axis='z', mat=mat, verts=verts, edge_angle=80), k=0)

def thin_wear(o, lim=.0019, k=.75):
    """hp.lathe marks every short segment as a worn edge; at this scale only the really narrow ones are edges."""
    me = o.data; a = me.attributes.get('edge')
    if a:
        for p in me.polygons: v = [me.vertices[i].co for i in p.vertices]; a.data[p.index].value = k if min((v[i] - v[i - 1]).length for i in range(len(v))) < lim else 0.0
    return o
def tube_z(profile, mat, at=(0, 0, 0), verts=32, edge=30): 
    """Lathe along Z. profile: [(radius, z)] with z in gun space (muzzle negative)."""
    return thin_wear(hp.lathe(profile, at=at, axis='z', mat=mat, verts=verts, edge_angle=edge))

def louvres(n, size, at, normal, up=(0, 1, 0), pitch=.006, mat='M_dark'):
    """A row of small dark slots sunk into a face."""
    o = []; a = Vector(at); u = Vector(up).normalized(); nn = Vector(normal).normalized(); r = u.cross(nn)
    for i in range(n): o.append(box_on(tuple(a + r * (i - (n - 1) / 2) * pitch), normal, up, (size[0], size[1], .0012), mat, bevel=0))
    return o
def box_on(at, normal, up, size, mat, bevel=.0006, seg=2, lift=0.0):
    """Box lying on a surface: size is (across, along up, thickness)."""
    n = Vector(normal).normalized(); u = Vector(up); u = (u - n * u.dot(n)).normalized(); r = u.cross(n); m = Matrix((r, u, n)).transposed().to_4x4(); o = hp.box(size, mat=mat, bevel=bevel, seg=seg); o.data.transform(hp.C @ Matrix.Translation(Vector(at) + n * (size[2] / 2 + lift)) @ m @ hp.CI); return o

# ── organic shapes: signed distance fields meshed with surface nets
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def sd_cone(p, a, b, ra, rb):
    """Capsule with different end radii."""
    a, b = np.asarray(a, float), np.asarray(b, float); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); q = p - a - t[:, None] * ab; return np.sqrt((q * q).sum(1)) - (ra + (rb - ra) * t)
def sd_ell(p, c, r): q = (p - np.asarray(c, float)) / np.asarray(r, float); k = np.sqrt((q * q).sum(1)); return (k - 1) * min(r) * 1.0
def sd_rbox(p, c, h, r, rot=None):
    q = p - np.asarray(c, float)
    if rot is not None: q = q @ rot
    q = np.abs(q) - (np.asarray(h, float) - r); return np.sqrt((np.maximum(q, 0) ** 2).sum(1)) + np.minimum(q.max(1), 0) - r
def rot3(rx=0, ry=0, rz=0): return np.array((Matrix.Rotation(math.radians(ry), 3, 'Y') @ Matrix.Rotation(math.radians(rx), 3, 'X') @ Matrix.Rotation(math.radians(rz), 3, 'Z')))

def mesh_sdf(f, lo, hi, h, mat, tris=None, name='sdf', smooth_iters=0):
    """Mesh the zero set of f(points Nx3 in game space) and optionally decimate it to about `tris` triangles."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]; V = np.empty(n, np.float32)
    for i in range(n[0]): yy, zz = np.meshgrid(ax[1], ax[2], indexing='ij'); V[i] = f(np.column_stack([np.full(yy.size, ax[0][i]), yy.ravel(), zz.ravel()])).reshape(n[1], n[2])
    S = V < 0; c = [m - 1 for m in n]; acc = np.zeros((*c, 3)); cnt = np.zeros(c, int); O = np.indices(c).transpose(1, 2, 3, 0).astype(float)
    cs = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0), (0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 1)]; sl = lambda o: tuple(slice(o[a], o[a] + c[a]) for a in range(3))
    for i, a in enumerate(cs):
        for b in cs[i + 1:]:
            if sum(abs(a[k] - b[k]) for k in range(3)) != 1: continue
            va, vb, x = V[sl(a)], V[sl(b)], S[sl(a)] != S[sl(b)]; t = np.where(x, va / np.where(np.abs(va - vb) < 1e-12, 1, va - vb), 0)
            for k in range(3): acc[..., k] += np.where(x, a[k] + (b[k] - a[k]) * t, 0)
            cnt += x
    act = cnt > 0; idx = np.full(c, -1, int); idx[act] = np.arange(act.sum()); vs = lo + h * (O[act] + acc[act] / cnt[act][:, None]); quads = []
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3; s0 = [slice(1, None if False else n[k] - 1) for k in range(3)]; s0[a] = slice(0, n[a] - 1); s1 = list(s0); s1[a] = slice(1, n[a]); x = S[tuple(s0)] != S[tuple(s1)]; pos = np.argwhere(x); inside = S[tuple(s0)][x]
        for k in range(3):
            if k != a: pos[:, k] += 1
        def cell(du, dv): q = pos.copy(); q[:, u] -= du; q[:, v] -= dv; return idx[q[:, 0], q[:, 1], q[:, 2]]
        q = np.column_stack([cell(0, 0), cell(1, 0), cell(1, 1), cell(0, 1)]); q[~inside] = q[~inside][:, ::-1]; quads.append(q)
    quads = np.concatenate(quads); quads = quads[(quads >= 0).all(1)]
    e = h * .35
    for _ in range(3):   # pull the vertices onto the true surface
        d = f(vs); g = np.column_stack([(f(vs + np.eye(3)[k] * e) - f(vs - np.eye(3)[k] * e)) / (2 * e) for k in range(3)]); vs = vs - (np.clip(d, -h, h) / np.maximum((g * g).sum(1), .2))[:, None] * g
    me = bpy.data.meshes.new(name); g2b = np.column_stack([vs[:, 0], -vs[:, 2], vs[:, 1]]); me.from_pydata(g2b.tolist(), [], quads.tolist()); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(hp.mat(mat))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if tris and len(quads) * 2 > tris:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris / (len(quads) * 2); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m2; bpy.data.meshes.remove(me); me = m2
    me.shade_smooth(); print(f'[sdf] {name}: {len(quads) * 2} -> {sum(len(p.vertices) - 2 for p in me.polygons)} tris'); return o

def tris_of(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def report(objs, n=14):
    """Print where the triangles go, and clean up after the booleans."""
    d = {}
    for o in hp.flat(objs):
        if not o.get('decal'): o.data.validate()
    for o in hp.flat(objs): k = (o.name.split('.')[0], o.data.materials[0].name if o.data.materials else '-', tris_of(o)); d[k] = d.get(k, 0) + 1
    print('[tris]', sum(k[2] * c for k, c in d.items()), ' '.join(f'{k[0]}/{k[1][5:]}:{k[2]}x{c}' for k, c in sorted(d.items(), key=lambda i: -i[0][2] * i[1])[:n]))
def done(path, root=None, distance=.14, samples=40):
    t = hp.finish(samples=samples, distance=distance); hp.export(OUT + path); return t

# ── pieces shared by the store guns
def pistol(mat='M_vm_poly', groove=.0011, tris=1800):
    """The carbine's pistol grip, in the place where the right hand expects it (grip_r at 0, -.070, .052). Returns [grip, floor plate, side ribs]."""
    def f(p):
        q = p.copy(); y = q[:, 1]; q[:, 2] -= .0480 + (-.034 - y) * .30; t = np.clip((-.034 - y) / .092, 0, 1); hz = .0225 - .0030 * np.sin(t * math.pi) + .0025 * t; hx = .0142 + .0012 * np.sin(t * math.pi)
        d = (np.sqrt((q[:, 0] / hx) ** 2 + (np.abs(q[:, 2]) / hz) ** 2.6 + 1e-9) - 1) * .0125; d += groove * np.cos(np.clip((y + .056) / .0195, -1.4, 2.2) * 2 * math.pi) * (q[:, 2] < 0) * np.clip(-q[:, 2] / .02, 0, 1)
        return smax(smax(d, y + .030, .004), -(y + .128) + (p[:, 2] - .075) * -.28, .004)
    o = [mesh_sdf(f, (-.022, -.136, .010), (.022, -.026, .116), .0026, mat, tris=tris, name='grip'), hp.secondary(box((.0265, .005, .044), at=(0, -.1275, .0795), rot=(-15.5, 0, 0), mat=mat, bevel=.0018))]
    for s in (-1, 1): o += [box((.0014, .0016, .026), at=(s * .0150, -.060 - i * .0052, .0555 + i * .0016), rot=(-16, 0, 0), mat=mat, bevel=.0004, seg=1) for i in range(9)]
    return o
def trigger_guard(mat='M_vm_metal', w=.0125): return ribbon([(-.0420, -.034), (-.0440, -.0600), (-.0350, -.0705), (.0140, -.0705), (.0250, -.0620), (.0310, -.0400)], .0036, w, mat, bevel=.0010)
def trigger(root, mat='M_vm_metal'):
    t = [ribbon([(-.0035, -.0325), (-.0060, -.0430), (-.0040, -.0530), (.0025, -.0610)], .0036, .0080, mat, bevel=.0010, seg=3)]; hp.secondary(t); return hp.group('trigger', t, pivot=(0, -.0320, -.002), parent=root)

_font = {}
def lettering(text, at, normal, height, mat, up=(0, 1, 0), stencil=True, slant=0.0, offset=.0002, tilt=0.0, spacing=1.05):
    """Words as thin geometry. stencil: the company's stencil face; otherwise the plain face, slanted: somebody's brush."""
    key = 'stencil' if stencil else 'plain'
    if key not in _font:
        _font[key] = None
        if stencil:
            try: _font[key] = bpy.data.fonts.load(os.path.join(hp.ROOT, 'public/assets/fonts/saira-stencil-one-400.woff2'))
            except Exception as e: print('[font]', e)
    cu = bpy.data.curves.new('txt', 'FONT'); cu.body = text; cu.size = 1; cu.resolution_u = 2; cu.space_character = spacing; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.shear = slant
    if _font[key]: cu.font = _font[key]
    if not stencil: cu.offset = .012
    o = bpy.data.objects.new('txt', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    ys = [v.co.y for v in me.vertices]; k = height / (max(ys) - min(ys)); n = Vector(normal).normalized(); u = Vector(up); u = (u - n * u.dot(n)).normalized(); r = u.cross(n); c = Vector(at) + n * offset
    m = hp.C @ Matrix.Translation(c) @ Matrix((r, u, n)).transposed().to_4x4() @ Matrix.Rotation(math.radians(tilt), 4, 'Z') @ Matrix.Scale(k, 4); me.transform(m); me.materials.clear(); me.materials.append(hp.mat(mat)); me.update()
    o = bpy.data.objects.new('txt', me); bpy.context.scene.collection.objects.link(o); return o
def stripes(x, z0, z1, y0, y1, n, mat, s=-1, lean=1.0, t=.0004):
    """Slanted bars on a side face at x (hazard stripes painted by hand). s: which side it faces."""
    o = []; w = (z1 - z0) / (n * 2); h = (y1 - y0) * lean
    for i in range(n): a = z0 + w * (2 * i + .5); o.append(side([(a, y0), (a + w, y0), (min(z1, a + w + h * .5), y1), (min(z1, a + h * .5), y1)], t, mat, bevel=0, x=x + s * t / 2))
    return o
def finish_parts(objs, root): return hp.group('skin_on', objs, parent=root)
