"""What is carried about in Number One Pit: the cage and the falls.  run.sh tools/blender/pit/parts.py   ->  convoy/pit_parts.glb
Nodes: `cage` (origin: middle of the floor one stands on, open towards -Z), `heap_1|2` (origin: middle of the foot; 1.7 m high, the collider is a cylinder of 1.8 m), `block` (a road shut: 5 x 4 x 4.2 m, the road runs along Z,
origin: middle of its foot; pitart.js scales it to its bay). Lamps are not baked in here (PSet.live)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pkit import *
hp.reset(); s = PSet(); s.live = True; rr = random.Random(8); out = []
def put(name, objs, x): o = s.node(name, hp.move(hp.flat(objs), at=(x, 0, 0)), (x, 0, 0)); s.later.append((o, (x, 0, 0), (0, 0, 0)))

def cage():
    h = 1.2; o = [[wbox(-h + .02, h - .02, -.06, 0, -h + .02 + 2.36 * i / 9 + .004, -h + .02 + 2.36 * (i + 1) / 9 - .004, new=i % 4 == 1) for i in range(9)]]; o += [rbox(*sorted((g * h, g * (h - .08))), -.24, -.0, -h, h, OXIDE, .01) for g in (-1, 1)] + [rbox(-h + .08, h - .08, -.24, -.02, *sorted((g * h, g * (h - .08))), OXIDE, .01) for g in (-1, 1)] + [rbox(-h, h, -.18, -.08, z - .05, z + .05, IRON, 0) for z in (-.45, .45)]
    for x in (-1, 1):
        o += [rbox(*sorted((x * h, x * (h - .08))), 0, 2.62, *sorted((z * h, z * (h - .08))), OXIDE, .008) for z in (-1, 1)] + [rbox(*sorted((x * h, x * (h - .06))), y, y + .08, -h + .08, h - .08, OXIDE, 0) for y in (1.02, 2.54)] + [rbox(*sorted((x * (h - .02), x * (h - .035))), .02, 1.02, -h + .08, h - .08, RUST, 0, grid=.8)]
        o += [rbox(*sorted((x * (h - .012), x * (h - .04))), 1.10, 2.54, z - .014, z + .014, IRON, 0) for z in (-h + .08 + (2 * h - .16) * (i + .5) / 11 for i in range(11))] + [rbox(*sorted((x * (h + .02), x * (h - .10))), y, y + .22, -.13, .13, STEEL, .015) for y in (-.2, 2.45)]   # shoes on the guides
        o += [tube([(x * (h - .13), 1.3, -.7), (x * (h - .13), 1.3, .7)], .018, BRIGHT, 6)] + [rbox(*sorted((x * (h - .04), x * (h - .14))), 1.27, 1.33, z - .02, z + .02, IRON, 0) for z in (-.7, .7)]
    o += [rbox(-h + .08, h - .08, .02, 2.54, h - .035, h - .02, RUST, 0, grid=.8), rbox(-h + .08, h - .08, 1.02, 1.10, h - .07, h - .02, OXIDE, 0), rbox(-h + .08, h - .08, 2.54, 2.62, h - .08, h, OXIDE, 0), rbox(-h + .08, h - .08, 2.50, 2.62, -h, -h + .08, OXIDE, 0), rbox(-h + .08, h - .08, -.012, .006, -h, -h + .10, YELLOW, 0)]
    o += [mesh([(-h, 2.62, -h), (h, 2.62, -h), (h, 2.62, h), (-h, 2.62, h), (-h, 2.86, 0), (h, 2.86, 0)], [(0, 4, 5, 1), (2, 5, 4, 3), (0, 3, 4), (1, 5, 2), (0, 1, 2, 3)], RUST, fix=True, sharp=10)]
    o += [rbox(-.09, .09, 2.7, 3.12, -.09, .09, IRON, .015), hp.torus(.10, .03, at=(0, 3.18, 0), axis='z', mat=STEEL, seg=12, sides=6), *[tube([(x * 1.05, 2.66, z * 1.05), (0, 3.18, 0)], .016, IRON, 5) for x in (-1, 1) for z in (-1, 1)]]
    o += [hp.lathe([(.02, .10), (.07, .07), (.13, -.02), (.12, -.02), (.0, .05)], at=(0, 2.50, .0), mat='M_p_green', verts=10), hp.sphere(.045, at=(0, 2.45, 0), mat='M_glow_tungsten', seg=8, rings=5), sign('cage', (0, 1.9, h - .045), (0, 0, -1), height=.42), sign('bells', (-h + .055, 1.86, .62), (1, 0, 0), height=.6)]
    o += [rbox(h - .20, h - .06, 1.5, 1.75, .85, 1.02, DARK, .015), tube([(h - .13, 1.75, .93), (h - .13, 2.5, .93)], .012, RUB, 4)]; put('cage', o, 0); s.tag('BULB_cage', (0, 2.44, 0))

def shell(n_a, n_r, f, seed):
    """A mound over a ring grid: f(angle, share of the way in) -> (r, y), broken up."""
    vs, fs = [], []; R = random.Random(seed)
    for j in range(n_r):
        for i in range(n_a): a = math.tau * (i + (j % 2) * .5) / n_a; r, y = f(a, j / n_r); k = 1 + R.uniform(-.13, .06) * (j > 0); vs.append((r * k * math.cos(a), y + (R.uniform(-.16, .05) if j else -.05), r * k * math.sin(a)))
    vs.append((0, f(0, 1)[1], 0))
    for j in range(n_r - 1):
        for i in range(n_a): a, b, c, d = j * n_a + i, j * n_a + (i + 1) % n_a, (j + 1) * n_a + (i + 1) % n_a, (j + 1) * n_a + i; fs += [(a, d, b), (b, d, c)] if j % 2 == 0 else [(a, d, c), (a, c, b)]
    fs += [((n_r - 1) * n_a + i, len(vs) - 1, (n_r - 1) * n_a + (i + 1) % n_a) for i in range(n_a)]; return fresh(mesh(vs, fs, SALT, sharp=14))
def plates(rows):
    """Slabs of the roof as they fell: thin, broken, lying every way."""
    o = []
    for (x, y, z), w, d, t, rot in rows:
        n = rr.choice((5, 6, 7)); P = [(w * (1 + rr.uniform(-.25, .1)) * math.cos(math.tau * i / n), d * (1 + rr.uniform(-.25, .1)) * math.sin(math.tau * i / n)) for i in range(n)]; m = hp.prism(P, t, plane='xz', mat=SALT, bevel=0); rr.random() < .35 and fresh(m); o.append(hp.move([m], at=(x, y, z), rot=rot))
    return o
def heap(i, x):
    R = random.Random(i); ph = [R.uniform(0, 6) for _ in range(3)]; edge = lambda a: 1 + .035 * math.sin(3 * a + ph[0]) + .03 * math.sin(7 * a + ph[1]); prof = [(1.86, 0), (1.80, .42), (1.68, .88), (1.52, 1.28), (1.24, 1.56), (.80, 1.66), (.36, 1.69), (0, 1.70)]
    def f(a, t): u = t * 7; k = min(6, int(u)); r = prof[k][0] + (prof[k + 1][0] - prof[k][0]) * (u - k); y = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * (u - k); return r * edge(a), y
    o = [shell(18, 8, f, i)]; rows = []
    for k in range(17): a = math.tau * k * .38 + R.uniform(-.3, .3); h = R.uniform(.10, 1.25); e = 1.72 - .30 * (h / 1.25) ** 2; rows.append(((e * math.cos(a), h, e * math.sin(a)), R.uniform(.28, .56), R.uniform(.22, .42), R.uniform(.12, .30), (R.uniform(-35, 35) + 48 * math.sin(a), R.uniform(-40, 40), R.uniform(-35, 35) - 48 * math.cos(a))))
    rows += [((R.uniform(-.7, .7), 1.60, R.uniform(-.7, .7)), R.uniform(.4, .6), R.uniform(.35, .5), .14, (R.uniform(-5, 5), 0, R.uniform(-5, 5))) for _ in range(3)]; o += plates(rows)
    o.append(rubble([((r * math.cos(a), h, r * math.sin(a)), z) for r, a, h, z in ((R.uniform(1.7, 2.05), R.uniform(0, 6.3), 0, R.uniform(.05, .16)) for _ in range(34))] + [((1.45 * math.cos(a), .95 + R.uniform(-.4, .3), 1.45 * math.sin(a)), R.uniform(.12, .26)) for a in (R.uniform(0, 6.3) for _ in range(22))], i))
    o += [log((-1.3, .5, .9), (.5, 1.5, 1.55), .10, 7), wbox(-1.1, .5, 1.05, 1.2, -1.62, -1.42)] if i == 1 else [log((1.5, .3, -.7), (.9, 1.72, .9), .10, 7), log((-1.55, .9, -.6), (-.9, .7, 1.2), .09, 7, new=True)]; put(f'heap_{i}', o, x)
def block(x):
    W, H, D = 2.5, 4.0, 2.1; vs, fs = [], []; R = random.Random(3); n, m = 9, 7   # two ragged faces, bulging at the foot; the sides stand in the salt
    for g in (-1, 1):
        k0 = len(vs)
        for j in range(m + 1):
            for i in range(n + 1): u, v = -W - .1 + (2 * W + .2) * i / n, -.06 + (H + .16) * j / m; d = D * (1.02 - .16 * (j / m) ** 1.6) + R.uniform(-.34, .05) * (j > 0); vs.append((u + R.uniform(-.1, .1) * (0 < i < n), v + R.uniform(-.1, .1) * (0 < j < m), g * d))
        for j in range(m):
            for i in range(n): a, b, c, e = k0 + j * (n + 1) + i, k0 + j * (n + 1) + i + 1, k0 + (j + 1) * (n + 1) + i + 1, k0 + (j + 1) * (n + 1) + i; q = [(a, b, c), (a, c, e)] if (i + j) % 2 else [(a, b, e), (b, c, e)]; fs += q if g > 0 else [t[::-1] for t in q]
    o = [fresh(mesh(vs, fs, SALT, sharp=14))]; rows = []
    for g in (-1, 1):
        for k in range(24): y = .25 + 3.4 * ((k * .618) % 1); rows.append(((-2.15 + 4.3 * ((k + .5) / 24) + R.uniform(-.2, .2), y, g * (D - .20 - .06 * y)), R.uniform(.35, .85), R.uniform(.28, .6), R.uniform(.18, .42), (R.uniform(10, 85) * g, R.uniform(-40, 40), R.uniform(-45, 45))))
        o.append(rubble([((R.uniform(-2.3, 2.3), 0, g * R.uniform(2.0, 2.45)), R.uniform(.07, .24)) for _ in range(20)] + [((R.uniform(-2.2, 2.2), R.uniform(.5, 3.2), g * (D - .1)), R.uniform(.14, .34)) for _ in range(16)], 5 + g))
        o += [log((-1.9 * g, .5, g * 1.7), (.6 * g, 1.6, g * 2.25), .12, 8), beam((-.5, 1.9, g * 1.85), (1.7, 2.9, g * 2.08), .2, .2)]
    o += plates(rows); put('block', o, x)
cage(); heap(1, 10); heap(2, 20); block(30)
s.export('convoy/pit_parts.glb', samples=24, distance=1.6)
