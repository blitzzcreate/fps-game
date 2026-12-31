// Robot paint. One material covers a whole robot: every vertex carries a surface index (see palette.json) in the alpha of its
// masks, so paint, cast steel, chrome, rubber, glass, eyes and lamps cost a single draw call. On top of the shared wear look
// (AO, edge wear, grime and dust from src/render/materials.js) it adds primer rings around paint chips, oil around the joints,
// soot that grows with damage, and up to eight bullet marks per robot that glow and cool down.
import { Color, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import { defineMaterial, sharedTexture, wearGlobals } from '../render/materials.js';
import PAL from './palette.json';

const MARKS = 8;
/** rough, metal, chips, rust per surface. Colours of paint, dark, accent and hull come from the scheme. */
const SURF = {
  dark: [0x24282b, 0.52, 0.1, 0.75, 0.22], paint: [0xc4500f, 0.44, 0.0, 0.95, 0.3], accent: [0xd09a12, 0.46, 0.0, 0.9, 0.3], steel: [0x85817a, 0.4, 0.95, 0.35, 0.22], cast: [0x35332f, 0.5, 0.85, 0.65, 0.2], chrome: [0xcfccc6, 0.13, 1.0, 0.0, 0.0], rubber: [0x141516, 0.84, 0.0, 0.0, 0.0], brass: [0xa8743c, 0.32, 1.0, 0.2, 0.0],
  glass: [0x05080a, 0.06, 0.1, 0.0, 0.0], eye: [0x120201, 0.25, 0.0, 0.0, 0.0], lamp: [0x2a2620, 0.25, 0.0, 0.0, 0.0], core: [0x1a0a02, 0.4, 0.0, 0.0, 0.0], heat: [0x5a4a40, 0.42, 0.9, 0.2, 0.55], blade: [0xa8a6a0, 0.24, 1.0, 0.25, 0.12], hull: [0xc4beb0, 0.52, 0.0, 0.8, 0.45], warn: [0x7d1a12, 0.48, 0.0, 0.85, 0.35],
};
/** Paint schemes. Each cast member has its own colour so types can be told apart before the shape is readable. */
export const SCHEMES = { // core: colour of the glowing core, orange unless given; own: other surfaces in a colour of their own; skin: or with their own rough, metal, chips, rust
  drudge: { paint: 0xc65a0e, dark: 0x23272a, accent: 0xcf9712, wear: 0.95, grime: 0.8, dust: 0.3 },
  skitter: { paint: 0xd39a10, dark: 0x1c1e20, accent: 0xc4500f, wear: 1.1, grime: 0.85, dust: 0.28 },
  bulwark: { paint: 0x74261a, dark: 0x23272a, accent: 0xcf9712, wear: 1.0, grime: 0.85, dust: 0.35 },
  wasp: { paint: 0x343a3f, dark: 0x17191b, accent: 0xc4500f, wear: 0.8, grime: 0.55, dust: 0.15 },
  lancer: { paint: 0x2c5f5d, dark: 0x22272a, accent: 0xc9c2b2, wear: 0.9, grime: 0.7, dust: 0.3 },
  // The Vesper's crew. They work at night and next to slag: pale enough to be read against black, sooty, no salt on them.
  stoker: { paint: 0x8a7860, dark: 0x1d1b1a, accent: 0xb4260e, wear: 1.0, grime: 1.0, dust: 0.06 },
  thumper: { paint: 0x7085a0, dark: 0x1d2023, accent: 0xcf9712, wear: 1.0, grime: 0.8, dust: 0.08 },
  mender: { paint: 0xcfcabb, dark: 0x1e2122, accent: 0x4a6b33, wear: 0.75, grime: 0.6, dust: 0.05, core: new Color(0.05, 1.0, 0.03) },
  // The yard's staff, seen in daylight: a hi-vis lime nobody else wears, and the green of a shunting engine with yellow and black ends. Some ballast dust.
  pointsman: { paint: 0x9aae0f, dark: 0x1a1c1e, accent: 0xc2360f, wear: 0.8, grime: 0.7, dust: 0.12 },
  coupler: { paint: 0x1f4a2c, dark: 0x191c1d, accent: 0xd8a010, wear: 1.05, grime: 0.9, dust: 0.14 },
  // Head Office's people, seen in hard noon light against white walls and sky. The lineman wears what is hung on cables so that aircraft see it: red with white bands. The bailiff
  // comes in black enamel with brass and cream plates and carries the company's ink blue lamp.
  lineman: { paint: 0xa3200f, dark: 0x1c1f22, accent: 0xd8a010, wear: 0.6, grime: 0.5, dust: 0.1 },
  bailiff: { paint: 0x1b2026, dark: 0x101215, accent: 0x9a7432, wear: 0.42, grime: 0.5, dust: 0.16, core: new Color(0.012, 0.05, 1.0) },
  // Indoors, in lamplight against oiled wood and grey concrete, and kept clean. The usher in claret livery with brass buttons; the registrar in ink-navy enamel with a clerk's green eyeshade, its ledger bound in red.
  usher: { paint: 0x780f22, dark: 0x171a22, accent: 0xc79232, wear: 0.4, grime: 0.42, dust: 0.03 },
  registrar: { paint: 0x2c4468, dark: 0x171a1e, accent: 0x1c7a48, own: { warn: 0x560f0d }, wear: 0.5, grime: 0.5, dust: 0.05 },
  // The pit's: older than anybody else's, mended, and salted white. The shotfirer in putty with a red bag that says what is in it; the hewer in the ochre of mine machinery. Its floodlight is the core colour, warm: plain white belongs to Number One.
  shotfirer: { paint: 0xa89a78, dark: 0x1e2020, accent: 0xb8240f, own: { warn: 0xa0140c }, wear: 0.95, grime: 0.8, dust: 0.5 },
  hewer: { paint: 0xa06c14, dark: 0x1f2123, accent: 0xc9b68c, wear: 1.15, grime: 0.95, dust: 0.6, core: new Color(1.0, 0.66, 0.34) },
  // The airship's, seen at dusk and by moonlight against pale cloth and dark sky, thinner and cleaner than anything the company built. The rigger in the zinc green of an aircraft's inside, its cord pale, the lamp on its clip in the insurer's
  // sealing-wax crimson. The adjuster in pearl grey with a black jacket collar and a bowler; the block it carries is salt, the palest thing on it.
  rigger: { paint: 0x86b48e, dark: 0x1a2126, accent: 0xc9a24a, own: { hull: 0xe6e0d0 }, wear: 0.5, grime: 0.4, dust: 0.03, core: new Color(0.66, 0.007, 0.1) },
  adjuster: { paint: 0xa9adb4, dark: 0x16181d, accent: 0xb98d3e, own: { hull: 0xddd6c8, warn: 0x4a1020 }, wear: 0.42, grime: 0.45, dust: 0.03 },
  // The Cut's, seen by lamplight against black water and wet stone, wood and copper where the others are sheet steel. The legger in the cream and red oxide of a painted boat over a pitched bottom, the palest thing on a pound. The diver in copper gone brown,
  // with verdigris at its seams, lead on its chest and tarred canvas at its joints; its lamp is a working lamp, warm.
  legger: { paint: 0xcdc3a6, dark: 0x14171a, accent: 0x8c2c18, own: { hull: 0xeae4d4, warn: 0x8c2c18 }, wear: 0.85, grime: 0.6, dust: 0.05 },
  diver: { paint: 0x4d7264, dark: 0x191a1b, accent: 0x5a5d62, own: { heat: 0x8e4a28, hull: 0x7d6b49, warn: 0xb0200f }, wear: 0.7, grime: 0.8, dust: 0.03, core: new Color(1.0, 0.72, 0.4) },
  // The ice works', seen against white ice in full sun, so dark and warm, with hazard paint. The packer in red oxide over tarred steel, the bands on it yellow. The sealer in the black green of an ammonia plant with bone-white seals on it, its tank in signal orange, since that is where to shoot;
  // its coat (surface hull) is rime.
  packer: { paint: 0x9c2f12, dark: 0x15181a, accent: 0xe0a010, own: { hull: 0xd9d2be, warn: 0x7d1a12 }, wear: 0.9, grime: 0.6, dust: 0.0 },
  sealer: { paint: 0x1f3a34, dark: 0x121516, accent: 0xd8a010, own: { hull: 0xd6e4ee, warn: 0xc23a0a }, skin: { hull: [0.72, 0, 0, 0] }, wear: 0.85, grime: 0.6, dust: 0.0, core: new Color(1.0, 0.45, 0.06) },
  // The electric works', seen on white ground under a black sky and in a brown hall. The jumper in lamp-black with red rubber to the elbows and the knees and copper on its back, brown porcelain for a head. The condenser in slate with brass on it, its feet in ivory glaze: that is where to shoot. What glows on both is the
  // current itself, vitriol blue, and only while there is any: robots drive uState.w for it.
  jumper: { paint: 0x2b2926, dark: 0x141414, accent: 0xb5763a, own: { warn: 0x8c2611, hull: 0xe2d8bf, heat: 0x5e2c14, brass: 0xc2703a }, skin: { warn: [0.62, 0, 0.12, 0], heat: [0.14, 0, 0.1, 0] }, wear: 0.8, grime: 0.55, dust: 0.22, core: new Color(0.023, 0.107, 1.0) },
  condenser: { paint: 0x474d52, dark: 0x17191b, accent: 0xa87a34, own: { warn: 0xb02c12, hull: 0xeee6d2, heat: 0x5e2c14, brass: 0xb5702f }, skin: { hull: [0.13, 0, 0.14, 0], heat: [0.14, 0, 0.1, 0] }, wear: 0.8, grime: 0.55, dust: 0.22, core: new Color(0.023, 0.107, 1.0) },
  // The minster's, seen in the rain and by lamplight against white salt: dark, and wet, with no dust on them. The verger in a gown of violet-black with a purple facing, white bands and brass; its umbrella (surface heat) is lead, the grey of the roofs. The mason in tarred timber and rust over a leather apron;
  // what it wears (surface hull) is salt stone like the walls, and the lantern on its hod is a warm one.
  verger: { paint: 0x2c1b38, dark: 0x131217, accent: 0x7a3a8c, own: { heat: 0x6d767d, hull: 0xe4e0d6, warn: 0x4a2a14, brass: 0xb98a3a, glass: 0x1c2a30 }, skin: { heat: [0.46, 0.45, 0.1, 0.0], warn: [0.4, 0, 0.2, 0] }, wear: 0.45, grime: 0.45, dust: 0.0 },
  mason: { paint: 0x6a3d20, dark: 0x191817, accent: 0xb98d2e, own: { hull: 0xe9eae6, heat: 0x4a3423, warn: 0x8c2611 }, skin: { hull: [0.5, 0, 0, 0], heat: [0.7, 0, 0.25, 0] }, wear: 0.9, grime: 0.75, dust: 0.0, core: new Color(1.0, 0.66, 0.34) },
  // The Lodestar's, seen in a low sun over red oxide and rust, and by sodium lamps in the hold. The brass hand is one casting: its "paint" is brass, its accent verdigris, what lies deep (surface heat) dark bronze; nothing chips or rusts on it, and it is the only yellow metal among the robots. The keeper wears the cream and black of the ship's own
  // coil housings, so that what one sees first is the magnet (surface warn), in the red of the schoolbook with bare steel poles. Between those, and in the winding on its back, lodestone violet: that is where the field is.
  brasshand: { paint: 0xe3b468, dark: 0x1b1812, accent: 0x4f8f7c, own: { brass: 0xf0c56a, heat: 0x6e4a22, hull: 0xe9d9a8 }, skin: { paint: [0.25, 0.86, 0, 0], brass: [0.13, 1, 0, 0], heat: [0.42, 0.8, 0, 0], accent: [0.6, 0.25, 0.15, 0] }, wear: 0.6, grime: 0.42, dust: 0.0 },
  keeper: { paint: 0xcfc3a2, dark: 0x17181a, accent: 0xe0a312, own: { warn: 0xc4160e, brass: 0xb8692e, steel: 0xb9bcc0 }, skin: { warn: [0.34, 0, 0.5, 0.1], steel: [0.3, 0.9, 0.15, 0.1] }, wear: 0.9, grime: 0.7, dust: 0.0, core: new Color(0.2, 0.1, 1.0) },
};
const _c = new Color(), EYE = new Color(1.0, 0.045, 0.004), LAMP = new Color(1.0, 0.76, 0.48), CORE = new Color(1.0, 0.3, 0.03);

const VERT = /* glsl */`
attribute vec4 masks; varying vec4 vMasks; varying vec2 vWearUv; varying vec3 vWearWorld; varying vec3 vRest;
`;
const FRAG = /* glsl */`
varying vec4 vMasks; varying vec2 vWearUv; varying vec3 vWearWorld; varying vec3 vRest;
uniform sampler2D tDetail, tMicro, tRustA, tRustNR; uniform vec3 uSaltColor; uniform float uDustBoost, uWet;
uniform vec3 uPalC[16]; uniform vec4 uPalP[16]; uniform vec4 uAge; // wear, grime, dust, texture offset
uniform vec4 uState; uniform float uFade, uHoar; // soot, eye, lamp, core
uniform vec3 uEyeC, uLampC, uCoreC; uniform vec4 uBoreP, uBoreD; uniform vec4 uMark[${MARKS}]; uniform float uHeat[${MARKS}];
float wRough, wMetal, wAO; vec2 wN; vec3 wEmit;
`;
const MAP = /* glsl */`
{
  if (uFade > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uFade) discard;
  float bore = 9.0; if (uBoreP.w > 0.0) { vec3 bd = vRest - uBoreP.xyz; float al = dot(bd, uBoreD.xyz); if (abs(al) < 0.5) { bore = length(bd - al * uBoreD.xyz) / uBoreP.w; if (bore < 1.0) discard; } } // the coil rifle goes right through
  vec2 uv = vWearUv + uAge.w; vec4 d1 = texture2D(tDetail, uv * 0.9), d2 = texture2D(tDetail, uv * 0.23 + vec2(0.37, 0.61)); vec3 mic = texture2D(tMicro, uv * 1.6).xyz; vec4 M = vMasks; int pi = int(M.a * 15.0 + 0.5);
  vec3 paint = uPalC[pi]; vec4 P = uPalP[pi]; float cav = 1.0 - M.r, painted = step(P.y, 0.5) * step(0.2, P.x); wEmit = vec3(0.0);
  float n = clamp(mix(d1.g, d2.g, 0.35) + (d1.r - 0.5) * 0.25, 0.0, 1.0);
  // Chips: bare metal in the middle, a thin rim of dark primer around it.
  float cover = uAge.x * P.z * (0.03 + 0.07 * d2.b + 0.66 * M.g * (0.45 + 0.9 * d2.g)), chip = smoothstep(1.0 - cover - 0.03, 1.0 - cover + 0.03, n) * step(0.001, cover), prim = smoothstep(1.0 - cover - 0.13, 1.0 - cover - 0.05, n) * step(0.001, cover) * painted;
  paint *= 0.84 + 0.32 * d2.b; paint = mix(paint, vec3(dot(paint, vec3(0.33))) * 1.15, 0.16 * d2.r * painted);
  wRough = clamp(P.x + (mic.z - 0.5) * 0.5 * step(0.1, P.x) + (d1.b - 0.5) * 0.1, 0.04, 1.0); wMetal = P.y; wAO = pow(clamp(M.r, 0.0, 1.0), 1.25); wN = (mic.xy * 2.0 - 1.0) * mix(0.10, 0.32, painted) * step(0.1, P.x);
  vec3 col = mix(paint, vec3(0.10, 0.045, 0.03), prim * 0.75); col = mix(col, vec3(0.42, 0.40, 0.37) * (0.75 + 0.5 * d1.r), chip); wMetal = mix(wMetal, 0.95, chip); wRough = mix(wRough, 0.3 + 0.25 * mic.z, chip);
  // Rust bleeds from chips and creases.
  float rc = P.w * (0.06 + 0.5 * M.g + 0.45 * M.b + 0.4 * cav + 0.3 * smoothstep(0.55, 1.0, d2.b)), rk = smoothstep(1.0 - rc - 0.16, 1.0 - rc + 0.10, clamp(mix(d1.g, d1.a, 0.35) * 0.8 + d2.r * 0.2, 0.0, 1.0)) * step(0.001, rc) * (1.0 - 0.6 * chip * M.g);
  vec4 rnr = texture2D(tRustNR, uv * 0.8); col = mix(col, texture2D(tRustA, uv * 0.8).rgb * 0.95, rk); wMetal = mix(wMetal, 0.12, rk); wRough = mix(wRough, clamp(rnr.z + 0.1, 0.0, 1.0), rk); wN = mix(wN, (rnr.xy * 2.0 - 1.0) * 0.9, rk * 0.8);
  // Years of grime, with streaks running down, and glossy oil in the tightest creases.
  float streak = texture2D(tDetail, vec2(uv.x * 2.3, uv.y * 0.16)).g, matte = step(0.1, P.x); float gr = clamp(uAge.y * (0.75 * cav + 0.6 * M.b * (0.4 + 0.6 * d1.a) + 0.34 * smoothstep(0.52, 0.95, streak) * (0.4 + 0.6 * M.r) + 0.18 * smoothstep(0.45, 0.95, d2.a)), 0.0, 1.0) * matte; float oil = smoothstep(0.62, 0.95, cav) * matte;
  col *= mix(vec3(1.0), vec3(0.27, 0.225, 0.185), gr); wRough = mix(wRough, 0.86, gr * 0.65); wMetal *= 1.0 - 0.45 * gr; col = mix(col, vec3(0.012, 0.010, 0.008), oil * 0.6); wRough = mix(wRough, 0.24, oil * 0.6);
  // Salt dust on upward faces and low down.
  vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix); float up = smoothstep(0.35, 0.95, wn.y), low = smoothstep(0.42, 0.0, vRest.y);
  float dc = clamp((uAge.z + uDustBoost * 0.35) * (0.5 * up + 0.5 * low + 0.3 * cav * up), 0.0, 0.95) * matte, dn = clamp(d2.b * 0.42 + d1.r * 0.26 + d1.g * 0.20 + (mic.z - 0.5) * 0.9 + 0.06, 0.0, 1.0), du = smoothstep(1.0 - dc - 0.10, 1.0 - dc + 0.16, dn) * step(0.01, dc);
  col = mix(col, uSaltColor * (0.8 + 0.2 * d1.r), du * 0.85); wRough = mix(wRough, 0.93, du); wMetal *= 1.0 - du; wN *= 1.0 - 0.5 * du;
  // Rime (the ice works): on what looks up, in feathers from the edges, thin enough for the paint to show. Never on glass, eyes, lamps, cores or a weak point.
  if (uHoar > 0.0 && pi != 8 && pi != 9 && pi != 10 && pi != 11 && pi != 15) {
    float fc = clamp(uHoar * (0.55 * smoothstep(0.15, 0.95, wn.y) + 0.3 * M.g + 0.22 * low + 0.12 * cav), 0.0, 0.8), fn = clamp(d1.g * 0.34 + d2.b * 0.3 + mic.z * 0.36, 0.0, 1.0), fr = smoothstep(1.0 - fc - 0.12, 1.0 - fc + 0.14, fn + 0.12) * step(0.01, fc);
    col = mix(col, vec3(0.70, 0.79, 0.88) * (0.82 + 0.3 * d1.r), fr * 0.8); wRough = mix(wRough, 0.62, fr); wMetal *= 1.0 - fr; }
  // Damage: soot creeping over the body, and scorched bullet marks.
  float so = uState.x * (0.35 + 0.9 * d2.g + 0.35 * cav), sk = smoothstep(0.55, 0.95, so) * matte; col = mix(col, vec3(0.018, 0.016, 0.015), sk * 0.88); wRough = mix(wRough, 0.92, sk * 0.8); wMetal *= 1.0 - 0.7 * sk;
  for (int i = 0; i < ${MARKS}; i++) { vec4 q = uMark[i]; if (q.w <= 0.0) continue; float r = distance(vRest, q.xyz) / q.w * (0.82 + 0.5 * d1.g); if (r > 1.6) continue; float burn = smoothstep(1.5, 0.35, r), pit = smoothstep(0.42, 0.24, r); col = mix(col, vec3(0.014, 0.012, 0.011), burn * 0.9); wRough = mix(wRough, 0.9, burn); wMetal *= 1.0 - burn; col = mix(col, vec3(0.3, 0.28, 0.26), pit * 0.75); wMetal = mix(wMetal, 0.9, pit); wRough = mix(wRough, 0.35, pit); wEmit += vec3(1.0, 0.24, 0.03) * (uHeat[i] * (exp(-r * r * 7.0) * 9.0)); }
  if (bore < 4.0) { float b = smoothstep(4.0, 1.2, bore); col = mix(col, vec3(0.02, 0.017, 0.015), b); wRough = mix(wRough, 0.7, b); wEmit += vec3(1.0, 0.34, 0.07) * (uBoreD.w * 5.0 * smoothstep(1.9, 1.0, bore)); }
  wRough = mix(wRough, wRough * 0.35, uWet * up);
  if (pi == 9) wEmit += uEyeC * mix(min(uState.y * 0.4, 1.0), uState.y * 1.7, M.b); /* red ring, hot middle: the middle alone feeds the bloom, or the whole lens would bleach to white */ else if (pi == 10) wEmit += uLampC * uState.z; else if (pi == 11) wEmit += uCoreC * uState.w * (0.65 + 0.7 * d1.g);
  diffuseColor.rgb = col;
}
`;
const NORMAL = /* glsl */`
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vWearUv), st1 = dFdy(vWearUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
  vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det); normal = normalize(normal + (T * sc) * wN.x - (B * sc) * wN.y);
}
`;

/** Live state of one robot's paint. */
class Look {
  constructor() { this.state = new Vector4(0, 5, 0.55, 2); this.marks = Array.from({ length: MARKS }, () => new Vector4(0, 0, 0, 0)); this.heat = new Float32Array(MARKS); this.next = 0; /** Hole through the body: point and radius, direction and heat. */ this.boreP = new Vector4(0, 0, 0, 0); this.boreD = new Vector4(0, 0, 1, 0); /** Frosting, 0..1. */ this.frost = { value: 0 }; }
  get rime() { return this.frost.value; } set rime(v) { this.frost.value = v; }
  reset() { this.frost.value = 0; this.state.set(0, 5, 0.55, 2); for (const m of this.marks) m.set(0, 0, 0, 0); this.heat.fill(0); this.next = 0; this.boreP.set(0, 0, 0, 0); this.boreD.set(0, 0, 1, 0); }
  get soot() { return this.state.x; } set soot(v) { this.state.x = v; } get eye() { return this.state.y; } set eye(v) { this.state.y = v; } get lamp() { return this.state.z; } set lamp(v) { this.state.z = v; } get core() { return this.state.w; } set core(v) { this.state.w = v; }
  /** Burn a mark at a point of the undeformed model. */
  mark(p, radius = 0.05, heat = 1) { const i = this.next; this.next = (i + 1) % MARKS; this.marks[i].set(p.x, p.y, p.z, radius); this.heat[i] = heat; }
  /** A clean hole along d through p, radius in metres. */
  bore(p, d, radius) { this.boreP.set(p.x, p.y, p.z, radius); this.boreD.set(d.x, d.y, d.z, 1); }
  cool(dt) { const k = Math.exp(-2.4 * dt); this.boreD.w *= Math.exp(-2 * dt); for (let i = 0; i < MARKS; i++) this.heat[i] = this.heat[i] > 0.004 ? this.heat[i] * k : 0; }
}

export class RobotMaterial extends MeshStandardMaterial {
  constructor(type, scheme = SCHEMES[type]) {
    super({ color: 0xffffff, roughness: 1, metalness: 1 }); this.isWearMaterial = true; this.isRobotMaterial = true; this.robot = type; this.scheme = scheme; this.look = new Look();
    const own = { dark: scheme.dark, paint: scheme.paint, accent: scheme.accent, ...scheme.own }, c = [], p = []; for (const s of PAL.surfaces) { const d = SURF[s], q = scheme.skin?.[s] ?? d.slice(1); c.push(new Color(own[s] ?? d[0])); p.push(new Vector4(...q)); }
    this.uniforms_ = { tDetail: { value: sharedTexture('wear_detail') }, tMicro: { value: sharedTexture('micro_nr') }, tRustA: { value: sharedTexture('rust_a', true) }, tRustNR: { value: sharedTexture('rust_nr') }, uPalC: { value: c.map((x) => new Vector3(x.r, x.g, x.b)) }, uPalP: { value: p }, uAge: { value: new Vector4(scheme.wear, scheme.grime, scheme.dust, 0) }, uState: { value: this.look.state }, uFade: { value: 0 }, uHoar: this.look.frost, uMark: { value: this.look.marks }, uBoreP: { value: this.look.boreP }, uBoreD: { value: this.look.boreD }, uHeat: { value: this.look.heat }, uEyeC: { value: EYE }, uLampC: { value: LAMP }, uCoreC: { value: scheme.core ?? CORE }, ...wearGlobals };
  }
  /** Own copy for one robot: no two have aged in quite the same way. */
  instance() { const m = new RobotMaterial(this.robot, this.scheme); m.name = this.name; m.vary(); return m; }
  vary() { const s = this.scheme, r = Math.random, P = this.uniforms_.uPalC.value[1], c = _c.set(s.paint); c.offsetHSL((r() - 0.5) * 0.022, (r() - 0.7) * 0.22, (r() - 0.5) * 0.07); P.set(c.r, c.g, c.b); /* no two batches of paint faded alike */ this.uniforms_.uAge.value.set(s.wear * (0.85 + 0.35 * r()), s.grime * (0.8 + 0.4 * r()), s.dust * (0.8 + 0.5 * r()), Math.floor(r() * 7) * 0.37); }
  reset() { this.look.reset(); this.fade = 0; this.vary(); }
  /** 0 solid .. 1 gone (dithered). */
  get fade() { return this.uniforms_.uFade.value; } set fade(v) { this.uniforms_.uFade.value = v; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.uniforms_);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <project_vertex>', '#include <project_vertex>\n vMasks = masks; vWearUv = uv; vRest = position; vWearWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wMetal;').replace('#include <normal_fragment_maps>', NORMAL).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += wEmit;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= wAO; reflectedLight.directDiffuse *= mix(1.0, wAO, 0.3);
      #if defined( USE_ENVMAP ) && defined( STANDARD )
      { float dNV = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= saturate(pow(dNV + wAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + wAO); }
      #endif`);
  }
  customProgramCacheKey() { return 'robot'; }
  clone() { return this.instance(); }
}

const shared = new Map();
/** The shared material of a robot type. Rigs copy it with instance(). */
export function robotMaterial(type) { let m = shared.get(type); if (!m) { m = new RobotMaterial(type); m.name = `M_robot_${type}`; shared.set(type, m); } return m; }
for (const t in SCHEMES) defineMaterial(`M_robot_${t}`, () => robotMaterial(t));
