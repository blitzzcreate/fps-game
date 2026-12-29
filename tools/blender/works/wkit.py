"""The ice works' kit: brick, cork, timber and iron straight from the colliders of `cars9`, and what an ice works has on it: conveyors on trestles, lagged pipes, evaporator coils, can lids, cold doors, racks, hoar frost and icicles.

It is the kit of the Cut (cut/ckit.py) with other stuff under the same names: masonry on one grid (Hall, a ckit.Shell), lots, rungs, lamps and the bake come from there, so what docs/handoff/canalart.md says of them holds here too.
WSet.baked() writes the masks of src/convoy/worksmat.js: r sky that gets there, b working lamps (both square roots of a share), g worn edges (rime grows on them), a the variant: variant(o, v), or the paint of M_works_iron.
Ice on solid ground, slips and the frozen sea are bare sheets (M_works_glaze, M_works_sea): worksart.js hands them to the shader of ctx.render.ice.
Everything stays inside its collider, or is thinner than a hand, or higher than a head. Icicles and washing lines of fish lie in soft_<n>: no bullet stops on them.
KIT_OUT=<folder> redirects the export. --fast: a coarse bake, --nobake: none.
"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../cut'))
import ckit as ck, json
ck.SIGNS = json.load(open(f'{HERE}/works_signs.json')); ck.CAR.update({c['id']: c for c in ck.LAYOUT['cars9']})
BRICK, STONE, FLAG, CORK, TIMBER, HOAR, ICICLE, GRIT, GLAZE, SEAICE, LENS, GLASS, DECAL = (f'M_works_{n}' for n in ('brick', 'ashlar', 'flag', 'cork', 'timber', 'hoar', 'icicle', 'grit', 'glaze', 'sea', 'lens', 'glass', 'sign')); DECAL = 'M_decal_w'
GLAZE, SEAICE, GLASS = 'M_decal_glaze', 'M_decal_sea', 'M_decal_glass'   # called so until the light is baked: what is under them must not lie in their shadow
ck.ASHLAR, ck.FLAG, ck.OAK, ck.LIME, ck.SLATES, ck.SALT, ck.LENS, ck.DECAL, ck.MUD = STONE, FLAG, TIMBER, BRICK, 'M_c_tar', HOAR, LENS, DECAL, FLAG
ck.roof.__defaults__ = (*ck.roof.__defaults__[:-1], 'M_c_tar')
ck.MASS = {'quay', 'wall', 'bed', 'bank', 'coldwall', 'lid', 'pillar', 'kiosk', 'stage', 'roof', 'stairs'}; ck.SHADOW = {'cabin'}
ck.ALBEDO.update({BRICK: .6, STONE: .5, FLAG: .45, CORK: .30, TIMBER: .14, HOAR: .8, ICICLE: .6, GRIT: .3, GLAZE: .55, SEAICE: .3})
from ckit import *
import bmesh
WD, ICE = ck.LAYOUT['worksY'], ck.LAYOUT['ice']; Side, second = ck.Side, ck.second; OAK, LIME, ASHLAR = TIMBER, BRICK, STONE

def variant(o, v):
    """0 is written as a hair: the layer says nothing where it is 0."""
    for q in hp.flat([o]): attr(q, 't_v', max(v, .004))
    return o
def pl(a, b, step=1.2):
    """A straight run cut up, so that light has somewhere to lie."""
    a, b = V3(*a), V3(*b); n = max(1, round((b - a).length / step)); return [tuple(a.lerp(b, i / n)) for i in range(n + 1)]
def bar(a, b, w=.12, h=.12, mat=TIMBER, new=False, grid=1.6):
    """A squared piece from point to point."""
    return hp.between(a, b, lambda L: timber((w, L, h), (0, 0, 0), (0, 0, 0), mat, 0, grid, new) if mat == TIMBER else rbox(-w / 2, w / 2, -L / 2, L / 2, -h / 2, h / 2, mat, 0, grid=grid))
def ibar(a, b, h=.2, w=.12, mat=IRON):
    """A rolled joist lying flat, seen as what it is from below: web and two flanges."""
    a, b = V3(*a), V3(*b); d = (b - a).normalized(); s = V3(-d.z, 0, d.x); P = pl(a, b, 1.6); q = []
    for p, r in zip(P, P[1:]):
        p, r = V3(*p), V3(*r)
        for g in (-1, 1): q += [([p + s * g * .012 + V3(0, y, 0) for y in (0, h)] + [r + s * g * .012 + V3(0, y, 0) for y in (h, 0)], tuple(s * g))]
        for y, n in ((0, -1), (.02, 1), (h - .02, -1), (h, 1)): q += [([p - s * w / 2 + V3(0, y, 0), p + s * w / 2 + V3(0, y, 0), r + s * w / 2 + V3(0, y, 0), r - s * w / 2 + V3(0, y, 0)], (0, n, 0))]
    return sheet([([tuple(v) for v in c], n) for c, n in q], mat, 'joist')

# ── the masonry
class Hall(ck.Shell):
    """own: names of colliders that somebody models by hand: they hide what is behind them and get no face."""
    def __init__(h, sec, own=()):
        super().__init__(sec); own = set(own) | {c['name'] for c in CAR[sec]['colliders'] if c.get('way')}; h.boxes = [(b, 'extra' if n in own else k, n) for b, k, n in h.boxes]; h.surf = {c['name']: c.get('surface') for c in h.C['colliders']}
    def build(h, s, mat, skip=lambda p, n: False, cell=1.05, coarse=2.4):
        """mat(p, n, kind, name, surface) -> (material, variant or None), or None: no face there. Faces nobody stands near are cut `coarse`."""
        out = {}
        for k, at, n, U, W, m in h.planes():
            M = np.where(m >= 0, 1, -1); chg = lambda a: [i for i in range(a.shape[0] + 1) if (a[i - 1] if i else np.full(a.shape[1], -1)).tolist() != (a[i] if i < a.shape[0] else np.full(a.shape[1], -1)).tolist()]; eu, ev = [float(U[i]) for i in chg(m)], [float(W[i]) for i in chg(m.T)]; ou, ov = [float(U[i]) for i in chg(M)], [float(W[i]) for i in chg(M.T)]; lu, lv = list(eu), list(ev)
            if k == 1 and n > 0: lu += [v + d for v in ou for d in (-.2, .2)]; lv += [v + d for v in ov for d in (-.2, .2)]
            c0 = coarse if (k == 1 and (n < 0 or at < WD - 1.2)) or h.far(k, at, n) else cell; lu, lv = lines_(min(eu), max(eu), lu, c0), lines_(min(ev), max(ev), lv, c0)
            for a, b in zip(lu, lu[1:]):
                for c, d in zip(lv, lv[1:]):
                    mu, mv = (a + b) / 2, (c + d) / 2; i = m[int(np.searchsorted(U, mu)) - 1, int(np.searchsorted(W, mv)) - 1]
                    if i < 0: continue
                    kind, name = h.boxes[i][1:]; p = [0, 0, 0]; u, w = [q for q in range(3) if q != k]; p[k], p[u], p[w] = at, mu, mv; nn = [0, 0, 0]; nn[k] = n
                    if kind in ('cabin', 'extra') or skip(p, nn): continue
                    q = mat(p, nn, kind, name, h.surf.get(name))
                    if q is None: continue
                    if q == (FLAG, 1) and k == 1 and any(not h.solid(p[0] + x, at - .3, p[2] + z) and not h.solid(p[0] + x, at + .2, p[2] + z) for x, z in ((.21, 0), (-.21, 0), (0, .21), (0, -.21))): q = (FLAG, 0)
                    V = []
                    for g, f in ((a, c), (b, c), (b, d), (a, d)): r = [0, 0, 0]; r[k] = at; r[u] = g; r[w] = f; V.append(tuple(r))
                    out.setdefault(q, []).append((V, nn))
        for (mt, v), quads in out.items():
            if mt == HOAR: quads = [([(x, y + .016 * math.sin(x * 1.9 + z * .7) * math.sin(z * 1.4 - x * .5) if nn[1] > 0 else y, z) for x, y, z in V], nn) for V, nn in quads]   # trodden rime is not flat
            o = sheet(quads, mt, 'stone', sharp=30); s.add(o if v is None else variant(o, v))
        print(f'[wkit] shell: {sum(len(v) for v in out.values()) * 2} triangles')
    far = lambda h, k, at, n: False
    def edges_bank(h):
        """ckit's edges() knows quays only: here, the banks of the pond."""
        keep = h.boxes; h.boxes = [(b, 'quay' if k == 'bank' else k, n) for b, k, n in keep]
        try: return h.edges()
        finally: h.boxes = keep
