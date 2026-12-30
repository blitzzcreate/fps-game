"""The minster's kit: granite, lead, oak and iron straight from the colliders of `cars11`, and what a minster has on it: portals, lancets of leaded glass, wall shafts, iron arches with the cores that stand in the piers, trusses, pews, graves, candles, flights of granite, a gallery, a crypt.

It is the kit of the electric works (station/stkit.py, and under it wkit.py and ckit.py) with other stuff under the same names: masonry on one grid (Hall), lines, tubes and the bake come from there.
White is salt and goes; dark is granite and stays. So nothing made here is light, and nothing here stands in for a stone: stones, slabs, corbels, loads, gargoyles, plates, awnings and the Crown are drawn by others. Slabs and roofs count in the bake, though (ghost).
MSet.baked() writes the masks of src/convoy/minstermat.js: r sky that gets there (windows shine while it is baked), b working lamps (both square roots of a share), g worn edges, a the variant: variant(o, v), or the paint of M_minster_iron (PAINTS of ckit.py).
Everything stays inside its collider, or is thinner than a hand, or higher than a head. In soft_<n>, where no bullet stops: the iron in the piers (it is only seen once the salt has gone), crosses, ropes, candles.
Nodes: static_<n>, static_1<n> what rises over the walls and is seen from outside, static_2<n> the crypt, static_3<n> the roof of the crossing (it goes), static_4<n> all of a hall that lies over its floor.
KIT_OUT=<folder> redirects the export. --fast: a coarse bake, --nobake: none.
"""
import os, sys, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../station'))
import stkit as sk; wk, ck = sk.wk, sk.ck
ck.SIGNS = json.load(open(f'{HERE}/minster_signs.json')); ck.CAR.update({c['id']: c for c in ck.LAYOUT['cars11']})
GRAN, SHEET, OAK, PANE, LENS, DECAL = 'M_minster_granite', 'M_minster_lead', 'M_minster_oak', 'M_minster_glass', 'M_minster_lens', 'M_decal_m'
ck.ASHLAR = ck.FLAG = ck.LIME = ck.SLATES = ck.SALT = ck.MUD = GRAN; ck.OAK, ck.LENS, ck.DECAL, ck.SACK = OAK, LENS, DECAL, 'M_c_rope'
for m in (wk, sk):
    for n, v in dict(BRICK=GRAN, STONE=GRAN, FLAG='M_none', TIMBER=OAK, OAK=OAK, ASHLAR=GRAN, LIME=GRAN, HOAR=GRAN, SLATE=GRAN, CLAY=GRAN, BOARD=OAK, LENS=LENS, DECAL=DECAL).items(): setattr(m, n, v)
sk.lantern.__globals__['GREEN'] = 'M_c_black'
ck.MASS = {'quay', 'wall', 'crypt', 'drain', 'rib', 'pillar', 'beam', 'roof', 'altar', 'dais'}; ck.SHADOW = {'cabin'}
ck.ALBEDO.update({GRAN: .16, SHEET: .22, OAK: .10, PANE: .05})
from stkit import *
GRAN, SHEET, OAK, PANE, LENS, DECAL = 'M_minster_granite', 'M_minster_lead', 'M_minster_oak', 'M_minster_glass', 'M_minster_lens', 'M_decal_m'; TALLOW, COPPER, GREY = 'M_c_amber', 'M_c_sack', 'M_c_cream'
KD, MELT = ck.LAYOUT['minsterY'], ck.LAYOUT['melt']; CR = round(KD - MELT['crypt'], 3); S = wk.WD = KD; bmesh = wk.bmesh

# ── stuff
def dressed(o): return variant(o, .5)
def smoothlead(o): return variant(o, .5)
def boards_(o): return variant(o, .5)
def gb(x0, x1, y0, y1, z0, z1, bevel=0, grid=0): return dressed(rbox(x0, x1, y0, y1, z0, z1, GRAN, bevel, grid=grid))
def pb(P, *a, bevel=0, grid=0): return dressed(P.box(*a, GRAN, bevel, grid))
def iron(a, b, w=.08, h=None, mat=IRON): return sticks([(a, b, (w, h or w))], mat)
def path(P, w, h=None, mat=IRON): return sticks([(a, b, (w, h or w)) for a, b in zip(P, P[1:])], mat)
def arc3(a, b, rise, n=8, power=2.0):
    """Points of an arch between two points of one height, or of two."""
    a, b = V3(*a), V3(*b); return [tuple(a.lerp(b, i / n) + V3(0, rise * (1 - abs(2 * i / n - 1) ** power), 0)) for i in range(n + 1)]
def quarter(a, b, n=7, bulge=1.0):
    """From a straight up, curving over until it runs level at b."""
    a, b = V3(*a), V3(*b); d = b - a; out = []
    for i in range(n + 1): t = i / n * math.pi / 2; u, v = 1 - math.cos(t), math.sin(t); out.append(tuple(a + V3(d.x * u, d.y * v, d.z * u)))
    return out
