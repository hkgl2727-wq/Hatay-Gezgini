import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EmergencyVehicleRig } from './freeRoamCivicProps';
import { sampleOrganicGaze, spawnHatayNpcInstance } from './hatayNpcRig';
import type { CharacterAnimationState, ExternalCharacterController } from './threeHelpers';

export type AntakyaExtraNodeName =
  | 'a101_market'
  | 'bim_market'
  | 'sok_market'
  | 'hatay_parliament'
  | 'ataturk_monument'
  | 'hatay_police_car'
  | 'hatay_traffic_police_car'
  | 'yunus_solo'
  | 'yunus_passenger';

export interface AntakyaExtrasPack {
  readonly url: string;
  readonly nodes: ReadonlyMap<AntakyaExtraNodeName, THREE.Object3D>;
}

const EXTRAS_URL = './models/scenes/antakya_extras.glb';

const ALL_EXTRA_NAMES: readonly AntakyaExtraNodeName[] = [
  'a101_market',
  'bim_market',
  'sok_market',
  'hatay_parliament',
  'ataturk_monument',
  'hatay_police_car',
  'hatay_traffic_police_car',
  'yunus_solo',
  'yunus_passenger',
];

let cachedPackPromise: Promise<AntakyaExtrasPack | null> | null = null;
let sharedBeaconGeo: THREE.SphereGeometry | null = null;
let sharedPoleGeo: THREE.CylinderGeometry | null = null;
let sharedPoleMat: THREE.MeshStandardMaterial | null = null;

function getSharedBeaconGeo(): THREE.SphereGeometry {
  if (!sharedBeaconGeo) {
    sharedBeaconGeo = new THREE.SphereGeometry(0.085, 8, 6);
    sharedBeaconGeo.userData.sharedNeighborhoodAsset = true;
  }
  return sharedBeaconGeo;
}

function getSharedPoleAssets(): {
  geo: THREE.CylinderGeometry;
  mat: THREE.MeshStandardMaterial;
} {
  if (!sharedPoleGeo) {
    sharedPoleGeo = new THREE.CylinderGeometry(0.016, 0.019, 0.62, 6);
    sharedPoleGeo.userData.sharedNeighborhoodAsset = true;
  }
  if (!sharedPoleMat) {
    sharedPoleMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.42,
      metalness: 0.65,
      envMapIntensity: 0.35,
    });
    sharedPoleMat.userData.sharedNeighborhoodAsset = true;
  }
  return { geo: sharedPoleGeo, mat: sharedPoleMat };
}

function makeLightbarBulb(hex: number, scaleX = 1, scaleY = 0.72, scaleZ = 0.85): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.1,
    envMapIntensity: 0.25,
  });
  const mesh = new THREE.Mesh(getSharedBeaconGeo(), mat);
  mesh.scale.set(scaleX, scaleY, scaleZ);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function tuneExtraMaterial(matName: string, mat: THREE.MeshStandardMaterial): void {
  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.map.anisotropy = 16;
    mat.map.needsUpdate = true;
  }
  if (mat.normalMap) {
    mat.normalMap.colorSpace = THREE.NoColorSpace;
    mat.normalMap.needsUpdate = true;
  }

  if (matName.includes('police_car') || matName.includes('traffic_car')) {
    mat.color.setHex(0xffffff);
    mat.roughness = 0.3;
    mat.metalness = 0.22;
    mat.envMapIntensity = 0.62;
    if (mat.normalMap) mat.normalScale.set(0.36, 0.36);
  } else if (matName.includes('yunus')) {
    mat.color.setHex(0xffffff);
    mat.roughness = 0.4;
    mat.metalness = 0.18;
    mat.envMapIntensity = 0.48;
    if (mat.normalMap) mat.normalScale.set(0.42, 0.42);
  } else if (matName.includes('ataturk')) {
    mat.color.setHex(0xffffff);
    mat.roughness = 0.62;
    mat.metalness = 0.16;
    mat.envMapIntensity = 0.4;
    if (mat.normalMap) mat.normalScale.set(0.55, 0.55);
  } else if (matName.includes('parliament')) {
    mat.color.setHex(0xfcf7ee);
    mat.roughness = 0.82;
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.22;
    if (mat.normalMap) mat.normalScale.set(0.5, 0.5);
  } else {
    // BİM, ŞOK, A101 market buildings — crisp bright signage & facades
    mat.color.setHex(0xffffff);
    mat.roughness = 0.78;
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.26;
    if (mat.normalMap) mat.normalScale.set(0.42, 0.42);
  }
  mat.needsUpdate = true;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function cloneGeometryBakedToFloat32(
  mesh: THREE.Mesh,
  stripSkinning = false,
): THREE.BufferGeometry {
  const geo = mesh.geometry.clone();
  for (const attrName of ['position', 'normal'] as const) {
    const attr = geo.getAttribute(attrName);
    if (!attr) continue;
    const isFloat32 =
      attr instanceof THREE.BufferAttribute &&
      attr.array instanceof Float32Array &&
      !attr.normalized;
    if (!isFloat32) {
      const f32 = new Float32Array(attr.count * attr.itemSize);
      for (let i = 0; i < attr.count; i++) {
        const o = i * attr.itemSize;
        f32[o] = attr.getX(i);
        if (attr.itemSize >= 2) f32[o + 1] = attr.getY(i);
        if (attr.itemSize >= 3) f32[o + 2] = attr.getZ(i);
      }
      geo.setAttribute(attrName, new THREE.Float32BufferAttribute(f32, attr.itemSize));
    }
  }
  if (stripSkinning) {
    geo.deleteAttribute('skinIndex');
    geo.deleteAttribute('skinWeight');
  }
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
}

