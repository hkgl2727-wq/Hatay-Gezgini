import * as THREE from 'three';
import { buildCharacterById } from './characterFactory';
import {
  buildAntakyaShopKiosk,
  buildEmergencyCartoonVehicle,
  buildFeb6HatayMemorial,
  buildHatayCivicLandmark,
  buildHatayStreetGarlandArch,
  buildYunusPoliceMotorcycle,
  type EmergencyVehicleRig,
  type FootPatrolOfficer,
  type HatayCivicKind,
  type ShopKioskSpec,
} from './freeRoamCivicProps';
import {
  buildBusStopShelter,
  buildChainSupermarket,
  buildCitySpecialtyVehicle,
  buildHatayTramTrain,
  buildShoppingBagProp,
  buildShoppingMall,
  buildTramStationPlatform,
  buildTramwayCorridor,
  type BusStopBuilt,
  type LocalAabb,
  type ShopperAgent,
  type TramTrainRig,
} from './freeRoamCommerceProps';
import {
  BUS_STOPS,
  CHAIN_SUPERMARKETS,
  computeNextTramStationIndex,
  findNearestTramStation,
  SHOPPING_MALLS,
  TRAM_CORRIDOR_Z,
  TRAM_CRUISE_SPEED,
  TRAM_STATIONS,
  type SpecialtyVehicleKind,
} from './freeRoamTransitData';
import {
  buildAntakyaStoneFountain,
  buildCartoonCityVehicle,
  buildChildrensPlayground,
  buildFullAsiArchBridge,
  buildHarbiyeDurumDiningArea,
  buildHarbiyeWaterfall,
  buildKunefeSpiceCart,
  buildParkBench,
  buildParkGazebo,
  buildStoneWaterSpringPlaza,
  buildTrafficLight,
  buildTrafficSignPost,
  createInstancedAntakyaBuildingGeos,
  createInstancedCityMidriseGeos,
  type AnimatedVehicleRig,
} from './freeRoamProps';
import {
  buildAntakyaBuilding,
  buildAntakyaCafePlaza,
  buildArtisanWorkshop,
  buildBougainvilleaWall,
  buildFestivePineTree,
  buildMonumentModel,
  buildObstacleModel,
  buildOliveTree,
  buildStoneClockTower,
  buildTurkishFlagPole,
  buildWaterfrontTerrace,
} from './models';
import {
  getPlacementFootprint,
  planFreeRoamNeighborhood,
  type CityBlockSpec,
  type ExclusionBox,
} from './neighborhoodLayout';
import {
  buildSpatialInstancedNeighborhood,
  createAntakyaLimestoneTexture,
  createNeighborhoodSurfaceTextures,
  disposeSpatialInstancedBatches,
  type LoadedNeighborhoodPack,
  type SpatialInstancedBatch,
} from './neighborhoodWorld';
import {
  getDriveVariantForCharacterId,
  mountDriveCharacterOnRig,
  preloadHatayTrafficOfficer,
  sampleOrganicGaze,
  spawnHatayNpcInstance,
  type HatayNpcVariant,
} from './hatayNpcRig';
import { buildAntakyaRoadWritings, type BuiltRoadWritings } from './roadWritings';
import {
  applyAntakyaV2VehicleVisualToRig,
  applyAntakyaVehicleVisualToRig,
  buildAntakyaPoliceCarVisual,
  buildAntakyaV2VehicleVisual,
  buildAntakyaYunusVisual,
  cloneAntakyaExtraMesh,
  cloneAntakyaExtraV2Mesh,
  loadAntakyaExtrasPack,
  loadAntakyaExtrasV2Pack,
  type AntakyaVehicleVisual,
} from './antakyaExtras';
import {
  applyDriveVehicleVisualToRig,
  buildDriveTramVisual,
  buildDriveVehicleVisual,
  DRIVE_VEHICLE_LABELS,
  loadDriveVehiclesPack,
  type DriveVehicleKind,
} from './driveVehicles';
import {
  ANTAKYA_CHECKPOINT_SPECS,
  PoliceCheckpointSystem,
  type NearbyCheckpointInfo,
} from './policeCheckpoints';
import type { PoliceCheckpointCase, PoliceCheckpointOutcome } from './types';
import {
  computeFreeRoamEntityLod,
  findNearestDrivableVehicle,
  getColliderGridKeys,
  getDayPhaseInfo,
  isSpatialCellVisible,
  stepFreeRoamVehiclePhysics,
  type DrivableVehicleCandidate,
  type FreeRoamVehicleDriveInput,
} from './rules';
import { computeSpeakingGesturePose } from './npcDialogue';
import type { ProceduralTexturePack } from './textures';
import {
  enableShadows,
  getTexMat,
  getToonTexMat,
  makeMat,
  makeToonMat,
  SHARED_GEO,
  type CharacterRig,
  type ExternalCharacterController,
} from './threeHelpers';
import {
  CHARACTERS,
  FREE_ROAM_LANDMARKS,
  type CharacterId,
  type DayPhaseId,
  type FreeRoamLandmarkId,
  type FreeRoamLandmarkMeta,
  type FreeRoamNpcSummary,
  type FreeRoamWarpSpot,
  type NpcRoutineState,
  type OutfitId,
} from './types';

export interface WorldAabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FreeRoamLandmarkSpot {
  meta: FreeRoamLandmarkMeta;
  center: THREE.Vector3;
  photoLookAt: THREE.Vector3;
  showcaseCamPos: THREE.Vector3;
  showcaseLookAt: THREE.Vector3;
  triggerRadius: number;
  ringMesh: THREE.Mesh;
}

export interface FreeRoamWarpLocation extends FreeRoamWarpSpot {
  spectatorPos: THREE.Vector3;
  spectatorYaw: number;
  playerGroundPos: THREE.Vector3;
}

interface NpcRoutineTargets {
  homePos: THREE.Vector3;
  homeYaw: number;
  workPos: THREE.Vector3;
  workYaw: number;
  cafeSeatIndex: number;
  strollWaypoints: THREE.Vector3[];
  photoSpotIndex: number;
  photoPos: THREE.Vector3;
  photoYaw: number;
}

export interface NpcAgent {
  id: CharacterId;
  name: string;
  rig: CharacterRig;
  shadow: THREE.Mesh;
  cameraProp: THREE.Group;
  flashMesh: THREE.Mesh;
  bagProp?: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  phaseOffset: number;
  speed: number;
  routine: NpcRoutineState;
  isMoving: boolean;
  isSeated: boolean;
  flashTimer: number;
  flashCooldown: number;
  statusText: string;
  districtTitle: string;
  targets: NpcRoutineTargets;
  waypointIdx: number;
  avoidSign?: 1 | -1;
  stuckTimer?: number;
}

export interface FreeRoamUpdateSummary {
  dayPhaseId: DayPhaseId;
  dayPhaseLabel: string;
  clockLabel: string;
  nearbyLandmark: FreeRoamLandmarkMeta | null;
  nearbyNpcMessage: string | null;
  activeNpcsCount: number;
  routineBreakdown: Record<NpcRoutineState, number>;
  showcaseShots: ReadonlyArray<{
    title: string;
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>;
  npcsRoster: FreeRoamNpcSummary[];
  districtTitle: string;
}

const OUTFIT_ROTATION: readonly OutfitId[] = [
  'antakya_velvet',
  'kunefe_amber',
  'harbiye_emerald',
  'holiday_knit',
  'royal_gold',
  'street_track',
  'iskenderun_navy',
  'asi_sunset',
  'amanos_carbon',
  'winter_parka',
  'snow_crystal',
  'midnight_neon',
];

function lerpAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function resolveAntakyaDistrictTitle(pos: THREE.Vector3): string {
  if (pos.x >= -330 && pos.x <= -260 && pos.z >= -184 && pos.z <= -116) {
    return 'PrimeMall Antakya AVM';
  }
  if (pos.x >= 238 && pos.x <= 306 && pos.z >= -290 && pos.z <= -222) {
    return 'Palladium AVM Antakya';
  }
  if (pos.x >= 16 && pos.x <= 104 && pos.z >= -196 && pos.z <= -166) {
    return 'Gündüz Caddesi · BİM · ŞOK · A101';
  }
  if (Math.abs(pos.z - TRAM_CORRIDOR_Z) <= 13) {
    return 'Gündüz Caddesi Ekspres Tramvay Hattı';
  }
  if (pos.z > 420) return 'Harbiye Şelale & Dürüm Alanı';
  if (pos.z < -560) return 'Kuzey Bulvarı & Ulu Camii';
  if (pos.x >= 8 && pos.x <= 104 && pos.z >= 66 && pos.z <= 173) {
    return 'Taş Su Kaynağı & Şehir Parkı';
  }
  if (pos.x > 290 && pos.z < -170) return 'St. Pierre Dağ Etekleri';
  if (pos.x < -140 && pos.z < -170) return 'Cumhuriyet Meydanı & Meclis';
  if (pos.x < -125 && pos.z >= -40) return 'Tarihi Antakya Evleri';
  if (pos.x > -115 && pos.x < -25) return 'Asi Nehri & Kordon Yolu';
  if (pos.x > 110 && pos.z > 40) return 'Habib-i Neccar Mahallesi';
  return 'Tarihi Uzun Çarşı & Merkez';
}

function buildMiniCameraProp(): { group: THREE.Group; flashMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const bodyMat = makeMat(0x18181b, 0.35, 0.6);
  const lensMat = makeMat(0x38bdf8, 0.15, 0.85, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
  });
  const flashMat = makeMat(0xffffff, 0.1, 0.0, {
    emissive: 0xfef9c3,
    emissiveIntensity: 3.5,
    transparent: true,
    opacity: 0.9,
  });

  const body = new THREE.Mesh(SHARED_GEO.roundedBox, bodyMat);
  body.scale.set(0.14, 0.09, 0.07);
  group.add(body);

  const lens = new THREE.Mesh(SHARED_GEO.cylinder, lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.scale.set(0.036, 0.055, 0.036);
  lens.position.set(0, 0, -0.045);
  group.add(lens);

  const flashMesh = new THREE.Mesh(SHARED_GEO.sphere, flashMat);
  flashMesh.scale.setScalar(0.11);
  flashMesh.position.set(0.03, 0.04, -0.07);
  flashMesh.visible = false;
  group.add(flashMesh);

  group.visible = false;
  return { group, flashMesh };
}

interface CityTrafficAgent {
  rig: EmergencyVehicleRig;
  waypoints: THREE.Vector3[];
  waypointIdx: number;
  speed: number;
  pos: THREE.Vector3;
  yaw: number;
  label?: string;
  stopsAtBusStops?: boolean;
  dwellTimer?: number;
  lastStopId?: string | null;
}

export interface DrivableVehicleAgent extends DrivableVehicleCandidate {
  rig: EmergencyVehicleRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  steerAngle: number;
  isReversing: boolean;
  isDriven: boolean;
}

export class AntakyaLivingWorld {
  public readonly root = new THREE.Group();
  public readonly showcaseVignetteGroup = new THREE.Group();
  public readonly colliders: WorldAabb[] = [];
  public readonly landmarks: FreeRoamLandmarkSpot[] = [];
  public readonly warpLocations: FreeRoamWarpLocation[] = [];
  public readonly warpSpotsMeta: FreeRoamWarpSpot[] = [];
  public readonly showcaseShots: Array<{
    title: string;
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }> = [];

  public readonly mapBounds = {
    minX: -940,
    maxX: 940,
    minZ: -1020,
    maxZ: 940,
  };

  private readonly textures: ProceduralTexturePack;
  private readonly cafeSeatsWorld: Array<{ pos: THREE.Vector3; yaw: number; cafeName: string }> =
    [];
  private readonly homeAnchors: Array<{ pos: THREE.Vector3; yaw: number }> = [];
  private readonly workAnchors: Array<{ pos: THREE.Vector3; yaw: number; label: string }> =
    [];
  private readonly npcs: NpcAgent[] = [];
  private readonly npcOutfitById = new Map<CharacterId, OutfitId>();
  private readonly trafficAgents: CityTrafficAgent[] = [];
  private readonly parkedCityRigs: AnimatedVehicleRig[] = [];
  private readonly parkedEmergencyRigs: EmergencyVehicleRig[] = [];
  private readonly drivableCars: DrivableVehicleAgent[] = [];
  private readonly footPatrols: FootPatrolOfficer[] = [];
  private readonly shoppers: ShopperAgent[] = [];
  private readonly busStops: BusStopBuilt[] = [];
  private readonly trams: TramTrainRig[] = [];
  private readonly staticGlbNpcSlots: Array<{
    ctrl: ExternalCharacterController;
    state: 'idle' | 'talk';
    worldPos: THREE.Vector3;
    slot: THREE.Object3D;
    accumDt: number;
  }> = [];
  private readonly flowingWaterMeshes: THREE.Mesh[] = [];
  private readonly playgroundSwings: THREE.Object3D[] = [];
  private readonly playgroundSeesaws: THREE.Object3D[] = [];
  private readonly staticCells = new Map<
    string,
    { group: THREE.Group; centerX: number; centerZ: number; range: number }
  >();
  private readonly colliderGrid = new Map<string, WorldAabb[]>();
  private readonly _colliderSeen = new Set<WorldAabb>();
  private readonly _lodAccumMap = new Map<object, number>();
  private lodFrameCounter = 0;
  private cachedNpcsRoster: FreeRoamNpcSummary[] = [];
  private lastRosterSyncSec = -1;
  private simClockSec = 0;
  private playerExpressTram: {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    lastX: number;
  } | null = null;
  private readonly customExclusions: Array<[number, number, number, number]> = [];
  private readonly stylizedTreeSlots: THREE.Group[] = [];
  private readonly stylizedLanternSlots: THREE.Group[] = [];
  private readonly routineBreakdown: Record<NpcRoutineState, number> = {
    home: 0,
    work: 0,
    cafe: 0,
    stroll: 0,
    photo: 0,
  };
  private dayCycleTime = 0.22; // Late morning lively city routines
  private readonly dayCycleDurationSeconds = 110;
  private sirenPhase = 0;
  private controlledNpcId: CharacterId | null = null;
  private activeDialogue: {
    playerId: CharacterId;
    partnerId: CharacterId;
    speakerRole: 'player' | 'npc';
    talkPhase: number;
  } | null = null;
  private titleVignetteNpcs: NpcAgent[] = [];
  private riverMat: THREE.MeshStandardMaterial | null = null;
  private weatherSurfaces: {
    terrainMat?: THREE.MeshStandardMaterial;
    parkGrassMat?: THREE.MeshStandardMaterial;
    plazaMat?: THREE.MeshStandardMaterial;
    asphaltMat?: THREE.MeshStandardMaterial;
    intersectionMat?: THREE.MeshStandardMaterial;
    stoneRoadMat?: THREE.MeshStandardMaterial;
    roofMat?: THREE.MeshStandardMaterial;
    hillMat?: THREE.MeshStandardMaterial;
    canopyMat?: THREE.MeshStandardMaterial;
    canopyTopMat?: THREE.MeshStandardMaterial;
    snowOverlayMat?: THREE.MeshStandardMaterial;
    snowOverlays: THREE.Mesh[];
  } = { snowOverlays: [] };
  private readonly _rayTarget = new THREE.Vector3();
  private readonly _weatherColorA = new THREE.Color();
  private readonly _weatherColorB = new THREE.Color();
  private readonly _carTempPos = new THREE.Vector3();
  private lastWeatherSnow = -1;
  private lastWeatherWet = -1;
  private fullWorldBuilt = false;
  private activeDrivenCar: DrivableVehicleAgent | null = null;
  private pendingWorldGlbTemplates: Parameters<AntakyaLivingWorld['applyWorldGlbTemplates']>[0] | null = null;
  private pendingNeighborhoodPack: LoadedNeighborhoodPack | null = null;
  private activeNeighborhoodPack: LoadedNeighborhoodPack | null = null;
  private neighborhoodBatches: SpatialInstancedBatch[] = [];
  private neighborhoodBlockSpecs: CityBlockSpec[] = [];
  private readonly legacyProceduralObjects: THREE.Object3D[] = [];
  private readonly legacyProceduralColliders = new Set<WorldAabb>();
  private readonly neighborhoodColliders: WorldAabb[] = [];
  private readonly ownedNeighborhoodTextures: THREE.Texture[] = [];
  private hatayCrowdNpcs: Array<{
    group: THREE.Group;
    ctrl: ExternalCharacterController;
    ax: number;
    az: number;
    bx: number;
    bz: number;
    toB: boolean;
    speed: number;
    pauseTimer: number;
    pauseState: 'idle' | 'talk';
    midPauseCooldown: number;
    pauseCount: number;
    avoidSign: 1 | -1;
    stuckTimer: number;
  }> = [];
  private hatayCrowdSpawned = false;
  private legacyAtaturkMonument: THREE.Object3D | null = null;
  private antakyaExtrasApplied = false;
  private readonly antakyaExtraObjects: THREE.Object3D[] = [];
  private readonly antakyaExtraColliders: WorldAabb[] = [];
  private readonly antakyaTrafficOfficers: Array<{
    group: THREE.Group;
    ctrl: ExternalCharacterController;
    state: 'wave' | 'idle' | 'talk';
    phase: number;
  }> = [];
  private readonly yunusPassengers: Array<{
    mesh: THREE.Object3D;
    phase: number;
  }> = [];
  private readonly yunusVehicleVisuals: Array<{
    visual: AntakyaVehicleVisual;
    agent?: CityTrafficAgent;
    phase: number;
  }> = [];
  private readonly _tmpLookTarget = new THREE.Vector3();
  private readonly lastFocusPos = new THREE.Vector3(0, 0, -40);
  private policeCheckpoints: PoliceCheckpointSystem | null = null;
  private roadWritings: BuiltRoadWritings | null = null;
  private readonly asayisPatrolAgents: Array<{
    group: THREE.Group;
    ctrl: ExternalCharacterController;
    waypoints: THREE.Vector3[];
    waypointIdx: number;
    pos: THREE.Vector3;
    yaw: number;
    speed: number;
    label: string;
    avoidSign: 1 | -1;
    stuckTimer: number;
  }> = [];
  private asayisPatrolsSpawned = false;
  private lastNeighborhoodFocusX = 0;
  private lastNeighborhoodFocusZ = -40;
  private worldGlbBatchToken = 0;
  private disposed = false;

  constructor(textures: ProceduralTexturePack) {
    this.textures = textures;
    this.buildTitleShowcaseVignette(textures);
    void this.hydrateTitleVignetteGlbModels(textures);
    this.root.visible = false;
    this.showcaseVignetteGroup.visible = true;
  }

  public isFullWorldBuilt(): boolean {
    return this.fullWorldBuilt;
  }

  public ensureFullWorldBuilt(): void {
    if (this.fullWorldBuilt || this.disposed) return;
    this.fullWorldBuilt = true;
    this.buildTwoKmCity(this.textures);
    this.indexStaticColliders();
    this.ensureParkedCarWallClearances();
    this.buildCityTraffic(this.textures);
    this.buildAllRosterNpcs(this.textures);
    if (this.pendingWorldGlbTemplates) {
      this.applyWorldGlbTemplates(this.pendingWorldGlbTemplates);
    }
    if (this.pendingNeighborhoodPack) {
      this.applyNeighborhoodPack(this.pendingNeighborhoodPack);
    }
    void this.hydrateCharacterGlbModels(this.textures);
  }

  private markLegacyBuilding(obj: THREE.Object3D, colliderStartIdx?: number): void {
    this.legacyProceduralObjects.push(obj);
    if (colliderStartIdx !== undefined) {
      for (let i = colliderStartIdx; i < this.colliders.length; i++) {
        this.legacyProceduralColliders.add(this.colliders[i]);
      }
    }
  }

  private addToStaticCell(
    obj: THREE.Object3D,
    x: number,
    z: number,
    range = 235,
  ): void {
    const cellSize = 160;
    const gx = Math.floor(x / cellSize);
    const gz = Math.floor(z / cellSize);
    const key = `${gx}:${gz}:${range}`;
    let cell = this.staticCells.get(key);
    if (!cell) {
      const group = new THREE.Group();
      this.root.add(group);
      cell = {
        group,
        centerX: (gx + 0.5) * cellSize,
        centerZ: (gz + 0.5) * cellSize,
        range,
      };
      this.staticCells.set(key, cell);
    }
    cell.group.add(obj);
  }

  private indexStaticColliders(): void {
    this.colliderGrid.clear();
    for (const box of this.colliders) {
      const keys = getColliderGridKeys(box.minX, box.maxX, box.minZ, box.maxZ, 64);
      for (const key of keys) {
        let bucket = this.colliderGrid.get(key);
        if (!bucket) {
          bucket = [];
          this.colliderGrid.set(key, bucket);
        }
        bucket.push(box);
      }
    }
  }

  private updateStaticCellVisibility(focusPos: THREE.Vector3): void {
    this.lastNeighborhoodFocusX = focusPos.x;
    this.lastNeighborhoodFocusZ = focusPos.z;
    for (const cell of this.staticCells.values()) {
      const shouldShow = isSpatialCellVisible(
        cell.centerX,
        cell.centerZ,
        focusPos.x,
        focusPos.z,
        cell.range,
      );
      if (cell.group.visible !== shouldShow) {
        cell.group.visible = shouldShow;
      }
    }
    for (let i = 0; i < this.neighborhoodBatches.length; i++) {
      const batch = this.neighborhoodBatches[i];
      const shouldShow = isSpatialCellVisible(
        batch.centerX,
        batch.centerZ,
        focusPos.x,
        focusPos.z,
        265,
      );
      if (batch.group.visible !== shouldShow) {
        batch.group.visible = shouldShow;
      }
    }
  }

