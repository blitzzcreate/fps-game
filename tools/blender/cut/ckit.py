"""The Cut's kit: masonry straight from the colliders of `cars8`, and what a canal has on it: rungs, depth boards, culvert mouths, bollards, beams, plank walks, cabins, lots, lamps, and the bake that lights them.

Shell: every quay, wall, sill and bed of a section is put on one grid, and only the faces between stone and air are made. So one sees exactly what one bumps into, and no face lies inside another.
CSet.baked() writes the masks of src/convoy/canalmat.js: r sky that gets there, b working lamps (both square roots of a share), g height over the high water beside it (0.5 at the line, 1 / TIDE a metre, 0: no water comes here), a the variant (paint2).
Paints M_c_<name> become one material, M_cut_iron, with the number of the paint in a. Frames: a section's own (lowest bed at CD). KIT_OUT=<folder> redirects the export. --fast: a coarse bake, --nobake: none.
Not made here (src/convoy/water draws it): leaves, paddle gear, plates, pumps, dials, the capstan, water. src/receiver: the Receiver.
"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, p)) for p in ('..', '../convoy', '../office', '../ship')]
import skit, okit, kit, tkit, hp_lib as hp, bpy, math, random, json, time
import numpy as np
from mathutils import Vector
from skit import grid, uvmesh, V3
from tkit import lines_, ext, mesh, rbox, attr, CAR, LAYOUT, sheet
from ykit import timber
CD, LOCK = LAYOUT['cutY'], LAYOUT['lock']; CAR.update({c['id']: c for c in LAYOUT['cars8']}); SIGNS = json.load(open(f'{HERE}/cut_signs.json')); LAMP, TIDE = 2.4, 12.0; FAST = '--fast' in sys.argv; DARK = '--nobake' in sys.argv
ASHLAR, FLAG, MUD, OAK, LIME, SLATES, SALT, LENS, DECAL = (f'M_cut_{n}' for n in ('ashlar', 'flag', 'mud', 'oak', 'wall', 'slates', 'salt', 'lens', 'sign')); DECAL = 'M_decal_c'
PAINTS = ('black', 'iron', 'white', 'green', 'blue', 'rust', 'rope', 'brass', 'lead', 'red', 'sack', 'void', 'amber', 'cream', 'steel', 'tar'); BLACK, IRON, WHITE, GREEN, BLUE, RUST, ROPE, BRASS, LEAD, RED, SACK, VOID, AMBER, CREAM, STEEL, TAR = (f'M_c_{n}' for n in PAINTS)
kit.ALIAS.clear(); kit.ALIAS.update({f'M_{a}': f'M_c_{b}' for a, b in dict(paint_white='white', paint_grey='lead', paint_dark='black', paint_yellow='amber', paint_orange='amber', paint_red='red', paint_teal='green', paint_green='green', steel='steel', steel_dark='iron', steel_clean='steel', rust='rust', galv='lead', rubber='black', brass='brass').items()})
ALBEDO = {ASHLAR: .5, FLAG: .42, MUD: .16, OAK: .1, LIME: .55, SLATES: .15, SALT: .75}
sign_ = hp.decal
def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    keep, hp.DECALS = hp.DECALS, SIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, DECAL)
def swidth(name, h): r = SIGNS['rects'][name]; return h * r[2] / r[3]
def second(o):
    for q in hp.flat([o]): q['paint2'] = True
    return o
def dry(objs):
    """Has not stood in water for a long time."""
    for o in hp.flat([objs]): attr(o, 't_g', 1.0)
    return objs
def oak(x0, x1, y0, y1, z0, z1, new=False, bevel=.012, g=0): return timber((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (0, 0, 0), OAK, 0 if g else bevel, g, new)
def tube(pts, r, mat=IRON, v=6, fillet=0.0, caps=False): return hp.tube(pts, r, mat, v, fillet=fillet, caps=caps)
def board(s, name, at, normal, height=.4, off=.05):
    """An enamel plate on two battens."""
    n = Vector(normal).normalized(); W = swidth(name, height); c = Vector(at) + n * off; yaw = math.degrees(math.atan2(n.x, n.z)); s.add(hp.box((W - .01, height - .01, .012), at=tuple(c), rot=(0, yaw, 0), mat=BLACK, bevel=0)); s.small(hp.move([rbox(g * W * .34 - .02, g * W * .34 + .02, -height * .5, height * .5, -off, -.006, IRON, 0) for g in (-1, 1)], at=tuple(c), rot=(0, yaw, 0)), sign(name, tuple(c + n * .008), tuple(n), height=height, offset=.003))

# ── the masonry
MASS, SHADOW = {'quay', 'wall', 'culvert', 'bed'}, {'cabin', 'roof'}
class Shell:
    def __init__(h, sec, extra=()):
        """extra: (x0, x1, y0, y1, z0, z1) that hides what is behind it."""
        h.sec = sec; h.C = CAR[sec]; B = [(ext(c), c['kind'], c['name']) for c in h.C['colliders'] if c['kind'] in MASS | SHADOW and not c.get('rx')] + [(e, 'extra', '') for e in extra]; B.sort(key=lambda b: b[1] == 'bed', reverse=True); h.boxes = B; h.L = []
        for k in range(3):
            v = sorted({round(x, 3) for b, _, _ in B for x in b[2 * k:2 * k + 2]}); out = [v[0]]
            for x in v[1:]:
                if x - out[-1] > .006: out.append(x)
            h.L.append(np.array(out))
        h.id = np.full([len(a) + 1 for a in h.L], -1, np.int16)
        for i, (b, _, _) in enumerate(B): s = [slice(h.near(k, b[2 * k]) + 1, h.near(k, b[2 * k + 1]) + 1) for k in range(3)]; h.id[tuple(s)] = i
    def near(h, k, v): return int(np.abs(h.L[k] - v).argmin())
    def at(h, x, y, z): return int(h.id[tuple(int(np.searchsorted(h.L[k], v)) for k, v in enumerate((x, y, z)))])
    def solid(h, x, y, z): return h.at(x, y, z) >= 0
    def kind(h, x, y, z): i = h.at(x, y, z); return h.boxes[i][1] if i >= 0 else None
    def top(h, x, z, y):
        """Height of the floor under a point."""
        j = int(np.searchsorted(h.L[1], y)); c = h.id[int(np.searchsorted(h.L[0], x)), :, int(np.searchsorted(h.L[2], z))]
        while j > 0 and c[j] < 0: j -= 1
        return float(h.L[1][j]) if c[j] >= 0 else None
    def planes(h):
        """(axis, height along it, side, u lines, v lines, ids of the solid cells or -1): all faces between stone and air. u, v: the two other axes in order x, y, z."""
        for k in range(3):
            a = np.moveaxis(h.id, k, 0)
            for i in range(len(h.L[k])):
                lo, hi = a[i], a[i + 1]
                for n, inn, out in ((1, lo, hi), (-1, hi, lo)):
                    m = np.where((inn >= 0) & (out < 0), inn, -1)[1:-1, 1:-1]
                    if (m >= 0).any(): u, v = [q for q in range(3) if q != k]; yield k, float(h.L[k][i]), n, h.L[u], h.L[v], m
    def build(h, s, cell=.95, skip=None, extra=lambda k, at, n: ((), ()), mat=None):
        """skip(p, n): leave a face out. mat(p, n, kind, name) -> (material, variant) or None for the default."""
        lanes = [g['lane']['rect'] + [g['lane']['y0'] + .3] for g in h.C['gates']]; out = {}
        for k, at, n, U, W, m in h.planes():
            chg = lambda a: [i for i in range(a.shape[0] + 1) if (a[i - 1] if 0 < i else np.full(a.shape[1], -1)).tolist() != (a[i] if i < a.shape[0] else np.full(a.shape[1], -1)).tolist()]; M = np.where(m >= 0, 1, -1); eu, ev = [float(U[i]) for i in chg(M)], [float(W[i]) for i in chg(M.T)]; xu, xv = extra(k, at, n); lu, lv = list(eu) + list(xu), list(ev) + list(xv)
            if k == 1 and n > 0:
                lu += [v + d for v in eu for d in (-.17, .17)]; lv += [v + d for v in ev for d in (-.17, .17)]
                for x0, z0, x1, z1, y in lanes:
                    if abs(y - at) < .05: lu += [x0, x1]; lv += [z0, z1]
            lu, lv = lines_(min(eu), max(eu), lu, cell), lines_(min(ev), max(ev), lv, cell)
            for a, b in zip(lu, lu[1:]):
                for c, d in zip(lv, lv[1:]):
                    mu, mv = (a + b) / 2, (c + d) / 2; i = m[int(np.searchsorted(U, mu)) - 1, int(np.searchsorted(W, mv)) - 1]
                    if i < 0: continue
                    kind, name = h.boxes[i][1:]; p = [0, 0, 0]; p[k] = at; u, w = [q for q in range(3) if q != k]; p[u], p[w] = mu, mv; nn = [0, 0, 0]; nn[k] = n
                    if kind in SHADOW or kind == 'extra' or (skip and skip(p, nn)): continue
                    q = (mat and mat(p, nn, kind, name)) or None
                    if q is None:
                        if k == 1 and n > 0:
                            if kind == 'bed': q = (FLAG, 0) if any(x0 < p[0] < x1 and z0 < p[2] < z1 and abs(y - at) < .05 for x0, z0, x1, z1, y in lanes) else (MUD, 0)
                            else: edge = any(not h.solid(p[0] + dx, at - .3, p[2] + dz) and not h.solid(p[0] + dx, at + .2, p[2] + dz) for dx, dz in ((.18, 0), (-.18, 0), (0, .18), (0, -.18))); q = (FLAG if kind != 'wall' else ASHLAR, int(edge) if kind != 'wall' else 1)
                        else: q = (ASHLAR, 0)
                    V = []
                    for g, f in ((a, c), (b, c), (b, d), (a, d)): r = [0, 0, 0]; r[k] = at; r[u] = g; r[w] = f; V.append(tuple(r))
                    out.setdefault(q, []).append((V, nn))
        q = random.Random(h.sec)
        for (mt, v), quads in out.items():
            if mt == MUD:   # silt lies as it likes, a hand high at most
                lump = lambda p: (p[0], p[1] + .035 * math.sin(p[0] * 1.7 + p[2] * .9) * math.sin(p[2] * 1.3 - p[0] * .6) - .02, p[2]); quads = [([lump(p) for p in V], n) for V, n in quads]
            o = sheet(quads, mt, 'stone', plain=bool(v), sharp=30); s.add(o)
        print(f'[ckit] shell: {sum(len(v) for v in out.values()) * 2} triangles')
    def edges(h):
        """[(axis, at, side, a, b, y)]: where a quay ends over a drop. axis 'x': its face looks along x."""
        out = []
        for k, at, n, U, W, m in h.planes():
            if k == 1: continue
            for v in range(m.shape[1 if k == 2 else 0]):   # rows of equal height
                pass
            A = m if k == 2 else m.T   # [along, height]
            along, high = (U, W) if k == 2 else (W, U)
            for j in range(A.shape[1]):
                run = None
                for i in range(A.shape[0] + 1):
                    ok = i < A.shape[0] and A[i, j] >= 0 and h.boxes[A[i, j]][1] == 'quay'
                    if ok: mid = float(along[i] + along[i + 1]) / 2; y = float(high[j + 1]); q = (mid, y + .1, at - n * .1) if k == 2 else (at - n * .1, y + .1, mid); ok = not h.solid(*q)
                    if ok and run is None: run = i
                    if not ok and run is not None: out.append(('z' if k == 2 else 'x', at, n, float(along[run]), float(along[i]), float(high[j + 1]))); run = None
        return out

# ── on the walls of a pound
def facing(m): t = m['ry']; return V3(-math.sin(t), 0, -math.cos(t))
def rungs(s, m):
    """Iron rungs in a wall, their rails bent over the coping and painted amber where a hand wants them."""
    x, y, z = m['p']; d = facing(m); w = V3(-d.z, 0, d.x); c = V3(x, 0, z) + d * .4; T = m['top']; q = c - d * .12; Y = lambda p, v: (p.x, v, p.z); n = round((T - y) / .3)
    for g in (-1, 1): p = q + w * g * .22; s.add(tube([Y(p, y + .06), Y(p, T - .5)], .024, IRON, 6), tube([Y(p, T - .5), Y(p, T + .50), Y(p + d * .40, T + .50), Y(p + d * .40, T)], .026, AMBER, 6, fillet=.12)); s.small([rbox(*sorted((Y(p, 0)[0] - .02, Y(p + d * .12, 0)[0] + .02)), v, v + .04, *sorted((Y(p, 0)[2] - .02, Y(p + d * .12, 0)[2] + .02)), IRON, 0) for v in np.arange(y + .5, T - .3, 1.5)])
    s.add([tube([Y(q - w * .22, y + .3 * i + .1), Y(q + w * .22, y + .3 * i + .1)], .016, IRON, 5) for i in range(n)])
def depth(s, m, top=5.0):
    """A board with painted marks, five metres of it, on an oak post against the wall."""
    x, y, z = m['p']; d = -facing(m) if False else facing(m); yaw = math.degrees(math.atan2(d.x, d.z)); f = lambda o: hp.move(o, at=(x, y, z), rot=(0, yaw, 0)); s.add(f([timber((.40, top + .3, .16), (0, top / 2 + .15, -.11), (0, 0, 0), OAK, .015, .9), rbox(-.163, .163, 0, top + .01, -.03, .004, WHITE, 0, grid=.8), rbox(-.22, .22, top + .29, top + .33, -.21, -.01, IRON, 0)])); s.add(f([sign('depth', (0, top / 2, .004), (0, 0, 1), height=top, offset=.004)]))
def mouth(s, h, g, m, sgn=True):
    """Where a culvert lets the race out: an iron frame round a black hole, bars across it."""
    p = V3(*m['p']); t = m['ry']; d = V3(-math.sin(t), 0, -math.cos(t)); k = next((v for v in np.arange(0, 2.2, .05) if h.solid(*(p - d * v))), None)
    if k is None: print('[ckit] no wall behind', m['name']); return
    c = p - d * (k - .05); w = 1.5; r0, r1 = -1.02, .62; yaw = math.degrees(math.atan2(d.x, d.z)); f = lambda *o: s.add(hp.move(hp.flat(list(o)), at=(c.x, c.y, c.z), rot=(0, yaw, 0)))
    f(rbox(-w, w, r0, r1, -.02, .025, VOID, 0), [rbox(*b, 0, .11, IRON, .015, grid=.8) for b in ((-w - .16, -w, r0, r1 + .16), (w, w + .16, r0, r1 + .16), (-w, w, r1, r1 + .16))], [rbox(x - .022, x + .022, r0, r1, .035, .08, IRON, 0) for x in np.linspace(-w + .3, w - .3, 8)], rbox(-w, w, -.25, -.19, .03, .09, IRON, 0))
    f(second(rbox(-w - .55, w + .55, r1 + .18, r1 + .52, -.02, .09, ASHLAR, .02, grid=.8)), [rbox(-w - .16 + i * .3, -w - .01 + i * .3, r1 + .02, r1 + .14, .11, .116, AMBER, 0) for i in range(11)])
    if sgn: n = tuple(d); q = c + V3(0, r1 + .95, 0); h.solid(*(q - d * .1)) and h.solid(*(q - d * .1 + V3(0, .3, 0))) and board(s, 'race', tuple(q), n, .5, .04)
def lane(s, h, g):
    """Two white lines and chevrons on the floor a race runs down."""
    x0, z0, x1, z1 = g['lane']['rect']; dx, dz = g['lane']['dir']; y = g['lane']['y0'] + .3; L = (x1 - x0) if dx else (z1 - z0); wide = (z1 - z0) if dx else (x1 - x0); free = lambda x, z: h.top(x, z, y + .4) is not None and abs(h.top(x, z, y + .4) - y) < .03 and not any(e[0] - .1 < x < e[1] + .1 and e[4] - .1 < z < e[5] + .1 and e[2] < y + .3 < e[3] + .2 for c in CAR[h.sec]['colliders'] if c['kind'] in ('blocks', 'ladder', 'leg', 'bollard') for e in (ext(c),)); P = (lambda a, b: (x0 + a if dx > 0 else x1 - a, (z0 + z1) / 2 + b)) if dx else (lambda a, b: ((x0 + x1) / 2 + b, z0 + a if dz > 0 else z1 - a))
    n = int(L / .8)
    for e in (-1, 1):
        for i in range(n):
            a, b = P(.8 * i, e * (wide / 2 - .16)), P(.8 * i + .8, e * (wide / 2 - .04))
            if free(*[(p + q) / 2 for p, q in zip(a, b)]): X, Z = sorted((a[0], b[0])), sorted((a[1], b[1])); s.add(rbox(*X, y - .03, y + .012, *Z, WHITE, 0))
    for i in range(int((L - 1.5) / 3.0)):
        x, z = P(2.2 + 3.0 * i, 0)
        if all(free(x + a, z + b) for a in (-.8, 0, .8) for b in (-.8, 0, .8)): chevron(s, x, z, y, (dx, dz), min(1.9, wide * .36))
def chevron(s, x, z, y, d, size=1.0, mat=WHITE, t=.26):
    D = V3(d[0], 0, d[1]); N = V3(-d[1], 0, d[0]); c = V3(x, y + .014, z); vs = [tuple(c + D * a * size + N * b * size) for a, b in ((.5, 0), (.5 - t / size * 1.42, 0), (-.25, .75), (-.25 - t / size * 1.42, .75), (-.25, -.75), (-.25 - t / size * 1.42, -.75))]; s.add(mesh(vs, [q if Vector(vs[q[1]]).__sub__(Vector(vs[q[0]])).cross(Vector(vs[q[2]]) - Vector(vs[q[0]])).y > 0 else q[::-1] for q in ((0, 2, 3, 1), (0, 1, 5, 4))], mat))
def quayface(s, h, keep=(), step=3.7):
    """Fenders of oak, mooring rings and a proud course under every edge that has water below it."""
    P = [(p['id'], r, p['bed'], p['high']) for p in h.C['pounds'] for r in (p['box'], p.get('channel')) if r]; busy = [m['p'] for m in h.C['markers'] if m['type'] in ('rung', 'post', 'valve', 'governor')] + [tuple(c['c']) for c in h.C['colliders'] if c['kind'] in ('ladder', 'gate')]; q = random.Random(4)
    for ax, at, n, a, b, y in h.edges():
        mid = (a + b) / 2; pt = (at + n * .3, mid) if ax == 'x' else (mid, at + n * .3); pd = next((p for p in P if p[1][0] - .1 < pt[0] < p[1][2] + .1 and p[1][1] - .1 < pt[1] < p[1][3] + .1 and y > p[2] + 2), None); B = lambda u0, u1, v0, v1, d, m, **k: rbox(*sorted((at, at + n * d)), v0, v1, u0, u1, m, **k) if ax == 'x' else rbox(u0, u1, v0, v1, *sorted((at, at + n * d)), m, **k)
        if b - a < .5 or not pd: continue
        s.add(second(B(a, b, y - .40, y - .012, .045, ASHLAR, bevel=0, grid=.95))); k = max(1, round((b - a) / step))
        for i in range(k):
            u = a + (b - a) * (i + .5) / k; w = (at, u) if ax == 'x' else (u, at)
            if any(math.hypot(p[0] - w[0], p[2] - w[1]) < 1.35 and p[1] < y + 1 for p in busy) or any(math.hypot(p[0] - w[0], p[1] - w[1]) < 2 for p in keep) or b - a < 1.4: continue
            lo = max(pd[2] + .5, h.low(ax, at, n, u, y)); s.add(timber(*(((.10, y - .55 - lo, .26), (at + n * .05, (y - .55 + lo) / 2, u)) if ax == 'x' else ((.26, y - .55 - lo, .10), (u, (y - .55 + lo) / 2, at + n * .05))), (0, 0, 0), OAK, .012, .95)); s.small([B(u - .16, u + .16, v, v + .07, .115, IRON, bevel=0) for v in (lo + .4, y - 1.1)])
            if q.random() < .6 and k > 1: v = u + (b - a) / k * .5; v < b - .4 and s.small(hp.torus(.13, .022, at=(at + n * .06, y - .72, v) if ax == 'x' else (v, y - .72, at + n * .06), axis=ax, mat=IRON, seg=12, sides=5), B(v - .06, v + .06, y - .62, y - .52, .07, IRON, bevel=0))
def _low(h, ax, at, n, u, y):
    v = y
    while v > y - 6 and h.solid(*((at - n * .05, v - .15, u) if ax == 'x' else (u, v - .15, at - n * .05))) and not h.solid(*((at + n * .05, v - .15, u) if ax == 'x' else (u, v - .15, at + n * .05))): v -= .1
    return v
Shell.low = _low

# ── on the quays
def bollard(s, c, rope=True):
    x, y, z = c['c']; y -= c['h'] / 2; r = c['r']; s.add(hp.lathe([(r, 0), (r, .05), (r * .86, .08), (r * .74, .22), (r * .64, .45), (r * .70, .62), (r * .96, .72), (r, .78), (r * .94, .86), (r * .6, .9), (0, .9)], at=(x, y, z), mat=BLACK, verts=18)); s.small(hp.lathe([(r + .16, .012), (r + .16, 0)], at=(x, y, z), mat=WHITE, verts=18), hp.lathe([(0, .012), (r + .16, .012)], at=(x, y, z), mat=WHITE, verts=18))
    if rope: s.small([hp.torus(r * .70, .034, at=(x, y + .34 + .062 * i, z), rot=((i % 2) * 3 - 1.5, 0, 2), axis='y', mat=ROPE, seg=16, sides=5) for i in range(3)])
def beam(s, c, mark=1):
    """A balance beam: oak a foot and a half square, white at the end one leans on, lying on a curb of stone. mark: which end is white."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; m = (y0 + .52); B = (lambda a, b, u, v, d0=0, d1=0: (x0 + a, x1 - b, u, v, z0 + d0, z1 - d1)) if X else (lambda a, b, u, v, d0=0, d1=0: (x0 + d0, x1 - d1, u, v, z0 + a, z1 - b)); L = max(x1 - x0, z1 - z0); s.add(rbox(*B(0, 0, m, y1), OAK, .03, grid=.9), second(rbox(*B(.15, .15, y0, m, .03, .03), ASHLAR, .02, grid=.9)))
    e = (L - .7, -.012) if mark > 0 else (-.012, L - .7); s.add(rbox(*B(e[0], e[1], m + .012, y1 + .008, -.008, -.008), WHITE, .02)); s.small([rbox(*B(u, L - u - .08, m, y1 + .014, -.014, -.014), IRON, 0) for u in (L * .3, L * .55)])
