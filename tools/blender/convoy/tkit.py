"""Basin Nine's kit: ykit.py (company paints, timber, signs) plus everything a town of salt block is made of. Import it instead of ykit.

A wall is a Face: a plane with a direction (axis, face, n) that collects openings and is closed into one sheet at the end:
    f = Face(s, 'x', 5.0, -1); f.window(3.2, 1.3); f.door(6, no=4); f.close(2, 14, .4, 4)      # along, height ...
Positions on it are (along, height, out). covers() finds what stands against it in the layout, so nothing is modelled where nobody can see it.
Masks (written after the bake, see src/convoy/townmat.js): M_t_wall a = block/limewash (paint2), g = dado; M_t_paving g = salt, b = damp (TSet.street); M_t_canvas a = stripes, b = dye, g = swing; M_t_brine g = distance from the rim; M_t_shutter b = metres below the lintel, g = when it goes up (src/convoy/shutters.js).
s.soft holds what no bullet should stop on: leaves and washing. Everything stays inside its collider, or is thinner than a hand, or higher than a head.
"""
import ykit, kit, hp_lib as hp, math, random, json, os, bpy
import numpy as np
from ykit import *
from ykit import _placer
TD = LAYOUT['townY']; CAR.update({c['id']: c for c in LAYOUT['cars4']}); TSIGNS = json.load(open(f'{HERE}/town_signs.json')); LOW, HIGH = TD + 3.6, TD + 6.8; Q = random.Random(9); TOL = 1e-4
RED, WHITE, WOOD, WALLM, IRON = 'M_t_red', 'M_t_white', 'M_t_wood', 'M_t_wall', 'M_y_iron'

kit.ALIAS.update({'M_rubber': 'M_y_soot', 'M_y_rubber': 'M_y_soot'})   # a draw less

def sign(name, at, normal=(0, 0, 1), up=(0, 1, 0), height=.3, offset=.006, **k):
    keep, hp.DECALS = hp.DECALS, TSIGNS
    try: o = hp.decal(name, at, normal, up, height=height, offset=offset, **k)
    finally: hp.DECALS = keep
    return hp.setmat(o, 'M_decal_t')
