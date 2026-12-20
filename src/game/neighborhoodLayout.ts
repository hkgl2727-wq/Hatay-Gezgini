/**
 * Pure, deterministic neighborhood scene registry & placement planner.
 * Zero Three.js / DOM dependencies so layout invariants can be unit-tested via node:test.
 *
 * Modularity: to add a new neighborhood scene pack later (e.g. `mahalle_02.glb`),
 * append a `NeighborhoodSceneDef` entry to `NEIGHBORHOOD_SCENES`.
 */

export type BuildingArchetypeId =
  | 'bldg_0'
  | 'bldg_1'
  | 'bldg_2'
  | 'bldg_3'
  | 'bldg_4'
  | 'bldg_5';

export type TreeArchetypeId =
  | 'tree_pot_tall'
  | 'tree_pot_wide'
  | 'tree_pot_med'
  | 'tree_pot_small'
  | 'tree_large'
  | 'tree_small'
  | 'planter_pot';

export type LampArchetypeId =
  | 'lamp_small'
  | 'lamp_double'
  | 'lamp_led'
  | 'lamp_victorian'
  | 'lamp_globe_single'
  | 'lamp_globe_triple'
  | 'lamp_arc';

export type PropArchetypeId =
  | 'barricade_a'
  | 'barricade_b'
  | 'barrier_a'
  | 'barrier_b'
  | 'barrier_c'
  | 'barrier_sign'
  | 'cone_a'
  | 'cone_b'
  | 'drum'
  | 'delineator'
  | 'signal_light';

export type VehicleArchetypeId = 'parked_car';

export type RoadArchetypeId =
  | 'road_straight'
  | 'road_crosswalk'
  | 'road_t'
  | 'road_cross'
  | 'road_corner';

export type AntakyaArchetypeId =
  | 'habibi_mosque'
  | 'hatay_bldg_1'
  | 'kurtulus_facade_a'
  | 'kurtulus_facade_b'
  | 'stone_road';

export type ArchetypeId =
  | BuildingArchetypeId
  | TreeArchetypeId
  | LampArchetypeId
  | PropArchetypeId
  | VehicleArchetypeId
  | RoadArchetypeId
  | AntakyaArchetypeId;

export interface ArchetypeSpec {
  /** Native bounding-box dimensions [widthX, heightY, depthZ] in meters. */
  readonly size: readonly [number, number, number];
}

export interface NeighborhoodSceneDef {
  readonly id: string;
  readonly name: string;
  readonly glbUrl: string;
  readonly defaultBuildingScale: number;
  readonly defaultLampScale: number;
  readonly defaultTreeScale: number;
  /** When true, keeps baked local Y origin (e.g. buried base skirts so road/plinth sits at y=0). */
  readonly preservePivotY?: boolean;
  readonly buildingIds: readonly ArchetypeId[];
  readonly archetypes: Readonly<Partial<Record<ArchetypeId, ArchetypeSpec>>>;
}

export type PlacementCategory = 'building' | 'tree' | 'lamp' | 'prop' | 'car' | 'road';

export interface NeighborhoodPlacement {
  readonly archetype: ArchetypeId;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly scale: number;
  readonly scaleX?: number;
  readonly scaleZ?: number;
  readonly category: PlacementCategory;
  readonly row?: 1 | 2;
  readonly addCollider?: boolean;
}

export interface Aabb2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface CityBlockSpec {
  readonly cx: number;
  readonly cz: number;
  readonly w: number;
  readonly d: number;
  readonly isPark: boolean;
}

export type ExclusionBox = readonly [minX: number, maxX: number, minZ: number, maxZ: number];

/** Endless runner track geometry constants (matched with engine.ts). */
export const ENDLESS_ROAD_HALF_WIDTH = 4.6;
export const ENDLESS_SIDEWALK_WIDTH = 2.6;
export const ENDLESS_SIDEWALK_OUTER = ENDLESS_ROAD_HALF_WIDTH + ENDLESS_SIDEWALK_WIDTH; // 7.2
export const ENDLESS_SIDEWALK_Y = 0.16;
export const ENDLESS_CHUNK_LENGTH = 24;

export const BUILDING_ARCHETYPES: readonly BuildingArchetypeId[] = [
  'bldg_0',
  'bldg_1',
  'bldg_2',
  'bldg_3',
  'bldg_4',
  'bldg_5',
];

const SIDEWALK_TREE_IDS: readonly TreeArchetypeId[] = [
  'tree_pot_small',
  'tree_pot_med',
  'tree_small',
  'tree_pot_small',
  'tree_pot_med',
];

const ALLEY_TREE_IDS: readonly TreeArchetypeId[] = [
  'tree_pot_tall',
  'tree_pot_wide',
  'tree_large',
  'tree_pot_med',
  'tree_pot_small',
];

const SIDEWALK_LAMP_IDS: readonly LampArchetypeId[] = [
  'lamp_small',
  'lamp_double',
  'lamp_led',
  'lamp_arc',
  'lamp_victorian',
  'lamp_globe_triple',
];

const STREET_PROP_IDS: readonly PropArchetypeId[] = [
  'cone_a',
  'cone_b',
  'drum',
  'delineator',
  'barricade_a',
  'barricade_b',
  'barrier_a',
  'barrier_b',
  'barrier_c',
  'barrier_sign',
  'signal_light',
];

const MAHALLE_01_ARCHETYPES: Readonly<Partial<Record<ArchetypeId, ArchetypeSpec>>> = {
  // 6 unique detailed buildings extracted from mahalle.zip (bottom-center pivoted)
  bldg_0: { size: [8.05, 10.66, 12.18] },
  bldg_1: { size: [12.2, 10.13, 5.27] },
  bldg_2: { size: [5.09, 14.01, 12.02] },
  bldg_3: { size: [6.18, 10.6, 9.79] },
  bldg_4: { size: [7.78, 6.61, 12.18] },
  bldg_5: { size: [5.4, 4.13, 7.25] },

  // Trees & planters
  tree_pot_tall: { size: [3.21, 5.0, 3.89] },
  tree_pot_wide: { size: [4.96, 5.54, 5.37] },
  tree_pot_med: { size: [2.81, 3.96, 2.65] },
  tree_pot_small: { size: [2.46, 3.11, 2.19] },
  tree_large: { size: [2.99, 4.46, 4.07] },
  tree_small: { size: [2.32, 2.65, 2.22] },
  planter_pot: { size: [1.0, 0.23, 1.0] },

  // Street lamps
  lamp_small: { size: [0.21, 3.4, 1.05] },
  lamp_double: { size: [1.84, 3.4, 1.84] },
  lamp_led: { size: [0.88, 3.44, 0.21] },
  lamp_victorian: { size: [0.2, 2.03, 0.6] },
  lamp_globe_single: { size: [0.22, 1.89, 0.22] },
  lamp_globe_triple: { size: [0.62, 1.89, 0.22] },
  lamp_arc: { size: [0.54, 3.09, 0.27] },

  // Street & traffic props
  barricade_a: { size: [1.3, 1.01, 1.4] },
  barricade_b: { size: [1.77, 1.04, 0.77] },
  barrier_a: { size: [0.93, 1.01, 0.84] },
  barrier_b: { size: [0.98, 1.43, 2.0] },
  barrier_c: { size: [0.44, 1.11, 2.25] },
  barrier_sign: { size: [2.0, 1.43, 1.0] },
  cone_a: { size: [0.37, 0.59, 0.37] },
  cone_b: { size: [0.4, 0.42, 0.42] },
  drum: { size: [0.85, 0.95, 0.83] },
  delineator: { size: [0.37, 1.18, 0.36] },
  signal_light: { size: [0.22, 0.34, 0.15] },

  // Parked vehicle
  parked_car: { size: [1.93, 1.4, 4.47] },

  // Modular road tiles
  road_straight: { size: [2.2, 0.1, 6.0] },
  road_crosswalk: { size: [2.0, 0.1, 2.2] },
  road_t: { size: [6.0, 0.1, 4.1] },
  road_cross: { size: [6.0, 0.1, 6.0] },
  road_corner: { size: [4.1, 0.1, 4.1] },
};

