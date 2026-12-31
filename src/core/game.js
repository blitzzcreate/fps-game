// Boots every module, owns the main loop, game state and time scale.
import { Scene, PerspectiveCamera, Vector3 } from 'three';
import { Events } from './events.js'; import { Settings } from './settings.js'; import { Input } from './input.js'; import { Physics } from './physics.js'; import { Combat } from './combat.js'; import { CameraRig } from './cameraRig.js'; import { Assets } from './assets.js'; import { RNG, damp, clamp } from './math.js';
import { ConvoySim } from '../world/convoySim.js'; import { Interact } from './interact.js'; import { BOSSES, LAST, partAfter, partsAt, sleep, wake, withBase } from './parts.js'; import { net } from './net.js';

/** Multipliers by difficulty. damage: taken by the player; health: robots; accuracy: robots' aim; tempo: how often they attack. */
export const DIFFICULTY = { story: { damage: 0.45, health: 0.8, accuracy: 0.65, tempo: 0.8 }, normal: { damage: 1, health: 1, accuracy: 1, tempo: 1 }, hard: { damage: 1.3, health: 1.15, accuracy: 1.2, tempo: 1.2 } };

/** Creation and tick order. ctx.<key> holds what the module's create() returned. */
export const MODULES = [['render', 'render'], ['environment', 'environment'], ['convoy', 'convoyArt'], ['player', 'player'], ['weapons', 'weapons'], ['enemies', 'enemies'], ['turrets', 'turrets'], ['boss', 'boss'], ['auditor', 'auditor'], ['dispatch', 'dispatch'], ['paymaster', 'paymaster'], ['chairman', 'chairman'], ['numberone', 'numberone'], ['underwriter', 'underwriter'], ['receiver', 'receiver'], ['trustee', 'trustee'], ['charge', 'charge'], ['crown', 'crown'], ['lift', 'lift'], ['perks', 'perks'], ['armoury', 'armoury'], ['fx', 'fx'], ['audio', 'audio'], ['mission', 'mission'], ['photo', 'photo'], ['ui', 'ui']];
const REAL = import.meta.glob(['../render/index.js', '../environment/index.js', '../convoy/index.js', '../player/index.js', '../weapons/index.js', '../enemies/index.js', '../turrets/index.js', '../boss/index.js', '../auditor/index.js', '../dispatch/index.js', '../paymaster/index.js', '../chairman/index.js', '../numberone/index.js', '../underwriter/index.js', '../receiver/index.js', '../trustee/index.js', '../charge/index.js', '../crown/index.js', '../lift/index.js', '../perks/index.js', '../armoury/index.js', '../fx/index.js', '../audio/index.js', '../mission/index.js', '../photo/index.js', '../ui/index.js']);
const STUB = import.meta.env?.PROD ? {} : import.meta.glob('../stubs/*.js'); // stand-ins are for development only
/** Import a module's entry, or null if it does not exist. The dev server caches the glob above, so in development ask for the file itself. */
async function importReal(dir) {
  if (import.meta.env?.DEV && typeof window !== 'undefined') { const here = import.meta.url, url = new URL('../' + dir + '/index.js', here).href; /* kept in two steps: Vite rewrites new URL(template, import.meta.url) */ if (!/javascript/.test((await fetch(url, { method: 'HEAD' })).headers.get('content-type') ?? '')) return null; /* a missing file comes back as index.html */ return import(/* @vite-ignore */ url); }
  const get = REAL[`../${dir}/index.js`]; if (!get) return null; for (let i = 0; ; i++) { try { return await get(); } catch (e) { if (i >= 2) throw e; await new Promise((r) => setTimeout(r, 1000 * (i + 1))); } }
}

