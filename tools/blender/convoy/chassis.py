"""Running gear and hull of the hauler cars.  run.sh tools/blender/convoy/chassis.py [tail refinery crane gundeck engine]
The Vesper's cars are built in a run of their own (their kit swaps the materials):  ... chassis.py slagcar foundry casthouse vesper"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, hp_lib as hp, math
from kit import *
VES = dict(vesper=1, casthouse=2, foundry=3, slagcar=4); TWO = any(a in VES for a in sys.argv[1:])
if TWO: import vkit; from vkit import *
NUM = dict(engine=1, gundeck=2, crane=3, refinery=4, tail=5); BODY = dict(tail='M_box_oxide', refinery='M_paint_white', crane='M_paint_white', gundeck='M_paint_grey', engine='M_paint_white')
if TWO: NUM = VES; BODY = dict(vesper='M_paint_white', casthouse='M_paint_dark', foundry='M_paint_white', slagcar='M_paint_dark')
Y0, Y1 = 2.4, 6.36

def side_girder(s, side, hw, z0, z1, body, seed):
    """One side of the box girder: web, flanges, stiffeners, seams, inspection covers. Outer face at |x| = hw."""
    R.seed(seed); X = side * hw; nx = (side, 0, 0); L = z1 - z0; y0, y1 = Y0, Y1; mid = (y0 + y1) / 2; s.add(rbox(*sorted((X, X - side * .3)), y0 + .1, y1 - .1, z0, z1, body, 0, grid=1.1))
    for y, h in ((y0, .16), (y1 - .12, .12)): s.add(rbox(*sorted((X + side * .2, X - side * .35)), y, y + h, z0, z1, 'M_paint_dark', .02, grid=1.6))
    s.add(rbox(*sorted((X + side * .07, X)), mid + .32, mid + .5, z0, z1, 'M_paint_dark', .014)); n = round(L / 2.05); st = L / n
    for i in range(n + 1): z = min(z1 - .06, max(z0 + .06, z0 + st * i)); s.add(hp.prism([(X, y0 + .14), (X + side * .19, y0 + .16), (X + side * .15, mid - .2), (X + side * .15, mid + .6), (X + side * .19, y1 - .1), (X, y1 - .1)], .05, at=(0, 0, z), plane='xy', mat='M_paint_grey', bevel=0))
    for y in (mid + .24, y1 - .2): s.small(rivets((X, y, z0 + .1), (X, y, z1 - .1), .55, nx, .032, body))
    for i in range(n):
        z = z0 + st * (i + .5); k = R.random(); lo = (y0 + mid + .3) / 2 + .06
        if k < .3: s.add(rbox(*sorted((X + side * .035, X)), lo - .52, lo + .52, z - st * .32, z + st * .32, 'M_paint_grey', .012)); s.small(bolts([(X + side * .035, lo + a * .44, z + b * st * .26) for a in (-1, 1) for b in (-1, 0, 1)], nx, .026, .022))
        elif k < (.52 if TWO else .45):
            s.add(louvre((X + side * .004, lo, z), st * .6, .8, nx, 8))
            if TWO: s.add(rbox(*sorted((X + side * .007, X + side * .012)), lo - .39, lo + .39, z - st * .29, z + st * .29, 'M_glow_hot', 0)); s.light((X + side * .1, lo, z), 'orange', dir=nx, size=2.6, intensity=.7, kind='flicker', watt=70, cone=165)   # fire behind the louvres
        elif k < .58: s.add(hp.cyl(.36, .06, at=(X + side * .02, lo, z), axis='x', mat='M_paint_grey', verts=20, bevel=.012, seg=1)); s.small(bolt_ring((X + side * .05, lo, z), .3, 12, .022, .02, nx))
        if R.random() < .6: s.small(stain(R.choice(['leak_rust_1', 'leak_rust_2', 'leak_salt_1', 'leak_oil_1', 'leak_salt_2']), (X, lo + .1, z + R.uniform(-.5, .5)), nx, (R.uniform(.5, 1.1), 1.5)))
        if R.random() < .5: s.small(stain(R.choice(['leak_rust_1', 'leak_salt_2']), (X, mid + 1.0, z + R.uniform(-.6, .6)), nx, (R.uniform(.5, 1), .8)))

def belly(s, hw, spans, zf, zr, tz):
    for a, b in spans: s.add(rbox(-hw + .3, hw - .3, Y0 + .5, Y0 + .56, a, b, 'M_paint_dark', 0, grid=2)); n = round((b - a) / 2.6); s.add([hp.prism([(-hw + .3, Y0 + .5), (-hw + .3, Y0 + .05), (-hw * .5, Y0 - .12), (hw * .5, Y0 - .12), (hw - .3, Y0 + .05), (hw - .3, Y0 + .5)], .09, at=(0, 0, a + (b - a) * (i + .5) / n), plane='xy', mat='M_paint_grey', bevel=.01, seg=1) for i in range(n)])
    for x, r, m in ((-2.6, .19, 'M_galv'), (-2.05, .11, 'M_steel'), (2.3, .24, 'M_lagging'), (2.95, .09, 'M_paint_red'), (.2, .13, 'M_galv')): s.add(hp.tube([(x, Y0 + .22, zf + .6), (x, Y0 + .22, zr - .6)], r, m, 10)); s.add([flange((x, Y0 + .22, zf + (zr - zf) * k), (0, 0, 1), r, 'M_steel_dark', False)[0] for k in (.14, .38, .62, .86)])
    for z in (-tz * .42, tz * .42): s.add(hp.cyl(.62, 4.2, at=(0, Y0 - .32, z), axis='z', mat='M_paint_dark', verts=22, bevel=.12, seg=3), *[hp.torus(.63, .03, at=(0, Y0 - .32, z + q), axis='z', mat='M_steel', seg=22, sides=5) for q in (-1.3, 1.3)])

def overhang(s, hw, W, zf, zr, gap=None):
    """Brackets, pipes and cable trays under the deck edge. gap: z range on the port side where the hull is torn open."""
    ov = W / 2 - .1; n = round((zr - zf) / 2.05); st = (zr - zf) / n
    hole = lambda sx, z: gap and sx < 0 and gap[0] - .1 < z < gap[1] + .1
    for i in range(n + 1): s.add([hp.prism([(sx * (hw + .02), 6.38), (sx * ov, 6.38), (sx * ov, 6.26), (sx * (hw + .14), 5.45), (sx * (hw + .02), 5.45)], .06, at=(0, 0, zf + st * i), plane='xy', mat='M_paint_grey', bevel=0) for sx in (-1, 1) if not hole(sx, zf + st * i)])
    for sx in (-1, 1):
        for a, b in ([(zf, gap[0]), (gap[1], zr)] if gap and sx < 0 else [(zf, zr)]):
            s.add(rbox(*sorted((sx * ov, sx * (ov - .14))), 6.2, 6.38, a - .35 if a == zf else a, b + .35 if b == zr else b, 'M_paint_dark', .015)); s.add(hp.tube([(sx * (hw + .42), 6.08, a), (sx * (hw + .42), 6.08, b)], .1, 'M_galv' if sx < 0 else 'M_paint_red', 8), hp.tube([(sx * (hw + .66), 6.12, a), (sx * (hw + .66), 6.12, b)], .06, 'M_steel', 7)); s.add(cable_tray((sx * (hw + .92), 6.1, a), (sx * (hw + .92), 6.1, b), .24, 3))
        for q in (zf + 1.2, zf * .4, zr * .4, zr - 1.2): s.small(hp.box((.05, .1, .22), at=(sx * (ov + .02), 6.29, q), mat='M_glow_amber', bevel=.01, seg=1)); s.light((sx * (ov + .08), 6.29, q), 'amber', dir=(sx, 0, 0), size=.9)

def fenders(s, sx, hw, tz, fy=4.02):
    fx0, fx1 = sorted((sx * (hw + .24), sx * (hw + 2.28))); xm = (fx0 + fx1) / 2; edge = sx * (hw + 2.32)
    for z in (-tz, tz):
        for sz in (-1, 1):
            a, b = sorted((z + sz * .62, z + sz * 3.95)); s.add(plate(fx0, fx1, fy, a, b, 1.1, 'M_walkway', .012, .06, 0), hp.box((fx1 - fx0, .04, 1.1), at=(xm, fy - .27, z + sz * 4.42), rot=(sz * 32, 0, 0), mat='M_paint_dark', bevel=.01, seg=1), hp.box((fx1 - fx0 - .1, 1.0, .03), at=(xm, fy - 1.02, z + sz * 4.9), mat='M_rubber', bevel=.008, seg=1), rbox(*sorted((edge, edge - sx * .06)), fy - .3, fy + .02, a, b, 'M_paint_dark', .01))
            s.small(stripes((edge, fy - .14, b if sx > 0 else a), (edge, fy - .14, a if sx > 0 else b), .2, (sx, 0, 0), 'hazard')); s.add(salt_heap(xm + R.uniform(-.3, .3), fy, (a + b) / 2, R.uniform(.7, .95), R.uniform(.9, 1.5), R.uniform(.1, .22)))

def walkway(s, sx, hw, W, a, b, num):
    """Service walkway along the hull between the crawler units, with its equipment, and the lettered skirts above it."""
    s.add(catwalk(*sorted((sx * (hw + .2), sx * (hw + 1.12))), a, b, 3.55, .16)); s.add(railing((sx * (hw + 1.08), 3.55, a), (sx * (hw + 1.08), 3.55, b), 1.0, 1.9, toe=False, feet=False)); m = round((b - a) / 2.6); s.add([hp.strut((sx * (hw + .02), 2.75, a + (b - a) * (i + .5) / m), (sx * (hw + 1.0), 3.42, a + (b - a) * (i + .5) / m), .07, .07, 'M_paint_grey', .008) for i in range(m)])
    k = 4 if b - a > 14 else 3; pw = min(3.6, (b - a - 1) / k - .3); s0 = -k * pw / 2; X = sx * (W / 2 + .06); nx = (sx, 0, 0)
    for i in range(k): p0, p1 = s0 + pw * i + .04, s0 + pw * (i + 1) - .04; s.add(rbox(*sorted((X, X - sx * .06)), 5.05, 6.36, p0, p1, 'M_box_oxide', .016, grid=.9)); s.small(bolts([(X, y, z) for y in (5.17, 6.22) for z in (p0 + .12, (p0 + p1) / 2, p1 - .12)], nx, .028, .022)); s.small(stain(R.choice(['leak_rust_1', 'leak_rust_2', 'leak_salt_1']), (X, 5.75, R.uniform(p0 + .4, p1 - .4)), nx, (.6, 1.1)))
    r = hp.DECALS['rects']['meridian']; s.small(hp.decal('meridian', (X, 5.71, 0), nx, height=min(k * pw * .9 * r[3] / r[2], 1.12), offset=.008))
    for q in (s0 - 1.25, -s0 + 1.25): s.add(rbox(*sorted((X, X - sx * .06)), 5.05, 6.36, q - 1.15, q + 1.15, 'M_paint_dark', .016, grid=.9)); s.small(hp.decal(num, (X, 5.7, q), nx, height=1.05, offset=.008))
    # Air bottles, valve cabinet, radiator with a fan, ladder up to the deck.
    e = a + 1.0; s.add([hp.cyl(.24, 1.9, at=(sx * (hw + .3), 4.55, e + i * .56), mat=['M_paint_green', 'M_paint_green', 'M_paint_red'][i], verts=14, bevel=.1, seg=3) for i in range(3)], [hp.box((.1, .06, 1.7), at=(sx * (hw + .55), y, e + .56), mat='M_steel', bevel=0) for y in (4.1, 5.0)]); s.small(junction_box((sx * hw, 4.7, b - .9), nx, .9, 1.2, .3, 'M_paint_grey', 'lbl_voltage'))
    z = b - 2.8; fx = sx * (hw + .52); s.add(rbox(*sorted((sx * hw, sx * (hw + .5))), 3.75, 5.35, z - .85, z + .85, 'M_paint_teal', .02), hp.torus(.66, .05, at=(fx, 4.55, z), axis='x', mat='M_paint_dark', seg=28, sides=6), hp.cyl(.62, .02, at=(fx - sx * .015, 4.55, z), axis='x', mat='M_dark', verts=24, bevel=0))
    fan = [hp.cyl(.13, .12, mat='M_paint_dark', verts=12, bevel=.02, seg=1)] + [hp.move([hp.box((.5, .015, .2), at=(.36, 0, 0), rot=(28, 0, 0), mat='M_steel_dark', bevel=0)], rot=(0, t, 0)) for t in range(0, 360, 60)]; f = s.node(f'FAN_{"l" if sx < 0 else "r"}', fan, (0, 0, 0), moved=True, speed=11); s.later.append((f, (fx + sx * .04, 4.55, z), (0, 0, 90)))
    s.add([hp.tube([(fx + sx * .12, 4.55 + math.sin(t) * .64, z + math.cos(t) * .64), (fx + sx * .12, 4.55 - math.sin(t) * .64, z - math.cos(t) * .64)], .012, 'M_steel', 5) for t in (0, .785, 1.571, 2.356)]); s.add(ladder((sx * (hw + 1.0), 3.6, a + 3.4), (sx * (hw + 1.0), 6.3, a + 3.4), normal=nx, standoff=.1))
    for q in (a + .3, 0, b - .3): bulkhead_lamp(s, (sx * (hw + .02), 5.25, q), nx, 'white', size=1.0)

def ends(s, car, hw, zf, zr, W, num):
    """Front and rear bulkheads with the coupling gear. Front: drawbar and hose plugs. Rear: hitch and sockets."""
    first, last = car in ('tail', 'slagcar'), car in ('engine', 'vesper')
    for front in (True, False):
        z = zf if front else zr; f = -1 if front else 1; n = (0, 0, f); q = lambda d: z + f * d
        s.add(rbox(-hw, hw, Y0 + .1, Y1, *sorted((q(-.06), q(0))), 'M_paint_grey', 0, grid=1.2), *[hp.box((.12, Y1 - Y0 - .2, .16), at=(x, (Y0 + Y1) / 2, q(.08)), mat='M_paint_dark', bevel=.012, seg=1) for x in (-hw + .1, -hw * .62, -1.5, 1.5, hw * .62, hw - .1)], rbox(-hw, hw, 5.0, 5.2, *sorted((q(.0), q(.2))), 'M_paint_dark', .015), rbox(-W / 2 + .1, W / 2 - .1, 6.12, 6.38, *sorted((q(-.1), q(.32))), 'M_paint_yellow', .025)); s.small(stripes((-f * (W / 2 - .15), 6.25, q(.32)), (f * (W / 2 - .15), 6.25, q(.32)), .24, n, 'hazard'))
        s.add(hp.box((2.7, 1.9, .5), at=(0, 3.75, q(.18)), mat='M_paint_dark', bevel=.04, seg=2)); s.small(bolts([(x, y, q(.43)) for x in (-1.2, -.7, .7, 1.2) for y in (2.95, 3.35, 4.15, 4.55)], n, .045, .04), hp.decal(num, (f * hw * .55, 5.62, q(.012)), n, height=.72), hp.decal('meridian', (-f * hw * .32, 5.62, q(.012)), n, height=.5))
        for sx in (-1, 1):
            s.add(ladder((sx * hw * .8, 2.6, q(.18)), (sx * hw * .8, 6.95, q(.18)), normal=n), hp.cyl(.3, .5, at=(sx * 2.55, 3.4, q(.2)), axis='z', mat='M_paint_dark', verts=18, bevel=.03, seg=1), hp.cyl(.4, .1, at=(sx * 2.55, 3.4, q(.62)), axis='z', mat='M_rubber', verts=18, bevel=.03, seg=2), hp.cyl(.2, .5, at=(sx * 2.55, 3.4, q(.4)), axis='z', mat='M_steel_clean', verts=14, bevel=0))
            c = 'white' if front else 'red'; s.small(hp.cyl(.14, .1, at=(sx * hw * .93, 5.62, q(.06)), axis='z', mat=f'M_glow_{c}', verts=16, bevel=.02, seg=1)); s.light((sx * hw * .93, 5.62, q(.2)), c, dir=n, size=1.7)
        s.small(junction_box((f * 3.9, 4.35, q(.02)), n, .7, .9, .25, 'M_paint_grey', 'lbl_voltage'), stain('leak_oil_1', (.9, 3.0, q(.44)), n, (.8, 1.3)), stain('leak_rust_1', (-3.6, 4.2, q(.01)), n, (.9, 1.8)), stain('leak_salt_1', (3.2, 4.3, q(.01)), n, (.9, 1.8)))
        # Hose plugs: pairs match across the gap (rear of one car, front of the next).
        for k, (x, y, r, m, sag) in enumerate(((-1.75, 4.72, .055, 'M_rubber', .55), (-1.35, 4.86, .04, 'M_rubber', .48), (1.35, 4.86, .06, 'M_rubber', .6), (1.78, 4.7, .045, 'M_paint_orange', .5), (-2.35, 5.45, .032, 'M_rubber', .42), (2.35, 5.45, .032, 'M_paint_blue', .38), (.55, 4.95, .05, 'M_rubber', .66))):
            if (first and not front) or (last and front): break
            s.add(hp.box((r * 4, r * 4, .14), at=(x, y, q(.07)), mat='M_steel_dark', bevel=.01, seg=1), hp.cyl(r * 1.5, .22, at=(x, y, q(.2)), axis='z', mat='M_brass', verts=12, bevel=.01, seg=1)); s.tag(f'HOSE_{"f" if front else "r"}{k}', (x, y, q(.3)), r=r, sag=sag, mat=m)
    if not last:   # drawbar on the front of this car, aimed at the hitch of the car ahead
        z = zf - .36; bar = [hp.box((.62, .46, 2.9), at=(0, 3.62, z - 1.6), mat='M_paint_yellow', bevel=.05, seg=2), hp.box((.9, .3, 1.5), at=(0, 3.62, z - .75), mat='M_paint_yellow', bevel=.05, seg=2), hp.cyl(.42, .5, at=(0, 3.62, z - 3.2), mat='M_steel_dark', verts=24, bevel=.04, seg=2), hp.cyl(.17, .74, at=(0, 3.62, z - 3.2), mat='M_steel_clean', verts=16, bevel=.02, seg=1), *piston((-.62, 3.62, z - .1), (-.36, 3.62, z - 2.0), .1), *piston((.62, 3.62, z - .1), (.36, 3.62, z - 2.0), .1), *stripes((.312, 3.62, z - .3), (.312, 3.62, z - 2.8), .26, (1, 0, 0), 'hazard_short'), *stripes((-.312, 3.62, z - 2.8), (-.312, 3.62, z - .3), .26, (-1, 0, 0), 'hazard_short')]; s.node('DRAWBAR', bar, (0, 3.62, z)); s.add(hp.box((1.7, .24, .8), at=(0, 4.12, zf - .5), mat='M_paint_dark', bevel=.04, seg=1), hp.box((1.7, .24, .8), at=(0, 3.12, zf - .5), mat='M_paint_dark', bevel=.04, seg=1), hp.cyl(.2, 1.4, at=(0, 3.62, z), mat='M_steel', verts=16, bevel=.02, seg=1))
    if not first: z = zr + .55; s.add(hp.box((1.3, .22, 1.1), at=(0, 3.98, z), mat='M_paint_dark', bevel=.05, seg=2), hp.box((1.3, .22, 1.1), at=(0, 3.26, z), mat='M_paint_dark', bevel=.05, seg=2)); s.tag('HITCH_r', (0, 3.62, zr + .95))

def build(car):
    hp.reset(); s = VSet() if TWO else Set(); W, _, L = CAR[car]['size']; hulls = cols(car, 'hull'); hw = max(ext(h)[1] for h in hulls); zf, zr = min(ext(h)[4] for h in hulls), max(ext(h)[5] for h in hulls); num = f'num_0{NUM[car]}'
    pit = (ext(col(car, 'hull_f'))[5], ext(col(car, 'hull_r'))[4]) if car == 'tail' else None; spans = [(zf, pit[0]), (pit[1], zr)] if pit else [(zf, zr)]; tz = L / 2 - 6.4; tx = hw + 1.25
    for i, (sx, z, n) in enumerate(((-1, -tz, 'fl'), (1, -tz, 'fr'), (-1, tz, 'rl'), (1, tz, 'rr'))): track_unit(s, n, sx * tx, z, sx, hull=hw, make_link=i == 0)
    for sx in (-1, 1):
        for k, (a, b) in enumerate(spans): side_girder(s, sx, hw, a, b, BODY[car], NUM[car] * 7 + sx + k * 31)
        if pit: s.add(rbox(*sorted((sx * hw, sx * (hw - .3))), Y0, 4.32, pit[0], pit[1], BODY[car], .02, grid=1), rbox(*sorted((sx * (hw + .2), sx * (hw - .35))), 4.2, 4.34, pit[0], pit[1], 'M_paint_dark', .02))
        fenders(s, sx, hw, tz); walkway(s, sx, hw, W, -tz + 5.15, tz - 5.15, num)
    belly(s, hw, spans, zf, zr, tz); overhang(s, hw, W, zf, zr, pit); ends(s, car, hw, zf, zr, W, num)
    for sx in (-1, 1):
        for z, n in ((-tz + 4.7, 'f'), (tz + 4.7, 'r')): s.emit('dust', (sx * tx, .25, z), scale=1.5 if n == 'r' else 1.1, dir=[sx * .12, .28, 1])
    for a, b in ([(-L / 2, pit[0]), (pit[1], L / 2)] if pit else [(-L / 2, L / 2)]): s.occlude(-W / 2, W / 2, 6.42, 6.98, a, b)
    s.export(f'convoy/chassis_{car}.glb', samples=16, distance=3.0)

if __name__ == '__main__':
    for car in [a for a in sys.argv[1:] if a in NUM] or list(NUM): build(car)
