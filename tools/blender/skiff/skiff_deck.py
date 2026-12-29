"""Lark's skiff as one stands on her in part seven: doors and roof off, a freight deck bolted across, armour plates round it. The boat is the one of heavy/skiff.py cut down: same nose, same nacelles, same fins, same paint.
Frame: the platform 'skiff' (SKIFF_DEF in src/world/layout.js): y 0 is the deck, x -2..2, z -3.5..3.5, nose towards -Z. What can be touched keeps to the colliders; the rest hangs outside x 2, behind z 3.5, before z -3.5 or above y 2.3.
Nodes: hull; GATE_l, GATE_r (slide straight down by 0.95 into their slots at the edge of the deck); NACELLE_1..4 (tilt) with FAN_1..4; LARK_body, LARK_head; SWING_hook; empties lamp, pilot_eye.
Run: tools/blender/run.sh tools/blender/skiff/skiff_deck.py [draft]"""
import math, os, random, sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../heavy')))
import hp_lib as hp, hv, parts as pt
from hv import *
DRAFT = 'draft' in sys.argv
WHITE, TEAL, ORANGE, DARK, YEL, RED, GREY, STEEL, OLIVE = 'M_paint_white', 'M_paint_teal', 'M_paint_orange', 'M_paint_dark', 'M_paint_yellow', 'M_paint_red', 'M_paint_grey', 'M_steel', 'M_paint_green'
CLOTH, STRAP, PANE, DECK, FLEECE, SHELL, BLACK, INNER = 'M_k_cloth', 'M_k_strap', 'M_k_pane', 'M_k_deck', 'M_k_fleece', 'M_k_shell', 'M_k_black', 'M_k_inner'
MAP = {'M_steel_dark': DARK, 'M_rubber': BLACK, 'M_steel_clean': STEEL, 'M_dark': BLACK, 'M_lens': BLACK, 'M_glass': PANE, 'M_walkway': DECK}
hp.reset(27); k = Kit(27, MAP); UP, FWD = (0, 1, 0), (0, 0, -1)
L = hp.layout()['skiff'] if 'skiff' in hp.layout() else {}
W, Z, RAIL, GATE = 2.0, 3.5, .95, 1.3                                             # half the deck, height of the plates, half the opening

# ── the old boat: nose, belly, tail. Stations: z, half width, bottom, belt, top, lower and upper corner
NOSE = [(-5.42, .34, .22, .42, .60, .1, .1), (-5.18, .64, -.02, .42, .80, .18, .16), (-4.62, .93, -.24, .44, 1.0, .22, .2), (-3.92, 1.06, -.34, .46, 1.5, .22, .1), (-3.5, 1.12, -.37, .46, 1.5, .22, .08)]
TUB = [(-3.5, 1.12, -.37, -.1, -.02, .22, .02), (-2.2, 1.18, -.41, -.12, -.02, .22, .02), (1.4, 1.2, -.41, -.12, -.02, .22, .02), (3.5, 1.02, -.34, -.12, -.02, .22, .02)]
TAIL = [(3.5, 1.02, -.34, .3, .9, .24, .14), (4.1, .86, -.12, .42, .93, .22, .14), (4.8, .62, .26, .58, .97, .18, .14), (5.55, .36, .56, .74, .98, .1, .1)]
def ring(st):
    z, w, yb, m, yt, rb, rt = st; h = [(0, yb), (w - rb, yb), (w, yb + rb), (w, m), (w, yt - rt), (w - rt, yt), (0, yt)]; return [V((x, y, z)) for x, y in h] + [V((-x, y, z)) for x, y in reversed(h[1:-1])]
def skin(S, mat, flip=False, t=0.0):
    """Skin over the stations; mat(j, s) names the material of a strip (s 0..5 counted from the keel on either side), None leaves it out. Loops close to every frame keep dark corners local."""
    R = [ring(s) for s in S]
    if t: R = [[V((p.x * (1 - t), p.y + (t if p.y < .3 else -t), p.z)) for p in r] for r in R]
    for j in range(len(R) - 1):
        L_ = (V((0, R[j][0].y, R[j][0].z)) - V((0, R[j + 1][0].y, R[j + 1][0].z))).length; ts = [0, min(.3, .08 / L_), .5, max(.7, 1 - .08 / L_), 1]
        for i in range(12):
            m = mat(j, i if i < 6 else 11 - i)
            if not m: continue
            a, b, c, d = R[j][i], R[j][(i + 1) % 12], R[j + 1][(i + 1) % 12], R[j + 1][i]; P = []; [P.extend((a.lerp(d, u), b.lerp(c, u))) for u in ts]; F = [[2 * e, 2 * e + 1, 2 * e + 3, 2 * e + 2] for e in range(4)]; k.add(m, P, [f[::-1] for f in F] if flip else F, None, .04)
    return R
