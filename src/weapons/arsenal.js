// The rules of the guns: ammunition, trigger, charge, spread, recoil, reload stages, switching, melee and grenades.
// Pure logic, no visuals: viewmodel.js reads `action` and draws it. Everything that happens is announced with events.
import { Vector3, Quaternion, Euler } from 'three';
import { TEAM } from '../core/config.js';
import { clamp, clamp01, approach, damp, ease, DEG } from '../core/math.js';
import { WEAPONS, ORDER, ALL, CARRY, MELEE, GRENADE, INSPECT } from './defs.js';
import { Specials } from './specials.js';
import { mod } from '../perks/mod.js';

/** Names of the numbers that upgrades change, made once: _shoot runs twelve times a second. */
const KEYS = Object.fromEntries(ALL.map((id) => [id, Object.fromEntries(['damage', 'magSize', 'reserve', 'rate', 'recoil', 'adsTime', 'draw', 'range'].map((k) => [k, `weapon.${id}.${k}`]))]));
/** The store guns' own sounds; src/audio plays the service guns' from the events. */
const SOUND = {
  riveter: { fire: 'riveter_fire', mag_out: 'riveter_mag_out', mag_in: 'riveter_mag_in', bolt: ['riveter_mag_in', { rate: 1.5, volume: 0.7 }] }, ladle: { on: 'ladle_start', loop: 'ladle_loop', off: 'ladle_stop', mag_out: 'ladle_tank_out', mag_in: 'ladle_tank_in' },
  notice: { fire: 'notice_fire', cock: 'notice_hammer', open: 'notice_open', load: 'notice_load', close: 'notice_close' }, splicer: { on: 'splicer_start', loop: 'splicer_loop', off: 'splicer_stop', mag_out: 'splicer_cell_out', mag_in: 'splicer_cell_in' },
};

const SLOT_KEY = ['weapon1', 'weapon2', 'weapon3'];
const _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion(), _d = new Vector3(), _r = new Vector3(), _u = new Vector3(), _p = new Vector3(), _v = new Vector3(), _k = new Vector3(), UP = new Vector3(0, 1, 0);

export class Arsenal {
  constructor(ctx) {
    this.ctx = ctx; this.slots = {}; /** gun ids by key: 1, 2, 3 */ this.keys = ORDER; for (const id of ALL) this.slots[id] = { /** Magazine size and reserve limit with the upgrades held. */ get size() { return mod(ctx, KEYS[id].magSize, WEAPONS[id].magSize); }, get maxReserve() { return Math.round(mod(ctx, 'weapon.reserve', mod(ctx, KEYS[id].reserve, WEAPONS[id].maxReserve))); }, id, def: WEAPONS[id], owned: false, mag: 0, reserve: 0, /** bolt held open or chamber empty: the next reload must work the bolt */ open: false, /** magazine is out of the gun */ out: false };
    /** Replaced by the view model: writes the muzzle in world space. */ this.muzzle = (out) => out.copy(ctx.player.eyePos).addScaledVector(ctx.player.forward, 0.5); this.viewMuzzle = null; this.viewEject = null; this.onShot = null; this.onMelee = null; /** rivets, slag, arcs */ this.special = new Specials(ctx, this);
    this.reset();
  }
  get slot() { return this.slots[this.id]; } get def() { return WEAPONS[this.id]; }
  /** Doing something that keeps the trigger from working. */ get busy() { return !!this.action && this.action.kind !== 'inspect' && !(this.action.kind === 'cycle' && this.def.mode !== 'pump' && this.def.mode !== 'charge'); }
  get reloading() { return this.action?.kind === 'reload'; }

  /** A number of this gun with the upgrades and attachments. */ num(key, base) { return mod(this.ctx, KEYS[this.id][key], base); }

  reset() {
    this._stopStream(); this.special.reset(); this.keys = ORDER; for (const s of Object.values(this.slots)) { s.owned = ORDER.includes(s.id); s.mag = s.def.magSize; s.reserve = s.def.reserve; s.open = s.out = false; } this.hammerT = 0; this.unit = 0;
    this.id = 'kestrel'; this.last = 'anvil'; this.grenades = GRENADE.max; this.action = { kind: 'draw', t: 0, dur: 0.5 }; this.cool = 0; this.ads = 0; this.adsK = 0; this.adsWant = false; this.sprintW = 0; this.bloom = 0; this.shots = 0; this.sinceShot = 9; this.charge = 0; this.charging = false; this.chargeHold = 0; this.trigger = false; this.fireBuf = 0; this.holdR = 0; this.total = 0; this.dryT = 0; this.emptyT = 0; this.meleeCd = 0; this.enabled = false;
  }

