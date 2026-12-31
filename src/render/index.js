// The renderer. One frame:
//   shadows → opaque world (HDR, MSAA) → ambient occlusion → FX layer (reads scene depth) → light shafts, [depth of field], [sunbeams indoors, the cap lamp's beam in the pit]
//   → first-person layer (own small shadow map) → eye adaptation, bloom → grade and tone map → SMAA → upscale, sharpen, grain.
// API: renderer, draw(realDt), setQuality(level), quality, setGrade(name, seconds), pulse({flash, chroma, vignette, desat, blur, time}),
//      setDof({focus, aperture}|null), setExposure(stops), look() / setLook(look), capture() -> Promise<Blob|null>, sunVisibility, stats(), fxUniforms {tDepth, uHasDepth, uResolution, uNearFar}.
import { AdditiveBlending, Color, CustomBlending, DataTexture, DepthTexture, DirectionalLight, FogExp2, HalfFloatType, LinearFilter, LinearSRGBColorSpace, NearestFilter, NoToneMapping, OneFactor, OneMinusSrcAlphaFactor, PCFShadowMap, PMREMGenerator, Quaternion, Scene, SrcAlphaFactor, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer, ZeroFactor, AddEquation, EquirectangularReflectionMapping, FloatType, RedFormat } from 'three';
import { EdgeDetectionMode, SMAAEffect, SMAAPreset } from 'postprocessing'; import { N8AOPostPass } from 'n8ao';
import { CONFIG } from '../core/config.js'; import { LAYERS } from '../core/layers.js'; import { clamp01, damp, smoothstep } from '../core/math.js';
import { fogSwitch } from './atmosphere.js'; import { SunShadow, ViewShadow, bounceAt, forceBounce, setShelter, shelterAt, keepShadow, restoreShadow } from './lighting.js'; import { setMaxAnisotropy, wearGlobals } from './materials.js';
import { Pass, colorTarget } from './fullscreen.js'; import { Bloom } from './bloom.js'; import { Grade } from './grade.js'; import { Shafts } from './shafts.js'; import { Beams } from './beams.js'; import { LampDust } from './lampdust.js'; import { lite } from './lite.js'; import { PIT_LOOK, PitLight } from './pit.js'; import { hallAt, room } from './interior.js'; import { Dof } from './dof.js'; import { Exposure } from './exposure.js'; import { Pulse } from './pulse.js'; import { Governor, GpuTimer, LEVELS, TIERS, guessTier } from './quality.js'; import { FINAL_FRAG } from './final.js'; import { createWater } from './water.js'; import { createIce } from './ice.js'; import { createBrine } from './brine.js'; import { createCrystal, createStorm } from './crystal.js'; import { Flash, FLASH } from './flash.js'; import { BELOW12, CELLHOUSE, COLDSTORE, CanalLight, MINSTER_ROOM, SITES, inBelow, inHouse, inMinster, inStore } from './canal.js'; import { Rime } from './rime.js'; import { createSaltstone } from './saltstone.js'; import { createMirror } from './mirror.js'; import { createField } from './field.js'; import { createSea } from './sea.js'; import { updateHoles } from './holes.js';

const inert = (ctx) => ({ water: createWater(), ice: createIce(), brine: createBrine(), crystal: createCrystal(), saltstone: createSaltstone(), mirror: createMirror(), field: createField(), sea: createSea(), storm: createStorm(), flash() {}, rime: new Rime(ctx), canal: { share: 0, strength: 1, lamps: [], add: (o) => ({ level: 1, ...o, off() {} }), reset() {} }, pit: { share: 0, night: 0, lamps: [], add: (o) => ({ level: 1, ...o, off() {} }), reset() {} }, fxUniforms: null, sunVisibility: 1, quality: 'high', renderer: null, pulse() {}, setGrade() {}, setDof() {}, setExposure() {}, look: () => null, setLook() {}, capture: async () => null, setQuality() {}, draw() {}, update(dt, realDt) { this.rime.update(realDt); this.storm.update(realDt); }, reset() { this.rime.reset(); this.storm.reset(); this.crystal.reset(); this.mirror.reset(); this.field.reset(); this.sea.reset(); }, stats: () => ({ calls: 0, triangles: 0, ms: 0, scale: 1 }) });

/**
 * Rooms with a grade of their own, by train: whoever asks for one of the open works (`open`) gets `grade` in there, and the other one again outside. in_: is a point under the roof; mid: the middle of it, dark once somebody has said that it has a roof; left: what is left of the sky in there.
 * The cell house has the north lights of its sawtooth roof, so three times as much of the day comes in as into the cold store.
 */