def archgirder(P, d=.42, chord=.075, lace=.04, mat=IRON):
    """Two flanges along a line of points and a zigzag between them: the iron under all this salt. d: how deep, inwards and upwards."""
    Q = [V3(*p) for p in P]; n = len(Q); O = []
    for i in range(n):
        t = (Q[min(i + 1, n - 1)] - Q[max(i - 1, 0)]).normalized(); s_ = t.cross(V3(0, 1, 0)); s_ = s_.normalized() if s_.length > .05 else V3(1, 0, 0); u = s_.cross(t).normalized(); u = u if u.y >= -.01 else -u; O.append(Q[i] + u * d)
    # keep the outer flange on one side all along
    if n > 2:
        for i in range(1, n):
            if (O[i] - Q[i]).dot(O[i - 1] - Q[i - 1]) < 0: O[i] = Q[i] * 2 - O[i]
    A = [tuple(p) for p in Q]; B = [tuple(p) for p in O]; return sticks([(a, b, (chord * 1.7, chord)) for a, b in zip(A, A[1:])] + [(a, b, (chord * 1.7, chord)) for a, b in zip(B, B[1:])] + [((A[i], B[i + 1]) if i % 2 else (B[i], A[i + 1])) + (lace,) for i in range(n - 1)] + [(a, b, lace) for a, b in zip(A[::2], B[::2])], mat)

# ── windows and doors
def pointed(r, h, n=7, k=1.35):
    """Outline of a lancet r to each side and h high, from its right foot round to its left one, as (along, height). k: 1 round, more: more pointed."""
    R = r * k; c = R - r; top = math.sqrt(max(R * R - c * c, 0)); a1 = math.acos(c / R); right = [(-c + R * math.cos(a1 * i / n), h - top + R * math.sin(a1 * i / n)) for i in range(n + 1)]; return [(r, 0)] + right + [(-x, y) for x, y in reversed(right[:-1])] + [(-r, 0)]