  // ── owning things
  /** Ids carried, in the order of their keys. */ get carried() { return this.keys.filter((id) => this.slots[id].owned); }
  _fill(s) { s.mag = s.size; s.reserve = s.maxReserve; s.open = s.out = false; }
  /** One more gun, loaded. False when it is carried already or there is no hand free. equip also takes it in hand. */
  give(id, { equip = false } = {}) {
    const s = this.slots[id]; if (!s) return false; let got = false;
    if (!s.owned && this.carried.length < CARRY) { got = s.owned = true; if (this.keys.includes(id)) { s.mag = s.size; s.reserve = Math.max(s.reserve, s.def.magSize * 2); } else { this.keys = [...this.carried, id]; this._fill(s); } s.open = s.out = false; } if (equip && s.owned) this.select(id); return got;
  }
  /** The campaign's way: some of the service guns, each on its own key, ammunition untouched. */
  loadout(ids) { this.keys = ORDER; for (const id of ALL) this.slots[id].owned = ORDER.includes(id) && ids.includes(id); if (!this.slot.owned) this._hold(ids[0]); }
  /** Carry exactly these, in this order, with full ammunition (Night Shift). */
  setLoadout(ids) { const l = [...new Set(ids)].filter((id) => this.slots[id]).slice(0, CARRY); if (!l.length) return false; this.keys = l; for (const id of ALL) { const s = this.slots[id]; if ((s.owned = l.includes(id))) this._fill(s); } this._hold(l[0]); this.last = l[1] ?? l[0]; return true; }
  _hold(id) { this._interrupt(); this.next = null; this.id = id; this.bloom = this.ads = this.adsK = 0; this.action = this._draw(); }
  _draw() { return { kind: 'draw', t: 0, dur: this.num('draw', 1) * this.def.draw }; }
  /** amount: rounds for one weapon; for 'all' the number of magazines for each. Returns rounds actually taken. */
  addAmmo(id = 'all', amount = 1) { let got = 0; for (const w of id === 'all' ? this.carried : [id]) { const s = this.slots[w]; if (!s?.owned) continue; const n = Math.min(s.maxReserve - s.reserve, Math.round(id === 'all' ? amount * s.def.magSize : amount)); if (n > 0) { s.reserve += n; got += n; } } return got; }
  /** Room for more rounds. */ get needsRounds() { return ALL.some((id) => this.slots[id].owned && this.slots[id].reserve < this.slots[id].maxReserve); }
  /** Room for a grenade or a whole magazine. */ get needsMagazine() { return this.grenades < this.maxGrenades || ALL.some((id) => { const s = this.slots[id]; return s.owned && s.maxReserve - s.reserve >= s.def.magSize; }); }
  get maxGrenades() { return mod(this.ctx, 'grenade.max', GRENADE.max); }
  /** The upgrades held have changed: nothing may be over its limit. */ refit() { for (const s of Object.values(this.slots)) { if (s.mag > s.size) s.mag = s.size; if (s.reserve > s.maxReserve) s.reserve = s.maxReserve; } this.grenades = Math.min(this.grenades, this.maxGrenades); }

  // ── switching
  select(id) {
    const s = this.slots[id]; if (!s?.owned || (id === this.id && this.action?.kind !== 'holster') || this.next === id) return false; if (this.action?.kind === 'holster') { this.next = id; return true; }
    this._interrupt(); this.next = id; this.action = { kind: 'holster', t: 0, dur: this.num('draw', 1) * this.def.holster }; return true;
  }
  cycleWeapon(dir) { const K = this.carried; if (K.length < 2) return false; return this.select(K[(K.indexOf(this.next ?? this.id) + dir + K.length) % K.length]); }
  _interrupt() { const a = this.action; if (a?.kind === 'reload') this.ctx.events.emit('weapon:reload', { weapon: this.id, stage: 'cancel' }); this.action = null; this._uncharge(); this._stopStream(); this.sinceCancel = 0; }

