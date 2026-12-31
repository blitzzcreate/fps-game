// The convoy you walk on: vehicle models, everything on them that moves, and the hazards built into them.
import './materials.js';
import { VehicleArt } from './vehicle.js'; import { Lamps } from './lamps.js'; import { Gantry } from './gantry.js'; import { Vents } from './vents.js'; import { Barrels } from './barrels.js'; import { Couplings } from './couplings.js'; import { endWorker } from './lod.js'; import { Ridges } from './ridges.js'; import { Slag } from './slag.js'; import { Ladles } from './ladles.js'; import { Presses } from './presses.js'; import { Brake } from './brake.js'; import { Yard } from './yard/index.js'; import { Town } from './town/index.js'; import { Office, doorFor } from './office/index.js'; import { Pit, PitDoor } from './pit/index.js'; import { Matins } from './matins.js'; import { Portals } from './portals.js'; import { Shafts } from './shafts.js'; import { Cabinets } from './cabinets.js'; import { Master } from './brake.js'; import { blockout } from './blockout.js'; import { Ropes } from './ropes.js'; import { Shutters } from './shutters.js'; import { HoistArt } from './hoistart.js'; import { OfficeArt } from './officeart.js'; import { PitArt } from './pitart.js'; import { Air } from './air/index.js'; import { ShipArt } from './shipart.js'; import { SkiffArt } from './skiffart.js'; import { Water } from './water/index.js'; import { Ice } from './ice/index.js'; import { WorksArt } from './worksart.js'; import { CanalArt } from './canalart.js'; import { BargeArt } from './bargeart.js'; import { BlockArt } from './blockart.js'; import { Current } from './current/index.js'; import { StationArt } from './stationart.js'; import { CrystalArt } from './crystalart.js'; import { Rain } from './rain/index.js'; import { MinsterArt } from './minsterart.js'; import { StoneArt } from './stoneart.js'; import { Magnet } from './magnet/index.js'; import { LodestarArt } from './lodestarart.js'; import { ScrapArt } from './scrapart.js'; import { LAST, sleep, wake } from '../core/parts.js';