/**
 * Wraps a static GLB node (`yunus_solo` or `yunus_passenger`) into a clean 2-bone SkinnedMesh
 * (`Root` + `Head` bone at exact neck pivot) so rider helmets/heads turn smoothly left & right
 * without distorting the motorcycle chassis, windshield, mirrors, or radio antenna.
 */
function buildHeadTurnYunusNode(
  src: THREE.Object3D,
  role: 'driver' | 'passenger',
): THREE.Group | null {
  let srcMesh: THREE.Mesh | null = null;
  src.traverse((o) => {
    if (o instanceof THREE.Mesh && !srcMesh) srcMesh = o;
  });
  if (!srcMesh) return null;
  const mesh = srcMesh as THREE.Mesh;

  src.updateMatrixWorld(true);
  const bakedGeo = cloneGeometryBakedToFloat32(mesh, true);

  const pos = bakedGeo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const headPivot =
    role === 'driver'
      ? new THREE.Vector3(0, 1.63, -0.21)
      : new THREE.Vector3(0, 1.64, -0.61);

  for (let i = 0; i < count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    let hw = 0;
    if (role === 'driver') {
      // Strictly isolate driver helmet & neck collar (excludes rear whip antenna & front windscreen)
      const inXZ =
        Math.abs(vx) <= 0.24 &&
        vz >= -0.45 &&
        vz <= 0.08;
      if (inXZ && vy >= 1.59) {
        hw = smoothstep01(1.59, 1.67, vy);
      }
    } else {
      if (vy >= 1.60) {
        hw = smoothstep01(1.60, 1.68, vy);
      }
    }

    const o = i * 4;
    if (hw > 1e-4) {
      skinIndices[o] = 1;
      skinWeights[o] = hw;
      skinIndices[o + 1] = 0;
      skinWeights[o + 1] = 1 - hw;
    } else {
      skinIndices[o] = 0;
      skinWeights[o] = 1;
    }
  }

  bakedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  bakedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  bakedGeo.userData.sharedNeighborhoodAsset = true;

  const rootBone = new THREE.Bone();
  rootBone.name = 'YunusRoot';
  const headBone = new THREE.Bone();
  headBone.name = role === 'driver' ? 'DriverHead' : 'PillionHead';
  headBone.position.copy(headPivot);
  rootBone.add(headBone);

  const skinned = new THREE.SkinnedMesh(bakedGeo, mesh.material);
  skinned.name = `${src.name || role}_skinned`;
  skinned.frustumCulled = false;
  skinned.castShadow = false;
  skinned.receiveShadow = true;
  skinned.userData.sharedNeighborhoodAsset = true;

  const grp = new THREE.Group();
  grp.name = src.name || role;
  grp.add(skinned);
  grp.add(rootBone);
  grp.updateMatrixWorld(true);
  skinned.bind(new THREE.Skeleton([rootBone, headBone]));
  return grp;
}

