"""What the floats, breakfast and the far Cut are made of. Game space like hp_lib: metres, +X right, +Y up, -Z forward.

A Yard collects quads into one mesh per material and lays its own uv, in metres: on timber v runs along the grain, on everything else v is up on walls. A material name that ends in '*' uses the second paint (M_b_wood*: bare timber instead of tarred).
    y = Yard(3); y.plank(x0, x1, y0, y1, z0, z1); y.box('M_b_iron', ...); y.tube('M_b_rope', pts, .02); y.sign('lot_0', at, normal, up, height); y.node('hull')
`hide` leaves faces out: l r (x) b t (y) k f (z, k is -z). `ch` is a chamfer that carries the edge wear."""
import bpy, bmesh, json, math, os, random, sys
from contextlib import contextmanager
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.abspath(f'{HERE}/..'))
import hp_lib as hp
from mathutils import Matrix, Vector as V
TAU = 2 * math.pi; LAYOUT = hp.layout(); WOOD, RAW, IRON, ROPE, SALT, RED, CREAM, CLOTH, DARK, GLOW, SIGN = 'M_b_wood', 'M_b_wood*', 'M_b_iron', 'M_b_rope', 'M_b_salt', 'M_b_red', 'M_b_cream', 'M_b_cloth', 'M_b_dark', 'M_glow_white', 'M_decal_b'
SIGNS = json.load(open(f'{HERE}/barge_signs.json')) if os.path.exists(f'{HERE}/barge_signs.json') else {'size': 1024, 'rects': {}}
def lerp(a, b, t): return a + (b - a) * t
def ext(c): (x, y, z), (w, h, d) = c['c'], c['s']; return x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2
AX = [V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))]

