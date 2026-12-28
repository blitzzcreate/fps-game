"""Number One Pit's kit: solid salt cut out of the colliders, timber, steel, belts, tubs, lamps, and the bake that lights them. Everything follows the colliders of layout.json.

Rock (class Rock) takes every salt box of a district (floors, ribs, roofs, pillars, benches) as one solid, finds by a flood fill from where the player stands which of its faces can be seen, cuts them into
cells and moves every corner by a field that depends on its place alone, so neighbouring faces stay joined; where one box runs into another the face runs on 0.15 m inside it. Floors stay level to 2 cm.
PSet.baked() writes the masks of src/convoy/pitmat.js: r occlusion, (PSet.live: g = 1, nothing baked) g the lamps that burn by themselves, b the lighting main (square roots of radiance of white / LAMP), a the variant (paint2, or attr 't_a').
Raw helpers come from convoy/kit.py, tkit.py (sheet, attr) and office/okit.py (the light bake); frames are a district's own, lowest floor at PD.
"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, p)) for p in ('..', '../convoy', '../office')]
import okit, kit, tkit, hp_lib as hp, bpy, math, random, json, time
import numpy as np
from scipy import ndimage as nd
from mathutils import Vector
from tkit import sheet, attr, lines_, ext, mesh, rbox, CAR, LAYOUT
from ykit import timber
PD, ST, BELT, ROOF = LAYOUT['pitY'], LAYOUT['storey'], LAYOUT['belt'], LAYOUT['roof']; CAR.update({c['id']: c for c in LAYOUT['cars6']}); SIGNS = json.load(open(f'{HERE}/pit_signs.json')); LAMP = 2.4
SALT, FLOOR, WOOD, RUBBER, DECAL = 'M_p_salt', 'M_p_floor', 'M_p_wood', 'M_p_belt', 'M_decal_p'; IRON, STEEL, BRIGHT, RUST, OXIDE, GREY, DARK, CREAM, YELLOW, BLACK, RUB, DUCT, BRASS = (f'M_p_{n}' for n in ('iron', 'steel', 'bright', 'rust', 'oxide', 'grey', 'dark', 'cream', 'yellow', 'black', 'rubber', 'duct', 'brass')); PLATE = 'M_glow_plate'
kit.ALIAS.clear(); kit.ALIAS.update({f'M_{a}': f'M_p_{b}' for a, b in dict(paint_white='cream', paint_grey='grey', paint_dark='dark', paint_yellow='yellow', paint_orange='oxide', paint_red='oxide', paint_teal='green', paint_green='green', steel='steel', steel_dark='iron', steel_clean='bright', rust='rust', galv='steel', rubber='rubber', brass='brass').items()})
okit.ALBEDO.clear(); okit.ALBEDO.update(M_p_salt=.62, M_p_floor=.42, M_p_wood=.2, M_p_belt=.12, M_p_black=.01, M_p_rubber=.05, M_dark=.01)
FAST = '--fast' in sys.argv; SOLID = {'deck', 'rib', 'roof', 'pillar', 'bench'}; LV = [PD + ST * i for i in range(4)]

def _lattice(seed, n=32): return np.random.default_rng(seed).uniform(-1, 1, (n, n, n)).astype(np.float32)
_L = [_lattice(i) for i in range(6)]
def noise(p, cell, k):
    """Smooth field, about -1..1, at points p (n, 3)."""
    return nd.map_coordinates(_L[k], (np.asarray(p, np.float32).reshape(-1, 3) / cell).T % 32, order=1, mode='grid-wrap') * 1.4
def jag(p, amp=(.085, .06, .085)): p = np.asarray(p, np.float32).reshape(-1, 3); return np.column_stack([(noise(p, 1.9, i) * .68 + noise(p + 7, .75, i + 3) * .46) * amp[i] for i in range(3)])

def wbox(x0, x1, y0, y1, z0, z1, new=False, bevel=0): return timber((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (0, 0, 0), WOOD, bevel, 0, new)
def beam(a, b, w=.16, h=.16, new=False):
    """Squared timber from a to b."""
    a, b = Vector(a), Vector(b); d = b - a; return timber((w, h, d.length), tuple((a + b) / 2), (math.degrees(math.asin(max(-1, min(1, d.y / d.length)))), math.degrees(math.atan2(-d.x, -d.z)), 0), WOOD, 0, 0, new)
def log(a, b, r=.13, v=8, new=False):
    """A round pole with its grain along it."""
    o = hp.between(a, b, lambda L: hp.cyl(r * 1.04, L, mat=WOOD, verts=v, bevel=0, r2=r * .94))[0]; a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = d.orthogonal().normalized(); t = d.cross(s); q = random.random() * 5; ra = r * math.tau
    me = o.data; A = [me.attributes.new(k, 'FLOAT', 'CORNER') for k in ('y_u', 'y_v', 'y_f')]
    for p in me.polygons:
        c = hp.CI @ p.center - a; w0 = math.atan2(c.dot(t), c.dot(s))
        for li in p.loop_indices:
            g = hp.CI @ me.vertices[me.loops[li].vertex_index].co - a; w = math.atan2(g.dot(t), g.dot(s)); w = w0 + (w - w0 + math.pi) % math.tau - math.pi; cap = len(p.vertices) > 4; A[0].data[li].value = (g.dot(s) if cap else w / math.tau * ra) + q; A[1].data[li].value = (g.dot(t) if cap else g.dot(d)) + q; A[2].data[li].value = 1
    if new: o['paint2'] = True
    return o
def tube(pts, r, mat=IRON, v=6, fillet=0.0): return hp.tube(pts, r, mat, v, fillet=fillet, caps=False)
def crumbs(o):
    for q in hp.flat([o]): q['paint2'] = True
    return o
fresh = crumbs
def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    keep, hp.DECALS = hp.DECALS, SIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, DECAL)
def swidth(name, h): r = SIGNS['rects'][name]; return h * r[2] / r[3]
def board(s, name, at, normal, height=.4, off=.13):
    """An enamel plate on two battens, clear of the rough salt behind it."""
    n = Vector(normal).normalized(); W = swidth(name, height); c = Vector(at) + n * off; yaw = math.degrees(math.atan2(n.x, n.z)); s.add(hp.box((W - .01, height - .01, .015), at=tuple(c), rot=(0, yaw, 0), mat=IRON, bevel=0)); s.add(hp.move([rbox(g * W * .34 - .03, g * W * .34 + .03, -height * .62, height * .62, -.12, -.008, IRON, 0) for g in (-1, 1)], at=tuple(c), rot=(0, yaw, 0))); s.small(sign(name, tuple(c + n * .009), tuple(n), height=height, offset=.003))

class PSet(okit.OSet):
    lamp_k = 1.0
    def __init__(s, sec=None): super().__init__(sec); s.own = []; s.main = []
    def split(s):
        if s.sec not in CAR: return kit.Set.split(s)
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little), ('soft', getattr(s, 'soft', []))):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; out.setdefault((k, min(n - 1, max(0, int((z / L + .5) * n)))), []).append(o)
        return [(f'{k}_{i}', o) for (k, i), o in sorted(out.items())]
    def light(s, at, color='white', name=None, dir=None, parent=None, watt=0, own=False, **x):
        kit.Set.light(s, at, color, name, dir, parent, **x)
        if watt: (s.own if own else s.main).append((tuple(at), watt, None, 0, .10))
    def export(s, path, samples=16, distance=3.2):
        keep = kit.refine; kit.refine = lambda *a, **k: None   # everything is cut finely enough by itself
        try: kit.Set.export(s, path, samples, distance)
        finally: kit.refine = keep
    def baked(s):
        t = time.time(); sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; keep = []
        for m in bpy.data.materials:
            b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            a = okit.ALBEDO.get(m.name, .25); keep += [(b.inputs[k], tuple(b.inputs[k].default_value) if k == 'Base Color' else b.inputs[k].default_value) for k in ('Base Color', 'Metallic', 'Emission Strength', 'Alpha')]; b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Emission Strength'].default_value = 0; b.inputs['Alpha'].default_value = 0 if m.name.startswith('M_decal') else 1
        w = sc.world; w.use_nodes = True; w.node_tree.nodes.clear(); bg = w.node_tree.nodes.new('ShaderNodeBackground'); out = w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], out.inputs[0]); n = 24 if FAST else 80; zero = {o: np.zeros(len(o.data.loops), np.float32) for o in meshes}
        def bake(lamps):
            if not lamps: return zero
            bg.inputs[1].default_value = 0; made = []
            for at, p, d, cone, r in lamps: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = p; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
            r = s._bake(meshes, n, {'DIRECT', 'INDIRECT'}); [bpy.data.objects.remove(o) for o in made]; return r
        main, own = bake(s.main), bake(s.own)
        for i, v in keep: i.default_value = v
        s._through(meshes, main, own); V = np.concatenate([main[o] for o in meshes]); print(f'[pkit] main: median {np.median(V):.3f}, 95% {np.percentile(V, 95):.3f}')
        tone = lambda x: s.lamp_k * .52 * (np.maximum(x, 0) / .5) ** .80   # lamps are pressed together a little, corners stay dark
        for o in meshes:
            me = o.data; k = len(me.loops); li = np.empty(k, np.int32); me.loops.foreach_get('vertex_index', li); nv = len(me.vertices); ca = me.color_attributes['masks']; me.color_attributes.active_color = ca; b = np.empty(k * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); ao = b[:, 0].copy(); ao[s.through[o]] = 1
            b[:, 2] = np.sqrt(np.clip(s._uncover(me, li, nv, tone(main[o]), ao) / LAMP, 0, 1)); b[:, 1] = np.sqrt(np.clip(s._uncover(me, li, nv, tone(own[o]), ao) / LAMP, 0, .96)) if s.own else 0; b[:, 0] = np.clip(.10 + .90 * s._uncover(me, li, nv, ao, ao), 0, 1)
            if s.live: b[:, 2] = 0; b[:, 1] = 1
            def layer(key):
                v = np.full(k, -1, np.float32); a = me.attributes.get(key)
                if a: a.data.foreach_get('value', v); me.attributes.remove(me.attributes[key])
                return v
            f = layer('y_f') > .5; u, v = layer('y_u'), layer('y_v')
            if f.any(): uv = np.empty(k * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[f, 0] = u[f]; uv[f, 1] = v[f]; me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
            mats = [m.name if m else '' for m in me.materials]
            if RUBBER in mats: mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); q = np.repeat(mi, lt) == mats.index(RUBBER); b[q, 3] = np.maximum(layer('t_a')[q], 0)
            ca.data.foreach_set('color', b.ravel())
        print(f'[pkit] light: {len(s.main)} + {len(s.own)} lamps, {time.time() - t:.1f}s')
    live = False   # for what is carried about: its lamps are not baked, the renderer lights it

# ── the salt
class Rock:
    """The solid salt of a district. holes: bays, [(x0, z0, x1, z1, y)], left out of the roof."""
    def __init__(r, s, sec, cell=.95, holes=(), openings=()):
        r.s, r.sec, r.cell, r.holes, r.openings = s, sec, cell, holes, openings; C = CAR[sec]; W, _, L = C['size']; r.box = [(c, ext(c)) for c in C['colliders'] if c['kind'] in SOLID and c['type'] == 'box' and not c.get('rx')]; top = max(e[3] for _, e in r.box); r.h = h = .2; r.o = np.array([-W / 2, -.2, -L / 2]); r.W, r.L = W, L
        n = [round(v / h) for v in (W, top + .4, L)]; G = [r.o[i] + h * (np.arange(n[i]) + .5) for i in range(3)]; solid = np.zeros(n, bool)
        for c, e in r.box: ix = [slice(*np.searchsorted(G[i], (e[2 * i] - 1e-6, e[2 * i + 1] + 1e-6))) for i in range(3)]; solid[tuple(ix)] = True
        r.solid = solid; lab, _ = nd.label(~solid); start = next(m for m in C['markers'] if m['type'] == 'checkpoint')['p']; i = [int((v - r.o[k]) / h) for k, v in enumerate((start[0], start[1] + 1.2, start[2]))]; r.air = lab == lab[tuple(i)]; r.near = nd.binary_dilation(r.air, iterations=1); r.n = n; r.lost = 0
    def seen(r, p, grid=None):
        i = [int(math.floor((v - r.o[k]) / r.h)) for k, v in enumerate(p)]; g = r.near if grid is None else grid; return all(0 <= i[k] < r.n[k] for k in range(3)) and bool(g[tuple(i)])
    def shift(r, P, walk):
        """Where the corners go. walk: they lie on something one walks on. Level with the district's ends, where the next one joins on."""
        P = np.asarray(P, np.float32); d = jag(P); fade = np.clip((r.L / 2 - np.abs(P[:, 2]) - .02) / .8, 0, 1)[:, None]; d[walk, 1] = d[walk, 1] * .22 - .012; return P + d * fade
    def build(r, skirt=True):
        cells = {}   # (material, piece) -> [(points, normal, walk, fresh)]
        L, np_ = r.L, 4 if r.L > 60 else 3; lat = lambda a, b, c: [v for v in np.arange(math.ceil(a / c) * c, b, c)]; ys = sorted({v for _, e in r.box for v in e[2:4]})
        for c, e in r.box:
            near = [q for k, q in r.box if k is not c and all(q[2 * i] < e[2 * i + 1] + .1 and q[2 * i + 1] > e[2 * i] - .1 for i in range(3))]; cut = []
            for i in range(3):
                a, b = e[2 * i], e[2 * i + 1]; ex = [a, b] + [v for q in near for v in (q[2 * i] + .15, q[2 * i + 1] - .15) if a < v < b] + ([v for h in r.holes for v in ((h[0], h[2]) if i == 0 else (h[1], h[3])) if a < v < b] if i != 1 and c['kind'] == 'roof' else [])
                if i == 1: ex += [v + g for v in ys for g in (-.15, .15) if a < v + g < b]
                if c['kind'] == 'pillar' and i != 1: ex += [a + .5, b - .5]
                ex = sorted(set(round(v, 3) for v in ex)); keep = [ex[0]]
                for v in ex[1:]:
                    if v - keep[-1] > .07 or v == ex[-1]: keep.append(v)
                cut.append(lines_(a, b, keep, r.cell))
            for ax in range(3):
                u, v = [i for i in range(3) if i != ax]
                for side in (0, 1):
                    f = e[2 * ax + side]; n = [0, 0, 0]; n[ax] = 1 if side else -1
                    if ax == 1 and not side and c['kind'] in ('deck', 'bench'): continue
                    for a, b in zip(cut[u], cut[u][1:]):
                        for g, h in zip(cut[v], cut[v][1:]):
                            m = [0, 0, 0]; m[u], m[v], m[ax] = (a + b) / 2, (g + h) / 2, f + n[ax] * .25
                            if not r.seen(m): continue
                            if ax == 1 and not side and any(k[0] - .01 < m[0] < k[2] + .01 and k[1] - .01 < m[2] < k[3] + .01 and abs(k[4] - f) < .05 for k in r.holes): continue
                            q = []; lap = lambda w, edge, d: r.seen([edge + d * .12 if i == w else f - n[ax] * .12 if i == ax else m[i] for i in range(3)], r.solid)   # another box goes on in the same plane: run on over the joint, or a crack shows between their two grids
                            A, B, G, H_ = (a - .15 if a == cut[u][0] and lap(u, a, -1) else a), (b + .15 if b == cut[u][-1] and lap(u, b, 1) else b), (g - .15 if g == cut[v][0] and lap(v, g, -1) else g), (h + .15 if h == cut[v][-1] and lap(v, h, 1) else h)
                            for x, y in ((A, G), (B, G), (B, H_), (A, H_)): p = [0, 0, 0]; p[u], p[v], p[ax] = x, y, f; q.append(tuple(p))
                            walk = ax == 1 and side; mat = FLOOR if walk else SALT; k = min(np_ - 1, max(0, int((m[2] / L + .5) * np_))); cells.setdefault((mat, k), []).append((q, n, c, m))
        walls = [w for (m, _), l in cells.items() if m == SALT for w in l if w[1][1] == 0]; tops = {tuple(round(v, 3) for v in p) for (m, _), l in cells.items() if m == FLOOR for q, *_ in l for p in q}
        for (mat, k), l in cells.items():
            idx, P = {}, []; F = []
            for q, n, c, _ in l:
                f = []
                for p in q:
                    key = tuple(round(v, 3) for v in p)
                    if key not in idx: idx[key] = len(P); P.append(p)
                    f.append(idx[key])
                a, b, d = (Vector(q[i]) for i in range(3)); F.append(tuple(f) if (b - a).cross(d - b).dot(Vector(n)) > 0 else tuple(f[::-1]))
            walk = np.array([key in tops for key in idx]); Q = r.shift(P, walk); Q = r.shape(np.array(P), Q); o = mesh([tuple(float(v) for v in p) for p in Q], F, mat, sharp=50); o.name = 'rock' if mat == SALT else 'ground'; r.s.add(o)
        r.count = sum(len(l) for l in cells.values()); print(f'[pkit] rock: {r.count} cells')
        if skirt: r.skirt(walls)
        return r
    def shape(r, P, Q):
        """Pillars: corners knocked off, and the robbed ones cut to waists. Only ever inwards."""
        for c, e in r.box:
            if c['kind'] != 'pillar': continue
            x0, x1, y0, y1, z0, z1 = e; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; w, d = (x1 - x0) / 2, (z1 - z0) / 2; on = (P[:, 0] > x0 - .01) & (P[:, 0] < x1 + .01) & (P[:, 2] > z0 - .01) & (P[:, 2] < z1 + .01) & (P[:, 1] > y0 - .3) & (P[:, 1] < y1 + .3); corner = on & (np.abs(np.abs(P[:, 0] - cx) - w) < .02) & (np.abs(np.abs(P[:, 2] - cz) - d) < .02); t = np.clip((P[:, 1] - y0) / (y1 - y0), 0, 1); k = c.get('robbed', 0)
            knock = .16 + .10 * noise(P, 1.3, 2); waist = k * .34 * np.sin(np.pi * np.clip((t - .08) / .84, 0, 1)) ** 1.4 * (1 + .35 * noise(P, 1.1, 4)); s = np.where(corner, knock, 0) + np.where(on, waist, 0)
            for a, m, h in ((0, cx, w), (2, cz, d)): Q[:, a] -= np.where(on, np.clip((P[:, a] - m) / h, -1, 1) * s, 0)
        return Q
    def skirt(r, walls):
        """Crumbs against the foot of the ribs, never more than 0.3 m out; and lumps that have come down."""
        L, np_ = r.L, 4 if r.L > 60 else 3; out, lumps = {}, {}; rr = random.Random(len(walls))
        for q, n, c, m in walls:
            y0 = min(p[1] for p in q); lev = next((v for v in LV if abs(v - y0) < .16), None)
            if lev is None or abs(m[2]) > L / 2 - .7 or abs(max(p[1] for p in q) - lev) < .3 or c.get('part') == 'shaft': continue
            if not r.seen((m[0] + n[0] * .1, lev + .3, m[2] + n[2] * .1), r.air) or not any(abs(e[3] - lev) < .02 and e[0] - .1 < m[0] + n[0] * .2 < e[1] + .1 and e[4] - .1 < m[2] + n[2] * .2 < e[5] + .1 for _, e in r.box): continue
            if any(h[0] < m[0] + n[0] * .3 < h[1] and h[2] < m[2] + n[2] * .3 < h[3] and abs(h[4] - lev) < .5 for h in r.openings): continue
            ax = 2 if n[0] else 0; a, b = min(p[ax] for p in q), max(p[ax] for p in q); k = min(np_ - 1, max(0, int((m[2] / L + .5) * np_))); w = Vector(n)
            def at(t, d, h): p = [m[0] - n[0] * .25, lev + h, m[2] - n[2] * .25]; p[ax] = t; return Vector(p) + w * d
            prof = []
            for t in (a, (a + b) / 2, b): g = float(noise([at(t, 0, 0)], 1.6, 1)[0] + .5 * noise([at(t, 0, 0)], .5, 4)[0]); s = max(0, min(1, .52 + .62 * g)); prof.append((t, .05 + .25 * s, .02 + .24 * s * s))
            for (t0, d0, h0), (t1, d1, h1) in zip(prof, prof[1:]):
                rows = [(lambda d, h: (d, .012)), (lambda d, h: (d * .55 + .02, h * .55 + .02)), (lambda d, h: (-.12, h + .03))]   # the middle row lies open, or the bake would find the whole of it dark
                for f, g in zip(rows, rows[1:]): out.setdefault(k, []).append(([tuple(at(t0, *f(d0, h0))), tuple(at(t1, *f(d1, h1))), tuple(at(t1, *g(d1, h1))), tuple(at(t0, *g(d0, h0)))], (w.x, .8, w.z)))
            for _ in range(rr.choice((0, 0, 1, 1, 2, 3))): lumps.setdefault(k, []).append((tuple(at(rr.uniform(a, b), rr.uniform(.05, .34), 0)), rr.uniform(.03, .10)))
        for k, l in out.items(): o = crumbs(sheet(l, FLOOR, 'crumbs', sharp=60)); o['paint2'] = True; r.s.add(o)
        for k, l in lumps.items(): r.s.small(rubble(l, k))
