"""Hardware catalogue for the heavy vehicles: steelwork, pipes, rails, ladders, lamps, fans, louvres, doors, wheels.

Every function draws into a Kit `k` in its current frame. Wall parts lie in the local XY plane and face +Z."""
import math, random
import hv
from hv import V, Matrix, TAU, lerp, along, frame, euler, arc, cuts

# ── steelwork
def ibeam(k, mat, a, b, w=.2, h=.3, t=.025, up=(0, 1, 0), caps=True, g=0.0):
    a, b = V(a), V(b); w2, h2, t2 = w / 2, h / 2, t * .7 / 2; p = [(-w2, -h2), (w2, -h2), (w2, -h2 + t), (t2, -h2 + t), (t2, h2 - t), (w2, h2 - t), (w2, h2), (-w2, h2), (-w2, h2 - t), (-t2, h2 - t), (-t2, -h2 + t), (-w2, -h2 + t)]
    with k.at(mat=along(a, b, up)): k.prism(mat, p, 0, (b - a).length, ch=0, back=caps, front=caps, g=g)
def channel(k, mat, a, b, w=.12, h=.24, t=.02, up=(0, 1, 0), side=1, g=0.0):
    """C section; the open side faces side * local x."""
    a, b = V(a), V(b); s = side; p = [(0, -h / 2), (s * w, -h / 2), (s * w, -h / 2 + t), (s * t, -h / 2 + t), (s * t, h / 2 - t), (s * w, h / 2 - t), (s * w, h / 2), (0, h / 2)]
    with k.at(mat=along(a, b, up)): k.prism(mat, p, 0, (b - a).length, ch=0, back=True, g=g)
def bar(k, mat, a, b, w=.08, h=.08, ch=0.0, up=(0, 1, 0), caps=True, g=0.0):
    a, b = V(a), V(b); L = (b - a).length
    with k.at(mat=along(a, b, up)): k.box(mat, (w, h, L), (0, 0, L / 2), ch=ch, hide='' if caps else 'kf', g=g)
