"""ANVIL 12: pump shotgun built like a rivet hammer. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(11)
ORA, BONE, POLY, MET, COP, GLOW, RED = 'M_vm_orange', 'M_vm_bone', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_glow', 'M_vm_red'
B = []; sec = hp.secondary; TY = -.0335

# ── receiver: a tall chamfered block with steel cheek plates
rc = section(chamfered(.0225, -.0470, .0300, .0060, .0100), -.170, .092, ORA, bevel=.0014)
hp.cut(rc, [box((.020, .0235, .078), at=(.0165, .0075, -.058), bevel=0), box((.0300, .03, .086), at=(0, -.050, -.106), bevel=.004), *[box((.06, .0030, .0085), at=(0, .0305, z), bevel=0) for z in (.078, .064, .050)], box((.004, .010, .030), at=(-.0235, .0175, .030), bevel=.0015)], bevel=.0008); B.append(rc)
B += [box((.0006, .0225, .076), at=(.0068, .0075, -.058), mat='M_dark', bevel=0), box((.029, .0006, .084), at=(0, -.0352, -.106), mat='M_dark', bevel=0)]
for s in (-1, 1):
    B.append(side([(.086, -.0385), (.086, -.0140), (.074, -.0080), (-.156, -.0080), (-.164, -.0160), (-.164, -.0385)], .0028, MET, bevel=.0009, x=s * .0229))
    for z in (.077, .010, -.150): B += screw((s * .0243, -.0145 if z > .05 else -.0140, z), (s, 0, 0), r=.0033, h=.0018)
    for z in (.077, -.040, -.153): B += screw((s * .0243, -.0320, z), (s, 0, 0), r=.0033, h=.0018)
    B += [pin((s * .0235, -.024, z), .0030, .004) for z in (.042, .018)]
B += [box((.0024, .0030, .086), at=(.0232, .0212, -.058), mat=MET, bevel=.0008), box((.0024, .0030, .086), at=(.0232, -.0062, -.058), mat=MET, bevel=.0008), box((.0024, .029, .0034), at=(.0232, .0075, -.0165), mat=MET, bevel=.0008), box((.0024, .029, .0034), at=(.0232, .0075, -.0995), mat=MET, bevel=.0008)]
B += [section(chamfered(.0238, -.0480, .0310, .0060, .0100), .090, .1000, MET, bevel=.0014), section(chamfered(.0238, -.0480, .0310, .0060, .0100), -.1785, -.168, MET, bevel=.0014)]
B += [box((.0045, .0050, .072), at=(0, -.0475, -.021), mat=MET, bevel=.0010)]
# loading port lips and shell lifter
for s in (-1, 1): B.append(box((.0030, .0050, .088), at=(s * .0163, -.0478, -.106), rot=(0, 0, s * 14), mat=MET, bevel=.0010))
B.append(side([(-.066, -.0400), (-.066, -.0425), (-.140, -.0395), (-.146, -.0360), (-.146, -.0340)], .0215, MET, bevel=.0008)); sec(B[-1])

# ── barrel, heat shield, magazine tube
B.append(tube_z([(.0170, -.166), (.0170, -.196), (.0150, -.199), (.0150, -.560)], MET, verts=28))
hs = tube_z([(.0212, -.182), (.0226, -.1835), (.0226, -.4685), (.0212, -.470), (.0204, -.4685), (.0204, -.1835), (.0212, -.182)], MET, verts=40); holes = []
for r_, a in enumerate((90, 38, 142)):
    for i in range(7): z = -.212 - i * .0375 - (r_ % 2) * .012; c = cyl(.0047, .03, axis='y', bevel=0, verts=14); d = cyl(.0047, .03, at=(0, 0, .013), axis='y', bevel=0, verts=14); e = box((.0094, .03, .013), at=(0, 0, .0065), bevel=0); hp.move([c, d, e], at=(.022 * math.cos(math.radians(a)), .022 * math.sin(math.radians(a)), z), rot=(0, 0, a - 90)); holes += [c, d, e]
holes.append(box((.06, .03, .34), at=(0, -.0265, -.325), bevel=0)); hp.cut(hs, holes, bevel=.0006); B.append(hs)
for z in (-.188, -.332, -.462): B += [box((.0480, .0050, .0110), at=(0, -.0105, z), mat=MET, bevel=.0010), *screw((.0190, -.0080, z), (0, 1, 0), r=.0024, h=.0014), *screw((-.0190, -.0080, z), (0, 1, 0), r=.0024, h=.0014)]
B.append(tube_z([(.0140, -.170), (.0140, -.505), (.0152, -.5065), (.0152, -.5340), (.0135, -.5385), (.0060, -.5400), (0, -.5400)], MET, at=(0, TY, 0), verts=28)); B += [sec(tube_z([(.0153, z), (.0160, z - .0008), (.0160, z - .0030), (.0153, z - .0038)], MET, at=(0, TY, 0), verts=28)) for z in (-.512, -.519, -.526)]
B += [side([(-.480, -.0155), (-.480, -.0195), (-.500, -.0195), (-.500, -.0155)], .0200, MET, bevel=.0014), box((.0330, .0085, .0170), at=(0, -.0170, -.490), mat=MET, bevel=.0018), *screw((.0168, -.0170, -.490), (1, 0, 0), r=.0036), *screw((-.0168, -.0170, -.490), (-1, 0, 0), r=.0036)]
# muzzle: breaching crown
mz = tube_z([(.0118, -.548), (.0192, -.548), (.0205, -.5500), (.0205, -.5640), (.0190, -.5655), (.0190, -.5700), (.0205, -.5715), (.0205, -.6120), (.0196, -.6140), (.0118, -.6140), (.0112, -.6100), (.0112, -.5560)], MET, verts=36)
hp.cut(mz, [box((.0085, .06, .016), at=(0, 0, -.612), rot=(0, 0, a), bevel=0) for a in (0, 60, 120)] + [box((.06, .0100, .0085), at=(0, 0, z), rot=(0, 0, a), bevel=0) for z in (-.584,) for a in (0, 60, 120)], bevel=.0008); B.append(mz)
B += [tube_z([(.0190, -.5652), (.0200, -.5656), (.0200, -.5699), (.0190, -.5703)], ORA, verts=32), cyl(.0111, .06, at=(0, 0, -.575), axis='z', mat='M_dark', verts=20, bevel=0)]

# ── ghost ring and glowing front post
SY = .0660
ring = hp.torus(.0112, .0020, at=(0, SY, .022), axis='z', mat=MET, seg=28, sides=10); B += [ring, box((.0100, .0280, .0090), at=(0, .0415, .022), mat=MET, bevel=.0016), *[side([(.034, .0300), (.034, .0500), (.027, .0760), (.017, .0760), (.010, .0500), (.010, .0300)], .0030, MET, bevel=.0010, x=s * .0172) for s in (-1, 1)], box((.0370, .0060, .0260), at=(0, .0325, .022), mat=MET, bevel=.0014)]; B += screw((.0190, .0385, .022), (1, 0, 0), r=.0028)
B += [side([(-.528, .0130), (-.528, .0200), (-.538, .0500), (-.552, .0500), (-.556, .0130)], .0060, MET, bevel=.0010), *[side([(-.530, .0130), (-.530, .0300), (-.536, .0700), (-.551, .0700), (-.556, .0130)], .0026, MET, bevel=.0008, x=s * .0118) for s in (-1, 1)], box((.0262, .0060, .0280), at=(0, .0165, -.542), mat=MET, bevel=.0014), box((.0066, .0190, .0044), at=(0, SY - .0110, -.5445), mat=MET, bevel=.0005), cyl(.0046, .0080, at=(0, SY, -.5438), axis='z', mat=MET, verts=18, bevel=.0006), cyl(.0034, .0100, at=(0, SY, -.5422), axis='z', mat=GLOW, verts=16, bevel=0)]
B += top_rail(-.030, -.150, .0295, skip=[])

# ── pressure system on the left: damper cylinder, copper line, gauge
B += [cyl(.0078, .112, at=(-.0318, .0130, -.0880), axis='z', mat=MET, verts=24, bevel=.0012), *[cyl(.0088, .0070, at=(-.0318, .0130, z), axis='z', mat=ORA if i == 1 else MET, verts=24, bevel=.0010) for i, z in enumerate((-.1410, -.0880, -.0350))], *[box((.0110, .0065, .0070), at=(-.0255, .0130, z), mat=MET, bevel=.0010) for z in (-.128, -.048)]]
B.append(hp.tube([(-.0318, .0130, -.144), (-.0318, .0130, -.158), (-.0318, .0020, -.166), (-.0290, -.0060, -.186), (-.0240, -.0100, -.200)], .0021, COP, 10, fillet=.010)); B.append(hp.tube([(-.0318, .0130, -.031), (-.0318, .0130, -.016), (-.0318, .0220, -.004), (-.0300, .0300, .006)], .0021, COP, 10, fillet=.008))
GX, GY, GZ = -.0320, .0420, .0040
gz = [hp.lathe([(0, -.008), (.0098, -.008), (.0118, -.0065), (.0122, 0), (.0122, .0030), (.0112, .0040), (.0100, .0040), (.0100, .0022), (0, .0022)], axis='z', mat=MET, verts=32), cyl(.0034, .0070, at=(0, -.0140, -.003), axis='y', mat=COP, verts=12, bevel=.0008)]; hp.move(gz, rot=(-14, 10, 0)); hp.move(gz, at=(GX, GY, GZ)); B += gz; B.append(box((.0120, .0050, .0100), at=(-.0235, .0290, .0100), mat=MET, bevel=.0012))

# ── shell carrier on the left with four spare rounds
def shell_(at, rot=(0, 0, 0), k=1.0):
    o = [hp.lathe([(0, -.0290), (.0098, -.0290), (.0108, -.0284), (.0108, -.0262), (.0100, -.0258), (.0100, -.0120), (.0101, -.0118)], axis='z', mat=COP, verts=20), hp.lathe([(.0100, -.0122), (.0101, .0280), (.0092, .0300), (.0050, .0288), (0, .0284)], axis='z', mat=RED, verts=20), cyl(.0028, .0006, at=(0, 0, -.0291), axis='z', mat=COP, verts=12, bevel=0)]; sec(o[0]); hp.move(o, rot=(0, 180, 0)); hp.move(o, rot=rot); return hp.move(o, at=at)
B += [box((.0022, .0420, .0980), at=(-.0252, -.0230, -.082), mat=POLY, bevel=.0010), box((.0190, .0050, .1000), at=(-.0345, -.0300, -.082), mat=POLY, bevel=.0014), box((.0200, .0040, .1000), at=(-.0345, -.0120, -.082), mat=POLY, bevel=.0012)]
for i in range(4): B += shell_((-.0372, -.0190, -.0455 - i * .0243), rot=(-90, 0, 0))
for z in (-.0338, -.0578, -.0822, -.1064, -.1304): B.append(box((.0170, .0220, .0014), at=(-.0345, -.0210, z), mat=POLY, bevel=.0005, seg=1))

# ── trigger group, grip, stock
B.append(ribbon([(-.0440, -.0440), (-.0430, -.0640), (-.0330, -.0725), (.0140, -.0725), (.0260, -.0650), (.0320, -.0480)], .0042, .0145, POLY, bevel=.0012)); B += [box((.0300, .0100, .0900), at=(0, -.0505, -.004), mat=POLY, bevel=.0024), cyl(.0036, .0300, at=(0, -.0520, .0245), axis='x', mat=MET, verts=16, bevel=.0008)]
def grip(p):
    q = p.copy(); y = q[:, 1]; t = np.clip((-.046 - y) / .092, 0, 1); q[:, 2] -= .0530 + (-.046 - y) * .36; hz = .0235 - .0035 * np.sin(t * math.pi) + .0030 * t; hx = .0150 + .0014 * np.sin(t * math.pi); k = np.sqrt((q[:, 0] / hx) ** 2 + (np.abs(q[:, 2]) / hz) ** 2.6 + 1e-9); d = (k - 1) * .0135
    d += .0010 * np.cos(np.clip((y + .070) / .0200, -1.4, 2.2) * 2 * math.pi) * np.clip(-q[:, 2] / .02, 0, 1); return smax(smax(d, y + .042, .004), -(y + .140) + (p[:, 2] - .085) * -.30, .004)
B.append(mesh_sdf(grip, (-.022, -.150, .012), (.022, -.036, .132), .0026, POLY, tris=1800, name='grip')); B.append(sec(box((.0285, .0055, .047), at=(0, -.1400, .0900), rot=(-17, 0, 0), mat=POLY, bevel=.0018)))
for s in (-1, 1): B += [box((.0014, .0018, .027), at=(s * .0158, -.072 - i * .0056, .0640 + i * .0020), rot=(-19, 0, 0), mat=POLY, bevel=.0004, seg=1) for i in range(9)]
st = side([(.098, .0240), (.160, .0200), (.300, .0180), (.300, -.1120), (.285, -.1180), (.262, -.1160), (.205, -.0640), (.150, -.0440), (.098, -.0420)], .0360, POLY, bevel=.0055, seg=3); hp.cut(st, [side([(.196, -.0180), (.270, -.0180), (.270, -.0830), (.224, -.0460)], .08, POLY, bevel=0)], bevel=.0018); B.append(st)
B += [section(chamfered(.0190, .0110, .0260, .002, .007), .150, .286, ORA, bevel=.0016), box((.0370, .1380, .0180), at=(0, -.0480, .3080), mat=POLY, bevel=.005, seg=3)]; sec(B[-1]); B += [box((.0378, .0030, .0140), at=(0, -.102 + i * .0135, .3100), mat=POLY, bevel=.0009, seg=1) for i in range(9)]

D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
D('anvil', (-.0245, -.0250, .0480), (-1, 0, 0), .0170); D('anvil', (.0245, -.0250, .0440), (1, 0, 0), .0170); D('serial_2', (.0245, -.0370, .0200), (1, 0, 0), .0042); D('lbl_pinch', (.0245, -.0240, -.105), (1, 0, 0), .0190); D('hazard_thin', (0, .0303, -.0060), (0, 1, 0), .0120, up=(0, 0, -1), width=.034, uspan=(0, .10)); D('lbl_pressure', (-.0227, .0120, .0640), (-1, 0, 0), .0130)
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .026); report(B); root = hp.group('body', B)

# ── moving parts
b = [box((.0140, .0200, .0800), at=(.0130, .0075, -.058), mat=MET, bevel=.0014)]; sec(b); b += [box((.0010, .0025, .050), at=(.0202, .0130 - i * .0050, -.050), mat='M_dark', bevel=0) for i in range(3)]; hp.group('bolt', b, pivot=(0, .0075, -.058), parent=root)
t = [ribbon([(-.0030, -.0460), (-.0055, -.0560), (-.0030, -.0650), (.0035, -.0710)], .0040, .0090, MET, bevel=.0011, seg=3)]; sec(t); hp.group('trigger', t, pivot=(0, -.0450, -.001), parent=root)
P_ = [tube_z([(.0148, -.262), (.0232, -.262), (.0248, -.2640), (.0248, -.4040), (.0232, -.4060), (.0148, -.4060)], POLY, at=(0, TY, 0), verts=32)]
P_ += [tube_z([(.0240, z), (.0272, z - .0022), (.0272, z - .0078), (.0240, z - .0100)], POLY, at=(0, TY, 0), verts=32) for z in [-.2720 - i * .0128 for i in range(10)]]
P_ += [*[box((.0034, .0085, .1420), at=(s * .0205, -.0150, -.226), mat=MET, bevel=.0008) for s in (-1, 1)], tube_z([(.0242, -.4035), (.0262, -.4050), (.0262, -.4120), (.0242, -.4135), (.0148, -.4135)], ORA, at=(0, TY, 0), verts=32), box((.0480, .0070, .1360), at=(0, -.0165, -.334), mat=POLY, bevel=.0024)]
pump = hp.group('pump', P_, pivot=(0, TY, -.335), parent=root)
sh = shell_((0, -.20, -.10)); hp.group('shell', sh, pivot=(0, -.20, -.10), parent=root)

# ── the armourer's finish: hidden until it is earned
finish_parts([lettering('last word', (-.0246, -.0240, .0460), (-1, 0, 0), .0130, 'M_vm_ivory', stencil=False, slant=.3, tilt=3, offset=.0010), *stripes(-.0225, .0300, .0560, .0000, .0190, 2, 'M_vm_ivory'), *[tube_z([(.0227, z), (.0233, z - .0008), (.0233, z - .0062), (.0227, z - .0070)], 'M_vm_brass', verts=40) for z in (-.1900, -.4600)]], root)
for n, a, r_, par in (('muzzle', (0, 0, -.618), (0, 0, 0), root), ('eject', (.026, .008, -.058), (24, -80, 0), root), ('sight', (0, SY, .022), (0, 0, 0), root), ('grip_r', (0, -.0830, .0590), (0, 0, 0), root), ('grip_l', (0, TY - .024, -.330), (0, 0, 0), pump), ('port', (0, -.0400, -.1060), (0, 0, 0), root), ('gauge', (GX + .0004, GY + .0010, GZ + .0026), (-14, 10, 0), root)): hp.empty(n, a, r_, parent=par)
done('anvil.glb')
