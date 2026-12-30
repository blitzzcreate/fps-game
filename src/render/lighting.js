// Sun shadows and ground bounce, shared by every lit material through three.js shader chunks. Import before materials compile.
//
// Shadows: one DirectionalLight whose map is an atlas of two tiles: a crisp one around the player and a wide one ahead.
// Both share the light's orientation, so the wide tile's coordinates are a scale and offset of the first tile's.
// Bounce: the environment map has bright salt below the horizon. On the deck that light is blocked by the car, and on the
// side away from the sun the salt lies in the convoy's own shadow; hpBounce() estimates how much really arrives.
// Number One Pit has no sun and no sky: pit.js says what light there is; the cap lamp borrows the first tile of the map (SunShadow.lamp).
// Inside the Underwriter the sky and the sun are the hull's business: ship.js (its uniforms are slots 9 to 11 of uHpLight).
// Head Office is an interior: interior.js says what light there is in its halls, and the shadow map is fitted to them (updateMatrices).
import { DoubleSide, Frustum, LightShadow, Matrix4, Object3D, OrthographicCamera, PerspectiveCamera, ShaderChunk, ShaderLib, Vector3, Vector4 } from 'three';
import { ROOM_GLSL, enterRoom, fitHall, hallAt, leaveRoom, room, roomLight, roomUniforms } from './interior.js'; import { PROBE, SHIP_GLSL, setShip, ship, shipIn, shipLight } from './ship.js'; import { CONE, NEAR, PIT_DIRECT, PIT_GLSL, PIT_LOOK, pitUniforms, pitView, pitWorld } from './pit.js'; import { CANAL_GLSL, canalUniforms, canalView, canalWorld } from './canal.js';

const N = 12;
const L = new Float32Array(N * 4);
export const lightUniforms = { uHpLight: { value: L }, ...roomUniforms, ...pitUniforms, ...canalUniforms };

export const SHADOW_GLSL = /* glsl */`
#ifndef HP_LIGHT_U
#define HP_LIGHT_U
// 0: cascade 1 from cascade 0: scale x, offset x, offset y, valid   1: scale z, offset z, normal offset 0 (tile uv), normal offset 1
// 2: light right (world), filter quality   3: light up (world), 1/range 0   4: salt radiance in the environment, forced bounce (<0: compute)
// 5: deck height, half width, z front, z rear   6: shaded-side factor, deck factor, sun side sign, below-deck factor
// 7: a roofed hall: centre x, half width, z front, z rear   8: height of the roof (0: none), sky left in the middle, sky left at the openings, -
// 9-11: inside the airship, see ship.js; 9.w is also 1 wherever the ground lies far below the shadow map
uniform vec4 uHpLight[${N}];
#endif
`;

