"""Mason: a walking scaffold, 2.2 m, and a lantern above that. Tarred poles and putlogs lashed with iron couplers for a trunk, a leather apron before it, an iron head with one lens under a mason's square cap; on its back a hod with three blocks of salt (load_1..3) and a lantern, in its right hand a maul,
for a left hand a pair of lifting tongs. Over all that it wears its coat: salt stones sawn and laid in courses on the chest, the back, the hips, the shoulders and the thighs, seven parts of their own (coat_*), which the rain takes one after the other. The block it throws is a joint of its own (block)."""
from robo import *
import random
b = Bot('mason', 82); B = hp.box; J = b.j; rnd = random.Random(12); WOOD = HEAT; SALT = HULL
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)
def pole(a, c, r=.036, v=8): return hp.rod(a, c, r, WOOD, v, 0)
def coupler(at, r=.050, axis='y'): return [hp.cyl(r, .050, at=at, axis=axis, mat=CA, verts=9, bevel=.004, seg=1), stud((at[0], at[1], at[2] - r), (0, 0, -1), .013, ST)]

# ── pelvis: two putlogs across, a tool belt, the lower half of the apron
b.add('pelvis', B((.340, .150, .240), at=(0, 1.00, .05), mat=CA, bevel=.022, seg=1), *[hp.rod((-.30, 1.075, z), (.30, 1.075, z), .034, WOOD, 8, 0) for z in (-.085, .175)], B((.400, .064, .320), at=(0, 1.085, .045), mat=RU, bevel=.012, seg=1), B((.084, .076, .020), at=(0, 1.085, -.122), mat=BR, bevel=.006, seg=1), *[hp.cyl(.040, .030, at=(s * .285, 1.075, z), axis='x', mat=CA, verts=9, bevel=0) for s in (-1, 1) for z in (-.085, .175)],
      plate([(-.170, 1.060), (.170, 1.060), (.205, .700), (.150, .655), (-.150, .655), (-.205, .700)], .020, at=(0, 0, -.150), plane='xy', mat=OR, bevel=.006), B((.300, .016, .012), at=(0, .720, -.163), mat=YE, bevel=0), *[hp.move([hp.cyl(.012, .160, mat=ST, verts=6, bevel=0), hp.cyl(.020, .070, at=(0, .100, 0), mat=WARN, verts=7, bevel=0)], at=(-.212 - i * .012, .985, -.030 + i * .052), rot=(6 - i * 8, 0, -6)) for i in range(3)])
for s in (-1, 1): b.add('pelvis', knuckle((s * .185, .945, .03), .080, .095, verts=12))
b.add('spine', *[hp.cyl(.112 if i % 2 else .096, .044, at=(0, 1.120 + i * .042, .055), mat=RU, verts=12, bevel=0) for i in range(4)], *[ram((s * .150, 1.07, .000), (s * .215, 1.34, -.020), .024, .52) for s in (-1, 1)])

# ── chest: four standards with ledgers round them and a brace across the back; inside it an iron drum; the bib of the apron
b.add('chest', hp.cyl(.205, .470, at=(0, 1.515, .020), mat=CA, verts=16, bevel=.030, seg=1), *[ring(.206, .014, (0, y, .020), 'y', ST, 16, 4) for y in (1.36, 1.66)])
for s in (-1, 1):
    for z in (-.215, .245): b.add('chest', pole((s * .300, 1.270, z), (s * .300, 1.880, z)), hp.cyl(.040, .030, at=(s * .300, 1.880, z), mat=CA, verts=8, bevel=.004, seg=1))
    for y in (1.345, 1.735): b.add('chest', pole((s * .345, y, -.300), (s * .345, y, .330), .032), *[coupler((s * .318, y, z), .050) for z in (-.215, .245)])
    b.add('chest', hp.cyl(.108, .150, at=(s * .395, 1.64, .02), axis='x', mat=CA, verts=14, bevel=.012, seg=1))
for y, z in ((1.300, -.262), (1.780, -.262), (1.300, .290), (1.780, .290)): b.add('chest', pole((-.390, y, z), (.390, y, z), .032))
b.add('chest', pole((-.330, 1.300, .305), (.330, 1.780, .305), .024, 7), plate([(-.135, 1.735), (.135, 1.735), (.190, 1.300), (.175, 1.180), (-.175, 1.180), (-.190, 1.300)], .020, at=(0, 0, -.306), plane='xy', mat=OR, bevel=.006), B((.150, .090, .014), at=(0, 1.590, -.320), mat=OR, bevel=.004, seg=1), hp.tube([(-.120, 1.735, -.306), (-.150, 1.830, -.200), (-.120, 1.850, .000), (.120, 1.850, .000), (.150, 1.830, -.200), (.120, 1.735, -.306)], .014, RU, 5), *[hp.move(hp.cyl(.010, .180, mat=m, verts=6, bevel=0), at=(q, 1.665, -.330), rot=(0, 0, q * 60)) for q, m in ((-.045, ST), (.0, YE), (.042, BR))], hp.decal('num_07', (0, 1.440, -.3185), (0, 0, -1), height=.110), fit('max_load', (0, 1.330, -.3185), (0, 0, -1), .20))

