"""The pillars of salt: every robot that current can take, as it stood when it took it.   node tools/blender/crystal/decode.mjs <robots.json> <types>; see model.py, which runs all of it.
A figure is the robot's own mesh, posed, and then grown over with cubes: each limb is covered by one box, and the box that gains most by it is cut in two until there are enough (that is why it still reads as what it was). Round its feet the crystal has climbed into a stump that fills what is solid of it (0.8 x 1.5 x 0.8, VOLT.tall).
Two poses a type: <type>_1, <type>_2. At most 600 triangles each."""
import json; import numpy as np
from ckit import *
TALL, HALF, TRIS = 1.5, .4, 600
SKIP = {'keeper': ('magnet', 'field', 'pole_l', 'pole_r', *(f'catch_{i}' for i in range(1, 6))), 'brasshand': ('spike',), 'jumper': ('jaw', 'web', *(f'lead_{i}' for i in range(1, 9))), 'condenser': ('fill',), 'bulwark': ('shield',), 'adjuster': ('block',), 'rigger': ('clip', 'cord'), 'lineman': ('trolley',), 'diver': ('float', 'hose_1', 'hose_2', 'hose_3', 'hose_4', 'hose_5'), 'registrar': ('ledger', 'leaf'), 'hewer': ('lug_l', 'lug_lt', 'lug_r', 'lug_rt')}
HEAVY = ('bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser', 'mason', 'keeper')
# Turns in degrees round the axes of the room (x: + brings what hangs down forward, z: + brings it to the right), about the joint, hips first.
STRUCK = dict(spine=(-10, 6, 3), chest=(-8, 4, 0), head=(-26, -14, 8), upperarm_l=(118, 0, -34), forearm_l=(38, 0, 12), upperarm_r=(36, 0, 48), forearm_r=(58, 0, -20), thigh_l=(12, 0, -5), shin_l=(-22, 0, 0), thigh_r=(-10, 0, 6))
BENT = dict(pelvis=(8, 0, 0), spine=(20, -12, 0), chest=(14, -14, 0), head=(18, 18, -8), upperarm_l=(66, 0, -14), forearm_l=(50, 0, 16), upperarm_r=(-28, 0, 26), forearm_r=(18, 0, 0), thigh_l=(26, 0, -4), shin_l=(-40, 0, 0), thigh_r=(-6, 0, 5), shin_r=(-14, 0, 0))
STIFF = dict(spine=(-5, 5, 0), head=(-18, 16, 0), upperarm_l=(58, 0, -20), forearm_l=(30, 0, 0), upperarm_r=(26, 0, 14)); STOOP = dict(spine=(13, -8, 0), chest=(8, -8, 0), head=(16, 14, 0), upperarm_l=(20, 0, -18), upperarm_r=(58, 0, 12), forearm_r=(24, 0, 0))
REAR = dict(body=(52, 8, 5), head=(-18, 0, 0), femur_fl=(24, 0, -22), femur_fr=(10, 0, 26), tibia_fr=(26, 0, 0)); LEAP = dict(body=(26, -14, -13), head=(16, 0, 0), femur_fl=(38, 0, -10), femur_br=(-18, 0, 16))
TILT = dict(body=(9, 0, 7), turret=(-14, 24, 0)); SAG = dict(body=(-7, 0, -6), turret=(12, -20, 5))
BUILD = {**{t: (STRUCK, BENT, 0) for t in ('drudge', 'stoker', 'pointsman', 'lineman', 'usher', 'shotfirer', 'rigger', 'packer', 'jumper', 'brasshand')}, **{t: (STIFF, STOOP, 0) for t in ('bulwark', 'bailiff', 'registrar', 'adjuster', 'diver', 'sealer', 'mason', 'verger', 'keeper')},
         'skitter': (REAR, LEAP, .72), 'wasp': (dict(body=(-24, 0, 16)), dict(body=(20, 30, -12)), 1.22), 'mender': (dict(body=(-14, 0, 12)), dict(body=(16, 0, -14)), 1.24), 'legger': (dict(body=(-12, 0, 8), head=(-14, 0, 0), femur_fl=(26, 0, -8)), dict(body=(12, 0, -8), head=(14, 16, 0)), 0), 'lancer': (TILT, SAG, 0), 'thumper': (TILT, SAG, .46), 'coupler': (dict(body=(-8, 0, 5), head=(-16, 12, 0)), dict(body=(8, 0, -5), head=(12, -12, 0)), 0), 'condenser': (dict(body=(-9, 0, 6), head=(-20, 14, 0), rod=(34, 0, 10)), dict(body=(9, 10, -7), head=(16, -16, 0), rod=(-20, 0, 24)), 0), 'hewer': (dict(turret=(0, 16, 0), boom=(-14, 0, 0)), dict(turret=(0, -20, 0), boom=(10, 0, 0)), 0)}

