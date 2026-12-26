"""A whole land-train for the horizon: under 5k triangles, two materials (orange carries dark as its second colour).
Origin in the middle of the train on the ground, nose towards -Z, 283 m long. Run: tools/blender/run.sh tools/blender/heavy/far_hauler.py"""
import math, random
import hp_lib as hp, hv, parts as pt
from hv import *
WHITE, ORANGE, DARK = 'M_paint_white', 'M_paint_orange', 'M_paint_orange*'
hp.reset(31); k = Kit(31); q = random.Random(31); b = lambda m, s, c, **o: k.box(m, s, c, ch=0, **o)
def lat(a, c, w, n, y0, y1, x):                                                  # cheap lattice in the YZ plane
    for i in range(n): z0, z1 = lerp(a, c, i / n), lerp(a, c, (i + 1) / n); pt.bar(k, DARK, (x, y0, z0), (x, y1, (z0 + z1) / 2), w, w, caps=False); pt.bar(k, DARK, (x, y1, (z0 + z1) / 2), (x, y0, z1), w, w, caps=False)
def car(z1, L, W=14.0):
    """Common chassis: deck, girders and crawlers. Returns the centre z."""
    c = z1 - L / 2; b(DARK, (W, .8, L), (0, 6.6, c)); b(DARK, (W - 5, 3.2, L - 2), (0, 4.6, c), hide='t')
    for s in (-1, 1):
        b(WHITE, (.3, 1.0, L), (s * (W / 2 + .05), 6.7, c), hide='r' if s < 0 else 'l'); lat(z1 - 1, z1 - L + 1, .35, int(L / 7), 3.4, 6.2, s * (W / 2 - .9))
        for i in range(2 if L < 55 else 3):
            n = 2 if L < 55 else 3; zc = z1 - L * (i + .5) / n; l = L / n * .36
            with k.at((s * (W / 2 - 1.6), 0, zc), normal=(1, 0, 0)): k.prism(DARK, [(-l, 1.1), (-l * .8, .1), (l * .8, .1), (l, 1.1), (l * .78, 3.1), (-l * .78, 3.1)], -1.3, 1.3, ch=0, back=True)
    for z in (z1, z1 - L): b(ORANGE, (W, .5, .3), (0, 6.9, z))
    return c
z = 141.5; YD = 7.0
c = car(z, 46)                                                                   # cargo tail
for i, (x, dz, y, m) in enumerate([(-4.8, 14, 0, WHITE), (0, 14, 0, ORANGE), (0, 14, 1, WHITE), (4.8, 14, 0, DARK), (-4.8, -11, 0, ORANGE), (-4.8, -11, 1, WHITE), (4.8, -11, 0, WHITE), (4.8, -4.5, 0, ORANGE), (-1, 4, 0, DARK), (0, -18, 0, WHITE)]): b(m, (2.6, 2.7, 6.2), (x, YD + 1.35 + 2.7 * y, c + dz), hide='b')
b(DARK, (.6, 8, .6), (5.6, 11, z - 2)); z -= 49.5
c = car(z, 52)                                                                   # refinery
for x, dz, r, h in ((-3.6, 14, 2.5, 7), (2.4, 7.4, 2.2, 7), (-4, -1.2, 2.1, 6), (3.2, -8, 2.0, 9), (-2.4, -14, 1.8, 5)): k.lathe(WHITE, [(r, YD), (r, YD + h - .7), (r * .6, YD + h), (0, YD + h + .15)], (x, 0, c + dz), n=10); k.lathe(ORANGE, [(r + .08, YD + h * .55), (r + .08, YD + h * .68)], (x, 0, c + dz), n=10)
for x, y, a, e in ((5.4, 10.4, 12, -20), (-6.0, 10.2, 18, -20), (.6, 12.6, 14, -10)): pt.bar(k, DARK, (x, y, c + a), (x, y, c + e), .5, .4); [pt.bar(k, DARK, (x, YD, c + lerp(a, e, t)), (x, y, c + lerp(a, e, t)), .3, .3, caps=False) for t in (.1, .5, .9)]
b(DARK, (12.6, 3.6, .6), (0, YD + 1.8, c + 22)); b(WHITE, (3.6, 3, 3.2), (-1.6, YD + 1.5, c - 23.6), hide='b'); k.lathe(DARK, [(.5, YD), (.4, YD + 16)], (4.8, 0, c - 17), n=6, caps=True); k.emit('smoke', (4.8, YD + 16.4, c - 17), 'flare', scale=.7); z -= 55.5
c = car(z, 50)                                                                   # gantry car
for x, dz in ((-4.3, 2), (4.3, -4)): b(DARK, (4.2, 2.2, 12), (x, YD + 1.1, c + dz), hide='b'); b(WHITE, (3.8, .9, 11.4), (x, YD + 2.4, c + dz), hide='b')
for s in (-1, 1):
    for dz in (-1.6, 1.6): pt.bar(k, ORANGE, (s * 6.7, YD, c + 6 + dz), (s * 6.7, YD + 9, c + 6 + dz * .5), .7, .6, caps=False)
    b(DARK, (2.4, 5.4, 2.4), (s * 5.6, YD + 2.7, c - 20), hide='b'); b(ORANGE, (2.8, .5, 2.8), (s * 5.6, YD + 5.6, c - 20))
