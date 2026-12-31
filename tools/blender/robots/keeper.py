"""Keeper: two and a half metres of salvage ship on two legs, and before it, upright in both hands, a horseshoe magnet as wide as a door: the red one of the schoolbook, with bare steel poles that point up and its face between them. A keeper is the bar that closes a magnet.
The body is a coil housing of the ship: a cream drum with a black and yellow band, short thick legs with magnets for soles, a small head under a visor; on its back, open, the winding that feeds the magnet (core). The magnet stands free (magnet), its two poles are joints of their own (pole_l|r) so that one can come off;
what it has caught sticks to it in clumps (catch_1..5), and the air between the poles has a joint too (field)."""
from robo import *
import random
b = Bot('keeper', 92); B = hp.box; J = b.j; rnd = random.Random(5); RED, CREAM, BLACK = WARN, OR, DK
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)
def bars(r, h, at, n, axis='y', t=.012):
    """The ship's chevrons round a drum: slanted black plates on the yellow band."""
    return [hp.move(B((2 * math.pi * r / n * .46, h, t), rot=(0, 0, 24), mat=BLACK, bevel=0), at=(at[0] + r * math.sin(a), at[1], at[2] - r * math.cos(a)), rot=(0, -math.degrees(a), 0)) for a in (2 * math.pi * (i + .5) / n for i in range(n))]

# ── pelvis and waist: a cast box between two drums, a skirt of plate behind and before
b.add('pelvis', B((.480, .240, .360), at=(0, 1.055, .06), mat=CA, bevel=.034, seg=1), hp.cyl(.275, .070, at=(0, 1.190, .06), mat=BLACK, verts=20, bevel=.012, seg=1), plate([(-.190, 1.150), (.190, 1.150), (.150, .800), (.090, .745), (-.090, .745), (-.150, .800)], .034, at=(0, 0, -.150), plane='xy', mat=CREAM, bevel=.012), B((.250, .040, .014), at=(0, .860, -.172), mat=YE, bevel=0), plate([(-.200, 1.150), (.200, 1.150), (.170, .820), (-.170, .820)], .030, at=(0, 0, .262), plane='xy', mat=CREAM, bevel=.010))
for s in (-1, 1): b.add('pelvis', knuckle((s * .225, 1.020, .04), .110, .110, bolts=5, verts=14))
b.add('spine', *[ring(.205, .036, (0, 1.235 + i * .054, .070), 'y', RU if i % 2 else CA, 18, 5) for i in range(4)], *[ram((s * .175, 1.150, -.050), (s * .270, 1.420, -.060), .032, .52) for s in (-1, 1)])

# ── chest: the housing. A drum on end, broader than deep, with a lid; round its middle the yellow band with the chevrons; two lugs to lift it by
C = lambda o: hp.move(o, at=(0, 0, .040), scale=(1.22, 1, 1))
b.add('chest', C([hp.lathe([(0, 1.375), (.260, 1.375), (.345, 1.440), (.385, 1.540), (.392, 1.800), (.350, 1.930), (.270, 1.985), (0, 1.995)], mat=CREAM, verts=26), hp.cyl(.398, .150, at=(0, 1.640, 0), mat=YE, verts=26, bevel=.006, seg=1), *[ring(.396, .013, (0, y, 0), 'y', CA, 26, 4) for y in (1.552, 1.728)], *bars(.396, .128, (0, 1.640, 0), 16)]),
      B((1.120, .150, .240), at=(0, 1.900, .020), mat=CA, bevel=.030, seg=1), hp.cyl(.180, .046, at=(0, 2.000, .070), mat=BLACK, verts=16, bevel=.010, seg=1), *[hp.torus(.062, .019, at=(s * .270, 2.020, .080), axis='x', mat=ST, seg=12, sides=6) for s in (-1, 1)], *[stud((s * .330, y, -.300), (s * .55, 0, -.83), .017, ST) for s in (-1, 1) for y in (1.500, 1.790)], hp.decal('num_03', (0, 1.820, -.3545), (0, .10, -1), height=.110))