export const PCF = /* glsl */`
${SHADOW_GLSL}
${ROOM_GLSL}
${SHIP_GLSL}
/** Tent-filtered lookups (after Castano, "Shadow Mapping Summary"): smooth, stable, no noise. p in tile uv, tile 0 or 1. */
float hpTap(sampler2DShadow m, vec2 b, vec2 o, float z, float tile, vec2 inv) { vec2 uv = clamp((b + o) * inv, inv * 1.5, 1.0 - inv * 1.5); return texture(m, vec3((uv.x + tile) * 0.5, uv.y, z)); }
float hpPcf3(sampler2DShadow m, vec3 p, float tile, vec2 size) {
  vec2 uv = p.xy * size, b = floor(uv + 0.5), f = uv + 0.5 - b, inv = 1.0 / size; b -= 0.5;
  vec2 w0 = 3.0 - 2.0 * f, w1 = 1.0 + 2.0 * f, o0 = (2.0 - f) / w0 - 1.0, o1 = f / w1 + 1.0;
  return (w0.x * w0.y * hpTap(m, b, o0, p.z, tile, inv) + w1.x * w0.y * hpTap(m, b, vec2(o1.x, o0.y), p.z, tile, inv) + w0.x * w1.y * hpTap(m, b, vec2(o0.x, o1.y), p.z, tile, inv) + w1.x * w1.y * hpTap(m, b, o1, p.z, tile, inv)) / 16.0;
}
float hpPcf5(sampler2DShadow m, vec3 p, float tile, vec2 size) {
  vec2 uv = p.xy * size, b = floor(uv + 0.5), f = uv + 0.5 - b, inv = 1.0 / size; b -= 0.5;
  vec2 w0 = 4.0 - 3.0 * f, w2 = 1.0 + 3.0 * f, o0 = (3.0 - 2.0 * f) / w0 - 2.0, o1 = (3.0 + f) / 7.0, o2 = f / w2 + 2.0;
  float s = w0.x * w0.y * hpTap(m, b, o0, p.z, tile, inv) + 7.0 * w0.y * hpTap(m, b, vec2(o1.x, o0.y), p.z, tile, inv) + w2.x * w0.y * hpTap(m, b, vec2(o2.x, o0.y), p.z, tile, inv);
  s += w0.x * 7.0 * hpTap(m, b, vec2(o0.x, o1.y), p.z, tile, inv) + 49.0 * hpTap(m, b, o1, p.z, tile, inv) + w2.x * 7.0 * hpTap(m, b, vec2(o2.x, o1.y), p.z, tile, inv);
  s += w0.x * w2.y * hpTap(m, b, vec2(o0.x, o2.y), p.z, tile, inv) + 7.0 * w2.y * hpTap(m, b, vec2(o1.x, o2.y), p.z, tile, inv) + w2.x * w2.y * hpTap(m, b, o2, p.z, tile, inv);
  return s / 144.0;
}
/** x: sunlight 0..1, y: how much the map knows about this point (0 outside both tiles). c0 is the first tile's coordinate, n the world normal. */
vec2 hpSunShadow2(sampler2DShadow m, vec2 size, vec3 c0, vec3 n) {
  if (uHpLight[9].w > 0.0 && c0.z > 0.999) return vec2(1.0, 0.0); // four hundred metres under the ship nobody stands in her shadow
  size = max(size, vec2(1.0)); vec2 e = abs(c0.xy - 0.5); float k0 = smoothstep(0.455, 0.49, max(e.x, e.y)), s = 1.0, know = 1.0; vec2 nl = vec2(dot(n, uHpLight[2].xyz), dot(n, uHpLight[3].xyz));
  if (k0 < 1.0) { vec3 p = c0; p.xy += nl * uHpLight[1].z; p.z -= uHpLight[3].w; s = uHpLight[2].w > 1.5 ? hpPcf5(m, p, 0.0, size) : hpPcf3(m, p, 0.0, size); }
  if (k0 > 0.0) {
    vec3 p = vec3(c0.xy * uHpLight[0].x + uHpLight[0].yz, c0.z * uHpLight[1].x + uHpLight[1].y); vec2 e1 = abs(p.xy - 0.5); float k1 = max(max(smoothstep(0.44, 0.495, max(e1.x, e1.y)), smoothstep(0.90, 0.98, p.z)), 1.0 - uHpLight[0].w); // under a low sun the tile reaches further along the ground than the light's far plane: past that the map knows nothing
    p.xy += nl * uHpLight[1].w; p.z -= uHpLight[3].w * 2.6; float s1 = k1 < 1.0 ? hpPcf3(m, p, 1.0, size) : 1.0; s = mix(s, mix(s1, 1.0, k1), k0); know = 1.0 - k0 * k1;
  }
  return vec2(s, know);
}
`;

/** hpShelter() by itself, for shaders that want nothing else; needs SHADOW_GLSL. */
export const SHELTER_GLSL = /* glsl */`/** Share of the sky that reaches a world point: 1 outdoors, less under the roof of a hall, least in the middle of it. */
float hpShelter(vec3 p) {
  if (uHpLight[8].x <= 0.0) return 1.0; float dx = uHpLight[7].y - abs(p.x - uHpLight[7].x), dz = min(p.z - uHpLight[7].z, uHpLight[7].w - p.z); if (min(dx, dz) < -3.0) return 1.0;
  float in_ = smoothstep(0.0, 0.35, dx) * smoothstep(-3.0, 1.5, dz) * (1.0 - smoothstep(-0.1, 0.1, p.y - uHpLight[8].x)); return mix(1.0, mix(uHpLight[8].z, uHpLight[8].y, smoothstep(0.0, 14.0, dz) * smoothstep(-2.0, 5.0, dx)), in_);
}
`;

