"""What the Trustee holds: the company's assets that stand in the blocks of ice, as bare coloured triangles for bake.py. Nothing here is exported as a model.
Every thing stands round the middle of its block (x along the long side, z through it), a hand clear of every face. Pieces come from the kits of the earlier parts by import (barge/bkit, office/okit, convoy/tkit) and, for the robots, from their shipped models (decode.mjs)."""
import os, sys, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, d)) for d in ('..', '../convoy', '../office', '../barge')]
import numpy as np, hp_lib as hp
from bkit import *
import okit, tkit
SMALL, BIG = (1.6, 1.4, 1.0), (2.8, 2.8, 2.0)
LEATHER, STUD, OXIDE, RIM, TIN, INK, PAPER, FISH, BELLY, LENS, SAFE = 'x_leather', 'M_y_brass', 'M_y_oxide', 'M_y_steel', 'x_tin', 'x_ink', 'x_paper', 'x_fish', 'x_belly', 'x_lens', 'x_safe'
OWN = {LEATHER: 0x6e1f16, TIN: 0xa9b0b0, INK: 0x15161a, PAPER: 0xe6dfcb, FISH: 0x5f7f8c, BELLY: 0xe4e6e0, LENS: 0xc01a0c, SAFE: 0x2c5a46, 'x_dial': 0xe8dfc4, 'x_salt': 0xe9e4da, 'x_oak': 0x9a7444, 'x_oak2': 0xb68c56, 'x_red': 0xa02c1a, 'x_brass': 0xc79a48, 'x_blue': 0x3f6488, 'x_sack': 0xa58c62}
OAK, OAK2, RED2, BR, SALT2 = 'x_oak', 'x_oak2', 'x_red', 'x_brass', 'x_salt'

