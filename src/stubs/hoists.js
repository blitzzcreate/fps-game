// Plain working hoists for the convoy stand-in and the tests: cars run, can be ridden, dropped, held and locked, weights fly up, the paternoster goes round. No looks, no sound, no warnings.
// The real ones live in src/convoy/office/ (section 17 of docs/ARCHITECTURE.md). What matters in both: cars and weights are moved from convoy.onTick(), never from update().
import { Vector3, Object3D } from 'three'; import { LIFT } from '../world/layout.js';
const _a = new Vector3(), _b = new Vector3();

/** The endless chain of a paternoster: at(s) is the floor of the car s metres from where it starts up, in the hall's frame. Up at x, over the top, down at x + 2, back under the floor. */
export class Chain {
  constructor(d) { this.d = d; this.lo = d.y0 - LIFT.paterOver; this.h = d.y1 + LIFT.paterOver - this.lo; this.w = LIFT.paterAcross; this.length = 2 * (this.h + this.w); this.count = Math.round(this.length / LIFT.paterSpacing); }
  at(s, out = new Vector3()) { const { h, w, lo, d } = this; s = ((s % this.length) + this.length) % this.length; if (s < h) return out.set(d.x, lo + s, d.z); if ((s -= h) < w) return out.set(d.x + s, lo + h, d.z); if ((s -= w) < h) return out.set(d.x + w, lo + h - s, d.z); return out.set(d.x + w - (s - h), lo, d.z); }
}
/** Height of a weight's top for a height of its car. */
export const weightY = (d, y) => d.weightTop - (y - d.y0);

