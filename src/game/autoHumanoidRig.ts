import * as THREE from 'three';

export interface HumanoidRigProfile {
  /** Normalized heights [0..1] relative to character total height (minY..maxY) */
  hipY: number;
  kneeY: number;
  spineY: number;
  shoulderY: number;
  elbowY: number;
  neckY: number;
  /** Normalized horizontal widths relative to total height */
  hipX: number;
  shoulderX: number;
  /** Minimum |x|/h where sleeves/arms begin separating from torso */
  armStartX: number;
  /** Optional wider |x|/h cutoff below waist (ny <= 0.54) so duty belts/holsters stay on hips */
  armStartXWaist?: number;
  /** Optional narrower |x|/h cutoff below belt height (ny < hipY - 0.01) for hanging fingers/thumbs */
  armStartXBelowBelt?: number;
  /** Bottom Y/h threshold of arms/hands */
  armMinY: number;
  /** Top Y/h threshold of arms/shoulders */
  armMaxY: number;
  /** How to separate left vs right legs ('x' for A-pose, 'z' for mid-stride pose) */
  legSplitMode: 'x' | 'z';
  /** Leg swing amplitude in radians during Walk */
  walkLegSwing: number;
  /** Knee bend amplitude in radians during Walk */
  walkKneeBend: number;
  /** Arm swing amplitude in radians during Walk */
  walkArmSwing: number;
  /** Vertical hip bob fraction of character height during Walk */
  walkBobFrac: number;
  /** If true, start walk swing near model's baked mid-stride pose */
  preStrided?: boolean;
}