const ROOMS = {
  9: { R: COLDSTORE, grade: 'coldroom', open: new Set(['frost', 'thaw']), in_: inStore, mid: new Vector3(COLDSTORE.at[0], COLDSTORE.floor + 6, COLDSTORE.at[2]), left: { deep: 0.05, mouth: 0.22 } },
  10: { R: CELLHOUSE, grade: 'cellroom', open: new Set(['sultry', 'thunderhead', 'downpour']), in_: inHouse, mid: new Vector3(CELLHOUSE.at[0], CELLHOUSE.floor + 5, CELLHOUSE.at[2]), left: { deep: 0.15, mouth: 0.34 } },
  11: { R: MINSTER_ROOM, grade: 'minster', open: new Set(['vesperal']), in_: inMinster, mid: new Vector3(0, 4, (MINSTER_ROOM.z0 + MINSTER_ROOM.z1) / 2), left: MINSTER_ROOM.left },
  /* the hold and the cable tank of the Lodestar; the environment knows better how much sky each has, and says so */ 12: { R: BELOW12[0], grade: 'tween', open: new Set(['lodestar']), in_: inBelow, mid: new Vector3(0, 0, (BELOW12[0].z0 + BELOW12[0].z1) / 2), left: BELOW12[0].left },
};
/** The lamps of the cell house while the works are not under load. */ const PILOT = 0.4;

