"""Turns Poly Haven sky HDRIs into the game's two-layer skies (run with the shared bpy Python).
  hdri/<name>_lo.hdr   512x128, upper hemisphere, sun removed: smooth light and colour, also used for the environment map
  hdri/<name>_hi.webp  4096x1024, detail relative to the low layer: 0.5 + log2(sky / lo) / 4
The picture is turned so the sun's azimuth sits at u = 0.5; the runtime rotates that to the game's sun. Rows run from the zenith (top) to the horizon.
"""
import numpy as np, os, sys
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(__file__)); from ph_fetch import hdri
OUT = os.path.join(os.path.dirname(__file__), '../../public/assets/hdri'); os.makedirs(OUT, exist_ok=True)
SUN_AM = 10.5 # what the horizon-to-sun part of rocky_ridge is stretched from; its sun stands at 5.8, the rest is hidden in the glare
lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)

def read_hdr(path):
    data = open(path, 'rb').read(); i = data.index(b'\n\n') + 2; j = data.index(b'\n', i); d = data[i:j].split(); h, w = int(d[1]), int(d[3]); p = j + 1; b = np.frombuffer(data, np.uint8); o = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(b[p]); p += 1
                if n > 128: o[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
                else: o[y, x:x + n, c] = b[p:p + n]; p += n; x += n
    return o[..., :3].astype(np.float32) * np.where(o[..., 3] > 0, np.ldexp(1.0, o[..., 3].astype(np.int32) - 136), 0).astype(np.float32)[..., None]
def write_hdr(path, a):
    h, w = a.shape[:2]; m = a.max(-1); fr, ex = np.frexp(m); s = np.where(m > 1e-32, fr * 256 / np.maximum(m, 1e-32), 0); o = np.zeros((h, w, 4), np.uint8); o[..., :3] = np.clip(a * s[..., None], 0, 255); o[..., 3] = np.where(m > 1e-32, ex + 128, 0)
    with open(path, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode())
        for y in range(h):
            f.write(bytes([2, 2, w >> 8, w & 255]))
            for c in range(4):
                for x in range(0, w, 128): r = o[y, x:x + 128, c]; f.write(bytes([len(r)]) + r.tobytes())
def up(a, W, H):
    """Bilinear upsample exactly as the GPU does it: texel centres, wrap in u, clamp in v."""
    h, w = a.shape[:2]; x = (np.arange(W) + .5) / W * w - .5; y = np.clip((np.arange(H) + .5) / H * h - .5, 0, h - 1); x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); y1 = np.minimum(y0 + 1, h - 1); fx = (x - x0)[None, :, None]; fy = (y - y0)[:, None, None]
    r = lambda yy: a[yy][:, x0 % w] * (1 - fx) + a[yy][:, (x0 + 1) % w] * fx; return (r(y0) * (1 - fy) + r(y1) * fy).astype(np.float32)
