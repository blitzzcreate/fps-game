"""Registrar: a clerk of Head Office, 2.15 m and nearly a tonne. Its body is a card index in ink-navy enamel, its head an adding machine with spectacles, a green eyeshade and a strip of paper still
coming out; black sleeve guards, brass garters. In the right hand a hole punch the size of an anvil. In front of it a ledger as big as a door: two steel covers bound in red, with brass corners, that
open flat into a wall and stand on spikes."""
from robo import *
b = Bot('registrar', 43); B = hp.box
def fit(name, at, n, w, **k): r = hp.DECALS['rects'][name]; return hp.decal(name, at, n, height=w * r[3] / r[2], **k)

# ── pelvis and waist
b.add('pelvis', B((.36, .18, .28), at=(0, .97, .05), mat=CA, bevel=.026, seg=1), plate([(-.18, 1.085), (.18, 1.085), (.17, .90), (.06, .82), (-.06, .82), (-.17, .90)], .036, at=(0, 0, -.115), plane='xy', mat=OR, bevel=.007), B((.40, .046, .32), at=(0, 1.080, .045), mat=DK, bevel=.012, seg=1), B((.085, .060, .018), at=(0, 1.080, -.122), mat=BR, bevel=.004, seg=1), B((.050, .030, .020), at=(0, 1.080, -.124), mat=DK, bevel=0), B((.30, .13, .08), at=(0, .985, .215), mat=OR, bevel=.014, seg=1))
for s in (-1, 1): b.add('pelvis', knuckle((s * .170, .92, .03), .088, .10, verts=14))
b.add('spine', *[hp.cyl(.115 if i % 2 else .098, .042, at=(0, 1.115 + i * .040, .06), mat=CA if i % 2 else RU, verts=16, bevel=.005 if i % 2 else 0, seg=1) for i in range(4)], *[ram((s * .145, 1.06, z), (s * .205, 1.30, z * 1.2), .025, .52) for s in (-1, 1) for z in (-.05, .15)])

# ── chest: a card index. A shell with sloping shoulders, four by three drawers in the front, some not quite shut
b.add('chest', plate([(-.250, 1.280), (-.262, 1.700), (-.200, 1.765), (.200, 1.785), (.300, 1.700), (.305, 1.400), (.215, 1.265), (-.12, 1.250)], .76, mat=OR, bevel=.026), B((.60, .070, .40), at=(0, 1.262, .02), mat=DK, bevel=.018, seg=1), *[plate([(-.258, 1.285), (-.272, 1.700), (-.206, 1.776), (.204, 1.797), (.190, 1.772), (-.186, 1.752), (-.246, 1.690), (-.238, 1.300)], .030, at=(x, 0, 0), mat=BR, bevel=.004) for x in (-.352, .352)])
b.add('chest', B((.640, .385, .030), at=(0, 1.500, -.262), mat=DK, bevel=.006, seg=1))
OUT = {(0, 2): .034, (2, 1): .060, (3, 0): .018}
for i in range(4):
    for j in range(3):
        x, y, o = -.234 + i * .156, 1.382 + j * .118, OUT.get((i, j), 0); z = -.279 - o
        b.add('chest', B((.142, .104, .030 + o), at=(x, y, z + o / 2), mat=OR, bevel=.005, seg=1), B((.078, .034, .006), at=(x, y + .022, z - .016), mat=BR, bevel=0), B((.066, .024, .007), at=(x, y + .022, z - .0175), mat=HULL, bevel=0), hp.cyl(.0135, .022, at=(x, y - .022, z - .024), axis='z', mat=BR, verts=8, bevel=.003, seg=1), *([B((.118, .018, o * .8), at=(x, y + .058, z + o * .35), mat=HULL, bevel=0)] if o > .03 else []))