export const HUMANOID_RIG_PROFILES: Record<string, HumanoidRigProfile> = {
  police_civilian: {
    hipY: 0.44,
    kneeY: 0.23,
    spineY: 0.56,
    shoulderY: 0.72,
    elbowY: 0.56,
    neckY: 0.79,
    hipX: 0.058,
    shoulderX: 0.138,
    armStartX: 0.112,
    armStartXWaist: 0.139,
    armStartXBelowBelt: 0.114,
    armMinY: 0.26,
    armMaxY: 0.74,
    legSplitMode: 'x',
    walkLegSwing: 0.44,
    walkKneeBend: 0.54,
    walkArmSwing: 0.38,
    walkBobFrac: 0.022,
  },
  winter_char: {
    hipY: 0.44,
    kneeY: 0.23,
    spineY: 0.56,
    shoulderY: 0.71,
    elbowY: 0.56,
    neckY: 0.77,
    hipX: 0.045,
    shoulderX: 0.118,
    armStartX: 0.098,
    armStartXWaist: 0.112,
    armMinY: 0.32,
    armMaxY: 0.74,
    legSplitMode: 'z',
    walkLegSwing: 0.34,
    walkKneeBend: 0.4,
    walkArmSwing: 0.3,
    walkBobFrac: 0.02,
    preStrided: true,
  },
  winter_char_1: {
    hipY: 0.31,
    kneeY: 0.16,
    spineY: 0.42,
    shoulderY: 0.51,
    elbowY: 0.39,
    neckY: 0.56,
    hipX: 0.078,
    shoulderX: 0.155,
    armStartX: 0.138,
    armMinY: 0.17,
    armMaxY: 0.55,
    legSplitMode: 'x',
    walkLegSwing: 0.48,
    walkKneeBend: 0.56,
    walkArmSwing: 0.42,
    walkBobFrac: 0.022,
  },
  winter_char_2: {
    hipY: 0.38,
    kneeY: 0.19,
    spineY: 0.52,
    shoulderY: 0.68,
    elbowY: 0.51,
    neckY: 0.74,
    hipX: 0.09,
    shoulderX: 0.19,
    armStartX: 0.168,
    armMinY: 0.24,
    armMaxY: 0.7,
    legSplitMode: 'x',
    walkLegSwing: 0.48,
    walkKneeBend: 0.56,
    walkArmSwing: 0.42,
    walkBobFrac: 0.022,
  },
  winter_char_3: {
    hipY: 0.35,
    kneeY: 0.18,
    spineY: 0.49,
    shoulderY: 0.65,
    elbowY: 0.48,
    neckY: 0.71,
    hipX: 0.08,
    shoulderX: 0.185,
    armStartX: 0.165,
    armStartXWaist: 0.175,
    armMinY: 0.2,
    armMaxY: 0.68,
    legSplitMode: 'x',
    walkLegSwing: 0.48,
    walkKneeBend: 0.56,
    walkArmSwing: 0.42,
    walkBobFrac: 0.022,
  },
  winter_char_4: {
    hipY: 0.39,
    kneeY: 0.2,
    spineY: 0.53,
    shoulderY: 0.69,
    elbowY: 0.51,
    neckY: 0.75,
    hipX: 0.095,
    shoulderX: 0.198,
    armStartX: 0.175,
    armStartXWaist: 0.182,
    armMinY: 0.22,
    armMaxY: 0.71,
    legSplitMode: 'x',
    walkLegSwing: 0.48,
    walkKneeBend: 0.56,
    walkArmSwing: 0.42,
    walkBobFrac: 0.022,
  },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

function eulerTrack(name: string, times: number[], samples: Array<[number, number, number]>): THREE.QuaternionKeyframeTrack {
  const vals: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const [rx, ry, rz] = samples[i];
    _e.set(rx, ry, rz, 'YXZ');
    _q.setFromEuler(_e);
    vals.push(_q.x, _q.y, _q.z, _q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, vals);
}

function buildHumanoidClips(
  p: HumanoidRigProfile,
  hipsRestX: number,
  hipsRestY: number,
  h: number,
): THREE.AnimationClip[] {
  const N = 12;
  const makeTimes = (dur: number) => Array.from({ length: N + 1 }, (_, i) => (i / N) * dur);

  // ---- Walk (1.000s, exact match with hatay_male.glb & hatay_female.glb) ----
  const walkDur = 1.0;
  const wTimes = makeTimes(walkDur);
  const wHipsPos: number[] = [];
  const wHipsRot: Array<[number, number, number]> = [];
  const wSpineRot: Array<[number, number, number]> = [];
  const wHeadRot: Array<[number, number, number]> = [];
  const wLUpLeg: Array<[number, number, number]> = [];
  const wLLeg: Array<[number, number, number]> = [];
  const wRUpLeg: Array<[number, number, number]> = [];
  const wRLeg: Array<[number, number, number]> = [];
  const wLUArm: Array<[number, number, number]> = [];
  const wLFArm: Array<[number, number, number]> = [];
  const wRUArm: Array<[number, number, number]> = [];
  const wRFArm: Array<[number, number, number]> = [];

  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const ph = u * Math.PI * 2;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    // For pre-strided models (winter_char), bias swing slightly around rest pose so legs smoothly pass each other
    const legA = p.preStrided ? s * p.walkLegSwing - 0.14 : s * p.walkLegSwing;
    const legB = p.preStrided ? -s * p.walkLegSwing + 0.14 : -s * p.walkLegSwing;

    // Knee bends backward (+X rotation tilts lower leg toward -Z!) when swinging forward/lifting
    const kneeA = Math.max(0, Math.sin(ph + 0.55)) * p.walkKneeBend + 0.04;
    const kneeB = Math.max(0, Math.sin(ph + Math.PI + 0.55)) * p.walkKneeBend + 0.04;

    // Non-negative double-frequency hip bob so feet never dip below ground mid-stride
    const bob = Math.abs(s) * 0.55 * h * p.walkBobFrac;
    wHipsPos.push(hipsRestX, hipsRestY + bob, 0);
    wHipsRot.push([0.025, s * 0.065, c * 0.02]);
    wSpineRot.push([0.02, -s * 0.075, -c * 0.018]);
    wHeadRot.push([-0.02, s * 0.025, 0]);

    // +Z is forward, so negative X rotation swings a downward limb forward toward +Z!
    wLUpLeg.push([-legA, 0, 0]);
    wLLeg.push([kneeA, 0, 0]);
    wRUpLeg.push([-legB, 0, 0]);
    wRLeg.push([kneeB, 0, 0]);

    // Arms swing opposite to legs
    const armA = -s * p.walkArmSwing;
    const armB = s * p.walkArmSwing;
    wLUArm.push([-armA, 0, 0.03]);
    wLFArm.push([-Math.max(0.08, 0.18 + Math.sin(-ph) * 0.18), 0, 0]);
    wRUArm.push([-armB, 0, -0.03]);
    wRFArm.push([-Math.max(0.08, 0.18 + Math.sin(ph) * 0.18), 0, 0]);
  }

  const walkClip = new THREE.AnimationClip('Walk', walkDur, [
    new THREE.VectorKeyframeTrack('Hips.position', wTimes, wHipsPos),
    eulerTrack('Hips', wTimes, wHipsRot),
    eulerTrack('Spine', wTimes, wSpineRot),
    eulerTrack('Head', wTimes, wHeadRot),
    eulerTrack('LeftUpLeg', wTimes, wLUpLeg),
    eulerTrack('LeftLeg', wTimes, wLLeg),
    eulerTrack('RightUpLeg', wTimes, wRUpLeg),
    eulerTrack('RightLeg', wTimes, wRLeg),
    eulerTrack('LeftUpperArm', wTimes, wLUArm),
    eulerTrack('LeftForeArm', wTimes, wLFArm),
    eulerTrack('RightUpperArm', wTimes, wRUArm),
    eulerTrack('RightForeArm', wTimes, wRFArm),
  ]);

  // ---- Run (0.640s, exact match with hatay_male.glb & hatay_female.glb) ----
  const runDur = 0.64;
  const rTimes = makeTimes(runDur);
  const rHipsPos: number[] = [];
  const rHipsRot: Array<[number, number, number]> = [];
  const rSpineRot: Array<[number, number, number]> = [];
  const rLUpLeg: Array<[number, number, number]> = [];
  const rLLeg: Array<[number, number, number]> = [];
  const rRUpLeg: Array<[number, number, number]> = [];
  const rRLeg: Array<[number, number, number]> = [];
  const rLUArm: Array<[number, number, number]> = [];
  const rLFArm: Array<[number, number, number]> = [];
  const rRUArm: Array<[number, number, number]> = [];
  const rRFArm: Array<[number, number, number]> = [];

  for (let i = 0; i <= N; i++) {
    const ph = (i / N) * Math.PI * 2;
    const s = Math.sin(ph);
    const legA = s * p.walkLegSwing * 1.42;
    const legB = -s * p.walkLegSwing * 1.42;
    const kneeA = Math.max(0.06, Math.sin(ph + 0.55)) * p.walkKneeBend * 1.4;
    const kneeB = Math.max(0.06, Math.sin(ph + Math.PI + 0.55)) * p.walkKneeBend * 1.4;
    rHipsPos.push(hipsRestX, hipsRestY + Math.abs(s) * h * p.walkBobFrac * 1.9, 0);
    rHipsRot.push([0.1, s * 0.09, 0]);
    rSpineRot.push([0.06, -s * 0.11, 0]);
    rLUpLeg.push([-legA, 0, 0]);
    rLLeg.push([kneeA, 0, 0]);
    rRUpLeg.push([-legB, 0, 0]);
    rRLeg.push([kneeB, 0, 0]);
    rLUArm.push([s * p.walkArmSwing * 1.45, 0, 0.05]);
    rLFArm.push([-0.68, 0, 0]);
    rRUArm.push([-s * p.walkArmSwing * 1.45, 0, -0.05]);
    rRFArm.push([-0.68, 0, 0]);
  }

  const runClip = new THREE.AnimationClip('Run', runDur, [
    new THREE.VectorKeyframeTrack('Hips.position', rTimes, rHipsPos),
    eulerTrack('Hips', rTimes, rHipsRot),
    eulerTrack('Spine', rTimes, rSpineRot),
    eulerTrack('LeftUpLeg', rTimes, rLUpLeg),
    eulerTrack('LeftLeg', rTimes, rLLeg),
    eulerTrack('RightUpLeg', rTimes, rRUpLeg),
    eulerTrack('RightLeg', rTimes, rRLeg),
    eulerTrack('LeftUpperArm', rTimes, rLUArm),
    eulerTrack('LeftForeArm', rTimes, rLFArm),
    eulerTrack('RightUpperArm', rTimes, rRUArm),
    eulerTrack('RightForeArm', rTimes, rRFArm),
  ]);

  // ---- Idle (3.000s, calm breathing & subtle head look) ----
  const idleDur = 3.0;
  const iTimes = makeTimes(idleDur);
  const iHipsPos: number[] = [];
  const iSpine: Array<[number, number, number]> = [];
  const iHead: Array<[number, number, number]> = [];
  const iLUArm: Array<[number, number, number]> = [];
  const iRUArm: Array<[number, number, number]> = [];

  for (let i = 0; i <= N; i++) {
    const ph = (i / N) * Math.PI * 2;
    const br = Math.sin(ph);
    iHipsPos.push(hipsRestX, hipsRestY + (br * 0.5 + 0.5) * h * 0.004, 0);
    iSpine.push([br * 0.018, Math.sin(ph * 0.5) * 0.015, 0]);
    iHead.push([br * 0.015, Math.sin(ph) * 0.055, 0]);
    iLUArm.push([br * 0.02, 0, 0.025 + br * 0.01]);
    iRUArm.push([-br * 0.02, 0, -0.025 - br * 0.01]);
  }

  const idleClip = new THREE.AnimationClip('Idle', idleDur, [
    new THREE.VectorKeyframeTrack('Hips.position', iTimes, iHipsPos),
    eulerTrack('Spine', iTimes, iSpine),
    eulerTrack('Head', iTimes, iHead),
    eulerTrack('LeftUpperArm', iTimes, iLUArm),
    eulerTrack('RightUpperArm', iTimes, iRUArm),
  ]);

  // ---- Talk (2.400s, natural head nod & right forearm gesture) ----
  const talkDur = 2.4;
  const tTimes = makeTimes(talkDur);
  const tSpine: Array<[number, number, number]> = [];
  const tHead: Array<[number, number, number]> = [];
  const tRUArm: Array<[number, number, number]> = [];
  const tRFArm: Array<[number, number, number]> = [];

  for (let i = 0; i <= N; i++) {
    const ph = (i / N) * Math.PI * 2;
    tSpine.push([Math.sin(ph) * 0.025, Math.sin(ph * 2) * 0.03, 0]);
    tHead.push([Math.sin(ph * 2) * 0.06, Math.cos(ph) * 0.06, 0]);
    tRUArm.push([-0.32 + Math.sin(ph) * 0.14, 0, -0.06]);
    tRFArm.push([-0.45 + Math.cos(ph * 2) * 0.18, 0, 0]);
  }

  const talkClip = new THREE.AnimationClip('Talk', talkDur, [
    eulerTrack('Spine', tTimes, tSpine),
    eulerTrack('Head', tTimes, tHead),
    eulerTrack('RightUpperArm', tTimes, tRUArm),
    eulerTrack('RightForeArm', tTimes, tRFArm),
  ]);

  // ---- Direct (2.200s, gentle signal wave) ----
  const dirDur = 2.2;
  const dTimes = makeTimes(dirDur);
  const dRUArm: Array<[number, number, number]> = [];
  const dRFArm: Array<[number, number, number]> = [];
  for (let i = 0; i <= N; i++) {
    const ph = (i / N) * Math.PI * 2;
    dRUArm.push([-0.46, 0, -0.14 + Math.sin(ph) * 0.08]);
    dRFArm.push([-0.58 + Math.sin(ph) * 0.22, 0, 0]);
  }
  const directClip = new THREE.AnimationClip('Direct', dirDur, [
    eulerTrack('RightUpperArm', dTimes, dRUArm),
    eulerTrack('RightForeArm', dTimes, dRFArm),
  ]);

  return [idleClip, walkClip, runClip, talkClip, directClip];
}

