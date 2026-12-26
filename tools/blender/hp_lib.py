"""HARDPAN Blender helpers. Run scripts with:  tools/blender/run.sh tools/blender/<area>/<script>.py

All coordinates are GAME space: metres, +X right, +Y up, -Z forward. Conversion to Blender's Z-up happens in here, so
numbers from layout.json can be used as they are. Rotations are degrees (rx, ry, rz), applied Y then X then Z like three.js 'YXZ'.

Typical script:
    import hp_lib as hp
    hp.reset()
    body = hp.box((2, 1, 3), at=(0, .5, 0), mat='M_paint_orange', bevel=.03)
    pipe = hp.tube([(0,1,0),(0,1.5,0),(1,1.5,0)], .06, mat='M_steel', fillet=.15)
    tag  = hp.decal('lbl_voltage', at=(0,.6,1.5), normal=(0,0,1), height=.25)
    root = hp.group('crate', [body, pipe, tag])          # one node; its origin is the pivot
    hp.empty('muzzle', at=(0,1.5,-1.5), parent=root)     # becomes an Object3D you can look up by name
    hp.finish(); hp.export('props/crate.glb'); hp.preview('/path/preview.png')
Meshes carry a vertex colour "masks": R baked AO, G edge wear (bevel faces), B grime, A paint select (1 primary, 0 secondary).
"""
import bpy, bmesh, json, math, os, random, sys, time, zlib
from mathutils import Matrix, Vector, Euler, Quaternion

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
MODELS = os.path.join(ROOT, 'public/assets/models')
DECALS = json.load(open(os.path.join(ROOT, 'tools/blender/decals.json')))
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # game -> blender
CI = C.inverted()
_t0 = time.time()

def layout():
    """The gameplay layout (src/world/layout.js) as a dict."""
    return json.load(open(os.path.join(ROOT, 'tools/blender/layout.json')))

def P(p): return C @ Vector(p)
def xf(at=(0, 0, 0), rot=(0, 0, 0)):
    """Blender matrix for a game-space position and rotation."""
    rx, ry, rz = (math.radians(a) for a in rot)
    m = Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')
    return C @ Matrix.Translation(Vector(at)) @ m @ CI
def look(frm, to, up=(0, 1, 0)):
    """Game-space rotation matrix whose +Y axis points from frm to to."""
    y = (Vector(to) - Vector(frm)).normalized(); u = Vector(up); x = u.cross(y)
    if x.length < 1e-4: x = Vector((1, 0, 0)).cross(y) if abs(y.x) < .9 else Vector((0, 0, 1)).cross(y)
    x.normalize(); z = x.cross(y).normalized(); return Matrix((x, y, z)).transposed().to_4x4()

def reset(seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(seed)
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.light_settings.distance = 2.5

# Preview colours only; the game uses src/render/materials.js.
_PV = dict(white=(.6, .57, .5), grey=(.16, .165, .165), dark=(.02, .024, .028), orange=(.55, .08, .005), yellow=(.62, .32, .01), red=(.2, .012, .008), teal=(.03, .11, .105), blue=(.018, .05, .11), green=(.045, .07, .035))
def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); c, r, me, e = (.3, .3, .3), .5, 0, None
    k = name.replace('M_', ''); u = zlib.crc32(name.encode()); c = tuple(.12 + .5 * ((u >> s) & 255) / 255 for s in (0, 8, 16))   # unknown names: a distinct colour each, or glTF deduplication would merge them
    if k.startswith('paint_'): c = _PV.get(k[6:], c)
    elif k == 'armor': c, me, r = (.042, .05, .054), .5, .42
    elif k in ('steel', 'steel_dark', 'steel_clean', 'gun_metal', 'tread', 'walkway'): c, me, r = dict(steel=(.27, .25, .23), steel_dark=(.045, .043, .04), steel_clean=(.55, .54, .51), gun_metal=(.025, .027, .03), tread=(.2, .19, .17), walkway=(.24, .22, .2))[k], .95, .2 if k == 'steel_clean' else .42
    elif k == 'rust': c, r = (.12, .045, .02), .85
    elif k == 'brass': c, me, r = (.46, .25, .06), 1, .3
    elif k == 'copper': c, me, r = (.4, .125, .045), 1, .35
    elif k in ('rubber', 'plastic', 'gun_polymer', 'glove', 'dark'): c, r = (.012, .013, .014), .8
    elif k == 'fabric': c, r = (.07, .062, .046), .95
    elif k == 'salt': c, r = (.7, .66, .6), .95
    elif k in ('glass', 'lens'): c, r = (.004, .008, .011), .05
    elif k.startswith('glow_'): e = dict(red=(1, .02, .005), orange=(1, .1, .005), amber=(1, .35, .015), cyan=(.04, .7, 1), white=(1, .87, .7), green=(.07, 1, .14)).get(k[5:], (1, 1, 1))
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
    if e: b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = 6
    if name == 'M_decal':
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); p = os.path.join(ROOT, 'public/assets/textures/decals.webp')
        try: t.image = bpy.data.images.load(p, check_existing=True); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); m.node_tree.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        except Exception: pass
    return m