def lancet(s, P, a, y, w=1.6, h=5.0, k=0, sill=True, within=True, bars=.75, d=.10, frame=.16):
    """A leaded window in a dressed frame, standing on a wall. k: which of the four designs. It is lit from behind when one is inside."""
    r = w / 2; out = pointed(r, h); C = (0, h * .45); U = lambda x, v: (k * .25 + .25 * (x / w + .5) * .992 + .001, v / h * .998 + .001); vs = [P(a, .02, y + C[1])] + [P(a + x, .02, y + v) for x, v in out]; uv = [U(*C)] + [U(x, v) for x, v in out]; m = len(out); fl = (P.n > 0) == (P.axis == 'z'); fs = [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
    if P.axis == 'x' and P.n > 0 or P.axis == 'z' and P.n < 0: uv = [(k * .25 * 2 + .25 - u, v) for u, v in uv]
    s.add(variant(ck.skit.uvmesh(vs, fs if fl else [f[::-1] for f in fs], uv, PANE, 30), 1 if within else .004)); big = pointed(r + frame, h + frame * 1.25)
    q = []
    for (x0, v0), (x1, v1), (X0, W0), (X1, W1) in zip(out, out[1:], big, big[1:]):
        W0, W1 = max(W0, 0), max(W1, 0); q += [([P(a + x0, d, y + v0), P(a + x1, d, y + v1), P(a + X1, d, y + W1), P(a + X0, d, y + W0)], P.N)]; mx, mv = -(x0 + x1) / 2, h * .4 - (v0 + v1) / 2; n_ = P(mx, 0, mv); n0 = P(0, 0, 0); q += [([P(a + x0, .0, y + v0), P(a + x1, .0, y + v1), P(a + x1, d, y + v1), P(a + x0, d, y + v0)], tuple(u - v for u, v in zip(n_, n0)))]; q += [([P(a + X0, .0, y + W0), P(a + X1, .0, y + W1), P(a + X1, d, y + W1), P(a + X0, d, y + W0)], tuple(v - u for u, v in zip(n_, n0)))]
    s.add(dressed(sheet(q, GRAN, 'frame'))); sill and s.add(pb(P, a - r - frame - .1, a + r + frame + .1, -.02, d + .10, y - .20, y, bevel=.02))
    s.add([P.box(a - r, a + r, .02, .06, v - .018, v + .018, IRON) for v in np.arange(y + bars, y + h - r * 1.2, bars)])
    if h > 3.6 and within: s.pane.append((tuple(P(a, .4, y + h * .45)), w * h))
def rose(s, P, a, y, R, n=12, within=True):
    """A round window: petals of leaded glass round a boss, all in iron and granite."""
    t = lambda i: math.tau * i / n; q = []
    for i in range(n):
        m = t(i + .5); hw = math.tan(math.pi / n) * R * .80; e = [(R * .26, -hw * .30), (R * .74, -hw * .88), (R * .88, -hw * .62), (R * .95, 0), (R * .88, hw * .62), (R * .74, hw * .88), (R * .26, hw * .30)]; pt = lambda r_, o: (a + math.cos(m) * r_ - math.sin(m) * o, y + math.sin(m) * r_ + math.cos(m) * o); vs = [P(pt(r_, o)[0], .02, pt(r_, o)[1]) for r_, o in e]; k = i % 4; uv = [(k * .25 + .125 + .12 * o / hw, .10 + .80 * r_ / R) for r_, o in e]; f = tuple(range(len(e))); c = (V3(*vs[1]) - V3(*vs[0])).cross(V3(*vs[3]) - V3(*vs[0])).dot(V3(*P.N)) > 0; s.add(variant(ck.skit.uvmesh(vs, [f if c else f[::-1]], uv, PANE, 30), 1 if within else .004))
        s.add(iron(P(*(lambda p: (p[0], .07, p[1]))(pt(R * .24, -hw * .32))), P(*(lambda p: (p[0], .07, p[1]))(pt(R * .97, -hw * 1.12))), .10, .10))
    ring = lambda r0, r1, d: [([P(a + math.cos(u) * r0, d, y + math.sin(u) * r0), P(a + math.cos(u) * r1, d, y + math.sin(u) * r1), P(a + math.cos(v) * r1, d, y + math.sin(v) * r1), P(a + math.cos(v) * r0, d, y + math.sin(v) * r0)], P.N) for u, v in zip(np.linspace(0, math.tau, 37), np.linspace(0, math.tau, 37)[1:])]; s.add(dressed(sheet(ring(R * .96, R * 1.14, .16) + ring(R * .20, R * .27, .12), GRAN, 'ring')))
    rim = [([P(a + math.cos(u) * R * 1.14, 0, y + math.sin(u) * R * 1.14), P(a + math.cos(v) * R * 1.14, 0, y + math.sin(v) * R * 1.14), P(a + math.cos(v) * R * 1.14, .16, y + math.sin(v) * R * 1.14), P(a + math.cos(u) * R * 1.14, .16, y + math.sin(u) * R * 1.14)], tuple(p - o for p, o in zip(P(math.cos(u), 0, math.sin(u)), P(0, 0, 0)))) for u, v in zip(np.linspace(0, math.tau, 37), np.linspace(0, math.tau, 37)[1:])]; s.add(dressed(sheet(rim, GRAN, 'ring'))); s.add(hp.lathe([(R * .21, 0), (R * .20, .1), (R * .10, .22), (0, .24)], at=P(a, 0, y), axis=P.axis, rot=(0, 0, 0) if P.n > 0 else ((0, 180, 0)), mat=BRASS, verts=20))
    if within: s.pane.append((tuple(P(a, .5, y)), 2.4 * R * R))
def portal(s, x, z, n, w=2.2, h=3.2, title=None, y=S, orders=2, letters_=None, H=.5):
    """The way through a wall: shafts in two orders, a pointed arch over the lintel, and in it whatever the company had to say."""
    P = Side('z', z, n)
    for o in range(orders):
        e, d = w + .16 + .34 * o, .20 - .07 * o
        for g in (-1, 1): s.add(dressed(hp.lathe([(.17, 0), (.17, .12), (.125, .20), (.095, .26), (.095, h - .34), (.12, h - .30), (.105, h - .24), (.17, h - .08), (.17, h)], at=P(x + g * e, d * .5, y), mat=GRAN, verts=10)))
        base = lambda L: [(u, max(0, v - L[0][1])) for u, v in L]; A, B = base(pointed(e + .15, h * .92, 8, 1.15)[1:-1]), base(pointed(e - .17, h * .92 - .28, 8, 1.15)[1:-1]); y0 = y + h; q = []
        for (a0, b0), (a1, b1), (c0, d0), (c1, d1) in zip(B, B[1:], A, A[1:]): q += [([P(x + a0, d, y0 + b0), P(x + a1, d, y0 + b1), P(x + c1, d, y0 + d1), P(x + c0, d, y0 + d0)], P.N), ([P(x + c0, 0, y0 + d0), P(x + c1, 0, y0 + d1), P(x + c1, d, y0 + d1), P(x + c0, d, y0 + d0)], (c0 + c1, d0 + d1 + .1, 0)), ([P(x + a0, 0, y0 + b0), P(x + a1, 0, y0 + b1), P(x + a1, d, y0 + b1), P(x + a0, d, y0 + b0)], (-a0 - a1, -b0 - b1 - .1, 0))]
        s.add(dressed(sheet(q, GRAN, 'order', sharp=40)))
    s.add(pb(P, x - w - .02, x + w + .02, -.01, .09, y + h, y + h + .22, bevel=.015, grid=1.1)); title and board(s, title, P(x, .06, y + h + .60), P.N, H, .03)
def door(s, c):
    """Oak a hand thick, strap hinges that end in leaves, studs, a ring. One leaf that goes up into the wall. DYN_<name>."""
    x0, x1, y0, y1, z0, z1 = ext(c); W, H, D = x1 - x0, y1 - y0, z1 - z0; keep = s.big, s.little; s.big, s.little = [], []; n = 12; s.add([ck.oak(-W / 2 + W * i / n + .005, -W / 2 + W * (i + 1) / n - .005, -H / 2 + .02, H / 2 - .02, -D / 2 + .05, D / 2 - .05, g=1.0) for i in range(n)])
    for g in (-1, 1):
        Z = sorted((g * (D / 2 - .052), g * (D / 2 - .012))); s.add([rbox(-W / 2 + .03, W / 2 - .03, v - .055, v + .055, *Z, IRON, 0, grid=1) for v in (-H * .33, H * .04, H * .36)], rbox(-W / 2 + .02, W / 2 - .02, -H / 2, -H / 2 + .18, *Z, IRON, 0, grid=1), rbox(-W / 2, -W / 2 + .10, -H / 2, H / 2, *Z, IRON, 0, grid=1), rbox(W / 2 - .10, W / 2, -H / 2, H / 2, *Z, IRON, 0, grid=1)); zz = g * (D / 2 - .008)
        for v in (-H * .33, H * .04, H * .36):
            for u in (-W * .30, -W * .02, W * .26): s.add(sticks([((u, v + e * .05, zz - g * .012), (u + .26, v + e * .27, zz - g * .012), (.05, .02)) for e in (-1, 1)], IRON))
        s.small([hp.sphere(.032, at=(u, v, zz), mat=IRON, seg=6, rings=4) for u in np.linspace(-W / 2 + .28, W / 2 - .28, 8) for v in (-H * .33, H * .04, H * .36)], hp.torus(.13, .02, at=(W * .36, -H * .14, zz + g * .02), axis='z', mat=IRON, seg=16, sides=6), hp.cyl(.05, .03, at=(W * .36, -H * .14 + .13, zz), axis='z', mat=IRON, verts=10, bevel=0))
    q = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', hp.move(q, at=tuple(c['c'])), tuple(c['c']))

# ── along the walls
def shaft(s, x, z, y0, y1, r=.16, v=10, cap=True):
    h = y1 - y0; s.add(dressed(hp.lathe([(r * 1.9, 0), (r * 1.9, .16), (r * 1.45, .24), (r * 1.25, .34), (r, .42)] + [(r, h * t) for t in np.linspace(.12, .88, max(2, round(h / 1.6)))] + ([(r * 1.2, h - .40), (r * 1.05, h - .34), (r * 1.8, h - .12), (r * 1.8, h)] if cap else [(r, h)]), at=(x, y0, z), mat=GRAN, verts=v)))
def gable(s, x0, x1, y, rise, z, n, mat=GRAN, step=2.2):
    """A flat gable cut up, so that light has somewhere to lie."""
    m = (x0 + x1) / 2; H_ = lambda x: y + rise * (1 - abs(x - m) / ((x1 - x0) / 2)); q = []
    for a, b in zip(*(lambda T: (T, T[1:]))(lines_(x0, x1, (m,), step))):
        for j in range(4): f = lambda x, t: (x, y + (H_(x) - y) * t, z); q.append(([f(a, j / 4), f(b, j / 4), f(b, (j + 1) / 4), f(a, (j + 1) / 4)], (0, 0, n)))
    o = sheet(q, mat, 'stone'); s.add(variant(o, 1 if mat == GRAN else .5))
def corona(s, x, y, z, top, r=1.1, n=14, watt=300):
    """A ring of iron with candles on it, on three chains from the roof."""
    R = [(x + r * math.cos(t), y, z + r * math.sin(t)) for t in np.linspace(0, math.tau, n + 1)]; s.add(path(R, .03, .12, IRON), sticks([((x + r * math.cos(t), y, z + r * math.sin(t)), (x, y + 1.5, z), .02) for t in (0, 2.094, 4.189)] + [((x, y + 1.5, z), (x, top, z), .035)], IRON), sticks([(p, (p[0], p[1] + .20, p[2]), .04) for p in R[:-1]], TALLOW)); s.add([variant(hp.lathe([(0, 0), (.016, .025), (0, .09)], at=(p[0], p[1] + .21, p[2]), mat=LENS, verts=4), .5) for p in R[:-1]]); s.lamps.append(((x, y + .5, z), watt, None, 0, .5)); s.tag(f'CANDLE_{s.count("candle")}', (x, y + .32, z), size=2.4)
def dress(s, P, a, b, y0, y1, at=(), skip=(), dado=1.15, course=(), top=True, step=0, depth=.16):
    """A wall is not a sheet of paper: buttress shafts at `at`, a plinth, a moulded course over it, more courses, a cornice. skip: doorways."""
    cuts = sorted([a, b, *[min(b, max(a, v)) for p in skip for v in p]])
    for u0, u1 in zip(cuts, cuts[1:]):
        if u1 - u0 < .2 or any(p < (u0 + u1) / 2 < q for p, q in skip): continue
        s.add(pb(P, u0, u1, 0, .07, y0, y0 + .34, grid=1.2), pb(P, u0, u1, 0, .09, y0 + dado, y0 + dado + .12, grid=1.2)); s.add([pb(P, u0, u1, 0, .08, y, y + .14, grid=1.3) for y in course if not any(p < u1 and q > u0 for p, q in ())])
    if top: s.add(pb(P, a, b, 0, .16, y1 - .34, y1 - .16, grid=1.4), pb(P, a, b, 0, .26, y1 - .16, y1, grid=1.4))
    for u in at: s.add(pb(P, u - .30, u + .30, 0, .10, y0, y1 - .34, grid=1.3)); (lambda p: shaft(s, p[0], p[2], y0, y1 - .30, .11))(P(u, .10, 0))
def arcade(s, P, a, b, y, step=1.3, h=2.0, d=.09, skip=()):
    """A blind arcade: little shafts and pointed arches on a bare wall."""
    n = max(1, round((b - a) / step)); w = (b - a) / n
    for i in range(n + 1):
        u = a + w * i
        if not any(p - .1 < u < q + .1 for p, q in skip): s.add(dressed(hp.lathe([(.10, 0), (.10, .09), (.055, .13), (.055, h - .22), (.10, h - .10), (.10, h)], at=P(u, d * .6, y), mat=GRAN, verts=6)))
        if i < n and not any(p < u + w / 2 < q for p, q in skip): O = [(p, v) for p, v in pointed(w / 2 - .03, w * .8, 4, 1.3)][1:-1]; b0 = O[0][1]; s.add(dressed(sticks([(P(u + w / 2 + p0, d * .55, y + h + v0 - b0), P(u + w / 2 + p1, d * .55, y + h + v1 - b0), (.09, .09)) for (p0, v0), (p1, v1) in zip(O, O[1:])], GRAN)))
def letter(s, name, P, a, y, height, d=.012): s.add(sign(name, P(a, d, y), P.N, height=height, offset=.006))
def lamp(s, m, i, watt=240, fix=None, size=1.5):
    """A lantern of iron and horn. fix as stkit.lantern's."""
    x, y, z = m['p']; s.add(hp.lathe([(0, .40), (.035, .36), (.05, .30), (.17, .19), (.18, .17), (.15, .165)], at=(x, y, z), mat=IRON, verts=6, edge_angle=10), hp.lathe([(.10, -.14), (.12, -.15), (.13, -.18), (.05, -.22), (0, -.25)], at=(x, y, z), mat=IRON, verts=6, edge_angle=10), hp.lathe([(.085, -.14), (.115, .0), (.12, .165)], at=(x, y, z), mat=LENS, verts=6, edge_angle=10), sticks([((x + math.cos(t) * .115, y - .15, z + math.sin(t) * .115), (x + math.cos(t) * .15, y + .18, z + math.sin(t) * .15), .018) for t in np.arange(6) * math.tau / 6], IRON))
    s.light((x, y, z), 'white', name=f'lamp_{i}', size=size, intensity=.8, watt=watt)
    if not fix: return
    if fix[0] == 'hang': s.add(ck.tube([(x, y + .38, z), (x, fix[1], z)], .014, IRON, 4))
    elif fix[0] == 'wall': (a, b), d = fix[1:]; s.add(ck.tube([(x, y + .38, z), (x, y + .52, z), (x + a * d, y + .52, z + b * d)], .024, IRON, 6, fillet=.08), sticks([((x + a * d * .3, y + .52, z + b * d * .3), (x + a * d, y + .10, z + b * d), .022)], IRON), rbox(*sorted((x + a * d - (.07 if b else 0), x + a * (d - .03) + (.07 if b else 0))), y + .02, y + .62, *sorted((z + b * d - (.07 if a else 0), z + b * (d - .03) + (.07 if a else 0))), IRON, 0))
    elif fix[0] == 'pole': y0 = fix[1]; s.add(sticks([((x, y0, z), (x, y - .2, z), .06)], IRON))
def candles(s, x, y, z, n=9, w=.8, turn=False, watt=26, seed=1):
    """A stand of candles somebody has gone on lighting. It stands where nobody walks; no bullet stops on it."""
    q = random.Random(seed); f = lambda a, b: (x + b, z + a) if turn else (x + a, z + b); s.soft.append(sticks([((*f(-w / 2, 0)[:1], y + .86, f(-w / 2, 0)[1]), (f(w / 2, 0)[0], y + .86, f(w / 2, 0)[1]), (.24, .03)), *[((f(e * w * .38, 0)[0], y, f(e * w * .38, 0)[1]), (f(e * w * .38, 0)[0], y + .86, f(e * w * .38, 0)[1]), .035) for e in (-1, 1)]], IRON)); body, fire = [], []
    for i in range(n): u, v = f(-w / 2 + w * (i + .5) / n, q.uniform(-.07, .07)); h = q.uniform(.06, .26); body.append(((u, y + .87, v), (u, y + .87 + h, v), .032)); fire.append(hp.lathe([(0, 0), (.012, .018), (0, .06)], at=(u, y + .885 + h, v), mat=LENS, verts=5))
    s.soft.append(sticks(body, TALLOW)); s.soft += [variant(o, .5) for o in fire]; s.lamps.append(((x, y + 1.35, z), watt, None, 0, .1)); s.tag(f'CANDLE_{s.count("candle")}', (x, y + 1.12, z))

# ── things in the way
def pew(s, c):
    """A bench end at either side, a seat, a back, a shelf for a hymn book."""
    x0, x1, y0, y1, z0, z1 = ext(c); q = random.Random(c['name']); g = 1 if (z0 + z1) / 2 > -30 else 1; B = lambda a, b, u, v, d, e, **k: ck.oak(a, b, y0 + u, y0 + v, *(sorted((z1 - d, z1 - e)) if g > 0 else sorted((z0 + d, z0 + e))), **k); D = z1 - z0
    for x, e in ((x0, 1), (x1, -1)): X = sorted((x, x + e * .07)); s.add(B(*X, 0, .62, 0, D, bevel=.012), B(*X, .62, y1 - y0, 0, D * .38, bevel=.012), hp.sphere(.055, at=(sum(X) / 2, y1 - .03, z1 - D * .19), mat=OAK, seg=8, rings=5))
    s.add(B(x0 + .07, x1 - .07, .40, .45, .10, D - .02, g=.9), [B(x0 + .07, x1 - .07, .10 + .29 * i, .375 + .29 * i, .04, .075, g=.9) for i in range(3)], B(x0 + .07, x1 - .07, .97, 1.02, .0, .12, g=.9), B(x0 + .07, x1 - .07, .70, .73, .0, .035, g=1.2)); s.add(B(x0 + .07, x1 - .07, .0, .10, .06, .10, g=1.2))
    if q.random() < .7: u = q.uniform(x0 + .4, x1 - .4); s.small(rbox(u - .07, u + .07, y0 + .45, y0 + .48, z0 + .10, z0 + .30, q.choice((RED, BLACK, GREEN)), .004))
def chest(s, c, lid=True, name=None):
    """A chest tomb, or a granite kerb to hide behind: plinth, panelled sides, a slab with a slope to it."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; e = .06; s.add(gb(x0, x1, y0, y0 + .16, z0, z1, .02, .9), gb(x0 + e, x1 - e, y0 + .16, y1 - .16, z0 + e, z1 - e, 0, .9), gb(x0, x1, y1 - .16, y1 - .05, z0, z1, .03, .9), gb(x0 + .05, x1 - .05, y1 - .05, y1, z0 + .05, z1 - .05, .03, .9)); a, b = (x0, x1) if X else (z0, z1); n = max(2, round((b - a) / .62)); w = (b - a - 2 * e) / n
    for P in (Side('z', z0 + e, -1), Side('z', z1 - e, 1)) if X else (Side('x', x0 + e, -1), Side('x', x1 - e, 1)): s.add([pb(P, a + e + w * i - .045, a + e + w * i + .045, 0, .045, y0 + .16, y1 - .16) for i in range(n + 1)], pb(P, a + e, b - e, 0, .03, y1 - .24, y1 - .16)); name and s.add(sign(name, P((a + b) / 2, .012, (y0 + y1) / 2 - .02), P.N, height=.42, offset=.004))
def cross(x, z, y, h=1.2, turn=0, mat=IRON, foot=False):
    """An iron cross with a ring, as the smithy made them by the dozen."""
    t = math.radians(turn); c, d = math.cos(t), math.sin(t); f = lambda a, v: (x + a * c, y + v, z + a * d); r = h * .15; R = [f(r * math.cos(u), h * .72 + r * math.sin(u)) for u in np.linspace(0, math.tau, 11)]; return [sticks([(f(0, -.05), f(0, h), (.045, .045)), (f(-h * .27, h * .72), f(h * .27, h * .72), .045)] + [(a, b, .028) for a, b in zip(R, R[1:])], mat)] + ([gb(x - .16, x + .16, y - .02, y + .07, z - .12, z + .12)] if foot else [])
def coffer(s, c):
    """A parish chest: oak a hand thick, bands and three locks."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 >= z1 - z0; a, b = (x0, x1) if X else (z0, z1); m = y1 - .22; s.add(ck.oak(x0 + .04, x1 - .04, y0 + .06, m, z0 + .04, z1 - .04, g=.8), ck.oak(x0, x1, m + .012, y1 - .02, z0, z1, bevel=.03), ck.oak(x0, x1, y0, y0 + .10, z0, z1, bevel=.015))
    for u in np.linspace(a + .22, b - .22, 3): e = (u - .035, u + .035); s.add(rbox(*((*e, y0 + .1, y1 + .004, z0 - .012, z1 + .012) if X else (x0 - .012, x1 + .012, y0 + .1, y1 + .004, *e)), IRON, 0, grid=.8)); s.small([rbox(*((u - .07, u + .07, m - .16, m + .06, *sorted((z, z + g * .03))) if X else (*sorted((z, z + g * .03)), m - .16, m + .06, u - .07, u + .07)), IRON, .006) for z, g in (((z0, -1), (z1, 1)) if X else ((x0, -1), (x1, 1)))])
def ledger(s, x, z, w, d, name=None, y=S, up=(0, 0, -1), h=.42):
    """A grave slab let into the ground, flush but for a finger."""
    s.add(gb(x - w / 2, x + w / 2, y - .04, y + .012, z - d / 2, z + d / 2, .006, .9)); name and s.add(sign(name, (x, y + .014, z), (0, 1, 0), up, height=h, offset=.004))
def flight(s, c, wallside=True, mat=GRAN):
    """Steps of granite between the walls of their slot, solid underneath as far as one can see."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .175); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1; q = []
    for i in range(n):
        y0, y1, z0, z1 = ya + dy * i, ya + dy * (i + .62), za + dz * i, za + dz * (i + 1); X = lines_(x0, x1, (), .8); q += [([(a, y1, z0), (b, y1, z0), (b, y1, z1), (a, y1, z1)], (0, 1, 0)) for a, b in zip(X, X[1:])] + [([(a, y1 - dy, z0), (b, y1 - dy, z0), (b, y1, z0), (a, y1, z0)], (0, 0, -g)) for a, b in zip(X, X[1:])] + [([(x, y1 - .45, z0), (x, y1 - .45 + dy, z1), (x, y1, z1), (x, y1, z0)], (e, 0, 0)) for x, e in ((x0, -1), (x1, 1))]
        s.small(rbox(x0 + .02, x1 - .02, y1 - .03, y1 + .003, *sorted((z0 - g * .012, z0 + g * .025)), BRASS if i % 1 else IRON, 0))
    b0, b1 = ya - .38, yb - .38; X = lines_(x0, x1, (), 1.2); q += [([(a, b0, za), (b, b0, za), (b, b1, zb), (a, b1, zb)], (0, -1, 0)) for a, b in zip(X, X[1:])]; s.add(dressed(sheet(q, mat, 'flight', sharp=30)))
def oakstairs(s, c, side=(1, 1)):
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .18); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; s.add(boards_(ck.oak(x0 + .06, x1 - .06, y - .05, y, *sorted((z - g * .03, z + dz)), bevel=.008))); s.small(rbox(x0 + .06, x1 - .06, y - .035, y + .003, *sorted((z - g * .036, z - g * .012)), BRASS, 0))
    s.add([bar((x, ya - .08, za), (x, yb - .08, zb), .06, .28, OAK) for x in (x0 + .03, x1 - .03)]); [wk.railing(s, (x, ya, za), (x, yb, zb), .95, OAK) for x, k in ((x0 + .03, side[0]), (x1 - .03, side[1])) if k]
def balustrade(s, c):
    """Oak panels with a row of pointed holes that are only painted, a rail a hand wide."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; a, b = (x0, x1) if X else (z0, z1); B = lambda u0, u1, v0, v1, d=0, **k: ck.oak(*((u0, u1, v0, v1, z0 + d, z1 - d) if X else (x0 + d, x1 - d, v0, v1, u0, u1)), **k); s.add(B(a, b, y1 - .09, y1, -.03, g=1.1), B(a, b, y0, y0 + .12, 0, g=1.1), B(a, b, y0 + .12, y1 - .09, .045, g=1.0)); n = max(1, round((b - a) / .5))
    for i in range(n + 1): u = min(b - .03, max(a + .03, a + (b - a) * i / n)); s.add(B(u - .03, u + .03, y0 + .12, y1 - .09, .01, g=0, bevel=0))
    for i in range(n): u = a + (b - a) * (i + .5) / n; s.small([sticks([((p0 + u, y0 + .52 + v0, m) if X else (m, y0 + .52 + v0, p0 + u), (p1 + u, y0 + .52 + v1, m) if X else (m, y0 + .52 + v1, p1 + u), .03) for (p0, v0), (p1, v1) in zip(O, O[1:])], OAK) for O in ([(p, v) for p, v in pointed(.19, .36, 3, 1.3)][1:-1],) for m in ((z1 - .035,) if X else (x1 - .035,))])
def core(s, x, z, y0, y1, w=.13):
    """The iron in a pier of salt. It is only seen once the salt has gone, and it does not hold much up."""
    s.soft.append(sticks([((x + a * w, y0, z + b * w), (x + a * w, y1, z + b * w), .045) for a in (-1, 1) for b in (-1, 1)] + [((x + a * w, y, z + b * w), (x - b * w if a == b else x + a * w, y + .5, z + (b * w if a == b else -b * w)), .022) for y in np.arange(y0 + .2, y1 - .5, .5) for a in (-1, 1) for b in (-1, 1)], RUST))
def gutter(s, a, b, r=.17, hang=None, drop=()):
    """Half a pipe of lead on iron straps."""
    a, b = V3(*a), V3(*b); d = (b - a).normalized(); w = V3(-d.z, 0, d.x); T = np.linspace(math.pi, math.tau, 6); n = max(1, round((b - a).length / 2)); vs = [tuple(a.lerp(b, i / n) + w * math.cos(t) * r + V3(0, math.sin(t) * r + r, 0)) for i in range(n + 1) for t in T]; I = lambda i, j: i * 6 + j; f = [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for i in range(n) for j in range(5)]; s.add(smoothlead(mesh(vs, f + [q[::-1] for q in f], SHEET, sharp=50)))
    if hang: s.add(sticks([(tuple(a.lerp(b, (i + .5) / n) + V3(0, .02, 0)), tuple(V3(a.lerp(b, (i + .5) / n).x, hang, a.lerp(b, (i + .5) / n).z)), .022) for i in range(n)], IRON))
def rope(s, x, z, y0, y1): s.soft.append(ck.tube([(x, y0 + .3, z), (x, y1, z)], .016, ROPE, 4)); s.soft.append(hp.lathe([(.016, 0), (.04, .06), (.042, .62), (.016, .70)], at=(x, y0 + .9, z), mat=RED, verts=6)); s.soft.append(hp.torus(.10, .016, at=(x, y0 + .24, z), axis='z', mat=ROPE, seg=10, sides=4))
def buckets(s, x, z, n=3, y=S, seed=1):
    """What the vergers have put where it drips. Low, and against a wall."""
    q = random.Random(seed)
    for i in range(n): u, v = x + q.uniform(-.5, .5), z + q.uniform(-.12, .12) + .0 * i; s.small(hp.lathe([(.10, .0), (.14, .26), (.15, .27), (.13, .26), (.10, .20), (0, .20)], at=(u + (i - (n - 1) / 2) * .36, y, v), mat=GREY, verts=11))

# ── roofs
def leadroof(s, c, box_, holes, y, rise=1.5, ridge='z', cell=2.2, seam=1.1, edge=.3):
    """Sheet lead on a low pitch over the flat slab of a hall, with its rolls and its holes. y: top of the slab."""
    x0, z0, x1, z1 = box_; m = (x0 + x1) / 2 if ridge == 'z' else (z0 + z1) / 2; half = (x1 - x0) / 2 if ridge == 'z' else (z1 - z0) / 2; H_ = lambda x, z: y + .06 + rise * (1 - abs((x if ridge == 'z' else z) - m) / half); LX, LZ = lines_(x0, x1, [m, *[h[0] for h in holes], *[h[2] for h in holes]], cell), lines_(z0, z1, [*([] if ridge == 'z' else [m]), *[h[1] for h in holes], *[h[3] for h in holes]], cell); inh = lambda x, z: any(h[0] < x < h[2] and h[1] < z < h[3] for h in holes); q = [([(a, H_(a, u), u), (b, H_(b, u), u), (b, H_(b, v), v), (a, H_(a, v), v)], (0, 1, 0)) for a, b in zip(LX, LX[1:]) for u, v in zip(LZ, LZ[1:]) if not inh((a + b) / 2, (u + v) / 2)]; s.add(sheet(q, SHEET, 'stone', sharp=20)); roll = []
    for u in np.arange((z0 if ridge == 'z' else x0) + seam, (z1 if ridge == 'z' else x1), seam):
        for a, b in ((x0, m), (m, x1)) if ridge == 'z' else ((z0, m), (m, z1)):
            f = lambda t: (t, H_(t, u) + .03, u) if ridge == 'z' else (u, H_(u, t) + .03, t); T = lines_(a, b, [v for h in holes for v in ((h[0], h[2]) if ridge == 'z' else (h[1], h[3]))], 99); roll += [(f(p), f(r_), .07) for p, r_ in zip(T, T[1:]) if not inh(f((p + r_) / 2)[0], f((p + r_) / 2)[2])]
    s.add(smoothlead(sticks(roll, SHEET)))
    for h in holes:   # what is left round a hole: sheets that hang in, the ends of boards
        r = random.Random(str(h)); per = [((h[0], h[1]), (h[2], h[1]), (0, 1)), ((h[2], h[1]), (h[2], h[3]), (-1, 0)), ((h[2], h[3]), (h[0], h[3]), (0, -1)), ((h[0], h[3]), (h[0], h[1]), (1, 0))]
        for a, b, n in per:
            L = math.hypot(b[0] - a[0], b[1] - a[1]); k = max(2, round(L / .5))
            for i in range(k):
                t0, t1 = i / k, (i + 1) / k; A, B = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in (t0, t1)]; o, dr = r.uniform(.10, .55), r.uniform(.05, .5); top = H_(*A); Q = [(A[0], top, A[1]), (B[0], top, B[1]), (B[0] + n[0] * o, top - dr, B[1] + n[1] * o), (A[0] + n[0] * o * r.uniform(.6, 1), top - dr * r.uniform(.6, 1.3), A[1] + n[1] * o)]; s.add(smoothlead(sheet([(Q, (0, 1, 0))], SHEET, 'torn')), smoothlead(sheet([([(x, v - .012, z) for x, v, z in Q], (0, -1, 0))], SHEET, 'torn')))
                if r.random() < .7: e = r.uniform(.15, .8); u, v = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2; p_, o_ = abs(n[1]) * .07, abs(n[0]) * .07; s.add(ck.oak(min(u - p_, u + p_ + n[0] * e), max(u - p_, u + p_ + n[0] * e) + .001, y - .62, y - .5, min(v - o_, v + o_ + n[1] * e), max(v - o_, v + o_ + n[1] * e) + .001, bevel=0))