b.add('chest', *[studs((s * .368, 1.32, -.262), (s * .368, 1.67, -.266), 4, (s * .3, 0, -1), .009, BR) for s in (-1, 1)], fit('service', (0, 1.725, -.242), (0, .72, -.7), .17), hp.decal('haulage', (.381, 1.55, .04), (1, 0, 0), height=.036), hp.decal('leak_oil_1', (-.381, 1.52, .12), (-1, 0, 0), height=.20))
# back: pigeonholes full of rolled returns, a message tube going in at the shoulder, the pump
b.add('chest', B((.58, .40, .13), at=(0, 1.540, .345), mat=DK, bevel=.012, seg=1), *[B((.60, .018, .145), at=(0, y, .350), mat=CA, bevel=.003, seg=1) for y in (1.345, 1.475, 1.605, 1.735)], *[B((.016, .38, .145), at=(x, 1.54, .350), mat=CA, bevel=0) for x in (-.295, -.10, .10, .295)])
rolls = [(-.24, 0, .040), (-.155, 0, .034), (-.05, 0, .046), (.045, 0, .032), (.15, 0, .038), (.235, 0, .044), (-.23, 1, .046), (-.14, 1, .032), (0, 1, .050), (.16, 1, .044), (.25, 1, .030), (-.25, 2, .032), (-.17, 2, .046), (-.045, 2, .036), (.05, 2, .042), (.20, 2, .048)]
b.add('chest', *[hp.cyl(r, .10 + .03 * (k % 3), at=(x, 1.356 + n * .130 + r, .385 + .006 * (k % 3)), axis='z', mat=HULL if k % 4 else YE, verts=9, bevel=0) for k, (x, n, r) in enumerate(rolls)], *[hp.cyl(r * .5, .006, at=(x, 1.356 + n * .130 + r, .437 + .021 * (k % 3)), axis='z', mat=DK, verts=7, bevel=0) for k, (x, n, r) in enumerate(rolls)])
b.add('chest', hp.tube(hp.fillet_path([(-.26, 1.70, .33), (-.26, 1.90, .33), (-.26, 1.90, .10), (-.26, 1.74, .10)], .07, 4), .046, BR, 12), *[hp.cyl(.054, .024, at=(-.26, y, z), mat=DK, verts=12, bevel=.004, seg=1) for y, z in ((1.80, .33), (1.80, .10))], hp.cyl(.060, .12, at=(.27, 1.79, .22), mat=CA, verts=14, bevel=.010, seg=1), hp.cyl(.064, .020, at=(.27, 1.81, .22), mat=BR, verts=14, bevel=.003, seg=1), hose([(.27, 1.84, .22), (.30, 1.92, .14), (.41, 1.86, .06), (.43, 1.72, .04)], .014))
for s in (-1, 1): b.add('chest', hp.cyl(.108, .12, at=(s * .405, 1.62, .02), axis='x', mat=CA, verts=16, bevel=.012, seg=1))
b.add('chest', hp.cyl(.130, .060, at=(0, 1.765, -.10), rot=(-16, 0, 0), mat=CA, verts=16, bevel=.012, seg=1), hp.cyl(.142, .022, at=(0, 1.752, -.096), rot=(-16, 0, 0), mat=HULL, verts=16, bevel=.004, seg=1))   # a paper collar

# ── neck and head
b.add('neck', *hp.rod((0, 1.76, -.10), (0, 1.86, -.19), .054, CA, 12, 0), *[ring(.063, .015, (0, 1.785 + i * .026, -.118 - i * .024), 'y', RU, 12, 4, rot=(-40, 0, 0)) for i in range(3)])
b.add('head', plate([(-.385, 1.830), (-.392, 1.955), (-.365, 2.010), (-.215, 2.055), (-.130, 2.035), (-.105, 1.930), (-.140, 1.835), (-.270, 1.812)], .255, at=(0, 0, 0), mat=CA, bevel=.018), B((.205, .075, .014), at=(0, 1.920, -.390), mat=DK, bevel=.004, seg=1), *[lens((s * .054, 1.921, -.404), .033, depth=.020, ring=BR, seg=16) for s in (-1, 1)], hp.tube([(-.012, 1.927, -.412), (0, 1.934, -.415), (.012, 1.927, -.412)], .0050, BR, 5), *[hp.tube([(s * .098, 1.924, -.406), (s * .134, 1.930, -.385), (s * .136, 1.932, -.210), (s * .134, 1.905, -.180)], .0052, BR, 5) for s in (-1, 1)])
b.add('head', *[B((.030, .014, .012), at=(-.066 + i * .033, 1.852 + j * .018, -.392 + j * -.001), mat=HULL if (i + j) % 3 else WARN, bevel=0) for i in range(5) for j in range(2)], B((.150, .012, .030), at=(0, 1.834, -.380), mat=ST, bevel=0), shell([(-.396, 1.834), (-.418, 1.812), (-.424, 1.765), (-.412, 1.716), (-.420, 1.690)], .0025, .105, rot=(0, 90, 0), mat=HULL, bevel=0), hp.cyl(.040, .150, at=(0, 2.058, -.175), axis='x', mat=HULL, verts=14, bevel=0), *[hp.cyl(.047, .010, at=(s * .080, 2.058, -.175), axis='x', mat=DK, verts=14, bevel=0) for s in (-1, 1)], *hp.rod((.128, 2.010, -.115), (.150, 1.985, -.345), .010, YE, 6, 0))
# the eyeshade: a green peak on a band
arc = [(.176 * math.sin(a), -.255 - .176 * math.cos(a)) for a in [math.radians(-78 + i * 156 / 10) for i in range(11)]]; tip = [(.212 * math.sin(a), -.262 - .268 * math.cos(a)) for a in [math.radians(74 - i * 148 / 10) for i in range(11)]]
b.add('head', hp.move(hp.prism(arc + tip, .012, plane='xz', mat=YE, bevel=.003, seg=1), at=(0, 1.998, 0)), hp.move(hp.lathe([(.150, 1.984), (.156, 1.986), (.156, 2.016), (.150, 2.018)], mat=DK, verts=20), at=(0, 0, -.250), scale=(1, 1, 1.02)))