def rubble(items, seed=1, mat=SALT, squash=.75):
    """Broken salt, all of it one mesh: [(where it lies, radius)]."""
    rr = random.Random(seed); vs, fs = [], []; T = [(0, 1, 0), (.94, .33, 0), (.29, .33, .89), (-.76, .33, .55), (-.76, .33, -.55), (.29, .33, -.89), (.76, -.33, .55), (-.29, -.33, .89), (-.94, -.33, 0), (-.29, -.33, -.89), (.76, -.33, -.55), (0, -1, 0)]; I = [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4), (0, 1, 5), (1, 2, 6), (2, 3, 7), (3, 4, 8), (4, 5, 9), (5, 1, 10), (6, 2, 7), (7, 3, 8), (8, 4, 9), (9, 5, 10), (10, 1, 6)]
    for (x, y, z), r in items:
        k = len(vs); a = rr.uniform(0, 6.3); c, s = math.cos(a), math.sin(a); sx, sy, sz = rr.uniform(.8, 1.35), rr.uniform(.6, 1) * squash, rr.uniform(.7, 1.1)
        for p in T: j = rr.uniform(.72, 1.2) * r; u, v, w = p[0] * j * sx, p[1] * j * sy, p[2] * j * sz; vs.append((x + u * c - w * s, y + v + r * sy * .55, z + u * s + w * c))
        fs += [tuple(k + i for i in f) for f in I]
    return fresh(mesh(vs, fs, mat, sharp=12))

