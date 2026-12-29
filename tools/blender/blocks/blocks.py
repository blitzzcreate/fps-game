"""Blocks of clear ice and piles of them.  run.sh tools/blender/blocks/blocks.py [preview <dir>]   ->  convoy/blocks.glb
A block is only its skin, a box whose edges have melted round: what stands in it is drawn by its material (src/convoy/blockmat.js, bake.py). Origins: the middle of the collider; long side along x.
Nodes `block_<thing>` (1.6 x 1.4 x 1, extras thing, half, middle) and `stack_<name>` (2.8 x 2.8 x 2): empties with children ICE_* (each a block with its own extras, its origin in its own middle) and WOOD_* (the battens under them)."""
import json, os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE, d)) for d in ('..', '../barge')]
from bkit import *; HERE = os.path.dirname(os.path.abspath(__file__))
hp.reset(); SHOW = sys.argv[sys.argv.index('preview') + 1] if 'preview' in sys.argv else None; INFO = json.load(open(f'{HERE}/blocks_things.json')); NONE = 15; ICE, BAT = 'M_bl_ice', 'M_b_wood'; small = [k for k, v in INFO.items() if v['dims'][0] < 2]
def skin(half, seed, r=.075):
    """Five faces (nobody sees the sixth), closed over their edges. Everything it has lost it has lost inwards."""
    R = random.Random(seed); hx = V(half); lines = [[-h, -h + r, 0, h - r, h] for h in half]; ix, P, F = {}, [], []; chip = {c: R.choice((1, 1, 1.35, 1.9)) for c in ((a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1))}
    def pt(k):
        if k not in ix:
            q = V([lines[a][k[a]] for a in range(3)]); o = tuple(1 if v > 0 else -1 for v in q); w = r * (chip[o] if sum(i in (0, 4) for i in k) == 3 else 1); inn = V([max(-h + w, min(h - w, v)) for h, v in zip(half, q)]); d = q - inn; p = inn + d.normalized() * w if d.length > 1e-6 else inn
            t = 1 - abs(p.y / half[1]); p.x *= 1 - (.014 * t + R.uniform(0, .010)) / half[0]; p.z *= 1 - (.014 * t + R.uniform(0, .010)) / half[2]; p.y -= R.uniform(0, .016) if p.y > 0 else 0; ix[k] = len(P); P.append(p)
        return ix[k]
    for ax in range(3):
        a1, a2 = [a for a in range(3) if a != ax]
        for end in (0, 4):
            if ax == 1 and end == 0: continue
            for i in range(4):
                for j in range(4):
                    q = []
                    for u, v in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): k = [0, 0, 0]; k[ax], k[a1], k[a2] = end, u, v; q.append(pt(tuple(k)))
                    n = (P[q[1]] - P[q[0]]).cross(P[q[2]] - P[q[0]]); F.append(q if n[ax] * (1 if end else -1) > 0 else q[::-1])
    return P, F
def block(name, thing, half, at=(0, 0, 0), parent=None, seed=1):
    y = Yard(seed); P, F = skin(half, seed); y.add(ICE, [p + V(at) for p in P], F); o = y.node(name, at, parent, dict(thing=INFO[thing]['cell'] if thing else NONE, half=[round(h, 4) for h in half], middle=[round(h, 4) for h in at])); o.data.shade_smooth(); return o
for i, n in enumerate(small): block(f'block_{n}', n, (.8, .7, .5), seed=20 + i)
block('block_none', None, (.8, .7, .5), seed=40)
def battens(name, rows, parent):
    y = Yard(7); [y.plank(x - .05, x + .05, h, h + .06, -.97, .97, 'M_b_wood*', 0, '') for h, xs in rows for x in xs]; y.node(name, (0, 0, 0), parent)
for i, n in enumerate(('legger', 'chair', 'axle')): e = hp.empty(f'stack_{n}'); block(f'ICE_{n}', n, (1.39, 1.365, .99), (0, .03, 0), e, 60 + i); battens(f'WOOD_{n}', [(-1.4, (-1.0, 0, 1.0))], e)
PILES = dict(a=('crate', 'wheel', 'fish', None, 'bucket', 'lamp', 'clock', 'safe'), b=('sacks', 'skitter', 'pot', 'bell', 'typer', 'fish', 'wheel', 'crate'), c=('safe', 'clock', 'bucket', 'sacks', 'skitter', 'pot', None, 'lamp'))
for k, (n, l) in enumerate(PILES.items()):
    e = hp.empty(f'stack_{n}'); R = random.Random(k + 5)
    for i, t in enumerate(l): a, b, c = i % 2, i // 4, (i // 2) % 2; block(f'ICE_{n}{i}', t, (.69 - R.uniform(0, .012), .665, .488), ((a - .5) * 1.402, -1.34 + .665 + 1.4 * b + (.0 if b == 0 else .005), (c - .5) * 1.0), e, 80 + 8 * k + i)
    battens(f'WOOD_{n}', [(-1.4, (-1.1, -.3, .3, 1.1)), (0, (-1.1, -.3, .3, 1.1))], e)
print('[blocks]', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == 'MESH'}); done('convoy/blocks.glb', ao=16, distance=.6, preview=f'{SHOW}/blocks.png' if SHOW else None)