def planks(s, c, along=None, white=True):
    """A plank walk on two iron bearers; its long edges are painted."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = (x1 - x0 > z1 - z0) if along is None else along == 'x'; L = (x1 - x0) if X else (z1 - z0); n = max(3, round(L / .24)); q = random.Random(c['name']); d = L / n
    for i in range(n): a, b = d * i + .006, d * (i + 1) - .006; t = y1 - q.uniform(0, .008); s.add(oak(*((x0 + a, x0 + b, y1 - .06, t, z0, z1) if X else (x0, x1, y1 - .06, t, z0 + a, z0 + b)), new=q.random() < .62, bevel=.006))
    for g in (0, 1):
        W = (z1 - z0) if X else (x1 - x0); u = .06 if g == 0 else W - .18; s.add(rbox(*((x0, x1, y0, y1 - .06, z0 + u, z0 + u + .12) if X else (x0 + u, x0 + u + .12, y0, y1 - .06, z0, z1)), IRON, 0, grid=1))
        if white: v = 0 if g == 0 else W - .09; s.add(rbox(*((x0, x1, y1 - .005, y1 + .008, z0 + v, z0 + v + .09) if X else (x0 + v, x0 + v + .09, y1 - .005, y1 + .008, z0, z1)), WHITE, 0, grid=.8))
def rail(s, c, mat=WHITE):
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; a, b = (x0, x1) if X else (z0, z1); m = (z0 + z1) / 2 if X else (x0 + x1) / 2; P = (lambda t, y: (t, y, m)) if X else (lambda t, y: (m, y, t)); L = b - a; n = max(1, round(L / 1.8)); s.add(tube([P(a + .03 + (L - .06) * i / max(1, round(L / 1.1)), y1 - .03) for i in range(max(1, round(L / 1.1)) + 1)], .03, mat, 6)); s.add(tube([P(a + .03, y0 + .5), P(b - .03, y0 + .5)], .018, IRON, 5))
    for i in range(n + 1): t = a + .04 + (L - .08) * i / n; s.add(hp.lathe([(.045, 0), (.045, .03), (.024, .06), (.024, y1 - y0 - .08), (.038, y1 - y0 - .05), (0, y1 - y0 + .02)], at=P(t, y0), mat=IRON, verts=7))
def bars(s, c):
    """Railings that stop people and nothing else."""
    x0, x1, y0, y1, z0, z1 = ext(c); m = (z0 + z1) / 2; n = round((x1 - x0) / .17); s.soft += [okit.slim([(x0 + (x1 - x0) * (i + .5) / n - .011, x0 + (x1 - x0) * (i + .5) / n + .011, m - .011, m + .011) for i in range(n)], y0, y1 - .02, IRON), *[rbox(x0, x1, y - .025, y + .025, m - .02, m + .02, IRON, 0, grid=1.6) for y in (y0 + .12, y1 - .22)]]
    for i in range(round((x1 - x0) / 3.6) + 1): x = min(max(x0 + 3.6 * i, x0 + .06), x1 - .06); s.soft.append(rbox(x - .045, x + .045, y0, y1, m - .045, m + .045, BLACK, 0, grid=1.4)); s.soft.append(hp.sphere(.075, at=(x, y1 + .05, m), mat=BLACK, seg=8, rings=5))
def blocks(s, c):
    """Keel blocks: baulks of oak laid crosswise, dogged together."""
    x0, x1, y0, y1, z0, z1 = ext(c); n = 4; d = (y1 - y0) / n; X = x1 - x0 > z1 - z0; big = max(x1 - x0, z1 - z0) > 5; q = random.Random(c['name'])
    if big:   # a row of piles under a keel
        m = round((z1 - z0) / 1.9)
        for i in range(m): w = (z1 - z0) / m; z = z0 + w * i; [s.add(oak(x0 + (.0 if j % 2 else .5), x1 - (.0 if j % 2 else .5), y0 + d * j, y0 + d * (j + 1) - .012, z + .22 + q.uniform(-.03, .03), z + w - .22, new=q.random() < .2, g=1.2, bevel=0)) for j in range(n)]
        s.add(oak(x0 + .9, x1 - .9, y0, y1 - .03, z0 + .02, z1 - .02, g=1.2)); return
    for j in range(n):
        for i in range(2):
            t = q.uniform(0, .03)
            if (j % 2 == 0) == X: w = (z1 - z0) / 2; s.add(oak(x0 + t, x1 - t, y0 + d * j, y0 + d * (j + 1) - .008, z0 + w * i + .008, z0 + w * (i + 1) - .008, new=q.random() < .2))
            else: w = (x1 - x0) / 2; s.add(oak(x0 + w * i + .008, x0 + w * (i + 1) - .008, y0 + d * j, y0 + d * (j + 1) - .008, z0 + t, z1 - t, new=q.random() < .2))
LOTS = ('114', '115', '116', '121', '127', '133', '140', '152', '168', '199')
def lot(s, c, kind=None):
    """Something that is for sale: a crate, a salt chest, sacks under a rope, a strongbox. Chalked, and ticketed."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 >= z1 - z0; W, D, H = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0), y1 - y0; q = random.Random(CAR_NAME[0] + c['name']); o, t = [], []; no = q.choice(LOTS); kind = kind or q.choice(('crate', 'crate', 'chest', 'sacks', 'safe') if W < 1.5 or q.random() < .5 else ('crate', 'chest', 'sacks'))
    if kind == 'safe' and W > 1.5: kind = 'chest'
    e = .035
    if kind == 'crate':
        o.append(rbox(-W / 2 + e, W / 2 - e, .08, H - .03, -D / 2 + e, D / 2 - e, OAK, 0, grid=.9)); n = 5; h = (H - .10) / n
        for g in (-1, 1): o += [timber((W - .02, h - .018, .026), (0, .08 + h * (i + .5), g * (D / 2 - .03)), (0, 0, 0), OAK, .004, 0, q.random() < .8) for i in range(n)] + [timber((.026, h - .018, D - .06), (g * (W / 2 - .03), .08 + h * (i + .5), 0), (0, 0, 0), OAK, .004, 0, q.random() < .8) for i in range(n)]
        k = 2 if W > 1.5 else 1
        for i in range(k + 1): x = -W / 2 + .07 + (W - .14) * i / k; o += [timber((.12, H - .02, .022), (x, H / 2, g * (D / 2 - .011)), (0, 0, 0), OAK, .004, 0, True) for g in (-1, 1)]
        o += [timber((W, .035, D / 5 - .012), (0, H - .018, -D / 2 + D / 5 * (i + .5)), (0, 0, 0), OAK, .004, 0, q.random() < .8) for i in range(5)] + [timber((W - .1, .09, .12), (0, .045, z), (0, 0, 0), OAK, .004) for z in (-D * .3, D * .3)]
    elif kind == 'chest':
        o += [rbox(-W / 2 + .02, W / 2 - .02, .06, H - .16, -D / 2 + .02, D / 2 - .02, OAK, .02, grid=.8), rbox(-W / 2, W / 2, H - .17, H, -D / 2, D / 2, OAK, .03, grid=.8)] + [rbox(x - .035, x + .035, .05, H + .006, -D / 2 - .004, D / 2 + .004, IRON, 0, grid=.6) for x in (-W * .36, 0, W * .36)] + [rbox(-W / 2 + .06, W / 2 - .06, 0, .07, z - .06, z + .06, OAK, 0) for z in (-D * .32, D * .32)] + [hp.torus(.09, .016, at=(g * (W / 2 + .004), H * .55, 0), axis='x', mat=IRON, seg=10, sides=4) for g in (-1, 1)]
    elif kind == 'sacks':
        o.append(rbox(-W / 2, W / 2, 0, .12, -D / 2, D / 2, OAK, .01)); n = max(2, round(W / .62)); lay = 5; h = (H - .12) / lay; o.append(rbox(-W / 2 + .12, W / 2 - .12, .1, H - .12, -D / 2 + .12, D / 2 - .12, SACK, 0, grid=.8))
        for j in range(lay):
            for i in range(n):
                for g in (-1, 1): w = W / n; sh = (j % 2) * .06; b = hp.box((w - .01, h * 1.10, D / 2 - .01), at=(-W / 2 + w * (i + .5), .12 + h * (j + .5) - (.02 if j == lay - 1 else 0), g * D / 4), rot=(q.uniform(-2, 2), q.uniform(-2.5, 2.5), q.uniform(-1.5, 1.5)), mat=SACK, bevel=h * .40, seg=1); b.data.set_sharp_from_angle(angle=3.1); o.append(b)
        o += [rbox(x - .02, x + .02, .1, H + .012, -D / 2 - .012, D / 2 + .012, ROPE, .008) for x in (-W * .27, W * .27)]
    else:
        o += [rbox(-W / 2, W / 2, .06, H, -D / 2, D / 2, GREEN, .03, grid=.8), rbox(-W * .36, W * .36, .2, H - .14, D / 2 - .01, D / 2 + .012, BLACK, .01), hp.torus(.11, .016, at=(W * .1, H * .55, D / 2 + .05), axis='z', mat=BRASS, seg=14, sides=5), hp.cyl(.035, .06, at=(W * .1, H * .55, D / 2 + .03), axis='z', mat=BRASS, verts=8, bevel=0), hp.cyl(.05, .03, at=(-W * .16, H * .6, D / 2 + .02), axis='z', mat=BRASS, verts=10, bevel=0)] + [rbox(g * W * .4 - .07, g * W * .4 + .07, 0, .07, -D * .4, D * .4, IRON, 0) for g in (-1, 1)]
    d = .006 if kind != 'sacks' else .02; z = D / 2 + d
    for g in (-1, 1):
        t.append(sign(f'lot_{no}' if g > 0 or q.random() < .5 else q.choice(('chalk_sold', 'chalk_tally', 'chalk_nosale')), (q.uniform(-.1, .1) * W, H * .62, g * z), (0, 0, g), height=.24, offset=.004))
        q.random() < .75 and t.append(sign(f'tag_{no}', (g * W * .30, H * .40, g * z), (0, 0, g), up=(q.uniform(-.12, .12), 1, 0), height=.26, offset=.005))
    if q.random() < .5 and kind != 'sacks': t.append(sign(f'lot_{no}', (0, H + .003, 0), (0, 1, 0), (0, 0, -1), height=.26, offset=.006))
    if kind == 'chest' and q.random() < .5: pass
    hp.move(o + t, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, (0 if X else 90) + (180 if q.random() < .5 else 0), 0)); s.add(o, t)
