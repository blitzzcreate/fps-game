"""Simulates and packs the 8 x 8 smoke, fire and dust flipbooks: public/assets/textures/fx/<name>_a.webp, <name>_b.webp and motion.webp.
  *_a: RGB light arriving from the right, top, front; A opacity.   *_b: RGB from the left, bottom, back; A heat x 0.8 (only where something burns).
  motion: RG screen motion per frame in cell units (0.5 = none, full range +-MV), 3 x 2 sheets in the order of SHEETS, 32 px per cell.
The solver is tools/blender/fx/fluid.cpp, compiled on demand. Raw frames (100 MB each) are kept in $FX_CACHE, by default a folder in the system temp directory.
Run: /home/user/.toolchain/bpy/bin/python fx_flipbooks.py [sheet ...] [--draft] [--pack-only]      about 4 to 10 minutes per sheet; OMP_NUM_THREADS=1 is best on a busy machine
"""
import numpy as np, os, subprocess, sys, tempfile
from PIL import Image
from scipy import ndimage as nd
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/assets/textures/fx'); SRC = os.path.join(HERE, '../blender/fx/fluid.cpp'); CACHE = os.environ.get('FX_CACHE', os.path.join(tempfile.gettempdir(), 'hp-fx')); os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
CELL, MV = 192, 0.25
# name: (scene, seed, loop, solver settings)
SHEETS = {
    'smoke': ('smoke', 12, False, dict(res=132, len=4.8, decay=.42, sigma=2.5, turb=1.9, buoy=1.3, conf=.36, lobe=.34, fill=.80)),
    'blast': ('blast', 8, False, dict(res=144, len=2.5, decay=.26, turb=1.7, conf=.36, cool=1.0, lobe=.24, fill=.62)),
    'dust': ('dust', 23, False, dict(res=132, len=3.8, decay=.36, sigma=3.0, turb=2.1, conf=.30, speed=3.8, lobe=.34, fill=.80)),
    'fire': ('fire', 3, True, dict(res=80, tall=2, dom=3.8, warm=110, buoy=24, cool=4.6, conf=.6, len=1.5, soot=.13)),
    'jet': ('jet', 5, True, dict(res=76, tall=2, dom=2.4, warm=60, len=.84, speed=4.2, sigma=2.3, decay=3.4, conf=.6, shake=1.6, buoy=1)),
}
def solver():
    exe = os.path.join(CACHE, 'fluid')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(SRC): subprocess.check_call(['g++', '-O3', '-march=native', '-ffast-math', '-fopenmp', SRC, '-o', exe])
    return exe
def simulate(name, draft):
    scene, seed, loop, kw = SHEETS[name]; kw = dict(kw); W = 96 if draft else CELL; res = kw.pop('res') // (2 if draft else 1) // 4 * 4; raw = os.path.join(CACHE, f'{name}{"_d" if draft else ""}.raw'); frames = 80 if loop else 64
    subprocess.check_call(['nice', '-n', '6', solver(), scene, str(res), str(W), str(frames), str(seed), raw] + [f'{k}={v}' for k, v in kw.items()]); return raw
def load(name, draft):
    W = 96 if draft else CELL; a = np.memmap(os.path.join(CACHE, f'{name}{"_d" if draft else ""}.raw'), np.float32, 'r'); a = np.array(a.reshape(-1, 11, W, W))
    if SHEETS[name][2]: # loop: the tail beyond frame 64 fades into the head
        n = len(a) - 64; pre = a.copy(); pre[:, :6] *= pre[:, 6:7]
        for i in range(n): k = (i + .5) / n; m = pre[64 + i] * (1 - k) + pre[i] * k; m[:6] /= np.maximum(m[6], 1e-3); a[i] = m
        a = a[:64]
    return a
