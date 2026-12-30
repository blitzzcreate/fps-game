"""The electric works' kit: clay, boards, brick and slate straight from the colliders of `cars10`, and what an electric works has on it: copper on porcelain, breaker posts, standpipes, cells, switchboards, transformers, lattice gantries, ricks, wind pumps.

It is the kit of the ice works (works/wkit.py, and under it cut/ckit.py) with other stuff under the same names: masonry on one grid (Hall), lots, rails and the bake come from there.
SSet.baked() writes the masks of src/convoy/stationmat.js: r sky that gets there, b working lamps (both square roots of a share), g worn edges, a the variant: variant(o, v), or the paint of M_station_iron (PAINTS below).
Bars: copper with its middle at COPPER over the floor of its bar, 3.36 where it goes overhead: src/convoy/current/glow.js lays its light round exactly that.
Everything stays inside its collider, or is thinner than a hand, or higher than a head. Wire on the fences lies in soft_<n>: no bullet stops on it.
Not made here (src/convoy/current draws it): floors of the pans, plates, knives and wheels, motors, shutters, the walkway, the earthing switch itself, the dial. Pillars: crystalart.js.
KIT_OUT=<folder> redirects the export. --fast: a coarse bake, --nobake: none.
"""
import os, sys, json; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../works'))
import wkit as wk; ck = wk.ck
ck.SIGNS = json.load(open(f'{HERE}/station_signs.json')); ck.CAR.update({c['id']: c for c in ck.LAYOUT['cars10']})
BRICK, STONE, CLAY, BOARD, SLATE, GRAVEL, CONC, THATCH, LENS = (f'M_station_{n}' for n in ('brick', 'stone', 'clay', 'board', 'slate', 'gravel', 'concrete', 'thatch', 'lens')); DECAL, GLASS = 'M_decal_e', 'M_decal_glass'
ck.ASHLAR, ck.FLAG, ck.OAK, ck.LIME, ck.SLATES, ck.SALT, ck.LENS, ck.DECAL, ck.MUD, ck.SACK = STONE, SLATE, BOARD, BRICK, SLATE, CLAY, LENS, DECAL, CLAY, 'M_c_rope'
wk.BRICK, wk.STONE, wk.FLAG, wk.TIMBER, wk.OAK, wk.ASHLAR, wk.LIME, wk.HOAR = BRICK, STONE, 'M_none', BOARD, BOARD, STONE, BRICK, CLAY; wk.LENS = LENS; wk.bar.__defaults__ = tuple(BOARD if v == 'M_works_timber' else v for v in wk.bar.__defaults__)
ck.MASS = {'quay', 'wall', 'bed', 'bank', 'stage', 'roof', 'blastwall'}; ck.SHADOW = {'cabin'}
ck.ALBEDO.update({BRICK: .3, STONE: .5, CLAY: .62, BOARD: .08, SLATE: .22, GRAVEL: .45, CONC: .5, THATCH: .35})
from wkit import *
STONE, BRICK, LENS, GLASS, DECAL = 'M_station_stone', 'M_station_brick', 'M_station_lens', 'M_decal_glass', 'M_decal_e'
#: the paints of the Cut under the names they have here, in the same slots
GLAZE, COPPER, GREY, RUBBER = 'M_c_blue', 'M_c_sack', 'M_c_cream', 'M_c_tar'
SD, VOLT = ck.LAYOUT['stationY'], ck.LAYOUT['volt']; wk.WD = SD; UP, OVER = .80, VOLT['over'] + .16; S = SD