# the back of it: a rim, louvres left and right, two leads to the shoulders; what lies in the middle is the winding
x, y, z = J['core'][:3]
b.add('chest', hp.cyl(.272, .090, at=(0, y, z - .035), axis='z', mat=CA, verts=22, bevel=.012, seg=1), ring(.246, .034, (0, y, z + .018), 'z', BLACK, 22, 6), *[stud((.250 * math.cos(a), y + .250 * math.sin(a), z + .045), (0, 0, 1), .015, ST) for a in (2 * math.pi * i / 8 for i in range(8))], *[hose([(s * .190, y + .150, z), (s * .330, y + .260, z - .040), (s * .480, y + .290, z - .240), (s * .560, y + .230, z - .400)], .024, RU, 7, fillet=.09, n=3) for s in (-1, 1)])
b.add('core', *[ring(.060 + i * .046, .023, (x, y, z + .010 + .012 * (i % 2)), 'z', BR, 20, 5) for i in range(3)], hp.cyl(.206, .020, at=(x, y, z - .012), axis='z', mat=CORE, verts=20, bevel=0), hp.cyl(.040, .060, at=(x, y, z + .020), axis='z', mat=CORE, verts=12, bevel=.008, seg=1), *[B((.024, .390, .016), at=(x, y, z + .042), rot=(0, 0, a), mat=ST, bevel=.003, seg=1) for a in (45, -45)])

# ── neck and head: small, low, set forward; a visor with a slot and one lens
b.add('neck', *hp.rod((0, 1.94, -.150), (0, 2.08, -.290), .084, CA, 12, 0), *[ring(.096, .020, (0, 1.975 + i * .038, -.185 - i * .036), 'y', RU, 14, 4, rot=(-44, 0, 0)) for i in range(3)])
b.add('head', plate([(-.450, 1.985), (-.475, 2.110), (-.430, 2.205), (-.220, 2.225), (-.150, 2.150), (-.165, 2.020), (-.290, 1.960)], .270, mat=CREAM, bevel=.030), plate([(-.505, 2.150), (-.500, 2.205), (-.400, 2.250), (-.200, 2.262), (-.205, 2.225), (-.400, 2.205)], .310, mat=YE, bevel=.010), B((.230, .076, .040), at=(0, 2.110, -.468), rot=(-9, 0, 0), mat=BLACK, bevel=.010, seg=1), lens((0, 2.112, -.500), .046, depth=.026, ring=CA, seg=16), *[B((.150, .014, .016), at=(0, 2.008 + i * .024, -.458), mat=ST, bevel=0) for i in range(2)], *[knuckle((s * .146, 2.100, -.290), .052, .034, verts=12) for s in (-1, 1)])

