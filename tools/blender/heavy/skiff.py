"""Lark's skiff: a tired 11 m utility VTOL with four tilting ducted fans. Origin on the ground between the skids, nose towards -Z.
Nodes: NACELLE_1..4 tilt about local X (0 = hover, -75 deg = cruise) and hold FAN_1..4; HOOK hangs from the belly; empties door, cockpit.
Run: tools/blender/run.sh tools/blender/heavy/skiff.py [draft]"""
import math, random, sys
import hp_lib as hp, hv, parts as pt
from hv import *
DRAFT = 'draft' in sys.argv
WHITE, GREY, DARK, ORANGE, YEL, SD, ST, GALV, TEAL, FAB = 'M_paint_white', 'M_paint_grey', 'M_paint_dark', 'M_paint_orange', 'M_paint_yellow', 'M_steel_dark', 'M_steel', 'M_galv', 'M_paint_teal', 'M_fabric'
UP, FWD = (0, 1, 0), (0, 0, -1)
# The skiff is drawn as it is, without the convoy's palette step, so similar materials are folded together here.
BLACK = 'M_paint_orange*'; MAP = {SD: BLACK, DARK: BLACK, 'M_rubber': BLACK, GREY: WHITE, GALV: ST, 'M_steel_clean': ST, 'M_lens': 'M_glass', 'M_paint_green': TEAL, 'M_glow_green': 'M_glow_amber', 'M_dark': BLACK}
hp.reset(21); k = Kit(21, MAP); q = random.Random(21)

# ── fuselage: stations z, half width, bottom, top, lower and upper corner size
ST_ = [(-5.42, .34, 1.32, 1.70, .12, .12), (-5.18, .66, 1.08, 1.92, .2, .2), (-4.62, .93, .88, 2.18, .22, .24), (-3.95, 1.06, .78, 2.62, .22, .3), (-3.3, 1.13, .73, 3.0, .22, .34), (-2.3, 1.18, .70, 3.14, .22, .32), (-.95, 1.2, .70, 3.16, .22, .3), (1.25, 1.2, .70, 3.16, .22, .3), (2.45, 1.18, .76, 3.14, .24, .3), (3.5, .98, 1.28, 3.04, .3, .3), (4.6, .64, 1.86, 2.9, .24, .24), (5.5, .36, 2.2, 2.78, .14, .16)]
def half(st):
    z, w, yb, yt, rb, rt = st; a, b = yb + rb, yt - rt; f = lambda t: lerp(a, b, t); return [V((x, y, z)) for x, y in ((0, yb), (w - rb, yb), (w - rb * .3, yb + rb * .3), (w, a), (w, f(.03)), (w, f(.48)), (w, f(.93)), (w, b), (w - rt * .3, yt - rt * .3), (w - rt, yt), (0, yt))]
def ring(st): h = half(st); return h + [V((-p.x, p.y, p.z)) for p in reversed(h[1:-1])]
R = [ring(s) for s in ST_]; N = len(R[0])                                       # 20 points: 0 keel, 1-3 lower corner, 3-7 side, 7-9 upper corner, 10 crown, then mirrored
side_of = lambda i: i if i < 10 else 19 - i                                    # segment number counted from the keel on either side
def seg_mat(j, i):
    """Skin material of the patch between stations j and j+1, segment i; None leaves a hole."""
    s = side_of(i); left = i >= 10
    if left and j == 6 and s in (4, 5): return None                            # open door
    if j in (3, 4) and s in (5, 6): return 'M_glass'                           # cockpit side windows
    if j == 3 and s in (7, 8, 9) or j == 2 and s in (7, 8, 9, 6): return 'M_glass'
    if j == 1 and s in (2, 3): return 'M_glass'                                 # chin windows
    if s < 1: return DARK
    if s < 5: return TEAL
    return WHITE
