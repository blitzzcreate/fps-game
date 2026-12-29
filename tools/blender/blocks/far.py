"""The whole mole from the sea gate to the pond in one model for the cutscenes, no collision.  run.sh tools/blender/blocks/far.py [--fast] [preview <dir>]   ->  convoy/mole_far.glb
World metres: at the origin it lies exactly where the sections lie (cars9 in layout.json, read here). Nodes `mole`, `tankroom`, `coldstore`, `pond`, `MOLE` (the rubble it stands on, the wall of the engine house), `ICE` (every sheet and what lies frozen beside the quay),
`TRUSTEE` (on the pond, its bow to -x, origin on the ice under its middle) with the child `PRESS` (its lamp, origin in the lamp). Budget 60k triangles. The town, the sea and all beyond the pond are the environment's."""
import os, sys; HERE_ = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE_, d)) for d in ('..', '../barge')]
from bkit import *
hp.reset(); SEC = {s['id']: s for s in LAYOUT['cars9']}; SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; y = Yard(9); R = y.r; WY = LAYOUT['icework']['y']; SEA = LAYOUT['icework']['sea'] - WY; T = 6.0
BRICK, STONE, CORK, SLATE, RIME, SLAB, ICE, LAG, FROSTGLAZE, PANE, OX, DRIP, CLEAR, TIMBER, RAWT, LAMP, AMBER = 'M_bl_brick', 'M_bl_stone', 'M_bl_cork', 'M_bl_slate', 'M_bl_rime', 'M_bl_slab', 'M_bl_farice', 'M_bl_lag', 'M_bl_farglaze', 'M_b_pane', 'M_b_red', 'M_bl_drip', 'M_bl_farblock', 'M_b_wood', 'M_b_wood*', 'M_glow_white', 'M_glow_amber'
def W(s, e): x, h, z = s['at']; return e[0] + x, e[1] + x, e[2] + h, e[3] + h, e[4] + z, e[5] + z
MASS = ('quay', 'bank', 'wall', 'coldwall', 'cabin', 'lid', 'roof', 'kiosk'); SOLID = [W(s, ext(c)) for s in SEC.values() for c in s['colliders'] if c['type'] == 'box' and c['kind'] in MASS and not c.get('rx')]
def inside(p): return any(e[0] < p[0] < e[1] and e[2] < p[1] < e[3] and e[4] < p[2] < e[5] for e in SOLID)
def cells(a, b, w): n = max(1, round((b - a) / w)); return [lerp(a, b, i / n) for i in range(n + 1)]
def mass(e, mat, top=None, step=3.6, skip='b', off=V((0, 0, 0))):
    """The faces of a box one can see, in squares that shade can be laid on. e: in the section."""
    lo, hi = (e[0], e[2], e[4]), (e[1], e[3], e[5])
    for ax in range(3):
        for g in (-1, 1):
            if 'lrbtkf'[ax * 2 + (g > 0)] in skip: continue
            a1, a2 = [a for a in range(3) if a != ax]; U, Q = cells(lo[a1], hi[a1], step), cells(lo[a2], hi[a2], step); P, F, ix = [], [], {}
            def pt(u, w):
                if (u, w) not in ix: q = [0, 0, 0]; q[ax] = hi[ax] if g > 0 else lo[ax]; q[a1], q[a2] = u, w; ix[u, w] = len(P); P.append(q)
                return ix[u, w]
            for u0, u1 in zip(U, U[1:]):
                for w0, w1 in zip(Q, Q[1:]):
                    m = [0, 0, 0]; m[ax] = (hi[ax] if g > 0 else lo[ax]) + g * .06; m[a1], m[a2] = (u0 + u1) / 2, (w0 + w1) / 2
                    if inside(V(m) + off): continue
                    f = [pt(*k) for k in ((u0, w0), (u1, w0), (u1, w1), (u0, w1))]; a, b, c = (V(P[k]) for k in f[:3]); n = (b - a).cross(c - a); F.append(f if n[ax] * g > 0 else f[::-1])
            if F: y.add(top if top and ax == 1 and g > 0 else mat, P, F)
def cap(e, h=.07, o=.08): y.box(RIME, e[0] - o, e[1] + o, e[3], e[3] + h, e[4] - o, e[5] + o, 0, 'b')
def fringe(a, b, m, L=.5, r=.045):
    a, b = V(a), V(b)
    for i in range(m): p = a.lerp(b, (i + R.random()) / m); k = L * R.uniform(.3, 1.2); y.add(DRIP, [p + V((r * math.cos(t), 0, -r * math.sin(t))) for t in (0, 2.1, 4.2)] + [p - V((0, k, 0))], [[1, 3, 0][::-1] and [0, 1, 3][::-1], [1, 2, 3][::-1], [2, 0, 3][::-1]])
