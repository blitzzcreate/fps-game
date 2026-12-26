// Sky, sun, salt desert, weather.
// API: setWeather(name, seconds) 'clear'|'haze'|'storm'|'sunset', weather, storm 0..1, sun (DirectionalLight), sunDir, wind (Vector3),
//      lightning({near, dir}), dustWall({from:'left'|'right', seconds}).
// setWeather('storm', s) with s > 12 darkens first and shows the front on the horizon; dustWall() (or 20 s of waiting) brings it down.
import { Color, DirectionalLight, Group, Vector3 } from 'three';
import { CONFIG } from '../core/config.js'; import { LAYERS } from '../core/layers.js'; import { DEG, clamp01 } from '../core/math.js';
import { WEATHER, mixWeather } from './weather.js';

/** Weather state shared by the real and the headless version: cross-fade, storm staging, events. apply(numbers) shows it. */
class Weather {
  constructor(ctx, api) { this.ctx = ctx; this.api = api; this.apply = () => {}; this.onRun = null; this.reset(); }
  reset() { this.from = null; this.to = WEATHER.clear; this.cur = mixWeather(this.to, this.to, 1); this.t = 1; this.dur = 0; this.hold = -1; this.hit = 0; this.api.weather = 'clear'; }
  fade(to, seconds) { this.from = this.cur; this.to = to; this.dur = seconds; this.t = seconds > 0 ? 0 : 1; if (this.t === 1) { this.cur = mixWeather(to, to, 1); this.apply(this.cur); } }
  set(name, seconds = 6) {
    if (!WEATHER[name]) return console.warn('[environment] unknown weather', name); const same = this.api.weather === name && name === 'storm'; this.api.weather = name; const staged = name === 'storm' && seconds > 12; if (!(same && this.hold >= 0 && staged)) { this.hold = -1; if (!staged) this.hit = 0; this.fade(staged ? WEATHER.gale : WEATHER[name], seconds); if (staged) this.hold = seconds + 20; }
    this.ctx.render?.setGrade?.(WEATHER[name].grade, seconds); this.ctx.events.emit('weather', { name, seconds });
  }
  /** The front arrives over the last few seconds of `seconds`. */
  wall({ from = 'left', seconds = 14 } = {}) { if (this.api.weather !== 'storm') { this.api.weather = 'storm'; this.ctx.render?.setGrade?.('storm', seconds); this.ctx.events.emit('weather', { name: 'storm', seconds }); } this.hold = -1; if (this.to !== WEATHER.gale && this.to !== WEATHER.storm) this.fade(WEATHER.gale, seconds * 0.7); this.hit = seconds; this.onRun?.(from, seconds); }
  update(dt) {
    if (dt <= 0) return false; let ch = false; if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.dur); this.cur = mixWeather(this.from, this.to, this.t * this.t * (3 - 2 * this.t)); ch = true; }
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.wall({ seconds: 14 });
    if (this.hit > 0 && (this.hit -= dt) <= 1.6) { this.hit = 0; this.fade(WEATHER.storm, 3.2); }
    if (ch) this.apply(this.cur); return ch;
  }
}