export function loadAntakyaExtrasPack(): Promise<AntakyaExtrasPack | null> {
  if (cachedPackPromise) return cachedPackPromise;

  cachedPackPromise = (async (): Promise<AntakyaExtrasPack | null> => {
    try {
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(EXTRAS_URL);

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
            tuneExtraMaterial(raw.name || obj.name || '', raw);
          }
        }
      });

      const nodes = new Map<AntakyaExtraNodeName, THREE.Object3D>();
      for (const name of ALL_EXTRA_NAMES) {
        const found = gltf.scene.getObjectByName(name);
        if (found) {
          if (name === 'yunus_solo') {
            nodes.set(name, buildHeadTurnYunusNode(found, 'driver') ?? found);
          } else if (name === 'yunus_passenger') {
            nodes.set(name, buildHeadTurnYunusNode(found, 'passenger') ?? found);
          } else {
            nodes.set(name, found);
          }
        }
      }

      if (nodes.size === 0) return null;
      return { url: EXTRAS_URL, nodes };
    } catch {
      return null;
    }
  })();

  return cachedPackPromise;
}

export function cloneAntakyaExtraMesh(
  pack: AntakyaExtrasPack,
  name: AntakyaExtraNodeName,
  options?: { castShadow?: boolean; receiveShadow?: boolean },
): THREE.Group | null {
  const src = pack.nodes.get(name);
  if (!src) return null;
  const clone = cloneSkinned(src) as THREE.Object3D;
  clone.updateMatrix();
  const castShadow = options?.castShadow ?? false;
  const receiveShadow = options?.receiveShadow ?? true;
  clone.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) {
      obj.frustumCulled = false;
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
      obj.userData.sharedNeighborhoodAsset = true;
    } else if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
      obj.userData.sharedNeighborhoodAsset = true;
    }
  });
  const wrapper = new THREE.Group();
  wrapper.name = `extra_${name}`;
  wrapper.add(clone);
  return wrapper;
}

export interface AntakyaVehicleVisual {
  readonly group: THREE.Group;
  readonly lightbarA: THREE.Mesh;
  readonly lightbarB: THREE.Mesh;
  readonly passengerMesh?: THREE.Object3D;
  readonly driverHeadBone?: THREE.Bone;
  readonly passengerHeadBone?: THREE.Bone;
  readonly updateRidersLook?: (
    simTimeSec: number,
    phaseSeed: number,
    options?: {
      checking?: boolean;
      turnBiasYaw?: number;
      driverBiasYaw?: number;
      pillionBiasYaw?: number;
    },
  ) => void;
}

/**
 * Builds an authentic Turkish Police (Renault Megane) or Traffic Police (Skoda Superb) visual
 * oriented forward along `+Z`, with pulsing red/blue roof lightbar bulbs.
 */
export function buildAntakyaPoliceCarVisual(
  pack: AntakyaExtrasPack,
  kind: 'police' | 'traffic_police',
): AntakyaVehicleVisual | null {
  const meshName: AntakyaExtraNodeName =
    kind === 'traffic_police' ? 'hatay_traffic_police_car' : 'hatay_police_car';
  const body = cloneAntakyaExtraMesh(pack, meshName, { castShadow: false, receiveShadow: true });
  if (!body) return null;

  const group = new THREE.Group();
  group.name = `antakya_vehicle_${kind}`;
  group.add(body);

  const lightbarA = makeLightbarBulb(0x3b82f6, 2.2, 0.55, 0.95);
  lightbarA.position.set(-0.32, 1.56, -0.06);
  group.add(lightbarA);

  const lightbarB = makeLightbarBulb(0xef4444, 2.2, 0.55, 0.95);
  lightbarB.position.set(0.32, 1.56, -0.06);
  group.add(lightbarB);

  return { group, lightbarA, lightbarB };
}

/**
 * Builds an authentic Turkish Yunus Police motorcycle visual (BMW R1250GS) oriented forward along `+Z`.
 * Supports both 1-rider (`riders = 1`) and 2-rider (`riders = 2`) configurations by cloning the
 * matching seated Yunus pillion passenger onto the rear saddle.
 */