export async function create(ctx) {
  if (ctx.headless) return inert(ctx);
  const shot = ctx.params.has('shot'), { scene, camera, viewScene, viewCamera, settings, events } = ctx;
  const r = new WebGLRenderer({ canvas: ctx.canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: shot });
  r.setPixelRatio(1); r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 1);
  const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : ''; scene.fog = fogSwitch; viewScene.fog = fogSwitch;
  // Apple's cards through Metal: the compact shader for the hands and gun (lite.js); ?hands=full or ?hands=lite decides otherwise.
  const metal = /metal renderer/i.test(gpu), compact = ctx.params.has('hands') ? ctx.params.get('hands') === 'lite' : metal;
  /** Metal takes flat values from the first corner of a triangle and WebGL from the last, so every draw with one has its indices rewritten. All corners have the same here: take the first. */
  const flatFirst = () => { const e = metal && gl.getExtension('WEBGL_provoking_vertex'); if (e) e.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL); }; flatFirst();

  // ── Targets and passes.
  let W = 0, H = 0, outW = 0, outH = 0, rtMain = null, rtHDR = null, rtLDR = null; const size = new Vector2(1, 1);
  const fxUniforms = { tDepth: { value: null }, uHasDepth: { value: 1 }, uResolution: { value: new Vector2(1, 1) }, uNearFar: { value: new Vector2(camera.near, camera.far) } };
  const copy = new Pass('varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = texture2D(tMap, vUv); }', { tMap: null });
  const over = new Pass('varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = texture2D(tMap, vUv); }', { tMap: null }, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const bloom = new Bloom(), grade = new Grade(), shafts = new Shafts(), beams = new Beams(), dust = new LampDust(), pit = new PitLight(ctx), canal = new CanalLight(), water = createWater(), ice = createIce(), brine = createBrine(), crystal = createCrystal(), saltstone = createSaltstone(), mirror = createMirror(), field = createField(fxUniforms), sea = createSea(), storm = createStorm(), bolt = new Flash(), rime = new Rime(ctx), dof = new Dof(), eye = new Exposure(), gov = new Governor(), timer = shot ? null : new GpuTimer(gl);
  const final = new Pass(FINAL_FRAG, { tMap: null, tWeights: null, uTexel: { value: new Vector2() }, uOut: { value: new Vector2() }, uGrain: 0.02, uSharp: 0.2, uUp: 0.45, uSeed: { value: new Vector2() } }, { defines: { SMAA: 1 } });
  const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH, edgeDetectionMode: EdgeDetectionMode.LUMA }); smaa.initialize(r, false, UnsignedByteType);
  /** Stands in for the scene depth while the first-person layer is drawn into the target that owns the real one. */ const noDepth = new DataTexture(new Float32Array([1]), 1, 1, RedFormat, FloatType); noDepth.needsUpdate = true;
  const aoScene = new Scene(); aoScene.fog = new FogExp2(0, 0.009); const ao = new N8AOPostPass(aoScene, camera, 16, 16); Object.assign(ao.configuration, { transparencyAware: false, gammaCorrection: false, aoRadius: 1.5, distanceFalloff: 1.1, intensity: 2.0, screenSpaceRadius: false }); ao.configuration.color = new Color(0.06, 0.045, 0.04);

  let level = 'high', tier = TIERS.high, auto = settings.quality === 'auto';
  const api = {
    /** The first-person layer uses the compact shader. */ compact, renderer: r, fxUniforms, grade, bloom, shafts, /** The surface of the pounds of the Cut: material({tint, foam, sea}), setLamps(list). */ water, /** The surface of the ice: material({tint, glaze}). */ ice, /** The floor of the pans: material({tint}). */ brine, /** What the current leaves: material({tint}), uLive. */ crystal, /** Salt sawn in blocks: material({tint}), setLamps(list). */ saltstone, /** Still water: material({kind}), ring(pos, power); planar and level are the environment's. */ mirror, /** Field lines round a live coil, and its light: material(), near; drawn by the renderer by itself. */ field, /** The open sea: material(), level, heightAt(x, z), sway. */ sea, /** How dark the thunderhead makes it: set(0..1, seconds). */ storm, /** Lightning, for a frame or two: hard white light from the cloud's side, power 0..1.3. from: a direction towards it or a bearing in radians; without it, where the last strike of the environment was, or the cloud over the works. */ flash(power = 1, from = null) { bolt.start(power, from, camera.position); }, /** How much rime lies on everything: set(0..1, seconds). */ rime, /** Lamplight on the Cut for all that moves; canal.add({node, length, angle, color, power}) hangs a real lamp on a machine. */ canal, /** Sunbeams in the halls of Head Office; the environment sets their strength. */ beams, /** Light underground: pit.add({node, length, angle, color, power}) hangs a real lamp on a machine; .night 0..1 is how far the eye has opened in the dark. */ pit, /** The cap lamp's beam. */ dust, dof, eye, ao, governor: gov, gpu, sunVisibility: 1,
    /** 'auto' | 'low' | 'medium' | 'high' | 'ultra' */ setQuality(l) { auto = l === 'auto'; applyTier(auto ? (shot ? 'high' : guessTier(gpu, innerWidth * innerHeight * Math.min(devicePixelRatio, 1.5) ** 2)) : LEVELS.includes(l) ? l : 'high'); },
    get quality() { return level; }, get auto() { return auto; }, get tier() { return tier; },
    setGrade(name, seconds = 1) { asked = name; grade.set(indoors(name), seconds); },
    /** Short screen reaction: {flash, chroma, vignette, desat, blur} 0..1, decaying over `time` seconds; repeated calls keep the stronger one. `color` tints the flash. */
    pulse(o = {}) { pulse.add(o); if (o.color && o.flash > 0) grade.pass.u.uFlashCol.value.set(o.color.r, o.color.g, o.color.b); },
    /** {focus: metres, aperture: 0..1 (0.3 subtle, 1 strong)} or null. */ setDof(o) { dof.set(o); },
    /** Stops on top of the grade and the eye; 0 in play. */ setExposure(stops) { grade.bias = stops; },
    /** Grade, depth of field and exposure as they are now, to be handed back to setLook() later. */ look: () => ({ grade: grade.save(), focus: dof.focus, aperture: dof.ap, stops: grade.bias }),
    /** Any part may be missing. A complete look is a cut back to another picture, so the eye starts afresh. */ setLook({ grade: g, focus, aperture, stops } = {}) { if (g) grade.load(g); if (aperture !== undefined) { dof.focus = focus; dof.ap = aperture; } if (stops !== undefined) { grade.bias = stops; eye.fresh = true; } },
    /** PNG of the canvas, without the interface. Draws and reads in one task, because the canvas does not keep its picture; at full 3D resolution even if the governor has lowered it. */
    capture() { if (lost || warm < 2) return Promise.resolve(null); const i = gov.i; gov.i = 0; if (i) resize(); try { api.draw(0); return new Promise((ok) => ctx.canvas.toBlob(ok, 'image/png')); } finally { gov.i = i; if (i) resize(); } },
    stats() { const i = r.info; return { calls: last.calls, triangles: last.triangles, worldCalls: last.world, fxCalls: last.fx, viewCalls: last.view, mirrorCalls: last.twice, postCalls: last.calls - last.world - last.fx - last.view - last.twice, ms: +last.ms.toFixed(2), gpu: +((timer?.seconds ?? 0) * 1000).toFixed(2), frame: +(gov.avg * 1000).toFixed(1), scale: +(W / Math.max(outW, 1)).toFixed(3), width: W, height: H, quality: level, auto, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs?.length ?? 0 }; },
  };
  const last = { calls: 0, triangles: 0, /** Shadow maps and opaque world. */ world: 0, fx: 0, view: 0, /** The second look, for the water. */ twice: 0, ms: 0 };
  /** The room the camera is in, if it has a grade of its own (ROOMS). */ let asked = 'day', within = null; const indoors = (name) => (within?.open.has(name) ? within.grade : name), stood = new Vector3(), house = { half: CELLHOUSE.half, floor: CELLHOUSE.floor, top: CELLHOUSE.top, z0: CELLHOUSE.z0, z1: CELLHOUSE.z1, strength: 0, color: new Color() };
  function stage(dt) {
    const train = ctx.convoy?.train, K = ROOMS[train] ?? null; canal.site = K ? SITES[train] : SITES[8]; const p = camera.position, cut = stood.distanceToSquared(p) > 64; stood.copy(p); if (K && shelterAt(K.mid) > 0.99) setShelter({ x: K.R.at[0], half: K.R.half, z0: K.R.z0, z1: K.R.z1, top: K.R.top + 0.3 }, K.left);
    if (train === 10) { const to = ctx.convoyArt?.station?.active ? 1 : PILOT; canal.mains = cut ? to : damp(canal.mains, to, 1.6, dt); }
    const now = K && K.in_(p, within === K ? 1.5 : -0.5) ? K : null; if (now === within) return; const was = within; within = now; if ((now ?? was).open.has(asked)) { grade.set(indoors(asked), cut ? 0 : 1.1); if (cut) eye.fresh = true; }
  }
  const pulse = new Pulse(); /** Real time since the eye last looked, i.e. since the last drawn frame. */ let unseen = 0;

  function applyTier(l) {
    level = l; tier = TIERS[l]; gov.reset(); smaa.applyPreset(SMAAPreset[tier.smaa]); r.capabilities && setMaxAnisotropy(Math.min(tier.aniso, r.capabilities.getMaxAnisotropy())); ctx.assets.anisotropy = tier.aniso;
    const c = ao.configuration; if (tier.ao) { c.halfRes = !tier.aoFull; c.aoSamples = tier.ao; c.denoiseSamples = tier.aoDenoise; c.denoiseRadius = 12; } const s = sunLight()?.shadow; if (s?.isSunShadow) tuneShadow(s); viewSun.castShadow = tier.viewShadow > 0; if (tier.viewShadow) viewSun.shadow.mapSize.set(tier.viewShadow, tier.viewShadow); viewSun.shadow.filter = tier.filter; pit.shadows = tier.viewShadow >= 1024; resize(true); events.emit('render:quality', { level: l, tier });
  }
  function tuneShadow(s) { if (s.mapSize.x !== tier.shadow) { s.mapSize.set(tier.shadow, tier.shadow); } s.filter = tier.filter; s.farEvery = shot ? 1 : tier.farEvery; }

  function disposeTargets() { for (const t of [rtMain, rtHDR, rtLDR]) t?.dispose(); rtMain?.depthTexture?.dispose(); rtMain = rtHDR = rtLDR = null; }
  function resize(force = false) {
    const cssW = Math.max(2, innerWidth), cssH = Math.max(2, innerHeight), dpr = shot ? 1 : Math.min(devicePixelRatio || 1, tier.maxDpr); const oW = Math.round(cssW * dpr), oH = Math.round(cssH * dpr);
    if (oW !== outW || oH !== outH) { outW = oW; outH = oH; r.setSize(outW, outH, false); force = true; }
    const cap = shot ? 1 : Math.min(1, Math.sqrt(tier.maxPixels / (outW * outH))), s = cap * (auto && !shot ? gov.scale : 1), w = Math.max(2, Math.round((outW * s) / 2) * 2), h = Math.max(2, Math.round((outH * s) / 2) * 2); if (!force && w === W && h === H) return;
    W = w; H = h; size.set(W, H); disposeTargets(); const hdr = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, stencilBuffer: false }, samples = Math.min(tier.msaa, r.capabilities.maxSamples);
    rtMain = new WebGLRenderTarget(W, H, { ...hdr, depthBuffer: true, samples }); rtMain.depthTexture = new DepthTexture(W, H, UnsignedIntType); rtMain.depthTexture.minFilter = rtMain.depthTexture.magFilter = NearestFilter; rtHDR = colorTarget(W, H);
    rtLDR = colorTarget(W, H, { type: UnsignedByteType }); bloom.setSize(W, H, tier.bloom); shafts.setSize(W, H); beams.setSize(W, H, tier.beams); dust.pass.define('STEPS', tier.beams.shift > 1 ? 5 : 9); dof.setSize(W, H); smaa.setSize(W, H); if (tier.ao) { ao.setSize(W, H); ao.setDepthTexture(rtMain.depthTexture); }
    fxUniforms.tDepth.value = rtMain.depthTexture; fxUniforms.uResolution.value.set(W, H); final.u.uTexel.value.set(1 / W, 1 / H); final.u.uOut.value.set(outW, outH); final.u.uUp.value = W < outW ? 1 : 0.45; grade.pass.u.uTexel.value.set(1 / W, 1 / H);
    for (const c of [camera, viewCamera]) { c.aspect = cssW / cssH; c.updateProjectionMatrix(); } grade.pass.u.uAspect.value = cssW / cssH;
  }

  // ── Lights that belong to the picture rather than the level.
  const viewSun = new DirectionalLight(new Color(...CONFIG.sunColor), 0); viewSun.shadow = new ViewShadow(); viewScene.add(viewSun, viewSun.target); let fallbackSun = null;
  const sunLight = () => ctx.environment?.sun ?? fallbackSun, sunDir = new Vector3(), q = new Quaternion(), v = new Vector3(), ray = new Vector3();
  let visTarget = 1, visFrame = 0, lost = false, lightScan = 0; const vis = [1, 1, 1, 1];
  function updateSunVisibility(dt) {
    const sun = sunLight(); if (!sun) return; sunDir.copy(sun.position).sub(sun.target.position).normalize(); const i = visFrame++ & 3; ray.copy(camera.position); const s = 0.16; ray.x += i & 1 ? s : -s; ray.y += i & 2 ? s * 0.6 : -s; ray.z += i & 1 ? -s : s;
    const hall = hallAt(camera.position); let hit = ctx.physics.raycast(ray, sunDir, 140, { salt: false }), open = 1; if (hall && hit?.collider?.kind === 'window' && hit.collider.part !== 'screen') { /* glass: on from its other side */ hit = ctx.physics.raycast(ray.copy(hit.point).addScaledVector(sunDir, 0.5 / Math.max(Math.abs(sunDir.x), 0.3)), sunDir, 140, { salt: false }); if (hall.id === 'boardroom') open = 1 - 0.7 * room.blind; }
    vis[i] = hit ? 0 : open; visTarget = (vis[0] + vis[1] + vis[2] + vis[3]) / 4; api.sunVisibility = damp(api.sunVisibility, visTarget, 9, dt);
  }
  /** Additive materials on the first-person layer must not write alpha: that layer is composited over the world. */
  const seen = new WeakSet(); function patchView(o) { if (compact && o.material?.isMeshStandardMaterial) o.material = lite(o.material); const m = o.material; if (!m) return; if (!seen.has(o)) { seen.add(o); const solid = ![].concat(m).some((x) => x.transparent || x.isShaderMaterial || x.userData?.glow); if (solid && o.castShadow !== false) o.receiveShadow = true; } for (const x of Array.isArray(m) ? m : [m]) { if (seen.has(x)) continue; seen.add(x); if (x.blending === AdditiveBlending) { x.blending = CustomBlending; x.blendEquation = AddEquation; x.blendSrc = x.premultipliedAlpha ? OneFactor : SrcAlphaFactor; x.blendDst = OneFactor; x.blendSrcAlpha = ZeroFactor; x.blendDstAlpha = OneFactor; x.needsUpdate = true; } } }
  /** Every light must also be on the FX layer, or three.js sees a different light set in that pass and rechecks every material twice a frame. */
  const lightLayers = (o) => { if (o.isLight) o.layers.enable(LAYERS.FX); };

  // Shaders compile before the first picture, a few at a time and only for what is on stage. All of them at once is over 200 programs and 17 MB of source:
  // the graphics process of a browser can hang on that, and is then killed. The rest follows through compileThings (core/prewarm.js).
  let warm = shot && !ctx.params.has('prewarm') ? 2 : 0; const passes = [copy, over, bloom.first, bloom.down, bloom.up, grade.pass, final, eye.shrink, eye.follow, ...beams.passes, dust.pass, shafts.mask, shafts.b1, shafts.b2, shafts.tint, dof.d, dof.g, dof.m];
  const known = new Set(), drawn = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material;
  /** What decides the shader of a thing, near enough: things with the same key are compiled once. */ const kind = (o) => [[].concat(o.material).map((m) => m.uuid), o.isSkinnedMesh, o.isInstancedMesh, !!o.instanceColor, o.receiveShadow, Object.keys(o.geometry?.attributes ?? {}), Object.keys(o.geometry?.morphAttributes ?? {})].join();
  /** Resolves when the card has done everything it was given, or after a minute. */
  api.finished = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush(); const end = performance.now() + 60000; do await new Promise((ok) => setTimeout(ok, 4)); while (!lost && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < end); gl.deleteSync(f); };
  /**
   * Draw one thing by itself, into the target it will be drawn into in play. On a Mac (ANGLE on Metal) the card's own program is only built at the first draw,
   * which can take seconds for a large shader; a dozen first draws in one frame hang the graphics process until the browser kills it.
   */
  function prime(o, root) {
    const cam = root === viewScene ? viewCamera : camera, fx = root === scene && !(o.layers.mask & (1 << LAYERS.WORLD)), lights = [], was = [root.children, root.background, root.matrixWorldAutoUpdate, o.children, o.visible, o.frustumCulled, o.count, cam.layers.mask, r.getRenderTarget(), fxUniforms.tDepth.value, r.shadowMap.needsUpdate];
    root.traverseVisible((l) => { if (l.isLight) lights.push(l); });
    try {
      root.children = lights.includes(o) ? lights : [...lights, o]; root.background = null; root.matrixWorldAutoUpdate = false; o.children = []; o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; cam.layers.enableAll(); r.shadowMap.needsUpdate = false;
      if (root === viewScene) fxUniforms.tDepth.value = noDepth; r.setRenderTarget(fx ? rtHDR : rtMain); r.render(root, cam);
    } finally { [root.children, root.background, root.matrixWorldAutoUpdate, o.children, o.visible, o.frustumCulled, , cam.layers.mask] = was; if (o.isInstancedMesh) o.count = was[6]; r.setRenderTarget(was[8]); fxUniforms.tDepth.value = was[9]; r.shadowMap.needsUpdate = was[10]; }
  }
  /**
   * Compile the shaders of these things for `root` (the scene or the first-person layer), `size` new programs at a time, then draw each once, alone, waiting for the card every time.
   * onStep(done, total, name); going() false stops it.
   */
  api.compileThings = async (things, root = scene, { size = 4, onStep = () => {}, going = () => true, draw = true } = {}) => {
    if (root === viewScene) { viewScene.environment = scene.environment; viewScene.traverse(patchView); } // as in draw(): both decide the shader
    const cam = root === viewScene ? viewCamera : camera, todo = things.filter((o) => { const k = drawn(o) && kind(o); return k && !known.has(k) && known.add(k); }), count = () => r.info.programs?.length ?? 0;
    const stopped = () => lost || gl.isContextLost() || !going(), quit = (from) => { for (const o of todo.slice(from)) known.delete(kind(o)); return false; }, name = (o) => [].concat(o.material)[0].name || o.name || o.material.type;
    for (let i = 0; i < todo.length; ) {
      if (stopped()) return quit(i); const from = count(), first = i, was = r.getRenderTarget(), jobs = []; r.setRenderTarget(rtMain); onStep(i, todo.length, name(todo[i]));
      // compile() wants a scene; this one holds a single thing and no lights of its own.
      while (i < todo.length && count() - from < size && jobs.length < 40) { const o = todo[i++]; jobs.push(r.compileAsync({ traverseVisible() {}, traverse: (f) => f(o) }, cam, root)); }
      r.setRenderTarget(was); await Promise.race([Promise.all(jobs), new Promise((ok) => setTimeout(ok, 20000))]);
      if (draw) for (let j = first; j < i; j++) { if (stopped()) return quit(j); onStep(j, todo.length, `${name(todo[j])}, first draw`); prime(todo[j], root); await api.finished(); } else await new Promise((ok) => setTimeout(ok, 0));
    }
    onStep(todo.length, todo.length, ''); return true;
  };
  /** Everything drawn under `root` that is visible now. */ api.onStage = (root) => { const out = []; root.traverseVisible((o) => { if (drawn(o)) out.push(o); }); return out; };
  /** Things on stage whose shaders have not been drawn yet: [world, first person]. */ const fresh = () => [scene, viewScene].map((root) => api.onStage(root).filter((o) => !known.has(kind(o))));
  /** True while prepare() is at work; the game stands still for that long (core/game.js). */ api.holding = false;
  /** When another part of the world comes on stage: get its shaders ready one at a time before it is drawn. False if there was nothing to do. */
  api.prepare = () => {
    if (shot || warm < 2 || lost) return false; const [world, hands] = fresh(); if (!world.length && !hands.length) return false; api.holding = true; const onStep = (i, n, name) => events.emit('render:hold', { on: true, i, n, name });
    (async () => { try { await api.compileThings(world, scene, { onStep }); await api.compileThings(hands, viewScene, { onStep }); } catch (e) { console.error('[render] prepare', e); } finally { api.holding = false; events.emit('render:hold', { on: false }); } })(); return true;
  };
  async function warmUp() {
    warm = 1; ctx.environment?.beforeDraw?.(); scene.traverse(lightLayers); const step = (what) => (i, n, name) => events.emit('render:compiling', { what, i, n, name });
    try { await api.compileThings(passes.map((p) => p.mesh), scene, { draw: false, onStep: step('passes') }); await api.compileThings(api.onStage(scene), scene, { onStep: step('world') }); await api.compileThings(api.onStage(viewScene), viewScene, { onStep: step('hands') }); } catch (e) { console.error('[render] warm-up', e); }
    warm = 2; events.emit('render:ready', {});
  }

  api.draw = (realDt = 1 / 60) => {
    if (lost || gl.isContextLost()) return; if (warm < 2) { if (!warm) warmUp(); r.setRenderTarget(null); r.clear(true, false, false); return; } const t0 = performance.now(); if (!shot && gov.sample(realDt, timer.seconds) && auto) resize(); if (gov.wantLower && auto) { gov.wantLower = false; if (level !== 'low') applyTier(LEVELS[LEVELS.indexOf(level) - 1]); } timer?.begin();
    ctx.environment?.beforeDraw?.(); ice.update(camera.position, ctx.time.now); brine.update(camera.position, ctx.time.now); crystal.update(ctx.time.now); saltstone.update(camera.position); updateHoles(camera.position); field.update(ctx.time.now); sea.update(camera.position, ctx.time.now, scene.environment, scene.environmentIntensity, level !== 'low'); mirror.update(ctx.time.now, scene.environment, scene.environmentIntensity); water.update(camera.position, ctx.time.now, scene.environment, scene.environmentIntensity);
    const sun = sunLight(); if (sun && !sun.shadow.isSunShadow && sun.castShadow) { const old = sun.shadow; sun.shadow = new SunShadow(); old.dispose?.(); tuneShadow(sun.shadow); }
    /* Lightning borrows the sun lamp for the frame; whatever is drawn from here on sees only that. */ const flash = sun ? bolt.lend(sun) : 0, lamp = flash > FLASH.turn ? bolt.dir : sunDir, sky = scene.environmentIntensity; grade.kick = FLASH.stops * flash; grade.storm = storm.v; if (flash > 0) scene.environmentIntensity = sky * (1 + 0.3 * flash);
    if (++lightScan % 30 === 1) scene.traverse(lightLayers); if (sun?.shadow.isSunShadow) sun.shadow.lamp = pit.casting ? pit : null; sun?.shadow.step?.(camera); r.info.reset();

    // What stands in still water, if there is any: before the picture that it is in. It reads the shadow maps of the last frame, so the first one goes without.
    last.twice = sun?.shadow.map || !sun?.castShadow ? mirror.render(r, scene, camera, W, H, level) : 0;

    // Opaque world.
    const mask = camera.layers.mask; camera.layers.set(LAYERS.WORLD); r.shadowMap.needsUpdate = !!sun && (sun.intensity > 0.02 || pit.casting); r.setRenderTarget(rtMain); r.clear(true, true, false); r.render(scene, camera); const I = r.info.render; last.world = I.calls - last.twice;
    // Ambient occlusion, or a plain copy: the FX pass needs a target that is not the one owning the depth texture.
    if (tier.ao && !api.noAO) ao.render(r, rtMain, rtHDR); else { copy.u.tMap.value = rtMain.texture; copy.render(r, rtHDR); }
    // Particles, beams, dust. No depth buffer here: shaders compare with fxUniforms.tDepth.
    fxUniforms.uNearFar.value.set(camera.near, camera.far); camera.layers.set(LAYERS.FX); const wu = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; r.setRenderTarget(rtHDR); let n = I.calls; r.render(scene, camera); last.fx = I.calls - n; scene.matrixWorldAutoUpdate = wu; camera.layers.mask = mask;
    // Everything that needs the world's depth comes before the first-person layer, which then reuses the big multisampled target.
    const sh = tier.shafts && sun ? shafts.render(r, rtMain.depthTexture, camera, sunDir, api.shaftStrength ?? 1) : 0, out = dof.active ? dof.render(r, rtHDR.texture, rtMain.depthTexture, camera) : rtHDR, hdr = out.texture; beams.house = within === ROOMS[10] ? house : null; if (beams.house) { house.color.copy(sun?.color ?? house.color).multiplyScalar(sun?.intensity ?? 0); house.strength = 0.0055; } if (sun) beams.render(r, rtMain.depthTexture, camera, sun, lamp, ctx.time.now, out); dust.render(r, rtMain.depthTexture, camera, pit.on ? pit.cap * pit.share : 0, ctx.time.now, out);
    // First-person weapon, lit by the same sun and sky, darkened in shade.
    last.view = 0; if (viewScene.visible && viewScene.children.length > 2) {
      q.copy(camera.quaternion).invert(); if (sun) { viewSun.position.copy(lamp).applyQuaternion(q); viewSun.color.copy(sun.color); viewSun.intensity = sun.intensity * (flash > FLASH.turn ? shelterAt(camera.position) : api.sunVisibility) * (api.viewSunScale ?? 0.85); }
      viewScene.environment = scene.environment; viewScene.environmentIntensity = scene.environmentIntensity * (api.viewAmbient ?? 0.6 + 0.4 * api.sunVisibility) * (0.45 + 0.55 * shelterAt(camera.position)); viewScene.environmentRotation.setFromQuaternion(q); viewScene.traverse(patchView); forceBounce(Math.min(1, bounceAt(camera.position) * 0.72 + (api.viewFill ?? 0.36))); // a little generous: the hands and gun must stay readable in shade
     
      r.shadowMap.needsUpdate = viewSun.castShadow && viewSun.intensity > 0.02; keepShadow(); viewSun.target.updateMatrixWorld(); fxUniforms.tDepth.value = noDepth; const G = wearGlobals, furred = G.uFrost.value, crusted = G.uCrust.value, wet = G.uRain.value; G.uFrost.value = G.uCrust.value = 0; /* what is in the hand stays warm, and is wet only where it rains */ G.uRain.value = wet * smoothstep(0.55, 0.97, shelterAt(camera.position)); r.setRenderTarget(rtMain); r.setClearColor(0x000000, 0); r.clear(true, true, false); n = I.calls; r.render(viewScene, viewCamera); G.uFrost.value = furred; G.uCrust.value = crusted; G.uRain.value = wet; last.view = I.calls - n; r.setClearColor(0x000000, 1); fxUniforms.tDepth.value = rtMain.depthTexture; restoreShadow(); forceBounce(-1); if (last.view) { over.u.tMap.value = rtMain.texture; over.render(r, out); }
    }
    if (flash > 0) { bolt.giveBack(sun); scene.environmentIntensity = sky; } /* the eye does not close for lightning */ else eye.render(r, hdr, unseen); unseen = 0; bloom.render(r, hdr, W, H);
    const g = grade.pass.u; g.tHDR.value = hdr; g.tEye.value = eye.texture; g.tBloom.value = bloom.texture; g.tShafts.value = shafts.texture; g.uShafts.value = sh; grade.apply(pulse.now); if (!settings.motionBlur) g.uBlur.value = 0; grade.pass.render(r, rtLDR);
    smaa.update(r, rtLDR, realDt); const f = final.u; f.tMap.value = rtLDR.texture; f.tWeights.value = smaa.weightsTexture; f.uGrain.value = settings.filmGrain ? 0.034 * grade.get('grain') : 0; f.uSeed.value.set(Math.random(), Math.random()); final.render(r, null); timer?.end();
    last.calls = I.calls; last.triangles = I.triangles; last.ms += (performance.now() - t0 - last.ms) * 0.1;
  };

  /** Everything that takes time happens here, once per game tick; draw() only shows the state. */
  api.update = (dt, realDt) => { updateSunVisibility(realDt); grade.update(realDt); pit.update(realDt, camera); stage(realDt); bolt.update(realDt); rime.update(realDt); storm.update(realDt); field.attend(ctx.physics?.magnet, canal, camera.position, dt, ctx.convoy?.train === 12); grade.coil = field.near; canal.update(camera); wearGlobals.uDeep.value = canal.on ? 1 : 0; grade.night = pit.night * pit.share * PIT_LOOK.open; pulse.update(realDt); unseen += realDt; };
  api.init = async () => {
    if (!ctx.environment?.sun) { // environment module is a stub: give the scene a plain sun and sky so it can still be judged
      const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js'); const t = await new HDRLoader().loadAsync('assets/hdri/dev_1k.hdr'); t.mapping = EquirectangularReflectionMapping; scene.environment = new PMREMGenerator(r).fromEquirectangular(t).texture; scene.environmentIntensity = 0.8; scene.background = t;
      fallbackSun = new DirectionalLight(new Color(...CONFIG.sunColor), 5.2); fallbackSun.position.copy(CONFIG.sunDir).multiplyScalar(100); fallbackSun.castShadow = true; scene.add(fallbackSun, fallbackSun.target);
    }
  };
  api.reset = () => { pulse.clear(); pit.reset(); canal.reset(); rime.reset(); storm.reset(); bolt.reset(); brine.reset(); crystal.reset(); mirror.reset(); field.reset(); sea.reset(); dof.set(null); eye.fresh = true; grade.pass.u.uFlashCol.value.set(1.6, 1.45, 1.2); };
  const foot = ({ surface, pos, weight = 0.6, speed }) => { if (surface === 'brine' && pos) brine.ring(pos, speed > 6 ? 0.9 : weight); else if (surface === 'puddle' && pos) mirror.ring(pos, speed > 6 ? 0.9 : weight); }; for (const n of ['player:step', 'player:land', 'enemy:step']) events.on(n, foot); events.on('lightning', ({ pos } = {}) => pos && bolt.struck(pos));
  events.on('part:wait', ({ on, part } = {}) => { if (on && part === 11) saltstone.fetch(); }); /* the field lines of part twelve: when it has arrived, or when somebody goes there; before the picture, so that render.prepare() finds them */ events.on('part:ready', ({ part } = {}) => { if (part === 12 && ctx.parts?.lazy) field.build(scene); }); events.on('convoy:train', ({ train } = {}) => { if (train === 12) field.build(scene); }); addEventListener('resize', () => resize()); events.on('settings:change', ({ key, value }) => { if (key === 'quality') api.setQuality(value); });
  ctx.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); ctx.canvas.addEventListener('webglcontextrestored', () => { lost = false; flatFirst(); W = H = 0; timer?.reset(); eye.fresh = true; resize(true); events.emit('render:restored', {}); });
  api.setQuality(ctx.params.get('q') ?? settings.quality); return api;
}
export { TIERS };