/**
 * Converts a static unrigged humanoid Meshy GLB scene into a real 11-bone `THREE.SkinnedMesh`
 * with smooth anatomical skin weights and natural `Idle` / `Walk` / `Run` / `Talk` / `Direct`
 * `THREE.AnimationClip`s matching the speed and stride cadence of `hatay_male.glb` & `hatay_female.glb`.
 */
export function buildAutoRiggedHumanoid(
  sourceScene: THREE.Group,
  profile: HumanoidRigProfile,
): { scene: THREE.Group; clips: THREE.AnimationClip[] } | null {
  let srcMesh: THREE.Mesh | null = null;
  sourceScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !srcMesh) {
      srcMesh = obj;
    }
  });
  if (!srcMesh) return null;
  const mesh = srcMesh as THREE.Mesh;

  sourceScene.updateMatrixWorld(true);
  const bakedGeo = mesh.geometry.clone();
  bakedGeo.applyMatrix4(mesh.matrixWorld);
  bakedGeo.computeBoundingBox();
  const box = bakedGeo.boundingBox;
  if (!box) return null;

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const h = size.y;
  if (h < 0.05 || !Number.isFinite(h)) return null;

  const minY = box.min.y;
  const cx = center.x;

  // Bone indices:
  // 0: Hips, 1: Spine, 2: Head,
  // 3: LeftUpperArm, 4: LeftForeArm, 5: RightUpperArm, 6: RightForeArm,
  // 7: LeftUpLeg, 8: LeftLeg, 9: RightUpLeg, 10: RightLeg
  const hipsBone = new THREE.Bone();
  hipsBone.name = 'Hips';
  const hipsY = minY + h * profile.hipY;
  hipsBone.position.set(cx, hipsY, 0);

  const spineBone = new THREE.Bone();
  spineBone.name = 'Spine';
  const spineY = minY + h * profile.spineY;
  spineBone.position.set(0, spineY - hipsY, 0);
  hipsBone.add(spineBone);

  const headBone = new THREE.Bone();
  headBone.name = 'Head';
  const neckY = minY + h * profile.neckY;
  headBone.position.set(0, neckY - spineY, 0);
  spineBone.add(headBone);

  const shY = minY + h * profile.shoulderY;
  const elY = minY + h * profile.elbowY;
  const shX = h * profile.shoulderX;

  const lUpperArm = new THREE.Bone();
  lUpperArm.name = 'LeftUpperArm';
  lUpperArm.position.set(shX, shY - spineY, 0);
  spineBone.add(lUpperArm);

  const lForeArm = new THREE.Bone();
  lForeArm.name = 'LeftForeArm';
  lForeArm.position.set(0, elY - shY, 0);
  lUpperArm.add(lForeArm);

  const rUpperArm = new THREE.Bone();
  rUpperArm.name = 'RightUpperArm';
  rUpperArm.position.set(-shX, shY - spineY, 0);
  spineBone.add(rUpperArm);

  const rForeArm = new THREE.Bone();
  rForeArm.name = 'RightForeArm';
  rForeArm.position.set(0, elY - shY, 0);
  rUpperArm.add(rForeArm);

  const kneeY = minY + h * profile.kneeY;
  const hipX = h * profile.hipX;

  const lUpLeg = new THREE.Bone();
  lUpLeg.name = 'LeftUpLeg';
  lUpLeg.position.set(hipX, 0, 0);
  hipsBone.add(lUpLeg);

  const lLeg = new THREE.Bone();
  lLeg.name = 'LeftLeg';
  lLeg.position.set(0, kneeY - hipsY, 0);
  lUpLeg.add(lLeg);

  const rUpLeg = new THREE.Bone();
  rUpLeg.name = 'RightUpLeg';
  rUpLeg.position.set(-hipX, 0, 0);
  hipsBone.add(rUpLeg);

  const rLeg = new THREE.Bone();
  rLeg.name = 'RightLeg';
  rLeg.position.set(0, kneeY - hipsY, 0);
  rUpLeg.add(rLeg);

  const bones: THREE.Bone[] = [
    hipsBone,
    spineBone,
    headBone,
    lUpperArm,
    lForeArm,
    rUpperArm,
    rForeArm,
    lUpLeg,
    lLeg,
    rUpLeg,
    rLeg,
  ];

  // Assign smooth vertex skin weights
  const posAttr = bakedGeo.attributes.position as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const skinIndices = new Uint16Array(vertCount * 4);
  const skinWeights = new Float32Array(vertCount * 4);

  for (let i = 0; i < vertCount; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    const ny = (vy - minY) / h;
    const nx = (vx - cx) / h;
    const absX = Math.abs(nx);
    const nz = vz / h;

    // Accumulate weights for up to 11 bones, then take top 4 normalized
    const w = new Float32Array(11);

    // Arm mask (outer sides within arm Y range; optional wider waist cutoff locks duty belts/holsters on hips)
    let armMask = 0;
    if (ny >= profile.armMinY - 0.03 && ny <= profile.armMaxY + 0.03) {
      const upperT = smoothstep(profile.elbowY - 0.04, profile.shoulderY - 0.06, ny);
      let startX = profile.armStartXWaist != null
        ? profile.armStartXWaist + (profile.armStartX - profile.armStartXWaist) * upperT
        : profile.armStartX;
      // Below the duty belt, hanging fingers/thumb sit closer to the thigh than the belt holster
      if (profile.armStartXBelowBelt != null && ny < profile.hipY - 0.01) {
        const belowBelt = 1 - smoothstep(profile.hipY - 0.06, profile.hipY - 0.01, ny);
        startX = startX + (profile.armStartXBelowBelt - startX) * belowBelt;
      }
      // Tight cutoff below the elbow so hands/gloves and belt gear cleanly separate across the air gap
      const fadeHalf = profile.armStartXWaist != null
        ? 0.006 + 0.018 * upperT
        : 0.018;
      const horiz = smoothstep(startX - fadeHalf, startX + fadeHalf, absX);
      const lowFade = smoothstep(profile.armMinY - 0.03, profile.armMinY + 0.035, ny);
      const highFade = 1 - smoothstep(profile.armMaxY - 0.035, profile.armMaxY + 0.03, ny);
      armMask = horiz * lowFade * highFade;
    }

    // Leg mask (below hips, excluding hanging hands)
    const legMask = (1 - smoothstep(profile.hipY - 0.045, profile.hipY + 0.045, ny)) * (1 - armMask);

    // Head mask (above neck)
    const headMask = smoothstep(profile.neckY - 0.035, profile.neckY + 0.04, ny) * (1 - armMask * 0.7);

    // Body core mask (remaining)
    const coreMask = Math.max(0, 1 - armMask - legMask - headMask);

    // Arm upper vs forearm split
    if (armMask > 1e-4) {
      const isLeft = nx >= 0;
      const foreT = 1 - smoothstep(profile.elbowY - 0.04, profile.elbowY + 0.04, ny);
      if (isLeft) {
        w[3] += armMask * (1 - foreT);
        w[4] += armMask * foreT;
      } else {
        w[5] += armMask * (1 - foreT);
        w[6] += armMask * foreT;
      }
    }

    // Leg upper vs calf/foot split
    if (legMask > 1e-4) {
      const kneeT = 1 - smoothstep(profile.kneeY - 0.04, profile.kneeY + 0.04, ny);
      let leftFrac: number;
      if (profile.legSplitMode === 'z') {
        // For pre-strided winter_char: split front (+Z) vs rear (-Z) leg smoothly
        leftFrac = smoothstep(-0.02, 0.02, nz);
      } else {
        // Standard A-pose left (+X) vs right (-X) split
        leftFrac = smoothstep(-0.015, 0.015, nx);
      }
      const rightFrac = 1 - leftFrac;
      w[7] += legMask * leftFrac * (1 - kneeT);
      w[8] += legMask * leftFrac * kneeT;
      w[9] += legMask * rightFrac * (1 - kneeT);
      w[10] += legMask * rightFrac * kneeT;
    }

    // Head
    w[2] += headMask;

    // Torso core: hips vs spine
    if (coreMask > 1e-4) {
      const spineT = smoothstep(profile.hipY - 0.02, profile.spineY + 0.04, ny);
      w[0] += coreMask * (1 - spineT);
      w[1] += coreMask * spineT;
    }

    // Pick top 4 bone influences and normalize
    const idxList = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    idxList.sort((a, b) => w[b] - w[a]);
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += w[idxList[k]];
    const o = i * 4;
    if (sum > 1e-6) {
      for (let k = 0; k < 4; k++) {
        skinIndices[o + k] = idxList[k];
        skinWeights[o + k] = w[idxList[k]] / sum;
      }
    } else {
      skinIndices[o] = 0;
      skinWeights[o] = 1;
    }
  }

  bakedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  bakedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  bakedGeo.userData.sharedNeighborhoodAsset = true;

  const skinnedMesh = new THREE.SkinnedMesh(bakedGeo, mesh.material);
  skinnedMesh.name = mesh.name || 'auto_rigged_humanoid';
  skinnedMesh.frustumCulled = false;
  skinnedMesh.castShadow = false;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.userData.sharedNeighborhoodAsset = true;

  const rootGroup = new THREE.Group();
  rootGroup.name = 'auto_rigged_root';
  rootGroup.add(skinnedMesh);
  rootGroup.add(hipsBone);
  rootGroup.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.bind(skeleton);

  const clips = buildHumanoidClips(profile, cx, hipsY, h);
  return { scene: rootGroup, clips };
}
