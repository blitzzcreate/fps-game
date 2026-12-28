// Sky, sun, ground, weather, for the four biomes: the salt desert, the Char (night, black glass), the yard of the Terminus (morning) and the town of Basin Nine (noon); in the last two nothing moves.
// API: setWeather(name, seconds) 'clear'|'haze'|'storm'|'sunset'|'night'|'ashfall'|'dawn'|'morning'|'smoke'|'noon'|'steam',
//      setBiome('salt'|'char'|'yard'|'town', seconds until the border passes under the camera; for the yard and the town: seconds to dissolve in or out), biome,
//      steamVent(seconds): the stacks and safety valves of the works let go (also on the event `boilers:vent`); how much they steam otherwise follows convoyArt.boilers.pressure,
//      groundAt(z), dark 0..1, weather, storm 0..1, sun (DirectionalLight), sunDir, wind (Vector3),
//      lightning({near, dir}), dustWall({from:'left'|'right', seconds}).
// setWeather('storm', s) with s > 12 darkens first and shows the front on the horizon; dustWall() (or 20 s of waiting) brings it down.
import { Color, DirectionalLight, Group, Vector3 } from 'three';
import { CONFIG } from '../core/config.js'; import { LAYERS } from '../core/layers.js'; import { DEG, clamp01, noise1, smoothstep } from '../core/math.js';
import { AIRSTREAM, WEATHER, mixWeather } from './weather.js'; import { Biome } from './biome.js';

const _moonShaft = new Vector3(0.55, 0.72, 1.0);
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

/** The wind felt where the player is: the weather's own, less the airstream a slower train no longer makes. */
const windNow = (out, c, speed) => out.set(c.wind[0], c.wind[1], c.wind[2] - AIRSTREAM * (1 - clamp01(speed / CONFIG.speed)));

/** The transfer shed as a volume that keeps the sky out: {x, z0, z1, top}. */
const shedOf = (P) => { const r = P?.colliders.find((c) => c.kind === 'roof'); return r ? { x: P.position.x + r.center.x, half: r.half.x, z0: P.position.z + r.center.z - r.half.z, z1: P.position.z + r.center.z + r.half.z, top: P.position.y + r.center.y } : null; };

