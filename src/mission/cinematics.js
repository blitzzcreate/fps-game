// The cutscenes. World frame: the train stands still (rear bumper z = 104, plough z = -178) and the salt runs towards +Z.
// A camera in the 'ground' frame is therefore carried past the train by the desert.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import { clamp01, ease, lerp, noise1, smoothstep } from '../core/math.js';
import { partTwoScenes } from './cinematics2.js'; import { partThreeScenes } from './cinematics3.js'; import { partFourScenes } from './cinematics4.js'; import { partFiveScenes } from './cinematics5.js'; import { partSixScenes } from './cinematics6.js'; import { partSevenScenes } from './cinematics7.js'; import { partEightScenes } from './cinematics8.js'; import { partNineScenes } from './cinematics9.js'; import { partTenScenes } from './cinematics10.js'; import { partElevenScenes } from './cinematics11.js'; import { partTwelveScenes } from './cinematics12.js';

const _v = new Vector3(), CRUISE = -1.2;
/** Where the skiff holds still over the stern: sideways, so that its port door looks up the train. Clear of the mast and the winch. */
const HOVER = { pos: new Vector3(-0.9, 10.5, 101.8), yaw: -1.13 };
const START = new Vector3(-1.4, 7, 99.2);
/** Focus distance between a and b the way a lens travels: evenly in 1/distance. */
const pull = (a, b, k) => 1 / lerp(1 / a, 1 / b, k), clampZ = (z) => Math.min(27, Math.max(-27, z));