def glazes(s, sec, deep=1.8):
    """Skins of ice: exactly where the colliders are, with their two centimetres of edge; the frozen sea with something dark under it."""
    for c in CAR[sec]['colliders']:
        if c['kind'] == 'glaze':
            x0, x1, y0, y1, z0, z1 = ext(c); sea = c.get('sea'); X, Z = lines_(x0, x1, (), 3), lines_(z0, z1, (), 3); q = [([(a, y1, u), (b, y1, u), (b, y1, v), (a, y1, v)], (0, 1, 0)) for a, b in zip(X, X[1:]) for u, v in zip(Z, Z[1:])]
            if sea: s.add(variant(sheet([([(a, y1 - deep, u), (b, y1 - deep, u), (b, y1 - deep, v), (a, y1 - deep, v)], (0, 1, 0)) for a, b in zip(X[::2], [*X[2::2], X[-1]]) if b > a for u, v in zip(Z[::2], [*Z[2::2], Z[-1]]) if v > u], FLAG, 'stone'), 1))
            else: q += [([(x, y1 - .024, z0), (x, y1 - .024, z1), (x, y1, z1), (x, y1, z0)], (g, 0, 0)) for x, g in ((x0, -1), (x1, 1))] + [([(x0, y1 - .024, z), (x1, y1 - .024, z), (x1, y1, z), (x0, y1, z)], (0, 0, g)) for z, g in ((z0, -1), (z1, 1))]
            s.add(sheet(q, SEAICE if sea else GLAZE, 'stone'))
            if c['name'] in ('glaze_quay', 'glaze_mid', 'glaze_r', 'glaze_1', 'glaze_2', 'glaze_head') or c['name'] == 'glaze_in' and sec == 'mole': splashes(s, c, GLAZE, y1 - .012, .32, 1.7)
        elif c['kind'] == 'slip': incline(s, c, GLAZE)
        elif c.get('way'):
            x0, x1, y0, y1, z0, z1 = ext(c); X, Z = lines_(x0, x1, (), 1.1), lines_(z0, z1, (), 1.1); s.add(sheet([([(a, y1, u), (b, y1, u), (b, y1, v), (a, y1, v)], (0, 1, 0)) for a, b in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], GRIT, 'stone')); splashes(s, c, GRIT, y1 + .003, .34, 1.3)