# ── bays
def slab(s, sec, b):
    """The piece of roof that will come down: loose all round, a little lower than the rest, and above it the hole it leaves. JOINT_bay_<id>: pitart.js lets it fall."""
    x0, z0, x1, z1 = b['rect']; y = b['roof']; g = .07; X, Z = lines_(x0 + g, x1 - g, (), 1.0), lines_(z0 + g, z1 - g, (), 1.0); nx, nz = len(X), len(Z); low = y - .05; P = [(a, low, c) for c in Z for a in X]; J = jag(P, (.05, .045, .05)); vs = [(p[0] + j[0] * .4, p[1] + j[1] - .03, p[2] + j[2] * .4) for p, j in zip(P, J)]; I = lambda i, j: j * nx + i
    fs = [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for j in range(nz - 1) for i in range(nx - 1)]; ring = [I(i, 0) for i in range(nx)] + [I(nx - 1, j) for j in range(1, nz)] + [I(i, nz - 1) for i in range(nx - 2, -1, -1)] + [I(0, j) for j in range(nz - 2, 0, -1)]; k = len(vs); vs += [(vs[i][0], y + .30, vs[i][2]) for i in ring]; m = len(ring); fs += [(ring[(i + 1) % m], ring[i], k + i, k + (i + 1) % m) for i in range(m)]
    o = mesh(vs, fs, SALT, sharp=30); s.node(f'JOINT_bay_{b["id"]}', [o], ((x0 + x1) / 2, y, (z0 + z1) / 2))
    top = y + .46; X, Z = lines_(x0, x1, (), 1.25), lines_(z0, z1, (), 1.25); q = [([(a, top, c), (d, top, c), (d, top, e), (a, top, e)], (0, -1, 0)) for a, d in zip(X, X[1:]) for c, e in zip(Z, Z[1:])]
    for a, n in ((x0, 1), (x1, -1)): q += [([(a, y - .06, c), (a, y - .06, e), (a, top, e), (a, top, c)], (n, 0, 0)) for c, e in zip(Z, Z[1:])]
    for c, n in ((z0, 1), (z1, -1)): q += [([(a, y - .06, c), (d, y - .06, c), (d, top, c), (a, top, c)], (0, 0, n)) for a, d in zip(X, X[1:])]
    f = .26; u = y + .10; q += [([(a, u, c), (d, u, c), (d, u, e), (a, u, e)], (0, -1, 0)) for a, d, c, e in ((x0 - f, x0, z0 - f, z1 + f), (x1, x1 + f, z0 - f, z1 + f), (x0, x1, z0 - f, z0), (x0, x1, z1, z1 + f))]   # behind the broken edge of the roof, or one sees past it
    o = fresh(sheet(q, SALT, 'hole')); me = o.data
    for v in me.vertices: p = hp.CI @ v.co; d = jag([tuple(p)], (.0, .10, .0))[0]; v.co = hp.P((p.x, p.y + (d[1] if p.y > y + .3 else 0), p.z))
    s.add(o)
