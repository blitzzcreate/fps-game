"""Grenade, pickups and the supply lockers that stand on every vehicle. Lockers: origin on the floor at the back centre, front faces +Z."""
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

def case(paint, lamp, w=.300, h=.170, d=.170):
    o = [box((w, h * .74, d), at=(0, h * .37, 0), mat=paint, bevel=.007, seg=3, grid=.05), box((w * 1.015, h * .24, d * 1.03), at=(0, h * .865, 0), mat=paint, bevel=.008, seg=3), box((w * 1.02, .012, d * 1.035), at=(0, h * .735, 0), mat=POLY, bevel=.002)]
    for x in (-w * .30, w * .30): o += [box((.028, .052, .010), at=(x, h * .74, d * .52), mat=MET, bevel=.002), box((.016, .020, .014), at=(x, h * .70, d * .53), mat=MET, bevel=.002), *[box((.020, h * .70, .008), at=(x, h * .36, s * d * .505), mat=MET, bevel=.002) for s in (-1, 1)]]
    for x in (-w / 2, w / 2):
        for z in (-d / 2, d / 2): o += [box((.022, .030, .022), at=(x * .97, .018, z * .97), mat=POLY, bevel=.004), box((.020, .026, .020), at=(x * .975, h * .93, z * .97), mat=POLY, bevel=.004)]
    o += [hp.tube([(-.055, h * .98, 0), (-.055, h * 1.16, 0), (.055, h * 1.16, 0), (.055, h * .98, 0)], .006, MET, 10, fillet=.014), box((.080, .016, .018), at=(0, h * 1.16, 0), mat=POLY, bevel=.004), box((w * .42, .011, .006), at=(0, h * .56, d * .505), mat=lamp, bevel=.0015), box((w * .42, .011, .006), at=(0, h * .56, -d * .505), mat=lamp, bevel=.0015), box((w * .46, .019, .004), at=(0, h * .56, d * .500), mat=POLY, bevel=.001), box((w * .46, .019, .004), at=(0, h * .56, -d * .500), mat=POLY, bevel=.001)]; return o
def pickup_ammo():
    o = case(ORA, AMB); sec(o[0]); setm = [hp.decal('explosive', (0, .050, .0862), (0, 0, 1), height=.030, offset=.0006), hp.decal('hazard_thin', (0, .160, .0892), (0, 0, 1), height=.013, width=.27, uspan=(0, .8), offset=.0006), hp.decal('serial_1', (0, .050, -.0862), (0, 0, -1), height=.014, offset=.0006)]; hp.group('pickup', o + setm)
def pickup_health():
    o = case(BONE, GRN, .270, .165, .165); o += cross((0, .165 * .99 + .003, .046), (0, 1, 0), (0, 0, -1), .050, GRN); o += [hp.decal('service', (0, .048, .0838), (0, 0, 1), height=.018, offset=.0006)]; hp.group('pickup', o)
def cross(at, n, up, s, mat, t=.004): return [box_on(at, n, up, (s, s * .34, t), mat, bevel=t * .2, seg=1), box_on(at, n, up, (s * .34, s, t), mat, bevel=t * .2, seg=1)]