# ── object plumbing
def _obj(bm, name, material, matrix=None, smooth=True):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(mat(material))
    if matrix is not None: me.transform(matrix); 
    if matrix is not None and matrix.determinant() < 0: me.flip_normals()
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
    me.update(); return o
def _edge_layer(bm): return bm.faces.layers.float.get('edge') or bm.faces.layers.float.new('edge')
def _bevel(bm, w, seg=2, angle=30, edges=None, wear=1.0, profile=.5):
    if w <= 0: return
    lay = _edge_layer(bm); bm.normal_update()
    if edges is None: edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    if not edges: return
    r = bmesh.ops.bevel(bm, geom=edges, offset=w, offset_type='OFFSET', segments=seg, profile=profile, affect='EDGES', clamp_overlap=True, loop_slide=True)
    lay = bm.faces.layers.float['edge']
    for f in r['faces']: f[lay] = wear

def box(size, at=(0, 0, 0), rot=(0, 0, 0), mat='M_paint_grey', bevel=.015, seg=2, grid=0, wear=1.0, taper=None, name='box'):
    """Box with centre `at`. grid: max cell size in metres for extra AO resolution. taper: (tx, tz) scales the top face."""
    w, h, d = size; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    if grid:
        for ax, L in ((0, w), (1, d), (2, h)):
            n = int(math.ceil(L / grid)) - 1
            if n > 0: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[ax]) > .5 and all(abs((e.verts[0].co - e.verts[1].co)[a]) < 1e-6 for a in range(3) if a != ax)], cuts=n, use_grid_fill=True)
    for v in bm.verts:
        s = (v.co.z + .5); v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
        if taper: v.co.x *= 1 + (taper[0] - 1) * s; v.co.y *= 1 + (taper[1] - 1) * s
    _bevel(bm, min(bevel, min(size) * .45), seg, wear=wear); return _obj(bm, name, mat, xf(at, rot))

