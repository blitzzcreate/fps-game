"""The Chairman: the Chair with everything that moves in it, the two hands on their ceiling rails, the governors in the pits. Joints and pivots come from
src/chairman/rig.json (frame of the hall `boardroom`: floor at y 0.4, dais at 1.4; the Chair looks towards +Z).
   tools/blender/run.sh tools/blender/chairman/chairman.py [--fast] [--out file.glb]     (--fast: no occlusion bake)
The lamp material tells its parts apart by where they are at rest (src/chairman/materials.js): move a lamp and its rule has to move with it."""
import json, math, os, random, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(here, '..'), os.path.join(here, '../heavy')]
import hp_lib as hp, hv, parts as pt
from hv import *

RIG = json.load(open(os.path.join(hp.ROOT, 'src/chairman/rig.json'))); J = {k: v['at'] for k, v in RIG['joints'].items()}; PAR = {k: v.get('parent') for k, v in RIG['joints'].items()}
LE, WD, WD2, BR, BR2, IV, INK, SD, ST, LP, GL = 'M_ch_leather', 'M_ch_wood', 'M_ch_wood*', 'M_ch_brass', 'M_ch_brass*', 'M_ch_ivory', 'M_ch_ivory*', 'M_ch_iron', 'M_ch_steel', 'M_ch_lamp', 'M_ch_glass'
hp.reset(47)
for n_, c in {LE: (.06, .012, .01), WD: (.09, .03, .012), BR: (.5, .3, .08), IV: (.6, .53, .38), LP: (.02, .06, 1), GL: (.5, .7, .7), SD: (.03, .03, .035), ST: (.45, .44, .42)}.items(): hp.mat(n_).node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1)   # distinct, or the optimiser merges them
rnd = random.Random(47); N = {'chairman': None}; COUNT = {}; F, D = .4, 1.4

class K(Kit):
    """One mesh per joint: no separate detail nodes. Rubber becomes dark steel, to stay within eight materials."""
    def __init__(s, seed=None): super().__init__(seed, {'M_rubber': SD, 'M_steel_clean': ST, 'M_steel': ST, 'M_steel_dark': SD})
    def node(s, name, pivot=(0, 0, 0), parent=None, extras=None):
        for m, b in s.ns.items(): t = s.mb.setdefault(m, hv._MB()); o = len(t.vs); t.vs += b.vs; t.fs += [[o + i for i in f] for f in b.fs]; t.fe += b.fe; t.fg += b.fg
        s.ns = {}; COUNT[name] = s.tris(); return super().node(name, pivot, parent, extras)
def put(name, k): N[name] = k.node(name, J[name], N.get(PAR[name])); return N[name]
def ring(R, n, z=0.0, a0=0.0): return [(R * math.cos(a0 + TAU * i / n), R * math.sin(a0 + TAU * i / n), z) for i in range(n)]
GLYPH = {'D': [[(0, 0), (0, 1), (.42, 1), (.6, .8), (.6, .2), (.42, 0), (0, 0)]], 'I': [[(.3, 0), (.3, 1)]], 'A': [[(0, 0), (.3, 1), (.6, 0)], [(.1, .32), (.5, .32)]], 'C': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18)]], 'H': [[(0, 0), (0, 1)], [(.6, 0), (.6, 1)], [(0, .5), (.6, .5)]],
         'E': [[(.56, 0), (0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]], 'F': [[(0, 0), (0, 1), (.56, 1)], [(0, .52), (.46, .52)]], 'O': [[(.6, .82), (.44, 1), (.16, 1), (0, .82), (0, .18), (.16, 0), (.44, 0), (.6, .18), (.6, .82)]]}
def glyph(k, c, h, mat, t=.03, w=.14):
    """One raised letter centred on the current frame, facing +Z."""
    for line in GLYPH.get(c, []):
        P = [((u - .3) * h, (v - .5) * h) for u, v in line]
        for (ax, ay), (bx, by) in zip(P, P[1:]):
            L = math.hypot(bx - ax, by - ay)
            with k.at(((ax + bx) / 2, (ay + by) / 2, 0), rot=(0, 0, math.degrees(math.atan2(by - ay, bx - ax)))): k.box(mat, (L + w * h * .7, w * h, t), (0, 0, t / 2), ch=.006, hide='k')
def letters(k, text, h, mat, t=.03, sp=.92):
    x = -h * sp * (len(text) - 1) / 2
    for c in text:
        with k.at((x, 0, 0)): glyph(k, c, h, mat, t)
        x += h * sp
def round_letters(k, text, R, h, mat, a0, a1, t=.03):
    """Letters round a circle from angle a0 to a1 (degrees), feet towards the middle."""
    for i, c in enumerate(text):
        a = math.radians(lerp(a0, a1, i / (len(text) - 1)))
        with k.at((R * math.cos(a), R * math.sin(a), 0), rot=(0, 0, math.degrees(a) - 90)): glyph(k, c, h, mat, t)

# ───────────────────────── upholstery
def tuft(k, w, h, deep=.12, px=.46, py=.46, step=.075, rim=.16, nails=True, shape=None, mat=LE):
    """Buttoned leather lying in the local XY plane, facing +Z: diamonds between the buttons, a roll round the edge, brass nails along it. shape(x, y) -> height added to the middle."""
    nx, ny = max(3, round(w / step)), max(3, round(h / step)); mx, my = max(1, round(w / px)), max(1, round(h / py)); px, py = w / mx, h / my; P, Fs = [], []; pins = []
    for j in range(-1, my + 2):
        for i in range(-1, mx + 2):
            for q in (0, .5): pins.append(((i + q - mx / 2) * px, (j + q - my / 2) * py))
    pins = [p for p in pins if abs(p[0]) < w / 2 - rim * .9 and abs(p[1]) < h / 2 - rim * .9]
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = w * (i / nx - .5), h * (j / ny - .5); e = min(w / 2 - abs(x), h / 2 - abs(y)); r = min(1, e / rim); z = deep * math.sqrt(max(0, 1 - (1 - r) ** 2)); u, v = x / px + mx / 2, y / py + my / 2
            f1, f2 = abs((u + v + .5) % 1 - .5), abs((u - v + .5) % 1 - .5); s = min(px, py) * .7; near = min((math.hypot(x - a, y - b) for a, b in pins), default=9); z -= r * r * (.34 * deep * (math.exp(-(f1 * s / .035) ** 2) + math.exp(-(f2 * s / .035) ** 2)) * .8 + .5 * deep * math.exp(-(near / .07) ** 2))
            if shape: z += shape(x, y) * r
            P.append((x, y, max(0, z)))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; Fs += [[a, a + 1, a + nx + 2], [a, a + nx + 2, a + nx + 1]] if (i + j) % 2 else [[a, a + 1, a + nx + 1], [a + 1, a + nx + 2, a + nx + 1]]
    k.add(mat, P, Fs)
    for a, b in pins: k.lathe(BR, [(.034, 0), (.03, .012), (.016, .022), (0, .025)], (a, b, max(.01, deep * .22 + (shape(a, b) if shape else 0))), 'z', 7)
    if nails: m = max(2, round(w / .13)); n = max(2, round(h / .13)); k.rivets(BR, [(w * (i / m - .5), s_ * (h / 2 + .03), .0) for i in range(m + 1) for s_ in (-1, 1)] + [(s_ * (w / 2 + .03), h * (i / n - .5), .0) for i in range(n + 1) for s_ in (-1, 1)], .026, .02)
