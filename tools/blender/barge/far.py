"""The whole Cut from the town to the sea in one model for the cutscenes, no collision.  run.sh tools/blender/barge/far.py [--fast] [preview <dir>]   ->  convoy/cut_far.glb
World metres: put it at the origin and it lies exactly where the sections lie (cars8 in layout.json). Nodes `wharf`, `flight`, `dock`, `harbour`, `FLOATS` (the barges, at the rest of their pounds), `RECEIVER` (standing in Basin One; its origin is the middle of its deck) with `JIB` (turns about local y) and the empty `LANTERN` in its lamp.
Complete as it is: the light of the lamps is baked into masks.b, their glare are cards (M_bf_halo), the water is a sheet at the rest of every pound (nodes WATER_<section>_<pound>). Budget 60k triangles."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *
hp.reset(); SEC = LAYOUT['cars8']; F = lambda n: f'M_bf_{n}'; STONE, MUD, FLAG, SLATE, WOOD, RAW, IRON, SALT, RED, CREAM, BLUE, DARK, PANE, STEEL = map(F, ('stone', 'stone*', 'flag', 'slate', 'wood', 'wood*', 'iron', 'salt', 'red', 'cream', 'blue', 'dark', 'pane', 'steel')); GAIN = 2.2; STEP = 1.7; SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; y = Yard(5)
def world(s, e): x, h, z = s['at']; return e[0] + x, e[1] + x, e[2] + h, e[3] + h, e[4] + z, e[5] + z
SOLID = [(world(s, ext(c)), c['name'], s['id']) for s in SEC for c in s['colliders'] if c['type'] == 'box' and c['kind'] in ('quay', 'wall', 'culvert', 'cabin') and not c.get('rx')]
def inside(p, me): return any(e is not me and e[0] < p[0] < e[1] and e[2] < p[1] < e[3] and e[4] < p[2] < e[5] for e, _, _ in SOLID)
def steps(a, b, w, at=()): n = max(1, round((b - a) / w)); q = sorted({round(lerp(a, b, i / n), 4) for i in range(n + 1)} | {round(k, 4) for k in at if a + .15 < k < b - .15}); return q
def mass(e, line=None, mat=STONE, step=STEP, skip=''):
    """A block of masonry as the faces one can see, in squares that lamplight can be laid on. line: where the water stands when it is high: under it the stone is dark (the wear mask)."""
    lo, hi = (e[0], e[2], e[4]), (e[1], e[3], e[5])
    for ax in range(3):
        for g in (-1, 1):
            if (ax, g) == (1, -1) or 'lrbtkf'[ax * 2 + (g > 0)] in skip: continue
            a1, a2 = [a for a in range(3) if a != ax]; U = steps(lo[a1], hi[a1], step, [line] if a1 == 1 and line else ()); W = steps(lo[a2], hi[a2], step, [line] if a2 == 1 and line else ()); P, F, E, ix = [], [], [], {}
            def pt(u, w):
                if (u, w) not in ix: q = [0, 0, 0]; q[ax] = hi[ax] if g > 0 else lo[ax]; q[a1], q[a2] = u, w; ix[u, w] = len(P); P.append(q)
                return ix[u, w]
            for u0, u1 in zip(U, U[1:]):
                for w0, w1 in zip(W, W[1:]):
                    m = [0, 0, 0]; m[ax] = (hi[ax] if g > 0 else lo[ax]) + g * .06; m[a1], m[a2] = (u0 + u1) / 2, (w0 + w1) / 2
                    if inside(m, e): continue
                    q = [(u0, w0), (u1, w0), (u1, w1), (u0, w1)]; f = [pt(*k) for k in q]; a, b, c = (V(P[k]) for k in f[:3]); n = (b - a).cross(c - a); F.append(f if n[ax] * g > 0 else f[::-1]); E.append(1.0 if line and ax != 1 and m[1] < line else .75 if line and m[1] < line - 1 else 0.0)
            if F: y.add(FLAG if ax == 1 and mat == STONE else mat, P, F, E)
def poundline(s, e):
    """High water beside this block, if it stands at a pound."""
    for p in s['pounds']:
        x0, z0, x1, z1 = p['box']
        if e[0] < x1 + .2 and e[1] > x0 - .2 and e[4] < z1 + .2 and e[5] > z0 - .2: return p['high']
def flightof(x0, x1, run, mat=STONE):
    z0, h0, z1, h1 = run; n = max(3, round(abs(h0 - h1) / .4)); d = (z1 - z0) / n; r = (h1 - h0) / n
    for i in range(n): a, b = sorted((z0 + d * i, z0 + d * (i + 1))); t = h0 + r * (i + 1); y.box(mat, x0, x1, h1 - .1 if i % 3 == 0 else t - .5, t + .001 * i, a, b, 0, 'b')
def halo(mat, p): y.add(mat, [(p[0] + a * .2, p[1] + b * .2, p[2]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 2, 3]], None, None, [[(0, 0), (1, 0), (1, 1), (0, 1)]])
for s in SEC:
    X = s['size'][0] / 2; roofed = s.get('roofed'); L = s['size'][2] / 2
    with y.at(s['at']):
        for c in s['colliders']:
            k, n = c['kind'], c['name']; e = ext(c) if c['type'] == 'box' else None
            if c.get('run'): flightof(e[0], e[1], c['run']); continue
            if k in ('quay', 'wall', 'culvert'):
                me = next(q for q, m, i in SOLID if m == n and i == s['id']); y.stack.append(Matrix()); ln = poundline(s, e); skip = ('l' if e[0] <= -X + .01 and k == 'quay' else '') + ('r' if e[1] >= X - .01 and k == 'quay' else ''); mass(me, ln + s['at'][1] if ln else None, step=3.6 if roofed else STEP, skip=skip); y.stack.pop()
                if k == 'wall' and e[3] > 8 and not roofed: y.box(STONE, e[0] - .06, e[1] + .06, e[3], e[3] + .14, e[4] - .06, e[5] + .06, 0, 'b')
            elif k == 'bed': m = [q for q in s['pounds'] if q['id'] == c.get('pound')]; y.sheet('M_bf_flag*', lambda u, v: (lerp(e[0], e[1], u), e[3], lerp(e[4], e[5], v)), max(1, round((e[1] - e[0]) / 5)), max(1, round((e[5] - e[4]) / 5)))
            elif k == 'cabin' and not n.startswith('house'):
                if n.startswith('cabins'):   # a row of keepers' cabins, sheer over the water
                    y.stack.append(Matrix()); mass(next(q for q, m, i in SOLID if m == n and i == s['id'])); y.stack.pop(); m = 4; g = 1 if e[0] < 0 else -1
                    for i in range(m): a, b = lerp(e[4], e[5], i / m), lerp(e[4], e[5], (i + 1) / m); y.box(IRON, e[0] + 6, e[0] + 6.7, e[3], e[3] + 1.5, (a + b) / 2 - .35, (a + b) / 2 + .35, 0, 'b'); f = e[1] if g > 0 else e[0]; [y.box('M_glow_white' if (i + j) % 3 == 0 else DARK, *sorted((f, f + g * .04)), e[3] - 2.4, e[3] - 1.3, q - .45, q + .45, 0, 'lb' if g > 0 else 'rb') for j, q in enumerate((lerp(a, b, .3), lerp(a, b, .7)))]
                else:
                    a, b, h0, h1, p, q = e; y.box(CREAM, a, b, h0, h1 - .9, p, q, 0, 'bt'); m = (a + b) / 2; o = .35; hh = h1 + .15; w = h1 - .95
                    y.add(SLATE, [(a - o, w, p - o), (m, hh, p - o), (b + o, w, p - o), (a - o, w, q + o), (m, hh, q + o), (b + o, w, q + o)], [[3, 4, 1, 0], [4, 5, 2, 1]]); y.add(CREAM, [(a, w - .1, p), (b, w - .1, p), (m, hh - .15, p), (a, w - .1, q), (b, w - .1, q), (m, hh - .15, q)], [[1, 0, 2], [3, 4, 5]])
                    y.box(IRON, m + .6, m + 1.1, hh - .7, hh + .7, q - 1.2, q - .7, 0, 'b'); [y.box('M_glow_white' if j else DARK, (a + b) / 2 + t - .4, (a + b) / 2 + t + .4, h0 + 1.0, h0 + 2.0, *z, 0, 'b') for j, t in enumerate((-1.1, 1.1)) for z in ((p - .03, p), (q, q + .03))]
            elif k == 'crate' or k == 'barge': y.box(RAW if k == 'crate' else WOOD, *e, 0, 'b')
            elif k == 'bollard': y.cyl(IRON, .3, c['c'][1] - .45, c['c'][1] + .45, (c['c'][0], 0, c['c'][2]), 6, .36, 'b')
            elif k in ('gate', 'door'): y.box(WOOD, *e, 0, ''); [y.box(IRON, e[0], e[1], h - .08, h + .08, e[4] - .04, e[5] + .04, 0) for h in (lerp(e[2], e[3], .25), lerp(e[2], e[3], .75))]
            elif k in ('gatewalk', 'stage'): y.box(RAW, *e, 0, '')
            elif k in ('beam', 'blocks', 'pillar'): y.box(WOOD, *e, 0, 'b')
            elif k == 'paddlegear': x, z = (e[0] + e[1]) / 2, (e[4] + e[5]) / 2; y.box(IRON, x - .2, x + .2, e[2], e[3], z - .2, z + .2, 0, 'b'); y.cyl(IRON, .32, -.06, .06, (x, e[3] - .45, z), 8, axis='x')
            elif k == 'rail' and not (s['id'] == 'harbour' and n.startswith('rail_d')):
                y.box(IRON, e[0], e[1], e[3] - .08, e[3], e[4], e[5]); al = 0 if e[1] - e[0] > e[5] - e[4] else 4; m = max(1, round((e[al + 1] - e[al]) / 2)); 
                for i in range(m + 1): q = list(e); t = lerp(e[al], e[al + 1], i / m); q[al], q[al + 1] = t - .04, t + .04; y.box(IRON, *q, 0, 'bt')
            elif k == 'bars': m = round((e[1] - e[0]) / .9); [y.box(IRON, x - .035, x + .035, e[2], e[3], (e[4] + e[5]) / 2 - .035, (e[4] + e[5]) / 2 + .035, 0, 'bt') for x in (lerp(e[0], e[1], i / m) for i in range(m + 1))]; [y.box(IRON, e[0], e[1], h - .05, h + .05, e[4] + .05, e[5] - .05, 0) for h in (e[2] + .2, e[3] - .1)]
            elif k == 'roof':   # the shed over the dock: slates, and a lantern of dirty glass along the ridge
                a, b, h, _, p, q = e; m = 12; rows = 5
                for g in (-1, 1): y.sheet(SLATE, lambda u, v: (g * lerp(26.5, 4, v), lerp(h, h + 4.4, v), lerp(p - .4, q + .4, u)), 18, rows, (g, 2, 0)); y.box(STONE, *sorted((g * 25.6, g * 26.2)), h - .2, h + .35, p, q, 0, 'b'); y.box(IRON, *sorted((g * 3.9, g * 4.1)), h + 4.2, h + 5.6, p, q, 0, 'b'); [y.box('M_glow_white' if (i * 5) % 7 < 3 else PANE, *sorted((g * 4.1, g * 4.14)), h + 4.65, h + 5.35, lerp(p, q, (i + .12) / m), lerp(p, q, (i + .88) / m), 0, 'btkf') for i in range(m)]; y.sheet(SLATE, lambda u, v: (g * lerp(4.5, 0, v), lerp(h + 5.6, h + 6.5, v), lerp(p - .3, q + .3, u)), 8, 1, (g, 2, 0))
                for z, g in ((p, -1), (q, 1)): y.add(STONE, [(-26, h - .2, z), (26, h - .2, z), (4, h + 4.4, z), (4, h + 5.5, z), (0, h + 6.4, z), (-4, h + 5.5, z), (-4, h + 4.4, z)], [list(range(7)) if g > 0 else list(range(6, -1, -1))])
        for m in s['markers']:
            x, h, z = m['p']
            if m['type'] == 'plate': y.cyl(IRON, .06, h - 1.3, h, (x, 0, z), 5); y.cyl('M_glow_amber', .24, -.05, .05, (x, h, z), 8, axis='z')
            if m['type'] == 'light' and not (roofed and False):   # a post from whatever it stands on, and an arm for those on walls
                fl = max([ext(c)[3] for c in s['colliders'] if c['type'] == 'box' and c['kind'] in ('quay', 'gatewalk') and not c.get('rx') and ext(c)[0] <= x <= ext(c)[1] and ext(c)[4] <= z <= ext(c)[5] and ext(c)[3] < h] or [None], key=lambda q: -99 if q is None else q)
                if fl is not None and h - fl > 2.7: y.box(IRON, x - .05, x + .05, fl, h + .25, z + .16, z + .26, 0, 'b'); y.box(IRON, x - .04, x + .04, h + .2, h + .27, z - .02, z + .2, 0)
                y.cyl(IRON, .22, h + .1, h + .24, (x, 0, z), 7, .05, ''); y.cyl('M_glow_white', .09, h - .06, h + .1, (x, 0, z), 6, caps='a'); halo('M_bf_halo', (x, h, z))
        if s['id'] == 'harbour': c = ext(next(q for q in s['colliders'] if q['name'] == 'capstan')) if False else None; y.cyl(IRON, .75, 5.6, 5.8, (12, 0, -33.4), 10); y.turn(IRON, [(.5, 5.8), (.34, 6.2), (.5, 6.6), (.62, 6.7)], (12, 0, -33.4), 10, caps='b')
    y.node(s['id'], tuple(s['at']))
# ── the water, at rest
for s in SEC:
    for p in s['pounds']:
        with y.at(s['at']): [y.add(F('water'), [(q[0], p[p['rest']], q[1]), (q[2], p[p['rest']], q[1]), (q[2], p[p['rest']], q[3]), (q[0], p[p['rest']], q[3])], [[3, 2, 1, 0]]) for q in (p['box'], p.get('channel')) if q]
        y.node(f"WATER_{s['id']}_{p['id']}", tuple(V(s['at']) + V((0, p[p['rest']], 0))))
# ── the floats
for s in SEC:
    for p in s['pounds']:
        for f in p['floats']:
            w, l = dict(barge=(2.5, 9), lighter=(1.7, 4.5), pontoon=(1.5, 1.5))[f['kind']]; top = p[p['rest']] + LAYOUT['lock']['free']; r = l * .2
            with y.at((f['x'] + s['at'][0], top + s['at'][1], f['z'] + s['at'][2]), (0, f['ry'], 0)):
                y.add(WOOD, [(a * w, 0, z) for z in (-l, l) for a in (-1, 1)] + [(a * w, -.5, z) for z in (-l, l) for a in (-1, 1)] + [(a * w, -1.2, z) for z in (-l + r, l - r) for a in (-1, 1)], [[2, 3, 1, 0], [0, 1, 5, 4], [4, 5, 9, 8], [3, 2, 6, 7], [7, 6, 10, 11], [1, 3, 7, 5], [5, 7, 11, 9], [2, 0, 4, 6], [6, 4, 8, 10]], None, (0, 0, 1))
                if f['kind'] == 'barge': [y.plank(*q, WOOD, 0, 'b') for q in ((-1.55, -1.4, 0, 1.1, -6, 4.6), (1.4, 1.55, 0, 1.1, -6, 4.6), (-1.4, 1.4, 0, 1.1, -6, -5.85), (-1.4, 1.4, 0, 1.1, 4.45, 4.6))]; y.sheet(SALT, lambda u, v: (lerp(-1.4, 1.4, u), .72 + .06 * math.sin(v * 9) * math.sin(u * 5), lerp(-5.85, 4.45, v)), 3, 7); y.box(RED, -1.3, 1.3, 0, 1.3, 5.6, 7.6, 0, 'b')
                if f['kind'] == 'lighter': y.box(RAW, -1.45, -.35, 0, 1.1, -3.15, -2.05, 0, 'b')
y.node('FLOATS')

# ── the Receiver, as far off: a pontoon on four legs, a crane that slews, its lamp. Frame: the harbour's, deck at 5.6.
H = next(s for s in SEC if s['id'] == 'harbour'); T = 5.6; BLACK = 'M_bf_hull'; O = V(H['at'])
def lattice(a, b, wa, wb, n, r=.10, up=(1, 0, 0), mat=CREAM):
    """A box girder of four chords from a to b, wa to wb wide (width, height), braced in n bays."""
    a, b = V(a), V(b); d = (b - a).normalized(); x = V(up).cross(d).normalized(); v = d.cross(x); C = lambda t, i: a.lerp(b, t) + x * ((-1, 1, 1, -1)[i] * lerp(wa[0], wb[0], t) / 2) + v * ((-1, -1, 1, 1)[i] * lerp(wa[1], wb[1], t) / 2)
    for i in range(4):
        y.tube(mat, [C(0, i), C(1, i)], r, 4)
        for k in range(n): p, q = (i, (i + 1) % 4) if (k + i) % 2 else ((i + 1) % 4, i); y.tube(mat, [C(k / n, p), C((k + 1) / n, q)], r * .55, 3, False); (k and y.tube(mat, [C(k / n, i), C(k / n, (i + 1) % 4)], r * .5, 3, False))
with y.at(tuple(O)):
    z, w = 15, 8; hull = [(-z, 5.6), (-z, 4.6), (-z + 2.4, 3.2), (z - 2.4, 3.2), (z, 4.6), (z, 5.6)]
    for g in (-1, 1):
        y.add(BLACK, [(g * w, h, q) for q, h in hull], [[5, 0, 1, 4] if g > 0 else [4, 1, 0, 5], [4, 1, 2, 3] if g > 0 else [3, 2, 1, 4]]); y.box(CREAM, *sorted((g * w, g * (w + .03))), 5.0, 5.12, -z, z, 0, 'r' if g < 0 else 'l'); y.box(IRON, *sorted((g * w, g * (w + .18))), 5.36, 5.6, -z, z, 0)
    y.add(BLACK, [(a * w, h, q) for q, h in hull for a in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(5)]); y.sheet(STEEL, lambda u, v: (lerp(-w, w, u), T, lerp(-z, z, v)), 6, 10)
    for c in H['colliders']:
        n, k = c['name'], c['kind']
        if k == 'leg':
            x, m, q = c['c']; r = c['r']; h0, h1 = m - c['h'] / 2, m + c['h'] / 2
            if n.startswith('spud'): y.cyl(STEEL, r, h0, h1, (x, 0, q), 12, caps='b'); y.cyl(BLACK, r + .35, T, T + .9, (x, 0, q), 12, caps='b'); y.cyl(IRON, r + .16, h1 - .7, h1 - .3, (x, 0, q), 12); [y.cyl(DARK, .13, -r - .02, r + .02, (x, t, q), 6, axis='x') for t in (h0 + 2.2, h0 + 3.8, h0 + 5.4, h0 + 7)]
            else: y.cyl(STEEL, r, h0, h1, (x, 0, q), 12, caps=''); y.cyl(BLACK, r + .3, h1 - .5, h1, (x, 0, q), 12, caps='a')
        elif n.startswith('engine'): y.turn(BLACK, [(1, T), (1, T + 1.2), (.7, T + 1.7), (.3, T + 1.9)], (c['c'][0], 0, c['c'][2]), 12, caps='b')
        elif n == 'tank': y.box(RED, *ext(c), 0, 'b')
        elif n.startswith('rail_d'): e = ext(c); y.box(IRON, e[0], e[1], e[3] - .06, e[3], e[4], e[5]); al = 0 if e[1] - e[0] > e[5] - e[4] else 4; m = round((e[al + 1] - e[al]) / 2) or 1; [y.box(IRON, *[t - .03 if j == al else t + .03 if j == al + 1 else v for j, v in enumerate(e)], 0, 'bt') for t in (lerp(e[al], e[al + 1], i / m) for i in range(m + 1))]
    y.box(CREAM, -5.2, 5.2, T, 9.6, -12, -4.1, 0, 'bt'); y.box(BLACK, -5.2, 5.2, T, T + .9, -12.03, -4.07, 0, 'bt'); y.box(BLUE, -5.5, 5.5, 9.6, 10.1, -12.3, -3.8, 0); y.box(IRON, -.05, .05, T, 9.5, -4.12, -4.04, 0); y.cyl(BLACK, .55, 10.1, 13.4, (-3.4, 0, -10), 10, .5, ''); y.cyl(RED, .58, 12.3, 12.8, (-3.4, 0, -10), 10, caps='')
    for g in (-1, 1): [y.box(PANE, *sorted((g * 5.2, g * 5.24)), 7.6, 8.6, q - .5, q + .5, 0, 'btkf') for q in (-10.4, -8, -5.6)]
    y.turn(BLACK, [(1.9, T), (1.3, T + 1.2), (1.2, 12)], (0, 0, 1), 14); y.cyl(IRON, 2.6, 12, 12.6, (0, 0, 1), 18)
rec = y.node('RECEIVER', (O.x, O.y + T, O.z))
with y.at(tuple(O + V((0, 12.6, 1)))):   # what slews: its own floor, wheelhouse, frame, jib. The jib lies towards +z, where the player comes from, and a little to the left
    y.box(BLACK, -2.4, 2.4, 0, .45, -5.2, 2.6, 0); y.box(BLACK, -2.2, 2.2, .45, 2.5, -5.4, -3.4, 0); y.box(CREAM, -1.7, 1.7, .45, 3.0, -2.6, 1.0, 0, 'b'); y.box(BLUE, -2.0, 2.0, 3.0, 3.2, -2.9, 1.35, 0); [y.box(PANE, *q, 0) for q in ((-1.5, 1.5, 1.7, 2.6, 1.0, 1.04), (-1.74, -1.7, 1.7, 2.6, -1.9, .7), (1.7, 1.74, 1.7, 2.6, -1.9, .7))]
    y.cyl(IRON, .7, .5, .75, (0, 0, 1.4), 12); y.cyl('M_glow_starboard', .5, .75, 2.05, (0, 0, 1.4), 12, caps=''); [y.cyl(IRON, .57, h, h + .06, (0, 0, 1.4), 12, caps='') for h in (.98, 1.25, 1.52, 1.79)]; y.turn(IRON, [(.72, 2.05), (.5, 2.4), (.1, 2.62)], (0, 0, 1.4), 12, caps='ab'); halo('M_bf_starboard', (0, 1.4, 2.1))
    q = math.radians(47); tip = V((0, 1.0 + 31 * math.sin(q), 2.4 + 31 * math.cos(q))); foot = V((0, 1.0, 2.4)); a = foot.lerp(tip, .16); b = foot.lerp(tip, .86)
    for g in (-1, 1): y.tube(CREAM, [(g * 1.9, .5, 2.2), a + V((g * .7, 0, 0))], .15, 5); y.tube(CREAM, [(g * 1.6, .5, -1.0), (g * .5, 9.4, -3.2)], .16, 5); y.tube(CREAM, [(g * 1.9, .5, -5.0), (g * .5, 9.4, -3.2)], .13, 5); y.tube(IRON, [(g * .5, 9.4, -3.2), tip + V((g * .3, .2, 0))], .035, 3, False)
    y.tube(IRON, [(-.7, 9.4, -3.2), (.7, 9.4, -3.2)], .14, 5); lattice(a, b, (1.5, 1.5), (1.3, 1.3), 13); [y.tube(CREAM, [b + V((g * .65, k * .4, -k * .4)), tip], .08, 4) for g in (-1, 1) for k in (-1, 1)]; y.cyl(IRON, .6, -.35, .35, tuple(tip), 12, axis='x')
    drop = 24; [y.tube(IRON, [tip + V((gx * .35, 0, gz * .5)), tip + V((gx * .75, -drop + 2.4, gz * .75))], .035, 3, False) for gx in (-1, 1) for gz in (-1, 1)]
    with y.at(tuple(tip + V((0, -drop, 0)))):   # the grab, shut
        y.box(BLACK, -1.1, 1.1, 1.9, 2.4, -1.1, 1.1, 0); [y.beam((gx * .9, 2, gz * .9), (gx * 1.0, .6, gz * 1.3), .16, .16, IRON) for gx in (-1, 1) for gz in (-1, 1)]
        for g in (-1, 1): P = [(x, *p) for x in (-1.25, 1.25) for p in ((.9, g * .02), (.9, g * 1.5), (.1, g * 1.45), (-.75, g * .75), (-1.0, g * .02))]; fs = [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[i, 5 + i, 5 + (i + 1) % 5, (i + 1) % 5] for i in range(4)]; y.add(STEEL, P, [f if g > 0 else f[::-1] for f in fs])
jib = y.node('JIB', tuple(O + V((0, 12.6, 1))), rec); hp.empty('LANTERN', at=tuple(O + V((0, 14, 2.4))), parent=jib)
t = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'); print('[far] triangles', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'}, t); assert t <= 60000, t
LAMPS = [V(m['p']) + V(s['at']) for s in SEC for m in s['markers'] if m['type'] == 'light']; _exp = hp.export
def export(path, *a, **k):
    """Lamplight into the third mask, as src/convoy/lamplight.js reads it: k * k * 6 * 1.35 is what a white wall sends back."""
    import numpy as np
    P = np.array([tuple(l) for l in LAMPS], np.float32)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        me = o.data; n = len(me.loops); ca = me.color_attributes['masks']; buf = np.empty(n * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); M = np.array(hp.CI @ o.matrix_world); ix = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', ix); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = (np.c_[co.reshape(-1, 3), np.ones(len(co) // 3)] @ M.T)[:, :3][ix]
        no = np.empty(n * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3) @ M[:3, :3].T; E = np.zeros(n)
        for l in P: d = l - co; q = (d * d).sum(1); E += np.maximum(0, (d * no).sum(1) / np.sqrt(q + .01) * .9 + .1) * (q < 900) / (1.2 + q)
        buf[:, 2] = np.sqrt(np.clip(E * 2.23 * GAIN * (.35 + .65 * buf[:, 0]) / 8.1, 0, 1)); ca.data.foreach_set('color', buf.ravel())
    return _exp(path, *a, **k)
hp.export = export
done('convoy/cut_far.glb', ao=8 if '--fast' in sys.argv else 32, distance=5, preview=f'{SHOW}/far.png' if SHOW else None, cam=(70, 45, 90), target=(0, -14, -40), res=(1280, 720), fov=60)
