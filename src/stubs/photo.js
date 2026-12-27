// Stand-in for photo mode: never available, does nothing.
import { Vector3 } from 'three';
export function create() {
  return { active: false, available: false, controls: [], limits: { leash: 0, floor: 0, radius: 0, pitch: 0 }, pos: new Vector3(), enter: () => false, exit() {}, look() {}, get: () => undefined, set: () => undefined, resetView() {}, capture: async () => null, save: async () => null, update() {}, reset() {} };
}
