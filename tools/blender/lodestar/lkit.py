"""The Lodestar's kit: plate, teak and ironwork straight from the colliders of `cars12`, and what a salvage ship has on it: frames, knees, bulwarks, ladders, gates, winches, bitts, wire in coils, chain, deck boxes, derricks, cowls, portholes, sodium lamps, and everything she has brought up.

It is the kit of the electric works (station/stkit.py, and under it wkit.py and ckit.py) with other stuff under the same names: plating on one grid (Hall), sticks, tubes and the bake come from there.
LSet.baked() writes the masks of src/convoy/lodestarmat.js: r sky that gets there, b working lamps (both square roots of a share), g worn edges, a the variant: coat(o, 'oxide') for plate (COATS below), variant(o, v) for teak, chain, brass, rubber and lenses, or the paint of M_lodestar_steelwork (PAINTS of ckit.py).
Everything stays inside its collider, or is thinner than a hand, or higher than a head, or outside of where anybody can stand. In soft_<n>, where no bullet stops: bars, wires, lashings, hanging chain.
Not made here: coils, plating and both kinds of plates (src/convoy/magnet), scrap and heaps (scrap/scrap.py), the Lift and its travelling beam (src/lift). What lies behind plating stays flat: flat_(P, a, b, y0, y1) says so.
Nodes: static_<n>, static_1<n> what is seen from outside and from the other sections (hull, island, derricks, towers), static_2<n> what stands on top of the tank, static_4<n> the buoy, soft_<n>, NS_detail_<n>, DYN_gate, NEEDLE.
KIT_OUT=<folder> redirects the export. --fast: a coarse bake, --nobake: none.
"""
import os, sys, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../station'))
import stkit as sk; wk, ck = sk.wk, sk.ck
ck.SIGNS = json.load(open(f'{HERE}/lodestar_signs.json')); ck.CAR.update({c['id']: c for c in ck.LAYOUT['cars12']})
PLATE, TEAK, CHAIN, BRASSY, RUBBER, LENS, DECAL = 'M_lodestar_steel', 'M_lodestar_teak', 'M_lodestar_chain', 'M_lodestar_brass', 'M_lodestar_rubber', 'M_lodestar_lens', 'M_decal_l'
ck.ASHLAR = ck.FLAG = ck.LIME = ck.SLATES = ck.SALT = ck.MUD = PLATE; ck.OAK, ck.LENS, ck.DECAL, ck.SACK = TEAK, LENS, DECAL, 'M_c_sack'
for m in (wk, sk):
    for n, v in dict(BRICK=PLATE, STONE=PLATE, FLAG='M_none', TIMBER=TEAK, OAK=TEAK, ASHLAR=PLATE, LIME=PLATE, HOAR=PLATE, SLATE=PLATE, CLAY=PLATE, BOARD=TEAK, LENS=LENS, DECAL=DECAL).items(): setattr(m, n, v)
ck.MASS = {'quay', 'wall', 'landing', 'bulwark', 'coaming', 'hatch', 'well', 'roof', 'stage', 'dais', 'girder', 'pillar'}; ck.SHADOW = {'cabin'}
ck.ALBEDO.update({PLATE: .24, TEAK: .16, CHAIN: .12, BRASSY: .4, RUBBER: .06})
from stkit import *
PLATE, TEAK, CHAIN, BRASSY, RUBBER, LENS, DECAL = 'M_lodestar_steel', 'M_lodestar_teak', 'M_lodestar_chain', 'M_lodestar_brass', 'M_lodestar_rubber', 'M_lodestar_lens', 'M_decal_l'; bmesh = wk.bmesh
COATS = ('oxide', 'cream', 'deck', 'hold', 'black', 'grey', 'teal', 'white', 'green', 'lead', 'bare', 'bottom', 'weed', 'cap', 'ship', 'creamflat'); CV = {n: (i + .5) / 16 for i, n in enumerate(COATS)}
LD, SEA = ck.LAYOUT['lodestarY'], ck.LAYOUT['lodestar']['sea']; S = LD; HOLD = round(LD - 7, 3); TOP = round(HOLD + 22, 3); wk.WD = HOLD + 1; pi, tau, cos, sin = math.pi, math.tau, math.cos, math.sin

# ── stuff
def coat(o, c='oxide'): return variant(o, CV[c])
def sb(x0, x1, y0, y1, z0, z1, c='oxide', bevel=0, grid=0): return coat(rbox(x0, x1, y0, y1, z0, z1, PLATE, bevel, grid=grid), c)
def pb(P, a0, a1, d0, d1, y0, y1, c='oxide', bevel=0, grid=0): return coat(P.box(a0, a1, d0, d1, y0, y1, PLATE, bevel, grid), c)
def iron(a, b, w=.08, h=None, mat=IRON): return sticks([(a, b, (w, h or w))], mat)
def path(P, w, h=None, mat=IRON): return sticks([(a, b, (w, h or w)) for a, b in zip(P, P[1:])], mat)
def brass(o, bright=False): hp.setmat(hp.flat([o]), BRASSY); return variant(o, 1 if bright else .5)
def board_(x0, x1, y0, y1, z0, z1, bevel=.006, along=None):
    """One board of teak: the grain along its length, and no seam of the laid deck across it."""
    o = rbox(x0, x1, y0, y1, z0, z1, TEAK, bevel); D = (x1 - x0, y1 - y0, z1 - z0); k = 'xyz'.index(along) if along else max(range(3), key=lambda i: D[i]); R_ = random.Random(f'{x0:.2f}{y0:.2f}{z0:.2f}'); n, off = R_.randrange(16), R_.random() * 3; lo = (x0, y0, z0)
    def f(p, nn):
        a = [i for i in range(3) if i != k]; m = max(a, key=lambda i: D[i]) if abs(nn[max(a, key=lambda i: D[i])]) < .7 else min(a, key=lambda i: D[i]); t = (p[m] - lo[m]) / max(D[m], 1e-3); return (n + .16 + .68 * t) * .13, p[k] + off
    okit.setuv(o, f); return variant(o, .5)
def boards_row(s, x0, x1, y0, y1, z0, z1, axis='x', w=.24, seed=1, small=False):
    """Boards side by side: they lie along `axis` and follow each other across it."""
    q = random.Random(seed); a, b = (z0, z1) if axis == 'x' else (x0, x1); n = max(1, round((b - a) / w)); d = (b - a) / n; o = [board_(*((x0 + q.uniform(0, .012), x1 - q.uniform(0, .012), y0, y1 - q.uniform(0, .006), a + d * i + .006, a + d * (i + 1) - .006) if axis == 'x' else (a + d * i + .006, a + d * (i + 1) - .006, y0, y1 - q.uniform(0, .006), z0 + q.uniform(0, .012), z1 - q.uniform(0, .012))), bevel=.005, along=axis) for i in range(n)]; (s.small if small else s.add)(o); return o
def rope(pts, r=.03, v=6, wire=True, n=None):
    """Wire (or manila) along a line of points; its lay is in the texture coordinates."""
    P = [V3(*p) for p in pts]; vs, uv, L = [], [], 0; prev = None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = (prev - t * prev.dot(t)) if prev is not None else t.orthogonal(); u = u.normalized() if u.length > 1e-4 else t.orthogonal().normalized(); prev = u; w = t.cross(u); L += (p - P[i - 1]).length if i else 0
        for j in range(v + 1): a = tau * j / v; vs.append(tuple(p + (u * cos(a) + w * sin(a)) * r)); uv.append((r * a, L))
    k = v + 1; fs = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(len(P) - 1) for j in range(v)]; o = ck.skit.uvmesh(vs, fs, uv, CHAIN, 60); o.name = 'wire'; return variant(o, .5 if wire else .1)