def skin():
    # Extra loops beside every frame and longeron keep the shading under trim local instead of smearing it over whole panels.
    js = [(j, t) for j in range(len(R) - 1) for t in (0, min(.3, .1 / abs(ST_[j + 1][0] - ST_[j][0])), max(.7, 1 - .1 / abs(ST_[j + 1][0] - ST_[j][0])))] + [(len(R) - 1, 0)]; is_ = [(i, t) for i in range(N) for t in ((0, .12, .88) if side_of(i) in (0, 4, 5, 9) else (0,))]
    pos = lambda j, t, i, u: (lambda a, b: a.lerp(b, u))(*[(R[j][e % N].lerp(R[j + 1][e % N], t) if t else R[j][e % N]) for e in (i, i + 1)]); by, M = {}, len(is_)
    for a in range(len(js) - 1):
        for b in range(M):
            m = seg_mat(js[a][0], is_[b][0])
            if m: P, F, ix = by.setdefault(m, ([], [], {})); q_ = []; [(ix.setdefault((c, d % M), len(P)) == len(P) and P.append(pos(*js[c], *is_[d % M])), q_.append(ix[(c, d % M)])) for c, d in ((a, b), (a, b + 1), (a + 1, b + 1), (a + 1, b))]; F.append(q_)
    for m, (P, F, _) in by.items(): k.add(m, P, F, None, .05)
    k.add(TEAL, R[0], [list(range(N - 1, -1, -1))]); k.add(WHITE, R[-1], [list(range(N))])
    seam = lambda pts, r=.022, m=DARK, n=5: k.tube(m, pts, r, n)
    for j in (2, 3, 4): seam([R[j][i % N] for i in (range(5, 16) if j > 2 else range(6, 15))], .035, WHITE if j != 4 else DARK)       # window frames
    for i in (5, 7, 13, 15): seam([R[j][i] for j in ((2, 3, 4, 5) if i in (7, 13) else (3, 4, 5))], .03, WHITE)
    seam([R[j][10] for j in (2, 3, 4)], .032, WHITE); seam([R[2][5], R[2][6], R[2][7]], .03, WHITE); seam([R[2][15], R[2][14], R[2][13]], .03, WHITE)
    for a in (-1, 1): seam([V((a * .34, R[2][10].y - .01, ST_[2][0] - .04)), V((a * .3, R[3][10].y - .06, ST_[3][0]))], .012, 'M_rubber', 4)                  # wipers
    with k.fine():
        for j in range(4, len(R) - 1):                                          # rivet rows along the frames
            for i in range(N):
                if seg_mat(min(j, len(R) - 2), i) in (None, 'M_glass') or seg_mat(j - 1, i) in (None, 'M_glass'): continue
                a, b = R[j][i], R[j][(i + 1) % N]; n = max(1, round((b - a).length / .13)); d = (b - a).normalized(); nn = d.cross(V((0, 0, 1)))
                for e in range(n):
                    for off in (-.045, .045):
                        with k.at(a.lerp(b, (e + .5) / n) + V((0, 0, off)), normal=nn): k.rivets(TEAL if side_of(i) < 5 else WHITE, [(0, 0, .001)], .012, .006, 4)
    with k.fine():                                                              # panel seams, nose access doors, latches
        for j in (1, 5, 7, 8, 9): e = .16 / abs(ST_[j + 1][0] - ST_[j][0]); k.tube(DARK, [a.lerp(b, e) for a, b in zip(R[j], R[j + 1])], .006, 3, closed=True)
        for i in (3, 16): k.tube(DARK, [R[j][i].lerp(R[j][i + 1], .5) for j in range(4 if i == 3 else 7, len(R))], .006, 3)
        for s in (-1, 1):
            a, b = R[1], R[2]; f = (lambda v: V((s * v.x, v.y, v.z))); q0 = [f(a[3].lerp(a[7], t).lerp(b[3].lerp(b[7], t), u)) for t, u in ((.12, .3), (.12, .95), (.72, .95), (.72, .3))]; k.tube(DARK, q0, .007, 3, closed=True)
            for t in (.2, .8):
                with k.at(q0[3].lerp(q0[2], t) + V((s * .004, -.03, 0)), normal=(s, .3, -.5)): k.box(ST, (.05, .025, .01), (0, 0, 0), ch=.003, hide='k')
    for s in (-1, 1): k.decal('serial_1', (s * 1.03, 1.25, -4.05), .07, normal=(s, 0, -.12)); k.decal('lbl_plain', (s * 1.185, 1.22, -2.75), .16, normal=(s, 0, -.03))
    # belt stripe
    for s in (-1, 1):
        ii = 5 if s > 0 else 15; off = V((s * .006, 0, 0))
        for j in range(4, len(R) - 1):
            if s < 0 and j == 6: continue
            a, b = R[j][ii] + off, R[j + 1][ii] + off; h = V((0, .15, 0)); l = V((0, .03, 0)); k.add(ORANGE, [a + l, b + l, b + l + h, a + l + h], [[0, 1, 2, 3] if s < 0 else [3, 2, 1, 0]])

