"""What frost(v) puts on Basin Nine, on top of breakfast.  run.sh tools/blender/blocks/frost.py [preview <dir>]   ->  convoy/frost.glb
Node `street`, in the frame of `halt`: rime on the cloth, the pot, the cups and the plates, the chairs frozen to the street, icicles from the awning, the parapets and the pipes. Node `wharf`, its origin that of WHARF in src/convoy/bargeart.js: the top pound under rime, ice round the boats, icicles from the coping.
Places come from breakfast.py and town.py. Two materials: M_bl_frost (grows by a noise) and M_bl_icicle (grows down from its root: v is 0 there and 1 at the tip)."""
import os, sys; HERE_ = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE_, d)) for d in ('..', '../barge')]
from bkit import *
hp.reset(); SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; y = Yard(21); r = y.r; TD = LAYOUT['townY']; HALT = next(c for c in LAYOUT['cars4'] if c['id'] == 'halt'); T1 = ext(next(c for c in HALT['colliders'] if c['name'] == 'table_1')); CX, CZ, TOP = (T1[0] + T1[1]) / 2, (T1[4] + T1[5]) / 2, T1[3]; F, I = 'M_bl_frost', 'M_bl_icicle'
def drip(p, L, q=.016, n=4):
    x, h, z = p; t = r.uniform(0, 1.5); P = [(x + q * math.cos(t + TAU * i / n), h, z - q * math.sin(t + TAU * i / n)) for i in range(n)] + [(x + q * .3, h - L, z)]; y.add(I, P, [[(i + 1) % n, n, i] for i in range(n)], None, None, [[(0, 1), (0, 0), (0, 1)]] * n)
def fringe(a, b, m, L=.25, q=.016):
    a, b = V(a), V(b)
    for i in range(m): k = r.random(); drip(tuple(a.lerp(b, (i + r.uniform(.05, .95)) / m)), L * (.25 + 1.2 * k * k), q * (.6 + .7 * k))
def patch(cx, h, cz, rad, n=16, rings=4, lump=.004, squash=1.0, phase=0):
    """A flat growth with a feathered rim, a few millimetres thick in the middle."""
    k = [r.uniform(.72, 1.18) for _ in range(n)]; y.sheet(F, lambda u, v: (cx + math.cos(-u * TAU + phase) * rad * v * lerp(1, k[round(u * n) % n], v), h + lump * (1 - v * v) * (r.uniform(.6, 1.2) if v else 1) + .0012, cz + math.sin(-u * TAU + phase) * rad * squash * v * lerp(1, k[round(u * n) % n], v)), n, rings, uv=lambda u, v: (2, 1 - v))
def coat(prof, at, n=14, grow=.006, side=1.0): y.turn(F, [(q + grow * r.uniform(.6, 1.4), h) for q, h in prof], at, n)
def quill(p, d, L, w=.006): p, d = V(p), V(d).normalized(); s = d.orthogonal().normalized() * w; y.add(F, [p - s, p + s, p + d * L], [[0, 1, 2], [2, 1, 0]])
def node(name):
    """uv of the rime: v 1 in the middle of a patch, 0 at its rim, where the shader lets it fray; 1 on everything that has no rim."""
    t = y.b[F][3]; t[:] = [[(0, v) if u == 2 and 0 <= v <= 1 else (0, 1) for u, v in f] for f in t]; y.node(name)
