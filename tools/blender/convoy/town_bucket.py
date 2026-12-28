"""The ropeway's bucket.  run.sh tools/blender/convoy/town_bucket.py  ->  convoy/town_bucket.glb
Origin: the point of the cable that the grip holds. JOINT_tub tips about local X; `load` (the heaped salt) sits in it over a grating that is stood on when the tub is empty; `plate`: the release plate, amber; `plate_box`: its housing, folded away by src/convoy/ropes.js while somebody rides with their eyes at that height."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tkit, hp_lib as hp, math
from tkit import *
hp.reset(); s = TSet('bucket'); DROP, H, P_ = LAYOUT['bucket']['drop'], LAYOUT['bucket']['h'], -2.5; top = -DROP; mat, trim = 'M_t_slate', 'M_t_red2'
o = []; A, B, y0, y1 = .82, .6, top - H, top - .07; q = []; up = (0, 1, 0)   # tub: half widths at rim and floor
R4 = lambda a, y: [(-a, y, -a), (a, y, -a), (a, y, a), (-a, y, a)]
for a, b, ya, yb, g in ((B, A, y0, y1, 1), (B - .03, A - .03, y0 + .04, y1, -1)):
    lo, hi = R4(a, ya), R4(b, yb)
    for i in range(4): j = (i + 1) % 4; n = Vector(lo[i]) + Vector(lo[j]); q.append(([lo[i], lo[j], hi[j], hi[i]], (n.x * g, 0, n.z * g), 0))
    q.append((lo, (0, -g, 0)))
o.append(sheet(q, mat, 'tub'))
for g in (-1, 1): o += [rbox(-A - .03, A + .03, y1 - .07, y1 + .03, *sorted((g * (A - .04), g * (A + .03))), trim, .012), rbox(*sorted((g * (A - .04), g * (A + .03))), y1 - .07, y1 + .03, -A + .04, A - .04, trim, .012), hp.cyl(.09, .12, at=(g * (A + .03), P_, 0), axis='x', mat=IRON, verts=12, bevel=.01, seg=1)]
for g in (-1, 1):
    for t in (-.45, .45): o += [hp.strut((t * .78, y0 + .02, g * (B + .02)), (t, y1 - .06, g * (A + .01)), .06, .035, mat, 0), hp.strut((g * (B + .02), y0 + .02, t * .78), (g * (A + .01), y1 - .06, t), .035, .06, mat, 0)]
o += bolts([(g * (A - .1 - .24 * k), y1 - .02, e * (A + .032)) for g in (-1, 1) for k in range(3) for e in (-1,)], (0, 0, -1), .016, .01, IRON) + bolts([(g * (A - .1 - .24 * k), y1 - .02, A + .032) for g in (-1, 1) for k in range(3)], (0, 0, 1), .016, .01, IRON)
o += [bars([(-A + .03, A - .03, -A + .1 + .16 * i, -A + .125 + .16 * i) for i in range(10)] , top - .04, top - .008, IRON), bars([(x - .02, x + .02, -A + .03, A - .03) for x in (-.4, 0, .4)], top - .06, top - .03, IRON), rbox(-A + .06, A - .06, top - .3, top - .29, -A + .06, A - .06, 'M_y_soot', 0)]
j = s.node('JOINT_tub', o, (0, P_, 0)); kit.R.seed(3)
n = 6; X = [-A + .05 + (2 * A - .1) * i / n for i in range(n + 1)]; rr = random.Random(2); hgt = lambda x, z: top - .03 + (.18 * (1 - max(abs(x), abs(z)) / A) ** .8 + (rr.uniform(-.012, .012) if max(abs(x), abs(z)) < A - .1 else 0)); vs = [(x, hgt(x, z), z) for z in X for x in X]; s.node('load', [mesh(vs, [(k * (n + 1) + i, (k + 1) * (n + 1) + i, (k + 1) * (n + 1) + i + 1, k * (n + 1) + i + 1) for k in range(n) for i in range(n)], 'M_t_drum', sharp=60)], (0, top - .06, 0), parent=j)
# The hanger: a bail wide enough to stand in, the grip on top, the release gear in the middle.
Y = -.14; w = A + .1; h = [hp.tube([(-w, P_, 0), (-w, -.55, 0), (-.5, Y, 0), (.5, Y, 0), (w, -.55, 0), (w, P_, 0)], .042, trim, 8, fillet=.16)] + [hp.box((.05, .3, .2), at=(g * w, P_ + .02, 0), mat=IRON, bevel=.01, seg=1) for g in (-1, 1)]
h += [hp.box((.16, .13, .34), at=(0, .02, 0), mat=IRON, bevel=.02, seg=1), hp.cyl(.05, .12, at=(0, -.07, 0), mat=IRON, verts=10, bevel=0), hp.tube([(.06, Y - .02, .05), (.5, Y - .06, .05), (w - .02, -.62, .05), (w - .02, P_ + .2, .05)], .012, 'M_y_bright', 5)] + [hp.cyl(.055, .05, at=(g * .09, .05, z), axis='x', mat='M_y_bright', verts=10, bevel=0) for g in (-1, 1) for z in (-.1, .1)]
c = -.27; a = .2; k_ = [rbox(-a, a, c - .13, c - .11, -a, a, IRON, 0), rbox(-a, a, c + .11, c + .13, -a, a, IRON, 0), *[rbox(*sorted((x, x + g * -.03)), c - .11, c + .11, *sorted((z, z + e * -.03)), IRON, 0) for g, x in ((-1, -a), (1, a)) for e, z in ((-1, -a), (1, a))]]
k_.append(rbox(-a + .015, a - .015, c - .11, c + .11, -a + .015, a - .015, 'M_glow_amber', 0)); s.node('plate_box', k_, (0, Y, 0)); s.add(h); s.tag('plate', (0, -.3, 0)); s.export('convoy/town_bucket.glb', distance=1.2)