# ── cabin
Y0, DZ0, DZ1 = .985, -.95, 1.25
def cabin():
    with k.at((0, Y0 - .05, .1), normal=UP, up=FWD): k.slab('M_walkway', 2.3, 4.7, .05, ch=.004, grid=.6)
    for j in range(5, 8):                                                       # inner skin: right wall, ceiling, left wall beside the door
        for i in list(range(3, 10)) + list(range(10, 17)):
            if i >= 10 and j == 6 and side_of(i) in (4, 5): continue
            c = lambda p: V((p.x * .955, lerp(1.9, p.y, .955), p.z)); a, b, e, d = c(R[j][i]), c(R[j][(i + 1) % N]), c(R[j + 1][(i + 1) % N]), c(R[j + 1][i]); k.quad(FAB if side_of(i) in (4, 5) else GREY, b, a, d, e, g=.1)
    for z, s in ((-2.28, 1), (2.42, -1)): k.add(GREY, [(-1.1, Y0, z), (1.1, Y0, z), (1.1, 3.0, z), (-1.1, 3.0, z)], [[0, 1, 2, 3][:: s]], None, .1)
    k.quad('M_dark', (-.4, Y0 + .1, -2.26), (.4, Y0 + .1, -2.26), (.4, 2.7, -2.26), (-.4, 2.7, -2.26)); k.box(DARK, (.06, 1.75, .06), (-.43, 1.87, -2.24), ch=.01); k.box(DARK, (.06, 1.75, .06), (.43, 1.87, -2.24), ch=.01)
    for z in cuts(-2.2, 2.35, .9): k.tube(DARK, [(1.12, 1.0, z), (1.12, 2.72, z), (.86, 2.98, z), (-.86, 2.98, z)], .025, 5)
    k.box(ST, (.42, .035, 3.6), (.84, 1.44, .2), ch=.012); k.box(FAB, (.44, .07, 3.5), (.84, 1.49, .2), ch=.025); k.box(FAB, (.06, .5, 3.5), (1.06, 1.84, .2), ch=.02); [k.tube(ST, [(.66, Y0, z), (.66, 1.43, z)], .018, 5) for z in (-1.4, -.2, 1.0, 1.9)]        # bench
    for z in (-1.2, -.4, .5, 1.3): k.box(YEL if z == .5 else DARK, (.012, .55, .05), (1.02, 1.85, z), ch=0); k.box(DARK, (.42, .012, .05), (.84, 1.53, z), ch=0)
    k.box(ORANGE, (.7, .5, .55), (-.55, Y0 + .25, 2.05), ch=.03); k.decal('lbl_plain', (-.55, Y0 + .28, 1.774), .2, normal=FWD); k.box(DARK, (.5, .36, .5), (.2, Y0 + .18, 2.1), ch=.03); k.cyl('M_paint_red', .08, .42, (-1.0, Y0 + .4, 1.5), 'y', 12, .02); k.box('M_glow_amber', (.5, .02, .08), (0, 2.95, .2), ch=0, hide='t'); k.light((0, 2.88, .2), (0, -1, 0), 'amber', .8, .8, facing=0, light=.8)
    for x in (-.5, .5): k.tube(YEL, [(x, 2.97, -.6), (x, 2.8, -.6), (x, 2.8, -.45), (x, 2.97, -.45)], .012, 5, fillet=.05)