  // ── one tick
  update(dt) {
    const { ctx } = this, I = ctx.input, P = ctx.player, st = ctx.game.state, on = (this.enabled = P.alive && !P.mounted && !ctx.game.cinematic && st === 'playing' && !this.hidden && !P.tumbling); if (dt <= 0) return; this.special.update(dt);
    const D = this.def, S = this.slot; this.cool -= dt; this.sinceShot += dt; this.fireBuf -= dt; this.dryT -= dt; this.meleeCd -= dt; this.sprintW = clamp01(this.sprintW + (P.sprinting ? dt / 0.24 : -dt / D.sprintOut));
    const sp = D.spread, adsNow = this.adsK > 0.5; this.bloom = Math.max(0, this.bloom - sp.recover * dt * (this.sinceShot > 0.09 ? 1 : 0.12)); if (this.sinceShot > 0.28) this.shots = 0;
    this.trigger = on && I.down('fire'); if (on && I.pressed('fire')) this.fireBuf = 0.16;

    if (on) {
      for (let i = 0; i < CARRY; i++) if (I.pressed(SLOT_KEY[i]) && this.keys[i]) this.select(this.keys[i]); if (I.wheel) this.cycleWeapon(I.wheel > 0 ? 1 : -1); if (I.pressed('swap') && !(this.last !== this.id && this.slots[this.last].owned && this.select(this.last))) this.cycleWeapon(1);
      if (I.pressed('melee') && this.meleeCd <= 0 && this.action?.kind !== 'melee' && this.action?.kind !== 'grenade' && !P.mantling) this._melee(); if (I.pressed('grenade') && this.grenades > 0 && !P.mantling && !['grenade', 'melee', 'holster', 'draw'].includes(this.action?.kind)) this._grenade();
      if (I.pressed('reload')) { if (this.id === 'riveter' && !this.canReload) this._detonate(); this.reload(); } this.holdR = I.down('reload') ? this.holdR + dt : 0; if (this.holdR > INSPECT.hold && !this.action && !this.canReload) { this.action = { kind: 'inspect', t: 0, dur: INSPECT.dur }; this.holdR = -99; }
    } else if (this.charging) this._uncharge();

    // Aim down sights
    const k = this.action?.kind, free = !k || k === 'cycle' || k === 'inspect' || (k === 'draw' && this.action.t > this.action.dur * 0.55), want = on && I.down('ads') && free && !P.mantling && !P.dashing; if (want && k === 'inspect') this.action = null;
    if (want !== this.adsWant) { this.adsWant = want; ctx.events.emit('weapon:ads', { on: want, weapon: this.id }); } this.ads = approach(this.ads, want && this.sprintW < 0.5 ? 1 : 0, dt / (this.num('adsTime', D.ads.time) * (want ? 1 : 0.85))); this.adsK = ease.inOutQuad(this.ads);

    this._act(dt); if (on && !this.action && S.open && S.mag > 0 && D.cycle && this.id === S.id) this.action = { kind: 'cycle', t: 0, dur: D.cycle.dur }; this._fire(dt, on); if (this.hammerT > 0 && (this.hammerT -= dt) <= 0) { this._sound('cock'); this.cocked = 0; } this.cocked = (this.cocked ?? 9) + dt;
    if (!this.trigger) this.emptyT = S.mag === 0 ? this.emptyT + dt : 0; if (on && S.mag === 0 && !this.action && this.emptyT > 0.22 && this.canReload) this.reload();
    this.adsMode = adsNow;
  }

  // ── timed actions
  _act(dt) {
    const a = this.action; if (!a) return; const { ctx } = this, S = this.slot, D = this.def, was = a.t, R = D.reload, hit = (t) => was < t && a.t >= t; a.t += a.kind === 'reload' ? dt / mod(ctx, 'weapon.reload', 1) : dt;
    switch (a.kind) {
      case 'holster': if (a.t >= a.dur) { const from = this.id; this.last = from; this.id = this.next; this.next = null; this.action = this._draw(); this.bloom = 0; this.cool = 0; this.ads = 0; this.adsK = 0; ctx.events.emit('weapon:switch', { from, to: this.id }); } break;
      case 'draw': if (a.t >= a.dur) this.action = null; break;
      case 'inspect': if (a.t >= a.dur || this.trigger) this.action = null; break;
      case 'cycle': if (hit(D.cycle.back)) ctx.events.emit('weapon:reload', { weapon: this.id, stage: 'bolt', cycle: true }), D.mode === 'pump' && this._casing(1); if (hit(D.cycle.fwd)) S.open = false; if (a.t >= a.dur) this.action = null; break;
      case 'melee': if (hit(MELEE.hit)) this._strike(); if (a.t >= a.dur) { this.action = null; this.meleeCd = MELEE.cooldown; } break;
      case 'grenade': if (hit(GRENADE.release)) this._throw(); if (a.t >= a.dur) this.action = null; break;
      case 'reload': D.mode === 'pump' ? this._shells(a, hit, S, R) : this._magazine(a, hit, S, D); break;
    }
  }
  _emitReload(stage) { stage = this.def.reload.stages?.[stage] ?? stage; this.ctx.events.emit('weapon:reload', { weapon: this.id, stage }); this._sound(stage); }
  _sound(key, o) { const n = SOUND[this.id]?.[key]; return n ? (Array.isArray(n) ? this.ctx.audio?.play?.(n[0], { ...n[1], ...o }) : this.ctx.audio?.play?.(n, o)) : null; }
  /** Brass leaves the gun now. */ _casing(n) { if (n > 0) this.ctx.events.emit('weapon:casing', { weapon: this.id, viewEject: this.viewEject, n }); }
  /** Set off every planted rivet. */ _detonate() { if (!this.special.detonate()) return false; this.detT = 0; return true; }

