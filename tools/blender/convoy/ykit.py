"""The Terminus' kit: kit.py in the company's own colours, plus everything a marshalling yard is made of. Import it instead of kit.

ALIAS swaps the dusty desert paints for M_y_* ones (src/convoy/materials.js). YSet adds two things to kit.Set: timber() keeps the grain along
the wood whatever way it lies, and the ballast floor gets its own masks after the bake: G how far it is trodden down to cinders, B oil.
Signs come from their own atlas (yard_tex.py, material M_decal_y): sign('road_B', at, normal, height=...).
Roads: rail centres GAUGE apart, rail tops RAIL_H above the floor, corners rounded exactly as in src/convoy/yard/path.js.
"""
import kit, hp_lib as hp, math, random, json, os, bpy
import numpy as np
from kit import *
YD, GAUGE, RAIL_H, HERE = LAYOUT['yardY'], 1.5, .14, os.path.dirname(os.path.abspath(__file__))
CAR.update({c['id']: c for c in LAYOUT['cars3']}); WALL = 4.5; RR = random.Random(31)
kit.ALIAS.update({f'M_{a}': f'M_y_{b}' for a, b in dict(paint_white='cream', paint_grey='grey', paint_dark='dark', paint_yellow='yellow', paint_orange='orange', paint_red='red', paint_teal='green', paint_green='green', paint_blue='blue', armor='armor', steel='steel', steel_dark='iron', steel_clean='bright', rust='rust', galv='galv', rubber='rubber', walkway='walkway', tread='tread', brass='brass', copper='brass', canvas='canvas', box_oxide='oxide', box_blue='blue', box_sand='sand', box_green='green', box_white='cream', box_orange='orange').items()})
SIGNS = json.load(open(f'{HERE}/yard_signs.json')); AXES = 'xyz'

def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    """Lettering or plate from the yard's atlas."""
    keep, hp.DECALS = hp.DECALS, SIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, 'M_decal_y')
def board(s, name, at, normal=(0, 0, 1), height=.4, t=.018, posts=0):
    """Enamel plate standing 3 cm off whatever is behind it. posts: height of the floor below for a plate on its own post."""
    x, y, w, h = SIGNS['rects'][name]; W = height * w / h; n = Vector(normal).normalized(); yaw = math.degrees(math.atan2(n.x, n.z)); c = Vector(at) + n * .03
    s.add(hp.box((W - .01, height - .01, t), at=tuple(c), rot=(0, yaw, 0), mat='M_y_iron', bevel=.003, seg=1)); s.small(sign(name, tuple(c + n * t / 2), tuple(n), height=height, offset=.003))
    if posts: s.add(hp.tube([tuple(c - n * .04 - Vector((0, posts, 0))), tuple(c - n * .04 + Vector((0, height * .4, 0)))], .03, 'M_y_galv', 7))
def timber(size, at=(0, 0, 0), rot=(0, 0, 0), mat='M_y_wood', bevel=.008, grid=0, new=False):
    """Squared timber, grain along its longest side. new: paler, unpreserved wood (second paint)."""
    o = hp.box(size, mat=mat, bevel=bevel, seg=1, grid=grid); me = o.data; L = max(range(3), key=lambda i: size[i]); du, dv = RR.uniform(0, 7), RR.uniform(0, 7); A = [me.attributes.new(k, 'FLOAT', 'CORNER') for k in ('y_u', 'y_v', 'y_f')]
    for p in me.polygons:
        n = hp.CI.to_3x3() @ p.normal; k = max(range(3), key=lambda i: abs(n[i])); ax = [i for i in range(3) if i != k]; v = L if L in ax else ax[0]; u = ax[0] if ax[1] == v else ax[1]
        for li in p.loop_indices: g = hp.CI @ me.vertices[me.loops[li].vertex_index].co; A[0].data[li].value = g[u] + du + k * .37; A[1].data[li].value = g[v] + dv; A[2].data[li].value = 1
    if new: o['paint2'] = True
    o.name = 'timber'; return hp.move(o, at=at, rot=rot)
def _field(seed, cell, n=256):
    """Smooth random field in 0..1 over the whole yard."""
    from scipy import ndimage as nd
    g = nd.gaussian_filter(np.random.default_rng(seed).random((n, n)), 1.3, mode='wrap'); r = g.ravel().argsort().argsort().reshape(n, n) / (n * n - 1); return lambda x, z: nd.map_coordinates(r, [(np.asarray(z) / cell) % n, (np.asarray(x) / cell) % n], order=1, mode='grid-wrap')
F1, F2, F3, F4 = _field(1, .9), _field(2, .3), _field(3, 2.6), _field(4, .5)

class YSet(Set):
    def __init__(s, sec): super().__init__(); s.sec = sec; s.lines = []; s.oil = []
    def split(s):
        """The yard goes out in pieces along Z, each with its own detail level and culling (static_<i>, NS_detail_<i>)."""
        if s.sec not in CAR: return super().split()
        L = CAR[s.sec]['size'][2]; n = 3 if L > 60 else 2; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; out.setdefault((k, min(n - 1, max(0, int((z / L + .5) * n)))), []).append(o)
        return [(f'{k}_{i}', o) for (k, i), o in sorted(out.items())]
    def baked(s):
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
            me = o.data; n = len(me.loops); f = me.attributes.get('y_f')
            if f:
                g = lambda k: (lambda b: (me.attributes[k].data.foreach_get('value', b), b)[1])(np.zeros(n, np.float32)); on = g('y_f') > .5; uv = np.empty(n * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[on, 0] = g('y_u')[on]; uv[on, 1] = g('y_v')[on]; me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
                for k in ('y_u', 'y_v', 'y_f'): me.attributes.remove(me.attributes[k])
            idx = [i for i, m in enumerate(me.materials) if m and m.name == 'M_y_ballast']
            if not idx: continue
            mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); on = np.repeat(np.isin(mi, idx), lt); li = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', li); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[li]
            x, z = co[:, 0] + o.location.x, -co[:, 1] - o.location.y; c, oil = s.ground(x, z); buf = np.empty(n * 4, np.float32); ca = me.color_attributes['masks']; ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); buf[on, 1] = c[on]; buf[on, 2] = oil[on]; buf[on, 0] = np.maximum(buf[on, 0], .22); buf[on, 3] = 1; ca.data.foreach_set('color', buf.ravel())
    def ground(s, x, z):
        """Trodden (0..1) and oily (0..1) at points of the floor."""
        wz = z + CAR[s.sec]['at'][2] if s.sec in CAR else z; d = np.full(len(x), 99.0)
        for P in s.lines:
            for (ax, az), (bx, bz) in zip(P, P[1:]): vx, vz = bx - ax, bz - az; t = np.clip(((x - ax) * vx + (z - az) * vz) / max(vx * vx + vz * vz, 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - vx * t, z - az - vz * t))
        n1, n2, n3 = F1(x, wz), F2(x, wz), F3(x, wz); far = np.clip((d - 1.35) / 1.1, 0, 1); lane = np.exp(-((x - 1.2 * np.sin(wz * .11)) / 3.4) ** 2); c = np.clip(far * (.02 + .62 * n1 + .42 * lane + .4 * (n2 - .5) + .5 * (n3 - .5)), 0, 1)
        oil = np.clip((n1 - .62) * 1.6, 0, .55) * (.4 + n3) + np.where(d < .55, .35 * np.clip(F4(x, wz) * 1.8 - .6, 0, 1), 0) + .12 * n2
        for ox, oz, r, k in s.oil: oil = oil + k * np.exp(-(((x - ox) ** 2 + (z - oz) ** 2) / r ** 2)) * (.6 + .6 * n2)
        return c, np.clip(oil, 0, 1)