def ring(R, r, at, axis='y', n=26, v=6, wire=True, a0=0):
    x, y, z = at; f = {'y': lambda c, s_: (x + c, y, z + s_), 'x': lambda c, s_: (x, y + c, z + s_), 'z': lambda c, s_: (x + c, y + s_, z)}[axis]; return rope([f(R * cos(a0 + tau * i / n), R * sin(a0 + tau * i / n)) for i in range(n + 1)], r, v, wire)
def coil_(s, x, z, y, r=.42, n=4, t=.035, wire=True): s.small([ring(r - .02 * (i % 2) - (.07 if i > 2 else 0), t, (x, y + t + 1.75 * t * i, z), 'y', 18, 5, wire, i) for i in range(n)])
def links(a, b, size=.16, t=.028, sag=0, seg=9, sides=4):
    """A chain of real links from point to point."""
    a, b = V3(*a), V3(*b); L = (b - a).length; n = max(1, round(L / (size * 1.38))); out = []; f = lambda k: a.lerp(b, k) - V3(0, 4 * sag * k * (1 - k), 0); vs, fs = [], []
    for i in range(n):
        p, q = f(i / n), f((i + 1) / n); d = (q - p).normalized(); u = d.cross(V3(0, 1, 0)); u = u.normalized() if u.length > .05 else V3(1, 0, 0); w = u.cross(d); u, w = (u, w) if i % 2 else (w, u); c = (p + q) / 2; k = len(vs)
        for e in range(seg):
            A = tau * e / seg; m = d * cos(A) * size * .92 + u * sin(A) * size * .52; o_ = (d * cos(A) + u * sin(A)).normalized()
            for g in range(sides): B = tau * g / sides; vs.append(tuple(c + m + (o_ * cos(B) + w * sin(B)) * t))
        fs += [(k + e * sides + g, k + ((e + 1) % seg) * sides + g, k + ((e + 1) % seg) * sides + (g + 1) % sides, k + e * sides + (g + 1) % sides) for e in range(seg) for g in range(sides)]
    o = mesh(vs, fs, CHAIN, sharp=80, fix=True); o.name = 'chain'; return variant(o, 1)
def cyl_(x, z, y0, y1, r, c='oxide', v=20, prof=None): return coat(hp.lathe(prof or [(0, 0), (r - .03, 0), (r, .03), *[(r, (y1 - y0) * t) for t in np.linspace(.2, .8, max(2, round((y1 - y0) / 1.2)))], (r, y1 - y0 - .03), (r - .03, y1 - y0), (0, y1 - y0)], at=(x, y0, z), mat=PLATE, verts=v), c)
def grid_(f, nu, nv, c='oxide', uv=None, flip=False, sharp=40): return coat(ck.grid(f, nu, nv, PLATE, uv, sharp=sharp, flip=flip), c)
def dec(s, name, P, a, y, height, d=.012):
    if name == 'boots': w = ck.swidth(name, height); s.add(pb(P, a - w / 2 - .06, a + w / 2 + .06, 0, d - .002, y - height / 2 - .03, y + height / 2 + .03, 'black'))   # legible on cream as well
    s.add(sign(name, P(a, d, y), P.N, height=height, offset=.006))
def onfloor(s, name, x, z, y, height, up=(0, 0, -1)): s.add(sign(name, (x, y + .006, z), (0, 1, 0), up, height=height, offset=.006))
def notice(s, name, P, a, y, h=.42, d=.02): board(s, name, P(a, max(d, .10), y), P.N, h, .03)   # clear of the frames

# ── on her walls
def frame_(P, up, u, v0, v1, d, w, fl, c, step=2.2):
    """A rolled bar on a wall, only the faces one can see: a web, a flange, the edges of that. up: it stands at u from v0 to v1, else it lies at the height u from v0 to v1 along the wall."""
    n = max(1, round((v1 - v0) / step)); V = [v0 + (v1 - v0) * i / n for i in range(n + 1)]; p = (lambda a, o, v: P(u + a, o, v)) if up else (lambda a, o, v: P(v, o, u + a)); z = V3(*P(0, 0, 0)); N_ = lambda a, o: tuple(V3(*p(a, o, 0)) - V3(*p(0, 0, 0))); q = []
    for a0, b in zip(V, V[1:]): q += [([p(g * w / 2, 0, a0), p(g * w / 2, d, a0), p(g * w / 2, d, b), p(g * w / 2, 0, b)], N_(g, 0)) for g in (-1, 1)] + [([p(-fl / 2, d, a0), p(fl / 2, d, a0), p(fl / 2, d, b), p(-fl / 2, d, b)], N_(0, 1))] + [([p(g * fl / 2, d - .014, a0), p(g * fl / 2, d, a0), p(g * fl / 2, d, b), p(g * fl / 2, d - .014, b)], N_(g, 0)) for g in (-1, 1)]
    q += [([p(-fl / 2, d - .014, e), p(fl / 2, d - .014, e), p(fl / 2, d, e), p(-fl / 2, d, e)], tuple(V3(*p(0, 0, g)) - V3(*p(0, 0, 0)))) for e, g in ((v0, -1), (v1, 1))]; o = sheet(q, PLATE, 'frame', sharp=30); return coat(o, c)
def stiff(s, P, a, b, y0, y1, step=1.5, d=.09, w=.05, c='oxide', skip=(), flange=.12, run=(), foot=True):
    """Frames on a bulkhead, a stringer at every height of `run`. skip: (a, b) or (a, b, y0, y1), where a door is or plating lies."""
    K = [(*k, -99, 99) if len(k) == 2 else k for k in skip]; free = lambda u0, u1, v0, v1: [(p, q, e, f) for p, q, e, f in K if p < u1 and q > u0 and e < v1 and f > v0]; n = max(1, round((b - a) / step))
    for i in range(n + 1):
        u = a + (b - a) * i / n; u = min(b - flange / 2, max(a + flange / 2, u)); cuts = [(y0, y1)]
        for p, q, e, f in free(u - flange, u + flange, y0, y1): cuts = [z for l, h in cuts for z in ((l, min(h, e)), (max(l, f), h)) if z[1] - z[0] > .25]
        for l, h in cuts: s.add(frame_(P, True, u, l, h, d, w, flange, c)); foot and h - l > 1 and s.small(coat(mesh([P(u - w / 2 - .003, d, l), P(u + w / 2 + .003, d, l), P(u + w / 2 + .003, d + .07, l), P(u - w / 2 - .003, d + .07, l), P(u - w / 2, d, l + .22), P(u + w / 2, d, l + .22)], [(2, 5, 4, 3), (0, 3, 4), (1, 5, 2)], PLATE, fix=True), c))
    for y in run:
        cuts = [(a, b)]
        for p, q, e, f in free(a, b, y - .08, y + .08): cuts = [z for l, h in cuts for z in ((l, min(h, p)), (max(l, q), h)) if z[1] - z[0] > .25]
        for l, h in cuts: s.add(frame_(P, False, y, l, h, d * .8, .04, .13, c))
def port(s, P, a, y, r=.19, lit=False, small=False):
    """A porthole: a brass ring, six dogs, dark glass."""
    o = [brass(hp.lathe([(r + .055, 0), (r + .055, .115), (r + .03, .135), (r, .137), (r, .10)], at=P(a, 0, y), axis=P.axis, rot=(0, 0, 0) if P.n > 0 else (0, 180, 0), mat=BRASSY, verts=16)), variant(hp.lathe([(0, .104), (r, .102)], at=P(a, 0, y), axis=P.axis, rot=(0, 0, 0) if P.n > 0 else (0, 180, 0), mat=LENS, verts=12), .5 if lit else .75)]; (s.small if small else s.add)(o)
