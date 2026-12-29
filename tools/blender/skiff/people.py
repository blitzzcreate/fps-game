"""The people of Basin Nine, for the last scene of part seven (src/convoy/skiffart.js): eight bodies, about 1.5k triangles each, in their own clothes.
Every body is a node named after it, standing on y 0 at its own origin, looking towards -Z, with a child node <name>_head whose origin is the joint of the neck (extras: chin, the height of the chin above the joint, and size, the scale of the head).
Materials are only names for parts: M_p_skin, _face (the front of the head: eyes, brows and mouth are drawn by the shader), _hair, _top, _coat, _legs, _shoes, _hat, _scarf, _white, _wood, _tin. The game gives every person their own colours.
Run: tools/blender/run.sh tools/blender/skiff/people.py [draft] [preview.png]"""
import math, os, random, sys
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../heavy')))
import hp_lib as hp, hv
from hv import *
DRAFT = 'draft' in sys.argv; hp.reset(9)
SKIN, FACE, HAIR, TOP, COAT, LEGS, SHOES, HAT, SCARF, APRON, WOOD, TIN = (f'M_p_{n}' for n in ('skin', 'face', 'hair', 'top', 'coat', 'legs', 'shoes', 'hat', 'scarf', 'white', 'wood', 'tin'))

# Loops here run clockwise seen from above, so skins over them are turned round; pass flipn=False for the few that run the other way.
_loft = Kit.loft
def _turned(s, mat, rings, closed=True, capa=False, capb=False, g=0.0, wear=None, flipn=True): return _loft(s, mat, rings, closed, capa, capb, g, wear, flipn)
Kit.loft = _turned

# ── loops of points. Angle 0 looks to -z, grows towards +x
def loop(y, rx, rz, cx=0, cz=0, n=14, a0=0, a1=360, fold=0, k=0, ph=0, tilt=0):
    """Ellipse at height y; a0..a1 leaves a gap in it (an open coat). fold: depth of k pleats. tilt: how much the front hangs lower."""
    full = a1 - a0 >= 360; out = []
    for i in range(n if full else n + 1): a = math.radians(a0 + (a1 - a0) * i / n); q = 1 + fold * math.sin(a * k + ph); out.append(V((cx + rx * q * math.sin(a), y - tilt * math.cos(a), cz - rz * q * math.cos(a))))
    return out
def cloth(b, mat, rings, closed=True, capa=False, capb=False): b.loft(mat, rings, closed=closed, capa=capa, capb=capb)
def limb(b, mat, pts, rs, n=8, fil=.06, caps=False):
    """Sleeve or trouser leg: radii rs at even steps along the way, by metres. A sleeve begins a little inside the shoulder and narrower, so that the shoulder slopes."""
    pts = [V(p) for p in pts]; path = hp.fillet_path(pts, fil, 2); q = [path[0]]
    for p in path[1:]: q += [q[-1].lerp(p, .5), p] if (p - q[-1]).length > .22 else [p]
    d = [0.0]; [d.append(d[-1] + (y - x).length) for x, y in zip(q, q[1:])]; r = [(lambda u: lerp(rs[int(u)], rs[min(len(rs) - 1, int(u) + 1)], u - int(u)))(t / d[-1] * (len(rs) - 1)) for t in d]
    if mat != LEGS and len(pts) > 2: k = rs[0]; q = [q[0] + V((-math.copysign(k * .95, pts[0].x), k * .22, 0))] + q; r = [k * .66] + r
    b.tube(mat, q, lambda t: r[round(t * (len(q) - 1))], n, caps=caps)
