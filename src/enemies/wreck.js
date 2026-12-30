// What is left of a robot. After death (or when an arm is shot off) its joints are handed to a small position-based rigid-body
// solver: parts are boxes joined by ball joints with friction and limits, joints can be broken, contacts use the platform's
// navigation shapes. The same skinned mesh keeps drawing it, so a robot in twelve pieces still costs what a whole one does.
// Simulated in platform space; light parts are caught by the wind, slide off towards +Z and are gone.
import { Vector3, Quaternion, Matrix4 } from 'three';
import { clamp, smoothstep } from '../core/math.js'; import { PLATES } from './parts.js';

// Part: [name, joints that move with it (first one carries the frame), box centre, box size, mass]. Joint: [part, part, pivot joint, limit in radians].
const limb = (s, k, z) => z.map(([n, js, c, d, m]) => [`${n}_${s}`, js.map((j) => (j.endsWith('!') ? j.slice(0, -1) : `${j}_${s}`)), [c[0] * k, c[1], c[2]], d, m]);
const BIPED = {
  drudge: {
    parts: [['pelvis', ['pelvis'], [0, 0.96, 0.03], [0.32, 0.2, 0.24], 30], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.46, 0.02], [0.6, 0.46, 0.42], 95], ['head', ['neck', 'head', 'eye'], [0, 1.76, -0.24], [0.24, 0.24, 0.3], 14],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.41, 1.37, 0.03], [0.14, 0.34, 0.14], 11], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'rifle!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.45, 1.04, 0.0] : [0.44, 1.02, -0.2], s === 'l' ? [0.16, 0.36, 0.2] : [0.14, 0.3, 0.8], 16], ['thigh', ['thigh'], [0.17, 0.78, -0.07], [0.15, 0.36, 0.2], 15], ['shin', ['shin'], [0.18, 0.48, 0], [0.13, 0.34, 0.32], 11], ['foot', ['foot', 'toe'], [0.18, 0.17, 0.05], [0.18, 0.3, 0.32], 9]]))],
    joints: [['pelvis', 'chest', 'spine', 0.75], ['chest', 'head', 'neck', 0.9], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.7], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.1], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.1], [`shin_${s}`, `foot_${s}`, `foot_${s}`, 0.9]])],
    apart: [['head', 'pelvis', 0.56], ['thigh_l', 'thigh_r', 0.2], ['shin_l', 'shin_r', 0.17], ['foot_l', 'foot_r', 0.22], ...['l', 'r'].flatMap((s) => [['chest', `foot_${s}`, 0.62], ['chest', `shin_${s}`, 0.5], ['chest', `thigh_${s}`, 0.4], ['chest', `forearm_${s}`, 0.36], ['pelvis', `forearm_${s}`, 0.27], ['head', `forearm_${s}`, 0.24], ['pelvis', `foot_${s}`, 0.3], ['head', `thigh_${s}`, 0.34], ['head', `shin_${s}`, 0.3]])],
  },
  stoker: {
    parts: [['pelvis', ['pelvis'], [0, 0.99, 0.06], [0.5, 0.28, 0.4], 90], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.52, 0.0], [0.84, 0.62, 0.52], 210], ['head', ['neck', 'head', 'eye'], [0, 1.8, -0.38], [0.3, 0.28, 0.34], 22], ['tank', ['tank'], [0, 1.64, 0.42], [0.46, 0.92, 0.46], 60],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.57, 1.52, 0.03], [0.2, 0.42, 0.22], 26], ['forearm', s === 'l' ? ['forearm', 'hand'] : ['forearm', 'hand', 'lance!', 'hand_ik!', 'muzzle!'], s === 'l' ? [0.6, 1.14, -0.02] : [0.59, 1.1, -0.36], s === 'l' ? [0.2, 0.4, 0.3] : [0.2, 0.3, 1.2], 38], ['thigh', ['thigh'], [0.25, 0.76, -0.03], [0.22, 0.42, 0.28], 40], ['shin', ['shin', 'foot'], [0.27, 0.3, -0.02], [0.28, 0.54, 0.42], 44]]))],
    joints: [['pelvis', 'chest', 'spine', 0.6], ['chest', 'head', 'neck', 0.5], ['chest', 'tank', 'tank', 0.12], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.4], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.3], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.3], ['shin_l', 'shin_r', 0.34], ['head', 'pelvis', 0.62], ['tank', 'pelvis', 0.55], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.75], ['chest', `thigh_${s}`, 0.5], ['chest', `forearm_${s}`, 0.5], ['pelvis', `forearm_${s}`, 0.42], ['pelvis', `shin_${s}`, 0.4], ['tank', `shin_${s}`, 0.6]])],
  },
  pointsman: {
    parts: [['pelvis', ['pelvis'], [0, 0.74, 0.03], [0.22, 0.16, 0.18], 14], ['chest', ['chest', 'spine', 'mast', 'core'], [0, 1.04, 0.03], [0.32, 0.3, 0.34], 32], ['head', ['neck', 'head', 'eye'], [0, 1.34, -0.09], [0.32, 0.32, 0.24], 8],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.23, 0.98, 0.02], [0.09, 0.25, 0.1], 4], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'baton!', 'muzzle!'], s === 'l' ? [0.25, 0.70, -0.01] : [0.25, 0.70, -0.2], s === 'l' ? [0.11, 0.34, 0.12] : [0.09, 0.2, 0.66], 6], ['thigh', ['thigh'], [0.115, 0.6, -0.06], [0.11, 0.27, 0.15], 6], ['shin', ['shin'], [0.125, 0.36, 0], [0.09, 0.26, 0.26], 5], ['foot', ['foot', 'toe'], [0.125, 0.13, 0.03], [0.12, 0.24, 0.24], 4.5]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.8], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.2], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.1], [`shin_${s}`, `foot_${s}`, `foot_${s}`, 0.9]])],
    apart: [['head', 'pelvis', 0.42], ['thigh_l', 'thigh_r', 0.14], ['shin_l', 'shin_r', 0.12], ['foot_l', 'foot_r', 0.15], ...['l', 'r'].flatMap((s) => [['chest', `foot_${s}`, 0.46], ['chest', `shin_${s}`, 0.38], ['chest', `thigh_${s}`, 0.3], ['chest', `forearm_${s}`, 0.26], ['pelvis', `forearm_${s}`, 0.2], ['pelvis', `foot_${s}`, 0.24], ['head', `shin_${s}`, 0.26]])],
  },
  shotfirer: {
    parts: [['pelvis', ['pelvis'], [0, 0.74, 0.03], [0.22, 0.16, 0.18], 14], ['chest', ['chest', 'spine'], [0, 1.04, 0.03], [0.34, 0.3, 0.34], 30], ['head', ['neck', 'head', 'eye', 'horn'], [0, 1.33, -0.1], [0.28, 0.24, 0.28], 8], ['satchel', ['satchel', 'core'], [-0.29, 0.73, 0.08], [0.17, 0.26, 0.34], 12],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.23, 0.98, 0.02], [0.09, 0.25, 0.1], 4], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'stick!', 'muzzle!'], [0.25, 0.70, -0.01], [0.11, 0.34, 0.12], 6], ['thigh', ['thigh'], [0.115, 0.6, -0.06], [0.11, 0.27, 0.15], 6], ['shin', ['shin'], [0.125, 0.36, 0], [0.09, 0.26, 0.26], 5], ['foot', ['foot', 'toe'], [0.125, 0.13, 0.03], [0.12, 0.24, 0.24], 4.5]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ['pelvis', 'satchel', 'satchel', 0.9], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.8], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.2], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.1], [`shin_${s}`, `foot_${s}`, `foot_${s}`, 0.9]])],
    apart: [['head', 'pelvis', 0.42], ['thigh_l', 'thigh_r', 0.14], ['shin_l', 'shin_r', 0.12], ['foot_l', 'foot_r', 0.15], ['satchel', 'chest', 0.3], ...['l', 'r'].flatMap((s) => [['chest', `foot_${s}`, 0.46], ['chest', `shin_${s}`, 0.38], ['chest', `thigh_${s}`, 0.3], ['chest', `forearm_${s}`, 0.26], ['pelvis', `forearm_${s}`, 0.2], ['pelvis', `foot_${s}`, 0.24], ['head', `shin_${s}`, 0.26]])],
  },
  hewer: {
    parts: [['body', ['body', 'tail'], [0, 0.66, 0.08], [0.96, 0.56, 2.2], 1100], ['turret', ['turret', 'eye'], [0, 1.12, -0.15], [0.74, 0.36, 0.84], 260], ['boom', ['boom', 'muzzle'], [0, 1.03, -1.05], [0.38, 0.36, 1.1], 210], ['cutter', ['cutter'], [0, 1.0, -1.78], [0.86, 0.6, 0.6], 190], ['lamp', ['lamp', 'core'], [0, 1.58, -0.42], [0.46, 0.26, 0.24], 24],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['track', ['track', `wheel_${s}f!`, `wheel_${s}b!`, 'lug', `lug_${s}t!`, 'fender'], [0.66, 0.30, 0], [0.38, 0.58, 2.4], 320]]))],
    joints: [['body', 'turret', 'turret', 0.12], ['turret', 'boom', 'boom', 0.5], ['boom', 'cutter', 'cutter', 0.2], ['turret', 'lamp', 'lamp', 0.4], ['body', 'track_l', 'track_l', 0.06], ['body', 'track_r', 'track_r', 0.06]],
  },
  lineman: {
    parts: [['pelvis', ['pelvis'], [0, 0.92, 0.03], [0.24, 0.16, 0.18], 14], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.27, 0.03], [0.34, 0.36, 0.30], 36], ['head', ['neck', 'head', 'eye'], [0, 1.59, -0.11], [0.24, 0.22, 0.26], 7], ['trolley', ['trolley'], [0, 2.46, 0], [0.18, 0.42, 0.5], 16],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.255, 1.23, 0.03], [0.09, 0.32, 0.1], 4], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'rifle!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.28, 0.84, 0.0] : [0.28, 0.86, -0.18], s === 'l' ? [0.11, 0.42, 0.13] : [0.1, 0.26, 0.76], 7], ['thigh', ['thigh'], [0.122, 0.74, -0.07], [0.11, 0.32, 0.16], 6], ['shin', ['shin'], [0.13, 0.45, 0], [0.09, 0.3, 0.3], 5], ['foot', ['foot', 'toe'], [0.13, 0.16, 0.04], [0.12, 0.28, 0.28], 4.5]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.9], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.2], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.1], [`shin_${s}`, `foot_${s}`, `foot_${s}`, 0.9]])],
    apart: [['head', 'pelvis', 0.5], ['thigh_l', 'thigh_r', 0.15], ['shin_l', 'shin_r', 0.13], ['foot_l', 'foot_r', 0.16], ...['l', 'r'].flatMap((s) => [['chest', `foot_${s}`, 0.56], ['chest', `shin_${s}`, 0.46], ['chest', `thigh_${s}`, 0.36], ['chest', `forearm_${s}`, 0.3], ['pelvis', `forearm_${s}`, 0.22], ['pelvis', `foot_${s}`, 0.28], ['head', `shin_${s}`, 0.28]])],
  },
  bailiff: {
    parts: [['pelvis', ['pelvis'], [0, 1.02, 0.05], [0.5, 0.28, 0.4], 110], ['chest', ['chest', 'spine', 'neck', 'head', 'eye', 'pauldron_r', 'core'], [0, 1.60, 0.03], [0.9, 0.62, 0.62], 330], ['ram', ['ram'], [-0.42, 1.44, -0.52], [0.62, 0.9, 0.16], 95],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.56, 1.47, 0.07], [0.2, 0.42, 0.22], 28], ['forearm', s === 'l' ? ['forearm', 'hand'] : ['forearm', 'hand', 'muzzle!'], s === 'l' ? [0.55, 1.19, -0.04] : [0.61, 1.05, -0.32], s === 'l' ? [0.2, 0.24, 0.44] : [0.24, 0.3, 0.9], 44], ['thigh', ['thigh'], [0.25, 0.76, -0.03], [0.24, 0.42, 0.28], 48], ['shin', ['shin', 'foot'], [0.28, 0.3, -0.02], [0.3, 0.54, 0.46], 52]]))],
    joints: [['pelvis', 'chest', 'spine', 0.55], ['chest', 'ram', 'ram', 0.2], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.3], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.3], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.32], ['shin_l', 'shin_r', 0.36], ['chest', 'ram', 0.45], ['pelvis', 'ram', 0.45], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.85], ['chest', `thigh_${s}`, 0.6], ['chest', `forearm_${s}`, 0.52], ['pelvis', `forearm_${s}`, 0.42], ['pelvis', `shin_${s}`, 0.45]])],
  },
  usher: {
    parts: [['pelvis', ['pelvis'], [0, 0.90, 0.03], [0.24, 0.16, 0.18], 12], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.24, 0.02], [0.34, 0.34, 0.24], 28], ['head', ['neck', 'head', 'eye'], [0, 1.58, -0.03], [0.2, 0.26, 0.2], 6], ['guard', ['guard', 'wing_l', 'wing_r'], [0, 1.16, 0.235], [0.36, 0.52, 0.05], 9],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.225, 1.215, 0.025], [0.09, 0.27, 0.1], 3.5], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'rifle!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.25, 0.90, 0.0] : [0.25, 0.89, -0.14], s === 'l' ? [0.1, 0.34, 0.12] : [0.09, 0.24, 0.6], 6], ['thigh', ['thigh'], [0.10, 0.68, -0.01], [0.11, 0.38, 0.13], 6], ['shin', ['shin', 'foot'], [0.108, 0.26, -0.01], [0.11, 0.46, 0.24], 7]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.9], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.3], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.2]])],
    apart: [['head', 'pelvis', 0.5], ['thigh_l', 'thigh_r', 0.14], ['shin_l', 'shin_r', 0.13], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.5], ['chest', `thigh_${s}`, 0.34], ['chest', `forearm_${s}`, 0.28], ['pelvis', `forearm_${s}`, 0.2], ['pelvis', `shin_${s}`, 0.32]])],
  },
  registrar: {
    parts: [['pelvis', ['pelvis'], [0, 0.98, 0.05], [0.46, 0.26, 0.36], 110], ['chest', ['chest', 'spine', 'neck', 'pauldron_l', 'pauldron_r'], [0, 1.50, 0.03], [0.84, 0.62, 0.56], 350], ['head', ['head', 'eye'], [0, 1.92, -0.28], [0.3, 0.26, 0.34], 26], ['ledger', ['ledger', 'leaf'], [0, 0.82, -0.88], [2.0, 1.6, 0.16], 170],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.54, 1.43, 0.06], [0.2, 0.42, 0.22], 28], ['forearm', s === 'l' ? ['forearm', 'hand'] : ['forearm', 'hand', 'punch!', 'muzzle!'], s === 'l' ? [0.55, 1.13, -0.05] : [0.59, 1.08, -0.28], s === 'l' ? [0.2, 0.24, 0.42] : [0.24, 0.3, 0.8], 46], ['thigh', ['thigh'], [0.23, 0.72, -0.02], [0.22, 0.42, 0.26], 46], ['shin', ['shin', 'foot'], [0.25, 0.28, -0.02], [0.28, 0.5, 0.44], 50]]))],
    joints: [['pelvis', 'chest', 'spine', 0.55], ['chest', 'head', 'head', 0.6], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.3], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.3], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.3], ['shin_l', 'shin_r', 0.34], ['head', 'pelvis', 0.7], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.8], ['chest', `thigh_${s}`, 0.56], ['chest', `forearm_${s}`, 0.5], ['pelvis', `forearm_${s}`, 0.4], ['pelvis', `shin_${s}`, 0.42]])],
  },
  rigger: {
    parts: [['pelvis', ['pelvis'], [0, 0.92, 0.03], [0.24, 0.16, 0.18], 14], ['chest', ['chest', 'spine', 'reel', 'pauldron_l', 'pauldron_r'], [0, 1.27, 0.06], [0.34, 0.34, 0.44], 40], ['head', ['neck', 'head', 'eye'], [0, 1.6, -0.08], [0.22, 0.24, 0.26], 7],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.255, 1.23, 0.03], [0.09, 0.32, 0.1], 4], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'rifle!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.28, 0.86, 0.0] : [0.28, 0.87, -0.14], s === 'l' ? [0.11, 0.4, 0.13] : [0.1, 0.26, 0.64], 7], ['thigh', ['thigh'], [0.122, 0.74, -0.07], [0.11, 0.32, 0.16], 6], ['shin', ['shin'], [0.13, 0.45, 0], [0.09, 0.3, 0.3], 5], ['foot', ['foot', 'toe'], [0.13, 0.16, 0.04], [0.12, 0.28, 0.28], 4.5]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.9], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.2], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.1], [`shin_${s}`, `foot_${s}`, `foot_${s}`, 0.9]])],
    apart: [['head', 'pelvis', 0.5], ['thigh_l', 'thigh_r', 0.15], ['shin_l', 'shin_r', 0.13], ['foot_l', 'foot_r', 0.16], ...['l', 'r'].flatMap((s) => [['chest', `foot_${s}`, 0.56], ['chest', `shin_${s}`, 0.46], ['chest', `thigh_${s}`, 0.36], ['chest', `forearm_${s}`, 0.3], ['pelvis', `forearm_${s}`, 0.22], ['pelvis', `foot_${s}`, 0.28], ['head', `shin_${s}`, 0.28]])],
  },
  adjuster: {
    parts: [['pelvis', ['pelvis'], [0, 0.98, 0.05], [0.42, 0.24, 0.34], 60], ['chest', ['chest', 'spine', 'neck', 'pauldron_l', 'pauldron_r'], [0, 1.55, 0.03], [0.84, 0.56, 0.6], 190], ['head', ['head', 'eye'], [0, 2.0, -0.22], [0.34, 0.36, 0.36], 20], ['block', ['block'], [0, 1.12, -0.86], [0.94, 0.66, 0.66], 420],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.55, 1.44, 0.06], [0.22, 0.42, 0.24], 26], ['forearm', ['forearm', 'hand'], [0.56, 1.02, -0.14], [0.24, 0.34, 0.52], 40], ['thigh', ['thigh'], [0.24, 0.72, -0.02], [0.22, 0.42, 0.26], 38], ['shin', ['shin', 'foot'], [0.26, 0.28, -0.02], [0.28, 0.5, 0.46], 34]]))],
    joints: [['pelvis', 'chest', 'spine', 0.6], ['chest', 'head', 'head', 0.6], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.4], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.4], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.3], ['shin_l', 'shin_r', 0.34], ['head', 'pelvis', 0.74], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.8], ['chest', `thigh_${s}`, 0.56], ['chest', `forearm_${s}`, 0.5], ['pelvis', `forearm_${s}`, 0.4], ['pelvis', `shin_${s}`, 0.42]])],
  },
  diver: {
    parts: [['pelvis', ['pelvis'], [0, 0.98, 0.03], [0.42, 0.22, 0.36], 110], ['chest', ['chest', 'spine', 'neck', 'drum', 'muzzle', 'pauldron_l', 'pauldron_r'], [0, 1.46, 0.02], [0.62, 0.56, 0.56], 330], ['head', ['head', 'eye', 'lamp'], [0, 1.97, 0], [0.42, 0.44, 0.44], 70], ['hook', ['hook', 'shackle'], [0, 1.1, -0.54], [0.22, 0.22, 0.22], 14], ['float', ['float'], [0, 8.24, 0.3], [0.42, 0.34, 0.42], 9],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.45, 1.42, 0.06], [0.18, 0.4, 0.2], 26], ['forearm', s === 'l' ? ['forearm', 'hand', 'gaff!'] : ['forearm', 'hand'], [0.48, 1.03, -0.06], [0.2, 0.36, 0.36], 40], ['thigh', ['thigh'], [0.2, 0.72, -0.02], [0.2, 0.42, 0.24], 46], ['shin', ['shin', 'foot'], [0.22, 0.28, -0.02], [0.24, 0.5, 0.44], 62]]))],
    joints: [['pelvis', 'chest', 'spine', 0.55], ['chest', 'head', 'head', 0.4], ['chest', 'hook', 'hook', 1.2], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.3], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.3], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.28], ['shin_l', 'shin_r', 0.32], ['head', 'pelvis', 0.8], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.8], ['chest', `thigh_${s}`, 0.54], ['chest', `forearm_${s}`, 0.46], ['pelvis', `forearm_${s}`, 0.38], ['pelvis', `shin_${s}`, 0.42]])],
  },
  packer: {
    parts: [['pelvis', ['pelvis'], [0, 0.93, 0.04], [0.26, 0.18, 0.22], 16], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.28, 0.03], [0.4, 0.36, 0.3], 34], ['head', ['neck', 'head', 'eye'], [0, 1.61, -0.05], [0.22, 0.26, 0.24], 7], ['spike', ['spike', 'spike_tip'], [0, 0.62, 0.21], [0.1, 0.6, 0.1], 9],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.25, 1.26, 0.04], [0.1, 0.28, 0.1], 5], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'gun!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.28, 0.93, 0] : [0.27, 0.94, -0.2], s === 'l' ? [0.12, 0.4, 0.14] : [0.12, 0.26, 0.7], 9], ['thigh', ['thigh'], [0.125, 0.71, -0.02], [0.13, 0.38, 0.15], 8], ['shin', ['shin', 'foot'], [0.14, 0.2, 0], [0.12, 0.4, 1.0], 15]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ['pelvis', 'spike', 'spike', 0.5], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.9], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.3], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.2]])],
    apart: [['head', 'pelvis', 0.5], ['thigh_l', 'thigh_r', 0.15], ['shin_l', 'shin_r', 0.16], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.55], ['chest', `thigh_${s}`, 0.36], ['chest', `forearm_${s}`, 0.3], ['pelvis', `forearm_${s}`, 0.22], ['pelvis', `shin_${s}`, 0.36]])],
  },
  sealer: {
    parts: [['pelvis', ['pelvis', 'coat_p'], [0, 1.0, 0.05], [0.5, 0.28, 0.4], 130], ['chest', ['chest', 'spine', 'coat_c', 'pauldron_l', 'pauldron_r'], [0, 1.56, 0.02], [0.86, 0.62, 0.6], 380], ['head', ['neck', 'head', 'eye', 'coat_h'], [0, 1.96, -0.24], [0.32, 0.28, 0.36], 30], ['tank', ['tank', 'core'], [0, 1.6, 0.46], [0.5, 0.86, 0.5], 90],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.57, 1.5, 0.06], [0.2, 0.42, 0.22], 34], ['forearm', s === 'l' ? ['forearm', 'hand'] : ['forearm', 'hand', 'lance!', 'hand_ik!', 'muzzle!'], s === 'l' ? [0.58, 1.17, 0] : [0.56, 1.12, -0.42], s === 'l' ? [0.2, 0.38, 0.32] : [0.2, 0.28, 1.4], 55], ['thigh', ['thigh'], [0.265, 0.76, -0.03], [0.24, 0.42, 0.28], 60], ['shin', ['shin', 'foot'], [0.29, 0.3, 0], [0.28, 0.54, 0.5], 78]]))],
    joints: [['pelvis', 'chest', 'spine', 0.5], ['chest', 'head', 'neck', 0.5], ['chest', 'tank', 'tank', 0.12], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.3], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.3], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.0], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]])],
    apart: [['thigh_l', 'thigh_r', 0.32], ['shin_l', 'shin_r', 0.38], ['head', 'pelvis', 0.7], ['tank', 'pelvis', 0.55], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.8], ['chest', `thigh_${s}`, 0.54], ['chest', `forearm_${s}`, 0.5], ['pelvis', `forearm_${s}`, 0.42], ['pelvis', `shin_${s}`, 0.44], ['tank', `shin_${s}`, 0.7]])],
  },
  jumper: {
    parts: [['pelvis', ['pelvis'], [0, 0.9, 0.02], [0.24, 0.18, 0.2], 14], ['chest', ['chest', 'spine', 'pauldron_l', 'pauldron_r'], [0, 1.25, 0.0], [0.38, 0.34, 0.3], 34], ['drum', ['drum'], [0, 1.29, 0.3], [0.4, 0.4, 0.4], 26], ['head', ['neck', 'head', 'eye'], [0, 1.6, -0.08], [0.26, 0.3, 0.26], 8],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.255, 1.2, 0.03], [0.1, 0.3, 0.1], 5], ['forearm', s === 'l' ? ['forearm', 'hand', 'claw_a!', 'claw_b!'] : ['forearm', 'hand', 'rifle!', 'muzzle!', 'hand_ik!'], s === 'l' ? [0.28, 0.82, 0] : [0.28, 0.85, -0.14], s === 'l' ? [0.12, 0.42, 0.14] : [0.11, 0.28, 0.6], 8], ['thigh', ['thigh'], [0.125, 0.69, -0.03], [0.12, 0.34, 0.14], 7], ['shin', ['shin', 'foot'], [0.135, 0.25, -0.02], [0.13, 0.46, 0.26], 10]]))],
    joints: [['pelvis', 'chest', 'spine', 0.8], ['chest', 'head', 'neck', 1.0], ['chest', 'drum', 'drum', 0.15], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.9], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.5], ['pelvis', `thigh_${s}`, `thigh_${s}`, 1.3], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.2]])],
    apart: [['head', 'pelvis', 0.5], ['drum', 'pelvis', 0.4], ['thigh_l', 'thigh_r', 0.15], ['shin_l', 'shin_r', 0.16], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 0.55], ['chest', `thigh_${s}`, 0.36], ['chest', `forearm_${s}`, 0.3], ['pelvis', `forearm_${s}`, 0.22], ['pelvis', `shin_${s}`, 0.36]])],
  },
  bulwark: {
    parts: [['pelvis', ['pelvis'], [0, 1.1, 0.06], [0.62, 0.36, 0.5], 260], ['chest', ['chest', 'spine', 'neck', 'head', 'eye', 'pauldron_l', 'pauldron_r', 'lid_l', 'lid_r', 'core'], [0, 1.95, 0.05], [1.2, 0.85, 0.95], 700],
      ...['l', 'r'].flatMap((s) => limb(s, s === 'l' ? -1 : 1, [['upperarm', ['upperarm'], [0.78, 1.76, 0.05], [0.3, 0.5, 0.32], 90], ['forearm', s === 'l' ? ['forearm', 'hand'] : ['forearm', 'hand', 'muzzle!'], s === 'l' ? [0.85, 1.34, -0.05] : [0.86, 1.28, -0.35], s === 'l' ? [0.28, 0.45, 0.45] : [0.34, 0.42, 1.2], 130], ['thigh', ['thigh'], [0.32, 0.84, -0.02], [0.32, 0.46, 0.36], 110], ['shin', ['shin', 'foot'], [0.35, 0.3, 0.0], [0.42, 0.56, 0.6], 120]])), ['shield', ['shield'], [-0.5, 1.22, -0.62], [1.3, 1.75, 0.14], 190]],
    joints: [['pelvis', 'chest', 'spine', 0.5], ...['l', 'r'].flatMap((s) => [['chest', `upperarm_${s}`, `upperarm_${s}`, 1.3], [`upperarm_${s}`, `forearm_${s}`, `forearm_${s}`, 1.2], ['pelvis', `thigh_${s}`, `thigh_${s}`, 0.9], [`thigh_${s}`, `shin_${s}`, `shin_${s}`, 1.0]]), ['forearm_l', 'shield', 'shield', 0.5]],
    apart: [['thigh_l', 'thigh_r', 0.42], ['shin_l', 'shin_r', 0.46], ['chest', 'shield', 0.72], ['pelvis', 'shield', 0.5], ...['l', 'r'].flatMap((s) => [['chest', `shin_${s}`, 1.0], ['chest', `thigh_${s}`, 0.72], ['chest', `forearm_${s}`, 0.78], ['pelvis', `forearm_${s}`, 0.6], ['pelvis', `shin_${s}`, 0.55]])],
  },
};
const mid = (J, a, b, t = 0.5) => [0, 1, 2].map((k) => J[a][k] * (1 - t) + J[b][k] * t);
const span = (J, a, b) => Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]);
/** Parts of a many-legged robot, measured from its joint table. */
function crawler(J, core, ids, m1, m2, limits, thick = 0.09) {
  const parts = [...core], joints = []; for (const i of ids) { const f = `femur_${i}`, t = `tibia_${i}`, p = `tip_${i}`; parts.push([f, [f, `coxa_${i}`], mid(J, f, t), [thick, span(J, f, t) * 0.7, thick], m1], [t, [t, p], mid(J, t, p, 0.45), [thick * 0.89, span(J, t, p) * 0.8, thick * 0.89], m2]); joints.push([core[0][0], f, `coxa_${i}`, limits[0]], [f, t, t, limits[1]]); } return { parts, joints };
}
const IDS4 = ['fl', 'fr', 'bl', 'br'];
export function wreckDefs(J) {
  const sk = crawler(J.skitter, [['body', ['body', 'tail'], [0, 0.38, 0.08], [0.4, 0.2, 0.62], 24], ['head', ['head', 'eye', 'mandible_l', 'mandible_r'], [0, 0.35, -0.38], [0.26, 0.16, 0.26], 8]], ['fl', 'fr', 'bl', 'br'], 2.4, 2.6, [1.2, 1.2]); sk.joints.unshift(['body', 'head', 'head', 0.6]);
  const la = crawler(J.lancer, [['body', ['body'], [0, 1.32, 0], [0.34, 0.22, 0.34], 40], ['gun', ['gun', 'turret', 'muzzle', 'eye', 'cell'], [0, 1.72, -0.2], [0.34, 0.36, 1.5], 45]], ['a', 'b', 'c'], 7, 11, [1.1, 1.3]); la.joints.unshift(['body', 'gun', 'turret', 0.5]);
  const wa = { parts: [['body', ['body', 'gun', 'muzzle'], [0, -0.02, 0], [0.3, 0.26, 0.5], 26], ['head', ['head', 'eye'], [0, -0.02, -0.34], [0.2, 0.2, 0.2], 6], ['duct_l', ['duct_l', 'fan_l'], [-0.36, 0.05, 0], [0.4, 0.14, 0.42], 9], ['duct_r', ['duct_r', 'fan_r'], [0.36, 0.05, 0], [0.4, 0.14, 0.42], 9], ['tail', ['tail', 'fan_t'], [0, 0.05, 0.42], [0.2, 0.18, 0.4], 6]], joints: [['body', 'head', 'head', 0.4], ['body', 'duct_l', 'duct_l', 0.3], ['body', 'duct_r', 'duct_r', 0.3], ['body', 'tail', 'tail', 0.3]] };
  const th = crawler(J.thumper, [['body', ['body'], [0, 0.62, 0.02], [0.44, 0.24, 0.5], 90], ['turret', ['turret', 'hatch', 'core', 'eye'], [0, 1.0, 0.14], [0.56, 0.52, 0.8], 130], ['tube', ['tube', 'muzzle'], [0, 1.0, -0.45], [0.24, 0.24, 1.2], 70]], ['a', 'b', 'c'], 12, 20, [0.9, 1.2]); th.joints.unshift(['body', 'turret', 'turret', 0.35], ['turret', 'tube', 'tube', 0.9]);
  const co = crawler(J.coupler, [['body', ['body', 'core'], [0, 0.72, 0.08], [0.8, 0.36, 1.6], 420], ['drum', ['drum'], [0, 1.2, 0.26], [0.6, 0.6, 0.6], 170], ['head', ['head', 'eye', 'muzzle'], [0, 0.92, -0.86], [0.42, 0.48, 0.42], 90], ['hook', ['hook', 'shackle'], [0, 0.72, -1.3], [0.08, 0.3, 0.42], 22], ['cowl_l', ['cowl_l'], [-0.41, 1.06, -0.33], [0.26, 0.24, 0.7], 26], ['cowl_r', ['cowl_r'], [0.41, 1.06, -0.33], [0.26, 0.24, 0.7], 26]], ['fl', 'fr', 'bl', 'br'], 34, 48, [0.9, 1.2], 0.16); co.joints.unshift(['body', 'drum', 'drum', 0.1], ['body', 'head', 'head', 0.4], ['head', 'hook', 'hook', 1.2], ['body', 'cowl_l', 'cowl_l', 0.15], ['body', 'cowl_r', 'cowl_r', 0.15]);
  const le = crawler(J.legger, [['body', ['body', 'gun', 'dart', 'muzzle'], [0, 1.22, 0], [0.4, 0.34, 1.0], 58], ['head', ['head', 'eye'], [0, 1.43, -0.55], [0.18, 0.28, 0.2], 7]], ['fl', 'fr', 'bl', 'br'], 5, 9, [1.1, 1.3]); le.joints.unshift(['body', 'head', 'head', 0.5]);
  const cd = crawler(J.condenser, [['body', ['body'], [0, 1.05, 0.04], [0.8, 0.3, 1.04], 420], ['rack', ['rack', 'fill', 'muzzle'], [0, 1.62, 0.1], [0.8, 0.84, 0.96], 260], ['head', ['head', 'eye'], [0, 1.32, -0.68], [0.34, 0.32, 0.46], 40], ['rod', ['rod', 'rod_tip'], [0.46, 1.2, -0.86], [0.12, 0.12, 1.2], 24]], IDS4, 34, 30, [0.9, 1.2], 0.16); for (const i of IDS4) { const [x, y, z] = J.condenser[`foot_${i}`]; cd.parts.push([`foot_${i}`, [`foot_${i}`], [x, y - 0.23, z], [0.3, 0.44, 0.3], 28]); cd.joints.push([`tibia_${i}`, `foot_${i}`, `foot_${i}`, 0.5]); } cd.joints.unshift(['body', 'rack', 'rack', 0.08], ['body', 'head', 'head', 0.4], ['body', 'rod', 'rod', 0.8]);
  const arm = (i) => [[`upperarm_${i}`, [`upperarm_${i}`], mid(J.mender, `upperarm_${i}`, `forearm_${i}`), [0.07, 0.2, 0.07], 2], [`forearm_${i}`, [`forearm_${i}`, `claw_${i}`], mid(J.mender, `forearm_${i}`, `claw_${i}`), [0.07, 0.22, 0.08], 2]];
  const me = { parts: [['body', ['body', 'fan', 'core'], [0, 0.08, 0], [0.5, 0.34, 0.5], 24], ['head', ['head', 'eye', 'muzzle'], [0, -0.09, -0.22], [0.2, 0.2, 0.22], 5], ...['l', 'r', 'c'].flatMap(arm)], joints: [['body', 'head', 'head', 0.5], ...['l', 'r', 'c'].flatMap((i) => [['body', `upperarm_${i}`, `upperarm_${i}`, 1.2], [`upperarm_${i}`, `forearm_${i}`, `forearm_${i}`, 1.2]])] };
  const all = { ...BIPED, skitter: sk, lancer: la, wasp: wa, thumper: th, mender: me, coupler: co, legger: le, condenser: cd }; for (const t in PLATES) all[t] = { ...all[t], plates: PLATES[t].map((q) => q.def) }; return all;
}

