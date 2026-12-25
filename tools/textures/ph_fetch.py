"""Download CC0 assets from Poly Haven into a local cache (outside the repo).
Usage: ph_fetch.py tex <asset> [res]   |  hdri <asset> [res]  |  model <asset> [res]
Import: from ph_fetch import tex, hdri, model
"""
import json, os, sys, urllib.request
CACHE = os.environ.get('PH_CACHE', '/home/user/.toolchain/cache/ph')
UA = {'User-Agent': 'game-asset-fetch'}

def _get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()

def _files(a):
    p = f'{CACHE}/{a}.json'
    if not os.path.exists(p):
        os.makedirs(CACHE, exist_ok=True); open(p, 'wb').write(_get('https://api.polyhaven.com/files/' + a))
    return json.load(open(p))

def _save(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True); d = _get(url); open(path + '.part', 'wb').write(d); os.replace(path + '.part', path)
    return path

def tex(a, res='1k', maps=('Diffuse', 'nor_gl', 'arm', 'Displacement')):
    """Returns {map: path}. arm = AO, roughness, metalness."""
    f = _files(a); out = {}
    for m in maps:
        if m in f and res in f[m]:
            fmt = 'jpg' if 'jpg' in f[m][res] else 'png'; out[m] = _save(f[m][res][fmt]['url'], f'{CACHE}/{a}/{a}_{m}_{res}.{fmt}')
    return out

def hdri(a, res='2k'):
    return _save(_files(a)['hdri'][res]['hdr']['url'], f'{CACHE}/{a}/{a}_{res}.hdr')

def model(a, res='1k'):
    """Downloads the glTF with textures; returns the .gltf path."""
    g = _files(a)['gltf'][res]['gltf']; base = f'{CACHE}/{a}/gltf_{res}'; p = _save(g['url'], f'{base}/{a}.gltf')
    for rel, inc in g.get('include', {}).items(): _save(inc['url'], f'{base}/{rel}')
    return p

if __name__ == '__main__':
    kind, a, *r = sys.argv[1:]; print({'tex': tex, 'hdri': hdri, 'model': model}[kind](a, *r))
