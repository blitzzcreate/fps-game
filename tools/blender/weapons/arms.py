"""First-person arms: work jacket sleeves with armoured forearm guards, gloves with a soft skin that the game bends at the finger joints.
Built for the right arm; the game mirrors it. Hand space: wrist at the origin, fingers -Z, palm -Y, thumb -X. Forearm: +Z to the elbow, +Y outer face."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import noise
start(5)
cyl = hp.cyl
GL, ST, GU, SL, MET, POLY = 'M_vm_glove', 'M_vm_strap', 'M_vm_guard', 'M_vm_sleeve', 'M_vm_metal', 'M_vm_poly'

# ── skeleton: knuckle position, spread (deg, + towards the thumb), bone lengths, radii along the finger
F = {'index': ((-.0290, .0015, -.0925), 7, (.0440, .0265, .0235), (.0118, .0108, .0100, .0088)), 'middle': ((-.0088, .0040, -.0965), 1.5, (.0490, .0295, .0245), (.0121, .0110, .0102, .0090)),
     'ring': ((.0118, .0025, -.0905), -4, (.0450, .0275, .0240), (.0116, .0106, .0098, .0086)), 'pinky': ((.0300, -.0020, -.0805), -11, (.0355, .0215, .0215), (.0104, .0095, .0088, .0078))}
def fdir(a): a = math.radians(a); return Vector((-math.sin(a), 0, -math.cos(a)))
J = {}
for n, (k, a, L, r) in F.items():
    p = [Vector(k)]
    for l in L: p.append(p[-1] + fdir(a) * l)
    J[n] = p
J['thumb'] = [Vector((-.0215, -.0075, -.0190)), Vector((-.0440, -.0135, -.0560)), Vector((-.0610, -.0165, -.0850)), Vector((-.0715, -.0180, -.1100))]
TR = (.0165, .0140, .0126, .0105)

def finger(p, n):
    j = J[n]; r = TR if n == 'thumb' else F[n][3]; d = None
    for i in range(3):
        e = sd_cone(p, tuple(j[i]), tuple(j[i + 1]) if i < 2 else tuple(j[i + 1] - (j[i + 1] - j[i]).normalized() * r[3] * .75), r[i], r[i + 1]); d = e if d is None else smin(d, e, .0025)
    # glove details: creases at the joints, a sewn fingertip
    ax = (j[3] - j[1 if n == 'thumb' else 0]).normalized(); q = p - np.array(j[0]); s = q @ np.array(ax); up = q[:, 1] - s * ax.y; s0 = 0
    for i in (1, 2):
        s0 += (j[i] - j[i - 1]).length
        for o, a in ((0, .0011), (.0036, .0006), (-.0036, .0006)): d = d + a * np.exp(-((s - s0 - o) / .0011) ** 2) * (.35 + .65 * (up < 0))
        d = d - .0008 * np.exp(-((s - s0) / .006) ** 2) * (up > 0)
    st = (j[3] - j[0]).length - .0165; return d + .0007 * np.exp(-((s - st) / .0009) ** 2) * (up > -.004)
def palm(p):
    z = p[:, 2]; t = np.clip(-z / .092, 0, 1); q = p.copy(); q[:, 0] = (p[:, 0] - .0008 * t) / (.74 + .26 * np.minimum(1, t * 1.5)); q[:, 1] = p[:, 1] - .0030 * np.cos(np.clip(p[:, 0] / .042, -1, 1) * 1.4) * t
    d = sd_rbox(q, (.0005, -.0010, -.0520), (.0405, .0140, .0420), .0130) * .85
    for n in F: d = smin(d, sd_ell(p, tuple(J[n][0] + Vector((0, .0005, .004))), (.0122, .0128, .0165)), .006)
    d = smin(d, sd_cone(p, (-.0165, -.0095, -.0150), (-.0360, -.0125, -.0580), .0165, .0140), .010); d = smin(d, sd_cone(p, (.0190, -.0085, -.0140), (.0262, -.0070, -.0680), .0142, .0112), .009)
    w = p.copy(); w[:, 1] *= 1.32; d = smin(d, sd_cone(w, (0, .001, .004), (0, .0, .085), .0288, .0300) * .85, .014)
    # palm creases
    for x0, z0, a, l in ((-.012, -.070, 62, .030), (.004, -.056, 76, .032)): u = np.array([math.sin(math.radians(a)), 0, -math.cos(math.radians(a))]); q = p - np.array([x0, 0, z0]); s = q @ u; t = q[:, 0] * u[2] - q[:, 2] * u[0]; d = d + .0013 * np.exp(-(t / .0014) ** 2) * np.clip(1 - np.abs(s) / l, 0, 1) * (p[:, 1] < -.006)
    return d
def hand(p):
    d = palm(p)
    for n in ('index', 'middle', 'ring', 'pinky'): d = smin(d, finger(p, n), .0048)
    d = smin(d, finger(p, 'thumb'), .0085); return smax(d, p[:, 2] - .070, .002)
def bone_noise(p, s, a): return np.array([noise.noise(Vector((x * s, y * s, z * s))) for x, y, z in p]) * a

g = mesh_sdf(lambda p: smax(hand(p), p[:, 2] - .010, .001), (-.098, -.040, -.212), (.058, .040, .016), .0016, GL, tris=8200, name='glove')
def gauntlet(z0=.0035, z1=.0690, rings=17, n=30):
    """The wrist of the glove as clean rings, so that it can twist and bend without collapsing."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); d = np.column_stack([np.cos(a), np.sin(a), 0 * a]); bm = bmesh.new(); R = []
    for i in range(rings):
        z = z0 + (z1 - z0) * i / (rings - 1); lo = np.zeros(n); hi = np.full(n, .05); c = np.array([0, 0, z])
        for _ in range(22): m = (lo + hi) / 2; f = hand(c + d * m[:, None]) if z < .066 else hand(np.array([0, 0, .066]) + d * m[:, None]); lo = np.where(f < 0, m, lo); hi = np.where(f < 0, hi, m)
        R.append([bm.verts.new(hp.P(tuple(c + d[k] * lo[k]))) for k in range(n)])
    for A_, B_ in zip(R, R[1:]):
        for k in range(n): bm.faces.new((A_[k], A_[(k + 1) % n], B_[(k + 1) % n], B_[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.x * f.calc_center_median().x + f.normal.z * f.calc_center_median().z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return hp._obj(bm, 'gauntlet', GL)
# split the skin into back (dark) and palm side (tan) along a smooth line, and sew a seam over it
def normal(p, e=.0012): p = np.atleast_2d(np.asarray(p, float)); g = np.column_stack([hand(p + np.eye(3)[k] * e) - hand(p - np.eye(3)[k] * e) for k in range(3)]); return g / np.linalg.norm(g, axis=1)[:, None]
def side_of(p):
    """Positive on the palm side."""
    n = normal(p, .0022); st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)); w = st(-.026, -.044, p[:, 0]) * st(-.128, -.112, p[:, 2]); D = np.column_stack([.55 * w, -1 + .2 * w, .05 * w]); D /= np.linalg.norm(D, axis=1)[:, None]; return np.minimum((n * D).sum(1) - (.26 - .10 * w), (.004 - p[:, 2]) * 60)
def split(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); co = np.array([tuple(hp.CI @ v.co) for v in bm.verts]); val = {v: float(x) for v, x in zip(bm.verts, side_of(co))}; new = {}
    for e in [e for e in bm.edges if val[e.verts[0]] * val[e.verts[1]] < 0]:
        a, b = e.verts; t = val[a] / (val[a] - val[b]); t = min(.94, max(.06, t)); _, v = bmesh.utils.edge_split(e, a, t); val[v] = 0.0; new[v] = 1
    for f in list(bm.faces):
        z = [v for v in f.verts if v in new]
        if len(z) == 2 and len(f.verts) > 3: bmesh.utils.face_split(f, z[0], z[1])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); pal = [f for f in bm.faces if sum(val[v] for v in f.verts) > 0]; ids = {f.index: 0 for f in bm.faces}; bm.faces.index_update(); line = [(hp.CI @ e.verts[0].co, hp.CI @ e.verts[1].co) for e in bm.edges if e.verts[0] in new and e.verts[1] in new and len(e.link_faces) == 2 and (sum(val[v] for v in e.link_faces[0].verts) > 0) != (sum(val[v] for v in e.link_faces[1].verts) > 0)]
    keep = {f.index for f in pal}; b2 = bm.copy(); b2.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index in keep], context='FACES'); bmesh.ops.delete(b2, geom=[f for f in b2.faces if f.index not in keep], context='FACES'); me = o.data; m2 = me.copy(); bm.to_mesh(me); bm.free(); b2.to_mesh(m2); b2.free()
    for m in (me, m2): m.shade_smooth()
    o2 = bpy.data.objects.new('palmskin', m2); bpy.context.scene.collection.objects.link(o2); return o2, line
