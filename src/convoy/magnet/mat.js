// Paint and stuff of the coils and their plates. Plain wear materials, folded into the convoy's palette. Yellow with black is whatever belongs to a coil: its housing, the edge of its plating, its stanchions. The violet of a live one is nobody's paint: it is light (gear.js, skins.js).
import { defineMaterial } from '../../render/materials.js';
const m = (name, p) => defineMaterial(`M_magnet_${name}`, { rough: 0.55, wear: 0.4, rust: 0.2, grime: 0.55, dust: 0, normal: 0.3, frost: 0, ...p });
m('yellow', { paint: 0xd39a14, rough: 0.46, wear: 0.62, rust: 0.42, grime: 0.6, bare: 0x8c6a4a });
m('black', { paint: 0x15171a, rough: 0.5, wear: 0.5, rust: 0.25 });
m('iron', { paint: 0x34373b, metal: 0.75, rough: 0.42, wear: 0.55, rust: 0.22, bare: 0x9a9c9f });
/** The pole: worn bright by what has come to it. */ m('pole', { paint: 0x74777b, metal: 0.92, rough: 0.34, wear: 0.5, rust: 0.12, grime: 0.5 });
m('winding', { paint: 0x8f4c26, metal: 0.8, rough: 0.4, wear: 0.15, rust: 0, grime: 0.6 });
/** Plating: bare plate that boots have been up, colder and paler than the oxide round it. */ m('plate', { paint: 0x757c84, metal: 0.72, rough: 0.5, wear: 0.45, rust: 0.55, grime: 0.7, normal: 0.45 });
m('rivet', { paint: 0x8b9096, metal: 0.85, rough: 0.4, wear: 0.3, rust: 0.6, grime: 0.6 });
m('cream', { paint: 0xc9bb98, rough: 0.5, wear: 0.55, rust: 0.4 });
