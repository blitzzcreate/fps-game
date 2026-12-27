import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'; import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js'; import { LIMITS, fileName } from '../src/photo/index.js'; import { create as stub } from '../src/stubs/photo.js'; import { Grade } from '../src/render/grade.js';

const DT = 1 / 60, boot = async (real = 'photo,player') => { const g = await bootHeadless(real, { models: false }); g.start(); g.step(30); return g; };
const hold = (g, n, ...codes) => { for (const c of codes) g.ctx.input.keys.add(c); g.step(n, DT); for (const c of codes) g.ctx.input.keys.delete(c); };
const vec = (v) => v.toArray().map((x) => +x.toFixed(9));
/** Everything about the player, the clock and the camera that photo mode must hand back. */
const snap = (g) => { const { player: p, cameraRig: r, camera: c, time: t, viewScene } = g.ctx; return JSON.stringify({ pos: vec(p.body.pos), vel: vec(p.body.vel), yaw: p.yaw, pitch: p.pitch, eye: vec(p.eyePos), health: p.health, now: t.now, scale: t.scale, target: g._scaleTarget, hold: g._scaleHold, seed: g.ctx.rng.s, base: [vec(r.base.pos), r.base.quat.toArray(), r.base.fov], rig: [r.trauma, r.rumble, vec(r.kickRot.x), vec(r.kickRot.v), vec(r.kickPos.x), vec(r.kickPos.v), r.w, r.wTarget, r.fn === null], layer: viewScene.visible, state: g.state, input: g.ctx.input.enabled }); };