def hand(b, at, d, palm, s=1.0, thumb=1):
    """A relaxed hand: at the wrist, fingers towards d, the back of it away from `palm`."""
    with b.at(mat=frame(at, d, V(palm))):
        w = lambda z, x, y, cy=0: [V((x * s * math.cos(TAU * i / 6), y * s * math.sin(TAU * i / 6) + cy * s, z * s)) for i in range(6)]; b.loft(SKIN, [w(-.02, .024, .02), w(.055, .041, .016, .002), w(.12, .037, .013, .012), w(.158, .024, .011, .026)], capb=True, flipn=False); b.tube(SKIN, [(thumb * .028 * s, .004, .02 * s), (thumb * .056 * s, .012 * s, .06 * s), (thumb * .055 * s, .022 * s, .1 * s)], lambda t: lerp(.014, .009, t) * s, 4)
def shoe(b, x, z, yaw=0, s=1.0, high=False):
    with b.at((x, 0, z), rot=(0, yaw, 0)):
        o = lambda y, w, f, r, c=0: [V((w * s * math.sin(TAU * i / 8), y * s, (c - (f if math.cos(TAU * i / 8) > 0 else r) * math.cos(TAU * i / 8)) * s)) for i in range(8)]; b.loft(SHOES, [o(0, .046, .19, .075), o(.022, .05, .195, .08), o(.055, .045, .165, .078), o(.09, .04, .06, .066, 0), o(.16 if high else .12, .043, .05, .058)])

# ── the head
COLS = [0, 9, 21, 37, 58, 94, 138, 180]; ANG = COLS + [360 - a for a in reversed(COLS[1:-1])]; NC = len(ANG)
ROWS = [(-.045, .054, .046, .062), (-.012, .051, .058, .064), (.0, .040, .080, .058), (.014, .052, .0885, .062), (.044, .064, .087, .075), (.055, .0665, .087, .079), (.069, .069, .0865, .084), (.083, .0715, .086, .088), (.103, .0735, .0835, .092), (.121, .0745, .082, .095), (.140, .076, .088, .097), (.165, .0765, .0865, .099), (.196, .069, .074, .091), (.218, .050, .052, .069), (.230, .023, .024, .034)]
BUMP = {(.014, 0): .003, (.014, 9): .002, (.044, 0): .0035, (.044, 9): .003, (.055, 0): .003, (.055, 9): .0025, (.069, 0): .013, (.069, 9): .006, (.083, 0): .024, (.083, 9): .009, (.103, 0): .016, (.103, 9): .003, (.121, 0): .009, (.121, 9): -.001, (.121, 21): -.0075, (.121, 37): -.003, (.103, 21): .001, (.103, 37): .002, (.140, 9): .002, (.140, 21): .0025}
def head_at(y, a, grow=0.0, soft=False):
    """Point of the head at a height above the chin and an angle."""
    y = min(max(y, ROWS[0][0]), ROWS[-1][0]); j = next(i for i in range(len(ROWS) - 1) if y <= ROWS[i + 1][0] + 1e-9); p, q = ROWS[j], ROWS[j + 1]; t = (y - p[0]) / (q[0] - p[0]); w, f, b = (lerp(p[i], q[i], t) for i in (1, 2, 3)); r = math.radians(a); c, s = math.cos(r), math.sin(r); g = 0
    if not soft: k = min(a, 360 - a); g = lerp(BUMP.get((p[0], k), 0), BUMP.get((q[0], k), 0), t)
    fr = f if c > 0 else b; sx = abs(s) ** .92 * (1 if s > 0 else -1); return V(((w + grow) * sx, y, -(fr + grow + g) * (abs(c) ** .95) * (1 if c > 0 else -1)))
def head(h, chin, size=1.0, beard=0, wide=1.0):
    with h.at((0, chin, -.012)):
        with h.at(mat=Matrix.Diagonal((size * wide, size, size, 1))):
            rows = [[head_at(r[0], a) for a in ANG] for r in ROWS]
            for i in range(NC):
                m = FACE if ANG[i] < 58 or ANG[i] >= 302 else SKIN; h.add(m, [p for r in rows for p in (r[i], r[(i + 1) % NC])], [[2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1] for j in range(len(rows) - 1)])
            h.add(SKIN, rows[-1] + [V((0, .234, .004))], [[(i + 1) % NC, i, NC] for i in range(NC)])
            for s in (-1, 1): e = [V((s * .0725, y, z)) for y, z in ((.082, .012), (.1, .002), (.128, .004), (.13, .026), (.108, .032))]; h.add(SKIN, e + [V((s * .089, .11, .022))], [([i, (i + 1) % 5, 5] if s < 0 else [(i + 1) % 5, i, 5]) for i in range(5)])
