import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { EmergencyVehicleRig } from './freeRoamCivicProps';

export type DriveVehicleKind = 'ford_transit' | 'nissan_qashqai' | 'toyota_supra_mk4';

export interface DriveVehiclesPack {
  readonly scenes: ReadonlyMap<DriveVehicleKind | 'hatay_tram', THREE.Group>;
  readonly bounds: ReadonlyMap<DriveVehicleKind | 'hatay_tram', { size: THREE.Vector3; minY: number; center: THREE.Vector3 }>;
}

const VEHICLE_URLS: Record<DriveVehicleKind | 'hatay_tram', string> = {
  ford_transit: './models/vehicles/ford_transit.glb',
  nissan_qashqai: './models/vehicles/nissan_qashqai.glb',
  toyota_supra_mk4: './models/vehicles/toyota_supra_mk4.glb',
  hatay_tram: './models/vehicles/hatay_tram.glb',
};

/**
 * Target real-world lengths (meters) matched to Antakya road lanes and existing Togg T10X SUV.
 * Verified on contact sheet: all 4 Drive vehicle GLBs have their long axis along X,
 * with car noses pointing toward `-X`, so rotating `+Math.PI / 2` around Y aligns noses to `+Z`.
 */
const VEHICLE_TARGET_LENGTH: Record<DriveVehicleKind | 'hatay_tram', number> = {
  ford_transit: 5.15,
  nissan_qashqai: 4.48,
  toyota_supra_mk4: 4.56,
  hatay_tram: 18.8,
};

let cachedPackPromise: Promise<DriveVehiclesPack | null> | null = null;

function tuneDriveVehicleMaterial(kind: DriveVehicleKind | 'hatay_tram', mat: THREE.MeshStandardMaterial): void {
  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.map.anisotropy = 16;
    mat.map.needsUpdate = true;
  }
  if (mat.normalMap) {
    mat.normalMap.colorSpace = THREE.NoColorSpace;
    mat.normalMap.needsUpdate = true;
    mat.normalScale.set(0.36, 0.36);
  }
  mat.color.setHex(0xffffff);
  if (kind === 'toyota_supra_mk4') {
    mat.roughness = 0.22;
    mat.metalness = 0.3;
    mat.envMapIntensity = 0.72;
  } else if (kind === 'nissan_qashqai') {
    mat.roughness = 0.28;
    mat.metalness = 0.28;
    mat.envMapIntensity = 0.65;
  } else if (kind === 'ford_transit') {
    mat.roughness = 0.38;
    mat.metalness = 0.16;
    mat.envMapIntensity = 0.5;
  } else {
    mat.roughness = 0.34;
    mat.metalness = 0.2;
    mat.envMapIntensity = 0.54;
  }
  mat.needsUpdate = true;
}

export function loadDriveVehiclesPack(): Promise<DriveVehiclesPack | null> {
  if (cachedPackPromise) return cachedPackPromise;
  cachedPackPromise = (async (): Promise<DriveVehiclesPack | null> => {
    await MeshoptDecoder.ready;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const scenes = new Map<DriveVehicleKind | 'hatay_tram', THREE.Group>();
    const bounds = new Map<
      DriveVehicleKind | 'hatay_tram',
      { size: THREE.Vector3; minY: number; center: THREE.Vector3 }
    >();

    const entries = Object.entries(VEHICLE_URLS) as Array<[DriveVehicleKind | 'hatay_tram', string]>;
    await Promise.all(
      entries.map(async ([kind, url]) => {
        try {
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
                tuneDriveVehicleMaterial(kind, raw);
              }
            }
          });
          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          if (size.x > 0.05 && Number.isFinite(size.x)) {
            scenes.set(kind, gltf.scene);
            bounds.set(kind, { size, minY: box.min.y, center });
          }
        } catch {
          // Leave missing vehicle out gracefully
        }
      }),
    );

    if (scenes.size === 0) return null;
    return { scenes, bounds };
  })();
  return cachedPackPromise;
}

export function buildDriveVehicleVisual(
  pack: DriveVehiclesPack,
  kind: DriveVehicleKind,
): { group: THREE.Group } | null {
  const src = pack.scenes.get(kind);
  const b = pack.bounds.get(kind);
  if (!src || !b) return null;

  const clone = src.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      obj.userData.sharedNeighborhoodAsset = true;
    }
  });

  const longAxis = Math.max(b.size.x, b.size.z);
  const scale = VEHICLE_TARGET_LENGTH[kind] / longAxis;

  // Center XZ, ground bottom flush at Y=0, rotate +PI/2 so `-X` front nose aligns with `+Z` forward
  clone.scale.setScalar(scale);
  clone.position.set(-b.center.x * scale, -b.minY * scale, -b.center.z * scale);

  const orientPivot = new THREE.Group();
  orientPivot.name = `drive_vehicle_${kind}`;
  orientPivot.rotation.y = Math.PI / 2;
  orientPivot.add(clone);

  const wrapper = new THREE.Group();
  wrapper.name = `drive_vehicle_wrap_${kind}`;
  wrapper.add(orientPivot);
  return { group: wrapper };
}

export function applyDriveVehicleVisualToRig(
  rig: EmergencyVehicleRig,
  visual: { group: THREE.Group },
): void {
  for (const wheel of rig.wheels) {
    if (wheel.parent && wheel.parent !== rig.bodySlot) {
      wheel.parent.remove(wheel);
    }
  }
  rig.wheels = [];
  rig.bodySlot.clear();
  rig.bodySlot.add(visual.group);
  rig.lightbarA = undefined;
  rig.lightbarB = undefined;
  rig.isCustomMesh = true;
}

/**
 * Builds the new Hatay Tram GLB oriented along the X axis to sit directly on Gündüz Caddesi rails.
 */
export function buildDriveTramVisual(pack: DriveVehiclesPack): THREE.Group | null {
  const src = pack.scenes.get('hatay_tram');
  const b = pack.bounds.get('hatay_tram');
  if (!src || !b) return null;

  const clone = src.clone(true);
  clone.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
      obj.userData.sharedNeighborhoodAsset = true;
    }
  });

  const scale = VEHICLE_TARGET_LENGTH.hatay_tram / Math.max(b.size.x, 0.1);
  clone.scale.setScalar(scale);
  clone.position.set(-b.center.x * scale, -b.minY * scale + 0.04, -b.center.z * scale);

  const group = new THREE.Group();
  group.name = 'drive_hatay_tram';
  group.add(clone);
  return group;
}

export const DRIVE_VEHICLE_LABELS: Record<DriveVehicleKind, string> = {
  ford_transit: 'Ford Transit (Beyaz Ticari Van)',
  nissan_qashqai: 'Nissan Qashqai SUV (Metalik Mavi)',
  toyota_supra_mk4: 'Toyota Supra MK4 (Kırmızı Spor)',
};