def spindle(k, mat, x, z, y0, y1, r, rings=(.12, .5, .88), n=18):
    """A turned column with brass collars."""
    h = y1 - y0; k.lathe(mat, [(r * 1.25, y0), (r * 1.25, y0 + h * .04, .6), (r * .8, y0 + h * .08), (r, y0 + h * .2), (r * 1.06, y0 + h * .5), (r * .92, y0 + h * .8), (r * .75, y0 + h * .92), (r * 1.2, y0 + h * .96, .6), (r * 1.2, y1)], (x, 0, z), 'y', n)
    for t in rings: q = r * (1.12 if .1 < t < .9 else 1.0); k.lathe(BR, [(q * .9, y0 + h * t - .07), (q * 1.12, y0 + h * t - .06, 1), (q * 1.2, y0 + h * t), (q * 1.12, y0 + h * t + .06, 1), (q * .9, y0 + h * t + .07)], (x, 0, z), 'y', n)
def cog(k, mat, c, R, teeth, w, axis='x', hub=.2, spokes=5, tooth=.09, n=28, hubmat=BR2):
    """A spoked gear wheel round the given axis."""
    nrm = {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis]
    with k.at(c, normal=nrm, up=(0, 1, 0) if axis != 'y' else (0, 0, -1)):
        k.lathe(mat, [(R * .82, -w / 2), (R, -w / 2, .7), (R, w / 2, .7), (R * .82, w / 2, .7), (R * .8, 0), (R * .82, -w / 2)], (0, 0, 0), 'z', n); k.lathe(hubmat, [(0, -w * .7), (hub * R + .04, -w * .7, .8), (hub * R + .04, w * .7, .8), (.0, w * .8)], (0, 0, 0), 'z', 14)
        for i in range(teeth): a = TAU * i / teeth; k.box(mat, (tooth, TAU * R / teeth * .5, w * .92), ((R + tooth * .4) * math.cos(a), (R + tooth * .4) * math.sin(a), 0), ch=0, rot=(0, 0, math.degrees(a)), hide='l')
        for i in range(spokes): a = TAU * i / spokes; k.box(mat, (R * .72, .07 + .05 * R, w * .5), (R * .48 * math.cos(a), R * .48 * math.sin(a), 0), ch=.01, rot=(0, 0, math.degrees(a)))

# ───────────────────────── the Chair: plinth, legs, clockwork, seat
def chair():
    k = K(1); C = -33.0
    for y, h, w, d, m in ((1.55, .3, 5.2, 5.0, WD), (1.74, .08, 5.28, 5.08, BR), (1.94, .32, 4.96, 4.76, WD2), (2.14, .08, 5.04, 4.84, BR)): k.box(m, (w, h, d), (0, y, C), ch=.03 if m != BR else .02)
    for nrm, L, c in (((0, 0, 1), 4.7, (0, 1.94, C + 2.38)), ((1, 0, 0), 4.5, (2.48, 1.94, C)), ((-1, 0, 0), 4.5, (-2.48, 1.94, C))):
        with k.at(c, normal=nrm): n = 9; [k.box(BR if i % 2 else WD, (L / n * .82, .2, .03), (L * ((i + .5) / n - .5), 0, .012), ch=.01, hide='k') for i in range(n)]
    for x in (-2.12, 2.12):          # claw feet and turned legs
        for z in (C + 2.02, C - 2.02):
            k.hp(hp.sphere(.27, at=(x, 2.42, z), mat=BR, seg=16, rings=10)); s = 1 if z > C else -1
            for a in (-38, 0, 38):
                q = math.radians(a); dx, dz = math.sin(q), math.cos(q) * s; k.tube(BR2, [(x + dx * .05, 2.86, z + dz * .05), (x + dx * .3, 2.7, z + dz * .3), (x + dx * .34, 2.42, z + dz * .34), (x + dx * .2, 2.24, z + dz * .2)], lambda t: .07 - .035 * t, 6, fillet=.1)
            k.lathe(WD, [(.2, 2.66), (.26, 2.74, .5), (.2, 2.86), (.28, 3.05), (.34, 3.3), (.36, 3.46)], (x, 0, z), 'y', 18, caps=True); k.lathe(BR, [(.2, 2.72), (.3, 2.76, 1), (.3, 2.84, 1), (.2, 2.88)], (x, 0, z), 'y', 18)
    # The clockwork under the seat: plates, mainspring barrel, camshaft with its followers, bellows.
    for x in (-1.55, 1.55): k.box(BR2, (.08, 1.1, 3.5), (x, 2.8, C), ch=.02); k.box(SD, (.12, .9, .1), (x, 2.8, C + 1.78), ch=.02)
    k.cyl(BR, .5, 2.4, (0, 2.82, C + .95), 'x', 28, .03); [k.lathe(BR2, [(.5, a - .05), (.56, a - .04, 1), (.56, a + .04, 1), (.5, a + .05)], (0, 2.82, C + .95), 'x', 28) for a in (-1.1, -.55, 0, .55, 1.1)]; k.cyl(ST, .09, 5.0, (0, 3.0, C - .6), 'x', 12, .01); k.cyl(ST, .09, 5.0, (0, 3.0, C + .7), 'x', 12, .01)
    for i in range(7): x = -1.2 + .4 * i; k.lathe(ST, [(.0, x - .05), (.24, x - .05, .6), (.24, x + .05, .6), (0, x + .05)], (0, 3.0 + .06 * math.sin(i * 2.1), C - .6 + .06 * math.cos(i * 2.1)), 'x', 14); pt.rod(k, BR, (x, 3.2, C - .5), (x, 3.45, C - .35), .03, 6)
    for x in (-.8, 0, .8): k.lathe(LE, [(.3, 2.2)] + [(.3 if i % 2 else .22, 2.24 + .11 * i) for i in range(11)] + [(.3, 3.44)], (x, 0, C + 1.75), 'y', 16)
    for x in (-1, 1): [k.box(SD, (.1, .7, .5), (x * 2.5, 2.75, C + z), ch=.02) for z in (-1.4, 1.5)]; k.box(SD, (.1, .16, 3.4), (x * 2.5, 2.48, C), ch=.02)
    # Seat rail with the monogram, and the cushion.
    k.box(WD, (5.0, .46, 4.5), (0, 3.66, C + .05), ch=.05); k.box(BR, (5.08, .07, 4.58), (0, 3.46, C + .05), ch=.02); k.box(BR, (5.06, .05, 4.56), (0, 3.9, C + .05), ch=.02); front = C + 2.3
    with k.at((0, 3.67, front), normal=(0, 0, 1)):
        k.prism(WD2, [(-1.0, .2), (-.8, -.32), (-.3, -.46), (.3, -.46), (.8, -.32), (1.0, .2)], 0, .09, ch=.03); k.lathe(BR, [(.3, 0), (.3, .12, 1), (.26, .14, 1), (.24, .1), (0, .1)], (0, -.08, .04), 'z', 26)
        with k.at((0, -.08, .14)): letters(k, 'HO', .2, BR, .03)
        for s in (-1, 1): k.box(BR, (1.2, .05, .03), (s * 1.7, .06, .01), ch=.01, hide='k'); k.box(BR, (1.2, .05, .03), (s * 1.7, -.08, .01), ch=.01, hide='k')
    k.box(LE, (4.3, .3, 3.5), (0, 4.03, C + .55), ch=.12)
    with k.at((0, 4.16, C + .55), normal=(0, 1, 0), up=(0, 0, -1)): tuft(k, 4.3, 3.5, .26, .62, .58, .085, .3, nails=False, shape=lambda x, y: -.1 * math.exp(-((x / 1.3) ** 2 + (y / 1.0) ** 2)))      # there is a dent where somebody would sit
    k.tube(BR, [(-2.12, 4.0, C + 2.3), (2.12, 4.0, C + 2.3)], .045, 8)
    for s in (-1, 1):          # posts under the arms, cheeks, small lamps of the machinery
        spindle(k, WD, s * 2.2, front - .2, 3.9, 4.62, .15, (.5,), 14); k.box(LE, (.5, .6, 3.0), (s * 2.18, 4.2, C + .2), ch=.08)
        with k.at((s * 2.44, 4.2, C + .1), normal=(s, 0, 0)): tuft(k, 2.9, .56, .07, .4, .4, .09, .1)
        for i in range(3): k.cyl(LP, .055, .06, (s * (1.2 + .22 * i), 2.5, C + 2.2), 'z', 12, .015); k.lathe(BR, [(.055, 0), (.085, 0), (.085, .05, 1), (.06, .06, 1)], (s * (1.2 + .22 * i), 2.5, C + 2.17), 'z', 12)
    k.box(SD, (4.0, .28, .06), (0, 2.5, C + 2.13), ch=.02)
    # Back of the base: control cabinet, conduits up into the back.
    k.box(WD2, (3.6, 2.6, .5), (0, 3.4, C - 2.3), ch=.05)
    with k.at((0, 3.4, C - 2.56), normal=(0, 0, -1)): pt.louvre(k, 2.6, 1.6, 9, mat=SD, fmat=BR, back=SD, proud=True)
    put('chair', k)
    for n, R, t in (('gear_1', .78, 30), ('gear_2', .46, 18), ('gear_3', .78, 30), ('gear_4', .46, 18)): k = K(); cog(k, BR if R > .6 else ST, J[n], R, t, .12, 'x', spokes=6 if R > .6 else 4, tooth=.08); put(n, k)
