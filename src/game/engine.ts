import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { SoundEngine } from './audio';
import {
  applyStandardCharacterMotionPose,
  buildCharacterById,
  type CharacterRig,
} from './characterFactory';
import {
  type CharacterLoadStatus,
} from './characterLoader';
import {
  getDriveVariantForCharacterId,
  mountDriveCharacterOnRig,
} from './hatayNpcRig';
import { sampleTourState, TOUR_DURATION_SEC } from './spectatorTour';
import {
  buildAntakyaBuilding,
  buildAsiSkylineCluster,
  buildBougainvilleaWall,
  buildBridgeHeadCluster,
  buildCloudCluster,
  buildCoastalLamp,
  buildCollectibleModel,
  buildDistantShoreline,
  buildFestivePineTree,
  buildHighlandCluster,
  buildIskenderunBuilding,
  buildMeclisStoneBridge,
  buildMemorialWallMonument,
  buildMonumentModel,
  buildNightFestiveCluster,
  buildObstacleModel,
  buildOliveTree,
  buildOverpassModel,
  buildPalmTree,
  buildPoliceDogRig,
  buildPoliceOfficerRig,
  buildPowerUpModel,
  buildRiverRailing,
  buildSkyDome,
  buildSpeedPadModel,
  buildStoneClockTower,
  buildStoneRiverBridgeModel,
  buildTitleWelcomeArch,
  buildTrampolineModel,
  buildTurkishFlagPole,
  buildUnderpassTunnelModel,
  buildWaterfrontTerrace,
  type MuralKind,
  type PoliceDogRig,
  type PoliceRig,
  type TitleWelcomeArchRig,
  type TrampolineRig,
} from './models';
import { buildTrafficLight, buildTrafficSignPost } from './freeRoamProps';
import {
  AntakyaLivingWorld,
  type DrivableVehicleAgent,
  type FreeRoamUpdateSummary,
} from './freeRoamWorld';
import {
  DEFAULT_NEIGHBORHOOD_SCENE_ID,
  planEndlessChunkNeighborhood,
} from './neighborhoodLayout';
import {
  applyNeighborhoodWeatherAndLighting,
  buildChunkNeighborhoodGroup,
  createAntakyaLaneOverlayTexture,
  createAntakyaLimestoneTexture,
  createNeighborhoodRoadTexture,
  createNeighborhoodSurfaceTextures,
  loadNeighborhoodPack,
  type LoadedNeighborhoodPack,
} from './neighborhoodWorld';
import {
  preloadHatayNpcAssets,
  spawnHatayNpcInstance,
  type HatayNpcGender,
} from './hatayNpcRig';
import type { ExternalCharacterController } from './threeHelpers';
import {
  VOICE_DIALOGUE_CLIPS,
  resolveVoiceClipUrl,
  selectNpcConversation,
  type ConversationLine,
} from './npcDialogue';
import {
  CHASE_DANGER_GAP,
  GRAVITY_ACCEL,
  MAX_CHASE_GAP,
  NORMAL_JUMP_VELOCITY,
  SCENE_ZONE_SEGMENT_METERS,
  SKATEBOARD_COOLDOWN,
  SKATEBOARD_DURATION,
  activateSkateboard,
  addCollectibleStockToVault,
  addGoldToVault,
  advanceMultiplier,
  classifyHitSeverity,
  computeDynamicFov,
  computeNearMissPoints,
  computePowerUpDuration,
  computeRunSpeed,
  computeSurfaceHeightAt,
  computeTrampolineJumpVelocity,
  consumeSkateboardOnHit,
  consumeStarterShieldForRun,
  createInitialChaseState,
  createInitialSkateboardState,
  deletePhotoFromAlbum,
  evaluateObstacleInteraction,
  getActiveSpecialModifiers,
  getCharacterConfig,
  getCollectiblePoints,
  getEffectiveScoreMultiplier,
  getEquippedSkateboardConfig,
  getInitialSceneZoneForEndless,
  getNextCulturalMilestone,
  getNextRunnerCameraMode,
  getNextSceneZone,
  getObstacleBoundingBox,
  getRunnerCameraMeta,
  getSceneZoneConfig,
  loadMarketState,
  loadPhotoAlbumState,
  planSpawnGroup,
  recordAchievementProgress,
  recordCapturedPhoto,
  resolveChaseOnCollision,
  resolveSurfaceAndWallBounds,
  saveBestScore,
  saveMarketState,
  stepChaseState,
  stepSkateboardState,
  type BridgeSurface,
  type ChaseState,
  type FreeRoamVehicleDriveInput,
  type OverpassSurface,
  type SkateboardState,
} from './rules';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  BASE_FOV,
  BASE_RUN_SPEED,
  CHARACTERS,
  CINEMATIC_CAMERA_META,
  FREE_ROAM_LANDMARKS,
  LANE_X_POSITIONS,
  MONUMENT_META,
  POWERUP_META,
  type AchievementSaveState,
  type ActivePowerUpStatus,
  type CharacterId,
  type CinematicCameraMode,
  type CollectibleKind,
  type CulturalCard,
  type FreeRoamControlMode,
  type FreeRoamLandmarkId,
  type GameState,
  type HudSnapshot,
  type MarketSaveState,
  type MonumentCard,
  type MonumentKind,
  type NearMissEvent,
  type ObstacleKind,
  type PhotoAlbumEntry,
  type PhotoAlbumSaveState,
  type PickupFeedbackEvent,
  type PlayMode,
  type PoliceCheckpointCase,
  type PoliceCheckpointOutcome,
  type PoliceCheckpointStats,
  type PowerUpKind,
  type RegionId,
  type RunSummary,
  type RunnerCameraMode,
  type SceneZoneBadge,
  type SceneZoneConfig,
  type SceneZoneId,
  type VaultFlyEvent,
} from './types';
import { TRAM_CORRIDOR_Z, TRAM_EXPRESS_PLAYER_SPEED } from './freeRoamTransitData';
import {
  advanceWeatherCycle,
  createWeatherCycleState,
  getWeatherVisualParams,
  parseWeatherQueryParam,
  setWeatherSeasonOverride,
  type WeatherCycleState,
  type WeatherSeasonId,
  type WeatherVisualParams,
} from './weatherSeasons';

interface PooledObstacle {
  kind: ObstacleKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  baseY: number;
  z: number;
  speedOffset: number;
  nearMissAwarded: boolean;
  smashed: boolean;
  smashVx: number;
  smashVy: number;
  smashVz: number;
  smashRot: number;
}

interface PooledCollectible {
  kind: CollectibleKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  baseY: number;
  x: number;
  y: number;
  z: number;
  magnetized: boolean;
}

interface PooledPowerUp {
  kind: PowerUpKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  z: number;
}

interface PooledSpeedPad {
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  z: number;
  triggered: boolean;
}

interface PooledTrampoline {
  rig: TrampolineRig;
  active: boolean;
  lane: number;
  z: number;
  triggered: boolean;
  bounceAnim: number;
}

interface PooledOverpass extends OverpassSurface {
  mesh: THREE.Group;
  active: boolean;
}

interface PooledUnderpass {
  mesh: THREE.Group;
  active: boolean;
  z: number;
}

interface PooledBridge extends BridgeSurface {
  mesh: THREE.Group;
  active: boolean;
}

interface PooledMonument {
  kind: MonumentKind;
  mesh: THREE.Group;
  active: boolean;
  z: number;
  cardShown: boolean;
}

interface TrackChunk {
  group: THREE.Group;
  antakyaDecor: THREE.Group;
  iskenderunDecor: THREE.Group;
  bridgeHeadDecor: THREE.Group;
  skylineDecor: THREE.Group;
  highlandDecor: THREE.Group;
  nightLightsDecor: THREE.Group;
  neighborhoodDecor?: THREE.Group;
  legacyChunkNodes: THREE.Object3D[];
  roadSurfaceNodes: THREE.Object3D[];
  leftTrees: THREE.Object3D[];
  leftWaterfrontProps: THREE.Object3D[];
  rightSideProps: THREE.Object3D[];
  roadsideWalls: THREE.Object3D[];
  wantBridgeHead: boolean;
  wantSkyline: boolean;
  wantHighland: boolean;
  wantNightLights: boolean;
  z: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const CHUNK_LENGTH = 24;
const CHUNK_COUNT = 11;
const PARTICLE_COUNT = 140;
const SNOW_COUNT = 180;
const RAIN_COUNT = 700;
const MONUMENT_ORDER: readonly MonumentKind[] = [
  'habibi_neccar',
  'st_pierre',
  'meclis_binasi',
  'antakya_evi',
  'ulu_camii',
  'kaptan_pasa',
  'ataturk_aniti',
];
const POWERUP_KINDS: readonly PowerUpKind[] = [
  'doner',
  'kunefe_magnet',
  'nar_elixir',
];
const CAMERA_MODES_ORDER: readonly CinematicCameraMode[] = [
  'follow',
  'cinematic_orbit',
  'street_low',
  'landmark_showcase',
  'photo_fpv',
];
const ARCH_INTERVAL_METERS = 88;
const SETPIECE_INTERVAL_METERS = 64;
export const FREE_ROAM_FOLLOW_DIST = 5.65;
export const FREE_ROAM_FOLLOW_HEIGHT = 2.85;
export const FREE_ROAM_FOLLOW_SIDE = 0.55;
export const FREE_ROAM_LOOK_AHEAD = 3.2;
export const FREE_ROAM_LOOK_Y = 1.55;
export const FREE_ROAM_WALK_SPEED = 6.2;
export const FREE_ROAM_SPRINT_SPEED = 10.5;

// Pre-allocated scratch math objects (zero GC in render loop)
const _mat4 = new THREE.Matrix4();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _targetColor = new THREE.Color();
const _frForward = new THREE.Vector3();
const _frRight = new THREE.Vector3();
const _frMoveDir = new THREE.Vector3();
const _frCamGoal = new THREE.Vector3();
const _frLookGoal = new THREE.Vector3();
const _pickRaycaster = new THREE.Raycaster();
const _pickNdc = new THREE.Vector2();
const _spectatorFocus = new THREE.Vector3();
const _runCamGoal = new THREE.Vector3();
const _runLookGoal = new THREE.Vector3();
const _weatherColorA = new THREE.Color();
const _weatherColorB = new THREE.Color();
const _snowGroundTarget = new THREE.Color(0xf3f7fc);
const _snowRoadTarget = new THREE.Color(0xeef4fb);
const _wetTintTarget = new THREE.Color(0x9fb0c2);

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onPauseRequest: () => void;
  onMuteToggleRequest: () => void;
  onStartFromTitleRequest: () => void;
  onMarketStateChange?: (state: MarketSaveState) => void;
  onAchievementsChange?: (state: AchievementSaveState) => void;
  onCharacterLoadStatus?: (status: CharacterLoadStatus) => void;
  onPhotoCaptured?: (payload: {
    entry: PhotoAlbumEntry;
    isNewDiscovery: boolean;
    bonusGold: number;
    nextAlbum: PhotoAlbumSaveState;
  }) => void;
  onFreeRoamTouchVisual?: (
    active: boolean,
    ox: number,
    oy: number,
    cx: number,
    cy: number,
    sprinting: boolean,
  ) => void;
}

export class RunnerEngine {
  private container: HTMLElement;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private skyMesh!: THREE.Mesh;
  private clouds: THREE.Group[] = [];
  private cloudMaterials: THREE.MeshStandardMaterial[] = [];
  private decorClearanceDirty = true;
  private textures!: ProceduralTexturePack;
  private isSoftwareGl = false;

  private clock = new THREE.Clock();
  private smoothedDt = 1 / 60;
  private frameId = 0;
  private isTimerFrame = false;
  private disposed = false;

  private gameState: GameState = 'title';
  private characterId: CharacterId = 'furkan';
  private regionId: RegionId = 'antakya';
  private activeBaseRegion: RegionId = 'antakya';
  private playMode: PlayMode = 'free_roam';
  private activeZoneId: SceneZoneId = 'uzun_carsi';
  private activeZoneConfig: SceneZoneConfig = getSceneZoneConfig(this.activeZoneId);
  private nextZoneDistance = SCENE_ZONE_SEGMENT_METERS;
  private activeZoneBadge: SceneZoneBadge | null = null;
  private zoneBadgeTimer = 0;
  private zoneBadgeSeq = 0;
  private insideTunnel = false;

  // Target atmosphere colors/scalars for smooth region transitions (zero allocations per frame)
  private targetSkyTopHex = this.activeZoneConfig.skyTopHex;
  private targetSkyHorizonHex = this.activeZoneConfig.skyHorizonHex;
  private targetFogHex = this.activeZoneConfig.fogHex;
  private targetFogDensity = this.activeZoneConfig.fogDensity;
  private targetSunHex = this.activeZoneConfig.sunHex;
  private targetSunIntensity = this.activeZoneConfig.sunIntensity;
  private targetHemiSkyHex = this.activeZoneConfig.hemiSkyHex;
  private targetHemiGroundHex = this.activeZoneConfig.hemiGroundHex;
  private targetHemiIntensity = this.activeZoneConfig.hemiIntensity;
  private targetRimHex = this.activeZoneConfig.rimHex;
  private targetRimIntensity = this.activeZoneConfig.rimIntensity;
  private targetGroundHex = this.activeZoneConfig.groundHex;
  private targetSeaHex = this.activeZoneConfig.seaHex;
  private targetWaterRoughness = this.activeZoneConfig.waterRoughness;
  private targetWaterMetalness = this.activeZoneConfig.waterMetalness;
  private targetRoadTintHex = this.activeZoneConfig.roadTintHex;
  private targetSnowHex = this.activeZoneConfig.snowHex;
  private targetSnowOpacity = this.activeZoneConfig.snowOpacity;

  // Character rigs cache
  private characterRigs = new Map<CharacterId, CharacterRig>();
  private characterLoadStatuses = new Map<CharacterId, CharacterLoadStatus>();
  private activeRig!: CharacterRig;
  private playerShadow!: THREE.Mesh;
  private policeRig!: PoliceRig;
  private policeDogRig!: PoliceDogRig;
  private policeShadow!: THREE.Mesh;
  private policeDogShadow!: THREE.Mesh;