# ── open door on the left with its rail and step; a shut one on the right
def doors():
    X = -1.2
    for z in (DZ0, DZ1): k.box(YEL, (.09, 1.82, .07), (X + .01, 1.86, z), ch=.012)
    k.box(YEL, (.09, .07, 2.27), (X + .01, 2.75, .15), ch=.012); k.box(YEL, (.14, .06, 2.27), (X + .01, .96, .15), ch=.012); k.hazard((X - .064, .96, 1.2), (X - .064, .96, -.9), .05, (-1, 0, 0), 'hazard_thin')
    for y in (.93, 2.82): k.box(SD, (.05, .045, 4.7), (X - .05, y, 1.4), ch=.006); k.box(SD, (.05, .045, 3.2), (-X + .05, y, .7), ch=.006)
    with k.at((X - .09, 0, 0), normal=(-1, 0, 0)):                               # slid back; local x = z
        k.prism(TEAL, [(1.42, .98), (3.42, 1.0), (3.42, 1.85), (1.42, 1.85)], -.03, .03, .012, back=True, ring=.14); k.prism(WHITE, [(1.42, 1.85), (3.42, 1.85), (3.42, 2.74), (1.42, 2.78)], -.03, .03, .012, back=True, ring=.14)
        for x in (1.95, 2.88): framed_at(k, DARK, x, 2.3, .62, .56); k.box('M_glass', (.62, .56, .02), (x, 2.3, .03), ch=0, hide='k')
        k.tube(ST, [(1.55, 1.7, .03), (1.55, 1.7, .09), (1.55, 1.95, .09), (1.55, 1.95, .03)], .012, 5); k.decal('no_step', (2.4, 1.2, .034), .12); k.decal('serial_2', (2.42, 1.55, .034), .13); k.decal('leak_oil_1', (2.9, 1.7, .036), .8, .35)
    with k.at((-X + .03, 0, 0), normal=(1, 0, 0)):                               # right door, shut; local x = -z
        k.prism(TEAL, [(-1.25, .98), (.95, .98), (.95, 1.85), (-1.25, 1.85)], 0, .05, .012, ring=.14); k.prism('M_paint_red', [(-1.25, 1.85), (.95, 1.85), (.95, 2.76), (-1.25, 2.76)], 0, .05, .012, ring=.14)       # replacement panel still in primer
        for x in (-.72, .42): framed_at(k, DARK, x, 2.3, .66, .58, z=.05); k.box('M_glass', (.66, .58, .02), (x, 2.3, .055), ch=0, hide='k')
        k.tube(ST, [(.78, 1.7, .05), (.78, 1.7, .11), (.78, 1.95, .11), (.78, 1.95, .05)], .012, 5); k.decal('serial_2', (-.2, 1.55, .054), .13); k.decal('no_step', (-.2, 1.2, .054), .12)
    with k.at((-1.52, .64, .15), normal=UP, up=FWD): k.slab('M_walkway', .5, 1.9, .035, z=-.035, ch=.005, grid=.5); [k.box(YEL, (.03, 1.9, .05), (x, 0, -.02), ch=.006) for x in (-.26, .26)]; [k.box(YEL, (.5, .03, .05), (0, y, -.02), ch=.006) for y in (-.94, .94)]
    k.hazard((-1.3, .642, 1.05), (-1.3, .642, -.75), .06, UP, 'hazard_thin')
    for z in (-.6, .9): k.tube(DARK, [(-1.74, .6, z), (-1.05, .42, z), (-1.02, .75, z)], .025, 6, fillet=.08)
    for z in (DZ0 - .1, DZ1 + .1): k.tube(YEL, [(-1.24, 1.3, z), (-1.33, 1.3, z), (-1.33, 2.4, z), (-1.24, 2.4, z)], .015, 6, fillet=.05)