def window(s, P, a, y, w=.9, h=1.0, lit=False, c='creamflat'): s.add(pb(P, a - w / 2 - .06, a + w / 2 + .06, 0, .035, y - .06, y + h + .06, c, .01), variant(P.box(a - w / 2, a + w / 2, .02, .042, y, y + h, LENS), .5 if lit else .75), pb(P, a - w / 2 - .1, a + w / 2 + .1, 0, .12, y + h + .06, y + h + .09, c))
def pipes(s, P, a, b, ys, r=.035, d=.12, mats=(LEAD, RED, IRON), step=2.4):
    for i, y in enumerate(ys): s.add(ck.tube(pl(P(a, d, y), P(b, d, y), 2.2), r, mats[i % len(mats)], 6))
    n = max(1, round((b - a) / step)); s.small([P.box(a + (b - a) * (i + .5) / n - .025, a + (b - a) * (i + .5) / n + .025, 0, d + r + .012, min(ys) - r - .03, max(ys) + r + .03, IRON) for i in range(n)])
def drop(s, P, a, y0, y1, r=.05, d=.10, mat=LEAD, flange=True):
    s.add(ck.tube(pl(P(a, d, y0), P(a, d, y1), 2.0), r, mat, 7)); flange and s.small([hp.cyl(r * 1.8, .03, at=P(a, d, y), mat=mat, verts=9, bevel=0) for y in np.arange(y0 + .5, y1, 1.9)], [P.box(a - .02, a + .02, 0, d, y, y + .04, IRON) for y in np.arange(y0 + 1.2, y1, 1.9)])
def door_(s, P, a, y, w=.8, h=1.85, c='cream', wheel=True):
    """A watertight door that nobody has opened since the charter: rounded, dogged, a brass wheel. Only a hand thick."""
    n = 5; R = .16; out = [(cos(t) * R + sx * (w / 2 - R), sin(t) * R + (h - R if sy > 0 else R)) for sx, sy, t0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)) for t in np.linspace(t0, t0 + pi / 2, n)]; k = len(out)
    fl = (P.n > 0) == (P.axis == 'z'); O = lambda L: [f if fl else f[::-1] for f in L]; vs = [P(a + x, .055, y + v) for x, v in out] + [P(a + x * 1.0, 0, y + v) for x, v in out]; s.add(coat(mesh(vs, O([tuple(range(k))] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)]), PLATE, fix=True), c)); q = [(x * 1.13, (v - h / 2) * 1.07 + h / 2) for x, v in out]
    s.add(coat(mesh([P(a + x, .03, y + v) for x, v in out] + [P(a + x, .03, y + v) for x, v in q] + [P(a + x, 0, y + v) for x, v in q], O([(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)] + [(k + i, 2 * k + i, 2 * k + (i + 1) % k, k + (i + 1) % k) for i in range(k)]), PLATE, fix=True), 'cap')); s.small([P.box(a + sx * w * .36 - .10, a + sx * w * .36 + .10, .055, .085, y + v - .02, y + v + .02, IRON) for sx in (-1, 1) for v in (.35, h * .5, h - .35)]); wheel and s.add(brass(hp.torus(.13, .016, at=P(a, .13, y + h * .52), axis=P.axis, mat=BRASSY, seg=16, sides=5)), brass(hp.cyl(.02, .12, at=P(a, .09, y + h * .52), axis=P.axis, mat=BRASSY, verts=7, bevel=0)), brass(sticks([(P(a - .12, .13, y + h * .52), P(a + .12, .13, y + h * .52), .016), (P(a, .13, y + h * .52 - .12), P(a, .13, y + h * .52 + .12), .016)], BRASSY)))
def bulwark(s, c, n, axis, post=1.6, col='oxide', ports=True):
    """The inside of a bulwark: a rail of teak on its top, knees, freeing ports with the sea behind them. n: which way the inside looks."""
    x0, x1, y0, y1, z0, z1 = ext(c); at = (x1 if n > 0 else x0) if axis == 'x' else (z1 if n > 0 else z0); P = Side(axis, at, n); a, b = (z0, z1) if axis == 'x' else (x0, x1); k = max(1, round((b - a) / post)); s.add(pb(P, a, b, -.36, .06, y1 - .02, y1 + .045, 'cap', .015, 1.5))
    for i in range(k + 1): u = min(b - .03, max(a + .03, a + (b - a) * i / k)); s.add(coat(mesh([P(u + e, d, v) for e in (-.014, .014) for d, v in ((0, y0), (.15, y0), (.13, y0 + .18), (.05, y1 - .02), (0, y1 - .02))], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8)], PLATE, fix=True), col))
    for i in range(k):
        if ports and i % 3 == 1: u = a + (b - a) * (i + .5) / k; s.small(P.box(u - .42, u + .42, 0, .006, y0 + .06, y0 + .34, VOID), [P.box(u - .42, u + .42, .0, .022, y0 + v, y0 + v + .02, IRON) for v in (.13, .22)])
def seam(s, c0, n): pass
def edge(s, ax, at, n, a, b, y, w=.10, h=.02, c='creamflat', step=1.4): u, v = sorted((at, at - n * w)); s.add(sb(*((u, v, y - .02, y + h, a, b) if ax == 'x' else (a, b, y - .02, y + h, u, v)), c, 0, step))
def hazard(s, P, a, b, y, h=.20, d=.012):
    """Cream and black, the length of an edge."""
    w = ck.swidth('hazard', h); n = max(1, round((b - a) / w)); L = (b - a) / n; r = min(1, L / w)
    for i in range(n): s.add(hp.setmat(_hz(P(a + L * (i + .5), d, y), P.N, h, L, r), DECAL))
def _hz(at, N, h, w, r, up=(0, 1, 0)):
    keep, hp.DECALS = hp.DECALS, ck.SIGNS
    try: return hp.decal('hazard', at, N, up, height=h, width=w, uspan=(0, r))
    finally: hp.DECALS = keep
def hzfloor(s, x0, x1, z0, z1, y):
    X = x1 - x0 > z1 - z0; h = (z1 - z0) if X else (x1 - x0); a, b = (x0, x1) if X else (z0, z1); w = ck.swidth('hazard', h); n = max(1, round((b - a) / w)); L = (b - a) / n
    for i in range(n): u = a + L * (i + .5); s.add(hp.setmat(_hz((u, y + .008, (z0 + z1) / 2) if X else ((x0 + x1) / 2, y + .008, u), (0, 1, 0), h, L, min(1, L / w), (0, 0, -1) if X else (1, 0, 0)), DECAL))
def landzone(s, c):
    """Where a coil drops what it holds: a painted box and the words. c: a coil of the layout."""
    x, y, z = c['foot']; w, d = 1.75, 1.35; [hzfloor(s, *r, y) for r in ((x - w, x + w, z - d - .1, z - d + .1), (x - w, x + w, z + d - .1, z + d + .1), (x - w - .1, x - w + .1, z - d, z + d), (x + w - .1, x + w + .1, z - d, z + d))]; onfloor(s, 'keep', x, z, y, .62)