def gable(x0, x1, z0, z1, h, rise, along='z', o=.35, wall=BRICK, vents=0):
    """A slate roof under a skin of rime, thicker to the wind (-x, -z), with its two gables."""
    if along == 'z': m = (x0 + x1) / 2; A = [(x0 - o, h, z0 - o), (m, h + rise, z0 - o), (x1 + o, h, z0 - o), (x0 - o, h, z1 + o), (m, h + rise, z1 + o), (x1 + o, h, z1 + o)]; G = [[(x0, h, z0), (x1, h, z0), (m, h + rise - .1, z0)], [(x0, h, z1), (x1, h, z1), (m, h + rise - .1, z1)]]
    else: m = (z0 + z1) / 2; A = [(x0 - o, h, z1 + o), (x0 - o, h + rise, m), (x0 - o, h, z0 - o), (x1 + o, h, z1 + o), (x1 + o, h + rise, m), (x1 + o, h, z0 - o)]; G = [[(x0, h, z1), (x0, h, z0), (x0, h + rise - .1, m)], [(x1, h, z1), (x1, h, z0), (x1, h + rise - .1, m)]]
    n = max(2, round((V(A[3]) - V(A[0])).length / 4)); up = V((0, .06, 0))
    for i, j, mt in ((0, 1, RIME), (1, 2, SLATE)):
        a, b, c, d = V(A[i]), V(A[j]), V(A[i + 3]), V(A[j + 3]); y.sheet(mt, lambda u, v: a.lerp(c, u).lerp(b.lerp(d, u), v), n, 2, (0, 1, 0))
        if mt == SLATE: y.sheet(RIME, lambda u, v: a.lerp(c, u).lerp(b.lerp(d, u), v * lerp(.35, .60, .5 + .5 * math.sin(u * 23 + h))) + up, n * 2, 1, (0, 1, 0))
        q, p = (A[0], A[3]) if i == 0 else (A[2], A[5]); fringe(q, p, n * 5, .55)
    [y.add(wall, g, [[0, 1, 2], [2, 1, 0]]) for g in G]; y.box(SLATE, *((m - .15, m + .15) if along == 'z' else (x0 - o, x1 + o)), h + rise - .05, h + rise + .12, *((z0 - o, z1 + o) if along == 'z' else (m - .15, m + .15)), 0, 'b')
    for i in range(vents):   # louvred turrets on the ridge
        t = (i + .5) / vents; p = (m, lerp(z0, z1, t)) if along == 'z' else (lerp(x0, x1, t), m); y.box(TIMBER, p[0] - .8, p[0] + .8, h + rise - .5, h + rise + 1.2, p[1] - .8, p[1] + .8, 0, 'b'); y.add(RIME, [(p[0] + a * 1.05, h + rise + 1.2, p[1] + b * 1.05) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(p[0], h + rise + 2.0, p[1])], [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]])
def windows(face, at, a0, a1, h0, h1, m, lit=.35):
    """Rows of panes on a wall. face: 'x' or 'z', at: the plane, with the way it looks as its sign in `g`."""
    ax, g = face
    for i in range(m): a = lerp(a0, a1, (i + .5) / m); w = min(1.1, (a1 - a0) / m * .3); q = sorted((at, at + g * .04)); r = (*q, h0, h1, a - w, a + w) if ax == 'x' else (a - w, a + w, h0, h1, *q); y.box(LAMP if R.random() < lit * .3 else PANE, *r, 0, 'b'); r = (*sorted((at, at + g * .12)), h0 - .14, h0, a - w - .1, a + w + .1) if ax == 'x' else (a - w - .1, a + w + .1, h0 - .14, h0, *sorted((at, at + g * .12))); y.box(RIME, *r, 0, 'b')
