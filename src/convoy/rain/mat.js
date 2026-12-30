// Paint and stuff of what the rain works (tools/blender/stones/gear.py). Plain wear materials, folded into the convoy's palette; iron, brass, ink and the amber lamp are those of the locks, the boards of the plates those of the ice works.
import '../water/mat.js'; import '../ice/mat.js'; import { defineMaterial } from '../../render/materials.js';
const R = (name, p) => defineMaterial(`M_r_${name}`, { rough: 0.6, wear: 0.2, rust: 0, grime: 0.4, dust: 0, normal: 0.25, bare: 0x8f9298, frost: 0, ...p });
/** Lead that has never been wet: blue-grey, dull, bright where it has been scraped. */ R('lead', { paint: 0x79828c, metal: 0.45, rough: 0.55, wear: 0.35 });
/** The granite of what hangs: dark, as everything is that does not melt. */ R('granite', { paint: 0x6b6d6f, rough: 0.72, wear: 0.3, bare: 0x77787a, normal: 0.5 });
/** Bone, horn, pages. */ R('pale', { paint: 0xb9b19c, rough: 0.6, wear: 0.1, grime: 0.3 });
