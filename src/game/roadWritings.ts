import * as THREE from 'three';

export interface BuiltRoadWritings {
  group: THREE.Group;
  dispose: () => void;
}

interface RoadStencilSpec {
  text: string;
  subtext?: string;
  x: number;
  z: number;
  width: number;
  length: number;
  rotY: number;
  color?: string;
  accent?: string;
}

const ANTAKYA_ROAD_STENCILS: readonly RoadStencilSpec[] = [
  {
    text: 'HATAY YENİDEN DOĞUYOR',
    x: 0,
    z: -32,
    width: 10.5,
    length: 4.8,
    rotY: 0,
    color: 'rgba(255, 250, 240, 0.78)',
  },
  {
    text: '6 ŞUBAT 2023',
    subtext: '04:17 · UNUTMADIK',
    x: -184,
    z: -338,
    width: 10.8,
    length: 5.0,
    rotY: 0,
    color: 'rgba(254, 243, 199, 0.84)',
    accent: 'rgba(251, 191, 36, 0.72)',
  },
  {
    text: 'ATATÜRK BULVARI',
    x: 0,
    z: -112,
    width: 9.6,
    length: 4.0,
    rotY: 0,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  {
    text: 'GÜNDÜZ CAD.',
    x: 56,
    z: -216,
    width: 9.2,
    length: 3.6,
    rotY: 0,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  {
    text: 'YAVAŞ · OKUL & PARK',
    x: 56,
    z: 96,
    width: 9.4,
    length: 3.6,
    rotY: 0,
    color: 'rgba(254, 240, 138, 0.78)',
  },
  {
    text: 'ASİ KORDONU',
    x: -51.5,
    z: -42,
    width: 7.4,
    length: 3.2,
    rotY: 0,
    color: 'rgba(224, 242, 254, 0.76)',
  },
  {
    text: 'HARBİYE',
    subtext: 'DOĞA & ŞELALE',
    x: 132,
    z: 590,
    width: 8.6,
    length: 3.8,
    rotY: 0,
    color: 'rgba(220, 252, 231, 0.78)',
  },
];

function makeStencilTexture(
  spec: RoadStencilSpec,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (spec.accent) {
    ctx.fillStyle = spec.accent;
    ctx.fillRect(140, 88, 744, 14);
    ctx.fillRect(140, 410, 744, 14);
  }

  ctx.fillStyle = spec.color ?? 'rgba(255, 255, 255, 0.76)';
  if (spec.subtext) {
    ctx.font = '900 84px "Outfit", "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(spec.text, 512, 214);
    ctx.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = spec.accent ?? 'rgba(254, 243, 199, 0.78)';
    ctx.fillText(spec.subtext, 512, 326);
  } else {
    ctx.font = '900 76px "Outfit", "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(spec.text, 512, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(16, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function buildAntakyaRoadWritings(anisotropy = 8): BuiltRoadWritings {
  const group = new THREE.Group();
  group.name = 'antakya_road_writings';

  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const geo = new THREE.PlaneGeometry(1, 1);

  for (const spec of ANTAKYA_ROAD_STENCILS) {
    const tex = makeStencilTexture(spec, anisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      roughness: 0.92,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = spec.rotY;
    mesh.scale.set(spec.width, spec.length, 1);
    mesh.position.set(spec.x, 0.032, spec.z);
    mesh.receiveShadow = true;
    group.add(mesh);

    textures.push(tex);
    materials.push(mat);
  }

  return {
    group,
    dispose: () => {
      geo.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