export function buildAntakyaYunusVisual(
  pack: AntakyaExtrasPack,
  riders: 1 | 2,
): AntakyaVehicleVisual | null {
  const solo = cloneAntakyaExtraMesh(pack, 'yunus_solo', { castShadow: false, receiveShadow: true });
  if (!solo) return null;

  const group = new THREE.Group();
  group.name = riders === 2 ? 'antakya_yunus_duo' : 'antakya_yunus_solo';
  group.add(solo);

  let driverHeadBone: THREE.Bone | undefined;
  solo.traverse((o) => {
    if (o instanceof THREE.Bone && o.name === 'DriverHead') {
      driverHeadBone = o;
    }
  });

  let passengerMesh: THREE.Object3D | undefined;
  let passengerHeadBone: THREE.Bone | undefined;
  if (riders === 2) {
    const pass = cloneAntakyaExtraMesh(pack, 'yunus_passenger', {
      castShadow: false,
      receiveShadow: true,
    });
    if (pass) {
      group.add(pass);
      passengerMesh = pass;
      pass.traverse((o) => {
        if (o instanceof THREE.Bone && o.name === 'PillionHead') {
          passengerHeadBone = o;
        }
      });
    }
  }

  // Solid metallic rear beacon mast bridging the luggage rack to the elevated red/blue flasher
  const { geo, mat } = getSharedPoleAssets();
  const pole = new THREE.Mesh(geo, mat);
  pole.position.set(0, 1.18, -0.92);
  pole.userData.sharedNeighborhoodAsset = true;
  group.add(pole);

  const lightbarA = makeLightbarBulb(0x3b82f6, 1.05, 0.78, 1.05);
  lightbarA.position.set(-0.075, 1.5, -0.92);
  group.add(lightbarA);

  const lightbarB = makeLightbarBulb(0xef4444, 1.05, 0.78, 1.05);
  lightbarB.position.set(0.075, 1.5, -0.92);
  group.add(lightbarB);

  const updateRidersLook = (
    simTimeSec: number,
    phaseSeed: number,
    options?: {
      checking?: boolean;
      turnBiasYaw?: number;
      driverBiasYaw?: number;
      pillionBiasYaw?: number;
    },
  ): void => {
    const turnBias = THREE.MathUtils.clamp(options?.turnBiasYaw ?? 0, -0.45, 0.45);
    if (driverHeadBone) {
      const scan = sampleOrganicGaze(simTimeSec, phaseSeed * 0.13 + 0.17, 'idle');
      const dBias = options?.driverBiasYaw ?? turnBias;
      const yaw = THREE.MathUtils.clamp(scan.yaw * 0.78 + dBias, -0.68, 0.68);
      const pitch = THREE.MathUtils.clamp(scan.pitch * 0.75 + (options?.checking ? 0.04 : 0), -0.2, 0.18);
      driverHeadBone.rotation.set(pitch, yaw, -yaw * 0.06, 'YXZ');
    }
    if (passengerHeadBone && passengerMesh && passengerMesh.visible) {
      const pScan = sampleOrganicGaze(simTimeSec + 0.9, phaseSeed * 0.29 + 0.61, 'idle');
      const pBias = options?.pillionBiasYaw ?? turnBias * 0.6;
      const yaw = THREE.MathUtils.clamp(pScan.yaw * 0.88 + pBias, -0.74, 0.74);
      const pitch = THREE.MathUtils.clamp(pScan.pitch * 0.8, -0.2, 0.2);
      passengerHeadBone.rotation.set(pitch, yaw, -yaw * 0.06, 'YXZ');
    }
  };

  return {
    group,
    lightbarA,
    lightbarB,
    passengerMesh,
    driverHeadBone,
    passengerHeadBone,
    updateRidersLook,
  };
}

let cachedYunusHelmetGeo: THREE.BufferGeometry | null = null;
let cachedYunusHelmetMat: THREE.Material | null = null;
const cachedYunusSuitMaterials = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();

