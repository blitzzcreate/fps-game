"""Sleeves. A free cloth tube is pushed together and twisted until it buckles; the folds it makes are then laid back over the arm's own shape."""
from common import *
from mathutils import noise
SL = 'M_vm_sleeve'

def cloth_tube(z0, z1, rad, squash=.2, twist=18, seed=1, n=64, m=72, frames=44, tris=4200, bend=.5, tens=22, comp=20, shear=7, gain=1.0, clampr=(-.010, .011), wave=None, cap=None):
    """rad(t) -> (rx, ry), t from 0 at z0 to 1 at z1. Simulated at ten times the size, where Blender's solver is happy. wave(theta, t) adds extra radius, cap(theta, t) limits how far folds stand out; theta is 90 degrees on the outer (+Y) face."""
    K = 10; L = (z1 - z0) * K; L0 = L * (1 + squash); vs = []; fs = []; zc = (z0 + z1) / 2 * K
    for i in range(m + 1):
        t = i / m; rx, ry = rad(t)
        for k in range(n): a = 2 * math.pi * k / n; w = 1 + .05 * noise.noise(Vector((math.cos(a) * 1.3 + seed * 3.1, math.sin(a) * 1.3, t * 5))); vs.append((rx * K * w * math.cos(a), -(zc + (t - .5) * L0), ry * K * w * math.sin(a)))
    for i in range(m):
        for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; fs.append((a, a + n, b + n, b))
    me = bpy.data.meshes.new('cloth'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('cloth', me); sc = bpy.context.scene; sc.collection.objects.link(o); me.materials.append(hp.mat(SL)); vg = o.vertex_groups.new(name='pin'); vg.add([*range(0, n), *range(m * n, (m + 1) * n)], 1, 'REPLACE')
    o.shape_key_add(name='Basis'); sk = o.shape_key_add(name='push')
    for i, v in enumerate(vs):
        t = (i // n) / m; a = math.radians(twist) * (t - .5); y = -(zc + (t - .5) * L); x, z = v[0], v[2]; sk.data[i].co = (x * math.cos(a) - z * math.sin(a), y, x * math.sin(a) + z * math.cos(a))
    sk.value = 0; sk.keyframe_insert('value', frame=1); sk.value = 1; sk.keyframe_insert('value', frame=int(frames * .7))
    md = o.modifiers.new('cloth', 'CLOTH'); s = md.settings; s.quality = 8; s.mass = .25; s.tension_stiffness = tens; s.compression_stiffness = comp; s.shear_stiffness = shear; s.bending_stiffness = bend; s.air_damping = 1.5; s.vertex_group_mass = 'pin'; s.effector_weights.gravity = 0; md.collision_settings.use_collision = False; md.collision_settings.use_self_collision = True; md.collision_settings.self_distance_min = .012; md.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    r = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); r.transform(Matrix.Scale(1 / K, 4)); bpy.data.objects.remove(o); sc.frame_set(1)
    # keep the folds, restore the volume
    c = np.empty(len(r.vertices) * 3, np.float32); r.vertices.foreach_get('co', c); c = c.reshape(-1, 3); z = -c[:, 1]; th = np.arctan2(c[:, 2], c[:, 0]); rr = np.hypot(c[:, 0], c[:, 2]); T = np.clip((z - z0) / (z1 - z0), 0, 1); mean = np.zeros(len(z)); sig = .016
    for a in range(0, len(z), 512): b = slice(a, a + 512); dth = np.angle(np.exp(1j * (th[b, None] - th[None, :]))); w = np.exp(-((z[b, None] - z[None, :]) / sig) ** 2 - (dth / .9) ** 2); mean[b] = (w * rr[None, :]).sum(1) / w.sum(1)
    fold = np.clip((rr - mean) * gain, *clampr); fold = np.minimum(fold, np.array([cap(a, t) for a, t in zip(th, T)])) if cap else fold; rxy = np.array([rad(t) for t in T]); base = 1 / np.sqrt((np.cos(th) / rxy[:, 0]) ** 2 + (np.sin(th) / rxy[:, 1]) ** 2); ends = np.clip(np.minimum(T, 1 - T) / .05, .25, 1); nr = base + fold * ends + (np.array([wave(a, t) for a, t in zip(th, T)]) if wave else 0)
    c[:, 0] = nr * np.cos(th); c[:, 2] = nr * np.sin(th); r.vertices.foreach_set('co', c.ravel()); r.update(); q = bpy.data.objects.new('sleeve', r); sc.collection.objects.link(q)
    if tris and len(r.polygons) * 2 > tris: d = q.modifiers.new('d', 'DECIMATE'); d.ratio = tris / (len(r.polygons) * 2); bpy.context.view_layer.update(); r2 = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); q.modifiers.clear(); q.data = r2; r = r2
    bm = bmesh.new(); bm.from_mesh(r); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum(f.normal.x * f.calc_center_median().x + f.normal.z * f.calc_center_median().z for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(r); bm.free(); r.shade_smooth(); print('[cloth]', sum(len(p.vertices) - 2 for p in r.polygons), 'tris, folds', round(float(fold.min()) * 1000, 1), round(float(fold.max()) * 1000, 1), 'mm'); return q