export class Game {
  /** opts: {canvas, uiRoot, params:URLSearchParams, headless} */
  constructor(opts = {}) {
    this.opts = opts; const params = (this.params = opts.params ?? new URLSearchParams()); const events = new Events(); const settings = new Settings(events);
    const ctx = (this.ctx = {
      game: this, params, events, settings, input: new Input(settings), rng: new RNG(+(params.get('seed') ?? 20260)), canvas: opts.canvas ?? null, uiRoot: opts.uiRoot ?? null, headless: !!opts.headless,
      scene: new Scene(), camera: new PerspectiveCamera(settings.fov, 16 / 9, 0.05, 6000),
      /** First-person weapon layer: rendered after the world with a cleared depth buffer. Camera sits at the origin looking down -Z. */ viewScene: new Scene(), viewCamera: new PerspectiveCamera(56, 16 / 9, 0.01, 20),
      /** now: scaled seconds, real: unscaled seconds, dt/realDt: this tick, scale: current time scale. */ time: { now: 0, real: 0, dt: 0, realDt: 0, scale: 1, frame: 0 },
      assets: new Assets(),
    });
    ctx.physics = new Physics(events); ctx.combat = new Combat(ctx); ctx.cameraRig = new CameraRig(ctx); ctx.convoy = new ConvoySim(ctx); ctx.interact = new Interact(ctx); Object.defineProperty(ctx, 'difficulty', { get: () => DIFFICULTY[settings.difficulty] ?? DIFFICULTY.normal });
    if (opts.reader) ctx.assets.reader = opts.reader; this.state = 'loading'; /** 'campaign', or 'run' for the endless Night Shift (startRun). */ this.mode = 'campaign'; /** True while a cutscene owns the player: input is ignored and the HUD hides. */ this.cinematic = false; this.list = []; this._scaleTarget = 1; this._scaleRate = 12; this._scaleHold = 0; this._stop = 0;
  }
  setState(s) { if (s === this.state) return; const from = this.state; this.state = s; this.ctx.events.emit('state', { state: s, from }); }
  setCinematic(on) { if (on === this.cinematic) return; this.cinematic = on; this.ctx.events.emit('cinematic', { on }); }
  /** Slow motion. scale 0.05..1, hold in real seconds, then ease back to 1. */
  slowmo(scale, hold = 0.6, rate = 10) { this._scaleTarget = scale; this._scaleHold = hold; this._scaleRate = rate; }
  /** Freeze the simulation for a few milliseconds to sell a heavy hit. */
  hitstop(ms) { this._stop = Math.max(this._stop, ms / 1000); }

  async boot(onProgress) {
    const p = this.params, all = p.get('parts') ?? (this.opts.parts || (this.opts.headless || p.has('shot') ? 'all' : 'lazy')); /** Parts that are there, and whether the later ones wait for the story. */ this.ctx.parts = { lazy: all !== 'all', ready: new Set([1]), busy: new Map() }; if (this.ctx.parts.lazy) this.ctx.assets.parts = new Set([1]); else for (let n = 2; n <= LAST; n++) this.ctx.parts.ready.add(n);
    const real = p.get('real'), stub = p.get('stub'); const wantReal = (m) => (real !== null ? real.split(',').includes(m) || real === 'all' : stub !== null ? !(stub === 'all' || stub.split(',').includes(m)) : true);
    this.ctx.assets.onProgress = (f) => onProgress?.(f * 0.92, 'assets'); this.using = {};
    for (const [dir, key] of MODULES) {
      const sp = `../stubs/${dir}.js`; let mod = null, kind = 'real';
      if (wantReal(dir)) { try { mod = await importReal(dir); } catch (e) { console.error(`[game] module "${dir}" failed to load, using stub`, e); } }
      if (!mod) { if (!STUB[sp]) throw new Error(`the "${dir}" part of the game did not load`); mod = await STUB[sp](); kind = 'stub'; }
      let inst; try { inst = await mod.create(this.ctx); } catch (e) { if (!STUB[sp]) throw e; console.error(`[game] module "${dir}" failed to create, using stub`, e); inst = await (await STUB[sp]()).create(this.ctx); kind = 'stub'; }
      this.ctx[key] = inst; this.using[dir] = kind; this.list.push({ dir, key, inst });
    }
    if (!this.opts.headless || this.ctx.assets.reader) await this.ctx.assets.ready();
    let i = 0; for (const { inst, dir } of this.list) { if (this.ctx.parts.lazy && BOSSES[dir]) { sleep(inst); continue; } try { await inst.init?.(); } catch (e) { console.error(`[game] init of "${dir}" failed`, e); } onProgress?.(0.92 + (0.08 * ++i) / this.list.length, 'init'); }
    this.setState('menu'); this.ctx.events.emit('ready', { using: this.using }); return this;
  }