export const BOUNCE_GLSL = /* glsl */`
${SHADOW_GLSL}
${ROOM_GLSL}
${SHIP_GLSL}
${PIT_GLSL}
${CANAL_GLSL}
${SHELTER_GLSL}/** Fraction of the open salt's upward light that reaches a world point: 1 out on the flats, about 0.3 in the middle of a deck. */
float hpBounce(vec3 p) {
  if (uHpLight[4].w >= 0.0) return uHpLight[4].w;
  float W = uHpLight[5].y, h = p.y - uHpLight[5].x, inZ = smoothstep(uHpLight[5].z - 3.0, uHpLight[5].z + 1.0, p.z) * (1.0 - smoothstep(uHpLight[5].w - 1.0, uHpLight[5].w + 3.0, p.z)); if (inZ <= 0.0) return 1.0;
  float a = W + p.x, b = W - p.x, hh = max(h, 0.05); hh *= hh; float sl = 0.5 - 0.5 * a * inversesqrt(a * a + hh), sr = 0.5 - 0.5 * b * inversesqrt(b * b + hh); // open salt seen past each edge
  float shade = mix(uHpLight[6].x, 1.0, clamp(abs(p.x * 0.055) - 0.4, 0.0, 1.0)); // the far side of the convoy's shadow is lit again
  if (uHpLight[6].z < 0.0) sr *= shade; else sl *= shade;
  float above = sl + sr + (1.0 - sl - sr) * uHpLight[6].y, side = p.x * uHpLight[6].z, below = side > 0.0 ? mix(uHpLight[6].w, 1.0, smoothstep(W - 3.0, W + 1.0, side)) : mix(uHpLight[6].w, shade, smoothstep(W - 3.0, W + 1.0, -side));
  return mix(1.0, mix(below, above, smoothstep(-0.9, 0.15, h)), inZ);
}
`;

