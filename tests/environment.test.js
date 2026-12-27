import { describe, it, expect } from 'vitest'; import { Group, PerspectiveCamera, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { WEATHER, mixWeather } from '../src/environment/weather.js'; import { Biome } from '../src/environment/biome.js'; import { Scatter } from '../src/environment/scatter.js'; import { YardScene, BUILT, TOWN } from '../src/environment/yard.js'; import { KEEP, SIDINGS, inKeep } from '../src/environment/sidings.js'; import { setShelter, shelterAt } from '../src/render/lighting.js'; import { NBOX, NCAR, shadowBoxes } from '../src/environment/ground.js';
import { GRADES } from '../src/render/grade.js'; import { atmosphere, atmoUniforms } from '../src/render/atmosphere.js'; import { CONFIG } from '../src/core/config.js';

const boot = async () => { const g = await bootHeadless('render,environment', { models: false }); g.start(); g.step(2); return g; };

describe('the two biomes', () => {
  it('starts on the salt; a switch is announced at once and the border then comes up at the speed of the ground', async () => {
    const g = await boot(), e = g.ctx.environment, seen = []; g.ctx.events.on('biome', (p) => seen.push(p)); expect(e.biome).toBe('salt'); expect(e.groundAt(0)).toBe('salt');
    const z = g.ctx.camera.position.z; e.setBiome('char', 8); expect(seen).toEqual([{ name: 'char', seconds: 8 }]); expect(e.biome).toBe('char'); expect(e.groundAt(z)).toBe('salt'); expect(e.groundAt(z - 6500)).toBe('char');
    g.step(60 * 7); const a = e.land.edge; g.step(30); expect(e.land.edge - a).toBeCloseTo(g.ctx.convoy.speed * 0.5, 1); expect(e.groundAt(z)).toBe('salt'); expect(e.groundAt(z - 60)).toBe('char');
    g.step(60); expect(e.groundAt(z)).toBe('char'); expect(e.groundAt(z + 200)).toBe('salt'); for (let i = 0; i < 1400; i++) g.tick(0.05); expect(e.land.moving).toBe(false); expect(e.groundAt(z + 3000)).toBe('char');
  });
  it('seconds 0 changes everything at once, also in the middle of a switch; reset goes back to salt', async () => {
    const g = await boot(), e = g.ctx.environment; e.setBiome('char', 0); expect(e.groundAt(400)).toBe('char'); expect(e.land.mix(0)).toBe(1); g.toMenu(); expect(e.biome).toBe('salt'); expect(e.land.mix(0)).toBe(0);
    g.start(); e.setBiome('char', 20); g.step(60); expect(e.land.moving).toBe(true); e.setBiome('char', 0); expect(e.land.moving).toBe(false); expect(e.groundAt(400)).toBe('char'); e.setBiome('salt', 5); expect(e.land.mix(0)).toBe(1); g.step(1); g.respawn(); expect(e.biome).toBe('salt'); expect(e.groundAt(0)).toBe('salt');
  });
  it('refuses a name it does not know', () => { const sent = [], b = new Biome((n) => sent.push(n)), w = console.warn; console.warn = () => {}; b.set('moon', 0); console.warn = w; expect(b.name).toBe('salt'); expect(sent).toEqual([]); });
  it('the border never runs backwards, whatever the seconds and the speed', () => { for (const s of [0.5, 3, 12, 60, 400]) for (const v of [0, 26, 40]) { const b = new Biome(() => {}); b.set('char', s, 80); let p = b.edge; for (let t = 0; t < s + 80 && b.moving; t += 0.05) { b.update(0.05, v); expect(b.edge).toBeGreaterThanOrEqual(p); p = b.edge; } if (v) expect(b.moving).toBe(false); } });
  it('each side of the border has its own things on it, and none where the outriders drive', () => {
    const s = new Scatter({ camera: new PerspectiveCamera() }, new Group()), b = new Biome(() => {}), cam = new Vector3(0, 9, 0), on = () => new Set(s.kinds.filter((k) => k.mesh.count).map((k) => k.biome)); s.biome = b; for (const k of s.kinds) if (k.biome === 'char') for (const o of k.items) expect(Math.abs(o.x)).toBeGreaterThan(30.9);
    s.update(1234, cam, 1080); expect([...on()]).toEqual(['salt']); b.set('char', 5); for (let i = 0; i < 100; i++) b.update(0.05, 26); s.update(1234, cam, 1080); expect(on().size).toBe(2); b.set('char', 0); s.update(1234, cam, 1080); expect([...on()]).toEqual(['char']); expect(s.wires.count).toBe(0);
  });
});

describe('night weathers', () => {
  it('switch, name their grade, and go away on reset', async () => {
    const g = await boot(), e = g.ctx.environment, seen = []; g.ctx.events.on('weather', (p) => seen.push(p.name)); const errs = await errorsDuring(async () => { for (const n of ['sunset', 'night', 'ashfall', 'dawn']) { e.setWeather(n, 1); g.step(80); expect(e.weather).toBe(n); expect(e.storm).toBe(0); expect(GRADES[WEATHER[n].grade]).toBeTruthy(); e.lightning(); } }); expect(errs).toEqual([]); expect(seen).toEqual(['sunset', 'night', 'ashfall', 'dawn']);
    e.setWeather('night', 0); expect(e.dark).toBe(1); expect(e.sunDir.x).toBeGreaterThan(0.4); expect(e.sunDir.z).toBeGreaterThan(0.4); g.toMenu(); expect(e.weather).toBe('clear'); expect(e.dark).toBe(0); expect(e.sunDir.x).toBeCloseTo(CONFIG.sunDir.x, 2); expect(e.sunDir.z).toBeCloseTo(CONFIG.sunDir.z, 2);
  });
  it('one light sets before the other rises', () => { const a = WEATHER.sunset, b = WEATHER.night; let last = a.sun; for (let k = 0.02; k < 1; k += 0.02) { const m = mixWeather(a, b, k); expect(m.az).toBe(k < 0.5 ? a.az : b.az); if (k < 0.5) { expect(m.sun).toBeLessThanOrEqual(last); last = m.sun; } expect(m.sunEl).toBeGreaterThan(1); } expect(mixWeather(a, b, 0.5).sun).toBeLessThan(0.05); { const m = mixWeather(a, b, 1); expect(m.sun).toBeCloseTo(b.sun, 9); expect(m.az).toBe(b.az); expect(m.grade).toBe(b.grade); } });
  it('dawn breaks ahead, the moon stands behind on the right', () => { const d = (w) => [Math.cos(w.az), Math.sin(w.az)]; expect(d(WEATHER.dawn)[1]).toBeLessThan(-0.8); expect(d(WEATHER.night)[0]).toBeGreaterThan(0.5); expect(d(WEATHER.night)[1]).toBeGreaterThan(0.5); });
  it('you can see across a car in the ash', () => { const w = WEATHER.ashfall; Object.assign(atmosphere, { density: w.density, falloff: w.falloff, dustDensity: w.dustDensity, dustFalloff: w.dustFalloff, clear: w.clear, hardness: w.hardness }); expect(atmosphere.transmittance(8.7, 9, 64)).toBeGreaterThan(0.75); expect(atmosphere.transmittance(8.7, 9, 1500)).toBeLessThan(0.1); });
});

describe('part one is as it was', () => {
  it('its weathers have no night, no fires, no ash, and the sun where it always stood', () => { for (const n of ['clear', 'haze', 'gale', 'storm', 'sunset']) { const w = WEATHER[n]; expect([w.night, w.stars, w.moon, w.ash, w.embers, w.bolts, ...w.rim]).toEqual(Array(9).fill(0)); expect(w.az).toBe(Math.atan2(CONFIG.sunDir.z, CONFIG.sunDir.x)); } expect(WEATHER.clear).toMatchObject({ sun: 5.2, sunEl: 26.1, sky: 0.23, density: 1 / 7000, dustBoost: 0, grade: 'day' }); expect(GRADES.day).toMatchObject({ exposure: 0.8, key: -2.6, bloom: 1, sat: 1.22 }); });
  it('its haze has nothing in the slot for far fires', () => { atmosphere.rim.setRGB(0, 0, 0); atmosphere.commit(); expect([...atmoUniforms.uAtmo.value.slice(24, 27)]).toEqual([0, 0, 0]); });
  it('one train and the outriders fit the ground shader', async () => { const g = await boot(), all = [...g.ctx.convoy.vehicles.values()]; for (const n of [1, 2, 3]) { const on = all.filter((v) => !v.isCar || v.def.train === n); expect(on.length).toBeLessThanOrEqual(NCAR); const b = shadowBoxes(on); expect(b.length).toBeLessThanOrEqual(NBOX); expect(new Set(b.map((x) => x.v.id)).size).toBe(on.length); } });
});

describe('the Terminus', () => {
  const yard = async () => { const g = await boot(), e = g.ctx.environment; g.ctx.convoy.setTrain(3); e.setBiome('yard', 0); e.setWeather('morning', 0); g.step(2); return { g, e }; };
  it('has its biome and its two weathers, each with a grade; reset goes back to the salt by day', async () => {
    const { g, e } = await yard(); expect(e.biome).toBe('yard'); expect(e.groundAt(0)).toBe('yard'); expect(e.groundAt(-5000)).toBe('yard'); expect(e.weather).toBe('morning'); expect(e.dark).toBe(0); expect(e.storm).toBe(0); expect(e.land.mix(0)).toBe(0);
    for (const n of ['morning', 'smoke']) expect(GRADES[WEATHER[n].grade], n).toBeTruthy(); e.setWeather('smoke', 2); g.step(150); expect(e.weather).toBe('smoke'); g.toMenu(); expect(e.biome).toBe('salt'); expect(e.weather).toBe('clear'); expect(e.groundAt(0)).toBe('salt'); expect(e.land.yard).toBe(0);
  });
  it('the sun stands low behind on the left, and smoke does not move it', () => { for (const n of ['morning', 'smoke']) { const w = WEATHER[n]; expect(Math.cos(w.az)).toBeLessThan(-0.3); expect(Math.sin(w.az)).toBeGreaterThan(0.7); expect(w.sunEl).toBeLessThan(22); } expect(WEATHER.smoke.az).toBe(WEATHER.morning.az); expect(mixWeather(WEATHER.morning, WEATHER.smoke, 0.5).sun).toBeGreaterThan(5); });
  it('dissolves in and out over the given seconds although nothing moves, without a jump', async () => {
    const g = await boot(), e = g.ctx.environment; e.setBiome('char', 0); g.ctx.convoy.setTrain(3); e.setBiome('yard', 4); expect(e.biome).toBe('yard'); expect(e.groundAt(0)).toBe('char'); let last = 0; for (let i = 0; i < 235; i++) { g.step(1); expect(e.land.yard).toBeGreaterThanOrEqual(last); expect(e.land.yard - last).toBeLessThan(0.02); last = e.land.yard; } g.step(10); expect(e.land.yard).toBe(1); expect(e.land.moving).toBe(false); expect(e.groundAt(0)).toBe('yard');
    e.setBiome('salt', 2); g.step(125); expect(e.land.yard).toBe(0); expect(e.groundAt(0)).toBe('salt'); expect(e.land.moving).toBe(false);
  });
  it('a stopped train makes no airstream: what wind is left is the weather\'s own', async () => { const g = await boot(), e = g.ctx.environment; expect(e.wind.z).toBeCloseTo(WEATHER.clear.wind[2], 1); g.ctx.convoy.setTrain(3); e.setWeather('morning', 0); g.step(2); expect(e.wind.length()).toBeLessThan(1.2); const d = g.ctx.convoy.distance; g.step(120); expect(g.ctx.convoy.distance).toBe(d); e.setWeather('smoke', 0); g.step(1); expect(e.wind.length()).toBeLessThan(4); });
  it('its scenery stands still, out of the yard and off the main line, within the budget', () => {
    const y = new YardScene(new Group()); y.show(1); for (const k of y.kinds) { if (k.name !== 'town' && k.name !== 'works') for (const o of k.items) { expect(inKeep(o.x, o.z), `${k.name} ${o.x} ${o.z}`).toBe(false); if (k.name !== 'gantry' && k.name !== 'gantry_lamps') expect(Math.abs(o.x - 36.8), `${k.name} ${o.x} ${o.z}`).toBeGreaterThan(5); } }
    for (const [x, z, r] of BUILT) { expect(inKeep(x, z), `${x} ${z}`).toBe(false); for (const k of y.kinds) if (/van|wagon|hopper|flat|rake/.test(k.name)) for (const o of k.items) expect(Math.hypot(o.x - x, o.z - z), `${k.name} in the building at ${x} ${z}`).toBeGreaterThan(r + 1.6); }
    expect(-TOWN.z).toBeGreaterThan(900); const at = () => [...y.kinds[0].flat.instanceMatrix.array.slice(0, 32)], a = at(); y.show(1); expect(at()).toEqual(a); y.show(0); expect(y.kinds.every((k) => !k.mesh.visible)).toBe(true); expect(KEEP.x).toBe(80); expect(SIDINGS.length).toBeLessThanOrEqual(8);
  });
  it('costs little from inside the walls, and hides only what the walls hide', () => {
    const y = new YardScene(new Group()); y.show(1); const cost = (x, h, z) => { y.view(new Vector3(x, h, z)); let t = 0; y.group.traverse((o) => { if (o.isMesh && o.visible) t += ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); }); return t; };
    for (const [x, z] of [[0, 101], [-8, 34], [0, -18], [3, -79], [19, -140]]) { expect(cost(x, 2.3, z)).toBeLessThan(80000); expect(cost(x, 6.2, z)).toBeLessThan(160000); }
    const van = y.kinds[0]; cost(0, 4.9, 0); expect(van.far.visible).toBe(false); cost(0, 5.05, 0); expect(van.far.visible).toBe(true); expect(van.flat.visible).toBe(true); expect(van.mesh.count).toBe(0); cost(60, 2, 0); expect(van.far.visible).toBe(true); // outside the walls
    for (const k of y.kinds) if (k.under) for (const g of [k.mesh, k.far, k.flat]) if (g) { g.geometry.computeBoundingBox(); expect(g.geometry.boundingBox.max.y, k.name).toBeLessThan(5.0); }
    const o = van.items[5]; cost(o.x + 6, 3, o.z); expect(van.mesh.count).toBeGreaterThan(0); expect(van.mesh.count + van.far.count).toBeGreaterThanOrEqual(van.items.length); expect(van.use.every((u) => u > 0)).toBe(true); expect(van.use[5]).toBe(1);
  });
  it('takes the things of the moving biomes away', () => { const s = new Scatter({ camera: new PerspectiveCamera() }, new Group()), b = new Biome(() => {}); s.biome = b; b.set('yard', 0); s.update(1234, new Vector3(0, 2, 0), 1080); expect(s.count).toBe(0); expect(s.wires.count).toBe(0); });
  it('you can see across the arena in the smoke, and the mist lies far off', () => { const air = (w, y, d) => { Object.assign(atmosphere, { density: w.density, falloff: w.falloff, dustDensity: w.dustDensity, dustFalloff: w.dustFalloff, clear: w.clear, hardness: w.hardness }); return atmosphere.transmittance(2.3, y, d); }; expect(air(WEATHER.smoke, 3, 76)).toBeGreaterThan(0.85); expect(air(WEATHER.morning, 3, 76)).toBeGreaterThan(0.95); expect(air(WEATHER.morning, 3, 1200)).toBeLessThan(0.45); expect(air(WEATHER.morning, 40, 1200)).toBeGreaterThan(air(WEATHER.morning, 3, 1200) + 0.1); });
  it('hands out the light of the sky for every weather', async () => { const g = await boot(), e = g.ctx.environment, c = e.skyLight; for (const n of ['morning', 'smoke', 'night', 'clear']) { e.setWeather(n, 0); expect(c.toArray(), n).toEqual(WEATHER[n].skyE); } e.setWeather('smoke', 2); g.step(60); expect(c.r).toBeGreaterThan(WEATHER.smoke.skyE[0]); expect(c.r).toBeLessThan(WEATHER.clear.skyE[0]); g.toMenu(); expect(e.skyLight).toBe(c); expect(c.toArray()).toEqual(WEATHER.clear.skyE); });
  it('the shed is dimmer than the yard, and never black', () => { setShelter({ x: 0, half: 15, z0: -68, z1: -16, top: 9.4 }); const at = (x, y, z) => shelterAt(new Vector3(x, y, z)); expect(at(0, 2, 40)).toBe(1); expect(at(0, 12, -42)).toBe(1); expect(at(0, 2, -42)).toBeLessThan(0.5); expect(at(0, 2, -42)).toBeGreaterThan(0.25); expect(at(0, 2, -18)).toBeGreaterThan(at(0, 2, -42)); setShelter(null); expect(at(0, 2, -42)).toBe(1); });
});