  // ── reloading
  get canReload() { const S = this.slot; return (S.reserve > 0 && S.mag < S.size) || (S.mag > 0 && S.open); }
  reload() {
    const S = this.slot, D = this.def, k = this.action?.kind; if ((k && k !== 'inspect' && k !== 'cycle') || !this.canReload || this.charging) return false; this._stopStream(); if (this.id === 'riveter') this._detonate(); if (k === 'cycle' && this.action.t < D.cycle.fwd) return false;
    if (D.mode === 'pump') this.action = { kind: 'reload', t: 0, dur: 99, phase: 'start', phaseT: 0, empty: S.mag === 0, stop: false }; else { const empty = S.mag === 0 || S.open, r = empty ? D.reload.empty : D.reload.tac; /* a cancelled reload resumes where it was */ const from = S.out ? r.out : S.open && S.mag > 0 && r.bolt ? r.in + 0.12 : 0; this.action = { kind: 'reload', t: from, from, dur: r.dur, empty, r }; }
    this.adsWant && this.ctx.events.emit('weapon:ads', { on: false, weapon: this.id }); this.adsWant = false; this._emitReload('start'); return true;
  }
  _magazine(a, hit, S, D) {
    const r = a.r; if (r.open && hit(r.open)) { S.open = true; this._emitReload('open'); } if (hit(r.out)) { if (D.mode === 'revolver') this._casing(S.size - S.mag); S.reserve += S.mag; S.mag = 0; S.out = true; this._emitReload('mag_out'); }
    if (hit(r.in)) { const n = Math.min(S.size, S.reserve); S.mag = n; S.reserve -= n; S.out = false; if (a.empty) S.open = true; this._emitReload('mag_in'); }
    if (r.bolt && hit(r.bolt)) { S.open = false; this._emitReload('bolt'); } if (a.t >= a.dur) { this.action = null; this._emitReload('done'); }
  }
  /** Shell by shell: start, then one shell at a time, then a pump if the chamber was empty. Firing stops it after the current shell. */
  _shells(a, hit, S, R) {
    const p = a.t - a.phaseT; if (this.fireBuf > 0 && S.mag > 0) a.stop = true; const next = (phase) => { a.phase = phase; a.phaseT = a.t; a.seated = false; };
    if (a.phase === 'start') { if (p >= R.start) next('shell'); }
    else if (a.phase === 'shell') { if (!a.seated && p >= R.seat) { a.seated = true; const n = Math.min(Math.round(mod(this.ctx, 'anvil.shells', 1)), S.size - S.mag, S.reserve); S.mag += n; S.reserve -= n; this._emitReload('shell'); } if (p >= R.shell) { if (S.mag < S.size && S.reserve > 0 && !a.stop) next('shell'); else next(a.empty ? 'pump' : 'end'); } }
    else if (a.phase === 'pump') { if (!a.seated && p >= this.def.cycle.back) { a.seated = true; S.open = false; this._emitReload('bolt'); } if (p >= R.pump) { this.action = null; this._emitReload('done'); } }
    else if (p >= R.end) { this.action = null; this._emitReload('done'); }
    a.p = a.t - a.phaseT;
  }

