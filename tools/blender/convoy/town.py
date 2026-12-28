"""The four sections of Basin Nine.  run.sh tools/blender/convoy/town.py halt|rows|works|square [--fast]   ->  convoy/town_<section>.glb"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tkit, hp_lib as hp, math
from tkit import *
SEC = sys.argv[1]; FAST = '--fast' in sys.argv; hp.reset(); s = TSet(SEC); C = CAR[SEC]; W, _, L = C['size']; rr = random.Random(4); X0, X1, Z0, Z1 = -W / 2 + .4, W / 2 - .4, -L / 2 + .4, L / 2 - .4
C_ = lambda n: col(SEC, n); E_ = lambda n: ext(col(SEC, n))
def ground(text, x, z, h, turn=0): s.small(sign(text, (x, TD + .004, z), (0, 1, 0), (math.sin(math.radians(turn)), 0, -math.cos(math.radians(turn))), height=h, offset=.004))
def dropzone(x0, x1, z0, z1):
    """Yellow hatching on the street under a line."""
    s.small(stripes((x0, TD + .004, z0), (x0, TD + .004, z1), .16, (0, 1, 0), 'hazard_short'), stripes((x1, TD + .004, z1), (x1, TD + .004, z0), .16, (0, 1, 0), 'hazard_short'))
def bench(f, a, y, w=1.6):
    """Against a wall: no deeper than a leg can feel."""
    for q in (-1, 1): f.beam(a + q * (w / 2 - .1) - .03, a + q * (w / 2 - .1) + .03, .02, .3, y, y + .42)
    [f.beam(a - w / 2, a + w / 2, .02 + .1 * i, .11 + .1 * i, y + .42, y + .46, new=True) for i in range(3)]; f.beam(a - w / 2, a + w / 2, .0, .03, y + .62, y + .78, new=True)
def pots(f, a, y, n=2, seed=1):
    q = random.Random(seed)
    for i in range(n):
        r = q.uniform(.1, .15); p = f.P(a + i * .36 + q.uniform(-.03, .03), .18, y); s.add(hp.lathe([(0, 0), (r * .72, 0), (r, r * 1.5), (r * 1.1, r * 1.5), (r * 1.1, r * 1.8), (r * .9, r * 1.8), (r * .88, r * 1.55), (0, r * 1.5)], at=p, mat='M_t_clay', verts=11)); at = (p[0], p[1] + r * 1.5, p[2]); s.soft.append(agave(at, r * 1.7, q, 9)) if q.random() < .6 else s.soft.extend(shrub(at, r * 3, q))
def meter(f, a, y): f.box(a - .14, a + .14, 0, .12, y, y + .36, 'M_y_grey', .012); f.box(a - .1, a + .1, .12, .13, y + .16, y + .32, 'M_t_pane'); f.s.add(hp.tube([f.P(a, .06, y), f.P(a, .06, TD)], .018, 'M_y_galv', 6))
def fixture(at, r=.18):
    """Enamel shade on a flex, indoors and under arcades."""
    x, y, z = at; s.add(hp.tube([(x, y, z), (x, y - .5, z)], .008, IRON, 4), hp.lathe([(.03, .1), (.05, .02), (r, -.06), (r + .005, -.08), (r - .01, -.075), (.04, 0)], at=(x, y - .5, z), mat='M_t_blue', verts=14), hp.sphere(.05, at=(x, y - .57, z), mat='M_glow_white', seg=8, rings=5)); s.light((x, y - .64, z), 'white', size=1.1, intensity=.5)

def halt():
    M = hoods(s, SEC); k = lambda *a: M.get((a[0], round(a[1], 2)), ())
    fronts(s, SEC, 'z', Z1, -1, X0, 7.0, seed=3, skip=k('z', Z1), first=1); fronts(s, SEC, 'x', X0, 1, Z0, Z1, seed=7, skip=k('x', X0), first=5); fronts(s, SEC, 'x', X1, -1, Z0, Z1, seed=12, skip=k('x', X1), first=9, keep=[(14, 21), (22, 28), (-18.5, -13.4)]); fronts(s, SEC, 'z', Z0, 1, X0, -2.2, seed=21, deep=0, crown=(7.9, 7.9), back=False, gear=False, keep=[(-4.6, -2)]); fronts(s, SEC, 'z', Z0, 1, 2.2, X1, seed=26, deep=0, crown=(7.9, 7.9), back=False, gear=False, keep=[(2, 4.4)])
    town_gate(s, SEC, 'gate', 'rows'); block(s, SEC, 'front_cl', 7.5, 4, 12, keep=[]); block(s, SEC, 'front_cr', 7.7, 9, 14)
    # The halt: a platform three steps high, a roof over half of it, the ticket window.
    x0, x1, y0, y1, z0, z1 = E_('platform'); f = Face(s, 'z', Z1, -1, 5); f.cov = [(x0, x1, y0, y1)]; f.door(11.9, y1, no=None, lamp=True, fan=True); f.window(8.4, y1 + .95); f.roller(9.55, 10.75, y1 + .95, y1 + 2.2, rib=.08); f.beam(9.4, 10.9, 0, .28, y1 + .87, y1 + .95, new=True, bevel=.01); f.window(8.6, TD + 4.75); f.window(12.9, TD + 4.75); f.close(x0, x1, y0, TD + 8.2, True, 0, split=LOW); lime(f.box(x0, x1, -.44, .06, TD + 8.18, TD + 8.3, WALLM, .02, grid=3)); f.sign('tickets', 10.15, y1 + 2.02, .2, .02); f.bill('timetable', 13.05, y1 + 1.55, .82); bench(f, 8.5, y1, 1.7); f.horns(10.8, TD + 5.2)
    s.add(sheet([([f.P(x0, -4, TD + 7.6), f.P(x1, -4, TD + 7.6), f.P(x1, -.4, TD + 7.6), f.P(x0, -.4, TD + 7.6)], (0, 1, 0)), ([f.P(x0, -4, y0), f.P(x1, -4, y0), f.P(x1, -4, TD + 7.6), f.P(x0, -4, TD + 7.6)], (0, 0, 1)), ([f.P(x0, -.4, TD + 7.6), f.P(x1, -.4, TD + 7.6), f.P(x1, -.4, TD + 8.2), f.P(x0, -.4, TD + 8.2)], (0, 0, 1))], WALLM, 'behind', plain=True)); watertank(s, 11, Z1 + 2.2, TD + 7.6)
    X, Z = lines_(x0, x1, (), 1.2), lines_(z0, z1, (), 1.2); s.add(sheet([([(p, y1, u), (q, y1, u), (q, y1, v), (p, y1, v)], (0, 1, 0)) for p, q in zip(X, X[1:]) for u, v in zip([z0 + .4, *Z[1:]], Z[1:])], 'M_t_paving', 'floor', plain=True, sharp=180))
    n = 6; w = (x1 - x0) / n; s.add([lime(rbox(x0 + w * i + .004, x0 + w * (i + 1) - .004, y1 - .16, y1, z0 - .04, z0 + .4, WALLM, .02)) for i in range(n)]); Face(s, 'z', z0, -1).close(9.6, x1, y0, y1 - .16, True, 0); Face(s, 'z', z0, -1).close(x0, 9.6, y0, y1 - .16, True, 0); Face(s, 'x', x0, -1).close(z0, z1, y0, y1 - .12, True, 0); s.add(lime(rbox(x0 - .04, x0 + .3, y1 - .16, y1, z0 + .4, z1, WALLM, .02)))
    s.small(stripes((x0 + .3, y1 + .004, z0 + .52), (x1, y1 + .004, z0 + .52), .12, (0, 1, 0), 'hazard_short'))
    r = C_('platform_ramp'); a, b = r['c'][0] - r['s'][0] / 2, r['c'][0] + r['s'][0] / 2; za, ya, zb, yb = r['run']; s.add(sheet([([(p, ya, za), (q, ya, za), (q, yb, zb), (p, yb, zb)], (0, 1, -.3)) for p, q in ((a, (a + b) / 2), ((a + b) / 2, b))], 'M_t_paving', 'floor', plain=True), sheet([([(e, ya - .02, za), (e, ya - .02, zb), (e, yb, zb)], (g, 0, 0)) for e, g in ((a, -1), (b, 1))], WALLM, 'flank', plain=True))
    for i in range(1, 9): t = i / 9; s.small(rbox(a + .12, b - .12, ya + (yb - ya) * t - .01, ya + (yb - ya) * t + .012, za + (zb - za) * t - .02, za + (zb - za) * t + .02, WHITE, 0))
    x0, x1, y0, y1, z0, z1 = E_('shelter_top'); m = 14; s.add([wbox(x0 + (x1 - x0) * i / m + .004, x0 + (x1 - x0) * (i + 1) / m - .004, y1 - .03, y1, z0, z1, new=i % 3 == 0) for i in range(m)], [wbox(x0, x1, y0 - .06, y1 - .03, z, z + .1) for z in (z0 + .02, (z0 + z1) / 2, z1 - .2)], [wbox(x0, x1, y0 - .1, y1 + .02, z0 - .03, z0)])
    for i in (1, 2):
        a0, a1, b0, b1, c0, c1 = E_(f'shelter_post_{i}'); s.add(wbox(a0, a1, b0, b1, c0, c1, bevel=.012), rbox(a0 - .04, a1 + .04, b0, b0 + .14, c0 - .04, c1 + .04, IRON, .01)); s.add([hp.strut((a1 - .06, b1 - .7, (c0 + c1) / 2), (a1 + .6, b1 - .04, (c0 + c1) / 2), .08, .08, 'M_t_red2', 0)])
    f = Face(s, 'z', z0 - .03, -1); f.box(10.2, 14.0, -.02, .03, 3.25, 3.79, IRON); s.small(sign('basin', (12.1, 3.52, z0 - .065), (0, 0, -1), height=.52)); s.add([hp.tube([(x, 3.78, z0 - .04), (x, 3.9, z0 - .04)], .014, IRON, 4) for x in (10.5, 13.7)]); clock(s, (9.8, 3.3, z0 - .16), (0, 0, -1), .3, (10, 43)); fixture((12.1, 3.74, 25.6)); fixture((10.6, 3.74, 26.6))
    # The canteen, one table laid.
    h = House(s, SEC, 'cafe', 3); f = h['r']; f.door(21.6, no=3, lamp=False, fan=True, w=1.1); f.roller(18.0, 20.7, TD, TD + 2.45, sill=.75); f.roller(22.5, 25.2, TD, TD + 2.45, sill=.75); f.sign('canteen', 21.6, TD + 2.98, .46, .03); f.bill('menu', 26.0, TD + 1.6, .62); f.lamp(17.5, TD + 2.75); h['f'].window(-12.6, TD + 1.05); h['f'].window(-10.2, TD + 1.05); h['f'].bill('bill_concert', -11.4, TD + 1.75, .66, 3); h['f'].bill('bill_lost', -8.9, TD + 1.5, .4, -4); h.close(True, 1.1, 1.0, roofno=2); canopy(s, C_('awning_cafe'), 0, 2, 'l', 'z')
    for i in (1, 2):
        x0, x1, y0, y1, z0, z1 = E_(f'table_{i}'); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; r = .43
        if i == 1:
            o = []; n = 24; vs, fs = [(cx, y1 - .001, cz)], []
            for j, (rad, y) in enumerate(((r * .97, y1 - .001), (r, y1 - .02), (r * 1.02, y1 - .3), (r * 1.03, y0 + .12))):
                for q in range(n): t = math.tau * q / n; k_ = 1 + (.05 * math.cos(t * 6) if j > 1 else 0) * (j - 1) * .5; vs.append((cx + math.cos(t) * rad * k_, y + (.03 * math.cos(t * 4) if j == 3 else 0), cz + math.sin(t) * rad * k_))
            fs += [(0, 1 + (q + 1) % n, 1 + q) for q in range(n)] + [(1 + j * n + q, 1 + j * n + (q + 1) % n, 1 + (j + 1) * n + (q + 1) % n, 1 + (j + 1) * n + q) for j in range(3) for q in range(n)]; o = mesh(vs, fs, 'M_t_canvas', sharp=70); s.add(cloth(uv_(o, lambda p: (p[0], p[2])), 0)); s.add(rbox(cx - .27, cx + .27, y0, y1 - .05, cz - .27, cz + .27, 'M_y_soot', 0))
            pl = lambda x, z, R, m_: hp.lathe([(0, .004), (R * .6, .004), (R, .02), (R * .98, .026), (R * .58, .012), (0, .012)], at=(cx + x, y1, cz + z), mat=m_, verts=16); s.add(pl(-.2, .12, .12, WHITE), pl(.2, -.14, .12, WHITE), hp.lathe([(0, 0), (.07, 0), (.085, .05), (.06, .16), (.035, .2), (.04, .21), (0, .22)], at=(cx + .02, y1, cz + .02), mat='M_t_blue', verts=12), hp.tube([(cx + .09, y1 + .05, cz + .02), (cx + .15, y1 + .1, cz + .02), (cx + .08, y1 + .17, cz + .02)], .009, 'M_t_blue', 5), [hp.lathe([(0, 0), (.025, 0), (.038, .065), (.034, .065), (.022, .01), (0, .01)], at=(cx + x, y1, cz + z), mat=WHITE, verts=10) for x, z in ((-.04, .22), (.06, -.24))], hp.sphere(.075, at=(cx - .2, y1 + .04, cz + .12), scale=(.8, .5, 1.3), mat='M_t_bread', seg=10, rings=6), [hp.box((.012, .004, .17), at=(cx + x, y1 + .004, cz + z), mat='M_t_tin', bevel=0) for x, z in ((-.36, .1), (-.05, .1), (.05, -.16), (.36, -.12))])
        else: s.add(hp.lathe([(0, y1 - y0), (r, y1 - y0), (r, y1 - y0 - .03), (r - .02, y1 - y0 - .035), (.04, y1 - y0 - .05), (.035, .1), (.05, .06), (.3, .03), (.31, 0), (0, 0)], at=(cx, y0, cz), mat='M_t_red2', verts=20)); s.add([wbox(cx + q * .16 - .18, cx + q * .16 + .18, y1 + .0, y1 + .035, cz - .18, cz + .18, new=True) for q in (0,)], [hp.tube([(cx + a * .15, y1 + .03, cz + b * .15), (cx + a * .19, y1 + .44, cz + b * .19)], .012, IRON, 5) for a in (-1, 1) for b in (-1, 1)], hp.tube([(cx - .16, y1 + .03, cz - .16), (cx - .17, y1 - .34, cz - .2), (cx + .17, y1 - .34, cz - .2), (cx + .16, y1 + .03, cz - .16)], .012, IRON, 5, fillet=.05))   # a chair put up on it
    # Market street.
    h = House(s, SEC, 'house_l1', 5); f = h['r']; f.door(4.0, no=7, lamp=True); f.window(5.7, TD + 1.05); f.roller(7.0, 9.7, TD, TD + 2.6, sill=.7); f.door(10.7, no=8, lamp=True, mat='M_t_red2'); f.roller(11.8, 14.4, TD, TD + 2.6); f.sign('store', 9.2, TD + 3.08, .46, .03); f.sign('closed', 13.1, TD + 3.05, .3, .03); f.bill('bill_shift', 6.55, TD + 1.75, .64, -2); meter(f, 3.1, TD + 1.1); pots(f, 4.75, TD, 1, 3); h['b'].window(-9.4, TD + 1.05); h['b'].window(-11.6, TD + 1.05); h['b'].sign('water', -7.4, TD + 2.0, .4); h['b'].door(-13.4); [spout(f, z, LOW) for z in (3.4, 10.0)]; h.close(True, 1.1, .5, split=TD + 2.95, roofno=8)
    h = House(s, SEC, 'house_r1', 6); f = h['l']; f.door(3.2, no=10, lamp=True); f.window(4.9, TD + 1.05); f.window(6.6, TD + 1.05); f.roller(7.7, 10.4, TD, TD + 2.6, sill=.7, mat='M_t_red2'); f.door(11.4, no=11, lamp=True); f.window(13.0, TD + 1.05); f.sign('st_market', 13.1, TD + 3.0, .24); bench(f, 5.75, TD, 1.5); h['b'].window(7.0, TD + 1.05); h['b'].window(9.2, TD + 1.05); h['b'].door(11.2, lamp=True, no=12); h['b'].bill('bill_arrears', 8.1, TD + 1.75, .64, 2); h['b'].sign('regulations', 12.25, TD + 1.85, .62); h.close(True, 0, roofno=10)
    st = [('bread', 0), ('fruit', 1), ('cloth', 2), ('tins', 0)]; [stall(s, C_(f'stall_{i + 1}'), C_(f'stall_{i + 1}_top'), g, d, i + 2, 1) for i, (g, d) in enumerate(st)]
    bracket(s, SEC, 'a', 2, ('x', 5.0, -1), LOW); bracket(s, SEC, 'a', 3, ('x', 5.0, -1)); bracket(s, SEC, 'a', 4, ('x', 5.0, -1), TD + 7.4); bracket(s, SEC, 'a', 6, ('x', 5.0, -1), LOW)
    barricade(); cart(); f = Face(s, 'x', -5.0, 1, 8); wallwash(f, -8.4, -2.2, TD + 7.1, 4); f.horns(.4, TD + 5.6)
    h = House(s, SEC, 'house_r2', 8); f = h['l']; f.door(-20.4, no=15, lamp=True); f.window(-22.2, TD + 1.05); f.window(-24.0, TD + 1.05); f.door(-25.8, no=16, mat='M_t_red2'); h['b'].window(7.2, TD + 1.05); h['b'].window(9.6, TD + 1.05); h['b'].door(11.4, no=17, lamp=True); pots(f, -21.4, TD, 1, 5); h.close(True, 1.1, 1.0, roofno=15)
    h = House(s, SEC, 'house_l2', 9); f = h['r']; f.roller(-18.9, -16.6, TD, TD + 2.6, sill=.7); f.door(-20.1, no=18, lamp=True); f.window(-21.8, TD + 1.05); f.bill('bill_rules', -22.8, TD + 1.7, .64); h['b'].window(-11.6, TD + 1.05); h['f'].window(-11.8, TD + 1.05); h.close(True, 0, split=TD + 2.95, roofno=18)
    common(s, SEC); F = [(-6.4, -5.2, 2, 17), (3.9, 5, 2, 14), (-8.2, -6.4, 17, 26.6), (-5, -3.9, -13, 2), (3.9, 5, -13, 2), (5, 12.8, 14, 15.2), (3.9, 5, -27.6, -18.2), (-9, -7.9, -23.6, -16), (-2.2, 2.2, -27.6, -25.6), (3.0, 7.0, 21.0, 27.6)]; paving(s, X0, X1, -L / 2, Z1, footprints(SEC), F)
    s.damp += [(-7.2, 15.9, 1.0, .8), (4.0, 14.9, .9, .6)]; s.drift += [(3.7, -4.5, 1.8, .6), (3.7, -11.6, 1.6, .5), (-12, 15.8, 1.6, .5), (10, -16, 2, .5)]; dropzone(2.4, 4.95, -10.6, 1.6); ground('st_ropeway', .4, -5.2, .7); [grating(s, x, z, .6) for x, z in ((-.8, 17.4), (.4, -1.4), (-3.4, -14.6))]
def barricade():
    """The street, closed by order: company timber on trestles, iron sheets, and what stood nearby."""
    x0, x1, y0, y1, z0, z1 = E_('barricade'); q = random.Random(3); n = 26; w = (x1 - x0) / n; zm = (z0 + z1) / 2
    for i in range(n):
        a = x0 + w * i; t = y1 - q.uniform(0, .14); s.add(wbox(a + .006, a + w - .006, y0, t, z1 - .16, z1 - .1, new=q.random() < .35, bevel=.006)); s.add(wbox(a + .006, a + w - .006, y0, t, z0 + .1, z0 + .16, new=q.random() < .35))
    for z, d in ((z1 - .1, 1), (z0 + .1, -1)): s.add([wbox(x0, x1, y, y + .24, *sorted((z, z + d * .1)), bevel=.01) for y in (y0 + .5, y0 + 2.4, y1 - .7)]); s.add([hp.strut((x0 + (x1 - x0) * i / 4 + .1, y0 + .74, z + d * .05), (x0 + (x1 - x0) * (i + 1) / 4 - .1, y0 + 2.4, z + d * .05), .16, .08, 'M_t_red2', 0) for i in (0, 3)])
    s.add([wbox(x0 + (x1 - x0) * i / 4 - .1 * (i > 0), x0 + (x1 - x0) * i / 4 + .1 * (i < 4), y0, y1, z0 + .16, z1 - .16) for i in range(5)], wbox(x0, x1, y1 - .1, y1, z0 + .06, z1 - .06, new=True, bevel=.01)); f = Face(s, 'z', z1 - .1, 1); f.box(-4.4, -2.0, .1, .115, y0 + .7, y0 + 2.9, 'M_y_rust', .004); f.box(1.6, 3.5, .1, .115, y0 + .9, y0 + 2.6, 'M_y_galv', .004); g = Face(s, 'z', z1, 1); g.sign('curfew', 0, y0 + 1.75, 1.0, -.09); s.small(sign('st_closed', (0, y0 + 3.75, z1 - .1), (0, 0, 1), height=.72, offset=.006)); g.lamp(-1.1, y0 + 2.78, None, 1.2); g.lamp(1.1, y0 + 2.78, None, 1.2); g.sign('drop', 3.7, y0 + 3.35, .5, -.02)
def cart():
    """Handcart with somebody's household on it."""
    x0, x1, y0, y1, z0, z1 = E_('cart_1'); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; o = [wbox(x0 + .16, x1 - .16, y0 + .5, y0 + .56, z0 + (z1 - z0) * i / 6 + .004, z0 + (z1 - z0) * (i + 1) / 6 - .004, new=i % 2 == 0) for i in range(6)] + [wbox(x, x + .05, y0 + .4, y0 + .5, z0, z1) for x in (x0 + .2, x1 - .25)] + [wbox(x, x + .03, y0 + .56, y0 + .86, z0 + .02, z1 - .02) for x in (x0 + .16, x1 - .19)]; rr2 = random.Random(5)
    for q in (-1, 1): x = cx + q * .58; o += [hp.torus(.4, .03, at=(x, y0 + .43, cz), axis='x', mat=WOOD, seg=22, sides=6), hp.cyl(.07, .1, at=(x, y0 + .43, cz), axis='x', mat=IRON, verts=10, bevel=0), *[hp.strut((x, y0 + .43, cz), (x, y0 + .43 + math.cos(t) * .39, cz + math.sin(t) * .39), .03, .04, 'M_t_red2', 0) for t in (math.tau * i / 8 for i in range(8))]]
    o += [sack((cx - .2, y0 + .72, cz - .25), (.62, .3, .5), rr2), sack((cx + .15, y0 + .7, cz + .3), (.66, .28, .44), rr2, yaw=80), sack((cx + .1, y0 + .98, cz), (.6, .28, .5), rr2, yaw=30), wbox(cx - .4, cx + .0, y0 + .86, y0 + 1.28, cz + .1, cz + .5, new=True), hp.strut((cx, y0 + .44, z0), (cx, y0 + .05, z0 + .05), .05, .05, WOOD, 0)]; s.add(o); s.add(cloth(uv_(hp.box((.5, .12, .7), at=(cx + .28, y0 + 1.2, cz - .1), rot=(4, 14, 6), mat='M_t_canvas', bevel=.04, seg=2), lambda p: (p[0], p[2])), 1))