CAR_NAME = ['']
def window(s, P, a, y, w=.9, h=1.1, lit=True):
    """P(along, out, height) -> point. A sash window; behind it somebody has left a lamp on."""
    s.add(P.box(a - w / 2 - .09, a + w / 2 + .09, -.02, .05, y - .09, y + h + .09, WHITE)); s.add(second(P.box(a - w / 2, a + w / 2, .0, .054, y, y + h, LENS if lit else VOID))); s.add([P.box(a - w / 2 + w * i / 3 - .014, a - w / 2 + w * i / 3 + .014, .05, .07, y, y + h, WHITE) for i in (1, 2)], [P.box(a - w / 2, a + w / 2, .05, .07, y + h * k - .014, y + h * k + .014, WHITE) for k in (.33, .66)], second(P.box(a - w / 2 - .16, a + w / 2 + .16, -.02, .09, y - .2, y - .09, ASHLAR)), second(P.box(a - w / 2 - .2, a + w / 2 + .2, -.02, .06, y + h + .09, y + h + .32, ASHLAR)))
class Side:
    """One face of a box as a drawing board: along, out, height."""
    def __init__(p, axis, at, n): p.axis, p.at, p.n = axis, at, n; p.N = (n, 0, 0) if axis == 'x' else (0, 0, n)
    def __call__(p, a, d, y): return (p.at + p.n * d, y, a) if p.axis == 'x' else (a, y, p.at + p.n * d)
    def box(p, a0, a1, d0, d1, y0, y1, mat, bevel=0, grid=0): u, v = sorted((p.at + p.n * d0, p.at + p.n * d1)); return rbox(u, v, y0, y1, a0, a1, mat, bevel, grid=grid) if p.axis == 'x' else rbox(a0, a1, y0, y1, u, v, mat, bevel, grid=grid)
