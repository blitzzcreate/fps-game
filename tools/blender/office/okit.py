"""Head Office's kit: walls with real windows, galleries, balustrades, desks, cabinets, hoistways, message tubes, lamps, and the bake that lights them. Everything follows the colliders of layout.json.

It borrows the Face of the town (convoy/tkit.py: a wall that collects openings) and its raw helpers; colours and pieces are its own. Frames: a hall's own (floor at HD).
OSet.baked() makes the light of a room (src/convoy/officemat.js reads it): masks.r what comes in through the windows (sky, and the sun once it has bounced), masks.b what the lamps give, both as
sqrt(radiance of white / DAY or LAMP), evened out so that no corner is black. The sun itself is live and in neither. masks.g and masks.a are free for each material: attr(o, 't_g', v), paint2.
"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../convoy')); sys.path.insert(0, os.path.join(HERE, '..'))
import kit, ykit, tkit, hp_lib as hp, bpy, bmesh, json, math, random, time
import numpy as np
from mathutils import Vector
from tkit import Face, sheet, lines_, attr, ext, cols, col, mark, mesh, rbox, pbox, bars, CAR, LAYOUT, TOL
from ykit import timber
HD, ST, LIFT = LAYOUT['officeY'], LAYOUT['storey'], LAYOUT['lift']; CAR.update({c['id']: c for c in LAYOUT['cars5']}); SIGNS = json.load(open(f'{HERE}/office_signs.json')); DAY, LAMP = 1.6, 2.4
CON, LINO, MARB, CARP, WOOD, FILES, GLASS, FROST = (f'M_o_{n}' for n in ('concrete', 'lino', 'marble', 'carpet', 'wood', 'files', 'glass', 'frostglass')); BRASS, BRONZE, STEEL, IRON, BLACK, GREEN, CREAM = (f'M_o_{n}' for n in ('brass', 'bronze', 'steel', 'iron', 'black', 'green', 'cream'))
kit.ALIAS.clear(); kit.ALIAS.update({f'M_{a}': f'M_o_{b}' for a, b in dict(paint_white='cream', paint_grey='grey', paint_dark='iron', paint_yellow='yellow', paint_orange='red', paint_red='red', paint_teal='green', paint_green='green', paint_blue='blue', steel='steel', steel_dark='iron', steel_clean='steel', rust='iron', galv='steel', rubber='black', brass='brass', copper='bronze', canvas='paper').items()})
ALBEDO = dict(M_o_concrete=.45, M_o_lino=.2, M_o_marble=.4, M_o_carpet=.12, M_o_wood=.14, M_o_files=.25, M_o_glass=.5)
FAST = '--fast' in sys.argv; Q = random.Random(5)

def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    keep, hp.DECALS = hp.DECALS, SIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, 'M_decal_o')
def swidth(name, h): r = SIGNS['rects'][name]; return h * r[2] / r[3]
def wbox(x0, x1, y0, y1, z0, z1, new=False, bevel=0, mat=WOOD): return timber((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (0, 0, 0), mat, bevel, 0, new)
def slim(rows, y0, y1, mat, along=None):
    """Thin bars without ends, in one mesh. rows: [(x0, x1, z0, z1)] standing between two heights, or with along='z' [(x0, x1, y0, y1)] lying from y0 to y1 along z."""
    vs, fs = [], []
    for a, b, c, d in rows:
        k = len(vs); q = [(a, c), (b, c), (b, d), (a, d)]; vs += [(u, y0, v) if not along else (u, v, y1) for u, v in q] + [(u, y1, v) if not along else (u, v, y0) for u, v in q]; fs += [(k + i, k + 4 + i, k + 4 + (i + 1) % 4, k + (i + 1) % 4) for i in range(4)]
    return mesh(vs, fs, mat)
def plain(o):
    for q in hp.flat([o]): q['paint2'] = True
    return o
def tube(pts, r, mat=BRASS, v=6, fillet=0.0): return hp.tube(pts, r, mat, v, fillet=fillet, caps=False)
def setuv(o, f):
    """Texture coordinates by hand, f(point, normal) -> (u, v), v up. They survive the join."""
    me = o.data; A = [me.attributes.get(k) or me.attributes.new(k, 'FLOAT', 'CORNER') for k in ('y_u', 'y_v', 'y_f')]
    for p in me.polygons:
        n = hp.CI.to_3x3() @ p.normal
        for li in p.loop_indices: u, v = f(hp.CI @ me.vertices[me.loops[li].vertex_index].co, n); A[0].data[li].value = u; A[1].data[li].value = v; A[2].data[li].value = 1
    return o

class OSet(kit.Set):
    def __init__(s, sec=None): super().__init__(); s.sec = sec; s.lamps = []
    def split(s):
        if s.sec not in CAR: return super().split()
        L = CAR[s.sec]['size'][2]; n = 4 if L > 70 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; out.setdefault((k, min(n - 1, max(0, int((z / L + .5) * n)))), []).append(o)
        return [(f'{k}_{i}', o) for (k, i), o in sorted(out.items())]
    def light(s, at, color='white', name=None, dir=None, parent=None, watt=0, cone=None, **x):
        super().light(at, color, name, dir, parent, **x)
        if watt: s.lamps.append((tuple(at), watt, dir if cone else None, cone or 0, .16))
    def export(s, path, samples=8, distance=2.2):
        keep = kit.refine
        def quiet(objs, *a, **k):
            ms = [m for m in bpy.data.materials if m.name not in (CON, LINO, MARB, CARP)]; old = [m.name for m in ms]
            for m in ms: m.name = 'M_dark_' + m.name
            try: return keep(objs, *a, **{'min_area': .2, 'min_edge': .3, 'limit': .38, 'passes': 1, **k})
            except AssertionError as e: print('[okit]', e)
            finally: [setattr(m, 'name', n) for m, n in zip(ms, old)]
        kit.refine = quiet
        try: super().export(path, samples, distance)
        finally: kit.refine = keep
    # ── the bake
    def _bake(s, meshes, samples, passes):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.sample_clamp_indirect = 6; sc.cycles.transparent_max_bounces = 8; sc.render.bake.target = 'VERTEX_COLORS'; res = {}
        for o in meshes: o.data.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = o.data.color_attributes['lit']
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in meshes]; bpy.context.view_layer.objects.active = meshes[0]; bpy.context.view_layer.update(); bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, target='VERTEX_COLORS')
        for o in meshes: b = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['lit'].data.foreach_get('color', b); res[o] = b.reshape(-1, 4)[:, :3].mean(1); o.data.color_attributes.remove(o.data.color_attributes['lit'])
        return res
    def baked(s):
        t = time.time(); sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; made, keep = [], []
        for m in bpy.data.materials:
            b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            a = ALBEDO.get(m.name, .3); keep += [(b.inputs[k], tuple(b.inputs[k].default_value) if k == 'Base Color' else b.inputs[k].default_value) for k in ('Base Color', 'Metallic', 'Emission Strength', 'Alpha')]; b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Emission Strength'].default_value = 0; b.inputs['Alpha'].default_value = 0 if m.name.startswith(('M_decal', GLASS)) else .4 if m.name == FROST else 1
            for l in list(m.node_tree.links):
                if l.to_node == b: m.node_tree.links.remove(l)
        w = sc.world; w.use_nodes = True; w.node_tree.nodes.clear(); bg = w.node_tree.nodes.new('ShaderNodeBackground'); out = w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], out.inputs[0]); n = 24 if FAST else 96
        bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0 if s.sec else .6; day = s._bake(meshes, n, {'DIRECT', 'INDIRECT'})
        if s.sec:
            bg.inputs[1].default_value = 0; l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.0 * math.pi; l.angle = .02; q = bpy.data.objects.new('sun', l); sc.collection.objects.link(q); q.rotation_euler = hp.P(s.sun).to_track_quat('Z', 'Y').to_euler(); b = s._bake(meshes, n, {'INDIRECT'}); day = {o: day[o] + b[o] for o in meshes}; bpy.data.objects.remove(q)
        bg.inputs[1].default_value = 0 if s.lamps else .5
        for at, p, d, cone, r in s.lamps:
            l = bpy.data.lights.new('lamp', 'SPOT' if cone else 'POINT'); l.energy = p; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
            if cone: l.spot_size = math.radians(cone); l.spot_blend = .8; o.rotation_euler = hp.P(d).to_track_quat('-Z', 'Y').to_euler()
        lamp = s._bake(meshes, n, {'DIRECT', 'INDIRECT'})
        for o in made: bpy.data.objects.remove(o)
        for i, v in keep: i.default_value = v   # or the GLB optimiser takes them all for one material
        s._through(meshes, day, lamp)
        # Even it out: the bright end is pressed together, the dark end lifted, the middle put where the game wants it.
        area = {}
        for o in meshes: me = o.data; a = np.empty(len(me.polygons), np.float32); me.polygons.foreach_get('area', a); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); area[o] = np.repeat(a / np.maximum(lt, 1), lt)
        def level(res, mid, p, floor):
            v, a = np.concatenate([res[o] for o in meshes]), np.concatenate([area[o] for o in meshes]); ok = v > 1e-4; i = np.argsort(v[ok]); c = np.cumsum(a[ok][i]); m = float(v[ok][i][np.searchsorted(c, c[-1] * .5)]) if ok.any() else 1; print(f'[okit] median {m:.4f}, 98% {float(np.percentile(v, 98)):.3f}'); return lambda x: floor + (mid - floor) * (np.maximum(x, 0) / max(m, 1e-5)) ** p
        F, G = level(day, *s.day), level(lamp, *s.lamp)
        for o in meshes:
            me = o.data; k = len(me.loops); li = np.empty(k, np.int32); me.loops.foreach_get('vertex_index', li); nv = len(me.vertices)
            ca = me.color_attributes['masks']; me.color_attributes.active_color = ca; b = np.empty(k * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); ao = b[:, 0].copy(); ao[s.through[o]] = 1
            d, l = s._uncover(me, li, nv, F(day[o]), ao), s._uncover(me, li, nv, G(lamp[o]), ao); b[:, 0] = np.sqrt(np.clip(d / DAY, 0, 1)); b[:, 2] = np.sqrt(np.clip(l / LAMP, 0, 1))
            def layer(key):
                v = np.zeros(k, np.float32); a = me.attributes.get(key)
                if a: a.data.foreach_get('value', v); me.attributes.remove(me.attributes[key])
                return v
            g = layer('t_g'); mats = [m.name if m else '' for m in me.materials]; mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); lm = np.repeat(mi, lt); own = np.isin(lm, [i for i, q in enumerate(mats) if q in (CON, LINO, MARB, CARP, WOOD, FILES, FROST)]); b[own, 1] = g[own]; ca.data.foreach_set('color', b.ravel())
            f = layer('y_f') > .5; u, v = layer('y_u'), layer('y_v')
            if f.any(): uv = np.empty(k * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[f, 0] = u[f]; uv[f, 1] = v[f]; me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
        print(f'[okit] light: {len(s.lamps)} lamps, {time.time() - t:.1f}s')
    def _through(s, meshes, *lights):
        """Letters and glass were left out of the bake. They get what the nearest solid thing got."""
        from scipy.spatial import cKDTree
        pts, val, todo = [], [], []; s.through = {}
        for o in meshes:
            me = o.data; k = len(me.loops); li = np.empty(k, np.int32); me.loops.foreach_get('vertex_index', li); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[li] + np.array(o.matrix_world.translation, np.float32); mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); thin = np.isin(np.repeat(mi, lt), [i for i, m in enumerate(me.materials) if m and m.name.startswith(('M_decal', GLASS, FROST))]); b = np.empty(k * 4, np.float32); me.color_attributes['masks'].data.foreach_get('color', b); ao = b.reshape(-1, 4)[:, 0]; first = np.cumsum(lt) - lt
            shut = ~thin & (np.repeat(np.maximum.reduceat(ao, first), lt) < .22) & (np.repeat(lt, lt) == 4) if k else thin; thin = thin | shut   # a panel whose every corner lies under its frame
            pts.append(co[~thin]); val.append(np.column_stack([l[o][~thin] for l in lights])); s.through[o] = thin; thin.any() and todo.append((o, thin, co[thin], shut[thin]))
        T, V = cKDTree(np.vstack(pts)), np.vstack(val)
        for o, thin, at, dim in todo:
            _, i = T.query(at, k=12); v = np.percentile(V[i], 80, axis=1)
            for n, l in enumerate(lights): l[o][thin] = v[:, n] * np.where(dim, .75, 1)
    day, lamp, sun = (.20, .62, .035), (.30, .70, .03), (-.68, .656, -.33)   # (middle, power, floor) of the two lights; where the sun stands
    def _uncover(s, me, li, nv, v, ao):
        """Corners that lie under something see no light at all: give them what their open neighbours see, a little less."""
        cnt = np.maximum(np.bincount(li, minlength=nv), 1); V, A = np.bincount(li, v, nv) / cnt, np.bincount(li, ao, nv) / cnt; e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); a, b = e[::2], e[1::2]; ok = A > .16; x = V.copy()
        for _ in range(5):
            n = np.bincount(a, ok[b], nv) + np.bincount(b, ok[a], nv); t = np.bincount(a, x[b] * ok[b], nv) + np.bincount(b, x[a] * ok[a], nv); new = ~ok & (n > 0)
            if not new.any(): break
            x[new] = t[new] / n[new]; ok = ok | new
        v = np.where(A[li] > .16, v, np.maximum(v, x[li] * .62))
        # The grain of the bake, smoothed over what is flat: every vertex moves towards its neighbours in the same plane.
        no = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', no); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); no = np.repeat(no.reshape(-1, 3), lt, 0); key = np.round(no * 4).astype(np.int64) @ np.array([1, 100, 10000]) * (nv + 1) * 4 + li; _, g = np.unique(key, return_inverse=True); m = g.max() + 1; c = np.bincount(g, minlength=m); y = np.bincount(g, v, m) / c
        start = np.repeat(np.cumsum(lt) - lt, lt); nxt = start + (np.arange(len(li)) - start + 1) % np.repeat(lt, lt); a, b = g, g[nxt]; w = np.bincount(a, minlength=m) + np.bincount(b, minlength=m)
        for _ in range(3): y = .45 * y + .55 * (np.bincount(a, y[b], m) + np.bincount(b, y[a], m)) / w
        big = np.zeros(m, bool); big[g] = np.repeat(lt == 4, lt); return np.where(big[g], y[g], v)

# ── planes
def floor_(s, x0, x1, z0, z1, y, mat=LINO, cell=.9, holes=(), border=0, up=True, a2=False, inset=0, g=0):
    """A flat sheet looking up (or down). border: width of an inlaid edge strip. holes: footprints left out."""
    ex = [v for h in holes for v in h[:2]] + ([x0 + border, x1 - border] if border else []); ez = [v for h in holes for v in h[2:]] + ([z0 + border, z1 - border] if border else []); X, Z = lines_(x0, x1, ex, cell), lines_(z0, z1, ez, cell); q = {True: [], False: []}
    for a, b in zip(X, X[1:]):
        for c, d in zip(Z, Z[1:]):
            mx, mz = (a + b) / 2, (c + d) / 2
            if any(h[0] < mx < h[1] and h[2] < mz < h[3] for h in holes): continue
            q[bool(border) and (mx < x0 + border or mx > x1 - border or mz < z0 + border or mz > z1 - border)].append(([(a, y, c), (b, y, c), (b, y, d), (a, y, d)], (0, 1 if up else -1, 0)))
    for e, l in q.items():
        if l: o = s.add(sheet(l, mat, 'floor', plain=e or a2, sharp=180)); g and attr(o, 't_g', g)
def slabbox(x0, x1, y0, y1, z0, z1, mat=CON, bevel=.015, grid=1.4, a2=False): o = rbox(x0, x1, y0, y1, z0, z1, mat, bevel, grid=grid); return plain(o) if a2 else o
def concrete(f, a0, a1, y0, y1, cell=1.35): f.close(a0, a1, y0, y1, mat=CON, cell=cell)

# ── windows
def window(s, side, c, blind=False):
    """An opening through the wall: steel sashes in a brass-edged frame, one sheet of glass. The sun comes through; its bars throw the shadows."""
    x0, x1, y0, y1, z0, z1 = ext(c); xi = x0 if side > 0 else x1; g = (x0 + x1) / 2 + side * .05; m = 'M_o_iron'; t = .03; o = []
    X = lambda a, b: tuple(sorted((g - side * a, g - side * b))); w = (z1 - z0) / 3; n = round((y1 - y0) / .82)
    for z in (z0, z1 - .07): o.append(rbox(*X(-.06, .06), y0, y1, z, z + .07, m, 0))
    for y in (y0, y1 - .07): o.append(rbox(*X(-.06, .06), y, y + .07, z0 + .07, z1 - .07, m, 0))
    o.append(slim([(*X(-t, t), z0 + w * i - .016, z0 + w * i + .016) for i in (1, 2)], y0 + .05, y1 - .05, m))
    o.append(slim([(*X(-t * q, t * q), y - h, y + h) for i in range(1, n) for y, h, q in [(y0 + (y1 - y0) * i / n, *((.055, 1.6) if i % 5 == 0 else (.016, .8)))]], z0 + .05, z1 - .05, m, 'z'))
    s.add(o); s.add(sheet([([(g, a, z0), (g, a, z1), (g, b, z1), (g, b, z0)], (-side, 0, 0)) for a, b in zip(lines_(y0, y1, (), 4), lines_(y0, y1, (), 4)[1:])], GLASS, 'pane'))
    s.add(rbox(*sorted((xi - side * .05, g)), y0 - .06, y0 + .015, z0 - .06, z1 + .06, 'M_o_black', .008))
def wainscot(s, f, a0, a1, y, h=1.22, step=1.05):
    """Panelling in oiled oak with a brass bead, wherever nothing stands against the wall. It comes out less than a hand."""
    cut = sorted((c[0], c[1]) for c in [*f.cov, *[(q[0], q[1], q[2], q[3]) for q in f.holes]] if c[2] < y + h - .1 and c[3] > y + .1); runs, a = [], a0
    for p, q in cut:
        if p > a + .25: runs.append((a, p))
        a = max(a, q)
    if a1 > a + .25: runs.append((a, a1))
    for p, q in runs:
        n = max(1, round((q - p) / step)); w = (q - p) / n; P = f.P; box = lambda a, b, d0, d1, u, v, **k: s.add(wbox(*[c for i in range(3) for c in sorted((P(a, d0, u)[i], P(b, d1, v)[i]))], **k)); f.beam_ = box
        A = lines_(p, q, [p + w * i for i in range(n + 1)], 2); L = [([P(u, .022, y + .14), P(v, .022, y + .14), P(v, .022, y + h - .1), P(u, .022, y + h - .1)], f.N) for u, v in zip(A, A[1:])]; o = plain(sheet(L, WOOD, 'panel')); s.add(setuv(o, lambda g, _, ax=f.axis: (g[2] if ax == 'x' else g[0], g[1])))
        box(p, q, 0, .05, y, y + .15); box(p, q, 0, .06, y + h - .11, y + h, new=True); [box(max(p, p + w * i - .05), min(q, p + w * i + .05), .0, .04, y + .15, y + h - .11) for i in range(n + 1)]; f.box(p, q, 0, .066, y + h, y + h + .012, BRASS)

# ── galleries
def exposed(sec, axis, face, n, a0, a1, y0, y1, me, kinds=('gallery', 'hallwall')):
    """Runs of an edge with nothing of the same height against it."""
    k, o = (0, 4) if axis == 'x' else (4, 0); p = face + n * .05; cut = []
    for c in CAR[sec]['colliders']:
        if c['kind'] not in kinds or c is me: continue
        e = ext(c)
        if e[k] < p < e[k + 1] and e[2] < y1 - .05 and e[3] > y0 + .05: cut.append((e[o], e[o + 1]))
    out, a = [], a0
    for p0, p1 in sorted(cut):
        if p0 > a + .02: out.append((a, min(p0, a1)))
        a = max(a, p1)
    if a1 > a + .02: out.append((a, a1))
    return [r for r in out if r[1] - r[0] > .02]
def gallery(s, sec, c, mat=LINO, cell=1.4):
    x0, x1, y0, y1, z0, z1 = ext(c); thin = min(x1 - x0, z1 - z0) < 3.2; floor_(s, x0, x1, z0, z1, y1, mat, cell, border=.22 if thin else .34); floor_(s, x0, x1, z0, z1, y0, CON, 1.7, up=False, a2=True); along = z1 - z0 > x1 - x0
    for axis, face, n, a0, a1 in (('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1)):
        f = Face(s, axis, face, n)
        for a, b in exposed(sec, axis, face, n, a0, a1, y0, y1, c): f.close(a, b, y0, y1, mat=CON, cell=1.5); f.box(a, b, -.05, .02, y1 - .045, y1 + .006, BRASS); f.box(a, b, 0, .03, y0, y0 + .07, CON)
    L, H = (z0, z1) if along else (x0, x1); k = max(2, round((H - L) / 3.4))   # ribs under the slab
    if not thin: s.add([slabbox(*((x0, x1, y0 - .16, y0 + .02, m - .11, m + .11) if along else (m - .11, m + .11, y0 - .16, y0 + .02, z0, z1)), bevel=0, a2=True, grid=2.4) for m in (L + (H - L) * i / k for i in range(1, k))])
def balustrade(s, c):
    """A walnut rail on brass posts, iron bars in groups between them."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = z1 - z0 > x1 - x0; a0, a1 = (z0, z1) if ax else (x0, x1); m = (x0 + x1) / 2 if ax else (z0 + z1) / 2; B = lambda a, b, d, u, v, mat, bev=0: rbox(*((m - d, m + d, u, v, a, b) if ax else (a, b, u, v, m - d, m + d)), mat, bev); L = a1 - a0; n = max(1, round(L / 1.6)); w = L / n
    s.add(wbox(*((x0 - .005, x1 + .005, y1 - .07, y1, a0, a1) if ax else (a0, a1, y1 - .07, y1, z0 - .005, z1 + .005)), bevel=.018)); s.add(B(a0, a1, .012, y1 - .095, y1 - .07, BRASS), B(a0, a1, .016, y0 + .09, y0 + .12, IRON), B(a0, a1, .012, y1 - .25, y1 - .225, IRON)); rows = []
    for i in range(n + 1): a = min(a1 - .035, max(a0 + .035, a0 + w * i)); rows2 = [(m - .03, m + .03, a - .03, a + .03) if ax else (a - .03, a + .03, m - .03, m + .03)]; s.add(slim(rows2, y0, y1 - .07, BRONZE))
    for i in range(n):
        k = max(2, round(w / .28))
        for j in range(1, k): a = a0 + w * i + w * j / k; rows.append((m - .009, m + .009, a - .009, a + .009) if ax else (a - .009, a + .009, m - .009, m + .009))
    if rows: s.add(slim(rows, y0 + .1, y1 - .24, IRON))
