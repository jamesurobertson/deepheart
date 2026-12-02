/**
 * The candles, drawn pixel by pixel the way 0x72's DungeonTileset II draws its objects: a #222222 outline, light from
 * the top left, three or four shades per material, colors from the sheet's own palette (only the purple wax is new).
 * The atlas build (scripts/build-atlas.ts) bakes the sprites from this; the burn scene draws its melting candle with it.
 * No DOM here: it runs under Node too.
 */

export type Pixels = Map<number, string>;

/** Pixel grid key. */
const at = (x: number, y: number) => y * 1024 + x;

const OUTLINE = '#222222';

/** A wax's four shades, light to dark. */
interface Wax { hi: string; base: string; shade: string; deep: string }
/** A flame's outer color, its middle and its core. */
interface Flame { outer: string; mid: string; core: string }
/** A candle's colors, and its light as `r, g, b`. */
export interface CandleColors { wax: Wax; flame: Flame; light: string; /** Black wax's pool, lit by its flame. */ molten?: string }

/** Rarity wax by size (1h grey, 2h green, 4h blue, 8h purple, 24h orange, 72h red), each with its own flame for black
 *  candles. */
const RARITY: { wax: Wax; flame: Flame; light: string }[] = [
  { wax: { hi: '#fdf7ed', base: '#b6cbcf', shade: '#7b8994', deep: '#414859' }, flame: { outer: '#7b8994', mid: '#b6cbcf', core: '#fdf7ed' }, light: '200, 215, 225' },
  { wax: { hi: '#bee269', base: '#4ba747', shade: '#3d734f', deep: '#2a4b14' }, flame: { outer: '#4ba747', mid: '#97da3f', core: '#e8fbee' }, light: '120, 220, 90' },
  { wax: { hi: '#cae6f5', base: '#5698cc', shade: '#417089', deep: '#314152' }, flame: { outer: '#5698cc', mid: '#72d6ce', core: '#fdf7ed' }, light: '100, 170, 240' },
  { wax: { hi: '#d9b8ff', base: '#9a6ad8', shade: '#6a44a8', deep: '#3f2466' }, flame: { outer: '#9a6ad8', mid: '#d9b8ff', core: '#fdf7ed' }, light: '170, 120, 245' },
  { wax: { hi: '#ffcc68', base: '#ee8e2e', shade: '#c56025', deep: '#8f4029' }, flame: { outer: '#ee8e2e', mid: '#facb3e', core: '#fdf7ed' }, light: '255, 170, 70' },
  { wax: { hi: '#f78697', base: '#da4e38', shade: '#9f294e', deep: '#62232f' }, flame: { outer: '#da4e38', mid: '#f78697', core: '#fdf7ed' }, light: '245, 90, 80' },
];
/** A plain candle's flame, whatever its wax. */
const FIRE: Flame = { outer: '#da4e38', mid: '#facb3e', core: '#fdf7ed' };
const FIRE_LIGHT = '255, 180, 90';
/** Tallow, for a candle of no particular size. */
const TALLOW: Wax = { hi: '#fdf7ed', base: '#d3bfa9', shade: '#aa8d7a', deep: '#775c55' };
const BLACK_WAX: Wax = { hi: '#545454', base: '#3f3f3f', shade: '#333333', deep: '#2a2a3a' };
const BRASS = { hi: '#facb3e', base: '#d8a57d', shade: '#b58057', deep: '#8a503e' };
export const SMOKE = ['#aa8d7a', '#775c55', '#483b3a'];
export const WICK = '#483b3a';
export const EMBER = '#ee8a2e';

export function candleColors(black: boolean, size?: number): CandleColors {
  const rarity = size === undefined ? null : RARITY[size];
  if (black) {
    const flame = rarity?.flame ?? RARITY[3].flame;
    return { wax: BLACK_WAX, flame, molten: flame.outer, light: rarity?.light ?? RARITY[3].light };
  }
  return { wax: rarity?.wax ?? TALLOW, flame: FIRE, light: FIRE_LIGHT };
}

/** Each size's candle in the 16×16 sprite: its wax's width and height (bigger hours, a bigger candle). */
export const CANDLE_SHAPES = [
  { width: 5, rows: 2 },
  { width: 5, rows: 3 },
  { width: 5, rows: 5 },
  { width: 7, rows: 5 },
  { width: 7, rows: 6 },
  { width: 9, rows: 6 },
];
const TALLOW_SHAPE = { width: 5, rows: 4 };
export const candleShape = (size?: number) => (size === undefined ? TALLOW_SHAPE : CANDLE_SHAPES[size]);

/** The flame's frames, bottom row just above the wick: o outer, m middle, c core. Three, as the sheet's torches and
 *  fountains animate. */
export const FLAME_FRAMES = [
  ['..o..', '.omo.', '.omo.', '.mcm.', '..m..'],
  ['.o...', '.oo..', '.mmo.', '.mcm.', '..m..'],
  ['...o.', '..oo.', '.omm.', '.mcm.', '..m..'],
];
/** The last gasps before it goes out. */
export const FLAME_DYING = [['..o..', '.omo.', '..m..'], ['..o..', '..m..']];

