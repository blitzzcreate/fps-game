// Phase 1, "Pay day": the vault is sealed. It walks the player down with coin guns, stamps and charges. Three seals hold the plating: a bucket load on its roof breaks one and leaves the door
// ajar for four seconds; or shoot off the four rivets of a seal, which face away from the front. It learns: once a seal has gone it swats at buckets, stops a line now and then, and sends bailiffs.
import { charge, lane, notice, prowl, reachable, stamp, strafe, swat } from './attacks.js';

export function* phase1(b) {
  b.setPhase(1); b.targetParts = b.sealsLeft(); b.pace(2.5); yield 1.2;
  const jobs = [b.script.run(prowl(b)), b.script.run(swatter(b)), b.script.run(clerk(b))]; try { while (b.sealsLeft().length) {
    const job = b.script.run(payday(b)); try { yield () => b.shock || !b.sealsLeft().length; } finally { job.stop(); b.busy = false; } if (!b.shock) break;
    b.shock = false; b.wary = b.script.now + 16; const own = b.sealsLeft().length ? [b.script.run(purge(b)), b.script.run(retreat(b))] : []; try { yield* reel(b, 4); } finally { if (b.phase !== 1) for (const j of own) j.stop(); }
  } } finally { for (const j of jobs) j.stop(); b.busy = false; }
}
/** Salt on the roof: it sags, and the door swings open. Shots through the gap wear down the seal that is weakest. */
export function* reel(b, seconds) {
  const { rig, ctx } = b, at = b.center.clone(); b.stagger(true, 'salt'); b.busy = true; b.glow.lampT = 0.3; rig.lift.target = -0.75; rig.lift.kick(-6); rig.roll.target = ctx.rng.sign() * 0.09; rig.roll.kick(ctx.rng.sign() * 1.4); rig.door.target = 1.0; rig.door.kick(5); b.glow.drumT = 1.3; b.ajar = b.phase === 1; b.ajarLeft = 0.5; ctx.cameraRig.shake(0.55, { pos: at, radius: 50 }); ctx.game.slowmo?.(0.45, 0.3);
  try { yield seconds; } finally { b.ajar = false; b.glow.drumT = 0.05; rig.door.target = 0; rig.lift.target = b.stoop; rig.roll.target = 0; b.glow.lampT = 1; b.stagger(false); b.busy = false; }
}
/** It has understood where that came from: the horn stops both lines with a jerk, and the full buckets nearest to it lose their load. It takes a while until the next ones come round. */
function* purge(b) { yield 2.4; { yield* notice(b, { line: 'e', seconds: 6, call: null }); const R = b.ctx.convoyArt?.ropeway; R?.hold?.('square', 'f', 6); let n = 0; for (const q of (R?.buckets ?? []).filter((k) => k.platform === 'square' && k.full && k.state === 'riding' && reachable(b, k, 15))) { if (n++ > 2) break; b.mine.add(q); R.release(q, 'paymaster'); yield 0.15; } } }
/** Out from under the cable, at a trot. */
function* retreat(b) { b.pace(4.2); try { yield () => b.script.now > b.wary || b.phase !== 1; } finally { if (b.phase === 1) b.pace(2.5); } }
/** One attack after another, picked by where the player is. */
function* payday(b) { let last = ''; for (;;) { yield b.gap(1.15); yield () => !b.busy; b.busy = true; try { last = yield* pick(b, last); } finally { b.busy = false; } } }
export function* pick(b, last = '') {
  const A = b.arena, l = A.player(), w = A.where(), d = Math.hypot(l.x - b.rig.pos.x, l.z - b.rig.pos.z), lost = 3 - b.sealsLeft().length, r = b.ctx.rng; if (!b.alive) { yield 0.5; return last; } if (w === 'bucket') { yield* strafe(b); return 'strafe'; } if (d < 2.8 && w !== `roof_${l.x < 0 ? 'l' : 'r'}`) { yield* stamp(b, { how: 'sit' }); return 'stamp'; }
  const run = lane(b), list = [['strafe', b.sees() ? 2.2 : 0.2], ['stamp', d < 15 && !w.startsWith('roof') ? 2.4 : 0], ['charge', run ? (w.startsWith('under') ? 4 : 3) : 0]].map(([n, k]) => [n, n === last ? k * 0.25 : k]); let x = r.next() * list.reduce((s, e) => s + e[1], 0); const name = (list.find((e) => (x -= e[1]) <= 0) ?? list[0])[0];
  if (name === 'charge') yield* charge(b, { run }); else if (name === 'stamp') yield* stamp(b); else yield* strafe(b, { guns: lost + b.temper > 0 || w.startsWith('roof') ? 2 : 1 }); return name;
}
/** After the first seal: a bucket that comes near overhead is knocked empty before it is any use. It cannot do two at once, and while the leg goes up the plate can still be shot. */
export function* swatter(b) {
  for (;;) { yield 0.2; if (b.busy || b.staggered || (b.phase === 1 && b.sealsLeft().length === 3)) continue; const q = b.ctx.convoyArt?.ropeway?.buckets?.find?.((k) => k.platform === 'square' && k.full && k.state === 'riding' && k.pos.y > b.center.y && reachable(b, k, 5.2)); if (!q || b.climbing) continue; b.busy = true; try { yield* swat(b, { bucket: q }); } finally { b.busy = false; } yield b.gap(b.phase === 3 ? 20 : 7); }
}
function* clerk(b) { yield () => b.sealsLeft().length < 3; for (let i = 0; ; i++) { yield b.gap(i ? 16 : 5); yield () => !b.busy; b.busy = true; try { yield* notice(b, { line: b.nearLine(), seconds: 4, call: b.count('bailiff') + b.count('bulwark') < (b.ctx.difficulty.tempo > 1.05 ? 2 : 1) ? 'bailiff' : null }); } finally { b.busy = false; } } }