# ── arms: brass garters on the sleeves, black guards from the elbow to the wrist
for s, u in ((-1, 'l'), (1, 'r')):
    S, E, W = (V(b.j[f'{n}_{u}'][:3]) for n in ('upperarm', 'forearm', 'hand')); X = lambda *q: [(s * x, y) for x, y in q]
    for r0, y0, m in ((0, 0, OR), (.016, -.090, OR)): o = X((.385, 1.835 + y0), (.520, 1.850 + y0), (.655 + r0, 1.780 + y0), (.712 + r0, 1.665 + y0), (.708 + r0, 1.600 + y0)); b.add(f'pauldron_{u}', shell(o if s > 0 else list(reversed(o)), .020, .40 - r0 * 2, at=(0, 0, .02), mat=m, bevel=.005))
    b.add(f'pauldron_{u}', *[hp.tube([(s * .400, 1.842, z), (s * .520, 1.856, z), (s * .658, 1.784, z), (s * .716, 1.668, z)], .008, BR, 5) for z in (-.184, .224)], *([hp.decal('num_07', (.690, 1.725, .02), (1, .5, 0), height=.10)] if s > 0 else []))
    b.add(f'upperarm_{u}', hp.sphere(.098, at=tuple(S), mat=CA, seg=12, rings=7), hp.between(S.lerp(E, .16), S.lerp(E, .92), lambda L: [hp.cyl(.082, L, mat=OR, verts=14, bevel=.012, seg=1), hp.cyl(.088, .030, at=(0, -L * .12, 0), mat=BR, verts=14, bevel=.005, seg=1)]), ram(tuple(S + V(s * .02, -.10, .11)), tuple(E + V(0, .06, .085)), .026), pin(E, (1, 0, 0), .068, .19, verts=12))
    b.add(f'forearm_{u}', hp.between(E, W, lambda L: [hp.cyl(.090, L * .72, at=(0, L * .02, 0), r2=.078, mat=DK, verts=14, bevel=.010, seg=1), *[hp.cyl(.088 - .010 * k, .018, at=(0, -L * .32 + L * .66 * k, 0), mat=RU, verts=14, bevel=0) for k in (0, 1)], hp.cyl(.055, L * .22, at=(0, L * .42, 0), mat=CA, verts=10, bevel=0)]), stud(tuple(E.lerp(W, .3) + V(s * .088, .01, 0)), (s, 0, 0), .014, BR))
b.add('hand_l', B((.115, .10, .12), at=(-.52, 1.02, -.20), mat=CA, bevel=.014, seg=1), *[B((.026, .080, .050), at=(-.52 + x, 1.005, -.270), mat=RU, bevel=.008, seg=1) for x in (-.040, 0, .040)])

