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