# ── the ground
def floor(s, x0, x1, z0, z1, grid=.5, holes=(), edge=True, mat='M_y_ballast'):
    """Ballast. Lies a few centimetres uneven, never above the collider by more than one; level at the ends, where the next section joins on."""
    nx, nz = round((x1 - x0) / grid), round((z1 - z0) / grid); X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1)); wz = Z + (CAR[s.sec]['at'][2] if s.sec in CAR else 0)
    h = -.022 + (F1(X.ravel(), wz.ravel()).reshape(X.shape) - .5) * .05 + (F2(X.ravel(), wz.ravel()).reshape(X.shape) - .5) * .03; fade = np.clip(np.minimum(Z - z0, z1 - Z) / 1.0, 0, 1) if edge else 1; Y = YD + -.022 + (h + .022) * fade
    vs = [(float(a), float(b), float(c)) for a, b, c in zip(X.ravel(), Y.ravel(), Z.ravel())]; fs = []; I = lambda i, j: j * (nx + 1) + i
    for j in range(nz):
        for i in range(nx):
            a, b, c, d = X[j, i], X[j, i + 1], Z[j, i], Z[j + 1, i]
            if any(a > q[0] and b < q[1] and c > q[2] and d < q[3] for q in holes): continue
            fs.append((I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j)))
    n = 3 if z1 - z0 > 60 else 2   # one sheet per piece of the section
    for k in range(n):
        lo, hi = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n; F = [f for f in fs if lo <= (vs[f[0]][2] + vs[f[1]][2]) / 2 < hi]; ids = sorted({i for f in F for i in f}); at = {i: j for j, i in enumerate(ids)}; o = mesh([vs[i] for i in ids], [tuple(at[i] for i in f) for f in F], mat, sharp=180); o.name = 'floor'; s.add(o)
def arc(P):
    S = [0.0]
    for a, b in zip(P, P[1:]): S.append(S[-1] + math.dist(a, b))
    return S
class Line:
    """Polyline [(x, z)] by arc length; runs on straight beyond both ends."""
    def __init__(l, pts): l.p = [tuple(p) for p in pts]; l.s = arc(l.p); l.L = l.s[-1]
    def seg(l, s):
        i = 0
        while i < len(l.p) - 2 and (s > l.s[i + 1] or l.s[i + 1] - l.s[i] < 1e-6): i += 1
        return i
    def at(l, s, off=0):
        """Point at s, `off` metres to the right of travel, and the direction there."""
        i = l.seg(s); (ax, az), (bx, bz) = l.p[i], l.p[i + 1]; L = l.s[i + 1] - l.s[i]; dx, dz = (bx - ax) / L, (bz - az) / L; t = s - l.s[i]; return ax + dx * t - dz * off, az + dz * t + dx * off, dx, dz
    def near(l, x, z):
        best = (9e9, 0)
        for i, ((ax, az), (bx, bz)) in enumerate(zip(l.p, l.p[1:])): vx, vz = bx - ax, bz - az; q = vx * vx + vz * vz; t = max(0, min(1, ((x - ax) * vx + (z - az) * vz) / max(q, 1e-12))); d = math.hypot(x - ax - vx * t, z - az - vz * t); best = min(best, (d, l.s[i] + t * math.sqrt(q)))
        return best[1], best[0]
    def cut(l, s0, s1, off=0, step=2.6):
        k = [s0, *[v for v in l.s if s0 + .05 < v < s1 - .05], s1]; S = [a + (b - a) * i / n for a, b in zip(k, k[1:]) for n in [max(1, math.ceil((b - a) / step))] for i in range(n)] + [s1]; return [l.at(v, off)[:2] for v in S]
def smooth(pts): return Line([(p.x, p.z) for p in hp.fillet_path([(x, 0, z) for x, z in pts], 14, 8)])
RAIL = [(-.062, 0), (-.062, .014), (-.012, .03), (-.012, .088), (-.034, .1), (-.034, .118), (.034, .118), (.034, .1), (.012, .088), (.012, .03), (.062, .014), (.062, 0)]
def rail(s, pts, y=YD + .02, ends=(0, 0), k=1.0):
    """One running rail: rusty web, polished head."""
    P = [(x, y if not isinstance(y, list) else y[i], z) for i, (x, z) in enumerate(pts)]; s.add(sweep(P, [(a * k, b * k) for a, b in RAIL[:6]], 'M_y_rail', sharp=60), sweep(P, [(a * k, b * k) for a, b in RAIL[6:]], 'M_y_rail', sharp=60)); s.add(sweep(P, [(-.034 * k, .118 * k), (-.029 * k, .121 * k), (.029 * k, .121 * k), (.034 * k, .118 * k)], 'M_y_railtop', sharp=60))
