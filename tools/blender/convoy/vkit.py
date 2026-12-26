"""The Vesper's kit: kit.py in soot, oxide and firebrick, plus the foundry hardware and baked lamp light.

Import it instead of kit. Two tables turn every existing builder into the second train: ALIAS swaps materials, decal names are redirected to
the burnt artwork. VSet.lamp() places real lights that only exist during the bake: hp.finish() stores ambient occlusion in the masks, then
VSet.baked() renders the light of all lamps, slag and furnace mouths with Cycles and stores its brightness in masks.b (sqrt, 1.0 = LMAX), which
M_v_* materials show as warm light instead of grime. At night the car is lit by its own lamps, with shadows, for free.
"""
import kit, hp_lib as hp, math, random, sys, time
from kit import *
import numpy as np
LMAX = 6.0
kit.ALIAS.update({f'M_{a}': f'M_{b}' for a, b in dict(paint_white='v_oxide', paint_grey='v_grey', paint_dark='v_dark', paint_orange='v_oxide2', paint_yellow='v_ochre', paint_red='v_red', paint_teal='v_slate', paint_blue='v_slate', paint_green='v_olive', armor='v_armor',
    box_oxide='v_oxide', box_white='v_soot', box_blue='v_slate', box_sand='v_olive', box_green='v_olive', box_orange='v_oxide2', steel='v_steel', steel_dark='v_scale', steel_clean='v_bright', rust='v_rust', tread='v_tread', walkway='v_walkway', rubber='v_rubber', galv='v_pipe', lagging='v_lagging',
    salt='v_ash', brass='v_brass', copper='v_brass', canvas='v_canvas', canvas_orange='v_canvas', track='v_track', glow_white='glow_sodium', decal='decal_v').items()})
_r = hp.DECALS['rects']
for a, b in dict(meridian='vesper', meridian_dark='vesper', haulage='auditor', hazard='hazard_burnt', hazard_short='hazard_burnt', hazard_thin='hazard_burnt', num_01='v_01', num_02='v_02', num_03='v_03', num_04='v_04', num_05='v_04', num_06='v_02', num_07='v_03', leak_salt_1='leak_oil_1', leak_salt_2='leak_rust_2', salt_patch='scorch', lbl_plain='lbl_molten', brine='vesper', unit='v_02').items(): _r[a] = _r[b]
COLOR = dict(white='sodium')