def boat():
    glass = lambda j, s: (j == 2 and s in (3, 4, 5)) or (j == 3 and s == 3)
    R = skin(NOSE, lambda j, s: PANE if glass(j, s) else DARK if s == 0 else TEAL if s < 3 else WHITE); skin(NOSE[2:], lambda j, s: None if glass(j + 2, s) else GREY, True, .03)
    k.add(TEAL, R[0], [list(range(11, -1, -1))]); bar = lambda pts, r=.03, m=WHITE: k.tube(m, pts, r, 5)
    for j in (2, 3): bar([R[j][i] for i in ((3, 4, 5, 6, 7, 8, 9))], .034)
    for i in (4, 5, 7, 8): bar([R[2][i], R[3][i]], .026)
    bar([R[2][6], R[3][6]], .028); [bar([R[2][i], R[3][i], R[4][i]], .03) for i in (3, 9)]; [k.tube(BLACK, [V((s * .38, 1.0 - .005, -4.66)), V((s * .3, 1.3, -4.24))], .011, 4) for s in (-1, 1)]     # wipers
    for s in (-1, 1):                                                               # the orange belt runs on, from the nose over the plates to the tail
        i = 3 if s > 0 else 9
        for S, js in ((NOSE, (1, 2, 3)), (TAIL, (0, 1, 2))):
            r = [ring(x) for x in S]
            for j in js: a, b = r[j][i] + V((s * .007, -.14, 0)), r[j + 1][i] + V((s * .007, -.14, 0)); h = V((0, .12, 0)); k.add(ORANGE, [a, b, b + h, a + h], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]])
        k.decal('serial_1', (s * 1.03, .02, -4.0), .07, normal=(s, 0, -.12))
        with k.at((s * .4, -.16, -4.86), normal=(0, -.45, -1)): pt.flood(k, .12, .14, visor=False)
        k.tube(STEEL, [(s * .16, .4, -5.4), (s * .16, .4, -5.8)], .011, 4)
    k.box(BLACK, (.3, .2, .34), (0, -.4, -4.0), ch=.05); k.cyl(DARK, .08, .05, (0, -.42, -4.18), 'z', 10, .01)
    skin(TUB, lambda j, s: DARK if s == 0 else TEAL if s < 3 else None)
    T = skin(TAIL, lambda j, s: DARK if s == 0 else TEAL if s < 3 else WHITE); k.add(WHITE, T[-1], [list(range(12))])
    for j in (1, 2): k.tube(DARK, [p for p in T[j]], .008, 3, closed=True)
    # rivets along the frames of nose and tail, where the light grazes
    for S in (NOSE[:3], TAIL):
        r = [ring(x) for x in S]
        for j in range(1, len(r)):
            for i in (2, 3, 8, 9):
                a, b = r[j][i], r[j][(i + 1) % 12]; n = max(1, round((b - a).length / .15)); sx = 1 if i < 6 else -1
                for e in range(n):
                    with k.at(a.lerp(b, (e + .5) / n) + V((0, 0, -.05)), normal=(sx, 0, 0)): k.rivets(TEAL if i in (2, 9) else WHITE, [(0, 0, .001)], .012, .006, 4)
    for s in (-1, 1):                                                               # the engine went into the tail when the roof came off
        with k.at((s * .955, .6, 3.86), normal=(s, .0, .27)): pt.louvre(k, .42, .3, 4, proud=True, fmat=ORANGE if s > 0 else GREY, fw=.035)
        k.tube('M_rust', [(s * .5, .8, 4.62), (s * .62, 1.04, 4.76), (s * .7, 1.1, 5.1)], .09, 10, fillet=.1, caps=False); k.lathe(BLACK, [(.08, 0), (0, 0)], (s * .69, 1.095, 5.04), axis='z', n=10); k.decal('scorch', (s * .5, .66, 5.0), .5, normal=(s, 0, .3)); k.decal('lbl_hot', (s * .78, .72, 4.42), .11, normal=(s, 0, .33))
    with k.at((0, .945, 4.35), normal=(0, 1, -.05), up=FWD): pt.hatch(k, .7, .42, TEAL, .02, 4)
    def wing(m, p0, p1, c0, c1, t, axis):
        up = V(axis); sec = lambda p, c, th: [p, p + V((0, 0, c * .3)) + up * th, p + V((0, 0, c)), p + V((0, 0, c * .3)) - up * th]; P = sec(V(p0), c0, t) + sec(V(p1), c1, t * .7); F = [[(i + 1) % 4, i, 4 + i, 4 + (i + 1) % 4] for i in range(4)] + [[7, 6, 5, 4], [0, 1, 2, 3]]
        n = (P[1] - P[0]).cross(P[5] - P[0]); c = sum(P, V((0, 0, 0))) / 8; k.add(m, P, F if n.dot(P[1] - c) < 0 else [f[::-1] for f in F])
    for s in (-1, 1):
        wing(WHITE, (0, .82, 4.7), (s * 1.55, .92, 4.9), 1.0, .8, .05, UP); wing(ORANGE, (s * 1.55, .56, 4.82), (s * 1.78, 1.78, 5.24), .98, .6, .045, (1, 0, 0)); k.box('M_glow_amber', (.05, .05, .1), (s * 1.79, 1.79, 5.5), ch=.01)
        k.tube(DARK, [(s * 1.12, -.84, -2.75), (s * 1.12, -1.09, -2.35), (s * 1.12, -1.11, -1.9), (s * 1.12, -1.11, 2.5), (s * 1.12, -1.06, 2.75)], .055, 7, fillet=.25, fn=3)
        for z in (-1.35, 1.9): k.tube(DARK, [(s * 1.12, -1.11, z), (s * 1.02, -.7, z), (s * .72, -.4, z)], .05, 7, fillet=.12, fn=3)