def screen(s, c, titles=()):
    """Frosted glass in a brass frame, gilt lettering on it: from slab to slab."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = z1 - z0 > x1 - x0; a0, a1 = (z0, z1) if ax else (x0, x1); m = (x0 + x1) / 2 if ax else (z0 + z1) / 2; n = max(1, round((a1 - a0) / 1.5)); w = (a1 - a0) / n; B = lambda a, b, d, u, v, mat, bev=0: rbox(*((m - d, m + d, u, v, a, b) if ax else (a, b, u, v, m - d, m + d)), mat, bev)
    s.add(wbox(*((x0, x1, y0, y0 + .9, a0, a1) if ax else (a0, a1, y0, y0 + .9, z0, z1)))); s.add(B(a0, a1, .06, y0 + .9, y0 + .94, BRASS), B(a0, a1, .05, y1 - .12, y1, BRONZE), B(a0, a1, .035, y0 + 2.5, y0 + 2.55, BRONZE)); [s.add(B(max(a0, a - .03), min(a1, a + .03), .045, y0, y1, BRONZE)) for a in (a0 + w * i for i in range(n + 1))]
    A, Y = lines_(a0, a1, [a0 + w * i for i in range(n + 1)], 1.6), (y0 + .94, y0 + 2.5, y1 - .1); P = lambda a, y: (m, y, a) if ax else (a, y, m); s.add(sheet([([P(a, u), P(b, u), P(b, v), P(a, v)], (1, 0, 0) if ax else (0, 0, 1)) for a, b in zip(A, A[1:]) for u, v in zip(Y, Y[1:])], FROST, 'frost'))
    for i, t in enumerate(titles):
        if t and i < n: a = a0 + w * (i + .5); h = min(.24, (w - .3) / swidth(t, 1)); [s.small(sign(t, P(a, y0 + 2.0), (g, 0, 0) if ax else (0, 0, g), height=h, offset=.012)) for g in (1, -1)]

# ── supports, steps
def column(s, c, brass=True):
    x0, x1, y0, y1, z0, z1 = ext(c); g = 1.3; b = .07; X, Z = (x0 + x1) / 2, (z0 + z1) / 2; o = hp.box((x1 - x0, y1 - y0, z1 - z0), at=(X, (y0 + y1) / 2, Z), mat=CON, bevel=b, seg=1, grid=g); s.add(o)
    s.add(rbox(x0 - .03, x1 + .03, y0, y0 + .28, z0 - .03, z1 + .03, 'M_o_black', .015)); tall = y1 - y0 > 6; s.add(rbox(x0 - .012, x1 + .012, y0 + .28, y0 + .31, z0 - .012, z1 + .012, BRASS, 0))
    if tall: s.add(slabbox(x0 - .16, x1 + .16, y1 - .5, y1, z0 - .16, z1 + .16, bevel=.08), rbox(x0 - .015, x1 + .015, y1 - .62, y1 - .58, z0 - .015, z1 + .015, BRASS, 0))
    else: s.add(slabbox(x0 - .1, x1 + .1, y1 - .22, y1, z0 - .1, z1 + .1, bevel=.05))
def steps(s, c):
    """A flight as steep as a loft's: steel strings, oak treads with brass noses."""
    za, ya, zb, yb = c['run']; X = c['c'][0]; w = c['s'][0]; n = 16; dz, dy = (zb - za) / n, (yb - ya) / n; sg = 1 if zb > za else -1
    for i in range(n): z, y = za + dz * i, ya + dy * (i + 1); s.add(wbox(X - w / 2 + .05, X + w / 2 - .05, y - .045, y, *sorted((z - sg * .04, z + dz)), new=i % 5 == 2)); s.add(rbox(X - w / 2 + .05, X + w / 2 - .05, y - .046, y + .004, *sorted((z - sg * .045, z - sg * .015)), BRASS, 0))
    for e in (-1, 1): x = X + e * (w / 2 - .025); s.add(hp.prism([(za - sg * .05, ya), (za + sg * .28, ya), (zb + sg * .02, yb - .26), (zb + sg * .02, yb + .0), (zb - sg * .22, yb)], .05, at=(x, 0, 0), plane='zy', mat=IRON, bevel=0))
    for e in (-1, 1): x = X + e * (w / 2 - .02); s.add(tube([(x, ya + .05, za), (x, ya + .95, za), (x, yb + .95, zb), (x, yb, zb)], .022, BRASS, 6)); s.add([tube([(x, ya + (yb - ya) * t, za + (zb - za) * t), (x, ya + (yb - ya) * t + .95, za + (zb - za) * t)], .012, IRON, 4) for t in (.25, .5, .75)])