def arms():
    for n, s in (('arm_l', -1), ('arm_r', 1)):
        k = K(3 + s); x, z0, z1 = s * 2.2, -34.0, -30.6; L = z1 - z0; prof = [(-.36, 4.62), (-.42, 4.9), (-.4, 5.2), (-.26, 5.42), (0, 5.5), (.26, 5.42), (.4, 5.2), (.42, 4.9), (.36, 4.62)]
        k.loft(LE, [[(x + a * q, 5.05 + (b - 5.05) * q, z) for a, b in prof[::-1]] for z, q in ((z0, 1), (z0 + .9, 1.0), (z0 + 1.8, 1.02), (z1 - .5, 1.05), (z1 - .16, 1.05), (z1 - .06, .98))], closed=False); k.box(WD, (.78, .14, L - .1), (x, 4.62, (z0 + z1) / 2), ch=.03); k.box(BR, (.84, .04, L - .06), (x, 4.54, (z0 + z1) / 2), ch=.01)
        with k.at((x, 5.05, z1 - .1), normal=(0, 0, 1)):          # the scroll at the front, with a rosette
            k.prism(WD, [(a * 1.1, (b - 5.05) * 1.1) for a, b in prof], 0, .14, ch=.03, back=True); k.lathe(BR, [(.27, .13), (.27, .2, 1), (.23, .22, 1), (.2, .17), (.09, .17), (.09, .23), (0, .26)], (0, .08, 0), 'z', 22); [k.box(BR, (.1, .035, .03), (.15 * math.cos(a), .08 + .15 * math.sin(a), .185), ch=.008, rot=(0, 0, math.degrees(a))) for a in [TAU * i / 10 for i in range(10)]]
            k.rivets(BR, [(a * .98, (b - 5.05) * .98, .14) for a, b in prof], .024, .018)
        for i in range(11): z = z0 + .5 + i * .25; k.tube(LE, [(x - .4, 5.0, z), (x - .37, 5.27, z), (x, 5.51, z), (x + .37, 5.27, z), (x + .4, 5.0, z)], .02, 5, fillet=.12, caps=False)
        with k.at((x, 5.5, z1 - .85), normal=(0, 1, 0), up=(0, 0, -1)):
            k.box(WD, (.56, .8, .07), (0, 0, .02), ch=.02); k.box(BR, (.5, .74, .02), (0, 0, .06), ch=.008)
            if s > 0:          # a board of keys: everything in the building is worked from here
                for i in range(4):
                    for j in range(5): k.lathe(IV if (i + j) % 3 else INK, [(.042, .06), (.042, .1, .6), (.03, .115), (0, .12)], (-.18 + .12 * i, -.28 + .14 * j, 0), 'z', 10)
            else:              # the blotter, an inkwell, a bell to ring for the secretary
                k.box(INK, (.42, .4, .03), (0, -.12, .07), ch=.01); k.lathe(BR, [(.15, .07), (.15, .1), (.12, .17), (.05, .21), (.02, .22), (.02, .25), (0, .25)], (-.09, .23, 0), 'z', 16); k.cyl(LP, .06, .05, (.15, .23, .1), 'z', 12, .01); k.lathe(BR, [(.06, .07), (.085, .07), (.085, .13, 1), (.06, .14)], (.15, .23, 0), 'z', 12)
        pt.piston(k, (x, 4.55, z0 + .5), (s * 2.2, 4.2, z0 + 1.5), .06, .55, SD, ST, hose=False); put(n, k)