def pipe(a, b, r): d = V(b) - V(a); y.tube(LAG, [a, b], r, 7); w = V((-.4, .7, -.4)) * r * .5; y.tube(RIME, [V(a) + w, V(b) + w], r * .82, 6); fringe(V(a) - V((0, r * .8, 0)), V(b) - V((0, r * .8, 0)), max(2, round(d.length * 1.6)), .30, .03)
def lattice(e, n):
    """The conveyor: two timber chords a side with braces between them, the belt inside, rime along the top."""
    a, b, h0, h1, p, q = e; al = b - a > q - p
    for g in (0, 1):
        if al: z = (p, q)[g]; y.box(TIMBER, a, b, h1 - .18, h1, z - .1, z + .1, 0); y.box(TIMBER, a, b, h0, h0 + .18, z - .1, z + .1, 0); y.box(RIME, a, b, h1, h1 + .07, z - .12, z + .12, 0, 'b'); [y.beam((lerp(a, b, i / n), (h0, h1)[i % 2], z), (lerp(a, b, (i + 1) / n), (h1, h0)[i % 2], z), .09, .09, TIMBER) for i in range(n)]
        else: x = (a, b)[g]; y.box(TIMBER, x - .1, x + .1, h1 - .18, h1, p, q, 0); y.box(TIMBER, x - .1, x + .1, h0, h0 + .18, p, q, 0); y.box(RIME, x - .12, x + .12, h1, h1 + .07, p, q, 0, 'b'); [y.beam((x, (h0, h1)[i % 2], lerp(p, q, i / n)), (x, (h1, h0)[i % 2], lerp(p, q, (i + 1) / n)), .09, .09, TIMBER) for i in range(n)]
    y.box(RAWT, a + .1, b - .1, h0 + .1, h0 + .2, p + .1, q - .1, 0); fringe((a, h0, p), (b, h0, q) if al else (a, h0, q), 40, .5)
def flight(x0, x1, run, mat):
    z0, h0, z1, h1 = run; n = max(3, round(abs(h1 - h0) / .3)); d = (z1 - z0) / n; r = (h1 - h0) / n; [y.box(mat, x0, x1, min(h0, h1) - .3, h0 + r * (i + 1), *sorted((z0 + d * i, z0 + d * (i + 1))), 0, 'b') for i in range(n)]
