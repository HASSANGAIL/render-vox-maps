/** Classic Vox paper look (v1). Kept for reference; Hassan found it washed out (21 Dec 2026). */
export const COLORS_PAPER = {
  land: '#e9e2cf',
  sea: '#cfd8d6',
  border: '#8a8170',
  coast: '#a79f8c',
  yellow: '#FAEE00',
  red: '#d0342c',
  grey: '#b7b09d',
  black: '#0b0b0b',
  white: '#ffffff',
  space: '#f1ecdf',
} as const;

/** "Political atlas" (proposal v2, 21 Dec 2026): drawn like a real map. Each country gets its own
 *  fill from MAP_FILLS (neighbours never share one), states and provinces get thin lines, water is a
 *  rich blue with a lighter coastal halo. The story highlight stays Vox yellow with a navy edge. */
export const COLORS = {
  land: '#F3E9D2',
  sea: '#2F80D8',
  halo: '#7DB9F2',
  border: '#22304F',
  admin: '#22304F',
  coast: '#174A86',
  yellow: '#FFD60A',
  red: '#E8344E',
  grey: '#D6D3CC',
  black: '#0A1B3F',
  white: '#ffffff',
  space: '#0D2A63',
} as const;

/** Country fills, assigned by neighbour colouring so two neighbours never match. */
export const MAP_FILLS = ['#F5BE93', '#B3DCA9', '#F3B2C0', '#CABDEB', '#F6E0A4'] as const;

export const W = 1080;
export const H = 1920;

/** Platform-safe zone for text and key map detail. */
export const SAFE = {x0: 90, x1: 990, y0: 220, y1: 1450} as const;

/** The plate's geographic frame is fitted into this box at zoom 1. */
export const FIT_BOX = {x0: 150, y0: 520, x1: 930, y1: 1110};
/** World-wide plates: full width, so the map is not a thin band. */
export const WIDE_FIT_BOX = {x0: 20, y0: 470, x1: 1060, y1: 1160};

/** Screen point the camera focus is held at. */
export const ANCHOR = {x: 540, y: 815};

/** Layout 'cards' keeps the map in the upper half so the picture card never covers its subject.
 *  Called once per video by buildModel, before anything is projected. */
export const setLayout = (cards: boolean): void => {
  ANCHOR.y = cards ? 740 : 815;
  CAPTION_TOP.y = cards ? 1346 : null;
  COMPASS.y = cards ? 1600 : 1480;
  Object.assign(FIT_BOX, cards ? {x0: 80, y0: 500, x1: 1000, y1: 980} : {x0: 150, y0: 520, x1: 930, y1: 1110});
  Object.assign(WIDE_FIT_BOX, cards ? {x0: 10, y0: 470, x1: 1070, y1: 1010} : {x0: 20, y0: 470, x1: 1060, y1: 1160});
};

/** Pin labels stay inside this box (below the headline, above the counter). */
export const LABEL_ZONE = {x0: 90, y0: 470, x1: 990, y1: 1290} as const;

export const HEADLINE = {top: 260, maxWidth: 900, padX: 30, padY: 20} as const;
export const COUNTER_CY = 1195;
export const CAPTION_CY = 1380;
/** Layout 'cards' hangs captions from a fixed top edge, so a second line grows down, never up over the card. */
export const CAPTION_TOP: {y: number | null} = {y: null};

export const FONT_SANS = 'VoxInter';
export const FONT_MONO = 'VoxMono';

export const SFX_FILES = [
  'sub_hit',
  'pop',
  'tick',
  'whoosh',
  'paper_slide',
  'stamp',
  'riser',
  'map_ping',
  'card_drop',
  'paper_rustle',
] as const;

/** Names used in the script tables that map onto the shipped files. */
export const SFX_ALIASES: Record<string, string> = {
  hit: 'sub_hit',
  paper: 'paper_slide',
  swell: 'riser',
  ping: 'map_ping',
  card: 'card_drop',
};

export const resolveSfx = (name: string | null | undefined): string | null => {
  if (!name) return null;
  const key = SFX_ALIASES[name] ?? name;
  return (SFX_FILES as readonly string[]).includes(key) ? key : null;
};

/** Engraved paper map (v3, approved by Hassan 21 Dec 2026). Source of truth: docs/vox-template/STYLE-paper-map.md */
export const PAPER = {
  paper: '#E9E6DE',
  ink: '#2E2A26',
  inkDeep: '#1C1A17',
  mustard: '#D6A02A',
  hatch: '#78500A',
  tag: '#ECB730',
  card: '#F4F1E9',
  shadow: 'rgba(30,25,15,0.42)',
  /** Real maps: land is always the lightest tone, sea always this lined mid tone (tools/vox/plates.py paints the same). */
  land: '#F4EFE2',
  sea: '#A89F87',
  seaNear: '#9A9078',
} as const;

export const FONT_SERIF = 'VoxCaslon';
export const FONT_MARKER = 'VoxMarker';
export const FONT_TYPE = 'VoxTypewriter';

/** FIG card: torn paper at the top left, Caslon title, yellow FIG tab, marker underline. */
export const FIG = {x: 90, y: 230, w: 680, size: 74, line: 86} as const;
export const COMPASS = {x: 880, y: 1480};