# ───────────────────────── the back: frame, cavity, headrest, crest
def back():
    k = K(9); Z = -33.05
    k.box(WD, (4.1, 6.1, .34), (0, 7.3, -34.42), ch=.06); k.box(WD2, (3.5, 5.4, .1), (0, 7.3, -34.62), ch=.04); [k.box(BR, (3.9, .05, .06), (0, y, -34.6), ch=.015) for y in (4.8, 7.7, 9.9)]
    for s in (-1, 1):
        spindle(k, WD, s * 1.98, -33.75, 4.0, 10.25, .24, (.1, .3, .62, .9), 20); k.box(WD, (.36, 6.0, .9), (s * 1.72, 7.25, -33.85), ch=.05); k.box(BR, (.08, 2.9, .1), (s * 1.6, 6.5, Z + .06), ch=.02)
        k.lathe(BR, [(0, 11.5), (.05, 11.4), (.03, 11.25), (.12, 11.1), (.2, 10.9), (.22, 10.75), (.1, 10.6), (.26, 10.55), (.26, 10.5)][::-1], (s * 1.98, 0, -33.75), 'y', 18)
        for y in (5.6, 6.5, 7.4): k.cyl(BR2, .07, .34, (s * 1.56, y, Z + .08), 'y', 12, .02)          # hinges of the leaves
    with k.at((0, 4.72, -33.45), normal=(0, .12, 1)): tuft(k, 3.2, .92, .2, .5, .44, .08, .16)
    k.box(WD, (3.3, .2, .8), (0, 5.24, -33.4), ch=.04); k.box(BR, (3.2, .08, .2), (0, 5.32, Z + .02), ch=.02); k.box(WD, (3.3, .16, .8), (0, 7.74, -33.45), ch=.04); k.box(BR, (3.2, .06, .2), (0, 7.66, Z + .0), ch=.02)
    # What is behind the leather: a strongroom for one seal. Pipes, fins, a ring of rollers, everything dark but the works.
    k.box(SD, (3.1, 2.4, .06), (0, 6.5, -34.2), ch=0); [k.box(SD, (.06, 2.4, 1.0), (s * 1.53, 6.5, -33.72), ch=0) for s in (-1, 1)]; k.lathe(BR2, [(1.12, 0), (1.3, 0, .6), (1.3, .5, 1), (1.22, .54, 1), (1.12, .5)], (0, 6.55, -34.05), 'z', 44); k.lathe(BR2, [(1.12, .5), (1.1, .2), (0, .16)], (0, 6.55, -34.2), 'z', 32)
    for i in range(8): a = TAU * (i + .5) / 8; k.cyl(ST, .07, .4, (1.21 * math.cos(a), 6.55 + 1.21 * math.sin(a), -33.45), 'z', 10, .01)
    for sx in (-1, 1):
        for sy in (-1, 1): k.tube(BR, [(sx * 1.45, 6.5 + sy * 1.1, -33.9), (sx * 1.38, 6.5 + sy * 1.05, -33.5), (sx * 1.38, 6.5 + sy * .3, -33.5), (sx * 1.46, 6.5 + sy * .2, -33.9)], .05, 7, fillet=.1); k.cyl(LP, .06, .06, (sx * 1.33, 6.5 + sy * 1.05, -33.3), 'z', 10, .01)
    # Headrest: leather, a little worn in the middle, and a yoke for the ring of lamps. Nobody has ever leant on it.
    with k.at((0, 9.05, -33.95), normal=(0, 0, 1)): tuft(k, 3.1, 2.4, .24, .5, .48, .075, .24, shape=lambda x, y: .1 * math.exp(-((x / .9) ** 2 + (y / .8) ** 2)))
    k.box(WD, (3.3, 2.6, .3), (0, 9.05, -34.15), ch=.05)
    for s in (-1, 1): k.box(BR, (.16, .5, 1.0), (s * 1.5, 9.05, -33.45), ch=.04); k.cyl(ST, .13, .22, (s * 1.46, 9.05, -33.0), 'x', 16, .02); k.lathe(BR2, [(.0, .16), (.12, .14), (.17, .06, 1), (.17, -.04)][::-1], (s * 1.52, 9.05, -33.0), 'x', 14) if s > 0 else k.lathe(BR2, [(.17, -.04), (.17, .06, 1), (.12, .14), (0, .16)], (s * 1.62, 9.05, -33.0), 'x', 14)
    # Crest: a broken pediment over the name of the house, a sunburst of pen nibs.
    k.box(WD, (4.3, .22, 1.0), (0, 10.36, -33.95), ch=.04); k.box(BR, (4.36, .06, 1.06), (0, 10.5, -33.95), ch=.02); k.box(WD2, (3.7, .4, .8), (0, 10.72, -33.95), ch=.03); k.box(BR, (3.86, .06, .92), (0, 10.94, -33.95), ch=.02)
    with k.at((0, 10.72, -33.55), normal=(0, 0, 1)):
        k.slab(INK, 3.4, .32, .02, ch=.006)
        for t, x in (('HEAD', -.86), ('OFFICE', .62)):
            with k.at((x, 0, .02)): letters(k, t, .22, BR, .03, 1.12)
    with k.at(mat=frame((0, 10.96, -33.6), (0, 0, 1)) @ Matrix.Diagonal((1.08, 1.45, 1.0, 1))):
        for s in (-1, 1):
            with k.flip('x', on=s < 0): k.prism(WD, [(.55, 0), (1.72, 0), (1.72, .1), (1.35, .22), (1.0, .5), (.8, .62), (.62, .56), (.55, .4)], -.4, .0, ch=.04, back=True); k.lathe(BR, [(.17, 0), (.17, .05, 1), (.1, .08), (0, .1)], (.76, .42, 0), 'z', 18); k.tube(BR, [(1.68, .14, .02), (1.35, .27, .02), (1.02, .54, .02), (.82, .67, .02)], .03, 6, fillet=.2)
        for i in range(9):          # pen nibs
            a = math.radians(lerp(20, 160, i / 8)); L = .68 + .2 * (i % 2 == 0); c, q = math.cos(a), math.sin(a); k.prism(BR, [(.3 * c - .05 * q, .1 + .3 * q + .05 * c), (.3 * c + .05 * q, .1 + .3 * q - .05 * c), (L * .75 * c + .08 * q, .1 + L * .75 * q - .08 * c), (L * c, .1 + L * q), (L * .75 * c - .08 * q, .1 + L * .75 * q + .08 * c)], -.3, -.2, ch=.015, back=True)
        k.box(BR2, (.12, 1.0, .12), (0, .5, -.35), ch=.02)
    put('back', k)
    k = K(); y = J['bell'][1]; z = J['bell'][2]          # the division bell hangs from a bracket over the crest
    k.lathe(BR, [(.0, y - .02), (.12, y - .04), (.17, y - .14), (.2, y - .32), (.27, y - .44), (.34, y - .5, 1), (.3, y - .5, 1), (.2, y - .4), (0, y - .2)], (0, 0, z), 'y', 26); k.cyl(SD, .03, .4, (0, y - .34, z), 'y', 8, 0); k.hp(hp.sphere(.07, at=(0, y - .54, z), mat=SD, seg=10, rings=6)); put('bell', k)