def locker(kind):
    ammo = kind == 'ammo'; paint, lamp = ('M_paint_teal', 'M_glow_amber') if ammo else ('M_paint_white', 'M_glow_green'); W, H, D_ = .74, 1.12, .34; S, SD, RB = 'M_steel', 'M_steel_dark', 'M_rubber'; o = []
    # carcass, open at the front
    o += [box((W, .040, D_), at=(0, .110, D_ / 2), mat=paint, bevel=.008, grid=.2), hp.prism([(0, 0), (D_, 0), (D_, .060), (D_ - .10, .135), (0, .135)], W, at=(0, H - .135, 0), plane='zy', mat=paint, bevel=.010), box((W, H - .20, .022), at=(0, H / 2, .011), mat=paint, bevel=.004, grid=.2)]
    o += [box((.026, H - .13, D_), at=(s * (W / 2 - .013), H / 2 - .005, D_ / 2), mat=paint, bevel=.006, grid=.2) for s in (-1, 1)] + [box((W - .05, H - .26, .006), at=(0, H / 2, .026), mat=SD, bevel=0)]
    # feet bolted to the deck, conduit, handle rails
    for s in (-1, 1): o += [box((.090, .014, D_ + .06), at=(s * (W / 2 - .07), .007, D_ / 2), mat=SD, bevel=.004), box((.050, .090, D_ - .04), at=(s * (W / 2 - .07), .050, D_ / 2), mat=SD, bevel=.006), hp.bolt((s * (W / 2 - .07), .014, D_ + .012), .012, .010), hp.bolt((s * (W / 2 - .07), .014, -.012), .012, .010), hp.tube([(s * (W / 2 + .004), .25, .06), (s * (W / 2 + .036), .25, .06), (s * (W / 2 + .036), H - .22, .06), (s * (W / 2 + .004), H - .22, .06)], .011, S, 10, fillet=.03)]
    o += [hp.tube([(-.24, H - .02, .10), (-.24, H + .05, .10), (-.24, H + .05, .02), (-.24, .30, -.03), (-.24, .02, -.03)], .016, RB, 10, fillet=.05), cyl(.026, .030, at=(-.24, H, .10), mat=SD, verts=18, bevel=.004)]
    # sign box with the lamp
    o += [box((W * .86, .060, .030), at=(0, H - .098, D_ + .004), mat=SD, bevel=.006), box((W * .78, .030, .012), at=(0, H - .098, D_ + .020), mat=lamp, bevel=.003)]
    # shelves and stock
    for y in (.430, .740): o.append(box((W - .06, .012, D_ - .07), at=(0, y, D_ / 2 - .005), mat=SD, bevel=.002))
    if ammo:
        for i in range(6): o += [box((.030, .150, .085), at=(-.25 + i * .062, .825, .200), rot=(4, 0, 0), mat=SD, bevel=.004, seg=1), box((.034, .016, .090), at=(-.25 + i * .062, .752, .200), mat='M_paint_orange', bevel=.003, seg=1)]
        for x, y in ((-.20, .436), (.02, .436), (-.20, .532), (.22, .436)): o += [box((.180, .090, .160), at=(x, y + .045, .190), mat='M_paint_orange', bevel=.006, seg=1)]
        for i in range(3): o += [box((.200, .110, .200), at=(-.21 + i * .212, .190, .190), mat=SD, bevel=.008, seg=1), box((.060, .020, .010), at=(-.21 + i * .212, .200, .294), mat=S, bevel=.002, seg=1)]
        for x in (.20, .27): o += [cyl(.030, .100, at=(x, .796, .20), mat='M_paint_green', verts=16, bevel=.006, seg=1)]
    else:
        for i in range(4): o += [cyl(.042, .170, at=(-.23 + i * .100, .831, .190), mat='M_paint_white', verts=18, bevel=.012), cyl(.020, .030, at=(-.23 + i * .100, .930, .190), mat=SD, verts=12, bevel=.003, seg=1), cyl(.0428, .020, at=(-.23 + i * .100, .860, .190), mat=lamp, verts=18, bevel=0)]
        for x, y in ((-.19, .436), (.05, .436), (-.07, .536)): o += [box((.210, .090, .170), at=(x, y + .046, .185), mat='M_paint_red', bevel=.008, seg=1)]
        o += [box((.520, .150, .200), at=(0, .210, .185), mat='M_paint_white', bevel=.012), box((.060, .020, .010), at=(0, .220, .288), mat=S, bevel=.002, seg=1)]
    dz = D_ + .001; o += [hp.decal('hazard_short', (0, .117, dz), (0, 0, 1), height=.034, width=.60, offset=.002, uspan=(0, 1)), hp.decal('leak_rust_1', (W / 2 + .0006, .72, .22), (1, 0, 0), height=.42, offset=.001), hp.decal('leak_salt_1', (-W / 2 - .0006, .70, .2), (-1, 0, 0), height=.5, offset=.001)]
    root = hp.group('locker', o)
    # door: hinged on the left, louvred, with a lever handle
    dw, dh, y0 = W - .066, H - .310, .550; d = [box((dw, dh, .026), at=(0, y0, D_ - .014), mat=paint, bevel=.006, grid=.12)]; hp.cut(d[0], [box((dw * .60, .200, .1), at=(-.03, y0 + .190, D_), bevel=.012)], bevel=.004)
    d += hp.move(hp.grille((dw * .60, .200), n=7, mat=SD, frame=SD, t=.012), at=(-.03, y0 + .190, D_ - .006)); d += [box((dw * .92, .012, .010), at=(0, y0 + y, D_ + .001), mat=paint, bevel=.003) for y in (-.050, -.330)] + [box((.050, .150, .016), at=(dw / 2 - .062, y0 - .020, D_ + .006), mat=SD, bevel=.004), *hp.rod((dw / 2 - .062, y0 - .070, D_ + .040), (dw / 2 - .062, y0 + .040, D_ + .040), .010, S), *[hp.rod((dw / 2 - .062, y0 + y, D_ + .010), (dw / 2 - .062, y0 + y, D_ + .042), .007, S)[0] for y in (-.055, .025)]]
    for y in (y0 - dh * .36, y0 + dh * .36): d.append(cyl(.012, .080, at=(-dw / 2 - .004, y, D_ + .002), mat=S, verts=14, bevel=.003))
    if ammo: d += [hp.decal('explosive', (-.03, y0 - .130, D_ - .001), (0, 0, 1), height=.075, offset=.003), hp.decal('serial_2', (-.03, y0 - .205, D_ - .001), (0, 0, 1), height=.022, offset=.003), hp.decal('num_12' if 'num_12' in hp.DECALS['rects'] else 'num_05', (-.10, y0 - .275, D_ - .001), (0, 0, 1), height=.070, offset=.003)]
    else: d += [*cross((-.03, y0 - .165, D_ - .001), (0, 0, 1), (0, 1, 0), .150, 'M_paint_green', t=.006), hp.decal('service', (-.03, y0 - .285, D_ - .001), (0, 0, 1), height=.034, offset=.003)]
    hp.group('door', d, pivot=(-dw / 2 - .004, y0, D_), parent=root); hp.empty('use', (0, .75, D_), parent=root); hp.empty('LIGHT_1', (0, H - .098, D_ + .08), parent=root, extras=dict(color='amber' if ammo else 'green', intensity=1.0))

only = [a for a in sys.argv[1:] if not a.startswith('-')]
for n, f, k in (('grenade', grenade, dict(distance=.05)), ('pickup_ammo', pickup_ammo, dict(distance=.12, ground=0)), ('pickup_health', pickup_health, dict(distance=.12, ground=0)), ('pickup_grenade', pickup_grenade, dict(distance=.12, ground=0)), ('locker_ammo', lambda: locker('ammo'), dict(distance=.5, ground=0)), ('locker_health', lambda: locker('health'), dict(distance=.5, ground=0))):
    if not only or n in only: build(n, f, **k)