# ── the table: a skin over the cloth, thick towards the wind (-x, -z), a fringe round the hem
patch(CX - .04, TOP, CZ - .03, .40, 24, 5, .006); [quill((CX + .40 * math.cos(a), TOP + .002, CZ + .40 * math.sin(a)), (math.cos(a) - .4, .25, math.sin(a) - .4), r.uniform(.02, .055)) for a in (r.uniform(0, TAU) for _ in range(50))]
for i in range(26): a = TAU * i / 26 + r.uniform(-.1, .1); drip((CX + .452 * math.cos(a), TD + .13 + .03 * math.cos(a * 4), CZ + .452 * math.sin(a)), r.uniform(.03, .10), .009)
y.turn(F, [(.448, TD + .46), (.445, TD + .62), (.438, TOP - .02), (.42, TOP + .004)], (CX, 0, CZ), 24)
# the pot: furred all over, a tongue of ice at its lip, and what ran down it
at = (CX + .02, TOP, CZ + .02); coat([(.071, .002), (.086, .05), (.074, .11), (.061, .16), (.037, .20), (.042, .212), (.004, .226)], at, 14, .007); [quill((at[0] + .075 * math.cos(a), TOP + h, at[2] + .075 * math.sin(a)), (math.cos(a) - .7, .5, math.sin(a) - .6), r.uniform(.015, .035), .004) for a, h in ((r.uniform(2.2, 5.4), r.uniform(.03, .19)) for _ in range(46))]; y.tube(F, [(CX + .09, TOP + .056, CZ + .02), (CX + .15, TOP + .106, CZ + .02), (CX + .08, TOP + .176, CZ + .02)], .0125, 5)
drip((CX - .028, TOP + .205, CZ + .02), .13, .011, 6); drip((CX - .034, TOP + .20, CZ + .035), .07, .007, 5); patch(CX - .035, TOP + .004, CZ + .025, .045, 10, 2, .010)
# the cups: coffee gone hard and white, a fur round the rim; plates, eggs, bread, the pan
for x, z in ((-.04, .22), (.06, -.24)): patch(CX + x, TOP + .053, CZ + z, .032, 10, 2, .005); coat([(.026, .002), (.039, .062), (.036, .068)], (CX + x, TOP, CZ + z), 12, .004); [quill((CX + x + .037 * math.cos(a), TOP + .066, CZ + z + .037 * math.sin(a)), (math.cos(a) - .3, 1.4, math.sin(a) - .3), r.uniform(.008, .022), .003) for a in (TAU * i / 14 for i in range(14))]
for x, z in ((-.2, .12), (.2, -.14)): patch(CX + x, TOP + .028, CZ + z, .115, 16, 3, .008)
patch(CX - .2, TOP + .078, CZ + .12, .075, 12, 3, .012); patch(CX + .235, TOP + .034, CZ + .20, .085, 12, 2, .010); y.tube(F, [(CX + .29, TOP + .055, CZ + .16), (CX + .43, TOP + .062, CZ + .04)], .013, 5); patch(CX - .285, TOP + .033, CZ - .15, .055, 8, 2, .006)
# ── the chairs: slats and back furred on top, every foot in a lump of ice with the street round it gone white
for at, turn in (((CX + .03, TD, CZ + .86), 7), ((CX - .04, TD, CZ - .84), 176)):
    with y.at(at, (0, turn, 0)):
        for i in range(5): q = -.19 + i * .088; y.box(F, -.205, .205, .481, .487 + .003 * (i % 2), q + .004, q + .074, .003, 'b'); fringe((-.2, .464, q + .04), (.2, .464, q + .04), 6, .05, .007)
        y.tube(F, [(-.18, .872, .247), (.18, .872, .247)], .0145, 5); fringe((-.18, .85, .25), (.18, .85, .25), 9, .06, .007); [y.tube(F, [(g * .185, .462, -.15), (g * .185, .468, .12)], .0135, 5) for g in (-1, 1)]
        for g in (-1, 1):
            for x, z in ((g * .19, -.2), (g * .20, .25)):
                k = [r.uniform(.8, 1.25) for _ in range(9)]; y.sheet(F, lambda u, v: (x + math.cos(-u * TAU) * lerp(.017, .115, v ** 1.6) * k[round(u * 9) % 9], .15 * (1 - v) ** 2.2 + .002, z + math.sin(-u * TAU) * lerp(.017, .115, v ** 1.6) * k[round(u * 9) % 9]), 9, 5)
                for _ in range(5): a = r.uniform(0, TAU); quill((x + .09 * math.cos(a), .006, z + .09 * math.sin(a)), (math.cos(a), .16, math.sin(a)), r.uniform(.04, .10), .008)
        patch(0, .009, .02, .52, 22, 4, .004)
