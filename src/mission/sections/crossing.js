// Between the trains. Foreman is down, the brakes are dead, and a second train shows up beside the first. A truck carries the player over
// while the salt ends. The switch of trains is hidden in the cutscene in the middle of the crossing (cinematics2.js).
import { beside, D, GUNS, LINES_APART, rearLost } from './common.js';

const LAND = ['outrider_a', 'land'];
export const brakes = {
  // Not a place to start from: whoever leaves or dies here has beaten Foreman and goes on at the crossing.
  id: 'brakes', save: false, saveAs: 'crossing', weapons: GUNS,
  setup(m) { rearLost(m); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather('sunset', 0); m.put('gundeck', [0, D, -27]); },
  *play(m, how) {
    const { ctx, stage } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.clear?.()); ctx.player.dismount?.();
    if (!how.fresh) { m.say('foreman_die', { priority: 'urgent' }); m.music('victory', 3); yield* m.cine.foremanFalls(); } m.weather('sunset', 3); ctx.player.heal?.(100, 'story');
    m.say('lark_win_2', { delay: 0.5 }); if (!m.on('engine')()) { m.aim('Cross to the engine', ['engine', [0, D, 25]], { kind: 'leap', gap: ['gundeck', 'engine'] }); yield m.on('engine'); }
    // The lever is there. It does nothing.
    const lever = m._try(() => m.props.lever('engine', [0, D, 20.06]), 'lever'), off = m.offer({ platform: 'engine', at: [0, D, 20.7], label: 'Pull the brake', hold: 0.7, radius: 2.8, onUse: () => lever?.pull() }); m.aim('Pull the brake', ['engine', [0, D, 21.2]], { kind: 'use', use: () => off.use() });
    yield off; m.aim('', null); m.sound('brake_lever', { volume: 0.9 }); ctx.cameraRig.shake(0.25); yield 1.1; m.sound('metal_groan', { volume: 0.7 }); m.music('interlude', 3); yield 0.5; yield m.say('lark_brakes_dead');
    // By the time Lark has found it, its lamps are coming up from behind on the right.
    stage.showGhost(2, LINES_APART, 235); stage.moveGhost(LINES_APART, 60, { smooth: 5, maxSpeed: 17 }); m.say('lark_vesper_1'); yield 2.4; m.aim('Look back, on the right'); yield 6.2; m.aim('', null);
    yield* m.cine.vesperAlongside(); m.aim('', null);
  },
};

export const crossing = {
  id: 'crossing', chapter: 7, name: 'The Crossing', line: 'Between the trains', weapons: GUNS,
  setup(m) { rearLost(m); m.stage.hide('outrider_b', 'outrider_c'); m.weather('sunset', 0); m.stage.place('outrider_a', beside(2.6), -128); m.put(...LAND); m.stage.showGhost(2, LINES_APART, 0); },
  *play(m, how) {
    const { ctx, stage } = m, t0 = m.now; if (!stage.ghost) stage.showGhost(2, LINES_APART, 0); m.music('interlude', 3);
    // First half: away from the Meridian. The salt ends and the light goes.
    stage.drive('outrider_a', 36, -66, { maxSpeed: 9, smooth: 3, weave: 0.6 }); m.say('lark_crossing', { delay: 2.4 }); m.aim('Hold on'); yield 2.5; m.biome('char', 11); m.weather('night', 17); yield 2;
    m.aim('Shoot down the wasps'); m.music('char_combat', 2); m.wave('xa', 'outrider_a', [['wasp', 'e3', { delay: 0.5 }], ['wasp', 'e1', { delay: 2.5, min: 1 }], ['wasp', 'e3', { delay: 7 }], ['wasp', 'e1', { delay: 8.5, min: 1 }], ['wasp', 'e3', { delay: 13 }], ['wasp', 'e1', { delay: 14.5, min: 2 }]]);
    yield* m.until(m.cleared('xa'), 70); m.spawns.dismiss('xa'); m.aim('Hold on'); yield 1.2; yield () => m.now - t0 > 25; /* the light needs that long to go */
    // The cut: from here on the Vesper is the train on stage and the Meridian is the one in the distance.
    yield* m.cine.partTwo(); m.weather('night', 2);
    // Second half: round the back of the Vesper. Her truck comes out to meet us, with something that mends its crew.
    stage.drive('outrider_a', 20, 118, { maxSpeed: 10, smooth: 2.4, weave: 0.4 }); stage.place('outrider_b', 52, 60);
    // She slides up and down beside us, so that nobody can sit behind a cab for the whole ride.
    let t = 0; const weave = m.go(function* () { for (;;) { yield; t += ctx.time.dt; } }, 'her truck weaves'); stage.station('outrider_b', () => ({ x: 28.6 + Math.sin(t * 0.31) * 1.1, z: 117 + Math.sin(t * 0.42) * 7.5 }), { maxSpeed: 13, smooth: 1.8, weave: 0.4 }); m.music('char_combat', 1);
    m.wave('xb', 'outrider_b', [['drudge', 'e1'], ['mender', 'e3', { delay: 1.5, intro: 'fly' }], ['drudge', 'e2', { min: 1, delay: 7 }], ['mender', 'e3', { min: 1, delay: 13, intro: 'fly' }], ['drudge', 'e3', { min: 2, delay: 9 }], ['mender', 'e1', { delay: 11, intro: 'fly', min: 2 }]]); m.say('lark_menders', { delay: 1.2 }); m.aim('Shoot the menders first'); m.hints.offer('mender', { seconds: 7 });
    yield* m.until(m.cleared('xb'), 80); m.spawns.dismiss('xb'); weave.cancel();
    // Whoever jumped over to her truck carries on with that one.
    const [ride, other] = m.on('outrider_b')() ? ['outrider_b', 'outrider_a'] : ['outrider_a', 'outrider_b']; stage.drive(ride, stage.vehicle(ride).base.x, 118, { maxSpeed: 6, weave: 0.4 }); m.detach(function* () { yield 0.8; yield* stage.wreck(other); }, 'the other truck dies'); yield 3;
    m.say('lark_board2'); m.music('leap', 1.5); stage.drive(ride, beside(2.4), 95.6, { maxSpeed: 8, smooth: 2.2, weave: 0.35 }); m.aim('Hold on'); yield* m.until(stage.settled(ride, 1.6), 14);
    m.aim('Jump onto the slag car beside you', ['slagcar', 'board_slagcar'], { kind: 'leap', gap: [ride, 'slagcar'] }); yield m.on('slagcar');
    m.detach(function* () { yield 2; stage.moveGhost(-LINES_APART - 170, -120, { smooth: 6, maxSpeed: 9 }); stage.drive(ride, 48, 120, { maxSpeed: 12 }); yield 5; yield* stage.wreck(ride); yield 14; stage.dropGhost(); }, 'truck leaves');
  },
};
