import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  DEFAULT_NEIGHBORHOOD_SCENE_ID,
  getNeighborhoodScene,
  type ArchetypeId,
  type NeighborhoodPlacement,
  type NeighborhoodSceneDef,
} from './neighborhoodLayout';

export interface ArchetypePrimitive {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly materialName: string;
  readonly localMatrix: THREE.Matrix4;
  readonly isWall: boolean;
  readonly isFoliage: boolean;
  readonly isEmissive: boolean;
}

export interface ArchetypeTemplate {
  readonly id: ArchetypeId;
  readonly primitives: readonly ArchetypePrimitive[];
  readonly size: THREE.Vector3;
}

export interface LoadedNeighborhoodPack {
  readonly def: NeighborhoodSceneDef;
  readonly templates: ReadonlyMap<string, ArchetypeTemplate>;
  readonly materials: ReadonlyMap<string, THREE.MeshStandardMaterial>;
  readonly emissiveMaterials: {
    readonly billboards: THREE.MeshStandardMaterial | null;
    readonly streetLights: THREE.MeshStandardMaterial | null;
    readonly signalLight: THREE.MeshStandardMaterial | null;
  };
  readonly sharedGeometries: ReadonlySet<THREE.BufferGeometry>;
  readonly sharedMaterials: ReadonlySet<THREE.Material>;
}

const packPromiseCache = new Map<string, Promise<LoadedNeighborhoodPack | null>>();

const _dummy = new THREE.Object3D();
const _matA = new THREE.Matrix4();
const _matB = new THREE.Matrix4();
const _tmpColor = new THREE.Color();
const _wallDayTint = new THREE.Color(0xd6d0c6);
const _snowWallTint = new THREE.Color(0xdce7f5);
const _wetTint = new THREE.Color(0xaab4c2);

const REPEAT_WRAP_MATERIALS = new Set([
  'Wall_0',
  'Wall_1',
  'Wall_2',
  'Wall_3',
  'Wall_4',
  'Wall_5',
  'Modular_Road',
  'Window',
  'Billboards',
  'Bark_Mat',
]);

const WALL_MATERIALS = new Set([
  'Wall_0',
  'Wall_1',
  'Wall_2',
  'Wall_3',
  'Wall_4',
  'Wall_5',
  'mat_habibi_mosque',
  'mat_hatay_bldg_1',
  'mat_kurtulus',
]);
const ANTAKYA_STONE_MATERIALS = new Set([
  'mat_habibi_mosque',
  'mat_hatay_bldg_1',
  'mat_kurtulus',
  'mat_stone_road',
]);
const FOLIAGE_MATERIALS = new Set(['Low_PolyPlant', 'Cluster_Mat']);