afterEach(() => vi.unstubAllGlobals());
describe('photo mode', () => {
  let g, ph; beforeEach(async () => { g = await boot(); ph = g.ctx.photo; g.ctx.player.god = true; });

  it('is there only while the pause menu is up and the player lives', () => {
    expect(g.using.photo).toBe('real'); expect(ph.available).toBe(false); expect(ph.enter()).toBe(false); g.choose(); expect(ph.available).toBe(false); g.chosen(); g.pause(); expect(ph.available).toBe(true);
    g.cinematic = true; expect(ph.enter()).toBe(false); g.cinematic = false; g.ctx.player.alive = false; expect(ph.enter()).toBe(false); g.ctx.player.alive = true; expect(ph.enter()).toBe(true); expect(ph.active).toBe(true); expect(ph.enter()).toBe(true); g.toMenu(); expect(ph.available).toBe(false); expect(ph.active).toBe(false);
  });

  it('starts at the eye of the player and announces itself', () => {
    const log = []; g.ctx.events.on('photo', (e) => log.push(e.on)); g.ctx.player.yaw = 0.6; g.ctx.player.pitch = -0.2; g.step(1); g.pause(); g.step(1); const p = g.ctx.camera.position.clone(), q = g.ctx.camera.quaternion.clone(), fov = g.ctx.camera.fov; ph.enter(); g.step(1);
    expect(g.ctx.camera.position.distanceTo(p)).toBeLessThan(0.01); expect(g.ctx.camera.quaternion.angleTo(q)).toBeLessThan(0.01); expect(g.ctx.camera.fov).toBeCloseTo(fov, 1); expect(g.state).toBe('paused'); ph.exit(); ph.exit(); expect(log).toEqual([true, false]);
  });

  it('gives back the player, the rig, the clock and the dice, even in the middle of shake, kick and slow motion', async () => {
    const other = await boot(), run = (x, visit) => { x.ctx.cameraRig.shake(0.8); x.ctx.cameraRig.setRumble(0.5); x.ctx.cameraRig.kick(1, 0.4, 0.2); x.slowmo(0.3, 5); x.step(3); x.pause(); x.step(1); if (visit) { const before = snap(x), cam = x.ctx.camera.matrixWorld.clone(); visit(x); expect(snap(x)).toBe(before); expect(x.ctx.camera.fov).toBeCloseTo(x.ctx.cameraRig.base.fov, 1); expect(x.ctx.camera.position.distanceTo(new Vector3().setFromMatrixPosition(cam))).toBeLessThan(0.3); } x.resume(); return x.ctx.rng.next(); };
    const a = run(g, (x) => { ph.enter(); hold(x, 1, 'KeyW'); expect(x.ctx.cameraRig.trauma).toBe(0); ph.set('fov', 30); ph.look(200, 80); x.ctx.cameraRig.setRumble(1); hold(x, 1, 'KeyW'); expect(x.ctx.cameraRig.rumble).toBe(0); ph.exit(); }), b = run(other, null); expect(a).toBe(b); g.step(60); other.step(60); expect(vec(g.ctx.player.body.pos)).toEqual(vec(other.ctx.player.body.pos));
  });

  it('gives the camera back to a script that was still easing out of it', () => { const r = g.ctx.cameraRig, fn = (dt, o) => o.pos.set(0, 20, 0); r.override(fn); g.step(1); r.release({ blend: 0.5 }); g.step(3); g.pause(); const w = r.w; ph.enter(); hold(g, 30, 'KeyW'); ph.exit(); expect(r.fn).toBe(fn); expect(r.w).toBe(w); expect(r.wTarget).toBe(0); g.step(60); expect(r.fn).toBe(null); });

  it('hides the first-person layer without touching the weapon', () => {
    const spy = vi.fn(); g.ctx.weapons.setHidden = spy; const V = g.ctx.viewScene; g.pause(); ph.enter(); expect(V.visible).toBe(false); ph.set('gun', true); expect(V.visible).toBe(true); ph.set('gun', false); expect(V.visible).toBe(false); g.resume(); expect(V.visible).toBe(true); expect(spy).not.toHaveBeenCalled();
    V.visible = false; g.pause(); ph.enter(); ph.set('gun', true); expect(V.visible).toBe(false); ph.exit(); expect(V.visible).toBe(false); V.visible = true;
  });

  it('puts the look back: only the grade that was changed, always the focus and exposure', () => {
    const r = g.ctx.render, was = { grade: { name: 'haze' }, focus: 7, aperture: 0, stops: 0 }; r.look = () => was; r.setLook = vi.fn(); r.setGrade = vi.fn(); r.setDof = vi.fn(); r.setExposure = vi.fn(); g.pause(); ph.enter(); expect(r.setGrade).not.toHaveBeenCalled(); ph.set('blur', 0.5); ph.set('focus', 12); expect(r.setDof).toHaveBeenLastCalledWith({ focus: 12, aperture: 0.5 }); ph.set('exposure', 1); expect(r.setExposure).toHaveBeenLastCalledWith(1); ph.exit(); expect(r.setLook).toHaveBeenLastCalledWith({ ...was, grade: null });
    ph.enter(); ph.set('grade', 'storm'); expect(r.setGrade).toHaveBeenLastCalledWith('storm', 0); ph.set('grade', 'asis'); expect(r.setLook).toHaveBeenLastCalledWith({ grade: was.grade }); ph.set('grade', 'cine'); ph.exit(); expect(r.setLook).toHaveBeenLastCalledWith(was);
    const G = new Grade(); G.set('storm', 4); G.update(1); const s = G.save(), cur = G.cur.slice(); G.set('night', 0); G.load(s); expect(G.cur).toEqual(cur); G.update(3.1); expect(G.get('exposure')).toBeCloseTo(0.52, 5); expect(G.name).toBe('storm');
  });

  it('flies along its own axes, faster with Shift, and comes to rest', () => {
    g.teleport('gundeck', [-4, 7.02, 20], 0); g.step(20); g.pause(); ph.enter(); hold(g, 60, 'Space'); const up = ph.pos.clone(); expect(up.y - g.ctx.player.eyePos.y).toBeGreaterThan(4); g.step(60); const rest = ph.pos.clone(); g.step(30); expect(ph.pos.distanceTo(rest)).toBeLessThan(1e-3);
    hold(g, 30, 'KeyW'); const slow = rest.z - ph.pos.z; expect(slow).toBeGreaterThan(1.5); expect(Math.abs(ph.pos.x - rest.x)).toBeLessThan(0.02); g.step(60); ph.resetView(); hold(g, 60, 'KeyE'); g.step(60); const z = ph.pos.z; hold(g, 30, 'KeyW', 'ShiftLeft'); expect(z - ph.pos.z).toBeGreaterThan(slow * 2.5); g.step(60); const x = ph.pos.x; hold(g, 20, 'KeyD'); expect(ph.pos.x).toBeGreaterThan(x + 0.8); g.step(60); const y = ph.pos.y; hold(g, 20, 'KeyC'); expect(ph.pos.y).toBeLessThan(y - 0.8);
  });

  it('looks where the mouse is dragged, within limits, and respects the settings', () => {
    const f = () => new Vector3(0, 0, -1).applyQuaternion(g.ctx.camera.quaternion), S = g.ctx.settings; g.pause(); ph.enter(); ph.look(300, 0); g.step(40); expect(f().x).toBeGreaterThan(0.4); ph.resetView(); ph.look(0, 200); g.step(40); expect(f().y).toBeLessThan(-0.3); ph.resetView(); S.invertY = true; ph.look(0, 200); g.step(40); expect(f().y).toBeGreaterThan(0.3); S.invertY = false;
    ph.look(0, -99999); g.step(60); expect(f().y).toBeGreaterThan(0.99); expect(f().y).toBeLessThan(1); ph.resetView(); ph.set('roll', 90); ph.look(200, 0); g.step(60); expect(Math.abs(f().y)).toBeGreaterThan(0.3); // tilted: right on the screen is no longer right in the world
  });

  it('reads a gamepad by itself', () => { const pad = { connected: true, mapping: 'standard', axes: [0, 0, 1, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; vi.stubGlobal('navigator', { getGamepads: () => [null, pad] }); g.pause(); ph.enter(); pad.buttons[7].value = 1; g.step(60); expect(ph.pos.y).toBeGreaterThan(g.ctx.player.eyePos.y + 2); expect(new Vector3(0, 0, -1).applyQuaternion(g.ctx.camera.quaternion).x).toBeGreaterThan(0.3); });

  it('stays on its leash, above the ground and out of the walls', () => {
    g.pause(); ph.enter(); ph.set('speed', 20); const eye = g.ctx.player.eyePos, keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'], n = new Vector3(), l = new Vector3(); let far = 0, low = 99, deep = 0, s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) { ph.look((rnd() - 0.5) * 900, (rnd() - 0.5) * 500); const k = keys[Math.floor(rnd() * 6)], j = keys[Math.floor(rnd() * 6)]; g.ctx.input.keys.add(k).add(j).add('ShiftLeft'); g.step(12, i % 3 ? DT : 0.1, () => { const p = ph.pos; far = Math.max(far, p.distanceTo(eye)); low = Math.min(low, p.y); for (const P of g.ctx.physics.platforms) { if (!P.enabled) continue; P.toLocal(p, l); for (const c of P.colliders) if (c.enabled && c.solid) deep = Math.max(deep, LIMITS.radius - c.distance(l, n)); } }); g.ctx.input.keys.clear(); }
    expect(far).toBeGreaterThan(29); expect(far).toBeLessThanOrEqual(LIMITS.leash + 1e-6); expect(low).toBeGreaterThanOrEqual(LIMITS.floor - 1e-6); expect(low).toBeLessThan(1); expect(deep).toBeLessThan(0.01);
  });

  it('describes its controls, clamps them and applies them at once', () => {
    g.pause(); ph.enter(); const c = Object.fromEntries(ph.controls.map((x) => [x.id, x])); for (const id of ['fov', 'roll', 'focus', 'blur', 'grade', 'gun', 'speed']) expect(c[id], id).toBeTruthy(); for (const x of ph.controls) { expect(x.label).toMatch(/^[A-Z][a-z ]+$/); expect(ph.get(x.id)).toBe(x.value); if (x.kind === 'range') { expect(x.value).toBeGreaterThanOrEqual(x.min); expect(x.value).toBeLessThanOrEqual(x.max); expect(ph.set(x.id, 1e9)).toBe(x.max); expect(ph.set(x.id, -1e9)).toBe(x.min); expect(ph.set(x.id, NaN)).toBe(x.min); expect(ph.set(x.id, '')).toBe(x.min); } }
    expect(ph.set('grade', 'nonsense')).toBe('asis'); expect(ph.set('grade', 'haze')).toBe('haze'); expect(ph.set('gun', 1)).toBe(true); expect(ph.set('nothing', 1)).toBeUndefined(); ph.set('fov', 35); g.step(1); expect(g.ctx.camera.fov).toBeCloseTo(35, 1); ph.set('roll', 30); g.step(1); expect(new Vector3(1, 0, 0).applyQuaternion(g.ctx.camera.quaternion).y).toBeCloseTo(-0.5, 1);
    ph.resetView(); expect(ph.controls.map((x) => x.value)).toEqual(ph.controls.map((x) => x.def)); g.step(1); expect(g.ctx.camera.position.distanceTo(g.ctx.cameraRig.base.pos)).toBeLessThan(0.01); ph.exit(); ph.set('speed', 3); expect(ph.get('speed')).not.toBe(3);
  });

  it('ends by itself when the game goes on, starts over or changes state, and leaves a reset alone', () => {
    const go = () => { g.start(); g.step(5); g.pause(); ph.enter(); hold(g, 20, 'Space'); expect(ph.active).toBe(true); }, clean = () => { expect(ph.active).toBe(false); expect(g.ctx.viewScene.visible).toBe(true); expect(g.ctx.cameraRig.overridden).toBe(false); };
    go(); g.resume(); clean(); expect(g.ctx.camera.position.distanceTo(g.ctx.cameraRig.base.pos)).toBeLessThan(0.05); go(); g.respawn(); clean(); go(); g.toMenu(); expect(ph.active).toBe(false); go(); g.setState('dead'); clean(); go(); g.ctx.cameraRig.shake(1); const set = (g.ctx.render.setLook = vi.fn()); g.reset(); clean(); expect(set).not.toHaveBeenCalled(); expect(g.ctx.cameraRig.trauma).toBe(0); go(); g.ctx.player.alive = false; g.step(1); clean();
  });

  it('has no picture to give without a screen', async () => { g.pause(); ph.enter(); const seen = vi.fn(); g.ctx.events.on('photo:saved', seen); expect(await ph.capture()).toBe(null); expect(await ph.save()).toBe(null); expect(seen).not.toHaveBeenCalled(); expect(fileName(new Date(2026, 0, 2, 3, 4, 5))).toBe('hardpan-20260102-030405.png'); });

  it('has a stand-in with the same shape', () => { const s = stub(g.ctx); for (const k of Object.keys(ph)) { expect(k in s, k).toBe(true); expect(typeof s[k], k).toBe(typeof ph[k]); } expect(s.enter()).toBe(false); });
});

describe('photo mode with the real robots', () => {
  it('leaves the world standing still for 300 ticks of flying', async () => {
    const errs = await errorsDuring(async () => {
      const g = await boot('photo,player,weapons,enemies,fx,convoy,environment,render,perks'), c = g.ctx; c.player.god = true; for (let i = 0; i < 3; i++) c.enemies.spawn(['drudge', 'wasp', 'skitter'][i], { platform: 'tail', marker: `tail_b_${i + 1}` }); g.step(90, DT, () => (c.input.bot = { move: { x: 0, y: 1 }, down: { fire: true } })); c.input.bot = null; g.pause(); g.step(2);
      const world = () => JSON.stringify({ now: c.time.now, dist: c.convoy.distance, seed: c.rng.s, robots: c.enemies.list.map((e) => [e.type, e.health, e.st, e.yaw, vec(e.pos)]), shots: c.combat.projectiles.map((p) => vec(p.pos)), gun: [c.weapons.current.id, c.weapons.current.mag, c.weapons.arsenal.action?.kind, c.weapons.arsenal.action?.t, c.weapons.arsenal.sinceShot], me: snap(g) }), before = world(); expect(c.enemies.list.length).toBeGreaterThan(0);
      expect(c.photo.enter()).toBe(true); c.photo.set('speed', 15); for (const k of ['Space', 'KeyW', 'KeyD', 'KeyS', 'KeyA']) { c.photo.look(150, 20); hold(g, 60, k); } expect(c.photo.pos.distanceTo(c.player.eyePos)).toBeGreaterThan(3); expect(c.time.now).toBe(JSON.parse(before).now); c.photo.exit(); expect(world()).toBe(before);
    }); expect(errs).toEqual([]);
  });
});