def hair(h, chin, size=1.0, front=.172, side=.115, back=.045, thick=.010, top=.012, mat=HAIR, step=6, wide=1.0, n=1):
    """A cap of hair: its edge runs at `front` over the brow, `side` before the ears, `back` in the neck."""
    with h.at((0, chin, -.012)):
        with h.at(mat=Matrix.Diagonal((size * wide, size, size, 1))):
            edge = lambda a: (lambda k: lerp(front, side, min(1, max(0, (k - 25) / 33))) if k < 70 else lerp(side, back, min(1, (k - 70) / 60)))(min(a, 360 - a)); R = []
            for t in range(step + 1):
                u = t / step; r = []
                for a in ANG: y = lerp(edge(a), .2295, u); g = (0 if t == 0 else thick + top * u) + .0025 * math.sin(a * .21 + t * 2.1); p = head_at(y, a, max(-.002, g), True); p.y += top * u ** 3; r.append(p)
                R.append(r)
            h.loft(mat, R); h.add(mat, R[-1] + [V((0, .234 + top, .004))], [[(i + 1) % NC, i, NC] for i in range(NC)])
def flatcap(h, chin, size=1.0, mat=HAT):
    with h.at((0, chin, -.012)):
        with h.at(mat=Matrix.Diagonal((size, size, size, 1))):
            q = lambda y, x, f, b, d=0: [V((x * math.sin(TAU * i / 12), y - d * math.cos(TAU * i / 12), -(f if math.cos(TAU * i / 12) > 0 else b) * math.cos(TAU * i / 12))) for i in range(12)]; h.loft(mat, [q(.172, .083, .095, .106, .004), q(.186, .089, .101, .111, .004), q(.214, .1, .125, .118, .012), q(.238, .084, .1, .1, .008), q(.249, .04, .05, .05, .002)], capb=True)
            v = [V((.082 * math.sin(math.radians(a)), .178, -.096 * math.cos(math.radians(a)) + .002)) for a in range(-60, 61, 30)]; w = [V((.074 * math.sin(math.radians(a)), .160, -.150 * math.cos(math.radians(a)) + .010)) for a in range(-60, 61, 30)]; m = len(v); h.add(mat, v + w, [[i, m + i, m + i + 1, i + 1][::-1] for i in range(m - 1)]); h.add(mat, [p - V((0, .006, 0)) for p in v + w], [[i, m + i, m + i + 1, i + 1] for i in range(m - 1)])
def brim(h, chin, size=1.0, mat=HAT):
    """A soft hat with a brim."""
    with h.at((0, chin, -.012)):
        with h.at(mat=Matrix.Diagonal((size, size, size, 1))):
            q = lambda y, x, z, d=0: [V((x * math.sin(TAU * i / 12), y + d * math.cos(TAU * i / 6), -z * math.cos(TAU * i / 12))) for i in range(12)]; h.loft(mat, [q(.176, .082, .1), q(.170, .135, .158, .010), q(.174, .137, .16, .010), q(.186, .087, .104), q(.27, .078, .094), q(.284, .062, .078, .006), q(.274, .03, .05)], capb=True); h.loft(SCARF, [q(.187, .0885, .1055), q(.209, .087, .1035)])
def neck(b, y, r=.056, z=.0): b.loft(SKIN, [loop(y - .07, r * 1.25, r * 1.2, 0, z + .01, 10), loop(y - .02, r, r * 1.02, 0, z + .002, 10), loop(y + .05, r * .95, r * 1.0, 0, z - .005, 10)])