function getExtractedYunusHelmet(
  pack: AntakyaExtrasPack,
): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
  if (cachedYunusHelmetGeo && cachedYunusHelmetMat) {
    return { geometry: cachedYunusHelmetGeo, material: cachedYunusHelmetMat };
  }
  const passengerNode = pack.nodes.get('yunus_passenger');
  if (!passengerNode) return null;

  let srcMesh: THREE.Mesh | null = null;
  passengerNode.traverse((o) => {
    if (o instanceof THREE.Mesh && !srcMesh) srcMesh = o;
  });
  if (!srcMesh) return null;
  const mesh = srcMesh as THREE.Mesh;

  passengerNode.updateMatrixWorld(true);
  const fullGeo = cloneGeometryBakedToFloat32(mesh, true);
  const posAttr = fullGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = fullGeo.attributes.normal as THREE.BufferAttribute | undefined;
  const uvAttr = fullGeo.attributes.uv as THREE.BufferAttribute | undefined;
  const indexAttr = fullGeo.index;
  if (!indexAttr) return null;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const remap = new Map<number, number>();
  const helmetMinY = 1.65;
  const helmetScale = 0.84;

  const keepVertex = (origIdx: number): boolean => {
    return posAttr.getY(origIdx) >= helmetMinY;
  };
  const copyVertex = (origIdx: number): number => {
    const existing = remap.get(origIdx);
    if (existing !== undefined) return existing;
    const newIdx = positions.length / 3;
    remap.set(origIdx, newIdx);
    const x = posAttr.getX(origIdx) * helmetScale;
    const y = (posAttr.getY(origIdx) - helmetMinY) * helmetScale;
    const z = (posAttr.getZ(origIdx) + 0.64 - 0.012) * helmetScale;
    positions.push(x, y, z);
    if (normAttr) {
      normals.push(normAttr.getX(origIdx), normAttr.getY(origIdx), normAttr.getZ(origIdx));
    }
    if (uvAttr) {
      uvs.push(uvAttr.getX(origIdx), uvAttr.getY(origIdx));
    }
    return newIdx;
  };

  for (let i = 0; i < indexAttr.count; i += 3) {
    const a = indexAttr.getX(i);
    const b = indexAttr.getX(i + 1);
    const c = indexAttr.getX(i + 2);
    if (!keepVertex(a) || !keepVertex(b) || !keepVertex(c)) continue;
    indices.push(copyVertex(a), copyVertex(b), copyVertex(c));
  }
  if (indices.length < 30) return null;

  const helmetGeo = new THREE.BufferGeometry();
  helmetGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length === positions.length) {
    helmetGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  } else {
    helmetGeo.computeVertexNormals();
  }
  if (uvs.length > 0) {
    helmetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  }
  helmetGeo.setIndex(indices);
  helmetGeo.userData.sharedNeighborhoodAsset = true;

  cachedYunusHelmetGeo = helmetGeo;
  cachedYunusHelmetMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return { geometry: cachedYunusHelmetGeo, material: cachedYunusHelmetMat };
}