export function createHoists(ctx) {
  const C = ctx.convoy, freeCars = C.lifts.filter((v) => v.def.lift === 'car'), freeWeights = C.lifts.filter((v) => v.def.lift === 'weight'), list = [], cars = [], weights = [], active = new Set(), emit = (n, e) => ctx.events.emit(n, e);
  for (const P of C.trainCars(5)) for (const d of P.def.hoists) list.push({ id: d.id, platform: P.id, kind: d.kind, state: 'running', car: null, weight: null, def: d, P, hold: 0, locked: false, chain: d.kind === 'paternoster' ? new Chain(d) : null });
  const get = (id, h) => list.find((x) => x.platform === id && x.id === h) ?? null, player = () => ctx.player?.body, rides = (o) => player()?.platform === o.vehicle, solid = (o, on) => { o.vehicle.colliders[0].enabled = on; };
  const wreckOf = (h) => h.P.colliders.filter((c) => c.kind === 'wreck'), pit = (h, out) => h.P.toWorld(out.set(h.def.x, h.def.y0, h.def.z));
  const place = (o) => { const d = o.hoist.def; o.hoist.P.toWorld(o.weightOf ? _a.set(d.x + d.weight[0], o.y, d.z + d.weight[1]) : o.s !== undefined ? o.hoist.chain.at(o.s, _a) : _a.set(d.x, o.y, d.z), o.pos); if (o.s !== undefined) o.y = o.pos.y - o.hoist.P.position.y; };
  const bring = (h, pool, extra) => { const v = pool.shift(); if (!v) return null; const o = { id: v.id, platform: h.platform, hoist: h, pos: new Vector3(), y: h.def.y0, dir: 1, state: 'riding', vehicle: v.platform, node: null, cargo: null, t: 0, v: 0, ...extra }; place(o); C.put(v.id, o.pos.x, o.pos.y, o.pos.z, { w: h.chain ? LIFT.pater : LIFT.car }); solid(o, true); return o; };
  const plate = (car) => { const n = new Object3D(); n.position.copy(car.vehicle.marker('plate').pos); car.vehicle.object3D.add(n); car.node = n; car.target = { team: 'neutral', alive: true, root: n, platform: car.vehicle, radius: 0.5, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.25, zone: 'plate', mult: 0, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') api.release(car, 'player'); return { dealt: 0, killed: false }; } }; ctx.combat?.register(car.target); };
  const start = (h) => {
    if (h.state === 'dead') return; h.state = 'running'; h.hold = 0;
    if (h.chain) { h.cars = []; for (let i = 0; i < h.chain.count; i++) { const c = bring(h, freeCars, { s: i * LIFT.paterSpacing }); if (c) { h.cars.push(c); cars.push(c); } } h.car = h.cars[0] ?? null; return; }
    const y = h.def.stops[0]; h.car = bring(h, freeCars, { y, state: 'dwell', t: h.def.dwell, stop: 0, wreck: null }); h.weight = bring(h, freeWeights, { y: weightY(h.def, y), weightOf: true }); if (h.car) { cars.push(h.car); plate(h.car); } if (h.weight) weights.push(h.weight);
  };
  const take = (o, from, pool) => { const v = C.vehicle(o.id); from.splice(from.indexOf(o), 1); if (o.target) ctx.combat?.unregister(o.target); o.node?.removeFromParent(); if (o.wreck) o.wreck.enabled = false; C.hide(v.id); solid(o, true); pool.push(v); o.state = 'gone'; };
  const stop = (h) => { for (const c of cars.filter((x) => x.hoist === h)) take(c, cars, freeCars); if (h.weight) take(h.weight, weights, freeWeights); h.car = h.weight = null; h.cars = null; h.locked = false; };
  /** Hurt whoever is in the pit when the car lands, except its own passengers. */
  const strike = (car, p) => { let hits = 0; for (const t of [...(ctx.combat?.targets ?? [])]) { if (!t.alive || (t.team !== 'enemy' && t.team !== 'player') || (t.team === 'player' && rides(car))) continue; t.aimPoint?.(_b) ?? _b.setFromMatrixPosition(t.root.matrixWorld); const dx = _b.x - p.x, dz = _b.z - p.z, d = Math.hypot(dx, dz); if (d > LIFT.strike || Math.abs(_b.y - p.y) > 3) continue; hits++; const dir = d > 0.05 ? new Vector3(dx / d, 0, dz / d) : new Vector3(1, 0, 0); ctx.combat.damage(t, { amount: t.team === 'player' ? 35 : 260, point: _b.clone(), normal: new Vector3(0, 1, 0), dir, zone: 'body', weapon: 'lift', team: 'neutral', source: 'lift', type: 'melee', impulse: 6 }); if (t.team === 'player') ctx.player.knockback?.(dir.clone().multiplyScalar(9).setY(3)); } return hits; };
  const land = (car) => { const h = car.hoist, p = pit(h, new Vector3()); car.y = h.def.y0; car.v = 0; car.state = 'fallen'; car.t = LIFT.lie; emit('lift:land', { car, pos: p, platform: h.platform, hits: strike(car, p) }); };
  /** The fallen car becomes cover, but only once the player is out of it: nobody is ever shut inside something solid. */
  const crumple = (car) => { if (car.wreck) return; const h = car.hoist, b = player(), p = pit(h, _b), r = LIFT.car / 2 + 0.36; if (b && Math.abs(b.pos.x - p.x) < r && Math.abs(b.pos.z - p.z) < r && b.pos.y < p.y + LIFT.wreck && b.pos.y > p.y - 2) return; const c = wreckOf(h).find((x) => !x.enabled); if (!c) return; c.center.set(h.def.x, h.def.y0 + LIFT.wreck / 2, h.def.z); c.enabled = true; c.refresh(); h.P.refreshBounds(); car.wreck = c; solid(car, false); };
  const wind = (car) => { const h = car.hoist; if (car.wreck) car.wreck.enabled = false; car.wreck = null; car.state = 'winding'; solid(car, false); if (h.weight) h.weight.state = 'winding'; emit('lift:wind', { car }); };
  /** One tick of a car in service (or being wound back up). */
  const serve = (h, car, dt) => {
    const d = h.def, S = d.stops;
    if (car.state === 'winding') { car.y = Math.min(d.y1, car.y + LIFT.wind * dt); if (car.y >= d.y1) { car.state = 'dwell'; car.t = d.dwell; car.stop = S.length - 1; solid(car, true); h.state = 'running'; if (h.weight) h.weight.state = 'riding'; emit('lift:ready', { car }); emit('lift:stop', { car, y: d.y1, stop: car.stop }); } return; }
    if (h.state === 'held') { if ((h.hold -= dt) <= 0) { h.state = 'running'; emit('hoist:hold', { platform: h.platform, hoist: h.id, on: false }); } return; }
    if (car.state === 'dwell') { if ((car.t -= dt) > 0) return; if (S.length < 2) { car.t = d.dwell; return; } if (car.stop <= 0) car.dir = 1; else if (car.stop >= S.length - 1) car.dir = -1; car.state = 'riding'; car.next = car.stop + car.dir; emit('lift:leave', { car }); return; }
    const goal = S[car.next ?? 0], step = d.speed * dt; if (Math.abs(goal - car.y) > step) { car.y += Math.sign(goal - car.y) * step; return; } car.y = goal; car.stop = car.next ?? 0; car.state = 'dwell'; car.t = d.dwell; emit('lift:stop', { car, y: goal, stop: car.stop }); car.cargo = null;
  };
  const api = {
    list, cars, weights,
    /** The hoists of a hall run, or none of them is there. The cars start at their lowest stop. */
    setActive(id, on = true) { if (on === active.has(id)) return; if (!on) { active.delete(id); for (const h of list) if (h.platform === id) stop(h); return; } if (C.train !== 5 || !list.some((h) => h.platform === id)) return; active.add(id); for (const h of list) if (h.platform === id) start(h); },
    hold(id, hid, seconds) { const h = get(id, hid); if (!h || (h.state !== 'running' && h.state !== 'held')) return false; h.hold = seconds; if (h.state !== 'held') { h.state = 'held'; emit('hoist:hold', { platform: id, hoist: hid, on: true }); } return true; },
    lock(id, hid, on = true) { const h = get(id, hid); if (h) h.locked = on; },
    /** Let a car fall. Nothing happens to one that is (nearly) in its pit, or to a paternoster car. */
    release(car, by = 'script') {
      const h = car?.hoist; if (!h || h.chain || (h.state !== 'running' && h.state !== 'held') || (car.state !== 'riding' && car.state !== 'dwell') || car.y < h.def.y0 + 0.6 || (h.locked && by !== 'script')) return false;
      if (h.state === 'held') emit('hoist:hold', { platform: h.platform, hoist: h.id, on: false }); h.state = 'fallen'; h.hold = 0; car.state = 'falling'; car.v = 0; emit('lift:release', { car, by, pos: car.pos.clone() }); const w = h.weight; if (w) { w.state = 'launch'; emit('weight:launch', { weight: w, hoist: h, rider: rides(w) }); } return true;
    },
    /** The car comes up from below the floor with something on it and lets it off at the first stop. The stand-in only carries `cargo` along on the car and forgets it there. */
    send(id, hid, { cargo = null } = {}) { const h = get(id, hid), car = h?.car; if (!car || h.chain || h.state !== 'running') return false; const d = h.def; car.y = d.y0 - 3; car.state = 'riding'; car.next = 0; car.dir = 1; car.cargo = cargo; place(car); C.put(car.id, car.pos.x, car.pos.y, car.pos.z); return true; },
    nearest(p, max = Infinity) { let best = null, bd = max; for (const c of cars) { const k = c.pos.distanceTo(p); if (k < bd) { bd = k; best = c; } } return best; },
    below: (car, out = new Vector3()) => pit(car.hoist, out),
    kill(id, hid) { const h = get(id, hid); if (!h || h.chain || h.state === 'dead') return; h.state = 'dead'; emit('hoist:kill', { platform: id, hoist: hid, pos: h.P.toWorld(new Vector3(h.def.x, h.def.y1 + 4, h.def.z)) }); if (h.car && h.car.state !== 'fallen') { h.car.state = 'falling'; h.car.v = 0; solid(h.car, true); } if (h.weight) { h.weight.state = 'falling'; h.weight.v = 0; } },
    clear() { for (const h of list) { stop(h); h.state = 'running'; h.hold = 0; } active.clear(); },
    /** Aim points follow the cars. Call once per tick after the vehicles have moved. */ update() { for (const c of cars) c.node?.updateWorldMatrix(true, false); },
  };
  C.onTick((dt) => {
    if (C.train !== 5) { if (cars.length || active.size) api.clear(); return; }
    for (const h of list) {
      const car = h.car, w = h.weight, d = h.def; if (!car) continue;
      if (h.chain) { if (h.state === 'held') { if ((h.hold -= dt) <= 0) { h.state = 'running'; emit('hoist:hold', { platform: h.platform, hoist: h.id, on: false }); } } const v = h.state === 'running' ? d.speed * dt : 0; for (const c of h.cars) { const y = c.pos.y; c.s = (c.s + v) % h.chain.length; place(c); c.dir = Math.sign(c.pos.y - y); C.move(c.id, c.pos.x, c.pos.y, c.pos.z); } continue; }
      if (car.state === 'falling') { car.v += LIFT.gravity * dt; car.y -= car.v * dt; if (car.y <= d.y0) land(car); }
      else if (car.state === 'fallen') { crumple(car); if (h.state !== 'dead' && (car.t -= dt) <= 0) wind(car); }
      else serve(h, car, dt);
      if (w) {
        if (w.state === 'launch') { w.y = Math.min(d.weightTop, w.y + LIFT.launch * dt); if (w.y >= d.weightTop) { w.state = 'top'; emit('weight:top', { weight: w, pos: h.P.toWorld(new Vector3(d.x + d.weight[0], w.y, d.z + d.weight[1])) }); } }
        else if (w.state === 'falling') { w.v += LIFT.gravity * dt; w.y = Math.max(d.y0, w.y - w.v * dt); if (w.y <= d.y0) w.state = 'fallen'; } else if (w.state === 'riding' || w.state === 'winding') w.y = Math.max(d.y0, Math.min(d.weightTop, weightY(d, car.y))); place(w); C.move(w.id, w.pos.x, w.pos.y, w.pos.z);
      }
      place(car); C.move(car.id, car.pos.x, car.pos.y, car.pos.z);
    }
  });
  return api;
}
