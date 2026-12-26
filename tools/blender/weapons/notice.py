"""FINAL NOTICE: the paymaster's revolver. Six heavy rounds, engraved, never cleaned. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(51)
STL, POLY, MET, BRS, LAMP, BAK, BONE, COP = 'M_vm_blued', 'M_vm_poly', 'M_vm_metal', 'M_vm_brass', 'M_vm_lamp', 'M_vm_bakelite', 'M_vm_bone', 'M_vm_copper'
B = []; sec = hp.secondary; CY, CR, CZ0, CZ1 = -.0165, .0245, -.0220, -.0720   # cylinder axis, radius, rear and front

# ── frame: top strap, recoil shield, front frame, lower tang
fr = side([(.030, .0140), (.012, .0205), (-.0980, .0205), (-.0980, -.0420), (-.0860, -.0480), (-.0300, -.0480), (.0050, -.0440), (.0300, -.0420), (.0470, -.0300), (.0440, -.0060)], .0240, STL, bevel=.0030, seg=3)
hp.cut(fr, [box((.05, .0530, .0540), at=(0, CY - .0010, -.0470), bevel=0), box((.0080, .03, .0260), at=(0, .0100, .0270), bevel=0)], bevel=.0012); B.append(fr)
B += [hp.lathe([(0, 0), (.0225, 0), (.0250, .0030), (.0225, .0110), (.0120, .0150), (0, .0150)], at=(0, CY, -.0200), axis='z', mat=STL, verts=36)]
hp.cut(B[-1], [box((.0200, .0200, .04), at=(.0230, CY + .0120, -.0150), rot=(0, 0, 30), bevel=.002), box((.0090, .03, .0300), at=(0, .0100, -.0060), bevel=0)], bevel=.0010)
B += [box((.0180, .0050, .1080), at=(0, .0218, -.0420), mat=STL, bevel=.0014)]
# ── barrel: eight flats, a ventilated rib and a full underlug
oc = [(.0150 * math.cos(math.radians(22.5 + i * 45)), .0150 * math.sin(math.radians(22.5 + i * 45))) for i in range(8)]
B += [hp.prism(oc, .1900, at=(0, 0, -.1900), plane='xy', mat=STL, bevel=.0010), hp.prism([(x * 1.12, y * 1.12) for x, y in oc], .0100, at=(0, 0, -.2830), plane='xy', mat=MET, bevel=.0014), tube_z([(.0070, -.2700), (.0070, -.2885), (.0105, -.2890), (.0120, -.2880)], MET, verts=26), cyl(.0070, .05, at=(0, 0, -.2620), axis='z', mat='M_dark', verts=20, bevel=0)]
rib = side([(-.0900, .0120), (-.0900, .0240), (-.2840, .0240), (-.2840, .0120)], .0084, STL, bevel=.0009); hp.cut(rib, [box((.03, .0050, .0190), at=(0, .0170, -.1160 - i * .0280), bevel=.0020) for i in range(6)], bevel=.0006); B.append(rib)
B += [side([(-.0960, -.0100), (-.0960, -.0330), (-.2500, -.0300), (-.2700, -.0180), (-.2700, -.0100)], .0170, STL, bevel=.0036, seg=3), sec(side([(-.0960, -.0190), (-.0960, -.0270), (-.2400, -.0255), (-.2520, -.0190)], .0188, MET, bevel=.0010))]
for z in (-.1120, -.2320): B += screw((-.0098, -.0225, z), (-1, 0, 0), r=.0026, h=.0014, kind='slot') + screw((.0098, -.0225, z), (1, 0, 0), r=.0026, h=.0014, kind='slot')
B += [hp.prism([(x * 1.10, y * 1.10) for x, y in oc], .0050, at=(0, 0, -.1020), plane='xy', mat=BRS, bevel=.0010), hp.prism([(x * 1.06, y * 1.06) for x, y in oc], .0030, at=(0, 0, -.2700), plane='xy', mat=BRS, bevel=.0008)]
# ── side plates with a brass company seal
for s in (-1, 1):
    B += [side([(.0360, -.0330), (.0330, -.0080), (.0060, .0060), (-.0140, .0060), (-.0140, -.0400), (.0220, -.0400)], .0020, STL, bevel=.0007, x=s * .0124), *screw((s * .0132, -.0340, .0230), (s, 0, 0), r=.0024, kind='slot'), *screw((s * .0132, -.0010, -.0090), (s, 0, 0), r=.0024, kind='slot')]
    B += [cyl(.0098, .0014, at=(s * .0136, -.0180, .0080), axis='x', mat=BRS, verts=30, bevel=.0004), sec(cyl(.0084, .0006, at=(s * .0145, -.0180, .0080), axis='x', mat=BRS, verts=30, bevel=0)), lettering('M', (s * .0148, -.0180, .0080), (s, 0, 0), .0082, MET)]
# ── guard, grip: two bakelite panels round a steel tang, brass butt cap, lanyard ring
B += [ribbon([(-.0400, -.0440), (-.0420, -.0600), (-.0340, -.0700), (.0100, -.0700), (.0220, -.0610), (.0270, -.0400)], .0034, .0110, STL, bevel=.0010)]
def g(p):
    q = p.copy(); y = q[:, 1]; t = np.clip((-.020 - y) / .106, 0, 1); q[:, 2] -= .0480 + (-.034 - y) * .30 + .010 * t * t; hz = .0205 - .0050 * np.sin(np.clip(t * 1.5, 0, 1) * math.pi) + .0075 * t * t; hx = .0138 + .0022 * t - .0014 * np.sin(np.clip(t * 1.4, 0, 1) * math.pi)
    d = (np.sqrt((q[:, 0] / hx) ** 2 + (np.abs(q[:, 2]) / hz) ** 2.3 + 1e-9) - 1) * .0125; return smax(smax(d, y + .020, .004), -(y + .126) + (p[:, 2] - .085) * -.24, .004)
B += [mesh_sdf(g, (-.022, -.140, .010), (.022, -.014, .125), .0026, BAK, tris=2200, name='grip'), hp.prism([(.0150 * math.cos(a), .0300 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))], .0060, at=(0, -.1275, .0870), rot=(-13.5, 0, 0), plane='xz', mat=BRS, bevel=.0014)]
B += [side([(.0360 + i * .0001, -.0300), (.0300, -.0400), (.0590, -.1240), (.0640, -.1240)], .0090, STL, bevel=.0008) for i in range(1)] + [cyl(.0052, .0014, at=(s * .0136, -.0760, .0610), axis='x', mat=BRS, verts=20, bevel=.0004) for s in (-1, 1)] + [hp.torus(.0070, .0014, at=(0, -.1370, .0900), axis='x', mat=MET, seg=20, sides=8)]
# ── sights
SY = .0375
B += [side([(.0060, .0230), (.0060, .0300), (.0000, .0400), (-.0050, .0400), (-.0050, .0230)], .0190, MET, bevel=.0010)]; hp.cut(B[-1], [box((.0042, .0110, .04), at=(0, .0400, 0), bevel=0)], bevel=.0004)
B += [cyl(.0013, .0010, at=(s * .0058, .0366, .0023), axis='z', rot=(-30, 0, 0), mat=LAMP, verts=10, bevel=0) for s in (-1, 1)] + [side([(-.2610, .0230), (-.2700, .0385), (-.2740, .0385), (-.2780, .0230)], .0030, MET, bevel=.0005), box((.0022, .0050, .0010), at=(0, .0355, -.2684), rot=(-30, 0, 0), mat=LAMP, bevel=0)]
B += [lettering('FINAL NOTICE', (-.0140, .0000, -.1840), (-1, 0, 0), .0078, BRS), lettering('PAID IN FULL', (.0140, .0000, -.1840), (1, 0, 0), .0072, BRS)]
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05], .018); report(B); root = hp.group('body', B)

# ── moving parts
trigger(root)
h = [side([(.0060, -.0060), (.0100, .0160), (.0120, .0250), (.0240, .0290), (.0290, .0250), (.0220, .0190), (.0240, -.0060)], .0070, MET, bevel=.0012)]; h += [box((.0076, .0012, .0070), at=(0, .0282 - i * .0014, .0225 + i * .0022), rot=(18, 0, 0), mat=MET, bevel=.0003, seg=1) for i in range(3)]; hp.group('hammer', h, pivot=(0, -.0080, .0170), parent=root)
CP = (-.0150, -.0400, -.0800)   # hinge of the crane, low on the left
cr = hp.group('crane', [side([(-.0730, -.0420), (-.0730, CY + .0040), (-.0800, CY + .0040), (-.0800, -.0420)], .0100, STL, bevel=.0014), cyl(.0046, .0900, at=(0, CY, -.0900), axis='z', mat=MET, verts=18, bevel=.0008), sec(cyl(.0056, .0100, at=(0, CY, -.1360), axis='z', mat=MET, verts=18, bevel=.0010))], pivot=CP, parent=root)
c = cyl(CR, CZ0 - CZ1, at=(0, CY, (CZ0 + CZ1) / 2), axis='z', mat=STL, verts=48, bevel=.0014); A = [math.radians(90 + i * 60) for i in range(6)]; R = .0152
hp.cut(c, [cyl(.0062, .08, at=(R * math.cos(a), CY + R * math.sin(a), -.047), axis='z', bevel=0, verts=20) for a in A] + [cyl(.0052, .0320, at=((CR + .0012) * math.cos(a + math.pi / 6), CY + (CR + .0012) * math.sin(a + math.pi / 6), CZ1 + .0100), axis='z', bevel=0, verts=16) for a in A], bevel=.0006)
C_ = [c, sec(cyl(.0060, .0020, at=(0, CY, CZ0 + .0006), axis='z', mat=MET, verts=18, bevel=.0005))] + [cyl(.0060, .0004, at=(R * math.cos(a), CY + R * math.sin(a), CZ1 + .0100), axis='z', mat='M_dark', verts=16, bevel=0) for a in A] + [box((.0036, .0014, .0060), at=((CR + .0002) * math.cos(a), CY + (CR + .0002) * math.sin(a), CZ0 - .0100), rot=(0, 0, math.degrees(a) - 90), mat='M_dark', bevel=0) for a in A]
cyl_ = hp.group('cylinder', C_, pivot=(0, CY, -.047), parent=cr)
def round_(x, y): return [hp.lathe([(0, 0), (.0068, 0), (.0068, .0016), (.0058, .0020), (.0058, .0330), (0, .0330)], at=(x, y, CZ0 + .0014), axis='z', rot=(0, 180, 0), mat=BRS, verts=18), cyl(.0024, .0004, at=(x, y, CZ0 + .0015), axis='z', mat=COP, verts=12, bevel=0)]
for i, a in enumerate(A):
    p = (R * math.cos(a), CY + R * math.sin(a)); hp.group(f'round_{i + 1}', round_(*p), pivot=(*p, CZ0), parent=cyl_)
    hp.group(f'slug_{i + 1}', [hp.lathe([(.0056, 0), (.0056, .0060), (.0040, .0120), (.0016, .0140), (0, .0140)], at=(*p, CZ1 + .0120), axis='z', rot=(0, 180, 0), mat=COP, verts=16)], pivot=(*p, CZ1), parent=cyl_)
# speedloader with six fresh rounds, carried in the left hand
L = [cyl(.0215, .0120, at=(0, -.30, .0060), axis='z', mat=POLY, verts=36, bevel=.0020), cyl(.0090, .0140, at=(0, -.30, .0180), axis='z', mat=BRS, verts=24, bevel=.0018)]
for a in A: x, y = R * math.cos(a), -.30 + R * math.sin(a); L += [hp.lathe([(.0068, 0), (.0068, .0016), (.0058, .0020), (.0058, .0330), (.0056, .0380), (.0040, .0450), (.0014, .0475), (0, .0475)], at=(x, y, .0010), axis='z', rot=(0, 180, 0), mat=BRS, verts=16)]
hp.group('loader', L, pivot=(0, -.30, 0), parent=root)
F = [lettering('golden handshake', (-.0144, -.0225, -.1740), (-1, 0, 0), .0070, 'M_vm_ivory', stencil=False, slant=.35, tilt=1), *[hp.prism([(x * 1.09, y * 1.09) for x, y in oc], .0040, at=(0, 0, z), plane='xy', mat=BRS, bevel=.0008) for z in (-.1300, -.2380)]]
finish_parts(F, root)
for n, a, r_, par in (('muzzle', (0, 0, -.291), (0, 0, 0), root), ('eject', (-.045, -.035, -.020), (0, 120, 0), root), ('sight', (0, SY, 0), (0, 0, 0), root), ('grip_r', (0, -.070, .052), (0, 0, 0), root), ('grip_l', (0, -.074, .040), (0, 0, 0), root), ('chambers', (0, CY, CZ0), (0, 0, 0), cyl_), ('spur', (0, .0280, .0240), (0, 0, 0), root)): hp.empty(n, a, r_, parent=par)
done('notice.glb')