# ── ways
def ladder(s, c, step=.3):
    """Rungs between two flats, bent over the top."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; m = (z0 + z1) / 2 if X else (x0 + x1) / 2; a, b = (x0 + .12, x1 - .12) if X else (z0 + .12, z1 - .12); p = lambda u, y: (u, y, m) if X else (m, y, u); s.add([sticks([(p(u, y0), p(u, y1 + .02), (.014, .07) if X else (.07, .014))], WHITE) for u in (a, b)], sticks([(p(a, y), p(b, y), .026) for y in np.arange(y0 + .28, y1, step)], WHITE)); s.small([rbox(*((u - .03, u + .03, y, y + .05, z0, z1) if X else (x0, x1, y, y + .05, u - .03, u + .03)), IRON, 0) for u in (a, b) for y in np.arange(y0 + .9, y1, 2.2)])
def steps(s, c, rail=(1, 1), col='deck', railmat=WHITE):
    """Plate treads between two stringers, open underneath, nosings one can see."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .20); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; s.add(sb(x0 + .05, x1 - .05, y - .035, y, *sorted((z - g * .02, z + dz)), col, 0, 1.2)); s.small(rbox(x0 + .05, x1 - .05, y - .036, y + .004, *sorted((z - g * .026, z + g * .035)), CREAM, 0))
    for x, e in ((x0 + .025, -1), (x1 - .025, 1)): s.add(coat(bar((x, ya - .06, za), (x, yb - .06, zb), .05, .28, PLATE, grid=1.6), 'oxide'))
    for x, k in ((x0 + .025, rail[0]), (x1 - .025, rail[1])):
        if k: U = V3(0, 1.0, 0); a, b = V3(x, ya, za), V3(x, yb, zb); m = max(2, round((b - a).length / 1.7)); s.add(ck.tube([tuple(a), *pl(tuple(a + U), tuple(b + U)), tuple(b)], .024, railmat, 6), ck.tube([tuple(a + U * .5), tuple(b + U * .5)], .014, railmat, 4), [ck.tube([tuple(a.lerp(b, i / m)), tuple(a.lerp(b, i / m) + U)], .018, railmat, 5) for i in range(1, m)])
def rail(s, c, mat=WHITE, plate=True):
    """Stanchions, a hand rail, two wires, a kick plate."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; a, b = (x0, x1) if X else (z0, z1); m = (z0 + z1) / 2 if X else (x0 + x1) / 2; p = (lambda t, y: (t, y, m)) if X else (lambda t, y: (m, y, t)); n = max(1, round((b - a) / 1.6)); s.add(ck.tube(pl(p(a + .03, y1 - .025), p(b - .03, y1 - .025), 1.4), .026, mat, 6), [ck.tube([p(a + .03, y0 + h), p(b - .03, y0 + h)], .010, IRON, 4) for h in (.40, .70)]); plate and s.add(sb(*((a, b, y0, y0 + .12, m - .006, m + .006) if X else (m - .006, m + .006, y0, y0 + .12, a, b)), 'creamflat', 0, 1.6))
    for i in range(n + 1): t = a + .04 + (b - a - .08) * i / n; s.add(ck.tube([p(t, y0), p(t, y1 - .02)], .019, mat, 5)); s.small(hp.sphere(.034, at=p(t, y1 - .025), mat=mat, seg=7, rings=5), hp.cyl(.05, .02, at=p(t, y0 + .01), mat=IRON, verts=7, bevel=0))
def gateway(s, x, z, n, w=2.2, h=3.2, y=S, title=None, H=.5, col='cap'):
    """The frame a gate runs in: an angle all round, its foot and head striped, a track over it."""
    P = Side('z', z, n); s.add([pb(P, *sorted((x + g * w, x + g * (w + .16))), 0, .10, y, y + h + .16, col, .012, 1) for g in (-1, 1)], pb(P, x - w - .16, x + w + .16, 0, .10, y + h, y + h + .16, col, .012, 1), pb(P, x - w - .5, x + w + .5, 0, .16, y + h + .20, y + h + .30, 'black', 0, 1.2)); [hazard(s, Side('z', z + n * .10, n), *sorted((x + g * (w + .01), x + g * (w + .15))), y + .55 + .85 * i, .14) for g in (-1, 1) for i in range(3)] ; s.small([hp.sphere(.022, at=P(x + g * (w + .08), .10, y + .2 + .4 * i), mat=IRON, seg=6, rings=4) for g in (-1, 1) for i in range(8)]); title and notice(s, title, P, x, y + h + .72, H, .06)
def gate(s, c, title='name_big'):
    """A slab of plate in a frame of angles, dogged with four brass wheels that turn nothing any more. It goes up. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); W, H, D = x1 - x0, y1 - y0, z1 - z0; keep = s.big, s.little; s.big, s.little = [], []; s.add(sb(-W / 2 + .02, W / 2 - .02, -H / 2 + .02, H / 2 - .02, -D / 2 + .06, D / 2 - .06, 'oxide', 0, .9))
    for g in (-1, 1):
        P = Side('z', g * D / 2, g); s.add([pb(P, u, v, -.07, 0, -H / 2, H / 2, 'cap', .01, 1) for u, v in ((-W / 2, -W / 2 + .13), (W / 2 - .13, W / 2), (-.05, .05))], [pb(P, -W / 2 + .13, W / 2 - .13, -.07, 0, v - .06, v + .06, 'cap', .01, 1) for v in (-H / 2 + .06, -H * .18, H * .20, H / 2 - .06)]); hazard(s, Side('z', g * (D / 2 - .055), g), -W / 2 + .14, W / 2 - .14, -H / 2 + .26, .22)
        for u in (-W * .26, W * .26): s.add(brass(hp.torus(.16, .018, at=P(u, -.005, H * .01), axis='z', mat=BRASSY, seg=16, sides=5)), brass(sticks([(P(u - .15, -.01, H * .01), P(u + .15, -.01, H * .01), .018), (P(u, -.01, H * .01 - .15), P(u, -.01, H * .01 + .15), .018)], BRASSY)))
        s.add(sign(title, P(0, -.05, H * .335), P.N, height=.30, offset=.006))
    q = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', hp.move(q, at=tuple(c['c'])), tuple(c['c']))
def oldbars(s, c, title=None):
    """The gate nobody has the key of: round bars in a frame. No bullet stops on it."""
    x0, x1, y0, y1, z0, z1 = ext(c); m = (z0 + z1) / 2; n = round((x1 - x0) / .16); s.soft.append(sticks([((x0 + (x1 - x0) * (i + .5) / n, y0 + .06, m), (x0 + (x1 - x0) * (i + .5) / n, y1 - .06, m), .032) for i in range(n)], WHITE)); s.soft += [rbox(x0, x1, y - .035, y + .035, m - .03, m + .03, WHITE, 0, grid=1.5) for y in (y0 + .06, (y0 + y1) / 2, y1 - .04)] + [rbox(x - .05, x + .05, y0, y1, m - .05, m + .05, WHITE, 0, grid=1.5) for x in (x0 + .05, (x0 + x1) / 2, x1 - .05)]; s.soft.append(links(((x0 + x1) / 2 - .24, y0 + 1.36, m + .06), ((x0 + x1) / 2 + .24, y0 + 1.36, m + .06), .055, .011, .10)); s.soft.append(brass(rbox((x0 + x1) / 2 - .06, (x0 + x1) / 2 + .06, y0 + 1.12, y0 + 1.27, m + .04, m + .10, BRASSY, .012), True))
def stanchion(s, c):
    """What the two plates of a coil hang on. src/convoy/magnet/gear.js draws it, a hair fatter: this is only what stops a bullet."""
    x0, x1, y0, y1, z0, z1 = ext(c); s.add(sb(x0 + .01, x1 - .01, y0, y1 - .01, z0 + .01, z1 - .01, 'black', 0))

# ── things on deck
def drum(s, x, y, z, axis, L, r=.42, flange=.72, wraps=True, full=.62):
    """A drum full of wire, lying along an axis."""
    f = (lambda u: (x + u, y, z)) if axis == 'x' else (lambda u: (x, y, z + u)); C_ = lambda R, w, u, m, v=22: hp.cyl(R, w, at=f(u), axis=axis, mat=m, verts=v, bevel=0); s.add([coat(C_(flange, .05, u, PLATE), 'oxide') for u in (-L / 2, L / 2)], C_(.09, L + .5, 0, STEEL, 10)); n = max(3, round((L - .06) / .085)); k = 20; V, U, vs, uv = 7, 0, [], []
    pts = []
    for i in range(n): u = -L / 2 + .06 + (L - .12) * (i + .5) / n; s.add(rope([(lambda t: (f(u)[0] + (0 if axis == 'x' else r * cos(t)), y + r * sin(t), f(u)[2] + (r * cos(t) if axis == 'x' else 0)))(tau * j / k) for j in range(k + 1)], .046, 5))
    s.add(coat(C_(r - .01, L - .06, 0, PLATE, 16), 'black'))