def prop(s, sec, b, i, steel=False):
    """What holds it. DYN_<prop> stands at its collider; PLATE_<prop> is the lit yield plate, PLATEOFF_<prop> what is left when it is struck or locked."""
    n = b['props'][i]; c = tkit.col(sec, n); x, y0, y1, z = c['c'][0], c['c'][1] - c['s'][1] / 2, c['c'][1] + c['s'][1] / 2, c['c'][2]; H = y1 - y0; X0, Z0, X1, Z1 = b['rect']; cx, cz = (X0 + X1) / 2, (Z0 + Z1) / 2; al = 'x' if z > Z1 or z < Z0 else 'z'; d = (1 if cz > z else -1) if al == 'x' else (1 if cx > x else -1); rr = random.Random(n); o = []
    top = y1 - .09; T = (lambda a, u, v: (x + a, u, z + v * d)) if al == 'x' else (lambda a, u, v: (x + v * d, u, z + a))   # a: along the edge of the bay, v: in under it
    lo = -min(1.9, (x - X0) if al == 'x' else (z - Z0)) - .0; hi = min(1.9, (X1 - x) if al == 'x' else (Z1 - z)); lo, hi = max(lo, -1.9), max(hi, .2)
    if steel:   # a hydraulic leg in three lengths
        a, e = y0 + H * .46, y0 + H * .74; o += [hp.lathe([(.0, 0), (.27, 0), (.27, .05), (.15, .12), (.15, .16)], at=(x, y0, z), mat=IRON, verts=12), hp.cyl(.135, a - y0 - .1, at=(x, (a + y0 + .1) / 2, z), mat=OXIDE, verts=12, bevel=0), hp.cyl(.155, .16, at=(x, a, z), mat=IRON, verts=12, bevel=.015, seg=1), hp.cyl(.105, e - a, at=(x, (a + e) / 2, z), mat=BRIGHT, verts=10, bevel=0), hp.cyl(.125, .12, at=(x, e, z), mat=IRON, verts=10, bevel=.01, seg=1), hp.cyl(.075, top - .16 - e, at=(x, (top - .16 + e) / 2, z), mat=BRIGHT, verts=10, bevel=0), hp.lathe([(.08, -.20), (.10, -.14), (.24, -.05), (.24, .0), (0, .0)], at=(x, top - .1, z), mat=IRON, verts=10)]
        for h in (y0 + .55, y0 + 2.3, a - .5): o.append(hp.cyl(.147, .05, at=(x, h, z), mat=IRON, verts=12, bevel=0))
        o += [hp.box((.10, .16, .10), at=T(.17, y0 + .62, 0), mat=YELLOW, bevel=.01, seg=1), tube([T(.17, y0 + .7, 0), T(.24, y0 + 1.6, .02), T(.16, a - .1, 0)], .014, RUB, 5)]
        p, q = T(lo, top - .07, -.08), T(hi, top + .10, .10); o.append(rbox(*[v for k in range(3) for v in sorted((p[k], q[k]))], IRON, .015))
        for a in (lo * .6, hi * .6): p, q = T(a - .07, top - .02, .10), T(a + .07, top + .07, 1.5); o.append(rbox(*[v for k in range(3) for v in sorted((p[k], q[k]))], IRON, 0))
    else:   # a pole, a wedge under a head tree, two bars reaching in under the slab
        r = .135; o += [log((x + rr.uniform(-.02, .02), y0 + .05, z), (x, top - .21, z), r, 9), *[wbox(x - .17, x + .17, y0, y0 + .06, z - .17, z + .17, new=True)], *[hp.cyl(r * 1.10, .05, at=(x, h, z), mat=IRON, verts=9, bevel=0) for h in ([y0 + .35, top - .5] + ([y0 + H * .5] if H > 5 else []))]]
        p, q = T(lo, top - .12, -.11), T(hi, top + .06, .11); o.append(wbox(*[v for k in range(3) for v in sorted((p[k], q[k]))])); p, q = T(-.2, top - .21, -.09), T(.2, top - .12, .09); o.append(wbox(*[v for k in range(3) for v in sorted((p[k], q[k]))], new=True))
        for a in (lo * .72, hi * .72): o.append(log(T(a, top - .01, -.12), T(a * .94, top - .03, min(3.2, .62 * ((Z1 - Z0) if al == 'x' else (X1 - X0)))), .075, 6))
    root = s.node(f'DYN_{n}', hp.flat(o), tuple(c['c'])); py = y0 + ROOF['plate']; w = .175; h = .23; lit = []; dead = []
    for a in range(4):
        q = lambda mat, d0, d1, w_, h_: hp.move([rbox(-w_, w_, py - h_, py + h_, d0, d1, mat, 0)], at=(x, 0, z), rot=(0, a * 90, 0))
        lit += q(PLATE, w + .004, w + .010, w - .03, h - .035); dead += q(DARK, w - .01, w + .003, w - .03, h - .035); o2 = q(IRON, w - .035, w, w, h); o2 += hp.move([rbox(-.012, .012, py - h + .05, py + h - .05, w + .010, w + .014, DARK, 0), rbox(-w + .05, w - .05, py - .012, py + .012, w + .010, w + .014, DARK, 0)], at=(x, 0, z), rot=(0, a * 90, 0)); dead += o2
    s.node(f'PLATEOFF_{n}', dead, (x, py, z), parent=root); g = s.node(f'PLATE_{n}', lit, (x, py, z), parent=root); s.light((x, py, z), 'amber', name=f'plate_{n}', size=1.0, intensity=.42)

