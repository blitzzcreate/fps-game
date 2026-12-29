"""Draws what stands in the ice from five sides, so that src/convoy/blockmat.js can look at it through a refracted ray instead of drawing it.
   node tools/blender/blocks/decode.mjs <tmp>/robots.json legger skitter ; tools/blender/run.sh tools/blender/blocks/bake.py <tmp>/robots.json [sheet <png>]
     -> convoy/blocks_a.webp (colour with occlusion), convoy/blocks_nd.webp (normal xy, depth of the near side, half the depth of the far side + 0.5), blocks_things.json
Atlas: 2 x 8 cells of 1024 x 256. In a cell, from the left: from +z, from -z (256 wide), from +x, from -x (160), from +y lying on its side (192; along it z, down it x). Depth runs from the face one looks at (0) to the opposite one (1); near > far: nothing there.
The last cell is the stamp: FROZEN in its red channel, the line under it in green."""
import json, os, sys, time; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
import things
OUT = f'{HERE}/../../../public/assets/models/convoy'; S = 2048; SS = 2; F = '/home/user/.toolchain/fonts'; FONT = dict(st=f'{F}/SairaStencilOne-Regular.ttf', bold=f'{F}/BarlowCondensed-Bold.ttf')
TILES = [(0, 256), (256, 256), (512, 160), (672, 160), (832, 192)]   # x, width in the cell
def frames(d):
    """For every tile: axis across (vector, size), axis down, axis into the block."""
    w, h, t = d; X, Y, Z = np.eye(3); return [(X, w, -Y, h, -Z, t), (-X, w, -Y, h, Z, t), (-Z, t, -Y, h, -X, w), (Z, t, -Y, h, X, w), (Z, t, X, w, -Y, h)]
def lettering(text, font, height):
    f = ImageFont.truetype(FONT[font], 120); b = f.getbbox(text); im = Image.new('L', (b[2] - b[0] + 8, b[3] - b[1] + 8)); ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), text, 255, f); return np.asarray(im, np.float32) / 255
