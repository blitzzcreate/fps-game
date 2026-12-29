// Height of the floor you walk on: the hauler decks of the two trains, the ballast of the Terminus, the street of Basin Nine, the lowest floor of a district of the pit or of a section of the ship.
import { AD, D, HD, PD, TD, YD } from '../world/layout.js';
/** A section of ground (the yard, the town) and not a car. */
export const isYard = (platform) => platform.def.train >= 3;
export const deckOf = (platform) => (platform.def.train === 7 ? AD : platform.def.train === 6 ? PD : platform.def.train === 5 ? HD : platform.def.train === 4 ? TD : isYard(platform) ? YD : D);
