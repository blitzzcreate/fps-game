// Plain renderer so other modules can be seen before the real pipeline exists.
import { WebGLRenderer, AgXToneMapping, EquirectangularReflectionMapping, DirectionalLight, Color } from 'three'; import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; import { CONFIG } from '../core/config.js';
export async function create(ctx) {
  if (ctx.headless) return {};
  const r = new WebGLRenderer({ canvas: ctx.canvas, antialias: true, preserveDrawingBuffer: ctx.params.has('shot') }); r.setPixelRatio(ctx.params.has('shot') ? 1 : Math.min(devicePixelRatio, 1.5)); r.toneMapping = AgXToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.autoClear = false;
  const env = await new HDRLoader().loadAsync('assets/hdri/dev_1k.hdr'); env.mapping = EquirectangularReflectionMapping; ctx.scene.environment = env; ctx.scene.environmentIntensity = 0.7; ctx.scene.background = env; ctx.viewScene.environment = env; ctx.viewScene.environmentIntensity = 0.8;
  const sun = new DirectionalLight(new Color(...CONFIG.sunColor), 5.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0003; Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 }); ctx.scene.add(sun, sun.target); const vs = new DirectionalLight(new Color(...CONFIG.sunColor), 3); ctx.viewScene.add(vs, vs.target);
  const size = () => { r.setSize(innerWidth, innerHeight, false); for (const c of [ctx.camera, ctx.viewCamera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } }; size(); addEventListener('resize', size);
  return { renderer: r, draw() { sun.target.position.copy(ctx.camera.position); sun.position.copy(ctx.camera.position).addScaledVector(CONFIG.sunDir, 130); vs.position.copy(CONFIG.sunDir).applyQuaternion(ctx.camera.quaternion.clone().invert()); r.clear(); r.render(ctx.scene, ctx.camera); r.clearDepth(); r.render(ctx.viewScene, ctx.viewCamera); } };
}
