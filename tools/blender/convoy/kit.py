"""Building blocks for the convoy: decks, containers, crates, cover, rails, stairs, pipes, tanks, lamps, crawler units.

Everything is in game space (metres, +Y up, -Z forward) and returns lists of objects, or adds to a Set:
    s = Set(); s.add(kit.container(...)); s.small(kit.bolts(...)); s.light(...); s.export('convoy/tail.glb')
`big` parts cast shadows; `small` ones go to the NS_detail node (no shadow, hidden from afar).
"""
import bpy, bmesh, math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp
from mathutils import Vector, Matrix
D = 7.0
LAYOUT = hp.layout()
CAR = {c['id']: c for c in LAYOUT['cars'] + LAYOUT.get('cars2', []) + LAYOUT['outriders']}
R = random.Random(11)
# Distinct preview colours for our own materials. They matter: the GLB optimiser merges materials whose properties are identical.
MY = dict(M_box_oxide=(.2, .045, .02), M_box_blue=(.03, .08, .14), M_box_sand=(.39, .28, .14), M_box_green=(.07, .11, .068), M_box_white=(.48, .46, .41), M_box_orange=(.4, .067, .01), M_track=(.07, .064, .054), M_galv=(.32, .35, .345), M_lagging=(.46, .41, .31), M_canvas=(.23, .2, .115), M_canvas_orange=(.43, .087, .014))
_mat = hp.mat
ALIAS = {}   # material names swapped while building; vkit.py fills it to turn everything here into the Vesper's soot and oxide
def _mine(name):
    name = ALIAS.get(name, name); m = bpy.data.materials.get(name)
    if m: return m
    m = _mat(name)
    if name in MY: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*MY[name], 1)
    return m
hp.mat = _mine
def cols(car, kind=None): return [c for c in CAR[car]['colliders'] if kind is None or c['kind'] == kind]
def col(car, name): return next(c for c in CAR[car]['colliders'] if c['name'] == name)
def mark(car, name): return next(m for m in CAR[car]['markers'] if m['name'] == name)
def ext(c):
    """x0,x1,y0,y1,z0,z1 of a collider."""
    x, y, z = c['c']; w, h, d = c['s'] if c['type'] == 'box' else (c['r'] * 2, c['h'], c['r'] * 2); return x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2

# ── raw meshes
def mesh(vs, fs, mat='M_paint_grey', wear=None, sharp=38, fix=False, name='mesh'):
    """Object from vertices and faces in game space. Winding is counter-clockwise seen from outside unless fix."""
    bm = bmesh.new(); lay = hp._edge_layer(bm); bv = [bm.verts.new(hp.P(v)) for v in vs]
    for i, f in enumerate(fs):
        idx = list(dict.fromkeys(f))
        if len(idx) < 3: continue
        try: face = bm.faces.new([bv[j] for j in idx])
        except ValueError: continue
        face[lay] = wear[i] if wear else 0.0
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = hp._obj(bm, name, mat); o.data.set_sharp_from_angle(angle=math.radians(sharp)); return o
def plate(x0, x1, y, z0, z1, grid=.8, mat='M_tread', bevel=.012, drop=.05, tilt=.003):
    """Deck plate: a gridded top, worn bevel and short skirt. No underside."""
    nx, nz = max(1, round((x1 - x0) / grid)), max(1, round((z1 - z0) / grid)); vs, fs, w = [], [], []; a, b, c = (R.uniform(-tilt, tilt) for _ in range(3)); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; h = lambda x, z: y - tilt + a * .5 + b * (x - cx) / (x1 - x0) + c * (z - cz) / (z1 - z0)
    xs = [x0 + bevel + (x1 - x0 - 2 * bevel) * i / nx for i in range(nx + 1)]; zs = [z0 + bevel + (z1 - z0 - 2 * bevel) * i / nz for i in range(nz + 1)]
    for z in zs:
        for x in xs: vs.append((x, h(x, z), z))
    I = lambda i, j: j * (nx + 1) + i
    for j in range(nz):
        for i in range(nx): fs.append((I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j))); w.append(0)
    ring = [I(i, 0) for i in range(nx + 1)] + [I(nx, j) for j in range(1, nz + 1)] + [I(i, nz) for i in range(nx - 1, -1, -1)] + [I(0, j) for j in range(nz - 1, 0, -1)]; n = len(ring); o1 = len(vs)
    for k in ring: x, yy, z = vs[k]; vs.append((x0 if abs(x - xs[0]) < 1e-6 else x1 if abs(x - xs[-1]) < 1e-6 else x, yy - bevel, z0 if abs(z - zs[0]) < 1e-6 else z1 if abs(z - zs[-1]) < 1e-6 else z))
    o2 = len(vs); vs += [(x, yy - drop, z) for x, yy, z in vs[o1:o2]]
    for k in range(n): q = (k + 1) % n; fs.append((ring[k], ring[q], o1 + q, o1 + k)); w.append(1); fs.append((o1 + k, o1 + q, o2 + q, o2 + k)); w.append(.2)
    return mesh(vs, fs, mat, w)
def sweep(path, prof, mat='M_paint_grey', closed_prof=False, up=(0, 1, 0), wear=None, caps=False, sharp=38):
    """Sweep a 2D profile [(side, up), ...] along a polyline. Side is to the right of travel."""
    path = [Vector(p) for p in path]; n, m = len(path), len(prof); vs = []; U = Vector(up)
    for i, p in enumerate(path):
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized(); r = t.cross(U).normalized(); u = r.cross(t); k = 1.0
        if 0 < i < n - 1: k = 1 / max(.4, math.cos((p - path[i - 1]).angle(path[i + 1] - p, 0) / 2))
        vs += [tuple(p + r * a * k + u * b) for a, b in prof]
    fs, w = [], []; M = m if closed_prof else m - 1
    for i in range(n - 1):
        for j in range(M): q = (j + 1) % m; fs.append((i * m + j, i * m + q, (i + 1) * m + q, (i + 1) * m + j)); w.append(wear[j] if wear else 0)
    if caps: fs += [tuple(range(m - 1, -1, -1)), tuple(range((n - 1) * m, n * m))]; w += [0, 0]
    return mesh(vs, fs, mat, w, fix=closed_prof, sharp=sharp)
def rbox(x0, x1, y0, y1, z0, z1, mat='M_paint_grey', bevel=.012, seg=1, grid=0, **k): return hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=mat, bevel=bevel, seg=seg, grid=grid, **k)
def bolts(pts, normal=(0, 1, 0), r=.018, h=.012, mat='M_steel_dark', sides=6):
    """Many cheap bolt heads in one mesh."""
    vs, fs, w = [], [], []; n = Vector(normal).normalized(); m = hp.look((0, 0, 0), n)
    for p in pts:
        o = len(vs); a0 = R.random() * 1.05
        for rr, hh in ((r, 0), (r * .86, h)): vs += [tuple(Vector(p) + m @ Vector((rr * math.cos(a0 + 2 * math.pi * i / sides), hh, rr * math.sin(a0 + 2 * math.pi * i / sides)))) for i in range(sides)]
        for i in range(sides): j = (i + 1) % sides; fs.append((o + j, o + i, o + sides + i, o + sides + j)); w.append(.3)
        fs.append(tuple(o + sides + i for i in range(sides - 1, -1, -1))); w.append(.45)
    return [mesh(vs, fs, mat, w)] if pts else []
def bolt_ring(at, rad, n=8, r=.02, h=.014, normal=(0, 1, 0), mat='M_steel_dark'):
    m = hp.look((0, 0, 0), normal); return bolts([tuple(Vector(at) + m @ Vector((rad * math.cos(t), 0, rad * math.sin(t)))) for t in (2 * math.pi * i / n for i in range(n))], normal, r, h, mat)
def line(a, b, n, ends=True):
    a, b = Vector(a), Vector(b); return [tuple(a.lerp(b, i / (n - 1) if ends else (i + .5) / n)) for i in range(n)]
def rivets(a, b, step=.16, normal=(0, 0, 1), r=.014, mat='M_paint_grey'):
    """Row of domed rivets."""
    n = max(2, round((Vector(b) - Vector(a)).length / step)); return bolts(line(a, b, n, False), normal, r, r * .75, mat, 5)
def decal_path(name, pts, height, up=(0, 1, 0), uspan=(0, 1), offset=.005, vspan=(0, 1), flat=False):
    """Decal that follows a polyline (left to right as read), for corrugated or round surfaces. pts run along the vertical middle."""
    x, y, w, h = hp.DECALS['rects'][name]; S = hp.DECALS['size']; P = [Vector(p) for p in pts]; U = Vector(up).normalized(); acc = [0.0]
    ax = (P[-1] - P[0]).normalized()
    for a, b in zip(P, P[1:]): acc.append(acc[-1] + ((b - a).dot(ax) if flat else (b - a).length))
    bm = bmesh.new(); lay = bm.loops.layers.uv.new('UVMap'); rows = []
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; n = t.cross(U).normalized(); q = p + n * offset; rows.append((bm.verts.new(hp.P(q - U * height / 2)), bm.verts.new(hp.P(q + U * height / 2)), acc[i] / acc[-1]))
    for (a0, a1, u0), (b0, b1, u1) in zip(rows, rows[1:]):
        f = bm.faces.new((a0, b0, b1, a1)); U0, U1 = (x + w * (uspan[0] + (uspan[1] - uspan[0]) * u) for u in (u0, u1)); v1, v0 = y + h * (1 - vspan[0]), y + h * (1 - vspan[1])
        for l, uv in zip(f.loops, ((U0, v1), (U1, v1), (U1, v0), (U0, v0))): l[lay].uv = (uv[0] / S, 1 - uv[1] / S)
    o = hp._obj(bm, 'decal', 'M_decal', smooth=False); o['decal'] = True; return o
def stripes(a, b, height, normal, name='hazard', scale=None, offset=.004):
    """Hazard stripes along a line, tiling the artwork at its natural aspect. up is perpendicular to the line and the normal."""
    x, y, w, h = hp.DECALS['rects'][name]; a, b = Vector(a), Vector(b); L = (b - a).length; full = (scale or height) * w / h; out = []; t = 0; d = (b - a) / L; n = Vector(normal).normalized(); up = n.cross(d)
    while t < L - 1e-3:
        l = min(full, L - t); u0 = R.uniform(0, max(0, 1 - l / full)); c = a + d * (t + l / 2); out.append(hp.decal(name, tuple(c), tuple(n), tuple(up), height=height, width=l, uspan=(u0, u0 + l / full), offset=offset)); t += l
    return out
def stain(name, at, normal, size, spin=0, offset=.0045):
    """Blot or run-off decal of a given size with optional rotation."""
    n = Vector(normal).normalized(); u = Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((0, 0, -1)); u = Matrix.Rotation(math.radians(spin), 3, n) @ u; w, h = size if isinstance(size, tuple) else (size, size); return hp.decal(name, at, tuple(n), tuple(u), height=h, width=w, offset=offset)

def rod(a, b, r=.05, mat='M_steel', verts=12, bevel=0): return hp.between(a, b, lambda L: hp.cyl(r, L, mat=mat, verts=verts, bevel=bevel, seg=1))
def piston(a, b, r=.08, body=.55, mat='M_paint_dark', rodmat='M_steel_clean', verts=14):
    """Hydraulic cylinder from a (body end) to b (rod end), cheaper than hp.piston."""
    a, b = Vector(a), Vector(b); m = a.lerp(b, body); return [*rod(a, m, r, mat, verts, .012), *rod(a.lerp(m, .93), m.lerp(b, .04), r * 1.16, 'M_steel_dark', verts), *rod(m, b, r * .56, rodmat, 10), *[hp.cyl(r * .95, r * 1.5, at=tuple(p), axis='x', mat='M_steel_dark', verts=12, bevel=0) for p in (a, b)]]

# ── occlusion-aware tessellation
def _hemi(n=28):
    out = []
    for i in range(n): u, v = (i + .5) / n, (i * .618034) % 1; r = math.sqrt(u); out.append((r * math.cos(2 * math.pi * v), r * math.sin(2 * math.pi * v), math.sqrt(1 - u)))
    return out
_DIRS = _hemi()
def _open(tree, p, n, dist):
    """Share of the hemisphere over p that is free of geometry within dist: what the AO bake will store there."""
    t = n.orthogonal().normalized(); b = n.cross(t); q = p + n * .003; return sum(tree.ray_cast(q, t * x + b * y + n * z, dist)[0] is None for x, y, z in _DIRS) / len(_DIRS)