  // ── Parts (core/parts.js)
  get _beats() { return this.ctx.mission?.beats ?? []; }
  /** Parts the beat with this id needs that are not there yet. */ lacking(beat) { return partsAt(beat, this._beats).filter((n) => !this.ctx.parts.ready.has(n)); }
  /** Fetch and build these parts and what they stand on. Rejects, and may be tried again, if files did not arrive. */
  async ensure(list) { for (const n of withBase([].concat(list))) if (!this.ctx.parts.ready.has(n)) await this._part(n); }
  _part(n) {
    const { parts, assets, convoyArt, events } = this.ctx; let job = parts.busy.get(n); if (job) return job;
    job = (async () => {
      const lost = await assets.open(n); if (lost.length && !this.opts.headless) throw new Error(lost[0]); await convoyArt.part?.(n);
      for (const { dir, inst } of this.list) if (BOSSES[dir] === n) { wake(inst); try { await inst.init?.(); inst.reset?.(); } catch (e) { console.error(`[game] init of "${dir}" failed`, e); } }
      parts.ready.add(n); events.emit('part:ready', { part: n });
    })().finally(() => parts.busy.delete(n)); parts.busy.set(n, job); return job;
  }
  /** Stand still until these parts are there, then call then(). False if there is nothing to wait for. One wait at a time: a second one gives way. */
  wait(list, then = () => {}) {
    const need = withBase(list).filter((n) => !this.ctx.parts.ready.has(n)); if (!need.length) return false; if (this.waiting) return true;
    this.waiting = true; const { events } = this.ctx; events.emit('part:wait', { on: true, part: need[need.length - 1] });
    this.ensure(need).then(() => { this.waiting = false; events.emit('part:wait', { on: false }); then(); }, (e) => { console.error('[game] part', e); events.emit('part:lost', { part: need[need.length - 1], file: e.message }); }); return true;
  }
  /** Fetch, but do not build, the part after the one that is played, a file at a time. */
  async ahead(beat) {
    const n = partAfter(beat, this._beats); if (!n || !this.ctx.parts.lazy || this.opts.headless) return; for (const m of withBase([n])) { if (this.ctx.parts.ready.has(m) || (this._ahead ??= new Set()).has(m)) continue; this._ahead.add(m); await net.ahead(this.ctx.assets.namesOf(m)); }
  }

  /** Begin a new run, or continue from a checkpoint id ("tail", "refinery", "outriders", "crane", "gundeck", "boss", then chapter 2: "crossing", "slagcar", "foundry", "casthouse", "auditor", then chapter 3: "throat", "sorting", "depot", "tower", "dispatch", then chapter 4: "halt", "rows", "works", "square", "paymaster", "whistle", then chapter 5: "lobby", "records", "counting", "boardroom", "chairman", "gavel", then chapter 6: "landing", "beltroad", "rooms", "face", "numberone", "bell", then chapter 7: "skiff", "stern", "keel", "back", "bow", "underwriter", "settlement", then chapter 8: "wharf", "flight", "dock", "basin", "receiver", "ebb", then chapter 9: "mole", "tankroom", "coldstore", "plant", "trustee", "thaw", then chapter 10: "panfield", "cellhouse", "switchyard", "bustunnel", "charge", "earth", then chapter 11: "close", "nave", "chapter", "stairfoot", "crown", "disclaim", then the second campaign, chapter 12: "afterdeck", "wreckhold", "cabletier", "gantry", "lift", "letgo", ...). */
  start(checkpoint = null) { if (this.wait(this.lacking(checkpoint), () => this.start(checkpoint))) return; this.mode = 'campaign'; this.reset(); this.setState('playing'); this.ctx.events.emit('run:start', { checkpoint }); this.ctx.mission.start(checkpoint); }
  /** Begin a Night Shift: the endless mode. One life; respawn() starts a new shift from round 1. */
  startRun() { this.mode = 'run'; this.reset(); this.setState('playing'); this.ctx.events.emit('run:start', { checkpoint: null, mode: 'run' }); this.ctx.mission.startRun(); }
  respawn() { if (this.mode === 'run') return this.startRun(); const cp = this.ctx.mission.checkpoint; this.reset(); this.setState('playing'); this.ctx.events.emit('run:respawn', { checkpoint: cp }); this.ctx.mission.start(cp, { respawn: true }); }
  pause() { if (this.state === 'playing') this.setState('paused'); }
  /** Freeze the world while the player picks an upgrade (state 'choosing': time stands still, input is off, no pause menu). done() carries on. */
  choose() { if (this.state === 'playing') this.setState('choosing'); }
  chosen() { if (this.state === 'choosing') this.setState('playing'); }
  resume() { if (this.state === 'paused') this.setState('playing'); }
  toMenu() { this.mode = 'campaign'; this.reset(); this.setState('menu'); }
  /** Erase all progress and settings and go back to the title. */
  wipe() { this.ctx.mission.progress?.clear(); this.ctx.armoury?.wipe?.(); this.ctx.mission.checkpoint = null; this.ctx.settings.reset(); this.toMenu(); }
  reset() { const c = this.ctx; this.setCinematic(false); this._scaleTarget = c.time.scale = 1; this._scaleHold = this._stop = 0; c.combat.reset(); c.convoy.reset(); c.cameraRig.reset(); c.interact.reset(); for (const { inst, dir } of this.list) { try { inst.reset?.(); } catch (e) { console.error(`[game] reset of "${dir}" failed`, e); } } c.events.emit('reset', {}); }