def door(s, P, a, y, w=.95, h=2.05, mat=GREEN):
    s.add(P.box(a - w / 2 - .12, a + w / 2 + .12, -.02, .06, y, y + h + .12, WHITE), P.box(a - w / 2, a + w / 2, 0, .075, y + .02, y + h, mat)); s.small([P.box(a - w / 2 + w * i / 5 - .008, a - w / 2 + w * i / 5 + .008, .07, .079, y + .02, y + h, BLACK) for i in range(1, 5)], [P.box(a - w / 2, a + w * .3, .075, .088, y + v, y + v + .05, IRON) for v in (.35, h - .4)], P.box(a + w * .34, a + w * .40, .075, .12, y + 1.0, y + 1.06, BRASS)); s.add(second(P.box(a - w / 2 - .2, a + w / 2 + .2, 0, .28, y - .02, y + .07, ASHLAR, .01)))
def roof(s, x0, x1, z0, z1, y, rise=1.5, ridge='x', over=.28, mat=SLATES):
    """Two slopes of slate on their gables, higher than anybody can reach."""
    if ridge == 'x':
        m = (z0 + z1) / 2; nx, nz = max(2, round((x1 - x0) / 1.4)), 3
        for g in (-1, 1): e = z1 + over if g > 0 else z0 - over; dy = rise * over / ((z1 - z0) / 2); s.add(grid(lambda u, v: (x0 - over + (x1 - x0 + 2 * over) * u, y - dy + (rise + dy) * v, e + (m - e) * v), nx, nz, mat, lambda u, v: ((x1 - x0 + 2 * over) * u, math.hypot(m - e, rise + dy) * v), flip=g < 0)); s.add(rbox(x0 - over, x1 + over, y - dy - .12, y - dy + .02, *sorted((e, e - g * .05)), WHITE, 0, grid=1.4)); s.add(grid(lambda u, v: (x0 - over + (x1 - x0 + 2 * over) * u, y - dy - .05 + (rise + dy) * v, e + (m - e) * v), nx, nz, OAK, lambda u, v: (u * 5, v * 3), flip=g > 0))
        for x, n in ((x0, -1), (x1, 1)): s.add(sheet([([(x, y - .02, z0), (x, y - .02, z1), (x, y + rise, m)], (n, 0, 0))], LIME, 'gable'))
        s.add(rbox(x0 - over, x1 + over, y + rise - .05, y + rise + .07, m - .09, m + .09, LEAD, .02, grid=1.4)); return
    n0 = len(s.big); roof(s, -z1, -z0, x0, x1, y, rise, 'x', over, mat); hp.move(s.big[n0:], rot=(0, 90, 0))
