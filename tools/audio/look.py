"""Contact sheet of spectrograms for sounds that cannot be auditioned: python look.py out.png a.wav b.mp3 ... [--sec 2] [--cols 3]
Top strip: waveform. Below: log-frequency spectrogram 30 Hz-20 kHz, 80 dB range, lines at 100 Hz, 1 kHz, 10 kHz and every 0.5 s."""
import struct, subprocess, sys, zlib
from pathlib import Path
import numpy as np
from dsp import SR, mono, read_wav, stats, TMP

def png(path, rgb): h, w, _ = rgb.shape; raw = np.concatenate([np.zeros((h, 1), np.uint8), rgb.reshape(h, -1)], 1).tobytes(); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b''))
CM = np.array([[4, 4, 12], [40, 14, 84], [122, 28, 109], [196, 52, 80], [240, 112, 32], [252, 186, 40], [252, 253, 190]], float)
def cmap(v): v = np.clip(v, 0, 1) * (len(CM) - 1); i = np.minimum(v.astype(int), len(CM) - 2); f = (v - i)[..., None]; return (CM[i] * (1 - f) + CM[i + 1] * f).astype(np.uint8)
def panel(x, w=420, h=230, sec=None, wave=44):
    x = mono(x); x = x[:int(sec * SR)] if sec else x; img = np.full((h, w, 3), 10, np.uint8); L = len(x) / SR; full = sec or L; W = max(8, min(w, int(w * L / full))); nf = 2048; hop = max(1, len(x) // W)
    p = np.concatenate([np.zeros(nf // 2), x, np.zeros(nf)]); win = np.hanning(nf); S = np.abs(np.fft.rfft(np.stack([p[i * hop:i * hop + nf] * win for i in range(W)]), axis=1)) / (nf / 4); wins = np.hanning(256); S2 = np.abs(np.fft.rfft(np.stack([p[i * hop + nf // 2 - 128:i * hop + nf // 2 + 128] * wins for i in range(W)]), nf, axis=1)) / 64
    H = h - wave; f = 30 * (20000 / 30) ** (np.arange(H)[::-1] / (H - 1)); b = np.clip(f * nf / SR, 0, nf / 2 - 1); i = b.astype(int); a = S[:, i] * (1 - (b - i)) + S[:, i + 1] * (b - i); s = S2[:, i] * (1 - (b - i)) + S2[:, i + 1] * (b - i); m = np.clip((np.log2(f / 700)) / 2 + 0.5, 0, 1); d = 20 * np.log10(np.maximum(a * (1 - m) + s * m, 1e-7)); img[wave:, :W] = cmap((d.T + 86) / 80)
    for fr in (100, 1000, 10000): y = wave + int(np.argmin(abs(f - fr))); img[y, ::4] = 130
    for k in range(1, int(full / 0.5) + 1): X = int(k * 0.5 / full * w); img[wave::4, min(X, w - 1)] = 130 if k % 2 == 0 else 80
    for c in range(W): s_ = x[c * hop:(c + 1) * hop]; lo, hi = (s_.min(), s_.max()) if len(s_) else (0, 0); y0, y1 = int((1 - hi) * (wave - 4) / 2) + 2, int((1 - lo) * (wave - 4) / 2) + 2; img[max(0, y0):min(wave, y1 + 1), c] = (150, 200, 210)
    img[:, -1] = 60; img[-1] = 60; return img
def sheet(out, items, sec=None, cols=3, w=420, h=230):
    """items: [(label, signal)]"""
    rows = -(-len(items) // cols); img = np.zeros((rows * (h + 16), cols * w, 3), np.uint8); lab = []
    for k, (n, x) in enumerate(items): r, c = divmod(k, cols); y = r * (h + 16); img[y + 16:y + 16 + h, c * w:(c + 1) * w] = panel(x, w, h, sec); s = stats(x); lab.append((c * w + 4, y + 2, f"{n}  {s['dur']}s crest {s['crest']} loud {s['loud']} cen {s['centroid']}"))
    raw = TMP / 'sheet.png'; png(raw, img); q = lambda t: t.replace(':', '\\:').replace("'", ''); vf = ','.join(f"drawtext=text='{q(t)}':x={x}:y={y}:fontsize=12:fontcolor=white" for x, y, t in lab); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-vf', vf, str(out)], check=True); print('sheet', out)
if __name__ == '__main__':
    a = sys.argv[1:]; o = {}
    while any(k.startswith('--') for k in a): i = next(i for i, k in enumerate(a) if k.startswith('--')); o[a[i][2:]] = float(a[i + 1]); del a[i:i + 2]
    sheet(a[0], [(Path(f).stem, read_wav(f)) for f in a[1:]], sec=o.get('sec'), cols=int(o.get('cols', 3)))
