// Input contract of the Vox map template. Produced by tools/vox (script2data.py
// and narrate.py). Fields marked optional are additions of this template.

export type Fill = 'yellow' | 'grey' | 'red';
export type LonLat = [number, number];

/** When something appears: a spoken word of the line ("river", "two words", "the#2" = its second use), or a share of the scene (0-1). */
export type On = string | number;
export type RegionSpec = {id: string; fill?: Fill | string; on?: On};
/** shape 'island': drawn as a small land shape (too small for the map data), at least ~40 px on screen. */
export type PinSpec = {name?: string; at?: LonLat; hot?: boolean; dot?: boolean; shape?: 'island'; tag?: string; on?: On};
export type CounterSpec = {from?: number; to?: number; unit?: string; approx?: boolean; prefix?: string; on?: On};

export type ProjectionKind =
  | 'mercator'
  | 'azimuthal'
  | 'conic'
  | 'naturalEarth'
  | 'equalEarth'
  | 'orthographic';

/** Optional per-video override of a plate's frame: `video.plates[name]`. */
export type PlateOverride = {
  /** [west, south, east, north] in degrees. */
  bbox?: [number, number, number, number];
  projection?: ProjectionKind;
  /** Land of this plate drawn from detailed outlines instead of Natural Earth (ids of geo/extra-regions.json). */
  land?: string[];
  /** Centre of an orthographic / azimuthal plate, [lon, lat]. */
  center?: LonLat;
};

export type MapScene = {
  type: 'map';
  plate?: string;
  regions?: RegionSpec[];
  pins?: PinSpec[];
  counter?: CounterSpec;
  stamp?: string;
  label?: string;
  latline?: boolean;
  route?: boolean;
  zoom?: [number, number];
  onscreen?: string;
  sfx?: string | null;
  /** Optional: set false to stop pins of earlier scenes on this plate from staying. */
  carry?: boolean;
  /** Dikes, dams and sea walls, drawn on as the engraved-map dike symbol (thick ink line with teeth). */
  walls?: WallSpec[];
  /** Hatched areas (a flood, a polder), red or mustard. */
  areas?: AreaSpec[];
  /** FIG card title exactly as written (no casing rules). Layout 'cards' only needs this instead of `onscreen`. */
  title?: string;
  /** Handwritten marker note on the map, and where. */
  note?: string;
  noteAt?: LonLat;
  noteOn?: On;
  /** Camera focus (needs zoom > 1 to have room to move). */
  look?: LonLat;
  stampOn?: On;
  /** Lines on the map: rivers, borders, meridians, routes. Drawn on. */
  lines?: LineSpec[];
  /** Picture card under the map. */
  card?: CardSpec;
  /** A cross-section card under the map: sea, dike, land below sea level. */
  section?: SectionSpec;
};

/** `drawn`: already standing (the scene before drew it), so it does not draw on again. */
export type WallSpec = {line: LonLat[]; drawn?: boolean};
export type AreaSpec = {poly: LonLat[]; fill?: 'red' | 'yellow'; on?: On; sea?: boolean};
export type LineSpec = {
  /** One of: points, a Natural Earth river name, the border between two countries, a meridian, a parallel. */
  line?: LonLat[];
  river?: string;
  border?: [string, string];
  meridian?: number;
  parallel?: number;
  /** Clip a meridian / parallel to [from, to] degrees. */
  range?: [number, number];
  kind?: 'river' | 'border' | 'route' | 'line' | 'red';
  /** false = already standing (no draw-on). */
  draw?: boolean;
  on?: On;
};

