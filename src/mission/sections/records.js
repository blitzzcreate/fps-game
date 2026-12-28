// Records. The reading room at the back, two banks of rolling stacks with a safe lane between them (z 4.5 to -4.5), the big floor in front. Local z runs from 32 to -32 (hall_door, on the third gallery).
// Hoist `b` (back, left) goes to the second gallery. Hoist `c` (front) is the lock on the third: its car only runs between the first and the second, but its weight goes on to the third when the car is dropped.
import { ascend, carGuide, clearUp, DOWN, few, goOn, GUNS, HD, inOffice, lv, shutIn, supplies, upAt } from './common.js';

/** The way up to the door. */ const TOP = { hoist: 'c', side: 'weight', at: [1], to: 3 };
const UP = 'Stand on the counterweight on the first gallery';

export const records = {
  id: 'records', chapter: 20, name: 'Records', line: 'Everything the company has ever done', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'records'); m.put('records', 'cp_records'); },
  *play(m, how) {
    shutIn(m, 'lobby', 'hall_door', 3, 'records'); m.music('office_explore', 2); m.aim('Go into the reading room', ['records', [2.6, HD, 25]]); if (!how.respawn) { const line = m.say('office_hq_records', { delay: 0.7 }); yield* m.until(m.past('records', 26.4), 30); yield* m.until(() => line.done, 6); } else yield* m.until(m.past('records', 26.4), 12);
    m.music('office_combat', 1.6); m.aim('Clear the reading room'); m.wave('ra', 'records', [['drudge', 'records_1'], ['drudge', 'records_5', { delay: 3 }], ['usher', null, { hoist: 'b', or: 'records_up_1', delay: 8 }], ['drudge', 'records_up_3', { delay: 12, min: 1 }], ['skitter', 'records_drop_1', { delay: 14, intro: 'drop' }]]);
    yield m.cleared('ra'); m.music('office_explore', 3); yield 0.9;
    // Two clerks are filing. The aisle shuts on them: that says it better than Lark does.
    m.wave('rs', 'records', [['drudge', 'aisle_a2', { ry: DOWN.ahead, doze: true, unseen: 4 }], ['drudge', 'aisle_a3', { ry: DOWN.ahead, doze: true, unseen: 4, min: 1 }]]); m.aim('Get past the rolling stacks', ['records', [0, HD, 2.6]]); yield* m.until(m.past('records', 15.4), 14); m.stacks(true); m.say('lark_hq_stacks', { priority: 'urgent' });
    yield m.past('records', 3.8); m.music('office_combat', 1.4); m.aim('Clear the lane between the stacks'); m.wave('rb', 'records', [['drudge', 'records_10', { delay: 0.4 }], ['drudge', 'records_6', { delay: 3 }], ['drudge', 'records_up_2', { delay: 8, min: 1 }], ['skitter', 'records_hatch_4', { delay: 10 }], ['skitter', 'records_hatch_3', { delay: 12, min: 1 }]]);
    yield () => m.cleared('rb')() && m.cleared('rs')(); m.music('office_explore', 3); supplies(m, 'records', 0, [['ammo', -1, 2.4], ['health', 1, 2.4]]); yield 0.9; m.aim('Go on past the second bank', ['records', 'cp_records_mid']); yield m.past('records', -11.4);
  },
};

export const recordsMid = {
  id: 'records_mid', chapter: 20, name: 'The front floor', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'records', { stacks: true }); m.put('records', 'cp_records_mid'); },
  *play(m, how) {
    // The test of the first hall: a hoist whose car is always overhead, and people who have not looked up.
    if (how.fresh) yield 0.6; m.music('office_combat', 1.2);
    m.wave('rc', 'records', [['drudge', 'records_under_3', { ry: DOWN.ahead, doze: 'deep', unseen: 3 }], ['drudge', 'records_under_1', { ry: DOWN.ahead, doze: 'deep', unseen: 3 }], ['drudge', 'records_big_3', { delay: 6 }], ['drudge', 'records_big_9', { delay: 10, min: 1 }], ['skitter', 'records_hatch_5', { delay: 13 }]]);
    const under = m.go(carGuide(m, 'records', 'Clear the front floor', (o) => { const e = m.ctx.enemies.alive.find((x) => x.tag === 'rc' && x.type === 'drudge' && x.target?.alive); return e ? o.setFromMatrixPosition(e.root.matrixWorld) : null; }), 'car guide'); yield* m.until(m.cleared('rc', few(m)), 70);
    m.wave('rd', 'records', [['usher', null, { hoist: 'c', or: 'records_big_10', delay: 0.8 }], ['drudge', 'records_big_5', { delay: 4 }], ['stoker', 'records_big_7', { delay: 9, min: 1 }], ['skitter', 'records_drop_4', { delay: 13, intro: 'drop' }]]);
    yield () => m.cleared('rc')() && m.cleared('rd')(); under.cancel(); m.hints.drop('brake'); m.aim(''); m.music('office_explore', 3); supplies(m, 'records', 0, [['ammo', 0.6, -12.8], ['health', 2.6, -12.8], ['grenade', 3.4, -12.8]]); yield 3;
  },
};

