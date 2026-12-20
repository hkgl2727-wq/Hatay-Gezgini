import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  buildAntakyaPoliceCarVisual,
  buildAntakyaYunusVisual,
  loadAntakyaExtrasPack,
  type AntakyaVehicleVisual,
} from './game/antakyaExtras';
import { buildHatayCivicLandmark } from './game/freeRoamCivicProps';
import { AntakyaLivingWorld } from './game/freeRoamWorld';
import { DEFAULT_NEIGHBORHOOD_SCENE_ID } from './game/neighborhoodLayout';
import { loadNeighborhoodPack } from './game/neighborhoodWorld';
import { createProceduralTexturePack } from './game/textures';

const DURATION = 44.0;
const CAPTURE_MODE = new URLSearchParams(window.location.search).get('capture') === '1';

// ---------- Math Helpers ----------
const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const seg = (t: number, t0: number, t1: number): number =>
  smoothstep(t0, t1, t);
const linSeg = (t: number, t0: number, t1: number): number =>
  clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1);
const yawTo = (dx: number, dz: number): number => Math.atan2(dx, dz);

// Deterministic pseudo-random for repeatable sparks/smoke/shake
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// ---------- Soft Sprite Textures ----------
function createRadialGlowTex(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarburstTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.3, 'rgba(255,190,65,0.92)');
  g.addColorStop(0.65, 'rgba(255,95,20,0.45)');
  g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,210,0.95)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, -60);
    ctx.lineTo(7, -10);
    ctx.lineTo(0, 0);
    ctx.lineTo(-7, -10);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHazardBarrierTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(0, 0, 256, 128);
  // Concrete speckle
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
    ctx.fillRect(hash(i) * 256, hash(i + 99) * 128, 4, 3);
  }
  // Yellow/black top hazard band
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 12, 256, 28);
  ctx.clip();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 12, 256, 28);
  ctx.fillStyle = '#111827';
  for (let x = -40; x < 300; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x + 18, 40);
    ctx.lineTo(x + 34, 12);
    ctx.lineTo(x + 16, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Twilight Sky Dome ----------
function buildTwilightSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(520, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#132245') },
      uMid: { value: new THREE.Color('#3b5182') },
      uHorizon: { value: new THREE.Color('#e29b63') },
      uSunDir: { value: new THREE.Vector3(-0.38, 0.16, -0.91).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uTop, smoothstep(0.18, 0.72, h));
        float sunGlow = pow(max(dot(normalize(vWorldDir), uSunDir), 0.0), 10.0);
        col += vec3(1.0, 0.56, 0.25) * sunGlow * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------- Character Rig Wrapper ----------
interface ActorRig {
  root: THREE.Group;
  model: THREE.Group;
  baseModelY: number;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationClip>;
  actions: Map<string, THREE.AnimationAction>;
  bones: Map<string, THREE.Object3D>;
  baseBoneQuats: Map<string, THREE.Quaternion>;
  baseHipsPos: THREE.Vector3 | null;
  hipsBone: THREE.Object3D | null;
  shadow: THREE.Mesh;
  propGun: THREE.Group;
  handcuffs: THREE.Group;
  isHakan: boolean;
}

function buildGunProp(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.35,
    metalness: 0.85,
  });
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.22), metal);
  slide.position.set(0, 0.03, 0.08);
  g.add(slide);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.065), metal);
  grip.position.set(0, -0.04, 0.0);
  grip.rotation.x = 0.22;
  g.add(grip);
  g.visible = false;
  return g;
}

function buildHandcuffsProp(): THREE.Group {
  const g = new THREE.Group();
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.96,
    emissive: 0x60a5fa,
    emissiveIntensity: 0.22,
  });
  const ringGeo = new THREE.TorusGeometry(0.052, 0.011, 10, 18);
  const left = new THREE.Mesh(ringGeo, chrome);
  left.position.set(-0.075, 0, 0);
  left.rotation.y = Math.PI / 2;
  g.add(left);
  const right = new THREE.Mesh(ringGeo, chrome);
  right.position.set(0.075, 0, 0);
  right.rotation.y = Math.PI / 2;
  g.add(right);
  const chainGeo = new THREE.BoxGeometry(0.11, 0.016, 0.022);
  const chain = new THREE.Mesh(chainGeo, chrome);
  g.add(chain);
  g.visible = false;
  return g;
}

function createActorFromGltf(
  template: THREE.Group,
  clipsList: THREE.AnimationClip[],
  targetHeight: number,
  shadowTex: THREE.CanvasTexture,
  isHakan: boolean,
  yawOffset = 0,
): ActorRig {
  const model = cloneSkinned(template) as THREE.Group;
  model.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh || obj instanceof THREE.Mesh) {
      obj.frustumCulled = false;
      obj.castShadow = false;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.map) {
            m.map.colorSpace = THREE.SRGBColorSpace;
          }
          m.envMapIntensity = 0.55;
        }
      }
    }
  });

  // Measure height in neutral pose
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = targetHeight / Math.max(0.1, size.y);
  model.scale.setScalar(scale);
  const baseModelY = -box.min.y * scale;
  model.position.y = baseModelY;
  model.rotation.y = yawOffset;

  const root = new THREE.Group();
  root.add(model);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const mixer = clipsList.length > 0 ? new THREE.AnimationMixer(model) : null;
  const clips = new Map<string, THREE.AnimationClip>();
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of clipsList) {
    const key = clip.name.toLowerCase();
    clips.set(key, clip);
    if (mixer) {
      const act = mixer.clipAction(clip);
      act.setLoop(THREE.LoopRepeat, Infinity);
      actions.set(key, act);
    }
  }

  const bones = new Map<string, THREE.Object3D>();
  const baseBoneQuats = new Map<string, THREE.Quaternion>();
  let hipsBone: THREE.Object3D | null = null;
  let baseHipsPos: THREE.Vector3 | null = null;
  model.traverse((obj) => {
    const k = obj.name.toLowerCase();
    bones.set(k, obj);
    baseBoneQuats.set(k, obj.quaternion.clone());
    if (k === 'hips') {
      hipsBone = obj;
      baseHipsPos = obj.position.clone();
    }
  });

  const propGun = buildGunProp();
  const handRight =
    bones.get('righthand') || bones.get('handr') || bones.get('handslotr');
  if (handRight) {
    propGun.position.set(0, 0.02, 0.06);
    handRight.add(propGun);
  } else {
    propGun.position.set(0.28, 1.25, 0.52);
    root.add(propGun);
  }

  const handcuffs = buildHandcuffsProp();
  handcuffs.position.set(0, 0.88, -0.22);
  root.add(handcuffs);

  return {
    root,
    model,
    baseModelY,
    mixer,
    clips,
    actions,
    bones,
    baseBoneQuats,
    baseHipsPos,
    hipsBone,
    shadow,
    propGun,
    handcuffs,
    isHakan,
  };
}

const _eulerTmp = new THREE.Euler();
const _quatTmp = new THREE.Quaternion();

function setActorClipPose(actor: ActorRig, clipName: string, clipTime: number): void {
  if (!actor.mixer) return;
  const targetKey = clipName.toLowerCase();
  let chosenKey = targetKey;
  if (!actor.actions.has(chosenKey)) {
    for (const k of actor.actions.keys()) {
      if (k.includes(targetKey)) {
        chosenKey = k;
        break;
      }
    }
  }
  const active = actor.actions.get(chosenKey) ?? actor.actions.values().next().value;
  if (!active) return;

  for (const [k, act] of actor.actions) {
    if (k === chosenKey || act === active) {
      act.enabled = true;
      act.setEffectiveWeight(1);
      act.play();
      const dur = Math.max(0.05, act.getClip().duration);
      act.time = ((clipTime % dur) + dur) % dur;
    } else {
      act.stop();
    }
  }
  actor.mixer.update(0);
}

function addBoneRot(actor: ActorRig, boneName: string, rx: number, ry: number, rz: number): void {
  const b = actor.bones.get(boneName.toLowerCase());
  if (!b) return;
  _eulerTmp.set(rx, ry, rz, 'XYZ');
  _quatTmp.setFromEuler(_eulerTmp);
  b.quaternion.multiply(_quatTmp);
}

function setBoneRotFromBase(actor: ActorRig, boneName: string, rx: number, ry: number, rz: number): void {
  const k = boneName.toLowerCase();
  const b = actor.bones.get(k);
  const base = actor.baseBoneQuats.get(k);
  if (!b || !base) return;
  _eulerTmp.set(rx, ry, rz, 'XYZ');
  _quatTmp.setFromEuler(_eulerTmp);
  b.quaternion.copy(base).multiply(_quatTmp);
}

// Custom poses layered cleanly AFTER clip evaluation (using baseModelY so poses never accumulate drift)
function poseHakanCrouch(actor: ActorRig, amount: number, fireRecoil = 0): void {
  if (amount <= 0.001) return;
  actor.model.position.y = actor.baseModelY - 0.14 * amount;
  addBoneRot(actor, 'spine', 0.28 * amount, 0, 0);
  addBoneRot(actor, 'chest', 0.12 * amount, 0, 0);
  addBoneRot(actor, 'head', -0.28 * amount, 0, 0);
  addBoneRot(actor, 'upperlegl', -0.52 * amount, 0, 0);
  addBoneRot(actor, 'lowerlegl', 0.58 * amount, 0, 0);
  addBoneRot(actor, 'upperlegr', -0.44 * amount, 0, 0);
  addBoneRot(actor, 'lowerlegr', 0.52 * amount, 0, 0);
  // Tactical aim / counter-fire arm raise
  addBoneRot(actor, 'upperarmr', (-1.38 - fireRecoil * 0.22) * amount, -0.08 * amount, 0);
  addBoneRot(actor, 'lowerarmr', (-0.16 + fireRecoil * 0.14) * amount, 0, 0);
  addBoneRot(actor, 'upperarml', -0.72 * amount, 0.22 * amount, 0.18 * amount);
  addBoneRot(actor, 'lowerarml', -0.48 * amount, 0, 0);
}