# ── engine deck, intakes, exhausts, spine
def topside():
    k.loft(WHITE, [[V(p) for p in ((w, y0, z), (w, y1 - .12, z), (w - .14, y1, z), (-w + .14, y1, z), (-w, y1 - .12, z), (-w, y0, z))] for z, w, y0, y1 in ((-1.7, .5, 3.1, 3.5), (-1.45, .66, 3.1, 3.72), (1.5, .7, 3.1, 3.78), (2.6, .52, 3.05, 3.55), (3.6, .22, 3.0, 3.16))], closed=False)
    k.add(DARK, [(.5, 3.1, -1.7), (-.5, 3.1, -1.7), (-.5, 3.38, -1.7), (-.36, 3.5, -1.7), (.36, 3.5, -1.7), (.5, 3.38, -1.7)], [[0, 1, 2, 3, 4, 5]])
    with k.at((0, 3.31, -1.71), normal=FWD): pt.louvre(k, .72, .24, 4, .1, fmat=ORANGE, back='M_dark', fw=.05, t=.06)
    for s in (-1, 1):
        with k.at((s * .69, 3.44, .1), normal=(s, 0, 0)): pt.louvre(k, 1.3, .34, 5, proud=True, fmat=GREY, fw=.04)
        k.tube('M_rust', [(s * .5, 3.5, 1.75), (s * .82, 3.55, 1.95), (s * .98, 3.62, 2.3)], .14, 12, fillet=.12, caps=False); k.lathe('M_dark', [(.12, 0), (0, 0)], (s * .95, 3.61, 2.2), axis='z', n=12)
    with k.at((0, 3.775, .7), normal=UP, up=FWD): pt.hatch(k, .8, 1.0, TEAL, .025); k.decal('lbl_hot', (0, .2, .03), .16)
    with k.at((0, 3.72, -.9), normal=(0, 1, -.02), up=FWD): pt.hatch(k, .7, .6, GREY, .025, 4)
    with k.at((.25, 3.68, 1.95)): pt.beacon(k, .06, .12); k.light((0, .1, 0), None, 'amber', 1.4, 2.0, 0, kind='beacon')
    with k.at((-.3, 3.66, 2.1)): pt.whip(k, 1.5, .009, lean=(0, .5))
    with k.at((0, 3.0, 3.7)): k.add(WHITE, [(-.02, 0, 0), (.02, 0, 0), (.02, .5, .35), (-.02, .5, .35), (-.02, .02, .6), (.02, .02, .6), (.02, .5, .62), (-.02, .5, .62)], [[1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [4, 5, 6, 7]])       # blade aerial

# ── tail, skids, belly
def basket():
    """Cargo basket on the right-hand skid: jerrycans, a tarpaulin roll, a coil of hose."""
    x0, x1, z0, z1, y0, y1 = 1.3, 1.82, -1.05, 1.15, .62, .98
    for y in (y0, y1): k.tube(DARK, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], .018, 5, closed=True)
    for z in cuts(z0, z1, .55): k.tube(DARK, [(x1, y1, z), (x1, y0, z), (x0, y0, z)], .013, 4); k.tube(DARK, [(x0, y0, z), (x0, y1, z)], .013, 4)
    for x in cuts(x0, x1, .17)[1:-1]: k.tube(DARK, [(x, y0, z0), (x, y0, z1)], .01, 4, caps=False)
    for z in (-.7, .8): k.tube(DARK, [(1.12, .3, z), (1.3, y0, z)], .02, 5); k.tube(DARK, [(1.2, 1.02, z), (1.3, y1, z)], .02, 5)
    for i, z in enumerate((-.85, -.62, -.39)): k.box([ORANGE, 'M_paint_green', ORANGE][i], (.36, .46, .17), (1.56, .87, z), ch=.03); k.tube(SD, [(1.46, 1.1, z), (1.46, 1.15, z), (1.6, 1.15, z), (1.6, 1.1, z)], .012, 4); k.cyl(SD, .035, .05, (1.68, 1.12, z), 'y', 7, 0)
    k.cyl(FAB, .15, .85, (1.56, .79, .3), 'z', 11, .03); [k.box(DARK, (.33, .33, .04), (1.56, .79, z), ch=.03) for z in (.08, .52)]
    k.tube('M_rubber', [(1.56 + .16 * math.cos(a), .68 + .012 * i_, .92 + .16 * math.sin(a)) for i_, a in enumerate(TAU * j / 9 for j in range(28))], .022, 5)