def lived(f, a, y, q):
    """Something somebody owns, beside a door."""
    k = q.choice(('pots', 'pots', 'broom', 'boots', 'bench', 'pail', 'bill', 'meter', 'chair'))
    if k == 'pots': pots(f, a - .2, y, q.choice((1, 2)), q.randrange(99))
    elif k == 'broom': s.add(hp.tube([f.P(a, .16, y + .28), f.P(a + .1, .03, y + 1.45)], .013, WOOD, 6), hp.lathe([(.06, 0), (.045, .16), (.02, .3), (0, .3)], at=f.P(a, .17, y), mat='M_t_twig', verts=9))
    elif k == 'boots': [s.add(hp.box((.1, .22, .1), at=f.P(a + e * .13, .1, y + .13), mat='M_y_soot', bevel=.02, seg=1), hp.box(*((.1, .07, .24), f.P(a + e * .13, .15, y + .036)) if f.axis == 'z' else ((.24, .07, .1), f.P(a + e * .13, .15, y + .036)), mat='M_y_soot', bevel=.02, seg=1)) for e in (-.5, .5)]
    elif k == 'bench': bench(f, a, y, 1.0)
    elif k == 'pail': s.add(hp.lathe([(0, 0), (.1, 0), (.14, .27), (.15, .275), (.135, .265), (.1, .05), (0, .05)], at=f.P(a, .19, y), mat='M_y_galv', verts=12), hp.tube([f.P(a - .14, .19, y + .27), f.P(a - .08, .22, y + .4), f.P(a + .08, .22, y + .4), f.P(a + .14, .19, y + .27)], .006, IRON, 4))
    elif k == 'bill': f.bill(q.choice(('bill_arrears', 'bill_rules', 'bill_shift', 'bill_concert')), a, y + 1.62, .6, q.uniform(-4, 4))
    elif k == 'meter': meter(f, a, y + 1.15)
    else: s.add([wbox(*(lambda p, r: (min(p[0], r[0]), max(p[0], r[0]), min(p[1], r[1]), max(p[1], r[1]), min(p[2], r[2]), max(p[2], r[2])))(f.P(a + u0, v0, y + h0), f.P(a + u1, v1, y + h1)), new=True) for u0, u1, v0, v1, h0, h1 in ((-.2, .2, .02, .34, .42, .46), (-.2, -.16, .02, .06, 0, .86), (.16, .2, .02, .06, 0, .86), (-.2, -.16, .3, .34, 0, .42), (.16, .2, .3, .34, 0, .42), (-.16, .16, .02, .05, .62, .78))])
