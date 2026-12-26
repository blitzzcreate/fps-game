"""Grenade and pickups. The ammunition box and the med kit stand on the decks of every car and, smaller, are what robots drop. Origin on the floor, front faces +Z."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
BONE, POLY, MET, COP, GLOW, ORA, GUARD, AMB, GRN = 'M_vm_bone', 'M_vm_poly', 'M_vm_metal', 'M_vm_copper', 'M_vm_glow', 'M_vm_orange', 'M_vm_guard', 'M_vm_lamp', 'M_vm_lamp_green'
box, cyl, sec = hp.box, hp.cyl, hp.secondary

def grenade_parts(k=1.0):
    o = [hp.lathe([(0, -.0440), (.0250, -.0440), (.0290, -.0410), (.0302, -.0370), (.0302, -.0290), (.0285, -.0275), (.0285, -.0250), (.0302, -.0235), (.0302, -.0110), (.0285, -.0095), (.0285, -.0070), (.0302, -.0055), (.0302, .0070), (.0285, .0085), (.0285, .0110), (.0302, .0125), (.0302, .0240), (.0290, .0280), (.0200, .0320), (.0170, .0330), (.0170, .0400), (.0150, .0420), (0, .0420)], mat=GUARD, verts=30),
         sec(hp.lathe([(.0303, -.0050), (.0310, -.0045), (.0310, .0060), (.0303, .0065)], mat=GUARD, verts=30)), cyl(.0110, .0140, at=(0, .0470, 0), mat=MET, verts=20, bevel=.0014), cyl(.0302, .0022, at=(0, .0262, 0), mat=GLOW, verts=30, bevel=0),
         side([(.0060, .0500), (.0060, .0560), (-.0300, .0540), (-.0350, .0460), (-.0350, -.0200), (-.0325, -.0200), (-.0325, .0440), (-.0290, .0500)], .0100, MET, bevel=.0009), hp.torus(.0095, .0011, at=(.0170, .0470, 0), axis='z', mat=MET, seg=22, sides=8)]
    sec(o[4]); o += [cyl(.0022, .0150, at=(.0060, .0500, 0), axis='x', mat=MET, verts=10, bevel=.0004)]; return hp.move(o, scale=k)

def build(name, fn, **k):
    start(4); fn(); t = hp.finish(samples=40, **k); hp.export(f'weapons/{name}.glb')

def grenade(): hp.group('grenade', grenade_parts())
def pickup_grenade():
    o = grenade_parts(1.5); hp.move(o, rot=(0, 0, 90)); hp.move(o, at=(0, .047, 0)); a = hp.copy(o, at=(.004, 0, .096)); b = [box((.190, .012, .205), at=(.0, .006, .048), mat=POLY, bevel=.004), *[box((.012, .040, .205), at=(x, .024, .048), mat=GUARD, bevel=.003) for x in (-.045, .045)], hp.rod((-.045, .050, -.055), (-.045, .050, .150), .004, MET, 10)[0]]; hp.group('pickup', [*o, *a, *b, box((.030, .010, .160), at=(-.085, .016, .048), mat=GLOW, bevel=.002)])

def tub(w, h, d, paint, t=.012):
    """Open steel box with rolled rim, ribs and feet. Returns the parts; the floor is at y=0."""
    o = [box((w, .020, d), at=(0, .022, 0), mat=paint, bevel=.004, seg=1), *[box((w, h - .02, t), at=(0, h / 2 + .01, s * (d - t) / 2), mat=paint, bevel=.003, seg=1) for s in (-1, 1)], *[box((t, h - .02, d - t * 2), at=(s * (w - t) / 2, h / 2 + .01, 0), mat=paint, bevel=0) for s in (-1, 1)]]
    o += [box((w + .012, .018, .020), at=(0, h, s * (d - .012) / 2), mat=paint, bevel=.004, seg=1) for s in (-1, 1)] + [box((.020, .018, d - .02), at=(s * (w - .012) / 2, h, 0), mat=paint, bevel=.004, seg=1) for s in (-1, 1)]
    o += [box((.026, h * .72, .008), at=(x, h * .46, s * (d / 2 + .003)), mat=paint, bevel=.002, seg=1) for x in (-w * .36, w * .36) for s in (-1, 1)] + [box((.040, .024, .040), at=(x * (w / 2 - .035), .010, z * (d / 2 - .035)), mat=POLY, bevel=0) for x in (-1, 1) for z in (-1, 1)]; return o
def rounds(at, n, step, r=.0085, L=.062):
    """A run of linked cartridges: brass cases, dark links. step is the (y, z) vector from one to the next."""
    o = []
    for i in range(n): y, z = at[1] + step[0] * i, at[2] + step[1] * i; o += [hp.cyl(r, L, at=(at[0], y, z), axis='x', mat=COP, verts=6, bevel=0), hp.cyl(r * .62, L * .34, at=(at[0] + L * .64, y, z), axis='x', mat=MET, verts=5, bevel=0, r2=r * .15)]
    return o
def pickup_ammo():
    """An open ammunition box: lid thrown back, magazines standing in rows, two belts hanging over the front. 56 cm wide; drops use it smaller."""
    w, h, d = .56, .215, .32; o = tub(w, h, d, ORA); o.append(box((w - .03, .010, d - .03), at=(0, h * .52, 0), mat=GUARD, bevel=0))
    for i in range(6): x = -.232 + i * .046; o += [box((.032, .150, .105), at=(x, h * .52 + .075, -.055), rot=(-7, 0, 0), mat=GUARD, bevel=.004, seg=1), hp.cyl(.0085, .050, at=(x, h * .52 + .154, -.055), axis='z', mat=COP, verts=6, bevel=0)]
    for x in (.105, .185): o += rounds((x, h + .013, -.095), 10, (0, .0245), r=.0098) + rounds((x, h - .003, d / 2 + .015), 5, (-.0245, 0), r=.0098)
    for x in (-.17, -.06): o += [box((.095, .085, .105), at=(x, h * .52 + .043, .080), mat=BONE, bevel=.004, seg=1), box((.097, .022, .107), at=(x, h * .52 + .048, .080), mat=GLOW if x > -.1 else ORA, bevel=0)]
    # lid, hinged at the back and thrown open: its lamp is seen from across the car
    lid = [box((w + .014, .014, d + .010), at=(0, 0, (d + .010) / 2), mat=ORA, bevel=.004, seg=1), *[box((w + .014, .034, .010), at=(0, -.018, z), mat=ORA, bevel=.003, seg=1) for z in (.004, d + .004)], *[box((.010, .034, d), at=(s * (w + .004) / 2, -.018, d / 2 + .004), mat=ORA, bevel=0) for s in (-1, 1)], box((w * .82, .010, .040), at=(0, -.011, d * .80), mat=POLY, bevel=0), box((w * .74, .012, .022), at=(0, -.014, d * .80), mat=AMB, bevel=0), box((w * .74, .010, .022), at=(0, .010, d * .80), mat=AMB, bevel=0), hp.decal('explosive', (0, -.0072, d * .40), (0, -1, 0), up=(0, 0, 1), height=.085, offset=.001), hp.decal('hazard_thin', (0, .0072, d * .35), (0, 1, 0), up=(0, 0, 1), height=.030, width=.46, uspan=(0, .8), offset=.001)]
    hp.move(lid, rot=(-104, 0, 0)); hp.move(lid, at=(0, h + .012, -d / 2 - .004)); o += lid; o += [cyl(.009, .070, at=(x, h + .008, -d / 2 - .010), axis='x', mat=MET, verts=8, bevel=0) for x in (-.18, .18)]
    # front lamp, handles, latch
    o += [box((.200, .040, .010), at=(-.115, h * .60, d / 2 + .004), mat=POLY, bevel=.002, seg=1), box((.176, .020, .010), at=(-.115, h * .60, d / 2 + .009), mat=AMB, bevel=0), hp.decal('serial_1', (-.115, h * .28, d / 2 + .0006), (0, 0, 1), height=.018, offset=.0008)]
    for s in (-1, 1): o += [hp.tube([(s * (w / 2), h * .70, -.06), (s * (w / 2 + .030), h * .62, -.06), (s * (w / 2 + .030), h * .62, .06), (s * (w / 2), h * .70, .06)], .007, MET, 6), box((.008, .016, .070), at=(s * (w / 2 + .006), h * .36, 0), mat=AMB, bevel=0)]
    hp.group('pickup', o)
def pickup_health():
    """A latched medical case: bone white, rounded, a lit green cross on the lid and on each long side. 50 cm wide."""
    w, h, d = .50, .225, .34; o = [box((w, h * .60, d), at=(0, h * .30 + .012, 0), mat='M_paint_white', bevel=.022, seg=3, wear=.3), box((w, h * .36, d), at=(0, h * .81 + .012, 0), mat='M_paint_white', bevel=.022, seg=3, wear=.3), box((w - .020, .014, d - .020), at=(0, h * .615 + .012, 0), mat=POLY, bevel=0)]
    # green band round the body, dark corner bumpers
    o += [box((w + .003, .026, d + .003), at=(0, h * .49, 0), mat='M_paint_green', bevel=0)]
    for x in (-1, 1):
        for z in (-1, 1): o += [box((.052, h * .30, .052), at=(x * (w / 2 - .020), h * .17, z * (d / 2 - .020)), mat=POLY, bevel=.010, seg=1), box((.052, h * .22, .052), at=(x * (w / 2 - .020), h * .90, z * (d / 2 - .020)), mat=POLY, bevel=.010, seg=1)]
    top = h * .99 + .012; o += [box((.196, .006, .196), at=(0, top + .001, -.030), mat=GUARD, bevel=0), *cross((0, top + .003, -.030), (0, 1, 0), (0, 0, -1), .168, GRN, t=.008)]
    for s in (-1, 1): z = s * (d / 2 + .001); o += [box((.120, .120, .006), at=(0, h * .52, z), mat=GUARD, bevel=0), *cross((0, h * .52, z + s * .002), (0, 0, s), (0, 1, 0), .098, GRN, t=.006)]
    for x in (-.155, .155): o += [box((.046, .064, .012), at=(x, h * .64, d / 2 + .004), mat=MET, bevel=.003, seg=1), box((.030, .024, .016), at=(x, h * .55, d / 2 + .007), mat=ORA, bevel=.002, seg=1)]
    for s in (-1, 1): e = s * w / 2; o += [hp.tube([(e, h * .36, -.075), (e + s * .030, h * .36, -.075), (e + s * .030, h * .36, .075), (e, h * .36, .075)], .008, MET, 6), box((.020, .020, .100), at=(e + s * .030, h * .36, 0), mat=POLY, bevel=.004, seg=1)]
    # a small lamp on the lid corner, and strips at the ends
    o += [hp.cyl(.024, .012, at=(.180, top + .004, .105), mat=POLY, verts=12, bevel=0), hp.sphere(.017, at=(.180, top + .010, .105), mat=GRN, seg=10, rings=6)] + [box((.008, .016, .150), at=(s * (w / 2 + .002), h * .80, 0), mat=GRN, bevel=0) for s in (-1, 1)]
    o += [hp.decal('service', (-.165, top, .110), (0, 1, 0), up=(0, 0, -1), height=.020, offset=.001)]; hp.group('pickup', o)
def cross(at, n, up, s, mat, t=.004): return [box_on(at, n, up, (s, s * .34, t), mat, bevel=t * .2, seg=1), box_on(at, n, up, (s * .34, s, t), mat, bevel=t * .2, seg=1)]

only = [a for a in sys.argv[1:] if not a.startswith('-')]
for n, f, k in (('grenade', grenade, dict(distance=.05)), ('pickup_ammo', pickup_ammo, dict(distance=.25, ground=0)), ('pickup_health', pickup_health, dict(distance=.25, ground=0)), ('pickup_grenade', pickup_grenade, dict(distance=.12, ground=0))):
    if not only or n in only: build(n, f, **k)