def tail():
    def wing(mat, p0, p1, c0, c1, t, axis):
        """Flat tapering surface from p0 to p1 (leading edges), chords run towards +z."""
        up = V(axis); sec = lambda p, c, th: [p, p + V((0, 0, c * .3)) + up * th, p + V((0, 0, c)), p + V((0, 0, c * .3)) - up * th]; A, B = sec(V(p0), c0, t), sec(V(p1), c1, t * .7); P = A + B; F = [[(i + 1) % 4, i, 4 + i, 4 + (i + 1) % 4] for i in range(4)] + [[4, 5, 6, 7][::-1], [0, 1, 2, 3]]
        n = (P[1] - P[0]).cross(P[5] - P[0]); c = sum(P, V((0, 0, 0))) / 8; F = F if n.dot(P[1] - c) < 0 else [f[::-1] for f in F]; k.add(mat, P, F)
    wing(WHITE, (0, 2.72, 4.62), (1.55, 2.86, 4.85), 1.05, .85, .06, (0, 1, 0)); wing(WHITE, (0, 2.72, 4.62), (-1.55, 2.86, 4.85), 1.05, .85, .06, (0, 1, 0))
    for s in (-1, 1): wing(ORANGE, (s * 1.55, 2.5, 4.78), (s * 1.78, 3.75, 5.2), 1.0, .62, .045, (1, 0, 0)); k.box(DARK, (.05, .05, .9), (s * .9, 2.8, 5.62), ch=0); k.cyl('M_glow_amber', .035, .06, (s * 1.79, 3.74, 5.45), 'y', 8, .01); k.light((s * 1.79, 3.8, 5.45), None, 'amber', .8, 1.0, 0, kind='blink')
    for s in (-1, 1):
        k.tube(DARK, [(s * 1.12, .34, -2.75), (s * 1.12, .09, -2.35), (s * 1.12, .07, -1.9), (s * 1.12, .07, 2.5), (s * 1.12, .12, 2.75)], .06, 8, fillet=.25)
        for z in (-1.35, 1.7): k.tube(DARK, [(s * 1.12, .07, z), (s * 1.02, .5, z), (s * .7, .76, z)], .055, 8, fillet=.12); k.box(SD, (.24, .05, .3), (s * .72, .72, z), ch=.01)
        k.box('M_rubber', (.16, .03, 1.2), (s * 1.12, .015, .2), ch=.008); k.box('M_rubber', (.16, .03, .5), (s * 1.12, .015, -1.75), ch=.008)
    with k.at((0, .72, .45), normal=(0, -1, 0), up=FWD): k.slab(SD, .9, 1.1, .04, ch=.01); k.bolts(ST, [(x, y, .04) for x in (-.38, .38) for y in (-.45, 0, .45)], .02, .015, washer=False)
    for s in (-1, 1):                                                           # landing lights under the nose
        with k.at((s * .42, .86, -4.35), normal=(0, -.45, -1)): pt.flood(k, .13, .16, visor=False); k.light((0, 0, .05), (0, 0, 1), 'white', 2.2, 4)
    k.box(DARK, (.3, .22, .36), (0, .84, -3.6), ch=.05); k.cyl('M_lens', .08, .04, (0, .82, -3.79), 'z', 12, .01); [k.tube(ST, [(x, 1.5, -5.4), (x, 1.5, -5.85)], .012, 5) for x in (-.18, .18)]
    for s in (-1, 1):
        n = (s, 0, 0); f = 1.186
        s > 0 and k.decal('hazmat', (s * f, 1.42, 1.86), .26, normal=n); k.decal('lift_point', (s * 1.2, 1.2, -1.6), .08, normal=n); k.decal('service', (s * 1.2, 1.36, -1.6), .06, normal=n); k.decal('unit', (s * 1.196, 2.42, -1.7), .19, normal=n)
        for z, y, h, d in ((-1.35, 2.3, 1.2, 'leak_oil_2'), (-2.0, 1.4, .8, 'leak_rust_1')): k.decal(d, (s * 1.205, y, z), h, h * .4, normal=n)
    with k.at((1.2, 1.3, 1.9), normal=(1, 0, .02)): pt.hatch(k, .8, .5, GREY, .02, 8)
    with k.at((1.2, 1.35, -1.9), normal=(1, 0, 0)): pt.hatch(k, .45, .5, ORANGE, .02, 4); k.decal('fuel', (0, .34, .004), .1)
    for x, y, z, w, h in ((1.18, 2.36, 1.95, .62, .42), (-1.19, 1.3, -1.6, .6, .45)):
        with k.at((x, y, z), normal=(1 if x > 0 else -1, 0, 0)): pt.panel(k, GREY, w, h, .012, pitch=.09, r=.01)

