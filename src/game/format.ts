import Decimal from 'break_infinity.js';
import { fixed, int, intlLocale, numberWord, numberWords, percent } from '../i18n/index.ts';

let notation: 'short' | 'sci' = 'sci';
export function setNotation(n: 'short' | 'sci') {
  notation = n;
}

/** Scientific notation still says K, M, B and T: it takes over past trillions (10¹²). */
const SCI_FROM_EXPONENT = 12;

/** Past this, a Decimal is shown from its own mantissa and exponent rather than converted to a number. */
const HUGE = 1e300;

/** A Decimal's mantissa isn't exact in binary, so 123456789 can come back as 123456788.99999999: snap it. */
const snap = (n: number) => (Math.abs(n - Math.round(n)) < 1e-6 * Math.max(1, Math.abs(n)) ? Math.round(n) : n);

/** Scientific notation reads the same in every language ("1.23e450"); only the decimal mark is the language's. */
const sci = (mantissa: number, exponent: number, digits: number) => `${fixed(mantissa, digits)}e${exponent}`;

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
/** Past the language's last named suffix, steps go on as aa, ab … az, ba … zz, as idle games do. */
const lettered = (step: number) => (step < LETTERS.length ** 2 ? LETTERS[Math.floor(step / LETTERS.length)] + LETTERS[step % LETTERS.length] : null);

/** A positive number as its leading part and its suffix step: 12.3 and step 2 for 12,300,000 (by thousands). */
function stepOf(value: number | Decimal, group: number) {
  const [mantissa, exponent] = value instanceof Decimal ? [value.mantissa, value.exponent] : [value / 10 ** Math.floor(Math.log10(value)), Math.floor(Math.log10(value))];
  const step = Math.floor(exponent / group);
  return { lead: mantissa * 10 ** (exponent - step * group), step, mantissa, exponent };
}

/** The suffix for this step: named while the language has names, then lettered; none where scientific takes over. */
function suffixAt(step: number, group: number, named: readonly string[]) {
  if (notation === 'sci' && step * group > SCI_FROM_EXPONENT) return null;
  if (step < named.length) return named[step];
  return lettered(step - named.length);
}

/** Human-friendly big number: 1234 -> 1.23K (1.23万 where numbers go by ten thousands), past the named suffixes
 *  1.23aa; in scientific notation, past trillions -> 1.23e99. */
export function fmt(value: number | Decimal): string {
  if (value instanceof Decimal && value.abs().lt(HUGE)) return fmt(snap(value.toNumber()));
  if (value instanceof Decimal ? value.lt(0) : value < 0) return '-' + fmt(value instanceof Decimal ? value.abs() : -value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '∞';
    if (value < 1000) return value < 10 && value % 1 !== 0 ? fixed(Math.floor(value * 10) / 10, 1) : int(Math.floor(value));
    if (value < 1e6) return int(Math.floor(value));
  }
  const words = numberWords();
  const { lead, step, mantissa, exponent } = stepOf(value, words.group);
  const suffix = suffixAt(step, words.group, words.short);
  return suffix === null ? sci(mantissa, exponent, 2) : fixed(lead, lead < 10 ? 2 : lead < 100 ? 1 : 0) + suffix;
}

/** Like fmt, but shortened from ten thousand (260K, not 260,150), for tight spots. */
export function fmtShort(value: number) {
  if (value < 1e4) return fmt(value);
  const words = numberWords();
  const { lead, step, mantissa, exponent } = stepOf(value, words.group);
  const suffix = suffixAt(step, words.group, words.short);
  return suffix === null ? sci(mantissa, exponent, 2) : fixed(lead, lead < 10 ? 2 : lead < 100 ? 1 : 0) + suffix;
}

/** Big number with the unit spelled out, for the main counter: "1.234 million" (past the named words, its suffix). */
export function fmtLong(value: number | Decimal): { value: string; unit: string } {
  if (value instanceof Decimal && value.lt(HUGE)) return fmtLong(snap(value.toNumber()));
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { value: '∞', unit: '' };
    if (value < 1e6) return { value: int(Math.floor(value)), unit: '' };
  }
  const words = numberWords();
  const { lead, step, mantissa, exponent } = stepOf(value, words.group);
  if (step < words.long.length && suffixAt(step, words.group, words.short) !== null) return { value: fixed(lead, 3), unit: numberWord(step, lead, 3) };
  const suffix = suffixAt(step, words.group, words.short);
  return suffix === null ? { value: sci(mantissa, exponent, 3), unit: '' } : { value: fixed(lead, 3), unit: suffix };
}

export function pct(v: number, digits = 0): string {
  return percent(v, digits);
}

/** Intl.DurationFormat isn't in TypeScript's ES2022 library yet. */
type DurationFormatter = { format(parts: Record<string, number>): string };
const DurationFormat = (Intl as unknown as { DurationFormat?: new (locale: string, o: { style: string }) => DurationFormatter }).DurationFormat;
let durationFormat: { locale: string; formatter: DurationFormatter } | null = null;

/** "2d 3h", "5m 12s": the two biggest units, in the language's own short forms. */
export function duration(seconds: number): string {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const locale = intlLocale();
  if (locale !== 'en' && DurationFormat) {
    if (durationFormat?.locale !== locale) durationFormat = { locale, formatter: new DurationFormat(locale, { style: 'narrow' }) };
    return durationFormat.formatter.format(d > 0 ? { days: d, hours: h } : h > 0 ? { hours: h, minutes: m } : m > 0 ? { minutes: m, seconds: s % 60 } : { seconds: s });
  }
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}