class Thing:
    """Collects triangles: a Yard for what is made here, Blender objects of the kits, arrays of the robots, lettering as textured quads."""
    def __init__(s, name, dims): s.name, s.dims, s.y, s.soup, s.signs = name, dims, Yard(len(name)), [], []
    def objs(s, objs, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
        objs = hp.move(hp.flat(objs), at, rot, scale)
        for o in objs:
            me = o.data; me.calc_loop_triangles(); M = np.array(hp.CI); co = np.array([v.co for v in me.vertices]); co = (np.c_[co, np.ones(len(co))] @ M.T)[:, :3]; no = np.array([c.vector for c in me.corner_normals]) @ M[:3, :3].T
            for t in me.loop_triangles: s.soup.append((co[list(t.vertices)], no[list(t.loops)], (me.materials[t.material_index].name if me.materials else 'M_b_iron', bool(o.get('paint2')))))
    def robot(s, parts, colours, at, turn=0, scale=(1, 1, 1), tilt=0):
        m = Matrix.Rotation(math.radians(tilt), 3, 'Z') @ Matrix.Diagonal(scale) @ Matrix.Rotation(math.radians(turn), 3, 'Y'); A = np.array(m); mid = np.array(at)
        for q in parts:
            p = np.array(q['p']).reshape(-1, 3) @ A.T + mid; n = np.array(q['n']).reshape(-1, 3) @ np.linalg.inv(A); i = np.array(q['i']).reshape(-1, 3); a = q['a']
            for t in i: s.soup.append((p[t], n[t], colours[a[t[0]]]))
    def sign(s, text, at, normal, up, height, ink=0x1a1a1c, font='st'): s.signs.append((text, V(at), V(normal).normalized(), V(up).normalized(), height, ink, font))
    def done(s, paints):
        """(P [n 3 3], N, colour [n 3] linear)"""
        P, N, C = [], [], []; col = lambda h: np.array([((h >> k) & 255) / 255 for k in (16, 8, 0)]) ** 2.2
        def paint(m, two=False): return col(OWN[m]) if m in OWN else col(paints.get(m, [0x808080] * 2)[1 if two else 0])
        for mat, (vs, fs, es, ts) in s.y.b.items():
            c = paint(mat.rstrip('*'), mat.endswith('*')); v = np.array([tuple(q) for q in vs]); acc = np.zeros_like(v); T = []
            for f in fs:
                a, b, d = v[f[0]], v[f[1]], v[f[2]]; n = np.cross(b - a, d - a); T.append(n / (np.linalg.norm(n) + 1e-12))
            for f, n, e in zip(fs, T, es):
                k = 1.25 if e > .5 else 1.0
                for i in range(1, len(f) - 1): P.append(v[[f[0], f[i], f[i + 1]]]); N.append([n] * 3); C.append(np.minimum(c * k, 1))
        for p, n, m in s.soup: P.append(p); N.append(n); C.append(paint(*m) if isinstance(m, tuple) else col(m))
        return np.array(P, np.float32), np.array(N, np.float32), np.array(C, np.float32)

def spoked(y, R, w, n, felloe, hub, mat=OAK, tyre=IRON):
    """A wheel round z."""
    y.turn(tyre, [(R - .02, -w / 2), (R, -w / 2), (R, w / 2), (R - .02, w / 2)], (0, 0, 0), 36, 'z'); y.turn(mat, [(R - felloe, -w * .42), (R - .02, -w * .42), (R - .02, w * .42), (R - felloe, w * .42), (R - felloe, -w * .42)], (0, 0, 0), 36, 'z')
    y.turn(mat, [(hub * .7, -w * 1.1), (hub, -w * .5), (hub, w * .5), (hub * .7, w * 1.1)], (0, 0, 0), 16, 'z', 'ab'); [y.turn(tyre, [(hub + .012, g * w * .5 - .02), (hub + .012, g * w * .5 + .02)], (0, 0, 0), 16, 'z') for g in (-1, 1)]; y.cyl(tyre, hub * .45, -w * 1.35, w * 1.35, (0, 0, 0), 10, axis='z')
    for i in range(n): a = TAU * (i + .5) / n; d = V((math.cos(a), math.sin(a), 0)); y.beam(tuple(d * hub * .9), tuple(d * (R - felloe + .02)), .062, .05, OAK2, .008, (0, 0, 1))

def wheel(t, R):
    y = t.y
    with y.at((.02, .02, .03), (-7, 10, 4)): spoked(y, .60, .11, 12, .105, .115)
def bucket(t, R):
    y = t.y
    with y.at((-.16, -.52, .02), (0, 25, 7)):
        y.turn(TIN, [(.21, 0), (.215, .02), (.30, .56), (.32, .56), (.32, .60), (.29, .60), (.285, .50)], n=22, caps='a'); [y.turn(IRON, [(r, h), (r + .012, h + .02), (r, h + .05)], n=22) for r, h in ((.235, .12), (.284, .42))]
        y.sheet(SALT2, lambda u, v: (.285 * u ** .8 * math.cos(v * TAU), .50 + .17 * (1 - u ** 1.5) + .01 * math.sin(v * 19), .285 * u ** .8 * math.sin(v * TAU)), 6, 20); y.tube(IRON, [(-.31, .55, 0), (-.30, .74, .03), (-.17, .92, .05), (0, .97, .05), (.17, .92, .05), (.30, .74, .03), (.31, .55, 0)], .014, 6); y.tube(OAK, [(-.08, .965, .05), (.08, .965, .05)], .028, 7)
    with y.at((.40, .0, .0), (0, -20, -16)): y.beam((0, -.28, 0), (0, .56, 0), .045, .045, OAK, .01); y.beam((-.10, .57, 0), (.10, .57, 0), .04, .04, OAK, .01); y.sheet(TIN, lambda u, v: (lerp(-.15, .15, u), lerp(-.26, -.60, v), .03 + .05 * (2 * u - 1) ** 2), 6, 3, (0, 0, 1)); y.sheet(TIN, lambda u, v: (lerp(-.15, .15, u), lerp(-.26, -.60, v), .02 + .05 * (2 * u - 1) ** 2), 6, 3, (0, 0, -1))
    t.sign('SALT', (-.05, -.28, .275), (0, 0, 1), (.1, 1, 0), .13)
def crate(t, R):
    y = t.y; s, h = .43, .42
    with y.at((0, -.02, 0), (3, 12, -4)):
        y.box('M_b_dark', -.52, .52, -h + .02, h - .02, -s * .72, s * .72)
        for i in range(5):
            a = lerp(-h, h, (i + .5) / 5)
            for g in (-1, 1): y.plank(-.56, .56, a - .078, a + .078, *sorted((g * .31, g * .335)), OAK2 if (i + (g > 0)) % 2 else OAK, .008); y.plank(*sorted((g * .54, g * .565)), a - .078, a + .078, -.31, .31, OAK if i % 2 else OAK2, .008)
        for i in range(4): a = lerp(-.33, .33, (i + .5) / 4); y.plank(-.56, .56, h, h + .025, a - .078, a + .078, OAK2 if i % 2 else OAK, .008)
        for g in (-1, 1):
            for x in (-.50, .50): y.plank(x - .055, x + .055, -h - .01, h + .01, *sorted((g * .335, g * .365)), OAK, .01); y.box(IRON, x - .06, x + .06, h - .10, h + .03, *sorted((g * .33, g * .375)), .006)
    for g in (-1, 1): R_ = Matrix.Rotation(math.radians(12), 3, 'Y'); t.sign('LOT 114', tuple(R_ @ V((0, .07, g * .355))), tuple(R_ @ V((0, .03 * g, g))), (.07 * g, 1, 0), .20); t.sign('BASIN SALT CO', tuple(R_ @ V((0, -.16, g * .355))), tuple(R_ @ V((0, .03 * g, g))), (.07 * g, 1, 0), .085)
def lamp(t, R):
    y = t.y
    with y.at((0, -.50, 0), (4, 20, -6)):
        y.box(IRON, -.24, .24, 0, .07, -.20, .20, .01); y.turn(RED2, [(.20, .07), (.225, .12), (.225, .62), (.19, .68)], n=20, caps='b'); y.turn(IRON, [(.24, .66), (.17, .78), (.10, .80), (.10, .88), (.15, .90), (.03, .97)], n=18, caps='b'); [y.turn(IRON, [(.232, h), (.24, h + .02), (.232, h + .04)], n=20) for h in (.12, .56)]
        for ax, g in (('z', 1), ('x', 1), ('x', -1), ('z', -1)): y.turn(BR, [(.165, .20), (.175, .235), (.14, .245), (.135, .23)], (0, .36, 0) if g > 0 else (0, .36, 0), 20, ax) if g > 0 else y.turn(BR, [(.135, -.23), (.14, -.245), (.175, -.235), (.165, -.20)], (0, .36, 0), 20, ax); q = [(.14, .225), (.11, .262), (.06, .285), (.005, .292)]; y.turn(LENS if ax == 'z' else 'M_glow_white', q if g > 0 else [(r, -h) for r, h in q[::-1]], (0, .36, 0), 18, ax)
        y.tube(IRON, [(-.22, .62, 0), (-.27, .85, 0), (-.18, 1.04, 0), (0, 1.09, 0), (.18, 1.04, 0), (.27, .85, 0), (.22, .62, 0)], .014, 6)
def typer(t, R):
    class R0(random.Random):
        def random(s): return .2
    t.objs(okit.deskset(R0(3), .1, .5, 0)[:20], (0, -.12, 0), (4, 14, 5), 1.9); y = t.y
    for i, (c, w) in enumerate((('x_leather', .74), ('x_blue', .68), ('x_safe', .72))):
        with y.at((.02 * i, -.46 + .105 * i, 0), (0, (9, -6, 14)[i], 2)): y.box(c, -w / 2, w / 2, 0, .095, -.27, .27, .012); y.box(PAPER, -w / 2 + .03, w / 2 + .004, .015, .08, -.262, .262)
def fish(t, R):
    y = t.y; r = R
    def one(at, rot, L):
        with y.at(at, rot):
            n = 12
            for mat, a0, a1 in ((FISH, 0, math.pi), (BELLY, math.pi, TAU)): y.sheet(mat, lambda u, v: (L * (u - .5), L * (.13 * math.sin(math.pi * min(1, u * 1.12) ** .75) * math.sin(lerp(a0, a1, v)) + .012), L * .065 * math.sin(math.pi * min(1, u * 1.12) ** .75) * math.cos(lerp(a0, a1, v))), n, 6, (0, 1 if a0 == 0 else -1, 0))
            for g in (-1, 1): y.add(FISH, [(L * .36, .012, 0), (L * .56, L * .14, g * .001), (L * .50, .012, 0), (L * .56, -L * .12, g * .001)], [[0, 2, 1], [0, 3, 2]] if g > 0 else [[0, 1, 2], [0, 2, 3]]); y.add(FISH, [(-.02, L * .13, 0), (L * .16, L * .20, g * .001), (L * .2, L * .09, 0)], [[0, 1, 2] if g < 0 else [0, 2, 1]]); y.cyl(INK, L * .018, *sorted((g * L * .030, g * L * .042)), (-L * .40, L * .035, 0), 8, axis='z')
    for i in range(9): one((r.uniform(-.24, .24), -.46 + .115 * i, r.uniform(-.22, .22)), (r.uniform(-14, 14), 180 * (i % 3 == 1) + r.uniform(-24, 24), r.uniform(-16, 16)), r.uniform(.72, .92))
def clock(t, R):
    y = t.y
    with y.at((0, .03, 0), (-4, 9, 8)):
        y.cyl(OAK, .54, -.10, .06, (0, 0, 0), 36, axis='z'); [y.turn(BR, [(.47, g * .06), (.55, g * .06), (.55, g * .13), (.49, g * .15)] if g > 0 else [(.49, -.17), (.55, -.15), (.55, -.10), (.47, -.10)], (0, 0, 0), 36, 'z') for g in (-1, 1)]; y.cyl('x_dial', .475, .05, .075, (0, 0, 0), 36, axis='z', caps='b'); y.cyl('x_dial', .475, -.115, -.09, (0, 0, 0), 36, axis='z', caps='a')
        for g, z in ((1, .08), (-1, -.12)):
            for i in range(12): a = TAU * i / 12; d = V((math.sin(a), math.cos(a), 0)); w = .03 if i % 3 == 0 else .016; y.beam(tuple(d * (.34 if i % 3 == 0 else .38) + V((0, 0, z))), tuple(d * .44 + V((0, 0, z))), w, .006, INK, 0, (0, 0, 1))
            for a, L, w in ((math.radians(-52), .27, .045), (math.radians(20), .39, .03)): d = V((math.sin(a) * g, math.cos(a), 0)); y.beam(tuple(d * -.07 + V((0, 0, z + g * .012))), tuple(d * L + V((0, 0, z + g * .012))), w, .008, INK, 0, (0, 0, 1))
            y.cyl(BR, .035, *sorted((z, z + g * .03)), (0, 0, 0), 12, axis='z')
def pot(t, R):
    y = t.y
    with y.at((-.14, -.50, 0), (0, -18, 5)):
        y.turn('x_blue', [(.25, 0), (.29, .03), (.27, .30), (.20, .56), (.19, .62)], n=22, caps='a'); y.turn('M_b_white', [(.205, .61), (.205, .64), (.12, .71), (.03, .74), (.03, .77), (.05, .80), (.02, .83)], n=20, caps='b'); y.tube('x_blue', [(.24, .20, 0), (.38, .30, 0), (.44, .48, 0), (.52, .56, 0)], lambda k: lerp(.075, .032, k), 9); y.tube('x_blue', [(-.21, .54, 0), (-.40, .52, 0), (-.44, .34, 0), (-.27, .14, 0)], .024, 7); y.tube('M_b_coffee', [(.52, .56, 0), (.57, .50, 0), (.585, .30, 0), (.58, .06, 0)], lambda k: lerp(.022, .006, k), 6)
    y.turn('M_b_white', [(.06, -.50), (.075, -.49), (.115, -.30), (.105, -.30), (.09, -.34)], (.40, 0, .06), 16, caps='ab'); y.turn('M_b_white', [(.10, -.53), (.18, -.50), (.17, -.495), (.08, -.51)], (.40, 0, .06), 18, caps='ab'); y.tube('M_b_white', [(.50, -.34, .06), (.57, -.37, .06), (.50, -.44, .06)], .014, 5)
def bell(t, R):
    y = t.y
    with y.at((0, 0, 0), (6, 0, -13)): y.turn(BR, [(.42, -.42), (.43, -.38), (.34, -.24), (.27, .02), (.25, .24), (.17, .36), (.05, .40)], n=26, caps='b'); y.turn('M_b_dark', [(.24, 0), (.33, -.25), (.41, -.42)], n=22); y.cyl(IRON, .07, -.54, -.42, n=10); y.box(OAK, -.36, .36, .40, .54, -.08, .08, .02); y.tube(ROPE, [(.02, -.50, 0), (.16, -.55, .10), (.40, -.50, .16), (.50, -.30, .10), (.46, -.1, .02)], .026, 6); [y.turn(IRON, [(r + .004, h), (r + .010, h + .015), (r + .002, h + .03)], n=24) for r, h in ((.345, -.25), (.255, .2))]
def safe(t, R):
    y = t.y
    with y.at((0, 0, 0), (0, -14, 3)):
        y.box(SAFE, -.42, .42, -.50, .50, -.30, .28, .03); y.box(SAFE, -.35, .35, -.43, .43, .28, .32, .02); y.cyl(BR, .11, .32, .36, (.08, .08, 0), 20, axis='z', edge=1); y.cyl(INK, .07, .36, .39, (.08, .08, 0), 14, axis='z'); [y.beam((-.16, -.10, .37), (-.16 + .13 * math.cos(a), -.10 + .13 * math.sin(a), .37), .025, .025, BR) for a in (.5, 2.6, 4.7)]; [y.box(IRON, -.45, -.36, h - .07, h + .07, .22, .34, .01) for h in (-.28, .28)]
        for g in (-1, 1): [y.cyl(BR, .018, *sorted((g * .42, g * .435)), (0, a, b), 6, axis='x') for a in (-.44, 0, .44) for b in (-.24, .22)]
    c, s = math.cos(math.radians(-14)), math.sin(math.radians(-14)); t.sign('ASSETS', (.325 * s, .30, .325 * c), (s, 0, c), (0, 1, 0), .11, 0xd9b35a)
def sacks(t, R):
    r = random.Random(8); t.objs([tkit.sack((-.27, -.40, .02), (.62, .28, .50), r), tkit.sack((.29, -.40, -.02), (.62, .28, .52), r, yaw=6), tkit.sack((.0, -.13, .0), (.66, .28, .50), r, yaw=-9), tkit.sack((-.06, .14, .02), (.60, .28, .46), r, yaw=14), tkit.sack((.20, .42, 0), (.56, .27, .42), r, yaw=-24)]); [t.sign('SALT', p, n, (0, 1, 0), .12, 0x3a2a1c) for p, n in (((.0, -.13, .275), (0, 0, 1)), ((-.0, .14, -.27), (0, 0, -1)), ((.30, -.40, .27), (0, 0, 1)))]
def skitter(t, R): t.robot(R.models['skitter'], R.colours('skitter'), (0, -.42, .02), 72, (1.08, 1.25, .80), -10)
def legger(t, R): t.robot(R.models['legger'], R.colours('legger'), (0, -.92, 0), 78, (1.0, 1.05, .78), 7)
def chair(t, R):
    """The Chairman's: a wing chair in ox blood, buttoned, on brass castors, with the seal over his head."""
    y = t.y
    with y.at((0, -1.10, .05), (0, 14, 4)):
        for x in (-1, 1):
            for z in (-1, 1): y.turn(OAK, [(.05, .10), (.04, .20), (.07, .36)], (x * .46, 0, z * .42), 10, caps='b'); y.cyl(BR, .06, -.03, .03, (x * .46, .06, z * .42), 10, axis='x')
        y.box(LEATHER, -.56, .56, .34, .56, -.52, .50, .05); y.box(LEATHER, -.40, .40, .54, .74, -.34, .54, .08)
        for x in (-1, 1): y.box(LEATHER, *sorted((x * .40, x * .62)), .50, .92, -.44, .48, .05); y.cyl(LEATHER, .13, -.44, .52, (x * .53, .94, 0), 14, axis='z'); y.cyl(BR, .06, .52, .535, (x * .53, .94, 0), 12, axis='z')
        P = lambda u, v, k: (lerp(-.52, .52, u), lerp(.56, 2.02 + .12 * math.sin(math.pi * u), v), -.36 - .16 * v + k * (.10 + .030 * math.cos(u * TAU * 4) * math.cos(v * TAU * 5)))
        y.sheet(LEATHER, lambda u, v: P(u, v, 1), 24, 30, (0, 0, 1)); y.sheet(LEATHER, lambda u, v: (P(u, v, 0)[0], P(u, v, 0)[1], P(u, v, 0)[2] - .10), 6, 8, (0, 0, -1)); [y.box(LEATHER, *sorted((x * .50, x * .56)), .6, 2.0, -.62, -.28, .02) for x in (-1, 1)]; y.box(LEATHER, -.5, .5, 1.98, 2.08, -.60, -.42, .03)
        for x in (-1, 1): [y.sheet(LEATHER, lambda u, v: (x * (.54 + e * .05), lerp(1.0, 1.98, v), lerp(-.44, .02 + .10 * math.sin(math.pi * v), u)), 4, 8, (x * (1 if e else -1), 0, 0)) for e in (0, 1)]
        [y.cyl(STUD, .016, -.262 - .16 * b, -.245 - .16 * b, (lerp(-.52, .52, a), lerp(.56, 2.02, b), 0), 6, axis='z') for a in (.125, .375, .625, .875) for b in (.3, .5, .7, .9)]
        y.turn(BR, [(.20, -.52), (.22, -.50), (.20, -.46)], (0, 2.24, 0), 20, 'z', 'ab'); y.cyl(OAK, .17, -.47, -.45, (0, 2.24, 0), 18, axis='z', caps='b'); [y.beam((0, 2.24, -.445), (.17 * math.cos(a), 2.24 + .17 * math.sin(a), -.445), .018, .012, BR) for a in (TAU * i / 8 for i in range(8))]
def axle(t, R):
    """A pair of rail wheels on their axle, off a wagon."""
    y = t.y
    with y.at((0, 0, 0), (12, 14, 9)):
        y.cyl(RIM, .085, -1.12, 1.12, (0, 0, 0), 14, axis='x')
        for g in (-1, 1): pr = [(.10, .58), (.17, .60), (.17, .66), (.42, .70), (.46, .66), (.55, .66), (.55, .79), (.46, .79), (.42, .75), (.17, .84), (.10, .84)]; y.turn(OXIDE, pr if g > 0 else [(r, -h) for r, h in pr[::-1]], (0, 0, 0), 32, 'x'); q = [(.55, .66), (.60, .665), (.60, .70), (.555, .715), (.55, .79)]; y.turn(RIM, q if g > 0 else [(r, -h) for r, h in q[::-1]], (0, 0, 0), 32, 'x'); y.box(IRON, *sorted((g * .96, g * 1.16)), -.15, .15, -.14, .14, .02)
THINGS = [('wheel', wheel, SMALL), ('bucket', bucket, SMALL), ('crate', crate, SMALL), ('lamp', lamp, SMALL), ('typer', typer, SMALL), ('fish', fish, SMALL), ('clock', clock, SMALL), ('pot', pot, SMALL), ('bell', bell, SMALL), ('safe', safe, SMALL), ('sacks', sacks, SMALL), ('skitter', skitter, SMALL), ('legger', legger, BIG), ('chair', chair, BIG), ('axle', axle, BIG)]
class Stuff(random.Random):
    def __init__(s, path): super().__init__(9); d = json.load(open(path)); s.paints, s.models = d['paints'], d['models']
    def colours(s, kind): k = dict(legger=(0xcdc3a6, 0x14171a, 0x8c2c18), skitter=(0xd39a10, 0x1c1e20, 0xc4500f))[kind]; return [k[1], k[0], k[2], 0x85817a, 0x4b4843, 0xcfccc6, 0x202224, 0xa8743c, 0x05080a, 0xff2a10, 0xffe0b0, 0xff7a1c, 0x5a4a40, 0xa8a6a0, 0xc4beb0, 0x9d2a1c]
def make(path):
    """[(name, size of its block, P, N, colour, lettering)], each as large as it can be with a hand of ice round it (up to a tenth larger than life: ice magnifies)."""
    hp.reset(3); R = Stuff(path); out = []
    for n, f, d in THINGS: t = Thing(n, d); f(t, R); P, N, C = t.done(R.paints); most = np.array(d) / 2 - (.06 if d is SMALL else .10); most[0] = min(most[0], .66 if d is SMALL else 9); k = float((most / np.abs(P).max((0, 1))).min()); k = min(k, 1.12); P *= k; t.signs = [(a, b * k, c, u, h * k, i, g) for a, b, c, u, h, i, g in t.signs]; out.append((n, d, P, N, C, t.signs))
    return out
