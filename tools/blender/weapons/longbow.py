"""LONGBOW 9MJ: single-shot coil rifle, 1.3 m. Origin: bore axis above the trigger."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
start(21)
BONE, POLY, MET, COP, GLOW, CG, ORA, LENS = 'M_vm_bone', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_glow', 'M_vm_coilglow', 'M_vm_orange', 'M_vm_lens'
B = []; sec = hp.secondary

# ── receiver
rc = section(chamfered(.0240, -.0260, .0330, .0060, .0110), -.215, .120, MET, bevel=.0014)
hp.cut(rc, [box((.020, .0200, .092), at=(.0170, .0085, -.004), bevel=0), box((.012, .0075, .070), at=(.0240, .0245, -.140), bevel=.002), box((.012, .0075, .070), at=(-.0240, .0245, -.140), bevel=.002), *[box((.06, .0032, .0060), at=(0, .0335, .112 - i * .0098), bevel=0) for i in range(4)]], bevel=.0008); B.append(rc)
B += [box((.0006, .019, .090), at=(.0072, .0085, -.004), mat='M_dark', bevel=0)]
# bone armour over the sides, stepped towards the front
for s in (-1, 1):
    B.append(side([(.112, -.0200), (.112, .0160), (.100, .0245), (-.070, .0245) if s < 0 else (.052, .0245), (-.086, .0130) if s < 0 else (.046, .0180), (-.086, -.0120) if s < 0 else (.046, -.0050), (-.074, -.0200) if s < 0 else (.040, -.0200)], .0036, BONE, bevel=.0011, x=s * .0252))
    B.append(side([(-.098, -.0200), (-.098, .0100), (-.114, .0185), (-.206, .0185), (-.206, -.0200)], .0034, BONE, bevel=.0011, x=s * .0251))
    B.append(sec(side([(-.176, -.0190), (-.190, .0175), (-.205, .0175), (-.205, -.0190)], .0012, BONE, bevel=.0004, x=s * .0272)))
    for z, y in ((.101, -.0110), (.101, .0110), (-.108, -.0110), (-.198, .0110), (-.198, -.0120)): B += screw((s * .0270, y, z), (s, 0, 0), r=.0030, h=.0017)
B += [section(chamfered(.0255, -.0275, .0345, .0060, .0110), .118, .1290, MET, bevel=.0014), section(chamfered(.0275, -.0300, .0350, .0070, .0110), -.2260, -.213, MET, bevel=.0016)]
B += [box((.0024, .0030, .098), at=(.0246, .0202, -.004), mat=MET, bevel=.0008), box((.0024, .0030, .098), at=(.0246, -.0032, -.004), mat=MET, bevel=.0008)]
# heat sink behind the coils
B += [box((.0420, .0120, .0022), at=(0, .0390, -.128 - i * .0062), mat=MET, bevel=.0006, seg=1) for i in range(13)]; B.append(box((.0300, .0040, .0840), at=(0, .0345, -.165), mat=MET, bevel=.0008))

# ── coil barrel: two spine rails carry seven stages round a ceramic bore
Z0, STEP, N = -.262, .0800, 7
B.append(tube_z([(.0098, -.215), (.0098, -.862)], POLY, verts=24)); sec(B[-1])
for y, w in ((.0345, .0190), (-.0325, .0230)): B.append(box((w, .0085, .640), at=(0, y, -.545), mat=MET, bevel=.0018))
B.append(box((.0130, .0050, .600), at=(0, .0405, -.545), mat=BONE, bevel=.0014)); B += [box((.0150, .0014, .0360), at=(0, .0428, -.262 - i * .080), mat=MET, bevel=.0004) for i in range(7)] + [box((.0085, .0010, .0290), at=(0, .0437, -.262 - i * .080), mat=CG, bevel=.0003) for i in range(7)]
for s in (-1, 1): B += [box((.0010, .0070, .0200), at=(s * .0318, .0190, -.302 - i * .080), mat=CG, bevel=.0003) for i in range(6)] + [box((.0030, .0105, .0250), at=(s * .0300, .0190, -.302 - i * .080), mat=POLY, bevel=.0008) for i in range(6)]
for i in range(N):
    z = Z0 - i * STEP; B.append(coil(z + .0215, z - .0215, .0235, 8, .0030, verts=22))
    for d in (.0252, -.0252): B += [cyl(.0272, .0046, at=(0, 0, z + d), axis='z', mat=MET, verts=24, bevel=.0010, seg=1)]
    B.append(cyl(.0190, .0110, at=(0, 0, z - .0332), axis='z', mat=CG, verts=20, bevel=0)); B.append(cyl(.0215, .0030, at=(0, 0, z - .0332), axis='z', mat=POLY, verts=20, bevel=.0006, seg=1))
    for s in (-1, 1): B += [side([(z + .0262, -.0300), (z + .0262, .0320), (z + .0180, .0340), (z - .0180, .0340), (z - .0262, .0320), (z - .0262, -.0300)], .0026, BONE if i in (0, 3, 6) else MET, bevel=.0008, x=s * .0278)] if i in (0, 3, 6) else [hp.rod((s * .0262, .0270, z + .024), (s * .0262, -.0270, z - .024), .0018, MET, 8, .0003)[0]]
    if i in (0, 3, 6):
        for s in (-1, 1): B += [*screw((s * .0290, .0220, z), (s, 0, 0), r=.0030, h=.0016), *screw((s * .0290, -.0200, z), (s, 0, 0), r=.0030, h=.0016)]
# bus bars and cables along the left
B += [box((.0030, .0062, .560), at=(-.0315, -.0085, -.505), mat=COP, bevel=.0008), box((.0030, .0062, .560), at=(-.0315, .0085, -.505), mat=COP, bevel=.0008)]
B += [box((.0062, .0260, .0100), at=(-.0318, 0, Z0 - i * STEP - .040), mat=POLY, bevel=.0014) for i in range(N - 1)]
for y, m in ((.0085, ORA), (-.0085, POLY)): B.append(hp.tube([(-.0315, y, -.232), (-.0350, y, -.214), (-.0345, y - .002, -.180), (-.0290, y - .006, -.150), (-.0240, y - .006, -.140)], .0034, m, 12, fillet=.014)); B.append(cyl(.0046, .0100, at=(-.0318, y, -.2300), axis='z', mat=MET, verts=16, bevel=.0010))
# emitter
B.append(section(chamfered(.0300, -.0370, .0400, .0120, .0120), -.8260, -.8560, MET, bevel=.0018)); B.append(section(chamfered(.0308, -.0378, .0408, .0122, .0122), -.8350, -.8450, ORA, bevel=.0014))
for a in (45, 135, 225, 315):
    pr = side([(-.850, .0140), (-.850, .0300), (-.900, .0270), (-.955, .0190), (-.960, .0130), (-.930, .0125)], .0095, MET, bevel=.0016); hp.move(pr, rot=(0, 0, a - 90)); B.append(pr); c = side([(-.866, .0302), (-.866, .0318), (-.905, .0288), (-.905, .0272)], .0060, BONE, bevel=.0006); hp.move(c, rot=(0, 0, a - 90)); B.append(c)
B += [tube_z([(.0070, -.850), (.0125, -.850), (.0125, -.900), (.0110, -.904), (.0070, -.904)], POLY, verts=24), cyl(.0132, .0060, at=(0, 0, -.872), axis='z', mat=CG, verts=24, bevel=0), cyl(.0132, .0060, at=(0, 0, -.888), axis='z', mat=CG, verts=24, bevel=0), cyl(.0068, .05, at=(0, 0, -.879), axis='z', mat='M_dark', verts=16, bevel=0)]

# ── capacitors under the receiver front and a handguard to hold on to
B += [section(chamfered(.0265, -.0700, -.0340, .0120, .0040), -.2450, -.4700, POLY, bevel=.0024)]
for s in (-1, 1): B += [box((.0030, .0100, .0180), at=(s * .0262, -.0520, -.268 - i * .0260), mat=POLY, bevel=.0012) for i in range(7)]
B += [box((.0300, .0022, .0060), at=(0, -.0704, -.262 - i * .0110), mat=POLY, bevel=.0008, seg=1) for i in range(18)]
B += [cyl(.0145, .0640, at=(s * .0165, -.0430, -.178), axis='z', mat=MET, verts=28, bevel=.0018) for s in (-1, 1)]; B += [sec(cyl(.0150, .0080, at=(s * .0165, -.0430, -.178 + d), axis='z', mat=BONE, verts=28, bevel=.0010)) for s in (-1, 1) for d in (-.022, .022)]; B += [cyl(.0050, .0100, at=(s * .0165, -.0430, -.1420), axis='z', mat=COP, verts=14, bevel=.0010) for s in (-1, 1)]

# ── lower: cell bay, trigger group, grip, stock
lo = side([(.120, -.0240), (.120, -.0320), (.040, -.0420), (-.046, -.0440), (-.052, -.0660), (-.144, -.0640), (-.150, -.0240)], .0420, POLY, bevel=.0026, seg=3); hp.cut(lo, [box((.0330, .080, .0800), at=(0, -.066, -.0980), bevel=0)], bevel=.0010); B.append(lo)
B += [box((.031, .0006, .078), at=(0, -.0275, -.098), mat='M_dark', bevel=0), pin((0, -.0310, .100), .0032, .0445), pin((0, -.0330, -.1460), .0032, .0445)]
B.append(ribbon([(-.0460, -.0540), (-.0450, -.0690), (-.0350, -.0765), (.0160, -.0765), (.0280, -.0690), (.0340, -.0480)], .0042, .0145, POLY, bevel=.0012))
def grip(p):
    q = p.copy(); y = q[:, 1]; t = np.clip((-.042 - y) / .098, 0, 1); q[:, 2] -= .0560 + (-.042 - y) * .30; hz = .0240 - .0035 * np.sin(t * math.pi) + .0030 * t; hx = .0150 + .0014 * np.sin(t * math.pi); k = np.sqrt((q[:, 0] / hx) ** 2 + (np.abs(q[:, 2]) / hz) ** 2.6 + 1e-9); d = (k - 1) * .0135
    d += .0010 * np.cos(np.clip((y + .070) / .0200, -1.4, 2.2) * 2 * math.pi) * np.clip(-q[:, 2] / .02, 0, 1); return smax(smax(d, y + .036, .004), -(y + .142) + (p[:, 2] - .085) * -.28, .004)
B.append(mesh_sdf(grip, (-.022, -.152, .012), (.022, -.030, .130), .0026, POLY, tris=1800, name='grip')); B.append(sec(box((.0285, .0055, .048), at=(0, -.1420, .0880), rot=(-15.5, 0, 0), mat=POLY, bevel=.0018)))
st = side([(.126, .0200), (.180, .0120), (.330, .0100), (.330, -.1250), (.315, -.1300), (.290, -.1280), (.262, -.0860), (.200, -.0560), (.126, -.0300)], .0380, POLY, bevel=.0055, seg=3); hp.cut(st, [side([(.212, -.0200), (.300, -.0200), (.300, -.0900), (.276, -.0660), (.226, -.0420)], .08, POLY, bevel=0)], bevel=.0018); B.append(st)
B += [section(chamfered(.0200, .0140, .0340, .002, .008), .176, .300, BONE, bevel=.0018), box((.0390, .1480, .0200), at=(0, -.0580, .3400), mat=POLY, bevel=.0055, seg=3)]; sec(B[-1]); B += [cyl(.0035, .0200, at=(0, .0100, z), axis='y', mat=MET, verts=12, bevel=.0006) for z in (.200, .276)]

# ── scope: 34 mm tube, turrets, coated front lens. `sight` is the rear lens.
SY = .0900
B.append(tube_z([(.0150, .0720), (.0212, .0720), (.0222, .0700), (.0222, .0440), (.0205, .0420), (.0205, .0300), (.0172, .0200), (.0172, -.1500), (.0200, -.1640), (.0286, -.1950), (.0296, -.1980), (.0296, -.2560), (.0284, -.2580), (.0262, -.2580), (.0258, -.2540), (.0258, -.2380)], MET, at=(0, SY, 0), verts=40))
B += [tube_z([(.0224, .0660 - i * .0040), (.0230, .0650 - i * .0040), (.0230, .0630 - i * .0040), (.0224, .0620 - i * .0040)], POLY, at=(0, SY, 0), verts=36) for i in range(5)]
B += [cyl(.0258, .0030, at=(0, SY, -.2420), axis='z', mat=LENS, verts=36, bevel=0), cyl(.0195, .0020, at=(0, SY, .0660), axis='z', mat='M_dark', verts=32, bevel=0), tube_z([(.0185, .0722), (.0205, .0735), (.0222, .0722)], POLY, at=(0, SY, 0), verts=36)]
B += [box((.0400, .0340, .0420), at=(0, SY, -.0580), mat=MET, bevel=.0030, seg=3), cyl(.0118, .0170, at=(0, SY + .0250, -.0580), axis='y', mat=MET, verts=28, bevel=.0014), cyl(.0118, .0150, at=(.0270, SY, -.0580), axis='x', mat=MET, verts=28, bevel=.0014), cyl(.0090, .0090, at=(-.0240, SY, -.0580), axis='x', mat=POLY, verts=24, bevel=.0014)]
for a in range(0, 360, 30): c, s_ = math.cos(math.radians(a)), math.sin(math.radians(a)); B += [box((.0022, .0120, .0022), at=(.0118 * c, SY + .0255, -.0580 + .0118 * s_), mat=MET, bevel=.0004, seg=1), box((.0110, .0022, .0022), at=(.0275, SY + .0118 * c, -.0580 + .0118 * s_), mat=MET, bevel=.0004, seg=1)]
B += [sec(cyl(.0121, .0016, at=(0, SY + .0190, -.0580), axis='y', mat=BONE, verts=28, bevel=.0004))]
for z in (.0050, -.1220):
    B += [tube_z([(.0174, z + .0090), (.0212, z + .0080), (.0212, z - .0080), (.0174, z - .0090)], MET, at=(0, SY, 0), verts=36), box((.0260, .0360, .0170), at=(0, .0560, z), mat=MET, bevel=.0022), box((.0520, .0070, .0150), at=(0, SY, z), mat=MET, bevel=.0016)]
    for s in (-1, 1): B += screw((s * .0215, SY + .0036, z), (0, 1, 0), r=.0028)
# charge gauge on the left of the scope mount: five cells
B += [box((.0100, .0150, .0420), at=(-.0195, .0560, -.0300), rot=(0, 0, 0), mat=POLY, bevel=.0018), box((.0285, .0180, .0080), at=(-.0300, .0560, .0050), rot=(-14, 10, 0), mat=POLY, bevel=.0018)]

D = lambda n, at, nrm, h, **k: B.append(hp.decal(n, at, nrm, height=h, offset=.0003, **k))
B.append(side([(.082, -.0125), (.082, .0110), (.006, .0110), (-.002, .0030), (-.002, -.0125)], .0014, POLY, bevel=.0005, x=-.0272)); D('longbow', (-.0280, .0025, .0420), (-1, 0, 0), .0125); D('longbow', (.0270, .0020, .0800), (1, 0, 0), .0100); D('lbl_voltage', (-.0268, -.0020, -.1480), (-1, 0, 0), .0210); D('serial_3', (-.0280, -.0082, .0420), (-1, 0, 0), .0046); D('lbl_hot', (.0268, -.0020, -.1480), (1, 0, 0), .0210); D('hazard_thin', (-.0293, -.0010, Z0), (-1, 0, 0), .0090, width=.040, uspan=(0, .16)); D('hazmat', (-.0293, 0, Z0 - 3 * STEP), (-1, 0, 0), .0200)
densify([o for o in B if len(o.data.polygons) < 400 and max(o.dimensions) > .05 and max(o.dimensions) < .5], .034); report(B); root = hp.group('body', B)

# ── moving parts
b = [box((.0140, .0170, .0880), at=(.0140, .0085, -.004), mat=MET, bevel=.0014), cyl(.0046, .0340, at=(.0370, .0030, .0240), axis='x', rot=(0, 0, -24), mat=MET, verts=18, bevel=.0010)]; sec(b); kn = hp.sphere(.0098, at=(.0545, -.0048, .0240), mat=ORA, seg=22, rings=14); b.append(kn); b += [box((.0010, .0022, .056), at=(.0212, .0130 - i * .0046, .002), mat='M_dark', bevel=0) for i in range(3)]
hp.group('bolt', b, pivot=(.0140, .0085, .0240), parent=root)
t = [ribbon([(-.0030, -.0430), (-.0055, -.0530), (-.0030, -.0630), (.0035, -.0700)], .0040, .0090, MET, bevel=.0011, seg=3)]; sec(t); hp.group('trigger', t, pivot=(0, -.0420, -.001), parent=root)
c = [box((.0310, .1000, .0770), at=(0, -.0800, -.0980), mat=POLY, bevel=.0036, seg=3), box((.0350, .0160, .0820), at=(0, -.1280, -.0980), mat=ORA, bevel=.0032, seg=3), box((.0300, .0040, .0600), at=(0, -.0285, -.0980), mat=COP, bevel=.0010)]
for s in (-1, 1): c += [box((.0018, .0520, .0120), at=(s * .0158, -.0880, -.0980 + (i - 1) * .0210), mat=CG, bevel=.0006) for i in range(3)] + [box((.0026, .0600, .0050), at=(s * .0158, -.0880, -.0980 + (i - 1.5) * .0210), mat=MET, bevel=.0008) for i in range(4)]
c += [box((.0330, .0050, .0790), at=(0, -.0560, -.0980), mat=MET, bevel=.0012), side([(-.0560, -.1360), (-.0560, -.1420), (-.1400, -.1420), (-.1400, -.1360), (-.1330, -.1360), (-.1330, -.1385), (-.0630, -.1385), (-.0630, -.1360)], .0120, MET, bevel=.0010)]; c.append(hp.decal('hazard_short', (-.0177, -.1280, -.0980), (-1, 0, 0), height=.0100, width=.050, offset=.0003, uspan=(0, .9)))
hp.group('cell', c, pivot=(0, -.0450, -.0980), parent=root)
# ── the armourer's finish: hidden until it is earned
finish_parts([lettering('long division', (-.0274, -.0020, -.1500), (-1, 0, 0), .0125, 'M_vm_ivory', stencil=False, slant=.3, tilt=2, offset=.0008), *[box((.0014, .0560, .0050), at=(s * .0296, .0010, -.262 - i * .24 + d), mat='M_vm_brass', bevel=.0005) for i in range(3) for s in (-1, 1) for d in (-.0170, .0170)]], root)
for n, a, r_ in (('muzzle', (0, 0, -.965), (0, 0, 0)), ('eject', (.028, .010, -.004), (24, -80, 0)), ('sight', (0, SY, .0735), (0, 0, 0)), ('grip_r', (0, -.0800, .0620), (0, 0, 0)), ('grip_l', (0, -.0720, -.330), (0, 0, 0)), ('screen', (-.0300 + .0008, .0560 + .0012, .0050 + .0040), (-14, 10, 0))): hp.empty(n, a, r_, parent=root)
done('longbow.glb')
