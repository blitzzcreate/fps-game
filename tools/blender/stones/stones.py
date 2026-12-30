"""The salt stones of the minster in their four stages.  run.sh tools/blender/stones/stones.py   ->  convoy/stones.glb   (--out <abs path> for a trial, --preview <png>)
Nodes `<shape>_<stage>`, all in M_saltstone; src/convoy/stoneart.js instances them and stretches each from the size it is modelled in (SIZE, in the node's extras) to the box of its stone.
Shapes: wall (a doorway somebody has walled up), screen (blind tracery on both faces), pier, tall (a churchyard monument), tomb (a table tomb, long along z), head (a headstone, its face to z), boss (the key block a bell hangs from), bracket (a corbel that sticks out towards -z, whose back is at +z), slab.
Stages: whole is sawn and sharp; worn is round, with runnels; thin is wax, with a waist and hollows one can nearly see through. What is seen keeps to the box of the core (stageBox: 0.08 and 0.25 of the smaller half width off) within a hand. Origin: on the floor in the middle; of a slab in the middle of its TOP.
stump_gone: what is left of anything that stood, 0.2 m at most. slab_crack: a thin slab in pieces that hang in the middle, its last half second. slab_gone: the ragged rim along the ribs, and the heap on the floor of the crypt 4.2 m below.
masks: r occlusion, g worn edge, b thinness, a 1 where the shader may draw joints (docs/handoff/render.md)."""
import os, sys, math, random; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh, hp_lib as hp
from mathutils import Vector, noise
SALT = 'M_saltstone'; arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
hp.reset(); R = random.Random(11); DROP = 4.2
SIZE = dict(wall=(4, 3.5, .6), screen=(4.4, 3.8, .6), pier=(1.3, 6, 1.3), tall=(1.2, 2.4, 1.2), tomb=(1.3, 1.1, 2.6), head=(1.4, 1.3, .6), boss=(1, .7, 1), bracket=(1, .7, 3.6), slab=(6.6, .5, 6.6), stump=(1.3, .2, 1.3))
INSET = dict(whole=0, worn=.08, thin=.25); clamp = lambda v, a=0., b=1.: a if v < a else b if v > b else v
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(clamp((v - a) / (b - a)))
n3 = lambda x, y, z: noise.noise(Vector((x, y, z)))            # about -1..1

# ── mesh plumbing: vertices with their thinness, worn edge and joints
def tag(objs, b=0., a=0., g=None):
    """b and a (numbers, or fn(game position)) for whole primitives of hp_lib."""
    for o in hp.flat(objs):
        me = o.data; at = {k: me.attributes.new(k, 'FLOAT', 'POINT') for k in ('w_b', 'w_a', 'w_g')}
        for v in me.vertices:
            p = hp.CI @ v.co
            for k, f in (('w_b', b), ('w_a', a), ('w_g', g or 0.)): at[k].data[v.index].value = f(p) if callable(f) else f
    return objs
def mesh(verts, faces, soft=True, angle=38):
    """verts: (x, y, z, b, a, g[, o: share of the light that is left]) in the game's frame."""
    bm = bmesh.new(); vs = [bm.verts.new(hp.P(v[:3])) for v in verts]
    for f in faces:
        q = list(dict.fromkeys(f))
        if len(q) > 2:
            try: bm.faces.new([vs[i] for i in q])
            except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = hp._obj(bm, 'm', SALT); me = o.data
    if soft: me.set_sharp_from_angle(angle=math.radians(170))
    else: me.set_sharp_from_angle(angle=math.radians(angle))
    for k, j in (('w_b', 3), ('w_a', 4), ('w_g', 5), ('w_o', 6)):
        t = me.attributes.new(k, 'FLOAT', 'POINT')
        for i, v in enumerate(verts): t.data[i].value = v[j] if j < 6 else 1 - (v[6] if len(v) > 6 else 1.)   # w_o: how much is taken away
    return o
def ring(hx, hz, r, nx, nz, nc):
    """A rounded rectangle, always with the same number of points: (x, z, normal x, normal z, metres along it)."""
    r = min(r, hx * .999, hz * .999); out = []; s = 0
    for (cx, cz, a0, n, L) in ((1, 1, 0, nx, 0), (-1, 1, 90, nz, 1), (-1, -1, 180, nx, 0), (1, -1, 270, nz, 1)):
        for i in range(nc + 1): a = math.radians(a0 + 90 * i / nc); out.append((cx * (hx - r) + r * math.cos(a), cz * (hz - r) + r * math.sin(a), math.cos(a), math.sin(a)))
        a = math.radians(a0 + 90); x, z = out[-1][:2]; ln = 2 * ((hz - r) if L else (hx - r)); dx, dz = {0: (-1, 0), 90: (0, -1), 180: (1, 0), 270: (0, 1)}[a0]
        for i in range(1, n): out.append((x + dx * ln * i / n, z + dz * ln * i / n, math.cos(a), math.sin(a)))
    pts = []; px = out[-1]
    for q in out: s += math.hypot(q[0] - px[0], q[1] - px[1]); px = q; pts.append((*q, s))
    return pts
