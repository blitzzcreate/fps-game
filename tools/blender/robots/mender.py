"""Mender: a repair drone. One ducted rotor like an umbrella, a white pod under it, three thin arms that dangle, and a green lamp on a stalk."""
from robo import *
b = Bot('mender', 19); B = hp.box

# ── pod
b.add('body', hp.lathe([(.0, -.175), (.055, -.170), (.105, -.135), (.140, -.075), (.146, -.02), (.130, .045), (.085, .080), (.0, .085)], mat=OR, verts=16, edge_angle=30), hp.cyl(.1495, .022, at=(0, -.035, 0), mat=DK, verts=16, bevel=.003, seg=1), hp.cyl(.060, .07, at=(0, .105, 0), mat=CA, verts=10, bevel=.006, seg=1), B((.11, .085, .06), at=(0, -.005, .140), mat=DK, bevel=.012, seg=1), *[B((.08, .006, .012), at=(0, -.025 + i * .018, .172), mat=ST, bevel=0) for i in range(3)], hp.decal('num_02', (.136, .010, .0), (.98, .18, 0), height=.050), hp.decal('num_02', (-.136, .010, .0), (-.98, .18, 0), height=.050), hp.decal('service', (.0, -.098, .1265), (0, -.5, .86), height=.03),
      *[B((.030, .055, .030), at=(.128 * math.sin(a), -.112, .128 * math.cos(a)), rot=(0, math.degrees(a), 0), mat=CA, bevel=.006, seg=1) for a in (1.7, -1.7, 0)])
# ── duct: a wide ring on three struts, painted like a lifebuoy
R, h, y = .285, .095, .165; prof = [(R, -h / 2), (R * 1.05, -h * .36), (R * 1.085, h * .10), (R * 1.06, h * .42), (R, h / 2), (R * .965, h * .38), (R * .958, -h * .30)]
b.add('body', hp.lathe(prof + [prof[0]], at=(0, y, 0), mat=OR, verts=24), hp.torus(R * 1.083, .0075, at=(0, y - .004, 0), mat=YE, seg=24, sides=4), *[hp.rod((.05 * math.sin(a), .10, .05 * math.cos(a)), (R * .97 * math.sin(a), y - h * .25, R * .97 * math.cos(a)), .010, CA, 5, 0) for a in (.0, 2.094, 4.189)], *[B((.055, .030, .028), at=((R * 1.075) * math.sin(a), y, (R * 1.075) * math.cos(a)), rot=(0, math.degrees(a), 0), mat=DK, bevel=.005, seg=1) for a in (1.047, 3.1416, 5.236)])
# rotor
b.add('fan', hp.lathe([(.040, -.02), (.044, .012), (.028, .035), (.0, .040)], at=(0, .17, 0), mat=ST, verts=10), *[hp.move(hp.box((.215, .004, .050), at=(.150, 0, 0), rot=(20, 0, 0), mat=DK, bevel=0), (0, .172, 0), (0, 72 * k, 0)) for k in range(5)])
# ── the lamp: green, above everything, in a wire cage
K = 1.45; b.add('core', hp.cyl(.012, .10, at=(0, .235, 0), mat=CA, verts=6, bevel=0), hp.cyl(.044 * K, .018, at=(0, .283, 0), mat=DK, verts=12, bevel=.003, seg=1), hp.lathe([(.034 * K, 0), (.038 * K, .034), (.034 * K, .070), (.020 * K, .096), (.0, .104)], at=(0, .291, 0), mat=CORE, verts=12), *[hp.tube([(.045 * K * math.cos(a), .288, .045 * K * math.sin(a)), (.050 * K * math.cos(a), .345, .050 * K * math.sin(a)), (.030 * K * math.cos(a), .402, .030 * K * math.sin(a)), (0, .416, 0)], .0036, CA, 4) for a in (0, 1.571, 3.1416, 4.712)])
b.add('body', *[hp.rod((.27 * math.sin(a), .20, .27 * math.cos(a)), (.02 * math.sin(a), .228, .02 * math.cos(a)), .0065, CA, 4, 0) for a in (1.047, 3.1416, 5.236)], hp.cyl(.026, .014, at=(0, .226, 0), mat=CA, verts=8, bevel=0))
# ── emitter: a small red eye above a big green projector
b.add('head', hp.sphere(.066, at=(0, -.10, -.165), mat=DK, seg=12, rings=8), hp.cyl(.055, .075, at=(0, -.11, -.235), axis='z', mat=OR, verts=14, bevel=.008, seg=1), hp.cyl(.060, .022, at=(0, -.11, -.280), axis='z', mat=CA, verts=14, bevel=.004, seg=1), lens((0, -.11, -.300), .038, glow=CORE, depth=.016, ring=BR, seg=14), B((.070, .040, .055), at=(0, -.035, -.235), mat=DK, bevel=.010, seg=1), lens((0, -.032, -.268), .0165, depth=.010, seg=10), *[B((.010, .012, .060), at=(.052 * math.cos(a), -.11 + .052 * math.sin(a), -.312), mat=ST, bevel=0) for a in (.785, 2.356, 3.927, 5.498)], hose([(.035, -.06, -.14), (.06, -.02, -.20), (.045, -.07, -.235)], .006, clamps=False))
# ── arms: a gripper, a welding torch, a cable hook
for i in 'lrc':
    S, E, W = (V(b.j[f'{n}_{i}'][:3]) for n in ('upperarm', 'forearm', 'claw')); ax = V(0, 0, 1) if i != 'c' else V(1, 0, 0)
    b.add(f'upperarm_{i}', pin(S, ax, .020, .050, verts=8), hp.strut(S, E, .024, .030, CA, .005), hp.between(S.lerp(E, .2), S.lerp(E, .8), lambda L: B((.036, L, .012), at=(0, 0, -.016), mat=OR, bevel=.003, seg=1)))
    b.add(f'forearm_{i}', pin(E, ax, .018, .044, verts=8), hp.strut(E, W, .020, .024, DK, .004), ram(tuple(E + V(0, -.02, -.022)), tuple(E.lerp(W, .75) + V(0, 0, -.020)), .008, .5), hp.tube([tuple(E + V(0, .01, .02)), tuple(E.lerp(W, .4) + V(0, 0, .045)), tuple(E.lerp(W, .9) + V(0, 0, .014))], .005, RU, 4))
    w = [hp.cyl(.018, .028, at=tuple(W), mat=CA, verts=8, bevel=.003, seg=1)]
    if i == 'l': w += [plate([(W.x + k * .006, W.y - .008), (W.x + k * .032, W.y - .028), (W.x + k * .028, W.y - .075), (W.x + k * .006, W.y - .098), (W.x + k * .016, W.y - .066), (W.x + k * .016, W.y - .034)], .018, at=(0, 0, W.z), plane='xy', mat=BLADE, bevel=.002) for k in (-1, 1)]
    elif i == 'r': w += [*hp.rod(W, W + V(0, -.065, -.012), .011, BR, 7, 0), *hp.rod(W + V(0, -.062, -.012), W + V(0, -.095, -.020), .006, HEAT, 6, 0), hp.sphere(.009, at=tuple(W + V(0, -.100, -.021)), mat=CORE, seg=6, rings=4)]
    else: w += [hp.tube([tuple(W), tuple(W + V(0, -.05, 0)), tuple(W + V(0, -.085, -.022)), tuple(W + V(0, -.075, -.050)), tuple(W + V(0, -.050, -.048))], .008, ST, 5)]
    b.add(f'claw_{i}', w)
b.finish()
