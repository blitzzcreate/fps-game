"""Head Office from outside.  run.sh tools/blender/office/tower.py [--fast]   ->  convoy/office_tower.glb: nodes `near` (the cutscenes) and `far` (on the horizon of Basin Nine).

World coordinates of the tower (the halls' own: door at z 104, back at -148), y 0 = the ground. The halls, their windows and their hoists come from layout.json (cars5), so a changed layout only wants a
rebuild. One mesh a node, one material: masks.a says what a face is made of (FIN below, the same list as TOWER_FINISH in src/environment/office.js, which has the colours and the shader), masks.r is baked
ambient occlusion, masks.g how much rain has run down here, masks.b a tint of its own for every casting. Hands of the clocks stand at twelve and buckets at the start of their road: the shader moves both.
"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import hp_lib as hp, bpy, math, random
import numpy as np
from mathutils import Vector

FIN = ['concrete', 'light', 'dark', 'glass', 'bronze', 'brass', 'gilt', 'iron', 'galv', 'oxide', 'dial', 'black', 'ink', 'hour', 'minute', 'roof', 'timber', 'paint', 'paving', 'warm', 'bucket']
CON, LIGHT, DARK, GLASS, BRONZE, BRASS, GILT, IRON, GALV, OXIDE, DIAL, BLACK, INK, HOUR, MINUTE, ROOF, TIMBER, PAINT, PAVING, WARM, BUCKET = range(len(FIN))
SECS = [c for c in hp.layout()['cars5']]; FAST = '--fast' in sys.argv
OUT = 1.0          # the wall's face stands this far outside the hall's collider, so that the windows lie deep
CLOCK = (77.5, -84.0, 8.0, 4.7)   # y and z of the clocks' middle, half width of the shaft, radius of a dial
ROPE_Y, ROPE_Z, ROPE_X = 13.2, 73.5, (20.0, 164.0)   # the ropeway: height as in town.js (PYLON_H), its road, where a bucket appears and where it is gone: on the salt heap behind the works

class Mesh:
    """Faces by the list. Every call shares vertices only within itself."""
    def __init__(s, near): s.near = near; s.v, s.f, s.k, s.g, s.b = [], [], [], [], []; s.r = random.Random(14); s.shift = None
    def add(s, vs, fs, k, g=None, tint=None):
        n = len(s.v); s.v += vs; t = s.r.random() if tint is None else tint
        for f in fs: s.f.append(tuple(n + i for i in f)); s.k.append(k); s.b.append(t); s.g.append([0] * len(f) if g is None else [g[i] for i in f])
    def quad(s, a, b, c, d, k, **o): s.add([a, b, c, d], [(0, 1, 2, 3)], k, **o)
    def box(s, x0, x1, y0, y1, z0, z1, k, skip='y', cell=0, tint=None, g=0):
        """skip: faces left out: x X y Y z Z (capital: the high side). cell: largest face, for the bake."""
        t = s.r.random() if tint is None else tint
        for name, o, u, v in (('x', (x0, y0, z0), (0, 0, z1 - z0), (0, y1 - y0, 0)), ('X', (x1, y0, z1), (0, 0, z0 - z1), (0, y1 - y0, 0)), ('z', (x1, y0, z0), (x0 - x1, 0, 0), (0, y1 - y0, 0)), ('Z', (x0, y0, z1), (x1 - x0, 0, 0), (0, y1 - y0, 0)), ('y', (x0, y0, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0)), ('Y', (x0, y1, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1))):
            if name not in skip: s.sheet(o, u, v, k, cell, t, g)
    def sheet(s, o, u, v, k, cell=0, tint=None, g=0):
        o, u, v = Vector(o), Vector(u), Vector(v); n, m = (max(1, math.ceil(q.length / cell)) if cell and s.near else 1 for q in (u, v)); s.add([tuple(o + u * (i / n) + v * (j / m)) for j in range(m + 1) for i in range(n + 1)], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)], k, g=[g] * ((n + 1) * (m + 1)), tint=tint)
    def tube(s, a, b, r, k, n=6, r2=None, caps=False):
        a, b = Vector(a), Vector(b); m = hp.look(a, b).to_3x3(); r2 = r if r2 is None else r2; vs = [tuple(p + m @ Vector((math.cos(t) * q, 0, -math.sin(t) * q))) for p, q in ((a, r), (b, r2)) for t in (math.tau * i / n for i in range(n))]
        s.add(vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], k)
        if caps: s.add(vs[n:], [tuple(range(n))], k); s.add(vs[:n], [tuple(reversed(range(n)))], k)
    def bar(s, a, b, w, k): s.tube(a, b, w * .707, k, 4)
    def disc(s, c, r, n, k, seg=24, r0=0):
        """Flat, facing n (an axis). r0: a ring."""
        c, n = Vector(c), Vector(n); u = Vector((0, 1, 0)).cross(n) if abs(n.y) < .5 else Vector((1, 0, 0)); w = n.cross(u); P = lambda q: [tuple(c + u * math.cos(t) * q + w * math.sin(t) * q) for t in (math.tau * i / seg for i in range(seg))]
        if r0: s.add(P(r0) + P(r), [(i, seg + i, seg + (i + 1) % seg, (i + 1) % seg) for i in range(seg)], k)
        else: s.add(P(r), [tuple(range(seg))], k)
    def ring(s, c, r, r0, n, d, k, seg=24):
        """A ring that stands d proud of the wall."""
        c, n = Vector(c), Vector(n); s.disc(c + n * d, r, n, k, seg, r0); s.tube(c, c + n * d, r, k, seg)
        if r0 and s.near: u = Vector((0, 1, 0)).cross(n) if abs(n.y) < .5 else Vector((1, 0, 0)); w = n.cross(u); P = lambda e: [tuple(c + n * e + u * math.cos(t) * r0 + w * math.sin(t) * r0) for t in (math.tau * i / seg for i in range(seg))]; s.add(P(0) + P(d), [(i, seg + i, seg + (i + 1) % seg, (i + 1) % seg) for i in range(seg)], k)
    def text(s, word, at, h, k, space=1.25, depth=.16):
        """Raised letters on a wall that faces +Z. h: height of a capital."""
        c = bpy.data.curves.new('t', 'FONT'); c.body = word; c.font = bpy.data.fonts.load('/home/user/.toolchain/fonts/BarlowCondensed-Bold.ttf', check_existing=True); c.align_x = 'CENTER'; c.space_character = space; c.resolution_u = 2; c.extrude = .5; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = o.to_mesh(); q = [v.co.copy() for v in me.vertices]; top = max(p.y for p in q); w = [p.x for p in q]; mid = (min(w) + max(w)) / 2; e = h / top
        s.add([(at[0] + (p.x - mid) * e, at[1] + p.y * e, at[2] + (p.z + .5) * depth) for p in q], [tuple(f.vertices) for f in me.polygons if f.normal.z > -.9], k); print('[tower]', word, f'{(max(w) - min(w)) * e:.1f} m wide'); bpy.data.objects.remove(o)
    def node(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(hp.P(p)) for p in s.v], [], s.f); me.materials.append(hp.mat('M_office_tower')); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
        lt = np.array([len(f) for f in s.f]); s.out = (np.concatenate([np.array(g, np.float32) for g in s.g]), np.repeat(np.array(s.b, np.float32), lt), np.repeat(np.array(s.k, np.float32) / 255, lt)); s.o = o; print(f'[tower] {name}: {sum(len(f) - 2 for f in s.f)} triangles'); return o

# ── the four stages
class Stage:
    def __init__(s, i, c):
        s.i, s.id, s.W, s.floor = i, c['id'], c['size'][0] / 2, c['at'][1]; s.z0, s.z1 = c['at'][2] - c['size'][2] / 2, c['at'][2] + c['size'][2] / 2; lid = next(k for k in c['colliders'] if k['kind'] == 'ceiling'); s.lid = s.floor + lid['c'][1] + lid['s'][1] / 2; s.top = s.lid + 2.2
        s.X = s.W + OUT; s.wins = {g: sorted((c['at'][2] + k['c'][2], k['s'][2], s.floor + k['c'][1] - k['s'][1] / 2, s.floor + k['c'][1] + k['s'][1] / 2) for k in c['colliders'] if k['name'].startswith(f'window_{g}')) for g in 'lr'}; s.hoists = [(h['x'], c['at'][2] + h['z'], h['kind']) for h in c['hoists']]
S = [Stage(i, c) for i, c in enumerate(SECS)]

def run_down(y, top): return math.exp(-max(top - y, 0) / 5)
def wall(m, axis, face, a0, a1, y0, y1, holes, sign, k=CON):
    """A flat wall across `axis` at `face`, looking along sign, with rectangular holes (a0, a1, y0, y1, depth): reveals and all, but nothing at the bottom of the hole."""
    A = sorted({a0, a1, *[v for h in holes for v in h[:2]]}); cell = 4.5 if m.near else 99
    P = lambda a, y, d=0: (face - sign * d, y, a) if axis == 'x' else (a, y, face - sign * d); turn = (sign > 0) == (axis == 'x')
    def q(a, b, c, d, k, g=None, tint=None): m.add([a, b, c, d], [(3, 2, 1, 0) if turn else (0, 1, 2, 3)], k, g=g, tint=tint)
    for a, b in zip(A, A[1:]):
        cuts = sorted((h[2], h[3]) for h in holes if h[0] <= a + 1e-6 and h[1] >= b - 1e-6); y = y0
        for lo, hi in [*cuts, (y1, y1)]:
            if lo > y + 1e-6:
                n = max(1, math.ceil((lo - y) / cell)); e = max(1, math.ceil((b - a) / cell))
                for i in range(n):
                    p, r = y + (lo - y) * i / n, y + (lo - y) * (i + 1) / n
                    for j in range(e): u, v = a + (b - a) * j / e, a + (b - a) * (j + 1) / e; q(P(u, p), P(v, p), P(v, r), P(u, r), k, [run_down(p, y1), run_down(p, y1), run_down(r, y1), run_down(r, y1)], tint=.5)
            y = max(y, hi)
    for a, b, lo, hi, d in holes:
        q(P(a, lo), P(a, lo, d), P(a, hi, d), P(a, hi), k); q(P(b, lo, d), P(b, lo), P(b, hi), P(b, hi, d), k); q(P(a, hi), P(a, hi, d), P(b, hi, d), P(b, hi), k); q(P(a, lo, d), P(a, lo), P(b, lo), P(b, lo, d), LIGHT)

def flank(m, s, g):
    """One long side: windows where the hall has them, each at the top of a slot that runs down to the plinth; fins, string courses, dentils, cornice."""
    X, base = g * s.X, 1.3; side = 'xX'[g < 0]; B = lambda a, b, y0, y1, z0, z1, k, skip='y', **o: m.box(*sorted((X + g * a, X + g * b)), y0, y1, z0, z1, k, skip=skip + side, **o); near = m.near; holes = []; z0, z1 = s.z0 + (OUT if s.i < 3 else -OUT), s.z1 + OUT
    wins = s.wins['l' if g < 0 else 'r']
    for z, w, lo, hi in wins: holes.append((z - w / 2, z + w / 2, lo, hi, OUT - .1)); (lo - base > 3) and holes.append((z - w / 2, z + w / 2, base + .8, lo - 1.1, .55))
    wall(m, 'x', X, z0, z1, base, s.top - 1.5, holes, g); B(0, .5, 0, base, z0, z1, DARK, cell=8); B(0, .62, base, base + .3, z0, z1, LIGHT, skip='', cell=8)
    for z, w, lo, hi in wins:
        d = X - g * (OUT - .1); P = lambda a, b, y: [(d, y, a), (d, y, b)][::(1 if g < 0 else -1)]; a, b = P(z - w / 2, z + w / 2, lo); c, e = P(z - w / 2, z + w / 2, hi); n = round((hi - lo) / 1.62); t = [m.r.random() for _ in range(n)]
        if near:
            for i in range(n): p, r = lo + (hi - lo) * i / n, lo + (hi - lo) * (i + 1) / n; m.quad(*P(z - w / 2, z + w / 2, p), *reversed(P(z - w / 2, z + w / 2, r)), GLASS, tint=t[i])
            for i in range(1, n): y = lo + (hi - lo) * i / n; h = .16 if i % 5 == 0 else .06; B(-OUT + .1, -OUT + (.34 if i % 5 == 0 else .22), y - h, y + h, z - w / 2, z + w / 2, BRONZE, skip='zZ')
            for q in (-.3, .3): B(-OUT + .1, -OUT + .26, lo, hi, z + q - .05, z + q + .05, BRONZE, skip='yY')
        else: m.quad(a, b, e, c, GLASS, tint=.5)
        if lo - base > 3:   # below the hall: a slot with precast louvres. There is something in there that wants air.
            a, b, c = base + .8, lo - 1.1, X - g * .55; m.quad(*[(c, y, q) for y, q in ((a, z - w / 2), (a, z + w / 2), (b, z + w / 2), (b, z - w / 2))][::(1 if g < 0 else -1)], DARK)
            if near:
                for i in range(1, round((b - a) / 1.5)): y = a + i * 1.5; m.quad(*[(X - g * q, v, r) for q, v, r in ((.5, y + .55, z - w / 2), (.08, y, z - w / 2), (.08, y, z + w / 2), (.5, y + .55, z + w / 2))][::(-1 if g < 0 else 1)], CON)
        for q in (-1, 1): f = z + q * (w / 2 + .34); B(0, .95, base, hi + 1.0, f - .34, f + .34, LIGHT, cell=9)
        B(0, 1.15, lo - .75, lo - .15, z - w / 2, z + w / 2, LIGHT, skip='zZ'); near and B(0, .75, hi + .3, hi + 1.0, z - w / 2, z + w / 2, LIGHT, skip='zZ')
    edge = sorted([z0, *[v for z, w, *_ in wins if near for v in (z - w / 2 - .68, z + w / 2 + .68)], z1])
    for y in (12.0, 24.0, 40.0):   # where the floors are
        if y < s.top - 6:
            for a, b in list(zip(edge, edge[1:]))[::2]:
                if b - a > .4: B(0, .3, y - .45, y + .25, a, b, LIGHT, skip='zZ'); near and B(0, .36, y + .25, y + .38, a, b, BRASS, skip='yzZ')
    crown(m, s.top, lambda a, b, y0, y1, k, **o: B(a, b, y0, y1, z0, z1, k, **o))
    if near:
        n = int((z1 - z0) / 1.75)
        for i in range(n): z = z0 + (i + .5) * (z1 - z0) / n; B(0, .95, s.top - 2.5, s.top - 1.5, z - .32, z + .32, LIGHT, skip='Y')
def crown(m, top, B):
    B(-.5, 1.35, top - 1.5, top - .55, LIGHT, skip='', cell=8); B(-.5, .35, top - .55, top + .35, CON, skip='y', cell=8); B(-.55, .42, top + .35, top + .55, BRASS, skip='')

def gable(m, s, low):
    """The end wall that looks towards the door, from `low` (the roof before it) up: no window looks this way, so it is all piers and shadow. The middle one carries on from stage to stage, up to the clock."""
    Z, X = s.z1 + OUT, s.X; B = lambda x0, x1, y0, y1, a, b, k, skip='yz', **o: m.box(x0, x1, y0, y1, Z + a, Z + b, k, skip=skip, **o); holes = []; near = m.near; mid = 8.2; top = s.top
    if s.i:   # narrow slots between piers, either side of the middle
        n = max(2, round((X - mid - 2.4) / 2.6)); p = (X - 2.2 - mid) / n
        for g in (-1, 1): holes += [(*sorted((g * (mid + (j + .5) * p - .5), g * (mid + (j + .5) * p + .5))), low + 2.2, top - 3.6, .7) for j in range(n)]
    wall(m, 'z', Z, -X, X, low if s.i else 0, top - 1.5, holes, 1)
    for a, b, lo, hi, d in holes: m.quad((a, lo, Z - d), (b, lo, Z - d), (b, hi, Z - d), (a, hi, Z - d), DARK)
    if s.i:
        B(-mid, mid, low, top + 1.6, -.6, .9, CON, cell=4.5); B(-mid - .3, mid + .3, top + 1.6, top + 2.3, -.8, 1.2, LIGHT, skip=''); near and B(-mid - .2, mid + .2, top + 2.3, top + 2.5, -.7, 1.1, BRASS)
        for x in (-6.2, -3.1, 0, 3.1, 6.2): B(x - .55, x + .55, low, top + .7, .9, 1.7, LIGHT, cell=6); B(x - .7, x + .7, top - .1, top + .7, .9, 1.9, LIGHT, skip='z')
    for g in (-1, 1):   # corner pylons, a head taller than the parapet
        x = g * (X - 1.1); x0, x1 = sorted((g * (X - 2.2), g * (X + 1.45))); y0 = low if s.i and s.X <= S[s.i - 1].X else 0; m.box(x0, x1, top - 2, top + 1.5, Z - 3.4, Z + 1.45, CON, cell=5); m.box(x0, x1, y0, top - 2, Z - .2, Z + 1.45, CON, skip='yYz', cell=5); m.box(*sorted((g * (X - .2), g * (X + 1.45))), y0, top - 2, Z - 3.4, Z - .2, CON, skip='yYZ', cell=5); m.box(x0 - .25, x1 + .25, top + 1.5, top + 2.1, Z - 3.65, Z + 1.7, LIGHT, skip=''); m.box(x0 + .6, x1 - .6, top + 2.1, top + 3.2, Z - 2.8, Z + .85, LIGHT); m.box(x0 + .5, x1 - .5, top + 3.2, top + 3.4, Z - 2.9, Z + .95, BRASS, skip='')
        if near:
            for q in (-.75, .75): m.box((x0 + x1) / 2 + q - .22, (x0 + x1) / 2 + q + .22, (low if s.i else 3) + 1, top + .4, Z + 1.45, Z + 1.75, LIGHT, skip='yz')
    crown(m, top, lambda a, b, y0, y1, k, skip='', **o: B(-X, X, y0, y1, a, b, k, skip=skip, **o))
def back(m, s): Z = s.z0 - OUT; wall(m, 'z', Z, -s.X, s.X, 0, s.top - 1.5, [], -1); crown(m, s.top, lambda a, b, y0, y1, k, **o: m.box(-s.X, s.X, y0, y1, Z - b, Z - a, k, **o))
def shoulders(m, s):
    """A stage wider than the one before it shows its corner beside that one, all the way down."""
    p = S[s.i - 1]; Z = s.z1 + OUT
    if s.X > p.X:
        for g in (-1, 1): x0, x1 = sorted((g * p.X, g * s.X)); m.sheet((x0, 0, Z), (x1 - x0, 0, 0), (0, p.top, 0), CON, 4.5, tint=.5)

# ── the front door
def door(m):
    s = S[0]; Z = s.z1 + OUT; near = m.near; F = Z + 3.4; W, P = 9.6, 4.3; H, L = 24.2, 12.6; B = m.box
    for g in (-1, 1):
        x0, x1 = sorted((g * P, g * W)); fl = [(*sorted((g * (P + 1.2 + j * 1.45), g * (P + 1.75 + j * 1.45))), 3.4, L + .2, .5) for j in range(3)] if near else []; wall(m, 'z', F, x0, x1, 1.2, L + 1.2, fl, 1); [m.quad((a, lo, F - d), (b, lo, F - d), (b, hi, F - d), (a, hi, F - d), DARK) for a, b, lo, hi, d in fl]
        B(x0, x1, 0, L + 1.2, Z - .2, F, CON, skip='yzZY', cell=4.5); B(x0 - .25, x1 + .25, 0, 1.2, Z, F + .3, DARK)
    wall(m, 'z', F, -W, W, L + 1.2, H, [], 1); B(-W, W, L + 1.2, H, Z - 1, F, CON, skip='yZ', cell=4.5); B(-P, P, L, L + 1.2, Z, F - .4, CON, skip='zY'); B(-P, P, L - .25, L + 1.2, F - .4, F + .3, LIGHT, skip='z')
    B(-W - .35, W + .35, H, H + .8, Z - 1.3, F + .5, LIGHT, skip=''); B(-W - .2, W + .2, H + .8, H + 1.0, Z - 1.2, F + .35, BRASS); B(-7, 7, H + 1, H + 3.2, Z - .8, F - .3, CON); B(-7.25, 7.25, H + 3.2, H + 3.7, Z - 1, F - .05, LIGHT, skip=''); B(-4.4, 4.4, H + 3.7, H + 5.6, Z - .3, F - .9, CON); B(-4.6, 4.6, H + 5.6, H + 5.95, Z - .5, F - .7, BRASS, skip='')
    for j in range(5): B(-6.6 + j * .35, 6.6 - j * .35, j * .1, j * .1 + .1, F - 1, F + 4.2 - j * .62, PAVING, skip='yz', tint=.3 + .1 * j)
    y0 = .5; b = Z + .15; B(-P, P, y0, L, Z - .1, b, DARK, skip='yzxX')
    # Transom with the name of the house, and above it a bronze screen as high as the porch.
    B(-P, P, 4.4, 6.5, b, b + .9, BRONZE, skip='zxX'); B(-P, P, 4.3, 4.45, b, b + 1.1, BRASS, skip='zxX'); B(-P, P, 6.45, 6.6, b, b + 1.1, BRASS, skip='zxX')
    if near:
        for i in range(13): x = -P + (i + .5) * 2 * P / 13; B(x - .09, x + .09, 6.6, L, b, b + .5, BRASS if i % 3 == 0 else BRONZE, skip='yYz')
        for y in (8.6, 10.6): B(-P, P, y - .1, y + .1, b, b + .42, BRONZE, skip='zxX')
        m.text('HEAD OFFICE', (0, 5.1, b + .9), .7, GILT, 1.12, .14)
        m.text('MERIDIAN COMPANY', (0, L + 2.15, F), 1.4, GILT, 1.12, .24)
    else: B(-8, 8, L + 2.15, L + 3.6, F, F + .1, GILT, skip='yYxXz')
    B(-W + .8, W - .8, L + 1.55, L + 1.7, F, F + .18, BRASS, skip='z'); B(-W + .8, W - .8, L + 4.1, L + 4.25, F, F + .18, BRASS, skip='z')
    # The seal: a wheel with twelve spokes, as in the carpet of the boardroom.
    c = (0, 20.6, F); n = (0, 0, 1); sg = 40 if near else 16; m.ring(c, 3.1, 2.62, n, .3, GILT, sg)
    if near:
        m.ring(c, 1.28, 1.08, n, .24, GILT, 28); m.ring(c, .42, 0, n, .34, GILT, 16); m.disc((0, 20.6, F + .03), 2.62, n, BRONZE, 40)
        for i in range(12): t = math.tau * i / 12; u = Vector((math.sin(t), math.cos(t), 0)); v = Vector((math.cos(t), -math.sin(t), 0)) * .07; a, e = Vector((0, 20.6, F + .2)) + u * 1.32, Vector((0, 20.6, F + .2)) + u * 2.6; m.quad(*map(tuple, (a - v, a + v, e + v, e - v)), GILT)
    # The revolving door: a drum of glass with four wings in it, side doors that have never been opened.
    dc = next(k for k in SECS[0]['colliders'] if k['name'] == 'revolving_door'); r = dc['s'][0] / 2 + .1; zc = b + .5
    for g in (-1, 1): x0, x1 = sorted((g * (r + .25), g * (P - .3))); B(x0, x1, y0, 4.3, b, b + .25, BRONZE, skip='yz'); B(x0 + .22, x1 - .22, 1.3, 4.0, b + .2, b + .28, WARM, skip='yYxXz'); B(x0 + .22, x1 - .22, .75, 1.1, b + .2, b + .3, BRASS, skip='z')
    if near:
        q = lambda t, y, R=r: (math.sin(t) * R, y, zc + math.cos(t) * R); A = [-1.35 + .27 * i for i in range(11)]
        for t, u in zip(A, A[1:]):
            if abs(t + u) > .9: m.quad(q(t, y0), q(u, y0), q(u, 3.5), q(t, 3.5), GLASS)
            m.quad(q(t, 3.5), q(u, 3.5), q(u, 4.3), q(t, 4.3), BRONZE); m.quad(q(t, 3.45, r + .06), q(u, 3.45, r + .06), q(u, 3.62, r + .06), q(t, 3.62, r + .06), BRASS)
        for t in (-1.35, -.54, .54, 1.35): m.tube(q(t, y0), q(t, 3.5), .07, BRASS, 6)
        for t in (.45, .45 + math.pi / 2): d = Vector((math.sin(t), 0, math.cos(t))) * (r - .1); m.bar(Vector((0, y0 + .1, zc)) - d, Vector((0, y0 + .1, zc)) + d, .14, BRASS); m.bar(Vector((0, 1.5, zc)) - d, Vector((0, 1.5, zc)) + d, .1, BRASS); m.bar(Vector((0, 3.3, zc)) - d, Vector((0, 3.3, zc)) + d, .14, BRASS); [m.bar(Vector((0, y0, zc)) + d * e, Vector((0, 3.4, zc)) + d * e, .09, BRASS) for e in (-1, 1)]
        m.tube((0, y0, zc), (0, 3.4, zc), .08, BRASS, 6)
    B(-r - .1, r + .1, y0, 3.5, b, b + .04, WARM, skip='yYxXz')
    # Ink blue: one lamp over the door, as over every company door, and two lanterns on the pylons.
    lantern(m, (0, 7.4, b + 1.0), .42, 1.1)
    for g in (-1, 1): lantern(m, (g * 6.95, 9.6, F + .75), .5, 2.4); near and m.bar((g * 6.95, 8.4, F), (g * 6.95, 8.2, F + .75), .18, BRASS)
def lantern(m, c, r, h):
    x, y, z = c; n = 10 if m.near else 5; m.tube((x, y - h / 2, z), (x, y + h / 2, z), r, INK, n)
    if m.near:
        m.tube((x, y + h / 2, z), (x, y + h / 2 + .4, z), r + .14, BRASS, n, r2=.12); m.tube((x, y - h / 2 - .3, z), (x, y - h / 2, z), .14, BRASS, n, r2=r + .12)
        for i in range(5): t = math.tau * i / 5; m.bar((x + math.cos(t) * (r + .06), y - h / 2, z + math.sin(t) * (r + .06)), (x + math.cos(t) * (r + .06), y + h / 2, z + math.sin(t) * (r + .06)), .06, BRASS)

# ── the clock
def clock(m):
    yc, zc, R, r = CLOCK; near = m.near; y0, y1 = S[3].top - 1, yc + 8.4; B = lambda h, a, b, k, skip='y', **o: m.box(-h, h, a, b, zc - h, zc + h, k, skip=skip, **o)
    B(R, y0, y1, CON, cell=4.5); B(R + .5, y0, y0 + 4.5, LIGHT, skip='', cell=6)
    for a in (-1, 1):
        for b in (-1, 1): x, z = a * (R - .9), zc + b * (R - .9); m.box(x - 1.35, x + 1.35, y0, y1 + 2.4, z - 1.35, z + 1.35, LIGHT, cell=6); m.box(x - 1.6, x + 1.6, y1 + 2.4, y1 + 2.9, z - 1.6, z + 1.6, LIGHT, skip=''); m.box(x - .8, x + .8, y1 + 2.9, y1 + 4.2, z - .8, z + .8, LIGHT); near and m.box(x - .9, x + .9, y1 + 4.2, y1 + 4.4, z - .9, z + .9, BRASS, skip='')
    B(R + .55, y1, y1 + .9, LIGHT, skip=''); near and B(R + .4, y1 + .9, y1 + 1.1, BRASS)
    # Above the dials: the bell chamber with its louvres, stepped in, then a brass cap, a blue lamp and a mast.
    B(6.0, y1, y1 + 5.6, DARK); B(6.4, y1 + 5.6, y1 + 6.4, LIGHT, skip=''); B(4.4, y1 + 6.4, y1 + 9, CON); B(4.7, y1 + 9, y1 + 9.4, BRASS, skip=''); h = y1 + 9.4; m.add([(-4, h, zc + 4), (4, h, zc + 4), (4, h, zc - 4), (-4, h, zc - 4), (-1, h + 4.4, zc + 1), (1, h + 4.4, zc + 1), (1, h + 4.4, zc - 1), (-1, h + 4.4, zc - 1)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], BRASS); lantern(m, (0, h + 5.6, zc), .85, 2.0); m.tube((0, h + 6.6, zc), (0, h + 15, zc), .16, IRON, 5, r2=.06)
    for n in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)):
        n = Vector(n); u = Vector((0, 1, 0)).cross(n); up = Vector((0, 1, 0)); c = Vector((0, yc, zc)) + n * R; at = lambda a, y, d: tuple(c + u * a + up * y + n * d)
        m.ring(c, r + .55, r, n, .5, BRASS, 40 if near else 18); m.disc(c + n * .1, r, n, DIAL, 40 if near else 18)
        for i in range(12 if near else 0):
            t = math.tau * i / 12; e = u * math.sin(t) + up * math.cos(t); v = (u * math.cos(t) - up * math.sin(t)) * (.2 if i % 3 else .3); a, b = c + n * .14 + e * r * (.76 if i % 3 else .68), c + n * .14 + e * r * .95; m.quad(*map(tuple, (a - v, a + v, b + v, b - v)), BLACK)
        for k, L, w, d in ((HOUR, .56, .3, .22), (MINUTE, .86, .2, .3)): m.quad(at(-w, -r * .16, d), at(w, -r * .16, d), at(w * .6, r * L, d), at(-w * .6, r * L, d), k)
        near and m.ring(c + n * .3, .4, 0, n, .06, BRASS, 12)
        # Ribs that run up to the dial, and louvres above it.
        for a in ((-4.2, -2.1, 0, 2.1, 4.2) if near else (-3, 0, 3)):
            hi = yc - math.sqrt(max((r + .55) ** 2 - a * a, 0)) - .5; P = [at(a - .4, 0, 0), at(a + .4, 0, .5)]; m.box(*sorted((P[0][0], P[1][0])), y0 + 4, hi, *sorted((P[0][2], P[1][2])), LIGHT)
        if near:
            for i in range(6): y = y1 + 1.3 + i * .68; q = Vector((0, y, zc)) + n * 6.0; m.quad(*map(tuple, (q - u * 4.4 + n * .5, q + u * 4.4 + n * .5, q + u * 4.4 + up * .42, q - u * 4.4 + up * .42)), GALV)

# ── the roofs
def roofs(m):
    near = m.near; B = m.box
    for s in S:
        a = s.z0 + (OUT if s.i < 3 else -OUT); m.sheet((-s.X, s.top - .5, s.z1 + OUT), (2 * s.X, 0, 0), (0, 0, a - s.z1 - OUT), ROOF, 8, tint=.5); y = s.top - .5
        for x, z, kind in s.hoists:   # where a hoist comes up there is its winding house, and over it the sheave
            w, d, h = (2.6, 2.3, 4.2) if kind == 'hoist' else (3.6, 2.4, 5.2); B(x - w, x + w, y, y + h, z - d, z + d, CON, cell=4); B(x - w - .3, x + w + .3, y + h, y + h + .45, z - d - .3, z + d + .3, LIGHT, skip='')
            if near:
                for g in (-1, 1):
                    for i in range(4): q = y + 1.2 + i * .6; f = x + g * w; m.quad(*[(f + g * e, v, k) for e, v, k in ((.3, q, z - 1.4), (.3, q, z + 1.4), (0, q + .4, z + 1.4), (0, q + .4, z - 1.4))][::(1 if g < 0 else -1)], GALV)
                B(x - .7, x + .7, y, y + 2.3, z + d, z + d + .08, OXIDE, skip='yz')
            y2 = y + h + .45; r = 1.35; t = y2 + 2.5
            for g in (-1, 1): [m.bar((x + g * .7, y2, z + e * 1.9), (x + g * .5, t, z), .2, IRON) for e in (-1, 1)]
            m.bar((x - .75, t, z), (x + .75, t, z), .22, IRON)
            if near:
                sg = 16; P = [(math.cos(math.tau * i / sg), math.sin(math.tau * i / sg)) for i in range(sg)]
                for q, w1 in ((r, .16), (r - .24, .16)): m.add([(x + e * w1, t + b * q, z + a_ * q) for e in (-1, 1) for a_, b in P], [(i, sg + i, sg + (i + 1) % sg, (i + 1) % sg)[::(1 if q == r else -1)] for i in range(sg)], OXIDE)
                for e in (-1, 1): m.add([(x + e * .16, t + b * q, z + a_ * q) for q in (r - .24, r) for a_, b in P], [(i, sg + i, sg + (i + 1) % sg, (i + 1) % sg)[::e] for i in range(sg)], OXIDE)
                for i in range(3): e = math.pi * i / 3; m.bar((x, t - math.sin(e) * r, z - math.cos(e) * r), (x, t + math.sin(e) * r, z + math.cos(e) * r), .12, OXIDE)
                m.bar((x, t, z + r), (x, y2, z + r), .06, BLACK)
            else: m.disc((x + .1, t, z), r, (1, 0, 0), OXIDE, 8); m.disc((x - .1, t, z), r, (-1, 0, 0), OXIDE, 8)
    tank(m, (-11.2, S[2].top - .5, -56), 3.7, 5.6, 4.2); tank(m, (10.2, S[1].top - .5, 24), 2.6, 4.0, 3.0)
    B(-9.6, 9.6, S[3].top - .5, S[3].top + 4.2, -124, -91, CON, cell=6); B(-10.1, 10.1, S[3].top + 4.2, S[3].top + 5, -124.5, -91, LIGHT, skip='')
    for g in (-1, 1):
        for i in range(5): z = -96 - i * 6; B(*sorted((g * 9.6, g * 10.1)), S[3].top, S[3].top + 3.4, z - 1.6, z + 1.6, DARK, skip='y' + 'xX'[g < 0])
    if near:
        for x, z, s, r, h in ((-10, 88, 0, .7, 3), (-7.6, 88, 0, .7, 3), (10, 92, 0, .55, 2.6), (-11, 12, 1, .8, 3.4), (-11, 8.5, 1, .8, 3.4), (12.5, -26, 2, .7, 3.2), (-14, -16, 2, .6, 3), (-18, -84, 3, .8, 3.6), (-18, -88, 3, .8, 3.6), (18, -84, 3, .8, 3.6), (-17, -130, 3, .9, 4)):   # cowls
            y = S[s].top - .5; m.tube((x, y, z), (x, y + h, z), r * .7, GALV, 8); m.tube((x, y + h - .1, z), (x, y + h + .5, z), r * 1.25, GALV, 8, r2=r * 1.25); m.tube((x, y + h + .5, z), (x, y + h + 1.0, z), r * 1.25, GALV, 8, r2=.1)
        for s, x, z in ((0, 4, 86), (1, -5, 12), (2, 12, -40), (3, -17, -118)): y = S[s].top - .5; B(x - 2, x + 2, y + .3, y + 2.1, z - 3.2, z + 3.2, GALV); m.tube((x, y + 1.2, z + 3), (x, y + 1.2, z + 7), .45, GALV, 8)
    riser(m)
def tank(m, c, r, h, leg):
    x, y, z = c; n = 20 if m.near else 9; Y = y + leg
    for i in range(6): t = math.tau * (i + .5) / 6; a, b = math.cos(t) * r * .82, math.sin(t) * r * .82; m.bar((x + a, y, z + b), (x + a, Y, z + b), .26, IRON); t2 = math.tau * (i + 1.5) / 6; m.near and m.bar((x + a, y + .2, z + b), (x + math.cos(t2) * r * .82, Y - .2, z + math.sin(t2) * r * .82), .1, IRON)
    m.tube((x, Y, z), (x, Y + .3, z), r + .15, IRON, n, caps=True); m.tube((x, Y + .3, z), (x, Y + h * .55, z), r, PAINT, n); m.tube((x, Y + h * .55, z), (x, Y + h * .75, z), r + .02, OXIDE, n); m.tube((x, Y + h * .75, z), (x, Y + h, z), r, PAINT, n); m.tube((x, Y + h, z), (x, Y + h + r * .45, z), r + .22, GALV, n, r2=.2)
    if m.near: m.tube((x, y, z), (x, Y, z), .28, OXIDE, 8); [m.bar((x + r + .1, Y - leg, z + q), (x + r + .1, Y + h + .6, z + q), .08, IRON) for q in (-.25, .25)]
def riser(m):
    """The message tubes of the house climb its steps outside: a bundle of five up every end wall and over every roof."""
    if not m.near: return
    for i in range(5):
        x = 10.6 + i * .42; P = [(x, S[0].top + .4, 98), (x, S[0].top + .4, S[1].z1 + 1.75)]
        for a in (1, 2, 3): s, z = S[a], S[a].z1 + 1.75; P += [(x, s.top + 1.0, z), (x, s.top + 1.0, S[a + 1].z1 + 1.75 if a < 3 else -80)]
        for a, b in zip(P, P[1:]): m.tube(a, b, .15, BRASS, 5)
    for a in (1, 2, 3):
        for k in range(int((S[a].top - S[a - 1].top) / 3)): y = S[a - 1].top + 2 + k * 3; m.box(10.2, 12.7, y, y + .25, S[a].z1 + 1, S[a].z1 + 2.0, IRON, skip='z')

# ── what comes and goes at its foot
def trestle(m, x, z, H, w=1.6, tray=0):
    for a in (-1, 1): [m.bar((x + b * 1.5, 0, z + a * w), (x + b * .4, H, z + a * w * .45), .3, TIMBER) for b in (-1, 1)]
    for y in ((H * .33, H * .68) if m.near else (H * .5,)): k = y / H; q = w * (1 - .55 * k); m.bar((x, y, z - q - .3), (x, y, z + q + .3), .22, TIMBER)
    if m.near: m.bar((x + 1.1, H * .02, z - w), (x + .7, H * .66, z + w * .62), .16, TIMBER); m.bar((x + 1.1, H * .02, z + w), (x + .7, H * .66, z - w * .62), .16, TIMBER)
    m.box(x - .7, x + .7, H, H + .3, z - w * .45 - tray, z + w * .45 + tray, TIMBER, skip='')
def lines(m):
    near = m.near; X = S[0].X
    # The message tubes to the town: out of the front hall on the right, between two windows, on trestles.
    z, y = 94.5, 12.4; m.box(X, X + 1.6, y - 1.4, y + 1.8, z - 1.9, z + 1.9, DARK, skip='x'); m.box(X, X + 1.9, y + 1.8, y + 2.15, z - 2.1, z + 2.1, LIGHT, skip='x')
    for x in (32, 46.5, 69.5, 110, 150): trestle(m, x, z, y - .4, 1.9, .6)   # the houses of the town begin at x 36 (streets() in town.js): these stand in its lanes, and between them posts on the roofs
    for x, h in ((58, 7.2), (80, 4.1), (95, 7.3), (120, 10.6), (138, 7.1)): [m.bar((x, h - .8, z + g * .8), (x, y - .4, z + g * .8), .2, TIMBER) for g in (-1, 1)]; m.box(x - .2, x + .2, y - .4, y - .1, z - 1.3, z + 1.3, TIMBER, skip='')
    for i in range(5 if near else 1): q = z - 1.0 + i * .5 if near else z; m.tube((X + 1.5, y + .1, q), (150, y + .1, q), .17 if near else .5, BRASS, 6 if near else 4)
    m.box(149.4, 151.8, 0, y + 1, z - 1.6, z + 1.6, CON)
    # The ropeway: a loading bay on brackets, high in the side of Records, and the same trestles as in the streets.
    z, H = ROPE_Z, ROPE_Y; m.box(X, X + 6, H - 5.4, H - 4.8, z - 2.4, z + 2.4, LIGHT, skip=''); m.box(X, X + 6.6, H + 2.2, H + 2.7, z - 2.5, z + 2.5, LIGHT, skip=''); m.box(X, X + .3, H - 4.8, H + 2.2, z - 1.8, z + 1.8, BLACK, skip='xyY')
    for g in (-1, 1): m.box(X, X + 5.8, H - 4.8, H + 2.2, z + g * 2.0 - .25, z + g * 2.0 + .25, CON, skip='xyY'); m.bar((X, 1.5, z + g * 1.7), (X + 5.6, H - 5.3, z + g * 1.7), .5, CON)
    for x in (46, 88.4, 121, 150): trestle(m, x, z + 2.7, H + .5, 1.6); m.box(x - .2, x + .2, H + .5, H + .8, z - .5, z + 2.7, TIMBER, skip='')
    m.tube((X + .3, H + .1, z), (ROPE_X[1], H + .1, z), .05 if near else .12, BLACK, 4)
    if near:
        for i in range(12): x = ROPE_X[0] + i * 12; m.tube((x, H - 3.0, z), (x, H - 2.0, z), .72, BUCKET, 7, r2=.95, caps=True); [m.bar((x, H - 1.9, z + g * .9), (x, H, z + g * .2), .1, BUCKET) for g in (-1, 1)]
    x = ROPE_X[1]; m.box(x - 2.6, x + 3.4, H - 5, H + 2.4, z - 2.8, z + 2.8, TIMBER, skip='x'); m.box(x - 3.2, x + 4, H + 2.4, H + 2.8, z - 3.4, z + 3.4, IRON, skip=''); m.box(x + .5, x + .6, H - 5, H + 2.4, z - 2.8, z + 2.8, BLACK, skip='XyYzZ')
    for g in (-1, 1): [m.bar((x + e, 0, z + g * 2.6), (x + e, H - 5, z + g * 2.6), .35, TIMBER) for e in (-2.4, 3.2)]
    # The end of the company line, and the goods dock it was laid for.
    m.box(18, 27, 0, 1.2, -66, -14, LIGHT, skip='yx'); m.box(17, 29, 6.2, 6.7, -67, -13, LIGHT, skip='x')
    for z in range(-62, -13, 8): m.box(26, 26.6, 1.2, 6.2, z - .3, z + .3, CON, skip='yY')
    if not near:   # in the town the ground does not know this line
        a = math.radians(53.9); d, n = Vector((math.sin(a), 0, -math.cos(a))), Vector((math.cos(a), 0, math.sin(a)))
        for i in range(2):
            o = Vector((40, .06, -34)) + n * 5.6 * i; e = o + d * 130; m.quad(*map(tuple, (o + n * 1.8, e + n * 1.8, e - n * 1.8, o - n * 1.8)), DARK)
            for g in (-1, 1): q = Vector((0, .1, 0)) + n * g * .75; m.bar(o + q, e + q, .16, IRON)
def forecourt(m):
    Z = S[0].z1 + OUT + 3.4
    if not m.near: return
    m.sheet((-13, .06, 152), (26, 0, 0), (0, 0, Z + 4 - 152), PAVING, 6, tint=.5)
    for g in (-1, 1):
        m.box(*sorted((g * 13, g * 13.6)), 0, .55, Z + 1, 152, LIGHT, skip='y', cell=8)
        for z in (133, 148):
            x = g * 11.4; m.tube((x, 0, z), (x, .7, z), .42, DARK, 8, r2=.3, caps=True); m.tube((x, .7, z), (x, 5.2, z), .13, IRON, 6, r2=.08); m.tube((x, 5.2, z), (x, 5.45, z), .1, BRASS, 8, r2=.4); m.tube((x, 5.45, z), (x, 6.25, z), .34, INK, 8); m.tube((x, 6.25, z), (x, 6.6, z), .46, BRASS, 8, r2=.05)

def build(near):
    m = Mesh(near); low = 0
    for s in S:
        for g in (-1, 1): flank(m, s, g)
        gable(m, s, low - .5); s.i and shoulders(m, s); low = s.top
    back(m, S[3]); door(m); clock(m); roofs(m); lines(m); forecourt(m); m.node('near' if near else 'far'); return m
def shade(m, samples, distance=7):
    """Ambient occlusion for every corner, taken a hand inside its face: corners buried in the next casting would all be black. Those that still are get what the rest of their face has."""
    sc = bpy.context.scene; me = m.o.data; vs, fs, no = [], [], []
    for p in me.polygons:
        P = [me.vertices[i].co for i in p.vertices]; c = sum(P, Vector()) / len(P); k = len(vs); vs += [q + (c - q) * min(.35, .3 / max((c - q).length, 1e-4)) + p.normal * .012 for q in P]; fs.append(tuple(range(k, k + len(P))))
    q = bpy.data.meshes.new('ao'); q.from_pydata(vs, [], fs); o = bpy.data.objects.new('ao', q); sc.collection.objects.link(o); q.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER'); q.color_attributes.active_color = q.color_attributes['lit']; bpy.ops.mesh.primitive_plane_add(size=900, location=(0, 0, 0)); ground = bpy.context.object
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.world.light_settings.distance = distance; sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO')
    b = np.empty(len(q.loops) * 4, np.float32); q.color_attributes['lit'].data.foreach_get('color', b); v = np.clip(b.reshape(-1, 4)[:, 0], 0, 1); bpy.data.objects.remove(o); bpy.data.objects.remove(ground); lt = np.array([len(f) for f in fs]); at = np.cumsum(lt) - lt; ok = v > .05
    n = np.add.reduceat(ok.astype(np.float32), at); mean = np.add.reduceat(v * ok, at) / np.maximum(n, 1); v = np.where(ok, v, np.repeat(np.where(n > 0, mean, .5), lt)); print(f'[tower] occlusion: {100 * (1 - ok.mean()):.1f}% of the corners are buried'); return v
hp.reset(); done = []
for near in (True, False):
    for d in done: bpy.context.scene.collection.objects.unlink(d.o)   # each is baked by itself
    m = build(near); done.append(m); bpy.context.view_layer.update(); ao = shade(m, 16 if FAST else 96); me = m.o.data; ca = me.color_attributes.new('masks', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca; ca.data.foreach_set('color', np.column_stack([ao, *m.out]).astype(np.float32).ravel())
for d in done[:-1]: bpy.context.scene.collection.objects.link(d.o)
if '--preview' in sys.argv: done[1].o.hide_render = True; hp.preview(sys.argv[sys.argv.index('--preview') + 1], cam=(-70, 30, 230), target=(0, 32, 0), fov=40, sun=(-.679, .656, -.329))
hp.export('convoy/office_tower.glb')