// ── Chunk overrides.
const must = (chunk, from, to) => { if (!ShaderChunk[chunk].includes(from)) { console.warn(`[lighting] ${chunk}: three.js changed, patch skipped`); return; } ShaderChunk[chunk] = ShaderChunk[chunk].replace(from, to); };
let patched = false;
function patch() {
  if (patched) return; patched = true;
  // Shadow maps take both faces. Back faces only (three's default) leaks a bright line where a box meets the deck and loses single-sided sheets.
  Object3D.prototype.onBeforeShadow = function (r, o, c, sc, g, depthMaterial) { depthMaterial.side = DoubleSide; };
  // Shadow lookup for directional lights. The function goes after three's own helpers; the unrolled loop calls it for light 0.
  ShaderChunk.shadowmap_pars_fragment += /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
${PCF}
#define HP_SUN_SHADOW
#endif
`;
  must('lights_fragment_begin', 'directionalLightShadow = directionalLightShadows[ i ];', /* glsl */`directionalLightShadow = directionalLightShadows[ i ];
		#ifdef HP_SUN_SHADOW
		if ( directLight.visible && receiveShadow && ! hpPitOn() ) { vec3 hpN = normalize( ( vec4( hpGeoNormal, 0.0 ) * viewMatrix ).xyz ); vec3 hpQ = cameraPosition + ( vec4( geometryPosition, 0.0 ) * viewMatrix ).xyz; vec2 hpK = hpSunShadow2( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, vDirectionalShadowCoord[ i ].xyz, hpN ); directLight.color *= hpShipSun( hpK, hpQ, hpN, hpSunIn( hpK, hpQ ) ); }
		#else`);
  must('lights_fragment_begin', 'directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;', 'directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif');
  // Geometry normal for the shadow offset (the shading normal is too noisy).
  must('lights_fragment_begin', 'vec3 geometryPosition = - vViewPosition;', /* glsl */`vec3 geometryPosition = - vViewPosition;
#if defined( FLAT_SHADED ) || defined( HP_FLAT_NORMAL )
vec3 hpGeoNormal = normal;
#else
vec3 hpGeoNormal = normalize( vNormal ) * ( gl_FrontFacing ? 1.0 : - 1.0 );
#endif`);
  // The lamps of the pit come after three's own lights and before the indirect ones.
  ShaderChunk.lights_pars_begin += PIT_GLSL + CANAL_GLSL; must('lights_fragment_begin', '#if defined( RE_IndirectDiffuse )', `${PIT_DIRECT}\n#if defined( RE_IndirectDiffuse )`);
  // Ground bounce.
  must('envmap_physical_pars_fragment', 'vec3 getIBLIrradiance( const in vec3 normal ) {', /* glsl */`${BOUNCE_GLSL}
	float hpBounceHere = 1.0, hpShelterHere = 1.0;
	#ifdef STANDARD
	vec3 hpWorldPos() { return cameraPosition + ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).xyz; }
	#else
	vec3 hpWorldPos() { return vec3( 0.0, 0.0, 1e6 ); }
	#endif
	vec3 getIBLIrradiance( const in vec3 normal ) {`);
  must('envmap_physical_pars_fragment', 'vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );', /* glsl */`vec3 hpDir = envMapRotation * worldNormal; vec4 envMapColor = textureLod( envMap, hpDir, ENVMAP_MAX_LOD );
			if ( hpPitOn() ) { vec3 hpDim = hpPitDim( worldNormal );
				if ( hpLampsBaked < 0.5 ) hpDim += hpPitGlow( hpWorldPos(), worldNormal );
				return PI * hpDim; }
			vec3 hpAt = hpWorldPos(); hpBounceHere = hpBounce( hpAt ); hpShelterHere = hpShelter( hpAt );
			envMapColor.rgb = max( envMapColor.rgb - uHpLight[4].rgb * ( 0.5 - 0.5 * hpDir.y ) * ( 1.0 - hpBounceHere ), vec3( 0.0 ) ) * mix( sqrt( hpShelterHere ), hpShelterHere, 0.5 + 0.5 * hpDir.y );
			if ( hpCutOn() ) return PI * ( envMapColor.rgb * envMapIntensity + ( hpLampsBaked < 0.5 ? hpCutGlow( hpAt, worldNormal ) : vec3( 0.0 ) ) );
			{ int hpK = hpHall( hpAt ); if ( hpK >= 0 ) return PI * hpRoomLight( hpK, hpAt, worldNormal ) * envMapIntensity; }
			{ float hpS = hpShipIn( hpAt + worldNormal * ${PROBE.toFixed(2)} ); if ( hpS > 0.0 ) return PI * mix( envMapColor.rgb * envMapIntensity, hpShipLight( hpAt, worldNormal ), hpS ); }`); // the floor sends more up than the roof lets down
  must('envmap_physical_pars_fragment', 'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );', /* glsl */`vec3 hpDir = envMapRotation * reflectVec; vec4 envMapColor = textureLod( envMap, hpDir, roughnessToMip( roughness ) );
			if ( hpPitOn() ) { vec3 hpDim = hpPitDim( reflectVec );
				if ( hpLampsBaked < 0.5 ) hpDim += hpPitGlow( hpWorldPos(), reflectVec );
				return hpDim * 0.7; }
			{ float hpW = 0.03 + 0.9 * roughness * roughness, hpLow = 1.0 - smoothstep( - hpW, hpW, hpDir.y ); envMapColor.rgb = max( envMapColor.rgb - uHpLight[4].rgb * hpLow * ( 1.0 - hpBounceHere ), vec3( 0.0 ) ) * hpShelterHere; vec3 hpAt = hpWorldPos(); if ( hpCutOn() ) return envMapColor.rgb * envMapIntensity + ( hpLampsBaked < 0.5 ? hpCutGlow( hpAt, reflectVec ) * 0.8 : vec3( 0.0 ) ); int hpK = hpHall( hpAt ); if ( hpK >= 0 ) return hpRoomMirror( hpK, hpAt, reflectVec, roughness, envMapColor.rgb ) * envMapIntensity;
				float hpS = hpShipIn( hpAt + inverseTransformDirection( normal, viewMatrix ) * ${PROBE.toFixed(2)} ); if ( hpS > 0.0 ) return mix( envMapColor.rgb * envMapIntensity, hpShipLight( hpAt, reflectVec ) * 0.8, hpS ); }`);
  for (const k in ShaderLib) if (ShaderLib[k].uniforms?.directionalLights || ShaderLib[k].uniforms?.envMap) Object.assign(ShaderLib[k].uniforms, lightUniforms);
}
patch();