def splashes(s, c, mat, y, reach, per):
    """What was spilt over the edge of a patch: it does not end in a line."""
    x0, x1, _, _, z0, z1 = ext(c); q = random.Random(c['name'])
    for i in range(int((x1 - x0 + z1 - z0) * per)):
        L, w = q.uniform(.3, 1.0), q.uniform(.4, 1) * reach; along = q.random() < (x1 - x0) / (x1 - x0 + z1 - z0); g = q.choice((0, 1)); a = (q.uniform(x0 + 1, x1 - 1), (z0, z1)[g]) if along else ((x0, x1)[g], q.uniform(z0 + 1, z1 - 1)); rx, rz = (L, w) if along else (w, L); n = 8; vs = [(a[0], y, a[1])] + [(a[0] + math.cos(t) * rx * q.uniform(.7, 1.2), y - .002, a[1] + math.sin(t) * rz * q.uniform(.7, 1.2)) for t in np.linspace(0, math.tau, n + 1)[:-1]]; s.add(mesh(vs, [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)], mat))
def incline(s, c, mat, t=None, v=None):
    """The top of a sloping slab, and its flanks. run: [z, y, z, y]."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']; t = t or .05; n = max(1, round(abs(zb - za) / 1.1)); X = lines_(x0, x1, (), 1.6); f = lambda k: (ya + (yb - ya) * k, za + (zb - za) * k); q = []
    for i in range(n):
        (y0, z0), (y1, z1) = f(i / n), f((i + 1) / n); q += [([(a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1)], (0, 1, 0)) for a, b in zip(X, X[1:])] + [([(x, y0 - t, z0), (x, y1 - t, z1), (x, y1, z1), (x, y0, z0)], (g, 0, 0)) for x, g in ((x0, -1), (x1, 1))]
    o = sheet(q, mat, 'incline'); s.add(o if v is None else variant(o, v)); return f
def steps(s, c, name=None, white=True):
    """A flight of planks between two stringers, open underneath as the collider is."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .19); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1; q = random.Random(c['name'])
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; s.add(ck.oak(x0 + .05, x1 - .05, y - .05, y, *sorted((z - g * .03, z + dz)), new=q.random() < .6, bevel=.006)); white and s.small(rbox(x0 + .05, x1 - .05, y - .051, y + .004, *sorted((z - g * .036, z - g * .002)), WHITE, 0))
    for x in (x0 + .03, x1 - .03): s.add(bar((x, ya - .06, za), (x, yb - .06, zb), .06, .24))
def boards(s, P, a0, a1, y0, y1, d=0.0, step=.24, new=.08, seed=1, gap=.008):
    """Upright tarred boards on a face; each a little proud of the next."""
    q = random.Random(seed); n = max(1, round((a1 - a0) / step)); w = (a1 - a0) / n
    for i in range(n):
        t = d + q.uniform(.012, .034); u, v = sorted((P.at + P.n * (d - .03), P.at + P.n * t)); b = (u, v, y0, y1, a0 + w * i + gap / 2, a0 + w * (i + 1) - gap / 2) if P.axis == 'x' else (a0 + w * i + gap / 2, a0 + w * (i + 1) - gap / 2, y0, y1, u, v); s.add(ck.oak(*b, new=q.random() < new, g=1.5))

# ── cold
def icicles(s, a, b, n, L=(.12, .55), spread=.03, seed=None, mat=ICICLE):
    """A fringe under an edge from a to b; long ones in the middle of a cluster."""
    q = random.Random(seed if seed is not None else str((a, b))); a, b = V3(*a), V3(*b); vs, fs = [], []; at = sorted(q.random() for _ in range(max(1, round(n / 4))))
    for i in range(n):
        t = min(1, max(0, q.choice(at) + q.gauss(0, .035))); near = max(0, 1 - 12 * min(abs(t - c) for c in at)); l = L[0] + (L[1] - L[0]) * q.random() ** 1.7 * (.45 + .55 * near); r = .008 + .030 * l ** .8; p = a.lerp(b, t) + V3(q.uniform(-spread, spread), .015, q.uniform(-spread, spread)); k = len(vs); f = q.uniform(0, 1.5); m = 4 if l > .3 else 3; bend = V3(q.gauss(0, .02), 0, q.gauss(0, .02)) * l
        vs += [tuple(p + V3(math.cos(f + math.tau * j / m) * r, 0, math.sin(f + math.tau * j / m) * r)) for j in range(m)] + [tuple(p + bend - V3(0, l, 0))]; fs += [(k + (j + 1) % m, k + m, k + j) for j in range(m)]
    o = mesh(vs, fs, mat, sharp=180); o.name = 'icicle'; s.soft.append(o); mid = a.lerp(b, .5); s.drips.append((tuple(round(v, 2) for v in mid), n)); return o