function poseHakanHandsUp(actor: ActorRig, amount: number): void {
  if (amount <= 0.001) return;
  setBoneRotFromBase(actor, 'upperarmr', -2.48 * amount, 0, 0.36 * amount);
  setBoneRotFromBase(actor, 'lowerarmr', -0.22 * amount, 0, -0.18 * amount);
  setBoneRotFromBase(actor, 'upperarml', -2.48 * amount, 0, -0.36 * amount);
  setBoneRotFromBase(actor, 'lowerarml', -0.22 * amount, 0, 0.18 * amount);
  addBoneRot(actor, 'head', 0.06 * amount, 0, 0);
}

function poseHakanKneelCuffed(actor: ActorRig, kneelAmt: number, cuffedAmt: number): void {
  if (kneelAmt > 0.001) {
    actor.model.position.y = actor.baseModelY - 0.16 * kneelAmt;
    addBoneRot(actor, 'spine', 0.24 * kneelAmt, 0, 0);
    addBoneRot(actor, 'head', 0.1 * kneelAmt, 0, 0);
    addBoneRot(actor, 'upperlegl', -0.62 * kneelAmt, 0, 0);
    addBoneRot(actor, 'lowerlegl', 1.12 * kneelAmt, 0, 0);
    addBoneRot(actor, 'upperlegr', -0.28 * kneelAmt, 0, 0);
    addBoneRot(actor, 'lowerlegr', 1.12 * kneelAmt, 0, 0);
  }
  if (cuffedAmt > 0.001) {
    setBoneRotFromBase(actor, 'upperarmr', 0.56 * cuffedAmt, 0, -0.3 * cuffedAmt);
    setBoneRotFromBase(actor, 'lowerarmr', -0.82 * cuffedAmt, 0.32 * cuffedAmt, 0);
    setBoneRotFromBase(actor, 'upperarml', 0.56 * cuffedAmt, 0, 0.3 * cuffedAmt);
    setBoneRotFromBase(actor, 'lowerarml', -0.82 * cuffedAmt, -0.32 * cuffedAmt, 0);
  }
}

function poseOfficerAim(actor: ActorRig, aimAmt: number, recoil = 0): void {
  if (aimAmt <= 0.001) return;
  setBoneRotFromBase(actor, 'rightupperarm', (-1.42 - recoil * 0.24) * aimAmt, 0, -0.15 * aimAmt);
  setBoneRotFromBase(actor, 'rightforearm', -0.18 * aimAmt, 0, 0);
  setBoneRotFromBase(actor, 'leftupperarm', -1.05 * aimAmt, 0.25 * aimAmt, 0.22 * aimAmt);
  setBoneRotFromBase(actor, 'leftforearm', -0.45 * aimAmt, 0, 0);
  addBoneRot(actor, 'spine', 0.1 * aimAmt, -0.1 * aimAmt, 0);
}

function poseOfficerCuffing(actor: ActorRig, amount: number): void {
  if (amount <= 0.001) return;
  actor.model.position.y = actor.baseModelY - 0.1 * amount;
  addBoneRot(actor, 'spine', 0.34 * amount, 0, 0);
  setBoneRotFromBase(actor, 'rightupperarm', -1.0 * amount, 0, -0.12 * amount);
  setBoneRotFromBase(actor, 'leftupperarm', -1.0 * amount, 0, 0.12 * amount);
  setBoneRotFromBase(actor, 'rightforearm', -0.52 * amount, 0, 0);
  setBoneRotFromBase(actor, 'leftforearm', -0.52 * amount, 0, 0);
  addBoneRot(actor, 'leftupleg', -0.32 * amount, 0, 0);
  addBoneRot(actor, 'leftleg', 0.48 * amount, 0, 0);
  addBoneRot(actor, 'rightupleg', -0.32 * amount, 0, 0);
  addBoneRot(actor, 'rightleg', 0.48 * amount, 0, 0);
}

// ---------- Muzzle Flash, Tracers, Smoke & Sparks ----------
interface FlashEvent {
  t: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  fromHakan: boolean;
}

const STANDOFF_SHOTS: FlashEvent[] = [
  { t: 14.3, from: new THREE.Vector3(-4.2, 1.35, -54.0), to: new THREE.Vector3(-2.3, 1.05, -43.4), fromHakan: false },
  { t: 14.55, from: new THREE.Vector3(3.6, 1.35, -54.2), to: new THREE.Vector3(-1.8, 0.85, -43.1), fromHakan: false },
  { t: 15.1, from: new THREE.Vector3(-2.2, 1.05, -42.6), to: new THREE.Vector3(-3.9, 1.15, -53.9), fromHakan: true },
  { t: 15.32, from: new THREE.Vector3(-2.2, 1.05, -42.6), to: new THREE.Vector3(3.7, 1.1, -54.2), fromHakan: true },
  { t: 16.05, from: new THREE.Vector3(-4.7, 1.32, -53.8), to: new THREE.Vector3(-2.5, 0.92, -43.4), fromHakan: false },
  { t: 16.22, from: new THREE.Vector3(4.3, 1.32, -54.1), to: new THREE.Vector3(-1.95, 1.0, -43.3), fromHakan: false },
  { t: 16.45, from: new THREE.Vector3(-0.2, 1.34, -56.2), to: new THREE.Vector3(-2.15, 1.12, -43.2), fromHakan: false },
  { t: 17.15, from: new THREE.Vector3(-2.15, 1.08, -42.6), to: new THREE.Vector3(-0.3, 1.2, -56.0), fromHakan: true },
  { t: 17.35, from: new THREE.Vector3(-2.15, 1.08, -42.6), to: new THREE.Vector3(-4.4, 1.15, -54.0), fromHakan: true },
  { t: 18.0, from: new THREE.Vector3(3.6, 1.35, -54.1), to: new THREE.Vector3(-1.6, 0.72, -43.0), fromHakan: false },
  { t: 18.18, from: new THREE.Vector3(-4.1, 1.35, -53.9), to: new THREE.Vector3(-2.7, 0.96, -43.4), fromHakan: false },
  { t: 18.38, from: new THREE.Vector3(4.4, 1.32, -54.0), to: new THREE.Vector3(-2.05, 0.98, -43.1), fromHakan: false },
  { t: 19.05, from: new THREE.Vector3(-2.2, 1.05, -42.6), to: new THREE.Vector3(3.9, 1.18, -54.1), fromHakan: true },
  { t: 19.75, from: new THREE.Vector3(-4.3, 1.35, -54.0), to: new THREE.Vector3(-2.4, 0.95, -43.3), fromHakan: false },
  { t: 19.95, from: new THREE.Vector3(3.5, 1.35, -54.1), to: new THREE.Vector3(-1.75, 0.95, -43.2), fromHakan: false },
];

// ---------- Subtitles & HUD Timeline ----------
interface SubtitleCue {
  t0: number;
  t1: number;
  speaker: string;
  text: string;
}

const SUBTITLES: SubtitleCue[] = [
  { t0: 1.0, t1: 3.8, speaker: 'TELSİZ · 155 MERKEZ', text: 'Tüm ekiplere! Şüpheli Atatürk Bulvarı’nda yaya olarak kaçıyor!' },
  { t0: 5.0, t1: 8.6, speaker: 'HAKAN', text: 'Yunuslar arkada... Köşeyi dönüp izimi kaybettirmem lazım!' },
  { t0: 9.2, t1: 12.8, speaker: 'TELSİZ · DEVRİYE 14', text: 'Barikat kurun! Kaçmasına izin vermeyin!' },
  { t0: 14.0, t1: 17.6, speaker: 'KOMİSER', text: 'Dur! Teslim ol Hakan, önün tamamen kapalı!' },
  { t0: 17.9, t1: 21.0, speaker: 'HAKAN', text: 'Burası Antakya... Bu iş burada bitmez!' },
  { t0: 22.0, t1: 25.5, speaker: 'YUNUS TİMİ · 07', text: 'Motorları bırak, sarın etrafını! Destek indi!' },
  { t0: 26.2, t1: 29.5, speaker: 'POLİS AMİRİ', text: 'Ellerini arkaya al! Kelepçe takıldı, bölge güvende.' },
  { t0: 30.8, t1: 35.0, speaker: 'TELSİZ · 155 MERKEZ', text: 'Şüpheli araca alındı. Antakya Polis Merkezi’ne sevk ediliyor.' },
  { t0: 36.8, t1: 40.5, speaker: 'DEVAM EDECEK', text: 'Hatay 3D: Hikaye Modu — Çok Yakında' },
];

// ---------- Main Director Boot ----------
interface VehicleActor {
  group: THREE.Group;
  visual: AntakyaVehicleVisual;
  shadow: THREE.Mesh;
  headlight?: THREE.Mesh;
  doorPanel?: THREE.Group;
}