b(ORANGE, (17, 1.7, 2.2), (0, YD + 9.6, c + 6)); b(DARK, (2.6, 1.2, 2.8), (1.4, YD + 11, c + 6)); b(DARK, (.2, 5, .2), (1.4, YD + 6.4, c + 6), hide='tb'); b(WHITE, (2.4, 2.3, 4.4), (1.4, YD + 3.6, c + 6)); b(DARK, (13.6, 3.4, .6), (0, YD + 1.7, c - 24)); z -= 53.5
c = car(z, 64, 16)                                                               # gun deck
b(WHITE, (3, 3, 4.4), (5.7, YD + 1.5, c + 28), hide='b'); k.lathe(DARK, [(2.4, YD), (2.4, YD + .5), (1.4, YD + .6), (1.2, YD + 2.2), (0, YD + 2.4)], (-1.4, 0, c - 21), n=10); pt.bar(k, DARK, (-1.4, YD + 2.6, c - 18), (-1.4, YD + 3.6, c - 30), .8, .9); b(ORANGE, (1.8, 1.8, 2.8), (-6.8, YD + 1, c + 6), hide='b'); [b(DARK, (1.6, 2.2, 1.6), (5.6, YD + 1.1, c + d), hide='b') for d in (-24, -28)]
for i, (x, dz) in enumerate([(-2.4, 20), (5.9, 10.5), (-2.6, 7), (5.9, -3.5), (-2.6, -6), (5.8, -17)]): b(DARK, (2.8, 1.2, .8), (x, YD + .6, c + dz), hide='b')
for dz in (25, 6.6, -20.6): b(DARK, (.25, 7, .25), (8.3, YD + 3.4, c + dz), hide='b'); b(WHITE, (.4, .9, 2.2), (8.2, YD + 6.8, c + dz))
z -= 67.5; c = car(z, 56)                                                        # prime mover
prof = [(-6.2, YD), (6.2, YD), (6.2, 13.6), (4.9, 15.5), (-4.9, 15.5), (-6.2, 13.6)]
with k.at((0, 0, c + 1), normal=(0, 0, 1)): k.prism(WHITE, prof, -19, 19, ch=0, back=True)
for s in (-1, 1):
    b(ORANGE, (.25, .8, 37.6), (s * 6.25, 13.1, c + 1), hide='r' if s < 0 else 'l'); [b(DARK, (.3, 4.2, 4), (s * 6.25, 10.4, c + d), hide='r' if s < 0 else 'l') for d in (12.8, 8, 3.2)]; [b(DARK, (.4, 6.6, .4), (s * 6.4, 10.3, c + d)) for d in cuts(19.6, -17.8, 4.8)]
    with k.at((s * 3.5, 11.6, c + 20.05), normal=(0, 0, 1)): k.cyl(DARK, 1.9, .4, (0, 0, .1), 'z', 12, 0, hide='a')
    for dz in (12, 4): k.lathe(DARK, [(1.1, 15.4), (1.1, 21.2), (.95, 21.6), (.95, 24.5), (0, 24.3)], (s * 3.4, 0, c + dz), n=9); k.lathe(ORANGE, [(1.02, 22), (1.02, 23.2)], (s * 3.4, 0, c + dz), n=9); k.emit('smoke', (s * 3.4, 24.8, c + dz), f'{"r" if s > 0 else "l"}{dz}', scale=2.2)