def refine(objs, dist, others=(), passes=2, limit=.16, min_area=.012, min_edge=.09):
    """AO is stored per vertex, so a plate whose corners hide under ribs or trim bakes black although its middle is open.
    Find such faces and add loops close to the covered edges, which keeps the dark to a narrow band there. Run before hp.finish().
    Edges shared by two cells of a flat grid are split first, so neighbours do not get a false dark line between them.
    others: objects that only cast occlusion (stand-ins that are deleted after the bake)."""
    from mathutils.bvhtree import BVHTree
    from bmesh.utils import edge_split, face_split
    skip = lambda m: m is None or m.name.startswith(('M_decal', 'M_glow', 'M_dark', 'M_glass', 'M_y_ballast', 'M_y_roof', 'M_y_wood', 'M_y_flap', 'M_y_pane')); vs, fs = [], []
    for o in [*objs, *others]: mw = o.matrix_world; k = len(vs); vs += [mw @ v.co for v in o.data.vertices]; fs += [[k + i for i in p.vertices] for p in o.data.polygons if not o.data.materials[p.material_index].name.startswith('M_decal')]
    tree = BVHTree.FromPolygons(vs, fs); before = after = 0.0; count = 0
    for o in objs:
        area0 = sum(p.area for p in o.data.polygons); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); mw = o.matrix_world.copy(); r3 = mw.to_3x3(); bad = {i for i, m in enumerate(o.data.materials) if skip(m)}; todo = list(bm.faces); touched = False
        light = lambda co, n, to: _open(tree, mw @ co.lerp(to, min(.2, .006 / max((co - to).length, .01))), n, dist)
        for step in range(passes + 1):
            hit = []
            for f in dict.fromkeys(todo):
                if not f.is_valid or f.material_index in bad: continue
                ar = f.calc_area(); e = min(x.calc_length() for x in f.edges) if len(f.verts) == 4 else 3 * ar / sum(x.calc_length() for x in f.edges)   # rough width, so loops never cross over
                if ar < min_area or e < min_edge: continue
                c = f.calc_center_median(); n = (r3 @ f.normal).normalized(); mid = _open(tree, mw @ c, n, dist)
                if mid < .25: continue
                gap = mid - sum(light(v.co, n, c) for v in f.verts) / len(f.verts)
                if gap < limit: continue
                if step == 0: before += ar * gap
                if step == passes: after += ar * gap; continue
                hit.append((f, e))
            if step == passes: break
            cuts, seen, todo = {}, set(), []; reach = (.045, .11)[min(step, 1)]
            for f, _ in hit:
                n = (r3 @ f.normal).normalized(); c = f.calc_center_median()
                for e in list(f.edges):
                    if e in seen or len(e.link_faces) != 2 or e.link_faces[0].normal.dot(e.link_faces[1].normal) < .998 or e.link_faces[0].material_index != e.link_faces[1].material_index: continue
                    seen.add(e); L = e.calc_length()
                    if L < .16: continue
                    va, vb = e.verts; m = _open(tree, mw @ ((va.co + vb.co) / 2), n, dist); t = min(reach, L * .24); pair = tuple(e.link_faces); new = []; ends = (va.co.copy(), vb.co.copy())
                    if m - light(va.co, n, c) > limit: e, v = edge_split(e, va, t / L); new.append(v); e = next(x for x in v.link_edges if vb in x.verts); L -= t
                    if m - light(vb.co, n, c) > limit: _, v = edge_split(e, vb, t / L); new.append(v)
                    if new:
                        for q in pair: cuts.setdefault(q, []).append((ends, new))
            frame = {}
            for f, e in hit:
                k = cuts.get(f, []); count += 1; touched = True
                if len(k) == 2 and len(k[0][1]) == len(k[1][1]) and min((p - q).length for p in k[0][0] for q in k[1][0]) > 1e-4:   # two opposite edges cut: strips
                    rest = list(k[1][1])
                    for va in k[0][1]:
                        vb = min(rest, key=lambda v: (v.co - va.co).length); rest.remove(vb); g = next((x for x in va.link_faces if vb in x.verts), None)
                        if g and not any(vb in x.verts for x in va.link_edges): h, _ = face_split(g, va, vb); todo += [g, h]
                else: frame.setdefault(round(min(e * .22, reach), 3), []).append(f)
            for t, faces in frame.items():
                box = {f: (f.calc_center_median(), max((v.co - f.calc_center_median()).length for v in f.verts)) for f in faces}; bmesh.ops.inset_individual(bm, faces=faces, thickness=t, depth=0, use_even_offset=all(len(f.verts) == 4 for f in faces), use_interpolate=True); todo += faces
                for f, (c, rad) in box.items():
                    for v in f.verts:
                        if (v.co - c).length > rad: v.co = c + (v.co - c).normalized() * rad * .9
        if touched:
            area1 = sum(f.calc_area() for f in bm.faces)   # splitting must not change the surface
            if abs(area1 - area0) > area0 * .002:
                big = sorted(bm.faces, key=lambda f: -f.calc_area())[:3]; print(f'[kit] refine: {o.name} area {area0:.1f} -> {area1:.1f}, largest', [(round(f.calc_area(), 2), len(f.verts), tuple(round(x, 2) for x in hp.CI @ (mw @ f.calc_center_median()))) for f in big])
            bm.to_mesh(o.data); o.data.update()
        bm.free()
    assert after < before * .5, f'refine made things worse: {before:.1f} -> {after:.1f}'
    print(f'[kit] refine: {count} faces split, falsely dark {before:.1f} -> {after:.1f} m2 (area x error)')

# ── collecting and exporting
class Set:
    def __init__(s): s.big, s.little, s.nodes, s.empties, s.occluders, s.later = [], [], [], [], [], []; s.n = {}
    def add(s, *o): s.big += hp.flat(list(o)); return o[0] if len(o) == 1 else o
    def small(s, *o):
        for q in hp.flat(list(o)): (s.big if q.get('decal') else s.little).append(q)   # lettering has to read from afar
        return o[0] if len(o) == 1 else o
    def node(s, name, objs, pivot, parent=None, moved=False, **extras): o = hp.group(name, objs, pivot=pivot, parent=parent, extras=extras or None); s.nodes.append((o, moved, parent)); return o
    def tag(s, name, at, rot=(0, 0, 0), parent=None, **extras): s.empties.append((name, at, rot, parent, extras)); return at
    def count(s, k): s.n[k] = s.n.get(k, 0) + 1; return s.n[k]
    def light(s, at, color='white', name=None, dir=None, parent=None, **x):
        """LIGHT_ locator. dir: direction it shines (only visible from that side)."""
        rot = (0, 0, 0)
        if dir: d = Vector(dir).normalized(); rot = (math.degrees(math.asin(max(-1, min(1, d.y)))), math.degrees(math.atan2(-d.x, -d.z)), 0); x['facing'] = 1
        s.tag(f"LIGHT_{name or 'l%d' % s.count('light')}", at, rot, parent, color=color, **x)
    def emit(s, kind, at, parent=None, **x): s.tag(f"EMIT_{kind}_{s.count('emit')}", at, (0, 0, 0), parent, **x)
    def cable(s, a, b, r=.02, sag=.3, mat='M_rubber', **x): s.tag(f"CABLE_{s.count('cable')}", a, (0, 0, 0), None, to=[float(v) for v in b], r=r, sag=sag, mat=mat, **x)
    def occlude(s, x0, x1, y0, y1, z0, z1): s.occluders.append((x0, x1, y0, y1, z0, z1))
    def baked(s):
        """Hook: everything is in place and shaded, nothing exported yet."""
    def split(s):
        """[(node name, objects)] of everything that does not move."""
        return [(n, o) for n, o in (('static', s.big), ('NS_detail', s.little)) if o]
    def report(s, top=14):
        by = {}
        for k, objs in (('big', s.big), ('small', s.little)):
            for o in objs: q = (k, o.name.split('.')[0], o.data.materials[0].name[2:] if o.data.materials else '?'); t = sum(len(p.vertices) - 2 for p in o.data.polygons); a = by.get(q, (0, 0)); by[q] = (a[0] + t, a[1] + 1)
        for o, _, _ in s.nodes: q = ('node', o.name.split('_')[0], ''); a = by.get(q, (0, 0)); by[q] = (a[0] + sum(len(p.vertices) - 2 for p in o.data.polygons), a[1] + 1)
        print('[kit] heaviest: ' + '; '.join(f'{" ".join(q)} {t} ({n})' for q, (t, n) in sorted(by.items(), key=lambda x: -x[1][0])[:top]))
    def export(s, path, samples=20, distance=2.2):
        s.report()
        for name, objs in s.split(): s.nodes.append((hp.group(name, objs), False, None))
        shift = [o for o, moved, parent in s.nodes if moved and not parent]
        for i, o in enumerate(shift): o.location.x += 300 + 60 * i
        occ = [hp.group(f'occ{i}', [rbox(*b, bevel=0)]) for i, b in enumerate(s.occluders)]; bpy.context.view_layer.update(); refine([o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in occ], distance, occ); hp.finish(samples=samples, distance=distance)
        for o in occ: bpy.data.objects.remove(o)
        for i, o in enumerate(shift): o.location.x -= 300 + 60 * i
        for o, at, rot in s.later: o.matrix_world = hp.xf(at, rot)
        bpy.context.view_layer.update(); s.baked()
        for name, at, rot, parent, extras in s.empties: hp.empty(name, at, rot, parent, extras or None)
        by = {}
        for o in bpy.context.scene.objects:
            if o.type == 'MESH':
                for p in o.data.polygons: m = o.data.materials[p.material_index].name; by[m] = by.get(m, 0) + len(p.vertices) - 2
        print('[kit]', ', '.join(f'{k[2:]} {v}' for k, v in sorted(by.items(), key=lambda t: -t[1]))); hp.export(os.path.join(os.environ['KIT_OUT'], os.path.basename(path)) if os.environ.get('KIT_OUT') else path)

# ── lamps
def bulkhead_lamp(s, at, normal=(0, 0, 1), color='white', light=0, size=1.1, name=None, **x):
    """Oval caged lamp on a wall or ceiling."""
    n = Vector(normal).normalized(); at = Vector(at); m = hp.look((0, 0, 0), n); T = lambda p: tuple(at + m @ Vector(p)); parts = [hp.cyl(.105, .05, at=(0, .025, 0), mat='M_steel_dark', verts=14, bevel=.01, seg=1), hp.cyl(.075, .07, at=(0, .08, 0), mat=f'M_glow_{color if color in ("red", "amber", "orange", "green", "cyan") else "white"}', verts=12, bevel=.02, seg=1), hp.torus(.088, .008, at=(0, .10, 0), mat='M_steel_dark', seg=14, sides=5), hp.box((.18, .012, .012), at=(0, .125, 0), mat='M_steel_dark', bevel=0), hp.box((.012, .012, .18), at=(0, .125, 0), mat='M_steel_dark', bevel=0)]
    mm = hp.C @ Matrix.Translation(at) @ m @ hp.CI
    for o in parts: o.data.transform(mm)
    s.small(parts); s.light(T((0, .16, 0)), color, name=name, dir=tuple(n), size=size, light=light, **x)
def flood(s, at, to, w=.42, h=.3, color='white', size=2.2, light=0, yoke=True, name=None, **x):
    """Flood light aimed at a point."""
    at, to = Vector(at), Vector(to); d = (to - at).normalized(); pitch, yaw = math.degrees(math.asin(d.y)), math.degrees(math.atan2(-d.x, -d.z)); o = [hp.box((w, h, .12), at=(0, 0, .02), mat='M_paint_dark', bevel=.02, seg=1), hp.box((w * .88, h * .84, .02), at=(0, 0, -.045), mat=f'M_glow_{color}', bevel=0), *[hp.box((w * .9, .012, .07), at=(0, h * (i / 4 - .375), .1), mat='M_paint_dark', bevel=0) for i in range(4)], hp.box((w + .03, .03, .1), at=(0, h / 2 + .012, -.04), mat='M_paint_dark', bevel=.006, seg=1)]
    hp.move(o, rot=(pitch, yaw, 0))
    if yoke: o += hp.move([hp.box((.022, h * .9, .05), at=(sx * (w / 2 + .03), -h * .4, 0), mat='M_steel_dark', bevel=.004, seg=1) for sx in (-1, 1)] + [hp.box((w + .1, .025, .06), at=(0, -h * .85, 0), mat='M_steel_dark', bevel=.004, seg=1)], rot=(0, yaw, 0))
    s.add(hp.move(o, at=tuple(at))); s.light(tuple(at + d * .09), color, name=name, dir=tuple(d), size=size, light=light, **x)
def half_lathe(prof, at, a0, a1, mat, n=7):
    """Part of a revolved profile [(r, y)] between two angles (degrees, 0 faces -Z)."""
    x, y, z = at; m = len(prof); vs = [(x + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), y + h, z - r * math.cos(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1) for r, h in prof]; return mesh(vs, [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n) for j in range(m - 1)], mat)
def beacon(s, at, color='amber', name=None, kind='beacon', parent=None, size=1.8, base=True):
    """Warning beacon standing on `at`. kind 'beacon' really turns: the lit half of the dome sweeps round and carries the glare with it."""
    x, y, z = at; glow, dull = {'amber': ('M_glow_amber', 'M_paint_orange'), 'red': ('M_glow_red', 'M_paint_red')}[color]; prof = [(.07, .055), (.072, .15), (.05, .19), (.002, .2)]
    s.small(hp.cyl(.085, .06, at=(x, y + .03, z), mat='M_paint_dark', verts=12, bevel=.012, seg=1))
    if kind != 'beacon': s.small(hp.lathe(prof, at=at, mat=glow, verts=12)); return s.light((x, y + .13, z), color, name=name, kind=kind, size=size, intensity=1.3, parent=parent)
    g = s.node(f'BEACON_{s.count("beacon")}', [half_lathe(prof, at, -75, 75, glow), half_lathe(prof, at, 75, 285, dull)], (x, y, z), parent=parent); s.light((x, y + .13, z - .09), color, name=name, dir=(0, 0, -1), size=size * 1.15, intensity=1.9, parent=g)
def pole_lamp(s, x, z, y=D, h=3.4, side=1, color='white', light=0):
    """Lamp post on the deck edge with a hooded lamp leaning inboard."""
    s.add(hp.tube([(x, y, z), (x, y + h, z), (x + side * .75, y + h + .28, z)], .035, 'M_paint_dark', 8, fillet=.35), hp.box((.2, .03, .2), at=(x, y + .015, z), mat='M_paint_dark', bevel=.006, seg=1), hp.lathe([(.05, .1), (.07, .06), (.17, -.02), (.18, -.05)], at=(x + side * .8, y + h + .26, z), mat='M_paint_dark', verts=14), hp.cyl(.1, .05, at=(x + side * .8, y + h + .235, z), mat=f'M_glow_{color}', verts=10, bevel=.015, seg=1)); s.light((x + side * .8, y + h + .17, z), color, size=1.7, light=light)

