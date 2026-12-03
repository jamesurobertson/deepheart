import * as THREE from 'three';
import type { Atlas, Rect } from '../render/atlas.ts';
import { BOUND, COMPS, LEGENDS, LEGEND_BY_ID, ZONES, boundName, type BoundId, type LegendId } from '../game/data.ts';
import type { Game } from '../game/game.ts';
import { fmt } from '../game/format.ts';
import { KOKO_EYE, KOKO_FUR, KOKO_ROWS, KOKO_TAIL } from './koko.ts';
import { spiritForm, spriteFrames, uiAtlas } from './px.ts';
import { t, type UiKey } from '../i18n/index.ts';

/**
 * The Keep, the castle above the dungeon: a top-down map in the dungeon's own tiles. You come up the stairs in the
 * Entrance and walk the rooms with your party trailing behind. Walk up to the shrine, a trader, the treasury's great
 * chest or the stairs and its label lights up with a key to press to use it.
 */

/** A place to use: the stairs, a trader, the expedition ladder, the Heart, a Spirit on offer in the shrine
 *  (`offer:<id>`), one of yours in the Great Hall (`legend:<id>`) or one of the Bound (`bound:<id>`). */
export type KeepStation = 'stairs' | 'dan' | 'victor' | 'trips' | 'heart' | 'koko' | 'shrine' | `offer:${LegendId}` | `legend:${LegendId}` | `bound:${BoundId}`;

/** The rune stone in the shrine once every Spirit has joined you: an arched standing stone, lit from the left, cracked,
 *  the soul glyph carved in it (r: it glows), on a stepped plinth. */
const RUNE_STONE = [
  '.....oooooooo.....',
  '...oollbbbbbsoo...',
  '..ollbbbbbbbbsso..',
  '..olbbbbbbbbbbso..',
  '.olbbbbbbbbbbbbso.',
  '.olbbbbbbbbbbbbso.',
  '.olbbbbbbbbbbbbso.',
  '.olbbbbbrbbbbcbso.',
  '.olbbbbrrrbbcbbso.',
  '.olbbbrrrrrbbbbso.',
  '.olbbbrrrrrbbbbso.',
  '.olbbbrrrrrbbbbso.',
  '.olbbbbrrrbbbbbso.',
  '.olbbbrbrbrbbbbso.',
  '.olbbrbrbrbrbbbso.',
  '.olbbbbbbbbbbbbso.',
  '.olbbbbbbbbbbbbso.',
  '.olbcbbbbbbbbbbso.',
  '.olbbcbbbbbbbbbso.',
  '.olbbcbbbbbbbbbso.',
  '.olbbbbbbbbbbcbso.',
  '.olbbbbbbbbbcbbso.',
  'oooooooooooooooooo',
  'oppppppppppppppqqo',
  'oqqqqqqqqqqqqqqqqo',
  'oooooooooooooooooo',
];
const RUNE_STONE_COLORS: Record<string, string> = { o: '#1a1216', l: '#8a7a92', b: '#5a4a64', s: '#3e3248', c: '#2a2030', p: '#6b5e73', q: '#3e3248' };

/** Floor rectangles (x, y, w, h) for the rooms and the halls between them; the walls grow around them. The first room
 *  is the Heart's. */
const ROOMS: [number, number, number, number][] = [[1, 2, 13, 10], [16, 2, 15, 10], [1, 16, 9, 8], [12, 15, 22, 9], [36, 15, 34, 9], [17, 27, 12, 9]];
// (No way into the treasury: a sealed room, its gold in sight and out of reach. It runs on past where the camera
// stops, so it looks bigger than the screen.)
const HALLS: [number, number, number, number][] = [[22, 12, 3, 3], [10, 19, 2, 2], [5, 12, 2, 4], [20, 24, 2, 3]];
/** How close (in tiles) the hero's middle may come to a wall at its side. */
const SIDE_GAP = 0.45;
/** How far (in tiles) the hero's feet stay from a south wall. */
const SOUTH_GAP = 0.2;
/** How close (in tiles, middle to middle) the hero may come to a column from the side. */
const COLUMN_REACH = 0.72;
const W = 71;
/** The castle as the camera frames it: everything but the far end of the treasury. */
const CASTLE_W = 47;
const H = 37;

/** Things in the rooms: [sprite, x, y, how]: standing on the cell (and in the way), 'flat' on the floor, 'wall' hung
 *  on a wall face, 'soul' a wall piece run soul-purple. */
type Thing = [string, number, number, ('flat' | 'wall' | 'soul')?];
const THINGS: Thing[] = [
  ['wall_banner_blue', 17, 1, 'soul'], ['wall_banner_blue', 20, 1, 'soul'], ['wall_banner_blue', 26, 1, 'soul'], ['wall_banner_blue', 29, 1, 'soul'],
  ...[15, 19, 27, 31].flatMap((x): Thing[] => [['column', x, 17], ['column', x, 22]]),
  // The Great Hall: two banners in soul purple.
  ['wall_banner_blue', 17, 14, 'soul'], ['wall_banner_blue', 28, 14, 'soul'],
  // Red either side of the door up to the Heart.
  ['wall_banner_red', 2, 15, 'wall'], ['wall_banner_red', 8, 15, 'wall'],
  // The treasury, packed with chests in rows.
  ...Array.from({ length: 17 }, (_, k) => 36 + 2 * k).flatMap((x) => [16, 18, 20, 22].map((y): Thing => ['chest_full_open', x, y])),
  ...Array.from({ length: 9 }, (_, k): Thing => ['wall_banner_yellow', 37 + 4 * k, 14, 'wall']),
  ['wall_banner_red', 3, 1, 'wall'], ['wall_banner_red', 11, 1, 'wall'],
];
/** The way down: a flight of steps in the entrance room going down from left to right into the east wall, like the
 *  stairs in the dungeon's rooms. One step a tile, three tiles wide. */
const STAIRS = { x: 21, y: 31, steps: 8, wide: 3 };
/** How far down (in pixels) the stairs' step `i` is: also how tall the wall above it shows. */
const stairDepth = (i: number) => Math.min(14, 3 + i * 2);
/** How far down the stairs (x, feet) is, in pixels, and which step: 0 off them. */
const onStairs = (x: number, feet: number) => {
  const i = Math.floor(x - STAIRS.x);
  return i >= 0 && i < STAIRS.steps && feet > STAIRS.y && feet <= STAIRS.y + STAIRS.wide + 0.2 ? { step: i, depth: stairDepth(i) } : null;
};
const STAIR_CELLS = Array.from({ length: STAIRS.steps }, (_, i) => Array.from({ length: STAIRS.wide }, (_, j): [number, number] => [STAIRS.x + i, STAIRS.y + j])).flat();
/** Doors, set into the wall at the foot of a corridor (where its left side is, and the row its top is on): the Keep's
 *  entrance, and the way up to the Heart, shut until your first awakening. */
const ENTRANCE_DOOR: [number, number] = [20, 25];
const HEART_DOOR: [number, number] = [5, 14];
/** While it's shut: the doorway, so no one walks onto the door. */
const HEART_DOOR_SHUT = new Set([0, 1].flatMap((x) => [0, 1].map((y) => `${HEART_DOOR[0] + x},${HEART_DOOR[1] + y}`)));
/** The ladder hunters climb down on expeditions (shown once expeditions are open). */
const LADDER: [number, number] = [27, 27];
/** The Heart stands on its plinth here; the Bound around the room once you've awakened. */
const HEART: [number, number] = [7, 4];
/** Screen pixels kept clear round a baked sprite for its glow (the widest is a flashing Spirit's 8px). */
const GLOW_ROOM = 10;
/** A flash's brightness in tenths, so each step is baked once rather than every frame being new. */
const flashStep = (flash: number) => Math.round(flash * 10) / 10;
/** Where each Bound stands: the four that make a Spirit's effect stronger on the Heart's right, the rest on its left. */
const BOUND_AT: Record<BoundId, [number, number]> = {
  ogre: [2, 7], lich: [4, 7], pitlord: [2, 10], frost: [4, 10],
  troll: [10, 7], golem: [12, 7], thing: [10, 10], ent: [12, 10],
};
/** The traders, Victor two tiles below Dan, both facing into the room (right). */
const PEOPLE: { id: 'dan' | 'victor'; sprite: string; x: number; y: number }[] = [{ id: 'dan', sprite: 'ef_elf_m', x: 3, y: 18 }, { id: 'victor', sprite: 'victor', x: 3, y: 20 }];
/** Koko, the Keep's cat: sitting two tiles below Victor. Walk up and pet her. */
const KOKO: [number, number] = [3, 22];
const KOKO_HEART = ['xx.xx', 'xxxxx', '.xxx.', '..x..'];
/** Seconds a pet lasts (her tail swishing), and how long the little heart floats up for. */
const PET_TIME = 2.5;
const HEART_TIME = 1.6;
/** The first awakening as it plays in the Heart's room, in scene seconds: the Heart lights, the Bound rise one a zone
 *  (riseGap apart) as columns of light strike down on them; a hush, the room dark but for the Heart, as the camera
 *  pushes in; the burst, in slow motion for `slow` seconds; they kneel, the title lands, and you're left standing there. */
