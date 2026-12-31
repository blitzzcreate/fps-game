"""Loose steel of the Lodestar: crate_1, crate_2, chain, plate, anchor, and the heap at the foot of a coil.  run.sh tools/blender/scrap/scrap.py [--fast]   ->  convoy/scrap.glb
Every node fills the box of its collider in src/world/layout.js (SCRAP, HEAP), its middle at the origin, unturned. All in M_lodestar_steel; src/convoy/scrapart.js puts them on stage as one InstancedMesh a node, and lends each the light of the place it is at."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../lodestar'))
from lkit import *
hp.reset(); q = random.Random(12)
class Pieces(LSet):
    def split(s): return []
    def one(s, name, y0):
        """What has been added so far stands on y 0: it becomes a node with its middle at the origin."""
        o = s.big + s.little; s.big, s.little = [], []
        for k in o:
            for i, m in enumerate(k.data.materials):
                if m.name != PLATE: variant(k, CV[{'M_c_iron': 'black', 'M_c_rust': 'bare', 'M_lodestar_chain': 'bare', 'M_c_lead': 'grey', 'M_c_green': 'green'}.get(m.name, 'black')]); k.data.materials[i] = hp.mat(PLATE)
        s.node(name, hp.move(o, at=(0, -y0, 0)), (0, 0, 0), moved=True)
    def export(s, path, **k): have = {o.name for o, _, _ in s.nodes}; [bpy.data.objects.remove(o) for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name not in have]]; kit.refine = lambda *a, **k: None; kit.Set.export(s, path, 12, 1.2)
s = Pieces(None)
def crate(W, H, k, kind):
    h = W / 2
    if kind == 1:   # a steel case, ribbed, its corners cast
        s.add(sb(-h + .05, h - .05, .05, H - .05, -h + .05, h - .05, k, 0, .5)); s.add([sb(*[v for a in e for v in a], k, .012) for e in [((a, a + .11), (0, H), (b, b + .11)) for a in (-h, h - .11) for b in (-h, h - .11)] + [((-h, h), (v, v + .10), (b, b + .10)) for v in (0, H - .10) for b in (-h, h - .10)] + [((a, a + .10), (v, v + .10), (-h, h)) for v in (0, H - .10) for a in (-h, h - .10)]])
        for g in (-1, 1): s.add([sb(u - .03, u + .03, .1, H - .1, *sorted((g * (h - .05), g * (h - .012))), k) for u in (-.36, 0, .36)], [sb(*sorted((g * (h - .05), g * (h - .012))), .1, H - .1, u - .03, u + .03, k) for u in (-.36, 0, .36)])
        s.add([hp.torus(.09, .018, at=(a * (h - .22), H - .02, b * (h - .22)), axis='x', mat=IRON, seg=10, sides=4) for a in (-1, 1) for b in (-1, 1)], sb(-.34, .34, H - .06, H - .03, -.34, .34, 'bare', .01))
    else:   # a boiler's fire box: plate on angles, a door hanging off it, holes where tubes were
        s.add(sb(-h + .03, h - .03, .06, H - .03, -h + .03, h - .03, k, .06, .5), sb(-h, h, 0, .10, -h, h, 'black', .015), sb(-h, h, H - .14, H, -h, h, k, .03, .7)); P = Side('z', h - .03, 1); s.add([P.box(-.42 + .21 * i - .06, -.42 + .21 * i + .06, 0, .006, .86 + .19 * j - .06, .86 + .19 * j + .06, IRON) for i in range(5) for j in range(2)], pb(P, -.40, .40, 0, .03, .16, .70, 'bare', .012), pb(P, -.34, .30, .03, .055, .22, .64, 'black', .02))
        for t in np.linspace(-h + .12, h - .12, 8): s.add([hp.sphere(.026, at=(t, v, g * (h - .02)), mat=RUST, seg=5, rings=3) for v in (.17, H - .19) for g in (-1, 1)], [hp.sphere(.026, at=(g * (h - .02), v, t), mat=RUST, seg=5, rings=3) for v in (.17, H - .19) for g in (-1, 1)])
        s.add(ck.tube([(-.2, H - .05, .1), (-.2, H + .0, .1)], .14, RUST, 10), ck.tube([(h - .06, .8, -.3), (h, .8, -.3)], .12, RUST, 10))
crate(1.4, 1.4, 'teal', 1); s.one('crate_1', .7); crate(1.4, 1.4, 'lead', 2); s.one('crate_2', .7)
def pile(rx, rz, H, n, size, t):
    """Chain, let go of from above: loops laid over a core, link by link."""
    s.add(coat(kit.salt_heap(0, 0, 0, rx * .86, rz * .86, H * .82, n=11, mat=PLATE), 'bare')); a, out = 0, []
    for lay, k in ((0, .84), (1, .66), (2, .46), (3, .24)):
        m = 26 - 5 * lay; P = [(cos(tau * i / m + lay) * rx * k * (1 + .10 * sin(i * 2.1 + lay)), .05 + H * (.10 + .80 * (1 - k ** 1.4)) + .05 * sin(i * 1.7), sin(tau * i / m + lay) * rz * k * (1 + .12 * cos(i * 1.6))) for i in range(m + 1)]; s.add([links(p, r_, size, t, 0, 8, 4) for p, r_ in zip(P, P[1:])])
    s.add(links((rx * .2, H * .8, 0), (rx * .93, .06, rz * .4), size, t, -.04, 8, 4))
pile(.88, .60, .70, 60, .125, .028); s.one('chain', .35)
def hatch():
    """A cover from a hatch, on its edge: a skin on one side, ribs on the other, four lifting eyes."""
    s.add(sb(-1.1, 1.1, 0, 1.6, .045, .095, 'white', .006, .55), [sb(*e, *f, -.13, .05, 'white', .008) for e, f in (((-1.1, 1.1), (0, .07)), ((-1.1, 1.1), (1.53, 1.6)), ((-1.1, -1.03), (0, 1.6)), ((1.03, 1.1), (0, 1.6)))], [sb(u - .02, u + .02, .06, 1.54, -.12, .05, 'white') for u in (-.62, -.2, .2, .62)], sb(-1.04, 1.04, .77, .83, -.12, .05, 'white')); s.add([hp.torus(.085, .018, at=(a, b, .12), axis='y', mat=IRON, seg=10, sides=4) for a in (-.8, .8) for b in (.25, 1.35)], [sb(a - .16, a + .16, 0, .05, -.175, .175, 'black', .01) for a in (-.7, .7)], sb(-.5, .1, .95, 1.25, .096, .110, 'bare', .004))
hatch(); s.one('plate', .8)
def anchor():
    """The admiral's pattern, one of the two that were in use: shank, ring, stock, arms with their palms, on a shoe."""
    s.add(coat(hp.prism([(-.07, .12), (.07, .12), (.055, 1.62), (-.055, 1.62)], .12, mat=PLATE, plane='xy', bevel=.02, seg=1), 'black'), hp.torus(.13, .028, at=(0, 1.75, 0), axis='z', mat=IRON, seg=16, sides=6), ck.tube([(0, 1.42, -.40), (0, 1.42, .40)], .035, IRON, 8, caps=True), [hp.sphere(.06, at=(0, 1.42, z), mat=IRON, seg=8, rings=6) for z in (-.37, .37)])
    P = [(.84 * sin(t) * 1.02, .10 + .72 * (1 - cos(t))) for t in np.linspace(-1.12, 1.12, 13)]; T_ = lambda i: .11 - .055 * abs(i - 6) / 6; s.add([coat(bar((*P[i], 0), (*P[i + 1], 0), .11, 2 * T_(i + .5), PLATE, grid=3), 'black') for i in range(12)])
    for g in (-1, 1): x, y = P[-1 if g > 0 else 0]; s.add(coat(mesh([(x - g * .16, y - .22, 0), (x - g * .10, y - .10, .19), (x - g * .02, y + .13, .10), (x + g * .02, y + .22, 0), (x - g * .02, y + .13, -.10), (x - g * .10, y - .10, -.19), (x - g * .05, y - .16, 0), (x + g * .05, y + .0, 0)], [(0, 1, 2, 3, 4, 5), (1, 0, 7), (2, 1, 7), (3, 2, 7), (4, 3, 7), (5, 4, 7), (0, 5, 7)], PLATE, fix=True), 'black'))
    s.add(sb(-.34, .34, 0, .12, -.26, .26, 'bare', .012), sb(-.62, -.5, 0, .22, -.2, .2, 'bare', .01), sb(.5, .62, 0, .22, -.2, .2, 'bare', .01), links((.02, 1.66, .02), (.62, .05, .30), .10, .02, -.10, 8, 4))
