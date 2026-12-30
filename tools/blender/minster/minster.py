"""The four sections of the minster.  run.sh tools/blender/minster/minster.py close|nave|chapter|crossing [--fast | --nobake]   ->  convoy/minster_<section>.glb
Not in here: what docs/handoff/minsterart.md lists as somebody else's (stones, slabs, corbels, loads, gargoyles, plates, awnings, the rain dial, the dish, the Crown)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mkit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = MSet(SEC); C = CAR[SEC]; W, _, L = C['size']; X, Z = W / 2, L / 2; K = lambda *k: [c for c in C['colliders'] if c['kind'] in k]; N = lambda n: next(c for c in C['colliders'] if c['name'] == n); q = random.Random(SEC); LAMPS = list(enumerate([m for m in C['markers'] if m['type'] == 'light'], 1))
OWN = {'close': {'lych_roof'}, 'nave': set(), 'chapter': {f'frame_{n}' for n in ('h_bell_1', 'h_bell_2', 'h_bell_3', 'h_tenor')}, 'crossing': set()}[SEC]
h = Hall_(SEC, own=OWN); h.far = lambda k, at, n: False; ROOFED = SEC != 'close'; H = C['roofs'][0]['y']; PITS = C['pits']; inpit = lambda p, e=.02: any(x0 - e < p[0] < x1 + e and z0 - e < p[2] < z1 + e for x0, z0, x1, z1 in PITS)
#: how high the neighbour stands behind the wall at the rear and at the front
BACK = {'close': 0, 'nave': 8.6, 'chapter': 12, 'crossing': 12}[SEC]; FORE = {'close': 12, 'nave': 12, 'chapter': 20.6, 'crossing': 0}[SEC]
def outer(p, n):
    """A face on the outside of the section."""
    x, y, z = p; return abs(abs(x) - X) < .02 and n[0] * x > 0 or abs(abs(z) - Z) < .02 and n[2] * z > 0
def hidden(p, n):
    x, y, z = p; return y < -.55 and outer(p, n) or n[1] < 0 and y < .4 and not inpit(p) or abs(abs(z) - Z) < .02 and n[2] * z > 0 and y < (BACK if z > 0 else FORE) or y < CR - .02
def common(crypt=False):
    for c in C['colliders']:
        k = c['kind']
        if k == 'door': door(s, c)
        elif k == 'pew': pew(s, c)
        elif k == 'rail': ck.rail(s, c, IRON)
        elif k == 'cover' and c['name'][:6] != 'plinth': chest(s, c)
        elif k == 'crate': coffer(s, c)
def lit(watts, skip=(), reach=1.3):
    """Every lamp of the layout: on the wall if one is near, else hung from whatever is over it."""
    for i, m in LAMPS:
        x, y, z = m['p']
        if i in skip: continue
        w = watts(m) if callable(watts) else watts; near = min(((d, a) for a in ((1, 0), (-1, 0), (0, 1), (0, -1)) for d in np.arange(.05, reach, .05) if h.solid(x + a[0] * d, y + .3, z + a[1] * d)), default=None)
        if near: lamp(s, m, i, w, ('wall', near[1], near[0])); continue
        up = next((v for v in np.arange(y + .4, y + 22, .1) if h.solid(x, v, z)), None); lamp(s, m, i, w, ('hang', up) if up else ('pole', S))
def ground(p, n, kind, name):
    """Granite by where it lies."""
    if kind in ('crypt', 'drain') or n[1] <= 0 and p[1] < S - .01 and kind != 'rib' and kind != 'pillar': return GRAN, .25
    if kind == 'pillar' and p[1] < S - .3: return GRAN, .25   # legs in the crypt: rough and dark, or somebody takes them for salt
    if kind == 'rib': return GRAN, .5
    if n[1] > 0 and p[1] < S + .01: return GRAN, .75
    if kind in ('pillar', 'beam', 'dais', 'altar'): return GRAN, .5
    return GRAN, 1
def below(p, n): return p[1] < S - .02 and (inpit(p) if SEC != 'close' else False)
def shellwalls(mat, y0=0):
    """The outside, coarse: nobody stands there, but a camera flies past."""
    h.build(s, mat, lambda p, n: hidden(p, n) or not outer(p, n), cell=2.6)
def cryptwork():
    """Haunches under the ribs, niches with somebody in them, water."""
    for c in K('pillar'):
        x0, x1, y0, y1, z0, z1 = ext(c)
        if y0 > CR + .1: continue
        x, z = (x0 + x1) / 2, (z0 + z1) / 2; r = (x1 - x0) / 2; s.add(gb(x0 - .08, x1 + .08, CR, CR + .22, z0 - .08, z1 + .08, .03), gb(x0 - .07, x1 + .07, y1 - .2, y1, z0 - .07, z1 + .07, .03))
        for P, m in ((Side('x', x1, 1), z), (Side('x', x0, -1), z), (Side('z', z1, 1), x), (Side('z', z0, -1), x)):
            w = r * .92; arc = [(1.25 * (1 - math.cos(t)), 1.0 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 6)]; pts = [(a, y1 - 1.0 + b) for a, b in arc]; qs = []
            for (a0, b0), (a1, b1) in zip(pts, pts[1:]): qs += [([P(m - w, a0, b0), P(m + w, a0, b0), P(m + w, a1, b1), P(m - w, a1, b1)], tuple(u - v for u, v in zip(P(0, 1, -1), P(0, 0, 0))))] + [([P(m + g * w, a0, b0), P(m + g * w, a1, b1), P(m + g * w, a1, y1), P(m + g * w, a0, y1)], tuple(u - v for u, v in zip(P(g, 0, 0), P(0, 0, 0)))) for g in (-1, 1)]
            s.add(variant(sheet(qs, GRAN, 'haunch', sharp=40), .25))
        for P, m in ((Side('x', x1, 1), z), (Side('x', x0, -1), z)):   # a candle on a bracket: somebody comes down here
            u = P(m, .13, CR + 1.95); s.add(sticks([(P(m, 0, CR + 1.90), u, .03), ((u[0], CR + 1.95, u[2]), (u[0], CR + 2.10, u[2]), .045)], IRON), variant(hp.lathe([(0, 0), (.016, .025), (0, .09)], at=(u[0], CR + 2.10, u[2]), mat=LENS, verts=5), .5)); s.lamps.append((P(m, .45, CR + 2.3), 80, None, 0, .1)); s.tag(f'CANDLE_{s.count("candle")}', P(m, .13, CR + 2.15))
def niches(P, at, w=1.9, y=CR + .7):
    for i, a in enumerate(at): O = pointed(w / 2, 1.5, 5, 1.2); s.add(dressed(sticks([(P(a + p, .05, y + u), P(a + r, .05, y + v), (.14, .14)) for (p, u), (r, v) in zip(O, O[1:])], GRAN)), P.box(a - w / 2, a + w / 2, .0, .012, y, y + .95, VOID), pb(P, a - w / 2 - .1, a + w / 2 + .1, 0, .12, y - .14, y, bevel=.015), pb(P, a - w / 2 + .2, a + w / 2 - .2, .0, .05, y, y + .42, bevel=.02)); (i % 3 == 1) and (s.lamps.append((P(a, .5, y + 1.0), 120, None, 0, .1)), s.add(sticks([(P(a, .08, y), P(a, .08, y + .60), .05)], TALLOW), variant(hp.lathe([(0, 0), (.016, .025), (0, .09)], at=P(a, .08, y + .60), mat=LENS, verts=5), .5)), s.tag(f'CANDLE_{s.count("candle")}', P(a, .08, y + .65))); (i % 3 == 0) and s.add(sign(f'grave_{1 + (i // 3) % 6}', P(a, .052, y + .22), P.N, height=.34, offset=.004))

if SEC == 'close':
    path_ = lambda x, z: abs(x) < 2.5 or x < -17.8 or abs(z - 14.2) < 1.3 and x < 0 or abs(z + 2.2) < 1.8 or abs(z + 12) < 1.6 or z > 33.6 or z < -29.4 or abs(x - 5) < 2.4 and -4 < z < 1
    def mat(p, n, kind, name, surf):
        if kind == 'roof': return (OAK, .004) if n[1] < 0 else (SHEET, 1) if n[1] > 0 else (SHEET, .5)
        g = ground(p, n, kind, name); return (GRAN, .75 if path_(p[0], p[2]) else .25) if g[1] == .75 else g
    h.build(s, mat, hidden, cell=1.15); common()
    [flight(s, c) for c in K('stairs')]
    # The west front of the nave, as far as it belongs to this side: built here up to its own height.
    wf, wb, wl, wr = Side('z', -35.4, 1), Side('z', 35.4, -1), Side('x', -23.4, 1), Side('x', 23.4, -1); T = S + 8
    portal(s, 0, -35.4, 1, title='sec_nave', orders=3, H=.55); dress(s, wf, -23.4, 23.4, S, T, at=(-20.6, -14.4, -8.2, 8.2, 14.4, 20.6), skip=((-3.2, 3.2),), course=(S + 4.6,)); [lancet(s, wf, x, S + 2.0, 1.5, 4.9, i % 4, within=False) for i, x in enumerate((-17.5, -11.3, 11.3, 17.5))]; [lancet(s, wf, x, S + 5.1, .8, 2.3, i % 4, within=False) for i, x in enumerate((-5.6, 5.6))]; letter(s, 'minster', wf, 0, S + 6.55, 1.0, .01); letter(s, 'founded', wf, 0, S + 5.55, .62, .01)
    s.add(gb(-23.9, 23.9, T - .02, T + .16, -36.0, -35.05, .02, 1.6)); [s.add(hp.lathe([(.34, 0), (.34, .2), (.22, .3), (.10, 1.1), (.13, 1.2), (.05, 1.5), (0, 1.75)], at=(x, T + .14, -35.6), mat=GRAN, verts=8)) for x in (-20.6, -14.4, -8.2, 8.2, 14.4, 20.6)]
    # Walls of the yard: a coping, buttresses, crosses on them; the wall across the path with its gable.
    for P, a, b, sk_ in ((wl, -35.4, 35.4, ()), (wr, -35.4, 35.4, ()), (wb, -23.4, 23.4, ())): dress(s, P, a, b, S, S + 4, at=() if P is wl else np.arange(a + 3.4, b - 1, 7.1), top=False, dado=.75); s.add(pb(P, a, b, -.62, .10, S + 3.96, S + 4.14, bevel=.02, grid=1.5))
    p1, p2 = Side('z', 20.4, 1), Side('z', 19.6, -1)
    for P in (p1, p2):
        dress(s, P, -23.4, 23.4, S, S + 3.8, at=(-20, -14.6, -9.2, 9.2, 14.6, 20), skip=((-2.2, 2.2),), top=False, dado=.75); [s.add(pb(P, *sorted((g * 2.0, g * 2.42)), 0, .09, S, S + 5.3, bevel=.015, grid=1.1), pb(P, *sorted((g * 1.98, g * 2.5)), 0, .13, S + 3.3, S + 3.55, bevel=.02)) for g in (-1, 1)]
        s.add(pb(P, -2.9, 2.9, 0, .08, S + 5.24, S + 5.40, bevel=.015), pb(P, -3.0, 3.0, -.42, .12, S + 5.95, S + 6.12, bevel=.02)); letter(s, 'ground', P, 0, S + 5.66, .42, .01)
    [s.add(gb(a, b, S + 3.78, S + 3.95, 19.5, 20.5, .02, 1.6)) for a, b in ((-23.4, -2.85), (2.85, 23.4))]; [gable(s, -3.0, 3.0, S + 6.1, 1.6, z, n, step=1.0) for z, n in ((19.75, -1), (20.25, 1))]; s.add([dressed(bar((g * 3.15, S + 6.08, 20), (0, S + 7.78, 20), .74, .16, GRAN)) for g in (-1, 1)]); s.add(cross(0, 20, S + 7.8, 1.3)[0]); gutter(s, (-2.0, S + 5.12, 20.2), (2.0, S + 5.12, 20.2), .14)
    [s.add(gb(g * 2.4 - .4, g * 2.4 + .4, S + 5.98, S + 6.14, 19.55, 20.45, .02)) for g in (-1, 1)]
    # The lych gate: oak on four posts, lead on that.
    for c in K('post'):
        if c['name'][:4] == 'lych': x0, x1, a, b, z0, z1 = ext(c); x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(ck.oak(x0, x1, a + .22, b, z0, z1, bevel=.02), gb(x0 - .07, x1 + .07, a, a + .24, z0 - .07, z1 + .07, .02)); s.add([sticks([((x, b - 1.0, z), (x - math.copysign(.9, x), b - .05, z), (.10, .12)), ((x, b - .9, z), (x, b - .05, z + (.8 if z < 31.5 else -.8)), (.10, .12))], OAK)])
    y = S + 3.2; s.add(ck.oak(-3, 3, y, y + .16, 29.62, 29.82, g=1), ck.oak(-3, 3, y, y + .16, 33.18, 33.38, g=1), [ck.oak(x - .07, x + .07, y + .02, y + .2, 29.6, 33.4, g=1) for x in (-2.8, -1.4, 0, 1.4, 2.8)]); r = 1.75; f = lambda t: y + .14 + r * (1 - abs(t)) ** .92
    for g in (-1, 1): s.add(ck.grid(lambda u, v: (-3.25 + 6.5 * u, y + .12 + r * v + .22 * v * v, 31.5 + g * 2.2 * (1 - v)), 6, 6, SHEET, lambda u, v: (6.5 * u, 2.8 * v), flip=g < 0), variant(ck.grid(lambda u, v: (-3.25 + 6.5 * u, y + .06 + r * v + .22 * v * v, 31.5 + g * 2.2 * (1 - v)), 6, 4, OAK, lambda u, v: (6.5 * u, 2.8 * v), flip=g > 0), .004), smoothlead(sticks([(a, b, .07) for x in np.arange(-3.2, 3.3, .8) for a, b in zip(*(lambda T: (T, T[1:]))([(x, y + .15 + r * v + .22 * v * v, 31.5 + g * 2.2 * (1 - v)) for v in np.linspace(0, 1, 5)]))], SHEET)))
    s.add(smoothlead(sticks([((-3.3, y + .16 + r + .22, 31.5), (3.3, y + .16 + r + .22, 31.5), .14)], SHEET)), [ck.skit.uvmesh([(x, y + .14, 29.5), (x, y + .14, 33.5), (x, y + r + .3, 31.5)], [(0, 1, 2) if e < 0 else (0, 2, 1)], [(0, 0), (4, 0), (2, 2)], OAK) for x, e in ((-3.1, -1), (3.1, 1))]); s.add(cross(3.2, 31.5, y + r + .35, .9, 90)[0], cross(-3.2, 31.5, y + r + .35, .9, 90)[0]); board(s, 'sec_close', (0, S + 3.05, 33.42), (0, 0, 1), .40, .02)
    # The cloister: arches of iron between granite posts, a lean-to of lead over the flat one.
    PZ = [17.6, 13.4, 9, 4.6, .4, -3, -11, -15, -19.6, -24.2, -28.8, -33.4]; E = C['roofs'][1]['y']
    for a, b in zip(PZ, PZ[1:]):
        if a < -2 and b > -11.5: continue
        s.add(archgirder(arc3((-18.1, E - .95, a - .2), (-18.1, E - .95, b + .2), .72, 8), .20, .05, .03)); m = (a + b) / 2; s.add(pb(wl, m - .06, m + .06, 0, .10, S + 1.2, E), archgirder(quarter((-23.35, S + 2.0, a), (-18.3, E - .08, a), 6), .22, .05, .03))
    for r_ in C['roofs'][1:]:
        x0, z0, x1, z1 = r_['box']; s.add(ck.grid(lambda u, v: (x1 + .25 - (x1 - x0 + .25) * v, E + .33 + .85 * v, z1 - (z1 - z0) * u), round((z1 - z0) / 1.6), 3, SHEET, lambda u, v: ((z1 - z0) * u, 5.7 * v)), smoothlead(sticks([((x1 + .25, E + .36, z), (x0, E + 1.21, z), .07) for z in np.arange(z0 + .5, z1, 1.1)], SHEET))); gutter(s, (x1 + .32, E + .05, z0), (x1 + .32, E + .05, z1), .11); s.add([smoothlead(sheet([([(x0, E + .3, z), (x1 + .25, E + .3, z), (x0, E + 1.2, z)], (0, 0, n))], SHEET, 'gable')) for z, n in ((z0, -1), (z1, 1))], [ck.oak(x0, x1, E - .14, E, z - .06, z + .06, g=1.4) for z in np.arange(z0 + .4, z1, 1.4)])
    for c in K('cover'):
        if c['name'][:6] == 'plinth': x0, x1, a, b, z0, z1 = ext(c); s.add(gb(x0 + .04, x1 - .04, a, b - .12, z0, z1, 0, 1), gb(x0, x1, b - .12, b, z0, z1, .025, 1))
    arcade(s, wl, 0.0, 17.8, S + .9, 1.45, 1.5, skip=((14.9, 15.9), (6.3, 7.3))); arcade(s, wl, -34, -11, S + .9, 1.45, 1.5); [s.add(gb(-23.4, -22.95, S, S + .46, a, b, .02, 1.1)) for a, b in ((2, 10), (-29, -16))]   # a bench along the wall
    for i, z in enumerate((16.4, 12.0, 8.3, 3.2, -14.4, -17.2, -24.4, -29.2)): s.add(pb(wl, z - .42, z + .42, .0, .05, S + 2.62, S + 3.18, bevel=.015)); s.add(sign(f'grave_{i % 6 + 1}', wl(z, .054, S + 2.90), wl.N, height=.44, offset=.004))
    # The two columns with an arm for a gargoyle.
    for nme, x, z in (('column_1', 9.7, 9.8), ('column_2', -9.7, -23)):
        s.add(gb(x - .47, x + .47, S, S + .4, z - .47, z + .47, .03), gb(x - .46, x + .46, S + 5.5, S + 5.75, z - .46, z + .46, .03), gb(x - .5, x + .5, S + 6.68, S + 6.86, z - .5, z + .5, .03), hp.lathe([(.36, 0), (.12, .9), (.16, 1.0), (0, 1.3)], at=(x, S + 6.84, z), mat=GRAN, verts=6)); g = -math.copysign(1, x); s.add(archgirder(quarter((x + g * .42, S + 4.6, z), (x + g * 3.1, S + 6.12, z), 6), .18, .05, .03)); s.add(smoothlead(hp.tube([(x + g * .3, S + 6.8, z), (x + g * 3.7, S + 6.72, z)], .09, SHEET, 8)))
    for c in K('post'):
        if c['name'][:4] == 'post': x0, x1, a, b, z0, z1 = ext(c); s.add(gb(x0, x1, a, b - .06, z0, z1, .03, 1), gb(x0 - .05, x1 + .05, a, a + .16, z0 - .05, z1 + .05, .02), gb(x0 - .05, x1 + .05, b - .10, b, z0 - .05, z1 + .05, .025), hp.lathe([(.20, 0), (.06, .2), (0, .22)], at=((x0 + x1) / 2, b, (z0 + z1) / 2), mat=GRAN, verts=4, edge_angle=10))
    # The drain: a coping on both banks where nobody steps down, gratings where the water goes.
    for z, n in ((-4, 1), (-10, -1)):
        cut_ = sorted([-23.4, 23.4, *[v for x0, z0, x1, z1 in PITS[1:] if abs((z0 if n > 0 else z1) - z) < .1 for v in (x0, x1)]]); s.add([gb(a, b, S - .10, S + .014, *sorted((z + n * .55, z - n * .05)), 0, 1.2) for a, b in zip(cut_[::2], cut_[1::2])])
    [s.add([rbox(*sorted((g * 23.4, g * 23.34)), CR + .05, CR + 1.7, z - .02, z + .02, IRON, 0) for z in np.arange(-9.2, -4.6, .3)], rbox(*sorted((g * 23.4, g * 23.385)), CR, CR + 1.8, -9.4, -4.6, VOID, 0)) for g in (-1, 1)]
    [board(s, 'drain', (x, S + 2.5, z), n, .6, .06) for x, z, n in ((-17.0, 20.4, (0, 0, 1)), (17.2, 19.6, (0, 0, -1)))]; [board(s, nme, at, n, H_, .1) for nme, at, n, H_ in (('spout', (6.0, S + 2.0, 20.4), (0, 0, 1), .62), ('awning', (17.4, S + 2.1, 20.4), (0, 0, 1), .62), ('floor', (-6.4, S + 2.0, 20.4), (0, 0, 1), .62), ('umbrella', (-5.0, S + 2.0, -35.4), (0, 0, 1), .6), ('lick', (5.0, S + 2.0, -35.4), (0, 0, 1), .6), ('floor', (-6.4, S + 2.0, 19.6), (0, 0, -1), .6))]; [stick(s, 'order', P, a, S + 1.9, .95, .06) for P, a in ((p1, -11.6), (wb, 6.2), (wf, 6.9))]
    s.add(sign('spout', (9.7, S + 2.75, 10.206), (0, 0, 1), height=.30), sign('spout', (-9.7, S + 2.75, -22.594), (0, 0, 1), height=.30))
    # Graves nobody can hide behind: ledgers in the ground, iron crosses along the walls and on the plots.
    LED = [(-7.6, 28.6, 1), (8.4, 23.6, 2), (3.6, 29.6, 3), (-8.2, 10.2, 4), (13.4, 9.6, 5), (3.2, 14.6, 6), (-12.8, 1.6, 1), (11.2, -18.2, 2), (-1.6, -23.6, 3), (6.4, -27.6, 4), (14.8, -25.6, 5), (-9.4, -18.6, 6), (17.6, 27.2, 4), (-15.6, -16.4, 2)]; [ledger(s, x, z, 1.0, 2.0, f'grave_{k}', h=.62) for x, z, k in LED if not inpit((x, 0, z), 1.2)]
    row = lambda x, zs, g: [s.soft.append(o) for z in zs for o in hp.flat(cross(x + q.uniform(-.06, .06), z + q.uniform(-.3, .3), S, q.uniform(.85, 1.35), 90 + q.uniform(-14, 14), foot=True))]; row(22.95, [30.4, 28.6, 26.9, 22.4, 16, 14.2, 12.6, 5.4, 3.6, 1.4, -14.2, -16, -19.6, -21.4, -23, -26.8, -28.6, -30.2], 1); row(-22.95, [32, 30.2, 27, 25.2, 22.6], -1)
    [s.soft.append(o) for x, z, t in ((-7.6, 29.7, 0), (8.4, 24.7, 5), (-8.2, 11.4, -8), (11.2, -17.0, 4), (-9.4, -17.5, 0), (14.8, -24.4, -6)) for o in hp.flat(cross(x, z, S, 1.05, t, foot=True))]
    lit(lambda m: 200 if m['p'][0] < -18 else 260)

if SEC == 'nave':
    ROWS = (20, 12, 4, -4, -12, -20); G = round(S + 4.2, 3); s.glow = 9
    def mat(p, n, kind, name, surf):
        if kind == 'roof': return (OAK, .004) if n[1] < 0 else (SHEET, .5) if n[1] == 0 else None
        return ground(p, n, kind, name)
    h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n) or below(p, n), cell=1.1); s.into(s.crypt, lambda: h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n) or not below(p, n), cell=1.2, coarse=1.2)); s.slabs()
    s.outside(lambda: shellwalls(mat)); common(); [flight(s, c) for c in K('stairs') if c['name'][:5] == 'crypt']; [oakstairs(s, c) for c in K('stairs') if c['name'][:5] != 'crypt']
    wl, wr, wb, wf = Side('x', -21.4, 1), Side('x', 21.4, -1), Side('z', 37.4, -1), Side('z', -37.4, 1); HOLES = C['roofs'][0]['holes']
    # Outer walls: windows between the shafts, a blind arcade under them on the left.
    dress(s, wl, -37.4, 37.4, S, H, at=(28, 20, 4, -12, -28), course=(S + 4.0,)); [lancet(s, wl, z, S + 4.5, 2.1, 6.0, i % 4) for i, z in enumerate((32.6, 24, 16, 8, 0, -8, -16, -24, -33.6))]; arcade(s, wl, -37, 37, S + 1.27, 1.42, 1.45, skip=((11.0, 13.0), (-5.0, -3.0), (-21, -19), (-15, -13), (11, 13)))
    dress(s, wr, -37.4, 37.4, S, H, at=(28, -28), course=()); [lancet(s, wr, z, S + 6.3, 2.0, 4.3, (i + 1) % 4) for i, z in enumerate((24, 16, 8, 0, -7.4, -16.6))]; [lancet(s, wr, z, S + 4.5, 2.1, 6.0, i % 4) for i, z in enumerate((33.6, -33.6))]; arcade(s, wr, -16.8, 25.8, S + 1.27, 1.42, 1.45)
    portal(s, 0, 37.4, -1); portal(s, 0, -37.4, 1, title='sec_chapter', H=.55); dress(s, wb, -21.4, 21.4, S, H, at=(-17, -10.5, 10.5, 17), skip=((-2.9, 2.9),), course=(S + 4.0,)); dress(s, wf, -21.4, 21.4, S, H, at=(-17, -10.5, 10.5, 17), skip=((-2.9, 2.9),), course=(S + 4.0,)); [lancet(s, P, x, S + 4.6, 2.0, 5.6, i % 4) for P in (wb, wf) for i, x in enumerate((-13.8, 13.8))]; rose(s, wf, 0, S + 8.3, 2.3, 12)
    # The organ, over the way in: a case of oak on brackets, pipes of lead and brass.
    y = S + 5.2; s.add(ck.oak(-6.6, 6.6, y, y + .3, 36.2, 37.38, g=1), ck.oak(-6.4, 6.4, y + .3, y + 1.3, 36.5, 37.38, g=1), [sticks([((x, y + .1, 36.3), (x, y - 1.3, 37.36), (.12, .16))], OAK) for x in (-6, -3.2, 3.2, 6)])
    for i in range(41):
        u = (i - 20) / 20; H_ = 1.5 + 2.9 * (abs(math.cos(u * math.pi * 1.5)) ** .8) * (1 - .25 * abs(u)); x, r = u * 6.1, .085 + .035 * abs(math.cos(u * math.pi * 1.5)); m = BRASS if i % 5 else GREY; yb = y + 1.3; s.add(hp.lathe([(.02, 0), (r, .34), (r, .40), (r, min(H_, H - yb - .35))], at=(x, yb, 36.72 + .12 * (i % 2)), mat=m, verts=9)); s.small(rbox(x - r * .55, x + r * .55, yb + .42, yb + .52, 36.72 + .12 * (i % 2) - r - .004, 36.72 + .12 * (i % 2) - r * .7, BLACK, 0))
    s.add([ck.oak(x - .09, x + .09, y + .3, H - .5, 36.5, 36.7, g=1.2) for x in (-6.5, -2.05, 2.05, 6.5)], ck.oak(-6.6, 6.6, H - .62, H - .4, 36.45, 36.75, g=1.2))
    # Iron: a core in every pier, arches along the two rows, arches across.
    for x in (-8, 8):
        for z in ROWS: core(s, x, z, S - .05, S + 5.95); s.add(rbox(x - .2, x + .2, S, S + .03, z - .2, z + .2, IRON, 0))
        for a, b in zip(ROWS, ROWS[1:]): s.add(archgirder(arc3((x, S + 3.9, a - .13), (x, S + 3.9, b + .13), 1.62, 10), .28, .07, .035))
        for g in (-1, 1): s.add(archgirder(quarter((x, S + 3.9, g * 20.13), (x, S + 5.7, g * 24.6), 7), .28, .07, .035))
        s.add(ibar((x, S + 5.76, -24.7), (x, S + 5.76, 24.7), .22, .5, IRON)); fx = x - math.copysign(.4, x); P = Side('x', fx, -math.copysign(1, x)); Po = Side('x', x + math.copysign(.4, x), math.copysign(1, x))
        for F in (P, Po): s.add(pb(F, -24.7, 24.7, 0, .10, S + 6.02, S + 6.18, grid=1.3), pb(F, -24.7, 24.7, 0, .10, S + 8.0, S + 8.14, grid=1.3)); arcade(s, F, -24.3, 24.3, S + 8.14, 2.0, 1.45, .10)
        for z in (24, 16, 8, 0, -8, -16, -24): s.add(dressed(hp.lathe([(.02, 0), (.10, .10), (.13, .28), (.24, .42), (.24, .52)], at=P(z, .10, S + 6.25), mat=GRAN, verts=8)))
    for z in (24, 16, 8, 0, -8, -16, -24): [s.add(archgirder(quarter((g * 7.45, S + 6.75, z), (0, H - .72, z), 9), .30, .075, .035), archgirder(quarter((g * 8.45, S + 6.9, z), (g * 21.3, H - .5, z), 9), .30, .07, .035)) for g in (-1, 1)]
    # Gutters that never carried a drop until now: the gargoyles sit under them.
    [gutter(s, a, b, .16, H) for a, b in (((0, S + 11.02, 22.4), (0, S + 11.02, -14.2)), ((-12.2, S + 11.02, 14.4), (-12.2, S + 11.02, -22.4)), ((-9.6, S + 9.44, -28.4), (9.6, S + 9.44, -28.4)), ((-1.6, S + 7.64, -30.2), (1.6, S + 7.64, -30.2)))]
    # The gallery.
    g_ = ext(N('gallery')); x0, x1, a, b, z0, z1 = g_; n = round((z1 - z0) / .30); s.add([boards_(ck.oak(x0 + .02, x1, b - .05, b - q.uniform(0, .006), z0 + (z1 - z0) * i / n + .005, z0 + (z1 - z0) * (i + 1) / n - .005, bevel=0, g=2.2)) for i in range(n)], [ck.oak(x - .07, x + .07, a, b - .05, z0, z1, g=1.4) for x in (x0 + .08, 18.7, x1 - .1)], [ck.oak(x0, x1, a + .02, b - .06, z - .05, z + .05, g=1.6) for z in np.arange(z0 + .6, z1, 1.2)], ck.oak(x0, x1, a - .02, b - .055, z0, z0 + .05, g=1.4), ck.oak(x0, x1, a - .02, b - .055, z1 - .05, z1, g=1.4), ck.oak(x0 - .03, x0 + .03, a - .10, b + .01, z0, z1, g=1.3))
    [balustrade(s, c) for c in K('balustrade')]
    for c in K('leg'): x0, x1, a, b, z0, z1 = ext(c); x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(hp.lathe([(.15, 0), (.15, .10), (.10, .18), (.075, .3), (.07, b - a - .5), (.10, b - a - .42), (.075, b - a - .34), (.15, b - a - .06), (.15, b - a)], at=(x, a, z), mat=IRON, verts=10)); s.add([archgirder(quarter((x, b - .95, z + e * .08), (x, b - .06, z + e * 1.5), 5), .14, .04, .022) for e in (-1, 1) if z0 + e * 1.6 > -17 and z0 + e * 1.6 < 26])
    # The screen: panels, a row of shields without anything on them, a rail of iron over the way through.
    s1, s2 = Side('z', -29.8, 1), Side('z', -30.6, -1); T = S + 5.4
    for P in (s1, s2):
        for a, b in ((-21.4, -2.2), (2.2, 21.4)): s.add(pb(P, a, b, 0, .06, S, S + .34, grid=1.2), pb(P, a, b, 0, .08, S + 1.1, S + 1.22, grid=1.2), pb(P, a, b, 0, .09, S + 4.0, S + 4.14, grid=1.2), pb(P, a, b, -.42, .12, T - .16, T + .02, bevel=.02, grid=1.3)); arcade(s, P, a, b, S + 1.22, 1.28, 1.55, .08, skip=((-12.4, -10.8), (-7.2, -5.6), (5.6, 7.2), (10.8, 12.4)) if P is s1 else ()); [s.small(pb(P, u - .19, u + .19, 0, .05, S + 4.42, S + 4.92, bevel=.03)) for u in np.arange(a + .7, b - .3, 1.3)]
    s.add(archgirder(arc3((-2.2, S + 4.55, -30.2), (2.2, S + 4.55, -30.2), 1.35, 10), .24, .06, .035), [gb(*sorted((g * 2.2, g * 2.62)), S, T + .3, -30.72, -29.68, .03, 1) for g in (-1, 1)]); s.add([hp.lathe([(.18, 0), (.18, .1), (.07, .2), (.12, .45), (0, .7)], at=(g * 2.4, T + .3, -30.2), mat=BRASS, verts=10) for g in (-1, 1)])
    # Crypt.
    def crypt():
        cryptwork(); a, b = Side('x', -15.5, 1), Side('x', 8.9, -1); e, f = Side('z', 24.7, -1), Side('z', -24.7, 1); niches(a, (-21.4, -18, -14.6, -11.2, -7.8, -4.4, -1, 7.6 - 1.4)); niches(b, (-4.2 + 1, 0.6, 4.2, 7.8, 11.4, 15, 18.6, 22)); niches(e, (-12.4, -4, 4)); niches(f, (-12.4, -4, 4)); letter(s, 'crypt', e, -.0, CR + 2.65, .34, .01); [s.add(ck.tube(pl(P(-24 if P.axis == 'x' else -15, .12, CR + 3.0), P(6.8 if P is a else 24 if P.axis == 'x' else 8.4, .12, CR + 3.0), 2.4), .05, GREY, 6)) for P in (a, e, f)]
    s.into(s.crypt, crypt)
    # What was put down here and there.
    [board(s, nme, at, n, H_, .12) for nme, at, n, H_ in (('floor', (-4.4, S + 2.3, 37.4), (0, 0, -1), .62), ('spout', (4.4, S + 2.3, 37.4), (0, 0, -1), .62), ('sec_crypt', (-21.4, S + 2.9, 18.4), (1, 0, 0), .42), ('awning', (13.8, S + 2.3, 37.4), (0, 0, -1), .55), ('buckets', (-21.4, S + 2.9, 30), (1, 0, 0), .5), ('sec_crypt', (-14, S + 2.6, 37.4), (0, 0, -1), .42), ('benefactor', (21.4, S + 3.35, 4), (-1, 0, 0), .30), ('spout', (18.7, S + 2.4, -37.4), (0, 0, 1), .55), ('hymns', (-9.4, S + 2.6, -37.4), (0, 0, 1), .8), ('hymns', (9.4, S + 2.4, 37.4), (0, 0, -1), .8))]; [stick(s, 'order', P, a, S + 2.0, .95, .10) for P, a in ((wb, -7.4), (wf, 6.6), (s1, -16.4))]; letter(s, 'company', wb, 0, S + 4.95, .42, .02)
    [candles(s, x, S, z, 9, .9, t, 30, i) for i, (x, z, t) in enumerate(((-21.05, 26.6, True), (-21.05, -26, True), (12.0, 37.05, False), (-12, -29.45, False), (15.4, -29.45, False), (-7.6, -37.05, False)))]; buckets(s, -10.6, 37.1, 4); buckets(s, 21.1 - .5, -31.2, 3)
    lit(lambda m: 1100 if m['p'][1] < 0 else 850 if abs(m['p'][0]) == 8 else 420)
    [corona(s, x, S + 7.4, z, H, 1.0, 12, 460) for x, z in ((0, 30.5), (14.4, 24), (14.4, -4), (-13.6, 29), (0, -34), (-14, -33))]
    def roof(): leadroof(s, C, (-X - .3, -Z, X + .3, Z), HOLES, H + .5, 3.2); s.add([gb(*sorted((g * X, g * (X - .5))), H + .4, H + 1.1, -Z, Z, .02, 2) for g in (-1, 1)])
    s.outside(roof)
    def front():   # what rises over the west wall of the yard
        P = Side('z', 38, 1); B = H + .5; gable(s, -X - .2, X + .2, B, 3.9, 38.02, 1); s.add([dressed(bar((g * (X + .4), B, 37.9), (0, B + 4.0, 37.9), .5, .22, GRAN)) for g in (-1, 1)]); rose(s, P, 0, S + 10.6, 2.6, 12, within=False); s.add(cross(0, 37.9, B + 4.0, 1.8)[0]); [s.add(gb(g * 21.4 - .7, g * 21.4 + .7, S + 7, B + 2.2, 37.2, 38.3, .04, 1.4), hp.lathe([(.85, 0), (.1, 2.6), (.2, 2.8), (0, 3.2)], at=(g * 21.4, B + 2.2, 37.75), mat=SHEET, verts=8)) for g in (-1, 1)]
        for g in (-1, 1): Q = Side('x', g * X, g); [s.add(gb(*sorted((g * X, g * (X + .55))), 0, S + 8.6, z - .4, z + .4, .04, 2)) for z in (28, 20, 12, 4, -4, -12, -20, -28)]; [lancet(s, Q, z, S + 4.5, 2.0, 5.6, i % 4, within=False) for i, z in enumerate((24, 16, 8, 0, -8, -16, -24))]
    s.outside(front)

if SEC == 'chapter':
    s.glow = 10; O_ = (0, 15.5); G = round(S + 3.6, 3); HOLES = C['roofs'][0]['holes']; rnd = lambda r, d: (O_[0] + r * math.cos(math.radians(d)), O_[1] - r * math.sin(math.radians(d)))
    def mat(p, n, kind, name, surf):
        if kind == 'roof': return (OAK, .004) if n[1] < 0 else (SHEET, .5) if n[1] == 0 else None
        return ground(p, n, kind, name)
    h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n), cell=1.1); s.outside(lambda: shellwalls(mat)); common(); [flight(s, c) for c in K('stairs') if c['name'] == 'tower_stairs']; [oakstairs(s, c) for c in K('stairs') if c['name'] != 'tower_stairs']
    wl, wr, wb, wf, m1, m2, t1, t2 = Side('x', -21.4, 1), Side('x', 21.4, -1), Side('z', 31.4, -1), Side('z', -31.4, 1), Side('z', 1.6, 1), Side('z', 1, -1), Side('z', -16.6, 1), Side('z', -17.2, -1)
    # Round the wall, what the chapter sat against.
    for P, pl_, a0, b0 in ((wl, 23.2, 1.6, 31.4), (wr, 7.8, 1.6, 31.4)): dress(s, P, a0, b0, S, H, at=(26.6, 20, 13.2, 4.6) if P is wl else (26.6, 18.6, 12, 3.6), course=(S + 4.0,)); arcade(s, P, a0, b0, S + 1.27, 1.45, 1.5, skip=((pl_ - .6, pl_ + .6),)); [lancet(s, P, z, S + 4.6, 2.0, 5.7, i % 4) for i, z in enumerate((29, 23.3, 16.6, 9) if P is wl else (29, 22.6, 15.3, 7.8))]
    dress(s, wb, -21.4, 21.4, S, H, at=(-17.6, -9.8, 9.8, 17.6), skip=((-2.9, 2.9),), course=(S + 4.0,)); [lancet(s, wb, x, S + 4.6, 2.0, 5.7, i % 4) for i, x in enumerate((-13.7, -6.2, 6.2, 13.7))]; arcade(s, wb, -21, -4, S + 1.27, 1.42, 1.5); arcade(s, wb, 4, 21, S + 1.27, 1.42, 1.5); portal(s, 0, 31.4, -1); portal(s, 0, -31.4, 1, title='sec_crossing', H=.55)
    # The walls across, with a gap in each that goes up a long way.
    for P, x, sk_ in ((m1, 0, ((-4.1, -3.1), (3.1, 4.1))), (m2, 0, ((4.5, 5.5), (-6.9, -5.9))), (t1, 12.2, ((7.9, 8.9), (15.5, 16.5), (4.5, 5.5), (-3.9, -2.9))), (t2, 12.2, ())):
        a, b = -21.4, 21.4; dress(s, P, a, b, S, H, at=[u for u in (-17.8, -11.4, 7.4 if x == 0 else -7.6, 18.2 if x == 0 else 19.6) if not (P is t1 and u < -15)], skip=((x - 2.6, x + 2.6),), course=(S + 7.3,)); Y0, T = S, S + 7.2
        for g in (-1, 1): s.add(pb(P, *sorted((x + g * 2.2, x + g * 2.62)), 0, .12, Y0, T + .1, bevel=.02, grid=1)); (lambda p: shaft(s, p[0], p[2], Y0, T + .1, .09))(P(x + g * 2.42, .14, 0))
        s.add(pb(P, x - 2.75, x + 2.75, 0, .14, T + .02, T + .34, bevel=.02, grid=1)); gutter(s, (x - 1.4, S + 7.03, P.at - P.n * .3), (x + 1.4, S + 7.03, P.at - P.n * .3), .13) if P in (m1, t1) else None
        A = sorted((v for r_ in sk_ for v in r_)); arcade(s, P, -21.3 if not P is t1 else -15.2, x - 2.9, S + 1.27, 1.42, 1.5, skip=sk_); arcade(s, P, x + 2.9, 21.3, S + 1.27, 1.42, 1.5, skip=sk_)
    letter(s, 'chapter_w', m1, -12.2, S + 7.9, .62, .01); letter(s, 'chapter_w', m1, 12.2, S + 7.9, .62, .01)
    # The round room: a bench, iron up out of every rib and over to a ring round the hole.
    for c in C['colliders']:
        if c['name'][:5] == 'bench': o = [gb(-2.0, 2.0, 0, .30, -.36, .36, .0, 1), gb(-2.0, 2.0, .30, .40, -.45, .45, .02, 1)]; hp.move(o, at=(c['c'][0], S, c['c'][2]), rot=(0, math.degrees(c['ry']), 0)); s.add(o)
    R0 = [(4.1 * math.cos(t), S + 10.55, 15.5 - 3.6 * math.sin(t)) for t in np.linspace(0, math.tau, 25)]; s.add(archgirder(R0, .35, .09, .04)); [s.add(path([(r_ * math.cos(t), S + .006, 15.5 - r_ * math.sin(t)) for t in np.linspace(0, math.tau, 49)], .06, .016, IRON)) for r_ in (3.1, 9.3)]; s.add([sticks([((3.1 * math.cos(t), S + .006, 15.5 - 3.1 * math.sin(t)), (9.3 * math.cos(t), S + .006, 15.5 - 9.3 * math.sin(t)), (.05, .016))], IRON) for t in np.radians(np.arange(0, 360, 30))])
    for i in range(12):
        d = 15 + 30 * i; x, z = rnd(11, d); core(s, x, z, S - .02, S + 6.95, .12); s.add(rbox(x - .2, x + .2, S, S + .03, z - .2, z + .2, IRON, 0)); a, b = rnd(4.1, d), None; e = (4.1 * math.cos(math.radians(d)), 15.5 - 3.6 * math.sin(math.radians(d))); s.add(archgirder(quarter((x, S + 6.9, z), (e[0], S + 10.7, e[1]), 9), .30, .075, .035)); r_ = 14; ox, oz = rnd(12.3, d); s.add(archgirder([(x, S + 6.9, z), (x + (ox - x) * .35, S + 8.9, z + (oz - z) * .35), (ox, S + 10.4, oz), rnd(14.6, d)[:1] + (H - .1,) + rnd(14.6, d)[1:]], .24, .06, .03))
    s.add(path([(11 * math.cos(math.radians(d)), S + 7.02, 15.5 - 11 * math.sin(math.radians(d))) for d in range(15, 376, 30)], .10, .16))
    # What the bells hang from.
    for c in K('beam'):
        x0, x1, a, b, z0, z1 = ext(c); z = (z0 + z1) / 2; s.add(ibar((x0, a, z), (x1, a, z), b - a, z1 - z0, IRON), [sticks([((x, b, z), (x, H - .02, z), .06), ((x, b, z), (x + (1.0 if x < (x0 + x1) / 2 else -1.0), H - .02, z), .035)], IRON) for x in (x0 + .12, x1 - .12)]); s.small([hp.cyl(.05, .4, at=(x, a + .15, z), axis='z', mat=IRON, verts=8, bevel=0) for x in (x0 + .12, x1 - .12)])
    for c in K('leg'):
        x0, x1, a, b, z0, z1 = ext(c)
        if c['name'][:5] == 'plate': X_ = x1 - x0 > z1 - z0; x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(rbox(x0, x1, a, b, z0, z1, IRON, .012), [ck.tube([(x + (e if X_ else 0), b, z + (0 if X_ else e)), (x + (e if X_ else 0), H, z + (0 if X_ else e))], .016, IRON, 4) for e in (-.3, .3)], sticks([((x - (.44 if X_ else 0), b - .02, z - (0 if X_ else .44)), (x + (.44 if X_ else 0), b - .02, z + (0 if X_ else .44)), .06)], BRASS))
        else: x, z = (x0 + x1) / 2, (z0 + z1) / 2; s.add(hp.lathe([(.15, 0), (.15, .10), (.10, .18), (.075, .3), (.07, b - a - .5), (.10, b - a - .42), (.15, b - a - .06), (.15, b - a)], at=(x, a, z), mat=IRON, verts=10))
    # Lead pipes to the gargoyles.
    for p in C['spouts']: x, y, z = p['at']; p['id'] not in ('g_mid', 'g_tower') and s.add(smoothlead(hp.tube([(x, y + .62, z), (x, H, z)], .10, SHEET, 8)))
    # The ringing chamber: a loft, ropes with nobody on them, boards of what was rung.
    x0, x1, a, b, z0, z1 = ext(N('gallery')); n = round((z1 - z0) / .30); s.add([boards_(ck.oak(x0, x1 - .02, b - .05, b - q.uniform(0, .006), z0 + (z1 - z0) * i / n + .005, z0 + (z1 - z0) * (i + 1) / n - .005, bevel=0, g=2.2)) for i in range(n)], [ck.oak(x - .07, x + .07, a, b - .05, z0, z1, g=1.4) for x in (x0 + .1, x1 - .08)], [ck.oak(x0, x1, a + .02, b - .06, z - .05, z + .05, g=1.6) for z in np.arange(z0 + .4, z1, 1.2)], ck.oak(x1 - .03, x1 + .03, a - .10, b + .01, z0, z1, g=1.3), ck.oak(x0, x1, a - .1, b - .055, z1 - .05, z1, g=1.3)); [balustrade(s, c) for c in K('balustrade')]
    dress(s, wl, -16.6, 1, S, H, at=(-5.4,), course=()); dress(s, wr, -16.6, 1, S, H, at=(-13.6, -7.8, -2.2), course=(S + 4.0,)); arcade(s, wr, -16.5, .9, S + 1.27, 1.45, 1.5); [lancet(s, wl, z, S + 6.0, 1.7, 4.4, i % 4) for i, z in enumerate((-13.4, -9.8, -2.6))]; [lancet(s, wr, z, S + 4.6, 2.0, 5.7, i % 4) for i, z in enumerate((-10.7, -5))]
    [rope(s, x, .72, S, H - .1) for x in (-14.4, -13.5, -12.6, 13.4, 14.3, 15.2)]; s.add(ck.oak(-14.9, -12.1, S + 6.2, S + 6.36, .5, .95, g=1), ck.oak(12.9, 15.7, S + 6.2, S + 6.36, .5, .95, g=1)); [board(s, 'ringers', (x, S + 3.7, 1), (0, 0, -1), .95, .12) for x in (-11.4 + 1.4, 11.8)]
    # The foot of the tower.
    dress(s, wl, -28, -17.2, S, H, at=(), course=(S + 7.0,)); dress(s, wr, -31.4, -17.2, S, H, at=(-21.6, -27.2), course=(S + 4.0,)); arcade(s, wr, -31.2, -17.4, S + 1.27, 1.45, 1.5); [lancet(s, wr, z, S + 4.6, 2.0, 5.7, i % 4) for i, z in enumerate((-19.6, -24.4, -29.4))]; dress(s, wf, -17, 21.4, S, H, at=(-12.6, 14.6, 19), skip=((-2.9, 2.9),), course=(S + 4.0,)); [lancet(s, wf, x, S + 4.6, 2.0, 5.7, i % 4) for i, x in enumerate((-9, 9.4, 16.8))]
    P = Side('z', -28, 1); O = pointed(1.2, 2.6, 6, 1.2); s.add([P.box(-20.4 + .3 * i + .006, -20.1 + .3 * i - .006, .0, .06, S + 5, S + 5 + 2.45, OAK) for i in range(8)], dressed(sticks([(P(-19.2 + p, .06, S + 5 + u), P(-19.2 + r_, .06, S + 5 + v), (.24, .22)) for (p, u), (r_, v) in zip(O, O[1:])], GRAN))); board(s, 'sec_tower', (-19.4, S + 2.6, -19.4), (0, 0, 1), .50, .06); x0, x1, a, b, z0, z1 = ext(N('tower_bar')); s.add(gb(x0, x1 + .06, b - .12, b + .04, z0 - .06, z1 + .06, .02, 1)); x0, x1, a, b, z0, z1 = ext(N('tower_stairs_side')); s.add(gb(x0 - .06, x1 + .06, b - .12, b + .04, z0, z1 + .06, .02, 1))
    P = wf; T_ = np.linspace(0, math.tau, 29); s.add(dressed(sheet([([P(6.4 + math.cos(u) * r0, .05, S + 1.9 + math.sin(u) * r0), P(6.4 + math.cos(u) * r1, .05, S + 1.9 + math.sin(u) * r1), P(6.4 + math.cos(v) * r1, .05, S + 1.9 + math.sin(v) * r1), P(6.4 + math.cos(v) * r0, .05, S + 1.9 + math.sin(v) * r0)], P.N) for r0, r1 in ((1.02, 1.24),) for u, v in zip(T_, T_[1:])], GRAN, 'ring')))   # round the rain dial
    [board(s, nme, at, n, H_, .14) for nme, at, n, H_ in (('bells', (-4.8, S + 2.3, 31.4), (0, 0, -1), .62), ('buckets', (4.8, S + 2.3, 31.4), (0, 0, -1), .6), ('spout', (-5.2, S + 2.3, 1.6), (0, 0, 1), .55), ('bells', (9.6, S + 2.6, 1), (0, 0, -1), .6), ('umbrella', (-5.0, S + 2.3, -31.4), (0, 0, 1), .6), ('floor', (3.9, S + 3.6, -31.4), (0, 0, 1), .5), ('awning', (-.6, S + 2.6, -16.6), (0, 0, 1), .55))]; [stick(s, 'order', P, a, S + 2.0, .95, .10) for P, a in ((wb, 8.2), (m1, 5.4), (t2, 6.0), (wf, -4.0 - 3))]
    [candles(s, x, S, z, 9, .9, t, 30, i) for i, (x, z, t) in enumerate(((-21.05, 27.6 - 9, True), (21.05, 24.6 - 9, True), (-7.2, 1.95, False), (-15.2, -31.05, False), (21.05, -25, True), (2.4, -16.25, False), (18.4, .65, False)))]; buckets(s, -7.6, 31.1, 3); buckets(s, 19, -16.3, 3)
    lit(lambda m: 680 if m['p'][1] > S + 4.2 else 430)
    [corona(s, x, S + 7.0, z, H, 1.0, 12, 460) for x, z in ((-16.4, 26.4), (16.4, 26.4), (-16.4, 5.4), (16.4, 5.4), (-13.4, -9), (15.6, -8), (0, -24.4), (13, -24.4))]
    def roof(): leadroof(s, C, (-X - .3, -Z, X + .3, Z), HOLES, H + .5, 3.2); s.add([gb(*sorted((g * X, g * (X - .5))), H + .4, H + 1.1, -Z, Z, .02, 2) for g in (-1, 1)]); [s.add(gb(*sorted((g * X, g * (X + .55))), 0, S + 8.6, z - .4, z + .4, .04, 2)) for g in (-1, 1) for z in (26, 18, 10, 2, -6, -14, -22, -29)]; [lancet(s, Side('x', g * X, g), z, S + 4.6, 2.0, 5.6, i % 4, within=False) for g in (-1, 1) for i, z in enumerate((22, 14, 6, -2, -10, -18, -25.6))]
    s.outside(roof)

if SEC == 'crossing':
    s.glow = 10; HOLES = C['roofs'][0]['holes']; GUT = S + 18.4; J = (-22, -11, 0, 11, 22); C0 = (0, 2)
    def mat(p, n, kind, name, surf):
        if kind == 'roof': return (OAK, .004) if n[1] < 0 else (SHEET, .5) if n[1] == 0 else None
        return ground(p, n, kind, name)
    isroof = lambda p, n: n[1] < 0 and p[1] > H - .1 or p[1] > H - .01
    h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n) or below(p, n) or isroof(p, n), cell=1.2); s.into(s.roof, lambda: h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n) or not isroof(p, n), cell=2.0)); s.into(s.crypt, lambda: h.build(s, mat, lambda p, n: hidden(p, n) or outer(p, n) or not below(p, n), cell=1.35, coarse=1.35)); s.slabs()
    s.outside(lambda: shellwalls(mat)); common(); [flight(s, c) for c in K('stairs')]
    wl, wr, wb, wf = Side('x', -27.4, 1), Side('x', 27.4, -1), Side('z', 35.4, -1), Side('z', -35.4, 1)
    SH = (30, 24, 13, 2, -9, -20, -30)
    for P in (wl, wr): dress(s, P, -35.4, 35.4, S, H, at=SH, course=(S + 5.6,)); [lancet(s, P, z, S + 6.4, 3.0, 11.4, i % 4, bars=1.1, d=.14, frame=.22) for i, z in enumerate((18.5, 7.5, -3.5, -14.5))]; [lancet(s, P, z, S + 7.4, 1.8, 8.6, i % 4, bars=1.1, d=.14, frame=.2) for i, z in enumerate((27, -25, -32.8))]; arcade(s, P, -35.2, 35.2, S + 1.27, 1.62, 2.4, .11, skip=((17.4, 18.6), (-2.6, -1.4), (-22.6, -21.4)))
    portal(s, 0, 35.4, -1, orders=3); dress(s, wb, -27.4, 27.4, S, H, at=(-22, -16.6, -8, 8, 16.6, 22), skip=((-3.2, 3.2),), course=(S + 5.6,)); [lancet(s, wb, x, S + 6.4, 2.6, 10.8, i % 4, bars=1.1, d=.14, frame=.22) for i, x in enumerate((-19.3, -12.3, 12.3, 19.3))]; rose(s, wb, 0, S + 12.4, 4.0, 16); arcade(s, wb, -27.2, -3.9, S + 1.27, 1.6, 2.4, .11, skip=((-14.6, -13.4),)); arcade(s, wb, 3.9, 27.2, S + 1.27, 1.6, 2.4, .11, skip=((13.4, 14.6),))
    dress(s, wf, -27.4, 27.4, S, H, at=(-22, -12.4, 12.4, 22), skip=((-4.2, 4.2),), course=(S + 5.6,)); [lancet(s, wf, x, S + 6.4, 3.0, 11.4, i % 4, bars=1.1, d=.14, frame=.22) for i, x in enumerate((-17.2, -8.6, 8.6, 17.2))]; rose(s, wf, 0, S + 12.8, 4.6, 16); arcade(s, wf, -27.2, -4.4, S + 1.27, 1.6, 2.4, .11, skip=((-14.6, -13.4),)); arcade(s, wf, 4.4, 27.2, S + 1.27, 1.6, 2.4, .11, skip=((13.4, 14.6),))
    # The ring of the tower: a girder a man high that carries the gutter, and iron that comes up to it out of the walls and out of the eight piers.
    x0, x1, z0, z1 = -17.6, 17.6, -15.6, 19.6; yr = S + 15.2; Q = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    for (a, b), (c, d) in zip(Q, Q[1:] + Q[:1]): s.add(lattice((a, yr + 1.45, b), (c, yr + 1.45, d), .9, 2.7, 1.9, .13, .07, IRON)); gutter(s, (a * (.93 if a == c else 1), GUT + .66, b * (.93 if b == d and b < 0 else .944 if b == d else 1)), (c * (.93 if a == c else 1), GUT + .66, d * (.93 if b == d and b < 0 else .944 if b == d else 1)), .24, H)
    for p in C['spouts']: x, y, z = p['at']; s.add(sticks([((x, y + .3, z), (x + (math.copysign(1.0, x) if abs(x) > 15 else 0), y - .1, z + (math.copysign(1.0, z - 2) if abs(x) < 15 else 0)), .12)], IRON))
    WALLS = [((-27.3, z), (-17.6, z)) for z in (13, 2, -9)] + [((27.3, z), (17.6, z)) for z in (13, 2, -9)] + [((x, 35.3), (x, 19.6)) for x in (-11, 11)] + [((x, -35.3), (x, -15.6)) for x in (-11, 11)]; [s.add(archgirder(quarter((a[0], S + 7.0, a[1]), (b[0], yr + .3, b[1]), 11), .55, .10, .05), dressed(hp.lathe([(.02, 0), (.18, .16), (.24, .5), (.42, .74), (.42, .92)], at=(a[0] - math.copysign(.12, a[0]) if abs(a[0]) > 27 else a[0], S + 6.05, a[1] if abs(a[0]) > 27 else a[1] - math.copysign(.12, a[1])), mat=GRAN, verts=9))) for a, b in WALLS]
    PI = [(-11, 24), (11, 24), (22, 13), (22, -9), (11, -20), (-11, -20), (-22, -9), (-22, 13)]
    for x, z in PI: core(s, x, z, S - .02, S + 6.35, .17); s.add(rbox(x - .3, x + .3, S, S + .035, z - .3, z + .3, IRON, 0)); tx, tz = (x, 19.6 if z > 0 else -15.6) if abs(x) == 11 else (math.copysign(17.6, x), z); s.add(archgirder(quarter((x, S + 6.4, z), (tx, yr + .1, tz), 10), .42, .09, .045), rbox(x - .45, x + .45, S + 6.36, S + 6.52, z - .45, z + .45, IRON, .02))
    for (x, z), (u, v) in zip(PI, PI[1:] + PI[:1]): s.add(archgirder(arc3((x, S + 6.6, z), (u, S + 6.6, v), 2.6, 14), .34, .08, .04))
    for i, (x, z, d) in enumerate(((-11, 13, 1), (11, 13, 1), (-11, -9, -1), (11, -9, -1))): zz = 19.2 if d > 0 else -15.2; s.add([sticks([((x + e * .45, S + 15.44, z + d * 3.5), (x + e * .45, yr + .2, zz), .10), ((x + e * .45, S + 14.5, z + d * 3.58), (x + e * .45, yr - .05, zz), .10)], IRON) for e in (-1, 1)])
    # What the open tower stands on. It is still there when the roof is not.
    [s.add(lattice((x, S + 19.35, z0), (x, S + 19.35, z1), .45, .9, 1.5, .11, .06, IRON), lattice((x0, S + 19.35, 2 + x), (x1, S + 19.35, 2 + x), .45, .9, 1.5, .11, .06, IRON), [sticks([((x, S + 19.7, 2 + g * 4.9), (x, H + .6, 2 + g * 4.9), .7)], IRON) for g in (-1, 1)]) for x in (-4.9, 4.9)]; [s.add(sticks([((u, S + 17.6, v), (u, S + 19.1, v), .14) for u, v in [(x, z) for x in (-4.9, 4.9) for z in (z0, z1)] + [(x, 2 + z) for x in (x0, x1) for z in (-4.9, 4.9)]], IRON))]
    # Roof trusses and the way up into the open tower.
    def roofwork():
        [s.add(archgirder(arc3((-27.3, H - 1.5, z), (27.3, H - 1.5, z), 1.0, 16), .42, .10, .05)) for z in (30, 24.5, -20.6, -27, -33)]; [s.add(lattice((x, H - .35, -20.6), (x, H - .35, 24.5), .4, .6, 1.8, .09, .045, IRON)) for x in (-11, 11)]
    s.into(s.roof, roofwork)
    def tower():   # an open lantern of iron on the hole in the roof, granite at its corners, and nothing on top any more
        B = H + .5; hx, hz, y1 = 4.9, 4.9, B + 13; cor = [(-hx, 2 - hz), (hx, 2 - hz), (hx, 2 + hz), (-hx, 2 + hz)]
        for x, z in cor: s.add(gb(x - .55, x + .55, B, y1, z - .55, z + .55, .05, 1.8), gb(x - .7, x + .7, B, B + 1.2, z - .7, z + .7, .05, 1.6), gb(x - .68, x + .68, y1 - .3, y1, z - .68, z + .68, .04), hp.lathe([(.62, 0), (.1, 2.7), (.18, 2.9), (0, 3.4)], at=(x, y1, z), mat=SHEET, verts=8))
        for (a, b), (c, d) in zip(cor, cor[1:] + cor[:1]):
            for y in (B + .6, B + 6.4, y1 - .5): s.add(lattice((a, y, b), (c, y, d), .35, .7, 1.2, .08, .04, IRON))
            for y, r_ in ((B + 1.0, 4.4), (B + 6.9, 4.4)): f = lambda t, a=a, b=b, c=c, d=d: (a + (c - a) * t, b + (d - b) * t); [s.add(archgirder([(f(t0 + w * u)[0], y + v, f(t0 + w * u)[1]) for u, v in [((p + 1) / 2, k) for p, k in [(p, k) for p, k in pointed(1, r_, 6, 1.5)]]], .16, .06, .03)) for t0, w in ((.08, .40), (.52, .40))]
        s.add(gb(-5.5, 5.5, B, B + .5, 2 - 5.5, 2 - 4.4, .03, 1.8), gb(-5.5, 5.5, B, B + .5, 2 + 4.4, 2 + 5.5, .03, 1.8), gb(-5.5, -4.4, B, B + .5, -2.4, 6.4, .03, 1.8), gb(4.4, 5.5, B, B + .5, -2.4, 6.4, .03, 1.8), archgirder([(4.6 * math.cos(t), y1 + .1, 2 + 4.6 * math.sin(t)) for t in np.linspace(0, math.tau, 25)], .4, .09, .045)); [s.add(iron((g * 4.6, y1 + .3, 2 + e * 0), (g * 1.2, y1 + 1.1, 2), .12)) for g in (-1, 1) for e in (0,)]
    s.outside(tower)
    # The altar end.
    dx = ext(N('dais_1')); s.add([rbox(e[0], e[1], e[3] - .04, e[3] + .004, e[5] - .05, e[5] + .012, IRON, 0, grid=1.5) for e in (dx, ext(N('dais_2')))]); x0, x1, a, b, z0, z1 = ext(N('altar')); s.add(gb(x0 - .07, x1 + .07, b - .12, b + .004, z0 - .07, z1 + .07, .025, 1), gb(x0 - .05, x1 + .05, a, a + .14, z0 - .05, z1 + .05, .02, 1)); P = Side('z', z1, 1); s.add([pb(P, u - .05, u + .05, 0, .045, a + .14, b - .12) for u in np.linspace(x0 + .1, x1 - .1, 6)]); s.add(sign('altar', P(0, .012, (a + b) / 2), P.N, height=.42, offset=.006), sign('font', (1.55, b + .008, -31.1), (0, 1, 0), (0, 0, -1), height=.16, offset=.004)); s.add([hp.lathe([(.13, 0), (.13, .03), (.04, .07), (.03, .34), (.07, .38), (.05, .42), (0, .42)], at=(g * 1.85, b, -31.9), mat=BRASS, verts=10) for g in (-1, 1)], [hp.lathe([(.032, 0), (.030, .30), (0, .305)], at=(g * 1.85, b + .42, -31.9), mat=TALLOW, verts=7) for g in (-1, 1)], [variant(hp.lathe([(0, 0), (.014, .02), (0, .07)], at=(g * 1.85, b + .735, -31.9), mat=LENS, verts=6), .5) for g in (-1, 1)]); [s.lamps.append(((g * 1.85, b + 1.0, -31.6), 26, None, 0, .1)) for g in (-1, 1)]
    P = Side('z', -34.6, 1); rx = 4; a, b = S + .6, S + 6; s.add(pb(P, -rx - .06, rx + .06, -.7, .10, b - .22, b + .02, bevel=.03, grid=1.2), pb(P, -rx, rx, 0, .06, a, a + 1.15, grid=1.2)); arcade(s, P, -rx, rx, a + 1.3, 1.0, 2.2, .12); s.add([hp.lathe([(.12, 0), (.12, .1), (.05, .2), (.09, .5), (0, .85)], at=(x, b, -34.95), mat=BRASS, verts=9) for x in np.linspace(-3.8, 3.8, 5)]); s.add([P.box(-rx + 1.0 * i + .16, -rx + 1.0 * i + .84, 0, .02, a + 1.32, a + 3.4, OAK, 0) for i in range(8)], [P.box(-rx + 1.0 * i + .42, -rx + 1.0 * i + .58, .02, .05, a + 1.7, a + 2.9, BRASS, 0) for i in range(8)])
    # Posts. 13 and 14 stay bare on the side to the floor: the plates of the dais hang there (src/crown/rig.js).
    for c in K('post'): x0, x1, a, b, z0, z1 = ext(c); s.add(gb(x0, x1, a, b - .06, z0, z1, .03, 1), gb(x0 - .05, x1 + .05, a, a + .18, z0 - .05, z1 + .05, .02), gb(x0 - .05, x1 + .05, b - .10, b, z0 - .05, z1 + (0 if c['name'] in ('post_13', 'post_14') else .05), .025), hp.lathe([(.20, 0), (.06, .2), (0, .22)], at=((x0 + x1) / 2, b, (z0 + z1) / 2), mat=GRAN, verts=4, edge_angle=10))
    # Crypt.
    def crypt():
        cryptwork(); a, b, e, f = Side('x', -23, 1), Side('x', 23, -1), Side('z', 25, -1), Side('z', -21, 1); [niches(P, (-3.6, -.0, 3.6, 7.2)) for P in (a, b)]; [niches(P, (-19.6, -16, -8.4, -4.8, -1.2 + 1.2, 4.8, 8.4, 16, 19.6)) for P in (e, f)]; [letter(s, 'crypt', P, 0, CR + 2.75, .34, .01) for P in (e, f)]
        for c in K('pillar'):
            if c['name'][:3] == 'leg': i = int(c['name'][4:]); x, _, z = c['c']; i <= 8 and s.add(sign(f'no_{i}', (x, CR + 1.7, z + .712), (0, 0, 1), height=.4, offset=.004), sign(f'no_{i}', (x, CR + 1.7, z - .712), (0, 0, -1), height=.4, offset=.004))
        for u in (-11, 11): s.add(rbox(u - .16, u + .16, CR - .02, CR + .006, -21, 25, IRON, 0, grid=2)); s.small(okit.slim([(u - .15, u + .15, z - .012, z + .012) for z in np.arange(-20.8, 25, .3)], CR, CR + .014, IRON))
    s.into(s.crypt, crypt)
    [board(s, nme, at, n, H_, .15) for nme, at, n, H_ in (('floor', (-5.0, S + 2.4, 35.4), (0, 0, -1), .62), ('spout', (5.0, S + 2.4, 35.4), (0, 0, -1), .62), ('sec_crypt', (-27.4, S + 2.9, 25.2), (1, 0, 0), .45), ('sec_crypt', (27.4, S + 2.9, 25.2), (-1, 0, 0), .45), ('awning', (-9.6, S + 2.4, 35.4), (0, 0, -1), .62), ('lick', (9.6, S + 2.4, 35.4), (0, 0, -1), .62), ('sec_crypt', (-27.4, S + 2.9, -21.2), (1, 0, 0), .45), ('sec_crypt', (27.4, S + 2.9, -21.2), (-1, 0, 0), .45), ('benefactor', (0, S + 5.0, 35.4), (0, 0, -1), .5))]; [stick(s, 'order', P, a, S + 2.1, 1.0, .13) for P, a in ((wb, -18.4), (wb, 18.4), (wf, -8.2), (wf, 8.2))]
    [candles(s, x, S, z, 11, 1.1, t, 34, i) for i, (x, z, t) in enumerate(((-7.6, 35.05, False), (7.6, 35.05, False), (-27.05, 31.4, True), (27.05, 31.4, True), (-27.05, -28.4, True), (27.05, -28.4, True), (-10.8, -35.05, False), (10.8, -35.05, False)))]; buckets(s, -24.6, 35.1, 4); buckets(s, 24.4, -35.1, 3)
    lit(lambda m: 1300 if m['p'][1] < 0 else 950 if abs(m['p'][0]) > 26 else 600)
    [corona(s, x, S + 9.6, z, H, 1.5, 18, 1200) for x, z in ((-20, 29.6), (20, 29.6), (-20, -26), (20, -26), (0, 29.6), (0, -26))]
    def roof(): leadroof(s, C, (-X - .3, -Z, X + .3, Z), [[-5.5, -3.5, 5.5, 7.5]], H + .5, 4.4, cell=3); s.add([gb(*sorted((g * X, g * (X - .5))), H + .4, H + 1.3, -Z, Z, .02, 2.4) for g in (-1, 1)], [gb(-X, X, H + .4, H + 1.3, *sorted((g * Z, g * (Z - .5))), .02, 2.4) for g in (-1, 1)])
    s.into(s.roof, roof)
    def flanks():
        for g in (-1, 1): [s.add(gb(*sorted((g * X, g * (X + .8))), 0, H - 3, z - .5, z + .5, .05, 2.6)) for z in SH[1:]]; [lancet(s, Side('x', g * X, g), z, S + 6.4, 3.0, 11.4, i % 4, within=False, bars=1.6) for i, z in enumerate((18.5, 7.5, -3.5, -14.5))]
        [rose(s, Side('z', g * Z, g), 0, S + 14.6, 3.6, 16, within=False) for g in (-1, 1)]; [lancet(s, Side('z', -Z, -1), x, S + 6.4, 3.0, 11.4, i % 4, within=False, bars=1.6) for i, x in enumerate((-17.2, 17.2))]
    s.outside(flanks)
s.export(f'convoy/minster_{SEC}.glb')
