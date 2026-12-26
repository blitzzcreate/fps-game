// No upgrades: every value stays what it was.
export function create() { return { defs: [], list: [], stacks: () => 0, has: () => false, add() {}, offer: () => [], mod: (key, base) => base, reset() {} }; }