for s in SEC.values():
    at = V(s['at']); X, L = s['size'][0] / 2, s['size'][2] / 2; ID = s['id']
    with y.at(s['at']):
        for c in s['colliders']:
            k, n = c['kind'], c['name']; e = ext(c) if c['type'] == 'box' else None
            if c.get('run'):
                z0, h0, z1, h1 = c['run']
                if k == 'slip': y.sheet(FROSTGLAZE, lambda u, v: (lerp(e[0], e[1], u), lerp(h0, h1, v) + .04, lerp(z0, z1, v)), 2, 5); [y.beam((x, h0 + .1, z0), (x, h1 + .1, z1), .2, .4, TIMBER) for x in (e[0], e[1])]
                elif n != 'slip_walk': flight(e[0], e[1], c['run'], RAWT if n.startswith('stairs') else STONE)
            elif n in ('pontoon',): pass
            elif k in ('quay', 'bank'):
                if n.startswith('way'): y.sheet('M_bl_grit', lambda u, v: (lerp(e[0], e[1], u), e[3] + .01, lerp(e[4], e[5], v)), 4, 4); continue
                if s.get('roofed') and n != 'floor_a': continue
                if s.get('roofed'): e = (-X, X, e[2], e[3], -L, L); mass(e, STONE, 'M_bl_floor', 9, 'bt', at); continue
                mass(e, STONE, 'M_bl_floor', 3.2, 'b', at)
                if e[1] - e[0] > 3 or e[5] - e[4] > 3:   # a white lip where it looks over ice
                    for ax, p in (('x', e[0]), ('x', e[1])):
                        if not inside(V((p + (.3 if p == e[1] else -.3), T - .3, (e[4] + e[5]) / 2)) + at): y.box(RIME, p - .12, p + .12, e[3] - .12, e[3] + .05, e[4], e[5], 0, 'b'); fringe((p + (.12 if p == e[1] else -.12), e[3] - .1, e[4]), (p + (.12 if p == e[1] else -.12), e[3] - .1, e[5]), round((e[5] - e[4]) * .9), .8, .06)
                    for p in (e[4], e[5]):
                        if not inside(V(((e[0] + e[1]) / 2, T - .3, p + (.3 if p == e[5] else -.3))) + at): y.box(RIME, e[0], e[1], e[3] - .12, e[3] + .05, p - .12, p + .12, 0, 'b'); fringe((e[0], e[3] - .1, p), (e[1], e[3] - .1, p), round((e[1] - e[0]) * .9), .8, .06)
            elif k in ('wall', 'coldwall'):
                if n == 'engine_house': continue
                if s.get('roofed') and not (abs(e[0]) > X - 1 or abs(e[1]) > X - 1 and e[1] - e[0] < 2 or abs(e[4]) > L - 1): continue
                if n.startswith('ridge'): 
                    for i in range(round((e[5] - e[4] + e[1] - e[0]) / 1.6)): m = round((e[5] - e[4] + e[1] - e[0]) / 1.6); z = lerp(e[4], e[5], (i + .5) / m); w = R.uniform(.7, 1.5); y.stack.append(y.stack[-1] @ Matrix.Translation(V(((e[0] + e[1]) / 2 + R.uniform(-.4, .4), SEA + R.uniform(-.2, .9), z))) @ Matrix.Rotation(R.uniform(-.7, .7), 4, 'X') @ Matrix.Rotation(R.uniform(-.9, .9), 4, 'Z') @ Matrix.Rotation(R.uniform(0, 3), 4, 'Y')); y.box(SLAB, -w, w, -.18, .18, -w * .7, w * .7, .05); y.stack.pop()
                    continue
                gate = n == 'sea_gate'; mass(e, TIMBER if gate else CORK if k == 'coldwall' and ID == 'tankroom' else BRICK, RIME, 3.4, 'b' if e[3] < 9 or not s.get('roofed') else 'bt', at)
                if gate: [y.box(IRON, e[0], e[1], h - .15, h + .15, e[4] - .1, e[5] + .1, 0) for h in (2.4, 5.2, 8)]; [y.box(IRON, x - .12, x + .12, e[2], e[3], e[4] - .16, e[5] + .16, 0) for x in (-1, 2, 5)]
                elif e[3] > 7: cap(e)
                if ID == 'tankroom' and n in ('wall_l', 'wall_r'):
                    g = -1 if n == 'wall_l' else 1; windows(('x', g), e[0] if g < 0 else e[1], e[4], e[5], 9.2, 12.4, 11); [y.box(BRICK, *sorted(((e[0] if g < 0 else e[1]), (e[0] if g < 0 else e[1]) + g * .35)), 4, 13.4, z - .4, z + .4, 0, 'b') for z in (lerp(e[4], e[5], i / 11) for i in range(12))]
                if ID == 'coldstore' and n in ('wall_l', 'wall_r'):
                    g = -1 if n == 'wall_l' else 1; p = -X if g < 0 else X; mass((-X, X, 1, 6, e[4], e[5]), BRICK, None, 4, 'btkf' + ('r' if g < 0 else 'l'), at); [y.box(BRICK, *sorted((p, p + g * .45)), 3, 12.6, z - .5, z + .5, 0, 'b') for z in (lerp(e[4], e[5], i / 12) for i in range(13))]
                    for i in range(4): z = lerp(e[4], e[5], (i + .5) / 4); y.box(TIMBER, *sorted((p, p + g * .22)), 6, 9.4, z - 1.5, z + 1.5, 0, 'b'); [y.box(IRON, *sorted((p + g * .22, p + g * .28)), h, h + .14, z - 1.5, z + 1.5, 0) for h in (6.6, 8.6)]
            elif k == 'glaze':
                if n.startswith('sea'): y.sheet(ICE, lambda u, v: (lerp(e[0], e[1], u), e[3], lerp(e[4], e[5], v)), max(2, round((e[1] - e[0]) / 5)), max(2, round((e[5] - e[4]) / 5)))
                elif not s.get('roofed'): y.sheet(FROSTGLAZE, lambda u, v: (lerp(e[0], e[1], u), e[3] + .01, lerp(e[4], e[5], v)), 3, 3)
            elif s.get('roofed') and k not in ('roof', 'door'): continue
            elif k == 'roof': [gable(lerp(-X, X, i / 3), lerp(-X, X, (i + 1) / 3), -L, L, e[2] + .1, 3.4, 'z', .1, BRICK, 3) for i in range(3)]
            elif k == 'header':
                if n.startswith('post'): y.box(IRON, *e, 0, 'b'); cap(e, .12, .03); m = next((m for m in s['markers'] if m['type'] == 'cold' and abs(m['p'][0] - (e[0] + e[1]) / 2) < .5 and abs(m['p'][2] - (e[4] + e[5]) / 2) < .5), None); m and y.cyl(AMBER, .28, -.05, .05, tuple(m['p']), 10, axis='x' if abs(abs(m['ry']) - math.pi / 2) < .1 else 'z')
                else:
                    x, z = (e[0] + e[1]) / 2, (e[4] + e[5]) / 2; [pipe(*(((e[0], h, z), (e[1], h, z)) if e[1] - e[0] > e[5] - e[4] else ((x, h, e[4]), (x, h, e[5]))), .19) for h in (T + .28, T + .70)]
            elif k == 'hopper':
                x, z = (e[0] + e[1]) / 2, (e[4] + e[5]) / 2; y.box(TIMBER, e[0], e[1], lerp(e[2], e[3], .45), e[3] + .2, e[4], e[5], 0, 'b'); a, h0, h1 = 1.1, lerp(e[2], e[3], .45), e[2] - .1; y.add(TIMBER, [(x + i * a, h0, z + j * a) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x + i * .45, h1, z + j * .45) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]); y.box(IRON, x - 1.13, x + 1.13, h0 - .06, h0 + .06, z - 1.13, z + 1.13, 0); y.sheet('M_b_salt', lambda u, v: (lerp(e[0], e[1], u), e[3] + .2 + .5 * math.sin(math.pi * u) * math.sin(math.pi * v), lerp(e[4], e[5], v)), 4, 4); fringe((x - .45, h1, z - .45), (x + .45, h1, z - .45), 4, .4, .04)
                for m in s['markers']:
                    if m['type'] == 'salt' and abs(m['p'][0] - x) < 1.4 and abs(m['p'][2] - z) < 1.4: px, py, pz = m['p']; y.box(AMBER, px - .26, px + .26, py - .26, py + .26, pz - .04, pz + .04, 0)
            elif k == 'trestle': lattice(e, round(max(e[1] - e[0], e[5] - e[4]) / 1.8)) if max(e[1] - e[0], e[5] - e[4]) > 3 else (y.box(TIMBER, *e, 0, 'b'), y.box(RIME, e[0] - .05, e[0] + .1, e[2], e[3], e[4] - .05, e[5], 0, 'b'))
            elif k == 'cabin' and not n.startswith('boat'): mass((e[0], e[1], e[2], e[3], e[4], e[5]), BRICK, None, 2.4, 'bt', at); al = 'z' if e[5] - e[4] > e[1] - e[0] else 'x'; gable(e[0], e[1], e[4], e[5], e[3], 2.0, al, .35, TIMBER, 1); windows(('x', -1), e[0], e[4], e[5], T + 1.6, T + 2.9, 3, .8); y.box(TIMBER, e[0] - .08, e[0], T, T + 2.5, (e[4] + e[5]) / 2 - .8, (e[4] + e[5]) / 2 + .8, 0, 'b')
            elif k == 'kiosk':
                y.box(BRICK, *e[:3], e[3] - .3, *e[4:], 0, 'bt'); y.box(OX, e[0] - .02, e[1] + .02, e[2], e[2] + .9, e[4] - .02, e[5] + .02, 0, 'bt'); x, z = (e[0] + e[1]) / 2, (e[4] + e[5]) / 2; [windows(('x', g), x + g * 1.4, z - 1.2, z + 1.2, T + 1.4, T + 2.4, 1) for g in (-1, 1)]; q = 1.75; h = e[3] - .3; y.add(RIME, [(x + a * q, h, z + b * q) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(x, h + 1.7, z)], [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4], [0, 1, 2, 3]]); y.cyl(IRON, .08, h + 1.6, h + 2.6, (x, 0, z), 6); [fringe((x - q, h, z + g * q), (x + q, h, z + g * q), 9, .5) for g in (-1, 1)]; [y.box(IRON, x + a * .5 - .15, x + a * .5 + .15, SEA + 1.2, T, z + g * 2.6 - .1, z + g * 2.6 + .1, 0) for a in (-1, 1) for g in (-1, 1)]
            elif k == 'lid':   # the can floor: rows of lids, each with its number plate and a skin of rime where nobody walks
                mass(e, STONE, None, 4, 'bt', at); nx, nz = 16, 12; y.box(IRON, e[0], e[1], e[3] - .08, e[3] - .03, e[4], e[5], 0, 'b')
                for i in range(nx):
                    for j in range(nz): x0, x1, z0, z1 = lerp(e[0], e[1], i / nx) + .05, lerp(e[0], e[1], (i + 1) / nx) - .05, lerp(e[4], e[5], j / nz) + .05, lerp(e[4], e[5], (j + 1) / nz) - .05; y.box(RIME if R.random() < .3 else RAWT, x0, x1, e[3] - .05, e[3] + R.uniform(0, .02), z0, z1, 0, 'b')
            elif k in ('crate', 'stage'): y.box(RAWT if k == 'crate' else TIMBER, *e, 0, 'b'); y.box(RIME, e[0] + .03, e[1] - .1, e[3], e[3] + .05, e[4] + .03, e[5] - .1, 0, 'b')
            elif k == 'stairs': y.box(RAWT if n.startswith('lid') else STONE, e[0], e[1], max(e[2], SEA - 1), e[3], e[4], e[5], 0, 'b')
            elif k in ('block', 'blockstack'): 
                m = 1 if k == 'block' else 2; [y.box(CLEAR, lerp(e[0], e[1], i / m) + .02, lerp(e[0], e[1], (i + 1) / m) - .02, lerp(e[2], e[3], j / m), lerp(e[2], e[3], (j + 1) / m) - .04, e[4], e[5], .07, 'b') for i in range(m) for j in range(m)]
            elif k == 'bollard': y.cyl(IRON, .3, T, T + .85, (c['c'][0], 0, c['c'][2]), 8, .36, 'b'); y.cyl(RIME, .38, T + .85, T + .95, (c['c'][0], 0, c['c'][2]), 8, .28, 'b')
            elif k == 'pumpcase': y.cyl(IRON, c['r'], c['c'][1] - c['h'] / 2, c['c'][1] + c['h'] / 2, (c['c'][0], 0, c['c'][2]), 12, None, 'b')
            elif k == 'door': y.box(TIMBER, *e, 0, 'b'); [y.box(IRON, e[0], e[1], h - .1, h + .1, e[4] - .05, e[5] + .05, 0) for h in (T + .7, T + 2.5)]
            elif k == 'rail' or k == 'bars':
                al = e[1] - e[0] > e[5] - e[4]; q = (e[4] + e[5]) / 2 if al else (e[0] + e[1]) / 2; a, b = (e[0], e[1]) if al else (e[4], e[5]); m = max(1, round((b - a) / (2 if k == 'rail' else 1.6))); pt = lambda t, h: (t, h, q) if al else (q, h, t); [y.tube(IRON, [pt(a, h), pt(b, h)], .05, 4, False) for h in ((e[3],) if k == 'rail' else (e[3] - .1, e[2] + .5))]; y.tube(RIME, [pt(a, e[3] + .05), pt(b, e[3] + .05)], .06, 4, False); [y.tube(IRON, [pt(t, e[2]), pt(t, e[3])], .035, 3, False) for t in (lerp(a, b, i / m) for i in range(m + 1))]
            elif k == 'boat':
                ho = ext(next(q for q in s['colliders'] if q['name'] == n + '_house')); aft = 1 if ho[4] + ho[5] > e[4] + e[5] else -1; x = (e[0] + e[1]) / 2; zz = lambda t: lerp(e[4], e[5], t if aft > 0 else 1 - t); hw = [(0, .1), (.1, 1.2), (.28, 1.9), (.75, 2), (1, 1.4)]; D = e[3]
                for g in (-1, 1): y.sheet(TIMBER, lambda u, v: (x + g * lerp(hw[round(u * 4)][1] * .8, hw[round(u * 4)][1], v), lerp(SEA - .3, D + .25, v), zz(hw[round(u * 4)][0])), 4, 2, (g, .1, 0)); y.tube(RIME, [(x + g * w, D + .27, zz(t)) for t, w in hw], .08, 4)
                y.sheet(RAWT, lambda u, v: (x + lerp(-1, 1, v) * hw[round(u * 4)][1], D, zz(hw[round(u * 4)][0])), 4, 2); y.box(TIMBER, x - 1.4, x + 1.4, SEA - .3, D + .25, *sorted((zz(1), zz(.99))), 0, 'b'); y.box(CREAM, *ho, 0, 'b'); y.box(RIME, ho[0] - .1, ho[1] + .1, ho[3], ho[3] + .1, ho[4] - .1, ho[5] + .1, 0); windows(('z', -aft), ho[4] if aft > 0 else ho[5], ho[0], ho[1], ho[2] + 1.1, ho[2] + 1.7, 3)
                f = ho[5] + .5 if aft > 0 else ho[4] - .5; y.tube(TIMBER, [(x, D, f), (x, D + 5.4, f)], .10, 5); y.tube(RIME, [(x - .07, D + .3, f - .05), (x - .07, D + 5.4, f - .05)], .07, 4); y.tube(TIMBER, [(x, D + .5, zz(.29)), (x, ho[3] + .4, ho[4] if aft > 0 else ho[5])], .10, 5); y.tube(RIME, [(x, D + 5.3, f), (x, D + .5, zz(.02))], .025, 3)
        for m in s['markers']:
            if m['type'] == 'light' and not s.get('roofed'):
                x, h, z = m['p']; y.turn(IRON, [(.28, h + .1), (.05, h + .3)], (x, 0, z), 7); y.cyl(LAMP, .1, h - .04, h + .1, (x, 0, z), 6, caps='a')
                if not inside(V((x, h - 1, z)) + at) and not any(ext(c)[0] - 1 < x < ext(c)[1] + 1 and ext(c)[4] - 1 < z < ext(c)[5] + 1 and ext(c)[3] > h - .5 for c in s['colliders'] if c['type'] == 'box'): y.box(IRON, x - .05, x + .05, T, h + .3, z + .2, z + .3, 0, 'b')
        if ID == 'tankroom':   # the lantern roof that is not there: its iron still is, one truss in five bays, furred
            for i in range(6): z = lerp(-19, 30, i / 5); [y.beam((g * 21.7, 14.2, z), (0, 18.4, z), .22, .28, IRON) for g in (-1, 1)]; [y.beam((g * 21.7, 14.4, z), (0, 18.62, z), .26, .08, RIME) for g in (-1, 1)]; y.beam((-21.7, 14.1, z), (21.7, 14.1, z), .10, .10, IRON); [y.beam((x, 14.1, z), (x, 18.4 - abs(x) * .19, z), .08, .08, IRON) for x in (-11, 0, 11)]; fringe((-21, 14.0, z), (21, 14.0, z), 22, .7, .05)
            [y.beam((x, 18.4 - abs(x) * .193 + .1, -19), (x, 18.4 - abs(x) * .193 + .1, 30), .12, .12, IRON) for x in (-14, -7, 0, 7, 14)]; y.box(TIMBER, -21.4, 9, 11.4, 12.2, -5.9, -5.5, 0); y.box(TIMBER, -21.4, 9, 11.4, 12.2, -5.1, -4.7, 0)
    y.node(ID, tuple(s['at']))