def cabin(s, c, doors=(), windows=(), rise=1.5, ridge='x', chimney=None, name=None, h=None):
    """Limewashed rubble with stone corners. doors, windows: (side, along); side one of l r f b. h: the shell, to leave out what stands against stone."""
    x0, x1, y0, y1, z0, z1 = ext(c); S = dict(l=Side('x', x0, -1), r=Side('x', x1, 1), f=Side('z', z0, -1), b=Side('z', z1, 1))
    for k, P in S.items():
        a, b = (z0, z1) if P.axis == 'x' else (x0, x1); A, Y = lines_(a, b, (), .95), lines_(y0, y1, (), .95); s.add(sheet([([P(p, 0, u), P(q, 0, u), P(q, 0, v), P(p, 0, v)], P.N) for p, q in zip(A, A[1:]) for u, v in zip(Y, Y[1:])], LIME, 'wall')); s.add(second(P.box(a, b, 0, .02, y0, y0 + .5, LIME, grid=.95)))
        for u, g in ((a, 1), (b, -1)): s.add([second(P.box(*sorted((u - g * .02, u + g * (.42 if i % 2 else .26))), 0, .03, y0 + (y1 - y0) * i / 9, y0 + (y1 - y0) * (i + 1) / 9 - .015, ASHLAR)) for i in range(9)])
    for k, a, *m in doors: door(s, S[k], a, y0, mat=m[0] if m else GREEN)
    for k, a, *m in windows: window(s, S[k], a, y0 + (m[0] if m else 1.15), lit=m[1] if len(m) > 1 else True)
    if rise: roof(s, x0, x1, z0, z1, y1, rise, ridge)
    if chimney: x, z = chimney; s.add(second(rbox(x - .3, x + .3, y1 + .2, y1 + rise + .8, z - .3, z + .3, ASHLAR, .02, grid=.9)), rbox(x - .36, x + .36, y1 + rise + .8, y1 + rise + .9, z - .36, z + .36, ASHLAR, .02), hp.lathe([(.12, 0), (.10, .38), (0, .36)], at=(x, y1 + rise + .9, z), mat=RUST, verts=10))
    if name: k, a, t, y = name; P = S[k]; board(s, t, P(a, 0, y0 + y), P.N, .32)
