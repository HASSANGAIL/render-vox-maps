import type {LonLat} from '../types.ts';

export type ExtraWater = {name: string; widthKm: number; line: LonLat[]};

/**
 * Narrow straits and rivers that matter on close-up plates but are missing
 * from Natural Earth. Hand-drawn centre lines: schematic, not survey data.
 * Only drawn on plates closer than ~150 px per degree.
 */
export const EXTRA_WATER: ExtraWater[] = [
  {
    name: 'Detroit River',
    widthKm: 0.9,
    line: [
      [-82.9, 42.353],
      [-82.955, 42.343],
      [-82.985, 42.337],
      [-83.02, 42.328],
      [-83.042, 42.3235],
      [-83.074, 42.312],
      [-83.1, 42.296],
      [-83.118, 42.272],
      [-83.128, 42.24],
      [-83.135, 42.2],
      [-83.14, 42.15],
      [-83.13, 42.1],
      [-83.12, 42.045],
    ],
  },
];