def swidth(name, h): r = TSIGNS['rects'][name]; return h * r[2] / r[3]
def wood(size, at=(0, 0, 0), rot=(0, 0, 0), new=False, bevel=0): return timber(size, at, rot, WOOD, bevel, 0, new)
def wbox(x0, x1, y0, y1, z0, z1, new=False, bevel=0): return wood((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new=new, bevel=bevel)
SHUT = {RED: False, 'M_t_red2': True}   # paints of the shutters that go up in the ending, and whether they are the second paint
SPAN, WAVE = 3.0, dict(square=(2.0, 5.0), halt=(7.0, 11.0), rows=(8.6, 18.0))   # metres and seconds a byte stands for: SPAN and TIMES in src/convoy/townmat.js. WAVE: from the rear of a section to its front
def lime(o):
    """Limewash instead of block."""
    for q in hp.flat([o]): q['paint2'] = True
    return o
def attr(o, name, v):
    """Constant, or a function of the game-space vertex, into a corner attribute that survives the join."""
    me = o.data; a = me.attributes.get(name) or me.attributes.new(name, 'FLOAT', 'CORNER'); f = v if callable(v) else (lambda p: v); val = [f(hp.CI @ q.co) for q in me.vertices]; a.data.foreach_set('value', [val[l.vertex_index] for l in me.loops]); return o
def sheet(quads, mat, name='sheet', plain=False, sharp=38):
    """One mesh from [(points, normal, wear or dado = 0)]: turned to face `normal`, corners shared. plain: second paint."""
    idx, vs, fs, g = {}, [], [], []
    for q in quads:
        pts, n = q[0], Vector(q[1]); a, b, c = (Vector(p) for p in pts[:3]); m = (b - a).cross(c - b); pts = pts if m.dot(n) >= 0 else pts[::-1]; f = []
        for p in pts:
            k = tuple(round(v, 4) for v in p)
            if k not in idx: idx[k] = len(vs); vs.append(p)
            f.append(idx[k])
        fs.append(tuple(f)); g.append(q[2] if len(q) > 2 else 0)
    w = mat != WALLM; o = mesh(vs, fs, mat, g if w else None, sharp=sharp); o.name = name
    if not w and any(g):
        me = o.data; a = me.attributes.new('t_g', 'FLOAT', 'CORNER')
        for p in me.polygons:
            for li in p.loop_indices: a.data[li].value = g[p.index]
    if plain: o['paint2'] = True
    return o
def lines_(a, b, extra, cell):
    """Sorted cuts from a to b through every extra, none further apart than cell."""
    k = sorted({round(v, 4) for v in (a, b, *extra) if a - TOL <= v <= b + TOL}); out = [k[0]]
    for p, q in zip(k, k[1:]): n = max(1, math.ceil((q - p) / cell - .15)); out += [p + (q - p) * (i + 1) / n for i in range(n)]
    return out
SOLID = {'house', 'front', 'wall', 'dock'}
def covers(sec, axis, face, n, kinds=SOLID, reach=.08, skip=()):
    """[(a0, a1, y0, y1)] of whatever stands right against a face."""
    k, o = (0, 4) if axis == 'x' else (4, 0); p = face + n * reach; out = []
    for c in CAR[sec]['colliders']:
        if c['kind'] not in kinds or c['type'] != 'box' or c.get('rx') or c['name'] in skip or c.get('of') in skip: continue
        e = ext(c)
        if e[k] - TOL < p < e[k + 1] + TOL: out.append((e[o], e[o + 1], e[2], e[3]))
    return out

class Face:
    """A wall plane. axis 'x': the plane x = face, along z; 'z': z = face, along x. n: which way it looks (+1, -1)."""
    def __init__(f, s, axis, face, n, seed=1): f.s, f.axis, f.face, f.n = s, axis, face, n; f.rr_seed = seed; f.P = _placer(axis, face, n); f.N = (n, 0, 0) if axis == 'x' else (0, 0, n); f.A = (0, 0, 1) if axis == 'x' else (1, 0, 0); f.holes, f.cov, f.rr = [], [], random.Random(seed); f.right = (-n if axis == 'x' else n)   # +1: along grows to the right of somebody looking at it
    def box(f, a0, a1, d0, d1, y0, y1, mat=WHITE, bevel=0, small=False, grid=0): o = pbox(f.P, a0, a1, d0, d1, y0, y1, mat, bevel, grid); (f.s.small if small else f.s.add)(o); return o
    def beam(f, a0, a1, d0, d1, y0, y1, new=False, bevel=0): p, q = f.P(a0, d0, y0), f.P(a1, d1, y1); return f.s.add(wbox(*sorted((p[0], q[0])), *sorted((p[1], q[1])), *sorted((p[2], q[2])), new=new, bevel=bevel))
    def quad(f, a0, a1, y0, y1, d=0, g=0): return ([f.P(a0, d, y0), f.P(a1, d, y0), f.P(a1, d, y1), f.P(a0, d, y1)], f.N, g)
    def sign(f, name, a, y, h=.3, d=0.0, plate=True):
        W = swidth(name, h); t = .02
        if plate: f.box(a - W / 2 + .004, a + W / 2 - .004, d, d + t, y - h / 2 + .004, y + h / 2 - .004, IRON)
        f.s.small(sign(name, f.P(a, d + (t if plate else 0), y), f.N, height=h, offset=.004))
    def bill(f, name, a, y, h=.62, tilt=0): t = math.radians(tilt); f.s.small(sign(name, f.P(a, 0, y), f.N, tuple(Vector((0, 1, 0)) * math.cos(t) + Vector(f.A) * math.sin(t)), height=h, offset=.004))
    def free(f, a0, a1, y0, y1, m=.05): return not any(a0 < c[1] + m and a1 > c[0] - m and y0 < c[3] + m and y1 > c[2] - m for c in [*f.cov, *f.holes])
    # openings
    def rises(f, mat): return mat in SHUT and f.s.sec in WAVE
    def lift(f, o, mat, a, top):
        """Hand a shutter over to the material that draws it up under its lintel, house by house."""
        if not f.rises(mat): return o
        z = f.P(a, 0, 0)[2]; L = CAR[f.s.sec]['size'][2]; t0, t1 = WAVE[f.s.sec]; r = random.Random(round(f.face * 31 + z * 57)); t = t0 + (t1 - t0) * min(1, max(0, .5 - z / L)) + random.Random(round(f.face * 7 + f.rr_seed)).uniform(-.5, .5) + r.uniform(0, .5)
        hp.setmat(o, 'M_t_shutter'); attr(o, 't_g', max(.1, t) / 24); attr(o, 't_b', lambda p: min(1, max(0, (top - p[1]) / SPAN)))
        if SHUT[mat]: o['paint2'] = True
        return o
    def behind(f, a0, a1, y0, y1, d, panes=2):
        """What a raised shutter leaves: a dark window in a white frame, now and then a curtain."""
        f.s.add(sheet([f.quad(a0, a1, y0, y1, d)[:2]], 'M_t_pane', 'pane')); q = [f.quad(a0 + (a1 - a0) * i / panes - .022, a0 + (a1 - a0) * i / panes + .022, y0, y1, d + .015)[:2] for i in range(1, panes)] + [f.quad(a0, a1, y - .022, y + .022, d + .016)[:2] for y in (y0 + (y1 - y0) * .62,)]
        if f.rr.random() < .35: q.append(f.quad(a0, a1, y0, y0 + (y1 - y0) * f.rr.uniform(.35, .6), d + .006)[:2])
        f.s.add(sheet(q, WHITE, 'sash'))
    def leaf(f, a0, a1, y0, y1, d, mat=RED, slat=.12, t=.045, a=None):
        """Louvred shutter leaf. From afar the slats fold away, so what is behind them has their colour."""
        q = []; w = .07; P = f.P; n = max(3, round((y1 - y0 - 2 * w) / slat)); h = (y1 - y0 - 2 * w) / n
        for b0, b1, c0, c1 in ((a0, a0 + w, y0, y1), (a1 - w, a1, y0, y1), (a0 + w, a1 - w, y0, y0 + w), (a0 + w, a1 - w, y1 - w, y1)): q.append((*f.quad(b0, b1, c0, c1, d)[:2], .18))
        q += [([P(a, d, y0), P(a, d, y1), P(a, d - t, y1), P(a, d - t, y0)], tuple(v * g for v in f.A), .5) for a, g in ((a0, -1), (a1, 1))]
        for i in range(n): b, c = y0 + w + h * i, y0 + w + h * (i + 1); q += [([P(a0 + w, d - .008, b), P(a1 - w, d - .008, b), P(a1 - w, d - t, c), P(a0 + w, d - t, c)], tuple(Vector(f.N) + Vector((0, 1, 0))), 0)]   # between two slats one looks into the dark behind them
        if f.rises(mat): q.append(f.quad(a0 + w, a1 - w, y0 + w, y1 - w, d - t - .004)[:2])   # closes the gaps once distance folds the slats away
        f.s.add(f.lift(sheet(q, mat, 'leaf', sharp=20), mat, (a0 + a1) / 2 if a is None else a, y1))
    def window(f, a, y, w=1.0, h=1.45, mat=RED, slat=.12, sill=True, depth=.12):
        a0, a1 = a - w / 2, a + w / 2; f.holes.append((a0, a1, y, y + h, depth)); m = f.rr.uniform(-.004, .004); f.leaf(a0 + .012, a - .006, y + .02, y + h - .012, -.03 + m, mat, slat, a=a); f.leaf(a + .006, a1 - .012, y + .02, y + h - .012, -.03 - m, mat, slat, a=a); f.behind(a0, a1, y, y + h, -depth) if f.rises(mat) else f.box(a0, a1, -depth, -.09, y, y + h, mat)
        if sill: lime(f.box(a0 - .08, a1 + .08, -.02, .07, y - .08, y + .012, WALLM, .012 if y < LOW else 0))
        if not f.rises(mat): f.box(a - .02, a + .02, -.03, -.012, y + h * .42, y + h * .5, IRON, small=True)
    def roller(f, a0, a1, y0, y1, mat=RED, rib=.1, depth=.2, sill=0):
        """Shop shutter, right down. sill: height of the boards under a window."""
        f.holes.append((a0, a1, y0, y1, depth)); P = f.P; b = y0 + sill; top = y1 - .3; n = max(4, round((top - b) / rib)); h = (top - b) / n; q = []; d = -.1
        for i in range(n): c = b + h * i; q += [([P(a0 + .05, d, c), P(a1 - .05, d, c), P(a1 - .05, d - .022, c + h * .8), P(a0 + .05, d - .022, c + h * .8)], tuple(Vector(f.N) + Vector((0, .2, 0))), .1), ([P(a0 + .05, d - .022, c + h * .8), P(a1 - .05, d - .022, c + h * .8), P(a1 - .05, d, c + h), P(a0 + .05, d, c + h)], tuple(Vector(f.N) - Vector((0, .5, 0))), 0)]
        up = f.rises(mat); mid = (a0 + a1) / 2
        if up: q += [([P(a0 + .05, d + .02, b), P(a1 - .05, d + .02, b), P(a1 - .05, d + .02, b + .09), P(a0 + .05, d + .02, b + .09)], f.N, .4)]; f.behind(a0, a1, b, top, -depth, max(2, round((a1 - a0) / .8)))
        f.s.add(f.lift(sheet(q, mat, 'roller', sharp=15), mat, mid, top)); f.box(a0, a1, -depth, -.02, top, y1, 'M_t_red2', .012); [f.box(*sorted((a, a + g * .06)), -depth, -.03, y0, top, IRON) for a, g in ((a0, 1), (a1, -1))]; up or f.box(a0 + .05, a1 - .05, d - .03, d + .025, b, b + .09, 'M_y_iron', .008)
        if sill: f.box(a0, a1, -depth, -.05, y0, b - .03, 'M_t_red2'); f.box(a0 - .03, a1 + .03, -depth, .05, b - .05, b, WHITE, .01); k = max(1, round((a1 - a0) / .9)); w = (a1 - a0) / k; [f.box(a0 + w * i + .09, a0 + w * (i + 1) - .09, -.05, -.03, y0 + .1, b - .15, RED, .008) for i in range(k)]
        up or f.box(mid - .05, mid + .05, d + .02, d + .06, b + .02, b + .11, 'M_y_brass', small=True)
    def door(f, a, y=TD, w=1.05, h=2.3, mat=RED, no=None, lamp=False, depth=.16, step=True, fan=False):
        a0, a1 = a - w / 2, a + w / 2; f.holes.append((a0, a1, y, y + h, depth)); P = f.P; d = -.1; t = .07; q = []; k = 5; b0, b1 = a0 + t, a1 - t; top = y + h - t - (.34 if fan else 0); W = (b1 - b0) / k
        for i in range(k): c0, c1 = b0 + W * i, b0 + W * (i + 1); q += [(*f.quad(c0 + .008, c1 - .008, y + .015, top, d)[:2], .08), ([P(c1 - .008, d, y + .015), P(c1, d - .012, y + .015), P(c1, d - .012, top), P(c1 - .008, d, top)], f.N, .3), ([P(c0, d - .012, y + .015), P(c0 + .008, d, y + .015), P(c0 + .008, d, top), P(c0, d - .012, top)], f.N, .3)]
        f.s.add(sheet(q, mat, 'door', sharp=15)); [f.box(b0 + .02, b1 - .02, d, d + .025, yy, yy + .13, mat) for yy in (y + .18, y + h * .5, top - .28)]
        f.box(a0, b0, -depth, -.03, y, y + h, 'M_t_red2'); f.box(b1, a1, -depth, -.03, y, y + h, 'M_t_red2'); f.box(b0, b1, -depth, -.03, y + h - t, y + h, 'M_t_red2'); g = f.rr.choice((-1, 1)); f.box(a + g * (w / 2 - .19), a + g * (w / 2 - .13), d, d + .06, y + 1.0, y + 1.16, 'M_y_brass', 0, True)
        if fan: f.box(b0, b1, -depth, -.09, top, y + h - t, 'M_t_pane'); f.box(b0, b1, -.09, -.03, top, top + .05, 'M_t_red2'); f.box(a - .02, a + .02, -.09, -.05, top, y + h - t, 'M_t_red2')
        if step: lime(f.box(a0 - .1, a1 + .1, -.02, .05, y - .05, y + .02, WALLM, .01))
        if no and f'no_{no}' in TSIGNS['rects']: f.sign(f'no_{no}', a + (w / 2 + .24) * f.right, y + 1.85, .2)
        if lamp: f.lamp(a, y + h + .3)
    def lamp(f, a, y, name=None, size=1.0):
        """The blue enamel lamp over a company door."""
        P = f.P; k = size; yaw = math.degrees(math.atan2(f.N[0], f.N[2])); o = [hp.cyl(.07, .03, at=(0, 0, .015), axis='z', mat=IRON, verts=10, bevel=0), hp.tube([(0, 0, .02), (0, .1, .1), (0, .12, .26), (0, .02, .34)], .016, IRON, 5), hp.lathe([(.03, .03), (.05, .0), (.06, -.03), (.2, -.1), (.205, -.125), (.19, -.12), (.05, -.05)], at=(0, 0, .34), mat='M_t_blue', verts=11), hp.lathe([(.0, -.155), (.05, -.13), (.03, -.05)], at=(0, 0, .34), mat='M_glow_ink', verts=8)]
        f.s.add(hp.move(o, at=P(a, 0, y), rot=(0, yaw, 0), scale=k)); f.s.light(P(a, .36 * k, y - .14 * k), 'ink', name=name, size=1.1 * k, intensity=.8)
    # the wall itself
    def close(f, a0, a1, y0, y1, block=True, dado=0, tone=1.0, cell=2.6, split=None, mat=None):
        """The sheet, with its openings cut out and lined. block: salt block, else limewash. split: block below this height, limewash above. dado: height of the painted foot, tone 1 oxide, .5 slate."""
        cut = [c for c in f.cov if c[0] < a1 - TOL and c[1] > a0 + TOL and c[2] < y1 - TOL and c[3] > y0 + TOL]; holes = [h for h in f.holes if h[0] >= a0 - TOL and h[1] <= a1 + TOL and h[2] >= y0 - .02 and h[3] <= y1 + .02]; ex = [v for c in (*cut, *holes) for v in c[:2]]; ey = [v for c in (*cut, *holes) for v in c[2:4]] + ([y0 + dado] if dado else []) + ([split] if split else [])
        A, Y = lines_(a0, a1, ex, cell), lines_(y0, y1, ey, cell); sets = {}
        for p, q in zip(A, A[1:]):
            for u, v in zip(Y, Y[1:]):
                x, y = (p + q) / 2, (u + v) / 2
                if any(c[0] < x < c[1] and c[2] < y < c[3] for c in (*cut, *holes)): continue
                sets.setdefault(block and not (split and y > split), []).append(f.quad(p, q, u, v, 0, tone if dado and y < y0 + dado else 0))
        for h in holes:
            d = -h[4]; b = block and not (split and h[2] > split); g = lambda y: tone if dado and y < y0 + dado else 0; ys = [h[2], *[v for v in Y if h[2] + TOL < v < h[3] - TOL], h[3]]; o = sets.setdefault(b, [])
            if not d: continue
            for a, sg in ((h[0], 1), (h[1], -1)): o += [([f.P(a, 0, u), f.P(a, d, u), f.P(a, d, v), f.P(a, 0, v)], tuple(c * sg for c in f.A), g((u + v) / 2)) for u, v in zip(ys, ys[1:])]
            o.append(([f.P(h[0], 0, h[3]), f.P(h[1], 0, h[3]), f.P(h[1], d, h[3]), f.P(h[0], d, h[3])], (0, -1, 0)))
            if h[2] > y0 + .02: o.append(([f.P(h[0], 0, h[2]), f.P(h[1], 0, h[2]), f.P(h[1], d, h[2]), f.P(h[0], d, h[2])], (0, 1, 0)))
        for b, qs in sets.items():
            if qs: f.s.add(sheet([q[:2] for q in qs] if mat else qs, mat or WALLM, 'wall', plain=not b and not mat))
    def course(f, a0, a1, y, h=.14, d=.05): lime(f.box(a0, a1, -.02, d, y, y + h, WALLM, .012, grid=2.6))
    def pipe(f, a, y0, y1, r=.04, mat='M_y_galv', d=.08): f.s.add(hp.tube([f.P(a, d, y0), f.P(a, d, y1)], r, mat, 7)); [f.box(a - r - .015, a + r + .015, 0, d + r + .01, y - .02, y + .02, IRON) for y in lines_(y0 + .3, y1 - .3, (), 2.4)]
    def horns(f, a, y):
        """Head Office speaks from here."""
        s = f.s; c = Vector(f.P(a, .5, y)); s.add(hp.tube([f.P(a, 0, y - .5), f.P(a, .5, y - .1), tuple(c)], .025, IRON, 6), hp.tube([f.P(a, 0, y), tuple(c)], .025, IRON, 6), hp.box((.18, .22, .18), at=tuple(c), mat='M_t_blue', bevel=.02, seg=1))
        for g in (-1, 1): d = (Vector(f.N) * .75 + Vector(f.A) * g * .9 - Vector((0, .3, 0))).normalized(); s.add(hp.between(c + d * .08, c + d * .62, lambda L: hp.lathe([(.05, -L / 2), (.07, -L * .1), (.13, L * .25), (.25, L * .5), (.262, L * .5), (.235, L * .47), (.11, L * .2), (.02, -L * .1)], mat='M_y_grey', verts=14)))

# ── the set
class TSet(YSet):
    def __init__(s, sec): super().__init__(sec); s.soft = []; s.damp = []; s.drift = []
    def split(s):
        if s.sec not in CAR: return [(n, o) for n, o in (('static', s.big), ('NS_detail', s.little)) if o]
        L = CAR[s.sec]['size'][2]; n = 3 if L > 58 else 2; out = {}; bpy.context.view_layer.update()
        for k, objs in (('static', s.big), ('NS_detail', s.little), ('soft', s.soft)):
            for o in objs: b = [-c[1] for c in o.bound_box]; z = (min(b) + max(b)) / 2; out.setdefault((k, min(n - 1, max(0, int((z / L + .5) * n)))), []).append(o)
        return [(f'{k}_{i}', o) for (k, i), o in sorted(out.items())]
    def export(s, path, samples=20, distance=2.2):
        # Only masonry is cut finer round what covers it: slats, straps and boards are small enough. The rest hides from refine() behind a name it leaves alone.
        keep = kit.refine
        def quiet(objs, *a, **k):
            ms = [m for m in bpy.data.materials if m.name not in (WALLM, 'M_t_paving', 'M_t_brick', 'M_t_blue')]; old = [m.name for m in ms]
            for m in ms: m.name = 'M_dark_' + m.name
            try: return keep(objs, *a, **{'min_area': .1, 'min_edge': .22, 'limit': .24 if s.sec == 'rows' else .2, 'passes': 1 if s.sec == 'rows' else 2, **k})
            except AssertionError as e: print('[tkit]', e)   # refine() is done by then: large open walls of a street gain less than machines do
            finally: [setattr(m, 'name', n) for m, n in zip(ms, old)]
        kit.refine = quiet
        try: super().export(path, samples, distance)
        finally: kit.refine = keep
    def street(s, x, z):
        """Salt (0..1) and damp (0..1) on the paving."""
        C = CAR[s.sec]; wz = z + C['at'][2]; n1, n2, n3 = ykit.F1(x, wz), ykit.F2(x, wz), ykit.F3(x, wz); d = np.full(len(x), 9.0)
        for c in C['colliders']:
            if c['kind'] in ('house', 'front', 'cover', 'crate', 'stall', 'wall', 'dock', 'barricade') and c['type'] == 'box' and c['c'][1] - c['s'][1] / 2 < TD + .1: X0, X1, _, _, Z0, Z1 = ext(c); d = np.minimum(d, np.hypot(np.maximum(np.maximum(X0 - x, x - X1), 0), np.maximum(np.maximum(Z0 - z, z - Z1), 0)))
        g = .55 * np.clip(1 - d / .55, 0, 1) * (.35 + n3) + .30 * n1 * n3 + .12 * n2; b = np.zeros(len(x))
        for ox, oz, r, k in s.drift: g = g + k * np.exp(-((x - ox) ** 2 + (z - oz) ** 2) / r ** 2)
        for ox, oz, r, k in s.damp: e = np.hypot(x - ox, z - oz) / r + (n2 - .5) * .5; b = np.maximum(b, k * np.clip((1.1 - e) * 2, 0, 1)); g = g + .5 * k * np.exp(-((e - 1.25) / .22) ** 2)
        return np.clip(g, 0, 1), np.clip(b, 0, 1)
    def baked(s):
        super().baked()
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
            me = o.data; n = len(me.loops); mats = [m.name if m else '' for m in me.materials]
            def layer(k):
                v = np.zeros(n, np.float32); a = me.attributes.get(k)
                if a: a.data.foreach_get('value', v); me.attributes.remove(me.attributes[k])
                return v
            G, B = layer('t_g'), layer('t_b')
            if any(m not in (WALLM, 'M_t_paving', 'M_t_brick') for m in mats): mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); q = np.isin(np.repeat(mi, lt), [i for i, k in enumerate(mats) if k not in (WALLM, 'M_t_paving', 'M_t_brick')]); ca = me.color_attributes['masks']; buf = np.empty(n * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); buf[q, 0] = .42 + .58 * buf[q, 0]; buf[q, 2] *= .6; ca.data.foreach_set('color', buf.ravel())   # a board whose ends lie under a frame must not go dark all along
            if not any(m in (WALLM, 'M_t_paving', 'M_t_canvas', 'M_t_brine', 'M_t_shutter') for m in mats): continue
            mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); lm = np.repeat(mi, lt); ca = me.color_attributes['masks']; buf = np.empty(n * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); on = lambda m: np.isin(lm, [i for i, k in enumerate(mats) if k == m])
            for m in (WALLM, 'M_t_canvas', 'M_t_brine', 'M_t_shutter'): q = on(m); buf[q, 1] = G[q]
            q = on('M_t_shutter'); buf[q, 2] = B[q]
            q = on('M_t_canvas'); buf[q, 2] = B[q]; buf[q, 0] = np.maximum(buf[q, 0], .45); q = on('M_t_paving')
            if q.any(): li = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', li); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[li]; g, b = s.street(co[:, 0] + o.location.x, -co[:, 1] - o.location.y); buf[q, 1] = g[q]; buf[q, 2] = b[q]; buf[q, 0] = np.maximum(buf[q, 0], .25)
            q = on(WALLM); buf[q, 0] = .34 + .66 * buf[q, 0]; buf[q, 2] *= .6; q = on('M_t_brick'); buf[q, 0] = .6 + .4 * buf[q, 0]; buf[q, 2] *= .4; ca.data.foreach_set('color', buf.ravel())

