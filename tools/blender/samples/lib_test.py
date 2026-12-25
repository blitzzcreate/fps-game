import hp_lib as hp
hp.reset()
o = []
o += [hp.box((2.44, 2.3, 3.0), at=(0, 1.3, 0), mat='M_paint_orange', bevel=.03, grid=.6)]
for z in (-1.5, 1.5): o += [hp.box((2.6, .16, .16), at=(0, y, z), mat='M_paint_dark', bevel=.02) for y in (.1, 2.5)] + [hp.box((.16, 2.5, .16), at=(x, 1.3, z), mat='M_paint_dark', bevel=.02) for x in (-1.24, 1.24)]
o += hp.grille((.9, .7), at=(-.5, 1.6, 1.53)); o += [hp.decal('meridian', (0, 2.1, 1.51), (0, 0, 1), height=.24), hp.decal('lbl_voltage', (.6, 1.5, 1.51), (0, 0, 1), height=.3), hp.decal('hazard', (0, .42, 1.51), (0, 0, 1), height=.18, width=2.2, uspan=(0, .5)), hp.decal('leak_rust_1', (-.5, .95, 1.512), (0, 0, 1), height=.7), hp.decal('num_04', (1.223, 1.4, 0), (1, 0, 0), height=1.2)]
o += [hp.tube([(1.3, .2, -1), (1.45, .2, -1), (1.45, 2.2, -1), (1.45, 2.2, .8), (1.3, 2.2, .8)], .05, mat='M_steel', fillet=.15)]; o += hp.piston((-1.5, .3, 1.2), (-1.5, 2.2, .2), .09); o += hp.bolt_line((-1.1, 2.505, 1.35), (1.1, 2.505, 1.35), 10)
o += hp.railing((-1.2, 2.45, -1.4), (-1.2, 2.45, 1.4)); o += [hp.cyl(.45, 1.1, at=(2.2, .55, .6), mat='M_paint_red', bevel=.03), hp.torus(.46, .03, at=(2.2, .75, .6), mat='M_steel'), hp.torus(.46, .03, at=(2.2, .35, .6), mat='M_steel')]
o += [hp.box((8, .2, 6), at=(0, -.1, 0), mat='M_tread', bevel=.02, grid=1), hp.box((1, .6, 1), at=(-2.6, .3, -.6), mat='M_steel_dark', bevel=.04), hp.sphere(.3, at=(-2.6, .9, -.6), mat='M_steel_clean'), hp.box((.5, .12, .05), at=(0, 2.75, 1.6), mat='M_glow_amber', bevel=.01)]
c = hp.box((1, 1, 1), at=(-2.7, .5, 1.6), mat='M_paint_yellow', bevel=.03); hp.cut(c, [hp.cyl(.3, 1.4, at=(-2.7, .5, 1.6), axis='z', bevel=0), hp.box((.3, .3, 1.4), at=(-2.4, .9, 1.6), bevel=0)]); o.append(c)
root = hp.group('lib_test', o); hp.empty('muzzle', at=(0, 2, 2), parent=root); hp.finish(); hp.export('/tmp/claude-0/s/617638317287/scratchpad/probe/lib_test.glb')
