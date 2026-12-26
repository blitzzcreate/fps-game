"""KESTREL MK4: coil-assisted carbine, 0.86 m. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(3)
BONE, POLY, MET, COP, GLOW = 'M_vm_bone', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_glow'
B = []; sec = hp.secondary

# ── upper receiver
up = section(chamfered(.0205, -.016, .034, .004, .0085), -.205, .094, BONE, bevel=.0012)
hp.cut(up, [box((.018, .021, .066), at=(.0140, .011, -.030), bevel=0), box((.012, .0085, .094), at=(-.0205, .016, -.104), bevel=.002),
            box((.006, .006, .05), at=(.0225, .0255, .058), rot=(0, 0, 0), bevel=0), *[box((.05, .0035, .012), at=(0, .0345, z), bevel=0) for z in (.088, .070)]], bevel=.0007)
B.append(up)
B += [box((.0006, .020, .064), at=(.0053, .011, -.030), mat='M_dark', bevel=0), box((.0006, .0085, .094), at=(-.0146, .016, -.104), mat='M_dark', bevel=0)]
# layered side plates
for s in (-1, 1):
    pl = side([(.086, -.012), (.086, .018), (.078, .024), (-.046, .024) if s < 0 else (.012, .024), (-.054, .016) if s < 0 else (.006, .018), (-.054, -.006) if s < 0 else (.006, -.004), (-.046, -.012) if s < 0 else (.000, -.012)], .0022, BONE, bevel=.0008, x=s * .0212); B.append(pl)
    B.append(sec(side([(-.158, -.0125), (-.158, .006), (-.176, .024), (-.2035, .024), (-.2035, -.0125)], .0024, BONE, bevel=.0008, x=s * .0212)))
    for z, y in ((.079, .012), (.079, -.0055)): B += screw((s * .0223, y, z), (s, 0, 0), r=.0027)
    for y in (.0185, -.0075): B += screw((s * .0224, y, -.197), (s, 0, 0), r=.0022)
B += screw((-.0223, .0185, -.046), (-1, 0, 0), r=.0022); B += screw((-.0223, -.0075, -.046), (-1, 0, 0), r=.0022)
# ejection port frame, case deflector, open dust cover
B += [box((.0022, .0028, .072), at=(.0212, .0232, -.030), mat=MET, bevel=.0007), box((.0022, .0028, .072), at=(.0212, -.0012, -.030), mat=MET, bevel=.0007), box((.0022, .027, .003), at=(.0212, .011, .0045), mat=MET, bevel=.0007), box((.0022, .027, .003), at=(.0212, .011, -.0645), mat=MET, bevel=.0007)]
B.append(side([(.008, .000), (.008, .020), (.022, .012), (.022, .004)], .009, BONE, bevel=.0015, x=.0235))
B.append(box((.0016, .017, .062), at=(.0262, -.0105, -.030), rot=(0, 0, 24), mat=MET, bevel=.0006)); B.append(cyl(.0014, .068, at=(.0228, -.0025, -.030), axis='z', mat=MET, verts=10, bevel=.0003))
# rear plate and sling loop
B += [section(chamfered(.0212, -.0165, .0345, .004, .0085), .092, .0985, MET, bevel=.0012), *screw((0, .020, .0985), (0, 0, 1), r=.0034)]
B.append(hp.tube([(-.0205, -.004, .088), (-.030, -.004, .088), (-.030, -.004, .070), (-.0205, -.004, .070)], .0016, MET, 10, fillet=.004))

# ── top rail
B += top_rail(.086, -.205, .0335, skip=[(-.080, -.010)]); B += top_rail(-.207, -.426, .0335, skip=[(-.414, -.388)])
for z in (.05, -.12, -.24, -.33): B += [box((.0045, .0004, .0035), at=(0, .0438, z), mat='M_dark', bevel=0)]

# ── handguard: a slotted shell with the windings behind it
hg = section(chamfered(.0238, -.030, .0325, .011, .009), -.207, -.430, MET, bevel=.0012)
cz = (-.248, -.316, -.384); wins = [box((.08, .0185, .050), at=(0, .0015, z), bevel=.006, seg=3) for z in cz] + [box((.019, .05, .040), at=(0, -.03, z), bevel=.005, seg=3) for z in cz]
hp.cut(hg, [cyl(.0198, .24, at=(0, 0, -.32), axis='z', bevel=0, verts=40), *wins], bevel=.0008); B.append(hg)
for s in (-1, 1):  # painted top edge, stand-off screws
    B.append(side([(-.212, .0135), (-.212, .0235), (-.424, .0235), (-.424, .0135)], .0016, BONE, bevel=.0006, x=s * .0242)); B.append(side([(-.212, -.0195), (-.212, -.0125), (-.424, -.0125), (-.424, -.0195)], .0016, POLY, bevel=.0006, x=s * .0242))
    for z in (-.216, -.282, -.350, -.419): B += screw((s * .0249, .0185, z), (s, 0, 0), r=.0021, h=.0012)
B.append(section(chamfered(.0252, -.0315, .034, .0115, .0095), -.4295, -.4385, BONE, bevel=.0014)); sec(B[-1])
B.append(section(chamfered(.0246, -.031, .0335, .0115, .0095), -.2035, -.2115, MET, bevel=.0012))
# ribbed grip panels under the handguard
for z0 in (-.232, -.366):
    B.append(box((.022, .005, .030), at=(0, -.0318, z0), mat=POLY, bevel=.0018)); B += [box((.0235, .0016, .0026), at=(0, -.0348, z0 + (i - 2.5) * .0048), mat=POLY, bevel=.0006, seg=1) for i in range(6)]
B.append(side([(-.392, -.030), (-.392, -.041), (-.398, -.052), (-.407, -.052), (-.420, -.036), (-.424, -.030)], .017, POLY, bevel=.0022, seg=3))  # hand stop
# barrel, coils, flanges, glow gaps
B.append(tube_z([(.0092, -.200), (.0092, -.470)], MET, verts=24))
for z in cz:
    B.append(coil(z + .0215, z - .0215, .0158, 10, .0021)); B += [cyl(.0186, .0028, at=(0, 0, z + d), axis='z', mat=POLY, verts=24, bevel=.0006, seg=1) for d in (.0245, -.0245)]
    B += [cyl(.0168, .0022, at=(0, 0, z + d), axis='z', mat=GLOW, verts=20, bevel=0) for d in (.0277, -.0277)]
for y in (.0125, -.0125): B += [hp.rod((x, y, -.206), (x, y, -.428), .0014, MET, 8, .0003)[0] for x in (.0135, -.0135)]

# ── muzzle
B.append(tube_z([(.0085, -.436), (.0085, -.488), (.0098, -.4885), (.0098, -.494)], MET, verts=28))
mz = tube_z([(.0062, -.494), (.0135, -.494), (.0142, -.4955), (.0142, -.503), (.0128, -.5045), (.0128, -.509), (.0142, -.5105), (.0142, -.553), (.0128, -.557), (.0062, -.557), (.0056, -.5555), (.0056, -.500)], MET, verts=28)
hp.cut(mz, [box((.05, .0088, .0085), at=(0, .0012, z), rot=(-14, 0, 0), bevel=0) for z in (-.519, -.5315, -.544)] + [box((.005, .03, .007), at=(0, .014, z), bevel=0) for z in (-.525, -.5375)], bevel=.0006); B.append(mz)
B.append(sec(tube_z([(.0129, -.5043), (.0137, -.5046), (.0137, -.5089), (.0129, -.5092)], BONE, verts=28)))
B.append(cyl(.0055, .05, at=(0, 0, -.528), axis='z', mat='M_dark', verts=12, bevel=0))

# ── coil driver on the left, cabled into the handguard
B += [box((.0085, .024, .044), at=(-.0268, .0035, -.1785), mat=MET, bevel=.0016), box((.0025, .020, .038), at=(-.0318, .0035, -.1785), mat=POLY, bevel=.0008)]
B += [box((.0018, .0015, .034), at=(-.0335, -.0035 + i * .0032, -.1785), mat=MET, bevel=.0004, seg=1) for i in range(5)]
B += [cyl(.0011, .001, at=(-.0334, .0118, -.166 - i * .005), axis='x', mat=GLOW, verts=10, bevel=0) for i in range(3)]
for y, dy in ((-.004, -.004), (.002, -.001)): B.append(hp.tube([(-.0268, y, -.199), (-.0278, y, -.209), (-.0278, y + dy, -.224), (-.0215, y + dy, -.236)], .0021, BONE if y < 0 else POLY, 10, fillet=.008)); (y < 0 and sec(B[-1]))
B += [cyl(.0032, .006, at=(-.0268, y, -.202), axis='z', mat=MET, verts=14, bevel=.0006) for y in (-.004, .002)]

# ── lower receiver
lo = side([(.094, -.0135), (.094, -.021), (.074, -.030), (.030, -.0345), (-.046, -.0365), (-.0515, -.060), (-.1365, -.055), (-.142, -.030), (-.142, -.0135)], .0345, POLY, bevel=.0022, seg=3)
hp.cut(lo, [box((.0255, .070, .0745), at=(0, -.058, -.0955), rot=(4, 0, 0), bevel=0)], bevel=.0008); B.append(lo)
mw = side([(-.0475, -.0475), (-.0485, -.0640), (-.1395, -.0585), (-.1415, -.0445)], .0400, POLY, bevel=.0026, seg=3); hp.cut(mw, [box((.0262, .06, .0755), at=(0, -.058, -.0955), rot=(4, 0, 0), bevel=0)], bevel=.0012); B.append(mw)
B.append(box((.024, .0006, .070), at=(0, -.0335, -.0965), mat='M_dark', bevel=0))
for s in (-1, 1):
    B.append(side([(.084, -.0165), (.084, -.0205), (.030, -.0275), (-.040, -.0295), (-.043, -.0165)], .0022, POLY, bevel=.0008, x=s * .0178))
    B += [box((.0016, .0014, .060), at=(s * .0202, -.0495 - i * .0032, -.0945), rot=(3.5, 0, 0), mat=POLY, bevel=.0004, seg=1) for i in range(4)]
B += [pin((0, -.0255, .079), w=.0395), pin((0, -.0245, -.1300), w=.0385), pin((0, -.0275, -.002), .0018, .0375), pin((0, -.0265, .021), .0018, .0375)]
# selector, bolt catch, magazine release
B += [cyl(.0052, .004, at=(-.0200, -.0215, .043), axis='x', mat=MET, verts=20, bevel=.0008), sec(side([(.045, -.0195), (.045, -.0235), (.028, -.0268), (.0265, -.0238)], .0030, BONE, bevel=.0008, x=-.0222))]
B += [side([(-.050, -.012), (-.050, -.026), (-.058, -.031), (-.066, -.026), (-.066, -.017), (-.058, -.012)], .0030, MET, bevel=.0008, x=-.0198), *[box((.001, .0011, .010), at=(-.0216, -.0185 - i * .0028, -.058), mat=MET, bevel=.0003, seg=1) for i in range(3)]]
B += [cyl(.0048, .005, at=(.0200, -.026, -.048), axis='x', mat=MET, verts=18, bevel=.0008), sec(cyl(.0030, .0016, at=(.0230, -.026, -.048), axis='x', mat=BONE, verts=16, bevel=.0004))]
B.append(ribbon([(-.0475, -.050), (-.0455, -.0640), (-.0360, -.0705), (.0140, -.0705), (.0250, -.0620), (.0310, -.0430)], .0036, .0125, POLY, bevel=.0010))
# pistol grip
def grip(p):
    q = p.copy(); y = q[:, 1]; cz_ = .0480 + (-.034 - y) * .30; q[:, 2] -= cz_; t = np.clip((-.034 - y) / .092, 0, 1); hz = .0225 - .0030 * np.sin(t * math.pi) + .0025 * t; hx = .0142 + .0012 * np.sin(t * math.pi)
    k = np.sqrt((q[:, 0] / hx) ** 2 + (np.abs(q[:, 2]) / hz) ** 2.6 + 1e-9); d = (k - 1) * .0125; d += .0011 * np.cos(np.clip((y + .056) / .0195, -1.4, 2.2) * 2 * math.pi) * (q[:, 2] < 0) * np.clip(-q[:, 2] / .02, 0, 1)
    d = smax(d, y + .030, .004); return smax(d, -(y + .128) + (p[:, 2] - .075) * -.28, .004)
B.append(mesh_sdf(grip, (-.022, -.136, .010), (.022, -.026, .116), .0026, POLY, tris=1800, name='grip'))
B.append(box((.0265, .005, .044), at=(0, -.1275, .0795), rot=(-15.5, 0, 0), mat=POLY, bevel=.0018)); sec(B[-1])
for s in (-1, 1): B += [box((.0014, .0016, .026), at=(s * .0150, -.060 - i * .0052, .0555 + i * .0016), rot=(-16, 0, 0), mat=POLY, bevel=.0004, seg=1) for i in range(9)]

# ── stock
B.append(tube_z([(.0135, .096), (.0148, .098), (.0148, .110), (.0132, .112), (.0132, .235)], MET, verts=28)); B += [tube_z([(.0132, z), (.0140, z + .0015), (.0140, z + .0045), (.0132, z + .006)], MET, verts=28) for z in (.118, .130, .142)]
st = side([(.158, .019), (.300, .023), (.306, .016), (.306, -.104), (.296, -.112), (.276, -.110), (.262, -.066), (.206, -.040), (.158, -.022)], .030, POLY, bevel=.004, seg=3)
hp.cut(st, [side([(.196, -.010), (.284, -.012), (.284, -.086), (.271, -.058), (.212, -.030)], .06, POLY, bevel=0)], bevel=.0016); B.append(st)
B += [section(chamfered(.0165, .012, .029, .002, .006), .172, .292, BONE, bevel=.0014), box((.031, .122, .011), at=(0, -.043, .3115), mat=POLY, bevel=.004, seg=3)]; sec(B[-1]); B += [box((.0318, .0025, .009), at=(0, -.09 + i * .012, .3125), mat=POLY, bevel=.0008, seg=1) for i in range(9)]

# ── holographic sight. The window is centred on the `sight` locator.
SY = .0765
B += [box((.030, .0105, .068), at=(0, .0452, -.045), mat=MET, bevel=.0014), box((.036, .008, .060), at=(0, .0505, -.046), mat=POLY, bevel=.0020)]
hood = hp.prism(rrect(.0440, .0390, .0075, 0, SY - .001), .052, at=(0, 0, -.046), plane='xy', mat=POLY, bevel=.0014)
hp.cut(hood, [hp.prism(rrect(.0356, .0290, .0050, 0, SY), .2, at=(0, 0, -.046), plane='xy', bevel=0), box((.08, .05, .05), at=(0, .098, -.094), rot=(-34, 0, 0), bevel=0), box((.08, .05, .05), at=(0, .1015, .006), rot=(28, 0, 0), bevel=0)], bevel=.0007); B.append(hood)
for s in (-1, 1): B += [side([(-.030, .0555), (-.030, .066), (-.040, .072), (-.056, .072), (-.062, .064), (-.062, .0555)], .0020, MET, bevel=.0007, x=s * .0226), *screw((s * .0236, .0605, -.036), (s, 0, 0), r=.0021, h=.0012), *screw((s * .0236, .0605, -.056), (s, 0, 0), r=.0021, h=.0012)]
B += [cyl(.0062, .010, at=(.0205, .0465, -.062), axis='x', mat=MET, verts=20, bevel=.0010), box((.0012, .0100, .0018), at=(.0258, .0465, -.062), mat='M_dark', bevel=0), cyl(.0042, .006, at=(-.0190, .0455, -.034), axis='x', mat=MET, verts=16, bevel=.0008), cyl(.0042, .006, at=(-.0190, .0455, -.060), axis='x', mat=MET, verts=16, bevel=.0008)]
B += [cyl(.0021, .0016, at=(x, .0508, -.0155), axis='z', mat=POLY, verts=14, bevel=.0004) for x in (-.0062, .0062)]; B.append(cyl(.0010, .0014, at=(0, .0508, -.0155), axis='z', mat=GLOW, verts=10, bevel=0))
# folded front sight
B += [box((.018, .006, .024), at=(0, .0465, -.401), mat=MET, bevel=.0012), box((.013, .0045, .030), at=(0, .0508, -.398), mat=MET, bevel=.0012), *screw((.0092, .0465, -.401), (1, 0, 0), r=.0024)]
# round counter: a small screen on a bracket beside the sight, facing the shooter
CX, CY, CZ = -.0325, .0520, -.0400
B += [box((.0205, .0135, .0075), at=(CX, CY, CZ), rot=(-20, 9, 0), mat=POLY, bevel=.0014), box((.0170, .0040, .0130), at=(-.0205, .0440, CZ - .004), mat=MET, bevel=.0010), box((.0055, .0100, .0045), at=(CX + .002, .0465, CZ - .003), mat=MET, bevel=.0010)]
# ── stencils
D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
B.append(side([(.056, -.0088), (.056, .0098), (-.010, .0098), (-.016, .0038), (-.016, -.0088)], .0012, POLY, bevel=.0005, x=-.0226)); D('kestrel', (-.0233, .0032, .0215), (-1, 0, 0), .0110); D('kestrel', (.0224, .0050, .047), (1, 0, 0), .0092); D('serial_1', (-.0233, -.0052, .0215), (-1, 0, 0), .0044); D('lbl_voltage', (-.0207, .0050, -.1475), (-1, 0, 0), .0110); D('hazard_thin', (-.0252, .0185, -.317), (-1, 0, 0), .0052, width=.058, uspan=(0, .36)); D('barcode', (.0224, -.0060, .060), (1, 0, 0), .0075)
D('meridian_dark', (.0252, .0185, -.317), (1, 0, 0), .0058)
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .026)
report(B)
root = hp.group('body', B)

# ── moving parts
b = [box((.0125, .0170, .070), at=(.0125, .0110, -.030), mat=MET, bevel=.0012)]; sec(b); b += [box((.0008, .0022, .040), at=(.0188, .0150 - i * .0042, -.024), mat='M_dark', bevel=0) for i in range(3)]; b += [cyl(.0036, .004, at=(.0170, .0062, -.055), axis='x', mat=MET, verts=16, bevel=.0006)]
hp.group('bolt', b, pivot=(0, .011, -.030), parent=root)
t = [ribbon([(-.0035, -.0325), (-.0060, -.0430), (-.0040, -.0530), (.0025, -.0610)], .0036, .0080, MET, bevel=.0010, seg=3)]; sec(t); hp.group('trigger', t, pivot=(0, -.0320, -.002), parent=root)
c = [box((.0050, .0062, .020), at=(-.0195, .016, -.140), mat=MET, bevel=.0010), cyl(.0046, .0190, at=(-.0315, .016, -.142), axis='x', mat=MET, verts=20, bevel=.0008), sec(cyl(.0068, .0105, at=(-.0395, .016, -.142), axis='x', mat=BONE, verts=24, bevel=.0018, seg=3)), *[cyl(.0072, .0011, at=(-.0362 - i * .0026, .016, -.142), axis='x', mat=BONE, verts=24, bevel=.0003, seg=1) for i in range(3)]]; sec(c[3:])
hp.group('charge', c, pivot=(-.0205, .016, -.140), parent=root)

# magazine: curved, ribbed, windowed, orange floor plate
ys = [-.028 - .146 * i / 9 for i in range(10)]; sw = lambda y: -.021 * max(0, (-.040 - y) / .134) ** 1.7
prof = [(-.0610 + sw(y), y) for y in ys] + [(-.1295 + sw(y) + .000, y + .004 * ((-y - .028) / .146)) for y in reversed(ys)]
m = [side(prof, .0232, POLY, bevel=.0022, seg=3)]
for s in (-1, 1):
    for z0, w in ((-.0720, .0055), (-.1175, .0055)): m.append(side([(z0 + w / 2 + sw(y), y) for y in ys[2:]] + [(z0 - w / 2 + sw(y), y) for y in reversed(ys[2:])], .0018, POLY, bevel=.0006, x=s * .0121))
    for i in range(5): y = -.072 - i * .0205; m += [box((.0010, .0125, .0205), at=(s * .0115, y, -.0948 + sw(y)), rot=(4 + i * 2.4, 0, 0), mat='M_dark', bevel=.0002, seg=1), hp.between((s * .0098, y, -.0850 + sw(y)), (s * .0098, y - .0012, -.1040 + sw(y)), lambda L: cyl(.0026, L, mat=COP, verts=12, bevel=.0008))[0]]; sec(m[-1])
fl = box((.0285, .0125, .0800), at=(0, -.1775, -.1170), rot=(-2.5, 0, 0), mat=BONE, bevel=.0026, seg=3); m += [sec(fl), box((.0300, .0035, .0660), at=(0, -.1765, -.1170), rot=(-2.5, 0, 0), mat=POLY, bevel=.0010)]
m += [box((.0215, .0030, .0620), at=(0, -.0275, -.0952), mat=MET, bevel=.0008)]
report(m)
mag = hp.group('mag', densify(m[:1], .014) + m[1:], pivot=(0, -.045, -.095), parent=root)
r = []
for i, (x, y) in enumerate(((.0046, -.0215), (-.0046, -.0270))):
    r.append(hp.lathe([(0, -.0165), (.0046, -.0165), (.0046, -.0150), (.0040, -.0146), (.0046, -.0142), (.0048, .0080), (.0036, .0112), (.0034, .0130)], at=(x, y, -.0935), axis='z', rot=(0, 180, 0), mat=COP, verts=18)); sec(r[-1]); r.append(hp.lathe([(.0034, .0128), (.0033, .0190), (.0020, .0262), (0, .0290)], at=(x, y, -.0935), axis='z', rot=(0, 180, 0), mat=COP, verts=16))
hp.group('mag_rounds', r, pivot=(0, -.045, -.095), parent=mag)
gl = [hp.prism(rrect(.0356, .0290, .0050, 0, SY), .0012, at=(0, 0, -.0640), plane='xy', mat='M_vm_glass', bevel=0), hp.prism(rrect(.0356, .0290, .0050, 0, SY), .0012, at=(0, 0, -.0290), plane='xy', mat='M_vm_glass', bevel=0)]
hp.group('NS_glass', gl, pivot=(0, SY, -.046), parent=root)

# ── the armourer's finish: hidden until it is earned
finish_parts([lettering('old reliable', (-.0250, .0186, -.3180), (-1, 0, 0), .0086, 'M_vm_ivory', stencil=False, slant=.3, tilt=1, offset=.0010), *stripes(-.0224, -.2000, -.1600, -.0110, .0055, 3, 'M_vm_poly'), *stripes(-.0223, .0610, .0840, -.0110, .0170, 2, 'M_vm_poly'), *stripes(.0223, .0610, .0840, -.0110, .0170, 2, 'M_vm_poly', s=1), box((.0290, .0030, .0806), at=(0, -.1700, -.1160), rot=(-2.5, 0, 0), mat='M_vm_brass', bevel=.0008)], root)
for n, a, r_ in (('muzzle', (0, 0, -.559), (0, 0, 0)), ('eject', (.024, .012, -.026), (22, -80, 0)), ('sight', (0, SY, -.030), (0, 0, 0)), ('grip_r', (0, -.070, .052), (0, 0, 0)), ('grip_l', (0, -.032, -.300), (0, 0, 0)), ('screen', (CX + .0007, CY + .0014, CZ + .0038), (-20, 9, 0))): hp.empty(n, a, r_, parent=root)
done('kestrel.glb')
