/** The demo build (`npm run build:demo`, VITE_DEMO=1): the game up to the floor-30 boss. Beating it and taking the
 *  stairs down ends the demo; the companions after the Corsair Captain stay locked. */
// (__DEMO__ is set by vite.config.ts: under plain Node, as the pacing scripts run, it's absent and this is the full game.)
declare const __DEMO__: boolean;
export const DEMO: boolean = typeof __DEMO__ === 'boolean' ? __DEMO__ : false;
export const DEMO_LAST_FLOOR = 30;
/** Companions from this place in the roster on (the Runesmith, after the Corsair Captain) are in the full game. */
export const DEMO_COMPANIONS = 8;
/** The demo's first card is sure to drop, from a monster killed somewhere in this stretch of kills, any one as likely as
 *  the next: anywhere in the demo (20 kills a floor, so it always lands before the floor-30 boss). */
export const DEMO_FIRST_CARD = { from: 1, by: 460 };
/** The Steam store page, once it exists: until then the Steam buttons say it's coming instead of linking. */
export const STEAM_URL = '';
/** The Steam button: a link to the store page, or (no page yet) "Coming soon to Steam", going nowhere. (An <a> either
 *  way: the menu lays its children out by tag.) */
export const steamButton = (icon: string, label: string, comingSoon: string) =>
  STEAM_URL ? `<a class="mm-btn steam" href="${STEAM_URL}" target="_blank" rel="noopener">${icon}${label}</a>` : `<a class="mm-btn steam no-page" aria-disabled="true">${icon}${comingSoon}</a>`;
/** The wiki ships beside the game; the desktop app opens links in the browser, so it points at the published one. */
export const WIKI_URL = typeof window !== 'undefined' && 'deepheart' in window ? 'https://jamesurobertson.github.io/deepheart/wiki/' : 'wiki/';