def paving(s, x0, x1, z0, z1, holes=(), flags=(), cell=.85, y=TD):
    """The street, in one sheet a piece of the section. holes: footprints left out. flags: rectangles laid with flagstones instead of setts."""
    n = 3 if z1 - z0 > 58 else 2
    for k in range(n):
        a, b = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n; X = lines_(x0, x1, [v for f in flags for v in f[:2]], cell); Z = lines_(a, b, [v for f in flags for v in f[2:]], cell); out = {True: [], False: []}
        for p, q in zip(X, X[1:]):
            for u, v in zip(Z, Z[1:]):
                if q - p < .01 or v - u < .01 or any(p >= h[0] - TOL and q <= h[1] + TOL and u >= h[2] - TOL and v <= h[3] + TOL for h in holes): continue
                cx, cz = (p + q) / 2, (u + v) / 2; out[any(f[0] < cx < f[1] and f[2] < cz < f[3] for f in flags)].append(([(p, y, u), (q, y, u), (q, y, v), (p, y, v)], (0, 1, 0)))
        for f, qs in out.items():
            if qs: s.add(sheet(qs, 'M_t_paving', 'floor', plain=f, sharp=180))

# ── houses
def flatroof(s, x0, x1, z0, z1, y, cell=1.5): X, Z = lines_(x0, x1, (), cell), lines_(z0, z1, (), cell); s.add(sheet([([(p, y, u), (q, y, u), (q, y, v), (p, y, v)], (0, 1, 0)) for p, q in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], WALLM, 'roof', plain=True, sharp=180))
def roof(s, x0, x1, z0, z1, y, no=None, seed=1, cell=1.5):
    """Limewashed roof: flat, nothing one could trip over. no: the number painted on it for the ropeway."""
    rr = random.Random(seed); flatroof(s, x0, x1, z0, z1, y, cell); W, L = x1 - x0, z1 - z0
    for i in range(max(1, round(W * L / 26))): w, l = rr.uniform(.7, 1.7), rr.uniform(.7, 1.9); x, z = rr.uniform(x0 + .5 + w / 2, x1 - .5 - w / 2), rr.uniform(z0 + .5 + l / 2, z1 - .5 - l / 2); s.add(hp.box((w, .012, l), at=(x, y + .003, z), rot=(0, rr.uniform(-8, 8), 0), mat=WALLM, bevel=0))   # patches of block that somebody laid flush
    for i in range(max(1, round(W * L / 30))): s.small(stain(rr.choice(('leak_rust_1', 'oil_2', 'leak_salt_1', 'oil_1')), (rr.uniform(x0 + .7, x1 - .7), y + .005, rr.uniform(z0 + .7, z1 - .7)), (0, 1, 0), rr.uniform(.5, 1.2), rr.uniform(0, 360)))
    along = L > W; n = round((L if along else W) / 4.2); a, b = (z0, z1) if along else (x0, x1)
    for i in range(1, n):   # tarred joints, a flush hatch, the duct of a cable along one side
        m = a + (b - a) * i / n; s.add(rbox(*((x0 + .26, x1 - .26, y, y + .006, m - .022, m + .022) if along else (m - .022, m + .022, y, y + .006, z0 + .26, z1 - .26)), 'M_y_soot', 0))
    hx, hz = (x0 + x1) / 2 + rr.uniform(-.2, .2) * W, z0 + L * rr.choice((.2, .8)); s.add(rbox(hx - .46, hx + .46, y, y + .012, hz - .46, hz + .46, WHITE, 0), rbox(hx - .4, hx + .4, y + .012, y + .02, hz - .4, hz + .4, 'M_t_slate', 0), rbox(hx - .1, hx + .1, y + .02, y + .032, hz + .24, hz + .28, IRON, 0))
    q = rr.choice((.36, -.36)); e = (x0 if q > 0 else x1) + q if along else (z0 if q > 0 else z1) + q; s.add(rbox(*((e - .05, e + .05, y, y + .025, z0 + .3, z1 - .3) if along else (x0 + .3, x1 - .3, y, y + .025, e - .05, e + .05)), 'M_y_galv', 0))
    if no:
        d = str(no); w = .95
        for i, c in enumerate(d): s.small(sign(f'big_{c}', ((x0 + x1) / 2 + (i - (len(d) - 1) / 2) * w, y + .003, (z0 + z1) / 2), (0, 1, 0), (0, 0, -1), height=1.5, offset=.004))