class Yard:
    def __init__(s, seed=1): s.r = random.Random(seed); s.b = {}; s.stack = [Matrix()]
    @contextmanager
    def at(s, pos=(0, 0, 0), rot=(0, 0, 0), scale=1):
        rx, ry, rz = (math.radians(a) for a in rot); s.stack.append(s.stack[-1] @ Matrix.Translation(V(pos)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((*((scale,) * 3 if not isinstance(scale, tuple) else scale), 1)))
        try: yield s
        finally: s.stack.pop()
    def add(s, mat, pts, faces, edges=None, grain=None, uvs=None, off=None):
        """pts and grain in the local frame; faces counter-clockwise from outside. uvs: one list of (u, v) per face, else in metres."""
        B = s.b.setdefault(mat, ([], [], [], [])); m = s.stack[-1]; o = len(B[0]); turn = m.to_3x3().determinant() < 0; off = off if off is not None else (s.r.random() * 3, s.r.random() * 3) if grain is not None else (0, 0); L = [V(p) for p in pts]; B[0].extend(m @ p for p in L)
        for i, f in enumerate(faces):
            if uvs: t = uvs[i]
            else:
                a, b, c = L[f[0]], L[f[1]], L[f[2]]; n = (b - a).cross(c - a); n = n.normalized() if n.length > 1e-9 else V((0, 1, 0)); g = V(grain) if grain is not None else None
                if g is not None and abs(n.dot(g)) < .7: w = n.cross(g).normalized(); t = [(L[k].dot(w) + off[0], L[k].dot(g) + off[1]) for k in f]
                else:
                    ax, ay, az = abs(n.x), abs(n.y), abs(n.z); t = [((L[k].x, -L[k].z) if ay >= ax and ay >= az else (-L[k].z * (1 if n.x > 0 else -1), L[k].y) if ax >= az else (L[k].x * (1 if n.z > 0 else -1), L[k].y)) for k in f]
            B[1].append([o + k for k in (reversed(f) if turn else f)]); B[2].append(edges[i] if edges else 0.0); B[3].append(list(reversed(t)) if turn else list(t))
        return s
    def box(s, mat, x0, x1, y0, y1, z0, z1, ch=0, hide='', grain=None, wear=1.0, off=None):
        lo, hi = (x0, y0, z0), (x1, y1, z1); H = {'l': (0, -1), 'r': (0, 1), 'b': (1, -1), 't': (1, 1), 'k': (2, -1), 'f': (2, 1)}; hid = {H[q] for q in hide}; ch = min(ch, *(abs(b - a) * .4 for a, b in zip(lo, hi))); P, F, E, ix = [], [], [], {}
        def pt(S, ax):
            if not ch: ax = 0
            k = (S, ax)
            if k not in ix: ix[k] = len(P); P.append([(hi if S[a] > 0 else lo)[a] - (0 if a == ax or not ch or (a, S[a]) in hid else S[a] * ch) for a in range(3)])
            return ix[k]
        def face(q, n, e):
            a, b, c = (V(P[i]) for i in q[:3]); F.append(q if (b - a).cross(c - a).dot(V(n)) >= 0 else q[::-1]); E.append(e)
        for ax in range(3):
            a1, a2 = [a for a in range(3) if a != ax]
            def S(t, u, v): q = [0, 0, 0]; q[ax], q[a1], q[a2] = t, u, v; return tuple(q)
            for g in (-1, 1):
                n = [0, 0, 0]; n[ax] = g
                if (ax, g) not in hid: face([pt(S(g, u, v), ax) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], n, 0)
            if ch:
                for u in (-1, 1):
                    for v in (-1, 1):
                        if (a1, u) in hid or (a2, v) in hid: continue
                        n = [0, 0, 0]; n[a1], n[a2] = u, v; face([pt(S(-1, u, v), a1), pt(S(1, u, v), a1), pt(S(1, u, v), a2), pt(S(-1, u, v), a2)], n, wear)
        if ch:
            for a in (-1, 1):
                for b in (-1, 1):
                    for c in (-1, 1):
                        if not {(0, a), (1, b), (2, c)} & hid: face([pt((a, b, c), k) for k in range(3)], (a, b, c), wear)
        return s.add(mat, P, F, E, grain, off=off)
    def plank(s, x0, x1, y0, y1, z0, z1, mat=WOOD, ch=0, hide='', wear=1.0):
        d = (x1 - x0, y1 - y0, z1 - z0); return s.box(mat, x0, x1, y0, y1, z0, z1, ch, hide, AX[max(range(3), key=lambda i: d[i])], wear)
    def board(s, a, b, w, n, t=.01, mat=WOOD, tip=0):
        """The outside of one plank from a to b: a face with its two long edges broken, nothing behind it. w: width, n: outward."""
        a, b, n = V(a), V(b), V(n).normalized(); g = (b - a).normalized(); u = n.cross(g).normalized() * (w / 2); c = u.normalized() * min(t, w * .2); P = [a - u - n * t, b - u - n * t, b - u + c, a - u + c, b + u - c, a + u - c, b + u - n * t, a + u - n * t]
        f = [[0, 1, 2, 3], [3, 2, 4, 5], [5, 4, 6, 7]]; q = (P[2] - P[3]).cross(P[4] - P[3]).dot(n) < 0; return s.add(mat, P, [k[::-1] if q else k for k in f], [.8, 0, .8], g)
    def beam(s, a, b, w, h, mat=WOOD, ch=0, up=(0, 1, 0), hide=''):
        a, b = V(a), V(b); d = b - a; L = d.length; z = d / L; x = V(up).cross(z); x = x.normalized() if x.length > 1e-4 else V((1, 0, 0)); y = z.cross(x); s.stack.append(s.stack[-1] @ Matrix(((x.x, y.x, z.x, a.x), (x.y, y.y, z.y, a.y), (x.z, y.z, z.z, a.z), (0, 0, 0, 1))))
        try: return s.box(mat, -w / 2, w / 2, -h / 2, h / 2, 0, L, ch, hide, AX[2] if 'wood' in mat else None)
        finally: s.stack.pop()
    def tube(s, mat, pts, r, n=5, caps=True, closed=False):
        pts = [V(p) for p in pts]; N = len(pts); P, F, T, prev, l = [], [], [], None, 0; R = r if callable(r) else (lambda t: r)
        for i, p in enumerate(pts):
            a = pts[(i - 1) % N] if i or closed else p; b = pts[(i + 1) % N] if i < N - 1 or closed else p; t = (b - a).normalized(); u = t.orthogonal() if prev is None else prev - t * prev.dot(t); u = u.normalized() if u.length > 1e-5 else t.orthogonal().normalized(); prev = u; w = t.cross(u); q = R(i / max(1, N - 1)); P += [p + (u * math.cos(TAU * j / n) + w * math.sin(TAU * j / n)) * q for j in range(n)]
        for i in range(N if closed else N - 1):
            a, b = i * n, (i + 1) % N * n; d = (pts[(i + 1) % N] - pts[i]).length; q = R(0) * TAU
            for j in range(n): F.append([a + j, a + (j + 1) % n, b + (j + 1) % n, b + j]); T.append([(j / n * q, l), ((j + 1) / n * q, l), ((j + 1) / n * q, l + d), (j / n * q, l + d)])
            l += d
        if caps and not closed: F += [list(range(n - 1, -1, -1)), list(range((N - 1) * n, N * n))]; T += [[(math.cos(j) * R(0), math.sin(j) * R(0)) for j in range(n)]] * 2
        return s.add(mat, P, F, None, None, T)
    def cyl(s, mat, r, y0, y1, at=(0, 0, 0), n=10, r2=None, caps='ab', axis='y', edge=0):
        """Cylinder or cone standing on y0..y1 at `at`; caps: a below, b above."""
        return s.turn(mat, [(r, y0), (r if r2 is None else r2, y1)], at, n, axis, caps, edge)
    def turn(s, mat, prof, at=(0, 0, 0), n=12, axis='y', caps='', edge=0):
        """A profile [(radius, height)] going up, turned round an axis."""
        P, F, T, E = [], [], [], []; k = {'y': lambda a, b, t: (b, t, a), 'x': lambda a, b, t: (t, a, b), 'z': lambda a, b, t: (a, b, t)}[axis]; at = V(at)
        for r, t in prof: P += [at + V(k(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), t)) for i in range(n)]
        for j in range(len(prof) - 1):
            R = max(prof[j][0], prof[j + 1][0]) * TAU
            for i in range(n): q = (i + 1) % n; F.append([j * n + i, j * n + q, (j + 1) * n + q, (j + 1) * n + i]); E.append(edge); T.append([(i / n * R, prof[j][1]), ((i + 1) / n * R, prof[j][1]), ((i + 1) / n * R, prof[j + 1][1]), (i / n * R, prof[j + 1][1])])
        for c, j in (('a', 0), ('b', len(prof) - 1)):
            if c in caps: f = [j * n + i for i in range(n)]; F.append(f[::-1] if c == 'a' else f); E.append(0); g = [(prof[j][0] * math.cos(TAU * i / n), prof[j][0] * math.sin(TAU * i / n)) for i in range(n)]; T.append(g[::-1] if c == 'a' else g)
        return s.add(mat, P, F, E, None, T)
    def sheet(s, mat, f, nu, nv, up=(0, 1, 0), uv=None):
        """Grid of f(u, v), u and v 0..1, turned to look along `up`."""
        P = [V(f(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]; F = [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]; q = F[len(F) // 2]
        if (P[q[1]] - P[q[0]]).cross(P[q[2]] - P[q[0]]).dot(V(up)) < 0: F = [x[::-1] for x in F]
        return s.add(mat, P, F, None, None, [[uv(k % (nu + 1) / nu, k // (nu + 1) / nv) for k in x] for x in F] if uv else None)
    def sign(s, name, at, normal, up=(0, 1, 0), height=.3, off=.005):
        x, y, w, h = SIGNS['rects'][name]; S = SIGNS['size']; n = V(normal).normalized(); u = V(up); u = (u - n * u.dot(n)).normalized(); r = u.cross(n); c = V(at) + n * off; W = height * w / h / 2; H = height / 2; return s.add(SIGN, [c - r * W - u * H, c + r * W - u * H, c + r * W + u * H, c - r * W + u * H], [[0, 1, 2, 3]], None, None, [[(x / S, 1 - (y + h) / S), ((x + w) / S, 1 - (y + h) / S), ((x + w) / S, 1 - y / S), (x / S, 1 - y / S)]])
    def bolts(s, pts, n, r=.022, h=.014, mat=IRON):
        n = V(n).normalized(); u = n.orthogonal().normalized(); w = n.cross(u)
        for p in pts: p = V(p); s.add(mat, [p + (u * math.cos(TAU * j / 5) + w * math.sin(TAU * j / 5)) * r for j in range(5)] + [p + n * h], [[j, (j + 1) % 5, 5] for j in range(5)], [.7] * 5)
        return s
    def coil(s, at, r=.24, turns=3, t=.02, n=11):
        s.tube(ROPE, [V(at) + V((math.cos(TAU * i / n) * (r - t * 2.1 * i / n), t * .9 + .012 * math.sin(i * 1.7), math.sin(TAU * i / n) * (r - t * 2.1 * i / n))) for i in range(turns * n + 1)], t, 4)
    def tris(s): return sum(len(f) - 2 for b in s.b.values() for f in b[1])
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        out = []
        for mat, (vs, fs, es, ts) in s.b.items():
            base = mat.rstrip('*'); bm = bmesh.new(); vv = [bm.verts.new(hp.P(v)) for v in vs]; lay = bm.faces.layers.float.new('edge'); uv = bm.loops.layers.uv.new('UVMap')
            for f, e, t in zip(fs, es, ts):
                try: q = bm.faces.new([vv[i] for i in f])
                except ValueError: continue
                q[lay] = e
                for l, c in zip(q.loops, t): l[uv].uv = c
            me = bpy.data.meshes.new(base); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(base, me); bpy.context.scene.collection.objects.link(o); me.materials.append(hp.mat(base))
            if base != SIGN and 'halo' not in base: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
            if mat.endswith('*'): o['paint2'] = True
            out.append(o)
        s.b = {}; return hp.group(name, out, pivot, parent, extras)
def done(path, ao=24, distance=1.6, ground=None, preview=None, **k):
    n = hp.finish(samples=ao, distance=distance, uv=False, ground=ground); hp.export(path)
    if preview: hp.preview(preview, **k)
    return n