NODES = []
def person(name, build, joint, chin, size=1.0):
    """build(b, h): draws the body into b and the head into h (origin: the joint)."""
    b, h = Kit(11), Kit(12); build(b, h); T = b.tris() + h.tris(); x = len(NODES) * 2.6; NODES.append(name); n = b.node(name, xf=Matrix.Translation((x, 0, 0))); h.node(name + '_head', parent=n, xf=Matrix.Translation((x + joint[0], joint[1], joint[2])), extras={'chin': chin, 'size': size}); print(f'[people] {name}: {T} triangles')

def torso(b, mat, hip=.93, w=1.0, d=1.0, belly=0.0, n=14, sh=1.0, low=None):
    y = hip; R = [(low, .184 * w, .134 * d) if low is not None and low < y - .04 else (low or y, .150 * w, .104 * d), (y + .05, (.188 if low is not None and low < y - .04 else .158) * w, (.137 if low is not None and low < y - .04 else .114) * d + belly * .6), (y + .17, .160 * w, .113 * d + belly), (y + .29, .176 * w, .122 * d + belly * .5), (y + .39, .189 * w * sh, .121 * d), (y + .455, .178 * w * sh, .108 * d), (y + .505, .118 * w, .088 * d), (y + .535, .068, .070)]
    b.loft(mat, [loop(q[0], q[1], q[2], 0, -belly * .4 if 0 < i < 4 else (.006 if i > 5 else 0), n) for i, q in enumerate(R)])
def trousers(b, hip=.93, x=.09, feet=((-.12, .03, -8), (.13, -.05, 12)), mat=LEGS, r=(.092, .083, .066, .062, .058, .060), s=1.0):
    for i, (fx, fz, yaw) in enumerate(feet): sx = -1 if i == 0 else 1; limb(b, mat, [(sx * x * s, hip + .01, 0), (sx * x * s + (fx - sx * x * s) * .5, hip * .53, -.022 + fz * .5), (fx, .055 * s, fz + .012)], [q * s for q in r], 8, .12); shoe(b, fx, fz, yaw, s)
    b.loft(mat, [loop(hip - .085, .10 * s, .085 * s, 0, 0, 12), loop(hip - .04, .170 * s, .122 * s, 0, 0, 12), loop(hip + .055, .170 * s, .124 * s, 0, 0, 12)], capa=True)

# ── eight of them
def man(b, h):                                                                     # shirt sleeves, waistcoat, hands in his pockets
    trousers(b); torso(b, TOP); b.loft(COAT, [loop(y, rx, rz, 0, 0, 13, a0, 360 - a0) for y, rx, rz, a0 in ((.905, .186, .140, 6), (1.0, .178, .132, 3), (1.12, .173, .128, 3), (1.23, .187, .134, 9), (1.32, .196, .131, 20), (1.40, .170, .113, 32), (1.435, .115, .094, 44))], closed=False); neck(b, 1.485)
    for s in (-1, 1): limb(b, TOP, [(s * .165, 1.385, .004), (s * .262, 1.13, .055), (s * .205, .925, -.035)], [.066, .060, .053, .050, .047, .046], 8); b.tube(SKIN, [(s * .212, .945, -.022), (s * .188, .875, -.06)], .032, 6)
    head(h, .043); hair(h, .043, front=.18, side=.1, back=.035, step=4, thick=.006, top=.004); flatcap(h, .043)