def leaf(name, s):
    """A door of buttoned leather, hinged at its outer edge."""
    x, y, z = J[name]; k = K(); w = 1.5; cx = x - s * w / 2; k.box(BR2, (w, 2.3, .1), (cx, y, z + .02), ch=.02); k.box(SD, (w - .1, 2.2, .05), (cx, y, z - .05), ch=.01)
    with k.at((cx, y, z + .07), normal=(0, 0, 1)): tuft(k, w - .16, 2.14, .15, .44, .43, .07, .16)
    k.box(BR, (.05, 2.3, .16), (x - s * (w - .03), y, z + .06), ch=.012); k.box(BR, (.07, .5, .1), (x - s * (w - .1), y, z + .2), ch=.02); [k.rivets(BR, [(cx + a, y + b, z + .072) for a in (-w / 2 + .04, w / 2 - .04) for b in [-1.05 + .15 * i for i in range(15)]], .02, .016)]
    [k.box(SD, (w - .3, .08, .06), (cx, y + b, z - .09), ch=.015) for b in (-.8, 0, .8)]; put(name, k)
def slat(i):
    n = f'slat_{i}'; x, y, z = J[n]; k = K(i); k.box(BR, (3.24, .48, .07), (0, y, z), ch=.02, warp=lambda p: V((p.x, p.y, p.z + .05 * (1 - ((p.y - y) / .24) ** 2)))); [k.box(BR2, (3.0, .05, .05), (0, y + b, z + .07), ch=.012) for b in (-.13, .13)]; k.box(SD, (3.3, .06, .1), (0, y - .25, z), ch=.012); k.bolts(SD, [(a, y, z + .06) for a in (-1.5, -.75, 0, .75, 1.5)], .03, .02, washer=False)
    if i == 3:
        with k.at((0, y, z + .06), normal=(0, 0, 1)): k.lathe(BR2, [(.2, 0), (.2, .05, 1), (.15, .07, 1), (0, .07)], (0, 0, 0), 'z', 20); k.box(SD, (.05, .16, .02), (0, 0, .075), ch=.004)          # a keyhole, for appearances
    put(n, k)
def seal():
    x, y, z = J['seal']; k = K()
    with k.at((0, y, z), normal=(0, 0, 1)):
        k.lathe(BR, [(0, -.25), (.9, -.25), (1.06, -.2, 1), (1.06, .1, 1), (.99, .14, 1), (.97, .1), (.74, .1), (.72, .14, 1), (.64, .14, 1), (.62, .1), (0, .1)], (0, 0, 0), 'z', 56); k.lathe(LP, [(.985, .115), (.97, .125), (.955, .115)][::-1], (0, 0, 0), 'z', 48); k.lathe(LP, [(.62, .11), (.5, .17), (.3, .22), (0, .24)], (0, 0, 0), 'z', 36)
        for i in range(40): a = TAU * i / 40; k.box(BR2, (.07, .08, .24), (1.08 * math.cos(a), 1.08 * math.sin(a), -.04), ch=0, rot=(0, 0, math.degrees(a)), hide='l')
        with k.at((0, 0, .1)): round_letters(k, 'HEAD', .85, .15, LP, 150, 100, .05); round_letters(k, 'OFFICE', .85, .15, LP, 72, 0, .05); [k.box(LP, (.05, .12, .04), (.85 * math.cos(a), .85 * math.sin(a), .02), ch=.01, rot=(0, 0, math.degrees(a) + 90)) for a in [math.radians(q) for q in range(190, 350, 14)]]
        for i in range(6):          # a wheel over the light: the seal is a die, and it turns
            a = TAU * i / 6; k.box(BR, (.5, .07, .12), (.36 * math.cos(a), .36 * math.sin(a), .22), ch=.02, rot=(0, 0, math.degrees(a)))
        k.lathe(BR, [(.18, .1), (.18, .33, 1), (.12, .36, 1), (0, .38)], (0, 0, 0), 'z', 20)
    put('seal', k)
HOOD = [math.radians(-20 + 220 * j / 9) for j in range(10)]
def head():
    """The face: an open hoop with twelve lamps, and nothing in the middle but the headrest behind it."""
    x, y, Z = J['head']; k = K()
    with k.at((0, y, Z), normal=(0, 0, 1)):
        k.lathe(BR, [(.8, -.1), (.8, .08, 1), (.84, .14, 1), (1.2, .14, 1), (1.27, .08, 1), (1.27, -.1, 1), (1.2, -.17, 1), (.86, -.17, 1), (.8, -.1)], (0, 0, 0), 'z', 60); [k.lathe(BR2, [(R - .025, .13), (R, .175), (R + .025, .13)][::-1], (0, 0, 0), 'z', 60) for R in (.845, 1.215)]
        for i in range(12):
            a = TAU * i / 12; c, s = math.cos(a), math.sin(a)
            with k.at((1.03 * c, 1.03 * s, .14)):
                k.lathe(SD, [(.18, 0), (.18, .09), (.155, .13, 1), (.135, .1), (.13, .02)], (0, 0, 0), 'z', 16); k.lathe(LP, [(.135, .03), (.1, .09), (.05, .115), (0, .12)], (0, 0, 0), 'z', 14)
                k.loft(BR, [[(.17 * math.cos(t), .17 * math.sin(t), .08) for t in HOOD], [(.16 * math.cos(t), .16 * math.sin(t), .27) for t in HOOD]], closed=False); k.loft(SD, [[(.15 * math.cos(t), .15 * math.sin(t), .27) for t in HOOD], [(.16 * math.cos(t), .16 * math.sin(t), .08) for t in HOOD]], closed=False)
            b = a + TAU / 24; k.box(IV, (.13, .045, .02), (1.03 * math.cos(b), 1.03 * math.sin(b), .145), ch=.005, rot=(0, 0, math.degrees(b)))
        for s in (-1, 1): k.cyl(BR2, .1, .24, (s * 1.36, 0, 0), 'x', 14, .02); k.tube(SD, [(s * .9, -.5, -.16), (s * .8, -.7, -.5), (s * .6, -.9, -.85)], .035, 6, fillet=.12)
    put('head', k)
def wing(name, s):
    """The ears of a wing chair. They fold forward like blinkers when he has something in his sights."""
    x, y, z = J[name]; k = K(); out = [(0, -1.25), (.5, -1.2), (.95, -.8), (1.1, -.2), (1.05, .5), (.8, 1.0), (.35, 1.28), (0, 1.3)]
    with k.at((x, y, z), normal=(-s, 0, 0)):          # local x = -z for the left one, +z for the right one
        with k.flip('x', on=s < 0):
            k.prism(WD, out, -.12, .02, ch=.03, back=True, back_ch=True); k.tube(BR, [(a * .98, b * .98, 0) for a, b in out], .045, 8, fillet=.2)
            with k.at((.5, .02, .02)): tuft(k, .84, 1.86, .12, .4, .42, .075, .16)
            k.rivets(BR, [(lerp(a[0], b[0], t) * .92, lerp(a[1], b[1], t) * .92, .02) for a, b in zip(out, out[1:]) for t in (0, .33, .66)], .022, .018)
        with k.at((0, 0, -.12), normal=(0, 0, -1)): k.box(BR2, (.12, 2.0, .05), (0, 0, .02), ch=.01)
    k.cyl(BR2, .07, 2.4, (x, y, z), 'y', 12, .02); put(name, k)