class VSet(Set):
    def __init__(s): super().__init__(); s.lamps = []
    def light(s, at, color='white', name=None, dir=None, parent=None, watt=None, cone=None, **x):
        """watt: baked light this lamp throws (0: glare only; by default work lamps throw what their size suggests). cone: full angle of the beam in degrees, 0 for all round."""
        color = COLOR.get(color, color); super().light(at, color, name, dir, parent, **x)
        w = watt
        if w is None: w = 45 * x.get('size', 1.4) ** 2 if color == 'sodium' and not parent else 0
        if w: cone = 150 if cone is None else cone; s.lamp(tuple(Vector(at) + (Vector(dir).normalized() * .06 if dir else Vector((0, -.08, 0)))), w, dir if cone and dir else None, cone if dir else 0)
    def lamp(s, at, w, dir=None, cone=0, r=.12): s.lamps.append((at, w, dir, cone, r))
    def baked(s):
        """Light bake, see the top of the file."""
        t = time.time(); sc = bpy.context.scene; meshes = [o for o in sc.objects if o.type == 'MESH']; keep = []; made = []
        for m in bpy.data.materials:   # white-ish and dull, or metals would store no diffuse light; lamps are placed by hand, only slag and hot metal shine
            b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
            if not b: continue
            q = [b.inputs[k] for k in ('Base Color', 'Metallic', 'Emission Color', 'Emission Strength', 'Alpha')]; keep += [(i, tuple(i.default_value) if hasattr(i.default_value, '__len__') else i.default_value) for i in q]; e = {'M_slag': 26.0, 'M_glow_hot': 9.0, 'M_fire': 9.0}.get(m.name, 0)
            q[0].default_value = (.3, .3, .3, 1); q[1].default_value = 0; q[2].default_value = (1, 1, 1, 1); q[3].default_value = e
        for at, w, d, cone, r in s.lamps:
            l = bpy.data.lights.new('lamp', 'SPOT' if cone else 'POINT'); l.energy = w; l.shadow_soft_size = r; o = bpy.data.objects.new('lamp', l); sc.collection.objects.link(o); o.location = hp.P(at); made.append(o)
            if cone: l.spot_size = math.radians(cone); l.spot_blend = .7; o.rotation_euler = hp.P(d).to_track_quat('-Z', 'Y').to_euler()
        sc.render.engine = 'CYCLES'; sc.cycles.samples = 10 if '--fast' in sys.argv else 48; sc.cycles.max_bounces = 3; sc.cycles.sample_clamp_indirect = 4; w = sc.world; w.use_nodes = True; w.node_tree.nodes.clear()
        dec = {o: np.array([m.name.startswith('M_decal') for m in o.data.materials]) for o in meshes}; res = {}
        def shift(dz):
            for o in meshes:
                if dec[o].any(): vs = {v for p in o.data.polygons if dec[o][p.material_index] for v in p.vertices}; [setattr(o.data.vertices[v], 'co', o.data.vertices[v].co + Vector((0, 0, dz))) for v in vs]
        for o in meshes: o.data.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER')
        for k in ('plain', 'decal'):
            if k == 'plain': shift(9000)
            sel = [o for o in meshes if k == 'plain' or dec[o].any()]; bpy.ops.object.select_all(action='DESELECT')
            for o in sel: o.data.color_attributes.active_color = o.data.color_attributes['lit']; o.select_set(True)
            bpy.context.view_layer.objects.active = sel[0]; bpy.context.view_layer.update(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
            for o in sel: b = np.empty(len(o.data.loops) * 4, np.float32); o.data.color_attributes['lit'].data.foreach_get('color', b); res[o, k] = b.reshape(-1, 4)[:, :3].mean(1)
            if k == 'plain': shift(-9000)
        def uncover(me, v, ao):
            """Corners that sit under a hatch or a rib see no lamp: give them what their open neighbours see, or the whole plate would go dark towards them."""
            li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); nv = len(me.vertices); cnt = np.maximum(np.bincount(li, minlength=nv), 1); V_, A = np.bincount(li, v, nv) / cnt, np.bincount(li, ao, nv) / cnt; e = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e); a, b = e[::2], e[1::2]; ok = A > .3; x = V_.copy()
            for _ in range(6):
                n = np.bincount(a, ok[b], nv) + np.bincount(b, ok[a], nv); t_ = np.bincount(a, x[b] * ok[b], nv) + np.bincount(b, x[a] * ok[a], nv); new = ~ok & (n > 0)
                if not new.any(): break
                x[new] = t_[new] / n[new]; ok = ok | new
            return np.where(A[li] > .3, v, np.maximum(v, x[li] * .8))
        top = 0
        for o in meshes:
            me = o.data; v = res[o, 'plain']; n = len(me.loops)
            if dec[o].any(): mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); tot = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', tot); v = np.where(np.repeat(dec[o][mi], tot), res[o, 'decal'], v)
            top = max(top, float(np.percentile(v, 99))); me.color_attributes.remove(me.color_attributes['lit']); ca = me.color_attributes['masks']; me.color_attributes.active_color = ca; b = np.empty(n * 4, np.float32); ca.data.foreach_get('color', b); b = b.reshape(-1, 4); v = uncover(me, v, b[:, 0]); b[:, 2] = np.sqrt(np.clip(v / LMAX, 0, 1)); ca.data.foreach_set('color', b.ravel())
        for o in made: bpy.data.objects.remove(o)
        for i, v in keep: i.default_value = v
        print(f'[vkit] light bake {len(s.lamps)} lamps {time.time() - t:.1f}s, 99th percentile {top:.2f} of {LMAX}')

# ── decks with holes
def decking(s, x0, x1, z0, z1, holes=(), y=D, seed=1, mats=(('M_tread', 7), ('M_v_plate', 2.2), ('M_v_scale', 1), ('M_rust', .5)), **k):
    """kit.deck() around rectangular holes [(x0,x1,z0,z1)]; holes must not overlap in z."""
    z = z0; i = 0
    for h in [*sorted(holes, key=lambda h: h[2]), (x0, x0, z1, z1)]:
        if h[2] - z > .02: deck(s, x0, x1, z, h[2], y, seed=seed + i, mats=mats, **k); i += 1
        if h[3] > h[2]:
            for a, b in ((x0, h[0]), (h[1], x1)):
                if b - a > .05: deck(s, a, b, h[2], h[3], y, seed=seed + i, mats=mats, **{**k, 'colw': min(k.get('colw', 2.4), b - a)}); i += 1
        z = h[3]
