"""Lever stand, signal post and live rail.  run.sh tools/blender/yard/fittings.py
lever:  PLATE (turns about Z, its arrow points along +X at rest), HANDLE (swings about Z), the rest static. Lenses are drawn by the runtime.
signal: post with two lamp housings, a bell and a number plate; GLYPH_<road> are the letters, only one of them is kept.
live:   SEGMENT (1.1 m of strip along X, 2.2 m deep), END (lamp post for the corner)."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'convoy'))
import kit, hp_lib as hp, math
from kit import *

def housing(x, y, r, z, mat='M_paint_dark'):
    """Lamp box open to both sides, with a hood over each lens."""
    o = [hp.box((r * 2.5, r * 2.7, .13), at=(x, y, 0), mat=mat, bevel=.02)]
    for k in (-1, 1):
        o += [hp.lathe([(r * 1.02, .06), (r * 1.16, .06), (r * 1.16, .085), (r * 1.02, .085)], at=(x, y, 0), axis='z', rot=(0, 0 if k > 0 else 180, 0), mat='M_steel_dark', verts=20)]
        vs, fs, n = [], [], 10
        for i in range(n + 1):
            a = math.radians(-15 + 210 * i / n); L = .15 * (.45 + .55 * math.sin(max(0, min(math.pi, a))))
            for q, zz in ((1.13, .06), (1.13, .07 + L), (1.06, .07 + L), (1.06, .06)): vs.append((x + r * q * math.cos(a), y + r * q * math.sin(a), k * zz))
        for i in range(n):
            for j in range(3): f = (i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4); fs.append(f)
        o.append(mesh(vs, fs, mat, fix=True))
    return o

def glyph(ch, size, at, back=False, mat='M_ink'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = ch; c.size = size; c.extrude = .003; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 4; c.offset = size * .012
    t = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(t); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t)
    o = bpy.data.objects.new('glyph', me); bpy.context.scene.collection.objects.link(o); me.materials.clear(); me.materials.append(hp.mat(mat)); me.transform(hp.xf(at, (0, 180 if back else 0, 0)) @ hp.C); return o

def lever():
    hp.reset(); A = 'M_box_orange'; Y = 1.85
    o = [hp.box((.62, .05, .5), at=(0, .03, 0), mat='M_steel_dark', bevel=.01), *bolts([(x, .055, z) for x in (-.25, .25) for z in (-.19, .19)], r=.026, h=.022), hp.box((.36, .3, .3), at=(0, .2, 0), mat='M_paint_dark', bevel=.03, taper=(.8, .85)), *hp.grille((.2, .12), at=(0, .2, .16), n=4),
         hp.cyl(.055, 1.36, at=(0, 1.02, -.07), mat='M_paint_white', verts=16, bevel=.01), hp.cyl(.057, .22, at=(0, .7, -.07), mat='M_paint_red', verts=16, bevel=.004), hp.cyl(.057, .22, at=(0, 1.14, -.07), mat='M_paint_red', verts=16, bevel=.004), hp.cyl(.09, .06, at=(0, .37, -.07), mat='M_steel_dark', verts=14), hp.cyl(.06, .16, at=(0, Y, -.0), axis='z', mat='M_steel_dark', verts=14, bevel=.01), rbox(-.05, .05, 1.62, 1.92, -.1, -.05, 'M_steel_dark'),
         hp.decal('lbl_pinch', (0, .2, .1535), (0, .08, 1), height=.1), *[hp.torus(.19, .016, at=(0, .32, .16), axis='z', mat='M_steel', seg=20, sides=6)]]
    hp.group('STAND', o)
    h = [rod((0, .32, .21), (0, 1.12, .24), .024, 'M_steel', 12), hp.cyl(.034, .2, at=(0, 1.14, .241), mat='M_paint_red', verts=14, bevel=.012), hp.cyl(.07, .07, at=(0, .32, .2), axis='z', mat='M_steel_dark', verts=16, bevel=.01), hp.box((.09, .16, .05), at=(0, .46, .215), mat='M_steel_dark', bevel=.015), hp.tube([(.05, 1.0, .24), (.05, .62, .23)], .008, 'M_steel_clean', 6)]
    hp.group('HANDLE', h, pivot=(0, .32, .2))
    R0 = .43; p = [hp.cyl(R0, .03, at=(0, Y, 0), axis='z', mat='M_points', verts=40, bevel=.006), hp.torus(R0 + .004, .02, at=(0, Y, 0), axis='z', mat='M_paint_dark', seg=40, sides=8), *[hp.torus(R0 - .035, .009, at=(0, Y, k * .02), axis='z', mat='M_glow_amber', seg=40, sides=6) for k in (-1, 1)]]
    arrow = [(-.3, .055), (.06, .055), (.06, .17), (.33, 0), (.06, -.17), (.06, -.055), (-.3, -.055)]
    p += [hp.prism(arrow, .008, at=(0, Y, k * .018), plane='xy', mat='M_ink', bevel=0) for k in (-1, 1)]
    # One arm and one lamp: the runtime sets a pair of them round the plate, where the two roads lead.
    hp.group('ARM', [hp.tube([(6, Y, -.07), (6.3, Y, -.07), (6.68, Y, -.0)], .022, 'M_steel_dark', 10, fillet=.1), hp.tube([(6.05, Y + .03, -.07), (6.4, Y + .035, -.07), (6.66, Y + .02, -.02)], .01, 'M_rubber', 6)], pivot=(6, Y, 0)); hp.group('LAMP', hp.move(housing(0, 0, .09, 0), at=(9, Y, 0)), pivot=(9, Y, 0))
    hp.group('PLATE', p, pivot=(0, Y, 0)); hp.finish(samples=40, distance=.8, ground=0); hp.export('yard/lever.glb')

def signal():
    hp.reset(); Y = 2.72; o = [hp.box((.5, .1, .5), at=(0, .05, 0), mat='M_paint_grey', bevel=.02), *bolts([(x, .1, z) for x in (-.17, .17) for z in (-.17, .17)], r=.024, h=.03), hp.cyl(.1, .16, at=(0, .18, 0), r2=.06, mat='M_steel_dark', verts=16), hp.cyl(.05, 2.9, at=(0, 1.55, 0), mat='M_paint_white', verts=16, bevel=.004), *[hp.cyl(.052, .24, at=(0, y, 0), mat='M_paint_dark', verts=16, bevel=.003) for y in (.6, 1.08, 1.56)]]
    o += [rbox(-.5, .5, Y - .19, Y + .19, -.03, .03, 'M_paint_dark', bevel=.03, seg=2), *housing(-.27, Y, .115, 0), *housing(.27, Y, .115, 0), hp.cyl(.03, .12, at=(0, 3.04, 0), mat='M_steel_dark', verts=10), hp.lathe([(.005, 3.235), (.07, 3.22), (.12, 3.17), (.15, 3.09), (.165, 3.06), (.15, 3.055), (.0, 3.1)], mat='M_brass', verts=24), rod((.1, 2.98, 0), (.17, 3.05, 0), .012, 'M_steel', 8), hp.sphere(.022, at=(.178, 3.06, 0), mat='M_steel_dark', seg=10, rings=6)]
    o += [*[hp.box((.4, .4, .02), at=(0, 2.16, k * .066), mat='M_box_white', bevel=.006) for k in (-1, 1)], *bolts([(x, y, .076) for x in (-.16, .16) for y in (2.0, 2.32)], (0, 0, 1), .01, .006), *bolts([(x, y, -.076) for x in (-.16, .16) for y in (2.0, 2.32)], (0, 0, -1), .01, .006), hp.box((.2, .32, .14), at=(0, 1.62, -.1), mat='M_paint_grey', bevel=.012), hp.decal('lbl_voltage', (0, 1.62, -.171), (0, 0, -1), height=.13), hp.tube([(0, 1.78, -.11), (0, 2.4, -.07), (0, 2.55, -.04)], .012, 'M_rubber', 6)]
    hp.group('POST', o)
    for ch in 'abcdeghj': hp.group(f'GLYPH_{ch}', [glyph(ch.upper(), .36, (0, 2.155, .077)), glyph(ch.upper(), .36, (0, 2.155, -.077), True)])
    hp.finish(samples=40, distance=.8, ground=0); hp.export('yard/signal.glb')

def live():
    hp.reset(); L = 1.1; o = [rbox(-L / 2, L / 2, .0, .022, -1.06, 1.06, 'M_rubber', bevel=.006)]
    for z in (-.42, .42):   # collector rails on porcelain
        prof = [(-.075, 0), (-.075, .014), (-.014, .024), (-.014, .064), (-.04, .072), (-.04, .098), (.04, .098), (.04, .072), (.014, .064), (.014, .024), (.075, .014), (.075, 0)]
        o.append(sweep([(-L / 2, .06, z), (0, .06, z), (L / 2, .06, z)], prof, 'M_steel_clean', closed_prof=True)); o += [hp.lathe([(.085, .02), (.09, .032), (.055, .042), (.07, .05), (.05, .062), (0, .062)], at=(x, 0, z), mat='M_porcelain', verts=14) for x in (-.275, .275)]
    for k in (-1, 1): o += [rbox(-L / 2 + .004, L / 2 - .004, .0, .135, min(k * .965, k * 1.09), max(k * .965, k * 1.09), 'M_paint_yellow', bevel=.012, seg=1), *[hp.prism([(x, .003), (x + .11, .003), (x + .2, .132), (x + .09, .132)], .004, at=(0, 0, k * .963), plane='xy', mat='M_dark', bevel=0) for x in (-.5, -.22, .06, .34)]]
    o += [rbox(-.03, .03, .02, .05, -.96, .96, 'M_steel_dark', bevel=.004), *[hp.tube([(-.12, .045, z), (0, .1, z * .55), (.12, .045, 0)], .014, 'M_copper', 8, fillet=.05) for z in (-.42, .42)]]
    hp.group('SEGMENT', o)
    e = [hp.box((.24, .05, .24), at=(4, .025, 0), mat='M_steel_dark', bevel=.01), hp.cyl(.035, 1.0, at=(4, .52, 0), mat='M_paint_yellow', verts=14), hp.cyl(.037, .16, at=(4, .5, 0), mat='M_paint_dark', verts=14, bevel=.002), hp.box((.22, .03, .22), at=(4, 1.025, 0), mat='M_steel_dark', bevel=.008), hp.box((.24, .03, .24), at=(4, 1.215, 0), mat='M_paint_dark', bevel=.01), *[rod((4 + a * .095, 1.03, b * .095), (4 + a * .095, 1.21, b * .095), .008, 'M_steel', 6) for a in (-1, 1) for b in (-1, 1)],
         hp.box((.36, .3, .016), at=(4, .8, .045), mat='M_box_white', bevel=.004), hp.box((.36, .3, .016), at=(4, .8, -.045), mat='M_box_white', bevel=.004), *[hp.decal('lbl_voltage', (4, .8, k * .054), (0, 0, k), height=.24) for k in (-1, 1)], hp.tube([(4, .05, .03), (3.93, .07, .3), (3.8, .06, .6)], .02, 'M_rubber', 8, fillet=.1)]
    hp.group('END', e, pivot=(4, 0, 0)); hp.finish(samples=40, distance=.5, ground=0); hp.export('yard/live.glb')
kit.MY.update(M_ink=(.021, .013, .017), M_points=(.86, .4, .02), M_porcelain=(.62, .6, .52)); lever(); signal(); live()