const AWAKEN_SCENE = { light: 2.4, souls: [1.8, 4], rise: 3.6, riseGap: 0.5, hush: 7.9, burst: 9.1, slow: 0.7, kneel: 9.9, words: 10.4, end: 14.2 };
const easeOut = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 3;
const easeInOut = (p: number) => {
  const x = Math.min(1, Math.max(0, p));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
/** A repeatable random number from 0 to 1 for a seed: the scene's sparks fly the same way every frame. */
const seeded = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Seconds between pets while the key or button is held on Koko. */
const PET_REPEAT = 0.25;
/** What each station is, where it's used from (cells you stand on), where its label floats, and (spirits, which you
 *  can walk through) the cells of its body that a click picks it by. */
type Station = { id: KeepStation; label: string; cells: [number, number][]; tag: [number, number]; body?: [number, number][] };
/** A station that is always there, its name a message key (looked up when it's shown). */
type FixedStation = Omit<Station, 'label'> & { label: UiKey };
const STATIONS: FixedStation[] = [
  // (Written out, not mapped from PEOPLE: a call here would keep the Keep, names and all, in the demo's bundle.)
  { id: 'dan', label: 'keep.station.dan', cells: [[2, 18], [3, 19], [4, 18], [3, 17]], tag: [3, 19.55], body: [[3, 18], [3, 17]] },
  { id: 'victor', label: 'keep.station.victor', cells: [[2, 20], [3, 21], [4, 20], [3, 19]], tag: [3, 21.55], body: [[3, 20], [3, 19]] },
  // The way down works from anywhere round the stairs, not just on them.
  { id: 'stairs', label: 'keep.station.stairs', cells: Array.from({ length: STAIRS.steps + 1 }, (_, k) => STAIRS.x - 1 + k).flatMap((x) => [30, 31, 32, 33, 34].map((y): [number, number] => [x, y])), tag: [25, 35.1], body: STAIR_CELLS },
  { id: 'koko', label: 'keep.station.koko', cells: [[2, 21], [3, 21], [2, 22], [4, 22], [2, 23], [3, 23], [4, 23]], tag: [KOKO[0], KOKO[1] + 1.55], body: [KOKO, [KOKO[0], KOKO[1] - 1]] },
  { id: 'heart', label: 'keep.station.heart', cells: [[6, 5], [7, 5], [8, 5], [6, 4], [8, 4]], tag: [7, 6.1], body: [[7, 4], [7, 3]] },
];
const TRIPS: FixedStation = { id: 'trips', label: 'keep.station.trips', cells: [[27, 27], [26, 27], [28, 27], [27, 28], [26, 28], [28, 28]], tag: [27, 28.55], body: [[27, 27]] };
/** Where you arrive: just off the top of the stairs (not so close the way down is on offer), the party coming up them
 *  behind you. */
const ARRIVE: [number, number] = [18, 32];
const SPEED = 5.5;
/** Milliseconds a click is held before the hero starts following the pointer. */
const HOLD_AFTER = 220;
/** The reroll's beat, the same as the Spirits menu's (its vanish and arrive animations): seconds the old offer takes to
 *  warp out, each new spirit to rise in, and between one rising and the next. */
const WARP = 0.38;
const RISE = 0.6;
const STAGGER = 0.14;
/** Seconds a levelled-up figure's hop and light last. */
const CHEER = 0.9;
/** The menu's arrive easing, cubic-bezier(0.2, 1.5, 0.4, 1): a quick rise that overshoots and settles. */
const overshoot = (progress: number) => 1 + 2.4 * (progress - 1) ** 3 + 1.4 * (progress - 1) ** 2;
/** The shrine: the Spirits on offer float here as spirits, big, side by side (their feet on these cells). */
const SHRINE: [number, number] = [23, 6];
const SPIRITS: [number, number][] = [[18, 7], [23, 7], [28, 7]];
/** Where the Spirits you've summoned hang out in the Great Hall, in the order they're listed: spread about the room,
 *  clear of the columns, and far enough in from the side walls (x 13 to 32) for the widest of them (the Hungry Dark).
 *  One spot for every Spirit, and two to spare. */
const GUARDS: [number, number][] = [
  [13, 16], [17, 16], [29, 16], [32, 16], [14, 18], [20, 18], [26, 18], [32, 18], [13, 21],
  [17, 21], [29, 21], [32, 21], [14, 23], [19, 23], [27, 23], [32, 23], [20, 16], [26, 16],
  [16, 20], [30, 20], [21, 21], [25, 21], [30, 23], [23, 19], [23, 23], [23, 16],
];
/** The trail keeps a point every this many cells the hero walks. */
const TRAIL_STEP = 0.08;
/** The way the party winds round the Entrance when you arrive (the hero first). */
const ENTRANCE_WIND: [number, number][] = [[18.5, 32.5], [21.2, 32.5], [28.4, 32.5]];
/** Cells along the hero's trail between one follower and the next. */
const GAP = 0.9;
/** How far (in trail points) a companion's place has to move for it to cut across rather than run the trail. */
const SWAP_JUMP = (1.5 * GAP) / TRAIL_STEP;

/** Which tile shows where: '.' floor, '#' wall, ' ' nothing. Every wall shows a cap line where it meets the floor;
 *  a wall with floor below it shows a brick face, one beside the floor a thin edge. */
function autotile(cells: string[][]) {
  const at = (x: number, y: number) => cells[y]?.[x] ?? ' ';
  const floor = (x: number, y: number) => at(x, y) === '.';
  const layers: { x: number; y: number; name: string }[][] = [[], [], []];
  const put = (layer: number, x: number, y: number, name: string) => layers[layer].push({ x, y, name });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (floor(x, y)) {
      put(0, x, y, 'floor');
      continue;
    }
    if (at(x, y) !== '#') continue;
    const fb = floor(x, y + 1), fa = floor(x, y - 1), fl = floor(x - 1, y), fr = floor(x + 1, y);
    if (fb) {
      put(1, x, y, fl && !fr ? 'wall_left' : fr && !fl ? 'wall_right' : 'wall_mid');
      put(2, x, y - 1, 'wall_top_mid');
    } else if (fa) {
      // The far side of a room's south wall: its cap along the last floor row, its outer face below.
      put(1, x, y, 'wall_mid');
      put(2, x, y - 1, 'wall_top_mid');
    } else if (fr || floor(x + 1, y + 1) || floor(x + 1, y - 1)) put(2, x, y, 'wall_edge_mid_right');
    else if (fl || floor(x - 1, y + 1) || floor(x - 1, y - 1)) put(2, x, y, 'wall_edge_mid_left');
  }
  return layers;
}

export class KeepView {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private game: Game;
  private cells: string[][];
  private tiles: ReturnType<typeof autotile>;
  private blocked = new Set<string>();
  /** Columns stand in the way only round their base: you can walk right in front of one, or behind it. */
  private columns: [number, number][] = [];
  /** Floor squares with a south wall's cap drawn along their bottom. */
  private capped = new Set<string>();
  /** The hero (cell units, feet at the point), the trail it leaves, a path to walk when you click, the camera. */
  // (Facing left: just up the stairs, which come up from the right.)
  private hero = { x: ARRIVE[0] + 0.5, y: ARRIVE[1] + 0.5, left: true, moving: false };
  private trail: { x: number; y: number }[] = [];
  private path: { x: number; y: number }[] = [];
  private cam = { x: 0, y: 0 };
  /** Where each of your party is standing and which way they face (they run to their places, never jump). */
  private party = new Map<number, { idx: number; want?: number; x: number; y: number; left: boolean; running: boolean; arriving?: { x: number; y: number }[] }>();
  /** Once the party has been placed: anyone joining after that runs in from somewhere out of sight. */
  private partyPlaced = false;
  private zoom = 3;
  private time = 0;
  /** The station your hero is standing at, ready to use. */
  near: KeepStation | null = null;
  /** The offered Spirit picked in the Spirits menu: it stays lit, wherever you stand, until you next move. */
  pinned: KeepStation | null = null;
  /** The station under the pointer, and the one you clicked and are walking to (used when you get there). */
  hover: KeepStation | null = null;
  /** The pointer is over a station's label (it counts as pointing at the station). */
  labelHover: KeepStation | null = null;
  private goal: KeepStation | null = null;
  /** A held click: where the pointer is on screen (the camera moves under it), where it went down, when, and whether
   *  the hero has started following it. */
  private held: { x: number; y: number; x0: number; y0: number; at: number; following: boolean } | null = null;
  /** Going down the stairs: what to do once at the bottom (the hero and party walk it first). */
  leaving: { then: () => void; at: number } | null = null;
  /** Moving with the keys (the labels then show which key uses a thing), rather than the mouse. */
  keyed = false;
  /** Called when you reach a station you clicked, or click the one you're at. */
  onUse: (id: KeepStation) => void = () => {};
  /** The scene's sounds as they come: each of the Bound rising (its zone), each heartbeat (how many so far), the hush,
   *  the burst and the title. */
  onSceneSound: (cue: 'step' | 'rise' | 'beat' | 'hush' | 'burst' | 'title', k: number) => void = () => {};
  /** The first awakening playing out (seconds in), the bound souls it brought, and what to do when it ends. */
  private awakening: { t: number; gain: number; beat: number; steps: number; stepAt: number; onEnd: () => void } | null = null;
  private pettedUntil = 0;
  /** A heart floating up for each pet: when it set off, where it started beside her head, and seconds per pixel up. */
  private hearts: { at: number; dx: number; dy: number; pace: number }[] = [];