# ── the sheets
for s in SEC.values():
    if s.get('roofed'): continue
    with y.at(s['at']): [y.sheet(ICE, lambda u, v: (lerp(q['box'][0], q['box'][2], u), q['level'], lerp(q['box'][1], q['box'][3], v)), max(2, round((q['box'][2] - q['box'][0]) / 4)), max(2, round((q['box'][3] - q['box'][1]) / 4))) for q in s['sheets']]
y.node('ICE')
# ── the mole itself: rubble down to the frozen sea on both sides, the engine house, the light at its end
Z0, Z1 = 104, -184; P = SEC['pond']
def half(z): return next((s['size'][0] / 2 for s in SEC.values() if abs(z - s['at'][2]) <= s['size'][2] / 2), 32)
with y.at((0, WY, 0)):
    for g in (-1, 1):
        for i in range(int((Z0 - Z1) / 1.5)):
            z = Z0 - i * 1.5 + R.uniform(-.5, .5); hw = half(max(min(z, Z0 - .1), Z1 + .1)); 
            if g < 0 and 33 < z < 104: continue   # the boats lie there
            for j in range(2): w = R.uniform(.7, 1.35); y.stack.append(y.stack[-1] @ Matrix.Translation(V((g * (hw + .5 + j * 1.5 + R.uniform(-.3, .3)), lerp(T - 1.0, SEA + .1, j) + R.uniform(-.3, .3), z + j * .8))) @ Matrix.Rotation(R.uniform(-.5, .5), 4, 'X') @ Matrix.Rotation(R.uniform(0, 3), 4, 'Y') @ Matrix.Rotation(R.uniform(-.4, .4), 4, 'Z')); y.box(STONE, -w, w, -.8, .5, -w * .8, w * .8, .16 if j == 0 and i % 3 == 0 else 0, 'b'); y.box(RIME, -w * .8, w * .8, .5, .56, -w * .62, w * .62, 0, 'b'); y.stack.pop()
    # the wall of the engine house with the stop valve. What stands behind it (house, stack, the light at the end) is the environment's: src/environment/works.js
    e = (-32, 32, 0, 15, Z1 + .3, Z1 + .9); mass(e, BRICK, None, 4, 'b'); zf = e[5]
    windows(('z', 1), zf, -31, -4, 8.4, 12.4, 6, .9); windows(('z', 1), zf, 4, 31, 8.4, 12.4, 6, .9); [y.box(BRICK, x - .5, x + .5, T, 14.8, zf, zf + .4, 0, 'b') for x in (-32 + 64 * i / 14 for i in range(15))]; y.box(RIME, -32, 32, 14.8, 15.0, zf, zf + .55, 0, 'b');
    y.turn(IRON, [(1.35, zf + .1), (1.55, zf + .16), (1.35, zf + .22)], (0, 11.2, 0), 18, 'z'); y.box(TIMBER, -3, 3, T, T + 1.6, zf, zf + .2, 0, 'b')