def tie(s, x, z, dx, dz, a=-1.25, b=1.25, w=.25, y=YD + .02, chairs=(-.75, .75)):
    """Sleeper across a track with direction (dx, dz), from a to b (to the right of travel), and the chairs that hold the rails."""
    yaw = math.degrees(math.atan2(-dz, dx)) + RR.uniform(-1.4, 1.4); m = (a + b) / 2 + RR.uniform(-.03, .03); cx, cz = x - dz * m, z + dx * m; s.add(timber((w * RR.uniform(.94, 1.06), .13, b - a), (cx, y - .065 + RR.uniform(-.008, .003), cz), (0, yaw, 0), bevel=0))
    for c in chairs:   # chair: a plate with its bolt, as one cheap mesh
        T = lambda e, q, h: (x - dz * (c + q) + dx * e, y + h, z + dx * (c + q) + dz * e); vs, fs = [], []
        for e, q, w_, d_, h0, h in ((0, 0, .15, .26, 0, .03), (0, -.1, .05, .04, .03, .055)): k = len(vs); vs += [T(e + i * w_ / 2, q + j * d_ / 2, g) for g in (h0, h) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; fs += [(k + 4, k + 7, k + 6, k + 5)] + [(k + i, k + 4 + i, k + 4 + (i + 1) % 4, k + (i + 1) % 4) for i in range(4)]
        s.small(mesh(vs, fs, 'M_y_iron', fix=True))
def roads(s, sec, out=4.5):
    """Rails and sleepers of every road of a section, forks included. The blades (1.9 m before the points to 1.5 m after) are the hazards' own."""
    C = CAR[sec]; T = {t['id']: t for t in C['tracks']}
    for p in C['points']:
        en, mn, sp = (T[k]['pts'] for k in (p['from'], *p['routes'])); d = Vector((en[1][0] - en[0][0], en[1][1] - en[0][1])).normalized(); e2 = Vector((mn[-1][0] - mn[-2][0], mn[-1][1] - mn[-2][1])).normalized(); a = tuple(Vector(en[0]) - d * out); b = tuple(Vector(mn[-1]) + e2 * out)
        M, S = smooth(en + mn[1:]), smooth(en + sp[1:]); sm, _ = M.near(*p['at']); ss, _ = S.near(*p['at']); x, z, dx, dz = M.at(sm + 6); q, _ = S.near(x, z); sx, sz, _, _ = S.at(q); g = 1 if (sx - x) * -dz + (sz - z) * dx > 0 else -1; h = GAUGE / 2   # g: the side (right of travel = 1) the spur leaves to
        s.lines += [M.cut(-out, M.L + out), S.cut(ss, S.L)]
        rail(s, M.cut(-out, M.L + out, -g * h)); rail(s, M.cut(-out, sm - 1.9, g * h)); rail(s, S.cut(ss - 1.9, S.L + .45, g * h)); lead = lambda t: S.near(*M.at(t)[:2])
        # Crossing: the inner rail of the spur cuts through the inner rail of the main road. Both stop short of it on the points' side, a cast nose fills the gap, check rails guide the outer wheels.
        best = min((M.near(*S.at(ss + 1.5 + .05 * i, -g * h)[:2])[0], ss + 1.5 + .05 * i) for i in range(260) if abs(M.near(*S.at(ss + 1.5 + .05 * i, -g * h)[:2])[1] - h) < .06); mx, xs = best
        rail(s, M.cut(sm + 1.5, mx - .34, g * h)); rail(s, M.cut(mx + .1, M.L + out, g * h)); rail(s, S.cut(ss + 1.5, xs - .34, -g * h)); rail(s, S.cut(xs + .1, S.L + .45, -g * h))
        fx, fz, ux, uz = M.at(mx, g * h); s.add(hp.box((1.5, .05, .42), at=(fx, YD + .035, fz), rot=(0, math.degrees(math.atan2(-uz, ux)), 0), mat='M_y_iron', bevel=.01, seg=1)); wx, wz, vx, vz = S.at(xs, -g * h)
        for (px, pz, qx, qz), (ox, oz) in (((fx, fz, ux, uz), (vx, vz)), ((wx, wz, vx, vz), (ux, uz))):   # wing rails: bent away along the other road
            side = 1 if (ox * -qz + oz * qx) > 0 else -1; rail(s, [(px - qx * .34, pz - qz * .34), (px - qx * .1 - qz * .05 * -side, pz - qz * .1 + qx * .05 * -side), (px + ox * .75 + oz * .09 * side, pz + oz * .75 - ox * .09 * side)])
        for l, at, o in ((M, mx, -g * (h - .1)), (S, xs, g * (h - .1))): c = l.cut(at - 1.2, at + 1.2, o); e0, e1 = l.at(at - 1.5, o * .9), l.at(at + 1.5, o * .9); rail(s, [e0[:2], *c, e1[:2]])
        t = -out + .3; n = 0
        while t < M.L + out:
            x, z, dx, dz = M.at(t); q, off = S.near(x, z) if t > sm - 1.2 else (0, 0); inside = t > sm - 1.2 and off < 2.45 and q < S.L - .3; a_, b_ = -1.25, 1.25; ch = [-g * h, g * h]
            if inside: a_, b_ = (a_, b_ + off) if g > 0 else (a_ - off, b_); ch = [-g * h, g * h, *([g * (h + off), g * (off - h)] if off > .55 else [])]
            if sm - 1.9 < t < sm + 1.5: ch = [-g * h, g * (h + .0)]
            tie(s, x, z, dx, dz, a_, b_, chairs=ch); t += .64; n += 1
        t = S.L + .3
        while t > ss:
            x, z, dx, dz = S.at(t); q, off = M.near(x, z)
            if off < 2.45: break
            tie(s, x, z, dx, dz); t -= .64
        for l, a0, a1 in ((M, -out + 2, M.L + out), (S, xs + 2, S.L)):   # fishplates
            t = a0
            while t < a1:
                for o in (-h, h):
                    x, z, dx, dz = l.at(t, o); s.small(hp.box((.5, .055, .055), at=(x, YD + .075, z), rot=(0, math.degrees(math.atan2(-dz, dx)), 0), mat='M_y_iron', bevel=.004, seg=1))
                t += 7.3
def stub(s, x, z, L=8.4, y=YD + .02):
    """A dead bit of track along Z, for a wagon that never moves."""
    for q in (-.75, .75): rail(s, [(x + q, z - L / 2 + i * L / 8) for i in range(9)])
    n = round(L / .7); [tie(s, x, z - L / 2 + (i + .5) * L / n, 0, 1) for i in range(n)]; s.lines.append([(x, z - L / 2), (x, z + L / 2)])
def crossing(s, x0, x1, z, along='x', w=2.4):
    """Timber foot crossing over a road that runs along X (or Z): boards between and beside the rails, painted."""
    for lo, hi in ((-1.5, -.86), (-.62, .62), (.86, 1.5)):
        k = max(2, round((hi - lo) / .21))
        for i in range(k):
            q = lo + (hi - lo) * (i + .5) / k; at = ((x0 + x1) / 2, YD + .045, z + q); s.add(timber((x1 - x0 + RR.uniform(-.04, .04), .07, (hi - lo) / k - .012), at, bevel=.008, new=True))
def stones(s, n, area, seed=1, r=(.03, .06)):
    """Loose stones, thickest beside the roads."""
    rr = random.Random(seed); x0, x1, z0, z1 = area; vs, fs = [], []; base = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]; F = [(0, 2, 4), (4, 2, 1), (1, 2, 5), (5, 2, 0), (4, 3, 0), (1, 3, 4), (5, 3, 1), (0, 3, 5)]
    for _ in range(n):
        if rr.random() < .75 and s.lines: P = rr.choice(s.lines); l = Line(P); x, z, _, _ = l.at(rr.uniform(0, l.L), rr.choice((-1, 1)) * rr.gauss(1.5, .35))
        else: x, z = rr.uniform(x0, x1), rr.uniform(z0, z1)
        if not (x0 < x < x1 and z0 < z < z1): continue
        q = rr.uniform(*r); m = hp.xf((0, 0, 0), (rr.uniform(0, 360), rr.uniform(0, 360), 0)).to_3x3(); k = len(vs)
        for b in base: v = m @ (Vector(b) * q * rr.uniform(.65, 1.25)); vs.append((x + v.x, YD - .008 + max(-.03, v.y * .7), z + v.z))
        fs += [(k + a, k + b, k + c) for a, b, c in F]
    s.small(mesh(vs, fs, 'M_y_stone', fix=True, sharp=5))

# ── walls
def _placer(axis, face, n):
    """(along, out, y) -> game point for a wall face at `face` on `axis`, whose inside looks along n (+1 or -1)."""
    return (lambda a, d, y: (face + n * d, y, a)) if axis == 'x' else (lambda a, d, y: (a, y, face + n * d))