def terrace(f, a0, a1, no, y=TD, up=None, step=2, unit=3.5, seed=1, own=True):
    """Workers' houses: a door, a window, the same again. Only what stands beside the door differs. up: sill height of an upper floor."""
    q = random.Random(seed); n = max(1, round((a1 - a0) / unit)); w = (a1 - a0) / n
    for i in range(n):
        a = a0 + w * i if f.right > 0 else a1 - w * (i + 1); d, v = (a + .85, a + w - .95) if f.right > 0 else (a + w - .85, a + .95)
        if f.free(d - .6, d + .6, y, y + 2.7): f.door(d, y, no=no, lamp=q.random() < .4, mat=RED); no += step
        elif f.free(d - .5, d + .5, y + 1, y + 2.6): f.window(d, y + 1.05, .9)
        if w > 2.6 and f.free(v - .6, v + .6, y + 1, y + 2.6): f.window(v, y + 1.05)
        if own and w > 2.6 and f.free(v - .7, v + .7, y, y + .9): lived(f, v + q.uniform(-.2, .2), y, q)
        if up:
            for c in (d, v):
                if f.free(c - .6, c + .6, up, up + 1.4): f.window(c, up, .95, 1.4)
    return no
def across(x0, x1, z, y, seed, pole=None):
    """Washing from wall to wall over a street. pole: the end that hangs from a mast on a parapet, (x, height it stands on)."""
    if pole: s.add(hp.tube([(pole[0], pole[1] - .3, z), (pole[0], y + .1, z)], .03, 'M_y_galv', 6))
    washing(s, (x0, y, z), (x1, y - .06, z), seed, .16)
def shelf(f, a0, a1, y, kind, q): f.beam(a0, a1, .0, .26, y, y + .035, new=True); p, r = f.P(a0 + .05, .03, 0), f.P(a1 - .05, .24, 0); wares(s, *sorted((p[0], r[0])), *sorted((p[2], r[2])), y + .035, kind, q); [f.box(a - .015, a + .015, 0, .2, y - .14, y, IRON) for a in (a0 + .15, a1 - .15)]
def counter(name, goods, q):
    x0, x1, y0, y1, z0, z1 = E_(name); k = round((x1 - x0) / .3); w = (x1 - x0) / k; s.add(rbox(x0 + .03, x1 - .03, y0, y1 - .05, z0 + .04, z1 - .04, 'M_y_soot', 0), wbox(x0 - .02, x1 + .02, y1 - .05, y1, z0 - .02, z1 + .02, new=True, bevel=.01), [wbox(x0 + w * i + .003, x0 + w * (i + 1) - .003, y0, y1 - .05, *sorted((z, z + e * .03)), new=q.random() < .3) for i in range(k) for z, e in ((z0, 1), (z1, -1))], [wbox(*sorted((x, x + e * .03)), y0, y1 - .05, z0 + .03, z1 - .03) for x, e in ((x0, 1), (x1, -1))]); wares(s, x0 + .1, x1 - .1, z0 + .1, z1 - .1, y1, goods, q)