def view(P, N, C, signs, fr, W, H):
    """Orthographic, both the nearest and the farthest surface. Returns colour, normal in the tile's frame, near, far."""
    ax, aw, ay, ah, az, ad = fr; w, h = W * SS, H * SS; near = np.full((h, w), 9., np.float32); far = np.full((h, w), -9., np.float32); col = np.zeros((h, w, 3), np.float32); nor = np.zeros((h, w, 3), np.float32); nor[..., 2] = 1
    U = (P @ ax / aw + .5) * w; VV = (P @ ay / ah + .5) * h; D = P @ az / ad + .5; NN = np.stack([N @ ax, N @ ay, -(N @ az)], -1)
    for i in range(len(P)):
        u, v, d = U[i], VV[i], D[i]; x0, x1, y0, y1 = max(0, int(np.floor(u.min()))), min(w, int(np.ceil(u.max())) + 1), max(0, int(np.floor(v.min()))), min(h, int(np.ceil(v.max())) + 1)
        if x1 <= x0 or y1 <= y0: continue
        a = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0])
        if abs(a) < 1e-6: continue
        gy, gx = np.mgrid[y0:y1, x0:x1]; px, py = gx + .5, gy + .5; l1 = ((px - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (py - v[0])) / a; l2 = ((u[1] - u[0]) * (py - v[0]) - (px - u[0]) * (v[1] - v[0])) / a; l0 = 1 - l1 - l2; m = (l0 >= -.02) & (l1 >= -.02) & (l2 >= -.02)
        if not m.any(): continue
        z = l0 * d[0] + l1 * d[1] + l2 * d[2]; s = (slice(y0, y1), slice(x0, x1)); far[s] = np.where(m & (z > far[s]), z, far[s]); k = m & (z < near[s]); near[s] = np.where(k, z, near[s]); n = l0[..., None] * NN[i][0] + l1[..., None] * NN[i][1] + l2[..., None] * NN[i][2]; col[s][k] = C[i]; nor[s][k] = np.where(n[k][:, 2:] < 0, -n[k], n[k])
    for text, at, n, up, height, ink, font in signs:   # lettering lies on whatever is there
        n, up, at = (np.array(tuple(q)) for q in (n, up, at)); up = up - n * (up @ n); up /= np.linalg.norm(up); r = np.cross(up, n)
        if -(n @ az) < .5: continue
        T = lettering(text, font, height); th, tw = T.shape; W2 = height * tw / th; gy, gx = np.mgrid[0:h, 0:w]; q = ax[None, None] * ((gx + .5) / w - .5)[..., None] * aw + ay[None, None] * ((gy + .5) / h - .5)[..., None] * ah; k = ((at - q) @ n) / (az @ n); q = q + az * k[..., None] - at; a = (q @ r) / W2 + .5; b = .5 - (q @ up) / height; m = (a > 0) & (a < 1) & (b > 0) & (b < 1) & (np.abs(near - ((at @ az) / ad + .5)) < .14); t = np.where(m, nd.map_coordinates(T, [np.clip(b, 0, 1) * (th - 1), np.clip(a, 0, 1) * (tw - 1)], order=1), 0)[..., None] * .92; c = np.array([((ink >> s) & 255) / 255 for s in (16, 8, 0)]) ** 2.2; col = col * (1 - t) + c * t
    return col, nor, near, far
def shade(col, near, scale):
    """Occlusion from the depth alone: darker than what lies round it, darker in the hollows."""
    hit = near < 2; d = np.where(hit, near, 1.0) * scale; o = np.zeros_like(d)
    for s, k in ((3, .9), (9, 1.4), (22, 1.0)): o += k * np.clip(d - nd.gaussian_filter(d, s) - .004, 0, .25)
    return col * np.clip(1 - 2.6 * o, .25, 1)[..., None] * (.94 + .12 * np.random.default_rng(1).random(d.shape))[..., None]
def down(a): h, w = a.shape[:2]; return a.reshape(h // SS, SS, w // SS, SS, *a.shape[2:]).mean((1, 3))
def spread(c, m):
    """Colour runs on past the edge, so that filtering and mipmaps find no black there."""
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return c[i[0], i[1]]
if __name__ == '__main__':
    A = np.zeros((S, S, 3), np.float32); ND = np.zeros((S, S, 4), np.float32); ND[..., 0:2] = .5; ND[..., 2] = 1; t0 = time.time(); info = {}
    for i, (name, dims, P, N, C, signs) in enumerate(things.make(sys.argv[1])):
        cx, cy = (i % 2) * 1024, (i // 2) * 256; lo, hi = P.min((0, 1)), P.max((0, 1)); info[name] = dict(cell=i, dims=dims, lo=[round(float(v), 3) for v in lo], hi=[round(float(v), 3) for v in hi]); print(f'[blocks] {name}: {len(P)} triangles, {np.round(lo, 2)} to {np.round(hi, 2)}, {time.time() - t0:.0f}s', flush=True); assert all(max(-lo[k], hi[k]) < dims[k] / 2 - .02 for k in range(3)), (name, lo, hi)
        for (tx, tw), fr in zip(TILES, frames(dims)):
            col, nor, near, far = view(P, N, C, signs, fr, tw, 256); hit = near < 2; col = shade(col, near, fr[5]); m = down(hit.astype(np.float32)); full = m > 0; c = down(col * hit[..., None]) / np.maximum(m, 1e-3)[..., None]; n = down(nor * hit[..., None]); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-3); s = (slice(cy, cy + 256), slice(cx + tx, cx + tx + tw))
            na = down(np.where(hit, near, 0)) / np.maximum(m, 1e-3); fa = down(np.where(hit, far, 0)) / np.maximum(m, 1e-3); ok = m > .3
            A[s] = spread(c, full); ND[s] = np.dstack([np.where(full, n[..., 0], 0) * .5 + .5, np.where(full, n[..., 1], 0) * .5 + .5, np.where(ok, na, 1), np.where(ok, fa, 0)])
    # the stamp: a rubber one, unevenly inked, with a frame
    im = Image.new('L', (1024, 256)); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT['st'], 178); b = f.getbbox('FROZEN'); d.text((512 - (b[0] + b[2]) / 2, 122 - (b[1] + b[3]) / 2), 'FROZEN', 255, f); d.rounded_rectangle((56, 14, 968, 242), 26, None, 255, 12); g = ImageFont.truetype(FONT['bold'], 34); u = 'BY ORDER  .  THE TRUSTEE'; b = g.getbbox(u); d.rectangle((512 - (b[2] - b[0]) / 2 - 18, 214, 512 + (b[2] - b[0]) / 2 + 18, 256), 0); d.text((512 - (b[0] + b[2]) / 2, 216), u, 255, g)
    r = np.random.default_rng(4); blot = nd.gaussian_filter(r.standard_normal((256, 1024)), 9); blot = np.clip(.9 + blot / blot.std() * .16, .45, 1) * np.clip(1.05 - .45 * (nd.gaussian_filter(r.standard_normal((256, 1024)), 2.2) > .30), 0, 1); A[1792:2048, 1024:] = (nd.gaussian_filter(np.asarray(im, np.float32) / 255, .7) * blot)[..., None]
    a8 = (np.clip(A, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8); a8[1792:2048, 1024:] = (np.clip(A[1792:2048, 1024:], 0, 1) * 255).astype(np.uint8); Image.fromarray(a8).save(f'{OUT}/blocks_a.webp', quality=88, method=6)
    q = ND.reshape(1024, 2, 1024, 2, 4); ND = q.mean((1, 3)); full = q[..., 3] > 0; ND[..., 2] = np.where(full.any((1, 3)), q[..., 2].min((1, 3)), 1); ND[..., 3] = q[..., 3].max((1, 3))   # half the size, and nothing thin is lost: a texel is solid if a quarter of it is
    ND[..., 3] = .5 + .5 * ND[..., 3]   # a browser multiplies by alpha and back when it decodes: under a half that would eat the other three channels
    Image.fromarray((np.clip(ND, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/blocks_nd.webp', lossless=True, method=6, exact=True); json.dump(info, open(f'{HERE}/blocks_things.json', 'w'), indent=1); print([(n, os.path.getsize(f'{OUT}/{n}') // 1024) for n in ('blocks_a.webp', 'blocks_nd.webp')], f'{time.time() - t0:.0f}s')
    if 'sheet' in sys.argv: Image.fromarray(a8).resize((1024, 1024)).save(sys.argv[sys.argv.index('sheet') + 1])