# ── what stands about
def crib(s, c):
    """Timber stacked crosswise up to the roof, round a dark core that stops a shot."""
    x0, x1, y0, y1, z0, z1 = ext(c); h = .2; n = round((y1 - y0) / h); h = (y1 - y0) / n; w = .22; rr = random.Random(c['name'] + str(y1)); s.add(rbox(x0 + .2, x1 - .2, y0, y1, z0 + .2, z1 - .2, BLACK, 0))
    for i in range(n):
        a, b = y0 + h * i + .004, y0 + h * (i + 1) - .004; j = lambda: rr.uniform(-.03, .03)
        for g in (0, 1):
            p = g * (x1 - x0 - w - .06) + .03 + j() * .5; s.add(wbox(*((x0 + p, x0 + p + w, a, b, z0 + max(0, j()), z1 - max(0, j())) if i % 2 else (x0 + max(0, j()), x1 - max(0, j()), a, b, z0 + p, z0 + p + w)), new=rr.random() < .16))
def baulks(s, c):
    """A low stack of timber waiting to be used: cover."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = x1 - x0 > z1 - z0; L, W = (x1 - x0, z1 - z0) if ax else (z1 - z0, x1 - x0); rr = random.Random(c['name']); n, m = 4, 4; h = (y1 - y0) / n; w = W / m; o = [rbox(-L / 2 + .3, L / 2 - .3, 0, y1 - y0 - .1, -W / 2 + .1, W / 2 - .1, BLACK, 0)]
    for i in range(n):
        for k in range(m): d = rr.uniform(0, .10); o.append(wbox(-L / 2 + d, L / 2 - rr.uniform(0, .10), h * i + .004, h * (i + 1) - .004, -W / 2 + w * k + .006, -W / 2 + w * (k + 1) - .006, new=rr.random() < .3))
    o += [rbox(a - .025, a + .025, 0, y1 - y0 + .006, -W / 2 - .008, W / 2 + .008, IRON, 0) for a in (-L * .32, L * .32)]; s.add(hp.move(o, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, 0 if ax else 90, 0)))
def tub(s, c):
    """A mine tub on its wheels, full or half full of salt that nobody fetched."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = x1 - x0 > z1 - z0; L, W = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0); H = y1 - y0; l, w = L / 2, W / 2; rr = random.Random(c['name'] + str(x0)); mat = rr.choice((OXIDE, RUST, GREY)); full = rr.random() < .7; ins = .05
    P = lambda a, b, h: [(-a, h, -b), (a, h, -b), (a, h, b), (-a, h, b)]; rings = [P(l - .30, w - .2, .30), P(l - .02, w - .02, .62), P(l - .02, w - .02, H - .04), P(l - ins, w - ins, H - .04), P(l - ins - .02, w - ins - .02, H * (.80 if full else .5))]; vs = [p for r in rings for p in r]; fs = [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for k in range(4) for i in range(4)] + [(0, 3, 2, 1)]
    o = [mesh(vs, [f[::-1] for f in fs], mat, fix=False, sharp=20), rbox(-l, l, H - .07, H, -w, -w + .06, IRON, 0), rbox(-l, l, H - .07, H, w - .06, w, IRON, 0), rbox(-l, -l + .06, H - .07, H, -w + .06, w - .06, IRON, 0), rbox(l - .06, l, H - .07, H, -w + .06, w - .06, IRON, 0), rbox(-l + .1, l - .1, .22, .32, -.28, .28, DARK, 0)]
    o += [rbox(a - .03, a + .03, .5, H - .07, g * w - .012, g * w + .012, IRON, 0) for a in (-l * .5, 0, l * .5) for g in (-1, 1)] + [hp.cyl(.17, .07, at=(a, .17, g * .33), axis='z', mat=IRON, verts=12, bevel=0) for a in (-l * .52, l * .52) for g in (-1, 1)] + [rbox(g * l - .04, g * l + .04, .24, .34, -.06, .06, IRON, 0) for g in (-1, 1)]
    nx, nz = 5, 4; h0 = H * (.80 if full else .5) - .01; hv = [(-l + ins + .02 + (2 * l - 2 * ins - .04) * i / nx, h0 + (0 if i in (0, nx) or j in (0, nz) else rr.uniform(.06, .22) * (1 if full else .6)), -w + ins + .02 + (2 * w - 2 * ins - .04) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; o.append(fresh(mesh(hv, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], SALT, sharp=20)))
    s.add(hp.move(o, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, 0 if ax else 90, 0)))
def arch(s, c):
    """Steel set: two legs and a bow, wedged against the salt with blocks."""
    x0, x1, y0, y1, z0, z1 = ext(c); z = (z0 + z1) / 2; a = .13; r = .9; X0, X1 = x0 + a, x1 - a; Y = y1 - .10; path = [(X0, y0, z), (X0, Y - r, z)] + [(X0 + r - r * math.cos(t), Y - r + r * math.sin(t), z) for t in (math.pi / 8 * i for i in range(1, 4))] + [(X0 + r, Y, z), (X1 - r, Y, z)] + [(X1 - r + r * math.sin(t), Y - r + r * math.cos(t), z) for t in (math.pi / 8 * i for i in range(1, 4))] + [(X1, Y - r, z), (X1, y0, z)]
    prof = [(-.07, -.075), (.07, -.075), (.07, -.05), (.018, -.045), (.018, .045), (.07, .05), (.07, .075), (-.07, .075), (-.07, .05), (-.018, .045), (-.018, -.045), (-.07, -.05)]; s.add(kit.sweep([Vector(p) for p in path], prof, RUST, closed_prof=True, up=(0, 0, 1), sharp=30))
    for x, g in ((X0, -1), (X1, 1)): s.add(rbox(x - .11, x + .11, y0, y0 + .03, z - .12, z + .12, IRON, 0), [wbox(*sorted((x + g * .06, x + g * .24)), h, h + .13, z - .09, z + .09, new=True) for h in (y0 + 1.1, y0 + 2.4)], rbox(x - .09, x + .09, Y - r - .22, Y - r + .10, z - .09, z + .09, IRON, 0))
    for i in range(max(2, round((x1 - x0) / 1.5))): x = X0 + .8 + (X1 - X0 - 1.6) * (i + .5) / max(2, round((x1 - x0) / 1.5)); s.add(wbox(x - .15, x + .15, Y + .06, y1 + .08, z - .1, z + .1))
