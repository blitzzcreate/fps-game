"""The whole works from the first pan to the battery house in one model for the cutscenes, no collision.  run.sh tools/blender/station/far.py [--fast | --nobake]   ->  convoy/station_far.glb
World metres: at the origin it lies exactly where the sections lie (cars10, read here, STATION.z included). Nodes `panfield`, `cellhouse`, `switchyard`, `beds`, whose origins are those of the sections; FLY_mill_1..3 inside `panfield` are not named: nothing turns.
Pans at rest: wet ones are black glass, dry ones salt. The flats, the smoke of the pumps and the pylons are the environment's; the Charge is src/charge's. Budget 60k triangles."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stkit import *
hp.reset(); SECS = ck.LAYOUT['cars10']; T_ = {}
def flatbox(e, mat, v=None, top=None, y0=None, step=3.4):
    """The faces of a box one can see from outside: four sides and the top, cut up for the light."""
    x0, x1, a, b, z0, z1 = e; a = max(a, 0) if y0 is None else y0; X_, Y_, Z_ = lines_(x0, x1, (), step), lines_(a, b, (), step), lines_(z0, z1, (), step); q = [([(u, b, w), (v_, b, w), (v_, b, t), (u, b, t)], (0, 1, 0)) for u, v_ in zip(X_, X_[1:]) for w, t in zip(Z_, Z_[1:])]
    for x, g in ((x0, -1), (x1, 1)): q += [([(x, u, w), (x, v_, w), (x, v_, t), (x, u, t)], (g, 0, 0)) for u, v_ in zip(Y_, Y_[1:]) for w, t in zip(Z_, Z_[1:])]
    for z, g in ((z0, -1), (z1, 1)): q += [([(u, w, z), (v_, w, z), (v_, t, z), (u, t, z)], (0, 0, g)) for u, v_ in zip(X_, X_[1:]) for w, t in zip(Y_, Y_[1:])]
    o = sheet(q, mat, 'far'); return o if v is None else variant(o, v)
def section(c):
    out = []; add = lambda *o: out.extend(hp.flat(list(o))); S_ = c['id']; W, _, L = c['size']; h_ = c.get('roofed'); q = random.Random(S_); E = [(k, ext(k)) for k in c['colliders'] if not k.get('rx') and k['name'][:7] != 'pillar_']; walls = {'wall': (BRICK, 1), 'blastwall': (CONC, 1), 'roof': (CONC, 1)}
    for k, e in E:
        n, kind = k['name'], k['kind']
        if kind in ('bank', 'quay') and not h_ and not n.endswith('sill'): add(flatbox(e, GRAVEL if S_ == 'switchyard' else CLAY, 1, y0=.35))
        elif kind == 'bed' and not h_: p = next(p for p in c['pans'] if p['id'] == k['pan']); x0, x1, _, _, z0, z1 = e; add(rbox(x0, x1, p['y'] - .1, p['y'] - .015, z0, z1, 'M_c_void', 0, grid=3) if p['rest'] == 'wet' else salt(rbox(x0, x1, p['y'] - .1, p['y'] - .02, z0, z1, CLAY, 0, grid=3)))
        elif n == 'roof': pass
        elif n.startswith(('fence', 'wall_sluice')): add(flatbox(e, BOARD, 1))
        elif n.startswith('mound'): add(flatbox(e, BOARD, 1), salt(flatbox((e[0] + .5, e[1] - .5, e[3], e[3] + .9, e[4] + .7, e[5] - .7), CLAY, .5)))
        elif kind in walls and not (h_ and n.startswith('wall_mid')): add(flatbox(e, *walls[kind]))
        elif h_: continue
        elif kind == 'boards': add(duck(rbox(*e, BOARD, 0, grid=3)))
        elif kind == 'bars' and n.startswith('wire'): X_ = e[1] - e[0] > 2; a, b = (e[0], e[1]) if X_ else (e[4], e[5]); m = (e[4] + e[5]) / 2 if X_ else (e[0] + e[1]) / 2; add(sticks([((u, e[2], m) if X_ else (m, e[2], u), (u, e[3], m) if X_ else (m, e[3], u), .09) for u in np.linspace(a + .1, b - .1, round((b - a) / 3.2) + 1)], 'M_c_tar'))
        elif kind == 'rick': x0, x1, y0, y1, z0, z1 = e; m, r = y0 + 1.4, ((x0 + x1) / 2, y1, (z0 + z1) / 2); add(salt(flatbox((x0 + .15, x1 - .15, y0, m, z0 + .15, z1 - .15), CLAY, .5)), variant(sheet([([(x0, m, z0), (x1, m, z0), r], (0, .7, -1)), ([(x0, m, z1), (x1, m, z1), r], (0, .7, 1)), ([(x0, m, z0), (x0, m, z1), r], (-1, .7, 0)), ([(x1, m, z0), (x1, m, z1), r], (1, .7, 0))], THATCH, 'thatch'), 1))
        elif kind == 'crate': add(rbox(*e, BOARD, 0))
        elif kind == 'post': add(rbox(*e, BOARD, 0))
        elif kind == 'standpipe': x, y, z = k['c']; add(hp.cyl(.25, 2.4, at=(x, SD + 1.2, z), mat=GREY, verts=8, bevel=0))
        elif kind == 'bar': add(rbox(e[0] + .05, e[1] - .05, e[3] - .2, e[3] - .02, e[4] + .05, e[5] - .05, COPPER, 0), [] if k.get('over') else rbox(e[0] + .04, e[1] - .04, e[2], e[2] + .4, e[4] + .04, e[5] - .04, CONC if S_ == 'switchyard' else BOARD, 0))
        elif kind == 'transformer': x0, x1, y0, y1, z0, z1 = e; x, z = (x0 + x1) / 2, (z0 + z1) / 2; add(rbox(x0 + .5, x1 - .5, y0, y0 + 2.7, z0 + .55, z1 - .55, GREY, 0), [rbox(u - .03, u + .03, y0 + .4, y0 + 2.5, z0 + .1, z1 - .1, GREY, 0) for u in np.linspace(x0 + .7, x1 - .7, 9)], [insulator((x - math.copysign(.75, x), y0 + 2.8, z + g * .66), 1.05, .16, 2, v=6) for g in (-1, 0, 1)])
        elif kind == 'windpump':
            x0, x1, y0, y1, z0, z1 = e; x, z = (x0 + x1) / 2, (z0 + z1) / 2; B = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]; t = lambda p, k_: (x + (p[0] - x) * k_, z + (p[1] - z) * k_); add(sheet([([(a[0], y0, a[1]), (b[0], y0, b[1]), (t(b, .5)[0], y1 - .7, t(b, .5)[1]), (t(a, .5)[0], y1 - .7, t(a, .5)[1])], ((a[0] + b[0]) / 2 - x, .1, (a[1] + b[1]) / 2 - z)) for a, b in zip(B, B[1:] + B[:1])], BOARD, 'tower'), rbox(x - .6, x + .6, y1 - .7, y1, z - .6, z + .6, BOARD, 0))
            for a in np.radians((20, 110, 200, 290)): d, f = V3(math.cos(a), math.sin(a), 0), V3(-math.sin(a), math.cos(a), 0); o = V3(x, y1 - .34, z + .95); add(sticks([(tuple(o), tuple(o + d * 2.35), .08)], BOARD), [bare(sheet([([tuple(o + d * .55), tuple(o + d * 2.3), tuple(o + d * 2.3 + f * .6), tuple(o + d * .55 + f * .6)], (0, 0, g))], THATCH, 'sail')) for g in (-1, 1)])
        elif kind == 'gantry' and not n.startswith('ring'):
            x0, x1, y0, y1, z0, z1 = e; D = [x1 - x0, y1 - y0, z1 - z0]; ax = D.index(max(D)); m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]; a, b = list(m), list(m); a[ax], b[ax] = e[2 * ax], e[2 * ax + 1]; w = [d for i, d in enumerate(D) if i != ax]; add(lattice(tuple(a), tuple(b), min(w), max(w), 2.2, .12, .08))
    if S_ == 'beds':
        R_ = c['charge']['ring']; P_ = [V3(x, R_['y'] + .4, z) for x, z in R_['pts']]; add([lattice(tuple(a), tuple(b), .6, .76, 1.8, .12, .07) for a, b in zip(P_, P_[1:] + P_[:1])]); f = Side('z', -34.1, 1); add(sign('battery_w', (0, SD + 7.75, -34.08), (0, 0, 1), height=1.05, offset=.006), [f.box(x - 1.05, x + 1.05, 0, .03, SD + 2.5, SD + 6.6, VOID) for x in (-19.25, -13.75, -8.25, 8.25, 13.75, 19.25)])
    if S_ == 'panfield': add(sign('works', (-12.9, SD + 3.0, -35.38), (0, 0, 1), height=.78, offset=.006), ck.oak(-.4, 4.8, SD + 4, SD + 6.5, -19.75, -18.85, g=2))
    if h_:   # nothing but its outside
        H, T, X = SD + 8, 10, W / 2; p = L / T; y0, y1 = H + .22, H + 2.57
        for k in range(T): zr, zf = L / 2 - p * k, L / 2 - p * (k + 1); add(variant(ck.grid(lambda u, w: (-X + 2 * X * u, y1 + (y0 - y1) * w, zr + (zf - zr) * w), 6, 2, SLATE, lambda u, w: (2 * X * u, 6.8 * w)), .25), rbox(-X, X, y0, y1, zr - .06, zr, LEAD, 0, grid=6), sticks([((x, y0, zr + .02), (x, y1, zr + .02), .06) for x in np.arange(-X, X + .1, 2.2)], WHITE), [variant(sheet([([(x, H, zr), (x, H, zf), (x, y0, zf), (x, y1, zr)], (g, 0, 0))], BRICK, 'gable'), 1) for x, g in ((-X, -1), (X, 1))])
        add(rbox(-X, X, .3, .5, -L / 2, L / 2, SLATE, 0, grid=8))
    return out
class FarSet(SSet):
    """No layout of its own: one node a section."""
    def split(s): return []
s = FarSet('panfield')
for c in SECS:
    o = section(c); at = tuple(c['at']); hp.move(o, at=at); s.node(c['id'], o, at)
s.export('convoy/station_far.glb')