def wall(s, axis, at, n, a, b, y0, y1, step=5.6, course=1.18, skip=()):
    """What a long wall of dressed stone wears: buttresses, a course at the height of a cart, a coping."""
    P = Side(axis, at, n); L = b - a; k = max(1, round(L / step)); s.add(second(P.box(a, b, 0, .05, y0 + course, y0 + course + .16, ASHLAR, 0, s.wg)), second(P.box(a, b, -.02, .09, y1 - .24, y1, ASHLAR, 0, s.wg * 1.5)))
    for i in range(k + 1):
        u = a + L * i / k; u0, u1 = max(a, u - .36), min(b, u + .36)
        if any(p - .4 < u < q + .4 for p, q in skip): continue
        s.add(P.box(u0, u1, 0, .13, y0, y1 - .24, ASHLAR, 0, s.wg), second(P.box(u0 - .04, u1 + .04, 0, .16, y0, y0 + .34, ASHLAR, .015)))
def gateway(s, x, y, z, n, w=2.2, h=3.2, title=None, H=.5):
    """Dressed jambs and a lintel round a way through a wall, with iron on its corners."""
    P = Side('z', z, n); j = 7
    for g in (-1, 1): s.add([second(P.box(*sorted((x + g * w, x + g * (w + (.55 if i % 2 else .34)))), -.01, .10, y + h * i / j, y + h * (i + 1) / j - .014, ASHLAR, .014)) for i in range(j)], [P.box(*sorted((x + g * (w + .001), x + g * (w + .07))), .10, .108, y + .1 + .36 * i, y + .28 + .36 * i, AMBER if i % 2 == 0 else BLACK) for i in range(8)])
    s.add(second(P.box(x - w - .6, x + w + .6, -.01, .12, y + h, y + h + .46, ASHLAR, .02, .9)), P.box(x - .24, x + .24, .0, .17, y + h - .001, y + h + .54, ASHLAR, .02))
    if title: board(s, title, P(x, .12, y + h + .82), P.N, H)
