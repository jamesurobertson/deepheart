import { morph } from './morph.ts';
import { ABILITIES, ABILITY_BY_ID, ABILITY_BY_UPGRADE, LEVEL_BONUS, levelMult, milestoneAt, milestoneMult, LEGENDS, LEGEND_BY_ID, OFFER_SIZE, RESPEC_REFUND, legendRunCost, legendShare, boundBoostAt, championChance, hourglassSeconds, witherShare, type LegendDef, type LegendId, traitLevels, type AbilityId, CARDS, CARD_BY_ID, cardName, COMPS, CORRUPTION, ZONES, CURSORS, BOUND, boundCost, boundName, type BoundDef, type BoundId, MOD_BY_ID, NEWS, ROMAN, TROPHIES, UPG_BY_ID, nextMilestone, bandFor, bossFor, featuredFor, type CardPlace, corruptionOf, lapOf, zoneName, zoneOf, type Icon, type ModId, type UpgDef } from '../game/data.ts';
import Decimal from 'break_infinity.js';
import { duration, fmt, fmtShort, setNotation } from '../game/format.ts';
import { AWAKEN_ON, AWAKEN_TEASE, GOLD_SET_BONUS, SET_BONUS, DAN_GIVES, VICTOR_GIVES, DESCEND_FLOOR, EXPEDITION_LEVEL, MARK_MOVE, MARK_REROLL, TRIP_HOURS, TUNE, buffName, giftVia, isBossFloor, type BankedBy, type Buff, type Game, type GameEvent, type OfflineSummary, CANDLE_HOURS } from '../game/game.ts';
import { floorTilesFor, floorTintFor, zoneBackdrop, type Drop, type Scene } from '../render/scene.ts';
import { KeepView, type KeepStation } from './keep.ts';
import { CARD_FRAME } from '../render/cards.ts';
import type { SfxName } from '../audio/sfx.ts';
import { G, candle, cardArt, charFit, keepDoor, uiAtlas, silhouette, spiritForm, sprite, spriteFit, spriteFrames } from './px.ts';
import { ABILITY_PAD, hover, keyOf, neighbor, padCombo, padFamily, padGlyph, padHooks, padPick } from './gamepad.ts';
import { skillIcon } from './icons.ts';
import { kokoSvg } from './koko.ts';
import { playBurn } from './burn.ts';
import { candleColors, candleRarity } from './candle-art.ts';
import { DEMO, DEMO_COMPANIONS, steamButton, WIKI_URL } from '../demo.ts';
import { decimal, fixed, int, list, localeCode, percent, PSEUDO, t, type Params, type UiKey } from '../i18n/index.ts';
import { automaticLanguage, chosenLanguage, SHIPPED } from '../i18n/boot.ts';
import { nativeName } from '../i18n/detect.ts';
import { GAME_VERSION } from '../version.ts';

export interface UiHooks {
  sound: (name: SfxName, o?: { vol?: number; rate?: number; jitter?: number }) => void;
  save: () => void;
  settings: () => void;
  exportSave: () => string;
  importSave: (text: string) => boolean;
  reset: () => void;
  /** Back to the main menu (the run is saved first). */
  mainMenu: () => void;
  /** Plays on in another language ('' follows Steam or the system): the run is saved and the page reloads into it. */
  language: (code: string) => void;
  /** You're in the kid's room (or back out of it): the dungeon waits. `awayCounts` settles the time spent like time
   *  away (not after an awakening, which starts the run over). */
}

const TIER_COLORS = ['#b8a58a', '#7ddb6a', '#5fa8ff', '#c77dff', '#f2c14e', '#ff8a3d', '#ec5a4f', '#ff5ac8', '#9cf0ff', '#ffffff', '#ffe08a'];
const REWARD_TEXT = { plunder: 'ui.reward.plunder', bloodlust: 'ui.reward.bloodlust', heartstorm: 'ui.reward.heartstorm', horde: 'ui.reward.horde', deadeye: 'ui.reward.deadeye', brutal: 'ui.reward.brutal', soulstorm: 'ui.reward.soulstorm', vault: 'ui.reward.vault', rainbow: 'ui.reward.rainbow' } as const;
/** Writes text only when it changed: rewriting the same text still costs the page a relayout. */
const setText = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text;
};
/** Hits on one monster less than this many seconds apart are a streak; from the ARC_FROM-th hit of a streak on, its
 *  numbers arc out of the monster away from your hero, each landing a little further out, fanning into a rainbow. */
const STREAK_GAP = 0.25;
const ARC_FROM = 3;
/** With the interface hidden, how near the right edge (px) the mouse brings back the party panel, and how near the
 *  bottom, anywhere along the dock, brings back the dock. Each then stays while the mouse is over it (give or take
 *  PEEK_SLACK). */
const PEEK_SHOP_AT = 90;
const PEEK_DOCK_AT = 110;
/** The same for the floor map in the top-left corner: how near the top (px), anywhere along the map. */
const PEEK_MAP_AT = 110;
const PEEK_SLACK = 40;

/** Little colored labels for boss modifiers. */
const modChips = (mods: ModId[]) => mods.map((id) => `<em class="mod" style="--mc:${MOD_BY_ID.get(id)!.color}">${MOD_BY_ID.get(id)!.name}</em>`).join('');
const MAX_COINS = 24;
/** One pass of the glimmer across a trait you can buy, and its rest before the next (matches .trait.buy::before). */
const TRAIT_SWEEP_MS = 2600;
/** Cells in the Satchel's grid (it grows if you ever hold more stacks than this). */
const SATCHEL_CELLS = 40;
const SATCHEL_ROW = 10;
/** The most cards one candle trade takes (a candle each). */
/** Hunters named one a line in a toast of what expeditions found; the rest are a count. */
const TRIP_TOAST_LINES = 4;
/** How often a rare ticker line is in the running. */
const RARE_NEWS = 0.15;
/** The star tip waits until the pointer comes back onto a monster at least this long after someone to switch to is hired. */
const STAR_WAIT_MS = 1000;
/** How long your first Heartmark is pointed out. */
const MARK_TIP_MS = 8000;
const FALL_BACK_TIP_MS = 30_000;
const MOD_TIP_MS = 8000;
/** How long a new skill is pointed out once it unlocks (one you press goes as soon as it's used). */
const SKILL_TIP_MS = 6000;
/** How close your hero or the cursor has to come to a coin to pick it up (px). */
const COIN_REACH = 52;
/** Coins start leaning toward whoever's collecting from this far out (px). */
const COIN_MAGNET = 110;
/** On a controller there's no quick mouse to sweep gold up: your hero reaches this much further. */
const PAD_COIN_REACH = 2.6;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** `badge`: the tier's numeral in the corner (left off in tooltips, which sit beside the badged icon already). */
function icon(i: Icon, box = 36, badge = true): string {
  // Two companions (a synergy): side by side, a little overlapped.
  if (i.sub) return `<span class="ico pair">${charFit(i.sprite, box * 0.8)}${charFit(i.sub, box * 0.8)}</span>`;
  const tier = badge && i.tier !== undefined ? `<b class="tier" style="--tc:${TIER_COLORS[i.tier]}">${ROMAN[i.tier]}</b>` : '';
  return `<span class="ico">${i.sprite === 'soul' ? G.soul(Math.floor(box / 8)) : i.sprite === 'koko' ? kokoSvg(box) : i.sprite.startsWith('skill:') ? skillIcon(i.sprite.slice(6) as AbilityId, box) : spriteFit(i.sprite, box)}${tier}</span>`;
}

/** A monster card as it sits in the collection: one you don't have yet is a dark silhouette. */
function cardFace(card: (typeof CARDS)[number], state: 'locked' | 'got', gilded = false, box = 44, lap = 0): string {
  const frame = gilded ? CARD_FRAME.gold : CARD_FRAME[card.kind];
  const art = cardArt(card, box, state === 'got' && card.id === 'rainbow-goblin' ? 'rainbow' : '', lap);
  return `<span class="mcard ${state}${gilded ? ' gilded' : ''}" style="--fc:${frame}"><span class="mc-art">${art}</span><span class="mc-name">${state === 'locked' ? '???' : esc(card.name)}</span></span>`;
}

/** Where a card turns up: its zone and floors (a boss: its floor). */
const placeLine = (place: CardPlace) => `${esc(place.zone)} · <span class="floors">${place.boss ? t('ui.tip.card.bossFloor', { floor: fmt(place.from) }) : t('ui.tip.card.floors', { from: place.from, to: place.to })}</span>`;

/** The trophies on show: hidden ones only once earned. */
const shownTrophies = (g: Game) => TROPHIES.filter((t) => !t.hidden || g.hasTrophy(t.id));

const CARD_KIND = { monster: 'ui.tip.card.kind.monster', mid: 'ui.tip.card.kind.boss', boss: 'ui.tip.card.kind.boss', goblin: 'ui.tip.card.kind.goblin' } as const;
const SETTINGS_TAB = { sound: 'ui.settings.tab.sound', display: 'ui.settings.tab.display', cursor: 'ui.settings.tab.cursor', game: 'ui.settings.tab.game', save: 'ui.settings.tab.save' } as const;
const KIND_NAME = { power: 'ui.spirit.kind.power', utility: 'ui.spirit.kind.utility', sink: 'ui.spirit.kind.sink' } as const;

type Trader = 'dan' | 'victor';
/** What Dan and Victor say: one picked at random. (They're the full game's: the demo carries none of their words.) */
const TRADER_LINES = (DEMO ? {} : {
  dan: {
    hello: ['ui.trade.dan.hello1', 'ui.trade.dan.hello2'],
    short: ['ui.trade.dan.short'],
    new: ['ui.trade.dan.new1', 'ui.trade.dan.new2'],
    dupe: ['ui.trade.dan.dupe1', 'ui.trade.dan.dupe2'],
  },
  victor: {
    hello: ['ui.trade.victor.hello1', 'ui.trade.victor.hello2'],
    short: ['ui.trade.victor.short'],
    new: ['ui.trade.victor.new1', 'ui.trade.victor.new2'],
    dupe: ['ui.trade.victor.dupe1', 'ui.trade.victor.dupe2'],
  },
}) as Record<Trader, Record<'hello' | 'short' | 'new' | 'dupe', UiKey[]>>;
const TRADER_NAME = (DEMO ? {} : { dan: 'ui.trade.dan', victor: 'ui.trade.victor' }) as Record<Trader, UiKey>;
/** A trade saves who it was with by his English name. */
const TRADED_FROM: Record<string, UiKey | undefined> = DEMO ? {} : { Dan: 'ui.trade.dan', Victor: 'ui.trade.victor' };
const pickLine = (lines: UiKey[]) => t(lines[Math.floor(Math.random() * lines.length)]);

/** What a Spirit boosts, a companion skill it names underlined (hover it for what the skill is and does). */
function skillText(what: string) {
  let out = esc(what);
  for (const a of ABILITIES) {
    const phrase = a.id === 'crit' ? t('ui.spirit.critPhrase') : a.name;
    if (out.includes(phrase)) out = out.replace(phrase, `<span class="skill-u" data-tip="skill:${a.id}">${phrase}</span>`);
  }
  return out;
}

/** What a Spirit boosts, with the word its rule explains underlined (the rule as its tooltip). */
function legendWhat(d: LegendDef) {
  const what = skillText(d.what);
  return d.term && d.note ? what.replace(d.term, `<span class="skill-u" data-tip="note:${esc(d.note)}">${d.term}</span>`) : what;
}

/** A Spirit's bonus now (level 1, if not summoned), big, beside what it boosts. */
const legendValue = (d: LegendDef, lv: number, boost = 1) => `<p class="od-val"><b>${esc(boostedValue(d, Math.max(1, lv), boost))}</b><span>${legendWhat(d)}</span></p>`;

/** A Spirit in full: its bonus, then the levels ahead, starting at the one a buy gets you, lit (level 1 for a summon,
 *  the next on a Spirit you have). */
function legendDetail(d: LegendDef, lv: number, step = 1, boost = 1) {
  // A Spirit you have steps by the Levels setting (each row one buy, priced for its levels); one on offer by single levels.
  const by = lv ? step : 1;
  const levels = Array.from({ length: lv ? 4 : 5 }, (_, k) => lv + by * (k + 1)).filter((n) => (!d.maxLv || n <= d.maxLv) && Number.isFinite(legendRunCost(d, n - by, by)));
  const rows = levels.map((n, k) => `<tr${k ? '' : ' class="next"'}><td>${k ? '' : '▶'}</td><td>${t('ui.level', { level: fmt(n) })}</td><td>${n > 1 ? soulPrice(legendRunCost(d, n - by, by), 1.2) : ''}</td><td>${esc(boostedValue(d, n, boost))}</td></tr>`).join('');
  return `${legendValue(d, lv, boost)}
    ${rows ? `<table class="od-lv od-ladder">${rows}</table>` : ''}
    ${!d.term && d.note ? `<p class="od-note">${esc(d.note)}</p>` : ''}`;
}

/** The figures behind a Spirit's pedestal: a few soul wisps, placed by index so a re-render draws the same ones. */
const WISPS = Array.from({ length: 7 }, (_, k) =>
  `<i style="--x:${10 + ((k * 37) % 80)}%;--d:${(2.4 + ((k * 13) % 22) / 10).toFixed(1)}s;--w:${-((k * 29) % 40) / 10}s;--s:${(0.6 + ((k * 7) % 8) / 10).toFixed(1)}"></i>`).join('');

/** One of the Bound in full: what it boosts now, and the next four levels with their price and what each gives. */
/** What a Bound boosts, the Spirit it works through underlined (hover it for what that Spirit does). */
function boundWhat(b: BoundDef) {
  if (!b.spirit) return esc(b.what);
  const name = LEGEND_BY_ID.get(b.spirit)!.name;
  return esc(b.what).replace(esc(name), `<span class="spirit-u" data-tip="spirit:${b.spirit}">${esc(name)}</span>`);
}

/** A Bound in full, as a Spirit is: its bonus (level 1's, if none bought) big beside what it boosts, then the levels
 *  ahead, the next one lit. */
function boundDetail(b: BoundDef, lv: number): string {
  const levels = Array.from({ length: lv ? 4 : 5 }, (_, k) => lv + 1 + k).filter((n) => b.max === undefined || n <= b.max);
  const rows = levels.map((n, k) => `<tr${k ? '' : ' class="next"'}><td>${k ? '' : '▶'}</td><td>${t('ui.level', { level: n })}</td><td>${boundPrice(boundCost(b, n - 1), 1.2)}</td><td>${esc(b.value(n))}</td></tr>`).join('');
  return `<p class="od-val"><b>${esc(b.value(Math.max(1, lv)))}</b><span>${boundWhat(b)}</span></p>
    ${rows ? `<table class="od-lv od-ladder">${rows}</table>` : ''}`;
}

/** A gold card's dazzle, as champions shed it in the dungeon: a breathing aura, pixel stars twinkling round the card
 *  and motes rising off it, placed by index so every gold card glitters the same way. */
const STAR = '<svg viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h1v2H3zM2 2h3v1H2zM0 3h7v1H0zM2 4h3v1H2zM3 5h1v2H3z"/></svg>';
const GOLD_DAZZLE = `<span class="cr-dazzle"><i class="cr-aura"></i>${Array.from({ length: 11 }, (_, k) => {
  // Round the card's edge, a little in and out.
  const a = (k / 11) * Math.PI * 2 + 0.4;
  const x = 50 + Math.cos(a) * (46 + ((k * 17) % 14));
  const y = 50 + Math.sin(a) * (44 + ((k * 23) % 12));
  return `<i class="cr-star" style="--x:${x.toFixed(1)}%;--y:${y.toFixed(1)}%;--d:${(1.1 + ((k * 7) % 9) / 10).toFixed(1)}s;--w:${(0.7 + ((k * 13) % 15) / 10).toFixed(1)}s;--s:${(0.7 + ((k * 5) % 7) / 10).toFixed(1)}">${STAR}</i>`;
}).join('')}${Array.from({ length: 22 }, (_, k) =>
  `<i class="cr-mote" style="--x:${8 + ((k * 37) % 84)}%;--d:${(1.6 + ((k * 11) % 12) / 10).toFixed(1)}s;--w:${(0.6 + ((k * 19) % 20) / 10).toFixed(1)}s;--s:${(1 + ((k * 3) % 3) * 0.5).toFixed(1)}"></i>`).join('')}</span>`;

/** The cursor's badge over something you can use: a little speech bubble. */
const ACT_GLYPH = '<svg viewBox="0 0 9 8" width="27" height="24" shape-rendering="crispEdges" aria-hidden="true"><path fill="#140a12" d="M1 0h7v1H1zM0 1h1v4H0zM8 1h1v4H8zM1 5h2v1H1zM5 5h3v1H5zM2 6h1v2H2zM3 6h2v1H3z"/><path fill="#fff4d6" d="M1 1h7v4H1zM3 5h2v1H3z"/><path fill="#140a12" d="M2 3h1v1H2zM4 3h1v1H4zM6 3h1v1H6z"/></svg>';

/** A mouse with its left button lit: the Keep's use prompt for someone walking with the mouse. */
const MOUSE_GLYPH = '<svg class="k-mouse" viewBox="0 0 9 12" width="18" height="24" shape-rendering="crispEdges" aria-hidden="true"><path fill="#140a12" d="M2 0h5v1H2zM1 1h1v1H1zM7 1h1v1H7zM0 2h1v8H0zM8 2h1v8H8zM1 10h1v1H1zM7 10h1v1H7zM2 11h5v1H2zM4 1h1v4H4zM1 5h7v1H1z"/><path fill="#ffe08a" d="M2 1h2v1H2zM1 2h3v3H1z"/><path fill="#e9d6aa" d="M5 1h2v1H5zM5 2h3v3H5zM1 6h7v4H1zM2 10h5v1H2z"/></svg>';

/** What this many kept souls add to all damage, as a percentage ("+300%"). */
const soulPct = (n: number) => `+${fmt(n * TUNE.soulPower * 100)}%`;
/** A price in souls, the word spelled out: a new player may not know the icon yet. */
const soulPrice = (n: number, size = 1.5) => t('ui.price.souls', { count: n, icon: G.soul(size), amount: fmt(n) });

/** The skills you press, in column order: their number keys (passive abilities don't get one). */
/** The full game's button skills past the demo's own (War Drums, Phantom Legion): locked slots in the demo. */
const DEMO_LOCKED_SKILLS = 2;
const KEYED = ABILITIES.filter((a) => a.kind !== 'passive').map((a) => a.id);
const abilityKey = (id: AbilityId) => KEYED.indexOf(id) + 1;