const ANTAKYA_HATAY_ARCHETYPES: Readonly<Record<AntakyaArchetypeId, ArchetypeSpec>> = {
  // Optimized authentic Hatay/Antakya GLBs packed into antakya_hatay.glb (ground-aligned at y=0)
  habibi_mosque: { size: [29.91, 21.75, 31.27] },
  hatay_bldg_1: { size: [12.4, 11.68, 12.4] },
  kurtulus_facade_a: { size: [24.37, 13.98, 9.8] },
  kurtulus_facade_b: { size: [12.02, 13.35, 6.76] },
  stone_road: { size: [11.58, 0.4, 24.39] },
};

export const ANTAKYA_BUILDING_ARCHETYPES: readonly AntakyaArchetypeId[] = [
  'habibi_mosque',
  'hatay_bldg_1',
  'kurtulus_facade_a',
  'kurtulus_facade_b',
];

/**
 * Registered neighborhood scene packs.
 * To add future neighborhoods, drop the optimized GLB under `public/models/scenes/`
 * and append a new `NeighborhoodSceneDef` entry here.
 */
export const NEIGHBORHOOD_SCENES: readonly NeighborhoodSceneDef[] = [
  {
    id: 'antakya_hatay',
    name: 'Tarihi Antakya',
    glbUrl: './models/scenes/antakya_hatay.glb',
    defaultBuildingScale: 1.0,
    defaultLampScale: 1.0,
    defaultTreeScale: 1.0,
    preservePivotY: true,
    buildingIds: ANTAKYA_BUILDING_ARCHETYPES,
    archetypes: ANTAKYA_HATAY_ARCHETYPES,
  },
];

export const DEFAULT_NEIGHBORHOOD_SCENE_ID = NEIGHBORHOOD_SCENES[0].id;

export function getNeighborhoodScene(id: string): NeighborhoodSceneDef {
  return NEIGHBORHOOD_SCENES.find((s) => s.id === id) ?? NEIGHBORHOOD_SCENES[0];
}

/**
 * Selects the active neighborhood scene pack for a given travel distance,
 * seamlessly repeating and cycling across all registered scenes.
 */
export function selectNeighborhoodSceneForDistance(
  distanceMeters: number,
  segmentMeters = 450,
  scenes: readonly NeighborhoodSceneDef[] = NEIGHBORHOOD_SCENES,
): NeighborhoodSceneDef {
  if (scenes.length === 0) return NEIGHBORHOOD_SCENES[0];
  const safeSeg = Math.max(50, segmentMeters);
  const idx = Math.floor(Math.max(0, distanceMeters) / safeSeg) % scenes.length;
  return scenes[idx];
}