def cyl(r, h, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='M_steel', bevel=.01, seg=2, verts=32, r2=None, caps=True, wear=1.0, name='cyl'):
    """Cylinder or cone (r at the bottom, r2 at the top) centred on `at`, along a game axis."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel and caps: _bevel(bm, min(bevel, h * .45, r * .45), seg, angle=50, wear=wear)
    m = {'y': Matrix(), 'x': Matrix.Rotation(math.radians(90), 4, 'Y'), 'z': Matrix.Rotation(math.radians(90), 4, 'X')}[axis]; return _obj(bm, name, mat, xf(at, rot) @ m)

def sphere(r, at=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat='M_steel', seg=32, rings=16, name='sphere'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); return _obj(bm, name, mat, xf(at, rot) @ Matrix.Diagonal((scale[0], scale[2], scale[1], 1)))

def torus(R, r, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='M_rubber', seg=48, sides=14, name='torus'):
    bm = bmesh.new(); vs = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in (2 * math.pi * j / sides for j in range(sides))] for a in (2 * math.pi * i / seg for i in range(seg))]
    for i in range(seg):
        for j in range(sides): bm.faces.new((vs[i][j], vs[(i + 1) % seg][j], vs[(i + 1) % seg][(j + 1) % sides], vs[i][(j + 1) % sides]))
    m = {'y': Matrix(), 'x': Matrix.Rotation(math.radians(90), 4, 'Y'), 'z': Matrix.Rotation(math.radians(90), 4, 'X')}[axis]; return _obj(bm, name, mat, xf(at, rot) @ m)

def prism(pts, depth, at=(0, 0, 0), plane='xy', rot=(0, 0, 0), mat='M_paint_grey', bevel=.012, seg=2, wear=1.0, name='prism'):
    """Extrude a 2D outline, centred on its depth. plane 'xy' extrudes along Z, 'zy' (points are z,y) along X, 'xz' along Y. Great for side profiles."""
    bm = bmesh.new(); f3 = {'xy': lambda a, b, c: (a, b, c), 'zy': lambda a, b, c: (c, b, a), 'xz': lambda a, b, c: (a, c, b)}[plane]
    lo = [bm.verts.new(P(f3(a, b, -depth / 2))) for a, b in pts]; hi = [bm.verts.new(P(f3(a, b, depth / 2))) for a, b in pts]; n = len(pts); bm.faces.new(lo); bm.faces.new(hi)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); _bevel(bm, bevel, seg, angle=28, wear=wear); return _obj(bm, name, mat, xf(at, rot))

def lathe(profile, at=(0, 0, 0), axis='y', rot=(0, 0, 0), mat='M_steel', verts=40, edge_angle=35, name='lathe'):
    """Revolve [(radius, height), ...] about an axis. Repeat a point pair closely spaced for a crisp edge."""
    bm = bmesh.new(); lay = _edge_layer(bm); rings = []
    for r, y in profile: rings.append([bm.verts.new((r * math.cos(a), r * math.sin(a), y)) for a in (2 * math.pi * i / verts for i in range(verts))] if r > 1e-5 else [bm.verts.new((0, 0, y))])
    for a, b in zip(rings, rings[1:]):
        for i in range(verts):
            q = [a[i % len(a)], a[(i + 1) % len(a)], b[(i + 1) % len(b)], b[i % len(b)]]; q = list(dict.fromkeys(q))
            if len(q) >= 3: f = bm.faces.new(q); L = (Vector((a[0].co.x, a[0].co.z)) - Vector((b[0].co.x, b[0].co.z))).length; f[lay] = 1.0 if L < .012 else 0.0
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m = {'y': Matrix(), 'x': Matrix.Rotation(math.radians(90), 4, 'Y'), 'z': Matrix.Rotation(math.radians(90), 4, 'X')}[axis]
    o = _obj(bm, name, mat, xf(at, rot) @ m); o.data.set_sharp_from_angle(angle=math.radians(edge_angle)); return o

def fillet_path(pts, r, n=6):
    """Round the corners of a polyline."""
    pts = [Vector(p) for p in pts]; out = [pts[0]]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        u, v = (a - b), (c - b); lu, lv = u.length, v.length
        if lu < 1e-6 or lv < 1e-6: continue
        u /= lu; v /= lv; ang = u.angle(v, math.pi)
        if ang > math.radians(176): out.append(b); continue
        t = min(r / math.tan(ang / 2), lu * .48, lv * .48); p0, p1 = b + u * t, b + v * t
        for i in range(n + 1): s = i / n; out.append(p0 * (1 - s) ** 2 + b * 2 * s * (1 - s) + p1 * s * s)
    out.append(pts[-1]); return out
def tube(pts, r, mat='M_steel', verts=12, fillet=0.0, caps=True, closed=False, name='tube'):
    """Pipe, hose or bar along a game-space polyline. fillet rounds the bends."""
    pts = fillet_path(pts, fillet) if fillet and not closed else [Vector(p) for p in pts]; bm = bmesh.new(); n = len(pts); rings = []; prev = None
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if (i > 0 or closed) else p; b = pts[(i + 1) % n] if (i < n - 1 or closed) else p; t = (b - a).normalized()
        if prev is None: nrm = t.orthogonal().normalized()
        else: nrm = prev - t * prev.dot(t); nrm = nrm.normalized() if nrm.length > 1e-5 else t.orthogonal().normalized()
        prev = nrm; bi = t.cross(nrm); k = 1.0
        if 0 < i < n - 1: d1, d2 = (p - pts[i - 1]).normalized(), (pts[i + 1] - p).normalized(); k = 1 / max(.5, math.cos(d1.angle(d2, 0) / 2))
        rings.append([bm.verts.new(P(p + (nrm * math.cos(x) + bi * math.sin(x)) * r * k)) for x in (2 * math.pi * j / verts for j in range(verts))])
    for i in range(n if closed else n - 1):
        A, B = rings[i], rings[(i + 1) % n]
        for j in range(verts): bm.faces.new((A[j], A[(j + 1) % verts], B[(j + 1) % verts], B[j]))
    if caps and not closed: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return _obj(bm, name, mat)
def cable(a, b, r=.02, sag=.3, mat='M_rubber', n=14, verts=8):
    a, b = Vector(a), Vector(b); return tube([a.lerp(b, t) - Vector((0, 4 * sag * t * (1 - t), 0)) for t in (i / n for i in range(n + 1))], r, mat, verts)

# ── compound parts. All return lists of objects.
def between(a, b, make):
    """Build along +Y with make(length) and move it so it runs from a to b."""
    a, b = Vector(a), Vector(b); objs = make((b - a).length); objs = objs if isinstance(objs, list) else [objs]; m = C @ Matrix.Translation((a + b) / 2) @ look(a, b) @ CI
    for o in objs: o.data.transform(m)
    return objs
def beam(a, b, w=.2, h=.3, t=.03, mat='M_paint_grey', bevel=.006):
    """I-beam from a to b."""
    return between(a, b, lambda L: [box((w, L, t), at=(0, 0, h / 2 - t / 2), mat=mat, bevel=bevel, seg=1), box((w, L, t), at=(0, 0, -h / 2 + t / 2), mat=mat, bevel=bevel, seg=1), box((t, L, h - 2 * t), mat=mat, bevel=0)])
def strut(a, b, w=.1, h=.1, mat='M_paint_grey', bevel=.01): return between(a, b, lambda L: box((w, L, h), mat=mat, bevel=bevel))
def rod(a, b, r=.05, mat='M_steel', verts=16, bevel=.006): return between(a, b, lambda L: cyl(r, L, mat=mat, verts=verts, bevel=bevel))
def piston(a, b, r=.08, body=.55, mat='M_paint_dark', rodmat='M_steel_clean'):
    """Hydraulic cylinder from a (body end) to b (rod end)."""
    a, b = Vector(a), Vector(b); m = a.lerp(b, body); return [*rod(a, m, r, mat, 20, .012), *rod(a.lerp(m, .93), m.lerp(b, .04), r * 1.16, 'M_steel_dark', 20, .01), *rod(m, b, r * .56, rodmat, 16, .004), *[cyl(r * .95, r * 1.5, at=tuple(p), axis='x', mat='M_steel_dark', verts=18, bevel=.008) for p in (a, b)]]
def bolt(at, r=.02, h=.012, normal=(0, 1, 0), mat='M_steel_dark'):
    o = cyl(r, h, mat=mat, verts=6, bevel=min(.003, h * .3), seg=1); n = Vector(normal); o.data.transform(C @ Matrix.Translation(Vector(at) + n.normalized() * h * .4) @ look((0, 0, 0), n) @ CI); return o
def bolt_ring(at, R, n=8, r=.02, h=.012, normal=(0, 1, 0), mat='M_steel_dark', phase=0):
    m = look((0, 0, 0), normal); return [bolt(tuple(Vector(at) + (m @ Vector((R * math.cos(t), 0, R * math.sin(t))))), r, h, normal, mat) for t in (phase + 2 * math.pi * i / n for i in range(n))]
def bolt_line(a, b, n, r=.02, h=.012, normal=(0, 1, 0), mat='M_steel_dark'):
    a, b = Vector(a), Vector(b); return [bolt(tuple(a.lerp(b, (i + .5) / n)), r, h, normal, mat) for i in range(n)]
def railing(a, b, h=1.05, post=1.6, r=.025, mat='M_paint_yellow', mid=True, toe=True):
    """Handrail along the deck from a to b (points on the floor)."""
    a, b = Vector(a), Vector(b); L = (b - a).length; n = max(1, round(L / post)); up = Vector((0, h, 0)); out = [tube([a + up, b + up], r, mat, 10)]
    if mid: out.append(tube([a + up * .52, b + up * .52], r * .8, mat, 8))
    for i in range(n + 1): p = a.lerp(b, i / n); out += [tube([p, p + up], r, mat, 10), box((.12, .012, .12), at=tuple(p + Vector((0, .006, 0))), mat=mat, bevel=.003, seg=1)]
    if toe: out += between(a + Vector((0, .06, 0)), b + Vector((0, .06, 0)), lambda l: box((.012, l, .12) if abs((b - a).x) < abs((b - a).z) else (.12, l, .012), mat=mat, bevel=0))
    return out
def ladder(a, b, w=.5, r=.022, step=.3, mat='M_paint_yellow'):
    """Vertical ladder from a (bottom) to b (top); rungs along X."""
    a, b = Vector(a), Vector(b); s = Vector((w / 2, 0, 0)); n = int((b - a).length / step); return [tube([a - s, b - s], r, mat, 10), tube([a + s, b + s], r, mat, 10), *[tube([a.lerp(b, (i + .5) / n) - s, a.lerp(b, (i + .5) / n) + s], r * .8, mat, 8) for i in range(n)]]
def grille(size, at=(0, 0, 0), rot=(0, 0, 0), n=8, mat='M_steel_dark', frame='M_paint_grey', t=.04):
    """Louvred vent lying in the XY plane, facing +Z."""
    w, h = size; m = xf(at, rot); o = [box((w, h, .01), at=(0, 0, -t * .8), mat='M_dark', bevel=0), box((w, t, t * 1.4), at=(0, h / 2, 0), mat=frame, bevel=.006), box((w, t, t * 1.4), at=(0, -h / 2, 0), mat=frame, bevel=.006), box((t, h + t, t * 1.4), at=(w / 2, 0, 0), mat=frame, bevel=.006), box((t, h + t, t * 1.4), at=(-w / 2, 0, 0), mat=frame, bevel=.006)] + [box((w - t, h / n * .8, .008), at=(0, -h / 2 + h * (i + .5) / n, -.006), rot=(-38, 0, 0), mat=mat, bevel=0) for i in range(n)]
    for x in o: x.data.transform(m)
    return o

def decal(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, width=None, offset=.004, uspan=(0, 1)):
    """Flat decal quad. width defaults to the artwork's aspect ratio. uspan crops horizontally (repeat hazard stripes by splitting)."""
    x, y, w, h = DECALS['rects'][name]; S = DECALS['size']; width = width or height * w / h * (uspan[1] - uspan[0]); n = Vector(normal).normalized(); u = Vector(up); u = (u - n * u.dot(n)).normalized() if abs(n.dot(u)) < .999 else Vector((0, 0, -1)); r = u.cross(n); c = Vector(at) + n * offset; bm = bmesh.new()
    vs = [bm.verts.new(P(c + r * a * width / 2 + u * b * height / 2)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f = bm.faces.new(vs); lay = bm.loops.layers.uv.new('UVMap'); u0, u1 = x + w * uspan[0], x + w * uspan[1]
    for l, (a, b) in zip(f.loops, ((u0, y + h), (u1, y + h), (u1, y), (u0, y))): l[lay].uv = (a / S, 1 - b / S)
    f.normal_update(); o = _obj(bm, 'decal', 'M_decal', smooth=False); o['decal'] = True; return o

# ── editing
def flat(objs):
    out = []
    for o in objs if isinstance(objs, (list, tuple)) else [objs]: out += flat(o) if isinstance(o, (list, tuple)) else [o] if o else []
    return out
def move(objs, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """Transform geometry in place (game space, about the origin)."""
    s = scale if isinstance(scale, (tuple, list)) else (scale,) * 3; m = xf(at, rot) @ Matrix.Diagonal((s[0], s[2], s[1], 1))
    for o in flat(objs):
        o.data.transform(m)
        if m.determinant() < 0: o.data.flip_normals()
    return objs
def copy(objs, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    out = []
    for o in flat(objs): c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); out.append(c)
    return move(out, at, rot, scale)
def mirror(objs, axis='x'):
    """Mirrored copies. Decals are skipped (their text would read backwards)."""
    return copy([o for o in flat(objs) if not o.get('decal')], scale=tuple(-1 if a == axis else 1 for a in 'xyz'))
def cut(obj, cutters, bevel=.008, seg=1, keep=False):
    """Boolean difference, then bevel the new sharp edges."""
    bpy.context.view_layer.update()
    for c in flat(cutters):
        md = obj.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = c; md.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg)); obj.modifiers.clear(); old = obj.data; obj.data = me; bpy.data.meshes.remove(old)
    if not keep:
        for c in flat(cutters): bpy.data.objects.remove(c)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    if bevel:
        lay = _edge_layer(bm); es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(40) and not any(f[lay] > 0 for f in e.link_faces)]; _bevel(bm, bevel, seg, edges=es)
    bm.to_mesh(me); bm.free(); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); return obj