/** The guard has been dealt with once: whoever dies on the top gallery after that goes straight back to the weight. */ let guardDown = false, crewDown = false;
export const recordsBig = {
  id: 'records_big', chapter: 20, name: 'Counterweight', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'records', { stacks: true }); m.put('records', 'cp_records_mid'); },
  *play(m, how) {
    if (!how.respawn) guardDown = crewDown = false; if (how.fresh) yield 0.9;
    if (!guardDown) {
      m.music('office_combat_high', 1.4); const hard = m.spawns.level >= 2, guard = () => m.ctx.enemies.alive.find((e) => e.tag === 'rg' && e.type === 'bulwark' && e.target?.alive);
      // On hard its crew comes first and has to be cleared only once, as in the sidings and on the pump square.
      if (hard && !crewDown) { m.aim('Clear the front floor'); m.wave('rg', 'records', [['drudge', 'records_big_6', { delay: 0.5 }], ['drudge', 'records_big_11', { delay: 5 }], ['skitter', 'records_hatch_6', { delay: 10 }]]); yield m.cleared('rg'); crewDown = true; supplies(m, 'records', 0, [['ammo', 0.6, -12.8], ['health', 2.6, -12.8]]); yield 1.5; }
      m.wave('rg', 'records', hard ? [['bulwark', 'records_heavy', { delay: 0.6 }]] : [['bulwark', 'records_heavy', { delay: 0.6 }], ['drudge', 'records_big_6', { delay: 5 }], ['skitter', 'records_hatch_6', { delay: 14, min: 1 }]]);
      const guide = m.go(carGuide(m, 'records', 'Drop the car on the guard', (o) => { const e = guard(); return e ? o.setFromMatrixPosition(e.root.matrixWorld) : null; }), 'car guide'); yield* m.until(() => !guard() && m.cleared('rg', hard ? 0 : 1)(), 150); guide.cancel(); m.hints.drop('brake'); m.aim('Clear the front floor'); yield m.cleared('rg'); guardDown = true;
      m.music('office_explore', 3); supplies(m, 'records', 0, [['ammo', 0.6, -12.8], ['health', 2.6, -12.8]]); yield 1.4;
    } else m.music('office_explore', 2);
    // The top gallery is reached no other way. The weight waits for as long as somebody stands on it.
    m.say('lark_hq_weight'); m.go(function* () { yield () => m.local('records').y > lv(2) + 2.2; m.wave('rt', 'records', [['drudge', 'records_top_1', { delay: 0.3 }], ['drudge', 'records_top_2', { delay: 1.6 }], ['skitter', 'records_drop_5', { delay: 6, intro: 'drop' }], ['drudge', 'records_top_4', { delay: 8, min: 1 }], ['stoker', 'records_heavy_3', { delay: 12, min: 1 }]]); }, 'reception');
    yield* ascend(m, 'records', TOP, { up: UP, ride: 'Step off on the top gallery', over: upAt(m, 'records', 3) }); m.music('office_combat_high', 1); yield* clearUp(m, 'records', TOP, m.cleared('rt'), 'Clear the top gallery', UP);
    m.music('office_explore', 3); yield 0.9; m.say('lark_hq_records_clear'); yield* goOn(m, 'records', 'hall_door', TOP, 'counting', 'Go through to the Counting House', UP);
  },
};