def pbox(P, a0, a1, d0, d1, y0, y1, mat, bevel=.012, grid=0):
    p, q = P(a0, d0, y0), P(a1, d1, y1); return rbox(*sorted((p[0], q[0])), *sorted((p[1], q[1])), *sorted((p[2], q[2])), mat, bevel, grid=grid)
def wall(s, axis, face, n, a0, a1, gaps=(), back=True, y0=YD, h=WALL, t=.4, kerb=True, bay=3.0, post0=True):
    """Precast wall whose inner face lies in the plane axis=face and looks along n. gaps: [(a, half width, height)] openings. Posts flush with the collider, slabs set back."""
    P = _placer(axis, face, n); y1 = y0 + h; cuts = sorted(gaps); runs, a = [], a0
    for c, hw, gh in cuts: runs.append((a, c - hw)); a = c + hw
    runs.append((a, a1))
    for i, (r0, r1) in enumerate(runs):
        k = max(1, round((r1 - r0) / bay)); w = (r1 - r0) / k
        for j in range(k + 1):
            c = r0 + w * j; lo, hi = max(r0, c - .17), min(r1, c + .17); s.add(pbox(P, lo, hi, -t, 0, y0 - .05, y1 + .02, 'M_y_concrete', .018))
        for j in range(k):
            u0, u1 = r0 + w * j + (.17 if j or True else 0), r0 + w * (j + 1) - .17
            for m in range(3):
                b0, b1 = y0 - .02 + (h) * m / 3, y0 + h * (m + 1) / 3 - .012; s.add(pbox(P, u0 + .002, u1 - .002, -t + .07, -.07, b0, b1, 'M_y_concrete', .014, .5 if m == 2 else 1.5))
            if RR.random() < .5: s.small(_run(P, u0, u1, y1, RR))
        s.add(pbox(P, r0, r1, -t - .06, .06, y1 + .02, y1 + .12, 'M_y_concrete', .02, 2))
        if kerb: kerbs(s, P, r0, r1, y0)
    return P
def _run(P, u0, u1, y1, rr):
    """Run-off below the coping."""
    w = rr.uniform(.5, 1.1); a = rr.uniform(u0 + w / 2, u1 - w / 2); h = rr.uniform(.9, 1.42); p, q = Vector(P(a, -.07, y1 - h / 2)), Vector(P(a, .93, y1 - h / 2)); return stain(rr.choice(['leak_rust_1', 'leak_rust_2', 'leak_oil_1', 'leak_oil_2', 'leak_salt_1']), tuple(p), tuple(q - p), (w, h))
def kerbs(s, P, a0, a1, y0=YD, w=.16, h=.2, L=1.4):
    """Kerb stones along the foot of a wall, every other one whitewashed."""
    n = max(1, round((a1 - a0) / L)); l = (a1 - a0) / n
    for i in range(n): s.add(pbox(P, a0 + l * i + .006, a0 + l * (i + 1) - .006, -.02, w + RR.uniform(-.01, .01), y0 - .06, y0 + h + RR.uniform(-.008, .008), 'M_y_white' if i % 2 else 'M_y_concrete', .022))
def portal(s, m, W, road, kind, hw=1.95, gh=3.75, depth=6.9):
    """What a road passes through: lintel and striped jambs in the wall, a corrugated shed outside, rubber strips in the opening (JOINT_flap_<marker>_<i>, moved by src/convoy/portals.js)."""
    x, _, z = m['p']; side = -1 if x < 0 else 1; face, n = side * (W / 2 - .4), -side; P = _placer('x', face, n); y0, y1 = YD, YD + WALL; name = m['name']
    s.add(pbox(P, z - hw - .17, z + hw + .17, -.4, 0, y0 + gh, y1 + .02, 'M_y_concrete', .02, .7), pbox(P, z - hw - .2, z + hw + .2, -.46, .06, y1 + .02, y1 + .12, 'M_y_concrete', .02, 2))
    for q in (-1, 1):
        s.add(pbox(P, z + q * hw - .1, z + q * hw + .1, -.44, .05, y0, y0 + gh + .1, 'M_y_yellow', .014)); a, b = Vector(P(z + q * hw, .052, y0 + .15)), Vector(P(z + q * hw, .052, y0 + gh)); s.small(stripes(a, b, .17, (n, 0, 0), 'hazard_short'))
        s.add(hp.cyl(.17, .95, at=P(z + q * (hw + .32), .26, y0 + .45), mat='M_y_white', verts=14, bevel=.05, seg=2), hp.cyl(.175, .2, at=P(z + q * (hw + .32), .26, y0 + .66), mat='M_y_red', verts=14, bevel=0))   # bollard
    s.add(pbox(P, z - hw - .1, z + hw + .1, -.44, .05, y0 + gh, y0 + gh + .16, 'M_y_yellow', .014)); s.small(stripes(P(z - n * hw, .052, y0 + gh + .08), P(z + n * hw, .052, y0 + gh + .08), .13, (n, 0, 0), 'hazard_short'))
    board(s, f'road_{road}', P(z, 0, y0 + gh + .47), (n, 0, 0), .5); board(s, kind, P(z + n * -.62, 0, y0 + gh + .47), (n, 0, 0), .3); board(s, 'gauge', P(z + n * 1.1, 0, y0 + gh + .47), (n, 0, 0), .22)
    # shed outside
    X = lambda d: face + side * d; d0, d1 = .4, .4 + depth; top = y1 - .05; F = lambda a, c, b0, b1, z0, z1, mat, bv=.01, g=0: s.add(rbox(*sorted((X(a), X(c))), b0, b1, z0, z1, mat, bv, grid=g))
    for q in (-1, 1):
        zz = z + q * 2.2; pr = corr(depth, .32, .04); place = (lambda a, d, y, q=q, zz=zz: (X(d0 + depth / 2) + (a if q > 0 else -a), y, zz - q * d)); s.add(corr_wall(pr, [0, 1.5, 3, top], place, 'M_y_green')); F(d0, d1, 0, top, zz - q * .1 - .02, zz - q * .1 + .02, 'M_y_soot', 0, 2)
    F(d1 - .06, d1, 0, top, z - 2.2, z + 2.2, 'M_y_soot', 0, 2); F(d0 - .02, d1 + .15, top, top + .09, z - 2.4, z + 2.4, 'M_y_galv', .02, 1.2); [F(d0 + depth * k / 6, d0 + depth * k / 6 + .1, top + .09, top + .15, z - 2.4, z + 2.4, 'M_y_galv', .01) for k in range(7)]
    fl = mesh([(X(d0 - .4), YD - .025, z - 2.15), (X(d1), YD - .025, z - 2.15), (X(d1), YD - .025, z + 2.15), (X(d0 - .4), YD - .025, z + 2.15)], [(0, 3, 2, 1) if side > 0 else (0, 1, 2, 3)], 'M_y_ballast'); s.add(fl)
    k = 7; w = (2 * hw - .2) / k
    for i in range(k):
        a = z - hw + .1 + w * (i + .5); d = -.2 - (i % 2) * .03; c = P(a, d, 0); hy = y0 + gh - .03; h = gh - .1 - RR.uniform(0, .1); s.node(f'JOINT_flap_{name[7:]}_{i}', [hp.box((.014, h, w + .07), at=(c[0], hy - h / 2, a), mat='M_y_flap', bevel=0, grid=.9), hp.box((.018, .12, w + .072), at=(c[0], hy - h + .07, a), mat='M_y_yellow', bevel=0)], (c[0], hy, a))
