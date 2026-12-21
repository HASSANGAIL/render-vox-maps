/** "A · B" -> ["A", "B"]; at most two lines (anything after the second "·" joins line two). */
export const splitHeadline = (text: unknown): string[] => {
  if (typeof text !== 'string') return [];
  const parts = text
    .split('\u00b7')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s !== '');
  if (parts.length <= 2) return parts;
  return [parts[0], parts.slice(1).join(' ')];
};

/** Breaks one line into two at the space nearest its middle. No space → unchanged. */
export const balanceSplit = (line: string): string[] => {
  const mid = line.length / 2;
  let best = -1;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  }
  if (best <= 0) return [line];
  return [line.slice(0, best).trim(), line.slice(best + 1).trim()];
};

export const truncate = (line: string, maxChars: number): string =>
  line.length <= maxChars ? line : line.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '\u2026';

const ACRONYMS = ['US', 'USA', 'UK', 'EU', 'UN', 'NY', 'NYC', 'NATO', 'DC', 'USSR', 'GPS', 'BBC', 'CIA', 'FBI', 'WWII', 'HQ', 'TV'];

/** Two-letter words and units that stay lower case; any other one- or two-letter word is an abbreviation (NZ, DR, SE). */
const SMALL = new Set(
  'a an am as at be by do go he if in is it me my no of on or so to up we vs ok oh km cm mm kg ha mi ft hr min mph kph sq'.split(' '),
);
/** Single letters that are units after a number ("53 s", "40 m"). */
const UNIT_LETTERS = new Set(['s', 'm', 'h', 'g', 'l', 'x']);
const MONTHS: Record<string, string> = Object.fromEntries(
  'jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december'
    .split(' ')
    .map((m) => [m, m.charAt(0).toUpperCase() + m.slice(1)]),
);
const ROMAN = /^(?:x{0,3})(?:ix|iv|v?i{0,3})$/;
/** Words that start sentences; capitalised there only because they start one. */
const STARTERS = new Set(
  ('the a an in on it its this that these those then but and so why what when where who how there they he she we you his her their our ' +
    'my your was is are were be has had have did do does can could would should will no not yes one two three by for from to at of after before ' +
    'today now every each some most all if as with just only even still here nobody nothing everyone someone until since because while though ' +
    'yet also instead both many much few first last next other another same such very later back once twice half more less over under about ' +
    'into out up down never always almost nearly around inside outside between across along behind beyond near within without officially ' +
    'locals casualties ships traders patients students week default mainland').split(' '),
);

/**
 * The FIG card's title from a scene's caps headline: sentence case. A word is a name (kept capitalised) when the
 * narration writes it with a capital and never in lower case; abbreviations (NZ, SE), roman numerals (XIV),
 * compass letters after a degree sign and months keep their capitals; units stay lower case. A full stop is
 * added unless it already ends in punctuation. "LOOK SOUTH FROM DETROIT." -> "Look south from Detroit."
 */
export const sentenceCase = (caps: string, narration = ''): string => {
  const proper = new Map<string, string>(ACRONYMS.map((a) => [a.toLowerCase(), a]));
  const lower = new Set<string>();
  const words = narration.match(/[\p{L}][\p{L}'’.-]*/gu) ?? [];
  let at = 0;
  for (const w of words) {
    const idx = narration.indexOf(w, at);
    at = idx + w.length;
    const clean = w.replace(/[.'’-]+$/u, '').replace(/['’]s$/u, '');
    if (clean.length < 2) continue;
    const prev = narration.slice(0, idx).trimEnd();
    const sentenceStart = prev === '' || /[.!?:]$/.test(prev);
    const low = clean.toLowerCase();
    if (/^\p{Ll}/u.test(clean)) lower.add(low);
    else if (clean.length > 1 && clean === clean.toUpperCase()) proper.set(low, clean);
    else if (!sentenceStart || !STARTERS.has(low)) {
      if (!proper.has(low)) proper.set(low, clean);
    }
  }
  for (const l of lower) if (proper.get(l) && proper.get(l) !== proper.get(l)!.toUpperCase()) proper.delete(l);

  const text = caps.replace(/\s+/g, ' ').trim();
  let first = true;
  const out = text.replace(/[\p{L}][\p{L}'’]*/gu, (w, off: number) => {
    const before = text.slice(0, off);
    const after = text.slice(off + w.length);
    const low = w.toLowerCase();
    const poss = /['’]s$/u.test(low);
    const base = poss ? low.slice(0, -2) : low;
    const afterNumber = /\d\s*$/.test(before);
    const nextIsNumber = /^\s*\d/.test(after);
    let r: string;
    if (proper.has(low)) r = proper.get(low)!;
    else if (poss && proper.has(base)) r = proper.get(base)! + low.slice(-2);
    else if (/[°′″]\s*$/.test(before) && /^(n|s|e|w|ne|nw|se|sw)$/.test(low)) r = w.toUpperCase();
    else if (base.length >= 2 && ROMAN.test(base) && /\p{Lu}\p{Ll}*\s+$/u.test(before)) r = w.toUpperCase();
    else if (MONTHS[base] && (base !== 'may' || afterNumber || nextIsNumber) && (base.length > 4 || afterNumber || nextIsNumber)) r = MONTHS[base];
    else if (/^(st|nd|rd|th)$/.test(base) && /\d$/.test(before)) r = low;
    else if (base === 'st' && /^\.?\s+\p{L}/u.test(after)) r = 'St';
    else if (base === 'mt' && afterNumber) r = 'Mt';
    else if (base.length === 1 && afterNumber && UNIT_LETTERS.has(base)) r = low;
    else if (base.length === 1 && base !== 'a') r = w.toUpperCase();
    else if (base.length === 2 && !SMALL.has(base)) r = w.toUpperCase();
    else r = low;
    const sentenceStart = first || /[.!?]\s+$/.test(before);
    if (first) first = false;
    if (sentenceStart && /^[^\p{L}\p{N}]*$/u.test(before.replace(/^.*[.!?]\s+/su, ''))) r = r.charAt(0).toUpperCase() + r.slice(1);
    return r;
  });
  // Multi-word names as the narration writes them: "Long Island", "South America", "Vatican City".
  let fixed = out;
  const phrases = narration.match(/\p{Lu}[\p{L}'’]*(?:\s+(?:of\s+|de\s+|the\s+)?\p{Lu}[\p{L}'’]*)+/gu) ?? [];
  for (let ph of phrases) {
    const ws = ph.split(/\s+/);
    while (ws.length && STARTERS.has(ws[0].toLowerCase())) ws.shift();
    if (ws.length < 2) continue;
    ph = ws.join(' ');
    const esc = ph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    fixed = fixed.replace(new RegExp(`(?<![\\p{L}])${esc}(?![\\p{L}])`, 'giu'), ph);
  }
  return /[.!?…]$/.test(fixed) ? fixed : fixed + '.';
};

/** "A · B": A is the FIG card title, B (if any) is the handwritten note on the map. */
export const figParts = (onscreen: unknown, narration = ''): {title: string; note: string | null} => {
  if (typeof onscreen !== 'string' || onscreen.trim() === '') return {title: '', note: null};
  const parts = onscreen.split('\u00b7').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s !== '');
  const title = parts.length ? sentenceCase(parts[0], narration) : '';
  const note = parts.length > 1 ? parts.slice(1).join(' ').toUpperCase() : null;
  return {title, note};
};
