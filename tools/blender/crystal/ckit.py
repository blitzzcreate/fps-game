"""Crystal as pieces. A piece is a cube of salt, or a stair of them; everything the current has left is made of them, and the game moves every piece by itself (src/convoy/crystalart.js): it grows out of its middle and it falls on its own.
The game finds them by their uv: u = (number of the piece in its node + .5) / 8192, v = when it comes (0 first, 1 last). All faces are quads, hard-edged; the material (ctx.render.crystal) wants nothing but normals."""
import os, sys; HERE_ = os.path.dirname(os.path.abspath(__file__)); [sys.path.insert(0, os.path.join(HERE_, d)) for d in ('..', '../barge')]
from bkit import *
M = 'M_cr_salt'; FACES = [((-1, 0, 0), (0, 4, 6, 2)), ((1, 0, 0), (1, 3, 7, 5)), ((0, -1, 0), (0, 1, 5, 4)), ((0, 1, 0), (2, 6, 7, 3)), ((0, 0, -1), (0, 2, 3, 1)), ((0, 0, 1), (4, 5, 7, 6))]
ONE = Matrix.Identity(3)
def turned(rx=0, ry=0, rz=0): return (Matrix.Rotation(math.radians(ry), 3, 'Y') @ Matrix.Rotation(math.radians(rx), 3, 'X') @ Matrix.Rotation(math.radians(rz), 3, 'Z'))
def near(r, k): return turned(r.uniform(-k, k), r.uniform(-k, k), r.uniform(-k, k))

class Cube:
    """c: middle, h: half edges, R: 3x3. at: when it comes. hop: its upper side sinks in a step, as salt grows. own: False puts it into the piece before it. sunk: it stands in something, its underside is not drawn."""
    def __init__(s, c, h, R=ONE, at=0.0, hop=0, own=True, sunk=False): s.c, s.h, s.R, s.at, s.hop, s.own, s.sunk = V(c), V(h), R, at, hop, own, sunk; s.I = R.transposed()
    def corner(s, i): return s.c + s.R @ V((s.h.x if i & 1 else -s.h.x, s.h.y if i & 2 else -s.h.y, s.h.z if i & 4 else -s.h.z))
    def holds(s, p, m=.002): q = s.I @ (p - s.c); return abs(q.x) < s.h.x - m and abs(q.y) < s.h.y - m and abs(q.z) < s.h.z - m
    def size(s): return max(s.h)

def emit(y, cubes, floor=None, cull=True, mat=M):
    """Adds the cubes to a Yard and leaves out the faces that nobody can see: those inside others, and what lies on the floor. Returns triangles."""
    n = -1; tris = 0; grid = {}; big = max((c.h.length for c in cubes), default=.1) * 2
    key = lambda p: (math.floor(p.x / big), math.floor(p.y / big), math.floor(p.z / big)); [grid.setdefault(key(c.c), []).append(c) for c in cubes]
    def around(p): a, b, c = key(p); return [q for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) for q in grid.get((a + i, b + j, c + k), ())]
    for c in cubes:
        if c.own or n < 0: n += 1
        P = [c.corner(i) for i in range(8)]; uv = ((n + .5) / 8192, min(.999, max(0, c.at))); others = [q for q in around(c.c) if q is not c] if cull else []
        for nn, f in FACES:
            q = [P[i] for i in f]; d = c.R @ V(nn)
            if c.sunk and nn[1] == -1: continue
            if floor is not None and max(v.y for v in q) < floor + .004 and d.y < 0: continue
            if cull:
                S = [q[0].lerp(q[1], a).lerp(q[3].lerp(q[2], a), b) for a in (.06, .5, .94) for b in (.06, .5, .94)]
                if all((floor is not None and s.y < floor + .002) or any(o.holds(s) for o in others) for s in S): continue
            if c.hop and nn[1] == 1:   # a frame, a step down, a floor
                m = sum(q, V()) / 4; w = [v.lerp(m, .34) for v in q]; low = [v - d * min(c.h.y * .5, c.size() * .28) for v in w]; F = [[q[i], q[(i + 1) % 4], w[(i + 1) % 4], w[i]] for i in range(4)] + [[w[i], w[(i + 1) % 4], low[(i + 1) % 4], low[i]] for i in range(4)] + [low]
            else: F = [q]
            for g in F: y.add(mat, g, [[0, 1, 2, 3]], None, None, [[uv] * 4]); tris += 2
    return tris, n + 1

def stair(r, p, n, s, at, k=22, steps=3, spread=.6):
    """A cluster on a surface at p that looks along n: one cube half sunk into it, smaller ones climbing away from it. One piece."""
    n = V(n).normalized(); u = n.orthogonal().normalized(); w = n.cross(u); B = Matrix((u, n, w)).transposed() @ turned(0, r.uniform(0, 90), 0) @ near(r, k); out = []; q = V(p) + n * s * .15; e = s
    steps = 1 if s < .021 else min(steps, 2) if s < .06 else steps
    for i in range(steps): h = V((e * r.uniform(.40, .55), e * r.uniform(.40, .6), e * r.uniform(.40, .55))); out.append(Cube(q, h, B, at, own=i == 0, sunk=i == 0)); q = q + B @ V((r.choice((-1, 1)) * h.x * r.uniform(.5, 1) * spread * 1.5, h.y * r.uniform(.5, 1.05), r.choice((-1, 1)) * h.z * r.uniform(.4, 1) * spread * 1.5)); e *= r.uniform(.5, .72)
    return out
def finish(): hp.finish(ao=False, uv=False)