ps, line = split(g); hp.secondary(ps)
def chain(segs, tol=1e-6):
    """Order loose segments into polylines."""
    key = lambda v: tuple(round(c / 1e-5) for c in v); adj = {}
    for a, b in segs: adj.setdefault(key(a), []).append((key(b), b)); adj.setdefault(key(b), []).append((key(a), a))
    pos = {key(p): p for s_ in segs for p in s_}; used = set(); out = []
    for k0 in sorted(adj, key=lambda k: len(adj[k])):
        if k0 in used: continue
        path = [pos[k0]]; used.add(k0); k = k0
        while True:
            nx = [q for q, _ in adj[k] if q not in used]
            if not nx: break
            k = nx[0]; used.add(k); path.append(pos[k])
        if len(path) > 5: out.append(path)
    return out
# raised seams: along both sides of every finger, projected on to the skin
def project(p, lift=.0003):
    p = np.array([p], float)
    for _ in range(8):
        d = hand(p); e = .0006; gr = np.column_stack([(hand(p + np.eye(3)[k] * e) - hand(p - np.eye(3)[k] * e)) / (2 * e) for k in range(3)]); p = p - ((d - lift) / np.maximum((gr * gr).sum(1), .3))[:, None] * gr
    return tuple(p[0])
seams = []
for path in chain(line):   # welt over the join
    L = [path[0]]; 
    for q in path[1:]:
        if (q - L[-1]).length > .0034: L.append(q)
    if len(L) > 4: n_ = normal(np.array([tuple(q) for q in L])); seams.append(hp.tube([q + Vector(m) * .0002 for q, m in zip(L, n_)], .00062, ST, 5, caps=False))