/** Above this the camera is on the airship and not on a crane over the train. */ const ALOFT = 200;
const _r = new Vector3(), _u = new Vector3(), _c = new Vector3(), _f = new Vector3(), _t = new Vector3(), _up = new Vector3(0, 1, 0);

/** Frustum that also drops things too small to matter at the tile's resolution. */
class SizedFrustum extends Frustum { constructor(min) { super(); this.min = min; } intersectsSphere(s) { return s.radius >= this.min && super.intersectsSphere(s); } }

/** Two-tile sun shadow. Assign to a DirectionalLight: light.shadow = new SunShadow(). */
export class SunShadow extends LightShadow {
  constructor() {
    super(new OrthographicCamera(-5, 5, 5, -5, 0.5, 500)); this.isDirectionalLightShadow = this.isSunShadow = true; this._viewportCount = 2; this._frameExtents.set(2, 1); this._viewports = [new Vector4(0, 0, 1, 1), new Vector4(1, 0, 1, 1)];
    this.cams = [this.camera, new OrthographicCamera()]; this.frustums = [(this._frustum = new SizedFrustum(0.05)), new SizedFrustum(0.6)]; this.range = 340; this.back = 190; this.normalBias = 0; this.bias = 0; this.radius = 1;
    /** Width of each tile in metres. */ this.near = 28; this.far = 132; this.filter = 2; this.focus = null; this.wide = 1; /** Redraw the wide tile every n frames; it holds distant, mostly static things. */ this.farEvery = 1; this.n = 0; this.last = null; /** The hall the camera is in: the wide tile then holds that hall and stands still. */ this.hall = null; /** The cap lamp {pos, dir} while it has the map to itself: one tile, seen from the lamp. */ this.lamp = null; this.lampCam = new PerspectiveCamera(CONE, 1, NEAR, PIT_LOOK.cap.reach);
  }
  /** Call once per frame before rendering: decides whether the wide tile is redrawn. A cut, a fast turn or a new map forces it. */
  step(view) {
    if (this.lamp) { this.last = null; this._viewportCount = 1; return; }
    const p = view.position, d = _f.set(0, 0, -1).applyQuaternion(view.quaternion), l = this.last, hall = hallAt(p), jump = !l || hall !== this.hall || !this.map || this.map.width !== this.mapSize.x * 2 || (p.x - l[0]) ** 2 + (p.y - l[1]) ** 2 + (p.z - l[2]) ** 2 > 9 || d.x * l[3] + d.y * l[4] + d.z * l[5] < 0.985 || this.wide !== l[6];
    this.hall = hall; const far = jump || ++this.n >= this.farEvery; if (far) { this.n = 0; this.last = [p.x, p.y, p.z, d.x, d.y, d.z, this.wide]; } this._viewportCount = far ? 2 : 1;
  }
  getCamera(i) { return this.lamp ? this.lampCam : this.cams[i]; }
  getFrustum(i) { return this.frustums[i]; }
  /** sunDir points towards the sun. Called by three.js while it renders the map. */
  updateMatrices(light, view) {
    if (!view) return; if (this.lamp) { const c = this.lampCam, { pos, dir } = this.lamp; c.position.copy(pos); c.up.copy(Math.abs(dir.y) > 0.98 ? _f.set(0, 0, 1) : _up); c.lookAt(_c.copy(pos).add(dir)); c._reversedDepth = this.camera._reversedDepth; c.updateProjectionMatrix(); c.updateMatrixWorld(true); this._updateMatrix(c, this.matrix, this.frustums[0]); if (this.map) { const px = this.mapSize.x; this.map.scissorTest = true; this.map.scissor.set(0, 0, px, px); } return; }
    const d = _t.copy(light.position).sub(light.target.position).normalize(); _r.crossVectors(_up, d).normalize(); _u.crossVectors(d, _r);
    _f.set(0, 0, -1).applyQuaternion(view.quaternion); const fl = Math.hypot(_f.x, _f.z), fx = _f.x, fz = _f.z, looking = Math.max(fl, 0.25); const px = this.mapSize.x, far = this.far * this.wide, sizes = [this.near * Math.min(this.wide, 2.2), far], ahead = [sizes[0] * 0.34, sizes[1] * 0.36], hall = this.hall; if (hall) sizes[1] = fitHall(hall, _r, _u, _mid);
    const count = this._viewportCount; if (this.map) { this.map.scissorTest = count === 1; this.map.scissor.set(0, 0, px, px); } // clearing one tile must not touch the other
    for (let i = 0; i < count; i++) {
      const S = sizes[i], cam = this.cams[i], texel = S / px; _c.copy(view.position); _c.x += (fx / looking) * ahead[i] * Math.min(1, fl * 1.4); _c.z += (fz / looking) * ahead[i] * Math.min(1, fl * 1.4); if (this.focus) _c.lerp(this.focus, i ? this.focusWeight ?? 0 : 0);
      if (hall) { if (i) _c.copy(_mid); } else if (view.position.y < ALOFT) _c.y = Math.min(_c.y, 9 + (view.position.y - 9) * 0.25); // stay near the deck when the camera flies high; on the airship the decks are up there with it
      const a = Math.round(_c.dot(_r) / texel) * texel, b = Math.round(_c.dot(_u) / texel) * texel, c = Math.round(_c.dot(d) / 4) * 4; // snap to whole texels: edges stay still while the camera moves
      cam.left = cam.bottom = -S / 2; cam.right = cam.top = S / 2; cam.near = 0; cam.far = this.range; cam.position.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_u, b).addScaledVector(d, c + this.back); cam.up.copy(_up); cam.quaternion.setFromRotationMatrix(_basis(cam.matrix, _r, _u, d)); cam._reversedDepth = this.camera._reversedDepth; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      this._updateMatrix(cam, i ? _scratch : this.matrix, this.frustums[i]); this[i ? 'c1' : 'c0'] = { a, b, c, S };
    }
    const { c0, c1 } = this, s = c0.S / c1.S; // p1 = p0 * s + offset, both in [0,1] tile space; z shares the range
    L[0] = s; L[1] = 0.5 - 0.5 * s + (c0.a - c1.a) / c1.S; L[2] = 0.5 - 0.5 * s + (c0.b - c1.b) / c1.S; L[3] = 1; L[4] = 1; L[5] = (c1.c - c0.c) / this.range; L[6] = (1.7 * c0.S) / px / c0.S; L[7] = (1.9 * c1.S) / px / c1.S;
    L[8] = _r.x; L[9] = _r.y; L[10] = _r.z; L[11] = this.filter; L[12] = _u.x; L[13] = _u.y; L[14] = _u.z; L[15] = (0.012 + 1.1 * (c0.S / px)) / this.range;
  }
}
const _scratch = new Matrix4(), _mid = new Vector3(); const _basis = (m, x, y, z) => m.makeBasis(x, y, z);