/** Deterministic integer hash -> [0, 2^32 - 1]. */
export function hashInt(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function hashUnit(seed: number): number {
  return hashInt(seed) / 0xffffffff;
}

/** Returns exact axis-aligned XZ dimensions [spanX, spanZ] after Y rotation & scaling. */
export function getRotatedSpanXZ(
  archetype: ArchetypeId,
  rotY: number,
  scale: number,
  scene: NeighborhoodSceneDef = NEIGHBORHOOD_SCENES[0],
  scaleX?: number,
  scaleZ?: number,
): readonly [number, number] {
  const spec = scene.archetypes[archetype];
  if (!spec) return [0, 0];
  const sx = spec.size[0] * (scaleX ?? scale);
  const sz = spec.size[2] * (scaleZ ?? scale);
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  return [sx * c + sz * s, sx * s + sz * c];
}

/** Computes exact rotated 2D XZ AABB for a placement (with optional worldZOffset). */
export function getPlacementFootprint(
  placement: Pick<NeighborhoodPlacement, 'archetype' | 'x' | 'z' | 'rotY' | 'scale' | 'scaleX' | 'scaleZ'>,
  scene: NeighborhoodSceneDef = NEIGHBORHOOD_SCENES[0],
  worldZOffset = 0,
): Aabb2D {
  const [spanX, spanZ] = getRotatedSpanXZ(
    placement.archetype,
    placement.rotY,
    placement.scale,
    scene,
    placement.scaleX,
    placement.scaleZ,
  );
  const hx = spanX * 0.5;
  const hz = spanZ * 0.5;
  const cz = placement.z + worldZOffset;
  return {
    minX: placement.x - hx,
    maxX: placement.x + hx,
    minZ: cz - hz,
    maxZ: cz + hz,
  };
}

/** Returns true if two 2D AABBs intersect (optionally inflated by `pad` meters). */
export function boxesOverlap(a: Aabb2D, b: Aabb2D, pad = 0): boolean {
  return (
    a.minX < b.maxX + pad &&
    a.maxX + pad > b.minX &&
    a.minZ < b.maxZ + pad &&
    a.maxZ + pad > b.minZ
  );
}

function overlapsAny(box: Aabb2D, list: readonly Aabb2D[], pad = 0): boolean {
  for (let i = 0; i < list.length; i++) {
    if (boxesOverlap(box, list[i], pad)) return true;
  }
  return false;
}

function overlapsExclusion(box: Aabb2D, exclusions: readonly ExclusionBox[], pad = 0): boolean {
  for (let i = 0; i < exclusions.length; i++) {
    const [minX, maxX, minZ, maxZ] = exclusions[i];
    if (
      box.minX < maxX + pad &&
      box.maxX + pad > minX &&
      box.minZ < maxZ + pad &&
      box.maxZ + pad > minZ
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Picks a Y-rotation so the building's billboard-rich facade faces toward `dir`
 * (`'px' | 'nx' | 'pz' | 'nz'`), optionally preferring the wide or narrow side.
 */
function pickBuildingRotFacing(
  id: BuildingArchetypeId,
  dir: 'px' | 'nx' | 'pz' | 'nz',
  preferRotated: boolean,
  flipParity: boolean,
): number {
  // Base local side with best billboards for each archetype:
  // bldg_0: px=3, nx=3, pz=3, nz=3
  // bldg_1 (12.2 x 5.27): px=2, nx=1, pz=2, nz=1  (pz is the 12.2m wide face)
  // bldg_2 (5.09 x 12.02): px=2, nx=2, pz=1, nz=0 (px/nx are the 12m wide faces)
  // bldg_3 (6.18 x 9.79): px=0, nx=1, pz=3, nz=1  (pz has 3 bb; nx is 9.8m wide face)
  // bldg_4 (7.78 x 12.18): px=3, nx=3, pz=4, nz=0 (px/nx are the 12.2m wide faces)
  // bldg_5 (5.40 x 7.25): px=2, nx=1, pz=1, nz=0  (px is 7.25m wide face with 2 bb)
  let localFace: 'px' | 'nx' | 'pz' | 'nz' = 'px';
  switch (id) {
    case 'bldg_0':
      localFace = preferRotated ? (flipParity ? 'pz' : 'nz') : flipParity ? 'px' : 'nx';
      break;
    case 'bldg_1':
      // preferRotated -> 12.2m wide pz face toward road; otherwise 5.27m narrow px face
      localFace = preferRotated ? 'pz' : 'px';
      break;
    case 'bldg_2':
      localFace = flipParity ? 'px' : 'nx';
      break;
    case 'bldg_3':
      localFace = preferRotated ? 'pz' : 'nx';
      break;
    case 'bldg_4':
      localFace = flipParity ? 'px' : 'nx';
      break;
    case 'bldg_5':
      localFace = 'px';
      break;
  }

  const angleOf = (d: 'px' | 'nx' | 'pz' | 'nz'): number => {
    switch (d) {
      case 'pz':
        return 0;
      case 'px':
        return Math.PI * 0.5;
      case 'nz':
        return Math.PI;
      case 'nx':
        return -Math.PI * 0.5;
    }
  };

  // In Three.js Y-up right-handed coords, rotateY(theta) maps local angle a -> a + theta.
  let delta = angleOf(dir) - angleOf(localFace);
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta <= -Math.PI) delta += Math.PI * 2;
  return delta;
}

interface BuildingSlotPair {
  readonly a: { readonly id: BuildingArchetypeId; readonly wide: boolean };
  readonly b: { readonly id: BuildingArchetypeId; readonly wide: boolean };
}

/**
 * Curated 2-building frontages per 24m chunk side.
 * Every pair's combined Z length at scale 1.05 stays strictly <= 20.6m,
 * leaving >= 1.7m crisp alleys both inside the chunk and across chunk seams.
 */
const ENDLESS_FRONTAGE_PAIRS: readonly BuildingSlotPair[] = [
  { a: { id: 'bldg_0', wide: false }, b: { id: 'bldg_5', wide: false } }, // 12.79 + 7.61 = 20.40
  { a: { id: 'bldg_2', wide: false }, b: { id: 'bldg_3', wide: true } },  // 12.62 + 6.49 = 19.11
  { a: { id: 'bldg_4', wide: false }, b: { id: 'bldg_1', wide: false } }, // 12.79 + 5.53 = 18.32
  { a: { id: 'bldg_3', wide: false }, b: { id: 'bldg_5', wide: false } }, // 10.28 + 7.61 = 17.89
  { a: { id: 'bldg_1', wide: true }, b: { id: 'bldg_5', wide: false } },  // 12.81 + 7.61 = 20.42
  { a: { id: 'bldg_4', wide: false }, b: { id: 'bldg_3', wide: true } },  // 12.79 + 6.49 = 19.28
  { a: { id: 'bldg_2', wide: false }, b: { id: 'bldg_5', wide: false } }, // 12.62 + 7.61 = 20.23
  { a: { id: 'bldg_3', wide: false }, b: { id: 'bldg_1', wide: false } }, // 10.28 + 5.53 = 15.81
];

const ROW2_BUILDING_POOL: readonly { readonly id: BuildingArchetypeId; readonly wide: boolean }[] = [
  { id: 'bldg_2', wide: false },
  { id: 'bldg_0', wide: false },
  { id: 'bldg_1', wide: true },
  { id: 'bldg_4', wide: false },
  { id: 'bldg_3', wide: false },
];

export interface EndlessChunkPlanOptions {
  readonly chunkLength?: number;
  readonly roadHalfWidth?: number;
  readonly sidewalkWidth?: number;
  readonly includeRow2?: boolean;
  readonly scene?: NeighborhoodSceneDef;
}

/**
 * Generates deterministic, non-overlapping repeating neighborhood placements
 * for a single endless-runner TrackChunk centered at local z = 0.
 *
 * Guarantees:
 * - Zero building intrusion into `x in [-(roadHalfWidth + sidewalkWidth), +(roadHalfWidth + sidewalkWidth)]`.
 * - Zero prop intrusion into `x in [-(roadHalfWidth + 0.35), +(roadHalfWidth + 0.35)]`.
 * - Zero building-to-building overlap within a chunk or across adjacent chunks.
 * - All structures sit flush at `y = 0` (buildings/alley props) or `y = ENDLESS_SIDEWALK_Y` (sidewalk details).
 */
export function planEndlessChunkNeighborhood(
  chunkIndex: number,
  options: EndlessChunkPlanOptions = {},
): NeighborhoodPlacement[] {
  const scene = options.scene ?? NEIGHBORHOOD_SCENES[0];
  if (scene.id === 'antakya_hatay') {
    return planAntakyaEndlessChunk(chunkIndex, options);
  }
  const chunkLength = options.chunkLength ?? ENDLESS_CHUNK_LENGTH;
  const roadHalf = options.roadHalfWidth ?? ENDLESS_ROAD_HALF_WIDTH;
  const sidewalkW = options.sidewalkWidth ?? ENDLESS_SIDEWALK_WIDTH;
  const sidewalkOuter = roadHalf + sidewalkW;
  const includeRow2 = options.includeRow2 ?? true;
  const bScale = scene.defaultBuildingScale;

  const placements: NeighborhoodPlacement[] = [];
  const buildingBoxes: Aabb2D[] = [];
  const propBoxes: Aabb2D[] = [];

  for (const side of [-1, 1] as const) {
    const faceDir: 'px' | 'nx' = side === -1 ? 'px' : 'nx';
    const sideSeed = (chunkIndex + 101) * 73 + (side === -1 ? 17 : 53);

    // Curate vibrant asymmetric frontage pairs on the opening title-screen chunks (2, 3, 4)
    // so warm brick/terracotta/concrete facades never mirror identically across the avenue.
    let pairIdx: number;
    let swapOrder: boolean;
    if (chunkIndex === 2) {
      pairIdx = side === -1 ? 6 : 5;
      swapOrder = side === 1;
    } else if (chunkIndex === 3) {
      // Closest chunk framing the title runner: orange brick + shop vs terracotta + concrete
      pairIdx = side === -1 ? 3 : 2;
      swapOrder = false;
    } else if (chunkIndex === 4) {
      pairIdx = side === -1 ? 0 : 1;
      swapOrder = side === -1;
    } else {
      pairIdx = Math.abs(chunkIndex * 3 + (side === -1 ? 0 : 2)) % ENDLESS_FRONTAGE_PAIRS.length;
      if (side === 1 && pairIdx === Math.abs(chunkIndex * 3) % ENDLESS_FRONTAGE_PAIRS.length) {
        pairIdx = (pairIdx + 1) % ENDLESS_FRONTAGE_PAIRS.length;
      }
      swapOrder = (hashInt(sideSeed + 5) & 1) === 1;
    }
    const rawPair = ENDLESS_FRONTAGE_PAIRS[pairIdx];
    const slotFirst = swapOrder ? rawPair.b : rawPair.a;
    const slotSecond = swapOrder ? rawPair.a : rawPair.b;

    // Orient bldg_2/bldg_4 so their billboard-bearing +Z local end faces +Z (toward the camera)
    const camFacingParity = (id: BuildingArchetypeId, fallbackSeed: number): boolean => {
      if (id === 'bldg_2' || id === 'bldg_4') return side === -1;
      return (hashInt(fallbackSeed) & 1) === 1;
    };
    const rotA = pickBuildingRotFacing(slotFirst.id, faceDir, slotFirst.wide, camFacingParity(slotFirst.id, sideSeed + 11));
    const rotB = pickBuildingRotFacing(slotSecond.id, faceDir, slotSecond.wide, camFacingParity(slotSecond.id, sideSeed + 19));
    const [spanXA, spanZA] = getRotatedSpanXZ(slotFirst.id, rotA, bScale, scene);
    const [spanXB, spanZB] = getRotatedSpanXZ(slotSecond.id, rotB, bScale, scene);

    // Distribute remaining space evenly across 2 alleys (one middle, one split across chunk seams)
    const remainingZ = Math.max(0.8, chunkLength - spanZA - spanZB);
    const alleyGap = remainingZ * 0.5;
    const seamHalf = alleyGap * 0.5;

    const zA = -chunkLength * 0.5 + seamHalf + spanZA * 0.5;
    const zB = zA + spanZA * 0.5 + alleyGap + spanZB * 0.5;
    const midAlleyZ = zA + spanZA * 0.5 + alleyGap * 0.5;

    const setbackA = sidewalkOuter + 0.85 + hashUnit(sideSeed + 23) * 0.45;
    const setbackB = sidewalkOuter + 0.85 + hashUnit(sideSeed + 29) * 0.45;
    const xA = side * (setbackA + spanXA * 0.5);
    const xB = side * (setbackB + spanXB * 0.5);

    const bldgA: NeighborhoodPlacement = {
      archetype: slotFirst.id,
      x: xA,
      y: 0,
      z: zA,
      rotY: rotA,
      scale: bScale,
      category: 'building',
      row: 1,
    };
    const bldgB: NeighborhoodPlacement = {
      archetype: slotSecond.id,
      x: xB,
      y: 0,
      z: zB,
      rotY: rotB,
      scale: bScale,
      category: 'building',
      row: 1,
    };

    const boxA = getPlacementFootprint(bldgA, scene);
    const boxB = getPlacementFootprint(bldgB, scene);
    placements.push(bldgA, bldgB);
    buildingBoxes.push(boxA, boxB);

    // Row 2 backdrop building behind Row 1 so rooftops layer densely and aerial cameras see zero void
    if (includeRow2) {
      const r2Spec = ROW2_BUILDING_POOL[hashInt(sideSeed + 37) % ROW2_BUILDING_POOL.length];
      const r2Scale = bScale * (1.1 + hashUnit(sideSeed + 41) * 0.14);
      const r2Rot = pickBuildingRotFacing(r2Spec.id, faceDir, r2Spec.wide, (hashInt(sideSeed + 43) & 1) === 1);
      const [r2SpanX, r2SpanZ] = getRotatedSpanXZ(r2Spec.id, r2Rot, r2Scale, scene);
      const row1MaxOuter = Math.max(setbackA + spanXA, setbackB + spanXB);
      const r2Setback = Math.max(row1MaxOuter + 3.2, 20.8);
      const maxZOff = Math.max(0, chunkLength * 0.5 - r2SpanZ * 0.5 - 1.2);
      const r2Z = (hashUnit(sideSeed + 47) * 2 - 1) * maxZOff;
      const r2Placement: NeighborhoodPlacement = {
        archetype: r2Spec.id,
        x: side * (r2Setback + r2SpanX * 0.5),
        y: 0,
        z: r2Z,
        rotY: r2Rot,
        scale: r2Scale,
        category: 'building',
        row: 2,
      };
      const r2Box = getPlacementFootprint(r2Placement, scene);
      if (!overlapsAny(r2Box, buildingBoxes, 0.6)) {
        placements.push(r2Placement);
        buildingBoxes.push(r2Box);
      }
    }

    // 1. Street lamp cleanly positioned just inside the curb, staggered left vs right
    const lampId = SIDEWALK_LAMP_IDS[Math.abs(chunkIndex + (side === -1 ? 0 : 2)) % SIDEWALK_LAMP_IDS.length];
    const lampZ = side === -1 ? -5.8 : 5.8;
    const lampScale =
      lampId === 'lamp_victorian' || lampId === 'lamp_globe_triple' || lampId === 'lamp_globe_single'
        ? scene.defaultLampScale * 1.48
        : scene.defaultLampScale;
    const lampRot = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const lampPlacement: NeighborhoodPlacement = {
      archetype: lampId,
      x: side * (roadHalf + 0.65),
      y: ENDLESS_SIDEWALK_Y,
      z: lampZ,
      rotY: lampRot,
      scale: lampScale,
      category: 'lamp',
    };
    const lampBox = getPlacementFootprint(lampPlacement, scene);
    if (!overlapsAny(lampBox, buildingBoxes, 0.2)) {
      placements.push(lampPlacement);
      propBoxes.push(lampBox);
    }

    // 2. Potted tree along outer sidewalk / alley edge (keeps 3-lane road & curb clear)
    const treeId = SIDEWALK_TREE_IDS[hashInt(sideSeed + 59) % SIDEWALK_TREE_IDS.length];
    const treeScale = scene.defaultTreeScale * (0.76 + hashUnit(sideSeed + 61) * 0.16);
    const treePlacement: NeighborhoodPlacement = {
      archetype: treeId,
      x: side * (sidewalkOuter - 0.35),
      y: ENDLESS_SIDEWALK_Y,
      z: midAlleyZ,
      rotY: hashUnit(sideSeed + 67) * Math.PI * 2,
      scale: treeScale,
      category: 'tree',
    };
    placements.push(treePlacement);
    propBoxes.push(getPlacementFootprint(treePlacement, scene));

    // Second small planter tree in the cross-alley on alternating chunks
    if ((chunkIndex + (side === -1 ? 0 : 1)) % 2 === 0 && alleyGap >= 2.2) {
      const alleyTreeId = ALLEY_TREE_IDS[hashInt(sideSeed + 71) % ALLEY_TREE_IDS.length];
      const atScale = scene.defaultTreeScale * 0.72;
      const alleyTree: NeighborhoodPlacement = {
        archetype: alleyTreeId,
        x: side * (sidewalkOuter + 4.4),
        y: 0,
        z: midAlleyZ,
        rotY: hashUnit(sideSeed + 73) * Math.PI * 2,
        scale: atScale,
        category: 'tree',
      };
      const atBox = getPlacementFootprint(alleyTree, scene);
      if (!overlapsAny(atBox, buildingBoxes, 0.1)) {
        placements.push(alleyTree);
      }
    }

    // 3. Authentic street & traffic props (cones, drums, barricades, barriers, delineators, signal light)
    const propCount = (hashInt(sideSeed + 79) % 2) + 1;
    for (let p = 0; p < propCount; p++) {
      const propId = STREET_PROP_IDS[hashInt(sideSeed + 83 + p * 17) % STREET_PROP_IDS.length];
      const isCompact =
        propId === 'cone_a' ||
        propId === 'cone_b' ||
        propId === 'delineator' ||
        propId === 'signal_light' ||
        propId === 'drum';
      const propZ =
        p === 0
          ? -chunkLength * 0.5 + 0.65 + (side === 1 ? 0.35 : 0)
          : midAlleyZ + (alleyGap > 2.4 ? 0.95 : -0.95);
      const clampedZ = Math.max(-chunkLength * 0.5 + 0.8, Math.min(chunkLength * 0.5 - 0.8, propZ));
      const propX = isCompact
        ? side * (roadHalf + 1.85)
        : side * (sidewalkOuter + (alleyGap >= 2.0 ? 2.1 : -0.15));
      const propY = Math.abs(propX) <= sidewalkOuter + 0.15 ? ENDLESS_SIDEWALK_Y : 0;
      const propRot = (hashInt(sideSeed + 97 + p * 13) % 4) * (Math.PI * 0.5);
      const propPlacement: NeighborhoodPlacement = {
        archetype: propId,
        x: propX,
        y: propY,
        z: clampedZ,
        rotY: propRot,
        scale: propId === 'signal_light' ? 1.35 : 0.95,
        category: 'prop',
      };
      const pBox = getPlacementFootprint(propPlacement, scene);
      const safeRoadPad = roadHalf + 0.45;
      const clearOfRoad = side === -1 ? pBox.maxX <= -safeRoadPad : pBox.minX >= safeRoadPad;
      if (clearOfRoad && !overlapsAny(pBox, buildingBoxes, 0.12) && !overlapsAny(pBox, propBoxes, 0.35)) {
        placements.push(propPlacement);
        propBoxes.push(pBox);
      }
    }

    // 4. Parked car neatly tucked inside wider cross-alleys (never touching road or sidewalk!)
    if ((chunkIndex + (side === -1 ? 1 : 2)) % 3 === 0 && alleyGap >= 2.6) {
      const carRot = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const carPlacement: NeighborhoodPlacement = {
        archetype: 'parked_car',
        x: side * (sidewalkOuter + 5.2),
        y: 0,
        z: midAlleyZ,
        rotY: carRot,
        scale: 1.0,
        category: 'car',
      };
      const cBox = getPlacementFootprint(carPlacement, scene);
      if (!overlapsAny(cBox, buildingBoxes, 0.25) && !overlapsAny(cBox, propBoxes, 0.35)) {
        placements.push(carPlacement);
      }
    }
  }

  return placements;
}

export interface FreeRoamPlanOptions {
  readonly scene?: NeighborhoodSceneDef;
  readonly seed?: number;
  readonly buildingScale?: number;
  /** Optional bounding box limit to focus dense instancing on active city blocks. */
  readonly maxAbsX?: number;
  readonly maxAbsZ?: number;
  /** River corridor to keep strictly clear [minX, maxX]. */
  readonly riverRangeX?: readonly [number, number];
}

/**
 * Generates deterministic, non-overlapping repeating neighborhood placements across
 * Free Roam city blocks, facing streets cleanly with crisp sidewalk setbacks,
 * street lamps, potted trees, traffic props, and parked cars.
 */
export function planFreeRoamNeighborhood(
  blocks: readonly CityBlockSpec[],
  exclusions: readonly ExclusionBox[],
  options: FreeRoamPlanOptions = {},
): NeighborhoodPlacement[] {
  const scene = options.scene ?? NEIGHBORHOOD_SCENES[0];
  if (scene.id === 'antakya_hatay') {
    return planAntakyaFreeRoam(blocks, exclusions, options);
  }
  const seed = options.seed ?? 1337;
  const bScale = options.buildingScale ?? 1.15;
  const maxAbsX = options.maxAbsX ?? 420;
  const maxAbsZ = options.maxAbsZ ?? 740;
  const [riverMinX, riverMaxX] = options.riverRangeX ?? [-112, -64];

  const placements: NeighborhoodPlacement[] = [];
  const placedBuildings: Aabb2D[] = [];
  const placedProps: Aabb2D[] = [];

  const tryAddBuilding = (
    id: BuildingArchetypeId,
    x: number,
    z: number,
    rotY: number,
    scale: number,
  ): boolean => {
    if (Math.abs(x) > maxAbsX || Math.abs(z) > maxAbsZ) return false;
    const item: NeighborhoodPlacement = {
      archetype: id,
      x,
      y: 0.036,
      z,
      rotY,
      scale,
      category: 'building',
      addCollider: true,
    };
    const box = getPlacementFootprint(item, scene);
    if (box.maxX > riverMinX && box.minX < riverMaxX) return false;
    if (overlapsExclusion(box, exclusions, 0.5)) return false;
    if (overlapsAny(box, placedBuildings, 1.35)) return false;
    placements.push(item);
    placedBuildings.push(box);
    return true;
  };

  // Perimeter setback keeps a generous >= 3.2m clear walkable sidewalk around every block
  const perimeterSetback = 3.6;

  for (let bi = 0; bi < blocks.length; bi++) {
    const blk = blocks[bi];
    if (blk.isPark) {
      // Scatter a few authentic mahalle trees inside parks (no buildings)
      const step = 28;
      for (let px = blk.cx - blk.w * 0.34; px <= blk.cx + blk.w * 0.34; px += step) {
        for (let pz = blk.cz - blk.d * 0.34; pz <= blk.cz + blk.d * 0.34; pz += step) {
          const h = hashInt(seed + Math.round(px * 11 + pz * 23));
          if (Math.abs(px) > maxAbsX || Math.abs(pz) > maxAbsZ) continue;
          if (px > riverMinX && px < riverMaxX) continue;
          const tId = (h % 3 === 0 ? 'tree_large' : 'tree_small') as TreeArchetypeId;
          const tItem: NeighborhoodPlacement = {
            archetype: tId,
            x: px + (hashUnit(h + 3) - 0.5) * 6,
            y: 0.05,
            z: pz + (hashUnit(h + 7) - 0.5) * 6,
            rotY: hashUnit(h + 13) * Math.PI * 2,
            scale: 1.05 + hashUnit(h + 17) * 0.25,
            category: 'tree',
          };
          const tBox = getPlacementFootprint(tItem, scene);
          if (!overlapsExclusion(tBox, exclusions, 1.2) && !overlapsAny(tBox, placedBuildings, 1.0)) {
            placements.push(tItem);
          }
        }
      }
      continue;
    }

    const x0 = blk.cx - blk.w * 0.5;
    const x1 = blk.cx + blk.w * 0.5;
    const z0 = blk.cz - blk.d * 0.5;
    const z1 = blk.cz + blk.d * 0.5;
    if (x1 < -maxAbsX || x0 > maxAbsX || z1 < -maxAbsZ || z0 > maxAbsZ) continue;

    // Prioritize higher visual detail near the central playable area while keeping outer blocks repeating cleanly
    const distFromCenter = Math.hypot(blk.cx, blk.cz);
    const isNearCenter = distFromCenter < 360;
    const pitch = isNearCenter ? 15.5 : 22.0;

    // Pack West (facing -X) & East (facing +X) block edges
    let stepIdx = 0;
    for (let bz = z0 + 10.5; bz <= z1 - 10.5; bz += pitch) {
      stepIdx++;
      const hW = hashInt(seed + bi * 197 + stepIdx * 31 + 1);
      const idW = BUILDING_ARCHETYPES[hW % BUILDING_ARCHETYPES.length];
      const wideW = idW === 'bldg_1' ? true : idW === 'bldg_3' ? (hW & 4) !== 0 : false;
      const rotW = pickBuildingRotFacing(idW, 'nx', wideW, (hW & 1) === 1);
      const [sxW, szW] = getRotatedSpanXZ(idW, rotW, bScale, scene);
      const bxW = x0 + perimeterSetback + sxW * 0.5;
      if (bxW + sxW * 0.5 <= x1 - 2.0 && bz - szW * 0.5 >= z0 + 2.0 && bz + szW * 0.5 <= z1 - 2.0) {
        tryAddBuilding(idW, bxW, bz, rotW, bScale);
      }

      const hE = hashInt(seed + bi * 197 + stepIdx * 31 + 2);
      const idE = BUILDING_ARCHETYPES[hE % BUILDING_ARCHETYPES.length];
      const wideE = idE === 'bldg_1' ? true : idE === 'bldg_3' ? (hE & 4) !== 0 : false;
      const rotE = pickBuildingRotFacing(idE, 'px', wideE, (hE & 1) === 1);
      const [sxE, szE] = getRotatedSpanXZ(idE, rotE, bScale, scene);
      const bxE = x1 - perimeterSetback - sxE * 0.5;
      if (bxE - sxE * 0.5 >= x0 + 2.0 && bz - szE * 0.5 >= z0 + 2.0 && bz + szE * 0.5 <= z1 - 2.0) {
        tryAddBuilding(idE, bxE, bz, rotE, bScale);
      }
    }

    // Pack North (facing -Z) & South (facing +Z) edges on wider blocks
    if (blk.w >= 46) {
      let xIdx = 0;
      for (let bx = x0 + 18; bx <= x1 - 18; bx += pitch) {
        xIdx++;
        const hN = hashInt(seed + bi * 311 + xIdx * 43 + 3);
        const idN = BUILDING_ARCHETYPES[hN % BUILDING_ARCHETYPES.length];
        const wideN = idN === 'bldg_1' ? true : idN === 'bldg_3' ? (hN & 4) !== 0 : false;
        const rotN = pickBuildingRotFacing(idN, 'nz', wideN, (hN & 1) === 1);
        const [sxN, szN] = getRotatedSpanXZ(idN, rotN, bScale, scene);
        const bzN = z0 + perimeterSetback + szN * 0.5;
        if (bzN + szN * 0.5 <= z1 - 2.0 && bx - sxN * 0.5 >= x0 + 2.0 && bx + sxN * 0.5 <= x1 - 2.0) {
          tryAddBuilding(idN, bx, bzN, rotN, bScale);
        }

        const hS = hashInt(seed + bi * 311 + xIdx * 43 + 4);
        const idS = BUILDING_ARCHETYPES[hS % BUILDING_ARCHETYPES.length];
        const wideS = idS === 'bldg_1' ? true : idS === 'bldg_3' ? (hS & 4) !== 0 : false;
        const rotS = pickBuildingRotFacing(idS, 'pz', wideS, (hS & 1) === 1);
        const [sxS, szS] = getRotatedSpanXZ(idS, rotS, bScale, scene);
        const bzS = z1 - perimeterSetback - szS * 0.5;
        if (bzS - szS * 0.5 >= z0 + 2.0 && bx - sxS * 0.5 >= x0 + 2.0 && bx + sxS * 0.5 <= x1 - 2.0) {
          tryAddBuilding(idS, bx, bzS, rotS, bScale);
        }
      }
    }

    // Inner courtyard filler on big blocks near the active core so aerial camera never sees hollow blocks
    if (blk.w >= 72 && blk.d >= 72 && distFromCenter < 210) {
      const innerStep = 28;
      for (let ix = x0 + 26; ix <= x1 - 26; ix += innerStep) {
        for (let iz = z0 + 26; iz <= z1 - 26; iz += innerStep) {
          const hI = hashInt(seed + Math.round(ix * 19 + iz * 37));
          const idI = BUILDING_ARCHETYPES[hI % BUILDING_ARCHETYPES.length];
          const rotI = (hI % 4) * (Math.PI * 0.5);
          tryAddBuilding(idI, ix, iz, rotI, bScale * 1.05);
        }
      }
    }

    // Sidewalk street lamps, potted trees & occasional traffic props around each block
    const detailStep = isNearCenter ? 24 : 44;
    let dIdx = 0;
    for (let bz = z0 + 8; bz <= z1 - 8; bz += detailStep) {
      dIdx++;
      for (const edge of ['w', 'e'] as const) {
        const hD = hashInt(seed + bi * 521 + dIdx * 67 + (edge === 'w' ? 5 : 9));
        const ex = edge === 'w' ? x0 + 1.35 : x1 - 1.35;
        if (Math.abs(ex) > maxAbsX || Math.abs(bz) > maxAbsZ) continue;
        if (ex > riverMinX && ex < riverMaxX) continue;

        const kindMod = (dIdx + (edge === 'w' ? 0 : 1)) % 3;
        if (kindMod === 0) {
          const lampId = SIDEWALK_LAMP_IDS[hD % SIDEWALK_LAMP_IDS.length];
          const lScale =
            lampId === 'lamp_victorian' || lampId === 'lamp_globe_triple'
              ? scene.defaultLampScale * 1.45
              : scene.defaultLampScale;
          const item: NeighborhoodPlacement = {
            archetype: lampId,
            x: ex,
            y: 0.036,
            z: bz,
            rotY: edge === 'w' ? -Math.PI * 0.5 : Math.PI * 0.5,
            scale: lScale,
            category: 'lamp',
          };
          const box = getPlacementFootprint(item, scene);
          if (!overlapsExclusion(box, exclusions, 0.8) && !overlapsAny(box, placedBuildings, 0.35)) {
            placements.push(item);
            placedProps.push(box);
          }
        } else if (kindMod === 1) {
          const treeId = SIDEWALK_TREE_IDS[hD % SIDEWALK_TREE_IDS.length];
          const item: NeighborhoodPlacement = {
            archetype: treeId,
            x: edge === 'w' ? x0 + 1.9 : x1 - 1.9,
            y: 0.036,
            z: bz,
            rotY: hashUnit(hD + 3) * Math.PI * 2,
            scale: 0.82 + hashUnit(hD + 5) * 0.14,
            category: 'tree',
          };
          const box = getPlacementFootprint(item, scene);
          if (!overlapsExclusion(box, exclusions, 1.0) && !overlapsAny(box, placedBuildings, 0.15)) {
            placements.push(item);
            placedProps.push(box);
          }
        } else if (isNearCenter) {
          const propId = STREET_PROP_IDS[hD % STREET_PROP_IDS.length];
          const item: NeighborhoodPlacement = {
            archetype: propId,
            x: edge === 'w' ? x0 + 1.8 : x1 - 1.8,
            y: 0.036,
            z: bz,
            rotY: (hD % 4) * (Math.PI * 0.5),
            scale: propId === 'signal_light' ? 1.3 : 0.95,
            category: 'prop',
          };
          const box = getPlacementFootprint(item, scene);
          if (
            !overlapsExclusion(box, exclusions, 0.8) &&
            !overlapsAny(box, placedBuildings, 0.25) &&
            !overlapsAny(box, placedProps, 0.6)
          ) {
            placements.push(item);
            placedProps.push(box);
          }
        }
      }
    }

    // Occasional parked car inside block corner alcove (near center, clear of buildings & roads)
    if (isNearCenter && bi % 2 === 0) {
      const hC = hashInt(seed + bi * 773);
      const carX = (hC & 1) === 0 ? x0 + 2.2 : x1 - 2.2;
      const carZ = z0 + 5.4;
      const carItem: NeighborhoodPlacement = {
        archetype: 'parked_car',
        x: carX,
        y: 0.036,
        z: carZ,
        rotY: (hC & 2) === 0 ? 0 : Math.PI,
        scale: 1.0,
        category: 'car',
        addCollider: true,
      };
      const cBox = getPlacementFootprint(carItem, scene);
      if (
        cBox.maxX <= x1 - 0.5 &&
        cBox.minX >= x0 + 0.5 &&
        cBox.maxZ <= z1 - 0.5 &&
        cBox.minZ >= z0 + 0.5 &&
        !(cBox.maxX > riverMinX && cBox.minX < riverMaxX) &&
        !overlapsExclusion(cBox, exclusions, 1.0) &&
        !overlapsAny(cBox, placedBuildings, 0.5) &&
        !overlapsAny(cBox, placedProps, 0.5)
      ) {
        placements.push(carItem);
        placedProps.push(cBox);
      }
    }
  }

  return placements;
}

/**
 * Generates seamless, gap-free, repeating authentic Antakya street chunks (24m pitch).
 * - Center: real `stone_road` (11.58m wide, 24.39m long -> ~0.20m overlap per seam).
 * - Row 1: edge-to-edge Kurtuluş Caddesi colonnades & Antakya cumba houses with slight
 *   overlap (~0.18–0.40m) so every facade continues the previous piece with zero gap.
 * - Hero Habib-i Neccar Camii sits prominently on chunk 4 (left, visible on Title) and
 *   chunk 9 (right), tightly backed by Antakya houses so surroundings are never empty.
 * - Row 2: continuous Antakya house skyline behind Row 1 so rooftops layer densely.
 */
export function planAntakyaEndlessChunk(
  chunkIndex: number,
  options: EndlessChunkPlanOptions = {},
): NeighborhoodPlacement[] {
  const chunkLength = options.chunkLength ?? ENDLESS_CHUNK_LENGTH;
  const roadHalf = options.roadHalfWidth ?? ENDLESS_ROAD_HALF_WIDTH;
  const includeRow2 = options.includeRow2 ?? true;
  const placements: NeighborhoodPlacement[] = [];

  // 1. Continuous 3D cobblestone road (inner flat road matches 3 lanes [-4.6, +4.6], curbs at ±4.64..±5.79)
  placements.push({
    archetype: 'stone_road',
    x: 0,
    y: 0,
    z: 0,
    rotY: 0,
    scale: 1.0,
    scaleZ: (chunkLength + 0.4) / 24.39,
    category: 'road',
  });

  // Safe inner edge outside the 3-lane road & curb so strolling NPCs walk smoothly along x = ±5.3..±6.1
  const facadeFrontX = roadHalf + 1.05; // 5.65 (kurtulus_facade_a has ~1.8m built-in front sidewalk apron)
  const houseFrontX = roadHalf + 1.85;  // 6.45 (hatay_bldg_1 flush behind the raised stone curb)
  const quarterZ = chunkLength * 0.25;  // 6.0

  for (const side of [-1, 1] as const) {
    const faceRoadRot = side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const seed = (chunkIndex + 37) * 97 + (side === -1 ? 11 : 47);

    // Hero Habib-i Neccar Camii slots: chunk 4 left (z=-36, minaret visible on Title!) & chunk 9 right (z=-156)
    const isMosqueSlot =
      (chunkIndex === 4 && side === -1) ||
      (chunkIndex === 9 && side === 1);

    if (isMosqueSlot) {
      // Scale 0.82 -> width 24.53m (0.26m seamless overlap into adjacent chunks), height 17.8m, depth 25.64m
      const mScale = 0.82;
      const mDepth = 31.27 * mScale;
      placements.push({
        archetype: 'habibi_mosque',
        x: side * (houseFrontX + mDepth * 0.5),
        y: 0,
        z: 0,
        rotY: faceRoadRot,
        scale: mScale,
        category: 'building',
        row: 1,
      });
      // Tight backdrop houses directly behind the mosque so the horizon around it is never empty
      if (includeRow2) {
        for (const sz of [-quarterZ, quarterZ]) {
          placements.push({
            archetype: 'hatay_bldg_1',
            x: side * (houseFrontX + mDepth + 5.8),
            y: 0,
            z: sz,
            rotY: (hashInt(seed + sz * 7) % 4) * (Math.PI * 0.5),
            scale: 1.08,
            category: 'building',
            row: 2,
          });
        }
      }
      continue;
    }

    // Curated asymmetric pattern sequence (0 = Kurtuluş A full 24.4m, 1 = 2x Antakya house, 2 = house + portico)
    let pattern: 0 | 1 | 2;
    if (chunkIndex === 2) {
      pattern = side === -1 ? 0 : 1;
    } else if (chunkIndex === 3) {
      pattern = side === -1 ? 1 : 0;
    } else if (chunkIndex === 4) {
      pattern = 2; // Opposite Habib-i Neccar Camii: portico + house
    } else if (chunkIndex === 5) {
      pattern = side === -1 ? 0 : 1;
    } else {
      const base = Math.abs(chunkIndex + (side === -1 ? 0 : 1)) % 3;
      pattern = base === 0 ? 0 : base === 1 ? 1 : 2;
    }

    if (pattern === 0) {
      // Full-chunk Kurtuluş Caddesi colonnade (24.37m -> continuous edge-to-edge!)
      placements.push({
        archetype: 'kurtulus_facade_a',
        x: side * (facadeFrontX + 4.9),
        y: 0,
        z: 0,
        rotY: faceRoadRot,
        scale: 1.0,
        category: 'building',
        row: 1,
      });
    } else if (pattern === 1) {
      // Pair of authentic Antakya limestone cumba houses (12.4m x 2 = 24.8m -> 0.4m overlap!)
      const rotN = (hashInt(seed + 3) & 1) === 0 ? faceRoadRot : -faceRoadRot;
      const rotS = (hashInt(seed + 9) & 1) === 0 ? 0 : Math.PI;
      placements.push(
        {
          archetype: 'hatay_bldg_1',
          x: side * (houseFrontX + 6.2),
          y: 0,
          z: -quarterZ,
          rotY: rotN,
          scale: 1.0,
          category: 'building',
          row: 1,
        },
        {
          archetype: 'hatay_bldg_1',
          x: side * (houseFrontX + 6.2 + 0.18),
          y: 0,
          z: quarterZ,
          rotY: rotS,
          scale: 1.02,
          category: 'building',
          row: 1,
        },
      );
    } else {
      // Antakya house + Roman-colonnaded Kurtuluş portico backed tightly by a house (zero empty void behind columns!)
      const swap = (chunkIndex & 1) === 1;
      const houseZ = swap ? quarterZ : -quarterZ;
      const porticoZ = swap ? -quarterZ : quarterZ;
      placements.push(
        {
          archetype: 'hatay_bldg_1',
          x: side * (houseFrontX + 6.2),
          y: 0,
          z: houseZ,
          rotY: faceRoadRot,
          scale: 1.0,
          category: 'building',
          row: 1,
        },
        {
          archetype: 'kurtulus_facade_b',
          x: side * (facadeFrontX + 3.38),
          y: 0,
          z: porticoZ,
          rotY: faceRoadRot,
          scale: 1.03,
          category: 'building',
          row: 1,
        },
        {
          archetype: 'hatay_bldg_1',
          x: side * (facadeFrontX + 6.1 + 6.2),
          y: 0,
          z: porticoZ,
          rotY: faceRoadRot + Math.PI * 0.5,
          scale: 1.04,
          category: 'building',
          row: 2,
        },
      );
    }

    // Continuous Row-2 backdrop skyline behind Row 1
    if (includeRow2) {
      for (const sz of [-quarterZ, quarterZ]) {
        const h2 = hashInt(seed + Math.round(sz) * 19 + 71);
        placements.push({
          archetype: 'hatay_bldg_1',
          x: side * (houseFrontX + 18.2 + (h2 % 3) * 0.9),
          y: 0,
          z: sz,
          rotY: (h2 % 4) * (Math.PI * 0.5),
          scale: 1.08 + (h2 % 3) * 0.05,
          category: 'building',
          row: 2,
        });
      }
    }
  }

  return placements;
}

/**
 * Generates seamless, edge-to-edge authentic Antakya neighborhoods for Free Roam.
 * - Tiled real `stone_road` running along Atatürk Bulvarı segments between intersections.
 * - Two Habib-i Neccar Camii landmarks (hero mosque facing Atatürk Bulvarı just north of spawn,
 *   plus the classic East Quarter landmark at (248, 0, 146)), both tightly framed by Antakya
 *   houses so surroundings never feel empty.
 * - Dense edge-to-edge Kurtuluş Caddesi colonnades & Antakya cumba houses along city blocks,
 *   respecting avenues, Asi River, parks, tramway, bus stops & emergency vehicle bays.
 */
export function planAntakyaFreeRoam(
  blocks: readonly CityBlockSpec[],
  exclusions: readonly ExclusionBox[],
  options: FreeRoamPlanOptions = {},
): NeighborhoodPlacement[] {
  const scene = getNeighborhoodScene('antakya_hatay');
  const seed = options.seed ?? 1337;
  const maxAbsX = Math.min(options.maxAbsX ?? 340, 360);
  const maxAbsZ = Math.min(options.maxAbsZ ?? 420, 460);
  const [riverMinX, riverMaxX] = options.riverRangeX ?? [-112, -64];

  const placements: NeighborhoodPlacement[] = [];
  const placedBuildings: Aabb2D[] = [];

  const tryAdd = (
    archetype: AntakyaArchetypeId,
    x: number,
    z: number,
    rotY: number,
    scale: number,
    opts?: { pad?: number; ignoreExclusions?: boolean; allowOverlap?: number },
  ): boolean => {
    if (Math.abs(x) > maxAbsX || Math.abs(z) > maxAbsZ) return false;
    const item: NeighborhoodPlacement = {
      archetype,
      x,
      y: 0,
      z,
      rotY,
      scale,
      category: 'building',
      addCollider: true,
    };
    const box = getPlacementFootprint(item, scene);
    if (box.maxX > riverMinX && box.minX < riverMaxX) return false;
    if (!opts?.ignoreExclusions && overlapsExclusion(box, exclusions, opts?.pad ?? 0.2)) return false;
    // Allow slight negative pad (-0.55m) so neighboring Antakya facades touch seamlessly edge-to-edge!
    const overlapPad = opts?.allowOverlap ?? -0.55;
    if (overlapsAny(box, placedBuildings, overlapPad)) return false;
    placements.push(item);
    placedBuildings.push(box);
    return true;
  };

  // 1. Tile real 3D cobblestone `stone_road` seamlessly along Atatürk Bulvarı segments (curb-to-curb 15.5m)
  //    Stops cleanly outside intersection crosswalk pads (±11.5m around each E-W street center)
  const boulevardSegments: ReadonlyArray<readonly [number, number]> = [
    [-327, -211],
    [-187, -71],
    [-49, 49],
    [71, 169],
    [191, 314],
  ];
  const roadScaleX = 15.5 / 11.58;
  for (const [zStart, zEnd] of boulevardSegments) {
    const segLen = zEnd - zStart;
    const count = Math.max(1, Math.round(segLen / 24));
    const step = segLen / count;
    const scaleZ = (step + 0.35) / 24.39;
    for (let k = 0; k < count; k++) {
      placements.push({
        archetype: 'stone_road',
        x: 0,
        y: 0.012,
        z: zStart + (k + 0.5) * step,
        rotY: 0,
        scale: 1.0,
        scaleX: roadScaleX,
        scaleZ,
        category: 'road',
      });
    }
  }

  // 2. Hero Habib-i Neccar Camii #1: prominently visible down Atatürk Bulvarı north of spawn (0, 0, -40)
  //    Block [7.75..103.5] x [-194..-67]; clear of police bay [10..22]x[-95..-81] and tramway z=-200
  const heroMosqueX = 29.8;
  const heroMosqueZ = -124;
  if (tryAdd('habibi_mosque', heroMosqueX, heroMosqueZ, -Math.PI * 0.5, 1.0, { pad: 0.1 })) {
    // Tightly frame the mosque on North, East (rear), and South with warm Antakya houses (zero empty void!)
    const ring: ReadonlyArray<readonly [AntakyaArchetypeId, number, number, number]> = [
      ['kurtulus_facade_a', 17.5, -153.5, -Math.PI * 0.5],
      ['hatay_bldg_1', 30.0, -146.2, Math.PI],
      ['hatay_bldg_1', 42.2, -146.2, Math.PI],
      ['hatay_bldg_1', 51.8, -135.5, Math.PI * 0.5],
      ['hatay_bldg_1', 51.8, -123.5, Math.PI * 0.5],
      ['hatay_bldg_1', 51.8, -111.5, Math.PI * 0.5],
      ['hatay_bldg_1', 42.2, -101.8, 0],
      ['hatay_bldg_1', 30.0, -101.8, 0],
      ['kurtulus_facade_a', 38.0, -79.5, 0],
      ['hatay_bldg_1', 17.5, -102.6, -Math.PI * 0.5],
      ['hatay_bldg_1', 29.5, -89.5, -Math.PI * 0.5],
      ['hatay_bldg_1', -27.5, -75.5, 0],
      ['hatay_bldg_1', -27.5, -88.0, Math.PI * 0.5],
    ];
    for (const [id, rx, rz, ry] of ring) {
      tryAdd(id, rx, rz, ry, 1.0, { pad: 0.1, allowOverlap: -0.9 });
    }
  }

  // 3. Classic Habib-i Neccar Camii #2: East Quarter landmark block [222..323.5] x [66..173]
  const eastMosqueX = 246;
  const eastMosqueZ = 144;
  if (tryAdd('habibi_mosque', eastMosqueX, eastMosqueZ, -Math.PI * 0.5, 1.0, { pad: 0.1 })) {
    const eastRing: ReadonlyArray<readonly [AntakyaArchetypeId, number, number, number]> = [
      ['hatay_bldg_1', 235, 121.8, Math.PI],
      ['hatay_bldg_1', 247.2, 121.8, Math.PI],
      ['hatay_bldg_1', 259.4, 121.8, Math.PI],
      ['hatay_bldg_1', 268.2, 134, Math.PI * 0.5],
      ['hatay_bldg_1', 268.2, 146, Math.PI * 0.5],
      ['hatay_bldg_1', 268.2, 158, Math.PI * 0.5],
      ['hatay_bldg_1', 259.4, 165.8, 0],
    ];
    for (const [id, rx, rz, ry] of eastRing) {
      tryAdd(id, rx, rz, ry, 1.0, { pad: 0.1, allowOverlap: -0.9 });
    }
  }

  // 4. Pack all active city blocks tightly edge-to-edge (zero gap!) with Kurtuluş arcades & Antakya houses
  const curbSetback = 3.2; // Cozy walkable Antakya limestone sidewalk along every block perimeter

  for (let bi = 0; bi < blocks.length; bi++) {
    const blk = blocks[bi];
    if (blk.isPark) continue;

    const x0 = blk.cx - blk.w * 0.5;
    const x1 = blk.cx + blk.w * 0.5;
    const z0 = blk.cz - blk.d * 0.5;
    const z1 = blk.cz + blk.d * 0.5;
    if (x1 < -maxAbsX || x0 > maxAbsX || z1 < -maxAbsZ || z0 > maxAbsZ) continue;

    const dist = Math.hypot(blk.cx, blk.cz);
    const isCore = dist < 240;

    // Helper: pack a straight block edge seamlessly using 24m Kurtuluş facades & 12m Antakya houses
    const packEdgeZ = (edgeX: number, dirSign: 1 | -1, salt: number) => {
      // dirSign = +1 means block interior extends toward +X (facade faces -X)
      const rot = dirSign === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      let cursor = z0 + 0.5;
      const limit = z1 - 0.5;
      let stepIdx = 0;
      while (cursor + 11.2 <= limit) {
        const rem = limit - cursor;
        const h = hashInt(seed + bi * 211 + salt * 53 + stepIdx * 29);
        const wantWide =
          (blk.w >= 58 || Math.abs(edgeX) < 12) &&
          rem >= 23.6 &&
          (stepIdx % 2 === (salt & 1) || !isCore);
        let placed = false;

        if (wantWide) {
          const cz = cursor + 12.0;
          const bx = edgeX + dirSign * (curbSetback + 4.9);
          if (tryAdd('kurtulus_facade_a', bx, cz, rot, 1.0)) {
            cursor += 23.95;
            placed = true;
          }
        }
        if (!placed) {
          const cz = cursor + 6.0;
          const bx = edgeX + dirSign * (curbSetback + 6.2);
          const hRot = (h % 4) * (Math.PI * 0.5);
          if (tryAdd('hatay_bldg_1', bx, cz, hRot, 1.0)) {
            cursor += 12.05;
          } else {
            // Try stepping past a small bus stop / vehicle bay smoothly, and place a recessed backdrop house behind it
            tryAdd('hatay_bldg_1', bx + dirSign * 6.8, cz, hRot, 1.0);
            cursor += 10.0;
          }
        }
        stepIdx++;
      }
    };

    const packEdgeX = (edgeZ: number, dirSign: 1 | -1, salt: number) => {
      // dirSign = +1 means block interior extends toward +Z (facade faces -Z)
      const rot = dirSign === 1 ? Math.PI : 0;
      let cursor = x0 + 6.0;
      const limit = x1 - 6.0;
      let stepIdx = 0;
      while (cursor + 11.2 <= limit) {
        const rem = limit - cursor;
        const h = hashInt(seed + bi * 317 + salt * 61 + stepIdx * 37);
        const wantWide = blk.d >= 58 && rem >= 23.6 && (stepIdx % 2 === 0 || !isCore);
        let placed = false;

        if (wantWide) {
          const cx = cursor + 12.0;
          const bz = edgeZ + dirSign * (curbSetback + 4.9);
          if (tryAdd('kurtulus_facade_a', cx, bz, rot, 1.0)) {
            cursor += 23.95;
            placed = true;
          }
        }
        if (!placed) {
          const cx = cursor + 6.0;
          const bz = edgeZ + dirSign * (curbSetback + 6.2);
          const hRot = (h % 4) * (Math.PI * 0.5);
          if (tryAdd('hatay_bldg_1', cx, bz, hRot, 1.0)) {
            cursor += 12.05;
          } else {
            cursor += 10.0;
          }
        }
        stepIdx++;
      }
    };

    packEdgeZ(x0, 1, 1);
    packEdgeZ(x1, -1, 2);
    if (blk.w >= 34) {
      packEdgeX(z0, 1, 3);
      packEdgeX(z1, -1, 4);
    }

    // Inner core block infill near central Antakya so aerial views & alleys never look hollow
    if (isCore && blk.w >= 72 && blk.d >= 72) {
      for (let ix = x0 + 26; ix <= x1 - 26; ix += 24) {
        for (let iz = z0 + 26; iz <= z1 - 26; iz += 24) {
          const hI = hashInt(seed + Math.round(ix * 13 + iz * 29));
          tryAdd('hatay_bldg_1', ix, iz, (hI % 4) * (Math.PI * 0.5), 1.04);
        }
      }
    }
  }

  return placements;
}
