// The Underwriter (train 7): doped silver cloth outside and in, gas cells under their nets, sheet girders with lightening holes, open gratings, enamel, ballast, decals. Imported by materials.js.
// Masks of everything here (tools/blender/ship/skit.py): r how much of the open sky gets there (square root of a share), b light of the working lamps (square root of a share of LAMP), g edge wear as everywhere,
// a belongs to each material (cloth: g is how loose it hangs). Moon, dusk and sky are live: r only says how much of them arrives. No brightness is baked into a colour.
import { Color, DoubleSide, MeshStandardMaterial } from 'three'; import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js';

/** Radiance of white paint that a stored 1 stands for: LAMP in skit.py. */ export const LAMP = 2.4;
/** What a decal atlas or a pattern is called. */ const ST = '../models/convoy/ship_';
/** uShipLamp: colour times strength of the baked lamps. uShipFill: a last remainder of light where no sky and no lamp gets to, so that nothing is a hole. uShipThrough: how much light one thickness of doped cotton lets through. */
export const shipGlobals = { uShipLamp: { value: new Color(1.06, 0.92, 0.72) }, uShipFill: { value: new Color(0.010, 0.012, 0.017) }, uShipThrough: { value: 0.085 }, /** Seconds and how hard it blows (1 as a rule): cloth moves by it. */ uShipWind: { value: { x: 0, y: 1 } } };
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] ship material: shader has changed,', what); return src.replace(a, b); };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', PAT = 'vec4 pnr = texture2D(tPatternNR, pu); vec3 pa = texture2D(tPatternA, pu).rgb;', DUST = '// Salt dust settles';
const PARS = /* glsl */`
  uniform vec3 uShipLamp, uShipFill; float wShipSky = 1.0, wShipLamp = 0.0;
  vec3 shipLight() { return uShipLamp * mix(vec3(1.05, 0.90, 0.74), vec3(1.0), smoothstep(0.03, 0.7, wShipLamp)) * wShipLamp; }`;