def pack(name, draft):
    a = load(name, draft); W = a.shape[-1]; yy, xx = np.mgrid[0:W, 0:W]; u, v = np.abs((xx + .5) / W * 2 - 1), np.abs((yy + .5) / W * 2 - 1); d = np.minimum(1 - np.maximum(u, v), (1.40 - u - v) * .75); mask = np.clip(d / .07, 0, 1); mask = mask * mask * (3 - 2 * mask)
    if SHEETS[name][0] in ('fire', 'jet'): mask = np.clip((1 - u) / .10, 0, 1) * np.clip((W - .5 - yy) / 2, 0, 1); top = np.clip(((yy + .5) / W - .01) / (.42 if name == 'jet' else .22), 0, 1); top = top * top * (3 - 2 * top) # columns dissolve before they reach the top of the cell
    else: top = None
    A = np.zeros((8 * W, 8 * W, 4), np.float32); B = np.zeros_like(A)
    for i, f in enumerate(a):
        al = f[6] if top is None else np.clip(f[6] * top - (1 - top) * .22, 0, 1)
        if top is None: det = f[4] - nd.gaussian_filter(f[4], 9); t = .42 - np.clip(det * 2.2, -.3, .3); e = np.clip((np.clip(d / .30, 0, 1) - t + .16) / .32, 0, 1); al = al * e * e * (3 - 2 * e) # near the border the cloud breaks up along its own billows, never along a straight line
        w = np.clip(al * 6, 0, 1); col = f[:6] * w; den = w.copy(); acc, ad = col, den # fill the light maps outwards so soft edges and mip levels do not darken
        for s in (2, 5, 12): bw = nd.gaussian_filter(den, s); bc = np.stack([nd.gaussian_filter(c, s) for c in col]); hole = np.clip(1 - ad, 0, 1); acc = acc + bc / np.maximum(bw, 1e-4) * hole * np.clip(bw * 50, 0, 1); ad = np.clip(ad + np.clip(bw * 50, 0, 1) * hole, 0, 1)
        q = acc; s = np.s_[(i // 8) * W:(i // 8 + 1) * W, (i % 8) * W:(i % 8 + 1) * W]; A[s] = np.dstack([q[0], q[2], q[4], al * mask]); B[s] = np.dstack([q[1], q[3], q[5], np.clip(f[7] * .8, 0, 1) * mask * np.clip(al / np.maximum(f[6], 1e-3), 0, 1)])
    burn = B[..., 3].max() > .02; save(name + '_a', A, 80); save(name + '_b', B if burn else B[..., :3], 80); return a
def save(name, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, alpha_quality=88, method=6, exact=True); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def motion(draft):
    """All sheets share one motion texture; sheets that are not simulated yet stay neutral."""
    M = 32; img = np.full((16 * M, 24 * M, 3), .5, np.float32)
    for s, name in enumerate(SHEETS):
        try: a = load(name, draft)
        except (FileNotFoundError, ValueError): continue
        W = a.shape[-1]; k = W // M
        for i, f in enumerate(a): w = f[6] + 1e-3; w2 = w.reshape(M, k, M, k).sum((1, 3)); mv = [nd.gaussian_filter((f[8 + c] * w).reshape(M, k, M, k).sum((1, 3)), .8) / nd.gaussian_filter(w2, .8) for c in (0, 1)]; y0, x0 = (s // 3) * 8 * M + (i // 8) * M, (s % 3) * 8 * M + (i % 8) * M; img[y0:y0 + M, x0:x0 + M, 0] = mv[0] / MV + .5; img[y0:y0 + M, x0:x0 + M, 1] = mv[1] / MV + .5
    Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/motion.webp', lossless=True, method=6); print('motion', os.path.getsize(f'{OUT}/motion.webp') // 1024, 'KB')
if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; draft = '--draft' in sys.argv; names = [a for a in args if a in SHEETS] or list(SHEETS)
    for n in names:
        if '--pack-only' not in sys.argv: simulate(n, draft)
        pack(n, draft)
    motion(draft)