export function create(ctx) {
  const lamps = new Lamps(ctx), arts = [...ctx.convoy.vehicles.values()].map((v) => new VehicleArt(ctx, v, lamps)), byId = new Map(arts.map((a) => [a.id, a])); const cars = arts.filter((a) => a.vehicle.isCar);
  const barrels = new Barrels(ctx, arts), vents = new Vents(ctx, arts), trainOf = (v) => v.def?.train ?? 1, couplings = new Couplings(ctx, cars.filter((a) => trainOf(a.vehicle) === 1)), couplings2 = new Couplings(ctx, cars.filter((a) => trainOf(a.vehicle) === 2)), ridges = new Ridges(ctx, cars), doors = new Map(), slag = new Slag(ctx, arts), ladles = new Ladles(ctx, arts), presses = new Presses(ctx, arts), brake = new Brake(ctx, byId.get('vesper')), yard = new Yard(ctx, arts), town = new Town(ctx, vents, (id, name) => byId.get(id)?.node(name) ?? null), office = new Office(ctx, (id, name) => byId.get(id)?.node(name) ?? null), pit = new Pit(ctx), matins = new Matins(ctx, lamps), portals = new Portals(ctx, arts, () => yard.wagons.list), shafts = new Shafts(ctx, byId.get('depot')), master = new Master(ctx, byId.get('tower')), cabinets = new Cabinets(ctx, byId.get('tower')), ropes = new Ropes(ctx, arts, lamps, () => town.ropeway), shutters = new Shutters(ctx), hoistArt = new HoistArt(ctx, arts, lamps, () => office.hoists), officeArt = new OfficeArt(ctx, arts, lamps, () => api), pitArt = new PitArt(ctx, arts, lamps, () => api), air = new Air(ctx), shipArt = new ShipArt(ctx, arts, lamps, () => api), skiffArt = new SkiffArt(ctx), water = new Water(ctx), canalArt = new CanalArt(ctx, arts, lamps, () => api), bargeArt = new BargeArt(ctx, arts), ice = new Ice(ctx), worksArt = new WorksArt(ctx, arts, lamps, () => api), blockArt = new BlockArt(ctx, arts), current = new Current(ctx), stationArt = new StationArt(ctx, arts, lamps, () => api), crystalArt = new CrystalArt(ctx, arts, () => api), rain = new Rain(ctx), minsterArt = new MinsterArt(ctx, arts, lamps, () => api), stoneArt = new StoneArt(ctx, arts, () => api), magnet = new Magnet(ctx), lodestarArt = new LodestarArt(ctx, arts, lamps, () => api), scrapArt = new ScrapArt(ctx, arts, () => api); let gantry = null, needEmitters = true;
  for (const a of arts) for (const c of a.platform.colliders) if ((c.kind === 'door' || c.kind === 'colddoor') && c.tags.includes('dynamic')) doors.set(`${a.id}/${c.name}`, a.platform.def.train >= 6 ? new PitDoor(ctx, a.platform, c) : doorFor(ctx, a.platform, c));
  const door = (id, name, target, seconds) => { const d = doors.get(`${id}/${name}`); if (!d) { console.warn(`[convoy] no door ${id}/${name}`); return 0; } return d.move(target, seconds); };
  /** Bullet meshes of the train on stage. Those of the others wait until it is their turn: together they take seconds. */ const bullets = (train) => { for (const a of arts) if ((a.platform.def.train ?? 1) === train) void a.platform.visualBVH; };
  /** What each part has besides its cars, in the order it is built. Asleep until then (core/parts.js). The rest needs no models, or looks after itself. */
  const own = { 2: [couplings2, presses, ladles, brake], 3: [yard, matins, portals, shafts, master, cabinets], 4: [ropes, town, skiffArt, bargeArt.morning], 5: [hoistArt, officeArt, office], 6: [pitArt], 7: [shipArt], 8: [canalArt, bargeArt, water], 9: [worksArt, ice, blockArt], 10: [current, stationArt, crystalArt], 11: [rain, minsterArt, stoneArt], /* Lark lies off with her skiff: skiffArt draws it for whichever of the two parts comes first */ 12: [magnet, lodestarArt, scrapArt, skiffArt] };
  const breathe = () => (ctx.headless ? null : new Promise((r) => setTimeout(r))); // let the loading bar move between cars
  /** Build one part out of its models. */
  async function part(n) {
    const mine = (P) => (P.def.train ?? 1) === n, cast = arts.filter((a) => mine(a.platform)); if (n === 4) for (const v of ctx.convoy.buckets) v.platform.object3D.add(blockout(v.platform)); /* the ropeway's buckets, if their model is missing (ropes.js) */
    for (const a of cast) { a.build(); a.stopEmitters(); await breathe(); } if (n === 1) { const crane = byId.get('crane'); if (crane?.platform.collider('gantry_load')) { gantry = new Gantry(ctx, crane); gantry.build(); } couplings.build(); }
    barrels.build(mine); vents.build(mine); if (n > 3) portals.build(mine); for (const m of own[n] ?? []) { wake(m); m === portals ? m.build(mine) : m === skiffArt ? m.build(n) : m.build(); if (ctx.parts?.lazy && [water, ice, current, rain, magnet].includes(m)) m.reset(); } lamps.build();
    if (n === 3) cast.push(Object.assign(matins, { id: 'matins' })); if (!ctx.headless) { const jobs = Promise.all(cast.map((a) => a.buildLods().catch((e) => console.warn('[convoy] no LODs for', a.id, e)))).then(endWorker); if (ctx.params.has('shot')) await jobs; }
  }
  const api = {
    /** Used by the game when the story comes to a later part. */ part,
    arts, lamps, portals, couplings: { /** Of both trains. */ get links() { return [...couplings.links, ...couplings2.links]; } },
    /** Slide a door fully open or shut. Returns the duration in seconds. */
    door: (id, name, open = true, seconds = 1.6) => door(id, name, open ? 'open' : 'shut', seconds),
    /** Same, but shutting leaves the last 1.05 m open so the player can slide under. */
    shutter: (id, name, open = false, seconds = 1.1) => door(id, name, open ? 'open' : 'part', seconds),
    isOpen: (id, name) => !!doors.get(`${id}/${name}`)?.open,
    couplingBlast: () => couplings.blast(),
    gantry: { setActive: (on = true) => gantry?.setActive(on), get active() { return !!gantry?.active; }, /** Platform-local z of the gantry and its state. */ get z() { return gantry?.z ?? 0; }, get state() { return gantry?.state ?? 'none'; }, get speed() { return gantry?.v ?? 0; } },
    vents: { setActive: (id, on = true) => vents.setActive(id, on), list: vents.list, /** One column of steam out of a grate: telegraph_circle, then vent:burst. */ burst: (id, marker, o) => town.burst(id, marker, o) },
    barrels: barrels.list, explodeBarrel: (b) => barrels.explode(b),
    /** Part two (the Vesper). They run only while train 2 is on stage and are switched on again by a reset. */
    slag: { /** Troughs: [{name, platform, collider, center, half}] in platform space. */ zones: (id) => slag.zones(id), /** The trough that holds a point (feet, platform space), or null. */ at: (platform, local) => slag.at(platform, local) },
    ladles: { setActive: (id, on = true) => ladles.setActive(id, on), pour: (id, marker) => ladles.pour(id, marker), markers: (id) => ladles.markers(id), list: ladles.list, patches: ladles.patches },
    presses: { setActive: (id, on = true) => presses.setActive(id, on), state: (id, name) => presses.state(id, name), list: presses.list },
    /** Part three (the Terminus, train 3): section 15 of the contract. */
    points: yard.points, wagons: yard.wagons, live: yard.live, matins: matins.api,
    /** The big lever of the master console in front of Dispatch's tower. pull() returns the seconds until it is home (0 if it already is). */ master: { pull: () => master.pull(), get pulled() { return master.pulled; } },
    /** Part four (Basin Nine, train 4): section 16 of the contract. */
    ropeway: town.ropeway, pans: town.pans, panels: town.panels, boilers: town.boilers, whistle: town.whistle, shutters: shutters.api,
    /** Part five (Head Office, train 5): section 17 of the contract, docs/handoff/hoists.md. */
    hoists: office.hoists, stacks: office.stacks, bays: office.bays, drawers: office.drawers, gavel: office.gavel, blinds: office.blinds, clocks: officeArt.clocks,
    /** Part six (Number One Pit, train 6): section 18 of the contract, docs/handoff/roof.md. */
    ...pit.api,
    /** Part seven (the Underwriter, train 7): section 19 of the contract, docs/handoff/airship.md. The skiff itself is the core's: ctx.convoy.skiff. */
    ...air.api, ...skiffArt.api,
    /** Part eight (the Cut, train 8): section 20 of the contract, docs/handoff/canal.md. The barges are platforms of the core's: ctx.convoy.barges. */
    ...water.api, ...bargeArt.api,
    /** Part nine (the ice works, train 9): section 21 of the contract, docs/handoff/ice.md. */
    ...ice.api, ...worksArt.api,
    /** Part ten (the electric works, train 10): section 22 of the contract, docs/handoff/current.md. Two names were taken: `pans` answers for both kinds (zones(), at(): the hot ones of Basin Nine), and danger() asks whoever is on stage. */
    /* Part eleven (the minster, train 11): section 23 of the contract, docs/handoff/minster.md. */ ...rain.api, ...minsterArt.api, ...stoneArt.api,
    /* Part twelve (the Lodestar, train 12): section 24 of the contract, docs/handoff/lodestar.md. */ ...magnet.api, ...lodestarArt.api, ...scrapArt.api,
    ...current.api, ...stationArt.api, ...crystalArt.api, pans: Object.assign(current.api.pans, town.pans), danger: (id) => (ctx.convoy.train === 12 ? magnet.api : ctx.convoy.train === 11 ? rain.api : ctx.convoy.train === 10 ? current.api : ice.api).danger(id),
    brake: { pull: () => brake.pull(), get pulled() { return brake.pulled; } },
    /** Named node of a vehicle's models (locators included), or null. */
    node: (id, name) => byId.get(id)?.node(name) ?? null,
    async init() {
      if (ctx.parts?.lazy) for (const l of Object.values(own)) l.forEach(sleep); await part(1); if (!ctx.parts?.lazy) for (let n = 2; n <= LAST; n++) await part(n);
      ctx.events.on('reset', () => { needEmitters = true; }); ctx.events.on('convoy:train', ({ train }) => { gantry?.reset(); bullets(train); }); bullets(1); api.update(0);
    },
    update(dt) {
      if (needEmitters && dt > 0) { needEmitters = false; for (const a of arts) if (a.root) a.stopEmitters(); /* updateEmitters starts them again on whatever is on stage */ }
      for (const d of doors.values()) d.update(dt); if (gantry?.platform.enabled) gantry.update(dt); if (gantry) byId.get('crane').localSpeed = -gantry.v; vents.update(dt); slag.update(dt); ladles.update(dt); presses.update(dt); brake.update(dt); yard.update(dt); town.update(dt); office.update(dt); current.update(dt); rain.update(dt); magnet.update(dt); pit.update(dt); air.update(dt); water.update(dt); ice.update(dt); hoistArt.update(dt); ropes.update(dt); shutters.update(dt); matins.update(dt); portals.update(dt); shafts.update(dt); master.update(dt); cabinets.update(dt); barrels.update(dt); for (const a of arts) if (a.root) { a.update(dt); a.updateEmitters(dt, ctx.camera.position); } officeArt.update(dt); pitArt.update(dt); shipArt.update(dt); skiffArt.update(dt); canalArt.update(dt); bargeArt.update(dt); bargeArt.morning.update(dt); worksArt.update(dt); couplings.update(dt); couplings2.update(dt); ridges.update(dt); lamps.update(dt); blockArt.update(dt); stationArt.update(dt); crystalArt.update(dt); minsterArt.update(dt); stoneArt.update(dt); lodestarArt.update(dt); scrapArt.update(dt);
    },
    reset() { lamps.reset(); for (const d of doors.values()) d.reset(); gantry?.reset(); vents.reset(); slag.reset(); ladles.reset(); presses.reset(); brake.reset(); yard.reset(); town.reset(); office.reset(); current.reset(); rain.reset(); magnet.reset(); pit.reset(); air.reset(); water.reset(); ice.reset(); hoistArt.reset(); officeArt.reset(); pitArt.reset(); shipArt.reset(); skiffArt.reset(); canalArt.reset(); bargeArt.reset(); worksArt.reset(); ropes.reset(); shutters.reset(); matins.reset(); portals.reset(); master.reset(); cabinets.reset(); barrels.reset(); bargeArt.morning.off(); couplings.reset(); couplings2.reset(); ridges.reset(); for (const a of arts) if (a.root) a.reset(); blockArt.reset(); stationArt.reset(); crystalArt.reset(); minsterArt.reset(); stoneArt.reset(); lodestarArt.reset(); scrapArt.reset(); },
  };
  return api;
}
