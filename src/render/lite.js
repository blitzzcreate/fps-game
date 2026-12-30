// A compact shader for everything lit on the first-person layer. The full one is over 100 KB of source, most of it for places and weathers;
// on an Apple M5 (Chrome, ANGLE on Metal) the first draw of the gun with it takes the graphics context away, while the same shader in the world
// and small ones on this layer are fine. The materials stay the same objects, with their uniforms: only the source is swapped.
const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vV, vPaint, vBare, vAt; varying vec4 vBase; varying vec2 vUvw;
#if defined( LITE_PAL ) || defined( LITE_WEAR )
attribute vec4 masks;
#endif
#ifdef LITE_PAL
uniform highp sampler2D tPal;
#endif
#ifdef LITE_WEAR
uniform vec3 uPaint, uPaint2, uBare; uniform vec4 uBase, uAge;
#endif
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  vAt = position; vPaint = vec3( 1.0 ); vBare = vec3( 1.0 ); vBase = vec4( 0.0, 0.0, 1.0, 0.0 ); vUvw = vec2( 0.0 );
  #if defined( LITE_PAL ) || defined( LITE_WEAR ) || defined( USE_MAP )
  vUvw = uv;
  #endif
  // vBase: roughness, metal, light that gets in, bare edges.
  #ifdef LITE_PAL
  { int i = int( masks.w * 255.0 + 0.5 ); vec4 a = texelFetch( tPal, ivec2( i, 0 ), 0 ), b = texelFetch( tPal, ivec2( i, 1 ), 0 ), c = texelFetch( tPal, ivec2( i, 2 ), 0 ); vPaint = a.rgb; vBare = b.rgb; vBase = vec4( a.a, b.a, masks.r * ( 1.0 - 0.45 * c.z * masks.b ), c.x * masks.g ); }
  #endif
  #ifdef LITE_WEAR
  vPaint = mix( uPaint2, uPaint, step( 0.5, masks.w ) ); vBare = uBare; vBase = vec4( uBase.xy, masks.r * ( 1.0 - 0.45 * uAge.z * masks.b ), uAge.x * masks.g );
  #endif
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4( transformed, 1.0 ); vV = -mv.xyz; vN = normalMatrix * objectNormal; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
#include <common>
varying vec3 vN, vV, vPaint, vBare, vAt; varying vec4 vBase; varying vec2 vUvw;
uniform vec3 diffuse, emissive, ambientLightColor; uniform float opacity, roughness, metalness;
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; }; uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
#endif
#ifdef ENVMAP_TYPE_PMREM
uniform samplerCube envMap; uniform mat3 envMapRotation; uniform float envMapIntensity;
#endif
#ifdef USE_MAP
uniform sampler2D map; uniform mat3 mapTransform;
#endif
#if defined( LITE_PAL ) || defined( LITE_WEAR )
uniform sampler2D tDetail;
#endif
#ifdef WEAR_PATTERN
uniform sampler2D tPatternA; uniform float uPatternScale;
#endif
#ifdef LITE_HOT
uniform vec4 uHot;
#endif
#ifdef LITE_COIL
uniform float uCharge, uFlash, uIdle;
#endif
#ifdef LITE_SLAG
uniform float uPour, uClock;
#endif
vec3 sky( vec3 d, float rough ) {
  #ifdef ENVMAP_TYPE_PMREM
  return textureLod( envMap, envMapRotation * inverseTransformDirection( d, viewMatrix ), rough * ENVMAP_MAX_LOD ).rgb * envMapIntensity;
  #else
  return vec3( 0.2 );
  #endif
}
void main() {
  vec3 N = normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), V = normalize( vV ), col = diffuse, glow = emissive; float rough = roughness, metal = metalness, ao = 1.0, alpha = opacity;
  #if defined( LITE_PAL ) || defined( LITE_WEAR )
  { vec4 d = texture2D( tDetail, vUvw * 2.5 ); float chip = smoothstep( 0.45, 0.6, vBase.w * 0.95 + d.g - 0.5 ) * step( 0.02, vBase.w ); col = vPaint * ( 0.86 + 0.28 * d.b );
    #ifdef WEAR_PATTERN
    col *= texture2D( tPatternA, vUvw * uPatternScale ).rgb * 1.7;
    #endif
    col = mix( col, vBare, chip ); rough = clamp( mix( vBase.x + ( d.b - 0.5 ) * 0.2, 0.42, chip ), 0.08, 1.0 ); metal = mix( vBase.y, 0.95, chip ); ao = 0.17 + 0.83 * vBase.z; }
  #endif
  #ifdef USE_MAP
  { vec4 t = texture2D( map, ( mapTransform * vec3( vUvw, 1.0 ) ).xy ); col *= t.rgb; alpha *= t.a; }
  #endif
  #ifdef USE_ALPHATEST
  if ( alpha < 0.5 ) discard;
  #endif
  vec3 F0 = mix( vec3( 0.04 ), col, metal ), base = col * ( 1.0 - metal ); float nv = clamp( dot( N, V ), 0.02, 1.0 ), a = max( rough * rough, 0.01 ), a2 = a * a;
  vec3 F = F0 + ( max( vec3( 1.0 - rough ), F0 ) - F0 ) * pow( 1.0 - nv, 5.0 );
  vec3 light = ( base * ( sky( N, 1.0 ) + ambientLightColor * RECIPROCAL_PI ) + F * sky( reflect( -V, N ), rough ) ) * ao;
  #if NUM_DIR_LIGHTS > 0
  { vec3 L = directionalLights[ 0 ].direction, H = normalize( L + V ); float nl = clamp( dot( N, L ), 0.0, 1.0 ), nh = clamp( dot( N, H ), 0.0, 1.0 ), q = nh * nh * ( a2 - 1.0 ) + 1.0, k = a * 0.5;
    light += directionalLights[ 0 ].color * nl * mix( 0.6, 1.0, ao ) * ( base * RECIPROCAL_PI + ( F0 + ( 1.0 - F0 ) * pow( 1.0 - clamp( dot( H, V ), 0.0, 1.0 ), 5.0 ) ) * a2 * RECIPROCAL_PI / ( q * q ) * 0.25 / ( ( nl * ( 1.0 - k ) + k ) * ( nv * ( 1.0 - k ) + k ) ) ); }
  #endif
  #ifdef LITE_HOT
  if ( uHot.x > 0.001 ) { float at = smoothstep( 0.0, 1.0, ( vAt.z - uHot.y ) / ( uHot.z - uHot.y ) ) * ( 1.0 - smoothstep( uHot.w, uHot.w * 1.12, length( vAt.xy ) ) ), h = clamp( uHot.x * ( 0.25 + 0.95 * at ) * at, 0.0, 1.0 ); glow += mix( vec3( 0.55, 0.018, 0.0 ), vec3( 1.0, 0.26, 0.035 ), h ) * h * h * 5.5; }
  #endif
  #ifdef LITE_COIL
  { float at = clamp( ( -vAt.z - 0.35 ) / 0.75, 0.0, 1.0 ), on = smoothstep( at * 0.8, at * 0.8 + 0.2, uCharge ); glow *= 0.35 * uIdle + 9.0 * on * ( 0.5 + 0.5 * uCharge ) + 26.0 * uFlash; }
  #endif
  #ifdef LITE_SLAG
  { float w = 0.5 + 0.5 * sin( vAt.y * 190.0 + uClock * 1.7 + 2.0 * sin( vAt.z * 140.0 - uClock * 1.1 ) + vAt.x * 160.0 ); glow *= mix( vec3( 0.9, 0.55, 0.5 ), vec3( 1.0, 1.9, 3.2 ), w * w ) * ( 3.2 + 5.0 * uPour ); }
  #endif
  gl_FragColor = vec4( light + glow, alpha );
}`;

const copies = new Map(), done = new WeakSet();
/** Give a material of the first-person layer the compact shader. Returns the material to use: a copy where the world shares it. Leaves unlit ones and shader materials alone. */
export function lite(m) {
  if (!m.isMeshStandardMaterial || done.has(m)) return m;
  if (!/^M_(vm|view)_/.test(m.name)) { let c = copies.get(m); if (!c) { c = m.clone(); c.name = m.name; copies.set(m, c); } if (done.has(c)) return c; m = c; }
  const flags = [m.isPalette ? 'LITE_PAL' : m.isWearMaterial ? 'LITE_WEAR' : '', m.hot ? 'LITE_HOT' : '', m.name === 'M_vm_coilglow' ? 'LITE_COIL' : '', m.name === 'M_vm_slag' ? 'LITE_SLAG' : ''].filter(Boolean), pars = flags.map((f) => `#define ${f}\n`).join(''), full = m.onBeforeCompile;
  m.onBeforeCompile = function (s, r) { full.call(this, s, r); /* for its uniforms */ s.vertexShader = pars + VERT; s.fragmentShader = pars + FRAG; }; m.customProgramCacheKey = () => 'lite ' + flags.join(); m.needsUpdate = true; done.add(m); return m;
}