# ── the deck: what the yard bolted across her
def deck():
    zs = [-2.2, -1.12, .02, 1.16, 2.28, 3.38]
    for a, b in zip(zs, zs[1:]):
        for s in (-1, 1):
            with k.at((s * .94, -.03, (a + b) / 2), normal=UP, up=FWD): k.slab(DECK, 1.872, b - a - .012, .03, ch=.004, grid=.47); k.bolts(STEEL, [(x * .85, y * ((b - a) / 2 - .07), .026) for x in (-1, 1) for y in (-1, 1)] + [(0, y * ((b - a) / 2 - .07), .026) for y in (-1, 1)], .017, .009, washer=False)
    k.quad(BLACK, (-1.9, -.028, 3.4), (1.9, -.028, 3.4), (1.9, -.028, -2.25), (-1.9, -.028, -2.25)); k.quad(DARK, (-1.88, -.05, -3.5), (1.88, -.05, -3.5), (1.88, -.05, 3.5), (-1.88, -.05, 3.5), g=.3)
    for z in (-3.44, -2.2, -1.36, 0, 1.36, 2.4, 3.44): pt.ibeam(k, YEL if abs(z) == 1.36 else DARK, (-1.87, -.175, z), (1.87, -.175, z), .1, .24, .018)
    for s in (-1, 1):
        for z0, z1 in ((-Z, -GATE), (GATE, Z)): k.box(TEAL, (.11, .29, z1 - z0), (s * 1.94, -.148, (z0 + z1) / 2), ch=.012); k.decal('hazard_thin', (s * 1.997, -.06, (z0 + z1) / 2), .06, 1.6, normal=(s, 0, 0))
        k.box(DARK, (.03, .25, 2 * GATE), (s * 1.86, -.16, 0), ch=0)                 # inner wall of the slot the gate drops into
        for z in (-1.0, 1.0): k.box(DARK, (.05, .8, .06), (s * 1.845, -.66, z), ch=.008); k.tube(DARK, [(s * 1.845, -1.02, z), (s * 1.06, -.42, z)], .02, 5)      # the guides below
        k.hazard((s * 1.74, .0, 1.24), (s * 1.74, .0, -1.24), .15, UP, 'hazard', off=.002)
        for z in (-1.75, .35, 2.75):                                                # lashing rings, let into the plates
            with k.at((s * 1.35, 0, z), normal=UP, up=FWD): k.cyl(DARK, .062, .004, (0, 0, .0), 'z', 12, 0, hide='a'); k.tube(STEEL, [(.038 * math.cos(a), .038 * math.sin(a), .009) for a in (TAU * i / 10 for i in range(10))], .007, 4, closed=True); k.box(STEEL, (.03, .022, .02), (0, -.04, .006), ch=.004)
    k.box(TEAL, (3.76, .29, .11), (0, -.148, 3.44), ch=.012)
    k.decal('max_load', (0, .0, 2.9), .13, normal=UP, up=FWD, off=.002); k.decal('oil_1', (-.7, 0, .8), .6, normal=UP, up=FWD, off=.0015); k.decal('salt_patch', (.9, 0, 2.2), .8, normal=UP, up=FWD, off=.0015); k.decal('oil_2', (.5, 0, -1.5), .5, normal=UP, up=FWD, off=.0015); k.decal('scorch', (-1.1, 0, -1.2), .6, normal=UP, up=FWD, off=.0015)
    for x0, z0, x1, z1 in ((-.5, .3, .35, 1.9), (-.42, .34, .43, 1.94), (.1, -1.9, .9, -.6), (-1.2, 1.6, -.2, 2.3)): d = V((x1 - x0, 0, z1 - z0)); n = V((d.z, 0, -d.x)).normalized() * .009; a, b = V((x0, .0012, z0)), V((x1, .0012, z1)); m = a.lerp(b, .5) + n * 3; k.add(STEEL, [a - n * .2, m - n, m + n, a + n * .2, b - n * .1, b + n * .1], [[0, 1, 2, 3], [1, 4, 5, 2]])       # scrapes of whatever was dragged over it

# ── the plates round it
def plate(n, length, inside, outside, text=None, ribs=3, top=YEL):
    """One plate in the frame of its wall: local x along, y up, z outwards, 0 the inner face of the collider (0.12 deep). It keeps to that box."""
    k.box(inside, (length - .008, RAIL - .03, .05), (0, (RAIL - .03) / 2, .035), ch=.008, hide='f'); k.box(outside, (length - .008, .4 - .0, .055), (0, .2, .0875), ch=.01, hide='k'); k.box(ORANGE, (length - .008, .118, .055), (0, .461, .0875), ch=.008, hide='k'); k.box(outside, (length - .008, RAIL - .03 - .522, .055), (0, .522 + (RAIL - .552) / 2, .0875), ch=.01, hide='k')
    k.box(BLACK, (length - .004, .045, .13), (0, RAIL - .022, .06), ch=.014); k.box(top, (length * .3, .047, .134), (length * .22 * (1 if n % 2 else -1), RAIL - .022, .06), ch=.014)     # hose slit open and pushed over the edge
    for i in range(ribs): x = lerp(-length / 2 + .1, length / 2 - .1, i / (ribs - 1)); k.box(DARK, (.05, RAIL - .1, .022), (x, (RAIL - .06) / 2, 0), ch=.006, hide='f'); k.rivets(STEEL, [], .01)
    with k.at((0, 0, .115)): k.rivets(outside, [(x, y, 0) for x in cuts(-length / 2 + .06, length / 2 - .06, .17) for y in (.05, .87)], .013, .006, 4)
    with k.at((0, 0, .01), normal=(0, 0, -1)): k.rivets(inside, [(x, y, 0) for x in cuts(-length / 2 + .2, length / 2 - .2, .22) for y in (.12, .82)], .012, .006, 4)
    if text: k.decal(text[0], (text[2] if len(text) > 2 else 0, .22, .1155), text[1])