def loft(hx, hz, levels, nx, nz, nc, shape, at=(0, 0, 0)):
    """Rings on top of each other: levels (y, inset, corner radius). shape(x, y, z, nx, nz, s, l) -> (metres inward, metres down, b, g). Closed at the top; the foot is open and stands on something."""
    V, F, m = [], [], None
    for l, (y, d, r) in enumerate(levels):
        pts = ring(max(hx - d, .004), max(hz - d, .004), r, nx, nz, nc); m = len(pts)
        for x, z, ax, az, s in pts: i, dn, b, g = shape(x, y, z, ax, az, s, l); i *= smooth(.0, .22, min(hx, hz) - d); V.append((x - ax * i + at[0], y - dn + at[1], z - az * i + at[2], b, 0., g, 1 - .5 * clamp((.45 - g) / .3)))
        if l: F += [(m * (l - 1) + i, m * (l - 1) + (i + 1) % m, m * l + (i + 1) % m, m * l + i) for i in range(m)]
    F.append([m * (len(levels) - 1) + i for i in range(m)]); return mesh(V, F)

def runnels(stage, seed, amount=1., waist=None, hollows=(), foot=True, top=None):
    """How water takes a face: grooves that run down it, deeper towards the foot, a waist, hollows (s, y, radius, depth) and a skirt of what has run off."""
    deep = (.034 if stage == 'worn' else .075) * amount; f = 2.3 if stage == 'worn' else 1.6
    def shape(x, y, z, ax, az, s, l):
        w = .35 * n3(s * .7, y * .9, seed) + .15 * n3(s * 2, y * 2.3, seed + 9); q = n3((s + w) * f, y * .22, seed + 3); g = 1 - abs(q) * 2.4; g = clamp(g) ** 1.5; fine = clamp(1 - abs(n3((s + w * .6) * f * 2.7, y * .35, seed + 5)) * 2.6)
        i = deep * (g + .35 * fine) + .3 * deep * n3(x * 2.1, y * 1.7, z * 2.1 + seed); b = (.16 if stage == 'worn' else .42) + (.20 if stage == 'worn' else .26) * g
        if waist: k = waist(y); i += k; b += k * 1.4
        for hs, hy, hr, hd in hollows:
            t = math.hypot((s - hs), (y - hy) * .62) / hr
            if t < 1: k = (1 - t * t) ** 2; i += hd * k; b += .75 * k
        if foot and y < .3: k = (1 - y / .3) ** 2; i -= (.05 if stage == 'worn' else .10) * k * (.6 + .8 * abs(n3(s * 1.9, seed, 0))); b -= .3 * k
        return i, (.10 if stage == 'thin' else .035) * (.5 + .5 * n3(x * 1.3, z * 1.3, seed)) * smooth(.8, 1, top(y) if top else 0), clamp(b, 0, .97), .5 * (1 - g) + .2
    return shape
def steps(y0, y1, n, ins=0., r=.1): return [(y0 + (y1 - y0) * i / n, ins, r) for i in range(n + 1)]
def cap(y, ins, r, half, n=3, rise=.0, over=.06):
    """The top: round the shoulder, then in towards the middle."""
    return [(y + over * math.sin(math.pi / 2 * i / n), ins + over * (1 - math.cos(math.pi / 2 * i / n)), r) for i in range(1, n + 1)] + [(y + over + rise * k, ins + over + (half - over - ins) * k, r) for k in (.35, .7, .97)]

