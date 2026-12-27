// Paint used only by the yard's hazards: the plate one shoots at, and the insulators.
import { MeshStandardMaterial } from 'three'; import { defineMaterial } from '../../render/materials.js';
// Enamel with a light of its own, so that it reads as `usable` in the shade as well.
defineMaterial('M_points', () => new MeshStandardMaterial({ color: 0xff9d12, roughness: 0.4, emissive: 0xff7a08, emissiveIntensity: 0.42 }));
defineMaterial('M_porcelain', { paint: 0xe6dfcc, rough: 0.16, wear: 0.05, rust: 0.05, grime: 0.5, dust: 0.15 });
// Greased slide chairs and tie bars: nothing white settles on them.
defineMaterial('M_chair', { paint: 0x2b2723, rough: 0.5, metal: 0.6, wear: 0.4, rust: 0.45, grime: 0.8, dust: 0.03 });
defineMaterial('M_blade', { paint: 0xa9a59b, rough: 0.44, metal: 1, wear: 0.1, rust: 0.12, grime: 0.25, dust: 0.03 });
// Sign paint: letters and arrows stay readable however dusty the yard is.
defineMaterial('M_ink', () => new MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.6 }));