def fringe(s, x0, x1, y, z0, z1, per=5, L=(.10, .5), sides='lrfb'):
    """Icicles round the lower edge of something that overhangs."""
    for k, a, b in (('l', (x0, y, z0), (x0, y, z1)), ('r', (x1, y, z0), (x1, y, z1)), ('f', (x0, y, z0), (x1, y, z0)), ('b', (x0, y, z1), (x1, y, z1))):
        if k in sides: n = round((V3(*b) - V3(*a)).length * per); n > 1 and icicles(s, a, b, n, L)
def frosttube(pts, r, amp=.35, v=7, seed=1, bare=0.0, step=.35):
    """Frost that has grown round a pipe, thick and thin. bare: share of it that has none (it dives into the pipe)."""
    q = random.Random(seed); P = [V3(*pts[0])]
    for a, b in zip(pts, pts[1:]): a, b = V3(*a), V3(*b); n = max(1, round((b - a).length / step)); P += [a.lerp(b, (i + 1) / n) for i in range(n)]
    vs, fs = [], []; on = 1.0; w = 0
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = t.cross(V3(0, 1, 0) if abs(t.y) < .9 else V3(1, 0, 0)).normalized(); c = u.cross(t)
        if w <= 0: on = 0 if q.random() < bare else 1; w = q.randint(3, 9)
        w -= 1; end = i in (0, len(P) - 1); R = r * (1 + amp * q.uniform(-.4, 1)) if on and not end else r * .5
        vs += [tuple(p + (u * math.cos(math.tau * j / v) + c * math.sin(math.tau * j / v)) * R * q.uniform(.90, 1.12)) for j in range(v)]
    for i in range(len(P) - 1): fs += [(i * v + j, i * v + (j + 1) % v, (i + 1) * v + (j + 1) % v, (i + 1) * v + j) for j in range(v)]
    o = mesh(vs, fs, HOAR, sharp=80, fix=True); o.name = 'frost'; return o
def hoar(s, x, z, y, rx=.9, rz=.6, h=.16): s.small(variant(kit.salt_heap(x, y - .02, z, rx, rz, h, n=11, mat=HOAR), 1))
def cascade(s, P, a, y0, y1, w=.8, d=.16, seed=1):
    """Water that ran down a wall and stayed: a frozen fall, lumpy, wider at its foot."""
    q = random.Random(seed); nu, nv = 12, max(4, round((y1 - y0) / .28)); ph = [q.uniform(0, 6) for _ in range(4)]
    def f(u, v): t = 1 - v; half = w * (.44 + .20 * t * t + .05 * math.sin(v * 7 + ph[0]) + .03 * math.sin(v * 17 + ph[2])); k = math.sin(math.pi * u); rib = .5 + .5 * math.sin(u * 27 + ph[1] + math.sin(v * 5 + ph[2]) * .8); return P(a + (u - .5) * 2 * half, -.02 + d * k ** .7 * (.45 + .55 * rib) * (.55 + .75 * t) * (.86 + .28 * math.sin(v * 13 + u * 4 + ph[3])), y0 + (y1 - y0) * v)
    o = ck.grid(f, nu, nv, ICICLE, lambda u, v: (u * w, v * (y1 - y0)), flip=(P.n < 0) == (P.axis == 'z')); o.name = 'cascade'; s.add(o); icicles(s, P(a - w * .3, d * .5, y1), P(a + w * .3, d * .5, y1), 7, (.2, .8))
def pipe(s, pts, r=.07, lag=False, frost=.5, seed=1, v=8, clips=0, mat=None, fillet=0):
    """Brine or gas in a pipe. lag: tarred felt and wire round it; where that has gone it is white and thick."""
    P = [pts[0]]; [P.extend(pl(a, b, 1.3)[1:]) for a, b in zip(pts, pts[1:])]; s.add(ck.tube(P if not fillet else pts, r, mat or (TAR if lag else IRON), v, fillet=fillet)); frost and s.add(frosttube(pts, r * 1.32, .4, 7, seed, 1 - frost)); q = random.Random(seed)
    if lag:
        for a, b in zip(pts, pts[1:]):
            a, b = V3(*a), V3(*b); L = (b - a).length; s.small([hp.move(hp.cyl(r * 1.04, .03, mat=IRON, verts=v, bevel=0, caps=False), at=(0, 0, 0)) and [] for _ in ()]); s.small([hp.between(tuple(a + (b - a) * ((i + .5) / k)), tuple(a + (b - a) * ((i + .5) / k + .035 / L)), lambda l: hp.cyl(r * 1.07, l, mat=IRON, verts=v, bevel=0, caps=False)) for k in (max(1, round(L / 1.1)),) for i in range(k)])