def strap(x, y1, drop, w=.045):
    """Webbing hung over the inside of a plate, with its ratchet."""
    for q in (-.03, .03): k.box(STRAP, (w * .8, drop + abs(q), .007), (x + q, y1 - (drop + abs(q)) / 2, -.006), ch=0, hide='f')
    k.box(STRAP, (w * 1.9, w * .8, .008), (x, y1 - drop, -.007), ch=.003); k.box(STEEL, (.07, .1, .016), (x + .03, y1 - drop * .45, -.018), ch=.006); k.box(YEL, (.05, .03, .02), (x + .03, y1 - drop * .45 + .05, -.02), ch=.004)
def rails():
    side = lambda s, z: dict(pos=(s * 1.88, 0, z), normal=(s, 0, 0)); lf, lb = (-Z - GATE) / 2, (Z + GATE) / 2; n = Z - GATE
    with k.at(**side(-1, lb)): plate(1, n, INNER, TEAL, ('haulage', .13)); strap(.55, .9, .5); strap(-.35, .9, .36)
    with k.at(**side(1, lb)): plate(2, n, GREY, 'M_paint_red', ('serial_2', .1)); strap(-.2, .9, .44); k.decal('leak_rust_1', (.6, .5, .1155), .5, .2); k.decal('lbl_plain', (.5, .55, .007), .13, normal=FWD)
    with k.at(**side(-1, lf)): plate(3, n, INNER, TEAL, ('unit', .16))
    with k.at(**side(1, lf)): plate(4, n, INNER, TEAL, ('unit', .16))
    with k.at((0, 0, 3.38)): plate(5, 3.76, INNER, WHITE, None, 5); strap(-.1, .9, .4); k.decal('keep_clear', (.445, .62, .0065), .1, normal=FWD); k.decal('leak_oil_1', (-.8, .55, .0065), .6, .24, normal=FWD)
    for s in (-1, 1):
        for q in (-1, 1): k.box(STEEL, (.115, RAIL - .01, .035), (s * 1.94, (RAIL - .01) / 2, q * (GATE + .02)), ch=.006)      # channels the gate runs in
def gates(root):
    for nm, s in (('GATE_l', -1), ('GATE_r', 1)):
        g = Kit(40 + s, MAP); global k; keep, k = k, g
        with g.at((s * 1.88, 0, 0), normal=(s, 0, 0)):
            plate(6, 2 * GATE - .02, INNER, TEAL, ('keep_clear', .13), 4, YEL); g.hazard((-1.2, .7, .0085), (1.2, .7, .0085), .1, FWD, 'hazard', off=.002, start=0); g.tube(YEL, [(-.18, .56, .008), (-.18, .56, -.012), (.18, .56, -.012), (.18, .56, .008)], .008, 5)
            g.hazard((-1.2, RAIL + .0005, .06), (1.2, RAIL + .0005, .06), .09, UP, 'hazard', off=.003, start=0)
        k = keep; g.node(nm, parent=root)