# ── the punch: a C-frame with a long lever on top, a magazine of blanks underneath, and the die that jumps out of its mouth
x, y = .58, 1.04; h = lambda *a: b.add('hand_r', *a)
h(plate([(-.50, .955), (-.52, 1.000), (-.52, 1.120), (-.44, 1.155), (.06, 1.150), (.15, 1.085), (.14, .940), (.02, .885), (-.20, .885), (-.24, .930)], .180, at=(x, 0, 0), mat=DK, bevel=.014), B((.194, .075, .24), at=(x, 1.060, -.12), mat=OR, bevel=.010, seg=1), B((.196, .018, .40), at=(x, 1.005, -.24), mat=BR, bevel=.003, seg=1), hp.cyl(.098, .045, at=(x, y, -.500), axis='z', mat=ST, verts=18, bevel=.008, seg=1), hp.cyl(.106, .018, at=(x, y, -.470), axis='z', mat=BR, verts=18, bevel=.003, seg=1), hp.cyl(.088, .13, at=(x, .905, -.33), axis='z', mat=CA, verts=16, bevel=.008, seg=1), *[hp.cyl(.092, .012, at=(x, .905, z), axis='z', mat=ST, verts=16, bevel=0) for z in (-.29, -.33, -.37)], hp.cyl(.050, .15, at=(x, .905, -.33), axis='z', mat=BR, verts=10, bevel=0),
  hp.tube(hp.fillet_path([(x, 1.150, .06), (x, 1.245, .02), (x, 1.275, -.16), (x, 1.250, -.38)], .05, 3), .022, ST, 8), hp.cyl(.032, .11, at=(x, 1.247, -.40), axis='z', mat=WARN, verts=10, bevel=.008, seg=1), hp.cyl(.040, .11, at=(x, 1.150, .06), axis='x', mat=CA, verts=12, bevel=.005, seg=1), *[hp.rod((x + q, 1.12, -.10), (x + q * .6, 1.265, -.17), .010, CH, 6, 0) for q in (-.04, .04)], hose([(x + .09, 1.09, .10), (x + .17, 1.13, .15), (x + .15, 1.26, .12), (x + .07, 1.27, .03)], .012), hp.decal('lbl_pinch', (x + .0915, 1.095, -.34), (1, 0, 0), height=.075), hp.decal('hazard_short', (x - .0915, 1.10, -.30), (-1, 0, 0), height=.045, uspan=(0, .55)))
b.add('punch', hp.lathe([(.052, .02), (.052, .10), (.066, .115), (.070, .185), (.062, .215), (.046, .205), (.040, .10), (0, .10)], at=(x, y, -.52), axis='z', rot=(0, 180, 0), mat=CH, verts=16), hp.lathe([(.0705, .135), (.076, .140), (.076, .160), (.0705, .165)], at=(x, y, -.52), axis='z', rot=(0, 180, 0), mat=BR, verts=16), *[B((.012, .012, .03), at=(x + .056 * math.cos(a), y + .056 * math.sin(a), -.742), mat=BLADE, bevel=0) for a in (0, 1.57, 3.14, 4.71)])

# ── legs: straight pressed trousers in navy with a dark seam, broad black shoes
H, K, A = (V(b.j[f'{n}_r'][:3]) for n in ('thigh', 'shin', 'foot'))
def leg(s, u):
    m = lambda v: V(v[0] * s, v[1], v[2]); h_, k, a = m(H), m(K), m(A)
    b.add(f'thigh_{u}', hp.strut(h_, k, .130, .150, CA, .018), hp.between(h_.lerp(k, .06), h_.lerp(k, .88), lambda L: [B((.210, L, .034), at=(0, 0, -.096), mat=OR, bevel=.009, seg=1, taper=(1.12, 1)), B((.034, L * .94, .160), at=(s * .100, 0, -.015), mat=OR, bevel=.007, seg=1), B((.022, L * .98, .040), at=(0, 0, -.100), mat=DK, bevel=.004, seg=1)]), ram(tuple(h_ + V(0, -.03, .15)), tuple(k + V(0, .10, .12)), .028, .55))
    b.add(f'shin_{u}', pin(k, (1, 0, 0), .078, .215, verts=12), hp.cyl(.070, .030, at=tuple(k + V(0, .005, -.085)), axis='z', mat=BR, verts=14, bevel=.006, seg=1), hp.between(k + V(0, -.05, .01), a + V(0, .05, 0), lambda L: [B((.180, L, .190), mat=OR, bevel=.020, seg=1, taper=(.88, .82)), B((.022, L * .96, .030), at=(0, 0, -.092), mat=DK, bevel=.004, seg=1), B((.192, .030, .204), at=(0, -L * .42, 0), mat=DK, bevel=.005, seg=1)]), ram(tuple(k + V(0, -.02, .120)), tuple(a + V(0, .06, .155)), .023, .5))
    b.add(f'foot_{u}', pin(a, (1, 0, 0), .054, .21, verts=10), plate([(-.300, .034), (-.290, .085), (-.215, .120), (-.110, .145), (-.02, .185), (.09, .180), (.17, .118), (.190, .034)], .215, at=(s * .25, 0, 0), mat=DK, bevel=.022), B((.245, .034, .510), at=(s * .25, .017, -.055), mat=RU, bevel=.007, seg=1), *[B((.150, .008, .016), at=(s * .25, .150 - i * .012, -.090 - i * .034), rot=(24, 0, 0), mat=ST, bevel=0) for i in range(3)])