def coilbank(s, P, a0, a1, ys, d=.22, r=.032, frost=.7, seed=1):
    """Evaporator: pipes lying one over the other before a wall, on brackets, white."""
    q = random.Random(seed)
    for i, y in enumerate(ys): s.add(ck.tube(pl(P(a0, d, y), P(a1, d, y), 1.6), r, WHITE if i % 3 else IRON, 5)); s.add(frosttube([P(a0 + .1, d, y), P(a1 - .1, d, y)], r * 1.9, .55, 5, seed * 31 + i, 1 - frost, .7))
    for i in range(len(ys) - 1): e = a1 if i % 2 else a0; g = .10 if i % 2 else -.10; s.add(ck.tube([P(e, d, ys[i]), P(e + g, d, ys[i] * .75 + ys[i + 1] * .25), P(e + g, d, ys[i] * .25 + ys[i + 1] * .75), P(e, d, ys[i + 1])], r, IRON, 5))
    n = max(2, round((a1 - a0) / 2.6)); lo, hi = min(ys), max(ys)
    for i in range(n): a = a0 + (a1 - a0) * (i + .5) / n; s.add(P.box(a - .03, a + .03, 0, d - r, lo - .08, hi + .08, IRON, 0, 1.4))
    icicles(s, P(a0, d, lo - r), P(a1, d, lo - r), round((a1 - a0) * 6), (.08, .55), seed=seed)

