// Everything around the centre of the screen: crosshairs per weapon, hitmarkers, damage arcs, warnings, turret sights.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, lerp } from '../core/math.js';
import { arcPath, coneRadius, crescent, hitFrom, turnTo } from './geometry.js'; import { setText, svg, toggle } from './dom.js'; import { RoadSign } from './roadsign.js'; import { DropSign } from './dropsign.js'; import { RoofWarning } from './pitsign.js'; import { ValveSign } from './valvesign.js'; import { PaddleSign } from './paddlesign.js'; import { PlateSign } from './platesign.js'; import { VoltSign } from './voltsign.js'; import { RainSign } from './rainsign.js'; import { CoilSign } from './coilsign.js';

const DEG = 180 / Math.PI, _v = new Vector3(), _w = new Vector3();
/** A line with a dark edge, readable on white salt and on black smoke. */
const line = (d, w = 2, cls = '') => svg('g', cls ? { class: cls } : null, svg('path.o', { d, 'stroke-width': w + 2.6 }), svg('path.l', { d, 'stroke-width': w }));
const dot = (r = 1.7) => svg('circle.f', { r });
/** Pictures for the warning badges, drawn around the origin. */
const ICON = { grenade: 'M-6.5 -4.500H6V7.500a4 4 0 0 1-4 4H-2.500a4 4 0 0 1-4-4ZM-4.500 -11H8V-8H3.500V-6H-4.500Z', missile: 'M0 -13C4 -9 4.500 -5 4.500 0V6L9 11H4.500L3 8H-3L-4.500 11H-9L-4.500 6V0C-4.500 -5 -4 -9 0 -13Z', alert: 'M-2.600 -11H2.600L1.800 3H-1.800ZM-2.400 6H2.400V10.500H-2.400Z' };
const show = (n, on) => { if (n._on !== on) { n._on = on; n.style.display = on ? '' : 'none'; } };
const attr = (n, k, v) => { if (n[`_a${k}`] !== v) { n[`_a${k}`] = v; n.setAttribute(k, v); } };

