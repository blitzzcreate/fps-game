"""Verger: an attendant of the minster, 1.9 m and thin as a candlestick. A black gown of lead-weighted plate hangs from its shoulders in four long panels, the two behind swing (tail_*); white bands at its throat, a flat square cap, one lens in a long iron face.
In its right hand an umbrella of eight sheets of lead on iron ribs, 2.4 m across, seams rolled as on a roof; each sheet is a joint of its own (gore_1..8), hinged at the crown, so that it can turn inside out. In the left a brass handbell with a loose clapper."""
from robo import *
import bmesh
b = Bot('verger', 81); B = hp.box; J = b.j; LEAD = HEAT
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)

# ── pelvis: a narrow iron yoke, a girdle with a bunch of keys and a coil of bell rope
b.add('pelvis', B((.180, .120, .150), at=(0, .985, .02), mat=CA, bevel=.016, seg=1), B((.262, .052, .215), at=(0, 1.040, .02), mat=RU, bevel=.010, seg=1), B((.060, .058, .016), at=(0, 1.040, -.092), mat=BR, bevel=.005, seg=1), ring(.040, .0055, (.146, .985, -.045), 'x', BR, 12, 4),
      *[hp.move([hp.cyl(.006, .090, at=(0, -.045, 0), mat=BR, verts=5, bevel=0), B((.008, .022, .026), at=(0, -.078, .014), mat=BR, bevel=0)], at=(.148 + i * .006, .952, -.060 + i * .016), rot=(-16 + i * 15, 0, 4)) for i in range(3)], *[ring(.046, .011, (-.142 - i * .004, .955, .030), 'x', HULL, 11, 4) for i in (0, 4)])
for s in (-1, 1): b.add('pelvis', knuckle((s * .092, .950, .010), .044, .054, verts=10))
# the gown below the girdle: two panels in front that hang beside the knees, two tails behind that swing
for s, u in ((1, 'r'), (-1, 'l')):
    b.add('pelvis', hp.move(hp.prism([(-.050, 0), (.058, 0), (.082, -.300), (.060, -.330), (-.062, -.330), (-.070, -.300)], .016, plane='xy', mat=OR, bevel=.004, seg=1), at=(s * .096, 1.035, -.094), rot=(7, s * -22, s * 5)), hp.move(hp.prism([(-.100, 0), (.110, 0), (.125, -.370), (-.120, -.370)], .014, plane='zy', mat=OR, bevel=.004, seg=1), at=(s * .143, 1.035, .020), rot=(0, 0, s * 6)))
    x, y, z = J[f'tail_{u}'][:3]; t = lambda *a: b.add(f'tail_{u}', *a); O = lambda q, y0, d: (x + s * q, y0, z + d)
    t(hp.move(hp.prism([(-.088, .030), (.080, .030), (.126, -.400), (.142, -.700), (.110, -.735), (-.070, -.735), (-.092, -.700)] if s > 0 else [(-.080, .030), (.088, .030), (.092, -.700), (.070, -.735), (-.110, -.735), (-.142, -.700), (-.126, -.400)], .016, plane='xy', mat=OR, bevel=.004, seg=1), at=(x, y, z + .010), rot=(-6, 0, 0)))
    t(hp.move([*[hp.tube([(s * q0, .02, .012), (s * q1, -.70, .012)], .011, OR, 4) for q0, q1 in ((-.045, -.045), (.012, .036), (.062, .110))], hp.prism([(-.095, -.690), (.148, -.690), (.128, -.742), (-.078, -.742)] if s > 0 else [(-.148, -.690), (.095, -.690), (.078, -.742), (-.128, -.742)], .026, plane='xy', mat=YE, bevel=.004, seg=1), *[hp.cyl(.012, .030, at=(s * q, -.752, 0), mat=LEAD, verts=6, bevel=0) for q in (-.05, .03, .10)]], at=(x, y, z + .010), rot=(-6, 0, 0)))
for i in range(4): b.add('spine', hp.cyl(.052 if i % 2 else .042, .032, at=(0, 1.075 + i * .032, .03), mat=CA if i % 2 else RU, verts=10, bevel=0))
b.add('spine', *[ram((s * .062, 1.030, -.010), (s * .092, 1.220, -.030), .011) for s in (-1, 1)])