leg(1, 'r'); leg(-1, 'l')

# ── the ledger, open: covers in red with a steel edge, brass corners, a spine with raised bands. The pages are on the side of whoever stands behind it
Z, Y0, Y1 = -.90, .035, 1.62; YM = (Y0 + Y1) / 2
def cover(n, s):
    c = lambda *a: b.add(n, *a); xm = s * .515
    c(B((.930, Y1 - Y0, .052), at=(xm, YM, Z), mat=CA, bevel=.008, seg=1), B((.870, Y1 - Y0 - .06, .020), at=(xm + s * .008, YM, Z - .026), mat=WARN, bevel=.005, seg=1), B((.026, Y1 - Y0 + .004, .060), at=(s * .972, YM, Z), mat=ST, bevel=.005, seg=1), *[B((.90, .026, .060), at=(xm, q, Z), mat=ST, bevel=.005, seg=1) for q in (Y0 + .010, Y1 - .010)])
    for q, t in ((Y0, 1), (Y1, -1)): c(plate([(s * .985, q - t * .002), (s * .800, q - t * .002), (s * .985, q + t * .185)], .070, at=(0, 0, Z), plane='xy', mat=BR, bevel=.005), *[stud((s * dx, q + t * dy, Z - .036), (0, 0, -1), .011, ST) for dx, dy in ((.955, .030), (.955, .110), (.875, .030))])
    c(*[B((.880, .012, .012), at=(xm, q, Z - .036), mat=BR, bevel=0) for q in (YM - .52, YM + .52)], *[studs((s * .09, q, Z - .038), (s * .94, q, Z - .038), 7, (0, 0, -1), .010, BR) for q in (YM - .52, YM + .52)])
    # pages: cream sheet with ruled lines and two columns
    c(B((.860, 1.43, .018), at=(xm - s * .005, YM, Z + .034), mat=HULL, bevel=.004, seg=1), *[B((.800, .006, .004), at=(xm - s * .005, YM - .62 + i * .095, Z + .0435), mat=DK, bevel=0) for i in range(14)], *[B((.008, 1.36, .004), at=(s * q, YM, Z + .0438), mat=WARN, bevel=0) for q in (.20, .72, .80)])
    c(*[hp.rod((s * q, .10, Z), (s * q, .035, Z), .018, ST, 7, 0) for q in (.18, .82)], *[hp.cyl(.018, .06, r2=.002, at=(s * q, .005, Z), rot=(180, 0, 0), mat=BLADE, verts=6, bevel=0) for q in (.18, .82)])
cover('ledger', -1); cover('leaf', 1)
b.add('ledger', B((.42, .27, .016), at=(-.52, 1.10, Z - .042), mat=DK, bevel=.004, seg=1), hp.tube([(-.735, .962, Z - .046), (-.305, .962, Z - .046), (-.305, 1.238, Z - .046), (-.735, 1.238, Z - .046)], .009, BR, 5, closed=True), fit('unit', (-.52, 1.165, Z - .0505), (0, 0, -1), .36), fit('num_01', (-.44, 1.055, Z - .0505), (0, 0, -1), .15), fit('barcode', (-.62, 1.055, Z - .0505), (0, 0, -1), .15), hp.decal('scorch', (-.40, .52, Z - .0375), (0, 0, -1), height=.30))
b.add('ledger', hp.cyl(.040, Y1 - Y0 - .02, at=(0, YM, Z + .012), mat=WARN, verts=14, bevel=.006, seg=1), *[hp.cyl(.048, .030, at=(0, YM + q, Z + .012), mat=BR, verts=14, bevel=.005, seg=1) for q in (-.68, -.34, 0, .34, .68)])
b.add('leaf', B((.10, .20, .018), at=(.40, .92, Z - .038), mat=CA, bevel=.004, seg=1), hp.tube(hp.fillet_path([(.40, .845, Z - .040), (.40, .845, Z - .095), (.40, .995, Z - .095), (.40, .995, Z - .040)], .02, 3), .015, BR, 7), hp.decal('haulage', (.54, 1.27, Z - .0365), (0, 0, -1), height=.050), hp.decal('scorch', (.62, .48, Z - .0375), (0, 0, -1), height=.26))
b.finish(reach=.5)