function normalizeMaterial(
  raw: THREE.Material,
  maxAnisotropy: number,
  outMaterials: Map<string, THREE.MeshStandardMaterial>,
): THREE.MeshStandardMaterial {
  const matName = raw.name || 'Wall_1';
  const existing = outMaterials.get(matName);
  if (existing) return existing;

  let std: THREE.MeshStandardMaterial;
  if (raw instanceof THREE.MeshStandardMaterial) {
    std = raw;
  } else {
    std = new THREE.MeshStandardMaterial({ color: 0xd8d2c7, roughness: 0.86, metalness: 0.0 });
    std.name = matName;
  }

  const aniso = Math.max(1, Math.min(4, maxAnisotropy));
  const shouldRepeat = REPEAT_WRAP_MATERIALS.has(matName);

  const configureTex = (tex: THREE.Texture | null | undefined, isColor: boolean): void => {
    if (!tex) return;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (shouldRepeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
  };

  configureTex(std.map, true);
  configureTex(std.emissiveMap, true);
  configureTex(std.normalMap, false);
  configureTex(std.roughnessMap, false);
  configureTex(std.metalnessMap, false);
  configureTex(std.aoMap, false);

  if (std.map) {
    std.color.setHex(0xffffff);
  }

  if (ANTAKYA_STONE_MATERIALS.has(matName)) {
    // Crisp sunlit Antakya cut-limestone shading with clean contrast
    std.color.setHex(matName === 'mat_stone_road' ? 0xd2c3ab : 0xf7f0e4);
    std.metalness = 0.0;
    std.roughness = matName === 'mat_stone_road' ? 0.86 : 0.84;
    std.envMapIntensity = matName === 'mat_stone_road' ? 0.1 : 0.16;
    if (std.normalMap) std.normalScale.set(1.0, 1.0);
  } else if (WALL_MATERIALS.has(matName)) {
    std.color.copy(_wallDayTint);
    std.metalness = 0.0;
    std.roughness = Math.max(0.92, std.roughness);
    std.envMapIntensity = 0.08;
    if (std.normalMap) std.normalScale.set(0.95, 0.95);
  } else if (matName === 'Modular_Road') {
    std.color.setHex(0xd8dadf);
    std.metalness = 0.02;
    std.roughness = 0.9;
    std.envMapIntensity = 0.22;
  } else if (matName === 'Window') {
    std.color.setHex(0xdce2ea);
    std.metalness = Math.min(0.18, std.metalness);
    std.roughness = 0.36;
    std.envMapIntensity = 0.44;
  } else if (matName === 'Billboards') {
    std.color.setHex(0xf4f2ee);
    std.metalness = 0.0;
    std.roughness = 0.58;
    std.envMapIntensity = 0.22;
    if (std.emissiveMap) {
      std.emissive.setHex(0xffffff);
      std.emissiveIntensity = 0.48;
    }
  } else if (matName === 'streetLights:lightColors') {
    std.metalness = 0.16;
    std.roughness = 0.48;
    std.envMapIntensity = 0.34;
    if (std.emissiveMap) {
      std.emissive.setHex(0xfff4d6);
      std.emissiveIntensity = 0.85;
    }
  } else if (matName === 'Light') {
    std.metalness = 0.1;
    std.roughness = 0.45;
    std.envMapIntensity = 0.3;
    if (std.emissiveMap) {
      std.emissive.setHex(0xffffff);
      std.emissiveIntensity = 0.95;
    }
  } else if (FOLIAGE_MATERIALS.has(matName)) {
    std.color.setHex(0xffffff);
    std.metalness = 0.0;
    std.roughness = 0.86;
    std.envMapIntensity = 0.22;
    std.transparent = false;
    std.alphaTest = 0.42;
    std.depthWrite = true;
    std.side = THREE.DoubleSide;
  } else if (matName === 'Bark_Mat') {
    std.color.setHex(0xe0dad2);
    std.metalness = 0.0;
    std.roughness = 0.92;
    std.envMapIntensity = 0.16;
    if (std.normalMap) std.normalScale.set(0.95, 0.95);
  } else if (matName === 'Standard_00FD5B') {
    std.metalness = 0.45;
    std.roughness = 0.36;
    std.envMapIntensity = 0.65;
  } else if (matName === 'AC') {
    std.color.setHex(0xe2e0da);
    std.metalness = 0.14;
    std.roughness = 0.65;
    std.envMapIntensity = 0.24;
  } else {
    std.metalness = Math.min(0.2, std.metalness);
    std.roughness = Math.max(0.58, std.roughness);
    std.envMapIntensity = 0.26;
  }

  std.userData.sharedNeighborhoodAsset = true;
  std.userData.baseRoughness = std.roughness;
  std.needsUpdate = true;
  outMaterials.set(matName, std);
  return std;
}

/**
 * Loads and caches an optimized neighborhood GLB pack (100% offline, with bundled MeshoptDecoder).
 */
export function loadNeighborhoodPack(
  sceneId: string = DEFAULT_NEIGHBORHOOD_SCENE_ID,
  maxAnisotropy = 4,
): Promise<LoadedNeighborhoodPack | null> {
  const def = getNeighborhoodScene(sceneId);
  const existing = packPromiseCache.get(def.id);
  if (existing) return existing;

  const promise = (async (): Promise<LoadedNeighborhoodPack | null> => {
    try {
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.loadAsync(def.glbUrl);

      gltf.scene.updateMatrixWorld(true);
      const rootInv = new THREE.Matrix4().copy(gltf.scene.matrixWorld).invert();

      const materials = new Map<string, THREE.MeshStandardMaterial>();
      const templates = new Map<string, ArchetypeTemplate>();
      const sharedGeometries = new Set<THREE.BufferGeometry>();
      const sharedMaterials = new Set<THREE.Material>();

      const tmpBox = new THREE.Box3();
      const meshBox = new THREE.Box3();

      for (const topNode of gltf.scene.children) {
        const archName = topNode.name as ArchetypeId;
        if (!archName || !(archName in def.archetypes)) continue;

        const primitives: ArchetypePrimitive[] = [];
        tmpBox.makeEmpty();

        topNode.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const geo = child.geometry as THREE.BufferGeometry | undefined;
          if (!geo || !geo.attributes.position) return;

          if (!geo.boundingBox) geo.computeBoundingBox();
          if (!geo.boundingSphere) geo.computeBoundingSphere();
          geo.userData.sharedNeighborhoodAsset = true;
          sharedGeometries.add(geo);

          const rawMat = Array.isArray(child.material) ? child.material[0] : child.material;
          if (!rawMat) return;
          const mat = normalizeMaterial(rawMat, maxAnisotropy, materials);
          sharedMaterials.add(mat);

          // Preserve node scale/translation inserted by KHR_mesh_quantization
          const localMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, child.matrixWorld);
          if (geo.boundingBox) {
            meshBox.copy(geo.boundingBox).applyMatrix4(localMatrix);
            tmpBox.union(meshBox);
          }

          const mName = mat.name || 'Wall_1';
          primitives.push({
            geometry: geo,
            material: mat,
            materialName: mName,
            localMatrix,
            isWall: WALL_MATERIALS.has(mName),
            isFoliage: FOLIAGE_MATERIALS.has(mName),
            isEmissive: mName === 'Billboards' || mName === 'streetLights:lightColors' || mName === 'Light',
          });
        });

        if (primitives.length === 0) continue;

        // Guarantee exact bottom-center grounding (min.y === 0) unless pack preserves baked Y pivots
        // (antakya_hatay buries plinth/road skirts slightly below y=0 so flat surfaces sit flush at y=0).
        const size = new THREE.Vector3();
        if (!tmpBox.isEmpty()) {
          tmpBox.getSize(size);
          if (!def.preservePivotY) {
            const centerX = (tmpBox.min.x + tmpBox.max.x) * 0.5;
            const centerZ = (tmpBox.min.z + tmpBox.max.z) * 0.5;
            const minY = tmpBox.min.y;
            if (Math.abs(centerX) > 0.01 || Math.abs(minY) > 0.005 || Math.abs(centerZ) > 0.01) {
              const fix = new THREE.Matrix4().makeTranslation(-centerX, -minY, -centerZ);
              for (const p of primitives) {
                p.localMatrix.premultiply(fix);
              }
            }
          }
        } else {
          const spec = def.archetypes[archName];
          if (spec) size.set(spec.size[0], spec.size[1], spec.size[2]);
        }

        templates.set(archName, {
          id: archName,
          primitives,
          size,
        });
      }

      if (templates.size === 0) {
        return null;
      }

      return {
        def,
        templates,
        materials,
        emissiveMaterials: {
          billboards: materials.get('Billboards') ?? null,
          streetLights: materials.get('streetLights:lightColors') ?? null,
          signalLight: materials.get('Light') ?? null,
        },
        sharedGeometries,
        sharedMaterials,
      };
    } catch {
      return null;
    }
  })();

  packPromiseCache.set(def.id, promise);
  return promise;
}

