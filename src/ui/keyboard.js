// The controls page: a keyboard and a mouse with the keys in use lit up and labelled. Bindings come from core/input.js.
import { BINDINGS } from '../core/input.js'; import { el, key, svg } from './dom.js';
const ACTIONS = { forward: 'Forward', back: 'Back', left: 'Left', right: 'Right', jump: 'Jump, climb', sprint: 'Sprint', slide: 'Slide, crouch', dash: 'Dash', reload: 'Reload', interact: 'Use', melee: 'Melee', grenade: 'Grenade', weapon1: 'First gun', weapon2: 'Second gun', weapon3: 'Third gun', swap: 'Last weapon', lamp: 'Cap lamp', pause: 'Pause' };
// code, cap, width in keys
const ROWS = [
  [['Escape', 'Esc', 1.2], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['', '', 2.3]],
  [['Tab', 'Tab', 1.6], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'], ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['', '', 1.9]],
  [['CapsLock', '', 1.9], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'], ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['', '', 2.6]],
  [['ShiftLeft', 'Shift', 2.4], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'], ['KeyM', 'M'], ['', '', 4.1]],
  [['ControlLeft', 'Ctrl', 1.5], ['', '', 1.2], ['AltLeft', '', 1.2], ['Space', 'Space', 5.8], ['', '', 1.2], ['', '', 2.6]],
];
export const labelsByCode = () => { const out = {}; for (const a in ACTIONS) for (const c of BINDINGS[a] ?? []) if (!/^Arrow/.test(c)) out[c] ??= ACTIONS[a]; out.Tab = 'Objective'; return out; };
export function keyboard() {
  const lab = labelsByCode(); const board = el('div.kb', ROWS.map((r) => el('div.r', r.map(([code, cap, w = 1]) => { const t = lab[code]; return el(`div.k${t ? '.on' : ''}`, { style: `flex-grow:${w}` }, el('b', cap), t ? el('span', t) : null); }))));
  const m = (d, c) => svg('path', { d, class: c }); const mouse = el('div.ms', svg('svg', { viewBox: '0 0 120 190' }, m('M60 6C28 6 10 28 10 60v66c0 34 20 58 50 58s50-24 50-58V60C110 28 92 6 60 6Z', 'body'), m('M56 10C30 12 14 32 14 60v18h42Z', 'hot'), m('M64 10c26 2 42 22 42 50v18H64Z', 'hot2'), svg('rect', { x: 53, y: 30, width: 14, height: 30, rx: 7, class: 'wheel' })), el('div.lab', el('p', el('b', 'Left button'), 'Fire'), el('p', el('b', 'Right button'), 'Aim'), el('p', el('b', 'Wheel'), 'Change weapon'), el('p', el('b', 'On a mounted gun'), 'A and D slide it, E steps off')));
  return el('div.ctl.keys', board, mouse);
}
/** Standard gamepad buttons and the actions behind them, as bound in core/input.js (a test compares the two). One button can do two things: whoever carries a lamp gets the lamp. */
export const PAD_ACTIONS = { RT: 'fire', LT: 'ads', A: 'jump', B: 'slide', X: 'reload', Y: 'swap', RB: 'dash', LB: 'grenade', L3: 'sprint', R3: 'melee', 'D-pad ↑': 'interact', 'D-pad ←': 'weapon1', 'D-pad ↓': ['weapon2', 'lamp'], 'D-pad →': 'weapon3', Start: 'pause' };
/** Shown instead of the keyboard while a gamepad is in use. */
export const gamepad = () => el('div.ctl.pads', [['Left stick', 'Move'], ['Right stick', 'Look'], ...Object.entries(PAD_ACTIONS).map(([b, a]) => [b, { fire: 'Fire', ads: 'Aim' }[a] ?? [].concat(a).map((x) => ACTIONS[x]).join(', ').replace(/, C/, ', c')]), ['Back', 'Objective']].map(([b, t]) => el('div', key(b), t)));