k.lathe(WHITE, [(0, 0), (1.05, .7), (1.05, 12.3), (0, 13)], (0, 17.1, c + 1.5), axis='z', n=8); [b(DARK, (4.2, 1.2, 4.4), (s * 2.35, 16, c - 3.6), hide='b') for s in (-1, 1)]
b(WHITE, (6.2, 4.2, 7.4), (0, 17.4, c - 12.3), hide='tb')
with k.at((0, 0, c - 12.3), normal=(0, 0, 1)): k.prism(DARK, [(-3.8, 19.4), (3.8, 19.4), (4.3, 22.6), (-4.3, 22.6)], -4.2, 4.2, ch=0, back=True); k.prism(ORANGE, [(-4.6, 22.6), (4.6, 22.6), (4.4, 23.2), (-4.4, 23.2)], -4.7, 4.7, ch=0, back=True); k.prism(WHITE, [(-6.5, 19.4), (6.5, 19.4), (6.5, 20.4), (-6.5, 20.4)], -2, 1, ch=0, back=True)
pt.bar(k, WHITE, (0, 23, c - 11.2), (0, 29, c - 11.2), .5, .5); b(WHITE, (5.2, .25, .25), (0, 26.3, c - 11.2))
with k.at((0, 0, c), normal=(1, 0, 0)): k.prism(ORANGE, [(17.9, YD), (28, YD), (28, 8.3), (25.2, 11.5), (17.9, 11.5)], -5.8, 5.8, ch=0, back=True)
b(DARK, (8.8, 2.2, .3), (0, 9.9, c - 26.9), rot=(-41, 0, 0)); [k.cyl('M_paint_white', .8, .3, (s * 3.4, 9.9, c - 27.1), 'z', 8, 0) for s in (-1, 1)]; b(ORANGE, (14.6, 1.6, 1), (0, 6.1, c - 28.5))
for s in (-1, 1):                                                                # plough
    with k.flip('x', s < 0):
        R = [[V((x, y, c + zz)) for x, zz in ((0, a), (9.6, a + 11.4))] for y, a in ((.15, -41.6), (1.2, -39.9), (2.8, -39.2), (4.4, -40.2), (5.9, -41.3))]; R[-1][1].y = 7.2; R[-2][1].y = 5.4; k.loft(ORANGE, R[1:], closed=False, flipn=True); k.loft(WHITE, R[:2], closed=False, flipn=True); k.loft(DARK, R, closed=False); pt.bar(k, DARK, (4.3, 3.5, c - 27.5), (4.3, 2.4, c - 34), .8, .9)
k.emit('dust', (9, .5, c - 31), 'r', scale=3); k.emit('dust', (-9, .5, c - 31), 'l', scale=3); k.emit('dust', (0, .5, 135), 'tail', scale=3.5)
root = k.node('far_hauler'); hv.finish('convoy/far_hauler.glb', ao=48, distance=6, ground=0)