  /** Fill the magazine at once, without the hands (an upgrade of the run mode). Returns true if anything was loaded. */
  quickReload() {
    const S = this.slot, k = this.action?.kind; if (this.charging || !this.canReload || (k && k !== 'reload' && k !== 'inspect' && k !== 'cycle')) return false; if (k !== 'reload') this._emitReload('start'); this.action = null;
    const n = Math.min(S.size - S.mag, S.reserve); S.mag += n; S.reserve -= n; S.out = S.open = false; this._emitReload(this.def.mode === 'pump' ? 'shell' : 'mag_in'); if (this.id === 'riveter') this._detonate(); this._emitReload('done'); return true;
  }

  // ── trigger
  _fire(dt, on) {
    const { ctx } = this, D = this.def, S = this.slot, k = this.action?.kind; if (k === 'inspect' && this.trigger) this.action = null;
    const ready = on && (!this.action || (k === 'draw' && this.action.t > this.action.dur * 0.8)) && this.sprintW < 0.35 && !ctx.player.mantling && !ctx.player.dashing;
    if (D.mode === 'charge') return this._chargeUp(dt, on, ready); if (D.stream) return this._stream(dt, ready);
    if (!ready) { if (this.cool < 0) this.cool = 0; return; }
    if (S.open && S.mag > 0) { if (this.fireBuf > 0) this.reload(); return; } // bolt still locked back
    if (S.mag <= 0) { if (this.trigger && this.fireBuf > 0) { this.fireBuf = 0; if (this.dryT <= 0) { this.dryT = 0.25; ctx.events.emit('weapon:dry', { weapon: this.id }); } if (this.canReload) this.reload(); } if (this.cool < 0) this.cool = 0; return; }
    if (D.mode === 'auto') { if (!this.trigger && this.fireBuf <= 0) { if (this.cool < 0) this.cool = 0; return; } let n = 0; while (this.cool <= 0 && S.mag > 0 && n++ < 4) { const rate = this.tail ? mod(ctx, 'kestrel.tailRate', 1) : 1; this._shoot(); this.cool += 60 / (this.num('rate', D.rpm) * rate); } this.fireBuf = 0; }
    else if (D.mode === 'revolver') { if (this.cool < 0) this.cool = 0; const aimed = this.adsK > 0.5; if (this.cool > 0 || !(this.fireBuf > 0 || (this.trigger && !aimed))) return; this.fireBuf = 0; this._shoot(); this.cool = 60 / (aimed ? this.num('rate', D.rpm) : mod(ctx, 'notice.fan', this.num('rate', D.rpm) * (D.fan.rpm / D.rpm))); this.hammerT = aimed && S.mag > 0 ? Math.min(D.hammer, this.cool * 0.6) : 0; }
    else { if (this.cool < 0) this.cool = 0; if (this.fireBuf > 0 && this.cool <= 0) { this.fireBuf = 0; this._shoot(); this.cool = 60 / this.num('rate', D.rpm); S.open = true; this.action = { kind: 'cycle', t: 0, dur: D.cycle.dur }; } }
  }
  /** In the last third of the carbine's magazine. */ get tail() { const S = this.slot; return this.id === 'kestrel' && S.mag <= S.size / 3; }
  /** Coil rifle: hold to charge, release to fire. A quick tap keeps charging by itself and fires when full. */
  _chargeUp(dt, on, ready) {
    const { ctx } = this, D = this.def, S = this.slot; if (this.cool < 0) this.cool = 0;
    if (!this.charging) {
      if (!ready || this.cool > 0 || this.fireBuf <= 0) return; if (S.mag <= 0) { this.fireBuf = 0; if (this.dryT <= 0) { this.dryT = 0.3; ctx.events.emit('weapon:dry', { weapon: this.id }); } if (this.canReload) this.reload(); return; }
      this.fireBuf = 0; this.charging = true; this.charge = 0; this.chargeHold = 0; this.chargeSound = ctx.audio?.play?.('longbow_charge', { volume: 0.9 }); ctx.events.emit('weapon:charge', { weapon: this.id, charge: 0, ready: false }); return;
    }
    if (!ready) return this._uncharge(); const was = this.charge; this.charge = clamp01(this.charge + dt / mod(ctx, 'longbow.charge', D.charge)); if (was < 1 && this.charge >= 1) ctx.events.emit('weapon:charge', { weapon: this.id, charge: 1, ready: true });
    if (this.charge >= 1) { this.chargeHold += dt; if (!this.trigger) { this.charging = false; this.chargeSound?.stop?.(0.04); this._shoot(); this.charge = 0; this.cool = 60 / this.num('rate', D.rpm); if (S.mag > 0) { S.open = true; this.action = { kind: 'cycle', t: 0, dur: D.cycle.dur }; } else S.open = true; } else if (this.chargeHold > D.hold) this._uncharge(); }
  }
  /** Slag and arc: on for as long as fire is held and there is something in the tank. */
  _stream(dt, ready) {
    const { ctx } = this, D = this.def, S = this.slot; if (this.cool < 0 && !this.streaming) this.cool = 0;
    if (S.mag <= 0) { this._stopStream(); if (ready && this.trigger && this.fireBuf > 0) { this.fireBuf = 0; if (this.dryT <= 0) { this.dryT = 0.25; ctx.events.emit('weapon:dry', { weapon: this.id }); } if (this.canReload) this.reload(); } return; }
    if (S.open && ready && this.fireBuf > 0) { this.reload(); return; }
    if (!ready || !this.trigger) return this._stopStream(); this.fireBuf = 0;
    if (!this.streaming) { this.streaming = true; this.streamT = 0; this._sound('on'); this.loop = this._sound('loop', { loop: true }); ctx.events.emit('weapon:stream', { weapon: this.id, on: true }); this.cool = 0.06; this.special.begin(D); } this.streamT += dt;
    this.special.aim(dt, D); if (this.cool <= 0) { this._unit(D, S); this.cool += 60 / this.num('rate', D.rpm); if (S.mag <= 0) this._stopStream(); }
  }
  _stopStream() { if (!this.streaming) return; this.streaming = false; this.loop?.stop?.(0.08); this.loop = null; this._sound('off'); this.special.end(); this.ctx.events.emit('weapon:stream', { weapon: this.id, on: false }); }
  /** One unit of ammunition of a stream. */
  _unit(D, S) {
    const { ctx } = this, P = ctx.player, dir = this.aim(_v).clone(), R = D.recoil, k = this.num('recoil', 1), ads = this.adsK > 0.5; this.unit += D.mode === 'beam' ? mod(ctx, 'splicer.drain', 1) : 1; while (this.unit >= 1 && S.mag > 0) { this.unit--; S.mag--; } this.total++; this.shots++; this.sinceShot = 0;
    ctx.events.emit('weapon:fire', { weapon: D.id, origin: P.eyePos.clone(), dir, muzzle: this.muzzle(_p).clone(), viewMuzzle: this.viewMuzzle, viewEject: this.viewEject, team: TEAM.PLAYER, ads, shot: this.shots, last: S.mag === 0, stream: true });
    this.special.unit(D, dir, this.damageNow(D)); P.addRecoil?.(R.up * k * DEG, (Math.random() - 0.5) * R.side * k * DEG); this.onShot?.(D, ads, k);
  }
  /** Damage of one round with everything held. */ damageNow(D) { return mod(this.ctx, 'weapon.damage', mod(this.ctx, KEYS[D.id].damage, D.damage)); }
  _uncharge() { if (!this.charging) return; this.charging = false; this.charge = 0; this.chargeSound?.stop?.(0.12); this.ctx.events.emit('weapon:charge', { weapon: this.id, charge: 0, ready: false }); }