const G = -17, KICK = 8, MU = 0.75, SUB = 3, WIND = 26, ONE = new Vector3(1, 1, 1);
const _v = new Vector3(), _r = new Vector3(), _ra = new Vector3(), _rb = new Vector3(), _n = new Vector3(), _c = new Vector3(), _x = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _m = new Matrix4(), _m2 = new Matrix4();
/** Rotate q by the small rotation (x,y,z)*2k. */
const spin = (q, x, y, z, k) => { const a = x * k, b = y * k, c = z * k, qx = q.x, qy = q.y, qz = q.z, qw = q.w; q.set(qx + a * qw + b * qz - c * qy, qy + b * qw + c * qx - a * qz, qz + c * qw + a * qy - b * qx, qw - a * qx - b * qy - c * qz).normalize(); };

class Part {
  constructor([name, js, c, s, m], rig) {
    this.name = name; this.base = rig.node(js[0]); const o = rig.rest(js[0]); this.off = new Vector3(c[0] - o.x, c[1] - o.y, c[2] - o.z); this.m = m; this.im = 1 / m; const R = (this.R = Math.hypot(...s) / 2); this.ii = 1 / (0.45 * m * R * R); this.area = Math.max(s[0] * s[1], s[1] * s[2], s[0] * s[2]);
    this.p = new Vector3(); this.q = new Quaternion(); this.v = new Vector3(); this.w = new Vector3(); this.pp = new Vector3(); this.pq = new Quaternion(); this.nodes = []; const hx = s[0] / 2, hy = s[1] / 2, hz = s[2] / 2, r = (this.rad = Math.min(hx, hy, hz) * 0.7);
    this.pts = []; for (let i = 0; i < 8; i++) this.pts.push(new Vector3((i & 1 ? 1 : -1) * (hx - r), (i & 2 ? 1 : -1) * (hy - r), (i & 4 ? 1 : -1) * (hz - r))); this.hitN = new Vector3(); this.hitV = 0; this.touch = false; /** seconds spent on the salt */ this.salt = 0; this.gone = false; /** not attached to anything */ this.alone = false;
  }
}