for n in F if False else []:
    j = J[n]; ax = (j[3] - j[0]).normalized(); sx = Vector((0, 1, 0)).cross(ax)
    for s in (-1, 1):
        path = [project(tuple(j[0] + ax * t + sx * s * .012 + Vector((0, .0015, 0)))) for t in np.linspace(.012, (j[3] - j[0]).length - .006, 15)]; seams.append(hp.tube(path, .00075, ST, 5, caps=False))
glove_parts = [g, ps, gauntlet(), *seams]

# ── armour on the back of the hand
def shell(p, lo, hi): d = hand(p); return np.maximum(lo - d, d - hi)
def knuckles(p):
    d = None
    for i, n in enumerate(F):
        k = J[n][0]; e = sd_ell(p, tuple(k + Vector((0, .0068 - (.0015 if n == 'pinky' else 0), .0010))), (.0098 if n != 'pinky' else .0088, .0100, .0175)); d = e if d is None else smin(d, e, .0042)
    bar = sd_rbox(p, (.0005, .0125, -.0775), (.0335, .0065, .0085), .004); d = smin(d, bar, .005); d = d + .0012 * np.exp(-((p[:, 2] + .0790) / .0011) ** 2) * (p[:, 1] > .010); return smax(smax(d, .0012 - hand(p), .0012), .0035 - p[:, 1], .002)
def back(p):
    m = np.maximum(np.abs(p[:, 0] - .001) - (.0265 + .06 * (-p[:, 2] - .045)), np.abs(p[:, 2] + .0440) - .0205); m = smax(m, (np.abs(p[:, 0] - .001) + np.abs(p[:, 2] + .0440)) * .7 - .0275, .002); d = smax(smax(m, shell(p, .0004, .0034), .0012), -p[:, 1], .001)
    for z in (-.0330, -.0390): d = d + .0010 * np.exp(-((p[:, 2] - z) / .0009) ** 2) * (np.abs(p[:, 0]) < .019)
    return d