  constructor(game: Game, host: HTMLElement) {
    this.game = game;
    this.canvas.className = 'keep-view';
    host.prepend(this.canvas);
    this.g = this.canvas.getContext('2d')!;
    this.cells = Array.from({ length: H }, () => Array(W).fill(' '));
    for (const [x0, y0, w, h] of [...ROOMS, ...HALLS]) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.cells[y][x] = '.';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (this.cells[y][x] === '.') continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.cells[y + dy]?.[x + dx] === '.') this.cells[y][x] = '#';
    }
    this.tiles = autotile(this.cells);
    // A south wall's cap is drawn along the bottom of the room's last floor row.
    for (const piece of this.tiles[2]) if (piece.name === 'wall_top_mid' && this.cells[piece.y]?.[piece.x] === '.') this.capped.add(`${piece.x},${piece.y}`);
    for (const [name, x, y, how] of THINGS) {
      if (how) continue;
      if (name === 'column') this.columns.push([x, y]);
      else this.blocked.add(`${x},${y}`);
    }
    // The Heart's plinth stands in the way; spirits don't (you walk right through them).
    this.blocked.add(`${HEART[0]},${HEART[1]}`);
    for (const p of PEOPLE) this.blocked.add(`${p.x},${p.y}`);
    this.blocked.add(`${KOKO[0]},${KOKO[1]}`);
    // Everyone comes up the stairs: the party starts wound round the Entrance behind you, as if they'd walked it.
    // Back from a reload, you stand where you were, the party strung out along the way back to the stairs.
    const spot = game.s.keepSpot;
    const back = spot && this.walkable(spot[0] + 0.5, spot[1] + 0.5) ? this.route(spot[0], spot[1], ARRIVE[0], ARRIVE[1]) : [];
    if (spot && back.length) {
      this.hero.x = spot[0] + 0.5;
      this.hero.y = spot[1] + 0.5;
    }
    const wind: [number, number][] = [...(back.length ? [[this.hero.x, this.hero.y] as [number, number], ...back.map((p): [number, number] => [p.x, p.y])] : []), ...ENTRANCE_WIND];
    for (let k = 0; k < wind.length - 1; k++) {
      const [ax, ay] = wind[k], [bx, by] = wind[k + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / TRAIL_STEP);
      for (let i = 0; i < steps; i++) this.trail.push({ x: ax + ((bx - ax) * i) / steps, y: ay + ((by - ay) * i) / steps });
    }
    this.canvas.addEventListener('pointerdown', this.onPointer);
    this.canvas.addEventListener('pointermove', this.onHover);
    this.canvas.addEventListener('pointerleave', this.onLeave);
    this.canvas.addEventListener('pointerup', this.onRelease);
    this.canvas.addEventListener('pointercancel', this.onRelease);
    this.cam = { x: this.hero.x, y: this.hero.y };
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.onPointer);
    this.canvas.removeEventListener('pointermove', this.onHover);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('pointerup', this.onRelease);
    this.canvas.removeEventListener('pointercancel', this.onRelease);
    this.canvas.remove();
  }

  private walkable(x: number, y: number) {
    const cx = Math.floor(x), cy = Math.floor(y);
    if (this.cells[cy]?.[cx] !== '.' || this.blocked.has(`${cx},${cy}`)) return false;
    if (!this.game.s.awakens && HEART_DOOR_SHUT.has(`${cx},${cy}`)) return false;
    // Not half over a side wall: the hero (and the party in its footsteps) is a tile wide.
    const fx = x - cx;
    if (fx < SIDE_GAP && this.cells[cy][cx - 1] !== '.') return false;
    if (fx > 1 - SIDE_GAP && this.cells[cy][cx + 1] !== '.') return false;
    if (this.columns.some(([bx, by]) => Math.abs(x - (bx + 0.5)) < COLUMN_REACH && y > by + 0.3 && y < by + 0.85)) return false;
    // On the last row before a south wall, the feet stay off the cap along its bottom.
    if (y - cy > 1 - SOUTH_GAP && this.capped.has(`${cx},${cy}`)) return false;
    return true;
  }

  /** A step from (x, y) to (nx, ny) that isn't climbing straight off the stairs: from the floor you can drop onto
   *  them anywhere, but the way off them is up the steps, at their top (left) end. */
  private offStairs(x: number, y: number, nx: number, ny: number) {
    return !onStairs(x, y) || !!onStairs(nx, ny) || nx < STAIRS.x;
  }

  /** The Bound and where each stands, once you've awakened. */
  private bound() {
    return this.game.s.awakens ? BOUND.map((b) => ({ b, at: BOUND_AT[b.id] })) : [];
  }

  /** The Spirits you've summoned and where each stands (you can walk through them). */
  private guards() {
    return LEGENDS.filter((d) => this.game.legendLv(d.id) > 0).slice(0, GUARDS.length).map((d, k) => ({ d, at: GUARDS[k] }));
  }
  /** How far each offered spirit has come into its own colors (by sprite), and its flash as it does. */
  private lit = new Map<string, { amt: number; flash: number }>();
  /** The offer last drawn, the one before it (warping out) and when it changed. */
  private offerKey: string | null = null;
  private offerOld: LegendId[] = [];
  private offerAt = -99;
  /** The Spirit or Bound soul just levelled up from its window, and when (on the real clock, as the window's flare is). */
  private cheered: { id: KeepStation; at: number } | null = null;

  /** Levelled up: it hops in a column of light with a burst of sparks, while its card flares in the window. */
  cheer(id: KeepStation) {
    this.cheered = { id, at: performance.now() / 1000 };
  }

  /** The point under a spot on screen, in cells. */
  private pointAt(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    return [this.cam.x + (e.clientX - r.left - r.width / 2) / (16 * this.zoom), this.cam.y + (e.clientY - r.top - r.height / 2) / (16 * this.zoom)] as const;
  }

  /** The cell under a pointer. */
  private cellAt(e: PointerEvent) {
    const [x, y] = this.pointAt(e);
    return [Math.floor(x), Math.floor(y)] as const;
  }

  /** The station a cell belongs to: a spirit's own body, or something solid with a spot to use it from beside it. */
  private stationAt(tx: number, ty: number) {
    const all = this.stations();
    const body = all.find((s) => s.body?.some(([x, y]) => x === tx && y === ty));
    if (body) return body.id;
    const st = all.find((s) => s.cells.some(([x, y]) => Math.abs(x - tx) <= 1 && Math.abs(y - ty) <= 1));
    return st && !this.walkable(tx + 0.5, ty + 0.5) ? st.id : null;
  }

  /** Click (or tap) a spot: walk there by the shortest way round. Click a station and you walk up and use it. Hold
   *  the button down and the hero follows the pointer, as in the dungeon. */
  private onPointer = (e: PointerEvent) => {
    // (The first awakening plays through: it's the moment you've been building to.)
    if (this.awakening) return;
    this.keyed = false;
    const [tx, ty] = this.cellAt(e);
    const station = this.stationAt(tx, ty);
    if (station) {
      // Held on Koko, the petting goes on until you let go.
      if (station === 'koko') {
        this.petHeld = true;
        this.canvas.setPointerCapture(e.pointerId);
      }
      return this.useOrWalk(station);
    }
    this.goal = null;
    this.path = this.route(Math.floor(this.hero.x), Math.floor(this.hero.y), tx, ty);
    this.held = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), following: false };
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onHover = (e: PointerEvent) => {
    const [tx, ty] = this.cellAt(e);
    this.hover = this.stationAt(tx, ty) ?? this.labelHover;
    if (!this.held) return;
    this.held.x = e.clientX;
    this.held.y = e.clientY;
    // Dragging away from where you pressed starts following straight off.
    if (Math.hypot(e.clientX - this.held.x0, e.clientY - this.held.y0) > 12) this.held.following = true;
  };

  private onLeave = () => {
    this.hover = null;
  };

  /** Letting go: a quick click keeps walking where you clicked; a hold stops where you are. */
  private onRelease = () => {
    if (this.held?.following) this.path = [];
    this.held = null;
    this.petHeld = false;
  };

  /** A key or button held on Koko: she's petted again every PET_REPEAT while you're beside her. */
  petHeld = false;
  private nextPet = 0;

  pet() {
    this.nextPet = this.time + PET_REPEAT;
    this.game.petKoko();
    this.pettedUntil = this.time + PET_TIME;
    // Pet her again and again and the hearts stack up, each from a little to one side.
    this.hearts = this.hearts.filter((h) => this.time - h.at < HEART_TIME).slice(-11);
    const first = !this.hearts.length;
    this.hearts.push({ at: this.time, dx: first ? 0 : Math.round(Math.random() * 22 - 11), dy: first ? 0 : Math.round(Math.random() * 9), pace: first ? 0.2 : 0.08 + Math.random() * 0.1 });
  }

  /** Down the stairs: the hero walks to the top of the flight and down it, the party following, then `then`. Returns
   *  false when there's no way to walk there. */
  goDown(then: () => void) {
    if (this.leaving) return true;
    const mid = STAIRS.y + STAIRS.wide / 2;
    const from = [Math.floor(this.hero.x), Math.floor(this.hero.y)] as const;
    const onFlight = onStairs(this.hero.x, this.hero.y);
    const entry = onFlight ? [] : this.route(from[0], from[1], STAIRS.x - 1, Math.floor(mid));
    if (!onFlight && !entry.length && !(from[0] === STAIRS.x - 1 && from[1] === Math.floor(mid))) return false;
    this.goal = null;
    this.held = null;
    // Already on the flight: on down from where you are (far enough down, the screen goes at once: see frame).
    this.path = onFlight ? [{ x: STAIRS.x + STAIRS.steps - 0.6, y: this.hero.y }] : [...entry, { x: STAIRS.x + 0.2, y: mid }, { x: STAIRS.x + STAIRS.steps - 0.6, y: mid }];
    this.leaving = { then, at: this.time };
    return true;
  }

  /** Use a station you're at, or walk up to it and use it when you get there. */
  useOrWalk(id: KeepStation) {
    this.keyed = false;
    if (this.near === id) {
      this.goal = null;
      this.path = [];
      this.onUse(id);
      return;
    }
    this.walkTo(id);
    this.goal = id;
  }

  /** The first awakening: in through the Heart room's door and up to the Heart, which wakes and binds the Bound. */
  playAwakening(gain: number, onEnd: () => void) {
    const door = HEART_DOOR[0] + 1;
    this.hero.x = door;
    this.hero.y = HEART_DOOR[1] + 1.5;
    this.hero.left = false;
    // The party strung out down the hall behind you.
    this.trail = Array.from({ length: 200 }, (_, k) => ({ x: door, y: this.hero.y + k * TRAIL_STEP }));
    this.party.clear();
    this.path = [{ x: door, y: HEART[1] + 6.5 }, { x: HEART[0] + 0.5, y: HEART[1] + 2.6 }];
    this.goal = null;
    this.held = null;
    this.cam = { x: HEART[0] + 0.5, y: HEART[1] + 3.2 };
    this.awakening = { t: 0, gain, beat: 0, steps: 0, stepAt: 0, onEnd };
  }

  get inScene() {
    return !!this.awakening;
  }

  /** The Skip button: straight to the end, everyone in place, the HUD back. */
  skipScene() {
    const scene = this.awakening;
    if (!scene) return;
    this.hero.x = HEART[0] + 0.5;
    this.hero.y = HEART[1] + 2.6;
    this.path = [];
    this.awakening = null;
    scene.onEnd();
  }

  /** Arrive in front of the Heart instead of on the stairs (after an awakening), the party gathered round. */
  arriveAtHeart() {
    this.hero.x = HEART[0] + 0.5;
    this.hero.y = HEART[1] + 2.6;
    this.trail = Array.from({ length: 400 }, (_, k) => ({ x: this.hero.x + Math.sin(k * 0.05) * 1.5, y: this.hero.y + Math.min(3, k * 0.012) }));
    this.path = [];
    this.party.clear();
    this.cam = { x: this.hero.x, y: this.hero.y - 1 };
  }

  /** Walk up to a station, to whichever of its spots is the shortest way. */
  walkTo(id: KeepStation) {
    const st = this.stations().find((s) => s.id === id);
    if (!st) return;
    const from = [Math.floor(this.hero.x), Math.floor(this.hero.y)] as const;
    const routes = st.cells.map(([x, y]) => (x === from[0] && y === from[1] ? [] : this.route(from[0], from[1], x, y))).filter((r, k) => r.length || (st.cells[k][0] === from[0] && st.cells[k][1] === from[1]));
    this.path = routes.sort((a, b) => a.length - b.length)[0] ?? [];
  }

  /** Breadth-first search over the floor, around anything standing in the way. */
  /** The floor square nearest the hero (by walking) that's just outside the view, for a newcomer to run in from. */
  private offscreenCell(w: number, h: number) {
    const half = { x: w / (2 * 16 * this.zoom) + 1, y: h / (2 * 16 * this.zoom) + 1.5 };
    const out = (x: number, y: number) => Math.abs(x + 0.5 - this.cam.x) > half.x || Math.abs(y + 0.5 - this.cam.y) > half.y;
    const sx = Math.floor(this.hero.x), sy = Math.floor(this.hero.y);
    const seen = new Set<string>([`${sx},${sy}`]);
    const queue: [number, number][] = [[sx, sy]];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      if (out(x, y)) return { x, y };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${x + dx},${y + dy}`;
        if (seen.has(key) || !this.walkable(x + dx + 0.5, y + dy + 0.5)) continue;
        seen.add(key);
        queue.push([x + dx, y + dy]);
      }
    }
    return null;
  }

  private route(sx: number, sy: number, tx: number, ty: number) {
    if (!this.walkable(tx + 0.5, ty + 0.5)) return [];
    const prev = new Map<string, string | null>([[`${sx},${sy}`, null]]);
    const queue: [number, number][] = [[sx, sy]];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${x + dx},${y + dy}`;
        if (prev.has(key) || !this.walkable(x + dx + 0.5, y + dy + 0.5) || !this.offStairs(x + 0.5, y + 0.5, x + dx + 0.5, y + dy + 0.5)) continue;
        prev.set(key, `${x},${y}`);
        queue.push([x + dx, y + dy]);
      }
    }
    const path: { x: number; y: number }[] = [];
    for (let key: string | null | undefined = `${tx},${ty}`; key && prev.has(key); key = prev.get(key)) {
      const [x, y] = key.split(',').map(Number);
      path.unshift({ x: x + 0.5, y: y + 0.5 });
    }
    return path.slice(1);
  }

  /** One frame: walk (keys first, else the clicked path), drag the trail, use stations, draw. */
  frame(dt: number, keys: { x: number; y: number }, w: number, h: number, zoomW = w) {
    this.time += dt;
    const hero = this.hero;
    // On the way down the stairs nothing steers; once at the bottom (or if it's taking too long), on down.
    if (this.leaving) {
      keys = { x: 0, y: 0 };
      this.held = null;
      // (On down a few steps in: the screen goes before you reach the bottom.)
      const step = onStairs(hero.x, hero.y)?.step ?? -1;
      if (step >= 3 || (!this.path.length && this.time - this.leaving.at > 0.3) || this.time - this.leaving.at > 4) {
        const then = this.leaving.then;
        this.leaving.then = () => {};
        then();
      }
    }
    const scene = this.awakening;
    if (scene) {
      const was = scene.t;
      // The burst plays out in slow motion.
      const slow = scene.t >= AWAKEN_SCENE.burst && scene.t < AWAKEN_SCENE.burst + AWAKEN_SCENE.slow ? 0.3 : 1;
      scene.t += dt * slow;
      const crossed = (at: number) => was < at && scene.t >= at;
      keys = { x: 0, y: 0 };
      this.held = null;
      // The Heart's beat quickens as the Bound rise, races in the hush, and calms after the burst.
      const rate = scene.t < AWAKEN_SCENE.light ? 0 : scene.t < AWAKEN_SCENE.rise ? 1.1 : scene.t < AWAKEN_SCENE.hush ? 1.1 + (scene.t - AWAKEN_SCENE.rise) * 0.35 : scene.t < AWAKEN_SCENE.burst ? 3.4 : 0.9;
      const beats = Math.floor(scene.beat);
      scene.beat += dt * slow * rate;
      if (Math.floor(scene.beat) > beats && scene.t < AWAKEN_SCENE.burst) this.onSceneSound('beat', beats);
      for (const { b } of this.bound()) if (crossed(AWAKEN_SCENE.rise + b.zone * AWAKEN_SCENE.riseGap)) this.onSceneSound('rise', b.zone);
      if (crossed(AWAKEN_SCENE.hush)) this.onSceneSound('hush', 0);
      if (crossed(AWAKEN_SCENE.burst)) this.onSceneSound('burst', 0);
      if (crossed(AWAKEN_SCENE.words)) this.onSceneSound('title', 0);
      // Your hero's footsteps on the way up to the Heart.
      if (this.hero.moving && scene.t - scene.stepAt >= 0.32) {
        scene.stepAt = scene.t;
        this.onSceneSound('step', scene.steps++);
      }
      if (scene.t >= AWAKEN_SCENE.end) {
        this.awakening = null;
        scene.onEnd();
      }
    }
    if (this.petHeld && this.near === 'koko' && this.time >= this.nextPet) this.pet();
    let vx = keys.x, vy = keys.y;
    // A press held a moment becomes following, like a drag.
    if (this.held && !this.held.following && performance.now() - this.held.at > HOLD_AFTER) this.held.following = true;
    if (vx || vy) {
      this.path = [];
      this.goal = null;
      this.keyed = true;
    } else if (this.held?.following) {
      this.path = [];
      const [tx, ty] = this.pointAt({ clientX: this.held.x, clientY: this.held.y });
      vx = tx - hero.x;
      vy = ty - hero.y;
      // Close enough: stand still rather than jitter on the spot.
      if (Math.hypot(vx, vy) < 0.3) vx = vy = 0;
    } else if (this.path.length) {
      const next = this.path[0];
      vx = next.x - hero.x;
      vy = next.y - hero.y;
      if (Math.hypot(vx, vy) < 0.12) this.path.shift();
    }
    const len = Math.hypot(vx, vy);
    hero.moving = len > 0.01;
    if (hero.moving) this.pinned = null;
    if (hero.moving) {
      const step = Math.min(len, SPEED * dt) / len;
      const nx = hero.x + vx * step, ny = hero.y + vy * step;
      // Slide along walls: each axis on its own.
      if (this.walkable(nx, hero.y) && this.offStairs(hero.x, hero.y, nx, hero.y)) hero.x = nx;
      if (this.walkable(hero.x, ny) && this.offStairs(hero.x, hero.y, hero.x, ny)) hero.y = ny;
      if (vx) hero.left = vx < 0;
      const last = this.trail[0];
      if (Math.hypot(hero.x - last.x, hero.y - last.y) > TRAIL_STEP) {
        this.trail.unshift({ x: hero.x, y: hero.y });
        this.trail.length = Math.min(this.trail.length, 900);
        // Everyone's place along the trail moves back one with it, so they stay where they stand.
        for (const at of this.party.values()) at.idx += 1;
      }
    }
    const cx = Math.floor(hero.x), cy = Math.floor(hero.y);
    const spot = this.game.s.keepSpot;
    if (!spot || spot[0] !== cx || spot[1] !== cy) this.game.s.keepSpot = [cx, cy];
    // Where two stations share a square, the one you're walking to wins, else the smaller one (the ladder by the stairs).
    const here = this.stations().filter((st) => st.cells.some(([x, y]) => x === cx && y === cy));
    this.near = (here.find((st) => st.id === this.goal) ?? here.sort((a, b) => a.cells.length - b.cells.length)[0])?.id ?? null;
    if (this.goal && !this.path.length) {
      const goal = this.goal;
      this.goal = null;
      if (this.near === goal) this.onUse(goal);
    }
    this.draw(dt, w, h, zoomW);
  }

  /** Every station right now: the fixed ones, each Spirit on offer in the shrine and each of yours where it stands
   *  (used from the cells beside and in front of it; named just below it). */
  private stations(): Station[] {
    // A spirit is used from where it stands or right beside it; its body (it stands tall) is what you click.
    const figure = (id: KeepStation, label: string, [x, y]: [number, number], tall: number): Station => ({
      id, label, tag: [x, y + 1.55],
      cells: [[x, y], [x - 1, y], [x + 1, y], [x, y + 1], [x - 1, y + 1], [x + 1, y + 1]],
      body: Array.from({ length: tall }, (_, k) => [x, y - k] as [number, number]),
    });
    const offer = this.game.legendOffer().slice(0, SPIRITS.length).map((id, k) => figure(`offer:${id}`, LEGEND_BY_ID.get(id)!.name, SPIRITS[k], 3));
    const mine = this.guards().map(({ d, at }) => ({ ...figure(`legend:${d.id}`, d.name, at, 2), tag: [at[0], at[1] + 1.3] as [number, number] }));
    const bound = this.bound().map(({ b, at }) => ({ ...figure(`bound:${b.id}`, boundName(b), at, 2), tag: [at[0], at[1] + 1.3] as [number, number] }));
    const reachable = this.game.s.awakens ? STATIONS : STATIONS.filter((st) => st.id !== 'heart');
    const fixed = [...reachable, ...(this.game.tripsOpen() ? [TRIPS] : [])].map((st): Station => ({ ...st, label: t(st.label) }));
    // Every Spirit summoned: a stone in the middle of the shrine, for the Spirits window.
    const plaque = this.allSummoned() ? [figure('shrine', t('keep.station.shrine'), SPIRITS[1], 2)] : [];
    return [...fixed, ...offer, ...plaque, ...mine, ...bound];
  }

  private allSummoned() {
    return this.game.legendsOwned() >= LEGENDS.length;
  }

  /** Your followers in line behind the hero. The line keeps its order (in the save, between visits): a new hero steps
   *  out of it, the one it replaced steps in right behind, and someone new joins at the back. */
  private lineUp(hero: number) {
    const s = this.game.s;
    const indexOf = (id: string) => COMPS.findIndex((c) => c.id === id);
    const inParty = (i: number) => i >= 0 && i !== hero && this.game.inParty(i);
    let line = s.keepLine.map(indexOf);
    const was = s.keepHero ? indexOf(s.keepHero) : -1;
    if (was !== hero && inParty(was)) line = [was, ...line.filter((i) => i !== was)];
    line = line.filter(inParty);
    for (let i = 0; i < COMPS.length; i++) if (inParty(i) && !line.includes(i)) line.push(i);
    s.keepLine = line.map((i) => COMPS[i].id);
    s.keepHero = hero >= 0 ? COMPS[hero].id : null;
    return line;
  }

  /** A point along the trail, `idx` steps back from the hero (in between two points, part of the way). */
  private along(idx: number) {
    if (idx <= 0) return this.hero;
    const head = [this.hero, ...this.trail];
    const i = Math.min(Math.floor(idx), head.length - 2);
    const a = head[i], b = head[i + 1], f = Math.min(1, idx - i);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  /** What using a station does, for its key prompt. */
  private verb(id: KeepStation) {
    if (id === 'stairs') return t('keep.verb.down');
    if (id === 'dan' || id === 'victor') return t('keep.verb.trade');
    if (id === 'koko') return t('keep.verb.pet');
    if (id === 'heart') return this.game.canAwaken() ? t('keep.verb.awaken') : t('keep.verb.open');
    if (id.startsWith('offer:') || id === 'trips') return t('keep.verb.view');
    return t('keep.verb.open');
  }

  /** Where each station's label goes on screen. */
  /** A Spirit's name hangs just below its feet. Your own Spirits and the traders only show theirs when you're at them or
   *  pointing at them. */
  labels(): { id: KeepStation; label: string; verb: string; x: number; y: number; below: boolean; shown: boolean; tip?: string }[] {
    // (None while the first awakening plays: the scene has the screen to itself.)
    if (this.awakening) return [];
    const r = this.canvas.getBoundingClientRect();
    const s = 16 * this.zoom;
    return this.stations().map((st) => {
      // A name hangs under what it names, pointing up at it; the stairs' sits over the top of the flight, pointing down.
      const below = st.id !== 'stairs';
      const [tx, ty] = below ? [st.tag[0], st.tag[1] - 0.45] : [STAIRS.x + STAIRS.steps / 2 - 0.5, STAIRS.y - 0.1];
      // Names show when you point at them or stand there. The expedition ladder the first time you see it: named, with
      // what it's for, until you've used it.
      const tip = st.id === 'trips' && !this.game.s.ladderSeen ? t('keep.trips.tip') : undefined;
      const shown = !!tip || this.near === st.id || this.hover === st.id;
      return { id: st.id, label: st.label, verb: this.verb(st.id), x: r.left + r.width / 2 + (tx + 0.5 - this.cam.x) * s, y: r.top + r.height / 2 + (ty - this.cam.y) * s, below, shown, tip };
    });
  }

  /** A door in the wall at `at` (its left side, its top row): only the stone jambs of the frame sprites (the rest of
   *  them is brick, which stood out in front of the wall), the door, and the cap of its arch. */
  private drawDoor(g: CanvasRenderingContext2D, img: CanvasImageSource, atlas: Atlas, [x, y]: [number, number], open: boolean) {
    const left = atlas.rect('doors_frame_left');
    const right = atlas.rect('doors_frame_right');
    const door = atlas.rect(open ? 'doors_leaf_open' : 'doors_leaf_closed');
    const cap = atlas.rect('doors_frame_top');
    g.drawImage(img, left.x + 12, left.y, 4, left.h, x * 16 - 4, y * 16, 4, left.h);
    g.drawImage(img, right.x, right.y, 4, right.h, (x + 2) * 16, y * 16, 4, right.h);
    g.drawImage(img, door.x, door.y, door.w, door.h, x * 16, y * 16, door.w, door.h);
    g.drawImage(img, cap.x, cap.y + cap.h - 3, cap.w, 3, x * 16, y * 16 - 3, cap.w, 3);
  }

  /** A banner's blue cloth run soul-purple, drawn once and kept: only its colored pixels change, not the brick behind. */
  private souls = new Map<string, HTMLCanvasElement>();
  private soulCloth(img: CanvasImageSource, r: Rect) {
    const key = `${r.x},${r.y}`;
    let c = this.souls.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    const data = ctx.getImageData(0, 0, r.w, r.h);
    const color = new THREE.Color();
    const hsl = { h: 0, s: 0, l: 0 };
    for (let k = 0; k < data.data.length; k += 4) {
      color.setRGB(data.data[k] / 255, data.data[k + 1] / 255, data.data[k + 2] / 255, THREE.SRGBColorSpace);
      color.getHSL(hsl, THREE.SRGBColorSpace);
      // (The cloth is the saturated blue; brick, the pole and shadows are left as they are.)
      if (hsl.s < 0.3 || hsl.h < 0.45 || hsl.h > 0.75) continue;
      color.setHSL(0.74, Math.min(1, hsl.s * 1.1), Math.min(0.85, hsl.l * 1.08), THREE.SRGBColorSpace);
      const rgb = color.getStyle(THREE.SRGBColorSpace).match(/\d+/g)!.map(Number);
      data.data.set(rgb.slice(0, 3), k);
    }
    ctx.putImageData(data, 0, 0);
    this.souls.set(key, c);
    return c;
  }

  /** A sprite frame in a monster's tint (as the dungeon colors it), drawn once and kept. */
  private tints = new Map<string, HTMLCanvasElement>();
  private tinted(img: CanvasImageSource, r: Rect, tint: number) {
    const key = `${r.x},${r.y},${tint}`;
    let c = this.tints.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `#${tint.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, r.w, r.h);
    // Multiply fills the clear pixels too: cut back to the sprite's own shape.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    this.tints.set(key, c);
    return c;
  }

  /** A sprite frame drawn through a canvas filter once and kept, `scale` screen pixels to a sprite pixel (so a glow keeps
   *  its size on screen) and padded for the glow. A filtered draw each frame costs a layer the size of the whole canvas:
   *  a dozen of them held a retina Keep near 20 fps. */
  private filtered = new WeakMap<object, Map<string, { canvas: HTMLCanvasElement; pad: number }>>();
  private bake(img: CanvasImageSource, r: Rect, filter: string, scale: number) {
    let byFrame = this.filtered.get(img);
    if (!byFrame) this.filtered.set(img, (byFrame = new Map()));
    const key = `${r.x},${r.y},${r.w},${r.h},${scale},${filter}`;
    let baked = byFrame.get(key);
    if (baked) return baked;
    const pad = Math.ceil(GLOW_ROOM / scale);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((r.w + pad * 2) * scale);
    canvas.height = Math.ceil((r.h + pad * 2) * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.filter = filter;
    ctx.drawImage(img, r.x, r.y, r.w, r.h, pad * scale, pad * scale, r.w * scale, r.h * scale);
    baked = { canvas, pad };
    byFrame.set(key, baked);
    return baked;
  }

  /** A sprite frame as a flat shape in one color (for the hover outline), drawn once and kept. */
  private flats = new WeakMap<object, Map<string, HTMLCanvasElement>>();
  /** The way down, seen from above: steps of the Keep's own floor, each a shade darker than the last, a shadow where
   *  each drops to the next (over the tiles' light grout, which read as a frame round every step), and the wall above
   *  each step a little taller, so the flight's outline shows. */
  private drawStairs(g: CanvasRenderingContext2D, img: CanvasImageSource, atlas: Atlas, worn: (x: number, y: number) => number) {
    const wall = atlas.rect('wall_mid');
    const left = STAIRS.x * 16;
    const top = STAIRS.y * 16;
    const tall = STAIRS.wide * 16;
    for (let i = 0; i < STAIRS.steps; i++) {
      const x = left + i * 16;
      for (let j = 0; j < STAIRS.wide; j++) {
        const f = atlas.rect(`floor_${worn(STAIRS.x + i, STAIRS.y + j)}`);
        g.drawImage(img, f.x, f.y, 16, 16, x, top + j * 16, 16, 16);
      }
      g.fillStyle = `rgba(6, 3, 5, ${Math.min(0.82, 0.12 + i * 0.1)})`;
      g.fillRect(x, top, 16, tall);
      const lip = stairDepth(i);
      g.drawImage(img, wall.x, wall.y + 16 - lip, 16, lip, x, top, 16, lip);
      g.fillStyle = `rgba(6, 3, 5, ${Math.min(0.85, 0.3 + i * 0.08)})`;
      g.fillRect(x, top, 16, lip);
      // The drop from the step before: a shadow down the step's left edge, over the tile's grout.
      g.fillStyle = 'rgba(6, 3, 5, 0.55)';
      g.fillRect(x, top + lip, 2, tall - lip);
    }
  }

  private flat(img: CanvasImageSource, r: Rect, color: string) {
    // (Kept per image: a tinted Bound is its own little canvas, its frame always at 0,0.)
    let byFrame = this.flats.get(img);
    if (!byFrame) this.flats.set(img, (byFrame = new Map()));
    const key = `${r.x},${r.y},${r.w},${r.h},${color}`;
    let c = byFrame.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, r.w, r.h);
    byFrame.set(key, c);
    return c;
  }

  private draw(dt: number, w: number, h: number, zoomW: number) {
    const c = this.canvas;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    // About 20 cells across, in whole pixels.
    this.zoom = Math.max(2, Math.round(zoomW / (20 * 16)));
    const g = this.g;
    const atlas = uiAtlas();
    if (!atlas) return;
    const img = atlas.texture.image as CanvasImageSource;
    const s = 16 * this.zoom;
    // The camera eases after the hero, kept inside the castle.
    const halfW = w / 2 / s, halfH = h / 2 / s;
    // (It can show some dark past the castle's edges: more above, where the gold counter sits.)
    const want = { x: Math.max(halfW - 1.5, Math.min(CASTLE_W + 1.5 - halfW, this.hero.x)), y: Math.max(halfH - 3.5, Math.min(H + 1.5 - halfH, this.hero.y)) };
    if (CASTLE_W + 3 < halfW * 2) want.x = CASTLE_W / 2;
    if (H + 5 < halfH * 2) want.y = H / 2 - 1;
    const scene = this.awakening;
    // In the awakening the camera holds on the room, and pushes in on the Heart through the hush to the burst.
    const push = scene ? easeInOut((scene.t - AWAKEN_SCENE.hush) / (AWAKEN_SCENE.burst - AWAKEN_SCENE.hush)) * (1 - easeInOut((scene.t - AWAKEN_SCENE.kneel) / 1.4)) : 0;
    if (scene) {
      want.x = HEART[0] + 0.5;
      // (A little high, so the Heart clears the letterbox's top bar.)
      want.y = HEART[1] + 3.2 - push * 2.8;
    }
    this.cam.x += (want.x - this.cam.x) * Math.min(1, dt * 6);
    this.cam.y += (want.y - this.cam.y) * Math.min(1, dt * 6);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#100c0d';
    g.fillRect(0, 0, c.width, c.height);
    // World to screen: one atlas pixel is `zoom` screen pixels; the camera sits in the middle of the view.
    // (Each of the Bound landing jolts the room; the hush trembles; the burst shakes it hard.)
    let shake = 0;
    if (scene) {
      const since = scene.t - AWAKEN_SCENE.rise;
      const landing = since >= 0 && since < 8 * AWAKEN_SCENE.riseGap + 0.3 ? since % AWAKEN_SCENE.riseGap : 99;
      if (landing < 0.25) shake = (0.25 - landing) * 8;
      if (scene.t > AWAKEN_SCENE.hush && scene.t < AWAKEN_SCENE.burst) shake = 0.4 + (scene.t - AWAKEN_SCENE.hush) * 0.6;
      if (scene.t > AWAKEN_SCENE.burst && scene.t < AWAKEN_SCENE.burst + 1.2) shake = (AWAKEN_SCENE.burst + 1.2 - scene.t) * 7;
    }
    const jolt = () => (Math.random() - 0.5) * shake * this.zoom * dpr;
    const lens = this.zoom * (1 + 0.45 * push);
    g.setTransform(dpr * lens, 0, 0, dpr * lens, Math.round(dpr * (w / 2 - this.cam.x * 16 * lens) + jolt()), Math.round(dpr * (h / 2 - this.cam.y * 16 * lens) + jolt()));
    const rect = (name: string, frame = 0): Rect | null => {
      if (!atlas.has(name)) return null;
      const anim = atlas.anim(name);
      const frames = anim.length ? anim : [atlas.rect(name)];
      return frames[frame % frames.length];
    };
    const tile = (r: Rect | null, x: number, y: number) => r && g.drawImage(img, r.x, r.y, r.w, r.h, x * 16, y * 16, r.w, r.h);
    /** Draws a sprite frame at (x, y) in sprite pixels, through `filter` if given (baked, see bake), `scale` times as big. */
    const blit = (src: CanvasImageSource, r: Rect, x: number, y: number, filter = '', scale = 1) => {
      if (!filter) return g.drawImage(src, r.x, r.y, r.w, r.h, x, y, r.w, r.h);
      const { canvas, pad } = this.bake(src, r, filter, dpr * this.zoom * scale);
      g.drawImage(canvas, 0, 0, canvas.width, canvas.height, x - pad, y - pad, r.w + pad * 2, r.h + pad * 2);
    };
    const stand = (src: CanvasImageSource, r: Rect, x: number, feet: number, left = false, filter = '') => {
      const px = Math.round(x * 16 - r.w / 2), py = Math.round(feet * 16 - r.h);
      if (left) {
        g.save();
        g.translate(px + r.w, py);
        g.scale(-1, 1);
        blit(src, r, 0, 0, filter);
        g.restore();
      } else blit(src, r, px, py, filter);
    };
    // Someone on the stairs: a step down (and a shade darker), ring and all, the opening's near edge hiding the feet.
    const onStep = (x: number, feet: number, draw: () => void) => {
      const on = onStairs(x, feet);
      if (!on) return draw();
      g.save();
      g.beginPath();
      g.rect(0, 0, W * 16, (STAIRS.y + STAIRS.wide) * 16);
      g.clip();
      g.filter = `brightness(${1 - on.step * 0.06})`;
      g.translate(0, on.depth);
      draw();
      g.restore();
    };
    // The one thing under the pointer gets a one-pixel outline, so you can see what a click will use.
    const standLit = (id: KeepStation, src: CanvasImageSource, r: Rect, x: number, feet: number, left = false, filter = '') => {
      const cheer = this.cheered?.id === id ? (performance.now() / 1000 - this.cheered.at) / CHEER : 1;
      if (cheer < 1) {
        const fade = 1 - cheer;
        const beam = g.createLinearGradient(0, feet * 16, 0, (feet - 5) * 16);
        beam.addColorStop(0, `rgba(226, 210, 255, ${0.75 * fade})`);
        beam.addColorStop(1, 'rgba(179, 140, 255, 0)');
        g.fillStyle = beam;
        g.fillRect(x * 16 - 12, (feet - 5) * 16, 24, 5 * 16);
        for (let k = 0; k < 14; k++) {
          const angle = (k / 14) * Math.PI * 2;
          const reach = 6 + cheer * 26;
          g.globalAlpha = fade;
          g.fillStyle = k % 3 === 0 ? '#ffffff' : '#c9a6ff';
          g.fillRect(Math.round(x * 16 + Math.cos(angle) * reach), Math.round((feet - 1) * 16 + Math.sin(angle) * reach * 0.7 - cheer * 10), 2, 2);
        }
        g.globalAlpha = 1;
        feet -= Math.sin(Math.min(1, cheer * 2.2) * Math.PI) * 0.45;
        filter = `${filter} brightness(${1 + fade * 0.9})`.trim();
      }
      if (this.hover === id && !this.held) {
        const shape = this.flat(src, r, '#fff4d6');
        const box = { x: 0, y: 0, w: r.w, h: r.h } as Rect;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) stand(shape, box, x + dx / 16, feet + dy / 16, left, filter);
      }
      stand(src, r, x, feet, left, filter);
    };
    const tick = Math.floor(this.time * 6);
    const worn = (x: number, y: number) => {
      const f = Math.abs(Math.sin((y * CASTLE_W + x) * 12.9898) * 43758.5453) % 1;
      return f < 0.78 ? 1 : 2 + Math.floor(((f - 0.78) / 0.22) * 7);
    };
    for (const piece of this.tiles[0]) tile(atlas.rect(`floor_${worn(piece.x, piece.y)}`), piece.x, piece.y);
    for (const piece of this.tiles[1]) tile(atlas.rect(piece.name), piece.x, piece.y);
    for (const piece of this.tiles[2]) if (!this.capped.has(`${piece.x},${piece.y}`)) tile(atlas.rect(piece.name), piece.x, piece.y);
    this.drawStairs(g, img, atlas, worn);
    if (this.game.tripsOpen()) tile(rect('floor_ladder'), LADDER[0], LADDER[1]);
    for (const [name, x, y, how] of THINGS) {
      if (how === 'flat') tile(rect(name, tick), x, y);
      else if (how === 'wall') tile(rect(name, tick), x, y);
      else if (how === 'soul') {
        const r = rect(name, tick);
        if (r) g.drawImage(this.soulCloth(img, r), x * 16, y * 16);
      }
    }
    this.drawDoor(g, img, atlas, ENTRANCE_DOOR, true);
    this.drawDoor(g, img, atlas, HEART_DOOR, this.game.s.awakens > 0);
    // Everything standing, back to front: things, Dan and Victor, then your party (the hero leading).
    const standing: { y: number; draw: () => void }[] = [];
    for (const [name, x, y, how] of THINGS) {
      if (how) continue;
      const r = rect(name, name.startsWith('chest') ? 2 : 0);
      // (A column sorts by the middle of its base, so walking just in front of it puts you in front.)
      if (r) standing.push({ y: y + (name === 'column' ? 0.85 : 1), draw: () => stand(img, r, x + 0.5, y + 1) });
    }
    const shadow = (x: number, y: number, rx: number) => {
      g.fillStyle = 'rgba(0, 0, 0, 0.35)';
      g.beginPath();
      g.ellipse(x * 16, y * 16 - 0.5, rx, rx * 0.4, 0, 0, Math.PI * 2);
      g.fill();
    };
    // A Spirit in spirit form, big and floating over a soft purple shadow (on offer in the shrine, or yours about the Keep).
    // An offered one you're standing at comes into its own colors in a flash, and fades back when you step away.
    const spirit = (sprite: string, [x, y]: [number, number], k: number, scale = 2, id?: KeepStation, fx?: { dy: number; alpha: number; sy: number; flash: number }) => {
      const src = spriteFrames(sprite);
      const ghost = spriteFrames(spiritForm(sprite)) ?? src;
      if (!src || !ghost) return;
      const r = src.frames[(tick + k) % src.frames.length];
      const gr = ghost.frames[(tick + k) % ghost.frames.length];
      const bob = Math.sin(this.time * 1.6 + k * 2) * 0.12;
      const lit = this.lit.get(sprite) ?? { amt: 0, flash: 0 };
      const want = id && (this.pinned ?? this.near) === id ? 1 : 0;
      if (want && lit.amt === 0) lit.flash = 1;
      lit.amt = want ? Math.min(1, lit.amt + dt * 5) : Math.max(0, lit.amt - dt * 2.5);
      lit.flash = Math.max(0, lit.flash - dt * 2.5);
      this.lit.set(sprite, lit);
      standing.push({ y: y + 1, draw: () => {
        g.fillStyle = 'rgba(120, 80, 220, 0.3)';
        g.beginPath();
        g.ellipse((x + 0.5) * 16, (y + 1) * 16 - 1, 9, 3.5, 0, 0, Math.PI * 2);
        g.fill();
        g.save();
        const sy = fx?.sy ?? 1;
        g.translate(Math.round((x + 0.5) * 16 - (r.w * scale) / 2), Math.round((y + 0.6 + bob + (fx?.dy ?? 0)) * 16 - r.h * scale * sy));
        g.scale(scale, scale * sy);
        if (lit.amt < 1) {
          g.globalAlpha = 0.86 * (1 - lit.amt) * (fx?.alpha ?? 1);
          blit(ghost.img, gr, 0, 0, `grayscale(1) sepia(1) hue-rotate(215deg) saturate(2.6) brightness(${1.15 + flashStep(fx?.flash ?? 0) * 1.8}) drop-shadow(0 0 3px rgba(179, 140, 255, 0.9))`, scale);
        }
        if (lit.amt > 0) {
          g.globalAlpha = lit.amt;
          const flash = flashStep(lit.flash);
          blit(src.img, r, 0, 0, `brightness(${1 + flash * 1.6}) drop-shadow(0 0 ${2 + flash * 6}px rgba(255, 240, 255, ${0.4 + flash * 0.6}))`, scale);
        }
        g.restore();
      } });
    };
    // Yours hang out in the Great Hall, as themselves.
    this.guards().forEach(({ d, at }, k) => {
      const src = spriteFrames(d.sprite);
      if (!src) return;
      const r = src.frames[(tick + k) % src.frames.length];
      standing.push({ y: at[1] + 1, draw: () => {
        shadow(at[0] + 0.5, at[1] + 1, 6);
        standLit(`legend:${d.id}`, src.img, r, at[0] + 0.5, at[1] + 1, at[0] > 23);
        // Soul sparkles drifting up around them and in front of them.
        for (let w = 0; w < 7; w++) {
          const phase = (this.time * 0.35 + w / 7 + k * 0.17) % 1;
          const big = w % 3 === 0;
          g.fillStyle = big ? '#e2d2ff' : '#b38cff';
          g.globalAlpha = Math.sin(phase * Math.PI) * (big ? 0.85 : 0.6);
          g.fillRect(Math.round((at[0] + 0.5) * 16 + ((w * 5) % 15) - 7 + Math.sin(this.time * 1.5 + w + k) * 2), Math.round((at[1] + 1) * 16 + 1 - phase * 28), big ? 2 : 1, big ? 2 : 1);
        }
        g.globalAlpha = 1;
      } });
    });
    // A new offer (a reroll, or a summon): the old spirits warp up and away, then the new ones rise in one by one in a
    // column of light, as the menu shows them.
    const offer = this.game.legendOffer();
    const key = offer.join(',');
    if (this.offerKey !== key) {
      if (this.offerKey !== null) {
        this.offerOld = this.offerKey ? this.offerKey.split(',') as LegendId[] : [];
        // (Timed on the real clock, as the menu's animations are, so the two stay in step.)
        this.offerAt = performance.now() / 1000;
      }
      this.offerKey = key;
    }
    const since = performance.now() / 1000 - this.offerAt;
    if (since < WARP) {
      const p = since / WARP;
      const e = p * p;
      this.offerOld.slice(0, SPIRITS.length).forEach((id, k) => spirit(LEGEND_BY_ID.get(id)!.sprite, SPIRITS[k], k, 2, undefined, { dy: -e * 2.9, alpha: 1 - e, sy: 1 + e * 0.4, flash: e }));
    }
    if (offer.length) {
      offer.slice(0, SPIRITS.length).forEach((id, k) => {
        const rise = (since - WARP - k * STAGGER) / RISE;
        if (rise < 0) return;
        const [x, y] = SPIRITS[k];
        if (rise < 1) {
          standing.push({ y: y + 1.01, draw: () => {
            const beam = g.createLinearGradient(0, (y + 1) * 16, 0, (y - 4) * 16);
            beam.addColorStop(0, `rgba(214, 190, 255, ${0.7 * (1 - rise)})`);
            beam.addColorStop(1, 'rgba(179, 140, 255, 0)');
            g.fillStyle = beam;
            g.fillRect((x + 0.5) * 16 - 12, (y - 4) * 16, 24, 5 * 16);
          } });
        }
        const fx = rise < 1 ? { dy: (1 - overshoot(rise)) * 1.6, alpha: Math.min(1, rise / 0.6), sy: 0.2 + 0.8 * overshoot(rise), flash: Math.max(0, 1 - rise * 1.6) } : undefined;
        spirit(LEGEND_BY_ID.get(id)!.sprite, SPIRITS[k], k, 2, `offer:${id}`, fx);
      });
    }
    // With every Spirit summoned, a rune stone stands where they were offered.
    if (this.allSummoned()) {
      const [x, y] = SPIRITS[1];
      standing.push({ y: y + 1, draw: () => {
        shadow(x + 0.5, y + 1, 11);
        const left = Math.round((x + 0.5) * 16 - RUNE_STONE[0].length / 2);
        const top = Math.round((y + 1) * 16 - RUNE_STONE.length + 2);
        const glow = 0.65 + 0.3 * Math.sin(this.time * 2);
        const halo = g.createRadialGradient(left + 9, top + 13, 0, left + 9, top + 13, 22);
        halo.addColorStop(0, `rgba(179, 140, 255, ${0.28 * glow})`);
        halo.addColorStop(1, 'rgba(179, 140, 255, 0)');
        g.fillStyle = halo;
        g.fillRect(left - 14, top - 10, 46, 46);
        const pixels = (paint: (px: number, py: number, key: string) => void) => RUNE_STONE.forEach((row, py) => [...row].forEach((key, px) => key !== '.' && paint(px, py, key)));
        if (this.hover === 'shrine' && !this.held) {
          g.fillStyle = '#fff4d6';
          pixels((px, py) => g.fillRect(left + px - 1, top + py - 1, 3, 3));
        }
        pixels((px, py, key) => {
          if (key === 'r') return;
          g.fillStyle = RUNE_STONE_COLORS[key];
          g.fillRect(left + px, top + py, 1, 1);
        });
        g.globalAlpha = glow;
        g.fillStyle = '#c9a6ff';
        pixels((px, py, key) => key === 'r' && g.fillRect(left + px, top + py, 1, 1));
        g.globalAlpha = 1;
      } });
    }
    // Wisps rising across the shrine.
    standing.push({ y: SHRINE[1] + 1.5, draw: () => {
      for (let k = 0; k < 26; k++) {
        const phase = (this.time * 0.45 + k / 26) % 1;
        const big = k % 4 === 0;
        g.fillStyle = big ? '#efe4ff' : '#c9a6ff';
        g.globalAlpha = Math.sin(phase * Math.PI) * (big ? 0.95 : 0.7);
        g.fillRect(Math.round((16.5 + ((k * 4.7) % 13)) * 16 + Math.sin(this.time * 2 + k) * 2), Math.round((SHRINE[1] + 3.2) * 16 - phase * 90), big ? 2 : 1, big ? 2 : 1);
      }
      g.globalAlpha = 1;
    } });
    // The Heart on its plinth: dark until awakening opens, then beating red.
    const ready = this.game.canAwaken();
    const awake = this.game.s.awakens > 0;
    standing.push({ y: HEART[1] + 1, draw: () => {
      const column = atlas.rect('column');
      stand(img, column, HEART[0] + 0.5, HEART[1] + 1, false, 'sepia(1) hue-rotate(-50deg) saturate(2.4) brightness(0.8)');
      const heart = atlas.rect('ui_heart_full');
      // In the awakening it starts grey, lights, and beats faster and faster (and swells as it bursts).
      const lit = scene ? easeOut((scene.t - AWAKEN_SCENE.light) / 1.2) : 1;
      const pulse = scene ? Math.max(0, Math.sin(scene.beat * Math.PI * 2)) ** 8 * lit : 0;
      const swell = scene && scene.t > AWAKEN_SCENE.burst && scene.t < AWAKEN_SCENE.burst + 0.4 ? 1.6 - (scene.t - AWAKEN_SCENE.burst) * 1.5 : 1;
      const beat = scene ? (1 + (scene.t > AWAKEN_SCENE.hush && scene.t < AWAKEN_SCENE.burst ? 0.32 : 0.16) * pulse) * swell : ready || awake ? 1 + 0.12 * Math.max(0, Math.sin(this.time * (ready ? 6 : 3))) ** 8 : 1;
      const size = 2 * beat;
      g.save();
      g.translate((HEART[0] + 0.5) * 16, (HEART[1] - 1.1) * 16 + Math.sin(this.time * 1.4) * 1.5);
      g.scale(size, size);
      const grey = 'grayscale(0.85) brightness(0.55)';
      const look = !ready && !awake ? grey : `drop-shadow(0 0 ${ready ? 3 : 1.5}px rgba(255, 90, 126, 0.9))`;
      if (lit < 1) blit(img, heart, -heart.w / 2, -heart.h / 2, grey, 2);
      g.globalAlpha = lit;
      if (lit > 0) blit(img, heart, -heart.w / 2, -heart.h / 2, look, 2);
      g.globalAlpha = 1;
      g.restore();
    } });
    // The Bound, with red sparks rising round them: in the Heart's red until you buy a level, as Spirits on offer are
    // in soul purple, then as themselves in their own colors.
    this.bound().forEach(({ b, at }, k) => {
      const boss = ZONES[b.zone].boss;
      const src = spriteFrames(boss.sprite);
      if (!src) return;
      const frame = (tick + k) % src.frames.length;
      const r = src.frames[frame];
      const unbought = this.game.boundLv(b.id) === 0;
      // In the awakening each rises out of the floor in zone order, a ghost until the burst, and kneels after it.
      const rise = scene ? easeOut((scene.t - AWAKEN_SCENE.rise - b.zone * AWAKEN_SCENE.riseGap) / 0.7) : 1;
      if (rise <= 0) return;
      const ghost = scene ? Math.min(1, rise * 1.2) * (0.55 + 0.45 * easeOut((scene.t - AWAKEN_SCENE.burst - 0.6) / 0.5)) : 1;
      const kneel = scene && scene.t > AWAKEN_SCENE.kneel ? 1 - 0.18 * Math.sin(Math.min(1, (scene.t - AWAKEN_SCENE.kneel) / 2.2) * Math.PI) : 1;
      const feet = (at[1] + 1) * 16;
      standing.push({ y: at[1] + 1, draw: () => {
        if (rise >= 1) shadow(at[0] + 0.5, at[1] + 1, 7);
        g.save();
        if (rise < 1 || kneel < 1) {
          g.beginPath();
          g.rect(at[0] * 16 - 40, feet - 80, 96, 80);
          g.clip();
          g.translate(0, (1 - rise) * r.h + feet * (1 - kneel));
          g.scale(1, kneel);
        }
        const look = unbought ? 'grayscale(1) sepia(1) hue-rotate(308deg) saturate(2.6) brightness(1.15) drop-shadow(0 0 3px rgba(255, 90, 126, 0.9))' : '';
        g.globalAlpha = (unbought ? 0.86 : 1) * ghost;
        const tinted = boss.tint !== undefined ? this.tinted(src.img, r, boss.tint) : null;
        if (tinted) standLit(`bound:${b.id}`, tinted, { x: 0, y: 0, w: r.w, h: r.h } as Rect, at[0] + 0.5, at[1] + 1, at[0] > HEART[0], look);
        else standLit(`bound:${b.id}`, src.img, r, at[0] + 0.5, at[1] + 1, at[0] > HEART[0], look);
        g.restore();
        g.globalAlpha = 1;
        for (let w = 0; w < 6; w++) {
          const phase = (this.time * 0.3 + w / 6 + k * 0.21) % 1;
          g.fillStyle = w % 3 === 0 ? '#ffb3c4' : '#ff5a7e';
          g.globalAlpha = Math.sin(phase * Math.PI) * 0.7;
          g.fillRect(Math.round((at[0] + 0.5) * 16 + ((w * 5) % 15) - 7 + Math.sin(this.time * 1.3 + w + k) * 2), Math.round((at[1] + 1) * 16 + 1 - phase * 30), 1, 1);
        }
        g.globalAlpha = 1;
      } });
    });
    standing.push({ y: KOKO[1] + 1, draw: () => {
      const swishing = this.time < this.pettedUntil;
      const blink = this.time % 4.3 < 0.15;
      const px = KOKO[0] * 16 + 3, py = (KOKO[1] + 1) * 16 - KOKO_ROWS.length;
      shadow(KOKO[0] + 0.5, KOKO[1] + 1, 6);
      // Her tip sways (faster just after a pet).
      const tail = KOKO_TAIL.map(([x, y], k): [number, number] => [x + (k > 5 ? Math.round(Math.sin(this.time * (swishing ? 9 : 2) + (k - 3) * 0.6)) : 0), y]);
      const body = (color: string | null, ox: number, oy: number) => {
        KOKO_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
          if (ch === '.') return;
          g.fillStyle = color ?? (ch === 'o' && !blink ? KOKO_EYE : KOKO_FUR);
          g.fillRect(px + x + ox, py + y + oy, 1, 1);
        }));
        g.fillStyle = color ?? KOKO_FUR;
        for (const [x, y] of tail) g.fillRect(px + x + ox, py + y + oy, 1, 1);
      };
      // (Mirrored from her art: she faces right, the way Dan and Victor do.)
      const wide = Math.max(...KOKO_ROWS.map((row) => row.length), ...KOKO_TAIL.map(([x]) => x + 1));
      g.save();
      g.translate(px * 2 + wide, 0);
      g.scale(-1, 1);
      if (this.hover === 'koko' && !this.held) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) body('#fff4d6', dx, dy);
      body(null, 0, 0);
      g.restore();
      g.fillStyle = '#ff5a7e';
      for (const heart of this.hearts) {
        const age = this.time - heart.at;
        if (age >= HEART_TIME) continue;
        KOKO_HEART.forEach((row, y) => [...row].forEach((ch, x) => ch === 'x' && g.fillRect(px + heart.dx + x, py - 7 - heart.dy - Math.floor(age / heart.pace) + y, 1, 1)));
      }
    } });
    for (const p of PEOPLE) {
      const src = spriteFrames(p.sprite);
      if (!src) continue;
      const r = src.frames[tick % src.frames.length];
      standing.push({ y: p.y + 1, draw: () => (shadow(p.x + 0.5, p.y + 1, 6), standLit(p.id, src.img, r, p.x + 0.5, p.y + 1)) });
    }
    // Your party: each has a place along your trail (the hero at its head) and keeps to it along the trail. One whose
    // place jumps (a new hero to the front, the old one back into line) runs there the shortest way round the walls.
    const g0 = this.game;
    const heroIndex = g0.heroIndex();
    const followers = this.lineUp(heroIndex);
    const places = new Map<number, number>(followers.map((i, k) => [i, ((k + 1) * GAP) / TRAIL_STEP]));
    if (heroIndex >= 0) places.set(heroIndex, 0);
    for (const [i, want] of places) {
      let at = this.party.get(i);
      if (!at) {
        this.party.set(i, (at = { idx: want, x: 0, y: 0, left: !this.partyPlaced, running: false }));
        // Hired up here: in from the nearest spot just out of sight, by the way round through the rooms.
        if (this.partyPlaced) {
          const goal = this.along(want);
          const from = this.offscreenCell(w, h);
          const path = from ? this.route(from.x, from.y, Math.floor(goal.x), Math.floor(goal.y)) : [];
          if (from && path.length) {
            at.x = from.x + 0.5;
            at.y = from.y + 0.5;
            at.arriving = path;
          }
        }
      }
      if (this.partyPlaced && at.want !== undefined && want !== at.want && Math.abs(want - at.idx) > SWAP_JUMP) {
        const goal = this.along(want);
        at.arriving = this.route(Math.floor(at.x), Math.floor(at.y), Math.floor(goal.x), Math.floor(goal.y));
        at.idx = want;
      }
      at.want = want;
      if (at.arriving) {
        // Running in: along the path, then the last stretch straight to its place in line.
        const next = at.arriving[0] ?? this.along(at.idx);
        const dx = next.x - at.x, dy = next.y - at.y, len = Math.hypot(dx, dy);
        const step = SPEED * 1.6 * dt;
        at.running = true;
        if (Math.abs(dx) > 0.01) at.left = dx < 0;
        if (len <= step) {
          at.x = next.x;
          at.y = next.y;
          if (at.arriving.length) at.arriving.shift();
          else at.arriving = undefined;
        } else {
          at.x += (dx / len) * step;
          at.y += (dy / len) * step;
        }
        continue;
      }
      const gap = want - at.idx;
      at.running = Math.abs(gap) > 0.6;
      // (Running to catch up: quicker the further there is to go.)
      at.idx += Math.sign(gap) * Math.min(Math.abs(gap), ((SPEED * (Math.abs(gap) > 20 ? 1.8 : 1.15)) / TRAIL_STEP) * dt);
      const was = at.x;
      const p = this.along(at.idx);
      at.x = p.x;
      at.y = p.y;
      // (Not on the first frame, which only puts everyone in their places.)
      if (this.partyPlaced && Math.abs(at.x - was) > 0.002) at.left = at.x < was;
    }
    for (const i of this.party.keys()) if (!places.has(i)) this.party.delete(i);
    this.partyPlaced = true;
    for (const [i, at] of this.party) {
      const hero = i === heroIndex;
      const src = (at.running || (hero && this.hero.moving) ? spriteFrames(`${COMPS[i].sprite}_run`) : null) ?? spriteFrames(COMPS[i].sprite);
      if (!src) continue;
      const r = src.frames[(tick + i) % src.frames.length];
      standing.push({ y: at.y, draw: () => onStep(at.x, at.y, () => {
        if (hero) {
          // (Only on floor: right up against a wall, the ring would lie across its bricks.)
          g.save();
          g.beginPath();
          const [cx, cy] = [Math.floor(at.x), Math.floor(at.y)];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.cells[cy + dy]?.[cx + dx] === '.') g.rect((cx + dx) * 16, (cy + dy) * 16, 16, 16);
          g.clip();
          g.strokeStyle = 'rgba(255, 224, 138, 0.9)';
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(at.x * 16, at.y * 16 - 0.5, 7, 3, 0, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        } else shadow(at.x, at.y, 5);
        stand(src.img, r, at.x, at.y, hero && !at.running ? this.hero.left : at.left);
      }) });
    }
    standing.sort((a, b) => a.y - b.y).forEach((s2) => s2.draw());
    // A south wall stands in front of the room: its cap goes over anyone right up against it (feet, rings and all).
    for (const piece of this.tiles[2]) if (this.capped.has(`${piece.x},${piece.y}`)) tile(atlas.rect(piece.name), piece.x, piece.y);
    // The Heart's glow, once it's stirred.
    if (ready || awake) {
      const hx = (HEART[0] + 0.5) * 16, hy = (HEART[1] - 1.1) * 16;
      const red = g.createRadialGradient(hx, hy, 2, hx, hy, 60);
      red.addColorStop(0, `rgba(255, 90, 126, ${(ready ? 0.32 : 0.18) + 0.06 * Math.sin(this.time * 3)})`);
      red.addColorStop(1, 'rgba(255, 90, 126, 0)');
      g.fillStyle = red;
      g.fillRect(hx - 60, hy - 60, 120, 120);
    }
    // The shrine's glow.
    const cx = (SHRINE[0] + 0.5) * 16, cy = (SHRINE[1] - 0.8) * 16;
    const glow = g.createRadialGradient(cx, cy, 2, cx, cy, 70);
    glow.addColorStop(0, `rgba(179, 140, 255, ${0.3 + 0.08 * Math.sin(this.time * 2)})`);
    glow.addColorStop(1, 'rgba(179, 140, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(cx - 70, cy - 70, 140, 140);
    if (scene) this.drawAwakening(scene, g, w, h, dpr);
  }

  /** The awakening over the room: the dark lifting, souls streaming into the Heart, the Bound's columns of light, the
   *  hush closing in on the Heart, the burst (rings, sparks), embers, and the title landing. */
  private drawAwakening(scene: NonNullable<KeepView['awakening']>, g: CanvasRenderingContext2D, w: number, h: number, dpr: number) {
    const time = scene.t;
    const S = AWAKEN_SCENE;
    const hx = (HEART[0] + 0.5) * 16, hy = (HEART[1] - 1.1) * 16;
    const lit = easeOut((time - S.light) / 1.2);
    const pulse = Math.max(0, Math.sin(scene.beat * Math.PI * 2)) ** 8 * lit;
    const sinceBurst = time - S.burst;
    // Souls off the hero into the Heart.
    if (time > S.souls[0] && time < S.souls[1]) {
      const fx = this.hero.x * 16, fy = this.hero.y * 16 - 12;
      for (let i = 0; i < 36; i++) {
        const p = ((time - S.souls[0]) * 0.9 + i / 36) % 1;
        g.fillStyle = i % 3 ? '#b38cff' : '#efe4ff';
        g.globalAlpha = Math.sin(p * Math.PI) * Math.min(1, (S.souls[1] - time) * 2);
        const size = i % 4 ? 1 : 2;
        g.fillRect(Math.round(fx + (hx - fx) * p + Math.sin(i * 2.3 + time * 3) * 12 * (1 - p)), Math.round(fy + (hy - fy) * p), size, size);
      }
      g.globalAlpha = 1;
    }
    // The room in the Heart's red, breathing with it.
    if (lit > 0) {
      const red = g.createRadialGradient(hx, hy + 30, 0, hx, hy + 30, 130 + pulse * 30);
      red.addColorStop(0, `rgba(255, 90, 126, ${0.3 * lit + pulse * 0.28})`);
      red.addColorStop(1, 'rgba(255, 90, 126, 0)');
      g.fillStyle = red;
      g.fillRect(hx - 170, hy - 140, 340, 340);
    }
    // A column of light strikes down on each of the Bound as it rises, and fades as it stands.
    for (const { b, at } of this.bound()) {
      const p = (time - S.rise - b.zone * S.riseGap) / 0.9;
      if (p < 0 || p > 1) continue;
      const bx = (at[0] + 0.5) * 16, feet = (at[1] + 1) * 16;
      const reach = easeOut(p / 0.12);
      const top = feet - 160;
      const beam = g.createLinearGradient(0, top, 0, feet);
      beam.addColorStop(0, 'rgba(255, 90, 126, 0)');
      beam.addColorStop(0.6, `rgba(255, 90, 126, ${0.6 * (1 - p)})`);
      beam.addColorStop(1, `rgba(255, 240, 245, ${0.95 * (1 - p)})`);
      g.fillStyle = beam;
      const wide = 10 + 14 * (1 - p);
      g.fillRect(bx - wide / 2, top, wide, (feet - top) * reach);
      g.fillStyle = `rgba(255, 220, 230, ${0.8 * (1 - p)})`;
      g.beginPath();
      g.ellipse(bx, feet, 10 + p * 18, 3 + p * 5, 0, 0, Math.PI * 2);
      g.fill();
    }
    // The hush: the room closes in until only the Heart is lit.
    const hush = easeInOut((time - S.hush) / (S.burst - S.hush)) * (1 - easeOut(sinceBurst / 0.3));
    if (hush > 0) {
      const dark = g.createRadialGradient(hx, hy, 18, hx, hy, 150);
      dark.addColorStop(0, 'rgba(6, 3, 5, 0)');
      dark.addColorStop(1, `rgba(6, 3, 5, ${0.88 * hush})`);
      g.fillStyle = dark;
      g.fillRect(hx - 400, hy - 300, 800, 700);
    }
    if (sinceBurst > 0) {
      // Rings out of the Heart, one after another.
      for (let ring = 0; ring < 3; ring++) {
        const p = (sinceBurst - ring * 0.12) / 1.3;
        if (p <= 0 || p >= 1) continue;
        g.strokeStyle = ring === 1 ? `rgba(255, 255, 255, ${1 - p})` : `rgba(255, 120, 150, ${1 - p})`;
        g.lineWidth = 4 - ring;
        g.beginPath();
        g.ellipse(hx, hy + 20, p * (200 + ring * 40), p * (110 + ring * 20), 0, 0, Math.PI * 2);
        g.stroke();
      }
      // Sparks bursting out of the Heart.
      const fly = Math.min(sinceBurst, 2.2);
      for (let i = 0; i < 170; i++) {
        const angle = seeded(i) * Math.PI * 2, speed = 50 + seeded(i + 500) * 170;
        const life = 1 - fly / (1 + seeded(i + 900) * 1.2);
        if (life <= 0) continue;
        g.globalAlpha = life;
        g.fillStyle = i % 5 === 0 ? '#ffffff' : i % 2 ? '#ff5a7e' : '#ffb3c4';
        const size = i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : 1;
        g.fillRect(Math.round(hx + Math.cos(angle) * speed * fly), Math.round(hy + Math.sin(angle) * speed * fly * 0.7 + 40 * fly * fly), size, size);
      }
      for (const { at } of this.bound()) {
        const bx = (at[0] + 0.5) * 16, by = (at[1] + 1) * 16 - 12;
        // Each of the Bound flashes white as the Heart takes them.
        const flash = Math.max(0, 1 - sinceBurst / 0.5);
        if (flash > 0) {
          g.globalAlpha = flash * 0.7;
          const glow = g.createRadialGradient(bx, by, 0, bx, by, 26);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
          g.fillStyle = glow;
          g.fillRect(bx - 26, by - 26, 52, 52);
        }
      }
      g.globalAlpha = 1;
      // Embers drift up through the room for the rest of the scene.
      for (let i = 0; i < 60; i++) {
        const rise = ((sinceBurst * (0.18 + seeded(i + 40) * 0.2) + seeded(i + 80)) % 1);
        g.globalAlpha = Math.sin(rise * Math.PI) * 0.8 * Math.min(1, (S.end - time) / 1);
        g.fillStyle = i % 4 ? '#ff5a7e' : '#ffd0dc';
        g.fillRect(Math.round(16 + seeded(i) * 13 * 16 + Math.sin(time * 1.5 + i) * 3), Math.round(12 * 16 - rise * 10 * 16), 1, 1);
      }
      g.globalAlpha = 1;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The dark it opens out of.
    const dark = Math.max(0, 0.92 - easeOut((time - 0.2) / 1.6) * 0.92 + (lit < 1 ? 0.35 * (1 - lit) * easeOut(time / 1.8) : 0));
    if (dark > 0) {
      g.fillStyle = `rgba(6, 3, 5, ${dark})`;
      g.fillRect(0, 0, w, h);
    }
    // The white-out.
    if (sinceBurst > 0 && sinceBurst < 1.2) {
      g.fillStyle = `rgba(255, 255, 255, ${sinceBurst < 0.12 ? 1 : Math.max(0, 1 - (sinceBurst - 0.12) / 1.08)})`;
      g.fillRect(0, 0, w, h);
    }
    // The title slams in low on the screen, the bound souls count up under it, and both fade as the scene ends.
    const since = time - S.words;
    if (since > 0) {
      const fade = Math.max(0, Math.min(1, (S.end - time) / 0.8));
      const big = Math.round(Math.min(w / 18, h / 11));
      // (A soft dark under the words, so they read over the room.)
      const under = g.createLinearGradient(0, h - big * 3.2, 0, h);
      under.addColorStop(0, 'rgba(6, 3, 5, 0)');
      under.addColorStop(1, `rgba(6, 3, 5, ${0.7 * Math.min(1, since * 3) * fade})`);
      g.fillStyle = under;
      g.fillRect(0, h - big * 3.2, w, big * 3.2);
      const slam = since < 0.35 ? 2.4 - 1.5 * easeOut(since / 0.35) : 1 + 0.08 * Math.max(0, Math.sin((since - 0.35) * 18)) * Math.max(0, 1 - (since - 0.35) * 3);
      const y = h - big * 1.5;
      g.globalAlpha = Math.min(1, since * 5) * fade;
      g.textAlign = 'center';
      g.save();
      g.translate(w / 2, y);
      g.scale(slam, slam);
      g.font = `${big}px 'Jersey 10', monospace`;
      g.fillStyle = '#000';
      g.fillText(t('ui.awaken.first'), 3, 3);
      g.fillStyle = '#ffd0dc';
      g.fillText(t('ui.awaken.first'), 0, 0);
      g.restore();
      const count = easeOut((since - 0.5) / 1.4);
      if (count > 0) {
        g.globalAlpha = Math.min(1, (since - 0.5) * 4) * fade;
        g.font = `${Math.round(big * 0.6)}px 'Jersey 10', monospace`;
        const gained = `+${fmt(Math.round(scene.gain * count))} ${t('ui.awaken.boundSouls')}`;
        g.fillStyle = '#000';
        g.fillText(gained, w / 2 + 2, y + big * 0.72 + 2);
        g.fillStyle = '#ff5a7e';
        g.fillText(gained, w / 2, y + big * 0.72);
      }
      g.globalAlpha = 1;
    }
  }
}