y.node('MOLE')
# ── the Trustee, as far off: a tank on four runners, a plough, three coils caked white, the press where a driver would sit
O = V(P['at']) + V(P['trustee']['home'][0:1] + [P['sheets'][0]['level']] + P['trustee']['home'][1:2]) if len(P['trustee']['home']) == 2 else V(P['at']); M = {m['name']: V(m['p']) - V((0, P['sheets'][0]['level'], 0)) for m in P['markers']}; HULL = 'M_bl_tank'
with y.at(tuple(O)):
    y.cyl(HULL, 1.45, -4.2, 5.0, (0, 2.45, 0), 18, axis='x', caps='ab'); [y.cyl(IRON, 1.50, x - .06, x + .06, (0, 2.45, 0), 18, axis='x') for x in (-4.1, -2, 0, 2, 4.2)]; y.turn(HULL, [(1.45, 5.0), (1.2, 5.5), (.5, 5.8)], (0, 2.45, 0), 16, 'x', 'b')
    for i in range(1, 5):
        p = M[f'runner_{i}']; g = 1 if p.z > 0 else -1; x = p.x; y.tube(IRON, [(x - 2.3, .75, g * 1.75), (x - 2.0, .22, g * 1.75), (x - 1.4, .06, g * 1.75), (x + 1.7, .06, g * 1.75), (x + 2.1, .3, g * 1.75)], .085, 5); y.box(IRON, x - 1.6, x + 1.6, .12, .34, g * 1.75 - .10, g * 1.75 + .10, .02); y.box(IRON, x - .38, x + .38, .45, 1.12, g * 1.5, g * 2.08, .04); [y.beam((x + a * .9, .3, g * 1.75), (x + a * .3, 1.6, g * 1.2), .14, .14, IRON) for a in (-1, 1)]; y.box(RIME, x - 1.5, x + .4, .34, .42, g * 1.75 - .13, g * 1.75 + .13, 0, 'b')
    for g in (-1, 1): y.sheet(IRON, lambda u, v: (-6.7 + 1.9 * u - .35 * math.sin(math.pi * v), .06 + 1.5 * v, g * 2.15 * u), 5, 4, (-1, 0, g * .8)); y.sheet(IRON, lambda u, v: (-6.66 + 1.9 * u - .35 * math.sin(math.pi * v), .06 + 1.5 * v, g * 2.15 * u), 5, 4, (1, 0, -g * .8)); y.beam((-5.2, .9, g * 1.2), (-3.9, 1.6, g * .8), .2, .2, IRON)
    y.tube(LAG, [(6.4, .5, -2.4), (6.4, .5, 2.4)], .12, 7); [y.cyl(BLUE if False else IRON, .05, .25, .42, (6.4, 0, z), 5) for z in (lerp(-2.2, 2.2, i / 10) for i in range(11))]; y.tube(IRON, [(5.4, 1.6, 0), (6.3, 1.2, 0), (6.4, .5, 0)], .10, 6); y.cyl('M_b_cream', .75, 5.5, 5.95, (0, 1.9, 0), 14, axis='x', caps='ab')
    for i in range(1, 4): x = M[f'coil_{i}'].x; [y.turn(RIME, [(.52, x + o - .10), (.62, x + o), (.52, x + o + .10)], (0, 4.05, 0), 12, 'x') for o in (-.75, -.5, -.25, 0, .25, .5, .75)]; y.cyl(IRON, .16, x - 1.0, x + 1.0, (0, 4.05, 0), 6, axis='x')
    x = M['press'].x; y.box(HULL, x - .75, x + .75, 3.2, 3.75, -.85, .85, .05); [y.cyl('M_brass', .10, 3.7, 5.3, (x, 0, g * .62), 8) for g in (-1, 1)]; y.box('M_brass', x - .3, x + .3, 4.55, 4.8, -.8, .8, .04); y.cyl('M_brass', .12, 3.95, 5.6, (x, 0, 0), 9); y.cyl('M_brass', .34, 3.78, 3.98, (x, 0, 0), 16, caps='ab'); y.tube('M_brass', [(x - .7, 5.5, 0), (x + .7, 5.5, 0)], .05, 6); [y.cyl('M_brass', .11, 5.4, 5.62, (x + g * .7, 0, 0), 8, caps='ab') for g in (-1, 1)]; y.sheet(RIME, lambda u, v: (lerp(-4.1, 4.9, u), 2.45 + 1.49 * math.cos(v * 1.0 - .2), -1.49 * math.sin(v * 1.0 - .2)), 14, 3); [fringe((-4, 1.35, g * .95), (5, 1.35, g * .95), 22, .6, .05) for g in (-1, 1)]
tr = y.node('TRUSTEE', tuple(O)); q = M['trustee_lamp']
with y.at(tuple(O)): y.turn('M_bl_press', [(.10, q.y - .20), (.20, q.y - .06), (.20, q.y + .08), (.06, q.y + .20)], (q.x, 0, q.z), 12, caps='ab')
y.node('PRESS', tuple(O + q), tr)
cnt = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'}; print('[far] triangles', cnt, sum(cnt.values())); assert sum(cnt.values()) <= 60000, sum(cnt.values())
done('convoy/mole_far.glb', ao=8 if '--fast' in sys.argv else 32, distance=6, preview=f'{SHOW}/far.png' if SHOW else None, cam=(80, 30, 120), target=(0, -14, -40), res=(1280, 720), fov=55)
