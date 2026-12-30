// Control hints. Each is offered when it matters and never again once the player has done the thing by themselves.
const HINTS = {
  move: { keys: ['W', 'A', 'S', 'D'], text: 'Move' }, sprint: { keys: ['Shift'], text: 'Sprint' }, slide: { keys: ['C'], text: 'Slide while running' }, jump: { keys: ['Space'], text: 'Jump' }, dash: { keys: ['Q'], text: 'Dash out of the way' },
  ads: { keys: ['RMB'], text: 'Aim down the sights' }, reload: { keys: ['R'], text: 'Reload' }, grenade: { keys: ['G'], text: 'Throw a grenade' }, melee: { keys: ['V'], text: 'Melee' }, switch: { keys: ['1', '2', '3'], text: 'Change weapon' }, charge: { keys: ['LMB'], text: 'Hold to charge, release to fire' },
  carriage: { keys: ['A', 'D'], text: 'Slide the gun along its rail' }, lance: { keys: ['LMB'], text: 'Hold to charge the lance, let go to fire' }, winch: { keys: ['LMB'], text: 'Hold to reel it in' },
  leap: { keys: ['Shift', 'Space'], text: 'Run along the green arrows and jump off the edge' }, // never learned: LeapGuide shows it at every crossing
  under: { keys: ['C'], text: 'Slide under it' }, over: { keys: ['Space'], text: 'Jump over it' },
  // Part two. No keys, just what to look for. Each is shown a few times at most: there is nothing to press that would prove it was understood.
  slag: { keys: [], text: 'Molten slag burns. Jump the troughs and leave the marked circles', times: 2 }, press: { keys: [], text: 'The lamps flash just before the hammer drops', times: 3 }, tank: { keys: [], text: 'The fuel tank on its back is the weak spot', times: 2 },
  flames: { keys: ['Q'], text: 'Dash through the flames, or stand in the gap', times: 2 }, charge_lane: { keys: [], text: 'Stand between the marked lanes', times: 2 },
  // Part three.
  wagon_lamps: { keys: [], text: 'Red lamps: a wagon is coming down that road', times: 3 }, points: { keys: ['E'], text: 'Throw the points, or shoot the amber plate', times: 3 }, live_rail: { keys: [], text: 'The rail is live while the yellow boards are lit', times: 2 }, hooked: { keys: ['Q'], text: 'Dash to snap the chain', times: 4 },
  // Part four.
  ride: { keys: ['Space'], text: 'Jump onto a bucket as it passes level with the roof', times: 3 }, drop: { keys: ['LMB'], text: 'Shoot the amber plate on the hanger to drop the salt', times: 4 }, trolley: { keys: [], text: 'Shoot the trolley and the lineman falls', times: 2 },
  bailiff: { keys: [], text: 'Bailiffs come through doors. Hit them while they are off balance', times: 2 }, brine: { keys: [], text: 'The pans scald. Stay on the causeway or use the pipe bridges', times: 2 }, grates: { keys: [], text: 'Steam is about to come up through the marked grates', times: 2 },
  // Part five.
  hoist: { keys: [], text: 'Step onto the car when it stops. It goes up by itself', times: 3 }, brake: { keys: ['LMB'], text: 'Shoot the amber plate under a car to drop it', times: 4 }, launch: { keys: ['LMB'], text: 'Stand on the counterweight and shoot the plate on its car', times: 5 },
  // Part six.
  lamp: { keys: ['T'], text: 'Lamp on and off. In the dark they lose you' }, roof: { keys: ['LMB'], text: 'Shoot the amber plate on a prop and the roof comes down', times: 4 }, climb: { keys: ['Space'], text: 'Climb the fall, and from the top of it the ledge', times: 4 },
  belt: { keys: ['Space'], text: 'Jump onto the belt and stand still. It carries you', times: 3 }, reverse: { keys: ['E'], text: 'Reverse the belt, or shoot its amber plate', times: 3 },
  // Part seven.
  plates: { keys: ['C'], text: 'Crouch behind the plates' }, panel: { keys: ['LMB'], text: 'Shoot the amber panel to let the gas out. Not from in front of the valve', times: 5 }, overboard: { keys: [], text: 'Stay on her. Over the side costs you health', times: 2 }, ballast: { keys: [], text: 'A block is coming down. Be at the other end of the deck', times: 3 },
  board: { keys: [], text: 'Step onto the skiff. She leaves by herself and waits if you are not on her', times: 3 }, net: { keys: [], text: 'Walk up the netting while the cell hangs slack', times: 2 }, riser: { keys: [], text: 'Stand on the grating first, then shoot the panel', times: 3 }, gust: { keys: ['C'], text: 'Streamers up: get behind something, or crouch', times: 3 },
  // Part eight.
  paddle: { keys: ['LMB'], text: 'Shoot the amber plate. Look first which way the water will run', times: 5 }, barge: { keys: [], text: 'She floats. Stand on her and the water does the rest', times: 3 }, swim: { keys: ['Space'], text: 'Swim to an edge or to the rungs and pull yourself out. No hands for a gun', times: 3 }, float: { keys: [], text: 'Shoot the float and the diver has to come up', times: 3 }, flood: { keys: [], text: 'The dock is about to fill. Get up on the quay', times: 2 },
  // Part nine.
  ice: { keys: ['C'], text: 'Ice carries. Slide, and you keep your speed for as long as you hold it', times: 3 }, slide_ice: { keys: ['Shift', 'C'], text: 'Run, then sit down and hold it', times: 4 }, salt: { keys: ['LMB'], text: 'Shoot the square plate and the salt comes down. It opens ice, and it is grit on the rest', times: 5 }, cold: { keys: ['LMB'], text: 'Shoot the round plate and the water sets. Whoever stands in it is held', times: 5 },
  held: { keys: ['Q'], text: 'Dash to break free', times: 6 }, coat: { keys: [], text: 'Its coat of frost stops bullets. Salt takes it off, and so does grit', times: 3 }, snap: { keys: [], text: 'Get behind a wall or a kiosk until it has blown', times: 3 }, floe: { keys: [], text: 'Dark ice is about to go', times: 3 },
  // Part ten.
  breaker: { keys: ['LMB'], text: 'Shoot the round plate and the bar goes live, with every wet pan it touches', times: 5 }, standpipe: { keys: ['LMB'], text: 'Shoot the square plate and the pan fills. Wet carries, dry does not', times: 5 }, boards: { keys: [], text: 'Wood, rubber and air do not carry. Stand on the boards, or jump', times: 3 },
  lead: { keys: ['Q'], text: 'Dash across the lead to part it', times: 4 }, feet: { keys: [], text: 'It drinks the current. Break two of its feet, then try again', times: 3 }, surge: { keys: ['Space'], text: 'Be on the boards when it comes, or in the air', times: 3 }, link: { keys: ['LMB'], text: 'The plate on its flank puts it to earth', times: 3 },
  // Part eleven.
  spout: { keys: ['LMB'], text: 'Shoot the round plate and the gutter runs. White goes, dark stays', times: 5 }, awning: { keys: ['LMB'], text: 'Shoot the square plate and the awning runs out. Whatever is under it stays dry', times: 5 }, load: { keys: [], text: 'It hangs on a white stone. Wash the stone away and it comes down', times: 3 },
  floor: { keys: [], text: 'The slab is going. Get onto the dark stone', times: 4 }, crypt: { keys: [], text: 'The granite stairs lead back up', times: 2 }, verger: { keys: [], text: 'The umbrella stops bullets. Go for the legs, or fill it with a spout', times: 2 }, mason: { keys: [], text: 'Its coat is salt. A spout takes it off', times: 3 },
  tribute: { keys: ['Q'], text: 'Dash across the line to break it', times: 3 }, corona: { keys: ['Space', 'C'], text: 'Jump over the low arches, crouch under the high ones', times: 3 }, dais: { keys: ['LMB'], text: 'The amber plates by the altar drop the lead cloth on it', times: 3 },
  mender: { keys: [], text: 'Green beams mend. Shoot the menders first', times: 2 }, mortar: { keys: [], text: 'Leave the circle before the shell lands, or get in close', times: 2 },
};
/** Boss attacks that have one right answer. Each cue is shown twice, then the player knows. */
const ANSWER = { sweep_high: 'under', beam_high: 'under', sweep_low: 'over', beam_low: 'over' };
export class Hints {
  constructor(m) {
    this.m = m; this.ctx = m.ctx; this.learned = new Set(); this.current = null; this.moved = 0; const e = this.ctx.events; const on = (name, id, test) => e.on(name, (p) => { if (!test || test(p)) this.learn(id); });
    on('player:slide', 'slide', (p) => p.on); on('player:jump', 'jump'); on('player:dash', 'dash'); on('weapon:reload', 'reload', (p) => p.stage === 'start'); on('grenade:throw', 'grenade'); on('weapon:melee', 'melee'); on('weapon:switch', 'switch', (p) => p.from && p.to); on('weapon:ads', 'ads', (p) => p.on); on('turret:charge', 'lance', (p) => p.charge > 0.5); on('weapon:fire', 'charge', (p) => p.weapon === 'longbow'); on('points:throw', 'points', (p) => p.by === 'player'); on('bucket:release', 'drop', (p) => p.by === 'player'); on('lift:release', 'brake', (p) => p.by === 'player'); on('weight:launch', 'launch', (p) => p.rider); on('player:lamp', 'lamp', (p) => p.has && !p.on); on('prop:ping', 'roof', (p) => p.by === 'player'); on('belt:set', 'reverse', (p) => p.by === 'player'); on('skiff:leave', 'board', (p) => p.aboard); on('hopper:ping', 'salt', (p) => p.by === 'player' && (this.pings = (this.pings ?? 0) + 1) > 2); on('cold:ping', 'cold', (p) => p.by === 'player' && (this.rings = (this.rings ?? 0) + 1) > 2); on('bar:warn', 'breaker', (p) => p.by === 'player' && (this.shots = (this.shots ?? 0) + 1) > 2); on('pipe:run', 'standpipe', (p) => p.by === 'player' && (this.taps = (this.taps ?? 0) + 1) > 2); e.on('player:water', ({ state }) => { if (state === 'swim' && this.ctx.convoy.train === 8) this.offer('swim', { seconds: 8, when: () => this.ctx.player.swimming }); });
    /** How often a hint has been on the screen. */ this.told = {}; this.shown = {}; e.on('boss:attack', ({ name, stage, time = 1 }) => { const id = ANSWER[name]; if (!id || stage !== 'telegraph' || this.ctx.player.mounted || (this.shown[id] ?? 0) >= 2) return; this.shown[id] = (this.shown[id] ?? 0) + 1; this.offer(id, { seconds: time + 0.5 }); }); e.on('turret:latch', ({ on: o }) => { if (o) this.offer('winch', { seconds: 4 }); });
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._hide(0.35); }
  /** Offer a hint for up to `seconds`, optionally only while when() is true. */
  offer(id, { seconds = 7, when = null, text = null } = {}) { if (this.learned.has(id) || !HINTS[id] || (this.told[id] ?? 0) >= (HINTS[id].times ?? Infinity)) return; if (this.current?.id === id) { this.current.left = seconds; return; } this.current = { id, left: seconds, when, shown: false, text }; }
  drop(id) { if (this.current?.id === id) this._hide(0); }
  _hide(delay) { const c = this.current; this.current = null; if (c?.shown) this.ctx.ui?.hint?.(null, { done: this.learned.has(c.id), delay }); }
  update(dt) {
    if (dt <= 0) return; const p = this.ctx.player, v = p?.body?.vel; if (v && this.ctx.input.enabled) { const sp = Math.hypot(v.x, v.z); this.moved += sp * dt; if (this.moved > 4) this.learn('move'); if (sp > 7 && this.ctx.input.down('sprint')) this.learn('sprint'); if (p.mounted && Math.abs(this.ctx.input.move.x) > 0.4) this.learn('carriage'); }
    if (!this.learned.has('ride')) { this.rode = /^bucket_/.test(p?.body?.platform?.id ?? '') ? (this.rode ?? 0) + dt : 0; if (this.rode > 1.5) this.learn('ride'); }
    if (!this.learned.has('hoist')) { this.lifted = p?.body?.platform?.def.lift === 'car' ? (this.lifted ?? 0) + dt : 0; if (this.lifted > 1.5) this.learn('hoist'); }
    if (!this.learned.has('belt')) { this.carried = p?.body?.belt ? (this.carried ?? 0) + dt : 0; if (this.carried > 1.5) this.learn('belt'); }
    if (!this.learned.has('plates')) { this.ducked = p?.crouched && p.body?.platform?.def.skiff ? (this.ducked ?? 0) + dt : 0; if (this.ducked > 0.8) this.learn('plates'); }
    if (!this.learned.has('barge')) { const b = p?.body?.platform; this.lifting = b?.def.barge && b.position.y !== this.bargeY ? (this.lifting ?? 0) + dt : 0; this.bargeY = b?.position.y; if (this.lifting > 1.5) this.learn('barge'); }
    if (!this.learned.has('ice')) { this.skated = p?.onIce && p.sliding ? (this.skated ?? 0) + dt : 0; if (this.skated > 0.8) { this.learn('ice'); this.learn('slide_ice'); } }
    const c = this.current; if (!c) return; const show = !this.ctx.game.cinematic && this.ctx.game.state === 'playing' && (!c.when || c.when()); if (show !== c.shown) { c.shown = show; if (show) this.told[c.id] = (this.told[c.id] ?? 0) + 1; this.ctx.ui?.hint?.(show ? { ...HINTS[c.id], ...(c.text ? { text: c.text } : {}) } : null); } if (show && (c.left -= dt) <= 0) this._hide(0);
  }
  reset() { this._hide(0); }
}