def winch(s, c, flip=1):
    """A steam winch gone electric: bed, two cheeks, a drum of wire, gear on one side, warping heads, a motor and a brake."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; L, D = (x1 - x0, z1 - z0) if X else (z1 - z0, x1 - x0); H = y1 - y0; keep = s.big, s.little; s.big, s.little = [], []; r = H * .36; y = H - r * 1.24; s.add(sb(-L / 2, L / 2, 0, .14, -D / 2, D / 2, 'black', .012, 1.1), [sb(-L * .44, L * .44, .14, .26, z - .07, z + .07, 'green', 0, 1.2) for z in (-D * .36, D * .36)], [sb(-L * .27, L * .21, .14, H * .50, *sorted((g * (D / 2 - .16), g * (D / 2 - .12))), 'green', 0, 1.0) for g in (-1, 1)])
    for u in (-L * .30, L * .24):   # cheeks
        s.add(coat(hp.prism([(-D * .44, .14), (D * .44, .14), (D * .40, .34), (D * .16, y + .22), (-D * .16, y + .22), (-D * .40, .34)], .09, at=(u, 0, 0), plane='zy', mat=PLATE, bevel=.01, seg=1), 'green')); s.small(brass(hp.cyl(.13, .14, at=(u, y, 0), axis='x', mat=BRASSY, verts=12, bevel=0)))
    drum(s, -L * .03, y, 0, 'x', L * .46, r * .74, r * 1.18); s.add([hp.lathe([(.10, 0), (.17, .02), (.11, .10), (.10, .20), (.17, .30), (.17, .33), (0, .33)], at=(g * L * .5 - (g * .335), y, 0), axis='x', rot=(0, 0, 0) if g > 0 else (0, 180, 0), mat=STEEL, verts=12) for g in (-1, 1)]); wheel_ = lambda R, u, v, w: s.add(hp.setmat(hp.cyl(R, .07, at=(u, v, w), axis='x', mat=IRON, verts=26, bevel=0), IRON), hp.setmat(hp.cyl(R * .82, .08, at=(u, v, w), axis='x', mat=GREEN, verts=22, bevel=0), GREEN), hp.cyl(R * .2, .12, at=(u, v, w), axis='x', mat=IRON, verts=10, bevel=0)); wheel_(min(r * 1.12, y - .16), L * .32, y, 0); wheel_(.17, L * .32, .36, D * .30)
    s.add([sb(*sorted((g * L * .47, g * L * .36)), 0, y - .10, -D * .24, D * .24, 'black', .02, 1.0) for g in (-1, 1)])
    s.add(sb(L * .06, L * .28, .14, .62, D * .14, D * .46, 'green', .03, .8), sb(-L * .26, L * .0, .14, .52, D * .22, D * .47, 'black', .02, .8)); s.small([rbox(L * .06 - .012, L * .28 + .012, .2 + .07 * i, .225 + .07 * i, D * .14 - .012, D * .46 + .012, GREEN, 0) for i in range(6)], sticks([((-L * .36, .2, -D * .30), (-L * .36, .98 * H, -D * .44), .035)], STEEL), brass(hp.sphere(.045, at=(-L * .36, .98 * H, -D * .44), mat=BRASSY, seg=8, rings=6), True)); q = s.big + s.little; b, l = s.big, s.little; s.big, s.little = keep
    for O, a in ((b, s.add), (l, s.small)): hp.move(O, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, (0 if X else 90) + (180 if flip < 0 else 0), 0)); a(O)
def bitts(s, c, wire=True):
    """Two posts on one bed, wire in eights round them."""
    x0, x1, y0, y1, z0, z1 = ext(c); H = y1 - y0; z = (z0 + z1) / 2; r = (z1 - z0) * .33; s.add(sb(x0, x1, y0, y0 + .10, z0, z1, 'black', .012), [coat(hp.lathe([(r * 1.2, 0), (r * 1.05, .06), (r, .10), (r, H * .82), (r * 1.22, H * .86), (r * 1.22, H * .94), (r * 1.0, H - .10), (0, H - .10)], at=(x, y0 + .10, z), mat=PLATE, verts=18), 'black') for x in (x0 + r * 1.35, x1 - r * 1.35)])
    s.add(coat(hp.cyl(.12, x1 - x0 - .06, at=((x0 + x1) / 2, y0 + .60, z), axis='x', mat=PLATE, verts=12, bevel=.01, seg=1), 'black'))
    if wire: a, b = x0 + r * 1.35, x1 - r * 1.35; s.small([rope([(a + (b - a) * (.5 - .5 * cos(t)) + (-1 if cos(t) > 0 else 1) * 0 + (r + .03) * (-abs(cos(t)) if cos(t) > 0 else abs(cos(t))), y0 + .26 + .075 * i + .02 * sin(2 * t), z + (r + .03) * sin(t) * (1 if i % 2 else -1) * (1 if True else 1)) for t in np.linspace(0, tau, 19)], .034, 5) for i in range(4)])
CASES = ('box', 'plates', 'skip', 'crate', 'box')
def cover(s, c, kind=None):
    """What one gets behind: a deck box, a stack of plates, a skip of scrap, a crate. All of it fills its collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 >= z1 - z0; W, D, H = max(x1 - x0, z1 - z0), min(x1 - x0, z1 - z0), y1 - y0; q = random.Random(s.sec + c['name']); kind = kind or q.choice(CASES); keep = s.big, s.little; s.big, s.little = [], []; h, d = W / 2, D / 2
    if D < .7: kind = 'box'
    if kind == 'box':
        k = q.choice(('cream', 'oxide', 'grey')); s.add(sb(-h + .03, h - .03, .08, H - .16, -d + .03, d - .03, k, 0, .9), sb(-h, h, H - .17, H - .05, -d, d, k, .02, .9), sb(-h + .05, h - .05, H - .06, H, -d + .05, d - .05, k, .03, .9), [sb(u - .06, u + .06, 0, .10, -d + .02, d - .02, 'black') for u in (-h * .7, h * .7)]); n = max(2, round(W / .7)); s.add([sb(-h + .05 + (W - .1) * i / n - .025, -h + .05 + (W - .1) * i / n + .025, .08, H - .17, *sorted((g * (d - .03), g * (d + .0))), k) for i in range(n + 1) for g in (-1, 1)]); s.small([rbox(u - .05, u + .05, H - .28, H - .10, *sorted((g * d, g * (d + .022))), IRON, .004) for u in (-h * .5, h * .5) for g in (-1, 1)]); D > .7 and s.add(sign(q.choice(('rec_2', 'rec_1', 'rec_5', 'swl' if k == 'cream' else 'rec_3')), (0, H * .50, d + .002), (0, 0, 1), height=.17), sign(q.choice(('rec_1', 'rec_4')), (0, H * .50, -d - .002), (0, 0, -1), height=.17))
    elif kind == 'plates':
        y = .10; s.add([board_(u - .07, u + .07, 0, .11, -d + .04, d - .04) for u in (-h * .72, 0, h * .72)]); i = 0
        while y < H - .02: t = min(H - y, q.uniform(.035, .10)); t = H - y if H - y - t < .04 else t; o = lambda m: q.uniform(0, .07) * m; k = q.choice(('bare', 'hold', 'teal', 'white', 'oxide', 'ship', 'bare')); s.add(sb(-h + o(1), h - o(1), y, y + t - .012, -d + o(1), d - o(1), k, .004 if t > .06 else 0, 1.1)); y += t
        s.add(sb(-h + .09, h - .09, .10, H - .06, -d + .09, d - .09, 'bare')); s.small([hp.torus(.055, .012, at=(u, H + .004, w), axis='y', mat=IRON, seg=9, sides=4) for u, w in ((-h * .6, d * .5), (h * .6, -d * .5))]); s.add(sign(q.choice(('chalk_5', 'tally')), (h * .1, H + .001, 0), (0, 1, 0), (0, 0, -1), height=.30))
    elif kind == 'skip':
        k = q.choice(('green', 'ship', 'lead')); e = .10
        for g in (-1, 1): s.add(coat(mesh([(-h + e, .05, g * (d - e)), (h - e, .05, g * (d - e)), (h, H - .18, g * d), (-h, H - .18, g * d)], [(0, 1, 2, 3) if g > 0 else (3, 2, 1, 0)], PLATE), k), coat(mesh([(g * (h - e), .05, -d + e), (g * (h - e), .05, d - e), (g * h, H - .18, d), (g * h, H - .18, -d)], [(3, 2, 1, 0) if g < 0 else (0, 3, 2, 1)][:1], PLATE, fix=False), k))
        s.add([sb(-h, h, H - .24, H - .16, *sorted((g * d, g * (d - .06))), k, .008) for g in (-1, 1)], [sb(*sorted((g * h, g * (h - .06))), H - .24, H - .16, -d, d, k, .008) for g in (-1, 1)], [sb(u - .03, u + .03, .04, H - .2, *sorted((g * (d - .10), g * (d + .0))), k) for u in (-h * .5, 0, h * .5) for g in (-1, 1)], sb(-h + e, h - e, 0, .08, -d + e, d - e, 'black'), sb(-h + .05, h - .05, H - .5, H - .22, -d + .05, d - .05, 'bare')); junk(s, -h + .12, h - .12, H - .24, H, -d + .12, d - .12, q, 13)
    else:
        n = max(3, round((H - .1) / .2)); s.add(sb(-h + .04, h - .04, .08, H - .04, -d + .04, d - .04, 'black')); t = (H - .10) / n
        for g in (-1, 1): s.add([board_(-h, h, .08 + t * i + .008, .08 + t * (i + 1) - .006, *sorted((g * d, g * (d - .035)))) for i in range(n)], [board_(*sorted((g * h, g * (h - .035))), .08 + t * i + .008, .08 + t * (i + 1) - .006, -d + .036, d - .036) for i in range(n)], [board_(u - .06, u + .06, .02, H - .01, *sorted((g * (d + .0), g * (d + .024)))) for u in (-h + .07, 0, h - .07)])
        boards_row(s, -h, h, H - .045, H, -d, d, 'x', .2, q.random()); s.add([board_(u - .06, u + .06, 0, .09, -d + .02, d - .02) for u in (-h * .7, h * .7)]); s.add(sign(q.choice(('chalk_5', 'chalk_3', 'chalk_2')), (q.uniform(-.1, .1), H * .55, d + .026), (0, 0, 1), height=.34), sign(q.choice(('tally', 'chalk_5')), (0, H * .55, -d - .026), (0, 0, -1), height=.24))
    b, l = s.big, s.little; s.big, s.little = keep; R_ = (0 if X else 90) + (180 if q.random() < .5 else 0)
    for O, a in ((b, s.add), (l, s.small)): hp.move(O, at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, R_, 0)); a(O)