export interface CandleSpec {
  /** The column the wick stands in, and the row the dish sits on (its top). */
  cx: number;
  floor: number;
  width: number;
  /** Wax rows left, rim included. */
  rows: number;
  colors: CandleColors;
  /** The flame frame (FLAME_FRAMES), a custom shape, or none (out). */
  flame: string[] | null;
  /** Melted wax pooled on the dish, 0..1. */
  pool?: number;
  /** Wax run over the edge (0 left, 1 right) from row `from` down to `to` (what's above the rim has melted away). */
  drips?: { side: 0 | 1; from: number; to: number }[];
}

/** Draws a candle on its dish into `px` (no outline: `outline` adds it after everything's down). The wax body:
 *  rim lips, a top that dips round the wick, a lit left edge, a shaded right side, and drips. */
export function drawCandle(px: Pixels, spec: CandleSpec) {
  const { cx, floor, width, rows, colors } = spec;
  const { wax } = colors;
  const left = cx - (width - 1) / 2;
  const right = left + width - 1;
  const top = floor - rows;
  const put = (x: number, y: number, color: string) => px.set(at(x, y), color);
  // Columns left to right: base, highlight, base…, shade, deep.
  const column = (k: number) => (k === 0 ? wax.base : k === 1 ? wax.hi : k === width - 1 ? wax.deep : k === width - 2 ? wax.shade : wax.base);

  if (rows > 0) {
    for (let y = top; y < floor; y++) for (let x = left; x <= right; x++) put(x, y, column(x - left));
    // The top: lit, dipping darker round the wick, its edges raised in lips.
    const rim = colors.molten ?? wax.hi;
    for (let x = left; x <= right; x++) put(x, top, x === right ? (colors.molten ?? wax.shade) : rim);
    put(cx, top, colors.molten ? colors.flame.mid : wax.base);
    put(left, top - 1, rim);
    put(right, top - 1, colors.molten ?? wax.base);
    // A glint on the shoulder, as the sheet's flasks catch the light.
    if (rows > 2) put(left + 1, top + 1, colors.molten ? colors.flame.mid : '#fdf7ed');
    // Wax that's run over the edge.
    for (const { side, from, to } of spec.drips ?? []) {
      const x = side === 0 ? left - 1 : right + 1;
      const start = Math.max(top, from);
      const end = Math.min(floor - 1, to);
      for (let y = start; y <= end; y++) put(x, y, side === 0 ? wax.hi : wax.shade);
      if (end > start) put(x, end, side === 0 ? wax.base : wax.deep);
    }
  }

  // The dish: a brass plate seen from above, wider than the candle, with melted wax pooling on it.
  const reach = (width + 3) / 2;
  for (let x = Math.ceil(cx - reach); x <= Math.floor(cx + reach); x++) {
    const edge = x - (cx - reach);
    put(x, floor, edge < 2 ? BRASS.hi : x >= cx + reach - 1 ? BRASS.shade : BRASS.base);
    put(x, floor + 1, edge < 1 ? BRASS.shade : BRASS.deep);
  }
  const pool = Math.round((spec.pool ?? 0) * reach);
  for (let x = left - pool; x <= right + pool; x++) if (Math.abs(x - cx) < reach - 0.5) put(x, floor, x === left - pool ? wax.hi : x === right + pool ? wax.shade : wax.base);

  const wickTop = top - (rows > 0 ? 1 : 0);
  put(cx, wickTop, WICK);
  if (spec.flame) {
    const shape = spec.flame;
    shape.forEach((row, k) => [...row].forEach((key, dx) => {
      const color = key === 'o' ? colors.flame.outer : key === 'm' ? colors.flame.mid : key === 'c' ? colors.flame.core : null;
      if (color) put(cx - 2 + dx, wickTop - shape.length + k, color);
    }));
  }
}

/** The #222222 outline round everything drawn (rounded corners: only the four sides count). */
export function outline(px: Pixels) {
  const edge: number[] = [];
  for (const key of px.keys()) for (const step of [1, -1, 1024, -1024]) if (!px.has(key + step)) edge.push(key + step);
  for (const key of edge) px.set(key, OUTLINE);
}

/** Visits each pixel: x, y, color. */
export function eachPixel(px: Pixels, visit: (x: number, y: number, color: string) => void) {
  for (const [key, color] of px) visit(key % 1024, Math.floor(key / 1024), color);
}

/** A candle sprite: 16×16, sitting on the bottom of its canvas like the sheet's items, in animation frame `frame`. */
export function candleSprite(black: boolean, size: number | undefined, frame: number): Pixels {
  const shape = candleShape(size);
  const px: Pixels = new Map();
  const top = 13 - shape.rows;
  const drips: CandleSpec['drips'] = shape.rows < 3 ? [] : shape.width > 5 ? [{ side: 0, from: top, to: top + 2 }, { side: 1, from: top, to: 11 }] : [{ side: 1, from: top, to: top + 2 }];
  drawCandle(px, { cx: 7, floor: 13, width: shape.width, rows: shape.rows, colors: candleColors(black, size), flame: FLAME_FRAMES[frame], drips });
  outline(px);
  return px;
}

/** A size's rarity color (for its label). */
export const candleRarity = (size: number) => RARITY[size].wax.base;