def sliding(s, c, title=None):
    """The door at the end of a section: oak on an iron frame, one leaf that goes up. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); W, H, D = x1 - x0, y1 - y0, z1 - z0; keep = s.big, s.little; s.big, s.little = [], []; n = 14; s.add([oak(-W / 2 + W * i / n + .005, -W / 2 + W * (i + 1) / n - .005, -H / 2 + .02, H / 2 - .02, -D / 2 + .04, D / 2 - .04, new=i % 5 == 3, g=1.1) for i in range(n)])
    for g in (-1, 1): Z = sorted((g * D / 2, g * (D / 2 - .05))); s.add([rbox(-W / 2 + .02, W / 2 - .02, y - .07, y + .07, *Z, IRON, .01, grid=1) for y in (-H * .38, 0, H * .38)], [rbox(-W / 2 + .02, W / 2 - .02, -H / 2, -H / 2 + .12, *Z, IRON, 0)], [rbox(-W / 2 + .3 * i, -W / 2 + .3 * i + .15, -H / 2 + .02, -H / 2 + .10, *sorted((g * D / 2, g * (D / 2 + .004))), AMBER, 0) for i in range(1, 14)]); s.small([hp.sphere(.035, at=(x, y, g * D / 2), mat=IRON, seg=6, rings=4) for x in np.linspace(-W / 2 + .3, W / 2 - .3, 8) for y in (-H * .38, 0, H * .38)]); title and s.small(sign(title, (0, H * .19, g * (D / 2 - .036)), (0, 0, g), height=.36, offset=.006))
    q = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', hp.move(q, at=tuple(c['c'])), tuple(c['c']))
def coil(s, x, z, y, r=.34, n=4): s.small([hp.torus(r - .05 * i % .2, .032, at=(x, y + .034 + .055 * i, z), rot=(0, 40 * i, 1.5), axis='y', mat=ROPE, seg=18, sides=5) for i in range(n)])
def drift(s, x, z, y, rx=.9, rz=.6, h=.16): s.small(kit.salt_heap(x, y - .02, z, rx, rz, h, mat=SALT))

# ── lamps
def lamp(s, h, m, i, watt=330, hang=None, wall_=None, size=1.7, post=None):
    """A lantern under an enamel shade: on a bracket if a wall is near, else hung from hang, else on a cast post on the nearest quay."""
    x, y, z = m['p']; s.add(hp.lathe([(0, .26), (.05, .25), (.07, .16), (.26, .07), (.31, .0), (.295, .0), (.24, .05), (.05, .11)], at=(x, y, z), mat=GREEN, verts=14), hp.sphere(.10, at=(x, y - .01, z), scale=(1, 1.25, 1), mat=LENS, seg=10, rings=6)); s.small([hp.tube([(x + math.cos(t) * .14, y + .03, z + math.sin(t) * .14), (x + math.cos(t) * .12, y - .13, z + math.sin(t) * .12), (x, y - .17, z)], .007, IRON, 3) for t in (0, 1.571, 3.142, 4.712)])
    s.light((x, y - .15, z), 'white', name=f'lamp_{i}', size=size, intensity=.8, watt=watt); near = min(((d, a) for a in ((1, 0), (-1, 0), (0, 1), (0, -1)) for d in np.arange(.1, 1.3, .05) if h.solid(x + a[0] * d, y + .2, z + a[1] * d)), default=None)
    if hang: s.add(tube([(x, y + .24, z), (x, hang, z)], .016, IRON, 5))
    elif post is None and near: d, (ax, az) = near; s.add(tube([(x, y + .24, z), (x, y + .42, z), (x + ax * d, y + .42, z + az * d)], .026, IRON, 6, fillet=.14), tube([(x + ax * d * .45, y + .42, z + az * d * .45), (x + ax * d, y - .02, z + az * d)], .016, IRON, 5), rbox(*sorted((x + ax * d - (.07 if az else 0), x + ax * (d - .03) + (.07 if az else 0))), y - .1, y + .55, *sorted((z + az * d - (.07 if ax else 0), z + az * (d - .03) + (.07 if ax else 0))), IRON, 0))
    else:
        best = post
        if best is None:
            cand = [(math.hypot(a, b), a, b) for a in np.arange(-1.6, 1.61, .1) for b in np.arange(-1.6, 1.61, .1)]; cand.sort(); best = next(((x + a, z + b) for d, a, b in cand if d >= .25 and h.top(x + a, z + b, y) is not None and h.top(x + a, z + b, y) > y - 5.6 and all(h.top(x + a + p, z + b + q, y) == h.top(x + a, z + b, y) for p in (-.16, .16) for q in (-.16, .16)) and not stands(h.sec, x + a, z + b, h.top(x + a, z + b, y))), None)
        if best is None: print('[ckit] no place for lamp', i); return
        px, pz = best; g = h.top(px, pz, y); T = y + .62; s.add(hp.lathe([(.15, 0), (.15, .10), (.10, .16), (.085, .5), (.055, .58), (.05, 1.4), (.07, 1.44), (.05, 1.48), (.040, T - g - .1), (.06, T - g - .06), (0, T - g + .06)], at=(px, g, pz), mat=GREEN, verts=9)); s.add(tube([(px, T - .16, pz), (x, T - .02, z), (x, y + .24, z)], .022, IRON, 6, fillet=.18), tube([(px, T - .55, pz), (px + (x - px) * .6, T - .1, pz + (z - pz) * .6)], .013, IRON, 4)); s.small(second(hp.cyl(.24, .03, at=(px, g + .01, pz), mat=ASHLAR, verts=12, bevel=0)))
def stands(sec, x, z, y, pad=.3): return any(c['kind'] not in MASS | {'gatewalk', 'gate', 'bars'} and e[0] - pad < x < e[1] + pad and e[4] - pad < z < e[5] + pad and e[2] < y + 1.5 and e[3] > y + .05 for c in CAR[sec]['colliders'] for e in (ext(c),)) or any(m['type'] in ('checkpoint', 'enemy', 'climb', 'ammo', 'health', 'barrel') and math.hypot(m['p'][0] - x, m['p'][2] - z) < .7 and abs(m['p'][1] - y) < 1 for m in CAR[sec]['markers'])

# ── the set and its light
class CSet(okit.OSet):
    wg = .95   # how finely the dressing of walls is cut
    lamp_k, gamma = 1.25, .90   # strength of the lamps, and how hard their pools stand out
    def __init__(s, sec=None): super().__init__(sec); s.soft = []; s.shell = []; s.ghost = []; CAR_NAME[0] = sec or ''
    def split(s):
        if s.sec not in CAR: return [(n, o) for n, o in (('static', s.big), ('NS_detail', s.little)) if o]
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little), ('soft', s.soft), ('static_1', s.shell)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; j = min(n - 1, max(0, int((z / L + .5) * n))); out.setdefault(f'{k}{j}' if k == 'static_1' else f'{k}_{j}', []).append(o)   # static_1<n>: what is seen from outside when nothing within is
        return sorted(out.items())
    def outside(s, f): n = len(s.big); f(); s.shell += s.big[n:]; del s.big[n:]
    def cutup(s):
        """Cut what is as long as the section where one piece of it ends and the next begins, so that a piece can be left out."""
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = []
        for o in s.big:
            if o.name.split('.')[0] != 'stone' or len(o.data.polygons) < 40: out.append(o); continue
            z = np.empty(len(o.data.polygons) * 3, np.float32); o.data.polygons.foreach_get('center', z); k = np.clip(((-z.reshape(-1, 3)[:, 1] / L + .5) * n).astype(int), 0, n - 1)
            for i in range(n):
                if not (k == i).any(): continue
                c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); import bmesh; bm = bmesh.new(); bm.from_mesh(c.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[j] for j in np.nonzero(k != i)[0]], context='FACES'); bm.to_mesh(c.data); bm.free(); out.append(c)
            bpy.data.objects.remove(o)
        s.big = out
    def light(s, at, color='white', name=None, dir=None, parent=None, watt=0, **x):
        kit.Set.light(s, at, color, name, dir, parent, **x)
        if watt: s.lamps.append((tuple(at), watt, None, 0, .12))
    def export(s, path, samples=12, distance=1.4):
        s.cutup(); keep, kit.refine = kit.refine, lambda *a, **k: None
        try: kit.Set.export(s, path, 1 if DARK else samples, distance)
        finally: kit.refine = keep
    def tide(s, p, n):
        """Mask of the water line for corners p (N, 3) with normals n, game space."""
        C = CAR.get(s.sec); g = np.zeros(len(p), np.float32); best = np.full(len(p), 1.3, np.float32); q = p + n * .3
        if not C: return g
        for r, hi in [(r, d['high']) for d in C['pounds'] for r in (d['box'], d.get('culvert'), d.get('channel')) if r] + [(b['rect'], (b['floor'] if b['floor'] is not None else CD) + .75) for b in C['bywash']]:
            d = np.hypot(np.maximum(np.maximum(r[0] - q[:, 0], q[:, 0] - r[2]), 0), np.maximum(np.maximum(r[1] - q[:, 2], q[:, 2] - r[3]), 0)); k = d < best - 1e-4; best[k] = d[k]; g[k] = np.clip(.5 - (p[k, 1] - hi) / TIDE, .022, 1)
        return g
    def baked(s):
        t = time.time(); sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; keep = []; ghosts = []
        for m in bpy.data.materials:
            b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            a = ALBEDO.get(m.name, .3); keep += [(b.inputs[k], tuple(b.inputs[k].default_value) if k == 'Base Color' else b.inputs[k].default_value) for k in ('Base Color', 'Metallic', 'Emission Strength', 'Alpha')]; b.inputs['Base Color'].default_value = (a, a, a, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Emission Strength'].default_value = 0; b.inputs['Alpha'].default_value = 0 if m.name.startswith(('M_decal', LENS)) else 1
        w = sc.world; w.use_nodes = True; w.node_tree.nodes.clear(); bg = w.node_tree.nodes.new('ShaderNodeBackground'); out = w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[0].default_value = (1, 1, 1, 1); n = 12 if FAST else 48; made = []
        if DARK: sky, lamps = ({o: np.full(len(o.data.loops), v, np.float32) for o in meshes} for v in (.7, .12))
        else:
            for i, b in enumerate(s.ghost): o = rbox(*b, BLACK, 0); o.name = f'ghost{i}'; ghosts.append(o)   # what other modules put there and light has to go round
            bpy.context.view_layer.update(); bg.inputs[1].default_value = 1; sky = s._bake(meshes, n, {'DIRECT', 'INDIRECT'}); bg.inputs[1].default_value = 0
            for at, p, d, cone, r in s.lamps: l = bpy.data.lights.new('lamp', 'POINT'); l.energy = p; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
            lamps = s._bake(meshes, n, {'DIRECT', 'INDIRECT'}); [bpy.data.objects.remove(o) for o in made + ghosts]
        for i, v in keep: i.default_value = v
        s._through(meshes, sky, lamps); A, B = (np.concatenate([q[o] for o in meshes]) for q in (sky, lamps)); print(f'[ckit] sky: median {np.median(A):.3f}, 95% {np.percentile(A, 95):.3f}; lamps: median {np.median(B):.3f}, 95% {np.percentile(B, 95):.3f}')
        tone = lambda x: s.lamp_k * .52 * (np.maximum(x, 0) / .5) ** s.gamma; iron = hp.mat('M_cut_iron')
        for o in meshes:
            me = o.data; k = len(me.loops); li = np.empty(k, np.int32); me.loops.foreach_get('vertex_index', li); nv = len(me.vertices); ca = me.color_attributes['masks']; me.color_attributes.active_color = ca; b = np.empty(k * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); ao = b[:, 0].copy(); ao[s.through[o]] = 1
            b[:, 0] = np.sqrt(np.clip(s._uncover(me, li, nv, sky[o], ao), .0004, 1)); b[:, 2] = np.sqrt(np.clip(s._uncover(me, li, nv, tone(lamps[o]), ao) / LAMP, 0, 1))
            co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[li] + np.array(o.matrix_world.translation, np.float32); no = np.empty(len(me.polygons) * 3, np.float32); me.polygons.foreach_get('normal', no); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); no = np.repeat(no.reshape(-1, 3), lt, 0); G = lambda v: np.column_stack([v[:, 0], v[:, 2], -v[:, 1]]); b[:, 1] = 0 if o.name.startswith('DYN_') else s.tide(G(co), G(no))
            def layer(key):
                v = np.zeros(k, np.float32); a = me.attributes.get(key)
                if a: a.data.foreach_get('value', v); me.attributes.remove(me.attributes[key])
                return v
            f = layer('y_f') > .5; u, v = layer('y_u'), layer('y_v'); b[layer('t_g') > .5, 1] = 0   # dry()
            if f.any(): uv = np.empty(k * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); uv[f, 0] = u[f]; uv[f, 1] = v[f]; me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel())
            names = [m.name if m else '' for m in me.materials]; mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); paint = np.array([PAINTS.index(q[4:]) if q[4:] in PAINTS and q.startswith('M_c_') else -1 for q in names]); pl = np.repeat(paint[mi], lt); b[pl >= 0, 3] = (pl[pl >= 0] + .5) / 16
            if (paint >= 0).any(): first = int(np.nonzero(paint >= 0)[0][0]); mi = np.where(paint[mi] >= 0, first, mi); me.polygons.foreach_set('material_index', mi.astype(np.int32)); me.materials[first] = iron
            ca.data.foreach_set('color', b.ravel())
        print(f'[ckit] light: {len(s.lamps)} lamps, {time.time() - t:.1f}s')