def parapet(s, c): x0, x1, y0, y1, z0, z1 = ext(c); s.add(lime(rbox(x0, x1, y0 - .01, y1 - .07, z0, z1, WALLM, 0, grid=1.6)), lime(rbox(x0 - .025, x1 + .025, y1 - .08, y1, z0 - .025, z1 + .025, WALLM, .018, grid=2.4)))
def spout(f, a, y): f.s.add(hp.tube([f.P(a, -.1, y + .07), f.P(a, .34, y + .01)], .045, 'M_t_clay', 8)); f.s.small(stain('leak_salt_1', f.P(a, 0, y - .8), f.N, (.5, 1.5)))
class House:
    """A block in the layout. solid: every side that shows gets a Face with its neighbours cut out. hollow (def.part): outer and inner walls, real doorways, a ceiling."""
    def __init__(h, s, sec, name, seed=1):
        h.s, h.sec, h.name, h.rr = s, sec, name, random.Random(seed); parts = [c for c in cols(sec) if c['kind'] in ('house', 'front') and (c['name'] == name or c.get('of') == name)]; h.hollow = len(parts) > 1; e = [ext(c) for c in parts]; h.x0, h.x1, h.y0, h.y1, h.z0, h.z1 = (f(v[i] for v in e) for i, f in enumerate((min, max) * 3)); h.f = {}
        for k, axis, face, n in (('l', 'x', h.x0, -1), ('r', 'x', h.x1, 1), ('f', 'z', h.z0, -1), ('b', 'z', h.z1, 1)):   # as in layout.js: left, right, front (-Z), back (+Z)
            F = Face(s, axis, face, n, seed * 7 + len(h.f)); F.cov = covers(sec, axis, face, n, skip=(name,)); a = (h.z0, h.z1) if axis == 'x' else (h.x0, h.x1); F.a0, F.a1 = a; F.gone = any(c[0] <= a[0] + .05 and c[1] >= a[1] - .05 and c[2] <= h.y0 + .05 and c[3] >= h.y1 - .05 for c in F.cov); F.gaps = []
            if h.hollow:
                for c in parts:
                    if c.get('part') != 'wall': continue
                    v = ext(c); m = v[0:2] if axis == 'x' else v[4:6]; o = v[4:6] if axis == 'x' else v[0:2]
                    if v[2] > h.y0 + .1 and abs((m[0] if n < 0 else m[1]) - face) < .01: F.gaps.append((*o, h.y0, v[2], .3))
                F.holes += F.gaps
            h.f[k] = F
    def __getitem__(h, k): return h.f[k]
    def close(h, block=True, dado=0, tone=1.0, split=None, roofno=None, top=True):
        for k, F in h.f.items():
            if not F.gone: F.close(F.a0, F.a1, h.y0, h.y1, block, dado, tone, split=split)
        if h.hollow:
            t = .3; y1 = h.y1 - .4
            for k, F in h.f.items():
                G = Face(h.s, F.axis, F.face - F.n * t, -F.n); a0, a1 = F.a0 + t, F.a1 - t; qs = []; A, Y = lines_(a0, a1, [v for g in F.gaps for v in g[:2]], 2.4), lines_(h.y0, y1, [h.y0 + 1.1, *[g[3] for g in F.gaps]], 2.4)
                for p, q in zip(A, A[1:]):
                    for u, v in zip(Y, Y[1:]):
                        if not any(g[0] < (p + q) / 2 < g[1] and (u + v) / 2 < g[3] for g in F.gaps): qs.append(G.quad(p, q, u, v, 0, .5 if v <= h.y0 + 1.11 else 0))
                h.s.add(sheet(qs, WALLM, 'inner', plain=True)); F.inner = G
            X, Z = lines_(h.x0 + t, h.x1 - t, (), 2.4), lines_(h.z0 + t, h.z1 - t, (), 2.4); h.s.add(sheet([([(p, y1, u), (q, y1, u), (q, y1, v), (p, y1, v)], (0, -1, 0)) for p, q in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], WALLM, 'ceiling', plain=True)); along = h.z1 - h.z0 > h.x1 - h.x0; lo, hi = (h.z0, h.z1) if along else (h.x0, h.x1); n = max(2, round((hi - lo) / 1.5))
            for i in range(1, n): m = lo + (hi - lo) * i / n; h.s.add(wbox(h.x0 + t, h.x1 - t, y1 - .16, y1, m - .07, m + .07) if along else wbox(m - .07, m + .07, y1 - .16, y1, h.z0 + t, h.z1 - t))
        if top: roof(h.s, h.x0, h.x1, h.z0, h.z1, h.y1, roofno, seed=h.rr.randrange(999))
def panel(s, sec, c):
    """What a bailiff comes through: closes a doorway of 2.2 x 2.7 flush. One node, named after its collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); at = tuple(c['c']); keep = s.big, s.little; s.big, s.little = [], []; ax = x1 - x0 < z1 - z0; a0, a1 = (z0, z1) if ax else (x0, x1); m = at[0] if ax else at[2]; T = .06
    for n in (-1, 1):
        f = Face(s, 'x' if ax else 'z', m + n * T, n); f.box(a0, a0 + .08, -T, 0, y0, y1, 'M_t_red2'); f.box(a1 - .08, a1, -T, 0, y0, y1, 'M_t_red2'); f.box(a0 + .08, a1 - .08, -T, 0, y1 - .1, y1, 'M_t_red2'); k = 10; W = (a1 - a0 - .16) / k; q = []; P = f.P; d = -.018; top = y1 - .1
        for i in range(k): c0, c1 = a0 + .08 + W * i, a0 + .08 + W * (i + 1); q += [(*f.quad(c0 + .008, c1 - .008, y0 + .01, top, d)[:2], .1), ([P(c1 - .008, d, y0 + .01), P(c1, d - .012, y0 + .01), P(c1, d - .012, top), P(c1 - .008, d, top)], f.N, .3), ([P(c0, d - .012, y0 + .01), P(c0 + .008, d, y0 + .01), P(c0 + .008, d, top), P(c0, d - .012, top)], f.N, .3)]
        s.add(sheet(q, RED, 'planks', sharp=15)); mid = (a0 + a1) / 2; [f.box(a0 + .1, a1 - .1, d, .004, y, y + .15, RED, .008) for y in (y0 + .2, y0 + 1.3, top - .3)]; f.box(mid - .012, mid + .012, d, .006, y0, top, 'M_y_soot'); [f.box(*sorted((g, g + e * .5)), .002, .012, y, y + .06, IRON) for y in (y0 + .24, top - .26) for g, e in ((a0 + .06, 1), (a1 - .06, -1))]; f.box(mid - .16, mid + .16, .0, .03, y0 + 1.0, y0 + 1.06, IRON); f.box(mid - .05, mid + .05, .02, .055, y0 + .9, y0 + 1.02, 'M_y_brass', .006)
    o = s.big + s.little; s.big, s.little = keep; s.node(c['name'], o, at, moved=True, own=1)
CROWN = (7.05, 8.3)   # visible tops of the fronts above the street: never lower, or the street sees scenery that is not drawn
def fronts(s, sec, axis, face, n, a0, a1, y0=TD, seed=1, deep=4.0, kinds='hs', widths=(4.6, 7.4), first=1, skip=(), keep=(), crown=CROWN, ground=True, gear=True, back=True, cope=True):
    """A terrace that closes a section: house after house along a line, each with its own height, windows, doors and dirt. The collider goes on to 11 m, unseen.
    skip: rectangles (a0, a1, y0, y1) left open (gates, portals): a house with one is as high as it needs. keep: [(a0, a1)] no openings there. deep: metres of roof behind the parapet, as seen from the ropeway. back: draw the far side; the next section draws its own."""
    rr = random.Random(seed); cov = covers(sec, axis, face, n); cuts = [a0]; no = first; i = 0
    while cuts[-1] < a1 - .1:
        a = cuts[-1]; w = rr.uniform(*widths); b = a + w if a1 - a - w > widths[0] * .8 else a1
        for k in skip:
            if a < k[1] + .4 and k[0] - .3 < b < k[1] + .4: b = min(a1, k[1] + .5)
        cuts.append(b)
    for a, b in zip(cuts, cuts[1:]):
        f = Face(s, axis, face, n, seed * 31 + i); f.cov = [*cov, *skip]; H = TD + rr.uniform(*crown); H = max([H, *[k[3] + .45 for k in skip if k[0] < b and k[1] > a], *[k[3] + .75 for k in cov if k[0] < b - .1 and k[1] > a + .1 and k[3] < TD + 7]]); bl = rr.random() < .55; dado = rr.choice((0, 1.0, 1.15)); bays = max(1, round((b - a - .5) / rr.uniform(2.1, 2.8))); bw = (b - a) / bays; mat = rr.choice((RED, RED, 'M_t_red2')); ok = lambda u, v, p, q, f=f: f.free(u, v, p, q, .16) and not any(u < k[1] and v > k[0] for k in keep)
        shop = rr.random() < .35 and 's' in kinds; dc = rr.randrange(bays)
        for j in range(bays):
            c = a + bw * (j + .5)
            if ground:
                if j == dc and ok(c - .6, c + .6, y0 + .05, y0 + 2.9): f.door(c, y0, no=no if no <= 40 else None, lamp=rr.random() < .45, mat=mat); no += 1
                elif shop and bw > 2 and ok(c - bw * .42, c + bw * .42, y0 + .05, y0 + 2.9): f.roller(c - bw * .4, c + bw * .4, y0, y0 + 2.7, mat, sill=rr.choice((0, .7)))
                elif ok(c - .6, c + .6, y0 + 1, y0 + 2.8) and rr.random() < .8: f.window(c, y0 + 1.05, mat=mat)
            lv, h = TD + 4.6, min(1.55, H - TD - 5.55)
            if rr.random() < .92 and ok(c - .6, c + .6, lv - .1, lv + h + .1): f.window(c, lv, rr.choice((.9, 1.0)), h, mat, slat=.16)
        f.close(a, b, y0, H, bl, dado, rr.choice((1.0, 1.0, .5)), split=rr.choice((None, LOW, LOW)) if bl else None); cope and lime(f.box(a, b, -.44, .06, H - .02, H + .1, WALLM, .02, grid=3))
        if rr.random() < .7 and ok(a + .1, b - .1, TD + 3.85, TD + 4.2): f.course(a + .01, b - .01, TD + 3.95)
        if rr.random() < .8 and ok(a + .1, a + .22, y0 + .1, H - .3): f.pipe(a + .16, y0 + .1, H - .2, mat=rr.choice(('M_y_galv', 'M_t_red2')))
        if deep:
            R_ = H - .55; q = [([f.P(a, -.4, R_), f.P(b, -.4, R_), f.P(b, -.4, H), f.P(a, -.4, H)], tuple(-v for v in f.N)), ([f.P(a, -deep, y0), f.P(b, -deep, y0), f.P(b, -deep, H - .1), f.P(a, -deep, H - .1)], tuple(-v for v in f.N)), ([f.P(a, -deep + .3, R_), f.P(b, -deep + .3, R_), f.P(b, -deep + .3, H - .1), f.P(a, -deep + .3, H - .1)], f.N), ([f.P(a, -deep, H - .1), f.P(b, -deep, H - .1), f.P(b, -deep + .3, H - .1), f.P(a, -deep + .3, H - .1)], (0, 1, 0))]
            m = max(1, round((b - a) / 2)); q += [([f.P(a + (b - a) * j / m, -.4, R_), f.P(a + (b - a) * (j + 1) / m, -.4, R_), f.P(a + (b - a) * (j + 1) / m, -deep + .3, R_), f.P(a + (b - a) * j / m, -deep + .3, R_)], (0, 1, 0)) for j in range(m)]
            for e, g in ((a, -1), (b, 1)): q += [([f.P(e, 0, y0 + 3), f.P(e, -deep, y0 + 3), f.P(e, -deep, H - .1), f.P(e, 0, H - .1)], tuple(v * g for v in f.A)), ([f.P(e - g * .25, -.4, R_), f.P(e - g * .25, -deep, R_), f.P(e - g * .25, -deep, H - .1), f.P(e - g * .25, -.4, H - .1)], tuple(-v * g for v in f.A)), ([f.P(e, -.4, H - .1), f.P(e, -deep, H - .1), f.P(e - g * .25, -deep, H - .1), f.P(e - g * .25, -.4, H - .1)], (0, 1, 0))]
            s.add(sheet(q, WALLM, 'behind', plain=True))
        elif back: s.add(sheet([([f.P(a, -.4, y0), f.P(b, -.4, y0), f.P(b, -.4, H), f.P(a, -.4, H)], tuple(-v for v in f.N))], WALLM, 'behind', plain=True))
        if gear: roofgear(f, a, b, H - (.55 if deep else 0), rr, deep)
        i += 1
    return no
def roofgear(f, a, b, y, rr, deep=4):
    """What stands on the fronts, out of reach: stovepipes, tanks on legs, aerials."""
    s = f.s; d = -1.4 if deep else -.2; at = lambda m, h=0, e=d: f.P(m, e, y + h); m = rr.uniform(a + 1, b - 1) if b - a > 2.4 else (a + b) / 2; k = rr.random()
    if k < .6:
        h = rr.uniform(1.5, 2.3) if deep else rr.uniform(.7, 1.2); s.add(hp.tube([at(m), at(m, h)], .08, IRON, 8), hp.lathe([(.17, 0), (.02, .12), (0, .12)], at=at(m, h + .08), mat=IRON, verts=9), hp.box((.5, .5, .5) if deep else (.3, .2, .3), at=at(m, .2 if deep else .12), mat=WALLM, bevel=.02, seg=1))
        if rr.random() < .5: s.emit('smoke', at(m, h + .15), scale=.12)
    if deep and rr.random() < .42 and b - a > 4: p = at(rr.uniform(a + 1.2, b - 1.2), 0, -2.5); watertank(s, p[0], p[2], y)
    if k > .5: m = rr.uniform(a + .6, b - .6); e = -.7 if deep else -.2; s.add(hp.tube([at(m, 0, e), at(m, 2.2, e)], .02, IRON, 5), *[hp.tube([at(m - w, h, e), at(m + w, h, e)], .012, IRON, 4) for h, w in ((2.1, .3), (1.9, .42), (1.7, .36))])
def block(s, sec, name, crown=7.6, seed=1, first=1, **k):
    """A tall block inside a section that nobody climbs: fronts on every side that shows, one height, a roof with its tanks."""
    x0, x1, _, _, z0, z1 = ext(col(sec, name)); H = TD + crown; no = first; rr = random.Random(seed)
    for i, (axis, face, n, a, b) in enumerate((('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1))):
        if any(c[0] <= a + .05 and c[1] >= b - .05 and c[3] >= H for c in covers(sec, axis, face, n)): continue
        no = fronts(s, sec, axis, face, n, a, b, seed=seed * 5 + i, deep=0, crown=(crown, crown), gear=False, back=False, first=no, **k); f = Face(s, axis, face, n); s.add(sheet([([f.P(a, -.4, H - .5), f.P(b, -.4, H - .5), f.P(b, -.4, H), f.P(a, -.4, H)], tuple(-v for v in f.N))], WALLM, 'inside', plain=True))
    flatroof(s, x0, x1, z0, z1, H - .5, 2.4)
    for i in range(max(1, round((x1 - x0) * (z1 - z0) / 60))): watertank(s, rr.uniform(x0 + 1.4, x1 - 1.4), rr.uniform(z0 + 1.4, z1 - 1.4), H - .5)
    return no
def rear(s, sec, z, x0, x1, prev, seed=3, keep=()):
    """The far side of the last section's front wall, with its gate."""
    g = ext(next(c for c in CAR[prev]['colliders'] if c['kind'] == 'door')); hw = g[1]; fronts(s, sec, 'z', z, -1, x0, x1, seed=seed, deep=0, crown=(7.9, 7.9), skip=[(-hw, hw, TD, g[3])], gear=False, back=False, cope=False, keep=[(-hw - .6, hw + .6), *keep]); f = Face(s, 'z', z, -1)
    for q in (-1, 1): f.box(*sorted((q * hw, q * (hw + .3))), -.01, .09, TD, g[3] + .3, 'M_t_slate', .015); f.lamp(q * (hw + .15), g[3] + .55, None, 1.2)
    f.box(-hw - .3, hw + .3, -.01, .1, g[3], g[3] + .34, 'M_t_slate', .015)