# ── the cabin: the cockpit in the middle, lockers bolted on either side, a window aft
WX, WY0, WY1 = .82, .6, 1.33
def cabin():
    z0, z1 = -Z, -2.2; T = .04
    # aft wall round the window
    for x0, x1, y0, y1, m in ((-1.15, 1.15, 0, WY0, WHITE), (-1.15, 1.15, WY1, 1.5, WHITE), (-1.15, -WX, WY0, WY1, WHITE), (WX, 1.15, WY0, WY1, WHITE)): k.box(m, (x1 - x0, y1 - y0, .06), ((x0 + x1) / 2, (y0 + y1) / 2, z1 - .035), ch=.004)
    with k.at((0, (WY0 + WY1) / 2, z1 - .03)): pt.framed(k, BLACK, 2 * WX - .06, WY1 - WY0 - .06, .05, .045, ch=.01)
    k.quad(PANE, (-WX, WY0, z1 - .022), (WX, WY0, z1 - .022), (WX, WY1, z1 - .022), (-WX, WY1, z1 - .022)); k.quad(PANE, (WX, WY0, z1 - .04), (-WX, WY0, z1 - .04), (-WX, WY1, z1 - .04), (WX, WY1, z1 - .04))
    k.box(ORANGE, (2.28, .118, .012), (0, .461, z1 + .0), ch=.004, hide='k'); k.decal('hazard_thin', (0, .05, z1 - .002), .07, 2.0); k.decal('no_step', (.62, .27, z1 - .002), .08); k.decal('lbl_robot', (-.55, .27, z1 - .002), .15); k.decal('leak_rust_2', (.98, .33, z1 - .002), .5, .2)
    k.rivets(WHITE, [], .01)
    with k.at((0, 0, z1 - .005)): k.rivets(WHITE, [(x, y, 0) for x in cuts(-1.05, 1.05, .15) for y in (.13, 1.45)], .012, .006, 4)
    # roof: flat, one can stand on it
    with k.at((0, 1.47, (z0 + z1) / 2), normal=UP, up=FWD): k.slab(WHITE, 3.76, z1 - z0, .028, ch=.008, grid=.6)
    k.quad(GREY, (-1.15, 1.44, z0 - .4), (1.15, 1.44, z0 - .4), (1.15, 1.44, z1 - .03), (-1.15, 1.44, z1 - .03), g=.2); k.decal('unit', (.0, 1.4985, -2.85), .34, normal=UP, up=FWD, off=.002); k.decal('salt_patch', (-1.2, 1.4985, -2.8), .7, normal=UP, up=FWD, off=.0015)
    for s in (-1, 1):                                                               # lockers
        X0, X1 = 1.15, 1.875; c = s * (X0 + X1) / 2; w = X1 - X0
        nich = s < 0; 
        if nich:                                                                    # a shelf let into the left one, for the mug
            a, b, u, v = -1.66, -1.34, .98, 1.32
            for x0, x1, y0, y1 in ((-X1, -X0, -.05, u), (-X1, -X0, v, 1.47), (-X1, a, u, v), (b, -X0, u, v)): k.box(INNER, (x1 - x0, y1 - y0, .05), ((x0 + x1) / 2, (y0 + y1) / 2, z1 - .029), ch=.004)
            k.box(DARK, (b - a, v - u, .01), ((a + b) / 2, (u + v) / 2, z1 - .16), ch=0); [k.quad(DARK, *q) for q in (((a, u, z1 - .02), (b, u, z1 - .02), (b, u, z1 - .16), (a, u, z1 - .16)), ((a, v, z1 - .16), (b, v, z1 - .16), (b, v, z1 - .02), (a, v, z1 - .02)), ((a, u, z1 - .16), (a, v, z1 - .16), (a, v, z1 - .02), (a, u, z1 - .02)), ((b, u, z1 - .02), (b, v, z1 - .02), (b, v, z1 - .16), (b, u, z1 - .16)))]
            mx, my, mz = (a + b) / 2, u + .1, z1 - .085; k.tube(STEEL, [(mx + .055, v, mz), (mx + .055, my + .085, mz), (mx + .075, my + .062, mz), (mx + .095, my + .085, mz)], .0045, 4)         # hook
            with k.at((mx, my, mz), rot=(0, 0, -7)): k.lathe('M_k_enamel', [(0, -.052), (.034, -.052), (.041, -.044), (.043, .05), (.046, .054), (.041, .054), (.038, -.04), (0, -.04)], n=14); k.lathe('M_paint_blue', [(.0435, .049), (.0475, .055), (.0405, .055)], n=14); k.tube('M_k_enamel', [(.042, .032, 0), (.075, .03, 0), (.078, -.015, 0), (.042, -.03, 0)], .006, 5, fillet=.02, fn=3)
        else:
            k.box(INNER, (w, 1.52, .05), (c, .71, z1 - .029), ch=.008)
            with k.at((c, .95, z1 - .004)): k.slab(ORANGE, .5, .62, .012, ch=.004); k.box(STEEL, (.12, .03, .014), (-.14, 0, .016), ch=.004); [k.box(DARK, (.03, .09, .012), (.25, y, .01), ch=.003) for y in (-.2, .2)]; k.decal('service', (.02, .2, .0125), .045); k.decal('fuel', (.02, -.16, .0125), .09)
        k.box(ORANGE, (w, .118, .012), (c, .461, z1 + .0), ch=.004, hide='k')
        k.box(WHITE, (w, 1.0, z1 - z0 - .06), (c, .97, (z0 + z1) / 2 - .03), ch=.02, hide='f'); k.box(TEAL, (w, .84, z1 - z0 - .06), (c, .05, (z0 + z1) / 2 - .03), ch=.02, hide='ft')
        with k.at((s * 1.876, 1.2, -2.85), normal=(s, 0, 0)): pt.louvre(k, .7, .22, 3, fmat=GREY, fw=.03, t=.025, recess=.0)
        with k.at((c, 1.05, z0 - .001), normal=FWD): pt.hatch(k, .5, .6, GREY, .02, 4); k.decal('lift_point', (0, .2, .024), .05)
        with k.at((c, .2, z0 - .001), normal=FWD): pt.flood(k, .1, .05, visor=False)
        k.quad(GREY, *[(s * 1.13, y, z) for y, z in (((-.3, z1), (-.3, -3.95), (1.46, -3.95), (1.46, z1)) if s < 0 else ((-.3, -3.95), (-.3, z1), (1.46, z1), (1.46, -3.95)))][::1], g=.25)
    # inside
    k.quad(BLACK, (-1.05, -.3, -4.3), (1.05, -.3, -4.3), (1.05, .66, -4.3), (-1.05, .66, -4.3))
    k.quad(BLACK, (-1.1, -.24, z1), (1.1, -.24, z1), (1.0, -.24, -4.6), (-1.0, -.24, -4.6)); k.quad(GREY, (1.15, 0, z1 - .07), (-1.15, 0, z1 - .07), (-1.15, WY0, z1 - .07), (1.15, WY0, z1 - .07), g=.3)
    with k.at((0, .5, -4.16)):                                                      # panel with what is still lit on it
        k.box(BLACK, (1.7, .34, .34), (0, 0, 0), ch=.05); k.box(BLACK, (1.76, .03, .46), (0, .19, .02), ch=.012)
        for i, x in enumerate((-.62, -.4, .2, .38, .56)): k.cyl(DARK, .075, .02, (x, .02, .178), 'z', 12, .005); k.cyl('M_glow_amber' if i in (1, 3) else 'M_k_dial', .058, .004, (x, .02, .19), 'z', 12, 0, hide='a')
        for i in range(6): k.box('M_glow_amber' if i % 3 else 'M_glow_green', (.022, .014, .008), (-.2 + i * .05, .1, .174), ch=0)
        k.box('M_glow_green', (.2, .1, .006), (-.08, -.03, .174), ch=0)
    for x in (-.42, .42): seat(x, x < 0)
    k.box(ORANGE, (.3, .02, .22), (-.42, .13, -3.12), ch=.004, rot=(0, 14, 0)); k.box(WHITE, (.24, .004, .17), (-.42, .143, -3.12), ch=0, rot=(0, 14, 0))    # the papers on the empty seat
    k.box(STEEL, (.12, .34, .2), (0, -.05, -3.55), ch=.02); [k.tube(STEEL, [(x, .1, -3.55), (x, .27, -3.6)], .01, 5) for x in (-.03, .03)]; [k.cyl(RED if x < 0 else YEL, .02, .03, (x, .28, -3.603), 'y', 8, .005) for x in (-.03, .03)]
