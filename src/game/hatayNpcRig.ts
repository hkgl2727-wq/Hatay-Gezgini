import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { CharacterAnimationState, CharacterRig, ExternalCharacterController } from './threeHelpers';
import type { CharacterId } from './types';
import { buildAutoRiggedHumanoid, HUMANOID_RIG_PROFILES } from './autoHumanoidRig';

export type HatayNpcGender = 'female' | 'male';
export type HatayNpcVariant =
  | HatayNpcGender
  | 'traffic_officer'
  | 'police_civilian'
  | 'winter_char'
  | 'winter_char_1'
  | 'winter_char_2'
  | 'winter_char_3'
  | 'winter_char_4'
  | 'runner_asi'
  | 'runner_defne'
  | 'runner_kunefe'
  | 'runner_mosaic'
  | 'zabita_officer'
  | 'zabita_dog';

export const ALL_DRIVE_NPC_VARIANTS: readonly HatayNpcVariant[] = [
  'female',
  'male',
  'traffic_officer',
  'police_civilian',
  'winter_char',
  'winter_char_1',
  'winter_char_2',
  'winter_char_3',
  'winter_char_4',
  'runner_asi',
  'runner_defne',
  'runner_kunefe',
  'runner_mosaic',
  'zabita_officer',
  'zabita_dog',
];

const HATAY_NPC_URLS: Record<HatayNpcVariant, string> = {
  female: './models/npc/hatay_female.glb',
  male: './models/npc/hatay_male.glb',
  traffic_officer: './models/npc/hatay_traffic_officer.glb',
  police_civilian: './models/npc/hatay_police_civilian.glb',
  winter_char: './models/npc/hatay_winter_char.glb',
  winter_char_1: './models/npc/hatay_winter_char_1.glb',
  winter_char_2: './models/npc/hatay_winter_char_2.glb',
  winter_char_3: './models/npc/hatay_winter_char_3.glb',
  winter_char_4: './models/npc/hatay_winter_char_4.glb',
  runner_asi: './models/npc/hatay_runner_asi.glb',
  runner_defne: './models/npc/hatay_runner_defne.glb',
  runner_kunefe: './models/npc/hatay_runner_kunefe.glb',
  runner_mosaic: './models/npc/hatay_runner_mosaic.glb',
  zabita_officer: './models/npc/hatay_zabita_officer.glb',
  zabita_dog: './models/npc/hatay_zabita_dog.glb',
};

const DEFAULT_VARIANT_HEIGHT: Record<HatayNpcVariant, number> = {
  female: 1.76,
  male: 1.82,
  traffic_officer: 1.84,
  police_civilian: 1.85,
  winter_char: 1.78,
  winter_char_1: 1.62,
  winter_char_2: 1.76,
  winter_char_3: 1.75,
  winter_char_4: 1.78,
  runner_asi: 1.8,
  runner_defne: 1.76,
  runner_kunefe: 1.82,
  runner_mosaic: 1.78,
  zabita_officer: 1.84,
  zabita_dog: 0.72,
};

const CHARACTER_DRIVE_VARIANT_MAP: Partial<Record<CharacterId, HatayNpcVariant>> = {
  hakan: 'male',
  furkan: 'male',
  hamdi: 'male',
  busra: 'female',
  mustafa: 'male',
  rumeysa: 'female',
  zeynep: 'female',
  hatice: 'female',
  mehmet: 'male',
  emre: 'male',
  elif: 'female',
  burak: 'male',
  melis: 'female',
  kerem: 'male',
  esra: 'female',
  cemre: 'female',
  can: 'male',
  ece: 'female',
  oguz: 'male',
  derya: 'female',
  kaan: 'male',
  arda: 'male',
};

export function getDriveVariantForCharacterId(charId: CharacterId): HatayNpcVariant {
  return CHARACTER_DRIVE_VARIANT_MAP[charId] ?? 'male';
}

interface CachedHatayNpcAsset {
  readonly url: string;
  readonly scene: THREE.Group;
  readonly clips: ReadonlyMap<string, THREE.AnimationClip>;
  readonly nativeHeight: number;
  readonly nativeMinY: number;
  readonly hasRiggedClips: boolean;
}

const assetCache = new Map<HatayNpcVariant, Promise<CachedHatayNpcAsset | null>>();

