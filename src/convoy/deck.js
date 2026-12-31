// Height of the floor you walk on: the hauler decks of the two trains, the ballast of the Terminus, the street of Basin Nine, the lowest floor of a district of the pit , of a section of the ship, of the Cut (its lowest bed), of the ice works, of the electric works, of the minster or of the Lodestar (her main deck).
import { AD, CD, D, HD, KD, LD, PD, SD, TD, WD, YD } from '../world/layout.js';
/** A section of ground (the yard, the town) and not a car. */
export const isYard = (platform) => platform.def.train >= 3;
export const deckOf = (platform) => (platform.def.train === 12 ? LD : platform.def.train === 11 ? KD : platform.def.train === 10 ? SD : platform.def.train === 9 ? WD : platform.def.train === 8 ? CD : platform.def.train === 7 ? AD : platform.def.train === 6 ? PD : platform.def.train === 5 ? HD : platform.def.train === 4 ? TD : isYard(platform) ? YD : D);