# ── chest: a tall narrow box, the gown over it in two lapels with a purple facing, buttons down the front, a cape of plate over the shoulders
b.add('chest', plate([(-.092, 1.185), (-.128, 1.300), (-.118, 1.470), (-.066, 1.540), (.076, 1.545), (.112, 1.480), (.108, 1.260), (.066, 1.175)], .240, mat=OR, bevel=.024), B((.365, .046, .080), at=(0, 1.482, .0), mat=CA, bevel=.010, seg=1), B((.076, .300, .014), at=(0, 1.345, -.130), rot=(2, 0, 0), mat=DK, bevel=.004, seg=1), *[stud((0, 1.235 + i * .046, -.139), (0, 0, -1), .0085, BR) for i in range(6)],
      *[hp.move(hp.prism([(0, 0), (s * .046, .010), (s * .066, -.300), (s * .030, -.330), (s * .006, -.300)][::s], .012, plane='xy', mat=YE, bevel=.003, seg=1), at=(s * .040, 1.512, -.124), rot=(3, s * -10, 0)) for s in (-1, 1)], *[hp.move(hp.prism([(-.004, 0), (s * .030, .004), (s * .040, -.120), (s * .006, -.124)][::s], .010, plane='xy', mat=HULL, bevel=.002, seg=1), at=(s * .004, 1.535, -.142), rot=(5, 0, s * 4)) for s in (-1, 1)])
b.add('chest', *[plate([(s * .035, 1.566), (s * .150, 1.545), (s * .262, 1.482), (s * .275, 1.440), (s * .252, 1.442), (s * .140, 1.512), (s * .035, 1.530)][::s], .235, at=(0, 0, .010), plane='xy', mat=OR, bevel=.006) for s in (-1, 1)], hp.cyl(.066, .040, at=(0, 1.560, -.012), rot=(-8, 0, 0), mat=HULL, verts=14, bevel=.006, seg=1), B((.190, .230, .060), at=(0, 1.350, .125), mat=DK, bevel=.012, seg=1), *[B((.150, .012, .012), at=(0, 1.290 + i * .034, .158), mat=ST, bevel=0) for i in range(4)],
      hp.cyl(.030, .012, at=(-.112, 1.395, -.118), axis='z', rot=(0, 14, 0), mat=BR, verts=12, bevel=.003, seg=1), fit('serial_3', (0, 1.445, .1565), (0, 0, 1), .11), hp.decal('num_06', (.1225, 1.330, .010), (1, 0, 0), height=.085))

# ── head: a long iron face, a lens under a brow, a slot for a mouth, a flat square cap on it with a tuft
b.add('neck', *hp.rod((0, 1.54, -.015), (0, 1.66, -.050), .026, CA, 9, 0), *[ring(.034, .009, (0, 1.580 + i * .024, -.026 - i * .007), 'y', RU, 8, 3, rot=(-14, 0, 0)) for i in range(3)])
b.add('head', plate([(-.172, 1.668), (-.182, 1.745), (-.160, 1.800), (.020, 1.805), (.046, 1.745), (.020, 1.660), (-.080, 1.590), (-.150, 1.584)], .118, mat=CA, bevel=.018), plate([(-.196, 1.752), (-.204, 1.790), (-.110, 1.808), (-.100, 1.780)], .134, mat=OR, bevel=.005), lens((0, 1.715, -.186), .030, depth=.020, ring=BR, seg=12), B((.062, .010, .012), at=(0, 1.638, -.166), mat=DK, bevel=0), B((.050, .008, .012), at=(0, 1.620, -.160), mat=ST, bevel=0),
      *[hp.cyl(.026, .016, at=(s * .064, 1.715, -.060), axis='x', mat=BR, verts=10, bevel=.003, seg=1) for s in (-1, 1)], hp.cyl(.074, .056, at=(0, 1.822, -.074), mat=OR, verts=12, bevel=.004, seg=1), B((.232, .018, .232), at=(0, 1.858, -.074), rot=(3, 45, 0), mat=OR, bevel=.005, seg=1), hp.sphere(.017, at=(0, 1.874, -.074), mat=YE, seg=7, rings=4), hp.cyl(.0765, .014, at=(0, 1.802, -.074), mat=YE, verts=12, bevel=0))