  private buildTwoKmCity(textures: ProceduralTexturePack): void {
    const terrainMat = getTexMat(
      textures,
      'antakya_2km_terrain',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.terrainGroundTex,
          normalMap: textures.terrainGroundNormal,
          normalScale: new THREE.Vector2(0.5, 0.5),
          color: 0xe6d7be,
          roughness: 0.94,
          metalness: 0.02,
        }),
    );
    const parkGrassMat = getTexMat(
      textures,
      'antakya_2km_park_grass_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.parkGrassTex,
          color: 0xdff7d4,
          roughness: 0.86,
          metalness: 0.02,
        }),
    );
    const asphaltMat = getTexMat(
      textures,
      'antakya_2km_asphalt',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.boulevardAsphaltTex,
          color: 0x5c636e,
          roughness: 0.84,
          metalness: 0.04,
          envMapIntensity: 0.14,
        }),
    );
    const intersectionMat = getTexMat(
      textures,
      'antakya_2km_intersection_asphalt',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.intersectionAsphaltTex,
          color: 0x5c636e,
          roughness: 0.84,
          metalness: 0.04,
          envMapIntensity: 0.14,
        }),
    );
    const crosswalkMat = getTexMat(
      textures,
      'antakya_2km_crosswalk',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.crosswalkTex,
          color: 0xffffff,
          roughness: 0.82,
          metalness: 0.0,
          envMapIntensity: 0.12,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
    );
    const stoneRoadMat = getTexMat(
      textures,
      'antakya_2km_stone_road',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.stoneRoadTex,
          color: 0xd2c3ab,
          roughness: 0.86,
          metalness: 0.0,
          envMapIntensity: 0.1,
        }),
    );
    const plazaMat = getTexMat(
      textures,
      'antakya_2km_plaza',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.sidewalkTex,
          normalMap: textures.sidewalkNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: textures.sidewalkRough,
          color: 0xe3d5be,
          roughness: 0.86,
          metalness: 0.0,
          envMapIntensity: 0.12,
        }),
    );
    this.riverMat = getTexMat(
      textures,
      'antakya_2km_asi_river',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.seaWaterTex,
          bumpMap: textures.seaWaterBump,
          bumpScale: 0.08,
          color: 0x268ca3,
          roughness: 0.14,
          metalness: 0.36,
        }),
    );
    const embankmentMat = getTexMat(
      textures,
      'antakya_2km_embankment_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.habibiStoneTex,
          normalMap: textures.stoneWallNormal,
          normalScale: new THREE.Vector2(0.45, 0.45),
          color: 0xead4b2,
          roughness: 0.68,
          metalness: 0.02,
        }),
    );
    const hillMat = makeMat(0x7c9866, 0.88, 0.02);
    const hillSnowMat = getTexMat(
      textures,
      'antakya_2km_snow',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.snowTex,
          normalMap: textures.snowNormal,
          normalScale: new THREE.Vector2(0.45, 0.45),
          color: 0xdbe6f2,
          roughness: 0.72,
          metalness: 0.02,
          envMapIntensity: 0.38,
        }),
    );
    const snowOverlayMat = new THREE.MeshStandardMaterial({
      map: textures.snowTex,
      normalMap: textures.snowNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      color: 0xe6eff8,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.06,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.weatherSurfaces.terrainMat = terrainMat;
    this.weatherSurfaces.parkGrassMat = parkGrassMat;
    this.weatherSurfaces.plazaMat = plazaMat;
    this.weatherSurfaces.asphaltMat = asphaltMat;
    this.weatherSurfaces.intersectionMat = intersectionMat;
    this.weatherSurfaces.stoneRoadMat = stoneRoadMat;
    this.weatherSurfaces.hillMat = hillMat;
    this.weatherSurfaces.snowOverlayMat = snowOverlayMat;

    const makeTiledGroundGeo = (w: number, d: number, tileU: number, tileV: number): THREE.PlaneGeometry => {
      const geo = new THREE.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * tileU, uv.getY(i) * tileV);
      }
      uv.needsUpdate = true;
      return geo;
    };

    // 1. Continuous 2.3 KM x 2.3 KM Antakya Valley Base (sits cleanly below roads & water — zero z-fighting!)
    const ground = new THREE.Mesh(makeTiledGroundGeo(2300, 2300, 3, 3), terrainMat);
    ground.position.set(0, -0.14, -40);
    ground.receiveShadow = true;
    this.root.add(ground);

    // Seasonal ground snow blanket overlays flanking Asi River (west & east Antakya, keeps river blue)
    for (const [ox, ow] of [
      [-628, 1044],
      [560, 1262],
    ] as Array<[number, number]>) {
      const snowOverlay = new THREE.Mesh(makeTiledGroundGeo(ow, 2260, ow / 34, 65), snowOverlayMat);
      snowOverlay.position.set(ox, 0.062, -40);
      snowOverlay.visible = false;
      snowOverlay.receiveShadow = true;
      this.root.add(snowOverlay);
      this.weatherSurfaces.snowOverlays.push(snowOverlay);
    }

    // 2. Asi Nehri (2.1 KM North-South river channel at x = -88) + Bridge-aware Stepped Seawalls
    const river = new THREE.Mesh(makeTiledGroundGeo(34, 2150, 1, 22), this.riverMat);
    river.position.set(-88, -0.1, -40);
    river.receiveShadow = true;
    this.root.add(river);

    // Bridge-aware Green Promenade Lawns along West & East Asi Riverbanks (never overlapping bridge approaches)
    const riverBankSegments: Array<[number, number]> = [
      [-819, 222],
      [-520, 344],
      [-200, 264],
      [60, 224],
      [400, 424],
      [739, 222],
    ];
    for (const [segZ, segLen] of riverBankSegments) {
      for (const [gx, sx] of [
        [-118.5, 16],
        [-64.5, 8.5],
      ] as Array<[number, number]>) {
        const lawn = new THREE.Mesh(
          makeTiledGroundGeo(sx, segLen, Math.max(1, sx / 16), Math.max(1, segLen / 20)),
          parkGrassMat,
        );
        lawn.position.set(gx, 0.048, segZ);
        lawn.receiveShadow = true;
        this.addToStaticCell(lawn, gx, segZ, 380);
      }
    }
    // Harbiye Waterfall Park Lawn (strictly inside Harbiye block [117..208] x [630..735])
    const harbiyeLawn = new THREE.Mesh(
      makeTiledGroundGeo(86, 98, 4, 4),
      parkGrassMat,
    );
    harbiyeLawn.position.set(162, 0.052, 682);
    harbiyeLawn.receiveShadow = true;
    this.addToStaticCell(harbiyeLawn, 162, 682, 310);

    // Bridge-aware river seawalls & railings (5 arched bridges sit at z = [-700, -340, -60, 180, 620])
    for (const bx of [-106, -70]) {
      for (const [segZ, segLen] of riverBankSegments) {
        const bank = new THREE.Mesh(SHARED_GEO.box, embankmentMat);
        bank.scale.set(2.8, 0.72, segLen);
        bank.position.set(bx, 0.24, segZ);
        this.addToStaticCell(bank, bx, segZ, 380);

        const railTop = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x334155));
        railTop.scale.set(0.18, 0.16, segLen);
        railTop.position.set(bx + (bx > -88 ? 0.8 : -0.8), 1.02, segZ);
        this.addToStaticCell(railTop, bx, segZ, 380);
      }
    }

    // 3. Zero-Overlap 2 KM City Street Grid (West Antakya + East Antakya)
    // All N-S road segments, E-W road segments, and intersection pads sit edge-to-edge at y = 0.00!
    const nsAvenues: Array<{ x: number; w: number }> = [
      { x: -465, w: 13 },
      { x: -355, w: 13 },
      { x: -235, w: 14 },
      { x: -135, w: 12 },
      { x: -54, w: 12 },
      { x: 0, w: 15.5 },
      { x: 110, w: 13 },
      { x: 215, w: 14 },
      { x: 330, w: 13 },
      { x: 445, w: 13 },
    ];
    const ewStreets: Array<{ z: number; w: number; hasBridge: boolean }> = [
      { z: -790, w: 12, hasBridge: false },
      { z: -700, w: 14, hasBridge: true },
      { z: -570, w: 12, hasBridge: false },
      { z: -455, w: 12, hasBridge: false },
      { z: -340, w: 14, hasBridge: true },
      { z: -200, w: 12, hasBridge: false },
      { z: -60, w: 14, hasBridge: true },
      { z: 60, w: 12, hasBridge: false },
      { z: 180, w: 14, hasBridge: true },
      { z: 325, w: 12, hasBridge: false },
      { z: 470, w: 12, hasBridge: false },
      { z: 620, w: 14, hasBridge: true },
      { z: 745, w: 12, hasBridge: false },
    ];

    const addRoadSegment = (
      cx: number,
      cz: number,
      width: number,
      length: number,
      isEastWest: boolean,
    ) => {
      if (length < 1.5) return;
      const repeatV = length / (18 * 12);
      const road = new THREE.Mesh(
        makeTiledGroundGeo(width, length, 1, repeatV),
        asphaltMat,
      );
      if (isEastWest) road.rotation.y = Math.PI / 2;
      road.position.set(cx, 0.0, cz);
      road.receiveShadow = true;
      this.addToStaticCell(road, cx, cz, 320);
    };

    // North-South Avenue Segments sliced cleanly between East-West street edges
    const zMinWorld = -885;
    const zMaxWorld = 835;
    for (const ns of nsAvenues) {
      let cursorZ = zMinWorld;
      for (const ew of ewStreets) {
        const edgeStart = ew.z - ew.w * 0.5;
        const segLen = edgeStart - cursorZ;
        addRoadSegment(ns.x, cursorZ + segLen * 0.5, ns.w, segLen, false);
        cursorZ = ew.z + ew.w * 0.5;
      }
      const tailLen = zMaxWorld - cursorZ;
      addRoadSegment(ns.x, cursorZ + tailLen * 0.5, ns.w, tailLen, false);
    }

    // East-West Street Segments sliced cleanly between North-South avenue edges & river channel
    const westNs = nsAvenues.filter((a) => a.x < -100);
    const eastNs = nsAvenues.filter((a) => a.x > -70);
    for (const ew of ewStreets) {
      // West Antakya spans (-535 .. -129)
      let cursorX = -535;
      for (const ns of westNs) {
        const edgeX = ns.x - ns.w * 0.5;
        const segLen = edgeX - cursorX;
        addRoadSegment(cursorX + segLen * 0.5, ew.z, ew.w, segLen, true);
        cursorX = ns.x + ns.w * 0.5;
      }
      // West bridge connector (-129 .. -116) on bridge streets
      if (ew.hasBridge) {
        const connLen = -116 - cursorX;
        addRoadSegment(cursorX + connLen * 0.5, ew.z, ew.w, connLen, true);
      }

      // East Antakya spans (-60 .. +525)
      let eastCursor = ew.hasBridge ? -60 : eastNs[0].x + eastNs[0].w * 0.5;
      const startIdx = ew.hasBridge ? 0 : 1;
      for (let i = startIdx; i < eastNs.length; i++) {
        const ns = eastNs[i];
        const edgeX = ns.x - ns.w * 0.5;
        const segLen = edgeX - eastCursor;
        addRoadSegment(eastCursor + segLen * 0.5, ew.z, ew.w, segLen, true);
        eastCursor = ns.x + ns.w * 0.5;
      }
      const eastTail = 525 - eastCursor;
      addRoadSegment(eastCursor + eastTail * 0.5, ew.z, ew.w, eastTail, true);
    }

    // Intersection Asphalt Tiles (exact edge-to-edge match with zero overlap!)
    for (const ns of nsAvenues) {
      for (const ew of ewStreets) {
        const tile = new THREE.Mesh(
          makeTiledGroundGeo(ns.w, ew.w, 1, 1),
          intersectionMat,
        );
        tile.position.set(ns.x, 0.0, ew.z);
        tile.receiveShadow = true;
        this.addToStaticCell(tile, ns.x, ew.z, 290);
      }
    }

    // Zebra Crosswalks at Major Boulevards (with polygonOffset — zero shimmer)
    const majorEwZ = [-700, -340, -60, 180, 620];
    const majorNsX = [-355, -235, -135, -54, 0, 110, 215, 330];
    for (const ez of majorEwZ) {
      for (const ix of majorNsX) {
        for (const dz of [-9.5, 9.5]) {
          const cw = new THREE.Mesh(SHARED_GEO.plane, crosswalkMat);
          cw.rotation.x = -Math.PI / 2;
          cw.scale.set(11.5, 3.4, 1);
          cw.position.set(ix, 0.025, ez + dz);
          this.addToStaticCell(cw, ix, ez + dz, 270);
        }
        for (const dx of [-9.5, 9.5]) {
          const cw = new THREE.Mesh(SHARED_GEO.plane, crosswalkMat);
          cw.rotation.x = -Math.PI / 2;
          cw.rotation.z = Math.PI / 2;
          cw.scale.set(11.5, 3.4, 1);
          cw.position.set(ix + dx, 0.025, ez);
          this.addToStaticCell(cw, ix + dx, ez, 270);
        }
      }
    }

    // Crisp municipal asphalt road stencil writings (6 ŞUBAT 2023, HATAY YENİDEN DOĞUYOR, etc.)
    this.roadWritings = buildAntakyaRoadWritings(16);
    this.root.add(this.roadWritings.group);

    // City Block Sidewalk & Plaza Pads (Instanced across EVERY West & East block, zero overlap with roads!)
    const blockSpecs: Array<{
      cx: number;
      cz: number;
      w: number;
      d: number;
      isPark: boolean;
    }> = [];
    const xCols: Array<[number, number]> = [
      [-530, -471.5],
      [-458.5, -361.5],
      [-348.5, -242.0],
      [-228.0, -141.0],
      [-48.0, -7.75],
      [7.75, 103.5],
      [116.5, 208.0],
      [222.0, 323.5],
      [336.5, 438.5],
      [451.5, 520.0],
    ];
    const zRows: Array<[number, number]> = [];
    {
      let zCur = -880;
      for (const ew of ewStreets) {
        zRows.push([zCur, ew.z - ew.w * 0.5]);
        zCur = ew.z + ew.w * 0.5;
      }
      zRows.push([zCur, 830]);
    }
    xCols.forEach(([x0, x1], xi) => {
      zRows.forEach(([z0, z1], zi) => {
        const w = x1 - x0;
        const d = z1 - z0;
        if (w < 16 || d < 24) return;
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        // Outer East/West foothill strips (except St. Pierre cliff plaza) stay natural green foothills with zero mountain-embedded buildings
        const isOuterFoothill = xi === 0 || xi === xCols.length - 1;
        const isCommerceBlock =
          (cx > -355 && cx < -240 && cz > -196 && cz < -60) ||
          (cx > 220 && cx < 328 && cz > -335 && cz < -200) ||
          (cx > 5 && cx < 110 && cz > -196 && cz < -60);
        const isFeaturedPark =
          (xi === 5 && zi === 8) || // Merkez Taş Su Kaynağı & Oyun Parkı Bloğu [7.75..103.5] x [66..173]
          (xi === 3 && zi === 7); // Batı Asi Kordonu Parkı & Çardaklar [-228..-141] x [-53..54]
        const isPark =
          !isCommerceBlock &&
          (isOuterFoothill ||
            isFeaturedPark ||
            ((xi + zi * 3) % 9 === 2 &&
              w > 60 &&
              Math.abs(cz + 60) > 70 &&
              Math.abs(cz + 340) > 70 &&
              Math.abs(cz - 180) > 70));
        blockSpecs.push({ cx, cz, w, d, isPark });
      });
    });
    this.neighborhoodBlockSpecs = blockSpecs;

    const sidewalkUnitGeo = makeTiledGroundGeo(1, 1, 5, 5);
    const blockSidewalkInst = new THREE.InstancedMesh(
      sidewalkUnitGeo,
      plazaMat,
      blockSpecs.length,
    );
    blockSidewalkInst.receiveShadow = true;
    const blockDummy = new THREE.Object3D();
    const parkBlocks: typeof blockSpecs = [];
    blockSpecs.forEach((b, idx) => {
      blockDummy.position.set(b.cx, 0.036, b.cz);
      blockDummy.scale.set(b.w, 1, b.d);
      blockDummy.updateMatrix();
      blockSidewalkInst.setMatrixAt(idx, blockDummy.matrix);
      if (b.isPark) parkBlocks.push(b);
    });
    this.root.add(blockSidewalkInst);

    if (parkBlocks.length > 0) {
      const parkInst = new THREE.InstancedMesh(
        makeTiledGroundGeo(1, 1, 3, 3),
        parkGrassMat,
        parkBlocks.length,
      );
      parkInst.receiveShadow = true;
      parkBlocks.forEach((pb, idx) => {
        blockDummy.position.set(pb.cx, 0.052, pb.cz);
        blockDummy.scale.set(Math.max(10, pb.w - 10), 1, Math.max(10, pb.d - 10));
        blockDummy.updateMatrix();
        parkInst.setMatrixAt(idx, blockDummy.matrix);
      });
      this.root.add(parkInst);
    }

    // Historic Cobblestone Bazaar Lane right inside Uzun Çarşı block (strictly between cross-streets)
    const carsiLane = new THREE.Mesh(makeTiledGroundGeo(11, 90, 1, 5), stoneRoadMat);
    carsiLane.position.set(18, 0.048, 0);
    carsiLane.receiveShadow = true;
    this.addToStaticCell(carsiLane, 18, 0, 290);

    // 4. Five Full Arched Stone Bridges across the Asi River (connecting East & West Antakya)
    for (const bz of [620, 180, -60, -340, -700]) {
      const archBridge = buildFullAsiArchBridge(textures);
      archBridge.position.set(-88, -0.35, bz);
      this.addToStaticCell(archBridge, -88, bz, 320);
    }

    // 5. Landmark Historic Monuments, Civic Institutions, Shopfronts & Living Plazas

    // A) Tarihi Uzun Çarşı Kemeri & Esnaf Atölyeleri (Block-aligned inside Uzun Çarşı Plaza)
    const cStartA = this.colliders.length;
    const carsiArch = buildMonumentModel('uzun_carsi', textures);
    carsiArch.position.set(0, 0, -96);
    this.addToStaticCell(carsiArch, 0, -96, 310);
    this.colliders.push({ minX: -9.8, maxX: -7.9, minZ: -97.4, maxZ: -94.6 });
    this.colliders.push({ minX: 7.9, maxX: 9.8, minZ: -97.4, maxZ: -94.6 });
    this.customExclusions.push([-12, 12, -104, -88]);
    this.markLegacyBuilding(carsiArch, cStartA);

    const cStartW = this.colliders.length;
    const centralWorkshop = buildArtisanWorkshop(textures);
    centralWorkshop.position.set(28, 0, -30);
    centralWorkshop.rotation.y = -Math.PI / 2;
    this.addToStaticCell(centralWorkshop, 28, -30, 290);
    this.colliders.push({ minX: 23.8, maxX: 33.2, minZ: -36.5, maxZ: -23.5 });
    this.customExclusions.push([18, 38, -42, -18]);
    this.markLegacyBuilding(centralWorkshop, cStartW);
    this.workAnchors.push(
      { pos: new THREE.Vector3(22.2, 0, -32.5), yaw: Math.PI / 2, label: 'Uzun Çarşı künefe ocağında' },
      { pos: new THREE.Vector3(22.2, 0, -28.5), yaw: Math.PI / 2, label: 'Uzun Çarşı bakır tezgâhında' },
      { pos: new THREE.Vector3(22.2, 0, -25.0), yaw: Math.PI / 2, label: 'Uzun Çarşı baharat dükkânında' },
    );

    const cStartClk = this.colliders.length;
    const centralClock = buildStoneClockTower(textures);
    centralClock.position.set(17, 0, -44);
    this.addToStaticCell(centralClock, 17, -44, 300);
    this.colliders.push({ minX: 14.8, maxX: 19.2, minZ: -46.2, maxZ: -41.8 });
    this.markLegacyBuilding(centralClock, cStartClk);

    // B) Asi Kıyısı Çay & Kahve Bahçesi + 2 additional district cafés (cleanly inside blocks)
    const cafeSpecs: Array<{ pos: [number, number, number]; rotY: number; name: string }> = [
      { pos: [-34, 0, -34], rotY: Math.PI / 2, name: 'Asi Kafesi’nde' },
      { pos: [-210, 0, -310], rotY: Math.PI, name: 'Meclis Meydan Kafesi’nde' },
      { pos: [144, 0, 594], rotY: 0, name: 'Harbiye Yayla Kafesi’nde' },
    ];
    for (const cs of cafeSpecs) {
      const cStartCafe = this.colliders.length;
      const cafeBuilt = buildAntakyaCafePlaza(textures);
      cafeBuilt.group.position.set(...cs.pos);
      cafeBuilt.group.rotation.y = cs.rotY;
      this.addToStaticCell(cafeBuilt.group, cs.pos[0], cs.pos[2], 290);
      cafeBuilt.group.updateMatrixWorld(true);
      for (const slot of cafeBuilt.seats) {
        const worldPos = slot.seatLocalPos.clone().applyMatrix4(cafeBuilt.group.matrixWorld);
        this.cafeSeatsWorld.push({
          pos: worldPos,
          yaw: slot.seatYaw + cs.rotY,
          cafeName: cs.name,
        });
      }
      this.colliders.push({
        minX: cs.pos[0] - 5.2,
        maxX: cs.pos[0] + 5.2,
        minZ: cs.pos[2] - 4.4,
        maxZ: cs.pos[2] + 4.4,
      });
      this.customExclusions.push([cs.pos[0] - 8, cs.pos[0] + 8, cs.pos[2] - 8, cs.pos[2] + 8]);
      this.markLegacyBuilding(cafeBuilt.group, cStartCafe);
    }

    // C) Tarihi Antakya Evleri Mahallesi (West Quarter, strictly north & south of z=180 street)
    const cStartMH = this.colliders.length;
    const mainHouse = buildMonumentModel('antakya_evi', textures);
    mainHouse.position.set(-212, 0, 152);
    mainHouse.rotation.y = Math.PI;
    this.addToStaticCell(mainHouse, -212, 152, 310);
    this.colliders.push({ minX: -218, maxX: -206, minZ: 146, maxZ: 158 });
    this.markLegacyBuilding(mainHouse, cStartMH);
    this.homeAnchors.push(
      { pos: new THREE.Vector3(-204.5, 0, 150), yaw: -Math.PI / 2 },
      { pos: new THREE.Vector3(-204.5, 0, 154), yaw: -Math.PI / 2 },
    );

    const extraHouseCoords: Array<[number, number, number]> = [
      [-262, 152, 0],
      [-212, 208, Math.PI],
      [-262, 208, 0],
      [-212, 114, Math.PI],
      [-262, 114, 0],
      [-175, 212, Math.PI / 2],
    ];
    for (const [hx, hz, hry] of extraHouseCoords) {
      const cStartH = this.colliders.length;
      const house = buildMonumentModel('antakya_evi', textures);
      house.position.set(hx, 0, hz);
      house.rotation.y = hry;
      this.addToStaticCell(house, hx, hz, 300);
      this.colliders.push({ minX: hx - 5.2, maxX: hx + 5.2, minZ: hz - 5.6, maxZ: hz + 5.6 });
      this.markLegacyBuilding(house, cStartH);
      const frontOffset = hry === Math.PI ? 6.4 : hry === 0 ? -6.4 : 0;
      const sideOffset = hry === Math.PI / 2 ? -6.4 : 0;
      this.homeAnchors.push({
        pos: new THREE.Vector3(hx + frontOffset + sideOffset, 0, hz + (hry === Math.PI / 2 ? 0 : 1.5)),
        yaw: hry,
      });
    }

    // D) Tarihi Hatay Meclis Binası + Atatürk Anıtı + Hatay Büyükşehir Belediyesi + 6 Şubat Anıtı
    const cStartP = this.colliders.length;
    const parliament = buildMonumentModel('meclis_binasi', textures);
    parliament.position.set(-300, 0, -312);
    parliament.rotation.y = Math.PI;
    this.addToStaticCell(parliament, -300, -312, 320);
    this.colliders.push({ minX: -306, maxX: -294, minZ: -319, maxZ: -305 });
    this.markLegacyBuilding(parliament, cStartP);
    this.workAnchors.push(
      { pos: new THREE.Vector3(-291, 0, -314), yaw: -Math.PI / 2, label: 'Meclis Meydanı görevinde' },
      { pos: new THREE.Vector3(-291, 0, -309), yaw: -Math.PI / 2, label: 'Tarihi Meclis avlusunda çalışıyor' },
    );

    const ataturk = buildMonumentModel('ataturk_aniti', textures);
    ataturk.position.set(-260, 0, -314);
    ataturk.rotation.y = Math.PI;
    this.legacyAtaturkMonument = ataturk;
    this.addToStaticCell(ataturk, -260, -314, 310);
    this.colliders.push({ minX: -263, maxX: -257, minZ: -317, maxZ: -311 });

    // Hatay Kamu Kurum Binaları (Belediye, PTT, İtfaiye 110, 112 Acil Hastane, Polis 155, Jandarma 156)
    const civicPlacements: Array<{
      kind: HatayCivicKind;
      pos: [number, number, number];
      rotY: number;
      halfW: number;
      halfD: number;
      parked?: {
        vehicle: 'police' | 'jandarma' | 'ambulance' | 'fire_truck' | 'ptt_van';
        offset: [number, number];
        yaw: number;
      };
    }> = [
      {
        kind: 'belediye',
        pos: [-172, 0, -310],
        rotY: Math.PI,
        halfW: 9.2,
        halfD: 6.4,
      },
      {
        kind: 'ptt',
        pos: [-30, 0, -88],
        rotY: Math.PI / 2,
        halfW: 5.0,
        halfD: 6.4,
        parked: { vehicle: 'ptt_van', offset: [15.5, 0], yaw: 0 },
      },
      {
        kind: 'polis_karakol',
        pos: [32, 0, -88],
        rotY: -Math.PI / 2,
        halfW: 5.0,
        halfD: 6.4,
        parked: { vehicle: 'police', offset: [-15.4, 0], yaw: -0.1 },
      },
      {
        kind: 'jandarma',
        pos: [-264, 0, -88],
        rotY: Math.PI / 2,
        halfW: 5.0,
        halfD: 6.4,
        parked: { vehicle: 'jandarma', offset: [14, 0], yaw: 0 },
      },
      {
        kind: 'itfaiye',
        pos: [246, 0, -88],
        rotY: -Math.PI / 2,
        halfW: 5.6,
        halfD: 7.8,
        parked: { vehicle: 'fire_truck', offset: [-14, 0], yaw: Math.PI },
      },
      {
        kind: 'hastane',
        pos: [246, 0, -26],
        rotY: -Math.PI / 2,
        halfW: 5.4,
        halfD: 7.4,
        parked: { vehicle: 'ambulance', offset: [-14, 0], yaw: 0 },
      },
    ];
    for (const cp of civicPlacements) {
      const cStartCiv = this.colliders.length;
      const bld = buildHatayCivicLandmark(cp.kind, textures);
      bld.position.set(...cp.pos);
      bld.rotation.y = cp.rotY;
      this.addToStaticCell(bld, cp.pos[0], cp.pos[2], 310);
      this.colliders.push({
        minX: cp.pos[0] - cp.halfW,
        maxX: cp.pos[0] + cp.halfW,
        minZ: cp.pos[2] - cp.halfD,
        maxZ: cp.pos[2] + cp.halfD,
      });
      this.markLegacyBuilding(bld, cStartCiv);
      this.customExclusions.push([
        cp.pos[0] - cp.halfW - 7,
        cp.pos[0] + cp.halfW + 7,
        cp.pos[2] - cp.halfD - 7,
        cp.pos[2] + cp.halfD + 7,
      ]);
      // Procedural parked emergency rigs (including jandarma/ptt_van) removed;
      // authentic Drive emergency vehicles are mounted by applyAntakyaExtras().
    }

    // 6 Şubat Hatay Anıtı · 04:17 (Cumhuriyet Meydanı kuzey cephesi)
    const feb6Memorial = buildFeb6HatayMemorial(textures);
    feb6Memorial.position.set(-184, 0, -368);
    this.addToStaticCell(feb6Memorial, -184, -368, 310);
    this.colliders.push({ minX: -189, maxX: -179, minZ: -373, maxZ: -363 });
    this.customExclusions.push([-196, -172, -380, -356]);

    // Hatay & Hatayspor Süslü Bulvar Kemerleri & Pankartları
    const garlandArches: Array<{
      pos: [number, number, number];
      rotY: number;
      title: string;
      subtitle: string;
      bgHex: string;
      accentHex: string;
    }> = [
      {
        pos: [0, 0, -76],
        rotY: 0,
        title: 'MEDENİYETLER ŞEHRİ ANTAKYA',
        subtitle: 'HOŞ GELDİNİZ · HATAY 31',
        bgHex: '#7f1d1d',
        accentHex: '#fbbf24',
      },
      {
        pos: [0, 0, -155],
        rotY: 0,
        title: 'BORDO BEYAZ HATAYSPOR',
        subtitle: 'ŞEHRİN GURURU · ANTAKYA',
        bgHex: '#881337',
        accentHex: '#ffffff',
      },
      {
        pos: [0, 0, 22],
        rotY: 0,
        title: 'TARİHİ UZUN ÇARŞI & KORDON',
        subtitle: 'KÜNEFE · BAHARAT · DEFNE',
        bgHex: '#92400e',
        accentHex: '#fde047',
      },
      {
        pos: [-210, 0, -340],
        rotY: Math.PI / 2,
        title: 'CUMHURİYET MEYDANI · ANTAKYA',
        subtitle: 'HATAY BÜYÜKŞEHİR & MECLİS',
        bgHex: '#1e3a8a',
        accentHex: '#fbbf24',
      },
      {
        pos: [215, 0, 120],
        rotY: 0,
        title: 'HABİB-İ NECCAR & HARBİYE YOLU',
        subtitle: 'ANTAKYA TARİH ROTASI',
        bgHex: '#065f46',
        accentHex: '#a7f3d0',
      },
    ];
    for (const ga of garlandArches) {
      const arch = buildHatayStreetGarlandArch(
        textures,
        ga.title,
        ga.subtitle,
        ga.bgHex,
        ga.accentHex,
      );
      arch.position.set(...ga.pos);
      arch.rotation.y = ga.rotY;
      this.addToStaticCell(arch, ga.pos[0], ga.pos[2], 290);
      this.markLegacyBuilding(arch);
    }

    // Antakya Cadde & Çarşı Dükkanları (Giyimciler, Ayakkabıcılar, Kafeler, Künefe, Baharat, Kitabevi)
    const shopPlacements: Array<{
      pos: [number, number, number];
      rotY: number;
      spec: ShopKioskSpec;
    }> = [
      {
        pos: [-12.8, 0, -18],
        rotY: Math.PI / 2,
        spec: {
          kind: 'giyim',
          title: 'ANTAKYA GİYİM & MODA',
          subtitle: 'İPEK · KETEN · YÖRESEL',
          bgHex: '#881337',
          accentHex: '#fda4af',
        },
      },
      {
        pos: [-12.8, 0, -38],
        rotY: Math.PI / 2,
        spec: {
          kind: 'ayakkabi',
          title: 'UZUN ÇARŞI AYAKKABICISI',
          subtitle: 'EL YAPIMI DERİ & YEMENİ',
          bgHex: '#78350f',
          accentHex: '#fcd34d',
        },
      },
      {
        pos: [-12.8, 0, -114],
        rotY: Math.PI / 2,
        spec: {
          kind: 'kafe',
          title: 'AFFAN KAHVESİ · 1913',
          subtitle: 'HAYTALI · TÜRK KAHVESİ',
          bgHex: '#1e3a8a',
          accentHex: '#fde047',
        },
      },
      {
        pos: [-12.8, 0, -134],
        rotY: Math.PI / 2,
        spec: {
          kind: 'baharat',
          title: 'ANTAKYA BAHARAT & KEBAP',
          subtitle: 'ZAHTER · İSOT · NAR EKŞİSİ',
          bgHex: '#991b1b',
          accentHex: '#fde047',
        },
      },
      {
        pos: [-12.8, 0, 18],
        rotY: Math.PI / 2,
        spec: {
          kind: 'baharat',
          title: 'DEFNE SABUNU & ZEYTİN',
          subtitle: 'DOĞAL GAR SABUNU · HATAY',
          bgHex: '#14532d',
          accentHex: '#bef264',
        },
      },
      {
        pos: [-12.8, 0, 36],
        rotY: Math.PI / 2,
        spec: {
          kind: 'kitap',
          title: 'KİTABEVİ & ANTAKYA ANILARI',
          subtitle: 'HATAY TARİHİ · KÜLTÜR',
          bgHex: '#312e81',
          accentHex: '#c4b5fd',
        },
      },
      {
        pos: [12.8, 0, -18],
        rotY: -Math.PI / 2,
        spec: {
          kind: 'kafe',
          title: 'HATAY KÜNEFE SARAYI',
          subtitle: 'KÖZDE KÜNEFE · ANTEPFISTIĞI',
          bgHex: '#b45309',
          accentHex: '#fef08a',
        },
      },
      {
        pos: [12.8, 0, -114],
        rotY: -Math.PI / 2,
        spec: {
          kind: 'giyim',
          title: 'ASİ BUTİK & KUMAŞ',
          subtitle: 'ANTAKYA TREND GİYİM',
          bgHex: '#701a75',
          accentHex: '#f0abfc',
        },
      },
      {
        pos: [12.8, 0, -134],
        rotY: -Math.PI / 2,
        spec: {
          kind: 'ayakkabi',
          title: 'TARİHİ YEMENİ & AYAKKABI',
          subtitle: 'ANTAKYA KUNDURA ATÖLYESİ',
          bgHex: '#3f6212',
          accentHex: '#fef08a',
        },
      },
      {
        pos: [12.8, 0, 18],
        rotY: -Math.PI / 2,
        spec: {
          kind: 'kafe',
          title: 'HARBİYE DEFNE KAFE',
          subtitle: 'ASİ MANZARALI KAHVE',
          bgHex: '#065f46',
          accentHex: '#6ee7b7',
        },
      },
      {
        pos: [12.8, 0, 36],
        rotY: -Math.PI / 2,
        spec: {
          kind: 'giyim',
          title: 'BORDO BEYAZ SPOR GİYİM',
          subtitle: 'HATAYSPOR TARAFTAR STORE',
          bgHex: '#7f1d1d',
          accentHex: '#ffffff',
        },
      },
      {
        pos: [-225, 0, -294],
        rotY: Math.PI,
        spec: {
          kind: 'kitap',
          title: 'MECLİS KİTAP & KAFE',
          subtitle: 'CUMHURİYET MEYDANI · ANTAKYA',
          bgHex: '#1e293b',
          accentHex: '#fbbf24',
        },
      },
      {
        pos: [-248, 0, 145],
        rotY: 0,
        spec: {
          kind: 'baharat',
          title: 'KONAK BAHARAT & İPEK',
          subtitle: 'TARİHİ ANTAKYA EVLERİ',
          bgHex: '#9a3412',
          accentHex: '#fde047',
        },
      },
      {
        pos: [196, 0, 152],
        rotY: Math.PI,
        spec: {
          kind: 'ayakkabi',
          title: 'HABİB-İ NECCAR AYAKKABICI',
          subtitle: 'ÇARŞI USTA İŞÇİLİK',
          bgHex: '#4c1d95',
          accentHex: '#ddd6fe',
        },
      },
    ];
    const toWorldPoint = (
      ox: number,
      oz: number,
      rotY: number,
      lx: number,
      lz: number,
    ): THREE.Vector3 => {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      return new THREE.Vector3(ox + lx * c + lz * s, 0, oz - lx * s + lz * c);
    };

    const pushRotatedColliders = (
      ox: number,
      oz: number,
      rotY: number,
      localBoxes: readonly LocalAabb[],
    ) => {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      for (const b of localBoxes) {
        const wx = ox + b.cx * c + b.cz * s;
        const wz = oz - b.cx * s + b.cz * c;
        const whw = Math.abs(b.hw * c) + Math.abs(b.hd * s);
        const whd = Math.abs(b.hw * s) + Math.abs(b.hd * c);
        this.colliders.push({
          minX: wx - whw,
          maxX: wx + whw,
          minZ: wz - whd,
          maxZ: wz + whd,
        });
      }
    };

    const shopLocalColliders: LocalAabb[] = [
      { cx: 0, cz: -1.94, hw: 3.2, hd: 0.2 },
      { cx: -3.04, cz: 0, hw: 0.18, hd: 2.1 },
      { cx: 3.04, cz: 0, hw: 0.18, hd: 2.1 },
      { cx: -2.35, cz: 1.94, hw: 0.78, hd: 0.16 },
      { cx: 2.35, cz: 1.94, hw: 0.78, hd: 0.16 },
      { cx: -1.35, cz: -0.85, hw: 1.2, hd: 0.38 },
    ];
    shopPlacements.forEach((sp) => {
      const cStartShop = this.colliders.length;
      const kiosk = buildAntakyaShopKiosk(sp.spec, textures);
      kiosk.position.set(...sp.pos);
      kiosk.rotation.y = sp.rotY;
      this.addToStaticCell(kiosk, sp.pos[0], sp.pos[2], 280);
      pushRotatedColliders(sp.pos[0], sp.pos[2], sp.rotY, shopLocalColliders);
      this.markLegacyBuilding(kiosk, cStartShop);
      this.customExclusions.push([
        sp.pos[0] - 9.5,
        sp.pos[0] + 9.5,
        sp.pos[2] - 8.0,
        sp.pos[2] + 8.0,
      ]);
    });

    // D2) BİM, ŞOK ve A101 Zincir Marketleri (Gündüz Caddesi kuzeyinde yan yana açık yürüyüş girişli)
    this.customExclusions.push([16, 104, -194, -158]);
    CHAIN_SUPERMARKETS.forEach((mSpec) => {
      const cStartM = this.colliders.length;
      const mBuilt = buildChainSupermarket(mSpec, textures);
      mBuilt.group.position.set(mSpec.x, 0, mSpec.z);
      mBuilt.group.rotation.y = mSpec.rotY;
      this.addToStaticCell(mBuilt.group, mSpec.x, mSpec.z, 300);
      pushRotatedColliders(mSpec.x, mSpec.z, mSpec.rotY, mBuilt.localColliders);
      this.markLegacyBuilding(mBuilt.group, cStartM);
    });

    // D3) İki Büyük Alışveriş Merkezi: Batı'da PrimeMall Antakya AVM & Doğu'da Palladium AVM
    this.customExclusions.push([-346, -244, -193, -110]);
    this.customExclusions.push([223, 322, -328, -207]);
    SHOPPING_MALLS.forEach((mallSpec) => {
      const cStartMall = this.colliders.length;
      const mallBuilt = buildShoppingMall(mallSpec, textures);
      mallBuilt.group.position.set(mallSpec.x, 0, mallSpec.z);
      mallBuilt.group.rotation.y = mallSpec.rotY;
      this.addToStaticCell(mallBuilt.group, mallSpec.x, mallSpec.z, 330);
      pushRotatedColliders(mallSpec.x, mallSpec.z, mallSpec.rotY, mallBuilt.localColliders);
      this.markLegacyBuilding(mallBuilt.group, cStartMall);
    });

    // D4) Gündüz Caddesi Boyunca Ekspres Tramvay Hattı, Köprü, 5 İstasyon & 2 Çift Vagonlu Tramvay
    this.root.add(buildTramwayCorridor(textures));
    for (const station of TRAM_STATIONS) {
      const plat = buildTramStationPlatform(station, textures);
      plat.position.set(station.x, 0, station.z);
      this.addToStaticCell(plat, station.x, station.z, 300);
    }
    const tramSpecs: Array<{ startIdx: number; direction: 1 | -1; trackZ: number }> = [
      { startIdx: 1, direction: 1, trackZ: TRAM_CORRIDOR_Z + 2.2 },
      { startIdx: 3, direction: -1, trackZ: TRAM_CORRIDOR_Z - 2.2 },
    ];
    for (const ts of tramSpecs) {
      const built = buildHatayTramTrain(textures);
      const st = TRAM_STATIONS[ts.startIdx];
      built.group.position.set(st.x, 0.04, ts.trackZ);
      this.root.add(built.group);
      this.trams.push({
        group: built.group,
        wheels: built.wheels,
        direction: ts.direction,
        trackZ: ts.trackZ,
        x: st.x,
        stationIdx: ts.startIdx,
        dwellTimer: 0.9,
        speed: TRAM_CRUISE_SPEED,
      });
    }
    const shuttleBuilt = buildHatayTramTrain(textures);
    shuttleBuilt.group.visible = false;
    this.root.add(shuttleBuilt.group);
    this.playerExpressTram = {
      group: shuttleBuilt.group,
      wheels: shuttleBuilt.wheels,
      lastX: 0,
    };

    // D5) Şehir İçi Otobüs & Minibüs Durakları (Yolcu alma & bırakma noktaları)
    for (const bs of BUS_STOPS) {
      const shelter = buildBusStopShelter(bs, textures);
      shelter.group.position.set(bs.x, 0, bs.z);
      shelter.group.rotation.y = bs.rotY;
      this.addToStaticCell(shelter.group, bs.x, bs.z, 290);
      this.busStops.push(shelter);
      // Solid shelter collider so player & NPCs do not pass through bus stop glass/roof posts
      const isSideFacing = Math.abs(Math.sin(bs.rotY)) > 0.5;
      const hx = isSideFacing ? 1.15 : 2.35;
      const hz = isSideFacing ? 2.35 : 1.15;
      this.colliders.push({
        minX: bs.x - hx,
        maxX: bs.x + hx,
        minZ: bs.z - hz,
        maxZ: bs.z + hz,
      });
    }

    for (const fx of [-276, -212, -14, 14]) {
      const flag = buildTurkishFlagPole(textures, 6.2, 2.5);
      const fz = fx < -100 ? -324 : -78;
      flag.position.set(fx, 0, fz);
      this.addToStaticCell(flag, fx, fz, 280);
    }

    // E) Habib-i Neccar Camii (East Quarter block [222..323] x [66..173])
    const cStartHab = this.colliders.length;
    const habibi = buildMonumentModel('habibi_neccar', textures);
    habibi.position.set(244, 0, 152);
    this.addToStaticCell(habibi, 244, 152, 310);
    this.colliders.push({ minX: 238, maxX: 250, minZ: 146, maxZ: 158 });
    this.markLegacyBuilding(habibi, cStartHab);

    const cStartEW = this.colliders.length;
    const eastWorkshop = buildArtisanWorkshop(textures);
    eastWorkshop.position.set(184, 0, 154);
    eastWorkshop.rotation.y = Math.PI;
    this.addToStaticCell(eastWorkshop, 184, 154, 290);
    this.colliders.push({ minX: 179, maxX: 189, minZ: 149, maxZ: 159 });
    this.markLegacyBuilding(eastWorkshop, cStartEW);
    this.workAnchors.push({
      pos: new THREE.Vector3(189, 0, 154),
      yaw: -Math.PI / 2,
      label: 'Habib-i Neccar esnaf çarşısında',
    });

    // F) St. Pierre Kilisesi (East Foothills block [452..520] x [-333..-206])
    const cStartSP = this.colliders.length;
    const stPierre = buildMonumentModel('st_pierre', textures);
    stPierre.position.set(472, 0, -314);
    this.addToStaticCell(stPierre, 472, -314, 320);
    this.colliders.push({ minX: 465, maxX: 479, minZ: -321, maxZ: -307 });
    this.markLegacyBuilding(stPierre, cStartSP);

    // G) Harbiye Şelale & Sürekli Akan Su Kenarı Dürümcü Yeme Alanı (South District z=+590..+710)
    this.customExclusions.push([112, 208, 580, 735]);
    const harbiyeFall = buildHarbiyeWaterfall(textures);
    harbiyeFall.scale.setScalar(0.84);
    harbiyeFall.position.set(174, 0, 678);
    harbiyeFall.rotation.y = -Math.PI * 0.15;
    this.addToStaticCell(harbiyeFall, 174, 678, 310);
    this.colliders.push({ minX: 167, maxX: 181, minZ: 671, maxZ: 685 });

    const harbiyeDurum = buildHarbiyeDurumDiningArea(textures);
    harbiyeDurum.group.position.set(154, 0, 646);
    this.addToStaticCell(harbiyeDurum.group, 154, 646, 300);
    this.flowingWaterMeshes.push(...harbiyeDurum.waterScrolls);
    for (const c of harbiyeDurum.localColliders) {
      this.colliders.push({
        minX: 154 + c.cx - c.hw,
        maxX: 154 + c.cx + c.hw,
        minZ: 646 + c.cz - c.hd,
        maxZ: 646 + c.cz + c.hd,
      });
    }

    const harbiyeGazebo = buildParkGazebo(textures);
    harbiyeGazebo.position.set(186, 0, 646);
    this.addToStaticCell(harbiyeGazebo, 186, 646, 275);

    const harbiyeTerrace = buildWaterfrontTerrace(textures, 0);
    harbiyeTerrace.position.set(-34, 0, 596);
    this.addToStaticCell(harbiyeTerrace, -34, 596, 280);

    // G2) Kompakt "Taş Su Kaynağı" — ana bulvar kenarı yerine dar sokak arası & kavşak köşesinde (x=24, z=46)
    const waterSpringScale = 0.56;
    const waterSpringX = 24;
    const waterSpringZ = 46;
    this.customExclusions.push([16, 32, 38, 54]);
    const waterSpring = buildStoneWaterSpringPlaza(textures);
    waterSpring.group.scale.setScalar(waterSpringScale);
    waterSpring.group.position.set(waterSpringX, 0, waterSpringZ);
    this.addToStaticCell(waterSpring.group, waterSpringX, waterSpringZ, 260);
    this.flowingWaterMeshes.push(...waterSpring.waterScrolls);
    for (const c of waterSpring.localColliders) {
      this.colliders.push({
        minX: waterSpringX + (c.cx - c.hw) * waterSpringScale,
        maxX: waterSpringX + (c.cx + c.hw) * waterSpringScale,
        minZ: waterSpringZ + (c.cz - c.hd) * waterSpringScale,
        maxZ: waterSpringZ + (c.cz + c.hd) * waterSpringScale,
      });
    }

    // G3) Çocuk Oyun Parkları (Merkez Park, Asi Kordonu Batı Parkı, Cumhuriyet Kuzey Parkı)
    const playgroundCoords: Array<[number, number, number]> = [
      [76, 116, 0],
      [-182, -6, 0],
      [-295, -398, Math.PI],
    ];
    for (const [pgx, pgz, pgr] of playgroundCoords) {
      const pg = buildChildrensPlayground(textures);
      pg.group.position.set(pgx, 0, pgz);
      pg.group.rotation.y = pgr;
      this.addToStaticCell(pg.group, pgx, pgz, 285);
      this.playgroundSwings.push(...pg.swings);
      this.playgroundSeesaws.push(pg.seesaw);
      this.customExclusions.push([pgx - 14, pgx + 14, pgz - 12, pgz + 12]);
      pushRotatedColliders(pgx, pgz, pgr, pg.localColliders);
    }

    // G4) Şehir Parklarına Dinlenme Çardakları (Merkez & Semt Parkları)
    const gazeboCoords: Array<[number, number, number]> = [
      [76, 146, Math.PI],
      [76, 86, 0],
      [-160, 22, -Math.PI / 2],
      [-204, 22, Math.PI / 2],
      [-295, -422, 0],
    ];
    for (const pb of parkBlocks) {
      if (pb.cx < -460 || pb.cx > 440) continue;
      if (Math.abs(pb.cx - 55.6) < 20 && Math.abs(pb.cz - 119.5) < 20) continue;
      if (Math.abs(pb.cx + 184.5) < 20 && Math.abs(pb.cz - 0.5) < 20) continue;
      gazeboCoords.push([pb.cx - 12, pb.cz, 0]);
      gazeboCoords.push([pb.cx + 12, pb.cz, Math.PI]);
    }
    for (const [gx, gz, gry] of gazeboCoords) {
      const gazebo = buildParkGazebo(textures);
      gazebo.position.set(gx, 0, gz);
      gazebo.rotation.y = gry;
      this.addToStaticCell(gazebo, gx, gz, 275);
      this.colliders.push({ minX: gx - 3.3, maxX: gx + 3.3, minZ: gz - 3.3, maxZ: gz + 3.3 });
    }

    // Plaza Fountains (açık meydan noktalarında, dükkan duvarlarından uzak), Künefe/Baharat Carts & Street/Park Benches
    const fountainCoords: Array<[number, number]> = [
      [22, -4],
      [-246, -320],
      [230, 134],
    ];
    for (const [fx, fz] of fountainCoords) {
      const fountain = buildAntakyaStoneFountain(textures);
      fountain.position.set(fx, 0, fz);
      this.addToStaticCell(fountain, fx, fz, 275);
      this.colliders.push({ minX: fx - 2.3, maxX: fx + 2.3, minZ: fz - 2.3, maxZ: fz + 2.3 });
    }

    for (const [cx, cz, cry] of [
      [21, -46, -Math.PI / 4],
      [196, 166, Math.PI / 3],
      [126, 608, 0],
    ] as Array<[number, number, number]>) {
      const cart = buildKunefeSpiceCart(textures);
      cart.position.set(cx, 0, cz);
      cart.rotation.y = cry;
      this.addToStaticCell(cart, cx, cz, 275);
      this.colliders.push({ minX: cx - 1.5, maxX: cx + 1.5, minZ: cz - 1.1, maxZ: cz + 1.1 });
    }

    // Cadde ve Park Oturma Bankları (Atatürk Bulvarı, Asi Kordonu, Gündüz Cd., Meydanlar ve Parklar)
    const benchCoords: Array<[number, number, number]> = [
      [-64, -44, Math.PI / 2],
      [-64, -76, Math.PI / 2],
      [-64, 155, Math.PI / 2],
      [-232, -326, 0],
      [-255, -326, 0],
      [135, 608, -Math.PI / 4],
      // Atatürk Bulvarı kaldırım bankları
      [9.4, -22, -Math.PI / 2],
      [-9.4, -22, Math.PI / 2],
      [9.4, -84, -Math.PI / 2],
      [-9.4, -84, Math.PI / 2],
      [9.4, 84, -Math.PI / 2],
      [-9.4, 84, Math.PI / 2],
      [9.4, 148, -Math.PI / 2],
      [-9.4, 148, Math.PI / 2],
      [9.4, -238, -Math.PI / 2],
      [-9.4, -238, Math.PI / 2],
      [9.4, -290, -Math.PI / 2],
      [-9.4, -290, Math.PI / 2],
      // Park & Meydan ekstra oturma bankları
      [62, 134, -Math.PI / 2],
      [62, 102, -Math.PI / 2],
      [-172, 12, 0],
      [-194, 12, 0],
      [34, -193, 0],
      [78, -193, 0],
    ];
    for (const pb of parkBlocks) {
      if (pb.cx < -450 || pb.cx > 430) continue;
      benchCoords.push([pb.cx - 8, pb.cz + 10, Math.PI]);
      benchCoords.push([pb.cx + 8, pb.cz - 10, 0]);
    }
    for (const [bx, bz, bry] of benchCoords) {
      const bench = buildParkBench(textures);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = bry;
      this.addToStaticCell(bench, bx, bz, 265);
    }

    // G5) Parlak Yeşil Trafik Lambaları ve Hız Sınırı / Yaya Geçidi Levhaları
    const greenTrafficIntersections: Array<[number, number, number]> = [
      [0, -60, 0],
      [0, -200, 0],
      [0, -340, 0],
      [0, 60, 0],
      [0, 180, 0],
      [0, 620, 0],
      [-235, -340, 0],
      [-235, -60, 0],
      [110, -200, 0],
      [215, -60, 0],
      [215, 620, 0],
    ];
    for (const [ix, iz] of greenTrafficIntersections) {
      const lightA = buildTrafficLight();
      lightA.position.set(ix - 8.6, 0, iz - 8.8);
      lightA.rotation.y = 0;
      this.addToStaticCell(lightA, ix - 8.6, iz - 8.8, 275);

      const lightB = buildTrafficLight();
      lightB.position.set(ix + 8.6, 0, iz + 8.8);
      lightB.rotation.y = Math.PI;
      this.addToStaticCell(lightB, ix + 8.6, iz + 8.8, 275);
    }

    const roadSignPlacements: Array<[number, number, number, 'speed_50' | 'speed_30' | 'pedestrian']> = [
      [8.4, -52.2, 0, 'pedestrian'],
      [-8.4, -72, Math.PI, 'pedestrian'],
      [8.4, -144, 0, 'speed_50'],
      [-8.4, 96, Math.PI, 'speed_50'],
      [16.0, 90, -Math.PI / 2, 'speed_30'],
      [-150, -6, 0, 'speed_30'],
      [-8.8, 114, Math.PI, 'speed_50'],
      [104, -186, Math.PI / 2, 'speed_50'],
      [104, -214, -Math.PI / 2, 'pedestrian'],
      [-226, -328, 0, 'pedestrian'],
      [-244, -352, Math.PI, 'speed_50'],
      [126, 610, 0, 'speed_30'],
      [206, 608, Math.PI, 'pedestrian'],
    ];
    for (const [sx, sz, sry, sKind] of roadSignPlacements) {
      const sign = buildTrafficSignPost(sKind, textures);
      sign.position.set(sx, 0, sz);
      sign.rotation.y = sry;
      this.addToStaticCell(sign, sx, sz, 270);
    }

    // H) Kuzey Bulvarı, Ulu Camii & Kaptan Paşa (North District south of z=-700 street)
    const cStartUlu = this.colliders.length;
    const uluCamii = buildMonumentModel('ulu_camii', textures);
    uluCamii.position.set(145, 0, -672);
    this.addToStaticCell(uluCamii, 145, -672, 310);
    this.colliders.push({ minX: 139, maxX: 151, minZ: -678, maxZ: -666 });
    this.markLegacyBuilding(uluCamii, cStartUlu);

    const cStartKP = this.colliders.length;
    const kaptanPasa = buildMonumentModel('kaptan_pasa', textures);
    kaptanPasa.position.set(-170, 0, -672);
    kaptanPasa.rotation.y = Math.PI;
    this.addToStaticCell(kaptanPasa, -170, -672, 310);
    this.colliders.push({ minX: -176, maxX: -164, minZ: -678, maxZ: -666 });
    this.markLegacyBuilding(kaptanPasa, cStartKP);

    // Detailed Roadside Stone Buildings & Bougainvillea Walls around outer boulevards
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bz = -480 + i * 72;
      if (
        (bz > -170 && bz < 60) ||
        Math.abs(bz - 180) < 40 ||
        Math.abs(bz + 340) < 40
      ) {
        continue;
      }
      const bld = buildAntakyaBuilding(textures, i);
      bld.position.set(side * 24, 0, bz);
      if (side < 0) bld.rotation.y = Math.PI;
      this.addToStaticCell(bld, side * 24, bz, 300);
      this.markLegacyBuilding(bld);
      this.customExclusions.push([side * 24 - 12, side * 24 + 12, bz - 12, bz + 12]);

      if (i % 3 === 0) {
        const wall = buildBougainvilleaWall(textures, i % 2 === 0 ? 'producer' : 'civilizations');
        wall.position.set(side * 16, 0, bz + 16);
        this.addToStaticCell(wall, side * 16, bz + 16, 280);
        this.markLegacyBuilding(wall);
      }
    }

    // 6. Dense Symmetric 2 KM Urban Fabric (Midrises + Cumbalı Houses + Park Blocks + Trees + Mountains)
    this.buildInstancedCityBackdrop(
      textures,
      hillMat,
      hillSnowMat,
      blockSpecs,
      parkBlocks,
    );

    // 7. Seven Landmark Photo Spots & Showcase Angles (aligned with clean plazas!)
    const spotSpecs: Array<{
      id: FreeRoamLandmarkId;
      center: [number, number, number];
      photoLookAt: [number, number, number];
      showcaseCamPos: [number, number, number];
      showcaseLookAt: [number, number, number];
      radius: number;
    }> = [
      {
        id: 'st_pierre',
        center: [458, 0, -314],
        photoLookAt: [472, 4.4, -314],
        showcaseCamPos: [446, 6.2, -300],
        showcaseLookAt: [472, 4.5, -314],
        radius: 16,
      },
      {
        id: 'meclis_binasi',
        center: [-284, 0, -314],
        photoLookAt: [-300, 4.8, -312],
        showcaseCamPos: [-268, 7.2, -298],
        showcaseLookAt: [-300, 4.8, -312],
        radius: 16,
      },
      {
        id: 'antakya_evi',
        center: [-196, 0, 152],
        photoLookAt: [-212, 3.8, 152],
        showcaseCamPos: [-184, 5.5, 168],
        showcaseLookAt: [-212, 3.6, 152],
        radius: 16,
      },
      {
        id: 'habibi_neccar',
        center: [228, 0, 152],
        photoLookAt: [244, 5.4, 152],
        showcaseCamPos: [212, 7.5, 168],
        showcaseLookAt: [244, 5.4, 152],
        radius: 16,
      },
      {
        id: 'uzun_carsi',
        center: [12, 0, -36],
        photoLookAt: [28, 3.2, -30],
        showcaseCamPos: [-6, 6.8, -22],
        showcaseLookAt: [20, 3.4, -38],
        radius: 18,
      },
      {
        id: 'antakya_kafe',
        center: [-24, 0, -34],
        photoLookAt: [-34, 2.0, -34],
        showcaseCamPos: [-12, 5.2, -18],
        showcaseLookAt: [-36, 2.2, -34],
        radius: 16,
      },
      {
        id: 'ataturk_aniti',
        center: [-269.5, 0, -333],
        photoLookAt: [-275, 5.2, -313],
        showcaseCamPos: [-275, 9.5, -350],
        showcaseLookAt: [-275, 5.6, -313],
        radius: 16,
      },
      {
        id: 'harbiye_durumcusu',
        center: [154, 0, 659.5],
        photoLookAt: [155, 2.2, 643],
        showcaseCamPos: [139, 6.4, 666],
        showcaseLookAt: [155, 2.0, 645],
        radius: 18,
      },
    ];

    for (const spec of spotSpecs) {
      const meta = FREE_ROAM_LANDMARKS.find((l) => l.id === spec.id)!;
      const ringMat = makeMat(new THREE.Color(meta.accentHex).getHex(), 0.3, 0.2, {
        emissive: new THREE.Color(meta.accentHex).getHex(),
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.78,
      });
      const ringMesh = new THREE.Mesh(SHARED_GEO.torus, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.scale.set(1.4, 1.4, 0.34);
      ringMesh.position.set(spec.center[0], 0.06, spec.center[2]);
      this.root.add(ringMesh);

      const camPos = new THREE.Vector3(...spec.showcaseCamPos);
      const lookAt = new THREE.Vector3(...spec.showcaseLookAt);

      this.landmarks.push({
        meta,
        center: new THREE.Vector3(...spec.center),
        photoLookAt: new THREE.Vector3(...spec.photoLookAt),
        showcaseCamPos: camPos,
        showcaseLookAt: lookAt,
        triggerRadius: spec.radius,
        ringMesh,
      });
      this.showcaseShots.push({
        title: meta.title,
        camPos,
        lookAt,
      });
      this.warpLocations.push({
        id: meta.id,
        title: meta.title,
        subtitle: meta.subtitle,
        accentHex: meta.accentHex,
        spectatorPos: new THREE.Vector3(spec.showcaseCamPos[0], 7.5, spec.showcaseCamPos[2] + 6),
        spectatorYaw: Math.atan2(
          -(spec.photoLookAt[0] - spec.showcaseCamPos[0]),
          -(spec.photoLookAt[2] - (spec.showcaseCamPos[2] + 6)),
        ),
        playerGroundPos: new THREE.Vector3(spec.center[0], 0, spec.center[2]),
      });
    }

    // Add 7 extra scenic & civic fast-travel points across the 2 KM expanse
    const extraWarps: Array<{
      id: string;
      title: string;
      subtitle: string;
      accentHex: string;
      spectatorPos: [number, number, number];
      lookAt: [number, number, number];
      groundPos: [number, number, number];
    }> = [
      {
        id: 'belediye_ptt',
        title: 'Hatay B. Belediyesi & PTT',
        subtitle: 'Cumhuriyet Meydanı & Merkez PTT Binası',
        accentHex: '#ef4444',
        spectatorPos: [-172, 12, -335],
        lookAt: [-172, 4, -310],
        groundPos: [-172, 0, -325],
      },
      {
        id: 'itfaiye_hastane',
        title: 'İtfaiye 110 & 112 Acil',
        subtitle: 'Hatay Büyükşehir İtfaiye & Sağlık Merkezi',
        accentHex: '#f97316',
        spectatorPos: [212, 12, -88],
        lookAt: [246, 4, -88],
        groundPos: [224, 0, -88],
      },
      {
        id: 'subat_aniti',
        title: '6 Şubat Hatay Anıtı (04:17)',
        subtitle: 'Unutmadık · Yeniden Doğuş Anıtı',
        accentHex: '#fbbf24',
        spectatorPos: [-184, 9, -346],
        lookAt: [-184, 4, -368],
        groundPos: [-184, 0, -356],
      },
      {
        id: 'harbiye_parki',
        title: 'Harbiye Şelale & Yayla Parkı',
        subtitle: 'Güney Yaylası · Çam Ormanları & Kafe',
        accentHex: '#34d399',
        spectatorPos: [130, 12, 665],
        lookAt: [148, 3, 594],
        groundPos: [132, 0, 610],
      },
      {
        id: 'ulu_camii_kuzey',
        title: 'Ulu Camii & Kuzey Bulvarı',
        subtitle: 'Kuzey Antakya · Tarihi Meydan',
        accentHex: '#a855f7',
        spectatorPos: [115, 11, -645],
        lookAt: [145, 5, -672],
        groundPos: [122, 0, -672],
      },
      {
        id: 'tas_kopru_asi',
        title: 'Taş Köprü & Asi Nehri',
        subtitle: '2 KM Nehir Hattı & Kordon',
        accentHex: '#0ea5e9',
        spectatorPos: [-65, 15, -18],
        lookAt: [-88, 2, -62],
        groundPos: [-68, 0, -60],
      },
      {
        id: 'genel_panorama',
        title: 'Antakya Panorama (Kuş Bakışı)',
        subtitle: '2 KM Şehir Manzarası Tepeden',
        accentHex: '#f59e0b',
        spectatorPos: [0, 72, 160],
        lookAt: [0, 2, -200],
        groundPos: [0, 0, -10],
      },
      {
        id: 'marketler_carsisi',
        title: 'BİM · ŞOK · A101 Marketler',
        subtitle: 'Gündüz Caddesi Zincir Marketleri',
        accentHex: '#0ea5e9',
        spectatorPos: [55, 13.5, -236],
        lookAt: [55, 7.5, -181],
        groundPos: [55, 0, -210],
      },
      {
        id: 'avm_primemall',
        title: 'PrimeMall Antakya AVM',
        subtitle: 'Batı Antakya · Açık Atriyum & Mağazalar',
        accentHex: '#f59e0b',
        spectatorPos: [-296, 15, -206],
        lookAt: [-296, 5, -150],
        groundPos: [-296, 0, -182],
      },
      {
        id: 'avm_palladium',
        title: 'Palladium AVM Antakya',
        subtitle: 'Doğu Antakya · 8 İç Mağaza & Kafe',
        accentHex: '#38bdf8',
        spectatorPos: [272, 15, -206],
        lookAt: [272, 5, -256],
        groundPos: [272, 0, -225],
      },
      {
        id: 'tramvay_gunduz',
        title: 'Gündüz Cad. Ekspres Tramvay',
        subtitle: 'Trafiksiz Hızlı Tramvay İstasyonu [T]',
        accentHex: '#ef4444',
        spectatorPos: [56, 11, -220],
        lookAt: [56, 2, -200],
        groundPos: [56, 0, -205.5],
      },
      {
        id: 'tas_su_kaynagi',
        title: 'Taş Su Kaynağı Meydanı',
        subtitle: 'Engelsiz Açık Meydan · Sürekli Akan Kaynak',
        accentHex: '#38bdf8',
        spectatorPos: [36, 9, 138],
        lookAt: [36, 2, 116],
        groundPos: [36, 0, 128],
      },
      {
        id: 'cocuk_oyun_parki',
        title: 'Çocuk Oyun Parkı & Çardaklar',
        subtitle: 'Salıncak · Kaydırak · Dinlenme Çardağı',
        accentHex: '#22c55e',
        spectatorPos: [76, 10, 136],
        lookAt: [76, 2, 116],
        groundPos: [76, 0, 128],
      },
    ];
    for (const ew of extraWarps) {
      this.warpLocations.push({
        id: ew.id,
        title: ew.title,
        subtitle: ew.subtitle,
        accentHex: ew.accentHex,
        spectatorPos: new THREE.Vector3(...ew.spectatorPos),
        spectatorYaw: Math.atan2(
          -(ew.lookAt[0] - ew.spectatorPos[0]),
          -(ew.lookAt[2] - ew.spectatorPos[2]),
        ),
        playerGroundPos: new THREE.Vector3(...ew.groundPos),
      });
    }

    for (const w of this.warpLocations) {
      this.warpSpotsMeta.push({
        id: w.id,
        title: w.title,
        subtitle: w.subtitle,
        accentHex: w.accentHex,
      });
    }

    // Hero accent trees & street lanterns around central plazas (swapped to GLB when loaded)
    const heroTreeCoords: Array<[number, number, boolean]> = [
      [-14, -22, false],
      [14, -22, true],
      [-14, -105, true],
      [14, -105, false],
      [-65, -45, false],
      [-65, -80, true],
      [-218, -322, false],
      [205, 165, true],
      [128, 608, true],
      [158, 636, false],
    ];
    for (const [tx, tz, festive] of heroTreeCoords) {
      const slot = new THREE.Group();
      slot.position.set(tx, 0, tz);
      const tree = festive ? buildFestivePineTree(textures) : buildOliveTree(textures);
      slot.add(tree);
      this.addToStaticCell(slot, tx, tz, 275);
      this.stylizedTreeSlots.push(slot);
    }

    for (const [lx, lz] of [
      [-12, -36],
      [12, -36],
      [-12, -84],
      [12, -84],
      [-64, -30],
      [-64, -90],
      [-232, -318],
      [204, 174],
    ] as Array<[number, number]>) {
      const slot = new THREE.Group();
      slot.position.set(lx, 0, lz);
      const pole = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x1e293b));
      pole.scale.set(0.08, 4.4, 0.08);
      pole.position.y = 2.2;
      slot.add(pole);
      const bulb = new THREE.Mesh(
        SHARED_GEO.sphere,
        makeMat(0xfef08a, 0.2, 0.1, { emissive: 0xfde047, emissiveIntensity: 1.0 }),
      );
      bulb.scale.setScalar(0.24);
      bulb.position.y = 4.55;
      slot.add(bulb);
      this.addToStaticCell(slot, lx, lz, 275);
      this.stylizedLanternSlots.push(slot);
    }

    enableShadows(this.root, false, true);
  }

  private buildInstancedCityBackdrop(
    textures: ProceduralTexturePack,
    hillMat: THREE.Material,
    hillSnowMat: THREE.Material,
    blockSpecs: Array<{ cx: number; cz: number; w: number; d: number; isPark: boolean }>,
    parkBlocks: Array<{ cx: number; cz: number; w: number; d: number; isPark: boolean }>,
  ): void {
    const dummy = new THREE.Object3D();

    // Exclusion boxes so dense city blocks frame every landmark, shopfront & civic building cleanly
    const exclusions: Array<[number, number, number, number]> = [
      // Merkez Uzun Çarşı, Atatürk Bulvarı Dükkanları & Asi Kafesi Plazası
      [-45, 42, -162, 54],
      // Cumhuriyet Meydanı, Meclis, Atatürk Anıtı, Hatay B. Belediyesi, 6 Şubat Anıtı
      [-328, -152, -382, -284],
      // Tarihi Antakya Evleri Mahallesi
      [-282, -162, 98, 232],
      // Habib-i Neccar Camii & Esnaf Atölyesi
      [168, 266, 134, 174],
      // St. Pierre Kilisesi
      [452, 496, -334, -292],
      // Harbiye Şelalesi, Park & Kafe
      [112, 205, 582, 692],
      // Kuzey Ulu Camii & Kaptan Paşa
      [126, 164, -690, -654],
      [-188, -152, -690, -654],
      ...this.customExclusions,
    ];
    const isNearLandmark = (x: number, z: number): boolean => {
      if (x > -128 && x < -58) return true;
      for (const [minX, maxX, minZ, maxZ] of exclusions) {
        if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
      }
      return false;
    };

    // 1A. Historic Cumbalı Antakya Stone Houses + 1B. Multi-Story Urban Midrise Apartments (Soft PBR + Translucent Glass!)
    const historicGeos = createInstancedAntakyaBuildingGeos();
    const midriseGeos = createInstancedCityMidriseGeos();

    const historicMasonryMat = getTexMat(
      textures,
      'inst_antakya_masonry_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.antakyaHouseTex,
          normalMap: textures.plasterWallNormal,
          normalScale: new THREE.Vector2(0.42, 0.42),
          color: 0xffffff,
          roughness: 0.62,
          metalness: 0.03,
          envMapIntensity: 0.64,
        }),
    );
    const midriseMasonryMat = getTexMat(
      textures,
      'inst_antakya_midrise_masonry_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.iskenderunFacadeTex,
          normalMap: textures.plasterWallNormal,
          normalScale: new THREE.Vector2(0.38, 0.38),
          color: 0xffffff,
          roughness: 0.56,
          metalness: 0.04,
          envMapIntensity: 0.66,
        }),
    );
    const cumbaMat = getTexMat(
      textures,
      'inst_antakya_cumba_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.woodTimberTex,
          normalMap: textures.woodTimberNormal,
          normalScale: new THREE.Vector2(0.4, 0.4),
          color: 0xf7dbb1,
          roughness: 0.6,
          metalness: 0.03,
          envMapIntensity: 0.56,
        }),
    );
    const concreteTrimMat = getTexMat(
      textures,
      'inst_antakya_midrise_trim_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.plasterWallTex,
          normalMap: textures.plasterWallNormal,
          normalScale: new THREE.Vector2(0.32, 0.32),
          color: 0xf5e5ce,
          roughness: 0.58,
          metalness: 0.03,
          envMapIntensity: 0.58,
        }),
    );
    const roofMat = getTexMat(
      textures,
      'inst_antakya_roof_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.roofTileTex,
          normalMap: textures.roofTileNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          color: 0xffffff,
          roughness: 0.6,
          metalness: 0.04,
          envMapIntensity: 0.55,
        }),
    );
    const awningMat = getTexMat(
      textures,
      'inst_antakya_awning_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.stripedAwningTex,
          color: 0xfff8f0,
          roughness: 0.52,
          metalness: 0.02,
        }),
    );
    const buildingGlassMat = makeMat(0xbae6fd, 0.08, 0.22, {
      emissive: 0xfef3c7,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.58,
      envMapIntensity: 0.95,
    });
    this.weatherSurfaces.roofMat = roofMat;

    type BldgPlacement = [number, number, number, number, number, number];
    const historicList: BldgPlacement[] = [];
    const midriseList: BldgPlacement[] = [];

    const pushBuilding = (x: number, z: number, sx: number, sz: number, rotY: number) => {
      if (x < -468 || x > 448) return;
      if (isNearLandmark(x, z)) return;
      const hash = Math.abs(Math.round(x * 13 + z * 29));
      // Historic quarters favor cumbalı stone houses; boulevards & West/East city blocks mix 4-7 floor midrises!
      const inHistoricZone =
        (x < -120 && z >= 40 && z <= 340) ||
        (x > -60 && x < 120 && z >= -210 && z <= 70) ||
        (x >= 110 && x <= 325 && z >= 50 && z <= 340);
      const isHistoric = inHistoricZone ? hash % 4 !== 0 : hash % 3 === 0;

      if (isHistoric) {
        const h = 8.2 + (hash % 5) * 1.1;
        historicList.push([x, z, sx, h, sz, rotY]);
      } else {
        // Taller urban skyline along Atatürk Bulvarı (|x| < 120) & Yenişehir West (-480..-220)
        const tallBonus = Math.abs(x) < 120 || (x > -470 && x < -220) ? 4.5 : 0;
        const h = 14.0 + (hash % 6) * 1.9 + tallBonus;
        midriseList.push([x, z, sx + 1.4, h, sz + 1.2, rotY]);
      }
    };

    for (const blk of blockSpecs) {
      if (blk.isPark) continue;
      const x0 = blk.cx - blk.w * 0.5;
      const x1 = blk.cx + blk.w * 0.5;
      const z0 = blk.cz - blk.d * 0.5;
      const z1 = blk.cz + blk.d * 0.5;

      // Narrow block between Asi Kordonu (-48) & Atatürk Bulvarı (-7.75): safe sidewalk setback so awnings/walls never crowd parked or moving vehicles
      if (blk.w < 46) {
        for (let bz = z0 + 13; bz <= z1 - 13; bz += 20) {
          pushBuilding(x0 + 10.6, bz, 11.5, 10.2, -Math.PI / 2);
          pushBuilding(x1 - 10.6, bz, 11.5, 10.2, Math.PI / 2);
        }
        continue;
      }

      // Standard full urban city block: safe sidewalk setback (>= 3.5m clear walkway between building awnings & curb)
      const pitch = 20;
      for (let bx = x0 + 13; bx <= x1 - 13; bx += pitch) {
        pushBuilding(bx, z0 + 12.6, 14.5, 11.2, Math.PI);
        pushBuilding(bx, z1 - 12.6, 14.5, 11.2, 0);
      }
      for (let bz = z0 + 28; bz <= z1 - 28; bz += pitch) {
        pushBuilding(x0 + 12.6, bz, 14.0, 11.2, -Math.PI / 2);
        pushBuilding(x1 - 12.6, bz, 14.0, 11.2, Math.PI / 2);
      }

      // Inner courtyard apartments so large city blocks never look hollow from aerial spectator angles
      if (blk.w >= 76 && blk.d >= 76) {
        for (let ix = x0 + 32; ix <= x1 - 32; ix += 26) {
          for (let iz = z0 + 34; iz <= z1 - 34; iz += 30) {
            pushBuilding(ix, iz, 14.5, 13.0, (Math.round(ix + iz) % 2) * Math.PI);
          }
        }
      }
    }

    // Canlı, sıcak ve yumuşak Akdeniz / Antakya renk paletleri (solukluk giderildi!)
    const wallTints = [
      new THREE.Color(0xffdcb0), // Sıcak güneşli sarı-kum taşı
      new THREE.Color(0xf7c5a3), // Yumuşak şeftali-kayısı sıva
      new THREE.Color(0xbce8dd), // Akdeniz açık turkuaz-nane
      new THREE.Color(0xfde2b4), // Bal sarısı kesme taş
      new THREE.Color(0xf6c9cc), // Pastel gül kurusu sıva
    ];
    const midriseTints = [
      new THREE.Color(0xf9d8b4), // Yumuşak krem-kayısı
      new THREE.Color(0xb7e3f5), // Canlı sahil gök mavisi
      new THREE.Color(0xfad4c0), // Mercan-somona yakın pastel
      new THREE.Color(0xcdebd0), // Yumuşak adaçayı yeşili
      new THREE.Color(0xfce3a6), // Ilık amber sarısı
      new THREE.Color(0xdad4f7), // Yumuşak lavanta-krem
    ];
    const roofTints = [
      new THREE.Color(0xff8c5a),
      new THREE.Color(0xf26e45),
      new THREE.Color(0xffab76),
    ];

    const addBuildingBatch = (
      list: BldgPlacement[],
      geos: ReturnType<typeof createInstancedAntakyaBuildingGeos>,
      mMat: THREE.Material,
      trimMat: THREE.Material,
      tints: THREE.Color[],
    ) => {
      if (list.length === 0) return;
      const mInst = new THREE.InstancedMesh(geos.masonryGeo, mMat, list.length);
      const cInst = new THREE.InstancedMesh(geos.cumbaGeo, trimMat, list.length);
      const rInst = new THREE.InstancedMesh(geos.roofGeo, roofMat, list.length);
      const aInst = new THREE.InstancedMesh(geos.awningGeo, awningMat, list.length);
      const gInst = new THREE.InstancedMesh(geos.glassGeo, buildingGlassMat, list.length);
      mInst.receiveShadow = true;
      for (let i = 0; i < list.length; i++) {
        const [hx, hz, sx, sy, sz, rotY] = list[i];
        dummy.position.set(hx, 0.036, hz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mInst.setMatrixAt(i, dummy.matrix);
        cInst.setMatrixAt(i, dummy.matrix);
        rInst.setMatrixAt(i, dummy.matrix);
        aInst.setMatrixAt(i, dummy.matrix);
        gInst.setMatrixAt(i, dummy.matrix);
        mInst.setColorAt(i, tints[i % tints.length]);
        rInst.setColorAt(i, roofTints[i % roofTints.length]);
      }
      if (mInst.instanceColor) mInst.instanceColor.needsUpdate = true;
      if (rInst.instanceColor) rInst.instanceColor.needsUpdate = true;
      this.root.add(mInst);
      this.root.add(cInst);
      this.root.add(rInst);
      this.root.add(aInst);
      this.root.add(gInst);
      this.legacyProceduralObjects.push(mInst, cInst, rInst, aInst, gInst);
    };

    addBuildingBatch(historicList, historicGeos, historicMasonryMat, cumbaMat, wallTints);
    addBuildingBatch(
      midriseList,
      midriseGeos,
      midriseMasonryMat,
      concreteTrimMat,
      midriseTints,
    );

    const isSignBufferZone = (x: number, z: number): boolean => {
      // Market tabelaları (BİM, ŞOK, A101) önündeki bulvar ve tramvay hattı önü temiz kalır
      if (x >= 12 && x <= 108 && z >= -206 && z <= -158) return true;
      // Tramvay koridoru & istasyon tabelaları
      if (Math.abs(z - TRAM_CORRIDOR_Z) < 12) return true;
      // AVM giriş tabelaları (PrimeMall & Palladium)
      if (x >= -332 && x <= -260 && z >= -195 && z <= -115) return true;
      if (x >= 235 && x <= 310 && z >= -295 && z <= -215) return true;
      // Atatürk Bulvarı Medeniyetler Kemerleri
      if (Math.abs(x) < 14 && (Math.abs(z + 96) < 11 || Math.abs(z - 8) < 11)) return true;
      return false;
    };

    // 2. Olive, Cypress & Boulevard Trees across West, East, River Promenade & Parks (~650 instances)
    const isOnCrossStreetZ = (z: number): boolean => {
      for (const ewZ of [-790, -700, -570, -455, -340, -200, -60, 60, 180, 325, 470, 620, 745]) {
        if (Math.abs(z - ewZ) < 10.5) return true;
      }
      return false;
    };
    const trunkMat = makeMat(0x6b472b, 0.84, 0.02);
    const canopyMat = makeMat(0x4b9445, 0.78, 0.02);
    const canopyTopMat = makeMat(0x67b552, 0.74, 0.02);
    this.weatherSurfaces.canopyMat = canopyMat;
    this.weatherSurfaces.canopyTopMat = canopyTopMat;
    const treePositions: Array<[number, number, number]> = [];
    for (let z = -870; z <= 815; z += 36) {
      for (const tx of [-456, -346, -225, -118, -64, 9.5, 119, 224, 339, 454]) {
        const tz = z + (Math.abs(tx) % 19);
        if (isOnCrossStreetZ(tz) || isSignBufferZone(tx, tz)) continue;
        if (!isNearLandmark(tx, tz) || tx === -118 || tx === -64) {
          treePositions.push([tx, tz, 1.0 + (Math.abs(tx + z) % 3) * 0.14]);
        }
      }
    }
    const isBlockedForParkTree = (px: number, pz: number): boolean => {
      if (Math.hypot(px - 36, pz - 118) < 12.2) return true;
      for (const [pgx, pgz] of [
        [76, 116],
        [-182, -6],
        [-295, -398],
      ]) {
        if (Math.abs(px - pgx) < 11.2 && Math.abs(pz - pgz) < 9.5) return true;
      }
      for (const c of this.colliders) {
        if (px >= c.minX - 2.6 && px <= c.maxX + 2.6 && pz >= c.minZ - 2.6 && pz <= c.maxZ + 2.6) {
          return true;
        }
      }
      return false;
    };
    for (const pb of parkBlocks) {
      for (let px = pb.cx - pb.w * 0.32; px <= pb.cx + pb.w * 0.32; px += 18) {
        for (let pz = pb.cz - pb.d * 0.32; pz <= pb.cz + pb.d * 0.32; pz += 18) {
          if (isBlockedForParkTree(px, pz)) continue;
          treePositions.push([px, pz, 1.12 + (Math.abs(Math.round(px + pz)) % 3) * 0.16]);
        }
      }
    }
    const tCount = treePositions.length;
    const trunksInst = new THREE.InstancedMesh(SHARED_GEO.cylinder, trunkMat, tCount);
    const canopiesInst = new THREE.InstancedMesh(SHARED_GEO.icosahedron, canopyMat, tCount);
    const topCanopiesInst = new THREE.InstancedMesh(SHARED_GEO.icosahedron, canopyTopMat, tCount);
    for (let i = 0; i < tCount; i++) {
      const [tx, tz, sc] = treePositions[i];
      dummy.position.set(tx, 1.45 * sc, tz);
      dummy.rotation.set(0, i * 0.6, 0);
      dummy.scale.set(0.26 * sc, 2.9 * sc, 0.26 * sc);
      dummy.updateMatrix();
      trunksInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.35 * sc, tz);
      dummy.scale.set(1.7 * sc, 1.32 * sc, 1.7 * sc);
      dummy.updateMatrix();
      canopiesInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + 0.15 * sc, 4.35 * sc, tz - 0.1 * sc);
      dummy.scale.set(1.18 * sc, 1.0 * sc, 1.18 * sc);
      dummy.updateMatrix();
      topCanopiesInst.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(trunksInst);
    this.root.add(canopiesInst);
    this.root.add(topCanopiesInst);
    this.legacyProceduralObjects.push(trunksInst, canopiesInst, topCanopiesInst);

    // 3. Street Lamps along BOTH West & East Avenues + River Promenades (~360 instances)
    const poleMat = makeMat(0x334155, 0.45, 0.4);
    const bulbMat = makeMat(0xfef9c3, 0.2, 0.1, {
      emissive: 0xfde047,
      emissiveIntensity: 0.9,
    });
    const lampCoords: Array<[number, number]> = [];
    for (let z = -860; z <= 810; z += 48) {
      for (const [lx, lz] of [
        [-363, z],
        [-244, z + 20],
        [-143, z],
        [-62, z + 12],
        [-9, z],
        [9, z + 24],
        [224, z],
      ] as Array<[number, number]>) {
        if (!isOnCrossStreetZ(lz) && !isSignBufferZone(lx, lz)) lampCoords.push([lx, lz]);
      }
    }
    for (let x = -490; x <= 480; x += 65) {
      if (x > -125 && x < -55) continue;
      const onNsRoad = [-465, -355, -235, -135, -54, 0, 110, 215, 330, 445].some(
        (nx) => Math.abs(x - nx) < 10,
      );
      if (!onNsRoad) {
        if (!isSignBufferZone(x, -331)) lampCoords.push([x, -331]);
        if (!isSignBufferZone(x, 189)) lampCoords.push([x, 189]);
      }
    }
    const lCount = lampCoords.length;
    const polesInst = new THREE.InstancedMesh(SHARED_GEO.cylinder, poleMat, lCount);
    const bulbsInst = new THREE.InstancedMesh(SHARED_GEO.sphere, bulbMat, lCount);
    for (let i = 0; i < lCount; i++) {
      const [lx, lz] = lampCoords[i];
      dummy.position.set(lx, 2.5, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.08, 5.0, 0.08);
      dummy.updateMatrix();
      polesInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 5.1, lz);
      dummy.scale.setScalar(0.28);
      dummy.updateMatrix();
      bulbsInst.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(polesInst);
    this.root.add(bulbsInst);
    this.legacyProceduralObjects.push(polesInst, bulbsInst);

    // 4. Procedural/Kenney parked city cars removed.
    // Authentic parked drivable Drive vehicles (Togg T10X, Ambulance, Fire Truck)
    // are mounted by applyAntakyaExtras().

    // 5. Habib-i Neccar & Amanos Mountain Silhouettes cleanly framing the 2 KM Valley (no slope clipping)
    const peakCount = 28;
    const mountainInst = new THREE.InstancedMesh(SHARED_GEO.cone, hillMat, peakCount);
    const snowCapInst = new THREE.InstancedMesh(SHARED_GEO.cone, hillSnowMat, peakCount);
    for (let i = 0; i < peakCount; i++) {
      const eastSide = i < 14;
      const mx = eastSide ? 730 + (i % 3) * 85 : -740 - (i % 3) * 85;
      const mz = -880 + (i % 14) * 132;
      const h = 88 + ((i * 23) % 62);
      const r = 138 + ((i * 19) % 52);

      dummy.position.set(mx, h * 0.45, mz);
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.scale.set(r, h, r);
      dummy.updateMatrix();
      mountainInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(mx, h * 0.78, mz);
      dummy.scale.set(r * 0.36, h * 0.28, r * 0.36);
      dummy.updateMatrix();
      snowCapInst.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(mountainInst);
    this.root.add(snowCapInst);
  }

  /**
   * 2 KM Antakya Bulvarları & Taş Köprüler üzerinde canlı hareket eden dolmuş, taksi ve şehir trafiği
   */
  private buildCityTraffic(textures: ProceduralTexturePack): void {
    const routes: THREE.Vector3[][] = [
      // Hat 1: Merkez Atatürk Bulvarı (kuzey-güney ana arter)
      [
        new THREE.Vector3(3.8, 0, -760),
        new THREE.Vector3(3.8, 0, 720),
        new THREE.Vector3(-3.8, 0, 720),
        new THREE.Vector3(-3.8, 0, -760),
      ],
      // Hat 2: Doğu Asi Kordonu + Batı Asi Kordonu + Taş Köprüler Ringi
      [
        new THREE.Vector3(-51.5, 0, -340),
        new THREE.Vector3(-51.5, 0, 180),
        new THREE.Vector3(-135, 0, 180),
        new THREE.Vector3(-135, 0, -340),
      ],
      // Hat 3: Cumhuriyet Meydanı - St. Pierre Doğu-Batı Bulvarı
      [
        new THREE.Vector3(-465, 0, -337),
        new THREE.Vector3(445, 0, -337),
        new THREE.Vector3(445, 0, -343),
        new THREE.Vector3(-465, 0, -343),
      ],
      // Hat 4: Merkez - Taş Köprü - Batı Konaklar - Habib-i Neccar Çemberi
      [
        new THREE.Vector3(330, 0, -60),
        new THREE.Vector3(-355, 0, -60),
        new THREE.Vector3(-355, 0, 183),
        new THREE.Vector3(330, 0, 183),
      ],
      // Hat 5: Harbiye Güney Bulvarı + Asi Köprüsü
      [
        new THREE.Vector3(-355, 0, 617),
        new THREE.Vector3(330, 0, 617),
        new THREE.Vector3(330, 0, 623),
        new THREE.Vector3(-355, 0, 623),
      ],
      // Hat 6: Kuzey Ulu Camii - Kaptan Paşa Loop
      [
        new THREE.Vector3(-465, 0, -697),
        new THREE.Vector3(445, 0, -697),
        new THREE.Vector3(445, 0, -703),
        new THREE.Vector3(-465, 0, -703),
      ],
      // Hat 7: Batı Antakya Yenişehir & Çevre Bulvarı Loop
      [
        new THREE.Vector3(-462, 0, -700),
        new THREE.Vector3(-462, 0, 620),
        new THREE.Vector3(-235, 0, 620),
        new THREE.Vector3(-235, 0, -700),
      ],
      // Hat 8: Doğu Antakya Saray & Kurtuluş Bulvarları Loop
      [
        new THREE.Vector3(110, 0, -700),
        new THREE.Vector3(110, 0, 620),
        new THREE.Vector3(330, 0, 620),
        new THREE.Vector3(330, 0, -700),
      ],
    ];

    // Sivil trafik: Togg T10X + Ford Transit + Nissan Qashqai + Toyota Supra MK4 (çeşitli modeller, daha az kopya!)
    const toggTrafficCount = 20;
    const toggRoutes = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 3, 4, 5, 6, 7, 1, 0, 2, 3, 7];
    const toggTs = [
      0.13, 0.61, 0.37, 0.82, 0.19, 0.74, 0.46, 0.28, 0.52, 0.09,
      0.67, 0.31, 0.91, 0.42, 0.58, 0.15, 0.455, 0.24, 0.49, 0.86,
    ];
    for (let i = 0; i < toggTrafficCount; i++) {
      const route = routes[toggRoutes[i % toggRoutes.length]];
      const rig: EmergencyVehicleRig = {
        group: new THREE.Group(),
        wheels: [],
        bodySlot: new THREE.Group(),
        kind: 'suv',
        isCustomMesh: false,
      };
      rig.group.add(rig.bodySlot);
      rig.group.visible = false;

      const startWp = (i * 3) % route.length;
      const nextWp = (startWp + 1) % route.length;
      const t = toggTs[i % toggTs.length];
      const pos = new THREE.Vector3().lerpVectors(route[startWp], route[nextWp], t);
      const dx = route[nextWp].x - route[startWp].x;
      const dz = route[nextWp].z - route[startWp].z;
      const yaw = Math.atan2(dx, dz);

      rig.group.position.copy(pos);
      rig.group.rotation.y = yaw;
      this.root.add(rig.group);

      this.trafficAgents.push({
        rig,
        waypoints: route,
        waypointIdx: nextWp,
        speed: 8.6 + (i % 4) * 0.45,
        pos,
        yaw,
      });
    }

    // Devriye araçları: Yalnızca Drive paketindeki Polis, Trafik Polisi, Yunus Motoru, 112 Ambulans ve 110 İtfaiye
    const patrolSpecs: Array<{
      kind: 'yunus' | 'police' | 'ambulance' | 'fire_truck';
      routeIdx: number;
      t: number;
      speed: number;
      startWp?: number;
    }> = [
      { kind: 'yunus', routeIdx: 0, startWp: 0, t: 0.46, speed: 10.6 },
      { kind: 'yunus', routeIdx: 0, startWp: 2, t: 0.56, speed: 10.2 },
      { kind: 'police', routeIdx: 0, startWp: 0, t: 0.34, speed: 9.2 },
      { kind: 'police', routeIdx: 0, startWp: 2, t: 0.68, speed: 9.0 },
      { kind: 'yunus', routeIdx: 1, startWp: 1, t: 0.41, speed: 10.6 },
      { kind: 'yunus', routeIdx: 2, startWp: 0, t: 0.19, speed: 10.4 },
      { kind: 'police', routeIdx: 2, startWp: 0, t: 0.33, speed: 9.4 },
      { kind: 'yunus', routeIdx: 3, startWp: 0, t: 0.55, speed: 10.2 },
      { kind: 'fire_truck', routeIdx: 3, startWp: 2, t: 0.19, speed: 8.4 },
      { kind: 'police', routeIdx: 5, startWp: 0, t: 0.63, speed: 9.5 },
      { kind: 'ambulance', routeIdx: 6, startWp: 0, t: 0.79, speed: 9.8 },
      { kind: 'ambulance', routeIdx: 7, startWp: 1, t: 0.26, speed: 9.6 },
      { kind: 'fire_truck', routeIdx: 7, startWp: 3, t: 0.71, speed: 8.2 },
    ];
    for (let i = 0; i < patrolSpecs.length; i++) {
      const ps = patrolSpecs[i];
      const route = routes[ps.routeIdx % routes.length];
      const rig: EmergencyVehicleRig = {
        group: new THREE.Group(),
        wheels: [],
        bodySlot: new THREE.Group(),
        kind: 'sedan',
        emergencyKind: ps.kind,
        isCustomMesh: false,
      };
      rig.group.add(rig.bodySlot);
      rig.group.visible = false;
      const startWp = (ps.startWp ?? i) % route.length;
      const nextWp = (startWp + 1) % route.length;
      const pos = new THREE.Vector3().lerpVectors(route[startWp], route[nextWp], ps.t);
      const dx = route[nextWp].x - route[startWp].x;
      const dz = route[nextWp].z - route[startWp].z;
      const yaw = Math.atan2(dx, dz);

      rig.group.position.copy(pos);
      rig.group.rotation.y = yaw;
      this.root.add(rig.group);
      this.trafficAgents.push({
        rig,
        waypoints: route,
        waypointIdx: nextWp,
        speed: ps.speed,
        pos,
        yaw,
      });
    }

    // Toplu taşıma araçları: Yalnızca Drive paketindeki Hatay Minibüs ve Yeşil Belediye Otobüsü
    const specialtySpecs: Array<{
      kind: 'minibus' | 'city_bus';
      routeIdx: number;
      t: number;
      speed: number;
      stopsAtBusStops?: boolean;
    }> = [
      { kind: 'minibus', routeIdx: 0, t: 0.14, speed: 8.6, stopsAtBusStops: true },
      { kind: 'minibus', routeIdx: 2, t: 0.84, speed: 8.4, stopsAtBusStops: true },
      { kind: 'minibus', routeIdx: 3, t: 0.36, speed: 8.2, stopsAtBusStops: true },
      { kind: 'city_bus', routeIdx: 0, t: 0.62, speed: 7.6, stopsAtBusStops: true },
      { kind: 'city_bus', routeIdx: 7, t: 0.88, speed: 7.8, stopsAtBusStops: true },
    ];
    for (let i = 0; i < specialtySpecs.length; i++) {
      const ss = specialtySpecs[i];
      const route = routes[ss.routeIdx % routes.length];
      const rig: EmergencyVehicleRig = {
        group: new THREE.Group(),
        wheels: [],
        bodySlot: new THREE.Group(),
        kind: 'sedan',
        specialtyKind: ss.kind,
        isCustomMesh: false,
      };
      rig.group.add(rig.bodySlot);
      rig.group.visible = false;
      const startWp = (i * 2) % route.length;
      const nextWp = (startWp + 1) % route.length;
      const pos = new THREE.Vector3().lerpVectors(route[startWp], route[nextWp], ss.t);
      const dx = route[nextWp].x - route[startWp].x;
      const dz = route[nextWp].z - route[startWp].z;
      const yaw = Math.atan2(dx, dz);

      rig.group.position.copy(pos);
      rig.group.rotation.y = yaw;
      this.root.add(rig.group);
      this.trafficAgents.push({
        rig,
        waypoints: route,
        waypointIdx: nextWp,
        speed: ss.speed,
        pos,
        yaw,
        stopsAtBusStops: ss.stopsAtBusStops,
        dwellTimer: 0,
        lastStopId: null,
      });
    }
    void textures;
    void buildYunusPoliceMotorcycle;
    void buildEmergencyCartoonVehicle;
    void buildCitySpecialtyVehicle;
    void buildCartoonCityVehicle;
    void buildObstacleModel;

    // Yaya Devriye Gezen Polis, Jandarma ve Hatay Büyükşehir Zabıtası
    const footSpecs: Array<{
      role: 'polis' | 'jandarma' | 'zabita';
      waypoints: THREE.Vector3[];
      label: string;
    }> = [
      {
        role: 'polis',
        waypoints: [
          new THREE.Vector3(10.2, 0, -24),
          new THREE.Vector3(10.2, 0, -96),
          new THREE.Vector3(-10.2, 0, -96),
          new THREE.Vector3(-10.2, 0, -24),
        ],
        label: 'Atatürk Bulvarı Polis Devriyesi',
      },
      {
        role: 'zabita',
        waypoints: [
          new THREE.Vector3(11.0, 0, 12),
          new THREE.Vector3(11.0, 0, 44),
          new THREE.Vector3(-11.0, 0, 44),
          new THREE.Vector3(-11.0, 0, 12),
        ],
        label: 'Hatay Büyükşehir Zabıta',
      },
      {
        role: 'jandarma',
        waypoints: [
          new THREE.Vector3(-254, 0, -326),
          new THREE.Vector3(-174, 0, -326),
          new THREE.Vector3(-174, 0, -354),
          new THREE.Vector3(-254, 0, -354),
        ],
        label: 'Cumhuriyet Meydanı Jandarma',
      },
      {
        role: 'polis',
        waypoints: [
          new THREE.Vector3(-190, 0, 136),
          new THREE.Vector3(-190, 0, 166),
          new THREE.Vector3(-238, 0, 166),
          new THREE.Vector3(-238, 0, 136),
        ],
        label: 'Tarihi Antakya Evleri Devriyesi',
      },
      {
        role: 'zabita',
        waypoints: [
          new THREE.Vector3(222, 0, 138),
          new THREE.Vector3(236, 0, 166),
          new THREE.Vector3(198, 0, 166),
          new THREE.Vector3(198, 0, 138),
        ],
        label: 'Habib-i Neccar Zabıta',
      },
      {
        role: 'jandarma',
        waypoints: [
          new THREE.Vector3(-248, 0, -74),
          new THREE.Vector3(-248, 0, -104),
          new THREE.Vector3(-272, 0, -104),
          new THREE.Vector3(-272, 0, -74),
        ],
        label: 'Jandarma Karakol Devriyesi',
      },
    ];
    // Foot-patrolling police removed: police, traffic police, and Yunus teams patrol via vehicles.
    void footSpecs;
  }

  /**
   * Replaces legacy procedural buildings/trees/lamps with the optimized neighborhood GLB pack
   * rendered via spatially bucketed `THREE.InstancedMesh`es for high frame rates.
   */
  public applyNeighborhoodPack(pack: LoadedNeighborhoodPack): void {
    if (this.disposed) return;
    this.pendingNeighborhoodPack = pack;
    if (!this.fullWorldBuilt) return;
    if (this.activeNeighborhoodPack === pack) return;

    // Tear down previous neighborhood batch if swapping to a new neighborhood scene pack
    if (this.neighborhoodBatches.length > 0) {
      for (const batch of this.neighborhoodBatches) {
        this.root.remove(batch.group);
      }
      disposeSpatialInstancedBatches(this.neighborhoodBatches);
      this.neighborhoodBatches = [];
    }
    if (this.neighborhoodColliders.length > 0) {
      const prevSet = new Set(this.neighborhoodColliders);
      const kept = this.colliders.filter((c) => !prevSet.has(c));
      this.colliders.length = 0;
      this.colliders.push(...kept);
      this.neighborhoodColliders.length = 0;
    }

    this.activeNeighborhoodPack = pack;

    // Hide legacy boxy procedural buildings, trees, lamps & indoor-only shoppers
    for (let i = 0; i < this.legacyProceduralObjects.length; i++) {
      this.legacyProceduralObjects[i].visible = false;
    }
    for (let i = 0; i < this.stylizedTreeSlots.length; i++) {
      this.stylizedTreeSlots[i].visible = false;
    }
    for (let i = 0; i < this.stylizedLanternSlots.length; i++) {
      this.stylizedLanternSlots[i].visible = false;
    }
    for (let i = 0; i < this.shoppers.length; i++) {
      this.shoppers[i].group.visible = false;
    }

    // Remove legacy building colliders so hidden buildings never leave invisible walls
    if (this.legacyProceduralColliders.size > 0) {
      const kept = this.colliders.filter((c) => !this.legacyProceduralColliders.has(c));
      this.colliders.length = 0;
      this.colliders.push(...kept);
    }

    const isAntakya = pack.def.id === 'antakya_hatay';

    // Harmonize sidewalk plazas & valley terrain with the active pack's authentic stone textures
    const plazaMat = this.weatherSurfaces.plazaMat;
    if (plazaMat) {
      if (isAntakya) {
        const stoneTex = createAntakyaLimestoneTexture(5, 5, 4);
        if (stoneTex) {
          plazaMat.map = stoneTex;
          this.ownedNeighborhoodTextures.push(stoneTex);
        }
        plazaMat.normalMap = null;
        plazaMat.roughnessMap = null;
        plazaMat.color.setHex(0xc9b698);
        plazaMat.roughness = 0.88;
        plazaMat.metalness = 0.0;
        plazaMat.envMapIntensity = 0.1;
      } else {
        const tileTex = createNeighborhoodSurfaceTextures(pack, 'Wall_2', 5, 5);
        if (tileTex.map) {
          plazaMat.map = tileTex.map;
          this.ownedNeighborhoodTextures.push(tileTex.map);
        }
        if (tileTex.normalMap) {
          plazaMat.normalMap = tileTex.normalMap;
          this.ownedNeighborhoodTextures.push(tileTex.normalMap);
        }
        plazaMat.roughnessMap = null;
        plazaMat.color.setHex(0xd4d0c8);
        plazaMat.roughness = 0.88;
        plazaMat.metalness = 0.0;
        plazaMat.envMapIntensity = 0.12;
      }
      plazaMat.needsUpdate = true;
    }
    const terrainMat = this.weatherSurfaces.terrainMat;
    if (terrainMat) {
      if (isAntakya) {
        const stoneTex = createAntakyaLimestoneTexture(72, 72, 4);
        if (stoneTex) {
          terrainMat.map = stoneTex;
          this.ownedNeighborhoodTextures.push(stoneTex);
        }
        terrainMat.normalMap = null;
        terrainMat.color.setHex(0xcab99c);
        terrainMat.roughness = 0.9;
        terrainMat.metalness = 0.0;
        terrainMat.envMapIntensity = 0.1;
      } else {
        const concTex = createNeighborhoodSurfaceTextures(pack, 'Wall_1', 60, 60);
        if (concTex.map) {
          terrainMat.map = concTex.map;
          this.ownedNeighborhoodTextures.push(concTex.map);
        }
        if (concTex.normalMap) {
          terrainMat.normalMap = concTex.normalMap;
          this.ownedNeighborhoodTextures.push(concTex.normalMap);
        }
        terrainMat.color.setHex(0x88909c);
        terrainMat.roughness = 0.9;
        terrainMat.metalness = 0.0;
        terrainMat.envMapIntensity = 0.1;
      }
      terrainMat.needsUpdate = true;
    }
    const asphaltMat = this.weatherSurfaces.asphaltMat;
    if (asphaltMat) {
      asphaltMat.color.setHex(isAntakya ? 0x5c636e : 0x626872);
      asphaltMat.roughness = 0.84;
      asphaltMat.metalness = 0.04;
      asphaltMat.envMapIntensity = 0.14;
      asphaltMat.needsUpdate = true;
    }
    const intersectionMat = this.weatherSurfaces.intersectionMat;
    if (intersectionMat) {
      intersectionMat.color.setHex(isAntakya ? 0x5c636e : 0x626872);
      intersectionMat.roughness = 0.84;
      intersectionMat.metalness = 0.04;
      intersectionMat.envMapIntensity = 0.14;
      intersectionMat.needsUpdate = true;
    }

    // Keep core playable corridors, kept monuments, playgrounds, transit & emergency vehicle bays clear
    const exclusions: ExclusionBox[] = [
      [-14.2, 14.2, -920, 920], // Atatürk Bulvarı central avenue, sidewalks & spawn corridor
      [-560, 560, TRAM_CORRIDOR_Z - 11.5, TRAM_CORRIDOR_Z + 11.5], // Tramway corridor
      [11, 25, -48, 48], // Historic cobblestone bazaar pedestrian lane
      [16, 32, 38, 54], // Compact Taş Su Kaynağı corner alley intersection pocket
      [-318, -238, -334, -294], // Cumhuriyet Meydanı: Hatay Meclis Binası + Atatürk Anıtı plaza
      [25, 86, -195, -168], // Gündüz Caddesi BİM · ŞOK · A101 chain supermarkets
      [-198, -170, -382, -354], // 6 Şubat Anıtı plaza
      [112, 208, 580, 735], // Harbiye Waterfall & park
      [60, 96, 74, 158], // Central children's playground & gazebos
      [-228, -141, -53, 54], // West Asi park
      [-310, -280, -412, -384], // North playground
      // Parked emergency drivable vehicle bays
      [-20, -9, -95, -81], // PTT van
      [10, 22, -95, -81], // Police & traffic police patrol bay
      [9.5, 20, -75, -67], // NE corner plaza for parked Yunus motorcycles & traffic officer
      [-256, -244, -95, -81], // Jandarma
      [226, 238, -95, -81], // Fire truck
      [226, 238, -33, -19], // Ambulance
      // Flagpoles
      [-280, -272, -328, -320],
      [-216, -208, -328, -320],
      [-18, -10, -82, -74],
      [10, 18, -82, -74],
    ];
    for (const bs of BUS_STOPS) {
      exclusions.push([bs.x - 6, bs.x + 6, bs.z - 6, bs.z + 6]);
    }
    for (const st of TRAM_STATIONS) {
      exclusions.push([st.x - 16, st.x + 16, st.z - 10, st.z + 10]);
    }

    const placements = planFreeRoamNeighborhood(this.neighborhoodBlockSpecs, exclusions, {
      scene: pack.def,
      buildingScale: isAntakya ? 1.0 : 1.12,
    });

    this.neighborhoodBatches = buildSpatialInstancedNeighborhood(pack, placements, isAntakya ? 180 : 240, {
      receiveShadows: true,
      castWallShadows: false,
    });
    for (const batch of this.neighborhoodBatches) {
      this.root.add(batch.group);
    }

    if (isAntakya) {
      void this.spawnHatayFreeRoamNpcs();
      void this.applyAntakyaExtras();
    }

    // Add tight AABB colliders for buildings & decorative parked cars
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      if (!p.addCollider) continue;
      const box = getPlacementFootprint(p, pack.def);
      const shrink = p.category === 'building' ? 0.25 : 0.1;
      const collider: WorldAabb = {
        minX: box.minX + shrink,
        maxX: box.maxX - shrink,
        minZ: box.minZ + shrink,
        maxZ: box.maxZ - shrink,
      };
      this.colliders.push(collider);
      this.neighborhoodColliders.push(collider);
    }

    this.indexStaticColliders();
    this.ensureParkedCarWallClearances();
    this.updateStaticCellVisibility(
      new THREE.Vector3(this.lastNeighborhoodFocusX, 0, this.lastNeighborhoodFocusZ),
    );
  }

  /**
   * Hydrates every bus-stop waiter with the new rigged Hatay female/male NPCs (replacing boxy
   * fallback figures) and spawns 16 walking & jogging Hatay citizens along Atatürk Bulvarı,
   * Kurtuluş Caddesi, and both Habib-i Neccar Camii courtyards.
   */
  private async spawnHatayFreeRoamNpcs(): Promise<void> {
    if (this.hatayCrowdSpawned || this.disposed) return;
    this.hatayCrowdSpawned = true;

    // 1. Hydrate ALL bus-stop waiters with diverse Drive NPC models (female, male + 5 new winter citizens)
    const waiterVariants: readonly HatayNpcVariant[] = [
      'female',
      'winter_char',
      'male',
      'winter_char_1',
      'winter_char_2',
      'winter_char_3',
      'winter_char_4',
    ];
    for (let sIdx = 0; sIdx < this.busStops.length; sIdx++) {
      const stop = this.busStops[sIdx];
      for (let wIdx = 0; wIdx < stop.waiters.length; wIdx++) {
        if (this.disposed) return;
        const waiter = stop.waiters[wIdx];
        if (waiter.glbCtrl?.active) continue;
        const variant = waiterVariants[(sIdx * 2 + wIdx) % waiterVariants.length];
        const built = await spawnHatayNpcInstance(variant, {
          initialState: wIdx % 2 === 1 ? 'talk' : 'idle',
          phaseOffset: ((sIdx * 0.37 + wIdx * 0.51) % 1),
          castShadow: false,
        });
        if (!built || this.disposed) {
          built?.controller.dispose();
          continue;
        }
        waiter.fallbackBody.visible = false;
        waiter.visualSlot.clear();
        waiter.visualSlot.add(built.mountGroup);
        waiter.glbCtrl = built.controller;
      }
    }

    // 2. Diverse walking crowd mixing rigged female/male + all 5 new Drive winter cartoon NPCs
    const routes: ReadonlyArray<{
      variant: HatayNpcVariant;
      ax: number;
      az: number;
      bx: number;
      bz: number;
      speed: number;
      startT?: number;
      yawOverride?: number;
    }> = [
      // Atatürk Bulvarı & hero Habib-i Neccar Camii sidewalks (kept clear of bus-stop shelter at x=9.2,z=-48)
      { variant: 'winter_char', ax: -11.2, az: -52, bx: -11.2, bz: -12, speed: 1.38, startT: 0.18 },
      { variant: 'winter_char_1', ax: 12.6, az: -62, bx: 12.6, bz: -28, speed: 1.32, startT: 0.35 },
      { variant: 'female', ax: 13.4, az: -42, bx: 13.4, bz: 10, speed: 1.36, startT: 0.12 },
      { variant: 'winter_char_2', ax: -10.8, az: -78, bx: -10.8, bz: -42, speed: 1.34, startT: 0.62 },
      { variant: 'winter_char_3', ax: -10.8, az: -158, bx: -10.8, bz: -96, speed: 1.36, startT: 0.45 },
      { variant: 'male', ax: -10.5, az: -182, bx: -10.5, bz: -120, speed: 1.46, startT: 0.3 },
      { variant: 'winter_char_4', ax: 11.8, az: -138, bx: 11.8, bz: -108, speed: 1.32, startT: 0.35 },
      { variant: 'female', ax: 13.2, az: -108, bx: 13.2, bz: -138, speed: 1.4, startT: 0.55 },
      { variant: 'winter_char', ax: -10.7, az: -4, bx: -10.7, bz: 48, speed: 1.36, startT: 0.4 },
      { variant: 'winter_char_2', ax: 10.6, az: 78, bx: 10.6, bz: 152, speed: 1.38, startT: 0.2 },
      // East Quarter & Gündüz Caddesi shoppers
      { variant: 'winter_char_3', ax: 226.5, az: 124, bx: 226.5, bz: 162, speed: 1.34, startT: 0.3 },
      { variant: 'winter_char_4', ax: 229.0, az: 160, bx: 229.0, bz: 128, speed: 1.36, startT: 0.6 },
      { variant: 'winter_char_1', ax: 30, az: -192.2, bx: 62, bz: -192.2, speed: 1.32, startT: 0.28 },
      { variant: 'male', ax: 78, az: -192.2, bx: 46, bz: -192.2, speed: 1.42, startT: 0.36 },
      // Strictly ONE künefe character (`hatay_runner_defne.glb` actually holds the künefe tray!)
      // standing behind the red/white künefe cart at (21, 0, -46) right behind Atatürk Bulvarı bus stop.
      {
        variant: 'runner_defne',
        ax: 22.05,
        az: -47.05,
        bx: 22.05,
        bz: -47.05,
        speed: 0,
        startT: 0,
        yawOverride: -Math.PI * 0.25,
      },
    ];

    for (let i = 0; i < routes.length; i++) {
      if (this.disposed) return;
      const r = routes[i];
      const isStationary = r.speed <= 0.01;
      const built = await spawnHatayNpcInstance(r.variant, {
        initialState: isStationary ? 'idle' : 'walk',
        phaseOffset: (i * 0.23) % 1,
        castShadow: false,
      });
      if (!built || this.disposed) {
        built?.controller.dispose();
        continue;
      }
      const t = r.startT ?? 0.2;
      const sx = r.ax + (r.bx - r.ax) * t;
      const sz = r.az + (r.bz - r.az) * t;
      built.mountGroup.position.set(sx, 0.04, sz);
      built.mountGroup.rotation.y =
        r.yawOverride !== undefined
          ? r.yawOverride
          : isStationary
            ? sx < 0
              ? Math.PI * 0.5
              : -Math.PI * 0.5
            : Math.atan2(r.bx - r.ax, r.bz - r.az);
      this.root.add(built.mountGroup);
      this.resolveStaticColliders(built.mountGroup.position, 0.48);
      this.hatayCrowdNpcs.push({
        group: built.mountGroup,
        ctrl: built.controller,
        ax: r.ax,
        az: r.az,
        bx: r.bx,
        bz: r.bz,
        toB: true,
        speed: r.speed,
        pauseTimer: 0,
        pauseState: i % 3 === 0 ? 'talk' : 'idle',
        midPauseCooldown: 16 + ((i * 5) % 13),
        pauseCount: 0,
        avoidSign: i % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
      });
    }

    if (typeof document !== 'undefined' && !this.disposed) {
      document.body.dataset.hatayNpcs = 'ready';
    }
  }

  /**
   * Loads the 9 authentic optimized Antakya extras (Atatürk Anıtı, Hatay Meclis Binası,
   * BİM/ŞOK/A101, Turkish police & traffic police cars, 1-rider and 2-rider Yunus motorcycles)
   * and mounts them in Free Roam without blocking first paint.
   */
  private async applyAntakyaExtras(): Promise<void> {
    if (this.antakyaExtrasApplied || this.disposed) return;
    this.antakyaExtrasApplied = true;

    const [pack, packV2, vehiclesPack] = await Promise.all([
      loadAntakyaExtrasPack(),
      loadAntakyaExtrasV2Pack(),
      loadDriveVehiclesPack(),
      preloadHatayTrafficOfficer(),
    ]);
    if ((!pack && !packV2 && !vehiclesPack) || this.disposed) return;

    const mountLandmark = (
      name: 'ataturk_monument' | 'hatay_parliament' | 'bim_market' | 'sok_market' | 'a101_market',
      x: number,
      y: number,
      z: number,
      rotY: number,
      collider: WorldAabb,
      range = 320,
    ): void => {
      if (!pack) return;
      const obj = cloneAntakyaExtraMesh(pack, name, { castShadow: false, receiveShadow: true });
      if (!obj) return;
      obj.position.set(x, y, z);
      obj.rotation.y = rotY;
      this.addToStaticCell(obj, x, z, range);
      this.antakyaExtraObjects.push(obj);
      this.colliders.push(collider);
      this.antakyaExtraColliders.push(collider);
    };

    // Cumhuriyet Meydanı: Atatürk Anıtı + Tarihi Hatay Meclis Binası (facing -Z toward boulevard)
    mountLandmark(
      'ataturk_monument',
      -260,
      0.02,
      -314,
      Math.PI,
      { minX: -265.2, maxX: -254.8, minZ: -319.2, maxZ: -308.8 },
    );
    if (this.legacyAtaturkMonument) {
      this.legacyAtaturkMonument.visible = false;
    }
    mountLandmark(
      'hatay_parliament',
      -300,
      0,
      -312,
      Math.PI,
      { minX: -312.5, maxX: -287.5, minZ: -324.5, maxZ: -299.5 },
    );

    // Gündüz Caddesi chain supermarkets: BİM · ŞOK · A101 (facing -Z toward tramway)
    mountLandmark(
      'bim_market',
      36,
      0,
      -181,
      Math.PI,
      { minX: 28.6, maxX: 43.4, minZ: -189.9, maxZ: -172.1 },
    );
    mountLandmark(
      'sok_market',
      54,
      0,
      -181,
      Math.PI,
      { minX: 46.7, maxX: 61.3, minZ: -189.0, maxZ: -173.0 },
    );
    mountLandmark(
      'a101_market',
      73,
      0,
      -181,
      Math.PI,
      { minX: 64.6, maxX: 81.4, minZ: -189.3, maxZ: -172.7 },
    );

    this.indexStaticColliders();

    // Clear any pre-existing decorative parked city cars sitting inside the new landmark/market footprints
    for (const car of this.drivableCars) {
      if (!car.id.startsWith('parked_city_')) continue;
      const inPlaza = car.x >= -318 && car.x <= -238 && car.z >= -334 && car.z <= -290;
      const inMarkets = car.x >= 20 && car.x <= 88 && car.z >= -193 && car.z <= -160;
      if (inPlaza || inMarkets) {
        car.rig.group.visible = false;
        car.x = 9999;
        car.z = 9999;
        car.pos.set(9999, -50, 9999);
      }
    }

    // Upgrade existing parked police, fire_truck & ambulance rigs
    for (const rig of this.parkedEmergencyRigs) {
      if (rig.emergencyKind === 'police' && pack) {
        const visual = buildAntakyaPoliceCarVisual(pack, 'police');
        if (visual) applyAntakyaVehicleVisualToRig(rig, visual);
      } else if (rig.emergencyKind === 'fire_truck' && packV2) {
        const visual = buildAntakyaV2VehicleVisual(packV2, 'fire_truck');
        if (visual) applyAntakyaV2VehicleVisualToRig(rig, visual);
      } else if (rig.emergencyKind === 'ambulance' && packV2) {
        const visual = buildAntakyaV2VehicleVisual(packV2, 'hospital_ambulance');
        if (visual) applyAntakyaV2VehicleVisualToRig(rig, visual);
      }
    }

    // Upgrade patrolling emergency cars, Yunus motorcycles, Hatay buses, minibuses & DIVERSE civilian fleet
    let policePatrolIdx = 0;
    let yunusPatrolIdx = 0;
    let civIdx = 0;
    const civRotation: ReadonlyArray<DriveVehicleKind | 'togg_t10x'> = [
      'ford_transit',
      'nissan_qashqai',
      'toyota_supra_mk4',
      'togg_t10x',
    ];
    for (const agent of this.trafficAgents) {
      if (agent.rig.emergencyKind === 'police' && pack) {
        const kind = policePatrolIdx % 2 === 0 ? 'police' : 'traffic_police';
        policePatrolIdx++;
        agent.label = kind === 'police' ? 'Polis Devriye Aracı' : 'Trafik Polisi Aracı';
        const visual = buildAntakyaPoliceCarVisual(pack, kind);
        if (visual) {
          applyAntakyaVehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
        }
      } else if (agent.rig.emergencyKind === 'yunus' && pack) {
        const riders: 1 | 2 = yunusPatrolIdx % 2 === 0 ? 1 : 2;
        yunusPatrolIdx++;
        agent.label = riders === 2 ? 'Yunus Ekip Motoru (2 Polis)' : 'Yunus Motoru';
        const visual = buildAntakyaYunusVisual(pack, riders);
        if (visual) {
          applyAntakyaVehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
          this.yunusVehicleVisuals.push({
            visual,
            agent,
            phase: yunusPatrolIdx * 1.37,
          });
          if (visual.passengerMesh) {
            this.yunusPassengers.push({
              mesh: visual.passengerMesh,
              phase: yunusPatrolIdx * 1.37,
            });
          }
        }
      } else if (agent.rig.emergencyKind === 'fire_truck' && packV2) {
        agent.label = 'İtfaiye 110';
        const visual = buildAntakyaV2VehicleVisual(packV2, 'fire_truck');
        if (visual) {
          applyAntakyaV2VehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
        }
      } else if (agent.rig.emergencyKind === 'ambulance' && packV2) {
        agent.label = '112 Ambulans';
        const visual = buildAntakyaV2VehicleVisual(packV2, 'hospital_ambulance');
        if (visual) {
          applyAntakyaV2VehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
        }
      } else if (agent.rig.specialtyKind === 'city_bus' && packV2) {
        agent.label = 'Hatay Belediye Otobüsü';
        const visual = buildAntakyaV2VehicleVisual(packV2, 'green_bus');
        if (visual) {
          applyAntakyaV2VehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
        }
      } else if (agent.rig.specialtyKind === 'minibus' && packV2) {
        agent.label = 'Hatay Minibüs';
        const visual = buildAntakyaV2VehicleVisual(packV2, 'minibus');
        if (visual) {
          applyAntakyaV2VehicleVisualToRig(agent.rig, visual);
          agent.rig.group.visible = true;
        }
      } else if (agent.rig.kind === 'suv' && !agent.rig.emergencyKind && !agent.rig.specialtyKind) {
        const pick = civRotation[civIdx % civRotation.length];
        civIdx++;
        if (pick !== 'togg_t10x' && vehiclesPack) {
          const visual = buildDriveVehicleVisual(vehiclesPack, pick);
          if (visual) {
            applyDriveVehicleVisualToRig(agent.rig, visual);
            agent.label = DRIVE_VEHICLE_LABELS[pick];
            agent.rig.group.visible = true;
            continue;
          }
        }
        if (packV2) {
          const visual = buildAntakyaV2VehicleVisual(packV2, 'togg_t10x');
          if (visual) {
            applyAntakyaV2VehicleVisualToRig(agent.rig, visual);
            agent.label = 'Togg T10X';
            agent.rig.group.visible = true;
          }
        }
      }
    }

    // Upgrade Gündüz Caddesi trams with the authentic new Drive Hatay Tram GLB
    if (vehiclesPack) {
      for (const tram of this.trams) {
        const tramVis = buildDriveTramVisual(vehiclesPack);
        if (!tramVis) break;
        tram.group.clear();
        tram.group.add(tramVis);
        tram.wheels = [];
      }
      if (this.playerExpressTram) {
        const shuttleVis = buildDriveTramVisual(vehiclesPack);
        if (shuttleVis) {
          this.playerExpressTram.group.clear();
          this.playerExpressTram.group.add(shuttleVis);
          this.playerExpressTram.wheels = [];
        }
      }
    }

    // Spawn parked & drivable authentic police, traffic police, solo Yunus, and duo Yunus vehicles
    const spawnParkedExtra = (
      kind: 'police' | 'traffic_police' | 'yunus_solo' | 'yunus_duo',
      x: number,
      z: number,
      yaw: number,
      label: string,
    ): void => {
      if (!pack) return;
      const visual =
        kind === 'yunus_solo'
          ? buildAntakyaYunusVisual(pack, 1)
          : kind === 'yunus_duo'
            ? buildAntakyaYunusVisual(pack, 2)
            : buildAntakyaPoliceCarVisual(pack, kind);
      if (!visual) return;

      const group = new THREE.Group();
      const bodySlot = new THREE.Group();
      bodySlot.add(visual.group);
      group.add(bodySlot);
      group.position.set(x, 0.02, z);
      group.rotation.y = yaw;

      const isYunus = kind === 'yunus_solo' || kind === 'yunus_duo';
      const rig: EmergencyVehicleRig = {
        group,
        wheels: [],
        bodySlot,
        kind: 'sedan',
        emergencyKind: isYunus ? 'yunus' : 'police',
        lightbarA: visual.lightbarA,
        lightbarB: visual.lightbarB,
        isCustomMesh: true,
      };

      this.addToStaticCell(group, x, z, 235);
      this.antakyaExtraObjects.push(group);
      this.parkedEmergencyRigs.push(rig);
      if (visual.passengerMesh) {
        this.yunusPassengers.push({
          mesh: visual.passengerMesh,
          phase: this.yunusPassengers.length * 1.13,
        });
      }
      this.drivableCars.push({
        id: `parked_antakya_${this.drivableCars.length}`,
        label,
        x,
        z,
        rig,
        pos: new THREE.Vector3(x, 0.02, z),
        yaw,
        speed: 0,
        steerAngle: 0,
        isReversing: false,
        isDriven: false,
      });
    };

    // All Yunus motorcycles, police, and traffic police cars now actively patrol along city routes
    // (removed static frozen parked duplicates at Atatürk Bulvarı & Cumhuriyet Meydanı).
    void spawnParkedExtra;

    // Batch 2 (antakya_extras_v2.glb): 8 Direction Signposts + Parked Drivable Togg T10X, Green Bus, Minibus, Fire Truck & Ambulance
    if (packV2 && !this.disposed) {
      const signpostCoords: ReadonlyArray<[number, number, number]> = [
        [-8.0, -52.5, 0.25], // Atatürk Bulvarı spawn west corner
        [9.6, -52.5, -0.35], // Atatürk Bulvarı spawn east corner
        [-269.0, -321.5, 0.28], // Cumhuriyet Meydanı beside Atatürk Anıtı plaza steps (clear of flagpole)
        [25.5, -192.5, 0.12], // Gündüz Caddesi BİM · ŞOK · A101 entrance
        [-60.5, -52.0, -Math.PI / 2], // Taş Köprü east head
        [-116.5, -52.0, Math.PI / 2], // Taş Köprü west head
        [222.0, 146.0, -0.8], // Habib-i Neccar Camii courtyard
        [136.0, 622.0, 0.2], // Harbiye Şelale & Park entrance
      ];
      for (const [sx, sz, srot] of signpostCoords) {
        const post = cloneAntakyaExtraV2Mesh(packV2, 'direction_signpost', {
          castShadow: false,
          receiveShadow: true,
        });
        if (!post) continue;
        post.position.set(sx, 0.04, sz);
        post.rotation.y = srot;
        this.addToStaticCell(post, sx, sz, 280);
        this.antakyaExtraObjects.push(post);
      }

      const spawnParkedV2 = (
        kind: 'fire_truck' | 'green_bus' | 'hospital_ambulance' | 'minibus' | 'togg_t10x',
        x: number,
        z: number,
        yaw: number,
        label: string,
      ): void => {
        const visual = buildAntakyaV2VehicleVisual(packV2, kind);
        if (!visual) return;
        const group = new THREE.Group();
        const bodySlot = new THREE.Group();
        bodySlot.add(visual.group);
        group.add(bodySlot);
        group.position.set(x, 0.02, z);
        group.rotation.y = yaw;
        const rig: EmergencyVehicleRig = {
          group,
          wheels: [],
          bodySlot,
          kind: kind === 'togg_t10x' ? 'suv' : 'sedan',
          emergencyKind:
            kind === 'fire_truck'
              ? 'fire_truck'
              : kind === 'hospital_ambulance'
                ? 'ambulance'
                : undefined,
          specialtyKind:
            kind === 'green_bus'
              ? 'city_bus'
              : kind === 'minibus'
                ? 'minibus'
                : undefined,
          lightbarA: visual.lightbarA,
          lightbarB: visual.lightbarB,
          isCustomMesh: true,
        };
        this.addToStaticCell(group, x, z, 260);
        this.antakyaExtraObjects.push(group);
        if (rig.emergencyKind) {
          this.parkedEmergencyRigs.push(rig);
        }
        this.drivableCars.push({
          id: `parked_antakya_v2_${this.drivableCars.length}`,
          label,
          x,
          z,
          rig,
          pos: new THREE.Vector3(x, 0.02, z),
          yaw,
          speed: 0,
          steerAngle: 0,
          isReversing: false,
          isDriven: false,
        });
      };

      // Atatürk Bulvarı spawn vista: keep ONLY the drivable Togg T10X SUV parked neatly off-lane;
      // Hatay Belediyesi green buses & minibuses actively drive along the boulevard routes!
      spawnParkedV2('togg_t10x', -6.6, -49.5, 0.22, 'Togg T10X (Anadolu Mavi)');

      // Cumhuriyet Meydanı (Atatürk Anıtı & Hatay Meclis) emergency bays & showcase SUV
      spawnParkedV2('togg_t10x', -252.5, -327.8, -Math.PI * 0.78, 'Togg T10X (Cumhuriyet Meydanı)');
      spawnParkedV2('hospital_ambulance', -241.0, -327.5, -Math.PI * 0.72, '112 Hatay Hastanesi Ambulans');
      spawnParkedV2('fire_truck', -294.5, -327.5, Math.PI * 0.78, 'Hatay İtfaiye 110 Aracı');

      // Gündüz Caddesi BİM · ŞOK · A101 front display & key landmark parked Drive SUVs
      spawnParkedV2('togg_t10x', 63.5, -193.5, -Math.PI * 0.58, 'Togg T10X (Gündüz Caddesi)');
      spawnParkedV2('togg_t10x', 208.0, 146.0, -Math.PI * 0.5, 'Togg T10X (Habib-i Neccar)');
      spawnParkedV2('togg_t10x', 128.0, 622.0, 0.25, 'Togg T10X (Harbiye)');

      if (typeof document !== 'undefined' && !this.disposed) {
        document.body.dataset.antakyaExtrasV2 = 'ready';
      }
    }

    // Spawn parked & drivable new Drive vehicles (Toyota Supra MK4, Nissan Qashqai, Ford Transit)
    if (vehiclesPack && !this.disposed) {
      const spawnParkedDrive = (
        kind: DriveVehicleKind,
        x: number,
        z: number,
        yaw: number,
        label: string,
      ): void => {
        const visual = buildDriveVehicleVisual(vehiclesPack, kind);
        if (!visual) return;
        const group = new THREE.Group();
        const bodySlot = new THREE.Group();
        bodySlot.add(visual.group);
        group.add(bodySlot);
        group.position.set(x, 0.02, z);
        group.rotation.y = yaw;
        const rig: EmergencyVehicleRig = {
          group,
          wheels: [],
          bodySlot,
          kind: kind === 'nissan_qashqai' ? 'suv' : 'sedan',
          isCustomMesh: true,
        };
        this.addToStaticCell(group, x, z, 260);
        this.antakyaExtraObjects.push(group);
        this.drivableCars.push({
          id: `parked_drive_${kind}_${this.drivableCars.length}`,
          label,
          x,
          z,
          rig,
          pos: new THREE.Vector3(x, 0.02, z),
          yaw,
          speed: 0,
          steerAngle: 0,
          isReversing: false,
          isDriven: false,
        });
      };

      // Atatürk Bulvarı spawn area: drive Supra MK4 & Qashqai immediately!
      spawnParkedDrive('toyota_supra_mk4', 6.2, -41.5, -0.18, 'Toyota Supra MK4 (Kırmızı Spor)');
      spawnParkedDrive('nissan_qashqai', -6.8, -58.5, 0.14, 'Nissan Qashqai SUV (Metalik Mavi)');
      spawnParkedDrive('ford_transit', 42.5, -195.5, -Math.PI * 0.5, 'Ford Transit (Gündüz Cad.)');
      spawnParkedDrive('ford_transit', -266.0, -327.8, Math.PI * 0.85, 'Ford Transit (Cumhuriyet Meydanı)');
      spawnParkedDrive('toyota_supra_mk4', 214.0, 146.0, -Math.PI * 0.45, 'Toyota Supra MK4 (Habib-i Neccar)');
      spawnParkedDrive('nissan_qashqai', 54.5, -195.0, -Math.PI * 0.52, 'Nissan Qashqai (Gündüz Cad.)');
    }

    // Mount 4 live Antakya Police Control Checkpoints (Trafik + Yunus + Asayiş Sivil)
    if (!this.policeCheckpoints && !this.disposed) {
      this.policeCheckpoints = new PoliceCheckpointSystem(pack);
      this.root.add(this.policeCheckpoints.root);
    }

    // Spawn active city foot patrols driven by Asayiş / Sivil Polis & Trafik Polisi
    void this.spawnAsayisFootPatrols();

    this.updateStaticCellVisibility(
      new THREE.Vector3(this.lastNeighborhoodFocusX, 0, this.lastNeighborhoodFocusZ),
    );

    if (typeof document !== 'undefined' && !this.disposed) {
      document.body.dataset.antakyaExtras = 'ready';
    }
  }

  private async spawnAsayisFootPatrols(): Promise<void> {
    if (this.asayisPatrolsSpawned || this.disposed) return;
    this.asayisPatrolsSpawned = true;
    const patrolRoutes: Array<{
      role: 'police_civilian';
      label: string;
      speed: number;
      waypoints: THREE.Vector3[];
    }> = [
      {
        role: 'police_civilian',
        label: 'Atatürk Bulvarı Güney Asayiş Devriye',
        speed: 1.42,
        waypoints: [
          new THREE.Vector3(12.2, 0, -28),
          new THREE.Vector3(12.2, 0, 26),
          new THREE.Vector3(12.2, 0, -28),
        ],
      },
      {
        role: 'police_civilian',
        label: 'Atatürk Bulvarı Batı Sivil Polis',
        speed: 1.38,
        waypoints: [
          new THREE.Vector3(-12.2, 0, -44),
          new THREE.Vector3(-12.2, 0, 18),
          new THREE.Vector3(-12.2, 0, -44),
        ],
      },
      {
        role: 'police_civilian',
        label: 'BİM-ŞOK-A101 Asayiş Ekibi',
        speed: 1.4,
        waypoints: [
          new THREE.Vector3(76, 0, -191.5),
          new THREE.Vector3(32, 0, -191.5),
          new THREE.Vector3(76, 0, -191.5),
        ],
      },
      {
        role: 'police_civilian',
        label: 'Cumhuriyet Meydanı Sivil Devriye',
        speed: 1.44,
        waypoints: [
          new THREE.Vector3(-254, 0, -324),
          new THREE.Vector3(-196, 0, -324),
          new THREE.Vector3(-254, 0, -324),
        ],
      },
      {
        role: 'police_civilian',
        label: 'Habib-i Neccar Asayiş Ekibi',
        speed: 1.4,
        waypoints: [
          new THREE.Vector3(204, 0, 138),
          new THREE.Vector3(234, 0, 162),
          new THREE.Vector3(204, 0, 162),
        ],
      },
    ];

    for (let i = 0; i < patrolRoutes.length; i++) {
      if (this.disposed) return;
      const spec = patrolRoutes[i];
      const built = await spawnHatayNpcInstance(spec.role, {
        targetHeight: 1.85,
        initialState: 'walk',
        phaseOffset: (i * 0.29) % 1,
        castShadow: false,
      });
      if (!built || this.disposed) {
        built?.controller.dispose();
        continue;
      }
      const start = spec.waypoints[0].clone();
      this.resolveStaticColliders(start, 0.48);
      const next = spec.waypoints[1];
      const yaw = Math.atan2(next.x - start.x, next.z - start.z);
      built.mountGroup.position.copy(start);
      built.mountGroup.rotation.y = yaw;
      this.root.add(built.mountGroup);
      this.asayisPatrolAgents.push({
        group: built.mountGroup,
        ctrl: built.controller,
        waypoints: spec.waypoints,
        waypointIdx: 1,
        pos: start,
        yaw,
        speed: spec.speed,
        label: spec.label,
        avoidSign: i % 2 === 0 ? 1 : -1,
        stuckTimer: 0,
      });
    }
  }

  private pickInteractiveLookTarget(
    pos: THREE.Vector3,
    focusPos: THREE.Vector3,
    seed: number,
    checkTraffic: boolean,
  ): THREE.Vector3 | null {
    const slot = Math.floor(this.simClockSec * 0.44 + seed * 11.3) % 4;
    if (slot === 0 || slot === 2) {
      const dx = focusPos.x - pos.x;
      const dz = focusPos.z - pos.z;
      if (dx * dx + dz * dz <= 12.5 * 12.5) {
        this._tmpLookTarget.set(focusPos.x, focusPos.y + 1.48, focusPos.z);
        return this._tmpLookTarget;
      }
    }
    if (checkTraffic && slot === 1) {
      let bestDistSq = 15.5 * 15.5;
      let bestCar: CityTrafficAgent | null = null;
      for (let i = 0; i < this.trafficAgents.length; i++) {
        const car = this.trafficAgents[i];
        if (!car.rig.group.visible) continue;
        const dx = car.pos.x - pos.x;
        const dz = car.pos.z - pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 4 && dSq < bestDistSq) {
          bestDistSq = dSq;
          bestCar = car;
        }
      }
      if (bestCar) {
        this._tmpLookTarget.set(bestCar.pos.x, bestCar.pos.y + 1.15, bestCar.pos.z);
        return this._tmpLookTarget;
      }
    }
    return null;
  }

  private updateHatayCrowdNpcs(dt: number, focusPos: THREE.Vector3, animStepMod: boolean): void {
    if (
      this.hatayCrowdNpcs.length === 0 &&
      this.antakyaTrafficOfficers.length === 0 &&
      this.yunusPassengers.length === 0 &&
      this.yunusVehicleVisuals.length === 0
    ) {
      return;
    }

    for (let i = 0; i < this.hatayCrowdNpcs.length; i++) {
      const npc = this.hatayCrowdNpcs[i];
      const pos = npc.group.position;
      const dxF = pos.x - focusPos.x;
      const dzF = pos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(dxF * dxF + dzF * dzF);
      npc.group.visible = lod !== 'hidden';
      if (lod === 'hidden' || lod === 'frozen') continue;

      if (npc.speed <= 0.01) {
        if (lod === 'full') {
          npc.ctrl.setWorldLookAt?.(this.pickInteractiveLookTarget(pos, focusPos, i * 0.17, true));
          npc.ctrl.update(dt, 'idle', 1.0);
        }
        continue;
      }

      let state: 'idle' | 'talk' | 'walk' = 'walk';
      if (npc.pauseTimer > 0) {
        npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
        state = npc.pauseState;
      } else {
        npc.midPauseCooldown -= dt;
        const tx = npc.toB ? npc.bx : npc.ax;
        const tz = npc.toB ? npc.bz : npc.az;
        const dx = tx - pos.x;
        const dz = tz - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.45) {
          npc.toB = !npc.toB;
          npc.pauseCount++;
          npc.pauseState = (i + npc.pauseCount) % 3 === 0 ? 'talk' : 'idle';
          npc.pauseTimer = 2.2 + ((i * 7 + npc.pauseCount * 3) % 7) * 0.42;
          npc.midPauseCooldown = 18 + ((i * 5 + npc.pauseCount) % 11);
          state = npc.pauseState;
        } else if (npc.midPauseCooldown <= 0 && dist > 6) {
          npc.pauseState = 'idle';
          npc.pauseTimer = 1.4 + ((i * 3) % 5) * 0.28;
          npc.midPauseCooldown = 18 + ((i * 7) % 11);
          state = 'idle';
        } else {
          const prevX = pos.x;
          const prevZ = pos.z;
          const steered = this.steerNpcDirection(
            pos.x,
            pos.z,
            dx / dist,
            dz / dist,
            0.48,
            npc.avoidSign,
            Math.max(0.9, npc.speed * dt + 0.65),
            true,
            false,
          );
          const step = Math.min(dist, npc.speed * dt);
          pos.x += steered.x * step;
          pos.z += steered.z * step;
          this.resolveStaticColliders(pos, 0.48);

          const moved = Math.hypot(pos.x - prevX, pos.z - prevZ);
          if (moved < step * 0.25) {
            npc.stuckTimer += dt;
            if (npc.stuckTimer >= 0.8) {
              npc.avoidSign = npc.avoidSign === 1 ? -1 : 1;
            }
            if (npc.stuckTimer >= 1.85) {
              // Dead-end or building wall directly ahead: turn around cleanly instead of walking in place
              npc.toB = !npc.toB;
              npc.stuckTimer = 0;
              npc.pauseState = 'idle';
              npc.pauseTimer = 0.55;
              state = 'idle';
            }
          } else {
            npc.stuckTimer = Math.max(0, npc.stuckTimer - dt * 1.6);
          }

          const moveDirX = moved > 0.004 ? (pos.x - prevX) / moved : steered.x;
          const moveDirZ = moved > 0.004 ? (pos.z - prevZ) / moved : steered.z;
          const targetYaw = Math.atan2(moveDirX, moveDirZ);
          let diff = targetYaw - npc.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          npc.group.rotation.y += diff * Math.min(1, dt * 8.5);
        }
      }

      pos.y = this.getGroundSurfaceY(pos.x, pos.z);
      npc.ctrl.setWorldLookAt?.(this.pickInteractiveLookTarget(pos, focusPos, i * 0.23, state !== 'walk'));
      const rate = state === 'walk' ? npc.speed / 1.42 : 0.9;
      if (lod === 'full') {
        npc.ctrl.update(dt, state, rate);
      } else {
        const accum = (this._lodAccumMap.get(npc) ?? 0) + dt;
        if (animStepMod) {
          npc.ctrl.update(accum, state, rate);
          this._lodAccumMap.set(npc, 0);
        } else {
          this._lodAccumMap.set(npc, accum);
        }
      }
    }

    // Standing traffic police officers directing traffic & scanning lanes left/right
    for (let i = 0; i < this.antakyaTrafficOfficers.length; i++) {
      const off = this.antakyaTrafficOfficers[i];
      const pos = off.group.position;
      const dxF = pos.x - focusPos.x;
      const dzF = pos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(dxF * dxF + dzF * dzF);
      off.group.visible = lod !== 'hidden';
      if (lod === 'hidden' || lod === 'frozen') continue;
      off.ctrl.setWorldLookAt?.(this.pickInteractiveLookTarget(pos, focusPos, off.phase, true));
      if (lod === 'full') {
        off.ctrl.update(dt, off.state, 0.95);
      } else {
        const accum = (this._lodAccumMap.get(off) ?? 0) + dt;
        if (animStepMod) {
          off.ctrl.update(accum, off.state, 0.95);
          this._lodAccumMap.set(off, 0);
        } else {
          this._lodAccumMap.set(off, accum);
        }
      }
    }

    // Moving patrolling Yunus motorcycle riders actively scan intersections, sidewalks & oncoming traffic left/right
    for (let i = 0; i < this.yunusVehicleVisuals.length; i++) {
      const item = this.yunusVehicleVisuals[i];
      const ag = item.agent;
      if (ag && !ag.rig.group.visible) continue;
      let turnBiasYaw = 0;
      let driverBiasYaw: number | undefined;
      if (ag) {
        const wp = ag.waypoints[ag.waypointIdx];
        const desiredYaw = Math.atan2(wp.x - ag.pos.x, wp.z - ag.pos.z);
        let diff = desiredYaw - ag.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        turnBiasYaw = THREE.MathUtils.clamp(diff * 0.65, -0.35, 0.35);

        const pdx = focusPos.x - ag.pos.x;
        const pdz = focusPos.z - ag.pos.z;
        if (pdx * pdx + pdz * pdz < 15 * 15 && Math.floor(this.simClockSec * 0.5 + i) % 3 === 0) {
          const toPlayerYaw = Math.atan2(pdx, pdz) - ag.yaw;
          let rel = toPlayerYaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          if (Math.abs(rel) < 1.1) {
            driverBiasYaw = THREE.MathUtils.clamp(rel * 0.6, -0.5, 0.5);
          }
        }
      }
      item.visual.updateRidersLook?.(this.simClockSec, item.phase, {
        turnBiasYaw,
        driverBiasYaw,
      });
    }

    // Subtle engine-vibration bob on cloned Yunus pillion passengers (keep seated on pillion saddle)
    for (let i = 0; i < this.yunusPassengers.length; i++) {
      const p = this.yunusPassengers[i];
      p.mesh.position.y = Math.sin(this.simClockSec * 6.0 + p.phase) * 0.006;
    }
  }

  public applyWorldGlbTemplates(_templates: {
    dolmusVanTemplate?: (() => THREE.Group) | null;
    treeTemplate?: (() => THREE.Group) | null;
    lanternTemplate?: (() => THREE.Group) | null;
    policeCarTemplate?: (() => THREE.Group) | null;
    ambulanceVanTemplate?: (() => THREE.Group) | null;
    fireTruckTemplate?: (() => THREE.Group) | null;
    taxiCarTemplate?: (() => THREE.Group) | null;
    sedanCarTemplate?: (() => THREE.Group) | null;
    suvCarTemplate?: (() => THREE.Group) | null;
    pickupTruckTemplate?: (() => THREE.Group) | null;
    deliveryVanTemplate?: (() => THREE.Group) | null;
  }): void {
    // Kenney open-source world GLB hydration removed; open world uses Drive packs exclusively.
  }

  private async hydrateTitleVignetteGlbModels(
    _textures: ProceduralTexturePack,
  ): Promise<void> {
    if (typeof window !== 'undefined') {
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }
    for (let i = 0; i < this.titleVignetteNpcs.length; i++) {
      if (this.disposed) return;
      const vNpc = this.titleVignetteNpcs[i];
      await mountDriveCharacterOnRig(vNpc.rig, vNpc.id, {
        initialState: vNpc.routine === 'cafe' ? 'talk' : 'idle',
        phaseOffset: (i * 0.27) % 1,
        castShadow: false,
        shouldAbort: () => this.disposed,
      });
      if (typeof window !== 'undefined') {
        await new Promise((resolve) => window.setTimeout(resolve, 16));
      }
    }
  }

  private async hydrateCharacterGlbModels(_textures: ProceduralTexturePack): Promise<void> {
    const yieldFrame = (): Promise<void> =>
      typeof window !== 'undefined'
        ? new Promise((resolve) => window.setTimeout(resolve, 20))
        : Promise.resolve();

    const jobs: Array<{
      id: CharacterId;
      rig: CharacterRig;
      isHero: boolean;
      distSqFromCenter: number;
    }> = [];
    for (const npc of this.npcs) {
      const dx = npc.pos.x;
      const dz = npc.pos.z + 40;
      jobs.push({
        id: npc.id,
        rig: npc.rig,
        isHero: true,
        distSqFromCenter: dx * dx + dz * dz,
      });
    }
    // Prioritize controlled NPC and central Atatürk Bulvarı NPCs first
    jobs.sort((a, b) => {
      if (a.id === this.controlledNpcId) return -1;
      if (b.id === this.controlledNpcId) return 1;
      return a.distSqFromCenter - b.distSqFromCenter;
    });

    // Mount Drive cartoon characters exclusively in small smooth batches
    const batchSize = 3;
    for (let i = 0; i < jobs.length; i += batchSize) {
      if (this.disposed) return;
      const batch = jobs.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (job, bIdx) => {
          const isPlayer = job.isHero && job.id === this.controlledNpcId;
          await mountDriveCharacterOnRig(job.rig, job.id, {
            initialState: isPlayer ? 'idle' : 'walk',
            phaseOffset: ((i + bIdx) * 0.19) % 1,
            castShadow: isPlayer,
            shouldAbort: () => this.disposed,
          });
        }),
      );
      await yieldFrame();
    }

    if (this.disposed) return;

    const citizenCharIds = CHARACTERS.filter((c) => c.id !== 'hamdi').map((c) => c.id);

    // Hydrate foot patrols strictly with Asayiş/Sivil Polis (traffic officers stay in vehicles/checkpoints only)
    for (let i = 0; i < this.footPatrols.length; i += 2) {
      if (this.disposed) return;
      await Promise.all(
        this.footPatrols.slice(i, i + 2).map(async (officer) => {
          const built = await spawnHatayNpcInstance('police_civilian', {
            initialState: 'walk',
            castShadow: false,
          });
          if (!built || this.disposed) {
            built?.controller.dispose();
            return;
          }
          officer.fallbackBody.visible = false;
          officer.visualSlot.clear();
          officer.visualSlot.add(built.mountGroup);
          officer.glbCtrl = built.controller;
          officer.group.visible = true;
        }),
      );
      await yieldFrame();
    }

    // Hydrate primary bus stop waiter per shelter strictly with Drive cartoon character models
    for (let sIdx = 0; sIdx < this.busStops.length; sIdx++) {
      if (this.disposed) return;
      const stop = this.busStops[sIdx];
      await Promise.all(
        stop.waiters.slice(0, 1).map(async (waiter, wIdx) => {
          if (waiter.glbCtrl?.active) return;
          const charId = citizenCharIds[(sIdx * 3 + wIdx + 2) % citizenCharIds.length];
          const variant = getDriveVariantForCharacterId(charId);
          const built = await spawnHatayNpcInstance(variant, {
            targetHeight: variant === 'female' ? 1.76 : 1.82,
            forwardRotationY: Math.PI,
            initialState: 'idle',
            phaseOffset: ((sIdx + wIdx) * 0.29) % 1,
            castShadow: false,
          });
          if (!built || this.disposed) {
            built?.controller.dispose();
            return;
          }
          waiter.fallbackBody.visible = false;
          waiter.visualSlot.clear();
          waiter.visualSlot.add(built.mountGroup);
          waiter.glbCtrl = built.controller;
        }),
      );
      await yieldFrame();
    }

    // Hydrate closest static NPC slots strictly with Drive cartoon character models
    this.root.updateMatrixWorld(true);
    const staticSlotsRaw: Array<{
      slot: THREE.Object3D;
      worldPos: THREE.Vector3;
      distSq: number;
      meta: {
        coatHex?: number;
        state?: 'idle' | 'talk';
        targetHeight?: number;
        charId?: CharacterId;
        forwardRotationY?: number;
      };
    }> = [];
    this.root.traverse((obj) => {
      const meta = obj.userData?.glbNpcSlot as
        | {
            coatHex?: number;
            state?: 'idle' | 'talk';
            targetHeight?: number;
            charId?: CharacterId;
            forwardRotationY?: number;
          }
        | undefined;
      if (meta) {
        const worldPos = new THREE.Vector3();
        obj.getWorldPosition(worldPos);
        const distSq = worldPos.x * worldPos.x + (worldPos.z + 40) * (worldPos.z + 40);
        staticSlotsRaw.push({ slot: obj, worldPos, distSq, meta });
      }
    });
    staticSlotsRaw.sort((a, b) => a.distSq - b.distSq);
    const staticSlots = staticSlotsRaw.slice(0, 14);
    // Remove ALL boxy procedural placeholder children from un-hydrated glbNpcSlot markers
    for (let i = 14; i < staticSlotsRaw.length; i++) {
      const slot = staticSlotsRaw[i].slot;
      for (const ch of [...slot.children]) {
        slot.remove(ch);
      }
    }

    for (let i = 0; i < staticSlots.length; i += 2) {
      if (this.disposed) return;
      const batch = staticSlots.slice(i, i + 2);
      await Promise.all(
        batch.map(async ({ slot, worldPos, meta }, offset) => {
          const charId =
            meta.charId ?? citizenCharIds[(i + offset + 5) % citizenCharIds.length];
          const variant = getDriveVariantForCharacterId(charId);
          const built = await spawnHatayNpcInstance(variant, {
            targetHeight: meta.targetHeight ?? (variant === 'female' ? 1.74 : 1.8),
            forwardRotationY: meta.forwardRotationY ?? Math.PI,
            initialState: meta.state ?? 'idle',
            phaseOffset: ((i + offset) * 0.31) % 1,
            castShadow: false,
          });
          if (!built || this.disposed) {
            built?.controller.dispose();
            return;
          }
          for (const ch of [...slot.children]) {
            slot.remove(ch);
          }
          slot.add(built.mountGroup);
          this.staticGlbNpcSlots.push({
            ctrl: built.controller,
            state: meta.state ?? 'idle',
            worldPos,
            slot,
            accumDt: 0,
          });
        }),
      );
      await yieldFrame();
    }
  }

  private buildAllRosterNpcs(textures: ProceduralTexturePack): void {
    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.46,
    });

    CHARACTERS.forEach((charCfg, idx) => {
      const outfit = OUTFIT_ROTATION[idx % OUTFIT_ROTATION.length];
      this.npcOutfitById.set(charCfg.id, outfit);
      const rig = buildCharacterById(charCfg.id, textures);
      for (const ch of rig.visual.children) {
        ch.visible = false;
      }
      rig.skateboard.visible = false;
      rig.auraMesh.visible = false;
      rig.shieldMesh.visible = false;
      rig.magnetRing.visible = false;

      const { group: cameraProp, flashMesh } = buildMiniCameraProp();
      rig.root.add(cameraProp);
      cameraProp.position.set(0.24, 1.32, -0.34);

      let bagProp: THREE.Group | undefined;
      if (idx % 3 === 0) {
        bagProp = buildShoppingBagProp(
          idx % 6 === 0 ? 0xef4444 : 0x0ea5e9,
          0xfef08a,
        );
        bagProp.position.set(0, -0.45, 0.04);
        bagProp.rotation.y = Math.PI / 2;
        bagProp.visible = false;
        rig.rightArm.add(bagProp);
      }

      const shadow = new THREE.Mesh(SHARED_GEO.plane, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(1.35);

      const homeAnchor = this.homeAnchors[idx % this.homeAnchors.length] ?? {
        pos: new THREE.Vector3(-208, 0, 180),
        yaw: -Math.PI / 2,
      };
      const workAnchor = this.workAnchors[idx % this.workAnchors.length] ?? {
        pos: new THREE.Vector3(23, 0, -60),
        yaw: Math.PI / 2,
        label: 'Uzun Çarşı atölyesinde',
      };

      const photoSpotIdx = idx % this.landmarks.length;
      const photoSpot = this.landmarks[photoSpotIdx];
      const angle = ((idx % 5) - 2) * 0.42;
      const photoPos = new THREE.Vector3(
        photoSpot.center.x + Math.sin(angle) * 3.0,
        0,
        photoSpot.center.z + Math.cos(angle) * 3.0,
      );
      const photoYaw = Math.atan2(
        -(photoSpot.photoLookAt.x - photoPos.x),
        -(photoSpot.photoLookAt.z - photoPos.z),
      );

      // District-wide stroll routes across the 2 KM map (aligned cleanly with plazas & sidewalks)
      const strollRoutes: THREE.Vector3[][] = [
        [
          new THREE.Vector3(-9.5, 0, -45),
          new THREE.Vector3(-26, 0, -34),
          new THREE.Vector3(9.5, 0, -40),
          new THREE.Vector3(9.5, 0, -120),
        ],
        [
          new THREE.Vector3(-190, 0, -326),
          new THREE.Vector3(-275, 0, -326),
          new THREE.Vector3(-240, 0, -298),
          new THREE.Vector3(-175, 0, -356),
        ],
        [
          new THREE.Vector3(-195, 0, 146),
          new THREE.Vector3(-245, 0, 160),
          new THREE.Vector3(-175, 0, 162),
          new THREE.Vector3(-220, 0, 132),
        ],
        [
          new THREE.Vector3(205, 0, 148),
          new THREE.Vector3(230, 0, 134),
          new THREE.Vector3(195, 0, 164),
          new THREE.Vector3(232, 0, 164),
        ],
        [
          new THREE.Vector3(454, 0, -324),
          new THREE.Vector3(454, 0, -298),
          new THREE.Vector3(464, 0, -296),
          new THREE.Vector3(458, 0, -326),
        ],
        [
          new THREE.Vector3(120, 0, 602),
          new THREE.Vector3(165, 0, 602),
          new THREE.Vector3(152, 0, 642),
          new THREE.Vector3(124, 0, 636),
        ],
        [
          new THREE.Vector3(125, 0, -680),
          new THREE.Vector3(158, 0, -660),
          new THREE.Vector3(-148, 0, -672),
          new THREE.Vector3(9.5, 0, -682),
        ],
      ];
      const strollWaypoints = strollRoutes[idx % strollRoutes.length];

      // Start NPCs distributed around their current initial routine location so all 7 districts look alive on frame 1!
      const isCentralNeighbor = charCfg.id === 'busra' || charCfg.id === 'hakan';
      const phaseOffset =
        charCfg.id === 'busra'
          ? 0.62
          : charCfg.id === 'hakan'
            ? 0.59
            : (idx / CHARACTERS.length) * 0.96;
      const p = (this.dayCycleTime + phaseOffset) % 1;
      let initPos = homeAnchor.pos.clone();
      let initYaw = homeAnchor.yaw;
      if (isCentralNeighbor) {
        const centralPos =
          charCfg.id === 'busra'
            ? new THREE.Vector3(3.8, 0, -44.2)
            : new THREE.Vector3(-4.2, 0, -46.0);
        const centralYaw = Math.atan2(-(0 - centralPos.x), -(-40 - centralPos.z));
        initPos = centralPos;
        initYaw = centralYaw;
      } else if (p >= 0.16 && p < 0.38) {
        initPos = workAnchor.pos.clone().add(new THREE.Vector3((idx % 3) * 1.4, 0, ((idx + 1) % 3) * 1.4));
        initYaw = workAnchor.yaw;
      } else if (p >= 0.38 && p < 0.58) {
        const seat = this.cafeSeatsWorld[idx % Math.max(1, this.cafeSeatsWorld.length)];
        if (seat) {
          initPos = seat.pos.clone();
          initYaw = seat.yaw;
        }
      } else if (p >= 0.58 && p < 0.78) {
        initPos = photoPos.clone();
        initYaw = photoYaw;
      } else if (p >= 0.78) {
        initPos = strollWaypoints[0].clone();
      }

      rig.root.position.copy(initPos);
      this.root.add(rig.root);
      this.root.add(shadow);

      this.npcs.push({
        id: charCfg.id,
        name: charCfg.name,
        rig,
        shadow,
        cameraProp,
        flashMesh,
        bagProp,
        pos: initPos,
        yaw: initYaw,
        walkPhase: idx * 0.9,
        phaseOffset,
        speed: 1.42 + (idx % 5) * 0.1,
        routine: 'stroll',
        isMoving: false,
        isSeated: false,
        flashTimer: 0,
        flashCooldown: 1.4 + idx * 0.35,
        statusText: `${charCfg.name} Antakya’da geziyor`,
        districtTitle: resolveAntakyaDistrictTitle(initPos),
        targets: {
          homePos: homeAnchor.pos.clone().add(new THREE.Vector3((idx % 3) * 1.3 - 1.3, 0, (idx % 2) * 1.3)),
          homeYaw: homeAnchor.yaw,
          workPos: workAnchor.pos.clone().add(new THREE.Vector3((idx % 3) * 1.2 - 1.2, 0, ((idx + 1) % 3) * 1.2 - 1.2)),
          workYaw: workAnchor.yaw,
          cafeSeatIndex: idx % Math.max(1, this.cafeSeatsWorld.length),
          strollWaypoints,
          photoSpotIndex: photoSpotIdx,
          photoPos,
          photoYaw,
        },
        waypointIdx: idx % strollWaypoints.length,
      });
    });
  }

  private buildTitleShowcaseVignette(textures: ProceduralTexturePack): void {
    // Opening screen renders directly inside the real 3D Antakya city (no duplicate historical vignette props)
    const vignetteConfigs: Array<{
      id: CharacterId;
      outfit: OutfitId;
      pos: THREE.Vector3;
      yaw: number;
      mode: 'cafe' | 'home' | 'photo';
    }> = [];

    const shadowMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.44,
    });

    vignetteConfigs.forEach((cfg, idx) => {
      this.npcOutfitById.set(cfg.id, cfg.outfit);
      const rig = buildCharacterById(cfg.id, textures);
      for (const ch of rig.visual.children) {
        ch.visible = false;
      }
      rig.skateboard.visible = false;
      rig.auraMesh.visible = false;
      rig.shieldMesh.visible = false;
      rig.magnetRing.visible = false;
      rig.root.position.copy(cfg.pos);
      rig.root.rotation.set(0, cfg.yaw, 0);

      const { group: cameraProp, flashMesh } = buildMiniCameraProp();
      rig.root.add(cameraProp);
      cameraProp.position.set(0.24, 1.32, -0.34);

      const shadow = new THREE.Mesh(SHARED_GEO.plane, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.setScalar(1.3);
      shadow.position.set(cfg.pos.x, 0.025, cfg.pos.z);

      this.showcaseVignetteGroup.add(rig.root);
      this.showcaseVignetteGroup.add(shadow);

      this.titleVignetteNpcs.push({
        id: cfg.id,
        name: cfg.id,
        rig,
        shadow,
        cameraProp,
        flashMesh,
        pos: cfg.pos.clone(),
        yaw: cfg.yaw,
        walkPhase: idx * 1.4,
        phaseOffset: idx * 0.25,
        speed: 0,
        routine: cfg.mode,
        isMoving: false,
        isSeated: cfg.mode === 'cafe',
        flashTimer: 0,
        flashCooldown: 2.2 + idx * 0.7,
        statusText: '',
        districtTitle: 'Tarihi Merkez',
        targets: {
          homePos: cfg.pos.clone(),
          homeYaw: cfg.yaw,
          workPos: cfg.pos.clone(),
          workYaw: cfg.yaw,
          cafeSeatIndex: 0,
          strollWaypoints: [cfg.pos.clone()],
          photoSpotIndex: 0,
          photoPos: cfg.pos.clone(),
          photoYaw: cfg.yaw,
        },
        waypointIdx: 0,
      });
    });
  }

  public setControlledNpc(charId: CharacterId | null): NpcAgent | null {
    if (charId) this.ensureFullWorldBuilt();
    const prevId = this.controlledNpcId;
    this.controlledNpcId = charId;
    if (prevId && prevId !== charId) {
      const prevNpc = this.npcs.find((n) => n.id === prevId);
      if (prevNpc) enableShadows(prevNpc.rig.root, false, false);
    }
    if (!charId) return null;
    const npc = this.npcs.find((n) => n.id === charId) ?? null;
    if (npc) {
      npc.isSeated = false;
      npc.pos.y = 0;
      npc.cameraProp.visible = false;
      npc.flashMesh.visible = false;
      npc.rig.visual.position.set(0, 0, 0);
      enableShadows(npc.rig.root, true, false);
    }
    this.lastRosterSyncSec = -1;
    return npc;
  }

  public placeNpcAt(charId: CharacterId, x: number, z: number, yaw = 0): void {
    this.ensureFullWorldBuilt();
    const npc = this.npcs.find((n) => n.id === charId);
    if (!npc) return;
    npc.pos.set(x, 0, z);
    npc.yaw = yaw;
    npc.isSeated = false;
    npc.isMoving = false;
    npc.rig.root.position.set(x, 0, z);
    npc.rig.root.rotation.set(0, yaw, 0);
    npc.shadow.position.set(x, 0.025, z);
  }

  public setDayCycleTime(t: number): void {
    this.dayCycleTime = ((t % 1) + 1) % 1;
  }

  public getNpcById(charId: CharacterId): NpcAgent | null {
    this.ensureFullWorldBuilt();
    return this.npcs.find((n) => n.id === charId) ?? null;
  }

  private ensureParkedCarWallClearances(): void {
    for (const car of this.drivableCars) {
      this._carTempPos.set(car.pos.x, 0, car.pos.z);
      this.resolveStaticColliders(this._carTempPos, 2.35);
      if (this._carTempPos.x !== car.pos.x || this._carTempPos.z !== car.pos.z) {
        car.pos.x = this._carTempPos.x;
        car.pos.z = this._carTempPos.z;
        car.x = this._carTempPos.x;
        car.z = this._carTempPos.z;
        car.rig.group.position.set(car.pos.x, 0.02, car.pos.z);
      }
    }
  }

  public getDrivableCarsCount(): number {
    this.ensureFullWorldBuilt();
    return this.drivableCars.length;
  }

  public getNearestDrivableCar(
    focusPos: THREE.Vector3,
    maxDist = 4.8,
  ): { id: string; label: string; distance: number } | null {
    this.ensureFullWorldBuilt();
    const match = findNearestDrivableVehicle(
      focusPos.x,
      focusPos.z,
      this.drivableCars,
      maxDist,
    );
    if (!match) return null;
    return {
      id: match.vehicle.id,
      label: match.vehicle.label,
      distance: Number(match.distance.toFixed(1)),
    };
  }

  public getDrivableCarById(id: string): DrivableVehicleAgent | null {
    return this.drivableCars.find((c) => c.id === id) ?? null;
  }

  public beginDrivingCar(id: string): DrivableVehicleAgent | null {
    this.ensureFullWorldBuilt();
    const car = this.getDrivableCarById(id);
    if (!car) return null;
    if (car.rig.group.parent !== this.root) {
      this.root.add(car.rig.group);
    }
    car.rig.group.visible = true;
    car.isDriven = true;
    car.speed = 0;
    car.steerAngle = 0;
    car.isReversing = false;
    this.activeDrivenCar = car;
    enableShadows(car.rig.group, true, false);
    return car;
  }

  public stepDrivenCar(
    car: DrivableVehicleAgent,
    input: FreeRoamVehicleDriveInput,
    dt: number,
  ): { speed: number; isReversing: boolean } {
    const prevX = car.pos.x;
    const prevZ = car.pos.z;
    const stepped = stepFreeRoamVehiclePhysics(
      {
        x: prevX,
        z: prevZ,
        yaw: car.yaw,
        speed: car.speed,
        steerAngle: car.steerAngle,
        wheelSpin: 0,
        isReversing: car.isReversing,
      },
      input,
      dt,
    );

    this._carTempPos.set(stepped.x, 0, stepped.z);
    this.resolveStaticColliders(this._carTempPos, 1.48);

    const hitWall =
      Math.abs(this._carTempPos.x - stepped.x) > 0.015 ||
      Math.abs(this._carTempPos.z - stepped.z) > 0.015;

    const onBridgeDeck =
      this._carTempPos.x >= -111 &&
      this._carTempPos.x <= -65 &&
      [-700, -340, -60, 180, 620].some((bz) => Math.abs(this._carTempPos.z - bz) < 10);
    const onBridgeRamp =
      !onBridgeDeck &&
      this._carTempPos.x >= -116 &&
      this._carTempPos.x <= -60 &&
      [-700, -340, -60, 180, 620].some((bz) => Math.abs(this._carTempPos.z - bz) < 10);
    const targetY = onBridgeDeck ? 0.52 : onBridgeRamp ? 0.28 : 0.02;

    car.pos.x = this._carTempPos.x;
    car.pos.y += (targetY - car.pos.y) * Math.min(1, dt * 12);
    car.pos.z = this._carTempPos.z;
    car.x = car.pos.x;
    car.z = car.pos.z;
    car.yaw = stepped.yaw;
    car.speed = hitWall ? stepped.speed * 0.42 : stepped.speed;
    car.steerAngle = stepped.steerAngle;
    car.isReversing = stepped.isReversing;

    car.rig.group.visible = true;
    car.rig.group.position.copy(car.pos);
    car.rig.group.rotation.y = car.yaw;
    for (let w = 0; w < car.rig.wheels.length; w++) {
      car.rig.wheels[w].rotation.x += stepped.wheelSpin;
    }

    return { speed: car.speed, isReversing: car.isReversing };
  }

  public findCarExitSpot(car: DrivableVehicleAgent, out: THREE.Vector3): void {
    const cosY = Math.cos(car.yaw);
    const sinY = Math.sin(car.yaw);
    out.set(car.pos.x + cosY * 2.25, 0, car.pos.z - sinY * 2.25);
    this.resolveStaticColliders(out, 0.55);
    if (Math.hypot(out.x - car.pos.x, out.z - car.pos.z) < 1.45) {
      out.set(car.pos.x - cosY * 2.25, 0, car.pos.z + sinY * 2.25);
      this.resolveStaticColliders(out, 0.55);
    }
  }

  public finishDrivingCar(car: DrivableVehicleAgent): void {
    car.isDriven = false;
    car.speed = 0;
    car.steerAngle = 0;
    car.isReversing = false;
    car.x = car.pos.x;
    car.z = car.pos.z;
    if (this.activeDrivenCar === car) {
      this.activeDrivenCar = null;
    }
    enableShadows(car.rig.group, false, false);
  }

  public getNearestTalkableNpc(
    focusPos: THREE.Vector3,
    excludeId: CharacterId | null,
    maxDist = 5.4,
  ): { npc: NpcAgent; distance: number } | null {
    let best: NpcAgent | null = null;
    let bestDistSq = maxDist * maxDist;
    for (const npc of this.npcs) {
      if (npc.id === excludeId) continue;
      if (!npc.rig.root.visible) continue;
      const dx = npc.pos.x - focusPos.x;
      const dz = npc.pos.z - focusPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= bestDistSq) {
        bestDistSq = distSq;
        best = npc;
      }
    }
    return best ? { npc: best, distance: Math.sqrt(bestDistSq) } : null;
  }

  public setActiveDialogue(
    playerId: CharacterId,
    partnerId: CharacterId,
    speakerRole: 'player' | 'npc',
  ): void {
    const samePair =
      this.activeDialogue &&
      this.activeDialogue.playerId === playerId &&
      this.activeDialogue.partnerId === partnerId;
    this.activeDialogue = {
      playerId,
      partnerId,
      speakerRole,
      talkPhase: samePair ? this.activeDialogue!.talkPhase : 0,
    };
  }

  public clearActiveDialogue(): void {
    this.activeDialogue = null;
  }

  public poseTourNpcPair(
    playerId: CharacterId,
    px: number,
    pz: number,
    partnerId: CharacterId,
    qx: number,
    qz: number,
    speakerRole: 'player' | 'npc',
    dt: number,
  ): void {
    this.ensureFullWorldBuilt();
    const pNpc = this.npcs.find((n) => n.id === playerId);
    const qNpc = this.npcs.find((n) => n.id === partnerId);
    if (!pNpc || !qNpc) return;

    this.controlledNpcId = playerId;
    this.setActiveDialogue(playerId, partnerId, speakerRole);

    const pYaw = Math.atan2(-(qx - px), -(qz - pz));
    const qYaw = Math.atan2(-(px - qx), -(pz - qz));

    pNpc.pos.set(px, this.getGroundSurfaceY(px, pz), pz);
    pNpc.yaw = pYaw;
    pNpc.isSeated = false;
    pNpc.isMoving = false;
    pNpc.rig.root.visible = true;
    pNpc.shadow.visible = true;
    pNpc.rig.root.position.copy(pNpc.pos);
    pNpc.rig.root.rotation.set(0, pYaw, 0);
    pNpc.shadow.position.set(px, pNpc.pos.y + 0.015, pz);
    this.applyControlledNpcPose(pNpc, dt, false, false, true);

    qNpc.pos.set(qx, this.getGroundSurfaceY(qx, qz), qz);
    qNpc.yaw = qYaw;
    qNpc.isSeated = false;
    qNpc.isMoving = false;
    qNpc.rig.root.visible = true;
    qNpc.shadow.visible = true;
    qNpc.rig.root.position.copy(qNpc.pos);
    qNpc.rig.root.rotation.set(0, qYaw, 0);
    qNpc.shadow.position.set(qx, qNpc.pos.y + 0.015, qz);
    this.applyNpcPose(qNpc, dt, speakerRole === 'npc', speakerRole === 'player');
  }

  public getWarpLocation(id: string): FreeRoamWarpLocation | null {
    this.ensureFullWorldBuilt();
    return this.warpLocations.find((w) => w.id === id) ?? null;
  }

  public findNpcHitByRay(ray: THREE.Ray): NpcAgent | null {
    let bestNpc: NpcAgent | null = null;
    let bestDistSq = Infinity;
    const maxHitRadiusSq = 1.15 * 1.15;

    for (const npc of this.npcs) {
      if (!npc.rig.root.visible) continue;
      this._rayTarget.set(npc.pos.x, npc.pos.y + 0.95, npc.pos.z);
      const distSq = ray.distanceSqToPoint(this._rayTarget);
      if (distSq <= maxHitRadiusSq) {
        const camDistSq = ray.origin.distanceToSquared(this._rayTarget);
        if (camDistSq < bestDistSq) {
          bestDistSq = camDistSq;
          bestNpc = npc;
        }
      }
    }
    return bestNpc;
  }

  public setModeVisibility(opts: { showFreeRoam: boolean; showTitleVignette: boolean }): void {
    this.root.visible = opts.showFreeRoam;
    this.showcaseVignetteGroup.visible = opts.showTitleVignette;
  }

  public getGroundSurfaceY(x: number, z: number): number {
    // Historic cobblestone bazaar lane (carsiLane sits at y=0.048)
    if (x >= 12.5 && x <= 23.5 && z >= -45 && z <= 45) {
      return 0.048;
    }
    // City block sidewalk/plaza pads (y=0.036) & inner park lawns (y=0.052)
    for (let i = 0; i < this.neighborhoodBlockSpecs.length; i++) {
      const b = this.neighborhoodBlockSpecs[i];
      if (Math.abs(x - b.cx) <= b.w * 0.5 && Math.abs(z - b.cz) <= b.d * 0.5) {
        if (b.isPark) {
          const innerW = Math.max(10, b.w - 10) * 0.5;
          const innerD = Math.max(10, b.d - 10) * 0.5;
          if (Math.abs(x - b.cx) <= innerW && Math.abs(z - b.cz) <= innerD) {
            return 0.052;
          }
        }
        return 0.036;
      }
    }
    // Atatürk Bulvarı tiled stone_road segments sit at y=0.012 with raised side curbs (~0.18m)
    if (Math.abs(x) <= 7.75) {
      if (
        (z >= -327 && z <= -211) ||
        (z >= -187 && z <= -71) ||
        (z >= -49 && z <= 49) ||
        (z >= 71 && z <= 169) ||
        (z >= 191 && z <= 314)
      ) {
        return Math.abs(x) >= 6.0 ? 0.18 : 0.016;
      }
    }
    // Flat asphalt roads & intersections
    return 0.004;
  }

  public updateTitleVignette(dt: number): void {
    if (!this.showcaseVignetteGroup.visible) return;
    for (const npc of this.titleVignetteNpcs) {
      npc.walkPhase += dt * 2.1;
      npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
      npc.rig.root.position.y = npc.pos.y;
      npc.shadow.position.y = npc.pos.y + 0.008;
      this.applyNpcPose(npc, dt);
    }
  }

  private resolveStaticColliders(pos: THREE.Vector3, radius = 0.55): void {
    pos.x = THREE.MathUtils.clamp(pos.x, this.mapBounds.minX, this.mapBounds.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, this.mapBounds.minZ, this.mapBounds.maxZ);

    const keys = getColliderGridKeys(
      pos.x - radius,
      pos.x + radius,
      pos.z - radius,
      pos.z + radius,
      64,
    );
    this._colliderSeen.clear();
    for (let k = 0; k < keys.length; k++) {
      const bucket = this.colliderGrid.get(keys[k]);
      if (!bucket) continue;
      for (let b = 0; b < bucket.length; b++) {
        const box = bucket[b];
        if (this._colliderSeen.has(box)) continue;
        this._colliderSeen.add(box);
        const minX = box.minX - radius;
        const maxX = box.maxX + radius;
        const minZ = box.minZ - radius;
        const maxZ = box.maxZ + radius;

        if (pos.x > minX && pos.x < maxX && pos.z > minZ && pos.z < maxZ) {
          const pushLeft = pos.x - minX;
          const pushRight = maxX - pos.x;
          const pushFront = pos.z - minZ;
          const pushBack = maxZ - pos.z;
          const minPush = Math.min(pushLeft, pushRight, pushFront, pushBack);
          if (minPush === pushLeft) pos.x = minX;
          else if (minPush === pushRight) pos.x = maxX;
          else if (minPush === pushFront) pos.z = minZ;
          else pos.z = maxZ;
        }
      }
    }
  }

  private isSpotBlocked(
    x: number,
    z: number,
    radius: number,
    checkParkedCars: boolean,
    avoidCheckpoints: boolean,
  ): boolean {
    if (
      x < this.mapBounds.minX + radius ||
      x > this.mapBounds.maxX - radius ||
      z < this.mapBounds.minZ + radius ||
      z > this.mapBounds.maxZ - radius
    ) {
      return true;
    }

    const keys = getColliderGridKeys(x - radius, x + radius, z - radius, z + radius, 64);
    for (let k = 0; k < keys.length; k++) {
      const bucket = this.colliderGrid.get(keys[k]);
      if (!bucket) continue;
      for (let b = 0; b < bucket.length; b++) {
        const box = bucket[b];
        if (
          x > box.minX - radius &&
          x < box.maxX + radius &&
          z > box.minZ - radius &&
          z < box.maxZ + radius
        ) {
          return true;
        }
      }
    }

    if (checkParkedCars) {
      for (let i = 0; i < this.drivableCars.length; i++) {
        const car = this.drivableCars[i];
        if (car.isDriven || car.x > 5000 || !car.rig.group.visible) continue;
        const dx = x - car.x;
        const dz = z - car.z;
        if (dx * dx + dz * dz < (radius + 1.55) * (radius + 1.55)) return true;
      }
    }

    if (avoidCheckpoints) {
      for (let i = 0; i < ANTAKYA_CHECKPOINT_SPECS.length; i++) {
        const cp = ANTAKYA_CHECKPOINT_SPECS[i];
        const dx = x - cp.x;
        const dz = z - cp.z;
        if (dx * dx + dz * dz < 14 * 14) return true;
      }
    }

    return false;
  }

  private readonly _steerOut = { x: 0, z: 1 };

  private steerNpcDirection(
    posX: number,
    posZ: number,
    dirX: number,
    dirZ: number,
    radius: number,
    avoidSign: 1 | -1,
    lookAhead: number,
    checkParkedCars: boolean,
    avoidCheckpoints: boolean,
  ): { x: number; z: number } {
    if (
      !this.isSpotBlocked(
        posX + dirX * lookAhead,
        posZ + dirZ * lookAhead,
        radius,
        checkParkedCars,
        avoidCheckpoints,
      )
    ) {
      this._steerOut.x = dirX;
      this._steerOut.z = dirZ;
      return this._steerOut;
    }

    // Fan left/right around the obstacle, favoring avoidSign so the NPC commits cleanly around corners
    const baseAngles = [0.62, 1.15, 1.65, 2.25, 2.85];
    for (let i = 0; i < baseAngles.length; i++) {
      for (let s = 0; s < 2; s++) {
        const angle = baseAngles[i] * (s === 0 ? avoidSign : -avoidSign);
        const c = Math.cos(angle);
        const sn = Math.sin(angle);
        const rx = dirX * c - dirZ * sn;
        const rz = dirX * sn + dirZ * c;
        if (
          !this.isSpotBlocked(
            posX + rx * lookAhead,
            posZ + rz * lookAhead,
            radius,
            checkParkedCars,
            avoidCheckpoints,
          )
        ) {
          this._steerOut.x = rx;
          this._steerOut.z = rz;
          return this._steerOut;
        }
      }
    }

    // Completely boxed in on the forward cone: turn straight back opposite the goal
    this._steerOut.x = -dirX;
    this._steerOut.z = -dirZ;
    return this._steerOut;
  }

  public resolvePlayerCollision(
    pos: THREE.Vector3,
    radius = 0.55,
    ignoreNpcId: CharacterId | null = null,
  ): void {
    this.ensureFullWorldBuilt();
    this.resolveStaticColliders(pos, radius);

    // Prevent the controlled character from walking straight through other NPCs or patrols
    for (const other of this.npcs) {
      if (other.id === ignoreNpcId || other.isSeated) continue;
      const isDialoguePartner =
        this.activeDialogue !== null &&
        (this.activeDialogue.partnerId === other.id || this.activeDialogue.playerId === other.id);
      const minDist = isDialoguePartner ? 1.28 : radius + 0.52;
      const dx = pos.x - other.pos.x;
      const dz = pos.z - other.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        if (distSq < 1e-6) {
          pos.x += minDist;
        } else {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    }

    for (const officer of this.footPatrols) {
      const minDist = radius + 0.48;
      const dx = pos.x - officer.pos.x;
      const dz = pos.z - officer.pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        if (distSq < 1e-6) {
          pos.z += minDist;
        } else {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    }

    // Also prevent walking straight through crowd NPCs & parked vehicles
    for (let i = 0; i < this.hatayCrowdNpcs.length; i++) {
      const c = this.hatayCrowdNpcs[i];
      if (!c.group.visible) continue;
      const minDist = radius + 0.46;
      const dx = pos.x - c.group.position.x;
      const dz = pos.z - c.group.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        if (distSq < 1e-6) {
          pos.x += minDist;
        } else {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    }

    for (let i = 0; i < this.drivableCars.length; i++) {
      const car = this.drivableCars[i];
      if (car.isDriven || car.x > 5000 || !car.rig.group.visible) continue;
      const carRadius = 1.65;
      const minDist = radius + carRadius;
      const dx = pos.x - car.x;
      const dz = pos.z - car.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        if (distSq < 1e-6) {
          pos.x += minDist;
        } else {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    }

    this.resolveStaticColliders(pos, radius);
  }

  private resolveNpcSeparations(focusPos: THREE.Vector3): void {
    const minNpcSep = 1.08;
    const minPatrolSep = 1.0;
    const nearRadiusSq = 68 * 68;

    for (let pass = 0; pass < 2; pass++) {
      // 1. Roster NPCs vs Roster NPCs
      for (let i = 0; i < this.npcs.length; i++) {
        const a = this.npcs[i];
        if (a.isSeated) continue;
        const fdx = a.pos.x - focusPos.x;
        const fdz = a.pos.z - focusPos.z;
        if (fdx * fdx + fdz * fdz > nearRadiusSq) continue;
        const aAnchored = a.id === this.controlledNpcId;

        for (let j = i + 1; j < this.npcs.length; j++) {
          const b = this.npcs[j];
          if (b.isSeated) continue;
          const bAnchored = b.id === this.controlledNpcId;
          if (aAnchored && bAnchored) continue;

          const isDialoguePair =
            this.activeDialogue !== null &&
            ((this.activeDialogue.playerId === a.id && this.activeDialogue.partnerId === b.id) ||
              (this.activeDialogue.playerId === b.id && this.activeDialogue.partnerId === a.id));
          const reqDist = isDialoguePair ? 1.28 : minNpcSep;

          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq >= reqDist * reqDist) continue;

          const dist = Math.sqrt(distSq);
          const nx = distSq < 1e-6 ? Math.cos(i * 1.7 + j * 0.9) : dx / dist;
          const nz = distSq < 1e-6 ? Math.sin(i * 1.7 + j * 0.9) : dz / dist;
          const overlap = reqDist - dist;

          if (aAnchored) {
            b.pos.x += nx * overlap;
            b.pos.z += nz * overlap;
          } else if (bAnchored) {
            a.pos.x -= nx * overlap;
            a.pos.z -= nz * overlap;
          } else {
            a.pos.x -= nx * overlap * 0.5;
            a.pos.z -= nz * overlap * 0.5;
            b.pos.x += nx * overlap * 0.5;
            b.pos.z += nz * overlap * 0.5;
          }
        }

        // 2. Roster NPCs vs Crowd NPCs (prevent ghosting through walkers & künefe seller)
        for (let c = 0; c < this.hatayCrowdNpcs.length; c++) {
          const crowd = this.hatayCrowdNpcs[c];
          if (!crowd.group.visible) continue;
          const cPos = crowd.group.position;
          const dx = a.pos.x - cPos.x;
          const dz = a.pos.z - cPos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq >= minPatrolSep * minPatrolSep) continue;

          const dist = Math.sqrt(distSq);
          const nx = dist < 1e-4 ? Math.cos(i + c) : dx / dist;
          const nz = dist < 1e-4 ? Math.sin(i + c) : dz / dist;
          const overlap = minPatrolSep - dist;
          const crowdAnchored = crowd.speed <= 0.01;
          if (aAnchored && crowdAnchored) continue;
          if (aAnchored) {
            cPos.x -= nx * overlap;
            cPos.z -= nz * overlap;
          } else if (crowdAnchored) {
            a.pos.x += nx * overlap;
            a.pos.z += nz * overlap;
          } else {
            a.pos.x += nx * overlap * 0.5;
            a.pos.z += nz * overlap * 0.5;
            cPos.x -= nx * overlap * 0.5;
            cPos.z -= nz * overlap * 0.5;
          }
        }
      }

      // 3. Crowd NPCs vs Crowd NPCs
      for (let i = 0; i < this.hatayCrowdNpcs.length; i++) {
        const a = this.hatayCrowdNpcs[i];
        if (!a.group.visible) continue;
        const aPos = a.group.position;
        const fdx = aPos.x - focusPos.x;
        const fdz = aPos.z - focusPos.z;
        if (fdx * fdx + fdz * fdz > nearRadiusSq) continue;
        const aFixed = a.speed <= 0.01;
        for (let j = i + 1; j < this.hatayCrowdNpcs.length; j++) {
          const b = this.hatayCrowdNpcs[j];
          if (!b.group.visible) continue;
          const bPos = b.group.position;
          const bFixed = b.speed <= 0.01;
          if (aFixed && bFixed) continue;
          const dx = bPos.x - aPos.x;
          const dz = bPos.z - aPos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq >= minPatrolSep * minPatrolSep) continue;
          const dist = Math.sqrt(distSq);
          const nx = dist < 1e-4 ? Math.cos(i * 1.3 + j) : dx / dist;
          const nz = dist < 1e-4 ? Math.sin(i * 1.3 + j) : dz / dist;
          const overlap = minPatrolSep - dist;
          if (aFixed) {
            bPos.x += nx * overlap;
            bPos.z += nz * overlap;
          } else if (bFixed) {
            aPos.x -= nx * overlap;
            aPos.z -= nz * overlap;
          } else {
            aPos.x -= nx * overlap * 0.5;
            aPos.z -= nz * overlap * 0.5;
            bPos.x += nx * overlap * 0.5;
            bPos.z += nz * overlap * 0.5;
          }
        }
      }
    }

    // Push ALL nearby roster NPCs & crowd NPCs out of walls, stalls, bus stops, and parked cars
    for (const npc of this.npcs) {
      if (npc.isSeated || npc.id === this.controlledNpcId) continue;
      const fdx = npc.pos.x - focusPos.x;
      const fdz = npc.pos.z - focusPos.z;
      if (fdx * fdx + fdz * fdz > nearRadiusSq) continue;
      this.resolveStaticColliders(npc.pos, 0.48);
      for (let k = 0; k < this.drivableCars.length; k++) {
        const car = this.drivableCars[k];
        if (car.x > 5000 || !car.rig.group.visible) continue;
        const minDist = 2.05;
        const dx = npc.pos.x - car.x;
        const dz = npc.pos.z - car.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          npc.pos.x += (dx / dist) * push;
          npc.pos.z += (dz / dist) * push;
        }
      }
    }
    for (const crowd of this.hatayCrowdNpcs) {
      if (!crowd.group.visible || crowd.speed <= 0.01) continue;
      const cPos = crowd.group.position;
      const fdx = cPos.x - focusPos.x;
      const fdz = cPos.z - focusPos.z;
      if (fdx * fdx + fdz * fdz > nearRadiusSq) continue;
      this.resolveStaticColliders(cPos, 0.48);
    }
  }

  public getNearestLandmark(focusPos: THREE.Vector3): FreeRoamLandmarkSpot | null {
    let best: FreeRoamLandmarkSpot | null = null;
    let bestDistSq = Infinity;
    for (const spot of this.landmarks) {
      const dx = focusPos.x - spot.center.x;
      const dz = focusPos.z - spot.center.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= spot.triggerRadius * spot.triggerRadius && distSq < bestDistSq) {
        best = spot;
        bestDistSq = distSq;
      }
    }
    return best;
  }

  public getNearbyCheckpointInfo(
    focusPos: THREE.Vector3,
    isDriving: boolean,
  ): NearbyCheckpointInfo | null {
    return this.policeCheckpoints?.getNearbyCheckpoint(focusPos, isDriving) ?? null;
  }

  public buildCheckpointCase(
    checkpointId: string,
    isDrivingPlayer: boolean,
    playerVehicleLabel?: string | null,
    playerName?: string | null,
  ): PoliceCheckpointCase | null {
    return (
      this.policeCheckpoints?.buildInspectionCase(
        checkpointId,
        isDrivingPlayer,
        playerVehicleLabel,
        playerName,
      ) ?? null
    );
  }

  public completeCheckpointCase(checkpointId: string, outcome: PoliceCheckpointOutcome): void {
    this.policeCheckpoints?.completeCheckpointCase(checkpointId, outcome);
  }

  public getNearbyTramInfo(focusPos: THREE.Vector3): {
    id: string;
    name: string;
    nextStationName: string;
    nextStationX: number;
    nextStationZ: number;
    index: number;
  } | null {
    const match = findNearestTramStation(focusPos.x, focusPos.z, 12.5);
    if (!match) return null;
    const nextIdx = (match.index + 1) % TRAM_STATIONS.length;
    const nextSt = TRAM_STATIONS[nextIdx];
    return {
      id: match.station.id,
      name: match.station.name,
      nextStationName: nextSt.name,
      nextStationX: nextSt.x,
      nextStationZ: nextSt.z - 5.2,
      index: match.index,
    };
  }

  public setExpressTramRidePose(active: boolean, x: number, trackZ: number): void {
    if (!this.playerExpressTram) return;
    if (!active) {
      this.playerExpressTram.group.visible = false;
      return;
    }
    if (!this.playerExpressTram.group.visible) {
      this.playerExpressTram.group.visible = true;
      this.playerExpressTram.lastX = x;
    }
    const dx = x - this.playerExpressTram.lastX;
    this.playerExpressTram.lastX = x;
    const wheelSpin = dx / 0.32;
    for (const w of this.playerExpressTram.wheels) {
      w.rotation.z -= wheelSpin;
    }
    this.playerExpressTram.group.position.set(x, 0.04, trackZ);
  }

  public applyControlledNpcPose(
    npc: NpcAgent,
    dt: number,
    isMoving: boolean,
    isSprinting: boolean,
    isGrounded: boolean,
  ): void {
    const rig = npc.rig;
    npc.cameraProp.visible = false;
    npc.flashMesh.visible = false;
    if (npc.bagProp) npc.bagProp.visible = false;
    npc.isSeated = false;
    npc.isMoving = isMoving;
    npc.routine = 'stroll';
    npc.districtTitle = resolveAntakyaDistrictTitle(npc.pos);
    npc.statusText = isMoving ? `${npc.name} kontrol altında yürüyor` : `${npc.name} kontrol altında`;

    const surfY = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
    if (isGrounded && npc.pos.y < surfY) npc.pos.y = surfY;
    npc.rig.root.position.copy(npc.pos);
    npc.rig.root.rotation.set(0, npc.yaw, 0);
    npc.shadow.position.set(npc.pos.x, surfY + 0.008, npc.pos.z);
    const shadowScale = Math.max(0.6, 1.32 - Math.max(0, npc.pos.y - surfY) * 0.14);
    npc.shadow.scale.setScalar(shadowScale);

    const isHeroSpeaking =
      !isMoving &&
      isGrounded &&
      this.activeDialogue !== null &&
      this.activeDialogue.playerId === npc.id &&
      this.activeDialogue.speakerRole === 'player';
    const isHeroListening =
      !isMoving &&
      isGrounded &&
      this.activeDialogue !== null &&
      this.activeDialogue.playerId === npc.id &&
      this.activeDialogue.speakerRole === 'npc';

    if ((isHeroSpeaking || isHeroListening) && this.activeDialogue) {
      const partner = this.getNpcById(this.activeDialogue.partnerId);
      if (partner) {
        const targetYaw = Math.atan2(
          -(partner.pos.x - npc.pos.x),
          -(partner.pos.z - npc.pos.z),
        );
        npc.yaw = lerpAngle(npc.yaw, targetYaw, 10, dt);
        npc.rig.root.rotation.set(0, npc.yaw, 0);
      }
      npc.statusText = isHeroSpeaking
        ? `${npc.name} sohbet ediyor`
        : `${npc.name} dinliyor`;
    }

    if (rig.externalModel?.active) {
      rig.visual.position.set(0, 0, 0);
      const clipMode = !isGrounded
        ? 'jump'
        : isMoving
          ? isSprinting
            ? 'run'
            : 'walk'
          : isHeroSpeaking
            ? 'talk'
            : 'idle';
      const clipScale = !isGrounded
        ? 0.95
        : isMoving
          ? isSprinting
            ? 1.14
            : 1.02
          : isHeroSpeaking
            ? 0.95
            : 0.86;
      rig.externalModel.update(dt, clipMode, clipScale);
      return;
    }

    if (!isGrounded) {
      rig.visual.position.set(0, 0, 0);
      rig.visual.rotation.set(-0.08, 0, 0);
      rig.torso.rotation.set(-0.06, 0, 0);
      rig.head.rotation.set(0.05, 0, 0);
      rig.leftLeg.rotation.set(0.42, 0, -0.06);
      rig.rightLeg.rotation.set(-0.28, 0, 0.06);
      rig.leftKnee.rotation.set(0.55, 0, 0);
      rig.rightKnee.rotation.set(0.25, 0, 0);
      rig.leftArm.rotation.set(-0.75, 0, -0.25);
      rig.rightArm.rotation.set(-0.75, 0, 0.25);
      return;
    }

    this.applyNpcPose(npc, dt, isHeroSpeaking, isHeroListening);
  }

  private updateTrafficVehicles(dt: number, focusPos: THREE.Vector3): void {
    this.sirenPhase += dt * 11.0;
    const flashA = Math.sin(this.sirenPhase) >= 0 ? 1.8 : 0.15;
    const flashB = Math.sin(this.sirenPhase) < 0 ? 1.8 : 0.15;
    const vehicleVisSq = 200 * 200;
    const animStepMod = this.lodFrameCounter % 3 === 0;

    for (const stop of this.busStops) {
      stop.waveIntensity = Math.max(0, stop.waveIntensity - dt * 0.75);
    }

    for (const car of this.trafficAgents) {
      if (car.dwellTimer && car.dwellTimer > 0) {
        car.dwellTimer = Math.max(0, car.dwellTimer - dt);
        if (car.rig.group.visible && car.rig.lightbarA) {
          (car.rig.lightbarA.material as THREE.MeshStandardMaterial).emissiveIntensity = flashA;
        }
        continue;
      }

      if (car.stopsAtBusStops) {
        for (const stop of this.busStops) {
          if (car.lastStopId === stop.spec.id) continue;
          const sdx = car.pos.x - stop.spec.waitSpotX;
          const sdz = car.pos.z - stop.spec.waitSpotZ;
          if (sdx * sdx + sdz * sdz < 4.5 * 4.5) {
            car.dwellTimer = 1.25;
            car.lastStopId = stop.spec.id;
            stop.waveIntensity = 1.0;
            break;
          }
        }
        if (car.dwellTimer && car.dwellTimer > 0) continue;
        if (car.lastStopId) {
          const prev = this.busStops.find((b) => b.spec.id === car.lastStopId);
          if (prev) {
            const pdx = car.pos.x - prev.spec.waitSpotX;
            const pdz = car.pos.z - prev.spec.waitSpotZ;
            if (pdx * pdx + pdz * pdz > 14 * 14) {
              car.lastStopId = null;
            }
          }
        }
      }

      const target = car.waypoints[car.waypointIdx];
      if (!car.rig.isCustomMesh) {
        if (car.rig.group.visible) car.rig.group.visible = false;
        continue;
      }
      const dx = target.x - car.pos.x;
      const dz = target.z - car.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.2) {
        car.waypointIdx = (car.waypointIdx + 1) % car.waypoints.length;
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        // Same-route vehicle spacing with smooth creep floor so buses & cars NEVER deadlock or freeze
        let speedFactor = 1.0;
        for (let j = 0; j < this.trafficAgents.length; j++) {
          const other = this.trafficAgents[j];
          if (other === car || other.waypoints !== car.waypoints) continue;
          const odx = other.pos.x - car.pos.x;
          const odz = other.pos.z - car.pos.z;
          const dSq = odx * odx + odz * odz;
          if (dSq > 110) continue;
          const sameDir =
            Math.sin(other.yaw) * dirX + Math.cos(other.yaw) * dirZ > 0.88;
          if (!sameDir) continue;
          const fwd = odx * dirX + odz * dirZ;
          if (fwd <= 0 || fwd > 10.5) continue;
          const lat = Math.abs(odx * -dirZ + odz * dirX);
          if (lat < 1.85) {
            if (fwd < 6.0) {
              speedFactor = 0.28; // Gentle creep avoids permanent intersection/stop deadlocks
              break;
            }
            speedFactor = Math.min(speedFactor, 0.28 + ((fwd - 6.0) / 4.5) * 0.72);
          }
        }
        const checkpointFactor = this.policeCheckpoints
          ? this.policeCheckpoints.evaluateTrafficStop(car, {
              pos: car.pos,
              yaw: car.yaw,
              speed: car.speed,
              label: car.label,
              isEmergencySkip: Boolean(car.rig.emergencyKind),
            })
          : 1.0;
        const effectiveSpeed = car.speed * Math.min(speedFactor, checkpointFactor);
        if (effectiveSpeed > 0.05) {
          const step = Math.min(dist, effectiveSpeed * dt);
          car.pos.x += dirX * step;
          car.pos.z += dirZ * step;
        }
        const desiredYaw = Math.atan2(dx, dz);
        car.yaw = lerpAngle(car.yaw, desiredYaw, 9.5, dt);
        car.rig.group.userData.effectiveSpeed = effectiveSpeed;
      }

      const fdx = car.pos.x - focusPos.x;
      const fdz = car.pos.z - focusPos.z;
      const inView = fdx * fdx + fdz * fdz <= vehicleVisSq;
      if (!inView) {
        if (car.rig.group.visible) car.rig.group.visible = false;
        continue;
      }
      if (!car.rig.group.visible) car.rig.group.visible = true;

      // Köprü rampasında (-116 <= x <= -60) aracı köprü asfaltı seviyesine kaldır
      const onDeck = car.pos.x >= -111 && car.pos.x <= -65;
      const onRamp = !onDeck && car.pos.x >= -116 && car.pos.x <= -60;
      const targetY = onDeck ? 0.51 : onRamp ? 0.26 : 0.01;
      car.pos.y += (targetY - car.pos.y) * Math.min(1, dt * 12);

      car.rig.group.position.copy(car.pos);
      car.rig.group.rotation.y = car.yaw;

      const curSpeed =
        typeof car.rig.group.userData.effectiveSpeed === 'number'
          ? car.rig.group.userData.effectiveSpeed
          : car.speed;
      const spin = (curSpeed * dt) / 0.34;
      for (const w of car.rig.wheels) {
        w.rotation.x += spin;
      }
      if (car.rig.bodySlot.userData.excavatorBoom) {
        const boom = car.rig.bodySlot.userData.excavatorBoom as THREE.Object3D;
        boom.rotation.x = Math.sin(this.sirenPhase * 0.28) * 0.14;
      }
      if (car.rig.lightbarA) {
        (car.rig.lightbarA.material as THREE.MeshStandardMaterial).emissiveIntensity = flashA;
      }
      if (car.rig.lightbarB) {
        (car.rig.lightbarB.material as THREE.MeshStandardMaterial).emissiveIntensity = flashB;
      }
    }

    for (let i = 0; i < this.parkedEmergencyRigs.length; i++) {
      const rig = this.parkedEmergencyRigs[i];
      if (!rig.group.visible) continue;
      const p = this.sirenPhase * 0.85 + i * 1.1;
      if (rig.lightbarA) {
        (rig.lightbarA.material as THREE.MeshStandardMaterial).emissiveIntensity =
          Math.sin(p) >= 0 ? 1.55 : 0.14;
      }
      if (rig.lightbarB) {
        (rig.lightbarB.material as THREE.MeshStandardMaterial).emissiveIntensity =
          Math.sin(p) < 0 ? 1.55 : 0.14;
      }
    }

    // Update 4 live Antakya Police Checkpoints (beacons, Yunus/police strobes, officer animations)
    this.policeCheckpoints?.update(dt, focusPos);

    // Update Asayiş / Sivil Polis & Trafik Polisi city foot patrols (strictly outside checkpoints & obstacle-aware)
    for (let i = 0; i < this.asayisPatrolAgents.length; i++) {
      const p = this.asayisPatrolAgents[i];
      const wp = p.waypoints[p.waypointIdx];
      const dx = wp.x - p.pos.x;
      const dz = wp.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.55) {
        p.waypointIdx = (p.waypointIdx + 1) % p.waypoints.length;
        p.stuckTimer = 0;
      } else {
        const prevX = p.pos.x;
        const prevZ = p.pos.z;
        const steered = this.steerNpcDirection(
          p.pos.x,
          p.pos.z,
          dx / dist,
          dz / dist,
          0.48,
          p.avoidSign,
          Math.max(0.95, p.speed * dt + 0.7),
          true,
          true,
        );
        const step = Math.min(dist, p.speed * dt);
        p.pos.x += steered.x * step;
        p.pos.z += steered.z * step;
        this.resolveStaticColliders(p.pos, 0.48);

        // Hard perimeter guard: keep roving patrols out of checkpoint road zones
        for (let c = 0; c < ANTAKYA_CHECKPOINT_SPECS.length; c++) {
          const cp = ANTAKYA_CHECKPOINT_SPECS[c];
          const cdx = p.pos.x - cp.x;
          const cdz = p.pos.z - cp.z;
          const cDist = Math.hypot(cdx, cdz);
          if (cDist < 13.5 && cDist > 0.01) {
            p.pos.x = cp.x + (cdx / cDist) * 13.5;
            p.pos.z = cp.z + (cdz / cDist) * 13.5;
            p.waypointIdx = (p.waypointIdx + 1) % p.waypoints.length;
          }
        }

        const moved = Math.hypot(p.pos.x - prevX, p.pos.z - prevZ);
        if (moved < step * 0.25) {
          p.stuckTimer += dt;
          if (p.stuckTimer >= 0.8) p.avoidSign = p.avoidSign === 1 ? -1 : 1;
          if (p.stuckTimer >= 1.8) {
            p.waypointIdx = (p.waypointIdx + 1) % p.waypoints.length;
            p.stuckTimer = 0;
          }
        } else {
          p.stuckTimer = Math.max(0, p.stuckTimer - dt * 1.5);
        }

        const faceX = moved > 0.004 ? p.pos.x - prevX : steered.x;
        const faceZ = moved > 0.004 ? p.pos.z - prevZ : steered.z;
        p.yaw = lerpAngle(p.yaw, Math.atan2(faceX, faceZ), 9.5, dt);
      }
      const fdx = p.pos.x - focusPos.x;
      const fdz = p.pos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(fdx * fdx + fdz * fdz);
      p.group.visible = lod !== 'hidden';
      if (lod === 'hidden') continue;
      p.pos.y = this.getGroundSurfaceY(p.pos.x, p.pos.z);
      p.group.position.copy(p.pos);
      p.group.rotation.y = p.yaw;
      if (lod === 'frozen') continue;
      p.ctrl.setWorldLookAt?.(this.pickInteractiveLookTarget(p.pos, focusPos, i * 0.31, true));
      p.ctrl.update(dt, 'walk', p.speed / 1.35);
    }

    // Otobüs & Minibüs durağında bekleyen yolcular (Mesafe LOD)
    for (let sIdx = 0; sIdx < this.busStops.length; sIdx++) {
      const stop = this.busStops[sIdx];
      const sdx = stop.spec.x - focusPos.x;
      const sdz = stop.spec.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(sdx * sdx + sdz * sdz);
      if (lod === 'hidden' || lod === 'frozen') continue;

      const wave = stop.waveIntensity;
      for (let wIdx = 0; wIdx < stop.waiters.length; wIdx++) {
        const w = stop.waiters[wIdx];
        if (!w.glbCtrl?.active) {
          if (w.group.visible) w.group.visible = false;
          continue;
        }
        if (!w.group.visible) w.group.visible = true;
        w.phase += dt * 3.8;
        w.glbCtrl.setWorldLookAt?.(
          this.pickInteractiveLookTarget(w.group.position, focusPos, sIdx * 0.4 + wIdx * 0.19, true),
        );
        if (lod === 'full') {
          w.glbCtrl.update(dt, wave > 0.12 ? 'wave' : 'idle', 0.9);
        } else {
          const accum = (this._lodAccumMap.get(w) ?? 0) + dt;
          if (animStepMod) {
            w.glbCtrl.update(accum, wave > 0.12 ? 'wave' : 'idle', 0.9);
            this._lodAccumMap.set(w, 0);
          } else {
            this._lodAccumMap.set(w, accum);
          }
        }
        w.group.position.y = w.baseY;
      }
    }

    // Dükkân, Zincir Market & AVM müşterileri (Yalnızca GLB-hidrate edilmiş & Antakya paketi dışında)
    const isAntakyaPackActive = this.activeNeighborhoodPack?.def.id === 'antakya_hatay';
    for (const sh of this.shoppers) {
      if (isAntakyaPackActive || !sh.glbCtrl?.active) {
        if (sh.group.visible) sh.group.visible = false;
        continue;
      }
      let isShopperMoving = true;
      if (sh.dwellTimer > 0) {
        isShopperMoving = false;
        sh.dwellTimer = Math.max(0, sh.dwellTimer - dt);
        sh.walkPhase += dt * 2.0;
        if (sh.carryBothBagsOnExit) {
          sh.rightBag.visible = true;
        }
      } else {
        const wp = sh.waypoints[sh.waypointIdx];
        const dx = wp.x - sh.pos.x;
        const dz = wp.z - sh.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          const arrivedIdx = sh.waypointIdx;
          sh.waypointIdx = (sh.waypointIdx + 1) % sh.waypoints.length;
          if (sh.dwellWaypointIndices.has(arrivedIdx)) {
            sh.dwellTimer = 1.05;
          }
        } else {
          const step = Math.min(dist, sh.speed * dt);
          sh.pos.x += (dx / dist) * step;
          sh.pos.z += (dz / dist) * step;
          const desiredYaw = Math.atan2(dx, dz);
          sh.yaw = lerpAngle(sh.yaw, desiredYaw, 10, dt);
        }
        sh.walkPhase += dt * sh.speed * 3.1;
      }

      const fdx = sh.pos.x - focusPos.x;
      const fdz = sh.pos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(fdx * fdx + fdz * fdz);
      if (lod === 'hidden') {
        if (sh.group.visible) sh.group.visible = false;
        continue;
      }
      if (!sh.group.visible) sh.group.visible = true;

      sh.group.position.copy(sh.pos);
      sh.group.rotation.y = sh.yaw;

      if (lod === 'frozen') continue;

      if (sh.glbCtrl?.active) {
        const animState = isShopperMoving ? 'walk' : 'idle';
        const animScale = isShopperMoving ? Math.max(0.95, sh.speed * 0.42) : 0.85;
        if (lod === 'full') {
          sh.glbCtrl.update(dt, animState, animScale);
        } else {
          const accum = (this._lodAccumMap.get(sh) ?? 0) + dt;
          if (animStepMod) {
            sh.glbCtrl.update(accum, animState, animScale);
            this._lodAccumMap.set(sh, 0);
          } else {
            this._lodAccumMap.set(sh, accum);
          }
        }
        if (isShopperMoving) {
          const sway = Math.sin(sh.walkPhase) * 0.025;
          sh.leftBag.position.y = 0.72 + sway;
          sh.rightBag.position.y = 0.72 - sway;
        }
      } else if (isShopperMoving) {
        const swing = Math.sin(sh.walkPhase) * 0.56;
        sh.leftLeg.rotation.x = swing;
        sh.rightLeg.rotation.x = -swing;
        sh.leftArm.rotation.x = -0.18 - swing * 0.35;
        sh.rightArm.rotation.x = -0.18 + swing * 0.35;
        sh.torso.position.y = 0.88 + Math.abs(Math.sin(sh.walkPhase)) * 0.032;
      } else {
        sh.leftLeg.rotation.x = 0;
        sh.rightLeg.rotation.x = 0;
        sh.leftArm.rotation.x = Math.sin(sh.walkPhase) * 0.12;
        sh.rightArm.rotation.x = -0.25 + Math.sin(sh.walkPhase * 1.3) * 0.12;
      }
    }

    // Gündüz Caddesi Ekspres Tramvay Hatları (trafikten bağımsız hızlı raylı ulaşım)
    for (const tram of this.trams) {
      if (
        this.playerExpressTram &&
        this.playerExpressTram.group.visible &&
        Math.abs(tram.trackZ - this.playerExpressTram.group.position.z) < 0.8 &&
        Math.abs(tram.x - this.playerExpressTram.lastX) < 25
      ) {
        continue;
      }
      if (tram.dwellTimer > 0) {
        tram.dwellTimer = Math.max(0, tram.dwellTimer - dt);
        continue;
      }
      const { nextIdx, nextDirection } = computeNextTramStationIndex(
        tram.stationIdx,
        tram.direction,
        TRAM_STATIONS.length,
      );
      const targetStation = TRAM_STATIONS[nextIdx];
      const dx = targetStation.x - tram.x;
      if (Math.abs(dx) <= tram.speed * dt + 0.35) {
        tram.x = targetStation.x;
        tram.stationIdx = nextIdx;
        tram.direction = nextDirection;
        tram.dwellTimer = 1.2;
      } else {
        const moveSign = dx >= 0 ? 1 : -1;
        tram.x += moveSign * tram.speed * dt;
        const wheelSpin = (moveSign * tram.speed * dt) / 0.32;
        for (const w of tram.wheels) {
          w.rotation.z -= wheelSpin;
        }
      }
      const tramVisible =
        Math.abs(tram.x - focusPos.x) <= 265 && Math.abs(tram.trackZ - focusPos.z) <= 265;
      if (tram.group.visible !== tramVisible) tram.group.visible = tramVisible;
      if (tramVisible) {
        tram.group.position.set(tram.x, 0.04, tram.trackZ);
      }
    }

    // Yaya Devriye Polis, Jandarma ve Zabıta Animasyonu (Yalnızca GLB-hidrate edilmiş)
    for (let fpIdx = 0; fpIdx < this.footPatrols.length; fpIdx++) {
      const officer = this.footPatrols[fpIdx];
      if (!officer.glbCtrl) {
        if (officer.group.visible) officer.group.visible = false;
        continue;
      }
      const wp = officer.waypoints[officer.waypointIdx];
      const dx = wp.x - officer.pos.x;
      const dz = wp.z - officer.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.4) {
        officer.waypointIdx = (officer.waypointIdx + 1) % officer.waypoints.length;
      } else {
        const step = Math.min(dist, officer.speed * dt);
        officer.pos.x += (dx / dist) * step;
        officer.pos.z += (dz / dist) * step;
        const desiredYaw = Math.atan2(dx, dz);
        officer.yaw = lerpAngle(officer.yaw, desiredYaw, 10, dt);
      }

      const fdx = officer.pos.x - focusPos.x;
      const fdz = officer.pos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(fdx * fdx + fdz * fdz);
      if (lod === 'hidden') {
        if (officer.group.visible) officer.group.visible = false;
        continue;
      }
      if (!officer.group.visible) officer.group.visible = true;

      officer.group.position.copy(officer.pos);
      officer.group.rotation.y = officer.yaw;

      if (lod === 'frozen') continue;

      if (officer.glbCtrl) {
        officer.glbCtrl.setWorldLookAt?.(
          this.pickInteractiveLookTarget(officer.pos, focusPos, fpIdx * 0.29, true),
        );
        const walkRate = officer.speed / 1.35;
        if (lod === 'full') {
          officer.glbCtrl.update(dt, 'walk', walkRate);
        } else {
          const accum = (this._lodAccumMap.get(officer) ?? 0) + dt;
          if (animStepMod) {
            officer.glbCtrl.update(accum, 'walk', walkRate);
            this._lodAccumMap.set(officer, 0);
          } else {
            this._lodAccumMap.set(officer, accum);
          }
        }
      } else {
        officer.walkPhase += dt * officer.speed * 3.2;
        const swing = Math.sin(officer.walkPhase) * 0.58;
        officer.leftLeg.rotation.x = swing;
        officer.rightLeg.rotation.x = -swing;
        officer.leftArm.rotation.x = -swing * 0.75;
        officer.rightArm.rotation.x = swing * 0.75;
        officer.torso.position.y = 0.92 + Math.abs(Math.sin(officer.walkPhase)) * 0.035;
      }
    }

    // Sabit Esnaf, Kasiyer, İstasyon Yolcusu & Harbiye Yemek Alanı 3D GLB NPC (Mesafe LOD)
    for (let slIdx = 0; slIdx < this.staticGlbNpcSlots.length; slIdx++) {
      const slot = this.staticGlbNpcSlots[slIdx];
      const fdx = slot.worldPos.x - focusPos.x;
      const fdz = slot.worldPos.z - focusPos.z;
      const lod = computeFreeRoamEntityLod(fdx * fdx + fdz * fdz);
      if (lod === 'hidden' || lod === 'frozen') continue;
      slot.ctrl.setWorldLookAt?.(
        this.pickInteractiveLookTarget(slot.worldPos, focusPos, slIdx * 0.27, false),
      );
      if (lod === 'full') {
        slot.ctrl.update(dt, slot.state, 0.85);
      } else {
        slot.accumDt += dt;
        if (animStepMod) {
          slot.ctrl.update(slot.accumDt, slot.state, 0.85);
          slot.accumDt = 0;
        }
      }
    }

    // Taş Su Kaynağı ve Harbiye Deresi sürekli akan su animasyonu + çocuk parkı salıncak & tahterevalli
    const flowClock = this.sirenPhase * 0.34;
    for (let i = 0; i < this.flowingWaterMeshes.length; i++) {
      const m = this.flowingWaterMeshes[i];
      if (!m.visible) continue;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && mat.map) {
        mat.map.offset.y = -(flowClock * 0.55 + i * 0.11) % 1;
      }
      mat.emissiveIntensity = 0.36 + Math.sin(flowClock * 2.4 + i) * 0.1;
    }
    for (let i = 0; i < this.playgroundSwings.length; i++) {
      this.playgroundSwings[i].rotation.x = Math.sin(flowClock * 2.1 + i * 1.2) * 0.28;
    }
    for (let i = 0; i < this.playgroundSeesaws.length; i++) {
      this.playgroundSeesaws[i].rotation.z = Math.sin(flowClock * 1.7 + i) * 0.15;
    }
  }

  public update(dt: number, focusPos: THREE.Vector3): FreeRoamUpdateSummary {
    this.ensureFullWorldBuilt();
    this.lastFocusPos.copy(focusPos);
    this.lodFrameCounter = (this.lodFrameCounter + 1) % 60;
    this.simClockSec += dt;
    this.updateStaticCellVisibility(focusPos);

    this.dayCycleTime = (this.dayCycleTime + dt / this.dayCycleDurationSeconds) % 1;
    if (this.activeDialogue) {
      this.activeDialogue.talkPhase += dt;
    }
    const phaseInfo = getDayPhaseInfo(this.dayCycleTime);
    this.updateTrafficVehicles(dt, focusPos);

    for (let i = 0; i < this.landmarks.length; i++) {
      const lm = this.landmarks[i];
      const pulse = 1.25 + Math.sin(this.dayCycleTime * Math.PI * 18 + i) * 0.12;
      lm.ringMesh.scale.set(pulse, pulse, 0.34);
    }

    this.routineBreakdown.home = 0;
    this.routineBreakdown.work = 0;
    this.routineBreakdown.cafe = 0;
    this.routineBreakdown.stroll = 0;
    this.routineBreakdown.photo = 0;

    let activeCount = 0;
    let nearestNpcMessage: string | null = null;
    let nearestNpcDistSq = 22 * 22;
    const animStepMod = this.lodFrameCounter % 3 === 0;
    this.updateHatayCrowdNpcs(dt, focusPos, animStepMod);

    for (const npc of this.npcs) {
      activeCount++;

      if (npc.id === this.controlledNpcId) {
        const inVehicle = this.activeDrivenCar !== null;
        npc.rig.root.visible = !inVehicle;
        npc.shadow.visible = !inVehicle;
        this.routineBreakdown.stroll++;
        npc.districtTitle = resolveAntakyaDistrictTitle(npc.pos);
        continue;
      }

      const isDialoguePartner =
        this.activeDialogue !== null && this.activeDialogue.partnerId === npc.id;
      if (isDialoguePartner && this.activeDialogue) {
        npc.rig.root.visible = true;
        npc.shadow.visible = true;
        this.routineBreakdown.stroll++;
        const playerNpc = this.getNpcById(this.activeDialogue.playerId);
        npc.isMoving = false;
        npc.isSeated = false;
        npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
        npc.walkPhase += dt * 2.4;
        if (playerNpc) {
          const facePlayerYaw = Math.atan2(
            -(playerNpc.pos.x - npc.pos.x),
            -(playerNpc.pos.z - npc.pos.z),
          );
          npc.yaw = lerpAngle(npc.yaw, facePlayerYaw, 10, dt);
        }
        const isPartnerSpeaking = this.activeDialogue.speakerRole === 'npc';
        npc.statusText = isPartnerSpeaking
          ? `${npc.name} konuşuyor`
          : `${npc.name} seni dinliyor`;
        npc.districtTitle = resolveAntakyaDistrictTitle(npc.pos);
        npc.rig.root.position.copy(npc.pos);
        npc.rig.root.rotation.set(0, npc.yaw, 0);
        npc.shadow.position.set(npc.pos.x, 0.025, npc.pos.z);
        npc.shadow.scale.setScalar(1.32);
        this.applyNpcPose(npc, dt, isPartnerSpeaking, !isPartnerSpeaking);
        continue;
      }

      const p = (this.dayCycleTime + npc.phaseOffset) % 1;
      let desiredRoutine: NpcRoutineState;
      if (p < 0.16) desiredRoutine = 'home';
      else if (p < 0.38) desiredRoutine = 'work';
      else if (p < 0.58) desiredRoutine = 'cafe';
      else if (p < 0.78) desiredRoutine = 'photo';
      else desiredRoutine = 'stroll';

      npc.routine = desiredRoutine;
      this.routineBreakdown[desiredRoutine]++;

      let targetX = npc.targets.homePos.x;
      let targetZ = npc.targets.homePos.z;
      let targetYaw = npc.targets.homeYaw;

      if (desiredRoutine === 'home') {
        targetX = npc.targets.homePos.x;
        targetZ = npc.targets.homePos.z;
        targetYaw = npc.targets.homeYaw;
      } else if (desiredRoutine === 'work') {
        targetX = npc.targets.workPos.x;
        targetZ = npc.targets.workPos.z;
        targetYaw = npc.targets.workYaw;
      } else if (desiredRoutine === 'cafe') {
        const seat = this.cafeSeatsWorld[npc.targets.cafeSeatIndex];
        if (seat) {
          targetX = seat.pos.x;
          targetZ = seat.pos.z;
          targetYaw = seat.yaw;
        }
      } else if (desiredRoutine === 'photo') {
        targetX = npc.targets.photoPos.x;
        targetZ = npc.targets.photoPos.z;
        targetYaw = npc.targets.photoYaw;
      } else {
        const wp = npc.targets.strollWaypoints[npc.waypointIdx];
        targetX = wp.x;
        targetZ = wp.z;
      }

      const dx = targetX - npc.pos.x;
      const dz = targetZ - npc.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.35) {
        npc.isMoving = true;
        npc.isSeated = false;
        const prevX = npc.pos.x;
        const prevZ = npc.pos.z;
        const avoidSign: 1 | -1 = npc.avoidSign ?? (npc.phaseOffset > 0.5 ? 1 : -1);
        const steered = this.steerNpcDirection(
          npc.pos.x,
          npc.pos.z,
          dx / dist,
          dz / dist,
          0.48,
          avoidSign,
          Math.max(0.9, npc.speed * dt + 0.65),
          true,
          false,
        );
        const step = Math.min(dist, npc.speed * dt);
        npc.pos.x += steered.x * step;
        npc.pos.z += steered.z * step;
        this.resolveStaticColliders(npc.pos, 0.48);
        npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);

        const moved = Math.hypot(npc.pos.x - prevX, npc.pos.z - prevZ);
        let stuck = npc.stuckTimer ?? 0;
        if (moved < step * 0.25) {
          stuck += dt;
          if (stuck >= 0.8) {
            npc.avoidSign = avoidSign === 1 ? -1 : 1;
          }
          if (stuck >= 1.9) {
            if (desiredRoutine === 'stroll' && npc.targets.strollWaypoints.length > 1) {
              npc.waypointIdx = (npc.waypointIdx + 1) % npc.targets.strollWaypoints.length;
            } else {
              // Step perpendicular away from obstacle to break wall lock cleanly
              const side = npc.avoidSign ?? -avoidSign;
              npc.pos.x += -steered.z * side * 0.38;
              npc.pos.z += steered.x * side * 0.38;
              this.resolveStaticColliders(npc.pos, 0.48);
            }
            stuck = 0;
          }
        } else {
          stuck = Math.max(0, stuck - dt * 1.5);
        }
        npc.stuckTimer = stuck;

        const faceX = moved > 0.004 ? npc.pos.x - prevX : steered.x;
        const faceZ = moved > 0.004 ? npc.pos.z - prevZ : steered.z;
        const moveYaw = Math.atan2(-faceX, -faceZ);
        npc.yaw = lerpAngle(npc.yaw, moveYaw, 10, dt);
        npc.walkPhase += dt * Math.max(2.2, npc.speed * 3.1);
        npc.statusText =
          desiredRoutine === 'home'
            ? `${npc.name} Tarihi Antakya Evi’ne dönüyor`
            : desiredRoutine === 'work'
              ? `${npc.name} işine doğru yürüyor`
              : desiredRoutine === 'cafe'
                ? `${npc.name} kafeye oturmaya gidiyor`
                : desiredRoutine === 'photo'
                  ? `${npc.name} ${this.landmarks[npc.targets.photoSpotIndex].meta.title} fotoğrafına gidiyor`
                  : `${npc.name} Antakya sokaklarında geziyor`;
      } else {
        npc.pos.x = targetX;
        npc.pos.z = targetZ;

        if (desiredRoutine === 'stroll') {
          npc.waypointIdx =
            (npc.waypointIdx + 1) % npc.targets.strollWaypoints.length;
          npc.isMoving = true;
          npc.isSeated = false;
          npc.statusText = `${npc.name} mahallede geziniyor`;
        } else if (desiredRoutine === 'cafe') {
          const seat = this.cafeSeatsWorld[npc.targets.cafeSeatIndex];
          npc.pos.y = seat ? seat.pos.y : 0.28;
          npc.yaw = lerpAngle(npc.yaw, targetYaw, 10, dt);
          npc.isMoving = false;
          npc.isSeated = true;
          npc.walkPhase += dt * 1.6;
          npc.statusText = `${npc.name} ${seat?.cafeName ?? 'kafede'} oturup çay içiyor`;
        } else if (desiredRoutine === 'work') {
          npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
          npc.yaw = lerpAngle(npc.yaw, targetYaw, 9, dt);
          npc.isMoving = false;
          npc.isSeated = false;
          npc.walkPhase += dt * 2.2;
          npc.statusText = `${npc.name} esnaf tezgâhında çalışıyor`;
        } else if (desiredRoutine === 'photo') {
          npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
          npc.yaw = lerpAngle(npc.yaw, targetYaw, 9, dt);
          npc.isMoving = false;
          npc.isSeated = false;
          npc.walkPhase += dt * 1.9;
          const lmTitle = this.landmarks[npc.targets.photoSpotIndex].meta.title;
          npc.statusText = `${npc.name} ${lmTitle} önünde fotoğraf çekiyor`;
        } else {
          npc.pos.y = this.getGroundSurfaceY(npc.pos.x, npc.pos.z);
          npc.yaw = lerpAngle(npc.yaw, targetYaw, 9, dt);
          npc.isMoving = false;
          npc.isSeated = false;
          npc.walkPhase += dt * 1.5;
          npc.statusText = `${npc.name} Antakya Evi avlusunda dinleniyor`;
        }
      }

      const pdx = focusPos.x - npc.pos.x;
      const pdz = focusPos.z - npc.pos.z;
      const pDistSq = pdx * pdx + pdz * pdz;
      const lod = computeFreeRoamEntityLod(pDistSq);

      if (pDistSq < nearestNpcDistSq) {
        nearestNpcDistSq = pDistSq;
        nearestNpcMessage = npc.statusText;
      }

      if (lod === 'hidden') {
        if (npc.rig.root.visible) npc.rig.root.visible = false;
        if (npc.shadow.visible) npc.shadow.visible = false;
        continue;
      }
      if (!npc.rig.root.visible) npc.rig.root.visible = true;
      if (!npc.shadow.visible) npc.shadow.visible = true;

      npc.districtTitle = resolveAntakyaDistrictTitle(npc.pos);

      if (lod === 'full') {
        this.applyNpcPose(npc, dt);
      } else if (lod === 'throttled') {
        const accum = (this._lodAccumMap.get(npc) ?? 0) + dt;
        if (animStepMod) {
          this.applyNpcPose(npc, accum);
          this._lodAccumMap.set(npc, 0);
        } else {
          this._lodAccumMap.set(npc, accum);
        }
      }
    }

    // Keep nearby standing & strolling NPCs, patrol officers, and player separated without clipping
    this.resolveNpcSeparations(focusPos);
    for (const npc of this.npcs) {
      if (!npc.rig.root.visible) continue;
      const shadowBaseY = npc.isSeated
        ? this.getGroundSurfaceY(npc.pos.x, npc.pos.z)
        : npc.pos.y;
      npc.rig.root.position.copy(npc.pos);
      npc.rig.root.rotation.set(0, npc.yaw, 0);
      npc.shadow.position.set(npc.pos.x, shadowBaseY + 0.008, npc.pos.z);
      npc.shadow.scale.setScalar(npc.isSeated ? 0.95 : 1.32);
    }

    const nearbySpot = this.getNearestLandmark(focusPos);

    if (
      this.cachedNpcsRoster.length === 0 ||
      this.simClockSec - this.lastRosterSyncSec >= 0.45
    ) {
      this.lastRosterSyncSec = this.simClockSec;
      this.cachedNpcsRoster = this.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        routine: n.routine,
        statusText: n.statusText,
        districtTitle: n.districtTitle,
      }));
    }

    return {
      dayPhaseId: phaseInfo.id,
      dayPhaseLabel: phaseInfo.label,
      clockLabel: phaseInfo.clockLabel,
      nearbyLandmark: nearbySpot ? nearbySpot.meta : null,
      nearbyNpcMessage: nearestNpcMessage,
      activeNpcsCount: activeCount,
      routineBreakdown: { ...this.routineBreakdown },
      showcaseShots: this.showcaseShots,
      npcsRoster: this.cachedNpcsRoster,
      districtTitle: resolveAntakyaDistrictTitle(focusPos),
    };
  }

  private applyNpcPose(
    npc: NpcAgent,
    dt: number,
    isTalking = false,
    isListening = false,
  ): void {
    const rig = npc.rig;
    const isPhotoPose = !isTalking && !isListening && !npc.isMoving && npc.routine === 'photo';
    npc.cameraProp.visible = isPhotoPose;
    if (npc.bagProp) {
      npc.bagProp.visible =
        !isTalking && !isListening && !npc.isSeated && !isPhotoPose && npc.routine === 'stroll';
    }

    if (isPhotoPose) {
      npc.flashCooldown -= dt;
      if (npc.flashCooldown <= 0) {
        npc.flashCooldown = 3.2 + ((npc.phaseOffset * 10) % 2.4);
        npc.flashTimer = 0.14;
      }
      if (npc.flashTimer > 0) {
        npc.flashTimer -= dt;
        npc.flashMesh.visible = true;
      } else {
        npc.flashMesh.visible = false;
      }
    } else {
      npc.flashMesh.visible = false;
    }

    if (rig.externalModel?.active) {
      rig.visual.position.set(0, npc.isSeated ? -0.34 : 0, 0);
      rig.visual.rotation.set(0, 0, 0);
      if (isTalking || isListening) {
        const partnerId =
          this.activeDialogue && this.activeDialogue.partnerId === npc.id
            ? this.activeDialogue.playerId
            : this.activeDialogue?.partnerId;
        const partner = partnerId ? this.getNpcById(partnerId) : undefined;
        if (partner) {
          this._tmpLookTarget.set(partner.pos.x, partner.pos.y + 1.5, partner.pos.z);
          rig.externalModel.setWorldLookAt?.(this._tmpLookTarget);
        } else {
          rig.externalModel.setWorldLookAt?.(null);
        }
      } else {
        rig.externalModel.setWorldLookAt?.(
          this.pickInteractiveLookTarget(npc.pos, this.lastFocusPos, npc.phaseOffset, true),
        );
      }
      if (npc.isMoving) {
        rig.externalModel.update(dt, 'walk', Math.min(1.12, Math.max(0.88, npc.speed * 0.68)));
      } else if (isTalking) {
        rig.externalModel.update(dt, 'talk', 0.95);
      } else if (isListening) {
        rig.externalModel.update(dt, 'idle', 0.85);
      } else if (isPhotoPose) {
        rig.externalModel.update(dt, 'wave', 0.85);
      } else if (npc.routine === 'work') {
        rig.externalModel.update(dt, 'dance', 0.8);
      } else {
        rig.externalModel.update(dt, 'idle', 0.85);
      }
      return;
    }

    // Natural eye blinking and mouth movement for procedural character fallback
    if (rig.eyelids && rig.eyelids.length > 0) {
      const cyc = (npc.walkPhase * 0.5 + npc.phaseOffset * 5) % (isTalking || isListening ? 1.8 : 4.2);
      const blinkStart = isTalking || isListening ? 1.4 : 3.6;
      const blink =
        cyc >= blinkStart && cyc <= blinkStart + 0.16
          ? Math.sin(((cyc - blinkStart) / 0.16) * Math.PI)
          : 0;
      const lidScaleY = 0.92 + blink * 1.45;
      for (const lid of rig.eyelids) {
        lid.scale.y = lidScaleY;
      }
    }
    if (rig.mouthPart) {
      if (isTalking) {
        const pose = computeSpeakingGesturePose(this.activeDialogue?.talkPhase ?? npc.walkPhase, 1.0);
        rig.mouthPart.scale.set(1.12 + pose.mouthOpen * 0.14, 0.95 + pose.mouthOpen * 0.9, 1);
      } else {
        const sm = 0.5 + 0.5 * Math.sin(npc.walkPhase * 0.8);
        rig.mouthPart.scale.set(1.08 + sm * 0.06, 1.05 + sm * 0.1, 1);
      }
    }

    const organicHead = sampleOrganicGaze(
      this.simClockSec,
      npc.phaseOffset,
      npc.isMoving ? 'walk' : 'idle',
    );

    if (isTalking) {
      const talkT = this.activeDialogue?.talkPhase ?? npc.walkPhase;
      const pose = computeSpeakingGesturePose(talkT, 1.0);
      rig.visual.position.set(0, 0, 0);
      rig.visual.rotation.set(0, 0, 0);
      rig.torso.rotation.set(-0.03, pose.chestYawY, 0);
      rig.head.rotation.set(pose.headNodX, pose.headYawY, 0);
      rig.leftLeg.rotation.set(0, 0, -0.04);
      rig.rightLeg.rotation.set(0, 0, 0.04);
      rig.leftKnee.rotation.set(0, 0, 0);
      rig.rightKnee.rotation.set(0, 0, 0);
      rig.leftArm.rotation.set(-pose.leftArmX * 0.85, 0, -0.16 + pose.leftArmZ);
      rig.rightArm.rotation.set(-pose.rightArmX * 0.95, 0, 0.16 + pose.rightArmZ);
      rig.leftElbow.rotation.set(0.65 + Math.abs(pose.leftElbowZ) * 0.5, 0, 0);
      rig.rightElbow.rotation.set(0.75 + Math.abs(pose.rightElbowZ) * 0.5, 0, 0);
      return;
    }

    if (npc.isSeated) {
      rig.visual.position.set(0, -0.34, 0);
      rig.visual.rotation.set(0, 0, 0);
      rig.torso.rotation.set(0.06, organicHead.yaw * 0.18, 0);
      rig.head.rotation.set(organicHead.pitch * 0.8, -organicHead.yaw * 0.85, 0);
      rig.leftLeg.rotation.set(1.42, 0, -0.06);
      rig.rightLeg.rotation.set(1.42, 0, 0.06);
      rig.leftKnee.rotation.set(-1.38, 0, 0);
      rig.rightKnee.rotation.set(-1.38, 0, 0);

      const sip = Math.max(0, Math.sin(npc.walkPhase * 0.85));
      rig.leftArm.rotation.set(0.32, 0, -0.14);
      rig.leftElbow.rotation.set(0.45, 0, 0);
      rig.rightArm.rotation.set(0.45 + sip * 0.45, 0, 0.12);
      rig.rightElbow.rotation.set(0.55 + sip * 0.55, 0, 0);
      return;
    }

    if (npc.isMoving) {
      const swing = Math.sin(npc.walkPhase);
      const lift = Math.cos(npc.walkPhase);
      rig.visual.position.set(0, Math.abs(swing) * 0.055, 0);
      rig.visual.rotation.set(0.05, 0, 0);
      rig.torso.rotation.set(0.06, swing * 0.13 + organicHead.yaw * 0.14, -swing * 0.03);
      rig.head.rotation.set(-0.02 + organicHead.pitch * 0.7, -swing * 0.09 - organicHead.yaw * 0.78, 0);
      rig.leftLeg.rotation.set(swing * 0.76, 0, 0);
      rig.rightLeg.rotation.set(-swing * 0.76, 0, 0);
      rig.leftKnee.rotation.set(Math.max(0.08, -lift * 0.62), 0, 0);
      rig.rightKnee.rotation.set(Math.max(0.08, lift * 0.62), 0, 0);
      rig.leftArm.rotation.set(-swing * 0.78, 0, -0.12);
      rig.rightArm.rotation.set(swing * 0.78, 0, 0.12);
      rig.leftElbow.rotation.set(0.32 + Math.max(0, swing) * 0.5, 0, 0);
      rig.rightElbow.rotation.set(0.32 + Math.max(0, -swing) * 0.5, 0, 0);
      return;
    }

    if (isPhotoPose) {
      const bob = Math.sin(npc.walkPhase) * 0.04;
      rig.visual.position.set(0, 0, 0);
      rig.visual.rotation.set(0, 0, 0);
      rig.torso.rotation.set(-0.04, 0, 0);
      rig.head.rotation.set(-0.08 + bob, 0, 0);
      rig.leftLeg.rotation.set(0, 0, -0.04);
      rig.rightLeg.rotation.set(0, 0, 0.04);
      rig.leftKnee.rotation.set(0, 0, 0);
      rig.rightKnee.rotation.set(0, 0, 0);
      rig.leftArm.rotation.set(0.95, 0, 0.22);
      rig.rightArm.rotation.set(1.08, 0, -0.22);
      rig.leftElbow.rotation.set(0.88, 0, 0);
      rig.rightElbow.rotation.set(0.94, 0, 0);
      return;
    }

    if (npc.routine === 'work') {
      const craft = Math.sin(npc.walkPhase * 1.4) * 0.24;
      rig.visual.position.set(0, 0, 0);
      rig.visual.rotation.set(0, 0, 0);
      rig.torso.rotation.set(0.08, craft * 0.15, 0);
      rig.head.rotation.set(0.12, craft * 0.2, 0);
      rig.leftLeg.rotation.set(0, 0, -0.05);
      rig.rightLeg.rotation.set(0, 0, 0.05);
      rig.leftKnee.rotation.set(0, 0, 0);
      rig.rightKnee.rotation.set(0, 0, 0);
      rig.leftArm.rotation.set(0.55 + craft * 0.4, 0, -0.14);
      rig.rightArm.rotation.set(0.65 - craft * 0.4, 0, 0.14);
      rig.leftElbow.rotation.set(0.5, 0, 0);
      rig.rightElbow.rotation.set(0.5, 0, 0);
      return;
    }

    const sway = Math.sin(npc.walkPhase) * 0.04;
    rig.visual.position.set(0, 0, 0);
    rig.visual.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, sway + organicHead.yaw * 0.16, 0);
    rig.head.rotation.set(organicHead.pitch * 0.75, sway * 1.4 - organicHead.yaw * 0.8, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, -0.14);
    rig.rightArm.rotation.set(0, 0, 0.14);
    rig.leftElbow.rotation.set(0.2, 0, 0);
    rig.rightElbow.rotation.set(0.2, 0, 0);
  }

  /**
   * 4 Mevsim Dinamik Yüzey Tepkisi:
   * - Karlı havada yollar, parklar, kaldırımlar, çatılar ve dağlar kar tabakasıyla kaplanır (snowCover -> 1)
   * - Yağmur başlayınca karlar erir ve asfalt / parke taşları ıslak parlaklık kazanır (wetness -> 1)
   */
  public applyWeatherSurfaceState(snowCover: number, wetness: number): void {
    const s = Math.max(0, Math.min(1, snowCover));
    const w = Math.max(0, Math.min(1, wetness));
    if (
      Math.abs(s - this.lastWeatherSnow) < 0.004 &&
      Math.abs(w - this.lastWeatherWet) < 0.004
    ) {
      return;
    }
    this.lastWeatherSnow = s;
    this.lastWeatherWet = w;
    const ws = this.weatherSurfaces;

    const blend = (
      mat: THREE.MeshStandardMaterial | undefined,
      baseHex: number,
      wetHex: number,
      wetTintWeight: number,
      snowHex: number,
      snowWeight: number,
      baseRough: number,
      wetRough: number,
      baseEnv: number,
      wetEnv: number,
    ) => {
      if (!mat) return;
      const dryFactor = 1 - s * 0.78;
      this._weatherColorA.setHex(baseHex);
      this._weatherColorB.setHex(wetHex);
      this._weatherColorA.lerp(this._weatherColorB, Math.min(1, w * wetTintWeight * dryFactor));
      this._weatherColorB.setHex(snowHex);
      mat.color.copy(this._weatherColorA).lerp(this._weatherColorB, Math.min(1, s * snowWeight));
      const wetR = baseRough + (wetRough - baseRough) * (w * dryFactor);
      mat.roughness = wetR + (0.86 - wetR) * (s * 0.8);
      mat.envMapIntensity = baseEnv + (wetEnv - baseEnv) * (w * dryFactor) + s * 0.02;
    };

    const isAntakyaPack = this.activeNeighborhoodPack?.def.id === 'antakya_hatay';
    blend(
      ws.terrainMat,
      isAntakyaPack ? 0xcab99c : this.activeNeighborhoodPack ? 0x88909c : 0xe4d4b8,
      0x434952,
      0.46,
      0xe8f0f9,
      0.9,
      0.92,
      0.26,
      0.1,
      0.26,
    );
    blend(ws.parkGrassMat, 0x4aa33e, 0x2f682d, 0.44, 0xeaf2fb, 0.9, 0.88, 0.28, 0.08, 0.18);
    blend(
      ws.plazaMat,
      isAntakyaPack ? 0xc9b698 : this.activeNeighborhoodPack ? 0xc5bfb6 : 0xd3c1a2,
      0x4c535d,
      0.5,
      0xeaf2fa,
      0.88,
      0.9,
      0.2,
      0.1,
      0.34,
    );
    blend(
      ws.asphaltMat,
      isAntakyaPack ? 0x565d68 : 0x5c626c,
      0x222831,
      0.62,
      0xe0eaf5,
      0.74,
      0.84,
      0.15,
      0.14,
      0.48,
    );
    blend(
      ws.intersectionMat,
      isAntakyaPack ? 0x565d68 : 0x5c626c,
      0x222831,
      0.62,
      0xe0eaf5,
      0.74,
      0.84,
      0.15,
      0.14,
      0.48,
    );
    blend(ws.stoneRoadMat, 0xc7b69d, 0x3b424c, 0.54, 0xe8f1fa, 0.84, 0.88, 0.18, 0.1, 0.44);
    blend(ws.roofMat, 0xe5633b, 0x6f7680, 0.34, 0xecf3fb, 0.84, 0.78, 0.26, 0.12, 0.24);
    blend(ws.hillMat, 0x4c7e38, 0x33442c, 0.38, 0xe4edf7, 0.92, 0.9, 0.42, 0.06, 0.1);
    blend(ws.canopyMat, 0x339938, 0x225424, 0.3, 0xe0ecf8, 0.86, 0.84, 0.38, 0.08, 0.14);
    blend(ws.canopyTopMat, 0x53be45, 0x336f2e, 0.3, 0xedf4fc, 0.88, 0.82, 0.34, 0.08, 0.14);

    if (ws.snowOverlayMat) {
      const showOverlay = s > 0.02;
      ws.snowOverlayMat.opacity = Math.min(0.92, s * 0.94);
      for (const m of ws.snowOverlays) {
        m.visible = showOverlay;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.activeDrivenCar = null;
    this.worldGlbBatchToken++;
    this.drivableCars.length = 0;
    for (const npc of this.npcs) {
      npc.rig.externalModel?.dispose();
    }
    for (const vNpc of this.titleVignetteNpcs) {
      vNpc.rig.externalModel?.dispose();
    }
    for (const officer of this.footPatrols) {
      officer.glbCtrl?.dispose();
    }
    for (const sh of this.shoppers) {
      sh.glbCtrl?.dispose();
    }
    for (const stop of this.busStops) {
      for (const w of stop.waiters) {
        w.glbCtrl?.dispose();
      }
    }
    for (const slot of this.staticGlbNpcSlots) {
      slot.ctrl.dispose();
    }
    this.staticGlbNpcSlots.length = 0;
    for (const npc of this.hatayCrowdNpcs) {
      this.root.remove(npc.group);
      npc.ctrl.dispose();
    }
    this.hatayCrowdNpcs.length = 0;
    this.hatayCrowdSpawned = false;
    for (const off of this.antakyaTrafficOfficers) {
      this.root.remove(off.group);
      off.ctrl.dispose();
    }
    this.antakyaTrafficOfficers.length = 0;
    for (const obj of this.antakyaExtraObjects) {
      obj.parent?.remove(obj);
    }
    this.antakyaExtraObjects.length = 0;
    this.antakyaExtraColliders.length = 0;
    this.policeCheckpoints?.dispose();
    this.policeCheckpoints = null;
    this.roadWritings?.dispose();
    this.roadWritings = null;
    for (const p of this.asayisPatrolAgents) {
      this.root.remove(p.group);
      p.ctrl.dispose();
    }
    this.asayisPatrolAgents.length = 0;
    this.asayisPatrolsSpawned = false;
    this.yunusPassengers.length = 0;
    this.yunusVehicleVisuals.length = 0;
    this.antakyaExtrasApplied = false;
    this.legacyAtaturkMonument = null;
    if (typeof document !== 'undefined') {
      delete document.body.dataset.hatayNpcs;
      delete document.body.dataset.antakyaExtras;
      delete document.body.dataset.antakyaExtrasV2;
    }
    this.weatherSurfaces.snowOverlayMat?.dispose();
    this.weatherSurfaces.snowOverlays.forEach((m) => m.geometry.dispose());
    this.weatherSurfaces.snowOverlays.length = 0;
    this.npcs.length = 0;
    this.titleVignetteNpcs.length = 0;
    this.trafficAgents.length = 0;
    this.parkedCityRigs.length = 0;
    this.parkedEmergencyRigs.length = 0;
    this.footPatrols.length = 0;
    this.shoppers.length = 0;
    this.busStops.length = 0;
    this.trams.length = 0;
    for (const m of this.flowingWaterMeshes) {
      const mat = m.material as THREE.MeshStandardMaterial | undefined;
      if (mat?.map && mat.map !== this.textures.seaWaterTex) {
        mat.map.dispose();
      }
      mat?.dispose();
    }
    this.flowingWaterMeshes.length = 0;
    this.playgroundSwings.length = 0;
    this.playgroundSeesaws.length = 0;
    if (this.neighborhoodBatches.length > 0) {
      for (const batch of this.neighborhoodBatches) {
        this.root.remove(batch.group);
      }
      disposeSpatialInstancedBatches(this.neighborhoodBatches);
      this.neighborhoodBatches = [];
    }
    for (const tex of this.ownedNeighborhoodTextures) {
      tex.dispose();
    }
    this.ownedNeighborhoodTextures.length = 0;
    this.activeNeighborhoodPack = null;
    this.pendingNeighborhoodPack = null;
    this.legacyProceduralObjects.length = 0;
    this.legacyProceduralColliders.clear();
    this.neighborhoodColliders.length = 0;
    this.staticCells.clear();
    this.colliderGrid.clear();
    this._lodAccumMap.clear();
    this.cachedNpcsRoster = [];
  }
}