export class Reticle {
  constructor(ctx) {
    this.ctx = ctx; this.gap = 10; this.hits = 0; this.hit = null; this.t = 0; this.hotT = 0; const root = (this.el = svg('svg.ret', { viewBox: '-500 -500 1000 1000', 'aria-hidden': 'true' }));
    const tick = (a, d) => svg('g', { transform: `rotate(${a})` }, line(d, 2.4)); this.cross = svg('g.cross'); this.styles = {};
    // Carbine: four ticks and a dot. Shotgun: a broken ring the size of the pattern. Coil rifle: fine hairs and a charge ring.
    { const g = (this.styles.kestrel = svg('g')); this.kt = [0, 90, 180, 270].map((a) => { const t = tick(a, 'M0 0V-10'); g.append(t); return t; }); g.append(dot(2)); }
    { const g = (this.styles.anvil = svg('g')); this.ar = [0, 90, 180, 270].map((a) => { const t = svg('g', { transform: `rotate(${a})` }, svg('path.o', { 'stroke-width': 4.6 }), svg('path.l', { 'stroke-width': 2 })); g.append(t); return t; }); g.append(dot(1.6)); }
    { const g = (this.styles.longbow = svg('g')); g.append(line('M0 -34V-12M0 34V12M-34 0H-12M34 0H12', 1.5), line('M-9 24H9M-6 33H6', 1.2), dot(1.4)); this.lb = line('', 3, 'heat'); g.append(this.lb); }
    /* Slag thrower and splicer: a mouth to keep on the target, nothing to be exact about. */ { const g = (this.styles.stream = svg('g')); g.append(line('M-17 -13C-25 -5 -25 5 -17 13M17 -13C25 -5 25 5 17 13', 2.2), dot(1.8)); }
    { const g = (this.styles.battery = svg('g')); g.append(line('M-46 -26H-58V26H-46M46 -26H58V26H46', 2.4), line('M0 -20V-9M0 20V9M-20 0H-9M20 0H9', 1.6), dot(1.6)); this.bh = [line('', 4, 'heat'), line('', 4, 'heat')]; g.append(...this.bh); }
    { const g = (this.styles.harpoon = svg('g')); g.append(line(arcPath(34, -0.9, 0.9) + arcPath(34, Math.PI - 0.9, Math.PI + 0.9), 2.2), line('M0 -26V-10M0 26V10M-44 0H-12M44 0H12', 1.6), dot(1.8)); this.hp = line('', 3.4, 'heat'); g.append(this.hp); }
    { const g = (this.styles.lance = svg('g')); g.append(line(arcPath(62, 0.12, 1.45) + arcPath(62, 1.69, 3.02) + arcPath(62, 3.26, 4.59) + arcPath(62, 4.83, 6.16), 1.6), line('M0 -40V-14M0 40V14M-40 0H-14M40 0H14', 1.6), dot(2)); this.ln = line('', 5, 'heat'); g.append(this.ln); }
    { const g = (this.styles.none = svg('g')); g.append(dot(1.6)); }
    for (const k in this.styles) { show(this.styles[k], false); this.cross.append(this.styles[k]); }
    this.hm = svg('g.hm', ...[45, 135, 225, 315].map((a) => svg('g', { transform: `rotate(${a})` }, svg('path.o', { 'stroke-width': 5 }), svg('path.l', { 'stroke-width': 2.4 })))); this.hb = svg('g.hb', line('M-17 -11V11M17 -11V11', 2.6)); show(this.hm, false); show(this.hb, false);
    this.cue = svg('g.cue', { transform: 'translate(0 74)' }, svg('text')); this.cueText = this.cue.firstChild;
    this.arcs = Array.from({ length: 6 }, () => { const p = svg('path', { d: crescent(212, 11, 0.44), fill: '#ff4a26', stroke: 'rgba(17,15,12,.45)', 'stroke-width': 1.2 }); show(p, false); return { p, dir: new Vector3(), /** Not flattened: whoever steps onto a wall meanwhile has another idea of flat. */ raw: new Vector3(), t: 0, k: 0 }; });
    this.warns = Array.from({ length: 6 }, () => { const icon = svg('path.w'), badge = svg('g', svg('circle.disc', { r: 22 }), icon), g = svg('g.warn', svg('path.w', { d: 'M0 -301L15 -279H-15Z' }), badge); show(g, false); return { g, badge, icon }; }); this.threats = [];
    root.append(...this.arcs.map((a) => a.p), ...this.warns.map((w) => w.g), this.cross, this.hm, this.hb, this.cue); this.road = new RoadSign(ctx, root); this.drop = new DropSign(ctx, root); this.roof = new RoofWarning(ctx, root); this.valve = new ValveSign(ctx, root); this.paddle = new PaddleSign(ctx, root); this.plate = new PlateSign(ctx, root); this.volt = new VoltSign(ctx, root); this.rain = new RainSign(ctx, root); this.coil = new CoilSign(ctx, root); /** What the crosshair is on, as raycastTargets() found it, or null. */ this.on = null; this._listen();
  }
  _listen() {
    const e = this.ctx.events, mine = (p) => p.team === 'player' && p.target?.team !== 'player';
    e.on('hit', (p) => { if (!mine(p) || p.amount <= 0 && !p.blocked) return; this.mark(p.killed ? 'kill' : p.blocked ? 'blocked' : p.zone === 'head' || p.zone === 'core' || p.zone === 'joint' ? 'crit' : 'hit'); });
    e.on('player:damage', ({ amount, info }) => this.hurt(amount, info)); e.on('enemy:telegraph', ({ enemy, time }) => this.threat(enemy, time ?? 1)); e.on('reset', () => this.clear()); e.on('boss:attack', (p) => { if (p.stage === 'telegraph' && p.pos) this.threat({ point: p.pos.clone() }, p.time ?? 1.2); }); e.on('auditor:attack', (p) => { if (p.stage === 'telegraph' && p.pos) this.threat({ point: p.pos.clone() }, p.time ?? 1.2); }); for (const n of ['dispatch:attack', 'paymaster:attack', 'chairman:attack', 'numberone:attack', 'underwriter:attack', 'receiver:attack', 'trustee:attack', 'charge:attack', 'crown:attack', 'lift:attack']) e.on(n, (p) => { if (p.stage === 'telegraph' && p.pos) this.threat({ point: p.pos.clone() }, p.time ?? 1.2); }); /* a gun blister that has opened is about to fire */ e.on('blister:state', (p) => { if (p.state === 'open' && p.pos) this.threat({ point: p.pos.clone() }, 0.9); }); /* somebody else has opened a paddle, and the player stands in its lane */ e.on('gate:warn', (p) => { if (p.by === 'player') return; const P = this.ctx.convoy.get(p.platform), d = P?.def?.gates?.find((g) => g.id === p.gate), l = P?.toLocal(this.ctx.player.body.pos, _v), R = d?.lane.rect; if (R && l.x > R[0] && l.x < R[2] && l.z > R[1] && l.z < R[3] && l.y > d.lane.y0 - 0.4 && l.y < d.lane.y1) this.threat({ point: P.markerWorld(d.valve) }, p.time ?? 1.2); });
  }
  mark(kind) { const rank = { hit: 0, blocked: 1, crit: 2, kill: 3 }; if (this.hit && this.t - this.hit.t < 0.09 && rank[this.hit.kind] > rank[kind]) return; this.hit = { kind, t: this.t, n: ++this.hits }; }
  hurt(amount, info) { const d = hitFrom(info, this.ctx.player.eyePos, _v); if (!d) return; _w.copy(d); const { up } = this.ctx.player; if (up) d.addScaledVector(up, -d.dot(up)); else d.y = 0; if (d.lengthSq() < 1e-4) return; d.normalize(); let a = this.arcs.find((x) => x.t > 0 && x.dir.dot(d) > 0.9) ?? this.arcs.reduce((m, x) => (x.t < m.t ? x : m)); a.dir.copy(d); a.raw.copy(_w); a.t = 1.5; a.k = clamp(0.55 + amount / 40, 0.6, 1); }
  /** Warn about something that is about to hit: an enemy, or {point}. Only shown while it is out of view. */
  threat(src, seconds) { this.threats.push({ src, until: this.t + seconds + 0.15 }); if (this.threats.length > 12) this.threats.shift(); }
  clear() { this.hit = null; for (const a of this.arcs) a.t = 0; this.threats.length = 0; this.drop.clear(); this.roof.clear(); this.valve.clear(); this.paddle.clear(); this.plate.clear(); this.volt.clear(); this.rain.clear(); this.coil.clear(); this.on = null; }

