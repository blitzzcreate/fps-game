// Shown on the credits page and after the ending. Full list with licences: docs/CREDITS.md.
export const CREDITS = [
  ['Made with', ['Claude Code']],
  ['Built on', ['three.js', 'postprocessing', 'N8AO', 'three-mesh-bvh', 'meshoptimizer', 'Vite']],
  ['Models', ['Made in Blender for this game', 'Deck clutter by Poly Haven, CC0']],
  ['Surfaces and skies', ['Poly Haven, CC0']],
  ['Sound and music', ['Synthesised for this game']],
  ['Voices', ['Kokoro 82M by hexgrad, through a bad radio']],
  ['Lettering', ['Saira Stencil One by Omnibus-Type', 'Barlow Condensed by Jeremy Tribby', 'Share Tech Mono by Carrois Type Design']],
];
export const TIPS = [
  'Slide under anything a metre off the deck. It is also the fastest way into cover.',
  'A dash makes you impossible to hit for a moment. Dash through the shot, not away from it.',
  'Amber lights are useful. Red lights are not.',
  'Health comes back up to the next notch. Green cases fill the rest.',
  'Jump out of a slide to keep your speed. It is how you clear the wide gaps.',
  'A bulwark covers its front. It has a back.',
  'Steam vents hiss before they blow. So does everything that crosses one.',
  'The gantry does not care who is under it. Lead your enemies there.',
  'If a laser is on you, you have about a second.',
  'Orange floor burns. So does the circle a ladle is hanging over.',
  'Green beams mean something is being mended. Shoot the small one at the other end.',
  'A stoker carries its fuel on its back. Get behind it, or get it to turn round.',
  'Mortars cannot hit what is standing next to them.',
  'Red lamps on a road mean a wagon is coming down it. Stand somewhere else, or arrange for somebody else to stand there.',
  'The amber plate on a points lever can be shot from anywhere. So can the crew standing on the spur, but a wagon is cheaper.',
  'A coupler drags you by the chain. A dash snaps it. So does shooting the drum on its back.',
  'Live rail is only live while the yellow boards are lit.',
  'Look up. The way on and the biggest gun in town are both on the cable.',
  'Shoot the amber plate and two tonnes of salt come down. What is left of it is good cover, for a while.',
  'A bucket passes level with the roofs where you are meant to step on. Jump off it whenever you like: a fall does not hurt.',
  'A bailiff comes through the door, shut or not. It needs a moment afterwards. Do not give it one.',
  'The brine pans scald. Take the pipe bridges, or the long way round.',
  'Night Shift pays by the car, even when it ends badly. The company store takes it back.',
  'A gun learns from every kill you make with it, in the campaign too.',
  'Pulse the rail battery. A gun that is cooling down is not shooting.',
];
export const CAUSES = { drudge: 'Shot by a crew unit', skitter: 'Pulled down by a skitter', bulwark: 'Flattened by a bulwark', wasp: 'Shot by a wasp', lancer: 'Hit by a lancer', raider: 'Hit by an interceptor', boss: 'Handled by Foreman', fall: 'Fell on the salt', steam: 'Scalded by a steam vent', gantry: 'Hit by a swinging load', barrel: 'Stood next to a barrel', grenade: 'Caught in a blast', left_behind: 'Left behind with car four', tender: 'Went down with the tender', stoker: 'Burned by a stoker', flame: 'Burned by a stoker', thumper: 'Hit by a mortar', mortar: 'Hit by a mortar', slag: 'Stood in molten slag', pour: 'Stood under a ladle', press: 'Flattened by a drop hammer', fire: 'Burned', auditor: 'Written off by the Auditor', wagon: 'Run down by a wagon', live: 'Stood on a live rail', shock: 'Electrocuted', pointsman: 'Caught by a pointsman', coupler: 'Hooked by a coupler', dispatch: 'Cancelled by Dispatch', brine: 'Boiled down in a brine pan', salt: 'Buried in salt', bucket: 'Hit by a falling bucket', lineman: 'Shot by a lineman', bailiff: 'Evicted by a bailiff', paymaster: 'Paid off by the Paymaster' };
/** What killed the player, in words. train 2 runs over glass, not salt. */
export function causeOf(info = {}, train = 1) { const s = info?.source, t = s?.type ?? s?.enemy?.type; if (/^auditor/.test(`${info?.weapon}`) || s === 'auditor') return CAUSES.auditor; if (/^dispatch/.test(`${info?.weapon}`) || s === 'dispatch') return CAUSES.dispatch; if (/^paymaster/.test(`${info?.weapon}`) || s === 'paymaster') return CAUSES.paymaster; if (info?.type === 'fall' && train === 2) return 'Fell on the glass'; if (info?.type && info.type !== 'fire' && info.type !== 'shock' && CAUSES[info.type]) return CAUSES[info.type]; if (t && CAUSES[t]) return CAUSES[t]; if (typeof s === 'string' && CAUSES[s]) return CAUSES[s]; if (CAUSES[info?.weapon]) return CAUSES[info.weapon]; if (/boss|foreman|furnace|wheel|saw|slam/.test(`${info?.weapon} ${typeof s === 'string' ? s : ''}`)) return CAUSES.boss; if (/raider/.test(`${info?.weapon}`)) return CAUSES.raider; return info?.type === 'fire' ? CAUSES.fire : info?.type === 'shock' ? CAUSES.shock : info?.type === 'explosive' ? CAUSES.grenade : 'Shot'; }
