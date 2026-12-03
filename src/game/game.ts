import { DEMO, DEMO_COMPANIONS, DEMO_FIRST_CARD, DEMO_LAST_FLOOR } from '../demo.ts';
import { GAME_VERSION } from '../version.ts';
import { t } from '../i18n/index.ts';
import Decimal from 'break_infinity.js';
import {
  CARD_BY_ID, COST_GROWTH, AWAKEN_FLOOR, CLUTCH_SECONDS, COMPS, BOUND, BOUND_BY_ID, boundCost, TROPHIES, UPGRADES, UPG_BY_ID, bandFor, bossFor, featuredFor, modsFor, pickMonster,
  CARDS, CORRUPTION, ZONES, GOBLIN_CARD, RAINBOW_CARD, lapOf, LEVEL_BONUS, levelBonuses, nextMilestone, ABILITY_BY_ID, ABILITY_BY_UPGRADE, abilityUpgrade,
  LEGENDS, LEGEND_BY_ID, NEEDLE_CRIT, OFFER_SIZE, legendRunCost, sleeperBoost, hourglassSeconds, witherShare, RESPEC_REFUND, legendCost, legendShare, summonCost, rerollCost, plain,
  type AbilityId, type LegendId, type BoundId,
  type Attack, type Effect, type ModId, type MonsterDef, type RaidReward, type Req, type TrophyReq, type UpgDef,
} from './data.ts';

export const SAVE_VERSION = 2;
/** A card someone gave you, as its `via` ("gift:Pip"). */
export const giftVia = (who: string) => `gift:${who}`;
export { COST_GROWTH };
/** TUNE.costGrowth^k, remembered: level costs ask for the same powers over and over. */
const costPows: Decimal[] = [];
let costPowsFor = 0;
const costPow = (k: number) => {
  if (costPowsFor !== TUNE.costGrowth) {
    costPows.length = 0;
    costPowsFor = TUNE.costGrowth;
  }
  return (costPows[k] ??= Decimal.pow(TUNE.costGrowth, k));
};
/** Kills needed to clear a normal floor (fewer with the Thinning). */
export const FLOOR_KILLS = 20;
/** Seconds without attacking by hand before you count as idle (the Sleeper, the Patient), and before a streak breaks
 *  (the Unbroken). */
export const IDLE_AFTER = 60;
export const STREAK_GAP = 2;
/** The Unbroken counts a streak up to this many attacks (about 7 minutes of holding attack). */
export const STREAK_CAP = 2000;
/** Heartmarks: the first time ever you beat each 10th floor past this one's boss, a random companion gets one (+50%
 *  damage each, until you awaken). Moving one to a random companion, or to the one you choose, costs souls. */
export const MARK_FROM = 100;
export const MARK_POWER = 0.5;
export const MARK_REROLL = 1;
export const MARK_MOVE = 10;
/** A boss guards every Nth floor. */
export const BOSS_EVERY = 5;
export const BOSS_TIME = 30;
/** Monsters on the field at once (more with upgrades). */
export const MAX_ON = 10;
export const SPAWN_GAP = 0.12;
/** A party that could wipe the rest of a floor within this many seconds clears it in one sweep. */
export const SWEEP_SECONDS = 1;
/** A swept floor: what it still needs comes in together, then falls one kill after another this far apart (closer
 *  with the Frost Troll), so fewer kills (the Thinning) make a quicker floor. */
export const SWEEP_WALK_IN = 0.4;
export const SWEEP_KILL_GAP = 0.06;
/** A hunter on an expedition clears a plain floor in this many seconds at most. */
const TRIP_FLOOR_SECONDS = 0.6;
/** Seconds a kill's gold lies on the floor before it flies to the bank by itself (your hero or the cursor grabs it sooner). */
export const GOLD_WAIT = 6;
/** Most piles of gold on the floor at once: past this the oldest is banked straight away. */
export const MAX_DROPS = 40;
/** Base cleave once the Dwarf Brawler's Cleave is unlocked. */
export const CLEAVE_BASE = 0.1;
/** Abilities stay unlocked once found (true), or are earned again every run with their traits (false). */
const ABILITIES_KEEP = false;
/** Seconds between auto-buy's shopping trips. */
export const REBUY_GAP = 0.5;
/** Seconds of gold earned that auto-hire reads its income from. */
export const INCOME_WINDOW = 10;
/** Ordinary monsters are a fraction of a floor's base health: many small kills. */
export const TRASH = 0.4;
/** Every click deals this share of your companions' damage, before upgrades. */
export const CLICK_DPS = 0.05;
/** Seconds between treasure goblins: rare enough to be a treat, not the engine of the game. */
export const RAID_MIN = 180;
export const RAID_MAX = 420;
export const RAID_STAY = 10;
/** Attacks by hand (a click, a tap, holding either down, or holding Space) land at most this often; extra clicks
 *  are ignored, so clicking frantically (or with an auto-clicker) gains nothing over holding the button. */
export const MANUAL_RATE = 5;
/** The Phantom Blade (the Squire's first trait) attacks on its own this many times a second before upgrades. */
export const AUTO_BASE = 1;
/** A new companion is revealed once the gold earned this run reaches this share of their price. */
export const REVEAL_AT = 0.7;
export const FEVER_TIME = 10;
/** Clicks a second the Squire's Flurry makes for you. */
export const FLURRY_RATE = 10;
/** Attacks by hand that fill the Rampage meter (about a minute of holding): a charge you save for a boss, not one
 *  that's back before the last has worn off (at 60 it was up 60% of the time). */
export const FEVER_CLICKS = 300;
/** Attacks during a Rampage that push it to its top tier, and each tier's multiplier on all your damage (the
 *  Unstoppable upgrade and the Blood Drum add to both). */
export const RAMPAGE_STEPS = [20];
export const RAMPAGE_TIERS = [2, 3];
export const DRUMS_CRIT = 0.5;
export const RAMPAGE_EXTEND = 3;
/** A clutch kill (boss beaten in its last CLUTCH_SECONDS) is worth this many times its gold. */
export const CLUTCH_GOLD = 1.5;
/** Any monster that climbs the stairs has this chance of being a champion: tougher, glowing, and worth as much gold
 *  as ten ordinary monsters. */
export const CHAMP_CHANCE = 0.01;
/** Champions start turning up once you reach this floor (and everywhere after it). */
export const CHAMP_FLOOR = 31;
export const CHAMP_HP = 6;
export const CHAMP_GOLD = 10;
/** A boss on a floor you've beaten before is now and then a champion (so farming a boss floor has a jackpot):
 *  tougher, more gold, and the only source of gold boss cards. */
export const CHAMP_BOSS_CHANCE = 1 / 20;
export const CHAMP_BOSS_HP = 3;
export const CHAMP_BOSS_GOLD = 10;
/** Card drops: 1 in this many kills (or catches). Hunters kill millions a day, so ordinary cards are very rare per kill;
 *  rainbow goblins are rare enough on their own to keep 1%, the best odds anything gets. */
/** How many spares each brother wants for one card. */
export const DAN_GIVES = 5;
export const VICTOR_GIVES = 10;
export const CARD_ODDS = { monster: 2_000_000, boss: 500_000, champ: 250_000, champBoss: 10_000, goblin: 10_000, rainbow: 1_000 };
/** Your first card is sure to drop from a monster killed somewhere in this stretch of kills (about floors 10 to 90, before
 *  the first ascent opens at 100): at the odds above a first run would never see one. */
export const FIRST_CARD = { from: 200, by: 1800 };
/** Expeditions open the first time a companion reaches this level, and only companions at it can go. */
export const EXPEDITION_LEVEL = 1000;
/** Auto-hire opens after this many ascents. It brings each companion back up to the best level it has ever had; past
 *  that, their levels are yours to buy. */
export const AUTO_HIRE_ASCENTS = 3;
/** A completed card set (one zone in one color) adds this to all damage, and its gold set this more. */
export const SET_BONUS = 0.25;
export const GOLD_SET_BONUS = 0.5;
/** Hours a hunter stays out at most (real time); then it comes home on its own. */
export const TRIP_HOURS = 24;
/** Hunters out at once without the Navigator. */
export const TRIPS_OUT = 5;
/** Candle sizes: the hours of time each burns through at once. */
export const CANDLE_HOURS = [1, 2, 4, 8, 24, 72] as const;
/** How often each size turns up, out of 100. */
const CANDLE_WEIGHTS = [40, 25, 17, 10, 6, 2];
/** A hunter finds a candle about once in this many kills (a month or so of one hunter's hunting). */
const TRIP_CANDLE_ODDS = 100_000_000;
/** Seconds of game time between a candle's rounds of buying (longer burns take longer steps). */
const CANDLE_STEP = 60;
/** The real fight run on a copy to measure an idle kill rate: a moment for the first monsters to walk in, then this
 *  long measured, in steps this size (two minutes take a few milliseconds). */
const KILL_RATE_WARMUP = 5;
const KILL_RATE_SECONDS = 120;
const KILL_RATE_STEP = 0.05;
/** Bosses a hunter can kill a second on a boss floor: they come one at a time. */
const TRIP_BOSS_RATE = 0.5;
/** Hunters roll their kills for cards this often (ms of the expedition clock). */
const TRIP_ROLL_EVERY = 30_000;

/** Party damage is shown as numbers in batches this many seconds apart. */
const DPS_SHOWN_EVERY = 0.35;
/** A companion swings every SWING_GAP to SWING_GAP + SWING_SPREAD seconds, spending the damage it banked since. */
const SWING_GAP = 0.8;
const SWING_SPREAD = 0.9;
/** Seconds from a swing to its blow landing, by how the companion attacks (the scene times its animation to match):
 *  a dash to the target, a wind-up and a shot's flight, or a rune's charge. */
export const HIT_DELAY: Record<Attack, number> = {
  slash: 0.5, arrow: 0.75, fire: 1.3, dark: 1.45, bolt: 0.14, storm: 0.14, rune: 0.7,
  knife: 0.62, spear: 0.75, bomb: 1.4, orb: 1.2, ice: 0.75, flask: 1.4, bat: 1.5, skull: 1.2, light: 0.62,
};
/** Seconds before the boss of a floor you're farming climbs back up. */
export const BOSS_RESPAWN = 2.5;
/** Seconds from the boss timer running out (the party knocked flat, getting up, running for it) to falling back a
 *  floor. */
export const DOWNED_SECONDS = 3.4;
/** And on the floor above, seconds for the party to run back in before its monsters come. */
export const REGROUP_SECONDS = 1.8;
/** Share of treasure goblins that are rainbow goblins. Catching one opens the Rainbow Vault a quarter of the time
 *  (always the first time); otherwise it drops a Rainbow Haul of RAINBOW_HAUL times a goblin's plunder. */
export const RAINBOW_CHANCE = 1 / 8;
export const VAULT_CHANCE = 0.25;
export const RAINBOW_HAUL = 3;
/** Chests in the vault (spread down a long hall that scrolls), how many of them are Rainbow Chests (2 or 3), and what a
 *  Rainbow Chest holds next to an ordinary one. There's no clock: you leave through the exit portal when you like. */
export const VAULT_CHESTS = 40;
/** How far down the hall the chests go (in the floor's units; the fight's floor is about -9 to 9). */
export const VAULT_LENGTH = 62;
/** Every hit rolls its damage between these (times the usual), averaging exactly the usual: numbers vary hit to hit,
 *  and a crit near the top of the range lands much bigger than one near the bottom. */
const DAMAGE_LOW = 0.8;
const DAMAGE_HIGH = 1.2;
const damageRoll = () => DAMAGE_LOW + Math.random() * (DAMAGE_HIGH - DAMAGE_LOW);
/** How a crit rolled, for its number: the bottom 30% of the range, the top 10%, or between. */
export type CritTier = 'low' | 'mid' | 'top';
const critTier = (roll: number): CritTier => {
  const k = (roll - DAMAGE_LOW) / (DAMAGE_HIGH - DAMAGE_LOW);
  return k < 0.3 ? 'low' : k >= 0.9 ? 'top' : 'mid';
};

/** Where a boss that rises through the floor comes up: always the same spot, since its zone's rooms are broken open
 *  there from the first floor. (On a tile corner once the scene spreads the fight out, so its grates sit on the grid.) */
export const RISING_SPOT = { x: 2.78, z: 0 };
const RAINBOW_CHEST_WEIGHT = 10;
/** Everything in the vault together, in a floor's monster gold: about what its old room of hoarders paid. */
export const VAULT_PAY = 800;
/** Opening every chest before time runs out adds this share of the vault's worth. */
export const VAULT_ALL_BONUS = 0.2;
/** Loose coins scattered down the vault's hall (run over them), and the share of the vault's worth they hold together. */
export const VAULT_COINS = 140;
export const VAULT_COIN_SHARE = 0.15;
/** Treasure goblins loose in the vault (and 1 or 2 rainbow ones), worth this much of an ordinary chest each: gold only. */
export const VAULT_GOBLINS = 12;
const VAULT_GOBLIN_CHESTS = 0.5;
const VAULT_RAINBOW_GOBLIN_CHESTS = 6;
export const BASE_CRIT = 0.03;
export const BASE_CRIT_MULT = 2;
export const AWAKEN_ON = true;
/** The Heart shows itself this many floors before it can first be awakened. */
export const AWAKEN_TEASE = 100;
/** The way up first opens at this floor's boss. */
export const DESCEND_FLOOR = 100;
/**
 * Pacing knobs, in one place (the balance tools override them to search for good values).
 * - Souls, as in Clicker Heroes: an ascent pays 1 for every `levelsPerSoul` companion levels bought this run, plus what
 *   the run's gold bosses paid. From floor `goldBossFrom` each boss is gold (a soul boss) on a `goldBossChance` roll the
 *   first time you reach it in a run, and always on GOLD_BOSS_SURE floors; it pays floor(((floor − 75) / 25)^1.3).
 *   Each soul you keep adds `soulPower` (+10%) to all damage; Legends are the other thing to do with them.
 * - Bound souls a level up, as Clicker Heroes' Ancient Souls: floor(5 × log10(souls earned this cycle)) in all; an
 *   awakening pays what's above the best so far. Bound souls pull champion souls up with depth, as Clicker Heroes'
 *   Transcendent Power: 20 × Pit Lord × ((1 + p)^(floor / 5 − 20) − 1) more, p from `pullFloor` with your first bound
 *   soul toward `pullCap` (1 − e^(−bound / `pullScale`) of the way there: Clicker Heroes' 2% to 25% over about 3,333
 *   Ancient Souls). The Pit Lord multiplies them ×(1 + 10·level²), as Ponyboy.
 * - The Ogre Chieftain adds `ogre` (×100%) to all damage per level. Zone bosses have `zoneBoss`× the health of mid-bosses.
 * - Up to floor `deepFrom` each floor has about `hpBase`× the health of the last, past it `deepHp`× (`hpStep` more every
 *   500 floors). A floor's gold
 *   starts at `goldBase` and grows `goldGrowth`× a floor, `deepGold`× past `deepFrom`. Companion damage grows about
 *   gold^0.82 once levels pass 200 (×1.07 a level against ×4 every 25), so past `deepFrom` every floor is about 2%
 *   further out of reach than the last: the gap souls, Legends and Heartmarks close.
 *   A floor's health and gold are shared across its 25 monsters.
 */
export const TUNE = { bossHp: 20, bossHpFrom: 8, bossRamp: 40, bossTrait: 1, hpBase: 1.55, goldBase: 1, goldGrowth: 1.62, deepGold: 1.15, levelsPerSoul: 2000, goldBossFrom: 100, goldBossChance: 0.25, soulPower: 0.1, deepHp: 1.145, deepFrom: 100, zoneBoss: 1, hpStep: 0.001, awakenFloor: AWAKEN_FLOOR, pullFloor: 0.02, pullCap: 0.25, pullScale: 3333, ogre: 1, costGrowth: COST_GROWTH };

/** How gold on the floor reached the bank: picked up, left too long, swept up leaving the floor, or flown up when
 *  a rainbow portal opens. */
export type BankedBy = 'hand' | 'time' | 'all' | 'sweep';

/** A buff's name in the player's language, from its id. */
export function buffName(buff: Buff): string {
  switch (buff.id) {
    case 'bloodlust': return t('game.buff.bloodlust');
    case 'heartstorm': return t('game.buff.heartstorm');
    case 'soulstorm': return t('game.buff.soulstorm');
    case 'deadeye': return t('game.buff.deadeye');
    case 'brutal': return t('game.buff.brutal');
    case 'horde': return t('game.buff.horde');
    case 'vault': return t('game.buff.vault');
    case 'fever': return t('game.buff.fever');
    default: return ABILITY_BY_ID.get(buff.id as AbilityId)?.name ?? '';
  }
}

export interface Buff {
  id: RaidReward | 'fever' | AbilityId;
  /** Saves from before the game was translated carry the English name; it's never shown (see buffName). */
  name?: string;
  t: number;
  dur: number;
  /** Companion damage multiplier. */
  dps: number;
  /** Click damage multiplier. */
  click: number;
  /** Gold multiplier. */
  gold: number;
  /** Phantom Blade speed multiplier. */
  blade?: number;
  /** Added to the crit chance (1: every click crits). */
  crit?: number;
  /** Crit damage multiplier. */
  critMult?: number;
}

export interface Settings {
  sfxVol: number;
  musicVol: number;
  muted: boolean;
  music: boolean;
  particles: boolean;
  /** Companion attacks without the bright flashes, light bursts and shake. */
  calm: boolean;
  shake: boolean;
  numbers: boolean;
  notation: 'short' | 'sci';
  /** Levels per hire: a fixed count, up to the next milestone, or as many as you can afford (-1). */
  buyMode: 1 | 10 | 25 | 100 | 'next' | -1;
  /** Spirit levels a Level up buys (-1: as many as souls pay for). */
  legendBuy: 1 | 10 | 100 | 1000 | -1;
  blood: boolean;
  /** Staircase interlude between zones. */
  cinematics: boolean;
  /** The party panel, dock and floor map put away (H). */
  hideUi: boolean;
  /** Cursor skin id (see CURSORS). */
  cursor: string;
  /** Auto-buy: rebuy upgrades you've bought before. */
  autoUpg: boolean;
  /** Auto-hire: hire and level companions, the best damage per gold first, up to each one's best level. */
  autoHire: boolean;
  /** How much of the look to draw: a fixed level, or auto (high, stepping down if frames run long). */
}

export interface SaveState {
  v: number;
  /** Gold, damage and costs outgrow ordinary numbers deep down, so they're Decimals (saved as strings). */
  gold: Decimal;
  runGold: Decimal;
  totalGold: Decimal;
  kills: number;
  bosses: number;
  clicks: number;
  crits: number;
  owned: number[];
  /** The highest level each companion has ever had (auto-hire brings them back up to it). */
  bestLevel: number[];
  /** Companion ids in the order the save's per-companion lists (levels, Heartmarks, traits) are kept in. */
  roster: string[];
  upgrades: string[];
  /** Every upgrade ever bought, across ascents and awakenings (auto-buy rebuys these). */
  upgradesKnown: string[];
  /** Seconds left before each ability can be used again (cleared by an ascent, which earns the skills again). */
  cooldowns: Record<string, number>;
  /** Abilities ever unlocked (they stay if ABILITIES_KEEP). */
  abilitiesFound: string[];
  /** Souls this run's gold bosses have paid (they come with the ascent). */
  bossSouls: number;
  /** Gold bosses this run from goldBossFrom on: true while waiting to be beaten, false once beaten (no entry: not gold,
   *  or not reached). */
  goldBosses: Record<number, boolean>;
  /** Souls were recounted under the level-and-boss rules. */
  soulsV2?: boolean;
  /** Legends summoned, by level; the ones on offer; souls spent summoning and leveling them (a respec refunds part). */
  legends: Record<string, number>;
  legendOffer: string[];
  legendSpent: number;
  /** Legend offers come from this seed and a count of rolls, so reloading (or an older save) can't fish for better ones. */
  legendSeed: number;
  legendRolls: number;
  /** The offer a respec goes back to, and the roll count after it, so respeccing can't fish for better offers: until
   *  your second ascent the first one you had, after that the last you had with no Spirits. (Missing in older saves: a
   *  respec rolls a new one.) */
  emptyOffer?: { offer: string[]; rolls: number };
  /** Souls spent on rerolls before your second ascent: a respec then gives them back too. */
  rerollSpent?: number;
  /** Each ascent brings one free reroll of the Spirits on offer (not kept past the next ascent). */
  freeReroll: boolean;
  /** This run's seed for gold boss rolls: whether a floor's boss is gold is settled for the run. */
  runSeed: number;
  /** Heartmarks on each companion, and the deepest floor that has given one (this awakening cycle). */
  marks: number[];
  markBest: number;
  /** Souls earned in earlier awakening cycles. */
  soulsLifetime: number;
  trophies: string[];
  souls: number;
  spentSouls: number;
  descents: number;
  raids: number;
  /** Treasure goblins that got away. */
  missed: number;
  fevers: number;
  fervor: number;
  buffs: Buff[];
  raidTimer: number;
  floor: number;
  /** Highest floor unlocked this descent (you can go back to any floor up to it). */
  maxFloor: number;
  /** Deepest floor ever reached. */
  bestFloor: number;
  /** Deepest floor ever cleared (floor trophies count these). */
  bestCleared: number;
  /** Souls banked this descent from zone bosses; paid out when you descend. */
  floorKills: number;
  /** The kills on the deepest floor of this descent (maxFloor, not cleared yet), kept while you're back on an earlier
   *  floor so they're still there when you return. */
  peakKills: number;
  /** Move on as soon as a floor is cleared. */
  auto: boolean;
  /** Damage when a boss last beat you: auto retries once you're 50% stronger. */
  revealed: number;
  bestDps: Decimal;
  playTime: number;
  runTime: number;
  /** Of playTime and runTime, the seconds spent actively playing (not idle, not away). */
  activeTime: number;
  runActive: number;
  /** Hours skipped by burning candles, in seconds: kept apart from playTime and runTime. */
  candleTime: number;
  candlesBurned: number;
  runCandleTime: number;
  startedAt: number;
  lastSave: number;
  /** When you last attacked by hand (0: never), so a reload picks the idle clock up where it was. */
  lastAttack: number;
  /** The Bound's levels by id, and every bound soul awakening has paid (spent or not). */
  bound: Record<string, number>;
  boundEarned: number;
  awakens: number;
  /** Companions out hunting cards: who, on which floor, their damage when they left, and when (real time, ms). */
  expeditions: Expedition[];
  /** A companion has reached EXPEDITION_LEVEL: expeditions are open for good. */
  tripsOpen: boolean;
  /** Dev only (?state=rampage): the floor that test slot goes back to on every load. */
  rampageSlot?: number;
  /** Needle levels (once crit damage) moved to The Breaker. */
  critSpirits: boolean;
  /** You've used the expedition ladder in the Keep (its label says what it's for until then). */
  ladderSeen: boolean;
  /** Companions who have ever reached the expedition level (each gets one toast saying so). */
  tripReady: number[];
  /** Expeditions ever sent, and the cards they've brought home. */
  tripsSent: number;
  /** The most hunters ever out at once. */
  tripsMost: number;
  tripCards: number;
  tripKills: number;
  /** Candles you hold, by size (CANDLE_HOURS). */
  candles: number[];
  /** You've had a candle: the Satchel is in the dock from then on. */
  satchelOpen: boolean;
  /** Where each stack sits in the Satchel's grid, cell by cell: its size ('3'), or '' for empty. */
  satchelSlots: string[];
  /** Times you've petted Koko. */
  pets: number;
  /** The Heart has been teased (its button showed up, AWAKEN_TEASE floors before it can wake). */
  heartTeased: boolean;
  /** You've beaten a champion boss for souls (until then, the first one you meet is pointed out). */
  soulBossDone: boolean;
  /** Your first Heartmark has been pointed out. */
  markTipSeen: boolean;
  /** Auto-buy has been pointed out (after your first ascent). */
  autoTipSeen: boolean;
  /** The Auto hire button has been pointed out (once it opens, after AUTO_HIRE_ASCENTS ascents). */
  autoHireTipSeen: boolean;
  /** The Auto button has been pointed out (the first time a boss sends you back a floor, which turns it off). */
  fallBackTipSeen: boolean;
  /** The Keep's line behind the hero (companion ids), and who led it, so it keeps its order between visits. */
  keepLine: string[];
  keepHero: string | null;
  /** The party is up in the Keep: nothing happens below until they come back down, time away included. */
  inKeep: boolean;
  /** The square you stand on in the Keep, so a reload puts you back there (cleared each time you come up). */
  keepSpot: [number, number] | null;
  /** First copies (in that lap's color, gold or not) not yet looked at in the Cards window, as `id:lap:gold`. */
  cardsNew?: string[];
  /** Trades made with the brothers. */
  trades: number;
  /** The hidden cards (in your room and around town) you've found. */
  stashes: string[];
  /** The game version this save was last played on (see GAME_VERSION); none before saves were stamped. */
  version?: string;
  /** Every ascent: how long the run took (seconds), the deepest floor it reached and the souls it paid. */
  /** Every ascent, and every awakening (`awakening`: its number, `bound`: the bound souls it paid), oldest first. */
  ascents: { time: number; floor: number; souls: number; awakening?: number; bound?: number }[];
  /** Dan and Victor have told you how collecting works (before your first trade with either). */
  brosMet: boolean;
  /** Who has given you their one spare card: Pip next door, Dan when you had next to none. */
  gifts: string[];
  /** The brothers you've gone to since they told you about collecting. */
  talkedTo: string[];
  /** Bosses beaten in the last seconds, champions slain, Rainbow Vaults opened, highest Rampage tier reached. */
  clutches: number;
  champions: number;
  vaults: number;
  /** Rainbow goblins caught (a vault or a Rainbow Haul each), and whether one has ever turned up at all. */
  rainbows: number;
  rainbowSeen: boolean;
  /** The companion you picked as your hero (-1: none): it leaves the formation and follows the mouse, for the fun of it. */
  hero: number;
  /** How far through the hero introduction you are: 0 none, 1 met your hero, 2 shown the star that picks one. */
  heroTips: number;
  /** Has the Phantom Blade's unlock been pointed out? */
  bladeSeen: boolean;
  /** Has Flurry, the first skill button, been pointed out? */
  flurrySeen: boolean;
  /** The other skills whose unlock has been pointed out (the Blade and Flurry have their own flags, from before). */
  skillsSeen: AbilityId[];
  /** Boss traits already pointed out, the first time each was met. */
  modsSeen: ModId[];
  rampage: number;
  /** Cards by id: copies per edition (normal, then each corruption; only normal is shown so far), plain and gold, and
   *  the kill (for goblins, the catch) that first dropped each. */
  /** Copies by lap; the kill your first one (and first gold one) dropped on, or the brother you traded it from.
   *  `found`: the colors whose every plain copy was traded away (1 each), still in the collection and its sets. */
  /** Per card: copies by color (lap), plain and gold. at/via: the kill or giver of its very first copy; firstBy/goldFirstBy:
   *  the same for each color's first copy (the kill counted in that color, or who gave it). */
  cards: Record<string, { n: number[]; gold: number[]; at?: number; goldAt?: number; via?: string; goldVia?: string; found?: number[]; goldFound?: number[]; firstBy?: (number | string | null)[]; goldFirstBy?: (number | string | null)[] }>;
  /** Monsters slain per card id (a swept floor counts the monsters it wipes out). */
  slain: Record<string, number>;
  /** Of those, the ones slain in each later color (by lap; index 0 is unused, plain kills are the rest). */
  slainLaps: Record<string, number[]>;
  /** Champions of each card's monster slain, by color (lap): the ones that can drop its gold card. */
  champSlain: Record<string, number[]>;
  /** Hired the late six at their deep-floor prices (older saves are refunded and start them over). */
  latePrices?: boolean;
  /** Deepest floor reached since the last awakening. */
  cycleBest: number;
  /** The deepest floor you've already gathered souls from this cycle (0 after an awakening): gold earned at or above it
   *  gives no more souls, so a run pays souls only once it goes deeper. */
  lastAscent: number;
  settings: Settings;
}

