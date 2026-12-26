"""Legs for the slide: work trousers, knee and shin guards, steel-toed boots.
Every segment starts at the joint nearer the body and runs along -Z; the front of the leg is +Y, so the toes point to +Y."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from cloth import cloth_tube
start(9)
GL, ST, GU, SL, MET, POLY, ORA = 'M_vm_glove', 'M_vm_strap', 'M_vm_guard', 'M_vm_trouser', 'M_vm_metal', 'M_vm_poly', 'M_vm_orange'
sec = hp.secondary; lerp = lambda a, b, t: a + (b - a) * t
def flip(o): return hp.move(o, rot=(0, 180, 0))   # cloth is made along +Z

# ── boot
def foot(p):
    d = sd_cone(p, (0, -.004, .115), (0, .004, .010), .054, .050); d = smin(d, sd_cone(p, (0, .004, .010), (0, -.040, -.040), .049, .040), .02); q = p.copy(); q[:, 0] *= .92
    d = smin(d, sd_cone(q, (0, .000, -.030), (0, .100, -.052), .047, .040), .022); d = smin(d, sd_cone(q, (.004, .100, -.052), (.006, .172, -.056), .042, .036), .014); d = smax(d, -(p[:, 2] + .086), .004); d = smax(d, p[:, 2] - .118, .002)
    for z, a in ((.030, .0013), (.052, .0011), (.074, .0009)): d = d + a * np.cos(np.clip((p[:, 2] - z) / .008, -math.pi, math.pi)) * .5
    return d
B = [mesh_sdf(foot, (-.070, -.095, -.094), (.070, .220, .124), .0028, GL, tris=3400, name='boot')]
sole = lambda p: sd_rbox(np.column_stack([p[:, 0] * (1 + .16 * np.clip((p[:, 1] + .02) / .1, -1, 0) ** 2 - .04), p[:, 1], p[:, 2]]), (.003, .062, -.0945), (.0480, .1480, .0130), .0110) + .004 * np.clip((p[:, 1] - .15) / .06, 0, 1) ** 2
B.append(mesh_sdf(sole, (-.062, -.100, -.118), (.066, .222, -.074), .0030, POLY, tris=900, name='sole')); B += [box((.092, .013, .009), at=(.003, -.066 + i * .0245, -.1105), mat=POLY, bevel=.002) for i in range(12)]
cap = lambda p: smax(np.maximum(.0004 - foot(p), foot(p) - .0040), -(p[:, 1] - .138 + .1 * np.abs(p[:, 0])), .0012); B.append(mesh_sdf(lambda p: smax(cap(p), -(p[:, 2] + .082), .001), (-.060, .110, -.092), (.066, .226, -.006), .0018, GU, tris=900, name='cap'))
for i in range(6):   # laces up the instep
    y, z = lerp(.092, .040, min(1, i / 3)), lerp(-.008, .092, i / 5); e = 1e-3
    def on(x, y0=y, z0=z):
        q = np.array([[x, y0, z0]]); n = np.array([[0, .72, .70]]) if z0 < .045 else np.array([[0, 1.0, .1]]); q = q + n * .05
        for _ in range(40): q = q - n * max(0, float(foot(q)[0]) - .001) * .6
        return tuple(q[0])
    pts = [on(x) for x in np.linspace(-.024, .024, 7)]; B.append(hp.tube(pts, .0026, ST, 6)); B += [cyl(.0044, .0030, at=pts[0], axis='y', mat=MET), cyl(.0044, .0030, at=pts[-1], axis='y', mat=MET)]
band = lambda z0, z1: (lambda p: smax(np.maximum(.0004 - foot(p), foot(p) - .0042), np.abs(p[:, 2] - (z0 + z1) / 2) - (z1 - z0) / 2, .0010)); B.append(mesh_sdf(band(.092, .112), (-.066, -.066, .086), (.066, .066, .118), .0024, ST, tris=700, name='cuff'))
hp.move(B, at=(0, 0, 0)); hp.group('foot', B, pivot=(0, 0, 0))

# ── shin
rs = lambda t: (lerp(.0680, .0580, t), lerp(.0700, .0590, t)); sh = [flip(cloth_tube(-.020, .345, rs, squash=.18, twist=14, seed=12, tris=2600, m=60, n=52))]; hp.setmat(sh, SL)
def plate(z0, z1, a, off, th, mat, r0=.0640, r1=.0560, nz=8, na=12, taper=.18):
    bm = bmesh.new(); L = []
    for o in (off, off + th): L.append([[bm.verts.new(hp.P(((lerp(r0, r1, i / nz) + o) * math.sin(math.radians(lerp(-a, a, k / na) * (1 - taper * i / nz))), (lerp(r0, r1, i / nz) + o) * math.cos(math.radians(lerp(-a, a, k / na) * (1 - taper * i / nz))), -lerp(z0, z1, i / nz)))) for k in range(na + 1)] for i in range(nz + 1)])
    lo, hi = L
    for i in range(nz):
        for k in range(na): bm.faces.new((hi[i][k], hi[i][k + 1], hi[i + 1][k + 1], hi[i + 1][k])); bm.faces.new((lo[i][k], lo[i + 1][k], lo[i + 1][k + 1], lo[i][k + 1]))
        bm.faces.new((lo[i][0], hi[i][0], hi[i + 1][0], lo[i + 1][0])); bm.faces.new((lo[i][na], lo[i + 1][na], hi[i + 1][na], hi[i][na]))
    for k in range(na): bm.faces.new((lo[0][k], lo[0][k + 1], hi[0][k + 1], hi[0][k])); bm.faces.new((lo[nz][k], hi[nz][k], hi[nz][k + 1], lo[nz][k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); hp._bevel(bm, .0016, 2, angle=50); return hp._obj(bm, 'plate', mat)
sh += [plate(.085, .300, 58, .0100, .0045, GU), plate(.100, .285, 20, .0145, .0035, GU), plate(.262, .278, 20, .0180, .0014, GU, nz=2, na=6)]; sec(sh[-2])
kn = lambda p: smax(smax(sd_ell(p, (0, .046, -.004), (.062, .050, .070)), -sd_ell(p, (0, .034, -.004), (.060, .046, .080)), .003), .030 - p[:, 1], .004) + .0016 * np.exp(-((p[:, 2] + .030) / .0022) ** 2) + .0016 * np.exp(-((p[:, 2] - .022) / .0022) ** 2)
sh.append(mesh_sdf(kn, (-.072, .020, -.084), (.072, .104, .076), .0026, GU, tris=1500, name='knee'))
for z in (.118, .262): sh.append(hp.torus(lerp(.0705, .0615, z / .345), .0050, at=(0, 0, -z), axis='z', mat=ST, seg=36, sides=8))
sh += [box((.020, .012, .030), at=(-.0705, .010, -.118), mat=ORA, bevel=.002), box((.020, .012, .030), at=(.0705, .010, -.118), mat=ORA, bevel=.002)]
hp.move(sh, at=(1, 0, 0)); hp.group('shin', sh, pivot=(1, 0, 0))

# ── thigh with a tool pouch
rt = lambda t: (lerp(.0930, .0710, t), lerp(.0950, .0740, t)); th = [flip(cloth_tube(0, .430, rt, squash=.17, twist=-16, seed=21, tris=2600, m=62, n=54))]; hp.setmat(th, SL)
for z in (.150, .235): th.append(hp.torus(lerp(.0960, .0770, z / .43), .0060, at=(0, 0, -z), axis='z', mat=ST, seg=36, sides=8))
th += [box((.034, .120, .130), at=(-.1080, .010, -.190), mat=POLY, bevel=.008, seg=2), box((.040, .050, .136), at=(-.1090, .056, -.190), mat=POLY, bevel=.008, seg=2), box((.008, .030, .030), at=(-.1300, .040, -.190), mat=ORA, bevel=.002)]
hp.move(th, at=(2, 0, 0)); hp.group('thigh', th, pivot=(2, 0, 0))
t = hp.finish(samples=32, distance=.12); hp.export('weapons/legs.glb')
