"""The Underwriter's kit: the hull (cloth on rings and longerons), sheet girders, gratings with their kerbs and painted lanes, cells in their nets, bulkheads, rails, valves, lamps, and the bake that lights them. Everything follows `cars7` of layout.json.

Frames: a section's own (lowest floor at AD). Hull works in the world and puts things into that frame: H.at(a, z, d) is the point of the hull at a degrees from the top (+ to the right), world z, d metres outside the cloth.
The hull is a round body with a keel fairing under it (fair()): the walks of the keel are wider than the round belly is at that height.
ASet.baked() writes the masks of src/convoy/shipmat.js: r sky that gets there, b working lamps (both square roots of a share), g edge wear, a the variant (paint2). Cloth lets a third of the light through while it is baked, gratings two thirds.
Raw helpers come from convoy/kit.py, tkit.py and office/okit.py (the light bake). KIT_OUT=<folder> redirects the export.
"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, p)) for p in ('..', '../convoy', '../office')]
import okit, kit, tkit, hp_lib as hp, bpy, math, random, json, time
import numpy as np
from mathutils import Vector
from tkit import lines_, ext, mesh, rbox, CAR, LAYOUT
AD, ST = LAYOUT['airY'], LAYOUT['storey']; CAR.update({c['id']: c for c in LAYOUT['cars7']}); SHIP = LAYOUT['ship']; AX = SHIP['axis']; SIGNS = json.load(open(f'{HERE}/ship_signs.json')); LAMP = 2.4; FAST = '--fast' in sys.argv; DARK = '--nobake' in sys.argv
SKIN, LINING, CELL, NET, GIRDER, GRATE, PLATE, SALT, DECAL = (f'M_a_{n}' for n in ('skin', 'lining', 'cell', 'net', 'girder', 'grateglass', 'plate', 'salt', 'sign')); DECAL = 'M_decal_a'
IVORY, PALE, SLATE, INK, ALU, DULL, WIRE, BRIGHT, AMBER, WAX, ROPE, RUB, BRASS, BLACK = (f'M_a_{n}' for n in ('ivory', 'pale', 'slate', 'ink', 'alu', 'dull', 'wire', 'bright', 'amber', 'wax', 'rope', 'rubber', 'brass', 'black')); LENS, RIP, CRIMSON = 'M_glow_tungsten', 'M_glow_plate', 'M_glow_wax'
kit.ALIAS.clear(); kit.ALIAS.update({f'M_{a}': f'M_a_{b}' for a, b in dict(paint_white='ivory', paint_grey='pale', paint_dark='slate', paint_yellow='ivory', paint_orange='amber', paint_red='wax', paint_teal='pale', paint_green='slate', steel='alu', steel_dark='dull', steel_clean='bright', rust='dull', galv='alu', rubber='rubber', brass='brass').items()})
ALBEDO = {SKIN: .55, LINING: .5, CELL: .45, NET: .3, SALT: .75, GIRDER: .4, GRATE: .4, PLATE: .45, BLACK: .01}; ALPHA = {SKIN: .65, LINING: .65, GRATE: .35, NET: .5, GIRDER: .7}
V3 = lambda *p: Vector(p)

# ── raw things
def uvmesh(vs, fs, uv, mat, sharp=38, new=True):
    """Mesh with a texture coordinate for every vertex (metres, v up)."""
    o = mesh(vs, fs, mat, sharp=sharp); me = o.data; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); U = np.asarray(uv, np.float32)[li]
    for k, v in (('y_u', U[:, 0]), ('y_v', U[:, 1]), ('y_f', np.ones(len(li), np.float32))): me.attributes.new(k, 'FLOAT', 'CORNER').data.foreach_set('value', v)
    if not new: o['paint2'] = True
    return o
def grid(f, nu, nv, mat, uv, sharp=60, flip=False, new=True, keep=None, loose=None):
    """A sheet: f(u, v) -> point, u and v from 0 to 1. Faces look along dP/du x dP/dv unless flip. loose(u, v): how much the wind has of it, 0 to 1 (cloth only: it goes into masks.g)."""
    vs = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; I = lambda i, j: j * (nu + 1) + i; fs = [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for j in range(nv) for i in range(nu) if not keep or keep((i + .5) / nu, (j + .5) / nv)]; o = uvmesh(vs, [q[::-1] for q in fs] if flip else fs, [uv(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)], mat, sharp, new) if fs else None
    if o and loose: w = [loose(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; o.data.attributes.new('t_g', 'FLOAT', 'CORNER').data.foreach_set('value', [w[l.vertex_index] for l in o.data.loops])
    return o
def tube(pts, r, mat=ALU, v=6, fillet=0.0): return hp.tube(pts, r, mat, v, fillet=fillet, caps=False)
def wire(a, b, r=.012, mat=WIRE): return hp.tube([a, b], r, mat, 3, caps=False)
def turn(a, b, w=.03):
    """A turnbuckle in the middle of a wire."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); m = a.lerp(b, .5); return hp.tube([m - d * .16, m + d * .16], w, DULL, 5)