def duct(s, c, seg=1.5):
    """Ventilation: canvas on steel rings, sagging a little between its hangers."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = x1 - x0 > z1 - z0; a0, a1 = (x0, x1) if ax else (z0, z1); m = (z0 + z1) / 2 if ax else (x0 + x1) / 2; r = min(y1 - y0, (z1 - z0) if ax else (x1 - x0)) / 2; y = (y0 + y1) / 2; n = max(1, round((a1 - a0) / seg)); T = lambda a, u, v: (a, y + u, m + v) if ax else (m + v, y + u, a); V = 10; vs, fs = [], []
    for i in range(n + 1):
        for d, k in (((-.05, 1), (.05, 1)) if 0 < i < n else ((0, 1),)): vs += [T(a0 + (a1 - a0) * i / n + d, r * k * math.sin(math.tau * j / V), r * k * math.cos(math.tau * j / V)) for j in range(V)]
        if i < n: vs += [T(a0 + (a1 - a0) * (i + .5) / n, r * .86 * math.sin(math.tau * j / V) - .05, r * .90 * math.cos(math.tau * j / V)) for j in range(V)]
    R = len(vs) // V; fs = [(i * V + j, i * V + (j + 1) % V, (i + 1) * V + (j + 1) % V, (i + 1) * V + j) for i in range(R - 1) for j in range(V)]; s.add(mesh(vs, fs, DUCT, fix=True, sharp=50))
    for i in range(n + 1): a = a0 + (a1 - a0) * i / n; s.small(hp.move([hp.torus(r + .012, .016, at=(0, 0, 0), axis='x' if ax else 'z', mat=IRON, seg=10, sides=4)], at=T(a, 0, 0))); s.small([tube([T(a, r * .5, g * r * .9), T(a, .62 + r, g * r * .4)], .007, IRON, 3) for g in (-1, 1)])
def steps(s, c):
    """Steep steps between two levels: baulks on two timber strings."""
    za, ya, zb, yb = c['run']; X = c['c'][0]; w = c['s'][0]; n = 16; dz, dy = (zb - za) / n, (yb - ya) / n; sg = 1 if zb > za else -1; rr = random.Random(4)
    for i in range(n): z, y = za + dz * i, ya + dy * (i + 1); s.add(wbox(X - w / 2 + .06, X + w / 2 - .06, y - .075, y, *sorted((z - sg * .03, z + dz + sg * .03)), new=rr.random() < .2))
    for e in (-1, 1): x = X + e * (w / 2 - .04); s.add(beam((x, ya - .06, za - sg * .02), (x, yb - .26, zb - sg * .05), .08, .26)); s.add([beam((x, ya, za + dz * .5), (x, ya + 1.05, za + dz * .5), .07, .07), beam((x, yb - .3, zb - dz * .5), (x, yb + .95, zb - dz * .5), .07, .07)]); s.add(tube([(x, ya + 1.02, za + dz * .5), (x, yb + .92, zb - dz * .5)], .022, IRON, 6))
def lampbox(s, c, normal, title, amber=False, name=None):
    """A cast box with a throw lever, on the salt or on a post. JOINT_lever_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); n = Vector(normal); X, Y, Z = (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2; s.add(rbox(x0 + .02, x1 - .02, max(y0, y1 - .82) + .02, y1 - .02, z0 + .02, z1 - .02, OXIDE if not amber else GREY, .03)); f = lambda a, u, d: tuple(Vector((X, Y0 + u, Z)) + Vector((n.z, 0, -n.x)) * a + n * (d + (abs(n.x) * (x1 - x0) + abs(n.z) * (z1 - z0)) / 2 - .02)); Y0 = y1 - .4; yaw = math.degrees(math.atan2(n.x, n.z)); W = (z1 - z0) if abs(n.x) > .5 else (x1 - x0)
    if y1 - y0 > 1: s.add(rbox(X - .07, X + .07, y0, y1 - .7, Z - .07, Z + .07, IRON, .01), rbox(X - .17, X + .17, y0, y0 + .03, Z - .17, Z + .17, IRON, 0))
    s.small(sign(title, f(0, .27, .0), normal, height=min(.13, (W - .08) / swidth(title, 1)), offset=.006)); s.add(hp.move([rbox(-W * .33, W * .33, -.30, .16, 0, .03, DARK, .008)], at=f(0, 0, 0), rot=(0, yaw, 0)))
    if amber: s.add(hp.move([rbox(-W * .28, W * .28, -.25, .11, .03, .036, PLATE, 0), rbox(-.012, .012, -.23, .09, .036, .04, DARK, 0)], at=f(0, 0, 0), rot=(0, yaw, 0))); s.light(f(0, -.07, .08), 'amber', name=f'switch_{name}', size=1.4, intensity=.6)
    s.node(f'JOINT_lever_{name}', hp.move([rbox(-.02, .02, -.02, .26, .06, .09, BRIGHT, 0), hp.sphere(.04, at=(0, .28, .075), mat=YELLOW if amber else RUB, seg=8, rings=5), hp.cyl(.05, .08, at=(0, 0, .06), axis='z', mat=IRON, verts=8, bevel=0)], at=f(W * .5 - .02, -.05, 0), rot=(0, yaw, 0)), f(W * .5 - .02, -.05, 0), axis=[round(v, 3) for v in n]); s.add(tube([f(-W * .3, .4, -.1), f(-W * .3, 1.6, -.12)], .02, IRON, 5))
def lamp(s, sec, m, i, own):
    """A lamp of the main under the roof: a cage and a cord. The bulb is pitart.js's (BULB_<n>), so that it goes out."""
    x, y, z = m['p']; roof = 99
    for k in np.arange(y, y + 6, .05):
        if any(e[0] < x < e[1] and e[2] < k < e[3] and e[4] < z < e[5] for e in SOLIDS[sec]): roof = k; break
    roof = roof if roof < 90 else y + .4; s.small(tube([(x, y + .12, z), (x, roof + .05, z)], .011, RUB, 4), hp.lathe([(.03, .16), (.06, .12), (.17, .02), (.178, .0), (.06, .10)], at=(x, y, z), mat=OXIDE if own else 'M_p_green', verts=10), [tube([(x + math.cos(t) * .085, y + .01, z + math.sin(t) * .085), (x + math.cos(t) * .07, y - .13, z + math.sin(t) * .07), (x, y - .17, z)], .006, IRON, 3) for t in (0, 2.09, 4.19)])
    s.tag(f'BULB_{"own_" if own else ""}{i}', (x, y - .06, z), steady=int(own)); s.light((x, y - .12, z), 'white', name=f'{"own" if own else "main"}_{i}', size=1.7, intensity=.8, watt=s.watt * (.5 if own else 1), own=own)
SOLIDS = {c['id']: [ext(k) for k in c['colliders'] if k['kind'] in SOLID and not k.get('rx')] for c in LAYOUT['cars6']}
def cable(s, pts, hooks=2.6, r=.018, mat=RUB):
    """Lighting cable on hooks: a sag between every two."""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b); n = max(1, round((b - a).length / hooks)); P = [a.lerp(b, i / n) for i in range(n + 1)]; line = [P[0]]
        for p, q in zip(P, P[1:]): line += [p.lerp(q, .5) - Vector((0, .13, 0)), q]
        s.small(tube([tuple(p) for p in line], r, mat, 4)); s.small([hp.box((.05, .10, .05), at=tuple(p), mat=IRON, bevel=0) for p in P])