function getYunusRecoloredSuitMaterial(
  origMat: THREE.Material,
): THREE.MeshStandardMaterial {
  const cached = cachedYunusSuitMaterials.get(origMat);
  if (cached) return cached;

  const std = origMat instanceof THREE.MeshStandardMaterial ? origMat.clone() : new THREE.MeshStandardMaterial();
  std.name = 'mat_yunus_standing_suit';
  std.roughness = 0.56;
  std.metalness = 0.14;
  std.userData.sharedNeighborhoodAsset = true;

  const srcMap = std.map;
  const srcImg = srcMap?.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (srcMap && srcImg && typeof document !== 'undefined') {
    const w = srcImg.width || 512;
    const h = srcImg.height || 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(srcImg, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = r * 0.299 + g * 0.587 + b * 0.114;

        // Recolor fluorescent yellow/lime traffic vest -> Turkish Yunus crimson-red chest armor
        if (g > 95 && g > b * 1.25 && r > 75) {
          d[i] = Math.min(255, Math.round(lum * 1.18 + 38));
          d[i + 1] = Math.round(lum * 0.16);
          d[i + 2] = Math.round(lum * 0.18);
        } else if (b > r * 1.12 && b > 42) {
          // Recolor navy police uniform -> Yunus charcoal-black armored riding suit
          d[i] = Math.round(lum * 0.28 + 8);
          d[i + 1] = Math.round(lum * 0.30 + 10);
          d[i + 2] = Math.round(lum * 0.35 + 14);
        } else if (r > 180 && g > 180 && b > 180) {
          // Darken white cap highlights just under the helmet collar
          d[i] = Math.round(lum * 0.25);
          d[i + 1] = Math.round(lum * 0.26);
          d[i + 2] = Math.round(lum * 0.28);
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const newTex = new THREE.CanvasTexture(canvas);
      newTex.colorSpace = THREE.SRGBColorSpace;
      newTex.flipY = srcMap.flipY;
      newTex.wrapS = srcMap.wrapS;
      newTex.wrapT = srcMap.wrapT;
      newTex.needsUpdate = true;
      newTex.userData.sharedNeighborhoodAsset = true;
      std.map = newTex;
    }
  }
  std.needsUpdate = true;
  cachedYunusSuitMaterials.set(origMat, std);
  return std;
}

/**
 * Spawns an authentic dismounted Yunus Police officer using the solid rigged humanoid
 * skeleton dressed in the Yunus crimson/black armored suit and wearing the real GLB
 * `yunus_passenger` motorcycle helmet mounted onto its `Head` bone.
 */
export async function buildStandingYunusOfficer(
  pack: AntakyaExtrasPack,
  options: {
    targetHeight?: number;
    initialState?: CharacterAnimationState;
    phaseOffset?: number;
  } = {},
): Promise<{ mountGroup: THREE.Group; controller: ExternalCharacterController } | null> {
  const built = await spawnHatayNpcInstance('traffic_officer', {
    targetHeight: options.targetHeight ?? 1.84,
    initialState: options.initialState ?? 'idle',
    phaseOffset: options.phaseOffset,
    castShadow: false,
  });
  if (!built) return null;

  built.mountGroup.name = 'hatay_yunus_dismounted';

  const helmet = getExtractedYunusHelmet(pack);
  let headBone: THREE.Bone | null = null;
  let bodyMesh: THREE.SkinnedMesh | null = null;

  built.mountGroup.traverse((obj) => {
    if (obj instanceof THREE.Bone && obj.name === 'Head' && !headBone) {
      headBone = obj;
    } else if (obj instanceof THREE.SkinnedMesh && !bodyMesh) {
      bodyMesh = obj;
    }
  });

  if (bodyMesh) {
    const skinned = bodyMesh as THREE.SkinnedMesh;
    const origMat = Array.isArray(skinned.material) ? skinned.material[0] : skinned.material;
    if (origMat) {
      skinned.material = getYunusRecoloredSuitMaterial(origMat);
    }

    // Tuck original white police cap/head geometry smoothly inside the real Yunus helmet
    if (headBone) {
      const headIdx = skinned.skeleton.bones.indexOf(headBone);
      if (headIdx >= 0) {
        const g = skinned.geometry.clone();
        const pos = g.attributes.position as THREE.BufferAttribute;
        const isFloat32 =
          pos instanceof THREE.BufferAttribute &&
          pos.array instanceof Float32Array &&
          !pos.normalized;
        if (!isFloat32) {
          const f32 = new Float32Array(pos.count * 3);
          for (let i = 0; i < pos.count; i++) {
            f32[i * 3] = pos.getX(i);
            f32[i * 3 + 1] = pos.getY(i);
            f32[i * 3 + 2] = pos.getZ(i);
          }
          g.setAttribute('position', new THREE.Float32BufferAttribute(f32, 3));
        }
        const fPos = g.attributes.position as THREE.BufferAttribute;
        const sIdx = g.attributes.skinIndex as THREE.BufferAttribute | undefined;
        const sW = g.attributes.skinWeight as THREE.BufferAttribute | undefined;
        if (sIdx && sW) {
          let sumY = 0;
          let countH = 0;
          const headWeights = new Float32Array(fPos.count);
          for (let i = 0; i < fPos.count; i++) {
            let hw = 0;
            for (let k = 0; k < 4; k++) {
              const bi =
                k === 0
                  ? sIdx.getX(i)
                  : k === 1
                    ? sIdx.getY(i)
                    : k === 2
                      ? sIdx.getZ(i)
                      : sIdx.getW(i);
              if (bi === headIdx) {
                hw +=
                  k === 0
                    ? sW.getX(i)
                    : k === 1
                      ? sW.getY(i)
                      : k === 2
                        ? sW.getZ(i)
                        : sW.getW(i);
              }
            }
            headWeights[i] = hw;
            if (hw > 0.35) {
              sumY += fPos.getY(i);
              countH++;
            }
          }
          const headCenterY = countH > 0 ? sumY / countH : 0.72;
          for (let i = 0; i < fPos.count; i++) {
            const hw = headWeights[i];
            if (hw > 0.12) {
              const shrink = 1 - Math.min(1, hw) * 0.45;
              const vy = fPos.getY(i);
              fPos.setXYZ(
                i,
                fPos.getX(i) * shrink,
                headCenterY + (vy - headCenterY) * shrink,
                fPos.getZ(i) * shrink,
              );
            }
          }
          fPos.needsUpdate = true;
        }
        g.userData.sharedNeighborhoodAsset = true;
        skinned.geometry = g;
      }
    }
  }

  if (headBone && helmet) {
    const hMesh = new THREE.Mesh(helmet.geometry, helmet.material);
    hMesh.name = 'YunusHelmet';
    hMesh.position.set(0, -0.075, 0.01);
    hMesh.castShadow = false;
    hMesh.receiveShadow = true;
    hMesh.userData.sharedNeighborhoodAsset = true;
    (headBone as THREE.Bone).add(hMesh);
  }

  return built;
}

/**
 * Replaces a procedural or Kenney `EmergencyVehicleRig` visual slot with an authentic Antakya
 * vehicle GLB while preserving existing siren lightbar flashing and drivable/traffic hooks.
 */
export function applyAntakyaVehicleVisualToRig(
  rig: EmergencyVehicleRig,
  visual: AntakyaVehicleVisual,
): void {
  for (const wheel of rig.wheels) {
    if (wheel.parent && wheel.parent !== rig.bodySlot) {
      wheel.parent.remove(wheel);
    }
  }
  rig.wheels = [];
  rig.bodySlot.clear();
  rig.bodySlot.add(visual.group);
  rig.lightbarA = visual.lightbarA;
  rig.lightbarB = visual.lightbarB;
  rig.isCustomMesh = true;
}

/* -------------------------------------------------------------------------- */
/* Batch 2 (Free Roam extras v2): Signpost, Fire Truck, Green Bus, Ambulance, */
/* Minibus, and Togg T10X                                                     */
/* -------------------------------------------------------------------------- */

export type AntakyaExtraV2NodeName =
  | 'direction_signpost'
  | 'fire_truck'
  | 'green_bus'
  | 'hospital_ambulance'
  | 'minibus'
  | 'togg_t10x';

export interface AntakyaExtrasV2Pack {
  readonly url: string;
  readonly nodes: ReadonlyMap<AntakyaExtraV2NodeName, THREE.Object3D>;
}

const EXTRAS_V2_URL = './models/scenes/antakya_extras_v2.glb';

const ALL_EXTRA_V2_NAMES: readonly AntakyaExtraV2NodeName[] = [
  'direction_signpost',
  'fire_truck',
  'green_bus',
  'hospital_ambulance',
  'minibus',
  'togg_t10x',
];

let cachedV2PackPromise: Promise<AntakyaExtrasV2Pack | null> | null = null;

function tuneExtraV2Material(matName: string, mat: THREE.MeshStandardMaterial): void {
  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.map.anisotropy = 4;
    mat.map.needsUpdate = true;
  }
  if (mat.normalMap) {
    mat.normalMap.colorSpace = THREE.NoColorSpace;
    mat.normalMap.needsUpdate = true;
  }
  if (matName.includes('signpost')) {
    mat.color.setHex(0xf2ece2);
    mat.roughness = 0.74;
    mat.metalness = 0.04;
    mat.envMapIntensity = 0.25;
    if (mat.normalMap) mat.normalScale.set(0.45, 0.45);
  } else if (matName.includes('togg')) {
    mat.color.setHex(0xf7f7f7);
    mat.roughness = 0.34;
    mat.metalness = 0.22;
    mat.envMapIntensity = 0.5;
    if (mat.normalMap) mat.normalScale.set(0.28, 0.28);
  } else if (matName.includes('green_bus')) {
    mat.color.setHex(0xf8f8f5);
    mat.roughness = 0.44;
    mat.metalness = 0.12;
    mat.envMapIntensity = 0.42;
  } else {
    mat.color.setHex(0xf5f2ed);
    mat.roughness = 0.42;
    mat.metalness = 0.14;
    mat.envMapIntensity = 0.38;
    if (mat.normalMap) mat.normalScale.set(0.32, 0.32);
  }
  mat.needsUpdate = true;
}