def rows():
    M = hoods(s, SEC); k = lambda *a: M.get((a[0], round(a[1], 2)), ()); q = random.Random(12); rear(s, SEC, L / 2, X0, X1, 'halt', keep=[(-7.4, -4.2)])
    fronts(s, SEC, 'x', X0, 1, Z0, L / 2, seed=33, skip=k('x', X0), first=21, kinds='h'); fronts(s, SEC, 'x', X1, -1, Z0, L / 2, seed=37, skip=k('x', X1), first=28, kinds='h', keep=[(-27.2, -20)]); fronts(s, SEC, 'z', Z0, 1, X0, -2.2, seed=41, deep=0, crown=(7.9, 7.9), back=False, gear=False, keep=[(-4.6, -2)]); fronts(s, SEC, 'z', Z0, 1, 2.2, X1, seed=43, deep=0, crown=(7.9, 7.9), back=False, gear=False, keep=[(2, 4.4)]); town_gate(s, SEC, 'gate', 'works')
    # The row down the middle: a, b1, b2, c.
    h = House(s, SEC, 'row_a', 11); [h['l'].window(a, TD + 1.05) for a in (15.0, 19.3, 21.3)]; h['l'].window(24.9, TD + 1.05); [h['r'].window(a, TD + 1.05) for a in (15.0, 18.3, 19.9)]; h['r'].window(24.4, TD + 1.05); h['b'].window(-2.6, TD + 1.05); h['b'].door(.4, no=1, lamp=True); h['f'].window(-2.8, TD + 1.05); h['f'].window(2.8, TD + 1.05); h['f'].sign('st_first', -1.0, TD + 2.95, .24)
    for f, a in ((h['l'], 23.1), (h['r'], 16.7)): f.lamp(a, TD + 2.78); f.sign('no_1' if f is h['l'] else 'no_2', a + .98 * f.right, TD + 1.9, .2)
    for f, a in ((h['l'], 17.1), (h['r'], 22.1)): f.lamp(a, TD + 3.0)
    lived(h['l'], 20.3, TD, q); lived(h['r'], 19.1, TD, q); bench(h['l'], 15.0, TD, 1.2); h['b'].sign('rows', -2.6, TD + 3.05, .36); h.close(True, 1.1, 1.0, split=TD + 2.95, roofno=1); inner(h, 'tins', q); counter('counter_a', 'bread', q)
    h = House(s, SEC, 'row_b1', 12); terrace(h['l'], 5.4, 11, 3, seed=1, unit=2.8); terrace(h['r'], 5.4, 11, 4, seed=2, unit=2.8); h['b'].window(-2.4, TD + 1.05); h['b'].window(2.4, TD + 1.05); h.close(True, 1.1, 1.0, split=TD + 2.95, roofno=3)
    h = House(s, SEC, 'row_b2', 13); terrace(h['l'], -6, 5.4, 5, up=TD + 4.55, seed=3); terrace(h['r'], -6, 5.4, 6, up=TD + 4.55, seed=4); h['b'].window(-2.4, TD + 4.6, .95, 1.4); h['f'].window(-2.8, TD + 1.05); h['f'].window(2.8, TD + 1.05); h['f'].window(-2.8, TD + 4.55, .95, 1.4); h['f'].window(2.8, TD + 4.55, .95, 1.4); h['f'].horns(0, TD + 5.4); h['f'].door(0, no=11, lamp=True); h['l'].course(-6, 5.4, TD + 3.7); h['r'].course(-6, 5.4, TD + 3.7); h.close(True, 1.1, 1.0, split=TD + 3.7, roofno=5)
    h = House(s, SEC, 'row_c', 14); [h['l'].window(a, TD + 1.05) for a in (-19.6, -15.9, -14.4)]; h['l'].window(-9.9, TD + 1.05); [h['r'].window(a, TD + 1.05) for a in (-19.5, -15.2, -13.6)]; h['r'].window(-9.8, TD + 1.05); h['b'].window(-2.6, TD + 1.05); h['b'].door(0, no=13, lamp=True); h['b'].window(2.6, TD + 1.05); h['f'].window(.6, TD + 1.05); h['f'].window(2.8, TD + 1.05); h['f'].sign('st_pump', 1.7, TD + 3.0, .26)
    for f, a, n in ((h['l'], -17.7, 14), (h['r'], -11.7, 15)): f.lamp(a, TD + 2.78); f.sign(f'no_{n}', a + .98 * f.right, TD + 1.9, .2)
    for f, a in ((h['l'], -12.3), (h['r'], -17.3)): f.lamp(a, TD + 3.0)
    lived(h['l'], -15.1, TD, q); lived(h['r'], -14.4, TD, q); h.close(True, 1.1, 1.0, split=TD + 2.95, roofno=14); inner(h, 'tins', q); counter('counter_c', 'tins', q)
    x0, x1, y0, y1, z0, z1 = E_('plank'); s.add([wbox(x0 + .2 * i + .004, x0 + .2 * (i + 1) - .004, y1 - .045, y1, z0 - .0, z1, new=i % 3 == 1, bevel=.004) for i in range(8)], [wbox(x0 + .02, x1 - .02, y0, y1 - .045, z - .05, z + .05) for z in (z0 + .3, (z0 + z1) / 2, z1 - .3)])
    x0, x1, y0, y1, z0, z1 = E_('tank_b'); watertank(s, (x0 + x1) / 2, (z0 + z1) / 2, y0, .88, 1.18, .28); s.add(rbox(x0, x1, y0 - .01, y0 + .1, z0, z1, WALLM, .02))
    # Either side.
    for n, no, side, sd in (('house_l0', 21, 'r', 5), ('house_l1', 23, 'r', 6), ('house_l3', 27, 'r', 7), ('house_r0', 28, 'l', 8), ('house_r1', 31, 'l', 9), ('house_r2', 34, 'l', 10), ('house_l4', 37, 'r', 11), ('house_r4', 39, 'l', 12)):
        h = House(s, SEC, n, sd + 20); f = h[side]; two = h.y1 > TD + 5; terrace(f, f.a0, f.a1, no, up=TD + 4.55 if two else None, seed=sd, step=1)
        for g in f.gaps: f.lamp((g[0] + g[1]) / 2, TD + 3.0)
        for e in ('f', 'b'):
            g = h[e]
            if g.gone: continue
            m = (g.a0 + g.a1) / 2
            if g.free(m - .7, m + .7, TD + 1, TD + 2.8): g.window(m, TD + 1.05)
            if two and g.free(m - .7, m + .7, TD + 4.5, TD + 6.2): g.window(m, TD + 4.6, .95, 1.4)
        if two: f.course(f.a0, f.a1, TD + 3.7)
        spout(f, f.a0 + 1.8, h.y1); h.close(True, 1.1, 1.0 if side == 'r' else .5, split=TD + (3.7 if two else 2.95), roofno=no); h.hollow and inner(h, 'mixed', q, bare=True)
    canopy(s, C_('awning_r1'), 3, 4, 'r', 'z')
    for i, (g, d, f) in enumerate((('cloth', 1, 1), ('pots', 2, 1), ('fruit', 0, -1))): stall(s, C_(f'stall_r{i + 1}'), C_(f'stall_r{i + 1}_top'), g, d, i + 7, f)
    for i in (2, 3): bracket(s, SEC, 'b', i, ('x', -4.5, -1), LOW)
    for i in (4, 5, 6): bracket(s, SEC, 'b', i, ('x', -4.5, -1), HIGH)
    bracket(s, SEC, 'b', 8, ('x', -4.5, -1), LOW)
    across(4.5, 11.12, 2.6, TD + 6.0, 21, (11.12, LOW + .4)); across(4.5, 11.12, -4.2, TD + 5.8, 22, (11.12, LOW + .4)); across(4.38, 11.0, 18.0, TD + 5.9, 23, (4.38, LOW + .4)); across(4.38, 11.0, 9.4, TD + 5.7, 24, (4.38, LOW + .4)); f = Face(s, 'x', X0, 1); wallwash(f, 15.4, 23.4, TD + 6.9, 25); wallwash(f, -19, -11, TD + 6.9, 26); wallwash(f, -4.2, 5.6, TD + 6.9, 27)
    pump(); common(s, SEC); F = [(-5.6, -4.5, -20.8, 26), (4.5, 5.6, -20.8, 26), (-11, -9.9, -20.4, 25), (9.9, 11, -18.8, 20), (-3, 3, -36, -21.6), (-9, 8.6, -27.2, -24.8), (-4.5, 4.5, 14, 26), (-4.5, 4.5, -20.8, -8.8), (-14.6, -11, -6, 11), (11, 14.6, -18.8, -8.8), (-2.2, 2.2, 32, 36)]; paving(s, X0, X1, Z0, L / 2, footprints(SEC), F)
    s.damp += [(0, -26, 2.0, .9), (1.3, -24.4, 1.0, .7), (7.5, 9.4, .8, .5)]; s.drift += [(-5.8, -11, 1.6, .5), (-5.8, 20, 1.5, .4), (0, 12.5, 1.6, .5), (-13, -7.4, 1.6, .6), (13, 22, 1.8, .5)]; [grating(s, x, z, .6) for x, z in ((-7.7, 9), (7.8, 3.4), (-7.6, -8.4), (7.7, -8), (-6.6, 27))]; ground('st_ropeway', -5.8, 28.2, .6); dropzone(-7.05, -4.55, 26.4, 29.4); dropzone(-7.05, -4.55, -24.2, -21.2)