def bolts(s, sec, x0, x1, z0, z1, y, step=1.7, skip=()):
    """Roof bolts: a plate and a nut each. Where nobody bolted the roof there is a bay."""
    rr = random.Random(int(x0 * 7 + z0)); P = []
    for i in range(int((x1 - x0) / step)):
        for j in range(int((z1 - z0) / step)):
            x, z = x0 + step * (i + .5) + rr.uniform(-.1, .1), z0 + step * (j + .5) + rr.uniform(-.1, .1)
            if any(q[0] - .25 < x < q[2] + .25 and q[1] - .25 < z < q[3] + .25 for q in skip) or not any(abs(e[2] - y) < .02 and e[0] < x < e[1] and e[4] < z < e[5] for e in SOLIDS[sec]) or any(e[0] - .15 < x < e[1] + .15 and e[4] - .15 < z < e[5] + .15 and e[2] < y - .1 < e[3] for e in SOLIDS[sec]): continue
            P.append((x, z))
    vs, fs = [], []
    for x, z in P:
        d = float(jag([(x, y, z)])[0][1]); h = y + d - .012
        for w, a, b in ((.11, h + .05, h - .008), (.028, h - .008, h - .05)): k = len(vs); vs += [(x + p * w, a, z + q * w) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x + p * w, b, z + q * w) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fs += [(k + 4, k + 5, k + 6, k + 7)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
    if vs: s.small(mesh(vs, fs, STEEL, fix=False))
def track(s, pts, y, gauge=.62):
    """Narrow rails half sunk in the salt; lower than a doorstep."""
    pts = [Vector((x, 0, z)) for x, z in pts]
    for a, b in zip(pts, pts[1:]):
        d = (b - a).normalized(); n = Vector((-d.z, 0, d.x)); L = (b - a).length; [s.add(hp.between(a + n * g * gauge / 2 + Vector((0, y + .012, 0)), b + n * g * gauge / 2 + Vector((0, y + .012, 0)), lambda l: hp.box((.05, l, .045), mat=STEEL, bevel=0))) for g in (-1, 1)]; k = max(1, int(L / .8))
        for i in range(k): p = a + d * (L * (i + .5) / k); s.small(timber((1.0, .05, .16), (p.x, y - .008, p.z), (0, math.degrees(math.atan2(-n.z, n.x)), 0), WOOD, 0))
def hatch(s, x, z, y):
    """A manhole over a drain, flush with the floor: they come out of it."""
    s.add(rbox(x - .6, x + .6, y - .02, y + .022, z - .6, z + .6, IRON, 0), [rbox(x - .52 + .35 * i, x - .52 + .35 * i + .30, y + .02, y + .034, z - .52, z + .52, RUST, 0) for i in range(3)], [rbox(x + g * .3 - .06, x + g * .3 + .06, y + .034, y + .046, z + .42, z + .5, STEEL, 0) for g in (-1, 1)])
def roofhole(s, x, z, y):
    """An old raise in the roof, framed with timber, black inside."""
    w = .62; yy = y - .02; s.add(sheet([([(x - w, yy - .10, z - w), (x + w, yy - .10, z - w), (x + w, yy - .10, z + w), (x - w, yy - .10, z + w)], (0, -1, 0))], BLACK, 'hole')); s.add([wbox(x - w - .12, x + w + .12, yy - .22, yy + .1, *sorted((z + g * w, z + g * (w + .14)))) for g in (-1, 1)], [wbox(*sorted((x + g * w, x + g * (w + .14))), yy - .20, yy + .1, z - w, z + w) for g in (-1, 1)])

# ── belts
def conveyor(s, sec, b, idx):
    """The belt on its trestle: rubber that runs (its number in t_a), idlers, steel sides with holes, legs, and what has been spilt under it."""
    cs = [c for c in tkit.cols(sec, 'belt') if c['belt'] == b['id']]; h = b['w'] / 2; y = b['y']; y0 = y - BELT['top']; out = []
    for c in cs:
        dx, dz = c['along']; x0, x1, _, _, z0, z1 = ext(c); L = (x1 - x0) if dx else (z1 - z0); a = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2)) - Vector((dx, 0, dz)) * L / 2; D, N = Vector((dx, 0, dz)), Vector((-dz, 0, dx)); T = lambda t, n_, u: tuple(a + D * t + N * n_ + Vector((0, u, 0))); B = lambda t0, t1, n0, n1, u0, u1, mat, bev=0: rbox(*[v for k in range(3) for v in sorted((T(t0, n0, u0)[k], T(t1, n1, u1)[k]))], mat, bev)
        cut = lines_(0, L, (), 1.6); w = [-h + .09, -h * .5, 0, h * .5, h - .09]; q = [([T(p, u, y), T(r, u, y), T(r, v, y), T(p, v, y)], (0, 1, 0)) for p, r in zip(cut, cut[1:]) for u, v in zip(w, w[1:])] + [([T(p, u, y - .30), T(r, u, y - .30), T(r, v, y - .30), T(p, v, y - .30)], (0, 1, 0)) for p, r in zip(cut, cut[1:]) for u, v in ((-h + .12, h - .12),)]
        o = sheet(q, RUBBER, 'belt', sharp=60); f0 = lambda p: Vector(p) - a; okit.setuv(o, lambda p, n: (f0(p).dot(N) + h, -f0(p).dot(D))); attr(o, 't_a', idx / 8 + .01); s.add(o)
        for g in (-1, 1):
            s.add(B(0, L, g * h, g * (h - .085), y - .13, y + .012, GREY)); s.add(B(0, L, g * (h - .02), g * (h - .05), y - .5, y - .4, IRON)); n = max(1, round(L / 1.5))
            for i in range(n + 1): t = min(L - .05, max(.05, L * i / n)); s.add(B(t - .05, t + .05, g * h, g * (h - .08), y0, y - .13, RUST))
        s.add(B(0, L, -h + .20, h - .20, y0, y - .33, BLACK)); n = max(1, round(L / 1.5))   # dark under it, and nobody shoots through
        for i in range(n): t = L * (i + .5) / n; s.small(hp.between(T(t, -h + .1, y - .075), T(t, h - .1, y - .075), lambda l: hp.cyl(.06, l, mat=IRON, verts=7, bevel=0))); s.small([B(t - .03, t + .03, g * (h + .005), g * (h - .04), y - .11, y - .04, BRIGHT) for g in (-1, 1)])
        rr = random.Random(sec + b['id']); s.small(rubble([(T(rr.uniform(.3, L - .3), rr.choice((-1, 1)) * (h + rr.uniform(.02, .3)), y0), rr.uniform(.03, .09)) for _ in range(int(L * 1.4))], 3))
        k = max(1, round(L / 1.2)); g_ = [(t, .5 + .5 * float(noise([T(t, 0, 0)], 1.4, 2)[0])) for t in (L * i / k for i in range(k + 1))]
        for g in (-1, 1): s.add(crumbs(sheet([([T(t0, g * f(r0)[0], y0 + f(r0)[1]), T(t1, g * f(r1)[0], y0 + f(r1)[1]), T(t1, g * e(r1)[0], y0 + e(r1)[1]), T(t0, g * e(r0)[0], y0 + e(r0)[1])], (N.x * g, .8, N.z * g)) for (t0, r0), (t1, r1) in zip(g_, g_[1:]) for f, e in (((lambda r: (h + .06 + .24 * r, .012)), (lambda r: (h + .03 + .08 * r, .03 + .13 * r))), ((lambda r: (h + .03 + .08 * r, .03 + .13 * r)), (lambda r: (h - .12, .05 + .22 * r))))], FLOOR, 'spill', sharp=60)))
        out.append((a, D, N, L))
    return out
def drum(s, p, D, N, y, h=.9):
    """The end of a belt goes round a drum."""
    p = Vector(p); s.add(hp.between(p - N * (h - .1) + Vector((0, y - .16, 0)), p + N * (h - .1) + Vector((0, y - .16, 0)), lambda l: hp.cyl(.155, l, mat=RUB, verts=14, bevel=0)))
def breaker(s, sec, c, D):
    """The mouth at the end of a belt: two toothed rolls (JOINT_breaker_<belt>_1|2) in a steel frame painted as a warning. What rides in goes under the hood."""
    x0, x1, y0, y1, z0, z1 = ext(c); D = Vector((D[0], 0, D[1])); N = Vector((-D.z, 0, D.x)); m = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2)); q = BELT['breaker'] / 2; H = 1.3; T = lambda t, n, u: tuple(m + D * t + N * n + Vector((0, u, 0))); B = lambda t0, t1, n0, n1, u0, u1, mat, bev=.012: rbox(*[v for k in range(3) for v in sorted((T(t0, n0, u0)[k], T(t1, n1, u1)[k]))], mat, bev); f = y0 - BELT['top']
    for g in (-1, 1): s.add(B(-q, q, g * (H - .32), g * H, f, y1, OXIDE), B(-q - .02, -q + .10, g * (H - .36), g * (H + .03), f, y1 + .02, IRON), [B(-q - .03, -q - .015, g * (H - .33), g * H, f + .15 + .42 * i, f + .15 + .42 * i + .21, YELLOW, 0) for i in range(6)])
    s.add(B(-q, q, -H, H, y1 - .25, y1 + .05, OXIDE), B(-q - .03, -q + .1, -H, H, y1 - .30, y1 + .08, IRON), B(q - .06, q - .01, -H + .3, H - .3, f, y1 - .2, BLACK, 0), B(-q * .2, q, -H + .32, H - .32, y0 - .02, y0 + .02, BLACK, 0))
    s.add(sheet([([T(-q + .1, g * (H - .325), y0), T(q, g * (H - .325), y0), T(q, g * (H - .325), y1 - .25), T(-q + .1, g * (H - .325), y1 - .25)], tuple(N * -g)) for g in (-1, 1)], BLACK, 'throat')); s.add(hp.between(T(.1, H, y0 + .7), T(.1, H + .28, y0 + .7), lambda l: hp.cyl(.24, l, mat=IRON, verts=12, bevel=0)))
    for i, u in ((1, y0 + .36), (2, y0 + 1.16)):
        o = hp.between(T(.12, -H + .33, u), T(.12, H - .33, u), lambda l: hp.cyl(.22, l, mat=IRON, verts=10, bevel=0)); rr = random.Random(i)
        for k in range(9):
            for j in range(4): t = math.tau * (j / 4 + k * .11); e = Vector(T(.12, -H + .45 + (2 * H - .9) * k / 8, u)) + D * math.cos(t) * .22 + Vector((0, math.sin(t) * .22, 0)); d = D * math.cos(t) + Vector((0, math.sin(t), 0)); o += hp.between(tuple(e - d * .02), tuple(e + d * .15), lambda l: hp.cyl(.065, l, mat=BRIGHT, verts=4, bevel=0, r2=.02))
        s.node(f'JOINT_breaker_{c["belt"]}_{i}', o, T(.12, 0, u), axis=[N.x, 0, N.z], sign=1 if i == 1 else -1)
    s.small(sign('breaker', T(-q - .034, 0, y1 - .02), tuple(-D), height=.24, offset=.004)); s.light(T(-q - .2, 0, y1 + .12), 'amber', name=f'breaker_{c["belt"]}', size=1.0, intensity=.5); s.add(hp.box((.16, .08, .16), at=T(-q, 0, y1 + .10), mat=PLATE, bevel=0))