def wall_lamp(s, side, W, z, dir=None):
    """Swan-necked yard lamp on top of the wall."""
    x = side * (W / 2 - .2); y = YD + WALL + .12; e = x - side * 1.5; s.add(hp.tube([(x, y - .1, z), (x, y + 1.5, z), (x - side * .5, y + 2.0, z), (e, y + 1.85, z)], .035, 'M_y_dark', 7, fillet=.4), hp.box((.22, .05, .22), at=(x, y + .02, z), mat='M_y_dark', bevel=.01, seg=1), hp.lathe([(.05, .16), (.08, .1), (.11, .06), (.3, -.06), (.31, -.09), (.29, -.09)], at=(e, y + 1.82, z), mat='M_y_green', verts=16), hp.sphere(.085, at=(e, y + 1.74, z), mat='M_glow_white', seg=10, rings=6)); s.light((e, y + 1.62, z), 'white', size=1.7, intensity=.55)
def conduit(s, side, W, z0, z1, y=YD + 3.7, skip=()):
    """Cables clipped along a wall, stepping over portals."""
    x = side * (W / 2 - .4) - side * .05; pts = [(x, y, z0)]
    for c in sorted(skip): pts += [(x, y, c - 2.6), (x, YD + WALL - .06, c - 2.45), (x, YD + WALL - .06, c + 2.45), (x, y, c + 2.6)]
    pts.append((x, y, z1)); s.small([hp.tube([(a + side * 0, b - i * .055, c) for a, b, c in pts], r, m, 6, caps=False) for i, (r, m) in enumerate(((.024, 'M_y_galv'), (.018, 'M_y_rubber'), (.018, 'M_y_rubber')))]); n = round((z1 - z0) / 2.4); s.small([hp.box((.03, .2, .05), at=(x + side * .02, y - .055, z0 + (z1 - z0) * (i + .5) / n), mat='M_y_galv', bevel=0) for i in range(n) if all(abs(z0 + (z1 - z0) * (i + .5) / n - c) > 2.7 for c in skip)])
def gate(s, sec, name, title):
    """Guillotine gate: frame with counterweights above the wall, lintel in two skins that the door slides between, enamel name board."""
    c = col(sec, name); x0, x1, y0, y1, z0, z1 = ext(c); hw, h = x1, y1 - y0; W0, _, L = CAR[sec]['size']; f = -L / 2; Z0, Z1 = f, f + .4; T = YD + WALL; yt = YD + 2 * h + .25
    for z in (Z0 + .015, Z1 - .015): s.add(rbox(-hw, hw, y1, T + .06, z - .015, z + .015, 'M_y_green', 0, grid=.6), *[rbox(q - .04, q + .04, y1, T + .06, *sorted((z, z + (.05 if z > f + .2 else -.05))), 'M_y_dark', .008) for q in (-hw * .5, 0, hw * .5)])
    door_frame(s, hw, YD, y1, yt, Z0, Z1, 'M_paint_yellow', .2)
    for sx in (-1, 1):
        for z, d in ((Z1, 1), (Z0, -1)): s.add(hp.strut((sx * (hw + .1), yt - .1, z + d * .05), (sx * (hw + 1.5), T + .1, z - d * .1), .09, .09, 'M_y_yellow', .01))
        s.add(rbox(*sorted((sx * (hw + .28), sx * (hw + .62))), T - 1.5, T - .2, Z1 + .03, Z1 + .3, 'M_y_iron', .02), hp.tube([(sx * (hw + .45), T - .2, Z1 + .16), (sx * (hw + .45), yt + .44, Z1 + .16), (sx * .5, yt + .47, (Z0 + Z1) / 2)], .014, 'M_y_iron', 5))
        beacon(s, (sx * (hw + .1), yt + .28, Z1 - .2), 'amber', kind='blink'); bulkhead_lamp(s, (sx * (hw + .5), YD + 2.6, Z1), (0, 0, 1), size=1.2)
    for a, b in ((-W0 / 2 + .4, x0), (x1, W0 / 2 - .4)): wall(s, 'z', f + .4, 1, a, b)
    at = c['c']; s.node(f'DYN_{name}', [door_panel(x1 - x0 - .03, h, .24, 'M_paint_green', 5 if h < 3.4 else 6, at), *[sign('company', (0, at[1] + h * .3, at[2] + q * .13), (0, 0, q), height=.3) for q in (-1, 1)]], at, moved=True)
    board(s, title, (0, T - .52, Z1 + .05), (0, 0, 1), .52); board(s, 'time', (-hw - 2.2, YD + 3.0, Z1), (0, 0, 1), .5); board(s, 'late', (hw + 2.2, YD + 3.0, Z1), (0, 0, 1), .5); s.add(junction_box((hw + 1.1, YD + 1.4, Z1), (0, 0, 1), .5, .7, .2, 'M_paint_grey', 'lbl_voltage', 1.0))

# ── things that stand about
def sleeper_stack(s, c, tag=None):
    x0, x1, y0, y1, z0, z1 = ext(c); turn = (z1 - z0) > (x1 - x0); L, W = (z1 - z0, x1 - x0) if turn else (x1 - x0, z1 - z0); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; H = y1 - y0; n = 7; h = H / n; o = []; new = RR.random() < .3
    for j in range(n):
        if j in (0, 3): o += [timber((.16, h - .004, W - .1), (x, h * (j + .5), 0), new=True) for x in (-L * .36, 0, L * .36)]; continue
        k = 4; w = W / k
        for i in range(k):
            if j == n - 1 and RR.random() < .22 and i in (0, k - 1): continue
            l = L - RR.uniform(0, .07); o.append(timber((l, h - .006, w - .014), (RR.uniform(-.02, .02), h * (j + .5), -W / 2 + w * (i + .5)), new=new, bevel=.01 if j == n - 1 or i in (0, k - 1) else 0))
    o += [hp.move(sweep([(x, .02, W / 2 + .006), (x, H + .004, W / 2 + .006), (x, H + .004, -W / 2 - .006), (x, .02, -W / 2 - .006)], [(-.02, 0), (.02, 0)], 'M_y_iron', up=(1, 0, 0), sharp=20)) for x in ()]
    o += [q for x in (-L * .3, L * .3) for q in (rbox(x - .018, x + .018, h, H - h, W / 2 - .008, W / 2 + .006, 'M_y_galv', 0), rbox(x - .018, x + .018, h, H - h, -W / 2 - .006, -W / 2 + .008, 'M_y_galv', 0))]
    s.add(hp.move(o, at=(cx, y0, cz), rot=(0, 90 if turn else 0, 0)))
    if tag: s.small(hp.move([sign(tag, (0, H * .28, W / 2 - .004), (0, 0, 1), height=.12, offset=.008)], at=(cx, y0, cz), rot=(0, 90 if turn else 0, 0)))
