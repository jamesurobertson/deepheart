/** Koko, the Keep's cat: a black cat side-on like the wolf (four little legs, tail curled up behind), her small round
 *  head turned to you with solid green eyes like the companions'. Her four idle frames bob as the Squire's do: her
 *  legs stay joined to her as they shorten and splay out to either side, then come back. Keys are colors in
 *  KOKO_COLORS; '.' is empty. */
export const KOKO_FRAMES: string[][] = [
  [
    '..........a.....a..',
    '.........abaaaaaba.',
    '..aa....abcbbbbbcba',
    '.abba...abbbbbbbbba',
    'abaa.aaaabbdbbbdbba',
    'aba.abbbbbbdbebdbba',
    'abaabbbbbbfffffffa.',
    '.abbfffffffffffaa..',
    '..aaafffffffffa....',
    '....afafaaaafafa...',
    '....afafa..afafa...',
    '.....a.a....a.a....',
  ],
  [
    '...................',
    '..........a.....a..',
    '.........abaaaaaba.',
    '..aa....abcbbbbbcba',
    '.abba...abbbbbbbbba',
    'abaa.aaaabbdbbbdbba',
    'aba.abbbbbbdbebdbba',
    'abaabbbbbbfffffffa.',
    '.abbfffffffffffaa..',
    '..aaafffffffffaa...',
    '..afffaaaaaaafffa..',
    '...aaa.......aaa...',
  ],
  [
    '...................',
    '...................',
    '..........a.....a..',
    '.........abaaaaaba.',
    '..aa....abcbbbbbcba',
    '.abba...abbbbbbbbba',
    'abaa.aaaabbdbbbdbba',
    'aba.abbbbbbdbebdbba',
    'abaabbbbbbfffffffa.',
    '.abbfffffffffffaa..',
    '..afffffffffffffa..',
    '...aaaaaaaaaaaaa...',
  ],
  [
    '...................',
    '..........a.....a..',
    '.........abaaaaaba.',
    '..aa....abcbbbbbcba',
    '.abba...abbbbbbbbba',
    'abaa.aaaabbdbbbdbba',
    'aba.abbbbbbdbebdbba',
    'abaabbbbbbfffffffa.',
    '.abbfffffffffffaa..',
    '..aaafffffffffaa...',
    '..afffaaaaaaafffa..',
    '...aaa.......aaa...',
  ],
];
export const KOKO_COLORS: Record<string, string> = {
  a: '#1c1117', b: '#3a3446', c: '#e08aa4', d: '#7ed957', e: '#ef8fa8', f: '#2a2533',
};

/** Koko as an icon `box` pixels across at most, in whole pixels (her first frame). */
export function kokoSvg(box: number): string {
  const rows = KOKO_FRAMES[0];
  const w = rows[0].length, h = rows.length;
  const scale = Math.max(1, Math.floor(box / w));
  const rects = rows.flatMap((row, y) => [...row].map((ch, x) => (ch === '.' ? '' : `<rect x="${x}" y="${y}" width="1" height="1" fill="${KOKO_COLORS[ch]}"/>`))).join('');
  return `<svg class="glyph" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