# ── pylons and fans
NAC = [(-2.72, 2.78, -2.35, .98), (2.72, 2.78, -2.35, .98), (-2.98, 2.98, 3.35, 1.12), (2.98, 2.98, 3.35, 1.12)]
def pylons():
    for x, y, z, r in NAC:
        s = 1 if x > 0 else -1; x0 = s * (.95 if z < 0 else .7); x1 = x - s * (r + .16); a = V((x0, y + .02, z)); b = V((x1, y, z)); up = V((0, 1, 0)); sec = lambda p, c, t: [p + V((0, 0, -c)), p + V((0, t, -c * .35)), p + V((0, t * .8, c * .5)), p + V((0, 0, c)), p + V((0, -t, c * .4)), p + V((0, -t, -c * .4))]
        A, B = sec(a, .62, .17), sec(b, .36, .13); k.loft(TEAL, [A, B] if s > 0 else [A, B], closed=True, flipn=s < 0, capb=True); k.cyl(SD, .2, .3, (x1 + s * .05, y, z), 'x', 16, .03); k.cyl(ORANGE, .23, .06, (x1 - s * .1, y, z), 'x', 16, .015); pt.piston(k, (x0 + s * .15, y - .22, z + .35), (x1 - s * .02, y - .16, z + .3), .05, .55, hose=False)
        pt.cables(k, [(x0, y + .2, z + .1), (lerp(x0, x1, .5), y + .2, z + .12), (x1, y + .16, z + .1)], 3, .014, .03, seed=int(z * 7 + x)); k.decal('no_step', (lerp(x0, x1, .5), y + .155, z - .05), .09, normal=UP, up=FWD)