def rail_stack(s, c):
    x0, x1, y0, y1, z0, z1 = ext(c); cz = (z0 + z1) / 2; y = y0; W = z1 - z0
    for j in range(3):
        s.add([timber((.14, .1, W), (x, y + .05, cz), new=True) for x in (x0 + .7, (x0 + x1) / 2, x1 - .7)]); y += .1; n = 8 - j
        for i in range(n): z = cz + (i - (n - 1) / 2) * .152; e = RR.uniform(-.1, .1); q = [(v[0] * 1.1, v[1] * 1.1) for v in RAIL]; s.add(sweep([(x0 + .12 + e, y, z), ((x0 + x1) / 2 + e, y, z), (x1 - .12 + e, y, z)], q, 'M_y_rail', closed_prof=True, caps=True))
        y += .134
    s.add([rbox(x - .03, x + .03, y0, y1 - .02, *sorted((z, z + e * .05)), 'M_y_yellow', .008) for x in (x0 + 1.4, x1 - 1.4) for z, e in ((z0, 1), (z1, -1))])
def cable_drum(s, c):
    x, _, z = c['c']; r, h = c['r'], c['h']; y = c['c'][1] - h / 2; o = []
    for y0, y1 in ((0, .1), (h - .1, h)):
        o.append(hp.setmat(hp.lathe([(.07, y0), (.07, y1), (r - .012, y1), (r, y1 - .012), (r, y0 + .012), (r - .012, y0), (.07, y0)], mat='M_y_wood', verts=30), 'M_y_wood')); o[-1]['paint2'] = True; top = y1 > .2; yy = y1 if top else y0
        if top: o += [timber((.2, .022, 1.62), (0, h + .004 - .012, 0), new=True), hp.lathe([(.0, h + .012), (.17, h + .012), (.18, h + .004), (.18, h - .01)], mat='M_y_iron', verts=16), *bolt_ring((0, h + .01, 0), .45, 6, .025, .03, mat='M_y_iron'), *bolt_ring((0, h + .01, 0), .13, 6, .02, .02, mat='M_y_galv')]
    prof = [(.5, .1)]; k = 13; y2 = h - .1
    for i in range(k): a = .1 + (y2 - .1) * i / k; w = (y2 - .1) / k; prof += [(.7, a + w * .08), (.728, a + w * .5), (.7, a + w * .92)]
    o += [hp.lathe([*prof, (.5, y2)], mat='M_y_rubber', verts=28, edge_angle=70), hp.tube([(.73 * math.cos(t), h - .26 - t * .02, .73 * math.sin(t)) for t in (i * .16 for i in range(9))] + [(.55, .5, .95), (.8, .03, 1.05), (1.0, .03, .8)], .028, 'M_y_rubber', 7)]
    s.add(hp.move(o, at=(x, y, z), rot=(0, RR.uniform(0, 360), 0))); s.small(sign('drum', (x, y + h + .012, z + .42), (0, 1, 0), (0, 0, -1), height=.13))
def buffer_stop(s, c):
    """Buffer stop at the end of a spur: two bent rails, a timber beam with buffers' marks, a crib of sleepers behind, and a red lamp. The struck face looks back up the road."""
    x0, x1, y0, y1, z0, z1 = ext(c); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; ax = (x1 - x0) < (z1 - z0); yaw = 0 if not ax else (-90 if cx > 0 else 90); W, H, Dp = 2.6, y1 - y0, 1.2; o, sm = [], []; F = Dp / 2   # local: struck face +Z
    o += [timber((W, .34, .24), (0, H - .42, F - .13), bevel=.02, grid=.7)]; o += [rbox(-W / 2 + W * i / 6 + .004, -W / 2 + W * (i + 1) / 6 - .004, H - .58, H - .26, F - .012, F, 'M_y_red' if i % 2 == 0 else 'M_y_white', .003) for i in range(6)]
    for q in (-.75, .75):
        o += [sweep([(q, 0, F - .28), (q, H - .3, F - .3), (q, H - .12, F - .3)], [(a * 1.3, b * 1.1 - .05) for a, b in RAIL], 'M_y_rail', closed_prof=True, up=(0, 0, 1), caps=True), hp.strut((q, .05, -F + .1), (q, H - .3, F - .34), .09, .12, 'M_y_iron', .01), hp.cyl(.2, .06, at=(q, H - .42, F + .02), axis='z', mat='M_y_iron', verts=18, bevel=.012, seg=1), hp.box((.24, .5, .05), at=(q, H - .42, F - .28), mat='M_y_iron', bevel=.008, seg=1)]
    k = 3
    for j in range(k): o += [timber((W - .16, .2, .22), (RR.uniform(-.03, .03), .1 + j * .24, z)) for z in (-F + .12, .06)] + [timber((.2, .2, .7), (x, .1 + j * .24, -.25)) for x in (-W / 2 + .2, W / 2 - .2)]
    o += [salt_heap(0, .5, -.24, 1.0, .3, .3, n=12, mat='M_y_stone'), hp.box((W - .5, .5, .5), at=(0, .3, -.24), mat='M_y_stone', bevel=0), hp.box((.2, .26, .2), at=(0, H - .1, F - .24), mat='M_y_red', bevel=.012, seg=1), hp.cyl(.07, .03, at=(0, H - .09, F - .13), axis='z', mat='M_glow_red', verts=12, bevel=.008, seg=1), hp.lathe([(.05, .02), (.06, .06), (.02, .09), (.0, .09)], at=(0, H, F - .24), mat='M_y_red', verts=10)]
    s.add(hp.move(o, at=(cx, y0, cz), rot=(0, yaw, 0))); f = hp.CI @ hp.xf((cx, y0, cz), (0, yaw, 0)) @ hp.C; d = f.to_3x3() @ Vector((0, 0, 1)); p = f @ Vector((0, H - .09, F - .08)); s.light(tuple(p), 'red', dir=tuple(d), size=1.2, intensity=.7); s.oil.append((cx + d.x * 2, cz + d.z * 2, 1.2, .8))
def wheelset(z, r=.46, x=.75, mat='M_y_iron'):
    """Axle with two spoked wheels standing on the rails."""
    o = [hp.cyl(.07, 2 * x + .3, at=(0, r, z), axis='x', mat='M_y_iron', verts=10, bevel=0)]
    for q in (-1, 1): o += [hp.lathe([(r - .07, -.06), (r, -.06), (r, .04), (r + .03, .045), (r + .03, .07), (r - .07, .07)], at=(q * x, r, z), axis='x', rot=(0, 0 if q < 0 else 180, 0), mat='M_y_rail', verts=26), hp.cyl(r - .06, .03, at=(q * x, r, z), axis='x', mat=mat, verts=22, bevel=0), hp.cyl(.12, .16, at=(q * x, r, z), axis='x', mat='M_y_iron', verts=12, bevel=.01, seg=1), *[hp.box((.05, r * .62, .05), at=(q * (x + .02), r + math.cos(t) * r * .5, z + math.sin(t) * r * .5), rot=(math.degrees(t), 0, 0), mat=mat, bevel=0) for t in (math.pi * i / 4 for i in range(8))]]
    return o
