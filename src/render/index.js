// The renderer. One frame:
//   shadows → opaque world (HDR, MSAA) → ambient occlusion → FX layer (reads scene depth) → first-person layer → bloom, light shafts
//   → [depth of field] → grade and tone map → SMAA → upscale, sharpen, grain.
// API: renderer, draw(realDt), setQuality(level), quality, setGrade(name, seconds), pulse({flash, chroma, vignette, desat, blur, time}),
//      setDof({focus, aperture}|null), sunVisibility, stats(), fxUniforms {tDepth, uHasDepth, uResolution, uNearFar}.
import { AdditiveBlending, Color, CustomBlending, DepthTexture, DirectionalLight, FogExp2, HalfFloatType, LinearFilter, LinearSRGBColorSpace, NearestFilter, NoToneMapping, OneFactor, OneMinusSrcAlphaFactor, PCFShadowMap, PMREMGenerator, Quaternion, Scene, SrcAlphaFactor, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer, ZeroFactor, AddEquation, EquirectangularReflectionMapping } from 'three';
import { EdgeDetectionMode, SMAAEffect, SMAAPreset } from 'postprocessing'; import { N8AOPostPass } from 'n8ao';
import { CONFIG } from '../core/config.js'; import { LAYERS } from '../core/layers.js'; import { clamp01, damp } from '../core/math.js';
import { fogSwitch } from './atmosphere.js'; import { SunShadow, bounceAt, forceBounce } from './lighting.js'; import { setMaxAnisotropy } from './materials.js';
import { Pass, colorTarget } from './fullscreen.js'; import { Bloom } from './bloom.js'; import { Grade } from './grade.js'; import { Shafts } from './shafts.js'; import { Dof } from './dof.js'; import { Governor, GpuTimer, LEVELS, TIERS, guessTier } from './quality.js'; import { FINAL_FRAG } from './final.js';

const inert = () => ({ fxUniforms: null, sunVisibility: 1, quality: 'high', renderer: null, pulse() {}, setGrade() {}, setDof() {}, setQuality() {}, draw() {}, stats: () => ({ calls: 0, triangles: 0, ms: 0, scale: 1 }) });