/** A companion out hunting cards: on which floor, at what damage a second, and since when (ms) at that damage. While
 *  the party is on its floor it fights with them instead (`pausedAt`): its hunt and its clock wait, and when the party
 *  moves on it goes back to hunting at whatever strength it has by then. */
export interface Expedition {
  comp: number;
  floor: number;
  dps: string;
  start: number;
  /** Kills and seconds hunted before `start` (earlier stretches, at other strengths). */
  banked?: number;
  hunted?: number;
  pausedAt?: number;
  /** Kills already rolled for cards, and the cards found so far (handed over when the hunter comes home). */
  rolled?: number;
  found?: { id: string; gold: boolean; kill?: number }[];
  /** Candles found on the hunt (sizes), handed over when the hunter comes home. */
  candles?: number[];
}

/** Every card set: one zone in one color, its monsters, mid-boss and boss (the goblins belong to no set). */
const CARD_SETS = ZONES.flatMap((_, zone) => CORRUPTION.map((_, lap) => ({ zone, lap, cards: CARDS.filter((c) => c.zone === zone && c.where[lap].length > 0).map((c) => c.id) })))
  // (The demo's blank zones have no cards.)
  .filter((set) => set.cards.length);

/** The companions' order before the roster grew to 32 (October 2026): saves without a roster were kept in it. */
/** What the 24 cost to hire at the time. */
const PRICES_24: Record<string, number> = { squire: 5, ranger: 40, brawler: 250, apprentice: 2000, hunter: 12_000, shieldmaiden: 80_000, thief: 6e5, dancer: 4e6, corsair: 3e7, runesmith: 2e8, paladin: 1.5e9, stormcaller: 1e10, venomblade: 7e10, doctor: 5e11, frostimp: 4e12, hollow: 2.5e13, oathbreaker: 2e14, archmage: 1.2e15, wraith: 2e19, necro: 6e22, king: 1.5e24, angel: 1e28, ogre: 1.8e28, demon: 1e32 };
const ROSTER_24 = 'squire ranger brawler apprentice hunter shieldmaiden thief dancer corsair runesmith paladin stormcaller venomblade doctor frostimp hollow oathbreaker archmage wraith necro king angel ogre demon'.split(' '); // i18n-ignore: companion ids

/** A save whose companions were kept in another order gets every per-companion list moved to the order they're in
 *  now: levels, Heartmarks, traits bought, the hero, hunters and who has reached the expedition level. */
function reorderRoster(s: SaveState) {
  const was = s.roster ?? ROSTER_24;
  const now = COMPS.map((c) => c.id);
  if (was.join() === now.join()) return;
  const to = was.map((id) => now.indexOf(id));
  // From the 24: every companion was repriced, so its levels go back to 0 with the gold they cost at the old prices
  // returned (and the late ones wait on their floors again).
  if (!s.roster) {
    s.gold = new Decimal(s.gold ?? 0);
    was.forEach((id, i) => {
      const level = s.owned?.[i] ?? 0;
      if (level > 0) s.gold = s.gold.plus(Decimal.pow(1.07, level).minus(1).times(PRICES_24[id] / 0.07));
    });
    s.owned = was.map(() => 0);
  }
  const move = (list: number[] | undefined) => {
    const out = now.map(() => 0);
    (list ?? []).forEach((v, i) => { if (to[i] >= 0) out[to[i]] = v; });
    return out;
  };
  s.owned = move(s.owned);
  s.marks = move(s.marks);
  if (s.bestLevel) s.bestLevel = move(s.bestLevel);
  if (s.hero >= 0) s.hero = to[s.hero] ?? -1;
  s.tripReady = (s.tripReady ?? []).map((i) => to[i]).filter((i) => i >= 0);
  for (const e of s.expeditions ?? []) e.comp = to[e.comp];
  s.expeditions = (s.expeditions ?? []).filter((e) => e.comp >= 0);
  const trait = (id: string) => id.replace(/^m(\d+)_/, (_, i) => `m${to[Number(i)]}_`);
  s.upgrades = (s.upgrades ?? []).map(trait);
  s.upgradesKnown = (s.upgradesKnown ?? []).map(trait);
  // Everyone up to the furthest companion already met counts as met (the newcomers among them too).
  s.revealed = Math.max(0, ...was.slice(0, s.revealed ?? 0).map((id) => now.indexOf(id) + 1));
  s.roster = now;
}

export function newSave(): SaveState {
  return {
    v: SAVE_VERSION, gold: new Decimal(0), runGold: new Decimal(0), totalGold: new Decimal(0), kills: 0, bosses: 0, clicks: 0, crits: 0,
    owned: COMPS.map(() => 0), upgrades: [], upgradesKnown: [], cooldowns: {}, abilitiesFound: [], bossSouls: 0, goldBosses: {}, legends: {}, legendOffer: [], legendSpent: 0, legendSeed: freshSeed(), legendRolls: 0, freeReroll: false, runSeed: freshSeed(), marks: COMPS.map(() => 0), markBest: 0, soulsLifetime: 0, trophies: [], souls: 0, spentSouls: 0,
    descents: 0, raids: 0, missed: 0, fevers: 0, fervor: 0, buffs: [], raidTimer: 40,
    floor: 1, maxFloor: 1, bestFloor: 1, bestCleared: 0, floorKills: 0, peakKills: 0, auto: true, revealed: 0,
    bestDps: new Decimal(0), playTime: 0, runTime: 0, activeTime: 0, runActive: 0, candleTime: 0, runCandleTime: 0, candlesBurned: 0, startedAt: Date.now(), lastSave: Date.now(), lastAttack: 0,
    roster: COMPS.map((c) => c.id), bestLevel: COMPS.map(() => 0), bound: {}, boundEarned: 0, awakens: 0, expeditions: [], tripsOpen: false, critSpirits: true, ladderSeen: false, tripReady: [], tripsSent: 0, tripsMost: 0, tripCards: 0, tripKills: 0, candles: CANDLE_HOURS.map(() => 0), satchelOpen: false, satchelSlots: [], pets: 0, heartTeased: false, soulBossDone: false, markTipSeen: false, autoTipSeen: false, autoHireTipSeen: false, fallBackTipSeen: false, keepLine: [], keepHero: null, inKeep: false, keepSpot: null, trades: 0, stashes: [], ascents: [], version: GAME_VERSION, brosMet: false, gifts: [], talkedTo: [], clutches: 0, champions: 0, vaults: 0, rainbows: 0, rainbowSeen: false, hero: 0, heroTips: 0, bladeSeen: false, flurrySeen: false, skillsSeen: [], modsSeen: [], rampage: 0, cycleBest: 0, lastAscent: 0, cards: {}, slain: {}, slainLaps: {}, champSlain: {}, latePrices: true,
    settings: { sfxVol: 0.8, musicVol: 0.6, muted: false, music: true, particles: true, calm: false, shake: true, numbers: true, notation: 'sci', buyMode: 1, legendBuy: 1, blood: true, cinematics: true, hideUi: false, cursor: 'auto', autoUpg: true, autoHire: false },
  };
}

/** A chest in the Rainbow Vault, where it stands (the same floor space as monsters) and what's in it. */
export interface VaultChest {
  id: number;
  x: number;
  z: number;
  rainbow: boolean;
  gold: Decimal;
  open: boolean;
  /** The vault's candle, in one of its Rainbow Chests. */
  candle?: number;
}

export interface Monster {
  id: number;
  def: MonsterDef;
  hp: Decimal;
  max: Decimal;
  boss: boolean;
  /** Where it stands in the chamber (world units). */
  x: number;
  z: number;
  /** Seconds until it reaches its spot; companions only hit monsters that have arrived. */
  arrive: number;
  /** Still walking out of the stairwell on screen (the view holds `arrive` up until it's out; a boss's clock waits). */
  held?: boolean;
  /** Boss modifiers. */
  mods: ModId[];
  /** One half of a boss that split. */
  half?: boolean;
  /** Came in with a sweep: it pops up at its spot instead of climbing the stairs. */
  swept?: boolean;
  /** A champion: tougher, glowing, and full of gold. */
  champ?: boolean;
}

export type HitKind = 'click' | 'crit' | 'dps' | 'cleave' | 'auto' | 'autoCrit' | 'fever';

export type GameEvent =
  | { t: 'hit'; id: number; amount: Decimal; kind: HitKind; x?: number; y?: number; tier?: CritTier }
  | { t: 'swing'; comp: number; id: number; delay: number }
  | { t: 'keep'; on: boolean }
  | { t: 'click'; crit: boolean; x: number; y: number }
  | { t: 'spawn'; id: number }
  | { t: 'kill'; id: number; gold: Decimal; boss: boolean; by: HitKind; champ?: boolean }
  | { t: 'floor'; floor: number; boss: boolean; cleared?: boolean }
  | { t: 'sweep'; floor: number; gold: Decimal }
  | { t: 'bossFail'; floor: number }
  | { t: 'bossWin'; floor: number; first: boolean; clutch?: { left: number; gold: Decimal }; souls?: number }
  | { t: 'legend'; id: LegendId; lv: number; summoned: boolean }
  | { t: 'mark'; comp: number; from?: number; moved?: boolean }
  | { t: 'buyComp'; comp: number; n: number; auto?: boolean }
  | { t: 'reveal'; comp: number; first: boolean }
  | { t: 'buyUpg'; id: string; auto?: boolean }
  | { t: 'tripSend'; comp: number; floor: number }
  | { t: 'ability'; id: AbilityId; unlocked?: boolean; first?: boolean }
  /** A kill's gold lands on the floor (`from` is the monster), and later goes to the bank. */
  | { t: 'drop'; id: number; from: number; gold: Decimal; big: boolean }
  | { t: 'bank'; id: number; by: BankedBy }
  | { t: 'trophy'; id: string }
  | { t: 'raidSpawn'; id: number; from: -1 | 1; rainbow: boolean }
  | { t: 'rampage'; tier: number; click: number }
  /** instant: left on the way up to the Keep, so the room just changes (no walk out through the portal). */
  | { t: 'vault'; on: boolean; gold: Decimal; instant?: boolean }
  | { t: 'vaultAll'; gold: Decimal }
  | { t: 'vaultCoin'; id: number; gold: Decimal }
  | { t: 'vaultGoblin'; id: number; gold: Decimal; rainbow: boolean }
  | { t: 'vaultPick' }
  | { t: 'chest'; id: number; gold: Decimal; rainbow: boolean; candle?: number }
  | { t: 'raidCatch'; id: number; reward: RaidReward; amount?: Decimal; buff?: Buff }
  /** quiet: it left because you went up to the Keep, so there's nothing to tell. */
  | { t: 'raidEscape'; id: number; quiet?: boolean }
  | { t: 'fever'; on: boolean }
  | { t: 'descend'; souls: number }
  | { t: 'split'; id: number; into: [number, number] }
  | { t: 'heal'; id: number; amount: Decimal }
  | { t: 'awaken'; bound: number }
  | { t: 'bound'; id: BoundId; lv: number }
  | { t: 'expedition'; comp: number; floor: number; kills: number; cards: number; gold: number }
  | { t: 'tripsOpen'; comp: number }
  | { t: 'tripReady'; comp: number }
  | { t: 'autoHireOpen' }
  | { t: 'setStart'; floor: number; gold: Decimal }
  /** A hunter found cards out on its trip (kept with it until it's home). */
  | { t: 'tripFind'; comp: number; cards: number; gold: number }
  | { t: 'candle'; size: number; from: 'vault' | 'trip' }
  /** A hunter fights with the party on its floor (on), or goes back to hunting (off). */
  | { t: 'hunterHere'; comp: number; on: boolean }
  /** `src`: dropped by a monster just killed, on a swept floor (no body to drop from), or by a goblin caught. */
  /** `first`: your first copy of the card at all; `newColor`: your first in this lap's color (and gold or not). */
  | { t: 'card'; id: string; gold: boolean; lap: number; count: number; first: boolean; newColor: boolean; src: 'kill' | 'sweep' | 'raid' | 'trip'; kill: number; copies?: number };

/** Every multiplier behind the damage, crit and gold numbers, kept apart for the stats page. */
export interface Parts {
  /** Per companion: tier upgrades and synergies. */
  tier: number[];
  blades: number;
  upgrades: number;
  trophies: number;
  souls: number;
  /** Card sets: +SET_BONUS per zone completed in a color, +GOLD_SET_BONUS per one completed in gold. */
  cards: number;
  /** Party traits (+25% each to every companion, multiplying), and boss traits (added up). */
  party: number;
  boss: number;
  /** The Ogre Chieftain (+100% per level). */
  ogre: number;
  clickDps: number;
  clickDpsUpg: number;
  critBase: number;
  critUpg: number;
  critMultBase: number;
  critMultUpg: number;
  cleaveUpg: number;
  goldUpg: number;
}

interface Computed {
  dps: Decimal;
  perComp: Decimal[];
  /** Each companion's damage, and the party's, as if no one were away hunting. */
  homeComp: Decimal[];
  homeDps: Decimal;
  /** Each companion's share of the party's damage (0–1). */
  shares: number[];
  /** Per companion before the all-damage bonuses. */
  baseComp: Decimal[];
  parts: Parts;
  /** Product of the all-damage bonuses (upgrades, trophies, souls, cards, the Ogre Chieftain). */
  all: Decimal;
  click: Decimal;
  crit: number;
  critMult: number;
  cleave: number;
  gold: number;
  /** Phantom Blade attacks a second before buffs. */
  autoBase: number;
}

export interface Raid {
  id: number;
  from: -1 | 1;
  /** 0..1 across the chamber. */
  t: number;
  stay: number;
  rainbow: boolean;
}

export interface OfflineSummary {
  seconds: number;
  gold: Decimal;
  kills: number;
  /** New deepest floor reached while away, if any. */
  floor?: number;
  /** Cards found while away (the same odds as at the keyboard; champions don't turn up, so no gold ones). */
  cards: Extract<GameEvent, { t: 'card' }>[];
}

/** Health of an ordinary monster on a floor (the classic clicker curve). */
export function floorHp(f: number): Decimal {
  if (f <= TUNE.deepFrom) return new Decimal(10 * (f - 1 + TUNE.hpBase ** (f - 1)));
  // Past deepFrom each floor is deepHp× the last, and that growth rises by hpStep every 500 floors (Clicker Heroes'
  // ×1.145, then ×1.146 from zone 501, ×1.147 from 1,001…), so runs settle into steady gains instead of snowballing.
  let logGrowth = 0;
  for (let from = TUNE.deepFrom + 1; from <= f; ) {
    const step = Math.floor((from - 1) / 500);
    const to = Math.min(f, (step + 1) * 500);
    logGrowth += (to - from + 1) * Math.log(TUNE.deepHp + TUNE.hpStep * step);
    from = to + 1;
  }
  return floorHp(TUNE.deepFrom).times(Decimal.exp(logGrowth));
}

/** Gold for one ordinary monster's worth of a floor (monsters get a share of it, like their health). */
export function floorGold(f: number): Decimal {
  if (f <= TUNE.deepFrom) return new Decimal(TUNE.goldBase).times(Decimal.pow(TUNE.goldGrowth, f - 1));
  return floorGold(TUNE.deepFrom).times(Decimal.pow(TUNE.deepGold, f - TUNE.deepFrom));
}

export const isBossFloor = (f: number) => f % BOSS_EVERY === 0;

/** levelMult in big numbers, for companions levelled past what a JS number holds. */
const levelMultBig = (level: number) => {
  const [fours, tens] = levelBonuses(level);
  return Decimal.pow(LEVEL_BONUS.mult, fours).times(Decimal.pow(LEVEL_BONUS.thousand, tens));
};

const freshSeed = () => Math.floor(Math.random() * 2 ** 31);

/** A number in [0, 1) fixed by two integers (mulberry32 on their mix): the same draw every time for the same pair. */
/** A Poisson draw: how many of many rare, independent chances (mean `mean`) come up. */
function poisson(mean: number) {
  if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())));
  const limit = Math.exp(-mean);
  let k = 0;
  for (let p = Math.random(); p > limit; p *= Math.random()) k++;
  return k;
}

/** Which kills each of `drops` cards fell on, earliest first, among the `n` kills that came after `before`. */
function dropKills(before: number, n: number, drops: number) {
  return Array.from({ length: drops }, () => before + 1 + Math.floor(Math.random() * n)).sort((a, b) => a - b);
}