function loadHatayNpcAsset(variant: HatayNpcVariant): Promise<CachedHatayNpcAsset | null> {
  const existing = assetCache.get(variant);
  if (existing) return existing;

  const url = HATAY_NPC_URLS[variant];
  const promise = (async (): Promise<CachedHatayNpcAsset | null> => {
    try {
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(url);

      gltf.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.userData.sharedNeighborhoodAsset = true;
        if (obj.geometry) {
          obj.geometry.userData.sharedNeighborhoodAsset = true;
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const raw of mats) {
          if (!raw) continue;
          raw.userData.sharedNeighborhoodAsset = true;
          if (raw instanceof THREE.MeshStandardMaterial) {
            if (raw.map) {
              raw.map.colorSpace = THREE.SRGBColorSpace;
              raw.map.anisotropy = 2;
              raw.map.needsUpdate = true;
            }
            if (raw.normalMap) {
              raw.normalMap.colorSpace = THREE.NoColorSpace;
              raw.normalMap.needsUpdate = true;
              raw.normalScale.set(0.5, 0.5);
            }
            raw.color.setHex(0xece6de);
            raw.metalness = 0.0;
            raw.roughness = 0.86;
            raw.envMapIntensity = 0.14;
            raw.needsUpdate = true;
          }
        }
      });

      let finalScene: THREE.Group = gltf.scene;
      let finalAnims: THREE.AnimationClip[] = gltf.animations;
      const rigProfile = HUMANOID_RIG_PROFILES[variant];
      if (finalAnims.length === 0 && rigProfile) {
        const rigged = buildAutoRiggedHumanoid(gltf.scene, rigProfile);
        if (rigged) {
          finalScene = rigged.scene;
          finalAnims = rigged.clips;
        }
      }

      finalScene.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(finalScene);
      const rawSize = bounds.getSize(new THREE.Vector3());
      const nativeHeight = rawSize.y > 0.1 && Number.isFinite(rawSize.y) ? rawSize.y : 1.78;
      const nativeMinY = Number.isFinite(bounds.min.y) ? bounds.min.y : 0;

      const clips = new Map<string, THREE.AnimationClip>();
      for (const clip of finalAnims) {
        clips.set(clip.name.toLowerCase(), clip);
      }

      return {
        url,
        scene: finalScene,
        clips,
        nativeHeight,
        nativeMinY,
        hasRiggedClips: clips.size > 0,
      };
    } catch {
      return null;
    }
  })();

  assetCache.set(variant, promise);
  return promise;
}

const PRELOAD_ACTIVE_VARIANTS: readonly HatayNpcVariant[] = ['female', 'male', 'runner_defne'];

export function preloadHatayNpcAssets(): Promise<void> {
  return Promise.all(PRELOAD_ACTIVE_VARIANTS.map((v) => loadHatayNpcAsset(v))).then(() => undefined);
}

export function preloadHatayTrafficOfficer(): Promise<void> {
  // Foot-patrolling traffic officers and unrigged zabita building/dog assets are disabled.
  return Promise.resolve();
}

function mapStateToClipName(state: CharacterAnimationState, variant: HatayNpcVariant): string {
  switch (state) {
    case 'run':
    case 'jump':
    case 'slide':
    case 'skate':
      return variant === 'traffic_officer' ? 'walk' : 'run';
    case 'walk':
      return 'walk';
    case 'wave':
      return variant === 'traffic_officer' || variant === 'police_civilian' ? 'direct' : 'talk';
    case 'talk':
    case 'joy':
    case 'dance':
      return 'talk';
    case 'idle':
    default:
      return 'idle';
  }
}

function getStatePlaybackBoost(clipKey: string): number {
  switch (clipKey) {
    case 'walk':
      return 1.0;
    case 'run':
      return 1.08;
    case 'talk':
    case 'direct':
      return 1.0;
    case 'idle':
    default:
      return 0.88;
  }
}

export interface HatayNpcSpawnOptions {
  readonly scale?: number;
  readonly targetHeight?: number;
  readonly forwardRotationY?: number;
  readonly initialState?: CharacterAnimationState;
  readonly phaseOffset?: number;
  readonly castShadow?: boolean;
}

const _lookQuatA = new THREE.Quaternion();
const _lookQuatB = new THREE.Quaternion();
const _lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tmpWorldPos = new THREE.Vector3();
const _tmpWorldQuat = new THREE.Quaternion();
const _tmpLocalDir = new THREE.Vector3();