  /** One tick: input, simulation, camera, UI. Does not draw. */
  tick(realDt) {
    const c = this.ctx, t = c.time; realDt = clamp(realDt, 0, 0.1); t.realDt = realDt; t.real += realDt; t.frame++;
    if (this._scaleHold > 0) { this._scaleHold -= realDt; if (this._scaleHold <= 0) { this._scaleTarget = 1; this._scaleRate = 5; } }
    t.scale = damp(t.scale, this._scaleTarget, this._scaleRate, realDt); if (Math.abs(t.scale - this._scaleTarget) < 0.004) t.scale = this._scaleTarget;
    let dt = Math.min(realDt, 0.05) * t.scale; if (this._stop > 0) { this._stop -= realDt; dt *= 0.02; } if (this.state === 'paused' || this.state === 'choosing' || this.state === 'loading') dt = 0; t.dt = dt; t.now += dt;
    c.input.enabled = this.state === 'playing' && !this.cinematic; c.input.poll(realDt);
    const run = (key, fn = 'update') => { const m = c[key]; if (m?.[fn]) { try { m[fn](dt, realDt); } catch (e) { this._report(key, fn, e); } } };
    run('mission'); c.convoy.update(dt); run('player'); c.interact.update(dt); run('turrets'); run('weapons'); run('enemies'); run('boss'); run('auditor'); run('dispatch'); run('paymaster'); run('chairman'); run('numberone'); run('underwriter'); run('receiver'); run('trustee'); run('charge'); run('crown'); run('lift'); run('perks'); run('armoury'); c.combat.update(dt); run('fx'); run('convoyArt'); run('environment'); run('photo');
    c.cameraRig.update(dt, realDt); for (const k of ['weapons', 'fx', 'environment', 'audio', 'ui']) run(k, 'lateUpdate'); run('audio'); run('ui'); run('render');
  }
  _report(key, fn, e) { this._errs ??= new Map(); const k = `${key}.${fn}:${e.message}`, n = (this._errs.get(k) ?? 0) + 1; this._errs.set(k, n); if (n <= 3) console.error(`[game] ${key}.${fn} threw`, e); }
  draw() { try { this.ctx.render.draw?.(this.ctx.time.realDt); } catch (e) { this._report('render', 'draw', e); } }

  loop() {
    let last = performance.now(), moved = false; for (const e of ['convoy:train', 'run:start', 'run:respawn', /* land that comes on stage without a train */ 'environment:stage']) this.ctx.events.on(e, () => (moved = true)); // another part of the world: its shaders first, then the picture
    const f = (now) => { this._raf = requestAnimationFrame(f); const dt = (now - last) / 1000; last = now; if (this.waiting || this.ctx.render.holding) return; this.tick(dt); if (this.waiting || this.wait([this.ctx.convoy.train])) { moved = true; return; } /* a script went somewhere that nobody had announced */ if (moved) { moved = false; if (this.ctx.render.prepare?.()) return; } this.draw(); }; this._raf = requestAnimationFrame(f);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
  }
  /** Fast-forward without drawing. fn(i) runs before each tick. */
  step(n = 1, dt = 1 / 60, fn = null) { for (let i = 0; i < n; i++) { fn?.(i); this.tick(dt); } }
  /** Debug: put the player somewhere. at: platform id + marker name or local [x,y,z]. Brings the train of that platform on stage if another one is there. */
  teleport(platformId, at, yawDeg = 0, pitchDeg = 0) { const C = this.ctx.convoy, P = C.get(platformId), n = P.def.train; if (n && n !== C.train && !P.def.noNav) C.setTrain(n); const l = typeof at === 'string' ? P.marker(at).pos : new Vector3(...at); this.ctx.player.teleport(P.toWorld(l), (yawDeg * Math.PI) / 180, (pitchDeg * Math.PI) / 180); return this; }
}