def underframe(L=6.4, W=2.7, top=1.08, base=RAIL_H, mat='M_paint_dark'):
    """Four-wheel wagon chassis along Z: solebars, headstocks, springs, axle boxes, brake gear, buffers, hook. y from the rail foot; fits its box."""
    o = []; B = L / 2 - .42
    for q in (-1, 1):
        x = q * (W / 2 - .12); o += [rbox(x - .05, x + .05, top - .26, top, -B, B, mat, .01), rbox(q * W / 2 - q * .19 - .02, q * W / 2 - q * .19 + .02, top - .3, top - .26, -B, B, mat, .004)]
        for z in (-2.05, 2.05):
            o += [hp.prism([(z - .34, top - .28), (z + .34, top - .28), (z + .14, base + .36), (z - .14, base + .36)], .03, at=(x, 0, 0), plane='zy', mat=mat, bevel=.004, seg=1), hp.box((.18, .24, .24), at=(x + q * .06, base + .46, z), mat='M_y_iron', bevel=.02, seg=1), *[hp.box((.09, .022, .9 - i * .16), at=(x + q * .04, base + .64 + i * .024, z), mat='M_y_iron', bevel=0) for i in range(4)]]
        o += [hp.tube([(x + q * .06, top - .3, -.9), (x + q * .08, base + .3, .1), (x + q * .08, base + .34, 1.4)], .022, 'M_y_white', 6)]
    for e in (-1, 1):
        o += [rbox(-W / 2 + .04, W / 2 - .04, top - .3, top + .02, *sorted((e * B, e * (B + .1))), mat, .014)]
        for q in (-.86, .86): o += [hp.cyl(.1, .24, at=(q, top - .13, e * (B + .2)), axis='z', mat=mat, verts=12, bevel=0), hp.cyl(.055, .16, at=(q, top - .13, e * (B + .36)), axis='z', mat='M_y_bright', verts=10, bevel=0), hp.cyl(.2, .045, at=(q, top - .13, e * (L / 2 - .025)), axis='z', mat='M_y_iron', verts=18, bevel=.012, seg=1)]
        o += [hp.torus(.075, .022, at=(0, top - .2, e * (B + .18)), axis='x', mat='M_y_iron', seg=12, sides=6), hp.torus(.06, .016, at=(0, top - .32, e * (B + .24)), axis='z', mat='M_y_iron', seg=10, sides=5)]
    return o + [rbox(-W / 2 + .2, W / 2 - .2, top - .2, top - .1, z - .05, z + .05, mat, 0) for z in (-1.4, 0, 1.4)] + [hp.move(q, at=(0, base, 0)) for q in hp.flat([wheelset(-2.05), wheelset(2.05)])]
def flat_wagon(s, c, n=2):
    x0, x1, y0, y1, z0, z1 = ext(c); H = y1 - y0; W = 2.9; o = underframe(top=H - .1); k = 26
    o += [timber((W, .08, 5.9 / k - .012), (0, H - .055, -2.95 + 5.9 * (i + .5) / k), new=True, bevel=.006) for i in range(k)]; o += [rbox(*sorted((q * 1.42, q * 1.5)), H - .22, H - .01, -2.97, 2.97, 'M_paint_red', .01) for q in (-1, 1)] + [rbox(*sorted((q * 1.47, q * 1.5)), H - .32, H, z - .05, z + .05, 'M_y_iron', .006) for q in (-1, 1) for z in (-2.6, -1.3, 0, 1.3, 2.6)]
    o += [q for z in (-2.2, 2.2) for q in (hp.torus(.05, .013, at=(-1.2, H + .0, z), axis='z', mat='M_y_iron', seg=10, sides=5), hp.torus(.05, .013, at=(1.2, H + .0, z), axis='z', mat='M_y_iron', seg=10, sides=5))]
    sm = [sign(f'wagon_{n}', (q * 1.5, H - .115, .65), (q, 0, 0), height=.13) for q in (-1, 1)] + [sign('tare', (q * 1.5, H - .115, -.65), (q, 0, 0), height=.07) for q in (-1, 1)]; at = ((x0 + x1) / 2, y0, (z0 + z1) / 2); s.add(hp.move(o, at=at)); s.small(hp.move(sm, at=at)); s.oil.append((at[0], at[2], 1.6, .5))
def van(s, c, mat='M_box_oxide', n=0, open_door=False, salt=True):
    """Covered van: planked body with diagonal straps, sliding doors, arched roof."""
    x0, x1, y0, y1, z0, z1 = ext(c); H = y1 - y0; W, B = 2.8, 2.92; f, e = 1.12, H - .38; o = underframe(top=1.1); sm = []; k = 9; h = (e - f) / k
    o += [rbox(-W / 2 + .06, W / 2 - .06, f - .04, e, -B + .06, B - .06, 'M_y_soot', 0)]
    for i in range(k):
        a, b = f + h * i + .005, f + h * (i + 1) - .005
        for q in (-1, 1): o += [rbox(*sorted((q * (W / 2 - .06), q * (W / 2 - .02))), a, b, *sorted((g * .86, g * B)), mat, .007, grid=1.1) for g in (-1, 1)]
        o += [rbox(-W / 2 + .06, W / 2 - .06, a, b, *sorted((g * (B - .06), g * (B - .02))), mat, .007, grid=1.4) for g in (-1, 1)]
    for q in (-1, 1):
        X = lambda a, b: tuple(sorted((q * a, q * b))); o += [rbox(*X(W / 2 - .03, W / 2 + .02), f - .05, e + .02, z - .035, z + .035, 'M_y_iron', .006) for z in (-B + .03, -1.9, -.9, .9, 1.9, B - .03)]
        for g in (-1, 1): o += hp.flat([hp.strut((q * (W / 2 - .005), f + .04, g * .98), (q * (W / 2 - .005), e - .06, g * 1.84), .05, .03, 'M_y_iron', .004), hp.strut((q * (W / 2 - .005), e - .06, g * 1.96), (q * (W / 2 - .005), f + .04, g * (B - .08)), .05, .03, 'M_y_iron', .004)])
        o += [rbox(*X(W / 2, W / 2 + .045), f - .02, e - .04, -.9, .9, mat, .01, grid=.6), rbox(*X(W / 2, W / 2 + .05), e - .05, e + .02, -1.9, 1.9, 'M_y_iron', .008), rbox(*X(W / 2, W / 2 + .06), f - .07, f - .02, -1.0, 1.9, 'M_y_iron', .006)] + [rbox(*X(W / 2 + .04, W / 2 + .07), f, e - .06, z - .04, z + .04, mat, .008) for z in (-.84, 0, .84)] + [rbox(*X(W / 2 + .04, W / 2 + .07), y - .04, y + .04, -.84, .84, mat, .008) for y in (f + .06, (f + e) / 2, e - .12)] + [hp.box((.05, .09, .24), at=(q * (W / 2 + .08), (f + e) / 2 - .2, -.8), mat='M_y_yellow', bevel=.01, seg=1)]
        sm += [sign(f'wagon_{n}', (q * (W / 2 - .02), f + .42, -q * 2.0 * -1), (q, 0, 0), height=.2, offset=.01), sign('tare', (q * (W / 2 - .02), f + .2, q * 2.0), (q, 0, 0), height=.075, offset=.01), sign('return', (q * (W / 2 - .02), f + .16, -q * 2.0), (q, 0, 0), height=.07, offset=.01), stain('leak_rust_1', (q * (W / 2 - .02), e - .5, q * 1.5), (q, 0, 0), (.6, .95), offset=.012)]
        if salt: sm.append(sign('salt', (q * (W / 2 - .02), f + 1.1, -q * 2.0), (q, 0, 0), height=.42, offset=.01))
    for g in (-1, 1): o += [rbox(x - .04, x + .04, f - .05, e + .1, *sorted((g * (B - .03), g * (B + .02))), 'M_y_iron', .006) for x in (-W / 2 + .06, -.45, .45, W / 2 - .06)] + ladder((1.0 * g, f - .2, g * (B + .06)), (1.0 * g, H - .3, g * (B + .06)), .34, .3, (0, 0, g), .05, 'M_y_white')
    r = [(-W / 2 - .06, e - .01), *[(math.sin(t) * (W / 2 + .06) / math.sin(.62), e + (math.cos(t) - math.cos(.62)) * (H - e - .01) / (1 - math.cos(.62))) for t in (-.62 + 1.24 * i / 10 for i in range(11))], (W / 2 + .06, e - .01)]; o += [hp.prism(r, 2 * B + .14, plane='xy', mat='M_y_galv', bevel=.008, seg=1)] + [hp.box((.5, .1, .24), at=(0, H - .04, z), mat='M_y_galv', bevel=.01, seg=1) for z in (-1.4, 1.4)]
    at = ((x0 + x1) / 2, y0, (z0 + z1) / 2); s.add(hp.move(o, at=at)); s.small(hp.move(sm, at=at)); s.oil.append((at[0], at[2], 1.6, .5))