# ── timber and iron overhead
def conveyor(s, c, legs, axis, heaps=(), knees=False):
    """The salt conveyor: two lattice girders of tarred timber, a plank floor, a belt with salt on it, and its trestles."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = axis == 'x'; a, b = (x0, x1) if X else (z0, z1); lo, hi = (z0, z1) if X else (x0, x1); R = lambda u0, u1, v0, v1, w0, w1, **k: ck.oak(*((u0, u1, v0, v1, w0, w1) if X else (w0, w1, v0, v1, u0, u1)), g=1.6, **k); P = lambda u, y, w: (u, y, w) if X else (w, y, u); n = max(2, round((b - a) / 2.4)); d = (b - a) / n; q = random.Random(c['name'] + str(a))
    for g, w in ((1, lo), (-1, hi)):
        w0, w1 = sorted((w, w + g * .16)); s.add(R(a, b, y0, y0 + .18, w0, w1), R(a, b, y1 - .16, y1, w0, w1)); m = w + g * .08
        for i in range(n + 1): u = min(b - .07, max(a + .07, a + d * i)); s.add(R(u - .07, u + .07, y0 + .18, y1 - .16, w0 + .02, w1 - .02))
        for i in range(n): u, v = (a + d * i, a + d * (i + 1)); s.add(bar(P(u + .07, (y0 + .18) if i % 2 else (y1 - .16), m), P(v - .07, (y1 - .16) if i % 2 else (y0 + .18), m), .09, .09))
    k = round((b - a) / .62); s.add([R(a + (b - a) * i / k + .012, a + (b - a) * (i + 1) / k - .012, y0 + .06, y0 + .10, lo + .16, hi - .16, new=q.random() < .25, bevel=0) for i in range(k)])
    mid = (lo + hi) / 2; bw = min(.42, (hi - lo) / 2 - .4)
    for m in ((mid,) if hi - lo < 3 else (lo + 1.2, hi - 1.2)):
        s.add(rbox(*((a, b, y1 - .34, y1 - .28, m - bw, m + bw) if X else (m - bw, m + bw, y1 - .34, y1 - .28, a, b)), TAR, 0, grid=1.6)); L = pl(P(a + .3, 0, m), P(b - .3, 0, m), .8); prof = ((-.9, 0), (-.45, .16), (0, .22), (.45, .15), (.9, 0)); vs = [P((p[0] if X else p[2]) + q.uniform(-.1, .1), y1 - .285 + e * q.uniform(.6, 1.25), m + f * bw) for p in L for f, e in prof]; w = len(prof); s.add(variant(mesh(vs, [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(len(L) - 1) for j in range(w - 1)], HOAR, sharp=80, fix=True), .5))
        s.add([ck.tube([P(a + (b - a) * (i + .5) / n, y1 - .38, m - bw - .12), P(a + (b - a) * (i + .5) / n, y1 - .38, m + bw + .12)], .05, IRON, 6) for i in range(n)])
    for w in (lo + .06, hi - .06): icicles(s, P(a, y0, w), P(b, y0, w), round((b - a) * 5), (.10, .75))
    for i in range(round((b - a) / 5)): u = q.uniform(a + 1, b - 1); s.small(variant(hp.move(kit.salt_heap(0, 0, 0, .5, .22, .07, n=8, mat=HOAR), at=P(u, y1 - .01, q.choice((lo + .09, hi - .09))), rot=(0, 0 if X else 90, 0)), 1))
    L = [ext(l) for l in legs]
    for e in L: s.add(ck.oak(*e, g=1.2, bevel=.02), rbox(e[0] - .05, e[1] + .05, e[2], e[2] + .30, e[4] - .05, e[5] + .05, IRON, .015), [rbox(e[0] - .012, e[1] + .012, y, y + .08, e[4] - .012, e[5] + .012, IRON, 0) for y in (e[2] + 1.6, e[3] - .7)]); hoar(s, (e[0] + e[1]) / 2, (e[4] + e[5]) / 2, e[2], .55, .5, .22)
    for i, e in enumerate(L):   # braces between two that stand across from each other, over everybody's head
        for f in L[i + 1:]:
            p, r = V3((e[0] + e[1]) / 2, 0, (e[4] + e[5]) / 2), V3((f[0] + f[1]) / 2, 0, (f[4] + f[5]) / 2)
            if (abs(p.x - r.x) < .1 if X else abs(p.z - r.z) < .1) and (p - r).length < 9:
                t = e[3]
                if knees:   # nothing across the view of whoever stands on the stages
                    d = (r - p).normalized(); s.add([bar(tuple(u + V3(0, t - .95, 0)), tuple(u + w * .95 + V3(0, t - .2, 0)), .12, .14) for u, w in ((p, d), (r, -d))], bar((p.x, t - .14, p.z), (r.x, t - .14, r.z), .22, .24)); icicles(s, (p.x, t - .28, p.z), (r.x, t - .28, r.z), round((p - r).length * 5), (.1, .5)); continue
                s.add(bar((p.x, t - 2.2, p.z), (r.x, t - .3, r.z), .10, .16), bar((r.x, t - 2.2, r.z), (p.x, t - .3, p.z), .16, .10), bar((p.x, t - .14, p.z), (r.x, t - .14, r.z), .22, .24), bar((p.x, t - 2.4, p.z), (r.x, t - 2.4, r.z), .12, .18)); icicles(s, (p.x, t - 2.5, p.z), (r.x, t - 2.5, r.z), round((p - r).length * 5), (.1, .5))
def fishline(s, a, b, n, seed=1):
    """Split cod on a line, frozen as stiff as the boards they will be sold with."""
    q = random.Random(seed); a, b = V3(*a), V3(*b); sag = lambda t: a.lerp(b, t) - V3(0, (b - a).length * .10 * t * (1 - t), 0); s.soft.append(ck.tube([tuple(sag(i / 8)) for i in range(9)], .012, ROPE, 4)); d = (b - a).normalized(); vs, fs = [], []
    for i in range(n):
        for e in (-1, 1):   # headless, in pairs, tied at the tail
            p = sag((i + .5) / n) + d * e * .055; w, l = q.uniform(.055, .08), q.uniform(.50, .72); k = len(vs); o = V3(d.z, 0, -d.x) * .035 * e; lean = d * e * .05
            for y, f, t in ((0, .75, .1), (.13, .28, .3), (.55, 1.0, 1), (.88, .9, .9), (1.0, .5, .3)): c = p - V3(0, l * y, 0) + lean * y; vs += [tuple(c - d * w * f), tuple(c + o * t), tuple(c + d * w * f), tuple(c - o * t)]
            fs += [(k + 4 * r + j, k + 4 * r + (j + 1) % 4, k + 4 * r + 4 + (j + 1) % 4, k + 4 * r + 4 + j) for r in range(4) for j in range(4)]
    s.soft.append(mesh(vs, fs, CREAM, sharp=60, fix=True))
def truss(s, x0, x1, y, z, rise=2.2, mat=IRON):
    """What is left of a roof: rafters, a tie, struts. The panes went long ago."""
    m = (x0 + x1) / 2; s.add([bar(p, r, w, h, mat, grid=2.2) for p, r, w, h in (((x0, y, z), (m, y + rise, z), .12, .22), ((x1, y, z), (m, y + rise, z), .12, .22), ((x0, y + .1, z), (x1, y + .1, z), .07, .10), ((m, y + .1, z), (m, y + rise, z), .06, .08))], [bar(((x0 + m) / 2 if g < 0 else (x1 + m) / 2, y + rise / 2, z), (m + g * (x1 - x0) * .06, y + .1, z), .05, .07, mat) for g in (-1, 1)]); icicles(s, (x0, y + .05, z), (x1, y + .05, z), round((x1 - x0) * 2.2), (.1, .55))
def railing(s, a, b, h=1.0, mat=BRASS):
    """A handrail between two points of a slope."""
    a, b = V3(*a), V3(*b); n = max(1, round((b - a).length / 1.8)); U = V3(0, h, 0); s.add(ck.tube(pl(tuple(a + U), tuple(b + U)), .028, mat, 6), [ck.tube([tuple(a.lerp(b, i / n)), tuple(a.lerp(b, i / n) + U)], .02, IRON, 5) for i in range(n + 1)])
def bars9(s, c):
    """Railings along either axis: people stop at them, bullets do not."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; a, b = (x0, x1) if X else (z0, z1); m = (z0 + z1) / 2 if X else (x0 + x1) / 2; B = lambda u0, u1, v0, v1, w, mt, g=0: rbox(*((u0, u1, v0, v1, m - w, m + w) if X else (m - w, m + w, v0, v1, u0, u1)), mt, 0, grid=g); n = round((b - a) / .26); s.soft.append(okit.slim([((u - .012, u + .012, m - .012, m + .012) if X else (m - .012, m + .012, u - .012, u + .012)) for u in (a + (b - a) * (i + .5) / n for i in range(n))], y0, y1 - .02, IRON)); s.soft += [B(a, b, y - .025, y + .025, .02, IRON, 1.8) for y in (y0 + .12, y1 - .22)]
    for i in range(round((b - a) / 5.2) + 1): u = min(max(a + 5.2 * i, a + .06), b - .06); s.soft.append(B(u - .05, u + .05, y0, y1, .05, BLACK, 1.4))
    icicles(s, (a, y1 - .245, m) if X else (m, y1 - .245, a), (b, y1 - .245, m) if X else (m, y1 - .245, b), round((b - a) * 2.6), (.05, .3))