def secondary(objs):
    """Use the material's second paint colour on these parts."""
    for o in flat(objs): o['paint2'] = True
    return objs
def setmat(objs, name):
    for o in flat(objs): o.data.materials.clear(); o.data.materials.append(mat(name))
    return objs

def group(name, objs, pivot=(0, 0, 0), parent=None, extras=None):
    """Join parts into one node whose origin is `pivot` (game space, absolute). Animate joints by rotating nodes about their pivots."""
    objs = flat(objs); assert objs, f'group {name} is empty'
    for o in objs:   # corner attributes that must survive the join
        me = o.data; n = len(me.loops); e = me.attributes.get('edge'); vals = [0.0] * n
        if e and e.domain == 'FACE':
            ev = [0.0] * len(me.polygons); e.data.foreach_get('value', ev)
            for p in me.polygons:
                for li in p.loop_indices: vals[li] = ev[p.index]
        if me.attributes.get('edge'): me.attributes.remove(me.attributes['edge'])
        a = me.attributes.new('w_edge', 'FLOAT', 'CORNER'); a.data.foreach_set('value', vals); b = me.attributes.new('w_paint', 'FLOAT', 'CORNER'); b.data.foreach_set('value', [0.0 if o.get('paint2') else 1.0] * n); c = me.attributes.new('w_rand', 'FLOAT', 'CORNER'); c.data.foreach_set('value', [random.random()] * n)
        if me.uv_layers and me.uv_layers[0].name != 'UVMap': me.uv_layers[0].name = 'UVMap'
        if not me.uv_layers: me.uv_layers.new(name='UVMap')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; piv = P(pivot); o.data.transform(Matrix.Translation(-piv)); o.matrix_world = Matrix.Translation(piv)
    if parent: bpy.context.view_layer.update(); o.parent = parent; o.matrix_parent_inverse = Matrix(); o.matrix_local = parent.matrix_world.inverted() @ Matrix.Translation(piv)
    for k in list(o.keys()):
        if k in ('decal', 'paint2'): del o[k]
    for k, v in (extras or {}).items(): o[k] = v
    bpy.context.view_layer.update(); return o