function smoothStep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function hashStep(idx: number, seed: number): number {
  const x = Math.sin((idx + 1) * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Produces natural human-like left/right glance saccades (smooth turns followed by brief
 * fixation holds) instead of robotic constant sine oscillation.
 */
export function sampleOrganicGaze(
  timeSec: number,
  seed: number,
  state: CharacterAnimationState,
): { yaw: number; pitch: number; roll: number } {
  const maxYaw =
    state === 'run' || state === 'jump'
      ? 0.24
      : state === 'walk' || state === 'skate'
        ? 0.44
        : state === 'talk' || state === 'wave'
          ? 0.52
          : 0.62;

  const rate = state === 'walk' ? 0.58 : state === 'run' ? 0.72 : 0.48;
  const t = timeSec * rate + seed * 19.3;
  const idx = Math.floor(t);
  const frac = t - idx;

  // Turn smoothly during first 34% of interval, then hold gaze briefly like a real person
  const blend = smoothStep01(frac / 0.34);

  const pickYaw = (stepIdx: number): number => {
    const r = hashStep(stepIdx, seed);
    if (r < 0.22) return -maxYaw * (0.72 + hashStep(stepIdx + 9, seed) * 0.28);
    if (r < 0.44) return -maxYaw * (0.3 + hashStep(stepIdx + 17, seed) * 0.22);
    if (r < 0.56) return (hashStep(stepIdx + 23, seed) - 0.5) * 0.14;
    if (r < 0.78) return maxYaw * (0.3 + hashStep(stepIdx + 31, seed) * 0.22);
    return maxYaw * (0.72 + hashStep(stepIdx + 41, seed) * 0.28);
  };

  const pickPitch = (stepIdx: number): number => {
    const r = hashStep(stepIdx + 71, seed);
    return (r - 0.46) * (state === 'walk' ? 0.11 : 0.16);
  };

  const y0 = pickYaw(idx - 1);
  const y1 = pickYaw(idx);
  const p0 = pickPitch(idx - 1);
  const p1 = pickPitch(idx);

  const yaw = y0 + (y1 - y0) * blend;
  const pitch = p0 + (p1 - p0) * blend;
  const roll = -yaw * 0.06;
  return { yaw, pitch, roll };
}

export interface RiggedControllerOptions {
  url: string;
  cloned: THREE.Group;
  mountGroup: THREE.Group;
  clips: ReadonlyMap<string, THREE.AnimationClip>;
  variantKey: string;
  desiredHeight?: number;
  baseY: number;
  phaseOffset?: number;
  initialState?: CharacterAnimationState;
}

export function createRiggedCharacterController(
  opts: RiggedControllerOptions,
): ExternalCharacterController {
  const { url, cloned, mountGroup, clips, variantKey, desiredHeight, baseY } = opts;
  const hasRiggedClips = clips.size > 0;
  const mixer = hasRiggedClips ? new THREE.AnimationMixer(cloned) : null;
  const actions = new Map<string, THREE.AnimationAction>();
  if (mixer) {
    for (const [key, clip] of clips) {
      const act = mixer.clipAction(clip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      actions.set(key, act);
    }
  }

  // Locate skeletal neck/head/chest/spine bones for natural additive left/right looking
  let headBone: THREE.Bone | null = null;
  let neckBone: THREE.Bone | null = null;
  let chestBone: THREE.Bone | null = null;
  let spineBone: THREE.Bone | null = null;
  cloned.traverse((obj) => {
    if (!(obj instanceof THREE.Bone)) return;
    const n = obj.name.toLowerCase();
    if (n === 'head') headBone = obj;
    else if (n === 'neck') neckBone = obj;
    else if (n === 'chest') chestBone = obj;
    else if (n === 'spine') spineBone = obj;
  });

  const clipVariant = (variantKey === 'yunus_officer' ? 'police_civilian' : variantKey) as HatayNpcVariant;
  let currentKey = mapStateToClipName(opts.initialState ?? 'idle', clipVariant);
  let currentAction = actions.get(currentKey) ?? actions.values().next().value ?? null;
  if (mixer && currentAction) {
    currentAction.reset().play();
    currentAction.setEffectiveTimeScale(getStatePlaybackBoost(currentKey));
    const offset = opts.phaseOffset ?? Math.random();
    const dur = currentAction.getClip().duration;
    if (dur > 0) {
      currentAction.time = (((offset % 1) + 1) % 1) * dur;
    }
    mixer.update(0);
  }

  let disposed = false;
  const seed = opts.phaseOffset ?? Math.random();
  let gazeClock = seed * 11.7;
  let curYaw = 0;
  let curPitch = 0;
  let curRoll = 0;
  let externalYawOverride: number | null = null;
  let externalPitchOverride: number | null = null;
  let worldTargetVec: THREE.Vector3 | null = null;
  let worldTargetLastSet = -1;

  const controller: ExternalCharacterController = {
    active: true,
    sourceUrl: url,
    clipCount: clips.size,
    mountGroup,
    setLookTarget(yawOffsetRad: number, pitchOffsetRad = 0): void {
      externalYawOverride = THREE.MathUtils.clamp(yawOffsetRad, -0.78, 0.78);
      externalPitchOverride = THREE.MathUtils.clamp(pitchOffsetRad, -0.26, 0.24);
      worldTargetVec = null;
      worldTargetLastSet = gazeClock;
    },
    setWorldLookAt(worldTarget: THREE.Vector3 | null): void {
      if (!worldTarget) {
        worldTargetVec = null;
        return;
      }
      if (!worldTargetVec) worldTargetVec = new THREE.Vector3();
      worldTargetVec.copy(worldTarget);
      worldTargetLastSet = gazeClock;
      externalYawOverride = null;
      externalPitchOverride = null;
    },
    update(dt: number, state: CharacterAnimationState, timeScale = 1.0): void {
      if (disposed || dt < 0) return;
      const safeDt = Math.min(dt, 0.1);
      gazeClock += safeDt;

      if (mixer && hasRiggedClips) {
        const nextKey = mapStateToClipName(state, clipVariant);
        const effectiveRate = Math.max(
          0.4,
          Math.min(1.85, timeScale * getStatePlaybackBoost(nextKey)),
        );
        if (nextKey !== currentKey) {
          const nextAction = actions.get(nextKey) ?? currentAction;
          if (nextAction && nextAction !== currentAction) {
            nextAction.reset();
            nextAction.setEffectiveTimeScale(effectiveRate);
            nextAction.setEffectiveWeight(1);
            nextAction.play();
            if (currentAction) {
              currentAction.crossFadeTo(nextAction, 0.18, true);
            }
            currentAction = nextAction;
          }
          currentKey = nextKey;
        }
        if (currentAction) {
          currentAction.setEffectiveTimeScale(effectiveRate);
        }
        mixer.update(safeDt);

        // Compute desired interactive head/neck/chest look offsets
        const ambient = sampleOrganicGaze(gazeClock, seed, state);
        let desiredYaw = ambient.yaw;
        let desiredPitch = ambient.pitch;
        let desiredRoll = ambient.roll;

        // Apply world target glance when recently set (blending smoothly with ambient micro-glances)
        if (worldTargetVec && gazeClock - worldTargetLastSet < 0.6) {
          cloned.getWorldPosition(_tmpWorldPos);
          cloned.getWorldQuaternion(_tmpWorldQuat);
          const eyeHeight = (desiredHeight ?? 1.8) * 0.86;
          _tmpLocalDir.set(
            worldTargetVec.x - _tmpWorldPos.x,
            worldTargetVec.y - (_tmpWorldPos.y + eyeHeight),
            worldTargetVec.z - _tmpWorldPos.z,
          );
          const dist = _tmpLocalDir.length();
          if (dist > 0.35 && dist < 32) {
            _tmpLocalDir.applyQuaternion(_tmpWorldQuat.invert());
            const relYaw = Math.atan2(_tmpLocalDir.x, _tmpLocalDir.z);
            if (Math.abs(relYaw) < 1.95) {
              desiredYaw = THREE.MathUtils.clamp(relYaw, -0.74, 0.74) + ambient.yaw * 0.18;
              const horiz = Math.hypot(_tmpLocalDir.x, _tmpLocalDir.z) || 1;
              desiredPitch = THREE.MathUtils.clamp(-Math.atan2(_tmpLocalDir.y, horiz), -0.26, 0.24);
              desiredRoll = -desiredYaw * 0.05;
            }
          }
        } else if (externalYawOverride !== null && gazeClock - worldTargetLastSet < 0.6) {
          desiredYaw = externalYawOverride + ambient.yaw * 0.15;
          desiredPitch = externalPitchOverride ?? ambient.pitch;
          desiredRoll = -desiredYaw * 0.05;
        }

        const follow = Math.min(1, safeDt * 6.5);
        curYaw += (desiredYaw - curYaw) * follow;
        curPitch += (desiredPitch - curPitch) * follow;
        curRoll += (desiredRoll - curRoll) * follow;

        // Split rotation realistically across upper torso -> neck -> head
        const torsoBone = chestBone ?? spineBone;
        if (torsoBone) {
          _lookEuler.set(curPitch * 0.18, curYaw * 0.22, curRoll * 0.35, 'YXZ');
          _lookQuatA.setFromEuler(_lookEuler);
          torsoBone.quaternion.multiply(_lookQuatA);
        }
        if (neckBone) {
          _lookEuler.set(curPitch * 0.34, curYaw * 0.34, curRoll * 0.35, 'YXZ');
          _lookQuatA.setFromEuler(_lookEuler);
          neckBone.quaternion.multiply(_lookQuatA);
        }
        if (headBone) {
          const headShareYaw = neckBone ? 0.44 : 0.76;
          const headSharePitch = neckBone ? 0.48 : 0.82;
          _lookEuler.set(curPitch * headSharePitch, curYaw * headShareYaw, curRoll * 0.3, 'YXZ');
          _lookQuatB.setFromEuler(_lookEuler);
          headBone.quaternion.multiply(_lookQuatB);
        }
        return;
      }

      // Unrigged prop character (e.g. künefe tray carrier): stay grounded upright with subtle idle look sway
      const basePosY = desiredHeight !== undefined ? baseY : 0;
      cloned.position.y = basePosY;
      const ambient = sampleOrganicGaze(gazeClock, seed, state);
      const swayFollow = Math.min(1, safeDt * 4.5);
      curYaw += (ambient.yaw * 0.25 - curYaw) * swayFollow;
      cloned.rotation.set(0, curYaw, 0);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(cloned);
      }
      mountGroup.clear();
    },
  };

  return controller;
}

/**
 * Spawns a lightweight cloned instance of any of the Hatay Drive characters.
 * Rigged models (`female`, `male`, `traffic_officer`) and auto-rigged models
 * (`police_civilian`, `winter_char*`) play skeletal clips + interactive left/right head scanning.
 */
export async function spawnHatayNpcInstance(
  variant: HatayNpcVariant,
  options: HatayNpcSpawnOptions = {},
): Promise<{ mountGroup: THREE.Group; controller: ExternalCharacterController } | null> {
  const asset = await loadHatayNpcAsset(variant);
  if (!asset) return null;

  const cloned = cloneSkinned(asset.scene) as THREE.Group;
  const castShadow = options.castShadow ?? false;
  cloned.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      obj.frustumCulled = false;
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
      obj.userData.sharedNeighborhoodAsset = true;
    } else if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = true;
      obj.userData.sharedNeighborhoodAsset = true;
    }
  });

  const mountGroup = new THREE.Group();
  mountGroup.name = `hatay_npc_${variant}`;
  const isUnrigged = !asset.hasRiggedClips;
  const desiredHeight =
    options.targetHeight ??
    (isUnrigged || options.scale === undefined ? DEFAULT_VARIANT_HEIGHT[variant] : undefined);
  const baseScale =
    desiredHeight !== undefined
      ? desiredHeight / asset.nativeHeight
      : (options.scale ?? 1.0);
  const scale = Math.max(0.15, Math.min(4.0, baseScale));
  cloned.scale.setScalar(scale);
  const baseY = -asset.nativeMinY * scale + 0.02;
  if (desiredHeight !== undefined) {
    cloned.position.y = baseY;
  }
  if (options.forwardRotationY) {
    mountGroup.rotation.y = options.forwardRotationY;
  }
  mountGroup.add(cloned);

  const controller = createRiggedCharacterController({
    url: asset.url,
    cloned,
    mountGroup,
    clips: asset.clips,
    variantKey: variant,
    desiredHeight,
    baseY,
    phaseOffset: options.phaseOffset,
    initialState: options.initialState,
  });

  return { mountGroup, controller };
}