def woman(b, h):                                                                   # a long skirt, a shawl held shut
    for x, z, a in ((-.075, -.02, -6), (.08, .02, 10)): shoe(b, x, z, a, .92, True)
    b.loft(LEGS, [loop(y, rx, rz, cx, 0, 18, fold=f, k=9, ph=.7) for y, rx, rz, f, cx in ((.075, .238, .215, .075, .012), (.3, .213, .192, .06, .010), (.55, .188, .163, .04, .008), (.78, .176, .137, .015, .004), (.90, .158, .118, 0, 0), (1.0, .132, .100, 0, 0))]); torso(b, TOP, .90, .90, .92, n=12, sh=.94, low=.96); neck(b, 1.42, .049)
    b.loft(SCARF, [loop(y, rx, rz, 0, z, 16, fold=f, k=5, ph=1, tilt=t) for y, rx, rz, z, f, t in ((.985, .268, .182, .012, .05, .075), (1.07, .255, .182, .004, .04, .05), (1.18, .238, .176, 0, .025, .02), (1.29, .212, .152, 0, .01, 0), (1.365, .165, .118, .004, 0, -.01), (1.42, .092, .092, .008, 0, -.022), (1.445, .076, .082, .010, 0, -.026))]); b.loft(SCARF, [loop(.985, .262, .176, 0, .012, 16, fold=.05, k=5, ph=1, tilt=.075)[::-1], loop(1.1, .2, .13, 0, 0, 16)[::-1]])
    for s, y, z in ((-1, 1.13, -.196), (1, 1.085, -.202)): limb(b, TOP, [(s * .20, 1.0, -.08), (s * .06, y, z)], [.044, .038, .034], 7, 0); hand(b, (s * .055, y, z), (-s, .30, .02), (0, 0, 1), .88, 1)
    head(h, .040, .95, wide=.97); hair(h, .040, .95, front=.166, side=.09, back=.06, thick=.014, top=.012, step=5); b_ = [V((0, .15, .118))]; h.loft(HAIR, [[b_[0] + V((r * math.cos(TAU * i / 9), r * math.sin(TAU * i / 9), z)) for i in range(9)] for r, z in ((.03, -.015), (.046, .005), (.044, .03), (.02, .05))], capb=True, flipn=False)
def elder(b, h):                                                                   # a long coat, a stick, a hat he has had for years
    trousers(b, .88, feet=((-.11, .03, -14), (.12, -.02, 16)), r=(.088, .08, .066, .064, .062, .064)); torso(b, TOP, .88, .98, 1, .02, n=9)
    b.loft(COAT, [loop(y, rx, rz, 0, z, 12, a0, 360 - a0, fold=f, k=6, ph=.4) for y, rx, rz, z, a0, f in ((.40, .232, .195, .02, 20, .035), (.62, .214, .175, .016, 12, .025), (.86, .197, .150, .008, 5, .01), (1.02, .190, .146, 0, 4, 0), (1.18, .200, .147, .004, 10, 0), (1.29, .205, .138, .012, 20, 0), (1.36, .168, .115, .02, 32, 0), (1.40, .092, .092, .022, 46, 0))], closed=False)
    b.loft(COAT, [loop(y, rx, rz, 0, .02, 9, 38, 322) for y, rx, rz in ((1.375, .115, .112), (1.42, .085, .092), (1.385, .1, .1))], closed=False); neck(b, 1.42, .052, .012); b.loft(SCARF, [loop(1.375, .088, .088, 0, .008, 10), loop(1.405, .083, .086, 0, .006, 10), loop(1.43, .062, .07, 0, .006, 10)])
    limb(b, COAT, [(-.172, 1.32, .014), (-.262, 1.06, .05), (-.235, .85, -.09)], [.072, .066, .060, .058, .058, .060], 8); hand(b, (-.235, .855, -.09), (.05, -1, -.12), (1, 0, 0), 1, -1); limb(b, COAT, [(.172, 1.32, .014), (.268, 1.06, .02), (.225, .98, -.2)], [.072, .066, .060, .058, .058, .060], 8); hand(b, (.228, .975, -.2), (-.1, -.4, -1), (0, -1, 0), 1, -1)
    b.tube(WOOD, [(.215, 0, -.315), (.215, .9, -.29), (.215, .945, -.27), (.215, .94, -.225), (.215, .915, -.2)], .011, 6); head(h, .036, 1.0); hair(h, .036, front=.19, side=.1, back=.03, step=4, thick=.006, top=.0); brim(h, .036)
    with h.at((0, .036, -.012)): h.add(HAIR, [head_at(y, a, g, True) for y, g in ((.046, .012), (.054, .019), (.066, .006)) for a in (330, 344, 360, 16, 30)], [[5 * j + i, 5 * j + i + 5, 5 * j + i + 6, 5 * j + i + 1] for j in range(2) for i in range(4)])          # a moustache