def inner(h, goods, q, bare=False):
    """Inside a house one can walk through: shelves on the walls, a lamp, the rules."""
    cx, cz = (h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2; long_ = h.z1 - h.z0 > 8
    for z in ((cz - 3, cz + 3) if long_ else (cz,)): fixture((cx, h.y1 - .56, z))
    f, b = h['f'].inner, h['b'].inner; m = min(1.4, (h.x1 - h.x0) / 2 - .6)
    for g in (f, b): shelf(g, cx - m, cx + m, TD + 1.9, goods, q); g.bill(q.choice(('bill_rules', 'bill_shift', 'bill_arrears')), cx - m - .1 if bare else cx + m + .5, TD + 1.5, .55, 2)
    if not bare: b.sign('regulations', cx - m - .7, TD + 1.7, .7); b.box(cx - m, cx + m, 0, .28, TD, TD + .9, 'M_t_red2', .01); b.beam(cx - m - .04, cx + m + .04, 0, .3, TD + .9, TD + .94, new=True, bevel=.006)
def pump():
    """The one pump of the rows."""
    c = C_('pump'); x, y, z = c['c']; r, y0, y1 = c['r'], TD, TD + c['h']; s.add(lime(hp.lathe([(r - .02, 0), (r, .02), (r, .14), (r - .08, .18), (r - .1, .72), (r - .02, .76), (r, .8), (r, .92), (r - .16, .93), (r - .16, .7), (0, .7)], at=(x, y0, z), mat=WALLM, verts=28)), hp.lathe([(0, .7), (r - .16, .72)], at=(x, y0 + .06, z), mat='M_t_pane', verts=20), hp.lathe([(.13, .7), (.11, .9), (.09, 1.02), (.09, 1.22), (.12, 1.24), (.12, 1.28), (.03, 1.38), (0, 1.38)], at=(x, y0, z), mat='M_t_blue', verts=14), hp.tube([(x, y0 + 1.1, z), (x + .3, y0 + 1.1, z), (x + .36, y0 + .98, z)], .04, 'M_t_blue', 8, fillet=.06), hp.tube([(x, y0 + 1.34, z), (x - .25, y0 + 1.42, z), (x - .62, y0 + 1.12, z)], .02, IRON, 6), hp.cyl(.03, .12, at=(x - .62, y0 + 1.1, z), axis='z', mat='M_y_brass', verts=8, bevel=0)); s.small(sign('water', (x, y0 + .45, z + r - .07), (0, 0, 1), height=.34, offset=.012))

def works():
    M = hoods(s, SEC); k = lambda *a: M.get((a[0], round(a[1], 2)), ()); S0 = -10.0; Bk = 'M_t_brick'; q = random.Random(17); G = [(-9.4, -7.2, 3.75, 6.6), (-2.8, 2.8, TD, 3.8), (9.0, 11.8, 2.6, 6.6)]; R_ = 9.4
    rear(s, SEC, L / 2, -14.6, 14.6, 'rows', keep=[(-9.4, -7.2)]); [fronts(s, SEC, 'z', Z1, -1, a, b, seed=sd, deep=0, crown=(7.9, 7.9), back=False, gear=False, ground=False) for a, b, sd in ((X0, -14.6, 58), (14.6, X1, 59))]; fronts(s, SEC, 'x', X0, 1, S0, L / 2, seed=53, skip=k('x', X0), first=41, kinds='h', keep=[(-1, 13), (17, 23)], crown=(7.4, 8.3)); fronts(s, SEC, 'x', X1, -1, S0, L / 2, seed=57, first=41, kinds='h', keep=[(1, 14)], crown=(7.4, 8.3)); f = Face(s, 'x', X0, 1); frames(f, -.6, 12.6); f = Face(s, 'x', X1, -1); frames(f, 1.4, 13.6)
    # The boiler house: brick, a sheet roof on trusses, rooflights.
    f = Face(s, 'z', S0, 1, 7); f.holes = [(*g, .4) for g in G]; [f.window(a, TD + 5.4, 1.3, 2.0, 'M_t_red2', .16) for a in (-14.6, -12, -4.8, 4.9, 14.2)]; [f.window(a, TD + 1.2, 1.2, 1.6, 'M_t_red2') for a in (-15, 15)]; f.close(X0, X1, TD, R_ + .5, mat=Bk); s.small(sign('st_brick', (.2, TD + 7.4, S0), (0, 0, 1), height=.93, offset=.008)); lime(f.box(X0, X1, -.44, .07, R_ + .5, R_ + .62, WALLM, .02, grid=3)); [f.box(a - .22, a + .22, 0, .1, TD, R_ + .3, Bk, .012, grid=2) for a in (-10.4, -6.2, 6.6, 12.8)]
    for a0, a1, y1 in ((-2.8, 2.8, 3.8), (9.0, 11.8, 6.6), (-9.4, -7.2, 6.6)): f.box(a0 - .25, a1 + .25, -.02, .09, y1, y1 + .3, 'M_t_slate', .012)
    for e in (-1, 1): f.box(*sorted((e * 2.8, e * 3.05)), -.02, .09, TD, 3.8, 'M_t_slate', .012); f.lamp(e * 3.5, TD + 3.3, None, 1.2)
    f.sign('works', 0, TD + 4.3, .7); f.sign('steam', 4.4, TD + 2.0, .55); f.sign('brine', -4.4, TD + 2.0, .55); f.bill('bill_shift', 5.6, TD + 1.7, .66, 2); f.bill('bill_rules', -5.5, TD + 1.7, .66, -2); f.horns(-3.7, TD + 6.3)
    g = Face(s, 'z', S0 - .4, -1); g.holes = [(*v, 0) for v in G]; g.close(X0, X1, TD, R_, mat=Bk); bl = Face(s, 'x', X0, 1); bl.cov = [(-29.6, -25, TD, 4.0)]; bl.close(Z0, S0 - .4, TD, R_, mat=Bk); br = Face(s, 'x', X1, -1); br.close(Z0, S0 - .4, TD, R_, mat=Bk); fr = Face(s, 'z', Z0, 1); fr.cov = [(-16.6, -11, TD, 4.0)]; fr.close(X0, -2.2, TD, R_, mat=Bk); fr.close(2.2, X1, TD, R_, mat=Bk); town_gate(s, SEC, 'works_door', 'square', 9.0, 'M_t_brick')
    for F, a, b in ((bl, Z0, S0 - .4), (br, Z0, S0 - .4)): [F.box(a + (b - a) * i / 4 - .2, a + (b - a) * i / 4 + .2, 0, .12, 4.02 if F is bl and i < 1 else TD, R_ - .9, Bk, .012, grid=2) for i in range(5)]
    shed(R_)
    for i in range(1, 5): boiler(i)
    tippler(); x0, x1, y0, y1, z0, z1 = E_('hopper'); s.add([sheet([([(x0, y1, z0), (x0, y1, z1), (x0 + .5, y0 + .3, z1 - .3), (x0 + .5, y0 + .3, z0 + .3)], (-1, 0, 0), .1), ([(x1, y1, z0), (x1, y1, z1), (x1 - .5, y0 + .3, z1 - .3), (x1 - .5, y0 + .3, z0 + .3)], (1, 0, 0), .1), ([(x0, y1, z0), (x1, y1, z0), (x1 - .5, y0 + .3, z0 + .3), (x0 + .5, y0 + .3, z0 + .3)], (0, 0, -1), .1), ([(x0, y1, z1), (x1, y1, z1), (x1 - .5, y0 + .3, z1 - .3), (x0 + .5, y0 + .3, z1 - .3)], (0, 0, 1), .1)], 'M_t_slate', 'hopper')], [rbox(*sorted((x, x + e * .1)), y0, y1, *sorted((z, z + g * .1)), IRON, .008) for x, e in ((x0, 1), (x1, -1)) for z, g in ((z0, 1), (z1, -1))], [rbox(x0, x1, y1 - .08, y1, *sorted((z, z + g * .08)), 'M_t_red2', .01) for z, g in ((z0, 1), (z1, -1))], [rbox(*sorted((x, x + e * .08)), y1 - .08, y1, z0 + .08, z1 - .08, 'M_t_red2', .01) for x, e in ((x0, 1), (x1, -1))], salt_heap((x0 + x1) / 2, y1 - .1, (z0 + z1) / 2, 1.0, .55, .14, 14, .1, 'M_salt'), rbox(x0 + .5, x1 - .5, y0, y0 + .32, z0 + .3, z1 - .3, IRON, .02))
    # Walkways over the pans and round the boilers, with the pipes they were built to reach.
    for n in ('bridge_l', 'bridge_x', 'bridge_end', 'bridge_r', 'mezz_l', 'mezz_x', 'mezz_r'): x0, x1, y0, y1, z0, z1 = E_(n); s.add(catwalk(x0, x1, z0, z1, y1, y1 - y0, 'M_t_slate'))
    for c in cols(SEC, 'pillar'): a0, a1, b0, b1, c0, c1 = ext(c); s.add(rbox(a0, a1, b0, b1, c0, c1, 'M_t_slate', .012), rbox(a0 - .05, a1 + .05, b0, b0 + .1, c0 - .05, c1 + .05, IRON, .008), hp.flat([hp.strut(((a0 + a1) / 2, b1 - .6, (c0 + c1) / 2), ((a0 + a1) / 2 + e * .55, b1 - .05, (c0 + c1) / 2), .06, .06, 'M_t_slate', 0) for e in (-1, 1)]))
    for c in cols(SEC, 'stairs'): b, m = stairs(c['c'][0], c['s'][0], c['run'], (False, False), 'M_t_slate', WHITE); s.add(b); s.small(m)
    y = 3.42; P_ = lambda pts, r, m='M_y_galv', **o: pipe(s, pts, r, m, **o); P_([(-8.7, y, 22), (-8.7, y, -9.6), (-8.7, y, -13), (-5, y + .1, -13), (-5, y + .1, -14.7)], .13, 'M_t_white', every=5.2); P_([(-7.85, y + .06, 21.6), (-7.85, y + .06, -12.4)], .07, every=6); P_([(-7.4, y, -2.5), (7.4, y, -2.5)], .1, 'M_t_white', every=4); P_([(-7.4, y + .04, -1.75), (7.4, y + .04, -1.75)], .06, 'M_t_red2', every=5); P_([(13.0, y, 6), (13.0, y, -12)], .12, 'M_t_white', every=5); P_([(12.1, y + .05, 6), (12.1, y + .05, -9.4)], .06, every=6)
    for x, z, dx in ((-8.7, 15.6, 1), (-8.7, 2.6, 1), (13.0, 1.6, -1), (13.0, -4, -1)): P_([(x, y - .1, z), (x + dx * .0, y - .6, z), (x + dx * 1.5, y - .6, z), (x + dx * 1.5, TD + .5, z)], .06, bend=1.2); valve(s, (x + dx * .85, y - .6, z), (1, 0, 0), .07, (0, -.3, 1), 'M_t_red', .2)
    [valve(s, p, a, r, u, 'M_t_red', .24) for p, a, r, u in (((-4.9, y, -2.5), (1, 0, 0), .1, (0, 0, -1)), ((4.9, y, -2.5), (1, 0, 0), .1, (0, 0, -1)))]
    for F, zs in ((br, (-13.5, -21)), (bl, (-13,))):
        for z in zs: F.s.add(junction_box(F.P(z, 0, TD + 1.7), F.N, .7, 1.0, .24, 'M_y_grey', 'lbl_voltage', 1.1)); [gauge(s, F.P(z + 1.1 + .3 * i, .03, TD + 1.8), F.N, .11) for i in range(3)]
    fr.sign('credit', -6.4, TD + 2.2, .6); fr.sign('salt', 6.4, TD + 2.2, .6); bench(fr, 8.4, TD, 1.8); clock(s, (6.4, TD + 5.2, Z0 + .1), (0, 0, 1), .55, (10, 43))
    for i, n in enumerate(('pan_1', 'pan_2', 'pan_3', 'pan_4')): pan(C_(n), i)
    for n, goods, no, t in (('store_r', 'tins', None, 1.0), ('coal', 'pots', None, .5)):
        h = House(s, SEC, n, 61); f = h['l' if n == 'store_r' else 'r']; a = (f.gaps[0][0] + f.gaps[0][1]) / 2; f.lamp(a, TD + 3.0); h['f' if n == 'store_r' else 'b'].window(14 if n == 'store_r' else -13.6, TD + 1.05); f.bill('bill_shift', f.a0 + (.8 if n == 'store_r' else 3.95), TD + 1.7, .6); h.close(n == 'store_r', 0, split=TD + 2.95, roofno=None if n == 'coal' else 7); inner(h, goods, q, True)
    s.add(salt_heap(-14.6, TD, -27.6, 1.5, 1.5, .9, 16, .2, 'M_t_coal'))
    b = Vector((10.4, 6.1 + .46, -10.2)); s.add(hp.strut((10.4, 6.62, -10.2), (10.4, 6.5, -10.2), .3, .3, 'M_t_slate', .01)); head(s, (10.4, 6.1, -10.2), *dirs(C['lines'][0], 4)); pylamp(s, Vector((10.4, 6.62, -9.85)), 'pylon_d_4')
    common(s, SEC); [floor_vent(s, m['p'][0], m['p'][2], m['name'], TD) for m in C['markers'] if m['type'] == 'vent']; s.damp += [(m['p'][0], m['p'][2], 1.3, .8) for m in C['markers'] if m['type'] == 'vent']
    pans_ = [E_(f'pan_{i}') for i in range(1, 5)]; s.drift += [(p[0] + (p[1] - p[0]) * a, p[4] + (p[5] - p[4]) * b, 1.3, .34) for p in pans_ for a, b in ((0, 0), (1, .3), (0, .7), (1, 1), (.5, 0), (.5, 1))]; s.damp += [(p[1] if p[0] < 0 else p[0], p[4] + (p[5] - p[4]) * b, 1.0, .9) for p in pans_ for b in (.2, .65)]
    paving(s, X0, X1, Z0, L / 2, footprints(SEC) + [(p[0], p[1], p[4], p[5]) for p in pans_], [(-4.4, 4.4, -29.6, 29.6), (-16.6, 16.6, -29.6, -10), (11.4, 16.6, 23.8, 29.6)], cell=.8)
    for x, z in ((-4.7, 17), (4.7, 14.5), (-4.7, 1), (4.7, -3)): s.emit('steam', (x, TD + .2, z), scale=.5, every=6)
def frames(f, a0, a1):
    """Graduation frames against the fronts: brine trickles down thorn faggots and leaves its salt there. No deeper than a shoulder."""
    n = max(2, round((a1 - a0) / 2.3)); w = (a1 - a0) / n; H = TD + 6.6; q = random.Random(int(a0 * 7))
    for i in range(n + 1): a = a0 + w * i; f.beam(a - .08, a + .08, .0, .3, TD, H + .25, bevel=.01)
    for y in (TD + .5, TD + 2.5, TD + 4.5, H): f.beam(a0, a1, .04, .28, y - .06, y + .06)
    for i in range(n):
        a, b = a0 + w * i + .08, a0 + w * (i + 1) - .08
        for y0, y1 in ((TD + .56, TD + 2.44), (TD + 2.56, TD + 4.44), (TD + 4.56, H - .06)):
            nx, ny = 11, 9; vs = [f.P(a + (b - a) * (j / nx), .13 + q.uniform(-.05, .06), y0 + (y1 - y0) * (k + (q.uniform(-.3, .3) if 0 < k < ny else 0)) / ny) for k in range(ny + 1) for j in range(nx + 1)]; I = lambda j, k: k * (nx + 1) + j; cr, rest = [], []; top = q.uniform(1, 5)
            for j in range(nx):   # salt climbs the faggots from below, column by column, and ends in a slant
                top = min(ny + 1, max(0, top + q.uniform(-2.2, 2.2))); g = q.random() < .5
                for k in range(ny):
                    t0, t1 = ((I(j, k), I(j + 1, k), I(j, k + 1)), (I(j + 1, k), I(j + 1, k + 1), I(j, k + 1))) if g else ((I(j, k), I(j + 1, k), I(j + 1, k + 1)), (I(j, k), I(j + 1, k + 1), I(j, k + 1))); (cr if k + .5 < top else rest).append(t0); (cr if k + 1 < top else rest).append(t1)
            s.add([mesh(vs, [v[::f.right] for v in F], m, sharp=10) for F, m in ((cr, 'M_t_drum'), (rest, 'M_t_twig')) if F])
    f.beam(a0 - .1, a1 + .1, .0, .3, H + .25, H + .32, new=True); f.box(a0, a1, .06, .24, H + .32, H + .42, 'M_y_galv', .01); f.beam(a0, a1, .02, .32, TD, TD + .16); f.sign('brine', a0 - .8, TD + 2, .5)
def pan(c, i):
    """Open pan: hot brine over its own crust, level with the paving. A rim of boards one steps over without noticing, a crust that creeps past it."""
    x0, x1, _, _, z0, z1 = ext(c); y = TD + .035; q = random.Random(i); X, Z = lines_(x0, x1, (x0 + .5, x1 - .5), 1.0), lines_(z0, z1, (z0 + .5, z1 - .5), 1.0); o = sheet([([(p, y, u), (r, y, u), (r, y, v), (p, y, v)], (0, 1, 0)) for p, r in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], 'M_t_brine', 'brine', sharp=180); s.add(attr(o, 't_g', lambda p: max(0, min(1, min(p[0] - x0, x1 - p[0], p[2] - z0, z1 - p[2])))))
    b = .16; s.add([wbox(*a, y - .03, y + .02, *c_) for a, c_ in (((x0 - .02, x0 + b), (z0, z1)), ((x1 - b, x1 + .02), (z0, z1)), ((x0 + b, x1 - b), (z0, z0 + b)), ((x0 + b, x1 - b), (z1 - b, z1)))])
    for _ in range(round((x1 - x0 + z1 - z0) / 2.2)):
        e = q.random(); x, z = (q.choice((x0, x1)), q.uniform(z0, z1)) if e < (z1 - z0) / (x1 - x0 + z1 - z0) else (q.uniform(x0, x1), q.choice((z0, z1))); kit.R.seed(q.randrange(999)); r = q.uniform(.3, .8); s.add(salt_heap(x, TD, z, r, r * q.uniform(.7, 1.2), q.uniform(.03, .1), 10, .3, 'M_salt'))
    n = max(1, round((x1 - x0) * (z1 - z0) / 60))
    for _ in range(n + 1): kit.R.seed(q.randrange(999)); r = q.uniform(.4, .9); s.add(salt_heap(q.uniform(x0 + 1, x1 - 1), y - .02, q.uniform(z0 + 1, z1 - 1), r, r * .8, q.uniform(.06, .16), 11, .35, 'M_salt')); 
    for _ in range(n): s.emit('steam', (q.uniform(x0 + 1, x1 - 1), y + .1, q.uniform(z0 + 1, z1 - 1)), scale=.7, every=5)
def boiler(i):
    """Vertical boiler: riveted shell, fire door, water glass, gauge, a safety valve on a pipe through the roof."""
    c = C_(f'boiler_{i}'); x, _, z = c['c']; r = c['r']; y0, y1 = TD, TD + c['h']; n = -1 if x > 0 else 1; V = 32; s.add(hp.lathe([(r, 0), (r, .24), (r - .08, .26)], at=(x, y0, z), mat='M_t_brick', verts=V), hp.lathe([(r - .08, .26), (r - .08, 1.8), (r - .05, 1.81), (r - .05, 1.93), (r - .08, 1.94), (r - .08, 3.3), (r - .05, 3.31), (r - .05, 3.43), (r - .08, 3.44), (r - .08, 4.66), (r - .04, 4.68), (r - .04, 4.8), (r - .1, 4.82), (r * .8, 5.12), (r * .42, 5.34), (.4, 5.4), (0, 5.4)], at=(x, y0, z), mat='M_y_dark', verts=V))
    s.add(hp.torus(r - .04, .035, at=(x, y0 + 1.87, z), mat='M_y_brass', seg=V, sides=5), hp.torus(r - .04, .035, at=(x, y0 + 3.37, z), mat='M_y_brass', seg=V, sides=5))
    F = Face(s, 'x', x + n * (r - .08), n); F.box(z - .55, z + .55, -.35, .1, y0 + .5, y0 + 1.55, IRON, .03); F.box(z - .4, z + .4, .1, .14, y0 + .62, y0 + 1.42, 'M_y_iron', .02); F.box(z - .3, z + .3, .12, .145, y0 + .72, y0 + .8, 'M_glow_hot'); [F.box(z - .36, z + .36, .14, .16, y0 + h, y0 + h + .06, 'M_y_iron') for h in (.9, 1.1, 1.28)]; F.box(z + .28, z + .36, .14, .22, y0 + .96, y0 + 1.12, 'M_y_brass', .01); F.box(z - .55, z + .55, -.2, .16, y0 + .24, y0 + .46, 'M_y_soot'); F.sign(f'boiler_{i}', z, y0 + 2.45, .36, .06)
    gauge(s, F.P(z, .1, y0 + 2.95), F.N, .26); s.add(hp.tube([F.P(z + .75, -.05, y0 + 1.5), F.P(z + .75, .08, y0 + 1.6), F.P(z + .75, .08, y0 + 3.0), F.P(z + .75, -.05, y0 + 3.1)], .03, 'M_y_brass', 7), hp.tube([F.P(z + .75, .09, y0 + 1.9), F.P(z + .75, .09, y0 + 2.7)], .04, 'M_t_pane', 7)); s.light(F.P(z, .4, y0 + .8), 'orange', size=1.5, intensity=.5)
    for dx, R in ((0, .3),): s.add(hp.lathe([(R, 0), (R, .1), (R * .8, .14), (R * .8, 3.6), (R * .8 + .08, 3.62)], at=(x + dx, y1 - .05, z), mat='M_y_galv', verts=14), hp.lathe([(R * .8 + .15, 0), (R * .8 + .15, .12), (R * .82, .3), (R * .82, .95), (R * .95, .96), (R * .95, 1.05), (R * .6, 1.05), (R * .6, .9)], at=(x + dx, 9.8, z), mat='M_y_iron', verts=14))
    pipe(s, [(x + n * .9, y1 - .3, z), (x + n * .9, 7.4, z), (x + n * .9, 7.4, -21.6)], .11, 'M_t_white', every=4); valve(s, (x + n * .9, 6.5, z), (0, 1, 0), .11, (n, 0, 0), 'M_t_red', .3); s.emit('steam', (x + n * .9, 6.8, z), scale=.6, every=5); s.emit('steam', (x, 10.9, z), scale=1.6, every=3)
def shed(R_):
    """Sheet roof on trusses: under it the light comes from three strips of glass."""
    z0, z1 = -L / 2, -10.0; y = R_ + .02; n = 5
    for i in range(n + 1):
        z = min(max(z0 + .5 + (z1 - z0 - 1) * i / n, z0 + .5), z1 - .55); s.add(rbox(X0, X1, R_ - .12, R_, z - .07, z + .07, 'M_t_slate', .008, grid=2), rbox(X0, X1, R_ - 1.0, R_ - .9, z - .06, z + .06, 'M_t_slate', .008, grid=2)); m = 14; xs = [X0 + (X1 - X0) * j / m for j in range(m + 1)]; s.add([hp.strut((a, R_ - (.95 if j % 2 else .08), z), (b, R_ - (.08 if j % 2 else .95), z), .06, .06, 'M_t_slate', 0) for j, (a, b) in enumerate(zip(xs, xs[1:]))])
    s.add([rbox(x - .05, x + .05, R_ - .06, R_, z0 + .4, z1 - .4, 'M_t_slate', 0, grid=2.5) for x in (-15, -11.4, -7.4, -3, 3, 7.4, 11.4, 15)]); lights = [(-11.4, -7.4), (-2.0, 2.0), (7.4, 11.4)]; edge = sorted({X0, X1, *[v for l in lights for v in l]}); glass = []
    for a, b in zip(edge, edge[1:]):
        lit = (a, b) in lights; gap = [(z0 + .4, z0 + 3.4), (z1 - 3.6, z1 - .4)] if lit else [(z0 + .4, z1 - .4)]
        for c0, c1 in gap: pr = corr(c1 - c0, .5, .06); k = max(1, round((b - a) / 3)); s.add([corr_wall(pr, [a + (b - a) * j / k for j in range(k + 1)][::g], lambda t, d, v, c=(c0 + c1) / 2, h=h: (v, y + h - d, c - t), 'M_y_galv') for g, h in ((1, .06), (-1, .05))])
        if lit:
            c0, c1 = z0 + 3.4, z1 - 3.6; m = 6; s.add([rbox(a, b, y, y + .07, c - .03, c + .03, WHITE, 0) for c in (c0 + (c1 - c0) * j / m for j in range(m + 1))], [rbox(v - .03, v + .03, y, y + .07, c0, c1, WHITE, 0) for v in (a, (a + b) / 2, b)])
            for j in range(m): u, v = c0 + (c1 - c0) * j / m, c0 + (c1 - c0) * (j + 1) / m; glass += [[(p, y + .05, u), (p, y + .05, v), (r, y + .05, v), (r, y + .05, u)] for p, r in ((a, (a + b) / 2), ((a + b) / 2, b)) if rr.random() > .12]
    vs = [p for g in glass for p in g]; s.add(mesh(vs, [tuple(range(4 * i, 4 * i + 4)) for i in range(len(glass))], 'M_y_pane')); [hanging_lamp(s, (x, R_ - 1.0, z), 1.6, size=2.2, r=.26) for x in (-1.2, 8.2) for z in (-14.5, -20, -26)]
def tippler():
    """Where line d ends: a sheet-iron housing that swallows a bucket whole, a rubber curtain, and the chute to the hopper."""
    x0, x1, y0, y1, z0, z1 = 9.15, 11.62, 2.72, 7.3, -19.3, -15.75; q = [([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0)), ([(x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)], (1, 0, 0)), ([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1)), ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0)), ([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0))]; s.add(sheet(q, 'M_t_red2', 'housing'), sheet([([tuple(Vector(p) * .985 + Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) * .015) for p in a], tuple(-v for v in n)) for a, n in q], 'M_y_soot', 'inside'))
    s.add([rbox(*sorted((x, x + e * .09)), y0 - .02, y1 + .03, z - .05, z + .05, 'M_t_slate', .01) for x, e in ((x0 - .03, 1), (x1 + .03, -1)) for z in (z0, (z0 + z1) / 2, z1)], [rbox(x0 - .03, x1 + .03, y, y + .1, z1 - .05, z1 + .05, 'M_t_slate', .01) for y in (y0 - .02, y1 - .07)], rbox(x0 + .05, x1 - .05, y1 - .75, y1 - .05, z1 - .03, z1 + .03, 'M_t_red2', .01)); n = 6; w = (x1 - x0 - .2) / n
    for i in range(n):   # strips hang either side of the way in
        if i in (0, n - 1): s.add(hp.box((w + .04, y1 - y0 - .8, .015), at=(x0 + .1 + w * (i + .5), (y0 + y1) / 2 - .35, z1 - .02 - .03 * (i % 2)), mat='M_y_rubber', bevel=0))
    s.add(sheet([([(x0 + .3, y0, z0 + .1), (x1 - .3, y0, z0 + .1), (x1 - .5, 2.0, -20.1), (x0 + .5, 2.0, -20.1)], (0, 0, -1)), ([(x0 + .3, y0, z0 + 1.0), (x1 - .3, y0, z0 + 1.0), (x1 - .5, 2.0, -19.3), (x0 + .5, 2.0, -19.3)], (0, 0, 1)), ([(x0 + .3, y0, z0 + .1), (x0 + .3, y0, z0 + 1.0), (x0 + .5, 2.0, -19.3), (x0 + .5, 2.0, -20.1)], (-1, 0, 0)), ([(x1 - .3, y0, z0 + .1), (x1 - .3, y0, z0 + 1.0), (x1 - .5, 2.0, -19.3), (x1 - .5, 2.0, -20.1)], (1, 0, 0))], 'M_t_slate', 'chute')); s.add([hp.strut((x, y1, z), (x, 9.3, z), .09, .09, 'M_t_slate', 0) for x in (x0, x1) for z in (z0, z1)]); F = Face(s, 'x', x0 - .01, -1); F.sign('noride', (z0 + z1) / 2, 5.4, .42); head(s, (10.4, 6.1, -17), *dirs(C['lines'][0], 5)); pylamp(s, Vector((10.4, y1 + .35, z1 + .15)), 'pylon_d_5')