  /** Cone half-angle right now, in degrees. */
  get spreadDeg() {
    const { ctx } = this, P = ctx.player, s = this.def.spread, b = P.body, k = this.adsK, move = clamp01(this.pace / 6); let hip = s.hip + s.move * move + (b.grounded ? 0 : s.air), aim = s.ads + (b.grounded ? s.ads * move : s.air * 0.35); if (P.crouched) { hip *= 0.72; aim *= 0.7; } if (P.sliding) hip += 0.35;
    return mod(ctx, 'weapon.spread', hip + (aim - hip) * k + this.bloom);
  }
  /** Exactly where the middle of the screen points, including flinch kicks. */
  aim(out = _d) { const K = this.ctx.cameraRig.kickRot.x, P = this.ctx.player; _q.setFromEuler(_e.set(K.x, K.y, 0)); out.set(0, 0, -1).applyQuaternion(_q); _q.setFromEuler(_e.set(P.viewPitch ?? P.pitch, P.viewYaw ?? P.yaw, 0)); if (P.plate || P.turning > 0) P.plateLook(_q); return out.applyQuaternion(_q).normalize(); }
  /** Two directions across a line of sight: _r to the right and _u up, as the player stands (on a bulkhead that is not the world's up, which the line may well follow). */
  _across(dir) { _r.crossVectors(dir, _u.copy(this.ctx.player.up ?? UP)).normalize(); _u.crossVectors(_r, dir).normalize(); }
  /** How fast they go along whatever they stand on. */ get pace() { const P = this.ctx.player, v = P.body.vel; if (!P.plate) return Math.hypot(v.x, v.z); const up = v.dot(P.up); return Math.sqrt(Math.max(0, v.lengthSq() - up * up)); }