patch(CX, TD + .003, CZ, .85, 26, 4, .003, .8); patch(CX - 1.1, TD + .005, CZ - 1.0, .8, 20, 3, .003); patch(CX + 1.3, TD + .007, CZ + .5, .7, 20, 3, .003, .7)
# ── icicles from everything that has an edge over the street: awnings, the parapets of the roofs (their colliders say where)
for c in HALT['colliders']:
    if c['type'] != 'box' or c['c'][1] > 9: continue
    a, b, h0, h1, p, q = ext(c)
    if c['kind'] == 'awning':
        g = 1 if c['c'][0] < 0 else -1; x = b if g > 0 else a; fringe((x, h0 + .02, p), (x, h0 + .02, q), round((q - p) * 6), .34, .018) if b - a < q - p else fringe((a, h0 + .02, q), (b, h0 + .02, q), round((b - a) * 6), .34, .018)
        y.sheet(F, lambda u, v: (lerp(a + .02, b - .02, u), h1 + .012 + .02 * math.sin(math.pi * u) * r.uniform(.6, 1.3), lerp(p + .02, q - .02, v)), 5, max(3, round((q - p) * 1.2)))
    elif c['kind'] == 'parapet':
        long = q - p > b - a; y.sheet(F, lambda u, v: (lerp(a - .02, b + .02, u), h1 + .015 + .05 * math.sin(math.pi * (v if not long else u)) * r.uniform(.7, 1.2), lerp(p - .02, q + .02, v)), 2 if long else max(2, round(b - a)), max(2, round(q - p)) if long else 2)
        if long: x = b + .015 if c['c'][0] < 0 else a - .015; fringe((x, h0 + .10, p), (x, h0 + .10, q), round((q - p) * 4), .42, .020)
        else: z = q + .015; fringe((a, h0 + .10, z), (b, h0 + .10, z), round((b - a) * 3), .40, .020)
fringe((-8.33, TD + 2.5, 21.08), (-8.33, TD + 2.5, 22.12), 9, .20, .013)
node('street')
# ── the top pound: rime over the ice in long tongues, a seam along the quays, collars round the two boats, the coping hung with icicles
W, Q, X, Z = .15, .9, 24, 7
y.sheet(F, lambda u, v: (lerp(-X + .05, X - .05, u), W + .045 + .012 * math.sin(u * 41) * math.sin(v * 17) + r.uniform(0, .008), lerp(-Z + .05, Z - .05, v)), 48, 14)
for g in (-1, 1):
    y.sheet(F, lambda u, v: (lerp(-X, X, u), W + .05 + .22 * (1 - v) ** 2 * (.7 + .3 * math.sin(u * 60)), g * (Z - .01 - v * (.55 + .25 * math.sin(u * 37)))), 48, 3); fringe((-X, Q - .04, g * (Z - .075)), (X, Q - .04, g * (Z - .075)), 110, .40, .022); y.sheet(F, lambda u, v: (lerp(-X - .5, X + .5, u), Q + .045 + .03 * math.sin(math.pi * v) * r.uniform(.6, 1.4), g * lerp(Z - .07, Z + 1.5, v)), 40, 4)
fringe((X - .075, Q - .04, -Z), (X - .075, Q - .04, Z), 30, .38, .022); fringe((-X - .2, Q - .1, -2.6), (-X - .2, Q - .1, 2.6), 16, .5, .03)
for x, z, w, l in ((-10.9, 4.3, 9, 2.5), (9, -5.05, 4.5, 1.7)):
    n = 44; k = [r.uniform(.12, .5) for _ in range(n)]
    def rim(u, o):
        t = (u * 4) % 4; s = int(t); f = t - s; c = [(-w - o, l + o), (w + o, l + o), (w + o, -l - o), (-w - o, -l - o)]; a, b = c[s % 4], c[(s + 1) % 4]; return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
    y.sheet(F, lambda u, v: (x + rim(u, k[round(u * n) % n] * v)[0], W + .05 + .20 * (1 - v) ** 1.6 * (.6 + k[round(u * n) % n]), z + rim(u, k[round(u * n) % n] * v)[1]), n, 3); [fringe((x - w, W + .60, z + g * (l + .06)), (x + w, W + .60, z + g * (l + .06)), round(w * 4), .30, .02) for g in (-1, 1)]
for g, xs in ((1, (-12, 10)), (-1, (-6, 16))):
    for x in xs: patch(x, Q + 3.79, g * (Z + 2.0), .16, 10, 2, .03); [drip((x + .29 * math.cos(a), Q + 3.52, g * (Z + 2.0) + .29 * math.sin(a)), r.uniform(.08, .25), .012) for a in (TAU * i / 9 for i in range(9))]
node('wharf'); print('[frost]', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'}); hp.finish(ao=False, uv=False); hp.export('convoy/frost.glb')
