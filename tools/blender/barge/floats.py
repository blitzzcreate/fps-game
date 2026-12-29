"""The floats of the Cut (convoy.barges).  run.sh tools/blender/barge/floats.py [barge] [lighter] [pontoon] [preview <dir>]   ->  convoy/barge_{barge,lighter,pontoon}.glb
Origin in the middle of the deck, which is y 0, long side along z, hull down to -1.2; what is solid is BARGE_KINDS in src/world/layout.js, read here from layout.json. The water stands at -0.9 (LOCK.free).
Nodes: `hull` (everything that never differs), `LOT` and `NAME` (signs that the game moves on to the float's own cell of the atlas), empties `LAMP` (the lantern) and `CLEAT_1..4` (where the mooring ropes are made fast)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *
DEF = {b['barge']: b for b in LAYOUT['barges']}; want = [k for k in DEF if k in sys.argv] or list(DEF); SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; BOTTOM = -1.2

def hull(y, W, L, rake, rise, strakes=4, step=2.6, straps=2.4):
    """A box with raked ends under a deck W x L: strakes on the sides, planks across the ends, a rubbing strake all round, iron straps. rake: metres the bottom is shorter at either end, rise: height of the foot of the end."""
    X, Z = W / 2, L / 2; foot = lambda z: BOTTOM if abs(z) < Z - rake else lerp(BOTTOM, rise, (abs(z) - Z + rake) / rake)
    for g in (-1, 1):
        n = (g, 0, 0); hh = (-.02 - BOTTOM) / strakes
        y.add(WOOD, [(g * (X - .035), -.01, z) for z in (-Z, -Z + rake, Z - rake, Z)] + [(g * (X - .035), foot(z), z) for z in (-Z, -Z + rake, Z - rake, Z)], [(q if g > 0 else q[::-1]) for q in ([4, 0, 1, 5], [5, 1, 2, 6], [6, 2, 3, 7])], None, AX[2])
        for i in range(strakes):
            y1 = -.02 - hh * i; y0 = y1 - hh; ym = (y0 + y1) / 2; zz = Z if ym > rise + hh / 2 else Z - rake * (rise - y0) / (rise - BOTTOM) * .98; cuts = [-zz]; q = -zz + step * (.5 + .5 * (i % 2)) + y.r.uniform(-.2, .2)
            while q < zz - 1: cuts.append(q); q += step + y.r.uniform(-.3, .3)
            for a, b in zip(cuts, cuts[1:] + [zz]): e = y.r.uniform(0, .014); y.board((g * (X - .016 + e), ym, a + .004), (g * (X - .016 + e), ym, b - .004), hh - .006, n, .014)
        y.plank(*sorted((g * (X - .03), g * (X + .055))), -.31, -.13, -Z - .04, Z + .04, RAW, .022, 'r' if g < 0 else 'l'); L > 5 and [y.box(CREAM, *sorted((g * (X + .02), g * (X + .062))), -.312, -.126, *sorted((k * (Z - 1.1), k * (Z + .045))), 0, 'r' if g < 0 else 'l') for k in (-1, 1)]; y.box(IRON, *sorted((g * (X + .05), g * (X + .072))), -.245, -.195, -Z, Z, .008, 'r' if g < 0 else 'l')
        q = -Z + rake + .3
        while q < Z - rake: y.box(IRON, *sorted((g * (X - .02), g * (X + .022))), BOTTOM + .02, -.31, q - .035, q + .035, 0, 'r' if g < 0 else 'l'); y.bolts([(g * (X + .022), k, q) for k in (-.45, -.95)], n); q += straps
    y.add(WOOD, [(a * (X - .02), foot(z), z) for z in (-Z, -Z + rake, Z - rake, Z) for a in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)], None, AX[0])   # the bottom
    for g in (-1, 1):   # ends: planks across, laid from the beam down to the foot
        m = max(2, round(-rise / .2)); y.plank(-X - .055, X + .055, -.31, -.13, *sorted((g * (Z - .03), g * (Z + .055))), RAW, .022, 'k' if g > 0 else 'f'); L > 5 and [y.box(CREAM, *sorted((k * (X - .7), k * (X + .062))), -.312, -.126, *sorted((g * (Z + .02), g * (Z + .062))), 0, 'k' if g > 0 else 'f') for k in (-1, 1)]
        for i in range(m): a, b = lerp(-.01, rise, i / m), lerp(-.01, rise, (i + 1) / m); y.board((-X, (a + b) / 2, g * Z), (X, (a + b) / 2, g * Z), a - b - .006, (0, 0, g), .014)
        for i in range(4): a, b = i / 4, (i + 1) / 4; p = lambda t, x: V((x, lerp(rise, BOTTOM, t), g * (Z - rake * t))); y.board((p(a, -X) + p(b, -X)) / 2, (p(a, X) + p(b, X)) / 2, (p(b, 0) - p(a, 0)).length - .006, (0, -rake, g * (rise - BOTTOM)), .014)
        for a in (-1, 1): y.box(IRON, *sorted((a * (X - .16), a * (X + .03))), rise, -.31, *sorted((g * (Z - .2), g * (Z + .03))), .012, 'tb'); y.bolts([(a * (X - .07), k, g * (Z + .03)) for k in (rise + .06, -.36)], (0, 0, g))
def deck(y, x0, x1, z0, z1, along, w=.24, worn=.12, step=3.4):
    """Deck planks, tops at y 0 or a few millimetres under it. along: 'x' or 'z'."""
    a0, a1, b0, b1 = (z0, z1, x0, x1) if along == 'z' else (x0, x1, z0, z1); n = max(1, round((b1 - b0) / w)); ww = (b1 - b0) / n
    y.add(DARK, [(x0, -.03, z0), (x1, -.03, z0), (x1, -.03, z1), (x0, -.03, z1)], [[3, 2, 1, 0]])
    for i in range(n):
        b = b0 + ww * (i + .5); cuts = [a0]; q = a0 + step * y.r.uniform(.4, 1)
        while q < a1 - .8: cuts.append(q); q += step * y.r.uniform(.8, 1.1)
        for p, q in zip(cuts, cuts[1:] + [a1]): h = -y.r.uniform(0, .009); P = [(b, h, p + .003), (b, h, q - .003)] if along == 'z' else [(p + .003, h, b), (q - .003, h, b)]; y.board(*P, ww - .008, (0, 1, 0), .012, RAW if y.r.random() < worn else WOOD)
def edge(y, W, L):
    """The covering board round the deck, a finger higher than the planks."""
    X, Z = W / 2, L / 2
    for g in (-1, 1): y.plank(*sorted((g * (X - .17), g * X)), -.05, .024, -Z, Z, RAW, .014, 'b'); y.plank(-X + .17, X - .17, -.05, .022, *sorted((g * (Z - .17), g * Z)), RAW, .014, 'blr')
def cleat(y, i, x, z, turn=0):
    """Cast iron, low enough to step over, with a few turns of rope on it."""
    with y.at((x, .022, z), (0, turn, 0)): y.box(IRON, -.05, .05, 0, .02, -.13, .13, .006, 'b'); [y.cyl(IRON, .026, .015, .085, (0, 0, k * .05), 6, caps='') for k in (-1, 1)]; y.tube(IRON, [(0, .085, -.17), (0, .1, -.08), (0, .1, .08), (0, .085, .17)], lambda t: .016 + .014 * math.sin(math.pi * t), 6); y.tube(ROPE, [(.04 * math.sin(k * 1.9), .045 + .008 * k, .07 * math.cos(k * 1.9 + .4)) for k in range(6)], .015, 4)
    y.empty.append((f'CLEAT_{i}', (x, .1, z)))
def lantern(y, x, h, z, k=1.0):
    """A ship's lantern: tin, four panes, a flame. Its glass is what one sees of a float in the dark."""
    with y.at((x, h, z), scale=k): y.cyl(IRON, .075, 0, .03, n=8, r2=.068); y.cyl(GLOW, .042, .03, .15, n=7, caps=''); [y.box(IRON, a * .058 - .006, a * .058 + .006, .03, .155, b * .058 - .006, b * .058 + .006, 0, 'tb') for a in (-1, 1) for b in (-1, 1)]; y.turn(IRON, [(.082, .15), (.075, .175), (.035, .21), (.03, .24), (.012, .25)], n=8, caps='ab'); y.tube(IRON, [(-.05, .2, 0), (-.04, .3, 0), (.04, .3, 0), (.05, .2, 0)], .005, 3)
    y.empty.append(('LAMP', (x, h + .09 * k, z)))