def girder(path, w, h, up=None, mat=GIRDER, faces='oilr', phase=0.0):
    """Box of holed sheet along a polyline: w across, h along `up` (a vector, or a function of the point). Every hole is as wide as its face."""
    P = [Vector(p) for p in path]; n = len(P); vs, fs, uv = [], [], []
    U = [(up(p) if callable(up) else Vector(up or (0, 1, 0))) for p in P]; T = [((P[min(i + 1, n - 1)]) - P[max(i - 1, 0)]).normalized() for i in range(n)]; S = []
    for i in range(n): s = T[i].cross(U[i]).normalized(); U[i] = s.cross(T[i]).normalized(); S.append(s)
    L = [0.0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    side = dict(o=(-1, 1, 1, 1, w), i=(1, -1, -1, -1, w), l=(-1, -1, -1, 1, h), r=(1, 1, 1, -1, h))   # two corners (across, up) and the width of the face
    for f in faces:
        a0, b0, a1, b1, W = side[f]; k = len(vs); m = max(1, round(L[-1] / W)) / L[-1]   # whole holes only
        for i in range(n): vs += [tuple(P[i] + S[i] * a0 * w / 2 + U[i] * b0 * h / 2), tuple(P[i] + S[i] * a1 * w / 2 + U[i] * b1 * h / 2)]; uv += [(0, L[i] * m), (1, L[i] * m)]
        fs += [(k + 2 * i, k + 2 * i + 1, k + 2 * i + 3, k + 2 * i + 2) for i in range(n - 1)]
    return uvmesh(vs, fs, uv, mat, sharp=30)
def straight(a, b, w=.3, h=.3, up=(0, 1, 0), step=2.2, **k):
    a, b = Vector(a), Vector(b); n = max(1, round((b - a).length / step)); return girder([a.lerp(b, i / n) for i in range(n + 1)], w, h, up, **k)
def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    keep, hp.DECALS = hp.DECALS, SIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, DECAL)
def swidth(name, h): r = SIGNS['rects'][name]; return h * r[2] / r[3]
def board(s, name, at, normal, height=.34, off=.05):
    """An enamel plate on two battens."""
    n = Vector(normal).normalized(); W = swidth(name, height); c = Vector(at) + n * off; yaw = math.degrees(math.atan2(n.x, n.z)); s.add(hp.box((W - .01, height - .01, .012), at=tuple(c), rot=(0, yaw, 0), mat=SLATE, bevel=0)); s.small(hp.move([rbox(g * W * .34 - .02, g * W * .34 + .02, -height * .5, height * .5, -off, -.006, DULL, 0) for g in (-1, 1)], at=tuple(c), rot=(0, yaw, 0)), sign(name, tuple(c + n * .008), tuple(n), height=height, offset=.003))
def second(o):
    for q in hp.flat([o]): q['paint2'] = True
    return o