def long_decals(o, step=1.0):
    """Split long decal quads so that they can carry the light of the floor below."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(4):
        e = [x for x in bm.edges if x.calc_length() > step * 1.3]
        if not e: break
        bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
    bm.to_mesh(o.data); bm.free(); return o

# ── molten slag
def slag_sheet(x0, x1, y, z0, z1, grid=.4):
    nx, nz = max(1, round((x1 - x0) / grid)), max(1, round((z1 - z0) / grid)); vs = [(x0 + (x1 - x0) * i / nx, y, z0 + (z1 - z0) * j / nz) for j in range(nz + 1) for i in range(nx + 1)]; o = mesh(vs, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], 'M_slag', sharp=80)
    if x1 - x0 > z1 - z0: hp.secondary([o])   # masks.a tells the shader which way it runs
    return o
LIP = .2
def trough(s, c, seed=1, feed=None):
    """Molten slag flush with the deck: brick-lined pan, cast lip with keys, heat-blued apron, burnt stripes. The hole in the deck is hole(c). feed: (x, z) edge where a launder tips in."""
    rr = random.Random(seed); x0, x1, _, _, z0, z1 = ext(c); dp = .34; y = D - .085
    s.add(slag_sheet(x0 + .01, x1 - .01, y, z0 + .01, z1 - .01))
    for a in ((x0 - .02, x0 + .06, z0, z1), (x1 - .06, x1 + .02, z0, z1), (x0, x1, z0 - .02, z0 + .06), (x0, x1, z1 - .06, z1 + .02)): s.add(rbox(a[0], a[1], D - dp, D - .02, a[2], a[3], 'M_v_brick', .006, grid=.4))
    def lip(a, b, n):   # cast segments with a gap, each a little crooked
        a, b = Vector(a), Vector(b); L = (b - a).length; m = max(1, round(L / .95)); d = (b - a) / L
        for i in range(m):
            p, q = a + d * (L * i / m + .012), a + d * (L * (i + 1) / m - .012); t = rr.uniform(-.004, .006); u = Vector(n) * LIP; k = [p, q, q + u, p + u]; xs, zs = [v.x for v in k], [v.z for v in k]; s.add(rbox(min(xs), max(xs), D - .1, D + .024 + t, min(zs), max(zs), rr.choice(['M_v_blued', 'M_v_blued', 'M_v_scale']), .014, seg=2, grid=.35))
            c_ = (p + q) / 2 + u * .5; s.small(bolts([tuple(c_ + d * e + Vector((0, D + .024 + t - c_.y, 0))) for e in (-L / m * .32, L / m * .32)], r=.026, h=.016))
    lip((x0 - LIP, D, z0), (x1 + LIP, D, z0), (0, 0, -1)); lip((x0 - LIP, D, z1), (x1 + LIP, D, z1), (0, 0, 1)); lip((x0, D, z0), (x0, D, z1), (-1, 0, 0)); lip((x1, D, z0), (x1, D, z1), (1, 0, 0))
    e = LIP + .19; s.small([long_decals(o) for a, b in (((x0 - e, D + .004, z1 + e), (x1 + e, D + .004, z1 + e)), ((x1 + e, D + .004, z0 - e), (x0 - e, D + .004, z0 - e)), ((x1 + e, D + .004, z1 + e), (x1 + e, D + .004, z0 - e)), ((x0 - e, D + .004, z0 - e), (x0 - e, D + .004, z1 + e))) for o in stripes(a, b, .3, (0, 1, 0), 'hazard')])
    for i in range(round((x1 - x0 + z1 - z0) * .9)):   # splashes and skulls frozen on the lip and the plates around it
        side = rr.random(); lx = rr.choice((x0 - rr.uniform(.05, .5), x1 + rr.uniform(.05, .5))) if side < .5 else rr.uniform(x0, x1); lz = rr.uniform(z0, z1) if side < .5 else rr.choice((z0 - rr.uniform(.05, .5), z1 + rr.uniform(.05, .5)))
        if rr.random() < .55: s.small(stain(rr.choice(['spatter_1', 'spatter_2']), (lx, D + .027, lz), (0, 1, 0), rr.uniform(.4, .9), rr.uniform(0, 360)))
        else: s.add(skull((lx, D + .01, lz), rr.uniform(.06, .16), rr))
    for i in range(3 + round((x1 - x0) * (z1 - z0) / 5)): p = (rr.uniform(x0 + .3, x1 - .3), y + .004, rr.uniform(z0 + .3, z1 - .3)); s.add(crust(p, rr.uniform(.12, .3), rr))   # islands of cold crust
def hole(c): x0, x1, _, _, z0, z1 = ext(c); return (x0 - LIP + .01, x1 + LIP - .01, z0 - LIP + .01, z1 + LIP - .01)
def skull(p, r, rr, mat='M_v_ash'):
    """Lump of frozen slag."""
    o = hp.sphere(r, at=(0, 0, 0), scale=(rr.uniform(.8, 1.3), rr.uniform(.3, .6), rr.uniform(.8, 1.3)), mat=mat, seg=8, rings=5)
    for v in o.data.vertices: v.co *= rr.uniform(.82, 1.14)
    return hp.move([o], at=p, rot=(0, rr.uniform(0, 360), 0))
def crust(p, r, rr):
    n = rr.choice((6, 7, 8)); return hp.move([hp.prism([(r * rr.uniform(.6, 1.2) * math.cos(2 * math.pi * i / n), r * rr.uniform(.6, 1.2) * math.sin(2 * math.pi * i / n)) for i in range(n)], .05, plane='xz', mat='M_v_ash', bevel=.015, seg=1)], at=p, rot=(rr.uniform(-3, 3), rr.uniform(0, 360), rr.uniform(-3, 3)))
def pour_mark(s, m, seed=0):
    """Where a ladle tips: a burnt ring of blued plate, scorch and spatter. Reads from a distance as the place not to stand."""
    x, y, z = m['p']; r = m['r']; rr = random.Random(seed); s.small(stain('heat_1', (x, y + .003, z), (0, 1, 0), r * 1.5, rr.uniform(0, 360)), stain('scorch', (x, y + .0035, z), (0, 1, 0), r * 2.7, rr.uniform(0, 360)), stain('oil_1', (x, y + .004, z), (0, 1, 0), r * 1.9, rr.uniform(0, 360)), stain('spatter_1', (x, y + .0045, z), (0, 1, 0), r * 2.2, rr.uniform(0, 360)), stain('spatter_2', (x, y + .005, z), (0, 1, 0), r * 1.5, rr.uniform(0, 360)))
    seg = 14
    for i in range(seg):   # broken ochre ring
        if rr.random() < .3: continue
        a0, a1 = (2 * math.pi * (i + e) / seg for e in (.06, .94)); vs = [(x + q * math.cos(a), y + .006, z + q * math.sin(a)) for a in (a0, (a0 + a1) / 2, a1) for q in (r - .06, r + .06)]; s.small(mesh(vs, [(0, 2, 3, 1), (2, 4, 5, 3)], 'M_paint_yellow', [.3, .3], fix=False))
    s.add([skull((x + math.cos(a) * r * k, y, z + math.sin(a) * r * k), rr.uniform(.04, .1), rr) for a, k in ((rr.uniform(0, 6.28), rr.uniform(.5, 1.15)) for _ in range(6))])

# ── ingots, moulds, kilns
def bar_ingot(at, size, along='z', mat='M_v_scale', yaw=0):
    """Cast bar: trapezoid section with draft at the ends. at: centre of its foot."""
    w, h, l = size; t = .16 * w; b = hp.box((w, h, l), at=(0, h / 2, 0), mat=mat, bevel=.018, seg=1, taper=((w - 2 * t) / w, (l - .06) / l)); g = hp.box((w * .3, .012, l * .5), at=(0, h + .001, 0), mat='M_v_dark', bevel=0); return hp.move([b, g], at=at, rot=(0, (90 if along == 'x' else 0) + yaw, 0))
def ingots(s, c, seed=1, hot=0):
    """Stack of cast ingots on a skid, strapped down. hot: how many bars of the top layer still glow in the middle."""
    x0, x1, y0, y1, z0, z1 = ext(c); rr = random.Random(seed); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; w, d = x1 - x0, z1 - z0; h = (y1 - y0 - .1) / 3; mats = ['M_v_scale', 'M_v_scale', 'M_v_scale', 'M_v_ingot', 'M_v_ingot', 'M_v_blued', 'M_v_rust']
    s.add([rbox(x - .07, x + .07, y0, y0 + .1, z0 + .02, z1 - .02, 'M_paint_dark', .012) for x in (x0 + .3, cx, x1 - .3)])
    for k in range(3):
        y = y0 + .1 + h * k
        if k % 2 == 0:
            n = round(w / .43); p = w / n
            for i in range(n): m = rr.choice(mats); s.add(bar_ingot((x0 + p * (i + .5) + rr.uniform(-.006, .006), y, cz + rr.uniform(-.008, .008)), (p - .008, h - .004, d - .012), 'z', m))
        else:
            n = 2; q = w / n
            for i in range(n):
                for j in range(2): s.add(bar_ingot((x0 + q * (i + .5), y, z0 + d * (j + .5) / 2), (d / 2 - .008, h - .004, q - .014), 'x', rr.choice(mats)))
    if hot: s.add([rbox(cx + (i - (hot - 1) / 2) * .43 - .03, cx + (i - (hot - 1) / 2) * .43 + .03, y1 - .004, y1 + .006, cz - d * .3, cz + d * .3, 'M_glow_hot', 0) for i in range(hot)])
    for x in (x0 + .42, x1 - .42):   # steel straps
        s.small([rbox(x - .022, x + .022, y1 + .001, y1 + .008, z0 - .008, z1 + .008, 'M_v_bright', 0), *[rbox(x - .022, x + .022, y0 + .06, y1 + .006, *sorted((z, z + e * .008)), 'M_v_bright', 0) for z, e in ((z0, -1), (z1, 1))], hp.box((.07, .02, .1), at=(x, y1 + .012, cz), mat='M_steel_dark', bevel=.004, seg=1)])
    s.small(hp.decal(rr.choice(['serial_1', 'serial_2', 'barcode']), (cx + .2, y0 + .1 + h * 1.5, z1 - .035), (0, 0, 1), height=.08, offset=.03), stain('scorch', (cx, y0 + .003, cz), (0, 1, 0), max(w, d) * 1.25))
def mould_box(s, c, hot=True, seed=1):
    """Open ingot mould on a cradle: heavy ribbed walls, trunnions, metal cooling inside."""
    x0, x1, y0, y1, z0, z1 = ext(c); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; t = .24; yb = y0 + .22
    s.add(rbox(x0 + .06, x1 - .06, y0, y0 + .16, z0 + .1, z0 + .34, 'M_paint_dark', .02), rbox(x0 + .06, x1 - .06, y0, y0 + .16, z1 - .34, z1 - .1, 'M_paint_dark', .02))
    for a in ((x0 + .05, x0 + t, z0 + .05, z1 - .05), (x1 - t, x1 - .05, z0 + .05, z1 - .05), (x0 + t, x1 - t, z0 + .05, z0 + t), (x0 + t, x1 - t, z1 - t, z1 - .05)): s.add(rbox(a[0], a[1], y0 + .14, y1 - .1, a[2], a[3], 'M_v_scale', .02, grid=.35))
    s.add([rbox(*a, 'M_v_blued', .025, seg=2, grid=.4) for a in ((x0, x1, y1 - .16, y1, z0, z0 + t + .05), (x0, x1, y1 - .16, y1, z1 - t - .05, z1), (x0, x0 + t + .05, y1 - .16, y1, z0 + t + .05, z1 - t - .05), (x1 - t - .05, x1, y1 - .16, y1, z0 + t + .05, z1 - t - .05))])
    n = max(2, round((z1 - z0) / .5)); s.add([rbox(*sorted((x, x + e * .06)), y0 + .16, y1 - .16, z0 + .1 + (z1 - z0 - .2) * i / n - .045, z0 + .1 + (z1 - z0 - .2) * i / n + .045, 'M_v_scale', .012) for i in range(n + 1) for x, e in ((x0, 1), (x1, -1))]); m = max(2, round((x1 - x0) / .5)); s.add([rbox(x0 + .1 + (x1 - x0 - .2) * i / m - .045, x0 + .1 + (x1 - x0 - .2) * i / m + .045, y0 + .16, y1 - .16, *sorted((z, z + e * .06)), 'M_v_scale', .012) for i in range(m + 1) for z, e in ((z0, 1), (z1, -1))])
    s.add(slag_sheet(x0 + t - .02, x1 - t + .02, y1 - .2, z0 + t - .02, z1 - t + .02, .3) if hot else rbox(x0 + t - .02, x1 - t + .02, y1 - .26, y1 - .2, z0 + t - .02, z1 - t + .02, 'M_v_ash', 0, grid=.25)); rr = random.Random(seed); s.add([crust((rr.uniform(x0 + t + .1, x1 - t - .1), y1 - .197, rr.uniform(z0 + t + .1, z1 - t - .1)), rr.uniform(.12, .3), rr) for _ in range(7)])
    s.small(hp.decal('lbl_molten', (cx + .3, y0 + .75, z1 + .001), (0, 0, 1), height=.26, offset=.006), hp.decal('lbl_molten', (cx - .3, y0 + .75, z0 - .001), (0, 0, -1), height=.26, offset=.006))
def furnace(s, c, mouth=0, seed=1, number=None, ladder_at=None, spout=None):
    """Cupola furnace filling a 'kiln' cylinder: riveted shell on a brick foot, a glowing mouth (angle in degrees, 0 faces +Z), wind belt, bands, open burning top."""
    x, _, z = c['c']; r, h = c['r'], c['h']; y = D; rr = random.Random(seed); R1 = r - .09; mw, m0, m1 = min(1.15, r * .62), .32, 1.62; ha = math.degrees(math.asin(mw / 2 / R1)); T = lambda o: hp.move(o, at=(x, y, z), rot=(0, mouth, 0)); n = 36
    shell = lambda y0, y1, mat, q=R1, a0=0, a1=360: _drum(x, z, q, y + y0, y + y1, mat, a0, a1, n)
    # Foot and shell, cut open at the mouth.
    s.add(shell(0, m0, 'M_v_brick', R1 + .05), shell(m0, m1 + .12, 'M_paint_dark', R1, mouth + ha, mouth + 360 - ha), shell(m1 + .12, h * .56, 'M_paint_dark'), shell(h * .56, h - .5, 'M_paint_white', R1 - .02))
    for q, w in ((m0 + .02, .1), (m1 + .3, .14), (h * .56, .16), (h - .5, .12)): s.add(hp.lathe([(R1 - .02, -w / 2), (R1 + .05, -w / 2 + .01), (R1 + .05, w / 2 - .01), (R1 - .02, w / 2)], at=(x, y + q, z), mat='M_v_blued' if q < 2.2 else 'M_steel_dark', verts=n)) ; s.small(bolt_ring((x, y + q + w / 2 - .02, z), R1 + .03, 20, .02, .03))
    s.add(hp.lathe([(R1 - .02, h - .5), (R1 - .1, h - .36), (R1 - .42, h - .02), (R1 - .42, h), (R1 - .56, h), (R1 - .56, h - .5)], at=(x, y, z), mat='M_v_scale', verts=n)); s.add(hp.cyl(R1 - .55, .04, at=(x, y + h - .4, z), mat='M_glow_hot', verts=20, bevel=0)); s.lamp((x, y + h + .5, z), 140, r=.4)
    for i in range(round(r * 9)):   # rivet seams, soot runs
        a = rr.uniform(0, 360); s.small(decal_path(rr.choice(['leak_rust_1', 'leak_oil_1', 'leak_rust_2', 'leak_oil_2']), ring_pts(x, z, R1 + .001, y + rr.uniform(2.6, h - 1.4), a, a + rr.uniform(12, 24), 4), rr.uniform(1.0, 1.9), offset=.005))
    for a in range(0, 360, 45): s.small([rivets(tuple(Vector((x, y + m1 + .4, z)) + Vector((math.sin(math.radians(a + 20)), 0, math.cos(math.radians(a + 20)))) * R1), tuple(Vector((x, y + h - .6, z)) + Vector((math.sin(math.radians(a + 20)), 0, math.cos(math.radians(a + 20)))) * R1), .2, (math.sin(math.radians(a + 20)), 0, math.cos(math.radians(a + 20))), .02, 'M_paint_dark')])
    # Mouth: glowing hearth set back in a brick arch, with a cast frame and a door swung up on chains.
    f = R1 * math.cos(math.radians(ha)); arch = lambda w, t, yb: [(-w / 2, yb), (w / 2, yb)] + [(w / 2 * math.cos(q), t - w * .3 + w * .3 * math.sin(q)) for q in (math.pi * i / 8 for i in range(9))]; ring = lambda a, b, z0, z1, mat: _ring(a, b, z0, z1, mat)
    inner, outer = arch(mw - .22, m1 - .02, m0 + .1), arch(mw + .1, m1 + .13, m0 - .04)
    s.add(T([ring(inner, outer, f - .55, f + .1, 'M_v_brick'), ring(outer, arch(mw + .3, m1 + .22, m0 - .12), f - .15, f + .06, 'M_v_blued'), mesh([(a, b, f - .5) for a, b in inner], [tuple(range(len(inner)))], 'M_fire', sharp=80), rbox(-mw / 2 + .08, mw / 2 - .08, m0 + .02, m0 + .16, f - .5, f + .12, 'M_v_scale', .02)]))
    s.add(T([skull((rr.uniform(-mw * .3, mw * .3), m0 + .16, f - rr.uniform(.1, .4)), rr.uniform(.06, .12), rr) for _ in range(6)] + [hp.box((mw + .16, .7, .07), at=(0, m1 + .55, f + .06), rot=(-9, 0, 0), mat='M_v_scale', bevel=.02, seg=1)] + [hp.box((mw + .02, .05, .03), at=(0, m1 + .55 + q, f + .1 - q * .16), rot=(-9, 0, 0), mat='M_paint_dark', bevel=.006, seg=1) for q in (-.22, 0, .22)]))
    q = Vector((math.sin(math.radians(mouth)), 0, math.cos(math.radians(mouth)))); at = Vector((x, y + .95, z)) + q * (f + .15); s.light(tuple(at), 'orange', dir=tuple(q), size=3.4, intensity=1.1, kind='flicker', watt=150, cone=150)
    # Wind belt with tuyeres, off-gas pipe.
    s.add(hp.torus(R1 - .06, .15, at=(x, y + h * .56 + .45, z), mat='M_galv', seg=n, sides=10)); s.add([hp.tube([(x + math.sin(a) * (R1 + .05), y + h * .56 + .4, z + math.cos(a) * (R1 + .05)), (x + math.sin(a) * (R1 + .06), y + h * .56 - .3, z + math.cos(a) * (R1 + .06)), (x + math.sin(a) * (R1 - .1), y + h * .56 - .5, z + math.cos(a) * (R1 - .1))], .05, 'M_v_blued', 7, fillet=.1) for a in (math.radians(mouth + 30 + 60 * i) for i in range(6))])
    if number: s.small(decal_path(number, ring_pts(x, z, R1 - .019, y + h * .56 + 1.12, mouth - 22, mouth + 22, 8), .56))
    s.small(decal_path('lbl_molten', ring_pts(x, z, R1, y + 1.3, mouth + ha + 18, mouth + ha + 40, 4), .34))
    if ladder_at is not None: a = math.radians(ladder_at); n_ = Vector((math.sin(a), 0, math.cos(a))); p = Vector((x, y, z)) + n_ * (R1 + .1); s.add(ladder(p + Vector((0, 2.3, 0)), p + Vector((0, h - .1, 0)), normal=n_, standoff=.1))
    s.emit('spark', (x, y + h + .1, z), every=3.2, dir=[0, 1, .4], scale=.8); s.emit('smoke', (x, y + h + .3, z), scale=.7)
def _drum(x, z, r, y0, y1, mat, a0, a1, n):
    m = max(3, round(n * (a1 - a0) / 360)); k = max(1, round((y1 - y0) / .55)); vs = [(x + r * math.sin(math.radians(a0 + (a1 - a0) * i / m)), y0 + (y1 - y0) * j / k, z + r * math.cos(math.radians(a0 + (a1 - a0) * i / m))) for j in range(k + 1) for i in range(m + 1)]; return mesh(vs, [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(k) for i in range(m)], mat)
def _ring(a, b, z0, z1, mat):
    """Solid between two outlines of equal length (a inside b), extruded in z."""
    n = len(a); vs = [(p[0], p[1], z) for z in (z0, z1) for o in (a, b) for p in o]; I = lambda z, o, i: (z * 2 + o) * n + i % n; fs, w = [], []
    for i in range(n): fs += [(I(1, 0, i), I(1, 1, i), I(1, 1, i + 1), I(1, 0, i + 1)), (I(0, 0, i), I(1, 0, i), I(1, 0, i + 1), I(0, 0, i + 1)), (I(0, 1, i), I(0, 1, i + 1), I(1, 1, i + 1), I(1, 1, i))]; w += [.15, .1, .1]
    return mesh(vs, fs, mat, w, fix=True)

# ── overhead ladles
def portal(s, z, y, x=7.42, seg=1):
    """Goal post over the car. The legs stand on brackets outside the deck, so nothing gets in anybody's way. y: underside of the crown."""
    M = 'M_paint_dark'
    for sx in (-1, 1):
        X = sx * x; s.add(rbox(*sorted((X - sx * .02, X + sx * .3)), 5.4, y + .1, z - .17, z - .09, M, .01), rbox(*sorted((X - sx * .02, X + sx * .3)), 5.4, y + .1, z + .09, z + .17, M, .01), rbox(*sorted((X + sx * .1, X + sx * .18)), 5.4, y + .1, z - .1, z + .1, 'M_paint_white', 0, grid=1.2), hp.prism([(sx * (x + .3), 5.4), (sx * (x + .3), 6.3), (sx * 6.9, 6.3), (sx * 6.9, 5.9)], .3, at=(0, 0, z), plane='xy', mat='M_paint_grey', bevel=.02, seg=1)); s.add([rbox(*sorted((X, X + sx * .28)), q - .04, q + .04, z - .1, z + .1, M, 0) for q in (7.6, 9.4, 11.2) if q < y - .3])
        s.add(hp.strut((X + sx * .14, y - 1.7, z), (sx * (x - 1.8), y + .28, z), .16, .16, M, .012)); s.small(stripes((X - sx * .021, 7.2, z), (X - sx * .021, 8.6, z), .3, (-sx, 0, 0), 'hazard'))
    s.add(rbox(-x - .3, x + .3, y + .1, y + .2, z - .2, z + .2, M, .014, grid=1.5), rbox(-x - .3, x + .3, y + .62, y + .72, z - .2, z + .2, M, .014, grid=1.5), rbox(-x - .3, x + .3, y + .18, y + .64, z - .05, z + .05, 'M_paint_white', 0, grid=.9)); s.add([rbox(q - .025, q + .025, y + .2, y + .62, z - .18, z + .18, M, 0) for q in (-6.4, -4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8, 6.4)])