# ── furniture. Everything lies along local X in front of +Z, then turns.
def place(s, objs, small, c, flip=False):
    x0, x1, y0, y1, z0, z1 = ext(c); turn = (90 if z1 - z0 > x1 - x0 else 0) + (180 if flip else 0); at = ((x0 + x1) / 2, y0, (z0 + z1) / 2); s.add(hp.move(objs, at=at, rot=(0, turn, 0))); small and s.small(hp.move(small, at=at, rot=(0, turn, 0)))
def deskset(rr, w, d, h, lamp=True):
    """What lies on a desk: machines at the back, paper in front. Lower than a hand is long, or at the edge."""
    o, k = [], rr.random(); X = lambda a: a * w / 2
    if k < .4:   # a typewriter
        x = X(rr.uniform(-.15, .15)); o += [hp.prism([(-.17, 0), (.16, 0), (.16, .07), (.02, .15), (-.17, .17)], .34, at=(x, h, .02), plane='zy', mat='M_o_black', bevel=.012, seg=1), hp.cyl(.028, .42, at=(x, h + .19, -.1), axis='x', mat='M_o_black', verts=8, bevel=0), hp.box((.26, .19, .004), at=(x, h + .27, -.12), rot=(-14, 0, 0), mat='M_o_white', bevel=0)]; o += [hp.cyl(.010, .012, at=(x + (i - 4) * .032 + j * .01, h + .083 + j * .017, .135 - j * .032), mat=CREAM, verts=4, bevel=0) for j in range(2) for i in range(8)]
    elif k < .65:   # an adding machine
        x = X(rr.uniform(-.2, .2)); o += [hp.prism([(-.16, 0), (.17, 0), (.17, .06), (-.02, .17), (-.16, .17)], .26, at=(x, h, 0), plane='zy', mat=GREEN, bevel=.012, seg=1), hp.tube([(x + .13, h + .1, -.05), (x + .17, h + .1, -.05), (x + .17, h + .2, .03)], .009, BRASS, 5), *[hp.cyl(.011, .012, at=(x - .08 + i * .04, h + .088 + j * .021, .105 - j * .036), mat=CREAM if (i + j) % 3 else 'M_o_red', verts=5, bevel=0) for i in range(5) for j in range(3)]]
    else:   # ledgers
        for i in range(rr.randint(2, 4)): o.append(hp.box((.30, .05, .22), at=(X(-.1) + rr.uniform(-.02, .02), h + .025 + .05 * i, -.02), rot=(0, rr.uniform(-14, 14), 0), mat=rr.choice(['M_o_oxblood', 'M_o_leather', 'M_o_walnut', 'M_o_blue']), bevel=.006, seg=1))
    x = X(-.72); o += [rbox(x - .16, x + .16, h + .02 + i * .07, h + .03 + i * .07, -.25, .02, 'M_o_walnut', 0) for i in range(2)] + [rbox(x - .15, x + .15, h + .03 + i * .07, h + .03 + i * .07 + rr.uniform(.012, .04), -.24, .01, 'M_o_paper', 0) for i in range(2)] + [rbox(x + e * .155 - .005, x + e * .155 + .005, h, h + .1, -.25, .02, 'M_o_walnut', 0) for e in (-1, 1)]
    for i in range(rr.randint(1, 3)): o.append(hp.decal_o(rr.choice(['sheet_1', 'sheet_2', 'sheet_3', 'minutes', 'agenda']), (X(rr.uniform(-.3, .5)), h + .003 + i * .002, d * rr.uniform(.12, .28)), rr.uniform(-25, 25), .28))
    return o