def wallwash(f, a0, a1, y, seed=1, out=.5):
    """The week's washing along a wall, between two brackets."""
    for a in (a0, a1): f.s.soft.append(hp.tube([f.P(a, 0, y - .3), f.P(a, out, y), f.P(a, 0, y)], .014, IRON, 5))
    washing(f.s, f.P(a0, out, y), f.P(a1, out, y), seed)
def watertank(s, x, z, y, r=.75, h=1.3, legs=.9):
    s.add([hp.strut((x + a * r * .72, y, z + b * r * .72), (x + a * r * .62, y + legs, z + b * r * .62), .09, .09, IRON, 0) for a in (-1, 1) for b in (-1, 1)], hp.box((r * 1.7, .08, r * 1.7), at=(x, y + legs, z), mat=IRON, bevel=0), hp.lathe([(0, 0), (r, 0), (r, h * .33), (r + .02, h * .34), (r, h * .36), (r, h * .66), (r + .02, h * .67), (r, h * .69), (r, h), (r + .05, h + .01), (0, h + .22)], at=(x, y + legs + .04, z), mat='M_y_galv', verts=18), hp.tube([(x, y + legs, z), (x, y - .02, z)], .035, 'M_y_galv', 6))

# ── steps
def flight(s, c, mat=WALLM):
    """Masonry steps whose nosings lie on the collider's slope; open underneath, as the collider is."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .18); dy, dz = (yb - ya) / n, (zb - za) / n; g = 1 if dz > 0 else -1; q = []; prof = [(za, ya)]
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; prof += [(z, y), (z + dz, y)]
    prof.append((zb, yb)); X = lines_(x0, x1, (), .9)
    for (z0, y0), (z1, y1) in zip(prof, prof[1:]):
        if abs(z0 - z1) + abs(y0 - y1) < .001: continue
        nn = (0, 1, 0) if abs(y1 - y0) < .001 else (0, 0, -g); q += [([(p, y0, z0), (r, y0, z0), (r, y1, z1), (p, y1, z1)], nn) for p, r in zip(X, X[1:])]
    t = .24; low = lambda z: max(ya - .02, yb - t - (yb - ya) * (zb - z) / (zb - za)); zl = zb - (zb - za) * (yb - t - ya + .02) / (yb - ya); q.append(([(x0, ya - .02, zl), (x1, ya - .02, zl), (x1, yb - t, zb), (x0, yb - t, zb)], (0, -1, 0)))
    for x, m in ((x0, -1), (x1, 1)):   # flanks: one strip under every step
        for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; q.append(([(x, low(z), z), (x, low(z + dz), z + dz), (x, y, z + dz), (x, y, z)], (m, 0, 0)))
    s.add(sheet(q, mat, 'steps', plain=True, sharp=30))
    for i in range(n): y, z = ya + dy * (i + .5), za + dz * i; s.small(rbox(x0 + .02, x1 - .02, y - .02, y + .006, *sorted((z - g * .012, z + g * .05)), WHITE, 0))
def ladder_steps(s, c):
    """Steep wooden steps between two roofs."""
    x0, x1 = c['c'][0] - c['s'][0] / 2, c['c'][0] + c['s'][0] / 2; za, ya, zb, yb = c['run']
    if ya > yb: za, ya, zb, yb = zb, yb, za, ya
    n = round((yb - ya) / .215); L = math.hypot(zb - za, yb - ya); a = math.degrees(math.atan2(yb - ya, abs(zb - za))) * (1 if zb < za else -1)
    for x in (x0 + .03, x1 - .03): s.add(wood((.06, .26, L + .1), (x, (ya + yb) / 2 - .1, (za + zb) / 2), (a, 0, 0)))
    for i in range(n): t = (i + .5) / n; s.add(wood((x1 - x0 - .1, .04, abs(zb - za) / n + .05), ((x0 + x1) / 2, ya + (yb - ya) * t - .02, za + (zb - za) * t), new=True, bevel=.006))

# ── the market
def uv_(o, f):
    """Own texture coordinates in metres, through the same attributes timber uses."""
    me = o.data; A = [me.attributes.new(k, 'FLOAT', 'CORNER') for k in ('y_u', 'y_v', 'y_f')]; co = [f(hp.CI @ v.co) for v in me.vertices]; li = [l.vertex_index for l in me.loops]; A[0].data.foreach_set('value', [co[i][0] for i in li]); A[1].data.foreach_set('value', [co[i][1] for i in li]); A[2].data.foreach_set('value', [1.0] * len(li)); return o
def cloth(o, dye=0, swing=0, striped=True):
    attr(o, 't_b', (dye + .5) / 8); attr(o, 't_g', swing)
    if not striped: o['paint2'] = True
    return o
def canopy(s, c, dye=0, seed=1, wall=None, stripes='x', drop=.26):
    """Canvas over a frame, its top on the collider's. wall: side it is fixed to ('l' 'r' 'f' 'b'); the stays go there, else posts are the stall's business."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); nx, nz = max(2, round((x1 - x0) / .6)), max(2, round((z1 - z0) / .6)); K = 2 if stripes == 'z' else 0
    vs = [(x0 + (x1 - x0) * i / nx, y1 - .012 - .03 * math.sin(math.pi * i / nx) * math.sin(math.pi * j / nz) * rr.uniform(.7, 1.2), z0 + (z1 - z0) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; o = mesh(vs, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], 'M_t_canvas', sharp=180); s.add(cloth(uv_(o, lambda p: (p[K], p[2 - K])), dye))
    for k, a, b, n in (('l', (x0, z0), (x0, z1), (-1, 0)), ('r', (x1, z0), (x1, z1), (1, 0)), ('f', (x0, z0), (x1, z0), (0, -1)), ('b', (x0, z1), (x1, z1), (0, 1))):
        if k == wall: continue
        L = math.dist(a, b); m = max(2, round(L / .34)); vs, fs = [], []; W = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        for i in range(m + 1):
            x, z = W(i / m); vs += [(x, y1 - .012, z), (x + n[0] * .02, y1 - drop * .72, z + n[1] * .02)]
            if i < m: x, z = W((i + .5) / m); vs.append((x + n[0] * .03, y1 - drop, z + n[1] * .03))
        for i in range(m): p = i * 3; fs.append((p, p + 1, p + 2, p + 4, p + 3))
        s.add(cloth(uv_(mesh(vs, fs, 'M_t_canvas', sharp=180), lambda p: (p[K] + (0 if (k in 'lr') == (K == 2) else .08), p[1])), dye, lambda p: .10 if p[1] < y1 - .1 else 0))
    f = lambda *a: s.add(wbox(*a)); y = y1 - .045; r = .025
    for z in (z0 + r, z1 - r): f(x0, x1, y - .05, y, z - r, z + r)
    for x in (x0 + r, x1 - r): f(x - r, x + r, y - .05, y, z0 + 2 * r, z1 - 2 * r)
    if wall:
        k = max(2, round(((z1 - z0) if wall in 'lr' else (x1 - x0)) / 2.4))
        for i in range(k + 1):
            t = i / k; hx, ox = (x0, x1 - .05) if wall == 'l' else (x1, x0 + .05); hz, oz = (z0, z1 - .05) if wall == 'f' else (z1, z0 + .05)
            if wall in 'lr': z = z0 + .06 + (z1 - z0 - .12) * t; s.add(hp.tube([(hx, y1 - .75, z), (hx + (ox - hx) * .8, y - .04, z)], .014, IRON, 5), wbox(*sorted((hx, ox)), y - .05, y, z - r, z + r))
            else: x = x0 + .06 + (x1 - x0 - .12) * t; s.add(hp.tube([(x, y1 - .75, hz), (x, y - .04, hz + (oz - hz) * .8)], .014, IRON, 5), wbox(x - r, x + r, y - .05, y, *sorted((hz, oz))))
def stall(s, c, top, goods='bread', dye=0, seed=1, face=1):
    """Counter with its goods left out, posts, canopy. face: side the customers stand on (+1: +Z or +X)."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); turn = z1 - z0 > x1 - x0; canopy(s, top, dye, seed, stripes='z' if turn else 'x'); T = ext(top)
    s.add(rbox(x0 + .04, x1 - .04, y0, y1 - .06, z0 + .04, z1 - .04, 'M_y_soot', 0)); n = 4
    for j in range(n):   # boards round the counter
        a, b = y0 + .03 + (y1 - .1 - y0) * j / n, y0 + (y1 - .1 - y0) * (j + 1) / n; o = rr.uniform(0, .006); new = rr.random() < .3; s.add(wbox(x0 + .01, x1 - .01, a, b, z0 + .012 + o, z0 + .04, new), wbox(x0 + .01, x1 - .01, a, b, z1 - .04, z1 - .012 - o, new), wbox(x0 + .012, x0 + .04, a, b, z0 + .04, z1 - .04, new), wbox(x1 - .04, x1 - .012, a, b, z0 + .04, z1 - .04, new))
    w = (z1 - z0) / 4; s.add([wbox(x0, x1, y1 - .055, y1, z0 + w * i, z0 + w * (i + 1) - .008, new=True, bevel=.006) for i in range(4)]); s.add([wbox(x - .035, x + .035, y0, T[2] + .06, z - .035, z + .035) for x in (x0 + .06, x1 - .06) for z in (z0 + .06, z1 - .06)])
    wares(s, x0 + .16, x1 - .16, z0 + .12, z1 - .12, y1, goods, rr)
    if turn: s.small(sign('st_scrip', (x1 - .012 if face > 0 else x0 + .012, y0 + .6, (z0 + z1) / 2), (face, 0, 0), height=.2, offset=.01))
    else: s.small(sign('st_scrip', ((x0 + x1) / 2, y0 + .6, z1 - .012 if face > 0 else z0 + .012), (0, 0, face), height=.2, offset=.01))
def wares(s, x0, x1, z0, z1, y, kind, rr):
    """Small goods in trays, on a counter or a ledge. They are detail: seen close by only."""
    n = max(1, round((x1 - x0) / .62)); m = max(1, round((z1 - z0) / .5)); w, d = (x1 - x0) / n, (z1 - z0) / m; kinds = dict(bread=('loaf', 'loaf', 'flour'), fruit=('fruit', 'fruit', 'pots'), tins=('tins', 'tins', 'jars'), cloth=('bolts', 'bolts', 'folded'), mixed=('jars', 'tins', 'fruit', 'loaf'), pots=('pots', 'pots', 'jars'))[kind]
    for i in range(n):
        for j in range(m):
            a, b, c, e = x0 + w * i + .02, x0 + w * (i + 1) - .02, z0 + d * j + .02, z0 + d * (j + 1) - .02; k = rr.choice(kinds); cx, cz = (a + b) / 2, (c + e) / 2
            if rr.random() < .08: continue
            if k in ('loaf', 'fruit', 'flour'): s.small([wbox(a, b, y, y + .07, *p) for p in ((c, c + .015), (e - .015, e))], [wbox(*p, y, y + .07, c, e) for p in ((a, a + .015), (b - .015, b))])
            if k == 'loaf': s.small([hp.sphere(.1, at=(a + .1 + (b - a - .2) * p / 2, y + .055 + .03 * (p % 2), c + .1 + (e - c - .2) * q), scale=(.75, .55, 1.3), rot=(0, rr.uniform(-20, 20), 0), mat='M_t_bread', seg=7, rings=4) for p in range(3) for q in range(2)])
            elif k == 'fruit': mat = rr.choice(('M_t_fruit', 'M_t_leaf', 'M_t_clay')); s.small([hp.sphere(.052, at=(a + .07 + p * .098 + (q % 2) * .04, y + .045 + rr.uniform(0, .05), c + .07 + q * .09), mat=mat, seg=7, rings=4) for p in range(int((b - a - .1) / .1)) for q in range(int((e - c - .08) / .09))])
            elif k == 'tins': s.small([hp.cyl(.045, .12, at=(a + .07 + p * .1, y + .06 + .122 * r, c + .07 + q * .1), mat=rr.choice(('M_t_tin', 'M_t_red2', 'M_t_blue', 'M_t_tin')), verts=8, bevel=0) for r in range(2) for p in range(int((b - a - .06) / .1) - r) for q in range(int((e - c - .06) / .1) - r)])
            elif k == 'jars': s.small([hp.lathe([(.0, 0), (.05, 0), (.05, .13), (.032, .16), (.036, .165), (.036, .19), (0, .19)], at=(a + .08 + p * .13, y, c + .08 + q * .14), mat=rr.choice(('M_t_pane', 'M_t_clay', 'M_t_white')), verts=8) for p in range(int((b - a - .06) / .13)) for q in range(int((e - c - .06) / .14))])
            elif k == 'pots': s.small([hp.lathe([(0, 0), (.09, 0), (.13, .1), (.12, .2), (.08, .24), (.095, .27), (.08, .27), (.06, .22)], at=(a + .15 + p * .28, y, cz), mat='M_t_clay', verts=10) for p in range(max(1, int((b - a) / .28)))])
            elif k == 'flour': s.small(sack((cx, y + .09, cz), (.34, .2, .26), rr, 7))
            else:
                for p in range(4 if k == 'bolts' else 3):
                    if k == 'bolts': o = hp.cyl(.052, e - c, at=(a + .07 + p * .115, y + .055, cz), axis='z', mat='M_t_canvas', verts=8, bevel=0)
                    else: o = hp.box((b - a - .06, .05, e - c - .04), at=(cx, y + .03 + p * .055, cz), mat='M_t_canvas', bevel=0)
                    s.small(cloth(o, rr.randrange(8), 0, False))
def sack(at, size, rr, seg=8, mat='M_t_sack', yaw=0):
    """A full sack lying down: soft box with pinched ends."""
    w, h, d = size; vs, fs = [], []; rings = ((-.5, .55, .5), (-.4, .92, .86), (0, 1, 1), (.4, .92, .86), (.5, .55, .5)); m = seg; r = random.Random(rr.random()); p = 3.2
    for t, kx, ky in rings:
        for i in range(m): a = math.tau * (i + .5) / m; cx, cy = math.cos(a), math.sin(a); q = (abs(cx) ** p + abs(cy) ** p) ** (-1 / p); vs.append((w * t * r.uniform(.98, 1.02), h / 2 * cy * q * ky * r.uniform(.94, 1.04), d / 2 * cx * q * kx * r.uniform(.96, 1.03)))
    for k in range(len(rings) - 1): fs += [(k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i) for i in range(m)]
    fs += [tuple(range(m)), tuple(range((len(rings) - 1) * m, len(rings) * m))[::-1]]; return hp.move(mesh(vs, fs, mat, fix=True, sharp=60), at=at, rot=(0, yaw, 0))
def sacks(s, c, seed=1):
    """A stack of filled sacks, laid in bond, filling its collider."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); turn = z1 - z0 > x1 - x0; W, D = (z1 - z0, x1 - x0) if turn else (x1 - x0, z1 - z0); H = y1 - y0; n = 5; h = H / n; o = []; put = dict(at=((x0 + x1) / 2, y0, (z0 + z1) / 2), rot=(0, 90 if turn else 0, 0))
    for j in range(n):
        if j % 2 == 0: k = round(W / .84); o += [sack((-W / 2 + W / k * (i + .5) + rr.uniform(-.015, .015), h * (j + .5), D * (q - .5) * .5), (W / k + .02, h * 1.12, D / 2 + .01), rr, 8, yaw=rr.uniform(-3, 3)) for i in range(k) for q in range(2)]
        else: k = round(W / .56); o += [sack((-W / 2 + W / k * (i + .5) + rr.uniform(-.015, .015), h * (j + .5), rr.uniform(-.01, .01)), (D - .02, h * 1.12, W / k + .01), rr, 8, yaw=90 + rr.uniform(-3, 3)) for i in range(k)]
    s.add(hp.move(o, **put)); s.small([hp.move([sign('st_salt', (rr.uniform(-.5, .5), h * 2.5, q * (D / 2 - .005)), (0, 0, q), height=.13, offset=.02)], **put) for q in (-1, 1)])
def packing(s, c, seed=1, tag=None):
    """Packing case of raw boards, filling its box."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); w, h, d = x1 - x0, y1 - y0, z1 - z0; X, Z = w / 2, d / 2; t = .03; o = [rbox(-X + .05, X - .05, .02, h - .05, -Z + .05, Z - .05, 'M_y_soot', 0)]; n = max(4, round(h / .2)); k = (h - .02) / n; new = rr.random() < .5
    for i in range(n): a, b = .01 + k * i, .01 + k * (i + 1) - .012; o += [wbox(-X + t, X - t, a, b, *sorted((g * (Z - t), g * (Z - 2 * t))), new) for g in (-1, 1)] + [wbox(*sorted((g * (X - t), g * (X - 2 * t))), a, b, -Z + t, Z - t, new) for g in (-1, 1)]
    m = max(4, round(d / .22)); o += [wbox(-X, X, h - t, h, -Z + d * i / m + .005, -Z + d * (i + 1) / m - .005, new) for i in range(m)]; b = .11
    for g in (-1, 1): o += [wbox(*sorted((q * X, q * (X - b))), 0, h - t, *sorted((g * Z, g * (Z - t))), not new) for q in (-1, 1)] + [wbox(*sorted((g * X, g * (X - t))), 0, h - t, *sorted((q * (Z - t), q * (Z - b))), not new) for q in (-1, 1)] + [wbox(-X + b, X - b, y, y + b, *sorted((g * Z, g * (Z - t))), not new) for y in (0, h - t - b)] + [wbox(*sorted((g * X, g * (X - t))), y, y + b, -Z + b, Z - b, not new) for y in (0, h - t - b)]
    at = ((x0 + x1) / 2, y0, (z0 + z1) / 2); s.add(hp.move(o, at=at)); s.small(hp.move([sign(tag or 'st_company', (0, h * .55, g * (Z - t)), (0, 0, g), height=.3 if tag else .1, offset=.006) for g in (-1, 1)], at=at))
def planter(s, c, seed=1):
    """Trough of block with a coping and whatever survives in salted soil."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); t = .16; y = y1 - .09
    for axis, face, n, a, b in (('x', x0, -1, z0, z1), ('x', x1, 1, z0, z1), ('z', z0, -1, x0, x1), ('z', z1, 1, x0, x1)): Face(s, axis, face, n).close(a, b, y0, y - .05, True, .28, .5 if seed % 2 else 1.0, cell=1.4)
    s.add(lime([rbox(x0 - .02, x1 + .02, y - .06, y1, z0 - .02, z0 + t, WALLM, .02), rbox(x0 - .02, x1 + .02, y - .06, y1, z1 - t, z1 + .02, WALLM, .02), rbox(x0 - .02, x0 + t, y - .06, y1, z0 + t, z1 - t, WALLM, .02), rbox(x1 - t, x1 + .02, y - .06, y1, z0 + t, z1 - t, WALLM, .02)]), rbox(x0 + t - .02, x1 - t + .02, y - .12, y - .02, z0 + t - .02, z1 - t + .02, 'M_t_earth', 0, grid=.5)); L = max(x1 - x0, z1 - z0); turn = z1 - z0 > x1 - x0; k = max(2, round(L / .85))
    for i in range(k):
        a = -L / 2 + L * (i + .5) / k + rr.uniform(-.1, .1); p = ((x0 + x1) / 2 + (0 if turn else a) + rr.uniform(-.06, .06), y - .03, (z0 + z1) / 2 + (a if turn else 0) + rr.uniform(-.06, .06))
        s.soft.append(agave(p, rr.uniform(.3, .46), rr)) if rr.random() < .62 else s.soft.extend(shrub(p, rr.uniform(.45, .75), rr))
def agave(at, r, rr, n=9):
    vs, fs = [], []
    for i in range(n):
        a = i * 2.4 + rr.uniform(-.2, .2); el = .35 + 1.0 * i / n; L = r * rr.uniform(.85, 1.15) * (1.15 - .35 * i / n); u = Vector((math.cos(a), 0, math.sin(a))); w = Vector((-u.z, 0, u.x)); o = len(vs)
        for t, b in ((0, .13), (.45, .17), (.8, .1), (1, .004)): c = Vector(at) + u * (L * t * math.cos(el) + .02) + Vector((0, 1, 0)) * (L * (t * math.sin(el) * 1.25 - .18 * t * t)); W = w * b * r; vs += [tuple(c - W + Vector((0, .05 * r, 0))), tuple(c), tuple(c + W + Vector((0, .05 * r, 0)))]
        for j in range(3): p = o + j * 3; fs += [(p, p + 1, p + 4, p + 3), (p + 1, p + 2, p + 5, p + 4)]
    m = len(vs); return mesh(vs + [(x, y - .008, z) for x, y, z in vs], [f[::-1] for f in fs] + [tuple(i + m for i in f) for f in fs], 'M_t_leaf', sharp=50)
def shrub(at, h, rr):
    o = []; tips = []; vs, fs = [], []
    for i in range(7): a = rr.uniform(0, math.tau); b = rr.uniform(.12, .42) * h; p = Vector(at); m = p + Vector((math.cos(a) * b * .4, h * .5, math.sin(a) * b * .4)); e = p + Vector((math.cos(a) * b, h * rr.uniform(.75, 1.05), math.sin(a) * b)); o.append(hp.tube([tuple(p), tuple(m), tuple(e)], .009, 'M_t_twig', 4, caps=False)); tips += [m.lerp(e, t) for t in (.35, .7, 1)]
    for t in tips:
        for _ in range(3): d = Vector((rr.uniform(-1, 1), rr.uniform(-.3, .9), rr.uniform(-1, 1))).normalized(); w = d.cross(Vector((0, 1, .3))).normalized() * .022; k = len(vs); l = rr.uniform(.07, .13); vs += [tuple(t), tuple(t + d * l * .5 + w), tuple(t + d * l), tuple(t + d * l * .5 - w)]; fs.append((k, k + 1, k + 2, k + 3))
    m = len(vs); return [*o, mesh(vs + [(x, y - .001, z) for x, y, z in vs], fs + [tuple(i + m for i in f[::-1]) for f in fs], 'M_t_leaf', sharp=5)]
def washing(s, a, b, seed=1, sag=.12, fill=.85):
    """A line from a to b with the week's washing. Cloth is soft: nothing stops on it."""
    rr = random.Random(seed); a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; at = lambda t: a.lerp(b, t) - Vector((0, 4 * sag * t * (1 - t), 0)); s.soft.append(hp.tube([tuple(at(i / 10)) for i in range(11)], .007, IRON, 4, caps=False)); x = .3
    while x < L - .5:
        k = rr.choice(('sheet', 'shirt', 'cloth', 'cloth', 'trousers', 'gap')); w, h = dict(sheet=(1.3, 1.05), shirt=(.62, .72), cloth=(.5, .6), trousers=(.44, .95), gap=(.4, 0))[k]
        if x + w > L - .25: break
        if h and rr.random() < fill:
            nx, ny = (5, 4) if k == 'sheet' else (3, 3); P = lambda u, v: at((x + u * w) / L) - Vector((0, v * h + .02 * math.sin(u * 9), 0)); dye = dict(sheet=(4, 5), shirt=(4, 5, 6, 1), cloth=(0, 2, 3, 6), trousers=(1, 7))[k]; vs = [tuple(P(i / nx, j / ny)) for j in range(ny + 1) for i in range(nx + 1)]; fs = [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(ny) for i in range(nx) if not (k == 'trousers' and i == 1 and j > 0)]
            if k == 'shirt': m = len(vs); vs += [tuple(P(-.32, .05)), tuple(P(-.26, .36)), tuple(P(1.32, .05)), tuple(P(1.26, .36))]; fs += [(m, m + 1, nx + 1, 0), (nx, 2 * nx + 1, m + 3, m + 2)]
            top = max(v[1] for v in vs); o = mesh(vs, fs, 'M_t_canvas', sharp=180); uv_(o, lambda p: ((Vector(p) - a).dot(d), p[1])); s.soft.append(cloth(o, rr.choice(dye), lambda p, top=top: max(0, min(1, (top - p[1]) / .95)) * .55, striped=k == 'cloth'))
        x += w + rr.uniform(.06, .3)

# ── the ropeway's iron
def dirs(line, i):
    """Unit directions of the cable before and after support i."""
    p = line['pts']; u = lambda a, b: (Vector(b) - Vector(a)).normalized(); return u(p[i - 1], p[i]) if i else u(p[0], p[1]), u(p[i], p[i + 1]) if i < len(p) - 1 else u(p[-2], p[-1])
def head(s, at, din, dout):
    """Saddle that carries the cable at `at`: a yoke under an arm. The sheaves themselves turn, so they are made in the game (src/convoy/ropes.js)."""
    p = Vector(at); up = Vector((0, 1, 0))
    for d, g in ((din, -1), (dout, 1)):
        h = Vector((d.x, 0, d.z)).normalized() * .3 * g; side = Vector((-h.z, 0, h.x)).normalized(); c = p + h; s.add([hp.box((.05, .34, .16), at=tuple(c + side * k * .09 + up * .16), rot=(0, math.degrees(math.atan2(h.x, h.z)), 0), mat=IRON, bevel=0) for k in (-1, 1)], hp.tube([tuple(c + side * .13 + up * .12), tuple(c - side * .13 + up * .12)], .022, 'M_y_bright', 6), hp.between(p + up * .36, c + h * .3 + up * .36, lambda L: hp.box((.24, L, .07), mat='M_t_slate', bevel=0)))
def pylon(s, sec, c):
    """Lattice mast beside the cable, an arm over it, a lamp that goes amber when the line is held."""
    x0, x1, y0, y1, z0, z1 = ext(c); L = next(l for l in CAR[sec]['lines'] if l['id'] == c['line']); i = c['i']; p = Vector(L['pts'][i]); m = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2)); mat = 'M_t_slate'; up = Vector((0, 1, 0))
    s.add(rbox(x0, x1, y0 - .05, y0 + .55, z0, z1, WALLM, .03)); s.small(stripes((x0, y0 + .3, z1), (x1, y0 + .3, z1), .3, (0, 0, 1), 'hazard_short'), stripes((x1, y0 + .3, z0), (x0, y0 + .3, z0), .3, (0, 0, -1), 'hazard_short')); lattice(s, x0 + .03, x1 - .03, z0 + .03, z1 - .03, y0 + .55, y1, .85, .07, mat, .028); y = p.y + .46; a = Vector((m.x, y, m.z)); b = Vector((p.x, y, p.z)); d = (b - a).normalized(); e = b + d * .22; T = max(y1, y + .1)
    s.add(rbox(x0, x1, y1 - .06, T + .02, z0, z1, mat, .012)); k = d.cross(up) * .1; s.add([hp.strut(tuple(a + k * g), tuple(e + k * g), .07, .16, mat, .008) for g in (-1, 1)], hp.strut((m.x, y - 1.2, m.z), tuple(a.lerp(b, .5) - up * .06), .07, .07, mat, 0), hp.strut((m.x, T + .7, m.z), tuple(b + up * .05), .035, .035, IRON, 0), hp.strut((m.x, T - .05, m.z), (m.x, T + .75, m.z), .08, .08, mat, 0)); head(s, p, *dirs(L, i))
    pylamp(s, b + d * .3, f'pylon_{c["line"]}_{i}'); s.small(sign('drop', (m.x, y0 + 2.0, z1 + .012), (0, 0, 1), height=.42, offset=.012)); s.add(rbox(m.x - .33, m.x + .33, y0 + 1.79, y0 + 2.21, z1 - .01, z1 + .012, IRON, 0))