  _shoot() {
    const { ctx } = this, D = this.def, S = this.slot, P = ctx.player, rng = ctx.rng, origin = P.eyePos.clone(), dir = this.aim(_v).clone(), muz = this.muzzle(_p).clone(), ads = this.adsK > 0.5, pellets = D.id === 'anvil' ? mod(ctx, 'anvil.pellets', D.pellets) : D.pellets; let damage = this.damageNow(D); const stretch = this.num('range', 1), falloff = stretch !== 1 && D.falloff ? [D.falloff[0] * stretch, D.falloff[1] * stretch, D.falloff[2]] : D.falloff, pierce = D.pierce ? Math.round(mod(ctx, 'longbow.pierce', D.pierce)) : 0; if (this.tail) damage = mod(ctx, 'kestrel.tailDamage', damage); S.mag--; this.total++; this.shots++; this.sinceShot = 0;
    const cone = Math.tan(this.spreadDeg * DEG); this._across(dir); const turn = rng.range(0, 6.283); let killed = false, hits = 0;
    ctx.events.emit('weapon:fire', { weapon: D.id, origin, dir, muzzle: muz, viewMuzzle: this.viewMuzzle, viewEject: this.viewEject, team: TEAM.PLAYER, ads, shot: this.shots, last: S.mag === 0 }); this._sound('fire'); if (D.id === 'kestrel') this._casing(1); if (D.fan && !ads) damage *= D.fan.damage;
    for (let i = 0; i < pellets; i++) {
      let x, y; if (D.pellets > 1) { // one in the middle, eight around it, a little jitter
        const a = turn + (i * Math.PI) / 4 + (i > 8 ? 0.39 : 0) /* extra pellets go between the others */, r = i === 0 ? rng.range(0, 0.2) : (i % 2 ? 0.55 : 0.98) + rng.range(-0.14, 0.14); x = Math.cos(a) * r * cone; y = Math.sin(a) * r * cone; } else { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * cone; x = Math.cos(a) * r; y = Math.sin(a) * r; }
      const d = dir.clone().addScaledVector(_r, x).addScaledVector(_u, y).normalize(); if (D.shell) { this.special.rivet(D, d, muz, damage); continue; } if (D.head) damage *= this._soft(origin, d, D);
      const res = ctx.combat.hitscan({ origin, dir: d, range: D.range * stretch, damage, team: TEAM.PLAYER, weapon: D.id, source: P, falloff, pierce, impulse: D.impulse, muzzle: muz, quiet: D.pellets > 1 && i % 3 !== 0 }); for (const h of res) { hits++; if (h.killed) killed = true; }
    }
    if (D.mode === 'auto' && S.mag === 0) S.open = true; if (killed && D.kill) ctx.game.hitstop?.(D.kill); else if (hits && D.pellets > 1) ctx.game.hitstop?.(14);
    // Recoil: the view climbs and comes back, the bloom widens the cone.
    const R = D.recoil, n = this.shots, gun = this.num('recoil', 1), k = gun * (ads ? R.ads : 1) * (P.crouched ? 0.85 : 1), grow = D.mode === 'auto' ? (n < 3 ? 0.7 + n * 0.12 : n > 12 ? 0.72 : 1.05) : 1; P.addRecoil?.(R.up * grow * k * rng.range(0.88, 1.12) * DEG, (D.mode === 'auto' ? Math.sin(n * 0.62 + 0.6) * R.side * 0.8 + rng.range(-0.5, 0.5) * R.side : rng.range(-1, 1) * R.side) * k * DEG);
    this.bloom = Math.min(ads ? D.spread.maxAds : D.fan ? mod(ctx, 'notice.fanSpread', D.fan.spread) : D.spread.max, this.bloom + (ads ? D.spread.bloomAds : D.spread.bloom)); ctx.cameraRig.kick(0, 0, rng.range(-1, 1) * R.roll * 0.35 * DEG * 13 * (ctx.settings.shake ?? 1)); if (R.shake > 0.1) ctx.cameraRig.shake(R.shake * (ads ? 0.6 : 1)); this.onShot?.(D, ads, gun);
  }
  /** The revolver's bonus when this shot is about to land on a head or a core. */
  _soft(o, d, D) { const h = this.ctx.combat.raycastTargets(o, d, D.range, { team: TEAM.PLAYER }); return h && (h.zone === 'head' || h.zone === 'core') ? mod(this.ctx, 'notice.head', D.head) : 1; }

