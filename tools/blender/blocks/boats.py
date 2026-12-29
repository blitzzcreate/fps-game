"""The drifters frozen in at the mole.  run.sh tools/blender/blocks/boats.py [preview <dir>]   ->  convoy/boats.glb
Nodes `boat_1` (4 x 13, house aft) and `boat_2` (4 x 11, house forward), named after their colliders in the section `mole`. Origin: the middle of the deck, at its height; the ice of the sea lies 0.9 below (ICE of layout.json). What is thicker than a hand stands inside a collider: the hull and the house; masts, rails, gear and icicles are thin or low."""
import os, sys; HERE_ = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE_, d)) for d in ('..', '../barge')]
from bkit import *
hp.reset(); SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; MOLE = next(c for c in LAYOUT['cars9'] if c['id'] == 'mole'); COL = {c['name']: c for c in MOLE['colliders']}; RIME, SLAB, DRIP, BLUE, NET, FISH = 'M_bl_rime', 'M_bl_slab', 'M_bl_drip', 'M_bl_blue', 'M_bl_net', 'M_bl_fish'; SEA = -.9
def drip(y, p, L, r=.018, n=4):
    x, h, z = p; t = y.r.uniform(0, 1.5); y.add(DRIP, [(x + r * math.cos(t + TAU * i / n), h, z - r * math.sin(t + TAU * i / n)) for i in range(n)] + [(x + r * .3, h - L, z)], [[i, n, (i + 1) % n][::-1] for i in range(n)])
def fringe(y, a, b, n, L=.22, r=.016):
    a, b = V(a), V(b)
    for i in range(n): drip(y, tuple(a.lerp(b, (i + y.r.uniform(.1, .9)) / n)), L * y.r.uniform(.25, 1.25), r * y.r.uniform(.7, 1.3))
def furred(y, mat, a, b, r, rime=.022, n=6):
    """A spar or a rope, with rime grown on the side the wind came from (-x, -z) and along the top."""
    y.tube(mat, [a, b], r, n); a, b = V(a), V(b); d = (b - a).normalized(); w = V((-.7, .35, -.6)); w = (w - d * w.dot(d)).normalized(); m = max(2, round((b - a).length / 1.1)); y.tube(RIME, [a.lerp(b, i / m) + w * (r * .55 + y.r.uniform(0, .006)) for i in range(m + 1)], lambda t: r * .7 + rime * (.7 + .5 * math.sin(t * 40)), 4, False)
