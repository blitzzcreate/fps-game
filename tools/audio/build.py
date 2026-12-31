"""Render effects: python build.py [name or prefix* ...] [--jobs 3] [--list] [--more]. No names renders everything.
--more adds takes to sounds that ship already (MORE in sfx_armoury.py) and leaves their first files alone.
 Needs numpy, scipy, soundfile, gcc and ffmpeg."""
import fnmatch, sys, time, traceback
from multiprocessing import Pool
import dsp, parts
from voicing import POST
import importlib
for m in ('sfx_guns', 'sfx_foley', 'sfx_robots', 'sfx_machines', 'sfx_ui', 'sfx_char', 'sfx_auditor', 'sfx_run', 'sfx_armoury', 'sfx_yard', 'sfx_dispatch', 'sfx_town', 'sfx_paymaster', 'sfx_office', 'sfx_chairman', 'sfx_pit', 'sfx_numberone', 'sfx_air', 'sfx_writer', 'sfx_cut', 'sfx_receiver', 'sfx_works', 'sfx_trustee', 'sfx_station', 'sfx_charge', 'sfx_minster', 'sfx_crown', 'sfx_lodestar', 'sfx_lift'):
    try: importlib.import_module(m)
    except ModuleNotFoundError as e:
        if e.name != m: raise
def voiced(name, x, loop):
    p = POST.get(name)
    if not p: return x
    if loop: return parts.settle(x, p['t'], win=p['win'], amount=p['amount'])
    x = dsp.match(x, p['t'], p['win'], p['amount']); return dsp.limit(dsp.clip(dsp.norm(x, p['push']), 1.0), -1.0, 0.0008, 0.03)
def extra(name):
    n, fns = getattr(sys.modules.get('sfx_armoury'), 'MORE', {}).get(name, (0, [])); return n, [voiced(name, f(dsp.rng(name, n + k)), False) for k, f in enumerate(fns)]
def more(name):
    """Append the extra takes behind the shipped ones: no older file is opened for writing."""
    t = time.time()
    try: n, takes = extra(name); e = dsp.extend(name, n, takes, q=parts.REG[name]['q']); dsp.flush('sfx'); return name, e, dsp.stats(takes[0]), time.time() - t, None
    except Exception: return name, None, None, time.time() - t, traceback.format_exc()[-600:]
def one(name):
    s = parts.REG[name]; t = time.time()
    try: takes = [voiced(name, s['fn'](dsp.rng(name, i), i), s['loop']) for i in range(s['takes'])] + extra(name)[1]; e = dsp.export(name, takes, loop=s['loop'], q=s['q'], peak_db=s['peak']); dsp.flush('sfx'); st = dsp.stats(takes[0]); return name, e, st, time.time() - t, None
    except Exception: return name, None, None, time.time() - t, '\n'.join(l[:220] for l in traceback.format_exc().splitlines()[-6:])
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 3
    if '--jobs' in a: i = a.index('--jobs'); jobs = int(a[i + 1]); del a[i:i + 2]
    if '--list' in a: print('\n'.join(parts.REG)); sys.exit()
    add = '--more' in a; a = [x for x in a if x != '--more']; pool = sys.modules['sfx_armoury'].MORE if add else parts.REG
    names = [n for n in pool if not a or any(fnmatch.fnmatch(n, p) for p in a)]; bad = 0
    with Pool(jobs) as p:
        for n, e, s, t, err in p.imap_unordered(more if add else one, names):
            if err: bad += 1; print('FAILED', n, err, flush=True)
            else: print(f"{n:20s} x{len(e['files'])} {s['dur']:6.2f}s crest {s['crest']:5.1f} loud {s['loud']:6.1f} cen {s['centroid']:5d} dc {s['dc']:.4f} oct {s['oct']} | {s['decay']}{' CLICKS ' + str(s['clicks'][:5]) if 0 < len(s['clicks']) < 6 else ''}", flush=True)
    print(len(names) - bad, 'ok', bad, 'failed'); sys.exit(1 if bad else 0)