export type CardBase = {tall?: boolean; on?: On; title?: string};
export type BarItem = {label: string; value: number; text?: string; hot?: boolean; on?: On};
export type DrawEl = {on?: On; fill?: string; stroke?: string; w?: number; dash?: boolean} & (
  | {t: 'path'; d: string}
  | {t: 'rect'; x: number; y: number; width: number; height: number; r?: number}
  | {t: 'circle'; x: number; y: number; r: number}
  | {t: 'icon'; icon: string; x: number; y: number; size?: number; flip?: boolean}
  | {t: 'text'; x: number; y: number; text: string; size?: number; max?: number; font?: 'type' | 'serif' | 'mono'; anchor?: 'start' | 'middle' | 'end'; color?: 'ink' | 'red' | 'paper'}
  | {t: 'arrow'; pts: [number, number][]}
);
export type CardSpec = CardBase &
  (
    | {kind: 'bars'; items: BarItem[]; max?: number; track?: boolean}
    | {kind: 'timeline'; from: number; to: number; marks: {at: number; label: string; text?: string; hot?: boolean; up?: boolean; on?: On}[]; span?: [number, number]; spanOn?: On}
    | {kind: 'doc'; title: string; lines?: string[]; icon?: string; stamp?: string; stampOn?: On}
    | {kind: 'calendar'; leaves: {top: string; big: string; sub?: string; state?: 'hot' | 'cross'; on?: On; crossOn?: On}[]}
    | {kind: 'icons'; items: {icon: string; label?: string; cross?: boolean; on?: On; crossOn?: On}[]; arrows?: boolean}
    | {kind: 'silhouettes'; items: {id: string; label: string; hot?: boolean; on?: On}[]}
    | {kind: 'count'; total: number; filled: number; icon?: string; label?: string}
    | {kind: 'sign'; lines: string[]; sub?: string; slow?: boolean}
    | {kind: 'draw'; els: DrawEl[]}
  );
/** `depth`: the tag on the land (e.g. "−7 m"); `breach`: the sea pours over a broken dike. */
export type SectionSpec = {depth?: string; breach?: boolean};

/** Motion scenes (22 Dec 2026): the sentence acted out full frame, instead of a label on a map. docs/MOTION.md */
export type StormShot = {kind: 'storm'; at?: On; /** The word the dike breaks on. */ breakOn?: On; /** Year in the sky, and its word. */ date?: string; dateOn?: On};
export type FloodShot = {
  kind: 'flood'; at?: On; plate: string; /** Country id, to measure the outline against the number (lint-motion). */ country?: string; /** Outline of the flooded land (clipped to real land). */ area: LonLat[];
  /** Where the water comes in; each opens in turn. */ breaches: LonLat[]; look: LonLat; zoom?: [number, number];
  /** Spread of the water from one breach, plate px. */ reach?: number; label?: {text: string; at: LonLat}; /** false = no nightfall at the end. */ dusk?: boolean;
};
/** One light per person, exactly `total`; each goes out as the counter climbs. */
export type LightsShot = {kind: 'lights'; at?: On; total: number; countOn?: On; countEnd?: On; unit?: string; source?: string};
export type BoatsShot = {kind: 'boats'; at?: On};
export type MotionShot = StormShot | FloodShot | LightsShot | BoatsShot;
export type SoundCue = {file: string; on?: On; volume?: number};
export type MotionScene = {
  type: 'motion'; shots: MotionShot[]; counter?: CounterSpec & {y?: number; /** Beats it runs. */ run?: number};
  sounds?: SoundCue[]; onscreen?: string; sfx?: string | null;
};

export type EndScene = {type: 'end'; onscreen?: string; sfx?: string | null};
export type Scene = MapScene | MotionScene | EndScene;

export type VideoLine = {text?: string; scene?: Scene};

export type VideoData = {
  id: string;
  title?: string;
  fps?: number;
  width?: number;
  height?: number;
  voice?: unknown;
  lines: VideoLine[];
  plates?: Record<string, PlateOverride>;
  /** 'cards': map in the upper half, a picture card under it, per-scene country highlights, everything on its spoken word.
   *  Missing = the layout Canada was approved with. */
  layout?: 'cards';
  /** Sea labels to keep on the plates (default: only those with room), or extra ones as [text, lon, lat]. */
  seaLabels?: (string | [string, number, number])[];
  /** Word captions. Off unless true (the approved paper-map look has none). */
  captions?: boolean;
};

/** A plate painted by tools/vox/plates.py, in plate pixels (= screen px at zoom 1). */
export type PlateImage = {href: string; x: number; y: number; w: number; h: number};

export type TimingWord = {w: string; start: number; end: number};
export type TimingLine = {i?: number; start: number; end: number; words?: TimingWord[]};
export type TimingData = {duration: number; voice?: string; lines: TimingLine[]};

export type VoxShortProps = {
  video: VideoData;
  timing: TimingData;
  /** Path under public/ of the narration. null = no voice (preview without audio). */
  voiceFile?: string | null;
  /** Painted plates by plate name (render-vox reads public/videos/<id>/plates/index.json). */
  plateImages?: Record<string, PlateImage>;
};