def bearer(b, h):                                                                  # both hands on the ankles of whoever sits on her shoulders
    trousers(b, .92, feet=((-.13, 0, -10), (.13, -.01, 10))); torso(b, COAT, .92, .98, 1.0, low=.84); neck(b, 1.47, .052); b.loft(COAT, [loop(1.425, .092, .09, 0, .004, 12), loop(1.47, .074, .08, 0, .004, 12), loop(1.45, .06, .066, 0, .004, 12)])
    for s in (-1, 1): limb(b, COAT, [(s * .165, 1.365, .004), (s * .262, 1.155, -.075), (s * .125, 1.235, -.205)], [.064, .059, .053, .049, .046, .045], 8); hand(b, (s * .13, 1.232, -.2), (-s * .75, .62, -.25), (0, .2, 1), .95, 1)
    head(h, .042, .97); hair(h, .042, .97, front=.17, side=.07, back=.0, thick=.013, top=.012, step=6)
def rider(b, h):                                                                   # sits: the origin is where the neck of the other one meets the shoulders, y 0 the seat
    for s in (-1, 1): limb(b, LEGS, [(s * .055, .06, .035), (s * .115, .045, -.135), (s * .115, -.19, -.165)], [.058, .052, .043, .040, .038], 7, .05); b.tube(SKIN, [(s * .115, -.16, -.163), (s * .114, -.225, -.168)], .027, 6);
    with b.at((0, -.285, 0)):
        for s in (-1, 1): shoe(b, s * .114, -.165, s * -6, .62, True)
    b.loft(LEGS, [loop(.0, .07, .06, 0, .03, 10), loop(.03, .105, .085, 0, .03, 10), loop(.10, .103, .083, 0, .028, 10)], capa=True); b.loft(TOP, [loop(y, rx, rz, 0, z, 12) for y, rx, rz, z in ((.075, .113, .092, .028), (.18, .106, .083, .02), (.27, .115, .083, .012), (.335, .118, .078, .008), (.37, .085, .062, .008), (.39, .046, .046, .006))]); neck(b, .425, .036, .004)
    limb(b, TOP, [(-.105, .325, .008), (-.165, .19, -.05), (-.07, .13, -.15)], [.042, .038, .033, .030, .029], 7, .04); hand(b, (-.07, .13, -.15), (.6, -.25, -.7), (0, -1, 0), .62, -1); limb(b, TOP, [(.105, .325, .008), (.225, .40, -.055), (.262, .565, -.105)], [.042, .038, .033, .030, .029], 7, .04); hand(b, (.262, .56, -.105), (.12, 1, -.22), (0, 0, -1), .62, -1)    # points up, with the whole hand
    head(h, .030, .84, wide=1.05); hair(h, .030, .84, front=.17, side=.085, back=.03, thick=.014, top=.014, step=5, wide=1.05); b.loft(SCARF, [loop(.365, .068, .066, 0, .004, 10), loop(.39, .066, .064, 0, .002, 10), loop(.412, .046, .048, 0, .002, 10)])