/** Give a wear shader the light of the ship. on: GLSL expression, 1 where the masks hold it. */
export function injectShipLight(s, on = '1.0') {
  s.uniforms.uShipLamp = shipGlobals.uShipLamp; s.uniforms.uShipFill = shipGlobals.uShipFill; const f = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}`);
  const g = swap(f, 'float cav = 1.0 - M.r;', `if (${on} > 0.5) { wShipSky = M.r * M.r; wShipLamp = M.b * M.b * ${LAMP.toFixed(2)}; M.b = 0.30 * (1.0 - M.r); M.r = 0.90 + 0.10 * M.r; } float cav = 1.0 - M.r;`, 'masks');
  s.fragmentShader = swap(g, TOTAL, `if (${on} > 0.5) { vec3 e = shipLight(); reflectedLight.indirectDiffuse *= wShipSky; reflectedLight.indirectDiffuse += diffuseColor.rgb * ((1.0 - 0.75 * wMetal) * e + uShipFill); reflectedLight.indirectSpecular *= mix(0.10, 1.0, smoothstep(0.0, 0.7, wShipSky)); reflectedLight.indirectSpecular += material.specularColorBlended * wMetal * e * 0.55; }\n${TOTAL}`, 'light sum');
}
/** Wear material under the lamps of the ship. */
export class ShipMaterial extends WearMaterial {
  constructor(p, name) { super({ rust: 0, dust: 0, wear: 0, grime: 0.25, ...p }); this.name = name; this.args = [p, name]; this.userData.keepMasks = true; }
  onBeforeCompile(s) { super.onBeforeCompile(s); injectShipLight(s); this.dress?.(s); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Ship' + this.name; }
  clone() { return new this.constructor(...this.args); }
}
const pars = (s, code) => { s.fragmentShader = swap(s.fragmentShader, 'void main() {', `${code}\nvoid main() {`, 'main'); }, extra = (s, code) => { s.fragmentShader = swap(s.fragmentShader, DUST, `${code}\n  ${DUST}`, 'dust'); };

// ── Cloth. Texture coordinates in metres: u round the hull, v along it; the texture holds two by two panels of 4 m with their taped seams, and in its alpha how thin the cloth is.
/** Doped silver cotton from outside. a: new cloth (1) or a patch and old dope (0). */
class SkinMaterial extends ShipMaterial {
  constructor(p = {}, name = 'M_a_skin') { super({ paint: 0xc3c8cc, paint2: 0xb2b7ba, rough: 0.42, metal: 0.5, grime: 0.22, normal: 0.05, pattern: ST + 'skin', patternScale: 1 / 8, patternNormal: 1.0, ...p }, name); this.args = [p, name]; }
  dress(s) {
    // It breathes between the frames, and rags (masks.g: how loose) flap.
    s.uniforms.uShipWind = shipGlobals.uShipWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uShipWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float t = uShipWind.x, k = uShipWind.y, big = length(modelMatrix[0].xyz); /* a model straight from its file is packed small and scaled up by its node */ vec3 q = position * big; float w = q.z * 0.41 + q.x * 0.27 + q.y * 0.33;
        vec2 hold = sin(uv * 0.7853982); hold *= hold; /* made fast at the seams, every 4 m, or they would open */
        vec3 go = normal * (hold.x * hold.y * (0.022 * sin(t * 0.9 + w) + 0.010 * sin(t * 2.3 + w * 2.7)) + masks.g * (0.16 * sin(t * 6.1 + w * 3.0) + 0.07 * sin(t * 13.7 + w * 7.0))); go.z += masks.g * (0.22 + 0.10 * sin(t * 4.3 + w * 2.0)); transformed += go * k / big; }`);
    extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.013 + vec2(0.21, 0.67)), run = texture2D(tDetail, vec2(vWearUv.x * 0.011, vWearUv.y * 0.16)); col *= 0.86 + 0.24 * far.b; col = mix(col, col * vec3(0.80, 0.78, 0.74), 0.55 * smoothstep(0.5, 0.95, far.g)); col *= 1.0 - 0.13 * smoothstep(0.55, 0.9, run.a); wRough = clamp(wRough + 0.16 * (far.r - 0.5), 0.2, 0.9); }');
  }
}
defineMaterial('M_a_skin', () => new SkinMaterial());
/** The same cloth from within: one skin with the dusk behind it. Sun, moon and sky on its outer face come through, seams and frames stay dark. */
class LiningMaterial extends SkinMaterial {
  constructor() { super({ paint: 0xb9b3a4, paint2: 0xa39c8c, rough: 0.8, metal: 0, grime: 0.3 }, 'M_a_lining'); }
  clone() { return new LiningMaterial(); }
  dress(s) {
    super.dress(s); s.uniforms.uShipThrough = shipGlobals.uShipThrough; pars(s, 'uniform float uShipThrough; float wThin = 1.0;'); s.fragmentShader = swap(s.fragmentShader, 'col *= pa * 1.7;', 'col *= pa * 1.7; wThin = texture2D(tPatternA, pu).a;', 'cloth');
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ vec3 outer = -normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), through = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
      through += directionalLights[0].color * (0.12 + 0.88 * max(dot(outer, directionalLights[0].direction), 0.0));
      #endif
      #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
      through += getIBLIrradiance(outer);
      #endif
      reflectedLight.indirectDiffuse += through * RECIPROCAL_PI * uShipThrough * (0.10 + 0.90 * wThin) * vec3(1.0, 0.90, 0.74); }\n${TOTAL}`, 'through');
  }
}
defineMaterial('M_a_lining', () => new LiningMaterial());
/** A gas cell pressed into its net: rope in diamonds, the cloth standing out between them. a: 1 inside the net, 0 bare cloth (a cell's own seams). */
const CELL = { paint: 0xdcdad0, paint2: 0xc6c2b4, rough: 0.62, metal: 0, grime: 0.3, normal: 0.05, pattern: ST + 'cell', patternScale: 1 / 1.8, patternNormal: 1.0 };
class CellMaterial extends ShipMaterial {
  constructor(name = 'M_a_cell') { super(CELL, name); this.args = [name]; }
  dress(s) { extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.045 + 0.3); col *= 0.82 + 0.32 * far.b; col = mix(col, col * vec3(0.86, 0.80, 0.70), 0.5 * smoothstep(0.45, 0.9, far.g)); }'); }
}
defineMaterial('M_a_cell', () => new CellMaterial());
/** A cell that sags: `position` and `normal` full, `aSlack` and `aSlackN` hanging. uCell: x how full, y seconds, z how much it breathes, w how hard it flutters (while it blows). */
export class BagMaterial extends CellMaterial {
  constructor() { super('M_a_bag'); this.side = DoubleSide; this.uCell = { value: { x: 1, y: 0, z: 1, w: 0 } }; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); bagVertex(s, this.uCell); s.uniforms.uCell = this.uCell; pars(s, 'uniform vec4 uCell;');
    // Without gas the cloth hangs in pleats that are finer than the mesh; on what lies flat they run every way.
    extra(s, '{ float loose = 1.0 - uCell.x, p = vWearUv.x * 8.5 + 1.8 * sin(vWearUv.y * 0.9 + vWearUv.x * 0.7) + 2.2 * d2.b, q = vWearUv.x * 3.1 + 1.3 * sin(vWearUv.y * 1.3); wN.x += loose * (0.85 * cos(p) + 0.45 * cos(q)); col *= 1.0 - loose * (0.30 * smoothstep(0.1, 1.0, -sin(p)) + 0.16 * smoothstep(0.2, 1.0, -sin(q))); }');
  }
  clone() { return new BagMaterial(); }
}
export const bagVertex = (s, u) => {
  s.uniforms.uCell = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSlack, aSlackN; uniform vec4 uCell;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(aSlackN, normal, uCell.x));')
    .replace('#include <begin_vertex>', `vec3 transformed; { float k = uCell.x, t = uCell.y, h = fract(sin(dot(position.xz, vec2(1.7, 3.1))) * 9.0); vec3 o = mix(aSlackN, normal, k); float wave = sin(t * 0.7 + position.x * 0.35 + position.z * 0.5) * 0.5 + sin(t * 1.13 + position.y * 0.6) * 0.5, flap = sin(t * 23.0 + position.y * 2.1 + position.x * 1.3) * sin(t * 17.0 + position.z * 1.9);
      transformed = mix(aSlack, position, k) + o * (uCell.z * (0.018 * k * wave + 0.05 * (1.0 - k) * wave) + uCell.w * 0.07 * flap); }`);
};
/** Rope netting with nothing behind it. */
class NetMaterial extends ShipMaterial {
  constructor() { super({ paint: 0x9b8a68, rough: 0.9, metal: 0, grime: 0.4, normal: 0.1, pattern: ST + 'net', patternScale: 1 / 1.2, patternNormal: 0.8, side: DoubleSide }, 'M_a_net'); }
  clone() { return new NetMaterial(); }
  dress(s) { holes(s, 'net'); }
}
/** Holes come out of the alpha of the pattern, a little fatter from afar so that thin things do not vanish. */
const holes = (s, what) => { s.fragmentShader = swap(s.fragmentShader, PAT, `vec4 pnr = texture2D(tPatternNR, pu), pp = texture2D(tPatternA, pu); vec3 pa = pp.rgb; { vec2 px = fwidth(pu) * 512.0; if (pp.a < mix(0.5, 0.22, clamp(max(px.x, px.y) * 0.25 - 0.25, 0.0, 1.0))) discard; }`, what); };
defineMaterial('M_a_net', () => new NetMaterial());
/** Sheet girders: a flanged hole in every bay. u 0..1 across the face, v in widths along it. */
class GirderMaterial extends ShipMaterial {
  constructor() { super({ paint: 0xbcc3c7, rough: 0.45, metal: 0.4, grime: 0.3, normal: 0.05, pattern: ST + 'girder', patternScale: 1, patternNormal: 1.0, side: DoubleSide }, 'M_a_girder'); }
  clone() { return new GirderMaterial(); }
  dress(s) { holes(s, 'girder'); }
}
defineMaterial('M_a_girder', () => new GirderMaterial());
/** Open grating, worked out per pixel: standing bars 7 cm apart, 3 cm deep. One looks down through it and along it one sees only bars, which is what makes a walk lighter than the void under it.
 *  `glass` in its name keeps it in the bullet mesh although it is transparent (core/geometry.js); vehicle.js says it is grating. a: bars across x (1) or across z (0). */
class GrateMaterial extends ShipMaterial {
  constructor() { super({ paint: 0xd2d7d8, rough: 0.55, metal: 0.25, grime: 0.25, normal: 0.05, side: DoubleSide }, 'M_a_grateglass'); this.transparent = true; this.depthWrite = true; }
  clone() { return new GrateMaterial(); }
  dress(s) {
    pars(s, /* glsl */`
      float grateOne(float a, float b, float t) { return max(min(b, t) - max(a, 0.0), 0.0); }
      float grateLine(float u, float w, float t) { float a = u - w * 0.5, b = u + w * 0.5; return clamp((grateOne(a, b, t) + grateOne(a - 1.0, b - 1.0, t) + grateOne(a + 1.0, b + 1.0, t)) / w, 0.0, 1.0); }
      float bars(float p, float step_, float thick, float drop) { float u = p / step_, w = max(fwidth(u), 0.002), t = clamp((thick + drop) / step_, 0.0, 1.0); float far = smoothstep(0.45, 1.0, w); return mix(grateLine(fract(u), min(w, 1.0), t), t, far); }`);
    extra(s, /* glsl */`{ vec3 V = normalize(vWearWorld - cameraPosition); float dn = max(abs(V.y), 0.02); vec2 g = vWearUv, d = abs(V.xz) / dn; if (M.a < 0.5) { g = g.yx; d = d.yx; }
      float top = bars(g.y, 0.07, 0.008, 0.0), side = bars(g.y, 0.07, 0.008, 0.030 * d.y), cross_ = bars(g.x, 0.42, 0.012, 0.012 * d.x), a = 1.0 - (1.0 - side) * (1.0 - cross_), lit = clamp((top + cross_ * 0.7) / max(a, 0.02), 0.0, 1.0);
      col *= mix(0.62, 1.0, max(lit, smoothstep(1.2, 5.0, d.y))); diffuseColor.a = a; if (a < 0.02) discard; }`);
  }
}
defineMaterial('M_a_grateglass', () => new GrateMaterial());
/** Plate of the trim deck and of thresholds: chequered aluminium. Its name must not say so, or a bullet would hear a grating. */
class PlateMaterial extends ShipMaterial {
  constructor() { super({ paint: 0xc4cbce, paint2: 0xa3abb0, rough: 0.5, metal: 0.3, grime: 0.36, normal: 0.12, pattern: 'tread', patternScale: 0.55, patternNormal: 0.7 }, 'M_a_plate'); }
  clone() { return new PlateMaterial(); }
  /** The pattern was made for dark hauler decks: here it only shades. Trodden darker in broad tracks. */
  dress(s) { s.fragmentShader = swap(s.fragmentShader, 'col *= pa * 1.7;', 'col *= mix(vec3(0.60), pa, 0.30) * 1.7;', 'plate'); extra(s, '{ vec4 far = texture2D(tDetail, vWearUv * 0.021 + 0.17); col *= 0.84 + 0.26 * far.b; col *= 1.0 - 0.22 * smoothstep(0.55, 0.95, far.g); }'); }
}
defineMaterial('M_a_plate', () => new PlateMaterial());
/** Ballast: the salt the premiums were paid in, pressed into blocks. */
defineMaterial('M_a_salt', () => new ShipMaterial({ paint: 0xe9e4da, paint2: 0xd6cfc2, rough: 0.85, metal: 0, grime: 0.4, normal: 0.12, pattern: '../models/convoy/pit_floor', patternScale: 1 / 2.2, patternNormal: 0.8 }, 'M_a_salt'));

// Paints and metals, folded into the palette (palette.js): room 3 marks them as lit by the ship. One scheme: cool ivory enamel, slate, silver; amber only where something can be used.
const O = (name, p) => defineMaterial(`M_a_${name}`, { rough: 0.42, wear: 0.22, rust: 0, grime: 0.32, dust: 0, normal: 0.10, bare: 0xb4b8ba, room: 3, ...p });
O('ivory', { paint: 0xe2e4dc }); O('pale', { paint: 0xc2cbd0 }); O('slate', { paint: 0x47535d }); O('ink', { paint: 0x161b20, rough: 0.5, wear: 0.1 }); O('alu', { paint: 0xb6bbbe, rough: 0.4, metal: 0.6, wear: 0.05 }); O('dull', { paint: 0x676d71, rough: 0.55, metal: 0.7, wear: 0.1 }); O('wire', { paint: 0x7c8083, rough: 0.4, metal: 0.9, wear: 0 }); O('bright', { paint: 0xc9cccd, rough: 0.2, metal: 1, wear: 0, grime: 0.15 });
O('amber', { paint: 0xd08a16, wear: 0.35 }); O('wax', { paint: 0x8e0f3a, rough: 0.3 }); O('rope', { paint: 0x8f7f60, rough: 0.95, wear: 0, normal: 0.6 }); O('rubber', { paint: 0x1c1f22, rough: 0.85, wear: 0, normal: 0.5 }); O('brass', { paint: 0xb79248, rough: 0.3, metal: 1, wear: 0 }); O('black', { paint: 0x050607, rough: 1, wear: 0, grime: 0, normal: 0 });
const glow = (c, k) => () => { const m = new MeshStandardMaterial({ color: 0x050505, roughness: 0.6, emissive: new Color(c), emissiveIntensity: k }); m.userData.glow = k; return m; };
/** The Underwriter's own light, on whatever of its lamps are in the models of ship art. */ defineMaterial('M_glow_wax', glow(0xd4145a, 2.2));
let signs = null;
defineMaterial('M_decal_a', () => {
  if (signs) return signs; signs = new MeshStandardMaterial({ map: sharedTexture(ST + 'signs', true), transparent: true, roughness: 0.45, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  signs.onBeforeCompile = (s) => {
    s.uniforms.uShipLamp = shipGlobals.uShipLamp; s.uniforms.uShipFill = shipGlobals.uShipFill; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vShip; varying float vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShip = masks.rb; vFlat = step(0.9, normalize(mat3(modelMatrix) * normal).y);');
    /* the seal painted on the trim deck: trodden and faded, or it looks like a stamp of the boss that has half cooled */ const WORN = '#include <map_fragment>\nif (vFlat > 0.5) { float red = smoothstep(0.02, 0.12, diffuseColor.r - 1.4 * max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(dot(diffuseColor.rgb, vec3(0.3333))), diffuseColor.rgb, 0.42) * 0.62, red); }';
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vShip; varying float vFlat;${PARS}`).replace('#include <map_fragment>', WORN), TOTAL, `wShipSky = vShip.x * vShip.x; wShipLamp = vShip.y * vShip.y * ${LAMP.toFixed(2)}; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * wShipSky + diffuseColor.rgb * (shipLight() + uShipFill); reflectedLight.indirectSpecular *= wShipSky;\n${TOTAL}`, 'signs');
  }; signs.customProgramCacheKey = () => 'shipSigns'; return signs;
});