export class Wrecks {
  constructor(sys, defs) { this.sys = sys; this.defs = defs; this.list = []; this.noise = 0; }
  /**
   * Hand a robot (or only the named parts of one that is still standing) to the simulation.
   * breaks: 'all' or the names of parts that come off. impulse: {at, dir, k} in platform space, k in kg m/s. burst: {at, k, up}.
   * topple: {x, z, k} makes the whole body fall over in that direction, turning about its feet at k rad/s.
   */
  add(robot, { only = null, breaks = [], impulse = null, burst = null, topple = null, fling = null, stiff = 0.4, limp = false, life = 26, /** Frozen in: it stands as it is until the ice goes. */ still = false } = {}) {
    const rig = robot.rig, def = this.defs[rig.type], P = robot.platform, parts = [], by = {}, owner = new Map();
    if (only) this._room(); for (const d of only && def.plates ? [...def.plates, ...def.parts] : def.parts) { if (only && !only.includes(d[0])) continue; const base = rig.node(d[1][0]); if (!base || base.userData.loose) continue; const p = new Part(d, rig); parts.push(p); by[p.name] = p; for (const j of d[1]) if (rig.node(j)) owner.set(rig.node(j), p); }
    if (!parts.length) return null; const W = { robot, rig, P, nav: this.sys.nav(P), parts, joints: [], t: 0, still: 0, asleep: false, stiff, limp, fade: 0, whole: !only, done: false, /** Seconds until it fades. */ life };
    for (const o of rig.list) { if (o.userData.loose) continue; let a = o; while (a !== rig.root && !owner.has(a)) a = a.parent; const p = owner.get(a); if (p) p.nodes.push({ o, rel: new Matrix4() }); }
    for (const p of parts) { _m.multiplyMatrices(P.inv, p.base.matrixWorld).decompose(p.p, p.q, _v); p.p.add(_v.copy(p.off).applyQuaternion(p.q)); _m2.compose(p.p, p.q, ONE).invert(); for (const n of p.nodes) { n.rel.multiplyMatrices(P.inv, n.o.matrixWorld).premultiply(_m2); n.o.userData.loose = true; } p.v.set(robot.vel.x, robot.vy ?? 0, robot.vel.z); }
    for (const [a, b, piv, max] of def.joints) { const A = by[a], B = by[b], N = rig.node(piv); if (!A || !B || !N || breaks === 'all' || breaks.includes(b)) continue; _x.setFromMatrixPosition(N.matrixWorld).applyMatrix4(P.inv); const j = { a: A, b: B, ra: _x.clone().sub(A.p).applyQuaternion(_q.copy(A.q).conjugate()), rb: _x.clone().sub(B.p).applyQuaternion(_q2.copy(B.q).conjugate()), max }; _q.copy(A.q).conjugate().multiply(B.q); j.max = Math.max(max, 2 * Math.acos(Math.min(1, Math.abs(_q.w))) + 0.05); W.joints.push(j); }
    for (const p of parts) p.alone = !W.joints.some((j) => j.a === p || j.b === p); W.apart = (def.apart ?? []).filter(([a, b]) => by[a] && by[b]).map(([a, b, d]) => ({ a: by[a], b: by[b], d }));
    if (topple) { const l = Math.hypot(topple.x, topple.z) || 1, x = topple.x / l, z = topple.z / l; _n.set(z, 0, -x).multiplyScalar(topple.k); for (const p of parts) { _r.set(p.p.x - robot.pos.x, p.p.y - robot.pos.y, p.p.z - robot.pos.z); p.v.add(_c.crossVectors(_n, _r)); p.w.add(_n); } } if (fling) for (const p of parts) { p.v.add(fling); p.w.x += fling.z * 0.35; p.w.z -= fling.x * 0.35; } if (burst) this._burst(W, burst); if (impulse) this._push(W, impulse); W.asleep = still; W.frozen = still; rig.cull(false); this.list.push(W); this._place(W); return W;
  }
  /** At most this many loose pieces of standing robots; the oldest go. */
  _room(max = 12) { let n = 0; for (const W of this.list) if (!W.whole && !W.done) n++; for (const W of this.list) { if (n < max) return; if (!W.whole && !W.done) { W.done = true; n--; } } }
  _push(W, { at, dir, k }) { let best = null, bd = 9; for (const p of W.parts) { const d = p.p.distanceTo(at) - p.R * 0.6; if (d < bd) { bd = d; best = p; } } if (!best) return; const dv = Math.min(k * best.im, 9); best.v.addScaledVector(dir, dv); best.w.add(_r.subVectors(at, best.p).cross(_v.copy(dir).multiplyScalar(dv * 2.2 / (best.R * best.R + 0.05)))).clampLength(0, 18); for (const p of W.parts) if (p !== best) p.v.addScaledVector(dir, Math.min(2.2, k * 0.012)); }
  _burst(W, { at, k, up = 2.5 }) { const R = Math.random; for (const p of W.parts) { _d.subVectors(p.p, at); const d = Math.max(0.35, _d.length()); _d.multiplyScalar(1 / d); p.v.addScaledVector(_d, (k * (0.7 + R() * 0.6)) / (1 + d * 0.8) / Math.cbrt(p.m / 20)); p.v.y += up * (0.5 + R()) / Math.cbrt(p.m / 20); const s = 14 / Math.cbrt(p.m / 12); p.w.set((R() - 0.5) * s, (R() - 0.5) * s, (R() - 0.5) * s); } }
  /** The floor under them moves: let them settle again. */
  rouse(P) { for (const W of this.list) if (W.P === P) { W.asleep = false; W.still = -1.5; } }
  /** Forget everything that uses this robot's joints. */
  drop(robot) { this.list = this.list.filter((W) => W.robot !== robot); }

