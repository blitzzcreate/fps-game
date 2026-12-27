// Height of the floor you walk on: the hauler decks of the two trains, the ballast of the Terminus.
import { D, YD } from '../world/layout.js';
export const isYard = (platform) => platform.def.train === 3;
export const deckOf = (platform) => (isYard(platform) ? YD : D);