def pylamp(s, q, name): s.add(hp.box((.14, .2, .14), at=tuple(q + Vector((0, .02, 0))), mat=IRON, bevel=.01, seg=1), hp.sphere(.07, at=tuple(q + Vector((0, -.1, 0))), mat='M_t_pane', seg=8, rings=5)); s.light(tuple(q + Vector((0, -.16, 0))), 'amber', name=name, size=1.7)
def bracket(s, sec, line, i, wall, mast=None):
    """Cable support on a house. wall: (axis, face, n) it is bolted to; mast: height it is bolted at, when the wall is lower than the cable."""
    L = next(l for l in CAR[sec]['lines'] if l['id'] == line); p = Vector(L['pts'][i]); axis, face, n = wall; mat = 'M_t_slate'; Y = p.y + .46; w = Vector((face, Y, p.z)) if axis == 'x' else Vector((p.x, Y, face)); N = Vector((n, 0, 0)) if axis == 'x' else Vector((0, 0, n)); up = Vector((0, 1, 0)); A = N.cross(up); flat_ = lambda u, v, t: (u, v, t) if axis == 'z' else (t, v, u)
    if mast is not None: root = w + N * .07; s.add(hp.strut((root.x, mast - 1.5, root.z), (root.x, Y + .35, root.z), .11, .11, mat, .008), [hp.box(flat_(.34, .16, .05), at=tuple(Vector((root.x, yy, root.z)) - N * .05), mat=IRON, bevel=.008, seg=1) for yy in (mast - .3, mast - 1.3)])
    else: root = w; s.add(hp.box(flat_(.5, .7, .06), at=tuple(w + N * .03), mat=IRON, bevel=.01, seg=1))
    b = Vector((p.x, Y, p.z)); s.add([hp.strut(tuple(root + A * g), tuple(b + N * .2 + A * g), .07, .15, mat, .008) for g in (-.1, .1)], hp.strut(tuple(root - up * .75), tuple(root.lerp(b, .45) - up * .05), .06, .06, mat, 0)); head(s, p, *dirs(L, i)); pylamp(s, b + N * .3, f'pylon_{line}_{i}')