  update(dt) {
    this.noise = Math.max(0, this.noise - dt); let bodies = 0; for (const W of this.list) if (W.whole) bodies++;
    for (const W of this.list) {
      W.t += dt; const air = W.nav.ship ? W.P.def.fall - 45 : W.nav.cut ? W.P.def.fall - 6 : W.nav.works ? -9 : -W.P.position.y - 4; if (W.nav.ship) this.sys.ship.sweep(W, dt); else if (W.nav.cut) this.sys.cut.sink(W, dt); else if (W.nav.works) this.sys.works.sink(W, dt); if (!W.asleep) { const h = Math.min(dt, 1 / 30) / SUB; if (h > 1e-6) for (let i = 0; i < SUB; i++) this._step(W, h); this._rest(W, dt); }
      // Wrecks lie around for a while. The oldest go first, then those far from the player.
      const far = this.sys.player.pos.distanceTo(_v.copy(W.parts[0].p).applyMatrix4(W.P.matrix)) > 55; if (W.fade > 0 || (W.whole ? W.t > W.life || (bodies > 7 && W.t > 5) || (far && W.t > 4) || !W.P.enabled : W.t > 14)) { if (!W.fade && W.whole) bodies--; W.fade += dt / 0.9; if (W.whole) for (const m of W.rig.mats) m.fade = clamp(W.fade, 0, 1); }
      let all = true; for (const p of W.parts) { if (p.salt > 1.6 || p.p.y < air) p.gone = true; all &&= p.gone; } this._place(W); if (W.fade >= 1 || all) W.done = true;
    }
    for (let i = this.list.length - 1; i >= 0; i--) { const W = this.list[i]; if (!W?.done) continue; this.list.splice(i, 1); if (W.whole) this.sys.retire(W.robot); else for (const p of W.parts) for (const n of p.nodes) n.o.matrixWorld.makeScale(0, 0, 0); }
  }
  _step(W, h) {
    const { parts, joints, nav, P } = W, deck = P.size[1], salt = (nav.cut || nav.works ? this.sys.ctx.physics.groundY : 0) - P.position.y, inv = 1 / h, wind = (W.wind = this.sys.ctx.convoy.still ? 0 : 1);
    for (const p of parts) {
      if (p.gone) continue; const hgt = p.p.y - deck, air = p.touch ? 0.25 : smoothstep(-0.4, 1.2, hgt), late = p.alone && p.m < 40 ? smoothstep(3.5, 7, W.t) : 0; p.v.y += G * h; if (hgt > -1 && wind) p.v.z += Math.min(9, 340 * p.area * p.im * air + late * 9) * h; p.v.multiplyScalar(1 - 0.12 * h); p.w.multiplyScalar(1 - 0.5 * h).clampLength(0, 26);
      p.pp.copy(p.p); p.pq.copy(p.q); p.p.addScaledVector(p.v, h); spin(p.q, p.w.x, p.w.y, p.w.z, 0.5 * h); p.touch = false; p.hitV = 0;
    }
    for (const j of joints) this._joint(j);
    for (const { a, b, d } of W.apart) { _d.subVectors(a.p, b.p); const l2 = _d.lengthSq(); if (l2 >= d * d || l2 < 1e-8) continue; const l = Math.sqrt(l2), k = ((d - l) / l / (a.im + b.im)) * 0.35; a.p.addScaledVector(_d, k * a.im); a.pp.addScaledVector(_d, k * a.im * 0.9); b.p.addScaledVector(_d, -k * b.im); b.pp.addScaledVector(_d, -k * b.im * 0.9); /* moves them apart without throwing them */ }
    for (const p of parts) if (!p.gone) this._contacts(p, nav, salt, h, wind);
    for (const p of parts) {
      if (p.gone) continue; p.v.subVectors(p.p, p.pp).multiplyScalar(inv); if (p.touch && p.v.y > KICK) p.v.y = KICK; /* a piece pushed out of the ground is not fired into the sky */ _q.copy(p.q).multiply(_q2.copy(p.pq).conjugate()); const s = (_q.w < 0 ? -2 : 2) * inv; p.w.set(_q.x * s, _q.y * s, _q.z * s);
      if (p.hitV < -1.6) { const vn = p.v.dot(p.hitN), want = -p.hitV * 0.26; if (vn < want) p.v.addScaledVector(p.hitN, want - vn); if (p.hitV < -3) this._clang(W, p); }
    }
    // Joint friction: seized servos at first, loose ones later.
    const k = Math.min(1, (W.t < W.stiff ? 26 : W.limp ? 2.2 : 5) * h); for (const j of joints) { const A = j.a, B = j.b; _v.subVectors(B.w, A.w).multiplyScalar(k / (A.ii + B.ii)); A.w.addScaledVector(_v, A.ii); B.w.addScaledVector(_v, -B.ii); }
  }
  _joint(j) {
    const A = j.a, B = j.b; _ra.copy(j.ra).applyQuaternion(A.q); _rb.copy(j.rb).applyQuaternion(B.q); _d.set(A.p.x + _ra.x - B.p.x - _rb.x, A.p.y + _ra.y - B.p.y - _rb.y, A.p.z + _ra.z - B.p.z - _rb.z); const c = _d.length();
    if (c > 1e-6) { _n.copy(_d).multiplyScalar(1 / c); const wa = A.im + A.ii * _c.crossVectors(_ra, _n).lengthSq(), wb = B.im + B.ii * _c.crossVectors(_rb, _n).lengthSq(), l = -c / (wa + wb); A.p.addScaledVector(_n, l * A.im); B.p.addScaledVector(_n, -l * B.im); _c.crossVectors(_ra, _n); spin(A.q, _c.x, _c.y, _c.z, 0.5 * l * A.ii); _c.crossVectors(_rb, _n); spin(B.q, _c.x, _c.y, _c.z, -0.5 * l * B.ii); }
    _q.copy(B.q).multiply(_q2.copy(A.q).conjugate()); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); const a = 2 * Math.acos(Math.min(1, _q.w));
    if (a > j.max) { const s = Math.sqrt(Math.max(1e-9, 1 - _q.w * _q.w)), k = ((a - j.max) * 0.6) / (A.ii + B.ii) / s, x = _q.x, y = _q.y, z = _q.z; spin(A.q, x, y, z, 0.5 * k * A.ii); spin(B.q, x, y, z, -0.5 * k * B.ii); }
  }
  _contacts(p, nav, salt, h, wind) {
    for (const o of p.pts) {
      _r.copy(o).applyQuaternion(p.q); const x = p.p.x + _r.x, y = p.p.y + _r.y, z = p.p.z + _r.z; let d = salt + p.rad - y; if (d > 0) { _n.set(0, 1, 0); if (wind) p.salt += h / 8; if (wind) p.pp.z -= (WIND - p.v.z) * h * 0.12; } else { d = nav.contact(x, y, z, p.rad, p.pp.y, _n); if (d <= 0) continue; }
      if (d > 0.03) { const x = (d - 0.03) * 0.5; p.p.addScaledVector(_n, x); p.pp.addScaledVector(_n, x); d -= x; } // started inside something: ease it out instead of firing it out
      _r.addScaledVector(_n, -p.rad); const vn = p.v.dot(_n) + _c.crossVectors(p.w, _r).dot(_n), w = p.im + p.ii * _c.crossVectors(_r, _n).lengthSq(), l = (d / w) * 0.85; p.p.addScaledVector(_n, l * p.im); _c.crossVectors(_r, _n); spin(p.q, _c.x, _c.y, _c.z, 0.5 * l * p.ii); if (!p.touch || vn < p.hitV) { p.hitV = vn; p.hitN.copy(_n); } p.touch = true;
      // Friction: undo sideways travel of the contact point, up to a share of the push.
      _x.copy(o).applyQuaternion(p.pq).addScaledVector(_n, -p.rad); _d.set(p.p.x + _r.x - p.pp.x - _x.x, p.p.y + _r.y - p.pp.y - _x.y, p.p.z + _r.z - p.pp.z - _x.z); _d.addScaledVector(_n, -_d.dot(_n)); const s = _d.length();
      if (s > 1e-6) { _d.multiplyScalar(1 / s); const f = Math.min(s, (nav.works && nav.slick ? 0.12 : MU) * d * 1.2 + 0.0004) / (p.im + p.ii * _c.crossVectors(_r, _d).lengthSq()); p.p.addScaledVector(_d, -f * p.im); _c.crossVectors(_r, _d); spin(p.q, _c.x, _c.y, _c.z, -0.5 * f * p.ii); }
    }
  }
  _clang(W, p) {
    if (this.noise > 0 || W.t < 0.05) return; this.noise = 0.09; const k = clamp(-p.hitV / 9, 0.15, 1) * clamp(p.m / 60, 0.35, 1), at = p.p.clone().addScaledVector(p.hitN, -p.R * 0.6).applyMatrix4(W.P.matrix);
    this.sys.fx('sparks', { pos: at, normal: p.hitN.clone().transformDirection(W.P.matrix), scale: 0.4 + k * 0.6, platform: W.P }); this.sys.sound('debris', { pos: at, volume: 0.35 + 0.6 * k, rate: 1.25 - 0.5 * clamp(p.m / 200, 0, 1) }); if (p.m > 300) this.sys.ctx.cameraRig.shake(0.35 * k, { pos: at, radius: 22 });
  }
  _rest(W, dt) { let e = 0, windy = false; for (const p of W.parts) if (!p.gone) { e = Math.max(e, p.v.lengthSq() + p.w.lengthSq() * p.R * p.R); windy ||= W.wind && p.alone && p.m < 40; } W.still = e < 0.03 ? W.still + dt : 0; if (W.still > 0.5 && (!windy || W.t > 14)) W.asleep = true; }
  _place(W) { for (const p of W.parts) { if (p.gone) { for (const n of p.nodes) n.o.matrixWorld.makeScale(0, 0, 0); continue; } _m.compose(p.p, p.q, ONE).premultiply(W.P.matrix); for (const n of p.nodes) n.o.matrixWorld.multiplyMatrices(_m, n.rel); } }
  clear() { for (const W of [...this.list]) if (W.whole) this.sys.retire(W.robot); this.list.length = 0; }
}