def square():
    M = hoods(s, SEC); k = lambda *a: M.get((a[0], round(a[1], 2)), ()); q = random.Random(23); H1 = 1.3
    rear(s, SEC, L / 2, -16.6, 16.6, 'works', seed=61); [fronts(s, SEC, 'z', Z1, -1, a, b, seed=sd, deep=0, crown=(7.9, 7.9), back=False, gear=False) for a, b, sd in ((X0, -16.6, 62), (16.6, X1, 63))]
    fronts(s, SEC, 'x', X0, 1, Z0, Z1, seed=66, skip=k('x', X0), kinds='sh', first=1, widths=(5.5, 8.5)); fronts(s, SEC, 'x', X1, -1, Z0, Z1, seed=71, skip=k('x', X1), kinds='sh', first=12, widths=(5.5, 8.5)); fronts(s, SEC, 'z', Z0, 1, X0, -11, seed=75, first=23); fronts(s, SEC, 'z', Z0, 1, 11, X1, seed=77, first=25)
    hall(H1)
    for n, side in (('arcade_l', 1), ('arcade_r', -1)): arcade(C_(n), side)
    for c in cols(SEC, 'stairs'): flight(s, c)
    canopy(s, C_('arcade_awning_l'), 0, 5, 'l', 'z'); canopy(s, C_('arcade_awning_r'), 1, 6, 'r', 'z'); bandstand()
    for line, i, side in (('e', 4, 1), ('f', 4, -1)): gantry_(line, i, side)
    common(s, SEC); vs = [m for m in C['markers'] if m['type'] == 'vent']; [floor_vent(s, m['p'][0], m['p'][2], m['name'], TD, 1.1) for m in vs]; s.damp += [(m['p'][0], m['p'][2], 1.1, .6) for m in vs]
    F = [(-3, 3, -30.4, 38), (-13.2, 13.2, -1.6, 1.6), (-15.2, -13.6, -31, 38), (13.6, 15.2, -31, 38), (-21.6, -15.2, -31, 31), (15.2, 21.6, -31, 31), (-13.2, 13.2, 21.4, 23), (-13.2, 13.2, -23, -21.4), (-6, 6, -5, 5)]; paving(s, X0, X1, Z0, L / 2, footprints(SEC), F, cell=1.0)
    s.drift += [(q.uniform(-14, 14), q.uniform(-28, 34), q.uniform(1, 2.4), .45) for _ in range(12)]; ground('st_queue', -5.6, -27.6, .7); ground('st_queue', 5.6, -27.6, .7); [ground('st_ropeway', x, z, .7) for x, z in ((-10.2, 24.6), (10.2, -24.6))]