# ───────────────────────── the hands
RY = 13.2
def rails():
    k = K(5)
    for s in (-1, 1):
        x = s * 8.2; k.box(SD, (.1, .42, 52.6), (x, RY, 1), ch=0, hide='kf'); [k.box(BR2 if y > RY else SD, (.44, .07, 52.6), (x, y, 1), ch=.012) for y in (RY - .23, RY + .23)]; k.box(ST, (.08, .07, 52.0), (x + s * .13, RY - .3, 1), ch=.01)
        [k.box(SD, (.4, .36, .05), (x, RY, -24 + 2.5 * i), ch=0) for i in range(21)]
        for i in range(9): z = -23 + 6 * i; k.box(BR, (.62, .1, .5), (x, 14.32, z), ch=.03); [k.cyl(SD, .04, .9, (x + a * .2, 13.88, z), 'y', 8, 0) for a in (-1, 1)]
        for z, e in ((-25.2, 1), (27.2, -1)): k.box(BR, (.6, .6, .16), (x, RY - .1, z), ch=.04); k.cyl(LE, .16, .26, (x, RY - .4, z + e * .2), 'z', 14, .04)
    for i, x in enumerate((-1.9, -1.35, -.8, .8, 1.35, 1.9)):          # message tubes up the wall behind the Chair
        top = 14.2; r = .15 if i in (1, 4) else .12; k.tube(BR if i % 2 else BR2, [(x * .8, 2.6, -35.0), (x * .95, 3.0, -35.35), (x, 4.4, -35.4), (x, top, -35.4)], r, 12, fillet=.4); [k.lathe(SD, [(r, y - .07), (r + .05, y - .05, 1), (r + .05, y + .05, 1), (r, y + .07)], (x, 0, -35.4), 'y', 12) for y in (4.7, 7.2, 9.7, 12.2)]; k.lathe(BR, [(r, 13.7), (r + .04, 13.9), (r + .16, 14.2, 1), (r + .16, 14.3)], (x, 0, -35.4), 'y', 14)
    for y in (6.0, 8.6, 11.2): k.box(WD, (4.6, .16, .12), (0, y, -35.62), ch=.03)
    put('rails', k)
def arm(s):
    x = -8.2 if s == 'l' else 8.2; q = -1 if s == 'l' else 1
    k = K(6); [k.box(SD, (.1, .5, 1.7), (x + a * .3, 13.02, 0), ch=.03) for a in (-1, 1)]; k.box(BR, (.86, .2, 1.8), (x, 12.7, 0), ch=.04); k.box(SD, (.42, .34, .5), (x - q * .6, 12.84, .3), ch=.05); k.cyl(BR, .16, .46, (x - q * .6, 12.84, -.18), 'z', 14, .03)
    for z in (-.6, .6): [k.cyl(ST, .13, .1, (x + a * .2, 13.13, z), 'x', 16, .015) for a in (-1, 1)]
    put(f'car_{s}', k); k = K(); k.lathe(BR, [(.2, 12.3), (.52, 12.34, 1), (.52, 12.58, 1), (.3, 12.62)], (x, 0, 0), 'y', 28); [k.box(BR2, (.1, .5, .5), (x + a * .3, 12.2, 0), ch=.04) for a in (-1, 1)]; k.cyl(ST, .13, .78, (x, 12.2, 0), 'x', 16, .02); put(f'turn_{s}', k)
    # Upper arm: a box girder with brass flanges, and the rams that work the elbow.
    k = K(7); k.box(SD, (.36, 5.5, .44), (x, 9.0, 0), ch=.05, warp=lambda p: V((x + (p.x - x) * lerp(.85, 1.15, (p.y - 6.2) / 5.5), p.y, p.z * lerp(.8, 1.25, (p.y - 6.2) / 5.5)))); k.cyl(BR, .28, .5, (x, 12.2, 0), 'x', 20, .03)
    for a in (-1, 1): k.box(BR, (.05, 5.4, .16), (x + a * .21, 9.0, 0), ch=.015); k.bolts(ST, [], .02)
    for a in (-1, 1):
        with k.at((x + a * .236, 9.0, 0), normal=(a, 0, 0)): k.bolts(ST, [(0, -2.5 + .5 * i, 0) for i in range(11)], .03, .022, washer=False)
        k.box(BR2, (.1, .9, .34), (x + a * .26, 6.0, 0), ch=.04)
    pt.piston(k, (x, 11.4, .42), (x, 7.2, .4), .11, .55, BR, ST); pt.piston(k, (x, 11.2, -.42), (x, 6.9, -.38), .09, .6, SD, ST); [k.box(SD, (.2, .2, .34), (x, y, z), ch=.03) for y, z in ((11.4, .3), (7.2, .28), (11.2, -.3), (6.9, -.26))]; pt.cables(k, [(x + .1, 12.0, .3), (x + .28, 11.0, .34), (x + .26, 8.6, .3), (x + .3, 6.4, .25)], 3, .022, .05, SD); put(f'upper_{s}', k)
    # Elbow housing with its coil, and the sleeve the forearm slides out of.
    k = K(8); k.cyl(SD, .4, .34, (x, 5.7, 0), 'x', 24, .04); k.lathe(LP, [(.36, -.36), (.42, -.3), (.42, -.2), (.36, -.18)], (x, 5.7, 0), 'x', 24); k.lathe(LP, [(.36, .18), (.42, .2), (.42, .3), (.36, .36)], (x, 5.7, 0), 'x', 24); k.cyl(BR, .2, .84, (x, 5.7, 0), 'x', 18, .03); k.lathe(SD, [(.36, 5.3), (.36, 5.1, .6), (.3, 5.0), (.3, 1.1), (.36, 1.05, .8), (.36, .82, .8), (.29, .8)][::-1], (x, 0, 0), 'y', 24)
    for y in (1.6, 2.8, 4.0): k.lathe(BR, [(.3, y - .08), (.35, y - .06, 1), (.35, y + .06, 1), (.3, y + .08)], (x, 0, 0), 'y', 24)
    pt.piston(k, (x, 4.9, .44), (x, 1.2, .42), .07, .7, BR, ST, hose=False); put(f'fore_{s}', k)
    for n, r in ((2, .27), (3, .235), (4, .2)):
        k = K(); k.cyl(ST if n % 2 else BR2, r, 4.2, (x, 2.9, 0), 'y', 22, .02); k.lathe(BR, [(r, .84), (r + .04, .86, 1), (r + .04, 1.02, 1), (r, 1.04)], (x, 0, 0), 'y', 22)
        if n == 4:             # wrist housing: a coil, a starched cuff and a cufflink
            k.lathe(LP, [(.2, .36), (.3, .4), (.34, .5), (.34, .74), (.3, .84), (.2, .88)], (x, 0, 0), 'y', 24); k.lathe(IV, [(.33, .3), (.37, .28, .8), (.4, -.04, .8), (.36, -.05)][::-1], (x, 0, 0), 'y', 28); k.lathe(IV, [(.2, .3), (.36, .3)][::-1], (x, 0, 0), 'y', 24); k.lathe(BR, [(.09, 0), (.09, .06, 1), (.05, .09), (0, .1)], (x, .12, .37), 'z', 14); k.lathe(BR, [(.2, .34), (.38, .34, 1), (.38, .4, 1), (.2, .41)], (x, 0, 0), 'y', 24)
        put(f'f{n}_{s}', k)
    for part, R, h in (('ecov', .5, .62), ('wcov', .42, .46)):          # shells over the housings
        for c, d in (('a', -1), ('b', 1)):
            n = f'{part}_{s}_{c}'; px, py, pz = J[n]; k = K(); A = [math.radians(lerp(-80, 80, i / 8)) for i in range(9)]
            if part == 'ecov': k.box(BR, (.08, .92, .92), (x + d * .45, 5.7, 0), ch=.03); k.lathe(BR2, [(.3, 0), (.3, .04, 1), (.2, .08), (0, .09)] if d > 0 else [(0, -.09), (.2, -.08), (.3, -.04, 1), (.3, 0)], (x + d * .48, 5.7, 0), 'x', 20); [k.box(BR, (.3, .1, .86), (x + d * .3, 5.7 + e * .43, 0), ch=.03) for e in (-1, 1)]; [k.box(BR2, (.3, .8, .06), (x + d * .3, 5.7, e * .43), ch=.02) for e in (-1, 1)]
            else: ps = [(x + d * R * math.cos(t), R * math.sin(t)) for t in A]; k.loft(BR, [[(a, .38, z) for a, z in (ps if d < 0 else ps[::-1])], [(a, .86, z) for a, z in (ps if d < 0 else ps[::-1])]], closed=False); k.loft(SD, [[(x + (a - x) * .94, .86, z * .94) for a, z in (ps if d < 0 else ps[::-1])], [(x + (a - x) * .94, .38, z * .94) for a, z in (ps if d < 0 else ps[::-1])]], closed=False); [k.tube(BR2, [(a, y, z) for a, z in ps], .025, 5) for y in (.38, .86)]
            put(n, k)
