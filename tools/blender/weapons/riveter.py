"""RIVETER 6T: a pneumatic deck riveter with a trigger guard big enough for gloves. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(31)
YEL, POLY, MET, COP, LAMP, ORA, BRS = 'M_vm_yellow', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_lamp', 'M_vm_orange', 'M_vm_brass'
B = []; sec = hp.secondary

# ── hammer housing: a cast drum, flats milled on both sides, cooling ribs in front
B.append(tube_z([(.0100, .098), (.0270, .098), (.0310, .094), (.0320, .088), (.0320, .060), (.0300, .0575), (.0300, -.080), (.0320, -.0825), (.0320, -.100), (.0290, -.103), (.0290, -.150), (.0250, -.156), (.0160, -.156)], YEL, verts=40))
hp.cut(B[-1], [box((.02, .044, .128), at=(s * .0380, .002, -.008), bevel=0) for s in (-1, 1)] + [box((.030, .02, .10), at=(0, .0395, -.010), bevel=0)], bevel=.0010)
B += [tube_z([(.0288, z + .0022), (.0338, z + .0012), (.0338, z - .0012), (.0288, z - .0022)], MET, verts=40) for z in [-.108 - i * .0072 for i in range(6)]]
for s in (-1, 1):
    B.append(side([(.052, -.0165), (.052, .0125), (.044, .0185), (-.060, .0185), (-.068, .0100), (-.068, -.0165)], .0026, MET, bevel=.0009, x=s * .0284))
    for z, y in ((.044, .0100), (.044, -.0105), (-.059, .0085), (-.059, -.0105)): B += screw((s * .0296, y, z), (s, 0, 0), r=.0030, h=.0017)
    B.append(side([(.030, -.0100), (.030, .0105), (-.044, .0105), (-.050, .0045), (-.050, -.0100)], .0012, POLY, bevel=.0005, x=s * .0300))
B += [hp.cyl(.0246, .0060, at=(0, 0, .0990), axis='z', mat=MET, verts=36, bevel=.0014), hp.cyl(.0120, .0060, at=(0, 0, .1030), axis='z', mat=ORA, verts=28, bevel=.0014)]; B += hp.flat([screw((.0190 * math.cos(a), .0190 * math.sin(a), .1018), (0, 0, 1), r=.0028) for a in [math.pi / 6 + i * math.pi / 3 for i in range(6)]])
# ── top plate: six tell-tales, one for each planted rivet
B += [box((.0300, .0070, .1040), at=(0, .0325, -.010), mat=MET, bevel=.0016), box((.0250, .0085, .0300), at=(0, .0385, .0290), rot=(24, 0, 0), mat=POLY, bevel=.0018)]
LT = [((i % 3 - 1) * .0070, .0385 + .9135 * .0043 + .4067 * d, .0290 + .4067 * .0043 - .9135 * d) for i in range(6) for d in (.0060 if i < 3 else -.0060,)]
B += [cyl(.0027, .0014, at=(x, y, z), axis='y', rot=(24, 0, 0), mat='M_dark', verts=14, bevel=0) for x, y, z in LT]
# ── magazine well and lower
lo = side([(.080, -.0230), (.074, -.0330), (.030, -.0370), (-.040, -.0385), (-.0480, -.0620), (-.1240, -.0620), (-.1300, -.0260), (-.110, -.0190)], .0360, POLY, bevel=.0024, seg=3); hp.cut(lo, [box((.0272, .070, .0640), at=(0, -.062, -.0860), bevel=0)], bevel=.0010); B.append(lo)
B += [box((.0400, .0060, .0820), at=(0, -.0600, -.0860), mat=YEL, bevel=.0020)]; hp.cut(B[-1], [box((.0272, .070, .0640), at=(0, -.062, -.0860), bevel=0)], bevel=.0010)
B += [pin((0, -.0290, .060), w=.0385), pin((0, -.0300, -.1180), w=.0385), pin((0, -.0310, .012), .0020, .0385), trigger_guard(MET), *pistol()]
# ── barrel sleeve, foregrip collar and the two guide rods
B += [tube_z([(.0165, -.150), (.0165, -.366), (.0190, -.3675), (.0190, -.3800), (.0165, -.3815)], MET, verts=30), tube_z([(.0166, -.1900), (.0235, -.1900), (.0252, -.1925), (.0252, -.3300), (.0235, -.3325), (.0166, -.3325)], POLY, at=(0, -.0040, 0), verts=30)]
B += [tube_z([(.0248, z), (.0272, z - .0020), (.0272, z - .0070), (.0248, z - .0090)], POLY, at=(0, -.0040, 0), verts=30) for z in [-.2000 - i * .0125 for i in range(10)]]; B += [sec(tube_z([(.0240, -.3330), (.0268, -.3345), (.0268, -.3430), (.0240, -.3445), (.0160, -.3445)], YEL, at=(0, -.0040, 0), verts=30))]
for s in (-1, 1): B += [hp.rod((s * .0165, .0190, -.146), (s * .0165, .0190, -.400), .0036, 'M_vm_metal', 14, .0006)[0], sec(cyl(.0052, .0100, at=(s * .0165, .0190, -.1640), axis='z', mat=MET, verts=16, bevel=.0010)), sec(cyl(.0052, .0080, at=(s * .0165, .0190, -.3960), axis='z', mat=MET, verts=16, bevel=.0010))]
B += [box((.0460, .0110, .0100), at=(0, .0170, -.3740), mat=MET, bevel=.0018)]
# ── air: bottle on the left, copper lines, relief valve
B += [hp.lathe([(0, -.0640), (.0080, -.0630), (.0140, -.0560), (.0150, -.0480), (.0150, .0460), (.0135, .0520), (.0060, .0560), (.0060, .0640), (0, .0640)], at=(-.0440, -.0060, -.0900), axis='z', rot=(0, 180, 0), mat=ORA, verts=28)]
B += [tube_z([(.0151, z), (.0162, z - .0010), (.0162, z - .0080), (.0151, z - .0090)], MET, at=(-.0440, -.0060, 0), verts=28) for z in (-.0580, -.1180)] + [box((.0120, .0080, .0070), at=(-.0320, -.0060, z - .0045), mat=MET, bevel=.0012) for z in (-.0580, -.1180)]
B += [hp.tube([(-.0440, -.0060, -.1520), (-.0440, -.0060, -.1660), (-.0360, -.0010, -.1780), (-.0240, .0020, -.1840)], .0028, COP, 12, fillet=.012), cyl(.0062, .0090, at=(-.0440, -.0060, -.1540), axis='z', mat=BRS, verts=16, bevel=.0010), hp.tube([(-.0440, -.0060, -.0260), (-.0440, -.0060, -.0100), (-.0400, .0120, .0060), (-.0300, .0220, .0120)], .0026, COP, 12, fillet=.012), cyl(.0056, .0080, at=(-.0440, -.0060, -.0240), axis='z', mat=BRS, verts=16, bevel=.0010)]
# ── stock: a bent bar with a rubber pad, like the original tool's shoulder brace
B += [hp.tube([(s * .0110, -.0120, .094), (s * .0110, -.0120, .200), (s * .0110, -.0600, .268), (s * .0110, -.0900, .268)], .0058, MET, 14, fillet=.03) for s in (-1, 1)] + [box((.0370, .1000, .0160), at=(0, -.0480, .2780), mat=POLY, bevel=.0055, seg=3), box((.0360, .0200, .0300), at=(0, -.0120, .1500), mat=YEL, bevel=.0030)]
# ── sights
SY = .0680
B += [box((.0250, .0100, .0140), at=(0, .0410, -.0270), mat=MET, bevel=.0016), hp.torus(.0105, .0019, at=(0, SY, -.0270), axis='z', mat=MET, seg=26, sides=10), box((.0060, .0160, .0060), at=(0, .0500, -.0270), mat=MET, bevel=.0012)] + [side([(-.018, .0420), (-.022, .0740), (-.032, .0740), (-.036, .0420)], .0026, MET, bevel=.0009, x=s * .0150) for s in (-1, 1)]
B += [box((.0160, .0320, .0080), at=(0, .0330, -.3740), mat=MET, bevel=.0018), box((.0052, .0220, .0044), at=(0, SY - .0140, -.3740), mat=MET, bevel=.0006), cyl(.0040, .0070, at=(0, SY, -.3740), axis='z', mat=MET, verts=16, bevel=.0006), cyl(.0029, .0084, at=(0, SY, -.3728), axis='z', mat=LAMP, verts=14, bevel=0)] + [side([(-.367, .0300), (-.369, .0730), (-.379, .0730), (-.381, .0300)], .0022, MET, bevel=.0008, x=s * .0105) for s in (-1, 1)]
D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
B += [lettering('RIVETER 6T', (-.0306, .0025, -.0090), (-1, 0, 0), .0072, 'M_vm_bone'), lettering('RIVETER 6T', (.0306, .0025, -.0090), (1, 0, 0), .0072, 'M_vm_bone')]
D('serial_2', (-.0306, -.0065, -.0060), (-1, 0, 0), .0036); D('lbl_pinch', (.0298, -.0010, .0400), (1, 0, 0), .0120); D('hazard_short', (0, .0362, -.0440), (0, 1, 0), .0160, up=(0, 0, -1), width=.026, uspan=(0, .3)); D('explosive', (-.0182, -.0480, -.0860), (-1, 0, 0), .0100)
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .026); report(B); root = hp.group('body', B)

# ── moving parts: the snout that kicks back, the bolt handle, the trigger, the magazine
S = [tube_z([(.0110, -.360), (.0128, -.360), (.0128, -.400), (.0205, -.402), (.0222, -.405), (.0222, -.436), (.0200, -.4385), (.0200, -.446), (.0222, -.4485), (.0222, -.462), (.0160, -.480), (.0125, -.482), (.0072, -.482), (.0066, -.480), (.0066, -.440)], MET, verts=32)]; hp.cut(S[0], [box((.06, .0080, .012), at=(0, 0, -.4200), rot=(0, 0, a), bevel=0) for a in (0, 60, 120)], bevel=.0008); S += [sec(tube_z([(.0201, -.4387), (.0214, -.4392), (.0214, -.4452), (.0201, -.4458)], YEL, verts=32)), cyl(.0067, .05, at=(0, 0, -.450), axis='z', mat='M_dark', verts=14, bevel=0)]
for s in (-1, 1): S += [box((.0110, .0130, .0200), at=(s * .0175, .0140, -.4180), mat=MET, bevel=.0020)]
hp.group('slide', S, pivot=(0, 0, -.420), parent=root)
c = [box((.0060, .0090, .0240), at=(-.0310, .0180, -.0750), mat=MET, bevel=.0014), cyl(.0046, .0160, at=(-.0410, .0180, -.0770), axis='x', mat=MET, verts=16, bevel=.0008), sec(cyl(.0070, .0110, at=(-.0520, .0180, -.0770), axis='x', mat=ORA, verts=22, bevel=.0018, seg=3))]; hp.group('bolt', c, pivot=(-.0290, .0180, -.0750), parent=root)
trigger(root)
m = [box((.0262, .1160, .0620), at=(0, -.0860, -.0860), mat=POLY, bevel=.0030, seg=3), sec(box((.0310, .0120, .0680), at=(0, -.1470, -.0860), mat=YEL, bevel=.0028, seg=3)), box((.0240, .0040, .0580), at=(0, -.0280, -.0860), mat=MET, bevel=.0010)]
hp.cut(m[0], [box((.0100, .0700, .0360), at=(s * .0150, -.0960, -.0860), bevel=.0020) for s in (-1, 1)], bevel=.0008); m += [box((.0060, .0690, .0350), at=(0, -.0960, -.0860), mat='M_dark', bevel=0)]
for s in (-1, 1): m += [box((.0016, .0720, .0026), at=(s * .0126, -.0960, z), mat=MET, bevel=.0006, seg=1) for z in (-.0740, -.0860, -.0980)]
mag = hp.group('mag', densify(m[:1], .018) + m[1:], pivot=(0, -.045, -.086), parent=root)
r = []
for i in range(7):
    y = -.0300 - i * .0148; r += [hp.lathe([(0, -.0220), (.0046, -.0212), (.0060, -.0186), (.0060, -.0160), (.0034, -.0156), (.0034, .0170), (.0026, .0190), (0, .0190)], at=(0, y, -.0860), axis='z', rot=(0, 180, 0), mat=COP, verts=14)] if i > 1 or i == 0 else []
for s in (-1, 1): r += [sec(cyl(.0052, .0040, at=(s * .0068, -.0680 - i * .0096, -.0860 + (i % 2) * .0120 - .006), axis='x', mat=COP, verts=12, bevel=.0008)) for i in range(7)]
hp.group('mag_rounds', r, pivot=(0, -.045, -.086), parent=mag)
for i, (x, y, z) in enumerate(LT): hp.group(f'tell_{i + 1}', [cyl(.0021, .0020, at=(x, y + .0004, z + .0002), axis='y', rot=(24, 0, 0), mat=LAMP, verts=12, bevel=0)], pivot=(x, y, z), parent=root)
F = [lettering('payback', (-.0308, .0030, -.0090), (-1, 0, 0), .0120, 'M_vm_red', stencil=False, slant=.35, tilt=3, offset=.0008), *stripes(-.0298, .0300, .0500, -.0150, .0170, 2, 'M_vm_red'), *[tube_z([(.0322, z), (.0328, z - .0008), (.0328, z - .0052), (.0322, z - .0060)], BRS, verts=40) for z in (.0860, .0700, -.0850)]]
finish_parts(F, root)
for n, a, r_ in (('muzzle', (0, 0, -.486), (0, 0, 0)), ('eject', (.030, .010, -.050), (24, -80, 0)), ('sight', (0, SY, -.0270), (0, 0, 0)), ('grip_r', (0, -.070, .052), (0, 0, 0)), ('grip_l', (0, -.0320, -.2700), (0, 0, 0))): hp.empty(n, a, r_, parent=root)
done('riveter.glb')