export interface NeighborhoodBuildOptions {
  readonly castWallShadows?: boolean;
  readonly receiveShadows?: boolean;
}

/**
 * Builds a lightweight `THREE.Group` for a recycled endless-runner TrackChunk.
 * Shares exact `BufferGeometry` & `Material` instances (zero per-chunk cloning).
 */
export function buildChunkNeighborhoodGroup(
  pack: LoadedNeighborhoodPack,
  placements: readonly NeighborhoodPlacement[],
  options: NeighborhoodBuildOptions = {},
): THREE.Group {
  const root = new THREE.Group();
  root.name = `neighborhood_chunk_${pack.def.id}`;
  const castWallShadows = options.castWallShadows ?? false;
  const receiveShadows = options.receiveShadows ?? true;

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const tpl = pack.templates.get(p.archetype);
    if (!tpl) continue;

    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, p.rotY, 0);
    _dummy.scale.set(p.scaleX ?? p.scale, p.scale, p.scaleZ ?? p.scale);
    _dummy.updateMatrix();
    _matA.copy(_dummy.matrix);

    const isRow1Building = p.category === 'building' && p.row === 1;

    for (let j = 0; j < tpl.primitives.length; j++) {
      const prim = tpl.primitives[j];
      const mesh = new THREE.Mesh(prim.geometry, prim.material);
      _matB.multiplyMatrices(_matA, prim.localMatrix);
      _matB.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.castShadow = castWallShadows && isRow1Building && prim.isWall;
      mesh.receiveShadow = receiveShadows && !prim.isEmissive;
      mesh.userData.sharedNeighborhoodAsset = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      root.add(mesh);
    }
  }

  return root;
}