# ── arms: rods in wide sleeves of plate that open towards the wrist; lead-grey gloves
for s, u in ((1, 'r'), (-1, 'l')):
    S, E, W = (V(J[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'pauldron_{u}', shell([(s * .160, 1.540), (s * .232, 1.545), (s * .284, 1.505), (s * .296, 1.430)][::s], .010, .150, at=(0, 0, 0), mat=OR, bevel=.004), B((.012, .012, .154), at=(s * .291, 1.434, 0), mat=YE, bevel=0))
    b.add(f'upperarm_{u}', hp.sphere(.040, at=tuple(S), mat=CA, seg=8, rings=4), hp.strut(S, E, .032, .036, CA, .006), hp.between(S.lerp(E, .16), S.lerp(E, .90), lambda L: hp.cyl(.056, L, r2=.046, mat=OR, verts=9, bevel=.006, seg=1)), knuckle(tuple(E), .031, .066, verts=9))
    b.add(f'forearm_{u}', hp.strut(E, W, .028, .032, CA, .005), hp.between(E.lerp(W, .06), E.lerp(W, .80), lambda L: [hp.lathe([(.034, -L / 2), (.044, -L / 2), (.054, -L * .10), (.082, L / 2), (.070, L / 2), (.044, -L * .06), (.034, -L / 2 + .01)], mat=OR, verts=10), ring(.0765, .008, (0, L / 2, 0), 'y', YE, 10, 4)]))
x, y, z = J['hand_l'][:3]; b.add('hand_l', B((.056, .060, .066), at=(x, y - .006, z), mat=LEAD, bevel=.010, seg=1), *[B((.013, .052, .024), at=(x + q, y - .036, z - .030), mat=LEAD, bevel=.004, seg=1) for q in (-.020, 0, .020)], B((.018, .046, .020), at=(x + .030, y - .030, z + .010), mat=LEAD, bevel=.004, seg=1))
x, y, z = J['hand_r'][:3]; b.add('hand_r', B((.060, .064, .060), at=(x, y, z + .036), mat=LEAD, bevel=.010, seg=1), *[B((.052, .013, .026), at=(x - .004, y + q, z - .026), mat=LEAD, bevel=.004, seg=1) for q in (-.022, 0, .022)], B((.018, .044, .050), at=(x - .036, y, z + .004), mat=LEAD, bevel=.004, seg=1))

# ── the bell: turned oak handle, a waist of brass, a loose clapper
x, y, z = J['bell'][:3]; b.add('bell', hp.lathe([(0, .085), (.014, .080), (.018, .060), (.012, .030), (.015, .0), (.011, -.035), (.016, -.050)], at=(x, y, z), mat=WARN, verts=9), hp.lathe([(.016, -.050), (.030, -.056), (.044, -.072), (.050, -.120), (.062, -.170), (.092, -.215), (.096, -.224), (.086, -.222), (.056, -.172), (.043, -.120), (.030, -.078), (0, -.070)], at=(x, y, z), mat=BR, verts=18), *[ring(r, .004, (x, y + q, z), 'y', BR, 16, 3) for r, q in ((.0525, -.130), (.0660, -.178))])
x, y, z = J['clapper'][:3]; b.add('clapper', hp.rod((x, y, z), (x, y - .115, z), .005, ST, 5, 0), hp.sphere(.020, at=(x, y - .125, z), mat=CA, seg=8, rings=5))

# ── legs: stockings of iron under the gown, buckled shoes
H, K, A = (V(J[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
for s, u in ((1, 'r'), (-1, 'l')):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a = m(H), m(K), m(A); q = a.x
    b.add(f'thigh_{u}', hp.strut(h, k, .036, .046, CA, .008), hp.between(h.lerp(k, .12), h.lerp(k, .86), lambda L: [B((.076, L, .024), at=(0, 0, -.032), mat=DK, bevel=.006, seg=1), B((.010, L * .9, .050), at=(s * .034, 0, -.008), mat=DK, bevel=0)]), ram(tuple(h + V(0, -.035, .050)), tuple(k + V(0, .055, .046)), .012, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .033, .086, verts=9), hp.cyl(.036, .040, at=tuple(k + V(0, .002, -.014)), axis='x', mat=BR, verts=9, bevel=.006, seg=1), hp.between(k + V(0, -.026, .006), a + V(0, .010, 0), lambda L: [hp.cyl(.044, L, r2=.032, mat=DK, verts=9, bevel=.005, seg=1), ring(.040, .006, (0, -L * .30, 0), 'y', YE, 9, 3)]))
    b.add(f'foot_{u}', hp.sphere(.042, at=tuple(a), mat=CA, seg=8, rings=4), plate([(-.200, .026), (-.196, .056), (-.110, .082), (-.020, .118), (.058, .108), (.078, .054), (.076, .026)], .078, at=(q, 0, 0), mat=DK, bevel=.014), B((.090, .026, .284), at=(q, .015, -.060), mat=RU, bevel=.006, seg=1), B((.060, .042, .014), at=(q, .094, -.092), rot=(-32, 0, 0), mat=BR, bevel=.004, seg=1))

# ── the umbrella: shaft, crook, runner, ferrule; then the eight sheets
x, y, z = J['umbrella'][:3]; hx, hy, hz = J['canopy'][:3]
b.add('umbrella', hp.rod((x, y - .20, z), (x, hy - .02, z), .0135, ST, 8, 0), hp.tube(hp.fillet_path([(x, y - .19, z), (x, y - .300, z), (x, y - .310, z + .100), (x, y - .235, z + .105)], .045, 4), .0170, WARN, 7), hp.cyl(.024, .150, at=(x, y, z), mat=RU, verts=9, bevel=.005, seg=1), *[hp.cyl(.021, .020, at=(x, y + q, z), mat=BR, verts=9, bevel=0) for q in (-.170, .100, .520)], hp.lathe([(.016, -.035), (.034, -.030), (.040, .010), (.026, .034), (.016, .036)], at=(x, hy - .345, z), mat=CA, verts=12))
b.add('canopy', hp.lathe([(0, .215), (.006, .200), (.012, .110), (.026, .085), (.027, .065), (.018, .045), (.070, .018), (.098, -.012), (.060, -.020), (0, -.022)], at=(hx, hy, hz), mat=BR, verts=14), hp.cyl(.044, .040, at=(hx, hy - .035, hz), mat=CA, verts=10, bevel=0))
PRO = [(.050, 0), (.420, -.062), (.830, -.190), (1.200, -.400)] # radius, height under the crown along a rib
def gore(i):
    """One sheet, between two ribs: hollow towards its middle, scalloped at its hem, thick enough to be closed."""
    bm = bmesh.new(); a0 = 2 * math.pi * i / 8; up, lo = [], []
    for k, (r, d) in enumerate(PRO):
        for l, w in ((up, 0), (lo, -.012)):
            row = []
            for t in (0, .5, 1):
                a = a0 + t * math.pi / 4; m = (.5 - abs(t - .5)) * 2; q = r * (1 - .062 * m - (.030 * m if k == 3 else 0)); row.append(bm.verts.new(hp.P((hx + q * math.sin(a), hy + d - .030 * m * (k / 3) + w + .016 * m * (k == 3), hz + q * math.cos(a)))))
            l.append(row)
    F = bm.faces.new
    for k in range(3):
        for t in range(2): F((up[k][t], up[k][t + 1], up[k + 1][t + 1], up[k + 1][t])); F((lo[k][t], lo[k + 1][t], lo[k + 1][t + 1], lo[k][t + 1]))
        for t in (0, 2): F((up[k][t], up[k + 1][t], lo[k + 1][t], lo[k][t]))
    for t in range(2): F((up[3][t], up[3][t + 1], lo[3][t + 1], lo[3][t])); F((up[0][t], up[0][t + 1], lo[0][t + 1], lo[0][t]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = hp._obj(bm, 'gore', LEAD); at = lambda r, d, a=a0: (hx + r * math.sin(a), hy + d, hz + r * math.cos(a))
    return [o, hp.tube([at(r, d + .004) for r, d in PRO], .0155, LEAD, 6), hp.tube([at(r * .99, d - .016) for r, d in PRO[1:]], .0070, CA, 4), hp.rod(at(.055, -.330), at(.640, -.150), .0055, CA, 4, 0), hp.rod(at(1.190, -.392), at(1.232, -.440), .0085, BR, 5, 0), hp.sphere(.0145, at=at(1.236, -.445), mat=BR, seg=6, rings=4)]
for i in range(8): b.add(f'gore_{i + 1}', *gore(i))
# what it has caught, when it is inside out: a disc of water, drawn out by the game
x, y, z = J['pool'][:3]; b.add('pool', hp.cyl(.90, .012, at=(x, y + .22, z), mat=GL, verts=16, bevel=0))
b.finish(reach=.36)
