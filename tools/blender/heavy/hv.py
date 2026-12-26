"""Builders for the heavy vehicles (gun deck, prime mover, outriders, skiff). Game space like hp_lib: metres, +X right, +Y up, -Z forward.

A Kit collects parts into one mesh per material, which keeps thousands of parts cheap. Parts are placed in the current frame:
    k = Kit()
    k.box('M_steel', (w, h, d), (x, y, z))
    with k.at((x, y, z), normal=(0, 0, 1)):      # local x = right, y = up, z = out of the surface
        k.slab('M_paint_white', 1.2, .8, .02)    # plate lying on the surface, back face left out
    root = k.node('crate')                       # one hp.group node
Material names may end in '*' to use the material's second paint colour. `ch` is the chamfer; chamfers carry the edge-wear mask.
Bolts, rivets, small decals and everything built inside `with k.fine():` end up in a child node NS_<name>: no shadow, hidden from afar.
k.light() and k.emit() add LIGHT_ and EMIT_ locators in the current frame.
"""
import bpy, bmesh, math, os, random, sys
from contextlib import contextmanager
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
import hp_lib as hp
from mathutils import Matrix, Vector as V

TAU = 2 * math.pi
rnd = random.Random(7)
def lerp(a, b, t): return a + (b - a) * t
def frame(at=(0, 0, 0), normal=(0, 0, 1), up=(0, 1, 0)):
    """Matrix with local X = up x normal, Y = up, Z = normal."""
    n = V(normal).normalized(); u = V(up); u = u - n * u.dot(n); u = u.normalized() if u.length > 1e-4 else V((0, 0, -1)); r = u.cross(n)
    return Matrix(((r.x, u.x, n.x, at[0]), (r.y, u.y, n.y, at[1]), (r.z, u.z, n.z, at[2]), (0, 0, 0, 1)))
def euler(at=(0, 0, 0), rot=(0, 0, 0)):
    rx, ry, rz = (math.radians(a) for a in rot); return Matrix.Translation(V(at)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')
def along(a, b, up=(0, 1, 0)):
    """Frame at a whose Z axis runs to b (for beams and pipes)."""
    d = V(b) - V(a); return frame(a, d, up if abs(d.normalized().dot(V(up))) < .98 else (0, 0, -1))
def inset(pts, c):
    """Offset a CCW 2D polygon inwards by c (mitred)."""
    out = []; n = len(pts)
    for i in range(n):
        a, b, d = (V((*pts[(i + k - 1) % n], 0)) for k in range(3)); e1, e2 = (b - a).normalized(), (d - b).normalized(); n1, n2 = V((-e1.y, e1.x, 0)), V((-e2.y, e2.x, 0)); m = n1 + n2
        s = c / max(.35, m.length_squared / 2) if m.length > 1e-4 else c; out.append((b.x + m.x * s, b.y + m.y * s))
    return out
def ccw(pts): return list(pts) if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, list(pts[1:]) + [pts[0]])) > 0 else list(reversed(pts))
def arc(cx, cy, r, a0, a1, n): return [(cx + r * math.cos(math.radians(lerp(a0, a1, i / n))), cy + r * math.sin(math.radians(lerp(a0, a1, i / n)))) for i in range(n + 1)]
def fit(name, w, h):
    """Decal height that keeps the artwork inside w x h."""
    r = hp.DECALS['rects'][name]; return min(h, w * r[3] / r[2])
def cuts(a, b, step, jitter=0.0, r=None):
    """Split a..b into cells of about `step`, optionally uneven."""
    n = max(1, round(abs(b - a) / step)); xs = [lerp(a, b, i / n) for i in range(n + 1)]; r = r or rnd
    if jitter: w = (b - a) / n; xs = [x if i in (0, n) else x + r.uniform(-jitter, jitter) * w for i, x in enumerate(xs)]
    return xs

class _MB:
    def __init__(s): s.vs, s.fs, s.fe, s.fg = [], [], [], []