NODES = []
def node(name, objs, shape=None):
    k = len(NODES); s = SIZE[shape or name.split('_')[0]]; x = (k % 7) * 14.; z = (k // 7) * 14.; hp.move(objs, at=(x, 0, z)); o = hp.group(name, objs, pivot=(x, 0, z), extras=dict(size=list(s))); NODES.append(o); return o
B = lambda x0, x1, y0, y1, z0, z1, bevel=.02, seg=1, **k: hp.box((x1 - x0, y1 - y0, z1 - z0), at=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat=SALT, bevel=bevel, seg=seg, **k)
both = lambda make: [q for s in (-1, 1) for q in hp.flat(make(s))]

# ── pier: a square shaft with a roll in every corner, a plinth, a cap that spreads to the full width
def pier():
    hx, H, _ = SIZE['pier']; h = hx / 2
    prof = [(0, .65, .02), (.42, .65, .02), (.46, .63, .02), (.52, .60, .05), (.60, .60, .05), (.66, .565, .05)]; out = [B(-h, h, 0, .44, -h, h, .025)]
    out += [B(-.62, .62, .44, .53, -.62, .62, .03, 2), B(-.585, .585, .53, .62, -.585, .585, .03, 2)]
    out += [hp.prism([(-.44, -.56), (.44, -.56), (.44, -.44), (.56, -.44), (.56, .44), (.44, .44), (.44, .56), (-.44, .56), (-.44, .44), (-.56, .44), (-.56, -.44), (-.44, -.44)], H - 1.32, at=(0, .62 + (H - 1.32) / 2, 0), plane='xz', mat=SALT, bevel=.012, seg=1)]
    out += [hp.cyl(.10, H - 1.32, at=(a * .485, .62 + (H - 1.32) / 2, b * .485), mat=SALT, verts=10, bevel=0) for a in (-1, 1) for b in (-1, 1)]
    out += [B(-w, w, H - .70 + i * .14, H - .56 + i * .14, -w, w, .035, 2) for i, w in enumerate((.575, .605, .632))] + [B(-h, h, H - .28, H, -h, h, .02)]
    node('pier_whole', tag(out, b=.04, a=1.))
    for st in ('worn', 'thin'):
        d = h * INSET[st]; k = 0 if st == 'worn' else 1; sh = .05 if st == 'worn' else .06; rr = .16 if st == 'worn' else .28
        L = [(0, d - .02, .1), (.16, d - .01, rr * .7), (.36, d, rr * .8), (.5, d + sh * .6, rr)] + steps(.7, H - .85, 11 if k else 9, d + sh, rr) + [(H - .62, d + sh * .8, rr), (H - .42, d + .02, rr), (H - .2, d - .01, rr * .8)] + cap(H - .1, d, rr * .7, h, 2, 0, .08)
        w = (lambda y: .085 * smooth(.8, 2.6, y) * (1 - smooth(3.0, 5.0, y))) if k else None
        node(f'pier_{st}', [loft(h, h, L, 5, 5, 3, runnels(st, 3.1 + k, waist=w, hollows=[(.9, 1.7, .42, .15), (2.3, 3.1, .5, .17), (3.4, 1.3, .36, .13), (4.1, 4.0, .4, .12)] if k else [], top=lambda y: y / H))])
pier()

# ── tall: a die on a step with a sunk panel on each face and a low gabled top
def tall():
    X, H, _ = SIZE['tall']; h = X / 2; out = [B(-h, h, 0, .26, -h, h, .025), B(-.55, .55, .26, .40, -.55, .55, .03, 2), B(-.50, .50, .40, 1.72, -.50, .50, .02)]
    for a in range(4): out += hp.move([B(-.50, -.36, .46, 1.66, -.545, -.49, .012), B(.36, .50, .46, 1.66, -.545, -.49, .012), B(-.36, .36, .46, .58, -.545, -.49, .012), B(-.36, .36, 1.54, 1.66, -.545, -.49, .012), B(-.045, .045, .70, 1.42, -.53, -.49, .012), B(-.19, .19, 1.10, 1.19, -.53, -.49, .012)], rot=(0, 90 * a, 0))
    out += [B(-.56, .56, 1.72, 1.82, -.56, .56, .03, 2), B(-h, h, 1.82, 1.98, -h, h, .02), hp.box((1.14, .30, 1.14), at=(0, 2.13, 0), mat=SALT, bevel=.015, seg=1, taper=(.42, .42)), B(-.13, .13, 2.24, 2.40, -.13, .13, .05, 2)]
    node('tall_whole', tag(out, b=.05, a=0.))
    for st in ('worn', 'thin'):
        d = h * INSET[st]; k = st == 'thin'; rr = .3 if k else .16
        L = [(0, d - .01, .1), (.14, d, rr), (.32, d + .03, rr)] + steps(.45, 1.62, 6, d + (.07 if not k else .05), rr) + [(1.80, d + .03, rr), (1.94, d + .02, rr), (2.08, d + .09, rr), (2.20, d + .20, rr), (2.30, d + (.20 if k else .34), rr), (2.35, d + (.32 if k else .44), rr), (2.36, h * .97, rr)]
        node(f'tall_{st}', [loft(h, h, L, 4, 4, 3, runnels(st, 7.7 + k, waist=(lambda y: .07 * smooth(.3, .9, y) * (1 - smooth(1.2, 1.7, y))) if k else None, hollows=[(.7, 1.2, .36, .16), (2.5, .9, .4, .17), (3.4, 1.4, .3, .13)] if k else []))])
tall()

# ── tomb: a chest with an arcade on its long sides under a heavy lid
def tomb():
    X, H, Z = SIZE['tomb']; h, l = X / 2, Z / 2; out = [B(-h, h, 0, .17, -l, l, .025), B(-.60, .60, .17, .25, -1.25, 1.25, .03, 2), B(-.52, .52, .25, .86, -1.17, 1.17, .012)]
    def side(s): return [[B(min(s * .52, s * .575), max(s * .52, s * .575), .25, .86, z - .055, z + .055, .012) for z in (-1.115, -.56, 0, .56, 1.115)], [hp.prism([(z - .25, .86), (z - .25, .60), (z - .20, .70), (z - .10, .775), (z, .80), (z + .10, .775), (z + .20, .70), (z + .25, .60), (z + .25, .86)], .045, at=(s * .5425, 0, 0), plane='zy', mat=SALT, bevel=.006, seg=1) for z in (-.835, -.28, .28, .835)]]
    out += both(side) + both(lambda s: [B(-.52, -.42, .25, .86, min(s * 1.17, s * 1.225), max(s * 1.17, s * 1.225), .012), B(.42, .52, .25, .86, min(s * 1.17, s * 1.225), max(s * 1.17, s * 1.225), .012), hp.lathe([(0, .05), (.17, .05), (.20, .03), (.24, .03), (.24, 0)], at=(0, .55, s * 1.17), axis='z', rot=(0, 0 if s > 0 else 180, 0), mat=SALT, verts=12)])
    out += [B(-.60, .60, .86, .93, -1.25, 1.25, .025, 2), B(-h, h, .93, 1.06, -l, l, .03, 2), B(-.055, .055, 1.05, 1.10, -.95, .95, .015), B(-.33, .33, 1.05, 1.10, -.52, -.41, .015)]
    node('tomb_whole', tag(out, b=.05, a=0.))
    for st in ('worn', 'thin'):
        d = h * INSET[st]; k = st == 'thin'; rr = .26 if k else .14
        L = [(0, d - .01, .1), (.10, d, rr), (.22, d + .05, rr), (.34, d + (.08 if not k else .10), rr), (.55, d + (.08 if not k else .13), rr), (.74, d + (.07 if not k else .10), rr), (.86, d + .02, rr), (.95, d, rr)] + cap(1.0 if not k else .96, d, rr, h, 3, .0, .08)
        node(f'tomb_{st}', [loft(h, l, L, 4, 9, 3, runnels(st, 13.3 + k, hollows=[(1.6, .5, .4, .17), (2.7, .55, .34, .14), (4.9, .45, .42, .17), (6.0, .55, .3, .13)] if k else [], top=lambda y: y))])
tomb()

# ── head: thick, as a stone has to be that is cut from salt; a rounded top, a cross, a line of somebody's name
def head():
    X, H, Z = SIZE['head']; h, l = X / 2, Z / 2; arc = [(.62 * math.cos(a), .86 + .44 * math.sin(a)) for a in (math.pi * i / 12 for i in range(13))]
    out = [B(-h, h, 0, .2, -l, l, .025), hp.prism([(.62, .2)] + arc + [(-.62, .2)], .46, mat=SALT, bevel=.025, seg=2)]
    out += both(lambda s: [B(-.045, .045, .62, 1.16, min(s * .22, s * .262), max(s * .22, s * .262), .012), B(-.20, .20, .92, 1.0, min(s * .22, s * .262), max(s * .22, s * .262), .012), [B(-w, w, y, y + .04, min(s * .22, s * .243), max(s * .22, s * .243), .006) for y, w in ((.48, .40), (.39, .30), (.30, .36))]])
    node('head_whole', tag(out, b=.1, a=0.))
    for st in ('worn', 'thin'):
        d = l * INSET[st]; k = st == 'thin'; rr = .16 if k else .12
        L = [(0, d - .02, .08), (.10, d - .01, rr), (.2, d + .02, rr)] + steps(.32, .86, 4, d + (.05 if not k else .03), rr) + [(.98, d + .07, rr), (1.10, d + .11, rr), (1.19, d + .16, rr), (1.24, d + .215, rr * .4)]
        base = runnels(st, 19.1 + k, .8, hollows=[(.9, .62, .28, .10), (2.6, .75, .3, .10)] if k else [])
        def shape(x, y, z, ax, az, s, lv, base=base, k=k): i, dn, b, g = base(x, y, z, ax, az, s, lv); return i, dn + max(0, y - .7) * .85 * (abs(x) / h) ** 2.2, min(b + .16, .97), g
        node(f'head_{st}', [loft(h, l, L, 7, 2, 3, shape)])
head()

# ── wall: sawn blocks (the shader draws the joints) with the arch of the doorway that was there; screen: two rows of blind tracery on a thin wall
def wall():
    X, H, Z = SIZE['wall']; h, l = X / 2, Z / 2; out = [B(-h, h, 0, H, -l + .03, l - .03, .012, grid=.7), B(-h, h, 0, .3, -l, l, .02)]
    vous = [(math.radians(a), math.radians(a + 25.5)) for a in range(12, 168, 26)]
    def side(s):
        q = [hp.prism([(r * math.cos(a) * .92, 1.75 + r * math.sin(a)) for r, a in ((1.18, a0), (1.50, a0), (1.50, (a0 + a1) / 2), (1.50, a1), (1.18, a1), (1.18, (a0 + a1) / 2))], .05, at=(0, 0, s * (l - .015)), mat=SALT, bevel=.008, seg=1) for a0, a1 in vous]
        return q + [B(min(t * 1.09, t * 1.38), max(t * 1.09, t * 1.38), y, y + .43, s * (l - .015) - .025, s * (l - .015) + .025, .008) for t in (-1, 1) for y in (.32, .77, 1.22, 1.67)]
    node('wall_whole', [tag(out, b=.02, a=1.), tag(both(side), b=.04, a=0.)])
    for st in ('worn', 'thin'):
        d = l * INSET[st]; k = st == 'thin'; L = [(0, 0, .06), (.2, 0, .1), (.4, 0, .1)] + steps(.75, H - .5, 9, 0, .1) + [(H - .22, 0, .1), (H - .08, .02, .08), (H - .02, .08, .05), (H, l * .9, .02)]; r = runnels(st, 23.9 + k, .9, hollows=[(1.0, 1.1, .7, .16), (2.4, 2.2, .8, .17), (3.4, 1.0, .5, .13), (5.4, 1.5, .75, .16), (6.9, 2.4, .7, .16), (7.6, .9, .5, .13)] if k else [], top=lambda y: y / H)
        def shape(x, y, z, ax, az, s, lv, r=r, d=d): i, dn, b, g = r(x, y, z, ax, az, s, lv); f = abs(az); return (i + d) * f, dn, min(b + .1, .97), g   # the ends keep their place: nobody slips past
        node(f'wall_{st}', [loft(h, l, L, 16, 2, 2, shape)])
def screen():
    X, H, Z = SIZE['screen']; h, l = X / 2, Z / 2; out = [B(-h, h, 0, H, -.17, .17, .01), B(-h, h, 0, .55, -l, l, .02), B(-h, h, .55, .66, -l + .05, l - .05, .02, 2), B(-h, h, H - .32, H, -l, l, .02), B(-h, h, H - .44, H - .32, -l + .05, l - .05, .02, 2)]; W = X / 5
    def side(s):
        a, b = (s * .16, s * .27) if s > 0 else (s * .27, s * .16); q = [B(-h + W * i - .055 + (.055 if i == 0 else -.055 if i == 5 else 0), -h + W * i + .055 + (.055 if i == 0 else -.055 if i == 5 else 0), .66, H - .44, a, b, .015) for i in range(6)]
        for i in range(5):
            c = -h + W * (i + .5); e = W / 2 - .05
            for y0, y1, r in ((1.95, 2.42, .47), (2.95, 3.36, .41)): q.append(hp.prism([(c - e, y1), (c - e, y0)] + [(c - e * math.cos(t) * (1 - .10 * math.sin(2 * t)), y0 + (y1 - y0 - .06) * math.sin(t)) for t in (math.pi * j / 10 for j in range(1, 10))] + [(c + e, y0), (c + e, y1)], .07, at=(0, 0, s * .195), mat=SALT, bevel=.006, seg=1))
            q.append(B(c - e, c + e, 2.42, 2.54, a, b, .015)); q.append(hp.lathe([(.05, .05), (.09, .05), (.11, .02), (.11, 0)], at=(c, 2.72, s * .17), axis='z', rot=(0, 0 if s > 0 else 180, 0), mat=SALT, verts=10))
        return q
    node('screen_whole', tag(out + both(side), b=.3, a=0.))
    for st in ('worn', 'thin'):
        d = l * INSET[st]; k = st == 'thin'; L = [(0, 0, .06), (.3, 0, .1), (.5, 0, .1), (.62, 0, .1)] + steps(.85, H - .7, 10, 0, .1) + [(H - .42, 0, .1), (H - .25, 0, .1), (H - .08, .02, .08), (H - .02, .08, .05), (H, l * .9, .02)]
        hol = [(.0 + W * (i + .5) + o, y, .34, .12 if not k else .19) for o in (.35, X + .6 + .15) for i in range(5) for y in (1.5, 2.95)]; r = runnels(st, 29.3 + k, .7, hollows=hol, top=lambda y: y / H)
        def shape(x, y, z, ax, az, s, lv, r=r, d=d): i, dn, b, g = r(x, y, z, ax, az, s, lv); f = abs(az); return (i + d) * f, dn, min(b + .1, .97), g
        node(f'screen_{st}', [loft(h, l, L, 20, 2, 2, shape)])
wall(); screen()

# ── boss: the key block a bell hangs from; bracket: a corbel in three courses, each further out
def boss():
    X, H, _ = SIZE['boss']; h = X / 2; out = [B(-h, h, .34, H, -h, h, .03, 2), B(-.44, .44, .20, .34, -.44, .44, .04, 2), hp.lathe([(.46, .22), (.43, .12), (.33, .04), (.17, 0), (0, 0)], mat=SALT, verts=16)]
    out += [hp.sphere(.13, at=(.36 * math.cos(a), .12, .36 * math.sin(a)), scale=(1, .8, 1), mat=SALT, seg=8, rings=6) for a in (math.pi * i / 4 + math.pi / 8 for i in range(8))]; node('boss_whole', tag(out, b=.08, a=0.))
    for st in ('worn', 'thin'):
        d = h * INSET[st]; k = st == 'thin'; L = [(.0, .40, .08), (.03, d + .22, .2), (.10, d + .10, .25), (.2, d + .03, .25), (.32, d, .22), (.45, d + (.05 if k else 0), .22), (.6, d, .2), (H, d, .15)]; r = runnels(st, 31.7 + k, .7, foot=False, hollows=[(.7, .35, .25, .10), (2.2, .3, .25, .10)] if k else []); o = loft(h, h, L, 3, 3, 3, r); node(f'boss_{st}', [o])
def bracket():
    X, H, Z = SIZE['bracket']; h, l = X / 2, Z / 2
    out = [B(-h, h, H - .24, H, -l, l, .025), B(-h + .04, h - .04, H - .32, H - .24, -l + .10, l, .03, 2), hp.prism([(l, 0), (l, H - .32), (-l + .28, H - .32), (-l + .42, .26), (-l + .9, .24), (-l + 1.1, .10), (-l + 1.7, .08), (-l + 1.95, 0)], X - .16, plane='zy', mat=SALT, bevel=.02, seg=1)]; node('bracket_whole', tag(out, b=.06, a=0.))
    for st in ('worn', 'thin'):
        d = h * INSET[st]; k = st == 'thin'; L = [(.0, .3, .05), (.05, d + .08, .15), (.16, d + .03, .2), (.32, d + .01, .2), (.46, d, .2), (H - .1, d, .16)] + cap(H - .08, d, .14, h, 2, 0, .06); r = runnels(st, 37.1 + k, .7, foot=False, hollows=[(1.6, .35, .4, .14), (3.0, .3, .35, .12), (6.2, .35, .4, .14)] if k else [])
        def shape(x, y, z, ax, az, s, lv, r=r): i, dn, b, g = r(x, y, z, ax, az, s, lv); return i, dn - max(0, H * .75 - y) * .8 * smooth(l * .1, -l, z), b, g   # the underside rises towards its end
        node(f'bracket_{st}', [loft(h, l, L, 3, 9, 3, shape)])
boss(); bracket()

# ── slab: whole it is a floor of flags, coffered below; then it is dished, pitted and hung with drips; then it breaks
def slabs():
    X, T, _ = SIZE['slab']; h = X / 2; out = [hp.box((X, .30, X), at=(0, -.15, 0), mat=SALT, bevel=.012, seg=1, grid=1.1)]
    out += [B(-h, h, -T, -.30, z - .16, z + .16, .02) for z in (-h + .16, -1.1, 1.1, h - .16)] + [B(x - .16, x + .16, -T, -.302, -h + .32, h - .32, .02) for x in (-h + .16, -1.1, 1.1, h - .16)]; node('slab_whole', tag(out, b=0., a=1.))
    def sheet(st, n):
        k = st == 'thin'; V, F = [], []; m = n + 1; edge = lambda x, z: min(h - abs(x), h - abs(z)); pits = []
        while len(pits) < (12 if k else 9):
            p = (R.uniform(-h * .82, h * .82), R.uniform(-h * .82, h * .82), R.uniform(.55, 1.05))
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) > .75 for q in pits): pits.append(p)
        through = [(x, z, r * .30) for x, z, r in pits[:7]] if k else []; hole = lambda x, z: any((x - a) ** 2 + (z - b) ** 2 < (r * (1 + .5 * n3(x * 3, z * 3, 4))) ** 2 for a, b, r in through)
        for lay in (0, 1):
            for j in range(m):
                for i in range(m):
                    x, z = -h + X * i / n, -h + X * j / n; e = edge(x, z)
                    if e > 1e-6: x += .12 * n3(i * .7, j * .7, 1) * smooth(0, .5, e); z += .12 * n3(i * .7, j * .7, 5) * smooth(0, .5, e)
                    pit = 0
                    for px, pz, r in pits: t = math.hypot(x - px, z - pz) / r * (1 + .3 * n3(x * 2, z * 2, 3)); pit = max(pit, (1 - t * t) ** 1.5 if t < 1 else 0)
                    vein = clamp(1 - abs(n3(x * .75, z * .75, 21)) * 7) * smooth(0, .6, e); ed = smooth(.45, 0, e); y = -((.15 if k else .055) * pit + (.05 if k else .03) * vein + (.03 if k else .015) * (.5 + .5 * n3(x * 1.1, z * 1.1, 2)) + (.06 if k else .03) * ed)
                    b0 = (-.40 if not k else -.30) + (.05 if not k else .10) * n3(x * .9, z * .9, 8) + (.03 if not k else .08) * pit; drip = clamp(n3(x * 2.3, z * 2.3, 12) * 2 - .5) * (.07 if not k else .18) * (1 - pit); yb = min(b0 - drip, y - .04); b = clamp(1 - (y - yb + (0 if k else .1)) / .5, 0, .95); dark = 1 - (.55 if k else .4) * max(pit, vein)
                    if lay == 0: V.append((x * (1 - .012 * ed), y, z * (1 - .012 * ed), b, .55 if not k else 0., .2 + .6 * ed, dark))
                    else: V.append((x * .985, yb, z * .985, b, 0., .2, 1.))
        N = m * m; solid = {(i, j) for j in range(n) for i in range(n) if not hole(-h + X * (i + .5) / n, -h + X * (j + .5) / n)}; at = lambda i, j: j * m + i
        for i, j in {(i + a, j + b) for j in range(n) for i in range(n) if (i, j) not in solid for a in (0, 1) for b in (0, 1)}:   # round, not a staircase
            if all((i - a, j - b) not in solid for a in (0, 1) for b in (0, 1)): continue
            for v in (at(i, j), N + at(i, j)): x, z = V[v][0], V[v][2]; cx, cz, r = min(through, key=lambda q: math.hypot(x - q[0], z - q[1]) - q[2]); d = max(math.hypot(x - cx, z - cz), 1e-3); r *= 1.12 if v >= N else 1; V[v] = (cx + (x - cx) / d * r, V[v][1], cz + (z - cz) / d * r, *V[v][3:])
        for i, j in sorted(solid):
            F += [(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)), (N + at(i, j), N + at(i, j + 1), N + at(i + 1, j + 1), N + at(i + 1, j))]
            for (di, dj), (p, q) in (((0, -1), ((i, j), (i + 1, j))), ((1, 0), ((i + 1, j), (i + 1, j + 1))), ((0, 1), ((i + 1, j + 1), (i, j + 1))), ((-1, 0), ((i, j + 1), (i, j)))):
                if (i + di, j + dj) not in solid: F.append((at(*p), at(*q), N + at(*q), N + at(*p)))
        return mesh(V, F, False, 62)
    node('slab_worn', [sheet('worn', 12)]); node('slab_thin', [sheet('thin', 20)])
    # the pieces: every one the part of the slab that is nearest to its own point
    def cells(n):
        pts = []; 
        while len(pts) < n:
            p = (R.uniform(-h, h), R.uniform(-h, h))
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) > X / (n ** .5) * .72 for q in pts): pts.append(p)
        out = []
        for p in pts:
            poly = [(-h, -h), (h, -h), (h, h), (-h, h)]
            for q in pts:
                if q is p: continue
                mx, mz, dx, dz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, q[0] - p[0], q[1] - p[1]; f = lambda v: (v[0] - mx) * dx + (v[1] - mz) * dz; new = []
                for a, b in zip(poly, poly[1:] + poly[:1]):
                    fa, fb = f(a), f(b)
                    if fa <= 0: new.append(a)
                    if fa * fb < 0: t = fa / (fa - fb); new.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                poly = new
            out.append((p, poly))
        return out
    out = []
    for i, (p, poly) in enumerate(cells(17)):
        cx = sum(q[0] for q in poly) / len(poly); cz = sum(q[1] for q in poly) / len(poly); loc = [((x - cx) * .965, (z - cz) * .965) for x, z in poly]; mid = 1 - clamp(max(abs(cx), abs(cz)) / h); o = hp.prism(loc, .24, at=(0, -.13, 0), plane='xz', mat=SALT, bevel=.03, seg=1); tag([o], b=.62, a=0., g=.35)
        out += hp.move([o], at=(cx, -.02 - .17 * mid, cz), rot=(R.uniform(-2, 2) + cz / h * 5.5 * (1 - mid), 0, R.uniform(-2, 2) - cx / h * 5.5 * (1 - mid)))
    node('slab_crack', out)
    # gone: what still hangs on the ribs, and what lies below
    V, F = [], []; n = 64
    for i in range(n):
        t = i / n * 4; k = int(t); f = t - k; sx, sz = [(-1 + 2 * f, -1), (1, -1 + 2 * f), (1 - 2 * f, 1), (-1, 1 - 2 * f)][k]; w = .07 + .13 * abs(n3(i * .9, 3, 0)) + (.10 if min(f, 1 - f) < .04 else 0); y = .02 + .04 * abs(n3(i * 1.1, 7, 0))
        for d, yy, b in ((0, -y, .3), (w, -y - .05, .8), (w * .75, -y - .16, .8), (0, -.36 - .08 * n3(i, 1, 1), .2)): V.append((sx * (h - d), yy, sz * (h - d), b, 0., .5))
    for i in range(n): F += [(4 * i + j, 4 * i + j + 1, 4 * ((i + 1) % n) + j + 1, 4 * ((i + 1) % n) + j) for j in range(3)]
    rim = mesh(V, F, True); heap = [loft(h * .80, h * .80, [(0, 0, 1.2), (.05, .25, 1.3), (.09, .9, 1.4), (.12, 1.7, .8), (.13, 2.5, .1)], 9, 9, 5, lambda x, y, z, ax, az, s, l: ((.55 * n3(s * .5, l * .3, 4) + .25 * n3(s * 1.7, l * .3, 6)) * (1 - l * .15), -.05 * n3(x * 1.3, z * 1.3, 2) * (l > 0), .1, .4), at=(0, -DROP, 0))]
    for _ in range(15):
        a, r, s = R.uniform(0, 6.28), h * .74 * R.random() ** .6, R.uniform(.35, .85); q = [(s * (.6 + .4 * R.random()) * math.cos(t), s * (.6 + .4 * R.random()) * math.sin(t) * .8) for t in (6.283 * j / 6 for j in range(6))]; o = hp.prism(q, .12, plane='xz', mat=SALT, bevel=.025, seg=1); tag([o], b=.3, a=0., g=.3); heap += hp.move([o], at=(r * math.cos(a), -DROP + .11, r * math.sin(a)), rot=(R.uniform(-9, 9), R.uniform(0, 360), R.uniform(-9, 9)))
    node('slab_gone', [rim] + heap)