def fender(y, x, z, g, h=.62): y.tube(ROPE, [(x + g * .062, -.12, z), (x + g * .062, -.2, z), (x + g * .062, -.2 - h * .5, z), (x + g * .062, -.2 - h, z)], lambda t: (.016, .058, .066, .04)[round(t * 3)], 7); y.tube(ROPE, [(x - g * .1, .034, z), (x + g * .01, .036, z), (x + g * .062, -.14, z)], .012, 4)
def finish(y, kind, lots, names, cam):
    h = y.node('hull'); [hp.empty(n, at=p, parent=h) for n, p in y.empty]
    for node, l in (('LOT', lots), ('NAME', names)):
        if l: [y.sign(f'{node.lower()}_0', *a) for a in l]; y.node(node, parent=h)
    t = done(f'convoy/barge_{kind}.glb', preview=f'{SHOW}/{kind}.png' if SHOW else None, cam=cam, res=(1100, 620)); print(f'[floats] {kind}: {t} triangles')

def barge():
    y = Yard(4); y.empty = []; c = {k['name']: ext(k) for k in DEF['barge']['colliders']}; L = 18; hull(y, 5, L, 1.9, -.52); cl, cr, cf, cb = (c[f'coaming_{k}'] for k in 'lrfb')
    for g in (-1, 1): deck(y, *sorted((g * 1.55, g * 2.33)), -6, 4.6, 'z', .26, .3)
    deck(y, -2.33, 2.33, -8.83, -6, 'x', .34, .2); deck(y, -2.33, 2.33, 4.6, 8.83, 'x', .34, .2); edge(y, 5, L)
    # Coamings: three planks high, an iron angle on top that the shovels have polished.
    for g, e in ((-1, cl), (1, cr)):
        x0, x1, _, h, z0, z1 = e; out = x0 if g < 0 else x1; inn = x1 if g < 0 else x0; y.plank(*((x0 + .035, x1 - .012) if g < 0 else (x0 + .012, x1 - .035)), 0, h - .01, z0 + .01, z1 - .01, WOOD, 0, 'bt')
        for i in range(3):
            a = .02 + .345 * i
            for p, q in ((z0, -1.4), (-1.4, z1)): y.board((out - g * .012, a + .17, p + .01), (out - g * .012, a + .17, q - .004), .335, (g, 0, 0), .012); 
        y.box(IRON, x0 - .008, x1 + .008, h - .055, h, z0 - .008, z1 + .008, .01, 'b')
        for z in (-5.2, -3.1, -1.0, 1.1, 3.2): y.box(IRON, *sorted((out - g * .02, out + g * .03)), 0, h - .05, z - .04, z + .04, 0, 'rb' if g < 0 else 'lb'); y.bolts([(out + g * .03, k, z) for k in (.2, .55, .9)], (g, 0, 0))
    for g, e in ((-1, cf), (1, cb)):
        x0, x1, _, h, z0, z1 = e; out = z0 if g < 0 else z1
        for i in range(3): y.plank(-1.55, 1.55, .345 * i + .004, .345 * i + .345, z0, z1, WOOD, .012, 'b')
        y.box(IRON, x0 - .15, x1 + .15, h - .055, h, z0 - .008, z1 + .008, .01, 'b')
    # Salt: level as it was trimmed, worn into a hollow where they dug, a crust along the wood.
    x0, x1, _, h, z0, z1 = c['hold']; N = [[y.r.uniform(-1, 1) for _ in range(45)] for _ in range(14)]; NU, NV = 10, 32
    def salt(u, v):
        i, j = u * NU, v * NV; d = min(u, 1 - u) * 2.8; q = N[round(i)][round(j)] * .018 + .022 * math.sin(v * 23 + 2 * u) * math.sin(u * 7 + 1); q -= .10 * math.exp(-((u - .62) / .22) ** 2 - ((v - .78) / .07) ** 2) - .055 * math.exp(-((u - .3) / .2) ** 2 - ((v - .84) / .05) ** 2); return (lerp(x0, x1, u), h + q - .05 * math.exp(-d / .12), lerp(z0, z1, v))
    y.sheet(SALT, salt, NU, NV); y.beam((.1, h + .02, 1.3), (1.18, h + .035, -1.9), .24, .035, RAW, .008)
    y.beam((.42, h - .12, 2.35), (.66, h + .92, 2.6), .034, .034, RAW, .006); y.add(IRON, [V(p) for p in ((.30, h + .10, 2.27), (.50, h + .10, 2.22), (.47, h - .16, 2.24), (.28, h - .14, 2.28))], [[0, 1, 2, 3], [3, 2, 1, 0]], [.5, .5])
    # The sheet of the hold, rolled up and lashed along the left coaming.
    y.tube(CLOTH, [(-1.615, .93 + .012 * math.sin(i * 2.1), lerp(-5.3, 3.8, i / 10)) for i in range(11)], lambda t: .062 + .008 * math.sin(t * 40), 7); [y.tube(ROPE, [(-1.55, 1.085, z), (-1.63, 1.02, z), (-1.695, .93, z + .02), (-1.62, .85, z), (-1.55, .86, z)], .011, 4) for z in (-4.6, -2.6, -.5, 1.5, 3.3)]
    # The cuddy, where a crew of two slept: matchboard in red, a cream band, a hatch that slides, a stove.
    x0, x1, _, h, z0, z1 = c['cuddy']; w = .19
    y.box(RED, x0 + .012, x1 - .012, 0, h - .05, z0 + .012, z1 - .012, 0, 'bt')
    for a0, a1, f, n in ((x0, x1, lambda t: (t, 0, z0), (0, 0, -1)), (x0, x1, lambda t: (t, 0, z1), (0, 0, 1)), (z0, z1, lambda t: (x0, 0, t), (-1, 0, 0)), (z0, z1, lambda t: (x1, 0, t), (1, 0, 0))):
        m = round((a1 - a0) / w)
        for i in range(m): p = V(f(lerp(a0, a1, (i + .5) / m))); y.board(p + V((0, .03, 0)) - V(n) * .004, p + V((0, h - .22, 0)) - V(n) * .004, (a1 - a0) / m - .004, n, .01, RED)
    y.box(CREAM, x0 - .012, x1 + .012, h - .22, h - .05, z0 - .012, z1 + .012, .008, 'bt'); y.box(IRON, x0 - .035, x1 + .035, h - .05, h, z0 - .035, z1 + .035, .012, 'b'); [y.plank(lerp(x0, x1, i / 9) + .004, lerp(x0, x1, (i + 1) / 9) - .004, h - .02, h + .006 + .012 * math.sin(math.pi * (i + .5) / 9), z0 - .02, z1 + .02, WOOD, 0, 'b') for i in range(9)]
    y.plank(-.36, .36, h, h + .055, 6.5, 7.62, RED, .012, 'b'); [y.plank(a * .42 - .03, a * .42 + .03, h, h + .04, 6.0, 7.62, RAW, .008, 'b') for a in (-1, 1)]
    for a in (-1, 1): y.box(CREAM, *sorted((a * .015, a * .37)), .06, h - .24, z1, z1 + .022, .008, 'k'); y.box(RED, *sorted((a * .07, a * .315)), .16, h - .36, z1 + .02, z1 + .028, 0, 'k'); y.box(IRON, *sorted((a * .30, a * .41)), .9, .94, z1 + .02, z1 + .034, 0, 'k'); y.box(IRON, *sorted((a * .30, a * .41)), .22, .26, z1 + .02, z1 + .034, 0, 'k')
    y.tube(IRON, [(.05, .56, z1 + .024), (.05, .56, z1 + .06), (.12, .56, z1 + .06)], .009, 4)
    for g, x in ((-1, x0), (1, x1)): 
        for z in (6.2, 7.0): y.cyl(IRON, .145, *sorted((0, g * .02)), (x, .72, z), 12, axis='x', caps='b' if g > 0 else 'a', edge=.8); y.cyl('M_b_pane', .11, *sorted((0, g * .024)), (x, .72, z), 12, axis='x', caps='b' if g > 0 else 'a')
    y.turn(IRON, [(.10, h), (.095, h + .03), (.055, h + .04), (.05, h + .50)], (.92, 0, 6.05), 9); y.turn(IRON, [(.055, h + .47), (.115, h + .53), (.02, h + .60)], (.92, 0, 6.05), 9, caps='ab')
    y.beam((-1.12, h - .1, 5.62), (-1.12, h + .42, 5.62), .035, .035, IRON); y.beam((-1.12, h + .40, 5.62), (-1.12, h + .40, 5.36), .022, .03, IRON); lantern(y, -1.12, h + .06, 5.40, 1.15)
    for i, (x, z, r) in enumerate(((-2.24, -7.6, 0), (2.24, -7.6, 0), (-2.24, 8.0, 0), (2.24, 7.4, 0)), 1): cleat(y, i, x, z, r)
    y.coil((1.75, .0, -7.35), .27, 3); y.coil((-1.72, .0, 8.25), .22, 2); [fender(y, g * 2.5, z, g) for g in (-1, 1) for z in (-5.4, .4, 5.9)]
    y.beam((2.02, .035, -4.6), (2.08, .035, 3.3), .05, .05, RAW, .01); y.beam((2.08, .03, 3.2), (2.09, .03, 4.3), .15, .022, RAW)     # a sweep, stowed
    for g in (-1, 1): y.sign('draught', (g * 2.5, -.71, -6.75), (g, 0, 0), height=.74, off=.018); y.sign('number', (g * 1.55, .55, 2.15), (g, 0, 0), height=.26, off=.022)
    finish(y, 'barge', [((-1.55, .52, -2.05), (-1, 0, 0), (0, 1, 0), .5, .022), ((1.55, .52, -2.05), (1, 0, 0), (0, 1, 0), .5, .022), ((0, .56, -6), (0, 0, -1), (0, 1, 0), .5, .012), ((0, .004, 8.3), (0, 1, 0), (0, 0, -1), .5, .008)], [((g * 2.5, -.075, -7.6), (g, 0, 0), (0, 1, 0), .001, 0) for g in ()] + [((0, h - .135, z1 + .012), (0, 0, 1), (0, 1, 0), .15), ((x0 - .012, h - .135, 6.6), (-1, 0, 0), (0, 1, 0), .15), ((x1 + .012, h - .135, 6.6), (1, 0, 0), (0, 1, 0), .15), ((0, -.42, -9), (0, 0, -1), (0, 1, 0), .19, .03)], (11, 7, 15))
