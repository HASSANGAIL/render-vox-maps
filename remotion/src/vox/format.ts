import type {CounterSpec} from './types.ts';

/** Decimals shown: only what the target has, at most 2. */
export const counterDecimals = (to: number): number => {
  if (!Number.isFinite(to)) return 0;
  for (let d = 0; d <= 2; d++) {
    const p = Math.pow(10, d);
    if (Math.abs(Math.round(to * p) / p - to) < 1e-9) return d;
  }
  return 2;
};

const group = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const formatNumber = (value: number, decimals: number): string => {
  const v = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(v).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const isZero = Number(fixed) === 0;
  return (v < 0 && !isZero ? '\u2212' : '') + group(int) + (frac ? '.' + frac : '');
};

export const formatCounter = (value: number, spec: CounterSpec): string => {
  const to = Number.isFinite(spec.to as number) ? (spec.to as number) : 0;
  const num = formatNumber(value, counterDecimals(to));
  const unit = (spec.unit ?? '').trim();
  const gap = unit === '' || unit === '%' || unit === '°' ? '' : ' ';
  return (spec.approx ? '\u2248' : '') + num + gap + unit;
};

export type OdoCell =
  | {kind: 'digit'; digit: number; roll: number; key: string}
  | {kind: 'sep'; char: string; key: string};

/**
 * Odometer columns for a (possibly fractional) value. The lowest digit rolls
 * continuously; every higher digit only rolls while the digits below it pass
 * from 9 to 0, like a mechanical counter. Leading zeros are left out.
 */
export const odometerCells = (value: number, decimals: number): OdoCell[] => {
  const scale = Math.pow(10, decimals);
  const v = Math.abs(Number.isFinite(value) ? value : 0) * scale;
  const whole = Math.floor(v + 1e-9);
  const frac = Math.min(1, Math.max(0, v - whole));
  const intDigitsNow = Math.max(1, String(Math.floor(whole / scale)).length);
  const places = decimals + intDigitsNow;
  const cells: OdoCell[] = [];
  for (let p = places - 1; p >= 0; p--) {
    const unit = Math.pow(10, p);
    const digit = Math.floor(whole / unit) % 10;
    // Rolls only when all lower digits are 9 (i.e. about to carry).
    const lowerAllNine = p === 0 ? true : whole % unit === unit - 1;
    const roll = lowerAllNine ? frac : 0;
    cells.push({kind: 'digit', digit, roll, key: 'd' + p});
    if (p === decimals && decimals > 0) cells.push({kind: 'sep', char: '.', key: 'dot'});
    const intPlace = p - decimals;
    if (intPlace > 0 && intPlace % 3 === 0) cells.push({kind: 'sep', char: ',', key: 'c' + p});
  }
  return cells;
};