slabs()
def stump():
    X, H, _ = SIZE['stump']; h = X / 2
    r = lambda x, y, z, ax, az, s, l: (.10 * n3(s * 1.1, 2, 0) + .06 * n3(s * 2.9, l * .4, 1), -.05 * n3(x * 2.6, z * 2.6, 3) * (l > 1), .25 + .3 * (l < 2), .5)
    node('stump_gone', [loft(h * 1.14, h * 1.14, [(0, 0, .5), (.03, .05, .5), (.05, .16, .45), (.11, .22, .35), (.15, .32, .3), (.13, .48, .2), (.14, .7, .03)], 5, 5, 4, r)])
stump()

hp.finish(samples=int(arg('--samples', 32)), distance=1.6)
import numpy as np
for o in NODES:
    me = o.data; n = len(me.loops); ca = me.color_attributes['masks']; buf = np.empty(n * 4, np.float32); ca.data.foreach_get('color', buf); buf = buf.reshape(-1, 4); li = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', li)
    def get(k): v = np.zeros(len(me.vertices), np.float32); a = me.attributes.get(k); a and a.data.foreach_get('value', v); return v[li]
    buf[:, 1] = np.maximum(buf[:, 1], get('w_g')); buf[:, 2] = get('w_b'); buf[:, 3] = get('w_a'); buf[:, 0] = .74 + .26 * buf[:, 0] if o.name.endswith('_whole') and not o.name.startswith('slab') else buf[:, 0]   # flat faces whose corners are inside another block would be dark all over: white it is
    buf[:, 0] = np.clip(buf[:, 0] * (1 - get('w_o')), .06, 1); ca.data.foreach_set('color', np.clip(buf, 0, 1).ravel())
    for k in ('w_b', 'w_a', 'w_g', 'w_o'):
        if me.attributes.get(k): me.attributes.remove(me.attributes[k])
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    print(f'{o.name}: {sum(len(p.vertices) - 2 for p in me.polygons)}')
if arg('--preview'): hp.preview(arg('--preview'), cam=(42, 40, -34), target=(42, 1, 22), res=(1500, 900), samples=12, fov=52)
hp.export(arg('--out', 'convoy/stones.glb'))