def server(b, h):                                                                  # an apron, sleeves rolled up, a tray with four mugs and what is left of a loaf
    trousers(b, .91, feet=((-.11, -.03, -8), (.11, .05, 8))); torso(b, TOP, .91, 1.02, 1.04, .02, n=11); neck(b, 1.465, .052); A = [loop(y, rx, rz, 0, z, 10, -w, w, fold=f, k=7) for y, rx, rz, z, w, f in ((.42, .215, .185, .0, 72, .02), (.65, .195, .165, 0, 76, .015), (.88, .182, .146, -.004, 82, 0), (.99, .176, .146, -.008, 86, 0), (1.10, .172, .143, -.008, 52, 0), (1.24, .185, .137, -.004, 40, 0), (1.31, .19, .131, 0, 34, 0))]; b.loft(APRON, A, closed=False); b.loft(APRON, [[p + V((0, 0, .003)) for p in r][::-1] for r in A[:3]], closed=False)
    b.loft(APRON, [loop(.965, .179, .146, 0, -.006, 14), loop(1.0, .178, .146, 0, -.006, 14)])
    for s in (-1, 1): limb(b, TOP, [(s * .172, 1.36, .004), (s * .245, 1.12, .03), (s * .225, 1.065, -.10)], [.067, .062, .056, .055, .058], 8); b.tube(SKIN, [(s * .236, 1.08, -.07), (s * .205, 1.05, -.27)], lambda t: lerp(.040, .029, t), 7); hand(b, (s * .205, 1.048, -.262), (-s * .35, -.06, -1), (0, 1, 0), 1, s)
    with b.at((0, 1.082, -.40)):
        b.box(WOOD, (.50, .014, .32), (0, 0, 0), ch=0); [b.box(WOOD, q, c, ch=0) for q, c in (((.50, .034, .012), (0, .014, -.155)), ((.50, .034, .012), (0, .014, .155)), ((.012, .034, .30), (-.245, .014, 0)), ((.012, .034, .30), (.245, .014, 0)))]
        for x, z in ((-.16, -.06), (-.05, .05), (.02, -.08)): b.lathe(TIN, [(.032, .008), (.036, .085), (.031, .085), (.029, .03), (0, .03)], (x, 0, z), n=7); b.tube(TIN, [(x + .034, .07, z), (x + .058, .06, z), (x + .054, .03, z), (x + .033, .024, z)], .005, 3)
        b.loft(SCARF, [[V((.15 + x_ , .008 + .062 * math.sin(math.pi * i / 6) * k_, -.0 + .06 * math.cos(math.pi * i / 6) * k_)) for i in range(7)] for x_, k_ in ((-.075, .3), (-.055, .9), (.01, 1.0), (.055, .85), (.072, .3))], closed=False, flipn=True)
    head(h, .043, 1.02, wide=1.04); hair(h, .043, 1.02, front=.185, side=.12, back=.05, thick=.006, top=.006, step=4, wide=1.04)
def worker(b, h):                                                                  # overalls, a jersey, one hand up against the light
    trousers(b, .91, .085, feet=((-.13, .06, -14), (.10, -.07, 6)), r=(.094, .086, .072, .070, .068, .071)); torso(b, TOP, .91, .93, .95, sh=.96); neck(b, 1.445, .048); b.loft(LEGS, [loop(y, rx, rz, 0, 0, 14) for y, rx, rz in ((.93, .172, .126), (1.03, .167, .123), (1.045, .163, .12))]); b.loft(LEGS, [loop(y, .176, rz, 0, 0, 6, -w, w) for y, rz, w in ((1.035, .125, 46), (1.17, .128, 40), (1.28, .126, 32))], closed=False)
    for s in (-1, 1): b.tube(LEGS, [(s * .075, 1.27, -.122), (s * .092, 1.375, -.098), (s * .098, 1.425, -.012), (s * .085, 1.37, .108), (s * .05, 1.06, .122)], .016, 4)
    limb(b, TOP, [(-.155, 1.345, .004), (-.215, 1.10, .035), (-.205, .885, -.02)], [.060, .055, .049, .045, .042, .041], 8); hand(b, (-.205, .885, -.02), (.04, -1, -.1), (1, 0, 0), .93, -1); limb(b, TOP, [(.155, 1.345, .004), (.335, 1.31, -.14), (.17, 1.60, -.175)], [.060, .055, .049, .045, .042, .041], 8); hand(b, (.175, 1.592, -.175), (-.88, .22, -.08), (0, -.45, 1), .93, 1)
    head(h, .040, .96, wide=.98); hair(h, .040, .96, front=.17, side=.088, back=.05, thick=.011, top=.010, step=5); h.loft(HAIR, [loop(y, r, r * .9, 0, z, 8) for y, r, z in ((-.13, .008, .125), (-.08, .021, .128), (.0, .026, .122), (.07, .025, .112), (.115, .016, .09))])           # a plait down her back