# ── neck and head: an iron box on a sprung neck, a lens, a grille for a mouth, a square paper cap in brass sheet
b.add('neck', *hp.rod((0, 1.74, -.110), (0, 1.86, -.205), .050, CA, 10, 0), *[ring(.062, .015, (0, 1.770 + i * .028, -.130 - i * .024), 'y', RU, 12, 4, rot=(-40, 0, 0)) for i in range(3)])
b.add('head', plate([(-.365, 1.800), (-.375, 1.930), (-.345, 1.985), (-.130, 1.985), (-.095, 1.915), (-.120, 1.810), (-.250, 1.775)], .230, mat=CA, bevel=.020), lens((0, 1.905, -.380), .042, depth=.026, ring=BR, seg=16), *[B((.130, .010, .014), at=(0, 1.825 + i * .018, -.366), mat=ST, bevel=0) for i in range(2)], *[knuckle((s * .122, 1.900, -.220), .034, .026, verts=10) for s in (-1, 1)], B((.262, .020, .070), at=(0, 1.975, -.390), rot=(-10, 0, 0), mat=YE, bevel=.005, seg=1), B((.254, .100, .262), at=(0, 2.030, -.235), mat=YE, bevel=.010, seg=1, taper=(1.06, 1.06)), B((.262, .018, .272), at=(0, 1.992, -.235), mat=DK, bevel=.004, seg=1), B((.264, .010, .230), at=(0, 2.082, -.235), mat=DK, bevel=0))

# ── the hod: a trough of boards on two poles behind the shoulders, straps, and a lantern on a hook
h = lambda *a: b.add('hod', *a)
h(*[pole((s * .215, 1.250, .355), (s * .215, 2.340, .430), .030) for s in (-1, 1)], hp.move(B((.660, .036, .330), mat=WOOD, bevel=.006, seg=1), at=(0, 1.600, .525), rot=(-9, 0, 0)), *[hp.move(B((.034, .300, .330), mat=WOOD, bevel=.006, seg=1), at=(s * .338, 1.735, .520), rot=(-9, 0, s * -6)) for s in (-1, 1)], hp.move(B((.640, .500, .030), mat=WOOD, bevel=.006, seg=1), at=(0, 1.850, .372), rot=(-4, 0, 0)), *[hp.move(B((.020, .040, .350), mat=CA, bevel=0), at=(s * .358, y, .518), rot=(-9, 0, s * -6)) for s in (-1, 1) for y in (1.640, 1.830)], pole((-.300, 2.290, .425), (.300, 2.290, .425), .026, 7), *[coupler((s * .215, 2.290, .425), .042) for s in (-1, 1)], *[hp.tube([(s * .150, 1.800, .350), (s * .150, 1.900, .100), (s * .150, 1.880, -.100)], .016, RU, 5) for s in (-1, 1)])
x, y, z = J['core'][:3]; h(hp.tube([(-.30, 2.290, .425), (x, 2.300, z), (x, y + .150, z)], .010, CA, 5), hp.lathe([(0, .150), (.020, .140), (.026, .115), (.070, .085), (.072, .076), (.052, .076)], at=(x, y, z), mat=DK, verts=10), hp.lathe([(.056, -.066), (.070, -.074), (.070, -.092), (0, -.094)], at=(x, y, z), mat=DK, verts=10), *[hp.rod((x + .056 * math.cos(a), y - .070, z + .056 * math.sin(a)), (x + .056 * math.cos(a), y + .080, z + .056 * math.sin(a)), .005, BR, 4, 0) for a in (.4, 1.97, 3.54, 5.11)])
b.add('core', hp.cyl(.044, .130, at=(x, y + .004, z), mat=CORE, verts=10, bevel=.008, seg=1))
def stone(size, at, rot=(0, 0, 0), bevel=.012): return B(size, at=at, rot=rot, mat=SALT, bevel=bevel, seg=1)
for i in (1, 2, 3): x, y, z = J[f'load_{i}'][:3]; b.add(f'load_{i}', stone((.300, .270, .290), (x, y, z), (-9, rnd.uniform(-6, 6), rnd.uniform(-2, 2)), .016))