# ── arms: rams, thick at the wrist; hands that are clamps round a bar
for s, u in ((1, 'r'), (-1, 'l')):
    S, E, W = (V(J[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'pauldron_{u}', shell([(s * .470, 2.070), (s * .640, 2.085), (s * .770, 2.020), (s * .830, 1.880), (s * .825, 1.780)][::s], .030, .400, at=(0, 0, .02), mat=CREAM, bevel=.010), B((.020, .040, .410), at=(s * .822, 1.800, .02), mat=YE, bevel=.004, seg=1), *[stud((s * .800, 1.960, q), (s, .4, 0), .016, ST) for q in (-.12, .16)])
    b.add(f'upperarm_{u}', hp.sphere(.128, at=tuple(S), mat=CA, seg=13, rings=8), hp.between(S.lerp(E, .16), S.lerp(E, .88), lambda L: [hp.cyl(.098, L, mat=CREAM, verts=14, bevel=.016, seg=1), ring(.100, .014, (0, -L * .28, 0), 'y', BLACK, 14, 4)]), ram(tuple(S + V(s * .02, -.08, .135)), tuple(E + V(0, .06, .110)), .030), knuckle(tuple(E), .092, .220, bolts=0, verts=13))
    b.add(f'forearm_{u}', hp.between(E.lerp(W, .08), E.lerp(W, .84), lambda L: [hp.cyl(.088, L, r2=.112, mat=CREAM, verts=14, bevel=.016, seg=1), ring(.108, .018, (0, L * .32, 0), 'y', CA, 14, 4)]), ram(tuple(E + V(s * .10, 0, 0)), tuple(W + V(s * .10, .04, .04)), .024, .5))
    x, y, z = W; b.add(f'hand_{u}', B((.170, .150, .150), at=(x, y, z + .030), mat=CA, bevel=.024, seg=1), *[plate([(z - .040, y + .070 * k), (z - .120, y + .074 * k), (z - .150, y + .030 * k), (z - .120, y + .022 * k), (z - .040, y + .026 * k)][::k], .044, at=(x + q, 0, 0), mat=ST, bevel=.008) for k in (-1, 1) for q in (-.055, .055)])

# ── legs: short and thick, magnets for soles
H, K, F = (V(J[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
for s, u in ((1, 'r'), (-1, 'l')):
    m = lambda v: V(v[0] * s, v[1], v[2]); h, k, a = m(H), m(K), m(F); q = a.x
    b.add(f'thigh_{u}', hp.strut(h, k, .150, .180, CA, .020), hp.between(h.lerp(k, .20), h.lerp(k, .78), lambda L: hp.cyl(.150, L, r2=.132, mat=CREAM, verts=15, bevel=.020, seg=1)), ram(tuple(h + V(0, -.05, .190)), tuple(k + V(0, .09, .150)), .034, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .100, .270, verts=14), hp.cyl(.092, .060, at=tuple(k + V(0, .010, -.110)), axis='z', mat=YE, verts=14, bevel=.012, seg=1), hp.between(k.lerp(a, .20), k.lerp(a, .92), lambda L: [hp.cyl(.128, L, r2=.158, mat=CREAM, verts=15, bevel=.018, seg=1), ring(.148, .016, (0, L * .26, 0), 'y', BLACK, 15, 4)]), ram(tuple(k + V(0, -.05, .140)), tuple(a + V(0, .07, .170)), .026, .5))
    b.add(f'foot_{u}', pin(a, (1, 0, 0), .076, .300, verts=11), plate([(-.330, .060), (-.320, .130), (-.170, .190), (.120, .200), (.250, .130), (.255, .060)], .300, at=(q, 0, 0), mat=CREAM, bevel=.026), B((.340, .030, .620), at=(q, .070, -.035), mat=BLACK, bevel=.006, seg=1), *[B((.330, .058, .170), at=(q, .030, z), mat=RED if z else ST, bevel=.010, seg=1) for z in (-.250, .190)])

# ── the magnet. A horseshoe 1.34 m across and 1.6 m high, 0.36 m deep: an arch, two legs, bare poles. Round each leg a winding, behind the arch a yoke with two bars to hold it by
X, Y, Z = J['magnet'][:3]; R, T, D = .500, .165, .360; YA = Y - .080 # middle of the bend
arc = lambda r, a0, a1, n: [(X + r * math.cos(t), YA + r * math.sin(t)) for t in (a0 + (a1 - a0) * i / n for i in range(n + 1))]
m = lambda *a: b.add('magnet', *a)
m(hp.prism([(X - R - T, Y + .200)] + arc(R + T, math.pi, 2 * math.pi, 18) + [(X + R + T, Y + .200), (X + R - T, Y + .200)] + arc(R - T, 2 * math.pi, math.pi, 14) + [(X - R + T, Y + .200)], D, at=(0, 0, Z), plane='xy', mat=RED, bevel=.022, seg=2))
for s in (-1, 1):
    m(*[hp.move(hp.box((T * 2 + .056, .030, D + .056), mat=BR, bevel=.012, seg=1), at=(X + s * R, Y - .020 + i * .034, Z)) for i in range(5)], *[B((T * 2 + .074, .018, D + .074), at=(X + s * R, Y - .045 + i * .176, Z), mat=BLACK, bevel=.004, seg=1) for i in range(2)])
    m(hp.rod((X + s * .42, Y - .270, Z + .270), (X + s * .42, Y + .040, Z + .270), .032, ST, 10, .004), *[B((.090, .060, .150), at=(X + s * .42, Y + q, Z + .215), mat=CA, bevel=.012, seg=1) for q in (-.270, .040)], hose([(X + s * .36, Y + .075, Z + .200), (X + s * .24, Y - .040, Z + .260), (X + s * .13, Y - .300, Z + .230)], .020, RU, 6, n=2))
    m(fit('lift_point', (X + s * .30, YA - .400, Z - D / 2), (0, 0, -1), .130))
m(plate([(X - .240, Y - .500), (X + .240, Y - .500), (X + .200, Y - .660), (X - .200, Y - .660)], .060, at=(0, 0, Z + .200), plane='xy', mat=BLACK, bevel=.012), hp.cyl(.090, .080, at=(X, Y - .580, Z + .240), axis='z', mat=CA, verts=14, bevel=.012, seg=1), *[stud((X + .062 * math.cos(a), Y - .580 + .062 * math.sin(a), Z + .280), (0, 0, 1), .012, ST) for a in (.8, 2.36, 3.93, 5.5)], hp.decal('hazard_short', (X, Y - .580, Z - D / 2), (0, 0, -1), height=.110))
for s, u in ((-1, 'l'), (1, 'r')):
    p = lambda *a: b.add(f'pole_{u}', *a); x = X + s * R
    p(B((T * 2, .300, D), at=(x, Y + .345, Z), mat=RED, bevel=.022, seg=2), B((T * 2 + .006, .280, D + .006), at=(x, Y + .625, Z), mat=ST, bevel=.030, seg=2), B((T * 2 + .022, .026, D + .022), at=(x, Y + .490, Z), mat=CA, bevel=.006, seg=1), B((.150, .034, .010), at=(x, Y + .620, Z - D / 2 - .006), mat=BLACK, bevel=0), *([B((.034, .150, .010), at=(x, Y + .620, Z - D / 2 - .006), mat=BLACK, bevel=0)] if s > 0 else []))
# what it catches: slugs, rivets and scraps, crusted to the inner faces and the bend
for i in range(1, 6):
    x, y, z = J[f'catch_{i}'][:3]; s = 1 if x < X else -1; q = []
    for k in range(13):
        if i < 5: at = (x - s * .008 + s * abs(rnd.gauss(0, .022)), y + rnd.uniform(-.105, .105), z + rnd.uniform(-.150, .150)); n = (s, rnd.uniform(-.7, .7), rnd.uniform(-.7, .7))
        else: a = rnd.uniform(-2.35, -.80); at = (X + (R - T - .012) * math.cos(a), YA + (R - T - .012) * math.sin(a), z + rnd.uniform(-.150, .150)); n = (-math.cos(a) + rnd.uniform(-.6, .6), -math.sin(a), rnd.uniform(-.7, .7))
        N = V(n).normalized(); q += hp.rod(tuple(V(at) - N * .012), tuple(V(at) + N * rnd.uniform(.030, .062)), rnd.uniform(.010, .018), BR if k % 3 else ST, 5, 0)
    b.add(f'catch_{i}', *q)
# the air between the poles, when there is something in it: thin arcs, drawn in the violet of the coils
x, y, z = J['field'][:3]
for i, (h_, d) in enumerate(((-.16, .05), (.02, -.06), (.17, .03))): b.add('field', hp.tube([(x + (R - T) * k, y + h_ + .075 * (1 - k * k) * (1 if i else -.6), z + d) for k in (-1, -.6, -.2, .2, .6, 1)], .0085, CORE, 5))
b.finish(reach=.46)
