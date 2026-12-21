// Input contract of the Vox map template. Produced by tools/vox (script2data.py
// and narrate.py). Fields marked optional are additions of this template.

export type Fill = 'yellow' | 'grey' | 'red';
export type LonLat = [number, number];

export type RegionSpec = {id: string; fill?: Fill | string};
/** shape 'island': drawn as a small land shape (too small for the map data), at least ~40 px on screen. */
export type PinSpec = {name?: string; at?: LonLat; hot?: boolean; dot?: boolean; shape?: 'island'; tag?: string};
export type CounterSpec = {from?: number; to?: number; unit?: string; approx?: boolean};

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
  /** A cross-section card under the map: sea, dike, land below sea level. */
  section?: SectionSpec;
};

/** `drawn`: already standing (the scene before drew it), so it does not draw on again. */
export type WallSpec = {line: LonLat[]; drawn?: boolean};
export type AreaSpec = {poly: LonLat[]; fill?: 'red' | 'yellow'};
/** `depth`: the tag on the land (e.g. "−7 m"); `breach`: the sea pours over a broken dike. */
export type SectionSpec = {depth?: string; breach?: boolean};

export type EndScene = {type: 'end'; onscreen?: string; sfx?: string | null};
export type Scene = MapScene | EndScene;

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
