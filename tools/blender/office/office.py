"""The four halls of Head Office.  run.sh tools/blender/office/office.py lobby|records|counting|boardroom [--fast]   ->  convoy/office_<hall>.glb"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import okit, hp_lib as hp, math, random
from okit import *
SEC = next(a for a in sys.argv[1:] if not a.startswith('--')); hp.reset(); s = OSet(SEC); C = CAR[SEC]; W, _, L = C['size']; H1 = ext(C['colliders'][0])[3]; TOP = next(ext(c)[2] for c in C['colliders'] if c['kind'] == 'ceiling'); X = W / 2 - .4; Z0, Z1 = -L / 2 + .4, L / 2 - .4; q = random.Random(7)
C_ = lambda n: col(SEC, n); E_ = lambda n: ext(col(SEC, n)); K = lambda k: cols(SEC, k); LV = sorted({round(ext(c)[3], 2) for c in K('gallery')}); NEXT = dict(lobby='records', records='counting', counting='boardroom').get(SEC); F = {}

def shell(pan=1.22, lining=True):
    """Walls with their windows, the ceiling with its beams."""
    for k, axis, face, n in (('l', 'x', -X, 1), ('r', 'x', X, -1), ('b', 'z', Z1, -1), ('f', 'z', Z0, 1)):
        f = F[k] = Face(s, axis, face, n, 3); f.cov = covers_(axis, face, n, {'cabinet', 'gallery'}); a0, a1 = (Z0, Z1) if axis == 'x' else (-X, X); f.a0, f.a1 = a0, a1; wins = [c for c in K('window') if c['name'].startswith(f'window_{k}')] if axis == 'x' else []
        for c in wins: e = ext(c); f.holes.append((e[4], e[5], e[2], e[3], .4)); window(s, -1 if k == 'r' else 1, c)
        f.wins = wins; doors = []
        if k == 'f' and NEXT: d = next(c for c in K('door') if c['tags'] and c['name'] in ('hall_door', 'board_door')); e = ext(d); f.holes.append((-2.2, 2.2, e[2], e[3], .4)); f.door = e
        if k == 'b' and SEC != 'lobby': f.holes.append((-2.2, 2.2, HD, 3.6, .4)); f.cov.append((-2.2, 2.2, HD - 1, HD))
        f.close(a0, a1, HD, TOP, mat=CON, cell=1.65)
        for c in wins:   # a fin on either side of every window, from the floor to the ceiling
            e = ext(c); radiator(s, f, (e[4] + e[5]) / 2, HD) if not any(k_[0] < e[5] and k_[1] > e[4] and k_[2] < HD + .5 for k_ in f.cov) else None; [f.box(*sorted((a, a + g * .34)), -.02, .10, HD, TOP, CON, 0, grid=2.2) for a, g in ((e[4] - .12, -1), (e[5] + .12, 1))]
        if lining:
            for y in [HD, *LV]:
                if not any(c[2] <= y + .02 < c[3] + .3 for c in [(0, 0, y - .1, y)]): continue
                if y == HD or f.axis == 'z' or True:
                    keep = f.cov; f.cov = [c for c in keep if c[3] - c[2] > .6] + [(a, b, y, y + pan) for a, b in gaps_(k, y)] + [(e[4] - .5, e[5] + .5, y, y + pan) for e in map(ext, wins)]; wainscot(s, f, a0, a1, y, pan); f.cov = keep
    ceiling()
def covers_(axis, face, n, kinds): return tkit.covers(SEC, axis, face, n, kinds)
def gaps_(k, y):
    """Where a wall has no floor in front of it at height y."""
    if y == HD: return []
    axis, face, n = F[k].axis, F[k].face, F[k].n; o = 4 if axis == 'x' else 0; have = sorted((ext(c)[o], ext(c)[o + 1]) for c in K('gallery') if abs(ext(c)[3] - y) < .05 and (ext(c)[0] - .1 < face + n * .2 < ext(c)[1] + .1 if axis == 'x' else ext(c)[4] - .1 < face + n * .2 < ext(c)[5] + .1)); out, a = [], F[k].a0
    for p, r in have:
        if p > a + .02: out.append((a, p))
        a = max(a, r)
    if a < F[k].a1 - .02: out.append((a, F[k].a1))
    return out
def ceiling():
    floor_(s, -X, X, Z0, Z1, TOP, CON, 1.6, up=False, a2=True); mids = sorted({round((ext(a)[5] + ext(b)[4]) / 2, 2) for w in (F['l'].wins,) for a, b in zip(sorted(w, key=lambda c: c['c'][2]), sorted(w, key=lambda c: c['c'][2])[1:])})
    for z in mids: s.add(slabbox(-X, X, TOP - .62, TOP + .01, z - .2, z + .2, bevel=0, grid=1.8)); [f.box(z - .2, z + .2, -.02, .10, HD, TOP, CON, 0, grid=2.2) for f in (F['l'], F['r'])]
    for x in (-X * .42, X * .42): s.add(slabbox(x - .16, x + .16, TOP - .4, TOP + .01, Z0, Z1, bevel=0, grid=2.2))
def common(shelves=lambda c: (), titles={}):
    for i, c in enumerate(C['colliders']):
        k, n = c['kind'], c['name']; dyn = 'dynamic' in (c.get('tags') or [])
        if k == 'gallery': gallery(s, SEC, c)
        elif k == 'balustrade': balustrade(s, c)
        elif k == 'window' and c.get('part') == 'screen': screen(s, c, titles.get(n, ()))
        elif k == 'pillar': column(s, c)
        elif k == 'ladder': steps(s, c)
        elif k == 'desk': desk(s, c, i * 7 + len(SEC))
        elif k == 'counter': counter(s, c, titles.get(n))
        elif k == 'cabinet' and c.get('part') != 'roof' and not n.startswith(('back_', 'gable_')): cabinet(s, SEC, c, shelves=shelves(c))
        elif k == 'pit': (slot if any(h['id'] == c.get('hoist') and h['kind'] == 'paternoster' for h in C['hoists']) else pit)(s, c)
    for h in C['hoists']:
        if h['kind'] == 'hoist': hoistway(s, SEC, h, [y for y in LV if y <= h['y1'] + .1], TOP)
        else: paternoster(h)
    for m in C['markers']:
        if m['type'] == 'light': pendant(s, SEC, m['p'])
        elif m['type'] == 'climb' and abs(m['p'][1] - HD) < .05: floorhatch(s, m['p'][0], m['p'][2], HD)
        elif m['type'] == 'drop': ceilhatch(s, m['p'][0], m['p'][2], m['from'])
def level_signs():
    """The number of the storey, gilt, on the columns."""
    for c in K('pillar'):
        x0, x1, y0, y1, z0, z1 = ext(c)
        if y1 - y0 < 6: continue
        g = -1 if x0 > 0 else 1; f = Face(s, 'z', z1, 1); h = Face(s, 'x', x1 if g > 0 else x0, g)
        for i, y in enumerate([HD, *LV]): s.add(sign(f'level_{i}', f.P((x0 + x1) / 2, .0, y + 2.3), f.N, height=.42, offset=.008), sign(f'level_{i}', h.P((z0 + z1) / 2, .0, y + 2.3), h.N, height=.42, offset=.008))
def slot(s, c):
    """The landing under a paternoster is open: cabins come up through it, go down through it and cross over underneath, half out of the floor. A steel rim, brass round the hole, and a shaft that is dark further down."""
    x0, x1, y, _, z0, z1 = ext(c); a, b, d, e, lo = x0 + .2, x1 - .2, z0 + .2, z1 - .2, y - 1.7; floor_(s, x0, x1, z0, z1, y + .004, 'M_o_pit', .8, holes=[(a, b, d, e)]); stripes(s, x0 + .02, x1 - .02, z0 + .02, z1 - .02, y + .008, .12)
    s.add([rbox(*q, IRON, 0) for q in ((a - .03, a, y - .35, y + .012, d - .03, e + .03), (b, b + .03, y - .35, y + .012, d - .03, e + .03), (a, b, y - .35, y + .012, d - .03, d), (a, b, y - .35, y + .012, e, e + .03))])
    s.add(sheet([([(a, lo, d), (a, y - .3, d), (a, y - .3, e), (a, lo, e)], (1, 0, 0)), ([(b, lo, d), (b, y - .3, d), (b, y - .3, e), (b, lo, e)], (-1, 0, 0)), ([(a, lo, d), (b, lo, d), (b, y - .3, d), (a, y - .3, d)], (0, 0, 1)), ([(a, lo, e), (b, lo, e), (b, y - .3, e), (a, y - .3, e)], (0, 0, -1)), ([(a, lo, d), (b, lo, d), (b, lo, e), (a, lo, e)], (0, 1, 0))], 'M_o_black', 'shaft'))
def paternoster(h):
    """A shaft for two files of cabins: open in front and behind, chain wheels above, a warning at every landing."""
    x, z, w = h['x'], h['z'], LIFT['paterAcross']; X0, X1 = x - 1.2, x + w + 1.2; R = 1.2; ym = h['y1'] + 2.2   # the roofs of the cabins come up to y1 + 3.37 as they cross over
    for c in cols(SEC, 'hoistframe'):
        if c['hoist'] == h['id']: x0, x1, y0, y1, z0, z1 = ext(c); s.add([rbox(x0, x1, a, b, z0, z1, BRONZE, 0) for a, b in zip(lines_(y0, y1, (), 4), lines_(y0, y1, (), 4)[1:])], rbox(x0 - .05, x1 + .05, y0, y0 + .3, z0 - .05, z1 + .05, 'M_o_black', .01))
    for y in [HD, *LV[:3]]:
        a, b = y + 2.75, y + 3.6
        for g in (-1, 1): Z = z + g * R; s.add(wbox(X0, X1, a, b - .02, *sorted((Z, Z + g * .06)))); s.add(rbox(X0, X1, a - .03, a, *sorted((Z - g * .01, Z + g * .08)), BRASS, 0)); s.small(sign('pater', (x + w / 2, a + .42, Z + g * .06), (0, 0, g), height=.52), sign('f_pending', (x + w / 2 - 1.3, a + .42, Z + g * .06), (0, 0, g), height=.01))
        for e in (X0, X1): s.add(sheet([([(e, y + .0, z - 1.05), (e, y, z + 1.05), (e, y + 2.7, z + 1.05), (e, y + 2.7, z - 1.05)], (1, 0, 0))], FROST, 'side'), rbox(e - .03, e + .03, y, y + .9, z - 1.1, z + 1.1, 'M_o_walnut', 0), rbox(e - .035, e + .035, y + .9, y + .94, z - 1.1, z + 1.1, BRASS, 0))
    for e in (-1, 1):   # chains and their guides, behind the cabins' shoulders
        for a in (x, x + w): s.add(bars([(a + e * .86 - .02, a + e * .86 + .02, z - .03, z + .03)], HD - .02, ym - .2, IRON))
    s.add(rbox(X0 - .1, X1 + .1, ym + 1.0, ym + 1.3, z - R, z - R + .2, IRON, 0), rbox(X0 - .1, X1 + .1, ym + 1.0, ym + 1.3, z + R - .2, z + R, IRON, 0))
    for a in (x, x + w): s.tag(f'sheave_{h["id"]}_{"up" if a == x else "down"}', (a, ym + .1, z - .95), r=.7, axis='z')   # behind the cabins, not in them
    Y = ym + 1.3; s.add(hp.cyl(.28, .8, at=(x + w + .4, Y + .34, z), axis='x', mat=GREEN, verts=16, bevel=.03, seg=1), hp.box((.7, .7, .7), at=(x + .8, Y + .36, z), mat=GREEN, bevel=.06, seg=1), rbox(X0, X1, Y - .02, Y + .03, z - 1, z + 1, IRON, 0), hp.cyl(.06, .9, at=(x + w - .3, Y + .34, z), axis='x', mat=STEEL, verts=8, bevel=0)); s.tag(f'gov_none_{h["id"]}', (x, Y, z))
def gilt(f, name, a, y, h):
    """Big gilt letters on a board of black glass: on bare concrete nobody could read them."""
    w = swidth(name, h) / 2 + h * .35; f.box(a - w, a + w, 0, .035, y - h * .68, y + h * .68, 'M_o_black'); [f.box(a - w - .03, a + w + .03, 0, .045, y + e * h * .68 - .015, y + e * h * .68 + .015, BRASS) for e in (-1, 1)]; s.add(sign(name, f.P(a, .035, y), f.N, height=h, offset=.008))
def around(x, z, w, d): return (x - w / 2, x + w / 2, z - d / 2, z + d / 2)
def pits(): return [(ext(c)[0], ext(c)[1], ext(c)[4], ext(c)[5]) for c in K('pit')]
def feet(m=.4): return [(e[0] + m, e[1] - m, e[4] + m, e[5] - m) for c in K('cabinet') if (e := ext(c))[2] < HD + .1 and e[1] - e[0] > 2 and e[5] - e[4] > 2 and e[3] > 5]

def lobby():
    shell(); common(titles=dict(enquiries='enquiries', screen_1=['g_accounts', 'g_wages', 'g_deductions', 'g_audit', 'g_towns', 'g_persons', 'g_private']))
    floor_(s, -X, X, Z0, Z1, HD, MARB, .8, holes=pits(), border=1.2); level_signs()
    b = F['b']; f = F['f']; x0, x1, y0, y1, z0, z1 = E_('revolving_door'); s.add(gilt(b, 'motto', 0, 7.0, .62)); s.add(gilt(b, 'head_office', 0, 5.5, 1.25)); b.box(-6, 6, 0, .05, 4.55, 4.62, BRASS); b.box(-5, 5, 0, .05, 7.5, 7.55, BRASS)
    s.add(rbox(x0 - .3, x1 + .3, y1, y1 + .35, z0 - .02, z1, 'M_o_black', .015), rbox(x0 - .3, x1 + .3, y1 + .02, y1 + .06, z0 - .05, z0, BRASS, 0)); [s.add(rbox(*sorted((e * 1.5, e * 1.8)), y0, y1, z0, z1, 'M_o_black', .015)) for e in (-1, 1)]; n = 10; R = 1.42; cz = z1 + .55
    arc = [(R * math.sin(t), cz - R * math.cos(t)) for t in (math.radians(-76 + 152 * i / n) for i in range(n + 1))]; arc = [(a, min(max(c, z0 + .06), z1 - .01)) for a, c in arc]; s.add(sheet([([(a[0], y0 + .5, a[1]), (c[0], y0 + .5, c[1]), (c[0], y1 - .1, c[1]), (a[0], y1 - .1, a[1])], (0, 0, -1)) for a, c in zip(arc, arc[1:])], FROST, 'drum'), sheet([([(a[0], y0, a[1]), (c[0], y0, c[1]), (c[0], y0 + .5, c[1]), (a[0], y0 + .5, a[1])], (0, 0, -1)) for a, c in zip(arc, arc[1:])], BRONZE, 'drumfoot'), rbox(-1.5, 1.5, y0, y1, z1 - .02, z1, 'M_o_walnut', 0)); [s.add(rbox(a - .025, a + .025, y0, y1, c - .03, c + .02, BRASS, 0)) for a, c in arc[::2]]; [s.add(rbox(-1.5, 1.5, y, y + .05, z0 + .05, z0 + .1, BRASS, 0)) for y in (y0 + .98,)]
    portal(s, f, 0, 12.4, 4.4, 3.2, None); s.add(gilt(f, 'records', -5.6, 14.4, .7), gilt(f, 'records', 5.6, 14.4, .7)); leafs(s, 'hall_door', C_('hall_door'))
    clock(s, (0, 10.4, 23.52), (0, 0, -1), 1.15, 'big'); clock(s, f.P(0, .0, 6.6), f.N, .5, 'front'); f2 = Face(s, 'z', -9.62, 1); clock(s, (0, 15.9, Z0 + .02), (0, 0, 1), .26, 'door')
    frame(s, f, 0, 2.3, 'map', 1.5); [frame(s, F['b'], a, 2.75, n_, 1.5) for a, n_ in ((-6, 'portrait_1'), (6, 'portrait_2'), (-9.4, 'portrait_3'))]; s.small(sign('visitors', F['b'].P(3.1, .0, 2.35), F['b'].N, height=.62, offset=.012), sign('time', F['b'].P(-3.2, .0, 2.35), F['b'].N, height=.4, offset=.012))
    frame(s, f, -3.6, 10.3, 'portrait_2', 1.3); frame(s, f, 3.6, 10.3, 'portrait_1', 1.3); frame(s, f, -9.4, 14.2, 'portrait_3', 1.4); frame(s, f, 9.4, 14.2, 'map', 1.2)
    # Message tubes: from the desk up the columns, along the ceiling, and away into every gallery.
    y = 15.35; tubes(s, [(-9.2, y, 11.2), (-9.2, y, -9.2), (-9.2, y, -23.4)], 4); tubes(s, [(9.2, y, 11.2), (9.2, y, -23.4)], 4); tubes(s, [(-9.2, y + .2, 9.4), (9.2, y + .2, 9.4)], 3); tubes(s, [(-3.4, 1.5, 7.9), (-3.4, 15.0, 7.9), (-3.4, 15.0, 9.4)], 2); tubes(s, [(3.4, 1.5, 7.9), (3.4, 15.0, 7.9), (3.4, 15.0, 9.4)], 2)
    for g in (-1, 1): tubes(s, [(g * 11.4, 3.62, 13.6), (g * 11.4, 3.62, -23.4)], 3); tubes(s, [(g * 13.4, 7.62, 7.6), (g * 13.4, 7.62, -23.4)], 2); station(s, F['l' if g < 0 else 'r'], -6.6, HD) if g > 0 else None; station(s, F['l' if g < 0 else 'r'], 5.9, HD + 8) if g < 0 else None
    [s.add(hp.cyl(.10, .16, at=(g * 3.4 + e * .065, 1.62, 7.9), mat=BRONZE, verts=10, bevel=.01, seg=1)) for g in (-1, 1) for e in (-1, 1)]
    for x in (-2.2, 0, 2.2): banker(s, (x, 1.55, 8.1), 180, 14)
    for a, z in ((-4.4, 5.4), (4.4, 5.4)): banker(s, (a, 1.55, z), 90 if a < 0 else -90, 12)

def bank(row):
    """Fixed parts of a bank of rolling stacks: backs, gables with their lamps and letters, the roof that carries the rail."""
    roof = C_(f'roof_{row}'); x0, x1, y0, y1, z0, z1 = ext(roof); s.add(rbox(x0, x1, y0 + .06, y1 - .02, z0, z1, 'M_o_grey', 0, grid=1.2), [rbox(a, b, y1 - .08, y1, c, d, BRONZE, 0) for a, b, c, d in ((x0 - .02, x1 + .02, z0 - .02, z0 + .08), (x0 - .02, x1 + .02, z1 - .08, z1 + .02), (x0 - .02, x0 + .08, z0 + .08, z1 - .08), (x1 - .08, x1 + .02, z0 + .08, z1 - .08))], [rbox(x0 + (x1 - x0) * i / 7 - .03, x0 + (x1 - x0) * i / 7 + .03, y1 - .03, y1 - .005, z0 + .08, z1 - .08, IRON, 0) for i in range(1, 7)]); [s.add(rbox(x0, x1, y0, y0 + .07, *sorted((z, z + g * .1)), IRON, 0), rbox(x0, x1, y0 + .1, y0 + .13, *sorted((z - g * .012, z)), BRASS, 0)) for z, g in ((z0, 1), (z1, -1))]
    for c in cols(SEC, 'cabinet'):
        if c['name'].startswith(f'back_{row}'): a0, a1, b0, b1, c0, c1 = ext(c); [fronts(s, Face(s, 'x', a, g), c0 + .02, c1 - .02, b0, b1, 0, True) for a, g in ((a0, -1), (a1, 1))]; [s.add(rbox(a0, a1, b0, b1, *sorted((z, z + g * .012)), GREEN, 0)) for z, g in ((c0, 1), (c1, -1))]
    for i in (1, 2, 3):
        st = C_(f'stack_{row}{i}'); d = st['dir']; m = mark(SEC, st['aisle'])['p']
        for e, z, g in (('a', z0, -1), ('b', z1, 1)):
            a0, a1, b0, b1, c0, c1 = E_(f'gable_{row}{i}_{e}'); f = Face(s, 'z', z, g); s.add(rbox(a0, a1, b0, b1, c0, c1, GREEN, .01, grid=1.1)); f.box(a0 + .12, a1 - .12, 0, .015, b0 + .15, b0 + 1.0, 'M_o_grey'); f.box(a0 + .12, a1 - .12, 0, .015, b0 + 1.15, b1 - .75, 'M_o_grey'); s.small(sign(f'level_{i}', f.P((a0 + a1) / 2, .015, b0 + 1.9), f.N, height=.6, offset=.006))
            if i == 1: s.small(sign('stacks', f.P((a0 + a1) / 2, .015, b0 + .6), f.N, height=.5, offset=.006))
            p = f.P(m[0], .06, y0 + .17); s.add(rbox(m[0] - .17, m[0] + .17, y0 + .06, y0 + .28, *sorted((z, z + g * .05)), IRON, .008), hp.sphere(.075, at=p, mat='M_o_red', seg=10, rings=6)); s.light(f.P(m[0], .2, y0 + .17), 'red', name=f'aisle_{row}{i}', kind='alarm', size=2.6, intensity=1.2)
        for k in (-1, 0, 1): p = (m[0], y0 - .02, m[2] + k * 1.9); s.add(hp.box((.12, .05, .3), at=(p[0], y0 + .02, p[2]), mat='M_o_red', bevel=.01, seg=1)); s.light((p[0], y0 - .06, p[2]), 'red', name=f'aisle_{row}{i}', kind='alarm', size=1.7, intensity=.9)
        [s.add(rbox(m[0] - 1.1, m[0] + 1.1, HD + .001, HD + .008, z, z + .035, STEEL, 0)) for z in (z0 + 1.0, (z0 + z1) / 2, z1 - 1.0)]   # the rails in the floor
def stack(c):
    """One rolling stack: shelves of ledgers on both long sides, a wheel at either end that nobody turns."""
    x0, x1, y0, y1, z0, z1 = ext(c); keep = s.big, s.little; s.big, s.little = [], []; s.add(rbox(x0 + .02, x1 - .02, y0, y0 + .12, z0 + .02, z1 - .02, IRON, 0), rbox(x0, x1, y1 - .06, y1, z0, z1, 'M_o_grey', .008))
    for x, g in ((x0, -1), (x1, 1)): f = Face(s, 'x', x, g); fronts(s, f, z0 + .06, z1 - .06, y0 + .13, y1 - .06, -.05, True); [f.box(max(z0, z - .03), min(z1, z + .03), -.06, 0, y0 + .1, y1, GREEN) for z in (z0 + (z1 - z0) * i / 4 for i in range(5))]; f.box(z0, z1, -.02, .0, y0 + .02, y0 + .13, 'M_o_yellow')
    for z, g in ((z0, -1), (z1, 1)): f = Face(s, 'z', z, g); f.box(x0, x1, -.05, 0, y0 + .1, y1, GREEN, .008)
    o = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', o, tuple(c['c']))

def records():
    shell(); common(shelves=lambda c: (1, 2) if c['name'].startswith('tower') else (), titles=dict(screen_1=['g_persons', 'g_towns', 'g_salt', 'g_lines', 'g_silence'], screen_2=['g_registrar', 'g_private', 'g_audit', 'g_wages', 'g_noentry'], screen_3=['g_noentry', 'g_registrar', ''], screen_4=['', 'g_audit', 'g_private']))
    floor_(s, -X, X, Z0, L / 2, HD, LINO, .85, holes=pits() + feet(), border=.5); level_signs(); [bank(r) for r in 'ab']; [stack(c) for c in K('stack')]
    b, f = F['b'], F['f']; portal(s, b, 0, HD, 4.4, 3.2, 'records', sz=.8); portal(s, f, 0, 12.4, 4.4, 3.2, None); s.add(gilt(f, 'counting', -6.2, 14.3, .62), gilt(f, 'counting', 6.2, 14.3, .62)); leafs(s, 'hall_door', C_('hall_door'))
    clock(s, (0, 16.0, Z0 + .02), (0, 0, 1), .26, 'door'); clock(s, b.P(0, 0, 9.2), b.N, 1.25, 'big'); clock(s, f.P(0, 0, 6.3), f.N, .5, 'front'); clock(s, f.P(0, 0, 10.6), f.N, .45, 'g2'); s.add(gilt(b, 'motto', 0, 6.6, .6)); frame(s, b, -7.5, 2.7, 'portrait_3', 1.4); frame(s, b, 7.2, 2.7, 'map', 1.3); frame(s, f, 0, 2.4, 'portrait_1', 1.4); [s.small(sign('silence', b.P(a, .0, 2.4), b.N, height=.32, offset=.012)) for a in (-3.8, 3.8)]
    y = 15.35
    for g in (-1, 1): tubes(s, [(g * 9.0, y, 31.4), (g * 9.0, y, -31.4)], 4); tubes(s, [(g * 11.9, 3.62, 25.6), (g * 11.9, 3.62, -31.4)], 3); tubes(s, [(g * 13.6, 7.62, 25.6 if g < 0 else 3.6), (g * 13.6, 7.62, -31.4)], 2)
    tubes(s, [(-9.0, y + .2, 23.4), (9.0, y + .2, 23.4)], 3); tubes(s, [(-9.0, y + .2, -13.0), (9.0, y + .2, -13.0)], 3); tubes(s, [(2.2, 1.5, 22.6), (2.2, 15.1, 22.6), (2.2, 15.1, 23.4)], 2); [s.add(hp.cyl(.10, .16, at=(2.2 + e * .065, 1.62, 22.6), mat=BRONZE, verts=10, bevel=.01, seg=1)) for e in (-1, 1)]
    station(s, F['r'], 10.8, HD); station(s, F['l'], 1.4, HD); station(s, F['l'], -4.8, HD + 4); station(s, F['r'], -10.6, HD + 8); banker(s, (-1.8, 1.55, 22.6), 0, 14); banker(s, (0, 1.55, 22.6), 0, 14)
    for x, z in ((-10.4, 7.5), (8.6, 7.5), (8.7, -7.5), (-8.6, -7.5)): pass
    for x, y_, z, w in ((-3.4, 4.6, 7.5, 60), (3.4, 4.6, -7.5, 60), (-9.2, 5.0, -16.5, 50)): s.lamps.append(((x, y_, z), w, None, 0, .3))
    for row in 'ab':
        for i in (1, 2, 3): m = mark(SEC, f'aisle_{row}{i}')['p']; s.lamps.append(((m[0], 3.4, m[2]), 26, None, 0, .2)); s.add(hp.box((.1, .03, .7), at=(m[0], 3.57, m[2] - .95), mat='M_glow_tungsten', bevel=0), hp.box((.16, .03, .8), at=(m[0], 3.59, m[2] - .95), mat=GREEN, bevel=0))

def counting():
    shell(); common(titles=dict(screen_1=['g_cashier', 'g_wages', 'g_deductions', ''], screen_2=['g_accounts', 'g_audit', 'g_towns', 'g_salt', 'g_persons', 'g_dispatch', 'g_private', 'g_silence'], screen_3=['g_secretary', 'g_private', 'g_noentry', 'g_board'], counter_1='g_cashier', counter_2='g_deductions'))
    floor_(s, -X, X, Z0, L / 2, HD, LINO, .9, holes=pits(), border=.5); level_signs(); b, f = F['b'], F['f']; portal(s, b, 0, HD, 4.4, 3.2); portal(s, f, 0, 16.4, 4.4, 3.2); s.add(gilt(f, 'boardroom', -7.4, 18.5, .62), gilt(f, 'boardroom', 7.4, 18.5, .62)); leafs(s, 'board_door', C_('board_door'))
    s.add(gilt(b, 'counting', 0, 11.0, 1.0), gilt(b, 'motto', 0, 9.7, .55)); clock(s, b.P(0, 0, 14.2), b.N, 1.6, 'big'); [clock(s, f.P(0, 0, y), f.N, .5, f'g{i}') for i, y in enumerate((2.6, 6.6, 10.6, 14.6))]; clock(s, (0, 20.2, Z0 + .02), (0, 0, 1), .26, 'door')
    for x in (-7.5, 7.5): frame(s, f, x, 10.6 if x > 0 else 14.6, 'portrait_1' if x < 0 else 'portrait_3', 1.4)
    frame(s, b, -7.6, 2.7, 'map', 1.4); frame(s, b, 7.6, 2.7, 'portrait_2', 1.4); y = 19.7
    for g in (-1, 1): tubes(s, [(g * 9.0, y, 31.4), (g * 9.0, y, -31.4)], 4); tubes(s, [(g * 11.4, 3.62, 31.4), (g * 11.4, 3.62, -31.4)], 3); tubes(s, [(g * 15.9, 7.62, 19.6 if g < 0 else 9.6), (g * 15.9, 7.62, -31.4)], 2); tubes(s, [(g * 11.4, 15.62, 19.6 if g < 0 else 5.6), (g * 11.4, 15.62, -31.4)], 3)
    tubes(s, [(-9.0, y + .2, 21), (9.0, y + .2, 21)], 3); tubes(s, [(-9.0, y + .2, -22.4), (9.0, y + .2, -22.4)], 3)
    for x, z, zt in ((-4.2, 21.0, 21.0), (1.8, -13.4, -22.4)): tubes(s, [(x, 1.5, z), (x, 19.5, z), (x, 19.5, zt)] if zt != z else [(x, 1.5, z), (x, 19.7, z)], 2); [s.add(hp.cyl(.10, .16, at=(x + e * .065, 1.62, z), mat=BRONZE, verts=10, bevel=.01, seg=1)) for e in (-1, 1)]
    for k, a, y_ in (('l', 11, HD), ('r', -3.4, HD), ('l', 3.4, HD + 4), ('r', 6.6, HD + 4), ('l', -5.8, HD + 8), ('r', -10.8, HD + 12), ('l', 5.2, HD + 16)): station(s, F[k], a, y_)
    for x in (-7.4, -6.0, .4, -1.0): banker(s, (x, 1.55, 21.0 if x < -3 else -13.4), 0, 12)
    for x, y_, z, w in ((0, 9, 14, 130), (0, 9, -14, 130), (-6, 3.0, 24.5, 40), (6, 3.0, 24.5, 40)): s.lamps.append(((x, y_, z), w, None, 0, .5))

def bay(c):
    """A piece of the floor that moves: carpet on a bronze-edged slab, a brass line all round so that one sees where it ends."""
    x0, x1, y0, y1, z0, z1 = ext(c); keep = s.big, s.little; s.big, s.little = [], []; e = .035; floor_(s, x0 + e, x1 - e, z0 + e, z1 - e, y1, CARP, 1.0, border=.16); g = [(x0, x1, z0, z0 + e), (x0, x1, z1 - e, z1), (x0, x0 + e, z0 + e, z1 - e), (x1 - e, x1, z0 + e, z1 - e)]; s.add([rbox(a, b, y1 - .05, y1 + .002, u, v, BRASS, 0) for a, b, u, v in g])
    for axis, face, n, a0, a1 in (('x', x0 + .01, -1, z0, z1), ('x', x1 - .01, 1, z0, z1), ('z', z0 + .01, -1, x0, x1), ('z', z1 - .01, 1, x0, x1)): f = Face(s, axis, face, n); s.add(sheet([f.quad(p, r, u, v)[:2] for p, r in zip(lines_(a0, a1, (), 1.6), lines_(a0, a1, (), 1.6)[1:]) for u, v in ((y0 + .3, y1 - .05),)], 'M_o_walnut', 'skirt')); [f.box(a0, a1, 0, .008, y1 - h, y1 - h + .04, BRASS) for h in (.42, 1.1)]
    o = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{c["name"]}', o, tuple(c['c']))
def drawer(c):
    """A filing drawer two metres high. The node is its front; SEC_<n> are the lengths of box that follow it out of the wall (src/convoy/officeart.js)."""
    x0, x1, y0, y1, z0, z1 = ext(c); g = -1 if c['c'][0] > 0 else 1; xf = x1 if g > 0 else x0; cz = (z0 + z1) / 2; f = Face(s, 'x', xf, g); keep = s.big, s.little; s.big, s.little = [], []
    f.box(z0, z1, -.12, -.03, y0, y1, GREEN, .02, grid=.7); f.box(z0 + .12, z1 - .12, -.05, .0, y0 + .12, y1 - .12, GREEN, .03, grid=.7); f.box(cz - .42, cz + .42, 0, .03, y0 + 1.3, y0 + 1.62, BRASS, .01); f.box(cz - .37, cz + .37, .03, .034, y0 + 1.35, y0 + 1.57, 'M_o_paper'); s.add(hp.prism([(-.02, 0), (.14, .02), (.17, .14), (.1, .26), (-.02, .28)], .9, at=(xf, y0 + .72, cz), rot=(0, 90 * g, 0), plane='zy', mat=BRASS, bevel=.015, seg=1)); s.small(sign(dict(l=['f_ac', 'f_dg', 'f_hl', 'f_mp'], r=['f_qs', 'f_tz', 'f_closed', 'f_pending'])[c['name'][7]][int(c['name'][8]) - 1], f.P(cz, .034, y0 + 1.46), f.N, height=.2, offset=.004)); [f.box(z - .05, z + .05, -.03, .02, y, y + .1, BRONZE, .01) for z in (z0 + .08, z1 - .08) for y in (y0 + .04, y1 - .14)]
    o = s.big + s.little; s.big, s.little = [], []; n = s.node(f'DYN_{c["name"]}', o, (xf, c['c'][1], cz), side=g)
    for i in range(5):
        k = .06 + .03 * i; l = 3.6; a, b = sorted((xf - g * .1, xf - g * (.1 + l))); s.add(rbox(a, b, y0 + k * .5, y0 + k * .5 + .05, z0 + k, z1 - k, IRON, 0), [rbox(a, b, y0 + k * .5, y1 - .35, *sorted((z, z + h * .04)), 'M_o_grey', 0) for z, h in ((z0 + k, 1), (z1 - k, -1))], [rbox(a, b, y0 + v, y0 + v + .06, *sorted((z - h * .02, z)), GREEN, 0) for z, h in ((z0 + k, 1), (z1 - k, -1)) for v in (.12, .85)], [rbox(a + l * j / 4, a + l * j / 4 + .06, y0 + .1, y1 - .37, *sorted((z - h * .018, z)), GREEN, 0) for z, h in ((z0 + k, 1), (z1 - k, -1)) for j in range(4)], [rbox(a, b, y1 - .37, y1 - .33, *sorted((z - h * .015, z + h * .055)), BRASS, 0) for z, h in ((z0 + k, 1), (z1 - k, -1))], [rbox(a + l * (j + .1) / 7, a + l * (j + .72) / 7, y0 + .2, y1 - .3 - .09 * ((i + j) % 3), z0 + k + .08, z1 - k - .08, ('M_o_paper', 'M_o_white', 'M_o_pine')[(i + j * 2) % 3], 0) for j in range(7)])
        o = s.big + s.little; s.big, s.little = [], []; s.node(f'SEC_{c["name"]}_{i + 1}', o, (xf - g * .1, c['c'][1], cz), parent=n)
    s.big, s.little = keep; w = Face(s, 'x', -g * X, g); [w.box(a, b, 0, .09, u, v, BRONZE, .012) for a, b, u, v in ((z0 - .14, z0, HD, y1 + .14), (z1, z1 + .14, HD, y1 + .14), (z0, z1, y1 + .0, y1 + .14))]; lane = c['lane']; a, b = sorted((-g * (X - .35), lane))
    for z in (z0, z1): q_ = lines_(a, b, (), 1.2); s.add(attr(sheet([([(p, HD + .003, z - .03), (r, HD + .003, z - .03), (r, HD + .003, z + .03), (p, HD + .003, z + .03)], (0, 1, 0)) for p, r in zip(q_, q_[1:]) if not (3.6 < abs((p + r) / 2) < 12.8)], CARP, 'lane', plain=True), 't_g', .2))
def tabletop(x0, x1, z0, z1, y0, y1, split=None):
    """The board table: a slab of oak a hand thick on a long panelled box, green leather let into it. split: the side where its other half begins."""
    n = max(1, round((z1 - z0) / 2.1)); u = (z1 - z0) / n; a, b = x0 + (.0 if split == 'l' else .0), x1; s.add(rbox(x0 + .02, x1 - .02, y0, y0 + .1, z0 + .05, z1 - .05, 'M_o_black', 0))
    for i in range(n): c0, c1 = z0 + u * i, z0 + u * (i + 1); s.add(wbox(x0, x1, y1 - .1, y1, c0, c1, bevel=.012)); s.add(rbox(x0 + (.12 if split == 'r' else .5), x1 - (.12 if split == 'l' else .5), y1 - .001, y1 + .003, c0 + .12, c1 - .12, 'M_o_leather', 0)); [s.add(rbox(x, x + .012, y1, y1 + .004, c0, c1, BRASS, 0)) for x in (x0 + .3, x1 - .31)]
    for x, g in ((x0 + .12, -1), (x1 - .12, 1)):
        f = Face(s, 'x', x, g)
        for i in range(n): p, r = z0 + u * i, z0 + u * (i + 1); P = lambda a_, b_, d0, d1, v0, v1, **k: s.add(wbox(*[c for j in range(3) for c in sorted((f.P(a_, d0, v0)[j], f.P(b_, d1, v1)[j]))], **k)); P(p, r, -.06, 0, y0 + .1, y1 - .1); P(p + .14, r - .14, 0, .03, y0 + .24, y1 - .24, new=True, bevel=.01); P(p - .0, p + .1, 0, .06, y0 + .1, y1 - .1); P(r - .1, r, 0, .06, y0 + .1, y1 - .1); f.box(p, r, .0, .07, y1 - .14, y1 - .1, BRASS)
    for z, g in ((z0 + .02, -1), (z1 - .02, 1)): f = Face(s, 'z', z, g); f.box(x0 + .12, x1 - .12, -.06, 0, y0 + .1, y1 - .1, 'M_o_walnut', .01)
def boardroom():
    shell(pan=2.55); common(titles=dict(counter_l1='g_secretary', counter_r1='g_registrar')); b, f = F['b'], F['f']
    bays = [(-12.8, -3.6, -14, 22), (3.6, 12.8, -14, 22)]; floor_(s, -X, X, Z0, L / 2, HD, CARP, 1.05, holes=pits() + bays + [(-9, 9, -37.6, -26)], border=.7); [bay(c) for c in K('bay')]; [drawer(c) for c in K('drawer')]
    for g in (-1, 1): s.add([slabbox(*sorted((g * x, g * (x + .02))), -1.6, HD - .01, -14, 22, 'M_o_black', 0) for x in (3.57, 12.81)], [slabbox(*sorted((g * 3.6, g * 12.8)), -1.6, HD - .01, *sorted((z, z + e * .02)), 'M_o_black', 0) for z, e in ((-14, -1), (22, 1))]); s.add(rbox(*sorted((g * 3.6, g * 12.8)), -2.05, -2.0, -14, 22, 'M_o_black', 0, grid=3))
    for n, sd in (('table_l', 'l'), ('table_r', 'r')):
        c = C_(n); keep = s.big, s.little; s.big, s.little = [], []; x0, x1, y0, y1, z0, z1 = ext(c); tabletop(x0, x1, z0, z1, y0, y1, sd); g = -1 if sd == 'l' else 1
        for i in range(8): z = z0 + 2.4 + i * 4.1; x = g * 1.75; s.small(sign(q.choice(['agenda', 'minutes']), (x, y1 + .003, z), (0, 1, 0), (-g, 0, .0), height=.34), rbox(x - g * .62 - .05, x - g * .62 + .05, y1, y1 + .06, z - .16, z + .16, BRASS, .006), hp.lathe([(0, 0), (.045, 0), (.05, .1), (.046, .1), (.04, .01), (0, .01)], at=(x, y1, z + .42), mat='M_o_cream', verts=9))
        o = s.big + s.little; s.big, s.little = keep; s.node(f'DYN_{n}', o, tuple(c['c']))
    x0, x1, y0, y1, z0, z1 = E_('table_head'); tabletop(x0, x1, z0, z1, y0, y1); s.small(sign('minutes', (-1.0, y1 + .004, -15.4), (0, 1, 0), (0, 0, 1), height=.4), sign('agenda', (.9, y1 + .004, -15.2), (0, 1, 0), (.2, 0, 1), height=.4)); banker(s, (-1.9, y1, -15.9), 180, 16); banker(s, (1.9, y1, -15.9), 180, 16)
    # The gavel on its block. JOINT_gavel swings about the end of its handle; it is struck once.
    x0, x1, y0, y1, z0, z1 = E_('gavel_block'); s.add(hp.cyl(.29, .13, at=(0, y0 + .065, (z0 + z1) / 2), mat='M_o_walnut', verts=24, bevel=.02), hp.cyl(.22, .07, at=(0, y0 + .165, (z0 + z1) / 2), mat='M_o_oxblood', verts=24, bevel=.015), hp.torus(.29, .012, at=(0, y0 + .05, (z0 + z1) / 2), mat=BRASS, seg=24, sides=5)); zc = (z0 + z1) / 2; gy = y1 + .085
    s.node('JOINT_gavel', [hp.cyl(.075, .24, at=(0, gy, zc), axis='x', mat='M_o_walnut', verts=16, bevel=.02), *[hp.cyl(.081, .022, at=(a, gy, zc), axis='x', mat=BRASS, verts=16, bevel=0) for a in (-.075, .075)], hp.tube([(0, gy, zc + .05), (0, gy - .015, zc + .55)], .019, 'M_o_walnut', 8), hp.sphere(.03, at=(0, gy - .015, zc + .56), mat=BRASS, seg=8, rings=6)], (0, gy - .015, zc + .56)); s.light((0, gy + .1, zc), 'amber', name='gavel', size=1.3, intensity=.8); s.tag('gavel_head', (0, gy, zc))
    # The dais: three steps of oak with brass noses, black behind where the Chair stands.
    for n, back in (('dais_step_2', -25.3), ('dais_step_1', -26), ('dais', -37.6)):
        x0, x1, y0, y1, z0, z1 = ext(C_(n)); k = 9; w = (x1 - x0) / k; m = 1 if n != 'dais' else 8
        for i in range(k):
            for j in range(m): c0, c1 = z0 + (z1 - z0) * j / m, z0 + (z1 - z0) * (j + 1) / m; s.add(wbox(x0 + w * i, x0 + w * (i + 1), y1 - .06, y1, c0, c1, new=(i + j) % 4 == 0))
        s.add(wbox(x0, x1, y0, y1 - .06, z1 - .05, z1 - .02), rbox(x0, x1, y1 - .05, y1 + .003, z1 - .04, z1 + .005, BRASS, 0), [wbox(*sorted((x, x + e * .04)), y0, y1 - .06, z0, z1) for x, e in ((x0, 1), (x1, -1))])
    f.box(-10.5, 10.5, 0, .06, HD, 13.7, 'M_o_walnut', 0, grid=1.5); n = 21
    for i in range(n + 1): a = -10.5 + 21 * i / n; s.add(wbox(a - .09, a + .09, HD + 1, 13.7, Z0 + .06, Z0 + .14, new=i % 3 == 0))
    f.box(-10.7, 10.7, 0, .18, 13.7, 13.95, BRONZE, .02); s.add(sign('motto', f.P(0, .19, 13.15), f.N, height=.62, offset=.01)); s.add(hp.torus(1.55, .06, at=(0, 11.0, Z0 + .2), axis='z', mat=BRASS, seg=40, sides=6), hp.cyl(1.5, .05, at=(0, 11.0, Z0 + .17), axis='z', mat='M_o_black', verts=40, bevel=0), sign('seal', (0, 11.0, Z0 + .2), (0, 0, 1), height=2.7, offset=.012))
    for g in (-1, 1): frame(s, f, g * 14.2, 3.4, f'portrait_{1 if g < 0 else 2}', 2.6); frame(s, f, g * 18.0, 3.4, 'portrait_3' if g < 0 else 'map', 2.0); portal(s, f, g * 16.1, HD, .01, .01, None, lamps=False, th=.001) if False else None
    portal(s, b, 0, HD, 4.4, 3.2, 'boardroom', sz=.8); clock(s, (0, 12.0, Z1 - .02), (0, 0, -1), 1.5, 'big'); clock(s, f.P(-14.2, 0, 8.4), f.N, .7, 'fl'); clock(s, f.P(14.2, 0, 8.4), f.N, .7, 'fr'); s.add(gilt(b, 'head_office', 0, 7.6, 1.3)); [frame(s, b, a, 3.4, n_, 2.0) for a, n_ in ((-6.4, 'portrait_1'), (6.4, 'portrait_2'), (-10.4, 'map'), (10.4, 'portrait_3'))]
    y = 13.4
    for g in (-1, 1): tubes(s, [(g * 13.2, y, 37.4), (g * 13.2, y, -37.4)], 4); tubes(s, [(g * 4.6, y + .1, 37.4), (g * 4.6, y + .1, -37.4)], 3); tubes(s, [(g * 17.2, 3.62, 29.6), (g * 17.2, 3.62, -23.6)], 3); station(s, F['l' if g < 0 else 'r'], 9.95, HD) ; station(s, F['l' if g < 0 else 'r'], -7.0, HD + 4)
    for c in K('window'): blindbox(c)
    for h in C['hoists']: governor(h)
    for x, y_, z, w in ((0, 8, -29, 260), (0, 6, 33, 120), (-12, 9, -28, 140), (12, 9, -28, 140)): s.lamps.append(((x, y_, z), w, None, 0, .6))
def blindbox(c): x0, x1, y0, y1, z0, z1 = ext(c); g = 1 if x0 < 0 else -1; xi = x1 if g > 0 else x0; s.add(rbox(*sorted((xi - g * .02, xi + g * .1)), y1 - .02, y1 + .2, z0 - .08, z1 + .08, BRONZE, .01)); s.tag(f'BLIND_{c["name"]}', (xi - g * .10, y1 - .02, (z0 + z1) / 2), side=g, w=z1 - z0 - .04, h=y1 - y0 - .06)
def governor(h):
    """A governor as high as a man, under glass, in the pit of a hoist. Nodes for the Chairman: governor_<id>, in it _spin (turns about Y), _arm_1..3 (hinged at the collar), _sleeve, _glass, _core (his ink-blue lamp)."""
    i, x, z = h['id'], h['x'], h['z']; y = HD; n = f'governor_{i}'; G = s.node(n, [hp.lathe([(0, .0), (.86, .0), (.86, .10), (.80, .14), (.80, .34), (.70, .40), (.20, .44), (0, .44)], at=(x, y, z), mat='M_o_black', verts=28), hp.torus(.80, .03, at=(x, y + .36, z), mat=BRASS, seg=28, sides=6), hp.torus(.86, .02, at=(x, y + .1, z), mat=BRASS, seg=28, sides=5), *[hp.move([hp.box((.3, .14, .02), at=(0, .24, .80), mat=BRASS, bevel=.006, seg=1)], at=(x, y, z), rot=(0, a, 0)) for a in (0, 90, 180, 270)], hp.cyl(.05, 1.35, at=(x, y + 1.1, z), mat=STEEL, verts=10, bevel=0)], (x, y, z), own=1, hoist=i)
    spin = s.node(f'{n}_spin', [hp.cyl(.11, .14, at=(x, y + 1.72, z), mat=BRASS, verts=14, bevel=.02), hp.cyl(.075, .05, at=(x, y + 1.62, z), mat=BRONZE, verts=12, bevel=0)], (x, y, z), parent=G); s.node(f'{n}_sleeve', [hp.cyl(.14, .16, at=(x, y + .84, z), mat=BRASS, verts=14, bevel=.02), hp.cyl(.18, .03, at=(x, y + .77, z), mat=BRONZE, verts=14, bevel=0)], (x, y + .84, z), parent=spin)
    for k in range(3): t = math.radians(120 * k); d = Vector((math.sin(t), 0, math.cos(t))); p = Vector((x, y + 1.70, z)) + d * .10; e = p + d * .36 - Vector((0, .44, 0)); s.node(f'{n}_arm_{k + 1}', [hp.tube([tuple(p), tuple(e)], .024, BRASS, 6), hp.sphere(.135, at=tuple(e), mat=BRASS, seg=16, rings=10), hp.tube([tuple(p.lerp(e, .55)), (x + d.x * .13, y + .92, z + d.z * .13)], .016, BRONZE, 5)], tuple(p), parent=spin, turn=float(120 * k))
    s.node(f'{n}_core', [hp.cyl(.10, .06, at=(x, y + .47, z), mat='M_glow_ink', verts=14, bevel=.01, seg=1), hp.sphere(.06, at=(x, y + 1.86, z), mat='M_glow_ink', seg=10, rings=6)], (x, y + .47, z), parent=G); s.light((x, y + 1.9, z), 'ink', name=n, size=2.0, intensity=1)
    s.node(f'{n}_glass', [hp.lathe([(.68, .40), (.70, .5), (.70, 1.5), (.62, 1.8), (.40, 2.02), (.0, 2.10)], at=(x, y, z), mat=GLASS, verts=24), hp.torus(.69, .022, at=(x, y + .43, z), mat=BRASS, seg=24, sides=5), hp.sphere(.05, at=(x, y + 2.13, z), mat=BRASS, seg=8, rings=6), *[hp.move([hp.tube([(0, .42, .71), (0, 1.5, .71), (0, 1.8, .63), (0, 2.03, .40), (0, 2.12, .02)], .012, BRASS, 5)], at=(x, y, z), rot=(0, a, 0)) for a in (45, 165, 285)]], (x, y, z), parent=G)

globals()[SEC](); s.export(f'convoy/office_{SEC}.glb', samples=4 if FAST else 10)