def hanging_lamp(s, at, L=.7, color='white', size=1.6, r=.15):
    """Caged lamp on a cord. Swings with the car."""
    x, y, z = at; n = f'SWING_lamp{s.count("hang")}'; c = 'white' if color == 'white' else color; o = [hp.tube([(x, y, z), (x, y - L, z)], .012, 'M_rubber', 5), hp.cyl(.03, .06, at=(x, y - .02, z), mat='M_steel_dark', verts=8, bevel=0), hp.lathe([(.035, .1), (.05, .05), (r, -.05), (r + .01, -.07), (r - .02, -.07)], at=(x, y - L, z), mat='M_paint_dark', verts=14), hp.sphere(.055, at=(x, y - L - .06, z), mat=f'M_glow_{c}', seg=10, rings=6), *[hp.tube([(x + math.cos(t) * .1, y - L - .06, z + math.sin(t) * .1), (x + math.cos(t) * .07, y - L - .16, z + math.sin(t) * .07), (x, y - L - .19, z)], .006, 'M_steel_dark', 4, caps=False) for t in (0, 1.57, 3.14, 4.71)]]
    g = s.node(n, o, (x, y, z), length=L, gain=1.1, limit=.55); s.light((x, y - L - .1, z), color, parent=g, size=size); return g
def patches(s, rects, n=8, seed=1, y=D):
    """Repair plates welded onto the deck: 8 mm thick, any old steel, never quite square."""
    rr = random.Random(seed)
    for i in range(n):
        a = rr.choice(rects); w, d = rr.uniform(.45, 1.3), rr.uniform(.4, .9); x, z = rr.uniform(a[0] + .7, a[1] - .7), rr.uniform(a[2] + .7, a[3] - .7); yaw = rr.choice([0, 90]) + rr.uniform(-7, 7); m = rr.choice(['M_rust', 'M_steel', 'M_tread', 'M_paint_grey', 'M_rust']); s.small(hp.move([hp.box((w, .012, d), at=(0, .004, 0), mat=m, bevel=.004, seg=1), hp.box((w + .03, .006, d + .03), at=(0, .002, 0), mat='M_steel_dark', bevel=0)], at=(x, y + i * .0003, z), rot=(0, yaw, 0)))

def tarp(s, x0, x1, z0, z1, y, drape, mat='M_canvas', amp=.14, seed=1):
    """Tarpaulin thrown over a container roof from x0, hanging down past x1. The free part flaps in the wind (CLOTH_ node)."""
    rr = random.Random(seed); n, m = max(6, round((z1 - z0) / .3)), 9; vs, fs = [], []; sg = 1 if x1 > x0 else -1
    for j in range(n + 1):
        z = z0 + (z1 - z0) * j / n; f = math.sin(j * 1.9) * .05 + rr.uniform(-.02, .02); cutl = rr.uniform(.9, 1.04)
        for i in range(m + 1):
            t = i / m
            if t < .34: u = t / .34; vs.append((x0 + (x1 - x0) * u, y + .03 + abs(f) * .5 * math.sin(u * 3), z))
            else: k = (t - .34) / .66; vs.append((x1 + sg * (.018 + (f + .07) * .3 * min(1, k * 1.6)), y + .02 - drape * k * cutl, z + math.sin(k * 3 + j) * .03))
    for j in range(n):
        for i in range(m): a = j * (m + 1) + i; q = (a, a + m + 1, a + m + 2, a + 1); fs.append(q if sg > 0 else q[::-1])
    o = mesh(vs, fs, mat, sharp=80); s.node(f'CLOTH_{s.count("cloth")}', [o], (0, 0, 0), top=y - .05, len=drape, amp=amp)
    s.small([hp.tube([(x1 + sg * .06, y - drape * .75, z), (x1 + sg * .045, y + .02, z), (x1 - sg * .4, y + .075, z), (x0 - sg * .0, y + .06, z)], .011, 'M_paint_orange', 5) for z in (z0 + (z1 - z0) * k for k in (.12, .5, .88))])

# ── deck furniture
def railing(a, b, h=1.05, post=1.6, r=.024, mat='M_paint_yellow', toe=True, feet=True, mid=True, sides=6):
    """Handrail from a to b (points on the floor)."""
    a, b = Vector(a), Vector(b); L = (b - a).length; n = max(1, round(L / post)); up = Vector((0, 1, 0)); d = (b - a) / L; o = [hp.tube([a + up * (h - r), b + up * (h - r)], r, mat, sides + 2)]
    if mid: o.append(hp.tube([a + up * h * .54, b + up * h * .54], r * .8, mat, sides))
    for i in range(n + 1):
        p = a.lerp(b, i / n) + d * (.03 if i == 0 else -.03 if i == n else 0); o.append(hp.tube([p, p + up * (h - r)], r * .95, mat, sides, caps=False))
        if feet: o.append(hp.box((.11, .014, .11), at=tuple(p + up * .007), mat=mat, bevel=.004, seg=1))
    if toe: o += hp.between(a + up * .07, b + up * .07, lambda l: hp.box((.1, l, .01) if abs(d.x) > .5 else (.01, l, .1), mat=mat, bevel=0))
    return o
def ladder(a, b, w=.46, step=.3, normal=(0, 0, 1), standoff=.16, mat='M_paint_yellow', cage=False):
    """Fixed ladder from a up to b, standing off a wall whose outward normal is given."""
    a, b, n = Vector(a), Vector(b), Vector(normal).normalized(); s = Vector((0, 1, 0)).cross(n).normalized() * (w / 2); H = (b - a).length; k = int(H / step); o = [hp.tube([a + q, b + q], .02, mat, 6) for q in (-s, s)] + [hp.tube([a.lerp(b, (i + .5) / k) - s, a.lerp(b, (i + .5) / k) + s], .014, mat, 5, caps=False) for i in range(k)]
    for t in (.06, .5, .94): p = a.lerp(b, t); o += [hp.tube([p + q, p + q - n * standoff], .014, mat, 5, caps=False) for q in (-s, s)]
    if cage:
        u = s.normalized(); arc = [u * math.cos(t) * .36 + n * (math.sin(t) * .62 + .02) for t in (math.pi * i / 8 for i in range(9))]; m = max(1, round(H / .9)); lv = [a.lerp(b, i / m) for i in range(m + 1)]; o += [hp.tube([p + q for q in arc], .012, mat, 5) for p in lv if p.y - a.y > 2.1]; lo = a + Vector((0, 2.2, 0)); o += [hp.tube([lo + arc[i], b + arc[i]], .01, mat, 4) for i in (2, 4, 6)]
    return o
def hatch(x, z, y=D, w=.9, d=.9, mat='M_paint_grey', yaw=0):
    """Flush deck hatch with hinges, dogs and a recessed handle. Rises 2 cm."""
    o = [hp.box((w, .02, d), at=(0, .008, 0), mat=mat, bevel=.008, seg=1), hp.box((w * .3, .012, .035), at=(0, .024, d * .3), mat='M_steel_dark', bevel=.004, seg=1)] + [hp.cyl(.02, .12, at=(sx * w * .3, .02, -d / 2), axis='x', mat='M_steel_dark', verts=8, bevel=0) for sx in (-1, 1)] + bolts([(sx * (w / 2 - .06), .018, sz * (d / 2 - .06)) for sx in (-1, 1) for sz in (-1, 0, 1)], r=.016, h=.008); return hp.move(o, at=(x, y, z), rot=(0, yaw, 0))
def bars(rows, y0, y1, mat='M_steel_dark'):
    """Batch of thin boxes [(x0,x1,z0,z1)] between two heights, without bottoms."""
    vs, fs, w = [], [], []
    for r in rows:
        a0, a1, c0, c1, b0, b1 = r if len(r) == 6 else (*r, y0, y1); k = len(vs); vs += [(a0, b0, c0), (a1, b0, c0), (a1, b0, c1), (a0, b0, c1), (a0, b1, c0), (a1, b1, c0), (a1, b1, c1), (a0, b1, c1)]; fs += [(k + 4, k + 7, k + 6, k + 5), (k, k + 4, k + 5, k + 1), (k + 2, k + 6, k + 7, k + 3), (k, k + 3, k + 7, k + 4), (k + 1, k + 5, k + 6, k + 2)]; w += [.5, 0, 0, 0, 0]
    return mesh(vs, fs, mat, w)
def grate(x0, x1, z0, z1, y=D, bar=.085, mat='M_steel_dark', frame=True, along='x', depth=.05, t=.008):
    """Open bar grating: real gaps, so whatever is below shows through."""
    L = (z1 - z0) if along == 'x' else (x1 - x0); W = (x1 - x0) if along == 'x' else (z1 - z0); n, m = max(1, round(L / bar)), max(1, round(W / .4)); rows = []
    for i in range(1, n): q = L * i / n; rows.append((x0, x1, z0 + q - t / 2, z0 + q + t / 2) if along == 'x' else (x0 + q - t / 2, x0 + q + t / 2, z0, z1))
    for i in range(1, m): q = W * i / m; rows.append(((x0 + q - .005, x0 + q + .005, z0, z1) if along == 'x' else (x0, x1, z0 + q - .005, z0 + q + .005)) + (y - depth * .6, y - .008))
    o = [bars(rows, y - depth, y - .004, mat)]; f = .05
    if frame: o += [rbox(x0 - f, x1 + f, y - depth - .02, y + .004, z0 - f, z0, 'M_steel', .005), rbox(x0 - f, x1 + f, y - depth - .02, y + .004, z1, z1 + f, 'M_steel', .005), rbox(x0 - f, x0, y - depth - .02, y + .004, z0, z1, 'M_steel', .005), rbox(x1, x1 + f, y - depth - .02, y + .004, z0, z1, 'M_steel', .005)]
    return o
def drain(x, z, y=D, w=.5, d=.5):
    """Small grate over a dark sump."""
    return [*grate(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + .006, .05), rbox(x - w / 2, x + w / 2, y - .02, y - .012, z - d / 2, z + d / 2, 'M_dark', 0)]
def junction_box(at, normal=(0, 0, 1), w=.4, h=.55, d=.18, mat='M_paint_grey', label=None, conduit=0):
    """Electrical cabinet on a wall. conduit: metres of conduit dropping from it."""
    n = Vector(normal).normalized(); yaw = math.degrees(math.atan2(n.x, n.z)); o = [hp.box((w, h, d), at=(0, 0, d / 2), mat=mat, bevel=.014, seg=1), hp.box((w * .86, h * .88, .02), at=(0, 0, d + .006), mat=mat, bevel=.008, seg=1), hp.box((.03, .09, .03), at=(w * .34, 0, d + .025), mat='M_steel_dark', bevel=.006, seg=1), *[hp.cyl(.012, .07, at=(-w * .43, y, d + .01), mat='M_steel_dark', verts=6, bevel=0) for y in (-h * .3, h * .3)]]
    if label: o.append(hp.decal(label, (-.02, h * .16, d + .017), (0, 0, 1), height=min(.16, w * .42)))
    if conduit: o += [hp.tube([(x, -h / 2, d * .5), (x, -h / 2 - conduit, d * .5)], .016, 'M_galv', 6) for x in (-w * .25, 0, w * .25)]
    return hp.move(o, at=at, rot=(0, yaw, 0))
def cable_tray(a, b, w=.3, cables=5, normal=(0, 1, 0), mat='M_galv'):
    """Ladder tray with a bundle of cables in it."""
    a, b, up = Vector(a), Vector(b), Vector(normal).normalized(); d = (b - a).normalized(); L = (b - a).length; s = d.cross(up).normalized(); o = []
    for q in (-1, 1): o.append(sweep([a + s * q * w / 2, b + s * q * w / 2], [(-.006, .05), (.006, .05), (.006, -.05), (-.006, -.05)], mat, closed_prof=True, up=tuple(up)))
    n = max(2, round(L / .5)); o += [hp.tube([a + d * L * (i + .5) / n - s * w / 2 - up * .03, a + d * L * (i + .5) / n + s * w / 2 - up * .03], .012, mat, 4, caps=False) for i in range(n)]
    for i in range(cables): r = R.uniform(.012, .026); x = (i + .5) / cables - .5; o.append(hp.tube([a + d * t * L + s * (x * w * .85 + R.uniform(-.012, .012)) + up * (r - .02 + R.uniform(0, .02)) for t in (k / 5 for k in range(6))], r, R.choice(['M_rubber', 'M_rubber', 'M_rubber', 'M_paint_orange', 'M_paint_blue']), 6, caps=False))
    return o

# ── containers
def corr(L, pitch=.278, depth=.036):
    """Corrugation: [(along, inward depth)] centred on 0."""
    n = max(1, round(L / pitch)); p = L / n; out = []
    for i in range(n): x = -L / 2 + i * p; out += [(x, 0), (x + p * .26, 0), (x + p * .5, depth), (x + p * .76, depth)]
    return out + [(L / 2, 0)]
def corr_wall(prof, bands, place, mat, wear=.12):
    """Corrugated sheet. bands: heights; place(along, depth, y) -> point; `along` runs left to right seen from outside."""
    n = len(prof); vs = [place(a, d, y) for y in bands for a, d in prof]; fs, w = [], []
    for j in range(len(bands) - 1):
        for i in range(n - 1): fs.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)); w.append(wear if prof[i][1] == 0 and prof[i + 1][1] == 0 else 0)
    return mesh(vs, fs, mat, w, sharp=20)