/** Never culls: the first-person layer is small and always in front of the camera. */
class OpenFrustum extends Frustum { intersectsObject() { return true; } intersectsSphere() { return true; } }
/** Shadow of the hands and weapon on themselves: one tile fitted to arm's length in front of the eye, in the view layer's own space. */
export class ViewShadow extends LightShadow {
  constructor() {
    super(new OrthographicCamera(-1, 1, 1, -1, 0, 4)); this.isDirectionalLightShadow = this.isViewShadow = true; this._frustum = new OpenFrustum(); this._frameExtents.set(2, 1); /* same atlas layout as the sun, second tile unused */ this.mapSize.set(1024, 1024); this.bias = this.normalBias = 0; /** Middle and width of the covered space, metres. */ this.center = new Vector3(0.10, -0.20, -0.42); this.span = 1.5; this.filter = 2;
  }
  updateMatrices(light) {
    const d = _t.copy(light.position).sub(light.target.position).normalize(), px = this.mapSize.x, S = this.span, cam = this.camera, texel = S / px, range = 4; _r.crossVectors(Math.abs(d.y) > 0.98 ? _f.set(0, 0, 1) : _up, d).normalize(); _u.crossVectors(d, _r);
    cam.left = cam.bottom = -S / 2; cam.right = cam.top = S / 2; cam.near = 0; cam.far = range; cam.position.copy(this.center).addScaledVector(d, range / 2); cam.quaternion.setFromRotationMatrix(_basis(cam.matrix, _r, _u, d)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); this._updateMatrix(cam, this.matrix, _spare);
    L[0] = 1; L[1] = L[2] = 0; L[3] = 0; L[6] = 1.5 / px; L[8] = _r.x; L[9] = _r.y; L[10] = _r.z; L[11] = this.filter; L[12] = _u.x; L[13] = _u.y; L[14] = _u.z; L[15] = (0.0008 + 1.2 * texel) / range;
  }
}
const _spare = new Frustum(), _keep = new Float32Array(16);
/** The view layer borrows the shadow uniforms of the world. Wrap its draw in these two. */
export const keepShadow = () => { _keep.set(L.subarray(0, 16)); leaveRoom(); pitView(); canalView(); }; export const restoreShadow = () => { L.set(_keep, 0); enterRoom(); pitWorld(); canalWorld(); };

