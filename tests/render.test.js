import { describe, it, expect } from 'vitest'; import { Matrix4, PerspectiveCamera, DirectionalLight, Vector3, Vector4, Group } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { atmosphere } from '../src/render/atmosphere.js'; import { SunShadow, bounceAt, lightUniforms } from '../src/render/lighting.js'; import { GRADES, Grade } from '../src/render/grade.js'; import { Pulse } from '../src/render/pulse.js'; import { Governor, LEVELS, TIERS, guessTier } from '../src/render/quality.js';
import { WEATHER, mixWeather } from '../src/environment/weather.js'; import { NBOX, shadowBoxes } from '../src/environment/ground.js'; import { Scatter } from '../src/environment/scatter.js'; import { Storm } from '../src/environment/storm.js'; import { CONFIG } from '../src/core/config.js';

const air = (w) => { Object.assign(atmosphere, { density: w.density, falloff: w.falloff, dustDensity: w.dustDensity, dustFalloff: w.dustFalloff, clear: w.clear, hardness: w.hardness }); return (d, y = 15) => atmosphere.transmittance(8.7, y, d); };

describe('render and environment without a screen', () => {
  it('boots, keeps the API shape and stages the storm', async () => {
    let g; const seen = []; const errs = await errorsDuring(async () => { g = await bootHeadless('render,environment', { models: false }); g.ctx.events.on('weather', (e) => seen.push(e.name)); g.start(); g.step(10); });
    const { render: r, environment: e } = g.ctx; expect(errs).toEqual([]); expect(g.using.render).toBe('real'); expect(g.using.environment).toBe('real');
    for (const f of ['pulse', 'setGrade', 'setDof', 'setQuality', 'stats', 'draw']) expect(typeof r[f]).toBe('function'); r.pulse({ flash: 1 }); r.setDof({ focus: 3, aperture: 1 }); r.setDof(null); r.draw(0.016); expect(r.sunVisibility).toBe(1);
    e.setWeather('storm', 40); g.step(60 * 41); expect(e.weather).toBe('storm'); expect(e.storm).toBeCloseTo(WEATHER.gale.storm, 2); // dark, but the front has not hit yet
    e.dustWall({ from: 'left', seconds: 8 }); g.step(60 * 6); expect(e.storm).toBeLessThan(0.5); g.step(60 * 5); expect(e.storm).toBeCloseTo(1, 2); expect(e.wind.length()).toBeGreaterThan(20);
    e.setWeather('sunset', 2); g.step(150); expect(e.storm).toBe(0); e.setWeather('storm', 0); expect(e.storm).toBe(1); g.toMenu(); expect(e.weather).toBe('clear'); expect(e.storm).toBe(0); expect(seen).toEqual(['storm', 'sunset', 'storm']);
  });
  it('brings the front down by itself when nobody calls dustWall', async () => { const g = await bootHeadless('environment', { models: false }); g.start(); g.ctx.environment.setWeather('storm', 20); for (let i = 0; i < 20 * 62; i++) g.tick(0.05); expect(g.ctx.environment.storm).toBeCloseTo(1, 2); });
});

describe('haze', () => {
  it('fades with distance and thins out with height', () => { const t = air(WEATHER.clear); expect(t(100)).toBeGreaterThan(0.97); expect(t(6000)).toBeLessThan(0.62); expect(t(3000, 600)).toBeGreaterThan(t(3000, 5)); });
  it('storm: about 90 m of sight, yet a machine at 50 m still stands out', () => { const t = air(WEATHER.storm); expect(t(90)).toBeLessThan(0.25); /* the dust sheets take their share on top */ expect(t(140)).toBeLessThan(0.05); /* 5% contrast is where things vanish */ expect(t(50)).toBeGreaterThan(0.4); });
  it('before the front hits you can still see it far out', () => { const t = air(WEATHER.gale); expect(t(1200, 200)).toBeGreaterThan(0.4); });
  it('every weather sets the same numbers', () => { const k = Object.keys(WEATHER.clear).sort(); for (const w of Object.values(WEATHER)) expect(Object.keys(w).sort()).toEqual(k); const m = mixWeather(WEATHER.clear, WEATHER.storm, 0.5); expect(m.sun).toBeCloseTo((WEATHER.clear.sun + WEATHER.storm.sun) / 2); });
});