export async function create(ctx) {
  const land = new Biome((n, p) => ctx.events.emit(n, p)); const api = { weather: 'clear', storm: 0, /** How much of the night there is, 0..1: lamps and fires should matter more. */ dark: 0, get biome() { return land.name; }, setBiome(name, seconds = 0) { land.set(name, seconds, ctx.camera.position.z); if (name === 'yard' || name === 'town') api.sky?.loadNoon(); if (!land.moving) relight(); }, /** Name of the ground at a world z; while the border is on its way both exist. */ groundAt: (z) => land.groundAt(z), sun: null, /** Light of the open sky on flat ground (linear irradiance, without the sun), kept up to date with the weather. For a white, fully open surface the radiance is skyLight / PI. */ skyLight: new Color(...WEATHER.clear.skyE), wind: new Vector3(0, 0, 14), sunDir: CONFIG.sunDir.clone(), lightning() {}, dustWall(o) { w.wall(o); }, setWeather(name, seconds) { w.set(name, seconds); } }; const w = new Weather(ctx, api); api.state = w; api.land = land; const relight = () => w.apply(w.cur);
  if (ctx.headless) { api.steamVent = () => {}; w.apply = (c) => { api.skyLight.setRGB(...c.skyE); api.storm = c.storm; api.dark = c.night; windNow(api.wind, c, ctx.convoy.speed); api.sunDir.set(Math.cos(c.az) * Math.cos(c.sunEl * DEG), Math.sin(c.sunEl * DEG), Math.sin(c.az) * Math.cos(c.sunEl * DEG)); }; w.apply(w.cur); api.lightning = () => ctx.events.emit('lightning', { pos: new Vector3(), strength: 1 }); api.update = (dt) => { w.update(dt); land.update(dt, ctx.convoy.speed); windNow(api.wind, w.cur, ctx.convoy.speed); }; api.reset = () => { w.reset(); land.reset(); w.apply(w.cur); }; return api; }

  const [{ atmosphere }, { setBounce }, { wearGlobals }, { Sky }, { Ground }, { FarHaulers, Ranges, Ruts, Scatter }, { Storm }, { Ash }, { YardScene }, { setShelter }, { TownScene }] = await Promise.all([import('../render/atmosphere.js'), import('../render/lighting.js'), import('../render/materials.js'), import('./sky.js'), import('./ground.js'), import('./scatter.js'), import('./storm.js'), import('./ash.js'), import('./yard.js'), import('../render/lighting.js'), import('./town.js')]);
  const { scene, camera } = ctx, r = ctx.render.renderer, stubRender = !ctx.render.grade, sky = new Sky(ctx), ground = new Ground(ctx, sky), group = new Group(); group.name = 'environment';
  const sun = (api.sun = new DirectionalLight(new Color(...CONFIG.sunColor), 5.2)); sun.castShadow = !stubRender; sun.layers.enable(LAYERS.FX); scene.add(sun, sun.target, sky.mesh, ground.mesh, ground.near, group); ctx.assets.loadModel('convoy/far_hauler');
  await Promise.all([sky.load(), ground.load()]); const noise = ground.u.tMacro.value; sky.u.tNoise.value = noise;
  const light = { uSunCol: { value: new Color() }, uSkyE: { value: new Color() } }, scatter = new Scatter(ctx, group), ranges = new Ranges(group, { ...light, tNoise: { value: noise } }), ridges = new Ranges(group, { ...light, tNoise: { value: noise } }, 'char'), ash = new Ash(ctx, group), ruts = new Ruts(ctx, group, noise), haulers = new FarHaulers(ctx, group, ground.dust, light), storm = new Storm(ctx, group, { macro: noise, dust: ground.dust }, light);
  const yard = new YardScene(group, { light, dust: ground.dust, shade: scatter.shade, wires: scatter.wires }), town = new TownScene(group, { light, dust: ground.dust, shade: scatter.shade, fxU: ctx.render.fxUniforms }); await town.load(); let train = 0, /** Sun before a drift of steam takes its edge off. */ fullSun = 0;
  scatter.biome = land; const salt = new Color(), floor = new Color(), saltDust = wearGlobals.uSaltColor.value.clone(), ashDust = new Color(0.105, 0.098, 0.094), yardDust = new Color(0.34, 0.30, 0.255), shaftDay = ctx.render.shafts?.color.clone(), E = light.uSkyE.value, S = light.uSunCol.value; let shade = 0, mixed = 0, sunAz = w.cur.az, moonAz = WEATHER.night.az;

  w.apply = (c) => {
    const a = atmosphere, el = c.sunEl * DEG, dim = 1 - 0.82 * shade, az = c.az, m = (mixed = land.mix(camera.position.z)), y = land.yard, t = land.town; /* a picture is only turned while it cannot be seen */ if (w.to.night < 0.5 && w.to.early < 0.5 && (c.night > 0.98 || c.early > 0.98 || c.night < 0.02 && c.early < 0.02)) sunAz = w.to.az; sky.useNoon(pictureOf()); api.dark = c.night; api.storm = c.storm; windNow(api.wind, c, ctx.convoy.speed); api.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    a.haze.setRGB(...c.haze).multiplyScalar(1 - 0.35 * shade); a.glow.setRGB(...c.glow).multiplyScalar(dim); a.density = c.density; a.falloff = c.falloff; a.g = c.g; a.dust.setRGB(...c.dust); a.dustDensity = c.dustDensity; a.dustFalloff = c.dustFalloff; a.clear = c.clear; a.hardness = c.hardness; a.skyVeil = c.skyVeil; a.storm = c.storm; a.rim.setRGB(...c.rim); a.rimFall = c.rimFall; a.sunDir.copy(api.sunDir); a.commit();
    sun.color.setRGB(...c.sunColor); sun.intensity = fullSun = stubRender ? 0 : c.sun * dim; S.copy(sun.color).multiplyScalar(c.sun * dim); E.setRGB(...c.skyE); api.skyLight.copy(E);
    const u = sky.u; u.uSkyA.value.set(...c.skyTint, c.sky); u.uSkyB.value.set(...c.skyTintB, c.skyB); u.uSkyMix.value = c.skyMix; u.uSunCol.value.copy(sun.color); u.uDisc.value = c.disc * dim; u.uVeil.value.set(...c.veilCol, c.veil); u.uTear.value = c.tear; u.uAnti.value = c.anti; u.uNight.value = c.night; u.uSkyC.value.set(...c.skyTintC, c.skyC); u.uStars.value = c.stars * dim; u.uMoon.value = c.moon; u.uEarly.value = c.early; u.uSkyD.value.set(...c.skyTintD, c.skyD); sky.aim(api.sunDir, sunAz, moonAz, WEATHER.morning.az);
    // Upward light from the salt: sun and sky on a flat white surface.
    salt.copy(S).multiplyScalar(Math.max(api.sunDir.y, 0)).add(E).multiplyScalar(0.74 / Math.PI); salt.g *= 0.975; salt.b *= 0.93; u.uGround.value.copy(salt);
    // The Char sends up next to nothing, and what there is, is fire.
    floor.copy(salt); if (m > 0) { floor.multiplyScalar(1 - m * 0.945); floor.r += m * c.fire * 0.030; floor.g += m * c.fire * 0.0062; floor.b += m * c.fire * 0.0014; } // The yard is packed earth and ballast: a third of what the salt sends up, and warmer.
    if (y > 0) { floor.r *= 1 - y * 0.62; floor.g *= 1 - y * 0.66; floor.b *= 1 - y * 0.70; } if (t > 0) { floor.r *= 1 - t * 0.30; floor.g *= 1 - t * 0.335; floor.b *= 1 - t * 0.38; } // trodden dust and stone, but still pale
    u.uGroundEnv.value.copy(floor); /* on the Terminus the ground is all round, not seven metres below a deck */ setBounce({ salt: floor, sunSide: Math.sign(api.sunDir.x) || -1, ...(ctx.convoy.still ? { zFront: 1e6, zRear: 1e6 + 9 } : {}) }); scene.environmentIntensity = c.env; wearGlobals.uDustBoost.value = c.dustBoost; wearGlobals.uSaltColor.value.copy(saltDust).lerp(ashDust, m).lerp(yardDust, y); if (shaftDay) ctx.render.shafts.color.set(...shaftDay).lerp(_moonShaft, c.moon);
    const g = ground.u; g.uSunCol.value.copy(S); g.uEnvGain.value = c.env; g.uDrift.value = c.drift; g.uWet.value = c.wet; g.uGlint.value = c.glint; g.uGlitter.value = Math.min(1, c.disc) * dim; g.uDriftCol.value.setRGB(...c.driftCol); scatter.shade.uShade.value.copy(E).multiplyScalar(((0.72 - 0.66 * m) * (1 - y - t) + 0.24 * y + 0.56 * t) / Math.PI).addScalar(3 * (1 - clamp01((c.sun * api.sunDir.y) / 0.25))); /* no light, no shadows: while one light sets and the other rises */ if (t > 0) { const q = scatter.shade.uShade.value; q.r *= 1 + 0.10 * t; q.b *= 1 - 0.13 * t; } yard.show(y); town.show(t); town.roofShade.uShade.value.copy(E).multiplyScalar(0.74 / Math.PI).addScalar(3 * (1 - clamp01((c.sun * api.sunDir.y) / 0.25))); g.uYard.value = y; g.uTown.value = t; g.uMirage.value = c.shimmer * t; g.uBiome.value.set(land.edge, land.front === 'char' ? 1 - t : 0, land.behind === 'char' ? 1 - t : 0, 0); g.uFire.value.setScalar(c.fire); ridges.u.uFire.value.setScalar(c.fire); ranges.show(1 - m, 1 - 0.55 * land.still); ridges.show(m); ctx.render.shaftStrength = c.shafts * dim;
  };
  /** Which picture belongs in the day's slot. A change waits until the slot is out of sight, or the light has set on one side and not yet risen on the other. */
  function pictureOf() { const c = w.cur, unseen = c.early > 0.98 || c.night > 0.98 || c.skyMix > 0.98 || w.t >= 0.5; return unseen ? w.to.high > 0.5 : !!sky.isNoon; }
  ctx.events.on('boilers:vent', (e) => api.steamVent(e?.seconds)); api.steamVent = (seconds = 16) => town.vent(seconds > 0 ? seconds : 16);
  w.onRun = (from, seconds) => storm.run(from, seconds); storm.onHit = (k) => { if (k > 0.5 && !storm.felt) { storm.felt = true; storm.air.gust = 1; ctx.cameraRig.shake(0.45); ctx.render.pulse?.({ vignette: 0.35, chroma: 0.06, time: 1.4 }); ctx.convoy.jolt(null, { roll: 0.05 }); } };
  const setTier = (t) => { if (!t) return; ground.setQuality(t.ground, Math.min(t.aniso, r.capabilities.getMaxAnisotropy())); scatter.density = t.props; ash.density = 0.4 + 0.6 * t.props; storm.air.steps(t.air); }; ctx.events.on('render:quality', ({ tier }) => setTier(tier)); setTier(ctx.render.tier); ctx.events.on('render:restored', () => sky.lost());
  w.apply(w.cur);
  return Object.assign(api, {
    sky, ground, scatter, yard, town, ranges, ridges, haulers, ruts, ash, stormFx: storm,
    lightning: (o) => storm.strike(o),
    async init() { haulers.useModel(ctx.assets.scene('convoy/far_hauler')); },
    update(dt) { if (train !== ctx.convoy.train) { train = ctx.convoy.train; setShelter(train === 3 ? shedOf(ctx.convoy.get('depot')) : train === 4 ? shedOf(ctx.convoy.get('works')) : null); w.apply(w.cur); } w.update(dt); windNow(api.wind, w.cur, ctx.convoy.speed); if (land.moving) { land.update(dt, ctx.convoy.speed); w.apply(w.cur); } if (api.weather === 'storm') { if (w.to === WEATHER.gale) storm.loom(clamp01(w.t)); else if (w.hit <= 0 && (storm.mode === 'loom' || w.t >= 1)) storm.mode = 'past'; } else if (storm.mode !== 'none' && (api.weather === 'clear' || w.t > 0.4)) storm.clear(); if (storm.mode === 'none' || storm.mode === 'loom') storm.felt = false; const s = storm.shade; if (Math.abs(s - shade) > 0.004) { shade = s; w.apply(w.cur); } },
    lateUpdate(dt, realDt) {
      const c = camera.position, D = ctx.convoy.distance, cur = w.cur; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(api.sunDir, 100); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sky.mesh.position.copy(c); sky.update(ctx.time.now, dt, 0.25 + 0.75 * clamp01(ctx.convoy.speed / CONFIG.speed));
      ground.update(dt, D, ctx.convoy.speed, api.wind); scatter.update(D, c, innerHeight); ranges.update(D); ridges.update(D, ctx.time.now); ruts.update(D); haulers.update(ctx.time.now, D, land); ash.update(dt, { ash: cur.ash, embers: cur.embers, wind: api.wind, amb: E, moon: S, fire: cur.rim }); if (cur.steam > 0.001) { const k = 1 - cur.steam * 0.42 * smoothstep(-0.15, 0.75, noise1(ctx.time.now * 0.13, 5)); sun.intensity = fullSun * k; S.copy(sun.color).multiplyScalar(fullSun * k); ground.u.uSunCol.value.copy(S); }
      town.view(c); town.update(dt, { pressure: ctx.convoyArt?.boilers?.pressure ?? 0.2, wind: api.wind, steam: cur.steam, px: (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(innerHeight, 200) }); yard.view(c); yard.update(ctx.time.now, api.wind, cur.wrecks); storm.update(dt, realDt, { speed: ctx.convoy.speed / CONFIG.speed, storm: cur.storm, wind: api.wind, dist: D, auto: ctx.game.state === 'playing' && !ctx.game.cinematic, dustTint: cur.airTint, air: cur.air, low: cur.low, bolts: cur.bolts, dark: cur.night });
    },
    /** Called by the renderer before each frame: rebuilds the environment map in a few steps while the weather changes. */
    beforeDraw() { const k = `${w.to === WEATHER.gale ? 'gale' : api.weather}:${w.t >= 1 ? 1 : Math.floor(w.t * 8) / 8}:${Math.round(shade * 3)}:${ctx.convoy.still ? 'y' : ''}${Math.round(land.yard * 6)}${Math.round(land.town * 6)}:${land.name}${land.moving ? Math.round(mixed * 6) : 'x'}`; if (sky.updateEnvironment(r, k)) { ground.u.tEnv.value = scene.environment; ctx.viewScene.environment = scene.environment; } },
    reset() { w.reset(); land.reset(); ruts.clear(); storm.clear(); storm.felt = false; shade = 0; town.calm(); w.apply(w.cur); ctx.render?.setGrade?.('day', 0); },
  });
}