def hoods(s, sec):
    """Where the lines go through the fronts: {(axis, face): [rectangles]} for fronts(skip=...), and a timbered mouth at each, dark for 3.6 m."""
    out = {}; W, _, L = CAR[sec]['size']
    for m in CAR[sec]['markers']:
        if m['type'] != 'portal': continue
        _, line, end = m['name'].split('_'); x, y, z = m['p']; axis, face, n, a = ('x', math.copysign(W / 2 - .4, x), -1 if x > 0 else 1, z) if abs(abs(x) - W / 2) < .01 else ('z', math.copysign(L / 2 - .4, z), -1 if z > 0 else 1, x)
        y0, y1, hw = y - 1.35, y + 2.72, 1.3; out.setdefault((axis, round(face, 2)), []).append((a - hw, a + hw, y0, y1)); f = Face(s, axis, face, n); D = 3.6; t = .2; q = [([f.P(e, 0, y0), f.P(e, -D, y0), f.P(e, -D, y1), f.P(e, 0, y1)], tuple(v * g for v in f.A)) for e, g in ((a - hw, 1), (a + hw, -1))]
        q += [([f.P(a - hw, 0, yy), f.P(a + hw, 0, yy), f.P(a + hw, -D, yy), f.P(a - hw, -D, yy)], (0, g, 0)) for yy, g in ((y0, 1), (y1, -1))] + [([f.P(a - hw, -D, y0), f.P(a + hw, -D, y0), f.P(a + hw, -D, y1), f.P(a - hw, -D, y1)], f.N)]; s.add(sheet(q, 'M_y_soot', 'mouth'))
        for u, v, p, r_ in ((a - hw - t, a - hw, y0 - t, y1 + t), (a + hw, a + hw + t, y0 - t, y1 + t), (a - hw, a + hw, y1, y1 + t), (a - hw, a + hw, y0 - t, y0)): f.beam(u, v, -.3, .06, p, r_, bevel=.012)
        s.small(stripes(f.P(a - f.right * hw, .062, y0 - .1), f.P(a + f.right * hw, .062, y0 - .1), .15, f.N, 'hazard_short')); f.sign('noride', a, y0 - .5, .34); s.light(f.P(a, .3, y1 + .1), 'amber', name=f'portal_{line}_{end}', size=1.4, intensity=.6)
    return out