  update(dt) {
    const { ctx } = this, p = ctx.player, w = ctx.weapons?.current, cam = ctx.camera; this.t += dt; const mount = p.mounted, id = mount ? mount.id : w?.id; const style = mount ? (this.styles[id] ? id : 'none') : p.swimming ? 'none' /* no gun to aim */ : id === 'ladle' || id === 'splicer' ? 'stream' : this.styles[id] ? id : 'kestrel'; for (const k in this.styles) show(this.styles[k], k === style);
    const ads = !mount && w ? (w.scoped ? 1 : typeof w.ads === 'number' ? w.ads : w.ads ? 1 : 0) : 0, busy = !mount && (p.sprinting || p.mantling || !p.alive); this.vis = damp(this.vis ?? 1, busy ? 0.25 : 1 - ads, 18, dt); attr(this.cross, 'opacity', this.vis.toFixed(2));
    // Spread arrives as a half angle in radians.
    if (style === 'kestrel' || style === 'anvil') { const r = coneRadius(w?.spread ?? 0.01, cam.fov); this.gap = damp(this.gap, clamp(r, 5, 150), 26, dt); const g = this.gap.toFixed(1); if (style === 'kestrel') { const t = `translate(0 -${g})`; for (const k of this.kt) attr(k.firstChild, 'transform', t); } else { const R = clamp(this.gap, 26, 190), d = arcPath(R, -0.42, 0.42); for (const k of this.ar) { attr(k.firstChild, 'd', d); attr(k.lastChild, 'd', d); } } }
    else if (style === 'longbow') this._ring(this.lb, 46, w?.charge ?? 0, -2.2, 2.2);
    else if (style !== 'none' && style !== 'stream') this._turret(style, mount);
    if ((this.hotT -= dt) <= 0) { this.hotT = 0.09; let hot = false; this.on = null; if (p.alive && ctx.game.state === 'playing') { const o = mount ? cam.position : p.eyePos, d = mount ? _w.set(0, 0, -1).applyQuaternion(cam.quaternion) : p.forward; const h = ctx.combat.raycastTargets(o, d, 160, { team: 'player' }); if (h && !(h.target.boss && h.zone === 'armor')) { const wall = !h.bent && ctx.physics.raycast(o, d, h.distance, {}); /* behind a bend the walls have been asked already */ hot = !wall; } if (hot) this.on = h; } toggle(this.el, 'hot', hot); }
    this._hits(); this._cue(w, mount); this._arcs(dt); this._warn(); this.road.update(dt); this.drop.update(dt); this.roof.update(dt); this.valve.update(dt); this.paddle.update(dt); this.plate.update(dt); this.volt.update(dt); this.rain.update(dt); this.coil.update(dt);
  }
  _ring(g, r, v, a, b) { v = clamp01(v); const d = v > 0.01 ? arcPath(r, a, lerp(a, b, v) - 1e-3) : ''; attr(g.firstChild, 'd', d); attr(g.lastChild, 'd', d); }
  _turret(style, m) {
    const T = this.ctx.turrets.get?.(style) ?? m; const heat = clamp01(T.heat ?? 0), charge = clamp01(T.charge ?? 0); if (style === 'battery') { for (const [i, s] of [[0, -1], [1, 1]]) { const d = heat > 0.01 ? arcPath(74, s * (Math.PI / 2 + 0.55), s * (Math.PI / 2 + 0.55 - 1.1 * heat)) : ''; attr(this.bh[i].firstChild, 'd', d); attr(this.bh[i].lastChild, 'd', d); } toggle(this.styles.battery, 'over', !!T.overheated || heat > 0.86); }
    else if (style === 'lance') { const cool = T.reload ?? 1; this._ring(this.ln, 76, charge > 0 ? charge : cool < 1 ? cool : 0, 0, Math.PI * 2 - 0.002); toggle(this.styles.lance, 'cold', !(charge > 0)); }
    else { this._ring(this.hp, 52, T.reload ?? charge, 0, Math.PI * 2 - 0.002); toggle(this.styles.harpoon, 'cold', !T.latched); }
  }
  _hits() {
    const h = this.hit; if (!h) { show(this.hm, false); show(this.hb, false); return; } const life = { hit: 0.16, blocked: 0.2, crit: 0.22, kill: 0.42 }[h.kind], u = (this.t - h.t) / life; if (u >= 1) { this.hit = null; return; } const k = 1 - (1 - u) ** 3;
    show(this.hb, h.kind === 'blocked'); show(this.hm, h.kind !== 'blocked'); if (h.kind === 'blocked') { attr(this.hb, 'transform', `scale(${(1.3 - 0.3 * k).toFixed(3)} 1)`); attr(this.hb, 'opacity', (1 - u * u).toFixed(2)); return; }
    const from = 9 + (h.kind === 'kill' ? 6 * k : 2 * k), len = { hit: 9, crit: 13, kill: 15 }[h.kind] * (1 - 0.25 * k), d = `M0 -${from.toFixed(1)}V-${(from + len).toFixed(1)}`, c = { hit: '#fffaf0', crit: '#ffb02e', kill: '#ff4a26' }[h.kind]; for (const g of this.hm.children) { attr(g.firstChild, 'd', d); attr(g.lastChild, 'd', d); if (g.lastChild._c !== c) { g.lastChild._c = c; g.lastChild.style.stroke = c; } } attr(this.hm, 'opacity', (1 - u ** 3).toFixed(2));
  }
  _cue(w, mount) {
    let t = '', red = false; if (mount) { const T = this.ctx.turrets.get?.(mount.id) ?? mount; if (mount.id === 'battery') { if (T.overheated) { t = 'OVERHEATED'; red = true; } } else if (mount.id === 'lance') t = (T.charge ?? 0) >= 1 ? 'CHARGED: LET GO' : (T.reload ?? 1) < 1 ? 'COOLING' : T.charge > 0 ? '' : 'HOLD FIRE TO CHARGE'; else if (mount.id === 'harpoon') t = T.latched ? 'HOLD FIRE TO REEL IT IN' : ''; }
    else if (w && this.ctx.player.alive) { const size = w.magSize || 1; if (w.reloading) t = ''; else if (w.mag <= 0 && !(w.reserve > 0)) { t = 'NO AMMO'; red = true; } else if (w.mag <= size * 0.25 && w.reserve > 0) { t = this.ctx.input.usingPad ? 'X  RELOAD' : 'R  RELOAD'; red = w.mag <= 0; } }
    setText(this.cueText, t); attr(this.cue, 'transform', `translate(0 ${mount ? 118 : 74})`); toggle(this.cue, 'red', red); if (t) attr(this.cue, 'opacity', (0.72 + 0.28 * Math.sin(this.t * 9)).toFixed(2));
  }
  _arcs(dt) { const p = this.ctx.player; for (const a of this.arcs) { if (a.t <= 0) { show(a.p, false); continue; } a.t -= dt; show(a.p, a.t > 0); if (a.t <= 0) continue; attr(a.p, 'transform', `rotate(${(turnTo(p, a.raw) * DEG).toFixed(1)})`); attr(a.p, 'opacity', (a.k * Math.min(1, a.t / 0.7)).toFixed(2)); } }
  /** Wedges for what the player can not see coming: telegraphs, grenades close by, missiles that are homing in. */
  _warn() {
    const { ctx } = this, p = ctx.player, list = (this._list ??= []), to = (q) => turnTo(p, _v.subVectors(q, p.eyePos)); list.length = 0; const add = (pos, text, red) => { if (list.length >= this.warns.length) return; list.push({ b: to(pos), icon: text, red }); };
    if (p.alive && ctx.game.state === 'playing') {
      for (let i = this.threats.length - 1; i >= 0; i--) { const t = this.threats[i], s = t.src; if (t.until < this.t || s.alive === false) { this.threats.splice(i, 1); continue; } const r = s.root ?? s.target?.root; const at = s.point ?? (r ? _w.setFromMatrixPosition(r.matrixWorld) : null); if (at && Math.abs(to(at)) > 0.62) add(at, 'alert', false); }
      for (const q of ctx.combat.projectiles) { if (!q.alive || q.team === 'player') continue; const d = q.pos.distanceTo(p.eyePos); if (q.kind === 'grenade' && d < (q.splash?.radius ?? 5) + 3) add(q.pos, 'grenade', true); else if ((q.kind === 'missile' || q.kind === 'rocket') && d < 45 && Math.abs(to(q.pos)) > 0.62) add(q.pos, 'missile', true); }
    }
    this.warns.forEach((w, i) => { const q = list[i]; show(w.g, !!q); if (!q) return; const a = q.b * DEG; attr(w.g, 'transform', `rotate(${a.toFixed(1)})`); attr(w.icon, 'd', ICON[q.icon]); attr(w.badge, 'transform', `translate(0 -250) rotate(${(-a).toFixed(1)}) scale(${(1.08 + 0.08 * Math.sin(this.t * 15)).toFixed(3)})`); toggle(w.g, 'red', q.red); });
  }
}
