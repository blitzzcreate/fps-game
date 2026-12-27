"""Railway ballast for the Terminus: a tileable patch (1.5 m) of crushed stone, piled up and rendered from above.
run.sh tools/blender/convoy/yard_ballast.py  ->  public/assets/models/convoy/yard_ballast_a.webp, yard_ballast_nr.webp (normal xy, roughness, AO)"""
import bpy, math, os, random, sys, tempfile
import numpy as np
from mathutils import Vector, noise
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); OUT = f'{ROOT}/public/assets/models/convoy'; TILE, RES = 1.5, 1024
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(3); sc = bpy.context.scene
kinds = []
for k in range(26):   # broken stone: a sphere cut by random planes, which leaves flat faces and sharp edges
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); o = bpy.context.object; me = o.data; pl = []
    for _ in range(random.randint(9, 14)):
        n = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); pl.append((n, random.uniform(.5, .82)))
    sq = Vector((random.uniform(.8, 1.35), random.uniform(.7, 1.0), random.uniform(.55, .85))); off = Vector((random.uniform(0, 90), 0, 0))
    for v in me.vertices:
        p = v.co.normalized()
        for n, d in pl:
            e = p.dot(n) - d
            if e > 0: p -= n * e
        p += p.normalized() * noise.noise(p * 3.2 + off) * .07; v.co = Vector((p.x * sq.x, p.y * sq.y, p.z * sq.z))
    me.shade_flat() if k % 3 else me.shade_smooth(); kinds.append(me); bpy.data.objects.remove(o)
def lay(n, r0, r1, z0, z1):
    for _ in range(n):
        x, y, r = random.uniform(0, TILE), random.uniform(0, TILE), random.uniform(r0, r1); rot = [random.uniform(0, 6.28) for _ in range(3)]; me = random.choice(kinds); z = random.uniform(z0, z1); c = random.random()
        for dx in (-TILE, 0, TILE):
            for dy in (-TILE, 0, TILE):
                X, Y = x + dx, y + dy
                if -.08 < X < TILE + .08 and -.08 < Y < TILE + .08: o = bpy.data.objects.new('s', me); o.location = (X, Y, z); o.scale = (r,) * 3; o.rotation_euler = rot; o.color = (c, random.random() * 0 + (c * 7.3) % 1, (c * 31.7) % 1, 1); sc.collection.objects.link(o)
lay(2600, .022, .036, -.035, -.01); lay(2300, .02, .036, -.012, .014); lay(500, .012, .02, .0, .016); lay(260, .03, .044, 0, .016)
bpy.ops.mesh.primitive_plane_add(size=4, location=(TILE / 2, TILE / 2, -.05)); bpy.context.object.color = (0, 0, 0, 1)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = TILE; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (TILE / 2, TILE / 2, 2); sc.camera = co
m = bpy.data.materials.new('m'); m.use_nodes = True; T = m.node_tree; T.nodes.clear(); N = lambda t, **k: (lambda q: ([setattr(q, a, b) for a, b in k.items()], q)[1])(T.nodes.new(t)); L = T.links.new
out, em = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0])
geo, ao, info, tc = N('ShaderNodeNewGeometry'), N('ShaderNodeAmbientOcclusion', samples=12), N('ShaderNodeObjectInfo'), N('ShaderNodeTexCoord'); ao.inputs['Distance'].default_value = .05
vm = N('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); L(geo.outputs['Normal'], vm.inputs[0]); vm.inputs[1].default_value = vm.inputs[2].default_value = (.5, .5, .5)
sep = N('ShaderNodeSeparateColor'); L(info.outputs['Color'], sep.inputs[0]); ramp = N('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'LINEAR'; E = ramp.color_ramp.elements
for i, (p, c) in enumerate([(0, (.10, .098, .095)), (.25, (.17, .163, .155)), (.5, (.25, .24, .225)), (.72, (.2, .165, .13)), (.86, (.34, .33, .31)), (1, (.52, .5, .47))]): e = E[i] if i < 2 else E.new(p); e.position = p; e.color = (*c, 1)
L(sep.outputs[0], ramp.inputs[0]); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.4; nz.inputs['Detail'].default_value = 9; L(tc.outputs['Object'], nz.inputs['Vector']); mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7; mr.inputs['To Min'].default_value = .62; mr.inputs['To Max'].default_value = 1.35; L(nz.outputs[0], mr.inputs[0])
mul = N('ShaderNodeVectorMath', operation='SCALE'); L(ramp.outputs[0], mul.inputs[0]); L(mr.outputs[0], mul.inputs['Scale'])
for me in [*kinds, bpy.context.object.data]: me.materials.clear(); me.materials.append(m)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.render.resolution_x = sc.render.resolution_y = RES; sc.view_settings.view_transform = 'Raw'; sc.sequencer_colorspace_settings.name = 'Non-Color' if hasattr(sc, 'sequencer_colorspace_settings') else ''
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGB'; sc.render.filter_size = 1.0
xyz = N('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], xyz.inputs[0]); sz = N('ShaderNodeMath', operation='ADD'); L(xyz.outputs[2], sz.inputs[0]); sz.inputs[1].default_value = 0
def shot(src):
    for l in list(em.inputs[0].links): T.links.remove(l)
    L(src, em.inputs[0]); p = os.path.join(tempfile.gettempdir(), 'yb.exr'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(p); a = np.array(im.pixels[:], np.float32).reshape(RES, RES, -1)[::-1, :, :3]; bpy.data.images.remove(im); os.remove(p); return a
alb, nrm, hgt = shot(mul.outputs[0]), shot(vm.outputs[0]), shot(sz.outputs[0])[..., 0]
import itertools
blur = sum(np.roll(hgt, d, (0, 1)) for d in itertools.product(range(-14, 15, 4), repeat=2)) / 64; occ = np.clip(.72 + (hgt - blur) * 22, .08, 1) * np.clip((hgt + .06) / .06, .15, 1)   # deep and lower than its surroundings: dark
enc = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def save(n, a): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=88, method=6); print(n, os.path.getsize(f'{OUT}/{n}.webp') // 1024, 'KB')
rough = .78 + .16 * (1 - occ); save('yard_ballast_a', enc(alb * (.3 + .7 * occ[..., None]) * 1.25)); save('yard_ballast_nr', np.dstack([nrm[..., 0], nrm[..., 1], rough, occ]))