def finger(k, pts, r=.095, mat=BR):
    """A finger of brass phalanges with steel knuckles."""
    for i, (a, b) in enumerate(zip(pts, pts[1:])): k.tube(mat, [a, b], lambda t, i=i: r * (1 - .1 * i) * (1 - .12 * t), 9); k.hp(hp.sphere(r * 1.12 * (1 - .1 * i), at=a, mat=ST, seg=10, rings=7))
    k.hp(hp.sphere(r * .82, at=pts[-1], mat=mat, seg=10, rings=7))
def hand_pen():
    x = -8.2; k = K(11); tip, cap = V((x, -1.9, .55)), V((x, .6, -.92))          # tip as in HANDS (rig.js): the pen is as long as a man and a half
    k.box(BR, (.62, .56, .34), (x, -.32, -.02), ch=.08, warp=lambda p: V((x + (p.x - x) * lerp(1.0, .8, (p.y + .6) / .56), p.y, p.z))); k.cyl(ST, .2, .26, (x, .02, 0), 'y', 18, .02)
    with k.at((x, -.3, -.19), normal=(0, 0, -1)): k.box(BR2, (.44, .36, .05), (0, 0, .02), ch=.02); [k.tube(ST, [(a, .1, .04), (a, -.3, .06)], .018, 5) for a in (-.18, -.06, .06, .18)]
    for i, a in enumerate((-.23, -.08, .07, .22)): finger(k, [(x + a, -.56, .05), (x + a * 1.1, -.82, .3 - .03 * i), (x + a * .9, -1.14 - .03 * i, .3), (x + a * .5, -1.24, .04)], .08)
    finger(k, [(x - .3, -.4, .05), (x - .42, -.72, -.1), (x - .2, -1.04, -.14)], .095)
    with k.at(mat=along(cap, tip)):          # z runs from the cap to the nib
        L = (tip - cap).length; B = L - .78; k.lathe(INK, [(0, 0), (.12, .02), (.16, .12, .5), (.175, B * .5), (.165, B * .85), (.12, B - .02)], (0, 0, 0), 'z', 20); [k.lathe(m, [(r, a - w), (r + .03, a - w + .01, 1), (r + .03, a + w - .01, 1), (r, a + w)], (0, 0, 0), 'z', 20) for m, r, a, w in ((BR, .155, .16, .05), (BR, .17, .92, .07), (IV, .17, 1.06, .04), (BR, .17, 1.2, .07), (BR, .12, B - .02, .07))]; k.box(BR, (.05, .04, .8), (0, .2, .55), ch=.012); k.hp(hp.sphere(.05, at=(0, .2, .95), mat=BR, seg=10, rings=6))          # clip
        nib = [(0, -.02), (.15, 0), (.2, .2), (.12, .5), (0, .78)]
        for sg, o in ((1, .02), (-1, -.02)):
            pts = [(q, o + .1 - q * .75, B + z) for q, z in nib] + [(-q, o + .1 - q * .75, B + z) for q, z in nib[1:-1]]; fs = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 6, 5], [0, 7, 6], [0, 4, 7]]; k.add(BR, pts, fs if sg > 0 else [f[::-1] for f in fs])
        k.box(LP, (.03, .03, .5), (0, .125, B + .42), ch=.004); k.cyl(LP, .045, .04, (0, .125, B + .16), 'y', 12, .006); k.box(BR2, (.11, .06, .55), (0, 0, B + .22), ch=.02)
    put('hand_l', k)