def _paper(name, at, spin, height): t = math.radians(spin); return sign(name, at, (0, 1, 0), (math.sin(t), 0, -math.cos(t)), height=height, offset=.003)
hp.decal_o = _paper
def banker(s, at, turn=0, watt=9):
    """A small lamp with a green shade."""
    x, y, z = at; o = [hp.lathe([(.075, 0), (.075, .012), (.02, .03), (.012, .05), (.012, .26)], at=(0, 0, 0), mat=BRASS, verts=10), hp.move([hp.cyl(.055, .24, at=(0, 0, 0), axis='x', mat=GREEN, verts=10, bevel=0)], at=(0, .30, .03)), hp.box((.2, .012, .05), at=(0, .252, .035), mat='M_glow_tungsten', bevel=0)]; s.small(hp.move(o, at=at, rot=(0, turn, 0))); s.light((x, y + .2, z), 'white', size=.55, intensity=.35, watt=watt)
def desk(s, c, seed=1, lamp=None):
    """A clerk's desk: two pedestals of drawers, a panel between them that nobody gets through, green leather on top."""
    x0, x1, y0, y1, z0, z1 = ext(c); w, d = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0); h = y1 - y0; rr = random.Random(seed); o = []; W = lambda *a, **k: o.append(wbox(*a, **k)); p = .56
    W(-w / 2, w / 2, h - .055, h, -d / 2, d / 2, bevel=.012); o.append(rbox(-w / 2 + .09, w / 2 - .09, h - .001, h + .003, -d / 2 + .09, d / 2 - .09, 'M_o_leather', 0)); o.append(rbox(-w / 2 + .01, w / 2 - .01, h - .075, h - .055, -d / 2 + .012, d / 2 - .012, BRASS, 0))
    for e in (-1, 1):
        a, b = sorted((e * (w / 2 - .03), e * (w / 2 - .03 - p))); W(a, b, .09, h - .075, -d / 2 + .03, d / 2 - .06); o.append(rbox(a + .03, b - .03, 0, .09, -d / 2 + .06, d / 2 - .09, 'M_o_black', 0)); u = (h - .2) / 4
        for i in range(4): W(a + .025, b - .025, .115 + u * i, .115 + u * (i + 1) - .022, d / 2 - .06, d / 2 - .038, new=True); o.append(hp.box((.11, .02, .025), at=((a + b) / 2, .115 + u * (i + .55), d / 2 - .03), mat=BRASS, bevel=0))
        W(a + .06, b - .06, .18, h - .16, -d / 2 + .012, -d / 2 + .03, new=True)
    q = w / 2 - .03 - p; W(-q, q, .12, h - .075, -d / 2 + .06, -d / 2 + .11); W(-q, q, h - .2, h - .075, -d / 2 + .11, d / 2 - .1); sm = deskset(rr, w, d, h); flip = rr.random() < .5; place(s, o, sm, c, flip)
    if lamp if lamp is not None else rr.random() < .6: t = (90 if z1 - z0 > x1 - x0 else 0) + (180 if flip else 0); a = math.radians(t); lx, lz = w * .36, -d * .18; banker(s, ((x0 + x1) / 2 + lx * math.cos(a) + lz * math.sin(a), y1, (z0 + z1) / 2 - lx * math.sin(a) + lz * math.cos(a)), t)
