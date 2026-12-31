// The Lift's own materials, seven of them. The glow is one instance with uniforms, so the fight can drive the lamp of the cab, the windings behind each plate of wreck, the soles of its feet and the pole in the middle of its face.
// It tells its parts apart by the rest position of the vertex (rig.json's frame), which core/geometry.js toSkinned() keeps: move a winding in the model and its rule here has to move too.
import { Color, MeshStandardMaterial, Vector4 } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

const def = (name, p) => defineMaterial(name, () => new WearMaterial(p));
/** The yellow of the ship's coil housings; its second colour is the black of the chequer and of the chevrons. */ def('M_lf_pot', { paint: 0xd89a14, paint2: 0x14161a, rough: 0.42, wear: 0.75, rust: 0.45, grime: 0.5, dust: 0.1, bare: 0xa8a49c });
/** Cream of the ship's upper works, for the cab and the steamer's; its second colour is red oxide. */ def('M_lf_cab', { paint: 0xd8cba8, paint2: 0x7c2c1c, rough: 0.5, wear: 0.6, rust: 0.6, grime: 0.55, dust: 0.1 });
/** The steamer: black topsides, and red lead below the waterline. */ def('M_lf_hull', { paint: 0x23292c, paint2: 0x8a3524, rough: 0.62, wear: 0.8, rust: 1.0, grime: 0.55, dust: 0.2, bare: 0x8c5a3c });
/** Legs, gantry, frames; its second colour is plain rust. */ def('M_lf_iron', { paint: 0x4a5054, paint2: 0x6e3f28, rough: 0.5, metal: 0.45, wear: 0.65, rust: 0.55, grime: 0.5, dust: 0.1, bare: 0xb0aca4 });
/** Wire, links, pole shoes; its second colour is brass. */ def('M_lf_chain', { paint: 0x8a8680, paint2: 0xb48a43, rough: 0.36, metal: 0.85, wear: 0.4, rust: 0.3, grime: 0.55, dust: 0.05 });
/** What it has picked up: grey green, and orange. */ def('M_lf_junk', { paint: 0x5d6c64, paint2: 0xa8501e, rough: 0.58, wear: 0.8, rust: 0.8, grime: 0.55, dust: 0.15, bare: 0x9a7a5c });

/** Its field is lodestone, like the ship's coils; what may be shot is iron that carries more than it can, and that is orange-white, never violet. uLamp: the one lamp of the cab; uWind: all of its winding, dim; uWreck: the winding behind each plate of wreck; uFoot: each sole; uCore: the pole in the middle. 1 while a thing is open, more is a hit. */
export const lamps = { uClock: { value: 0 }, uLamp: { value: 0 }, uWind: { value: 0 }, uCore: { value: 0 }, uFoot: { value: new Vector4() }, uWreck: { value: new Float32Array(6) } };
defineMaterial('M_lf_glow', () => {
  const m = new MeshStandardMaterial({ emissive: new Color(1, 1, 1), emissiveIntensity: 1, color: 0x17131f, roughness: 0.3, metalness: 0 }); m.name = 'M_lf_glow'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, lamps); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uClock, uLamp, uWind, uCore, uWreck[6]; uniform vec4 uFoot;').replace('#include <emissivemap_fragment>', `{ const vec3 INK = vec3(0.2, 0.085, 1.0), IRON = vec3(1.0, 0.36, 0.07), WHITE = vec3(1.0, 0.8, 0.52); vec3 p = vRest; float g = 0.0, field = uWind, r = length(p.xz), a = atan(p.x, p.z);
      if (p.y > 3.2) totalEmissiveRadiance = vec3(1.0, 0.83, 0.55) * uLamp * 2.6;
      else { if (r < 1.0) { g = uCore * (0.9 + 0.1 * sin(uClock * 9.0)); field *= 0.7; } else if (p.y < -0.7) { g = a > 0.0 ? (a < 1.5708 ? uFoot.x : uFoot.y) : (a < -1.5708 ? uFoot.z : uFoot.w); field = min(g, 0.3); }
        else { int n = int(floor((a < 0.0 ? a + 6.2831853 : a) / 1.0471976)); for (int i = 0; i < 6; i++) if (i == n) g = uWreck[i]; field *= 0.8 + 0.2 * sin(p.y * 24.0 - uClock * 6.0); }
        float hot = smoothstep(0.3, 0.9, g); totalEmissiveRadiance = INK * (0.02 + field * 1.5) * (1.0 - hot) + mix(IRON, WHITE, clamp(g - 0.7, 0.0, 1.0)) * g * 1.9 * hot; } }`);
  }; m.customProgramCacheKey = () => 'M_lf_glow'; return m;
});