def monorail(s, car, portals, name='ladle'):
    """The box girder the ladles run under, hung below the portals. Its running flange is at the height of the 'rail' markers."""
    a, b = mark(car, f'{name}_rail_a')['p'], mark(car, f'{name}_rail_b')['p']; y = a[1]; z0, z1 = b[2] - .9, a[2] + .9
    s.add(rbox(-.36, .36, y + .02, y + .09, z0, z1, 'M_v_blued', .012, grid=1.4), rbox(-.2, .2, y + .08, y + .56, z0 + .02, z1 - .02, 'M_paint_white', .01, grid=.9), rbox(-.32, .32, y + .54, y + .62, z0, z1, 'M_paint_dark', .012, grid=1.4)); n = round((z1 - z0) / 1.4); s.add([rbox(*sorted((sx * .2, sx * .31)), y + .09, y + .54, q - .02, q + .02, 'M_paint_dark', 0) for sx in (-1, 1) for q in (z0 + (z1 - z0) * i / n for i in range(n + 1))])
    for z in portals: portal(s, z, y + .52); s.add(rbox(-.42, .42, y + .5, y + .66, z - .24, z + .24, 'M_v_scale', .02)); s.small(bolts([(i * .34, y + .5, z + j * .14) for i in (-1, 1) for j in (-1, 1)], (0, -1, 0), .03, .03))
    for z, f in ((z0, -1), (z1, 1)): s.add(rbox(-.3, .3, y - .34, y + .6, *sorted((z, z + f * .12)), 'M_paint_yellow', .02), hp.cyl(.1, .18, at=(0, y - .18, z - f * .1), axis='z', mat='M_rubber', verts=12, bevel=.02, seg=1))
    s.add(hp.tube([(.27, y + .7, z0), (.27, y + .7, z1)], .035, 'M_galv', 6), cable_tray((-.2, y + .64, z0), (-.2, y + .64, z1), .22, 4)); L = z1 - z0
    for sx in (-1, 1): s.small([long_decals(o, 1.6) for o in stripes((sx * .202, y + .16, z1 if sx > 0 else z0), (sx * .202, y + .16, z0 if sx > 0 else z1), .13, (sx, 0, 0), 'hazard')])
    for q in ((z0 + z1) / 2,): s.small([hp.decal('auditor', (sx * .203, y + .36, q), (sx, 0, 0), height=.26) for sx in (-1, 1)])