def counter(s, c, title=None, grille=False):
    """A long counter: panelled front, black foot, brass rail for a hat nobody left."""
    x0, x1, y0, y1, z0, z1 = ext(c); w, d = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0); h = y1 - y0; o, sm = [], []; W = lambda *a, **k: o.append(wbox(*a, **k)); n = max(1, round(w / .95)); u = w / n
    W(-w / 2 + .03, w / 2 - .03, .1, h - .06, -d / 2 + .05, d / 2 - .05); o.append(rbox(-w / 2 + .02, w / 2 - .02, 0, .1, -d / 2 + .04, d / 2 - .04, 'M_o_black', 0)); W(-w / 2, w / 2, h - .06, h, -d / 2, d / 2, bevel=.012); o.append(rbox(-w / 2 + .015, w / 2 - .015, h - .085, h - .06, -d / 2 + .015, d / 2 - .015, BRASS, 0))
    for g in (-1, 1):
        F = lambda a, b: tuple(sorted((g * (d / 2 - a), g * (d / 2 - b))))
        for i in range(n + 1): a = min(w / 2 - .06, max(-w / 2 + .06, -w / 2 + u * i)); W(a - .05, a + .05, .1, h - .085, *F(.05, .02))
        for i in range(n): W(-w / 2 + u * i + .12, -w / 2 + u * (i + 1) - .12, .24, h - .24, *F(.05, .03), new=True, bevel=.01)
    if title: sm.append(sign(title, (0, h * .56, d / 2 - .02), (0, 0, 1), height=.24, offset=.02))
    place(s, o, sm, c, z1 - z0 > x1 - x0 and c['c'][0] > 0)
def fronts(s, f, a0, a1, y0, y1, d=0, shelf=False, tint=0, cell=1.0, bays=1):
    """A sheet of cabinet fronts (or ledger shelves) with whole drawers: they are made to fit."""
    n = bays * max(1, round((a1 - a0) / bays / .5)); du = (a1 - a0) / n; m = max(1, round((y1 - y0) / .36)); dv = (y1 - y0) / m; k = 4 if not shelf else 4; A = lines_(a0, a1, [a0 + du * i for i in range(0, n + 1, 2)], 1.01 * max(cell, du)); V = lines_(y0, y1, [y0 + dv * i for i in range(0, m + 1, 3)], 1.2); r = random.Random(round(a0 * 13 + y0 * 7 + f.face * 31)); u0, v0 = r.randrange(4) / 4, (r.randrange(4) / 4 if not shelf else r.randrange(5) / 5)
    o = sheet([f.quad(p, q, u, v, d)[:2] for p, q in zip(A, A[1:]) for u, v in zip(V, V[1:])], FILES, 'files', plain=shelf); ax = 2 if f.axis == 'x' else 0; g = f.right
    setuv(o, lambda P, _: (u0 + g * (P[ax] - a0) / du / 4, v0 + (P[1] - y0) / dv / (5 if shelf else 4))); return s.add(attr(o, 't_g', tint))