/** Bounce parameters. salt: linear radiance of the ground half of the environment map. */
export function setBounce({ salt, deckY = 7, halfWidth = 7, zFront = -178, zRear = 104, shaded = 0.42, deck = 0.3, sunSide = -1, below = 0.2, force = -1 } = {}) {
  if (salt) { L[16] = salt.r; L[17] = salt.g; L[18] = salt.b; } L[19] = force; L[20] = deckY; L[21] = halfWidth; L[22] = zFront; L[23] = zRear; L[24] = shaded; L[25] = deck; L[26] = sunSide; L[27] = below;
}
/** A roofed hall that keeps most of the sky out: {x, half, z0, z1, top}, or null. deep and mouth: what is left of the sky's light in the middle and at the ends. */
export function setShelter(h, { deep = 0.46, mouth = 0.80 } = {}) { if (!h) { L[32] = 0; return; } L[28] = h.x; L[29] = h.half; L[30] = h.z0; L[31] = h.z1; L[32] = h.top; L[33] = deep; L[34] = mouth; }
const _l = [0, 0, 0];
/** The airship and the light in her hull (ship.js): {on 0..1, fill, cover, sun, open}, or null. */
export const setHull = (o) => setShip(L, o);
/** CPU version of hpShelter(); inside Head Office, how the light there compares with the open sky's. */
export function shelterAt(p) {
  const q = roomLight(p); if (q) return Math.min(1, (q[0] + q[1] + q[2]) / Math.max(room.open ?? 1, 0.05));
  const h = shipIn(p); if (h > 0) { const l = shipLight(_l); return 1 + h * (Math.min(1, (l[0] + l[1] + l[2]) / Math.max(ship.open, 0.02)) - 1); }
  if (!(L[32] > 0)) return 1; const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, dx = L[29] - Math.abs(p.x - L[28]), dz = Math.min(p.z - L[30], L[31] - p.z);
  const k = s(0, 0.35, dx) * s(-3, 1.5, dz) * (1 - s(-0.1, 0.1, p.y - L[32])); return 1 + (L[34] + (L[33] - L[34]) * s(0, 14, dz) * s(-2, 5, dx) - 1) * k;
}
/** Use one fixed bounce value for the next draw (the first-person weapon), or -1 to compute it per pixel. */
export function forceBounce(v) { L[19] = v; }
/** CPU version of hpBounce(), for the weapon in the player's hands. */
export function bounceAt(p) {
  const W = L[21], h = p.y - L[20]; if (p.z < L[22] || p.z > L[23]) return 1; const a = W + p.x, b = W - p.x, hh = Math.max(h, 0.05) ** 2; let sl = 0.5 - (0.5 * a) / Math.sqrt(a * a + hh), sr = 0.5 - (0.5 * b) / Math.sqrt(b * b + hh); if (L[26] < 0) sr *= L[24]; else sl *= L[24]; return h > -0.5 ? sl + sr + (1 - sl - sr) * L[25] : 0.6;
}
setBounce({});