def girl(b, h):                                                                    # about eight, in a dress that was let down once
    s_ = .7
    for x, z, a in ((-.06, .01, -4), (.065, -.02, 14)): shoe(b, x, z, a, .7, True); b.tube(APRON, [(x, .09, z + .004), (x, .27, z + .002)], lambda t: lerp(.032, .038, t), 7, caps=False); b.tube(SKIN, [(x, .26, z + .002), (x * .95, .45, 0)], lambda t: lerp(.036, .046, t), 7, caps=False)
    b.loft(COAT, [loop(y, rx, rz, 0, 0, 16, fold=f, k=8) for y, rx, rz, f in ((.36, .185, .17, .07), (.50, .162, .142, .045), (.64, .128, .105, .01), (.70, .112, .09, 0), (.80, .113, .088, 0), (.89, .122, .086, 0), (.94, .105, .072, 0), (.968, .055, .052, 0))]); b.loft(COAT, [loop(.36, .183, .168, 0, 0, 16, fold=.07, k=8)[::-1], loop(.5, .1, .09, 0, 0, 16)[::-1]]); neck(b, 1.0, .038); b.loft(APRON, [loop(.945, .085, .075, 0, 0, 12), loop(.965, .062, .06, 0, 0, 12)])
    limb(b, COAT, [(-.105, .905, .002), (-.15, .74, .02), (-.135, .60, -.02)], [.045, .042, .036, .033, .032], 7, .05); hand(b, (-.135, .60, -.02), (.06, -1, -.1), (1, 0, 0), .66, -1); limb(b, COAT, [(.105, .905, .002), (.17, .77, -.01), (.19, .66, -.1)], [.045, .042, .036, .033, .032], 7, .05); hand(b, (.19, .66, -.1), (.1, -.5, -.8), (0, -1, 0), .66, -1)
    head(h, .032, .88, wide=1.04); hair(h, .032, .88, front=.165, side=.075, back=.015, thick=.013, top=.013, step=6, wide=1.04)
    for s in (-1, 1): h.loft(HAIR, [loop(y, r, r, s * x, .03, 7) for y, r, x in ((-.06, .006, .092), (-.03, .017, .094), (.02, .021, .09), (.06, .017, .078), (.09, .010, .066))]); h.cyl(SCARF, .02, .012, (s * .08, .055, .03), 'y', 7, 0)

person('man', man, (0, 1.455, .004), .043); person('woman', woman, (0, 1.392, .004), .040, .95); person('elder', elder, (0, 1.39, .012), .036); person('bearer', bearer, (0, 1.44, .004), .042, .97)
person('rider', rider, (0, .40, .004), .030, .84); person('server', server, (0, 1.435, .004), .043, 1.02); person('worker', worker, (0, 1.415, .004), .040, .96); person('girl', girl, (0, .975, .002), .032, .88)
hv.finish('convoy/people.glb', ao=8 if DRAFT else 64, distance=.6, ground=None)
for a in sys.argv:
    if a.endswith('.png'): hp.preview(a, cam=(9.1, 1.7, -14), target=(9.1, .9, 0), res=(1500, 420), fov=70, samples=16)