def cabinet(s, sec, c, tint=None, shelves=(), ladder=False, label=None, tidy=False):
    """Filing cabinets, as high as the collider: fronts on every side one can see. shelves: storeys (0 = lowest) that hold ledgers instead."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(round(x0 * 5 + z0 * 3 + y0)); tint = rr.choice((0, .5, 1)) if tint is None else tint; h = y1 - y0; pl = .1 if h > 1 else 0; W2, L2 = CAR[sec]['size'][0] / 2 - .4, CAR[sec]['size'][2] / 2 - .4; tall = h > 5
    for axis, face, n, a0, a1 in (('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1)):
        if (axis == 'x' and abs(face) > W2 - .05) or (axis == 'z' and abs(face) > L2 - .05): continue
        f = Face(s, axis, face, n); f.box(a0, a1, -.06, -.02, y0, y0 + pl, BLACK) if pl else None; narrow = a1 - a0 < 1.0
        if narrow: s.add(sheet([f.quad(a0, a1, u, v, 0)[:2] for u, v in zip(lines_(y0 + pl, y1 - .04, (), 1.3), lines_(y0 + pl, y1 - .04, (), 1.3)[1:])], ('M_o_green', 'M_o_grey', 'M_o_walnut')[round(tint * 2)], 'side')); continue
        k = max(1, round((h - pl) / 3.7)); u = (h - pl - .04) / k
        for i in range(k):
            yy = y0 + pl + u * i; fronts(s, f, a0 + .05, a1 - .05, yy + (.07 if k > 1 else .02), yy + u - (.05 if k > 1 else 0), -.03, i in shelves, tint, bays=max(1, round((a1 - a0) / 2)))
            if k > 1: f.box(a0, a1, -.04, .0, yy, yy + .07, BRONZE); f.box(a0, a1, -.04, .012, yy + .025, yy + .045, BRASS)
        m = max(1, round((a1 - a0) / 2)); [f.box(max(a0, a - .03), min(a1, a + .03), -.04, .004, y0 + pl, y1, IRON) for a in (a0 + (a1 - a0) * i / m for i in range(m + 1))]
        if tall:   # a ladder on a rail
            f.box(a0 + .1, a1 - .1, .02, .05, y0 + 3.3, y0 + 3.34, BRASS); a = a0 + (a1 - a0) * rr.uniform(.25, .75); q = [tube([f.P(a + e * .2, .055, y0), f.P(a + e * .2, .055, y0 + 3.36)], .016, 'M_o_walnut', 5) for e in (-1, 1)] + [tube([f.P(a - .2, .055, y0 + .3 * j), f.P(a + .2, .055, y0 + .3 * j)], .011, BRASS, 4) for j in range(1, 11)]; s.small(q); [s.small(sign(rr.choice(['f_ac', 'f_dg', 'f_hl', 'f_mp', 'f_qs', 'f_tz', 'f_closed', 'f_discontinued']), f.P(a0 + (a1 - a0) * (i + .5) / m, .014, y0 + pl + u * 1 + .035), f.N, height=.10, offset=.004)) for i in range(m)]
        elif not tidy and h > 2.6:   # a drawer or two left open: less than a hand below the head
            for _ in range(rr.randint(1, 2)): j = rr.randrange(max(1, round((a1 - a0) / .5))); a = a0 + .05 + (a1 - a0 - .1) * (j + .5) / max(1, round((a1 - a0) / .5)); yy = y0 + pl + .36 * rr.choice((5, 6, 7)); f.box(a - .23, a + .23, -.02, .09, yy + .02, yy + .33, ('M_o_green', 'M_o_grey', 'M_o_walnut')[round(tint * 2)], small=True); f.box(a - .2, a + .2, .0, .075, yy + .3, yy + .36, 'M_o_paper', small=True)
    s.add(rbox(x0, x1, y1 - .04, y1, z0, z1, 'M_o_grey' if tint else GREEN, 0, grid=1.4))
    if not tall and h > 2.6 and y1 < 1e9 and not tidy:   # what found no room inside
        ax = z1 - z0 > x1 - x0; L = max(z1 - z0, x1 - x0)
        for i in range(round(L / 1.1)):
            if rr.random() < .45: continue
            a = -L / 2 + (i + .5) * L / round(L / 1.1); q = (a, 0) if not ax else (0, a); w = rr.uniform(.3, .42); hh = rr.uniform(.12, .3) if y1 < 1e9 else .1; s.small(hp.box((w, hh, w * 1.1), at=((x0 + x1) / 2 + q[0], y1 + hh / 2, (z0 + z1) / 2 + q[1]), rot=(0, rr.uniform(-12, 12), 0), mat=rr.choice(['M_o_paper', 'M_o_pine', 'M_o_oxblood']), bevel=.004, seg=1))

# ── lamps, tubes, clocks
def inward(o):
    """The inside of a shade is what one sees from below."""
    c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices); f = max(o.data.polygons, key=lambda p: p.area)
    if f.normal.z > 0: o.data.flip_normals()
    return o
def radiator(s, f, a, y, w=1.5, h=.95):
    """Cast iron under a window, no deeper than a hand."""
    n = round(w / .11); P = f.P; r = []
    for i in range(n): p, q = P(a - w / 2 + w * (i + .12) / n, .02, 0), P(a - w / 2 + w * (i + .88) / n, .095, 0); r.append((*sorted((p[0], q[0])), *sorted((p[2], q[2]))))
    s.add(bars(r, y + .16, y + h, 'M_o_grey')); f.box(a - w / 2, a + w / 2, .035, .08, y + .2, y + .27, 'M_o_grey'); f.box(a - w / 2, a + w / 2, .035, .08, y + h - .12, y + h - .05, 'M_o_grey'); f.box(a - w / 2 - .12, a - w / 2, .04, .075, y + .2, y + .235, BRASS); s.add(tube([P(a - w / 2 - .12, .057, y + .22), P(a - w / 2 - .12, .057, y)], .016, BRASS, 5))
def pendant(s, sec, m, watt=None, big=None):
    """Enamelled shade on a rod from whatever is above it."""
    x, y, z = m; top = min([ext(c)[2] for c in CAR[sec]['colliders'] if c['kind'] in ('gallery', 'ceiling') and ext(c)[0] <= x <= ext(c)[1] and ext(c)[4] <= z <= ext(c)[5] and ext(c)[2] > y - .02], default=y + 1); big = top - y > .9 if big is None else big; r = .46 if big else .27; v = 16 if big else 10; Y = y + .06
    s.add(hp.lathe([(.05, .3 * r / .27 * .5), (.09, .12), (r * .55, .06), (r, -.06), (r + .012, -.09), (r - .004, -.085)], at=(x, Y, z), mat=GREEN if not big else 'M_o_black', verts=v), inward(hp.lathe([(r - .006, -.084), (r * .52, .045), (.06, .1), (0, .1)], at=(x, Y, z), mat='M_o_white', verts=v)), hp.sphere(.075 if big else .055, at=(x, Y - .02, z), mat='M_glow_tungsten', seg=6, rings=4)); s.add(tube([(x, Y + .14, z), (x, top, z)], .012 if big else .009, BRASS, 5), hp.lathe([(.07, 0), (.06, -.035), (.012, -.05)], at=(x, top, z), mat=BRASS, verts=10))
    s.light((x, Y - .12, z), 'white', size=2.1 if big else 1.25, intensity=.55, watt=watt or (230 if big else 85))
def tubes(s, pts, n=3, r=.045, gap=.13, along=None, hang=0, glass=True):
    """A run of pneumatic message tubes: n of them side by side, brass, with collars, a hanger every few metres and here and there a length of glass."""
    P = [Vector(p) for p in pts]
    for k in range(n):
        o = (k - (n - 1) / 2) * gap; L = []
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]); u = Vector((0, 1, 0)); sd = d.cross(u); sd = sd.normalized() if sd.length > 1e-3 else Vector((1, 0, 0))
            if 0 < i < len(P) - 1:
                a, b = (p - P[i - 1]).normalized(), (P[i + 1] - p).normalized(); sa, sb = a.cross(u), b.cross(u)
                if sa.length < 1e-3: sd = sb.normalized()
                elif sb.length < 1e-3: sd = sa.normalized()
                else: sd = (sa.normalized() + sb.normalized()); sd = sd.normalized() / max(.5, sd.length / 2)
            L.append(tuple(p + sd * o))
        s.add(hp.tube(L, r, BRASS if k % 3 != 1 else BRONZE, 7, fillet=.32, caps=True))
        for a, b in zip(L, L[1:]):
            a, b = Vector(a), Vector(b); l = (b - a).length; d = (b - a) / max(l, 1e-6); m = int((l - .8) / 3.6)
            if m > 0: s.small([hp.between(q - d * .04, q + d * .04, lambda h: hp.cyl(r + .014, h, mat=BRONZE, verts=7, bevel=0, caps=False)) for q in (a.lerp(b, (j + .5) / m) for j in range(m))])
    for a, b in zip(P, P[1:]):
        l = (b - a).length; d = (b - a) / max(l, 1e-6)
        if abs(d.y) > .5 or l < 1.5: continue
        m = max(1, round(l / 3)); sd = d.cross(Vector((0, 1, 0))) * (n * gap / 2 + .05)
        for j in range(m): q = a.lerp(b, (j + .5) / m); s.add(hp.strut(tuple(q - sd - Vector((0, r + .012, 0))), tuple(q + sd - Vector((0, r + .012, 0))), .035, .012, IRON, 0)); hang and s.add([tube([tuple(q + e * sd - Vector((0, r, 0))), tuple(q + e * sd + Vector((0, hang, 0)))], .008, IRON, 4) for e in (-1, 1)])
def station(s, f, a, y, n=2):
    """Where messages arrive: brass mouths on a wall, a wire basket below. y: the floor."""
    for i in range(n): q = a + (i - (n - 1) / 2) * .26; s.add(hp.tube([f.P(q, .10, y + 2.7), f.P(q, .10, y + 1.62)], .05, BRASS, 8), hp.box((.17, .22, .15), at=f.P(q, .08, y + 1.55), mat=BRONZE, bevel=.012, seg=1)); f.box(q - .06, q + .06, .15, .165, y + 1.49, y + 1.61, BRASS)
    f.box(a - n * .15, a + n * .15, .0, .1, y + 1.22, y + 1.25, IRON); f.box(a - n * .15, a + n * .15, .09, .1, y + 1.25, y + 1.36, IRON); s.small(sign('tube', f.P(a, .008, y + 1.88), f.N, height=.12))
def clock(s, at, normal, r, name, rim=BRONZE, two=False):
    """A dial; its hands are nodes, so that every clock can say the same (src/convoy/clocks.js)."""
    n = Vector(normal); yaw = math.degrees(math.atan2(n.x, n.z)); v = 32 if r > .5 else 18; o = [hp.lathe([(r, 0), (r * 1.13, 0), (r * 1.13, .07), (r * 1.06, .1), (r, .07), (r, .03), (0, .03)], at=(0, 0, 0), axis='z', mat=rim, verts=v)]; s.add(hp.move(o, at=at, rot=(0, yaw, 0))); c = Vector(at) + n * .032; s.add(sign('dial', tuple(c), normal, height=2 * r * .99, offset=.004)); h = lambda L, w, t, m: hp.move([hp.prism([(-w, -L * .2), (w, -L * .2), (w * .55, L * .86), (0, L), (-w * .55, L * .86)], .006, at=(0, 0, 0), mat=m, bevel=0)], at=(0, 0, t))
    for k, L, w, t in (('h', .56, .05, .014), ('m', .84, .034, .024)): o = hp.move(h(r * L, r * w, 0, BLACK), at=tuple(c + n * t), rot=(0, yaw, 0)); s.node(f'JOINT_clock_{name}_{k}', o, tuple(c + n * t), normal=[float(q) for q in n])
    s.add(hp.move([hp.cyl(r * .06, .02, at=(0, 0, 0), axis='z', mat=BRASS, verts=8, bevel=0)], at=tuple(c + n * .03), rot=(0, yaw, 0)))
def frame(s, f, a, y, name, h):
    """A picture on a wall, or a map."""
    w = swidth(name, h); t = .06; [s.add(wbox(*[c for i in range(3) for c in sorted((f.P(a + p, 0, y + u)[i], f.P(a + q, .045, y + v)[i]))], new=False, bevel=.006)) for p, q, u, v in ((-w / 2 - t, w / 2 + t, h / 2, h / 2 + t), (-w / 2 - t, w / 2 + t, -h / 2 - t, -h / 2), (-w / 2 - t, -w / 2, -h / 2, h / 2), (w / 2, w / 2 + t, -h / 2, h / 2))]; f.box(a - w / 2, a + w / 2, 0, .012, y - h / 2, y + h / 2, BRASS); s.add(sign(name, f.P(a, .012, y), f.N, height=h, offset=.004)); s.small(rbox(*[c for i in range(3) for c in sorted((f.P(a - .1, .03, y - h / 2 - t - .07)[i], f.P(a + .1, .04, y - h / 2 - t - .02)[i]))], BRASS, 0))

# ── hoistways
def stripes(s, x0, x1, z0, z1, y, w=.16):
    """Yellow and black round a landing, painted flat."""
    for a, b, c, d, ax in ((x0, x1, z0, z0 + w, 0), (x0, x1, z1 - w, z1, 0), (x0, x0 + w, z0 + w, z1 - w, 1), (x1 - w, x1, z0 + w, z1 - w, 1)):
        L = (b - a) if ax == 0 else (d - c); n = round(L / .22); qs = {0: [], 1: []}
        for i in range(n):
            p, q = L * i / n, L * (i + 1) / n; k = .5 * L / n; pts = [(a + p, y, c), (a + q, y, c), (a + min(L, q + k), y, d), (a + min(L, p + k), y, d)] if ax == 0 else [(a, y, c + p), (b, y, c + min(L, p + k)), (b, y, c + min(L, q + k)), (a, y, c + q)]; qs[i % 2].append((pts, (0, 1, 0)))
        s.small([sheet(l, m, 'stripe', sharp=180) for l, m in ((qs[0], 'M_o_yellow'), (qs[1], BLACK))])
def hoistway(s, sec, h, levels, top):
    """Bare steel: four posts, guides for car and weight, a ring at every floor, and on top what makes it go: motor, gear, brake, governor. The sheaves turn (src/convoy/hoistart.js)."""
    x, z = h['x'], h['z']; R = 1.6; i_ = h['id']; ceil = CAR[sec]['colliders'][1]; ym = top - .85; dx, dz = h['weight']; wx, wz = x + dx, z + dz
    for c in cols(sec, 'hoistframe'):
        if c['hoist'] != i_: continue
        x0, x1, y0, y1, z0, z1 = ext(c); g = 1 if x0 < x else -1; k = 1 if z0 < z else -1; X, Z = (x0 + x1) / 2, (z0 + z1) / 2; Y = lines_(y0, y1, (), 4)
        for a, b in zip(Y, Y[1:]): s.add(rbox(x0, x1, a, b, *sorted((Z - k * .08, Z - k * .055)), IRON, 0), rbox(*sorted((X - g * .08, X - g * .055)), a, b, z0, z1, IRON, 0))
        s.add(rbox(x0 - .04, x1 + .04, y0, y0 + .03, z0 - .04, z1 + .04, IRON, .006))
    side = 'z' if set(h['open']) & {'l', 'r'} else 'x'   # the car's guides stand on the sides nobody uses
    for g in (-1, 1):
        a = g * 1.5; s.add(rbox(*((x + a - .02, x + a + .02, HD + .05, ym, z - .05, z + .05) if side == 'x' else (x - .05, x + .05, HD + .05, ym, z + a - .02, z + a + .02)), STEEL, 0), rbox(*sorted((x + g * 1.52, x + g * 1.60)), HD + .05, ym, z - .09, z + .09, IRON, 0) if side == 'x' else rbox(x - .09, x + .09, HD + .05, ym, *sorted((z + g * 1.52, z + g * 1.60)), IRON, 0))
        ax = abs(dx) > abs(dz); hw, hd = LIFT['weight'][0] / 2, LIFT['weight'][2] / 2; b = (hw if ax else hd) + .1; s.add(rbox(*((wx + g * b - .025, wx + g * b + .025, HD, ym, wz - .04, wz + .04) if ax else (wx - .04, wx + .04, HD, ym, wz + g * b - .025, wz + g * b + .025)), STEEL, 0))
    for y in levels:   # rings: over the heads of one floor, under the slab of the next
        for g in (-1, 1): s.add(rbox(x - R - .06, x + R + .06, y - .36, y - .14, *sorted((z + g * R, z + g * (R + .05))), IRON, 0), rbox(*sorted((x + g * R, x + g * (R + .05))), y - .36, y - .14, z - R - .06, z + R + .06, IRON, 0))
    for y0, y1 in zip([HD, *levels], levels):   # braces on the guide sides, above the reach of anybody's head
        for g in (-1, 1):
            p = (lambda t, y: (x + g * R, y, z + t)) if side == 'x' else (lambda t, y: (x + t, y, z + g * R)); u, v = y0 + 2.45, y1 - .38
            if v - u > .5: s.add(hp.strut(p(-R, u), p(R, v), .05, .02, IRON, 0), hp.strut(p(R, u), p(-R, v), .05, .02, IRON, 0))
    # The machine: on two girders under the ceiling.
    for g in (-1, 1): s.add(hp.beam((x - R - .5, ym, z + g * .55), (x + R + .5, ym, z + g * .55), .16, .26, .025, IRON, 0), hp.beam((wx, ym - .2, wz + g * .3), (x, ym - .2, z + g * .3), .1, .16, .02, IRON, 0) if math.hypot(dx, dz) > 1 else hp.box((.1, .1, .1), at=(x, ym, z), mat=IRON))
    Y = ym + .13; s.add(rbox(x - 1.3, x + 1.3, Y, Y + .04, z - .7, z + .7, IRON, 0)); m = [hp.cyl(.24, .62, at=(x + .82, Y + .32, z), axis='x', mat=GREEN, verts=16, bevel=.03, seg=1), *[rbox(x + .55 + q * .13, x + .57 + q * .13, Y + .06, Y + .59, z - .26, z + .26, GREEN, 0) for q in range(5)], rbox(x + .5, x + 1.14, Y + .04, Y + .14, z - .2, z + .2, IRON, .01), hp.cyl(.05, .5, at=(x + .3, Y + .32, z), axis='x', mat=STEEL, verts=8, bevel=0), hp.box((.42, .5, .5), at=(x - .02, Y + .3, z), mat=GREEN, bevel=.05, seg=1), hp.cyl(.17, .1, at=(x + .38, Y + .32, z), axis='x', mat=BRASS, verts=14, bevel=0), hp.box((.09, .3, .44), at=(x + .38, Y + .22, z), mat='M_o_red', bevel=.02, seg=1)]; s.add(m)
    s.tag(f'sheave_{i_}_car', (x - .62, Y + .34, z), r=.3, axis='z' if side == 'x' and abs(dx) > abs(dz) else 'x'); s.tag(f'sheave_{i_}_weight', (wx, ym - .02, wz), r=.22, axis='z' if abs(dx) > abs(dz) else 'x')
    gx, gz = x + 1.32, z + .5; s.add(rbox(gx - .1, gx + .1, Y, Y + .3, gz - .1, gz + .1, IRON, .01)); s.node(f'JOINT_gov_{i_}', flyball((gx, Y + .3, gz), .42), (gx, Y + .3, gz), hoist=i_)
    f = Face(s, 'x', x + R + .05, 1) if 'r' in h['open'] or 'l' not in h['open'] and side == 'x' else Face(s, 'x', x - R - .05, -1)
    for F, a in ((Face(s, 'z', z + R + .05, 1), x + R - .2), (Face(s, 'z', z - R - .05, -1), x - R + .2)): F.box(a - .15, a + .15, 0, .012, HD + 1.62, HD + 2.06, IRON); s.small(sign(f'hoist_{i_}', F.P(a, .012, HD + 1.98), F.N, height=.16), sign('load', F.P(a, .012, HD + 1.76), F.N, height=.2)) 
def flyball(at, h, mat=BRASS):
    """A little governor: two balls on arms round a spindle."""
    x, y, z = at; o = [hp.cyl(h * .035, h, at=(x, y + h / 2, z), mat=STEEL, verts=6, bevel=0), hp.cyl(h * .1, h * .1, at=(x, y + h * .95, z), mat=mat, verts=8, bevel=0), hp.cyl(h * .1, h * .1, at=(x, y + h * .3, z), mat=mat, verts=8, bevel=0)]
    for g in (-1, 1): o += [tube([(x, y + h * .95, z), (x + g * h * .42, y + h * .58, z)], h * .025, mat, 4), tube([(x + g * h * .3, y + h * .7, z), (x, y + h * .3, z)], h * .02, mat, 4), hp.sphere(h * .13, at=(x + g * h * .45, y + h * .55, z), mat=mat, seg=8, rings=6)]
    return o
def pit(s, c, clear=True):
    """The landing under a hoist: a steel plate, flush, marked all round."""
    x0, x1, y0, _, z0, z1 = ext(c); floor_(s, x0, x1, z0, z1, y0 + .004, 'M_o_pit', .8); stripes(s, x0 + .02, x1 - .02, z0 + .02, z1 - .02, y0 + .008); X, Z = (x0 + x1) / 2, (z0 + z1) / 2
    s.small([rbox(X + a - .012, X + a + .012, y0 + .004, y0 + .012, z0 + .3, z1 - .3, IRON, 0) for a in (-.6, .6)], [hp.cyl(.16, .01, at=(X + a, y0 + .008, Z + b), mat=IRON, verts=14, bevel=0) for a in (-.6, .6) for b in (-.6, .6)])

def floorhatch(s, x, z, y, w=1.2):
    """Where a robot comes up: a steel lid in a brass frame, flush with the floor."""
    h = w / 2; s.add(sheet([([(x - h, y + .004, z - h), (x + h, y + .004, z - h), (x + h, y + .004, z + h), (x - h, y + .004, z + h)], (0, 1, 0))], 'M_o_pit', 'hatch')); s.add([rbox(a, b, y - .02, y + .010, c, d, BRASS, 0) for a, b, c, d in ((x - h, x + h, z - h, z - h + .05), (x - h, x + h, z + h - .05, z + h), (x - h, x - h + .05, z - h + .05, z + h - .05), (x + h - .05, x + h, z - h + .05, z + h - .05))]); s.small([rbox(x - h + .12 + .16 * i, x - h + .16 + .16 * i, y + .004, y + .009, z - h + .14, z + h - .14, STEEL, 0) for i in range(6)], [rbox(x + g * .38 - .07, x + g * .38 + .07, y + .004, y + .012, z - h + .02, z - h + .09, BRONZE, 0) for g in (-1, 1)])
def ceilhatch(s, x, z, y, w=1.2):
    """And where one drops from: two leaves under the ceiling, with a warning round them."""
    h = w / 2; s.add([rbox(a, b, y - .10, y + .02, c, d, IRON, 0) for a, b, c, d in ((x - h - .1, x + h + .1, z - h - .1, z - h), (x - h - .1, x + h + .1, z + h, z + h + .1), (x - h - .1, x - h, z - h, z + h), (x + h, x + h + .1, z - h, z + h))], [rbox(*sorted((x + g * .01, x + g * h)), y - .05, y - .02, z - h, z + h, 'M_o_grey', 0) for g in (-1, 1)], [rbox(x + g * h - .03, x + g * h + .03, y - .13, y - .09, z - .3, z + .3, 'M_o_yellow', 0) for g in (-1, 1)])

# ── doors
def portal(s, f, a, y, w, h, title=None, lamps=True, th=.34, sz=.42):
    """The frame of a big door: black stone, a brass line, the name of what lies behind, two of Head Office's own lamps."""
    W = w / 2
    for e in (-1, 1): f.box(*sorted((a + e * W, a + e * (W + th))), -.02, .09, y, y + h + th, 'M_o_black', .012); f.box(*sorted((a + e * (W + .02), a + e * (W + .05))), .085, .1, y, y + h + .03, BRASS)
    f.box(a - W, a + W, -.02, .09, y + h, y + h + th, 'M_o_black', .012); f.box(a - W - .05, a + W + .05, .085, .1, y + h + .02, y + h + .05, BRASS)
    if title: w_ = swidth(title, sz) / 2 + sz * .3; Y = y + h + th + .14 + sz * .65; f.box(a - w_, a + w_, 0, .035, Y - sz * .65, Y + sz * .65, 'M_o_black'); s.add(sign(title, f.P(a, .035, Y), f.N, height=sz, offset=.008))
    if lamps:
        for e in (-1, 1): p = f.P(a + e * (W + th / 2), .15, y + 2.3); q = f.P(a + e * (W + th / 2), .08, y + 2.3); s.add(rbox(*[c for i in range(3) for c in sorted((f.P(a + e * (W + th / 2) - .07, .08, y + 2.12)[i], f.P(a + e * (W + th / 2) + .07, .13, y + 2.48)[i]))], BRONZE, .01), hp.sphere(.075, at=p, scale=(1, 1.5, 1), mat='M_glow_ink', seg=8, rings=6)); s.light(f.P(a + e * (W + th / 2), .3, y + 2.3), 'ink', name=f'door_{"l" if e < 0 else "r"}', size=1.5, intensity=.9)