def town_gate(s, sec, name, title, crown=7.9, mat=None):
    """Iron gate that rises between two skins of the front wall."""
    c = col(sec, name); x0, x1, y0, y1, z0, z1 = ext(c); hw, h = x1, y1 - y0; W0, _, L = CAR[sec]['size']; f = -L / 2; Z0, Z1 = f, f + .4; H = TD + max(crown, 2 * h + .5); g = Face(s, 'z', Z1, 1, 5); at = c['c']
    Face(s, 'z', Z1, 1, 5).close(-hw, hw, y1, H, False, 0, mat=mat)
    for z, n in ((Z1, 1), (Z0, -1)): s.add(rbox(-hw, hw, y1, H, *sorted((z - n * .035, z - n * .04)), 'M_y_soot', 0))
    lime(g.box(-hw, hw, -.44, .06, H - .02, H + .1, WALLM, .02, grid=3))
    for q in (-1, 1): g.box(*sorted((q * hw, q * (hw + .32))), -.01, .09, TD, y1 + .3, 'M_t_slate', .015); g.box(*sorted((q * hw, q * (hw + .1))), .09, .12, TD, y1, IRON); s.small(stripes((q * (hw + .16), TD + .1, Z1 + .092), (q * (hw + .16), TD + 1.5, Z1 + .092), .22, (0, 0, 1), 'hazard_short')); s.add(rbox(*sorted((q * hw, q * (hw + .12))), TD, y1, Z0, Z1, WALLM, 0))
    g.box(-hw - .32, hw + .32, -.01, .1, y1, y1 + .36, 'M_t_slate', .015); g.sign(title, 0, y1 + .95, .62); g.lamp(-hw - .16, y1 + .62, 'gate_l', 1.25); g.lamp(hw + .16, y1 + .62, 'gate_r', 1.25); g.sign('curfew', -hw - 1.4, TD + 2.0, .62); g.bill('bill_rules', hw + .85, TD + 1.7, .66, 2); g.bill('bill_arrears', hw + 1.4, TD + 1.62, .62, -3)
    leafs = door_panel(x1 - x0 - .03, h, .24, 'M_t_slate', 5, at); old = [o for o in leafs if o.get('decal')]; leafs = [o for o in leafs if not o.get('decal')]; [bpy.data.objects.remove(o) for o in old]
    s.node(f'DYN_{name}', leafs + [sign('closed', (0, at[1] + .1, at[2] + q * .125), (0, 0, q), height=.5) for q in (-1, 1)], at, moved=True)
def heaps(s, sec):
    """The pooled heaps of dropped salt: two tonnes, cover height. Shown and placed by their colliders."""
    for i, c in enumerate(cols(sec, 'heap')):
        r, h = c['r'], c['h']; kit.R.seed(5 + i); o = salt_heap(0, 0, 0, r, r, h, 16, .16, 'M_salt'); rr = random.Random(i); vs, fs = [], []
        for _ in range(26):
            a = rr.uniform(0, math.tau); d = rr.uniform(.35, 1.12) * r; q = rr.uniform(.03, .1); y = max(.02, h * (1 - (d / r) ** 1.1) * .9); k = len(vs); m = hp.xf((0, 0, 0), (rr.uniform(0, 90), rr.uniform(0, 90), 0)).to_3x3()
            for b in ((1, 1, 1), (-1, 1, 1), (-1, -1, 1), (1, -1, 1), (1, 1, -1), (-1, 1, -1), (-1, -1, -1), (1, -1, -1)): v = m @ (Vector(b) * q * .6); vs.append((math.cos(a) * d + v.x, y + v.y, math.sin(a) * d + v.z))
            fs += [(k, k + 1, k + 2, k + 3), (k + 7, k + 6, k + 5, k + 4), (k, k + 4, k + 5, k + 1), (k + 2, k + 6, k + 7, k + 3), (k + 1, k + 5, k + 6, k + 2), (k, k + 3, k + 7, k + 4)]
        s.node(f'DYN_{c["name"]}', hp.move([o, mesh(vs, fs, 'M_salt', fix=True, sharp=20)], at=(0, -h / 2, 0)), (0, 0, 0), moved=True)
def common(s, sec):
    """Everything whose shape follows from its collider alone."""
    for i, c in enumerate(CAR[sec]['colliders']):
        k = c['kind']; seed = i * 13 + len(sec); n = c['name']; conc = c.get('surface') == 'concrete'
        if k == 'pylon': pylon(s, sec, c)
        elif k == 'panel': panel(s, sec, c)
        elif k == 'parapet': parapet(s, c)
        elif k == 'cover' and n.startswith('planter'): planter(s, c, seed)
        elif k == 'cover' and n.startswith('sacks'): sacks(s, c, seed)
        elif k == 'crate' and n.startswith('crate'): packing(s, c, seed, (None, 'st_salt', 'st_b9')[seed % 3])
        elif k in ('stairs', 'ladder') and conc: flight(s, c)
        elif k == 'ladder': ladder_steps(s, c)
    heaps(s, sec)
def footprints(sec): return [(e[0], e[1], e[4], e[5]) for c in CAR[sec]['colliders'] if c['kind'] in ('front', 'house', 'dock') and c['type'] == 'box' and c.get('part') != 'slab' for e in [ext(c)] if e[2] < TD + .1 and min(e[1] - e[0], e[5] - e[4]) > .5]
def grating(s, x, z, w=1.0, y=TD):
    """Cast grate over a duct, flush with the street."""
    n = 9; h = w / 2; s.add(bars([(x - h + .05, x + h - .05, z - h + w * (i + .5) / n - .02, z - h + w * (i + .5) / n + .02) for i in range(n)], y - .04, y + .008, IRON), bars([(x - h, x + h, z - h, z - h + .06), (x - h, x + h, z + h - .06, z + h), (x - h, x - h + .06, z - h, z + h), (x + h - .06, x + h, z - h, z + h)], y - .04, y + .01, IRON), rbox(x - h, x + h, y + .001, y + .003, z - h, z + h, 'M_y_soot', 0))