def rod(k, mat, a, b, r=.04, n=10, caps=True, g=0.0): k.tube(mat, [a, b], r, n, caps=caps, g=g)
def gusset(k, mat, o, a, b, t=.03):
    """Triangular plate with its right angle at o, corners at a and b."""
    o, a, b = V(o), V(a), V(b); n = (a - o).cross(b - o).normalized() * t / 2; P = [o - n, a - n, b - n, o + n, a + n, b + n]; k.add(mat, P, [[2, 1, 0], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [0, 0, 0, 1, 0])
def truss(k, mat, a, b, w=.6, h=.6, chord=.05, web=.03, bays=6, up=(0, 1, 0), n=6, taper=1.0, web_n=4):
    """Four-chord lattice boom from a to b."""
    a, b = V(a), V(b); L = (b - a).length
    with k.at(mat=along(a, b, up)):
        c = lambda i, t: (((-1, 1, 1, -1)[i]) * w / 2 * lerp(1, taper, t), ((-1, -1, 1, 1)[i]) * h / 2 * lerp(1, taper, t), t * L)
        for i in range(4): k.tube(mat, [c(i, 0), c(i, 1)], chord, n)
        for j in range(bays):
            t0, t1 = j / bays, (j + 1) / bays
            for i in range(4): m = (i + 1) % 4; p, q = (i, m) if (i + j) % 2 else (m, i); k.tube(mat, [c(p, t0), c(q, t1)], web, web_n, caps=False); k.tube(mat, [c(i, t1), c(m, t1)], web, web_n, caps=False)
def piston(k, a, b, r=.08, body=.55, mat='M_steel_dark', rodmat='M_steel_clean', hose=True, eyes=True):
    a, b = V(a), V(b); L = (b - a).length; B = L * body
    with k.at(mat=along(a, b)):
        n = 14 if r > .12 else 10; k.cyl(mat, r, B, (0, 0, B / 2), 'z', n, 0); k.cyl(mat, r * 1.18, r * .7, (0, 0, B - r * .3), 'z', n, .01); k.cyl(mat, r * 1.18, r * .5, (0, 0, r * .9), 'z', n, 0); k.cyl(rodmat, r * .55, L - B, (0, 0, B + (L - B) / 2), 'z', n - 2, 0, hide='ab')
        if eyes:
            for z in (0, L): k.cyl(mat, r * .95, r * 1.5, (0, 0, z), 'x', n, 0); k.cyl('M_steel_dark', r * .4, r * 2.1, (0, 0, z), 'x', 6, 0)
        if hose: k.tube('M_rubber', [(0, r * .9, B * .12), (0, r * 1.9, B * .16), (0, r * 1.7, B * .6), (0, r * .9, B * .86)], r * .2, 6, fillet=r, fn=3)
def padeye(k, mat, r=.09, t=.035, h=.12, hole=True):
    """Lifting lug on a surface facing +Z, plate in the local YZ plane."""
    with k.at((-t / 2, 0, 0), normal=(1, 0, 0), up=(0, 0, 1)): k.prism(mat, [(-r * 1.5, 0), (r * 1.5, 0)] + arc(0, h, r, 0, 180, 6), 0, t, ch=.006, back=True); hole and k.cyl('M_steel_dark', r * .45, t + .012, (0, h, t / 2), 'z', 10, 0)
def shackle(k, r=.07, t=.018, mat='M_steel'):
    k.tube(mat, [(-r, 0, 0), (-r, -r * 1.3, 0)] + [(a, b - r * 1.3, 0) for a, b in arc(0, 0, r, 180, 360, 6)] + [(r, 0, 0)], t, 6); k.cyl(mat, t * 1.1, r * 2.9, (0, 0, 0), 'x', 8, .004)
def chain(k, mat, a, b, r=.045, t=.011, sag=0.0):
    a, b = V(a), V(b); L = (b - a).length; n = max(2, round(L / (r * 2.3)))
    for i in range(n):
        s = (i + .5) / n; p = a.lerp(b, s) - V((0, 4 * sag * s * (1 - s), 0))
        with k.at(mat=Matrix.Translation(p) @ frame((0, 0, 0), b - a).to_4x4() @ Matrix.Rotation(i % 2 * math.pi / 2, 4, 'Z')): k.tube(mat, [(x, 0, y) for x, y in [(-r * .55, -r), (r * .55, -r), (r * .55, r), (-r * .55, r)]], t, 3, closed=True)

def k_shell(k, mat, c, r, angles, y0, y1, t=.02):
    """Curved sheet around a vertical axis at c, between heights y0 and y1."""
    pt_ = lambda a, q, y: (c[0] + q * math.cos(a), c[1] + y, c[2] + q * math.sin(a)); m = len(angles); P = [pt_(a, r, y) for y in (y0, y1) for a in angles] + [pt_(a, r - t, y) for y in (y0, y1) for a in angles]
    k.add(mat, P, [[i + 1, i, m + i, m + i + 1] for i in range(m - 1)] + [[i, i + 1, 2 * m + i + 1, 2 * m + i] for i in range(m - 1)] + [[m + i + 1, m + i, 3 * m + i, 3 * m + i + 1] for i in range(m - 1)] + [[0, 2 * m, 3 * m, m], [m - 1, 2 * m - 1, 4 * m - 1, 3 * m - 1]], [0.0] * (m - 1) + [1.0] * (2 * m - 2) + [1.0, 1.0])

# ── pipes and cables
def pipe(k, mat, pts, r=.08, n=10, fillet=None, flanges=(), clamps=(), fmat='M_steel_dark', g=0.0, fn=5):
    """Pipe run. flanges and clamps are distances along the path (negative counts from the end)."""
    path = hv.hp.fillet_path(pts, fillet if fillet is not None else r * 2.2, fn); k.tube(mat, path, r, n, g=g); seg = [(path[i + 1] - path[i]).length for i in range(len(path) - 1)]; T = sum(seg)
    def point(d):
        d = d if d >= 0 else T + d
        for i, l in enumerate(seg):
            if d <= l or i == len(seg) - 1: return path[i].lerp(path[i + 1], min(1, d / l)), path[i + 1] - path[i]
            d -= l
    for d in flanges:
        p, t = point(d)
        with k.at(mat=frame(p, t, (0, 1, 0) if abs(t.normalized().y) < .95 else (0, 0, 1))): c, m = (.006, 12) if r > .15 else (0, 10); k.cyl(fmat, r * 1.65, r * .34, (0, 0, -r * .19), 'z', m, c); k.cyl(fmat, r * 1.65, r * .34, (0, 0, r * .19), 'z', m, c); r > .06 and k.rivets('M_steel_dark', [(r * 1.38 * math.cos(q), r * 1.38 * math.sin(q), r * .36) for q in (TAU * i / 8 for i in range(8))], r * .16, r * .14)
    for d in clamps:
        p, t = point(d)
        with k.at(mat=frame(p, t, (0, 1, 0) if abs(t.normalized().y) < .95 else (0, 0, 1))): k.cyl(fmat, r * 1.14, r * .5, (0, 0, 0), 'z', n, 0)
    return k
def cables(k, pts, n=4, r=.018, spread=.05, mat='M_rubber', fillet=.12, seed=1, sides=5):
    """Loose bundle following a path."""
    q = random.Random(seed)
    for i in range(n):
        o = [V((q.uniform(-spread, spread), q.uniform(-spread, spread) * .6, q.uniform(-spread, spread))) for _ in pts]; k.tube(mat, [V(p) + o[j] for j, p in enumerate(pts)], r * q.uniform(.7, 1.25), sides, fillet=fillet, fn=3)
def sag(k, a, b, r=.02, s=.3, mat='M_rubber', n=10, sides=5):
    a, b = V(a), V(b); k.tube(mat, [a.lerp(b, t) - V((0, 4 * s * t * (1 - t), 0)) for t in (i / n for i in range(n + 1))], r, sides)
def valve(k, r=.13, mat='M_paint_red', stem=.12):
    """Hand wheel facing +Z."""
    k.cyl('M_steel', .016, stem, (0, 0, stem / 2), 'z', 6, 0); k.tube(mat, [(a, b, stem) for a, b in arc(0, 0, r, 0, 360, 14)[:-1]], .014, 5, closed=True); [k.box(mat, (r * 2, .018, .012), (0, 0, stem), ch=0, rot=(0, 0, q)) for q in (0, 60, 120)]
def gauge(k, r=.07):
    k.cyl('M_steel_dark', r, .05, (0, 0, .025), 'z', 14, .008); k.cyl('M_paint_white', r * .82, .004, (0, 0, .051), 'z', 14, 0, hide='a')
def cable_tray(k, a, b, w=.3, mat='M_steel_dark', n=5, up=(0, 1, 0), rungs=.6, seed=3):
    """Ladder tray with cables lying in it; local z of the path is along, open side towards `up`."""
    a, b = V(a), V(b); L = (b - a).length; q = random.Random(seed)
    with k.at(mat=along(a, b, up)):
        for s in (-1, 1): k.box(mat, (.012, .07, L), (s * w / 2, .035, L / 2), ch=0)
        for i in range(max(2, int(L / rungs))): k.box(mat, (w, .012, .04), (0, .006, (i + .5) * L / max(2, int(L / rungs))), ch=0, hide='lrb')
        for i in range(n): x = lerp(-w / 2 + .04, w / 2 - .04, (i + .5) / n); k.tube('M_rubber', [(x + q.uniform(-.02, .02), .03 + q.uniform(0, .02), t * L) for t in (0, .23, .5, .74, 1)], q.uniform(.012, .024), 5, caps=False)

# ── access
def railing(k, a, b, h=1.05, post=1.6, mat='M_paint_yellow', r=.024, mid=1, toe=True, posts=True, ends=True, sides=6):
    """Handrail along a floor line from a to b."""
    a, b = V(a), V(b); L = (b - a).length; n = max(1, round(L / post)); up = V((0, 1, 0)); d = (b - a) / L; k.tube(mat, [a + up * (h - r), b + up * (h - r)], r, sides + 2, caps=ends)
    for j in range(mid): y = h * (j + 1) / (mid + 1) + .03; k.tube(mat, [a + up * y, b + up * y], r * .75, sides, caps=False)
    if posts:
        for i in range(n + 1): p = a.lerp(b, i / n); k.tube(mat, [p, p + up * (h - r)], r, sides, caps=False); k.box(mat, (.11, .014, .11), p + up * .007, ch=0, hide='b')
    if toe: bar(k, mat, a + up * .065, b + up * .065, .01, .11, caps=False)
def ladder(k, a, b, w=.46, r=.02, step=.3, mat='M_paint_yellow', out=(0, 0, 1), cage=None, standoff=.16, brackets=2.0, sides=6):
    """Vertical ladder from a up to b, rungs across the wall, `out` points away from the wall. cage = height where hoops start."""
    a, b = V(a), V(b); out = V(out).normalized(); s = V((0, 1, 0)).cross(out) * (w / 2); L = (b - a).length; n = int(L / step); up = (b - a) / L
    for q in (-1, 1): k.tube(mat, [a + s * q, b + s * q], r, sides); [k.tube(mat, [a + s * q + up * t, a + s * q + up * t - out * standoff], r * .8, 4, caps=False) for t in cuts(.25, L - .25, brackets)]
    for i in range(n): p = a + up * (i + .6) * step; k.tube(mat, [p - s, p + s], r * .72, 5, caps=False)
    if cage is not None:
        R = w * .72; hoops = cuts(cage, L, .85); pt = lambda t, q: a + up * t + s.normalized() * R * math.sin(math.radians(q)) + out * (R * .35 + R * math.cos(math.radians(q)))
        for t in hoops: k.tube(mat, [pt(t, q) for q in range(-125, 126, 25)], r * .6, 4, caps=False)
        for q in (-100, -50, 0, 50, 100): k.tube(mat, [pt(hoops[0], q), pt(hoops[-1], q)], r * .5, 4, caps=False)
def stairs(k, a, b, w=.9, mat='M_paint_yellow', tread='M_walkway', rail=True, step=.22, rail_sides=(-1, 1)):
    """Open stair from a (bottom centre) to b (top centre)."""
    a, b = V(a), V(b); d = b - a; f = V((d.x, 0, d.z)).normalized(); s = V((0, 1, 0)).cross(f); n = max(2, round(d.y / step));
    for q in (-1, 1): bar(k, mat, a + s * q * w / 2, b + s * q * w / 2, .03, .2)
    for i in range(n):
        p = a.lerp(b, (i + .75) / n)
        with k.at(mat=frame(p, (0, 1, 0), f)): k.slab(tread, w, .26, .03, z=-.03, ch=.004)
    if rail:
        for q in rail_sides:
            o = s * q * w / 2; u = V((0, .95, 0)); k.tube(mat, [a + o + u, b + o + u], .022, 6); k.tube(mat, [a + o + u * .5, b + o + u * .5], .017, 5, caps=False); [k.tube(mat, [a.lerp(b, t) + o, a.lerp(b, t) + o + u], .02, 5, caps=False) for t in cuts(0, 1, 1.4 / d.length)]
def deck_grate(k, x0, x1, z0, z1, y, mat='M_walkway', frame_mat='M_steel_dark', t=.05, panel=1.2, along_z=True, support=True):
    """Walkway of framed grating panels with its top at y."""
    zs = cuts(z0, z1, panel) if along_z else [z0, z1]; xs = [x0, x1] if along_z else cuts(x0, x1, panel)
    for i in range(len(zs) - 1):
        for j in range(len(xs) - 1):
            with k.at(((xs[j] + xs[j + 1]) / 2, y - t, (zs[i] + zs[i + 1]) / 2), normal=(0, 1, 0), up=(0, 0, -1)): k.slab(mat, abs(xs[j + 1] - xs[j]) - .014, abs(zs[i + 1] - zs[i]) - .014, t, ch=.006, grid=.8)
    if support:
        for x in (x0 + .03, x1 - .03): bar(k, frame_mat, (x, y - t - .05, z0), (x, y - t - .05, z1), .05, .12)
        for z in zs: bar(k, frame_mat, (x0, y - t - .04, z), (x1, y - t - .04, z), .05, .08, caps=False)

# ── wall furniture
def framed(k, mat, w, h, fw=.06, t=.05, z=0.0, ch=.008):
    """Rectangular frame around an opening of w x h."""
    for sx in (-1, 1): k.box(mat, (fw, h + 2 * fw, t), (sx * (w + fw) / 2, 0, z + t / 2), ch=ch, hide='k')
    for sy in (-1, 1): k.box(mat, (w, fw, t), (0, sy * (h + fw) / 2, z + t / 2), ch=ch, hide='klr')
def holed(k, mat, W, H, R, z=0.0, n=32, g=0.0):
    """Flat rectangle with a round hole in the middle, facing +Z."""
    c = [(-W / 2, -H / 2, z), (W / 2, -H / 2, z), (W / 2, H / 2, z), (-W / 2, H / 2, z)]; P = c + [(R * math.cos(a), R * math.sin(a), z) for a in (TAU * i / n - TAU * 3 / 8 for i in range(n))]; q = n // 4; F = []
    for s in range(4):
        F.append([s, (s + 1) % 4, 4 + (s * q + q // 2) % n]); F += [[s if j < q // 2 else (s + 1) % 4, 4 + (s * q + j + 1) % n, 4 + s * q + j] for j in range(q)]
    k.add(mat, P, F, None, g)
def louvre(k, w, h, n=8, depth=.12, mat='M_steel_dark', fmat='M_paint_grey', back='M_steel_dark', angle=38, recess=0.0, fw=.06, t=.05, mullions=0, tilt=1, proud=False):
    """Louvred opening. The blades sit behind the frame face by `recess`; the back plane is dark because it is fully occluded. proud: a boxed louvre standing on the surface."""
    p = h / n; a = math.radians(angle); dz, dy = p * 1.25 * math.cos(a) * .5, p * 1.25 * math.sin(a) * .5; zc = t * .35 - recess - dz * .4
    if proud: t = 2 * dz + .05; zc = dz + .03; depth = .02
    framed(k, fmat, w, h, fw, t)
    for i in range(n):
        y = -h / 2 + p * (i + .5); lo, hi = (y - dy * tilt, zc + dz), (y + dy * tilt, zc - dz); k.quad(mat, (-w / 2, lo[0], lo[1]), (w / 2, lo[0], lo[1]), (w / 2, hi[0], hi[1]), (-w / 2, hi[0], hi[1])); k.quad(mat, (w / 2, lo[0], lo[1]), (-w / 2, lo[0], lo[1]), (-w / 2, lo[0] - .016 * tilt, lo[1] - .012), (w / 2, lo[0] - .016 * tilt, lo[1] - .012))
    k.quad(back, (-w / 2, -h / 2, zc - dz - depth), (w / 2, -h / 2, zc - dz - depth), (w / 2, h / 2, zc - dz - depth), (-w / 2, h / 2, zc - dz - depth), g=.6)
    for i in range(mullions): x = lerp(-w / 2, w / 2, (i + 1) / (mullions + 1)); k.box(fmat, (.05, h, t * .9), (x, 0, t * .45), ch=.006, hide='ktb')
def door(k, w=.9, h=2.0, mat='M_paint_grey', fmat='M_steel_dark', window=True, handle='wheel', t=.045, hinge=-1, ribs=True):
    """Watertight door: frame, leaf with rounded corners, dogs, hinges. Bottom centre at the local origin; proud by about t."""
    r = .12; oct_ = lambda W, H, q, y0=0: [(-W / 2 + q, y0), (W / 2 - q, y0), (W / 2, y0 + q), (W / 2, y0 + H - q), (W / 2 - q, y0 + H), (-W / 2 + q, y0 + H), (-W / 2, y0 + H - q), (-W / 2, y0 + q)]
    k.prism(fmat, oct_(w + .16, h + .16, r + .03, -.0), 0, t * .5, ch=.01); k.prism(mat, oct_(w, h, r, .08), t * .2, t, ch=.012)
    if ribs: k.box(mat, (w * .72, .05, .03), (0, h * .34, t + .012), ch=.008, hide='k'); k.box(mat, (w * .72, .05, .03), (0, h * .14, t + .012), ch=.008, hide='k')
    if window: k.cyl(fmat, .17, .03, (0, h * .76, t + .01), 'z', 16, .008, hide='a'); k.cyl('M_glass', .125, .008, (0, h * .76, t + .025), 'z', 16, 0, hide='a')
    for y in (h * .22, h * .5, h * .84): k.box(fmat, (.16, .07, .03), (hinge * (w / 2 + .01), y, t + .008), ch=.006, hide='k'); k.cyl(fmat, .02, .11, (hinge * (w / 2 + .05), y, t + .02), 'y', 8, .004)
    if handle == 'wheel':
        with k.at((-hinge * w * .2, h * .52, t)): valve(k, .1, 'M_steel', .07)
    else: k.tube('M_steel', [(-hinge * w * .36, h * .4, t), (-hinge * w * .36, h * .4, t + .05), (-hinge * w * .36, h * .62, t + .05), (-hinge * w * .36, h * .62, t)], .013, 6, fillet=.03, fn=2)
def hatch(k, w=.7, h=.7, mat='M_paint_grey', t=.03, bolts=8, handle=True, bmat='M_steel_dark', ch=.01):
    """Bolted inspection cover."""
    k.slab(mat, w, h, t, ch=ch); q = [(x * (w / 2 - .05), y * (h / 2 - .05), t) for x, y in ([(-1, -1), (1, -1), (1, 1), (-1, 1)] + ([(0, -1), (0, 1), (-1, 0), (1, 0)] if bolts > 4 else []))]; k.bolts(bmat, q, .016, .012, washer=False)
    if handle: k.tube(bmat, [(-.09, 0, t), (-.09, 0, t + .045), (.09, 0, t + .045), (.09, 0, t)], .01, 5, fillet=.025, fn=2)
def jbox(k, w=.4, h=.5, d=.16, mat='M_paint_grey', drops=2, label=None, L=.4):
    """Junction box with conduit tails."""
    k.box(mat, (w, h, d), (0, 0, d / 2), ch=.015, hide='k'); k.slab(mat, w * .86, h * .86, .014, z=d, ch=.006); k.cyl('M_steel_dark', .02, .03, (w * .33, 0, d + .02), 'z', 8, .004)
    for i in range(drops): x = lerp(-w * .3, w * .3, (i + .5) / drops); k.tube('M_steel', [(x, -h / 2, d * .5), (x, -h / 2 - L, d * .5)], .018, 6, caps=False); k.cyl('M_steel_dark', .028, .05, (x, -h / 2 - .02, d * .5), 'y', 6, 0)
    if label: k.decal(label, (0, h * .12, d + .014), h * .3)
def panel(k, mat, w, h, t=.02, x=0.0, y=0.0, z=0.0, ch=.008, pitch=0.0, rmat=None, r=.02, grid=0.0, inset_=.05, g=0.0, rh=None, bolts=False):
    """Riveted plate."""
    k.slab(mat, w, h, t, x, y, z, ch, grid, g, ring=.24 if min(w, h) > .7 else 0)
    if pitch: pts = rim_points(w - 2 * inset_, h - 2 * inset_, pitch, x, y, z + t); (k.bolts if bolts else k.rivets)(rmat or mat, pts, r, rh or r * .55, g=g)
def rim_points(w, h, pitch, x=0.0, y=0.0, z=0.0):
    out = []; nx, ny = max(1, round(w / pitch)), max(1, round(h / pitch)); out += [(x - w / 2 + w * i / nx, y + s * h / 2, z) for i in range(nx + 1) for s in (-1, 1)]; out += [(x + s * w / 2, y - h / 2 + h * j / ny, z) for j in range(1, ny) for s in (-1, 1)]; return out
def wall(k, x0, x1, y0, y1, mat, cols=2.0, rows=1.6, t=.02, gap=.012, holes=(), rivet=.32, r=.018, jitter=.18, thick=.012, alt=None, seed=5, z=0.0, grid=0.0, g=.12, rmat=None, merge=.25, xs=None, ys=None):
    """Riveted plating over a rectangle, split into uneven plates around holes [(x0, x1, y0, y1)]. alt(cx, cy) may return another material."""
    q = random.Random(seed); hx = sorted({x0, x1, *[h[i] for h in holes for i in (0, 1) if x0 < h[i] < x1]}); hy = sorted({y0, y1, *[h[i] for h in holes for i in (2, 3) if y0 < h[i] < y1]})
    if xs is None: xs = sorted({c for a, b in zip(hx, hx[1:]) for c in cuts(a, b, cols, jitter, q)})
    if ys is None: ys = sorted({c for a, b in zip(hy, hy[1:]) for c in cuts(a, b, rows, jitter * .6, q)})
    inside = lambda a, b, c, d: any(a < h[1] - 1e-4 and b > h[0] + 1e-4 and c < h[3] - 1e-4 and d > h[2] + 1e-4 for h in holes); done = set()
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            if (i, j) in done or inside(xs[i], xs[i + 1], ys[j], ys[j + 1]): continue
            i2 = i + 1
            if q.random() < merge and i + 2 < len(xs) and (i + 1, j) not in done and not inside(xs[i], xs[i + 2], ys[j], ys[j + 1]): i2 = i + 2; done.add((i + 1, j))
            w, h, cx, cy = xs[i2] - xs[i] - gap, ys[j + 1] - ys[j] - gap, (xs[i] + xs[i2]) / 2, (ys[j] + ys[j + 1]) / 2
            if w < .05 or h < .05: continue
            m = (alt and alt(cx, cy)) or mat; panel(k, m, w, h, t + q.uniform(0, thick), cx, cy, z, pitch=rivet if min(w, h) > .3 else 0, r=r, rmat=rmat or m, grid=grid, inset_=.045, g=q.uniform(0, g))
def corrugated(k, mat, w, h, pitch=.3, depth=.05, z=0.0, g=0.0, vertical=True, grid=1.6):
    """Trapezoidal sheet cladding."""
    n = max(1, round((w if vertical else h) / pitch)); p = (w if vertical else h) / n; L = h if vertical else w; o = -(w if vertical else h) / 2; prof = []
    for i in range(n): prof += [(o + p * i, 0), (o + p * (i + .18), depth), (o + p * (i + .5), depth), (o + p * (i + .68), 0)]
    prof.append((o + p * n, 0)); ts = cuts(-L / 2, L / 2, grid); f = (lambda a, d, t: (a, t, z + d)) if vertical else (lambda a, d, t: (t, a, z + d)); P = [f(a, d, t) for t in ts for a, d in prof]; m = len(prof); F = []
    for j in range(len(ts) - 1):
        for i in range(m - 1): q = [j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i]; F.append(q if vertical else q[::-1])
    k.add(mat, P, F, None, g)

def facet(k, mat, pts, t=.02, ch=.01, gap=0.0, rivet=0.0, r=.018, rmat=None, g=0.0, up=None, edge=.05, back=False):
    """Chamfered plate on a flat polygon given by points in space, counter-clockwise from outside."""
    pts = [V(p) for p in pts]; c = sum(pts, V((0, 0, 0))) / len(pts); n = V((0, 0, 0))
    for a, b in zip(pts, pts[1:] + pts[:1]): n += (a - c).cross(b - c)
    M = frame(c, n, up or ((0, 1, 0) if abs(n.normalized().y) < .92 else (0, 0, -1))); I = M.inverted(); q = [(I @ p)[:2] for p in pts]; q = hv.inset(q, gap) if gap else q
    with k.at(mat=M):
        k.prism(mat, q, 0, t, ch, back=back, g=g, ring=.24)
        if rivet: e = hv.inset(q, edge); k.rivets(rmat or mat, [(*V((*a, 0)).lerp(V((*b, 0)), i / m)[:2], t) for a, b in zip(e, e[1:] + e[:1]) for m in [max(1, round(math.dist(a, b) / rivet))] for i in range(m)], r, r * .55, g=g)
def plated(k, mat, quad, nu=1, nv=1, t=.02, gap=.006, rivet=.32, r=.018, alt=None, back='M_steel_dark', seed=1, jitter=.14, thick=.01, g=.12, skip=(), rmat=None, ch=.01):
    """Riveted plating over a four-sided patch: quad = bottom-left, bottom-right, top-right, top-left seen from outside."""
    a, b, c, d = (V(p) for p in quad); q = random.Random(seed); us, vs = cuts(0, 1, 1 / nu, jitter, q), cuts(0, 1, 1 / nv, jitter, q); P = lambda u, v: a.lerp(b, u).lerp(d.lerp(c, u), v)
    if back: o = (b - a).cross(d - a).normalized() * -.16; m = (a + b + c + d) / 4; k.quad(back, *[p.lerp(m, .02) + o for p in (a, b, c, d)], g=.3)      # far enough behind not to z-fight at long range
    for i in range(nu):
        for j in range(nv):
            if (i, j) in skip: continue
            facet(k, (alt and alt(i, j)) or mat, [P(us[i], vs[j]), P(us[i + 1], vs[j]), P(us[i + 1], vs[j + 1]), P(us[i], vs[j + 1])], t + q.uniform(0, thick), ch, gap, rivet, r, rmat, q.uniform(0, g))

# ── lights, horns, aerials
def flood(k, r=.2, d=.22, glow='M_glow_white', mat='M_steel_dark', guard=True, square=False, visor=True):
    """Floodlight facing +Z, lens centre at the local origin."""
    if square:
        k.box(mat, (r * 2.2, r * 1.6, d), (0, 0, -d / 2), ch=.02, hide='f'); k.slab(glow, r * 1.96, r * 1.36, .01, z=-.02, ch=0); framed(k, mat, r * 2.0, r * 1.4, r * .1, .03, z=-.02, ch=0); [k.box(mat, (r * 1.9, .02, d * .35), (0, y, -d * 1.05), ch=0, hide='f') for y in (-r * .4, 0, r * .4)]
        if guard: [k.box(mat, (.012, r * 1.4, .012), (x, 0, .012), ch=0, hide='ktb') for x in (-r * .5, 0, r * .5)]
    else:
        k.lathe(mat, [(r * .3, -d, 0), (r * .55, -d, 0), (r * .98, -d * .35, 0), (r * 1.08, -d * .3, 1), (r * 1.08, .02, 0), (r * 1.0, .03, 1), (r * .9, .03, 0), (r * .9, -.02, 0)], axis='z', n=16); k.cyl(mat, r * .32, .02, (0, 0, -d), 'z', 8, 0, hide='b'); k.lathe(glow, [(0, .012), (r * .5, .004), (r * .9, -.02)][::-1], axis='z', n=16)
        if guard: [k.box(mat, (r * 1.9, .012, .012), (0, y, .036), ch=0) for y in (-r * .33, r * .33)]
        if visor: k.loft(mat, [[(r * 1.1 * math.cos(q), r * 1.1 * math.sin(q), z) for q in (math.radians(a) for a in range(15, 166, 25))] for z in (0, r * .8)], closed=False); k.loft(mat, [[(r * 1.08 * math.cos(q), r * 1.08 * math.sin(q), z) for q in (math.radians(a) for a in range(15, 166, 25))] for z in (0, r * .8)], closed=False, flipn=True)
def lamp_yoke(k, r=.2, mat='M_steel_dark'):
    """Bracket for flood(): pivots at the sides, base plate below."""
    for s in (-1, 1): k.box(mat, (.02, r * 1.7, .06), (s * r * 1.2, -r * .75, -.08), ch=0); k.cyl(mat, .03, .05, (s * r * 1.2, 0, -.08), 'x', 8, .004)
    k.box(mat, (r * 2.4, .02, .1), (0, -r * 1.6, -.08), ch=0)
def marker_lamp(k, w=.16, h=.07, glow='M_glow_amber', mat='M_steel_dark'): k.box(mat, (w + .05, h + .05, .03), (0, 0, .015), ch=.006, hide='k'); k.slab(glow, w, h, .028, z=.02, ch=.012)
def beacon(k, r=.09, h=.18, glow='M_glow_amber', mat='M_steel_dark'):
    k.cyl(mat, r * 1.2, .05, (0, .025, 0), 'y', 12, .01, hide='a'); k.lathe(glow, [(r, .05), (r, .05 + h * .6), (r * .7, .05 + h * .9), (0, .05 + h)], n=12); [k.tube(mat, [(math.cos(a) * r * 1.2, .05, math.sin(a) * r * 1.2), (math.cos(a) * r * 1.2, .05 + h * .7, math.sin(a) * r * 1.2), (0, .07 + h, 0)], .007, 4, caps=False) for a in (0, TAU / 4, TAU / 2, TAU * .75)]
def horn(k, L=.9, r=.18, mat='M_brass'):
    """Trumpet along +Z, mouth at the far end."""
    k.lathe(mat, [(.03, 0), (.035, L * .3), (.05, L * .6), (r * .55, L * .85), (r, L, 0), (r * 1.04, L + .012, 1), (r * .96, L + .012, 1), (r * .5, L * .84), (.03, L * .6)], axis='z', n=14); k.cyl('M_steel_dark', .07, .12, (0, 0, -.04), 'z', 10, .01)
def whip(k, h=3.0, r=.012, mat='M_steel_dark', lean=(.12, 0)):
    k.cyl(mat, .05, .16, (0, .08, 0), 'y', 8, .01, hide='a'); k.tube(mat, [(0, .1, 0), (lean[0] * .15, h * .4, lean[1] * .15), (lean[0] * .5, h * .75, lean[1] * .5), (lean[0], h, lean[1])], lambda t: r * (1 - .6 * t), 5)
def cowl(k, r=.25, h=.6, mat='M_paint_white'):
    """Mushroom ventilator."""
    k.cyl(mat, r * .6, h, (0, h / 2, 0), 'y', 12, 0, hide='ab'); k.lathe(mat, [(r * .6, h * .82), (r, h * .82, 1), (r, h * .95), (r * .9, h * 1.05, 1), (r * .5, h * 1.16), (0, h * 1.2)], n=14)
def tyre_fender(k, r=.42, w=.24, mat='M_rubber', chains=True):
    """Old tyre hung on a wall facing +Z, centre at the local origin."""
    p = [(r * .58, 0), (r * .92, 0), (r, w * .16), (r, w * .84), (r * .92, w), (r * .58, w), (r * .54, w * .8), (r * .54, w * .2), (r * .58, 0)]; k.lathe(mat, p, axis='z', n=20)
    if chains:
        with k.fine(): [chain(k, 'M_steel_dark', (s * r * .5, r * .55, w * .5), (s * r * .75, r * 1.5, .02), .06, .014) for s in (-1, 1)]

# ── rotating parts (built around the origin, axis Y)
def rotor(k, R, hub=.2, blades=8, pitch=28, chord=.3, mat='M_steel_dark', hubmat='M_steel', t=.012, twist=14, sweep=0.0, hub_h=None, st=3):
    H = hub_h or R * .22; h = R * hub; k.lathe(hubmat, [(h, -H / 2), (h, H * .3), (h * .8, H * .5, 1), (h * .35, H * .62), (0, H * .66)], n=16); k.cyl(hubmat, h * .98, .01, (0, -H / 2, 0), 'y', 16, 0, hide='b')
    for b in range(blades):
        with k.at(rot=(0, 360 * b / blades, 0)):
            R0 = h * .9; rings = []
            for i in range(st + 1):
                u = i / st; x = lerp(R0, R * .97, u); a = math.radians(pitch + twist * (1 - u)); c = chord * R * lerp(.8, 1.0, u); s = sweep * u * u * R; d = lambda q, e: (x, math.sin(a) * q + math.cos(a) * e, s + math.cos(a) * q - math.sin(a) * e); rings.append([d(-c / 2, 0), d(-c * .1, t * 1.4), d(c / 2, 0), d(-c * .1, -t * .6)])
            k.loft(mat, rings, capb=True)
def shroud(k, R, depth, mat='M_paint_white', lip=.12, inner='M_steel_dark', n=32, wall_=.06, lipmat=None, flare=.06):
    """Duct ring around a rotor, axis Y, intake lip on top."""
    o = R + wall_; k.lathe(mat, [(o, -depth / 2), (o, depth / 2 - lip * .5)], n=n); k.lathe(lipmat or mat, [(o, depth / 2 - lip * .5), (o + flare * .7, depth / 2 - lip * .25, .5), (o + flare, depth / 2, 1), (o + flare * .6, depth / 2 + lip * .28, .6), (R + flare * .5, depth / 2 + lip * .22, .3), (R + .005, depth / 2 - lip * .4)], n=n)
    k.lathe(inner, [(R + .005, depth / 2 - lip * .4), (R + .005, -depth / 2 + .02)], n=n); k.lathe(mat, [(R + .005, -depth / 2 + .02), (R + .02, -depth / 2, 1), (o, -depth / 2, 1)], n=n)
def guard(k, R, y=0.0, rings=3, spokes=6, mat='M_steel_dark', w=.014, n=28, hub=.16, dome=0.0):
    """Wire guard across a fan opening, seen from +Y."""
    f = lambda r: y + dome * (1 - (r / R) ** 2)
    for i in range(rings): r = R * lerp(hub + .12, .97, i / max(1, rings - 1)); q = f(r); k.lathe(mat, [(r + w, q), (r, q + w * 1.2), (r - w, q)], n=n)
    for i in range(spokes): a = TAU * i / spokes; c, s = math.cos(a), math.sin(a); bar(k, mat, (c * R * hub, f(R * hub) - .01, s * R * hub), (c * R, y - .01, s * R), .022, .03, caps=False)
    k.cyl(mat, R * hub, .03, (0, f(0), 0), 'y', 14, .008)
def wheel(k, R=1.6, W=1.1, rim='M_paint_orange', tyre='M_rubber', lugs=20, nut='M_steel_dark', bolts=10, rr=.54, dish=.3, seg=40, hub='M_steel_dark', style=0, lug_h=.075):
    """Off-road wheel around local X; the outer face looks towards +X. Origin on the axle."""
    w = W / 2; Rt = R - lug_h; sh = .16 * R; ri = R * rr
    prof = [(ri, -w * .84), (ri + .05, -w * .92), (R * .74, -w), (Rt - sh, -w * .97), (Rt - sh * .32, -w * .86), (Rt, -w * .66), (Rt + .012, 0), (Rt, w * .66), (Rt - sh * .32, w * .86), (Rt - sh, w * .97), (R * .74, w), (ri + .05, w * .92), (ri, w * .84)]
    k.lathe(tyre, prof, axis='x', n=seg)
    for i in range(lugs):                               # chevron lugs wrapping over the shoulder
        for s in (-1, 1):
            a = TAU * (i + (.25 if s > 0 else -.25)) / lugs; da = TAU / lugs * .27; sk = TAU / lugs * .55
            def p(x, r, q): return (s * x, r * math.cos(q), r * math.sin(q))
            r0, r1 = Rt - .02, R; st = [(w * .04, r1, a - sk * .5), (w * .62, r1, a + sk * .25), (w * .95, r1 - sh * .55, a + sk * .5), (w * 1.02, r1 - sh * 1.25, a + sk * .55)]; tp, bt = [], []
            for j, (x, r, q) in enumerate(st): d = da * (1 if j < 2 else .8 if j == 2 else .55); tp.append((p(x, r, q - d), p(x, r, q + d))); rb = (r0 if j < 2 else r - lug_h * 1.4) if j < 3 else r - .01; xb = x if j < 2 else x - .06 if j == 2 else w * .96; bt.append((p(xb, rb, q - d * 1.15), p(xb, rb, q + d * 1.15)))
            P = [v for pr in tp for v in pr] + [v for pr in bt for v in pr]; F = []; E = []
            for j in range(3): F += [[2 * j, 2 * j + 2, 2 * j + 3, 2 * j + 1], [8 + 2 * j, 8 + 2 * j + 2, 2 * j + 2, 2 * j], [2 * j + 1, 2 * j + 3, 8 + 2 * j + 3, 8 + 2 * j + 1]]
            F += [[1, 9, 8, 0]]; F = F if s > 0 else [f[::-1] for f in F]; k.add(tyre, P, F)
    dp = dish * W; k.lathe(rim, [(ri * 1.0, w * .84), (ri * 1.06, w * .9, 1), (ri * .99, w * .93, 1), (ri * .93, w * .86), (ri * .9, w * .84 - dp * .5), (ri * .84, w * .84 - dp, .6), (ri * .62, w * .84 - dp * .9), (ri * .5, w * .84 - dp * .55, .6), (ri * .42, w * .84 - dp * .5)], axis='x', n=28)
    x0 = w * .84 - dp * .5; k.lathe(hub, [(ri * .42, x0), (ri * .36, x0 + .05, 1), (ri * .3, x0 + .05), (ri * .28, x0 + .18), (ri * .22, x0 + .21, 1), (0, x0 + .21)], axis='x', n=16)
    with k.at((x0, 0, 0), normal=(1, 0, 0)): k.bolts(nut, [(ri * .56 * math.cos(q), ri * .56 * math.sin(q), -dp * .2) for q in (TAU * i / bolts for i in range(bolts))], .035, .05, washer=False)
    if style == 0:                                       # stiffening ribs in the dish
        for i in range(5):
            a = TAU * i / 5; c, s_ = math.cos(a), math.sin(a); bar(k, rim, (x0 - dp * .35, c * ri * .62, s_ * ri * .62), (x0 - dp * .1, c * ri * .9, s_ * ri * .9), .1, .06, .01, up=(1, 0, 0))
    k.lathe(tyre, [(ri, -w * .84), (ri * .9, -w * .8), (ri * .88, -w * .2), (ri * .5, -w * .15), (.0, -w * .15)][::-1], axis='x', n=16)