# ── doors
def colddoor(s, c, title='doors'):
    """A foot of cork in a galvanised skin, strap hinges and a brass latch as long as an arm. It goes up. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); W, H, D = x1 - x0, y1 - y0, z1 - z0; keep = s.big, s.little; s.big, s.little = [], []; s.add(variant(rbox(-W / 2 + .03, W / 2 - .03, -H / 2 + .02, H / 2 - .02, -D / 2 + .035, D / 2 - .035, CORK, .02, grid=.9), 1))
    for g in (-1, 1):
        Z = lambda a, b: sorted((g * (D / 2 - a), g * (D / 2 - b))); s.add(rbox(-W / 2 + .30, W / 2 - .30, -H / 2 + .32, H / 2 - .30, *Z(.05, .012), WHITE, .02, grid=.9), [rbox(u, v, -H / 2 + .02, H / 2 - .02, *Z(.05, .0), LEAD, .012, grid=1) for u, v in ((-W / 2 + .02, -W / 2 + .30), (W / 2 - .30, W / 2 - .02))], [rbox(-W / 2 + .30, W / 2 - .30, u, v, *Z(.05, .0), LEAD, .012, grid=1) for u, v in ((-H / 2 + .02, -H / 2 + .32), (H / 2 - .30, H / 2 - .02))])
        s.add([rbox(-W / 2 + .06, W * .22, y - .06, y + .06, *Z(.0, -.03), IRON, .012, grid=1) for y in (-H * .28, H * .28)], rbox(W * .30, W * .46, -.10, .10, *Z(.0, -.035), IRON, .015)); s.small(hp.tube([(W * .38, 0, g * (D / 2 + .03)), (W * .38, .02, g * (D / 2 + .10)), (W * .14, .05, g * (D / 2 + .11))], .026, BRASS, 7, fillet=.04), hp.sphere(.045, at=(W * .13, .05, g * (D / 2 + .11)), mat=BRASS, seg=8, rings=6), [hp.sphere(.022, at=(x, y, g * (D / 2 + .03)), mat=IRON, seg=6, rings=4) for x in np.linspace(-W / 2 + .3, W * .15, 5) for y in (-H * .28, H * .28)])
        s.small(sign(title, (-W * .06, H * .11, g * (D / 2 - .012)), (0, 0, g), height=.42, offset=.006), sign('frozen', (W * .10, -H * .14, g * (D / 2 - .012)), (0, 0, g), up=(.08, 1, 0), height=.34, offset=.007)); s.add([rbox(-W / 2 + .3 * i + .1, -W / 2 + .3 * i + .25, -H / 2 + .02, -H / 2 + .10, *Z(-.004, .01), AMBER, 0) for i in range(14)])
    q = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', hp.move(q, at=tuple(c['c'])), tuple(c['c']))
def storeframe(s, x, z, n, w=2.2, h=3.2, y=WD, d=.10, title=None, H=.42):
    """The timber jamb a cold door shuts against, a rubber lip in it, frost where the cold gets out."""
    P = Side('z', z, n); s.add([P.box(*sorted((x + g * w, x + g * (w + .30))), -.01, d, y, y + h + .30, TIMBER, .012, .9) for g in (-1, 1)], P.box(x - w, x + w, -.01, d, y + h, y + h + .30, TIMBER, .012, .9), [P.box(*sorted((x + g * (w + .001), x + g * (w + .05))), d - .002, d + .012, y + .1, y + h, BLACK, 0) for g in (-1, 1)]); icicles(s, P(x - w - .3, d * .6, y + h), P(x + w + .3, d * .6, y + h), 30, (.05, .30)); s.add(frosttube([P(x - w, d + .01, y + h + .02), P(x + w, d + .01, y + h + .02)], .035, .9, 6, 3)); title and board(s, title, P(x, d, y + h + .72), P.N, H)

# ── racks, cans, walls
def can(at, h=1.15, w=.62, d=.30):
    """An ice can: galvanised, narrower at the foot, two ears."""
    x, y, z = at; return [hp.box((w * .86, h, d * .80), at=(x, y + h / 2, z), mat=LEAD, bevel=.012, seg=1, taper=(1.16, 1.25)), rbox(x - w * .52, x + w * .52, y + h - .06, y + h, z - d * .54, z + d * .54, IRON, .008)] + [hp.torus(.05, .010, at=(x + g * w * .3, y + h + .04, z), axis='z', mat=IRON, seg=8, sides=4) for g in (-1, 1)]
def pilasters(s, P, a, b, y0, y1, step=5.4, w=.62, d=.13, skip=(), foot=1.15, v=1, cap=True, clear=()):
    """Piers, a tarred foot, two proud courses and a stone coping: a whitewashed wall is not a sheet of paper. clear: where no pier may stand, for there are letters."""
    L = b - a; k = max(1, round(L / step)); free = lambda u0, u1: not any(p < u1 and q > u0 for p, q in skip); g = max(s.wg, 1.2)
    for i in range(k + 1):
        u = a + L * i / k; u0, u1 = max(a, u - w / 2), min(b, u + w / 2)
        if free(u0 - .1, u1 + .1) and not any(p < u1 and r > u0 for p, r in clear): s.add(variant(P.box(u0, u1, -.01, d, y0, y1 - .34, BRICK, 0, g), v), P.box(u0 - .03, u1 + .03, -.01, d + .04, y0, y0 + .30, STONE, .012), P.box(u0 - .05, u1 + .05, -.01, d + .05, y1 - .42, y1 - .30, STONE, 0))
    cuts = sorted([a, b, *[min(b, max(a, v)) for p in skip for v in p]])
    for u0, u1 in zip(cuts, cuts[1:]):
        if u1 - u0 > .2 and free(u0 + .05, u1 - .05): foot and s.add(P.box(u0, u1, 0, .03, y0, y0 + foot, TAR, 0, 1.3), P.box(u0, u1, 0, .045, y0 + foot, y0 + foot + .05, WHITE, 0, 1.6)); s.add(variant(P.box(u0, u1, 0, .06, y1 - .30, y1 - .07, BRICK, 0, 1.6), v))
    cap and s.add(second(P.box(a, b, -.3, .12, y1 - .07, y1 + .06, STONE, 0, 1.6)))
def archwin(s, P, a, y, w=1.5, h=2.4, lit=False, bars=3, sill=True):
    """A round-headed iron window in a brick reveal."""
    r = w / 2; n = 10; arc = [(a + math.cos(t) * r, y + h - r + math.sin(t) * r) for t in np.linspace(0, math.pi, n + 1)]; C = (a, y + h - r); q = [([P(a - r, .012, y), P(a + r, .012, y), P(a + r, .012, C[1]), P(a - r, .012, C[1])], P.N)] + [([P(C[0], .012, C[1]), P(u[0], .012, u[1]), P(v[0], .012, v[1])], P.N) for u, v in zip(arc, arc[1:])]; s.add(second(sheet(q, LENS if lit else VOID, 'pane')))
    ring = lambda r0, r1, d0, d1, mat: [([P(C[0] + math.cos(t) * r0, d1, C[1] + math.sin(t) * r0), P(C[0] + math.cos(t) * r1, d1, C[1] + math.sin(t) * r1), P(C[0] + math.cos(e) * r1, d1, C[1] + math.sin(e) * r1), P(C[0] + math.cos(e) * r0, d1, C[1] + math.sin(e) * r0)], P.N) for t, e in zip(np.linspace(0, math.pi, n + 1), np.linspace(0, math.pi, n + 1)[1:])]
    s.add(sheet(ring(r - .07, r, 0, .05, IRON), IRON, 'ring'), variant(sheet(ring(r, r + .24, 0, .02, BRICK), BRICK, 'ring'), 0), [P.box(a - r, a - r + .07, 0, .05, y, C[1], IRON), P.box(a + r - .07, a + r, 0, .05, y, C[1], IRON)], [P.box(a - r + w * i / bars - .02, a - r + w * i / bars + .02, .0, .045, y, C[1] + math.sqrt(max(0, r * r - (w * i / bars - r) ** 2)) - .02, IRON) for i in range(1, bars)], [P.box(a - r, a + r, 0, .04, v - .02, v + .02, IRON) for v in np.arange(y + .02, C[1] + .1, .6)]); sill and s.add(second(P.box(a - r - .14, a + r + .14, -.02, .14, y - .16, y, STONE, .012))); sill and icicles(s, P(a - r - .1, .12, y - .16), P(a + r + .1, .12, y - .16), 8, (.05, .35))
def letters(s, name, P, a, y, height, d=.012): s.add(sign(name, P(a, d, y), P.N, height=height, offset=.006))
def stick(s, name, P, a, y, height, d=.006, tilt=0): s.small(sign(name, P(a, d, y), P.N, up=(tilt if P.axis == 'z' else 0, 1, tilt if P.axis == 'x' else 0), height=height, offset=.005))

class WSet(ck.CSet):
    wg = 1.3
    def __init__(s, sec=None): super().__init__(sec); s.drips = []; s.frost = []
    def tide(s, p, n): return np.zeros(len(p), np.float32)
    def baked(s):
        meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']; edge = {}
        for o in meshes: b = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['masks'].data.foreach_get('color', b); edge[o] = b[1::4].copy()
        super().baked()
        for o in meshes:
            me = o.data; k = len(me.loops); ca = me.color_attributes['masks']; b = np.empty(k * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); b[:, 1] = edge[o]; a = me.attributes.get('t_v')
            if a: v = np.zeros(k, np.float32); a.data.foreach_get('value', v); me.attributes.remove(me.attributes['t_v']); b[v > 0, 3] = v[v > 0]
            me.color_attributes['masks'].data.foreach_set('color', b.ravel()); me.color_attributes.active_color = me.color_attributes['masks']
        for a, b in (('M_cut_iron', 'M_works_iron'), (GLAZE, 'M_works_glaze'), (SEAICE, 'M_works_sea'), (GLASS, 'M_works_glass')):
            m = bpy.data.materials.get(a)
            if m: m.name = b
        for i, (at, n) in enumerate(s.drips):
            if n >= 8: s.tag(f'DRIP_{i}', at)   # where icicles hang that may come down: worksart.js
