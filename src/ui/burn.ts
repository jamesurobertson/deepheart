/**
 * A candle burning down in the dark, drawn at pixel scale on a canvas: the same candle as its sprite (candle-art.ts), only
 * taller, standing on the floor of the zone it was lit in (its tiles, tinted as the zone tints them), which only its own
 * light shows. It comes up lit, holds a moment, then melts. The light comes in stepped rings (the
 * sheet has no soft gradients) and sinks with the flame as the wax melts; drips run down, wax pools on the dish, and at
 * the end the flame gutters, goes out, and smokes.
 */
import { EMBER, FLAME_DYING, FLAME_FRAMES, SMOKE, candleColors, candleShape, drawCandle, eachPixel, outline, type Pixels } from './candle-art.ts';
import { uiAtlas } from './px.ts';

/** The light spreading as the screen comes up, the lit candle held a moment, then the wax melting down. */
const BLOOM_MS = 450;
const HOLD_MS = 1600;
const BURN_MS = 2800;
const GUTTER_MS = 260;
const SMOKE_MS = 900;
/** How much the flame's color tints the floor (the rest is the zone's own). */
const FLAME_TINT = 0.2;

/** The light's rings, as fractions of its reach, and how bright each is. */
const RINGS: [number, number][] = [[0.22, 1], [0.4, 0.74], [0.62, 0.5], [0.82, 0.3], [1, 0.14]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

interface Mote { x: number; y: number; vx: number; vy: number; born: number; life: number; phase: number }

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** A small seeded random, so the floor and the drips come out the same each time a size burns. */
function seeded(seed: number) {
  let state = seed * 2654435761 >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/** The floor the candle stands on, tiled from the sheet, as pixel colors (`null` before the atlas has loaded). */
function floorPixels(tiles: string[], w: number, h: number, originX: number, originY: number, random: () => number): Uint8ClampedArray | null {
  const atlas = uiAtlas();
  if (!atlas) return null;
  const sheet = document.createElement('canvas');
  const image = atlas.texture.image as HTMLImageElement;
  sheet.width = image.width;
  sheet.height = image.height;
  const g = sheet.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const o = out.getContext('2d', { willReadFrequently: true })!;
  for (let ty = Math.floor(-originY / 16) - 1; ty * 16 + originY < h; ty++) {
    for (let tx = Math.floor(-originX / 16) - 1; tx * 16 + originX < w; tx++) {
      const name = tiles[Math.floor(random() * tiles.length)];
      if (!atlas.has(name)) continue;
      const r = atlas.anim(name)[0];
      o.drawImage(sheet, r.x, r.y, r.w, r.h, tx * 16 + originX, ty * 16 + originY, 16, 16);
    }
  }
  return o.getImageData(0, 0, w, h).data;
}

export interface Burn {
  /** Stops it where it is (skipped, or the window was closed). */
  stop(): void;
}

/** The floor of where a candle's lit: its zone's tiles and how the zone tints them. */
export interface BurnFloor { tiles: string[]; tint: [number, number, number] }

/** Plays a candle burning down on `canvas` (sized to fill its parent), calling `onDone` once it's out and the smoke has cleared. */
export function playBurn(canvas: HTMLCanvasElement, where: BurnFloor, black: boolean, size: number, onDone: () => void): Burn {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = (canvas.parentElement ?? canvas).getBoundingClientRect();
  const scale = Math.max(3, Math.min(10, Math.floor(Math.min(box.height / 96, box.width / 56))));
  const w = Math.ceil(box.width / scale);
  const h = Math.ceil(box.height / scale);
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w * scale}px`;
  canvas.style.height = `${h * scale}px`;
  const g = canvas.getContext('2d')!;
  const frame = g.createImageData(w, h);

  const colors = candleColors(black, size);
  // A bigger candle than its sprite, so its burn has room to show: the same wax, two pixels wider.
  const width = candleShape(size).width + 2;
  const cx = Math.floor(w / 2);
  const dishY = Math.round(h * 0.7);
  const startRows = Math.max(8, Math.min(26, dishY - 26));
  const random = seeded(size * 2 + (black ? 1 : 0) + 7);
  const floor = floorPixels(where.tiles, w, h, cx - 8, dishY - 8, random);
  const light = colors.light.split(',').map(Number);
  const reach = Math.min(58, Math.max(30, h * 0.5));

  const rowsAt = (done: number) => Math.max(1, Math.round(startRows * (1 - done)));
  // Drips: each starts from the rim at some point in the burn and runs down the side at its own pace.
  const drips = Array.from({ length: 8 }, (_, k) => ({ side: (k % 2) as 0 | 1, at: 0.03 + (k / 8) * 0.8 + random() * 0.06, speed: 18 + random() * 22, length: 5 + Math.floor(random() * startRows * 0.7) }));
  const embers: Mote[] = [];
  const smoke: Mote[] = [];

  let flameFrame = 0;
  let nextFlicker = 0;
  let flicker = 0;
  let raf = 0;
  let timer = 0;
  let finished = false;
  const start = performance.now();
  let lastEmber = 0;
  let lastSmoke = 0;

  const draw = (now: number) => {
    const sinceStart = reduced ? HOLD_MS + BURN_MS : now - start;
    const elapsed = sinceStart - HOLD_MS;
    const done = Math.max(0, Math.min(1, elapsed / BURN_MS));
    const out = elapsed - BURN_MS;
    const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 2;

    // The flame: flickering through its frames, guttering at the end, then out.
    let flame: string[] | null = FLAME_FRAMES[flameFrame];
    let glow = 1;
    if (out > GUTTER_MS) flame = null;
    else if (out > GUTTER_MS / 2) [flame, glow] = [FLAME_DYING[1], 0.45];
    else if (out > 0) [flame, glow] = [FLAME_DYING[0], 0.7];
    if (!reduced && now >= nextFlicker && out <= 0) {
      flameFrame = (flameFrame + 1 + Math.floor(Math.random() * 2)) % FLAME_FRAMES.length;
      flicker = Math.random() * 2 - 1;
      nextFlicker = now + 70 + Math.random() * 90;
    }
    if (flame === null && out > 0) glow = Math.max(0, 0.3 - (out - GUTTER_MS) / 1200);
    glow *= 0.35 + 0.65 * ease(sinceStart / BLOOM_MS);

    const rows = rowsAt(done);
    const top = dishY - rows;
    const px: Pixels = new Map();
    drawCandle(px, {
      cx, floor: dishY, width, rows, colors, flame, pool: Math.min(1, done * 1.6),
      drips: drips.filter((drip) => done >= drip.at).map((drip) => {
        const from = dishY - rowsAt(drip.at);
        const ran = Math.min(drip.length, ((elapsed - drip.at * BURN_MS) / 1000) * drip.speed);
        return { side: drip.side, from, to: Math.min(dishY - 1, from + Math.floor(ran)) };
      }),
    });
    const wickTop = top - 1;
    if (!flame && out > 0 && out - GUTTER_MS < 500) px.set(wickTop * 1024 + cx, EMBER);
    outline(px);

    // The light's center: the middle of the flame (or the wick's ember, once it's out).
    const fx = cx + 0.5;
    const fy = wickTop - (flame ? 2 : 0);
    const radius = reach * (glow > 0.9 ? 1 + flicker * 0.04 : glow) * (flame ? 1 : 0.5);
    const data = frame.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const dx = x + 0.5 - fx;
        const dy = (y + 0.5 - fy) * 1.2;
        const d = (Math.sqrt(dx * dx + dy * dy) + BAYER[(y & 3) * 4 + (x & 3)] * 3) / Math.max(1, radius);
        let lit = 0;
        for (const [edge, value] of RINGS) if (d <= edge) { lit = value; break; }
        lit *= Math.min(1, glow * 1.4);
        const base = floor ? [floor[i] * where.tint[0], floor[i + 1] * where.tint[1], floor[i + 2] * where.tint[2]] : [24, 18, 20];
        for (let c = 0; c < 3; c++) data[i + c] = base[c] * lit * (1 - FLAME_TINT + (FLAME_TINT * light[c]) / 255) + light[c] * lit * lit * 0.06 + 4;
        data[i + 3] = 255;
      }
    }
    // The candle, lit the same way (its flame and ember shine on their own).
    eachPixel(px, (x, y, color) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = (y * w + x) * 4;
      const [r, gr, b] = rgb(color);
      const own = color === EMBER || (flame && y < wickTop);
      const dx = x + 0.5 - fx;
      const dy = (y + 0.5 - fy) * 1.2;
      const near = Math.sqrt(dx * dx + dy * dy) / Math.max(1, reach);
      const lit = own ? 1 : Math.max(0.3, Math.min(1, (1.25 - near * 1.3) * Math.min(1, glow * 1.4)));
      data[i] = r * lit;
      data[i + 1] = gr * lit;
      data[i + 2] = b * lit;
      data[i + 3] = 255;
    });

    // Sparks off the flame while it burns; smoke from the wick once it's out.
    if (!reduced && flame && out <= 0 && now - lastEmber > 220) {
      lastEmber = now;
      embers.push({ x: fx + (Math.random() - 0.5) * 2, y: fy - 3, vx: (Math.random() - 0.5) * 6, vy: -(14 + Math.random() * 12), born: now, life: 500 + Math.random() * 500, phase: 0 });
    }
    if (!reduced && !flame && out > 0 && out - GUTTER_MS < SMOKE_MS * 0.6 && now - lastSmoke > 30) {
      lastSmoke = now;
      smoke.push({ x: cx, y: wickTop - 1, vx: 0, vy: -(10 + Math.random() * 7), born: now, life: 700 + Math.random() * 500, phase: Math.random() * 6 });
    }
    const motes = (list: Mote[], color: (age: number) => string | null, spread = false) => {
      for (let k = list.length - 1; k >= 0; k--) {
        const mote = list[k];
        const age = (now - mote.born) / mote.life;
        if (age >= 1) {
          list.splice(k, 1);
          continue;
        }
        const seconds = (now - mote.born) / 1000;
        const x = Math.round(mote.x + mote.vx * seconds + (mote.phase ? Math.sin(seconds * 7 + mote.phase) * seconds * 3 : 0));
        const y = Math.round(mote.y + mote.vy * seconds);
        const tint = color(age);
        if (!tint || x < 0 || y < 0 || x >= w || y >= h) continue;
        const [r, gr, b] = rgb(tint);
        // (Smoke spreads as it rises: a second pixel beside the first.)
        for (const at of spread && age > 0.35 && x + 1 < w ? [x, x + 1] : [x]) {
          const i = (y * w + at) * 4;
          data[i] = r;
          data[i + 1] = gr;
          data[i + 2] = b;
          data[i + 3] = 255;
        }
      }
    };
    motes(embers, (age) => (age < 0.4 ? colors.flame.core : age < 0.75 ? colors.flame.mid : colors.flame.outer));
    motes(smoke, (age) => SMOKE[Math.min(SMOKE.length - 1, Math.floor(age * SMOKE.length))], true);
    g.putImageData(frame, 0, 0);

    if (reduced) {
      if (!finished) {
        finished = true;
        timer = window.setTimeout(onDone, 900);
      }
      return;
    }
    if (out > GUTTER_MS + SMOKE_MS) {
      finished = true;
      onDone();
      return;
    }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  return {
    stop: () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    },
  };
}