H = [mesh_sdf(knuckles, (-.046, -.002, -.114), (.046, .028, -.056), .0012, GU, tris=2600, name='knuckles'), mesh_sdf(back, (-.036, .004, -.070), (.036, .026, -.018), .0011, POLY, tris=1500, name='back')]
tab = lambda p: smax(sd_rbox(p, (.001, .020, -.0525), (.0110, .012, .0046), .0012), shell(p, .0030, .0044), .0006)
H.append(hp.secondary(mesh_sdf(tab, (-.014, .010, -.060), (.016, .028, -.045), .0009, GU, tris=420, name='tab')))
band = lambda p: smax(smax(shell(p, .0002, .0026), np.abs(p[:, 2] - .0165) - .0115, .0010), -(sd_rbox(p, (.0290, .010, .0165), (.002, .002, .002), .001)), .0005)
H.append(mesh_sdf(band, (-.040, -.032, .001), (.040, .032, .032), .0014, ST, tris=1500, name='band'))
H += [box_on((.0060, .0252, .0165), (0, 1, 0), (0, 0, -1), (.0225, .0180, .0030), ST, bevel=.0010), box_on((-.0085, .0250, .0165), (-.12, 1, 0), (0, 0, -1), (.0045, .0240, .0042), MET, bevel=.0010)]; hp.secondary(H[-2]); hp.secondary(H[-1])
root = hp.group('hand', H, pivot=(0, 0, 0)); gn = hp.group('glove', glove_parts, pivot=(0, 0, 0), parent=root)

# finger bones with small plates over the first two joints
def frame(z, curl):
    z = Vector(z).normalized(); y = Vector(curl); y = -(y - z * y.dot(z)).normalized(); x = y.cross(z); return Matrix((x, y, z)).transposed()
def euler(m): e = m.to_euler('ZXY'); return tuple(math.degrees(a) for a in e)
for n in [*F, 'thumb']:
    j = J[n]; par = root
    for i in range(3):
        d = (j[i + 1] - j[i]).normalized(); fr = frame(-d, (.78, -.62, 0) if n == 'thumb' else (0, -1, 0)); e = hp.empty(f'{n}{i + 1}', tuple(j[i]), euler(fr), parent=par); par = e
        if n != 'thumb' and i < 2 or n == 'thumb' and i == 1:
            L = (j[i + 1] - j[i]).length; c = j[i].lerp(j[i + 1], .60 if i == 0 else .5); fr3 = np.array(fr); w = F[n][3][i] * .74 if n != 'thumb' else .0085; hl = L * (.27 if i == 0 else .33)
            def plate(p, c=np.array(c), fr3=fr3, w=w, hl=hl, n=n):
                q = (p - c) @ fr3; f = finger(p, n); m = np.maximum(np.abs(q[:, 0]) - w, np.abs(q[:, 2]) - hl); m = smax(m, (np.abs(q[:, 0]) / w + np.abs(q[:, 2]) / hl - 1.62) * w * .6, .0008); d = smax(smax(m, np.maximum(.0002 - f, f - .0029), .0008), -q[:, 1], .0008); return d + .0007 * np.exp(-(q[:, 2] / .0008) ** 2) * (np.abs(q[:, 0]) < w * .7)
            lo = np.array(c) - .019; hi = np.array(c) + .019; o = mesh_sdf(plate, lo, hi, .00095, GU, tris=300, name='plate'); hp.group(f'P_{n}{i + 1}', [o], pivot=tuple(j[i]), parent=root); bpy.context.view_layer.update(); po = bpy.data.objects[f'P_{n}{i + 1}']; mw = po.matrix_world.copy(); po.parent = e; po.matrix_parent_inverse = Matrix(); po.matrix_local = e.matrix_world.inverted() @ mw
    hp.empty(f'{n}_tip', tuple(j[3]), euler(frame(-(j[3] - j[2]).normalized(), (.78, -.62, 0) if n == 'thumb' else (0, -1, 0))), parent=par)