def arcade(c, side):
    """Colonnade: block pillars, flat arches between them, beams, shops behind (they belong to the fronts), a limewashed deck on top."""
    x0, x1, y0, y1, z0, z1 = ext(c); e = x1 if side > 0 else x0; f = Face(s, 'x', e, side, 9); [roof(s, x0, x1, z0 + (z1 - z0) * i / 3, z0 + (z1 - z0) * (i + 1) / 3, y1, (40, 41, 42, 50, 51, 52)[i + (0 if side > 0 else 3)], seed=5 + side * 3 + i, cell=1.8) for i in range(3)]; ps = sorted(ext(p) for p in cols(SEC, 'pillar') if 'arcade' in p['name'] and (p['c'][0] < 0) == (side > 0)); ps.sort(key=lambda p: p[4]); f.close(z0, z1, y0, y1 - .1, False, 0); lime(f.box(z0, z1, -.3, .05, y1 - .12, y1, WALLM, .02, grid=3))
    X, Z = lines_(x0, x1, (), 2.2), lines_(z0, z1, (), 2.2); s.add(sheet([([(p, y0, u), (r, y0, u), (r, y0, v), (p, y0, v)], (0, -1, 0)) for p, r in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], WALLM, 'ceiling', plain=True)); [Face(s, 'z', z, g).close(x0, x1, y0, y1, False, 0) for z, g in ((z0, -1), (z1, 1))]
    for p in ps:
        a0, a1, b0, b1, c0, c1 = p; o = [Face(s, ax, fc, n) for ax, fc, n in (('x', a0, -1), ('x', a1, 1), ('z', c0, -1), ('z', c1, 1))]; [g.close(*((c0, c1) if g.axis == 'x' else (a0, a1)), b0, b1, True, .9, .5, cell=1.6) for g in o]; s.add(lime(rbox(a0 - .05, a1 + .05, 2.62, 2.78, c0 - .05, c1 + .05, WALLM, .015)), wbox(x0, x1, y0 - .24, y0, (c0 + c1) / 2 - .13, (c0 + c1) / 2 + .13, bevel=.012))
    for p, r in zip(ps, ps[1:]):   # the arch: a thin web between two pillars, springing above everybody's head
        a, b = p[5], r[4]; n = 10; xm = (p[0] + p[1]) / 2; t = .17; arc_ = [(a + (b - a) * i / n, 2.78 + .72 * math.sin(math.pi * i / n) ** .7) for i in range(n + 1)]; qd = []
        for (za, ya), (zb, yb) in zip(arc_, arc_[1:]): qd += [([(xm + g * t, ya, za), (xm + g * t, yb, zb), (xm + g * t, y0, zb), (xm + g * t, y0, za)], (g, 0, 0)) for g in (-1, 1)] + [([(xm - t, ya, za), (xm + t, ya, za), (xm + t, yb, zb), (xm - t, yb, zb)], (0, -1, 0))]
        s.add(sheet(qd, WALLM, 'arch', plain=True)); fixture(((x0 + x1) / 2, y0, (a + b) / 2)) if ps.index(p) % 2 == 0 else None
    b = Face(s, 'x', x0 if side > 0 else x1, side); names = (('store', .5), ('credit', .5), ('closed', .36), ('salt', .5)) if side > 0 else (('canteen', .46), ('paid', .46), ('closed', .36), ('curfew', .6)); [b.sign(n, z0 + (z1 - z0) * (i + .5) / 4, TD + 2.98 if h < .55 else TD + 2.0, h, .03) for i, (n, h) in enumerate(names) if n != 'curfew']
def bandstand():
    """Six posts, a sheet roof as flat as its collider, a boarded deck with a balustrade of nothing."""
    c, t = C_('bandstand'), C_('bandstand_roof'); r, y1 = c['r'], c['c'][1] + c['h'] / 2; n = 18; ring = lambda R, y, k=n: [(R * math.cos(math.tau * i / k), y, R * math.sin(math.tau * i / k)) for i in range(k)]; s.add(hp.lathe([(r - .02, 0), (r - .02, .1), (r - .1, .12), (r - .1, .74), (r, .76), (r, .9), (r - .25, .9)], at=(0, TD, 0), mat='M_t_red2', verts=36)); m = 17; w = 2 * (r - .2) / m
    for i in range(m): x = -(r - .2) + w * (i + .5); h = math.sqrt(max(.01, (r - .2) ** 2 - (abs(x) + w / 2) ** 2)) if abs(x) + w / 2 < r - .2 else .5; s.add(wood((2 * h, .03, w - .008), (0, y1 - .015, x), new=i % 4 == 0))
    for i in range(24): a = math.tau * (i + .5) / 24; s.add(hp.box((.7, .5, .02), at=((r - .07) * math.sin(a), TD + .43, (r - .07) * math.cos(a)), rot=(0, math.degrees(a), 0), mat=WHITE, bevel=.01, seg=1))
    for p in cols(SEC, 'pillar'):
        if 'bandstand' not in p['name']: continue
        x, _, z = p['c']; s.add(hp.lathe([(.08, 0), (.08, .12), (.05, .16), (.045, 2.3), (.08, 2.36), (.08, 2.44), (.05, 2.48), (.05, 2.7)], at=(x, y1, z), mat=WHITE, verts=10)); u = Vector((x, 0, z)).normalized(); v = Vector((-u.z, 0, u.x)); [s.add(hp.tube([tuple(Vector((x, y1 + 2.0, z))), tuple(Vector((x, y1 + 2.45, z)) + v * g * .3), tuple(Vector((x, y1 + 2.66, z)) + v * g * .75)], .014, IRON, 5)) for g in (-1, 1)]
    R, ya, yb = t['r'], t['c'][1] - .1, t['c'][1] + .1; s.add(hp.lathe([(0, yb + .012), (R * .5, yb + .006), (R - .06, yb - .01), (R, yb - .05), (R, ya - .02), (R - .05, ya - .02), (R - .06, ya + .04), (0, ya + .02)], at=(0, 0, 0), mat='M_y_galv', verts=36)); s.add([hp.strut((0, yb + .012, 0), ((R - .05) * math.cos(a), yb + .0, (R - .05) * math.sin(a)), .05, .03, 'M_y_galv', 0) for a in (math.tau * i / 12 for i in range(12))]); vs, fs = [], []; K = 36
    for i in range(K + 1): a = math.tau * i / K; vs += [((R + .01) * math.cos(a), ya, (R + .01) * math.sin(a)), ((R + .01) * math.cos(a), ya - (.2 if i % 2 else .1), (R + .01) * math.sin(a))]
    fs = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(K)]; s.add(mesh(vs + [(x * .995, y, z * .995) for x, y, z in vs], fs + [tuple(j + len(vs) for j in f[::-1]) for f in fs], WHITE, sharp=180)); fixture((0, ya, 0), .3)
def gantry_(line, i, side):
    """The support in the middle of nowhere: a lattice arm reaching 7.7 m out of the fronts, over the arcade."""
    p = Vector(next(l for l in C['lines'] if l['id'] == line)['pts'][i]); xw = side * 21.6; Y = p.y + .46; T = Y + .62; n = 7; X = [xw + (p.x - xw) * j / n for j in range(n + 1)]; m = 'M_t_slate'
    for z in (p.z - .22, p.z + .22): s.add(hp.strut((xw, Y, z), (p.x - side * .25, Y, z), .09, .1, m, .008), hp.strut((xw, T, z), (X[-2], T, z), .08, .08, m, .008), hp.strut((X[-2], T, z), (p.x - side * .2, Y + .06, z), .08, .08, m, 0), [hp.strut((a, Y if j % 2 else T, z), (b, T if j % 2 else Y, z), .045, .045, m, 0) for j, (a, b) in enumerate(zip(X[:-1], X[1:-1]))])
    s.add([rbox(*sorted((x - .03, x + .03)), Y - .03, Y + .03, p.z - .22, p.z + .22, m, 0) for x in X], [rbox(x - .03, x + .03, T - .03, T + .03, p.z - .22, p.z + .22, m, 0) for x in X[:-1]], rbox(*sorted((xw, xw - side * .07)), Y - .3, T + .25, p.z - .5, p.z + .5, IRON, .01)); head(s, p, *dirs(next(l for l in C['lines'] if l['id'] == line), i)); pylamp(s, Vector((p.x - side * .35, Y, p.z)), f'pylon_{line}_{i}')