# ── arms: poles with iron elbows; tongs on the left, a gauntlet on the right
for s, u in ((-1, 'l'), (1, 'r')):
    S, E, W = (V(J[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand'))
    b.add(f'pauldron_{u}', shell([(s * .400, 1.800), (s * .520, 1.812), (s * .620, 1.758), (s * .660, 1.660)][::s], .018, .260, at=(0, 0, .02), mat=CA, bevel=.005))
    b.add(f'upperarm_{u}', hp.sphere(.090, at=tuple(S), mat=CA, seg=10, rings=6), *[hp.rod(tuple(S + V(0, 0, q)), tuple(E + V(0, 0, q)), .040, WOOD, 8, 0) for q in (-.036, .040)], hp.between(S.lerp(E, .44), S.lerp(E, .60), lambda L: hp.cyl(.088, L, mat=CA, verts=10, bevel=.006, seg=1)), ram(tuple(S + V(s * .02, -.10, .10)), tuple(E + V(0, .06, .085)), .024), pin(E, (1, 0, 0), .070, .190, verts=11))
    b.add(f'forearm_{u}', hp.strut(E, W, .080, .092, CA, .012), hp.between(E.lerp(W, .14), E.lerp(W, .82), lambda L: [hp.cyl(.080, L, r2=.092, mat=OR, verts=11, bevel=.010, seg=1), *[ring(.086 + i * .004, .010, (0, (-.30 + i * .32) * L, 0), 'y', RU, 11, 4) for i in range(3)]]))
x, y, z = J['hand_r'][:3]; b.add('hand_r', B((.110, .100, .110), at=(x, y, z + .010), mat=CA, bevel=.014, seg=1), *[B((.026, .086, .050), at=(x + q, y - .016, z - .060), mat=RU, bevel=.008, seg=1) for q in (-.038, 0, .038)])
x, y, z = J['hand_l'][:3]; b.add('hand_l', B((.100, .090, .110), at=(x, y, z + .010), mat=CA, bevel=.014, seg=1), hp.cyl(.030, .120, at=(x, y, z - .070), axis='x', mat=ST, verts=9, bevel=.004, seg=1), *[plate([(z - .050, y + .020), (z - .160, y + k * .150), (z - .330, y + k * .165), (z - .365, y + k * .085), (z - .335, y + k * .110), (z - .180, y + k * .100), (z - .075, y - .020)], .036, at=(x + k * .012, 0, 0), mat=ST, bevel=.006) for k in (-1, 1)])

# ── the maul: an ash handle along the hand's forward axis, a barrel of a head with two iron bands
x, y, z = J['maul'][:3]; hx, hy, hz = J['maul_tip'][:3]
b.add('maul', hp.rod((x, y + .01, z + .260), (x, hy, hz + .040), .024, WOOD, 8, 0), hp.cyl(.031, .200, at=(x, y + .008, z), axis='z', mat=RU, verts=9, bevel=0), hp.cyl(.128, .400, at=(hx, hy, hz), mat=WOOD, verts=14, bevel=.018, seg=1), *[hp.cyl(.137, .046, at=(hx, hy + q, hz), mat=CA, verts=14, bevel=.004, seg=1) for q in (-.135, .135)], *[hp.cyl(.108, .024, at=(hx, hy + q, hz), mat=ST, verts=14, bevel=.006, seg=1) for q in (-.205, .205)], hp.rod((hx, hy, hz - .125), (hx, hy, hz - .155), .034, ST, 7, 0))

# ── legs: two standards each, iron knees, base plates for feet, as under any scaffold
H, K, A = (V(J[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
for s, u in ((1, 'r'), (-1, 'l')):
    m = lambda v: V(v[0] * s, v[1], v[2]); h_, k, a = m(H), m(K), m(A); q = a.x
    b.add(f'thigh_{u}', *[hp.rod(tuple(h_ + V(o, 0, 0)), tuple(k + V(o, 0, 0)), .040, WOOD, 8, 0) for o in (-.044, .044)], hp.between(h_.lerp(k, .30), h_.lerp(k, .46), lambda L: B((.190, L, .100), mat=CA, bevel=.010, seg=1)), hp.between(h_.lerp(k, .66), h_.lerp(k, .80), lambda L: B((.190, L, .100), mat=CA, bevel=.010, seg=1)), ram(tuple(h_ + V(0, -.03, .125)), tuple(k + V(0, .10, .105)), .026, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .076, .200, verts=12), hp.cyl(.070, .030, at=tuple(k + V(0, .005, -.080)), axis='z', mat=YE, verts=12, bevel=.006, seg=1), *[hp.rod(tuple(k + V(o, 0, 0)), tuple(a + V(o, .02, 0)), .036, WOOD, 8, 0) for o in (-.046, .046)], hp.between(k.lerp(a, .34), k.lerp(a, .50), lambda L: B((.180, L, .094), mat=CA, bevel=.010, seg=1)), ram(tuple(k + V(0, -.03, .110)), tuple(a + V(0, .06, .110)), .020, .5))
    b.add(f'foot_{u}', pin(a, (1, 0, 0), .052, .200, verts=10), hp.cyl(.060, .080, at=(q, .090, .050), mat=ST, verts=10, bevel=0), B((.260, .030, .420), at=(q, .055, -.010), mat=CA, bevel=.008, seg=1), plate([(-.260, .040), (-.250, .090), (-.150, .110), (-.120, .040)], .240, at=(q, 0, 0), mat=ST, bevel=.008), B((.270, .036, .440), at=(q, .018, -.010), mat=WOOD, bevel=.006, seg=1), *[stud((q + e * .100, .072, zz), (0, 1, 0), .013, ST) for e in (-1, 1) for zz in (-.090, .160)])

# ── the coat. Sawn stones in courses, a joint of a finger between them, no two sticking out alike
def course(put, u0, u1, y, hgt, thick, n, off=0):
    """One course from u0 to u1: n stones, staggered by off of a stone. put(u, y, size along, size up, thick, jut)."""
    w = (u1 - u0) / n; e = [u0] + [u0 + w * (i + off) for i in range(1 if off else 1, n + (1 if off else 0))] + [u1]
    return [put((p + q) / 2, y, q - p - .012, hgt - .012, thick, rnd.uniform(-.012, .016)) for p, q in zip(e, e[1:]) if q - p > .05]
front = lambda z: lambda u, y, w, h, t, j: stone((w, h, t), (u, y, z - j), (0, rnd.uniform(-1.5, 1.5), rnd.uniform(-1, 1)))
side = lambda x, s: lambda u, y, w, h, t, j: stone((t, h, w), (x + s * j, y, u), (rnd.uniform(-1, 1), rnd.uniform(-1.5, 1.5), 0))
c = lambda *a: b.add('coat_c', *a) # chest: a wall in front with room for the head above it, and one down each side
c(*[course(front(-.392), -.400, .400, 1.330 + i * .148, .148, .135, 3 + i % 2, 0) for i in range(3)], *[stone((.215, .150, .130), (s * .290, 1.772, -.385), (0, 0, s * -4)) for s in (-1, 1)], *[course(side(s * .420, s), -.290, .330, 1.300 + i * .135, .135, .090, 2 + i % 2) for s in (-1, 1) for i in range(2)])
b.add('coat_b', *course(front(-.250), -.300, .300, 1.185, .120, .120, 3), *[stone((.110, .115, .260), (s * .340, 1.185, -.060)) for s in (-1, 1)])
p = lambda *a: b.add('coat_p', *a)
p(*course(front(-.225), -.310, .310, 1.050, .135, .125, 4), *course(front(-.232), -.245, .245, .915, .130, .115, 2), *[o for s in (-1, 1) for o in course(side(s * .368, s), -.150, .270, 1.045, .135, .110, 2)], *course(lambda u, y, w, h, t, j: stone((w, h, t), (u, y, .300 + j)), -.300, .300, 1.045, .135, .110, 3))
for s, u in ((-1, 'l'), (1, 'r')):
    k = lambda *a: b.add(f'coat_{u}', *a)
    k(stone((.240, .125, .200), (s * .500, 1.880, -.085), (0, 0, s * -10)), stone((.240, .120, .200), (s * .505, 1.878, .125), (0, 0, s * -9)), stone((.120, .190, .185), (s * .700, 1.725, -.080), (0, 0, s * -5)), stone((.120, .185, .190), (s * .702, 1.728, .118), (0, 0, s * -4)), stone((.105, .120, .300), (s * .690, 1.570, .020), (0, 0, s * -3)))
    t = lambda *a: b.add(f'coat_t{u}', *a); q = J[f'thigh_{u}'][0]
    t(*[stone((.215, .125, .110), (q + s * .020, .845 - i * .130, -.115 - i * .034), (14, 0, 0)) for i in range(2)], *[stone((.090, .125, .190), (q + s * .150, .835 - i * .130, .010 - i * .034), (14, 0, 0)) for i in range(2)])

# ── the block in its tongs, a stone as they come out of the wall, with the lewis holes in its side
x, y, z = J['block'][:3]; b.add('block', stone((.440, .340, .360), (x, y, z), (0, 0, 0), .022), *[B((.050, .012, .090), at=(x + e * .10, y + .168, z), mat=DK, bevel=0) for e in (-1, 1)], *[stone((rnd.uniform(.08, .14), .050, rnd.uniform(.08, .13)), (x + e * .15, y + f * .160, z + g * .11), (rnd.uniform(-12, 12), rnd.uniform(-30, 30), 0), .012) for e in (-1, 1) for f in (-1, 1) for g in (-1, 1)])
b.finish(reach=.42)