# ── sleeves
from cloth import cloth_tube
lerp = lambda a, b, t: a + (b - a) * t
rf = lambda t: (lerp(.0390, .0570, t ** .8), lerp(.0350, .0560, t ** .8)); Z0, Z1 = .046, .282
fz = lambda z: rf(min(1, max(0, (z - Z0) / (Z1 - Z0))))
def smooth(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def cap(th, t):   # pressed flat under the guard, free everywhere else
    z = Z0 + (Z1 - Z0) * t; off = abs(math.degrees(math.atan2(math.sin(th - math.pi / 2), math.cos(th - math.pi / 2)))); k = (1 - smooth(58, 82, off)) * smooth(.062, .080, z) * (1 - smooth(.230, .246, z)); s_ = max(math.exp(-((z - c) / .0105) ** 2) for c in (.112, .200)); return lerp(.011, .0022, max(k, s_))
def pinch(th, t): z = Z0 + (Z1 - Z0) * t; return -.0022 * max(math.exp(-((z - c) / .0095) ** 2) for c in (.112, .200)) - .002 * (1 - smooth(0, .10, t))
A = [cloth_tube(Z0, Z1, rf, squash=.19, twist=18, seed=2, cap=cap, wave=pinch, tris=4600)]
# cuff: a doubled hem with two rows of stitching, and a tab
def ring(z0, z1, off, th, mat, n=44, k=(1, 1), bulge=0.0):
    """Band around the sleeve."""
    pr = [(z0, off), (z0, off + th), ((z0 + z1) / 2, off + th + bulge), (z1, off + th), (z1, off)]; bm = bmesh.new(); R = []
    for z, o in pr: rx, ry = fz(z); R.append([bm.verts.new(hp.P(((rx + o) * k[0] * math.cos(a), (ry + o) * k[1] * math.sin(a), z))) for a in (2 * math.pi * i / n for i in range(n))])
    R.append(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); hp._bevel(bm, min(.0008, th * .3), 1, angle=50, wear=0); return hp._obj(bm, 'band', mat)
A += [ring(.0405, .0605, .0008, .0030, SL, bulge=.0008), ring(.0375, .0420, -.004, .0062, SL)]; hp.secondary(A[-1])
def stitches(z, off, n=74):
    o = []
    for i in range(n): a = 2 * math.pi * i / n; rx, ry = fz(z); o.append(hp.box((.0024, .0007, .0007), at=((rx + off) * math.cos(a), (ry + off) * math.sin(a), z), rot=(0, 0, math.degrees(a) + 90), mat=ST, bevel=0))
    return o
A += stitches(.0440, .0040) + stitches(.0572, .0040)

# forearm guard: a curved, layered plate strapped over the sleeve
def plate(z0, z1, a0, a1, off, th, mat, taper=0.0, nz=8, na=14, bevel=.0014, scallop=0.0):
    """Curved plate covering angles a0..a1 (degrees from the outer face), lifted `off` above the sleeve."""
    bm = bmesh.new(); G = []
    for lay in (off, off + th):
        g_ = []
        for i in range(nz + 1):
            t = i / nz; z = lerp(z0, z1, t); rx, ry = fz(z); row = []
            for k in range(na + 1): u = k / na * 2 - 1; aa = math.radians(lerp(a0, a1, k / na) * (1 - taper * (1 - t))); zz = z + scallop * (u * u) * (1 if i == 0 else 0); row.append(bm.verts.new(hp.P(((rx + lay) * math.sin(aa), (ry + lay) * math.cos(aa), zz))))
            g_.append(row)
        G.append(g_)
    lo, hi = G
    for i in range(nz):
        for k in range(na): bm.faces.new((hi[i][k], hi[i][k + 1], hi[i + 1][k + 1], hi[i + 1][k])); bm.faces.new((lo[i][k], lo[i + 1][k], lo[i + 1][k + 1], lo[i][k + 1]))
    for i in range(nz): bm.faces.new((lo[i][0], hi[i][0], hi[i + 1][0], lo[i + 1][0])); bm.faces.new((lo[i][na], lo[i + 1][na], hi[i + 1][na], hi[i][na]))
    for k in range(na): bm.faces.new((lo[0][k], lo[0][k + 1], hi[0][k + 1], hi[0][k])); bm.faces.new((lo[nz][k], hi[nz][k], hi[nz][k + 1], lo[nz][k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); hp._bevel(bm, bevel, 2, angle=50); return hp._obj(bm, 'plate', mat)
A += [plate(.078, .232, -62, 62, .0045, .0035, GU, taper=.22, scallop=.006), plate(.090, .222, -24, 24, .0082, .0030, GU, taper=.28, na=8), plate(.071, .096, -44, 44, .0072, .0030, GU, taper=.05, nz=3, na=10)]; hp.secondary(A[-2])
A += [plate(.196, .214, -23, 23, .0113, .0014, GU, nz=2, na=8, bevel=.0005)]
for s in (-1, 1): A += [plate(.100, .216, s * 34, s * 50, .0080, .0024, GU, nz=8, na=4, bevel=.0009)]
def on_guard(z, deg, off): rx, ry = fz(z); a = math.radians(deg); sl = (fz(z + .02)[1] - fz(z - .02)[1]) / .04; return ((rx + off) * math.sin(a), (ry + off) * math.cos(a), z), tuple(Vector((math.sin(a), math.cos(a), -sl)).normalized())
for z, d, o in ((.084, 30, .0102), (.084, -30, .0102), (.225, 52, .0080), (.225, -52, .0080), (.225, 30, .0080), (.225, -30, .0080), (.104, 0, .0112), (.216, 0, .0112)):
    p, nrm = on_guard(z, d, o); A += screw(p, nrm, r=.0032, h=.0016)
for z in (.112, .200):   # straps right round, with buckles on the thumb side
    A.append(ring(z - .0085, z + .0085, .0022, .0020, ST)); p, nrm = on_guard(z, -98, .0044); A += [box_on(p, nrm, (0, 0, 1), (.0140, .0220, .0030), MET, bevel=.0010), box_on(p, nrm, (0, 0, 1), (.0075, .0150, .0042), ST, bevel=.0008)]; hp.secondary(A[-1])
# dark lining so that nobody can look into the sleeve
A += [cyl(.0352, .004, at=(0, 0, .0600), axis='z', mat='M_dark', verts=28, bevel=0), cyl(.0500, .004, at=(0, 0, .2650), axis='z', mat='M_dark', verts=28, bevel=0)]
fore = hp.group('forearm', A, pivot=(0, 0, 0))
# not mirrored: stencils, and the health lamps on the left guard
def on_plate(name, z, deg, off, h, up=(0, 0, 1), **k): p, nrm = on_guard(z, deg, off); return hp.decal(name, p, nrm, up=up, height=h, offset=.0003, **k)
hp.group('forearm_r', [on_plate('breaker', .152, 0, .0116, .0135, up=(1, 0, 0)), on_plate('hazard_thin', .205, 0, .0128, .0085, up=(0, 0, -1), width=.034, uspan=(0, .14))], pivot=(0, 0, 0), parent=fore)
lam = [plate(.128, .184, -9, 9, .0112, .0016, POLY, nz=4, na=4, bevel=.0006), on_plate('hazard_thin', .205, 0, .0128, .0085, up=(0, 0, -1), width=.034, uspan=(0, .14))]
fl = hp.group('forearm_l', lam, pivot=(0, 0, 0), parent=fore)
for i in range(4): p, nrm = on_guard(.1365 + i * .0130, 0, .0126); hp.group(f'led_{i + 1}', [box_on(p, nrm, (0, 0, 1), (.0110, .0088, .0012), 'M_vm_lamp_green', bevel=.0003)], pivot=p, parent=fl)

ru = lambda t: (lerp(.0575, .0680, t), lerp(.0565, .0700, t)); up_ = cloth_tube(-.022, .30, ru, squash=.17, twist=-14, seed=7, tris=2400, m=60, n=52)
plug = cyl(.0500, .004, at=(0, 0, .0), axis='z', mat='M_dark', verts=28, bevel=0); hp.move([up_, plug], at=(1, 0, 0)); hp.group('upper', [up_, plug], pivot=(1, 0, 0))   # parked to one side so that it does not darken the forearm in the bake
fore.location = fore.location + Vector((2, 0, 0)); bpy.context.view_layer.update()   # the sleeve must not darken the glove it covers in the rest pose
t = hp.finish(samples=40, distance=.10)
# shade the glove only where it disappears into the sleeve
me = gn.data; ca = me.color_attributes['masks'].data
for l in me.loops:
    z = -me.vertices[l.vertex_index].co.y; k = min(1, max(0, (z - .034) / .018)); c = ca[l.index].color; ca[l.index].color = (c[0] * (1 - .85 * k), c[1], c[2], c[3])
hp.export('weapons/arms.glb')
