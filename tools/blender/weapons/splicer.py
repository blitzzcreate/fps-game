"""SPLICER 40A: a coil splicer from the workshops, meant for joining bus bars. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(61)
BONE, POLY, MET, COP, CG, ORA, LAMP, IVO = 'M_vm_bone', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_coilglow', 'M_vm_orange', 'M_vm_lamp', 'M_vm_ivory'
B = []; sec = hp.secondary

# ── transformer case: bone sheet metal over a finned core
bd = section(chamfered(.0240, -.0220, .0330, .0060, .0100), -.150, .092, BONE, bevel=.0016); hp.cut(bd, [box((.012, .0260, .0860), at=(s * .0240, .0060, -.0860), bevel=.0014) for s in (-1, 1)] + [box((.0260, .02, .0900), at=(0, .0390, -.0860), bevel=.0014)], bevel=.0010); B.append(bd)
for s in (-1, 1):
    B += [box((.0070, .0240, .0030), at=(s * .0205, .0060, -.0480 - i * .0076), mat=MET, bevel=.0006, seg=1) for i in range(11)] + [side([(.0800, -.0140), (.0800, .0160), (.0660, .0230), (-.0260, .0230), (-.0340, .0150), (-.0340, -.0140)], .0026, BONE, bevel=.0009, x=s * .0246)]
    for z, y in ((.0700, .0130), (.0700, -.0090), (-.0240, .0130), (-.0240, -.0090)): B += screw((s * .0258, y, z), (s, 0, 0), r=.0028)
B += [box((.0230, .0070, .0030), at=(0, .0300, -.0480 - i * .0076), mat=MET, bevel=.0006, seg=1) for i in range(11)]
B += [section(chamfered(.0256, -.0236, .0346, .0066, .0104), .0900, .0980, MET, bevel=.0014), section(chamfered(.0262, -.0242, .0352, .0070, .0110), -.1580, -.1480, MET, bevel=.0014)]
B += [box((.0220, .0030, .0820), at=(0, .0288, -.0860), mat=CG, bevel=0)] + [box((.0020, .0200, .0820), at=(s * .0188, .0060, -.0860), mat=CG, bevel=0) for s in (-1, 1)]
# rear face: breaker, cable gland and two terminals
B += [box((.0200, .0140, .0060), at=(0, .0170, .0990), mat=POLY, bevel=.0012), box((.0050, .0100, .0060), at=(-.0040, .0180, .1030), rot=(22, 0, 0), mat=ORA, bevel=.0010), cyl(.0014, .0020, at=(.0060, .0180, .1024), axis='z', mat=LAMP, verts=10, bevel=0)] + hp.flat([[cyl(.0056, .0070, at=(x, -.0060, .1010), axis='z', mat=IVO, verts=20, bevel=.0012), cyl(.0030, .0120, at=(x, -.0060, .1030), axis='z', mat=COP, verts=12, bevel=.0006)] for x in (-.0120, .0120)])
# ── neck: ceramic stack, winding, collar with the two horns
B += [tube_z([(.0110, -.155), (.0110, -.330)], POLY, verts=24), coil(-.2360, -.3000, .0200, 11, .0032, verts=26)] + [sec(tube_z([(.0112, z), (.0215, z - .0014), (.0230, z - .0045), (.0215, z - .0076), (.0112, z - .0090)], IVO, verts=30)) if i % 2 else tube_z([(.0112, z), (.0215, z - .0014), (.0230, z - .0045), (.0215, z - .0076), (.0112, z - .0090)], IVO, verts=30) for i, z in ((0, -.3060), (2, -.3170))]
B += [cyl(.0216, .0030, at=(0, 0, z), axis='z', mat=CG, verts=26, bevel=0) for z in (-.2325, -.3035)] + [cyl(.0240, .0044, at=(0, 0, z), axis='z', mat=MET, verts=30, bevel=.0010) for z in (-.2290, -.3300)]
hg = section(chamfered(.0250, -.0300, -.0060, .0110, .0020), -.1600, -.2960, POLY, bevel=.0020); B += [hg] + [box((.0300, .0022, .0060), at=(0, -.0304, -.1700 - i * .0110), mat=POLY, bevel=.0008, seg=1) for i in range(11)] + [box((.0030, .0100, .0100), at=(s * .0244, -.0170, -.1760 - i * .0190), mat=POLY, bevel=.0012) for i in range(6) for s in (-1, 1)]
for s in (-1, 1):  # horns: copper bars that lean out and come back to a spark gap
    B += [hp.tube([(s * .0170, 0, -.3280), (s * .0300, 0, -.3560), (s * .0330, 0, -.4000), (s * .0240, 0, -.4440), (s * .0110, 0, -.4700)], .0056, COP, 16, fillet=.03), cyl(.0074, .0120, at=(s * .0190, 0, -.3340), axis='z', rot=(0, -s * 24, 0), mat=MET, verts=18, bevel=.0012), hp.sphere(.0068, at=(s * .0106, 0, -.4710), mat=MET, seg=18, rings=12)]
    B += [sec(hp.tube([(s * .0326, 0, -.3780), (s * .0330, 0, -.4020)], .0086, IVO, 18)), hp.tube([(s * .0318, 0, -.3700), (s * .0324, 0, -.3760)], .0072, CG, 16), hp.tube([(s * .0328, 0, -.4040), (s * .0316, 0, -.4100)], .0072, CG, 16)]
B += [tube_z([(.0110, -.3300), (.0110, -.3500), (.0050, -.3640), (.0030, -.3900), (0, -.3960)], MET, verts=20), cyl(.0118, .0040, at=(0, 0, -.3440), axis='z', mat=CG, verts=22, bevel=0)]
B += [hp.tube([(-.0200, .0240, .0600), (-.0300, .0300, .0300), (-.0320, .0290, -.0800), (-.0300, .0220, -.1700), (-.0220, .0140, -.2280)], .0042, ORA, 14, fillet=.03), hp.tube([(.0240, .0200, -.1500), (.0290, .0190, -.1700), (.0280, .0140, -.2100), (.0210, .0100, -.2280)], .0036, POLY, 12, fillet=.02)] + [box((.0070, .0110, .0080), at=(-.0290, .0290, z), mat=MET, bevel=.0012) for z in (.0200, -.0800)]
# ── lower, guard, grip, stub stock
lo = side([(.092, -.0210), (.080, -.0310), (.030, -.0360), (-.0420, -.0380), (-.0480, -.0580), (-.1300, -.0560), (-.1360, -.0210)], .0370, POLY, bevel=.0024, seg=3); hp.cut(lo, [box((.0292, .070, .0700), at=(0, -.0600, -.0890), bevel=0)], bevel=.0010); B += [lo, trigger_guard(POLY), pin((0, -.0280, .062), w=.0395), pin((0, -.0310, .012), .0020, .0395), *pistol()]
B += [hp.tube([(0, -.0060, .100), (0, -.0060, .160), (0, -.0200, .205), (0, -.0900, .215)], .0085, MET, 16, fillet=.04), box((.0330, .0950, .0140), at=(0, -.0480, .2240), mat=POLY, bevel=.0050, seg=3)]
GX, GY, GZ = -.0270, .0480, -.0260
gz = [hp.lathe([(0, -.008), (.0098, -.008), (.0118, -.0065), (.0122, 0), (.0122, .0030), (.0112, .0040), (.0100, .0040), (.0100, .0022), (0, .0022)], axis='z', mat=MET, verts=32)]; hp.move(gz, rot=(-14, 10, 0)); hp.move(gz, at=(GX, GY, GZ)); B += gz + [box((.0140, .0100, .0100), at=(-.0200, .0350, -.0280), mat=MET, bevel=.0012)]
# ── sights
SY = .0680
B += [box((.0260, .0080, .0180), at=(0, .0360, .0100), mat=MET, bevel=.0016), box((.0060, .0180, .0060), at=(0, .0460, .0100), mat=MET, bevel=.0012), hp.torus(.0120, .0020, at=(0, SY, .0100), axis='z', mat=MET, seg=28, sides=10), side([(-.1500, .0330), (-.1520, SY - .0040), (-.1560, SY - .0040), (-.1580, .0330)], .0050, MET, bevel=.0008), cyl(.0036, .0070, at=(0, SY, -.1540), axis='z', mat=MET, verts=16, bevel=.0005), cyl(.0026, .0084, at=(0, SY, -.1530), axis='z', mat=LAMP, verts=14, bevel=0)]
D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
B.append(side([(.0580, -.0060), (.0580, .0110), (-.0160, .0110), (-.0160, -.0060)], .0010, POLY, bevel=.0004, x=-.0262)); B += [lettering('SPLICER 40A', (-.0268, .0045, .0210), (-1, 0, 0), .0066, BONE), lettering('SPLICER 40A', (.0260, .0060, .0210), (1, 0, 0), .0070, POLY)]
D('serial_1', (-.0268, -.0030, .0210), (-1, 0, 0), .0034); D('lbl_voltage', (.0260, .0060, -.0170), (1, 0, 0), .0110); D('hazard_thin', (-.0252, -.0170, -.2280), (-1, 0, 0), .0060, width=.110, uspan=(0, .60))
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .026); report(B); root = hp.group('body', B)
# ── moving parts
trigger(root)
c = [box((.0280, .1080, .0680), at=(0, -.0800, -.0890), mat=POLY, bevel=.0036, seg=3), box((.0320, .0150, .0740), at=(0, -.1330, -.0890), mat=ORA, bevel=.0030, seg=3), box((.0260, .0040, .0520), at=(0, -.0245, -.0890), mat=COP, bevel=.0010), box((.0300, .0060, .0700), at=(0, -.0650, -.0890), mat=MET, bevel=.0012)]
for s in (-1, 1): c += [box((.0022, .0520, .0050), at=(s * .0142, -.0960, -.0890 + (i - 1.5) * .0170), mat=MET, bevel=.0008) for i in range(4)] + [sec(cyl(.0060, .0030, at=(s * .0140, -.0440, -.0890 + d), axis='x', mat=IVO, verts=18, bevel=.0008)) for d in (-.0180, .0180)]
c.append(hp.decal('lbl_voltage', (-.0162, -.1330, -.0890), (-1, 0, 0), height=.0100, offset=.0003)); cell = hp.group('cell', c, pivot=(0, -.0450, -.0890), parent=root)
hp.group('cell_rounds', [box((.0016, .0500, .0100), at=(s * .0142, -.0960, -.0890 + (i - 1) * .0170), mat=CG, bevel=.0005) for i in range(3) for s in (-1, 1)], pivot=(0, -.0450, -.0890), parent=cell)
F = [lettering('bad news', (-.0270, .0020, .0210), (-1, 0, 0), .0130, 'M_vm_yellow', stencil=False, slant=.3, tilt=4, offset=.0010), *stripes(-.0262, -.0320, -.0190, -.0120, .0200, 1, 'M_vm_yellow'), *stripes(-.0262, .0600, .0780, -.0120, .0200, 1, 'M_vm_yellow')]
finish_parts(F, root)
for n, a, r_ in (('muzzle', (0, 0, -.474), (0, 0, 0)), ('eject', (.030, .010, -.050), (24, -80, 0)), ('sight', (0, SY, .0100), (0, 0, 0)), ('grip_r', (0, -.070, .052), (0, 0, 0)), ('grip_l', (0, -.0310, -.2280), (0, 0, 0)), ('gauge', (GX + .0004, GY + .0010, GZ + .0026), (-14, 10, 0))): hp.empty(n, a, r_, parent=root)
done('splicer.glb')