class Kit:
    def __init__(s, seed=None): s.mb = {}; s.ns = {}; s.isfine = 0; s.stack = [Matrix()]; s.objs = []; s.gs = [0.0]; s.locs = []; s.r = random.Random(seed) if seed is not None else rnd
    # ── frames
    @property
    def m(s): return s.stack[-1]
    @contextmanager
    def at(s, pos=(0, 0, 0), normal=None, up=(0, 1, 0), rot=None, mat=None, g=0.0):
        """Work in a local frame. normal/up orient a surface; rot is Euler degrees; g adds grime to everything inside."""
        m = mat if mat is not None else frame(pos, normal, up) if normal is not None else euler(pos, rot or (0, 0, 0)); s.stack.append(s.m @ m); s.gs.append(s.gs[-1] + g)
        try: yield s
        finally: s.stack.pop(); s.gs.pop()
    @contextmanager
    def flip(s, axis='x', on=True):
        """Mirror everything built inside (decals stay readable)."""
        s.stack.append(s.m @ Matrix.Diagonal([-1 if on and a == axis else 1 for a in 'xyz'] + [1]))
        try: yield s
        finally: s.stack.pop()
    @contextmanager
    def fine(s):
        """Small detail: goes to the NS_ node."""
        s.isfine += 1
        try: yield s
        finally: s.isfine -= 1
    # ── locators
    def loc(s, name, p=(0, 0, 0), d=None, up=(0, 1, 0), **extras):
        """Empty at p, its -Z looking along d."""
        w = s.m @ V(p); R = s.m.to_3x3()
        if d is None: m = Matrix.Translation(w)
        else: n = -(R @ V(d)).normalized(); u = R @ V(up); m = frame(w, n, u if abs(n.dot(u.normalized())) < .95 else (0, 0, 1))
        s.locs.append((name, m, extras)); return s
    def light(s, p=(0, 0, 0), d=(0, 0, 1), color='white', intensity=1.0, size=1.4, facing=1, light=0, kind='steady'):
        x = dict(color=color, intensity=intensity, size=size, kind=kind); x.update({k: v for k, v in (('facing', facing), ('light', light)) if v}); return s.loc('LIGHT_', p, d, **x)
    def emit(s, kind, p=(0, 0, 0), name='', **extras): return s.loc(f'EMIT_{kind}_{name}', p, **extras)
    # ── raw geometry
    def add(s, mat, pts, faces, edges=None, g=0.0):
        """pts in the local frame, faces counter-clockwise from outside, edges = wear per face (0..1)."""
        b = (s.ns if s.isfine else s.mb).setdefault(mat, _MB()); m = s.m; f_ = m.to_3x3().determinant() < 0; o = len(b.vs); b.vs += [m @ V(p) for p in pts]; g += s.gs[-1]
        for i, f in enumerate(faces): b.fs.append([o + j for j in (reversed(f) if f_ else f)]); b.fe.append(edges[i] if edges else 0.0); b.fg.append(g)
        return s
    def hp(s, objs):
        """Take over objects made with hp_lib, moved into the current frame."""
        objs = hp.flat(objs); m = hp.C @ s.m @ hp.CI
        for o in objs:
            o.data.transform(m)
            if m.determinant() < 0: o.data.flip_normals()
        s.objs += objs; return s
    # ── solids
    def box(s, mat, size, c=(0, 0, 0), ch=.012, hide='', warp=None, g=0.0, wear=1.0, rot=None):
        """Chamfered box. hide: faces to leave out, from l r (x) b t (y) k f (z). warp(p) may bend the corner points."""
        if rot:
            with s.at(c, rot=rot): return s.box(mat, size, (0, 0, 0), ch, hide, warp, g, wear)
        w, h, d = (abs(x) / 2 for x in size); ch = min(ch, w * .8, h * .8, d * .8); H = {'l': (0, -1), 'r': (0, 1), 'b': (1, -1), 't': (1, 1), 'k': (2, -1), 'f': (2, 1)}; hid = {H[q] for q in hide}; half = (w, h, d); P = []; ix = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    S = (sx, sy, sz)
                    for ax in range(3):
                        p = [S[a] * (half[a] - (0 if a == ax or (a, S[a]) in hid else ch)) for a in range(3)]; ix[(S, ax)] = len(P); P.append([p[i] + c[i] for i in range(3)])
        if warp: P = [warp(V(p)) for p in P]
        F, E = [], []
        def quad(a, b, c_, d_, e, n):   # orient by the outward normal n
            q = [a, b, c_, d_] if d_ is not None else [a, b, c_]; u, v, t = (V(P0[i]) for i in q[:3])
            if (v - u).cross(t - u).dot(V(n)) < 0: q.reverse()
            F.append(q); E.append(e)
        P0 = [[p[i] for i in range(3)] for p in P] if not warp else [[S[a] * (half[a] - (0 if a == ax or (a, S[a]) in hid else ch)) for a in range(3)] for (S, ax) in ix]
        for ax in range(3):
            a1, a2 = [a for a in range(3) if a != ax]
            for sg in (-1, 1):
                if (ax, sg) in hid: continue
                def cn(u, v): S = [0, 0, 0]; S[ax] = sg; S[a1] = u; S[a2] = v; return ix[(tuple(S), ax)]
                n = [0, 0, 0]; n[ax] = sg; quad(cn(-1, -1), cn(1, -1), cn(1, 1), cn(-1, 1), 0.0, n)
        if ch > 1e-5:
            for ax in range(3):      # edges running along ax
                a1, a2 = [a for a in range(3) if a != ax]
                for u in (-1, 1):
                    for v in (-1, 1):
                        if (a1, u) in hid or (a2, v) in hid: continue
                        def cn(t, face): S = [0, 0, 0]; S[ax] = t; S[a1] = u; S[a2] = v; return ix[(tuple(S), face)]
                        n = [0, 0, 0]; n[a1] = u; n[a2] = v; quad(cn(-1, a1), cn(1, a1), cn(1, a2), cn(-1, a2), wear, n)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        S = (sx, sy, sz)
                        if any((a, S[a]) in hid for a in range(3)): continue
                        quad(ix[(S, 0)], ix[(S, 1)], ix[(S, 2)], None, wear, S)
        return s.add(mat, P, F, E, g)
    def slab(s, mat, w, h, t, x=0.0, y=0.0, z=0.0, ch=.008, grid=0.0, g=0.0, wear=1.0, ring=0.0):
        """Plate lying in the local XY plane, facing +Z, without a back. grid (cell size) and ring (loops this far from the rim) add vertices so baked shading has something to hold on to."""
        ch = min(ch, t * .9, w * .4, h * .4); iw, ih = w / 2 - ch, h / 2 - ch; P, F, E = [], [], []
        def lines(q): a = q - ring if ring and q > ring * 1.4 else q; m = max(1, math.ceil(2 * a / grid)) if grid else 1; return ([-q] if a < q else []) + [lerp(-a, a, i / m) for i in range(m + 1)] + ([q] if a < q else [])
        fx, fy = lines(iw), lines(ih); nx, ny = len(fx) - 1, len(fy) - 1
        for j in range(ny + 1): P += [(x + a, y + fy[j], z + t) for a in fx]
        q = lambda i, j: j * (nx + 1) + i
        for j in range(ny): F += [[q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)] for i in range(nx)]; E += [0.0] * nx
        rim = [q(i, 0) for i in range(nx)] + [q(nx, j) for j in range(ny)] + [q(i, ny) for i in range(nx, 0, -1)] + [q(0, j) for j in range(ny, 0, -1)]; n = len(rim); b = len(P); sx, sy = (w / 2) / iw if iw else 1, (h / 2) / ih if ih else 1
        P += [(x + (P[i][0] - x) * sx, y + (P[i][1] - y) * sy, z + t - ch) for i in rim]; b2 = len(P); crn = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; P += [(x + a * w / 2, y + c * h / 2, z) for a, c in crn]
        F += [[b + i, b + (i + 1) % n, rim[(i + 1) % n], rim[i]] for i in range(n)]; E += [wear] * n; st = [0, nx, nx + ny, 2 * nx + ny, n]
        for k in range(4): F.append([b2 + k, b2 + (k + 1) % 4] + [b + (i % n) for i in range(st[k + 1], st[k] - 1, -1)]); E.append(0.0)
        return s.add(mat, P, F, E, g)
    def prism(s, mat, pts, z0, z1, ch=.01, back=False, front=True, g=0.0, wear=1.0, back_ch=False, ring=0.0):
        """Polygon in local XY extruded from z0 to z1 (z1 is the visible, chamfered side). ring adds an inner loop that far from the rim, so that dark corners do not smear across the whole face."""
        pts = ccw(pts); n = len(pts); ch = min(ch, abs(z1 - z0) * .9); I = inset(pts, ch) if ch else pts; P = [(a, b, z1) for a, b in I]; F, E = ([list(range(n))], [0.0]) if front else ([], [])
        if ring and front and min(math.dist(a, b) for a, b in zip(pts, pts[1:] + pts[:1])) > ring * 2.6:
            s.add(mat, [(a, b, z1) for a, b in I + inset(pts, ch + ring)], [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [list(range(n, 2 * n))], None, g); F, E = [], []
        if ch: P += [(a, b, z1 - ch) for a, b in pts]; F += [[n + i, n + (i + 1) % n, (i + 1) % n, i] for i in range(n)]; E += [wear] * n; k = n
        else: k = 0
        if back and back_ch and ch:
            b = len(P); P += [(a, b_, z0 + ch) for a, b_ in pts]; F += [[b + i, b + (i + 1) % n, k + (i + 1) % n, k + i] for i in range(n)]; E += [0.0] * n; c = len(P); P += [(a, b_, z0) for a, b_ in I]; F += [[c + i, c + (i + 1) % n, b + (i + 1) % n, b + i] for i in range(n)]; E += [wear] * n; F.append(list(range(c + n - 1, c - 1, -1))); E.append(0.0)
        else:
            b = len(P); P += [(a, b_, z0) for a, b_ in pts]; F += [[b + i, b + (i + 1) % n, k + (i + 1) % n, k + i] for i in range(n)]; E += [0.0] * n
            if back: F.append(list(range(b + n - 1, b - 1, -1))); E.append(0.0)
        return s.add(mat, P, F, E, g)
    def cyl(s, mat, r, h, c=(0, 0, 0), axis='y', n=16, ch=.01, r2=None, hide='', g=0.0, wear=1.0):
        """Cylinder or cone centred on c. hide 'a' (start cap) and/or 'b' (end cap)."""
        r2 = r if r2 is None else r2; ch = min(ch, h * .4, max(r, r2) * .5); ax = {'x': lambda a, b, t: (t, a, b), 'y': lambda a, b, t: (b, t, a), 'z': lambda a, b, t: (a, b, t)}[axis]; prof = []
        prof += [(r, -h / 2, 0)] if 'a' in hide or not ch else [(r - ch, -h / 2, 0), (r, -h / 2 + ch, wear)]; prof += [(r2, h / 2, 0)] if 'b' in hide or not ch else [(r2, h / 2 - ch, 0), (r2 - ch, h / 2, wear)]
        return s._rev(mat, prof, c, ax, n, 'a' not in hide, 'b' not in hide, g)
    def _rev(s, mat, prof, c, ax, n, capa, capb, g=0.0, phase=0.0):
        P, F, E = [], [], []
        for r, t, _ in prof: P += [tuple(q + w for q, w in zip(ax(r * math.cos(phase + TAU * i / n), r * math.sin(phase + TAU * i / n), t), c)) for i in range(n)]
        for j in range(len(prof) - 1):
            a, b = j * n, (j + 1) * n
            for i in range(n):
                k = (i + 1) % n; q = [a + i, a + k, b + k, b + i]
                if prof[j][0] < 1e-5: q = [a, b + k, b + i]
                elif prof[j + 1][0] < 1e-5: q = [a + i, a + k, b]
                F.append(q); E.append(prof[j + 1][2])
        if capa and prof[0][0] > 1e-5: F.append(list(range(n - 1, -1, -1))); E.append(0.0)
        if capb and prof[-1][0] > 1e-5: b = (len(prof) - 1) * n; F.append(list(range(b, b + n))); E.append(0.0)
        return s.add(mat, P, F, E, g)
    def lathe(s, mat, prof, c=(0, 0, 0), axis='y', n=24, caps=False, g=0.0, phase=0.0):
        """Revolve [(radius, height[, wear])], outside on the right-hand side of the path as height grows. Reverse the order for inner surfaces."""
        ax = {'x': lambda a, b, t: (t, a, b), 'y': lambda a, b, t: (b, t, a), 'z': lambda a, b, t: (a, b, t)}[axis]; return s._rev(mat, [(p[0], p[1], p[2] if len(p) > 2 else 0.0) for p in prof], c, ax, n, caps, caps, g, phase)
    def tube(s, mat, pts, r, n=8, fillet=0.0, caps=True, closed=False, g=0.0, fn=5):
        """Pipe, bar or hose along a polyline."""
        pts = hp.fillet_path(pts, fillet, fn) if fillet and not closed else [V(p) for p in pts]; N = len(pts); P, F = [], []; prev = None
        for i, p in enumerate(pts):
            a = pts[(i - 1) % N] if (i or closed) else p; b = pts[(i + 1) % N] if (i < N - 1 or closed) else p; t = (b - a).normalized()
            u = t.orthogonal().normalized() if prev is None else prev - t * prev.dot(t); u = u.normalized() if u.length > 1e-5 else t.orthogonal().normalized(); prev = u; w = t.cross(u); q = 1.0
            if 0 < i < N - 1: d1, d2 = (p - pts[i - 1]).normalized(), (pts[i + 1] - p).normalized(); q = 1 / max(.5, math.cos(d1.angle(d2, 0) / 2))
            P += [p + (u * math.cos(TAU * j / n) + w * math.sin(TAU * j / n)) * (r(i / (N - 1)) if callable(r) else r) * q for j in range(n)]
        for i in range(N if closed else N - 1):
            a, b = i * n, ((i + 1) % N) * n; F += [[a + j, a + (j + 1) % n, b + (j + 1) % n, b + j] for j in range(n)]
        if caps and not closed: F += [list(range(n - 1, -1, -1)), list(range((N - 1) * n, N * n))]
        return s.add(mat, P, F, None, g)
    def loft(s, mat, rings, closed=True, capa=False, capb=False, g=0.0, wear=None, flipn=False):
        """Skin between point loops of equal length. Outside is to the right when walking a loop counter-clockwise and moving to the next ring."""
        n = len(rings[0]); P = [p for r in rings for p in r]; F, E = [], []; m = n if closed else n - 1
        for j in range(len(rings) - 1):
            for i in range(m): k = (i + 1) % n; q = [j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i]; F.append(q[::-1] if flipn else q); E.append(wear(i, j) if wear else 0.0)
        if capa: F.append(list(range(n)) if flipn else list(range(n - 1, -1, -1))); E.append(0.0)
        if capb: o = (len(rings) - 1) * n; F.append(list(range(o + n - 1, o - 1, -1)) if flipn else list(range(o, o + n))); E.append(0.0)
        return s.add(mat, P, F, E, g)
    def quad(s, mat, a, b, c, d=None, two=False, g=0.0):
        P = [a, b, c] + ([d] if d is not None else []); f = list(range(len(P))); return s.add(mat, P * (2 if two else 1), [f] + ([[len(P) + i for i in reversed(f)]] if two else []), None, g)
    def sphere_heap(s, p, r, h, q, mat='M_salt', n=9):
        """Low irregular pile of loose material standing on p."""
        p = V(p); P = [p + V((r * a * math.cos(TAU * i / n) * q.uniform(.85, 1.15), h * b * q.uniform(.85, 1.15), r * a * math.sin(TAU * i / n) * q.uniform(.85, 1.15))) for a, b in ((1, 0), (.72, .5), (.34, .9)) for i in range(n)] + [p + V((0, h, 0))]
        F = [[j * n + (i + 1) % n, j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n] for j in range(2) for i in range(n)] + [[2 * n + (i + 1) % n, 2 * n + i, 3 * n] for i in range(n)]; return s.add(mat, P, F)
    # ── fasteners
    def rivets(s, mat, pts, r=.022, h=.012, n=4, g=0.0):
        """Domed rivets at local points on a surface facing +Z. Four triangles each."""
        P, F = [], []
        for i, p in enumerate(pts):
            z = p[2] if len(p) > 2 else 0.0; o = len(P); a0 = i * 1.7; P += [(p[0] + r * math.cos(a0 + TAU * j / n), p[1] + r * math.sin(a0 + TAU * j / n), z) for j in range(n)] + [(p[0], p[1], z + h)]; F += [[o + j, o + (j + 1) % n, o + n] for j in range(n)]
        if P:
            with s.fine(): s.add(mat, P, F, [.6] * len(F), g)
        return s
    def bolts(s, mat, pts, r=.024, h=.018, washer=True, g=0.0):
        """Hex bolt heads on a surface facing +Z, 16 triangles each (20 with a washer)."""
        P, F, E = [], [], []
        for i, p in enumerate(pts):
            z = p[2] if len(p) > 2 else 0.0; a0 = i * 2.1; o = len(P); ring = lambda q, zz: [(p[0] + q * math.cos(a0 + TAU * j / 6), p[1] + q * math.sin(a0 + TAU * j / 6), zz) for j in range(6)]
            if washer: P += ring(r * 1.55, z + .004); F.append([o + j for j in range(6)]); E.append(0.0); o += 6
            P += ring(r, z) + ring(r * .86, z + h); F += [[o + j, o + (j + 1) % 6, o + 6 + (j + 1) % 6, o + 6 + j] for j in range(6)]; E += [.7] * 6; F.append([o + 6 + j for j in range(6)]); E.append(0.0)
        if P:
            with s.fine(): s.add(mat, P, F, E, g)
        return s
    # ── decals and paint
    def decal(s, name, c=(0, 0, 0), h=.3, w=None, normal=(0, 0, 1), up=(0, 1, 0), u=(0, 1), v=(0, 1), off=.004, turn=0):
        """Decal quad centred on c in the local frame. u, v crop the artwork; turn rotates it in quarter turns."""
        x, y, W, H = hp.DECALS['rects'][name]; S = hp.DECALS['size']; asp = W * (u[1] - u[0]) / (H * (v[1] - v[0])); asp = 1 / asp if turn % 2 else asp; w = w or h * asp; R = s.m.to_3x3(); n = (R @ V(normal)).normalized(); up = R @ V(up); up = (up - n * up.dot(n)).normalized(); r = up.cross(n); p = s.m @ V(c) + n * off
        uv = [(u[0], v[1]), (u[1], v[1]), (u[1], v[0]), (u[0], v[0])]; uv = uv[turn % 4:] + uv[:turn % 4]; b = (s.ns if s.isfine or max(h, w) < .75 else s.mb).setdefault('M_decal', _MB()); o = len(b.vs); b.vs += [p - r * w / 2 - up * h / 2, p + r * w / 2 - up * h / 2, p + r * w / 2 + up * h / 2, p - r * w / 2 + up * h / 2]; b.fs.append([o, o + 1, o + 2, o + 3]); b.fe.append([((x + a * W) / S, 1 - (y + q * H) / S) for a, q in uv]); b.fg.append(0); return s
    def dquad(s, name, pts, u=(0, 1), v=(0, 1)):
        """Decal piece with free corners (bottom-left, bottom-right, top-right, top-left), for artwork laid over curved plating."""
        x, y, W, H = hp.DECALS['rects'][name]; S = hp.DECALS['size']; b = s.mb.setdefault('M_decal', _MB()); o = len(b.vs); b.vs += [s.m @ V(p) for p in pts]; f = [o, o + 1, o + 2, o + 3]; t = [((x + a * W) / S, 1 - (y + q * H) / S) for a, q in ((u[0], v[1]), (u[1], v[1]), (u[1], v[0]), (u[0], v[0]))]
        if s.m.to_3x3().determinant() < 0: f.reverse(); t.reverse()
        b.fs.append(f); b.fe.append(t); b.fg.append(0); return s
    def hazard(s, a, b, h=.12, normal=(0, 1, 0), name='hazard', off=.004, scale=1.0, start=None):
        """Hazard stripes along a line, artwork repeated at its natural proportions."""
        a, b = V(a), V(b); L = (b - a).length; d = (b - a) / L; up = V(normal).cross(d); x, y, W, H = hp.DECALS['rects'][name]; full = h * W / H * scale; t = 0.0; q = s.r.random() * .5 if start is None else start
        while t < L - 1e-4: l = min(L - t, full * (1 - q)); s.decal(name, a + d * (t + l / 2), h, l, normal, up, u=(q, q + l / full), off=off); t += l; q = 0.0
        return s
    _STEMS = dict(white=('meridian', [(208, 249), (691, 732), (479, 520), (337, 378)], (12, 150)), yellow=('foreman', [(411, 450), (277, 316), (21, 61)], (12, 144)), dark=('meridian_dark', [(277, 300), (122, 145)], (10, 88)))
    def paint(s, a, b, w=.12, color='white', normal=(0, 1, 0), dash=None, off=.004, seg=5.0):
        """Worn painted line from a to b. dash=(on, off) in metres."""
        a, b = V(a), V(b); L = (b - a).length; d = (b - a) / L; name, xs, (y0, y1) = s._STEMS[color]; W, H = hp.DECALS['rects'][name][2:]; up = d; t = 0.0
        while t < L - .01:
            run = min(dash[0], L - t) if dash else L - t; n = max(1, round(run / (w * seg)))
            for i in range(n):
                x0, x1 = s.r.choice(xs); l = run / n; v0, v1 = y0 / H, y1 / H
                if s.r.random() < .5: v0, v1 = v1, v0
                s.decal(name, a + d * (t + l * (i + .5)), l, w, normal, up, u=((x0 + 1) / W, (x1 - 1) / W), v=(v0, v1), off=off)
            t += run + (dash[1] if dash else 0)
        return s
    # ── output
    def objects(s, src=None):
        out = []; src = s.mb if src is None else src
        for mat, b in src.items():
            if not b.fs: continue
            base = mat.rstrip('*'); bm = bmesh.new(); vs = [bm.verts.new(hp.P(v)) for v in b.vs]; dec = mat == 'M_decal'; lay = bm.faces.layers.float.new('edge'); lg = bm.loops.layers.float.new('hv_g'); uvl = bm.loops.layers.uv.new('UVMap') if dec else None
            for f, e, g in zip(b.fs, b.fe, b.fg):
                try: q = bm.faces.new([vs[i] for i in f])
                except ValueError: continue
                if dec:
                    for l, t in zip(q.loops, e): l[uvl].uv = t
                else: q[lay] = e
                for l in q.loops: l[lg] = g
            me = bpy.data.meshes.new(base); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(base, me); bpy.context.scene.collection.objects.link(o); me.materials.append(hp.mat(base))
            if not dec: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(48))
            if dec: o['decal'] = True
            if mat.endswith('*'): o['paint2'] = True
            out.append(o)
        if src is s.mb: out += s.objs; s.objs = []
        src.clear(); return out
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None, xf=None):
        """Turn everything collected so far into one named node. xf places a node that was built around the origin (pivot stays 0)."""
        if name.split('_')[0] in ('WHEEL', 'FAN', 'SWING', 'SHAKE', 'BEACON', 'DRUM', 'DYN', 'NACELLE', 'LINK'):    # moving parts stay in one piece
            for m, b in s.ns.items():
                t = s.mb.setdefault(m, _MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
            s.ns = {}
        fine = s.objects(s.ns); o = hp.group(name, s.objects(), pivot, None if xf is not None else parent, extras)
        if fine: hp.group('NS_' + name, fine, pivot, o)
        if xf is not None:
            bpy.context.view_layer.update()
            if parent: o.parent = parent; o.matrix_parent_inverse = Matrix(); o.matrix_local = parent.matrix_world.inverted() @ hp.C @ xf @ hp.CI
            else: o.matrix_world = hp.C @ xf @ hp.CI
            bpy.context.view_layer.update()
        cnt = {}
        for n, m, x in s.locs:                                           # locators; names ending in '_' get numbered
            cnt[n] = cnt.get(n, 0) + 1; e = hp.empty(n + str(cnt[n]) if n.endswith('_') else n, parent=o, extras=x); e.matrix_world = hp.C @ m @ hp.CI
        s.locs = []; bpy.context.view_layer.update(); return o
    def tris(s): return sum(len(f) - 2 for q in (s.mb, s.ns) for b in q.values() for f in b.fs) + sum(len(p.vertices) - 2 for o in s.objs for p in o.data.polygons)

def finish(path, ao=24, distance=2.5, ground=None, preview=None, report=True):
    """hp.finish plus the per-part grime from Kit, then export."""
    import numpy as np
    keep = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        a = o.data.attributes.get('hv_g')
        if a: v = np.zeros(len(o.data.loops), np.float32); a.data.foreach_get('value', v); keep[o.name] = v; o.data.attributes.remove(o.data.attributes['hv_g'])
    n = hp.finish(samples=ao, distance=distance, ground=ground)
    for name, g in keep.items():
        me = bpy.data.objects[name].data
        if not g.any() or len(g) != len(me.loops): continue
        ca = me.color_attributes['masks']; buf = np.empty(len(g) * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); buf[:, 2] = np.clip(buf[:, 2] + g, 0, 1); ca.data.foreach_set('color', buf.ravel())
    if report:
        per = {}; ns = 0
        for o in bpy.context.scene.objects:
            if o.type == 'MESH':
                for p in o.data.polygons: m = o.data.materials[p.material_index].name; per[m] = per.get(m, 0) + len(p.vertices) - 2
                if o.name.startswith('NS_'): ns += sum(len(p.vertices) - 2 for p in o.data.polygons)
        print('[hv]', os.path.basename(path), n, f'triangles ({ns} in NS_ detail),', len(per), 'materials:', ', '.join(f'{k[2:]} {v}' for k, v in sorted(per.items(), key=lambda q: -q[1])))
    hp.export(path);
    if preview: hp.preview(preview)
    return n