def clock(s, at, normal=(0, 0, 1), r=.42, hands=(5, 47)):
    """The company's clock. It is always right."""
    n = Vector(normal); yaw = math.degrees(math.atan2(n.x, n.z)); o = [hp.cyl(r + .05, .14, axis='z', mat='M_y_green', verts=30, bevel=.03, seg=2), hp.cyl(r, .02, at=(0, 0, .072), axis='z', mat='M_y_white', verts=30, bevel=0)]
    for i in range(12): t = math.tau * i / 12; o.append(hp.box((.02, .09 if i % 3 == 0 else .05, .006), at=(math.sin(t) * r * .84, math.cos(t) * r * .84, .085), rot=(0, 0, -math.degrees(t)), mat='M_y_soot', bevel=0))
    for t, l, w in ((math.tau * (hands[0] + hands[1] / 60) / 12, r * .5, .035), (math.tau * hands[1] / 60, r * .78, .022)): o.append(hp.box((w, l, .008), at=(math.sin(t) * l * .42, math.cos(t) * l * .42, .095), rot=(0, 0, -math.degrees(t)), mat='M_y_soot', bevel=0))
    s.add(hp.move(o, at=at, rot=(0, yaw, 0)))
def buckets(s, at, normal, n=4):
    """Fire buckets on their board."""
    N = Vector(normal); yaw = math.degrees(math.atan2(N.x, N.z)); o = [timber((n * .36 + .1, .16, .03), (0, .34, .02), new=True)]
    for i in range(n): x = (i - (n - 1) / 2) * .36; o += [hp.lathe([(.001, -.15), (.1, -.15), (.135, .11), (.145, .115), (.13, .1), (.09, -.12), (.001, -.12)], at=(x, 0, .16), mat='M_paint_red', verts=14), hp.tube([(x - .13, .1, .16), (x - .06, .28, .1), (x + .06, .28, .1), (x + .13, .1, .16)], .007, 'M_y_iron', 5, fillet=.05)]
    s.add(hp.move(o, at=at, rot=(0, yaw, 0)))
def trough(s, side, W, z0, z1):
    """Concrete cable trough with lids, sunk beside the wall."""
    x = side * (W / 2 - .4 - .5); n = round((z1 - z0) / .9); L = (z1 - z0) / n
    for i in range(n):
        if RR.random() < .05: continue
        s.add(hp.box((.42, .05, L - .02), at=(x + RR.uniform(-.008, .008), YD + .008, z0 + L * (i + .5)), rot=(0, RR.uniform(-.8, .8), 0), mat='M_y_concrete', bevel=.01, seg=1))
def plain(s, sec):
    """Everything whose shape follows from its collider alone."""
    i = {}; vans = [('M_box_oxide', 0), ('M_paint_grey', 1), ('M_box_oxide', 2), ('M_box_green', 0)]
    for c in CAR[sec]['colliders']:
        k = c['kind']; q = i[k] = i.get(k, 0) + 1
        if k == 'sleepers': sleeper_stack(s, c, 'perway' if q % 3 == 1 else None)
        elif k == 'railstack': rail_stack(s, c)
        elif k == 'cabledrum': cable_drum(s, c)
        elif k == 'buffer': buffer_stop(s, c)
        elif k == 'parked': stub(s, c['c'][0], c['c'][2]); van(s, c, *vans[(q + len(sec)) % 4]) if c['wagon'] == 'van' else flat_wagon(s, c, q % 3)
        elif k == 'crate': x0, x1, y0, y1, z0, z1 = ext(c); b, m = crate((c['c'][0], y0, c['c'][2]), c['s'], ('steel', 'case')[q % 2], ('M_paint_orange', 'M_box_sand', 'M_box_green')[q % 3]); s.add(b); s.small(m)
def shell(s, sec, front=None, rear=False, conduits=True, lamps=9.0):
    """Side walls with their portals, lamps and cables."""
    C = CAR[sec]; W, _, L = C['size']; road = {}
    for p in C['points']:
        e = next(t for t in C['tracks'] if t['id'] == p['from']); road[p['from']] = p['from'].upper()
    ports = [m for m in C['markers'] if m['type'] == 'portal']
    for side in (-1, 1):
        here = [m for m in ports if m['p'][0] * side > 0]; gaps = [(m['p'][2], 1.95, 3.75) for m in here]; wall(s, 'x', side * (W / 2 - .4), -side, -L / 2, L / 2, gaps); zs = [g[0] for g in gaps]
        for m in here: _, r, d = m['name'].split('_'); portal(s, m, W, r.upper(), d)
        if conduits: conduit(s, side, W, -L / 2, L / 2, skip=zs)
        n = round(L / lamps); [wall_lamp(s, side, W, z) for z in (-L / 2 + L * (i + .5) / n + (1.7 if side > 0 else -1.7) for i in range(n)) if all(abs(z - g) > 1.2 for g in zs)]