/**
 * Loads the optimized offline `antakya_extras_v2.glb` pack once using MeshoptDecoder.
 * All geometries/materials are marked `sharedNeighborhoodAsset` for zero-duplication cloning.
 */
export function loadAntakyaExtrasV2Pack(): Promise<AntakyaExtrasV2Pack | null> {
  if (cachedV2PackPromise) return cachedV2PackPromise;

  cachedV2PackPromise = (async (): Promise<AntakyaExtrasV2Pack | null> => {
    try {
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(EXTRAS_V2_URL);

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
            tuneExtraV2Material(raw.name || obj.name || '', raw);
          }
        }
      });

      const nodes = new Map<AntakyaExtraV2NodeName, THREE.Object3D>();
      for (const name of ALL_EXTRA_V2_NAMES) {
        const found = gltf.scene.getObjectByName(name);
        if (found) {
          nodes.set(name, found);
        }
      }

      if (nodes.size === 0) return null;
      return { url: EXTRAS_V2_URL, nodes };
    } catch {
      return null;
    }
  })();

  return cachedV2PackPromise;
}

export function cloneAntakyaExtraV2Mesh(
  pack: AntakyaExtrasV2Pack,
  name: AntakyaExtraV2NodeName,
  options?: { castShadow?: boolean; receiveShadow?: boolean },
): THREE.Group | null {
  const src = pack.nodes.get(name);
  if (!src) return null;
  const clone = src.clone(true);
  clone.updateMatrix();
  const castShadow = options?.castShadow ?? false;
  const receiveShadow = options?.receiveShadow ?? true;
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
      obj.userData.sharedNeighborhoodAsset = true;
    }
  });
  const wrapper = new THREE.Group();
  wrapper.name = `extra_v2_${name}`;
  wrapper.add(clone);
  return wrapper;
}