def leafs(s, name, c, seal=True):
    """A sliding door of two leaves: oak and bronze, seen from both sides. One node, named after its collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); o = []; X = (x0 + x1) / 2; o.append(wbox(x0, x1, y0, y1, z0 + .05, z1 - .05)); W = (x1 - x0) / 2
    for g in (-1, 1):
        F = (lambda a, b: tuple(sorted((z1 - a, z1 - b)))) if g > 0 else (lambda a, b: tuple(sorted((z0 + a, z0 + b))))
        for e in (-1, 1):
            B = lambda a, b, u, v, m, d=0.0, new=False: o.append(wbox(*sorted((X + e * a, X + e * b)), y0 + u, y0 + v, *F(d, .06), new=new, bevel=.008) if m == WOOD else rbox(*sorted((X + e * a, X + e * b)), y0 + u, y0 + v, *F(d, .06), m, .006)); H = y1 - y0
            B(.01, .13, 0, H, BRONZE); B(W - .13, W, 0, H, BRONZE); B(.13, W - .13, 0, .22, BRONZE); B(.13, W - .13, H - .16, H, BRONZE); B(.13, W - .13, H * .5 - .06, H * .5 + .06, BRONZE)
            for u, v in ((.3, H * .5 - .14), (H * .5 + .14, H - .24)): B(.22, W - .22, u, v, WOOD, .03, True)
            B(.05, .09, 1.0, 1.7, BRASS, -.045)
        if seal: o.append(sign('seal', (X, y0 + (y1 - y0) * .5, z1 if g > 0 else z0), (0, 0, g), height=1.0, offset=.014))
    return s.node(f'DYN_{name}', o, tuple(c['c']))