def portal(s, at, D, y, w=1.3, h=1.95):
    """Where a belt comes out of the salt: a timbered hole, black behind strips of rubber."""
    p = Vector((at[0], 0, at[1])); D = Vector((D[0], 0, D[1])).normalized(); N = Vector((-D.z, 0, D.x)); f = y - BELT['top']; T = lambda t, n, u: tuple(p + D * t + N * n + Vector((0, u, 0))); B = lambda t0, t1, n0, n1, u0, u1, new=False: wbox(*[v for k in range(3) for v in sorted((T(t0, n0, u0)[k], T(t1, n1, u1)[k]))], new=new)
    s.add(sheet([([T(.10, -w, f), T(.10, w, f), T(.10, w, y + h), T(.10, -w, y + h)], tuple(D))], BLACK, 'dark')); [s.add(B(-.05, .24, g * w, g * (w + .22), f, y + h)) for g in (-1, 1)]; s.add(B(-.05, .26, -w - .32, w + .32, y + h, y + h + .24))
    s.add([rbox(*[v for k in range(3) for v in sorted((T(.13, -w + .28 * i + .02, y + .75 + .06 * (i % 3))[k], T(.142, -w + .28 * i + .27, y + h)[k]))], RUB, 0) for i in range(int(2 * w / .28))])

# ── air doors, gates
def airdoor(s, sec, n):
    """A brattice wall of planks and steel right across the road, and strips of rubber over the belt (JOINT_flap_<n>_<i>: they give way)."""
    parts = {k: tkit.col(sec, f'bulkhead_{n}_{k}') for k in ('l', 'r', 'top', 'sl', 'sr')}
    for k, c in parts.items():
        x0, x1, y0, y1, z0, z1 = ext(c); m = (z0 + z1) / 2; s.add(rbox(x0, x1, y0, y1, m - .06, m + .06, BLACK, 0))
        if k in ('sl', 'sr'): s.add(rbox(x0, x1, y0, y1, z0 + .1, z1 - .1, IRON, 0)); continue
        nx = max(1, round((x1 - x0) / .46)); w = (x1 - x0) / nx; rr = random.Random(k + str(n)); rows = lines_(y0, y1, (), 2.7)
        for z, g in ((z0, -1), (z1, 1)):
            for i in range(nx):
                for a, b in zip(rows, rows[1:]): d = rr.uniform(0, .03); s.add(wbox(x0 + w * i + .006, x0 + w * (i + 1) - .006, a + .004, b - .004, *sorted((z - g * (.13 + d), z - g * (.19 + d))), new=rr.random() < .10))
            for u in (y0 + .45, y0 + 2.4, y1 - .5) if k != 'top' else (y0 + .15, y1 - .5):
                if y0 < u < y1: s.add(rbox(x0, x1, u - .07, u + .07, *sorted((z, z - g * .14)), RUST, 0))
        if k != 'top': [s.add(rbox(x - .09, x + .09, y0, y1, z0, z1, IRON, 0)) for x in lines_(x0 + .1, x1 - .1, (), 3.4)]
    f = tkit.col(sec, f'flaps_{n}'); x0, x1, y0, y1, z0, z1 = ext(f); z = (z0 + z1) / 2; k = 8; w = (x1 - x0) / k
    for x in (x0, x1): s.add(rbox(x - .08, x + .08, y0 - .6, y1 + .12, z0 - .22, z1 + .22, YELLOW, .01))
    s.add(rbox(x0 - .08, x1 + .08, y1 - .02, y1 + .16, z0 - .22, z1 + .22, YELLOW, .01), rbox(x0, x1, y1 - .09, y1 - .02, z - .05, z + .05, IRON, 0))
    for i in range(k): a = x0 + w * i; dz = .014 * (1 if i % 2 else -1); s.node(f'JOINT_flap_{n}_{i + 1}', [rbox(a - .03, a + w + .03, y0 + .03, y0 + .9, z + dz - .006, z + dz + .006, RUB, 0), rbox(a - .03, a + w + .03, y0 + .9, y1 - .05, z + dz - .006, z + dz + .006, RUB, 0)], (a + w / 2, y1 - .05, z))
    for g, zz in ((-1, z0 - .22), (1, z1 + .22)): board(s, 'airdoor', (-2.75, y0 + 1.25, ext(parts['l'])[4 if g < 0 else 5]), (0, 0, g), .36, .05); s.small(sign('ride', (2.55, y0 + 1.25, ext(parts['r'])[4 if g < 0 else 5] + g * .05), (0, 0, g), height=.5))
def gate(s, c, z):
    """The steel door between two districts: plates on a frame, a stripe along its foot. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); keep = s.big, s.little; s.big, s.little = [], []; m = (z0 + z1) / 2; s.add(rbox(x0, x1, y0, y1, m - .05, m + .05, GREY, 0, grid=.9)); n = 4
    for g, f in ((-1, z0), (1, z1)):
        a, b = sorted((f, m + g * .05)); s.add([rbox(x0 + (x1 - x0) * i / n - (.0 if i == 0 else .06 if i < n else .12), x0 + (x1 - x0) * i / n + (.12 if i == 0 else .06 if i < n else 0), y0, y1, a, b, IRON, 0) for i in range(n + 1)], [rbox(x0, x1, y - .06, y + .06, a, b, IRON, 0) for y in (y0 + .06, y0 + 1.1, y0 + 2.1, y1 - .06)]); a, b = sorted((f, f + g * .004)); k = 14; s.add([rbox(x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + .5) / k, y0 + .02, y0 + .24, *sorted((f - g * .05, f + g * .003)), YELLOW, 0) for i in range(k)])
        s.small(kit.bolts([(x0 + (x1 - x0) * i / n + (.06 if i == 0 else -.06 if i == n else 0), y, f) for i in range(n + 1) for y in (y0 + .06, y0 + 1.1, y0 + 2.1, y1 - .06)], (0, 0, g), .03, .02, STEEL, 5))
    o = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', o, tuple(c['c']))
def gateframe(s, x, y, z, g, w=2.2, h=3.2, title=None):
    """Timber set round a way through an end wall, on the side that looks along g. Nothing in the way itself."""
    s.add([wbox(*sorted((x + k * w, x + k * (w + .26))), y, y + h, *sorted((z - g * .12, z + g * .14))) for k in (-1, 1)], wbox(x - w - .45, x + w + .45, y + h, y + h + .30, *sorted((z - g * .12, z + g * .17))))
    if title: board(s, title, (x, y + h + .62, z), (0, 0, g), .52)