def hand_press():
    x = 8.2; k = K(12); k.box(BR, (.64, .4, .4), (x, -.2, 0), ch=.08); k.cyl(ST, .2, .2, (x, .04, 0), 'y', 18, .02); k.cyl(WD2, .12, 1.3, (x, -.52, 0), 'x', 16, .05); [k.lathe(BR, [(0, -.12), (.14, -.1), (.18, 0), (.14, .1), (0, .12)], (x + s * .66, -.52, 0), 'x', 16) for s in (-1, 1)]          # a turned handle in a fist
    for i, a in enumerate((-.24, -.08, .08, .24)): finger(k, [(x + a, -.3, .22), (x + a, -.55, .27), (x + a, -.7, .1), (x + a, -.62, -.1)], .08)
    finger(k, [(x - .3, -.3, -.12), (x - .32, -.55, -.24), (x - .08, -.68, -.22)], .09)
    k.lathe(ST, [(.13, -1.2), (.13, -.6)], (x, 0, 0), 'y', 18); [k.lathe(ST, [(.13, y - .02), (.16, y, 1), (.13, y + .02)], (x, 0, 0), 'y', 16) for y in [-1.18 + .07 * i for i in range(8)]]          # the screw
    k.lathe(BR, [(0, -1.02), (.24, -1.02), (.3, -1.08, 1), (.34, -1.2), (.7, -1.3), (.92, -1.36, 1), (.98, -1.46, 1), (.98, -1.56, 1), (.9, -1.6, 1)][::-1], (x, 0, 0), 'y', 44); k.lathe(WD, [(.88, -1.78), (.94, -1.76), (.94, -1.58), (.86, -1.56)], (x, 0, 0), 'y', 44); k.lathe(BR2, [(0, -1.9), (.78, -1.9, .4), (.84, -1.86, 1), (.86, -1.78, 1), (.86, -1.74)], (x, 0, 0), 'y', 44)
    k.lathe(LP, [(.945, -1.71), (.96, -1.69), (.96, -1.65), (.945, -1.63)], (x, 0, 0), 'y', 44); [pt.gusset(k, BR2, (x + .28 * math.cos(a), -1.3, .28 * math.sin(a)), (x + .82 * math.cos(a), -1.33, .82 * math.sin(a)), (x + .26 * math.cos(a), -1.05, .26 * math.sin(a)), .06) for a in [TAU * i / 6 for i in range(6)]]
    with k.at((x, -1.9, 0), normal=(0, -1, 0), up=(0, 0, -1)): k.lathe(LP, [(.72, .0), (.7, .015), (.66, .0)][::-1], (0, 0, 0), 'z', 40); k.lathe(BR, [(.5, 0), (.48, .02), (0, .02)], (0, 0, 0), 'z', 30); letters(k, 'HO', .4, LP, .04)
    put('hand_r', k)

# ───────────────────────── the governors
def governor(h):
    x, y0, z = J[f'gov_{h}']; k = K(20)
    k.lathe(WD, [(.0, .16), (.62, .16, .5), (.68, .13), (.72, .04), (.72, 0)][::-1], (x, y0, z), 'y', 36); k.lathe(BR, [(.6, .16), (.64, .16), (.64, .24, 1), (.58, .25, 1), (.0, .22)], (x, y0, z), 'y', 36); k.lathe(SD, [(.3, .22), (.3, .3, .6), (.14, .34), (.1, .5)], (x, y0, z), 'y', 20)
    with k.at((x, y0 + .22, z), normal=(0, 1, 0), up=(0, 0, -1)): k.bolts(ST, ring(.5, 10, .02), .028, .025, washer=False)
    for i in range(3):          # posts and a crown bearing
        a = TAU * i / 3 + .5; k.cyl(BR, .028, 1.16, (x + .4 * math.cos(a), y0 + .8, z + .4 * math.sin(a)), 'y', 8, 0); pt.bar(k, BR, (x + .4 * math.cos(a), y0 + 1.38, z + .4 * math.sin(a)), (x, y0 + 1.42, z), .05, .035, .008)
    k.lathe(BR, [(0, 1.34), (.1, 1.36), (.12, 1.42, 1), (.08, 1.48), (0, 1.5)], (x, y0, z), 'y', 16); k.lathe(LP, [(.17, .36), (.2, .4), (.2, .5), (.17, .54)], (x, y0, z), 'y', 20); k.lathe(ST, [(.1, .34), (.22, .35, 1), (.22, .38)], (x, y0, z), 'y', 20); k.cyl(LP, .045, .05, (x + .5, y0 + .27, z + .0), 'y', 10, .01)
    put(f'gov_{h}', k); k = K(); k.cyl(ST, .04, .95, (x, y0 + .88, z), 'y', 12, .005); k.lathe(BR, [(.04, .62), (.13, .64, 1), (.13, .76, 1), (.09, .8), (.04, .82)], (x, y0, z), 'y', 18); cog(k, BR2, (x, y0 + .58, z), .2, 14, .05, 'y', spokes=4, tooth=.04, n=18); k.lathe(BR, [(.04, 1.16), (.1, 1.18, 1), (.1, 1.27, 1), (.04, 1.29)], (x, y0, z), 'y', 16); [k.tube(LP, [(x + .1 * math.cos(a), y0 + .7, z + .1 * math.sin(a)), (x + .1 * math.cos(a), y0 + .78, z + .1 * math.sin(a))], .02, 5) for a in [TAU * i / 6 for i in range(6)]]; put(f'gspin_{h}', k)
    for c, s in (('a', -1), ('b', 1)):
        n = f'gball_{h}_{c}'; px, py, pz = J[n]; k = K(); k.cyl(ST, .018, .44, (px, py - .22, pz), 'y', 7, 0); k.hp(hp.sphere(.13, at=(px, py - .5, pz), mat=BR, seg=20, rings=12)); k.lathe(ST, [(.03, -.4), (.05, -.38), (.03, -.36)], (px, py, pz), 'y', 10); put(n, k)
    k = K(); y = J[f'glass_{h}'][1]; dome = [(.56, 0), (.56, .72), (.53, .92), (.44, 1.08), (.28, 1.2), (.1, 1.25)]; k.lathe(GL, [(r, b) for r, b in dome], (x, y, z), 'y', 32); k.lathe(BR, [(.55, -.02), (.6, 0, 1), (.6, .07, 1), (.55, .09)], (x, y, z), 'y', 32); k.lathe(BR, [(.12, 1.22), (.13, 1.27, 1), (.06, 1.31), (.05, 1.37), (.08, 1.42), (0, 1.47)], (x, y, z), 'y', 16)
    for i in range(6): a = TAU * i / 6; k.tube(BR, [(x + (r + .008) * math.cos(a), y + b, z + (r + .008) * math.sin(a)) for r, b in dome], .016, 5, caps=False)
    put(f'glass_{h}', k)

args = sys.argv[1:]; fast = '--fast' in args; out = args[args.index('--out') + 1] if '--out' in args else 'chairman/chairman.glb'
chair(); arms(); back(); leaf('leaf_l', -1); leaf('leaf_r', 1); [slat(i) for i in range(1, 6)]; seal(); head(); wing('wing_l', -1); wing('wing_r', 1); rails(); arm('l'); arm('r'); hand_pen(); hand_press(); [governor(h) for h in 'ghj']
total = sum(COUNT.values()); print('[chairman]', total, 'triangles:', ', '.join(f'{a} {b}' for a, b in sorted(COUNT.items(), key=lambda q: -q[1])[:24])); print('[chairman] joints without art:', [j for j in J if j not in N])
if fast: hp.finish(ao=False); hp.export(out)
else: hv.finish(out, ao=20, distance=2.0)