def truss(s, a, b, y, rise=1.5, d=.45, mat=IRON):
    """An iron truss from wall to wall: a flat arch and a tie."""
    s.add(archgirder(arc3((a[0], y, a[1]), (b[0], y, b[1]), rise, 12), d, .07, .035, mat))

class Hall_(Hall):
    def __init__(h, sec, own=()):
        keep = CAR[sec]['colliders']; CAR[sec]['colliders'] = [c for c in keep if not c.get('ry')]
        try: super().__init__(sec, own)
        finally: CAR[sec]['colliders'] = keep; h.C = CAR[sec]
class MSet(SSet):
    wg = 1.2; glow = 5.0   # how brightly windows shine into a hall while it is baked, against a sky of 1
    def __init__(s, sec=None): super().__init__(sec); s.crypt, s.roof, s.pane = [], [], []
    def into(s, lst, f, small=True):
        """Whatever f adds goes to a piece of its own."""
        n, m = len(s.big), len(s.little); f(); lst += s.big[n:] + (s.little[m:] if small else []); del s.big[n:]
        if small: del s.little[m:]
    def split(s):
        L = CAR[s.sec]['size'][2]; n = 4 if L > 60 else 3; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static_', s.big), ('NS_detail_', s.little), ('soft_', s.soft), ('static_1', s.shell), ('static_2', s.crypt), ('static_3', s.roof)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; j = min(n - 1, max(0, int((z / L + .5) * n))); out.setdefault(f'{k}{j}', []).append(o)
        return sorted(out.items())
    def cutup(s):
        for k in ('big', 'crypt', 'roof', 'shell'): keep = s.big; s.big = getattr(s, k); super().cutup(); done = s.big; s.big = keep; setattr(s, k, done)
    def _bake(s, meshes, samples, passes):
        """The first bake is the sky's: then the panes that look inwards shine as well."""
        s.turn = getattr(s, 'turn', 0) + 1; m = bpy.data.materials.get(PANE); b = m and m.node_tree.nodes.get('Principled BSDF'); made = []; sc = bpy.context.scene
        if b and s.turn == 1:
            b.inputs['Alpha'].default_value = 0
            for at, a in s.pane: pass
        for at, a in (s.pane if s.turn == 1 else ()): l = bpy.data.lights.new('pane', 'POINT'); l.energy = a * s.glow; l.shadow_soft_size = min(.38, .2 + a * .01); o = bpy.data.objects.new('pane', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
        try: return super()._bake(meshes, samples, passes)
        finally: [bpy.data.objects.remove(o) for o in made]
    def baked(s):
        super().baked()
        for a, b in (('M_station_iron', 'M_minster_iron'),):
            m = bpy.data.materials.get(a)
            if m: m.name = b
    def export(s, path, **k):
        """Nothing that was made and never put anywhere may come along."""
        have = {o.name for l in (s.big, s.little, s.soft, s.shell, s.crypt, s.roof) for o in l} | {o.name for o, _, _ in s.nodes}; lost = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name not in have]; lost and print('[mkit] left over:', len(lost)); [bpy.data.objects.remove(o) for o in lost]; super().export(path, **k)
    def slabs(s):
        """What others draw and light has to go round: the floors of salt."""
        for t in CAR[s.sec]['stones']:
            if t['kind'] == 'slab': x0, y0, z0, x1, y1, z1 = t['box']; s.ghost.append((x0 + .01, x1 - .01, y0, y1 - .01, z0 + .01, z1 - .01))
