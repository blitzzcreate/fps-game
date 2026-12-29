"""Breakfast in Basin Nine, for the ending.  run.sh tools/blender/barge/breakfast.py [preview <dir>]   ->  convoy/breakfast.glb
Node `street`: in the frame of the section `halt`: what comes to the table that has been laid outside the canteen since part four (table_1): two chairs, eggs, coffee; the door of the canteen, open; the board. Empties STEAM_1..3 over what is hot.
Node `wharf`: the top pound of the Cut behind the brine works, in the open yard between the two graduation frames; its origin is WHARF in src/convoy/bargeart.js, in world metres. The town's ground is at y 0, so the pound stands a little over it. Water, barges and people are added by the game."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bkit import *
hp.reset(); SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; y = Yard(11); TD = LAYOUT['townY']; HALT = next(c for c in LAYOUT['cars4'] if c['id'] == 'halt'); T1 = ext(next(c for c in HALT['colliders'] if c['name'] == 'table_1')); CX, CZ, TOP = (T1[0] + T1[1]) / 2, (T1[4] + T1[5]) / 2, T1[3]; WHITE, BLUE, SCARF, SHELL, STRAP = 'M_b_white', 'M_b_blue', 'M_k_scarf', 'M_k_shell', 'M_k_strap'
def chair(at, turn):
    """Bent tube and four slats. It looks to -z."""
    with y.at(at, (0, turn, 0)):
        for g in (-1, 1): y.tube(IRON, [(g * .19, 0, -.2), (g * .185, .44, -.17), (g * .185, .455, -.1), (g * .185, .455, .15), (g * .19, .5, .19), (g * .18, .86, .25)], .012, 6); y.tube(IRON, [(g * .185, .45, .12), (g * .20, 0, .25)], .012, 6)
        y.tube(IRON, [(-.18, .86, .25), (.18, .86, .25)], .012, 6); y.tube(IRON, [(-.19, .2, -.185), (.19, .2, -.185)], .008, 5)
        for i in range(5): z = -.19 + i * .088; y.plank(-.21, .21, .462, .482, z, z + .078, RAW, .006)
        for h, z in ((.62, .198), (.74, .216)): y.box(RAW, -.185, .185, h, h + .075, z - .012, z + .006, .005, '', (1, 0, 0))
chair((CX + .03, TD, CZ + .86), 7); chair((CX - .04, TD, CZ - .84), 176)
with y.at((CX - .04, TD, CZ - .84), (0, 176, 0)):   # Lark's: her scarf over the back of it, her helmet hung on the corner
    S = lambda x, t: V((x + .012 * math.sin(t * 9), .87 + .018 - abs(t) * .0, .25)) if abs(t) < .06 else V((x + .012 * math.sin(t * 9), .888 - (abs(t) - .06) * (1.0 if t > 0 else .72), .25 + (.030 if t > 0 else -.030) - (.05 if t > 0 else .045) * (abs(t) - .06)))
    for two in (0, 1): y.sheet(SCARF, lambda u, v: S(lerp(-.13, .02, u) + .006 * math.sin(u * 14), lerp(-.42, .52, v)) + V((0, .003 * math.sin(u * 19), (.002 if two else -.002) + .007 * math.sin(u * 14 + v * 3))), 8, 18, (0, 0, 1 if two else -1))
    with y.at((.185, .72, .335), (24, 8, -10)):
        R = lambda t: math.sqrt(max(0, 1 - ((t - .165) / .15) ** 2)); hy = [.05, .06, .1, .15, .2, .25, .285, .306]; y.turn(SHELL, [(.133 * max(.2, R(t)), t - .165) for t in hy], n=22, caps='b'); y.turn(DARK, [(.09, -.112), (.128, -.114)], n=16, caps='')
        P = [V((k * .024, (.155 if math.sin(a) > 0 else .118) * math.sin(a), .1375 * math.cos(a))) for a in (math.radians(-14 + 16 * i) for i in range(13)) for k in (-1, 1)]; y.add(STRAP, P, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(12)])
        for g in (-1, 1): y.cyl('M_k_black', .05, g * .12 - .025, g * .12 + .025, (0, -.03, 0), 12, axis='x')
    y.tube('M_k_black', [(.10, .70, .30), (.15, .86, .262), (.18, .885, .25), (.205, .85, .275), (.24, .70, .36)], .006, 4)
# ── on the table. The cloth, the jug, two plates, two cups and the loaf are the town's own (town.py).
def egg(x, z, h, r=.045):
    q = [r * y.r.uniform(.82, 1.25) for _ in range(12)]; P = [(x, h + .009, z)] + [(x + q[i] * .72 * math.cos(TAU * i / 12), h + .008, z + q[i] * .72 * math.sin(TAU * i / 12)) for i in range(12)] + [(x + q[i] * math.cos(TAU * i / 12), h, z + q[i] * math.sin(TAU * i / 12)) for i in range(12)]
    y.add(WHITE, P, [[0, 1 + (i + 1) % 12, 1 + i] for i in range(12)] + [[1 + i, 1 + (i + 1) % 12, 13 + (i + 1) % 12, 13 + i] for i in range(12)]); y.turn('M_b_yolk', [(.021, h + .006), (.018, h + .015), (.010, h + .020), (.002, h + .0215)], (x + .004, 0, z - .003), 12, caps='b')
h = TOP + .014; egg(CX + .165, CZ - .165, h); egg(CX + .232, CZ - .108, h + .001, .041); egg(CX - .165, CZ + .055, h + .002, .036)
for x, z in ((-.04, .22), (.06, -.24)): y.cyl('M_b_coffee', .0325, TOP + .045, TOP + .052, (CX + x, 0, CZ + z), 10, caps='b')
with y.at((CX + .235, TOP, CZ + .20), (0, 38, 0)): y.turn(IRON, [(.085, .002), (.108, .032)], n=16, caps='a'); y.turn(DARK, [(.104, .030), (.084, .006)], n=16, caps=''); y.cyl(DARK, .084, .004, .007, n=16, caps='b'); y.tube(IRON, [(.10, .026, 0), (.17, .045, 0), (.27, .05, 0)], .009, 5); egg(-.02, .012, .008, .05)      # the pan
y.box('M_b_bread', CX - .33, CX - .24, TOP + .001, TOP + .016, CZ - .20, CZ - .10, .006); y.box('M_b_bread', CX - .315, CX - .23, TOP + .016, TOP + .031, CZ - .185, CZ - .09, .006)
# ── the canteen: its door stands open, a board outside, a stool with a crate of eggs
with y.at((-8.2, TD, 21.06), (0, -8, 0)):
    for i in range(6): y.plank(.01 + i * .17, .175 + i * .17, .03, 2.03, -.02, .02, RED, .005)
    for q in (.25, 1.0, 1.75): y.box(RED, .02, 1.02, q, q + .11, .02, .038, .006, 'k')
    y.box('M_brass', .90, .96, .98, 1.12, .036, .046, .004, 'k'); y.sign('open', (.52, 1.5, .02), (0, 0, 1), height=.17, off=.022); y.tube(ROPE, [(.36, 1.58, .036), (.52, 1.72, .036), (.68, 1.58, .036)], .004, 3)
with y.at((-6.95, TD, 20.05), (0, 62, 0)):
    for g in (-1, 1):
        with y.at((0, 0, g * .17), (-g * 11, 0, 0)): y.box(RAW, -.27, .27, .10, .86, -.012, .012, .006, '', (0, 1, 0)); [y.box(RAW, a * .25 - .02, a * .25 + .02, 0, .9, -.016, .016, .005, 'b', (0, 1, 0)) for a in (-1, 1)]; y.sign('menu', (0, .48, g * .012), (0, 0, g), height=.70, off=.005)
with y.at((-7.72, TD, 23.02), (0, 14, 0)): y.cyl(RAW, .16, .44, .47, n=12, edge=.6); [y.beam((a * .10, .44, b * .10), (a * .15, 0, b * .15), .03, .03, RAW) for a in (-1, 1) for b in (-1, 1)]; [y.box(RAW, *q, .003) for q in ((-.17, .17, .47, .485, -.12, .12), (-.17, .17, .485, .56, -.12, -.108), (-.17, .17, .485, .56, .108, .12), (-.17, -.158, .485, .56, -.108, .108), (.158, .17, .485, .56, -.108, .108))]; [y.turn(WHITE if (i + j) % 3 else 'M_b_bread', [(.004, .49), (.020, .505), (.022, .52), (.015, .545), (.003, .555)], (-.12 + i * .06, 0, -.066 + j * .066), 7, caps='b') for i in range(5) for j in range(3)]
st = y.node('street'); [hp.empty(f'STEAM_{i + 1}', at=p, parent=st) for i, p in enumerate(((CX + .06, TOP + .20, CZ + .02), (CX - .04, TOP + .06, CZ + .22), (CX + .06, TOP + .06, CZ - .24)))]

# ── the top pound, full. x -24..24, z -7..7, quay Q over the town's ground, water at W (bargeart.js)
Q, X, Z = .9, 24, 7; WALL, PAVE = 'M_t_wall', 'M_t_paving'; hp.mat(WALL)
def quay(x0, x1, z0, z1): y.sheet(PAVE, lambda u, v: (lerp(x0, x1, u), Q, lerp(z0, z1, v)), max(1, round((x1 - x0) / 2)), max(1, round((z1 - z0) / 2)))
def wall(a, b, n, h0=-.3, h1=Q):
    a, b = V((*a, 0)), V((*b, 0)); m = max(1, round((b - a).length / 3)); y.sheet(WALL, lambda u, v: (lerp(a.x, b.x, u), lerp(h0, h1, v), lerp(a.y, b.y, u)), m, 1, n)
D, E = 5, 3.2; quay(-X - D, X + D, Z, Z + E); quay(-X - D, X + D, -Z - E, -Z); quay(X, X + D, -Z, Z); quay(-X - D, -X, -Z, Z)
for a, b, n in (((-X, Z), (X, Z), (0, 0, -1)), ((-X, -Z), (X, -Z), (0, 0, 1)), ((X, -Z), (X, Z), (-1, 0, 0)), ((-X, -Z), (-X, -2.6), (1, 0, 0)), ((-X, 2.6), (-X, Z), (1, 0, 0)), ((-X - D, Z + E), (X + D, Z + E), (0, 0, 1)), ((-X - D, -Z - E), (X + D, -Z - E), (0, 0, -1)), ((X + D, -Z - E), (X + D, Z + E), (1, 0, 0)), ((-X - D, -Z - E), (-X - D, Z + E), (-1, 0, 0))): wall(a, b, n)
def coping(x0, x1, z0, z1, along):
    a, b = (x0, x1) if along == 'x' else (z0, z1); m = round((b - a) / 1.5)
    for i in range(m): p, q = lerp(a, b, i / m) + .008, lerp(a, b, (i + 1) / m) - .008; h = Q + .03 + y.r.uniform(-.006, .006); y.box(WALL, *((p, q) if along == 'x' else (x0, x1)), .5, h, *((z0, z1) if along == 'x' else (p, q)), 0, 'b')
for g in (-1, 1): coping(-X, X, *sorted((g * (Z - .06), g * (Z + .5))), 'x')
coping(X - .06, X + .5, -Z + .1, Z - .1, 'z'); coping(-X - .5, -X + .06, 2.7, Z - .1, 'z'); coping(-X - .5, -X + .06, -Z + .1, -2.7, 'z')
# the head gate: two leaves of tarred oak, their beams, a plank to cross by
y.box(WOOD, -X - .55, -X - .25, -.2, Q + .1, -2.6, 2.6, .02, 'b'); y.plank(-X - .6, -X + .05, Q + .1, Q + .17, -3.0, 3.0, RAW, .02)
for g in (-1, 1): y.beam((-X - .4, Q + .45, g * .5), (-X - .4, Q + .52, g * 6.2), .34, .36, WOOD, .03); y.beam((-X - .4, Q, g * 2.4), (-X - .4, Q + .5, g * 2.4), .3, .3, WOOD, .02); y.box(CREAM, -X - .59, -X - .21, Q + .32, Q + .72, *sorted((g * 5.7, g * 6.22)), .02); y.beam((-X - .2, Q, g * 1.3), (-X - .2, Q + 1.05, g * 1.3), .04, .04, IRON)
y.beam((-X - .2, Q + 1.03, -2.7), (-X - .2, Q + 1.03, 2.7), .035, .035, IRON)
for g in (-1, 1): y.box(IRON, -X - 1.5, -X - 1.1, Q, Q + 1.3, g * 3.6 - .2, g * 3.6 + .2, .03, 'b'); y.box(IRON, -X - 1.34, -X - 1.26, Q + 1.3, Q + 2.0, g * 3.6 - .05, g * 3.6 + .05, .01); y.cyl(IRON, .3, .21, .27, (-X - 1.3, Q + 1.0, g * 3.6), 14, axis='z', edge=.6)
def bollard(x, z): y.turn(IRON, [(.30, Q), (.30, Q + .06), (.21, Q + .12), (.17, Q + .42), (.20, Q + .62), (.29, Q + .72), (.29, Q + .84), (.18, Q + .90)], (x, 0, z), 14, caps='b', edge=.35)
for x in (-17, -6.4, 4.4, 15.5): bollard(x, Z + 1.0); bollard(x + 2, -Z - 1.0)
def lamp(x, z, g): y.turn(IRON, [(.16, Q), (.14, Q + .3), (.07, Q + .45), (.05, Q + 3.4)], (x, 0, z), 9); y.tube(IRON, [(x, Q + 3.35, z), (x, Q + 3.75, z), (x, Q + 3.85, z - g * .3), (x, Q + 3.75, z - g * .6)], .03, 6); y.turn(CREAM, [(.30, Q + 3.52), (.10, Q + 3.70), (.05, Q + 3.78)], (x, 0, z - g * .6), 14, caps='b'); y.turn(DARK, [(.09, Q + 3.69), (.29, Q + 3.525)], (x, 0, z - g * .6), 14); y.turn(WHITE, [(.02, Q + 3.46), (.055, Q + 3.50), (.055, Q + 3.56), (.03, Q + 3.62)], (x, 0, z - g * .6), 9, caps='a')
for x in (-12, 10): lamp(x, Z + 2.6, 1); lamp(x + 6, -Z - 2.6, -1)
def lot(x, z, s, turn, n, gone=True):
    with y.at((x, Q, z), (0, turn, 0)):
        y.box(DARK, -s / 2 + .04, s / 2 - .04, 0, s - .03, -s / 2 + .04, s / 2 - .04, 0, 'b'); m = 5
        for i in range(m):
            a, b = lerp(.01, s - .01, (i + .5) / m), s / m - .012
            for nn in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)): v = V(nn); w = v.cross(V((0, 1, 0))); c = v * (s / 2 - .015) + V((0, a, 0)); y.board(c - w * (s / 2 - .02), c + w * (s / 2 - .02), b, nn, .01, RAW)
            y.board((lerp(-s / 2, s / 2, (i + .5) / m), s - .01, -s / 2), (lerp(-s / 2, s / 2, (i + .5) / m), s - .01, s / 2), b, (0, 1, 0), .01, RAW)
        [y.plank(a * (s / 2 - .05) - .05, a * (s / 2 - .05) + .05, 0, s - .01, c * (s / 2 - .05) - .05, c * (s / 2 - .05) + .05, RAW, .008, 'b') for a in (-1, 1) for c in (-1, 1)]
        for v in ((0, 0, 1), (1, 0, 0), (0, 0, -1)): p = V(v) * (s / 2) + V((0, s * .62, 0)); y.sign(f'lot_{n}', p, v, height=s * .22, off=.006); gone and y.sign('withdrawn', p - V((0, s * .27, 0)), v, height=s * .16, off=.006)
lot(-9.4, Z + 2.4, 1.3, 8, 10); lot(-7.7, Z + 2.55, 1.1, -12, 11); lot(12.6, Z + 2.2, 1.3, 20, 3); lot(20, -Z - 2.2, 1.3, 4, 5)
for g in (-1, 1): y.beam((3 + g * 1.0, Q, -Z - 2.0), (3 + g * 1.0, Q + 2.5, -Z - 2.0), .10, .10, WOOD, .01)
y.sign('wharf', (3, Q + 1.95, -Z - 1.94), (0, 0, 1), height=.92, off=.012); y.box(IRON, 1.7, 4.3, Q + 1.48, Q + 2.42, -Z - 1.96, -Z - 1.94, 0)
def heap(x, z, r, h, k):
    def P(a, t): b = 1 + .14 * math.sin(a * 2 + k) + .07 * math.sin(a * 5 + k * 2); d = r * t * b; return (x + math.cos(a) * d + .25 * r * (1 - t) * math.sin(k), Q + h * (math.exp(-(t * 1.75) ** 2 * .9) - .063 * t) * (1 + .10 * math.sin(a * 3 + k) * t) - .03 * t, z + math.sin(a) * d)
    y.sheet(SALT, lambda u, v: P(-u * TAU, v), 30, 9)
heap(26.7, 3.6, 2.0, 1.5, 1); heap(26.3, .6, 1.6, 1.05, 4); y.coil((-15.9, Q, Z + 1.3), .34, 4, .024); y.coil((6.4, Q, -Z - 1.2), .3, 3, .024)
# ropes of the barge (WHARF.floats) to the bollards: her deck at 1.05
for a, b in (((-2.9, 1.14, 6.54), (-6.4, Z + 1.0)), ((-18.5, 1.14, 6.54), (-17, Z + 1.0))):
    a = V(a); c = V((b[0], Q + .42, b[1])); d = (a - c).normalized(); e = c + d * .24; y.tube(ROPE, [a.lerp(e, i / 8) - V((0, .30 * 4 * (i / 8) * (1 - i / 8), 0)) for i in range(9)], .02, 5); y.tube(ROPE, [c + V((math.cos(t) * .205, .012 * i, math.sin(t) * .205)) for i in range(15) for t in (math.atan2(d.z, d.x) + i * .62,)], .02, 5, True)
y.node('wharf'); print('[breakfast]', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'})
done('convoy/breakfast.glb', ao=32, distance=1.2)