/** The ✦ on a trait square, drawn as that square where a hint names it. */
const TRAIT_KEY = '<span class="hint-trait">✦</span>';
/** "4:05" for a cooldown. */
const clock = (s: number) => {
  const whole = Math.ceil(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const gold = (n: number | Decimal, cls = '') => `<span class="gold ${cls}">${sprite('coin', 2)}${fmt(n)}</span>`;

/** A small rate with up to two decimals (1.15, not 1.1); big ones as usual. */
const perSec = (n: number) => (n < 100 ? decimal(n, 2) : fmt(n));

function buffText(b: Buff) {
  if (b.id === 'cleave') return t('ui.buff.cleave');
  if (b.id === 'flurry') return t('ui.buff.flurry');
  if (b.id === 'drums') return t('ui.buff.drums');
  if (b.id === 'legion') return t('ui.buff.legion');
  if (b.crit) return t('ui.buff.crit');
  if (b.critMult) return t('ui.buff.critMult', { mult: decimal(b.critMult, 2) });
  if (b.blade && b.blade > 1) return t('ui.buff.blade', { blades: decimal(b.blade, 2) });
  if (b.dps > 1 && b.click > 1) return t('ui.buff.damage', { mult: decimal(b.dps, 2) });
  if (b.dps > 1) return t('ui.buff.party', { mult: decimal(b.dps, 2) });
  if (b.click > 1) return t('ui.buff.attack', { mult: decimal(b.click, 2) });
  return t('ui.buff.gold', { mult: decimal(b.gold, 2) });
}

const MAP_ROOMS = 5;

/** A tiny pixel-art icon from rows of '#' (filled) and '.' (empty), drawn in the current text color. */
function pixelIcon(rows: string[]) {
  const cells = rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')));
  return `<svg class="pxi" viewBox="0 0 ${rows[0].length} ${rows.length}" style="--w:${rows[0].length}" shape-rendering="crispEdges">${cells.join('')}</svg>`;
}
const SKULL = pixelIcon(['.#####.', '#######', '#..#..#', '#######', '.##.##.', '.#.#.#.']);
const CROWN = pixelIcon(['#..#..#', '##.#.##', '#######', '#######']);

/** The face of a floor on the map (its boss, or the monster it's known for), tinted as it looks on that lap. */
function floorArt(floor: number, box: number) {
  const def = floor % 5 === 0 ? bossFor(floor) : featuredFor(floor);
  const card = CARD_BY_ID.get(def.id);
  return card ? cardArt(card, box, 'mon', lapOf(floor)) : charFit(def.sprite, box, box, 'mon');
}

/** Each Spirit a Bound strengthens, and that Bound. */
const BOUND_OF = new Map(BOUND.filter((b) => b.spirit).map((b) => [b.spirit!, b]));

/** A Spirit's value at a level with its Bound's boost in (×1 when the Bound has no levels). */
function boostedValue(d: LegendDef, lv: number, boost: number) {
  const share = legendShare(lv);
  if (d.id === 'hourglass') return `+${t('ui.seconds', { seconds: decimal(hourglassSeconds(lv, boost), 1) })}`;
  if (d.id === 'wither') return `−${decimal(witherShare(lv, boost) * 100, 2)}%`;
  if (d.id === 'soulcaller') return `${Math.round(championChance(lv, boost) * 100)}%`;
  if (d.id === 'lure') return `+${Math.round(200 * share * boost)}%`;
  return d.value(lv);
}

/** A Spirit's partner Bound behind its card (and the Spirit behind its Bound's), and their small icons: the Bound in
 *  the Heart's red, the Spirit in soul purple (its contrast flattened, so its eyes don't stare out). */
const partnerBound = (b: BoundDef, height: number, maxW: number) => `<span class="partner-red">${bossFig(b, height, maxW)}</span>`;
const partnerSpirit = (d: LegendDef, height: number) => `<span class="partner-soul">${charFit(spiritForm(d.sprite), height, height * 1.6)}</span>`;
/** How tall the partner stands behind a card. */
const PARTNER_SIZE = 91;

/** The demo's end: three heartbeats in the dark, louder and brighter, then the reveal (ms). */
const DEMO_HEARTBEATS = [{ at: 400, vol: 0.55, glow: 0.35 }, { at: 1500, vol: 0.75, glow: 0.6 }, { at: 2400, vol: 1, glow: 1 }];
const DEMO_REVEAL_AFTER = 700;
/** The walk-in video (assets/demo, made by tools/trailer/poster.mjs walkin-wide): the title lands as Koko, the last to
 *  arrive, takes her place; the eight Bound land one after another before that. */
const DEMO_CROWD_TITLE_MS = 7000;
const DEMO_BOUND_LANDINGS = 8;
/** The run card's numbers: when the first starts counting, the gap between lines, and how long each takes (ms). */
const DEMO_COUNT_FROM = 900;
const DEMO_COUNT_STEP = 140;
const DEMO_COUNT_FOR = 700;

/** A bound soul: the soul glyph in the Heart's red. */
const boundGlyph = (scale = 2) => G.soul(scale).replace('g-soul', 'g-soul g-bound');
const boundPrice = (n: number, size = 1.5) => t('ui.price.bound', { count: n, icon: boundGlyph(size), amount: fmt(n) });

/** A Bound standing on its plinth: the boss's first frame, tinted as the dungeon colors it, drawn once and kept. */
const bossFigs = new Map<string, string>();
function bossFig(b: BoundDef, height: number, maxW: number) {
  const boss = ZONES[b.zone].boss;
  if (boss.tint === undefined) return charFit(boss.sprite, height, maxW);
  let url = bossFigs.get(b.id);
  const src = spriteFrames(boss.sprite);
  if (!src) return '';
  const f = src.frames[0];
  if (!url) {
    const c = document.createElement('canvas');
    c.width = f.w;
    c.height = f.h;
    const t = c.getContext('2d')!;
    t.drawImage(src.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    t.globalCompositeOperation = 'multiply';
    t.fillStyle = `#${boss.tint.toString(16).padStart(6, '0')}`;
    t.fillRect(0, 0, f.w, f.h);
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(src.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    bossFigs.set(b.id, (url = c.toDataURL()));
  }
  const k = Math.min(height / f.h, maxW / f.w);
  return `<img class="px" src="${url}" width="${Math.round(f.w * k)}" height="${Math.round(f.h * k)}" alt="">`;
}

/** Where a cursor sprite hits and where it's held (as shares of its box), and how it's turned: blades point up, bolts
 *  point right, the orb hits with its middle. The tip sits on the pointer, since that's where the click lands; a swing
 *  pivots on the grip. */
function cursorAim(sprite: string) {
  if (sprite === 'spell_magic_orb') return { tipX: 50, tipY: 50, gripX: 50, gripY: 50, turn: 0 };
  if (sprite.startsWith('spell_')) return { tipX: 92, tipY: 50, gripX: 8, gripY: 50, turn: -140 };
  return { tipX: 50, tipY: 0, gripX: 50, gripY: 100, turn: -40 };
}

/**
 * All the DOM: counters, floor tracker, shop, numbers, health bars, toasts and panels.
 * Per-frame bits (numbers, bars, counter) update in `frame`; the shop ~10×/s in `update`.
 */
export class Ui {
  private root: HTMLElement;
  private game: Game;
  private scene: Scene;
  private hooks: UiHooks;
  private el: Record<string, HTMLElement> = {};
  private floorMaps: HTMLElement[] = [];
  private rows: HTMLElement[] = [];
  private rowCache: string[] = [];
  private tipKey: string | null = null;
  private tipAnchor: HTMLElement | null = null;
  private pops: HTMLElement[] = [];

  /** Per monster: when it was last hit and how many hits its streak has run to. */
  private streaks = new Map<number, { at: number; n: number }>();
  private bars = new Map<number, HTMLElement>();
  /** Gold on the counter, easing toward the real bank. */
  private shown = new Decimal(0);
  /** Coins on their way up to the counter: the gold each carries and when it lands. Kept by the clock, not by the
   *  animation finishing, which a hidden tab can skip, leaving gold counted as in the air for good. */
  private flights: { share: Decimal; lands: number }[] = [];
  private newsT = 0;
  private newsIdx = -1;
  private modal: string | null = null;
  private resetArmed = false;
  /** The window to go back to when this one closes (one opened from Options). */
  private modalBack: string | null = null;
  /** Which page of Options is open. */
  private setTab: 'sound' | 'display' | 'cursor' | 'game' | 'save' = 'sound';
  private hintState = '';
  /** A boss has sent the party back a floor this session (the first time, the Auto button is pointed out). */
  private fellBack = false;
  /** When the current hint appeared (the hero tips time out). */
  private tourAt = 0;
  /** When the pointer was last on a monster, and when switching heroes first became possible: the star tip waits
   *  until you're back in the fight after hiring someone to switch to. */
  private onMonsterAt = 0;
  private starFrom = 0;
  /** When a clutch kill's slow motion ends (cards wait for it). */
  private cinemaUntil = 0;
  /** Where the mouse is over the battlefield (null when it's off it), and whether Space is held down to attack. */
  private pointer: { x: number; y: number } | null = null;
  /** Where your hero is headed: the last spot the mouse pointed at on the battlefield, or where a finger is held
   *  down (null: let them roam). */
  private heroAim: { x: number; y: number } | null = null;
  private fingerDown = false;
  /** The battlefield's share of the window (left of the party panel / above the phone sheet). */
  private field = { w: innerWidth, h: innerHeight, shownW: innerWidth };
  /** Arrow keys / WASD held down, for steering your hero. */
  private keys = new Set<'up' | 'down' | 'left' | 'right'>();
  /** After steering with the keys the hero ignores the mouse until it moves again (and stays put a moment first). */
  private mouseStale = false;
  private keyedAt = 0;
  private spaceHeld = false;
  private descending = false;
  private modalKey = '';
  private bannerTimer = 0;
  private bannerQueued = 0;
  private bannerAt = 0;
  private floorKey = '';
  /** The five floors the map is paged to (null: the ones you're on). */
  private mapPage: number | null = null;
  private mapFloor = 0;
  /** Deepest floor the map last showed, so a newly opened room can light up. */
  private mapMax = 0;
  private mapSlide: 'prev' | 'next' | '' = '';
  private bladeSprite = '';
  /** Touch screens: long-press shows a tooltip instead of hover. */
  private touch = matchMedia('(pointer: coarse)').matches;
  private pressTimer = 0;
  private pressed = false;
  private pressAt = { x: 0, y: 0 };
  private hudTop = 0;
  private pendingZone = 0;
  /** Cards marked NEW while the Collection window is open (`id:lap:gold`): they lose the mark once it closes. */
  private newCardsShown = new Set<string>();
  /** The card collection being looked at: which lap's cards, and the gold copies or the ordinary ones. */
  private cardLap = 0;
  private cardGold = false;
  /** Cards found while away, revealed once the welcome-back panel is collected. */
  private offlineCards: Extract<Drop, { t: 'card' }>[] = [];
  /** Boss floors whose boss has been announced this session (it's only announced on a floor never beaten). */
  private bossAnnounced = new Set<number>();
  private toldAwaken = false;

  constructor(root: HTMLElement, game: Game, scene: Scene, hooks: UiHooks) {
    this.root = root;
    this.game = game;
    this.scene = scene;
    this.hooks = hooks;
    root.innerHTML = `
      <div class="hud-top">
        <div class="bank" data-tip="idle:patient"><span class="bank-ico">${sprite('coin', 5)}</span><b class="bank-v">0</b></div>
        <div class="rate"><span class="dps-w" data-tip="idle:sleeper"><b class="dps-v">0</b> <i class="long">${t('ui.hud.partyDps')}</i><i class="short">${t('ui.hud.partyDpsShort')}</i></span><span class="sep">·</span><span><b class="click-v">1</b> <i class="long">${t('ui.hud.attack')}</i><i class="short">${t('ui.hud.attackShort')}</i></span></div>
        <div class="streak"><i>${t('ui.hud.streak')}</i> <b class="streak-v">0</b> <span class="sep">·</span> <b class="streak-b"></b></div>
        <div class="floor pnl">
          <button class="btn icon sm" data-act="floorDown" aria-label="${t('ui.floor.previous')}">${G.left()}</button>
          <div class="floor-mid">
            <div class="floor-name" data-tip="floor"><b class="floor-n">${t('ui.floor', { floor: fmt(1) })}</b><span class="floor-sub"></span></div>
            <div class="floor-map"></div>
            <div class="floor-bar"><i></i><span></span></div>
          </div>
          <button class="btn icon sm" data-act="floorUp" aria-label="${t('ui.floor.next')}">${G.right()}</button>
          <button class="btn small auto" data-act="auto" data-tip="auto">${t('ui.floor.auto')}</button>
        </div>
        <div class="fever on" hidden><i></i><span></span><b class="fever-face">${skillIcon('rampage', 33)}</b></div>
        <div class="buffs"></div>
      </div>
      <div class="zone-map pnl"><button class="btn icon sm" data-act="zonePrev" aria-label="${t('ui.map.earlier')}">${G.left()}</button><div class="floor-map"></div><button class="btn icon sm" data-act="zoneNext" aria-label="${t('ui.map.later')}">${G.right()}</button></div>
      <div class="bars"></div>
      <div class="hint" hidden></div>
      <button class="btn vault-leave" data-act="leaveVault" hidden>${t('ui.vault.leave')}</button>
      <div class="vault-pick" hidden><b>${t('ui.vault.portal')}</b><span>${t('ui.vault.pick')}</span><div class="vp-faces"></div></div>
      <div class="hero-mark" hidden>▼</div>
      <div class="raid-mark" hidden><b>!</b></div>
      <div class="exit-mark" hidden><i>▲</i><b>${t('ui.vault.wayOut')}</b></div>
      <div class="keep-labels"></div>
      <div class="letterbox" aria-hidden="true"></div>
      <div class="banner" hidden><b></b><span></span></div>
      <div class="ticker"><span></span></div>
      <button class="ui-back" data-act="showUi" hidden><kbd>H</kbd><span>${t('ui.hud.showUi')}</span></button>
      <nav class="dock">
        <button class="btn dock-b" data-open="trophies" data-tip="dock:trophies">${G.trophy(3)}<span>${t('ui.dock.collection')}</span><em class="badge new" hidden></em></button>
        <button class="btn dock-b" data-open="abyss" data-tip="dock:abyss">${G.soul(3)}<span class="dock-souls">${t('ui.dock.ascend')}</span><em class="badge" hidden></em></button>
        <button class="btn dock-b dock-heart" data-open="heart" data-tip="dock:heart" hidden>${G.heart(3)}<span>${t('ui.dock.heart')}</span><em class="badge bound" hidden></em></button>
        <button class="btn dock-b dock-keep" data-act="keep" data-tip="dock:keep" hidden></button>
        <button class="btn dock-b dock-satchel" data-open="satchel" data-tip="dock:satchel" hidden>${candle(2, false, 0)}<span>${t('ui.dock.satchel')}</span></button>
        <button class="btn dock-b" data-open="stats" data-tip="dock:stats">${G.stats(3)}<span>${t('ui.dock.stats')}</span></button>
        <button class="btn dock-b" data-open="settings" data-tip="dock:settings">${G.menu(3)}<span>${t('ui.dock.options')}</span></button>
        <button class="btn icon mute" data-act="mute" data-tip="dock:mute" hidden></button>
      </nav>
      <nav class="abilities" aria-label="${t('ui.abilities')}"></nav>
      <div class="drops"></div>
      <aside class="shop">
        <header class="shop-head"><h2>${t('ui.shop.title')}</h2><span class="shop-autos"><span class="auto-lbl" hidden>${t('ui.shop.auto')}</span><button class="btn small auto-upg auto-hire" data-act="autoHire" data-tip="shop:hire" hidden>${t('ui.shop.autoLevels')}</button><button class="btn small auto-upg" data-act="autoUpg" data-tip="shop:auto" hidden>${t('ui.shop.autoUpgrades')}</button></span><span class="sheet-grip" aria-hidden="true"></span></header>
        <div class="modes">
          <span>${t('ui.shop.hire')}</span>
          <button class="btn mode" data-mode="1">×1</button><button class="btn mode" data-mode="10">×10</button><button class="btn mode" data-mode="25">×25</button><button class="btn mode" data-mode="100">×100</button><button class="btn mode" data-mode="next" data-tip="shop:next">${t('ui.shop.next')}</button><button class="btn mode" data-mode="-1">${t('ui.shop.max')}</button>
        </div>
        <div class="gens"></div>
      </aside>
      <div class="toasts"></div>
      <div class="pops"></div>
      <div class="tip pnl" hidden></div>
      <div class="modal-wrap" hidden><div class="modal pnl"></div></div>
      <div class="curtain" hidden><b></b><span></span></div>
      <div class="blade" hidden><div class="blade-in"></div><i class="blade-act">${ACT_GLYPH}</i></div>
    `;
    const q = (sel: string) => root.querySelector(sel) as HTMLElement;
    this.floorMaps = [...root.querySelectorAll<HTMLElement>('.floor-map')];
    this.el = {
      bank: q('.bank-v'), bankIco: q('.bank-ico'), dps: q('.dps-v'), click: q('.click-v'), rate: q('.rate'), streak: q('.streak'), streakV: q('.streak-v'), streakB: q('.streak-b'), dpsWrap: q('.dps-w'), bankWrap: q('.bank'),
      floorN: q('.floor-n'), floorSub: q('.floor-sub'), floorBar: q('.floor-bar i'), floorBarT: q('.floor-bar span'), floorBox: q('.floor'),
      zonePrev: q('[data-act=zonePrev]'), zoneNext: q('[data-act=zoneNext]'), down: q('[data-act=floorDown]'), up: q('[data-act=floorUp]'), auto: q('[data-act=auto]'),
      fever: q('.fever'), feverBar: q('.fever > i'), feverLabel: q('.fever > span'), buffs: q('.buffs'), bars: q('.bars'), hint: q('.hint'), vaultPick: q('.vault-pick'), vaultLeave: q('.vault-leave'), vaultFaces: q('.vp-faces'), heroMark: q('.hero-mark'), raid: q('.raid-mark'), exitMark: q('.exit-mark'),
      banner: q('.banner'), ticker: q('.ticker span'), shop: q('.shop'),
      autoUpg: q('.auto-upg:not(.auto-hire)'), autoHire: q('.auto-hire'), autoLbl: q('.auto-lbl'), gens: q('.gens'), toasts: q('.toasts'), pops: q('.pops'), tip: q('.tip'),
      blade: q('.blade'), bladeIn: q('.blade-in'), modalWrap: q('.modal-wrap'), modal: q('.modal'), curtain: q('.curtain'), mute: q('.mute'), abyssBadge: q('[data-open=abyss] .badge'), soulsLabel: q('.dock-souls'), heartBtn: q('.dock-heart'), heartBadge: q('.dock-heart .badge'), keepBtn: q('[data-act=keep]'), keepLabels: q('.keep-labels'),
      cardBadge: q('[data-open=trophies] .badge'), dock: q('.dock'), abilities: q('.abilities'), drops: q('.drops'),
    };

    COMPS.forEach((c, i) => {
      const row = document.createElement('button');
      row.className = 'gen';
      row.dataset.comp = String(i);
      row.dataset.tip = `comp:${i}`;
      row.innerHTML = `
        <span class="gen-ico">${charFit(c.sprite, 40)}</span>
        <span class="gen-mid"><b class="gen-name"></b><span class="gen-cost"></span><span class="traits"></span></span>
        <span class="gen-right"><b class="gen-lv"></b><small class="gen-dps"></small></span>
        <span class="gen-hero" data-hero="${i}" data-tip="hero:${i}">${G.heroStar()}</span>`;
      this.el.gens.appendChild(row);
      this.rows.push(row);
      this.rowCache.push('');
    });

    // Skills you press first (top to bottom matches keys 1–9), then the always-on ones below a rule. Those aren't
    // buttons: nothing happens on a click.
    const column = [...ABILITIES.filter((a) => a.kind !== 'passive'), ...ABILITIES.filter((a) => a.kind === 'passive')];
    for (const a of column) {
      const slot = document.createElement(a.kind === 'passive' ? 'div' : 'button');
      slot.className = 'ab locked';
      slot.dataset.ability = a.id;
      if (a.kind === 'passive' && a === column.find((x) => x.kind === 'passive')) slot.dataset.gap = '';
      slot.dataset.tip = `ab:${a.id}`;
      slot.innerHTML = `${skillIcon(a.id, 33)}<span class="ab-fill"></span><span class="ab-time"></span><span class="ab-lock">${G.lock()}</span>`;
      this.el.abilities.appendChild(slot);
      // The demo's last button skill: after it, a locked slot for each of the full game's.
      if (DEMO && a === column.filter((x) => x.kind !== 'passive').at(-1)) {
        for (let k = 0; k < DEMO_LOCKED_SKILLS; k++) {
          const locked = document.createElement('div');
          locked.className = 'ab locked full-game';
          locked.dataset.tip = 'fullGame';
          locked.innerHTML = `<span class="ab-lock">${G.lock()}</span>`;
          this.el.abilities.appendChild(locked);
        }
      }
    }

    this.bind();
    // A card shows when it's picked up off the floor (the scene sets it down and tells us).
    this.scene.onLoot = (ev) => this.showCard(ev);
    this.bindSheet();
    this.syncMode();
    this.syncMute();
    this.layout();
    addEventListener('resize', () => {
      this.layout();
      this.fitFloorSub();
    });
    // Measured in the pixel font, so measure again once it's in.
    document.fonts.ready.then(() => this.fitFloorSub());
    // The dock grows as buttons unlock (the Room one appears after the first awakening): keep the ticker clear of it.
    new ResizeObserver(() => this.layout()).observe(this.root.querySelector('.dock')!);
    setNotation(game.s.settings.notation);
    if (game.s.settings.hideUi) this.setUiHidden(true);
    this.nextNews();
  }

  // ---------- layout ----------

  /**
   * Three shapes: desktop (party panel on the right, roomy HUD), landscape phone (narrow
   * panel, compact HUD) and portrait phone (compact HUD, party in a bottom sheet you can
   * collapse). The camera then frames the fight in whatever space is left.
   */
  private layout() {
    const w = innerWidth;
    const h = innerHeight;
    const sheet = w < 760 && h > w;
    const compact = sheet || h < 560 || w < 900;
    const body = document.body.classList;
    body.toggle('phone', sheet);
    body.toggle('compact', compact);
    // Where the panel rests, not where it is mid-slide (H slides it away and back).
    const shop = this.el.shop;
    // With the interface hidden (H) the party panel is gone, so the fight gets its space.
    const shopLeft = this.uiHidden ? w : shop.offsetLeft;
    const shopTop = this.uiHidden ? h : shop.offsetTop;
    // The ability column stands between the fight and the party panel (on a phone it's a row along the bottom instead).
    const column = sheet ? 0 : this.el.abilities.getBoundingClientRect().width;
    const freeW = sheet ? w : shopLeft - column;
    const freeH = sheet ? shopTop : h;
    // shownW is the width with the interface up, so hiding it (H) doesn't zoom the Keep.
    this.field = { w: freeW, h: freeH, shownW: this.uiHidden ? this.field.shownW : freeW };
    this.root.style.setProperty('--free-w', `${freeW}px`);
    // The floor map sits in the top-left corner only when the gold counter, centered over the fight, can't reach it.
    body.toggle('map-in-bar', compact || freeW < 980);
    this.root.style.setProperty('--free-h', `${freeH}px`);
    // The news ticker starts where the dock ends (the dock grows as features are added).
    const dock = this.root.querySelector('.dock')!.getBoundingClientRect();
    this.root.style.setProperty('--dock-r', `${Math.round(dock.right + 20)}px`);
    // Frame the fight below the HUD (the floor bar is the last part that always shows).
    const hud = this.el.floorBox.getBoundingClientRect();
    this.hudTop = compact ? Math.round(hud.bottom + 4) : 0;
    this.scene.setViewport(sheet ? 0 : w - shopLeft + column, sheet ? h - shopTop : 0, this.hudTop);
  }

  private uiHidden = false;

  /** H: hide the party panel, dock and floor map for a clean view, with a small way back in the corner. */
  private setUiHidden(on: boolean) {
    if (on === this.uiHidden) return;
    this.uiHidden = on;
    if (this.game.s.settings.hideUi !== on) {
      this.game.s.settings.hideUi = on;
      this.hooks.settings();
    }
    document.body.classList.toggle('ui-hidden', on);
    if (!on) document.body.classList.remove('peek-shop', 'peek-dock', 'peek-map');
    this.root.querySelector<HTMLElement>('.ui-back')!.hidden = !on;
    this.layout();
    if (!on) this.scene.bringHeroIntoView();
  }

  /** With the interface hidden, the mouse near the right edge brings back the party panel, near the bottom the dock and
   *  near the top-left the floor map, each over the fight until the mouse leaves it. */
  private peek(e: PointerEvent) {
    const body = document.body.classList;
    if (!this.uiHidden || e.pointerType !== 'mouse') return;
    const x = e.clientX;
    const y = e.clientY;
    // (The skills ride out beside the panel, so they count as part of it.)
    const panelWidth = this.el.shop.offsetWidth + this.el.abilities.offsetWidth;
    // Reaching for a skill on the edge doesn't pull the panel out from under it: only the edge below the skills does.
    const skills = this.el.abilities.querySelectorAll<HTMLElement>('.ab:not([hidden])');
    const skillsBottom = skills.length ? skills[skills.length - 1].getBoundingClientRect().bottom + PEEK_SLACK / 2 : 0;
    const showShop = (x >= innerWidth - PEEK_SHOP_AT && (body.contains('peek-shop') || y > skillsBottom))
      || (body.contains('peek-shop') && x >= innerWidth - panelWidth - PEEK_SLACK);
    const dock = this.el.dock;
    // (Its spot when out: sliding away doesn't move its layout box.)
    const dockRight = dock.offsetLeft + dock.offsetWidth + PEEK_SLACK;
    const showDock = x <= dockRight && (y >= innerHeight - PEEK_DOCK_AT || (body.contains('peek-dock') && y >= innerHeight - dock.offsetHeight - 12 - PEEK_SLACK));
    const map = this.root.querySelector<HTMLElement>('.zone-map')!;
    const showMap = x <= map.offsetLeft + map.offsetWidth + PEEK_SLACK && (y <= PEEK_MAP_AT || (body.contains('peek-map') && y <= map.offsetTop + map.offsetHeight + PEEK_SLACK));
    body.toggle('peek-shop', showShop);
    body.toggle('peek-dock', showDock && !showShop);
    body.toggle('peek-map', showMap && !showShop);
  }

  /** Portrait sheet: folded (header only), half (default) or full height. */
  private setSheet(state: 'min' | 'half' | 'full') {
    const shop = this.el.shop;
    const was = shop.classList.contains('min') ? 'min' : shop.classList.contains('full') ? 'full' : 'half';
    shop.style.height = '';
    shop.classList.toggle('min', state === 'min');
    shop.classList.toggle('full', state === 'full');
    if (state !== was) this.hooks.sound(state === 'min' ? 'close' : 'open', { vol: 0.4 });
    // Re-frame once the sheet has finished sliding (and once more in case the transition is skipped).
    shop.addEventListener('transitionend', () => this.layout(), { once: true });
    setTimeout(() => this.layout(), 400);
  }

  /** Drag the sheet's header to resize it; it snaps to folded / half / full. A tap toggles folded ↔ half. */
  private bindSheet() {
    const head = this.el.shop.querySelector('.shop-head') as HTMLElement;
    let drag: { y: number; h: number; t: number; moved: boolean } | null = null;
    head.addEventListener('pointerdown', (e) => {
      if (!document.body.classList.contains('phone')) return;
      drag = { y: e.clientY, h: this.el.shop.getBoundingClientRect().height, t: performance.now(), moved: false };
      this.el.shop.classList.add('dragging');
      try {
        head.setPointerCapture(e.pointerId);
      } catch { /* pointer already gone: the drag still works while it stays on the header */ }
    });
    head.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 6) drag.moved = true;
      if (drag.moved) this.el.shop.style.height = `${Math.max(46, Math.min(innerHeight * 0.85, drag.h - dy))}px`;
    });
    const end = (e: PointerEvent) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      this.el.shop.classList.remove('dragging');
      const shop = this.el.shop;
      const state = shop.classList.contains('min') ? 'min' : shop.classList.contains('full') ? 'full' : 'half';
      if (!d.moved) return this.setSheet(state === 'min' ? 'half' : state === 'full' ? 'half' : 'min');
      // Snap by where it was let go, nudged by a quick flick.
      const h = shop.getBoundingClientRect().height;
      const v = (d.y - e.clientY) / Math.max(1, performance.now() - d.t);
      const target = h + v * 250;
      const stops: [number, 'min' | 'half' | 'full'][] = [[46, 'min'], [innerHeight * 0.38, 'half'], [innerHeight * 0.78, 'full']];
      stops.sort((a, b) => Math.abs(a[0] - target) - Math.abs(b[0] - target));
      this.setSheet(stops[0][1]);
    };
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  }

  // ---------- input ----------

  private bind() {
    const r = this.root;
    // Picking up the controller (or putting it down): the hint, the open tooltip and the Keep's prompts change words.
    padHooks.change = () => {
      this.hintState = '~';
      delete this.el.keepLabels.dataset.ids;
      this.refreshTip();
      if (this.modal === 'keys') this.renderModal(true);
    };
    // Clicking the chamber: the treasure goblin first, then whichever monster is nearest.
    addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.modal || this.descending) return;
      const t = e.target as HTMLElement;
      if (t.closest('button, .shop, .pnl, .dock, input, textarea')) return;
      // Every click on the field swings, even with nothing to hit.
      this.swing();
      // Clicks do nothing else while the party is on the stairs; the interlude plays out in full.
      if (this.scene.busy) return;
      if (this.scene.pickLoot(e.clientX, e.clientY)) return;
      if (this.game.raid && this.scene.hitRaider(e.clientX, e.clientY)) {
        this.game.catchRaid();
        return;
      }
      const goblin = this.game.vault ? this.scene.hitVaultGoblin(e.clientX, e.clientY) : null;
      if (goblin !== null) {
        this.game.catchVaultGoblin(goblin);
        return;
      }
      // On a touch screen, a finger held on the battlefield leads your hero (lift it and they fight on their own).
      if (e.pointerType !== 'mouse') {
        this.fingerDown = true;
        this.heroAim = { x: e.clientX, y: e.clientY };
      }
      if (this.scene.overMonster(e.clientX, e.clientY)) this.onMonsterAt = performance.now();
      // Hold to keep attacking (at most MANUAL_RATE a second, so there's nothing to gain from clicking faster).
      const id = this.scene.pick(e.clientX, e.clientY);
      this.game.hold = { id, x: e.clientX, y: e.clientY };
      this.game.click(id, e.clientX, e.clientY);
    });
    const letGo = () => {
      this.game.hold = null;
      this.spaceHeld = false;
      if (this.fingerDown) {
        this.fingerDown = false;
        this.heroAim = null;
      }
    };
    // A clicked button lets go of keyboard focus, so Space goes back to attacking instead of pressing it again.
    addEventListener('pointerup', (e) => {
      if (!this.spaceHeld) this.game.hold = null;
      if (e.pointerType !== 'mouse') this.coinPointer = null;
      if (e.pointerType !== 'mouse' && this.fingerDown) {
        this.fingerDown = false;
        this.heroAim = null;
      }
      if (e.pointerType === 'mouse') (document.activeElement as HTMLElement | null)?.closest?.('button')?.blur();
    });
    addEventListener('pointercancel', letGo);
    addEventListener('blur', letGo);
    addEventListener('pointermove', (e) => {
      this.peek(e);
      const t = e.target as HTMLElement;
      const over = !t.closest('#ui button, #ui .shop, #ui .pnl') && (this.scene.overMonster(e.clientX, e.clientY) || this.scene.overLoot(e.clientX, e.clientY) || (!!this.game.raid && this.scene.hitRaider(e.clientX, e.clientY)) || (!!this.game.vault && this.scene.hitVaultGoblin(e.clientX, e.clientY) !== null));
      document.body.classList.toggle('grab', over);
      // Over the battlefield, a mouse gets a sword instead of an arrow.
      // The whole dock strip counts as the dock, gaps between its buttons included: a normal cursor there, and no steering.
      const dock = this.el.dock.getBoundingClientRect();
      const overDock = e.clientX > dock.left - 10 && e.clientX < dock.right + 10 && e.clientY > dock.top - 10 && e.clientY < dock.bottom + 10;
      const field = e.pointerType === 'mouse' && !overDock && !t.closest('#ui button, #ui .shop, #ui .pnl, #ui .dock, #ui .modal-wrap') && !this.modal;
      // A mouse gets the sprite cursor over the game, the dock and the Keep; the companion list and open panels keep a
      // plain cursor. Touch has none.
      const mouse = e.pointerType === 'mouse';
      const sprite = mouse && !t.closest('#ui .shop, #ui .modal-wrap');
      this.el.blade.hidden = !sprite;
      document.body.classList.toggle('blade-on', sprite);
      this.pointer = field ? { x: e.clientX, y: e.clientY } : null;
      if (field && this.scene.overMonster(e.clientX, e.clientY)) this.onMonsterAt = performance.now();
      this.coinPointer = { x: e.clientX, y: e.clientY };
      this.inputAt = performance.now();
      this.mouseStale = false;
      // Your hero follows the mouse anywhere over the battlefield, HUD overlays included. Reaching for a button
      // leaves them heading where you last pointed; over the party panel (or off the window) they fight on their own.
      if (e.pointerType === 'mouse') {
        const inField = e.clientX < this.field.w && e.clientY < this.field.h;
        if (!inField) this.heroAim = null;
        else if (!overDock && !t.closest('#ui button, #ui .shop, #ui .modal-wrap')) {
          this.heroAim = { x: e.clientX, y: e.clientY };
        }
      } else if (this.fingerDown) this.heroAim = { x: e.clientX, y: e.clientY };
      // Holding the attack down follows the cursor onto whichever monster it's over now; off the battlefield it goes back
      // to the front monster (x -1: the swing shows on whoever is hit, never over the panels).
      if (this.game.hold) {
        this.game.hold.x = field ? e.clientX : -1;
        this.game.hold.y = field ? e.clientY : -1;
        this.game.hold.id = field ? this.scene.pick(e.clientX, e.clientY) : null;
      }
      if (sprite) this.el.blade.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    });
    document.addEventListener('pointerleave', () => {
      this.coinPointer = null;
      this.heroAim = null;
      this.el.blade.hidden = true;
      document.body.classList.remove('blade-on');
    });
    // Keys do nothing while the first awakening plays (it plays through; nothing else should hear them).
    addEventListener('keydown', (e) => {
      if (!this.keepView?.inScene) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    // In the Keep, Space, Enter or E uses whatever you're standing at.
    addEventListener('keydown', (e) => {
      const near = this.keepView?.near;
      if (!near || this.modal || e.repeat || !['Space', 'Enter', 'KeyE'].includes(e.code)) return;
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (near === 'koko') this.keepView!.petHeld = true;
      this.station(near);
    }, true);
    addEventListener('keyup', (e) => {
      if (this.keepView && ['Space', 'Enter', 'KeyE'].includes(e.code)) this.keepView.petHeld = false;
    });
    addEventListener('keydown', (e) => {
      this.inputAt = performance.now();
      if (e.key === 'Tab' && this.modal) this.tabInModal(e);
      // (Only real keys: a controller sends arrows of its own to walk your hero.)
      if (e.key.startsWith('Arrow') && this.modal && e.isTrusted && !(e.target as HTMLElement).closest('input[type=number], textarea')) this.arrowInModal(e);
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      const escapedModal = e.key === 'Escape' && !!this.modal;
      if (escapedModal) this.backModal();
      // A card in the panel isn't a button: Enter or Space on it opens it all the same.
      const cardCell = this.modal === 'cards' && !this.popCard && (e.key === 'Enter' || e.key === ' ') ? (e.target as HTMLElement).closest<HTMLElement>('.mc-cell[data-tip^="card:"]') : null;
      if (cardCell) {
        e.preventDefault();
        this.openPop(cardCell.dataset.tip!.slice(5));
      }
      // ? lists the shortcuts.
      if (e.key === '?' && !e.repeat) {
        if (this.modal === 'keys') this.backModal();
        else if (!this.modal) this.openModal('keys');
      }
      // H hides the interface for screenshots; H again or Escape brings it back (an Escape that shut a window stops there).
      if (e.key.toLowerCase() === 'h' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) this.setUiHidden(!this.uiHidden);
      else if (e.key === 'Escape' && !escapedModal) this.setUiHidden(false);
      // The number keys use the abilities in the column, in order.
      if (/^[1-9]$/.test(e.key) && !e.repeat && !this.modal) {
        const id = KEYED[Number(e.key) - 1];
        const slot = id && this.el.abilities.querySelector<HTMLElement>(`[data-ability="${id}"]`);
        if (slot) {
          // Cooling down, still charging or not unlocked yet: the same "no" as clicking it.
          if (this.game.useAbility(id)) this.refreshTip();
          else this.deny(slot);
        }
      }
      // Holding Space attacks just like holding the mouse down; its repeats would otherwise scroll the party panel.
      if (e.key === ' ' && e.repeat && this.spaceHeld) e.preventDefault();
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !this.modal && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault();
        this.swing();
        if (this.scene.busy) return;
        // The sword swings at the monster under the cursor, or at the front one if the cursor's off the field. On a
        // controller there's no cursor: at the one nearest your hero.
        const aim = padFamily() ? this.scene.heroScreen(this.game) : this.pointer;
        const at = aim ?? { x: -1, y: -1 };
        const id = aim ? this.scene.pick(at.x, at.y) : null;
        // (A controller's attack counts as being at a monster, as the mouse over one does, for the hints that wait on it.)
        if (padFamily() && id !== null) this.onMonsterAt = performance.now();
        if (e.key === ' ') {
          this.spaceHeld = true;
          this.game.hold = { id, ...at };
        }
        this.game.click(id, at.x, at.y);
      }
    });
    addEventListener('keyup', (e) => {
      if (e.key === ' ' && this.spaceHeld) letGo();
    });
    const dirOf = (e: KeyboardEvent) => ({ w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' } as const)[e.key.toLowerCase() as 'w'];
    addEventListener('keydown', (e) => {
      const dir = dirOf(e);
      if (!dir || this.modal || (e.target as HTMLElement).closest('input, textarea')) return;
      this.keys.add(dir);
      this.mouseStale = true;
      if (e.key.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      const dir = dirOf(e);
      if (dir) this.keys.delete(dir);
    });
    addEventListener('blur', () => this.keys.clear());

    r.addEventListener('click', (e) => {
      this.shiftClick = e.shiftKey;
      if (this.pressed) {
        // That was a long-press to read the tooltip, not a purchase.
        this.pressed = false;
        return;
      }
      const t = e.target as HTMLElement;
      // (A controller picks the floor's name box, not its number.)
      if (t.closest('.floor-n') || (padFamily() && t.closest('.floor-name'))) return this.jumpFloor();
      const hero = t.closest<HTMLElement>('[data-hero]');
      if (hero) {
        if (this.game.setHero(Number(hero.dataset.hero))) {
          if (this.game.s.heroTips === 1) this.game.s.heroTips = 2;
          this.hooks.sound('toggle', { vol: 0.6 });
          this.refreshTip();
        } else this.deny(hero);
        return;
      }
      const pick = t.closest<HTMLElement>('[data-vault-hero]');
      if (pick) {
        this.enterVault(Number(pick.dataset.vaultHero));
        return;
      }
      const ability = t.closest<HTMLElement>('[data-ability]');
      if (ability) {
        if (ABILITY_BY_ID.get(ability.dataset.ability as AbilityId)!.kind === 'passive') return;
        if (this.game.useAbility(ability.dataset.ability as AbilityId)) this.refreshTip();
        else this.deny(ability);
        return;
      }
      // A trait square never falls through to the row (that would level the companion instead).
      const trait = t.closest<HTMLElement>('.trait');
      if (trait) {
        if (trait.classList.contains('got')) return;
        if (trait.dataset.trait && this.game.buyUpg(trait.dataset.trait)) this.refreshTip();
        else this.deny(trait);
        return;
      }
      const comp = t.closest<HTMLElement>('[data-comp]');
      if (comp) {
        if (this.game.buyComp(Number(comp.dataset.comp))) this.refreshTip();
        else this.deny(comp);
        return;
      }
      const upg = t.closest<HTMLElement>('[data-upg]');
      if (upg) {
        if (this.game.buyUpg(upg.dataset.upg!)) this.hideTip();
        else this.deny(upg);
        return;
      }
      const cardCell = this.modal === 'cards' && !this.popCard ? t.closest<HTMLElement>('.mc-cell[data-tip^="card:"]') : null;
      if (cardCell) {
        this.openPop(cardCell.dataset.tip!.slice(5));
        return;
      }
      const cardView = t.closest<HTMLElement>('[data-card-lap], [data-card-gold]');
      if (cardView) {
        if (cardView.dataset.cardLap) this.cardLap = Number(cardView.dataset.cardLap);
        if (cardView.dataset.cardGold) this.cardGold = cardView.dataset.cardGold === '1';
        this.hooks.sound('toggle', { vol: 0.5 });
        this.renderModal();
        return;
      }
      const legendMode = t.closest<HTMLElement>('[data-legend-buy]');
      if (legendMode) {
        this.game.s.settings.legendBuy = Number(legendMode.dataset.legendBuy) as 1 | 10 | 100 | 1000 | -1;
        this.hooks.sound('toggle', { vol: 0.5 });
        this.renderModal(true);
        return;
      }
      const mode = t.closest<HTMLElement>('[data-mode]');
      if (mode) {
        this.game.s.settings.buyMode = mode.dataset.mode === 'next' ? 'next' : (Number(mode.dataset.mode) as 1 | 10 | 25 | 100 | -1);
        this.hooks.sound('toggle', { vol: 0.5 });
        this.syncMode();
        this.rowCache.fill('');
        return;
      }
      const setTab = t.closest<HTMLElement>('[data-settab]');
      if (setTab) {
        this.setTab = setTab.dataset.settab as typeof this.setTab;
        this.hooks.sound('toggle', { vol: 0.5 });
        this.renderModal();
        return;
      }
      const lang = t.closest<HTMLElement>('[data-lang]');
      if (lang) {
        if (lang.dataset.lang !== chosenLanguage()) this.hooks.language(lang.dataset.lang!);
        return;
      }
      const open = t.closest<HTMLElement>('[data-open]');
      if (open) {
        // A tab turns a page; anything else opens a window.
        if (open.classList.contains('tab')) this.hooks.sound('toggle', { vol: 0.5 });
        else this.hooks.sound('open', { vol: 0.5 });
        this.openModal(open.dataset.open!);
        return;
      }
      const bound = t.closest<HTMLElement>('[data-bound]');
      if (bound) {
        const id = bound.dataset.bound as BoundId;
        if (this.game.buyBound(id)) {
          this.renderModal(true);
          this.refreshTip();
          this.flareLegend(id);
          this.keepView?.cheer(`bound:${id}`);
        } else this.deny(bound);
        return;
      }
      const old = t.closest<HTMLElement>('[data-legend]');
      if (old) {
        const id = old.dataset.legend as LegendId;
        if (this.game.levelLegend(id, this.game.s.settings.legendBuy)) {
          this.renderModal(true);
          this.refreshTip();
          this.flareLegend(id);
          this.keepView?.cheer(`legend:${id}`);
        } else this.deny(old);
        return;
      }
      const put = t.closest<HTMLElement>('[data-put]');
      if (put && (this.modal === 'dan' || this.modal === 'victor')) {
        if (this.tradeBusy) return;
        this.tradePut(this.modal, put.dataset.put!);
        this.renderModal();
        return;
      }
      const take = t.closest<HTMLElement>('[data-take]');
      if (take) {
        if (this.tradeBusy) return;
        this.trade.side.splice(this.trade.side.lastIndexOf(take.dataset.take!), 1);
        this.hooks.sound('click', { vol: 0.3 });
        this.renderModal();
        return;
      }
      const pickEl = t.closest<HTMLElement>('[data-pick]');
      if (pickEl) {
        if (pickEl.classList.contains('on')) return;
        this.legendPick = pickEl.dataset.pick as LegendId;
        this.hooks.sound('toggle', { vol: 0.4 });
        this.renderModal();
        this.el.modal.querySelector(`[data-pick="${this.legendPick}"]`)?.classList.add('materialize');
        return;
      }
      const away = t.closest<HTMLElement>('[data-mark-away]');
      if (away) {
        if (this.game.rerollMark(Number(away.dataset.markAway))) this.renderModal();
        else this.deny(away);
        return;
      }
      const here = t.closest<HTMLElement>('[data-mark-here]');
      if (here) {
        if (this.game.moveMarkTo(Number(here.dataset.markHere))) this.renderModal();
        else this.deny(here);
        return;
      }
      const cur = t.closest<HTMLElement>('[data-cursor]');
      if (cur) {
        if (!this.cursorOpen(cur.dataset.cursor!)) return this.deny(cur);
        // Tapping the one you're wearing takes it off: back to your best bought blade.
        const id = cur.dataset.cursor!;
        this.game.s.settings.cursor = this.game.s.settings.cursor === id ? 'auto' : id;
        this.hooks.sound('equip', { vol: 0.5 });
        this.hooks.settings();
        this.renderModal();
        return;
      }
      const go = t.closest<HTMLElement>('[data-goto]');
      if (go) {
        // Going back to an earlier floor stays there to farm it (Auto off), like the back arrow.
        const f = Number(go.dataset.goto);
        if (this.game.goFloor(f) && f < this.game.s.maxFloor) this.game.s.auto = false;
        return;
      }
      const act = t.closest<HTMLElement>('[data-act]');
      // (A floor box and its label inside a clickable row aren't the row.)
      if (act && !t.closest('input, label')) this.action(act.dataset.act!, act);
    });
    this.el.modalWrap.addEventListener('pointerdown', (e) => {
      if (e.target === this.el.modalWrap || (e.target as HTMLElement).matches('.cardpop')) this.backModal();
    });

    // The Satchel: drag a stack onto another cell to move it there (swapping with what's there).
    r.addEventListener('dragstart', (e) => {
      const from = (e.target as HTMLElement).closest<HTMLElement>('.sat-cell.item');
      if (!from || !e.dataTransfer) return;
      e.dataTransfer.setData('text/plain', from.dataset.cell!);
      e.dataTransfer.effectAllowed = 'move';
      from.classList.add('dragging');
    });
    r.addEventListener('dragend', (e) => (e.target as HTMLElement).classList?.remove('dragging'));
    r.addEventListener('dragover', (e) => {
      const over = (e.target as HTMLElement).closest<HTMLElement>('.sat-cell');
      if (!over) return;
      e.preventDefault();
      r.querySelectorAll('.sat-cell.drop').forEach((el) => el !== over && el.classList.remove('drop'));
      over.classList.add('drop');
    });
    r.addEventListener('drop', (e) => {
      const to = (e.target as HTMLElement).closest<HTMLElement>('.sat-cell');
      const from = e.dataTransfer?.getData('text/plain');
      if (!to || from === undefined || from === '') return;
      e.preventDefault();
      this.game.moveSatchel(Number(from), Number(to.dataset.cell));
      this.renderModal(true);
    });

    r.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.dataset.trip) {
        const floor = Math.floor(Number(t.value));
        // Past this run's deepest floor goes to the deepest (and the box says so).
        if (floor >= 1) {
          const deepest = this.game.s.maxFloor;
          if (floor > deepest) t.value = String(deepest);
          if (t.dataset.trip === 'all') this.tripAllPick = Math.min(floor, deepest);
          else this.tripPick[Number(t.dataset.trip)] = Math.min(floor, deepest);
          this.renderModal(true);
        }
        return;
      }
      const key = t.dataset.set as 'sfxVol' | 'musicVol' | undefined;
      if (!key) return;
      this.game.s.settings[key] = Number(t.value) / 100;
      const shown = t.closest('.opt')?.querySelector('.opt-v b');
      if (shown) shown.textContent = `${t.value}%`;
      this.hooks.settings();
    });

    r.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
      if (!t || t === this.tipAnchor) return;
      this.showTip(t);
    });
    // Touch: press and hold anything with a tooltip to read it (the tap that follows won't buy).
    r.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
      clearTimeout(this.pressTimer);
      this.hideTip();
      if (!t) return;
      this.pressAt = { x: e.clientX, y: e.clientY };
      this.pressTimer = window.setTimeout(() => {
        this.pressed = true;
        this.showTip(t);
        navigator.vibrate?.(10);
      }, 420);
    });
    // A finger that moves is scrolling, not pressing.
    r.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && Math.hypot(e.clientX - this.pressAt.x, e.clientY - this.pressAt.y) > 10) clearTimeout(this.pressTimer);
    });
    r.addEventListener('scroll', () => clearTimeout(this.pressTimer), true);
    const release = () => {
      clearTimeout(this.pressTimer);
      if (this.pressed) setTimeout(() => this.hideTip(), 1800);
    };
    r.addEventListener('pointerup', release);
    r.addEventListener('pointercancel', release);
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    r.addEventListener('pointerout', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
      const to = (e.relatedTarget as HTMLElement | null)?.closest?.('[data-tip]');
      if (t && t === this.tipAnchor && to !== t) this.hideTip();
    });
  }

  private deny(el: HTMLElement) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    this.hooks.sound('nope', { vol: 0.3, rate: 1.4 });
  }

  private action(act: string, el: HTMLElement) {
    const g = this.game;
    const s = g.s.settings;
    switch (act) {
      case 'close': this.backModal(); break;
      case 'cpTurn': this.stepPop(el.dataset.step === 'left' ? -1 : 1); break;
      case 'autoUpg':
        g.s.settings.autoUpg = !g.s.settings.autoUpg;
        g.s.autoTipSeen = true;
        this.refreshTip();
        break;
      case 'autoHire':
        g.s.settings.autoHire = !g.s.settings.autoHire;
        g.s.autoHireTipSeen = true;
        this.refreshTip();
        break;
      case 'sound':
        s.muted = !s.muted;
        this.syncMute();
        this.hooks.settings();
        this.renderModal();
        break;
      case 'floorDown':
        if (g.goFloor(g.s.floor - 1)) g.s.auto = false;
        break;
      case 'floorUp': g.goFloor(g.s.floor + 1); break;
      case 'zonePrev':
      case 'zoneNext':
        this.mapPage = Math.max(0, (this.mapPage ?? Math.floor((g.s.floor - 1) / MAP_ROOMS)) + (act === 'zonePrev' ? -1 : 1));
        this.mapSlide = act === 'zonePrev' ? 'prev' : 'next';
        this.renderFloor();
        break;
      case 'auto':
        g.setAuto(!g.s.auto);
        this.hooks.sound('toggle', { vol: 0.5 });
        break;
      case 'mute':
        s.muted = !s.muted;
        this.syncMute();
        this.hooks.settings();
        break;
      case 'music':
      case 'particles':
      case 'calm':
      case 'shake':
      case 'numbers':
      case 'blood':
      case 'cinematics':
        s[act] = !s[act];
        this.hooks.settings();
        this.renderModal();
        break;
      case 'hideUi':
        this.setUiHidden(!this.uiHidden);
        this.renderModal();
        break;
      case 'notation':
        s.notation = s.notation === 'short' ? 'sci' : 'short';
        setNotation(s.notation);
        this.rowCache.fill('');
        this.hooks.settings();
        this.renderModal();
        break;
      case 'export': {
        const ta = this.el.modal.querySelector('textarea') as HTMLTextAreaElement;
        ta.value = this.hooks.exportSave();
        ta.select();
        navigator.clipboard?.writeText(ta.value).then(() => this.toast(t('ui.toast.saveCopied'), 'check'), () => {});
        break;
      }
      case 'import': {
        const ta = this.el.modal.querySelector('textarea') as HTMLTextAreaElement;
        if (!this.hooks.importSave(ta.value.trim())) this.toast(t('ui.toast.saveBad'), 'close');
        break;
      }
      case 'mainMenu':
        this.hooks.mainMenu();
        break;
      case 'reset':
        if (!this.resetArmed) {
          this.resetArmed = true;
          this.renderModal();
          setTimeout(() => {
            this.resetArmed = false;
            if (this.modal === 'settings') this.renderModal();
          }, 3000);
        } else {
          // A third time, in a window of its own: what goes, and that it can't come back.
          this.resetArmed = false;
          this.renderWipeConfirm();
        }
        break;
      case 'descend': this.renderDescendConfirm(); break;
      case 'wipeGo': this.hooks.reset(); break;
      case 'wipeBack': this.backModal(); break;
      case 'summon': {
        const id = this.legendPick;
        if (id && this.game.summonLegend(id)) {
          this.renderModal();
          this.flareLegend(id, false);
        } else this.deny(el);
        break;
      }
      case 'tradeAuto':
      case 'tradeClear':
      case 'tradeGo':
      case 'tradeAgain': {
        const who = this.modal as Trader;
        // A trade plays out before anything else on the table can be touched.
        if (this.tradeBusy) break;
        if (act === 'tradeGo') {
          this.tradeGo(who);
          break;
        }
        if (act === 'tradeClear') this.trade.side = [];
        else if (act === 'tradeAgain') {
          this.trade = { side: [], got: null, line: pickLine(TRADER_LINES[who][this.tradeHand().length ? 'hello' : 'short']) };
        } else {
          // Auto-fill only uses doubles: never your last copy.
          const pool = () => this.tradeHand().filter((h) => h.n > 1);
          while (this.trade.side.length < this.tradeNeed(who)) {
            const most = pool().sort((a, b) => b.n - a.n)[0];
            if (!most) break;
            this.tradePut(who, most.c.id);
          }
          if (this.trade.side.length < this.tradeNeed(who)) this.trade.line = pickLine(TRADER_LINES[who].short);
        }
        this.renderModal();
        break;
      }
      case 'reroll':
        if (this.game.rerollLegends()) this.rerollFx();
        else this.deny(el);
        break;
      case 'respec': this.renderRespecConfirm(); break;
      case 'compCalc': {
        const comp = Number(el.dataset.calc);
        this.expandedComp = this.expandedComp === comp ? null : comp;
        this.renderModal(true);
        break;
      }
      case 'respecGo':
        this.game.respecLegends();
        this.backModal();
        break;
      case 'awaken': this.renderAwakenConfirm(); break;
      case 'keep': this.toggleKeep(); break;
      case 'awakenGo': this.doAwaken(); break;
      case 'recallAll':
        this.game.recallAll();
        this.closeModal();
        break;
      case 'heartBack':
        // (Before the first awakening the Heart's own window has nothing more to show: Not yet closes.)
        if (!this.game.s.awakens) this.closeModal();
        else {
          this.modal = 'heart';
          this.renderModal();
        }
        break;
      case 'descendGo': this.doDescend(); break;
      case 'leaveVault': this.game.leaveVault(); break;
      case 'showUi': this.setUiHidden(false); break;
      case 'abyssBack': this.modal = 'abyss'; this.renderModal(); break;
      case 'tripGo': {
        const i = Number(el.closest<HTMLElement>('[data-hunter]')!.dataset.hunter);
        if (this.game.sendTrip(i, this.tripPick[i] ?? this.game.tripFloor(i))) {
          this.hooks.sound('descend', { vol: 0.4 });
          this.rowCache[i] = '';
          this.renderModal();
        } else this.deny(el);
        break;
      }
      case 'tripChoose': {
        const i = Number(el.closest<HTMLElement>('[data-hunter]')!.dataset.hunter);
        // Shift-click picks everyone waiting from the last one clicked to this one, as in a file list.
        // (No more can be picked than there are places left under the limit.)
        const room = () => this.chosenHunters().length < this.tripRoom();
        if (this.shiftClick && this.tripAnchor !== null) {
          const [from, to] = [Math.min(this.tripAnchor, i), Math.max(this.tripAnchor, i)];
          for (let k = from; k <= to && room(); k++) if (this.game.canSend(k)) this.tripChosen.add(k);
        } else if (!this.tripChosen.delete(i)) {
          if (!room() || !this.game.canSend(i)) {
            this.deny(el);
            break;
          }
          this.tripChosen.add(i);
        }
        this.tripAnchor = i;
        this.renderModal(true);
        break;
      }
      case 'tripChosen': {
        const floor = this.tripAllPick ?? this.tripAllFloor();
        let sent = 0;
        for (const i of this.chosenHunters()) if (this.game.sendTrip(i, floor)) {
          this.rowCache[i] = '';
          sent++;
        }
        if (sent) {
          this.tripChosen.clear();
          this.tripAllPick = null;
          this.tripAnchor = null;
          this.hooks.sound('descend', { vol: 0.4 });
          this.renderModal();
        } else this.deny(el);
        break;
      }
      case 'tripsBackDone':
        this.tripsBackDone();
        this.renderModal();
        break;
      case 'tripHome': {
        const i = Number(el.closest<HTMLElement>('[data-hunter]')!.dataset.hunter);
        if (this.callHunterHome(i)) this.renderModal();
        break;
      }
      case 'tripChooseAway': {
        const i = Number(el.closest<HTMLElement>('[data-hunter]')!.dataset.hunter);
        const away = (k: number) => this.game.s.expeditions.some((e) => e.comp === k);
        if (this.shiftClick && this.homeAnchor !== null) {
          const [from, to] = [Math.min(this.homeAnchor, i), Math.max(this.homeAnchor, i)];
          for (let k = from; k <= to; k++) if (away(k)) this.homeChosen.add(k);
        } else if (!this.homeChosen.delete(i)) this.homeChosen.add(i);
        this.homeAnchor = i;
        this.renderModal(true);
        break;
      }
      case 'tripHomeChosen': {
        let called = 0;
        for (const i of [...this.homeChosen]) if (this.callHunterHome(i)) called++;
        this.homeChosen.clear();
        this.homeAnchor = null;
        if (called) this.renderModal();
        else this.deny(el);
        break;
      }
      case 'tripHomeClear':
        this.homeChosen.clear();
        this.homeAnchor = null;
        this.renderModal(true);
        break;
      case 'candlePick': {
        const size = Number(el.dataset.size);
        this.candlePick = this.candlePick?.size === size ? null : { size, count: 1 };
        this.renderModal(true);
        break;
      }
      case 'candleCount': {
        const pick = this.candlePick;
        if (!pick) break;
        const held = g.s.candles[pick.size];
        pick.count = Math.max(1, Math.min(held, pick.count + Number(el.dataset.step)));
        this.renderModal(true);
        break;
      }
      case 'candleBurn': this.burnCandle(); break;
      case 'tripPickAll':
        for (let i = 0; i < COMPS.length && this.chosenHunters().length < this.tripRoom(); i++) if (this.game.canSend(i)) this.tripChosen.add(i);
        this.renderModal(true);
        break;
      case 'tripClear':
        this.tripChosen.clear();
        this.tripAnchor = null;
        this.renderModal(true);
        break;
      case 'tripHomeAll': {
        let called = 0;
        for (const e of [...this.game.s.expeditions]) if (this.callHunterHome(e.comp)) called++;
        this.homeChosen.clear();
        if (called) this.renderModal();
        else this.deny(el);
        break;
      }
    }
  }

  private syncMode() {
    const m = this.game.s.settings.buyMode;
    this.root.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === String(m)));
  }

  private syncMute() {
    this.el.mute.innerHTML = this.game.s.settings.muted ? G.mute() : G.sound();
    this.el.mute.classList.toggle('off', this.game.s.settings.muted);
  }

  // ---------- events from the game ----------

  handle(ev: GameEvent) {
    const g = this.game;
    switch (ev.t) {
      case 'keep':
        // Up to the Keep or back: no numbers, bars or sparks left over from the floor.
        for (const el of this.pops.splice(0)) el.remove();
        for (const bar of this.bars.values()) bar.remove();
        this.bars.clear();
        this.el.drops.querySelectorAll('.sparks').forEach((el) => el.remove());
        break;
      case 'click':
        this.swing();
        break;
      case 'hit': {
        if (!g.s.settings.numbers && ev.kind !== 'crit') break;
        const s = this.scene.screenOf(ev.id);
        if (!s) break;
        const streak = ev.kind === 'dps' ? 0 : this.streak(ev.id);
        // A crit's number by how it rolled: paler at the bottom of the range, a big dark red at the top.
        const tier = ev.tier === 'low' ? ' p-low' : ev.tier === 'top' ? ' p-top' : '';
        if (streak >= ARC_FROM) {
          const hero = this.scene.heroScreen(g);
          const kind = ev.kind === 'auto' ? 'cleave' : ev.kind;
          this.arcPop(s.x, s.y + s.h * 0.25, fmt(ev.amount), `p-${kind}${kind === 'crit' ? tier : ''}`, hero && hero.x > s.x ? -1 : 1, streak - ARC_FROM);
        } else if (ev.kind === 'dps') this.pop(s.x + (Math.random() - 0.5) * 30, s.y + s.h * 0.2, fmt(ev.amount), 'p-dps');
        else if (ev.kind === 'cleave' || ev.kind === 'auto') this.pop(s.x + (Math.random() - 0.5) * 40, s.y + s.h * 0.3, fmt(ev.amount), 'p-cleave');
        // Pop classes are prefixed so they can't collide with HUD classes (the Rampage meter is .fever).
        // Numbers always rise from the monster that was hit, wherever you tapped.
        else this.pop(s.x + (Math.random() - 0.5) * s.h * 0.5, s.y + s.h * 0.2, fmt(ev.amount), `p-${ev.kind}${ev.kind === 'crit' ? tier : ''}`);
        break;
      }
      case 'kill': {
        const s = this.scene.screenOf(ev.id);
        // (A splitting boss's body and first half pay nothing: the gold comes with the last half.)
        if (!s || ev.gold.lte(0)) break;
        this.pop(s.x, s.y + s.h * 0.5, `+${fmt(ev.gold)}`, ev.boss || ev.champ ? 'p-gold p-big' : 'p-gold');
        if (ev.champ) this.pop(s.x, s.y - 10, t('ui.pop.champion'), 'p-champ');
        break;
      }
      case 'drop': this.dropCoins(ev.id, ev.from, ev.big, ev.gold); break;
      case 'bank': this.bankCoins(ev.id, ev.by); break;
      case 'ability': {
        const a = ABILITY_BY_ID.get(ev.id)!;
        // (Only the first time ever: a later run unlocking it again needs no telling.)
        if (ev.unlocked && ev.first) {
          this.toast(`<b>${t('ui.toast.abilityUnlocked', { name: esc(a.name) })}</b><small>${esc(g.abilityText(a.id))}</small>`, 'flask_big_yellow', 'trophy');
          this.hooks.sound('levelup', { vol: 0.6 });
        } else if (!ev.unlocked) this.hooks.sound('awaken', { vol: 0.5 });
        break;
      }
      case 'sweep': {
        const at = this.scene.fieldScreen();
        // (Its gold is still on the ground, to be picked up.)
        this.pop(at.x, at.y, t('ui.pop.swept', { gold: fmt(ev.gold) }), 'p-gold p-sweep');
        break;
      }
      case 'floor':
        // A cleared floor: say so in the middle of the field, and give the floor bar a gold flash as it ticks over.
        if (ev.cleared) {
          const mid = this.scene.fieldScreen();
          this.pop(mid.x, mid.y, t('ui.pop.floorCleared', { floor: fmt(ev.floor - 1) }), 'p-floor');
          this.el.floorBox.classList.remove('advance');
          void this.el.floorBox.offsetWidth;
          this.el.floorBox.classList.add('advance');
        }
        // Entering a new zone gets a title card.
        if (ev.floor % 10 === 1 && ev.floor > 1) {
          // During the staircase interlude, the title card waits for the party to arrive.
          if (this.scene.busy) this.pendingZone = ev.floor;
          else this.zoneBanner(ev.floor);
        }
        // A boss is announced on a floor you've never beaten, once (not every retry, nor while you farm it).
        if (ev.boss && ev.floor > g.s.bestCleared && !this.bossAnnounced.has(ev.floor)) {
          this.bossAnnounced.add(ev.floor);
          const boss = g.monsters.find((m) => m.boss);
          const mods = g.bossMods(ev.floor).map((id) => MOD_BY_ID.get(id)!.name);
          const seconds = Math.round(g.bossTimeMax);
          const time = mods.length ? t('ui.banner.bossModsTime', { mods: mods.join(' · '), count: seconds }) : t('ui.banner.bossTime', { count: seconds });
          const souls = boss?.champ && ev.floor >= TUNE.goldBossFrom ? g.champSouls(ev.floor) : 0;
          const bossName = boss?.def.name ?? t('ui.banner.guardian');
          this.banner(souls ? t('ui.banner.champBoss', { name: bossName }) : t('ui.banner.boss', { name: bossName }), souls ? `${time} · ${t('ui.souls', { count: souls })}` : time, 'boss');
        } else if (ev.boss && ev.floor >= TUNE.goldBossFrom && g.monsters.some((m) => m.boss && m.champ)) {
          this.banner(t('ui.banner.champBossHere'), t('ui.banner.beatFor', { count: g.champSouls(ev.floor) }), 'boss');
        }
        break;
      case 'bossWin':
        if (ev.clutch) {
          // CLUTCH! slams in as the slow motion starts, with letterbox bars for the length of it.
          const { left, gold } = ev.clutch;
          this.clutchHold = { left, max: g.bossTimeMax, until: performance.now() + 2400 };
          if (g.s.settings.cinematics) {
            this.cinemaUntil = performance.now() + 2400;
            document.body.classList.add('cinema');
            setTimeout(() => document.body.classList.remove('cinema'), 2150);
          }
          this.banner(t('ui.banner.clutch'), [t('ui.banner.toSpare', { seconds: fixed(left, 1) }), t('ui.plusGold', { gold: fmt(gold) }), ev.souls ? t('ui.plusSouls', { count: ev.souls }) : ''].filter(Boolean).join(' · '), 'clutch');
        }
        else if (ev.first) this.banner(t('ui.banner.victory'), `${t('ui.banner.conquered', { floor: fmt(ev.floor) })}${ev.souls ? ` · ${t('ui.plusSouls', { count: ev.souls })}` : ''}`, 'win');
        else if (ev.souls) this.banner(t('ui.banner.champBossDown'), t('ui.plusSouls', { count: ev.souls }), 'win');
        break;
      case 'bossFail':
        // The first wall: this is where the game teaches you to descend.
        if (g.s.descents === 0 && ev.floor >= DESCEND_FLOOR && g.canDescend()) this.banner(t('ui.banner.canAscend'), t('ui.banner.comeBack'), 'fail');
        else {
          this.banner(t('ui.banner.bossHeld'), t('ui.banner.fallBack'), 'fail');
          this.fellBack = true;
        }
        break;
      case 'buyComp':
        this.rowCache[ev.comp] = '';
        this.bump(this.rows[ev.comp]);
        break;
      case 'reveal': if (ev.first) this.toast(t('ui.toast.newCompanion', { name: COMPS[ev.comp].name }), COMPS[ev.comp].sprite); break;
      case 'trophy': {
        // A card trophy waits for its card: the card is collected when you've seen it, not when it drops.
        const req = TROPHIES.find((x) => x.id === ev.id)!.req.t;
        if ((req === 'cards' || req === 'versions' || req === 'goldCards' || req === 'tripCards') && (this.cardsComing > 0 || this.cardQueue.length)) {
          this.heldTrophies.push(ev.id);
          clearTimeout(this.heldTimer);
          // (In case a card never gets picked up and shown.)
          this.heldTimer = window.setTimeout(() => this.releaseTrophies(), 20000);
        } else this.trophyToast(ev.id);
        break;
      }
      case 'raidCatch': {
        if (ev.reward === 'vault') break;
        const title = t(REWARD_TEXT[ev.reward]);
        const line = ev.reward === 'plunder' || ev.reward === 'rainbow' ? t('ui.plusGold', { gold: fmt(ev.amount ?? 0) }) : ev.buff ? t('ui.banner.buffFor', { buff: buffText(ev.buff), seconds: Math.round(ev.buff.dur) }) : '';
        this.banner(title, line, ev.reward === 'rainbow' ? 'loot rainbow' : 'loot');
        break;
      }
      case 'spawn': {
        const m = g.monster(ev.id);
        if (m?.boss && m.champ && !m.half && !g.s.inKeep) {
          this.banner(t('ui.banner.champBossLoud'), `${m.def.name} · ${t('ui.banner.champBossSub')}`, 'loot');
          this.hooks.sound('drop4', { vol: 0.6 });
        }
        break;
      }
      // The tink: something rare just dropped.
      case 'card':
        // A hunter's cards come home with it, all at once (see 'expedition').
        if (ev.src === 'trip') {
          this.tripCards.push(ev);
          break;
        }
        this.cardsComing++;
        this.hooks.sound(ev.gold ? 'cardgold' : 'card', { vol: 0.9 });
        break;
      case 'candle': {
        const name = this.candleName(ev.size);
        this.toast(t('ui.toast.candle', { name }), `candle:${ev.size}`, 'trophy');
        break;
      }
      case 'raidEscape':
        if (!ev.quiet) this.toast(t('ui.toast.goblinEscaped'), 'goblin');
        break;
      case 'fever': if (ev.on) this.banner(t('ui.banner.rampage', { mult: fmt(g.feverMult()) }), t('ui.banner.keepAttacking', { mult: fmt(g.rampageNext()?.mult ?? g.feverMult()) }), 'rampage'); break;
      case 'rampage': this.banner(t('ui.banner.rampage', { mult: fmt(ev.click) }), t('ui.banner.fullPower'), `rampage tier${ev.tier}`); break;
      case 'vaultPick': this.showVaultPick(); break;
      case 'vault':
        this.closeVaultPick();
        this.el.vaultLeave.hidden = !ev.on;
        // The floor's tracker means nothing in the vault.
        document.body.classList.toggle('in-vault', ev.on);
        if (ev.on) this.banner(t('ui.banner.vault'), t('ui.banner.vaultSub'), 'loot rainbow');
        else this.toast(t('ui.toast.vaultHaul', { gold: fmt(ev.gold) }), 'chest_full_open', 'trophy');
        break;
      case 'vaultAll': this.banner(t('ui.banner.everyChest'), t('ui.banner.goldBonus', { gold: fmt(ev.gold) }), 'loot rainbow'); break;
      case 'chest': this.chestOpened(ev.id, ev.gold, ev.rainbow); break;
      case 'vaultGoblin': {
        const at = this.scene.goblinScreen(ev.id);
        this.hooks.sound('coins', { vol: ev.rainbow ? 0.7 : 0.45, rate: ev.rainbow ? 0.9 : 1.1 });
        if (at) {
          this.pop(at.x, at.y - 20, `+${fmt(ev.gold)}`, ev.rainbow ? 'p-pick p-big' : 'p-pick');
          this.sparkle(at.x, at.y, ev.rainbow ? 14 : 8);
          this.coinFly(at.x, at.y, ev.rainbow ? 16 : 5, ev.gold);
        }
        break;
      }
      case 'vaultCoin': {
        // A tick that climbs as you sweep a run of them.
        const at = this.scene.coinScreen(ev.id);
        const now = performance.now();
        this.coinRun = now - this.coinRunAt < 500 ? Math.min(this.coinRun + 1, 20) : 0;
        this.coinRunAt = now;
        this.hooks.sound('coins', { vol: 0.18, rate: 1.3 + this.coinRun * 0.03 });
        if (at) {
          this.pop(at.x, at.y - 14, `+${fmt(ev.gold)}`, 'p-pick');
          this.coinFly(at.x, at.y, 1, ev.gold);
        }
        break;
      }
      case 'heal': {
        if (!g.s.settings.numbers) break;
        const s = this.scene.screenOf(ev.id);
        if (s) this.pop(s.x + (Math.random() - 0.5) * 40, s.y + s.h * 0.25, `+${fmt(ev.amount)}`, 'p-heal');
        break;
      }
      case 'split': {
        const s = this.scene.screenOf(ev.into[0]) ?? this.scene.screenOf(ev.id);
        if (s) this.pop(s.x, s.y + s.h * 0.2, t('ui.pop.split'), 'p-mod');
        break;
      }
      default:
        this.handleFull(ev);
    }
  }

  /** Events from the full game's systems: the demo has none of them. */
  private handleFull(ev: GameEvent) {
    if (DEMO) return;
    const g = this.game;
    switch (ev.t) {
      case 'expedition':
        this.rowCache[ev.comp] = '';
        this.tripsBack.push({ comp: ev.comp, floor: ev.floor, kills: ev.kills, cards: this.tripCards.splice(0) });
        break;
      // Gathered for a moment, so a catch-up after time away is one toast, not one per hunter.
      case 'tripFind': {
        const had = this.tripFinds.get(ev.comp) ?? { cards: 0, gold: 0 };
        this.tripFinds.set(ev.comp, { cards: had.cards + ev.cards, gold: had.gold + ev.gold });
        break;
      }
      case 'hunterHere':
        this.rowCache[ev.comp] = '';
        break;
      case 'tripsOpen': this.toast(t('ui.toast.tripsOpen'), COMPS[ev.comp].sprite, 'trophy'); break;
      case 'setStart': this.toast(t('ui.toast.setStart', { floor: fmt(ev.floor), gold: fmt(ev.gold) }), 'imp', 'trophy'); break;
      case 'autoHireOpen': this.toast(t('ui.toast.autoHireOpen'), 'knight_m', 'trophy'); break;
      case 'tripReady': this.toast(t('ui.toast.tripReady', { name: esc(COMPS[ev.comp].name) }), COMPS[ev.comp].sprite); break;
      case 'legend': if (ev.summoned) this.toast(t('ui.toast.spiritJoins', { name: esc(LEGEND_BY_ID.get(ev.id)!.name) }), LEGEND_BY_ID.get(ev.id)!.sprite); break;
      case 'mark':
        this.rowCache[ev.comp] = '';
        if (ev.from !== undefined) this.rowCache[ev.from] = '';
        if (ev.moved) this.toast(t('ui.toast.markMoved', { name: esc(COMPS[ev.comp].name) }), COMPS[ev.comp].sprite);
        else this.toast(t('ui.toast.mark', { name: esc(COMPS[ev.comp].name), percent: Math.round(g.markPower() * 100) }), COMPS[ev.comp].sprite, 'trophy');
        break;
    }
  }

  /** Swing the sword cursor. */
  private swungAt = 0;
  private swing() {
    // A click swings as it's pressed, and its hit comes back from the game a frame later: that one shouldn't restart it.
    const now = performance.now();
    if (now - this.swungAt < 80) return;
    this.swungAt = now;
    const b = this.el.bladeIn;
    b.classList.remove('swing');
    void b.offsetWidth;
    b.classList.add('swing');
  }

  private zoneBanner(floor: number) {
    const z = zoneOf(floor);
    const lap = lapOf(floor);
    // The first zone of a new lap says what's changed.
    const floors = { from: z * 10 + 1, to: z * 10 + 10 };
    const sub = lap && z % 8 === 0 ? t('ui.banner.zoneLap', { corruption: corruptionOf(lap).state, ...floors }) : t('ui.banner.zone', floors);
    this.banner(zoneName(floor), sub, `zone lap${Math.min(lap, 4)}`); // i18n-ignore (class names)
  }

  /** The party has come down the stairs into a new zone. */
  arrived() {
    if (this.pendingZone) this.zoneBanner(this.pendingZone);
    this.pendingZone = 0;
  }

  private bump(el: HTMLElement) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  /** Counts a hit into its monster's streak and returns the streak's length so far. */
  private streak(id: number) {
    const now = performance.now() / 1000;
    const last = this.streaks.get(id);
    const n = last && now - last.at < STREAK_GAP ? last.n + 1 : 1;
    this.streaks.set(id, { at: now, n });
    if (this.streaks.size > 40) for (const [k, v] of this.streaks) if (now - v.at > STREAK_GAP) this.streaks.delete(k);
    return n;
  }

  private pop(x: number, y: number, text: string, kind: string) {
    const el = document.createElement('div');
    el.className = `pop ${kind}`;
    el.textContent = text;
    el.style.left = `${x + (kind === 'p-dps' ? 0 : (Math.random() - 0.5) * 20)}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 50}px`);
    this.el.pops.appendChild(el);
    this.pops.push(el);
    el.onanimationend = () => {
      el.remove();
      const i = this.pops.indexOf(el);
      if (i >= 0) this.pops.splice(i, 1);
    };
  }

  /** A number thrown out of a monster in a high arc (up, over and down past where it started), toward `dir` (±1). The
   *  `k`-th number of a streak lands a little further out than the one before, so a fast streak fans out. */
  private arcPop(x: number, y: number, text: string, kind: string, dir: number, k: number) {
    const el = document.createElement('div');
    el.className = `pop ${kind} p-arc`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.el.pops.appendChild(el);
    this.pops.push(el);
    const reach = dir * (46 + (k % 6) * 20 + Math.random() * 10);
    const rise = 74 + (k % 3) * 14;
    const fall = 46;
    const frames = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const scale = t < 0.1 ? 0.5 + t * 6.5 : 1.15 - Math.min(1, t) * 0.3;
      return {
        transform: `translate(calc(-50% + ${reach * t}px), calc(-50% + ${-4 * rise * t * (1 - t) + fall * t * t}px)) scale(${scale})`,
        opacity: t < 0.08 ? t / 0.08 : t > 0.75 ? (1 - t) / 0.25 : 1,
      };
    });
    el.animate(frames, { duration: 850, fill: 'forwards' }).onfinish = () => {
      el.remove();
      const i = this.pops.indexOf(el);
      if (i >= 0) this.pops.splice(i, 1);
    };
  }

  /** Coins arc from a kill up into the gold counter. */
  /** Coins fly up to the bank: a little hop, then a spinning arc that speeds up into the counter. `value` is the gold they
   *  carry: the counter counts it as each one lands, so the number goes up when the coins arrive, not before. */
  private coinFly(x: number, y: number, n: number, value?: Decimal) {
    const target = this.el.bankIco.getBoundingClientRect();
    const tx = target.left + target.width / 2;
    const ty = target.top + target.height / 2;
    const share = value ? value.div(n) : new Decimal(0);
    for (let i = 0; i < n; i++) {
      // Too many in the air already: this one's gold just counts.
      if (this.flights.length >= MAX_COINS) continue;
      const c = document.createElement('i');
      c.className = 'coin-fly';
      c.innerHTML = sprite('coin', 3);
      c.style.left = `${x}px`;
      c.style.top = `${y}px`;
      this.el.pops.appendChild(c);
      const duration = 720 + Math.random() * 160;
      const hop = { x: (Math.random() - 0.5) * 30, y: -22 - Math.random() * 14 };
      const bend = { x: x + (tx - x) * 0.35 + (Math.random() - 0.5) * 140, y: y + (ty - y) * 0.35 - 40 - Math.random() * 50 };
      const anim = c.animate([
        { transform: 'translate(-50%, -50%) scale(1)' },
        { transform: `translate(calc(-50% + ${hop.x}px), calc(-50% + ${hop.y}px)) scale(1.35)`, offset: 0.16, easing: 'cubic-bezier(.3,0,.6,1)' },
        { transform: `translate(calc(-50% + ${bend.x - x}px), calc(-50% + ${bend.y - y}px)) scale(1.1)`, offset: 0.5, easing: 'cubic-bezier(.5,0,1,.7)' },
        { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(0.55)` },
      ], { duration, delay: i * 55, easing: 'linear', fill: 'backwards' });
      this.flights.push({ share, lands: performance.now() + i * 55 + duration });
      anim.onfinish = () => {
        c.remove();
        this.coinArrived(tx, ty);
      };
    }
  }

  /** A coin reaches the bank: the coin bumps, the number flashes, a couple of sparks. */
  private coinArrived(x: number, y: number) {
    this.bump(this.el.bankIco);
    this.bump(this.el.bank);
    const now = performance.now();
    if (now - this.arrivedAt > 90) {
      this.arrivedAt = now;
      this.sparkle(x, y, 4);
    }
  }
  private arrivedAt = 0;

  toast(html: string, spr: string, cls = '') {
    const el = document.createElement('div');
    el.className = `toast pnl ${cls}`;
    const ico = spr.startsWith('candle:') ? candle(2, spr.endsWith('b'), parseInt(spr.slice(7), 10), true) : spr === 'check' ? G.check() : spr === 'close' ? G.close() : spr === 'soul' ? G.soul(4) : spr === 'koko' ? kokoSvg(32) : spr.startsWith('skill:') ? skillIcon(spr.slice(6) as AbilityId, 33) : spriteFit(spr, 32);
    el.innerHTML = `<span class="toast-ico">${ico}</span><span class="toast-t">${html}</span>`;
    this.el.toasts.prepend(el);
    while (this.el.toasts.children.length > 3) this.el.toasts.lastElementChild!.remove();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 400);
    }, 4200);
  }

  private banner(title: string, sub: string, cls = '') {
    // Every banner is the dungeon's news: none over the Keep (a reload there still spawns the floor you left).
    if (this.game.s.inKeep) return;
    // Nothing else takes the banner during a clutch kill's slow motion; it waits its turn after the CLUTCH! one.
    const cinema = this.cinemaUntil - performance.now();
    if (cinema > 0 && !/\bclutch\b/.test(cls)) {
      setTimeout(() => this.banner(title, sub, cls), cinema + 1200);
      return;
    }
    // A victory gets its moment before the next boss's introduction takes over the banner.
    const held = Date.now() - this.bannerAt < 1500 && /\b(win|clutch)\b/.test(this.el.banner.className);
    if (held && cls === 'boss') {
      clearTimeout(this.bannerQueued);
      this.bannerQueued = window.setTimeout(() => this.banner(title, sub, cls), 1500 - (Date.now() - this.bannerAt));
      return;
    }
    this.bannerAt = Date.now();
    const b = this.el.banner;
    b.className = `banner ${cls}`;
    b.querySelector('b')!.textContent = title;
    b.querySelector('span')!.textContent = sub;
    b.hidden = false;
    this.bump(b);
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => (b.hidden = true), 2600);
  }

  /** Is this cursor skin unlocked? */
  private cursorOpen(id: string) {
    const c = CURSORS.find((x) => x.id === id);
    return !!c && (!c.trophy || this.game.hasTrophy(c.trophy));
  }

  /** The sprite for the chosen cursor; with none chosen, it follows your best click upgrade. */
  private cursorSprite(): string {
    const pick = CURSORS.find((c) => c.id === this.game.s.settings.cursor);
    if (pick && this.cursorOpen(pick.id)) return pick.sprite;
    return this.bestBlade();
  }

  /** The best blade you've bought (click upgrades), or the starting knife. */
  private bestBlade(): string {
    const g = this.game;
    return ['weapon_anime_sword', 'weapon_knight_sword', 'weapon_lavish_sword', 'weapon_golden_sword', 'weapon_red_gem_sword', 'weapon_regular_sword', 'weapon_rusty_sword', 'weapon_knife']
      .find((_, k, all) => g.hasUpg(`clk${all.length - 1 - k}`)) ?? 'weapon_knife';
  }

  // ---------- per-frame ----------

  frame(dt: number) {
    // Holding attack on a controller keeps swinging at whichever monster is nearest your hero as they fall.
    if (padFamily() && this.spaceHeld && this.game.hold) {
      const at = this.scene.heroScreen(this.game);
      if (at) this.game.hold = { id: this.scene.pick(at.x, at.y), ...at };
      if (this.game.hold?.id != null) this.onMonsterAt = performance.now();
    }
    const g = this.game;
    if (!DEMO && g.s.inKeep && !this.keepView) {
      this.keepView = new KeepView(g, this.root);
      this.keepView.onUse = (id) => this.station(id);
      if (this.arriveAtHeart) this.keepView.arriveAtHeart();
      this.arriveAtHeart = false;
      this.awakeningScene?.start(this.keepView);
    } else if (!g.s.inKeep && this.keepView) {
      this.keepView.destroy();
      this.keepView = null;
    }
    if (this.keepView) {
      const keys = this.modal ? { x: 0, y: 0 } : { x: (this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0), y: (this.keys.has('down') ? 1 : 0) - (this.keys.has('up') ? 1 : 0) };
      // The Legend picked in the menu is the one lit in the shrine behind it.
      if ((this.modal === 'abyss' || this.modal === 'spirits') && this.legendPick) this.keepView.pinned = `offer:${this.legendPick}`;
      // (The first awakening has the whole screen: the HUD is out of its way.)
      const whole = this.keepView.inScene;
      this.keepView.frame(dt, keys, whole ? innerWidth : this.field.w, whole ? innerHeight : this.field.h, this.field.shownW);
    }
    this.keepLabelsFrame();
    // A held attack keeps to whatever is under the cursor, which changes as monsters move and die even when the mouse
    // doesn't.
    if (g.hold && g.hold.x >= 0) g.hold.id = this.scene.pick(g.hold.x, g.hold.y);
    // The marker over your hero (hero tip) moves every frame, right with them.
    const mark = this.el.heroMark;
    if (!mark.hidden) {
      const at = this.scene.heroScreen(g);
      if (at) mark.style.transform = `translate(${at.x}px, ${at.y}px)`;
      mark.style.visibility = at ? 'visible' : 'hidden';
    }
    // The hints under a monster (the first click, a champion) move every frame, right with it.
    if (this.hintState === 'click' || this.hintState === 'champ') {
      const target = this.hintState === 'click' ? g.focus() : (g.monsters.find((m) => m.champ && m.boss) ?? g.monsters.find((m) => m.champ));
      const s = target && this.scene.screenOf(target.id);
      // (A champion boss can stand taller than the screen: keep the hint on it.)
      if (s) this.el.hint.style.transform = `translate(${s.x}px, ${this.hintState === 'champ' ? Math.min(s.y + s.h + 16, innerHeight - 120) : s.y + s.h + 16}px)`;
      // Nothing to point at yet (monsters still coming up the stairs).
      this.el.hint.style.visibility = s ? 'visible' : 'hidden';
    }
    // Flurry clicks wherever you point, like holding the attack down (on a controller: at the monster nearest your hero).
    const flurry = g.s.buffs.some((b) => b.id === 'flurry');
    const flurryAt = padFamily() ? this.scene.heroScreen(g) : this.pointer;
    g.aim = flurry && flurryAt && !this.modal ? { id: this.scene.pick(flurryAt.x, flurryAt.y), ...flurryAt } : null;
    const feet = this.scene.heroFeet(g);
    this.sweepCoins([feet, this.coinPointer].filter((p) => p !== null));
    if (g.vault && this.coinPointer && !this.modal) this.scene.sweepVaultCoins(this.coinPointer.x, this.coinPointer.y, g);
    if (this.keys.size) this.keyedAt = performance.now();
    const input = this.scene.heroInput;
    // (Up in the Keep the keys and pointer walk you round its map instead.)
    input.aim = !this.modal && !this.mouseStale && !g.s.inKeep ? this.heroAim : null;
    input.keys = g.s.inKeep ? { x: 0, z: 0 } : { x: (this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0), z: (this.keys.has('down') ? 1 : 0) - (this.keys.has('up') ? 1 : 0) };
    input.stay = this.mouseStale && !this.keys.size && performance.now() - this.keyedAt < 4000;
    input.idle = performance.now() - this.inputAt > 20_000;
    // Gold still flying up to the bank isn't counted until its coin lands.
    const now = performance.now();
    if (this.flights.length) this.flights = this.flights.filter((flight) => flight.lands > now);
    const inFlight = this.flights.reduce((sum, flight) => sum.plus(flight.share), new Decimal(0));
    // (Nor is gold whose coins take off next frame: the vault's, swept up a moment ago, is banked already.)
    const aboutToFly = g.events.reduce((sum, ev) => (ev.t === 'vaultCoin' || ev.t === 'vaultGoblin' || ev.t === 'chest' ? sum.plus(ev.gold) : sum), new Decimal(0));
    const bank = Decimal.max(0, g.s.gold.minus(inFlight).minus(aboutToFly));
    this.shown = bank.lt(this.shown) || bank.minus(this.shown).lt(1) ? bank : this.shown.plus(bank.minus(this.shown).times(Math.min(1, dt * 10)));
    setText(this.el.bank, fmt(this.shown.lt(10) ? this.shown.floor() : this.shown));

    // Health bars over bosses, and over monsters once they've been hit (none up in the Keep).
    const seen = new Set<number>();
    for (const m of g.s.inKeep ? [] : g.monsters) {
      let bar = this.bars.get(m.id);
      if (!m.boss && (m.arrive > 0 || (!bar && m.hp.gte(m.max)))) continue;
      const s = this.scene.screenOf(m.id);
      if (!s) continue;
      seen.add(m.id);
      if (!bar) {
        bar = document.createElement('div');
        bar.className = `hp ${m.boss ? 'boss' : ''}`;
        const souls = m.boss && m.champ && g.s.floor >= TUNE.goldBossFrom && g.s.goldBosses[g.s.floor] ? g.champSouls(g.s.floor) : 0;
        const chips = (souls ? `<em class="mod soul-chip" style="--mc:var(--soul)">${G.soul(1)} ${t('ui.souls', { count: souls })}</em>` : '') + modChips(m.mods);
        bar.innerHTML = `<i></i>${chips ? `<span class="hp-mods">${chips}</span>` : ''}`;
        this.el.bars.appendChild(bar);
        this.bars.set(m.id, bar);
      }
      // Keep bars on screen even when a big monster stands near the edge.
      const half = m.boss ? 79 : 24;
      const x = Math.min(innerWidth - half, Math.max(half, s.x));
      bar.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(4, s.y - 8))}px)`;
      const left = Math.max(0, m.hp.div(m.max).toNumber());
      const fill = bar.firstChild as HTMLElement;
      fill.style.width = `${left * 100}%`;
      // Green at full health, through yellow at half, to red.
      const hue = Math.round(120 * Math.min(1, left));
      fill.style.background = `linear-gradient(hsl(${hue} 80% 66%), hsl(${hue} 70% 40%))`;
    }
    for (const [id, bar] of this.bars) if (!seen.has(id)) {
      bar.remove();
      this.bars.delete(id);
    }

    // The vault's way out wears a label (it's on the wall among the rainbows).
    const exit = g.vault ? this.scene.exitScreen() : null;
    this.el.exitMark.hidden = !exit || exit.x > this.field.w + 40;
    if (exit) this.el.exitMark.style.transform = `translate(${Math.round(exit.x)}px, ${Math.round(exit.y)}px)`;

    const rp = g.raid ? this.scene.raiderScreen() : null;
    this.el.raid.hidden = !rp;
    this.el.raid.classList.toggle('rainbow', !!g.raid?.rainbow);
    if (rp) {
      this.el.raid.style.transform = `translate(${rp.x}px, ${rp.y}px)`;
      // Keep the "catch it" label on screen when the goblin is near an edge.
      this.el.raid.classList.toggle('edge-l', rp.x < 120);
      this.el.raid.classList.toggle('edge-r', rp.x > innerWidth - 120);
    }

    this.newsT -= dt;
    if (this.newsT <= 0) this.nextNews();
  }

  update() {
    // The gold and damage readouts tell of the Patient's and the Sleeper's share only once you have them.
    for (const [sel, id] of [['.bank', 'patient'], ['.dps-w', 'sleeper']] as const) {
      const el = this.root.querySelector<HTMLElement>(sel);
      if (!el) continue;
      if (this.game.legendLv(id) > 0) el.dataset.tip = `idle:${id}`;
      else if (el.dataset.tip) {
        delete el.dataset.tip;
        if (this.tipAnchor === el) this.hideTip();
      }
    }
    const g = this.game;
    const blade = this.cursorSprite();
    if (blade !== this.bladeSprite) {
      this.bladeSprite = blade;
      // The knife is tiny, so it gets drawn a size up.
      this.el.bladeIn.innerHTML = sprite(blade, blade === 'weapon_knife' ? 3 : 2);
      const aim = cursorAim(blade);
      this.el.bladeIn.style.setProperty('--tip-x', `${aim.tipX}%`);
      this.el.bladeIn.style.setProperty('--tip-y', `${aim.tipY}%`);
      this.el.bladeIn.style.setProperty('--grip-x', `${aim.gripX}%`);
      this.el.bladeIn.style.setProperty('--grip-y', `${aim.gripY}%`);
      this.el.bladeIn.style.setProperty('--turn', `${aim.turn}deg`);
    }
    // Measured here, not every frame: reading layout each frame makes the browser redo it.
    this.scene.heroBlocked = this.uiHidden ? [] : [this.el.dock.getBoundingClientRect()];
    setText(this.el.dps, fmt(g.dpsTotal()));
    setText(this.el.click, fmt(g.clickTotal()));
    this.el.rate.classList.toggle('boosted', g.s.buffs.some((b) => b.id !== 'fever'));
    // The streak only matters with the Unbroken: shown while one runs, fading out once it breaks.
    const unbroken = g.legendLv('unbroken');
    this.el.streak.classList.toggle('on', unbroken > 0 && g.streak > 1);
    if (unbroken > 0 && g.streak > 1) {
      setText(this.el.streakV, fmt(g.streak));
      setText(this.el.streakB, `+${decimal(0.01 * unbroken * g.streak, 1)}%`);
    }
    // Spirit colors on the numbers the Sleeper and the Patient are raising right now.
    const idle = g.idle();
    this.el.dpsWrap.classList.toggle('spirit-on', idle && g.legendLv('sleeper') > 0);
    this.el.bankWrap.classList.toggle('spirit-on', idle && g.legendLv('patient') > 0);

    this.renderFloor();

    // A running Rampage shows under the floor: time left, and how far to the next step.
    const fever = g.s.buffs.find((b) => b.id === 'fever');
    this.el.fever.hidden = !fever;
    if (fever) {
      this.el.feverBar.style.width = `${(fever.t / fever.dur) * 100}%`;
      const next = g.rampageNext();
      const label = next ? t('ui.fever.keepAttacking', { mult: fmt(g.feverMult()) }) : `×${fmt(g.feverMult())}!`;
      if (this.el.feverLabel.textContent !== label) this.el.feverLabel.textContent = label;
    }

    this.renderBuffs(g.s.buffs);
    this.renderAbilities();
    this.renderRows();
    this.renderShopActs();
    if (document.body.classList.contains('compact')) {
      const hud = this.el.floorBox.getBoundingClientRect();
      if (Math.abs(Math.round(hud.bottom + 4) - this.hudTop) > 6) this.layout();
    }

    // Ascend until the first ascent opens the Spirits; Souls from then on (the window holds them and the Heartmarks).
    const soulsOpen = !DEMO && g.legendsOpen();
    setText(this.el.soulsLabel, t(soulsOpen ? 'ui.dock.souls' : 'ui.dock.ascend'));
    const pending = g.pendingSouls();
    const ab = this.el.abyssBadge;
    // (Only once you can ascend: the window says nothing of souls before.)
    ab.hidden = DEMO || pending < 1 || !g.descendOpen();
    setText(ab, fmt(pending));
    // Worth it at +50% souls: the genre's rule of thumb for a reset.
    ab.classList.toggle('hot', g.canDescend() && pending >= g.s.souls / 2);

    if (g.canAwaken() && !this.toldAwaken) {
      this.toldAwaken = true;
      if (g.s.awakens === 0) this.toast(t('ui.toast.heartStirs'), 'ui_heart_full', 'trophy');
    }
    // The Heart's button shows up AWAKEN_TEASE floors before it can first wake (its panel shows the way to it); its badge
    // is what an awakening would pay now.
    const teased = g.s.awakens > 0 || g.s.cycleBest >= TUNE.awakenFloor - AWAKEN_TEASE;
    this.el.heartBtn.hidden = !AWAKEN_ON || !teased;
    this.root.querySelector<HTMLElement>('.dock-satchel')!.hidden = DEMO || !g.s.satchelOpen;
    if (AWAKEN_ON && teased && !g.s.heartTeased) {
      g.s.heartTeased = true;
      if (!g.s.awakens) this.toast(t('ui.toast.heartTease', { floor: fmt(TUNE.awakenFloor) }), 'ui_heart_full', 'trophy');
    }
    const bound = g.canAwaken() ? g.pendingBound() : 0;
    this.el.heartBadge.hidden = bound < 1;
    setText(this.el.heartBadge, fmt(bound));
    this.el.heartBadge.classList.toggle('hot', bound > 0 && (!g.s.awakens || bound >= g.s.boundEarned / 4));
    // The Keep opens with your first ascent; from then on it's a button away (and the way back down, while you're there).
    this.el.keepBtn.hidden = !g.legendsOpen();
    // Up in the Keep it's the way back down: the dungeon's stairs tile instead of the Keep's door.
    const keepText = DEMO ? '' : g.s.inKeep ? t('ui.dungeon') : t('ui.keep');
    if (this.keepBtnText !== keepText) {
      this.keepBtnText = keepText;
      this.el.keepBtn.innerHTML = `${g.s.inKeep ? sprite('floor_stairs', 2) : keepDoor()}<span>${keepText}</span>`;
    }
    document.body.classList.toggle('in-keep', g.s.inKeep);
    const cb = this.el.cardBadge;
    const newCards = g.s.cardsNew?.length ?? 0;
    cb.hidden = newCards < 1;
    setText(cb, `+${newCards}`);

    this.hints();
    if (this.modal && ['trophies', 'cards', 'abyss', 'spirits', 'marks', 'heart', 'trips', 'stats', 'party', 'records', 'ascents'].includes(this.modal) && !this.descending) {
      this.renderModal(true);
      this.renderPop();
    }
    if (this.tripsBack.length && (!this.modal || this.modal === 'trips') && !this.descending && !this.keepFading) this.showTripsBack(this.modal === 'trips');
    this.tellTripFinds();
    this.refreshTip();
  }

  /** The zone name always shows whole: tighter letters, then a size smaller, then (rarely) a second line. */
  private fitFloorSub() {
    const sub = this.el.floorSub;
    sub.classList.remove('tight', 'tighter', 'wrap');
    for (const step of ['tight', 'tighter', 'wrap']) {
      if (sub.scrollWidth <= sub.clientWidth) return;
      sub.classList.add(step);
    }
  }

  private renderFloor() {
    const g = this.game;
    const s = g.s;
    const boss = g.bossFloor();
    if (s.floor !== this.mapFloor) {
      this.mapFloor = s.floor;
      this.mapPage = null;
    }
    const page = this.mapPage ?? Math.floor((s.floor - 1) / MAP_ROOMS);
    const owned = g.heroIndex() >= 0 ? g.heroIndex() : Math.max(0, s.owned.findIndex((n) => n > 0));
    const key = `${s.floor}|${s.maxFloor}|${s.auto}|${boss}|${page}|${owned}`;
    if (key !== this.floorKey) {
      this.floorKey = key;
      setText(this.el.floorN, t('ui.floor', { floor: fmt(s.floor) }));
      const mods = boss ? g.bossMods() : [];
      // Two tags fit; the rest show as a count (hover for them all).
      if (mods.length) this.el.floorSub.innerHTML = `${t('ui.floor.boss')} <span class="chips">${modChips(mods.slice(0, mods.length > 2 ? 1 : 2))}${mods.length > 2 ? `<em class="mod more" style="--mc:var(--dim)">+${mods.length - 1}</em>` : ''}</span>`; // i18n-ignore (class names)
      else setText(this.el.floorSub, boss ? t('ui.floor.boss') : zoneName(s.floor).replace(/^The /, ''));
      this.fitFloorSub();
      this.el.floorBox.classList.toggle('is-boss', boss);
      (this.el.down as HTMLButtonElement).disabled = s.floor <= 1;
      (this.el.up as HTMLButtonElement).disabled = s.floor >= s.maxFloor;
      this.el.auto.classList.toggle('on', s.auto);
      setText(this.el.auto, s.auto ? t('ui.floor.autoOn') : t('ui.floor.autoOff'));
      // Five rooms on a winding corridor, each page ending on a boss. Drawn twice: an island in the corner on wide
      // screens, inside the floor box on narrow ones (CSS picks).
      const first = page * MAP_ROOMS + 1;
      const fresh = this.mapMax && s.maxFloor > this.mapMax ? s.maxFloor : 0;
      this.mapMax = s.maxFloor;
      const spots = Array.from({ length: MAP_ROOMS }, (_, k) => [10 + k * 20, k % 2 ? 72 : 42]);
      const rooms = spots.map(([x, y], k) => {
        const f = first + k;
        const state = f === s.floor ? 'now' : f <= s.maxFloor ? 'reached' : 'locked';
        const kind = f % 10 === 0 ? ' zone' : f % 5 === 0 ? ' boss' : '';
        const badge = kind ? (f % 10 === 0 ? CROWN : SKULL) : '';
        const pin = state === 'now' ? `<b class="pin">${charFit(COMPS[owned].sprite, 14)}</b>` : '';
        return `<button class="fm ${state}${kind}${f === fresh ? ' fresh' : ''}" style="--x:${x}%;--y:${y}%" data-goto="${f}" data-tip="fm:${f}"${state === 'locked' ? ' disabled' : ''}>${floorArt(f, kind ? 26 : 20)}${badge}<span class="num">${fmt(f)}</span>${pin}</button>`;
      }).join('');
      // The corridor runs in from the page before and on to the next; stretches you've walked are lit.
      const path = [[0, 57], ...spots, [100, 57]];
      const steps = path.slice(1).map(([x, y], k) => {
        const lit = first + k > 1 && first + k <= s.maxFloor;
        return `<line class="${lit ? 'lit' : ''}" x1="${path[k][0]}" y1="${path[k][1]}" x2="${x}" y2="${y}"/>`;
      }).join('');
      const html = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${path.join(' ')}"/>${steps}</svg>${rooms}`;
      for (const map of this.floorMaps) {
        map.dataset.slide = this.mapSlide;
        map.innerHTML = html;
      }
      this.mapSlide = '';
      const home = Math.floor((s.floor - 1) / MAP_ROOMS);
      (this.el.zonePrev as HTMLButtonElement).disabled = page <= 0;
      (this.el.zoneNext as HTMLButtonElement).disabled = first + MAP_ROOMS > s.maxFloor;
      this.el.zonePrev.classList.toggle('home', home < page);
      this.el.zoneNext.classList.toggle('home', home > page);
    }
    if (this.clutchHold && performance.now() < this.clutchHold.until) {
      // A clutch kill: the clock stops where the boss fell, for the slow motion to show it.
      const { left, max } = this.clutchHold;
      this.el.floorBar.style.width = `${max ? (left / max) * 100 : 0}%`;
      setText(this.el.floorBarT, t('ui.seconds', { seconds: fixed(left, 1) }));
      this.el.floorBox.classList.add('urgent');
    } else if (boss && g.inVault()) {
      // The boss steps aside for the vault; its clock is frozen.
      this.el.floorBar.style.width = `${g.bossTimeMax ? (Math.max(0, g.bossTime) / g.bossTimeMax) * 100 : 100}%`;
      setText(this.el.floorBarT, t('ui.floor.bossWaits'));
      this.el.floorBox.classList.remove('urgent');
    } else if (boss && !g.monsters.some((m) => m.boss)) {
      // Farming a boss floor: the next one is on its way up.
      this.el.floorBar.style.width = '0%';
      setText(this.el.floorBarT, t('ui.floor.nextBoss'));
      this.el.floorBox.classList.remove('urgent');
    } else if (boss) {
      // The bar is the clock: it drains steadily. (The boss's health is the bar over its head.)
      const left = Math.max(0, g.bossTime);
      this.el.floorBar.style.width = `${(left / g.bossTimeMax) * 100}%`;
      setText(this.el.floorBarT, t('ui.seconds', { seconds: fixed(left, 1) }));
      this.el.floorBox.classList.toggle('urgent', g.bossTime < 8);
    } else {
      const need = g.killsNeeded();
      const cleared = s.floor < s.maxFloor || s.floorKills >= need;
      const k = cleared ? need : s.floorKills;
      this.el.floorBar.style.width = `${(k / need) * 100}%`;
      setText(this.el.floorBarT, cleared ? t('ui.floor.cleared') : `${k} / ${need}`);
      this.el.floorBox.classList.remove('urgent');
    }
  }

  /** One chip per active buff: built once (so its pop-in plays once), then only the timer updates. */
  private renderBuffs(buffs: Buff[]) {
    // Skills count down on their own squares (and Rampage on its bar), so only the rest get a chip here.
    const active = buffs.filter((b) => b.id !== 'fever' && !ABILITY_BY_ID.has(b.id as AbilityId));
    const box = this.el.buffs;
    for (const chip of [...box.children] as HTMLElement[]) {
      if (!active.some((b) => b.id === chip.dataset.buff)) chip.remove();
    }
    for (const b of active) {
      let chip = box.querySelector<HTMLElement>(`[data-buff="${b.id}"]`);
      if (!chip) {
        const ability = ABILITY_BY_ID.get(b.id as AbilityId);
        const ico = b.id === 'bloodlust' ? 'flask_big_red' : b.id === 'heartstorm' ? 'weapon_golden_sword' : b.id === 'brutal' ? 'weapon_big_hammer' : b.id === 'soulstorm' ? 'chest_mimic_open' : b.id === 'vault' ? 'chest_full_open' : 'coin';
        chip = document.createElement('div');
        chip.className = `buff ${b.id}`;
        chip.dataset.buff = b.id;
        chip.innerHTML = `<span class="buff-ico">${ability ? skillIcon(ability.id, 22) : b.id === 'deadeye' ? skillIcon('crit', 22, '', 'red') : spriteFit(ico, 24)}</span><span class="buff-t"><b>${esc(buffName(b))}</b><small></small></span><em class="buff-bar"></em>`;
        box.appendChild(chip);
      }
      // Phones only have room for the countdown; the icon says which buff it is.
      const vault = b.id === 'vault' ? this.game.vault : null;
      const what = vault ? t('ui.buff.chests', { open: vault.chests.filter((c) => c.open).length, total: vault.chests.length }) : buffText(b);
      const time = Number.isFinite(b.t) ? t('ui.seconds', { seconds: Math.ceil(b.t) }) : '';
      const text = document.body.classList.contains('phone') ? time || what : [what, time].filter(Boolean).join(' · ');
      const small = chip.querySelector('small')!;
      if (small.textContent !== text) small.textContent = text;
      (chip.querySelector('.buff-bar') as HTMLElement).style.width = Number.isFinite(b.t) ? `${(b.t / b.dur) * 100}%` : '100%';
    }
  }

  private renderRows() {
    const g = this.game;
    const revealed = g.s.revealed;
    const offer = new Set(g.shopUpgrades().map((u) => u.id));
    COMPS.forEach((def, i) => {
      const row = this.rows[i];
      if (i > revealed) {
        row.hidden = true;
        return;
      }
      row.hidden = false;
      const mystery = i === revealed && i > 0 && g.s.owned[i] === 0;
      const locked = !g.compUnlocked(i);
      const q = g.compQuote(i);
      const trip = g.s.expeditions.find((e) => e.comp === i && e.pausedAt === undefined);
      const can = !locked && !mystery && !trip && g.s.gold.gte(q.cost);
      row.classList.toggle('can', can);
      row.classList.toggle('away', !!trip);
      row.classList.toggle('is-hero', g.heroIndex() === i);
      row.classList.toggle('owned', g.s.owned[i] > 0);
      row.classList.toggle('mystery', mystery || locked);
      row.style.setProperty('--prog', locked ? '0%' : `${Math.min(1, g.s.gold.div(q.cost).toNumber()) * 100}%`);
      const lv = g.s.owned[i];
      const traits = lv > 0 && !locked && !mystery ? this.traitStates(i, offer) : [];
      const marks = g.s.marks[i];
      const key = [mystery, locked, q.n, q.cost.toString(), lv, can, marks, g.s.settings.notation, Math.round(g.compDpsHome(i).plus(1).log10() * 20), traits.join(''), trip?.floor].join('|');
      if (key === this.rowCache[i]) return;
      this.rowCache[i] = key;
      const name = locked || mystery ? '???' : def.name;
      row.querySelector('.gen-name')!.textContent = name;
      // The buy count and Heartmarks sit by the cost, so a long name keeps the top line to itself.
      const extras = locked || mystery ? '' : `${q.n > 1 && !trip ? ` <small class="gen-n">×${q.n}</small>` : ''}${marks ? ` <span class="marks" data-tip="mark:${i}">${G.heart(1.5)}${marks}</span>` : ''}`;
      row.querySelector('.gen-cost')!.innerHTML = (!DEMO && trip ? `<span class="need trip-tag">${t('ui.party.tripTag', { floor: fmt(trip.floor) })}</span>` : locked ? `<span class="need">${G.lock()} ${t('ui.party.fullGame')}</span>` : gold(q.cost, can ? 'ok' : 'no')) + extras;
      row.querySelector('.gen-lv')!.textContent = lv ? t('ui.party.lv', { level: lv }) : '';
      row.querySelector('.gen-dps')!.textContent = lv ? t('ui.party.dps', { dps: fmt(g.compDpsHome(i)) }) : '';
      // Owned traits and the next one only: the rest show up as you buy your way along. Past the last trait, the next
      // automatic level bonus.
      const shown = traits.findIndex((st) => st !== 'got');
      const auto = lv > 0 && traits.length && shown < 0 ? `<span class="trait ${levelMult(lv) > 1 ? 'got' : 'later'} auto" data-tip="lvl:${i}">×${milestoneMult(nextMilestone(i, lv))}<small>${nextMilestone(i, lv)}</small></span>` : '';
      const squares = traits.slice(0, shown < 0 ? traits.length : shown + 1).map((state, k) => {
        const id = `m${i}_${k}`;
        // A star for every trait that isn't ×2 to this companion (skills, party, clicks, gold, bosses, crits, the blade);
        // it stays on traits still to come.
        const ability = UPG_BY_ID.get(id)?.effect.t !== 'comp';
        const inner = ability ? '✦' : state === 'later' ? '' : '×2';
        const label = state === 'later' ? `<small>${milestoneAt(k)}</small>` : '';
        return `<span class="trait ${state}${ability ? ' ability' : ''}" data-tip="upg:${id}"${state === 'buy' || state === 'reached' ? ` data-trait="${id}"` : ''}>${inner}${label}</span>`;
      }).join('') + auto;
      // Rebuilt only when the traits change, so the ready one's glimmer isn't restarted by every price or damage tick.
      const box = row.querySelector<HTMLElement>('.traits')!;
      if (box.dataset.squares !== squares) {
        box.innerHTML = squares;
        box.dataset.squares = squares;
        // On the page's clock, so a new square picks up the sweep where the last one left off.
        box.style.setProperty('--sweep-at', `-${Math.round(performance.now() % TRAIT_SWEEP_MS)}ms`);
      }
    });
  }

  /** Each of a companion's traits: owned, affordable now, reached but too dear, or a level still to come. */
  private traitStates(i: number, offer: Set<string>) {
    const g = this.game;
    return traitLevels(i).map((_, k) => {
      const id = `m${i}_${k}`;
      if (g.hasUpgrade(id)) return 'got';
      if (!offer.has(id)) return 'later';
      return g.s.gold.gte(g.upgCost(UPG_BY_ID.get(id)!)) ? 'buy' : 'reached';
    });
  }

  /** The ability column: locked, always on, ready, running (time left), cooling down, or charging (Rampage). */
  private renderAbilities() {
    const g = this.game;
    for (const slot of this.el.abilities.querySelectorAll<HTMLElement>('[data-ability]')) {
      const id = slot.dataset.ability as AbilityId;
      const a = ABILITY_BY_ID.get(id)!;
      // Rampage runs as the 'fever' buff, and charges instead of cooling down.
      const buff = g.s.buffs.find((b) => b.id === (id === 'rampage' ? 'fever' : id));
      const cd = g.abilityCooldown(id);
      const charging = a.kind === 'charge' && !buff && g.s.fervor < 1;
      const state = !g.abilityUnlocked(id) ? 'locked' : a.kind === 'passive' ? 'passive' : buff ? 'active' : charging ? 'charging' : cd > 0 ? 'cooling' : 'ready';
      if (slot.dataset.state !== state) {
        slot.dataset.state = state;
        slot.className = `ab ${state}${a.kind === 'passive' ? ' always' : ''}`;
      }
      const fill = buff && state === 'active' ? 1 - buff.t / buff.dur : state === 'cooling' ? cd / (a.cooldown ?? 1) : state === 'charging' ? g.s.fervor : 0;
      slot.style.setProperty('--cd', `${fill * 100}%`);
      const time = buff && state === 'active' ? t('ui.seconds', { seconds: Math.ceil(buff.t) }) : state === 'cooling' ? clock(cd) : state === 'charging' ? `${Math.floor(g.s.fervor * 100)}%`
        : state === 'passive' && id === 'blade' ? t('ui.perSecond', { rate: perSec(g.autoRate()) }) : '';
      const label = slot.querySelector('.ab-time')!;
      if (label.textContent !== time) label.textContent = time;
    }
  }

  /** A kill's gold: it bursts out of the monster, bounces to a stop and glints on the floor until it's swept up (or flies
   *  to the bank by itself). Bosses and champions spray a handful of coins; picking up any of them takes the pile. */
  private coinPiles = new Map<number, { gold: Decimal; landsAt: number }>();
  private pickCombo = 0;
  private pickAt = 0;

  private dropCoins(id: number, from: number, big: boolean, value: Decimal) {
    // (The coins themselves are on the floor in the scene, under whoever stands over them.)
    if (this.scene.dropCoins(id, from, big)) this.coinPiles.set(id, { gold: value, landsAt: performance.now() + 300 });
  }

  /** When the mouse or keys were last used (the vault's hero sees itself out after a long while without). */
  private inputAt = performance.now();

  /** Where the cursor (or a finger still on the screen) is, for picking up gold. */
  private coinPointer: { x: number; y: number } | null = null;

  /** Your hero and the cursor (or a finger) sweep up any gold close to them: no pixel hunting. */
  private sweepCoins(collectors: { x: number; y: number }[]) {
    if (this.modal || !collectors.length) return;
    const now = performance.now();
    for (const [id, pile] of this.coinPiles) {
      const k = padFamily() ? PAD_COIN_REACH : 1;
      if (now < pile.landsAt || !this.scene.sweepCoins(id, collectors, COIN_REACH * k, COIN_MAGNET * k)) continue;
      const banked = this.game.drops.some((drop) => drop.id === id);
      this.game.collectGold(id);
      // Its coins take off now, not when the game's event comes round next frame: until then the counter would show
      // the gold, then take it back.
      if (banked) this.bankCoins(id, 'hand');
    }
  }

  // ---------- goblin vault ----------

  private vaultPickTimer = 0;
  private coinRun = 0;
  private coinRunAt = 0;

  /** Everything slows: your companions' faces come up, and you pick who goes through the portal. */
  private showVaultPick() {
    const g = this.game;
    const hero = Math.max(0, g.heroIndex());
    // Each face rises in after the one before it (the rainbow goes up first, see the CSS delays).
    const party = COMPS.map((c, i) => [c, i] as const).filter(([, i]) => g.s.owned[i] > 0);
    this.el.vaultFaces.innerHTML = party.map(([c, i], k) => `<button class="vp-face${i === hero ? ' hero' : ''}" data-vault-hero="${i}" style="--k:${k}">${charFit(c.sprite, 44)}<small>${esc(c.name)}</small></button>`).join('');
    this.el.vaultPick.hidden = false;
    this.hideTip();
    // Left alone, your hero goes.
    clearTimeout(this.vaultPickTimer);
    this.vaultPickTimer = window.setTimeout(() => this.enterVault(hero), 10_000);
  }

  private enterVault(comp: number) {
    this.closeVaultPick();
    this.game.enterVault(comp);
  }

  private closeVaultPick() {
    clearTimeout(this.vaultPickTimer);
    this.el.vaultPick.hidden = true;
  }

  /** A chest bursts: its coins pour up out of it and stream into the bank, the pitch climbing as you chain them. */
  private chestOpened(id: number, gold: Decimal, rainbow: boolean) {
    const at = this.scene.chestScreen(id);
    const now = performance.now();
    this.pickCombo = now - this.pickAt < 900 ? Math.min(this.pickCombo + 1, 14) : 0;
    this.pickAt = now;
    // (The chest's own sound plays from the game event; this is the coins, climbing as you chain chests.)
    this.hooks.sound('coins', { vol: 0.3, rate: 1 + this.pickCombo * 0.05 });
    if (rainbow) this.banner(t('ui.banner.rainbowChest'), t('ui.plusGold', { gold: fmt(gold) }), 'loot rainbow');
    if (!at) {
      this.coinFly(this.field.w / 2, this.field.h / 2, rainbow ? 30 : 8, gold);
      return;
    }
    this.pop(at.x, at.y - 24, `+${fmt(gold)}`, rainbow ? 'p-pick p-big' : 'p-pick');
    this.sparkle(at.x, at.y, rainbow ? 16 : 9);
    this.coinFly(at.x, at.y, rainbow ? 30 : 8, gold);
  }

  private bankCoins(id: number, by: BankedBy) {
    const pile = this.coinPiles.get(id);
    if (!pile) return;
    this.coinPiles.delete(id);
    if (by === 'hand') {
      // A quick run of pickups climbs in pitch.
      const now = performance.now();
      this.pickCombo = now - this.pickAt < 700 ? Math.min(this.pickCombo + 1, 12) : 0;
      this.pickAt = now;
      this.hooks.sound('coins', { vol: 0.35, rate: 1 + this.pickCombo * 0.06 });
    }
    const spots = this.scene.takeCoins(id);
    if ((by === 'hand' || by === 'time') && spots.length) this.pop(spots[0].x, spots[0].y - 18, `+${fmt(pile.gold)}`, 'p-pick');
    for (const { x, y } of spots) {
      if (by === 'hand') this.sparkle(x, y);
      // Leaving a floor banks everything at once: a few coins make the trip, not all of them.
      if (by !== 'all' || this.flights.length < 6) this.coinFly(x, y, 1, pile.gold.div(spots.length));
    }
  }

  /** A little burst of gold sparks where a coin was picked up. */
  private sparkle(x: number, y: number, n = 7) {
    const burst = document.createElement('i');
    burst.className = 'sparks';
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.5;
      const d = 18 + Math.random() * 16;
      const spark = document.createElement('b');
      spark.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      spark.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      burst.appendChild(spark);
    }
    this.el.drops.appendChild(burst);
    setTimeout(() => burst.remove(), 500);
  }

  /** The Auto toggles over your party: Levels (rehiring companions to their best) and Traits. */
  private renderShopActs() {
    const g = this.game;
    const traits = g.autoUpgOpen();
    const levels = g.autoHireOpen();
    this.el.autoLbl.hidden = !traits && !levels;
    this.el.autoUpg.hidden = !traits;
    this.el.autoUpg.classList.toggle('on', traits && g.s.settings.autoUpg);
    this.el.autoHire.hidden = !levels;
    this.el.autoHire.classList.toggle('on', levels && g.s.settings.autoHire);
  }

  // ---------- onboarding ----------

  private hints() {
    const g = this.game;
    let state = '';
    const firstRun = g.s.descents === 0 && g.s.awakens === 0;
    const noUpgrades = g.s.upgradesKnown.length === 0;
    const upgradeRow = noUpgrades ? this.rows.findIndex((row) => row.querySelector('.trait.buy')) : -1;
    const starOpen = g.s.heroTips === 1 && g.s.owned.filter((n) => n > 0).length >= 2;
    // A skill just unlocked, not yet pointed out (in the column's order).
    const newSkill = ABILITIES.find((a) => g.abilityUnlocked(a.id) && !this.skillSeen(a.id));
    // Counted as seen as soon as it shows, and kept up a while even if the boss dies at once.
    const metMod = DEMO || !g.monsters.some((m) => m.boss) ? undefined : g.bossMods().find((id) => !g.s.modsSeen.includes(id));
    if (metMod) {
      g.s.modsSeen.push(metMod);
      this.modTip = { id: metMod, until: performance.now() + MOD_TIP_MS };
    }
    const newMod = this.modTip && performance.now() < this.modTip.until ? this.modTip.id : undefined;
    this.starFrom = starOpen ? this.starFrom || performance.now() : 0;
    if (g.s.kills < 2) state = 'click';
    else if (g.s.owned.every((n) => n === 0) && g.s.gold.gte(g.compCost(0))) state = firstRun ? 'hire' : 'nudge';
    else if (newSkill) state = `skill:${newSkill.id}`;
    // The first time a boss sends you back: Auto is off now, and the party stays put until it's back on.
    else if (this.fellBack && !g.s.fallBackTipSeen && g.downed <= 0) state = 'fallback';
    // The first champion: pointed out until one is slain.
    else if (g.s.champions === 0 && g.monsters.some((m) => m.champ)) state = 'champ';
    // The first champion boss that pays souls, too: by then you've usually met a champion, but not this.
    else if (!g.s.soulBossDone && g.s.floor >= TUNE.goldBossFrom && g.monsters.some((m) => m.champ && m.boss)) state = 'champ';
    // A boss trait met for the first time: what it does, under the floor's name (pointing at it lists them all).
    else if (newMod) state = `mod:${newMod}`;
    // Your first Heartmark: pointed out on its companion's row for a few seconds.
    else if (!g.s.markTipSeen && g.marksTotal() > 0) state = 'mark';
    // After your first ascent: the Auto button that buys back the traits you had.
    else if (!g.s.autoTipSeen && g.autoUpgOpen() && !this.el.autoUpg.hidden) state = 'auto';
    // After a few ascents: the one that rehires your companions.
    else if (!g.s.autoHireTipSeen && g.autoHireOpen() && !this.el.autoHire.hidden) state = 'autohire';
    else if (g.raid && g.s.raids === 0) state = 'raid';
    // Meeting your hero: first on the field, then (once there's someone to switch to) the star that picks one.
    else if (g.s.heroTips === 0 && g.heroIndex() >= 0) state = 'hero';
    else if (upgradeRow >= 0) state = 'upgrade';
    else if (firstRun && noUpgrades && g.s.owned[0] === 1 && g.s.gold.gte(g.compCost(0))) state = 'level';
    else if (g.s.fevers === 0 && g.rampageReady()) state = 'rampage';
    else if (starOpen && this.onMonsterAt > this.starFrom + STAR_WAIT_MS) state = 'star';
    // Hints point at the battlefield and shop, so they wait while a panel covers them.
    if (this.modal || g.s.inKeep) state = '';
    if (state !== this.hintState) this.tourAt = performance.now();
    const shown = performance.now() - this.tourAt;
    // The words stay put at the top of the battlefield (a hero on the move is hard to read beside); a small marker
    // bobs over the hero's head (moved every frame, in frame()).
    this.el.heroMark.hidden = state !== 'hero';
    // (The first treasure goblin's, on a controller, sits there too: the goblin keeps just its marker.)
    if (state === 'hero' || state === 'raid') {
      this.el.hint.style.transform = `translate(${this.field.w / 2}px, ${this.hudTop + (this.hudTop ? 16 : 222)}px)`;
      this.el.hint.style.visibility = 'visible';
      if (state === 'hero' && shown > 10_000) g.s.heroTips = 1;
    } else if (state === 'star') {
      this.pointAt(this.rows[this.starPick()]?.querySelector('.gen-hero'));
      if (shown > 15_000) g.s.heroTips = 2;
    } else if (state === 'hire' || state === 'level') {
      this.pointAt(this.rows[0]);
    } else if (state.startsWith('skill:')) {
      const id = state.slice(6) as AbilityId;
      this.pointAt(this.el.abilities.querySelector(`[data-ability="${id}"]`));
      if (shown > SKILL_TIP_MS || (ABILITY_BY_ID.get(id)!.kind === 'button' && g.abilityCooldown(id) > 0)) this.skillSeen(id, true);
    } else if (state === 'rampage') {
      this.pointAt(this.el.abilities.querySelector('[data-ability="rampage"]'));
    } else if (state === 'fallback') {
      const rect = this.el.auto.getBoundingClientRect();
      this.el.hint.style.transform = `translate(${rect.left + rect.width / 2}px, ${rect.bottom + 14}px)`;
      this.el.hint.style.visibility = 'visible';
      if (g.s.auto || g.s.floor >= g.s.maxFloor || shown > FALL_BACK_TIP_MS) g.s.fallBackTipSeen = true;
    } else if (state.startsWith('mod:')) {
      const rect = this.el.floorBox.getBoundingClientRect();
      this.el.hint.style.transform = `translate(${rect.left + rect.width / 2}px, ${rect.bottom + 14}px)`;
      this.el.hint.style.visibility = 'visible';
    } else if (state === 'auto') {
      this.pointAt(this.el.autoUpg);
      if (this.hintState === 'auto' && performance.now() - this.tourAt > MARK_TIP_MS) g.s.autoTipSeen = true;
    } else if (state === 'autohire') {
      this.pointAt(this.el.autoHire);
      if (this.hintState === 'autohire' && performance.now() - this.tourAt > MARK_TIP_MS) g.s.autoHireTipSeen = true;
    } else if (state === 'mark') {
      const row = this.rows[this.markRow()];
      this.pointAt(row?.querySelector('.marks') ?? row);
      if (this.hintState === 'mark' && performance.now() - this.tourAt > MARK_TIP_MS) g.s.markTipSeen = true;
    } else if (state === 'upgrade') {
      this.pointAt(this.rows[upgradeRow].querySelector('.trait.buy'));
    }
    if (state === this.hintState) return;
    this.hintState = state;
    // (With a controller, the companion the hint is about is picked, so the button it names works on them.)
    if (padFamily()) {
      const comp = state === 'upgrade' ? upgradeRow : state === 'star' ? this.starPick() : ['hire', 'nudge', 'level'].includes(state) ? 0 : -1;
      if (comp >= 0) padPick(comp);
    }
    const pointing = state.startsWith('skill:') || ['star', 'hire', 'level', 'upgrade', 'shop', 'rampage', 'mark', 'auto', 'autohire'].includes(state);
    this.el.hint.hidden = !pointing && state !== 'click' && state !== 'hero' && state !== 'champ' && state !== 'fallback' && !state.startsWith('mod:') && !(state === 'raid' && padFamily());
    if (!pointing) this.el.hint.classList.remove('point-right', 'point-down');
    this.el.hint.classList.toggle('still', state === 'hero' || state === 'raid');
    this.el.shop.classList.toggle('show-stars', state === 'star');
    const hint = (title: string, sub = '') => `<b>${title}${sub ? `<small>${sub}</small>` : ''}</b>`;
    this.el.hint.innerHTML = state === 'hero'
      ? hint(t('ui.hint.hero'), this.touch ? t('ui.hint.heroTouch') : padFamily() ? t('ui.hint.heroPad', { stick: padGlyph('ls', 18) }) : t('ui.hint.heroMouse'))
      : state === 'star' ? hint(t('ui.hint.star', { name: esc(COMPS[this.starPick()]?.name ?? t('ui.hint.nextOne')) }), padFamily() ? t('ui.hint.starPad', { button: padGlyph('r3', 18) }) : t('ui.hint.starClick', { star: G.star() }))
        : state === 'hire' ? hint(t('ui.hint.hire', { name: esc(COMPS[0].name) }), padFamily() ? t('ui.hint.hirePad', { button: padGlyph('a', 18) }) : t('ui.hint.hireSub'))
          : state === 'level' ? hint(this.byInput('ui.hint.levelPad', 'ui.hint.levelTouch', 'ui.hint.levelClick', { button: padGlyph('a', 20) }), t('ui.hint.levelSub', { name: esc(COMPS[0].name) }))
            : state.startsWith('skill:') ? this.skillHint(state.slice(6) as AbilityId)
            : state === 'rampage' ? hint(t('ui.hint.rampage'), this.byInput('ui.hint.rampagePad', 'ui.hint.rampageTouch', 'ui.hint.rampageClick', { button: this.abilityButtons('rampage'), key: abilityKey('rampage') }))
            : state === 'upgrade' ? hint(t('ui.hint.upgrade'), this.firstUpgradeHint(upgradeRow))
            : state === 'shop' ? hint(t('ui.hint.shop'), this.byInput('ui.hint.shopPad', 'ui.hint.shopTouch', 'ui.hint.shopClick', { button: padGlyph('x', 18) }))
              : state === 'champ' ? this.champHint()
              : state.startsWith('mod:') ? this.modHint(state.slice(4) as ModId)
              : state === 'raid' ? hint(t('ui.hint.raid'), t('ui.hint.raidSub', { stick: padGlyph('ls', 18) }))
              : state === 'fallback' ? hint(t('ui.hint.fallback'), padFamily() ? t('ui.hint.fallbackPad', { buttons: padCombo(['lt', 'down'], 18) }) : t('ui.hint.fallbackMouse'))
              : state === 'auto' ? hint(t('ui.hint.auto'), t('ui.hint.autoSub'))
              : state === 'autohire' ? hint(t('ui.hint.autoHire'), t('ui.hint.autoHireSub'))
              : !DEMO && state === 'mark' ? hint(t('ui.hint.mark'), t('ui.hint.markSub', { name: esc(COMPS[this.markRow()].name), percent: Math.round(g.markPower() * 100) }))
              : (padFamily() ? hint(t('ui.hint.attackPad'), t('ui.hint.attackPadSub', { trigger: padGlyph('rt', 18) })) : hint(t(this.touch ? 'ui.hint.attackTouch' : 'ui.hint.attackClick'), t('ui.hint.attackSub')));
    this.rows.forEach((row, i) => row.classList.toggle('nudge', (i === 0 && ['hire', 'nudge', 'level'].includes(state)) || (state === 'upgrade' && i === upgradeRow)));
    this.el.raid.classList.toggle('first', state === 'raid');
  }


  private modTip: { id: ModId; until: number } | null = null;

  /** A boss trait met for the first time: its name, and what it does (as a hint's second line, without the full stop). */
  private modHint(id: ModId) {
    const mod = MOD_BY_ID.get(id)!;
    return `<b>${t('ui.hint.bossMod', { mod: esc(mod.name) })}<small>${esc(mod.desc.replace(/[.。]$/, ''))}</small></b>`;
  }

  /** The words for how you play: a controller's, a touch screen's or a mouse's. */
  private byInput(pad: UiKey, touch: UiKey, mouse: UiKey, params?: Params) {
    return t(padFamily() ? pad : this.touch ? touch : mouse, params);
  }

  /** The controller button(s) that use an ability. */
  private abilityButtons(id: AbilityId) {
    return padCombo(ABILITY_PAD[id] ?? [], 20);
  }

  /** A skill just unlocked: its name, and how to use it (or that it's always on). */
  private skillHint(id: AbilityId) {
    const a = ABILITY_BY_ID.get(id)!;
    const how = a.kind === 'button' ? this.byInput('ui.hint.skillPad', 'ui.hint.skillTouch', 'ui.hint.skillClick', { button: this.abilityButtons(id), key: abilityKey(id) }) : a.kind === 'passive' ? t('ui.alwaysOn') : '';
    return `<b>${t('ui.hint.skill', { name: esc(a.name) })}${how ? `<small>${how}</small>` : ''}</b>`;
  }

  /** Whether a skill's unlock has been pointed out (or, with `mark`, note that it has). */
  private skillSeen(id: AbilityId, mark = false) {
    const s = this.game.s;
    if (mark) {
      if (id === 'blade') s.bladeSeen = true;
      else if (id === 'flurry') s.flurrySeen = true;
      else if (!s.skillsSeen.includes(id)) s.skillsSeen.push(id);
    }
    return id === 'blade' ? s.bladeSeen : id === 'flurry' ? s.flurrySeen : s.skillsSeen.includes(id);
  }

  /** What the first trait on offer does, in the words of the hint that points at it. */
  private firstUpgradeHint(row: number) {
    const id = `m${row}_0`;
    const skill = ABILITY_BY_UPGRADE.get(id);
    const button = padGlyph('x', 18);
    if (skill) return this.byInput('ui.hint.upgradeSkillPad', 'ui.hint.upgradeSkillTouch', 'ui.hint.upgradeSkillClick', { button, trait: TRAIT_KEY, skill: esc(skill.name) });
    const u = UPG_BY_ID.get(id);
    return u?.effect.t === 'comp'
      ? this.byInput('ui.hint.upgradeDoublePad', 'ui.hint.upgradeDoubleTouch', 'ui.hint.upgradeDoubleClick', { button, trait: '<span class="hint-trait">×2</span>', name: esc(COMPS[row].name) })
      : this.byInput('ui.hint.upgradeOtherPad', 'ui.hint.upgradeOtherTouch', 'ui.hint.upgradeOtherClick', { button, trait: TRAIT_KEY, desc: esc(u?.desc ?? '') });
  }

  /** Moves the hint's arrow onto something in the party panel: beside it when there's room to its left (the panel on the
   *  right), above it otherwise (the phone sheet). Hidden while it's scrolled out of view. */
  private pointAt(target: Element | null | undefined) {
    const rect = target?.getBoundingClientRect();
    const visible = !!rect && rect.width > 0 && rect.top > 0 && rect.bottom < innerHeight;
    const above = !!rect && rect.left < 340;
    this.el.hint.classList.toggle('point-right', !above);
    this.el.hint.classList.toggle('point-down', above);
    if (rect) this.el.hint.style.transform = above ? `translate(${rect.left + rect.width / 2}px, ${rect.top - 6}px)` : `translate(${rect.left - 12}px, ${rect.top + rect.height / 2}px)`;
    this.el.hint.style.visibility = visible ? 'visible' : 'hidden';
  }

  /** Who unlocks a skill, without naming a companion you've never had (`sentence`: with its full stop). */
  private unlockedBy(id: AbilityId, sentence = false) {
    const g = this.game;
    const comp = ABILITY_BY_ID.get(id)!.comp;
    const met = comp < Math.max(1, g.s.revealed) || g.s.owned[comp] > 0 || g.s.bestLevel[comp] > 0;
    if (!met) return t(sentence ? 'ui.unlockedBy.strangerSentence' : 'ui.unlockedBy.stranger');
    return t(sentence ? 'ui.unlockedBy.sentence' : 'ui.unlockedBy', { name: COMPS[comp].name });
  }

  /** The companion holding the most Heartmarks (where the first one is pointed out). */
  private markRow() {
    const marks = this.game.s.marks;
    return marks.indexOf(Math.max(...marks));
  }

  /** The first champion's hint: a champion boss from floor 100 also pays souls. */
  private champHint() {
    const g = this.game;
    const champ = g.monsters.find((m) => m.champ && m.boss) ?? g.monsters.find((m) => m.champ);
    if (champ?.boss && g.s.floor >= TUNE.goldBossFrom) {
      const n = g.champSouls(g.s.floor);
      return `<b>${t('ui.hint.champBoss')}<small>${t('ui.hint.champBossSouls', { count: n })}</small></b>`;
    }
    return `<b>${t(champ?.boss ? 'ui.hint.champBoss' : 'ui.hint.champ')}<small>${t('ui.hint.champSub')}</small></b>`;
  }

  /** Who the star tip suggests trying as your hero: the first companion you have who isn't your hero already. */
  private starPick() {
    const hero = this.game.heroIndex();
    return this.game.s.owned.findIndex((n, i) => n > 0 && i !== hero);
  }

  // ---------- tooltips ----------

  private showTip(anchor: HTMLElement) {
    this.tipAnchor = anchor;
    this.tipKey = anchor.dataset.tip!;
    this.refreshTip(true);
  }

  private hideTip() {
    this.tipAnchor = null;
    this.tipKey = null;
    this.el.tip.hidden = true;
  }

  private refreshTip(place = false) {
    let a = this.tipAnchor;
    if (!a || !this.tipKey) return;
    if (!a.isConnected) {
      // The panel re-rendered under the cursor: follow the new element.
      a = this.root.querySelector<HTMLElement>(`[data-tip="${this.tipKey}"]`);
      if (!a) return this.hideTip();
      this.tipAnchor = a;
    }
    const html = this.tipHtml(this.tipKey);
    if (!html) return this.hideTip();
    const tip = this.el.tip;
    if (tip.innerHTML !== html) tip.innerHTML = html;
    tip.hidden = false;
    if (!place && !this.tipKey.startsWith('comp') && !this.tipKey.startsWith('upg')) return;
    const r = a.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let x: number;
    let y: number;
    if (a.closest('.shop') && !document.body.classList.contains('phone')) {
      x = r.left - tr.width - 10;
      y = Math.min(innerHeight - tr.height - 8, Math.max(8, r.top + r.height / 2 - tr.height / 2));
    } else {
      x = Math.min(innerWidth - tr.width - 8, Math.max(8, r.left + r.width / 2 - tr.width / 2));
      y = r.top - tr.height - 10;
      if (y < 8) y = r.bottom + 10;
    }
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  private tipHtml(key: string): string {
    const g = this.game;
    const [kind, id] = key.split(':');
    if (kind === 'fullGame') return `<p class="tt-d">${t('ui.party.fullGame')}</p>`;
    if (kind === 'comp') {
      const i = Number(id);
      const def = COMPS[i];
      if (DEMO && i >= DEMO_COMPANIONS) return `<div class="tt-h"><b>???</b></div><p class="tt-f">${t('ui.tip.comp.demo')}</p>`;
      if (i === g.s.revealed && g.s.owned[i] === 0 && i > 0) return `<div class="tt-h"><b>???</b></div><p class="tt-f">${t('ui.tip.comp.mystery')}</p>`;
      // Away hunting: the trip, not the hire.
      const trip = g.s.expeditions.find((e) => e.comp === i && e.pausedAt === undefined);
      if (!DEMO && trip) {
        return `<div class="tt-h">${charFit(def.sprite, 30)}<b>${def.name}</b><span class="tt-own">${t('ui.tip.comp.trip')}</span></div>
          <dl class="tt-trip"><div><dt>${t('ui.tip.comp.tripFloor')}</dt><dd>${trip.floor}</dd></div><div><dt>${t('ui.tip.comp.tripKills')}</dt><dd>${fmt(g.tripKills(trip))}</dd></div>
          <div><dt>${t('ui.tip.comp.tripCards')}</dt><dd>${fmt(trip.found?.length ?? 0)}</dd></div>
          <div><dt>${t('ui.tip.comp.tripBack')}</dt><dd>${duration(Math.max(0, TRIP_HOURS * 3600 - g.tripSeconds(trip)))}</dd></div></dl>`;
      }
      const q = g.compQuote(i);
      const next = g.compNext(i).times(q.n);
      const share = g.homeDps().gt(0) ? g.compDpsHome(i).div(g.homeDps()).toNumber() : 0;
      // Below its best level (where auto-hire takes it back to): that level, under this one.
      const best = g.autoHireOpen() ? g.s.bestLevel[i] ?? 0 : 0;
      const bestLine = best > g.s.owned[i] ? `<small>${t('ui.tip.comp.best', { level: best })}</small>` : '';
      return `<div class="tt-h">${charFit(def.sprite, 30)}<b>${def.name}</b><span class="tt-own${bestLine ? ' tt-own-best' : ''}">${t('ui.tip.level', { level: g.s.owned[i] })}${bestLine}</span></div>
        <div class="tt-cost">${gold(q.cost, g.s.gold.gte(q.cost) ? 'ok' : 'no')}${q.n > 1 ? ` ${t('ui.tip.comp.forLevels', { count: q.n })}` : ''}</div>
        <ul class="tt-l">
          ${g.s.owned[i] ? `<li>${t('ui.tip.comp.deals', { dps: fmt(g.compDpsHome(i)), share: fixed(share * 100, 1) })}</li>` : ''}
          <li>${t('ui.tip.comp.next', { count: q.n, gain: `<b class="up">+${fmt(next)}</b>` })}</li>
        </ul>
        <p class="tt-f">${t('ui.quote', { text: esc(def.flavor) })}</p>`;
    }
    if (kind === 'shop') {
      if (id === 'next') return `<p class="tt-d">${t('ui.tip.shop.next')}</p>`;
      // (The state on a line of its own, so the tip is the same size on and off.)
      const on = id === 'hire' ? g.s.settings.autoHire : g.s.settings.autoUpg;
      const text = id === 'hire' ? t('ui.tip.shop.hire') : t('ui.tip.shop.auto');
      return `<p class="tt-d">${text}</p><p class="tt-d tt-state ${on ? 'on' : ''}">${on ? t('ui.on') : t('ui.off')}</p>`;
    }
    if (kind === 'lvl') {
      const i = Number(id);
      const lv = g.s.owned[i];
      const now = levelMult(lv);
      return `<div class="tt-h"><b>${t('ui.tip.lvl.title')}</b><span class="tt-own">${t('ui.tip.lvl.kind')}</span></div>
        <p class="tt-d">${t('ui.tip.lvl.desc', { name: esc(COMPS[i].name), mult: decimal(milestoneMult(nextMilestone(i, lv)), 2), level: nextMilestone(i, lv), every: LEVEL_BONUS.every, thousand: decimal(LEVEL_BONUS.thousand, 2) })}</p>
        ${now > 1 ? `<p class="tt-gain">${t('ui.tip.lvl.now', { mult: fmt(now) })}</p>` : ''}`;
    }
    if (kind === 'upg') {
      const u = UPG_BY_ID.get(id);
      if (!u) return '';
      const cost = g.upgCost(u);
      const forSkill = u.needs ? t('ui.tip.upg.skill', { skill: ABILITY_BY_ID.get(u.needs)!.name }) : t('ui.tip.upg.kind');
      return `<div class="tt-h">${icon(u.icon, 32, false)}<b>${esc(u.name)}</b><span class="tt-own">${forSkill}</span></div>
        <div class="tt-cost">${gold(cost, g.s.gold.gte(cost) ? 'ok' : 'no')}</div>
        ${ABILITY_BY_UPGRADE.has(u.id) ? `<p class="tt-gain">${t('ui.tip.upg.unlocks', { skill: esc(ABILITY_BY_UPGRADE.get(u.id)!.name) })}</p>` : ''}
        <p class="tt-d">${esc(u.desc)}</p>${this.upgPreview(u)}${u.flavor ? `<p class="tt-flavor">${esc(u.flavor)}</p>` : ''}`;
    }
    if (kind === 'ab') {
      const a = ABILITY_BY_ID.get(id as AbilityId)!;
      const comp = COMPS[a.comp];
      const cd = g.abilityCooldown(a.id);
      const fever = a.id === 'rampage' ? g.s.buffs.find((b) => b.id === 'fever') : undefined;
      const next = fever ? g.rampageNext() : null;
      const status = !DEMO && g.away(a.comp)
        ? t('ui.tip.ab.away', { name: comp.name })
        : !g.abilityUnlocked(a.id)
        ? this.unlockedBy(a.id, true)
        : a.kind === 'passive' ? ''
          : fever ? (next ? t('ui.tip.ab.rampageNext', { mult: fmt(g.feverMult()), next: fmt(next.mult) }) : t('ui.tip.ab.rampageFull', { mult: fmt(g.feverMult()) }))
            : a.kind === 'charge' && g.s.fervor < 1 ? t('ui.tip.ab.charged', { percent: Math.floor(g.s.fervor * 100) })
              : cd > 0 ? t('ui.tip.ab.cooling', { time: duration(cd) }) : this.byInput('ui.tip.ab.readyPad', 'ui.tip.ab.readyTouch', 'ui.tip.ab.readyClick', { button: this.abilityButtons(a.id), key: abilityKey(a.id) });
      if (!g.s.abilitiesFound.includes(a.id)) return `<div class="tt-h"><b>???</b><span class="tt-own">${t('ui.tip.locked')}</span></div><p class="tt-f">${this.unlockedBy(a.id, true)}</p>`;
      const timing = a.kind === 'button' ? `<ul class="tt-l"><li>${t('ui.tip.ab.timing', { seconds: decimal(g.abilityDuration(a.id), 1), cooldown: duration(a.cooldown ?? 0) })}</li></ul>` : '';
      return `<div class="tt-h"><b>${esc(a.name)}</b><span class="tt-own">${a.kind === 'passive' ? t('ui.tip.ab.alwaysOn') : padFamily() ? this.abilityButtons(a.id) : this.touch ? t('ui.tip.ab.ability') : t('ui.tip.ab.key', { key: abilityKey(a.id) })}</span></div>
        <p class="tt-d">${esc(g.abilityText(a.id))}</p>${timing}${status ? `<p class="tt-f">${status}</p>` : ''}`;
    }
    if (kind === 'tro') {
      const trophy = TROPHIES.find((x) => x.id === id)!;
      return `<div class="tt-h">${icon(trophy.icon, 32, false)}<b>${esc(trophy.name)}</b><span class="tt-own">${g.hasTrophy(id) ? t('ui.tip.unlocked') : t('ui.tip.locked')}</span></div><p class="tt-d">${esc(trophy.desc)}</p>`;
    }
    if (kind === 'card') {
      const info = this.cardInfo(id);
      const lines = info.places.map((place) => `<li>${placeLine(place)}</li>`).join('');
      const commonLine = info.common.length ? `<p class="tt-d">${t('ui.tip.card.common', { count: info.common.length, floors: list(info.common.map((floor) => int(floor))) })}</p>` : '';
      // Until you've killed one, only where to find it: not its name.
      if (!info.known) return `<div class="tt-h"><b>???</b></div><ul class="tt-l">${lines}</ul>`;
      const head = `<div class="tt-h"><b style="color:${info.gilt && info.count ? CARD_FRAME.gold : CARD_FRAME[info.card.kind]}">${t(info.goldView ? 'ui.tip.card.goldName' : 'ui.card.name', { name: esc(info.name) })}</b><span class="tt-own">${info.count ? `×${info.count}` : t(CARD_KIND[info.card.kind])}</span></div>`;
      return `${head}<ul class="tt-l">${lines}</ul>${commonLine}${info.goldView ? `<p class="tt-d">${t('ui.tip.card.fromChampions')}</p>` : ''}${info.first ? `<p class="tt-got">${info.first}</p>` : ''}<p class="tt-f">${t(info.tally.key, { n: fmt(info.tally.n) })}</p>`;
    }
    if (kind === 'candle') {
      const size = parseInt(id, 10);
      return `<div class="tt-h">${candle(2, false, size)}<b>${this.candleName(size)}</b></div><p class="tt-d">${t('ui.tip.candle', { count: CANDLE_HOURS[size] })}</p>`;
    }
    if (kind === 'note') return `<p class="tt-d">${esc(key.slice(5))}</p>`;
    if (!DEMO) {
      if (kind === 'bound') {
        const b = BOUND.find((x) => x.id === id)!;
        const lv = g.boundLv(b.id);
        return `<div class="tt-h">${bossFig(b, 30, 36)}<b>${esc(boundName(b))}</b><span class="tt-own">${lv ? t('ui.tip.level', { level: lv }) : t('ui.tip.bound')}</span></div>${boundDetail(b, lv)}`;
      }
      if (kind === 'skill') {
        const a = ABILITY_BY_ID.get(id as AbilityId)!;
        const comp = COMPS[a.comp];
        const lasts = a.id === 'rampage' ? g.rampageDuration() : g.abilityDuration(a.id);
        const timing = a.kind === 'button' ? t('ui.tip.skill.timing', { time: duration(lasts), cooldown: duration(a.cooldown ?? 0) }) : a.kind === 'charge' ? t('ui.tip.skill.lasts', { time: duration(lasts) }) : t('ui.alwaysOn');
        return `<div class="tt-h">${skillIcon(a.id, 30)}<b>${esc(a.name)}</b><span class="tt-own">${t('ui.tip.skill.kind')}</span></div>
          <p class="tt-d">${esc(a.desc)}</p>
          <p class="tt-f">${esc(comp.name)} · ${t('ui.tip.level', { level: traitLevels(a.comp)[a.trait] })}<br>${timing}</p>`;
      }
      if (kind === 'idle') {
        const d = LEGEND_BY_ID.get(id as LegendId)!;
        const lv = g.legendLv(d.id);
        return `<div class="tt-h">${charFit(d.sprite, 30)}<b>${esc(d.name)}</b><span class="tt-own">${t('ui.tip.spirit.level', { level: lv })}</span></div><p class="tt-d">${t('ui.tip.idle.value', { what: esc(d.what), value: esc(d.value(lv)) })}</p>`;
      }
      if (kind === 'spirit') {
        const d = LEGEND_BY_ID.get(id as LegendId)!;
        const lv = g.legendLv(d.id);
        const b = BOUND.find((x) => x.spirit === d.id)!;
        const blv = g.boundLv(b.id);
        // The Spirit's effect at its level (or level 1, not yet summoned) for its Bound's level now and the next three.
        const shown = Math.max(1, lv);
        const rows = Array.from({ length: 4 }, (_, k) => blv + k).map((L) => {
          return `<tr${L === blv ? ' class="on"' : ''}><td>${esc(boundName(b))} ${L}</td><td>${esc(boostedValue(d, shown, boundBoostAt(L)))}</td></tr>`;
        }).join('');
        return `<div class="tt-h">${charFit(d.sprite, 30)}<b>${esc(d.name)}</b><span class="tt-own">${lv ? t('ui.tip.spirit.level', { level: lv }) : t('ui.tip.spirit.notSummoned')}</span></div>
          <p class="od-what">${t('ui.tip.spirit.atLevel', { what: esc(d.what), level: shown })}</p>
          <table class="od-lv sp-lv">${rows}</table>`;
      }
      if (kind === 'legend') {
        const d = LEGEND_BY_ID.get(id as LegendId)!;
        const lv = g.legendLv(d.id);
        return `<div class="tt-h">${charFit(d.sprite, 30)}<b>${esc(d.name)}</b><span class="tt-own">${lv ? t('ui.tip.level', { level: lv }) : t(KIND_NAME[d.kind])}</span></div>${legendDetail(d, lv, this.legendStep(d.id), this.spiritBoost(d.id))}`;
      }
      if (kind === 'mark') {
        const i = Number(id);
        const n = g.s.marks[i];
        return `<div class="tt-h"><b>${t('ui.tip.mark.count', { count: n })}</b></div><p class="tt-d">${t('ui.tip.mark.desc', { name: esc(COMPS[i].name), percent: Math.round(n * g.markPower() * 100) })}</p>`;
      }
    }
    if (kind === 'floor') {
      const mods = g.bossFloor() ? g.bossMods() : [];
      const champ = g.bossFloor() && g.s.floor >= TUNE.goldBossFrom && g.monsters.some((m) => m.boss && m.champ) ? g.champSouls(g.s.floor) : 0;
      const souls = champ ? `<li><em class="mod soul-chip" style="--mc:var(--soul)">${G.soul(1)} ${t('ui.souls', { count: champ })}</em> ${t('ui.tip.floor.champBoss')}</li>` : '';
      if (souls) return `<div class="tt-h"><b>${t('ui.tip.floor.boss', { floor: fmt(g.s.floor) })}</b></div><ul class="tt-l">${souls}${mods.map((m) => `<li>${modChips([m])} ${esc(MOD_BY_ID.get(m)!.desc)}</li>`).join('')}</ul>`;
      if (!mods.length) return `<div class="tt-h"><b>${t('ui.floor', { floor: fmt(g.s.floor) })}</b><span class="tt-own">${esc(zoneName(g.s.floor))}</span></div><p class="tt-d">${g.bossFloor() ? t('ui.tip.floor.beatBoss') : t('ui.tip.floor.kill', { count: g.killsNeeded() })}</p>${g.s.floor < 30 ? `<p class="tt-f">${t('ui.tip.floor.mods')}</p>` : ''}<p class="tt-f">${this.byInput('ui.tip.floor.jumpPad', 'ui.tip.floor.jumpTouch', 'ui.tip.floor.jumpClick', { button: padGlyph('a', 18) })}</p>`;
      return `<div class="tt-h"><b>${t('ui.tip.floor.boss', { floor: fmt(g.s.floor) })}</b></div><ul class="tt-l">${mods.map((m) => `<li>${modChips([m])} ${esc(MOD_BY_ID.get(m)!.desc)}</li>`).join('')}</ul>`;
    }
    if (kind === 'cur') {
      const c = CURSORS.find((x) => x.id === id)!;
      const tro = c.trophy ? TROPHIES.find((x) => x.id === c.trophy) : undefined;
      const how = tro ? t(this.cursorOpen(c.id) ? 'ui.tip.cur.unlockedBy' : 'ui.tip.cur.unlockWith', { name: esc(tro.name), desc: esc(tro.desc) }) : t('ui.tip.cur.always');
      return `<div class="tt-h"><b>${esc(c.name)}</b><span class="tt-own">${this.cursorOpen(c.id) ? (this.game.s.settings.cursor === c.id ? t('ui.tip.cur.equipped') : t('ui.tip.cur.kind')) : t('ui.tip.locked')}</span></div><p class="tt-d">${how}</p>${this.game.s.settings.cursor === c.id ? `<p class="tt-f">${t('ui.tip.cur.takeOff')}</p>` : ''}`;
    }
    if (kind === 'hero') {
      const i = Number(id);
      const now = g.heroIndex() === i;
      return now
        ? `<div class="tt-h"><b>${t('ui.tip.hero.is', { name: esc(COMPS[i].name) })}</b></div><p class="tt-d">${this.byInput('ui.tip.hero.offPad', 'ui.tip.hero.offTouch', 'ui.tip.hero.offClick', { button: padGlyph('r3', 18), star: G.star() })}</p>`
        : `<div class="tt-h"><b>${t('ui.tip.hero.make', { name: esc(COMPS[i].name) })}</b></div>`;
    }
    if (kind === 'fm') {
      const f = Number(id);
      const reached = f <= g.s.maxFloor;
      const what = f % 10 === 0 ? t('ui.tip.fm.zoneBoss') : f % 5 === 0 ? t('ui.floor.boss') : zoneName(f).replace(/^The /, '');
      const face = f % 5 === 0 ? bossFor(f) : featuredFor(f);
      const where = f === g.s.floor ? t('ui.tip.fm.here') : reached ? this.byInput('ui.tip.fm.goPad', 'ui.tip.fm.goTouch', 'ui.tip.fm.goClick', { button: padGlyph('a', 18) }) : t('ui.tip.fm.notReached');
      return `<div class="tt-h">${reached ? floorArt(f, 30) : ''}<b>${t('ui.floor', { floor: fmt(f) })}</b><span class="tt-own">${what}</span></div><p class="tt-d">${reached ? esc(face.name) : '???'}</p><p class="tt-f">${where}</p>`;
    }
    if (kind === 'auto') return `<div class="tt-h"><b>${t('ui.tip.auto')}</b></div><p class="tt-d">${g.s.auto ? t('ui.tip.auto.on') : t('ui.tip.auto.off')}</p>`;
    if (kind === 'dock') {
      // (A tip that only says the button's name is for small screens, where the dock shows icons without labels.)
      const named = document.body.classList.contains('compact');
      const text: Record<string, string> = {
        trophies: t('ui.tip.dock.trophies', { trophies: g.s.trophies.length, trophiesTotal: shownTrophies(g).length, cards: g.cardVersions(), cardsTotal: g.cardVersionsTotal() }),
        abyss: DEMO ? t('ui.tip.dock.ascendAt', { floor: fmt(g.ascendFloor()) })
          : g.canDescend() ? t('ui.tip.dock.ascendNow', { count: g.pendingSouls(), souls: fmt(g.pendingSouls()), percent: soulPct(g.pendingSouls()) }) : g.descendOpen() ? t('ui.tip.dock.earnSouls') : t('ui.tip.dock.ascendAt', { floor: fmt(g.ascendFloor()) }),
        ...(DEMO ? {} : {
          heart: g.canAwaken() ? t('ui.tip.dock.awakenFor', { count: g.pendingBound(), bound: fmt(g.pendingBound()) }) : t('ui.tip.dock.awakenAt', { floor: fmt(TUNE.awakenFloor) }),
          keep: g.s.inKeep ? t('ui.tip.dock.backTo', { floor: fmt(g.s.floor) }) : named ? t('ui.keep') : '',
        }),
        satchel: named ? t('ui.dock.satchel') : '',
        stats: named ? t('ui.dock.stats') : '',
        settings: named ? t('ui.dock.options') : '',
        mute: g.s.settings.muted ? t('ui.tip.dock.unmute') : t('ui.tip.dock.mute'),
      };
      return text[id] ? `<p class="tt-d">${text[id]}</p>` : '';
    }
    return '';
  }

  /** Everything known about a card. In the Cards panel (and its close-up) it's the color being looked at (a lap's
   *  tint, plain or gold): where, how many and how many slain are that color's. Elsewhere, where it turns up on the lap
   *  you're on. */
  private cardInfo(id: string) {
    const g = this.game;
    const card = CARD_BY_ID.get(id)!;
    const inPanel = this.modal === 'cards';
    const view = Math.min(this.cardLap, lapOf(g.s.bestFloor), CORRUPTION.length - 1);
    const onLap = Math.min(lapOf(g.s.floor), CORRUPTION.length - 1);
    const lap = inPanel ? view : card.laps.includes(onLap) ? onLap : card.laps[0];
    const goldView = inPanel && this.cardGold;
    const places = card.where[lap].filter((w) => w.floor <= g.s.bestFloor);
    const own = g.s.cards[id];
    const count = inPanel ? ((goldView ? own?.gold : own?.n)?.[view] ?? 0) : g.cardCount(id);
    const inCollection = inPanel ? g.cardFound(id, view, goldView) : g.cardKnown(id);
    // When the copy you're looking at was first found: the kill it dropped on, or where it came from.
    const found = (at?: number, via?: string) => (at ? t(card.kind === 'goblin' ? 'ui.card.foundCatch' : 'ui.card.foundKill', { n: fmt(at) }) : via ? this.viaLine(via) : '');
    const foundBy = (by: number | string | null | undefined) => (typeof by === 'number' ? found(by) : typeof by === 'string' ? found(undefined, by) : '');
    // Each color keeps its own first find; saves from before that only know the card's very first (the plain color's).
    const colorFirst = goldView ? (own?.goldFirstBy?.[view] != null ? foundBy(own.goldFirstBy[view]) : found(own?.goldAt, own?.goldVia))
      : own?.firstBy?.[view] != null ? foundBy(own.firstBy[view]) : view === 0 ? found(own?.at, own?.via) : '';
    const caught = id === 'rainbow-goblin' ? g.s.rainbows : g.s.raids - g.s.rainbows;
    const tally = card.kind === 'goblin' ? { key: 'ui.tip.card.caught' as const, n: caught }
      : goldView ? { key: 'ui.tip.card.champsSlain' as const, n: g.champsSlainOn(id, view) }
        : { key: 'ui.tip.card.slain' as const, n: inPanel ? g.slainOn(id, view) : g.s.slain[id] ?? 0 };
    return {
      card,
      view,
      goldView,
      name: cardName(card.name, inPanel ? view : 0),
      places,
      common: places.flatMap((w) => w.common),
      known: g.cardKnown(id) || g.cardMet(id),
      count,
      gilt: inPanel ? goldView : g.hasGoldCard(id),
      first: inPanel ? (inCollection ? colorFirst : '') : found(own?.at, own?.via),
      tally,
    };
  }

  private upgPreview(u: UpgDef): string {
    const g = this.game;
    const e = u.effect;
    let gain = new Decimal(0);
    if (e.t === 'global') gain = g.baseDps().times(e.pct);
    if (gain.lte(0)) return '';
    return `<p class="tt-gain">${t('ui.tip.upg.gain', { dps: fmt(gain) })}</p>`;
  }

  // ---------- news ----------

  private nextNews() {
    const g = this.game;
    const s = { floor: g.s.maxFloor, owned: g.s.owned, depth: g.s.descents, raids: g.s.raids, kills: g.s.kills, awakens: g.s.awakens, keep: g.legendsOpen(), pets: g.s.pets };
    const pool = NEWS.map((n, i) => [n, i] as const).filter(([n, i]) => i !== this.newsIdx && (!n.when || n.when(s)) && (!n.rare || Math.random() < RARE_NEWS));
    const specific = pool.filter(([n]) => n.when);
    const from = specific.length && Math.random() < 0.75 ? specific : pool;
    const pick = from[Math.floor(Math.random() * from.length)];
    if (!pick) return;
    this.newsIdx = pick[1];
    const el = this.el.ticker;
    el.classList.remove('in');
    void el.offsetWidth;
    el.textContent = pick[0].text;
    el.classList.add('in');
    this.newsT = 11;
  }

  // ---------- modals ----------

  openModal(name: string) {
    if (this.popCard) this.closePop();
    // Opened from Options (Shortcuts): Options waits behind it, and closing it goes back there.
    this.modalBack = this.modal === 'settings' && name !== 'settings' ? 'settings' : null;
    const from = this.modal;
    this.modal = name;
    // The Collection opening (on either tab, not a switch between them): what's new is marked until it closes.
    const collection = (m: string | null) => m === 'trophies' || m === 'cards';
    if (collection(name) && !collection(from)) this.newCardsShown = this.game.takeNewCards();
    this.el.modalWrap.hidden = false;
    const was = document.activeElement as HTMLElement | null;
    if (was && !this.el.modalWrap.contains(was)) was.blur();
    this.renderModal();
    // The Heart ready for its first awakening: straight to what it takes and gives.
    if (name === 'heart' && !DEMO && !this.game.s.awakens && this.game.canAwaken()) this.renderAwakenConfirm();
    // Every menu (and tab) opens at the top, not wherever the last one was scrolled to.
    this.el.modal.scrollTop = 0;
  }

  /** The souls you have, and the damage they give. */
  private soulsSub() {
    const free = this.game.soulsFree();
    return `${soulPrice(free, 2)} · ${t('ui.damageBonus', { percent: soulPct(free) })}`;
  }

  /** Tab keeps to the open window, wrapping at either end; from outside it, it lands on the first thing past the ✕. */
  private tabInModal(e: KeyboardEvent) {
    const items = [...this.el.modalWrap.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([tabindex="-1"]), textarea, [tabindex="0"]')]
      .filter((el) => el.getClientRects().length > 0 && !el.closest('[inert]'));
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    if (at < 0) next = e.shiftKey ? items[items.length - 1] : items.find((el) => !el.closest('.m-head')) ?? items[0];
    else if (!e.shiftKey && at === items.length - 1) next = items[0];
    else if (e.shiftKey && at === 0) next = items[items.length - 1];
    if (!next) return;
    e.preventDefault();
    next.focus({ preventScroll: false });
  }

  /** The arrow keys in a window: ▲ ▼ go a row at a time and ◀ ▶ along it, except on a setting (◀ ▶ change its value)
   *  and on the tabs (◀ ▶ open the next one). Whatever they land on shows its tooltip. */
  private arrowInModal(e: KeyboardEvent) {
    const dirs: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    const dir = dirs[e.key];
    if (!dir) return;
    e.preventDefault();
    const wrap = this.el.modalWrap;
    // A card close up: ◀ ▶ step to the next card you have.
    if (this.popCard) return wrap.querySelector<HTMLElement>(`.cardpop [data-step="${dir}"]:not([hidden])`)?.click();
    const at = wrap.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
    const sideways = dir === 'left' || dir === 'right';
    const tab = at?.closest<HTMLElement>('.tabs .tab');
    if (tab && sideways) {
      const tabs = [...tab.parentElement!.querySelectorAll<HTMLElement>('.tab')].filter((el) => el.getClientRects().length > 0);
      const next = tabs[(tabs.indexOf(tab) + (dir === 'right' ? 1 : tabs.length - 1)) % tabs.length];
      const key = keyOf(next);
      next.click();
      wrap.querySelector<HTMLElement>(`.tab${key}`)?.focus({ preventScroll: true });
      return;
    }
    const opt = at?.closest<HTMLElement>('.opt');
    if (opt && sideways) {
      const range = opt.querySelector<HTMLInputElement>('input[type=range]');
      if (range) {
        range.value = String(Math.max(0, Math.min(100, Number(range.value) + (dir === 'right' ? 5 : -5))));
        range.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (!opt.classList.contains('opt-go')) opt.click();
      return;
    }
    let next = neighbor(at, dir, wrap);
    if (!next) return;
    // Up into the tabs: the one you're on, not whichever sits above.
    if (next.matches('.tabs .tab') && !at?.closest('.tabs')) next = next.parentElement!.querySelector<HTMLElement>('.tab.on') ?? next;
    // (A trophy or a card isn't a button: it takes the focus all the same, just not from Tab.)
    if (!next.matches('button, a[href], input, textarea, [tabindex]')) next.tabIndex = -1;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
    hover(this.keyTip, false);
    this.keyTip = next.closest<HTMLElement>('[data-tip]');
    hover(this.keyTip, true);
  }
  /** What the arrow keys last landed on that has a tooltip. */
  private keyTip: HTMLElement | null = null;

  /** You close the window (Escape, B, its ✕, a click outside it): back to the one it was opened from, or closed. */
  backModal() {
    // (A click during a burn skips to what it brought.)
    if (this.modal === 'burning') return this.burnDone?.();
    if (this.popCard) {
      this.closePop();
      this.hooks.sound('close', { vol: 0.4 });
      return;
    }
    const back = this.modalBack;
    if (!back) return this.closeModal();
    this.hideTip();
    this.openModal(back);
    this.hooks.sound('close', { vol: 0.4 });
  }

  closeModal() {
    if (this.popCard) this.closePop();
    this.modalBack = null;
    // (A card that arrived with the Collection open was seen coming in.)
    if (this.modal === 'trophies' || this.modal === 'cards') {
      this.game.takeNewCards();
      this.newCardsShown = new Set();
    }
    this.tripsBackDone();
    if (this.modal === 'offline') for (const card of this.offlineCards.splice(0)) this.showCard(card);
    this.modal = null;
    this.el.modalWrap.hidden = true;
    this.hideTip();
    this.hooks.sound('close', { vol: 0.4 });
  }

  private renderModal(soft = false) {
    const name = this.modal;
    if (!name) return;
    const g = this.game;
    // The title (and any tabs under it) stays put while the window scrolls.
    const head = (title: string, sub = '', tabs = '') => `<div class="m-top"><header class="m-head"><h2>${title}</h2>${sub ? `<span>${sub}</span>` : ''}<button class="btn icon" data-act="close" aria-label="${t('ui.close')}">${G.close()}</button></header>${tabs}</div>`;
    let html = '';
    if (name === 'trophies') {
      const n = g.s.trophies.length;
      const shown = shownTrophies(g);
      html = head(t('ui.trophies.title'), `${n} / ${shown.length} · ${t('ui.trophies.bonus', { percent: n })}`, this.troTabs('trophies')) + `<div class="tro-grid">${shown.map((t) => `<span class="tro ${g.hasTrophy(t.id) ? 'got' : ''}" data-tip="tro:${t.id}">${icon(t.icon, 28)}</span>`).join('')}</div>`;
    } else if (name === 'cards') {
      html = head(t('ui.cards.title'), '', this.troTabs('cards')) + this.cardsHtml();

    } else if (DEMO && name === 'abyss') {
      html = head(t('ui.ascend.title')) + this.ascendHtml();
    } else if (!DEMO && name === 'spirits') {
      // (From the Keep's summoning circle: the Spirits alone. Ascend, from the dock, has them along with the way up.)
      html = head(t('ui.spirits.title'), this.soulsSub()) + this.legendsHtml();
    } else if (!DEMO && (name === 'abyss' || name === 'marks')) {
      const sub = g.s.descents ? this.soulsSub() : '';
      html = head(t(g.legendsOpen() ? 'ui.souls.title' : 'ui.ascend.title'), sub) + this.ascendHtml() + this.tabs(name) + (name === 'abyss' ? this.legendsHtml() : this.marksHtml());
    } else if (!DEMO && name === 'bound' && this.boundFocus) {
      const b = BOUND.find((x) => x.id === this.boundFocus)!;
      html = head(esc(boundName(b)), boundPrice(g.boundFree(), 2)) + `<div class="lcards one">${this.boundCard(b)}</div>
        <div class="legend-panel">${boundDetail(b, g.boundLv(b.id))}</div>`;
    } else if (!DEMO && name === 'legend' && this.legendFocus) {
      const d = LEGEND_BY_ID.get(this.legendFocus)!;
      html = head(esc(d.name), this.soulsSub()) + `${this.legendBuyRow()}<div class="lcards one">${this.legendCard(d)}</div>
        <div class="legend-panel">${legendDetail(d, g.legendLv(d.id), this.legendStep(d.id), this.spiritBoost(d.id))}</div>`;
    } else if (!DEMO && name === 'trips') {
      const out = g.s.expeditions.length;
      html = head(t('ui.trips.title'), t('ui.trips.out', { count: out, cap: g.tripCap() }), this.tripsBar()) + this.tripsHtml();
    } else if (!DEMO && name === 'satchel') {
      html = head(t('ui.satchel.title')) + this.satchelHtml();
    } else if (!DEMO && name === 'heart') {
      html = head(t('ui.heart.title'), g.s.awakens ? boundPrice(g.boundFree(), 2) : '') + this.heartHtml();
    } else if (name === 'stats' || name === 'party' || name === 'records' || name === 'ascents') {
      html = head(t('ui.stats.title'), '', this.statTabs(name)) + (name === 'stats' ? this.bonusHtml() : name === 'party' ? this.partyHtml() : name === 'ascents' ? this.ascentsHtml() : this.recordsHtml());
    } else if (!DEMO && (name === 'dan' || name === 'victor')) {
      const who = name as Trader;
      html = head(`${charFit(who === 'dan' ? 'ef_elf_m' : 'victor', 26)} ${t(TRADER_NAME[who])}`, who === 'dan' ? t('ui.trade.danOffer', { count: DAN_GIVES }) : t('ui.trade.victorOffer', { count: VICTOR_GIVES })) + this.tradeHtml(who);
    } else if (name === 'keys') {
      const cap = (...keys: string[]) => keys.map((k) => `<kbd>${k}</kbd>`).join('');
      const pad = (...keys: string[]) => keys.map((k) => padGlyph(k, 26)).join('');
      const rows: [string, string][] = padFamily() ? [
        [pad('ls'), t('ui.keys.moveHero')],
        [pad('rt'), t('ui.keys.attack')],
        [pad('up', 'down'), t('ui.keys.pick')],
        [pad('a'), t('ui.keys.level')],
        [pad('x'), t('ui.keys.upgrade')],
        [pad('r3'), t('ui.keys.hero')],
        [pad('left', 'right'), t('ui.keys.amount')],
        ...ABILITIES.filter((a) => ABILITY_PAD[a.id]).map((a): [string, string] => [pad(...ABILITY_PAD[a.id]), esc(a.name)]),
        [pad('lt', 'left', 'right'), t('ui.keys.floors')],
        [pad('lt', 'down'), t('ui.keys.auto')],
        [pad('menu'), t('ui.keys.options')],
        [pad('view'), t('ui.keys.browse')],
        [pad('b'), t('ui.keys.back')],
      ] : [
        [cap('W', 'A', 'S', 'D'), t('ui.keys.move')],
        [`${MOUSE_GLYPH}${cap('Space')}`, t('ui.keys.attack')],
        [`${cap('1')}–${cap(String(KEYED.length))}`, t('ui.keys.abilities')],
        ...(DEMO || !(g.legendsOpen() || g.s.inKeep) ? [] : [[cap('E'), t('ui.keys.interact')] as [string, string]]),
        [cap('H'), t('ui.keys.hide')],
        [cap('Esc'), t('ui.keys.close')],
        [cap('?'), t('ui.keys.title')],
      ];
      html = head(t('ui.keys.title')) + `<dl class="keys">${rows.map(([keys, what]) => `<dt>${keys}</dt><dd>${what}</dd>`).join('')}</dl>`;
    } else if (name === 'settings') {
      html = head(t('ui.settings.title'), '', this.settingsTabs()) + this.settingsHtml();
    } else if (name === 'language') {
      html = head(t('system.language')) + this.languageHtml();
    }
    if (soft && (html === this.modalKey || performance.now() < this.modalHold)) return;
    this.modalKey = html;
    this.el.modal.className = `modal pnl m-${name}`;
    // A tick's refresh changes only what moved; a click (or a new panel) builds it fresh.
    if (soft) morph(this.el.modal, html);
    else {
      // A keyboard press redraws the window under the focus: put it back on the same button.
      const was = document.activeElement as HTMLElement | null;
      const key = was && this.el.modal.contains(was) && was.matches(':focus-visible') ? keyOf(was) : '';
      this.el.modal.innerHTML = html;
      if (key) this.el.modal.querySelector<HTMLElement>(`${was!.tagName.toLowerCase()}${key}`)?.focus({ preventScroll: true });
    }
    // Rows that stick as the window scrolls sit just under its (sticky) title.
    this.el.modal.style.setProperty('--m-top-h', `${this.el.modal.querySelector<HTMLElement>('.m-top')?.offsetHeight ?? 0}px`);
  }

  /** The Ascend strip atop the window: what an ascent pays now, and either the floors left to go or the Ascend button. */
  private ascendHtml(): string {
    const g = this.game;
    const locked = `<div class="as-go locked"><span class="as-floor">${t('ui.ascend.floor', { floor: fmt(g.s.maxFloor), target: g.ascendFloor() })}</span>
        <div class="bar"><i style="width:${Math.min(100, (g.s.maxFloor / g.ascendFloor()) * 100)}%"></i></div></div>`;
    // The demo shows there's a way up, and nothing past it.
    if (DEMO) return `<div class="ascend">${locked}</div>`;
    const pending = g.pendingSouls();
    const pay = `<div class="as-gain">${G.soul(3.6)}<b>+${fmt(pending)}</b><span>${t('ui.ascend.pay', { count: pending, percent: soulPct(pending) })}</span></div>`;
    // How far there is to go, while there are no souls to spend (the first run, and after an awakening).
    if (!g.descendOpen()) return g.s.descents && g.s.souls ? '' : `<div class="ascend">${locked}</div>`;
    const go = `<button class="btn primary${g.s.descents ? '' : ' big'}" data-act="descend" ${g.canDescend() ? '' : 'disabled'}>${t('ui.ascend.go')}</button>`;
    return `<div class="ascend">${pay}<div class="as-go">${go}</div></div>`;
  }

  /** The soul shop. Before your first ascent: three Legends asleep as silhouettes (spirits once the way up opens). After:
   *  the offer as spirits, the picked one in full color with its details, a reroll, your Legends as cards, and a respec. */
  private legendsHtml(): string {
    if (DEMO) return '';
    const g = this.game;
    const offer = g.legendOffer();
    if (!g.legendsOpen()) {
      const stirring = g.canDescend();
      // No offer is rolled until Legends open: show the one that will be.
      const peds = g.previewOffer().map((id) => {
        const d = LEGEND_BY_ID.get(id)!;
        const fig = stirring ? charFit(spiritForm(d.sprite), 84, 92) : silhouette(d.sprite, 84, '#0b0710');
        return `<div class="pedestal shade${stirring ? ' stirring' : ''}"><span class="spirit">${WISPS}</span><span class="ped-fig">${fig}</span><span class="ped-stone"></span></div>`;
      }).join('');
      return `<div class="legend-await"><div class="pedestals">${peds}</div><p>${t('ui.spirits.await')}</p></div>`;
    }
    const free = g.soulsFree();
    const price = g.summonPrice();
    if (!offer.includes(this.legendPick as LegendId)) this.legendPick = offer[0] ?? null;
    const pick = this.legendPick ? LEGEND_BY_ID.get(this.legendPick)! : null;
    const pedestals = offer.map((id) => {
      const d = LEGEND_BY_ID.get(id)!;
      const on = id === this.legendPick;
      return `<button class="pedestal ${on ? 'on' : 'ghost'}" data-pick="${id}"><span class="spirit">${WISPS}</span><span class="ped-fig">${charFit(on ? d.sprite : spiritForm(d.sprite), 72, 96)}</span><span class="ped-stone"></span><b>${esc(d.name)}</b></button>`;
    }).join('');
    // Along the bottom of the window, once a respec would give something back.
    const respec = g.respecBack() > 0 ? `<div class="legend-foot"><button class="btn small" data-act="respec">${t('ui.spirits.respec', { count: g.respecBack(), icon: G.soul(1.2), amount: fmt(g.respecBack()) })}</button></div>` : '';
    // Both uses of a soul, side by side: neither is the right one.
    const why = `<div class="legend-why"><span><small>${t('ui.spirits.keep')}</small>${t('ui.spirits.keepWhat', { icon: G.soul(1.5), percent: soulPct(1) })}</span><i>${t('ui.spirits.or')}</i><span><small>${t('ui.spirits.spend')}</small>${t('ui.spirits.spendWhat', { icon: G.soul(1.5) })}</span></div>`;
    const summon = pick
      ? `${why}<div class="pedestals">${pedestals}</div>
        ${LEGENDS.length - g.legendsOwned() > OFFER_SIZE ? `<div class="legend-reroll"><button class="btn soul" data-act="reroll" ${free >= g.rerollPrice() ? '' : 'disabled'}>${G.reroll()} ${t('ui.spirits.reroll', { price: g.rerollPrice() ? soulPrice(g.rerollPrice()) : t('ui.spirits.free') })}</button></div>` : ''}
        <div class="legend-panel pick">
          <div class="tt-h"><b>${esc(pick.name)}</b><span class="tt-own">${t(KIND_NAME[pick.kind])}</span></div>
          ${legendDetail(pick, 0)}
          <div class="set-row"><button class="btn soul" data-act="summon" ${free >= price ? '' : 'disabled'}>${t('ui.spirits.summon', { price: soulPrice(price) })}</button></div>
        </div>`
      : `<p class="muted">${t('ui.spirits.allJoined')}</p>`;
    const owned = LEGENDS.filter((d) => g.legendLv(d.id) > 0);
    const cards = owned.map((d) => this.legendCard(d)).join('');
    return `${summon}
      ${owned.length ? `<div class="lc-head"><h3>${t('ui.spirits.yours')}</h3><small>${owned.length}</small></div>${this.legendBuyRow()}<div class="lcards">${cards}</div>` : ''}
      ${respec}`;
  }

  /** Until then, ticks leave the open panel alone, so an animation in it plays out. */
  private modalHold = 0;

  /** A reroll: the three spirits burst away, then the new ones rise off their stones, one after another. */
  private rerollFx() {
    const peds = this.el.modal.querySelector('.pedestals');
    if (!peds || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.renderModal();
    this.hooks.sound('descend', { vol: 0.35, rate: 1.4 });
    // (The last reroll's arrive outranks the vanish: clear it, or every reroll after the first skips the warp.)
    peds.classList.remove('arrive');
    peds.classList.add('vanish');
    this.modalHold = performance.now() + 1400;
    setTimeout(() => {
      this.renderModal();
      this.el.modal.querySelector('.pedestals')?.classList.add('arrive');
      this.hooks.sound('card', { vol: 0.45 });
    }, 380);
  }

  /** How much its Bound strengthens a Spirit (×1 for one no Bound strengthens). */
  private spiritBoost(id: LegendId) {
    const b = BOUND_OF.get(id);
    return b ? this.game.boundBoost(b.id) : 1;
  }

  /** Levels a row of a Spirit's ladder steps by: the Levels setting (Max: as many as souls pay for now). */
  private legendStep(id: LegendId) {
    // What its Level up button buys: the setting, or fewer when you can't pay for that many.
    const set = this.game.s.settings.legendBuy;
    return this.game.legendBuy(id, set > 0 ? set : -1).levels;
  }

  /** How many levels each Level up buys. */
  private legendBuyRow() {
    const on = this.game.s.settings.legendBuy;
    const button = (n: number, label: string) => `<button class="btn mode${on === n ? ' on' : ''}" data-legend-buy="${n}">${label}</button>`;
    return `<div class="modes lc-modes"><span>${t('ui.spirits.levels')}</span>${[1, 10, 100, 1000].map((n) => button(n, `×${fmt(n)}`)).join('')}${button(-1, t('ui.shop.max'))}</div>`;
  }

  /** One of your Spirits as a card: its figure, level, what it gives now and next, and its Level up button. */
  private legendCard(d: LegendDef) {
    if (DEMO) return '';
    const g = this.game;
    const lv = g.legendLv(d.id);
    // A Spirit one of the Bound strengthens: its Bound stands behind it, and its numbers have the boost in.
    const partner = BOUND_OF.get(d.id);
    const boost = partner ? g.boundBoost(partner.id) : 1;
    const { levels, price } = g.legendBuy(d.id, g.s.settings.legendBuy);
    const priceHtml = `<span class="lc-price">${G.soul(1.5)} ${fmt(price)}</span>`;
    const label = levels > 1 ? t('ui.lcard.levelUpCount', { count: fmtShort(levels), price: priceHtml }) : t('ui.lcard.levelUp', { price: priceHtml });
    const next = g.legendMaxed(d.id)
      ? `<span class="lc-max" data-tip="legend:${d.id}">${t('ui.lcard.max')}</span>`
      : `<span>${t('ui.lcard.next', { value: esc(boostedValue(d, lv + levels, boost)) })}</span><span class="lc-up" data-tip="legend:${d.id}" data-legend="${d.id}"><button class="btn soul" ${g.soulsFree() >= price ? '' : 'disabled'}>${label}</button></span>`;
    const backdrop = partner ? `<span class="lc-backdrop">${partnerBound(partner, PARTNER_SIZE, 200)}</span>` : '';
    const boostRow = partner ? `<div class="lc-boost">${partnerBound(partner, 22, 26)}<span>${esc(boundName(partner))} ${g.boundLv(partner.id)}</span><b>×${decimal(boost, 2)}</b>${boost > 1 ? `<s>${esc(boostedValue(d, lv, 1))}</s>` : ''}</div>` : '';
    return `<div class="lcard${partner ? ' paired' : ''}" data-card="${d.id}">${backdrop}
      <div class="lc-fig"><span class="spirit">${WISPS}</span><span class="ped-fig">${charFit(d.sprite, 88, 96)}</span><span class="ped-stone"></span></div>
      <div class="lc-nm"><b>${esc(d.name)}</b><span class="lc-lv">${t('ui.lcard.level')}<span>${fmt(lv)}</span></span></div>
      <div class="lc-val">${esc(boostedValue(d, lv, boost))}</div>
      <div class="lc-what">${legendWhat(d)}</div>${boostRow}
      <div class="lc-next">${next}</div>
    </div>`;
  }

  /** The Spirit whose own panel is open (walked up to in the Keep). */
  private legendFocus: LegendId | null = null;
  /** The Bound whose own panel is open (walked up to in the Keep). */
  private boundFocus: BoundId | null = null;

  /** A Spirit just summoned or levelled: jump its card into view, then let it flare. */
  private flareLegend(id: string, reveal = true) {
    const card = this.el.modal.querySelector<HTMLElement>(`[data-card="${id}"]`);
    if (!card) return;
    // (A new summon's card lands at the bottom: the window stays where it is, and you scroll to it if you want.)
    if (!reveal) return this.flare(card);
    const box = card.getBoundingClientRect();
    const view = this.el.modal.getBoundingClientRect();
    // Only the panel scrolls (scrollIntoView would also shift the game's own clipped layers sideways). Not smoothly:
    // a flare during a smooth scroll can leave the card painted where it was.
    if (box.top < view.top) this.el.modal.scrollTop += box.top - view.top - 12;
    else if (box.bottom > view.bottom) this.el.modal.scrollTop += box.bottom - view.bottom + 12;
    this.flare(card);
  }

  private flare(card: HTMLElement) {
    card.classList.remove('flaring');
    void card.offsetWidth;
    card.classList.add('flaring');
    const sparks = document.createElement('div');
    sparks.className = 'sparks';
    for (let k = 0; k < 14; k++) {
      const spark = document.createElement('i');
      const angle = (k / 14) * Math.PI * 2;
      spark.style.setProperty('--dx', `${Math.cos(angle) * (40 + Math.random() * 30)}px`);
      spark.style.setProperty('--dy', `${Math.sin(angle) * (40 + Math.random() * 30)}px`);
      sparks.appendChild(spark);
    }
    card.appendChild(sparks);
    setTimeout(() => sparks.remove(), 800);
  }

  /** Heartmarks: who has them, and moving them around for souls. */
  private marksHtml(): string {
    if (DEMO) return '';
    const g = this.game;
    const free = g.soulsFree();
    const total = g.marksTotal();
    const rows = COMPS.map((c, i) => {
      const n = g.s.marks[i];
      if (!n && !g.s.owned[i]) return '';
      const others = total - n > 0;
      return `<tr><th><span class="bd-comp">${charFit(c.sprite, 22)}${esc(c.name)}</span></th><td>${n ? `${G.heart(1.5)} ${n}` : ''}</td><td>${n ? `+${Math.round(n * g.markPower() * 100)}%` : ''}</td>
        <td>${n ? `<button class="btn small" data-mark-away="${i}" ${free >= MARK_REROLL ? '' : 'disabled'}>${t('ui.marks.away', { icon: G.soul(1.2), cost: MARK_REROLL })}</button>` : ''}</td>
        <td>${others ? `<button class="btn small" data-mark-here="${i}" ${free >= MARK_MOVE ? '' : 'disabled'}>${t('ui.marks.here', { icon: G.soul(1.2), cost: MARK_MOVE })}</button>` : ''}</td></tr>`;
    }).join('');
    return `<p class="muted bd-help">${t('ui.marks.help', { floor: 100, percent: Math.round(g.markPower() * 100) })}</p>
      <section class="bd wide bd-marks"><table><thead><tr><th>${t('ui.table.companion')}</th><td>${t('ui.table.marks')}</td><td>${t('ui.marks.damage')}</td><td></td><td></td></tr></thead>${rows}</table></section>`;
  }

  /** The Legend picked on the summon pedestals. */
  private legendPick: LegendId | null = null;
  /** The companion whose damage is opened up on the Companions tab. */
  private expandedComp: number | null = null;

  private troTabs(on: 'trophies' | 'cards') {
    const tab = (id: string, label: string) => `<button class="tab ${on === id ? 'on' : ''}" data-open="${id}">${label}</button>`;
    return `<nav class="tabs">${tab('trophies', `${G.trophy()} ${t('ui.trophies.title')}`)}${tab('cards', `${t('ui.cards.title')}${on !== 'cards' && this.newCardsShown.size ? `<em class="badge new">+${this.newCardsShown.size}</em>` : ''}`)}</nav>`;
  }

  /** Trading with Dan or Victor: the spares you've put down, the card you got last, and what he just said. */
  private trade: { side: string[]; got: { id: string; gold: boolean; lap: number; first: boolean } | null; line: string; reveal?: boolean } = { side: [], got: null, line: '' };
  /** A trade is playing out (your cards flying over, his card shaking and turning over). */
  private tradeBusy = false;

  private openTrade(who: Trader) {
    if (DEMO) return;
    this.trade = { side: [], got: null, line: pickLine(TRADER_LINES[who][this.tradeHand().length ? 'hello' : 'short']) };
    this.openModal(who);
  }

  private tradeNeed = (who: Trader) => (who === 'dan' ? DAN_GIVES : VICTOR_GIVES);

  /** Your plain cards, less the ones already put down, by set and then by how many. */
  private tradeHand() {
    const g = this.game;
    return g.tradeable()
      .map((c) => ({ c, n: g.plainCards(c.id) - this.trade.side.filter((id) => id === c.id).length }))
      .filter((h) => h.n > 0)
      .sort((a, b) => a.c.zone - b.c.zone || b.n - a.n);
  }

  /** What his card could be, and the chance it's one you don't have: Dan's from the sets you put down (each as likely as
   *  its share of them), Victor's from every gold card. */
  private tradeOdds(who: Trader) {
    const g = this.game;
    if (who === 'victor') {
      const pool = g.tradeable().filter((c) => c.gold);
      return { split: [] as { zone: number; share: number }[], fresh: pool.length ? pool.filter((c) => !g.hasGoldCard(c.id)).length / pool.length : 0 };
    }
    const side = this.trade.side;
    const count = new Map<number, number>();
    for (const id of side) count.set(CARD_BY_ID.get(id)!.zone, (count.get(CARD_BY_ID.get(id)!.zone) ?? 0) + 1);
    const split = [...count].map(([zone, n]) => ({ zone, share: n / side.length })).sort((a, b) => b.share - a.share);
    const fresh = split.reduce((sum, { zone, share }) => {
      const pool = g.tradeable(zone);
      return sum + (pool.length ? (share * pool.filter((c) => !g.cardKnown(c.id)).length) / pool.length : 0);
    }, 0);
    return { split, fresh };
  }

  private tradeHtml(who: Trader): string {
    if (DEMO) return '';
    const need = this.tradeNeed(who);
    const name = t(TRADER_NAME[who]);
    const { side, got, line } = this.trade;
    const face = (id: string, attrs: string, extra = '') => {
      const c = CARD_BY_ID.get(id)!;
      return `<button class="tr-card" ${attrs}>${cardFace(c, 'got', false, 40, c.laps[0])}${extra}</button>`;
    };
    const slots = Array.from({ length: need }, (_, k) => (side[k] ? face(side[k], `data-take="${side[k]}"`) : '<span class="tr-slot"></span>')).join('');
    const odds = this.tradeOdds(who);
    const setName = (zone: number) => ZONES[zone].name.replace(/^The /, '');
    const his = got
      ? `<div class="tr-got${this.trade.reveal ? ' reveal' : ''}${got.gold ? ' gold' : ''}" style="--rc:${got.gold ? CARD_FRAME.gold : CARD_FRAME[CARD_BY_ID.get(got.id)!.kind]}">
          ${this.trade.reveal ? '<i class="tr-rays"></i>' : ''}${got.gold ? GOLD_DAZZLE : ''}
          <div class="tr-flip"><div class="tr-fback">${G.heart(3)}</div><div class="tr-ffront">${cardFace(CARD_BY_ID.get(got.id)!, 'got', got.gold, 56, got.lap)}</div></div>
          ${got.first ? `<em class="tr-new">${t('ui.cards.new')}</em>` : ''}</div>`
      : `<div class="tr-back">${G.heart(3)}</div>`;
    const from = got ? '' : who === 'victor'
      ? `<p class="tr-from">${t('ui.trade.anyGold')}</p>`
      : odds.split.length ? `<ul class="tr-from">${odds.split.map(({ zone, share }) => `<li><b>${percent(share)}</b> ${esc(setName(zone))}</li>`).join('')}</ul>` : `<p class="tr-from">${t('ui.trade.fromSets')}</p>`;
    const fresh = got || (who === 'dan' && !odds.split.length) ? '' : `<p class="tr-odds">${odds.fresh ? t('ui.trade.chanceNew', { percent: percent(odds.fresh) }) : t('ui.trade.haveAll')}</p>`;
    const hand = this.tradeHand();
    const full = side.length >= need;
    // A last copy can go too: its color stays in your collection.
    const cards = hand.length
      ? hand.map((h) => face(h.c.id, `data-put="${h.c.id}"${full ? ' disabled' : ''}`, h.n > 1 ? `<i class="tr-n">×${h.n}</i>` : '')).join('')
      : `<p class="muted">${t('ui.trade.noCards')}</p>`;
    const buttons = got
      ? `<button class="btn" data-act="tradeAgain">${t('ui.trade.again')}</button><button class="btn primary" data-act="close">${t('ui.trade.done')}</button>`
      : `<button class="btn" data-act="${side.length ? 'tradeClear' : 'tradeAuto'}">${side.length ? t('ui.trade.clear') : t('ui.trade.autoFill')}</button><button class="btn primary" data-act="tradeGo" ${full ? '' : 'disabled'}>${t('ui.trade.go')}</button>`;
    return `<p class="tr-say">${esc(line)}</p>
      <div class="tr-table">
        <div class="tr-side"><h3>${t('ui.trade.yours')} <span class="muted">${side.length} / ${need}</span></h3><div class="tr-slots">${slots}</div></div>
        <span class="tr-swap">${G.swap(3)}</span>
        <div class="tr-side his"><h3>${t('ui.trade.his', { name })}</h3>${his}${from}${fresh}</div>
      </div>
      <h3>${t('ui.trade.yourCards')}</h3>
      <div class="tr-hand">${cards}</div>
      <div class="set-row tr-foot">${buttons}</div>`;
  }

  /** Put a spare down, or the most common ones until the trade is full. */
  private tradePut(who: Trader, id: string) {
    if (this.trade.side.length >= this.tradeNeed(who)) return;
    this.trade.got = null;
    this.trade.side.push(id);
    this.hooks.sound('card', { vol: 0.35, rate: 1.1 + this.trade.side.length * 0.03 });
  }

  /** The trade as a little scene: your cards fly over into his face-down card, it shakes and glows, then turns over in
   *  a burst (a gold one glittering, a new one stamped New). */
  private tradeGo(who: Trader) {
    const g = this.game;
    const modal = this.el.modal;
    const back = modal.querySelector<HTMLElement>('.tr-back');
    const cards = [...modal.querySelectorAll<HTMLElement>('.tr-slots .tr-card')];
    const got = who === 'dan' ? g.tradeWithDan(this.trade.side) : g.tradeWithVictor(this.trade.side);
    if (!got) return;
    this.hooks.save();
    const gold = got.gold;
    const reveal = () => {
      this.trade = { side: [], got, line: pickLine(TRADER_LINES[who][got.first ? 'new' : 'dupe']), reveal: true };
      this.tradeBusy = false;
      this.renderModal();
      this.hooks.sound(got.gold ? 'cardgold' : 'card', { vol: 0.9 });
      if (got.first) setTimeout(() => this.hooks.sound('jackpot', { vol: 0.45 }), 450);
      const turned = modal.querySelector<HTMLElement>('.tr-got');
      if (turned) setTimeout(() => this.flare(turned), 300);
      // (Only this once: later redraws show it face up and still.)
      setTimeout(() => (this.trade.reveal = false), 1500);
    };
    if (!back || !cards.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
    this.tradeBusy = true;
    modal.querySelector('.tr-table')?.classList.add('dealing');
    const to = back.getBoundingClientRect();
    cards.forEach((card, k) => {
      const from = card.getBoundingClientRect();
      card.style.setProperty('--dx', `${to.left + to.width / 2 - (from.left + from.width / 2)}px`);
      card.style.setProperty('--dy', `${to.top + to.height / 2 - (from.top + from.height / 2)}px`);
      card.style.setProperty('--dl', `${k * 0.07}s`);
      card.classList.add('fly');
      setTimeout(() => this.hooks.sound('card', { vol: 0.25, rate: 1.3 + k * 0.05 }), k * 70 + 250);
    });
    const flown = cards.length * 70 + 500;
    setTimeout(() => {
      back.classList.add('shake');
      if (gold) back.classList.add('gold');
      this.hooks.sound('chest', { vol: 0.45 });
    }, flown);
    setTimeout(reveal, flown + 750);
  }

  /** Every monster's card, zone by zone: a dark silhouette until the card turns up. A zone's row
   *  (and the monsters that only come on later laps) appear once you've been that deep, the goblins once you've met one. */
  private cardsHtml(): string {
    const g = this.game;
    const goblinSeen = (id: string) => (id === 'rainbow-goblin' ? g.s.rainbowSeen : g.s.raids + g.s.missed > 0);
    const seen = (c: (typeof CARDS)[number]) => g.cardKnown(c.id) || (c.kind === 'goblin' ? goblinSeen(c.id) : c.floor <= g.s.bestFloor);
    // One collection per lap you've reached, each in ordinary and gold copies.
    const lapsReached = Math.min(lapOf(g.s.bestFloor), CORRUPTION.length - 1);
    const view = Math.min(this.cardLap, lapsReached);
    const gold = this.cardGold;
    const inView = (c: (typeof CARDS)[number], lap = view) => seen(c) && (c.laps.includes(lap) || owned(c, lap)) && (!gold || c.gold);
    const owned = (c: (typeof CARDS)[number], lap = view) => g.cardFound(c.id, lap, gold);
    // Where you are: a marker on your zone's row, and a dot on the cards that can drop on this floor.
    const floor = g.s.floor;
    const lap = lapOf(floor);
    const hereLap = Math.min(lap, CORRUPTION.length - 1) === view;
    const hereZone = zoneOf(floor) % ZONES.length;
    const hereCards = new Set(hereLap ? (isBossFloor(floor) ? [bossFor(floor)] : bandFor(floor)).map((d) => d.id) : []);
    const face = (c: (typeof CARDS)[number]) => {
      const got = owned(c);
      const isNew = got && this.newCardsShown.has(`${c.id}:${view}:${gold ? 1 : 0}`);
      return `<span class="mc-cell${hereCards.has(c.id) ? ' here' : ''}${isNew ? ' new' : ''}" data-tip="card:${c.id}">${cardFace(c, got ? 'got' : 'locked', gold && got, 44, view)}</span>`;
    };
    const section = (title: string, all: typeof CARDS, here = false, zone = -1) => {
      const cards = all.filter((c) => inView(c));
      if (!cards.length) return '';
      const got = cards.filter((c) => owned(c)).length;
      const marker = here && hereLap ? ` <em class="here-mark">▸ ${t('ui.floor', { floor: fmt(floor) })}</em>` : '';
      // A finished set says what it's worth instead of its count.
      const done = zone >= 0 && g.setDone(zone, view, gold);
      const count = done ? `<span class="set-done">${t('ui.cards.setDone', { percent: Math.round((gold ? GOLD_SET_BONUS : SET_BONUS) * 100) })}</span>` : `<span class="muted">${got} / ${cards.length}</span>`;
      return `<h3${here && hereLap ? ' class="here-zone"' : ''}><span>${esc(title)}${marker}</span> ${count}</h3><div class="card-grid">${cards.map(face).join('')}</div>`;
    };
    const tally = (l: number) => {
      const cards = CARDS.filter((c) => inView(c, l));
      return `${cards.filter((c) => owned(c, l)).length}/${cards.length}`;
    };
    // New cards elsewhere, for the tabs that lead to them.
    const newIn = (l: number, inGold: boolean) => [...this.newCardsShown].filter((key) => key.endsWith(`:${l}:${inGold ? 1 : 0}`)).length;
    const newTag = (n: number) => (n ? `<em class="badge new">+${n}</em>` : '');
    const lapTab = (l: number) => {
      const c = corruptionOf(l);
      const color = `#${(l ? c.tint : 0xc9b8a0).toString(16).padStart(6, '0')}`;
      const here = l === Math.min(lap, CORRUPTION.length - 1);
      return `<button class="sub${l === view ? ' on' : ''}${here ? ' here' : ''}" data-card-lap="${l}">${here ? '<em class="sub-here"></em>' : ''}<span class="sub-dot" style="--lc:${color}"></span>${l ? c.name : t('ui.cards.plain')} <i>${tally(l)}</i>${l === view ? '' : newTag(newIn(l, gold))}</button>`;
    };
    const bar = `<nav class="subbar">${Array.from({ length: lapsReached + 1 }, (_, l) => lapTab(l)).join('')}
      <span class="sub-toggle"><button class="sub ${gold ? '' : 'on'}" data-card-gold="0">${t('ui.cards.normal')}${gold ? newTag(newIn(view, false)) : ''}</button><button class="sub gold-tab ${gold ? 'on' : ''}" data-card-gold="1">★ ${t('ui.cards.gold')}${gold ? '' : newTag(newIn(view, true))}</button></span></nav>`;
    const more = CARDS.some((c) => !seen(c)) ? `<p class="cards-more">${t('ui.cards.more')}</p>` : '';
    return bar + ZONES.map((z, i) => section(z.name, CARDS.filter((c) => c.zone === i), i === hereZone, i)).join('')
      + section(t('ui.cards.goblins'), CARDS.filter((c) => c.zone < 0)) + more;
  }

  // ---------- a card close up ----------

  /** The card popped out of the Cards panel (null: none). */
  private popCard: string | null = null;
  /** What the close-up last showed: a tick redraws it only when it changed. */
  private popKey = '';

  /** The colors of the close-up's card you've found (plain or gold, as the panel shows), in order: the ones ◀ ▶ step
   *  through, and the one on show. */
  private popLaps() {
    const g = this.game;
    const id = this.popCard!;
    const reach = Math.min(lapOf(g.s.bestFloor), CORRUPTION.length - 1);
    const laps = CARD_BY_ID.get(id)!.laps.filter((lap) => lap <= reach && g.cardFound(id, lap, this.cardGold));
    return { laps, at: laps.indexOf(Math.min(this.cardLap, reach)) };
  }

  /** A card you have, out of the panel and big, against the place it's found. */
  private openPop(id: string) {
    const cell = this.el.modal.querySelector<HTMLElement>(`.mc-cell[data-tip="card:${id}"]`);
    if (!cell?.querySelector('.mcard.got')) return;
    this.hideTip();
    hover(this.keyTip, false);
    this.keyTip = null;
    this.popCard = id;
    // The panel behind sits out: no focus, Tab, arrows or controller reach it while the card is out.
    this.el.modal.inert = true;
    const pop = document.createElement('div');
    pop.className = 'cardpop';
    pop.tabIndex = -1;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'true');
    pop.innerHTML = `<div class="cp-panel pnl"><div class="cp-stage"><div class="cp-card"></div>
        <button class="btn icon cp-turn prev" data-act="cpTurn" data-step="left" aria-label="${t('ui.cards.prev')}">${G.left()}</button>
        <button class="btn icon cp-turn next" data-act="cpTurn" data-step="right" aria-label="${t('ui.cards.next')}">${G.right()}</button></div>
      <div class="cp-info"></div><button class="btn icon cp-close" data-act="close" aria-label="${t('ui.close')}">${G.close()}</button></div>`;
    this.el.modalWrap.appendChild(pop);
    this.popKey = '';
    this.renderPop();
    pop.focus({ preventScroll: true });
    this.hooks.sound('card', { vol: 0.5 });
    // It comes up out of its place in the grid.
    const card = pop.querySelector<HTMLElement>('.cp-card')!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = cell.getBoundingClientRect();
    const to = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    card.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(0.2, 1.15, 0.4, 1)' }); // i18n-ignore
  }

  private closePop() {
    const id = this.popCard;
    this.popCard = null;
    this.el.modalWrap.querySelector('.cardpop')?.remove();
    this.el.modal.inert = false;
    // Back on the card it was opened on (or stepped to), for the arrows or a controller to go on from.
    const cell = this.el.modal.querySelector<HTMLElement>(`.mc-cell[data-tip="card:${id}"]`);
    if (!cell) return;
    cell.tabIndex = -1;
    cell.focus({ preventScroll: true });
    cell.scrollIntoView({ block: 'nearest' });
  }

  /** The card's next color you've found (`step` ±1): the panel behind turns to it too. */
  private stepPop(step: number) {
    const { laps, at } = this.popLaps();
    const lap = laps[at + step];
    if (lap === undefined) return;
    this.cardLap = lap;
    this.renderModal(true);
    this.renderPop();
    this.hooks.sound('card', { vol: 0.3, rate: 1.15, jitter: 0.1 });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.el.modalWrap.querySelector('.cp-card')?.animate([{ transform: `translateX(${step * 30}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }

  /** The close-up's card, its zone behind it and what's known of it (on a tick, only what changed). */
  private renderPop() {
    const pop = this.el.modalWrap.querySelector<HTMLElement>('.cardpop');
    const id = this.popCard;
    const atlas = uiAtlas();
    if (!pop || !id || !atlas) return;
    const g = this.game;
    const info = this.cardInfo(id);
    const { card, view, goldView, count } = info;
    const { laps, at } = this.popLaps();
    // Goblins turn up anywhere: theirs is the zone you're in.
    const room = zoneBackdrop(atlas, card.zone < 0 ? zoneOf(g.s.floor) : card.zone + view * ZONES.length);
    const face = cardFace(card, 'got', goldView, document.body.classList.contains('compact') ? 64 : 128, view);
    const notes = [
      info.common.length ? t('ui.tip.card.common', { count: info.common.length, floors: list(info.common.map((floor) => int(floor))) }) : '',
      goldView ? t('ui.tip.card.fromChampions') : '',
    ].filter(Boolean).map((line) => `<p class="cp-note">${line}</p>`).join('');
    const text = `<p class="cp-kind"><span>${t(CARD_KIND[card.kind])}</span>${goldView ? `<span class="cp-gold">★ ${t('ui.cards.gold')}</span>` : ''}<b>×${count}</b></p>
      <h2 class="cp-name">${esc(info.name)}</h2>
      <ul class="cp-where">${info.places.map((place) => `<li>${placeLine(place)}</li>`).join('')}</ul>${notes}
      <p class="cp-tally">${t(info.tally.key, { n: `<b>${fmt(info.tally.n)}</b>` })}</p>${info.first ? `<p class="cp-found">${info.first}</p>` : ''}`;
    const style = `--room:url(${room.url});--torch:${room.torch};--fog:${room.fog};--fc:${goldView ? CARD_FRAME.gold : CARD_FRAME[card.kind]}`;
    const key = face + text + style + at + laps.length;
    if (key === this.popKey) return;
    this.popKey = key;
    pop.classList.toggle('gold', goldView);
    pop.querySelector<HTMLElement>('.cp-panel')!.setAttribute('style', style);
    morph(pop.querySelector<HTMLElement>('.cp-card')!, face);
    morph(pop.querySelector<HTMLElement>('.cp-info')!, text);
    pop.querySelector<HTMLElement>('.cp-turn.prev')!.hidden = at <= 0;
    pop.querySelector<HTMLElement>('.cp-turn.next')!.hidden = at < 0 || at >= laps.length - 1;
  }

  /** Options' pages (the cursor's only for a mouse: a controller has none). */
  private settingsTabs() {
    const tabs = (['sound', 'display', ...(padFamily() ? [] : ['cursor' as const]), 'game', 'save'] as const);
    if (!tabs.some((id) => id === this.setTab)) this.setTab = 'sound';
    return `<nav class="tabs">${tabs.map((id) => `<button class="tab ${this.setTab === id ? 'on' : ''}" data-settab="${id}">${t(SETTINGS_TAB[id])}</button>`).join('')}</nav>`;
  }

  /** One setting a row: its name, and its value with arrows either side (click the row, or ◀ ▶ on a controller). */
  private settingsHtml(): string {
    const s = this.game.s.settings;
    const pick = (act: string, label: string, value: string, cls = '') => `<button class="opt ${cls}" data-act="${act}"><span>${label}</span><span class="opt-v"><i>◀</i><b>${value}</b><i>▶</i></span></button>`;
    const onOff = (act: string, on: boolean, label: string) => pick(act, label, on ? t('ui.on') : t('ui.off'), on ? '' : 'off');
    const volume = (key: 'sfxVol' | 'musicVol', label: string) => {
      const v = Math.round(s[key] * 100);
      return `<label class="opt opt-vol" tabindex="0"><span>${label}</span><span class="opt-v"><input type="range" min="0" max="100" step="5" value="${v}" data-set="${key}" tabindex="-1"><b>${v}%</b></span></label>`;
    };
    const go = (label: string, attrs: string, cls = '') => `<button class="opt opt-go ${cls}" ${attrs}><span>${label}</span><span class="opt-v"><i>▶</i></span></button>`;
    let rows = '';
    if (this.setTab === 'sound') rows = onOff('sound', !s.muted, t('ui.settings.sound')) + onOff('music', s.music, t('ui.settings.music')) + volume('sfxVol', t('ui.settings.sfxVol')) + volume('musicVol', t('ui.settings.musicVol'));
    else if (this.setTab === 'display') {
      rows = onOff('particles', s.particles, t('ui.settings.particles')) + onOff('calm', s.calm, t('ui.settings.calm')) + onOff('shake', s.shake, t('ui.settings.shake'))
        + onOff('numbers', s.numbers, t('ui.settings.numbers')) + onOff('blood', s.blood, t('ui.settings.blood')) + onOff('cinematics', s.cinematics, t('ui.settings.cinematics')) + onOff('hideUi', this.uiHidden, t('ui.keys.hide'))
        + pick('notation', t('ui.settings.notation'), fmt(1.23e15));
    } else if (this.setTab === 'cursor') {
      return `<div class="set"><h3>${t('ui.settings.cursor')} <span class="muted">${CURSORS.filter((c) => this.cursorOpen(c.id)).length} / ${CURSORS.length}</span></h3>
        <div class="cursors">${CURSORS.map((c) => {
          const open = this.cursorOpen(c.id);
          return `<button class="cur ${open ? '' : 'locked'} ${s.cursor === c.id ? 'on' : ''}" data-cursor="${c.id}" data-tip="cur:${c.id}">${spriteFit(c.sprite, 36)}${open ? '' : `<span class="cur-lock">${G.lock()}</span>`}</button>`;
        }).join('')}</div></div>`;
    } else if (this.setTab === 'game') {
      rows = `<button class="opt opt-go" data-open="language"><span>${t('system.language')}</span><span class="opt-v"><b>${nativeName(localeCode() === PSEUDO ? 'en' : localeCode())}</b><i>▶</i></span></button>`
        + go(t('ui.keys.title'), 'data-open="keys"') + (DEMO ? '' : `<a class="opt opt-go" href="${WIKI_URL}" target="_blank" rel="noopener"><span>${t('ui.settings.wiki')}</span><span class="opt-v"><i>▶</i></span></a>`)
        + (document.body.classList.contains('at-menu') ? '' : go(t('ui.mainMenu'), 'data-act="mainMenu"'))
        + `<div class="opt opt-info"><span>${t('ui.settings.version')}</span><span class="opt-v"><b>${GAME_VERSION}</b></span></div>`;
    } else {
      rows = go(t('ui.settings.export'), 'data-act="export"') + go(t('ui.settings.import'), 'data-act="import"')
        + `<textarea spellcheck="false" placeholder="${t('ui.settings.paste')}"></textarea>`
        + `<div class="opt-sep"></div>${go(this.resetArmed ? t('ui.settings.wipeSure') : t('ui.settings.wipe'), 'data-act="reset"', 'danger')}`;
    }
    return `<div class="opts">${rows}</div>`;
  }

  /** Automatic (Steam's language, else the system's), then every language in itself. */
  private languageHtml(): string {
    const chosen = chosenLanguage();
    const row = (code: string, label: string, value = '') => `<button class="opt opt-lang ${chosen === code ? 'on' : ''}" data-lang="${code}"><span>${label}</span><span class="opt-v">${value ? `<b>${value}</b>` : ''}${chosen === code ? G.check() : ''}</span></button>`;
    const languages = [...SHIPPED, ...(import.meta.env.DEV ? [PSEUDO] : [])];
    return `<div class="opts">${row('', t('system.language.auto'), nativeName(automaticLanguage()))}${languages.map((code) => row(code, code === PSEUDO ? 'Pseudo' : nativeName(code))).join('')}</div>`;
  }

  /** Options, open at one of its pages (after a reload into a new language). */
  openOptions(tab: typeof this.setTab) {
    this.setTab = tab;
    this.openModal('settings');
  }

  private statTabs(on: string) {
    const tab = (id: string, label: string) => `<button class="tab ${on === id ? 'on' : ''}" data-open="${id}">${label}</button>`;
    return `<nav class="tabs">${tab('stats', t('ui.stats.tab.bonuses'))}${tab('party', t('ui.stats.tab.party'))}${tab('records', t('ui.stats.tab.records'))}${DEMO ? '' : tab('ascents', t('ui.stats.tab.ascents'))}</nav>`;
  }

  /** This run, then every ascent so far: its run time, the deepest floor reached and the souls it paid. */
  private ascentsHtml(): string {
    if (DEMO) return '';
    const g = this.game;
    const list = g.s.ascents;
    const clock = (t: number) => [Math.floor(t / 3600), Math.floor((t % 3600) / 60), Math.floor(t % 60)].map((n, i) => (i ? String(n).padStart(2, '0') : String(n))).join(':');
    let ascent = 0;
    const rows = list.map((a) => a.awakening
      ? `<tr class="asc-awaken"><th>${t('ui.awakening', { n: a.awakening })}</th><td>${clock(a.time)}</td><td>${fmt(a.floor)}</td><td>${boundGlyph(1.2)} ${fmt(a.bound ?? 0)}</td></tr>`
      : `<tr><th>${++ascent}</th><td>${clock(a.time)}</td><td>${fmt(a.floor)}</td><td>${G.soul(1.2)} ${fmt(a.souls)}</td></tr>`).reverse().join('');
    const now = `<tr class="asc-now"><th>${ascent + 1} <small>${t('ui.ascents.now')}</small></th><td>${clock(g.s.runTime)}</td><td>${fmt(g.s.maxFloor)}</td><td>${G.soul(1.2)} ${fmt(g.pendingSouls())}</td></tr>`;
    const total = `<tr class="asc-total"><th>${t('ui.ascents.total')}</th><td>${clock(g.s.playTime)}</td><td></td><td></td></tr>`;
    return `<section class="bd wide bd-ascents"><table><thead><tr><th>${t('ui.ascents.ascent')}</th><td>${t('ui.ascents.time')}</td><td>${t('ui.ascents.deepest')}</td><td>${t('ui.ascents.souls')}</td></tr></thead>${total}${now}${rows}</table></section>`;
  }

  /** Every headline number, each as what it starts from and what changes it, multipliers biggest first. */
  private bonusHtml(): string {
    const g = this.game;
    const b = g.breakdown();
    const p = b.parts;
    const x = (v: number | Decimal) => (new Decimal(v).gte(1000) ? `×${fmt(v)}` : `×${decimal(new Decimal(v).toNumber(), 2)}`);
    const pc = (v: number) => percent(v, 1, 0);
    const seconds = (s: number) => t('ui.seconds', { seconds: s });
    type Row = { label: string; value: string; detail?: string };
    type Block = { title?: string; rows: Row[]; total?: string };
    type Stat = { label: string; value: string; unit?: string; blocks: Block[] };
    type Mult = { label: string; mult: number | Decimal; detail?: string };
    /** Multipliers that do something, biggest first. */
    const times = (mults: Mult[]): Row[] => mults
      .filter((m) => !new Decimal(m.mult).eq(1))
      .sort((m1, m2) => new Decimal(m2.mult).cmp(m1.mult))
      .map((m) => ({ label: m.label, value: x(m.mult), detail: m.detail }));
    // Spirits in soul purple and the Bound in the Heart's red, underlined, each with its own tooltip.
    const spiritName = (id: LegendId) => `<span class="spirit-u" data-tip="legend:${id}">${esc(LEGEND_BY_ID.get(id)!.name)}</span>`;
    const boundLabel = (id: BoundId) => `<span class="bound-u" data-tip="bound:${id}">${esc(boundName(BOUND.find((bound) => bound.id === id)!))}</span>`;
    const spirit = (id: LegendId, mult: number): Mult => ({ label: spiritName(id), mult, detail: t('ui.tip.level', { level: g.legendLv(id) }) });
    const buffNames = (k: 'dps' | 'click' | 'gold', skip = '') => g.s.buffs.filter((u) => u[k] > 1 && u.id !== skip).map((u) => buffName(u)).join(', ');

    const allDamage: Mult[] = [
      ...(DEMO ? [] : [{ label: t('ui.stats.souls'), mult: p.souls, detail: t('ui.stats.keptCount', { souls: fmt(g.soulsFree()) }) }]),
      { label: t('ui.stats.sets'), mult: p.cards, detail: [fmt(g.setsDone(false)), ...(g.setsDone(true) ? [t('ui.stats.goldCount', { gold: g.setsDone(true) })] : [])].join(' · ') },
      { label: t('ui.stats.trophies'), mult: p.trophies, detail: fmt(g.s.trophies.length) },
      ...(DEMO || !g.s.awakens ? [] : [{ label: boundLabel('ogre'), mult: p.ogre, detail: t('ui.tip.level', { level: g.boundLv('ogre') }) }]),
    ];
    const rampageMult = g.s.buffs.find((u) => u.id === 'fever')?.dps ?? 1;
    const companions = b.baseComp.reduce((sum, v) => sum.plus(v), new Decimal(0));
    // The same all-damage multiplier the Companions tab shows.
    const allDamageMult = b.all.times(p.party);
    const party: Stat = { label: t('ui.stats.partyDamage'), value: fmt(g.dpsTotal()), unit: t('ui.stats.perSec'), blocks: [{ title: t('ui.party.allDamage'), total: x(allDamageMult), rows: times([
      ...allDamage,
      { label: t('ui.stats.partyUpgrades'), mult: p.party * p.upgrades },
    ]) }, { rows: [
      { label: t('ui.stats.companions'), value: fmt(companions) },
      { label: t('ui.party.allDamage'), value: x(allDamageMult) },
      ...times([
        ...(DEMO ? [] : [spirit('sleeper', g.sleeperMult()), spirit('unbroken', g.unbrokenMult())]),
        { label: t('game.buff.fever'), mult: rampageMult },
        { label: t('ui.stats.buffs'), mult: b.buffDps / rampageMult, detail: buffNames('dps', 'fever') },
      ]),
    ], total: fmt(g.dps()) }, ...(g.autoRate() > 0 ? [{ total: fmt(g.dpsTotal()), rows: [
      { label: t('ui.stats.partyDamage'), value: fmt(g.dps()) },
      { label: ABILITY_BY_ID.get('blade')!.name, value: `+${fmt(g.dpsTotal().minus(g.dps()))}`, detail: t('ui.perSecond', { rate: decimal(g.autoRate(), 1) }) },
    ] }] : [])] };

    const attack: Stat = { label: t('ui.stats.attackDamage'), value: fmt(g.clickDamage()), unit: t('ui.stats.perAttack'), blocks: [{ rows: [
      { label: t('ui.stats.ownDamage'), value: fmt(b.all.times(p.blades)) },
      { label: t('ui.stats.share'), value: `+${fmt(g.baseDps().times(p.clickDps))}`, detail: pc(p.clickDps) },
      ...times([
        ...(DEMO ? [] : [spirit('fist', 1 + 0.1 * g.legendLv('fist')), spirit('unbroken', g.unbrokenMult())]),
        { label: t('ui.stats.buffs'), mult: b.buffClick, detail: buffNames('click') },
      ]),
    ], total: fmt(g.clickDamage()) }] };

    const critOn = g.abilityUnlocked('crit');
    // What is left after base and upgrades, less float dust (an unowned Needle came out as +0%).
    const needle = g.legendLv('needle') ? Math.max(0, b.crit - p.critBase - p.critUpg) : 0;
    const critBuffs = g.critChance() - Math.min(1, b.crit) > 0.0005 ? g.critChance() - Math.min(1, b.crit) : 0;
    const crit: Stat = { label: t('ui.stats.crits'), value: critOn ? pc(g.critChance()) : '—', unit: critOn ? x(g.critMult()) : '', blocks: critOn ? [
      { title: t('ui.stats.critChance'), total: pc(g.critChance()), rows: [
        { label: t('ui.stats.base'), value: pc(p.critBase) },
        ...(p.critUpg ? [{ label: t('ui.stats.compUpgrades'), value: `+${pc(p.critUpg)}` }] : []),
        ...(needle ? [{ label: spiritName('needle'), value: `+${pc(needle)}`, detail: t('ui.tip.level', { level: g.legendLv('needle') }) }] : []),
        ...(critBuffs ? [{ label: t('ui.stats.buffs'), value: `+${pc(critBuffs)}` }] : []),
      ] },
      { title: t('ui.stats.critDamage'), total: x(g.critMult()), rows: [
        { label: t('ui.stats.base'), value: x(p.critMultBase) },
        ...(p.critMultUpg ? [{ label: t('ui.stats.compUpgrades'), value: `+${decimal(p.critMultUpg, 2)}` }] : []),
        ...times([
          ...(DEMO ? [] : [spirit('breaker', 1 + 0.15 * g.legendLv('breaker'))]),
          { label: t('ui.stats.buffs'), mult: g.critMult() / b.critMult },
        ]),
      ] },
      ...(g.cleave() ? [{ rows: [{ label: t('ui.stats.cleave'), value: pc(g.cleave()) }] }] : []),
    ] : [{ rows: [{ label: this.unlockedBy('crit'), value: '' }] }] };

    const gold: Stat = { label: t('ui.stats.gold'), value: x(g.goldMult()), blocks: [{ total: x(g.goldMult()), rows: times([
      { label: t('ui.stats.compUpgrades'), mult: p.goldUpg },
      ...(DEMO ? [] : [spirit('hoard', 1 + 0.05 * g.legendLv('hoard')), spirit('patient', g.idle() ? 1 + 0.5 * g.legendLv('patient') : 1)]),
      { label: t('ui.stats.buffs'), mult: b.buffGold, detail: buffNames('gold') },
    ]) }] };

    const baseTime = 30;
    const hourglass = Math.round(g.bossTimeBonus());
    const wither = 1 - g.witherMult();
    const bosses: Stat = { label: t('ui.stats.bosses'), value: seconds(baseTime + hourglass), blocks: [
      { title: t('ui.stats.timer'), total: seconds(baseTime + hourglass), rows: [
        { label: t('ui.stats.base'), value: seconds(baseTime) },
        ...(hourglass ? [{ label: spiritName('hourglass'), value: `+${seconds(hourglass)}`, detail: t('ui.tip.level', { level: g.legendLv('hourglass') }) }] : []),
      ] },
      { rows: [
        ...times([{ label: t('ui.stats.bossDamage'), mult: p.boss }]),
        ...(wither > 0 ? [{ label: t('ui.stats.bossHealth'), value: `−${pc(wither)}`, detail: spiritName('wither') }] : []),
        { label: t('ui.stats.armored'), value: pc(g.armor()) },
        { label: t('ui.stats.regen'), value: t('ui.perSecond', { rate: pc(g.regen()) }) },
      ] },
    ] };

    const souls: Stat = { label: t('ui.stats.souls'), value: fmt(g.s.souls), blocks: [{ rows: [
      { label: t('ui.stats.unspent'), value: fmt(g.soulsFree()) },
      { label: t('ui.stats.ascentPays'), value: `+${fmt(g.pendingSouls())}` },
      ...(!DEMO && g.s.awakens ? [
        { label: t('ui.stats.champSouls'), value: x(g.champSoulMult(g.s.maxFloor)) },
        { label: t('ui.stats.boundSouls'), value: fmt(g.s.boundEarned) },
      ] : []),
    ] }] };

    const row = (r: Row) => `<li><span>${r.label}${r.detail ? `<small>${r.detail}</small>` : ''}</span><b>${r.value}</b></li>`;
    const block = (bl: Block) => `${bl.title ? `<h4>${bl.title}</h4>` : ''}<ul>${bl.rows.map(row).join('')}${bl.total && bl.rows.length > 1 ? `<li class="sx-total"><span></span><b>${bl.total}</b></li>` : ''}</ul>`;
    const section = (stat: Stat) => `<section class="sx-stat"><h3><span>${stat.label}</span><b>${stat.value}${stat.unit ? `<small>${stat.unit}</small>` : ''}</b></h3>${stat.blocks.map(block).join('')}</section>`;
    return `<div class="sx-view">${[party, attack, crit, gold, bosses, ...(DEMO ? [] : [souls])].map(section).join('')}</div>`;
  }

  private partyHtml(): string {
    const g = this.game;
    const b = g.breakdown();
    // Everyone counted as if home, so a hunter's row shows what the party is missing while they're away.
    const total = g.homeDps();
    const x = (v: number | Decimal) => (new Decimal(v).gte(1000) ? `×${fmt(v)}` : `×${decimal(new Decimal(v).toNumber(), 2)}`);
    const allDamage = x(b.all.times(b.parts.party));
    /** What this companion's damage multiplies out from. */
    const calc = (i: number) => {
      const level = g.s.owned[i];
      const parts: [string, string][] = [
        [t('ui.party.level'), String(level)],
        [t('ui.party.base'), fmt(COMPS[i].dps)],
        [t('ui.party.milestones'), x(levelMult(level))],
        [t('ui.party.upgrades'), x(b.parts.tier[i])],
        ...(!DEMO && g.s.marks[i] ? [[t('ui.awaken.marks'), x(1 + g.markPower() * g.s.marks[i])] as [string, string]] : []),
        [t('ui.party.allDamage'), allDamage],
      ];
      return `<tr class="bd-calc"><td colspan="4"><dl>${parts.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></td></tr>`;
    };
    const rows = COMPS.map((comp, i) => {
      if (!g.s.owned[i]) return '';
      const share = total.gt(0) ? g.compDpsHome(i).div(total).toNumber() : 0;
      const open = this.expandedComp === i;
      return `<tr class="bd-row${open ? ' open' : ''}${g.away(i) ? ' off' : ''}" data-act="compCalc" data-calc="${i}"><th><span class="bd-comp">${charFit(comp.sprite, 22)}${esc(comp.name)}</span></th><td>${g.s.owned[i]}</td><td>${fmt(g.compDpsHome(i))}</td><td>${share > 0 && share < 0.001 ? '<0.1%' : `${fixed(share * 100, 1)}%`}</td></tr>${open ? calc(i) : ''}`;
    }).join('');
    return `<section class="bd wide bd-party"><table><thead><tr><th>${t('ui.table.companion')}</th><td>${t('ui.party.level')}</td><td>${t('ui.party.damage')}</td><td>${t('ui.party.share')}</td></tr></thead>${rows || `<tr><th>${t('ui.party.nobody')}</th></tr>`}</table></section>`;
  }

  private recordsHtml(): string {
    const g = this.game;
    const s = g.s;
    const rows: [UiKey, string, boolean?][] = [
      ['ui.records.floor', t('ui.records.floorValue', { floor: fmt(s.floor), deepest: fmt(s.maxFloor) })], ['ui.records.deepestEver', fmt(Math.max(s.bestFloor, s.maxFloor))], ['ui.records.bestCleared', fmt(s.bestCleared)], ['ui.records.killRate', fixed(g.killRate, 1)],
      ['ui.records.runGold', fmt(s.runGold)], ['ui.records.totalGold', fmt(s.totalGold)], ['ui.records.kills', fmt(s.kills)], ['ui.records.bosses', fmt(s.bosses)],
      ['ui.records.attacks', fmt(s.clicks)], ['ui.records.crits', fmt(s.crits)], ['ui.records.goblins', fmt(s.raids)], ['ui.records.rainbowGoblins', fmt(s.rainbows), true], ['ui.records.goblinsMissed', fmt(s.missed), true], ['ui.records.vaults', fmt(s.vaults)], ['ui.records.rampages', fmt(s.fevers)], ['ui.records.clutches', fmt(s.clutches)], ['ui.records.champions', fmt(s.champions)],
      ...(DEMO ? [] : [['ui.records.ascents', fmt(s.descents)], ['ui.records.awakenings', fmt(s.awakens)], ['ui.records.boundEarned', fmt(s.boundEarned)]] as [UiKey, string][]), ['ui.records.trophies', `${s.trophies.length} / ${shownTrophies(g).length}`], ['ui.records.cards', fmt(g.cardsFound())],
      ...(DEMO ? [] : [['ui.records.tripsSent', fmt(s.tripsSent)], ['ui.records.kills', fmt(s.tripKills), true], ['ui.records.cards', fmt(s.tripCards), true], ['ui.records.trades', fmt(s.trades)], ['ui.records.pets', fmt(s.pets)]] as [UiKey, string, boolean?][]),
      ['ui.records.runTime', duration(s.runTime)], ['ui.records.active', duration(s.runActive), true], ['ui.records.idle', duration(Math.max(0, s.runTime - s.runActive)), true],
      ...(s.candleTime ? [['ui.records.candles', duration(s.runCandleTime), true]] as [UiKey, string, boolean][] : []),
      ['ui.records.playTime', duration(s.playTime)], ['ui.records.active', duration(s.activeTime), true], ['ui.records.idle', duration(Math.max(0, s.playTime - s.activeTime)), true],
      ...(s.candleTime ? [['ui.records.candles', duration(s.candleTime), true]] as [UiKey, string, boolean][] : []),
    ];
    return `<dl class="stats">${rows.map(([label, v, sub]) => `<div${sub ? ' class="rec-sub"' : ''}><dt>${t(label)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  private tabs(on: 'abyss' | 'marks') {
    if (DEMO) return '';
    const g = this.game;
    if (!g.marksTotal()) return '';
    return `<nav class="tabs">
      <button class="tab ${on === 'abyss' ? 'on' : ''}" data-open="abyss">${t('ui.spirits.title')}</button>
      ${g.marksTotal() ? `<button class="tab ${on === 'marks' ? 'on' : ''}" data-open="marks">${G.heart()} ${t('ui.marks.tab', { n: g.marksTotal() })}</button>` : ''}
    </nav>`;
  }

  /** The floor picked for each companion in the Expeditions panel (until sent; otherwise its suggestion). */
  private tripPick: Record<number, number> = {};
  /** Companions ticked to go together, and the floor picked for them (until sent; otherwise the lowest of their
   *  suggestions). */
  private tripChosen = new Set<number>();
  /** The last companion clicked in that list, where a shift-click's range starts. */
  private tripAnchor: number | null = null;
  /** Whether the click being handled had Shift held. */
  private shiftClick = false;
  private tripAllPick: number | null = null;

  /** Hunters ticked to be called home together, and the last one clicked (a shift-click's range starts there). */
  private homeChosen = new Set<number>();
  private homeAnchor: number | null = null;

  /** Call a hunter home, its floor back in its box for the next time it's sent. */
  private callHunterHome(i: number) {
    const floor = this.game.s.expeditions.find((e) => e.comp === i)?.floor;
    if (!this.game.callHome(i)) return false;
    if (floor !== undefined) this.tripPick[i] = floor;
    this.homeChosen.delete(i);
    return true;
  }

  /** Places left under the limit on hunters out at once. */
  private tripRoom() {
    return Math.max(0, this.game.tripCap() - this.game.s.expeditions.length);
  }

  /** The ticked companions who could still be sent. */
  private chosenHunters() {
    return [...this.tripChosen].filter((i) => this.game.canSend(i)).sort((a, b) => a - b);
  }

  private tripAllFloor() {
    return Math.min(this.game.s.maxFloor, ...this.chosenHunters().map((i) => this.tripPick[i] ?? this.game.tripFloor(i)));
  }

  private tripsHtml(): string {
    if (DEMO) return '';
    const g = this.game;
    const rows = COMPS.map((c, i) => {
      const trip = g.s.expeditions.find((e) => e.comp === i);
      if (trip) {
        const left = TRIP_HOURS * 3600 - g.tripSeconds(trip);
        const time = trip.pausedAt !== undefined ? t('ui.trips.withYou') : t('ui.trips.left', { time: duration(Math.max(0, left)) });
        const picked = this.homeChosen.has(i);
        return `<div class="trip away${picked ? ' chosen' : ''}" data-hunter="${i}" data-act="tripChooseAway" role="button" aria-pressed="${picked}"><span class="trip-ico">${charFit(c.sprite, 34)}</span>
          <span class="trip-mid"><b>${esc(c.name)}</b><small class="trip-stats"><span>${t('ui.floor', { floor: fmt(trip.floor) })}</span><span>${t('ui.trips.kills', { count: g.tripKills(trip), n: fmt(g.tripKills(trip)) })}</span><span>${t('ui.trips.cards', { count: trip.found?.length ?? 0, n: fmt(trip.found?.length ?? 0) })}</span><span>${time}</span></small></span>
          <button class="btn small" data-act="tripHome">${t('ui.trips.callHome')}</button></div>`;
      }
      if (g.s.owned[i] < EXPEDITION_LEVEL) return '';
      const floor = Math.min(g.s.maxFloor, this.tripPick[i] ?? g.tripFloor(i));
      const chosen = this.tripChosen.has(i);
      // (Every place under the limit taken by those picked, or by those out: no more can be picked.)
      const noRoom = !chosen && this.chosenHunters().length >= this.tripRoom();
      return `<div class="trip trip-idle${chosen ? ' chosen' : ''}${noRoom ? ' no-room' : ''}" data-hunter="${i}" data-act="tripChoose" role="button" aria-pressed="${chosen}"><span class="trip-ico">${charFit(c.sprite, 34)}</span>
        <span class="trip-mid"><b>${esc(c.name)} <small>${t('ui.party.lv', { level: g.s.owned[i] })}</small></b></span>
        <label class="trip-floor">${t('ui.trips.floor')} <input type="number" id="trip-floor-${i}" min="1" max="${g.s.maxFloor}" value="${floor}" data-trip="${i}"></label>
        <button class="btn small primary" data-act="tripGo" ${g.tripsFull() ? 'disabled' : ''}>${t('ui.trips.send')}</button></div>`;
    }).join('');
    return `<div class="trips">${rows || `<p class="muted">${t('ui.trips.none', { level: EXPEDITION_LEVEL })}</p>`}</div>`;
  }

  /** The bar under the Expeditions title: everyone picked, their floor and Send (or Pick all), and Call all home. */
  /** The candle picked in the Satchel, and how many to burn at once. */
  private candlePick: { size: number; count: number; devMinutes?: number } | null = null;

  private candleName(size: number) {
    return t('ui.satchel.candle', { hours: CANDLE_HOURS[size] });
  }

  /** A stack of candles in a Satchel cell: the candle (its flame flickering, out of step with its neighbors), its hours
   *  in its rarity's color, and how many. */
  private candleStackHtml(size: number, n: number, tag: 'button' | 'span', attrs: string, { on = false, style = '' } = {}) {
    const look = candleColors(false, size);
    const flickerDelay = -((size * 7) % 9) * 0.1;
    return `<${tag} class="sat-cell item${on ? ' on' : ''}" ${attrs} data-tip="candle:${size}" style="--light:${look.light};--rarity:${candleRarity(size)};--flick:${flickerDelay.toFixed(1)}s;${style}">${candle(3, false, size, true)}<i class="sat-h">${t('ui.satchel.hours', { n: CANDLE_HOURS[size] })}</i>${n > 1 ? `<i class="sat-n">${fmt(n)}</i>` : ''}</${tag}>`;
  }

  /** The Satchel as an inventory grid: a stack per candle size you hold, the rest of the
   *  cells empty. Pick a stack to burn it (or several of it at once). */
  private satchelHtml(): string {
    const g = this.game;
    const pick = this.candlePick;
    const cell = (key: string, at: number) => {
      if (!key) return `<span class="sat-cell" data-cell="${at}"></span>`;
      const size = parseInt(key, 10);
      const on = pick?.size === size;
      return this.candleStackHtml(size, g.s.candles[size], 'button', `draggable="true" data-cell="${at}" data-act="candlePick" data-size="${size}"`, { on });
    };
    const cells = g.satchelLayout(SATCHEL_CELLS, SATCHEL_ROW).map(cell).join('');
    const held = pick ? g.s.candles[pick.size] : 0;
    // (A candle can run out from under the pick: burned, or a fresh save.)
    if (pick && !held) this.candlePick = null;
    const bar = !pick || !held ? ''
      : g.inVault() ? `<div class="sat-bar"><p class="muted">${t('ui.satchel.inVault')}</p></div>`
        : `<div class="sat-bar"><b>${candle(2, false, pick.size, true)}${this.candleName(pick.size)}</b>
          <span class="sat-count"><button class="btn icon sm" data-act="candleCount" data-step="-1" ${pick.count > 1 ? '' : 'disabled'} aria-label="−">−</button><b>${fmt(pick.count)}</b><button class="btn icon sm" data-act="candleCount" data-step="1" ${pick.count < held ? '' : 'disabled'} aria-label="+">+</button></span>
          <button class="btn primary" data-act="candleBurn">${t('ui.satchel.burn')}</button></div>`;
    return `<div class="satchel"><div class="sat-grid">${cells}</div>${bar}</div>`;
  }

  /** Testing only (the ?quick candle buttons, local only): burn a candle of any length in minutes, none used up. */
  devBurn(minutes: number) {
    if (!import.meta.env.DEV || this.burning) return;
    this.closeModal();
    this.candlePick = { size: 0, count: 1, devMinutes: minutes };
    this.burnCandle();
  }

  /** A candle burning down while its time passes: the dungeon waits (main checks this), then what it brought. */
  burning = false;
  private burnDone: (() => void) | null = null;

  /** Burn the picked candles: the time passes at once, one candle melts down on screen however many went, then what it
   *  brought, as after time away. */
  private burnCandle() {
    const pick = this.candlePick;
    if (!pick) return;
    const zoneHere = zoneOf(this.game.s.floor);
    const where = { tiles: floorTilesFor(zoneHere), tint: floorTintFor(zoneHere) };
    const o = this.game.burnCandle(pick.size, pick.count, pick.devMinutes && pick.devMinutes * 60);
    if (!o) return;
    this.candlePick = null;
    this.burning = true;
    // What the burn fought through isn't played out: only the gold banked lands, and the room is rebuilt where it ended.
    const banked = this.game.events.filter((ev) => ev.t === 'bank');
    this.game.events.length = 0;
    for (const ev of banked) this.handle(ev);
    this.scene.cutCinematic();
    this.pendingZone = 0;
    this.scene.rebuild(this.game);
    this.rowCache.fill('');
    this.hooks.save();
    const name = pick.devMinutes ? `${pick.devMinutes}-minute candle` // i18n-ignore (dev only)
      : `${pick.count > 1 ? `${fmt(pick.count)} × ` : ''}${this.candleName(pick.size)}`;
    this.modal = 'burning';
    this.modalBack = null;
    this.el.modalWrap.hidden = false;
    this.el.modal.className = 'modal m-burning';
    this.el.modal.innerHTML = `<div class="burn"><canvas class="burn-scene"></canvas>
      </div>`;
    this.hooks.sound('descend', { vol: 0.5 });
    const burn = playBurn(this.el.modal.querySelector<HTMLCanvasElement>('.burn-scene')!, where, pick.size, () => this.burnDone?.());
    this.burnDone = () => {
      burn.stop();
      this.burnDone = null;
      this.burning = false;
      this.showOffline(o, `${candle(2, false, pick.size)}${esc(name)}`);
    };
  }

  private tripsBar(): string {
    const g = this.game;
    const chosen = this.chosenHunters();
    const waiting = COMPS.filter((_, i) => g.canSend(i)).length;
    const pick = chosen.length
      ? `<b>${t('ui.trips.chosen')} <small${chosen.length >= this.tripRoom() ? ' class="full"' : ''}>${fmt(chosen.length)} / ${fmt(this.tripRoom())}</small></b><button class="btn small" data-act="tripClear">${t('ui.trips.clear')}</button>
        <label class="trip-floor">${t('ui.trips.floor')} <input type="number" id="trip-floor-all" min="1" max="${g.s.maxFloor}" value="${Math.min(g.s.maxFloor, this.tripAllPick ?? this.tripAllFloor())}" data-trip="all"></label>
        <button class="btn small primary" data-act="tripChosen" ${g.tripsFull() ? 'disabled' : ''}>${t('ui.trips.send')}</button>`
      : waiting > 1 ? `<button class="btn small" data-act="tripPickAll">${t('ui.trips.pickAll')}</button>` : '';
    const calling = [...this.homeChosen].filter((i) => g.s.expeditions.some((e) => e.comp === i));
    const home = calling.length
      ? `<b>${t('ui.trips.chosen')} <small>${fmt(calling.length)}</small></b><button class="btn small" data-act="tripHomeClear">${t('ui.trips.clear')}</button>
        <button class="btn small primary trip-home-all" data-act="tripHomeChosen">${t('ui.trips.callHome')}</button>`
      : g.s.expeditions.length > 1 ? `<button class="btn small trip-home-all" data-act="tripHomeAll">${t('ui.trips.callAllHome')}</button>` : '';
    return pick || home ? `<div class="trip-bar${chosen.length || calling.length ? ' on' : ''}">${pick}${home}</div>` : '';
  }

  private heartHtml(): string {
    if (DEMO) return '';
    const g = this.game;
    const cycle = g.cycleSouls();
    let bar = '';
    if (g.canAwaken()) {
      const pay = `<div class="as-gain">${boundGlyph(3.6)}<b>+${fmt(g.pendingBound())}</b><span>${t('ui.awaken.boundSouls')}</span></div>`;
      bar = `${pay}<div class="as-go"><button class="btn primary" data-act="awaken">${t('ui.awaken.go')}</button></div>`;
    // After the first awakening floor 300 comes easily: the souls for the next bound soul are what's far off.
    } else if (Math.max(g.s.cycleBest, g.s.maxFloor) < TUNE.awakenFloor && (!g.s.awakens || cycle >= g.nextBoundAt())) {
      const best = Math.max(g.s.cycleBest, g.s.maxFloor);
      bar = `<div class="as-go locked"><p>${t('ui.heart.deepest', { floor: fmt(best), target: fmt(TUNE.awakenFloor) })}</p><div class="bar heart-bar"><i style="width:${Math.min(100, (best / TUNE.awakenFloor) * 100)}%"></i></div></div>`;
    }
    // Before the first awakening the Bound wait as shadows, as the Spirits do before the first ascent.
    if (!g.s.awakens) {
      const shades = BOUND.map((b) => `<span class="bshade">${silhouette(ZONES[b.zone].boss.sprite, 56, '#0b0710')}</span>`).join('');
      return `<div class="ascend heart-box">${bar}</div><div class="bshades">${shades}</div><p class="bshades-note">${t('ui.heart.await')}</p>`;
    }
    return `${bar ? `<div class="ascend heart-box">${bar}</div>` : ''}
      <div class="lc-head"><h3>${t('ui.heart.bound')}</h3></div>
      <div class="lcards">${BOUND.map((b) => this.boundCard(b)).join('')}</div>`;
  }

  /** One of the Bound as a card: its figure, level, what it gives now and next, and its Level up button. */
  private boundCard(b: BoundDef) {
    if (DEMO) return '';
    const g = this.game;
    const lv = g.boundLv(b.id);
    const cost = g.boundPrice(b.id);
    const next = g.boundMaxed(b.id)
      ? `<span class="lc-max" data-tip="bound:${b.id}">${t('ui.lcard.max')}</span>`
      : `${lv ? `<span>${t('ui.lcard.next', { value: esc(b.value(lv + 1)) })}</span>` : ''}<span class="lc-up" data-tip="bound:${b.id}" data-bound="${b.id}"><button class="btn bound" ${g.boundFree() >= cost ? '' : 'disabled'}>${t('ui.lcard.levelUp', { price: `${boundGlyph(1.5)} ${fmt(cost)}` })}</button></span>`;
    // One that strengthens a Spirit: the Spirit stands behind it, and what it does to it is spelled out.
    const spirit = b.spirit ? LEGEND_BY_ID.get(b.spirit)! : undefined;
    const backdrop = spirit ? `<span class="lc-backdrop">${partnerSpirit(spirit, PARTNER_SIZE)}</span>` : '';
    const slv = spirit ? Math.max(1, g.legendLv(spirit.id)) : 0;
    const boostRow = spirit ? `<div class="lc-boost soul">${partnerSpirit(spirit, 22)}<span>${esc(spirit.name)}</span><s>${esc(boostedValue(spirit, slv, 1))}</s><b>→ ${esc(boostedValue(spirit, slv, boundBoostAt(Math.max(1, lv))))}</b></div>` : '';
    return `<div class="lcard bcard${lv ? '' : ' unbought'}${spirit ? ' paired' : ''}" data-card="${b.id}">${backdrop}
      <div class="lc-fig"><span class="bsparks">${WISPS}</span><span class="ped-fig">${bossFig(b, 80, 96)}</span><span class="ped-stone"></span></div>
      <div class="lc-nm"><b>${esc(boundName(b))}</b><span class="lc-lv">${t('ui.lcard.level')}<span>${lv}</span></span></div>
      <div class="lc-val">${esc(b.value(Math.max(1, lv)))}</div>
      <div class="lc-what">${boundWhat(b)}</div>${boostRow}
      <div class="lc-next">${next}</div>
    </div>`;
  }

  /** Cards picked up and waiting their turn to be shown (they're shown one at a time). */
  private cardQueue: Extract<Drop, { t: 'card' }>[] = [];
  /** Cards dropped in play and not yet shown, and the card trophies waiting on them. */
  private cardsComing = 0;
  private heldTrophies: string[] = [];
  private heldTimer = 0;

  private trophyToast(id: string) {
    const trophy = TROPHIES.find((x) => x.id === id)!;
    this.hooks.sound('drop2', { vol: 0.55 });
    this.toast(t('ui.toast.trophy', { name: esc(trophy.name), desc: esc(trophy.desc) }), trophy.icon.sprite, 'trophy');
    const cur = CURSORS.find((c) => c.trophy === id);
    if (cur) this.toast(t('ui.toast.cursor', { name: esc(cur.name) }), cur.sprite, 'trophy');
  }

  private releaseTrophies() {
    clearTimeout(this.heldTimer);
    this.cardsComing = 0;
    for (const id of this.heldTrophies.splice(0)) this.trophyToast(id);
  }

  private showCard(ev: Extract<Drop, { t: 'card' }>) {
    this.cardQueue.push(ev);
    if (this.cardQueue.length === 1) this.revealCard();
  }

  /** The card turns up big over the room face-down and flips over in a burst of light; clicked, it flies into the
   *  Collection button. */
  private revealCard() {
    const ev = this.cardQueue[0];
    // (The Keep's labels step aside while a card waits: they'd show through its words.)
    document.body.classList.toggle('card-up', !!ev);
    if (!ev) return;
    const d = CARD_BY_ID.get(ev.id)!;
    const el = document.createElement('div');
    el.className = `card-reveal${ev.gold ? ' gold' : ''}${ev.newColor || ev.gold ? '' : ' dupe'}`;
    el.style.setProperty('--rc', ev.gold ? CARD_FRAME.gold : CARD_FRAME[d.kind]);
    // (Up in the Keep the dungeon isn't drawn, so its middle isn't anywhere: the field's middle stands in.)
    const mid = this.game.s.inKeep ? { x: this.field.w / 2, y: this.field.h * 0.45 } : this.scene.centerScreen();
    el.style.left = `${mid.x}px`;
    el.style.top = `${mid.y}px`;
    const dock = this.el.cardBadge.parentElement!;
    const to = dock.getBoundingClientRect();
    el.style.setProperty('--tx', `${to.left + to.width / 2 - mid.x}px`);
    el.style.setProperty('--ty', `${to.top + to.height / 2 - mid.y}px`);
    const head = t(ev.gold ? (ev.newColor ? 'ui.reveal.newGold' : 'ui.reveal.gold') : ev.newColor ? 'ui.reveal.new' : 'ui.reveal.card');
    const line = ev.first ? `<em>${t(d.kind === 'goblin' ? 'ui.card.foundCatch' : 'ui.card.foundKill', { n: fmt(ev.kill) })}</em>` : '';
    el.innerHTML = `<i class="cr-rays"></i>
      <div class="cr-card">${ev.gold ? GOLD_DAZZLE : ''}<div class="cr-flip"><div class="cr-back">${G.heart(7)}<b class="cr-logo">DEEPHEART</b></div><div class="cr-front">${cardFace(d, 'got', ev.gold, 96, ev.lap)}</div></div></div>
      <div class="cr-text"><small>${head}</small><b>${t('ui.card.name', { name: esc(cardName(d.name, ev.lap)) })}${(ev.copies ?? 1) > 1 ? ` ×${ev.copies}` : ''}</b>${line}<span class="cr-tap">${this.byInput('ui.reveal.collectPad', 'ui.reveal.collectTouch', 'ui.reveal.collectClick', { button: padGlyph('a', 18) })}</span></div>`;
    this.el.banner.parentElement!.appendChild(el);
    // The sound lands with the flip.
    setTimeout(() => this.hooks.sound(ev.gold || d.kind !== 'monster' ? 'drop4' : 'drop3', { vol: 0.8 }), 380);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.remove();
      this.bump(dock);
      this.cardQueue.shift();
      this.cardsComing = Math.max(0, this.cardsComing - 1);
      if (!this.cardQueue.length && !this.cardsComing) this.releaseTrophies();
      this.revealCard();
    };
    // It waits, face up, for a click (so a card found while you're away is still there when you're back); the click
    // isn't an attack on whatever is behind it.
    const card = el.querySelector<HTMLElement>('.cr-card')!;
    card.addEventListener('pointerdown', (e) => e.stopPropagation());
    card.addEventListener('click', () => {
      if (el.classList.contains('go')) return;
      el.classList.add('go');
      this.hooks.sound('card', { vol: 0.6 });
      // In case the flight never plays (reduced motion, a hidden tab).
      setTimeout(finish, 900);
    });
    card.addEventListener('animationend', (e) => {
      if ((e as AnimationEvent).animationName === 'cr-fly') finish();
    });
  }

  private renderAwakenConfirm() {
    if (DEMO) return;
    const g = this.game;
    this.modal = 'confirm';
    this.modalKey = 'confirm';
    this.el.modal.className = 'modal pnl m-confirm m-awaken';
    const first = !g.s.awakens;
    const gain = g.pendingBound();
    const away = g.s.expeditions.length;
    const faces = BOUND.map((b) => {
      const lv = g.boundLv(b.id);
      return `<span class="aw-face">${first ? silhouette(ZONES[b.zone].boss.sprite, 40, '#0b0710') : bossFig(b, 40, 48)}${lv ? `<i>${lv}</i>` : ''}</span>`;
    }).join('');
    const row = (k: string, v: string) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    this.el.modal.innerHTML = `<header class="m-head"><h2>${t('ui.awaken.title')}</h2><button class="btn icon" data-act="close"">${G.close()}</button></header>
      <div class="confirm aw-confirm">
        <div class="aw-cols">
          <section class="aw-gain"><h4>${t('ui.awaken.gain')}</h4>
            <div class="aw-big">${boundGlyph(3)}<b>${fmt(gain)}</b></div>
            <small>${first ? t('ui.awaken.boundSouls') : t('ui.awaken.boundSoulsAll', { total: fmt(g.s.boundEarned + gain) })}</small>
            <h5>${first ? t('ui.awaken.boundWake') : t('ui.heart.bound')}</h5>
            <div class="aw-faces${first ? ' shade' : ''}">${faces}</div>
          </section>
          <section class="aw-lose"><h4>${t('ui.awaken.lose')}</h4>
            <dl class="stats">${row(`${G.soul(1.5)} ${t('ui.awaken.souls')}`, fmt(g.cycleSouls()))}${row(t('ui.spirits.title'), fmt(g.legendsOwned()))}${row(`${G.heart(1.5)} ${t('ui.awaken.marks')}`, fmt(g.marksTotal()))}${row(t('ui.awaken.run'), t('ui.floorLower', { floor: fmt(g.s.maxFloor) }))}</dl>
          </section>
        </div>
        <p class="aw-kept">${t('ui.awaken.kept')}</p>
        ${away ? `<p class="aw-away">${t('ui.confirm.away', { count: away })}</p>` : ''}
        ${!first && g.boundSpent() ? `<label class="set-check"><input type="checkbox" id="awaken-respec" checked> ${t('ui.awaken.respec')}</label>` : ''}
        <div class="set-row"><button class="btn" data-act="heartBack">${t('ui.confirm.notYet')}</button>${away ? `<button class="btn primary big" data-act="recallAll">${t('ui.confirm.recall')}</button>` : `<button class="btn primary big" data-act="awakenGo">${t('ui.awaken.go')}</button>`}</div>
      </div>`;
  }

  private doAwaken() {
    if (DEMO) return;
    const respec = !!this.el.modal.querySelector<HTMLInputElement>('#awaken-respec')?.checked;
    this.playAwakening(respec);
  }

  /** Arriving in the Keep after an awakening: in front of the Heart, not on the stairs. */
  private arriveAtHeart = false;
  /** A scene is playing (the music hushes for it). */
  cutscene = false;

  /**
   * The awakening. The first plays out in the Heart's room (see KeepView.playAwakening): out of the dark, the hero walks
   * up to the Heart, it wakes and binds the Bound, and you're left standing there as the HUD slides back. After that,
   * a curtain like an ascent's: the awakening's number and the bound souls it brought, then you're before the Heart.
   */
  private playAwakening(respec: boolean) {
    if (DEMO) return;
    const g = this.game;
    if (!g.canAwaken() || this.descending) return;
    const first = !g.s.awakens;
    const gain = g.pendingBound();
    this.descending = true;
    // (Later awakenings hush the music under their curtain, as before; the first plays over the Keep's tune.)
    this.cutscene = !first;
    this.modal = null;
    this.el.modalWrap.hidden = true;
    this.hideTip();
    const c = this.el.curtain;
    c.hidden = false;
    c.className = 'curtain in';
    c.querySelector('b')!.textContent = first ? '' : t('ui.awakening', { n: g.s.awakens + 1 });
    c.querySelector('span')!.textContent = first ? '' : `+${fmt(gain)} ${t('ui.awaken.boundSouls')}`;
    // (The first has its music and no effects; later ones sound as an ascent does.)
    if (!first) this.hooks.sound('descend', { vol: 0.6, rate: 0.7 });
    const awaken = () => {
      g.awaken(respec);
      this.shown = new Decimal(0);
      this.rowCache.fill('');
      this.floorKey = '';
      this.hooks.save();
    };
    if (!first) {
      setTimeout(() => {
        awaken();
        if (g.s.inKeep) this.keepView?.arriveAtHeart();
        else {
          this.arriveAtHeart = true;
          g.enterKeep();
        }
      }, 1100);
      setTimeout(() => {
        c.className = 'curtain out';
        this.descending = false;
        this.cutscene = false;
        this.hooks.sound('awaken', { vol: 0.7 });
      }, 2600);
      setTimeout(() => (c.hidden = true), 3600);
      return;
    }
    // Under the dark: the awakening itself, up to the Keep, the HUD out of the way; then the scene.
    setTimeout(() => {
      awaken();
      document.body.classList.add('in-scene');
      this.awakeningScene = { gain, start: (view) => this.startAwakeningScene(view, gain) };
      if (!g.s.inKeep) g.enterKeep();
      else if (this.keepView) this.awakeningScene.start(this.keepView);
      c.className = '';
      c.hidden = true;
    }, 700);
  }

  /** The first awakening's scene waiting for the Keep to be there to play it in. */
  private awakeningScene: { gain: number; start: (view: KeepView) => void } | null = null;

  /** The scene in the Keep: your footsteps, the Bound landing, the Heart pounding, a hush, the burst and the title,
   *  over the Keep's tune until the hush. Then the HUD slides back in. */
  private startAwakeningScene(view: KeepView, gain: number) {
    this.awakeningScene = null;
    // The Keep's tune plays under the build-up, cuts out for the hush, and is back after.
    view.onSceneSound = (cue, k) => {
      if (cue === 'step') this.hooks.sound(`step${k % 5}` as 'step0', { vol: 0.5, rate: 0.85 + Math.random() * 0.1 });
      else if (cue === 'rise') this.hooks.sound('hurt2', { vol: 0.9, rate: 0.5 + k * 0.03 });
      else if (cue === 'beat') this.hooks.sound('heartbeat', { vol: Math.min(1, 0.6 + k * 0.04), rate: 1 + Math.min(k, 12) * 0.03 });
      else if (cue === 'hush') this.cutscene = true; else if (cue === 'burst') {
        this.hooks.sound('mega', { vol: 1, rate: 0.55 });
        this.hooks.sound('hurt0', { vol: 1, rate: 0.4 });
        this.hooks.sound('burst', { vol: 1 });
      } else this.hooks.sound('crit1', { vol: 0.8, rate: 0.7 });
    };
    // A Skip button in the corner (a click anywhere else does nothing: it's not to be missed by accident).
    const skip = document.createElement('button');
    skip.className = 'btn small scene-skip';
    skip.textContent = t('ui.scene.skip');
    skip.addEventListener('click', (e) => {
      e.stopPropagation();
      view.skipScene();
    });
    this.root.appendChild(skip);
    view.playAwakening(gain, () => {
      skip.remove();
      document.body.classList.add('scene-move');
      document.body.classList.remove('in-scene');
      setTimeout(() => document.body.classList.remove('scene-move'), 900);
      this.descending = false;
      this.cutscene = false;
      this.hooks.save();
    });
  }

  /** The floor number turns into a box: type any floor you've reached and go there (going back turns Auto off). */
  private jumpFloor() {
    const g = this.game;
    const label = this.el.floorN;
    if (label.hidden) return;
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', inputMode: 'numeric', min: '1', max: String(g.s.maxFloor), value: String(g.s.floor), className: 'floor-jump' });
    input.setAttribute('aria-label', t('ui.floor.jump', { max: g.s.maxFloor }));
    label.hidden = true;
    label.after(input);
    this.hideTip();
    input.focus();
    input.select();
    let done = false;
    const finish = (go: boolean) => {
      if (done) return;
      done = true;
      const f = Math.round(Number(input.value));
      input.remove();
      label.hidden = false;
      if (go && f >= 1) {
        const to = Math.min(f, g.s.maxFloor);
        if (g.goFloor(to) && to < g.s.maxFloor) g.s.auto = false;
      }
      this.floorKey = '';
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(false));
  }

  private viaLine(via: string) {
    if (via.startsWith(giftVia(''))) return t('ui.card.gift', { name: via.slice(giftVia('').length) });
    const trader = TRADED_FROM[via];
    return t('ui.card.traded', { name: trader ? t(trader) : via });
  }


  /** Before a respec: what it gives back (all of it, until your second ascent). The Spirits window waits behind it. */
  private renderRespecConfirm() {
    const g = this.game;
    const back = g.respecBack();
    const lost = g.s.legendSpent - back;
    this.modalBack = this.modal;
    this.modal = 'respec';
    this.modalKey = 'respec';
    this.el.modal.className = 'modal pnl m-confirm';
    this.el.modal.innerHTML = `<header class="m-head"><h2>${t('ui.respec.title')}</h2><button class="btn icon" data-act="close"">${G.close()}</button></header>
      <div class="confirm">
        <p class="respec-back">${t('ui.respec.back', { count: back, icon: G.soul(3), amount: fmt(back) })}</p>
        ${!DEMO && g.legendsOwned() ? `<p>${t('ui.respec.spiritsLeave')}</p>` : ''}
        ${g.respecFree() ? `<p><b>${t('ui.respec.free')}</b></p>` : `<dl class="respec-sums">
          <div><dt>${t('ui.respec.spent')}</dt><dd>${G.soul()} ${fmt(g.s.legendSpent)}</dd></div>
          <div><dt>${t('ui.respec.backShare', { percent: percent(RESPEC_REFUND) })}</dt><dd>${G.soul()} ${fmt(back)}</dd></div>
          <div class="lost"><dt>${t('ui.respec.lostShare', { percent: percent(1 - RESPEC_REFUND) })}</dt><dd>${G.soul()} ${fmt(lost)}</dd></div>
        </dl>`}
        <div class="set-row"><button class="btn" data-act="close">${t('ui.confirm.notYet')}</button><button class="btn primary big" data-act="respecGo">${t('ui.respec.go')}</button></div>
      </div>`;
  }

  /** The last word before a wipe. Options waits behind it. */
  private renderWipeConfirm() {
    this.modalBack = 'settings';
    this.modal = 'wipe';
    this.modalKey = 'wipe';
    this.el.modal.className = 'modal pnl m-confirm';
    this.el.modal.innerHTML = `<header class="m-head"><h2>${t('ui.wipe.title')}</h2><button class="btn icon" data-act="close"">${G.close()}</button></header>
      <div class="confirm">
        <p>${t('ui.wipe.body')}</p>
        <div class="set-row"><button class="btn big" data-act="wipeBack">${t('ui.wipe.keep')}</button><button class="btn danger big" data-act="wipeGo">${t('ui.wipe.go')}</button></div>
      </div>`;
    this.el.modal.querySelector<HTMLElement>('[data-act="wipeBack"]')?.focus({ preventScroll: true });
  }

  private renderDescendConfirm() {
    if (DEMO) return;
    const g = this.game;
    const pending = g.pendingSouls();
    const away = g.s.expeditions.length;
    this.modal = 'confirm';
    this.modalKey = 'confirm';
    this.el.modal.className = 'modal pnl m-confirm';
    this.el.modal.innerHTML = `<header class="m-head"><h2>${t('ui.ascend.confirm', { count: pending, icon: G.soul(), amount: fmt(pending) })}</h2><button class="btn icon" data-act="close"">${G.close()}</button></header>
      <div class="confirm">
        <p>${t('ui.ascend.confirmBody', { percent: soulPct(pending) })}</p>
        ${away ? `<p class="aw-away">${t('ui.confirm.away', { count: away })}</p>` : ''}
        <div class="set-row"><button class="btn" data-act="abyssBack">${t('ui.confirm.notYet')}</button>${away ? `<button class="btn primary big" data-act="recallAll">${t('ui.confirm.recall')}</button>` : `<button class="btn primary big" data-act="descendGo">${t('ui.ascend.go')}</button>`}</div>
      </div>`;
  }

  private doDescend() {
    if (DEMO) return;
    const g = this.game;
    this.descending = true;
    this.modal = null;
    this.el.modalWrap.hidden = true;
    const c = this.el.curtain;
    c.hidden = false;
    c.className = 'curtain in';
    c.querySelector('b')!.textContent = t('ui.curtain.ascent', { n: g.s.descents + 1 });
    c.querySelector('span')!.textContent = t('ui.keep');
    this.hooks.sound('descend', { vol: 0.8 });
    setTimeout(() => {
      g.descend();
      g.enterKeep();
      this.shown = new Decimal(0);
      this.rowCache.fill('');
      this.floorKey = '';
      this.hooks.save();
    }, 1100);
    setTimeout(() => {
      c.className = 'curtain out';
      this.descending = false;
      this.hooks.sound('drop4', { vol: 0.7 });
    }, 2600);
    setTimeout(() => (c.hidden = true), 3600);
  }

  /** Desktop app only: a newer release is out. One click downloads it; it can be dismissed until next launch. */
  showUpdate(version: string, download: () => void) {
    let el = this.el.banner.parentElement!.querySelector<HTMLElement>('.update-pill');
    if (!el) {
      el = document.createElement('div');
      el.className = 'update-pill pnl';
      this.el.banner.parentElement!.appendChild(el);
    }
    el.innerHTML = `<span>${t('ui.update.available', { version: esc(version) })}</span><button class="btn small primary" data-update="now">${t('ui.update.now')}</button><button class="btn icon small" data-update="later" aria-label="${t('ui.update.dismiss')}">${G.close()}</button>`;
    const pill = el;
    pill.onclick = (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-update]')?.dataset.update;
      if (act === 'later') pill.remove();
      if (act === 'now') {
        download();
        pill.innerHTML = `<span>${t('ui.update.downloading', { version: esc(version) })}</span><button class="btn icon small" data-update="later" aria-label="${t('ui.update.dismiss')}">${G.close()}</button>`;
      }
    };
  }

  /** The demo's end. Down the stairs (`intro`): the music falls away, the Heart beats three times in the dark, a flash,
   *  the whole cast walks in and the title slams down; coming back to a finished demo, it's simply there. */
  showDemoEnd(intro = false) {
    if (this.root.querySelector('.demo-end')) return;
    this.hideTip();
    if (this.modal) this.closeModal();
    document.body.classList.add('demo-over');
    const el = document.createElement('div');
    el.className = 'demo-end';
    el.innerHTML = '<div class="de-pulse"></div>';
    this.root.appendChild(el);
    if (!intro || !this.game.s.settings.cinematics) {
      this.revealDemoEnd(el, false);
      return;
    }
    this.cutscene = true;
    const pulse = el.querySelector<HTMLElement>('.de-pulse')!;
    DEMO_HEARTBEATS.forEach((beat, k) => setTimeout(() => {
      this.hooks.sound('heartbeat', { vol: beat.vol });
      pulse.style.setProperty('--pulse', String(beat.glow));
      pulse.classList.remove('beat');
      void pulse.offsetWidth;
      pulse.classList.add('beat');
      if (k === DEMO_HEARTBEATS.length - 1) setTimeout(() => this.revealDemoEnd(el, true), DEMO_REVEAL_AFTER);
    }, beat.at));
  }

  /** After the flash (`burst`), the whole cast walks in to the Keep's floor (a video: the demo carries none of the full
   *  game's art), the title lands as the last of them arrives, and the run card comes up over the crowd, which keeps
   *  bobbing behind it. Without the flash (back to a finished demo), the crowd is already there. A click skips ahead. */
  private revealDemoEnd(el: HTMLElement, burst: boolean) {
    const crowd = document.createElement('video');
    crowd.className = 'de-crowd';
    crowd.muted = true;
    crowd.playsInline = true;
    crowd.autoplay = true;
    const loop = () => {
      crowd.src = `${import.meta.env.BASE_URL}assets/demo/crowd-loop.mp4`;
      crowd.loop = true;
      void crowd.play().catch(() => {});
    };
    el.prepend(crowd);
    if (!burst) {
      loop();
      crowd.classList.add('dim');
      this.demoEndContent(el, false);
      return;
    }
    this.hooks.sound('mega', { vol: 0.55 });
    this.hooks.sound('burst');
    el.insertAdjacentHTML('beforeend', '<div class="de-flash"></div>');
    crowd.src = `${import.meta.env.BASE_URL}assets/demo/crowd-walkin.mp4`;
    crowd.addEventListener('ended', loop, { once: true });
    void crowd.play().catch(() => {});
    // Footsteps while they walk in (quicker as the companions run), and a thud as each Bound lands.
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    for (let ms = 200; ms < DEMO_CROWD_TITLE_MS - 600; ms += ms < 4600 ? 210 : 140) at(ms, () => this.hooks.sound(`step${Math.floor(Math.random() * 5)}` as 'step0', { vol: 0.25, rate: 0.9 + Math.random() * 0.2 }));
    for (let k = 0; k < DEMO_BOUND_LANDINGS; k++) at(3850 + (k * 1400) / (DEMO_BOUND_LANDINGS - 1), () => this.hooks.sound('hurt0', { vol: 0.45, rate: 0.6 }));
    const finish = () => {
      if (el.querySelector('.de-in')) return;
      timers.forEach((id) => clearTimeout(id));
      this.cutscene = false;
      crowd.classList.add('dim');
      this.hooks.sound('crit1', { vol: 0.7 });
      this.demoEndContent(el, true);
    };
    at(DEMO_CROWD_TITLE_MS, finish);
    el.addEventListener('pointerdown', () => {
      if (el.querySelector('.de-in')) return;
      loop();
      finish();
    }, { once: true });
  }

  /** The end screen's words over the crowd: the title (slamming down after the walk-in), your run, what's deeper, and
   *  the buttons. */
  private demoEndContent(el: HTMLElement, slam: boolean) {
    const g = this.game;
    const stats: [string, number | string][] = [
      [t('ui.records.bestCleared'), g.s.bestCleared],
      [t('ui.records.kills'), g.s.kills],
      [t('ui.records.bosses'), g.s.bosses],
      [t('ui.records.crits'), g.s.crits],
      [t('ui.demo.met'), g.s.owned.filter((n) => n > 0).length],
      [t('ui.records.cards'), g.cardVersions()],
      [t('ui.records.playTime'), duration(g.s.playTime)],
    ];
    const card = stats.map(([label, value], k) => `<li style="--i:${k}"><span>${label}</span><b${typeof value === 'number' ? ` data-count="${value}"` : ''}>${typeof value === 'number' ? fmt(slam ? 0 : value) : value}</b></li>`).join('');
    el.insertAdjacentHTML('beforeend', `<div class="de-in${slam ? ' slam' : ''}">
      <div class="de-heart">${G.heart(8)}</div>
      <h1>DEEPHEART</h1>
      <p class="de-lead">${t('ui.demo.thanks')}</p>
      <ul class="de-card">${card}</ul>
      <p class="de-deeper">${t('ui.demo.deeper')}</p>
      ${steamButton(G.steam(26), t('ui.demo.wishlist'), t('menu.soon.line'))}
      <button type="button" class="mm-btn de-menu">${t('ui.mainMenu')}</button>
    </div>`);
    el.querySelector('.de-menu')!.addEventListener('click', () => this.hooks.mainMenu());
    if (!slam) return;
    // The run's numbers count up, one line after another.
    el.querySelectorAll<HTMLElement>('[data-count]').forEach((b, k) => {
      const target = Number(b.dataset.count);
      const startAt = performance.now() + DEMO_COUNT_FROM + k * DEMO_COUNT_STEP;
      const tick = (now: number) => {
        const f = Math.min(1, Math.max(0, (now - startAt) / DEMO_COUNT_FOR));
        b.textContent = fmt(Math.round(target * (1 - (1 - f) ** 3)));
        if (f < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /** The Keep's labels over each thing you can use, clickable (walking up to it works too). */
  private keepLabelsFrame() {
    if (DEMO) return;
    const host = this.el.keepLabels;
    const labels = this.keepView?.labels() ?? null;
    if (!labels) {
      if (host.childElementCount) host.innerHTML = '';
      delete host.dataset.ids;
      document.body.classList.remove('over-act');
      return;
    }
    const ids = labels.map((l) => `${l.id}:${l.verb}:${l.tip ?? ''}`).join(' ') + (padFamily() ?? '');
    if (host.dataset.ids !== ids) {
      host.dataset.ids = ids;
      host.innerHTML = labels.map((l) => `<button class="keep-label${l.id === 'heart' || l.id.startsWith('bound:') ? ' heart' : l.id.includes(':') ? ' soul' : ''}${l.below ? ' below' : ''}" data-station="${l.id}">${l.below ? '<i>▲</i>' : ''}<b>${esc(l.label)}${l.tip ? `<small>${esc(l.tip)}</small>` : ''}</b><em class="kp">${padFamily() ? padGlyph('y', 22) : `<kbd>E</kbd>${MOUSE_GLYPH}`}<span>${esc(l.verb)}</span></em>${l.below ? '' : '<i>▼</i>'}</button>`).join('');
      // Clicking a label walks you over and uses it when you get there.
      host.querySelectorAll<HTMLElement>('[data-station]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.keepView?.useOrWalk(b.dataset.station as KeepStation);
        });
        // Pointing at a label is pointing at its station: its figure lights up and its prompt shows.
        b.addEventListener('pointerenter', () => {
          if (this.keepView) this.keepView.hover = this.keepView.labelHover = b.dataset.station as KeepStation;
        });
        b.addEventListener('pointerleave', () => {
          if (this.keepView) this.keepView.hover = this.keepView.labelHover = null;
        });
      });
    }
    labels.forEach((l, i) => {
      const el = host.children[i] as HTMLElement;
      el.hidden = !l.shown || l.x < -60 || l.x > this.field.w + 60;
      // Kept inside the view (a long one by the edge would run under the party panel); its arrow still points home.
      const half = el.hidden ? 0 : el.offsetWidth / 2;
      const x = half ? Math.max(half + 6, Math.min(this.field.w - half - 6, l.x)) : l.x;
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(l.y)}px)`;
      el.style.setProperty('--arrow-x', `${Math.round(l.x - x)}px`);
      el.classList.toggle('near', this.keepView?.near === l.id);
      el.classList.toggle('keyed', !!this.keepView?.keyed);
      el.classList.toggle('hover', this.keepView?.hover === l.id);
    });
    // Over something you can use, the cursor says so (a speech bubble on the blade).
    document.body.classList.toggle('over-act', !!this.keepView?.hover);
  }

  /** Back after time away with the party up in the Keep: nothing happened below. */
  showKeepAway(seconds: number) {
    if (DEMO) return;
    this.modal = 'offline';
    this.el.modalWrap.hidden = false;
    this.el.modal.className = 'modal pnl m-offline';
    this.el.modal.innerHTML = `<header class="m-head"><h2>${t('ui.offline.title')}</h2></header>
      <div class="offline">
        <p>${t('ui.offline.away', { time: duration(seconds) })}</p>
        <p>${t('ui.offline.inKeep')}</p>
        <button class="btn primary big" data-act="close">${t('ui.offline.okay')}</button>
      </div>`;
  }

  /** Up to the Keep, or back down to the dungeon: a fade through the dark hallway between them. */
  private toggleKeep() {
    if (DEMO) return;
    const g = this.game;
    if (this.keepFading || this.descending) return;
    const up = !g.s.inKeep;
    if (up && !g.legendsOpen()) return;
    this.keepFading = true;
    this.closeModal();
    const c = this.el.curtain;
    c.hidden = false;
    c.className = 'curtain in';
    c.querySelector('b')!.textContent = up ? t('ui.keep') : t('ui.floor', { floor: fmt(g.s.floor) });
    c.querySelector('span')!.textContent = '';
    this.hooks.sound('descend', { vol: 0.5 });
    setTimeout(() => {
      if (up) g.enterKeep();
      else g.leaveKeep();
      this.floorKey = '';
      this.hooks.save();
    }, 700);
    setTimeout(() => {
      c.className = 'curtain out';
      this.keepFading = false;
    }, 1300);
    setTimeout(() => (c.hidden = true), 2200);
  }
  private keepFading = false;
  /** A clutch kill's time left, held on the boss clock through the slow motion. */
  private clutchHold: { left: number; max: number; until: number } | null = null;
  /** What the Keep button says now (it swaps its icon when this changes). */
  private keepBtnText = '';
  /** The Keep's top-down map, while you're up there. */
  private keepView: KeepView | null = null;

  /** Your hero walked up to something in the Keep. */
  private station(id: KeepStation) {
    if (DEMO) return;
    if (this.modal || this.keepFading) return;
    if (id === 'koko') return this.keepView?.pet();
    this.hooks.sound('open', { vol: 0.4 });
    if (id.startsWith('offer:')) {
      // The one you're standing at is the one picked, ready to summon.
      this.legendPick = id.slice(6) as LegendId;
      this.openModal('spirits');
    } else if (id.startsWith('legend:')) {
      this.legendFocus = id.slice(7) as LegendId;
      this.openModal('legend');
    } else if (id === 'stairs') {
      // Using the stairs themselves: the party walks down them first. (The dock's button goes straight down.)
      if (!this.keepView?.goDown(() => this.toggleKeep())) this.toggleKeep();
    }
    else if (id === 'dan' || id === 'victor') this.openTrade(id);
    else if (id === 'trips') {
      this.game.s.ladderSeen = true;
      this.openModal('trips');
    }
    else if (id === 'heart') this.openModal('heart');
    else if (id === 'shrine') this.openModal('abyss');
    else if (id.startsWith('bound:')) {
      this.boundFocus = id.slice(6) as BoundId;
      this.openModal('bound');
    }
  }

  /** Hunters' finds out on their trips, not yet told (one toast for them all, from update). */
  private tripFinds = new Map<number, { cards: number; gold: number }>();

  /** "Squire found 2 cards · Ranger found a gold card". */
  private tellTripFinds() {
    if (DEMO) return;
    if (!this.tripFinds.size) return;
    const found = (f: { cards: number; gold: number }) => {
      const plain = f.cards - f.gold;
      return list([plain ? t('ui.trips.foundCards', { count: plain, n: fmt(plain) }) : '', f.gold ? t('ui.trips.foundGold', { count: f.gold, n: fmt(f.gold) }) : ''].filter(Boolean));
    };
    const finds = [...this.tripFinds];
    this.tripFinds.clear();
    const lines = finds.map(([comp, f]) => t('ui.trips.found', { name: esc(COMPS[comp].name), what: found(f) }));
    if (finds.length === 1) this.toast(lines[0], COMPS[finds[0][0]].sprite);
    else {
      const total = finds.reduce((sum, [, f]) => ({ cards: sum.cards + f.cards, gold: sum.gold + f.gold }), { cards: 0, gold: 0 });
      const shown = lines.slice(0, TRIP_TOAST_LINES).map((line) => `<small>${line}</small>`).join('');
      const more = lines.length > TRIP_TOAST_LINES ? `<small>${t('ui.trips.more', { n: fmt(lines.length - TRIP_TOAST_LINES) })}</small>` : '';
      this.toast(`${t('ui.trips.foundAll', { what: found(total) })}${shown}${more}`, COMPS[finds[0][0]].sprite);
    }
    this.hooks.sound('card', { vol: 0.35, rate: 1.2 });
  }

  /** Cards from a hunt as they come in, and the hunters home but not yet shown. */
  private tripCards: Extract<GameEvent, { t: 'card' }>[] = [];
  private tripsBack: { comp: number; floor: number; kills: number; cards: Extract<GameEvent, { t: 'card' }>[] }[] = [];

  /** Hunters home: who, from where, and what they found (collecting spins the cards, as after time away). */
  /** Hunters home: what they found. Called home from the Expeditions window, it shows over that window, which stays
   *  open behind it (and behind the cards) for the next one. */
  private showTripsBack(over = false) {
    if (DEMO) return;
    const back = this.tripsBack.splice(0);
    const cards = back.flatMap((b) => b.cards);
    const who = back.map((b) => `<p>${charFit(COMPS[b.comp].sprite, 22)} <b>${esc(COMPS[b.comp].name)}</b> · ${t('ui.floorLower', { floor: fmt(b.floor) })} · ${t('ui.trips.kills', { count: b.kills, n: fmt(b.kills) })}</p>`).join('');
    const html = `<header class="m-head"><h2>${t('ui.trips.backTitle', { count: back.length })}</h2></header>
      <div class="offline">
        ${who}
        ${cards.length ? `<p>${t('ui.trips.backCards', { n: fmt(cards.length) })}</p><div class="offline-cards">${this.offlineCardsHtml(cards)}</div>` : `<p class="muted">${t('ui.trips.noCards')}</p>`}
        <button class="btn primary big" data-act="${over ? 'tripsBackDone' : 'close'}">${cards.length ? t('ui.offline.collect') : t('ui.offline.okay')}</button>
      </div>`;
    if (over) {
      this.tripsBackDone();
      this.tripsBackEl = document.createElement('div');
      this.tripsBackEl.className = 'modal pnl m-offline trips-back';
      this.tripsBackEl.innerHTML = html;
      this.el.modalWrap.appendChild(this.tripsBackEl);
      this.tripsBackCards = this.groupCards(cards);
      return;
    }
    this.modal = 'offline';
    this.el.modalWrap.hidden = false;
    this.el.modal.className = 'modal pnl m-offline';
    this.el.modal.innerHTML = html;
    this.offlineCards = this.groupCards(cards);
  }

  /** The return summary over the Expeditions window and its cards; collected, its cards are shown. */
  private tripsBackEl: HTMLElement | null = null;
  private tripsBackCards: Extract<Drop, { t: 'card' }>[] = [];
  private tripsBackDone() {
    for (const card of this.tripsBackCards.splice(0)) this.showCard(card);
    this.tripsBackEl?.remove();
    this.tripsBackEl = null;
  }

  /** What time away brought (or a candle's burn: `burned` is its heading, the candle and its name). */
  showOffline(o: OfflineSummary, burned?: string) {
    this.modal = 'offline';
    this.el.modalWrap.hidden = false;
    this.el.modal.className = 'modal pnl m-offline';
    const kills = t('ui.offline.monsters', { count: o.kills, n: fmt(o.kills) });
    this.el.modal.innerHTML = `<header class="m-head"><h2${burned ? ' class="burned"' : ''}>${burned ?? t('ui.offline.title')}</h2></header>
      <div class="offline">
        <p>${t(burned ? 'ui.satchel.passed' : 'ui.offline.away', { time: duration(o.seconds) })}</p>
        <p>${o.floor ? t('ui.offline.foughtFloor', { kills, floor: fmt(o.floor) }) : t('ui.offline.fought', { kills })}</p>
        <div class="offline-v">${sprite('coin', 5)}<b>${fmt(o.gold)}</b></div>
        <p class="muted">${t('ui.offline.gold')}</p>
        ${this.awaySpiritsHtml()}
        ${o.cards.length ? `<p>${t('ui.offline.cards', { count: o.cards.length })}</p><div class="offline-cards">${this.offlineCardsHtml(o.cards)}</div>` : ''}
        <button class="btn primary big" data-act="close">${t('ui.offline.collect')}</button>
      </div>`;
    // Collecting spins each card once, with how many came.
    this.offlineCards = this.groupCards(o.cards);
  }

  /** The idle Spirits that worked while you were away. */
  private awaySpiritsHtml() {
    const working = (['sleeper', 'patient'] as const).filter((id) => this.game.legendLv(id) > 0).map((id) => LEGEND_BY_ID.get(id)!);
    if (!working.length) return '';
    return `<div class="away-spirits">${working.map((d) => `<span class="away-spirit">${charFit(d.sprite, 32)}<b>${esc(d.value(this.game.legendLv(d.id)))}</b>${legendWhat(d)}</span>`).join('')}</div>`;
  }

  /** Cards found while away as one per card, color and gold-or-not, carrying how many came; new ones first. */
  private groupCards(cards: Extract<Drop, { t: 'card' }>[]) {
    const groups = new Map<string, (typeof cards)[number]>();
    for (const card of cards) {
      const key = `${card.id}:${card.lap}:${card.gold}`;
      const group = groups.get(key);
      if (!group) groups.set(key, { ...card, copies: 1 });
      else {
        group.copies = (group.copies ?? 1) + 1;
        group.first ||= card.first;
        group.newColor ||= card.newColor;
        group.kill = Math.min(group.kill, card.kill);
      }
    }
    return [...groups.values()].sort((a, b) => Number(b.newColor) - Number(a.newColor));
  }

  private offlineCardsHtml(cards: Extract<Drop, { t: 'card' }>[]) {
    return this.groupCards(cards).map((card) => {
      const n = card.copies ?? 1;
      return `<span class="oc${card.newColor ? ' new' : ''}">${cardFace(CARD_BY_ID.get(card.id)!, 'got', card.gold, 32, card.lap)}${n > 1 ? `<b class="oc-n">×${n}</b>` : ''}${card.newColor ? `<em class="oc-new">${t('ui.cards.new')}</em>` : ''}</span>`;
    }).join('');
  }

}