def empty(name, at=(0, 0, 0), rot=(0, 0, 0), parent=None, extras=None):
    """Named locator. Exported as an empty node; -Z is its forward."""
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); m = xf(at, rot)
    if parent: bpy.context.view_layer.update(); o.parent = parent; o.matrix_local = parent.matrix_world.inverted() @ m
    else: o.matrix_world = m
    for k, v in (extras or {}).items(): o[k] = v
    bpy.context.view_layer.update(); return o

# ── finishing
def _box_uv(me, mw):
    """Box projection in metres, in game axes, so V is up on walls."""
    uv = me.uv_layers['UVMap'].data; decal_idx = {i for i, m in enumerate(me.materials) if m and m.name.startswith('M_decal')}; vs = me.vertices
    for p in me.polygons:
        if p.material_index in decal_idx: continue
        n = CI.to_3x3() @ (mw.to_3x3() @ p.normal); ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in p.loop_indices:
            g = CI @ (mw @ vs[me.loops[li].vertex_index].co)
            uv[li].uv = (g.x, -g.z) if ay >= ax and ay >= az else ((-g.z * (1 if n.x > 0 else -1), g.y) if ax >= az else (g.x * (1 if n.z > 0 else -1), g.y))
def finish(ao=True, samples=24, distance=2.5, ground=None, uv=True):
    """UVs, weighted normals, baked AO and masks on every mesh. ground: y of an occluding floor for the bake, or None."""
    import numpy as np
    sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; bpy.context.view_layer.update(); floor = None
    for o in meshes:
        if uv: _box_uv(o.data, o.matrix_world)
        if not all((m and m.name.startswith('M_decal')) for m in o.data.materials):
            md = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 60; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='wn')
        me = o.data
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        ca = me.color_attributes.new('masks', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    if ao and meshes:
        # Decals would shadow the surface they sit on, so hide their faces from the bake by moving them out.
        sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.world.light_settings.distance = distance; sc.render.bake.target = 'VERTEX_COLORS'
        moved = []
        for o in meshes:
            idx = [i for i, m in enumerate(o.data.materials) if m and m.name.startswith('M_decal')]
            if idx: vs = {v for p in o.data.polygons if p.material_index in idx for v in p.vertices}; moved.append((o, vs)); [setattr(o.data.vertices[v], 'co', o.data.vertices[v].co + Vector((0, 0, 9000))) for v in vs]
        if ground is not None: bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, ground)); floor = bpy.context.object
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in meshes]; bpy.context.view_layer.objects.active = meshes[0]; t = time.time(); bpy.ops.object.bake(type='AO'); print(f'[hp] AO bake {len(meshes)} meshes {time.time() - t:.1f}s')
        for o, vs in moved: [setattr(o.data.vertices[v], 'co', o.data.vertices[v].co - Vector((0, 0, 9000))) for v in vs]
        if floor: bpy.data.objects.remove(floor)
    tris = 0
    for o in meshes:
        me = o.data; n = len(me.loops); ca = me.color_attributes['masks']; buf = np.ones(n * 4, np.float32)
        if ao: ca.data.foreach_get('color', buf)
        buf = buf.reshape(-1, 4); aov = np.clip(buf[:, 0], 0, 1) if ao else np.ones(n, np.float32)
        def layer(k, d):
            v = np.full(n, d, np.float32); a = me.attributes.get(k)
            if a: a.data.foreach_get('value', v)
            return v
        edge, paint, rnd = layer('w_edge', 0), layer('w_paint', 1), layer('w_rand', .5)
        li = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', li); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); z = co.reshape(-1, 3)[li, 2]; zr = (z - z.min()) / max(z.max() - z.min(), 1e-3)
        grime = np.clip(.55 * (1 - aov) + .28 * (1 - zr) ** 2 + .22 * (rnd - .4), 0, 1); out = np.column_stack([aov, edge, grime, paint]).astype(np.float32).ravel(); ca.data.foreach_set('color', out)
        for k in ('w_edge', 'w_paint', 'w_rand', 'edge'):
            if me.attributes.get(k): me.attributes.remove(me.attributes[k])
        tris += sum(len(p.vertices) - 2 for p in me.polygons)
    print(f'[hp] {len(meshes)} meshes, {tris} triangles, {time.time() - _t0:.1f}s'); return tris