  // ── melee
  _melee() { this._interrupt(); this.action = { kind: 'melee', t: 0, dur: MELEE.dur }; const t = this._meleeTarget(MELEE.range + 1.3), P = this.ctx.player; if (t && t.distance > 1.3 && P.body.grounded) { _k.copy(P.forward); if (P.plate) { /* down at somebody on the deck below a wall there is nothing to run at: they would only slip past them */ _k.addScaledVector(P.up, -_k.dot(P.up)); if (_k.lengthSq() < 0.7) _k.set(0, 0, 0); } else _k.y = 0; P.body.vel.addScaledVector(_k, MELEE.lunge); } this.onMelee?.(); }
  /** Nearest enemy in a cone in front of the player. */
  _meleeTarget(range) {
    const { ctx } = this, P = ctx.player, f = this.aim(_v); let best = null; const rays = [[0, 0], [0.2, 0], [-0.2, 0], [0, -0.22], [0.36, -0.1], [-0.36, -0.1], [0, 0.18]]; this._across(f);
    for (const [x, y] of rays) { _k.copy(f).addScaledVector(_r, x).addScaledVector(_u, y).normalize(); const h = ctx.combat.raycastTargets(P.eyePos, _k, range, { team: TEAM.PLAYER }); if (h && (!best || h.distance < best.distance)) { best = h; best.dir = _k.clone(); } }
    if (best && !ctx.physics.clearLine(P.eyePos, best.point)) return null; return best;
  }
  _strike() {
    const { ctx } = this, h = this._meleeTarget(MELEE.range); let hit = false;
    if (h) { hit = true; const r = ctx.combat.damage(h.target, { amount: mod(ctx, 'melee.damage', MELEE.damage) * Math.min(h.mult, 1.5), point: h.point, normal: h.normal, dir: h.dir, zone: h.zone, hitbox: h.hitbox, weapon: 'melee', team: TEAM.PLAYER, source: ctx.player, type: 'melee', distance: h.distance, impulse: 6 }); ctx.events.emit('impact', { point: h.point, normal: h.normal, dir: h.dir, surface: r.blocked ? 'shield' : h.surface, team: TEAM.PLAYER, weapon: 'melee', platform: h.target.platform ?? null, node: h.hitbox.node, target: h.target, zone: h.zone }); ctx.game.hitstop?.(r.killed ? 60 : 38); ctx.cameraRig.shake(0.16); }
    else { const w = ctx.physics.raycast(ctx.player.eyePos, this.aim(_v), 1.7, { visual: true }); if (w) { hit = true; ctx.events.emit('impact', { point: w.point, normal: w.normal, dir: _v.clone(), surface: w.surface, team: TEAM.PLAYER, weapon: 'melee', platform: w.platform, node: null, target: null }); ctx.cameraRig.shake(0.1); } }
    ctx.events.emit('weapon:melee', { hit, target: h?.target ?? null });
  }

  // ── grenades
  _grenade() { this._interrupt(); this.action = { kind: 'grenade', t: 0, dur: GRENADE.dur }; }
  _throw() {
    const { ctx } = this, P = ctx.player, G = GRENADE; if (this.grenades <= 0) return; this.grenades--; const f = this.aim(_v), pos = P.eyePos.clone().addScaledVector(f, 0.45); this._across(f); pos.addScaledVector(_r, -0.14).addScaledVector(P.up ?? UP, -0.06); if (!ctx.physics.clearLine(P.eyePos, pos)) pos.copy(P.eyePos);
    const vel = f.clone().multiplyScalar(G.speed); vel.y += G.lift; P.target?.velocity ? vel.addScaledVector(P.target.velocity(_k), 0.8) : vel.add(P.body.vel);
    ctx.combat.spawnProjectile({ kind: 'grenade', pos, vel, team: TEAM.PLAYER, damage: 0, radius: 0.07, gravity: G.gravity, bounce: G.bounce, fuse: G.fuse, life: G.fuse + 1, source: P, splash: { radius: mod(ctx, 'grenade.radius', G.radius), damage: mod(ctx, 'grenade.damage', G.damage), kind: 'grenade', selfDamage: G.self, impulse: 10 } }); ctx.events.emit('grenade:throw', { pos: pos.clone(), vel: vel.clone() });
  }
}