/**
 * Replaces a `CharacterRig`'s procedural body with a Drive cartoon character,
 * aligned to `-Z` forward so movement, steering, and camera orientation match naturally.
 */
export async function mountDriveCharacterOnRig(
  rig: CharacterRig,
  charId: CharacterId,
  options: {
    targetHeight?: number;
    initialState?: CharacterAnimationState;
    phaseOffset?: number;
    castShadow?: boolean;
    shouldAbort?: () => boolean;
  } = {},
): Promise<boolean> {
  const variant = getDriveVariantForCharacterId(charId);
  const built = await spawnHatayNpcInstance(variant, {
    targetHeight: options.targetHeight ?? DEFAULT_VARIANT_HEIGHT[variant],
    forwardRotationY: Math.PI,
    initialState: options.initialState ?? 'idle',
    phaseOffset: options.phaseOffset ?? Math.random(),
    castShadow: options.castShadow ?? false,
  });
  if (!built) return false;
  if (options.shouldAbort?.()) {
    built.controller.dispose();
    return false;
  }

  if (rig.externalModel) {
    rig.visual.remove(rig.externalModel.mountGroup);
    rig.externalModel.dispose();
    rig.externalModel = undefined;
  }
  for (const child of rig.visual.children) {
    child.visible = false;
  }
  rig.visual.add(built.mountGroup);
  rig.externalModel = built.controller;
  return true;
}
