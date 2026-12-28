// Number One's three carbide lamps: a big one over the middle, a smaller one over each boom. They are its eyes. What they light it is about to hit, and in the dark it only knows what they, or the player's own lamp, show it.
import { Vector3 } from 'three';
import { clamp, damp } from '../core/math.js';
import { CARBIDE, FLOOR } from './arena.js';

const _d = new Vector3(), _t = new Vector3(), _e = new Vector3(), AHEAD = new Vector3(0, 0, 1);
/** Half the angle of the beam, radians; hit points of a lamp on a boom; seconds until it admits that it has lost the player. */ export const CONE = { crown: 0.2, lamp_l: 0.15, lamp_r: 0.15 }, LAMP_HP = 60, LOSE = 0.8;
const REACH = 62;

export class Lamps {
  constructor(b) { this.b = b; this.list = Object.keys(CONE).map((name) => ({ name, dir: new Vector3(0, -0.3, 1).normalize(), pos: new Vector3(), level: 0, want: 0, alive: true, hp: LAMP_HP, goal: null, light: null, beam: null, speed: 5 })); this.by = Object.fromEntries(this.list.map((l) => [l.name, l])); /** Where it believes the player to be, frame of the face. */ this.last = new Vector3(); this.lost = false; this.gone = 0; this.t = 0; }
  /** The light itself hangs with the renderer (ctx.render.pit): no light of three.js, so nothing is recompiled when one comes on, and pillars stand in it. A reset of the renderer drops them all; they are hung again when they next burn. */
  _hang(l) { l.light = this.b.ctx.render?.pit?.add?.({ node: this.b.rig.get(l.name), dir: AHEAD, length: REACH, angle: (CONE[l.name] * 360) / Math.PI, color: CARBIDE, power: l.name === 'crown' ? 9 : 7, level: 0 }) ?? null; }
  _dark(l) { l.light?.off(); l.light = null; }
  reset() { for (const l of this.list) { Object.assign(l, { level: 0, want: 0, alive: true, hp: LAMP_HP, goal: null, speed: 5 }); this.b.end(l.beam); l.beam = null; this._dark(l); l.dir.set(0, -0.3, 1).normalize(); } this.lost = false; this.gone = 0; this.last.set(-14, FLOOR, 30); }
  /** Point a lamp at a place (frame of the face) until further notice; null: it follows the player as it knows them. */
  aim(name, x = null, y = 0, z = 0, speed = 9) { const l = this.by[name]; l.goal = x === null ? null : (l.goal ?? new Vector3()).set(x, y, z); l.speed = x === null ? 5 : speed; }
  all(level) { for (const l of this.list) l.want = l.alive ? level : 0; }
  kill(name) { const l = this.by[name]; l.alive = false; l.want = l.level = 0; this.b.end(l.beam); l.beam = null; this._dark(l); }
  /** Does one of its lamps fall on the player, with nothing in between? */
  onPlayer() { const p = this.b.arena.P, phys = this.b.ctx.physics; _e.copy(p.eyePos); _e.y -= 0.5; for (const l of this.list) { if (l.level < 0.5) continue; _d.subVectors(_e, l.pos); const d = _d.length(); if (d < REACH && _d.divideScalar(d).dot(l.dir) > Math.cos(CONE[l.name] + 0.02) && phys.clearLine(l.pos, p.eyePos)) return true; } return false; }
  update(dt) {
    const { b } = this, { rig, arena: A, ctx } = b, l = A.player(); this.t += dt;
    // What it knows: a player with a lamp, a muzzle flash or the main on is seen anywhere; one in the dark only where a beam falls.
    const seen = !ctx.player.dark || this.onPlayer(); this.gone = seen ? 0 : this.gone + dt; if (seen) this.last.copy(l); const lost = this.gone > LOSE; if (lost !== this.lost) { this.lost = lost; if (b.active) ctx.events.emit('numberone:sight', { seen: !lost, pos: A.world(this.last.x, this.last.y, this.last.z) }); }
    const wide = lost ? clamp((this.gone - LOSE) * 0.9, 0, 13) : 0;
    this.list.forEach((q, i) => {
      rig.at(q.name, q.pos); if (q.goal) A.world(q.goal.x, q.goal.y, q.goal.z, _t); else { const a = this.t * (0.8 + i * 0.17) + i * 2.1, r = wide * (0.6 + 0.4 * Math.sin(this.t * 0.7 + i)); A.world(this.last.x + Math.cos(a) * r, this.last.y + 1, Math.max(-25, this.last.z + Math.sin(a) * r), _t); }
      _d.subVectors(_t, q.pos).normalize(); if (_d.z < 0.12) { _d.z = 0.12; _d.normalize(); } q.dir.lerp(_d, 1 - Math.exp(-q.speed * dt)).normalize(); q.level = damp(q.level, q.want, 6, dt); rig.get(q.name).quaternion.setFromUnitVectors(AHEAD, q.dir);
      if (q.level > 0.02) { if (!q.light) this._hang(q); if (q.light) q.light.level = q.level * (0.97 + 0.03 * Math.sin(this.t * 31 + i)); } else if (q.light) this._dark(q); if (q.level > 0.3 && !q.beam && b.awake) q.beam = b.loop('lamp_beam', { node: rig.get(q.name), length: 34, angle: CONE[q.name], color: CARBIDE }); else if (q.level < 0.15 && q.beam) { b.end(q.beam); q.beam = null; }
    });
  }
}