def posed(nodes, pose, skip):
    """{node: points in the frame of the robot}, after the pose."""
    kids = {}; W = []; [kids.setdefault(n['parent'], []).append(i) for i, n in enumerate(nodes)]
    for n in nodes: m = np.array(n['m']).reshape(4, 4).T; W.append(W[n['parent']] @ m if n['parent'] >= 0 else m)
    P = [(np.c_[np.array(n['p']).reshape(-1, 3), np.ones(len(n['p']) // 3)] @ w.T)[:, :3] for n, w in zip(nodes, W)]; piv = [w[:3, 3].copy() for w in W]
    out = lambda i: [i] + [j for k in kids.get(i, []) for j in out(k)]
    for i, n in enumerate(nodes):
        if n['name'] not in pose: continue
        R = np.array(turned(*pose[n['name']])); o = piv[i].copy()
        for j in out(i): P[j] = (P[j] - o) @ R.T + o; piv[j] = R @ (piv[j] - o) + o
    gone = {j for i, n in enumerate(nodes) if n['name'] in skip for j in out(i)}; return {n['name']: P[i] for i, n in enumerate(nodes) if len(P[i]) and i not in gone}

class Part:
    """Points in the frame of their own main axes, with the box round them."""
    def __init__(s, p, R=None, main=True):
        if R is None:
            q = p - p.mean(0); _, vec = np.linalg.eigh(q.T @ q); a = vec[:, 2]; a = a * (1 if a[1] >= 0 else -1); up = np.array((0, 1., 0)); x = np.cross(a, (0, 0, 1.) if abs(a[2]) < .9 else (1., 0, 0)); x /= np.linalg.norm(x); R = np.stack((x, a, np.cross(x, a)), 1)
            lean = np.degrees(np.arccos(min(1, max(np.abs(a)))));
            if lean < 9 or not main: R = np.eye(3)
        s.R, s.p = R, p; s.q = p @ R; s.fit()
    def fit(s): k = 1.5 if len(s.q) > 60 else 0; s.lo, s.hi = np.percentile(s.q, k, 0), np.percentile(s.q, 100 - k, 0); s.h = np.maximum((s.hi - s.lo) / 2 + .008, .024); s.vol = float(np.prod(s.h))
    def cut(s):
        """The best place to cut it: (what that saves, halves)."""
        if hasattr(s, 'best'): return s.best
        s.best = (0, None)
        for a in range(3):
            L = s.hi[a] - s.lo[a]
            if L < .10: continue
            for t in (.25, .4, .5, .6, .75):
                w = s.lo[a] + L * t; m = s.q[:, a] < w
                if m.sum() < 8 or (~m).sum() < 8: continue
                A, B = Part(s.p[m], s.R), Part(s.p[~m], s.R); g = s.vol - A.vol - B.vol
                if g > s.best[0]: s.best = (g, (A, B))
        return s.best

def cover(parts, n):
    L = [Part(p, main=not k.startswith(('body', 'chest', 'pelvis', 'spine', 'turret', 'track', 'tank', 'head'))) for k, p in parts.items() if len(p) >= 8]; L.sort(key=lambda q: -q.vol); L = L[:n]
    while len(L) < n:
        i = max(range(len(L)), key=lambda k: L[k].cut()[0]); g, two = L[i].cut()
        if two is None or g < 2e-5: break
        L[i:i + 1] = two
    return L

def figure(y, name, nodes, pose, lift, skip, heavy, seed):
    r = random.Random(seed); parts = posed(nodes, pose, skip); every = np.concatenate(list(parts.values())); low = np.percentile(every[:, 1], .3); mid = every[(every[:, 1] < low + .9)] if not lift else every
    for k in parts: parts[k] = parts[k] - (np.median(every[:, 0]), low - lift + (0 if lift else .07), np.median(every[:, 2]) if name.startswith(('hewer', 'coupler', 'legger', 'condenser')) else 0)
    top = max(np.percentile(p[:, 1], 99) for p in parts.values()); n = 58 if heavy else 50
    while True:
        r.seed(seed); C = []
        for q in cover(parts, n):
            c = q.R @ ((q.lo + q.hi) / 2); k = r.uniform(.004, .016); R = Matrix(q.R.tolist()); R = R if R.determinant() > 0 else R @ Matrix.Diagonal((1, 1, -1)); C.append(Cube(c.tolist(), (q.h + k).tolist(), R @ near(r, 2.5), 0))
        body = list(C)
        # the stump: a stair of blocks that has climbed the legs, highest where the thing stands in it, and never higher than what it carries
        w = HALF * (1.12 if heavy else 1); high = .98 if lift > .7 else 1.24 if name.startswith(('lancer', 'legger')) else .72 if not heavy else .84; C.append(Cube((r.uniform(-.03, .03), high * .46, r.uniform(-.03, .03)), (w * .46, high * .46, w * .50), turned(0, r.uniform(-14, 14), 0), 0))
        for m, a0, d, lo, hi, e0, e1 in ((5, .4, .50, .60, .92, .12, .17), (8, 0, .82, .20, .56, .10, .17), (6, .3, 1.12, .07, .20, .05, .10)):
            for i in range(m): a = TAU * i / m + a0 + r.uniform(-.2, .2); h = high * r.uniform(lo, hi); e = r.uniform(e0, e1); t = 24 if m == 6 else 3; C.append(Cube((math.cos(a) * w * d, h * .5 - .01, math.sin(a) * w * d), (e, h * .5 + .01, e * r.uniform(.8, 1.25)), turned(r.uniform(-t, t), r.uniform(-20, 20) + (45 if i % 4 == 2 else 0), r.uniform(-t, t)), 0))
        # crystals of its own on what juts out: shoulders, elbows, the crown of it
        for q in r.sample(body, 6): s = r.choice((-1, 1)); p = q.c + q.R @ V((q.h.x * s, q.h.y * r.uniform(-.2, .9), q.h.z * r.choice((-1, 1)))); e = r.uniform(.028, .055); C.append(Cube(p, (e, e * r.uniform(1, 1.5), e), near(r, 35), 0))
        for c in C: c.at = min(1, max(0, c.c.y / top)) * .85 + r.uniform(0, .13)
        C.sort(key=lambda c: c.at); z = Yard(1); t, k = emit(z, C, 0)
        if t <= TRIS: break
        n -= 2
    emit(y, C, 0); y.node(name); print(f'  {name}: {t} triangles, {k} pieces, {top:.2f} m'); return C

def make(robots, only=None):
    y = Yard(5)
    for i, (t, (a, b, lift)) in enumerate(BUILD.items()):
        if only and t not in only: continue
        nodes, skip = robots[t], SKIP.get(t, ())
        for k, pose in enumerate((a, b)): figure(y, f'{t}_{k + 1}', nodes, pose, lift, skip, t in HEAVY, 100 + i * 7 + k)
    # what fixed nobody (the Charge's own, and whatever has no outline): a stand of crystal, taller than it is wide
    for k in range(3):
        r = random.Random(900 + k); C = [Cube((0, .66, 0), (.27, .70, .27), near(r, 4), 0, hop=1)]
        for i in range(17): a = r.uniform(0, TAU); q = r.uniform(.12, .36); e = r.uniform(.09, .17); h = (1.45 - q * 2.1) * r.uniform(.5, 1); C.append(Cube((math.cos(a) * q, h * .5, math.sin(a) * q), (e, h * .5 + .02, e * r.uniform(.8, 1.2)), turned(r.uniform(-12, 12), r.uniform(0, 90), r.uniform(-12, 12)), 0, hop=i % 4 == 0))
        for i in range(8): a = r.uniform(0, TAU); e = r.uniform(.05, .11); C.append(Cube((math.cos(a) * .46, e * .5, math.sin(a) * .46), (e, e, e), near(r, 40), 0))
        for c in C: c.at = min(1, c.c.y / 1.4) * .85 + r.uniform(0, .13)
        C.sort(key=lambda c: c.at); print(f'  none_{k + 1}:', emit(y, C, 0)); y.node(f'none_{k + 1}')
if __name__ == '__main__':
    src, out = sys.argv[1], sys.argv[2]; only = sys.argv[3].split(',') if len(sys.argv) > 3 else None; hp.reset(); make(json.load(open(src)), only); finish(); hp.export(out)
