"""Measure what was shipped: python check.py [prefix]. Decodes every file and reports clipping, DC, clicks at loop seams, silence before the attack, and size."""
import json, subprocess, sys
import numpy as np
from dsp import *
def load(f): p = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(OUT / f), '-f', 'f32le', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(p, np.float32).astype(float)
def seam(x, a, n):
    """Largest sample step across the loop point against the largest step anywhere else in the loop."""
    y = np.concatenate([x[a + n - 400:a + n], x[a:a + 400]]); d = np.abs(np.diff(y)); t = np.abs(np.diff(x[a + 500:a + n - 500])); return float(d[396:403].max() / max(np.percentile(t, 99.99), 1e-9)), float(np.sqrt(np.mean((x[a + n:a + n + 2000] - x[a:a + 2000]) ** 2)) / max(rms(x[a:a + 2000]), 1e-9))
if __name__ == '__main__':
    m = json.loads(MANIFEST.read_text()); bad = 0; size = 0; count = 0; pre = sys.argv[1] if len(sys.argv) > 1 else ''
    for sec, es in m.items():
        for name, e in es.items():
            for f in e['files']:
                size += (OUT / f).stat().st_size; count += 1
                if pre and not name.startswith(pre): continue
                raw = load(f); ch = e.get('ch', 1 if sec == 'voice' else 2); x = raw.reshape(-1, ch).T; pr = []; pk = np.abs(x).max()
                if (np.abs(x) >= 1.0).sum() > 400: pr.append(f'{int((np.abs(x) >= 1.0).sum())} samples over full scale')
                if abs(x.mean()) > 0.015: pr.append(f'DC {x.mean():.4f}')
                if 'loop' in e:
                    for c in x: s, er = seam(c, N(e['loop'][0]), N(e['loop'][1])); s > (1.15 if sec == 'sfx' else 2.5) and pr.append(f'seam step {s:.2f}'); er > 0.6 and pr.append(f'loop does not repeat ({er:.2f})')
                elif sec == 'sfx': on = np.argmax(np.abs(x).max(0) > pk * 0.05) / SR; on > 0.03 and not name.startswith(('longbow_ch', 'boss_', 'lance_ch', 'metal_g', 'thunder', 'lancer_ch', 'kestrel_tail', 'melee_swing', 'dash', 'heal', 'battery_o', 'horn', 'skitter_s', 'grenade_t', 'weapon_swap', 'auditor_hook', 'ember_', 'train_pass', 'thumper_inc', 'works_whistle', 'tube_whoosh', 'blinds_', 'cell_sag', 'gust_warn', 'hull_creak', 'settle_valve', 'ship_settle', 'writer_lantern', 'writer_level', 'writer_sweep', 'writer_tip', 'barge_creak', 'gate_creak', 'receiver_jib_down', 'receiver_sweep', 'trustee_settle', 'trustee_snap_warn', 'trustee_swing', 'pan_boil', 'condenser_drink', 'crown_sweep', 'crown_tribute', 'load_fall', 'lift_salvage')) and pr.append(f'starts {on * 1000:.0f} ms late')
                if pr: bad += 1; print(f, '; '.join(pr))
    print(f'{count} files, {size / 1e6:.1f} MB, {bad} with remarks')