def boat(name, W, L, house, colour, sail):
    """house: +1 aft, -1 forward (which way the boat lies: her bow is at the other end). Everything is written for a bow at -z and turned."""
    y = Yard(len(name) + L); X, Z = W / 2, L / 2; c = COL[name]; h = COL[name + '_house']; top = c['c'][1] + c['s'][1] / 2; hz = (h['c'][2] - c['c'][2]) * house; hw, hh, hl = h['s'][0] / 2, h['s'][1], h['s'][2] / 2; r = y.r
    with y.at((0, 0, 0), (0, 0 if house > 0 else 180, 0)):
        # the hull: a bluff bow, a round counter, strakes laid edge to edge; from under the ice to the rail. Half breadth by station (0 bow .. 1 stern) and height
        def half(u, t): b = min(1, (u / .26)) ** .55 if u < .26 else 1 - .32 * max(0, (u - .74) / .26) ** 2; return X * b * lerp(.80, 1.0, min(1, t * 1.25)) * (1 if u > .02 else .06)
        N, H = 16, [(-1.15, 0), (-.95, .12), (-.70, .35), (-.45, .58), (-.22, .80), (-.06, .95), (.16, 1.0)]; U = [0, .025, .07, .13, .2, .28, .38, .5, .62, .72, .8, .87, .93, .97, 1.0]
        sheer = lambda u: .10 * (1 - min(1, u / .3)) ** 2; pos = lambda u, k, g: (g * half(u, H[k][1]), H[k][0] + (sheer(u) if k > 4 else 0), lerp(-Z, Z, u) + (.10 * (1 - H[k][1]) if u < .02 else 0))
        for g in (-1, 1):
            for k in range(len(H) - 1):
                mat = colour if k == 4 else CREAM if k == 5 else WOOD
                P = [pos(u, kk, g) for u in U for kk in (k, k + 1)]; F = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(len(U) - 1)]; y.add(mat, P, F if g < 0 else [f[::-1] for f in F], None, (0, 0, 1) if mat == WOOD else None)
            # the rail and its stanchions, no higher than a shin; rime on it
            rail = [pos(u, 6, g) for u in U]; rail = [(p[0] - g * .04, p[1], p[2]) for p in rail]; y.tube('M_b_wood*', rail, .045, 5); y.tube(RIME, [(p[0] - .012, p[1] + .034, p[2]) for p in rail], lambda t: .034 + .014 * math.sin(t * 60), 4, False); inner = [(p[0] - g * .05, -.02, p[2]) for p in rail]; y.add(WOOD, [q for a, b in zip(rail, inner) for q in (a, b)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] if g < 0 else [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(len(U) - 1)], None, (0, 0, 1))
            fringe(y, (g * (X + .01), -.10, -Z * .5), (g * (X + .01), -.10, Z * .75), 9, .30, .020)
        for z, u, s in ((Z, 1.0, 1),):   # the transom
            P = [pos(u, k, g) for k in range(len(H)) for g in (-1, 1)]; y.add(WOOD, P, [[2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2] for k in range(len(H) - 1)], None, (1, 0, 0))
        y.beam((0, -1.1, -Z + .05), (0, .42, -Z - .03), .10, .14, WOOD, .02, (0, 0, 1)); y.tube(RIME, [(0, .30, -Z - .06), (0, .46, -Z - .03)], .06, 6)
        # deck planks between the rails, a drift of rime along the lee side
        n = 11; inside = lambda x: next((lerp(-Z, Z, u / 200) for u in range(4, 200) if half(u / 200, 1) - .10 > abs(x) + .12), 0)
        y.add(DARK, [(g * (half(u, 1) - .06), -.03, lerp(-Z, Z, u)) for u in (.05, .13, .28, .72, .98) for g in (-1, 1)], [[2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i] for i in range(4)])
        for i in range(n): x = lerp(-X + .1, X - .1, (i + .5) / n); a = inside(x); m = r.uniform(-.2, .3) * Z; b = Z - .06; [y.board((x, -r.uniform(0, .008), p), (x, -r.uniform(0, .008), q), (2 * X - .2) / n - .012, (0, 1, 0), .012, 'M_b_wood*' if (i * 5 + k) % 4 else WOOD) for k, (p, q) in enumerate(((a, m), (m + .006, b)))]
        # a winding drift against the rail to leeward, thin
        y.sheet(RIME, lambda u, v: ((X - .10 - u * (.55 + .25 * math.sin(v * 13))), .10 * (1 - u) ** 2 * (.7 + .3 * math.sin(v * 21)) - .004 * u, lerp(-Z * .45, Z * .92, v)), 2, 10); y.sheet(RIME, lambda u, v: (lerp(-.9, .9, u) * (1 - .4 * v), .012 + .02 * math.sin(u * 5) * math.sin(v * 7) - .02 * max(abs(2 * u - 1), abs(2 * v - 1)) ** 4, lerp(-Z * .15, Z * .12, v)), 5, 5)
        # the house: as large as its collider
        zf, zb = hz - hl, hz + hl; y.box(CREAM, -hw + .02, hw - .02, 0, hh - .10, zf + .02, zb - .02, 0, 'b'); y.box(colour, -hw, hw, 0, .52, zf, zb, .01, 'bt')
        for g in (-1, 1): [y.plank(*sorted((g * (hw - .02), g * (hw + .004))), .52, hh - .1, zf + .02 + i * (2 * hl - .04) / 9 - .012, zf + .02 + i * (2 * hl - .04) / 9 + .012, 'M_b_wood*', 0, 'tb') for i in (2, 4, 5, 7)]
        y.box('M_b_wood*', -hw - .06, hw + .06, hh - .10, hh - .02, zf - .06, zb + .06, .015); y.sheet(RIME, lambda u, v: (lerp(-hw - .07, hw + .07, u), hh - .02 + (.055 + .02 * math.sin(u * 9 + v * 4)) * (1 - max(abs(2 * u - 1), abs(2 * v - 1)) ** 6) + .002, lerp(zf - .07, zb + .07, v)), 5, 6); [fringe(y, (g * (hw + .055), hh - .09, zf), (g * (hw + .055), hh - .09, zb), 9, .34) for g in (-1, 1)]; [fringe(y, (-hw, hh - .09, z), (hw, hh - .09, z), 9, .30) for z in (zf - .055, zb + .055)]
        for x in (-.72, 0, .72): y.box('M_b_wood*', x - .27, x + .27, 1.12, 1.72, zf - .015, zf + .03, .01); y.box('M_b_pane', x - .22, x + .22, 1.17, 1.67, zf - .022, zf, 0); y.add(RIME, [(x - .22, 1.17, zf - .026), (x + .22, 1.17, zf - .026), (x + .22, 1.27 + .1 * r.random(), zf - .026), (x + .05, 1.22, zf - .026), (x - .22, 1.33 + .1 * r.random(), zf - .026)], [[4, 3, 2, 1, 0]])
        for g in (-1, 1): y.cyl('M_b_brass' if False else IRON, .17, *sorted((0, g * .02)), (g * hw, 1.35, hz + .5), 14, axis='x', caps='b' if g > 0 else 'a'); y.cyl('M_b_pane', .13, *sorted((0, g * .026)), (g * hw, 1.35, hz + .5), 14, axis='x', caps='b' if g > 0 else 'a')
        y.box(colour, -.36, .36, .08, 1.86, zb - .01, zb + .03, .01, 'k'); y.box(IRON, .22, .30, .95, 1.0, zb + .03, zb + .06, 0); y.turn(IRON, [(.09, hh - .05), (.09, hh + .75), (.13, hh + .77), (.13, hh + .84), (.02, hh + .92)], (hw - .35, 0, hz + .6), 10, caps='b'); y.turn(RIME, [(.105, hh + .30), (.12, hh + .5), (.11, hh + .75)], (hw - .37, 0, hz + .58), 9)
        # masts: the fore mast lowered on its crutch as they lie in harbour, the mizzen standing with its sail stowed, stiff as a board
        mz = hz + hl + .45 if zb + .5 < Z else hz - hl - .35; furred(y, WOOD, (0, 0, mz), (0, 5.4, mz + .15), .085, .03, 8); furred(y, WOOD, (.0, 1.35 + hh * .55, mz + .12), (.05, 3.6, mz + 1.9 if mz + 2 < Z + .6 else mz - 1.9), .05, .02)
        s_ = 1 if mz + 2 < Z + .6 else -1; y.tube(sail, [(.0, 2.62, mz + s_ * .20), (.07, 2.86, mz + s_ * .55), (.10, 3.06, mz + s_ * .95), (.06, 3.32, mz + s_ * 1.4), (0, 3.5, mz + s_ * 1.7)], lambda t: .05 + .09 * math.sin(math.pi * min(1, t + .12)), 8); [y.tube(ROPE, [(.05 + .15 * math.cos(q), 2.7 + .27 * k + .14 * math.sin(q), mz + s_ * (.3 + .42 * k)) for q in (TAU * i / 6 for i in range(7))], .010, 3, False) for k in range(4)]; fringe(y, (.05, 2.60, mz + s_ * .25), (.03, 3.4, mz + s_ * 1.65), 7, .40, .020)
        fz = -Z * .42; furred(y, WOOD, (0, 0, fz), (0, .55, fz), .09, .02, 8); furred(y, WOOD, (0, .52, fz + .05), (0, hh + .42, zf + .5), .085, .04, 8); y.beam((-.22, hh - .02, zf + .45), (.10, hh + .42, zf + .45), .06, .06, WOOD); y.beam((.22, hh - .02, zf + .45), (-.10, hh + .42, zf + .45), .06, .06, WOOD); fringe(y, (0, .50, fz + .1), (0, hh + .32, zf + .4), 14, .34, .020)
        tip = (0, 5.3, mz + .15); [furred(y, ROPE, tip, (g * (X - .12), .16, mz + d), .011, .014, 4) for g in (-1, 1) for d in (-.55, .75) if abs(mz + d) < Z - .2]; furred(y, ROPE, tip, (0, .5, -Z + .1), .012, .016, 4); fringe(y, tip, (0, .7, -Z + .3), 9, .30, .013)
        # a line of washing nobody took in, stiff
        for k, (x0, w, l_) in enumerate(((.24, .34, .5), (.46, .28, .62), (.64, .34, .42))): a, b = V(tip), V((0, .5, -Z + .1)); p = a.lerp(b, .55 + k * .07); y.sheet(('M_b_cloth', 'M_b_white', colour)[k], lambda u, v: (p.x + .05 * math.sin(v * 4 + k) + .02 * math.sin(u * 9), p.y - .05 - v * l_ - u * w * .5, p.z - w * u), 2, 3, (1, 0, 0)); y.sheet(('M_b_cloth', 'M_b_white', colour)[k], lambda u, v: (p.x - .004 + .05 * math.sin(v * 4 + k) + .02 * math.sin(u * 9), p.y - .05 - v * l_ - u * w * .5, p.z - w * u), 2, 3, (-1, 0, 0))
        # deck gear, all of it low: capstan stump, hatch, nets in a heap, baskets of herring, a coil, fish on the boards
        hz2 = -Z * .12; y.box('M_b_wood*', -.62, .62, 0, .09, hz2 - .5, hz2 + .5, .01, 'b'); [y.board((lerp(-.56, .56, (i + .5) / 5), .10, hz2 - .46), (lerp(-.56, .56, (i + .5) / 5), .10, hz2 + .46), .21, (0, 1, 0), .01, WOOD) for i in range(5)]; y.turn(IRON, [(.16, 0), (.13, .06), (.09, .14), (.12, .24), (.13, .27)], (-1.0, 0, -Z * .30), 10, caps='b')
        y.sheet(NET, lambda u, v: (1.02 + .52 * (2 * u - 1), .13 * math.sin(math.pi * u) * math.sin(math.pi * v) * (1 + .3 * math.sin(u * 17) * math.sin(v * 13)), -Z * .27 + .62 * (2 * v - 1)), 8, 8); y.sheet(RIME, lambda u, v: (.98 + .30 * (2 * u - 1), .025 + .13 * math.sin(math.pi * (.2 + .6 * u)) * math.sin(math.pi * (.2 + .6 * v)) - .05 * max(abs(2 * u - 1), abs(2 * v - 1)) ** 4, -Z * .27 + .36 * (2 * v - 1)), 4, 4)
        for x, z in ((-1.25, .3), (-1.1, .86), (1.3, .9)):
            y.turn('M_b_wood*', [(.17, 0), (.22, .13)], (x, 0, z), 11); y.cyl(DARK, .20, .06, .08, (x, 0, z), 10, caps='b')
            for i in range(6): a, q = r.uniform(0, TAU), r.uniform(0, .10); y.beam((x + q * math.cos(a) - .08 * math.cos(a * 3), .10 + .01 * i, z + q * math.sin(a) - .08 * math.sin(a * 3)), (x + q * math.cos(a) + .08 * math.cos(a * 3), .105 + .01 * i, z + q * math.sin(a) + .08 * math.sin(a * 3)), .038, .022, FISH, 0, (0, 1, 0), 'bkf')
        y.coil((-1.2, 0, -Z * .02), .22, 2, n=9); [y.tube(ROPE, [(g * (X + .02), -.02, z), (g * (X + .07), -.25, z), (g * (X + .07), -.62, z)], lambda t: (.015, .06, .045)[round(t * 2)], 5) for g in (-1, 1) for z in (-Z * .25, Z * .35)]
        # the moorings, straight as rods, furred, with a fringe: to the bollards of the quay on her right
        for g, z in (() if False else ((1, -Z * .55), (1, Z * .82))): y.box(IRON, *sorted((g * (X - .30), g * (X - .12))), 0, .10, z - .10, z + .10, .01, 'b')
    # where the sea took hold of her: a collar of broken plates, pushed up as it set, none higher than a step
    q = -Z - .2
    def edge(z): u = (z * house + Z) / L; return half(min(1, max(0, u)), .35)
    for g in (-1, 1):
        for i in range(13): z = lerp(-Z + .1, Z - .1, i / 12) + r.uniform(-.15, .15); x = edge(z) + r.uniform(.02, .10); a, b = r.uniform(.34, .75), r.uniform(.30, .62); y.stack.append(y.stack[-1] @ Matrix.Translation(V((g * x, SEA + r.uniform(-.02, .03), z))) @ Matrix.Rotation(r.uniform(-.25, .25), 4, 'Y') @ Matrix.Rotation(g * r.uniform(.12, .50), 4, 'Z')); y.add(SLAB, [(0 if g > 0 else -a, .0, -b / 2), (a if g > 0 else 0, -.02, -b * .42), (a if g > 0 else 0, -.02, b * .36), (0 if g > 0 else -a, .0, b / 2), (0 if g > 0 else -a, -.13, -b / 2), (a if g > 0 else 0, -.15, -b * .42), (a if g > 0 else 0, -.15, b * .36), (0 if g > 0 else -a, -.13, b / 2)], [[3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], [0, .8, .8, .8, .8]); y.stack.pop()
    for e in (-1, 1): 
        for i in range(5): x = lerp(-1.2, 1.2, i / 4) if e * house > 0 else lerp(-.5, .5, i / 4); a, b = r.uniform(.4, .7), r.uniform(.3, .5); y.stack.append(y.stack[-1] @ Matrix.Translation(V((x, SEA, e * (Z + (.02 if e * house > 0 else -.35 * abs(i - 2) / 2 + .1))))) @ Matrix.Rotation(-e * r.uniform(.15, .4), 4, 'X') @ Matrix.Rotation(r.uniform(-.3, .3), 4, 'Y')); y.box(SLAB, -a / 2, a / 2, -.13, 0, *sorted((0, e * b)), .02, 'b'); y.stack.pop()
    for b in [k for k in MOLE['colliders'] if k['kind'] == 'bollard']:   # her own two
        bx, by, bz = (b['c'][i] - (c['c'][0], top, c['c'][2])[i] for i in range(3))
        if abs(bz) < Z + 1.5 and 0 < bx - X < 3.4:
            z = max(-Z * .8, min(Z * .8, bz * .82)); a = V((X - .10, .10, z)); e = V((bx - .30, by - .05, bz)); m = a.lerp(e, .5) - V((0, .05, 0)); y.tube(ROPE, [a, m, e], .028, 6); y.tube(RIME, [a + V((0, .02, 0)), m + V((0, .02, 0)), e + V((0, .02, 0))], .034, 5); fringe(y, tuple(a), tuple(e), 14, .30, .016); y.tube(ROPE, [(bx + .36 * math.cos(q), by - .06 + .012 * i, bz + .36 * math.sin(q)) for i in range(13) for q in (math.pi + i * .95,)], .028, 4)
            y.box(IRON, X - .22, X - .02, 0, .14, z - .06, z + .06, .01, 'b')
    n = 'DA 114' if house > 0 else 'DA 119'; o = y.node(name, (0, 0, 0)); print(f'[boats] {name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} triangles')
boat('boat_1', 4, 13, 1, BLUE, 'M_bl_sail'); boat('boat_2', 4, 11, -1, RED, 'M_b_cloth')
if SHOW: bpy.data.objects['boat_2'].location.x += 7
if not SHOW: done('convoy/boats.glb', ao=24, distance=1.2)
else: hp.finish(ao=False); hp.preview(f'{SHOW}/boats.png', cam=(13, 7, -13), target=(3, .8, 0), res=(1280, 720))
