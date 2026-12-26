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
  'Pulse the rail battery. A gun that is cooling down is not shooting.',
];
export const CAUSES = { drudge: 'Shot by a crew unit', skitter: 'Pulled down by a skitter', bulwark: 'Flattened by a bulwark', wasp: 'Shot by a wasp', lancer: 'Hit by a lancer', raider: 'Hit by an interceptor', boss: 'Handled by Foreman', fall: 'Fell on the salt', steam: 'Scalded by a steam vent', gantry: 'Hit by a swinging load', barrel: 'Stood next to a barrel', grenade: 'Caught in a blast', left_behind: 'Left behind with car four', tender: 'Went down with the tender' };
export function causeOf(info = {}) { const s = info?.source, t = s?.type ?? s?.enemy?.type; if (info?.type && CAUSES[info.type]) return CAUSES[info.type]; if (t && CAUSES[t]) return CAUSES[t]; if (typeof s === 'string' && CAUSES[s]) return CAUSES[s]; if (CAUSES[info?.weapon]) return CAUSES[info.weapon]; if (/boss|foreman|furnace|wheel|saw|slam/.test(`${info?.weapon} ${typeof s === 'string' ? s : ''}`)) return CAUSES.boss; if (/raider/.test(`${info?.weapon}`)) return CAUSES.raider; return info?.type === 'explosive' ? CAUSES.grenade : 'Shot'; }