def junk(s, x0, x1, y0, y1, z0, z1, q, n=12, big=1.0):
    """Ends of things, thrown on top of one another."""
    H = y1 - y0
    for i in range(n):
        x, z = q.uniform(x0 + .2, x1 - .2), q.uniform(z0 + .15, z1 - .15); y = y0 + H * q.uniform(.2, .55); a, t = q.uniform(0, 180), q.uniform(-14, 14); k = i % 5; L = min(q.uniform(.5, 1.1) * big, 2 * min(x - x0, x1 - x, 9) + .3)
        if k == 0: s.add(hp.move(sb(-L / 2, L / 2, -.012, .012, -.18 * big, .18 * big, q.choice(('bare', 'teal', 'white', 'oxide')), 0), at=(x, y, z), rot=(t, a, t)))
        elif k == 1: s.add(hp.move(ck.tube([(-L / 2, 0, 0), (L / 2, 0, 0)], .045 * big, q.choice((RUST, LEAD, GREEN)), 7), at=(x, y, z), rot=(0, a, t)))
        elif k == 2: s.add(hp.move(sticks([((-L / 2, 0, .04), (L / 2, 0, .04), (.10, .014)), ((-L / 2, .045, 0), (L / 2, .045, 0), (.014, .10))], RUST), at=(x, y, z), rot=(t, a, t)))
        elif k == 3: s.add(hp.torus(.15 * big, .03, at=(x, y + .05, z), rot=(q.uniform(-30, 30), a, q.uniform(-30, 30)), axis='y', mat=q.choice((IRON, RUST)), seg=12, sides=5))
        else: s.add(hp.move(hp.lathe([(.13, 0), (.13, .03), (.05, .04), (.05, .14), (.09, .15), (.09, .2), (0, .2)], mat=RUST, verts=9), at=(x, y, z), rot=(q.uniform(30, 90), a, 0)))