anchor(); s.one('anchor', .95)
def heap():
    """Whatever a coil has had in its hand: sheets on edge, joists, pipe, chain through all of it. It is cover: no hole one could shoot through under the height of a chest."""
    X_, Y_, Z_ = 1.3, 1.1, 1.0; r = random.Random(4); s.add(coat(kit.salt_heap(0, 0, 0, 1.24, .95, .98, n=13, rough=.22, mat=PLATE), 'bare'), sb(-1.02, 1.02, 0, .62, -.74, .74, 'bare'))
    for x, z, w, hh, ry, rx, k in ((-.62, .74, 1.2, .95, 8, -14, 'teal'), (.60, .78, 1.15, .86, -10, -16, 'white'), (-.55, -.76, 1.25, .90, 172, -15, 'ship'), (.66, -.72, 1.1, .98, 187, -13, 'oxide'), (-1.10, .02, 1.3, .86, 262, -14, 'lead'), (1.10, .06, 1.35, .92, 84, -14, 'bare'), (.05, .20, 1.1, .8, 40, -42, 'hold')): o = [sb(-w / 2, w / 2, 0, hh, -.02, .02, k, .004, .5), sb(-w / 2, w / 2, 0, .05, -.07, .02, k), sb(-w * .2 - .02, -w * .2 + .02, 0, hh, -.07, 0, k), sb(w * .25 - .02, w * .25 + .02, 0, hh, -.07, 0, k)]; s.add(hp.move(o, at=(x, .0 if rx > -40 else .42, z), rot=(rx, ry, 0)))
    for a, b in (((-1.15, .30, .5), (.9, .98, -.3)), ((-.8, .95, -.5), (1.18, .35, .62)), ((-.2, 1.04, .75), (.35, .55, -.9))): s.add(coat(ibar(a, b, .14, .12, PLATE), 'bare'))
    for a, b in (((-1.2, .16, -.62), (.7, .86, .42)), ((.1, .3, .93), (1.2, .74, -.55))): s.add(ck.tube([a, b], .055, RUST, 8, caps=True))
    s.add(hp.torus(.26, .05, at=(-.35, .92, .1), rot=(24, 0, 14), axis='y', mat=IRON, seg=16, sides=6), links((-1.05, .62, .5), (.0, 1.0, .25), .11, .024, .05, 8, 4), links((0, 1.0, .25), (1.0, .55, .72), .11, .024, .05, 8, 4)); junk(s, -1.0, 1.0, .62, 1.05, -.7, .7, r, 10, .8)
heap()
for o in s.big + s.little:   # nothing leaves its box
    for v in o.data.vertices: g = hp.CI @ v.co; v.co = hp.P((max(-1.32, min(1.32, g.x)), max(0, min(1.14, g.y)), max(-1.02, min(1.02, g.z))))
s.one('heap', .55)
s.export('convoy/scrap.glb')
