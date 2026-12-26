// The campaign as an ordered list of beats. A beat is a checkpoint: setup() rebuilds the world for a fresh start there,
// play() is the script. Playing straight through runs play() only.
import { tail, tailMid } from './tail.js';
import { refinery, refineryMid, refineryBig, sever } from './refinery.js';
import { outriders } from './outriders.js';
import { crane, craneMid, craneBig } from './crane.js';
import { gundeck, battery } from './gundeck.js';
import { boss, boss2, boss3, ending } from './boss.js';

export const BEATS = [tail, tailMid, refinery, refineryMid, refineryBig, sever, outriders, crane, craneMid, craneBig, gundeck, battery, boss, boss2, boss3, ending];
/** Everything a player can start from. `chapter` groups them for the menu: the first of a chapter is its entry point. */
export const CHECKPOINTS = BEATS.filter((b) => b.save !== false).map(({ id, chapter, name, line }) => ({ id, chapter, name, line }));