def hall(H1):
    """The pay hall: the one building in town that was meant to be looked at."""
    x0, x1, _, _, _, zf = E_('pay_hall'); T = 10.6; f = Face(s, 'z', zf, 1, 3); P = f.P
    for n in range(1, 4):
        a0, a1, b0, b1, c0, c1 = E_(f'hall_step_{n}'); lo = b0 if n > 1 else TD; F = Face(s, 'z', c1, 1); F.close(a0, a1, lo, b1 - .08, True, 0, cell=2.2); [Face(s, 'x', x, g).close(-37.6, c1, lo, b1 - .08, True, 0) for x, g in ((a0, -1), (a1, 1))]; z_ = E_(f'hall_step_{n + 1}')[5] if n < 3 else zf; m = 11; w = (a1 - a0) / m; s.add([lime(rbox(a0 + w * i + .004, a0 + w * (i + 1) - .004, b1 - .08, b1, z_ - .05 if n < 3 else c1 - .5, c1 + .03, WALLM, .018)) for i in range(m)])
        X = E_(f'hall_step_{n + 1}')[:2] if n < 3 else None
        if X: s.add([lime(rbox(*sorted((a, b)), b1 - .08, b1, -37.6, z_, WALLM, .01, grid=2.4)) for a, b in ((a0 - .03, X[0]), (X[1], a1 + .03))])
    a0, a1, _, b1, c0, c1 = E_('hall_step_3'); X, Z = lines_(a0, a1, (), 1.3), lines_(zf - .1, c1 - .5, (), 1.3); s.add(sheet([([(p, b1, u), (r, b1, u), (r, b1, v), (p, b1, v)], (0, 1, 0)) for p, r in zip(X, X[1:]) for u, v in zip(Z, Z[1:])], 'M_t_paving', 'floor', plain=True, sharp=180))
    f.cov = [(-10.2, 10.2, TD, H1)]; f.holes.append((-1.35, 1.35, H1, H1 + 3.5, .5)); d = -.38
    for g in (-1, 1): f.box(*sorted((g * .02, g * 1.3)), d - .08, d, H1, H1 + 2.9, 'M_t_blue', .01); [f.box(*sorted((g * .16, g * 1.16)), d, d + .03, H1 + a, H1 + b, 'M_t_blue', .02) for a, b in ((.2, .95), (1.1, 1.85), (2.0, 2.75))]; f.box(*sorted((g * .1, g * .16)), d + .03, d + .09, H1 + .9, H1 + 1.5, 'M_y_brass', .012); f.box(*sorted((g * 1.35, g * 1.62)), -.02, .1, H1, H1 + 3.62, WHITE, .02)
    f.box(-1.35, 1.35, d - .08, d, H1 + 2.9, H1 + 3.5, 'M_t_pane'); f.box(-1.35, 1.35, d, d + .05, H1 + 2.86, H1 + 2.98, 'M_t_blue'); [f.box(a - .02, a + .02, d, d + .04, H1 + 2.98, H1 + 3.5, 'M_t_blue') for a in (-.68, 0, .68)]; f.box(-1.75, 1.75, -.02, .2, H1 + 3.62, H1 + 3.84, WHITE, .025); f.lamp(-2.15, H1 + 2.7, 'hall_l', 1.7); f.lamp(2.15, H1 + 2.7, 'hall_r', 1.7)
    for i, a in enumerate((-8.6, -6.2, -3.9, 3.9, 6.2, 8.6)):   # the pay windows, shut
        f.roller(a - .7, a + .7, H1 + 1.0, H1 + 2.5, 'M_t_blue', .08); f.box(a - .85, a + .85, 0, .26, H1 + .9, H1 + 1.0, 'M_y_brass', .012); f.sign(f'window_{i + 1}', a, H1 + 2.78, .3); f.box(a - .5, a + .5, .0, .05, H1 + .35, H1 + .8, WHITE, .012)
    for a in (-7.4, -5.05, 5.05, 7.4): f.window(a, H1 + 4.35, 1.1, 2.2, 'M_t_blue', .14)
    f.holes.append((-3.1, 3.1, 100, 101, 0)); f.close(x0, x1, TD, T, True, 0, split=H1 + 3.6)
    for a in (-10.6, -9.75 + .0, -2.75, 2.75, 9.75, 10.6): f.box(a - .28, a + .28, -.02, .14, TD + (0 if abs(a) > 10.2 else .9), T - .5, WALLM, .02, grid=2.2)['paint2'] = True; lime(f.box(a - .34, a + .34, -.02, .2, T - .8, T - .5, WALLM, .02)); lime(f.box(a - .34, a + .34, -.02, .2, TD + (0 if abs(a) > 10.2 else .9), TD + (.4 if abs(a) > 10.2 else 1.3), WALLM, .02))
    lime(f.box(x0 - .05, x1 + .05, -.02, .3, T - .5, T - .28, WALLM, .03, grid=2.6)); lime(f.box(x0, x1, -1.6, .22, T - .28, T + .05, WALLM, .02, grid=2.6)); lime(f.box(x0, x1, -.02, .12, H1 + 3.9, H1 + 4.05, WALLM, .02, grid=2.6))
    s.add(lime(hp.prism([(-3.4, T + .05), (3.4, T + .05), (3.4, T + .4), (0, T + 1.7), (-3.4, T + .4)], .5, at=(0, 0, zf - .1), mat=WALLM, bevel=.02, seg=1)), hp.lathe([(0, 1.9), (.03, 1.9), (.05, 1.0), (.12, .9), (.12, .7), (0, .7)], at=(0, T + 1.0, zf - .1), mat='M_y_brass', verts=8)); f.sign('hall', 0, H1 + 5.2, .92, .04); [Face(s, 'x', x, g).close(-37.6, zf, TD, T, True, 0, split=H1 + 3.6) for x, g in ((x0, -1), (x1, 1))]; s.small(sign('st_ledger', (0, H1 + 4.35, zf), (0, 0, 1), height=.42, offset=.008))
    m = mark(SEC, 'hall_clock')['p']; r = 1.0; c = (m[0], m[1], zf + .02); o = [hp.lathe([(r, 0), (r + .2, 0), (r + .2, .16), (r + .12, .22), (r, .2), (r, .1), (0, .1)], axis='z', mat='M_t_blue', verts=40), hp.cyl(r, .02, at=(0, 0, .1), axis='z', mat='M_t_white', verts=40, bevel=0)]
    for i in range(60): t = math.tau * i / 60; b = i % 5 == 0; o.append(hp.box((.06 if b else .014, .2 if b else .06, .008), at=(math.sin(t) * r * (.84 if b else .92), math.cos(t) * r * (.84 if b else .92), .116), rot=(0, 0, -math.degrees(t)), mat='M_y_soot', bevel=0))
    for t, l, w in ((math.tau * (10 + 43 / 60) / 12, .52, .09), (math.tau * 43 / 60, .8, .055)): o.append(hp.prism([(-w / 2, -.14), (w / 2, -.14), (w * .35, l * .8), (0, l), (-w * .35, l * .8)], .012, at=(0, 0, .13), rot=(0, 0, -math.degrees(t)), mat='M_y_soot', bevel=0))
    o.append(hp.cyl(.07, .05, at=(0, 0, .14), axis='z', mat='M_y_brass', verts=12, bevel=.01, seg=1)); s.add(hp.move(o, at=c))
    # The whistle: a console on the top step, the pipe up the front, the cord beside it.
    x0, x1, y0, y1, z0, z1 = E_('whistle_console'); s.add(hp.prism([(z0, y0), (z1, y0), (z1, y0 + .75), (z1 - .1, y0 + .84), (z0 + .28, y1 - .05), (z0, y1 - .05)], x1 - x0 - .04, plane='zy', at=(0, 0, 0), mat='M_t_blue', bevel=.02), rbox(x0, x1, y0, y0 + .12, z0, z1, IRON, .015), rbox(x0, x1, y1 - .06, y1, z0, z0 + .32, IRON, .015)); g = Face(s, 'z', z1, 1); g.sign('whistle', 0, y0 + .42, .3, .0); th = math.atan2(y1 - .05 - y0 - .84, (z1 - .1) - (z0 + .28)); N = Vector((0, math.cos(th), math.sin(th))); mid = Vector((0, (y1 + y0 + .79) / 2, (z1 + z0 + .18) / 2)); [gauge(s, tuple(mid + Vector((x, 0, 0)) + N * .02), tuple(N), R) for x, R in ((-.62, .16), (.62, .16), (0, .2))]; s.add([hp.cyl(.035, .05, at=tuple(mid + Vector((x, 0, 0)) + N * .02), rot=(math.degrees(math.pi / 2 - th) - 90 + 0, 0, 0), mat=m_, verts=10, bevel=.008, seg=1) for x, m_ in ((-.3, 'M_t_red2'), (.3, 'M_y_brass'))])
    cx, _, cz = C_('whistle_cord')['c']; yb, yt = E_('whistle_cord')[2:4]; px = 2.75; arm = [hp.strut((cx, yt + .35, zf), (cx, yt + .35, cz), .1, .12, IRON, .01), hp.tube([(px, H1 + .05, zf + .22), (px, T + .4, zf + .22)], .08, 'M_y_brass', 10), hp.lathe([(.08, 0), (.2, .06), (.2, .3), (.06, .34), (.06, .42), (.2, .44), (.22, .95), (.16, 1.08), (.03, 1.12), (0, 1.12)], at=(px, T + .4, zf + .22), mat='M_y_brass', verts=16), hp.tube([(cx, yt + .3, cz), (cx, yt + .05, cz)], .012, IRON, 5), hp.cyl(.09, .06, at=(cx, yt + .3, cz), axis='x', mat='M_y_bright', verts=12, bevel=.01, seg=1)]; s.add(arm); s.emit('steam', (px, T + 1.5, zf + .22), scale=.6, every=7); s.tag('whistle_top', (px, T + 1.4, zf + .22)); s.light((cx, yb + 1.0, cz + .2), 'amber', name='whistle', size=1.5)
    s.node('JOINT_cord', [hp.tube([(cx, yt + .3, cz), (cx, yb + 1.25, cz)], .014, 'M_t_sack', 6), hp.lathe([(0, 0), (.05, .02), (.055, .12), (.03, .16), (.03, .34), (.055, .38), (.05, .48), (0, .5)], at=(cx, yb + .78, cz), mat='M_t_red2', verts=10), hp.lathe([(.06, 0), (.045, .1), (.02, .16), (0, .16)], at=(cx, yb + .62, cz), mat='M_t_sack', verts=9), hp.torus(.05, .012, at=(cx, yb + 1.3, cz), axis='x', mat='M_y_brass', seg=12, sides=5)], (cx, yt, cz))

globals()[SEC]()
s.export(f'convoy/town_{SEC}.glb', samples=6 if FAST else 20, distance=2.4)