describe('sun shadows', () => {
  const setup = (x = 0, z = 0, yaw = 0) => { const sun = new DirectionalLight(); sun.position.copy(CONFIG.sunDir).multiplyScalar(100).add(new Vector3(x, 8.7, z)); sun.target.position.set(x, 8.7, z); const s = (sun.shadow = new SunShadow()); s.mapSize.set(2048, 2048); const cam = new PerspectiveCamera(68, 16 / 9, 0.05, 6000); cam.position.set(x, 8.7, z); cam.rotation.y = yaw; cam.updateMatrixWorld(); s.updateMatrices(sun, cam); return s; };
  it('moves in whole texels, so edges do not crawl', () => { const a = setup(0, 0).matrix.elements, b = setup(3.21, -7.77).matrix.elements; for (const i of [12, 13]) { const d = (a[i] - b[i]) * 2048; expect(Math.abs(d - Math.round(d))).toBeLessThan(0.01); } });
  it('derives the wide tile from the near one exactly', () => { const s = setup(2, 40, 0.7), L = lightUniforms.uHpLight.value, p = new Vector3(20, 7, 5), p0 = p.clone().applyMatrix4(s.matrix); const c = s.cams[1], p1 = p.clone().applyMatrix4(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).multiplyScalar(0.5).addScalar(0.5); expect(p0.x * L[0] + L[1]).toBeCloseTo(p1.x, 5); expect(p0.y * L[0] + L[2]).toBeCloseTo(p1.y, 5); expect(p0.z * L[4] + L[5]).toBeCloseTo(p1.z, 5); });
  it('covers what the player sees nearby and well ahead', () => { const s = setup(0, 12), inside = (i, p) => { const c = s.cams[i], q = p.clone().applyMatrix4(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && Math.abs(q.z) < 1; }; for (const p of [[0, 7, 10], [6, 7, 2], [-6, 9, 0], [0, 7, -6]]) expect(inside(0, new Vector3(...p))).toBe(true); for (const p of [[0, 7, -68], [14, 0, -40], [-7, 15, -30]]) expect(inside(1, new Vector3(...p))).toBe(true); });
  it('lets less ground light reach the middle of a deck than its sunny edge', () => { const mid = bounceAt(new Vector3(0, 8.7, 0)), edge = bounceAt(new Vector3(-6.8, 8.7, 0)), out = bounceAt(new Vector3(0, 3, 300)); expect(mid).toBeLessThan(0.45); expect(edge).toBeGreaterThan(mid); expect(out).toBe(1); });
});

describe('quality', () => {
  it('picks a sensible first tier', () => { expect(guessTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 ...)')).toBe('high'); expect(guessTier('ANGLE (Intel, Intel(R) UHD Graphics 620 ...)')).toBe('medium'); expect(guessTier('ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB Direct3D11 vs_5_0 ps_5_0)')).toBe('medium'); expect(guessTier('ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)')).toBe('medium'); expect(guessTier('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max, Unspecified Version)')).toBe('high'); expect(guessTier('ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)')).toBe('high'); expect(guessTier('llvmpipe')).toBe('low'); for (const l of LEVELS) expect(TIERS[l]).toBeTruthy(); });
  const run = (g, seconds, cost) => { let changes = 0; for (let t = 0; t < seconds; ) { const gpu = cost * g.scale ** 2, dt = Math.max(1 / 60, gpu); if (g.sample(dt, gpu)) changes++; t += dt; } return changes; };
  it('settles instead of pumping', () => { const g = new Governor(); expect(run(g, 40, 0.024)).toBeLessThanOrEqual(3); expect(0.024 * g.scale ** 2).toBeLessThan(1 / 60 * 1.14); expect(run(g, 60, 0.024)).toBe(0); });
  it('climbs back when there is room again', () => { const g = new Governor(); run(g, 20, 0.03); expect(g.scale).toBeLessThan(1); run(g, 60, 0.008); expect(g.scale).toBe(1); });
  it('does not blame the GPU for a slow CPU, and ignores hitches', () => { const g = new Governor(); for (let i = 0; i < 600; i++) g.sample(0.03, 0.005); expect(g.scale).toBe(1); for (let i = 0; i < 50; i++) { g.sample(1.2, 0.01); g.sample(1 / 60, 0.01); } expect(g.scale).toBe(1); });
  it('grades share one shape and cross-fade to their target', () => { const k = JSON.stringify(Object.keys(GRADES.day)); for (const g of Object.values(GRADES)) expect(JSON.stringify(Object.keys(g))).toBe(k); const g = new Grade(); g.set('storm', 2); g.update(1); expect(g.get('exposure')).toBeCloseTo((GRADES.day.exposure + GRADES.storm.exposure) / 2, 5); g.update(1.1); expect(g.get('sat')).toBeCloseTo(GRADES.storm.sat, 6); });
});