def salvaged(s, c, kind, k='teal', face=0):
    """A big piece from below: 'case' a riveted caisson, 'stack' plates and frames, 'tank' lying in its cradle, 'hull' a piece of a side with its portholes, 'locker' a house of plate. It fills its collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); q = random.Random(s.sec + c['name']); W, H, D = x1 - x0, y1 - y0, z1 - z0; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; F = [Side('x', x0, -1), Side('x', x1, 1), Side('z', z0, -1), Side('z', z1, 1)]; R_ = lambda P: (z0, z1) if P.axis == 'x' else (x0, x1)
    if kind in ('case', 'locker', 'hull'):
        s.add(sb(x0 + .07, x1 - .07, y0 + .02, y1 - .05, z0 + .07, z1 - .07, k, 0, .95))
        for P in F:
            a, b = R_(P); n = max(1, round((b - a) / (1.3 if kind != 'hull' else .8)))
            s.add([pb(P, *((u0, u1) if u0 < u1 else (u1, u0)), -.08, 0, y0, y1, k, .008) for u0, u1 in ((a, a + .14), (b - .14, b))], [pb(P, a, b, -.08, 0, v - .07, v + .07, k, 0) for v in (y0 + .07, y1 - .07)], [pb(P, a + (b - a) * i / n - .035, a + (b - a) * i / n + .035, -.08, -.005, y0, y1, k, 0) for i in range(1, n)])
            if kind == 'hull': [port(s, P, a + (b - a) * (i + .5) / n, y1 - .55, .15) for i in range(n)]
        if kind == 'case': s.add([sb(cx + u * W * .3 - .3, cx + u * W * .3 + .3, y1 - .06, y1 - .0, cz - .3, cz + .3, 'bare', .01) for u in (-1, 1)]); s.small([hp.torus(.10, .02, at=(cx + i * (W / 2 - .2), y1 + .02, cz + j * (D / 2 - .2)), axis='x', mat=IRON, seg=10, sides=4) for i in (-1, 1) for j in (-1, 1)])
        if kind == 'locker': door_(s, F[3], cx + W * .18, y0 + .05, .8, 1.85, 'cream'); [port(s, F[3], cx + W * u, y0 + 1.75) for u in (-.32, -.12)]; s.add(sb(x0 - .04, x1 + .04, y1 - .05, y1 + .0, z0 - .04, z1 + .04, 'black', .01, 1.2))
        else: s.add(sb(x0 + .02, x1 - .02, y1 - .05, y1, z0 + .02, z1 - .02, k, .01, 1.0))
        P = max(F[2:], key=lambda P: P.n); dec(s, q.choice(('rec_1', 'rec_4', 'rec_3')), P, cx, (y0 + y1) / 2 + .1, .24, -.03 if kind != 'hull' else .002); P = F[1 if x0 < 0 else 0]; dec(s, q.choice(('chalk_5', 'chalk_4', 'chalk_1')), P, cz, (y0 + y1) / 2 - .1, .5, -.05); dec(s, q.choice(('rec_1', 'rec_2')), F[2], cx, (y0 + y1) / 2 + .1, .22, -.03 if kind != 'hull' else .002)
    elif kind == 'stack':
        y = y0 + .12; X = W >= D; s.add([board_(*((u - .1, u + .1, y0, y0 + .13, z0 + .04, z1 - .04) if X else (x0 + .04, x1 - .04, y0, y0 + .13, u - .1, u + .1))) for u in (np.linspace(x0 + .4, x1 - .4, 3) if X else np.linspace(z0 + .4, z1 - .4, 3))]); s.add(sb(x0 + .16, x1 - .16, y0 + .1, y1 - .1, z0 + .16, z1 - .16, 'bare'))
        while y < y1 - .03:
            t = q.choice((.05, .07, .09, .24, .30)); t = y1 - y if y1 - y - t < .06 else min(t, y1 - y); o = lambda: q.uniform(0, .10)
            if t > .2: L = np.arange(z0 + .12 if X else x0 + .12, z1 if X else x1, .34); s.add([coat(ibar((x0 + o(), y, u), (x1 - o(), y, u), t - .01, .2, PLATE), q.choice(('bare', 'hold', 'lead'))) if X else coat(ibar((u, y, z0 + o()), (u, y, z1 - o()), t - .01, .2, PLATE), q.choice(('bare', 'hold', 'lead'))) for u in L])
            else: s.add(sb(x0 + o(), x1 - o(), y, y + t - .012, z0 + o(), z1 - o(), q.choice(('bare', 'white', 'teal', 'hold', 'ship', 'oxide', 'bare')), 0))
            y += t
        s.small([links((x, y0 + .1, z), (x, y1, z), .10, .018) for x, z in ((x0 - .0, cz - D * .2), (x1 + .0, cz + D * .2))])
def boiler(s, c, k='bare', door=True):
    """A boiler on its end: shell in three rings with butt straps, a dome, a fire door, stubs where pipes were."""
    x, y, z = c['c']; r, h = c['r'], c['h']; y0 = y - h / 2; A = [(r - .02, 0), (r - .02, .10), (r, .12)]; n = 3
    for i in range(n): A += [(r - (.02 if i % 2 else 0), h * .86 * (i + .02) / n + .12 * (i == 0)), (r - (.02 if i % 2 else 0), h * .86 * (i + .98) / n)]
    s.add(coat(hp.lathe(A + [(r - .01, h * .88), (r * .92, h * .94), (r * .6, h * .985), (0, h)], at=(x, y0, z), mat=PLATE, verts=24), k)); s.small([hp.sphere(.026, at=(x + cos(t) * (r - .005), y0 + v, z + sin(t) * (r - .005)), mat=RUST, seg=5, rings=3) for v in (h * .29, h * .58, h * .84) for t in np.linspace(0, tau, 25)[:-1]])
    if door: s.add(hp.lathe([(.36, 0), (.36, .06), (.30, .09), (0, .11)], at=(x, y0 + .62, z + r - .05), axis='z', mat=IRON, verts=16), sticks([((x - .34, y0 + .62, z + r + .07), (x + .34, y0 + .62, z + r + .07), (.05, .03))], RUST)); s.add(sign('chalk_4', (x - .1, y0 + 1.35, z + r + .012), (0, 0, 1), height=.34))
    s.add([ck.tube([(x + r * .5 * cos(t), y0 + h * .9, z + r * .5 * sin(t)), (x + r * .5 * cos(t), y0 + h * .9 + .1, z + r * .5 * sin(t))], .09, RUST, 9) for t in (1, 3.1)], [hp.torus(r + .01, .022, at=(x, y0 + v, z), axis='y', mat=RUST, seg=26, sides=4) for v in (h * .29, h * .58)])
def cowl(s, x, z, y, h=1.6, r=.26, to=0, k='cream', small=False):
    """A ventilator with its ear to the wind, red inside. to: degrees it looks to, 0 is +z."""
    t = math.radians(to); d = V3(sin(t), 0, cos(t)); s.add(coat(hp.lathe([(r * 1.2, 0), (r * 1.2, .06), (r, .10), (r, h * .62)], at=(x, y, z), mat=PLATE, verts=14), k)); P = [(V3(x, y + h * .60, z), r), (V3(x, y + h * .74, z) + d * r * .15, r * 1.05), (V3(x, y + h * .90, z) + d * r * .75, r * 1.35), (V3(x, y + h * .95, z) + d * r * 1.7, r * 1.85)]; D_ = [V3(0, 1, 0), (V3(0, 1, 0) + d * .5).normalized(), (V3(0, .5, 0) + d).normalized(), d]; n = 14; side = V3(d.z, 0, -d.x); vs = [tuple(p + (side * cos(tau * j / n) + D_[i].cross(side) * sin(tau * j / n)) * R) for i, (p, R) in enumerate(P) for j in range(n)]; fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(3) for j in range(n)]; o = mesh(vs, fs, PLATE, sharp=70, fix=True); s.add(coat(o, k)); e = len(P) - 1; c = P[e][0] - d * r * .5; s.add(hp.setmat(mesh([tuple(c)] + [vs[e * n + j] for j in range(n)], [(0, 1 + j, 1 + (j + 1) % n) for j in range(n)] + [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)], RED), RED))
def mush(s, x, z, y, h=.8, r=.24, k='cream'): s.add(coat(hp.lathe([(r, 0), (r, h * .7), (r * 1.7, h * .72), (r * 1.75, h * .80), (r * 1.2, h * .95), (0, h)], at=(x, y, z), mat=PLATE, verts=14), k))
def ringbuoy(s, P, a, y, r=.34):
    """Red and white, with her name nowhere on it any more."""
    n = 28; o = hp.torus(r, .075, at=P(a, .10, y), axis=P.axis, mat=RUBBER, seg=n, sides=7); s.add(variant(o, .004)); s.small([hp.move(hp.torus(.082, .02, axis='y', mat=ROPE, seg=8, sides=4), at=P(a + r * cos(t), .10, y + r * sin(t)), rot=(0, 0, 0)) for t in ()], [P.box(a + r * cos(t) - .05, a + r * cos(t) + .05, .02, .185, y + r * sin(t) - .05, y + r * sin(t) + .05, WHITE, .01) for t in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)], P.box(a - .05, a + .05, 0, .04, y + r - .1, y + r + .16, IRON))
def tarp(s, x0, x1, y0, y1, z0, z1, seed=1):
    """Canvas over something, tied down."""
    q = random.Random(seed); nx, nz = max(4, round((x1 - x0) / .3)), max(4, round((z1 - z0) / .3)); ph = [q.uniform(0, 6) for _ in range(4)]
    def f(u, v): e = min(1, 5 * min(u, 1 - u), 5 * min(v, 1 - v)); return (x0 + (x1 - x0) * u, y0 + (y1 - y0) * (e ** .45) - .05 * abs(sin(u * 9 + ph[0]) * sin(v * 7 + ph[1])) * e - (1 - e) * .02 * sin(u * 20 + ph[2]), z0 + (z1 - z0) * v)
    s.add(variant(hp.setmat(ck.grid(f, nx, nz, RUBBER, lambda u, v: (u * (x1 - x0), v * (z1 - z0)), sharp=70, flip=True), RUBBER), .5)); s.small([rope([(x, y0 + .02, z0 - .02), (x, y1 + .012, z0 + (z1 - z0) * .22), (x, y1 + .012, z1 - (z1 - z0) * .22), (x, y0 + .02, z1 + .02)], .014, 4, False) for x in np.linspace(x0, x1, 5)[1:-1]])

# ── lamps
def lamp(s, m, i, watt=240, fix=None, size=1.5, kind='well'):
    """A sodium lamp in a cage under a hood. fix: ('hang', y), ('wall', (dx, dz), reach), ('pole', y), None."""
    x, y, z = m['p']; s.add(hp.lathe([(0, .20), (.07, .20), (.10, .15), (.20, .10), (.215, .02), (.20, .02), (.18, .09), (0, .10)], at=(x, y, z), mat=CREAM, verts=12), variant(hp.lathe([(0, -.15), (.055, -.13), (.085, -.06), (.085, .06), (.06, .09)], at=(x, y, z), mat=LENS, verts=9), 1)); s.small(sticks([((x + cos(t) * .12, y + .06, z + sin(t) * .12), (x + cos(t) * .10, y - .14, z + sin(t) * .10), .010) for t in np.arange(5) * tau / 5] + [((x + cos(t) * .10, y - .14, z + sin(t) * .10), (x, y - .19, z), .010) for t in np.arange(5) * tau / 5], IRON)); s.light((x, y - .05, z), 'amber', name=f'lamp_{i}', size=size, intensity=.75, watt=watt)
    if not fix: return
    if fix[0] == 'hang': s.add(ck.tube([(x, y + .19, z), (x, fix[1], z)], .014, IRON, 5))
    elif fix[0] == 'wall': (a, b), d = fix[1:]; s.add(ck.tube([(x, y + .19, z), (x, y + .32, z), (x + a * d, y + .32, z + b * d)], .022, IRON, 6, fillet=.08), rbox(*sorted((x + a * d - (.07 if b else 0), x + a * (d - .03) + (.07 if b else 0))), y + .10, y + .46, *sorted((z + b * d - (.07 if a else 0), z + b * (d - .03) + (.07 if a else 0))), IRON, 0))
    elif fix[0] == 'over': (a, b), d, y0 = fix[1:]; s.add(ck.tube([(x, y + .19, z), (x, y + .42, z), (x + a * d, y + .42, z + b * d), (x + a * d, y0, z + b * d)], .024, IRON, 6, fillet=.10))   # from the top of something behind it
    elif fix[0] == 'pole': s.add(ck.tube([(x, fix[1], z), (x, y - .22, z)], .035, WHITE, 6))
def lit(s, h, LAMPS, watts, skip=(), reach=1.0, fixes={}):
    """Every lamp of the layout: on the wall if one is near, else hung from whatever is over it, else on a pole."""
    for i, m in LAMPS:
        x, y, z = m['p']
        if i in skip: continue
        w = watts(m) if callable(watts) else watts; near = min(((d, a) for a in ((1, 0), (-1, 0), (0, 1), (0, -1)) for d in np.arange(.03, reach, .03) if h.solid(x + a[0] * d, y + .3, z + a[1] * d)), default=None)
        if i in fixes: lamp(s, m, i, w, fixes[i]); continue
        if near: lamp(s, m, i, w, ('wall', near[1], near[0])); continue
        up = next((v for v in np.arange(y + .3, y + 9, .1) if h.solid(x, v, z)), None); dn = next((v for v in np.arange(y, y - 9, -.05) if h.solid(x, v, z)), None); lamp(s, m, i, w, ('hang', up) if up else ('pole', dn) if dn else None)

# ── over everybody's head, or out of reach
def post_(s, x, z, y0, y1, r=.38, k='cream', v=14, taper=.62): s.add(coat(hp.lathe([(r * 1.5, 0), (r * 1.5, .12), (r * 1.06, .3)] + [(r * (1 - (1 - taper) * t), (y1 - y0) * t) for t in np.linspace(.06, 1, 7)] + [(0, y1 - y0 + .05)], at=(x, y0, z), mat=PLATE, verts=v), k))
def boom(s, a, b, r=.16, k='cream', v=10):
    a, b = V3(*a), V3(*b); L = (b - a).length; s.add(coat(hp.between(tuple(a), tuple(b), lambda l: hp.lathe([(0, -l / 2), (r * .55, -l / 2), (r * .8, -l * .3), (r, 0), (r * .8, l * .3), (r * .5, l / 2), (0, l / 2)], mat=PLATE, verts=v)), k)); return a, b
def block_(s, at, r=.16): x, y, z = at; s.add(hp.cyl(r, .10, at=at, axis='x', mat=IRON, verts=12, bevel=0), rbox(x - .07, x + .07, y - r * 1.2, y + r * 1.35, z - .03, z + .03, BLACK, 0))
def stay(s, a, b, r=.018, sag=0): s.soft.append(rope([tuple(V3(*a).lerp(V3(*b), t) - V3(0, 4 * sag * t * (1 - t), 0)) for t in np.linspace(0, 1, 9 if sag else 2)], r, 4))
def hawser(s, pts, r=.03): s.soft.append(rope(pts, r, 5))

class LSet(SSet):
    wg = 1.2; lamp_k = 1.35
    def __init__(s, sec=None): super().__init__(sec); s.top, s.buoy = [], []
    def into(s, lst, f, small=True):
        """Whatever f adds goes to a piece of its own."""
        n, m = len(s.big), len(s.little); f(); lst += s.big[n:] + (s.little[m:] if small else []); del s.big[n:]
        if small: del s.little[m:]
    def outside(s, f): s.into(s.shell, f)
    def split(s):
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static_', s.big), ('NS_detail_', s.little), ('soft_', s.soft), ('static_1', s.shell), ('static_2', s.top), ('static_4', s.buoy)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; j = min(n - 1, max(0, int((z / L + .5) * n))); out.setdefault(f'{k}{j}', []).append(o)
        return sorted(out.items())
    def cutup(s):
        for k in ('big', 'top', 'shell'): keep = s.big; s.big = getattr(s, k); super().cutup(); done = s.big; s.big = keep; setattr(s, k, done)
    def baked(s):
        super().baked(); m = bpy.data.materials.get('M_station_iron')
        if m: m.name = 'M_lodestar_steelwork'
    def export(s, path, **k):
        """Nothing that was made and never put anywhere may come along."""
        have = {o.name for l in (s.big, s.little, s.soft, s.shell, s.top, s.buoy) for o in l} | {o.name for o, _, _ in s.nodes}; lost = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name not in have]; lost and print('[lkit] left over:', len(lost)); [bpy.data.objects.remove(o) for o in lost]; super().export(path, **k)
class Hull(Hall):
    """Plating on one grid. What stands turned is made by hand; own: names of colliders that are, too, but hide what is behind them."""
    def __init__(h, sec, own=()):
        keep = CAR[sec]['colliders']; CAR[sec]['colliders'] = [c for c in keep if not c.get('ry') and not (c['kind'] == 'bulwark' and False)]
        try: super().__init__(sec, own)
        finally: CAR[sec]['colliders'] = keep; h.C = CAR[sec]
def outer(p, n, X, Z):
    """A face on the outside of the section."""
    x, y, z = p; return abs(abs(x) - X) < .12 and n[0] * x > 0 or abs(abs(z) - Z) < .12 and n[2] * z > 0
def topside(y, over='oxide'):
    """What coat the hull has at a height: weed at the waterline, red under it, black boot topping over it."""
    return 'bottom' if y < SEA - .25 else 'weed' if y < SEA + .15 else 'black' if y < SEA + 1.0 else over