function seeded(a: number, b: number) {
  let t = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  t = (t + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Floors whose boss is always gold (from goldBossFrom): the first four zone bosses, so a first ascent pays (as Clicker
 *  Heroes' 100–130 primals), then every 100th. */
export const GOLD_BOSS_SURE = (f: number) => f >= TUNE.goldBossFrom && ((f <= 130 && f % 10 === 0) || f % 100 === 0);

/** Souls a gold boss on this floor pays (Clicker Heroes' primal bosses). */
export const bossSouls = (f: number) => Math.max(GOLD_BOSS_SURE(f) ? 2 : 1, Math.floor(((f - 75) / 25) ** 1.3));

/** What one run down to this floor pays in gold bosses on average: the sure ones and a goldBossChance share of the rest. */
export function expectedBossSouls(floor: number, chance = TUNE.goldBossChance) {
  let sum = 0;
  for (let f = TUNE.goldBossFrom; f <= floor; f += BOSS_EVERY) sum += bossSouls(f) * (GOLD_BOSS_SURE(f) ? 1 : chance);
  return sum;
}

/**
 * The whole game state and rules. Deterministic apart from Math.random (spawns, crits,
 * treasure); the renderer and UI read from it and drain `events` every frame.
 */
export class Game {
  s: SaveState;
  events: GameEvent[] = [];
  monsters: Monster[] = [];
  /** The party's damage dealt so far while there was something to fight, each companion's mark on it at its last
   *  swing, seconds to its next swing, and the blows on their way. */
  private dealt = new Decimal(0);
  private swungAt: Decimal[] = COMPS.map(() => new Decimal(0));
  private swingT: number[] = COMPS.map(() => Math.random() * SWING_SPREAD);
  private blows: { id: number; amount: Decimal; t: number }[] = [];
  /** What your hero is attacking (set by the scene each frame), or null: its blows go to the front monster then. */
  heroTarget: number | null = null;
  raid: Raid | null = null;
  /** Seconds left to beat the boss, when one is up. */
  bossTime = 0;
  bossTimeMax = BOSS_TIME;
  /** Seconds the party has left lying beaten by a boss (it does no damage meanwhile), then it falls back a floor. */
  downed = 0;
  private seq = 1;
  private spawnT = 0;
  private sweeping: { floor: number; overkill: number; wait: number; gold: Decimal } | null = null;
  /** Rampage tier (0–2) and clicks landed during this Rampage. */
  rampageTier = 0;
  private rampageClicks = 0;
  private flurryAcc = 0;
  /** The floor's monsters wait here while the Rainbow Vault is open. */
  private stash: Monster[] = [];
  private vaultOn = false;
  /** The open Rainbow Vault: its chests, who went in, and what it's paid so far. */
  vault: {
    chests: VaultChest[];
    coins: { id: number; x: number; z: number; gold: Decimal; taken: boolean }[];
    goblins: { id: number; x: number; z: number; rainbow: boolean; gold: Decimal; caught: boolean }[];
    hero: number;
    gold: Decimal;
  } | null = null;
  /** A rainbow goblin was just caught: waiting for you to pick who goes through the portal. */
  vaultPick = false;
  private owned = new Set<string>();
  private known = new Set<string>();
  private rebuyT = 0;
  private trophySet = new Set<string>();
  private cache: Computed | null = null;
  private trophyTimer = 0;
  private autoClick = 0;
  /** Seconds until the next attack by hand can land. */
  private manualCd = 0;
  /** Seconds since you last attacked by hand, and attacks in the current streak (the Sleeper, the Patient, the
   *  Unbroken). Picked up from the save's last attack on load. */
  sinceAttack = IDLE_AFTER;
  streak = 0;
  /** Held down on the battlefield (mouse, finger or Space): attack by hand at MANUAL_RATE until let go. */
  hold: { id: number | null; x: number; y: number } | null = null;
  /** Where the cursor is over the battlefield (set by the UI while Flurry runs): Flurry hits what you point at. */
  aim: { id: number | null; x: number; y: number } | null = null;
  /** Testing only (?cards=often): cards drop hundreds of times as often, and champion bosses are common. */
  debugCards = false;
  /** Testing only (?goblin=rainbow): every treasure goblin is a rainbow goblin that opens the vault, and they come often. */
  debugRainbow = false;
  /** DPS damage waiting to be shown as numbers, per monster. */
  private dpsShown = new Map<number, Decimal>();
  private healShown = new Map<number, Decimal>();
  private dpsFlush = 0;
  private autoBuying = false;
  /** Gold earned so far in the candle burn going on (none going on: null). */
  private burnGold: Decimal | null = null;
  /** The last measured idle kill rate, and what it was measured for (see measuredKillRate). */
  private idleRate: { key: string; perSec: number } | null = null;
  /** The part of a kill a candle's step of farming left over, for the next step (a slow floor's steps are under one each). */
  private partKill = 0;
  /** Recent kills per second, smoothed, for the stats. */
  killRate = 0;
  /** The clock expeditions run on (ms); the simulator drives its own. */
  now: () => number = () => Date.now();

  private killAcc = 0;
  private killWindow = 0;

  constructor(s: SaveState) {
    this.s = s;
    reorderRoster(s);
    // Saves from before awakening existed: the whole history counts as the first cycle.
    if (s.cycleBest === undefined) s.cycleBest = s.bestFloor ?? 1;
    if (s.bestCleared === undefined) s.bestCleared = (s.bestFloor ?? 1) - 1;
    s.peakKills ??= 0;
    s.modsSeen ??= [];
    s.slainLaps ??= {};
    s.champSlain ??= {};
    s.ascents ??= [];
    s.brosMet ??= (s.trades ?? 0) > 0;
    s.gifts ??= [];
    s.talkedTo ??= s.brosMet ? ['dan', 'victor'] : [];
    // The six companions that wait on deep floors used to cost so little there that they arrived at level 150–400.
    // Repriced to the gold at their floor (and stronger to match), they start over, with every gold piece paid back.
    if (!s.latePrices) {
      const OLD_COSTS: Record<string, number> = { wraith: 8e15, necro: 6e16, king: 7e17, angel: 8e18, ogre: 1e20, demon: 1.2e21 };
      COMPS.forEach((c, i) => {
        const level = s.owned?.[i] ?? 0;
        if (!OLD_COSTS[c.id] || !level) return;
        s.gold = new Decimal(s.gold).plus(costPow(level).minus(1).times(OLD_COSTS[c.id] / (TUNE.costGrowth - 1)));
        s.owned[i] = 0;
      });
      s.latePrices = true;
    }
    // Before Rainbow Hauls, every rainbow goblin caught opened the vault.
    if (s.rainbows === undefined) s.rainbows = s.vaults ?? 0;
    if (s.rainbowSeen === undefined) s.rainbowSeen = (s.rainbows ?? 0) > 0;
    // Anyone past their second ascent has met auto-buy already.
    if (s.autoTipSeen === undefined) s.autoTipSeen = (s.descents ?? 0) > 1;
    if (s.fallBackTipSeen === undefined) s.fallBackTipSeen = (s.descents ?? 0) > 0;
    if (s.soulBossDone === undefined) s.soulBossDone = (s.descents ?? 0) > 0 || (s.bossSouls ?? 0) > 0;
    // The Frost Troll used to take the Thinning past level 10: the levels past it are refunded.
    const thinning = LEGEND_BY_ID.get('thinning')!;
    for (let lv = (s.legends?.thinning ?? 0) - 1; lv >= thinning.maxLv!; lv--) {
      const refund = legendCost(thinning, lv);
      s.spentSouls = Math.max(0, s.spentSouls - refund);
      s.legendSpent = Math.max(0, s.legendSpent - refund);
      s.legends.thinning = lv;
    }
    // Renamed monsters (a card's id is its name): cards and kills pass to the new name. The Rotting Deep's floor-45
    // boss used to be the Bloated Ogre; the Frozen Vault's Frost Imp became the Frost Oni when the two swapped places.
    for (const [was, now] of [['bloated-ogre', 'sludge-walker'], ['bone-archer', 'skeleton-archer'], ['hooded-bones', 'santa-skeleton'], ['frost-imp', 'frost-oni'], ['tomb-raider', 'masked-looter']]) {
      const old = s.cards?.[was];
      if (old) {
        const card = (s.cards[now] ??= { n: CORRUPTION.map(() => 0), gold: CORRUPTION.map(() => 0) });
        card.n = card.n.map((n, i) => n + (old.n[i] ?? 0));
        card.gold = card.gold.map((n, i) => n + (old.gold[i] ?? 0));
        card.at ??= old.at;
        card.goldAt ??= old.goldAt;
        card.via ??= old.via;
        card.goldVia ??= old.goldVia;
        if (old.found) card.found = CORRUPTION.map((_, i) => (card.found?.[i] || old.found![i] ? 1 : 0));
        delete s.cards[was];
      }
      if (s.slain?.[was]) {
        s.slain[now] = (s.slain[now] ?? 0) + s.slain[was];
        delete s.slain[was];
      }
      const laps = s.slainLaps[was];
      if (laps) {
        s.slainLaps[now] = CORRUPTION.map((_, i) => (s.slainLaps[now]?.[i] ?? 0) + (laps[i] ?? 0));
        delete s.slainLaps[was];
      }
      const champs = s.champSlain[was];
      if (champs) {
        s.champSlain[now] = CORRUPTION.map((_, i) => (s.champSlain[now]?.[i] ?? 0) + (champs[i] ?? 0));
        delete s.champSlain[was];
      }
      for (const trip of s.expeditions ?? []) for (const found of trip.found ?? []) if (found.id === was) found.id = now;
    }
    // Goblin cards used to come in every lap's color; they're plain only now, so later copies move to the plain page.
    for (const id of [GOBLIN_CARD, RAINBOW_CARD]) {
      const card = s.cards?.[id];
      if (!card) continue;
      card.n = card.n.map((_, lap) => (lap ? 0 : card.n.reduce((a, b) => a + b, 0)));
      card.gold = card.gold.map((_, lap) => (lap ? 0 : card.gold.reduce((a, b) => a + b, 0)));
    }
    // Companion milestone upgrades were renumbered (new levels, no end). The levels both lists share carry over;
    // the old 150/250/300/400 ones are gone.
    if (s.upgrades) {
      const OLD_TO_NEW: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 6: 5, 10: 6 };
      s.upgrades = s.upgrades.flatMap((id) => {
        const old = /^c(\d+)t(\d+)$/.exec(id);
        if (!old) return [id];
        const tier = OLD_TO_NEW[Number(old[2])];
        return tier === undefined ? [] : [`m${old[1]}_${tier}`];
      });
    }
    s.upgradesKnown ??= [...(s.upgrades ?? [])];
    // Retired upgrades (the old crit-only ones) drop out.
    s.upgrades = (s.upgrades ?? []).filter((id) => UPG_BY_ID.has(id));
    s.upgradesKnown = s.upgradesKnown.filter((id) => UPG_BY_ID.has(id));
    // Trophies that no longer exist (retired ones) shouldn't keep counting toward the trophy bonus. When some go, the
    // ones the save already qualifies for are granted quietly below (the list was rebuilt in October 2026).
    const trophiesHad = s.trophies?.length ?? 0;
    if (s.trophies) s.trophies = s.trophies.filter((id) => TROPHIES.some((t) => t.id === id));
    const trophiesRetired = (s.trophies?.length ?? 0) < trophiesHad;
    // Awakenings counted under the retired Heart powers aren't awakenings of the Heart as it is now (every one of those
    // pays at least one bound soul): such a save starts the count over, its heartstones and Heart powers gone with them.
    if (s.awakens > 0 && !s.boundEarned) {
      s.awakens = 0;
      delete (s as unknown as { stones?: number }).stones;
      delete (s as unknown as { heart?: unknown }).heart;
    }
    // Companions already past the expedition level don't each get a toast the next time they're leveled.
    s.tripReady ??= (s.owned ?? []).map((_, i) => i).filter((i) => s.owned[i] >= EXPEDITION_LEVEL);
    // Saves from before they were stamped count as the oldest version (a fresh save's stamp would say current).
    s.version ??= '0.0.0';
    // The Needle was crit damage, which The Breaker is now: levels bought in it move across (it's crit chance now).
    if (s.critSpirits === undefined) {
      if (s.legends?.needle) {
        s.legends.breaker = (s.legends.breaker ?? 0) + s.legends.needle;
        delete s.legends.needle;
      }
      s.critSpirits = true;
    }
    // Black candles are gone (every candle pushes deeper now): any held join the stacks of their size.
    const oldCandles = s.candles as unknown as { plain: number[]; black: number[] } | number[] | undefined;
    if (oldCandles && !Array.isArray(oldCandles)) {
      s.candles = CANDLE_HOURS.map((_, size) => (oldCandles.plain[size] ?? 0) + (oldCandles.black[size] ?? 0));
      s.satchelSlots = (s.satchelSlots ?? []).map((key) => key.replace('b', '')).map((key, k, all) => (all.indexOf(key) === k ? key : ''));
    }
    delete (s as unknown as { blackBurned?: number }).blackBurned;
    s.tripsMost = Math.max(s.tripsMost ?? 0, s.expeditions?.length ?? 0);
    for (const e of s.expeditions ?? []) if (e.candles) e.candles = e.candles.map((found) => (typeof found === 'number' ? found : (found as { size: number }).size));
    const fresh = newSave();
    for (const k of Object.keys(fresh) as (keyof SaveState)[]) if (s[k] === undefined) (s as unknown as Record<string, unknown>)[k] = fresh[k];
    s.settings = { ...fresh.settings, ...s.settings };
    // The Abyss is gone: souls are recounted by the new formula, all of them unspent.
    const legacy = s as unknown as { abyss?: string[]; abyssLv?: Record<string, number>; runSouls?: number };
    const fromAbyss = !!(legacy.abyss || legacy.abyssLv);
    delete legacy.abyss;
    delete legacy.abyssLv;
    delete legacy.runSouls;
    // Relics and cursed descents are gone.
    const retired = s as unknown as { relics?: unknown; equipped?: unknown; bossBest?: unknown; curse?: unknown; curseTiers?: unknown };
    delete retired.relics;
    delete retired.equipped;
    delete retired.bossBest;
    delete retired.curse;
    delete retired.curseTiers;
    // Saved as plain numbers (older saves) or strings (Decimal's JSON form).
    for (const k of ['gold', 'runGold', 'totalGold', 'bestDps'] as const) s[k] = new Decimal(s[k] ?? 0);
    while (s.owned.length < COMPS.length) s.owned.push(0);
    while (s.marks.length < COMPS.length) s.marks.push(0);
    s.owned.length = s.marks.length = COMPS.length;
    s.bestLevel = COMPS.map((_, i) => Math.max(s.bestLevel?.[i] ?? 0, s.owned[i] ?? 0));
    // The Old Ones were renamed Legends.
    const legacyOld = s as unknown as { oldOnes?: Record<string, number>; oldOffer?: string[]; oldSpent?: number };
    if (legacyOld.oldOnes) {
      s.legends = legacyOld.oldOnes;
      s.legendOffer = legacyOld.oldOffer ?? [];
      s.legendSpent = legacyOld.oldSpent ?? 0;
      delete legacyOld.oldOnes;
      delete legacyOld.oldOffer;
      delete legacyOld.oldSpent;
    }
    this.owned = new Set(s.upgrades);
    this.known = new Set(s.upgradesKnown);
    // Souls used to come from gold: recounted as what a run to your deepest floor pays in gold bosses (the sure ones
    // and a quarter of the rest), all of them unspent.
    if (fromAbyss || !s.soulsV2) {
      delete (s as unknown as { cycleGold?: unknown }).cycleGold;
      s.souls = s.descents > 0 || fromAbyss ? Math.round(expectedBossSouls(s.bestFloor)) : 0;
      s.spentSouls = 0;
      s.soulsV2 = true;
    }
    this.trophySet = new Set(s.trophies);
    this.sinceAttack = s.lastAttack ? Math.max(0, (this.now() - s.lastAttack) / 1000) : IDLE_AFTER;
    if (trophiesRetired) this.checkTrophies(true);
    // A vault doesn't survive a reload (its chests aren't saved): you're back on the floor.
    s.buffs = s.buffs.filter((b) => b.id !== 'vault');
    // Pick up where you left off on this floor (its monsters respawn, the kills so far still count).
    const kills = s.floorKills ?? 0;
    this.enterFloor(s.floor, true);
    if (!this.bossFloor()) s.floorKills = Math.min(kills, this.killsNeeded());
  }

  // ---------- lookups ----------

  hasUpg(id: string) {
    return this.owned.has(id);
  }

  // ---------- abilities ----------

  /** Unlocked while its companion trait is owned this run (or for good, if ABILITIES_KEEP and it was ever found). */
  abilityUnlocked(id: AbilityId) {
    const a = ABILITY_BY_ID.get(id)!;
    return this.owned.has(abilityUpgrade(a)) || (ABILITIES_KEEP && this.s.abilitiesFound.includes(id));
  }

  abilityCooldown(id: AbilityId) {
    return this.s.cooldowns[id] ?? 0;
  }

  /** Use a button ability: its buff for a while, then its cooldown (Rampage: unleash a full meter). */
  useAbility(id: AbilityId) {
    if (this.downed > 0) return false;
    const a = ABILITY_BY_ID.get(id);
    if (id === 'rampage') return this.unleashRampage();
    if (!a || a.kind !== 'button' || !this.abilityUnlocked(id) || this.abilityCooldown(id) > 0) return false;
    const dur = this.abilityDuration(id);
    const buff: Buff = { id, t: dur, dur, dps: 1, click: 1, gold: 1 };
    if (id === 'treasure') buff.gold = 3;
    this.addBuff(buff);
    this.s.cooldowns[id] = (a.cooldown ?? 0) * (1 - 0.75 * legendShare(this.legendLv('restless')));
    this.events.push({ t: 'ability', id });
    return true;
  }

  /** Share of full speed the party fights at while you're away. */
  /** A reward for how many times you've awakened. */
  /** Auto-buy opens with your first ascent, when there's a whole shop to buy back. */
  autoUpgOpen() {
    return this.s.descents > 0 || this.s.awakens > 0;
  }


  hasTrophy(id: string) {
    return this.trophySet.has(id);
  }

  invalidate() {
    this.cache = null;
  }

  private effects(): Effect[] {
    const out: Effect[] = [];
    // (An away companion's upgrades stay: what it takes is its own damage, left out where the party's is added up.)
    for (const id of this.s.upgrades) {
      const u = UPG_BY_ID.get(id);
      if (u) out.push(u.effect);
      if (u?.bonus) out.push(u.bonus);
    }
    return out;
  }

  boundLv(id: BoundId) {
    return this.s.bound[id] ?? 0;
  }

  /** How much of a boss modifier's bite is left after Warden's Bane (1 → 0.25). */
  modBite() {
    return 1;
  }

  /** Whether you have every card of this zone in this color (or in gold). */
  setDone(zone: number, lap: number, gold: boolean) {
    const set = CARD_SETS.find((s) => s.zone === zone && s.lap === lap);
    return !!set && set.cards.every((id) => this.cardFound(id, lap, gold));
  }

  /** Card sets completed: zones with every card in a color (or in gold). */
  setsDone(gold: boolean) {
    return CARD_SETS.filter((s) => this.setDone(s.zone, s.lap, gold)).length;
  }

  /** +1% damage a trophy, added up (multiplying them compounds with every new trophy and runs away). */
  trophyMult() {
    return 1 + this.s.trophies.length * 0.01;
  }

  private compute() {
    const s = this.s;
    const effects = this.effects();
    const tier = COMPS.map(() => 1);
    let blades = 1;
    let clickDpsUpg = 0;
    let global = 0;
    let party = 1;
    let boss = 0;
    let gold = 0;
    let critUpg = 0;
    let critMultUpg = 0;
    let cleaveUpg = 1;
    for (const e of effects) {
      if (e.t === 'comp') tier[e.comp] *= e.mult;
      else if (e.t === 'click') blades *= e.mult;
      else if (e.t === 'clickDps') clickDpsUpg += e.pct;
      else if (e.t === 'global') global += e.pct;
      else if (e.t === 'party') party *= e.mult;
      else if (e.t === 'boss') boss += e.pct * TUNE.bossTrait;
      else if (e.t === 'gold') gold += e.pct;
      else if (e.t === 'crit') {
        if (e.chance) critUpg += e.chance;
        if (e.add) critMultUpg += e.add;
      } else if (e.t === 'cleave') cleaveUpg *= 1 + e.pct;
    }
    // Every multiplier, kept apart so the stats page can show where the numbers come from.
    const parts: Parts = {
      tier, blades,
      upgrades: 1 + global,
      trophies: this.trophyMult(),
      souls: this.soulMult(),
      cards: 1 + SET_BONUS * this.setsDone(false) + GOLD_SET_BONUS * this.setsDone(true),
      party, boss: 1 + boss,
      ogre: 1 + TUNE.ogre * this.boundLv('ogre'),
      clickDps: CLICK_DPS + clickDpsUpg,
      clickDpsUpg,
      critBase: BASE_CRIT, critUpg,
      critMultBase: BASE_CRIT_MULT, critMultUpg,
      cleaveUpg,
      goldUpg: 1 + gold,
    };
    const all = new Decimal(parts.ogre * parts.upgrades * parts.trophies * parts.souls * parts.cards);
    // (In big numbers: a late companion's damage at a few thousand levels is past what a JS number holds.)
    const homeBase = COMPS.map((c, i) => (!this.compUnlocked(i) ? new Decimal(0) : levelMultBig(s.owned[i]).times(c.dps).times(s.owned[i] * tier[i] * (1 + this.markPower() * s.marks[i]))));
    // A companion away hunting deals nothing here.
    const baseComp = homeBase.map((b, i) => (this.away(i) ? new Decimal(0) : b));
    const perComp = baseComp.map((b) => all.times(b).times(parts.party));
    // What each would deal with everyone home, so the stats can show what a hunter is missing.
    const homeComp = homeBase.map((b) => all.times(b).times(parts.party));
    const homeDps = homeComp.reduce((a, b) => a.plus(b), new Decimal(0));
    const dps = perComp.reduce((a, b) => a.plus(b), new Decimal(0));
    const shares = perComp.map((d) => (dps.gt(0) ? d.div(dps).toNumber() : 0));
    const click = all.times(blades).plus(dps.times(parts.clickDps)).times(1 + 0.1 * this.legendLv('fist'));
    this.cache = {
      dps, perComp, shares, baseComp, homeComp, homeDps, parts, all, click,
      crit: this.abilityUnlocked('crit') ? parts.critBase + parts.critUpg + NEEDLE_CRIT * legendShare(this.legendLv('needle')) : 0,
      critMult: (parts.critMultBase + parts.critMultUpg) * (1 + 0.15 * this.legendLv('breaker')),
      cleave: this.abilityUnlocked('cleave') && this.s.buffs.some((b) => b.id === 'cleave') ? CLEAVE_BASE * parts.cleaveUpg : 0,
      gold: parts.goldUpg * (1 + 0.05 * this.legendLv('hoard')),
      autoBase: AUTO_BASE + effects.reduce((sum, e) => sum + (e.t === 'auto' ? e.add : 0), 0),
    };
    return this.cache;
  }

  /** The pieces behind every number (for the stats page). */
  breakdown() {
    return { ...this.c, buffDps: this.buffMult('dps'), buffClick: this.buffMult('click'), buffGold: this.buffMult('gold') };
  }

  private get c() {
    return this.cache ?? this.compute();
  }

  private buffMult(k: 'dps' | 'click' | 'gold') {
    return this.s.buffs.reduce((m, b) => m * b[k], 1);
  }

  /** Companion damage per second before temporary buffs. */
  baseDps() {
    return this.c.dps;
  }

  dps() {
    return this.c.dps.times(this.buffMult('dps') * this.liveMult());
  }

  compDps(i: number) {
    return this.c.perComp[i];
  }

  /** A companion's damage as if home from its expedition (the same as compDps when it is). */
  compDpsHome(i: number) {
    return this.c.homeComp[i];
  }

  /** The party's damage before buffs with everyone home. */
  homeDps() {
    return this.c.homeDps;
  }

  /** Damage one more level of this companion would add (before buffs): linear in its level, with a ×4 every 25 from 200. */
  compNext(i: number) {
    const c = this.c;
    const n = this.s.owned[i];
    return c.all.times(levelMultBig(n + 1).times(n + 1).minus(levelMultBig(n).times(n)).times(COMPS[i].dps)).times(c.parts.tier[i] * (1 + this.markPower() * this.s.marks[i]) * c.parts.party);
  }

  clickDamage() {
    return this.c.click.times(this.buffMult('click') * this.unbrokenMult());
  }

  /** One of your clicks right now, as it lands, plus cleave on every other monster in the room. (Rampage is the party's,
   *  not your clicks'.) */
  clickTotal() {
    return this.clickDamage().times(1 + this.cleave() * Math.max(0, this.monsters.length - 1));
  }

  /** Everything that isn't your own clicking, per second: the party and the Phantom Blade (with its cleave). */
  dpsTotal() {
    return this.dps().plus(this.clickTotal().times(this.autoRate()));
  }

  hasUpgrade(id: string) {
    return this.owned.has(id);
  }

  /** War Drums, while they play, add DRUMS_CRIT to the chance. */
  critChance() {
    if (!this.c.crit) return 0;
    const buffs = this.s.buffs.reduce((n, b) => n + (b.crit ?? 0), 0);
    return Math.min(1, this.c.crit + (this.s.buffs.some((b) => b.id === 'drums') ? DRUMS_CRIT : 0) + buffs);
  }

  critMult() {
    return this.s.buffs.reduce((m, b) => m * (b.critMult ?? 1), this.c.critMult);
  }

  cleave() {
    return this.c.cleave;
  }

  /** What an ability does right now, with your upgrades counted (whether or not it's unlocked or running). */
  abilityText(id: AbilityId): string {
    const p = this.c.parts;
    const pct = (n: number) => `${plain(n * 100, 1)}%`;
    if (id === 'crit') return t('game.ability.crit', { chance: pct(Math.min(1, p.critBase + p.critUpg + NEEDLE_CRIT * legendShare(this.legendLv('needle')))), mult: plain((p.critMultBase + p.critMultUpg) * (1 + 0.15 * this.legendLv('breaker')), 2) });
    // (`count` only picks "once"; the shown rate keeps its decimal.)
    if (id === 'blade') return t('game.ability.blade', { count: this.c.autoBase, rate: plain(this.c.autoBase, 1) });
    if (id === 'cleave') return t('game.ability.cleave', { pct: pct(CLEAVE_BASE * p.cleaveUpg) });
    if (id === 'rampage') return t('game.ability.rampage', { low: plain(this.feverMult(0), 1), high: plain(this.feverMult(RAMPAGE_TIERS.length - 1), 1), secs: plain(Math.round(this.rampageDuration())) });
    return ABILITY_BY_ID.get(id)!.desc;
  }

  goldMult() {
    return this.c.gold * this.buffMult('gold') * (this.idle() ? 1 + 0.5 * this.legendLv('patient') : 1);
  }

  /** A running Rampage's multiplier on your party's damage. */
  feverMult(tier = this.rampageTier) {
    return RAMPAGE_TIERS[tier] + this.rampageBonus();
  }

  /** Added to the Rampage multiplier: the Unstoppable upgrade. */
  private rampageBonus() {
    let bonus = 0;
    for (const e of this.effects()) if (e.t === 'fever' && e.power) bonus += e.power;
    return bonus;
  }

  /** Attacks still needed for the next Rampage tier and the multiplier it brings (null at the top tier). */
  rampageNext(): { left: number; mult: number } | null {
    if (this.rampageTier >= RAMPAGE_STEPS.length) return null;
    return { left: RAMPAGE_STEPS[this.rampageTier] - this.rampageClicks, mult: this.feverMult(this.rampageTier + 1) };
  }

  inVault() {
    return this.s.buffs.some((b) => b.id === 'vault');
  }

  monsterGold(m: Monster) {
    const k = m.boss ? 8 * (m.champ ? CHAMP_BOSS_GOLD : 1) : TRASH * (m.champ ? CHAMP_GOLD : 1);
    return Decimal.max(1, floorGold(this.s.floor).times(k)).times(this.goldMult()).ceil();
  }

  // ---------- costs ----------

  private compBase(i: number) {
    return COMPS[i].cost * 0.95 ** this.legendLv('haggler');
  }

  compCost(i: number, n = 1) {
    return costPow(this.s.owned[i]).times(costPow(n).minus(1)).times(this.compBase(i) / (TUNE.costGrowth - 1)).ceil();
  }

  compQuote(i: number): { n: number; cost: Decimal } {
    const mode = this.s.settings.buyMode;
    if (mode === 'next') {
      // Up to the next trait or ×4 level; someone not yet hired is just hired.
      const n = this.s.owned[i] === 0 ? 1 : nextMilestone(i, this.s.owned[i]) - this.s.owned[i];
      return { n, cost: this.compCost(i, n) };
    }
    if (mode > 0) return { n: mode, cost: this.compCost(i, mode) };
    const base = costPow(this.s.owned[i]).times(this.compBase(i));
    // Most levels affordable: solve base × (g^n − 1) / (g − 1) ≤ gold for n.
    const n = Math.max(1, Math.floor(this.s.gold.times(TUNE.costGrowth - 1).div(base).plus(1).log10() / Math.log10(TUNE.costGrowth)));
    return { n, cost: this.compCost(i, n) };
  }

  upgCost(u: UpgDef) {
    return u.cost;
  }

  /** Who stands in the party: those hired this run (and the Squire up in the Keep before anyone is). */
  inParty(i: number) {
    return (this.s.owned[i] > 0 && !this.away(i)) || (this.s.inKeep && i === 0 && this.s.owned.every((n) => n === 0));
  }

  /** Everyone can be hired with gold, but for the full game's companions in the demo. */
  compUnlocked(i: number) {
    return !DEMO || i < DEMO_COMPANIONS;
  }

  // ---------- floors and monsters ----------

  /** Move to a floor. `cleared`: because the last one was just cleared (the UI and scene make a moment of it).
   *  `spawnDelay`: seconds before its first monster (or its boss) comes. */
  private enterFloor(f: number, quiet = false, cleared = false, spawnDelay = 0) {
    this.bankAllDrops();
    const s = this.s;
    // Stepping off the deepest floor keeps its kills, and coming back to it picks them up again (its monsters respawn).
    if (s.floor === s.maxFloor && !isBossFloor(s.floor)) s.peakKills = s.floorKills;
    s.floor = f;
    this.blows = [];
    s.floorKills = f === s.maxFloor && !isBossFloor(f) ? Math.min(s.peakKills, this.killsNeeded()) : 0;
    this.monsters = [];
    this.spawnT = 0.3;
    this.bossTime = 0;
    this.downed = 0;
    this.stash = [];
    // During the Rainbow Vault the boss waits until the vault closes.
    if (spawnDelay) this.spawnT = spawnDelay;
    else if (isBossFloor(f) && !this.inVault()) this.spawnBoss();
    if (!quiet) this.events.push({ t: 'floor', floor: f, boss: isBossFloor(f), cleared });
  }

  /** The demo's last boss is beaten: the game stops here (the stairs play out, then the end screen). */
  demoOver() {
    return DEMO && this.s.bestCleared >= DEMO_LAST_FLOOR;
  }

  /** Up to the Keep, the castle above the dungeon: the floor empties, and nothing happens below until you're back. */
  enterKeep() {
    if (DEMO) return false;
    if (this.s.inKeep) return false;
    // Out of a vault on the way (coming back down finds the floor, not the vault).
    if (this.vault) this.closeVault(true);
    this.bankAllDrops();
    // A treasure goblin about gets away (a miss), and the next one comes on the usual clock.
    if (this.raid) {
      this.events.push({ t: 'raidEscape', id: this.raid.id, quiet: true });
      this.raid = null;
      this.s.missed++;
      this.scheduleRaid();
    }
    this.s.inKeep = true;
    this.s.keepSpot = null;
    this.enterFloor(this.s.floor, true);
    this.monsters = [];
    this.bossTime = 0;
    this.events.push({ t: 'keep', on: true });
    return true;
  }

  /** Back down to the floor you left (on it fresh: its monsters come again, a boss fight starts over). */
  leaveKeep() {
    if (!this.s.inKeep) return false;
    this.s.inKeep = false;
    this.enterFloor(this.s.floor, true);
    this.events.push({ t: 'keep', on: false });
    return true;
  }

  /** Go to a floor you've unlocked. */
  goFloor(f: number) {
    if (f < 1 || f > this.s.maxFloor || f === this.s.floor) return false;
    this.enterFloor(f);
    return true;
  }

  setAuto(on: boolean) {
    this.s.auto = on;
    if (on && this.s.floor < this.s.maxFloor) this.enterFloor(this.s.maxFloor);
  }

  bossFloor() {
    return isBossFloor(this.s.floor);
  }

  /** Kills still needed on this floor (0 once cleared). */
  floorLeft() {
    if (this.bossFloor()) return this.monsters.length;
    return Math.max(0, this.killsNeeded() - this.s.floorKills);
  }

  private spot(big: boolean): { x: number; z: number } {
    let best = { x: 3, z: 0 };
    let bestD = -1;
    for (let k = 0; k < 12; k++) {
      const p = big ? { x: 2.5 + Math.random() * 1.5, z: -0.5 + Math.random() } : { x: -1 + Math.random() * 7.5, z: -2.8 + Math.random() * 5.6 };
      const d = Math.min(99, ...this.monsters.map((m) => Math.hypot(m.x - p.x, (m.z - p.z) * 1.4)));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  championsOn() {
    return this.s.bestFloor >= CHAMP_FLOOR || this.s.descents > 0 || this.s.awakens > 0;
  }

  private spawn(arrive = 0.7, swept = false) {
    const def = pickMonster(this.s.floor);
    const champ = this.championsOn() && Math.random() < CHAMP_CHANCE;
    const hp = floorHp(this.s.floor).times(def.hp * TRASH * (champ ? CHAMP_HP : 1));
    const m: Monster = { id: this.seq++, def, hp, max: hp, boss: false, arrive, mods: [], champ, swept, ...this.spot(false) };
    this.monsters.push(m);
    this.events.push({ t: 'spawn', id: m.id });
  }

  /** Who goes through the portal (any companion you have; your hero if the choice is left). */
  enterVault(comp: number) {
    if (!this.vaultPick) return false;
    this.vaultPick = false;
    this.openVault(this.s.owned[comp] > 0 ? comp : Math.max(0, this.heroIndex()));
    return true;
  }

  /** The rainbow goblin's prize: the floor steps aside for a room full of treasure chests. */
  private openVault(hero: number) {
    this.s.vaults++;
    this.stash = this.monsters;
    this.monsters = [];
    const coin = floorGold(this.s.floor).times(TRASH * VAULT_PAY * VAULT_COIN_SHARE * this.goldMult() * this.goblinKing()).div(VAULT_COINS);
    const coins = Array.from({ length: VAULT_COINS }, () => ({ id: this.seq++, x: -12 + Math.random() * (VAULT_LENGTH + 10), z: -3 + Math.random() * 6.5, gold: coin, taken: false }));
    const chest = floorGold(this.s.floor).times(TRASH * VAULT_PAY * this.goldMult() * this.goblinKing()).div(VAULT_CHESTS);
    const rainbows = Math.random() < 0.5 ? 2 : 1;
    const goblins = Array.from({ length: VAULT_GOBLINS + rainbows }, (_, k) => {
      const rainbow = k < rainbows;
      return { id: this.seq++, x: -6 + Math.random() * (VAULT_LENGTH - 12), z: -2.5 + Math.random() * 5, rainbow, gold: chest.times(rainbow ? VAULT_RAINBOW_GOBLIN_CHESTS : VAULT_GOBLIN_CHESTS), caught: false };
    });
    const chests = this.makeChests(VAULT_CHESTS, Math.random() < 0.5 ? 3 : 2);
    if (!DEMO) {
      const rainbowChests = chests.filter((c) => c.rainbow);
      rainbowChests[Math.floor(Math.random() * rainbowChests.length)].candle = this.rollCandle(true);
    }
    this.vault = { chests, coins, goblins, hero, gold: new Decimal(0) };
    this.addBuff({ id: 'vault', t: Infinity, dur: Infinity, dps: 1, click: 1, gold: 1 });
    this.vaultOn = true;
    this.events.push({ t: 'vault', on: true, gold: new Decimal(0) });
  }

  /** Chests spread over the floor, kept apart from each other; the vault's worth shared out (a Rainbow Chest counts many). */
  private makeChests(n: number, rainbows: number): VaultChest[] {
    const worth = floorGold(this.s.floor).times(TRASH * VAULT_PAY * this.goldMult() * this.goblinKing()).times(n / VAULT_CHESTS);
    const each = worth.div(n - rainbows + rainbows * RAINBOW_CHEST_WEIGHT);
    const out: VaultChest[] = [];
    for (let k = 0; k < n; k++) {
      let best = { x: 0, z: 0 };
      let bestD = -1;
      for (let tries = 0; tries < 16; tries++) {
        // (The last stretch of the hall is left clear, in front of the way out.)
        const p = { x: -8.5 + Math.random() * (VAULT_LENGTH - 10), z: -2.7 + Math.random() * 5.4 };
        const d = Math.min(99, ...out.map((c) => Math.hypot(c.x - p.x, (c.z - p.z) * 1.6)));
        if (d > bestD) {
          bestD = d;
          best = p;
        }
      }
      const rainbow = k < rainbows;
      out.push({ id: this.seq++, ...best, rainbow, gold: each.times(rainbow ? RAINBOW_CHEST_WEIGHT : 1), open: false });
    }
    return out;
  }

  /** Your vault hero reached a chest: it bursts open and pays out. Opening the last one pays a bonus on top. */
  openChest(id: number) {
    const v = this.vault;
    const c = v?.chests.find((x) => x.id === id);
    if (!v || !c || c.open) return false;
    c.open = true;
    this.earn(c.gold);
    v.gold = v.gold.plus(c.gold);
    this.events.push({ t: 'chest', id, gold: c.gold, rainbow: c.rainbow, candle: c.candle });
    if (c.candle !== undefined) this.giveCandle(c.candle, 'vault');
    if (v.chests.every((x) => x.open)) {
      const bonus = v.chests.reduce((sum, x) => sum.plus(x.gold), new Decimal(0)).times(VAULT_ALL_BONUS);
      this.earn(bonus);
      v.gold = v.gold.plus(bonus);
      this.events.push({ t: 'vaultAll', gold: bonus });
    }
    return true;
  }

  /** A loose coin on the vault floor, scooped up in passing. */
  pickCoin(id: number) {
    const v = this.vault;
    const c = v?.coins.find((x) => x.id === id);
    if (!v || !c || c.taken) return false;
    c.taken = true;
    this.earn(c.gold);
    v.gold = v.gold.plus(c.gold);
    this.events.push({ t: 'vaultCoin', id, gold: c.gold });
    return true;
  }

  /** A goblin caught in the vault: gold only (they don't count as catches, and there's no prize to roll). */
  catchVaultGoblin(id: number) {
    const v = this.vault;
    const g = v?.goblins.find((x) => x.id === id);
    if (!v || !g || g.caught) return false;
    g.caught = true;
    this.earn(g.gold);
    v.gold = v.gold.plus(g.gold);
    this.events.push({ t: 'vaultGoblin', id, gold: g.gold, rainbow: g.rainbow });
    return true;
  }

  /** Out through the exit portal (whenever you like). */
  leaveVault() {
    if (!this.vault) return false;
    this.closeVault();
    return true;
  }

  private closeVault(instant = false) {
    this.vaultOn = false;
    this.s.buffs = this.s.buffs.filter((b) => b.id !== 'vault');
    this.invalidate();
    // The floor's own monsters climb back up the stairs.
    this.monsters = this.stash.map((m) => ({ ...m, arrive: m.boss ? 1.5 : 0.7 }));
    this.stash = [];
    this.spawnT = 0.3;
    this.events.push({ t: 'vault', on: false, gold: this.vault?.gold ?? new Decimal(0), instant });
    // A candle still in a shut chest comes out with you.
    const unopened = this.vault?.chests.find((c) => c.candle !== undefined && !c.open)?.candle;
    if (unopened !== undefined) this.giveCandle(unopened, 'vault');
    this.vault = null;
  }

  /** Modifiers on this floor's boss. */
  bossMods(floor = this.s.floor) {
    return modsFor(floor);
  }

  private spawnBoss() {
    const def = bossFor(this.s.floor);
    const mods = [...this.bossMods()];
    const bite = this.modBite();
    const giant = mods.includes('giant');
    const zone = this.s.floor % 10 === 0 && this.s.floor >= DESCEND_FLOOR ? TUNE.zoneBoss : 1;
    const first = this.s.floor <= 10 ? 0.5 : this.s.floor < DESCEND_FLOOR ? 0.5 : 1;
    const champ = this.goldBoss(this.s.floor);
    // Gold bosses from goldBossFrom are soul bosses at their floor's usual strength, so bad luck never walls a push.
    const champHp = champ && this.s.floor < TUNE.goldBossFrom ? CHAMP_BOSS_HP : 1;
    // Bosses toughen over the first floors (from bossHpFrom to bossHp by floor bossRamp): the opening stays gentle, and
    // further down they're the walls you go back and grow stronger for.
    const toughness = TUNE.bossHpFrom + (TUNE.bossHp - TUNE.bossHpFrom) * Math.min(1, (this.s.floor - 1) / TUNE.bossRamp);
    const wither = this.witherMult();
    const hp = floorHp(this.s.floor).times(toughness * zone * first * (giant ? 1 + 2 * bite : 1) * champHp * wither);
    const m: Monster = { id: this.seq++, def, hp, max: hp, boss: true, arrive: 1.5, mods, champ, ...(def.move === 'emerge' ? RISING_SPOT : this.spot(true)) };
    this.monsters.push(m);
    let time = BOSS_TIME + this.bossTimeBonus();
    if (mods.includes('enraged')) time *= 1 - 0.5 * bite;
    if (giant || champHp > 1) time *= 1.5;
    this.bossTimeMax = time;
    this.bossTime = time;
    this.events.push({ t: 'spawn', id: m.id });
  }

  /** Is this floor's boss gold? From goldBossFrom, each boss floor has a number of its own for the run (from the run's
   *  seed, so a reload can't fish for one) and is gold while that number is under the champion chance: asked every time
   *  the boss comes, so a Soulcaller level bought below a boss can make it gold. Once gold it stays gold until beaten
   *  (a respec can't take it away), and once beaten it pays no more this run. Before goldBossFrom, now and then on a
   *  boss floor you've beaten before, so it never stands in new ground's way. */
  private goldBoss(floor: number) {
    if (!this.championsOn()) return false;
    if (floor < TUNE.goldBossFrom) return floor < this.s.bestFloor && Math.random() < (this.debugCards ? 0.34 : CHAMP_BOSS_CHANCE);
    // (true: gold and waiting to be beaten; false: beaten this run.)
    const known = this.s.goldBosses[floor];
    if (known !== undefined) return known;
    if (!GOLD_BOSS_SURE(floor) && seeded(this.s.runSeed, floor) >= this.goldBossChance()) return false;
    this.s.goldBosses[floor] = true;
    return true;
  }

  /** Souls a champion boss on this floor pays, as Clicker Heroes' primal bosses do: its own times the Pit Lord, plus
   *  the pull's 20 × Pit Lord × ((1 + pull)^(floor / 5 − 20) − 1), which compounds with depth. */
  champSouls(floor: number) {
    const pitlord = 1 + 10 * this.boundLv('pitlord') ** 2;
    const pulled = 20 * pitlord * ((1 + this.pull()) ** Math.max(0, floor / 5 - 20) - 1);
    return Math.floor(bossSouls(floor) * pitlord + pulled);
  }

  goldBossChance() {
    return TUNE.goldBossChance + (1 - TUNE.goldBossChance) * Math.min(1, legendShare(this.legendLv('soulcaller')) * this.boundBoost('golem'));
  }

  /** The Hourglass's extra seconds on every boss. */
  bossTimeBonus() {
    return hourglassSeconds(this.legendLv('hourglass'), this.boundBoost('ent'));
  }

  /** The Wither's share of boss health left. */
  witherMult() {
    return 1 - witherShare(this.legendLv('wither'), this.boundBoost('troll'));
  }

  /** Share of companion damage an armored boss shrugs off. */
  armor() {
    return 0.75 * this.modBite();
  }

  /** Share of a splitting boss's health each of its halves comes back with. */
  halfShare() {
    return 0.5 * this.modBite() + 0.25 * (1 - this.modBite());
  }

  /** Share of its health a regenerating boss heals per second. */
  regen() {
    return 0.03 * this.modBite();
  }

  monster(id: number) {
    return this.monsters.find((m) => m.id === id);
  }

  /** Damage a monster; returns overflow past its death. */
  private damage(m: Monster, amount: Decimal, kind: HitKind, x?: number, y?: number, tier?: CritTier): Decimal {
    if (this.downed > 0) return new Decimal(0);
    if (m.boss) {
      amount = amount.times(this.c.parts.boss);
      if (kind === 'dps' && m.mods.includes('armored')) {
        // Overkill passed on from a dead monster keeps its full value; only the boss's share is cut.
        amount = amount.times(1 - this.armor());
      }
    }
    m.hp = m.hp.minus(amount);
    // The number shown is the whole hit, overkill included: one-shotting a weak monster should look like it.
    if (kind === 'dps') this.dpsShown.set(m.id, (this.dpsShown.get(m.id) ?? new Decimal(0)).plus(amount));
    else this.events.push({ t: 'hit', id: m.id, amount, kind, x, y, tier });
    if (m.hp.lte(0)) {
      // How many times over this hit killed it (the Ronin's card luck).
      this.kill(m, kind, amount.div(m.max).toNumber());
      return m.hp.neg();
    }
    return new Decimal(0);
  }

  private kill(m: Monster, by: HitKind, overkill = 1) {
    const i = this.monsters.indexOf(m);
    if (i < 0) return;
    this.monsters.splice(i, 1);
    const shown = this.dpsShown.get(m.id);
    if (shown) {
      // A monster the party kills in one tick shows a whole volley's worth, like the numbers on monsters that last.
      this.events.push({ t: 'hit', id: m.id, amount: Decimal.max(shown, this.dps().times(DPS_SHOWN_EVERY)), kind: 'dps' });
      this.dpsShown.delete(m.id);
    }
    // A splitting boss pays nothing until its last half falls, which drops the lot (what the body and both halves are
    // worth).
    const halvesLeft = m.half && this.monsters.some((x) => x.half);
    const pays = !(m.boss && ((m.mods.includes('split') && !m.half) || halvesLeft));
    const gold = pays ? this.monsterGold(m).times(m.half ? 3 : 1) : new Decimal(0);
    if (pays) this.dropGold(gold, m);
    if (this.sweeping?.floor === this.s.floor) this.sweeping.gold = this.sweeping.gold.plus(gold);
    this.s.kills++;
    this.killAcc++;
    if (m.champ && !m.half) this.s.champions++;
    this.events.push({ t: 'kill', id: m.id, gold, boss: m.boss, by, champ: m.champ });
    if (!m.boss) this.rollCard(this.slay(m.def, this.s.floor, !!m.champ), !!m.champ, 'kill', false, overkill);
    if (m.boss && m.mods.includes('split') && !m.half) {
      // Two halves climb out of the body; the clock keeps running.
      const mods = m.mods.filter((x) => x !== 'split');
      const halves = [-1, 1].map((side): Monster => ({
        id: this.seq++, def: m.def, hp: m.max.times(this.halfShare()), max: m.max.times(this.halfShare()), boss: true, half: true, arrive: 0.4, mods, champ: m.champ,
        x: m.x + side * 1.1, z: m.z - side * 1,
      }));
      this.monsters.push(...halves);
      this.events.push({ t: 'split', id: m.id, into: [halves[0].id, halves[1].id] });
      for (const h of halves) this.events.push({ t: 'spawn', id: h.id });
      return;
    }
    if (m.boss && this.monsters.some((x) => x.boss)) return;
    if (m.boss) {
      // Only a boss beaten for the first time this run pays souls or counts toward trophies, so going
      // back to farm one doesn't.
      const firstWin = this.s.floor >= this.s.maxFloor;
      if (firstWin) this.s.bosses++;
      const firstClear = this.s.floor > this.s.bestCleared;
      let clutch: { left: number; gold: Decimal } | undefined;
      if (this.bossTime > 0 && this.bossTime <= CLUTCH_SECONDS) {
        const bonus = this.monsterGold(m).times(CLUTCH_GOLD - 1);
        this.earn(bonus);
        if (firstWin) this.s.clutches++;
        clutch = { left: this.bossTime, gold: bonus };
      }
      this.bossTime = 0;
      this.unlockNext();
      let souls: number | undefined;
      if (m.champ && this.s.floor >= TUNE.goldBossFrom && this.s.goldBosses[this.s.floor]) {
        souls = this.champSouls(this.s.floor);
        this.s.soulBossDone = true;
        this.s.bossSouls += souls;
        this.s.goldBosses[this.s.floor] = false;
      }
      this.events.push({ t: 'bossWin', floor: this.s.floor, first: firstClear, clutch, souls });
      if (this.s.floor > MARK_FROM && this.s.floor % 10 === 0 && this.s.floor > this.s.markBest) this.giveMark(this.s.floor);
      this.rollCard(this.slay(m.def, this.s.floor, !!m.champ), !!m.champ, 'kill', true, overkill);
      // The demo's last boss always leads down the stairs, where it ends.
      if (this.s.auto || this.demoOver()) this.enterFloor(this.s.floor + 1);
      else this.enterFloor(this.s.floor, false, false, BOSS_RESPAWN);
    } else if (!this.bossFloor()) {
      this.s.floorKills++;
      if (this.s.floorKills >= this.killsNeeded()) {
        this.unlockNext();
        const swept = this.sweeping?.floor === this.s.floor;
        if (swept) this.events.push({ t: 'sweep', floor: this.s.floor, gold: this.sweeping!.gold });
        // (A sweep announces itself, so it doesn't count as a 'cleared' floor change.)
        if (this.s.auto && this.s.floor + 1 <= this.s.maxFloor) this.enterFloor(this.s.floor + 1, false, !swept);
      }
    }
  }

  /** Strong enough to clear what's left of this floor at once (the toughest monster type counts for all of them).
   *  Only while auto-advancing: with auto off you're staying to farm the floor. */
  private canSweep() {
    if (!this.s.auto || this.bossFloor() || this.s.floorKills >= this.killsNeeded()) return false;
    const toughest = Math.max(...bandFor(this.s.floor).map((d) => d.hp));
    return this.dps().times(SWEEP_SECONDS).gte(floorHp(this.s.floor).times(this.floorLeft() * toughest * TRASH));
  }

  /** Testing only (the ?quick button, local only): win this floor as if you'd fought it, the
   *  monsters left (or its boss) killed for all they'd pay, and go on to the next. */
  devClearFloor() {
    const s = this.s;
    const floor = s.floor;
    // (Auto on just for this, so the win carries on down; it's put back after.)
    const auto = s.auto;
    this.downed = 0;
    s.auto = true;
    if (!this.bossFloor()) this.clearRest();
    else {
      if (!this.monsters.some((m) => m.boss)) this.spawnBoss();
      // (A splitting boss takes a few: each half has to die too.)
      for (let k = 0; k < 8 && s.floor === floor; k++) {
        const boss = this.monsters.find((m) => m.boss);
        if (boss) this.kill(boss, 'dps');
      }
    }
    s.auto = auto;
    this.bankAllDrops();
  }

  /** Testing only (the ?quick hour keys, local only): farm the floor you're on for this long, paid as time away is,
   *  with hunters out on expeditions that much further along. */
  devSkipTime(seconds: number) {
    for (const e of this.s.expeditions) if (e.pausedAt === undefined) e.start -= seconds * 1000;
    if (this.s.lastAttack) this.s.lastAttack -= seconds * 1000;
    this.bankAllDrops();
    return this.applyOffline(seconds);
  }

  /** How many times over the party could clear what's left of this floor in SWEEP_SECONDS (the Ronin's card luck). */
  private sweepOverkill() {
    const toughest = Math.max(...bandFor(this.s.floor).map((d) => d.hp));
    return this.dps().times(SWEEP_SECONDS).div(floorHp(this.s.floor).times(TRASH * toughest * Math.max(1, this.floorLeft()))).toNumber();
  }

  /** Seconds between a sweep's kills. */
  sweepKillGap() {
    return SWEEP_KILL_GAP * 0.9 ** this.boundLv('frost');
  }

  /** A floor the party outclasses: what it still needs comes in at once, then falls in a quick chain as it arrives. */
  private sweepStep(dt: number) {
    const s = this.s;
    let sweep = this.sweeping;
    if (sweep && (sweep.floor !== s.floor || !s.auto)) sweep = this.sweeping = null;
    if (!sweep) {
      if (!this.canSweep()) return;
      const overkill = this.sweepOverkill();
      for (let k = this.monsters.length; k < this.floorLeft(); k++) this.spawn(SWEEP_WALK_IN, true);
      sweep = this.sweeping = { floor: s.floor, overkill, wait: SWEEP_WALK_IN, gold: new Decimal(0) };
    }
    sweep.wait -= dt;
    while (sweep.wait <= 0 && this.sweeping === sweep && s.floor === sweep.floor) {
      const next = this.focus();
      if (!next) {
        sweep.wait = 0;
        break;
      }
      // (The number shown is the whole hit, as with any one-shot.)
      this.dpsShown.set(next.id, next.max.times(Math.max(1, sweep.overkill)));
      this.kill(next, 'dps', sweep.overkill);
      sweep.wait += this.sweepKillGap();
    }
  }

  /** Testing only: clear the floor in one go, the monsters on the field killed and the rest paid out as if they had. */
  private clearRest() {
    const s = this.s;
    const floor = s.floor;
    this.sweeping = null;
    const overkill = this.sweepOverkill();
    for (const m of [...this.monsters]) {
      if (s.floor !== floor) return;
      this.kill(m, 'dps', overkill);
    }
    if (s.floor !== floor || s.floorKills >= this.killsNeeded()) return;
    const left = this.killsNeeded() - s.floorKills;
    for (let k = 0; k < left; k++) this.rollCard(this.slay(pickMonster(floor), floor), false, 'sweep', false, overkill);
    const gold = Decimal.max(1, floorGold(floor).times(TRASH)).times(this.goldMult()).ceil().times(left);
    this.earn(gold);
    s.kills += left;
    this.killAcc += left;
    s.floorKills = this.killsNeeded();
    this.events.push({ t: 'sweep', floor, gold });
    this.unlockNext();
    // (A sweep announces itself, so it doesn't count as a 'cleared' floor change.)
    if (s.auto && floor + 1 <= s.maxFloor) this.enterFloor(floor + 1);
  }

  private unlockNext() {
    const s = this.s;
    s.bestCleared = Math.max(s.bestCleared, s.floor);
    s.cycleBest = Math.max(s.cycleBest, s.floor + 1);
    if (s.floor + 1 > s.maxFloor) {
      s.maxFloor = s.floor + 1;
      s.peakKills = 0;
      s.bestFloor = Math.max(s.bestFloor, s.maxFloor);
    }
  }

  /** The party's damage, dealt in blows: while there's a monster to fight, the party's damage piles up, and each
   *  companion swings now and then for its share of what piled up since its last swing (at the front monster mostly; for
   *  your hero, what it's attacking). The blow lands HIT_DELAY later, and what the target doesn't need goes on down
   *  the line, so the party deals exactly its damage per second, in visible hits. */
  private companionsFight(dt: number) {
    // (During a sweep the chain does the killing.)
    const focus = this.sweeping ? undefined : this.focus();
    const dps = this.dps();
    if (focus && dps.gt(0)) {
      // The tally dwarfs what the party deals now (its damage fell: a respec, a buff gone): count from here, or the
      // little it adds each tick rounds away and nobody hurts anything.
      if (this.dealt.gt(dps.times(1e6))) {
        this.swungAt = this.swungAt.map((mark) => Decimal.max(mark.minus(this.dealt), dps.times(-(SWING_GAP + SWING_SPREAD + 1))));
        this.dealt = new Decimal(0);
      }
      this.dealt = this.dealt.plus(dps.times(dt));
      const hero = this.heroIndex();
      const arrived = this.monsters.filter((m) => m.arrive <= 0);
      for (let i = 0; i < COMPS.length; i++) {
        const share = this.c.shares[i];
        if (!share || (this.swingT[i] -= dt) > 0) continue;
        this.swingT[i] = SWING_GAP + Math.random() * SWING_SPREAD;
        // (Capped at a few seconds' worth, for a companion just hired or back from the hero's side.)
        const amount = Decimal.min(this.dealt.minus(this.swungAt[i]), dps.times(SWING_GAP + SWING_SPREAD + 1)).times(share);
        this.swungAt[i] = this.dealt;
        const pointed = i === hero && this.heroTarget !== null ? this.monster(this.heroTarget) : undefined;
        const target = pointed ?? (Math.random() < 0.7 || arrived.length < 2 ? focus : arrived[Math.floor(Math.random() * arrived.length)]);
        const delay = HIT_DELAY[COMPS[i].attack];
        this.blows.push({ id: target.id, amount: amount.times(damageRoll()), t: delay });
        this.events.push({ t: 'swing', comp: i, id: target.id, delay });
      }
    }
    if (!this.blows.length) return;
    for (const blow of this.blows) blow.t -= dt;
    const landed = this.blows.filter((blow) => blow.t <= 0);
    if (!landed.length) return;
    this.blows = this.blows.filter((blow) => blow.t > 0);
    for (const blow of landed) {
      let left = blow.amount;
      let m = this.monster(blow.id) ?? this.focus();
      for (let k = 0; k < 20 && m && left.gt(0); k++) {
        left = this.damage(m, left, 'dps');
        m = this.focus();
      }
    }
  }

  /** The monster your companions are hitting: the one that's been around longest. */
  focus(): Monster | undefined {
    return this.monsters.find((m) => m.arrive <= 0);
  }

  /** Click a monster (or, if it's gone, whatever's in front). `x, y` are screen coords for numbers. */
  click(id: number | null, x: number, y: number, auto = false, flurry = false) {
    // (One still coming up the stairs can't be hit yet: the click goes to the front monster, as on empty floor.)
    const picked = id !== null ? this.monster(id) : undefined;
    const target = (picked && picked.arrive <= 0 ? picked : undefined) ?? this.focus();
    if (!target || this.downed > 0) return new Decimal(0);
    if (!auto) {
      // Flurry's clicks are on top of your own, so they don't wait for the hand's cooldown.
      if (!flurry) {
        if (this.manualCd > 0) return new Decimal(0);
        this.manualCd = 1 / MANUAL_RATE;
        this.streak = this.sinceAttack <= STREAK_GAP ? Math.min(STREAK_CAP, this.streak + 1) : 1;
        this.sinceAttack = 0;
        this.s.lastAttack = this.now();
      }
    }
    const crit = Math.random() < this.critChance();
    const fever = this.s.buffs.some((b) => b.id === 'fever');
    const roll = damageRoll();
    const amount = this.clickDamage().times((crit ? this.critMult() : 1) * roll);
    const tier = crit ? critTier(roll) : undefined;
    const others = this.cleave() > 0 ? this.monsters.filter((m) => m !== target && m.arrive <= 0) : [];
    this.damage(target, amount, auto ? (crit ? 'autoCrit' : 'auto') : crit ? 'crit' : fever ? 'fever' : 'click', x, y, tier);
    for (const m of others) if (this.monsters.includes(m)) this.damage(m, amount.times(this.cleave()), 'cleave');
    // (Your own: the Phantom Blade's aren't attacks of yours, so they'd outnumber Attacks.)
    if (crit && !auto) this.s.crits++;
    if (!auto) {
      this.s.clicks++;
      this.events.push({ t: 'click', crit, x, y });
      if (fever) this.pushRampage();
      else if (this.rampageUnlocked()) {
        let fill = 1 / FEVER_CLICKS;
        for (const e of this.effects()) if (e.t === 'fever' && e.fill) fill *= e.fill;
        this.s.fervor = Math.min(1, this.s.fervor + fill);
      }
    }
    return amount;
  }

  /** Your hero: the companion you picked, or the first one you hired if that one's gone. -1 for none (before your
   *  first hire, or when you've chosen to go without). */
  heroIndex() {
    if (this.vault) return this.vault.hero;
    // Up in the Keep someone always walks for you, even fresh from an ascent with nobody hired yet.
    if (this.s.inKeep) return this.s.hero >= 0 && this.inParty(this.s.hero) ? this.s.hero : COMPS.findIndex((_, i) => this.inParty(i));
    if (this.s.hero < 0) return -1;
    // A hero away hunting leaves you without one (not someone else) until it's back.
    if (this.away(this.s.hero)) return -1;
    if (this.s.owned[this.s.hero] > 0) return this.s.hero;
    return this.s.owned.findIndex((n, k) => n > 0 && !this.away(k));
  }

  /** Pick a companion as your hero; picking the one you already have means no hero at all. */
  setHero(i: number) {
    if (this.heroIndex() === i) {
      this.s.hero = -1;
      return true;
    }
    if (this.s.owned[i] === 0 || this.away(i)) return false;
    this.s.hero = i;
    return true;
  }

  /** Phantom Blade attacks a second: none until the Squire's first trait, then a slow start, faster with companion
   *  traits. */
  autoRate() {
    if (!this.abilityUnlocked('blade')) return 0;
    let rate = this.c.autoBase;
    for (const b of this.s.buffs) rate *= b.blade ?? 1;
    return rate;
  }

  /** Keep attacking through a Rampage and it climbs to its top tier, with a little more time. */
  private pushRampage() {
    if (this.rampageTier >= RAMPAGE_STEPS.length) return;
    if (++this.rampageClicks < RAMPAGE_STEPS[this.rampageTier]) return;
    this.rampageTier++;
    const b = this.s.buffs.find((x) => x.id === 'fever');
    if (b) {
      b.dps = this.feverMult();
      b.t += RAMPAGE_EXTEND;
      b.dur += RAMPAGE_EXTEND;
    }
    this.s.rampage = Math.max(this.s.rampage, this.rampageTier);
    this.invalidate();
    this.events.push({ t: 'rampage', tier: this.rampageTier, click: this.feverMult() });
  }

  rampageUnlocked() {
    return this.abilityUnlocked('rampage');
  }

  /** The meter is full and waiting to be unleashed. */
  rampageReady() {
    return this.rampageUnlocked() && this.s.fervor >= 1 && !this.s.buffs.some((b) => b.id === 'fever');
  }

  /** Unleash a full Rampage meter (the player's call: save it for a boss, or spend it now). */
  unleashRampage() {
    if (!this.rampageReady()) return false;
    this.startFever();
    return true;
  }

  /** Seconds a Rampage lasts (before attacking through it adds a little). */
  rampageDuration() {
    let dur = FEVER_TIME;
    for (const e of this.effects()) if (e.t === 'fever' && e.dur) dur *= e.dur;
    return dur + this.spiritSeconds('rampage');
  }

  /** Seconds a button ability lasts. */
  abilityDuration(id: AbilityId) {
    return (ABILITY_BY_ID.get(id)?.dur ?? 0) + this.spiritSeconds(id);
  }

  /** Seconds the Spirit that lengthens this ability adds to it. */
  private spiritSeconds(id: AbilityId) {
    const spirit = LEGENDS.find((d) => d.lengthens?.ability === id);
    return spirit ? spirit.lengthens!.secs * this.legendLv(spirit.id) : 0;
  }

  private startFever() {
    this.rampageTier = 0;
    this.rampageClicks = 0;
    const dur = this.rampageDuration();
    this.s.fevers++;
    this.addBuff({ id: 'fever', t: dur, dur, dps: this.feverMult(0), click: 1, gold: 1 });
    this.events.push({ t: 'fever', on: true });
  }

  private addBuff(b: Buff) {
    const old = this.s.buffs.findIndex((x) => x.id === b.id);
    if (old >= 0) this.s.buffs.splice(old, 1);
    this.s.buffs.push(b);
    this.invalidate();
  }

  // ---------- shop ----------

  /** Hire levels of a companion: as many as the buy mode says, or exactly `count`. */
  buyComp(i: number, count?: number) {
    if (!this.compUnlocked(i) || this.away(i)) return false;
    const { n, cost } = count ? { n: count, cost: this.compCost(i, count) } : this.compQuote(i);
    if (this.s.gold.lt(cost)) return false;
    this.s.gold = this.s.gold.minus(cost);
    this.s.owned[i] += n;
    if (this.s.owned[i] > (this.s.bestLevel[i] ?? 0)) this.s.bestLevel[i] = this.s.owned[i];
    if (this.s.owned[i] >= EXPEDITION_LEVEL && !this.s.tripReady.includes(i)) {
      this.s.tripReady.push(i);
      // The first one opens expeditions (its own toast); each one after is told once.
      if (!this.s.tripsOpen) {
        this.s.tripsOpen = true;
        this.events.push({ t: 'tripsOpen', comp: i });
      } else this.events.push({ t: 'tripReady', comp: i });
    }
    this.invalidate();
    this.events.push({ t: 'buyComp', comp: i, n, ...(this.autoBuying ? { auto: true } : {}) });
    return true;
  }

  buyUpg(id: string) {
    const u = UPG_BY_ID.get(id);
    if (!u || this.owned.has(id)) return false;
    const cost = this.upgCost(u);
    if (this.s.gold.lt(cost)) return false;
    this.s.gold = this.s.gold.minus(cost);
    this.s.upgrades.push(id);
    this.owned.add(id);
    if (!this.known.has(id)) {
      this.known.add(id);
      this.s.upgradesKnown.push(id);
    }
    const ability = ABILITY_BY_UPGRADE.get(id);
    if (ability) {
      const first = !this.s.abilitiesFound.includes(ability.id);
      if (first) this.s.abilitiesFound.push(ability.id);
      this.events.push({ t: 'ability', id: ability.id, unlocked: true, first });
    }
    this.invalidate();
    this.events.push({ t: 'buyUpg', id, ...(this.autoBuying ? { auto: true } : {}) });
    return true;
  }

  /** Purser's Buy all: every affordable upgrade, cheapest first. */
  buyAllUpgs(onlyKnown = false) {
    let n = 0;
    for (const u of this.shopUpgrades()) {
      if (onlyKnown && !this.known.has(u.id)) continue;
      if (this.s.gold.lt(this.upgCost(u))) break;
      if (this.buyUpg(u.id)) n++;
    }
    return n;
  }

  private reqMet(r: Req): boolean {
    const s = this.s;
    switch (r.t) {
      case 'owned': return s.owned[r.comp] >= r.n;
      case 'floor': return s.maxFloor >= r.n;
      case 'raids': return s.raids >= r.n;
      case 'trophies': return s.trophies.length >= r.n;
      case 'fevers': return s.fevers >= r.n;
    }
  }

  shopUpgrades(): UpgDef[] {
    return UPGRADES.filter((u) => !this.owned.has(u.id) && this.reqMet(u.req) && (!u.needs || this.abilityUnlocked(u.needs))).sort((a, b) => a.cost - b.cost);
  }

  // ---------- treasure goblins ----------

  catchRaid(): boolean {
    const r = this.raid;
    if (!r) return false;
    this.raid = null;
    this.s.raids++;
    if (r.rainbow) this.s.rainbows++;
    if (this.cardRoll(r.rainbow ? CARD_ODDS.rainbow : CARD_ODDS.goblin)) this.giveCard(r.rainbow ? RAINBOW_CARD : GOBLIN_CARD, false, 'raid');
    if (r.rainbow && (this.debugRainbow || Math.random() < VAULT_CHANCE)) {
      this.events.push({ t: 'raidCatch', id: r.id, reward: 'vault' });
      // The gold on the floor doesn't wait out the slow motion: it all flies up to the bank.
      this.bankAllDrops('sweep');
      // Everything slows while you choose who goes in.
      if (!this.vaultPick) {
        this.vaultPick = true;
        this.events.push({ t: 'vaultPick' });
      }
      this.scheduleRaid();
      return true;
    }
    if (r.rainbow) {
      const amount = floorGold(this.s.floor).times(this.goldMult() * this.goblinKing() * RAINBOW_HAUL * (10 + Math.random() * 10));
      this.earn(amount);
      this.events.push({ t: 'raidCatch', id: r.id, reward: 'rainbow', amount });
      this.scheduleRaid();
      return true;
    }
    const reward = this.rollReward();
    let effect = 1;
    for (const e of this.effects()) if (e.t === 'raid' && e.effect) effect *= e.effect;
    const ev: GameEvent = { t: 'raidCatch', id: r.id, reward };
    if (reward === 'plunder') {
      // One to two floors' worth of kills: a nice haul, not a reason to stop playing and wait for goblins.
      const amount = floorGold(this.s.floor).times(this.goldMult() * this.goblinKing() * (10 + Math.random() * 10));
      this.earn(amount);
      ev.amount = amount;
    } else {
      const b = this.rewardBuff(reward, effect);
      this.addBuff(b);
      ev.buff = b;
    }
    this.events.push(ev);
    this.scheduleRaid();
    return true;
  }

  /** The Wish's cut of goblin and vault gold. */
  goblinKing() {
    return 1 + 0.5 * this.legendLv('goblinking');
  }

  private rollReward(): RaidReward {
    // The big damage ones are the rare ones; the crit ones only once you have crits.
    const odds: [RaidReward, number][] = this.abilityUnlocked('crit')
      ? [['plunder', 0.3], ['horde', 0.25], ['bloodlust', 0.15], ['deadeye', 0.11], ['brutal', 0.11], ['heartstorm', 0.08]]
      : [['plunder', 0.35], ['horde', 0.3], ['bloodlust', 0.25], ['heartstorm', 0.1]];
    let r = Math.random();
    for (const [reward, chance] of odds) if ((r -= chance) < 0) return reward;
    return 'plunder';
  }

  private rewardBuff(reward: RaidReward, effect: number): Buff {
    const b = (id: Buff['id'], t: number, dps: number, click: number, gold: number): Buff => ({ id, t: t * effect, dur: t * effect, dps, click, gold });
    switch (reward) {
      case 'bloodlust': return b('bloodlust', 7, 7, 1, 1);
      case 'heartstorm': return b('heartstorm', 7, 1, 77, 1);
      case 'soulstorm': return b('soulstorm', 6, 666, 666, 1);
      case 'deadeye': return { ...b('deadeye', 10, 1, 1, 1), crit: 1 };
      case 'brutal': return { ...b('brutal', 10, 1, 1, 1), critMult: 3 };
      default: return b('horde', 30, 1, 1, 7);
    }
  }

  private scheduleRaid() {
    let f = (1 + 2 * legendShare(this.legendLv('lure')) * this.boundBoost('thing'));
    for (const e of this.effects()) if (e.t === 'raid' && e.freq) f *= e.freq;
    this.s.raidTimer = this.debugRainbow ? 5 : (RAID_MIN + Math.random() * (RAID_MAX - RAID_MIN)) / f;
  }

  private spawnRaid() {
    const from = Math.random() < 0.5 ? -1 : 1;
    // Your first goblin is always an ordinary one; rainbows only turn up once you know what to do with a goblin.
    const rainbow = this.debugRainbow || (this.s.raids > 0 && Math.random() < RAINBOW_CHANCE);
    // The first rainbow goblin lingers, so it's caught rather than missed.
    const stay = rainbow && this.s.rainbows === 0 ? RAID_STAY * 1.8 : RAID_STAY;
    this.raid = { id: this.seq++, from, t: 0, stay, rainbow };
    if (rainbow) this.s.rainbowSeen = true;
    this.events.push({ t: 'raidSpawn', id: this.raid.id, from, rainbow });
  }

  // ---------- prestige ----------

  /** Companion levels bought this run. */
  runLevels() {
    return this.s.owned.reduce((a, b) => a + b, 0);
  }

  /** Souls an ascent would pay right now: this run's levels and gold bosses. */
  pendingSouls() {
    return Math.floor(this.runLevels() / TUNE.levelsPerSoul) + this.s.bossSouls;
  }

  /** The boss floor a run has to reach before the way up opens. (After that, an ascent needs new souls, which only
   *  come from floors deeper than you've gathered from before.) */
  ascendFloor() {
    return DESCEND_FLOOR;
  }

  descendOpen() {
    return this.s.maxFloor >= this.ascendFloor();
  }

  canDescend() {
    return this.descendOpen() && this.pendingSouls() >= 1;
  }

  descend() {
    if (DEMO) return false;
    // As before awakening, hunters are called home first, so what they found is seen before the run resets.
    if (!this.canDescend() || this.s.expeditions.length) return false;
    const gained = this.pendingSouls();
    this.s.ascents.push({ time: this.s.runTime, floor: this.s.maxFloor, souls: gained });
    this.s.souls += gained;
    this.s.descents++;
    if (this.s.descents === AUTO_HIRE_ASCENTS) this.events.push({ t: 'autoHireOpen' });
    this.s.lastAscent = Math.max(this.s.lastAscent, this.s.maxFloor);
    this.s.bossSouls = 0;
    this.s.freeReroll = true;
    this.resetRun();
    this.events.push({ t: 'descend', souls: gained });
    return true;
  }

  /** Back to the top: gold, companions and upgrades go; souls and trophies stay. */
  private resetRun() {
    const s = this.s;
    this.bankAllDrops();
    s.gold = new Decimal(0);
    s.runGold = new Decimal(0);
    s.owned = COMPS.map(() => 0);
    s.upgrades = [];
    s.buffs = [];
    s.cooldowns = {};
    s.fervor = 0;
    this.stash = [];
    this.vaultOn = false;
    this.vault = null;
    this.vaultPick = false;
    this.rampageTier = 0;
    s.revealed = 0;
    s.runTime = 0;
    s.runActive = 0;
    s.runCandleTime = 0;
    s.auto = true;
    this.owned.clear();
    // (The old run's damage tally is far too big for a new party's first blows to add to: they'd round away to nothing.)
    this.dealt = new Decimal(0);
    this.swungAt = COMPS.map(() => new Decimal(0));
    this.raid = null;
    this.scheduleRaid();
    s.maxFloor = 1;
    s.peakKills = 0;
    s.goldBosses = {};
    s.runSeed = freshSeed();
    this.invalidate();
    // Card sets carry a new run past their zones, paying what those floors would have.
    const start = this.setStart();
    if (start > 1) {
      let gold = new Decimal(0);
      for (let f = 1; f < start; f++) gold = gold.plus(floorGold(f).times(FLOOR_KILLS * TRASH));
      gold = gold.times(this.goldMult()).ceil();
      this.earn(gold);
      s.maxFloor = start;
      s.cycleBest = Math.max(s.cycleBest, start);
      this.events.push({ t: 'setStart', floor: start, gold });
    }
    this.enterFloor(start, true);
  }

  /** The floor a new run starts on: past every zone, in the order you meet them, whose card set in that zone's color
   *  there you've completed (up to the last color's first pass, floor 400). */
  setStart() {
    let floor = 1;
    for (let z = 0; z < ZONES.length * CORRUPTION.length; z++) {
      if (!this.setDone(z % ZONES.length, Math.floor(z / ZONES.length), false)) break;
      floor = (z + 1) * 10 + 1;
    }
    return floor;
  }

  soulsFree() {
    return this.s.souls - this.s.spentSouls;
  }

  /** Damage from souls: +`soulPower` each. */
  soulMult(free = this.soulsFree()) {
    return 1 + TUNE.soulPower * free + 0.11 * this.legendLv('hungry');
  }

  // ---------- Legends ----------

  legendLv(id: LegendId) {
    return this.s.legends[id] ?? 0;
  }

  legendsOwned() {
    return Object.keys(this.s.legends).length;
  }

  /** Legends open with your first ascent. */
  legendsOpen() {
    return this.s.descents > 0 || this.s.awakens > 0 || this.s.souls > 0;
  }

  summonPrice() {
    return this.lich(summonCost(this.legendsOwned()));
  }

  /** The Lich's discount on Spirit costs. */
  private lich(price: number) {
    const lv = this.boundLv('lich');
    return lv ? Math.max(1, Math.ceil(price * 0.95 ** lv)) : price;
  }

  legendMax(id: LegendId) {
    return LEGEND_BY_ID.get(id)!.maxLv ?? Infinity;
  }

  rerollPrice() {
    return this.s.freeReroll ? 0 : rerollCost(this.legendsOwned());
  }

  /** Three Legends you don't have yet, rolled from the save's seed so a reload can't fish for a better offer. */
  private pickOffer(roll: number): LegendId[] {
    const s = this.s;
    const left = LEGENDS.filter((d) => !(d.id in s.legends)).map((d) => d.id);
    // A reroll shows as many new faces as it can.
    const fresh = left.filter((id) => !s.legendOffer.includes(id));
    const pool = fresh.length >= OFFER_SIZE ? fresh : left;
    const pick: LegendId[] = [];
    for (let k = 0; pick.length < Math.min(OFFER_SIZE, pool.length); k++) {
      const id = pool[Math.floor(seeded(s.legendSeed, roll * 64 + k) * pool.length)];
      if (!pick.includes(id)) pick.push(id);
    }
    return pick;
  }

  private rollOffer() {
    const s = this.s;
    s.legendOffer = this.pickOffer(s.legendRolls++);
    // (Before your second ascent a respec undoes everything, rerolls too: the offer goes back to the first one.)
    if (!this.legendsOwned() && !(this.respecFree() && s.emptyOffer)) s.emptyOffer = { offer: [...s.legendOffer], rolls: s.legendRolls };
  }

  /** The first offer, before Legends open: what the circle will hold once they do. */
  previewOffer(): LegendId[] {
    return this.s.legendOffer.length ? (this.s.legendOffer as LegendId[]) : this.pickOffer(this.s.legendRolls);
  }

  /** The Legends on offer right now (rolled the first time you look). */
  legendOffer(): LegendId[] {
    if (this.legendsOpen() && !this.s.legendOffer.length && this.legendsOwned() < LEGENDS.length) this.rollOffer();
    return this.s.legendOffer as LegendId[];
  }

  summonLegend(id: LegendId) {
    if (DEMO) return false;
    const price = this.summonPrice();
    if (!this.legendOffer().includes(id) || this.soulsFree() < price) return false;
    this.spendSouls(price, true);
    this.s.legends[id] = 1;
    this.rollOffer();
    this.invalidate();
    this.events.push({ t: 'legend', id, lv: 1, summoned: true });
    return true;
  }

  rerollLegends() {
    if (DEMO) return false;
    const price = this.rerollPrice();
    if (!this.legendsOpen() || this.soulsFree() < price || this.legendsOwned() >= LEGENDS.length - OFFER_SIZE) return false;
    if (price) this.spendSouls(price, false);
    if (price && this.respecFree()) this.s.rerollSpent = (this.s.rerollSpent ?? 0) + price;
    this.s.freeReroll = false;
    this.rollOffer();
    return true;
  }

  legendLevelCost(id: LegendId) {
    return this.lich(legendCost(LEGEND_BY_ID.get(id)!, this.legendLv(id)));
  }

  /** The levels a buy of a Spirit gets and their price: up to `want` levels (-1: no limit) and its last, as many as your
   *  souls pay for (one, priced, when they can't pay for any). */
  legendBuy(id: LegendId, want: number) {
    const def = LEGEND_BY_ID.get(id)!;
    const lv = this.legendLv(id);
    const most = Math.max(1, Math.min(want > 0 ? want : Infinity, this.legendMax(id) - lv));
    const priceOf = (count: number) => this.lich(legendRunCost(def, lv, count));
    const free = this.soulsFree();
    // Doubling until a count is past what you can pay, then halving the gap down to the most you can.
    let paid = 1;
    let tooMany = 2;
    while (tooMany <= most && priceOf(tooMany) <= free) {
      paid = tooMany;
      tooMany *= 2;
    }
    tooMany = Math.min(tooMany, most + 1);
    while (tooMany - paid > 1) {
      const mid = Math.floor((paid + tooMany) / 2);
      if (priceOf(mid) <= free) paid = mid;
      else tooMany = mid;
    }
    return { levels: paid, price: priceOf(paid) };
  }

  levelLegend(id: LegendId, want = 1) {
    if (DEMO) return false;
    const lv = this.legendLv(id);
    if (!lv) return false;
    if (lv >= this.legendMax(id)) return false;
    const { levels, price } = this.legendBuy(id, want);
    if (this.soulsFree() < price) return false;
    this.spendSouls(price, true);
    this.s.legends[id] = lv + levels;
    this.invalidate();
    this.events.push({ t: 'legend', id, lv: lv + levels, summoned: false });
    return true;
  }

  legendMaxed(id: LegendId) {
    return this.legendLv(id) >= this.legendMax(id);
  }

  /** Souls a respec gives back: until your second ascent every one (rerolls too), RESPEC_REFUND of the Spirits' after
   *  (rounded up, so a small build isn't sent away for nothing). */
  respecBack() {
    return this.respecFree() ? this.s.legendSpent + (this.s.rerollSpent ?? 0) : Math.ceil(this.s.legendSpent * RESPEC_REFUND);
  }

  respecFree() {
    return this.s.descents <= 1;
  }

  /** Every Legend is let go, and respecBack() of the souls they took comes back. */
  respecLegends() {
    if (DEMO) return false;
    const s = this.s;
    if (!this.respecBack()) return false;
    if (this.respecFree()) s.freeReroll = true;
    s.spentSouls -= this.respecBack();
    s.legendSpent = 0;
    s.rerollSpent = 0;
    s.legends = {};
    if (s.emptyOffer) {
      s.legendOffer = [...s.emptyOffer.offer];
      s.legendRolls = s.emptyOffer.rolls;
    } else {
      s.legendOffer = [];
      this.rollOffer();
    }
    this.invalidate();
    return true;
  }

  /** `kept`: spent on a Legend (a respec refunds part of it), or gone for good (a reroll). */
  private spendSouls(n: number, kept: boolean) {
    this.s.spentSouls += n;
    if (kept) this.s.legendSpent += n;
  }

  /** Kills a normal floor needs. */
  killsNeeded() {
    return FLOOR_KILLS - Math.min(this.legendMax('thinning'), this.legendLv('thinning'));
  }

  /** No attack by hand for IDLE_AFTER seconds. */
  idle() {
    return this.sinceAttack >= IDLE_AFTER;
  }

  /** The Sleeper's boost to the party while idle. (Not the Phantom Blade: crits and the idle boost don't stack.) */
  sleeperMult() {
    return this.idle() ? 1 + sleeperBoost(this.legendLv('sleeper')) : 1;
  }

  /** The Unbroken's boost at the streak you're on. */
  unbrokenMult() {
    return 1 + 0.0001 * this.legendLv('unbroken') * this.streak;
  }

  /** Multipliers that change from moment to moment: the Sleeper while idle, the Unbroken with your streak. */
  private liveMult() {
    return this.sleeperMult() * this.unbrokenMult();
  }

  // ---------- Heartmarks ----------

  /** Companions a Heartmark can land at random: your party this run (or, with no one hired yet, everyone you could
   *  hire). */
  private markable() {
    const hired = COMPS.map((_, i) => i).filter((i) => this.s.owned[i] > 0);
    return hired.length ? hired : COMPS.map((_, i) => i).filter((i) => this.compUnlocked(i));
  }

  private giveMark(floor: number) {
    this.s.markBest = floor;
    const pool = this.markable();
    const comp = pool[Math.floor(Math.random() * pool.length)];
    this.s.marks[comp]++;
    this.invalidate();
    this.events.push({ t: 'mark', comp });
  }

  /** Each Heartmark's damage: MARK_POWER, and the Engraver's 2% a level on top (Clicker Heroes' Argaiv on gilds). */
  markPower() {
    return MARK_POWER + 0.02 * this.legendLv('engraver');
  }

  marksTotal() {
    return this.s.marks.reduce((a, b) => a + b, 0);
  }

  /** Move one of this companion's Heartmarks to someone else, at random. */
  rerollMark(from: number) {
    if (DEMO) return false;
    const pool = this.markable().filter((i) => i !== from);
    if (!this.s.marks[from] || !pool.length || this.soulsFree() < MARK_REROLL) return false;
    this.spendSouls(MARK_REROLL, false);
    const to = pool[Math.floor(Math.random() * pool.length)];
    this.s.marks[from]--;
    this.s.marks[to]++;
    this.invalidate();
    this.events.push({ t: 'mark', comp: to, from, moved: true });
    return true;
  }

  /** Bring one Heartmark to this companion, taken from someone else's at random. */
  moveMarkTo(to: number) {
    if (DEMO) return false;
    const from = COMPS.map((_, i) => i).filter((i) => i !== to && this.s.marks[i] > 0);
    if (!from.length || !this.compUnlocked(to) || this.soulsFree() < MARK_MOVE) return false;
    this.spendSouls(MARK_MOVE, false);
    const pick = from[Math.floor(Math.random() * from.length)];
    this.s.marks[pick]--;
    this.s.marks[to]++;
    this.invalidate();
    this.events.push({ t: 'mark', comp: to, from: pick, moved: true });
    return true;
  }

  // ---------- awakening ----------

  /** Every awakening needs TUNE.awakenFloor reached this cycle, and to pay at least one bound soul. */
  canAwaken() {
    if (!AWAKEN_ON) return false;
    if (this.s.cycleBest < TUNE.awakenFloor) return false;
    return this.pendingBound() >= 1;
  }

  /** Souls earned this cycle, the coming ascent's included (an awakening ascends too). */
  cycleSouls() {
    return this.s.souls + this.pendingSouls();
  }

  /** Bound souls in all for a cycle that earned this many souls: 5 for every power of ten. */
  boundFor(souls: number) {
    return souls >= 1 ? Math.floor(5 * Math.log10(souls)) : 0;
  }

  /** Bound souls an awakening would pay: what this cycle's souls are worth above the best before. */
  pendingBound() {
    return Math.max(0, this.boundFor(this.cycleSouls()) - this.s.boundEarned);
  }

  /** Souls this cycle needs for the next bound soul. */
  nextBoundAt() {
    return Math.ceil(10 ** ((Math.max(this.s.boundEarned, this.boundFor(this.cycleSouls())) + 1) / 5));
  }

  /** Give up souls, Spirits, Heartmarks and the run for bound souls; `respec` hands back every one spent on the Bound. */
  awaken(respec = false) {
    if (DEMO) return false;
    // Hunters have to be called home first, so what they found is seen before the cutscene.
    if (!this.canAwaken() || this.s.expeditions.length) return false;
    const s = this.s;
    const gained = this.pendingBound();
    // Gold still on the floor belongs to this cycle.
    this.bankAllDrops();
    s.soulsLifetime += this.cycleSouls();
    s.boundEarned += gained;
    s.awakens++;
    // The cycle it ends: every run since the last awakening, this one too, and the deepest floor any of them reached.
    let from = s.ascents.length;
    while (from > 0 && !s.ascents[from - 1].awakening) from--;
    const since = s.ascents.slice(from);
    const cycleTime = since.reduce((sum, a) => sum + a.time, s.runTime);
    s.ascents.push({ time: cycleTime, floor: Math.max(s.cycleBest, s.maxFloor), souls: 0, awakening: s.awakens, bound: gained });
    if (respec) s.bound = {};
    s.cycleBest = 0;
    s.lastAscent = 0;
    s.souls = 0;
    s.spentSouls = 0;
    s.legends = {};
    s.legendOffer = [];
    s.legendSpent = 0;
    s.marks = COMPS.map(() => 0);
    s.markBest = 0;
    s.bossSouls = 0;
    this.resetRun();
    this.events.push({ t: 'awaken', bound: gained });
    return true;
  }

  boundSpent() {
    let spent = 0;
    for (const b of BOUND) for (let l = 0; l < this.boundLv(b.id); l++) spent += boundCost(b, l);
    return spent;
  }

  boundFree() {
    return this.s.boundEarned - this.boundSpent();
  }

  boundPrice(id: BoundId) {
    return boundCost(BOUND_BY_ID.get(id)!, this.boundLv(id));
  }

  boundMaxed(id: BoundId) {
    const max = BOUND_BY_ID.get(id)!.max;
    return max !== undefined && this.boundLv(id) >= max;
  }

  buyBound(id: BoundId) {
    if (DEMO) return false;
    if (!BOUND_BY_ID.has(id) || this.boundMaxed(id) || this.boundFree() < this.boundPrice(id)) return false;
    this.s.bound[id] = this.boundLv(id) + 1;
    this.invalidate();
    this.events.push({ t: 'bound', id, lv: this.s.bound[id] });
    return true;
  }

  /** How hard depth pulls on champion souls: rises toward TUNE.pullCap with every bound soul ever earned. */
  pull() {
    const bound = this.s.boundEarned;
    return bound ? TUNE.pullFloor + (TUNE.pullCap - TUNE.pullFloor) * (1 - Math.exp(-bound / TUNE.pullScale)) : 0;
  }

  /** How many times its own souls a champion boss on this floor pays, the Pit Lord and the pull counted. */
  champSoulMult(floor: number) {
    return this.champSouls(floor) / bossSouls(floor);
  }

  /** A Spirit working harder for its Bound: +25% per level. */
  boundBoost(id: BoundId) {
    return 1 + 0.25 * this.boundLv(id);
  }

  // ---------- expeditions ----------

  /** Expeditions open the first time anyone reaches EXPEDITION_LEVEL. */
  tripsOpen() {
    return this.s.tripsOpen;
  }

  /** Out hunting right now (not with the party on its floor). */
  away(i: number) {
    return this.s.expeditions.some((e) => e.comp === i && e.pausedAt === undefined);
  }

  /** The hunter whose floor the party is on fights with them; anyone else whose floor it isn't goes back to hunting. */
  private meetHunters() {
    const now = this.now();
    for (const e of this.s.expeditions) {
      const here = !this.s.inKeep && this.s.floor === e.floor;
      if (here && e.pausedAt === undefined) {
        this.hunt(e);
        e.banked = this.tripKills(e, now);
        e.hunted = this.tripSeconds(e, now);
        e.pausedAt = now;
        this.invalidate();
        this.events.push({ t: 'hunterHere', comp: e.comp, on: true });
      } else if (!here && e.pausedAt !== undefined) {
        // (Its strength now: levels bought while it was here count from here on.)
        const dps = this.compDps(e.comp);
        if (dps.gt(0)) e.dps = dps.toString();
        e.start = now;
        e.pausedAt = undefined;
        this.invalidate();
        this.events.push({ t: 'hunterHere', comp: e.comp, on: false });
      }
    }
  }

  canSend(i: number) {
    return this.s.tripsOpen && this.s.owned[i] >= EXPEDITION_LEVEL && !this.s.expeditions.some((e) => e.comp === i) && !this.tripsFull();
  }

  /** Hunters that can be out at once: TRIPS_OUT, and one more a level of the Navigator. */
  tripCap() {
    return TRIPS_OUT + this.legendLv('navigator');
  }

  tripsFull() {
    return this.s.expeditions.length >= this.tripCap();
  }

  /** Send a companion to hunt a floor you've reached; it leaves the party (and takes its own damage) until it's back. */
  sendTrip(i: number, floor: number) {
    if (DEMO) return false;
    floor = Math.floor(floor);
    if (!this.canSend(i) || !(floor >= 1 && floor <= this.s.maxFloor)) return false;
    const dps = this.compDps(i);
    this.s.expeditions.push({ comp: i, floor, dps: dps.toString(), start: this.now() });
    this.s.tripsSent++;
    this.s.tripsMost = Math.max(this.s.tripsMost, this.s.expeditions.length);
    this.events.push({ t: 'tripSend', comp: i, floor });
    this.invalidate();
    return true;
  }

  /** Health of a boss on this floor at its plain strength (no modifiers, Spirits or champion bulk). */
  private plainBossHp(f: number) {
    const toughness = TUNE.bossHpFrom + (TUNE.bossHp - TUNE.bossHpFrom) * Math.min(1, (f - 1) / TUNE.bossRamp);
    return floorHp(f).times(toughness * (f % 10 === 0 && f >= DESCEND_FLOOR ? TUNE.zoneBoss : 1));
  }

  /** Health of a monster a hunter fights on this floor: the floor's crowd on average, or its boss. */
  private huntHp(f: number) {
    if (isBossFloor(f)) return this.plainBossHp(f);
    const band = bandFor(f);
    return floorHp(f).times(TRASH * band.reduce((sum, d) => sum + d.hp, 0) / band.length);
  }

  /** Kills a second a hunter with this damage makes on a floor: as fast as it kills, up to the sweep limit (bosses
   *  come one at a time). */
  tripRate(floor: number, dps: Decimal) {
    const cap = isBossFloor(floor) ? TRIP_BOSS_RATE : FLOOR_KILLS / TRIP_FLOOR_SECONDS;
    return Math.min(cap, dps.div(this.huntHp(floor)).toNumber());
  }

  /** The deepest floor a companion would hunt at full speed (its suggestion when you send it). */
  tripFloor(i: number) {
    const dps = this.compDps(i);
    let floor = this.s.maxFloor;
    while (floor > 1 && (isBossFloor(floor) || this.tripRate(floor, dps) < FLOOR_KILLS / TRIP_FLOOR_SECONDS - 0.01)) floor--;
    return floor;
  }

  /** Card luck on a hunt: the Collector only. The Ronin rewards your own overkill, and a hunt is always overkill. */
  private tripLuck() {
    return this.collectorMult() * (this.debugCards ? 500 : 1);
  }

  /** Cards a hunter with this damage finds a day on a floor, on average. */
  tripCardsPerDay(floor: number, dps: Decimal) {
    const odds = isBossFloor(floor) ? CARD_ODDS.boss : CARD_ODDS.monster;
    return (this.tripRate(floor, dps) * 86400 * this.tripLuck()) / odds;
  }

  /** Seconds hunted in all (the time the party spent on its floor doesn't count), up to TRIP_HOURS. */
  tripSeconds(e: Expedition, now = this.now()) {
    const stretch = e.pausedAt !== undefined ? 0 : (now - e.start) / 1000;
    return Math.max(0, Math.min(TRIP_HOURS * 3600, (e.hunted ?? 0) + stretch));
  }

  tripKills(e: Expedition, now = this.now()) {
    const stretch = this.tripSeconds(e, now) - (e.hunted ?? 0);
    return (e.banked ?? 0) + Math.floor(this.tripRate(e.floor, new Decimal(e.dps)) * Math.max(0, stretch));
  }

  /** Bring a hunter home with what it found: every kill rolls for its card, as it would in the dungeon. */
  callHome(i: number) {
    if (DEMO) return false;
    const k = this.s.expeditions.findIndex((e) => e.comp === i);
    if (k < 0) return false;
    const [e] = this.s.expeditions.splice(k, 1);
    this.hunt(e, true);
    const kills = this.tripKills(e);
    const before = this.events.length;
    for (const f of e.found ?? []) this.giveCard(f.id, f.gold, 'trip', e.floor, f.kill);
    for (const size of e.candles ?? []) this.giveCandle(size, 'trip');
    const cards = this.events.slice(before).filter((ev): ev is Extract<GameEvent, { t: 'card' }> => ev.t === 'card');
    this.s.tripCards += cards.length;
    this.s.tripKills += kills;
    this.invalidate();
    this.events.push({ t: 'expedition', comp: i, floor: e.floor, kills, cards: cards.length, gold: cards.filter((c) => c.gold).length });
    this.checkTrophies();
    return true;
  }

  // ---------- candles ----------

  /** A candle's size, at CANDLE_WEIGHTS' odds; a lucky roll takes the bigger of two. */
  rollCandle(lucky = false) {
    const roll = () => {
      let left = Math.random() * CANDLE_WEIGHTS.reduce((a, b) => a + b, 0);
      const size = CANDLE_WEIGHTS.findIndex((weight) => (left -= weight) < 0);
      return size < 0 ? 0 : size;
    };
    return lucky ? Math.max(roll(), roll()) : roll();
  }

  giveCandle(size: number, from: 'vault' | 'trip') {
    this.s.candles[size]++;
    this.s.satchelOpen = true;
    this.events.push({ t: 'candle', size, from });
  }

  /** The Satchel's cells (`row` to a row): stacks you've emptied leave their cell, new ones take the first free cell of their row. */
  satchelLayout(cells: number, row: number) {
    const slots = this.s.satchelSlots;
    const held = (key: string) => this.s.candles[parseInt(key, 10)] > 0;
    for (let k = 0; k < slots.length; k++) if (slots[k] && !held(slots[k])) slots[k] = '';
    while (slots.length < cells) slots.push('');
    // New ones come in on the top row, smallest first; a full row spills into any free cell.
    for (let size = 0; size < CANDLE_HOURS.length; size++) {
      const key = `${size}`;
      if (!held(key) || slots.includes(key)) continue;
      const inRow = slots.slice(0, row).indexOf('');
      const free = inRow >= 0 ? inRow : slots.indexOf('');
      if (free < 0) slots.push(key);
      else slots[free] = key;
    }
    return slots;
  }

  /** A stack moved to another cell (swapping with whatever was there). */
  moveSatchel(from: number, to: number) {
    const slots = this.s.satchelSlots;
    if (from === to || !slots[from] || to < 0 || to >= slots.length) return;
    [slots[from], slots[to]] = [slots[to], slots[from]];
  }

  candlesHeld() {
    return this.s.candles.reduce((a, b) => a + b, 0);
  }

  /** Burn `count` candles of a size: that much time passes at once, as if you'd been away (gold, kills and cards on
   *  your floor, and cooldowns; not expeditions), the auto-buyers spending as it goes. It first carries the party down
   *  floor after floor from your deepest, as far as it can beat the bosses in time, then farms where it stops. Burned in the Keep, it
   *  plays out on the floor you'll go back down to, and the Keep stays as it was. */
  burnCandle(size: number, count = 1, devSeconds?: number): OfflineSummary | null {
    const held = this.s.candles;
    // (A dev candle, local testing only: any length, and none held or used up.)
    const dev = import.meta.env.DEV && devSeconds !== undefined;
    count = dev ? 1 : Math.min(Math.floor(count), held[size] ?? 0);
    if (DEMO || count < 1 || this.vault) return null;
    const inKeep = this.s.inKeep;
    if (inKeep) {
      this.s.inKeep = false;
      this.enterFloor(this.s.floor, true);
      this.invalidate();
    }
    if (!dev) held[size] -= count;
    const seconds = dev ? devSeconds : CANDLE_HOURS[size] * 3600 * count;
    const before = this.events.length;
    const start = { kills: this.s.kills, deepest: this.s.maxFloor };
    this.burnGold = new Decimal(0);
    this.partKill = 0;
    // (Not the expeditions: a burn sped them along, their cards traded for more candles, without end.)
    if (this.s.lastAttack) this.s.lastAttack -= seconds * 1000;
    this.bankAllDrops();
    const clocks = { play: this.s.playTime, run: this.s.runTime };
    let left = this.pushDeeper(seconds);
    // (Long burns in bigger steps: a few thousand at most, each with a round of buying.)
    const step = Math.max(CANDLE_STEP, seconds / 3000);
    while (left > 0) {
      const dt = Math.min(step, left);
      this.applyOffline(dt);
      this.autoBuyAll();
      left -= dt;
    }
    this.bankAllDrops();
    if (inKeep) {
      this.s.inKeep = true;
      this.enterFloor(this.s.floor, true);
      this.monsters = [];
      this.bossTime = 0;
      this.invalidate();
    }
    this.s.playTime = clocks.play;
    this.s.runTime = clocks.run;
    this.s.candleTime += seconds;
    this.s.runCandleTime += seconds;
    this.s.candlesBurned += count;
    this.checkTrophies();
    const cards = this.events.slice(before).filter((ev): ev is Extract<GameEvent, { t: 'card' }> => ev.t === 'card');
    const gold = this.burnGold;
    this.burnGold = null;
    return { seconds, gold, kills: this.s.kills - start.kills, cards, floor: this.s.maxFloor > start.deepest ? this.s.maxFloor : undefined };
  }

  /** A candle's descent: from the deepest floor, clear floor after floor (bosses only if they'd fall before their
   *  timer), buying between them. Returns the seconds left over, to farm where it stopped. */
  private pushDeeper(seconds: number) {
    const s = this.s;
    let left = seconds;
    // Away counts as idle, as in applyOffline: the Sleeper works through it.
    const sleeper = 1 + sleeperBoost(this.legendLv('sleeper'));
    if (s.floor !== s.maxFloor) this.enterFloor(s.maxFloor, true);
    s.auto = true;
    this.downed = 0;
    // (Measuring every floor of a long push would take a while: measured where it starts, the formula is held to that pace.)
    const startFloor = isBossFloor(s.floor) ? Math.max(1, s.floor - 1) : s.floor;
    const estimate = this.idleKillRate(startFloor, sleeper);
    const pace = estimate > 0 ? Math.min(1, this.measuredKillRate(startFloor) / estimate) : 1;
    for (let guard = 0; left > 0 && guard < 100_000; guard++) {
      const floor = s.floor;
      const dps = this.baseDps().times(sleeper);
      if (dps.lte(0)) break;
      if (this.bossFloor()) {
        if (!this.monsters.some((m) => m.boss)) this.spawnBoss();
        const boss = this.monsters.find((m) => m.boss);
        if (!boss) break;
        const took = this.secondsToBeat(boss, dps, this.idleBladeDps());
        // The wall: this boss would outlast its timer. Back a floor, to farm there.
        if (!(took <= this.bossTimeMax) || took > left) {
          s.auto = false;
          this.enterFloor(floor - 1, true);
          break;
        }
        // (A splitting boss takes a few: each half has to die too.)
        for (let k = 0; k < 8 && s.floor === floor; k++) {
          const next = this.monsters.find((m) => m.boss);
          if (next) this.kill(next, 'dps');
        }
        left -= took;
      } else {
        const remaining = Math.max(0, this.killsNeeded() - s.floorKills);
        const took = Math.max(SWEEP_SECONDS, remaining / (this.idleKillRate(floor, sleeper) * pace));
        if (!(took <= left)) break;
        if (remaining > 0) this.clearRest();
        else {
          this.unlockNext();
          this.enterFloor(floor + 1, true);
        }
        left -= took;
      }
      this.autoBuyAll();
      if (s.floor === floor) break;
    }
    this.bankAllDrops();
    return Math.max(0, left);
  }

  /** How long the party's damage takes to beat a boss, as the fight plays it: its armor and healing, and the two halves
   *  a splitting boss leaves (the timer runs on through them). Infinity when it heals faster than it's hurt. */
  private secondsToBeat(boss: Monster, dps: Decimal, bladeDps = new Decimal(0)) {
    // (Armor only blunts the party's blows, not the Blade's.)
    const hits = dps.times(boss.mods.includes('armored') ? 1 - this.armor() : 1).plus(bladeDps).times(this.c.parts.boss);
    const heals = boss.mods.includes('regen') ? this.regen() : 0;
    const through = (hp: Decimal) => {
      const net = hits.minus(hp.times(heals));
      return net.lte(0) ? Infinity : hp.div(net).toNumber();
    };
    if (!boss.mods.includes('split') || boss.half) return through(boss.hp);
    return through(boss.hp) + 2 * through(boss.max.times(this.halfShare()));
  }

  /** Monsters a second the fight on a floor really gets through while idle (away, or a candle burning): a short run of
   *  the real fight on a copy of the game, which no formula keeps up with (each kind's health against the damage roll,
   *  crits that only sometimes kill, monsters still walking in). Measured again when the floor or the damage changes. */
  private measuredKillRate(floor: number) {
    const key = [floor, this.baseDps().toString(), this.clickDamage().toString(), this.critChance(), this.critMult(), this.autoRate(), this.legendLv('sleeper')].join('|');
    if (this.idleRate?.key === key) return this.idleRate.perSec;
    const copy = new Game(JSON.parse(JSON.stringify({ ...this.saveState(), floor, auto: false, inKeep: false, lastAttack: 0 })));
    for (let t = 0; t < KILL_RATE_WARMUP; t += KILL_RATE_STEP) copy.update(KILL_RATE_STEP);
    const before = copy.s.kills;
    for (let t = 0; t < KILL_RATE_SECONDS; t += KILL_RATE_STEP) {
      copy.update(KILL_RATE_STEP);
      copy.events.length = 0;
    }
    const perSec = (copy.s.kills - before) / KILL_RATE_SECONDS;
    this.idleRate = { key, perSec };
    return perSec;
  }

  /** The Phantom Blade while idle (away, or a candle burning): swings a second, and what a plain hit and a crit deal. */
  private idleBlade() {
    const hit = this.clickDamage();
    return { rate: this.autoRate(), hit, crit: hit.times(this.critMult()), chance: this.critChance() };
  }

  /** The Phantom Blade's damage a second while idle, its crits averaged in. */
  private idleBladeDps() {
    const blade = this.idleBlade();
    return blade.hit.times(1 - blade.chance).plus(blade.crit.times(blade.chance)).times(blade.rate);
  }

  /** Monsters a second the party and the Phantom Blade kill on a floor while idle, up to as fast as they come: a Blade
   *  hit strong enough fells one outright, and the rest of its blows wear them down with the party's. */
  private idleKillRate(floor: number, sleeper: number) {
    const hp = floorHp(floor).times(TRASH);
    const blade = this.idleBlade();
    const killing = blade.hit.gte(hp) ? 1 : blade.crit.gte(hp) ? blade.chance : 0;
    const glancing = killing === 1 ? new Decimal(0) : killing > 0 ? blade.hit.times(1 - blade.chance) : blade.hit.times(1 - blade.chance).plus(blade.crit.times(blade.chance));
    const worn = this.baseDps().times(sleeper).plus(glancing.times(blade.rate));
    return Math.min(1 / SPAWN_GAP, blade.rate * killing + worn.div(hp).toNumber());
  }

  /** The auto-buyers spend all they can at once (a candle's burn has no ticks to spread it over). */
  private autoBuyAll() {
    const settings = this.s.settings;
    const upgrades = settings.autoUpg && this.autoUpgOpen();
    const hire = settings.autoHire && this.autoHireOpen();
    if (!upgrades && !hire) return;
    this.autoBuying = true;
    for (let k = 0; k < 20; k++) {
      const gold = this.s.gold.toString();
      if (upgrades) this.buyAllUpgs(true);
      if (hire) this.autoHire();
      if (this.s.gold.toString() === gold) break;
    }
    this.autoBuying = false;
  }

  /** Everyone home (an ascent or an awakening). */
  recallAll() {
    for (const e of [...this.s.expeditions]) this.callHome(e.comp);
  }

  /** Roll a hunter's kills since it last rolled: what it finds is kept with the trip (saved, so a reload can't redraw
   *  it) until it comes home. */
  private hunt(e: Expedition, quiet = false) {
    const kills = this.tripKills(e);
    const fresh = kills - (e.rolled ?? 0);
    if (fresh <= 0) return;
    e.rolled = kills;
    const found = (e.found ??= []);
    let cards = 0;
    let gold = 0;
    this.huntFinds(fresh, e.floor, (id, isGold, kill) => {
      found.push({ id, gold: isGold, kill });
      cards++;
      if (isGold) gold++;
    });
    for (let k = poisson(fresh / TRIP_CANDLE_ODDS); k > 0; k--) (e.candles ??= []).push(this.rollCandle());
    // Said as it happens (not on the way home, where the cards themselves come in).
    if (cards && !quiet) this.events.push({ t: 'tripFind', comp: e.comp, cards, gold });
  }

  /** Hunters roll what they've found every so often, and come home on their own once their time is up. */
  private tickTrips() {
    if (!this.s.expeditions.length) return;
    const now = this.now();
    if (now - this.huntedAt < TRIP_ROLL_EVERY) return;
    this.huntedAt = now;
    for (const e of [...this.s.expeditions]) {
      if (this.tripSeconds(e, now) >= TRIP_HOURS * 3600) this.callHome(e.comp);
      else if (e.pausedAt === undefined) this.hunt(e);
    }
  }
  private huntedAt = 0;

  /** A hunt's kills, in bulk: the floor's mix of monsters (or its boss), CHAMP_CHANCE of them champions rolling gold,
   *  every card drawn at once at the dungeon's odds, with the Collector. Champion bosses are yours to fight: none on a hunt. */
  private huntFinds(kills: number, floor: number, find: (id: string, gold: boolean, kill: number) => void) {
    if (kills <= 0) return;
    const lap = Math.min(lapOf(floor), CORRUPTION.length - 1);
    const luck = this.tripLuck();
    const roll = (id: string, n: number, champs: number, odds: number, goldOdds: number) => {
      const before = this.s.slain[id] ?? 0;
      this.s.slain[id] = before + n;
      if (lap) (this.s.slainLaps[id] ??= CORRUPTION.map(() => 0))[lap] += n;
      if (champs) (this.s.champSlain[id] ??= CORRUPTION.map(() => 0))[lap] += champs;
      for (const kill of dropKills(before, n, poisson((n * luck) / odds))) find(id, false, kill);
      for (const kill of dropKills(before, n, poisson((champs * luck) / goldOdds))) find(id, true, kill);
    };
    if (isBossFloor(floor)) {
      roll(bossFor(floor).id, kills, 0, CARD_ODDS.boss, CARD_ODDS.champBoss);
      return;
    }
    const featured = featuredFor(floor);
    const band = bandFor(floor);
    for (const def of new Set([featured, ...band])) {
      const share = (def.id === featured.id ? 0.5 : 0) + (0.5 * band.filter((d) => d.id === def.id).length) / band.length;
      const n = Math.round(kills * share);
      if (n) roll(def.id, n, this.championsOn() ? Math.round(n * CHAMP_CHANCE) : 0, CARD_ODDS.monster, CARD_ODDS.champ);
    }
  }

  // ---------- cards ----------

  /** Count a kill toward its card's tally; returns the card id. */
  private slay(def: MonsterDef, floor = this.s.floor, champ = false) {
    const id = def.id;
    this.s.slain[id] = (this.s.slain[id] ?? 0) + 1;
    const lap = Math.min(lapOf(floor), CORRUPTION.length - 1);
    if (lap) (this.s.slainLaps[id] ??= CORRUPTION.map(() => 0))[lap]++;
    if (champ) (this.s.champSlain[id] ??= CORRUPTION.map(() => 0))[lap]++;
    return id;
  }

  /** Champions of this card's monster slain in one color (lap). */
  champsSlainOn(id: string, lap: number) {
    return this.s.champSlain[id]?.[lap] ?? 0;
  }

  /** Monsters of this card slain in one color (lap). */
  slainOn(id: string, lap: number) {
    const laps = this.s.slainLaps[id];
    if (lap) return laps?.[lap] ?? 0;
    return (this.s.slain[id] ?? 0) - (laps ?? []).reduce((a, n) => a + n, 0);
  }

  /** The Ronin: a kill N times over has N× the card chance, up to ×(1 + level ÷ 4). */
  overkillMult(overkill: number) {
    const lv = this.legendLv('ronin');
    return lv ? Math.max(1, Math.min(Math.floor(overkill), 1 + lv / 4)) : 1;
  }

  /** The Collector: card chance closing in on ×2.5. */
  private collectorMult() {
    return 1 + 1.5 * legendShare(this.legendLv('collector'));
  }

  private cardRoll(odds: number, mult = 1) {
    odds /= this.collectorMult() * mult;
    return Math.random() * (this.debugCards ? Math.max(1, odds / 500) : odds) < 1;
  }

  /** A killed monster's chance at its card: champions roll for a gold one first. */
  private rollCard(id: string, champ: boolean, src: 'kill' | 'sweep', boss = false, overkill = 1) {
    // Your first card is sure to turn up early (at normal odds it wouldn't for hours): each kill in the stretch has a 1 in
    // (kills left) chance, so the drop lands evenly across it.
    const { from, by } = DEMO ? DEMO_FIRST_CARD : FIRST_CARD;
    if (src === 'kill' && this.s.kills >= from && Object.keys(this.s.cards).length === 0 && Math.random() * (by - this.s.kills) < 1) {
      this.giveCard(id, false, src);
      return;
    }
    const mult = this.overkillMult(overkill);
    if (champ && this.cardRoll(boss ? CARD_ODDS.champBoss : CARD_ODDS.champ, mult)) this.giveCard(id, true, src);
    else if (this.cardRoll(boss ? CARD_ODDS.boss : CARD_ODDS.monster, mult)) this.giveCard(id, false, src);
  }

  /** `kill`: which kill of its monster the card fell on, when that isn't the latest one (kills counted in bulk). */
  giveCard(id: string, gold = false, src: 'kill' | 'sweep' | 'raid' | 'trip' = 'kill', floor = this.s.floor, kill = this.cardKill(id)) {
    const c = (this.s.cards[id] ??= { n: CORRUPTION.map(() => 0), gold: CORRUPTION.map(() => 0) });
    const first = gold ? !this.hasGoldCard(id) : !this.cardKnown(id);
    if (first && gold) c.goldAt = kill;
    else if (first) c.at = kill;
    const laps = CARD_BY_ID.get(id)!.laps;
    const here = Math.min(lapOf(floor), CORRUPTION.length - 1);
    const lap = laps.includes(here) ? here : laps[0];
    const newColor = !this.cardFound(id, lap, gold);
    // (Kills are counted per color too: a later color's first copy is on that color's kill, not the monster's in all.)
    const kills = this.s.slain[id] ?? 0;
    if (newColor) this.noteFirstBy(c, lap, gold, kills ? Math.max(1, kill - (kills - this.slainOn(id, lap))) : kill);
    (gold ? c.gold : c.n)[lap]++;
    if (newColor) this.markNew(id, lap, gold);
    // (A card can finish a set.)
    this.invalidate();
    this.events.push({ t: 'card', id, gold, lap, count: this.cardCount(id), first, newColor, src, kill });
  }

  private markNew(id: string, lap: number, gold: boolean) {
    const key = `${id}:${lap}:${gold ? 1 : 0}`;
    const fresh = (this.s.cardsNew ??= []);
    if (!fresh.includes(key)) fresh.push(key);
  }

  /** The Cards window opened: these are new to you, and from now on they're not. */
  takeNewCards() {
    const fresh = new Set(this.s.cardsNew ?? []);
    this.s.cardsNew = [];
    return fresh;
  }

  /** Which kill of this monster it is (for the goblins, which catch). */
  cardKill(id: string) {
    return id === GOBLIN_CARD ? this.s.raids - this.s.rainbows : id === RAINBOW_CARD ? this.s.rainbows : this.s.slain[id] ?? 0;
  }

  /** Have you killed one of this card's monster (for the goblins, caught one)? Until then its card is a mystery. */
  /** You've met a monster once you've killed one or been as deep as it lives (goblins: once you've caught one). */
  cardMet(id: string) {
    if (id === GOBLIN_CARD) return this.s.raids - this.s.rainbows > 0;
    if (id === RAINBOW_CARD) return this.s.rainbows > 0;
    const card = CARD_BY_ID.get(id);
    return (this.s.slain[id] ?? 0) > 0 || (!!card && card.floor <= this.s.bestFloor);
  }

  /** Copies of a card owned, plain and gold together. */
  cardCount(id: string) {
    const c = this.s.cards[id];
    return c ? c.n.reduce((a, b) => a + b, 0) + c.gold.reduce((a, b) => a + b, 0) : 0;
  }

  hasGoldCard(id: string) {
    const c = this.s.cards[id];
    return !!c && (c.gold.some((n) => n > 0) || !!c.goldFound?.some((mark) => mark));
  }

  /** Whether this color of a card is in your collection: a copy held, or every copy traded away. */
  cardFound(id: string, lap: number, gold = false) {
    const c = this.s.cards[id];
    if (!c) return false;
    return gold ? c.gold[lap] > 0 || !!c.goldFound?.[lap] : c.n[lap] > 0 || !!c.found?.[lap];
  }

  /** Whether the card is in your collection in any color, plain or gold. */
  cardKnown(id: string) {
    return this.cardCount(id) > 0 || !!this.s.cards[id]?.found?.some((mark) => mark);
  }

  cardsFound() {
    return CARDS.filter((c) => this.cardKnown(c.id)).length;
  }

  /** Versions of cards in your collection, each color plain and gold counted apart; and how many there are to find. */
  cardVersions() {
    return CARDS.reduce((sum, c) => sum + c.laps.filter((lap) => this.cardFound(c.id, lap)).length + (c.gold ? c.laps.filter((lap) => this.cardFound(c.id, lap, true)).length : 0), 0);
  }

  cardVersionsTotal() {
    return CARDS.reduce((sum, c) => sum + c.laps.length * (c.gold ? 2 : 1), 0);
  }

  // ---------- trading with the brothers ----------

  /** Plain copies of a card you could trade (gold ones are never traded). A last copy can go too: its color stays in
   *  the collection and its sets. */
  plainCards(id: string) {
    const c = this.s.cards[id];
    return c ? c.n.reduce((a, n) => a + n, 0) : 0;
  }

  /** The cards a trade can hand over: ones from zones you've reached (and their later-lap newcomers once you've been that deep). */
  tradeable(zone?: number) {
    return CARDS.filter((c) => c.kind !== 'goblin' && c.floor <= this.s.bestFloor && (zone === undefined || c.zone === zone));
  }

  /** Dan: five cards from any sets for a random card from those same sets, each set as likely as its share of
   *  what you gave (three Upper Halls and two Bone Crypts: 60% Upper Halls, 40% Bone Crypts). */
  tradeWithDan(give: string[]) {
    if (DEMO) return null;
    if (give.length !== DAN_GIVES || give.some((id) => (CARD_BY_ID.get(id)?.zone ?? -1) < 0)) return null;
    const zone = CARD_BY_ID.get(give[Math.floor(Math.random() * give.length)])!.zone;
    const pool = this.tradeable(zone);
    if (!pool.length || !this.takeCards(give)) return null;
    this.s.trades++;
    return this.receive(pool[Math.floor(Math.random() * pool.length)].id, false, 'Dan'); // i18n-ignore: saved as the card's `via`
  }

  /** Victor: ten cards from anywhere for a random gold card. */
  tradeWithVictor(give: string[]) {
    if (DEMO) return null;
    if (give.length !== VICTOR_GIVES || give.some((id) => CARD_BY_ID.get(id)?.kind === 'goblin')) return null;
    const pool = this.tradeable().filter((c) => c.gold);
    if (!pool.length || !this.takeCards(give)) return null;
    this.s.trades++;
    return this.receive(pool[Math.floor(Math.random() * pool.length)].id, true, 'Victor'); // i18n-ignore: saved as the card's `via`
  }

  /** Hand over these copies (an id twice means two copies), taken from whichever color you have most of. */
  private takeCards(give: string[]) {
    const want = new Map<string, number>();
    for (const id of give) want.set(id, (want.get(id) ?? 0) + 1);
    for (const [id, n] of want) if (this.plainCards(id) < n) return false;
    for (const [id, n] of want) {
      const c = this.s.cards[id];
      for (let k = 0; k < n; k++) {
        const lap = c.n.indexOf(Math.max(...c.n));
        c.n[lap]--;
        if (!c.n[lap]) (c.found ??= CORRUPTION.map(() => 0))[lap] = 1;
      }
    }
    this.invalidate();
    return true;
  }

  /** Someone's one spare card (once each): a plain one from the first two zones, one you don't have if they've got it. */
  giftCard(who: string) {
    if (DEMO) return null;
    if (this.s.gifts.includes(who)) return null;
    const early = CARDS.filter((c) => c.kind === 'monster' && c.zone <= 1 && c.laps.includes(0));
    const missing = early.filter((c) => !this.cardKnown(c.id));
    const pool = missing.length ? missing : early;
    this.s.gifts.push(who);
    return this.receive(pool[Math.floor(Math.random() * pool.length)].id, false, giftVia(who));
  }

  /** A color's first copy: the kill it dropped on, or who it came from. */
  private noteFirstBy(c: SaveState['cards'][string], lap: number, gold: boolean, by: number | string) {
    const list = gold ? (c.goldFirstBy ??= CORRUPTION.map(() => null)) : (c.firstBy ??= CORRUPTION.map(() => null));
    list[lap] = by;
  }

  private receive(id: string, gold: boolean, from: string) {
    const c = (this.s.cards[id] ??= { n: CORRUPTION.map(() => 0), gold: CORRUPTION.map(() => 0) });
    const first = gold ? !this.hasGoldCard(id) : !this.cardKnown(id);
    if (first && gold) c.goldVia = from;
    else if (first) c.via = from;
    // Later-lap newcomers have no plain copy: they arrive in the first color they come in.
    const lap = Math.min(lapOf(CARD_BY_ID.get(id)!.floor), CORRUPTION.length - 1);
    const newColor = !this.cardFound(id, lap, gold);
    if (newColor) this.noteFirstBy(c, lap, gold, from);
    (gold ? c.gold : c.n)[lap]++;
    if (newColor) this.markNew(id, lap, gold);
    // (A card can finish a set.)
    this.invalidate();
    this.checkTrophies();
    return { id, gold, lap, first };
  }

  goldCardsFound() {
    return CARDS.filter((c) => this.hasGoldCard(c.id)).length;
  }

  // ---------- trophies ----------

  private trophyMet(r: TrophyReq): boolean {
    const s = this.s;
    switch (r.t) {
      case 'gold': return s.totalGold.gte(r.n);
      case 'floor': return s.bestCleared >= r.n;
      case 'kills': return s.kills >= r.n;
      case 'bosses': return s.bosses >= r.n;
      case 'level': return s.owned.some((n) => n >= r.n);
      case 'levelAll': return s.owned.every((n) => n >= r.n);
      case 'clicks': return s.clicks >= r.n;
      case 'crits': return s.crits >= r.n;
      case 'raids': return s.raids >= r.n;
      case 'fevers': return s.fevers >= r.n;
      case 'descents': return s.descents >= r.n;
      case 'dps': return this.baseDps().gte(r.n);
      case 'missed': return s.missed >= r.n;
      case 'awakens': return s.awakens >= r.n;
      case 'clutches': return s.clutches >= r.n;
      case 'champions': return s.champions >= r.n;
      case 'vaults': return s.vaults >= r.n;
      case 'rainbows': return s.rainbows >= r.n;
      case 'rampage': return s.rampage >= r.n;
      case 'cards': return this.cardsFound() >= r.n;
      case 'versions': return this.cardVersions() >= r.n;
      case 'boundAll': return BOUND.every((b) => (s.bound[b.id] ?? 0) >= r.n);
      case 'boundEarned': return s.boundEarned >= r.n;
      case 'trips': return s.tripsSent >= r.n;
      case 'tripsAtOnce': return s.tripsMost >= r.n;
      case 'tripCards': return s.tripCards >= r.n;
      case 'tripKills': return s.tripKills >= r.n;
      case 'pets': return s.pets >= r.n;
      case 'candlesBurned': return s.candlesBurned >= r.n;
      case 'candleHours': return s.candleTime >= r.n * 3600;
      case 'goldCards': return this.goldCardsFound() >= r.n;
      case 'sets': return this.setsDone(false) >= r.n;
      case 'goldSets': return this.setsDone(true) >= r.n;
    }
  }

  /** Koko, the Keep's cat, gets a pet. */
  petKoko() {
    this.s.pets++;
    this.checkTrophies();
  }

  /** Testing only (?state=trophies, local only): every trophy, as if each had been earned. */
  devAllTrophies() {
    this.s.trophies = TROPHIES.map((t) => t.id);
    this.trophySet = new Set(this.s.trophies);
    this.invalidate();
  }

  private checkTrophies(quiet = false) {
    let got = false;
    for (const t of TROPHIES) {
      if (this.trophySet.has(t.id) || !this.trophyMet(t.req)) continue;
      this.trophySet.add(t.id);
      this.s.trophies.push(t.id);
      if (!quiet) this.events.push({ t: 'trophy', id: t.id });
      got = true;
    }
    if (got) this.invalidate();
  }

  // ---------- time ----------

  /** Gold on the floor, oldest first: each pile goes to the bank after GOLD_WAIT seconds, or sooner when picked up. */
  drops: { id: number; gold: Decimal; t: number }[] = [];
  private dropSeq = 0;

  private dropGold(gold: Decimal, from: Monster) {
    const id = ++this.dropSeq;
    this.drops.push({ id, gold, t: 0 });
    this.events.push({ t: 'drop', id, from: from.id, gold, big: from.boss || !!from.champ });
    if (this.drops.length > MAX_DROPS) this.bankDrop(0, 'time');
  }

  private bankDrop(i: number, by: BankedBy) {
    const [d] = this.drops.splice(i, 1);
    this.earn(d.gold);
    this.events.push({ t: 'bank', id: d.id, by });
  }

  /** Hovering a pile of gold picks it up. */
  collectGold(id: number) {
    const i = this.drops.findIndex((d) => d.id === id);
    if (i >= 0) this.bankDrop(i, 'hand');
  }

  /** The save as it would be with the gold on the floor already banked (a save never loses it). */
  saveState(): SaveState {
    const lying = this.drops.reduce((sum, d) => sum.plus(d.gold), new Decimal(0));
    if (lying.eq(0)) return this.s;
    return { ...this.s, gold: this.s.gold.plus(lying), runGold: this.s.runGold.plus(lying), totalGold: this.s.totalGold.plus(lying) };
  }

  /** Everything on the floor goes to the bank: leaving the floor, ascending ('all'), or a rainbow portal opening
   *  ('sweep', where every coin is seen flying up). */
  bankAllDrops(by: 'all' | 'sweep' = 'all') {
    while (this.drops.length) this.bankDrop(0, by);
  }

  private earn(n: Decimal) {
    if (this.burnGold) this.burnGold = this.burnGold.plus(n);
    this.earnedSince = this.earnedSince.plus(n);
    this.s.gold = this.s.gold.plus(n);
    this.s.runGold = this.s.runGold.plus(n);
    this.s.totalGold = this.s.totalGold.plus(n);
  }

  /** Expeditions run on real time: they keep going (rolling finds, coming home) while the dungeon is paused, up in
   *  the Keep or at the menu. */
  realtime() {
    if (this.s.expeditions.length) this.meetHunters();
    this.tickTrips();
  }

  update(dt: number) {
    const s = this.s;
    this.realtime();
    if (s.inKeep) return this.coolDown(dt);
    s.playTime += dt;
    this.sinceAttack += dt;
    if (this.sinceAttack > STREAK_GAP) this.streak = 0;
    for (const d of this.drops) d.t += dt;
    while (this.drops.length && this.drops[0].t >= GOLD_WAIT) this.bankDrop(0, 'time');
    this.coolDown(dt);
    s.runTime += dt;
    if (!this.idle()) {
      s.activeTime += dt;
      s.runActive += dt;
    }

    const vault = this.inVault();
    if (this.vaultOn && !vault) this.closeVault();
    this.vaultOn = vault;

    // Keep the field full of monsters (bosses come alone; the vault has only its chests).
    if (vault) {
      // (Nothing spawns in the vault.)
    } else if (!this.bossFloor() && !this.sweeping) {
      this.spawnT -= dt;
      // No more monsters than the floor still needs, so it ends on its last one (farming with auto off: no limit).
      const cap = s.auto && s.floorKills < this.killsNeeded() ? Math.min(MAX_ON, this.floorLeft()) : MAX_ON;
      if (this.spawnT <= 0 && this.monsters.length < cap) {
        this.spawn();
        this.spawnT = SPAWN_GAP;
      }
    } else if (this.monsters.length === 0 && (this.spawnT -= dt) <= 0) this.spawnBoss();

    if (vault) this.sweeping = null;
    else this.sweepStep(dt);

    for (const m of this.monsters) m.arrive -= dt;
    this.companionsFight(dt);

    // Boss timer.
    if (!vault && this.bossFloor() && this.bossTime > 0 && !this.monsters.some((m) => m.boss && m.held && m.arrive > 0)) {
      this.bossTime -= dt;
      if (this.bossTime <= 0) this.bossFailed();
    } else if (this.downed > 0 && (this.downed -= dt) <= 0) this.enterFloor(Math.max(1, s.floor - 1), false, false, REGROUP_SECONDS);

    // Buffs.
    let expired = false;
    for (const b of s.buffs) b.t -= dt;
    for (const b of s.buffs.filter((x) => x.t <= 0)) {
      if (b.id === 'fever') {
        s.fervor = 0;
        this.rampageTier = 0;
        this.rampageClicks = 0;
        this.events.push({ t: 'fever', on: false });
      }
      expired = true;
    }
    if (expired) {
      s.buffs = s.buffs.filter((x) => x.t > 0);
      this.invalidate();
    }


    // Regenerating bosses.
    for (const m of this.monsters) {
      if (!m.mods.includes('regen') || m.hp.gte(m.max)) continue;
      const heal = Decimal.min(m.max.minus(m.hp), m.max.times(this.regen() * dt));
      m.hp = m.hp.plus(heal);
      this.healShown.set(m.id, (this.healShown.get(m.id) ?? new Decimal(0)).plus(heal));
    }

    this.autoBuy(dt);

    // Phantom Blade.
    // Attacking by hand while held down, then the Phantom Blade on its own.
    this.manualCd = Math.max(0, this.manualCd - dt);
    if (this.hold && this.manualCd <= 0) this.click(this.hold.id, this.hold.x, this.hold.y);
    if (s.buffs.some((b) => b.id === 'flurry')) {
      this.flurryAcc += dt * FLURRY_RATE;
      const at = this.aim ?? { id: null, x: -1, y: -1 };
      for (; this.flurryAcc >= 1; this.flurryAcc--) this.click(at.id, at.x, at.y, false, true);
    } else this.flurryAcc = 0;
    const rate = this.autoRate();
    if (rate) {
      this.autoClick += dt * rate;
      // Phantom Legion: the Blade splits, one for every monster on the floor, each swing hitting them all.
      const legion = s.buffs.some((b) => b.id === 'legion');
      while (this.autoClick >= 1) {
        this.autoClick--;
        if (legion) for (const m of this.monsters.filter((x) => x.arrive <= 0)) this.click(m.id, -1, -1, true);
        else this.click(null, -1, -1, true);
      }
    }

    // Treasure goblins.
    if (this.raid) {
      this.raid.t += dt / this.raid.stay;
    }
    if (this.raid) {
      if (this.raid.t >= 1) {
        this.events.push({ t: 'raidEscape', id: this.raid.id });
        this.raid = null;
        s.missed++;
        this.scheduleRaid();
      }
    } else if (s.kills > 15 && !this.vault && !this.vaultPick) {
      // (None turn up while the vault is open: it has its own goblins.)
      s.raidTimer -= dt;
      if (s.raidTimer <= 0) this.spawnRaid();
    }

    // Reveal companions as you get close to affording them (once this run's gold reaches REVEAL_AT of their price).
    for (let i = s.revealed; i < COMPS.length; i++) {
      if (!this.compUnlocked(i)) break;
      if (s.owned[i] > 0 || s.runGold.gte(COMPS[i].cost * REVEAL_AT)) {
        s.revealed = i + 1;
        if (i > 0) this.events.push({ t: 'reveal', comp: i, first: !(s.bestLevel[i] ?? 0) });
      } else break;
    }

    // Show companion damage as numbers a few times a second, not every tick.
    this.dpsFlush -= dt;
    if (this.dpsFlush <= 0) {
      this.dpsFlush = DPS_SHOWN_EVERY;
      for (const [id, amount] of this.dpsShown) if (this.monster(id)) this.events.push({ t: 'hit', id, amount, kind: 'dps' });
      this.dpsShown.clear();
      for (const [id, amount] of this.healShown) if (this.monster(id)) this.events.push({ t: 'heal', id, amount });
      this.healShown.clear();
    }

    this.killWindow += dt;
    if (this.killWindow >= 2) {
      this.killRate = this.killRate * 0.5 + (this.killAcc / this.killWindow) * 0.5;
      this.killAcc = 0;
      this.killWindow = 0;
    }

    s.bestDps = Decimal.max(s.bestDps, this.baseDps());
    this.trophyTimer -= dt;
    if (this.trophyTimer <= 0) {
      this.trophyTimer = 0.5;
      this.checkTrophies();
    }
  }

  private bossFailed() {
    const f = this.s.floor;
    this.s.auto = false;
    this.events.push({ t: 'bossFail', floor: f });
    this.downed = DOWNED_SECONDS;
  }

  private coolDown(seconds: number) {
    for (const id in this.s.cooldowns) if ((this.s.cooldowns[id] -= seconds) <= 0) delete this.s.cooldowns[id];
  }

  /** Time passing while the fight is paused (the stairs between zones, the title menu): skill cooldowns still run. */
  passTime(seconds: number) {
    this.coolDown(seconds);
    this.autoBuy(seconds);
  }

  /** Rebuy what you've bought before (new upgrades stay yours to find). */
  private autoBuy(dt: number) {
    this.rebuyT -= dt;
    if (this.rebuyT > 0) return;
    this.rebuyT = REBUY_GAP;
    this.sampleIncome();
    // (Purchases made here are marked as the auto-buyers', for the play log.)
    this.autoBuying = true;
    if (this.s.settings.autoUpg && this.autoUpgOpen()) this.buyAllUpgs(true);
    if (this.s.settings.autoHire && this.autoHireOpen()) this.autoHire();
    this.autoBuying = false;
  }

  /** Traits you've bought before still to re-buy this run (only those of companions you can have now). */
  autoUpgLeft() {
    return UPGRADES.filter((u) => this.known.has(u.id) && !this.owned.has(u.id) && (u.req.t !== 'owned' || (this.compUnlocked(u.req.comp) && !this.away(u.req.comp)))).length;
  }

  autoHireOpen() {
    return this.s.descents >= AUTO_HIRE_ASCENTS;
  }

  /** Auto-hire, by payback time: how long until a buy has paid for itself, counting the wait to afford it (gold still
   *  needed ÷ income) and the time its extra damage takes to earn its cost back (gold comes with kills, so income grows
   *  with damage). The buy that pays back soonest is bought, or saved for; while saving, a buy that pays for itself
   *  before that one could be afforded goes ahead (it doesn't hold it up). With no income measured yet (just after an
   *  ascent), the most damage for the gold among what's affordable. */
  private autoHire() {
    const rate = this.goldRate();
    const dps = this.baseDps();
    for (let buys = 0; buys < 60; buys++) {
      const options = this.hireOptions();
      if (!options.length) return;
      const gold = this.s.gold;
      if (rate.lte(0) || dps.lte(0)) {
        let best: (typeof options)[number] | null = null;
        let bestValue = 0;
        for (const o of options) {
          if (o.cost.gt(gold)) continue;
          const value = o.gain.div(o.cost.plus(1)).toNumber();
          if (value > bestValue) [best, bestValue] = [o, value];
        }
        if (!best || !this.buyComp(best.i, best.n)) return;
        continue;
      }
      const timed = options.map((o) => {
        const payback = o.cost.times(dps).div(o.gain.times(rate)).toNumber();
        const wait = o.cost.lte(gold) ? 0 : o.cost.minus(gold).div(rate).toNumber();
        return { ...o, payback, wait, total: wait + payback };
      });
      const best = timed.reduce((a, b) => (b.total < a.total ? b : a));
      const pick = best.wait === 0 ? best
        : timed.filter((o) => o.wait === 0 && o.payback < best.wait).reduce<(typeof timed)[number] | null>((a, b) => (!a || b.payback < a.payback ? b : a), null);
      if (!pick || !this.buyComp(pick.i, pick.n)) return;
    }
  }

  /** What auto-hire could buy for each companion below its best level: one level, as many as the gold reaches toward
   *  its next trait or ×4 level (as Next buys), and the whole step (which counts its ×4). */
  private hireOptions() {
    const out: { i: number; n: number; cost: Decimal; gain: Decimal }[] = [];
    for (let i = 0; i < COMPS.length; i++) {
      const level = this.s.owned[i];
      const cap = this.s.bestLevel[i] ?? 0;
      if (level >= cap || this.away(i) || !this.compUnlocked(i) || (level === 0 && i >= this.s.revealed)) continue;
      const step = Math.min(cap, level === 0 ? 1 : nextMilestone(i, level)) - level;
      for (const n of new Set([1, this.affordableLevels(i, step), step])) {
        if (n < 1) continue;
        const gain = this.compGain(i, n);
        if (gain.gt(0)) out.push({ i, n, cost: this.compCost(i, n), gain });
      }
    }
    return out;
  }

  /** Gold earned between auto-buy passes over the last INCOME_WINDOW seconds, for the rate it's coming in. (Counted as
   *  it comes, not read off the run's total: that can be too big to change by a pass's worth.) */
  private income: { t: number; gold: Decimal }[] = [];
  private earnedSince = new Decimal(0);
  private sampleIncome() {
    const t = this.s.runTime;
    // (A new run starts the count again.)
    if (this.income.length && t < this.income[this.income.length - 1].t) this.income = [];
    this.income.push({ t, gold: this.earnedSince });
    this.earnedSince = new Decimal(0);
    while (this.income.length > 1 && t - this.income[0].t > INCOME_WINDOW) this.income.shift();
  }

  /** Gold a second, from the samples (0 until there are a few seconds of them). */
  private goldRate() {
    const first = this.income[0], last = this.income[this.income.length - 1];
    if (!first || last.t - first.t < 2) return new Decimal(0);
    // (The first sample's gold came before the span.)
    return this.income.slice(1).reduce((sum, x) => sum.plus(x.gold), new Decimal(0)).div(last.t - first.t);
  }

  /** The most of a companion's next `most` levels the gold buys (0 if not even one). */
  private affordableLevels(i: number, most: number) {
    let lo = 0, hi = most;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (this.compCost(i, mid).lte(this.s.gold)) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Damage these n more levels of a companion would add (before buffs), its ×4 and ×10 levels counted. */
  private compGain(i: number, n: number) {
    const c = this.c;
    const lv = this.s.owned[i];
    return c.all.times(levelMultBig(lv + n).times(lv + n).minus(levelMultBig(lv).times(lv)).times(COMPS[i].dps)).times(c.parts.tier[i] * (1 + this.markPower() * this.s.marks[i]) * c.parts.party);
  }

  /**
   * Catch up after time away: your companions farm the floor you were on.
   * Buffs, bosses and treasure don't happen while you're gone.
   */
  applyOffline(seconds: number): OfflineSummary {
    this.s.buffs = this.s.buffs.filter((b) => (b.t -= seconds) > 0);
    this.coolDown(seconds);
    this.invalidate();
    this.sinceAttack += seconds;
    // Away counts as idle: the Sleeper and the Patient work through it.
    const sleeper = 1 + sleeperBoost(this.legendLv('sleeper'));
    const before = this.events.length;
    const f = isBossFloor(this.s.floor) ? Math.max(1, this.s.floor - 1) : this.s.floor;
    const perSec = this.measuredKillRate(f);
    const exactKills = perSec * seconds + this.partKill;
    const kills = Math.floor(exactKills);
    this.partKill = this.burnGold ? exactKills - kills : 0;
    const gold = floorGold(f).times(kills * TRASH * this.c.gold * (1 + 0.5 * this.legendLv('patient')));
    this.earn(gold);
    this.s.kills += kills;
    // Kills away count toward the floor you're on: enough of them and it's cleared when you're back.
    if (f === this.s.floor && this.s.floorKills < this.killsNeeded()) {
      this.s.floorKills = Math.min(this.killsNeeded(), this.s.floorKills + kills);
      if (this.s.floorKills >= this.killsNeeded()) this.unlockNext();
    }
    // Every kill counts toward its monster's card, and rolls for it, as it would have at the keyboard.
    // Every kill's overkill while away: the party's damage per kill against one monster's health.
    const overkill = perSec > 0 ? this.baseDps().times(sleeper).div(floorHp(f).times(TRASH * perSec)).toNumber() : 1;
    this.awayKills(kills, f, overkill);
    const cards = this.events.slice(before).filter((e): e is Extract<GameEvent, { t: 'card' }> => e.t === 'card');
    this.s.playTime += seconds;
    this.s.runTime += seconds;
    this.checkTrophies();
    return { seconds, gold, kills, cards };
  }

  /** Kills while away, in bulk: each monster takes its share of the floor's mix (as pickMonster picks them), and its
   *  card drops as often as that many single rolls would give, drawn at once so a month away loads as fast as a minute. */
  private awayKills(kills: number, floor: number, overkill: number) {
    const featured = featuredFor(floor);
    const band = bandFor(floor);
    const lap = Math.min(lapOf(floor), CORRUPTION.length - 1);
    let odds = CARD_ODDS.monster / (this.collectorMult() * this.overkillMult(overkill));
    if (this.debugCards) odds = Math.max(1, odds / 500);
    for (const def of new Set([featured, ...band])) {
      const share = (def.id === featured.id ? 0.5 : 0) + (0.5 * band.filter((d) => d.id === def.id).length) / band.length;
      const n = Math.round(kills * share);
      if (!n) continue;
      const id = def.id;
      const before = this.s.slain[id] ?? 0;
      this.s.slain[id] = before + n;
      if (lap) (this.s.slainLaps[id] ??= CORRUPTION.map(() => 0))[lap] += n;
      for (const kill of dropKills(before, n, poisson(n / odds))) this.giveCard(id, false, 'sweep', undefined, kill);
    }
  }

}