def ladle(s, i, car, z, name='ladle', drop=1.05, w=5.0):
    """A travelling ladle: JOINT_ladle<i> rolls along the rail, JOINT_ladle<i>_x across on its boom, JOINT_ladle<i>_tip tilts the pot about its trunnions (local X, positive tips towards +Z)."""
    y = mark(car, f'{name}_rail_a')['p'][1]; b = []; B = lambda *a, m='M_paint_yellow', e=.014: b.append(rbox(*a, m, e))
    for sx in (-1, 1): b += [hp.cyl(.13, .09, at=(sx * .29, y + .16, z + q), axis='x', mat='M_steel_dark', verts=14, bevel=.012, seg=1) for q in (-.42, .42)]; B(*sorted((sx * .37, sx * .43)), y - .22, y + .26, z - .6, z + .6)
    B(-.43, .43, y - .3, y - .2, z - .6, z + .6)
    for q in (-.3, .3): B(-w - .35, w + .35, y - .42, y - .3, z + q - .1, z + q + .1, e=.012); B(-w - .3, w + .3, y - .34, y - .22, z + q - .025, z + q + .025, m='M_paint_dark', e=0)
    for sx in (-1, 1): B(*sorted((sx * (w + .35), sx * (w + .22))), y - .46, y - .18, z - .42, z + .42, m='M_paint_dark'); b += hp.rod((sx * .3, y - .16, z), (sx * w * .62, y - .22, z), .03, 'M_steel', 6, 0)
    b += stripes((-w, y - .36, z + .401), (w, y - .36, z + .401), .1, (0, 0, 1), 'hazard') + stripes((w, y - .36, z - .401), (-w, y - .36, z - .401), .1, (0, 0, -1), 'hazard') + [hp.box((.7, .4, .5), at=(1.05, y - .02, z), mat='M_paint_dark', bevel=.03, seg=1), hp.cyl(.17, .6, at=(1.7, y - .06, z), axis='x', mat='M_paint_grey', verts=14, bevel=.03, seg=1)]
    car_ = s.node(f'JOINT_{name}{i}', b, (0, y, z), moved=True); yt = y - .42; k = [hp.box((1.0, .16, .95), at=(0, yt - .06, z), mat='M_paint_dark', bevel=.02, seg=1), *[hp.cyl(.08, .07, at=(sx * .34, yt + .06, z + q), axis='z', mat='M_steel_dark', verts=12, bevel=.01, seg=1) for sx in (-1, 1) for q in (-.42, .42)]]; ty = yt - drop; arm = .98
    k += [hp.box((2 * arm + .16, .2, .3), at=(0, yt - .24, z), mat='M_paint_yellow', bevel=.025, seg=1)]
    for sx in (-1, 1): k += [hp.box((.08, drop - .1, .26), at=(sx * arm, ty + (drop - .24) / 2, z), mat='M_paint_yellow', bevel=.015, seg=1), hp.cyl(.17, .1, at=(sx * arm, ty, z), axis='x', mat='M_paint_dark', verts=18, bevel=.015, seg=1)]
    k += [hp.box((.16, .5, .4), at=(arm + .12, ty + .05, z), mat='M_paint_dark', bevel=.02, seg=1), hp.cyl(.13, .42, at=(arm + .14, ty + .48, z), axis='y', mat='M_paint_grey', verts=12, bevel=.02, seg=1)]
    tr = s.node(f'JOINT_{name}{i}_x', k, (0, yt, z), parent=car_); R0, R1, top, bot = .62, .82, .42, -.92
    P = [hp.lathe([(0, bot), (R0 * .8, bot), (R0, bot + .1), (R1, top - .02), (R1, top), (R1 - .1, top), (R1 - .13, top - .06), (R0 - .05, bot + .3)], at=(0, ty, z), mat='M_v_scale', verts=28), *[hp.lathe([(R0 + (R1 - R0) * t - .005, -.055), (R0 + (R1 - R0) * t + .045, -.05), (R0 + (R1 - R0) * t + .055, .05), (R0 + (R1 - R0) * t, .055)], at=(0, ty + bot + (top - bot) * t, z), mat='M_v_blued', verts=28) for t in (.3, .68, .97)]]
    P += [hp.cyl(R1 - .12, .02, at=(0, ty + top - .16, z), mat='M_slag', verts=24, bevel=0), *[hp.cyl(.1, .22, at=(sx * (arm - .1), ty, z), axis='x', mat='M_v_bright', verts=14, bevel=.01, seg=1) for sx in (-1, 1)], *[hp.box((.12, .42, .42), at=(sx * (R1 - .02), ty, z), mat='M_paint_dark', bevel=.03, seg=1) for sx in (-1, 1)]]
    P += [hp.prism([(-.24, 0), (.24, 0), (.13, .36), (-.13, .36)], .06, at=(0, ty + top - .05, z + R1 - .1), plane='xz', mat='M_v_scale', bevel=.012, seg=1), *[hp.box((.05, .13, .4), at=(sx * .18, ty + top, z + R1 + .06), rot=(0, sx * -17, 0), mat='M_v_scale', bevel=.012, seg=1) for sx in (-1, 1)]]
    pot = s.node(f'JOINT_{name}{i}_tip', P, (0, ty, z), parent=tr); s.tag(f'{name}{i}_lip', (0, ty + top - .06, z + R1 + .24), parent=pot); s.light((0, ty + top + .15, z), 'orange', name=f'{name}{i}', parent=pot, size=4.2, intensity=1.2, kind='flicker')
    for q in (-1, 1): s.light((q * (arm + .1), yt - .3, z + .2), 'amber', name=f'{name}{i}_warn', kind='alarm', parent=tr, size=2.4)