export class Cinematics {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.dir = m.dir; this.skiff = null; this.ctx.assets.loadModel('convoy/skiff'); }

  /** Lark's skiff, built on first use. Without its model a plain hull stands in. */
  getSkiff() {
    if (this.skiff) return this.skiff; const g = (this.skiff = new Group()); g.name = 'skiff'; g.rotation.order = 'YXZ'; const model = this.ctx.assets.instance('convoy/skiff');
    if (model) g.add(model); else if (!this.ctx.headless) { const mat = new MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.6, metalness: 0.3 }); for (const [w, h, d, x, y, z] of [[2.2, 0.16, 7, 0, 0.75, 0], [2.2, 0.14, 7, 0, 2.95, 0], [0.12, 2.2, 2.4, -1.05, 1.85, -2.2], [0.12, 2.2, 2, -1.05, 1.85, 2.4], [0.12, 2.2, 7, 1.05, 1.85, 0], [2, 1.7, 1.8, 0, 1.9, -4.2]]) { const o = new Mesh(new BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); } }
    this.fans = []; this.nacelles = []; g.traverse((o) => { if (/^FAN_\d+$/.test(o.name)) this.fans.push(o); if (/^NACELLE_\d+$/.test(o.name)) this.nacelles.push(o); }); this.door = g.getObjectByName('door') ?? Object.assign(new Object3D(), { name: 'door' }); if (!this.door.parent) { this.door.position.set(-1.25, 0.85, 0.6); this.door.rotation.y = Math.PI / 2; g.add(this.door); }
    this.tilt = 0; g.visible = false; this.ctx.scene.add(g); return g;
  }
  update(dt) { if (!this.skiff?.visible || this.still /* parked, engines off */) return; for (const [i, f] of this.fans.entries()) f.rotation.y += dt * (i % 2 ? -46 : 46); for (const n of this.nacelles) n.rotation.x = this.tilt; }
  /** Pose the skiff: k 0 is far behind and fast, 1 is hovering over the stern with its door towards the engine. */
  _fly(k, t) {
    const s = this.skiff, e = ease.inOutCubic(clamp01(k)), late = smoothstep(0.45, 1, k), w = (a, b) => noise1(t * a, b); this.tilt = lerp(CRUISE, 0, smoothstep(0.35, 0.95, k));
    s.position.set(lerp(-15, HOVER.pos.x, e) + w(0.5, 1) * 0.16, lerp(31, HOVER.pos.y, ease.outCubic(clamp01(k))) + w(0.6, 2) * 0.14, lerp(214, HOVER.pos.z, ease.outCubic(clamp01(k))) + w(0.4, 3) * 0.12);
    s.rotation.set(lerp(-0.22, 0.02, late) + Math.sin(clamp01((k - 0.4) / 0.6) * Math.PI) * 0.3 + w(0.7, 4) * 0.012, HOVER.yaw * smoothstep(0.55, 1, k), lerp(-0.34, 0.03, smoothstep(0.1, 0.75, k)) + w(0.6, 5) * 0.02); s.updateMatrixWorld(true);
  }
  /** Eye of someone standing in the door: dx sideways, dy up, out towards the sill. */
  _doorEye(o, dx, dy, out) { return this.door.localToWorld(o.set(dx, dy, -out)); }

  // ── Opening ── about 35 seconds, ends with the player on the deck and in control.
  *intro() {
    const { m, ctx, dir } = this, skiff = this.getSkiff(), ui = ctx.ui; dir.begin(); m.music('intro', 1.5); m.grade('cine', 0); m.weather('clear', 0); ctx.player.teleport(START, 0, 0); ctx.weapons.setHidden?.(true); ui.fade?.(1, 0, 'white');
    try {
      yield* dir.play([
        // The salt itself, a hand's width away. Then the focus runs out to the horizon, and something is on it.
        { dur: 8.4, frame: 'ground', lookFrame: 'ground', cam: [[-15, 0.42, -1040], [-14.8, 0.62, -1040.6], [-14.4, 1.05, -1041.2]], look: (u, t, o) => o.set(lerp(-13.2, -9, ease.inOutCubic(clamp01((t - 1.4) / 3))), lerp(-0.05, 1.5, ease.inOutCubic(clamp01((t - 1.2) / 3))), lerp(-1037.6, -1000, ease.inOutCubic(clamp01((t - 1.2) / 3)))), fov: [36, 23], ease: 'inOutQuad', hand: 0.35, dof: { focus: (t) => pull(1.9, 862 - 26 * t, ease.inOutCubic(clamp01((t - 1.8) / 2.4))), aperture: [1, 0.3] }, start: () => ui.fade?.(0, 2.4, 'white'), cues: [[2.9, () => m.say('lark_intro_1')], [4.4, () => ui.caption?.('Basin Flats', '16:40. Ninety-four kilometres an hour.', 3.4)]] },
        // The plough comes straight at a camera left on the ground, and past it.
        { dur: 5.7, frame: 'ground', lookFrame: 'convoy', cam: [[-12.6, 0.62, -256], [-12.3, 0.7, -256]], look: (u, t, o) => o.set(lerp(-1, -7, smoothstep(0.5, 3, t)), lerp(9, 6.5, smoothstep(1, 3.2, t)), t < 2.6 ? -178 : -178 + (t - 2.6) * 34), fov: (t) => lerp(38, 62, smoothstep(1.2, 3, t)), hand: 1.1, on: (t) => { ctx.cameraRig.setRumble(clamp01(1.25 - Math.abs(t - 3.6) / 2.6)); if (t > 2.6 && t < 2.7) ctx.cameraRig.shake(0.5); }, cues: [[1.1, () => m.sound('horn', { volume: 0.9 })]] },
        // Low along the flank, up and round to the name plate.
        { dur: 8.8, cam: [[-14.5, 2.4, 88], [-15.5, 3.8, 24], [-17.5, 7.5, -48], [-18.5, 11.5, -118], [-17, 11.5, -180], [-9.5, 8.5, -215]], look: [[-6, 6.5, 40], [-5.5, 7, -30], [-4.5, 8.5, -100], [-2, 10, -160], [0, 10.5, -176], [0, 9.5, -172]], fov: [58, 44], hand: 0.55, on: (t) => ctx.cameraRig.setRumble(0.35 * (1 - t / 8.8)), cues: [[0.5, () => m.say('lark_intro_2')]] },
        // The skiff comes in over the camera, over the whole length of the train.
        { dur: 3.7, cam: [[-24, 28, 176], [-21, 25.5, 164], [-19, 23.5, 154]], look: (u, t, o) => o.copy(skiff.position).lerp(_v.set(-2, 6, 40), 0.42), fov: [52, 44], hand: 0.8, start: () => { skiff.visible = true; }, on: (t) => this._fly(0.1 + (t / 6.6) * 0.9, t), cues: [[0.25, () => m.say('lark_intro_3')]] },
        // From the top of the containers: it flares over the stern and swings its door round to the front.
        { dur: 2.9, cam: [[1.1, 13.1, 89.6], [0.5, 13.3, 90.4]], look: (u, t, o) => o.copy(skiff.position).setY(skiff.position.y + 1.7 - u * 0.4), fov: [60, 54], hand: 1.1, on: (t) => { this._fly(0.1 + ((3.7 + t) / 6.6) * 0.9, 3.7 + t); ctx.cameraRig.setRumble(0.3); } },
        // In the open door. Out along the train, then down.
        { dur: 5, cam: (u, t, o) => this._doorEye(o, lerp(0.25, 0.05, smoothstep(0, 3, t)), 1.62, lerp(-0.55, 0.28, ease.inOutCubic(clamp01(t / 3.4)))), look: (u, t, o) => o.set(lerp(1, -1.5, smoothstep(1.4, 3.6, t)), lerp(9.5, 7, smoothstep(1.4, 3.8, t)), lerp(20, 95.5, ease.inOutCubic(clamp01((t - 1.2) / 2.8)))), fov: [62, 68], hand: 1, on: (t) => { this._fly(1, 6.6 + t); ctx.cameraRig.setRumble(0.25); }, cues: [[0.5, () => m.say('lark_drop')]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); ui.fade?.(1, 0.12); yield 0.16; skiff.visible = false; ctx.player.teleport(START, 0, -0.02); dir.release(0); ctx.weapons.setHidden?.(false); m.grade('day', 0); ui.fade?.(0, 0.5); }
      else {
        // Out of the door: from here on it is the player's own body, and the camera hands over on the way down.
        const from = this._doorEye(new Vector3(), 0.05, 0, 0.55), p = ctx.player; p.teleport(from, 0, -0.62); p.body.vel.set(0.3, 1.6, -2.6); p.lookAt?.(new Vector3(-0.6, 8.4, 70), 0.95); dir.release(0.35); m.grade('day', 1.5); m.sound('jump'); m.sound('fall_wind', { volume: 0.7 });
        m.detach(this._skiffLeaves(), 'skiff leaves'); yield* m.until(() => p.body.grounded, 3); ctx.cameraRig.shake(0.35); ctx.weapons.setHidden?.(false); yield 0.12;
      }
    } finally { dir.finish(); if (dir.skipped) skiff.visible = false; }
  }
  *_skiffLeaves() { const s = this.skiff, p0 = s.position.clone(), r0 = s.rotation.clone(); try { for (let t = 0; t < 7; ) { yield; t += this.ctx.time.dt; const k = clamp01(t / 7), q = k * k; this.tilt = lerp(0, CRUISE, smoothstep(0.1, 0.5, k)); s.position.set(p0.x + q * 95 + t * 0.5, p0.y + smoothstep(0, 1, k) * 30, p0.z - q * 190 + t * 0.8); s.rotation.set(-0.3 * smoothstep(0.05, 0.3, k), lerp(r0.y, -0.45, smoothstep(0, 0.35, k)), -0.6 * Math.sin(clamp01(k / 0.6) * Math.PI)); } } finally { s.visible = false; } }

  // ── Foreman ──
  /** The storm swallows the train, something walks in it, the lamps come on. Ends in the player's own eyes, facing it. */
  *bossReveal() {
    const { m, ctx, dir } = this, B = ctx.boss, real = !!B.enter, mid = B.center ?? new Vector3(-52, 15, -86), eyes = B.eyes ?? new Vector3(-50, 25, -86), at = new Vector3(-52, 0, -86); dir.begin(); ctx.weapons.setHidden?.(true); ctx.player.dismount?.(); const p = ctx.player, P = ctx.convoy.get('gundeck');
    try {
      yield* dir.play([
        // Over the empty battery into the dust. Nothing there. Then something.
        { dur: 4.4, frame: 'gundeck', lookFrame: 'convoy', cam: [[1.2, 9.4, 6.5], [-0.4, 9.1, 5.4]], look: [[-40, 9.5, -80], [-46, 13, -82]], fov: [50, 40], hand: 0.8, start: () => { if (real) m._try(() => B.enter({ seconds: 7.4, horn: 9.0, from: [-136, -30], to: [-52, -86] }), 'boss enter'); }, cues: [[0.3, () => m.say('foreman_boss_1')], [3.1, () => ctx.environment.lightning?.()]] },
        // Down on the salt: the tracks go by.
        { dur: 3.4, cam: (u, t, o) => o.set(lerp(at.x + 13, at.x + 15, u), 0.9, lerp(-58, -62, u)), look: (u, t, o) => o.copy(real ? mid : at).setY(lerp(3.5, 8, smoothstep(0.3, 1, u))), fov: [58, 50], hand: 1.4, on: (t) => ctx.cameraRig.setRumble(0.5 + 0.4 * clamp01(t / 2)) },
        // From the deck edge, all the way up it. The lamps catch, the horn goes.
        { dur: 5.2, cam: [[-9.2, 7.5, -78], [-9.8, 8.2, -80.5]], look: (u, t, o) => { o.copy(real ? eyes : mid).setY(lerp(4, eyes.y - 1.5, ease.inOutCubic(clamp01(t / 2.6)))); o.z += lerp(2, 10.5, smoothstep(0.6, 2.4, t)); /* leaves room for the title on the left */ }, fov: (t) => lerp(44, 56, smoothstep(0.2, 2.6, t)), hand: 0.9, on: () => ctx.cameraRig.setRumble(0.35), cues: [[1.1, () => { ctx.environment.lightning?.(); if (!real) m.sound('boss_horn'); }], [2.0, () => m.say('foreman_boss_2')], [2.1, () => { ctx.ui.banner?.('FOREMAN', 'Bucket-wheel excavator, Basin Pit 1', 2.6); m.music('boss_1', 0.6); }]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); m.music('boss_1', 1); }
      // Hand back facing it, wherever the player stood.
      if (p.body.platform !== P || p.body.pos.x > 2) m.put('gundeck', [-3.4, 7, 5]); const e = p.eyePos, dx = at.x - p.body.pos.x, dz = at.z - p.body.pos.z; void e; p.yaw = Math.atan2(-dx, -dz); p.pitch = 0.16; yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish({ blend: dir.skipped ? 0 : 0.7 }); }
  }
  /** Phase 2 begins: three seconds from behind the battery, with the whole machine coming for it. */
  *wheel() {
    const { ctx } = this, B = ctx.boss; if (!B.rig) return; const P = ctx.convoy.get('gundeck'), z = ctx.turrets.get?.('battery')?.local?.z ?? 0, hub = new Vector3(), side = z > 0 ? -1 : 1;
    yield* this.glance([{ dur: 3, cam: (u, t, o) => P.toWorld(o.set(lerp(2.6, 1.6, u), lerp(9.7, 10.2, u), clampZ(z + side * lerp(8, 6.5, u))), o), look: (u, t, o) => { B.rig.at('hub', hub); o.copy(B.center).lerp(hub, 0.3); o.y = lerp(12, 16, ease.inOutQuad(u)); }, fov: [68, 60], hand: 1.2, on: () => ctx.cameraRig.setRumble(0.55) }]);
  }
  /** Short look at something in the middle of a fight. The player keeps standing where they are and cannot be hurt. */
  *glance(shots, { blend = 0.35 } = {}) { const { dir } = this; dir.begin({ skippable: true, letterbox: true }); try { yield* dir.play(shots); } finally { dir.finish({ blend }); } }

  // ── Foreman comes apart ── He needs about eleven seconds; the storm opens behind him. Ends on the front of the gun deck, facing the engine.
  *foremanFalls() {
    const { m, ctx, dir } = this, B = ctx.boss, mid = B.center ?? new Vector3(-40, 15, -80), real = !!B.rig; dir.begin(); ctx.weapons.setHidden?.(true); const follow = (dy = 0) => (u, t, o) => o.copy(real ? mid : _v.set(-42, 14, lerp(-88, 60, u))).setY((real ? mid.y : 14) + dy);
    try {
      yield* dir.play([
        // His grip goes.
        { dur: 3.3, frame: 'gundeck', lookFrame: 'convoy', cam: [[-1.4, 8.4, -4], [-2.6, 8.8, -8]], look: follow(1), fov: [58, 50], hand: 1.3, on: () => ctx.cameraRig.setRumble(0.5) },
        // He slides back along the flank, shedding parts.
        { dur: 3.9, cam: [[-13, 17, -98], [-14, 19, -66], [-13, 20, -34]], look: follow(-3), fov: [54, 44], hand: 1, cues: [[2.4, () => m.say('lark_win_1')]] },
        // Behind the train, and gone.
        { dur: 4.7, cam: [[-5.5, 12.5, -14], [-4.6, 13, -20]], look: follow(-4), fov: [46, 34], hand: 0.9, cues: [[3.2, () => m.weather('sunset', 5.5)]] },
      ]);
      if (dir.skipped) { m.dialogue.clear(); ctx.environment.setWeather?.('sunset', 0); } m.put('gundeck', [0, 7, -27]); yield 0.03;
    } finally { ctx.weapons.setHidden?.(false); dir.finish(); }
  }

  // ── Title background ──
  *menuLoop() {
    // The menu column covers the left third, so every frame keeps its subject on the right.
    const { ctx, dir } = this; const shots = [
      { dur: 17, cam: [[-36, 4.5, -214], [-41, 7.5, -190], [-42, 11, -164]], look: [[14, 9, -178], [10, 9.5, -166], [6, 9, -140]], fov: 36 },
      { dur: 16, cam: [[24, 13, 40], [25, 12, 4], [23, 11, -30]], look: [[0, 9, 0], [0, 9, -46], [0, 9, -86]], fov: 40 },
      { dur: 16, cam: [[-13, 2.2, -84], [-14, 3.4, -60]], look: [[-6, 6, -150], [-4, 8, -150]], fov: 48 },
      { dur: 16, cam: [[13, 1.5, -219], [6, 1.9, -221], [-3, 2.6, -221]], look: [[9, 12, -178], [8, 12, -178], [6, 12, -178]], fov: 44 },
      { dur: 17, cam: [[-18, 25, 140], [-25, 22, 116], [-30, 18, 90]], look: [[-11, 7, 40], [-14, 7, 14], [-16, 7, -10]], fov: 38 },
      { dur: 16, cam: [[10.5, 27, -186], [13, 23, -166], [15, 19, -140]], look: [[9, 7, -90], [10, 7, -60], [9, 7, -30]], fov: 46 },
    ];
    try { for (let i = 0; ; i = (i + 1) % shots.length) { ctx.ui?.veil?.(1, 0); const h = dir.cut({ hand: 0.25, ...shots[i] }); yield 0.05; ctx.ui?.veil?.(0, 1.6); yield Math.max(0.1, shots[i].dur - 1.7); ctx.ui?.veil?.(1, 1.4); yield () => h.done; } } finally { ctx.ui?.veil?.(0, 0.4); }
  }
  reset() { this.still = false; this._outside(false); this._far(null); this._clearSea(); if (this.skiff) this.skiff.visible = false; }
}
Object.assign(Cinematics.prototype, partTwoScenes, partThreeScenes, partFourScenes, partFiveScenes, partSixScenes, partSevenScenes, partEightScenes, partNineScenes, partTenScenes, partElevenScenes, partTwelveScenes);