def seat(x, empty):
    k.box(CLOTH, (.5, .12, .48), (x, .06, -3.1), ch=.04); k.box(DARK, (.44, .22, .4), (x, -.11, -3.1), ch=.02)
    with k.at((x, .1, -2.86), rot=(9, 0, 0)): k.box(BLACK, (.5, .66, .05), (0, .34, .035), ch=.03); k.box(CLOTH, (.46, .62, .08), (0, .35, -.03), ch=.035); [k.box(DARK, (.03, .7, .03), (q, .36, .07), ch=.006) for q in (-.17, .17)]
    if empty: k.box(CLOTH, (.28, .14, .07), (x, .86, -2.72), ch=.03)

# ── Lark, from behind
def lark(root):
    x = .42; b = Kit(3, MAP); el = lambda c, r, n=12: [V((c[0] + r[0] * math.cos(TAU * i / n), c[1], c[2] + r[1] * math.sin(TAU * i / n))) for i in range(n)][::-1]
    b.loft(FLEECE, [el((x, .12, -3.12), (.17, .13)), el((x, .32, -3.08), (.175, .125)), el((x, .56, -3.05), (.2, .13)), el((x, .72, -3.04), (.215, .12)), el((x, .81, -3.045), (.17, .1)), el((x, .87, -3.05), (.085, .08)), el((x, .9, -3.055), (.065, .068))])
    b.loft('M_k_scarf', [el((x, .835, -3.05), (.11, .1), 10), el((x, .87, -3.05), (.115, .105), 10), el((x, .92, -3.055), (.098, .094), 10), el((x, .935, -3.055), (.07, .07), 10)])
    for s in (-1, 1):                                                               # one arm on the stick, the other on the fan levers
        h = (x - .05, .3, -3.62) if s > 0 else (.02, .33, -3.57); sh, e = (x + s * .2, .75, -3.05), (x + s * .27, .47, -3.18); b.tube(FLEECE, [sh, V(sh).lerp(V(e), .5) + V((s * .02, .01, .01)), e, V(e).lerp(V(h), .55), h], lambda t: lerp(.072, .042, t), 8); b.box('M_k_glove', (.07, .07, .1), (h[0], h[1], h[2] - .03), ch=.025)
        b.box(STRAP, (.045, .5, .008), (x + s * .1, .6, -2.925), ch=0, rot=(3, 0, s * -4)); b.tube('M_k_trousers', [(x + s * .1, .13, -3.12), (x + s * .12, .17, -3.52), (x + s * .12, -.2, -3.66)], .075, 7, fillet=.1, fn=3)
    b.tube(DARK, [(x - .04, -.2, -3.6), (x - .05, .3, -3.65)], .014, 5); b.node('LARK_body', parent=root)
    h = Kit(5, MAP)                                                                 # built round the neck joint. An old flying helmet: white shell, orange stripe, ear cups, a visor pushed up
    R = lambda y: math.sqrt(max(0, 1 - ((y - .165) / .15) ** 2)); hy = [.035, .06, .1, .15, .2, .25, .285, .306]; rg = [el((0, y, .005 if y > .06 else -.002), (max(.02, .128 * R(y)) + .004, max(.02, .15 * R(y)) + .004), 16) for y in hy]
    h.loft(SHELL, rg, capb=True); h.loft('M_k_scarf', [el((0, -.03, 0), (.06, .062), 10), el((0, .045, -.005), (.085, .09), 10)])
    st = [V((0, y, z)) for y, z in ((.05, .117), (.1, .143), (.15, .157), (.2, .153), (.25, .13), (.29, .09), (.314, .04), (.319, 0), (.314, -.05), (.29, -.09))]; h.add(ORANGE, [p + V((s * .026, 0, 0)) for p in st for s in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(len(st) - 1)])
    for s in (-1, 1): h.cyl(BLACK, .052, .05, (s * .132, .13, -.005), 'x', 14, .014); h.cyl(ORANGE, .032, .012, (s * .16, .13, -.005), 'x', 10, .004)
    h.tube(BLACK, [(.132, .1, -.02), (.13, .055, -.09), (.05, .045, -.15)], .006, 4, fillet=.03, fn=3); h.box(BLACK, (.2, .06, .03), (0, .235, -.145), ch=.014); h.box('M_k_skin', (.13, .12, .05), (0, .12, -.115), ch=.022)
    h.tube(BLACK, [(-.12, .09, .06), (-.13, 0, .1), (-.09, -.12, .12), (-.1, -.3, .14)], .007, 4, fillet=.05, fn=3)
    h.node('LARK_head', parent=root, xf=Matrix.Translation((x, .9, -3.06)))