# ── the hull
def hull_r(z): a, b = SHIP['taper']; k = (z - a) / (SHIP['tail'] - a) if z > a else (b - z) / (b - SHIP['nose']) if z < b else 0; return 0 if k >= 1 else SHIP['r'] * math.sqrt(1 - k * k)
def smooth(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def fair(z): return 1 if -16 <= z <= 56 else 1 - smooth((z - 56) / 60) if z > 56 else 1 - smooth((-16 - z) / 60)
def radius(a, z):
    """Of the cloth, a degrees from the top: round, and flat with rounded corners under the keel."""
    R = hull_r(z); f = fair(z); b = math.radians(abs(180 - abs(a))); 
    if f <= 0 or b > 1.2: return R
    k = R / SHIP['r']; box = k * ((abs(math.cos(b)) / 23.1) ** 8 + (abs(math.sin(b)) / 15.4) ** 8) ** (-1 / 8); return R + f * max(0, box - R)
class Hull:
    """In the frame of a section: loft its at[1], zc the middle of it. loft = AX, zc = 0 is the frame of ship_far."""
    def __init__(h, loft, zc, squash=None, cy=None): h.loft, h.zc, h.squash, h.cy = loft, zc, squash, AX - loft if cy is None else cy; h.rr = random.Random(int(zc) + 7)
    def at(h, a, z, d=0.0):
        r = radius(a, z) + d; t = math.radians(a); p = (r * math.sin(t), AX + r * math.cos(t), z)
        if h.squash: p = h.squash(p, a)
        return (p[0], p[1] - h.loft, p[2] - h.zc)
    def angle(h, y, z):
        """Degrees from the top at which the hull is at local height y (right side)."""
        lo, hi = 0.0, 180.0
        for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if AX + radius(m, z) * math.cos(math.radians(m)) - h.loft > y else (lo, m)
        return (lo + hi) / 2
    def cloth(h, z0, z1, keep=None, d=0.0, mat=SKIN, inside=False, sag=.07, sub=3, n=36, bay=4.0, patch=.16, old=()):
        """The cover between two rings, bay by bay: flat between the longerons, a little hollow. keep(a, z): which ninths of a panel are there."""
        vs, fs, uv, idx, alt = [], [], [], {}, ([], []); nb = max(1, round((z1 - z0) / bay)); N = n * sub; W = 4.0 * 36 / n
        def point(i, j):
            pi, pj = i // sub, j // sub; fu, fv = (i % sub) / sub, (j % sub) / sub; z = z0 + (z1 - z0) * j / (nb * sub); A = pi * 360 / n - 180; p, q = Vector(h.at(A, z, d)), Vector(h.at(A + 360 / n, z, d)); m = p.lerp(q, fu)
            if fu and fv: c = Vector((0, h.cy, m.z)); m += (c - m).normalized() * sag * 16 * fu * (1 - fu) * fv * (1 - fv)
            return tuple(m)
        for j in range(nb * sub):
            for i in range(N):
                a, z = (i + .5) * 360 / N - 180, z0 + (z1 - z0) * (j + .5) / (nb * sub)
                if keep and not keep(a, z): continue
                f = []
                for u, v in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                    if (u, v) not in idx: idx[u, v] = len(vs); vs.append(point(u, v)); uv.append((u / sub * W, z0 + (z1 - z0) * v / (nb * sub)))
                    f.append(idx[u, v])
                f = f if inside else f[::-1]; alt[random.Random((i // sub) * 131 + (j // sub) * 7 + int(z0)).random() < patch].append(tuple(f))
        out = []
        for k, F in enumerate(alt):
            if F: used = sorted({q for f in F for q in f}); re = {q: i for i, q in enumerate(used)}; out.append(uvmesh([vs[q] for q in used], [tuple(re[q] for q in f) for f in F], [uv[q] for q in used], mat, sharp=7, new=not k))
        return out
    def ring(h, z, w=.32, t=.4, d=-.05, a0=-180, a1=180, step=10, **k):
        """A ring frame just inside the cloth, from a0 to a1 degrees."""
        n = max(1, round((a1 - a0) / step)); return girder([h.at(a0 + (a1 - a0) * i / n, z, d - t / 2) for i in range(n + 1)], w, t, up=lambda p: Vector((p.x, p.y - h.cy, 0)).normalized(), **k)
    def longeron(h, a, z0, z1, w=.24, t=.26, d=-.05, step=4, **k):
        n = max(1, round(abs(z1 - z0) / step)); c = Vector((0, h.cy, 0)); return girder([h.at(a, z0 + (z1 - z0) * i / n, d - t / 2) for i in range(n + 1)], w, t, up=lambda p: Vector((p.x, p.y - c.y, 0)).normalized(), **k)
    def decal(h, name, a, z, height, along=1, d=.03, cols=None):
        """Lettering laid over the hull: a, z its middle, height round the hull; along 1 reads towards -z (right side), -1 towards +z (left side)."""
        x, y, w, q = SIGNS['rects'][name]; S = SIGNS['size']; W = height * w / q; R = hull_r(z); da = math.degrees(height / R); sg = 1 if a > 0 else -1; nu, nv = max(2, round(W / 1.34)), max(2, round(height / 1.34))
        f = lambda u, v: h.at(a - sg * da * (v - .5), z - along * (u - .5) * W, d); vs = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; I = lambda i, j: j * (nu + 1) + i; o = mesh(vs, [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for j in range(nv) for i in range(nu)], DECAL, sharp=60); me = o.data
        uv = me.uv_layers.new(name='UVMap')
        for l in me.loops: i, j = l.vertex_index % (nu + 1), l.vertex_index // (nu + 1); uv.data[l.index].uv = ((x + w * i / nu) / S, 1 - (y + q * (1 - j / nv)) / S)
        c = me.polygons[0]; g = hp.CI @ c.center; n = hp.CI.to_3x3() @ c.normal
        if n.dot(Vector((g.x, g.y - h.cy, 0))) < 0: me.flip_normals()
        o['decal'] = True; return o

# ── walks
def rects(sec, lv=None): return [(ext(c), c) for c in CAR[sec]['colliders'] if c['kind'] == 'deck' and (lv is None or c.get('level') == lv)]
def on_deck(sec, x, z, y, pad=0.0): return any(e[0] + pad < x < e[1] - pad and e[4] + pad < z < e[5] - pad and abs(e[3] - y) < .02 for e, _ in rects(sec))
def taken(sec, x, z, y, pad=.1): return any(c['kind'] not in ('deck', 'cell', 'net', 'canvas') and not c.get('rx') and e[0] - pad < x < e[1] + pad and e[4] - pad < z < e[5] + pad and e[2] < y + .3 and e[3] > y + .02 for c in CAR[sec]['colliders'] for e in (ext(c),))
def free_edges(sec, c):
    """[(axis, at, outward, a, b, railed)] of a deck: where it ends and nothing goes on. axis 'x': the edge runs along x."""
    e = ext(c); y = e[3]; out = []; others = [q for q, k in rects(sec) if k is not c and abs(q[3] - y) < .02]; walls = [ext(k) for k in CAR[sec]['colliders'] if k['kind'] in ('bulkhead', 'ring', 'hull', 'door') and not k.get('rz')]; rails = [ext(k) for k in CAR[sec]['colliders'] if k['kind'] == 'rail' and abs(ext(k)[2] - y) < .05]
    for ax, at, n, a, b in (('z', e[0], -1, e[4], e[5]), ('z', e[1], 1, e[4], e[5]), ('x', e[4], -1, e[0], e[1]), ('x', e[5], 1, e[0], e[1])):
        N = max(1, round((b - a) / .1)); run = []
        for i in range(N + 1):
            if i < N:
                t = a + (b - a) * (i + .5) / N; p = (at + n * .12, t) if ax == 'z' else (t, at + n * .12); q = (at - n * .05, t) if ax == 'z' else (t, at - n * .05); hit = lambda L, w, g=.02, h=y + .5: any(k[0] - g < w[0] < k[1] + g and k[4] - g < w[1] < k[5] + g and (h is None or k[2] < h < k[3]) for k in L); st = None if hit(others, p, h=None) or hit(walls, p) else ('rail' if hit(rails, q, .06, y + .5) else 'open')
            else: st = None
            if run and (st != run[0] or i == N): t0, t1 = a + (b - a) * run[1] / N, a + (b - a) * i / N; run[0] and t1 - t0 > .15 and out.append((ax, at, n, t0, t1, run[0] == 'rail')); run = []
            if i < N and not run: run = [st, i]
    return out
def strip(ax, at, n, a, b, w0, w1, y0, y1, mat, grid=0): u, v = sorted((at - n * w0, at - n * w1)); return rbox(u, v, y0, y1, a, b, mat, 0, grid=grid) if ax == 'z' else rbox(a, b, y0, y1, u, v, mat, 0, grid=grid)
def walk(s, sec, c, along=None):
    """An open grating on its joists, a kerb round it where it ends, black and white where there is no rail either."""
    x0, x1, y0, y, z0, z1 = ext(c); W, L = x1 - x0, z1 - z0; al = along or ('x' if W <= L else 'z'); nx, nz = max(1, round(W / .8)), max(1, round(L / .8)); o = grid(lambda u, v: (x0 + W * u, y - .002, z1 - L * v), nx, nz, GRATE, lambda u, v: (x0 + W * u, -z1 + L * v), new=al == 'x'); s.add(o)
    n = max(1, round((L if al == 'x' else W) / 2.0))   # joists under the bars, two girders under the joists
    for i in range(n + 1):
        t = (z0 + L * i / n if al == 'x' else x0 + W * i / n); t = min(max(t, (z0 if al == 'x' else x0) + .04), (z1 if al == 'x' else x1) - .04); k = max(1, round((W if al == 'x' else L) / 1.6)); s.add(rbox(x0, x1, y - .22, y - .034, t - .03, t + .03, ALU, 0, grid=1.6) if al == 'x' else rbox(t - .03, t + .03, y - .22, y - .034, z0, z1, ALU, 0, grid=1.6))
    if min(W, L) > 1:
        for g in (0, 1):
            if al == 'x': X = x0 + .35 + (W - .7) * g; s.add(straight((X, y - .40, z0 + .05), (X, y - .40, z1 - .05), .22, .34, step=1.6))
            else: Z = z0 + .35 + (L - .7) * g; s.add(straight((x0 + .05, y - .40, Z), (x1 - .05, y - .40, Z), .22, .34, step=1.6))
    for ax, at, n_, a, b, railed in free_edges(sec, c):
        s.add(strip(ax, at, n_, a, b, 0, .05, y - .24, y + .055, IVORY, grid=1.2))
        if not railed:
            k = max(1, round((b - a) / .5)); s.add([strip(ax, at, n_, a + (b - a) * i / k, a + (b - a) * (i + 1) / k, .05, .24, y, y + .012, INK if i % 2 else IVORY) for i in range(k)])
def flat(s, x0, x1, z0, z1, y, mat, h=.012): s.add(rbox(x0, x1, y, y + h, z0, z1, mat, 0, grid=1.4))
def painted(s, sec, x0, x1, z0, z1, y, mat=IVORY, cell=.7):
    """A line on whatever deck is there; nothing where there is none."""
    ax = x1 - x0 > z1 - z0; a, b = (x0, x1) if ax else (z0, z1); n = max(1, round((b - a) / cell)); run = None; m = (z0 + z1) / 2 if ax else (x0 + x1) / 2
    for i in range(n + 1):
        t = a + (b - a) * (i + .5) / n; ok = i < n and on_deck(sec, *((t, m) if ax else (m, t)), y, .04) and not taken(sec, *((t, m) if ax else (m, t)), y, .02)
        if ok and run is None: run = i
        if not ok and run is not None: u, v = a + (b - a) * run / n, a + (b - a) * i / n; run = None; flat(s, u, v, z0, z1, y, mat) if ax else flat(s, x0, x1, u, v, y, mat)
def arrow(s, x, z, y, d, size=.8, mat=IVORY, t=.20):
    """A chevron on the deck that points along d (x, z)."""
    D = V3(d[0], 0, d[1]); N = V3(-d[1], 0, d[0]); c = V3(x, y + .012, z); vs = [tuple(c + D * a * size + N * b * size) for a, b in ((.5, 0), (.5 - t / size * 1.42, 0), (-.25, .75), (-.25 - t / size * 1.42, .75), (-.25, -.75), (-.25 - t / size * 1.42, -.75))]; s.add(mesh(vs, [q if Vector(vs[q[1]]).__sub__(Vector(vs[q[0]])).cross(Vector(vs[q[2]]) - Vector(vs[q[0]])).y > 0 else q[::-1] for q in ((0, 2, 3, 1), (0, 1, 5, 4))], mat))
def lane(s, sec, c):
    """What a jet sweeps: two lines and a row of arrows from the valve outwards, and the words where one steps in."""
    x0, z0, x1, z1 = c['lane']['rect']; dx, dy, dz = c['lane']['dir']; y = round((c['lane']['y0'] + .6 - AD) / ST) * ST + AD
    if dy > .5: return
    if dx: [painted(s, sec, x0, x1, z - .06, z + .06, y) for z in (z0 + .1, z1 - .1)]
    m = (z0 + z1) / 2; n = int((x1 - x0) / 2.1)
    for i in range(n):
        x = (x0 + 1.4 + 2.1 * i) if dx > 0 else (x1 - 1.4 - 2.1 * i); ok = all(on_deck(sec, x + a, m + b, y, .05) and not taken(sec, x + a, m + b, y) for a in (-.7, .5) for b in (-.7, 0, .7))
        if ok: arrow(s, x, m, y, (dx, dz))
    done = 0   # the words, facing whoever comes from the rear and whoever comes from the front
    for x in ((x0 + x1) / 2 + d for d in (0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6)):
        w = swidth('outlet', .62) / 2
        if done < 1 and all(on_deck(sec, x + a * w, z + b, y, .02) and not taken(sec, x + a * w, z + b, y, .05) for a in (-1, 0, 1) for z in (z1 - .62,) for b in (-.36, .36)): done += 1; flat(s, x - w - .06, x + w + .06, z1 - .98, z1 - .26, y, SLATE, .010); s.add(sign('outlet', (x, y + .012, z1 - .62), (0, 1, 0), (0, 0, -1), height=.62, offset=.004))
def rail(s, c, cloth=False):
    """Posts, a top rail to hold on to, two wires and a toe board. The posts stand in the collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = x1 - x0 > z1 - z0; a, b = (x0, x1) if ax else (z0, z1); m = (z0 + z1) / 2 if ax else (x0 + x1) / 2; P = (lambda t, y, d=0: (t, y, m + d)) if ax else (lambda t, y, d=0: (m + d, y, t)); L = b - a; n = max(1, round(L / 1.7)); g = max(1, round(L / 1.2)); pts = [a + .03 + (L - .06) * i / g for i in range(g + 1)]
    s.add(tube([P(t, y1 - .03) for t in pts], .028, IVORY, 6)); s.add([tube([P(a + .03, y0 + h), P(b - .03, y0 + h)], .011, ALU, 4) for h in (.36, .66)])
    for i in range(n + 1): t = a + .03 + (L - .06) * i / n; s.add(tube([P(t, y0), P(t, y1 - .03)], .021, IVORY, 5)); s.small(hp.box((.09, .02, .09), at=P(t, y0 + .01), mat=ALU, bevel=0))
    s.add(rbox(*((a, b, y0 + .01, y0 + .13, m - .008, m + .008) if ax else (m - .008, m + .008, y0 + .01, y0 + .13, a, b)), PALE, 0, grid=1.6))
def steps(s, c):
    """Open treads between two strings, a hand rail on both sides."""
    za, ya, zb, yb = c['run']; X = c['c'][0]; w = c['s'][0]; n = 16; dz, dy = (zb - za) / n, (yb - ya) / n; sg = 1 if zb > za else -1
    for i in range(n): z, y = za + dz * i, ya + dy * (i + 1); s.add(rbox(X - w / 2 + .05, X + w / 2 - .05, y - .035, y, *sorted((z - sg * .02, z + dz + sg * .03)), PLATE, 0, grid=.9)); s.add(rbox(X - w / 2 + .05, X + w / 2 - .05, y - .036, y + .004, *sorted((z - sg * .03, z + sg * .01)), IVORY, 0))
    for e in (-1, 1): x = X + e * (w / 2 - .03); s.add(straight((x, ya - .02, za - sg * .02), (x, yb - .24, zb - sg * .05), .05, .24, step=1.5, up=(0, 1, 0))); s.add(tube([(x, ya, za + dz * .5), (x, ya + 1.0, za + dz * .5), (x, yb + .95, zb - dz * .5), (x, yb - .1, zb - dz * .5)], .024, IVORY, 6))

# ── what stands about
def block(s, c, name='salt'):
    """A ten-tonne block of ballast in its straps."""
    x0, x1, y0, y1, z0, z1 = ext(c); ax = x1 - x0 > z1 - z0; L, W = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0); H = y1 - y0; q = random.Random(c['name'] + str(x0)); o = [rbox(-L / 2 + .02, L / 2 - .02, .05, H - .02, -W / 2 + .02, W / 2 - .02, SALT, .055, seg=2, grid=.5), rbox(-L / 2 + .1, L / 2 - .1, 0, .06, -W / 2 + .1, W / 2 - .1, DULL, 0)]
    for g in (-1, 1): x = g * L * .29; o += [rbox(x - .045, x + .045, .03, H, *sorted((k * W / 2, k * (W / 2 - .022))), DULL, 0) for k in (-1, 1)] + [rbox(x - .045, x + .045, H - .022, H, -W / 2, W / 2, DULL, 0)]
    o += [hp.torus(.085, .016, at=(0, H + .03, 0), axis='z', mat=ALU, seg=10, sides=4), rbox(-.09, .09, H - .02, H + .008, -.06, .06, DULL, 0)]; o2 = [sign(name if H > 1 else 'ten', (0, H * .5, k * (W / 2 - .02)), (0, 0, k), height=.46 if H > 1 else .36, offset=.004) for k in (-1, 1)]
    if q.random() < .5: o2.append(sign('lift_here', (0, H - .02, W * .3), (0, 1, 0), (0, 0, -1), height=.13, offset=.004))
    hp.move(o + o2, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, 0 if ax else 90, 0)); s.add(o, o2)
def rack(s, c):
    """Blocks one on the other in a steel frame, from the walk up to the frames."""
    x0, x1, y0, y1, z0, z1 = ext(c); n = round((y1 - y0) / 1.24); h = (y1 - y0) / n
    for i in range(n): s.add(rbox(x0 + .05, x1 - .05, y0 + h * i + .07, y0 + h * (i + 1) - .03, z0 + .10, z1 - .10, SALT, .05, seg=1, grid=.7), rbox(x0 + .01, x1 - .01, y0 + h * i, y0 + h * i + .06, z0 + .02, z1 - .02, ALU, 0)); i < 5 and s.small(sign('ten', (x0 + .05 if x0 > 0 else x1 - .05, y0 + h * (i + .5), (z0 + z1) / 2), (-1 if x0 > 0 else 1, 0, 0), height=.4, offset=.004), sign('ten', ((x0 + x1) / 2, y0 + h * (i + .5), z1 - .1), (0, 0, 1), height=.34, offset=.004))
    s.add([rbox(*sorted((x, x + g * .07)), y0, y1, *sorted((z, z + k * .07)), IVORY, 0, grid=1.6) for x, g in ((x0, 1), (x1, -1)) for z, k in ((z0, 1), (z1, -1))]); s.add(straight(((x0 + x1) / 2, y1 - .1, z0), ((x0 + x1) / 2, y1 - .1, z1), .3, .2))
def cowl(s, c):
    """A ventilator: a drum with a hood, all of it inside its collider."""
    x, y, z = c['c']; r = c['r']; y0 = y - c['h'] / 2; s.add(hp.lathe([(r - .04, 0), (r, .02), (r, .08), (r - .10, .11), (r - .10, .74), (r - .02, .78), (r, .84), (r - .03, .98), (r * .72, 1.12), (r * .3, 1.19), (0, 1.2)], at=(x, y0, z), mat=IVORY, verts=20), hp.cyl(r - .095, .10, at=(x, y0 + .60, z), mat=INK, verts=20, bevel=0)); s.small([hp.box((.05, .5, .03), at=(x + math.cos(t) * (r - .09), y0 + .4, z + math.sin(t) * (r - .09)), rot=(0, 90 - math.degrees(t), 0), mat=PALE, bevel=0) for t in (math.tau * i / 8 for i in range(8))])
def screen(s, c):
    """A windbreak: a frame of tube with canvas laced into it, stayed to the walk."""
    x0, x1, y0, y1, z0, z1 = ext(c); m = (x0 + x1) / 2; L = z1 - z0; s.add([rbox(m - .035, m + .035, y0, y1, z - .035, z + .035, IVORY, 0, grid=1.1) for z in (z0 + .035, (z0 + z1) / 2, z1 - .035)], [rbox(m - .035, m + .035, y - .035, y + .035, z0, z1, IVORY, 0, grid=1.1) for y in (y0 + .12, y1 - .035)])
    for g in (-1, 1): s.add(grid(lambda u, v: (m + g * .012 + .05 * math.sin(math.pi * v) * abs(math.sin(math.pi * 2 * u)), y0 + .14 + (y1 - y0 - .2) * v, z0 + .05 + (L - .1) * u), 8, 4, SKIN, lambda u, v: (z0 + L * u + 3, y0 + 2 * v + 1), flip=g > 0))
    s.small(sign('weather', (m - .055 if c['c'][0] < 0 else m - .055, y0 + 1.75, (z0 + z1) / 2), (-1, 0, 0), height=.26, offset=.03))
def bulkhead(s, x0, x1, yb, yt, z, n, seed=0, bay=1.5, mat=PALE, foot=True):
    """A wall of pressed sheet that looks along n (+-z): stiffeners, two rails, rivets. yb, yt: heights, or functions of x for a wall that ends at the hull."""
    B, T = (yb if callable(yb) else lambda x: yb), (yt if callable(yt) else lambda x: yt); k = max(1, round((x1 - x0) / bay)); X = [x0 + (x1 - x0) * i / k for i in range(k + 1)]; ny = max(1, round((max(T(x) for x in X) - min(B(x) for x in X)) / 1.05)); m = k * 2
    s.add(grid(lambda u, v: (x0 + (x1 - x0) * u, B(x0 + (x1 - x0) * u) * (1 - v) + T(x0 + (x1 - x0) * u) * v, z), m, ny, mat, lambda u, v: (x0 + (x1 - x0) * u, v * ny * 1.05), flip=n < 0))
    for i, x in enumerate(X): x = min(max(x, x0 + .04), x1 - .04); a, b = B(x), T(x); b - a > .2 and s.add(rbox(x - .035, x + .035, a, b, *sorted((z, z + n * .05)), ALU, 0, grid=1.3))
    lo, hi = max(B(x) for x in X), min(T(x) for x in X)
    if foot and hi > AD + 2 and lo < AD + 1: s.add(grid(lambda u, v: (x0 + (x1 - x0) * u, max(B(x0 + (x1 - x0) * u), AD) * (1 - v) + (AD + 1.12) * v, z + n * .012), m, 1, SLATE, lambda u, v: (x0 + (x1 - x0) * u, v * 1.1), flip=n < 0))   # a dark foot, so that one sees where the floor ends
    for y in [q for q in (AD + 1.12, AD + 3.4, AD + 7.4, AD + 11.4) if lo + .3 < q < hi - .2]: s.add(rbox(x0, x1, y - .04, y + .04, *sorted((z, z + n * .038)), ALU, 0, grid=1.6))
    s.add([grid(lambda u, v, X0=a, X1=b, f=f, g=g: (X0 + (X1 - X0) * u, f(X0 + (X1 - X0) * u) + g * .10 * v, z + n * .055), 1, 1, ALU, lambda u, v: (u, v), flip=(n < 0) != (g < 0)) for a, b in zip(X, X[1:]) for f, g in ((T, -1), (B, 1))])
def frame(s, x0, x1, y0, y1, z, n, mat=IVORY, w=.16, t=.07, stripe=True):
    """The frame round a way through a wall; its inner edge is the way itself."""
    Z = sorted((z, z + n * t)); s.add(rbox(x0 - w, x0, y0, y1 + w, *Z, mat, 0, grid=1), rbox(x1, x1 + w, y0, y1 + w, *Z, mat, 0, grid=1), rbox(x0, x1, y1, y1 + w, *Z, mat, 0, grid=1))
    if stripe: k = 5; s.add([rbox(x - w + .02 if g < 0 else x + .02, x - .02 if g < 0 else x + w - .02, y0 + .1 + .30 * i, y0 + .25 + .30 * i, *sorted((z, z + n * (t + .004))), INK, 0) for x, g in ((x0, -1), (x1, 1)) for i in range(k)])
def gate(s, c, title='door', name=None, thin=False):
    """A light sliding door: two skins on ribs. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 < z1 - z0; keep = s.big, s.little; s.big, s.little = [], []; W, H, D = (z1 - z0, y1 - y0, x1 - x0) if X else (x1 - x0, y1 - y0, z1 - z0); d = D / 2; o = s.add([rbox(-W / 2 + .02, W / 2 - .02, -H / 2 + .02, H / 2 - .02, -d + .05, d - .05, PALE, 0, grid=.8)]); n = max(2, round(W / .9))
    for g in (-1, 1):
        Z = sorted((g * d, g * (d - .06))); s.add([rbox(-W / 2 + W * i / n - (.0 if i == 0 else .035), -W / 2 + W * i / n + (0 if i == n else .035), -H / 2, H / 2, *Z, ALU, 0) for i in range(n + 1)], [rbox(-W / 2, W / 2, y - .04, y + .04, *Z, ALU, 0) for y in (-H / 2 + .04, 0, H / 2 - .04)]); k = 12; s.add([rbox(-W / 2 + W * i / k, -W / 2 + W * (i + .5) / k, -H / 2 + .09, -H / 2 + .26, *sorted((g * (d - .052), g * (d - .044))), INK if i % 2 else IVORY, 0) for i in range(k)])
        s.small(hp.box((swidth(title, .42), .42, .012), at=(0, .35, g * (d - .02)), mat=SLATE, bevel=0), sign(title, (0, .35, g * (d - .014)), (0, 0, g), height=.42, offset=.004), hp.box((.05, .34, .07), at=(W * .36, -.1, g * (d - .02)), mat=AMBER, bevel=.01, seg=1))
    q = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{name or c["name"]}', hp.move(q, at=tuple(c['c']), rot=(0, 90 if X else 0, 0)), tuple(c['c']))
def pillow(s, f, nu, nv, W, H, amp, n, mat=CELL, uv0=(0, 0)):
    """A cell seen through the frames that hold it: f(u, v) is the flat of its net, n the way it bulges."""
    n = Vector(n); q = random.Random(int(uv0[0] * 7 + uv0[1] * 13)); a = amp * q.uniform(.82, 1.1)
    def p(u, v): b = (max(0, 1 - abs(2 * u - 1) ** 2.8) * max(0, 1 - abs(2 * v - 1) ** 2.8)) ** .55; return tuple(Vector(f(u, v)) + n * (b * a - .02))
    o = grid(p, nu, nv, mat, lambda u, v: (uv0[0] + W * u, uv0[1] + H * v)); me = o.data; k = Vector((0, 0, 0))
    for poly in me.polygons: k += hp.CI.to_3x3() @ poly.normal
    if k.dot(n) < 0: me.flip_normals()
    s.add(o)
def ringbox(s, c, H=None, low=None, front='not_covered', sides=True):
    """A ring frame across the ship as far as it is in the way: holed girders round taut cloth. low(x): where the belly is."""
    x0, x1, y0, y1, z0, z1 = ext(c); B = low or (lambda x: y0); nx, ny = max(2, round((x1 - x0) / 1.1)), max(2, round((y1 - y0) / 1.1)); t = .34
    for z, n in ((z0, -1), (z1, 1)):
        s.add(grid(lambda u, v: (x0 + (x1 - x0) * u, B(x0 + (x1 - x0) * u) * (1 - v) + y1 * v, z - n * (.05 + .10 * math.sin(math.pi * u) * math.sin(math.pi * v))), nx, ny, SKIN, lambda u, v: (x0 + (x1 - x0) * u + 11, y0 + (y1 - y0) * v), flip=n < 0))
        a, b = x0 + t / 2, x1 - t / 2; ca, cb = B(a), B(b)
        if x1 - x0 > t * 2: s.add([straight((x, l, z - n * .10), (x, y1, z - n * .10), t, .22, up=(0, 0, 1)) for x, l in ((a, ca), (b, cb))]); s.add([straight((x0, y1 - t / 2, z - n * .10), (x1, y1 - t / 2, z - n * .10), t, .22, up=(0, 0, 1))]); y0 > AD + 3 and s.add(straight((x0, y0 + t / 2, z - n * .10), (x1, y0 + t / 2, z - n * .10), t, .22, up=(0, 0, 1)))
        for i in range(1, max(1, round((x1 - x0) / 2.8))): x = x0 + (x1 - x0) * i / max(1, round((x1 - x0) / 2.8)); y1 - y0 > 4 and s.add(straight((x, max(B(x), y0) + .05, z - n * .07), (x, y1 - t, z - n * .07), .17, .13, up=(0, 0, 1)))
        if x1 - x0 > 4 and y1 - y0 > 4: s.add(wire((x0 + t, max(B(x0 + t), y0) + .1, z - n * .03), (x1 - t, y1 - t, z - n * .03)), wire((x1 - t, max(B(x1 - t), y0) + .1, z - n * .03), (x0 + t, y1 - t, z - n * .03)))
    if sides:
        for x, n in ((x0, -1), (x1, 1)): s.add(grid(lambda u, v: (x, B(x) * (1 - v) + y1 * v, z0 + (z1 - z0) * u), max(2, round((z1 - z0) / 1.1)), ny, PALE, lambda u, v: (z0 + (z1 - z0) * u, y0 + (y1 - y0) * v), flip=n > 0))
    if y0 > AD + 2: s.add(grid(lambda u, v: (x0 + (x1 - x0) * u, y0, z0 + (z1 - z0) * v), nx, max(2, round((z1 - z0) / 1.1)), PALE, lambda u, v: (x0 + (x1 - x0) * u, z0 + (z1 - z0) * v)))
    s.add(grid(lambda u, v: (x0 + (x1 - x0) * u, y1, z0 + (z1 - z0) * v), nx, max(2, round((z1 - z0) / 1.1)), PALE, lambda u, v: (x0 + (x1 - x0) * u, z0 + (z1 - z0) * v), flip=True))
def valve(s, m, long=.9, r=.42, feet=None, elbow=None):
    """The mouth of a gas valve at its marker: a flared bell, a flange, the pipe that feeds it. m['ry']: the way it blows."""
    p = Vector(m['p']); t = m['ry']; d = V3(-math.sin(t), 0, -math.cos(t)); o = hp.lathe([(r * .80, -.02), (r * 1.12, 0), (r * 1.16, -.05), (r * .98, -.12), (r * .74, -.30), (r * .60, -.5 * long - .1), (r * .58, -long)], axis='y', mat=IVORY, verts=18, at=(0, 0, 0)); i = hp.lathe([(r * 1.06, -.01), (r * .78, -.10), (r * .56, -.34), (0, -.36)], mat=INK, verts=18); o2 = [o, i, hp.torus(r * 1.13, .035, at=(0, -.02, 0), axis='y', mat=AMBER, seg=20, sides=5)] + [hp.box((.02, .02, r * 1.6), at=(0, -.12, 0), rot=(0, a, 0), mat=DULL, bevel=0) for a in (0, 60, 120)]
    M = hp.C @ __import__('mathutils').Matrix.Translation(p) @ hp.look((0, 0, 0), d) @ hp.CI; [q.data.transform(M) for q in o2]; s.add(o2); b = p - d * long
    if elbow: s.add(tube([tuple(b + d * .1), tuple(b - d * r), *[tuple(e) for e in elbow]], r * .58, ALU, 12, fillet=.35)); s.add(hp.torus(r * .64, .03, at=tuple(b), axis='x' if abs(d.x) > .5 else 'z' if abs(d.z) > .5 else 'y', mat=DULL, seg=16, sides=4))
    for f in feet or []: s.add(tube([tuple(p - d * .16 + V3(0, -r * .7, 0)), tuple(f)], .035, ALU, 5))
    return p, d
def riser(s, m, y):
    """A valve that points up under the grating, and the ring round the place where one is taken along."""
    x, _, z = m['p']; s.add(hp.lathe([(1.15, 0), (1.25, -.03), (1.20, -.10), (.85, -.35), (.5, -.9), (.42, -1.5)], at=(x, y - .32, z), mat=IVORY, verts=24), hp.lathe([(1.12, -.02), (.75, -.28), (.40, -.9), (0, -.95)], at=(x, y - .32, z), mat=INK, verts=24), hp.torus(1.2, .05, at=(x, y - .34, z), mat=AMBER, seg=24, sides=5))
    for i in range(24):
        a, b = math.tau * i / 24, math.tau * (i + .5) / 24; q = [(x + math.cos(t + sk) * R, y + .013, z + math.sin(t + sk) * R) for t, R, sk in ((a, 1.32, 0), (b, 1.32, 0), (b, 1.62, .09), (a, 1.62, .09))]; s.add(mesh(q, [(0, 1, 2, 3)], AMBER)); q = [(x + math.cos(t + sk) * R, y + .013, z + math.sin(t + sk) * R) for t, R, sk in ((b, 1.32, 0), (a + math.tau / 24, 1.32, 0), (a + math.tau / 24, 1.62, .09), (b, 1.62, .09))]; s.add(mesh(q, [(0, 1, 2, 3)], INK))
    [arrow(s, x + math.cos(t) * .8, z + math.sin(t) * .8, y, (-math.cos(t), -math.sin(t)), .34, AMBER, .09) for t in (math.tau * k / 4 for k in range(4))]
def lamp(s, m, i, hang=None, post=None, wall=None, watt=120, size=1.5):
    """A working lamp: a caged lens under a white shade. hang: height of what it hangs from; post: foot of its stanchion; wall: the way it looks."""
    x, y, z = m['p']
    if wall: n = Vector(wall); s.add(hp.box((.22, .22, .22), at=tuple(V3(x, y, z) - n * .10), mat=SLATE, bevel=.03, seg=1), hp.sphere(.09, at=(x, y, z), mat=LENS, seg=10, rings=6))
    else:
        s.add(hp.lathe([(.0, .20), (.05, .19), (.07, .12), (.24, .05), (.27, .0), (.255, .0), (.22, .035), (.05, .08)], at=(x, y, z), mat=IVORY, verts=14), hp.sphere(.085, at=(x, y - .005, z), mat=LENS, seg=10, rings=6)); s.small([hp.tube([(x + math.cos(t) * .13, y + .03, z + math.sin(t) * .13), (x + math.cos(t) * .11, y - .10, z + math.sin(t) * .11), (x, y - .14, z)], .006, DULL, 3) for t in (0, 2.09, 4.19)])
        if hang: s.add(tube([(x, y + .18, z), (x, hang, z)], .013, DULL, 4))
        if post: px, py, pz = post; s.add(tube([(px, py, pz), (px, y + .34, pz), (x, y + .34, z), (x, y + .18, z)], .026, IVORY, 6, fillet=.12))
    s.light((x, y - .14 if not wall else y, z), 'white', name=f'lamp_{i}', size=size, intensity=.75, watt=watt)
def hatch(s, x, z, y):
    """A trap door in a walk, shut: they come up through it."""
    s.add(rbox(x - .6, x + .6, y - .03, y + .012, z - .6, z + .6, PLATE, 0, grid=.6), [rbox(x + a * .6 - .03, x + a * .6 + .03, y, y + .018, z - .6, z + .6, SLATE, 0) for a in (-.95, .95)], [rbox(x - .6, x + .6, y, y + .018, z + a * .6 - .03, z + a * .6 + .03, SLATE, 0) for a in (-.95, .95)]); s.small([rbox(x + g * .3 - .07, x + g * .3 + .07, y + .012, y + .028, z + .44, z + .50, DULL, 0) for g in (-1, 1)], rbox(x - .1, x + .1, y + .012, y + .024, z - .44, z - .40, INK, 0))
def anchor(s, m, up=True):
    """An eye that a line can be made fast to."""
    x, y, z = m['p']; s.small(hp.torus(.09, .02, at=(x, y - .05, z), axis='x', mat=AMBER, seg=10, sides=5), rbox(x - .05, x + .05, y + .02, y + .10, z - .05, z + .05, DULL, 0))

# ── the set and its light
class ASet(okit.OSet):
    lamp_k = 1.35; live = False
    def __init__(s, sec=None): super().__init__(sec); s.shell = []; s.runs = []
    def outside(s, f):
        """Whatever f() adds belongs to the hull: it is seen from outside."""
        n = len(s.big); f(); s.shell += s.big[n:]; del s.big[n:]
    def skin(s, *o): s.shell += [q for q in hp.flat(list(o)) if q]
    def split(s):
        if s.sec not in CAR: return [(n, o) for n, o in (('static', s.big + s.shell), ('NS_detail', s.little)) if o]
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little), ('static_1', s.shell)):   # static_1<n>: the hull, which is seen from outside when nothing else of the section is
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; q = min(n - 1, max(0, int((z / L + .5) * n))); out.setdefault(f'{k}{q}' if k == 'static_1' else f'{k}_{q}', []).append(o)
        return sorted(out.items())
    def light(s, at, color='white', name=None, dir=None, parent=None, watt=0, **x):
        kit.Set.light(s, at, color, name, dir, parent, **x)
        if watt: s.lamps.append((tuple(at), watt, None, 0, .10))
    def export(s, path, samples=12, distance=1.6):
        keep, kit.refine = kit.refine, lambda *a, **k: None   # everything is cut finely enough by itself
        try: kit.Set.export(s, path, 1 if DARK else samples, distance)
        finally: kit.refine = keep
    def baked(s):
        t = time.time(); sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; keep = []
        for m in bpy.data.materials:
            b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            a = ALBEDO.get(m.name, .4); keep += [(b.inputs[k], tuple(b.inputs[k].default_value) if k == 'Base Color' else b.inputs[k].default_value) for k in ('Base Color', 'Metallic', 'Emission Strength', 'Alpha')]; b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Emission Strength'].default_value = 0; b.inputs['Alpha'].default_value = 0 if m.name.startswith('M_decal') else ALPHA.get(m.name, 1)
        w = sc.world; w.use_nodes = True; w.node_tree.nodes.clear(); bg = w.node_tree.nodes.new('ShaderNodeBackground'); out = w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[0].default_value = (1, 1, 1, 1); n = 16 if FAST else 64; made = []
        flat_ = lambda v: {o: np.full(len(o.data.loops), v, np.float32) for o in meshes}
        if DARK or s.live: sky, lamps = flat_(1.0), flat_(.0)
        else:
            bg.inputs[1].default_value = 1; sky = s._bake(meshes, n, {'DIRECT', 'INDIRECT'}); bg.inputs[1].default_value = 0
            for at, p, d, cone, r in s.lamps: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = p; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
            lamps = s._bake(meshes, n, {'DIRECT', 'INDIRECT'}) if made else flat_(0); [bpy.data.objects.remove(o) for o in made]
        for i, v in keep: i.default_value = v
        s._through(meshes, sky, lamps); A, B = (np.concatenate([q[o] for o in meshes]) for q in (sky, lamps)); print(f'[skit] sky: median {np.median(A):.3f}, 95% {np.percentile(A, 95):.3f}; lamps: median {np.median(B):.3f}, 95% {np.percentile(B, 95):.3f}')
        tone = lambda x: s.lamp_k * .52 * (np.maximum(x, 0) / .5) ** .80
        for o in meshes:
            me = o.data; k = len(me.loops); li = np.empty(k, np.int32); me.loops.foreach_get('vertex_index', li); nv = len(me.vertices); ca = me.color_attributes['masks']; me.color_attributes.active_color = ca; b = np.empty(k * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); ao = b[:, 0].copy(); ao[s.through[o]] = 1
            b[:, 0] = np.sqrt(np.clip(s._uncover(me, li, nv, sky[o], ao), .0004, 1)); b[:, 2] = np.sqrt(np.clip(s._uncover(me, li, nv, tone(lamps[o]), ao) / LAMP, 0, 1))
            def layer(key):
                v = np.zeros(k, np.float32); a = me.attributes.get(key)
                if a: a.data.foreach_get('value', v); me.attributes.remove(me.attributes[key])
                return v
            g = layer('t_g'); b[:, 1] = np.where(g > 0, g, b[:, 1]); f = layer('y_f') > .5; u, v = layer('y_u'), layer('y_v')
            if f.any(): uv = np.empty(k * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[f, 0] = u[f]; uv[f, 1] = v[f]; me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
            ca.data.foreach_set('color', b.ravel())
        print(f'[skit] light: {len(s.lamps)} lamps, {time.time() - t:.1f}s')