function attachCarHeadlightCones(group: THREE.Group, glowTex: THREE.CanvasTexture): void {
  const mat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const sx of [-0.66, 0.66]) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 5.2), mat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(sx, 0.08, 4.4);
    group.add(beam);
  }
}

function buildSwingingRearDoor(): THREE.Group {
  const pivot = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.3,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.35,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.85,
  });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.92), bodyMat);
  lower.position.set(0, 0.68, -0.46);
  pivot.add(lower);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.92), stripeMat);
  stripe.position.set(0, 0.66, -0.46);
  pivot.add(stripe);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.84), glassMat);
  upper.position.set(0, 1.24, -0.46);
  pivot.add(upper);
  pivot.visible = false;
  return pivot;
}

function addCarShadow(group: THREE.Group, shadowTex: THREE.CanvasTexture, w: number, l: number): THREE.Mesh {
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(w, l),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.028;
  group.add(s);
  return s;
}

async function boot(): Promise<void> {
  const mount = document.getElementById('canvas-mount')!;
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 720;

  const isSoftwareGl = (() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2d3e66');
  scene.fog = new THREE.FogExp2('#3b466a', 0.0038);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 560);

  // Sky dome (scaled inside camera.far so horizon never clips)
  const sky = buildTwilightSkyDome();
  sky.scale.setScalar(0.38);
  scene.add(sky);

  // Rich twilight + warm Antakya lighting rig
  const hemi = new THREE.HemisphereLight(0x93b4f5, 0x3b2a26, 0.92);
  scene.add(hemi);
  const sunKey = new THREE.DirectionalLight(0xfda864, 1.35);
  sunKey.position.set(-28, 22, -45);
  scene.add(sunKey);
  const rimBack = new THREE.DirectionalLight(0x60a5fa, 0.65);
  rimBack.position.set(25, 18, 30);
  scene.add(rimBack);

  // Dynamic Siren + Action Point Lights (only 4 for crisp real-time & SwiftShader speed)
  const sirenLightRed = new THREE.PointLight(0xff2e44, 0, 26, 1.6);
  sirenLightRed.position.set(-2, 2.4, 10);
  scene.add(sirenLightRed);
  const sirenLightBlue = new THREE.PointLight(0x2d8bff, 0, 26, 1.6);
  sirenLightBlue.position.set(2, 2.4, 10);
  scene.add(sirenLightBlue);
  const actionFlashLight = new THREE.PointLight(0xffbe55, 0, 20, 1.5);
  actionFlashLight.position.set(-2, 1.6, -44);
  scene.add(actionFlashLight);
  const stationGlowLight = new THREE.PointLight(0x60a5fa, 18, 28, 1.4);
  stationGlowLight.position.set(23, 5.5, -88);
  scene.add(stationGlowLight);

  // Build real Antakya living world!
  const textures = createProceduralTexturePack(renderer.capabilities.getMaxAnisotropy());
  const livingWorld = new AntakyaLivingWorld(textures);
  livingWorld.ensureFullWorldBuilt();
  livingWorld.setModeVisibility({ showFreeRoam: true, showTitleVignette: false });
  scene.add(livingWorld.root);

  // Load real Antakya buildings, extras (police cars, Yunus bikes), Hakan & rigged police officer!
  await MeshoptDecoder.ready;
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const [pack, extrasPack, hakanGltf, officerGltf] = await Promise.all([
    loadNeighborhoodPack(DEFAULT_NEIGHBORHOOD_SCENE_ID, 4),
    loadAntakyaExtrasPack(),
    gltfLoader.loadAsync('./models/characters/01_hakan.glb'),
    gltfLoader.loadAsync('./models/npc/hatay_traffic_officer.glb'),
  ]);

  if (pack) {
    livingWorld.applyNeighborhoodPack(pack);
  }
  livingWorld.applyWeatherSurfaceState(0, 0.55); // Damp gleaming twilight asphalt!
  livingWorld.update(0.016, new THREE.Vector3(0, 0, -48));

  // Clear random ambient cars/NPCs overlapping our Antakya action corridor & Polis Merkezi apron
  const lwAny = livingWorld as unknown as Record<string, unknown>;
  const clearZone = (x: number, z: number): boolean =>
    x >= -18 && x <= 42 && z >= -108 && z <= 46;
  if (Array.isArray(lwAny.trafficAgents)) {
    for (const agent of lwAny.trafficAgents as Array<{ rig?: { group?: THREE.Object3D } }>) {
      if (agent?.rig?.group) agent.rig.group.visible = false;
    }
  }
  if (Array.isArray(lwAny.drivableCars)) {
    for (const car of lwAny.drivableCars as Array<{ x: number; z: number; rig?: { group?: THREE.Object3D } }>) {
      if (car?.rig?.group && clearZone(car.x, car.z)) {
        car.rig.group.visible = false;
      }
    }
  }
  if (Array.isArray(lwAny.npcs)) {
    for (const npc of lwAny.npcs as Array<{ pos?: THREE.Vector3; root?: THREE.Object3D }>) {
      if (npc?.root && npc.pos && clearZone(npc.pos.x, npc.pos.z)) {
        npc.root.visible = false;
      }
    }
  }
  if (Array.isArray(lwAny.staticGlbNpcSlots)) {
    for (const s of lwAny.staticGlbNpcSlots as Array<{ worldPos?: THREE.Vector3; slot?: THREE.Object3D }>) {
      if (s?.slot && s.worldPos && clearZone(s.worldPos.x, s.worldPos.z)) {
        s.slot.visible = false;
      }
    }
  }

  // Cull distant Antakya static cells & far ambient meshes outside our action sightline for fast smooth rendering
  camera.far = 240;
  camera.updateProjectionMatrix();
  if (lwAny.staticCells instanceof Map) {
    for (const cell of (lwAny.staticCells as Map<string, { group: THREE.Group; centerX: number; centerZ: number }>).values()) {
      const dist = Math.hypot(cell.centerX - 0, cell.centerZ - -45);
      if (dist > 175) cell.group.visible = false;
    }
  }
  if (Array.isArray(lwAny.neighborhoodBatches)) {
    for (const batch of lwAny.neighborhoodBatches as Array<{ mesh?: THREE.Object3D; centerX?: number; centerZ?: number }>) {
      if (batch?.mesh && typeof batch.centerX === 'number' && typeof batch.centerZ === 'number') {
        if (Math.hypot(batch.centerX, batch.centerZ - -45) > 195) {
          batch.mesh.visible = false;
        }
      }
    }
  }

  // Mount the authentic ANTAKYA POLİS MERKEZİ · 155 building visibly facing Atatürk Bulvarı!
  const polisStation = buildHatayCivicLandmark('polis_karakol', textures);
  polisStation.position.set(29.8, 0, -88);
  polisStation.rotation.y = -Math.PI / 2;
  scene.add(polisStation);

  // Subtle Emniyet Entrance Driveway apron connecting Atatürk Bulvarı (x=9) -> Polis Merkezi (x=25.5)
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x252a34,
    roughness: 0.45,
    metalness: 0.12,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 13.5), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(17.2, 0.032, -88);
  apron.receiveShadow = true;
  scene.add(apron);

  // Subtle blue LED bollards right at the Antakya Polis Merkezi entrance
  const bollardGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.95, 10);
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.7,
  });
  const ledGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa });
  for (const bz of [-84.2, -91.8]) {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(24.6, 0.475, bz);
    scene.add(b);
    const l = new THREE.Mesh(ledGeo, ledMat);
    l.position.set(24.6, 1.0, bz);
    scene.add(l);
  }

  // Warm streetlamps flanking Atatürk Bulvarı for cinematic golden-pool atmosphere
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8);
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
  const lampBulbGeo = new THREE.SphereGeometry(0.28, 10, 8);
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd280 });
  const glowTexWarm = createRadialGlowTex('rgba(255,216,130,0.9)', 'rgba(255,155,60,0.32)', 'rgba(255,120,20,0)');
  const lampHaloMat = new THREE.MeshBasicMaterial({
    map: glowTexWarm,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const z of [22, 4, -14, -32, -50, -68, -86, -104]) {
    for (const sx of [-10.4, 10.4]) {
      if (z === -86 && sx > 0) continue; // Keep station driveway open
      const p = new THREE.Mesh(lampPostGeo, lampPostMat);
      p.position.set(sx, 3.1, z);
      scene.add(p);
      const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
      bulb.position.set(sx > 0 ? sx - 0.85 : sx + 0.85, 6.1, z);
      scene.add(bulb);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), lampHaloMat);
      halo.position.copy(bulb.position);
      halo.lookAt(0, 6.1, z);
      scene.add(halo);
    }
  }

  // Soft shadow texture
  const shadowTex = createRadialGlowTex('rgba(5,5,10,0.78)', 'rgba(5,5,10,0.36)', 'rgba(5,5,10,0)');
  const smokeTex = createRadialGlowTex('rgba(210,218,232,0.72)', 'rgba(130,142,162,0.32)', 'rgba(90,98,118,0)');
  const burstTex = createStarburstTex();

  // Tactical concrete barrier (Hakan's cover during Act 3 standoff) & low chase hurdle
  const barrierTex = createHazardBarrierTex();
  const barrierMat = new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.82, metalness: 0.08 });
  const coverBarrier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.84, 0.52), barrierMat);
  coverBarrier.position.set(-2.2, 0.42, -43.5);
  scene.add(coverBarrier);
  const coverShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.6, depthWrite: false }),
  );
  coverShadow.rotation.x = -Math.PI / 2;
  coverShadow.position.set(-2.2, 0.028, -43.5);
  scene.add(coverShadow);

  const chaseHurdle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.66, 0.35), barrierMat);
  chaseHurdle.position.set(1.2, 0.33, -6.0);
  scene.add(chaseHurdle);

  // Determine Hakan's & Officer's natural forward orientation (+Z vs -Z)
  const hakan = createActorFromGltf(
    hakanGltf.scene,
    hakanGltf.animations,
    1.78,
    shadowTex,
    true,
    0, // Rig_Medium faces +Z naturally
  );
  scene.add(hakan.root);

  const officers: ActorRig[] = [];
  for (let i = 0; i < 6; i++) {
    const off = createActorFromGltf(
      officerGltf.scene,
      officerGltf.animations,
      1.84,
      shadowTex,
      false,
      0, // TrafficOfficer faces +Z naturally
    );
    scene.add(off.root);
    officers.push(off);
  }

  const flareRedTex = createRadialGlowTex('rgba(255,95,110,0.95)', 'rgba(255,35,55,0.42)', 'rgba(255,0,30,0)');
  const flareBlueTex = createRadialGlowTex('rgba(130,195,255,0.95)', 'rgba(45,130,255,0.42)', 'rgba(0,90,255,0)');

  const attachSirenFlares = (visual: AntakyaVehicleVisual, size: number) => {
    if (visual.lightbarA) {
      const fA = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flareBlueTex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      fA.scale.setScalar(size);
      fA.position.copy(visual.lightbarA.position);
      visual.group.add(fA);
      visual.lightbarA.userData.flare = fA;
    }
    if (visual.lightbarB) {
      const fB = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flareRedTex,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      fB.scale.setScalar(size);
      fB.position.copy(visual.lightbarB.position);
      visual.group.add(fB);
      visual.lightbarB.userData.flare = fB;
    }
  };

  // Vehicles from authentic antakya_extras.glb
  const makeCar = (kind: 'police' | 'traffic_police', _addDoor = false): VehicleActor => {
    const group = new THREE.Group();
    const visual = buildAntakyaPoliceCarVisual(extrasPack!, kind)!;
    attachSirenFlares(visual, 1.45);
    group.add(visual.group);
    const shadow = addCarShadow(group, shadowTex, 2.7, 5.4);
    attachCarHeadlightCones(group, glowTexWarm);
    scene.add(group);
    return { group, visual, shadow };
  };

  const makeYunus = (riders: 1 | 2): VehicleActor => {
    const group = new THREE.Group();
    const visual = buildAntakyaYunusVisual(extrasPack!, riders)!;
    attachSirenFlares(visual, 0.95);
    group.add(visual.group);
    const shadow = addCarShadow(group, shadowTex, 1.35, 2.8);
    scene.add(group);
    return { group, visual, shadow };
  };

  const policeCarMain = makeCar('police', true); // Main escort car that takes Hakan to Polis Merkezi
  const policeCarBlockL = makeCar('traffic_police'); // Roadblock left & trailing convoy car
  const policeCarBlockR = makeCar('police'); // Roadblock right car
  const yunusA = makeYunus(2);
  const yunusB = makeYunus(1);
  const yunusC = makeYunus(1);

  // VFX Pools: Muzzle Flashes, Tracers, Sparks, Tire/Gun Smoke
  const flashSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: burstTex,
        color: 0xffd570,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.visible = false;
    scene.add(sp);
    flashSprites.push(sp);
  }

  const tracerMeshes: THREE.Mesh[] = [];
  const tracerGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 6);
  tracerGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      tracerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    m.visible = false;
    scene.add(m);
    tracerMeshes.push(m);
  }

  const sparkMeshes: THREE.Mesh[] = [];
  const sparkGeo = new THREE.BoxGeometry(0.04, 0.04, 0.16);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  for (let i = 0; i < 24; i++) {
    const sm = new THREE.Mesh(sparkGeo, sparkMat);
    sm.visible = false;
    scene.add(sm);
    sparkMeshes.push(sm);
  }

  const smokeSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    sp.visible = false;
    scene.add(sp);
    smokeSprites.push(sp);
  }

  // Helper: update vehicle lightbar beacons
  const updateLightbar = (v: VehicleActor, t: number, phaseOffset: number, active: boolean): void => {
    const flash = active ? Math.sin((t + phaseOffset) * 18.0) : -1;
    const redOn = active && flash >= 0;
    const blueOn = active && flash < 0;
    const setBulb = (m: THREE.Mesh | undefined, on: boolean, onInt: number) => {
      if (!m) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = on ? onInt : 0.14;
      m.scale.y = on ? 0.92 : 0.58;
      const fl = m.userData.flare as THREE.Sprite | undefined;
      if (fl) {
        fl.visible = on;
        (fl.material as THREE.SpriteMaterial).opacity = on ? 0.95 : 0;
      }
    };
    setBulb(v.visual.lightbarA, blueOn, 4.2);
    setBulb(v.visual.lightbarB, redOn, 4.2);
  };

  // Helper: place Hakan running path during Act 2
  const hakanChasePos = (t: number): { x: number; y: number; z: number; yaw: number } => {
    const p = linSeg(t, 3.2, 13.4);
    const z = lerp(26, -41.2, p);
    // Dynamic lane weave around the hurdle at z=-6
    let x = Math.sin(p * Math.PI * 3.1) * 2.1;
    if (z < 1 && z > -14) {
      x = lerp(x, 1.2, smoothstep(1, -2, z) * smoothstep(-14, -9, z));
    }
    if (t > 11.4) {
      x = lerp(x, -2.2, smoothstep(11.4, 13.4, t));
    }
    // Hurdle jump over z = -6
    const jumpDist = Math.abs(z - -6.0);
    const y = jumpDist < 2.2 ? Math.cos((jumpDist / 2.2) * (Math.PI / 2)) * 1.18 : 0;
    // Compute forward tangent
    const p2 = Math.min(1, p + 0.015);
    const z2 = lerp(26, -41.2, p2);
    const x2 = t > 11.4 ? lerp(x, -2.2, 0.35) : Math.sin(p2 * Math.PI * 3.1) * 2.1;
    return { x, y, z, yaw: yawTo(x2 - x, z2 - z) };
  };

  // HUD DOM refs
  const hudTopLeft = document.getElementById('hud-top-left')!;
  const locText = document.getElementById('loc-text')!;
  const missionText = document.getElementById('mission-text')!;
  const hudWanted = document.getElementById('hud-wanted')!;
  const wantedLabel = document.getElementById('wanted-label')!;
  const wantedBadge = document.getElementById('wanted-stars')!;
  const hudSpeed = document.getElementById('hud-speed')!;
  const subWrap = document.getElementById('subtitle-wrap')!;
  const subSpeaker = document.getElementById('subtitle-speaker')!;
  const subText = document.getElementById('subtitle-text')!;
  const titleCard = document.getElementById('title-card')!;
  const titleKicker = document.getElementById('title-kicker')!;
  const titleMain = document.getElementById('title-main')!;
  const titleSub = document.getElementById('title-sub')!;
  const fadeCurtain = document.getElementById('fade-curtain')!;
  const sirenWash = document.getElementById('siren-wash')!;
  const controlsBar = document.getElementById('controls-bar')!;
  const playBtn = document.getElementById('play-btn') as HTMLButtonElement;
  const scrub = document.getElementById('scrub') as HTMLInputElement;
  const timeReadout = document.getElementById('time-readout')!;

  if (CAPTURE_MODE) {
    controlsBar.style.display = 'none';
  }

  // ---------- Master Deterministic Timeline Renderer ----------
  const _camPos = new THREE.Vector3();
  const _camLook = new THREE.Vector3();
  const _vTmp = new THREE.Vector3();

  function renderAtTime(rawT: number): void {
    const t = clamp(rawT, 0, DURATION);

    // Reset transient VFX
    for (const s of flashSprites) s.visible = false;
    for (const tr of tracerMeshes) tr.visible = false;
    for (const sm of sparkMeshes) sm.visible = false;
    for (const sm of smokeSprites) sm.visible = false;
    for (const o of officers) {
      o.propGun.visible = false;
      o.handcuffs.visible = false;
      o.root.visible = false;
      o.model.position.y = o.baseModelY;
    }
    hakan.propGun.visible = false;
    hakan.handcuffs.visible = false;
    hakan.root.visible = true;
    hakan.model.position.y = hakan.baseModelY;
    if (policeCarMain.doorPanel) {
      policeCarMain.doorPanel.visible = false;
      policeCarMain.doorPanel.rotation.y = 0;
    }
    if (yunusA.visual.passengerMesh) yunusA.visual.passengerMesh.visible = true;
    if (yunusB.visual.passengerMesh) yunusB.visual.passengerMesh.visible = true;
    if (yunusC.visual.passengerMesh) yunusC.visual.passengerMesh.visible = true;
    actionFlashLight.intensity = 0;

    let sirenStrength = t >= 1.2 ? 1.0 : smoothstep(0.4, 1.2, t);
    let camShake = 0;
    let camFov = 48;

    // ================== VEHICLES & ACTORS BY ACT ==================
    if (t < 13.5) {
      // ACT 1 & ACT 2: High-Speed Chase on Atatürk Bulvarı!
      const hPos = hakanChasePos(t);
      hakan.root.position.set(hPos.x, hPos.y, hPos.z);
      hakan.root.rotation.set(0, hPos.yaw, 0);
      hakan.shadow.position.set(0, 0.03 - hPos.y, 0);
      if (t < 3.2) {
        setActorClipPose(hakan, t < 2.2 ? 'Idle' : 'Run', t * 1.15);
      } else if (hPos.y > 0.16) {
        setActorClipPose(hakan, 'Jump', (t - 3.2) * 1.4);
      } else {
        setActorClipPose(hakan, 'Run', t * 1.38);
      }

      // Chasing Police Car Main & Traffic Police Car behind Hakan
      const mainZ = t < 3.2 ? lerp(42, 34, t / 3.2) : hPos.z + lerp(11.5, 9.2, linSeg(t, 3.2, 13.5));
      policeCarMain.group.visible = true;
      policeCarMain.group.position.set(lerp(2.6, 2.2, Math.sin(t * 1.4) * 0.5 + 0.5), 0, mainZ);
      policeCarMain.group.rotation.set(0, Math.PI + Math.sin(t * 1.8) * 0.04, 0);

      // Ahead roadblock cars visibly pulling in from side by t=11.5
      const blockSlide = seg(t, 10.2, 13.5);
      policeCarBlockL.group.visible = true;
      policeCarBlockL.group.position.set(lerp(-14, -4.1, blockSlide), 0, lerp(-58, -54.5, blockSlide));
      policeCarBlockL.group.rotation.set(0, lerp(Math.PI * 0.5, Math.PI * 0.72, blockSlide), 0);

      policeCarBlockR.group.visible = true;
      policeCarBlockR.group.position.set(lerp(14, 3.9, blockSlide), 0, lerp(-58, -54.7, blockSlide));
      policeCarBlockR.group.rotation.set(0, lerp(-Math.PI * 0.5, -Math.PI * 0.72, blockSlide), 0);

      // Yunus motorcycles weaving fast in pursuit
      const yunusAZ = hPos.z + lerp(16, 7.6, linSeg(t, 3.2, 13.5));
      const yunusAX = -3.6 + Math.sin(t * 2.2) * 0.85;
      yunusA.group.visible = t >= 2.2;
      yunusA.group.position.set(yunusAX, 0, yunusAZ);
      yunusA.group.rotation.set(0, Math.PI - Math.cos(t * 2.2) * 0.08, Math.cos(t * 2.2) * 0.14);

      const yunusBZ = hPos.z + lerp(18, 8.8, linSeg(t, 3.8, 13.5));
      const yunusBX = 4.1 - Math.sin(t * 2.0) * 0.75;
      yunusB.group.visible = t >= 3.4;
      yunusB.group.position.set(yunusBX, 0, yunusBZ);
      yunusB.group.rotation.set(0, Math.PI + Math.cos(t * 2.0) * 0.07, -Math.cos(t * 2.0) * 0.13);

      yunusC.group.visible = false;

      // 3 sprinting police officers behind Hakan on foot
      const footOffsets = [
        { dx: -1.6, dz: 6.2 },
        { dx: 1.5, dz: 7.4 },
        { dx: -0.2, dz: 9.2 },
      ];
      footOffsets.forEach((fo, idx) => {
        const off = officers[idx];
        off.root.visible = t >= 3.4;
        const oz = hPos.z + fo.dz + Math.sin(t * 1.1 + idx) * 0.35;
        const ox = clamp(hPos.x * 0.5 + fo.dx, -5.8, 5.8);
        off.root.position.set(ox, 0, oz);
        off.root.rotation.set(0, yawTo(hPos.x - ox, hPos.z - oz), 0);
        setActorClipPose(off, 'Walk', t * 2.1 + idx * 0.4);
      });

      // Siren lights follow pursuit!
      sirenLightRed.position.set(policeCarMain.group.position.x - 1.2, 2.5, mainZ - 1.5);
      sirenLightBlue.position.set(policeCarMain.group.position.x + 1.2, 2.5, mainZ - 1.5);

      // Subtle tire smoke behind braking roadblock cars
      if (t > 10.6) {
        const spFade = seg(t, 10.6, 13.5);
        for (let i = 0; i < 6; i++) {
          const sp = smokeSprites[i];
          const car = i % 2 === 0 ? policeCarBlockL : policeCarBlockR;
          sp.visible = true;
          const life = ((t * 1.6 + i * 0.3) % 1);
          sp.position.set(
            car.group.position.x + (i % 2 === 0 ? 1 : -1) * (0.6 + life * 1.6),
            0.35 + life * 0.9,
            car.group.position.z + (hash(i) - 0.5) * 1.6,
          );
          sp.scale.setScalar(1.2 + life * 2.8);
          (sp.material as THREE.SpriteMaterial).opacity = (1 - life) * 0.38 * spFade;
        }
      }

      // Cameras (smooth multi-cut gameplay & cinema angles!)
      if (t < 3.4) {
        // Opening dramatic sweep down Atatürk Bulvarı onto Hakan
        const p = seg(t, 0, 3.4);
        _camPos.set(lerp(5.8, -0.35, p), lerp(7.8, 2.35, p), lerp(12.0, 30.8, p));
        _camLook.set(lerp(0, hPos.x, p), lerp(2.2, 1.45, p), lerp(26, hPos.z - 4, p));
        camFov = lerp(52, 48, p);
      } else if (t < 7.2) {
        // Classic 3rd-person over-the-shoulder gameplay chase cam with flanking Yunus bike right in frame!
        yunusA.group.visible = true;
        yunusA.group.position.set(-2.35, 0, hPos.z + lerp(1.5, -4.5, linSeg(t, 4.0, 7.2)));
        yunusA.group.rotation.set(0, Math.PI - 0.04, 0.08);
        _camPos.set(hPos.x * 0.45 + 1.25, 2.35 + hPos.y * 0.35, hPos.z + 6.4);
        _camLook.set(hPos.x * 0.35 - 0.6, 1.4 + hPos.y * 0.25, hPos.z - 8.5);
        camFov = 54;
      } else if (t < 10.4) {
        // Low dramatic front-angle rush showing Hakan sprinting toward lens + police cars & Yunus behind!
        _camPos.set(hPos.x + 1.6, 1.25, hPos.z - 6.8);
        _camLook.set(hPos.x * 0.7, 1.28, hPos.z + 5.5);
        camFov = 50;
      } else {
        // High kinetic side tracking dolly showing roadblock ahead!
        const p = seg(t, 10.4, 13.5);
        _camPos.set(lerp(-7.2, -5.8, p), lerp(3.4, 2.9, p), hPos.z - lerp(1.5, 4.5, p));
        _camLook.set(0.2, 1.3, hPos.z - 10.0);
        camFov = 52;
      }
    } else if (t < 21.5) {
      // ================== ACT 3: ANTAKYA STANDOFF / ÇATIŞMA ==================
      // Roadblock cars locked in V-shape at z = -54.5
      policeCarBlockL.group.visible = true;
      policeCarBlockL.group.position.set(-4.1, 0, -54.5);
      policeCarBlockL.group.rotation.set(0, Math.PI * 0.72, 0);

      policeCarBlockR.group.visible = true;
      policeCarBlockR.group.position.set(3.9, 0, -54.7);
      policeCarBlockR.group.rotation.set(0, -Math.PI * 0.72, 0);

      policeCarMain.group.visible = true;
      policeCarMain.group.position.set(0.2, 0, -57.2);
      policeCarMain.group.rotation.set(0, Math.PI * 0.94, 0);

      yunusA.group.visible = true;
      yunusA.group.position.set(-5.8, 0, lerp(-32, -48.5, seg(t, 13.5, 16.5)));
      yunusA.group.rotation.set(0, Math.PI * 0.88, 0);
      yunusB.group.visible = true;
      yunusB.group.position.set(5.9, 0, lerp(-30, -49.2, seg(t, 13.8, 17.2)));
      yunusB.group.rotation.set(0, -Math.PI * 0.88, 0);
      yunusC.group.visible = false;

      // Hakan crouching behind the concrete barrier at (-2.2, 0, -43.5)
      hakan.root.position.set(-2.2, 0, -42.5);
      hakan.root.rotation.set(0, Math.PI, 0); // Facing north toward police roadblock!
      hakan.propGun.visible = true;
      setActorClipPose(hakan, 'Idle', t * 0.9);
      let hakanRecoil = 0;
      let hakanPeek = 0.85;
      for (const s of STANDOFF_SHOTS) {
        if (s.fromHakan && t >= s.t - 0.16 && t <= s.t + 0.24) {
          hakanPeek = 0.42;
          if (t >= s.t && t < s.t + 0.14) hakanRecoil = 1 - (t - s.t) / 0.14;
        }
      }
      poseHakanCrouch(hakan, hakanPeek, hakanRecoil);

      // 4 Police Officers positioned cleanly CLEAR of the roadblock vehicles aiming south (+Z)
      const officerSpots = [
        { x: -1.85, z: -53.2 },
        { x: 1.85, z: -53.4 },
        { x: -6.45, z: -53.0 },
        { x: 6.35, z: -53.2 },
      ];
      officerSpots.forEach((sp, idx) => {
        const off = officers[idx];
        off.root.visible = true;
        off.propGun.visible = true;
        off.root.position.set(sp.x, 0, sp.z);
        off.root.rotation.set(0, yawTo(-2.2 - sp.x, -42.5 - sp.z), 0);
        setActorClipPose(off, 'Idle', t * 0.6 + idx);
        let recoil = 0;
        for (const s of STANDOFF_SHOTS) {
          if (!s.fromHakan && Math.abs(s.from.x - sp.x) < 0.8 && t >= s.t && t < s.t + 0.14) {
            recoil = 1 - (t - s.t) / 0.14;
          }
        }
        poseOfficerAim(off, 1, recoil);
      });

      // Siren lights over roadblock
      sirenLightRed.position.set(-3.6, 2.5, -53.5);
      sirenLightBlue.position.set(3.6, 2.5, -53.5);

      // Render active Muzzle Flashes, Tracers & Ricochet Sparks
      let activeFlashIdx = 0;
      let activeTracerIdx = 0;
      let sparkCursor = 0;
      for (const s of STANDOFF_SHOTS) {
        const dt = t - s.t;
        if (dt >= 0 && dt < 0.12 && activeFlashIdx < flashSprites.length) {
          const fl = flashSprites[activeFlashIdx++];
          fl.visible = true;
          fl.position.copy(s.from);
          const life = 1 - dt / 0.12;
          fl.scale.setScalar(0.85 + life * 0.85);
          (fl.material as THREE.SpriteMaterial).opacity = life;
          actionFlashLight.position.copy(s.from);
          actionFlashLight.intensity = 22 * life;
          camShake = Math.max(camShake, (s.fromHakan ? 0.18 : 0.11) * life);
        }
        if (dt >= 0 && dt < 0.16 && activeTracerIdx < tracerMeshes.length) {
          const tr = tracerMeshes[activeTracerIdx++];
          tr.visible = true;
          const p0 = _vTmp.lerpVectors(s.from, s.to, clamp(dt / 0.14, 0, 0.85));
          const p1 = new THREE.Vector3().lerpVectors(s.from, s.to, clamp((dt + 0.05) / 0.14, 0.1, 1.0));
          tr.position.lerpVectors(p0, p1, 0.5);
          tr.lookAt(p1);
          tr.scale.set(1, 1, Math.max(0.4, p0.distanceTo(p1)));
        }
        if (dt >= 0.03 && dt < 0.36 && sparkCursor + 4 <= sparkMeshes.length) {
          const sd = dt - 0.03;
          for (let k = 0; k < 4; k++) {
            const sm = sparkMeshes[sparkCursor++];
            sm.visible = true;
            const vx = (hash(s.t * 10 + k) - 0.5) * 4.5;
            const vy = 1.2 + hash(s.t * 13 + k + 5) * 3.8;
            const vz = (s.fromHakan ? -1 : 1) * (1.2 + hash(s.t * 17 + k) * 3.2);
            sm.position.set(
              s.to.x + vx * sd,
              Math.max(0.05, s.to.y + vy * sd - 4.9 * sd * sd),
              s.to.z + vz * sd,
            );
            sm.lookAt(sm.position.x + vx, sm.position.y + vy - 9.8 * sd, sm.position.z + vz);
          }
        }
      }

      // Billowing gunsmoke & haze around cover barrier and roadblock
      for (let i = 0; i < 10; i++) {
        const sp = smokeSprites[i];
        sp.visible = true;
        const drift = ((t * 0.4 + hash(i) * 2) % 1);
        const anchor = i < 4 ? new THREE.Vector3(-2.2, 0.8, -43.3) : new THREE.Vector3((i - 6.5) * 2.1, 1.1, -54.2);
        sp.position.set(
          anchor.x + Math.sin(t + i) * 0.65,
          anchor.y + drift * 1.45,
          anchor.z + Math.cos(t * 0.8 + i) * 0.5,
        );
        sp.scale.setScalar(1.3 + drift * 2.4);
        (sp.material as THREE.SpriteMaterial).opacity = (1 - drift) * 0.24;
      }

      // Cameras (dramatic tactical shootout cuts)
      if (t < 16.4) {
        // Low over-the-shoulder behind Hakan looking north across sparks to the V-roadblock!
        _camPos.set(-0.65, 1.65, -39.6);
        _camLook.set(-1.1, 1.15, -54.2);
        camFov = 46;
      } else if (t < 19.1) {
        // Reverse heroic close-up on Hakan peeking over the hazard barrier toward roadblock!
        const p = seg(t, 16.4, 19.1);
        _camPos.set(lerp(-0.15, 0.25, p), 1.62, lerp(-45.8, -45.2, p));
        _camLook.set(-2.2, 1.15, -42.5);
        camFov = 42;
      } else {
        // Wide tactical side angle showing the whole standoff before Yunus reinforcements roar in!
        _camPos.set(8.6, 3.2, -46.0);
        _camLook.set(-1.6, 1.1, -50.2);
        camFov = 50;
      }
    } else if (t < 30.0) {
      // ================== ACT 4: YUNUS DISMOUNT, SURROUND & HANDCUFFING ==================
      // Roadblock stays in background, main police car glides closer at x = 3.2, z = -49.5 ready for boarding
      policeCarBlockL.group.visible = true;
      policeCarBlockL.group.position.set(-4.3, 0, -54.8);
      policeCarBlockL.group.rotation.set(0, Math.PI * 0.72, 0);

      policeCarBlockR.group.visible = true;
      policeCarBlockR.group.position.set(4.1, 0, -54.9);
      policeCarBlockR.group.rotation.set(0, -Math.PI * 0.72, 0);

      const mainArrive = seg(t, 24.5, 29.5);
      policeCarMain.group.visible = true;
      policeCarMain.group.position.set(lerp(0.2, 2.35, mainArrive), 0, lerp(-57.2, -46.2, mainArrive));
      policeCarMain.group.rotation.set(0, lerp(Math.PI * 0.94, Math.PI, mainArrive), 0);

      // 3 Yunus BMW R1250GS bikes roar in from south & flanks, brake hard by t=24.0, riders dismount!
      const arriveA = seg(t, 21.5, 23.8);
      const arriveB = seg(t, 21.7, 24.1);
      const arriveC = seg(t, 22.0, 24.3);
      const dismounted = t >= 24.1;

      yunusA.group.visible = true;
      yunusA.group.position.set(lerp(-6.8, -4.6, arriveA), 0, lerp(-28.0, -39.2, arriveA));
      yunusA.group.rotation.set(0, lerp(Math.PI, Math.PI * 1.18, arriveA), lerp(-0.18, -0.06, arriveA));
      if (yunusA.visual.passengerMesh) yunusA.visual.passengerMesh.visible = !dismounted;

      yunusB.group.visible = true;
      yunusB.group.position.set(lerp(6.8, 3.6, arriveB), 0, lerp(-26.5, -39.8, arriveB));
      yunusB.group.rotation.set(0, lerp(Math.PI, Math.PI * 0.82, arriveB), lerp(0.18, 0.06, arriveB));

      yunusC.group.visible = true;
      yunusC.group.position.set(lerp(1.5, -0.2, arriveC), 0, lerp(-24.0, -36.8, arriveC));
      yunusC.group.rotation.set(0, lerp(Math.PI, Math.PI * 0.98, arriveC), lerp(0.08, -0.05, arriveC));

      // Braking skid smoke behind arriving Yunus bikes
      if (t >= 22.8 && t < 25.4) {
        const skFade = smoothstep(25.4, 24.0, t);
        [yunusA, yunusB, yunusC].forEach((yk, idx) => {
          for (let k = 0; k < 2; k++) {
            const sp = smokeSprites[idx * 2 + k];
            sp.visible = true;
            sp.position.set(
              yk.group.position.x + (k - 0.5) * 0.5,
              0.28 + k * 0.28,
              yk.group.position.z + 1.1 + k * 0.5,
            );
            sp.scale.setScalar(1.3 + k * 0.8);
            (sp.material as THREE.SpriteMaterial).opacity = 0.34 * skFade;
          }
        });
      }

      // Hakan steps out from cover, raises hands, is guided to his knees & HANDCUFFED at t=27.2!
      const stepOut = seg(t, 23.0, 24.8);
      const handsUp = seg(t, 23.5, 24.9) * (1 - seg(t, 26.0, 26.8));
      const kneelAmt = seg(t, 26.2, 27.2);
      const cuffedAmt = seg(t, 26.8, 27.6);
      const hX = lerp(-2.2, -1.6, stepOut);
      const hZ = lerp(-42.5, -41.5, stepOut);
      hakan.root.position.set(hX, 0, hZ);
      hakan.root.rotation.set(0, Math.PI * 0.92, 0);
      setActorClipPose(hakan, 'Idle', t * 0.8);
      poseHakanHandsUp(hakan, handsUp);
      poseHakanKneelCuffed(hakan, kneelAmt, cuffedAmt);
      if (t >= 27.3) {
        hakan.handcuffs.visible = true;
        // Local offset right behind Hakan's waist wrists so gleaming cuffs read crisply
        hakan.handcuffs.position.set(0, lerp(0.86, 0.68, kneelAmt), -0.34);
        actionFlashLight.position.set(hX, 0.95, hZ + 0.55);
        actionFlashLight.color.setHex(0x93c5fd);
        actionFlashLight.intensity = t < 27.85 ? 14 * (1 - (t - 27.3) / 0.55) : 0;
      }

      // 6 police officers surrounding Hakan! (keep clear of cover barrier at z=-43.5!)
      const finalCircle = [
        { x: hX + 0.12, z: hZ + 0.82, cuffing: true }, // Lead cuffing officer RIGHT behind Hakan
        { x: hX - 2.05, z: hZ - 0.15, cuffing: false },
        { x: hX + 2.05, z: hZ - 0.15, cuffing: false },
        { x: hX - 1.65, z: hZ + 1.85, cuffing: false },
        { x: hX + 1.75, z: hZ + 1.82, cuffing: false },
        { x: hX - 0.2, z: hZ + 2.7, cuffing: false },
      ];
      const startSpots = [
        { x: -1.85, z: -53.2 },
        { x: -6.45, z: -53.0 },
        { x: 1.85, z: -53.4 },
        { x: -4.6, z: -39.2 }, // From yunusA!
        { x: 3.6, z: -39.8 },  // From yunusB!
        { x: -0.2, z: -36.8 }, // From yunusC!
      ];
      finalCircle.forEach((fc, idx) => {
        const off = officers[idx];
        const isYunusDismount = idx >= 3;
        if (isYunusDismount && !dismounted) {
          off.root.visible = false;
          return;
        }
        off.root.visible = true;
        const moveT = isYunusDismount
          ? seg(t, 24.1, 26.4)
          : seg(t, 22.8, 25.8);
        const sx = startSpots[idx].x;
        const sz = startSpots[idx].z;
        const ox = lerp(sx, fc.x, moveT);
        const oz = lerp(sz, fc.z, moveT);
        off.root.position.set(ox, 0, oz);
        off.root.rotation.set(0, yawTo(hX - ox, hZ - oz), 0);
        if (moveT < 0.96) {
          setActorClipPose(off, 'Walk', t * 1.9 + idx * 0.45);
        } else {
          setActorClipPose(off, 'Idle', t * 0.7 + idx);
          if (fc.cuffing && t >= 26.2) {
            poseOfficerCuffing(off, seg(t, 26.2, 27.1));
          } else {
            poseOfficerAim(off, idx === 5 ? 0.55 : 0.35);
          }
        }
      });

      sirenLightRed.position.set(-4.2, 2.1, -40.5);
      sirenLightBlue.position.set(2.4, 2.1, -43.5);

      // Cameras: wide Yunus arrival → heroic low-angle orbit around kneeling/cuffed Hakan!
      if (t < 24.6) {
        const p = seg(t, 21.5, 24.6);
        _camPos.set(lerp(8.2, 4.8, p), lerp(3.8, 2.35, p), lerp(-33.5, -36.8, p));
        _camLook.set(-1.5, 1.0, -41.5);
        camFov = 50;
      } else {
        const p = linSeg(t, 24.6, 30.0);
        const ang = lerp(-0.8, 1.55, p);
        const rad = lerp(4.6, 3.6, p);
        _camPos.set(hX + Math.cos(ang) * rad, lerp(1.9, 1.38, p), hZ + Math.sin(ang) * rad);
        _camLook.set(hX, lerp(1.05, 0.85, p), hZ);
        camFov = 44;
      }
    } else if (t < 36.0) {
      // ================== ACT 5: BOARDING THE POLICE CAR ==================
      policeCarBlockL.group.visible = true;
      policeCarBlockL.group.position.set(-4.5, 0, -56.5);
      policeCarBlockL.group.rotation.set(0, Math.PI * 0.72, 0);

      policeCarBlockR.group.visible = true;
      policeCarBlockR.group.position.set(4.5, 0, -56.5);
      policeCarBlockR.group.rotation.set(0, -Math.PI * 0.72, 0);

      // Main police car waiting cleanly on Atatürk Bulvarı with warm interior glow as Hakan boards
      policeCarMain.group.visible = true;
      policeCarMain.group.position.set(2.35, 0, -44.2);
      policeCarMain.group.rotation.set(0, Math.PI, 0);

      yunusA.group.visible = true;
      yunusA.group.position.set(-4.4, 0, -41.5);
      yunusA.group.rotation.set(0, Math.PI * 1.08, 0);
      yunusB.group.visible = true;
      yunusB.group.position.set(4.5, 0, -39.6);
      yunusB.group.rotation.set(0, Math.PI * 0.88, 0);
      yunusC.group.visible = true;
      yunusC.group.position.set(1.6, 0, -52.2);
      yunusC.group.rotation.set(0, Math.PI, 0);

      // Hakan walks cuffed with 2 officers to rear left side (1.1, -43.8) then steps smoothly inside!
      const walkToDoor = seg(t, 30.0, 32.7);
      const getInside = seg(t, 32.7, 34.0);
      const hX = getInside > 0 ? lerp(1.05, 2.25, getInside) : lerp(-1.6, 1.05, walkToDoor);
      const hZ = getInside > 0 ? lerp(-43.8, -44.2, getInside) : lerp(-41.5, -43.8, walkToDoor);
      const hY = getInside > 0 ? -0.18 * Math.sin(getInside * Math.PI * 0.5) : 0;
      hakan.root.visible = getInside < 0.86;
      hakan.root.position.set(hX, hY, hZ);
      hakan.root.rotation.set(0, getInside > 0 ? Math.PI * 0.5 : yawTo(2.65, -2.3), 0);
      if (walkToDoor < 0.96) {
        setActorClipPose(hakan, 'Walk', t * 1.45);
      } else {
        setActorClipPose(hakan, 'Idle', t * 0.6);
      }
      poseHakanKneelCuffed(hakan, getInside * 0.35, 1.0);
      hakan.handcuffs.visible = true;
      hakan.handcuffs.position.set(0, 0.86, -0.32);

      // Soft blue interior cabin flash while boarding
      if (t >= 31.2 && t <= 34.4) {
        actionFlashLight.position.set(1.4, 1.35, -44.1);
        actionFlashLight.color.setHex(0xbfdbfe);
        actionFlashLight.intensity = 6.5;
      }

      // Escorting officers
      const esc0 = officers[0];
      esc0.root.visible = true;
      esc0.root.position.set(lerp(-1.45, 0.25, walkToDoor), 0, lerp(-40.8, -43.2, walkToDoor));
      esc0.root.rotation.set(0, yawTo(2.35 - esc0.root.position.x, -44.2 - esc0.root.position.z), 0);
      setActorClipPose(esc0, walkToDoor < 0.96 ? 'Walk' : 'Idle', t * 1.45);

      const esc1 = officers[1];
      esc1.root.visible = true;
      esc1.root.position.set(lerp(-2.5, 0.75, walkToDoor), 0, lerp(-42.1, -45.0, walkToDoor));
      esc1.root.rotation.set(0, yawTo(2.35 - esc1.root.position.x, -44.2 - esc1.root.position.z), 0);
      setActorClipPose(esc1, walkToDoor < 0.96 ? 'Walk' : 'Idle', t * 1.45 + 0.35);

      // Two standing guard officers near Yunus bikes
      officers[2].root.visible = true;
      officers[2].root.position.set(-3.4, 0, -42.5);
      officers[2].root.rotation.set(0, yawTo(hX + 3.4, hZ + 42.5), 0);
      setActorClipPose(officers[2], 'Idle', t * 0.7);
      officers[3].root.visible = true;
      officers[3].root.position.set(2.8, 0, -39.2);
      officers[3].root.rotation.set(0, yawTo(hX - 2.8, hZ + 39.2), 0);
      setActorClipPose(officers[3], 'Direct', t * 0.9);

      sirenLightRed.position.set(1.2, 2.5, -43.8);
      sirenLightBlue.position.set(3.4, 2.5, -44.6);

      // Clean low dolly watching Hakan get escorted to the police car
      const p = seg(t, 30.0, 36.0);
      _camPos.set(lerp(-4.2, -2.5, p), lerp(2.05, 1.75, p), lerp(-38.0, -40.8, p));
      _camLook.set(lerp(0.5, 2.1, p), 1.12, lerp(-43.0, -44.2, p));
      camFov = 45;
    } else {
      // ================== ACT 6: CONVOY TO ANTAKYA POLİS MERKEZİ · 155 ==================
      hakan.root.visible = false; // Inside the police car!
      policeCarBlockR.group.visible = false;

      // Convoy drives North up Atatürk Bulvarı (z = -44 -> -88), then turns RIGHT (East) cleanly into Polis Merkezi!
      const convoySample = (p: number): { x: number; z: number; yaw: number } => {
        const clamped = clamp(p, 0, 1);
        if (clamped < 0.6) {
          const u = clamped / 0.6;
          return { x: 2.35 - u * 1.1, z: lerp(-44.2, -83.0, u), yaw: Math.PI };
        }
        const u = smoothstep(0.6, 1.0, clamped);
        const angle = lerp(Math.PI, Math.PI * 0.5, u);
        const x = lerp(1.25, 18.2, Math.sin(u * Math.PI * 0.5));
        const z = lerp(-83.0, -88.0, 1 - Math.cos(u * Math.PI * 0.5));
        return { x, z, yaw: angle };
      };

      const driveP = seg(t, 35.8, 41.2);
      const mainP = convoySample(driveP);
      const trailP = convoySample(driveP - 0.17);
      const parkBlend = seg(t, 39.6, 41.4);

      yunusC.group.visible = true;
      yunusC.group.position.set(
        lerp(mainP.x + 2.8, 22.8, parkBlend),
        0,
        lerp(mainP.z - 2.6, -85.1, parkBlend),
      );
      yunusC.group.rotation.set(0, mainP.yaw, 0);

      policeCarMain.group.visible = true;
      policeCarMain.group.position.set(mainP.x, 0, mainP.z);
      policeCarMain.group.rotation.set(0, mainP.yaw, 0);

      policeCarBlockL.group.visible = true;
      policeCarBlockL.group.position.set(
        lerp(trailP.x, 11.4, parkBlend),
        0,
        lerp(trailP.z, -88.0, parkBlend),
      );
      policeCarBlockL.group.rotation.set(0, lerp(trailP.yaw, Math.PI * 0.5, parkBlend), 0);

      yunusA.group.visible = true;
      yunusA.group.position.set(
        lerp(mainP.x - 2.2, 22.8, parkBlend),
        0,
        lerp(mainP.z + 2.8, -91.1, parkBlend),
      );
      yunusA.group.rotation.set(0, mainP.yaw, 0);

      yunusB.group.visible = false;

      // Two guards standing proudly outside ANTAKYA POLİS MERKEZİ · 155 entrance!
      officers[0].root.visible = true;
      officers[0].root.position.set(24.6, 0, -85.5);
      officers[0].root.rotation.set(0, -Math.PI * 0.5, 0);
      setActorClipPose(officers[0], 'Idle', t * 0.6);

      officers[1].root.visible = true;
      officers[1].root.position.set(24.6, 0, -90.5);
      officers[1].root.rotation.set(0, -Math.PI * 0.5, 0);
      setActorClipPose(officers[1], 'Idle', t * 0.6 + 0.5);

      sirenLightRed.position.set(mainP.x, 2.7, mainP.z - 1.2);
      sirenLightBlue.position.set(mainP.x, 2.7, mainP.z + 1.2);

      // Majestic crane shot sweeping up in front of ANTAKYA POLİS MERKEZİ · 155!
      if (t < 39.0) {
        const p = linSeg(t, 36.0, 39.0);
        _camPos.set(mainP.x - 6.8, lerp(2.8, 4.4, p), mainP.z + 8.5);
        _camLook.set(mainP.x + 2.5, 1.8, mainP.z - 5.5);
        camFov = 50;
      } else {
        const p = seg(t, 39.0, 44.0);
        _camPos.set(lerp(5.8, 4.2, p), lerp(4.8, 7.6, p), lerp(-82.0, -79.5, p));
        _camLook.set(lerp(24.5, 26.8, p), lerp(3.1, 3.6, p), -88.0);
        camFov = lerp(52, 50, p);
      }
    }

    // Update vehicle lightbar beacons & dynamic siren lights
    const sirensOn = sirenStrength > 0.1;
    updateLightbar(policeCarMain, t, 0.0, sirensOn);
    updateLightbar(policeCarBlockL, t, 0.22, sirensOn);
    updateLightbar(policeCarBlockR, t, 0.44, sirensOn);
    updateLightbar(yunusA, t, 0.12, sirensOn);
    updateLightbar(yunusB, t, 0.36, sirensOn);
    updateLightbar(yunusC, t, 0.52, sirensOn);

    const pulseA = Math.sin(t * 18.0) > 0 ? 1 : 0.12;
    const pulseB = Math.sin(t * 18.0) <= 0 ? 1 : 0.12;
    sirenLightRed.intensity = 24 * sirenStrength * pulseA;
    sirenLightBlue.intensity = 24 * sirenStrength * pulseB;

    // Camera shake during standoff shots
    const sx = camShake > 0 ? Math.sin(t * 95.0) * camShake : 0;
    const sy = camShake > 0 ? Math.cos(t * 117.0) * camShake * 0.7 : 0;
    camera.fov = camFov;
    camera.updateProjectionMatrix();
    camera.position.set(_camPos.x + sx, _camPos.y + sy, _camPos.z);
    camera.lookAt(_camLook);
    sky.position.copy(camera.position);

    // Subtle siren screen edge wash
    const washAlpha = sirensOn && t < 38.5 ? 0.12 * sirenStrength : 0;
    sirenWash.style.opacity = washAlpha.toFixed(3);
    sirenWash.style.background =
      pulseA > 0.5
        ? 'linear-gradient(90deg, rgba(239,68,68,0.45) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 76%, rgba(59,130,246,0.3) 100%)'
        : 'linear-gradient(90deg, rgba(59,130,246,0.38) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 76%, rgba(239,68,68,0.42) 100%)';

    // HUD updates
    const showHud = t >= 3.2 && t < 40.6;
    hudTopLeft.style.opacity = showHud ? '1' : '0';
    hudWanted.style.opacity = showHud ? '1' : '0';
    const isChase = t >= 3.5 && t < 13.5;
    hudSpeed.style.opacity = isChase ? '1' : '0';
    if (isChase) {
      const kmh = Math.round(28 + Math.sin(t * 2.2) * 4 + (t - 3.5) * 1.1);
      hudSpeed.textContent = `HIZ · ${kmh} KM/SA`;
    }
    if (t < 13.5) {
      locText.textContent = 'ANTAKYA · ATATÜRK BULVARI';
      missionText.textContent = 'Bölüm 1 · Polis & Yunus Kovalamacası';
      wantedLabel.textContent = 'POLİS & YUNUS TAKİBİ';
    } else if (t < 21.5) {
      locText.textContent = 'ANTAKYA · BULVAR BARİKATI';
      missionText.textContent = 'Bölüm 2 · Sokak Çatışması';
      wantedLabel.textContent = 'KIRMIZI KOD · KUŞATMA';
    } else if (t < 30.0) {
      locText.textContent = 'ANTAKYA · YUNUS MÜDAHALESİ';
      missionText.textContent = 'Bölüm 3 · Kuşatma ve Kelepçe';
      wantedLabel.textContent = 'GÖZALTI OPERASYONU';
    } else if (t < 36.0) {
      locText.textContent = 'ANTAKYA · EMNİYET EKİPLERİ';
      missionText.textContent = 'Bölüm 4 · Polis Aracına Sevk';
      wantedLabel.textContent = 'ŞÜPHELİ YAKALANDI';
    } else {
      locText.textContent = 'ANTAKYA POLİS MERKEZİ · 155';
      missionText.textContent = 'Bölüm 5 · Karakola İntikal';
      wantedLabel.textContent = 'OPERASYON TAMAMLANDI';
    }
    wantedBadge.style.borderRightColor = pulseA > 0.5 ? '#ef4444' : '#3b82f6';

    // Subtitles
    let activeCue: SubtitleCue | null = null;
    for (const c of SUBTITLES) {
      if (t >= c.t0 && t <= c.t1) {
        activeCue = c;
        break;
      }
    }
    if (activeCue) {
      const f = Math.min(smoothstep(activeCue.t0, activeCue.t0 + 0.25, t), smoothstep(activeCue.t1, activeCue.t1 - 0.25, t));
      subWrap.style.opacity = f.toFixed(3);
      subSpeaker.textContent = activeCue.speaker;
      subText.textContent = activeCue.text;
    } else {
      subWrap.style.opacity = '0';
    }

    // Opening & Closing Title Cards
    if (t < 3.1) {
      const op = smoothstep(0.15, 0.75, t) * (1 - smoothstep(2.2, 3.0, t));
      titleCard.style.opacity = op.toFixed(3);
      titleKicker.textContent = 'HATAY 3D · HİKAYE MODU';
      titleMain.textContent = 'ANTAKYA OPERASYONU';
      titleSub.textContent = 'GERÇEK OYUN İÇİ FRAGMAN';
    } else if (t >= 41.4) {
      const op = smoothstep(41.4, 42.1, t) * (1 - smoothstep(43.3, 44.0, t));
      titleCard.style.opacity = op.toFixed(3);
      titleKicker.textContent = 'HATAY İL EMNİYET MÜDÜRLÜĞÜ · 155';
      titleMain.textContent = 'HATAY 3D';
      titleSub.textContent = 'HİKAYE MODU · ÇOK YAKINDA';
    } else {
      titleCard.style.opacity = '0';
    }

    // Fade in / out curtain
    const fadeIn = 1 - smoothstep(0.0, 0.65, t);
    const fadeOut = smoothstep(43.0, 44.0, t);
    fadeCurtain.style.opacity = Math.max(fadeIn, fadeOut).toFixed(3);

    renderer.render(scene, camera);
    timeReadout.textContent = `${t.toFixed(1)} / ${DURATION.toFixed(1)}s`;
    scrub.value = String(t);
  }

  // Expose deterministic capture API for headless Chromium frame-by-frame recording
  const api = {
    ready: true,
    duration: DURATION,
    seekTo(t: number): void {
      renderAtTime(t);
    },
    renderFrameDataUrl(t: number, quality = 0.92): string {
      renderAtTime(t);
      return renderer.domElement.toDataURL('image/jpeg', quality);
    },
  };
  (window as unknown as { __trailer: typeof api }).__trailer = api;

  // Render initial frame at t = 0.8s (or 0 for capture)
  renderAtTime(CAPTURE_MODE ? 0 : 5.2);

  // Interactive preview controls when viewed in a normal browser
  let playing = false;
  let playT = 0;
  let lastTs = 0;
  const loop = (ts: number) => {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.08, (ts - lastTs) / 1000);
    lastTs = ts;
    playT += dt;
    if (playT > DURATION) playT = 0;
    renderAtTime(playT);
    requestAnimationFrame(loop);
  };
  playBtn.addEventListener('click', () => {
    playing = !playing;
    playBtn.textContent = playing ? 'Duraklat' : 'Oynat';
    if (playing) {
      lastTs = 0;
      requestAnimationFrame(loop);
    }
  });
  scrub.addEventListener('input', () => {
    playT = parseFloat(scrub.value);
    renderAtTime(playT);
  });

  window.addEventListener('resize', () => {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderAtTime(playT);
  });
}

boot().catch((err) => {
  console.error('[Trailer] Boot failed:', err);
  (window as unknown as { __trailerError?: string }).__trailerError = String(err);
});