export async function create(ctx) {
  const api = { weather: 'clear', storm: 0, sun: null, wind: new Vector3(0, 0, 14), sunDir: CONFIG.sunDir.clone(), lightning() {}, dustWall(o) { w.wall(o); }, setWeather(name, seconds) { w.set(name, seconds); } }; const w = new Weather(ctx, api); api.state = w;
  if (ctx.headless) { w.apply = (c) => { api.storm = c.storm; api.wind.set(...c.wind); }; w.apply(w.cur); api.lightning = () => ctx.events.emit('lightning', { pos: new Vector3(), strength: 1 }); api.update = (dt) => { w.update(dt); }; api.reset = () => { w.reset(); w.apply(w.cur); }; return api; }

  const [{ atmosphere }, { setBounce }, { wearGlobals }, { Sky }, { Ground }, { FarHaulers, Ranges, Ruts, Scatter }, { Storm }] = await Promise.all([import('../render/atmosphere.js'), import('../render/lighting.js'), import('../render/materials.js'), import('./sky.js'), import('./ground.js'), import('./scatter.js'), import('./storm.js')]);
  const { scene, camera } = ctx, r = ctx.render.renderer, stubRender = !ctx.render.grade, sky = new Sky(ctx), ground = new Ground(ctx, sky), group = new Group(); group.name = 'environment';
  const sun = (api.sun = new DirectionalLight(new Color(...CONFIG.sunColor), 5.2)); sun.castShadow = !stubRender; sun.layers.enable(LAYERS.FX); scene.add(sun, sun.target, sky.mesh, ground.mesh, ground.near, group); ctx.assets.loadModel('convoy/far_hauler');
  await Promise.all([sky.load(), ground.load()]); const noise = ground.u.tMacro.value; sky.u.tNoise.value = noise;
  const light = { uSunCol: { value: new Color() }, uSkyE: { value: new Color() } }, scatter = new Scatter(ctx, group), ranges = new Ranges(group, { ...light, tNoise: { value: noise } }), ruts = new Ruts(ctx, group, noise), haulers = new FarHaulers(ctx, group, ground.dust, light), storm = new Storm(ctx, group, { macro: noise, dust: ground.dust }, light);
  const az = Math.atan2(CONFIG.sunDir.z, CONFIG.sunDir.x), salt = new Color(), E = light.uSkyE.value, S = light.uSunCol.value; let shade = 0;

  w.apply = (c) => {
    const a = atmosphere, el = c.sunEl * DEG, dim = 1 - 0.82 * shade; api.storm = c.storm; api.wind.set(...c.wind); api.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    a.haze.setRGB(...c.haze).multiplyScalar(1 - 0.35 * shade); a.glow.setRGB(...c.glow).multiplyScalar(dim); a.density = c.density; a.falloff = c.falloff; a.g = c.g; a.dust.setRGB(...c.dust); a.dustDensity = c.dustDensity; a.dustFalloff = c.dustFalloff; a.clear = c.clear; a.hardness = c.hardness; a.skyVeil = c.skyVeil; a.storm = c.storm; a.sunDir.copy(api.sunDir); a.commit();
    sun.color.setRGB(...c.sunColor); sun.intensity = stubRender ? 0 : c.sun * dim; S.copy(sun.color).multiplyScalar(c.sun * dim); E.setRGB(...c.skyE);
    const u = sky.u; u.uSkyA.value.set(...c.skyTint, c.sky); u.uSkyB.value.set(...c.skyTintB, c.skyB); u.uSkyMix.value = c.skyMix; u.uSunCol.value.copy(sun.color); u.uDisc.value = c.disc * dim; u.uVeil.value.set(...c.veilCol, c.veil); u.uTear.value = c.tear; u.uAnti.value = c.anti; sky.aim(api.sunDir);
    // Upward light from the salt: sun and sky on a flat white surface.
    salt.copy(S).multiplyScalar(Math.max(api.sunDir.y, 0)).add(E).multiplyScalar(0.74 / Math.PI); salt.g *= 0.975; salt.b *= 0.93; u.uGround.value.copy(salt); setBounce({ salt, sunSide: Math.sign(api.sunDir.x) || -1 }); scene.environmentIntensity = c.env; wearGlobals.uDustBoost.value = c.dustBoost;
    const g = ground.u; g.uSunCol.value.copy(S); g.uEnvGain.value = c.env; g.uDrift.value = c.drift; g.uWet.value = c.wet; g.uGlint.value = c.glint; g.uGlitter.value = Math.min(1, c.disc) * dim; g.uDriftCol.value.setRGB(...c.driftCol); scatter.shade.uShade.value.copy(E).multiplyScalar(0.72 / Math.PI); ctx.render.shaftStrength = c.shafts * dim;
  };
  w.onRun = (from, seconds) => storm.run(from, seconds); storm.onHit = (k) => { if (k > 0.5 && !storm.felt) { storm.felt = true; storm.air.gust = 1; ctx.cameraRig.shake(0.45); ctx.render.pulse?.({ vignette: 0.35, chroma: 0.06, time: 1.4 }); ctx.convoy.jolt(null, { roll: 0.05 }); } };
  const setTier = (t) => { if (!t) return; ground.setQuality(t.ground, Math.min(t.aniso, r.capabilities.getMaxAnisotropy())); scatter.density = t.props; storm.air.steps(t.air); }; ctx.events.on('render:quality', ({ tier }) => setTier(tier)); setTier(ctx.render.tier); ctx.events.on('render:restored', () => sky.lost());
  w.apply(w.cur);
  return Object.assign(api, {
    sky, ground, scatter, ranges, haulers, ruts, stormFx: storm,
    lightning: (o) => storm.strike(o),
    async init() { haulers.useModel(ctx.assets.scene('convoy/far_hauler')); },
    update(dt) { w.update(dt); if (api.weather === 'storm') { if (w.to === WEATHER.gale) storm.loom(clamp01(w.t)); else if (w.hit <= 0 && (storm.mode === 'loom' || w.t >= 1)) storm.mode = 'past'; } else if (storm.mode !== 'none' && (api.weather === 'clear' || w.t > 0.4)) storm.clear(); if (storm.mode === 'none' || storm.mode === 'loom') storm.felt = false; const s = storm.shade; if (Math.abs(s - shade) > 0.004) { shade = s; w.apply(w.cur); } },
    lateUpdate(dt, realDt) {
      const c = camera.position, D = ctx.convoy.distance, cur = w.cur; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(api.sunDir, 100); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sky.mesh.position.copy(c); sky.update(ctx.time.now);
      ground.update(dt, D, ctx.convoy.speed, api.wind); scatter.update(D, c, innerHeight); ranges.update(D); ruts.update(D); haulers.update(ctx.time.now, D); storm.update(dt, realDt, { storm: cur.storm, wind: api.wind, dist: D, auto: ctx.game.state === 'playing' && !ctx.game.cinematic, dustTint: cur.airTint, air: cur.air, low: cur.low });
    },
    /** Called by the renderer before each frame: rebuilds the environment map in a few steps while the weather changes. */
    beforeDraw() { const k = `${w.to === WEATHER.gale ? 'gale' : api.weather}:${w.t >= 1 ? 1 : Math.floor(w.t * 8) / 8}:${Math.round(shade * 3)}`; if (sky.updateEnvironment(r, k)) { ground.u.tEnv.value = scene.environment; ctx.viewScene.environment = scene.environment; } },
    reset() { w.reset(); ruts.clear(); storm.clear(); storm.felt = false; shade = 0; w.apply(w.cur); ctx.render?.setGrade?.('day', 0); },
  });
}