def lighter():
    y = Yard(6); y.empty = []; hull(y, 3.4, 9, 1.4, -.6, straps=2.0); deck(y, -1.53, 1.53, -4.33, 4.33, 'x', .36, .22); edge(y, 3.4, 9)
    x0, x1, _, h, z0, z1 = [ext(k) for k in DEF['lighter']['colliders'] if k['name'] == 'lot'][0]; t = .035
    y.box(DARK, x0 + t, x1 - t, 0, h - t, z0 + t, z1 - t, 0, 'b')
    for i in range(5):
        a, b = .02 + (h - .04) / 5 * i, .02 + (h - .04) / 5 * (i + 1); m = (a + b) / 2; q = b - a - .012
        for p, r, n in (((x0, m, z0 + t), (x0, m, z1 - t), (-1, 0, 0)), ((x1, m, z0 + t), (x1, m, z1 - t), (1, 0, 0)), ((x0 + t, m, z0), (x1 - t, m, z0), (0, 0, -1)), ((x0 + t, m, z1), (x1 - t, m, z1), (0, 0, 1))): y.board(V(p) - V(n) * .02, V(r) - V(n) * .02, q, n, .012, RAW)
        y.board((lerp(x0, x1, (i + .5) / 5), h - .012, z0 + .01), (lerp(x0, x1, (i + .5) / 5), h - .012, z1 - .01), 1.1 / 5 - .012, (0, 1, 0), .012, RAW)
    for a in (x0, x1 - .1): 
        for b in (z0, z1 - .1): y.plank(a, a + .1, 0, h - .02, b, b + .1, RAW, .01, 'b')
    for b in (z0 + .24, z1 - .24): y.tube(ROPE, [(x0 - .14, .03, b), (x0 - .012, .6, b), (x0 - .01, h + .012, b), (x1 + .01, h + .012, b), (x1 + .012, .6, b), (x1 + .14, .03, b)], .015, 5); y.bolts([(x0 - .14, .003, b), (x1 + .14, .003, b)], (0, 1, 0), .05, .03)
    for i, (x, z) in enumerate(((-1.42, -3.9), (1.42, -3.9), (-1.42, 3.9), (1.42, 3.2)), 1): cleat(y, i, x, z)
    y.coil((.72, 0, -3.5), .25, 2); [fender(y, g * 1.7, z, g) for g in (-1, 1) for z in (-2.1, 1.9)]
    for i in range(4): y.beam((.55 + i * .17, .032 + .004 * (i % 2), -.6 - .13 * i), (.52 + i * .172, .034, 2.7 - .1 * (i % 3)), .155, .03, RAW if i % 2 else WOOD, .006)   # planks for a stage
    y.beam((-1.18, .035, -1.6), (-1.12, .035, 3.6), .045, .045, RAW, .008); y.tube(IRON, [(-1.12, .035, 3.6), (-1.12, .035, 3.86), (-1.07, .035, 3.93), (-1.0, .04, 3.88)], .012, 5)    # a boathook
    y.cyl(IRON, .06, .0, .03, (1.42, .02, 4.2), 8); y.beam((1.42, .03, 4.2), (1.42, 1.32, 4.2), .04, .04, IRON); y.beam((1.42, 1.31, 4.2), (1.18, 1.31, 4.2), .028, .022, IRON); lantern(y, 1.2, .97, 4.2, 1.1)
    finish(y, 'lighter', [((x0, .55, -2.6), (-1, 0, 0), (0, 1, 0), .30, .012), ((x1, .55, -2.6), (1, 0, 0), (0, 1, 0), .30, .012), ((-.9, .55, z1), (0, 0, 1), (0, 1, 0), .30, .012), ((-.1, 0, 1.0 + .55), (0, 1, 0), (0, 0, -1), .34, .008)], [((0, -.44, g * 4.5), (0, 0, g), (0, 1, 0), .20, .03) for g in (-1, 1)] + [((g * 1.7, -.44, -3.2), (g, 0, 0), (0, 1, 0), .17, .02) for g in (-1, 1)], (6, 4.4, 8))
def pontoon():
    y = Yard(9); y.empty = []; hull(y, 3, 3, .45, -.75, 4, 3.4, 9); deck(y, -1.33, 1.33, -1.33, 1.33, 'z', .34, .35); edge(y, 3, 3)
    for i, (x, z) in enumerate(((-1.24, -1.0), (1.24, -1.0), (-1.24, 1.0), (1.24, .7)), 1): 
        if i in (1, 4): cleat(y, i, x, z)
        else: y.empty.append((f'CLEAT_{i}', (x, .03, z)))
    y.cyl(IRON, .05, 0, .03, (1.26, .02, 1.26), 7); y.beam((1.26, .03, 1.26), (1.26, .8, 1.26), .035, .035, IRON); lantern(y, 1.26, .8, 1.26, 1.0); [fender(y, g * 1.5, .3, g, .5) for g in (-1, 1)]; y.coil((-.75, 0, .7), .22, 2)
    finish(y, 'pontoon', [((.1, 0, .25), (0, 1, 0), (0, 0, -1), .40, .008)] + [((0, -.62, g * 1.5), (0, 0, g), (0, 1, 0), .24, .03) for g in (-1, 1)], [], (3, 2.6, 4))
for k in want: hp.reset(); globals()[k]()