  // World & Pools
  private roadMat!: THREE.MeshStandardMaterial;
  private sidewalkMat!: THREE.MeshStandardMaterial;
  private roadCurbMat!: THREE.MeshStandardMaterial;
  private chunks: TrackChunk[] = [];
  private seaPlane!: THREE.Mesh;
  private groundPlane!: THREE.Mesh;
  private neighborhoodPack: LoadedNeighborhoodPack | null = null;
  private neighborhoodRoadTex: THREE.Texture | null = null;
  private antakyaLaneMat: THREE.MeshBasicMaterial | null = null;
  private antakyaSidewalkMat: THREE.MeshStandardMaterial | null = null;
  private antakyaSidewalkNpcs: Array<{
    group: THREE.Group;
    ctrl: ExternalCharacterController;
    side: -1 | 1;
    dirZ: -1 | 1;
    speed: number;
    z: number;
    gender: HatayNpcGender;
  }> = [];
  private antakyaNpcsSpawned = false;
  private readonly ownedNeighborhoodTextures: THREE.Texture[] = [];
  private lastNeighborhoodEnvKey = '';
  private obstaclePool: PooledObstacle[] = [];
  private coinPool: PooledCollectible[] = [];
  private powerUpPool: PooledPowerUp[] = [];
  private speedPadPool: PooledSpeedPad[] = [];
  private trampolinePool: PooledTrampoline[] = [];
  private overpassPool: PooledOverpass[] = [];
  private underpassPool: PooledUnderpass[] = [];
  private bridgePool: PooledBridge[] = [];
  private activeOverpassesBuf: OverpassSurface[] = [];
  private activeBridgesBuf: BridgeSurface[] = [];
  private monumentPool: PooledMonument[] = [];
  private archPool: PooledMonument[] = [];
  private monumentCursor = 0;
  private nextMonumentZ = -68;
  private nextArchZ = -32;
  private nextSetpieceZ = -84;
  private setpieceCursor = 0;
  private obstacleVariantCursor = 0;
  private runnerCameraMode: RunnerCameraMode = 'follow';
  private runnerCamOrbitTime = 0;
  private lastStaticObstacleLanes: number[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowSpeeds!: Float32Array;
  private snowDrifts!: Float32Array;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private rainSpeeds!: Float32Array;
  private weatherCycle: WeatherCycleState = createWeatherCycleState('sunny', false);
  private weatherVisuals: WeatherVisualParams = getWeatherVisualParams(
    this.weatherCycle,
  );
  private weatherHudLastSeason: WeatherSeasonId = 'sunny';
  private weatherHudLastSnowStep = 0;

  // Player kinematics
  private targetLane = 1;
  private playerX = 0;
  private playerTilt = 0;
  private camLookX = 0;
  private playerY = 0;
  private playerVy = 0;
  private currentFloorY = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private trampolineFlipTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private runPhase = 0;
  private prevStepSign = 1;
  private titleFacePhase = 0;
  private titleCinTime = 0;
  private decorAnimPhase = 0;
  private titleWelcomeArch!: TitleWelcomeArchRig;
  private titleWelcomeArchZ = -4.35;
  private titleWelcomeArchActive = true;
  private wavingFlags: THREE.Object3D[] = [];
  private titleCamCurve: THREE.CatmullRomCurve3 | null = null;
  private titleLookCurve: THREE.CatmullRomCurve3 | null = null;
  private titleCamLastPortrait: boolean | null = null;
  private readonly titleCamPosVec = new THREE.Vector3();
  private readonly titleCamLookVec = new THREE.Vector3();

  // Police & Dog Chase state
  private chaseState: ChaseState = createInitialChaseState();
  private policeX = -0.45;
  private dogX = 0.68;
  private stumbleWobbleTimer = 0;
  private stumbleSlowTimer = 0;
  private stumbleGraceCooldown = 0;
  private caughtByPolice = false;
  private chaseStepTimer = 0;

  // Double-tap Skateboard & Market state
  private marketState: MarketSaveState = loadMarketState();
  private starterShieldActive = false;
  private currentSkateDuration = SKATEBOARD_DURATION;
  private skateboardState: SkateboardState = createInitialSkateboardState();
  private skateTrailCooldown = 0;
  private lastTapTime = 0;
  private lastTapX = 0;
  private lastTapY = 0;

  // Run telemetry & rules state
  private distance = 0;
  private score = 0;
  private coins = 0;
  private meatCollected = 0;
  private dessertCollected = 0;
  private runNearMissCount = 0;
  private passiveImmunityTimer = 0;
  private passiveImmunityTotal = 0;
  private multiplier = 1.0;
  private currentSpeed = BASE_RUN_SPEED;
  private speedBoostTimer = 0;
  private nextSpawnZ = -26;
  private spawnPatternIndex = 0;

  // Power-ups
  private powerTimers: Record<PowerUpKind, number> = {
    doner: 0,
    kunefe_magnet: 0,
    nar_elixir: 0,
  };
  private powerTotals: Record<PowerUpKind, number> = {
    doner: 1,
    kunefe_magnet: 1,
    nar_elixir: 1,
  };

  // Juice / Camera / Cards
  private trauma = 0;
  private hitstopTimer = 0;
  private dyingTimer = 0;
  private isDying = false;
  private trailCooldown = 0;
  private slideParticleCooldown = 0;
  private nearMissSeq = 0;
  private activeNearMiss: NearMissEvent | null = null;
  private nearMissTimer = 0;
  private pickupToastSeq = 0;
  private activePickupToast: PickupFeedbackEvent | null = null;
  private pickupToastTimer = 0;
  private vaultFlySeq = 0;
  private pendingVaultFlyEvents: VaultFlyEvent[] = [];
  private shownMilestones = new Set<string>();
  private activeCulturalCard: CulturalCard | null = null;
  private culturalCardTimer = 0;
  private activeMonumentCard: MonumentCard | null = null;
  private monumentCardTimer = 0;
  private hudSyncTimer = 0;

  // Touch swipe state
  private touchStartX = 0;
  private touchStartY = 0;
  private touchHandled = false;
  private resizeObserver: ResizeObserver | null = null;

  // Free-Roam Antakya Living World & Photo Mode
  private livingWorld!: AntakyaLivingWorld;
  private freeRoamControlMode: FreeRoamControlMode = 'spectator';
  private freeRoamControlledNpcId: CharacterId | null = null;
  private freeRoamSpectatorPos = new THREE.Vector3(0, 14, 24);
  private freeRoamSpectatorPitch = -0.22;
  private freeRoamPos = new THREE.Vector3(0, 0, 10);
  private freeRoamY = 0;
  private freeRoamVy = 0;
  private freeRoamGrounded = true;
  private freeRoamYaw = 0;
  private freeRoamWalkPhase = 0;
  private freeRoamCameraMode: CinematicCameraMode = 'follow';
  private freeRoamCamOrbitAngle = 0;
  private freeRoamFollowYaw = 0;
  private freeRoamShowcaseIdx = 0;
  private freeRoamShowcaseTimer = 0;
  private freeRoamCamLookTarget = new THREE.Vector3(0, 1.35, 6);
  private freeRoamKeys = {
    forward: false,
    back: false,
    left: false,
    right: false,
    up: false,
    down: false,
    sprint: false,
    brake: false,
  };
  private freeRoamDriveTouch = {
    forward: false,
    back: false,
    left: false,
    right: false,
    brake: false,
  };
  private activeDrivenCar: DrivableVehicleAgent | null = null;
  private freeRoamNearbyDrivableCar: { id: string; label: string; distance: number } | null = null;
  private freeRoamJoystick = { x: 0, y: 0 };
  private freeRoamSummary: FreeRoamUpdateSummary | null = null;
  private freeRoamPointers = new Map<
    number,
    { ox: number; oy: number; cx: number; cy: number; startTime: number }
  >();
  private freeRoamTouchTurn = 0;
  private freeRoamTouchMove = 0;
  private freeRoamTouchSprint = false;
  private freeRoamTouchPitch = 0;
  private freeRoamPrevTwoFingerMid: { x: number; y: number } | null = null;
  private freeRoamLastTapTime = 0;
  private freeRoamLastTapX = 0;
  private freeRoamLastTapY = 0;
  private freeRoamFollowZoom = FREE_ROAM_FOLLOW_DIST;
  private freeRoamDialogueInteractionCount = 0;
  private freeRoamAutoGreetCooldowns = new Map<CharacterId, number>();
  private freeRoamNearbyTalkNpc: { id: CharacterId; name: string; distance: number } | null = null;
  private freeRoamNearbyCheckpoint: {
    id: string;
    title: string;
    district: string;
    stateLabel: string;
    isDrivingPlayer: boolean;
    stoppedVehicleLabel: string | null;
    distance: number;
  } | null = null;
  private activeCheckpointCase: PoliceCheckpointCase | null = null;
  private checkpointStats: PoliceCheckpointStats = {
    checkedCount: 0,
    passedCount: 0,
    warningCount: 0,
    finedCount: 0,
  };
  private freeRoamTramRide: {
    targetStationName: string;
    targetX: number;
    targetZ: number;
    trackZ: number;
  } | null = null;
  private titleWelcomePlayed = false;
  private freeRoamWelcomeActive = false;
  private freeRoamWelcomeTimer = 0;
  private freeRoamDialogueSession: {
    playerId: CharacterId;
    partnerId: CharacterId;
    partnerName: string;
    lines: ConversationLine[];
    lineIndex: number;
    lineTimer: number;
    gapTimer: number;
  } | null = null;
  private photoAlbumState: PhotoAlbumSaveState = loadPhotoAlbumState();
  private photoCaptureCanvas: HTMLCanvasElement | null = null;
  private tourLoopPaused = false;
  private tourDriverCarId: string | null = null;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;

    const urlParams =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const queryWeather = parseWeatherQueryParam(urlParams?.get('weather'));
    const lockWeather = urlParams?.get('weatherLock') === '1';
    if (queryWeather) {
      this.weatherCycle = createWeatherCycleState(queryWeather, lockWeather);
      this.weatherVisuals = getWeatherVisualParams(this.weatherCycle);
      this.weatherHudLastSeason = this.weatherCycle.seasonId;
      this.weatherHudLastSnowStep = Math.round(this.weatherCycle.snowCover * 10);
    }

    this.initRendererAndScene();
    this.initCharacterRigs();
    this.initTrackAndPools();
    this.applySceneZone(getInitialSceneZoneForEndless(this.regionId), true, false);
    this.characterId = 'hakan';
    this.selectCharacter(this.characterId);
    this.sound.setOnMusicTrackChange(() => {
      if (!this.disposed && this.gameState === 'playing') {
        this.emitHud();
      }
    });
    this.bindEvents();

    if (typeof window !== 'undefined') {
      (
        window as unknown as {
          __hataySetWeather?: (
            seasonId: WeatherSeasonId,
            opts?: { locked?: boolean; snowCover?: number; wetness?: number },
          ) => void;
          __hatayInspectView?: (
            cx: number,
            cy: number,
            cz: number,
            lx: number,
            ly: number,
            lz: number,
          ) => void;
        }
      ).__hataySetWeather = (seasonId, opts) => {
        this.weatherCycle = setWeatherSeasonOverride(
          this.weatherCycle,
          seasonId,
          opts,
        );
        this.weatherVisuals = getWeatherVisualParams(this.weatherCycle);
        this.weatherHudLastSeason = this.weatherCycle.seasonId;
        this.weatherHudLastSnowStep = Math.round(this.weatherCycle.snowCover * 10);
        this.snapSceneAtmosphere();
        this.renderer.render(this.scene, this.camera);
        if (this.gameState === 'playing') {
          this.emitHud();
        }
      };
      (
        window as unknown as {
          __hatayInspectView?: (
            cx: number,
            cy: number,
            cz: number,
            lx: number,
            ly: number,
            lz: number,
          ) => void;
        }
      ).__hatayInspectView = (cx, cy, cz, lx, ly, lz) => {
        this.freeRoamControlMode = 'spectator';
        this.freeRoamControlledNpcId = null;
        this.livingWorld?.setControlledNpc(null);
        this.freeRoamSpectatorPos.set(cx, cy, cz);
        this.freeRoamCamLookTarget.set(lx, ly, lz);
        const dx = lx - cx;
        const dy = ly - cy;
        const dz = lz - cz;
        const horiz = Math.max(0.01, Math.hypot(dx, dz));
        this.freeRoamFollowYaw = Math.atan2(-dx, -dz);
        this.freeRoamSpectatorPitch = Math.atan2(dy, horiz);
        this.freeRoamTouchPitch = 0;
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(lx, ly, lz);
        this.skyMesh.position.set(cx, 0, cz);
        this.livingWorld?.update(0.016, new THREE.Vector3(lx, 0, lz));
        this.renderer.render(this.scene, this.camera);
        this.emitHud();
      };

      (window as unknown as { __hatayTour?: unknown }).__hatayTour = {
        durationSec: TOUR_DURATION_SEC,
        setAutoLoopPaused: (paused: boolean) => {
          this.tourLoopPaused = paused;
          if (!paused && !this.disposed) {
            this.scheduleNextFrame();
          }
        },
        stepTo: (timeSec: number, dtSec = 0.08) => {
          if (this.disposed || !this.livingWorld) return null;
          if (this.playMode !== 'free_roam') this.setPlayConfig('free_roam');
          if (this.gameState !== 'playing') this.startRun();
          const state = sampleTourState(timeSec);
          const { shot, shotProgress: u, camPos, lookAt, fov, activeVoice, dayCycleTime } = state;

          // Keep ambient sky bright and crisp, gently warming toward golden hour at sunset finale
          this.livingWorld.setDayCycleTime(dayCycleTime);
          const goldenT = THREE.MathUtils.clamp((dayCycleTime - 0.56) / 0.16, 0, 1);
          if (this.dirLight) {
            this.dirLight.color.setRGB(
              THREE.MathUtils.lerp(1.0, 1.0, goldenT),
              THREE.MathUtils.lerp(0.96, 0.72, goldenT),
              THREE.MathUtils.lerp(0.88, 0.48, goldenT),
            );
            this.dirLight.intensity = THREE.MathUtils.lerp(1.9, 1.55, goldenT);
          }
          if (this.scene.fog instanceof THREE.FogExp2) {
            this.scene.fog.color.setRGB(
              THREE.MathUtils.lerp(0.76, 0.92, goldenT),
              THREE.MathUtils.lerp(0.86, 0.66, goldenT),
              THREE.MathUtils.lerp(0.96, 0.48, goldenT),
            );
          }
          if (this.scene.background instanceof THREE.Color) {
            this.scene.background.setRGB(
              THREE.MathUtils.lerp(0.56, 0.88, goldenT),
              THREE.MathUtils.lerp(0.77, 0.58, goldenT),
              THREE.MathUtils.lerp(0.96, 0.44, goldenT),
            );
          }

          // Camera & lens
          this.freeRoamControlMode = 'spectator';
          this.freeRoamControlledNpcId = null;
          this.livingWorld.setControlledNpc(null);
          this.livingWorld.clearActiveDialogue();
          this.freeRoamSpectatorPos.set(camPos[0], camPos[1], camPos[2]);
          this.freeRoamCamLookTarget.set(lookAt[0], lookAt[1], lookAt[2]);
          this.camera.position.set(camPos[0], camPos[1], camPos[2]);
          if (Math.abs(this.camera.fov - fov) > 0.05) {
            this.camera.fov = fov;
            this.camera.updateProjectionMatrix();
          }
          this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
          this.skyMesh.position.set(camPos[0], 0, camPos[2]);

          const focusVec = new THREE.Vector3(lookAt[0], 0, lookAt[2]);
          if (shot.kind === 'fpv_walk' || shot.kind === 'fpv_drive') {
            focusVec.set(camPos[0], 0, camPos[2]);
          }

          // Handle express tram ride visual
          if (shot.kind === 'tram_ride' && shot.tramPath) {
            const tx = shot.tramPath.startX + (shot.tramPath.endX - shot.tramPath.startX) * u;
            this.livingWorld.setExpressTramRidePose(true, tx, shot.tramPath.trackZ);
            focusVec.set(tx, 0, shot.tramPath.trackZ);
          } else {
            this.livingWorld.setExpressTramRidePose(false, 0, 0);
          }

          // Step live traffic, pedestrians, trams, water, police checkpoints, particles
          this.freeRoamSummary = this.livingWorld.update(dtSec, focusVec);

          // Overlay real voiced dialogue pair with live speaking gestures & facing
          if (shot.kind === 'dialogue' && shot.dialoguePair) {
            const dp = shot.dialoguePair;
            const speakerRole: 'player' | 'npc' = activeVoice ? activeVoice.role : 'player';
            this.livingWorld.poseTourNpcPair(
              dp.playerId,
              dp.playerPos[0],
              dp.playerPos[1],
              dp.partnerId,
              dp.partnerPos[0],
              dp.partnerPos[1],
              speakerRole,
              dtSec,
            );
          }

          // Animate water ripples
          this.textures.seaWaterTex.offset.y -= dtSec * 0.08;
          this.textures.seaWaterBump.offset.y -= dtSec * 0.08;

          // Keep directional sun box centered
          this.dirLight.target.position.set(focusVec.x, 0, focusVec.z);
          this.dirLight.position.set(focusVec.x + 28, 42, focusVec.z + 24);

          this.renderer.render(this.scene, this.camera);

          return {
            timeSec,
            shotId: shot.id,
            chapter: shot.chapter,
            title: shot.title,
            subtitle: shot.subtitle,
            badge: shot.badge,
            kind: shot.kind,
            voiceSpeaker: activeVoice?.speaker ?? null,
            voiceText: activeVoice?.text ?? null,
          };
        },
      };
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Render frame 0 immediately so first paint is never black
    this.updateTitleShowcase(0);
    this.renderer.render(this.scene, this.camera);

    this.clock.start();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.isSoftwareGl = true;
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'default',
      });
    }
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.renderer?.render(this.scene, this.camera);
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.0),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.activeZoneConfig.skyHorizonHex);
    this.scene.fog = new THREE.FogExp2(
      this.activeZoneConfig.fogHex,
      this.activeZoneConfig.fogDensity,
    );

    // Gradient sky dome + soft drifting clouds
    const sky = buildSkyDome();
    this.skyMesh = sky.mesh;
    this.skyMat = sky.material;
    this.scene.add(this.skyMesh);

    for (let i = 0; i < 8; i++) {
      const cloud = buildCloudCluster();
      cloud.position.set(
        (i % 2 === 0 ? -1 : 1) * (18 + (i * 11) % 35),
        28 + (i % 3) * 6,
        -30 - i * 18,
      );
      cloud.scale.setScalar(1.3 + (i % 3) * 0.45);
      cloud.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
          this.cloudMaterials.push(mesh.material);
        }
      });
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }

    // Mandatory studio PBR environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, width / height, 0.2, 240);
    this.camera.position.set(0, 4.2, 7.6);

    // 3-point warm sunlight + cool hemisphere sky fill lighting rig (balanced to prevent road glare)
    this.hemiLight = new THREE.HemisphereLight(0xf3d1ad, 0x5c422c, 0.72);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffd28a, 1.65);
    this.dirLight.position.set(16, 24, 14);
    this.dirLight.target.position.set(0, 0, -10);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(2048, 2048);
      this.dirLight.shadow.radius = 1.6;
      this.dirLight.shadow.camera.near = 2;
      this.dirLight.shadow.camera.far = 75;
      this.dirLight.shadow.camera.left = -14;
      this.dirLight.shadow.camera.right = 14;
      this.dirLight.shadow.camera.top = 16;
      this.dirLight.shadow.camera.bottom = -26;
      this.dirLight.shadow.bias = -0.00045;
      this.dirLight.shadow.normalBias = 0.022;
    }
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.58);
    this.rimLight.position.set(-16, 14, -24);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTexturePack(
      this.renderer.capabilities.getMaxAnisotropy(),
    );
  }

  private initCharacterRigs(): void {
    const orderedChars = [
      ...CHARACTERS.filter((c) => c.id === this.characterId),
      ...CHARACTERS.filter((c) => c.id !== this.characterId),
    ];

    for (const char of orderedChars) {
      const rig = buildCharacterById(char.id, this.textures);
      rig.applyOutfit(this.marketState.equippedOutfit);
      rig.applySkateboardSkin(this.marketState.equippedSkateboard);
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.characterRigs.set(char.id, rig);

      this.characterLoadStatuses.set(char.id, {
        charId: char.id,
        charName: char.name,
        source: 'procedural_fallback',
        modelUrl: null,
        manifestUrl: null,
        clipCount: 0,
        reason: `${char.name}: .glb kontrol ediliyor...`,
        attemptedUrls: [],
      });
    }

    const loadSingleRig = async (char: (typeof orderedChars)[number]): Promise<void> => {
      const rig = this.characterRigs.get(char.id);
      if (!rig || this.disposed) return;

      for (const child of rig.visual.children) {
        child.visible = false;
      }
      const mounted = await mountDriveCharacterOnRig(rig, char.id, {
        initialState: 'idle',
        castShadow: char.id === this.characterId,
        shouldAbort: () => this.disposed,
      });
      if (this.disposed) return;
      const variant = getDriveVariantForCharacterId(char.id);
      const status: CharacterLoadStatus = {
        charId: char.id,
        charName: char.name,
        source: mounted ? 'glb' : 'procedural_fallback',
        modelUrl: mounted ? `./models/npc/hatay_${variant}.glb` : null,
        manifestUrl: null,
        clipCount: mounted ? 4 : 0,
        reason: mounted
          ? `${char.name}: Drive çizgi film modeli hazır`
          : `${char.name}: yüklenemedi`,
        attemptedUrls: [`./models/npc/hatay_${variant}.glb`],
      };
      this.characterLoadStatuses.set(char.id, status);
      if (char.id === this.characterId) {
        this.callbacks.onCharacterLoadStatus?.(status);
      }
    };

    void (async () => {
      const [primaryChar, ...restChars] = orderedChars;
      if (primaryChar) {
        await loadSingleRig(primaryChar);
      }
      for (let i = 0; i < restChars.length; i += 2) {
        if (this.disposed) return;
        await Promise.all(restChars.slice(i, i + 2).map((c) => loadSingleRig(c)));
        await new Promise((resolve) => window.setTimeout(resolve, 35));
      }
    })();

    const shadowGeo = new THREE.CircleGeometry(0.68, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    this.playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.playerShadow.position.set(0, 0.02, 0);
    this.scene.add(this.playerShadow);

    // Police Officer & Police Dog rigs (shown during active chase)
    this.policeRig = buildPoliceOfficerRig(this.textures);
    this.policeRig.root.visible = false;
    this.scene.add(this.policeRig.root);

    this.policeDogRig = buildPoliceDogRig();
    this.policeDogRig.root.visible = false;
    this.scene.add(this.policeDogRig.root);

    this.policeShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.policeShadow.visible = false;
    this.scene.add(this.policeShadow);

    this.policeDogShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.policeDogShadow.visible = false;
    this.scene.add(this.policeDogShadow);

    void this.loadNpcAndWorldGlbs();
  }

  private createDolmusMesh(region: RegionId): THREE.Group {
    return buildObstacleModel('dolmus', this.textures, region);
  }

  private applyWorldGlbTemplatesToLivingWorld(): void {
    // Open-source Kenney world templates removed; open world uses Drive packs exclusively.
  }

  private applyNeighborhoodPack(pack: LoadedNeighborhoodPack): void {
    if (this.disposed || this.neighborhoodPack === pack) return;
    this.neighborhoodPack = pack;
    const isAntakya = pack.def.id === 'antakya_hatay';
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Replace ground plane with wide seamless terrain matching the active pack
    if (this.groundPlane) {
      this.groundPlane.geometry.dispose();
      const wideGeo = new THREE.PlaneGeometry(520, 520);
      wideGeo.rotateX(-Math.PI / 2);
      this.groundPlane.geometry = wideGeo;
      this.groundPlane.position.set(0, -0.04, -60);
      const groundMat = this.groundPlane.material as THREE.MeshStandardMaterial;
      if (isAntakya) {
        const stoneTex = createAntakyaLimestoneTexture(96, 96, maxAniso);
        if (stoneTex) {
          groundMat.map = stoneTex;
          this.ownedNeighborhoodTextures.push(stoneTex);
        }
        groundMat.normalMap = null;
        groundMat.bumpMap = null;
        groundMat.color.setHex(0xa89b87);
        groundMat.roughness = 0.98;
        groundMat.metalness = 0.0;
        groundMat.envMapIntensity = 0.05;
      } else {
        const conc = createNeighborhoodSurfaceTextures(pack, 'Wall_1', 72, 72);
        if (conc.map) {
          groundMat.map = conc.map;
          this.ownedNeighborhoodTextures.push(conc.map);
        }
        if (conc.normalMap) {
          groundMat.normalMap = conc.normalMap;
          this.ownedNeighborhoodTextures.push(conc.normalMap);
        }
        groundMat.bumpMap = null;
        groundMat.color.setHex(0x6e747c);
        groundMat.roughness = 0.97;
        groundMat.metalness = 0.0;
        groundMat.envMapIntensity = 0.06;
      }
      groundMat.needsUpdate = true;
    }

    // 2. Harmonize endless sidewalks, curbs & 3-lane road with the active pack
    if (isAntakya) {
      if (!this.antakyaLaneMat) {
        const laneTex = createAntakyaLaneOverlayTexture(maxAniso);
        if (laneTex) this.ownedNeighborhoodTextures.push(laneTex);
        this.antakyaLaneMat = new THREE.MeshBasicMaterial({
          map: laneTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
      }
      if (!this.antakyaSidewalkMat) {
        const swTex = createAntakyaLimestoneTexture(1.5, 10, maxAniso);
        if (swTex) this.ownedNeighborhoodTextures.push(swTex);
        this.antakyaSidewalkMat = new THREE.MeshStandardMaterial({
          map: swTex,
          color: 0xbfb29c,
          roughness: 0.97,
          metalness: 0.0,
          envMapIntensity: 0.05,
        });
      }
    } else {
      if (this.sidewalkMat) {
        const swTex = createNeighborhoodSurfaceTextures(pack, 'Wall_2', 1.25, 11);
        if (swTex.map) {
          this.sidewalkMat.map = swTex.map;
          this.ownedNeighborhoodTextures.push(swTex.map);
        }
        if (swTex.normalMap) {
          this.sidewalkMat.normalMap = swTex.normalMap;
          this.ownedNeighborhoodTextures.push(swTex.normalMap);
        }
        this.sidewalkMat.bumpMap = null;
        this.sidewalkMat.roughnessMap = null;
        this.sidewalkMat.color.setHex(0xc8c5be);
        this.sidewalkMat.roughness = 0.86;
        this.sidewalkMat.envMapIntensity = 0.24;
        this.sidewalkMat.needsUpdate = true;
      }
      if (this.roadCurbMat) {
        this.roadCurbMat.map = null;
        this.roadCurbMat.normalMap = null;
        this.roadCurbMat.bumpMap = null;
        this.roadCurbMat.roughnessMap = null;
        this.roadCurbMat.color.setHex(0x9aa0a8);
        this.roadCurbMat.roughness = 0.9;
        this.roadCurbMat.metalness = 0.02;
        this.roadCurbMat.envMapIntensity = 0.2;
        this.roadCurbMat.needsUpdate = true;
      }
      if (!this.neighborhoodRoadTex) {
        const rTex = createNeighborhoodRoadTexture(maxAniso);
        if (rTex) {
          this.neighborhoodRoadTex = rTex;
          this.ownedNeighborhoodTextures.push(rTex);
        }
      }
    }

    const antakyaLaneGeo = isAntakya ? new THREE.PlaneGeometry(9.1, CHUNK_LENGTH + 0.12).rotateX(-Math.PI / 2) : null;
    const antakyaSwGeo = isAntakya ? new THREE.BoxGeometry(2.6, 0.14, CHUNK_LENGTH + 0.35) : null;
    if (antakyaLaneGeo) antakyaLaneGeo.userData.sharedNeighborhoodAsset = true;
    if (antakyaSwGeo) antakyaSwGeo.userData.sharedNeighborhoodAsset = true;

    // 3. Populate every recycled TrackChunk with deterministic, repeating neighborhood geometry & hide legacy boxes
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (chunk.neighborhoodDecor) {
        chunk.group.remove(chunk.neighborhoodDecor);
      }
      const includeRow2 = isAntakya
        ? i === 2 || i === 3 || i === 4 || i === 5 || i === 9 || i % 2 === 0
        : i % 2 === 0;
      const placements = planEndlessChunkNeighborhood(i, {
        chunkLength: CHUNK_LENGTH,
        includeRow2,
        scene: pack.def,
      });
      const decor = buildChunkNeighborhoodGroup(pack, placements, {
        castWallShadows: !this.isSoftwareGl,
        receiveShadows: true,
      });

      if (isAntakya && antakyaLaneGeo && this.antakyaLaneMat && antakyaSwGeo && this.antakyaSidewalkMat) {
        const laneMesh = new THREE.Mesh(antakyaLaneGeo, this.antakyaLaneMat);
        laneMesh.position.y = 0.056;
        laneMesh.userData.sharedNeighborhoodAsset = true;
        laneMesh.matrixAutoUpdate = false;
        laneMesh.updateMatrix();
        decor.add(laneMesh);

        // Seamless warm limestone backing strip bridging the 3D stone_road curb (±5.79) to building fronts (±6.45)
        for (const sx of [-6.9, 6.9]) {
          const swMesh = new THREE.Mesh(antakyaSwGeo, this.antakyaSidewalkMat);
          swMesh.position.set(sx, 0.115, 0);
          swMesh.receiveShadow = true;
          swMesh.userData.sharedNeighborhoodAsset = true;
          swMesh.matrixAutoUpdate = false;
          swMesh.updateMatrix();
          decor.add(swMesh);
        }
      }

      chunk.neighborhoodDecor = decor;
      chunk.group.add(decor);

      chunk.antakyaDecor.visible = false;
      chunk.iskenderunDecor.visible = false;
      chunk.bridgeHeadDecor.visible = false;
      chunk.skylineDecor.visible = false;
      chunk.highlandDecor.visible = false;
      chunk.nightLightsDecor.visible = false;
      for (const node of chunk.legacyChunkNodes) node.visible = false;
      for (const node of chunk.roadSurfaceNodes) node.visible = !isAntakya;
      for (const t of chunk.leftTrees) t.visible = false;
      for (const wp of chunk.leftWaterfrontProps) wp.visible = false;
      for (const rp of chunk.rightSideProps) rp.visible = false;
      for (const w of chunk.roadsideWalls) w.visible = false;
    }

    // Endless Mode keeps the boulevard clean: only our player, Zabıta chase team, and 4 marathon runners appear (ambient pedestrians live strictly in Free Roam).

    // 4. Hide legacy procedural monuments, arches, setpieces, sea plane, title arch & boxy vignette
    for (const mon of this.monumentPool) {
      mon.active = false;
      mon.mesh.visible = false;
    }
    for (const arch of this.archPool) {
      arch.active = false;
      arch.mesh.visible = false;
    }
    for (const ov of this.overpassPool) {
      ov.active = false;
      ov.mesh.visible = false;
    }
    for (const tun of this.underpassPool) {
      tun.active = false;
      tun.mesh.visible = false;
    }
    for (const br of this.bridgePool) {
      br.active = false;
      br.mesh.visible = false;
    }
    if (this.titleWelcomeArch) {
      this.titleWelcomeArch.group.visible = false;
      this.titleWelcomeArchActive = false;
    }
    if (this.seaPlane) {
      this.seaPlane.visible = false;
    }

    // 5. Switch endless road surface for mahalle_01 (antakya_hatay uses real 3D stone_road)
    this.switchBaseRegionDecor(this.activeBaseRegion, false, true, this.activeZoneId);

    // 6. Forward pack to Free Roam living world (mounts immediately if already built, or lazily on entry)
    this.livingWorld?.applyNeighborhoodPack(pack);

    this.syncWorldVisibility();
    this.snapSceneAtmosphere();

    if (typeof document !== 'undefined') {
      document.body.dataset.neighborhood = pack.def.id;
    }
  }

  private async spawnAntakyaSidewalkNpcs(): Promise<void> {
    if (this.antakyaNpcsSpawned || this.disposed) return;
    this.antakyaNpcsSpawned = true;
    const specs: ReadonlyArray<{
      gender: HatayNpcGender;
      side: -1 | 1;
      dirZ: -1 | 1;
      z: number;
      speed: number;
    }> = [
      { gender: 'female', side: -1, dirZ: 1, z: -8, speed: 1.25 },
      { gender: 'male', side: 1, dirZ: -1, z: -13, speed: 1.35 },
      { gender: 'male', side: -1, dirZ: -1, z: -30, speed: 1.4 },
      { gender: 'female', side: 1, dirZ: 1, z: -48, speed: 1.25 },
      { gender: 'female', side: -1, dirZ: 1, z: -74, speed: 1.3 },
      { gender: 'male', side: 1, dirZ: -1, z: -102, speed: 1.4 },
    ];
    for (let i = 0; i < specs.length; i++) {
      if (this.disposed) return;
      const s = specs[i];
      const built = await spawnHatayNpcInstance(s.gender, {
        initialState: 'walk',
        phaseOffset: (i * 0.29) % 1,
        castShadow: false,
      });
      if (!built || this.disposed) {
        built?.controller.dispose();
        continue;
      }
      built.mountGroup.position.set(s.side * 5.38, 0.16, s.z);
      built.mountGroup.rotation.y = s.dirZ === 1 ? 0 : Math.PI;
      built.mountGroup.visible = false;
      this.scene.add(built.mountGroup);
      this.antakyaSidewalkNpcs.push({
        group: built.mountGroup,
        ctrl: built.controller,
        side: s.side,
        dirZ: s.dirZ,
        speed: s.speed,
        z: s.z,
        gender: s.gender,
      });
    }
  }

  private async loadNpcAndWorldGlbs(): Promise<void> {
    // Load ONLY the authentic Drive Antakya neighborhood pack & rigged Hatay NPC assets.
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    await loadNeighborhoodPack(DEFAULT_NEIGHBORHOOD_SCENE_ID, maxAniso)
      .then((pack) => {
        if (pack && !this.disposed) {
          this.applyNeighborhoodPack(pack);
        }
      })
      .catch(() => undefined);
    if (this.disposed) return;

    await preloadHatayNpcAssets().catch(() => undefined);
  }

  private initTrackAndPools(): void {
    // Right-hand town & road ground terrain (ends cleanly at x = -7.2 so left river stays open; covers far ahead + behind camera)
    const groundGeo = new THREE.PlaneGeometry(320, 480);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.groundSidewalkTex,
      bumpMap: this.textures.groundSidewalkBump,
      bumpScale: 0.03,
      color: 0xc8b292,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.42,
    });
    this.groundPlane = new THREE.Mesh(groundGeo, groundMat);
    this.groundPlane.position.set(152.8, -0.04, -60);
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);

    // Continuous shimmering water plane along the LEFT flank (Asi Nehri in Antakya / Akdeniz in İskenderun)
    const seaGeo = new THREE.PlaneGeometry(180, 480);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      map: this.textures.seaWaterTex,
      bumpMap: this.textures.seaWaterBump,
      bumpScale: 0.055,
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.22,
      envMapIntensity: 0.78,
    });
    this.seaPlane = new THREE.Mesh(seaGeo, seaMat);
    this.seaPlane.position.set(-97.2, -0.22, -60);
    this.seaPlane.visible = true;
    this.scene.add(this.seaPlane);

    // Track segments & scenery chunks
    const roadGeo = new THREE.PlaneGeometry(9.2, CHUNK_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);
    const sidewalkGeo = new THREE.BoxGeometry(2.6, 0.16, CHUNK_LENGTH);
    const roadCurbGeo = new THREE.BoxGeometry(0.24, 0.2, CHUNK_LENGTH);
    const curbJointGeo = new THREE.BoxGeometry(0.28, 0.23, 0.34);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkTex,
      bumpMap: this.textures.sidewalkBump,
      bumpScale: 0.04,
      normalMap: this.textures.sidewalkNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.textures.sidewalkRough,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.03,
      envMapIntensity: 0.45,
    });
    this.sidewalkMat = sidewalkMat;
    const quayWallGeo = new THREE.BoxGeometry(0.48, 0.74, CHUNK_LENGTH);
    const quayWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.habibiStoneTex,
      bumpMap: this.textures.stoneWallBump,
      bumpScale: 0.04,
      normalMap: this.textures.stoneWallNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.textures.stoneWallRough,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.03,
      envMapIntensity: 0.45,
    });
    this.roadCurbMat = quayWallMat.clone();

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneRoadTex,
      bumpMap: this.textures.stoneRoadBump,
      bumpScale: 0.045,
      normalMap: this.textures.stoneRoadNormal,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: this.textures.stoneRoadRough,
      color: 0x9b9286,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.04,
    });

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const group = new THREE.Group();
      const roadSurfaceNodes: THREE.Object3D[] = [];
      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.position.y = 0.005;
      road.receiveShadow = true;
      group.add(road);
      roadSurfaceNodes.push(road);

      for (const sx of [-5.9, 5.9]) {
        const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
        sw.position.set(sx, 0.08, 0);
        sw.receiveShadow = true;
        group.add(sw);
        roadSurfaceNodes.push(sw);
      }

      // Sculpted stone street curbs & expansion blocks separating road and sidewalks
      for (const cx of [-4.62, 4.62]) {
        const curb = new THREE.Mesh(roadCurbGeo, this.roadCurbMat);
        curb.position.set(cx, 0.09, 0);
        curb.receiveShadow = true;
        group.add(curb);
        roadSurfaceNodes.push(curb);

        for (const jz of [-6, 0, 6]) {
          const joint = new THREE.Mesh(curbJointGeo, sidewalkMat);
          joint.position.set(cx, 0.1, jz);
          joint.receiveShadow = true;
          group.add(joint);
          roadSurfaceNodes.push(joint);
        }
      }

      // Left riverbank quay stone wall + wrought-iron & stone railing + opposite shore skyline
      const quayWall = new THREE.Mesh(quayWallGeo, quayWallMat);
      quayWall.position.set(-7.04, -0.14, 0);
      quayWall.receiveShadow = true;
      group.add(quayWall);

      const riverRailing = buildRiverRailing(this.textures, CHUNK_LENGTH);
      riverRailing.position.set(-7.0, 0.16, 0);
      group.add(riverRailing);

      const distantShore = buildDistantShoreline(this.textures, CHUNK_LENGTH, i);
      group.add(distantShore);

      const legacyChunkNodes: THREE.Object3D[] = [quayWall, riverRailing, distantShore];
      const leftTrees: THREE.Object3D[] = [riverRailing];
      const leftWaterfrontProps: THREE.Object3D[] = [];
      const rightSideProps: THREE.Object3D[] = [];
      const roadsideWalls: THREE.Object3D[] = [];

      if (i % 2 === 0) {
        const leftLamp = buildCoastalLamp();
        leftLamp.userData.isStylizedLanternSlot = true;
        leftLamp.position.set(-6.55, 0.16, -5.5);
        leftLamp.rotation.y = 0;
        group.add(leftLamp);
        leftTrees.push(leftLamp);
      }

      // Balanced left & right scenery: keep riverfront/railing open on left, add balanced sidewalk trees
      // and occasional riverside stone terraces (clock tower / historic building) so structures aren't all piled on right
      const antakyaDecor = new THREE.Group();
      const iskenderunDecor = new THREE.Group();

      // Left sidewalk trees (staggered so left river view stays open and airy)
      if (i % 2 === 0) {
        const treeZ = i === 2 ? -6.8 : 4.2;
        const leftTreeA =
          i % 4 === 0 ? buildOliveTree(this.textures) : buildFestivePineTree(this.textures);
        if (i % 4 !== 0) leftTreeA.userData.isStylizedTreeSlot = true;
        leftTreeA.position.set(-5.95, 0.16, treeZ);
        antakyaDecor.add(leftTreeA);
        leftTrees.push(leftTreeA);

        const leftTreeI =
          i % 4 === 0 ? buildPalmTree(this.textures) : buildFestivePineTree(this.textures);
        if (i % 4 !== 0) leftTreeI.userData.isStylizedTreeSlot = true;
        leftTreeI.position.set(-5.95, 0.16, treeZ);
        iskenderunDecor.add(leftTreeI);
        leftTrees.push(leftTreeI);
      } else {
        const leftPineA = buildFestivePineTree(this.textures);
        leftPineA.userData.isStylizedTreeSlot = true;
        leftPineA.position.set(-5.95, 0.16, -3.5);
        antakyaDecor.add(leftPineA);
        leftTrees.push(leftPineA);

        const leftOliveI = buildOliveTree(this.textures);
        leftOliveI.position.set(-5.95, 0.16, -3.5);
        iskenderunDecor.add(leftOliveI);
        leftTrees.push(leftOliveI);
      }

      // Left waterfront stone terrace piers on chunks 2, 5, and 9 (clock tower & historic building balancing left/right)
      if (i === 2 || i === 5 || i === 9) {
        const leftTerraceA = buildWaterfrontTerrace(this.textures, 6.4, 9.2);
        leftTerraceA.position.set(-11.4, 0, 0);
        antakyaDecor.add(leftTerraceA);
        leftWaterfrontProps.push(leftTerraceA);

        const leftTerraceI = buildWaterfrontTerrace(this.textures, 6.4, 9.2);
        leftTerraceI.position.set(-11.4, 0, 0);
        iskenderunDecor.add(leftTerraceI);
        leftWaterfrontProps.push(leftTerraceI);

        if (i === 2 || i === 9) {
          const leftClockA = buildStoneClockTower(this.textures);
          leftClockA.position.set(-11.4, 0.16, 0);
          antakyaDecor.add(leftClockA);
          leftWaterfrontProps.push(leftClockA);

          const leftClockI = buildStoneClockTower(this.textures);
          leftClockI.position.set(-11.4, 0.16, 0);
          iskenderunDecor.add(leftClockI);
          leftWaterfrontProps.push(leftClockI);
        } else {
          const leftHouseA = buildAntakyaBuilding(this.textures, i);
          leftHouseA.rotation.y = Math.PI; // Awning faces +X toward street
          leftHouseA.position.set(-11.6, 0.16, 0);
          antakyaDecor.add(leftHouseA);
          leftWaterfrontProps.push(leftHouseA);

          const leftHouseI = buildIskenderunBuilding(this.textures, i);
          leftHouseI.rotation.y = Math.PI;
          leftHouseI.position.set(-11.6, 0.16, 0);
          iskenderunDecor.add(leftHouseI);
          leftWaterfrontProps.push(leftHouseI);
        }
      }

      // Opposite Asi riverbank town row (x = -35.5) sitting cleanly on the embankment in front of Amanos hills
      const shoreHouseZ = (i % 2 === 0 ? -1 : 1) * 4.5;
      const shoreBldA = buildAntakyaBuilding(this.textures, i + 2);
      shoreBldA.rotation.y = Math.PI;
      shoreBldA.scale.setScalar(0.92);
      shoreBldA.position.set(-35.2, 0.1, shoreHouseZ);
      antakyaDecor.add(shoreBldA);

      const shoreBldI = buildIskenderunBuilding(this.textures, i + 2);
      shoreBldI.rotation.y = Math.PI;
      shoreBldI.scale.setScalar(0.92);
      shoreBldI.position.set(-35.2, 0.1, shoreHouseZ);
      iskenderunDecor.add(shoreBldI);

      const shoreOlive =
        i % 2 === 0 ? buildOliveTree(this.textures) : buildPalmTree(this.textures);
      shoreOlive.position.set(-31.5, 0.25, -shoreHouseZ * 1.1);
      antakyaDecor.add(shoreOlive);

      const shorePalmI =
        i % 2 === 0 ? buildPalmTree(this.textures) : buildOliveTree(this.textures);
      shorePalmI.position.set(-31.5, 0.25, -shoreHouseZ * 1.1);
      iskenderunDecor.add(shorePalmI);

      // Right-side urban skyline (Row 1 at x = 24.4 clear of monuments, Row 2 at x = 35.8, Row 3 at x = 46.8)
      if (i === 4 || i === 8) {
        const rightClockA = buildStoneClockTower(this.textures);
        rightClockA.position.set(22.6, 0, -2.5);
        antakyaDecor.add(rightClockA);

        const rightClockI = buildStoneClockTower(this.textures);
        rightClockI.position.set(22.6, 0, -2.5);
        iskenderunDecor.add(rightClockI);
      } else {
        const backBldA = buildAntakyaBuilding(this.textures, i + 1);
        backBldA.position.set(24.4, 0, (i % 2 === 0 ? 1 : -1) * 2.8);
        antakyaDecor.add(backBldA);

        const backBldI = buildIskenderunBuilding(this.textures, i + 1);
        backBldI.position.set(24.4, 0, (i % 2 === 0 ? 1 : -1) * 2.8);
        iskenderunDecor.add(backBldI);
      }

      // Row 2 staggered city block so cinematic/drone cameras see real urban depth rather than bare backs or mountains
      const row2Z = (i % 2 === 0 ? -1 : 1) * 5.2;
      const row2BldA = buildAntakyaBuilding(this.textures, i + 3);
      row2BldA.rotation.y = i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      row2BldA.scale.set(1.08, 1.15, 1.08);
      row2BldA.position.set(35.8, 0, row2Z);
      antakyaDecor.add(row2BldA);

      const row2BldI = buildIskenderunBuilding(this.textures, i + 3);
      row2BldI.rotation.y = i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      row2BldI.scale.set(1.08, 1.18, 1.08);
      row2BldI.position.set(35.8, 0, row2Z);
      iskenderunDecor.add(row2BldI);

      const row3BldA = buildAntakyaBuilding(this.textures, i + 5);
      row3BldA.rotation.y = 0;
      row3BldA.scale.set(1.22, 1.32, 1.25);
      row3BldA.position.set(46.8, 0, -row2Z * 0.85);
      antakyaDecor.add(row3BldA);

      const row3BldI = buildIskenderunBuilding(this.textures, i + 5);
      row3BldI.rotation.y = 0;
      row3BldI.scale.set(1.22, 1.38, 1.25);
      row3BldI.position.set(46.8, 0, -row2Z * 0.85);
      iskenderunDecor.add(row3BldI);

      if (i % 3 === 0) {
        const backMuralKinds: readonly MuralKind[] = [
          'feb6_rebirth',
          'civilizations',
          'ben_hatayliyim',
          'hatayspor',
        ];
        const backKind = backMuralKinds[i % backMuralKinds.length];
        const wallR = buildBougainvilleaWall(this.textures, backKind);
        wallR.position.set(30.2, 0, -row2Z);
        antakyaDecor.add(wallR);

        const wallRI = buildBougainvilleaWall(this.textures, backKind);
        wallRI.position.set(30.2, 0, -row2Z);
        iskenderunDecor.add(wallRI);
      }

      // Close roadside stone walls rotating "6 ŞUBAT 2023...", "HATAY MEDENİYETLER ŞEHRİ", "BEN HATAYLIYIM" & "Yapımcı HAKAN GÜL"
      if (i % 2 === 1) {
        const closeKind: MuralKind =
          i === 1 ? 'feb6_rebirth' : i === 3 ? 'civilizations' : 'ben_hatayliyim';
        const closeWallA = buildBougainvilleaWall(this.textures, closeKind);
        closeWallA.position.set(9.45, 0.16, -0.4);
        antakyaDecor.add(closeWallA);
        roadsideWalls.push(closeWallA);

        const closeWallI = buildBougainvilleaWall(this.textures, closeKind);
        closeWallI.position.set(9.45, 0.16, -0.4);
        iskenderunDecor.add(closeWallI);
        roadsideWalls.push(closeWallI);
      }

      // Dedicated freestanding memorial & cultural Hatay walls + Turkish flags at key boulevard vista spots
      if (i === 1 || i === 2) {
        const memKind: MuralKind = i === 1 ? 'civilizations' : 'ben_hatayliyim';
        const memZ = i === 1 ? -9.8 : -5.2;
        const memWallA = buildMemorialWallMonument(this.textures, memKind);
        memWallA.position.set(9.55, 0.16, memZ);
        antakyaDecor.add(memWallA);
        roadsideWalls.push(memWallA);

        const memWallI = buildMemorialWallMonument(this.textures, memKind);
        memWallI.position.set(9.55, 0.16, memZ);
        iskenderunDecor.add(memWallI);
        roadsideWalls.push(memWallI);
      }

      if (i === 1 || i === 4) {
        const leftFlag = buildTurkishFlagPole(this.textures, 4.8, 1.85);
        leftFlag.position.set(-6.65, 0.16, i === 1 ? 1.5 : 2.0);
        group.add(leftFlag);
        leftTrees.push(leftFlag);

        const rightFlag = buildTurkishFlagPole(this.textures, 4.8, 1.85);
        rightFlag.position.set(6.95, 0.16, i === 1 ? -5.6 : -4.0);
        rightFlag.rotation.y = Math.PI;
        group.add(rightFlag);
        rightSideProps.push(rightFlag);
      }

      if (i % 2 === 1) {
        const oliveR = buildOliveTree(this.textures);
        oliveR.position.set(7.65, 0.16, 6.0);
        antakyaDecor.add(oliveR);
        rightSideProps.push(oliveR);

        const palmR_I = buildPalmTree(this.textures);
        palmR_I.position.set(7.65, 0.16, 6.0);
        iskenderunDecor.add(palmR_I);
        rightSideProps.push(palmR_I);
      } else {
        const palmR = buildPalmTree(this.textures);
        palmR.position.set(7.65, 0.16, 6.2);
        antakyaDecor.add(palmR);
        rightSideProps.push(palmR);

        const festivePineR = buildFestivePineTree(this.textures);
        festivePineR.userData.isStylizedTreeSlot = true;
        festivePineR.position.set(7.65, 0.16, -2.8);
        antakyaDecor.add(festivePineR);
        rightSideProps.push(festivePineR);

        const oliveI = buildOliveTree(this.textures);
        oliveI.position.set(7.65, 0.16, 5.4);
        iskenderunDecor.add(oliveI);
        rightSideProps.push(oliveI);

        const festivePineI = buildFestivePineTree(this.textures);
        festivePineI.userData.isStylizedTreeSlot = true;
        festivePineI.position.set(7.65, 0.16, -2.8);
        iskenderunDecor.add(festivePineI);
        rightSideProps.push(festivePineI);
      }

      const antakyaLamp = buildCoastalLamp();
      antakyaLamp.userData.isStylizedLanternSlot = true;
      antakyaLamp.position.set(7.35, 0.16, -7.2);
      antakyaLamp.rotation.y = Math.PI;
      antakyaDecor.add(antakyaLamp);
      rightSideProps.push(antakyaLamp);
      group.add(antakyaDecor);

      const lamp = buildCoastalLamp();
      lamp.userData.isStylizedLanternSlot = true;
      lamp.position.set(7.35, 0.16, -6.8);
      lamp.rotation.y = Math.PI;
      iskenderunDecor.add(lamp);
      rightSideProps.push(lamp);

      if (i % 3 === 0) {
        const runnerGreenSignal = buildTrafficLight();
        runnerGreenSignal.position.set(-5.25, 0.16, -1.2);
        group.add(runnerGreenSignal);
        leftTrees.push(runnerGreenSignal);
      }

      if (i % 2 === 0) {
        const signKind =
          i % 6 === 0
            ? 'pedestrian'
            : i % 4 === 0
              ? 'speed_30'
              : 'speed_50';
        const roadSign = buildTrafficSignPost(signKind, this.textures);
        roadSign.position.set(5.25, 0.16, 1.8);
        group.add(roadSign);
        rightSideProps.push(roadSign);
      }

      iskenderunDecor.visible = false;
      group.add(iskenderunDecor);

      const bridgeHeadDecor = buildBridgeHeadCluster(this.textures, i);
      bridgeHeadDecor.visible = false;
      group.add(bridgeHeadDecor);

      const skylineDecor = buildAsiSkylineCluster(this.textures, i);
      skylineDecor.visible = false;
      group.add(skylineDecor);

      const highlandDecor = buildHighlandCluster(this.textures, i);
      highlandDecor.visible = false;
      group.add(highlandDecor);

      const nightLightsDecor = buildNightFestiveCluster(this.textures, i);
      nightLightsDecor.visible = false;
      group.add(nightLightsDecor);

      const z = 60 - i * CHUNK_LENGTH;
      group.position.set(0, 0, z);
      this.scene.add(group);
      this.chunks.push({
        group,
        antakyaDecor,
        iskenderunDecor,
        bridgeHeadDecor,
        skylineDecor,
        highlandDecor,
        nightLightsDecor,
        legacyChunkNodes,
        roadSurfaceNodes,
        leftTrees,
        leftWaterfrontProps,
        rightSideProps,
        roadsideWalls,
        wantBridgeHead: false,
        wantSkyline: false,
        wantHighland: false,
        wantNightLights: false,
        z,
      });
    }

    // Iconic Hatay Monuments Pool (spawned along the route; meclis_binasi mounts on -X riverbank with arched stone bridge)
    for (const kind of MONUMENT_ORDER) {
      let mesh: THREE.Group;
      if (kind === 'meclis_binasi') {
        const wrapper = new THREE.Group();
        const terrace = buildWaterfrontTerrace(this.textures, 10.6, 15.2);
        terrace.position.set(-19.6, 0, 0);
        wrapper.add(terrace);

        const meclis = buildMonumentModel('meclis_binasi', this.textures);
        meclis.position.set(-19.5, 0, 0);
        meclis.rotation.y = Math.PI;
        wrapper.add(meclis);

        const stoneBridge = buildMeclisStoneBridge(this.textures, 9.0);
        stoneBridge.position.set(-11.05, 0, 0);
        wrapper.add(stoneBridge);
        mesh = wrapper;
      } else {
        mesh = buildMonumentModel(kind, this.textures);
      }
      mesh.visible = false;
      this.scene.add(mesh);
      this.monumentPool.push({
        kind,
        mesh,
        active: false,
        z: 0,
        cardShown: false,
      });
    }

    // Dedicated Wide "UZUN ÇARŞI" Stone Arches spanning over the road at regular intervals
    for (let i = 0; i < 4; i++) {
      const mesh = buildMonumentModel('uzun_carsi', this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.archPool.push({
        kind: 'uzun_carsi',
        mesh,
        active: false,
        z: 0,
        cardShown: false,
      });
    }

    // Obstacle Pool (varied error/warning sign variants on wooden_barrier & hanging_sign)
    const obstacleCounts: Record<ObstacleKind, number> = {
      wooden_barrier: 8,
      kunefe_stall: 6,
      hanging_sign: 6,
      green_block: 6,
      dolmus: 5,
    };
    (Object.keys(obstacleCounts) as ObstacleKind[]).forEach((kind) => {
      for (let i = 0; i < obstacleCounts[kind]; i++) {
        const variantIdx = kind === 'hanging_sign' ? i + 3 : i;
        const mesh =
          kind === 'dolmus'
            ? this.createDolmusMesh(this.regionId)
            : buildObstacleModel(kind, this.textures, this.regionId, variantIdx);
        mesh.visible = false;
        this.scene.add(mesh);
        this.obstaclePool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          baseY: 0,
          z: 0,
          speedOffset: 0,
          nearMissAwarded: false,
          smashed: false,
          smashVx: 0,
          smashVy: 0,
          smashVz: 0,
          smashRot: 0,
        });
      }
    });

    // Diversified Collectibles Pool (Gold Coins, Grilled Meat / Döner Skewers, Golden Künefe Trays)
    const collectibleCounts: Record<CollectibleKind, number> = {
      gold_coin: 42,
      kebab_meat: 42,
      kunefe_dessert: 28,
    };
    (Object.keys(collectibleCounts) as CollectibleKind[]).forEach((kind) => {
      for (let i = 0; i < collectibleCounts[kind]; i++) {
        const mesh = buildCollectibleModel(kind, this.textures);
        mesh.visible = false;
        this.scene.add(mesh);
        this.coinPool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          baseY: 0.85,
          x: 0,
          y: 0.85,
          z: 0,
          magnetized: false,
        });
      }
    });

    // Power-Up Pool
    const pKinds: PowerUpKind[] = ['doner', 'kunefe_magnet', 'nar_elixir'];
    for (const kind of pKinds) {
      for (let i = 0; i < 2; i++) {
        const mesh = buildPowerUpModel(kind, this.textures);
        mesh.visible = false;
        this.scene.add(mesh);
        this.powerUpPool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          z: 0,
        });
      }
    }

    // Speed Pad Pool
    for (let i = 0; i < 4; i++) {
      const mesh = buildSpeedPadModel(this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.speedPadPool.push({
        mesh,
        active: false,
        lane: 1,
        z: 0,
        triggered: false,
      });
    }

    // Trampoline High-Jump Pool
    for (let i = 0; i < 4; i++) {
      const rig = buildTrampolineModel();
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.trampolinePool.push({
        rig,
        active: false,
        lane: 1,
        z: 0,
        triggered: false,
        bounceAnim: 0,
      });
    }

    // Overpass + Ramp Setpiece Pool (3 pre-built lane configurations)
    const overpassConfigs: Array<{ rampLane: number; deckLanes: readonly [number, number] }> = [
      { rampLane: 0, deckLanes: [0, 1] },
      { rampLane: 2, deckLanes: [1, 2] },
      { rampLane: 1, deckLanes: [0, 1] },
    ];
    for (const cfg of overpassConfigs) {
      const mesh = buildOverpassModel(this.textures, cfg.rampLane, cfg.deckLanes);
      mesh.visible = false;
      this.scene.add(mesh);
      this.overpassPool.push({
        mesh,
        active: false,
        z: 0,
        rampLane: cfg.rampLane,
        deckLanes: cfg.deckLanes,
        deckHeight: 2.75,
      });
    }

    // Underpass Stone Tunnel Pool
    for (let i = 0; i < 3; i++) {
      const mesh = buildUnderpassTunnelModel(this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.underpassPool.push({
        mesh,
        active: false,
        z: 0,
      });
    }

    // Historic Stone River Bridge Pool
    for (const raisedLane of [0, 2, 0]) {
      const mesh = buildStoneRiverBridgeModel(this.textures, raisedLane);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bridgePool.push({
        mesh,
        active: false,
        z: 0,
        raisedLane,
        deckHeight: 0.42,
        raisedHeight: 1.08,
      });
    }

    // Pooled InstancedMesh Particle Ring Buffer (smooth spheres instead of boxes)
    const pGeo = new THREE.SphereGeometry(0.085, 8, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Opening Title Welcome Arch: "Kadim Şehrimiz Hatay'a Hoşgeldiniz" + Balloons + Blinking Lamps + Turkish Flags
    this.titleWelcomeArch = buildTitleWelcomeArch(this.textures);
    this.titleWelcomeArchZ = -4.35;
    this.titleWelcomeArchActive = true;
    this.titleWelcomeArch.group.position.set(0, 0, this.titleWelcomeArchZ);
    this.scene.add(this.titleWelcomeArch.group);

    // Collect waving flag pivot references once (zero runtime traversal)
    this.wavingFlags = [...this.titleWelcomeArch.flags];
    this.scene.traverse((obj) => {
      if (obj.userData?.wavingFlag && !this.wavingFlags.includes(obj.userData.wavingFlag as THREE.Object3D)) {
        this.wavingFlags.push(obj.userData.wavingFlag as THREE.Object3D);
      }
    });

    // Continuous Winter Snowfall & Rain Particle Systems (THREE.Points)
    this.initSnowParticles();
    this.initRainParticles();

    // Explorable Historic Antakya Living World + Title Vignette
    this.livingWorld = new AntakyaLivingWorld(this.textures);
    this.applyWorldGlbTemplatesToLivingWorld();
    this.scene.add(this.livingWorld.root);
    this.scene.add(this.livingWorld.showcaseVignetteGroup);

    // Pre-place landmarks & showcase props visible during pre-game cinematic tour
    this.placeFirstTitleLandmark();
    this.placeTitleShowcaseProps();
    this.syncWorldVisibility();
  }

  private initSnowParticles(): void {
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowSpeeds = new Float32Array(SNOW_COUNT);
    this.snowDrifts = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 72;
      this.snowPositions[i * 3 + 1] = 0.2 + Math.random() * 23.8;
      this.snowPositions[i * 3 + 2] = -90 + Math.random() * 140;
      this.snowSpeeds[i] = 2.6 + Math.random() * 2.8;
      this.snowDrifts[i] = Math.random() * Math.PI * 2;
    }

    const snowGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.snowPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    snowGeo.setAttribute('position', posAttr);

    const snowMat = new THREE.PointsMaterial({
      map: this.textures.snowFlakeTex,
      size: 0.44,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      color: 0xffffff,
      fog: true,
    });

    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.castShadow = false;
    this.snowPoints.receiveShadow = false;
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);
  }

  private initRainParticles(): void {
    this.rainPositions = new Float32Array(RAIN_COUNT * 3);
    this.rainSpeeds = new Float32Array(RAIN_COUNT);

    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 78;
      this.rainPositions[i * 3 + 1] = 0.2 + Math.random() * 25.5;
      this.rainPositions[i * 3 + 2] = -80 + Math.random() * 130;
      this.rainSpeeds[i] = 23 + Math.random() * 11;
    }

    const rainGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.rainPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    rainGeo.setAttribute('position', posAttr);

    const rainMat = new THREE.PointsMaterial({
      map: this.textures.rainStreakTex,
      size: 1.58,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      color: 0xe0f2fe,
      fog: true,
    });

    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.castShadow = false;
    this.rainPoints.receiveShadow = false;
    this.rainPoints.frustumCulled = false;
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private placeFirstTitleLandmark(): void {
    for (const mon of this.monumentPool) {
      mon.active = false;
      mon.mesh.visible = false;
      mon.cardShown = false;
    }
    for (const arch of this.archPool) {
      arch.active = false;
      arch.mesh.visible = false;
      arch.cardShown = false;
    }
    if (this.neighborhoodPack) {
      this.syncLeftTreeArchClearance();
      return;
    }

    // Place prominent Uzun Çarşı stone arch directly over the road in the title vista & opening run
    const firstArch = this.archPool[0];
    if (firstArch) {
      firstArch.active = true;
      firstArch.z = -32;
      firstArch.cardShown = false;
      firstArch.mesh.visible = true;
      firstArch.mesh.position.set(0, 0, -32);
      firstArch.mesh.rotation.set(0, 0, 0);
    }
    const secondArch = this.archPool[1];
    if (secondArch) {
      secondArch.active = true;
      secondArch.z = -32 - ARCH_INTERVAL_METERS;
      secondArch.cardShown = false;
      secondArch.mesh.visible = true;
      secondArch.mesh.position.set(0, 0, -32 - ARCH_INTERVAL_METERS);
      secondArch.mesh.rotation.set(0, 0, 0);
    }
    this.nextArchZ = -32 - ARCH_INTERVAL_METERS * 2;

    const primaryKind: MonumentKind =
      this.activeBaseRegion === 'iskenderun' ? 'kaptan_pasa' : 'habibi_neccar';
    const mosque = this.monumentPool.find((m) => m.kind === primaryKind);
    if (mosque) {
      mosque.active = true;
      mosque.z = -72;
      mosque.cardShown = false;
      mosque.mesh.visible = true;
      mosque.mesh.position.set(13.8, 0, -72);
      mosque.mesh.rotation.y = 0; // Portico & facade signs face -X (toward road)
    }
    this.monumentCursor = 1;
    this.nextMonumentZ = -138;
    this.syncLeftTreeArchClearance();
  }

  private placeTitleShowcaseProps(): void {
    // Opening screen opens directly inside the real 3D Antakya open world;
    // never spawn endless-runner showcase obstacles, overpasses, or bridges.
    this.syncLeftTreeArchClearance();
  }

  private syncLeftTreeArchClearance(): void {
    if (this.neighborhoodPack) {
      for (const chunk of this.chunks) {
        chunk.antakyaDecor.visible = false;
        chunk.iskenderunDecor.visible = false;
        chunk.bridgeHeadDecor.visible = false;
        chunk.skylineDecor.visible = false;
        chunk.highlandDecor.visible = false;
        chunk.nightLightsDecor.visible = false;
        for (const node of chunk.legacyChunkNodes) node.visible = false;
        for (const t of chunk.leftTrees) t.visible = false;
        for (const wp of chunk.leftWaterfrontProps) wp.visible = false;
        for (const rp of chunk.rightSideProps) rp.visible = false;
        for (const w of chunk.roadsideWalls) w.visible = false;
      }
      return;
    }

    const titleMeclisZ = this.gameState === 'title' ? -44 : null;

    for (const chunk of this.chunks) {
      for (const tree of chunk.leftTrees) {
        const worldZ = chunk.z + tree.position.z;
        let blocked =
          titleMeclisZ !== null && Math.abs(worldZ - titleMeclisZ) < 12.5;
        if (!blocked) {
          for (const mon of this.monumentPool) {
            if (
              mon.active &&
              mon.kind === 'meclis_binasi' &&
              Math.abs(worldZ - mon.z) < 12.5
            ) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const arch of this.archPool) {
            if (arch.active && Math.abs(worldZ - arch.z) < 4.5) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 14.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 13.0) {
              blocked = true;
              break;
            }
          }
        }
        tree.visible = !blocked;
      }

      for (const wp of chunk.leftWaterfrontProps) {
        const worldZ = chunk.z + wp.position.z;
        let blocked =
          titleMeclisZ !== null && Math.abs(worldZ - titleMeclisZ) < 17.5;
        if (!blocked) {
          for (const mon of this.monumentPool) {
            if (
              mon.active &&
              mon.kind === 'meclis_binasi' &&
              Math.abs(worldZ - mon.z) < 17.5
            ) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 16.5) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 15.5) {
              blocked = true;
              break;
            }
          }
        }
        wp.visible = !blocked;
      }

      for (const wall of chunk.roadsideWalls) {
        const worldZ = chunk.z + wall.position.z;
        let blocked = false;
        for (const mon of this.monumentPool) {
          if (
            mon.active &&
            mon.kind !== 'meclis_binasi' &&
            Math.abs(worldZ - mon.z) < 13.5
          ) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const arch of this.archPool) {
            if (arch.active && Math.abs(worldZ - arch.z) < 6.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const ov of this.overpassPool) {
            if (ov.active && worldZ >= ov.z - 14 && worldZ <= ov.z + 19) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 15.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 14.0) {
              blocked = true;
              break;
            }
          }
        }
        wall.visible = !blocked;
      }

      for (const prop of chunk.rightSideProps) {
        const worldZ = chunk.z + prop.position.z;
        let blocked = false;
        for (const mon of this.monumentPool) {
          if (
            mon.active &&
            mon.kind !== 'meclis_binasi' &&
            Math.abs(worldZ - mon.z) < 11.5
          ) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const c of this.chunks) {
            for (const wall of c.roadsideWalls) {
              if (!wall.visible) continue;
              const wallWorldZ = c.z + wall.position.z;
              if (Math.abs(worldZ - wallWorldZ) < 5.2) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;
          }
        }
        if (!blocked) {
          for (const ov of this.overpassPool) {
            if (ov.active && worldZ >= ov.z - 12 && worldZ <= ov.z + 17) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 14.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 13.0) {
              blocked = true;
              break;
            }
          }
        }
        prop.visible = !blocked;
      }

      const nearUnderpass = this.underpassPool.some(
        (tun) => tun.active && Math.abs(chunk.z - tun.z) < 22,
      );
      const nearBridge = this.bridgePool.some(
        (br) => br.active && Math.abs(chunk.z - br.z) < 21,
      );
      const nearArch = this.archPool.some(
        (arch) => arch.active && Math.abs(chunk.z - arch.z) < 12,
      );
      const nearRightMonument = this.monumentPool.some(
        (mon) =>
          mon.active &&
          mon.kind !== 'meclis_binasi' &&
          Math.abs(chunk.z - mon.z) < 20,
      );

      chunk.bridgeHeadDecor.visible =
        chunk.wantBridgeHead &&
        !nearUnderpass &&
        !nearBridge &&
        !nearRightMonument;
      chunk.skylineDecor.visible = chunk.wantSkyline;
      chunk.highlandDecor.visible =
        chunk.wantHighland && !nearUnderpass && !nearBridge;
      chunk.nightLightsDecor.visible =
        chunk.wantNightLights && !nearUnderpass && !nearArch;
    }
  }

  public getActiveCharacterLoadStatus(): CharacterLoadStatus | null {
    return this.characterLoadStatuses.get(this.characterId) ?? null;
  }

  public selectCharacter(id: CharacterId): void {
    const changed = this.characterId !== id;
    this.characterId = id;
    const isOpenWorldVisible =
      this.playMode === 'free_roam' &&
      (this.gameState === 'title' ||
        this.gameState === 'playing' ||
        this.gameState === 'paused');
    for (const [cid, rig] of this.characterRigs.entries()) {
      rig.root.visible = !isOpenWorldVisible && cid === id;
      if (cid === id) {
        this.activeRig = rig;
      }
    }
    const status = this.characterLoadStatuses.get(id);
    if (status) {
      this.callbacks.onCharacterLoadStatus?.(status);
    }
    if (this.gameState === 'title') {
      if (changed) {
        this.triggerTitleCharacterReaction(id);
      }
      this.updateTitleShowcase(0);
    } else if (isOpenWorldVisible && this.gameState === 'playing') {
      this.possessNpc(id);
    } else {
      this.syncCharacterTransform();
    }
  }

  private triggerTitleCharacterReaction(_id: CharacterId): void {
    // Hold steady showcase portrait for a few seconds when switching characters
    this.titleCinTime = 0;
  }

  public selectRegion(id: RegionId): void {
    this.regionId = id;
    if (this.playMode === 'endless') {
      this.applySceneZone(getInitialSceneZoneForEndless(id), true, false);
      if (this.gameState === 'title') {
        this.placeFirstTitleLandmark();
      }
    }
  }

  public setPlayConfig(_mode: PlayMode): void {
    this.playMode = 'free_roam';
    this.applySceneZone('uzun_carsi', true, false);
    if (this.gameState === 'title') {
      this.placeFirstTitleLandmark();
    }
    this.syncWorldVisibility();
  }

  private syncWorldVisibility(): void {
    if (!this.livingWorld) return;
    const isFreeRoamActive =
      this.playMode === 'free_roam' &&
      (this.gameState === 'title' ||
        this.gameState === 'playing' ||
        this.gameState === 'paused');

    if (isFreeRoamActive) {
      this.livingWorld.ensureFullWorldBuilt();
    }

    this.livingWorld.setModeVisibility({
      showFreeRoam: isFreeRoamActive,
      showTitleVignette: false,
    });

    for (const chunk of this.chunks) {
      chunk.group.visible = !isFreeRoamActive;
    }
    for (const npc of this.antakyaSidewalkNpcs) {
      npc.group.visible = false;
    }

    if (this.groundPlane) {
      this.groundPlane.visible = !isFreeRoamActive;
    }
    if (this.seaPlane) {
      this.seaPlane.visible = !isFreeRoamActive && !this.neighborhoodPack;
    }
    if (this.neighborhoodPack && this.titleWelcomeArch) {
      this.titleWelcomeArch.group.visible = false;
      this.titleWelcomeArchActive = false;
    }

    if (isFreeRoamActive) {
      this.titleWelcomeArch.group.visible = false;
      this.policeRig.root.visible = false;
      this.policeDogRig.root.visible = false;
      this.policeShadow.visible = false;
      this.policeDogShadow.visible = false;
      if (this.activeRig) {
        this.activeRig.root.visible = false;
      }
      if (this.playerShadow) {
        this.playerShadow.visible = false;
      }

      if (this.camera.far !== 920 || this.camera.near !== 0.85) {
        this.camera.near = 0.85;
        this.camera.far = 920;
        this.camera.updateProjectionMatrix();
      }
      this.skyMesh.scale.setScalar(4.4);
      this.targetFogDensity = 0.00026;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density =
          0.00026 * this.weatherVisuals.fogDensityMultiplier;
      }
      if (!this.isSoftwareGl && this.dirLight) {
        this.dirLight.shadow.camera.left = -36;
        this.dirLight.shadow.camera.right = 36;
        this.dirLight.shadow.camera.top = 36;
        this.dirLight.shadow.camera.bottom = -36;
        this.dirLight.shadow.camera.far = 120;
        this.dirLight.shadow.camera.updateProjectionMatrix();
      }
    } else {
      if (this.activeRig && this.gameState !== 'gameover') {
        this.activeRig.root.visible = true;
      }
      if (this.camera.far !== 240 || this.camera.near !== 0.2) {
        this.camera.near = 0.2;
        this.camera.far = 240;
        this.camera.updateProjectionMatrix();
      }
      this.skyMesh.scale.setScalar(1);
      this.skyMesh.position.set(0, 0, 0);
      if (this.snowPoints) {
        this.snowPoints.position.set(0, 0, 0);
      }
      if (this.rainPoints) {
        this.rainPoints.position.set(0, 0, 0);
      }
      this.targetFogDensity = this.activeZoneConfig.fogDensity;
      if (this.dirLight) {
        this.dirLight.position.set(16, 24, 14);
        this.dirLight.target.position.set(0, 0, -10);
        if (!this.isSoftwareGl) {
          this.dirLight.shadow.camera.left = -14;
          this.dirLight.shadow.camera.right = 14;
          this.dirLight.shadow.camera.top = 16;
          this.dirLight.shadow.camera.bottom = -26;
          this.dirLight.shadow.camera.far = 75;
          this.dirLight.shadow.camera.updateProjectionMatrix();
        }
      }
    }
  }

  private switchBaseRegionDecor(
    id: RegionId,
    forceRebuildDolmus = false,
    updateChunksImmediately = true,
    zoneId?: SceneZoneId,
  ): void {
    const regionChanged = forceRebuildDolmus && this.activeBaseRegion !== id;
    this.activeBaseRegion = id;

    const useAsphalt =
      Boolean(this.neighborhoodPack) ||
      (id === 'antakya' &&
        (zoneId === 'asi_kiyisi' ||
          zoneId === 'harbiye_yayla' ||
          zoneId === 'gece_kis_isiklari'));

    if (this.neighborhoodPack && this.neighborhoodRoadTex) {
      this.roadMat.map = this.neighborhoodRoadTex;
      this.roadMat.bumpMap = null;
      this.roadMat.normalMap = null;
      this.roadMat.roughnessMap = null;
    } else if (!this.neighborhoodPack && id === 'iskenderun') {
      this.roadMat.map = this.textures.coastalTileTex;
      this.roadMat.bumpMap = this.textures.coastalTileBump;
      this.roadMat.normalMap = this.textures.coastalTileNormal;
      this.roadMat.roughnessMap = this.textures.coastalTileRough;
    } else if (useAsphalt) {
      this.roadMat.map = this.textures.asphaltRoadTex;
      this.roadMat.bumpMap = this.textures.asphaltRoadBump;
      this.roadMat.normalMap = this.textures.asphaltRoadNormal;
      this.roadMat.roughnessMap = this.textures.asphaltRoadRough;
    } else {
      this.roadMat.map = this.textures.stoneRoadTex;
      this.roadMat.bumpMap = this.textures.stoneRoadBump;
      this.roadMat.normalMap = this.textures.stoneRoadNormal;
      this.roadMat.roughnessMap = this.textures.stoneRoadRough;
    }
    this.roadMat.needsUpdate = true;

    if (updateChunksImmediately) {
      const showLegacy = !this.neighborhoodPack;
      for (const chunk of this.chunks) {
        chunk.antakyaDecor.visible = showLegacy && id === 'antakya';
        chunk.iskenderunDecor.visible = showLegacy && id === 'iskenderun';
      }
    }

    if (regionChanged) {
      for (const obs of this.obstaclePool) {
        if (obs.kind === 'dolmus') {
          const wasVisible = obs.mesh.visible;
          const pos = obs.mesh.position.clone();
          this.scene.remove(obs.mesh);
          obs.mesh = this.createDolmusMesh(id);
          obs.mesh.visible = wasVisible;
          obs.mesh.position.copy(pos);
          this.scene.add(obs.mesh);
        }
      }
    }
  }

  private applyZoneDecorToChunk(chunk: TrackChunk, zone: SceneZoneConfig): void {
    if (this.neighborhoodPack) {
      chunk.antakyaDecor.visible = false;
      chunk.iskenderunDecor.visible = false;
      chunk.wantBridgeHead = false;
      chunk.wantSkyline = false;
      chunk.wantHighland = false;
      chunk.wantNightLights = false;
      return;
    }
    chunk.antakyaDecor.visible = zone.baseRegion === 'antakya';
    chunk.iskenderunDecor.visible = zone.baseRegion === 'iskenderun';
    chunk.wantBridgeHead = zone.showBridgeApproach;
    chunk.wantSkyline = zone.showSkylineProps;
    chunk.wantHighland = zone.showHighlandProps;
    chunk.wantNightLights = zone.showNightLights;
  }

  private applySceneZone(
    zoneId: SceneZoneId,
    immediate = false,
    emitBadge = true,
  ): void {
    const zone = getSceneZoneConfig(zoneId);
    this.activeZoneId = zone.id;
    this.activeZoneConfig = zone;

    this.targetSkyTopHex = zone.skyTopHex;
    this.targetSkyHorizonHex = zone.skyHorizonHex;
    this.targetFogHex = zone.fogHex;
    this.targetFogDensity = zone.fogDensity;
    this.targetSunHex = zone.sunHex;
    this.targetSunIntensity = zone.sunIntensity;
    this.targetHemiSkyHex = zone.hemiSkyHex;
    this.targetHemiGroundHex = zone.hemiGroundHex;
    this.targetHemiIntensity = zone.hemiIntensity;
    this.targetRimHex = zone.rimHex;
    this.targetRimIntensity = zone.rimIntensity;
    this.targetGroundHex = zone.groundHex;
    this.targetSeaHex = zone.seaHex;
    this.targetWaterRoughness = zone.waterRoughness;
    this.targetWaterMetalness = zone.waterMetalness;
    this.targetRoadTintHex = zone.roadTintHex;
    this.targetSnowHex = zone.snowHex;
    this.targetSnowOpacity = zone.snowOpacity;

    this.switchBaseRegionDecor(zone.baseRegion, immediate, immediate, zone.id);

    if (immediate) {
      for (const chunk of this.chunks) {
        this.applyZoneDecorToChunk(chunk, zone);
      }
      this.snapSceneAtmosphere();
      this.syncLeftTreeArchClearance();
    } else if (zone.id === 'tas_kopru') {
      const hasActiveBridge = this.bridgePool.some((b) => b.active);
      if (!hasActiveBridge) {
        this.nextSetpieceZ = Math.max(this.nextSetpieceZ, -72);
      }
    }

    if (emitBadge) {
      this.zoneBadgeSeq++;
      this.activeZoneBadge = {
        id: zone.id,
        title: zone.name,
        subtitle: zone.subtitle,
        accentHex: zone.accentHex,
        seq: this.zoneBadgeSeq,
      };
      this.zoneBadgeTimer = 3.1;
    }
  }

  private computeEffectiveWeather(): {
    snowCover: number;
    wetness: number;
    snowOpacity: number;
    rainOpacity: number;
    fogDensity: number;
  } {
    const w = this.weatherVisuals;
    const isWinterZone = this.activeZoneId === 'gece_kis_isiklari';
    const snowCover = isWinterZone ? Math.max(w.snowCover, 0.72) : w.snowCover;
    const snowIntensity = isWinterZone
      ? Math.max(w.snowIntensity, 0.78)
      : w.snowIntensity;
    const isFreeRoamActive =
      this.playMode === 'free_roam' &&
      (this.gameState === 'title' ||
        this.gameState === 'playing' ||
        this.gameState === 'paused');
    const baseFog = isFreeRoamActive ? 0.00026 : this.targetFogDensity;
    return {
      snowCover,
      wetness: w.wetness,
      snowOpacity: snowIntensity * 0.92,
      rainOpacity: w.rainIntensity * 0.92,
      fogDensity: baseFog * w.fogDensityMultiplier,
    };
  }

  private applyCloudsWeatherImmediate(): void {
    const w = this.weatherVisuals;
    _weatherColorA.setHex(w.cloudTintHex);
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
          mesh.material.color.copy(_weatherColorA);
          mesh.material.opacity = w.cloudOpacity;
        }
      });
    }
  }

  private snapSceneAtmosphere(): void {
    const w = this.weatherVisuals;
    const eff = this.computeEffectiveWeather();

    _weatherColorA
      .setHex(this.targetSkyHorizonHex)
      .lerp(_weatherColorB.setHex(w.skyHorizonBlendHex), w.skyBlendWeight);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_weatherColorA);
    }
    this.skyMat.uniforms.horizonColor.value.copy(_weatherColorA);

    _weatherColorA
      .setHex(this.targetSkyTopHex)
      .lerp(_weatherColorB.setHex(w.skyTopBlendHex), w.skyBlendWeight);
    this.skyMat.uniforms.topColor.value.copy(_weatherColorA);

    if (this.scene.fog instanceof THREE.FogExp2) {
      _weatherColorA
        .setHex(this.targetFogHex)
        .lerp(_weatherColorB.setHex(w.fogBlendHex), w.fogBlendWeight);
      this.scene.fog.color.copy(_weatherColorA);
      this.scene.fog.density = eff.fogDensity;
    }

    this.dirLight.color.setHex(this.targetSunHex);
    this.dirLight.intensity = this.insideTunnel
      ? 0.72
      : this.targetSunIntensity * w.sunMultiplier;
    this.hemiLight.color.setHex(this.targetHemiSkyHex);
    this.hemiLight.groundColor.setHex(this.targetHemiGroundHex);
    this.hemiLight.intensity = this.insideTunnel
      ? 0.56
      : this.targetHemiIntensity * w.hemiMultiplier;
    this.rimLight.color.setHex(this.targetRimHex);
    this.rimLight.intensity = this.targetRimIntensity;

    const isFreeRoamActive =
      this.playMode === 'free_roam' &&
      (this.gameState === 'title' ||
        this.gameState === 'playing' ||
        this.gameState === 'paused');
    this.seaPlane.visible = !isFreeRoamActive && !this.neighborhoodPack;
    this.groundPlane.visible = !isFreeRoamActive;

    const groundMat = this.groundPlane.material as THREE.MeshStandardMaterial;
    const isAntakyaPack = this.neighborhoodPack?.def.id === 'antakya_hatay';
    const baseGroundHex = isAntakyaPack
      ? 0xd2c4ae
      : this.neighborhoodPack
        ? 0x888d94
        : this.targetGroundHex;
    groundMat.color
      .setHex(baseGroundHex)
      .lerp(_snowGroundTarget, eff.snowCover * 0.92);
    groundMat.roughness = THREE.MathUtils.lerp(
      0.9,
      0.28,
      eff.wetness * (1 - eff.snowCover * 0.7),
    );

    const seaMat = this.seaPlane.material as THREE.MeshStandardMaterial;
    seaMat.color.setHex(this.targetSeaHex);
    seaMat.roughness = this.targetWaterRoughness;
    seaMat.metalness = this.targetWaterMetalness;

    this.roadMat.color
      .setHex(this.neighborhoodPack ? 0x86817a : this.targetRoadTintHex)
      .lerp(_wetTintTarget, eff.wetness * 0.56 * (1 - eff.snowCover * 0.72))
      .lerp(_snowRoadTarget, eff.snowCover * 0.8);
    this.roadMat.roughness = THREE.MathUtils.lerp(
      this.neighborhoodPack ? 0.96 : 0.92,
      0.16,
      eff.wetness * (1 - eff.snowCover * 0.72),
    );
    this.roadMat.envMapIntensity = 0.04 + eff.wetness * 0.44 * (1 - eff.snowCover * 0.72);

    if (this.sidewalkMat) {
      this.sidewalkMat.color
        .setHex(this.neighborhoodPack ? 0xc8c5be : 0xffffff)
        .lerp(_snowGroundTarget, eff.snowCover * 0.88);
      this.sidewalkMat.roughness = THREE.MathUtils.lerp(
        this.neighborhoodPack ? 0.86 : 0.84,
        0.26,
        eff.wetness * (1 - eff.snowCover * 0.65),
      );
    }

    this.applyCloudsWeatherImmediate();

    if (this.snowPoints) {
      const snowMat = this.snowPoints.material as THREE.PointsMaterial;
      snowMat.color.setHex(this.targetSnowHex);
      snowMat.opacity = eff.snowOpacity;
      this.snowPoints.visible = eff.snowOpacity > 0.015;
    }

    if (this.rainPoints) {
      const rainMat = this.rainPoints.material as THREE.PointsMaterial;
      rainMat.opacity = eff.rainOpacity;
      this.rainPoints.visible = eff.rainOpacity > 0.015;
    }

    this.livingWorld?.applyWeatherSurfaceState(eff.snowCover, eff.wetness);
    this.syncNeighborhoodAtmosphere(eff.snowCover, eff.wetness);
  }

  private syncNeighborhoodAtmosphere(snowCover: number, wetness: number): void {
    if (!this.neighborhoodPack) return;
    const nightFactor = this.activeZoneConfig.showNightLights
      ? 1
      : this.targetSunIntensity < 1.15
        ? 0.55
        : 0.0;
    const key = `${Math.round(snowCover * 20)}:${Math.round(wetness * 20)}:${Math.round(nightFactor * 10)}`;
    if (key === this.lastNeighborhoodEnvKey) return;
    this.lastNeighborhoodEnvKey = key;
    applyNeighborhoodWeatherAndLighting(this.neighborhoodPack, snowCover, wetness, nightFactor);
  }

  private lerpSceneAtmosphere(dt: number): void {
    const t = 1 - Math.exp(-2.1 * dt);
    const w = this.weatherVisuals;
    const eff = this.computeEffectiveWeather();

    _targetColor
      .setHex(this.targetSkyHorizonHex)
      .lerp(_weatherColorB.setHex(w.skyHorizonBlendHex), w.skyBlendWeight);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetColor, t);
    }
    (this.skyMat.uniforms.horizonColor.value as THREE.Color).lerp(
      _targetColor,
      t,
    );

    _targetColor
      .setHex(this.targetSkyTopHex)
      .lerp(_weatherColorB.setHex(w.skyTopBlendHex), w.skyBlendWeight);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(_targetColor, t);

    if (this.scene.fog instanceof THREE.FogExp2) {
      _targetColor
        .setHex(this.targetFogHex)
        .lerp(_weatherColorB.setHex(w.fogBlendHex), w.fogBlendWeight);
      this.scene.fog.color.lerp(_targetColor, t);
      this.scene.fog.density = THREE.MathUtils.damp(
        this.scene.fog.density,
        eff.fogDensity,
        2.4,
        dt,
      );
    }

    _targetColor.setHex(this.targetSunHex);
    this.dirLight.color.lerp(_targetColor, t);
    const goalSun = this.insideTunnel
      ? 0.68
      : this.targetSunIntensity * w.sunMultiplier * 1.05;
    this.dirLight.intensity = THREE.MathUtils.damp(
      this.dirLight.intensity,
      goalSun,
      this.insideTunnel ? 9 : 2.8,
      dt,
    );

    _targetColor.setHex(this.targetHemiSkyHex);
    this.hemiLight.color.lerp(_targetColor, t);
    _targetColor.setHex(this.targetHemiGroundHex);
    this.hemiLight.groundColor.lerp(_targetColor, t);
    const goalHemi = this.insideTunnel
      ? 0.52
      : this.targetHemiIntensity * w.hemiMultiplier * 0.94;
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      goalHemi,
      this.insideTunnel ? 9 : 2.8,
      dt,
    );

    _targetColor.setHex(this.targetRimHex);
    this.rimLight.color.lerp(_targetColor, t);
    this.rimLight.intensity = THREE.MathUtils.damp(
      this.rimLight.intensity,
      this.targetRimIntensity,
      2.4,
      dt,
    );

    const groundMat = this.groundPlane.material as THREE.MeshStandardMaterial;
    const isAntakyaPack = this.neighborhoodPack?.def.id === 'antakya_hatay';
    const baseGroundHex = isAntakyaPack
      ? 0xa89b87
      : this.neighborhoodPack
        ? 0x6e747c
        : this.targetGroundHex;
    _targetColor
      .setHex(baseGroundHex)
      .lerp(_snowGroundTarget, eff.snowCover * 0.92);
    groundMat.color.lerp(_targetColor, t);
    groundMat.roughness = THREE.MathUtils.damp(
      groundMat.roughness,
      THREE.MathUtils.lerp(0.9, 0.28, eff.wetness * (1 - eff.snowCover * 0.7)),
      2.8,
      dt,
    );

    const seaMat = this.seaPlane.material as THREE.MeshStandardMaterial;
    _targetColor.setHex(this.targetSeaHex);
    seaMat.color.lerp(_targetColor, t);
    seaMat.roughness = THREE.MathUtils.damp(
      seaMat.roughness,
      this.targetWaterRoughness,
      2.4,
      dt,
    );
    seaMat.metalness = THREE.MathUtils.damp(
      seaMat.metalness,
      this.targetWaterMetalness,
      2.4,
      dt,
    );

    _targetColor
      .setHex(this.neighborhoodPack ? 0x86817a : this.targetRoadTintHex)
      .lerp(_wetTintTarget, eff.wetness * 0.56 * (1 - eff.snowCover * 0.72))
      .lerp(_snowRoadTarget, eff.snowCover * 0.8);
    this.roadMat.color.lerp(_targetColor, t);
    this.roadMat.roughness = THREE.MathUtils.damp(
      this.roadMat.roughness,
      THREE.MathUtils.lerp(this.neighborhoodPack ? 0.96 : 0.92, 0.16, eff.wetness * (1 - eff.snowCover * 0.72)),
      3.2,
      dt,
    );
    this.roadMat.envMapIntensity = THREE.MathUtils.damp(
      this.roadMat.envMapIntensity,
      0.04 + eff.wetness * 0.44 * (1 - eff.snowCover * 0.72),
      3.2,
      dt,
    );

    if (this.sidewalkMat) {
      _targetColor
        .setHex(this.neighborhoodPack ? 0xc8c5be : 0xffffff)
        .lerp(_snowGroundTarget, eff.snowCover * 0.88);
      this.sidewalkMat.color.lerp(_targetColor, t);
      this.sidewalkMat.roughness = THREE.MathUtils.damp(
        this.sidewalkMat.roughness,
        THREE.MathUtils.lerp(
          this.neighborhoodPack ? 0.86 : 0.84,
          0.26,
          eff.wetness * (1 - eff.snowCover * 0.65),
        ),
        2.8,
        dt,
      );
    }
    this.syncNeighborhoodAtmosphere(eff.snowCover, eff.wetness);

    _weatherColorA.setHex(w.cloudTintHex);
    for (let i = 0; i < this.cloudMaterials.length; i++) {
      const mat = this.cloudMaterials[i];
      mat.color.lerp(_weatherColorA, t);
      if (Math.abs(mat.opacity - w.cloudOpacity) > 0.002) {
        mat.opacity = THREE.MathUtils.damp(
          mat.opacity,
          w.cloudOpacity,
          2.4,
          dt,
        );
      }
    }

    if (this.snowPoints) {
      const snowMat = this.snowPoints.material as THREE.PointsMaterial;
      _targetColor.setHex(this.targetSnowHex);
      snowMat.color.lerp(_targetColor, t);
      snowMat.opacity = THREE.MathUtils.damp(
        snowMat.opacity,
        eff.snowOpacity,
        2.6,
        dt,
      );
      this.snowPoints.visible = snowMat.opacity > 0.015;
    }

    if (this.rainPoints) {
      const rainMat = this.rainPoints.material as THREE.PointsMaterial;
      rainMat.opacity = THREE.MathUtils.damp(
        rainMat.opacity,
        eff.rainOpacity,
        3.2,
        dt,
      );
      this.rainPoints.visible = rainMat.opacity > 0.015;
    }

    this.livingWorld?.applyWeatherSurfaceState(eff.snowCover, eff.wetness);
  }

  public getState(): GameState {
    return this.gameState;
  }

  public setMarketState(next: MarketSaveState): void {
    const charChanged = next.equippedCharacter !== this.marketState.equippedCharacter;
    this.marketState = next;
    for (const rig of this.characterRigs.values()) {
      rig.applyOutfit(next.equippedOutfit);
      rig.applySkateboardSkin(next.equippedSkateboard);
    }
    if (charChanged) {
      this.selectCharacter(next.equippedCharacter);
    }
    if (this.gameState === 'playing') {
      this.emitHud();
    }
  }

  private clearFreeRoamInputs(): void {
    this.freeRoamKeys.forward = false;
    this.freeRoamKeys.back = false;
    this.freeRoamKeys.left = false;
    this.freeRoamKeys.right = false;
    this.freeRoamKeys.up = false;
    this.freeRoamKeys.down = false;
    this.freeRoamKeys.sprint = false;
    this.freeRoamKeys.brake = false;
    this.resetFreeRoamDriveInput();
    this.freeRoamJoystick.x = 0;
    this.freeRoamJoystick.y = 0;
    this.freeRoamPointers.clear();
    this.freeRoamTouchTurn = 0;
    this.freeRoamTouchMove = 0;
    this.freeRoamTouchSprint = false;
    this.freeRoamPrevTwoFingerMid = null;
    this.callbacks.onFreeRoamTouchVisual?.(false, 0, 0, 0, 0, false);
  }

  public setFreeRoamDriveInput(
    patch: Partial<{ forward: boolean; back: boolean; left: boolean; right: boolean; brake: boolean }>,
  ): void {
    if (patch.forward !== undefined) this.freeRoamDriveTouch.forward = patch.forward;
    if (patch.back !== undefined) this.freeRoamDriveTouch.back = patch.back;
    if (patch.left !== undefined) this.freeRoamDriveTouch.left = patch.left;
    if (patch.right !== undefined) this.freeRoamDriveTouch.right = patch.right;
    if (patch.brake !== undefined) this.freeRoamDriveTouch.brake = patch.brake;
  }

  public resetFreeRoamDriveInput(): void {
    this.freeRoamDriveTouch.forward = false;
    this.freeRoamDriveTouch.back = false;
    this.freeRoamDriveTouch.left = false;
    this.freeRoamDriveTouch.right = false;
    this.freeRoamDriveTouch.brake = false;
  }

  private clearDrivenCarState(): void {
    if (this.activeDrivenCar && this.livingWorld) {
      this.livingWorld.finishDrivingCar(this.activeDrivenCar);
    }
    this.activeDrivenCar = null;
    this.freeRoamNearbyDrivableCar = null;
    this.resetFreeRoamDriveInput();
  }

  public startRun(): void {
    this.playMode = 'free_roam';
    this.sound.unlock();
    this.resetWorldForRun();
    this.clearFreeRoamInputs();

    if (this.playMode === 'free_roam') {
      this.starterShieldActive = false;
      this.gameState = 'playing';
      this.titleCinTime = 0;
      this.stopNpcDialogue();
      this.clearDrivenCarState();
      this.freeRoamAutoGreetCooldowns.clear();
      this.freeRoamNearbyTalkNpc = null;
      this.freeRoamTramRide = null;
      this.livingWorld.setExpressTramRidePose(false, 0, 0);
      this.freeRoamControlMode = 'npc';
      this.freeRoamControlledNpcId = this.characterId;
      this.freeRoamFollowZoom = FREE_ROAM_FOLLOW_DIST;
      this.freeRoamSpectatorPos.set(0, 14, -18);
      this.freeRoamSpectatorPitch = -0.22;
      this.freeRoamPos.set(0, 0, -40);
      this.freeRoamY = 0;
      this.freeRoamVy = 0;
      this.freeRoamGrounded = true;
      this.freeRoamYaw = 0;
      this.freeRoamFollowYaw = 0;
      this.freeRoamTouchPitch = 0;
      this.freeRoamWalkPhase = 0;
      this.freeRoamCamOrbitAngle = 0;
      this.freeRoamCameraMode = 'follow';
      this.freeRoamShowcaseIdx = 0;
      this.freeRoamShowcaseTimer = 0;
      this.applySceneZone('uzun_carsi', true, false);
      this.syncWorldVisibility();

      this.livingWorld.placeNpcAt(this.characterId, 0, -40, 0);
      const heroNpc = this.livingWorld.setControlledNpc(this.characterId);
      if (heroNpc) {
        this.livingWorld.applyControlledNpcPose(heroNpc, 0.016, false, false, true);
      }

      if (this.activeRig) {
        this.activeRig.root.visible = false;
      }
      if (this.playerShadow) {
        this.playerShadow.visible = false;
      }
      _spectatorFocus.set(0, 0, -40);
      this.freeRoamSummary = this.livingWorld.update(0.016, _spectatorFocus);
      this.camera.fov = BASE_FOV + 4;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        FREE_ROAM_FOLLOW_SIDE,
        FREE_ROAM_FOLLOW_HEIGHT,
        -40 + FREE_ROAM_FOLLOW_DIST,
      );
      this.freeRoamCamLookTarget.set(0, FREE_ROAM_LOOK_Y, -40 - FREE_ROAM_LOOK_AHEAD);
      this.camera.lookAt(this.freeRoamCamLookTarget);
      this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
      this.snapSceneAtmosphere();
      this.renderer.render(this.scene, this.camera);
      this.clock.getDelta();
      this.sound.startRunMusic();
      this.playFreeRoamIntroWelcome();
      this.emitPickupToast(
        `${heroNpc?.name ?? 'Karakterin'} ile 2 KM Antakya · Yürü, Yaklaş & Sohbet Et`,
        '#fbbf24',
      );
      this.emitHud();
      return;
    }

    this.stopNpcDialogue();
    this.sound.stopVoiceLine(true);

    const shieldRes = consumeStarterShieldForRun(this.marketState);
    if (shieldRes.shieldActivated) {
      this.marketState = shieldRes.nextState;
      this.starterShieldActive = true;
      this.callbacks.onMarketStateChange?.(this.marketState);
      this.emitPickupToast('Koruma Kalkanı Aktif!', '#22d3ee');
    } else {
      this.starterShieldActive = false;
    }

    this.gameState = 'playing';
    this.syncWorldVisibility();
    this.titleCinTime = 0;
    this.camera.fov = BASE_FOV;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 4.15, 7.5);
    this.camLookX = 0;
    this.camera.lookAt(0, 1.4, -14);
    this.syncCharacterTransform(0, 0.016);
    this.clock.getDelta();
    this.sound.startRunMusic();
    this.sound.playPoliceWhistle();
    this.sound.playDogBark();
    this.syncPoliceTransform(0.016);
    this.emitHud();
  }

  public pauseRun(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    this.clearFreeRoamInputs();
    this.stopNpcDialogue();
    this.gameState = 'paused';
    this.sound.pauseRunMusic();
  }

  public resumeRun(): void {
    if (this.gameState !== 'paused') return;
    this.sound.unlock();
    this.sound.resumeRunMusic();
    this.clock.getDelta();
    this.gameState = 'playing';
    this.syncWorldVisibility();
  }

  public returnToTitle(): void {
    this.clearFreeRoamInputs();
    this.stopNpcDialogue();
    this.sound.stopRunMusic(0.35);
    this.resetWorldForRun();
    this.characterId = 'hakan';
    this.gameState = 'title';
    this.titleCinTime = 0;
    this.titleFacePhase = 0;
    this.freeRoamControlMode = 'npc';
    this.freeRoamControlledNpcId = 'hakan';
    this.freeRoamPos.set(0, 0, -40);
    this.freeRoamYaw = 0;
    this.applySceneZone('uzun_carsi', true, false);
    this.syncWorldVisibility();
    if (this.livingWorld) {
      this.livingWorld.ensureFullWorldBuilt();
      this.livingWorld.placeNpcAt('hakan', 0, -40, 0);
      this.livingWorld.setControlledNpc('hakan');
    }
    this.policeRig.root.visible = false;
    this.policeDogRig.root.visible = false;
    this.policeShadow.visible = false;
    this.policeDogShadow.visible = false;
    this.updateTitleShowcase(0);
    this.snapSceneAtmosphere();
    this.emitHud();
  }

  private resetWorldForRun(): void {
    this.clearDrivenCarState();
    this.decorClearanceDirty = true;
    this.targetLane = 1;
    this.playerX = 0;
    this.playerTilt = 0;
    this.camLookX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.currentFloorY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.trampolineFlipTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.runPhase = 0;
    this.prevStepSign = 1;

    this.chaseState = createInitialChaseState();
    this.policeX = -0.45;
    this.dogX = 0.68;
    this.stumbleWobbleTimer = 0;
    this.stumbleSlowTimer = 0;
    this.stumbleGraceCooldown = 0;
    this.caughtByPolice = false;
    this.chaseStepTimer = 0;
    this.starterShieldActive = false;
    this.currentSkateDuration = getActiveSpecialModifiers(this.marketState).skateboardDuration;
    this.skateboardState = createInitialSkateboardState();
    this.skateTrailCooldown = 0;

    const activeChar = getCharacterConfig(this.characterId);
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.meatCollected = 0;
    this.dessertCollected = 0;
    this.runNearMissCount = 0;
    this.passiveImmunityTotal = activeChar.obstacleImmunityDurationSeconds ?? 0;
    this.passiveImmunityTimer = this.passiveImmunityTotal;
    this.multiplier = 1.0;
    this.currentSpeed = BASE_RUN_SPEED + (activeChar.passiveSpeedBonus ?? 0);
    this.speedBoostTimer = 0;
    this.nextSpawnZ = -26;
    this.spawnPatternIndex = 0;
    this.nextSetpieceZ = -72;
    this.setpieceCursor = 0;
    this.lastStaticObstacleLanes = [];
    this.insideTunnel = false;
    this.nextZoneDistance = SCENE_ZONE_SEGMENT_METERS;
    this.activeZoneBadge = null;
    this.zoneBadgeTimer = 0;

    this.powerTimers = { doner: 0, kunefe_magnet: 0, nar_elixir: 0 };
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.dyingTimer = 0;
    this.isDying = false;
    this.activeNearMiss = null;
    this.nearMissTimer = 0;
    this.activePickupToast = null;
    this.pickupToastTimer = 0;
    this.pendingVaultFlyEvents = [];
    this.shownMilestones.clear();
    this.activeCulturalCard = null;
    this.culturalCardTimer = 0;
    this.activeMonumentCard = null;
    this.monumentCardTimer = 0;

    this.titleWelcomeArchZ = -4.35;
    this.titleWelcomeArchActive = !this.neighborhoodPack;
    this.titleWelcomeArch.group.visible = !this.neighborhoodPack;
    this.titleWelcomeArch.group.position.set(0, 0, this.titleWelcomeArchZ);

    if (this.playMode === 'free_roam') {
      this.applySceneZone('uzun_carsi', true, false);
    } else {
      this.applySceneZone(
        getInitialSceneZoneForEndless(this.regionId),
        true,
        true,
      );
    }

    this.runnerCameraMode = 'follow';
    this.runnerCamOrbitTime = 0;

    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].z = 60 - i * CHUNK_LENGTH;
      this.chunks[i].group.position.z = this.chunks[i].z;
    }
    for (const mon of this.monumentPool) {
      mon.active = false;
      mon.mesh.visible = false;
      mon.cardShown = false;
    }
    for (const arch of this.archPool) {
      arch.active = false;
      arch.mesh.visible = false;
      arch.cardShown = false;
    }
    for (const ov of this.overpassPool) {
      ov.active = false;
      ov.mesh.visible = false;
    }
    for (const tun of this.underpassPool) {
      tun.active = false;
      tun.mesh.visible = false;
    }
    for (const br of this.bridgePool) {
      br.active = false;
      br.mesh.visible = false;
    }
    this.placeFirstTitleLandmark();

    for (const obs of this.obstaclePool) {
      obs.active = false;
      obs.mesh.visible = false;
      obs.mesh.rotation.set(0, 0, 0);
    }
    for (const coin of this.coinPool) {
      coin.active = false;
      coin.mesh.visible = false;
      coin.magnetized = false;
    }
    for (const p of this.powerUpPool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const pad of this.speedPadPool) {
      pad.active = false;
      pad.mesh.visible = false;
      pad.triggered = false;
    }
    for (const tramp of this.trampolinePool) {
      tramp.active = false;
      tramp.rig.group.visible = false;
      tramp.triggered = false;
      tramp.bounceAnim = 0;
      tramp.rig.pad.position.y = 0.36;
      tramp.rig.pad.scale.set(0.96, 0.12, 0.96);
    }
    for (const pt of this.particles) {
      pt.active = false;
    }

    const testSetpiece =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('test_setpiece')
        : null;
    if (testSetpiece === 'trampoline') {
      this.activateTrampoline(1, -9);
      const airX = LANE_X_POSITIONS[1];
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const arcY = 3.6 + 4 * t * (1 - t) * 2.75;
        this.spawnSingleCollectibleAt(
          1,
          airX,
          arcY,
          -13 - i * 2.8,
          i === 2 ? 'kunefe_dessert' : 'kebab_meat',
        );
      }
      this.nextSpawnZ = -34;
    } else if (testSetpiece === 'overpass') {
      const ov = this.overpassPool.find((o) => !o.active && o.rampLane === 1) ?? this.overpassPool[0];
      if (ov) {
        const spZ = -21;
        ov.active = true;
        ov.z = spZ;
        ov.mesh.visible = true;
        ov.mesh.position.set(0, 0, spZ);
        const rampX = LANE_X_POSITIONS[ov.rampLane];
        for (let i = 0; i < 4; i++) {
          const t = (i + 0.5) / 4;
          this.spawnSingleCollectibleAt(
            ov.rampLane,
            rampX,
            ov.deckHeight * t + 0.85,
            spZ + 14 - t * 6,
            i % 2 === 0 ? 'kebab_meat' : 'gold_coin',
          );
        }
        const deckLane = ov.deckLanes[1];
        const deckX = LANE_X_POSITIONS[deckLane];
        for (let i = 0; i < 5; i++) {
          this.spawnSingleCollectibleAt(
            deckLane,
            deckX,
            ov.deckHeight + 0.85,
            spZ + 6.5 - i * 3.1,
            i === 2 ? 'kunefe_dessert' : 'kebab_meat',
          );
        }
        this.activateObstacle('wooden_barrier', ov.deckLanes[0], spZ + 1.5, false);
        this.nextSpawnZ = -48;
      }
    } else if (testSetpiece === 'underpass') {
      const tun = this.underpassPool[0];
      if (tun) {
        const spZ = -18;
        tun.active = true;
        tun.z = spZ;
        tun.mesh.visible = true;
        tun.mesh.position.set(0, 0, spZ);
        this.spawnCollectibleLine(1, spZ + 7.5, 5, 3.4, 0.9, 'desserts');
        this.activateObstacle('green_block', 2, spZ - 1.5, false);
        this.syncLeftTreeArchClearance();
        this.nextSpawnZ = -46;
      }
    } else if (testSetpiece === 'bridge') {
      const br = this.bridgePool[0];
      if (br) {
        const spZ = -18;
        br.active = true;
        br.z = spZ;
        br.mesh.visible = true;
        br.mesh.position.set(0, 0, spZ);
        const rx = LANE_X_POSITIONS[br.raisedLane];
        for (let i = 0; i < 5; i++) {
          this.spawnSingleCollectibleAt(
            br.raisedLane,
            rx,
            br.raisedHeight + 0.85,
            spZ + 6.5 - i * 3.2,
            i % 2 === 0 ? 'kebab_meat' : 'kunefe_dessert',
          );
        }
        this.activateObstacle('kunefe_stall', 1, spZ, false, br.deckHeight);
        this.spawnCollectibleLine(2, spZ + 5.5, 4, 3.2, br.deckHeight + 0.85, 'coins');
        this.syncLeftTreeArchClearance();
        this.nextSpawnZ = -46;
      }
    } else if (testSetpiece === 'crash') {
      this.activateObstacle('kunefe_stall', 1, -8, false);
      this.nextSpawnZ = -34;
    } else if (testSetpiece === 'skateboard') {
      this.activateObstacle('kunefe_stall', 1, -8, false);
      this.activateObstacle('wooden_barrier', 1, -24, false);
      this.nextSpawnZ = -42;
    }

    this.camera.fov = BASE_FOV;
    this.camera.updateProjectionMatrix();
    this.syncCharacterTransform();
  }

  public shiftLane(delta: -1 | 1): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    const next = Math.max(0, Math.min(2, this.targetLane + delta));
    if (next !== this.targetLane) {
      this.targetLane = next;
      this.sound.playLaneSwitch();
    }
  }

  public triggerJump(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    this.jumpBufferTimer = 0.13;
  }

  public triggerSlide(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, -26);
    }
    if (this.slideTimer <= 0.1) {
      this.sound.playSlide();
    }
    this.slideTimer = 0.85;
    this.squashX = 1.24;
    this.squashY = 0.65;
  }

  public triggerSkateboard(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    const mods = getActiveSpecialModifiers(this.marketState);
    this.currentSkateDuration = mods.skateboardDuration;
    const { nextState, activated } = activateSkateboard(
      this.skateboardState,
      this.currentSkateDuration,
    );
    if (!activated) return;
    this.skateboardState = nextState;
    this.slideTimer = 0;
    this.squashX = 1.18;
    this.squashY = 0.84;
    this.sound.playSkateboardDeploy();
    const boardCfg = getEquippedSkateboardConfig(this.marketState.equippedSkateboard);
    this.spawnBurst(
      this.playerX,
      this.playerY + 0.18,
      0,
      12,
      boardCfg.sparkPrimaryHex,
      5.2,
    );
    this.spawnBurst(
      this.playerX,
      this.playerY + 0.14,
      0.2,
      8,
      boardCfg.sparkSecondaryHex,
      4.4,
    );
    this.emitPickupToast(
      `${boardCfg.name}! ${this.currentSkateDuration.toFixed(1)}sn`,
      boardCfg.railColor,
    );
    this.emitHud();
  }

  private performJumpNow(): void {
    const char = getCharacterConfig(this.characterId);
    const baseJumpVy = NORMAL_JUMP_VELOCITY * char.jumpForceMultiplier;
    this.playerVy = baseJumpVy;
    this.isGrounded = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.trampolineFlipTimer = 0;
    this.squashX = 0.82;
    this.squashY = 1.22;
    this.sound.playJump();
    this.spawnBurst(this.playerX, this.currentFloorY + 0.15, 0, 6, 0xe7d3b5, 2.8);
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 4.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.35;
      slot.y = y + (Math.random() - 0.5) * 0.25;
      slot.z = z + (Math.random() - 0.5) * 0.35;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 1.5 + Math.random() * speed * 0.9;
      slot.vz = Math.sin(angle) * spd;
      slot.maxLife = 0.35 + Math.random() * 0.3;
      slot.life = slot.maxLife;
      slot.scale = 0.7 + Math.random() * 0.8;
      slot.color.setHex(colorHex);
    }
  }

  private spawnNextMonumentIfNeeded(): void {
    if (this.neighborhoodPack) return;
    while (this.nextMonumentZ > -145) {
      const kind = MONUMENT_ORDER[this.monumentCursor % MONUMENT_ORDER.length];
      this.monumentCursor++;
      const slot = this.monumentPool.find((m) => !m.active && m.kind === kind);
      let monZ = this.nextMonumentZ;
      if (slot) {
        for (let guard = 0; guard < 3; guard++) {
          if (
            this.isInsideSetpieceFootprint(monZ, 12, 12) ||
            (kind === 'meclis_binasi' && this.isNearActiveArch(monZ, 10, 10))
          ) {
            monZ -= 24;
          } else {
            break;
          }
        }
        slot.active = true;
        slot.z = monZ;
        slot.cardShown = false;
        slot.mesh.visible = true;
        const xOffset =
          kind === 'meclis_binasi'
            ? 0
            : kind === 'ataturk_aniti'
              ? 12.6
              : 13.8;
        slot.mesh.position.set(xOffset, 0, slot.z);
        slot.mesh.rotation.y = 0;
        this.decorClearanceDirty = true;
      }
      this.nextMonumentZ = monZ - 68;
    }

    while (this.nextArchZ > -145) {
      let archZ = this.nextArchZ;
      for (let guard = 0; guard < 4; guard++) {
        if (this.isInsideSetpieceFootprint(archZ, 10, 10)) {
          archZ -= 24;
        } else {
          break;
        }
      }
      const slot = this.archPool.find((a) => !a.active);
      if (slot && !this.isInsideSetpieceFootprint(archZ, 10, 10)) {
        slot.active = true;
        slot.z = archZ;
        slot.cardShown = false;
        slot.mesh.visible = true;
        slot.mesh.position.set(0, 0, slot.z);
        slot.mesh.rotation.set(0, 0, 0);
        this.decorClearanceDirty = true;
      }
      this.nextArchZ =
        archZ -
        (this.activeZoneConfig.preferArchSpawn ? 66 : ARCH_INTERVAL_METERS);
    }
  }

  private isNearActiveArch(z: number, frontPad = 16, backPad = 16): boolean {
    for (const arch of this.archPool) {
      if (arch.active && z >= arch.z - backPad && z <= arch.z + frontPad) {
        return true;
      }
    }
    return false;
  }

  private isInsideSetpieceFootprint(z: number, frontPad = 14, backPad = 14): boolean {
    for (const ov of this.overpassPool) {
      if (ov.active && z >= ov.z - 8 - backPad && z <= ov.z + 14 + frontPad) {
        return true;
      }
    }
    for (const tun of this.underpassPool) {
      if (tun.active && z >= tun.z - 12 - backPad && z <= tun.z + 12 + frontPad) {
        return true;
      }
    }
    for (const br of this.bridgePool) {
      if (br.active && z >= br.z - 11 - backPad && z <= br.z + 11 + frontPad) {
        return true;
      }
    }
    return false;
  }

  private spawnNextSetpieceIfNeeded(): void {
    if (this.neighborhoodPack) return;
    while (this.nextSetpieceZ > -135) {
      let spZ = this.nextSetpieceZ;
      for (let guard = 0; guard < 3; guard++) {
        if (this.isNearActiveArch(spZ, 16, 22)) {
          spZ -= 24;
        } else {
          break;
        }
      }

      const parkourZone = this.activeZoneConfig.preferParkourSetpiece;
      const interval = parkourZone
        ? 44
        : this.activeZoneConfig.preferBridgeSetpiece
          ? 52
          : SETPIECE_INTERVAL_METERS;

      // Overpasses and underpasses disabled per player feedback — use clean historic stone river bridges only
      void parkourZone;
      this.setpieceCursor++;

      const br = this.bridgePool.find((b) => !b.active);
      if (br) {
        br.active = true;
        br.z = spZ;
        br.mesh.visible = true;
        br.mesh.position.set(0, 0, spZ);

        // Raised side promenade collectibles + main bridge lane obstacle
        const rx = LANE_X_POSITIONS[br.raisedLane];
        for (let i = 0; i < 5; i++) {
          const bz = spZ + 6.5 - i * 3.2;
          this.spawnSingleCollectibleAt(
            br.raisedLane,
            rx,
            br.raisedHeight + 0.85,
            bz,
            i % 2 === 0 ? 'kebab_meat' : 'kunefe_dessert',
          );
        }
        const mainObsLane = 1;
        this.activateObstacle('kunefe_stall', mainObsLane, spZ, false, br.deckHeight);
        const altLane = br.raisedLane === 0 ? 2 : 0;
        this.spawnCollectibleLine(altLane, spZ + 5.5, 4, 3.2, br.deckHeight + 0.85, 'coins');
      }

      this.decorClearanceDirty = true;
      this.nextSetpieceZ = spZ - interval;
    }
  }

  private spawnSingleCollectibleAt(
    lane: number,
    x: number,
    y: number,
    z: number,
    kind: CollectibleKind,
  ): void {
    const item = this.pickCollectibleSlot(kind);
    if (!item) return;
    item.active = true;
    item.lane = lane;
    item.baseY = y;
    item.x = x;
    item.y = y;
    item.z = z;
    item.magnetized = false;
    item.mesh.visible = true;
    item.mesh.position.set(x, y, z);
  }

  private spawnPattern(): void {
    const cursorZ = this.nextSpawnZ;
    this.spawnPatternIndex++;
    const isIntro = this.spawnPatternIndex <= 1;

    if (isIntro) {
      this.spawnCollectibleLine(1, cursorZ, 5, 2.1, 0.85, 'meat_line');
      this.nextSpawnZ = cursorZ - 14;
      return;
    }

    if (this.isInsideSetpieceFootprint(cursorZ, 8, 8)) {
      this.nextSpawnZ = cursorZ - 16;
      return;
    }

    const plan = planSpawnGroup(
      this.spawnPatternIndex,
      this.lastStaticObstacleLanes,
    );
    const nextStaticLanes: number[] = [];

    for (const obs of plan.obstacles) {
      const oz = cursorZ + obs.zOffset;
      if (this.isInsideSetpieceFootprint(oz, 8, 8)) continue;
      // Never place an overhead hanging sign directly inside a wide Uzun Çarşı stone arch
      const resolvedKind =
        obs.kind === 'hanging_sign' && this.isNearActiveArch(oz, 6, 6)
          ? 'wooden_barrier'
          : obs.kind;
      this.activateObstacle(resolvedKind, obs.lane, oz, obs.moving);
      if (!obs.moving) {
        nextStaticLanes.push(obs.lane);
      }
    }
    this.lastStaticObstacleLanes = nextStaticLanes;

    for (const col of plan.collectibles) {
      const cz = cursorZ + col.zOffset;
      if (this.isInsideSetpieceFootprint(cz, 6, 6)) continue;

      if (col.shape === 'arc') {
        const arcPeakKind: CollectibleKind =
          col.mode === 'meat_arc' ? 'kebab_meat' : 'kunefe_dessert';
        this.spawnCollectibleArc(
          col.lane,
          cz,
          col.count,
          col.peakHeight,
          arcPeakKind,
          col.mode === 'meat_arc',
        );
      } else if (col.shape === 'slide_line') {
        this.spawnCollectibleLine(
          col.lane,
          cz,
          col.count,
          2.0,
          col.peakHeight,
          col.mode,
        );
      } else {
        this.spawnCollectibleLine(
          col.lane,
          cz,
          col.count,
          2.1,
          col.peakHeight,
          col.mode,
        );
      }
    }

    const extraTramps = this.activeZoneConfig.preferParkourSetpiece;
    const extraSpeedPads = this.activeZoneId === 'iskenderun_sahil';

    if (
      (extraTramps ? this.spawnPatternIndex % 2 === 1 : this.spawnPatternIndex % 3 === 2) &&
      !this.isInsideSetpieceFootprint(cursorZ - 14, 14, 14)
    ) {
      // Spawn a colorful Trampoline in the open lane + high-altitude airborne bonus trail!
      this.activateTrampoline(plan.clearLane, cursorZ - 5.5);
      const airX = LANE_X_POSITIONS[plan.clearLane];
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const arcY = 3.6 + 4 * t * (1 - t) * 2.75;
        const az = cursorZ - 9.5 - i * 2.8;
        this.spawnSingleCollectibleAt(
          plan.clearLane,
          airX,
          arcY,
          az,
          i === 2 ? 'kunefe_dessert' : 'kebab_meat',
        );
      }
    } else if (
      this.spawnPatternIndex % 5 === 0 &&
      !this.isInsideSetpieceFootprint(cursorZ - 7.5, 6, 6)
    ) {
      const chosen =
        POWERUP_KINDS[Math.floor(this.spawnPatternIndex / 5) % POWERUP_KINDS.length];
      this.activatePowerUp(chosen, plan.powerUpLane, cursorZ - 7.5);
    } else if (
      (extraSpeedPads ? this.spawnPatternIndex % 2 === 0 : this.spawnPatternIndex % 3 === 0) &&
      !this.isInsideSetpieceFootprint(cursorZ - 6, 6, 6)
    ) {
      // Spawn a road Speed Strip in the guaranteed clear lane!
      this.activateSpeedPad(plan.clearLane, cursorZ - 6.0);
    }

    const gap = Math.max(18, 25 - (this.currentSpeed - BASE_RUN_SPEED) * 0.28);
    this.nextSpawnZ = cursorZ - gap;
  }

  private activateTrampoline(lane: number, z: number): void {
    const slot = this.trampolinePool.find((t) => !t.active);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.triggered = false;
    slot.bounceAnim = 0;
    slot.rig.group.visible = true;
    slot.rig.group.position.set(LANE_X_POSITIONS[lane], 0, z);
    slot.rig.pad.position.y = 0.36;
    slot.rig.pad.scale.set(0.96, 0.12, 0.96);
  }

  private activateObstacle(
    kind: ObstacleKind,
    lane: number,
    z: number,
    moving = false,
    baseY = 0,
  ): void {
    const candidates = this.obstaclePool.filter(
      (o) => !o.active && o.kind === kind,
    );
    if (candidates.length === 0) return;
    const slot =
      candidates[this.obstacleVariantCursor++ % candidates.length] ??
      candidates[0];
    slot.active = true;
    slot.lane = lane;
    slot.baseY = baseY;
    slot.z = z;
    slot.nearMissAwarded = false;
    slot.smashed = false;
    slot.speedOffset = kind === 'dolmus' && moving ? 8.5 : 0;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], baseY, z);
    slot.mesh.rotation.set(0, 0, 0);
  }

  private activateSpeedPad(lane: number, z: number): void {
    const slot = this.speedPadPool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.triggered = false;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], 0, z);
  }

  private pickCollectibleSlot(preferred: CollectibleKind): PooledCollectible | undefined {
    return (
      this.coinPool.find((c) => !c.active && c.kind === preferred) ??
      this.coinPool.find((c) => !c.active)
    );
  }

  private spawnCollectibleLine(
    lane: number,
    startZ: number,
    count: number,
    stepZ: number,
    y: number,
    mode: 'coins' | 'meat_skewers' | 'meat_line' | 'meat_arc' | 'desserts' | 'mixed',
  ): void {
    for (let i = 0; i < count; i++) {
      let desired: CollectibleKind = 'gold_coin';
      if (mode === 'meat_line') {
        desired = i % 3 === 2 ? 'gold_coin' : 'kebab_meat';
      } else if (mode === 'meat_skewers' || mode === 'meat_arc') {
        desired = i % 2 === 0 ? 'kebab_meat' : 'gold_coin';
      } else if (mode === 'desserts') {
        desired = i % 2 === 0 ? 'kunefe_dessert' : 'gold_coin';
      } else if (mode === 'mixed') {
        desired =
          i % 3 === 0
            ? 'kebab_meat'
            : i % 4 === 3
              ? 'kunefe_dessert'
              : 'gold_coin';
      }

      const item = this.pickCollectibleSlot(desired);
      if (!item) return;
      item.active = true;
      item.lane = lane;
      item.baseY = y;
      item.x = LANE_X_POSITIONS[lane];
      item.y = y;
      item.z = startZ - i * stepZ;
      item.magnetized = false;
      item.mesh.visible = true;
      item.mesh.position.set(item.x, item.y, item.z);
    }
  }

  private spawnCollectibleArc(
    lane: number,
    centerZ: number,
    count: number,
    peakHeight: number,
    peakKind: CollectibleKind = 'kebab_meat',
    allMeat = true,
  ): void {
    const span = 5.4;
    const mid = Math.floor(count / 2);
    for (let i = 0; i < count; i++) {
      const desired: CollectibleKind = allMeat
        ? i === mid
          ? peakKind
          : i % 2 === 0
            ? 'kebab_meat'
            : 'gold_coin'
        : i === mid
          ? peakKind
          : 'gold_coin';
      const item = this.pickCollectibleSlot(desired);
      if (!item) return;
      const t = count === 1 ? 0.5 : i / (count - 1);
      const parabola = 4 * t * (1 - t);
      const y = 0.85 + parabola * (peakHeight - 0.55);
      item.active = true;
      item.lane = lane;
      item.baseY = y;
      item.x = LANE_X_POSITIONS[lane];
      item.y = y;
      item.z = centerZ + span * 0.5 - t * span;
      item.magnetized = false;
      item.mesh.visible = true;
      item.mesh.position.set(item.x, item.y, item.z);
    }
  }

  private activatePowerUp(kind: PowerUpKind, lane: number, z: number): void {
    const slot = this.powerUpPool.find((p) => !p.active && p.kind === kind);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], 0.2, z);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.isTimerFrame = false;
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.isTimerFrame = true;
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.isTimerFrame = true;
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.isTimerFrame = true;
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback below
    }
    this.isTimerFrame = true;
    this.frameId = window.setTimeout(cb, 80);
  }

  private tick(): void {
    if (this.disposed) return;
    if (this.tourLoopPaused) return;
    const rawDt = this.clock.getDelta();
    const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.12);
    // Keep frame-pacing smooth without creating slow-motion drag when frame rate dips
    this.smoothedDt = THREE.MathUtils.lerp(this.smoothedDt, clampedDt, 0.78);
    const dt = this.isSoftwareGl ? clampedDt : this.smoothedDt;

    this.sound.updateMusic(clampedDt);

    if (this.gameState === 'title') {
      this.updateTitleShowcase(dt);
      this.animateFestiveDecor(dt);
      this.updateSnow(dt, 0);
      this.updateRain(dt, 0);
    } else if (this.gameState === 'playing') {
      this.weatherCycle = advanceWeatherCycle(this.weatherCycle, dt, 1);
      this.weatherVisuals = getWeatherVisualParams(this.weatherCycle);
      const snowStep = Math.round(this.weatherCycle.snowCover * 10);
      if (
        this.weatherHudLastSeason !== this.weatherCycle.seasonId ||
        this.weatherHudLastSnowStep !== snowStep
      ) {
        this.weatherHudLastSeason = this.weatherCycle.seasonId;
        this.weatherHudLastSnowStep = snowStep;
        this.emitHud();
      }
      const subSteps = dt > 0.055 ? 2 : 1;
      const stepDt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        this.updatePlaying(stepDt);
      }
      this.animateFestiveDecor(dt);
      const snowTravel =
        this.playMode === 'free_roam' || this.isDying
          ? 0
          : this.currentSpeed * dt * 0.45;
      this.updateSnow(dt, snowTravel);
      this.updateRain(dt, snowTravel);
    }

    this.lerpSceneAtmosphere(dt);

    // Drift sky clouds gently
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += dt * (0.45 + (i % 3) * 0.2);
      if (this.clouds[i].position.x > 70) {
        this.clouds[i].position.x = -70;
      }
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateSnow(dt: number, forwardTravel: number): void {
    if (!this.snowPoints || !this.snowPoints.visible) return;
    const t = this.runPhase * 0.5;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      const phase = this.snowDrifts[i];
      let x =
        this.snowPositions[idx] +
        Math.sin(t + phase) * 1.15 * dt;
      let y = this.snowPositions[idx + 1] - this.snowSpeeds[i] * dt;
      let z = this.snowPositions[idx + 2] + forwardTravel;

      if (y < 0.1) {
        y = 23.5 + (i % 5) * 0.2;
        x = (Math.random() - 0.5) * 72;
      }
      if (z > 50) {
        z -= 140;
      }

      this.snowPositions[idx] = x;
      this.snowPositions[idx + 1] = y;
      this.snowPositions[idx + 2] = z;
    }
    const posAttr = this.snowPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  private updateRain(dt: number, forwardTravel: number): void {
    if (!this.rainPoints || !this.rainPoints.visible) return;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const idx = i * 3;
      let x = this.rainPositions[idx] + 2.4 * dt;
      let y = this.rainPositions[idx + 1] - this.rainSpeeds[i] * dt;
      let z = this.rainPositions[idx + 2] + forwardTravel;

      if (y < 0.1) {
        y = 24.0 + (i % 6) * 0.25;
        x = (Math.random() - 0.5) * 78;
      }
      if (x > 39) x -= 78;
      if (z > 50) z -= 130;

      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
    }
    const posAttr = this.rainPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  private animateFestiveDecor(dt: number): void {
    if (dt <= 0) return;
    this.decorAnimPhase += dt;
    const p = this.decorAnimPhase;

    if (this.titleWelcomeArch) {
      const bulbs = this.titleWelcomeArch.bulbMaterials;
      for (let i = 0; i < bulbs.length; i++) {
        const wave = Math.sin(p * 4.4 + i * 1.57);
        const twinkle = wave > 0 ? 0.9 + 1.55 * wave : 0.28 + 0.15 * (1 + wave);
        bulbs[i].emissiveIntensity = twinkle;
      }

      const balloons = this.titleWelcomeArch.balloons;
      for (let i = 0; i < balloons.length; i++) {
        const b = balloons[i];
        b.mesh.position.y = b.baseY + Math.sin(p * 1.9 + b.phase) * 0.085;
        b.mesh.rotation.z = b.baseRotZ + Math.sin(p * 1.4 + b.phase) * 0.075;
      }
    }

    for (let i = 0; i < this.wavingFlags.length; i++) {
      const flag = this.wavingFlags[i];
      flag.rotation.z = Math.sin(p * 2.9 + i * 0.8) * 0.05;
      flag.rotation.y = Math.sin(p * 2.5 + i * 1.1) * 0.22;
    }
  }

  private ensureTitleCinematicCurves(heroZ: number, isPortrait: boolean): void {
    if (this.titleCamCurve && this.titleLookCurve && this.titleCamLastPortrait === isPortrait) {
      return;
    }
    this.titleCamLastPortrait = isPortrait;
    const frontZ = heroZ + (isPortrait ? 4.75 : 3.55);
    this.titleCamCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 1.54, frontZ),
        new THREE.Vector3(1.15, 2.05, heroZ + 2.6),
        new THREE.Vector3(-4.2, 2.5, -9.5),
        new THREE.Vector3(-2.6, 2.8, -19.5),
        new THREE.Vector3(-0.6, 3.0, -29.0),
        new THREE.Vector3(-3.2, 3.8, -41.5),
        new THREE.Vector3(1.8, 4.9, -50.5),
        new THREE.Vector3(1.4, 6.4, -65.0),
        new THREE.Vector3(-5.2, 6.1, -85.0),
        new THREE.Vector3(-12.5, 4.7, -46.0),
        new THREE.Vector3(-11.2, 4.1, -18.5),
        new THREE.Vector3(-4.4, 2.55, -1.6),
      ],
      true,
      'catmullrom',
      0.5,
    );

    this.titleLookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 1.06, heroZ),
        new THREE.Vector3(0, 2.7, -4.35),
        new THREE.Vector3(-14.0, 2.2, -16.0), // Tarihi Antakya Evi & yaşam
        new THREE.Vector3(14.5, 1.8, -24.5), // Asi Kafesi'nde oturan NPC'ler
        new THREE.Vector3(0.8, 3.3, -32.0), // Uzun Çarşı kemeri
        new THREE.Vector3(-15.5, 3.2, -44.0), // Tarihi Hatay Meclis Binası
        new THREE.Vector3(14.5, 2.6, -52.0), // St. Pierre Kilisesi & fotoğrafçı
        new THREE.Vector3(9.5, 4.0, -72.0), // Habib-i Neccar Camii
        new THREE.Vector3(0, 2.0, -96.0), // Taş Köprü & Alt Geçit
        new THREE.Vector3(4.2, 3.1, -44.0),
        new THREE.Vector3(-5.0, 3.2, -22.0),
        new THREE.Vector3(0.2, 1.85, -5.0),
      ],
      true,
      'catmullrom',
      0.5,
    );
  }

  private updateTitleShowcase(dt: number): void {
    if (this.activeRig) {
      this.activeRig.root.visible = false;
    }
    if (this.playerShadow) {
      this.playerShadow.visible = false;
    }
    if (this.policeRig) this.policeRig.root.visible = false;
    if (this.policeDogRig) this.policeDogRig.root.visible = false;
    if (this.policeShadow) this.policeShadow.visible = false;
    if (this.policeDogShadow) this.policeDogShadow.visible = false;

    const living = this.livingWorld;
    if (!living) return;
    living.ensureFullWorldBuilt();

    const heroX = 0;
    const heroZ = -40;
    if (this.freeRoamControlledNpcId !== 'hakan' || dt === 0) {
      living.placeNpcAt('hakan', heroX, heroZ, Math.PI);
      living.setControlledNpc('hakan');
      this.freeRoamControlMode = 'npc';
      this.freeRoamControlledNpcId = 'hakan';
    }
    const heroNpc = living.getNpcById('hakan');
    if (heroNpc) {
      living.applyControlledNpcPose(heroNpc, Math.max(dt, 0.016), false, false, true);
    }

    if (dt > 0) {
      this.titleFacePhase += dt;
      this.titleCinTime += dt;
    }
    _spectatorFocus.set(heroX, 0, heroZ);
    living.update(dt > 0 ? dt : 0.016, _spectatorFocus);

    // Low-altitude gliding drone camera orbiting smoothly right around Hakan with Habib-i Neccar Camii behind him
    const isPortrait = this.camera.aspect < 0.85;
    const t = this.titleCinTime;
    const orbitAngle = 0.48 + Math.sin(t * 0.22) * 0.92 + t * 0.14;
    const baseRadius = isPortrait ? 5.15 : 4.25;
    const radius = baseRadius + Math.sin(t * 0.37) * 0.85;
    const droneY =
      (isPortrait ? 2.15 : 1.92) +
      Math.sin(t * 0.29) * 0.52 +
      Math.cos(t * 0.17) * 0.22;

    const camX = heroX + Math.sin(orbitAngle) * radius;
    const camZ = heroZ + Math.cos(orbitAngle) * radius;
    const lookX = heroX + Math.sin(t * 0.24) * 0.22;
    const lookY = 1.32 + Math.sin(t * 0.31) * 0.08;
    const lookZ = heroZ - 0.65;

    const targetFov = BASE_FOV + 3.5 + Math.sin(t * 0.23) * 1.8;
    if (Math.abs(targetFov - this.camera.fov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(camX, droneY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);
    this.skyMesh.position.set(camX, 0, camZ);

    if (this.dirLight) {
      this.dirLight.position.set(heroX + 26, 38, heroZ + 20);
      this.dirLight.target.position.set(heroX, 0, heroZ);
    }
    if (this.snowPoints) {
      this.snowPoints.position.set(heroX, 0, heroZ);
    }
    if (this.rainPoints) {
      this.rainPoints.position.set(heroX, 0, heroZ);
    }
  }

  public setFreeRoamCameraMode(mode: CinematicCameraMode): void {
    this.freeRoamCameraMode = mode;
    if (mode === 'landmark_showcase') {
      this.freeRoamShowcaseTimer = 0;
    }
    if (this.playMode === 'free_roam' && this.gameState === 'playing') {
      const meta =
        CINEMATIC_CAMERA_META.find((m) => m.id === mode) ?? CINEMATIC_CAMERA_META[0];
      this.emitPickupToast(`Kamera: ${meta.label}`, '#38bdf8');
      this.emitHud();
    }
  }

  public cycleRunnerCameraMode(): void {
    if (this.playMode === 'free_roam') {
      this.cycleFreeRoamCameraMode();
      return;
    }
    this.runnerCameraMode = getNextRunnerCameraMode(this.runnerCameraMode);
    const meta = getRunnerCameraMeta(this.runnerCameraMode);
    this.emitPickupToast(`Kamera: ${meta.label}`, '#38bdf8');
    this.emitHud();
  }

  public cycleFreeRoamCameraMode(): void {
    const idx = CAMERA_MODES_ORDER.indexOf(this.freeRoamCameraMode);
    const next = CAMERA_MODES_ORDER[(idx + 1) % CAMERA_MODES_ORDER.length];
    this.setFreeRoamCameraMode(next);
  }

  public setFreeRoamVirtualInput(x: number, y: number): void {
    this.freeRoamJoystick.x = THREE.MathUtils.clamp(x, -1, 1);
    this.freeRoamJoystick.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public possessNpc(charId: CharacterId): void {
    if (this.playMode !== 'free_roam' || this.gameState !== 'playing') return;
    this.stopNpcDialogue();
    this.exitDrivenCar(true);
    const npc = this.livingWorld.setControlledNpc(charId);
    if (!npc) return;

    this.freeRoamControlMode = 'npc';
    this.freeRoamControlledNpcId = npc.id;
    this.freeRoamPos.copy(npc.pos);
    this.freeRoamY = Math.max(0, npc.pos.y);
    this.freeRoamVy = 0;
    this.freeRoamGrounded = this.freeRoamY <= 0.01;
    this.freeRoamYaw = npc.yaw;
    this.freeRoamFollowYaw = npc.yaw;
    this.freeRoamWalkPhase = npc.walkPhase;
    this.freeRoamTouchPitch = 0;
    if (this.freeRoamCameraMode === 'landmark_showcase') {
      this.freeRoamCameraMode = 'follow';
    }
    this.livingWorld.applyControlledNpcPose(
      npc,
      0.016,
      false,
      false,
      this.freeRoamGrounded,
    );
    this.emitPickupToast(`${npc.name} kontrol altında · Sürükle & Yürüt`, '#34d399');
    this.emitHud();
  }

  public releaseNpcControl(): void {
    if (this.playMode !== 'free_roam' || this.gameState !== 'playing') return;
    this.stopNpcDialogue();
    this.exitDrivenCar(true);
    this.freeRoamNearbyTalkNpc = null;
    this.freeRoamNearbyDrivableCar = null;
    this.freeRoamTramRide = null;
    this.livingWorld.setExpressTramRidePose(false, 0, 0);
    const prevNpc = this.freeRoamControlledNpcId
      ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
      : null;
    this.livingWorld.setControlledNpc(null);
    this.freeRoamControlMode = 'spectator';
    this.freeRoamControlledNpcId = null;

    if (prevNpc) {
      prevNpc.rig.visual.visible = true;
      const sinY = Math.sin(this.freeRoamFollowYaw);
      const cosY = Math.cos(this.freeRoamFollowYaw);
      this.freeRoamSpectatorPos.set(
        THREE.MathUtils.clamp(
          prevNpc.pos.x + sinY * 7.5,
          this.livingWorld.mapBounds.minX,
          this.livingWorld.mapBounds.maxX,
        ),
        Math.max(8, prevNpc.pos.y + 6.5),
        THREE.MathUtils.clamp(
          prevNpc.pos.z + cosY * 7.5,
          this.livingWorld.mapBounds.minZ,
          this.livingWorld.mapBounds.maxZ,
        ),
      );
    }
    this.freeRoamSpectatorPitch = -0.22;
    this.freeRoamTouchPitch = 0;
    if (this.freeRoamCameraMode === 'photo_fpv') {
      this.freeRoamCameraMode = 'follow';
    }
    this.emitPickupToast('İzleyici Modu · Serbest Kamera Uçuşu', '#38bdf8');
    this.emitHud();
  }

  public enterNearestDrivableCar(): boolean {
    if (
      this.playMode !== 'free_roam' ||
      this.gameState !== 'playing' ||
      this.freeRoamControlMode !== 'npc' ||
      !this.freeRoamControlledNpcId ||
      this.freeRoamTramRide
    ) {
      return false;
    }
    if (this.activeDrivenCar) return true;
    const controlledNpc = this.livingWorld.getNpcById(this.freeRoamControlledNpcId);
    if (!controlledNpc) return false;

    const nearest = this.livingWorld.getNearestDrivableCar(controlledNpc.pos, 5.4);
    if (!nearest) {
      this.emitPickupToast('Binmek için bir aracın yanına yaklaş [E]', '#fbbf24');
      return false;
    }

    this.stopNpcDialogue();
    const car = this.livingWorld.beginDrivingCar(nearest.id);
    if (!car) return false;

    this.activeDrivenCar = car;
    this.freeRoamNearbyDrivableCar = null;
    this.freeRoamNearbyTalkNpc = null;
    this.resetFreeRoamDriveInput();
    this.freeRoamGrounded = true;
    this.freeRoamVy = 0;
    this.freeRoamY = car.pos.y;
    this.freeRoamPos.copy(car.pos);
    controlledNpc.pos.copy(car.pos);
    this.freeRoamFollowYaw = car.yaw + Math.PI;
    this.freeRoamFollowZoom = Math.max(this.freeRoamFollowZoom, 8.2);
    if (this.freeRoamCameraMode === 'landmark_showcase') {
      this.freeRoamCameraMode = 'follow';
    }
    this.emitPickupToast(`${car.label} içine binildi · İleri & Geri sür!`, '#38bdf8');
    this.emitHud();
    return true;
  }

  public exitDrivenCar(silent = false): boolean {
    if (!this.activeDrivenCar) return false;
    const car = this.activeDrivenCar;
    this.livingWorld.finishDrivingCar(car);
    this.activeDrivenCar = null;
    this.resetFreeRoamDriveInput();
    this.freeRoamFollowZoom = FREE_ROAM_FOLLOW_DIST;

    const controlledNpc = this.freeRoamControlledNpcId
      ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
      : null;
    if (controlledNpc) {
      this.livingWorld.findCarExitSpot(car, _vec3);
      controlledNpc.pos.set(_vec3.x, 0, _vec3.z);
      controlledNpc.rig.root.visible = true;
      controlledNpc.rig.visual.visible = true;
      controlledNpc.shadow.visible = true;
      this.freeRoamPos.copy(controlledNpc.pos);
      this.freeRoamY = 0;
      this.freeRoamVy = 0;
      this.freeRoamGrounded = true;
      this.freeRoamYaw = car.yaw + Math.PI;
      this.freeRoamFollowYaw = car.yaw + Math.PI;
      this.livingWorld.applyControlledNpcPose(controlledNpc, 0.016, false, false, true);
    }

    if (!silent) {
      this.emitPickupToast(`${car.label} aracından inildi`, '#fbbf24');
      this.emitHud();
    }
    return true;
  }

  public startNearestNpcDialogue(): boolean {
    if (
      this.playMode !== 'free_roam' ||
      this.gameState !== 'playing' ||
      this.freeRoamControlMode !== 'npc' ||
      !this.freeRoamControlledNpcId
    ) {
      return false;
    }
    const controlledNpc = this.livingWorld.getNpcById(this.freeRoamControlledNpcId);
    if (!controlledNpc) return false;
    const nearest = this.livingWorld.getNearestTalkableNpc(
      controlledNpc.pos,
      controlledNpc.id,
      6.0,
    );
    if (!nearest) {
      this.emitPickupToast('Konuşmak için bir karakterin yanına yaklaş [E]', '#fbbf24');
      return false;
    }
    return this.startDialogueWithNpc(nearest.npc.id);
  }

  public openNearestCheckpoint(): boolean {
    if (this.playMode !== 'free_roam' || this.gameState !== 'playing') {
      return false;
    }
    if (!this.livingWorld) return false;
    const focus = this.activeDrivenCar
      ? this.activeDrivenCar.pos
      : this.freeRoamControlMode === 'npc' && this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)?.pos ?? this.freeRoamPos
        : this.freeRoamPos;
    const nearby = this.livingWorld.getNearbyCheckpointInfo(focus, Boolean(this.activeDrivenCar));
    if (!nearby) {
      this.emitPickupToast('Kontrol için bir polis uygulama noktasına yaklaş [K]', '#60a5fa');
      return false;
    }
    const playerName =
      this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)?.name ?? 'Hakan'
        : 'Hakan';
    const created = this.livingWorld.buildCheckpointCase(
      nearby.id,
      Boolean(this.activeDrivenCar),
      this.activeDrivenCar?.label ?? null,
      playerName,
    );
    if (!created) return false;
    this.activeCheckpointCase = created;
    this.freeRoamKeys.up = false;
    this.freeRoamKeys.down = false;
    this.freeRoamKeys.left = false;
    this.freeRoamKeys.right = false;
    this.emitHud();
    return true;
  }

  public performCheckpointAction(action: 'license' | 'body_search' | 'car_search'): void {
    const c = this.activeCheckpointCase;
    if (!c) return;
    if (action === 'license' && !c.licenseChecked) {
      this.activeCheckpointCase = {
        ...c,
        licenseChecked: true,
        licenseResult: c.licenseFinding,
      };
      this.emitPickupToast(
        c.licenseFlag === 'issue'
          ? 'GBT / Ehliyet kontrolünde eksiklik tespit edildi!'
          : 'Ehliyet, ruhsat ve GBT kaydı temiz.',
        c.licenseFlag === 'issue' ? '#f59e0b' : '#34d399',
      );
    } else if (action === 'body_search' && !c.bodySearchDone) {
      this.activeCheckpointCase = {
        ...c,
        bodySearchDone: true,
        bodySearchResult: c.bodySearchFinding,
      };
      this.emitPickupToast(
        c.bodySearchFlag === 'issue'
          ? 'Üst aramasında şüpheli bulgu kaydedildi!'
          : 'Üst araması temiz tamamlandı.',
        c.bodySearchFlag === 'issue' ? '#ef4444' : '#34d399',
      );
    } else if (action === 'car_search' && !c.carSearchDone) {
      this.activeCheckpointCase = {
        ...c,
        carSearchDone: true,
        carSearchResult: c.carSearchFinding,
      };
      this.emitPickupToast(
        c.carSearchFlag === 'issue'
          ? 'Araç/bagaj aramasında eksik tespit edildi!'
          : 'Araç içi ve bagaj araması temiz.',
        c.carSearchFlag === 'issue' ? '#f59e0b' : '#34d399',
      );
    }
    this.emitHud();
  }

  public resolveCheckpointCase(outcome: PoliceCheckpointOutcome): void {
    const c = this.activeCheckpointCase;
    if (!c) return;
    this.checkpointStats = {
      checkedCount: this.checkpointStats.checkedCount + 1,
      passedCount: this.checkpointStats.passedCount + (outcome === 'pass' ? 1 : 0),
      warningCount: this.checkpointStats.warningCount + (outcome === 'warning' ? 1 : 0),
      finedCount: this.checkpointStats.finedCount + (outcome === 'fine' ? 1 : 0),
    };
    this.livingWorld?.completeCheckpointCase(c.checkpointId, outcome);
    const msg =
      outcome === 'pass'
        ? `${c.plate}: Temiz geçiş izni verildi.`
        : outcome === 'warning'
          ? `${c.plate}: İdari uyarı verildi ve devam ettirildi.`
          : `${c.plate}: Trafik/asayiş cezası tutanağı yazıldı!`;
    this.emitPickupToast(
      msg,
      outcome === 'pass' ? '#34d399' : outcome === 'warning' ? '#fbbf24' : '#f87171',
    );
    this.activeCheckpointCase = null;
    this.emitHud();
  }

  public closeCheckpointCase(): void {
    if (!this.activeCheckpointCase) return;
    this.activeCheckpointCase = null;
    this.emitHud();
  }

  public boardExpressTram(): boolean {
    if (this.playMode !== 'free_roam' || this.gameState !== 'playing') {
      return false;
    }
    if (this.freeRoamTramRide) return true;
    this.exitDrivenCar(true);
    const controlledNpc =
      this.freeRoamControlMode === 'npc' && this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
        : null;
    const focusPos = controlledNpc ? controlledNpc.pos : this.freeRoamSpectatorPos;
    const tramInfo = this.livingWorld.getNearbyTramInfo(focusPos);
    if (!tramInfo) {
      this.emitPickupToast(
        'Tramvaya binmek için Gündüz Cad. Tramvay İstasyonu’na yaklaş [T]',
        '#fbbf24',
      );
      return false;
    }
    this.stopNpcDialogue();
    const trackZ =
      tramInfo.nextStationX >= focusPos.x
        ? TRAM_CORRIDOR_Z + 2.2
        : TRAM_CORRIDOR_Z - 2.2;
    this.freeRoamTramRide = {
      targetStationName: tramInfo.nextStationName,
      targetX: tramInfo.nextStationX,
      targetZ: tramInfo.nextStationZ,
      trackZ,
    };
    if (controlledNpc) {
      controlledNpc.pos.z = trackZ;
      this.freeRoamY = 0.58;
      this.livingWorld.setExpressTramRidePose(true, controlledNpc.pos.x, trackZ);
    } else {
      this.livingWorld.setExpressTramRidePose(true, this.freeRoamSpectatorPos.x, trackZ);
    }
    this.emitPickupToast(
      `Ekspres Tramvay kalkıyor → ${tramInfo.nextStationName}`,
      '#ef4444',
    );
    this.emitHud();
    return true;
  }

  public playTitleWelcomeOnce(): void {
    if (this.disposed || this.titleWelcomePlayed || this.gameState !== 'title') {
      return;
    }
    this.titleWelcomePlayed = true;
    const clip = VOICE_DIALOGUE_CLIPS.antakya_welcome_f;
    this.sound.playVoiceLine(resolveVoiceClipUrl(clip), () => {
      if (!this.disposed && this.gameState === 'title') {
        this.sound.setDialogueDuck(false);
      }
    });
  }

  private playFreeRoamIntroWelcome(): void {
    if (this.disposed || this.playMode !== 'free_roam') return;
    const clip = VOICE_DIALOGUE_CLIPS.antakya_welcome_f;
    this.freeRoamWelcomeActive = true;
    this.freeRoamWelcomeTimer = clip.durationSec + 0.5;
    this.sound.playVoiceLine(resolveVoiceClipUrl(clip), () => {
      if (this.disposed || !this.freeRoamWelcomeActive) return;
      this.freeRoamWelcomeActive = false;
      this.freeRoamWelcomeTimer = 0;
      if (!this.freeRoamDialogueSession) {
        this.sound.setDialogueDuck(false);
      }
      this.emitHud();
    });
  }

  public startDialogueWithNpc(partnerId: CharacterId): boolean {
    if (
      this.playMode !== 'free_roam' ||
      this.gameState !== 'playing' ||
      this.freeRoamControlMode !== 'npc' ||
      !this.freeRoamControlledNpcId ||
      partnerId === this.freeRoamControlledNpcId
    ) {
      return false;
    }
    const playerNpc = this.livingWorld.getNpcById(this.freeRoamControlledNpcId);
    const partnerNpc = this.livingWorld.getNpcById(partnerId);
    if (!playerNpc || !partnerNpc) return false;

    this.freeRoamWelcomeActive = false;
    this.freeRoamWelcomeTimer = 0;
    this.sound.unlock();
    const playerCfg = getCharacterConfig(playerNpc.id);
    const partnerCfg = getCharacterConfig(partnerNpc.id);
    const lines = selectNpcConversation({
      playerId: playerNpc.id,
      playerName: playerNpc.name,
      playerIsFemale: playerCfg.gender === 'female',
      npcId: partnerNpc.id,
      npcName: partnerNpc.name,
      npcIsFemale: partnerCfg.gender === 'female',
      interactionIndex: this.freeRoamDialogueInteractionCount++,
    });
    if (lines.length === 0) return false;

    this.freeRoamDialogueSession = {
      playerId: playerNpc.id,
      partnerId: partnerNpc.id,
      partnerName: partnerNpc.name,
      lines,
      lineIndex: 0,
      lineTimer: 0,
      gapTimer: 0,
    };
    this.freeRoamAutoGreetCooldowns.set(partnerNpc.id, 18);
    this.playCurrentDialogueLine();
    return true;
  }

  private playCurrentDialogueLine(): void {
    const session = this.freeRoamDialogueSession;
    if (!session) return;
    const line = session.lines[session.lineIndex];
    if (!line) {
      this.stopNpcDialogue();
      return;
    }
    this.livingWorld.setActiveDialogue(
      session.playerId,
      session.partnerId,
      line.speakerRole,
    );
    session.lineTimer = line.durationSec + 0.45;
    session.gapTimer = 0;
    this.sound.playVoiceLine(line.audioUrl, () => {
      if (this.freeRoamDialogueSession === session && session.gapTimer <= 0) {
        session.lineTimer = Math.min(session.lineTimer, 0.08);
      }
    });
    this.emitHud();
  }

  public stopNpcDialogue(): void {
    const hadSession =
      this.freeRoamDialogueSession !== null || this.freeRoamWelcomeActive;
    this.freeRoamDialogueSession = null;
    this.freeRoamWelcomeActive = false;
    this.freeRoamWelcomeTimer = 0;
    this.sound.stopVoiceLine(true);
    this.livingWorld?.clearActiveDialogue();
    if (hadSession && !this.disposed) {
      this.emitHud();
    }
  }

  private updateFreeRoamDialogue(
    dt: number,
    playerPos: THREE.Vector3,
    playerId: CharacterId,
    isMoving: boolean,
  ): void {
    for (const [id, rem] of this.freeRoamAutoGreetCooldowns.entries()) {
      const next = rem - dt;
      if (next <= 0) this.freeRoamAutoGreetCooldowns.delete(id);
      else this.freeRoamAutoGreetCooldowns.set(id, next);
    }

    const nearest = this.livingWorld.getNearestTalkableNpc(playerPos, playerId, 6.0);
    this.freeRoamNearbyTalkNpc = nearest
      ? {
          id: nearest.npc.id,
          name: nearest.npc.name,
          distance: Number(nearest.distance.toFixed(1)),
        }
      : null;

    const session = this.freeRoamDialogueSession;
    if (session) {
      const partner = this.livingWorld.getNpcById(session.partnerId);
      if (!partner || session.playerId !== playerId) {
        this.stopNpcDialogue();
        return;
      }
      const dist = Math.hypot(
        partner.pos.x - playerPos.x,
        partner.pos.z - playerPos.z,
      );
      if (dist > 8.5) {
        this.stopNpcDialogue();
        return;
      }

      if (session.gapTimer > 0) {
        session.gapTimer -= dt;
        if (session.gapTimer <= 0) {
          session.lineIndex++;
          if (session.lineIndex < session.lines.length) {
            this.playCurrentDialogueLine();
          } else {
            this.stopNpcDialogue();
          }
        }
        return;
      }

      session.lineTimer -= dt;
      if (session.lineTimer <= 0) {
        if (session.lineIndex + 1 < session.lines.length) {
          session.gapTimer = 0.22;
        } else {
          this.stopNpcDialogue();
        }
      }
      return;
    }

    if (
      this.freeRoamNearbyTalkNpc &&
      this.freeRoamNearbyTalkNpc.distance <= 4.2 &&
      !this.freeRoamAutoGreetCooldowns.has(this.freeRoamNearbyTalkNpc.id)
    ) {
      this.startDialogueWithNpc(this.freeRoamNearbyTalkNpc.id);
    }
  }

  public warpFreeRoamTo(warpId: string): void {
    if (this.playMode !== 'free_roam' || this.gameState !== 'playing') return;
    this.stopNpcDialogue();
    this.exitDrivenCar(true);
    this.freeRoamNearbyTalkNpc = null;
    this.freeRoamNearbyDrivableCar = null;
    this.freeRoamTramRide = null;
    this.livingWorld.setExpressTramRidePose(false, 0, 0);
    const spot = this.livingWorld.getWarpLocation(warpId);
    if (!spot) return;

    if (this.freeRoamCameraMode === 'landmark_showcase') {
      this.freeRoamCameraMode = 'follow';
    }

    if (this.freeRoamControlMode === 'npc' && this.freeRoamControlledNpcId) {
      const npc = this.livingWorld.getNpcById(this.freeRoamControlledNpcId);
      if (npc) {
        npc.pos.copy(spot.playerGroundPos);
        npc.pos.y = 0;
        this.livingWorld.resolvePlayerCollision(npc.pos, 0.55);
        this.freeRoamPos.copy(npc.pos);
        this.freeRoamY = 0;
        this.freeRoamVy = 0;
        this.freeRoamGrounded = true;
        npc.yaw = spot.spectatorYaw;
        this.freeRoamYaw = spot.spectatorYaw;
        this.freeRoamFollowYaw = spot.spectatorYaw;
        const sinY = Math.sin(spot.spectatorYaw);
        const cosY = Math.cos(spot.spectatorYaw);
        this.camera.position.set(
          npc.pos.x + sinY * this.freeRoamFollowZoom + cosY * FREE_ROAM_FOLLOW_SIDE,
          FREE_ROAM_FOLLOW_HEIGHT,
          npc.pos.z + cosY * this.freeRoamFollowZoom - sinY * FREE_ROAM_FOLLOW_SIDE,
        );
        this.freeRoamCamLookTarget.set(
          npc.pos.x - sinY * FREE_ROAM_LOOK_AHEAD,
          FREE_ROAM_LOOK_Y,
          npc.pos.z - cosY * FREE_ROAM_LOOK_AHEAD,
        );
        this.camera.lookAt(this.freeRoamCamLookTarget);
        this.livingWorld.applyControlledNpcPose(
          npc,
          0.016,
          false,
          false,
          true,
        );
      }
    } else {
      this.freeRoamSpectatorPos.copy(spot.spectatorPos);
      this.freeRoamFollowYaw = spot.spectatorYaw;
      this.freeRoamSpectatorPitch = spot.spectatorPos.y > 45 ? -0.34 : -0.2;
      this.freeRoamTouchPitch = 0;
      this.camera.position.copy(spot.spectatorPos);
      const sinY = Math.sin(spot.spectatorYaw);
      const cosY = Math.cos(spot.spectatorYaw);
      this.freeRoamCamLookTarget.set(
        spot.spectatorPos.x - sinY * 22,
        spot.spectatorPos.y + Math.sin(this.freeRoamSpectatorPitch) * 22,
        spot.spectatorPos.z - cosY * 22,
      );
      this.camera.lookAt(this.freeRoamCamLookTarget);
    }

    this.freeRoamSummary = this.livingWorld.update(0.016, spot.playerGroundPos);
    this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.renderer.render(this.scene, this.camera);
    this.emitPickupToast(`${spot.title} bölgesine uçuldu`, '#fbbf24');
    this.emitHud();
  }

  public triggerFreeRoamJump(): void {
    if (this.gameState !== 'playing' || this.playMode !== 'free_roam') return;
    if (this.freeRoamControlMode !== 'npc') return;
    if (this.freeRoamGrounded) {
      this.freeRoamVy = 11.4;
      this.freeRoamGrounded = false;
      this.sound.playJump();
      this.spawnBurst(this.freeRoamPos.x, 0.15, this.freeRoamPos.z, 6, 0xe7d3b5, 2.5);
    }
  }

  public getPhotoAlbumState(): PhotoAlbumSaveState {
    return this.photoAlbumState;
  }

  public deletePhoto(photoId: string): PhotoAlbumSaveState {
    this.photoAlbumState = deletePhotoFromAlbum(photoId);
    this.emitHud();
    return this.photoAlbumState;
  }

  public captureAntakyaPhoto(): void {
    if (this.gameState !== 'playing' || this.playMode !== 'free_roam') return;

    // Temporarily hide ground landmark ring indicators for a crisp postcard snapshot
    const prevVis: boolean[] = [];
    for (let i = 0; i < this.livingWorld.landmarks.length; i++) {
      const ring = this.livingWorld.landmarks[i].ringMesh;
      prevVis.push(ring.visible);
      ring.visible = false;
    }

    this.renderer.render(this.scene, this.camera);

    for (let i = 0; i < this.livingWorld.landmarks.length; i++) {
      this.livingWorld.landmarks[i].ringMesh.visible = prevVis[i] ?? true;
    }

    let dataUrl = '';
    try {
      const src = this.renderer.domElement;
      if (!this.photoCaptureCanvas) {
        this.photoCaptureCanvas = document.createElement('canvas');
        this.photoCaptureCanvas.width = 480;
        this.photoCaptureCanvas.height = 270;
      }
      const ctx = this.photoCaptureCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(src, 0, 0, 480, 270);
        dataUrl = this.photoCaptureCanvas.toDataURL('image/jpeg', 0.78);
      } else {
        dataUrl = src.toDataURL('image/jpeg', 0.72);
      }
    } catch {
      dataUrl = '';
    }

    const controlledNpc =
      this.freeRoamControlMode === 'npc' && this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
        : null;
    const focusPos = controlledNpc ? controlledNpc.pos : this.freeRoamSpectatorPos;
    const nearby = this.livingWorld.getNearestLandmark(focusPos);
    const landmarkId: FreeRoamLandmarkId | 'antakya_sokak' = nearby
      ? nearby.meta.id
      : 'antakya_sokak';
    const landmarkTitle = nearby
      ? nearby.meta.title
      : (this.freeRoamSummary?.districtTitle ?? 'Antakya Tarihi Sokakları');
    const dayPhaseLabel =
      this.freeRoamSummary?.dayPhaseLabel ?? 'Öğle · İş & Kafe Molası';
    const npcActivityNote =
      controlledNpc?.statusText ??
      this.freeRoamSummary?.nearbyNpcMessage ??
      `${this.freeRoamSummary?.clockLabel ?? '13:00'} · ${dayPhaseLabel}`;
    const camMeta =
      CINEMATIC_CAMERA_META.find((m) => m.id === this.freeRoamCameraMode) ??
      CINEMATIC_CAMERA_META[0];

    const entry: PhotoAlbumEntry = {
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      landmarkId,
      landmarkTitle,
      dayPhaseLabel,
      cameraLabel:
        this.freeRoamControlMode === 'spectator'
          ? 'İzleyici Kamerası'
          : `${controlledNpc?.name ?? 'Karakter'} · ${camMeta.label}`,
      npcActivityNote,
      capturedAt: Date.now(),
      dataUrl,
    };

    const result = recordCapturedPhoto(entry, this.marketState);
    this.photoAlbumState = result.nextAlbum;
    this.sound.playCameraShutter();

    if (result.isNewLandmarkDiscovery && result.bonusGoldGranted > 0) {
      this.marketState = result.nextMarket;
      this.callbacks.onMarketStateChange?.(this.marketState);
      this.emitPickupToast(
        `${landmarkTitle} Fotoğraflandı! +${result.bonusGoldGranted} Altın`,
        '#fbbf24',
      );
    } else {
      this.emitPickupToast(`Fotoğraf Kaydedildi: ${landmarkTitle}`, '#38bdf8');
    }

    this.callbacks.onPhotoCaptured?.({
      entry,
      isNewDiscovery: result.isNewLandmarkDiscovery,
      bonusGold: result.bonusGoldGranted,
      nextAlbum: result.nextAlbum,
    });
    this.emitHud();
  }

  private updateFreeRoamPlaying(dt: number): void {
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer -= dt;
      if (this.pickupToastTimer <= 0) {
        this.activePickupToast = null;
      }
    }

    if (this.freeRoamWelcomeActive && !this.freeRoamDialogueSession) {
      this.freeRoamWelcomeTimer -= dt;
      if (this.freeRoamWelcomeTimer <= 0) {
        this.freeRoamWelcomeActive = false;
        this.freeRoamWelcomeTimer = 0;
        this.sound.setDialogueDuck(false);
        this.emitHud();
      }
    }

    if (this.activeRig) {
      this.activeRig.root.visible = false;
    }
    if (this.playerShadow) {
      this.playerShadow.visible = false;
    }

    const keyForward =
      (this.freeRoamKeys.forward ? 1 : 0) -
      (this.freeRoamKeys.back ? 1 : 0) +
      this.freeRoamJoystick.y;
    const keyRight =
      (this.freeRoamKeys.right ? 1 : 0) -
      (this.freeRoamKeys.left ? 1 : 0) +
      this.freeRoamJoystick.x;

    const touchForward = this.freeRoamTouchMove;
    const touchTurn = this.freeRoamTouchTurn;
    const hasTouchTurn = Math.abs(touchTurn) > 0.02;

    if (hasTouchTurn) {
      const turnRate = this.freeRoamControlMode === 'spectator' ? 2.1 : 2.45;
      if (this.freeRoamCameraMode === 'cinematic_orbit') {
        this.freeRoamCamOrbitAngle -= touchTurn * turnRate * dt;
      }
      const viewTurnScale = touchForward < -0.18 ? 0.72 : 1.0;
      this.freeRoamFollowYaw -= touchTurn * turnRate * viewTurnScale * dt;
      if (
        this.freeRoamControlMode === 'npc' &&
        Math.abs(touchForward) < 0.14 &&
        Math.abs(keyForward) < 0.1
      ) {
        this.freeRoamYaw = this.freeRoamFollowYaw;
      }
    }

    const inputForward = THREE.MathUtils.clamp(keyForward + touchForward, -1, 1);
    const inputRight = keyRight;
    const inputMagSq = inputForward * inputForward + inputRight * inputRight;
    const isMoving = inputMagSq > 0.02;
    const isSprinting =
      (this.freeRoamKeys.sprint || this.freeRoamTouchSprint) && isMoving;

    let focusPos = this.freeRoamPos;
    let targetFov = BASE_FOV;
    const mode = this.freeRoamCameraMode;

    if (this.freeRoamControlMode === 'spectator') {
      // Spectator free-flight over the 2 KM Antakya city
      const sinY = Math.sin(this.freeRoamFollowYaw);
      const cosY = Math.cos(this.freeRoamFollowYaw);
      _frForward.set(-sinY, 0, -cosY);
      _frRight.set(cosY, 0, -sinY);

      if (isMoving) {
        _frMoveDir
          .set(0, 0, 0)
          .addScaledVector(_frForward, inputForward)
          .addScaledVector(_frRight, inputRight);
        const len = _frMoveDir.length();
        if (len > 1) _frMoveDir.divideScalar(len);
        const altitudeFactor = 1 + Math.min(1.6, this.freeRoamSpectatorPos.y / 38);
        const flySpeed = (isSprinting ? 68 : 28) * altitudeFactor;
        const clampedScale = Math.min(1, len);
        this.freeRoamSpectatorPos.x += _frMoveDir.x * flySpeed * clampedScale * dt;
        this.freeRoamSpectatorPos.z += _frMoveDir.z * flySpeed * clampedScale * dt;
      }

      const keyAlt =
        (this.freeRoamKeys.up ? 1 : 0) - (this.freeRoamKeys.down ? 1 : 0);
      if (keyAlt !== 0) {
        this.freeRoamSpectatorPos.y += keyAlt * 26 * dt;
      }

      this.freeRoamSpectatorPos.x = THREE.MathUtils.clamp(
        this.freeRoamSpectatorPos.x,
        this.livingWorld.mapBounds.minX,
        this.livingWorld.mapBounds.maxX,
      );
      this.freeRoamSpectatorPos.z = THREE.MathUtils.clamp(
        this.freeRoamSpectatorPos.z,
        this.livingWorld.mapBounds.minZ,
        this.livingWorld.mapBounds.maxZ,
      );
      this.freeRoamSpectatorPos.y = THREE.MathUtils.clamp(
        this.freeRoamSpectatorPos.y,
        1.8,
        120,
      );

      _spectatorFocus.set(
        THREE.MathUtils.clamp(
          this.freeRoamSpectatorPos.x - sinY * 14,
          this.livingWorld.mapBounds.minX,
          this.livingWorld.mapBounds.maxX,
        ),
        0,
        THREE.MathUtils.clamp(
          this.freeRoamSpectatorPos.z - cosY * 14,
          this.livingWorld.mapBounds.minZ,
          this.livingWorld.mapBounds.maxZ,
        ),
      );
      focusPos = _spectatorFocus;

      if (this.freeRoamTramRide) {
        const dx = this.freeRoamTramRide.targetX - this.freeRoamSpectatorPos.x;
        const targetTrackZ = TRAM_CORRIDOR_Z - 11;
        const dz = targetTrackZ - this.freeRoamSpectatorPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= TRAM_EXPRESS_PLAYER_SPEED * dt + 0.8) {
          this.freeRoamSpectatorPos.x = this.freeRoamTramRide.targetX;
          this.freeRoamSpectatorPos.z = targetTrackZ;
          const arrived = this.freeRoamTramRide.targetStationName;
          this.freeRoamTramRide = null;
          this.livingWorld.setExpressTramRidePose(false, 0, 0);
          this.emitPickupToast(`Tramvay durağına ulaşıldı: ${arrived}`, '#34d399');
          this.emitHud();
        } else {
          const step = TRAM_EXPRESS_PLAYER_SPEED * dt;
          this.freeRoamSpectatorPos.x += (dx / dist) * step;
          this.freeRoamSpectatorPos.z += (dz / dist) * step;
          this.freeRoamSpectatorPos.y = THREE.MathUtils.damp(this.freeRoamSpectatorPos.y, 7.5, 5, dt);
          this.livingWorld.setExpressTramRidePose(
            true,
            this.freeRoamSpectatorPos.x,
            this.freeRoamTramRide.trackZ,
          );
        }
      }

      this.freeRoamSummary = this.livingWorld.update(dt, focusPos);
      this.textures.seaWaterTex.offset.y -= dt * 0.08;
      this.textures.seaWaterBump.offset.y -= dt * 0.08;

      if (mode === 'landmark_showcase') {
        const shots =
          this.freeRoamSummary?.showcaseShots ?? this.livingWorld.showcaseShots;
        this.freeRoamShowcaseTimer += dt;
        if (this.freeRoamShowcaseTimer >= 6.5 && shots.length > 0) {
          this.freeRoamShowcaseTimer = 0;
          this.freeRoamShowcaseIdx = (this.freeRoamShowcaseIdx + 1) % shots.length;
        }
        const activeShot = shots[this.freeRoamShowcaseIdx % Math.max(1, shots.length)];
        if (activeShot) {
          _frCamGoal.copy(activeShot.camPos);
          _frLookGoal.copy(activeShot.lookAt);
        } else {
          _frCamGoal.copy(this.freeRoamSpectatorPos);
          _frLookGoal.set(0, 2, -25);
        }
        targetFov = BASE_FOV - 4;
      } else {
        const pitch = THREE.MathUtils.clamp(
          this.freeRoamSpectatorPitch - this.freeRoamTouchPitch * 0.4,
          -0.95,
          0.42,
        );
        const horiz = Math.cos(pitch) * 26;
        const vert = Math.sin(pitch) * 26;
        _frCamGoal.copy(this.freeRoamSpectatorPos);
        _frLookGoal.set(
          this.freeRoamSpectatorPos.x - sinY * horiz,
          this.freeRoamSpectatorPos.y + vert,
          this.freeRoamSpectatorPos.z - cosY * horiz,
        );
        targetFov = BASE_FOV + 4;
      }

      const camLambda = mode === 'landmark_showcase' ? 2.6 : 11;
      const lookLambda = mode === 'landmark_showcase' ? 2.8 : 13;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _frCamGoal.x, camLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _frCamGoal.y, camLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _frCamGoal.z, camLambda, dt);
      this.freeRoamCamLookTarget.x = THREE.MathUtils.damp(this.freeRoamCamLookTarget.x, _frLookGoal.x, lookLambda, dt);
      this.freeRoamCamLookTarget.y = THREE.MathUtils.damp(this.freeRoamCamLookTarget.y, _frLookGoal.y, lookLambda, dt);
      this.freeRoamCamLookTarget.z = THREE.MathUtils.damp(this.freeRoamCamLookTarget.z, _frLookGoal.z, lookLambda, dt);
    } else {
      // NPC Possession Control Mode
      const controlledNpc = this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
        : null;

      if (!controlledNpc) {
        this.releaseNpcControl();
        return;
      }

      if (this.activeDrivenCar) {
        const car = this.activeDrivenCar;
        const driveFwd =
          this.freeRoamKeys.forward || this.freeRoamDriveTouch.forward;
        const driveBack =
          this.freeRoamKeys.back || this.freeRoamDriveTouch.back;
        const driveLeft =
          this.freeRoamKeys.left || this.freeRoamDriveTouch.left;
        const driveRight =
          this.freeRoamKeys.right || this.freeRoamDriveTouch.right;
        const rawThrottle =
          (driveFwd ? 1 : 0) -
          (driveBack ? 1 : 0) +
          this.freeRoamJoystick.y +
          this.freeRoamTouchMove;
        const rawSteer =
          (driveRight ? 1 : 0) -
          (driveLeft ? 1 : 0) +
          this.freeRoamJoystick.x;
        const driveInput: FreeRoamVehicleDriveInput = {
          throttle: THREE.MathUtils.clamp(rawThrottle, -1, 1),
          steer: THREE.MathUtils.clamp(rawSteer, -1, 1),
          handbrake: this.freeRoamKeys.brake || this.freeRoamDriveTouch.brake,
          turbo: this.freeRoamKeys.sprint || this.freeRoamTouchSprint,
        };

        this.livingWorld.stepDrivenCar(car, driveInput, dt);
        controlledNpc.pos.copy(car.pos);
        this.freeRoamPos.copy(car.pos);
        this.freeRoamY = car.pos.y;
        this.freeRoamVy = 0;
        this.freeRoamGrounded = true;
        this.freeRoamYaw = car.yaw + Math.PI;
        controlledNpc.yaw = this.freeRoamYaw;
        controlledNpc.rig.root.visible = false;
        controlledNpc.shadow.visible = false;
        this.freeRoamNearbyTalkNpc = null;
        this.freeRoamNearbyDrivableCar = null;
        if (this.freeRoamDialogueSession) {
          this.stopNpcDialogue();
        }
        focusPos = car.pos;

        this.freeRoamSummary = this.livingWorld.update(dt, focusPos);
        this.textures.seaWaterTex.offset.y -= dt * 0.08;
        this.textures.seaWaterBump.offset.y -= dt * 0.08;

        const desiredBehindYaw = car.yaw + Math.PI;
        if (!hasTouchTurn && this.freeRoamPointers.size === 0) {
          let yawDiff =
            ((desiredBehindYaw - this.freeRoamFollowYaw + Math.PI) % (Math.PI * 2)) -
            Math.PI;
          if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          const alignRate = Math.abs(car.speed) > 0.6 ? 5.8 : 2.6;
          this.freeRoamFollowYaw += yawDiff * (1 - Math.exp(-alignRate * dt));
        }

        const speedRatio = Math.min(1, Math.abs(car.speed) / 32);
        if (mode === 'follow') {
          const sinY = Math.sin(this.freeRoamFollowYaw);
          const cosY = Math.cos(this.freeRoamFollowYaw);
          const camDist =
            Math.max(8.0, this.freeRoamFollowZoom) + speedRatio * 2.2;
          _frCamGoal.set(
            focusPos.x + sinY * camDist,
            3.55 + this.freeRoamTouchPitch * 0.85,
            focusPos.z + cosY * camDist,
          );
          _frLookGoal.set(
            focusPos.x - sinY * 5.2,
            1.45 + this.freeRoamTouchPitch * 0.25,
            focusPos.z - cosY * 5.2,
          );
          targetFov = BASE_FOV + 4 + speedRatio * 9;
        } else if (mode === 'cinematic_orbit') {
          if (this.freeRoamPointers.size === 0) {
            this.freeRoamCamOrbitAngle += dt * 0.34;
          }
          _frCamGoal.set(
            focusPos.x + Math.sin(this.freeRoamCamOrbitAngle) * 11.4,
            5.6 + Math.sin(this.freeRoamCamOrbitAngle * 0.7) * 0.6 + this.freeRoamTouchPitch,
            focusPos.z + Math.cos(this.freeRoamCamOrbitAngle) * 11.4,
          );
          _frLookGoal.set(focusPos.x, 1.35, focusPos.z);
          targetFov = BASE_FOV;
        } else if (mode === 'street_low') {
          const sinY = Math.sin(this.freeRoamFollowYaw);
          const cosY = Math.cos(this.freeRoamFollowYaw);
          _frCamGoal.set(
            focusPos.x + sinY * 6.8 + cosY * 1.4,
            1.85 + this.freeRoamTouchPitch * 0.5,
            focusPos.z + cosY * 6.8 - sinY * 1.4,
          );
          _frLookGoal.set(
            focusPos.x - sinY * 6.4,
            1.4 + this.freeRoamTouchPitch * 0.3,
            focusPos.z - cosY * 6.4,
          );
          targetFov = BASE_FOV + 6 + speedRatio * 8;
        } else if (mode === 'landmark_showcase') {
          const shots =
            this.freeRoamSummary?.showcaseShots ?? this.livingWorld.showcaseShots;
          this.freeRoamShowcaseTimer += dt;
          if (this.freeRoamShowcaseTimer >= 6.5 && shots.length > 0) {
            this.freeRoamShowcaseTimer = 0;
            this.freeRoamShowcaseIdx = (this.freeRoamShowcaseIdx + 1) % shots.length;
          }
          const activeShot = shots[this.freeRoamShowcaseIdx % Math.max(1, shots.length)];
          if (activeShot) {
            _frCamGoal.copy(activeShot.camPos);
            _frLookGoal.copy(activeShot.lookAt);
          }
          targetFov = BASE_FOV - 4;
        } else {
          // photo_fpv: Windshield driver perspective
          const fx = Math.sin(car.yaw);
          const fz = Math.cos(car.yaw);
          _frCamGoal.set(focusPos.x + fx * 0.35, focusPos.y + 1.42, focusPos.z + fz * 0.35);
          _frLookGoal.set(
            focusPos.x + fx * 16,
            focusPos.y + 1.35 + this.freeRoamTouchPitch * 2.0,
            focusPos.z + fz * 16,
          );
          targetFov = BASE_FOV + 3 + speedRatio * 6;
        }

        const camLambda =
          mode === 'photo_fpv' ? 18 : mode === 'landmark_showcase' ? 2.6 : 10.5;
        const lookLambda =
          mode === 'photo_fpv' ? 18 : mode === 'landmark_showcase' ? 2.8 : 13.0;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _frCamGoal.x, camLambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _frCamGoal.y, camLambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _frCamGoal.z, camLambda, dt);
        this.freeRoamCamLookTarget.x = THREE.MathUtils.damp(this.freeRoamCamLookTarget.x, _frLookGoal.x, lookLambda, dt);
        this.freeRoamCamLookTarget.y = THREE.MathUtils.damp(this.freeRoamCamLookTarget.y, _frLookGoal.y, lookLambda, dt);
        this.freeRoamCamLookTarget.z = THREE.MathUtils.damp(this.freeRoamCamLookTarget.z, _frLookGoal.z, lookLambda, dt);
      } else {
        if (this.freeRoamTramRide) {
          const dx = this.freeRoamTramRide.targetX - controlledNpc.pos.x;
          const rideZ = this.freeRoamTramRide.trackZ;
          const dz = rideZ - controlledNpc.pos.z;
          const dist = Math.hypot(dx, dz);
          if (Math.abs(dx) <= TRAM_EXPRESS_PLAYER_SPEED * dt + 0.65) {
            controlledNpc.pos.x = this.freeRoamTramRide.targetX;
            controlledNpc.pos.z = this.freeRoamTramRide.targetZ;
            this.freeRoamY = 0;
            this.freeRoamVy = 0;
            this.freeRoamGrounded = true;
            const arrived = this.freeRoamTramRide.targetStationName;
            this.freeRoamTramRide = null;
            this.livingWorld.setExpressTramRidePose(false, 0, 0);
            this.emitPickupToast(`Tramvay durağına varıldı: ${arrived}`, '#34d399');
            this.emitHud();
          } else {
            const step = TRAM_EXPRESS_PLAYER_SPEED * dt;
            controlledNpc.pos.x += (dx / Math.max(0.01, dist)) * step;
            controlledNpc.pos.z += (dz / Math.max(0.01, dist)) * step;
            this.freeRoamY = 0.58;
            this.freeRoamGrounded = true;
            this.freeRoamYaw = dx >= 0 ? -Math.PI / 2 : Math.PI / 2;
            this.freeRoamWalkPhase += dt * 1.4;
            this.livingWorld.setExpressTramRidePose(
              true,
              controlledNpc.pos.x,
              this.freeRoamTramRide.trackZ,
            );
          }
        } else if (isMoving) {
          this.camera.getWorldDirection(_frForward);
          _frForward.y = 0;
          if (_frForward.lengthSq() < 1e-5) {
            _frForward.set(0, 0, -1);
          } else {
            _frForward.normalize();
          }
          _frRight.set(-_frForward.z, 0, _frForward.x);

          _frMoveDir
            .set(0, 0, 0)
            .addScaledVector(_frForward, inputForward)
            .addScaledVector(_frRight, inputRight);
          const len = _frMoveDir.length();
          if (len > 1) _frMoveDir.divideScalar(len);

          const moveSpeed = isSprinting ? FREE_ROAM_SPRINT_SPEED : FREE_ROAM_WALK_SPEED;
          const clampedScale = Math.min(1, len);
          controlledNpc.pos.x += _frMoveDir.x * moveSpeed * clampedScale * dt;
          controlledNpc.pos.z += _frMoveDir.z * moveSpeed * clampedScale * dt;
          this.livingWorld.resolvePlayerCollision(
            controlledNpc.pos,
            0.55,
            controlledNpc.id,
          );

          const targetYaw = Math.atan2(-_frMoveDir.x, -_frMoveDir.z);
          let diff = ((targetYaw - this.freeRoamYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          this.freeRoamYaw += diff * (1 - Math.exp(-18 * dt));

          this.freeRoamWalkPhase += dt * moveSpeed * Math.max(0.45, clampedScale) * 1.45;
        } else if (hasTouchTurn) {
          this.freeRoamWalkPhase += dt * 4.5;
        } else {
          this.freeRoamWalkPhase += dt * 1.8;
        }

        const groundY = this.livingWorld.getGroundSurfaceY(
          controlledNpc.pos.x,
          controlledNpc.pos.z,
        );
        if (!this.freeRoamGrounded && !this.freeRoamTramRide) {
          this.freeRoamVy -= 30 * dt;
          this.freeRoamY += this.freeRoamVy * dt;
          if (this.freeRoamY <= groundY) {
            this.freeRoamY = groundY;
            this.freeRoamVy = 0;
            this.freeRoamGrounded = true;
            this.spawnBurst(controlledNpc.pos.x, groundY + 0.1, controlledNpc.pos.z, 5, 0xe7d3b5, 2.2);
          }
        } else if (!this.freeRoamTramRide) {
          this.freeRoamY = groundY;
        }

        controlledNpc.pos.y = this.freeRoamY;
        controlledNpc.yaw = this.freeRoamYaw;
        controlledNpc.walkPhase = this.freeRoamWalkPhase;
        this.freeRoamPos.copy(controlledNpc.pos);
        focusPos = controlledNpc.pos;

        const hideForFpv = mode === 'photo_fpv';
        controlledNpc.rig.visual.visible = !hideForFpv;
        controlledNpc.shadow.visible = !hideForFpv;

        this.updateFreeRoamDialogue(dt, controlledNpc.pos, controlledNpc.id, isMoving);
        this.freeRoamNearbyDrivableCar = this.freeRoamTramRide
          ? null
          : this.livingWorld.getNearestDrivableCar(controlledNpc.pos, 5.4);

        this.livingWorld.applyControlledNpcPose(
          controlledNpc,
          dt,
          isMoving || Math.abs(touchTurn) > 0.22,
          isSprinting,
          this.freeRoamGrounded,
        );

        this.freeRoamSummary = this.livingWorld.update(dt, focusPos);
        this.textures.seaWaterTex.offset.y -= dt * 0.08;
        this.textures.seaWaterBump.offset.y -= dt * 0.08;

        if (mode === 'follow') {
          if (this.freeRoamTramRide) {
            const dirSign = this.freeRoamTramRide.targetX >= focusPos.x ? 1 : -1;
            _frCamGoal.set(
              focusPos.x - dirSign * 6.8,
              5.4,
              this.freeRoamTramRide.trackZ + 13.4,
            );
            _frLookGoal.set(
              focusPos.x + dirSign * 2.8,
              1.9,
              this.freeRoamTramRide.trackZ,
            );
            targetFov = BASE_FOV + 6;
          } else {
            if (isMoving && !hasTouchTurn && inputForward >= -0.25) {
              let yawDiff =
                ((this.freeRoamYaw - this.freeRoamFollowYaw + Math.PI) % (Math.PI * 2)) -
                Math.PI;
              if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
              this.freeRoamFollowYaw += yawDiff * (1 - Math.exp(-4.2 * dt));
            }
            const sinY = Math.sin(this.freeRoamFollowYaw);
            const cosY = Math.cos(this.freeRoamFollowYaw);
            const camDist = this.freeRoamFollowZoom + (isMoving ? 0.55 : 0);
            _frCamGoal.set(
              focusPos.x + sinY * camDist + cosY * FREE_ROAM_FOLLOW_SIDE,
              FREE_ROAM_FOLLOW_HEIGHT + this.freeRoamY * 0.45 + this.freeRoamTouchPitch * 0.85,
              focusPos.z + cosY * camDist - sinY * FREE_ROAM_FOLLOW_SIDE,
            );
            _frLookGoal.set(
              focusPos.x - sinY * FREE_ROAM_LOOK_AHEAD,
              FREE_ROAM_LOOK_Y + this.freeRoamY * 0.4 + this.freeRoamTouchPitch * 0.28,
              focusPos.z - cosY * FREE_ROAM_LOOK_AHEAD,
            );
            targetFov = BASE_FOV + 4;
          }
        } else if (mode === 'cinematic_orbit') {
          if (this.freeRoamPointers.size === 0) {
            this.freeRoamCamOrbitAngle += dt * 0.34;
          }
          _frCamGoal.set(
            focusPos.x + Math.sin(this.freeRoamCamOrbitAngle) * 10.2,
            5.5 + Math.sin(this.freeRoamCamOrbitAngle * 0.7) * 0.6 + this.freeRoamTouchPitch,
            focusPos.z + Math.cos(this.freeRoamCamOrbitAngle) * 10.2,
          );
          _frLookGoal.set(focusPos.x, 1.45 + this.freeRoamY * 0.3, focusPos.z);
          targetFov = BASE_FOV - 2;
        } else if (mode === 'street_low') {
          const sinY = Math.sin(this.freeRoamFollowYaw);
          const cosY = Math.cos(this.freeRoamFollowYaw);
          _frCamGoal.set(
            focusPos.x + sinY * 6.2 + cosY * 2.0,
            1.65 + this.freeRoamY * 0.3 + this.freeRoamTouchPitch * 0.5,
            focusPos.z + cosY * 6.2 - sinY * 2.0,
          );
          _frLookGoal.set(
            focusPos.x - sinY * 5.4,
            1.85 + this.freeRoamY * 0.35 + this.freeRoamTouchPitch * 0.35,
            focusPos.z - cosY * 5.4,
          );
          targetFov = BASE_FOV + 5;
        } else if (mode === 'landmark_showcase') {
          const shots =
            this.freeRoamSummary?.showcaseShots ?? this.livingWorld.showcaseShots;
          this.freeRoamShowcaseTimer += dt;
          if (this.freeRoamShowcaseTimer >= 6.5 && shots.length > 0) {
            this.freeRoamShowcaseTimer = 0;
            this.freeRoamShowcaseIdx = (this.freeRoamShowcaseIdx + 1) % shots.length;
          }
          const activeShot = shots[this.freeRoamShowcaseIdx % Math.max(1, shots.length)];
          if (activeShot) {
            _frCamGoal.copy(activeShot.camPos);
            _frLookGoal.copy(activeShot.lookAt);
          } else {
            _frCamGoal.set(0, 5.5, 16);
            _frLookGoal.set(0, 2, -25);
          }
          targetFov = BASE_FOV - 4;
        } else {
          const sinY = Math.sin(this.freeRoamFollowYaw);
          const cosY = Math.cos(this.freeRoamFollowYaw);
          _frCamGoal.set(focusPos.x, 1.64 + this.freeRoamY, focusPos.z);
          const nearby = this.livingWorld.getNearestLandmark(focusPos);
          const userDriving =
            isMoving || hasTouchTurn || this.freeRoamPointers.size > 0;
          if (nearby && !userDriving) {
            _frLookGoal.copy(nearby.photoLookAt);
          } else {
            _frLookGoal.set(
              focusPos.x - sinY * 14,
              1.7 + this.freeRoamY + this.freeRoamTouchPitch * 2.2,
              focusPos.z - cosY * 14,
            );
          }
          targetFov = BASE_FOV - 7;
        }

        const camLambda =
          mode === 'photo_fpv' ? 16 : mode === 'landmark_showcase' ? 2.6 : 10.5;
        const lookLambda =
          mode === 'photo_fpv' ? 16 : mode === 'landmark_showcase' ? 2.8 : 12.0;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _frCamGoal.x, camLambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _frCamGoal.y, camLambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _frCamGoal.z, camLambda, dt);
        this.freeRoamCamLookTarget.x = THREE.MathUtils.damp(this.freeRoamCamLookTarget.x, _frLookGoal.x, lookLambda, dt);
        this.freeRoamCamLookTarget.y = THREE.MathUtils.damp(this.freeRoamCamLookTarget.y, _frLookGoal.y, lookLambda, dt);
        this.freeRoamCamLookTarget.z = THREE.MathUtils.damp(this.freeRoamCamLookTarget.z, _frLookGoal.z, lookLambda, dt);
      }
    }

    const prevFov = this.camera.fov;
    const nextFov = THREE.MathUtils.damp(prevFov, targetFov, 7.5, dt);
    if (Math.abs(nextFov - prevFov) > 0.005) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.freeRoamCamLookTarget);

    // Keep sky dome, atmospheric snow/rain, and sun shadow box centered on active 2 KM viewport
    this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    if (this.snowPoints) {
      this.snowPoints.position.set(
        this.camera.position.x,
        0,
        this.camera.position.z + 36,
      );
    }
    if (this.rainPoints) {
      this.rainPoints.position.set(
        this.camera.position.x,
        0,
        this.camera.position.z + 24,
      );
    }
    this.dirLight.target.position.set(focusPos.x, 0, focusPos.z);
    this.dirLight.position.set(focusPos.x + 28, 42, focusPos.z + 24);

    this.hudSyncTimer += dt;
    const hudInterval = this.activeDrivenCar ? 0.08 : 0.18;
    if (this.hudSyncTimer >= hudInterval) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlaying(dt: number): void {
    if (this.playMode === 'free_roam') {
      this.updateFreeRoamPlaying(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    if (this.isDying) {
      this.dyingTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.4);
      this.activeRig.visual.rotation.x = THREE.MathUtils.damp(
        this.activeRig.visual.rotation.x,
        -1.25,
        10,
        dt,
      );
      this.syncPoliceTransform(dt);
      this.updateCamera(dt);
      if (this.dyingTimer <= 0) {
        this.finishGameOver();
      }
      return;
    }

    const char = getCharacterConfig(this.characterId);

    // 1. Speed & Speed Boost Pad & Stumble Recovery & Distance & Score
    if (this.speedBoostTimer > 0) {
      this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    }
    if (this.stumbleSlowTimer > 0) {
      this.stumbleSlowTimer = Math.max(0, this.stumbleSlowTimer - dt);
    }
    if (this.stumbleWobbleTimer > 0) {
      this.stumbleWobbleTimer = Math.max(0, this.stumbleWobbleTimer - dt);
    }
    if (this.stumbleGraceCooldown > 0) {
      this.stumbleGraceCooldown = Math.max(0, this.stumbleGraceCooldown - dt);
    }
    if (this.passiveImmunityTimer > 0) {
      this.passiveImmunityTimer = Math.max(0, this.passiveImmunityTimer - dt);
    }

    this.skateboardState = stepSkateboardState(this.skateboardState, dt);
    const isSkateActive = this.skateboardState.activeTimer > 0;
    const boardCfg = getEquippedSkateboardConfig(this.marketState.equippedSkateboard);
    const specialMods = getActiveSpecialModifiers(this.marketState);

    const passiveSpeed = char.passiveSpeedBonus ?? 0;
    const baseSpeed = computeRunSpeed(this.distance) + passiveSpeed;
    let targetSpeed = baseSpeed;
    if (this.speedBoostTimer > 0) {
      targetSpeed += 10.5;
    } else if (isSkateActive) {
      targetSpeed += 5.5 + boardCfg.speedBonus;
    }
    if (this.stumbleSlowTimer > 0) {
      targetSpeed *= 0.78;
    }
    this.currentSpeed = THREE.MathUtils.damp(
      this.currentSpeed,
      targetSpeed,
      8,
      dt,
    );
    const travel = this.currentSpeed * dt;
    this.distance += travel;

    const isNarActive = this.powerTimers.nar_elixir > 0;
    const effectiveMult = getEffectiveScoreMultiplier(
      this.multiplier,
      isNarActive,
    );
    this.score += travel * 2.5 * effectiveMult;

    // Step Police & Dog Chase state
    this.chaseState = stepChaseState(this.chaseState, dt, {
      speedBoostActive: this.speedBoostTimer > 0,
      donerActive: this.powerTimers.doner > 0,
      passiveSpeedActive: passiveSpeed > 0,
    });
    if (this.chaseState.gapMeters < 4.5) {
      this.chaseStepTimer -= dt;
      if (this.chaseStepTimer <= 0) {
        this.chaseStepTimer = 0.24;
        this.sound.playChaseStep();
      }
    }

    // 2. Power-Up Countdowns
    for (let i = 0; i < POWERUP_KINDS.length; i++) {
      const k = POWERUP_KINDS[i];
      if (this.powerTimers[k] > 0) {
        this.powerTimers[k] = Math.max(0, this.powerTimers[k] - dt);
      }
    }

    // 3. Transient UI Timers
    if (this.nearMissTimer > 0) {
      this.nearMissTimer -= dt;
      if (this.nearMissTimer <= 0) {
        this.activeNearMiss = null;
      }
    }
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer -= dt;
      if (this.pickupToastTimer <= 0) {
        this.activePickupToast = null;
      }
    }
    if (this.culturalCardTimer > 0) {
      this.culturalCardTimer -= dt;
      if (this.culturalCardTimer <= 0) {
        this.activeCulturalCard = null;
      }
    }
    if (this.monumentCardTimer > 0) {
      this.monumentCardTimer -= dt;
      if (this.monumentCardTimer <= 0) {
        this.activeMonumentCard = null;
      }
    }
    if (this.zoneBadgeTimer > 0) {
      this.zoneBadgeTimer -= dt;
      if (this.zoneBadgeTimer <= 0) {
        this.activeZoneBadge = null;
      }
    }
    if (this.distance >= this.nextZoneDistance) {
      this.nextZoneDistance += SCENE_ZONE_SEGMENT_METERS;
      const nextZone = getNextSceneZone(this.activeZoneId, this.playMode);
      if (nextZone !== this.activeZoneId) {
        this.applySceneZone(nextZone, false, true);
      }
    }
    const nextCard = getNextCulturalMilestone(
      this.distance,
      this.shownMilestones,
    );
    if (nextCard) {
      this.shownMilestones.add(nextCard.id);
      this.activeCulturalCard = nextCard;
      this.culturalCardTimer = 3.2;
    }

    // 4. Scroll Setpieces (Overpass, Underpass Tunnel, Stone River Bridge) first so floor height is current
    this.nextSetpieceZ += travel;
    this.spawnNextSetpieceIfNeeded();

    this.activeOverpassesBuf.length = 0;
    for (const ov of this.overpassPool) {
      if (!ov.active) continue;
      ov.z += travel;
      ov.mesh.position.z = ov.z;
      if (ov.z > 48) {
        ov.active = false;
        ov.mesh.visible = false;
        this.decorClearanceDirty = true;
      } else {
        this.activeOverpassesBuf.push(ov);
      }
    }

    let insideTunnel = false;
    for (const tun of this.underpassPool) {
      if (!tun.active) continue;
      tun.z += travel;
      tun.mesh.position.z = tun.z;
      if (Math.abs(tun.z) < 12.2) {
        insideTunnel = true;
      }
      if (tun.z > 48) {
        tun.active = false;
        tun.mesh.visible = false;
        this.decorClearanceDirty = true;
      }
    }
    this.insideTunnel = insideTunnel;

    this.activeBridgesBuf.length = 0;
    for (const br of this.bridgePool) {
      if (!br.active) continue;
      br.z += travel;
      br.mesh.position.z = br.z;
      if (br.z > 48) {
        br.active = false;
        br.mesh.visible = false;
        this.decorClearanceDirty = true;
      } else {
        this.activeBridgesBuf.push(br);
      }
    }

    // 5. Player Lane, Surface & Wall Bounds (Overpasses + Ramps + Bridges), Jump Gravity & Flip
    const targetX = LANE_X_POSITIONS[this.targetLane];
    const laneLambda =
      14 * char.laneSwitchSpeedMultiplier * (isSkateActive ? 1.25 : 1);
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, laneLambda, dt);
    const wobbleOffset =
      this.stumbleWobbleTimer > 0
        ? Math.sin(this.stumbleWobbleTimer * 28) * 0.24
        : 0;
    const desiredTilt = THREE.MathUtils.clamp(
      (this.playerX - targetX) * 0.16 + wobbleOffset,
      -0.38,
      0.38,
    );
    this.playerTilt = THREE.MathUtils.damp(
      this.playerTilt,
      desiredTilt,
      14,
      dt,
    );

    const wallRes = resolveSurfaceAndWallBounds({
      playerX: this.playerX,
      playerY: this.playerY,
      playerVy: this.playerVy,
      playerHeight: this.slideTimer > 0 && this.isGrounded ? 0.68 : 1.72,
      targetLane: this.targetLane,
      overpasses: this.activeOverpassesBuf,
      bridges: this.activeBridgesBuf,
    });
    this.playerX = wallRes.playerX;
    this.playerY = wallRes.playerY;
    this.playerVy = wallRes.playerVy;
    this.targetLane = wallRes.targetLane;
    const floorY = wallRes.floorY;
    this.currentFloorY = floorY;

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.isGrounded) {
        this.performJumpNow();
      }
    }

    if (this.isGrounded) {
      if (this.playerY > floorY + 0.14) {
        // Stepped off the end of an overpass deck — glide smoothly down with gravity
        this.isGrounded = false;
        this.playerVy = Math.min(0, this.playerVy);
      } else {
        this.playerY = floorY;
      }
    }

    if (!this.isGrounded) {
      this.playerVy -= GRAVITY_ACCEL * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY && this.playerVy <= 0) {
        this.playerY = floorY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.trampolineFlipTimer = 0;
        this.squashX = 1.24;
        this.squashY = 0.76;
        this.spawnBurst(this.playerX, floorY + 0.1, 0, 5, 0xe7d3b5, 2.4);
      }
    }

    if (this.trampolineFlipTimer > 0) {
      this.trampolineFlipTimer = Math.max(0, this.trampolineFlipTimer - dt);
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    // 6. Character Running Gait, Police & Dog Chase Transform, Dust & Sparks
    this.runPhase += travel * 0.72;
    const stepSign = Math.sin(this.runPhase) >= 0 ? 1 : -1;
    if (
      this.isGrounded &&
      this.slideTimer <= 0 &&
      !isSkateActive &&
      stepSign !== this.prevStepSign
    ) {
      this.prevStepSign = stepSign;
      this.spawnBurst(
        this.playerX + stepSign * 0.14,
        this.currentFloorY + 0.08,
        0.12,
        2,
        0xd6bfa3,
        1.5,
      );
    }

    if (this.isGrounded && isSkateActive && this.slideTimer <= 0) {
      this.skateTrailCooldown -= dt;
      if (this.skateTrailCooldown <= 0) {
        this.skateTrailCooldown = 0.045;
        this.spawnBurst(
          this.playerX + (Math.random() - 0.5) * 0.16,
          this.currentFloorY + 0.07,
          0.36,
          1,
          Math.random() < 0.5
            ? boardCfg.sparkPrimaryHex
            : boardCfg.sparkSecondaryHex,
          1.7,
        );
      }
    }

    if (this.isGrounded && this.slideTimer > 0) {
      this.slideParticleCooldown -= dt;
      if (this.slideParticleCooldown <= 0) {
        this.slideParticleCooldown = 0.032;
        this.spawnBurst(this.playerX, this.currentFloorY + 0.1, 0.45, 2, 0xe0f2fe, 2.3);
        this.spawnBurst(this.playerX, this.currentFloorY + 0.08, 0.35, 1, 0xffffff, 1.8);
      }
    }

    this.syncCharacterTransform(this.playerTilt, dt);
    this.syncPoliceTransform(dt);

    if (char.hasSpeedTrail || this.speedBoostTimer > 0) {
      this.trailCooldown -= dt;
      if (this.trailCooldown <= 0) {
        this.trailCooldown = 0.04;
        const trailColor =
          this.speedBoostTimer > 0
            ? 0x38bdf8
            : Math.random() < 0.5
              ? 0xe0f2fe
              : 0xfef08a;
        this.spawnBurst(
          this.playerX,
          this.playerY + 0.7,
          0.35,
          1,
          trailColor,
          1.6,
        );
      }
    }

    // 7. Scroll Track Chunks, Sea & Roadside Monuments
    this.textures.seaWaterTex.offset.y -= dt * 0.25;
    this.textures.seaWaterBump.offset.y -= dt * 0.25;
    for (const chunk of this.chunks) {
      chunk.z += travel;
      if (chunk.z > 72) {
        chunk.z -= CHUNK_COUNT * CHUNK_LENGTH;
        this.applyZoneDecorToChunk(chunk, this.activeZoneConfig);
        this.decorClearanceDirty = true;
      }
      chunk.group.position.z = chunk.z;
    }
    for (const npc of this.antakyaSidewalkNpcs) {
      npc.z += travel + npc.dirZ * npc.speed * dt;
      if (npc.z > 18) npc.z -= 150;
      if (npc.z < -150) npc.z += 150;
      npc.group.position.z = npc.z;
      npc.ctrl.update(dt, 'walk', 0.95);
    }

    if (this.titleWelcomeArchActive) {
      this.titleWelcomeArchZ += travel;
      this.titleWelcomeArch.group.position.z = this.titleWelcomeArchZ;
      if (this.titleWelcomeArchZ > 56) {
        this.titleWelcomeArchActive = false;
        this.titleWelcomeArch.group.visible = false;
      }
    }

    this.nextMonumentZ += travel;
    this.nextArchZ += travel;
    this.spawnNextMonumentIfNeeded();

    for (const mon of this.monumentPool) {
      if (!mon.active) continue;
      mon.z += travel;
      mon.mesh.position.z = mon.z;

      if (!mon.cardShown && mon.z >= -16 && mon.z <= 4) {
        mon.cardShown = true;
        this.activeMonumentCard = MONUMENT_META[mon.kind];
        this.monumentCardTimer = 3.0;
      }

      if (mon.z > 56) {
        mon.active = false;
        mon.mesh.visible = false;
        this.decorClearanceDirty = true;
      }
    }

    for (const arch of this.archPool) {
      if (!arch.active) continue;
      arch.z += travel;
      arch.mesh.position.z = arch.z;

      if (!arch.cardShown && arch.z >= -14 && arch.z <= 4) {
        arch.cardShown = true;
        this.activeMonumentCard = MONUMENT_META.uzun_carsi;
        this.monumentCardTimer = 2.8;
      }

      if (arch.z > 56) {
        arch.active = false;
        arch.mesh.visible = false;
        this.decorClearanceDirty = true;
      }
    }
    if (this.decorClearanceDirty) {
      this.decorClearanceDirty = false;
      this.syncLeftTreeArchClearance();
    }

    // 8. Spawn New Patterns Ahead
    this.nextSpawnZ += travel;
    while (this.nextSpawnZ > -130) {
      this.spawnPattern();
    }

    // 9. Speed Boost Pads & Trampolines
    for (const pad of this.speedPadPool) {
      if (!pad.active) continue;
      pad.z += travel;
      pad.mesh.position.z = pad.z;
      if (pad.z > 12) {
        pad.active = false;
        pad.mesh.visible = false;
        continue;
      }
      if (!pad.triggered && this.playerY < 0.7) {
        const dx = Math.abs(LANE_X_POSITIONS[pad.lane] - this.playerX);
        const dz = Math.abs(pad.z);
        if (dx < 1.0 && dz < 2.2) {
          pad.triggered = true;
          this.speedBoostTimer = 2.4;
          const speedPts = 40 * effectiveMult;
          this.score += speedPts;
          this.sound.playPowerUp();
          this.emitPickupToast(`+Hız Artışı! +${speedPts}`, '#38bdf8');
          this.spawnBurst(this.playerX, 0.3, 0, 10, 0x38bdf8, 5.0);
        }
      }
    }

    for (const tramp of this.trampolinePool) {
      if (!tramp.active) continue;
      tramp.z += travel;
      tramp.rig.group.position.z = tramp.z;

      if (tramp.bounceAnim > 0) {
        tramp.bounceAnim = Math.max(0, tramp.bounceAnim - dt * 4.5);
        const springPhase = Math.sin(tramp.bounceAnim * Math.PI * 3);
        tramp.rig.pad.position.y = 0.36 + springPhase * 0.14 * tramp.bounceAnim;
        tramp.rig.pad.scale.set(
          0.96 + 0.14 * tramp.bounceAnim,
          0.12 - 0.04 * springPhase * tramp.bounceAnim,
          0.96 + 0.14 * tramp.bounceAnim,
        );
      }

      if (tramp.z > 12) {
        tramp.active = false;
        tramp.rig.group.visible = false;
        continue;
      }

      if (!tramp.triggered && this.playerY < 1.4) {
        const dx = Math.abs(LANE_X_POSITIONS[tramp.lane] - this.playerX);
        const dz = Math.abs(tramp.z);
        if (dx < 1.15 && dz < 1.45) {
          tramp.triggered = true;
          tramp.bounceAnim = 1.0;
          this.playerVy = computeTrampolineJumpVelocity(char.jumpForceMultiplier);
          this.isGrounded = false;
          this.slideTimer = 0;
          this.jumpBufferTimer = 0;
          this.trampolineFlipTimer = 1.05;
          this.squashX = 0.78;
          this.squashY = 1.28;
          const trampPts = 60 * effectiveMult;
          this.score += trampPts;
          this.sound.playTrampolineBounce();
          this.emitPickupToast(`Süper Zıplama! +${trampPts}`, '#22d3ee');
          this.spawnBurst(this.playerX, 0.45, 0, 14, 0x22d3ee, 6.2);
        }
      }
    }

    // 10. Update Obstacles + Collision + Stumble / Police Catch + Near-Miss
    const isSliding = this.slideTimer > 0 && this.isGrounded;
    const isDonerActive = this.powerTimers.doner > 0;
    const playerCollider = {
      x: this.playerX,
      y: this.playerY,
      z: 0,
      halfWidth: 0.34,
      height: isSliding ? 0.68 : 1.72,
      halfDepth: 0.34,
    };

    for (const obs of this.obstaclePool) {
      if (!obs.active) continue;

      if (obs.smashed) {
        obs.mesh.position.x += obs.smashVx * dt;
        obs.mesh.position.y += obs.smashVy * dt;
        obs.mesh.position.z += obs.smashVz * dt;
        obs.smashVy -= 28 * dt;
        obs.mesh.rotation.x += obs.smashRot * dt;
        obs.mesh.rotation.z += obs.smashRot * 0.7 * dt;
        if (obs.mesh.position.y < -4 || obs.mesh.position.z > 18) {
          obs.active = false;
          obs.mesh.visible = false;
        }
        continue;
      }

      if (obs.speedOffset > 0) {
        // Prevent moving dolmuş from driving through overpasses, underpasses, bridges, or finish arch
        let shouldBrake = false;
        for (const ov of this.overpassPool) {
          if (ov.active && obs.z >= ov.z - 22 && obs.z <= ov.z - 6) {
            shouldBrake = true;
            break;
          }
        }
        if (!shouldBrake) {
          for (const tun of this.underpassPool) {
            if (tun.active && obs.z >= tun.z - 24 && obs.z <= tun.z - 10) {
              shouldBrake = true;
              break;
            }
          }
        }
        if (!shouldBrake) {
          for (const br of this.bridgePool) {
            if (br.active && obs.z >= br.z - 23 && obs.z <= br.z - 9) {
              shouldBrake = true;
              break;
            }
          }
        }
        if (shouldBrake) {
          obs.speedOffset = 0;
        }
      }

      obs.z += travel + obs.speedOffset * dt;
      obs.mesh.position.z = obs.z;
      if (obs.speedOffset > 0 && Array.isArray(obs.mesh.userData.dolmusWheels)) {
        for (const w of obs.mesh.userData.dolmusWheels as THREE.Object3D[]) {
          w.rotation.x += obs.speedOffset * dt * 2.2;
        }
      }

      if (obs.z > 14) {
        obs.active = false;
        obs.mesh.visible = false;
        continue;
      }

      const rawBox = getObstacleBoundingBox(obs.kind, obs.lane, obs.z);
      const box =
        obs.baseY > 0
          ? {
              ...rawBox,
              minY: rawBox.minY + obs.baseY,
              maxY: rawBox.maxY + obs.baseY,
            }
          : rawBox;
      const outcome = evaluateObstacleInteraction(playerCollider, box);

      if (outcome === 'hit') {
        if (isDonerActive || this.passiveImmunityTimer > 0) {
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 7 + (Math.random() - 0.5) * 8;
          obs.smashVy = 14;
          obs.smashVz = -24;
          obs.smashRot = 8;
          this.score += (isDonerActive ? 100 : 50) * effectiveMult;
          this.trauma = Math.min(1, this.trauma + 0.28);
          this.hitstopTimer = 0.025;
          this.sound.playSmash();
          this.spawnBurst(
            box.x,
            1.0,
            obs.z,
            16,
            isDonerActive ? 0xf97316 : 0x38bdf8,
            7.5,
          );
        } else if (
          this.skateboardState.graceTimer > 0 ||
          this.stumbleGraceCooldown > 0
        ) {
          continue;
        } else if (this.skateboardState.activeTimer > 0) {
          // Skateboard Shield Sacrifice: breaks skateboard cleanly and protects runner!
          const { nextState: skateNext } = consumeSkateboardOnHit(
            this.skateboardState,
          );
          this.skateboardState = skateNext;
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 6 + (Math.random() - 0.5) * 6;
          obs.smashVy = 11;
          obs.smashVz = -20;
          obs.smashRot = 6.5;
          this.trauma = Math.min(1, this.trauma + 0.62);
          this.hitstopTimer = 0.045;
          this.sound.playSkateboardBreak();
          this.spawnBurst(this.playerX, this.playerY + 0.45, 0, 18, boardCfg.sparkPrimaryHex, 6.8);
          this.spawnBurst(this.playerX, this.playerY + 0.35, 0, 12, boardCfg.sparkSecondaryHex, 5.8);
          this.emitPickupToast('Kaykay Kırıldı! Korundun!', '#c084fc');
        } else if (this.starterShieldActive) {
          this.starterShieldActive = false;
          this.stumbleGraceCooldown = 1.25;
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 6 + (Math.random() - 0.5) * 6;
          obs.smashVy = 11.5;
          obs.smashVz = -20;
          obs.smashRot = 6.5;
          this.trauma = Math.min(1, this.trauma + 0.55);
          this.hitstopTimer = 0.045;
          this.sound.playSkateboardBreak();
          this.spawnBurst(this.playerX, this.playerY + 0.85, 0, 20, 0x22d3ee, 6.8);
          this.emitPickupToast('Koruma Kalkanı Seni Kurtardı!', '#22d3ee');
        } else {
          const severity = classifyHitSeverity(playerCollider, box);
          const { nextState, caught } = resolveChaseOnCollision(
            this.chaseState,
            severity,
          );
          this.chaseState = nextState;

          if (caught) {
            this.caughtByPolice = true;
            this.trauma = 1.0;
            this.hitstopTimer = 0.065;
            this.isDying = true;
            this.dyingTimer = 0.55;
            this.sound.stopRunMusic(0.45);
            this.sound.playCrash();
            this.sound.playPoliceWhistle();
            this.sound.playDogBark();
            this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 22, 0xef4444, 8.0);
            break;
          } else {
            obs.nearMissAwarded = true;
            this.stumbleGraceCooldown = 0.55;
            this.stumbleWobbleTimer = 0.55;
            this.stumbleSlowTimer = 1.25;
            this.trauma = Math.min(1, this.trauma + 0.45);
            this.hitstopTimer = 0.035;
            this.sound.playCrash();
            this.sound.playPoliceWhistle();
            this.sound.playDogBark();
            this.emitPickupToast('Tökezledin! Zabıta Dibinde!', '#f87171');
            this.spawnBurst(this.playerX, this.playerY + 0.6, 0, 12, 0xfbbf24, 5.2);
          }
        }
      } else if (outcome === 'near_miss' && !obs.nearMissAwarded) {
        obs.nearMissAwarded = true;
        this.runNearMissCount++;
        const pts = computeNearMissPoints(char);
        this.score += pts * effectiveMult;
        this.nearMissSeq++;
        this.activeNearMiss = {
          id: this.nearMissSeq,
          points: pts * effectiveMult,
          label: `Kıl Payı! +${pts * effectiveMult}`,
        };
        this.nearMissTimer = 1.1;
        this.sound.playNearMiss();
      }
    }

    // 10. Update Coins + Magnet Pull (kunefe_magnet or Hakan always-on magnet)
    const magnetActive =
      this.powerTimers.kunefe_magnet > 0 || Boolean(char.hasAlwaysMagnet);
    const magnetRange =
      9.5 * char.magnetRadiusMultiplier * specialMods.magnetRangeMultiplier;
    const magnetRangeSq = magnetRange * magnetRange;

    for (const coin of this.coinPool) {
      if (!coin.active) continue;
      coin.z += travel;

      if (magnetActive) {
        const dx = this.playerX - coin.x;
        const dy = this.playerY + 0.9 - coin.y;
        const dz = 0 - coin.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < magnetRangeSq) {
          coin.magnetized = true;
        }
      }

      if (coin.magnetized) {
        coin.x = THREE.MathUtils.damp(coin.x, this.playerX, 16, dt);
        coin.y = THREE.MathUtils.damp(coin.y, this.playerY + 0.9, 16, dt);
        coin.z = THREE.MathUtils.damp(coin.z, 0, 16, dt);
      }

      coin.mesh.position.set(coin.x, coin.y, coin.z);
      coin.mesh.rotation.y += dt * 3.8;

      if (coin.z > 12) {
        coin.active = false;
        coin.mesh.visible = false;
        continue;
      }

      const cdx = Math.abs(coin.x - this.playerX);
      const cdy = Math.abs(coin.y - (this.playerY + (isSliding ? 0.45 : 0.9)));
      const cdz = Math.abs(coin.z);
      if (cdx < 0.95 && cdy < 1.15 && cdz < 0.95) {
        coin.active = false;
        coin.mesh.visible = false;

        // Project 3D pickup location into viewport space for HUD vault fly-in animation
        _vec3.set(coin.x, coin.y, coin.z).project(this.camera);
        const startXRatio = THREE.MathUtils.clamp(_vec3.x * 0.5 + 0.5, 0.14, 0.86);
        const startYRatio = THREE.MathUtils.clamp(-_vec3.y * 0.5 + 0.5, 0.14, 0.84);

        const pts = getCollectiblePoints(coin.kind, effectiveMult);
        this.score += pts;
        this.multiplier = advanceMultiplier(this.multiplier, char);

        if (coin.kind === 'gold_coin') {
          const goldGain = 1 + specialMods.extraVaultCoinPerPickup;
          this.coins += goldGain;
          this.marketState = addGoldToVault(this.marketState, goldGain);
          this.callbacks.onMarketStateChange?.(this.marketState);
          this.pendingVaultFlyEvents.push({
            id: ++this.vaultFlySeq,
            kind: 'gold_coin',
            startXRatio,
            startYRatio,
            amount: goldGain,
          });
          this.sound.playCoin();
          this.spawnBurst(coin.x, coin.y, coin.z, 5, 0xfbbf24, 3.2);
          this.emitPickupToast(
            goldGain > 1 ? `+${goldGain} Altın · +${pts}` : `+Altın · +${pts}`,
            '#fcd34d',
          );
        } else if (coin.kind === 'kebab_meat') {
          this.meatCollected++;
          this.marketState = addCollectibleStockToVault(
            this.marketState,
            'kebab_meat',
            1,
          );
          this.callbacks.onMarketStateChange?.(this.marketState);
          this.pendingVaultFlyEvents.push({
            id: ++this.vaultFlySeq,
            kind: 'kebab_meat',
            startXRatio,
            startYRatio,
            amount: 1,
          });
          this.multiplier = advanceMultiplier(this.multiplier, char);
          this.sound.playMeatPickup();
          this.spawnBurst(coin.x, coin.y, coin.z, 8, 0xf97316, 4.2);
          this.emitPickupToast(`+Et Şiş Kasada! · +${pts}`, '#fb923c');
        } else {
          this.dessertCollected++;
          this.marketState = addCollectibleStockToVault(
            this.marketState,
            'kunefe_dessert',
            1,
          );
          this.callbacks.onMarketStateChange?.(this.marketState);
          this.pendingVaultFlyEvents.push({
            id: ++this.vaultFlySeq,
            kind: 'kunefe_dessert',
            startXRatio,
            startYRatio,
            amount: 1,
          });
          this.multiplier = advanceMultiplier(this.multiplier, char);
          this.sound.playSweetPickup();
          this.spawnBurst(coin.x, coin.y, coin.z, 8, 0x34d399, 4.2);
          this.emitPickupToast(`+Künefe Kasada! · +${pts}`, '#6ee7b7');
        }

        if (this.pendingVaultFlyEvents.length > 14) {
          this.pendingVaultFlyEvents.splice(0, this.pendingVaultFlyEvents.length - 14);
        }
      }
    }

    // 11. Update Power-Ups
    for (const p of this.powerUpPool) {
      if (!p.active) continue;
      p.z += travel;
      p.mesh.position.z = p.z;
      p.mesh.position.y = 0.28 + Math.sin(this.runPhase * 0.45) * 0.16;
      p.mesh.rotation.y += dt * 2.6;

      if (p.z > 12) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const pdx = Math.abs(LANE_X_POSITIONS[p.lane] - this.playerX);
      const pdz = Math.abs(p.z);
      if (pdx < 1.05 && pdz < 1.1) {
        p.active = false;
        p.mesh.visible = false;
        const dur =
          computePowerUpDuration(p.kind, char) *
          specialMods.powerDurationMultiplier;
        this.powerTimers[p.kind] = dur;
        this.powerTotals[p.kind] = dur;
        this.multiplier = advanceMultiplier(this.multiplier, char);
        this.sound.playPowerUp();
        const burstColor =
          p.kind === 'doner'
            ? 0xf97316
            : p.kind === 'kunefe_magnet'
              ? 0xfacc15
              : 0xf43f5e;
        const toastLabel =
          p.kind === 'doner'
            ? '+Döner · Dokunulmazlık!'
            : p.kind === 'kunefe_magnet'
              ? '+Künefe Mıknatıs!'
              : '+Nar Ekşisi · 2X Skor!';
        const toastColor =
          p.kind === 'doner'
            ? '#fb923c'
            : p.kind === 'kunefe_magnet'
              ? '#facc15'
              : '#fb7185';
        this.emitPickupToast(toastLabel, toastColor);
        this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 14, burstColor, 5.5);
      }
    }

    // 12. Camera & Dynamic FOV
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.updateCamera(dt);

    // 13. Throttled HUD update (~12Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private syncCharacterTransform(lateralTilt = 0, dt = 1 / 60): void {
    applyStandardCharacterMotionPose(this.activeRig, {
      playerX: this.playerX,
      playerY: this.playerY,
      currentFloorY: this.currentFloorY,
      lateralTilt,
      isGrounded: this.isGrounded,
      isSliding: this.slideTimer > 0 && this.isGrounded,
      isSkateActive: this.skateboardState.activeTimer > 0,
      graceTimer: this.skateboardState.graceTimer,
      runPhase: this.runPhase,
      currentSpeed: this.currentSpeed,
      trampolineFlipTimer: this.trampolineFlipTimer,
      squashX: this.squashX,
      squashY: this.squashY,
      isBeetle: this.characterId === 'hamdi',
      donerActive: this.powerTimers.doner > 0,
      starterShieldActive: this.starterShieldActive,
      isPlaying: this.gameState === 'playing',
      magnetActive:
        this.powerTimers.kunefe_magnet > 0 ||
        Boolean(getCharacterConfig(this.characterId).hasAlwaysMagnet),
      shadowMesh: this.playerShadow,
      dt,
    });
  }

  private syncPoliceTransform(dt: number): void {
    const gap = this.chaseState.gapMeters;
    const isChasingVisible =
      this.gameState === 'playing' &&
      (gap < MAX_CHASE_GAP - 0.25 || this.caughtByPolice);

    this.policeRig.root.visible = isChasingVisible;
    this.policeDogRig.root.visible = isChasingVisible;
    this.policeShadow.visible = isChasingVisible;
    this.policeDogShadow.visible = isChasingVisible;

    if (!isChasingVisible) return;

    const targetPoliceX = THREE.MathUtils.clamp(this.playerX - 0.52, -3.1, 2.2);
    const targetDogX = THREE.MathUtils.clamp(this.playerX + 0.62, -2.2, 3.1);
    this.policeX = THREE.MathUtils.damp(this.policeX, targetPoliceX, 11, dt);
    this.dogX = THREE.MathUtils.damp(this.dogX, targetDogX, 13, dt);

    const visualZ =
      gap <= 2.6 ? 0.42 + gap * 0.62 : 2.03 + (gap - 2.6) * 0.9;
    const dogVisualZ = Math.max(0.55, visualZ - 0.34);

    const chaserFloorY = computeSurfaceHeightAt(
      this.policeX,
      this.currentFloorY,
      this.activeOverpassesBuf,
      this.activeBridgesBuf,
    );
    const dogFloorY = computeSurfaceHeightAt(
      this.dogX,
      this.currentFloorY,
      this.activeOverpassesBuf,
      this.activeBridgesBuf,
    );

    const phase = this.runPhase * 1.12;
    const swing = Math.sin(phase);
    const pr = this.policeRig;
    pr.root.position.set(this.policeX, chaserFloorY, visualZ);
    pr.visual.position.y = Math.abs(swing) * 0.075;
    pr.visual.rotation.x = this.caughtByPolice ? 0.22 : 0.14;
    pr.leftLeg.rotation.x = swing * 0.9;
    pr.rightLeg.rotation.x = -swing * 0.9;
    pr.leftKnee.rotation.x = Math.max(0.08, -swing * 0.85 + 0.35);
    pr.rightKnee.rotation.x = Math.max(0.08, swing * 0.85 + 0.35);
    pr.leftArm.rotation.x = this.caughtByPolice ? -1.45 : -swing * 0.95;
    pr.rightArm.rotation.x = this.caughtByPolice ? -1.45 : swing * 0.95;
    pr.leftElbow.rotation.x = -0.85;
    pr.rightElbow.rotation.x = -0.85;

    this.policeShadow.position.set(this.policeX, chaserFloorY + 0.025, visualZ);
    this.policeShadow.scale.setScalar(0.95);

    const dr = this.policeDogRig;
    const gallop = Math.sin(phase * 1.25);
    dr.root.position.set(this.dogX, dogFloorY, dogVisualZ);
    {
      dr.body.position.y = 0.48 + Math.abs(gallop) * 0.09;
      dr.body.rotation.x = gallop * 0.12;
      dr.head.rotation.x = -gallop * 0.1;
      dr.tail.rotation.y = Math.sin(phase * 2.4) * 0.45;
      dr.frontLeftLeg.rotation.x = gallop * 0.88;
      dr.frontRightLeg.rotation.x = gallop * 0.72;
      dr.backLeftLeg.rotation.x = -gallop * 0.88;
      dr.backRightLeg.rotation.x = -gallop * 0.72;
    }

    this.policeDogShadow.position.set(this.dogX, dogFloorY + 0.025, dogVisualZ);
    this.policeDogShadow.scale.setScalar(0.68);
  }

  private updateCamera(dt: number): void {
    this.runnerCamOrbitTime += dt;
    const isCinematicMode = this.runnerCameraMode !== 'follow';
    const targetFov =
      computeDynamicFov(this.currentSpeed) +
      (this.speedBoostTimer > 0 ? 4.5 : 0) +
      (this.skateboardState.activeTimer > 0 ? 2.5 : 0) +
      (isCinematicMode ? 5 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    const shakeAmt = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.75 * shakeAmt;
    const shakeY = (Math.random() - 0.5) * 0.55 * shakeAmt;

    // Pull camera gently back when police & dog are right on our heels so both remain in frame
    const chaseCamBack = Math.max(
      0,
      Math.min(1.45, (4.0 - this.chaseState.gapMeters) * 0.52),
    );

    if (this.runnerCameraMode === 'cinematic_drone') {
      const sway = Math.sin(this.runnerCamOrbitTime * 0.52);
      _runCamGoal.set(
        THREE.MathUtils.clamp(-2.8 + sway * 6.8, -11.5, 4.8),
        5.55 + this.playerY * 0.52,
        9.4 + Math.cos(this.runnerCamOrbitTime * 0.38) * 1.4,
      );
      _runLookGoal.set(
        this.playerX * 0.35 + sway * 1.8,
        1.55 + this.playerY * 0.44,
        -18,
      );
    } else if (this.runnerCameraMode === 'side_street') {
      // Sweeping low-angle view from over the Asi River framing the runner, stone bridges, and city skyline
      _runCamGoal.set(
        -9.8,
        3.15 + this.playerY * 0.45,
        4.6 + Math.sin(this.runnerCamOrbitTime * 0.45) * 0.8,
      );
      _runLookGoal.set(
        this.playerX * 0.35 + 2.4,
        1.75 + this.playerY * 0.42,
        -12,
      );
    } else if (this.runnerCameraMode === 'rear_panoramic') {
      // Forward-left elevated reverse panoramic view framing runner, police chase, Asi river & trailing city without arch obstruction
      const rearSway = Math.sin(this.runnerCamOrbitTime * 0.42) * 1.1;
      _runCamGoal.set(
        THREE.MathUtils.clamp(-8.2 + rearSway, -10.5, -5.8),
        5.55 + this.playerY * 0.48,
        -10.2,
      );
      _runLookGoal.set(this.playerX * 0.35 + 1.2, 1.42 + this.playerY * 0.42, 14);
    } else {
      _runCamGoal.set(
        this.playerX * 0.45,
        4.15 + this.playerY * 0.52,
        7.5 + chaseCamBack,
      );
      _runLookGoal.set(this.playerX * 0.28, 1.4 + this.playerY * 0.42, -14);
    }

    const posLambda = isCinematicMode ? 4.6 : 7;
    this.camera.position.x =
      THREE.MathUtils.damp(this.camera.position.x, _runCamGoal.x, posLambda, dt) +
      shakeX;
    this.camera.position.y =
      Math.max(
        2.1,
        THREE.MathUtils.damp(this.camera.position.y, _runCamGoal.y, posLambda, dt),
      ) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      _runCamGoal.z,
      isCinematicMode ? 4.6 : 6,
      dt,
    );

    this.camLookX = THREE.MathUtils.damp(
      this.camLookX,
      _runLookGoal.x,
      posLambda,
      dt,
    );
    const lookY = THREE.MathUtils.damp(
      this.freeRoamCamLookTarget.y,
      _runLookGoal.y,
      posLambda,
      dt,
    );
    const lookZ = THREE.MathUtils.damp(
      this.freeRoamCamLookTarget.z,
      _runLookGoal.z,
      posLambda,
      dt,
    );
    this.freeRoamCamLookTarget.set(this.camLookX, lookY, lookZ);
    this.camera.lookAt(this.camLookX, lookY, lookZ);
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * ratio;
      _vec3.set(p.x, p.y, p.z);
      _quat.identity();
      _scaleVec.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scaleVec);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private finishGameOver(): void {
    this.sound.stopRunMusic(0.4);
    this.gameState = 'gameover';
    const finalScore = Math.round(this.score);
    const { bestScore, isNewBest } = saveBestScore(finalScore);
    const achRes = recordAchievementProgress(
      {
        addDistance: Math.round(this.distance),
        score: finalScore,
        addGold: this.coins,
        addMeat: this.meatCollected,
        addDessert: this.dessertCollected,
        addNearMisses: this.runNearMissCount,
        unlockedCharactersCount: this.marketState.unlockedCharacters.length,
      },
      this.marketState,
    );
    this.marketState = achRes.nextMarket;
    this.callbacks.onMarketStateChange?.(this.marketState);
    this.callbacks.onAchievementsChange?.(achRes.nextAchievements);

    this.emitHud();
    this.callbacks.onGameOver({
      playMode: this.playMode,
      score: finalScore,
      bestScore,
      isNewBest,
      coins: this.coins,
      meatCollected: this.meatCollected,
      dessertCollected: this.dessertCollected,
      achievementRewardGold: achRes.rewardGoldGranted,
      newlyUnlockedAchievements: achRes.newlyUnlocked.map((a) => a.title),
      vaultGold: this.marketState.vaultGold,
      distance: Math.round(this.distance),
      characterId: this.characterId,
      regionId: this.activeBaseRegion,
      caughtByPolice: this.caughtByPolice,
    });
  }

  private emitPickupToast(label: string, color: string): void {
    this.pickupToastSeq++;
    this.activePickupToast = {
      id: this.pickupToastSeq,
      label,
      color,
    };
    this.pickupToastTimer = 1.4;
    this.hudSyncTimer = 0;
    this.emitHud();
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUpStatus[] = [];
    for (let i = 0; i < POWERUP_KINDS.length; i++) {
      const kind = POWERUP_KINDS[i];
      const rem = this.powerTimers[kind];
      if (rem > 0) {
        activePowerUps.push({
          kind,
          label: POWERUP_META[kind].label,
          remainingSeconds: Number(rem.toFixed(1)),
          totalSeconds: this.powerTotals[kind],
          color: POWERUP_META[kind].color,
        });
      }
    }

    const effectiveMult = getEffectiveScoreMultiplier(
      this.multiplier,
      this.powerTimers.nar_elixir > 0,
    );

    const chaseAlert =
      this.chaseState.gapMeters <= 4.8 || this.chaseState.alertTimer > 0;
    const chaseDangerRatio = Math.max(
      0,
      Math.min(
        1,
        1 - (this.chaseState.gapMeters - 0.8) / (CHASE_DANGER_GAP * 2.2),
      ),
    );

    const char = getCharacterConfig(this.characterId);
    const flyBatch =
      this.pendingVaultFlyEvents.length > 0
        ? this.pendingVaultFlyEvents.splice(0, this.pendingVaultFlyEvents.length)
        : [];

    const camMeta =
      CINEMATIC_CAMERA_META.find((m) => m.id === this.freeRoamCameraMode) ??
      CINEMATIC_CAMERA_META[0];
    const nearbyLandmark = this.freeRoamSummary?.nearbyLandmark ?? null;
    const showcaseTitle =
      this.freeRoamCameraMode === 'landmark_showcase' &&
      this.freeRoamSummary?.showcaseShots[this.freeRoamShowcaseIdx]
        ? this.freeRoamSummary.showcaseShots[this.freeRoamShowcaseIdx].title
        : null;

    const controlledNpc =
      this.freeRoamControlMode === 'npc' && this.freeRoamControlledNpcId
        ? this.livingWorld.getNpcById(this.freeRoamControlledNpcId)
        : null;
    const freeRoamFocusPos = controlledNpc
      ? controlledNpc.pos
      : this.freeRoamSpectatorPos;

    const freeRoamSnapshot =
      this.playMode === 'free_roam'
        ? {
            zoneTitle: nearbyLandmark
              ? nearbyLandmark.title
              : (this.freeRoamSummary?.districtTitle ?? 'Tarihi Uzun Çarşı & Merkez'),
            dayPhaseId: this.freeRoamSummary?.dayPhaseId ?? 'ogle',
            dayPhaseLabel:
              this.freeRoamSummary?.dayPhaseLabel ?? 'Öğle · İş & Kafe Molası',
            clockLabel: this.freeRoamSummary?.clockLabel ?? '13:00',
            cameraMode: this.freeRoamCameraMode,
            cameraLabel: camMeta.label,
            controlMode: this.freeRoamControlMode,
            controlledNpcId: controlledNpc?.id ?? null,
            controlledNpcName: controlledNpc?.name ?? null,
            controlledNpcStatus: controlledNpc?.statusText ?? null,
            spectatorCoords: {
              x: Math.round(freeRoamFocusPos.x),
              z: Math.round(freeRoamFocusPos.z),
              altitude: Math.round(
                this.freeRoamControlMode === 'spectator'
                  ? this.freeRoamSpectatorPos.y
                  : freeRoamFocusPos.y,
              ),
            },
            nearbyLandmark,
            nearbyLandmarkPhotographed: nearbyLandmark
              ? this.photoAlbumState.discoveredLandmarks.includes(nearbyLandmark.id)
              : false,
            nearbyNpcMessage:
              controlledNpc?.statusText ??
              this.freeRoamSummary?.nearbyNpcMessage ??
              null,
            activeNpcsCount: this.freeRoamSummary?.activeNpcsCount ?? 0,
            routineBreakdown: this.freeRoamSummary?.routineBreakdown ?? {
              home: 0,
              work: 0,
              cafe: 0,
              stroll: 0,
              photo: 0,
            },
            npcsRoster: this.freeRoamSummary?.npcsRoster ?? [],
            warpSpots: this.livingWorld?.warpSpotsMeta ?? [],
            discoveredCount: this.photoAlbumState.discoveredLandmarks.length,
            totalLandmarksCount: FREE_ROAM_LANDMARKS.length,
            photosCount: this.photoAlbumState.photos.length,
            showcaseTitle,
            nearbyTalkNpc:
              this.freeRoamControlMode === 'npc' && !this.activeDrivenCar
                ? this.freeRoamNearbyTalkNpc
                : null,
            nearbyDrivableCar:
              this.freeRoamControlMode === 'npc' &&
              !this.activeDrivenCar &&
              !this.freeRoamTramRide
                ? this.freeRoamNearbyDrivableCar
                : null,
            nearbyCheckpoint: (() => {
              if (this.freeRoamTramRide) return null;
              const cp = this.livingWorld?.getNearbyCheckpointInfo(
                freeRoamFocusPos,
                Boolean(this.activeDrivenCar),
              ) ?? null;
              this.freeRoamNearbyCheckpoint = cp;
              return cp;
            })(),
            activeCheckpointCase: this.activeCheckpointCase,
            checkpointStats: this.checkpointStats,
            drivingVehicle: this.activeDrivenCar
              ? {
                  id: this.activeDrivenCar.id,
                  label: this.activeDrivenCar.label,
                  speedKmh: Math.round(Math.abs(this.activeDrivenCar.speed) * 3.6),
                  isReversing: this.activeDrivenCar.isReversing,
                }
              : null,
            nearbyTramStation: this.activeDrivenCar
              ? null
              : this.freeRoamTramRide
                ? {
                    id: 'riding',
                    name: 'Hatay Ekspres Tramvay',
                    nextStationName: this.freeRoamTramRide.targetStationName,
                    isRidingTram: true,
                  }
                : (() => {
                    const st = this.livingWorld?.getNearbyTramInfo(freeRoamFocusPos);
                    return st
                      ? {
                          id: st.id,
                          name: st.name,
                          nextStationName: st.nextStationName,
                          isRidingTram: false,
                        }
                      : null;
                  })(),
            activeDialogue: this.freeRoamDialogueSession
              ? (() => {
                  const activeLine =
                    this.freeRoamDialogueSession!.lines[
                      this.freeRoamDialogueSession!.lineIndex
                    ];
                  return activeLine
                    ? {
                        partnerId: this.freeRoamDialogueSession!.partnerId,
                        partnerName: this.freeRoamDialogueSession!.partnerName,
                        speakerRole: activeLine.speakerRole,
                        speakerLabel: activeLine.speakerLabel,
                        text: activeLine.text,
                        lineIndex: this.freeRoamDialogueSession!.lineIndex,
                        totalLines: this.freeRoamDialogueSession!.lines.length,
                      }
                    : null;
                })()
              : null,
          }
        : null;

    this.callbacks.onHudUpdate({
      playMode: this.playMode,
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      coins: this.coins,
      meatCount: this.meatCollected,
      dessertCount: this.dessertCollected,
      vaultGold: this.marketState.vaultGold,
      vaultMeat: this.marketState.vaultMeat,
      vaultDessert: this.marketState.vaultDessert,
      multiplier: effectiveMult,
      speedKmh: Math.round(this.currentSpeed * 3.2),
      speedBoostActive: this.speedBoostTimer > 0,
      chaseAlert,
      chaseDangerRatio,
      skateboardActive: this.skateboardState.activeTimer > 0,
      skateboardRemaining: Number(this.skateboardState.activeTimer.toFixed(1)),
      skateboardDuration: this.currentSkateDuration,
      skateboardCooldown: Number(this.skateboardState.cooldownTimer.toFixed(1)),
      skateboardCooldownTotal: SKATEBOARD_COOLDOWN,
      starterShieldActive: this.starterShieldActive,
      passiveImmunityRemaining: Number(this.passiveImmunityTimer.toFixed(1)),
      passiveImmunityTotal: this.passiveImmunityTotal,
      hasAlwaysMagnet: Boolean(char.hasAlwaysMagnet),
      activePowerUps,
      nearMiss: this.activeNearMiss,
      pickupToast: this.activePickupToast,
      vaultFlyEvents: flyBatch,
      culturalCard: this.activeCulturalCard,
      monumentCard: this.activeMonumentCard,
      musicTrackTitle: this.sound.getCurrentMusicTrack()?.title ?? null,
      musicTrackSeq: this.sound.getMusicChangeSeq(),
      sceneZoneBadge: this.activeZoneBadge,
      runnerCameraMode: this.runnerCameraMode,
      runnerCameraLabel: getRunnerCameraMeta(this.runnerCameraMode).label,
      weatherSeason: {
        id: this.weatherVisuals.seasonId,
        label: this.weatherVisuals.label,
        shortLabel: this.weatherVisuals.shortLabel,
        icon: this.weatherVisuals.icon,
        snowCover: Number(this.weatherCycle.snowCover.toFixed(2)),
        wetness: Number(this.weatherCycle.wetness.toFixed(2)),
      },
      freeRoam: freeRoamSnapshot,
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'KeyM') {
      this.callbacks.onMuteToggleRequest();
      return;
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.callbacks.onStartFromTitleRequest();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      this.callbacks.onPauseRequest();
      return;
    }

    if (this.gameState !== 'playing') return;
    this.sound.unlock();

    if (code === 'KeyN') {
      this.sound.skipMusicTrack();
      this.emitHud();
      return;
    }

    if (this.playMode === 'free_roam') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        e.preventDefault();
        this.freeRoamKeys.forward = true;
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        this.freeRoamKeys.back = true;
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        this.freeRoamKeys.left = true;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        this.freeRoamKeys.right = true;
      } else if (code === 'KeyE') {
        e.preventDefault();
        if (this.freeRoamControlMode === 'npc') {
          if (this.activeDrivenCar) {
            this.exitDrivenCar();
          } else if (
            this.freeRoamNearbyDrivableCar &&
            (!this.freeRoamNearbyTalkNpc ||
              this.freeRoamNearbyDrivableCar.distance <=
                this.freeRoamNearbyTalkNpc.distance + 0.5)
          ) {
            this.enterNearestDrivableCar();
          } else if (this.freeRoamNearbyTalkNpc) {
            this.startNearestNpcDialogue();
          } else if (this.freeRoamNearbyCheckpoint) {
            this.openNearestCheckpoint();
          } else if (!this.enterNearestDrivableCar()) {
            this.startNearestNpcDialogue();
          }
        } else {
          this.freeRoamKeys.up = true;
        }
      } else if (code === 'KeyK') {
        e.preventDefault();
        if (this.activeCheckpointCase) {
          this.closeCheckpointCase();
        } else {
          this.openNearestCheckpoint();
        }
      } else if (code === 'KeyG' || code === 'Enter') {
        if (this.freeRoamControlMode === 'npc') {
          if (this.activeDrivenCar) {
            e.preventDefault();
            this.exitDrivenCar();
          } else if (this.freeRoamNearbyDrivableCar || code === 'KeyG') {
            e.preventDefault();
            this.enterNearestDrivableCar();
          }
        }
      } else if (code === 'KeyQ') {
        e.preventDefault();
        this.freeRoamKeys.down = true;
      } else if (code === 'KeyR') {
        e.preventDefault();
        if (this.freeRoamControlMode === 'npc') {
          this.releaseNpcControl();
        }
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.freeRoamKeys.sprint = true;
      } else if (code === 'Space') {
        e.preventDefault();
        if (this.activeDrivenCar) {
          this.freeRoamKeys.brake = true;
        } else {
          this.triggerFreeRoamJump();
        }
      } else if (code === 'KeyC') {
        e.preventDefault();
        this.cycleFreeRoamCameraMode();
      } else if (code === 'KeyF') {
        e.preventDefault();
        this.captureAntakyaPhoto();
      } else if (code === 'KeyT') {
        e.preventDefault();
        this.boardExpressTram();
      }
      return;
    }

    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      this.shiftLane(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      this.shiftLane(1);
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      this.triggerSlide();
    } else if (
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      e.preventDefault();
      this.triggerSkateboard();
    } else if (code === 'KeyC') {
      e.preventDefault();
      this.cycleRunnerCameraMode();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.freeRoamKeys.forward = false;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.freeRoamKeys.back = false;
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      this.freeRoamKeys.left = false;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.freeRoamKeys.right = false;
    } else if (code === 'KeyE') {
      this.freeRoamKeys.up = false;
    } else if (code === 'KeyQ') {
      this.freeRoamKeys.down = false;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.freeRoamKeys.sprint = false;
    } else if (code === 'Space') {
      this.freeRoamKeys.brake = false;
    }
  };

  private handleWindowBlur = (): void => {
    this.clearFreeRoamInputs();
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    if (this.gameState === 'playing') {
      this.sound.unlock();
    }
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchHandled = false;
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (
      this.gameState !== 'playing' ||
      this.playMode === 'free_roam' ||
      this.touchHandled ||
      e.touches.length === 0
    ) {
      return;
    }
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 26;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this.touchHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.shiftLane(dx < 0 ? -1 : 1);
    } else {
      if (dy < 0) this.triggerJump();
      else this.triggerSlide();
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (
      this.gameState !== 'playing' ||
      this.playMode === 'free_roam' ||
      this.touchHandled ||
      e.changedTouches.length === 0
    ) {
      return;
    }
    const now = performance.now();
    const x = e.changedTouches[0].clientX;
    const y = e.changedTouches[0].clientY;
    const dist = Math.hypot(x - this.lastTapX, y - this.lastTapY);
    if (now - this.lastTapTime < 340 && dist < 38) {
      this.lastTapTime = 0;
      this.triggerSkateboard();
    } else {
      this.lastTapTime = now;
      this.lastTapX = x;
      this.lastTapY = y;
    }
  };

  private handleDblClick = (): void => {
    if (this.gameState !== 'playing' || this.playMode === 'free_roam') return;
    this.triggerSkateboard();
  };

  private handleFreeRoamPointerDown = (e: PointerEvent): void => {
    if (this.gameState !== 'playing' || this.playMode !== 'free_roam') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.sound.unlock();
    try {
      (e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }

    this.freeRoamPointers.set(e.pointerId, {
      ox: e.clientX,
      oy: e.clientY,
      cx: e.clientX,
      cy: e.clientY,
      startTime: performance.now(),
    });

    if (this.freeRoamPointers.size >= 2) {
      const iter = this.freeRoamPointers.values();
      const p1 = iter.next().value;
      const p2 = iter.next().value;
      if (p1 && p2) {
        this.freeRoamPrevTwoFingerMid = {
          x: (p1.cx + p2.cx) * 0.5,
          y: (p1.cy + p2.cy) * 0.5,
        };
      }
      this.freeRoamTouchTurn = 0;
      this.freeRoamTouchMove = 0;
      this.freeRoamTouchSprint = false;
      this.callbacks.onFreeRoamTouchVisual?.(false, 0, 0, 0, 0, false);
    } else {
      this.callbacks.onFreeRoamTouchVisual?.(
        true,
        e.clientX,
        e.clientY,
        e.clientX,
        e.clientY,
        false,
      );
    }
  };

  private handleFreeRoamPointerMove = (e: PointerEvent): void => {
    if (this.gameState !== 'playing' || this.playMode !== 'free_roam') return;
    const rec = this.freeRoamPointers.get(e.pointerId);
    if (!rec) return;
    rec.cx = e.clientX;
    rec.cy = e.clientY;

    if (this.freeRoamPointers.size >= 2) {
      const iter = this.freeRoamPointers.values();
      const p1 = iter.next().value;
      const p2 = iter.next().value;
      if (p1 && p2) {
        const midX = (p1.cx + p2.cx) * 0.5;
        const midY = (p1.cy + p2.cy) * 0.5;
        if (this.freeRoamPrevTwoFingerMid) {
          const dxMid = midX - this.freeRoamPrevTwoFingerMid.x;
          const dyMid = midY - this.freeRoamPrevTwoFingerMid.y;
          this.freeRoamFollowYaw -= dxMid * 0.0075;
          this.freeRoamCamOrbitAngle -= dxMid * 0.0075;
          if (this.freeRoamControlMode === 'spectator') {
            this.freeRoamSpectatorPos.y = THREE.MathUtils.clamp(
              this.freeRoamSpectatorPos.y - dyMid * 0.09,
              1.8,
              120,
            );
          } else {
            this.freeRoamTouchPitch = THREE.MathUtils.clamp(
              this.freeRoamTouchPitch + dyMid * 0.008,
              -0.7,
              2.2,
            );
          }
        }
        this.freeRoamPrevTwoFingerMid = { x: midX, y: midY };
      }
      return;
    }

    const dx = rec.cx - rec.ox;
    const dy = rec.cy - rec.oy;
    const dist = Math.hypot(dx, dy);
    const deadzone = 7;
    const maxRange = 72;

    if (dist <= deadzone) {
      this.freeRoamTouchTurn = 0;
      this.freeRoamTouchMove = 0;
      this.freeRoamTouchSprint = false;
    } else {
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      this.freeRoamTouchTurn =
        absX <= 6 ? 0 : Math.sign(dx) * Math.min(1, (absX - 6) / maxRange);
      this.freeRoamTouchMove =
        absY <= 6 ? 0 : Math.sign(-dy) * Math.min(1, (absY - 6) / maxRange);
      this.freeRoamTouchSprint = dist > 106 && this.freeRoamTouchMove > 0.55;
    }

    this.callbacks.onFreeRoamTouchVisual?.(
      true,
      rec.ox,
      rec.oy,
      rec.cx,
      rec.cy,
      this.freeRoamTouchSprint,
    );
  };

  private handleFreeRoamPointerUp = (e: PointerEvent): void => {
    const rec = this.freeRoamPointers.get(e.pointerId);
    if (!rec) return;
    this.freeRoamPointers.delete(e.pointerId);
    this.freeRoamPrevTwoFingerMid = null;

    if (
      e.type === 'pointerup' &&
      this.freeRoamPointers.size === 0 &&
      this.gameState === 'playing' &&
      this.playMode === 'free_roam'
    ) {
      const dist = Math.hypot(rec.cx - rec.ox, rec.cy - rec.oy);
      const duration = performance.now() - rec.startTime;
      if (dist < 12 && duration < 280) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          _pickNdc.set(
            ((rec.cx - rect.left) / rect.width) * 2 - 1,
            -((rec.cy - rect.top) / rect.height) * 2 + 1,
          );
          _pickRaycaster.setFromCamera(_pickNdc, this.camera);
          const hitNpc = this.livingWorld.findNpcHitByRay(_pickRaycaster.ray);
          if (hitNpc && hitNpc.id !== this.freeRoamControlledNpcId) {
            this.freeRoamLastTapTime = 0;
            this.possessNpc(hitNpc.id);
            this.freeRoamTouchTurn = 0;
            this.freeRoamTouchMove = 0;
            this.freeRoamTouchSprint = false;
            this.callbacks.onFreeRoamTouchVisual?.(false, 0, 0, 0, 0, false);
            return;
          }
        }

        const now = performance.now();
        const tapDist = Math.hypot(
          rec.cx - this.freeRoamLastTapX,
          rec.cy - this.freeRoamLastTapY,
        );
        if (now - this.freeRoamLastTapTime < 340 && tapDist < 44) {
          this.freeRoamLastTapTime = 0;
          this.triggerFreeRoamJump();
        } else {
          this.freeRoamLastTapTime = now;
          this.freeRoamLastTapX = rec.cx;
          this.freeRoamLastTapY = rec.cy;
        }
      }
    }

    if (this.freeRoamPointers.size === 0) {
      this.freeRoamTouchTurn = 0;
      this.freeRoamTouchMove = 0;
      this.freeRoamTouchSprint = false;
      this.callbacks.onFreeRoamTouchVisual?.(false, 0, 0, 0, 0, false);
    } else if (this.freeRoamPointers.size === 1) {
      const remaining = this.freeRoamPointers.values().next().value;
      if (remaining) {
        remaining.ox = remaining.cx;
        remaining.oy = remaining.cy;
      }
    }
  };

  private handleFreeRoamWheel = (e: WheelEvent): void => {
    if (this.gameState !== 'playing' || this.playMode !== 'free_roam') return;
    e.preventDefault();
    if (this.freeRoamControlMode === 'spectator') {
      this.freeRoamSpectatorPos.y = THREE.MathUtils.clamp(
        this.freeRoamSpectatorPos.y + e.deltaY * 0.035,
        1.8,
        120,
      );
    } else if (this.freeRoamCameraMode === 'follow') {
      this.freeRoamFollowZoom = THREE.MathUtils.clamp(
        this.freeRoamFollowZoom + e.deltaY * 0.0045,
        4.2,
        9.5,
      );
    } else {
      this.freeRoamTouchPitch = THREE.MathUtils.clamp(
        this.freeRoamTouchPitch + e.deltaY * 0.0025,
        -0.7,
        2.2,
      );
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    this.renderer.setSize(width, height);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    canvas.addEventListener('pointerdown', this.handleFreeRoamPointerDown);
    canvas.addEventListener('pointermove', this.handleFreeRoamPointerMove);
    canvas.addEventListener('pointerup', this.handleFreeRoamPointerUp);
    canvas.addEventListener('pointercancel', this.handleFreeRoamPointerUp);
    canvas.addEventListener('wheel', this.handleFreeRoamWheel, { passive: false });
    canvas.addEventListener('dblclick', this.handleDblClick);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.isTimerFrame) {
      clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('touchstart', this.handleTouchStart);
    canvas.removeEventListener('touchmove', this.handleTouchMove);
    canvas.removeEventListener('touchend', this.handleTouchEnd);
    canvas.removeEventListener('pointerdown', this.handleFreeRoamPointerDown);
    canvas.removeEventListener('pointermove', this.handleFreeRoamPointerMove);
    canvas.removeEventListener('pointerup', this.handleFreeRoamPointerUp);
    canvas.removeEventListener('pointercancel', this.handleFreeRoamPointerUp);
    canvas.removeEventListener('wheel', this.handleFreeRoamWheel);
    canvas.removeEventListener('dblclick', this.handleDblClick);
    this.resizeObserver?.disconnect();

    this.sound.setOnMusicTrackChange(undefined);
    this.sound.dispose();
    if (typeof window !== 'undefined') {
      const w = window as unknown as {
        __hataySetWeather?: unknown;
        __hatayInspectView?: unknown;
        __hatayTour?: unknown;
      };
      delete w.__hataySetWeather;
      delete w.__hatayInspectView;
      delete w.__hatayTour;
    }
    this.livingWorld?.dispose();
    for (const rig of this.characterRigs.values()) {
      rig.externalModel?.dispose();
    }
    for (const npc of this.antakyaSidewalkNpcs) {
      this.scene.remove(npc.group);
      npc.ctrl.dispose();
    }
    this.antakyaSidewalkNpcs.length = 0;
    this.antakyaLaneMat?.dispose();
    this.antakyaLaneMat = null;
    this.antakyaSidewalkMat?.dispose();
    this.antakyaSidewalkMat = null;
    for (const tex of this.ownedNeighborhoodTextures) {
      tex.dispose();
    }
    this.ownedNeighborhoodTextures.length = 0;
    this.neighborhoodPack = null;
    if (typeof document !== 'undefined') {
      delete document.body.dataset.neighborhood;
    }
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const renderable = obj as THREE.Mesh | THREE.Points;
        if (renderable.userData?.sharedNeighborhoodAsset) {
          return;
        }
        renderable.geometry?.dispose();
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => {
            if (!m.userData?.sharedNeighborhoodAsset) m.dispose();
          });
        } else if (!renderable.material?.userData?.sharedNeighborhoodAsset) {
          renderable.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