def find_sun(a):
    h, w = a.shape[:2]; L = lum(a[:h // 2 + 4]); m = L >= max(L.max() * .5, np.percentile(L, 99.97)); ys, xs = np.nonzero(m); t = L[m]; an = (xs + .5) / w * 2 * np.pi; return (np.arctan2((np.sin(an) * t).sum(), (np.cos(an) * t).sum()) / (2 * np.pi)) % 1, 90 - ((ys + .5) * t).sum() / t.sum() / h * 180

def build(name, asset, res='4k', knee=(6.0, 14.0), warp=None, fix=None, sat=1.0, q=88, half=False):
    """knee: radiance (in units of the sky's median) above which the sun's glow is compressed. warp(e): source elevation for each output elevation, degrees. fix(img): retouching. half: detail at half size, for skies with next to nothing in them."""
    a = read_hdr(hdri(asset, res)); H, W = a.shape[:2]; u, el = find_sun(a); a = np.roll(a, int(round((0.5 - u) * W)), 1); med = float(np.median(lum(a[:H // 2]))); a /= med; print(asset, 'sun elevation %.1f' % el, 'median', med, 'max', a.max())
    if fix: a = fix(a, el)
    L = lum(a); k0, k1 = knee; c = np.where(L > k0, k0 + (k1 - k0) * (1 - np.exp(-(L - k0) / (k1 - k0))), L); a *= (c / np.maximum(L, 1e-6))[..., None]; hot = nd.gaussian_filter(a, (3, 3, 0), mode=('nearest', 'wrap', 'nearest')); w = np.clip((L - k0) / k0, 0, 1)[..., None]; a = a * (1 - w) + hot * w
    if sat != 1: l = lum(a)[..., None]; a = np.maximum(l + (a - l) * sat, 0)
    ow, oh = 4096, 1024; e = 90 - (np.arange(oh) + .5) / oh * 90; se = warp(e) if warp else e; y = (90 - se) / 180 * H - .5; x = (np.arange(ow) + .5) / ow * W - .5
    s = np.dstack([nd.map_coordinates(np.concatenate([a[..., c], a[:, :2, c]], 1), np.meshgrid(y, np.maximum(x, 0), indexing='ij'), order=1, mode='nearest') for c in range(3)]).astype(np.float32); s = np.maximum(s, 1e-3)
    b = nd.gaussian_filter(np.log(s), (5, 5, 0), mode=('nearest', 'wrap', 'nearest')); lo = np.exp(b.reshape(128, oh // 128, 512, ow // 512, 3).mean((1, 3))).astype(np.float32); write_hdr(f'{OUT}/{name}_lo.hdr', lo)
    o = np.zeros((128, 512, 4)); r = s / np.maximum(up(lo, ow, oh), 1e-4); hi = 0.5 + np.log2(np.maximum(r, 1e-3)) / 4; print('detail clipped: %.4f%%' % (100 * ((hi < 0) | (hi > 1)).mean()))
    if half: hi = hi.reshape(oh // 2, 2, ow // 2, 2, 3).mean((1, 3))
    Image.fromarray((np.clip(hi, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_hi.webp', quality=q, method=6)
    cosw = np.sin(np.radians(90 - (np.arange(128) + .5) / 128 * 90)); da = np.cos(np.radians(90 - (np.arange(128) + .5) / 128 * 90)); E = (lo * (cosw * da)[:, None, None]).sum((0, 1)) * (np.pi / 2 / 128) * (2 * np.pi / 512); print(name, 'irradiance', E, 'mean horizon', lo[-6:].mean((0, 1)), [os.path.getsize(f'{OUT}/{name}{x}') // 1024 for x in ('_lo.hdr', '_hi.webp')], 'KB')
    return s

def clouds(asset, amount, res='4k'):
    """Returns a fix(img, el) that lays the moonlit clouds of a second sky over a clear one: only their relief is used, so the clear sky keeps its light. Thickest low down, gone at the zenith."""
    def fix(a, el):
        k = np.clip(lum(a) / 3 - 0.6, 0, 1)[..., None]; a = (a * (1 - k) + lum(a)[..., None] * np.array([0.90, 1.0, 1.09]) * k) * (np.maximum(lum(a), 1) ** -0.5)[..., None] # a tamer glow, and it keeps the sky's colour
        c = read_hdr(hdri(asset, res)); u, _ = find_sun(c); H, W = a.shape[:2]; c = np.roll(c, int(round((0.62 - u) * W)), 1); l = np.log(np.maximum(lum(c), 1e-4)); d = l - nd.gaussian_filter(l, (H / 14, H / 14), mode=('nearest', 'wrap'))
        e = 90 - (np.arange(H) + .5) / H * 180; k = np.clip((62 - e) / 40, 0, 1) * np.clip((e - 1) / 7, 0, 1); d = np.clip(nd.gaussian_filter(d, 1.2), -1.2, 1.2); body = np.clip((nd.gaussian_filter(d, H / 200) + 0.12) / 0.34, 0, 1); a = a * np.exp(d * amount * k[:, None])[..., None]
        veil = (body * k[:, None] * 0.55)[..., None]; soft = nd.gaussian_filter(a, (H / 300, H / 300, 0), mode=('nearest', 'wrap', 'nearest')); return (a * (1 - veil) + soft * 1.12 * veil).astype(np.float32) # stars drown behind the thick parts
    return fix

def peach(a, el):
    """Early light: the lowest fifteen degrees go from blue to peach all round, a little rosier across from the sun, and the glare round the sun is tamer."""
    H, W = a.shape[:2]; e = 90 - (np.arange(H) + .5) / H * 180; k = (np.exp(-np.maximum(e, 0) / 5.5) * 0.9)[:, None, None]; far = (0.5 + 0.5 * np.cos((np.arange(W) + .5) / W * 2 * np.pi))[None, :, None]
    l = np.maximum(lum(a), 1e-4)[..., None]; c = l * (1.25 + 0.35 * far) * (np.array([1.20, 0.97, 0.76]) * (1 - far) + np.array([1.20, 0.95, 0.86]) * far); return (a * (1 - k) + c * k).astype(np.float32)

def bleach(a, el):
    """Noon over the salt: the blue is washed out by the glare from below, most near the horizon, which is milky all round; a few combed wisps of ice cloud high up."""
    H, W = a.shape[:2]; e = 90 - (np.arange(H) + .5) / H * 180; k = (0.16 + 0.62 * np.exp(-np.maximum(e, 0) / 11))[:, None, None]; l = np.maximum(lum(a), 1e-4)[..., None]; a = a * (1 - k) + l * np.array([0.93, 1.0, 1.07]) * k
    r = np.random.default_rng(12); n = np.zeros((H, W), np.float32)
    for s, w in ((60, 1.0), (24, 0.55), (9, 0.30), (3, 0.16)): x = nd.gaussian_filter(r.standard_normal((H, W)), (s * 0.55, s * 2.6), mode=('nearest', 'wrap')); n += x / x.std() * w
    gate = nd.gaussian_filter(r.standard_normal((H, W)), (H / 16, W / 14), mode=('nearest', 'wrap')); gate /= gate.std(); c = np.clip((n - 0.9) / 2.6, 0, 1) * np.clip(gate * 0.8 + 0.1, 0, 1) * (np.clip((e - 9) / 14, 0, 1) * np.clip((70 - e) / 22, 0, 1))[:, None]
    return (a * (1 - 0.42 * c[..., None]) + np.array([1.9, 1.95, 2.0]) * 0.42 * c[..., None]).astype(np.float32)

if __name__ == '__main__':
    which = sys.argv[1:] or ['day', 'sunset', 'night', 'morning', 'noon']
    if 'day' in which: build('sky_day', 'kloofendal_48d_partly_cloudy_puresky', warp=lambda e: np.where(e < 26, e / 26 * 38, 38 + (e - 26) / 64 * 52))
    if 'sunset' in which: build('sky_sunset', 'citrus_orchard_road_puresky')
    if 'night' in which: build('sky_night', 'qwantani_moonrise_puresky', knee=(3.0, 5.0), fix=clouds('kloppenheim_07_puresky', 1.5), warp=lambda e: np.where(e < 21, e / 21 * 13.8, 13.8 + (e - 21) / 69 * 76.2), q=84) # its moon, at 13.8 degrees, comes to stand behind the game's at 21
    if 'morning' in which: build('sky_morning', 'rocky_ridge_puresky', knee=(3.5, 7.0), fix=peach, warp=lambda e: np.where(e < 16, e / 16 * SUN_AM, SUN_AM + (e - 16) / 74 * (90 - SUN_AM)))
    if 'noon' in which: build('sky_noon', 'qwantani_noon_puresky', knee=(2.6, 5.0), fix=bleach, warp=lambda e: np.where(e < 56, e / 56 * 49.8, 49.8 + (e - 56) / 34 * 40.2), half=True)