def container(at, mat='M_box_oxide', door=1, yaw=0, name='meridian', tag=1, L=6.06, W=2.44, H=2.6, logo=True, roof=True, number=None):
    """20 ft box. at = centre of the floor. door: +1 at the +Z end, -1 at the -Z end. Returns (big, small)."""
    big, sm = [], []; w, l = W / 2, L / 2; cs = corr(L - .30); bands = [.17, .42, 1.3, 2.2, H - .11]
    big.append(corr_wall(cs, bands, lambda a, d, y: (w - .012 - d, y, -a), mat)); big.append(corr_wall(cs, bands, lambda a, d, y: (-w + .012 + d, y, a), mat))
    e = corr(W - .27, .25); big.append(corr_wall(e, bands, lambda a, d, y: (a * -door, y, -door * (l - .02 - d)), mat))
    if roof: rc = corr(L - .3, .42, .02); rb = [-w + .07, -w * .33, w * .33, w - .07]; big.append(mesh([(x, H - .014 - d, z) for x in rb for z, d in rc], [(j * len(rc) + i, j * len(rc) + i + 1, (j + 1) * len(rc) + i + 1, (j + 1) * len(rc) + i) for j in range(3) for i in range(len(rc) - 1)], mat, sharp=8))
    else: big.append(rbox(-w + .06, w - .06, H - .03, H - .02, -l + .06, l - .06, mat, 0))
    big.append(rbox(-w + .05, w - .05, .12, .16, -l + .06, l - .06, 'M_steel_dark', 0))
    B = lambda *a: big.append(rbox(*a, mat, .012))
    for sx in (-1, 1):
        x0, x1 = sorted((sx * w, sx * (w - .15))); B(*sorted((sx * w, sx * (w - .07))), H - .12, H - .004, -l + .15, l - .15); B(*sorted((sx * (w - .004), sx * (w - .06))), .03, .18, -l + .15, l - .15)
        for sz in (-1, 1): z0, z1 = sorted((sz * l, sz * (l - .16))); B(x0, x1, .1, H - .1, z0, z1)
    for sz in (-1, 1): z0, z1 = sorted((sz * (l - .005), sz * (l - .13))); B(-w + .14, w - .14, H - .14, H - .004, z0, z1); B(-w + .14, w - .14, .02, .17, z0, z1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y in (.059, H - .059):
                big.append(hp.box((.178, .118, .162), at=(sx * (w - .089), y, sz * (l - .081)), mat='M_steel_dark', bevel=.014, seg=1)); sm.append(hp.cyl(.034, .004, at=(sx * w, y, sz * (l - .081)), axis='x', mat='M_dark', verts=8, bevel=0)); sm.append(hp.cyl(.034, .004, at=(sx * (w - .089), y, sz * l), axis='z', mat='M_dark', verts=8, bevel=0))
        for z in (-1.02, 1.02): sm.append(hp.box((.006, .1, .34), at=(sx * (w - .001), .1, z), mat='M_dark', bevel=0))
    # Doors.
    zf = door * (l - .055); F = lambda d: zf + door * d
    for sx in (-1, 1):
        big.append(hp.box((1.05, H - .36, .045), at=(sx * .53, H / 2 + .02, F(-.03)), mat=mat, bevel=.01, seg=1)); big += [hp.box((.93, .5, .022), at=(sx * .53, y, F(-.002)), mat=mat, bevel=.016, seg=1) for y in (.55, 1.3, 2.05)]
        for x in (.26, .8):
            sm.append(hp.tube([(sx * x, .13, F(.035)), (sx * x, H - .1, F(.035))], .017, 'M_steel', 8)); sm += [hp.box((.09, .07, .05), at=(sx * x, y, F(.03)), mat='M_steel_dark', bevel=.01, seg=1) for y in (.15, H - .13, .72, 1.75)]
        sm.append(hp.box((.5, .035, .018), at=(sx * .56, 1.16 + sx * .04, F(.06)), rot=(0, 0, sx * 4), mat='M_steel', bevel=.005, seg=1)); sm += [hp.box((.1, .14, .05), at=(sx * 1.1, y, F(.012)), mat='M_steel_dark', bevel=.012, seg=1) for y in (.4, 1.0, 1.65, 2.25)]
    sm.append(hp.box((.022, H - .36, .02), at=(0, H / 2 + .02, F(.0)), mat='M_rubber', bevel=0))
    dn = (0, 0, door); X = lambda x: x * door
    sm += [hp.decal('barcode', (X(.98), 2.28, F(.012)), dn, height=.1), hp.decal(f'serial_{tag}', (X(.53), 2.2, F(.012)), dn, height=.075), hp.decal('lbl_plain', (X(-.95), 1.5, F(.012)), dn, height=.17), hp.decal('max_load', (X(.53), 1.95, F(.012)), dn, height=.07), hp.decal('leak_rust_1', (X(-.55), 1.5, F(.013)), dn, height=1.1, width=.5), hp.decal('leak_rust_2', (X(.8), .8, F(.013)), dn, height=.9, width=.4)]
    for sx in (-1, 1):
        pt = lambda z0, z1, y: [(sx * (w - .012 - d), y, -sx * a) for a, d in cs if z0 <= a <= z1]
        if logo and name == 'haulage': big.append(rbox(*sorted((sx * (w - .012), sx * (w - .03))), 1.42, 1.86, -1.95, 1.95, 'M_box_white', .006)); sm.append(hp.decal('meridian_dark', (sx * (w - .012), 1.64, 0), (sx, 0, 0), height=.32)); sm.append(hp.decal('leak_rust_1', (sx * (w - .012), 1.64, .9), (sx, 0, 0), height=.4, width=.5, offset=.005))
        elif logo: sm.append(decal_path(name, pt(-1.75, 1.75, 1.62), 3.5 * hp.DECALS['rects'][name][3] / hp.DECALS['rects'][name][2] * (1.35 if name == 'haulage' else 1), flat=True))
        sm.append(decal_path(f'serial_{tag}', pt(1.35, 2.55, 2.2), .15, flat=True)); sm.append(decal_path('leak_rust_1', pt(-2.6, -1.9, 1.75), 1.4)); sm.append(decal_path('leak_salt_1', pt(.4, 1.3, 1.55), 1.8)); sm.append(decal_path('leak_rust_2', pt(2.0, 2.7, 1.2), 1.1))
        if number: sm.append(decal_path(number, pt(-2.8, -1.9, .85), .55, flat=True))
    return hp.move(big, at=at, rot=(0, yaw, 0)), hp.move(sm, at=at, rot=(0, yaw, 0))
def twistlocks(at, L=6.06, W=2.44):
    x, y, z = at; return [hp.box((.2, .05, .2), at=(x + sx * (W / 2 - .09), y + .02, z + sz * (L / 2 - .08)), mat='M_steel_dark', bevel=.01, seg=1) for sx in (-1, 1) for sz in (-1, 1)]
def lashing(a, b, mat='M_steel'):
    """Lashing rod with a turnbuckle."""
    a, b = Vector(a), Vector(b); return [hp.tube([a, b], .012, mat, 6), *rod(tuple(a.lerp(b, .12)), tuple(a.lerp(b, .3)), .026, 'M_paint_yellow', 6, .004)]

# ── crates, cover
def crate(at, size=(1.3, 1.3, 1.3), style='steel', mat='M_paint_orange', yaw=0, label=None):
    """Transport crate filling its box. at = centre of the floor. Returns (big, small)."""
    w, h, d = size; big, sm = [], []; X, Z = w / 2, d / 2
    if style == 'steel':
        t = .085; big.append(hp.box((w - .06, h - .05, d - .06), at=(0, h / 2, 0), mat=mat, bevel=0, grid=.24))
        P = lambda *a, m='M_paint_dark': big.append(rbox(*a, m, .009))
        for sx in (-1, 1):
            for sz in (-1, 1): P(*sorted((sx * X, sx * (X - t))), .02, h, *sorted((sz * Z, sz * (Z - t))))
        for y0, y1 in ((.05, .05 + t), (h - t - .002, h - .002)):
            for sz in (-1, 1): P(-X + t, X - t, y0, y1, *sorted((sz * (Z - .003), sz * (Z - t))))
            for sx in (-1, 1): P(*sorted((sx * (X - .003), sx * (X - t))), y0, y1, -Z + t, Z - t)
        iw, ih, L = w - 2 * t, h - 2 * t - .05, 0
        for yw, W2, D2 in ((0, iw, Z), (180, iw, Z), (90, d - 2 * t, X), (270, d - 2 * t, X)):
            a = math.degrees(math.atan2(ih, W2)); g = [hp.box((math.hypot(W2, ih) * .97, .06, .02), at=(0, h / 2 + .02, D2 - .022), rot=(0, 0, a if yw % 180 == 0 else -a), mat=mat, bevel=.005, seg=1)]; big += hp.move(g, rot=(0, yw, 0))
        big += [hp.box((w - 2 * t - .01, .02, .1), at=(0, h - .02, z), mat=mat, bevel=.005, seg=1) for z in (-d * .22, d * .22)]
        big += [rbox(-X + .12, X - .12, 0, .06, z - .06, z + .06, 'M_steel_dark', .006) for z in (-Z + .16, Z - .16)]
        sm += bolts([(sx * (X - t / 2), h, sz * (Z - t / 2)) for sx in (-1, 1) for sz in (-1, 1)], r=.018)
    else:
        lid = h * .3; big += [hp.box((w - .015, h - lid - .045, d - .015), at=(0, (h - lid - .045) / 2 + .035, 0), mat=mat, bevel=.035, seg=2, grid=.5), hp.box((w, lid, d), at=(0, h - lid / 2, 0), mat=mat, bevel=.035, seg=2, grid=.5), hp.box((w - .07, .05, d - .07), at=(0, h - lid - .01, 0), mat='M_rubber', bevel=0)]
        for sz in (-1, 1):
            for x in (-w * .3, 0, w * .3): big.append(hp.box((.1, h - lid - .14, .022), at=(x, (h - lid) / 2, sz * (Z - .002)), mat=mat, bevel=.01, seg=1))
            for x in (-w * .3, w * .3): sm += [hp.box((.09, .15, .03), at=(x, h - lid - .01, sz * (Z + .008)), mat='M_steel', bevel=.008, seg=1)]
        for sx in (-1, 1): sm += [hp.tube([(sx * (X - .01), h * .5, -.16), (sx * (X + .03), h * .5, -.13), (sx * (X + .03), h * .5, .13), (sx * (X - .01), h * .5, .16)], .013, 'M_steel_dark', 6)]; big += [hp.box((.022, h - lid - .14, .1), at=(sx * (X - .002), (h - lid) / 2, z), mat=mat, bevel=.01, seg=1) for z in (-d * .3, d * .3)]
        big += [hp.box((.12, .045, .12), at=(sx * (X - .08), .02, sz * (Z - .08)), mat='M_rubber', bevel=.01, seg=1) for sx in (-1, 1) for sz in (-1, 1)]; big += [hp.box((w * .8, .012, .06), at=(0, h - .001, z), mat=mat, bevel=.005, seg=1) for z in (-d * .25, 0, d * .25)]
    lb = label or R.choice(['lbl_plain', 'serial_1', 'barcode', 'lift_point', 'lbl_robot']); f = (Z - .028 if style == 'steel' else Z - .006); y = h * (.62 if style == 'steel' else .8); hh = .2 if lb.startswith('lbl') else .1
    for sg in (-1, 1): sm.append(hp.decal(lb, (sg * w * .12, y, sg * f), (0, 0, sg), height=min(hh, h * .2), offset=.006))
    if style != 'steel': sm.append(hp.decal('hazard_short', (0, h * .12, Z - .006), (0, 0, 1), height=h * .09, width=w * .7, offset=.006))
    return hp.move(big, at=at, rot=(0, yaw, 0)), hp.move(sm, at=at, rot=(0, yaw, 0))
def cover(at, w=2.8, h=1.15, d=.7, mat='M_box_white', low='M_paint_grey', cap='M_paint_yellow', num=None, yaw=0):
    """Armoured barrier along X. at = centre of the floor. Returns (big, small)."""
    big, sm = [], []; X, Z = w / 2, d / 2; n = max(2, round(w / 1.0)); pw = (w - .16) / n
    big.append(rbox(-X + .05, X - .05, .06, h - .06, -Z + .05, Z - .05, 'M_paint_dark', 0, grid=.5))
    for sz in (-1, 1):
        for i in range(n): x = -X + .08 + pw * (i + .5); big.append(hp.box((pw - .025, h * .58, .05), at=(x, h * .62, sz * (Z - .026)), mat=mat, bevel=.014, seg=2, grid=.45)); big.append(hp.box((pw - .025, h * .24, .042), at=(x, h * .19, sz * (Z - .023)), mat=low, bevel=.012, seg=1)); sm += bolts([(x + a * (pw / 2 - .07), h * .62 + b * (h * .29 - .07), sz * Z) for a in (-1, 1) for b in (-1, 1)], (0, 0, sz), .022, .014)
    big.append(rbox(-X + .015, X - .015, h - .085, h, -Z + .01, Z - .01, cap, .02, seg=2, grid=.5)); big += [rbox(*sorted((sx * X, sx * (X - .09))), 0, h - .03, -Z + .005, Z - .005, 'M_paint_dark', .014) for sx in (-1, 1)]
    big += [hp.box((.34, .05, d + .0), at=(sx * (X - .32), .025, 0), mat='M_steel_dark', bevel=.01, seg=1) for sx in (-1, 1)]
    for sx in (-1, 1): sm += [hp.tube([(sx * (X - .3), h - .06, sz * (Z - .04)), (sx * (X - .3), h - .2, sz * (Z + .02)), (sx * (X - .52), h - .2, sz * (Z + .02)), (sx * (X - .52), h - .06, sz * (Z - .04))], .012, 'M_steel', 6, fillet=.04) for sz in (-1, 1)]
    for sz in (-1, 1): sm += stripes((-sz * (X - .1), h - .042, sz * (Z - .01)), (sz * (X - .1), h - .042, sz * (Z - .01)), .062, (0, 0, sz), 'hazard_thin', offset=.003)
    if num: big += [hp.box((.62, .4, .012), at=(-w * .24, h * .62, sz * (Z + .001)), mat='M_paint_orange', bevel=.004, seg=1) for sz in (1,)]; sm.append(hp.decal(num, (-w * .24, h * .62, Z + .007), (0, 0, 1), height=.3, offset=.003))
    sm.append(hp.decal('scorch', (w * .2, h * .55, Z), (0, 0, 1), height=.5, offset=.0035)); sm.append(hp.decal('leak_rust_1', (w * .3, h * .45, -Z), (0, 0, -1), height=.6, offset=.003))
    return hp.move(big, at=at, rot=(0, yaw, 0)), hp.move(sm, at=at, rot=(0, yaw, 0))

# ── stairs and catwalks
def stairs(x, w, run, rail=(True, True), mat='M_paint_grey', railmat='M_paint_yellow', rise=.17):
    """Stairs along Z. run = [za, ya, zb, yb]. Returns (big, small)."""
    za, ya, zb, yb = run
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = max(3, round((yb - ya) / rise)); dy, dz = (yb - ya) / n, (zb - za) / n; s = 1 if dz > 0 else -1; big, sm = [], []; u = Vector((0, yb - ya, zb - za)).normalized(); up = Vector((0, abs(u.z), -u.y * s)); 
    for i in range(n): y = ya + (i + .5) * dy; z = za + (i + .5) * dz; big.append(hp.box((w - .06, .035, abs(dz) + .05), at=(x, y - .0175, z), mat='M_walkway', bevel=.006, seg=1)); sm.append(hp.box((w - .07, .037, .035), at=(x, y - .0172, z - s * (abs(dz) / 2 + .01)), mat=railmat, bevel=.005, seg=1))
    for sx in (-1, 1): a = Vector((x + sx * (w / 2 - .02), ya - .06, za)) - u * .1; b = Vector((x + sx * (w / 2 - .02), yb - .06, zb)) + u * .02; big.append(sweep([a, b], [(-.02, .13), (.02, .13), (.02, -.17), (-.02, -.17)], mat, closed_prof=True, caps=True))
    for sx, on in zip((-1, 1), rail):
        if not on: continue
        q = x + sx * (w / 2 - .02); top = Vector((0, 1.0, 0)); a, b = Vector((q, ya, za + dz * .5)), Vector((q, yb, zb - dz * .2)); big.append(hp.tube([a + top, b + top], .024, railmat, 8)); big.append(hp.tube([a + top * .54, b + top * .54], .019, railmat, 6)); k = max(2, round((b - a).length / 1.6)); big += [hp.tube([a.lerp(b, i / k), a.lerp(b, i / k) + top], .022, railmat, 6, caps=False) for i in range(k + 1)]
    return big, sm
def catwalk(x0, x1, z0, z1, y, t=.2, mat='M_paint_grey', posts=()):
    """Grated walkway with channel edges and joists. Top at y."""
    o = [plate(x0 + .04, x1 - .04, y - .004, z0 + .04, z1 - .04, .7, 'M_walkway', .006, .03, 0), rbox(x0 + .045, x1 - .045, y - .05, y - .028, z0 + .045, z1 - .045, 'M_walkway', 0, grid=1)]; E = lambda *a: o.append(rbox(*a, mat, .01)); E(x0, x0 + .05, y - t, y + .006, z0, z1); E(x1 - .05, x1, y - t, y + .006, z0, z1); E(x0 + .05, x1 - .05, y - t, y + .006, z0, z0 + .05); E(x0 + .05, x1 - .05, y - t, y + .006, z1 - .05, z1)
    along = (z1 - z0) >= (x1 - x0); L = z1 - z0 if along else x1 - x0; n = max(1, round(L / 1.1)); o += [rbox(x0 + .05, x1 - .05, y - .14, y - .035, z0 + L * i / n - .03, z0 + L * i / n + .03, mat, 0) if along else rbox(x0 + L * i / n - .03, x0 + L * i / n + .03, y - .14, y - .035, z0 + .05, z1 - .05, mat, 0) for i in range(1, n)]; return o

# ── pipes
def flange(at, dir, r, mat='M_steel', bolt=True):
    d = Vector(dir).normalized(); at = Vector(at); R2 = r * 1.5 + .03; o = [*rod(tuple(at - d * .034), tuple(at - d * .004), R2, mat, 14, .005 if bolt else 0), *rod(tuple(at + d * .004), tuple(at + d * .034), R2, mat, 14, .005 if bolt else 0)]; return o, (bolt_ring(at + d * .034, r + (R2 - r) * .55, 6, .014, .016, d) + bolt_ring(at - d * .034, r + (R2 - r) * .55, 6, .014, .016, -d) if bolt and r > .07 else [])
def pipe(s, pts, r, mat='M_galv', bend=1.6, fl=None, every=0, verts=None, bolt=False, ends=True):
    """Pipe run with flanges. fl: extra flange positions as (segment, t). every: spacing of joints on long straights."""
    P = [Vector(p) for p in pts]; s.add(hp.tube(P, r, mat, verts or max(8, min(20, int(8 + r * 40))), fillet=r * bend * 2 if len(P) > 2 else 0)); spots = []
    for i, (a, b) in enumerate(zip(P, P[1:])):
        L = (b - a).length; d = (b - a).normalized()
        if ends and i == 0: spots.append((a + d * .05, d))
        if ends and i == len(P) - 2: spots.append((b - d * .05, d))
        if every and L > every * 1.2: k = int(L / every); spots += [(a + d * L * (j + 1) / (k + 1), d) for j in range(k)]
    for i, t in fl or []: a, b = P[i], P[i + 1]; spots.append((a.lerp(b, t), (b - a).normalized()))
    for p, d in spots: big, sm = flange(p, d, r, 'M_steel' if mat != 'M_steel' else 'M_steel_dark', bolt); s.add(big); s.small(sm)
def valve(s, at, axis, r, up=(0, 1, 0), wheel='M_paint_red', stem=.32):
    """Gate valve on a pipe running along axis, with its handwheel out along up."""
    a, d, u = Vector(at), Vector(axis).normalized(), Vector(up).normalized(); s.add(rod(tuple(a - d * r * 1.7), tuple(a + d * r * 1.7), r * 1.35, 'M_paint_dark', 14, .02), rod(tuple(a), tuple(a + u * (r * 1.4 + stem * .5)), r * .75, 'M_paint_dark', 12, .02), rod(tuple(a + u * r), tuple(a + u * (r * 1.4 + stem)), .016, 'M_steel_clean', 6, 0)); big = flange(a - d * r * 1.8, d, r, 'M_steel', False)[0] + flange(a + d * r * 1.8, d, r, 'M_steel', False)[0]; s.add(big)
    c = a + u * (r * 1.4 + stem); W = max(.11, r * 1.5); m = hp.look((0, 0, 0), u); T = lambda p: tuple(c + m @ Vector(p)); ring = [T((W * math.cos(t), 0, W * math.sin(t))) for t in (2 * math.pi * i / 14 for i in range(14))]; s.add(hp.tube(ring, .015, wheel, 6, closed=True), *[hp.tube([T((0, 0, 0)), T((W * math.cos(t), 0, W * math.sin(t)))], .011, wheel, 5, caps=False) for t in (0, 2.09, 4.19)])
def gauge(s, at, normal=(0, 0, 1), r=.075):
    n = Vector(normal).normalized(); a = Vector(at); s.small(rod(tuple(a), tuple(a + n * .05), r, 'M_brass', 14, .008), rod(tuple(a + n * .05), tuple(a + n * .053), r * .84, 'M_box_white', 14, 0)); m = hp.look((0, 0, 0), n); q = a + n * .055; t = R.uniform(-.9, 2.2); s.small(hp.strut(tuple(q), tuple(q + m @ Vector((math.cos(t) * r * .7, 0, math.sin(t) * r * .7))), .007, .002, 'M_paint_red', 0))
def pipe_support(x, z, y0, y1, w=.5, mat='M_paint_grey'):
    """Goal-post support for overhead pipes."""
    return [rbox(x - .05, x + .05, y0, y1, z - .05, z + .05, mat, .008), hp.box((w, .08, .1), at=(x, y1, z), mat=mat, bevel=.008, seg=1), hp.box((.22, .02, .22), at=(x, y0 + .01, z), mat=mat, bevel=.004, seg=1)]

# ── tanks and machines
def ring_pts(cx, cz, r, y, a0, a1, n): return [(cx + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), y, cz + r * math.cos(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def tank(s, x, z, r, h, y=D, mat='M_box_white', band='M_paint_teal', label='brine', faces=(0,), straps=3, ladder_at=None, number=None, manhole=None, dome=.34):
    """Vertical storage tank. Angles in degrees: 0 faces +Z, 90 faces +X."""
    lv = [0, .16, .5, 1.1]; k = max(2, round((h - dome - 1.1) / 1.25)); lv += [1.1 + (h - dome - 1.1) * i / k for i in range(1, k + 1)]; prof = [(r, q) for q in lv] + [(r * math.cos(t), h - dome + dome * math.sin(t)) for t in (math.radians(a) for a in (12, 28, 48, 68, 84))] + [(0, h)]
    s.add(hp.lathe(prof, at=(x, y, z), mat=mat, verts=48, edge_angle=30)); s.add(hp.lathe([(r + .02, h * .60), (r + .02, h * .60 + .5)], at=(x, y, z), mat=band, verts=48)) if band else None
    s.add(hp.lathe([(r + .01, 0), (r + .09, .0), (r + .09, .05), (r + .03, .06), (r + .03, .2), (r + .005, .21)], at=(x, y, z), mat='M_paint_dark', verts=48)); s.small(bolt_ring((x, y + .05, z), r + .06, 24, .022, .02))
    for i in range(straps): q = y + .75 + (h - dome - 1.2) * i / max(1, straps - 1); s.add(hp.lathe([(r + .004, -.05), (r + .034, -.045), (r + .034, .045), (r + .004, .05)], at=(x, q, z), mat='M_steel', verts=48)); s.small([hp.move([hp.box((.1, .14, .1), at=(0, 0, r + .06), mat='M_steel_dark', bevel=.01, seg=1), hp.cyl(.02, .24, at=(0, 0, r + .07), axis='x', mat='M_steel_dark', verts=6, bevel=0)], at=(x, q, z), rot=(0, a, 0)) for a in (35, 155, 275)])
    for f in faces:
        n = 14; aw = math.degrees(min(3.2, r * 1.5) / r); H = min(3.2, r * 1.5) * hp.DECALS['rects'][label][3] / hp.DECALS['rects'][label][2]; s.small(decal_path(label, ring_pts(x, z, r, y + 2.45, f - aw / 2, f + aw / 2, n), H)); s.small(decal_path('meridian', ring_pts(x, z, r + .02, y + h * .6 + .25, f - aw * .42, f + aw * .42, n), .3))
        if number: s.small(decal_path(number, ring_pts(x, z, r, y + 1.5, f - 18, f + 18, 8), r * .62 * .56))
    for i in range(9): a = R.uniform(0, 360); w2 = R.uniform(9, 20); hh = R.uniform(1.4, 2.8); s.small(decal_path(R.choice(['leak_salt_1', 'leak_salt_2', 'leak_rust_1', 'leak_rust_2', 'leak_salt_1']), ring_pts(x, z, r, y + R.choice([h - dome - hh / 2, .75 + (h - dome - 1.2) * .5 - hh / 2]), a, a + w2, 4), hh, offset=.004))
    if manhole is not None: s.add(hp.move([hp.cyl(.36, .16, at=(0, 0, r + .03), axis='z', mat=mat, verts=20, bevel=.01, seg=1), hp.cyl(.43, .05, at=(0, 0, r + .12), axis='z', mat='M_steel', verts=20, bevel=.01, seg=1), hp.tube([(-.12, .0, r + .16), (-.12, 0, r + .2), (.12, 0, r + .2), (.12, 0, r + .16)], .012, 'M_steel_dark', 6)], at=(x, y + 1.05, z), rot=(0, manhole, 0))); s.small(hp.move(bolt_ring((0, 0, r + .145), .385, 12, .018, .016, (0, 0, 1)), at=(x, y + 1.05, z), rot=(0, manhole, 0)))
    if ladder_at is not None: a = math.radians(ladder_at); n = Vector((math.sin(a), 0, math.cos(a))); p = Vector((x, y, z)) + n * (r + .17); s.add(ladder(p + Vector((0, .3, 0)), p + Vector((0, h + .5, 0)), normal=n, standoff=.18, cage=True))
def level_gauge(s, x, z, r, a, y0, y1):
    n = Vector((math.sin(math.radians(a)), 0, math.cos(math.radians(a)))); p = Vector((x, 0, z)) + n * (r + .12); U = Vector((0, 1, 0)); s.small(hp.tube([p + U * y0, p + U * y1], .022, 'M_glass', 8), *[rod(tuple(Vector((x, 0, z)) + n * r + U * q), tuple(p + U * q), .02, 'M_brass', 8, 0) for q in (y0, y1)], *[rod(tuple(p + U * (q - .05)), tuple(p + U * (q + .05)), .034, 'M_brass', 8, .004) for q in (y0, y1)], hp.tube([p + U * y0 + n * .001, p + U * (y0 + (y1 - y0) * .55)], .0225, 'M_paint_teal', 8))
def louvre(at, w, h, normal=(0, 0, 1), n=7, mat='M_steel_dark', frame='M_paint_grey', depth=.03):
    """Louvred vent on a wall; the frame stands proud by depth."""
    nn = Vector(normal).normalized(); yaw = math.degrees(math.atan2(nn.x, nn.z)); o = [hp.box((w, h, .006), at=(0, 0, .004), mat='M_dark', bevel=0)] + [hp.box((w - .03, h / n * .95, .006), at=(0, -h / 2 + h * (i + .5) / n, depth * .55), rot=(-40, 0, 0), mat=mat, bevel=0) for i in range(n)]; f = .035
    o += [hp.box((w + 2 * f, f, depth), at=(0, sy * (h / 2 + f / 2), depth / 2), mat=frame, bevel=.006, seg=1) for sy in (-1, 1)] + [hp.box((f, h, depth), at=(sx * (w / 2 + f / 2), 0, depth / 2), mat=frame, bevel=.006, seg=1) for sx in (-1, 1)]; return hp.move(o, at=at, rot=(0, yaw, 0))
def housing(s, x0, x1, y0, y1, z0, z1, mat='M_paint_teal', trim='M_paint_dark', sides='nsew', vents='', labels=True, top='M_tread'):
    """Machine enclosure that fills its box: skid, corner posts, inset panels, lids. sides: which walls get panels (n=-Z, s=+Z, e=+X, w=-X). vents: walls with louvres."""
    w, h, d = x1 - x0, y1 - y0, z1 - z0; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; i = .025; s.add(rbox(x0 + i, x1 - i, y0 + .1, y1 - .04, z0 + i, z1 - i, mat, 0, grid=.3)); t = .07
    s.add(*[rbox(*sorted((cx + sx * w / 2, cx + sx * (w / 2 - t))), y0 + .1, y1 - .03, *sorted((cz + sz * d / 2, cz + sz * (d / 2 - t))), trim, .01) for sx in (-1, 1) for sz in (-1, 1)])
    s.add(rbox(x0, x1, y0 + .02, y0 + .13, z0, z0 + .12, trim, .01), rbox(x0, x1, y0 + .02, y0 + .13, z1 - .12, z1, trim, .01), rbox(x0, x0 + .1, y0 + .02, y0 + .13, z0 + .12, z1 - .12, trim, .01), rbox(x1 - .1, x1, y0 + .02, y0 + .13, z0 + .12, z1 - .12, trim, .01)); s.add(rbox(x0 - .0, x1, y1 - .06, y1 - .012, z0, z1, trim, .012), plate(x0 + .03, x1 - .03, y1, z0 + .03, z1 - .03, .6, top, .008, .02, 0))
    for k, (n, W, c) in dict(s=((0, 0, 1), w, (cx, z1)), n=((0, 0, -1), w, (cx, z0)), e=((1, 0, 0), d, (x1, cz)), w=((-1, 0, 0), d, (x0, cz))).items():
        if k not in sides: continue
        nv = Vector(n); r = Vector((n[2], 0, -n[0])); m = max(1, round((W - 2 * t) / .85)); pw = (W - 2 * t - .04) / m; ph = h - .26
        for j in range(m):
            q = -(W - 2 * t - .04) / 2 + pw * (j + .5); c3 = Vector((c[0], y0 + .15 + ph / 2, c[1])) + r * q - nv * i
            if k in vents and (j % 2 == 0 or m < 3): s.add(louvre(tuple(c3 + Vector((0, ph * .12, 0))), pw - .16, ph * .56, n, max(4, int(ph * 7)), frame=trim, depth=.028)); continue
            yaw = math.degrees(math.atan2(n[0], n[2])); s.add(hp.move([hp.box((pw - .05, ph - .06, .024), at=(0, 0, .012), mat=mat, bevel=.01, seg=1)], at=tuple(c3), rot=(0, yaw, 0))); s.small(hp.move([hp.box((.025, .1, .02), at=(pw * .36, 0, .03), mat='M_steel_dark', bevel=.005, seg=1), *[hp.cyl(.011, .08, at=(-pw * .46, yy, .022), mat='M_steel_dark', verts=6, bevel=0) for yy in (-ph * .32, ph * .32)]], at=tuple(c3), rot=(0, yaw, 0)))
            if labels and R.random() < .55: s.small(hp.move([hp.decal(R.choice(['lbl_pinch', 'lbl_plain', 'lbl_voltage', 'lbl_hot', 'service']), (0, ph * .2, .025), (0, 0, 1), height=.13)], at=tuple(c3), rot=(0, yaw, 0)))
            if R.random() < .5: s.small(hp.move([hp.decal(R.choice(['leak_rust_1', 'leak_oil_1', 'leak_rust_2', 'leak_salt_2']), (R.uniform(-.2, .2) * pw, -ph * .1, .0245), (0, 0, 1), height=ph * .7, width=pw * .4)], at=tuple(c3), rot=(0, yaw, 0)))
def salt_heap(x, y, z, rx, rz, h, n=13, rough=.3, mat='M_salt'):
    """Drift of salt lying on a surface. The rim dives under the surface so the outline comes out ragged."""
    vs, fs = [(x, y + h, z)], []; rings = ((.35, .82), (.65, .42), (.88, .1), (1.08, -.12)); ph, q = R.uniform(0, 6), R.uniform(0, 6)
    for k, hh in rings:
        for i in range(n): a = 2 * math.pi * i / n; w = 1 + rough * (.5 * math.sin(a * 2 + ph) + .35 * math.sin(a * 5 + q)) * k + R.uniform(-rough, rough) * .28; vs.append((x + math.cos(a) * rx * k * w, y + h * (hh + R.uniform(-rough, rough) * .25 * (1 if hh > 0 else .3)), z + math.sin(a) * rz * k * w))
    m = len(rings)
    for i in range(n): j = (i + 1) % n; fs.append((0, 1 + j, 1 + i)); fs += [(1 + k * n + i, 1 + k * n + j, 1 + (k + 1) * n + j, 1 + (k + 1) * n + i) for k in range(m - 1)]
    return mesh(vs, fs, mat, sharp=80)

# ── crawler units
def belt(circles, sag=(), step=9):
    """Closed belt line round circles [(z, y, r)], listed anticlockwise in the (z right, y up) plane: along the bottom towards +Z, back over the top towards -Z.
    sag: (index of the circle a top run starts from, supports [z...], dip) lets that run hang between carrier rollers. Returns [(y, z), ...]."""
    out = []; n = len(circles); tan = []
    for i in range(n):
        z1, y1, r1 = circles[i]; z2, y2, r2 = circles[(i + 1) % n]; d = Vector((z2 - z1, y2 - y1)); L = d.length; d /= L; k = (r1 - r2) / L; nn = d * k + Vector((d.y, -d.x)) * math.sqrt(max(0, 1 - k * k)); tan.append(nn)
    for i in range(n):
        z, y, r = circles[i]; a, b = tan[i - 1], tan[i]; a0 = math.atan2(a.y, a.x); a1 = math.atan2(b.y, b.x)
        while a1 < a0 - 1e-6: a1 += 2 * math.pi
        m = max(1, int(math.degrees(a1 - a0) / step)); out += [(y + r * math.sin(a0 + (a1 - a0) * j / m), z + r * math.cos(a0 + (a1 - a0) * j / m)) for j in range(m + 1)]
        for idx, sup, dip in sag:
            if idx != i: continue
            y0, z0 = out[-1]; j2 = circles[(i + 1) % n]; e = (j2[1] + j2[2] * tan[i].y, j2[0] + j2[2] * tan[i].x); stops = [z0, *sup, e[1]]
            for s0, s1 in zip(stops, stops[1:]):
                for t in (.25, .5, .75, 1):
                    zz = s0 + (s1 - s0) * t
                    if (s0, t) != (stops[-2], 1): yy = y0 + (e[0] - y0) * (zz - z0) / (e[1] - z0) - dip * 4 * t * (1 - t); out.append((yy, zz))
    return out
def wheel(r, w, spokes=6, hub=.3, teeth=0, rim=.16, mat='M_steel_dark', hubmat='M_paint_yellow', verts=32, sides=(-1, 1)):
    """Wheel about the X axis at the origin: rim, dished web, ribs, hub. teeth > 0 makes a sprocket."""
    o = []
    if teeth:
        n = teeth * 4; pts = []
        for i in range(n): a = 2 * math.pi * i / n; k = i % 4; rr = r + (.075 if k in (1, 2) else -.07); pts.append((rr * math.cos(a), rr * math.sin(a)))
        o += [hp.prism(pts, .16, at=(sx * w * .34, 0, 0), plane='zy', mat=mat, bevel=0) for sx in (-1, 1)]; o.append(hp.cyl(r - .12, w * .9, axis='x', mat=mat, verts=verts, bevel=.02, seg=1))
    else: o += [hp.lathe([(r - rim, -w / 2), (r - .02, -w / 2), (r, -w / 2 + .02), (r, -w * .16), (r - .05, -w * .14), (r - .05, w * .14), (r, w * .16), (r, w / 2 - .02), (r - .02, w / 2), (r - rim, w / 2)], axis='x', mat=mat, verts=verts)]
    for sx in sides:
        x = sx * w * (.45 if teeth else .3); web = mat if not teeth else 'M_paint_dark'; o.append(hp.cyl(r - rim * .6, .04, at=(x * .9, 0, 0), axis='x', mat=web, verts=verts, bevel=0)); o.append(hp.lathe([(hub * 1.7, 0), (hub * 1.65, .06), (hub, .1), (hub * .92, .2), (0, .22)], at=(x, 0, 0), axis='x', rot=(0, 0, 0) if sx > 0 else (0, 180, 0), mat=hubmat, verts=18)); o += bolt_ring((x + sx * .075, 0, 0), hub * 1.32, 10, .035, .04, (sx, 0, 0))
        for i in range(spokes): m0, m1 = hub * 1.6, r - rim * .7; g = hp.box((.07, m1 - m0, .14), at=(x + sx * .015, (m0 + m1) / 2, 0), mat=web, bevel=.012, seg=1); hp.move([g], rot=(360 * i / spokes, 0, 0)); o.append(g)
    return o
def roller(r, w, mat='M_steel_dark', verts=14):
    return [hp.lathe([(0, -w / 2 - .06), (r * .42, -w / 2 - .06), (r * .42, -w / 2), (r, -w / 2 + .01), (r, -w * .2), (r - .1, -w * .18), (r - .1, w * .18), (r, w * .2), (r, w / 2 - .01), (r * .42, w / 2), (r * .42, w / 2 + .06), (0, w / 2 + .06)], axis='x', mat=mat, verts=verts), hp.box((w + .02, r * 1.1, .06), mat=mat, bevel=0)]
def link(W, pitch, mat='M_track'):
    """One crawler shoe: +Y is the ground side, -Z is the direction of travel."""
    p = pitch; o = [hp.box((W, .07, p * .93), at=(0, .06, 0), mat=mat, bevel=.014, seg=1), hp.box((W * .96, .1, .055), at=(0, .13, -p * .27), mat=mat, bevel=.014, seg=1, taper=(1, .6)), hp.box((W * .96, .07, .05), at=(0, .115, p * .2), mat=mat, bevel=0, taper=(1, .6))]
    return o + [hp.box((.11, .13, p * 1.02), at=(sx * W * .2, 0, 0), mat=mat, bevel=0) for sx in (-1, 1)] + [hp.box((.09, .16, p * .3), at=(sx * W * .07, -.1, 0), mat=mat, bevel=0, taper=(.8, .6)) for sx in (-1, 1)] + [hp.cyl(.036, W * .52, at=(0, 0, -p / 2), axis='x', mat='M_steel', verts=6, bevel=0)]
def track_unit(s, name, x, z, side=1, L=9.2, H=3.75, W=1.9, hull=None, links=None, yoke=True, pitch=.5, rollers=6, make_link=False):
    """Crawler unit centred at (x, z) on the ground. side: +1 when the outside of the vehicle is at +X. hull: |x| of the hull side the yoke grows from.
    Makes WHEEL_ nodes, frame, suspension and the TRACK_ locator. make_link: also export the LINK mesh (once per file)."""
    R1 = H * .378; yb = H * .573; ez = L / 2 - R1 - .24; rr = H * .133; yr = rr + .22; off = .07; bz = ez * .83; k = H / 3.75
    rz = [-bz + 2 * bz * i / (rollers - 1) for i in range(rollers)]; loop = belt([(-bz, yr, rr + off), (bz, yr, rr + off), (ez, yb, R1 + off), (-ez, yb, R1 + off)], sag=[(2, [ez * .36, -ez * .36], .05 * L / 9)]); per = sum(math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(loop, loop[1:] + loop[:1])); n = links or round(per / pitch)
    s.tag(f'TRACK_{name}', (x, 0, z), loop=[round(v, 4) for p in loop for v in p], links=n, link='LINK')
    if make_link: s.node('LINK', link(W, per / n), (0, 0, 0), moved=True)
    P = lambda o, y=0, dz=0: hp.move(o, at=(x, y, z + dz)); ww = W * .62
    s.node(f'WHEEL_{name}_sprocket', P(wheel(R1, ww, 6, R1 * .2, teeth=round(2 * math.pi * R1 / (per / n)), sides=(side,)), yb, ez), (x, yb, z + ez), radius=R1 + off); s.node(f'WHEEL_{name}_idler', P(wheel(R1 - .03, ww, 8, R1 * .16, sides=(side,)), yb, -ez), (x, yb, z - ez), radius=R1 + off)
    for i, q in enumerate(rz): s.node(f'WHEEL_{name}_r{i}', P(roller(rr, ww, verts=14), yr, q), (x, yr, z + q), radius=rr + off)
    cr = H * .055; cy = yb + R1 - cr - .02
    for i, q in enumerate((ez * .36, -ez * .36)): s.node(f'WHEEL_{name}_c{i}', P(roller(cr, ww * .8, verts=10), cy, q), (x, cy, z + q), radius=cr + off)
    # Track frame: two side plates with pockets, a box between them, roller caps, tensioner.
    fy0, fy1 = yr + rr * .25, yb + R1 * .42; fz = ez - R1 * .28; fo = [(-fz, yb - .25 * k), (-bz - .1, fy0), (bz + .1, fy0), (fz, yb - .25 * k), (fz, yb + .25 * k), (bz * .62, fy1), (-bz * .62, fy1), (-fz, yb + .25 * k)]
    for sx in (-1, 1):
        fx = x + sx * ww * .5 + sx * .1; s.add(hp.prism(fo, .09, at=(fx, 0, z), plane='zy', mat='M_paint_grey', bevel=.015, seg=1)); s.add([hp.prism([(-fz * .24, fy0 + .28 * k), (fz * .24, fy0 + .28 * k), (fz * .19, fy1 - .2 * k), (-fz * .19, fy1 - .2 * k)], .03, at=(fx + sx * .05, 0, z + c * fz * .58), plane='zy', mat='M_paint_dark', bevel=.01, seg=1) for c in (-1, 0, 1)])
        if sx == side: s.add([hp.cyl(.15 * k, .12, at=(fx + sx * .08, yr, z + q), axis='x', mat='M_paint_dark', verts=10, bevel=.02, seg=1) for q in rz], [hp.cyl(.09 * k, .1, at=(fx + sx * .07, cy, z + q), axis='x', mat='M_paint_dark', verts=8, bevel=0) for q in (ez * .36, -ez * .36)])
        s.add( [rbox(*sorted((fx + sx * .03, fx + sx * .12)), fy1 - .1, cy, z + q - .08, z + q + .08, 'M_paint_grey', .01) for q in (ez * .36, -ez * .36)])
    s.add(rbox(x - ww * .3, x + ww * .3, fy0 + .15, fy1 - .12, z - bz * .75, z + bz * .75, 'M_paint_dark', 0)); xo = x + side * (ww / 2 + .16)
    # Final drive on the sprocket, tension cylinder on the idler.
    s.add(hp.lathe([(R1 * .34, 0), (R1 * .34, .1), (R1 * .26, .13), (R1 * .24, .26), (R1 * .12, .3), (0, .3)], at=(x + side * ww * .47, yb, z + ez), axis='x', rot=(0, 0 if side > 0 else 180, 0), mat='M_paint_yellow', verts=22)); s.small(bolt_ring((x + side * (ww * .47 + .13), yb, z + ez), R1 * .3, 12, .035, .035, (side, 0, 0))); s.add(piston((xo, yb, z - fz * .35), (xo, yb, z - ez + R1 * .2), .085 * k))
    if not yoke: return per / n
    # Suspension yoke: forged arm over the belt, down to a trunnion on the outside of the frame.
    h0 = hull if hull is not None else abs(x) - W / 2 - .3; x0, x1 = h0 - .05, abs(x) + W / 2 + .16; top = H + .52 * k; arm = 1.05 * k; yo = [(x0, top + arm * 1.25), (x1 - .2 * k, top + arm), (x1 + .34 * k, top + arm * .55), (x1 + .34 * k, yb - .5 * k), (x1 + .04, yb - .5 * k), (x1 + .02, top + .1), (x1 - .22 * k, top - .08), (x0, top - .12)]
    s.add(hp.prism([(side * a, b) for a, b in yo], 1.15 * k, at=(0, 0, z), plane='xy', mat='M_box_white', bevel=.035, seg=2)); s.add([hp.prism([(side * a, b) for a, b in ((x0, top + arm * 1.05), (x1 - .25 * k, top + arm * .82), (x1 + .16 * k, top + arm * .45), (x1 + .16 * k, yb), (x1 + .1, yb), (x1 + .06, top + .2), (x1 - .3 * k, top + .08), (x0, top + .02))], .05, at=(0, 0, z + sz * .59 * k), plane='xy', mat='M_paint_grey', bevel=.012, seg=1) for sz in (-1, 1)])
    hx = side * (x1 + .3 * k); s.add(hp.cyl(.5 * k, .22, at=(hx + side * .05, yb, z), axis='x', mat='M_paint_dark', verts=28, bevel=.03, seg=2), hp.cyl(.3 * k, .34, at=(hx + side * .06, yb, z), axis='x', mat='M_steel', verts=20, bevel=.03, seg=1), hp.cyl(.24 * k, abs(x1 - abs(x)) + .3, at=((x + side * x1) / 2 + side * .1, yb, z), axis='x', mat='M_steel_dark', verts=16, bevel=0)); s.small(bolt_ring((hx + side * .16, yb, z), .4 * k, 12, .035, .035, (side, 0, 0)))
    for sz in (-1, 1):   # equaliser cylinders and their brackets, outside the belt
        q = side * (x1 + .12); a, b = (q, top + arm * .45, z + sz * .72 * k), (q, yb - .05, z + sz * fz * .74); s.add(piston(a, b, .135 * k)); s.add(hp.box((.3, .34 * k, .3), at=(q, top + arm * .45, z + sz * .62 * k), mat='M_paint_grey', bevel=.02, seg=1)); s.add(hp.box((abs(x1 - abs(x) - ww / 2) + .2, .24 * k, .3), at=((xo + q) / 2, yb - .05, z + sz * fz * .74), mat='M_paint_grey', bevel=.02, seg=1)); s.add(hp.tube([(q, top + arm * .3, z + sz * .5 * k), (q + side * .14, top - .1, z + sz * .95 * k), (q + side * .1, yb + 1.1 * k, z + sz * fz * .5)], .022, 'M_rubber', 6, fillet=.2))
    s.small(hp.decal('lbl_pinch', (side * (x1 + .34 * k), yb + .95 * k, z), (side, 0, 0), height=.32)); s.small(stripes((side * (x1 + .345 * k), yb + 1.35 * k, z + side * .5 * k), (side * (x1 + .345 * k), yb + 1.35 * k, z - side * .5 * k), .2, (side, 0, 0), 'hazard_short'))
    return per / n

# ── decks
def deck(s, x0, x1, z0, z1, y=D, colw=2.4, row=2.9, grid=.75, mats=(('M_tread', 6), ('M_paint_grey', 2.4), ('M_steel', 1)), slab=.6, seed=1, skip=(), edge=True):
    """Plated deck: staggered worn plates over a dark slab, with fascia beams on open sides. skip: rects (x0,x1,z0,z1) without plates."""
    rr = random.Random(seed); names = [m for m, w in mats for _ in range(int(w * 10))]; n = max(1, round((x1 - x0) / colw)); w = (x1 - x0) / n; g = .009
    for i in range(n):
        a, b = x0 + w * i, x0 + w * (i + 1); z = z0; first = rr.uniform(.45, 1) * row
        while z < z1 - .01:
            q = min(z1, z + (first if z == z0 else row * rr.choice([1, 1, .5, 1.25]))); q = z1 if z1 - q < .6 else q
            if not any(a >= k[0] - .01 and b <= k[1] + .01 and z >= k[2] - .01 and q <= k[3] + .01 for k in skip): s.add(plate(a + g, b - g, y, z + g, q - g, grid, rr.choice(names), .01, .04))
            z = q
    s.add(rbox(x0 + .02, x1 - .02, y - slab + .02, y - .035, z0 + .02, z1 - .02, 'M_paint_dark', 0, grid=1.5))
def fascia(s, x, z0, z1, side, y=D, h=.6, mat='M_paint_grey', stripe=None):
    """Channel along a deck side. x is the outer face."""
    X = x - side * .06; s.add(rbox(*sorted((X, x)), y - h, y - .012, z0, z1, mat, .014, grid=1.6), rbox(*sorted((x + side * .045, x - side * .05)), y - h, y - h + .07, z0, z1, mat, .012), rbox(*sorted((x + side * .045, x - side * .05)), y - .09, y - .014, z0, z1, mat, .012)); n = max(1, round((z1 - z0) / 1.9)); s.add([rbox(*sorted((x + side * .04, x)), y - h + .07, y - .09, q - .02, q + .02, mat, 0) for q in (z0 + (z1 - z0) * (i + .5) / n for i in range(n))])
    if stripe: s.small(stripes((x + side * .002, y - h / 2, z1 if side > 0 else z0), (x + side * .002, y - h / 2, z0 if side > 0 else z1), .3, (side, 0, 0), stripe))
def end_edge(s, z, x0, x1, side, y=D, h=.6):
    """Nosing at the end of a car where you jump: yellow angle, hazard band on the deck, fascia below. side: +1 at the +Z end."""
    q = lambda d: z - side * d; s.add(rbox(x0, x1, y - .07, y + .006, *sorted((q(0), q(.09))), 'M_paint_yellow', .012), rbox(x0, x1, y - h, y - .06, *sorted((q(.0), q(.08))), 'M_paint_grey', .014, grid=1.5)); a, b = ((x0 + .05, y + .004, q(.3)), (x1 - .05, y + .004, q(.3))); s.small(stripes(a if side > 0 else b, b if side > 0 else a, .34, (0, 1, 0), 'hazard')); s.small(stripes((side * (x0 + .1), y - .32, q(0)), (side * (x1 - .1), y - .32, q(0)), .22, (0, 0, side), 'hazard'))
def paint_line(a, b, w=.09, mat='M_paint_yellow', y=.0035):
    """Painted line on the deck: a thin worn film."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); r = d.cross(Vector((0, 1, 0))) * w / 2; up = Vector((0, y, 0)); n = max(1, round((b - a).length / 1.2)); vs = [p for i in range(n + 1) for p in (tuple(a.lerp(b, i / n) - r + up), tuple(a.lerp(b, i / n) + r + up))]; return mesh(vs, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], mat, [.1] * n)
def rails(s, car, skip=(), **k):
    """Handrails for every rail collider of a car."""
    for c in cols(car, 'rail'):
        if c['name'] in skip: continue
        x0, x1, y0, y1, z0, z1 = ext(c)
        if z1 - z0 > x1 - x0: s.add(railing(((x0 + x1) / 2, y0, z1), ((x0 + x1) / 2, y0, z0), y1 - y0, **k))
        else: s.add(railing((x0, y0, (z0 + z1) / 2), (x1, y0, (z0 + z1) / 2), y1 - y0, **k))
def deck_wear(s, rects, y=D, n=20, seed=3, kinds=(('oil_1', 1.1), ('oil_2', .8), ('scorch', 1.0), ('oil_2', 1.7))):
    """Scatter oil, soot and salt over deck areas."""
    rr = random.Random(seed)
    for i in range(n): r = rr.choice(rects); k, sz = rr.choice(kinds); z = sz * rr.uniform(.6, 1.3); s.small(stain(k, (rr.uniform(r[0] + z / 2, r[1] - z / 2), y + .002 + i * .0002, rr.uniform(r[2] + z / 2, r[3] - z / 2)), (0, 1, 0), z, rr.uniform(0, 360)))
def coil(at, r=.28, n=4, t=.022, mat='M_rubber'):
    """Coil of rope or hose lying on the deck."""
    x, y, z = at; return [hp.torus(r + R.uniform(-.03, .03), t, at=(x + R.uniform(-.02, .02), y + t + i * t * 1.7, z + R.uniform(-.02, .02)), mat=mat, seg=18, sides=6) for i in range(n)]
def chain(a, b, r=.012, link=.09, mat='M_steel_dark'):
    """Chain hanging straight between two points."""
    a, b = Vector(a), Vector(b); d = b - a; n = max(1, round(d.length / (link * .72))); u = d.normalized(); s1 = u.orthogonal().normalized(); s2 = u.cross(s1); o = []
    for i in range(n): c = a + d * (i + .5) / n; q = s1 if i % 2 else s2; o.append(hp.tube([c + u * link * .42 + q * link * .0, c + u * link * .25 + q * link * .28, c - u * link * .25 + q * link * .28, c - u * link * .42, c - u * link * .25 - q * link * .28, c + u * link * .25 - q * link * .28], r, mat, 4, closed=True))
    return o
def lattice(s, x0, x1, z0, z1, y0, y1, bay=1.1, leg=.09, mat='M_paint_yellow', brace=.03):
    """Square lattice mast filling its box."""
    s.add(*[rbox(*sorted((x, x + sx * leg)), y0, y1, *sorted((z, z + sz * leg)), mat, .008) for x, sx in ((x0, 1), (x1, -1)) for z, sz in ((z0, 1), (z1, -1))]); n = max(1, round((y1 - y0) / bay)); h = (y1 - y0) / n
    for i in range(n + 1):
        y = y0 + h * i; y = min(max(y, y0 + .03), y1 - .03); s.add([rbox(x0 + leg, x1 - leg, y - .025, y + .025, z, z + .035, mat, 0) for z in (z0, z1 - .035)], [rbox(x, x + .035, y - .025, y + .025, z0 + leg, z1 - leg, mat, 0) for x in (x0, x1 - .035)])
        if i < n:
            for f, z in ((1, z0 + .02), (-1, z1 - .02)): s.add(hp.tube([(x0 + leg / 2, y, z), (x1 - leg / 2, y + h, z)][::f], brace * .6, mat, 5, caps=False))
            for f, x in ((1, x0 + .02), (-1, x1 - .02)): s.add(hp.tube([(x, y, z0 + leg / 2), (x, y + h, z1 - leg / 2)][::f], brace * .6, mat, 5, caps=False))
def torn_edge(xa, xb, z, dirz, y=D, n=9, reach=(.18, .5), drop=(.15, .6), mat='M_tread', seed=5, up=0):
    """Jagged deck plate curling away from an edge at z, towards dirz (+1/-1). up > 0 makes some petals curl upwards."""
    rr = random.Random(seed); xs = [xa] + sorted(rr.uniform(xa, xb) for _ in range(n - 1)) + [xb]; o = []
    for a, b in zip(xs, xs[1:]):
        if b - a < .08: continue
        L = rr.uniform(*reach); dn = rr.uniform(*drop) * (-1 if rr.random() < up else 1); sk = rr.uniform(-.3, .3) * (b - a); k = 5; vs = []
        for i in range(k + 1):
            t = i / k; zz = z + dirz * L * math.sin(t * 1.35) / math.sin(1.35); yy = y - .006 - dn * t ** 1.8; w = 1 - .62 * t ** 1.4 * rr.uniform(.6, 1.2); m = (a + b) / 2 + sk * t; hw = (b - a) / 2 * w; vs += [(m - hw, yy, zz), (m + hw, yy, zz), (m - hw, yy - .022, zz), (m + hw, yy - .022, zz)]
        fs, w2 = [], []
        for i in range(k): p = i * 4; f = 1 if dirz < 0 else -1; q = [(p, p + 1, p + 5, p + 4), (p + 2, p + 6, p + 7, p + 3), (p, p + 4, p + 6, p + 2), (p + 1, p + 3, p + 7, p + 5)]; fs += [x[::f] for x in q]; w2 += [.35 + .5 * i / k, .3, 1, 1]
        p = k * 4; fs.append((p, p + 1, p + 3, p + 2) if dirz < 0 else (p, p + 2, p + 3, p + 1)); w2.append(1); o.append(mesh(vs, fs, mat, w2, sharp=50))
    return o

# ── bulkheads, doors, cabins
def bulkhead(s, x0, x1, y0, y1, z0, z1, mat='M_paint_grey', trim='M_paint_dark', bay=1.35, foot=True, top=True):
    """Armoured wall across the car: inset plating between ribs that sit flush with the collider faces."""
    s.add(rbox(x0, x1, y0, y1, z0 + .045, z1 - .045, mat, 0, grid=.45)); n = max(1, round((x1 - x0) / bay)); w = (x1 - x0) / n
    for sz, z in ((1, z1), (-1, z0)):
        F = lambda d: tuple(sorted((z, z - sz * d))); s.add([rbox(max(x0, x0 + w * i - .06), min(x1, x0 + w * i + .06), y0, y1 - .02, *F(.08), trim, .012) for i in range(n + 1)])
        if foot: s.add(rbox(x0, x1, y0, y0 + .22, *F(.07), trim, .014))
        s.add(rbox(x0, x1, y1 - .2, y1, *F(.07), trim, .014)) if top else None; m = y0 + (y1 - y0) * .5; s.add([rbox(x0 + w * i + .1, x0 + w * (i + 1) - .1, a, b, *sorted((z - sz * .045, z - sz * .012)), mat, .014) for i in range(n) for a, b in ((y0 + .32, m - .05), (m + .05, y1 - .3))] if y1 - y0 > 1.6 else []); s.small([rivets((x0 + .08, y1 - .1, z), (x1 - .08, y1 - .1, z), .22, (0, 0, sz), .016, trim), rivets((x0 + .08, y0 + .11, z), (x1 - .08, y0 + .11, z), .22, (0, 0, sz), .016, trim)])
    s.add(rbox(x0, x1, y1 - .02, y1 + .004, z0, z1, trim, .012)) if top else None
def door_frame(s, hw, y0, y1, yt, z0, z1, mat='M_paint_yellow', post=.16):
    """Guides and header for a guillotine door of half width hw, opening y0..y1, guides up to yt."""
    for sx in (-1, 1):
        for z, d in ((z1, 1), (z0, -1)): s.add(rbox(*sorted((sx * hw, sx * (hw + post))), y0, yt, *sorted((z, z + d * .1)), mat, .016)); s.small(stripes((d * -sx * 0 + sx * (hw + post / 2), y0 + .05, z + d * .1), (sx * (hw + post / 2), y1 + .1, z + d * .1), post * .8, (0, 0, d), 'hazard_short'))
        s.add(rbox(*sorted((sx * (hw + .02), sx * (hw + post))), y1, yt, z0 + .02, z1 - .02, 'M_paint_dark', .01))
    s.add(rbox(-hw - post - .1, hw + post + .1, yt, yt + .28, z0 - .06, z1 + .06, mat, .025, seg=2)); s.add(hp.cyl(.17, 1.0, at=(0, yt + .44, (z0 + z1) / 2), axis='x', mat='M_paint_dark', verts=16, bevel=.03, seg=1), hp.cyl(.1, 2 * hw, at=(0, yt + .44, (z0 + z1) / 2), axis='x', mat='M_steel_dark', verts=12, bevel=0), *[rbox(sx * hw * .92 - .07, sx * hw * .92 + .07, yt + .26, yt + .62, z0 + .05, z1 - .05, mat, .02) for sx in (-1, 1)])
def door_panel(w, h, d, mat='M_paint_red', ribs=5, at=(0, 0, 0)):
    """Heavy sliding panel centred on `at`. One plate per bay, so no vertex of the open areas sits under a rib."""
    cx, cy, cz = at; t = .12; y = [cy - h / 2 + .06 + (h - .12) * i / ribs for i in range(ribs + 1)]; o = [rbox(cx - w / 2 + .02, cx + w / 2 - .02, cy - h / 2 + .02, cy + h / 2 - .02, cz - d / 2 + .06, cz + d / 2 - .06, 'M_paint_dark', 0)]
    for sz in (-1, 1):
        F = lambda a, b=0: tuple(sorted((cz + sz * (d / 2 - b), cz + sz * (d / 2 - a)))); face = cz + sz * (d / 2 - .038)
        o += [rbox(cx - w / 2 + t, cx + w / 2 - t, a - .055, a + .055, *F(.062), 'M_paint_dark', .012) for a in y] + [rbox(*sorted((cx + sx * w / 2, cx + sx * (w / 2 - t))), cy - h / 2, cy + h / 2, *F(.065), 'M_paint_dark', .012) for sx in (-1, 1)]
        o += [rbox(cx - w / 2 + t + .004, cx + w / 2 - t - .004, a + .059, b - .059, *F(.062, .038), mat, .006) for a, b in zip(y, y[1:])]
        lo, hi = y[0] + .055, y[1] - .055; k = min(.3, hi - lo - .05); o += stripes((cx - sz * (w / 2 - t - .02), (lo + hi) / 2, face), (cx + sz * (w / 2 - t - .02), (lo + hi) / 2, face), k, (0, 0, sz), 'hazard'); o.append(hp.decal('keep_clear', (cx, (y[ribs // 2] + y[ribs // 2 + 1]) / 2, face), (0, 0, sz), height=.26, offset=.006))
    return o + [rbox(cx - w / 2 + .03, cx + w / 2 - .03, cy - h / 2 - .02, cy - h / 2 + .03, cz - d / 2 + .05, cz + d / 2 - .05, 'M_rubber', .01)]
def cabin(s, x0, x1, y0, y1, z0, z1, mat='M_paint_white', door='s', win='sew', roof=True):
    """Crew cabin filling its box: ribbed walls, glazing, a door, roof gear. Walls named n=-Z s=+Z e=+X w=-X."""
    s.add(rbox(x0 + .03, x1 - .03, y0 + .1, y1 - .06, z0 + .03, z1 - .03, mat, 0, grid=.6), rbox(x0, x1, y0, y0 + .18, z0, z1, 'M_paint_dark', .02), rbox(x0 - .03, x1 + .03, y1 - .14, y1, z0 - .03, z1 + .03, mat, .03, seg=2, grid=1)); t = .09
    s.add([rbox(*sorted((x, x + sx * t)), y0 + .15, y1 - .1, *sorted((z, z + sz * t)), mat, .015) for x, sx in ((x0, 1), (x1, -1)) for z, sz in ((z0, 1), (z1, -1))]); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    for k, (n, W, c) in dict(s=((0, 0, 1), x1 - x0, (cx, z1)), n=((0, 0, -1), x1 - x0, (cx, z0)), e=((1, 0, 0), z1 - z0, (x1, cz)), w=((-1, 0, 0), z1 - z0, (x0, cz))).items():
        yaw = math.degrees(math.atan2(n[0], n[2])); o, sm = [], []; H = y1 - y0
        if k in win:
            ww = W - 1.7 if k == door else W - .7; ox = -.55 if k == door else 0; o += [hp.box((ww, .82, .02), at=(ox, H * .62, -.012), mat='M_glass', bevel=0)] + [hp.box((ww + .12, .07, .05), at=(ox, H * .62 + sy * .44, 0), mat='M_paint_dark', bevel=.01, seg=1) for sy in (-1, 1)] + [hp.box((.06, .9, .05), at=(ox + ww * (i / 3 - .5), H * .62, 0), mat='M_paint_dark', bevel=.01, seg=1) for i in range(4)] + [hp.box((ww + .2, .03, .2), at=(ox, H * .62 + .52, .08), rot=(12, 0, 0), mat=mat, bevel=.008, seg=1)]
        else: o += [hp.box((.07, H - .4, .03), at=(W * (i / 4 - .5), H / 2, 0), mat=mat, bevel=.008, seg=1) for i in range(1, 4)]
        if k == door: dx = W / 2 - .72; o += [hp.box((.98, 2.12, .035), at=(dx, 1.2, .0), mat='M_paint_teal', bevel=.03, seg=2), hp.box((.44, .5, .02), at=(dx, 1.72, .02), mat='M_glass', bevel=0), hp.box((.52, .58, .02), at=(dx, 1.72, .014), mat='M_paint_dark', bevel=.02, seg=1), hp.tube([(dx - .36, .9, .02), (dx - .36, .9, .07), (dx - .36, 1.25, .07), (dx - .36, 1.25, .02)], .014, 'M_steel', 6)]; sm += [hp.decal('service', (dx, 2.45, .006), (0, 0, 1), height=.1), hp.decal('lbl_robot', (dx, 1.05, .02), (0, 0, 1), height=.18)]
        sm += [hp.decal(R.choice(['leak_rust_1', 'leak_rust_2', 'leak_salt_1']), (R.uniform(-.35, .35) * W, H * .36, -.026), (0, 0, 1), height=1.1, width=.6) for _ in range(2)]; s.add(hp.move(o, at=(c[0], y0, c[1]), rot=(0, yaw, 0))); s.small(hp.move(sm, at=(c[0], y0, c[1]), rot=(0, yaw, 0)))
    if roof: s.add(rbox(x0 + .3, x0 + 1.35, y1, y1 + .55, cz - .5, cz + .5, 'M_galv', .025), hp.cyl(.36, .012, at=(x0 + .82, y1 + .556, cz), mat='M_dark', verts=18, bevel=0), hp.lathe([(.345, 0), (.36, .1), (.4, .1), (.41, 0)], at=(x0 + .82, y1 + .55, cz), mat='M_paint_dark', verts=20), *[hp.tube([(x0 + .82 + math.cos(t) * .38, y1 + .655, cz + math.sin(t) * .38), (x0 + .82 - math.cos(t) * .38, y1 + .655, cz - math.sin(t) * .38)], .007, 'M_steel', 4, caps=False) for t in (0, .52, 1.05, 1.57, 2.09, 2.62)], *louvre((x0 + .825, y1 + .28, cz + .5), .8, .36, (0, 0, 1), 5), *louvre((x0 + .3, y1 + .28, cz), .75, .36, (-1, 0, 0), 5), hp.tube([(x1 - .35, y1, z0 + .4), (x1 - .35, y1 + 2.6, z0 + .4)], .02, 'M_steel', 6), hp.tube([(x1 - .6, y1, z0 + .5), (x1 - .6, y1 + 1.7, z0 + .5)], .013, 'M_steel', 5)); s.add([hp.box((.6, .012, .02), at=(x1 - .35, y1 + 2.2 + i * .12, z0 + .4), mat='M_steel', bevel=0) for i in range(3)]); fan(s, (x0 + .82, y1 + .6, cz))
def fan(s, at, r=.33, blades=5, speed=18, mat='M_steel_dark'):
    """Horizontal fan, spinning about Y."""
    x, y, z = at; o = [hp.cyl(r * .2, .05, at=at, mat=mat, verts=10, bevel=0)] + [hp.move(hp.move([hp.box((r * .78, .008, r * .42), at=(r * .58, 0, 0), rot=(24, 0, 0), mat=mat, bevel=0)], rot=(0, 360 * i / blades, 0)), at=at) for i in range(blades)]; return s.node(f'FAN_f{s.count("fan")}', hp.flat(o), at, speed=speed)
def floor_vent(s, x, z, name, y=D, w=.95):
    """Steam vent: heavy grate in a striped frame with a warning lamp."""
    h = w / 2; s.add(grate(x - h, x + h, z - h, z + h, y + .012, .08, along='x', depth=.05, t=.014)); s.small(rbox(x - h, x + h, y - .03, y - .02, z - h, z + h, 'M_dark', 0)); b = h + .16
    for a, c in (((x - b, y + .006, z + b), (x + b, y + .006, z + b)), ((x + b, y + .006, z - b), (x - b, y + .006, z - b)), ((x + b, y + .006, z + b), (x + b, y + .006, z - b)), ((x - b, y + .006, z - b), (x - b, y + .006, z + b))): s.small(stripes(a, c, .2, (0, 1, 0), 'hazard_red'))
    s.small(stain('scorch', (x, y + .0045, z), (0, 1, 0), 2.3, R.uniform(0, 360))); s.small([hp.cyl(.05, .05, at=(x + dx, y + .03, z + dz), mat='M_glow_red', verts=10, bevel=.012, seg=1) for dx, dz in ((-b + .02, -b + .02), (b - .02, b - .02))])
    for i, (dx, dz) in enumerate(((-b + .02, -b + .02), (b - .02, b - .02))): s.light((x + dx, y + .09, z + dz), 'red', name=name, size=1.7)