export async function create(ctx) {
  if (ctx.headless) return inert();
  const shot = ctx.params.has('shot'), { scene, camera, viewScene, viewCamera, settings, events } = ctx;
  const r = new WebGLRenderer({ canvas: ctx.canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: shot });
  r.setPixelRatio(1); r.toneMapping = NoToneMapping; r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 1);
  const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : ''; scene.fog = fogSwitch; viewScene.fog = fogSwitch;

  // ── Targets and passes.
  let W = 0, H = 0, outW = 0, outH = 0, rtMain = null, rtHDR = null, rtView = null, rtLDR = null, rtPost = null; const size = new Vector2(1, 1);
  const fxUniforms = { tDepth: { value: null }, uHasDepth: { value: 1 }, uResolution: { value: new Vector2(1, 1) }, uNearFar: { value: new Vector2(camera.near, camera.far) } };
  const copy = new Pass('varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = texture2D(tMap, vUv); }', { tMap: null });
  const over = new Pass('varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = texture2D(tMap, vUv); }', { tMap: null }, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const bloom = new Bloom(), grade = new Grade(), shafts = new Shafts(), dof = new Dof(), gov = new Governor(), timer = shot ? null : new GpuTimer(gl);
  const final = new Pass(FINAL_FRAG, { tMap: null, tWeights: null, uTexel: { value: new Vector2() }, uOut: { value: new Vector2() }, uGrain: 0.02, uSharp: 0.2, uSeed: { value: new Vector2() } }, { defines: { SMAA: 1 } });
  const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH, edgeDetectionMode: EdgeDetectionMode.LUMA }); smaa.initialize(r, false, UnsignedByteType);
  const aoScene = new Scene(); aoScene.fog = new FogExp2(0, 0.009); const ao = new N8AOPostPass(aoScene, camera, 16, 16); Object.assign(ao.configuration, { transparencyAware: false, gammaCorrection: false, aoRadius: 1.5, distanceFalloff: 1.1, intensity: 2.0, screenSpaceRadius: false }); ao.configuration.color = new Color(0.06, 0.045, 0.04);

  let level = 'high', tier = TIERS.high, auto = settings.quality === 'auto';
  const api = {
    renderer: r, fxUniforms, grade, bloom, shafts, dof, ao, governor: gov, gpu, sunVisibility: 1,
    /** 'auto' | 'low' | 'medium' | 'high' | 'ultra' */ setQuality(l) { auto = l === 'auto'; applyTier(auto ? (shot ? 'high' : guessTier(gpu, innerWidth * innerHeight * Math.min(devicePixelRatio, 1.5) ** 2)) : LEVELS.includes(l) ? l : 'high'); },
    get quality() { return level; }, get auto() { return auto; }, get tier() { return tier; },
    setGrade(name, seconds = 1) { grade.set(name, seconds); },
    /** Short screen reaction. Values 0..1, decaying over `time` seconds; repeated calls keep the stronger one. */
    pulse({ flash = 0, chroma = 0, vignette = 0, desat = 0, blur = 0, time = 0.35, color } = {}) { const p = pulse, v = { flash, chroma, vignette, desat, blur }; for (const k in v) if (v[k] > p[k].v * p[k].env()) { p[k].v = v[k]; p[k].t = 0; p[k].d = Math.max(time, 0.02); } if (color && flash > 0) grade.pass.u.uFlashCol.value.set(color.r, color.g, color.b); },
    /** {focus: metres, aperture: 0..1 (0.3 subtle, 1 strong)} or null. */ setDof(o) { dof.set(o); },
    stats() { const i = r.info; return { calls: last.calls, triangles: last.triangles, shadowCalls: last.shadowCalls, passes: last.passes, ms: +last.ms.toFixed(2), gpu: +((timer?.seconds ?? 0) * 1000).toFixed(2), frame: +(gov.avg * 1000).toFixed(1), scale: +(W / Math.max(outW, 1)).toFixed(3), width: W, height: H, quality: level, auto, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs?.length ?? 0 }; },
  };
  const last = { calls: 0, triangles: 0, shadowCalls: 0, passes: 0, ms: 0 };
  const env = function () { return this.t >= this.d ? 0 : (1 - this.t / this.d) ** 2; }, pulse = {}, pv = {}; for (const k of ['flash', 'chroma', 'vignette', 'desat', 'blur']) { pulse[k] = { v: 0, t: 1, d: 1, env }; pv[k] = 0; }

  function applyTier(l) {
    level = l; tier = TIERS[l]; gov.reset(); smaa.applyPreset(SMAAPreset[tier.smaa]); r.capabilities && setMaxAnisotropy(Math.min(tier.aniso, r.capabilities.getMaxAnisotropy())); ctx.assets.anisotropy = tier.aniso;
    const c = ao.configuration; if (tier.ao) { c.halfRes = !tier.aoFull; c.aoSamples = tier.ao; c.denoiseSamples = tier.aoDenoise; c.denoiseRadius = 12; } const s = sunLight()?.shadow; if (s?.isSunShadow) tuneShadow(s); resize(true); events.emit('render:quality', { level: l, tier });
  }
  function tuneShadow(s) { if (s.mapSize.x !== tier.shadow) { s.mapSize.set(tier.shadow, tier.shadow); } s.filter = tier.filter; s.farEvery = shot ? 1 : tier.farEvery; }

  function disposeTargets() { for (const t of [rtMain, rtHDR, rtView, rtLDR, rtPost]) t?.dispose(); rtMain?.depthTexture?.dispose(); rtMain = rtHDR = rtView = rtLDR = rtPost = null; }
  function resize(force = false) {
    const cssW = Math.max(2, innerWidth), cssH = Math.max(2, innerHeight), dpr = shot ? 1 : Math.min(devicePixelRatio || 1, tier.maxDpr); const oW = Math.round(cssW * dpr), oH = Math.round(cssH * dpr);
    if (oW !== outW || oH !== outH) { outW = oW; outH = oH; r.setSize(outW, outH, false); force = true; }
    const cap = shot ? 1 : Math.min(1, Math.sqrt(tier.maxPixels / (outW * outH))), s = cap * (auto && !shot ? gov.scale : 1), w = Math.max(2, Math.round((outW * s) / 2) * 2), h = Math.max(2, Math.round((outH * s) / 2) * 2); if (!force && w === W && h === H) return;
    W = w; H = h; size.set(W, H); disposeTargets(); const hdr = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, stencilBuffer: false }, samples = Math.min(tier.msaa, r.capabilities.maxSamples);
    rtMain = new WebGLRenderTarget(W, H, { ...hdr, depthBuffer: true, samples }); rtMain.depthTexture = new DepthTexture(W, H, UnsignedIntType); rtMain.depthTexture.minFilter = rtMain.depthTexture.magFilter = NearestFilter; rtHDR = colorTarget(W, H); rtView = new WebGLRenderTarget(W, H, { ...hdr, depthBuffer: true, samples: Math.max(samples, level === 'low' ? 0 : 2) });
    rtLDR = colorTarget(W, H, { type: UnsignedByteType }); bloom.setSize(W, H, tier.bloom); shafts.setSize(W, H); dof.setSize(W, H); smaa.setSize(W, H); if (tier.ao) { ao.setSize(W, H); ao.setDepthTexture(rtMain.depthTexture); }
    fxUniforms.tDepth.value = rtMain.depthTexture; fxUniforms.uResolution.value.set(W, H); final.u.uTexel.value.set(1 / W, 1 / H); final.u.uOut.value.set(outW, outH); final.define('UPSCALE', W < outW ? 1 : false); grade.pass.u.uTexel.value.set(1 / W, 1 / H);
    for (const c of [camera, viewCamera]) { c.aspect = cssW / cssH; c.updateProjectionMatrix(); } grade.pass.u.uAspect.value = cssW / cssH;
  }

  // ── Lights that belong to the picture rather than the level.
  const viewSun = new DirectionalLight(new Color(...CONFIG.sunColor), 0); viewScene.add(viewSun, viewSun.target); let fallbackSun = null;
  const sunLight = () => ctx.environment?.sun ?? fallbackSun, sunDir = new Vector3(), q = new Quaternion(), v = new Vector3(), ray = new Vector3();
  let visTarget = 1, visFrame = 0, lost = false, lightScan = 0; const vis = [1, 1, 1, 1];
  function updateSunVisibility(dt) {
    const sun = sunLight(); if (!sun) return; sunDir.copy(sun.position).sub(sun.target.position).normalize(); const i = visFrame++ & 3; ray.copy(camera.position); const s = 0.16; ray.x += i & 1 ? s : -s; ray.y += i & 2 ? s * 0.6 : -s; ray.z += i & 1 ? -s : s;
    vis[i] = ctx.physics.raycast(ray, sunDir, 140, { salt: false }) ? 0 : 1; visTarget = (vis[0] + vis[1] + vis[2] + vis[3]) / 4; api.sunVisibility = damp(api.sunVisibility, visTarget, 9, dt);
  }
  /** Additive materials on the first-person layer must not write alpha: that layer is composited over the world. */
  const seen = new WeakSet(); function patchView(o) { const m = o.material; if (!m) return; for (const x of Array.isArray(m) ? m : [m]) { if (seen.has(x)) continue; seen.add(x); if (x.blending === AdditiveBlending) { x.blending = CustomBlending; x.blendEquation = AddEquation; x.blendSrc = x.premultipliedAlpha ? OneFactor : SrcAlphaFactor; x.blendDst = OneFactor; x.blendSrcAlpha = ZeroFactor; x.blendDstAlpha = OneFactor; x.needsUpdate = true; } } }
  /** Every light must also be on the FX layer, or three.js sees a different light set in that pass and rechecks every material twice a frame. */
  const lightLayers = (o) => { if (o.isLight) o.layers.enable(LAYERS.FX); };

  api.draw = (realDt = 1 / 60) => {
    if (lost || gl.isContextLost()) return; const t0 = performance.now(); if (!shot && gov.sample(realDt, timer.seconds) && auto) resize(); if (gov.wantLower && auto) { gov.wantLower = false; if (level !== 'low') applyTier(LEVELS[LEVELS.indexOf(level) - 1]); } timer?.begin();
    ctx.environment?.beforeDraw?.(); grade.update(realDt); for (const k in pulse) { const p = pulse[k]; p.t += realDt; pv[k] = p.v * p.env(); }
    const sun = sunLight(); if (sun && !sun.shadow.isSunShadow && sun.castShadow) { const old = sun.shadow; sun.shadow = new SunShadow(); old.dispose?.(); tuneShadow(sun.shadow); }
    if (++lightScan % 30 === 1) scene.traverse(lightLayers); sun?.shadow.step?.(camera); r.info.reset();

    // Opaque world.
    const mask = camera.layers.mask; camera.layers.set(LAYERS.WORLD); r.shadowMap.needsUpdate = !!sun && sun.intensity > 0.02; r.setRenderTarget(rtMain); r.clear(true, true, false); r.render(scene, camera); const worldCalls = r.info.render.calls;
    // Ambient occlusion, or a plain copy: the FX pass needs a target that is not the one owning the depth texture.
    if (tier.ao && !api.noAO) ao.render(r, rtMain, rtHDR); else { copy.u.tMap.value = rtMain.texture; copy.render(r, rtHDR); }
    // Particles, beams, dust. No depth buffer here: shaders compare with fxUniforms.tDepth.
    fxUniforms.uNearFar.value.set(camera.near, camera.far); camera.layers.set(LAYERS.FX); const wu = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; r.setRenderTarget(rtHDR); r.render(scene, camera); scene.matrixWorldAutoUpdate = wu; camera.layers.mask = mask;
    // First-person weapon, lit by the same sun and sky, darkened in shade.
    if (viewScene.children.length > 2) {
      q.copy(camera.quaternion).invert(); if (sun) { viewSun.position.copy(sunDir).applyQuaternion(q); viewSun.color.copy(sun.color); viewSun.intensity = sun.intensity * api.sunVisibility * (api.viewSunScale ?? 0.85); }
      viewScene.environment = scene.environment; viewScene.environmentIntensity = scene.environmentIntensity * (0.55 + 0.3 * api.sunVisibility); viewScene.environmentRotation.setFromQuaternion(q); viewScene.traverse(patchView); forceBounce(bounceAt(camera.position) * 0.9 + 0.1);
      r.setRenderTarget(rtView); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(viewScene, viewCamera); r.setClearColor(0x000000, 1); forceBounce(-1); over.u.tMap.value = rtView.texture; over.render(r, rtHDR);
    }
    let hdr = rtHDR.texture; if (dof.active) hdr = dof.render(r, hdr, rtMain.depthTexture, camera);
    bloom.render(r, hdr, W, H); const sh = tier.shafts && sun ? shafts.render(r, rtMain.depthTexture, camera, sunDir, api.shaftStrength ?? 1) : 0; grade.pass.define('SHAFTS', sh > 0 ? 1 : false);
    const g = grade.pass.u; g.tHDR.value = hdr; g.tBloom.value = bloom.texture; g.tShafts.value = shafts.texture; g.uShafts.value = sh; grade.apply(pv); if (!settings.motionBlur) g.uBlur.value = 0; grade.pass.render(r, rtLDR);
    smaa.update(r, rtLDR, realDt); const f = final.u; f.tMap.value = rtLDR.texture; f.tWeights.value = smaa.weightsTexture; f.uGrain.value = settings.filmGrain ? 0.034 * grade.get('grain') : 0; f.uSeed.value.set(Math.random(), Math.random()); final.render(r, null); timer?.end();
    last.calls = r.info.render.calls; last.triangles = r.info.render.triangles; last.shadowCalls = worldCalls; last.ms += (performance.now() - t0 - last.ms) * 0.1;
  };

  api.update = (dt, realDt) => updateSunVisibility(realDt);
  api.init = async () => {
    if (!ctx.environment?.sun) { // environment module is a stub: give the scene a plain sun and sky so it can still be judged
      const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js'); const t = await new HDRLoader().loadAsync('assets/hdri/dev_1k.hdr'); t.mapping = EquirectangularReflectionMapping; scene.environment = new PMREMGenerator(r).fromEquirectangular(t).texture; scene.environmentIntensity = 0.8; scene.background = t;
      fallbackSun = new DirectionalLight(new Color(...CONFIG.sunColor), 5.2); fallbackSun.position.copy(CONFIG.sunDir).multiplyScalar(100); fallbackSun.castShadow = true; scene.add(fallbackSun, fallbackSun.target);
    }
  };
  api.reset = () => { for (const k in pulse) pulse[k].t = 1e3; dof.set(null); grade.pass.u.uFlashCol.value.set(1.6, 1.45, 1.2); };
  addEventListener('resize', () => resize()); events.on('settings:change', ({ key, value }) => { if (key === 'quality') api.setQuality(value); });
  ctx.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); ctx.canvas.addEventListener('webglcontextrestored', () => { lost = false; W = H = 0; timer?.reset(); resize(true); events.emit('render:restored', {}); });
  api.setQuality(ctx.params.get('q') ?? settings.quality); return api;
}
export { TIERS };