export interface AntakyaV2VehicleVisual {
  readonly group: THREE.Group;
  readonly lightbarA?: THREE.Mesh;
  readonly lightbarB?: THREE.Mesh;
}

/**
 * Builds an authentic Free Roam vehicle visual from `antakya_extras_v2.glb`
 * oriented forward along `+Z`, with pulsing red/blue roof beacons on Fire Truck & Ambulance.
 */
export function buildAntakyaV2VehicleVisual(
  pack: AntakyaExtrasV2Pack,
  kind: 'fire_truck' | 'green_bus' | 'hospital_ambulance' | 'minibus' | 'togg_t10x',
): AntakyaV2VehicleVisual | null {
  const body = cloneAntakyaExtraV2Mesh(pack, kind, { castShadow: false, receiveShadow: true });
  if (!body) return null;

  const group = new THREE.Group();
  group.name = `antakya_v2_${kind}`;
  group.add(body);

  if (kind === 'fire_truck') {
    const lightbarA = makeLightbarBulb(0x3b82f6, 2.8, 0.72, 1.05);
    lightbarA.position.set(-0.58, 3.06, 1.98);
    group.add(lightbarA);
    const lightbarB = makeLightbarBulb(0xef4444, 2.8, 0.72, 1.05);
    lightbarB.position.set(0.58, 3.06, 1.98);
    group.add(lightbarB);
    return { group, lightbarA, lightbarB };
  }

  if (kind === 'hospital_ambulance') {
    const lightbarA = makeLightbarBulb(0x3b82f6, 2.5, 0.65, 1.0);
    lightbarA.position.set(-0.48, 2.74, 1.12);
    group.add(lightbarA);
    const lightbarB = makeLightbarBulb(0xef4444, 2.5, 0.65, 1.0);
    lightbarB.position.set(0.48, 2.74, 1.12);
    group.add(lightbarB);
    return { group, lightbarA, lightbarB };
  }

  return { group };
}

export function applyAntakyaV2VehicleVisualToRig(
  rig: EmergencyVehicleRig,
  visual: AntakyaV2VehicleVisual,
): void {
  for (const wheel of rig.wheels) {
    if (wheel.parent && wheel.parent !== rig.bodySlot) {
      wheel.parent.remove(wheel);
    }
  }
  rig.wheels = [];
  rig.bodySlot.clear();
  rig.bodySlot.add(visual.group);
  rig.lightbarA = visual.lightbarA;
  rig.lightbarB = visual.lightbarB;
  rig.isCustomMesh = true;
}