def nacelle(i, root):
    x, y, z, r = NAC[i]; s = 1 if x > 0 else -1; n = Kit(i, {**MAP, ST: BLACK}); h = .62
    pt.shroud(n, r, h, WHITE, .13, SD, 32, .09, lipmat=ORANGE, flare=.05); n.lathe(TEAL, [(r + .094, -h * .28), (r + .094, -.02)], n=32)
    n.cyl(SD, .17, .22, (-s * (r + .13), 0, 0), 'x', 16, .02); [n.lathe(SD, [(r + .095, e - .02), (r + .115, e - .012, 1), (r + .115, e + .012, 1), (r + .095, e + .02)], n=32) for e in (-h * .3, .0)]
    n.lathe(DARK, [(.0, -.36), (.12, -.33), (.2, -.2), (.22, -.06), (.22, .02)], n=16)
    for a in range(5):                                                          # stators below the rotor carry the motor
        t = TAU * a / 5 + .3; c, e = math.cos(t), math.sin(t); n.add(DARK, [(c * .18 - e * .012, -.24, e * .18 + c * .012), (c * .18 + e * .012, -.24, e * .18 - c * .012), (c * r + e * .012, -.24, e * r - c * .012), (c * r - e * .012, -.24, e * r + c * .012), (c * .18 - e * .012, -.06, e * .18 + c * .012), (c * .18 + e * .012, -.06, e * .18 - c * .012), (c * r + e * .012, -.1, e * r - c * .012), (c * r - e * .012, -.1, e * r + c * .012)], [[0, 3, 7, 4], [2, 1, 5, 6], [4, 7, 6, 5], [1, 2, 3, 0]])
    with n.at((s * (r + .1), -.06, 0), normal=(s, 0, 0)): n.box(DARK, (.5, .3, .12), (0, 0, .04), ch=.03, hide='k'); n.decal('lbl_pinch', (0, .0, .104), .16); n.light((0, .12, .16), (0, .2, 1), 'amber' if s < 0 else 'green', .8, .9, 0, kind='steady'); n.box('M_glow_amber' if s < 0 else 'M_glow_green', (.1, .04, .03), (0, .12, .1), ch=.006)
    [n.box(SD, (.05, .06, .012), ((r + .092) * math.cos(a), -h * .2, (r + .092) * math.sin(a)), ch=0, rot=(0, 90 - math.degrees(a), 0)) for a in (TAU * e / 12 + .13 for e in range(12))]
    n.tube('M_rubber', [(-s * (r + .1), .1, .12), (-s * (r + .16), .02, .3), (-s * (r + .02), -.12, .5)], .02, 5, fillet=.08); n.box(GREY, (.3, .16, .1), (0, -.1, -r - .11), ch=.02); n.decal('serial_3', (0, -.1, -r - .163), .05, normal=FWD)
    n.decal('leak_oil_1' if i % 2 else 'leak_rust_1', (0, -.12, r + .097), .4, .3); node = n.node(f'NACELLE_{i + 1}', parent=root, xf=Matrix.Translation((x, y, z)))
    f = Kit(i + 9, MAP); pt.rotor(f, r - .015, .2, 7, 24, .36, DARK, ORANGE, t=.012, hub_h=.2); f.node(f'FAN_{i + 1}', parent=node, extras={'speed': 46.0 * (1 if i % 2 else -1)}, xf=Matrix.Translation((x, y + .06, z)))

def framed_at(k, mat, x, y, w, h, z=.03):
    with k.at((x, y, z)): pt.framed(k, mat, w, h, .045, .03, ch=.008)
skin(); cabin(); doors(); topside(); basket(); tail(); pylons(); print('[skiff] body', k.tris())
root = k.node('skiff')
for i in range(4): nacelle(i, root)
h = Kit(remap={**MAP, ST: BLACK}); h.tube(SD, [(0, 0, 0), (0, -.34, 0)], .014, 5); h.box(YEL, (.12, .14, .08), (0, -.38, 0), ch=.02); h.tube(ST, [(0, -.44, 0), (0, -.5, 0), (.07, -.56, 0), (.03, -.64, 0), (-.05, -.62, 0), (-.07, -.55, 0)], .02, 7, fillet=.03); h.cyl(SD, .05, .06, (0, -.02, 0), 'x', 10, .01); h.node('SWING_hook', parent=root, extras={'length': .6}, xf=Matrix.Translation((0, .68, .45)))
hp.empty('door', at=(-1.5, .645, .15), rot=(0, 90, 0), parent=root); hp.empty('cockpit', at=(.45, 2.35, -3.55), parent=root); hp.empty('cargo_hook', at=(0, .05, .45), parent=root)
hv.finish('convoy/skiff.glb', ao=6 if DRAFT else 48, distance=1.4, ground=0)
