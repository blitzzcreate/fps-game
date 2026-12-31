// The campaign as an ordered list of beats. A beat is a checkpoint: setup() rebuilds the world for a fresh start there,
// play() is the script. Playing straight through runs play() only.
import { tail, tailMid } from './tail.js';
import { refinery, refineryMid, refineryBig, sever } from './refinery.js';
import { outriders } from './outriders.js';
import { crane, craneMid, craneBig } from './crane.js';
import { gundeck, battery } from './gundeck.js';
import { boss, boss2, boss3 } from './boss.js';
// Part two: the Vesper.
import { brakes, crossing } from './crossing.js';
import { slagcar, slagcarMid } from './slagcar.js';
import { foundry, foundryMid, foundryRush, foundryBig } from './foundry.js';
import { casthouse, auditor, auditor2, auditor3, brake } from './auditor.js';
// Part three: the Terminus.
import { call, throat, throatMid } from './throat.js';
import { sorting, sortingMid, sortingBig } from './sorting.js';
import { depot, depotMid } from './depot.js';
import { tower, dispatch, dispatch2, dispatch3, master } from './dispatch.js';
// Part four: Basin Nine.
import { breakfast, halt, haltMid } from './halt.js';
import { rows, rowsMid, rowsBig } from './rows.js';
import { works, worksMid } from './works.js';
import { square, paymaster, paymaster2, paymaster3, whistle, ending } from './paymaster.js';
// Part five: Head Office.
import { meeting, lobby, lobbyMid } from './lobby.js';
import { records, recordsMid, recordsBig } from './records.js';
import { counting, countingMid, countingBig } from './counting.js';
import { boardroom, chairman, chairman2, chairman3, gavel } from './chairman.js';
// Part six: Number One Pit.
import { subsidence, landing, landingMid } from './landing.js';
import { beltroad, beltroadMid, beltroadBig } from './beltroad.js';
import { rooms, roomsMid, roomsBig } from './rooms.js';
import { face, numberone, numberone2, numberone3, bell } from './face.js';
// Part seven: the Underwriter.
import { shadow, skiff, skiffMid } from './skiff.js';
import { stern, sternMid } from './stern.js';
import { keel, keelMid, keelBig } from './keel.js';
import { back, backMid, backBig } from './back.js';
import { bow, underwriter, underwriter2, underwriter3, settlement } from './bow.js';
// Part eight: the Receiver.
import { midnight, wharf, wharfMid } from './wharf.js';
import { flight, flightMid, flightBig } from './flight.js';
import { dock, dockMid, dockBig, basin } from './dock.js';
import { receiver, receiver2, receiver3, ebb } from './harbour.js';
// Part nine: the Trustee.
import { frost, mole, moleMid } from './mole.js';
import { tankroom, tankroomMid, tankroomBig } from './tankroom.js';
import { coldstore, coldstoreMid, coldstoreBig, plant } from './coldstore.js';
import { trustee, trustee2, trustee3, thaw } from './pond.js';
// Part ten: the Charge.
import { demand, panfield, panfieldMid } from './panfield.js';
import { cellhouse, cellhouseMid, cellhouseBig } from './cellhouse.js';
import { switchyard, switchyardMid, switchyardBig, bustunnel } from './switchyard.js';
import { charge, charge2, charge3, earth } from './beds.js';
// Part eleven: the Crown. (crossing.js is the truck between the two trains of part two; the crossing of the minster is in crown.js.)
import { letter, close, closeMid } from './close.js';
import { nave, naveMid, naveBig } from './nave.js';
import { chapter, chapterMid, chapterBig, stairfoot } from './chapter.js';
import { crown, crown2, crown3, disclaim } from './crown.js';

// Part twelve: the Lodestar, the second campaign. `ending` ends the first (stops: true): nobody plays on from there.
import { afterdeck, afterdeckMid, buoy } from './afterdeck.js';
import { wreckhold, wreckholdBig, wreckholdMid } from './wreckhold.js';
import { cabletier, cabletierBig, cabletierMid, gantry } from './cabletier.js';
import { letgo, lift, lift2, lift3 } from './lift.js';
export const BEATS = [tail, tailMid, refinery, refineryMid, refineryBig, sever, outriders, crane, craneMid, craneBig, gundeck, battery, boss, boss2, boss3, brakes, crossing, slagcar, slagcarMid, foundry, foundryMid, foundryRush, foundryBig, casthouse, auditor, auditor2, auditor3, brake, call, throat, throatMid, sorting, sortingMid, sortingBig, depot, depotMid, tower, dispatch, dispatch2, dispatch3, master, breakfast, halt, haltMid, rows, rowsMid, rowsBig, works, worksMid, square, paymaster, paymaster2, paymaster3, whistle, meeting, lobby, lobbyMid, records, recordsMid, recordsBig, counting, countingMid, countingBig, boardroom, chairman, chairman2, chairman3, gavel, subsidence, landing, landingMid, beltroad, beltroadMid, beltroadBig, rooms, roomsMid, roomsBig, face, numberone, numberone2, numberone3, bell, shadow, skiff, skiffMid, stern, sternMid, keel, keelMid, keelBig, back, backMid, backBig, bow, underwriter, underwriter2, underwriter3, settlement, midnight, wharf, wharfMid, flight, flightMid, flightBig, dock, dockMid, dockBig, basin, receiver, receiver2, receiver3, ebb, frost, mole, moleMid, tankroom, tankroomMid, tankroomBig, coldstore, coldstoreMid, coldstoreBig, plant, trustee, trustee2, trustee3, thaw, demand, panfield, panfieldMid, cellhouse, cellhouseMid, cellhouseBig, switchyard, switchyardMid, switchyardBig, bustunnel, charge, charge2, charge3, earth, letter, close, closeMid, nave, naveMid, naveBig, chapter, chapterMid, chapterBig, stairfoot, crown, crown2, crown3, disclaim, ending, buoy, afterdeck, afterdeckMid, wreckhold, wreckholdMid, wreckholdBig, cabletier, cabletierMid, cabletierBig, gantry, lift, lift2, lift3, letgo];
/** Everything a player can start from. `chapter` groups them for the menu: the first of a chapter is its entry point. */
export const CHECKPOINTS = BEATS.filter((b) => b.save !== false).map(({ id, chapter, name, line }) => ({ id, chapter, name, line }));