describe('white houses at noon', () => {
  // What the grade makes of a grey of this radiance, 0..1 as shown: the same curve as in grade.js.
  const shown = (g, L) => { const curve = (x) => 15.5 * x ** 6 - 40.14 * x ** 5 + 31.96 * x ** 4 - 6.868 * x ** 3 + 0.4298 * x * x + 0.1191 * x - 0.00232, c = curve(Math.min(1, Math.max(0, (Math.log2(L * 2 ** g.exposure) + 12.47393) / 16.499999))); return Math.max(0, c * g.slope[1] + g.offset[1]) ** g.power[1]; }; /* the 2.2 of AgX and the 1/2.4 of sRGB all but cancel */
  const lit = (w, albedo, facing, sky) => (albedo / Math.PI) * (w.sun * w.sunColor[1] * facing + w.skyE[1] * w.env * sky);
  it('do not burn out in the sun, and the shaded street stays open', () => { for (const n of ['noon', 'steam']) { const w = WEATHER[n], g = GRADES[w.grade], up = Math.sin((w.sunEl * Math.PI) / 180), roof = shown(g, lit(w, 0.72, up, 1)), clean = shown(g, lit(w, 0.80, up, 1)), wall = shown(g, lit(w, 0.66, 0.45, 0.8)), street = shown(g, lit(w, 0.45, 0, 0.6)), robot = shown(g, lit(w, 0.12, 0, 0.6)); expect(roof, n).toBeGreaterThan(0.74); expect(clean, n).toBeLessThan(0.95); expect(clean - roof, n).toBeGreaterThan(0.008); expect(roof - wall, n).toBeGreaterThan(0.06); expect(street, n).toBeGreaterThan(0.25); expect(street - robot, n).toBeGreaterThan(0.12); expect(robot, n).toBeGreaterThan(0.05); } });
});

describe('screen reactions', () => {
  const run = (p, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) p.update(1 / 60); };
  it('fade with game ticks alone, without a single drawn frame', () => { const p = new Pulse(); p.add({ flash: 0.5, blur: 0.8, time: 0.6 }); expect(p.now.flash).toBe(0.5); run(p, 0.3); expect(p.now.flash).toBeCloseTo(0.125, 2); run(p, 0.35); expect(p.now).toEqual({ flash: 0, chroma: 0, vignette: 0, desat: 0, blur: 0 }); });
  it('a weaker blow never cuts a stronger one short, and each value keeps its own clock', () => { const p = new Pulse(); p.add({ flash: 1, time: 1 }); run(p, 0.2); const f = p.now.flash; p.add({ flash: 0.2, vignette: 0.4, time: 0.1 }); expect(p.now.flash).toBe(f); run(p, 0.2); expect(p.now.vignette).toBe(0); expect(p.now.flash).toBeGreaterThan(0.3); p.add({ flash: 0.9, time: 0.5 }); expect(p.now.flash).toBe(0.9); p.clear(); expect(p.now.flash).toBe(0); });
});

describe('lightning', () => {
  it('sends the thunder from the strike, at the speed of sound', () => {
    const plays = [], hits = [], camera = new PerspectiveCamera(); camera.position.set(3, 8.7, -40); const ctx = { camera, render: { fxUniforms: {} }, audio: { play: (name, o) => plays.push({ name, ...o, pos: o.pos?.clone() }) }, events: { emit: (name, e) => hits.push({ name, ...e }) } };
    const s = new Storm(ctx, new Group(), { dust: null }, { value: new Vector4() }); s.strike({ near: true, dir: new Vector3(1, 0, 0) }); for (let i = 0; i < 12; i++) s.strike(); expect(plays.length).toBe(13); expect(plays[0].pos.x).toBeGreaterThan(80); expect(Math.abs(plays[0].pos.z + 40)).toBeLessThan(0.01);
    plays.forEach((p, i) => { expect(p.name).toBe('thunder'); expect(p.pos.distanceTo(hits[i].pos)).toBe(0); expect(Math.abs(p.delay - p.pos.distanceTo(camera.position) / 343)).toBeLessThan(0.01); });
  });
});

describe('things on the salt', () => {
  it('nothing stands where the outriders drive', () => { const s = new Scatter({ camera: new PerspectiveCamera() }, new Group()); for (const k of s.kinds) for (const o of k.items) if (k.name !== 'sleeper') expect(Math.abs(o.x)).toBeGreaterThan(30.9); let n = 0; s.update(12345.6, new Vector3(0, 9, 0), 1080); n = s.count; s.update(12345.6 + 4200, new Vector3(0, 9, 0), 1080); expect(s.count).toBe(n); });
  it('casts the big shapes of every vehicle as boxes', async () => { const g = await bootHeadless('', { models: false }), b = shadowBoxes([...g.ctx.convoy.vehicles.values()]); expect(b.length).toBeLessThanOrEqual(NBOX); expect(new Set(b.map((x) => x.v.id)).size).toBe(g.ctx.convoy.vehicles.size); for (const x of b) expect(new Vector4(...x.h, 1).lengthSq()).toBeGreaterThan(1); });
});
