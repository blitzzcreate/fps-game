"""LADLE 1400: a slag thrower taken off a stoker and given a grip. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(41)
SOOT, POLY, MET, COP, LAMP, ORA, BLU, BRK, SLAG, YEL = 'M_vm_soot', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_lamp', 'M_vm_orange', 'M_vm_blued', 'M_vm_brick', 'M_vm_slag', 'M_vm_yellow'
B = []; sec = hp.secondary

# ── body: a pump housing between two flanges, soot-black over oxide red
bd = section(chamfered(.0260, -.0230, .0280, .0080, .0120), -.120, .092, SOOT, bevel=.0016); hp.cut(bd, [box((.01, .0200, .090), at=(s * .0290, .0030, -.030), bevel=.0010) for s in (-1, 1)] + [box((.06, .0030, .0060), at=(0, .0285, .078 - i * .0100), bevel=0) for i in range(4)], bevel=.0009); B.append(bd)
for z in (.092, -.1200): B += [section(chamfered(.0300, -.0270, .0320, .0090, .0140), z - .0045, z + .0045, MET, bevel=.0016)]
for z, s_ in ((.0965, 1), (-.1245, -1)): B += hp.flat([screw((x, y, z), (0, 0, s_), r=.0026) for x, y in ((-.0230, .0180), (.0230, .0180), (-.0230, -.0140), (.0230, -.0140))])
for s in (-1, 1): B += [sec(side([(.012, -.0068), (.012, .0125), (-.070, .0125), (-.070, -.0068)], .0014, SOOT, bevel=.0006, x=s * .0246))] + hp.flat([screw((s * .0262, y, z), (s, 0, 0), r=.0026) for y in (.0180, -.0140) for z in (.070, .034, -.100)])
# ── barrel: firebrick tube in a perforated shroud, heat-blued towards the lip
B += [tube_z([(.0195, -.124), (.0195, -.312)], BRK, verts=30), tube_z([(.0215, -.312), (.0215, -.492)], SLAG, verts=30)]
for z0, z1, m in ((-.3140, -.4950, BLU),):
    sh = tube_z([(.0262, z0), (.0278, z0 - .0015), (.0278, z1 + .0015), (.0262, z1), (.0252, z1 + .0015), (.0252, z0 - .0015), (.0262, z0)], m, verts=40); holes = []
    for r_, a in enumerate((90, 45, 135, 0, 180, 225, 315)):
        for i in range(5): z = z0 - .022 - i * .0330 - (r_ % 2) * .014; c = cyl(.0062, .05, axis='y', bevel=0, verts=14); e = cyl(.0062, .05, at=(0, 0, .0090), axis='y', bevel=0, verts=14); f = box((.0124, .05, .0090), at=(0, 0, .0045), bevel=0); hp.move([c, e, f], at=(.045 * math.cos(math.radians(a)), .045 * math.sin(math.radians(a)), z), rot=(0, 0, a - 90)); holes += [c, e, f]
    hp.cut(sh, holes, bevel=.0007); B.append(sh)
B += [tube_z([(.0196, z), (.0300, z - .0010), (.0300, z - .0080), (.0196, z - .0090)], MET, verts=40) for z in (-.1290, -.3050, -.4900)]
# asbestos-wrapped foregrip
B += [tube_z([(.0196, -.1450), (.0250, -.1460), (.0268, -.1490), (.0268, -.2960), (.0250, -.2990), (.0196, -.3000)], POLY, at=(0, -.0040, 0), verts=30)] + [hp.torus(.0258, .0040, at=(0, -.0040, -.1560 - i * .0094), axis='z', rot=(0, 7, 0), mat=BRK if 2 < i < 13 else POLY, seg=26, sides=8) for i in range(15)]
# ── the lip: a cast spout with a beak, glowing inside
lip = tube_z([(.0200, -.4980), (.0310, -.5010), (.0330, -.5050), (.0330, -.5200), (.0290, -.5480), (.0250, -.5560), (.0185, -.5560), (.0180, -.5520), (.0200, -.5200), (.0200, -.5060)], SOOT, verts=36); hp.cut(lip, [box((.08, .0500, .0600), at=(0, .0340, -.5680), rot=(-24, 0, 0), bevel=0), *[box((.0060, .02, .03), at=(.0330 * math.cos(math.radians(a)), .0330 * math.sin(math.radians(a)), -.5120), rot=(0, 0, a - 90), bevel=0) for a in range(0, 360, 45)]], bevel=.0010); B.append(lip); sec(lip)
B += [tube_z([(.0202, -.5080), (.0184, -.5300), (.0186, -.5480)], SLAG, verts=28), cyl(.0192, .0030, at=(0, 0, -.5060), axis='z', mat=SLAG, verts=24, bevel=0)]
B += [tube_z([(.0070, -.4460), (.0090, -.4470), (.0090, -.5050), (.0065, -.5140), (.0040, -.5140), (.0040, -.5000)], MET, at=(-.0290, .0220, 0), verts=18), cyl(.0038, .0040, at=(-.0290, .0220, -.5100), axis='z', mat=LAMP, verts=12, bevel=0), box((.0130, .0090, .0070), at=(-.0250, .0180, -.4850), mat=MET, bevel=.0012)]  # pilot
B += [hp.tube([(-.0290, .0220, -.4470), (-.0310, .0220, -.4200), (-.0330, .0200, -.3000), (-.0330, .0180, -.1500), (-.0310, .0160, -.1160), (-.0260, .0150, -.0980)], .0026, COP, 12, fillet=.02)] + [box((.0100, .0080, .0060), at=(-.0300, .0190, z), mat=MET, bevel=.0010) for z in (-.3090, -.1335)]
# ── saddle for the tank, feed pipe on the right
lo = side([(.092, -.0230), (.080, -.0320), (.030, -.0370), (-.040, -.0390), (-.040, -.0230)], .0360, POLY, bevel=.0024, seg=3); B += [lo, box((.0480, .0120, .0100), at=(0, -.0320, -.0420), mat=MET, bevel=.0020), box((.0480, .0120, .0080), at=(0, -.0320, -.1290), mat=MET, bevel=.0020)]
B += [box((.0060, .0080, .0800), at=(s * .0240, -.0300, -.0860), mat=MET, bevel=.0016) for s in (-1, 1)]
B += [hp.tube([(.0290, -.0320, -.0640), (.0420, -.0260, -.0640), (.0440, -.0020, -.0740), (.0400, .0020, -.1180), (.0290, .0020, -.1420)], .0066, SOOT, 16, fillet=.018), tube_z([(.0068, -.1180), (.0090, -.1190), (.0090, -.1260), (.0068, -.1270)], COP, at=(.0390, .0020, 0), verts=20), cyl(.0100, .0080, at=(.0290, -.0310, -.0640), axis='x', mat=MET, verts=20, bevel=.0014)]
B += [trigger_guard(MET, .0140), pin((0, -.0300, .062), w=.0385), pin((0, -.0310, .012), .0020, .0385), *pistol()]
# ── rear: valve wheel, dial bracket, spade stock
B += [hp.torus(.0200, .0030, at=(0, .0010, .1230), axis='z', mat=ORA, seg=30, sides=10), cyl(.0060, .0300, at=(0, .0010, .1100), axis='z', mat=MET, verts=18, bevel=.0010), sec(cyl(.0074, .0060, at=(0, .0010, .1230), axis='z', mat=ORA, verts=18, bevel=.0014))] + [hp.rod((0, .0010, .1230), (.0195 * math.cos(a), .0010 + .0195 * math.sin(a), .1230), .0022, ORA, 10, .0004)[0] for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)]
B += [hp.tube([(s * .0170, -.0140, .094), (s * .0170, -.0200, .210), (s * .0170, -.0500, .262), (s * .0170, -.0900, .262)], .0056, MET, 14, fillet=.03) for s in (-1, 1)] + [box((.0480, .0940, .0150), at=(0, -.0520, .2720), mat=POLY, bevel=.0050, seg=3)]
GX, GY, GZ = -.0290, .0440, -.0820
gz = [hp.lathe([(0, -.008), (.0098, -.008), (.0118, -.0065), (.0122, 0), (.0122, .0030), (.0112, .0040), (.0100, .0040), (.0100, .0022), (0, .0022)], axis='z', mat=MET, verts=32), cyl(.0034, .0090, at=(0, -.0140, -.003), axis='y', mat=COP, verts=12, bevel=.0008)]; hp.move(gz, rot=(-14, 10, 0)); hp.move(gz, at=(GX, GY, GZ)); B += gz; B.append(box((.0140, .0060, .0120), at=(-.0230, .0290, -.0800), mat=MET, bevel=.0012))
# ── sights: wide ring, broad post
SY = .0700
B += [box((.0300, .0080, .0200), at=(0, .0310, -.0400), mat=MET, bevel=.0018), box((.0070, .0240, .0060), at=(0, .0440, -.0400), mat=MET, bevel=.0012), hp.torus(.0125, .0021, at=(0, SY, -.0400), axis='z', mat=MET, seg=28, sides=10)]
B += [box((.0180, .0120, .0090), at=(0, .0320, -.4945), mat=MET, bevel=.0016), side([(-.489, .0360), (-.4925, SY - .0040), (-.4965, SY - .0040), (-.500, .0360)], .0060, MET, bevel=.0008), cyl(.0044, .0070, at=(0, SY, -.4945), axis='z', mat=MET, verts=16, bevel=.0006), cyl(.0033, .0086, at=(0, SY, -.4934), axis='z', mat=LAMP, verts=14, bevel=0)]
D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
D('lbl_molten', (-.0262, .0030, .0520), (-1, 0, 0), .0190); D('lbl_hot', (.0262, .0030, .0520), (1, 0, 0), .0190); D('serial_3', (.0254, -.0020, -.0290), (1, 0, 0), .0040)
B += [lettering('LADLE 1400', (-.0254, .0030, -.0290), (-1, 0, 0), .0090, 'M_vm_bone'), lettering('LADLE 1400', (.0254, .0060, -.0290), (1, 0, 0), .0080, 'M_vm_bone')]
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .026); report(B); root = hp.group('body', B)

# ── tank: a squat crucible in a cage, with a sight glass on the side the player sees
trigger(root); TY, TZ = -.0920, -.0860
T = [hp.lathe([(0, -.0500), (.0260, -.0500), (.0320, -.0470), (.0345, -.0400), (.0345, .0360), (.0320, .0440), (.0220, .0490), (.0120, .0500), (.0120, .0580), (0, .0580)], at=(0, TY, TZ), axis='y', mat=SOOT, verts=36)]
hp.cut(T[0], [box((.0300, .0660, .0130), at=(-.0350, TY - .0030, TZ + .0060), bevel=.0020)], bevel=.0010)
T += [hp.lathe([(.0346, y), (.0366, y + .0010), (.0366, y + .0070), (.0346, y + .0080)], at=(0, TY, TZ), axis='y', mat=MET, verts=36) for y in (-.0470, .0330)]; [thin_wear(o) for o in T[-2:]]
T += [hp.rod((.0362 * math.cos(a), TY - .0440, TZ + .0362 * math.sin(a)), (.0362 * math.cos(a), TY + .0380, TZ + .0362 * math.sin(a)), .0026, MET, 10, .0005)[0] for a in (math.radians(d) for d in (0, 45, 90, 230, 270, 315))]
T += [box((.0020, .0700, .0030), at=(-.0350, TY - .0030, TZ + .0060 + d), mat=MET, bevel=.0006, seg=1) for d in (-.0080, .0080)] + [box((.0030, .0014, .0060), at=(-.0350, TY - .0290 + i * .0130, TZ - .0040), mat='M_vm_bone', bevel=0) for i in range(5)]
T += [hp.tube([(-.0200, TY - .0500, TZ), (-.0200, TY - .0640, TZ), (.0200, TY - .0640, TZ), (.0200, TY - .0500, TZ)], .0036, MET, 12, fillet=.008), sec(cyl(.0150, .0060, at=(0, TY + .0560, TZ), axis='y', mat=MET, verts=24, bevel=.0014)), sec(hp.lathe([(.0347, -.0080), (.0352, -.0076), (.0352, .0076), (.0347, .0080)], at=(0, TY - .0280, TZ), axis='y', mat=ORA, verts=36))]
T.append(box((.0040, .0660, .0120), at=(-.0240, TY - .0030, TZ + .0060), mat='M_dark', bevel=0))
mag = hp.group('mag', T, pivot=(0, -.034, TZ), parent=root)
hp.group('level', [box((.0060, .0620, .0118), at=(-.0290, TY - .0030, TZ + .0060), mat=SLAG, bevel=.0010, seg=1)], pivot=(-.0290, TY - .0340, TZ + .0060), parent=mag)
F = [lettering('HOT LUNCH', (-.0368, TY + .0200, TZ - .0150), (-.90, 0, -.43), .0080, 'M_vm_ivory', stencil=False, slant=.2, tilt=-4), *[tube_z([(.0301, z), (.0309, z - .0008), (.0309, z - .0062), (.0301, z - .0070)], 'M_vm_brass', verts=40) for z in (-.1300, -.3060, -.4910)]]
hp.group('skin_tank', F[:1], pivot=(0, -.034, TZ), parent=mag); finish_parts(F[1:], root)
for n, a, r_ in (('muzzle', (0, -.004, -.558), (0, 0, 0)), ('eject', (.030, .010, -.050), (24, -80, 0)), ('sight', (0, SY, -.0400), (0, 0, 0)), ('grip_r', (0, -.070, .052), (0, 0, 0)), ('grip_l', (0, -.0320, -.2300), (0, 0, 0)), ('gauge', (GX + .0004, GY + .0010, GZ + .0026), (-14, 10, 0))): hp.empty(n, a, r_, parent=root)
done('ladle.glb')
