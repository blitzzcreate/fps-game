// Shared constants. Changing a value here changes it for every module.
import { Vector3 } from 'three';

export const CONFIG = {
  /** Ground speed of the convoy in m/s. The convoy is static in world space; the desert scrolls towards +Z at this speed. */
  speed: 26,
  /** Height of the main hauler deck above the salt. */
  deckY: 7,
  /** Gameplay gravity (m/s^2). Tuned for feel, not realism. */
  gravity: 20,
  /** Unit vector pointing TOWARDS the sun: front-left of the convoy, about 24 degrees up. */
  sunDir: new Vector3(-0.62, 0.44, -0.65).normalize(),
  /** Late-afternoon sun colour, linear. */
  sunColor: [1.0, 0.84, 0.66],
  /** Player eye height standing / crouched. */
  eyeStand: 1.66,
  eyeCrouch: 0.86,
};

/** Physical surface types. Used by impacts, footsteps, audio and FX. */
export const SURFACES = ['metal', 'grate', 'salt', 'rubber', 'glass', 'robot', 'armor', 'shield', 'concrete', 'slag', 'brick', 'gravel', 'paving', 'plaster', 'wood', 'marble', 'lino', 'carpet', 'paper', 'rocksalt', 'rubble', 'belt', 'canvas', 'rope', 'stone', 'timber', 'mud', /* splashes only */ 'water', /* no grip */ 'ice', 'grit', 'rime', 'cork', /* a pan, dry and wet */ 'pan', 'brine', /* insulation, like 'rubber' */ 'board', 'crystal', 'slate', 'porcelain', /* salt sawn in blocks, dry and in a stream; what does not melt: granite (and gravestones), the lead of the roofs, oak; water standing on it; the gilt of the Crown */ 'saltstone', 'saltwet', 'granite', 'lead', 'oak', 'puddle', 'gilt'];

export const TEAM = { PLAYER: 'player', ENEMY: 'enemy', NEUTRAL: 'neutral' };
