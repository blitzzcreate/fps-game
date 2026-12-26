// Stand-in for the armoury: no scrip, the three service guns owned, no mastery.
export function create() {
  const own = ['kestrel', 'anvil', 'longbow'];
  return { scrip: 0, start: 'kestrel', catalogue: [], earn() {}, owned: (id) => own.includes(id), buy: () => false, setStart(id) { if (own.includes(id)) this.start = id; },
    level: () => 1, xp: () => 0, next: () => null, rewards: () => [], skin: () => null, setSkin() {}, mod: (key, base) => base, wipe() {}, reset() {} };
}