# ── spars, nacelles, lamp
NAC = [(-3.14, 2.98, -2.95, .96), (3.14, 2.98, -2.95, .96), (-3.24, 3.02, 3.44, 1.06), (3.24, 3.02, 3.44, 1.06)]
def spars():
    for i in (0, 2):
        x, y, z, r = NAC[i + 1]; x1 = x - r - .16; sec = lambda px, c, t: [V((px, y, z - c)), V((px, y + t, z - c * .35)), V((px, y + t * .8, z + c * .5)), V((px, y, z + c)), V((px, y - t, z + c * .4)), V((px, y - t, z - c * .4))]
        k.loft(TEAL, [sec(-x1, .2, .075), sec(-1.3, .26, .095), sec(0, .28, .1), sec(1.3, .26, .095), sec(x1, .2, .075)], closed=True, capa=True, capb=True); y0 = 1.5 if i == 0 else RAIL - .01
        for s in (-1, 1):
            px = s * 1.935; k.box(YEL, (.085, y - y0 - .05, .085), (px, (y + y0) / 2, z), ch=.014, hide='bt'); k.box(DARK, (.12, .02, .12), (px, y0 + .01, z), ch=.004); pt.gusset(k, TEAL, (px, y - .08, z), (px - s * .34, y - .08, z), (px, y - .42, z), .02)
            k.cyl(DARK, .13, .24, (s * (x1 + .02), y, z), 'x', 12, .02); k.cyl(ORANGE, .16, .05, (s * (x1 - .1), y, z), 'x', 14, .012); k.tube(BLACK, [(px, y0 + .05, z + .055), (px + .01, y - .3, z + .06), (px + s * .1, y + .1, z + .06), (s * x1, y + .11, z + .05)], .017, 5, fillet=.1, fn=3)
            if i: k.tube(DARK, [(px, 2.5, z + .03), (s * .8, .9, 4.35)], .024, 6); k.tube(DARK, [(px, y0 + .06, z + .03), (s * .9, .6, 4.1)], .02, 5)
            else: k.tube(DARK, [(px, 2.5, z - .03), (s * 1.0, 1.5, -3.88)], .022, 6)
        k.decal('no_step', (0, y + .098, z), .08, normal=UP, up=FWD); k.decal('serial_3', (.75, y - .02, z + .262 if i == 0 else z - .27), .06, normal=(0, -.2, 1 if i == 0 else -1))
    y, z = NAC[0][1:3]; k.box(DARK, (.06, .16, .06), (0, y - .15, z + .05), ch=.01)
    with k.at((0, y - .3, z + .16), normal=(0, -.72, .69)): pt.flood(k, .13, .16, visor=True); pt.lamp_yoke(k, .13)
    with k.at((-.5, y + .08, z)): pt.beacon(k, .045, .09)
    with k.at((.9, y + .08, z)): pt.whip(k, 1.3, .008, lean=(0, .5))
def nacelle(i, root):
    x, y, z, r = NAC[i]; s = 1 if x > 0 else -1; n = Kit(i, MAP); h = .56; q = 24
    pt.shroud(n, r, h, WHITE, .13, DARK, q, .085, lipmat=ORANGE, flare=.05); n.lathe(TEAL, [(r + .09, -h * .3), (r + .09, -.02)], n=q); n.cyl(DARK, .15, .2, (-s * (r + .12), 0, 0), 'x', 12, .02)
    for e in (-h * .32, 0): n.lathe(DARK, [(r + .088, e - .018), (r + .106, e - .01, 1), (r + .106, e + .01, 1), (r + .088, e + .018)], n=q)
    n.lathe(DARK, [(0, -.34), (.12, -.31), (.2, -.19), (.21, -.06), (.21, .02)], n=12)
    for a in range(5):
        t = TAU * a / 5 + .3; c, e = math.cos(t), math.sin(t); p = lambda rr, sg, yy: (c * rr + sg * e * -.012, yy, e * rr + sg * c * .012); n.add(DARK, [p(.17, 1, -.22), p(.17, -1, -.22), p(r, 1, -.22), p(r, -1, -.22), p(.17, 1, -.05), p(.17, -1, -.05), p(r, 1, -.09), p(r, -1, -.09)], [[0, 2, 6, 4][::-1], [1, 3, 7, 5], [4, 6, 7, 5][::-1], [0, 1, 3, 2][::-1]])
    with n.at((s * (r + .085), -.06, 0), normal=(s, 0, 0)): n.box(DARK, (.44, .26, .1), (0, 0, .035), ch=.03, hide='k'); n.decal('lbl_pinch', (0, -.01, .0875), .14); n.box('M_glow_amber' if s < 0 else 'M_glow_green', (.09, .036, .03), (0, .15, .04), ch=.006)
    n.decal('leak_oil_1' if i % 2 else 'leak_rust_1', (0, -.12, r + .1), .36, .26); node = n.node(f'NACELLE_{i + 1}', parent=root, xf=Matrix.Translation((x, y, z)))
    f = Kit(i + 9, MAP); pt.rotor(f, r - .015, .2, 6, 24, .38, DARK, ORANGE, t=.012, hub_h=.18, st=2); f.node(f'FAN_{i + 1}', parent=node, xf=Matrix.Translation((x, y + .05, z)))