export interface SpatialInstancedBatch {
  readonly cellX: number;
  readonly cellZ: number;
  readonly centerX: number;
  readonly centerZ: number;
  readonly group: THREE.Group;
  readonly meshes: THREE.InstancedMesh[];
}

/**
 * Builds spatially bucketed `THREE.InstancedMesh` batches for massive repeating Free Roam neighborhoods.
 * Partitioning into macro-cells keeps both draw calls AND off-screen vertex count low.
 */
export function buildSpatialInstancedNeighborhood(
  pack: LoadedNeighborhoodPack,
  placements: readonly NeighborhoodPlacement[],
  cellSize = 240,
  options: NeighborhoodBuildOptions = {},
): SpatialInstancedBatch[] {
  const receiveShadows = options.receiveShadows ?? true;
  const castWallShadows = options.castWallShadows ?? false;

  // Bucket placements by spatial macro-cell -> (archetype + primIdx)
  const cells = new Map<
    string,
    {
      cellX: number;
      cellZ: number;
      primLists: Map<
        string,
        {
          prim: ArchetypePrimitive;
          matrices: THREE.Matrix4[];
          hasBuildings: boolean;
        }
      >;
    }
  >();

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    const tpl = pack.templates.get(p.archetype);
    if (!tpl) continue;

    const cx = Math.floor(p.x / cellSize);
    const cz = Math.floor(p.z / cellSize);
    const cellKey = `${cx}:${cz}`;
    let cell = cells.get(cellKey);
    if (!cell) {
      cell = { cellX: cx, cellZ: cz, primLists: new Map() };
      cells.set(cellKey, cell);
    }

    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, p.rotY, 0);
    _dummy.scale.set(p.scaleX ?? p.scale, p.scale, p.scaleZ ?? p.scale);
    _dummy.updateMatrix();
    _matA.copy(_dummy.matrix);

    const isBldg = p.category === 'building';

    for (let j = 0; j < tpl.primitives.length; j++) {
      const prim = tpl.primitives[j];
      const pKey = `${p.archetype}:${j}`;
      let entry = cell.primLists.get(pKey);
      if (!entry) {
        entry = { prim, matrices: [], hasBuildings: false };
        cell.primLists.set(pKey, entry);
      }
      if (isBldg) entry.hasBuildings = true;
      entry.matrices.push(new THREE.Matrix4().multiplyMatrices(_matA, prim.localMatrix));
    }
  }

  const result: SpatialInstancedBatch[] = [];
  for (const cell of cells.values()) {
    const group = new THREE.Group();
    group.name = `mahalle_cell_${cell.cellX}_${cell.cellZ}`;
    const meshes: THREE.InstancedMesh[] = [];

    for (const entry of cell.primLists.values()) {
      const count = entry.matrices.length;
      if (count === 0) continue;
      const inst = new THREE.InstancedMesh(entry.prim.geometry, entry.prim.material, count);
      for (let k = 0; k < count; k++) {
        inst.setMatrixAt(k, entry.matrices[k]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = castWallShadows && entry.hasBuildings && entry.prim.isWall;
      inst.receiveShadow = receiveShadows && !entry.prim.isEmissive;
      inst.userData.sharedNeighborhoodAsset = true;
      group.add(inst);
      meshes.push(inst);
    }

    result.push({
      cellX: cell.cellX,
      cellZ: cell.cellZ,
      centerX: (cell.cellX + 0.5) * cellSize,
      centerZ: (cell.cellZ + 0.5) * cellSize,
      group,
      meshes,
    });
  }

  return result;
}

/**
 * Creates a repeating tiled concrete/paving ground material derived directly from the pack's
 * authentic `Wall_1` (granular concrete) or `Wall_2` (floor tiles) textures.
 */
export function createNeighborhoodSurfaceTextures(
  pack: LoadedNeighborhoodPack,
  sourceMatName: 'Wall_1' | 'Wall_2' | 'Modular_Road',
  repeatX: number,
  repeatY: number,
): { map: THREE.Texture | null; normalMap: THREE.Texture | null } {
  const src = pack.materials.get(sourceMatName);
  if (!src || !src.map) return { map: null, normalMap: null };

  const map = src.map.clone();
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  let normalMap: THREE.Texture | null = null;
  if (src.normalMap) {
    normalMap = src.normalMap.clone();
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(repeatX, repeatY);
    normalMap.colorSpace = THREE.NoColorSpace;
    normalMap.needsUpdate = true;
  }

  return { map, normalMap };
}

/**
 * Creates a crisp, cohesive dark-charcoal 3-lane urban asphalt texture for the endless
 * neighborhood avenue (matching the 3 runner lanes at x=167 and x=335 with clean curb gutters).
 */
export function createNeighborhoodRoadTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep matte charcoal asphalt base
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle deterministic mineral grain & slight tire-track wear
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73 + (i >> 3) * 19) & 511;
    const y = (i * 137 + (i >> 2) * 31) & 511;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(12,16,22,0.11)';
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = 'rgba(20, 24, 30, 0.14)';
  ctx.fillRect(72, 0, 54, 512);
  ctx.fillRect(228, 0, 56, 512);
  ctx.fillRect(384, 0, 54, 512);

  // Clean concrete gutter strips at road edges
  ctx.fillStyle = '#50565f';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(498, 0, 14, 512);
  ctx.fillStyle = '#252930';
  ctx.fillRect(14, 0, 4, 512);
  ctx.fillRect(494, 0, 4, 512);

  // Crisp outer white lines & subtle yellow shoulder accent
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(26, 0, 6, 512);
  ctx.fillRect(480, 0, 6, 512);

  // Dashed white 3-lane dividers aligned with endless lane centers
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  for (let y = 14; y < 512; y += 64) {
    ctx.fillRect(167, y, 10, 34);
    ctx.fillRect(335, y, 10, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a seamless tileable warm Antakya cut-limestone plaza/ground texture matching
 * the exact warm sand-cream tone of `antakya_hatay.glb` (100% offline, zero external files).
 */
export function createAntakyaLimestoneTexture(
  repeatX: number,
  repeatY: number,
  maxAnisotropy = 4,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm mortar base matching Antakya stone_road (#9d8e7a)
  ctx.fillStyle = '#9c8d79';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;
  const palette = ['#c7b9a3', '#cfc2ad', '#bfb09a', '#d3c7b4', '#c4b6a0'];

  for (let r = 0; r < rows; r++) {
    const offX = (r & 1) === 1 ? cw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const idx = Math.abs(r * 17 + c * 31) % palette.length;
      ctx.fillStyle = palette[idx];
      ctx.fillRect(c * cw + offX + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      // Subtle warm highlight bevel on top edge
      ctx.fillStyle = 'rgba(255, 248, 236, 0.14)';
      ctx.fillRect(c * cw + offX + 2, r * rh + 2, cw - 4, 2);
    }
  }

  // Subtle mineral limestone speckle
  for (let i = 0; i < 900; i++) {
    const x = (i * 73 + (i >> 3) * 19) & 255;
    const y = (i * 137 + (i >> 2) * 31) & 255;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.06)' : 'rgba(92,78,60,0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a subtle translucent 3-lane guide overlay for the Antakya cobblestone runner road
 * so the 3 playable lanes stay effortlessly readable without hiding the authentic stone tiles.
 */
export function createAntakyaLaneOverlayTexture(maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 512);

  // Subtle warm dark-bronze recessed dashed strips separating the 3 lanes
  ctx.fillStyle = 'rgba(72, 56, 38, 0.34)';
  for (let y = 18; y < 512; y += 64) {
    ctx.fillRect(83, y, 6, 32);
    ctx.fillRect(167, y, 6, 32);
  }
  ctx.fillStyle = 'rgba(255, 246, 224, 0.42)';
  for (let y = 20; y < 512; y += 64) {
    ctx.fillRect(84.5, y, 3, 28);
    ctx.fillRect(168.5, y, 3, 28);
  }

  // Soft outer lane borders along the curb gutters
  ctx.fillStyle = 'rgba(84, 66, 46, 0.28)';
  ctx.fillRect(4, 0, 4, 512);
  ctx.fillRect(248, 0, 4, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(4, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Updates shared neighborhood material responsiveness for weather (snow/rain) and night glow.
 */
export function applyNeighborhoodWeatherAndLighting(
  pack: LoadedNeighborhoodPack,
  snowCover: number,
  wetness: number,
  nightFactor: number,
): void {
  const s = THREE.MathUtils.clamp(snowCover, 0, 1);
  const w = THREE.MathUtils.clamp(wetness, 0, 1);
  const n = THREE.MathUtils.clamp(nightFactor, 0, 1);

  if (pack.emissiveMaterials.billboards) {
    pack.emissiveMaterials.billboards.emissiveIntensity = THREE.MathUtils.lerp(0.56, 1.38, n);
  }
  if (pack.emissiveMaterials.streetLights) {
    pack.emissiveMaterials.streetLights.emissiveIntensity = THREE.MathUtils.lerp(0.85, 1.9, n);
  }
  if (pack.emissiveMaterials.signalLight) {
    pack.emissiveMaterials.signalLight.emissiveIntensity = THREE.MathUtils.lerp(0.9, 1.65, n);
  }

  const allTintMats = new Set([...WALL_MATERIALS, ...ANTAKYA_STONE_MATERIALS]);
  for (const name of allTintMats) {
    const mat = pack.materials.get(name);
    if (!mat) continue;
    const isAntakya = ANTAKYA_STONE_MATERIALS.has(name);
    const isRoad = name === 'mat_stone_road';
    const baseHex = isAntakya ? (isRoad ? 0x9b8f7d : 0xd0c4b2) : _wallDayTint.getHex();
    const dryFactor = 1 - s * 0.72;
    _tmpColor
      .setHex(baseHex)
      .lerp(_wetTint, w * (isRoad ? 0.56 : 0.28) * dryFactor)
      .lerp(_snowWallTint, s * (isRoad ? 0.8 : 0.36));
    mat.color.copy(_tmpColor);
    const baseR = typeof mat.userData.baseRoughness === 'number' ? mat.userData.baseRoughness : 0.96;
    const wetTargetR = isRoad ? 0.17 : 0.5;
    const rAfterWet = THREE.MathUtils.lerp(baseR, wetTargetR, w * (isRoad ? 0.9 : 0.58) * dryFactor);
    mat.roughness = THREE.MathUtils.lerp(rAfterWet, isRoad ? 0.86 : 0.88, s * 0.75);
    mat.envMapIntensity = isRoad
      ? 0.04 + w * 0.44 * dryFactor + s * 0.04
      : 0.05 + w * 0.14 * dryFactor;
  }
}

/**
 * Disposes only non-shared `InstancedMesh` buffers (instanceMatrix) without touching cached GLB
 * geometries/materials that may be reused across mounts.
 */
export function disposeSpatialInstancedBatches(batches: readonly SpatialInstancedBatch[]): void {
  for (const b of batches) {
    for (const inst of b.meshes) {
      inst.dispose();
    }
    b.group.clear();
  }
}
