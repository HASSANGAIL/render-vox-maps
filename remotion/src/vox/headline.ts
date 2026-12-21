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

const ACRONYMS = ['US', 'USA', 'UK', 'EU', 'UN', 'NY', 'NATO', 'DC'];

/**
 * The FIG card's title from a scene's caps headline: sentence case, with every
 * word that the narration writes with a capital (names, "US") put back as the
 * narration has it, everything else (units too) in lower case, and a full stop unless it already ends
 * in punctuation. "LOOK SOUTH FROM DETROIT." -> "Look south from Detroit."
 */
export const sentenceCase = (caps: string, narration = ''): string => {
  const proper = new Map<string, string>(ACRONYMS.map((a) => [a.toLowerCase(), a]));
  const words = narration.match(/[\p{L}][\p{L}'’.-]*/gu) ?? [];
  words.forEach((w, i) => {
    const clean = w.replace(/[.'’-]+$/u, '');
    const prev = i > 0 ? narration.slice(0, narration.indexOf(w)).trimEnd() : '';
    const sentenceStart = i === 0 || /[.!?]$/.test(prev);
    if (/^\p{Lu}/u.test(clean) && (!sentenceStart || clean.length > 1 && clean === clean.toUpperCase()))
      proper.set(clean.toLowerCase(), clean);
  });
  let first = true;
  const out = caps
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\p{L}][\p{L}'’]*/gu, (w) => {
      const low = w.toLowerCase();
      let r = proper.get(low) ?? low;
      if (first) {
        first = false;
        if (/^[^\p{L}\p{N}]*$/u.test(caps.trim().slice(0, caps.trim().indexOf(w)))) r = r.charAt(0).toUpperCase() + r.slice(1);
      }
      return r;
    });
  return /[.!?…]$/.test(out) ? out : out + '.';
};

/** "A · B": A is the FIG card title, B (if any) is the handwritten note on the map. */
export const figParts = (onscreen: unknown, narration = ''): {title: string; note: string | null} => {
  if (typeof onscreen !== 'string' || onscreen.trim() === '') return {title: '', note: null};
  const parts = onscreen.split('\u00b7').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s !== '');
  const title = parts.length ? sentenceCase(parts[0], narration) : '';
  const note = parts.length > 1 ? parts.slice(1).join(' ').toUpperCase() : null;
  return {title, note};
};