# ── what rides behind the plate: a rack over the tail with the ammunition and the medicine, lashed down
def rack():
    y, a, b = .9, 3.53, 4.02
    for z in (a, b): k.box(DARK, (3.3, .04, .04), (0, y - .02, z), ch=.006)
    for x in cuts(-1.63, 1.63, .27): k.box(DARK, (.03, .03, b - a), (x, y - .02, (a + b) / 2), ch=0, hide='kfb')
    for s in (-1, 1): k.tube(DARK, [(s * 1.5, y - .04, b - .02), (s * .95, .35, 3.75)], .02, 5); k.tube(YEL, [(s * 1.65, y, a + .02), (s * 1.65, y + .2, a + .02), (s * 1.65, y + .2, b - .02), (s * 1.65, y, b - .02)], .014, 5, fillet=.05, fn=3)
    with k.at((1.18, y, 3.78)):                                                     # ammunition, its lid thrown back
        for q in (((.72, .3, .02), (0, .15, -.19)), ((.72, .3, .02), (0, .15, .19)), ((.02, .3, .36), (-.35, .15, 0)), ((.02, .3, .36), (.35, .15, 0))): k.box(OLIVE, *q, ch=.006)
        k.box(DARK, (.68, .02, .36), (0, .19, 0), ch=0); k.box(OLIVE, (.72, .4, .03), (0, .46, .27), ch=.008, rot=(18, 0, 0)); [k.cyl('M_brass', .021, .1, (-.29 + .058 * i, .235, -.13 + .058 * j), 'y', 6, 0, r2=.017, hide='a') for i in range(11) for j in range(5) if (i * 7 + j * 3) % 11 > 1]
        k.decal('explosive', (0, .44, .249), .09, normal=(0, .3, -1)); k.decal('explosive', (0, .15, -.201), .1, normal=FWD); lash(.2, .36, .3, .2); lash(-.24, .36, .3, .2)
    with k.at((-1.18, y, 3.78)):                                                    # medicine
        k.box('M_k_enamel', (.56, .36, .34), (0, .18, 0), ch=.03); k.box(DARK, (.57, .012, .35), (0, .27, 0), ch=0); k.box(STEEL, (.09, .05, .02), (0, .27, -.175), ch=.005)
        for sz in ((.18, .06), (.06, .18)): k.box(RED, (sz[0], sz[1], .008), (.15, .13, -.171), ch=0); k.box(RED, (sz[0], .008, sz[1]), (0, .361, 0), ch=0)
        lash(-.12, .36, .36, .18); lash(.24, .36, .36, .18)
    with k.at((0, y, 3.8)): k.cyl(CLOTH, .13, .9, (0, .13, 0), 'x', 10, .03); [k.box(STRAP, (.04, .275, .275), (x, .135, 0), ch=.05) for x in (-.28, .28)]      # a tarpaulin, rolled
    k.tube(ORANGE, [(.62 + .13 * math.cos(a), y + .012 + .009 * j, 3.78 + .13 * math.sin(a)) for j, a in enumerate(TAU * i / 9 for i in range(22))], .014, 5)
def lash(x, d, h, z):
    for q in (((.04, .008, 2 * z + .02), (x, h + .008, 0)), ((.04, h + .01, .008), (x, h / 2, -z - .006)), ((.04, h + .01, .008), (x, h / 2, z + .006))): k.box(STRAP, *q, ch=0)
    k.box(STEEL, (.055, .08, .02), (x, h * .6, -z - .018), ch=.005)

boat(); deck(); rails(); cabin(); spars(); rack(); print('[skiff_deck] hull', k.tris())
root = k.node('hull'); gates(root); lark(root)
for i in range(4): nacelle(i, root)
h = Kit(remap=MAP); h.tube(DARK, [(0, 0, 0), (0, -.34, 0)], .014, 5); h.box(YEL, (.12, .14, .08), (0, -.38, 0), ch=.02); h.tube(STEEL, [(0, -.44, 0), (0, -.5, 0), (.07, -.56, 0), (.03, -.64, 0), (-.05, -.62, 0), (-.07, -.55, 0)], .02, 6, fillet=.03, fn=2); h.node('SWING_hook', parent=root, xf=Matrix.Translation((0, -.42, .45)))
hp.empty('lamp', at=(0, NAC[0][1] - .3, NAC[0][2] + .18), parent=root); hp.empty('pilot_eye', at=(.42, 1.05, -3.15), parent=root)
hv.finish('convoy/skiff_deck.glb', ao=6 if DRAFT else 48, distance=1.2)