def export(path, objs=None, optimize=True):
    """Write a GLB under public/assets/models (or an absolute path), then compress it. objs limits the export to these roots."""
    path = path if os.path.isabs(path) else os.path.join(MODELS, path); os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.object.select_all(action='DESELECT')
    if objs:
        def rec(o): o.select_set(True); [rec(c) for c in o.children]
        for o in flat(objs): rec(o)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=bool(objs), export_apply=False, export_yup=True, export_extras=True, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_all_vertex_colors=False, export_materials='EXPORT', export_image_format='NONE', export_animations=False, export_cameras=False, export_lights=False, export_tangents=False)
    raw = os.path.getsize(path)
    if optimize: import subprocess; r = subprocess.run(['node', os.path.join(ROOT, 'tools/optimize-glb.mjs'), path], capture_output=True, text=True); (r.returncode and print(r.stdout, r.stderr))
    print(f'[hp] exported {os.path.relpath(path, ROOT)} {raw // 1024} KB -> {os.path.getsize(path) // 1024} KB')

def preview(path, cam=None, target=None, res=(960, 540), samples=24, fov=40, sun=(-.62, .44, -.65)):
    """Quick Cycles render for checking shape. For the real look use: node tools/shot.mjs model <file.glb>"""
    sc = bpy.context.scene; pts = [o.matrix_world @ Vector(c) for o in sc.objects if o.type == 'MESH' for c in o.bound_box]; lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); ctr = (lo + hi) / 2; R = (hi - lo).length / 2
    tgt = P(target) if target else ctr; pos = P(cam) if cam else ctr + Vector((.75, 1.0, .55)).normalized() * R / math.sin(math.radians(fov / 2)) * 1.02
    c = bpy.data.cameras.new('cam'); c.lens_unit = 'FOV'; c.angle = math.radians(fov); c.clip_end = 2000; co = bpy.data.objects.new('cam', c); sc.collection.objects.link(co); co.location = pos; co.rotation_euler = (tgt - pos).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 4; l.angle = .02; l.color = (1, .86, .7); lo_ = bpy.data.objects.new('sun', l); sc.collection.objects.link(lo_); lo_.rotation_euler = P(sun).to_track_quat('Z', 'Y').to_euler()
    w = sc.world; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (.45, .58, .8, 1); bg.inputs[1].default_value = .8
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = path; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
    for o in (co, lo_): bpy.data.objects.remove(o)
    print('[hp] preview', path)
