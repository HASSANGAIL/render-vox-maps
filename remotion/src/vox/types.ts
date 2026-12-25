// Input contract of the Vox map template. Produced by tools/vox (script2data.py
// and narrate.py). Fields marked optional are additions of this template.

export type Fill = 'yellow' | 'grey' | 'red';
export type LonLat = [number, number];

/** When something appears: a spoken word of the line ("river", "two words", "the#2" = its second use), or a share of the scene (0-1). */
export type On = string | number;
export type RegionSpec = {id: string; fill?: Fill | string; on?: On};
/** shape 'island': drawn as a small land shape (too small for the map data), at least ~40 px on screen. */
export type PinSpec = {name?: string; at?: LonLat; hot?: boolean; dot?: boolean; shape?: 'island'; tag?: string; on?: On};
export type CounterSpec = {from?: number; to?: number; unit?: string; approx?: boolean; prefix?: string; /** A year: no comma. */ plain?: boolean; on?: On};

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
  /** Spread of the water from one breach, plate px. */ reach?: number; /** Names on the map: the sea, the neighbours. */ names?: {text: string; at: LonLat; sea?: boolean; size?: number}[]; label?: {text: string; at: LonLat}; /** false = no nightfall at the end. */ dusk?: boolean;
};
/** One light per person, exactly `total`; each goes out as the counter climbs. */
export type LightsShot = {kind: 'lights'; at?: On; total: number; countOn?: On; countEnd?: On; unit?: string; source?: string};
export type BoatsShot = {kind: 'boats'; at?: On};
/** The sea beside land that lies lower, in section. Day: the camera sinks from the boat to the roofs. `night`: the dike cracks on its word. */
export type DikeShot = {kind: 'dike'; at?: On; night?: boolean; levelOn?: On; hitOn?: On; crackOn?: On; label?: string};
/** Down beside the wall of water, metre by metre, to the lowest ground. */
export type DepthShot = {kind: 'depth'; at?: On; metres: number; /** Exact figure on the last label, such as 6.76. */ exact?: number; from?: On; to?: On; enter?: 'iris' | 'dive'};
/** Two floods rear up with their years; two walls answer them. */
export type WavesShot = {kind: 'waves'; at?: On; years: [string, string]; on1?: On; on2?: On; riseOn?: On; wall1?: On; wall2?: On};
/** Along a dam to the horizon; the length counts up on the sign we follow. */
export type RideShot = {kind: 'ride'; at?: On; to: number; unit: string; from?: On; end?: On; stone?: string; stoneOn?: On; enter?: 'iris'};
/** A storm barrier goes up while the years run. */
export type GatesShot = {kind: 'gates'; at?: On; y0: number; y1: number; firstOn?: On; from?: On; end?: On};
/** The seven wonders of the modern world (ASCE), the Dutch works first. */
export type WondersShot = {kind: 'wonders'; at?: On; /** Names of what is honoured, on tags over it until the camera pulls back. */ names?: string[]; tagOn?: On; nameOn?: On; backOn?: On; litOn?: On};
/** Farms behind a low wall, a city whose wall grows. */
export type CitiesShot = {kind: 'cities'; at?: On; livesOn?: On; damageOn?: On; growOn?: On};
/** One light in `of`, in the shape of a country. */
export type OneInShot = {kind: 'oneIn'; at?: On; of: number; unit?: string; region: string; /** Only this part of the region lights up (the land behind the dikes). */ poly?: LonLat[]; plate: string; hero: LonLat; look: LonLat; zoom?: number; backOn?: On; oneOn?: On; endOn?: On};
/** The real map as a stage: `cam` = stops the camera flies to on their words, `acts` = what happens to the land and the sea. */
export type StageStop = {on?: On; look: LonLat; zoom: number; /** Beats the flight takes. */ beats?: number; /** Moves the place down the frame, screen px. */ dy?: number};
/** `zone` = sea a country claims (drawn on water only). */
export type LandColour = 'zone' | 'mustard' | 'yellow' | 'ink' | 'cream' | 'grey' | 'hatch';
export type StageAct = {/** Word it starts on (missing = from the start). */ on?: On; /** Word it is finished by. */ end?: On; /** Word it goes away on. */ off?: On} & (
  | {do: 'blank'; region: string | string[]}
  | {do: 'fill'; region?: string | string[]; poly?: LonLat[]; /** Spreads from these places; none = fades in whole. */ from?: LonLat[]; reach?: number; color?: LandColour; water?: boolean}
  | {do: 'dots'; /** Specks in the sea round this land. */ region: string | string[]; n: number; /** The first one shows here and the rest follow outwards. */ from?: LonLat; /** How far off the coast, degrees. */ spread?: number; /** Size on screen, px. */ size?: number; color?: LandColour; box?: [LonLat, LonLat]}
  | {do: 'still'; box: [LonLat, LonLat]; poly?: LonLat[]; /** Water the atlas shows as land today. */ also?: LonLat[]; color?: LandColour}
  | {do: 'waves'; at: LonLat; /** Compass bearing they run to. */ dir?: number; length?: number; width?: number; n?: number; speed?: number}
  | {do: 'wall'; line: LonLat[]; /** false = drawn from one end. */ both?: boolean; width?: number}
  | {do: 'route'; line: LonLat[]; icon?: string; size?: number; bend?: number; solid?: boolean; turn?: boolean}
  | {do: 'cover'; line: LonLat[]; width: number}
  | {do: 'label'; at: LonLat; text: string; size?: number; dx?: number; dy?: number; sea?: boolean; tag?: boolean; type?: boolean; light?: boolean; spaced?: boolean}
  | {do: 'num'; at: LonLat; text?: string; from?: number; to?: number; pre?: string; digits?: number; plain?: boolean; size?: number; dx?: number; dy?: number; light?: boolean; type?: boolean; sea?: boolean; spaced?: boolean}
  | {do: 'mark'; at: LonLat; x?: boolean}
  | {do: 'icon'; at: LonLat; icon: string; size?: number; dx?: number; dy?: number}
);
export type StageShot = {kind: 'stage'; at?: On; plate: string; cam: StageStop[]; acts: StageAct[]; night?: boolean; wash?: boolean; dusk?: boolean; enter?: 'iris' | 'dive'; /** Creep between flights, share per second. */ push?: number};
/** A full-frame stage from data alone: a place, and things that act in it on spoken words. */
export type SetPlace = 'field' | 'sea' | 'snow' | 'mountain' | 'town' | 'desert' | 'room' | 'desk' | 'space' | 'water';
type SetBase = {
  /** Word it comes in on (missing = there from the start). */ on?: On; /** Word it is finished by / the move ends on. */ end?: On; /** Word it goes away on. */ off?: On; leave?: 'fade' | 'shrink' | 'up' | 'down' | 'left' | 'right';
  x?: number; y?: number; enter?: 'pop' | 'drop' | 'rise' | 'left' | 'right' | 'fade' | 'grow' | 'none';
  /** Moves here, from the word `move` to the word `end` (or for `beats`). */ to?: [number, number]; move?: On; beats?: number; /** Height of the arc of the move, px. */ hop?: number; /** Moves along this drawn line in place of `to`: a river's middle. */ along?: [number, number][];
  rot?: number; /** Shakes the picture: true = on arrival, or a word. */ shake?: boolean | On; /** Where the dust rises under a drop. */ base?: number; /** Stays on the glass, not in the camera's world. */ glass?: boolean; /** Drawn behind the ground or the water, so it stands in it. */ behind?: boolean;
};
export type SetItem = SetBase & (
  | {do: 'icon'; icon: string; size?: number; gait?: 'idle' | 'walk' | 'float' | 'fly' | 'shiver' | 'spin' | 'still'; /** Word a spinning thing comes to rest on, upright. */ settle?: On; flip?: boolean; swap?: {on: On; icon: string}[]; cross?: On; dim?: On; scaleTo?: number; halo?: boolean; shadow?: boolean; label?: string; labelSize?: number; tag?: boolean; max?: number}
  | {do: 'crowd'; n: number; box: [number, number, number, number]; icon?: string; cols?: number; lit?: number; litOn?: On; litEnd?: On; go?: number; goOn?: On; goTo?: 'left' | 'right'}
  | {do: 'num'; value: number; from?: number; count?: On; size?: number; pre?: string; post?: string; unit?: string; digits?: number; plain?: boolean; max?: number; light?: boolean}
  | {do: 'text'; text: string; size?: number; tag?: boolean; type?: boolean; max?: number; light?: boolean}
  | {do: 'shape'; region: string; /** Width px, or `km`: one scale for several shapes. */ w?: number; km?: number; fill?: string; hot?: On; scaleTo?: number; label?: string; dots?: {n: number; on?: On; end?: On; r?: number; /** They walk to these places (share of width, of height). */ towns?: [number, number][]; gatherOn?: On}; labelIn?: boolean; labelSize?: number; tag?: boolean}
  | {do: 'tower'; h: number; w?: number; fill?: string; text?: string; label?: string; size?: number; labelSize?: number}
  | {do: 'page'; title: string; lines?: string[]; lineOn?: (On | undefined)[]; icon?: string; w?: number; h?: number; size?: number; stamp?: string; stampOn?: On; tear?: On}
  | {do: 'calendar'; leaves: {top: string; big: string; sub?: string; hot?: boolean; on?: On}[]; w?: number}
  | {do: 'tape'; marks: {at: number; on?: On; label?: string; text?: string}[]; from?: number; span?: number; size?: number}
  | {do: 'globe'; r?: number; turn: {lon: number; lat?: number; zoom?: number; on?: On; beats?: number; spin?: number}[]; drift?: number; lit?: {region: string | string[]; color?: string; on?: On}[]; lines?: {pts: LonLat[]; on?: On; beats?: number; icon?: string; flip?: boolean}[]; marks?: {at: LonLat; label?: string; on?: On}[]}
  | {do: 'clock'; r?: number; from: number; hour: number; /** Share of the dial swept in yellow (90 s = 1.5 turns is drawn as minutes elsewhere). */ sweep?: number}
  | {do: 'path'; d: string; fill?: string; stroke?: string; width?: number; k?: number; len?: number; dash?: boolean}
  | {do: 'isle'; /** Size: 1 = 1900 px wide. */ k?: number; /** Windows go dark / come back, house by house. */ darkOn?: On; lightOn?: On; startDark?: boolean; /** The ground splits beside the houses. */ crackOn?: On; cracked?: boolean; lava?: boolean; village?: boolean}
  | {do: 'city'; /** Half the angle between the streets, degrees; 45 = square corners. */ angle: number; toAngle?: number; turnOn?: On; marks?: On}
  | {do: 'arrow'; a: [number, number]; b: [number, number]; size?: number; both?: boolean}
  | {do: 'fx'; kind: 'rain' | 'snow' | 'smoke' | 'fire' | 'birds' | 'burst' | 'coins' | 'dark'; n?: number; size?: number; a?: number}
);
export type SetShot = {kind: 'set'; at?: On; place: SetPlace; night?: boolean; sun?: boolean; rough?: boolean; /** A paler field, for a film that already holds much mustard. */ pale?: boolean; ground?: number; cam?: {on?: On; x?: number; y?: number; zoom?: number; beats?: number}[]; items: SetItem[]; enter?: 'iris'};
/** Bog land in section beside the sea (motion/Bog.tsx). Heights in metres against sea level. */
export type BogShot = {
  kind: 'bog'; at?: On; /** Height of the field at the start. */ g: number; /** It goes to these heights on their words; `even` = a steady slide, not a drop. */ steps?: {on?: On; to: number; beats?: number; even?: boolean}[]; /** Metres it keeps losing a second. */ creep?: number;
  cam: {on?: On; x?: number; y?: number; zoom?: number; beats?: number}[]; wet?: boolean; dryOn?: On; dryBeats?: number; rotOn?: On; ditch?: true | On; dike?: boolean; /** Water is lifted over the dike by mills (or a `pump`). */ lift?: true | On; pump?: boolean;
  /** Where the sun stands, so that the shots do not all share one sky. */ sun?: [number, number]; farm?: boolean; cow?: boolean; man?: 'spade' | 'stand'; sinkOn?: On; /** Iron post, its top this high. */ post?: number; levelOn?: On; levelX?: number; rough?: boolean; /** A paler field, for a film that already holds much mustard. */ pale?: boolean; tag?: string; tagOn?: On; enter?: 'iris' | 'dive';
};
/** Two great storm gates seen from above, swinging shut. */
export type SwingShot = {kind: 'swing'; at?: On; closeOn?: On; beats?: number; riseOn?: On; name?: string; nameOn?: On; enter?: 'iris'};
/** The flat world map as a sheet that stretches (motion/Warp.tsx): k 0 = even degrees, 1 = Mercator. */
export type WarpShot = {
  kind: 'warp'; at?: On; k?: number; bend?: {on?: On; to: number; beats?: number}[]; /** The sheet twitches as if pulled. */ pull?: boolean; cam: {on?: On; look: LonLat; zoom: number; beats?: number}[];
  lit?: {region: string | string[]; color?: 'mustard' | 'yellow' | 'cream' | 'grey'; on?: On}[]; /** A country carried over the map, true to its size on the Earth. `home` = its own centre when it starts elsewhere. */ slides?: {region: string; from: LonLat; home?: LonLat; stops: {on?: On; to: LonLat; beats?: number}[]; color?: 'mustard' | 'yellow'; ghost?: boolean; label?: string; size?: number; dy?: number}[];
  courses?: {a: LonLat; b: LonLat; on?: On; beats?: number}[]; equator?: boolean; grid?: boolean; names?: {at: LonLat; text: string; on?: On; off?: On; size?: number; dx?: number; dy?: number; tag?: boolean; sea?: boolean}[];
};
/** North America, South America and Africa move apart or together (motion/Drift.tsx): 0 = today, 1 = joined. `push` = South America shoved aside, px. */
export type DriftShot = {
  kind: 'drift'; at?: On; na?: number; sa?: number; naTo?: {on?: On; to: number; beats?: number}[]; saTo?: {on?: On; to: number; beats?: number}[]; push?: [number, number]; pushTo?: {on?: On; to: [number, number]; beats?: number}[]; /** South America trembles but holds. */ strainOn?: On;
  cam: {on?: On; look: LonLat; zoom: number; beats?: number}[]; lit?: {plate: 'na' | 'sa' | 'af'; /** One country of that land alone. */ region?: string; color?: 'mustard' | 'yellow' | 'straw'; on?: On; off?: On}[]; /** With `plate`: degrees, travels with that land; without: screen px. */ names?: {text: string; at: [number, number]; plate?: 'na' | 'sa' | 'af'; on?: On; off?: On; size?: number; tag?: boolean}[];
};
export type MotionShot = DriftShot | WarpShot | BogShot | SwingShot | SetShot | StormShot | FloodShot | LightsShot | BoatsShot | DikeShot | DepthShot | WavesShot | RideShot | GatesShot | WondersShot | CitiesShot | OneInShot | StageShot;
/** The fields of a shot that name a spoken word. */
export const SHOT_CUES = ['breakOn', 'dateOn', 'countOn', 'countEnd', 'levelOn', 'hitOn', 'crackOn', 'from', 'to', 'on1', 'on2', 'riseOn', 'wall1', 'wall2', 'end', 'stoneOn', 'firstOn', 'nameOn', 'tagOn', 'backOn', 'litOn', 'livesOn', 'damageOn', 'growOn', 'oneOn', 'endOn'] as const;
export const shotPlate = (s: MotionShot): string | null => (s.kind === 'flood' || s.kind === 'stage' || s.kind === 'oneIn' ? s.plate : null);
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
/** The engraving of a plate's land (tools/vox/landmarks.py): rivers as [zoom they come in at, path], towns as [x, y, kind, zoom, 0], and pen strokes by kind in squares of `cell` plate px; a long zoom has two sets, `pen` is one screen px at the zoom a set is drawn for. */
export type PlateLand = {rivers: [number, string][]; marks: [number, number, string, number, number][]; cell: number; sets: {pen: number; from?: number; to?: number; ink: Record<string, Record<string, string>>}[]};
export type PlateImage = {href: string; x: number; y: number; w: number; h: number; land?: PlateLand};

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