def salt(o): return variant(o, .5)
def duck(o): return variant(o, .5)
def bare(o): return variant(o, .004)
def sticks(L, mat=IRON):
    """Straight pieces without ends in one mesh. L: [(from, to, thickness, or (across, along the vertical))]."""
    vs, fs = [], []
    for a, b, w in L:
        a, b = V3(*a), V3(*b); d = (b - a).normalized(); u = d.cross(V3(0, 1, 0) if abs(d.y) < .92 else V3(1, 0, 0)).normalized(); v = u.cross(d); p, q = (w, w) if not isinstance(w, tuple) else w; k = len(vs); c = [u * (p / 2) * i + v * (q / 2) * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; vs += [tuple(a + e) for e in c] + [tuple(b + e) for e in c]; fs += [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]
    o = mesh(vs, fs, mat, sharp=30); o.name = 'sticks'; return o
def lattice(a, b, w, h, step=.9, chord=.09, lace=.045, mat=GREY, phase=0):
    """A lattice girder or column from a to b: four chords, zigzag on its four sides, a frame at each end. w across, h in the vertical (for a column: along z)."""
    a, b = V3(*a), V3(*b); L = (b - a).length; d = (b - a).normalized(); u = d.cross(V3(0, 1, 0) if abs(d.y) < .92 else V3(0, 0, 1)).normalized(); v = u.cross(d); C = [u * i * (w - chord) / 2 + v * j * (h - chord) / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; n = max(2, round(L / step)); at = lambda k, c: tuple(a + d * (L * k / n) + C[c % 4]); out = []
    for c in range(4): out += [(tuple(a + C[c]), tuple(b + C[c]), chord)]
    for c in range(4):
        for k in range(n): out.append((at(k, c), at(k + 1, c + 1), lace) if (k + c + phase) % 2 else (at(k, c + 1), at(k + 1, c), lace))
        for k in (0, n): out.append((at(k, c), at(k, c + 1), lace * 1.5))
    return sticks(out, mat)

# ── porcelain and copper
def stud(at, r=.016, h=.016, mat=IRON):
    x, y, z = at; return rbox(x - r, x + r, y - .002, y + h, z - r, z + r, mat, 0)
def insulator(at, h=.30, r=.115, skirts=2, mat=GLAZE, axis='y', v=8, cap=True):
    """Brown-glazed porcelain with its skirts, standing (h > 0) or hanging (h < 0) from `at`."""
    g = 1 if h > 0 else -1; h = abs(h); p = [(r * .62, 0)]
    for i in range(skirts): y = h * (.10 + .74 * i / skirts); e = h * .74 / skirts; p += [(r * .52, y), (r * (1 - .10 * i), y + e * .26), (r * (.92 - .10 * i), y + e * .48)]
    p += [(r * .44, h * .86), (r * .42, h)] + ([(0, h)] if cap else []); return hp.lathe(p if g > 0 else p, at=at, rot=(0, 0, 0) if g > 0 else (180, 0, 0), axis=axis, mat=mat, verts=v, edge_angle=50)
def istring(a, b, n=None, r=.13, v=8):
    """A string of cap-and-pin discs between two points."""
    a, b = V3(*a), V3(*b); L = (b - a).length; n = n or max(2, round(L / .17)); p = [(.02, 0)]
    for i in range(n): y = L * (i + .12) / n; e = L / n; p += [(.045, y + e * .08), (r, y + e * .46), (r * .92, y + e * .56), (.04, y + e * .64)]
    p += [(.02, L)]; return hp.between(tuple(a), tuple(b), lambda l: hp.lathe([(x, y - l / 2) for x, y in p], mat=GLAZE, verts=v, edge_angle=50))
def ground_runs(b):
    """The pieces of a bar that stand on the floor, joined, and those that go overhead."""
    out, up, run = [], [], None
    for i, (p, q) in enumerate(zip(b['pts'], b['pts'][1:])):
        if i in b.get('over', ()): up.append((p, q)); run = None
        else:
            if run is None: run = [p]; out.append(run)
            run.append(q)
    return out, up
def mains(s, sec, base='timber', skip=()):
    """Every bar of a section, its breaker posts and what holds it up."""
    for b in CAR[sec]['bars']:
        y = b['y'] - VOLT['up']; q = random.Random(b['id']); lo, up = ground_runs(b); base_ = 'slate' if y > SD + 1 else base
        for run in lo:
            P = [(x, y + UP, z) for x, z in run]; s.add(ck.tube([P[0], *P[1:-1], P[-1]], .072, COPPER, 10, fillet=.16, caps=True))
            for (x0, z0), (x1, z1) in zip(run, run[1:]):
                L = math.hypot(x1 - x0, z1 - z0); X = abs(x1 - x0) > abs(z1 - z0); a, c = (sorted((x0, x1)) if X else sorted((z0, z1))); m = z0 if X else x0; B = lambda u0, u1, v0, v1, w, mat, bev=0, g=0: rbox(*((u0, u1, v0, v1, m - w, m + w) if X else (m - w, m + w, v0, v1, u0, u1)), mat, bev, grid=g); pt = lambda u, h_: (u, h_, m) if X else (m, h_, u)
                if base_ == 'timber': s.add(ck.oak(*((a - .12, c + .12, y + .06, y + .40, m - .11, m + .11) if X else (m - .11, m + .11, y + .06, y + .40, a - .12, c + .12)), g=1.1), [bare(ck.oak(*((u - .09, u + .09, y, y + .07, m - .16, m + .16) if X else (m - .16, m + .16, y, y + .07, u - .09, u + .09)), bevel=0)) for u in np.linspace(a + .1, c - .1, max(2, round(L / 1.6)))])
                elif base_ == 'slate': s.add(variant(B(a - .13, c + .13, y, y + .42, .13, SLATE, .012, 1.1), .75))
                else: s.add(B(a - .14, c + .14, y, y + .16, .16, CONC, 0, 1.2), B(a - .12, c + .12, y + .16, y + .42, .12, CONC, .012, 1.2))
                n = max(2, round(L / 1.05) + 1); top = y + (.40 if base_ == 'timber' else .42)
                for u in np.linspace(a + .06, c - .06, n): s.add(insulator(pt(u, top), .31, .125)); s.small(B(u - .035, u + .035, y + UP - .10, y + UP + .085, .092, IRON, .008))
                for u in np.linspace(a + .5, c - .5, max(1, round(L / 2.6))): s.small(B(u - .11, u + .11, y + UP - .085, y + UP + .088, .086, COPPER, .01)); s.small([stud(pt(u + e, y + UP + .088), .014, .014, BRASS) for e in (-.06, .06)])
        for (x0, z0), (x1, z1) in up:
            X = abs(x1 - x0) > abs(z1 - z0); L = math.hypot(x1 - x0, z1 - z0); d = ((x1 - x0) / L, (z1 - z0) / L); H = y + OVER; T = H + .34; pt = lambda t, h_, e=0: (x0 + d[0] * t - d[1] * e, h_, z0 + d[1] * t + d[0] * e)
            s.add(ck.tube([pt(0, y + UP), pt(0, H), pt(L, H), pt(L, y + UP)], .068, COPPER, 9, fillet=.22)); beam = (pt(.02, T), pt(L - .02, T)); s.add(bar(*beam, .13, .19, BOARD, grid=1.4))
            for t, g in ((0, 1), (L, -1)):   # the mast that carries it, inside the end of the bar on the ground
                s.add(sticks([(pt(t - g * .12, y), pt(t - g * .12, T + .95), .10)], BLACK), sticks([(pt(t - g * .10, T + .90), pt(t + g * L * .34, T + .08), .022)], IRON)); s.small([rbox(*(lambda c: (c[0] - .07, c[0] + .07, h_ - .03, h_ + .03, c[2] - .07, c[2] + .07))(pt(t - g * .07, 0)), IRON, 0) for h_ in (y + 1.4, y + 2.5)]); s.add([hp.lathe([(.075, -.07), (.13, -.05), (.12, .0), (.13, .05), (.075, .07)], at=pt(t, h_), mat=GLAZE, verts=10) for h_ in (y + 1.4, y + 2.5)])
            for t in np.linspace(.6, L - .6, max(2, round(L / 1.7))): s.add(insulator(pt(t, T - .09), -.185, .095, 1)); s.small(sticks([(pt(t, T - .27), pt(t, H - .06), .05)], IRON))
def lantern(s, h, m, i, watt=260, fix=None, size=1.5):
    """A lantern under an enamel shade. fix: ('hang', y), ('wall', (dx, dz), reach), ('arm', (x, z)) a mast beside it, None."""
    x, y, z = m['p']; s.add(hp.lathe([(0, .26), (.05, .25), (.07, .16), (.26, .07), (.31, .0), (.295, .0), (.24, .05), (.05, .11)], at=(x, y, z), mat=GREEN, verts=14), hp.sphere(.10, at=(x, y - .01, z), scale=(1, 1.25, 1), mat=LENS, seg=10, rings=6)); s.small([hp.tube([(x + math.cos(t) * .14, y + .03, z + math.sin(t) * .14), (x + math.cos(t) * .12, y - .13, z + math.sin(t) * .12), (x, y - .17, z)], .007, IRON, 3) for t in (0, 1.571, 3.142, 4.712)])
    s.light((x, y - .15, z), 'white', name=f'lamp_{i}', size=size, intensity=.8, watt=watt)
    if not fix: return
    if fix[0] == 'hang': s.add(ck.tube([(x, y + .24, z), (x, fix[1], z)], .016, IRON, 5))
    elif fix[0] == 'wall': (a, b), d = fix[1:]; s.add(ck.tube([(x, y + .24, z), (x, y + .42, z), (x + a * d, y + .42, z + b * d)], .024, IRON, 6, fillet=.1), sticks([((x + a * d * .4, y + .42, z + b * d * .4), (x + a * d, y + .05, z + b * d), .022)], IRON), rbox(*sorted((x + a * d - (.07 if b else 0), x + a * (d - .03) + (.07 if b else 0))), y - .05, y + .55, *sorted((z + b * d - (.07 if a else 0), z + b * (d - .03) + (.07 if a else 0))), IRON, 0))
    elif fix[0] == 'arm': (px, pz), y0 = fix[1:]; s.add(ck.tube([(px, y0, pz), (px, y + .50, pz), (x, y + .50, z), (x, y + .24, z)], .026, IRON, 6, fillet=.12))
def breakers(s, h, sec, lamps, watt=220):
    """Posts of tarred baulks with a cap and a strap that goes over to their bar. The plate and its knife are the hazards'. lamps: markers by place; one that hangs over a post hangs on its mast."""
    used = {}
    for c in CAR[sec]['colliders']:
        if c['kind'] != 'post': continue
        x0, x1, y0, y1, z0, z1 = ext(c); x, z = (x0 + x1) / 2, (z0 + z1) / 2; b = next(b for b in CAR[sec]['bars'] if b['id'] == c['bar']); s.add([ck.oak(*sorted((x + i * .008, x + i * .235)), y0, y1 - .05, *sorted((z + j * .008, z + j * .235)), bevel=.014) for i in (-1, 1) for j in (-1, 1)], [rbox(x0, x1, y0 + v, y0 + v + .09, z0, z1, IRON, .008) for v in (.16, .88)], rbox(x0 - .02, x1 + .02, y1 - .05, y1, z0 - .02, z1 + .02, LEAD, .012), salt(kit.salt_heap(x, y0 - .02, z, .52, .50, .12, n=11, mat=CLAY)))
        px, pz = min(((px, pz) for px, pz in ((min(max(x, min(p[0], q[0])), max(p[0], q[0])), min(max(z, min(p[1], q[1])), max(p[1], q[1]))) for p, q in zip(b['pts'], b['pts'][1:]))), key=lambda p: math.hypot(p[0] - x, p[1] - z)); L = math.hypot(px - x, pz - z); d = ((px - x) / L, (pz - z) / L); X = abs(d[0]) > abs(d[1])
        a, e = ((x + d[0] * .24, z), (px - d[0] * .10, z)) if X else ((x, z + d[1] * .24), (x, pz - d[1] * .10)); u = sorted((a[0], e[0])) if X else (x - .09, x + .09); w = (z - .09, z + .09) if X else sorted((a[1], e[1])); L > .5 and s.add(rbox(*u, y0, y0 + .035, *w, BLACK, 0, grid=1), rbox(*((*u, y0 + .035, y0 + .055, z - .035, z + .035) if X else (x - .035, x + .035, y0 + .035, y0 + .055, *w)), COPPER, 0, grid=1))
        near = [(i, m) for i, m in lamps if math.hypot(m['p'][0] - x, m['p'][2] - z) < .5 and i not in used]
        if near: i, m = near[0]; used[i] = 1; mx, mz = x - d[0] * .19, z - d[1] * .19; lantern(s, h, m, i, watt, ('arm', (mx, mz), y1)); s.add(sticks([((mx, y1, mz), (mx, y1 + 1.12, mz), .07)], BLACK)); used[c['name']] = (mx, y1 + 1.05, mz)
    return used
def standpipes(s, sec):
    """Riveted iron, a flange to stand on, a dome, and a spout over the pan. Plate and wheel are the hazards'."""
    for w in CAR[sec]['pipes']:
        x, z = w['at']; b = next(p['box'] for p in CAR[sec]['pans'] if p['id'] == w['pan']); tx, tz = min(max(x, b[0] + 1), b[2] - 1), min(max(z, b[1] + 1), b[3] - 1); L = math.hypot(tx - x, tz - z); d = (0, math.copysign(1, tz - z)) if (z < b[1] or z > b[3]) else (math.copysign(1, tx - x), 0); y = SD
        s.add(hp.lathe([(.30, 0), (.30, .05), (.235, .055), (.235, .70), (.262, .705), (.262, .78), (.235, .785), (.235, 1.98), (.262, 1.985), (.262, 2.07), (.235, 2.075), (.21, 2.22), (.13, 2.33), (.06, 2.36), (.06, 2.42), (0, 2.42)], at=(x, y, z), mat=GREY, verts=18))
        s.small([hp.sphere(.016, at=(x + math.cos(a) * r, y + v, z + math.sin(a) * r), mat=GREY, seg=5, rings=3) for v, r in ((.742, .262), (2.028, .262)) for a in np.linspace(0, math.tau, 13)[:-1]], [stud((x + math.cos(a) * .27, y + .05, z + math.sin(a) * .27), .02, .022) for a in np.linspace(.3, math.tau + .3, 9)[:-1]])
        s.add(ck.tube([(x, y + 2.26, z), (x + d[0] * .55, y + 2.32, z + d[1] * .55), (x + d[0] * .80, y + 2.30, z + d[1] * .80), (x + d[0] * .80, y + 2.10, z + d[1] * .80)], .075, GREY, 10, fillet=.10), hp.lathe([(.075, 0), (.10, .0), (.10, .05), (.078, .055)], at=(x + d[0] * .80, y + 2.07, z + d[1] * .80), mat=IRON, verts=12), salt(kit.salt_heap(x, y - .02, z, .62, .6, .10, n=11, mat=CLAY)))

# ── on the ground
def duckboards(s, c, seed=None):
    """A walk of tarred planks on three bearers; nothing on any floor is darker."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; a, b, lo, hi = (x0, x1, z0, z1) if X else (z0, z1, x0, x1); n = round((b - a) / .25); q = random.Random(c['name']); d = (b - a) / n; R = lambda u0, u1, v0, v1, w0, w1, **k: ck.oak(*((u0, u1, v0, v1, w0, w1) if X else (w0, w1, v0, v1, u0, u1)), **k)
    for i in range(n): t = q.uniform(0, .008); s.add(duck(R(a + d * i + .007, a + d * (i + 1) - .007, y1 - .05, y1 - t, lo + q.uniform(0, .025), hi - q.uniform(0, .025), bevel=0)))
    s.add([duck(R(a + .02, b - .02, y0 + .05, y1 - .05, w - .05, w + .05, g=1.6)) for w in (lo + .10, (lo + hi) / 2, hi - .10)], [duck(R(u - .07, u + .07, y0, y0 + .06, lo + .02, hi - .02, bevel=0)) for u in np.linspace(a + .2, b - .2, max(2, round((b - a) / 1.7)))])
def panframe(s, h, box, mat='board', y=SD, crust=1.0, seed=0, skip=()):
    """Round a pan: a board on edge let into the bank (or a rim of slate, or a kerb), and the salt that has come over it. Never inside the pan."""
    x0, z0, x1, z1 = box; q = random.Random(str(box) + str(seed))
    for ax, at, n, a, b in (('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1)):
        P = Side(ax, at, n)
        if (ax, at) in skip: continue
        if mat == 'board': s.add(P.box(a - .1, b + .1, 0, .10, y - .06, y + .035, BOARD, 0, 1.3))
        elif mat == 'slate': s.add(variant(P.box(a - .16, b + .16, 0, .16, y - .06, y + .022, SLATE, 0, 1.2), .75))
        else: s.add(P.box(a - .14, b + .14, 0, .14, y - .06, y + .03, CONC, 0, 1.2))
        for i in range(int((b - a) * .6 * crust)):
            L, w = q.uniform(.2, .8), q.uniform(.07, .26); u = q.uniform(a + .4, b - .4); o = w * .97; n_ = 10; k0 = y + (.038 if mat == 'board' else .031); c = P(u, o, k0 + .010); vs = [c]; ph = q.uniform(0, 6)
            if not h.solid(c[0], y - .1, c[2]): continue
            for ring, yy in ((.62, k0 + .004), (1.0, y - .004)):
                for t in np.linspace(0, math.tau, n_ + 1)[:-1]: k = ring * (.80 + .12 * math.sin(3 * t + ph) + .08 * math.sin(7 * t + ph * 2)); vs.append(P(u + math.cos(t) * L * k, o + math.sin(t) * w * k, yy))
            f = lambda i: i % n_; o_ = mesh(vs, [(0, 1 + f(j + 1), 1 + j) for j in range(n_)] + [(1 + j, 1 + f(j + 1), 1 + n_ + f(j + 1), 1 + n_ + j) for j in range(n_)], CLAY, sharp=170, fix=True); s.add(salt(o_))
def heaps(s, sec, n, rects, seed=5):
    """Salt the wind has laid along the foot of walls: (x0, x1, z0, z1, y)."""
    q = random.Random(seed)
    for _ in range(n):
        x0, x1, z0, z1, y = q.choice(rects); x, z = q.uniform(x0, x1), q.uniform(z0, z1)
        if not stands(sec, x, z, y, .5): s.small(salt(kit.salt_heap(x, y - .02, z, *((.5, q.uniform(.9, 2.2)) if x1 - x0 < z1 - z0 else (q.uniform(.9, 2.2), .5)), q.uniform(.08, .22), n=15, rough=.2, mat=CLAY)))
def rick(s, c, seed=0):
    """Salt under thatch: a stack of cut blocks weathered round, four slopes of reed on it, weights over the ridge."""
    x0, x1, y0, y1, z0, z1 = ext(c); q = random.Random(c['name']); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; W, D = (x1 - x0) / 2, (z1 - z0) / 2; e = y0 + 1.42; n = 5
    In = [.05 + .042 * i + q.uniform(-.02, .02) for i in range(5)]
    def side(P, a, b):   # five courses of cut blocks, each a little further in than the one below; the joints are the shader's (v runs from the foot)
        m, k = max(3, round((b - a) / .6)), 5; H = e - y0 + .1; Y = [v for i in range(k) for v in (i / k + .004, (i + 1) / k - .012)]; vs = [P(a + n_ + (b - a - 2 * n_) * u / m, -n_, y0 + H * v) for v in Y for n_ in (In[int(v * k)],) for u in range(m + 1)]; uv = [(a + (b - a) * u / m, 1 + H * v) for v in Y for u in range(m + 1)]; I = lambda i, j: j * (m + 1) + i; fs = [(I(i, j), I(i + 1, j), I(i + 1, j + 1), I(i, j + 1)) for j in range(len(Y) - 1) for i in range(m)]; s.add(salt(ck.skit.uvmesh(vs, fs if (P.n > 0) == (P.axis == 'z') else [f[::-1] for f in fs], uv, CLAY, 30)))
    for P, a, b in ((Side('x', x0, -1), z0, z1), (Side('x', x1, 1), z0, z1), (Side('z', z0, -1), x0, x1), (Side('z', z1, 1), x0, x1)): side(P, a, b)
    r = min(W, D) * .30; X = W >= D; top = y1 - .02; rx, rz = (W - D + r, .05) if X else (.05, D - W + r); E = [(cx - W, cz - D), (cx + W, cz - D), (cx + W, cz + D), (cx - W, cz + D)]; R_ = [(cx - rx, cz - rz), (cx + rx, cz - rz), (cx + rx, cz + rz), (cx - rx, cz + rz)]
    for i in range(4):   # a slope: eave to ridge, sagging, its lower edge a hand thick and ragged
        a, b, c1, d1 = E[i], E[(i + 1) % 4], R_[(i + 1) % 4], R_[i]; L = math.hypot(b[0] - a[0], b[1] - a[1]); m = max(4, round(L / .45)); up = math.hypot(top - e, min(W, D)); ph = q.uniform(0, 6)
        f = lambda u, v, a=a, b=b, c1=c1, d1=d1, ph=ph: (lambda k: ((a[0] + (b[0] - a[0]) * u) * (1 - k) + (d1[0] + (c1[0] - d1[0]) * u) * k, e + (top - e) * v - .09 * math.sin(math.pi * v) + .02 * math.sin(u * 14 + ph) * (1 - v) + (.03 * math.sin(v * 12.5) if v else 0), (a[1] + (b[1] - a[1]) * u) * (1 - k) + (d1[1] + (c1[1] - d1[1]) * u) * k))(v)
        s.add(ck.grid(f, m, 5, THATCH, lambda u, v, L=L, up=up: (u * L, -v * up), flip=True)); s.add(ck.grid(lambda u, v, f=f: (lambda p, o: (p[0] + (cx - p[0]) * .18 * v, p[1] - .15 * math.sin(v * 1.57) - .02 * math.sin(u * 23) * v, p[2] + (cz - p[2]) * .18 * v))(f(u, 0), 0), m, 2, THATCH, lambda u, v, L=L: (u * L, v * .3)))
    s.add(ck.tube([(cx - rx - .1, top + .03, cz - rz * 0), (cx + rx + .1, top + .03, cz)] if X else [(cx, top + .03, cz - rz - .1), (cx, top + .03, cz + rz + .1)], .09, 'M_c_rope', 7, caps=True)); s.small([ck.tube([(cx + (u if X else g * W * .97), e + .12, cz + (g * D * .97 if X else u)), (cx + (u if X else 0), top + .13, cz + (0 if X else u))], .014, ROPE, 4) for u in np.linspace(-max(rx, rz) * .8, max(rx, rz) * .8, 3) for g in (-1, 1)]); s.add([salt(kit.salt_heap(cx + a, y0 - .02, cz + b, *r_, .24, n=12, mat=CLAY)) for a, b, r_ in ((0, D - .05, (W * .8, .42)), (0, -D + .05, (W * .7, .40)), (W - .05, 0, (.42, D * .7)), (-W + .05, 0, (.40, D * .8)))])
def windpump(s, c, i, turn=(0, 0, 1), rate=.7):
    """A boarded tower on four raking legs, a cap, four canvas sails and the rod that goes down to its pump. FLY_mill_<i> turns about `turn` (z or x)."""
    x0, x1, y0, y1, z0, z1 = ext(c); x, z = (x0 + x1) / 2, (z0 + z1) / 2; H = y1 - y0; W = .86; n = 9; q = random.Random(i); ax = 'z' if turn[2] else 'x'; g = turn[2] or turn[0]
    w = lambda v: W - (W - .42) * v; ring = lambda v: [(x + a * w(v), y0 + H * .90 * v, z + b * w(v)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(4):   # boards, lapped, leaning in with the legs
        for j in range(n):
            t0, t1 = j / n + .004, (j + 1) / n - .004; o = .012 * (j % 2); a0, b0 = V3(*ring(.0)[k]), V3(*ring(.0)[(k + 1) % 4]); a1, b1 = V3(*ring(1)[k]), V3(*ring(1)[(k + 1) % 4]); N0 = V3(*[(0, 0, -1), (1, 0, 0), (0, 0, 1), (-1, 0, 0)][k]); N_ = N0 * o; Q = [a0.lerp(b0, t0) + N_, a0.lerp(b0, t1) + N_, a1.lerp(b1, t1) + N_, a1.lerp(b1, t0) + N_]; m = 5; pts = [[tuple(Q[0].lerp(Q[3], v / m)), tuple(Q[1].lerp(Q[2], v / m))] for v in range(m + 1)]; o_ = ck.skit.uvmesh([p for r in pts for p in r], [(2 * v, 2 * v + 1, 2 * v + 3, 2 * v + 2) if (Q[1] - Q[0]).cross(Q[3] - Q[0]).dot(N0) > 0 else (2 * v + 2, 2 * v + 3, 2 * v + 1, 2 * v) for v in range(m)], [(((j * .19 + k) if e == 0 else (j * .19 + k + .19)), H * .9 * v / m) for v in range(m + 1) for e in (0, 1)], BOARD); s.add(variant(o_, 1 if q.random() > .1 else .004))
    s.add(sticks([(ring(0)[k], ring(1)[k], .15) for k in range(4)], 'M_c_tar')); [s.add(sticks([(ring(v)[k], ring(v)[(k + 1) % 4], (.10, .13)) for k in range(4)], 'M_c_tar')) for v in (.03, .36, .70, .985)]
    cy = y0 + H * .90; s.add(ck.oak(x - .62, x + .62, cy, cy + .10, z - .62, z + .62), [ck.oak(*((x - .50, x + .50, cy + .10, cy + .62, *sorted((z + e * .40, z + e * .48))) if ax == 'z' else (*sorted((x + e * .40, x + e * .48)), cy + .10, cy + .62, z - .50, z + .50))) for e in (-1, 1)], bar((x, cy + .62, z - .7) if ax == 'x' else (x - .7, cy + .62, z), (x, cy + .62, z + .7) if ax == 'x' else (x + .7, cy + .62, z), .95, .06)); hub = (x, cy + .36, z + g * .92) if ax == 'z' else (x + g * .92, cy + .36, z); s.add(ck.tube([(x, cy + .36, z), hub], .07, IRON, 8), hp.torus(.30, .035, at=(x, cy + .36, z), axis=ax, mat=IRON, seg=16, sides=5)); s.add(ck.tube([(x + .45, y0, z), (x + .45, y0 + .5, z)], .09, IRON, 8))
    R, objs = 2.35, []   # the sails: a stock, a lattice of battens, canvas over half of it, furled at the tip on one
    for k in range(4):
        a = math.radians(90 * k + 20); d, e = V3(math.cos(a), math.sin(a), 0), V3(-math.sin(a), math.cos(a), 0); f = lambda r, t, o=0.0: tuple(d * r + e * t + V3(0, 0, o)); objs.append(bar(f(.0, 0), f(R, 0), .08, .08)); objs.append(sticks([(f(r, -.04), f(r, .62, -.10), .028) for r in np.linspace(.55, R - .04, 6)] + [(f(.55, t, -.16 * t), f(R - .04, t, -.16 * t), .028) for t in (.31, .62)], 'M_c_tar')); r1 = R - .08 if k != 2 else R * .62
        cl = ck.grid(lambda u, v: f(.55 + (r1 - .55) * u, .03 + .58 * v, -.16 * (.03 + .58 * v) + .02 + .10 * math.sin(math.pi * u) * math.sin(math.pi * v)), 6, 3, THATCH, lambda u, v: (u * 1.8, v * .6)); objs.append(variant(cl, .004)); cl2 = ck.grid(lambda u, v: f(.55 + (r1 - .55) * u, .03 + .58 * v, -.16 * (.03 + .58 * v) + .012 + .10 * math.sin(math.pi * u) * math.sin(math.pi * v)), 6, 3, THATCH, lambda u, v: (u * 1.8, v * .6), flip=True); objs.append(variant(cl2, .004))
        if k == 2: objs.append(hp.between(f(r1, .0, .02), f(r1, .62, -.08), lambda L: variant(hp.cyl(.07, L, mat=THATCH, verts=7, bevel=0), .004)))
    objs.append(hp.cyl(.15, .22, at=(0, 0, 0), axis='z', mat=IRON, verts=12, bevel=.02)); hp.move(hp.flat(objs), at=hub, rot=(0, 0 if ax == 'z' and g > 0 else 180 if ax == 'z' else 90 * g, 0)); s.node(f'FLY_mill_{i}', hp.flat(objs), hub, own=True, rate=rate * g, axis=ax)
def backing(s, P, a, b, y0, y1, d=-.02):
    """What lies behind a row of boards: seen through the gaps, and from afar instead of them."""
    A, Y = lines_(a, b, (), 1.5), lines_(y0, y1, (), 1.5); s.add(sheet([([P(u, d, v), P(w, d, v), P(w, d, t), P(u, d, t)], P.N) for u, w in zip(A, A[1:]) for v, t in zip(Y, Y[1:])], BOARD, 'backing'))
def palings(s, c, inner, wires=None, mat=BOARD, cap=True, seed=1):
    """Tarred boards on the inner face of a fence, a rail along them, a plank on top; over it posts with wire on porcelain knobs (soft). inner: (axis, at, n)."""
    P = Side(*inner); x0, x1, y0, y1, z0, z1 = ext(c); a, b = (z0, z1) if P.axis == 'x' else (x0, x1); wk.boards(s, P, a, b, SD, y1 - .06, d=-.03, step=.29, new=0, seed=seed); backing(s, P, a, b, SD, y1 - .06); s.add(P.box(a, b, -.01, .035, SD + .62, SD + .74, BOARD, 0, 1.4)); cap and s.add(P.box(a, b, -.34, .05, y1 - .07, y1, BOARD, 0, 1.4))
    if wires:
        w0, w1, v0, v1, u0, u1 = ext(wires); m = (w0 + w1) / 2 if P.axis == 'x' else (u0 + u1) / 2; pt = lambda u, y, o=0: (m + o, y, u) if P.axis == 'x' else (u, y, m + o); n = max(1, round((b - a) / 3.2)); L = [a + .08 + (b - a - .16) * i / n for i in range(n + 1)]; s.soft.append(sticks([(pt(u, v0 - .3), pt(u, v1), .085) for u in L], 'M_c_tar')); ys = [v0 + .30 + (v1 - v0 - .40) * k / 5 for k in range(6)]; s.soft.append(sticks([(pt(u, y - .02 * (k % 2), P.n * .06), pt(v, y, P.n * .06), .012) for k, y in enumerate(ys) for u, v in zip(L, L[1:])], IRON)); s.soft.append(hp.setmat(sticks([(pt(u, y - .035, P.n * .06), pt(u, y + .035, P.n * .06), .05) for u in L for y in ys], GLAZE), GLAZE))
def lots(s, c):
    """ckit's lot(). Sacks are dear, and nobody would leave them under a roof that drips."""
    lot(s, c, None if s.sec in ('panfield', 'beds') else random.Random(s.sec + c['name']).choice(('crate', 'crate', 'chest')))

# ── the house
def piers(s, P, a, b, y0, y1, step=5.4, w=.7, d=.14, skip=(), v=1, dado=1.3, clear=(), cap=True):
    """Brick piers, a dado of blue engineering brick, a corbelled course and a coping of stone."""
    L = b - a; k = max(1, round(L / step)); free = lambda u0, u1, S_: not any(p < u1 and q > u0 for p, q in S_); g = 1.3
    for i in range(k + 1):
        u = a + L * i / k; u0, u1 = max(a, u - w / 2), min(b, u + w / 2)
        if free(u0 - .1, u1 + .1, [*skip, *clear]): s.add(variant(P.box(u0, u1, -.01, d, y0, y1 - .36, BRICK, 0, g), v), variant(P.box(u0 - .05, u1 + .05, -.01, d + .05, y0, y0 + dado, BRICK, .01, g), .5), second(P.box(u0 - .07, u1 + .07, -.01, d + .07, y0 + dado, y0 + dado + .10, STONE, .015)))
    cuts = sorted([a, b, *[min(b, max(a, q)) for p in skip for q in p]])
    for u0, u1 in zip(cuts, cuts[1:]):
        if u1 - u0 > .2 and free(u0 + .05, u1 - .05, skip): dado and s.add(variant(P.box(u0, u1, 0, .05, y0, y0 + dado, BRICK, 0, g), .5), second(P.box(u0, u1, 0, .07, y0 + dado, y0 + dado + .07, STONE, 0, 1.6)))
    s.add([variant(P.box(a, b, 0, .05 * (j + 1), y1 - .36 + .1 * j, y1 - .26 + .1 * j, BRICK, 0, 1.8), v) for j in range(3)])
    cap and s.add(second(P.box(a, b, -.3, .20, y1 - .06, y1 + .07, STONE, 0, 1.6)))
def windowbay(s, P, a, y, w=1.6, h=2.6, lit=False, bars=4):
    """wkit's archwin without its icicles."""
    keep, wk.icicles = wk.icicles, lambda *_, **k: None
    try: wk.archwin(s, P, a, y, w, h, lit=lit, bars=bars)
    finally: wk.icicles = keep
def gatehood(s, x, z, n, ytop, w=2.75, y1=None, title=None, H=.62):
    """The gable over a gate: the door goes up into it. z: inner face of the wall, n: the side one sees it from."""
    y1 = y1 or SD + 6.75; P = Side('z', z, n); d = .6
    for sg, zz in ((1, z), (-1, z - n * d)): F = Side('z', zz, n * sg); s.add(variant(sheet([([F(x - w, 0, ytop), F(x + w, 0, ytop), F(x + w, 0, y1 - .5), F(x - w, 0, y1 - .5)], F.N), ([F(x - w, 0, y1 - .5), F(x + w, 0, y1 - .5), F(x + w * .5, 0, y1), F(x - w * .5, 0, y1)], F.N)], BRICK, 'wall'), 1))
    s.add([variant(sheet([([(x + g * w, ytop, z), (x + g * w, ytop, z - n * d), (x + g * w, y1 - .5, z - n * d), (x + g * w, y1 - .5, z)], (g, 0, 0))], BRICK, 'wall'), 1) for g in (-1, 1)]); C = [(x - w - .1, y1 - .5), (x - w * .5, y1 + .02), (x + w * .5, y1 + .02), (x + w + .1, y1 - .5)]; s.add([second(bar((a[0], a[1], z - n * d / 2), (b[0], b[1], z - n * d / 2), d + .24, .13, STONE, grid=1.2)) for a, b in zip(C, C[1:])]); s.add([variant(P.box(*sorted((x + g * w, x + g * (w - .5))), 0, .10, ytop, y1 - .55, BRICK, 0, 1.2), 1) for g in (-1, 1)])
    title and board(s, title, P(x, 0, ytop + (y1 - .5 - ytop) / 2 + .1), P.N, H, .13)
def gateway(s, x, z, n, w=2.2, h=3.2, y=SD): ck.gateway(s, x, y, z, n, w=w, h=h)
def gate(s, c): ck.sliding(s, c, None)
def slatesteps(s, c, rails=True):
    """Slate treads on two iron stringers, open underneath as the collider is, a handrail on the free side."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .18); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; s.add(variant(rbox(x0 + .06, x1 - .06, y - .055, y, *sorted((z - g * .03, z + dz)), SLATE, .008), .75)); s.small(rbox(x0 + .06, x1 - .06, y - .056, y + .003, *sorted((z - g * .036, z - g * .012)), BRASS, 0))
    s.add([bar((x, ya - .08, za), (x, yb - .08, zb), .05, .26, IRON) for x in (x0 + .03, x1 - .03)]); rails and [wk.railing(s, (x, ya, za), (x, yb, zb), .95, IRON) for x in (x0 + .03, x1 - .03)]
def cell(s, c):
    """An electrolysis cell: a trough of slate slabs held by iron rods, black liquor in it, carbon and copper hanging in that from bars across, a busbar on porcelain along either rim."""
    x0, x1, y0, y1, z0, z1 = ext(c); t = .11; q = random.Random(c['name']); n = max(1, round((z1 - z0) / 1.5)); T = y1 - .13; d = (z1 - z0) / n; sl = lambda *e, bev=.012, g=.9: variant(rbox(*e, SLATE, bev, grid=g), .75)
    s.add([sl(*sorted((x, x + g * t)), y0 + .10, T, z0 + d * k + .004, z0 + d * (k + 1) - .004) for x, g in ((x0, 1), (x1, -1)) for k in range(n)], [sl(x0 + t, x1 - t, y0 + .10, T, *sorted((z, z + g * t))) for z, g in ((z0, 1), (z1, -1))], sl(x0 + .10, x1 - .10, y0, y0 + .12, z0 + .10, z1 - .10, bev=0))
    s.add([rbox(x0 - .012, x1 + .012, y0 + v, y0 + v + .05, z - .025, z + .025, IRON, 0) for z in [z0 + d * k for k in range(1, n)] + [z0 + .16, z1 - .16] for v in (.18,)], [rbox(*sorted((x, x + g * .022)), y0 + .05, T + .01, z - .03, z + .03, IRON, 0) for z in [z0 + d * k for k in range(1, n)] + [z0 + .16, z1 - .16] for x, g in ((x0, -1), (x1, 1))])
    yl = T - .10; s.add(variant(sheet([([(x0 + t, yl, z0 + t + (z1 - z0 - 2 * t) * i / 3), (x1 - t, yl, z0 + t + (z1 - z0 - 2 * t) * i / 3), (x1 - t, yl, z0 + t + (z1 - z0 - 2 * t) * (i + 1) / 3), (x0 + t, yl, z0 + t + (z1 - z0 - 2 * t) * (i + 1) / 3)], (0, 1, 0)) for i in range(3)], LENS, 'liquor'), .5)); m = max(4, round((z1 - z0 - .3) / .25)); Z = np.linspace(z0 + .24, z1 - .24, m)
    s.add([rbox(x0 + .30, x1 - .30, yl - .06, y1 - .085, z - .028, z + .028, TAR if i % 2 else IRON, 0) for i, z in enumerate(Z)], sticks([((x0 + .10, y1 - .065, z), (x1 - .10, y1 - .065, z), (.05, .035)) for z in Z], COPPER), [rbox(*sorted((x + g * .03, x + g * .13)), y1 - .10, y1 - .045, z0 + .05, z1 - .05, COPPER, .008, grid=1.2) for x, g in ((x0, 1), (x1, -1))], [rbox(*sorted((x + g * .035, x + g * .125)), T, y1 - .10, z - .05, z + .05, GLAZE, .01) for x, g in ((x0, 1), (x1, -1)) for z in np.linspace(z0 + .15, z1 - .15, max(2, round((z1 - z0) / .9)))]); s.small([stud((x + g * .08, y1 - .045, z), .013, .014, BRASS) for x, g in ((x0, 1), (x1, -1)) for z in Z[::2]])
    s.add([salt(kit.salt_heap(x, y0 - .02, q.uniform(z0 + .4, z1 - .4), .26, q.uniform(.4, .9), q.uniform(.08, .2), n=10, mat=CLAY)) for x in (x0, x1)])
def switchboard(s, c, P, free=None, seed=1, clocks=True):
    """Marble in an iron frame: knife switches in rows, moving-coil meters over them, pilot lamps, copper up to the wall. P: the face one reads. free: (a, b) that stays empty for a plate."""
    x0, x1, y0, y1, z0, z1 = ext(c); a, b = (z0, z1) if P.axis == 'x' else (x0, x1); D = (x1 - x0) if P.axis == 'x' else (z1 - z0); q = random.Random(seed); n = max(1, round((b - a) / 1.0)); w = (b - a) / n; H = y1 - y0
    s.add(P.box(a, b, -D + .02, -.10, y0, y1 - .02, BLACK, 0, 1.2), [variant(P.box(a + w * i + .012, a + w * (i + 1) - .012, -.10, -.035, y0 + .30, y1 - .09, SLATE, .008, .9), .5) for i in range(n)], P.box(a, b, -.10, -.01, y0, y0 + .28, IRON, .01, 1.2), P.box(a, b, -.12, 0, y1 - .08, y1, IRON, .012, 1.2), [P.box(*sorted((u, u + g * .05)), -.12, 0, y0, y1, IRON, .01, 1.2) for u, g in ((a, 1), (b, -1))])
    for i in range(n):
        m = a + w * (i + .5)
        if free and free[0] < m < free[1] or free and abs(m - sum(free) / 2) < w * .5: continue
        kind = q.choice(('meters', 'knives', 'knives')) if n > 1 else 'knives'; yk = y0 + .55
        s.add(hp.lathe([(.17, 0), (.17, .05), (.14, .065), (.14, .05), (0, .05)], at=P(m, -.035, y0 + 1.58), axis=P.axis, rot=(0, 0, 0) if P.n > 0 else ((0, 180, 0)), mat=BRASS, verts=20)); s.add(hp.setmat(hp.cyl(.138, .004, at=P(m, .017, y0 + 1.58), axis=P.axis, mat=WHITE, verts=20, bevel=0), WHITE)); t = q.uniform(-.9, .5); s.small(P.box(m - .006, m + .006, .020, .024, y0 + 1.52, y0 + 1.68, BLACK), hp.sphere(.03, at=P(m + .30, -.02, y0 + 1.58), mat=LENS, seg=8, rings=5) if q.random() < .5 else [])
        for k in range(2 if kind == 'knives' else 1):
            for e in (-.22, 0, .22) if w > .8 else (-.1, .1):
                u, v = m + e, y0 + .48 + .46 * k; o = q.random() < .3; s.add(P.box(u - .035, u + .035, -.035, .03, v, v + .07, COPPER), P.box(u - .035, u + .035, -.035, .03, v + .27, v + .34, COPPER)); s.add(sticks([(P(u, .015, v + .035), P(u, .15 if o else .02, v + .28 if o else v + .33), (.014, .045) if P.axis == 'z' else (.014, .045))], COPPER)); s.small(ck.tube([P(u, .15 if o else .02, v + .28 if o else v + .33), P(u, .20 if o else .06, v + .33 if o else v + .40)], .018, BLACK, 6, caps=True))
def transformer(s, c, no, out):
    """A tank of oil with fins all round, on a plinth, a drum over it and six bushings on the lid. out: side (+1, -1 along x) on which its leads go up."""
    x0, x1, y0, y1, z0, z1 = ext(c); x, z = (x0 + x1) / 2, (z0 + z1) / 2; a, b = 1.62, 1.12; t0, t1 = y0 + .32, y0 + 2.72; s.add(rbox(x0 + .02, x1 - .02, y0, y0 + .26, z0 + .02, z1 - .02, CONC, .02, grid=1.1), rbox(x - a, x + a, t0, t1, z - b, z + b, GREY, .03, grid=1), rbox(x - a - .10, x + a + .10, t1, t1 + .07, z - b - .10, z + b + .10, GREY, .01, grid=1.2), [rbox(x - a - .3, x + a + .3, y0 + .24, t0 + .02, z + g * .7 - .08, z + g * .7 + .08, IRON, 0, grid=1.4) for g in (-1, 1)])
    fins = lambda P, u0, u1, d: s.add([P.box(u - .016, u + .016, .06, d, t0 + .18, t1 - .16, GREY, 0) for u in np.linspace(u0, u1, round((u1 - u0) / .15))], [P.box(u0 - .06, u1 + .06, .02, d * .75, v - .05, v + .05, GREY, .01, 1.4) for v in (t0 + .26, t1 - .24)]); fins(Side('z', z + b, 1), x - a + .16, x + a - .16, .54); fins(Side('z', z - b, -1), x - a + .16, x + a - .16, .54); fins(Side('x', x + a, 1), z - b + .16, z + b - .16, .52); fins(Side('x', x - a, -1), z - b + .16, z + b - .16, .52)
    e = -out; s.add(hp.cyl(.27, 2.1, at=(x + e * 1.05, y1 - .30, z), axis='z', mat=GREY, verts=18, bevel=.03), ck.tube([(x + e * 1.05, y1 - .42, z), (x + e * .6, y1 - .50, z), (x + e * .6, t1, z)], .05, GREY, 7), [sticks([((x + e * 1.05, t1, z + g * .7), (x + e * 1.05, y1 - .5, z + g * .7), .07)], GREY) for g in (-1, 1)]); tops = []
    for g in (-1, 0, 1): p = (x + out * .75, t1 + .07, z + g * .66); s.add(insulator(p, 1.05, .16, 5, v=11)); s.add(hp.cyl(.03, .20, at=(p[0], p[1] + 1.14, p[2]), mat=COPPER, verts=8, bevel=0), hp.sphere(.05, at=(p[0], p[1] + 1.24, p[2]), mat=COPPER, seg=8, rings=5)); tops.append((p[0], p[1] + 1.24, p[2])); s.add(insulator((x - out * .15, t1 + .07, z + g * .5), .42, .11, 2)); s.add(hp.cyl(.02, .12, at=(x - out * .15, t1 + .53, z + g * .5), mat=COPPER, verts=6, bevel=0))
    for g in (-1, 1): P = Side('z', z + g * (b + .54), g); s.add(P.box(x - .42, x + .42, -.02, .02, t0 + .80, t0 + 1.72, GREY, .01, .9)); s.small(sign(f'wn_{no}', P(x, .02, t0 + 1.28), P.N, height=.62, offset=.006))
    s.small(hp.lathe([(.10, 0), (.10, .04), (.08, .05), (0, .045)], at=(x + out * (a + .02), t0 + 2.2, z), axis='x', mat=BRASS, verts=14), [hp.torus(.07, .018, at=(x + i * 1.3, t1 + .12, z + j * .9), axis='x', mat=IRON, seg=10, sides=4) for i in (-1, 1) for j in (-1, 1)]); s.add([salt(kit.salt_heap(*p, n=11, mat=CLAY)) for p in ((x - 1, y0 - .02, z1, .9, .35, .2), (x + 1.2, y0 - .02, z0, .8, .35, .18), (x1, y0 - .02, z + .4, .35, .8, .16))]); return tops
def lead(s, a, b, r=.022, sag=.12, n=10, mat=BLACK):
    """A bare wire between two points, hanging as wires do."""
    a, b = V3(*a), V3(*b); L = (b - a).length; s.add(ck.tube([tuple(a.lerp(b, i / n) - V3(0, 4 * sag * L * (i / n) * (1 - i / n), 0)) for i in range(n + 1)], r, mat, 4))
def grating(s, x0, x1, z0, z1, y, t=.06, step=.075):
    """Flats on edge across a trench, two bearers under them."""
    n = round((x1 - x0) / step); s.add(okit.slim([(u - .007, u + .007, z0 + .01, z1 - .01) for u in (x0 + (x1 - x0) * (i + .5) / n for i in range(n))], y - t, y, IRON)); s.add(sheet([([(u - .007, y, z0 + .01), (u + .007, y, z0 + .01), (u + .007, y, z1 - .01), (u - .007, y, z1 - .01)], (0, 1, 0)) for u in (x0 + (x1 - x0) * (i + .5) / n for i in range(n))], IRON, 'grate')); s.add([rbox(x0, x1, y - t - .05, y - .012, z - .02, z + .02, IRON, 0, grid=1.6) for z in (z0 + .25, (z0 + z1) / 2, z1 - .25)], [rbox(x0, x1, y - t, y + .006, *sorted((z, z + g * .05)), IRON, 0, grid=1.4) for z, g in ((z0, 1), (z1, -1))])
def matting(s, c):
    """Ribbed rubber, its corners turned up."""
    x0, x1, y0, y1, z0, z1 = ext(c); X = x1 - x0 > z1 - z0; s.add(rbox(x0, x1, y1 - .03, y1 - .004, z0, z1, RUBBER, 0, grid=1.2)); n = round(((z1 - z0) if X else (x1 - x0)) / .08); s.small([rbox(*((x0 + .02, x1 - .02, y1 - .005, y1, z0 + .08 * i + .02, z0 + .08 * i + .05) if X else (x0 + .08 * i + .02, x0 + .08 * i + .05, y1 - .005, y1, z0 + .02, z1 - .02)), RUBBER, 0) for i in range(n)])
def letters(s, name, P, a, y, height, d=.012): s.add(sign(name, P(a, d, y), P.N, height=height, offset=.006))

class SSet(wk.WSet):
    def baked(s):
        s.drips = []; super().baked()
        for a, b in (('M_works_iron', 'M_station_iron'), ('M_works_glass', 'M_station_glass')):
            m = bpy.data.materials.get(a)
            if m: m.name = b
