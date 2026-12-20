import * as THREE from 'three';
import {
  buildAntakyaPoliceCarVisual,
  buildAntakyaYunusVisual,
  buildStandingYunusOfficer,
  type AntakyaExtrasPack,
  type AntakyaVehicleVisual,
} from './antakyaExtras';
import { spawnHatayNpcInstance } from './hatayNpcRig';
import type { ExternalCharacterController } from './threeHelpers';
import type { PoliceCheckpointCase, PoliceCheckpointOutcome } from './types';

export interface CheckpointTrafficVehicleRef {
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  label?: string;
  isEmergencySkip: boolean;
}

export interface CheckpointSpec {
  id: string;
  title: string;
  district: string;
  /** Stop-line road center where traffic halts */
  x: number;
  z: number;
  /** Travel direction unit vector along the controlled lane */
  laneDirX: number;
  laneDirZ: number;
  /** Shoulder side multiplier (+1 or -1 perpendicular to laneDir) where police vehicles park */
  shoulderSide: 1 | -1;
  /** Extra Yunus/Asayiş presence on main boulevard */
  major: boolean;
  policeCarKind: 'police' | 'traffic_police';
  yunusRiders: 1 | 2;
}

export const ANTAKYA_CHECKPOINT_SPECS: readonly CheckpointSpec[] = [
  {
    id: 'cp_ataturk_merkez',
    title: 'Atatürk Bulvarı Uygulama Noktası',
    district: 'Atatürk Bulvarı · Merkez',
    x: 3.8,
    z: -74,
    laneDirX: 0,
    laneDirZ: 1,
    shoulderSide: 1,
    major: true,
    policeCarKind: 'traffic_police',
    yunusRiders: 2,
  },
  {
    id: 'cp_tas_kopru',
    title: 'Taş Köprü Kordon Kontrol Noktası',
    district: 'Asi Kordonu · Taş Köprü',
    x: -51.5,
    z: -102,
    laneDirX: 0,
    laneDirZ: 1,
    shoulderSide: 1,
    major: false,
    policeCarKind: 'police',
    yunusRiders: 2,
  },
  {
    id: 'cp_cumhuriyet',
    title: 'Cumhuriyet Meydanı Yunus Noktası',
    district: 'Cumhuriyet Meydanı Bulvarı',
    x: -165,
    z: -337,
    laneDirX: 1,
    laneDirZ: 0,
    shoulderSide: -1,
    major: true,
    policeCarKind: 'police',
    yunusRiders: 2,
  },
  {
    id: 'cp_gunduz_dogu',
    title: 'Gündüz Kavşağı Asayiş Uygulama',
    district: 'Doğu Bulvarı · Gündüz Kavşağı',
    x: 110,
    z: -225,
    laneDirX: 0,
    laneDirZ: 1,
    shoulderSide: 1,
    major: false,
    policeCarKind: 'traffic_police',
    yunusRiders: 2,
  },
];

const HATAY_PLATES = [
  '31 HTY 428',
  '31 ATK 107',
  '31 DFN 092',
  '31 KNF 614',
  '31 ASI 553',
  '31 HRB 204',
  '31 SRD 819',
  '31 ISK 310',
  '31 MRD 742',
  '31 ANT 031',
  '31 BLV 685',
  '31 KRL 199',
];

const DRIVER_NAMES = [
  'Ahmet Yılmaz',
  'Fatma Demir',
  'Serkan Kara',
  'Zeliha Arslan',
  'Murat Özdemir',
  'Cemile Kaya',
  'Kadir Şahin',
  'Hülya Çelik',
  'Tarkan Güneş',
  'Yusuf Aydın',
  'Dilek Polat',
  'Ömer Erdoğan',
];

const VEHICLE_POOL = [
  'Ford Transit (Beyaz Van)',
  'Nissan Qashqai SUV',
  'Toyota Supra MK4',
  'Togg T10X',
  'Hatay Minibüs',
  'Motosiklet (Sivil)',
];

const LICENSE_FINDINGS_CLEAN = [
  'B/A2 sınıfı ehliyet geçerli, ruhsat ve sigorta güncel. GBT kaydı temiz.',
  'Tüm belgeler eksiksiz. Araç muayenesi geçerli, sürücü kaydı temiz.',
];

const LICENSE_FINDINGS_ISSUE = [
  'Zorunlu trafik sigortası süresi 12 gün geçmiş! Uyarı veya ceza gerekli.',
  'Sürücü belgesi yanında değil; TC üzerinden GBT sorgusu temiz, işlem yapılabilir.',
  'Ön cam filmi standart üstü; ruhsatta işli değil.',
];

const BODY_SEARCH_CLEAN = [
  'Üst araması tamamlandı: cüzdan, telefon ve anahtarlık dışında bulgu yok.',
  'Kişi üst kontrolü temiz. Şüpheli eşya tespit edilmedi.',
];

const BODY_SEARCH_ISSUE = [
  'Ceket cebinde ruhsatsız kesici alet (çakı) tespit edildi! Tutanağa eklendi.',
  'Şüpheli davranış nedeniyle detaylı üst araması yapıldı: kayıtsız paket incelemeye alındı.',
];

const CAR_SEARCH_CLEAN = [
  'Torpido ve bagaj araması tamamlandı: ilk yardım çantası, yangın tüpü ve üçgen reflektör tam.',
  'Araç içi ve bagaj kontrolü temiz. Yasal olmayan bulgu yok.',
];

const CAR_SEARCH_ISSUE = [
  'Bagajda ilk yardım çantası ve yangın tüpü eksik! İdari uyarı / ceza önerilir.',
  'Arka koltuk altında faturasız ticari malzeme kolisi görüldü; kayıt altına alındı.',
];

function createCheckpointSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0a1f44';
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 20;
    ctx.strokeRect(16, 16, 992, 352);

    // Hazard stripe bottom bar
    for (let x = 0; x < 1024; x += 96) {
      ctx.fillStyle = (x / 96) % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(x, 292, 96, 68);
    }

    // Crisp Turkish red-white flag badge
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(56, 56, 132, 88);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(108, 100, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(116, 100, 19, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe033';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 586, 126);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 512, 234);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function createStopLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 176, 512, 52);
    ctx.fillStyle = '#ffe033';
    ctx.font = '900 132px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DUR', 256, 142);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function makeTrafficCone(coneMat: THREE.MeshStandardMaterial, stripeMat: THREE.MeshStandardMaterial, baseMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), baseMat);
  base.position.y = 0.025;
  g.add(base);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.17, 0.56, 10), coneMat);
  body.position.y = 0.31;
  g.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.125, 0.14, 10), stripeMat);
  stripe.position.y = 0.35;
  g.add(stripe);
  return g;
}

type CheckpointRuntimeState = 'idle' | 'stopping' | 'inspecting' | 'cleared';

interface CheckpointOfficerSlot {
  group: THREE.Group;
  ctrl: ExternalCharacterController;
  role: 'traffic_officer' | 'police_civilian';
  basePos: THREE.Vector3;
  baseYaw: number;
  currentYaw: number;
  inspectOffsetSide: number;
  inspectOffsetFwd: number;
  maxPostRadius: number;
}

interface CheckpointDismountedYunus {
  group: THREE.Group;
  ctrl: ExternalCharacterController;
  bikePos: THREE.Vector3;
  inspectPos: THREE.Vector3;
  baseYaw: number;
  currentYaw: number;
  mounted: boolean;
}

interface ActiveCheckpointRuntime {
  spec: CheckpointSpec;
  group: THREE.Group;
  signTex: THREE.CanvasTexture;
  stopLineTex: THREE.CanvasTexture;
  beaconLeft: THREE.Mesh;
  beaconRight: THREE.Mesh;
  statusLamp: THREE.Mesh;
  policeLightbarA?: THREE.Mesh;
  policeLightbarB?: THREE.Mesh;
  yunusLightbarA?: THREE.Mesh;
  yunusLightbarB?: THREE.Mesh;
  yunusVisual?: AntakyaVehicleVisual;
  yunusPassenger?: THREE.Object3D;
  dismountedYunus?: CheckpointDismountedYunus;
  officers: CheckpointOfficerSlot[];
  state: CheckpointRuntimeState;
  stateTimer: number;
  /** Currently inspected AI vehicle object reference (weakly held while active) */
  stoppedAgent: object | null;
  stoppedAgentLabel: string;
  /** Seconds since evaluateTrafficStop last confirmed stoppedAgent is still at the stop line */
  stoppedLastSeen: number;
  cooldownAgents: Map<object, number>;
  phase: number;
  currentCaseCounter: number;
}

export interface NearbyCheckpointInfo {
  id: string;
  title: string;
  district: string;
  stateLabel: string;
  isDrivingPlayer: boolean;
  stoppedVehicleLabel: string | null;
  distance: number;
}

export class PoliceCheckpointSystem {
  public readonly root = new THREE.Group();
  private readonly runtimes: ActiveCheckpointRuntime[] = [];
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];
  private disposed = false;
  private animPhase = 0;

  constructor(private readonly extrasPack: AntakyaExtrasPack | null) {
    this.root.name = 'antakya_police_checkpoints';
    this.buildCheckpoints();
  }

  private buildCheckpoints(): void {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55, metalness: 0.05 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
    });
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82, metalness: 0.1 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
    this.sharedMats.push(coneMat, stripeMat, baseMat, poleMat);

    const stopLineGeo = new THREE.PlaneGeometry(3.8, 1.9);
    const stopLineMatBase = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.07, 1.88, 8);
    const signGeo = new THREE.BoxGeometry(2.6, 0.96, 0.1);
    const lampGeo = new THREE.SphereGeometry(0.16, 10, 10);
    this.sharedGeos.push(stopLineGeo, poleGeo, signGeo, lampGeo);

    for (let i = 0; i < ANTAKYA_CHECKPOINT_SPECS.length; i++) {
      const spec = ANTAKYA_CHECKPOINT_SPECS[i];
      const grp = new THREE.Group();
      grp.name = `checkpoint_${spec.id}`;
      grp.position.set(spec.x, 0, spec.z);

      // Rotate local +Z along laneDir
      const laneYaw = Math.atan2(spec.laneDirX, spec.laneDirZ);
      grp.rotation.y = laneYaw;

      // Ground DUR stop line
      const stopLineTex = createStopLineTexture();
      const stopLineMat = new THREE.MeshBasicMaterial({ map: stopLineTex, ...stopLineMatBase });
      this.sharedMats.push(stopLineMat);
      const stopLine = new THREE.Mesh(stopLineGeo, stopLineMat);
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(0, 0.045, 2.2);
      grp.add(stopLine);

      // Shoulder side (+X in local coords is RIGHT of travel direction, wait: if +Z is forward, +X is LEFT looking forward?
      // Let's keep consistency: x_side = spec.shoulderSide * offset
      const s = spec.shoulderSide;

      // Approach diagonal orange traffic cones funneling cars into the check lane
      const coneOffsets: Array<[number, number]> = [
        [s * 2.2, -9.5],
        [s * 2.0, -6.2],
        [s * 1.9, -2.8],
        [s * 1.95, 0.6],
        [s * 2.25, 4.0],
        [-s * 2.05, -2.0],
        [-s * 2.05, 1.8],
      ];
      for (const [cx, cz] of coneOffsets) {
        const cone = makeTrafficCone(coneMat, stripeMat, baseMat);
        cone.position.set(cx, 0, cz);
        grp.add(cone);
      }

      // Signboard & flashing LED beacons on shoulder
      const signTex = createCheckpointSignTexture('POLİS KONTROL', 'DUR · EHLİYET / ARAMA');
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.12 });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x0f2547, roughness: 0.5, metalness: 0.35 });
      this.sharedMats.push(signMat, sideMat);

      const post = new THREE.Mesh(poleGeo, poleMat);
      post.position.set(s * 3.1, 0.94, 1.5);
      grp.add(post);

      const board = new THREE.Mesh(signGeo, [sideMat, sideMat, sideMat, sideMat, signMat, signMat]);
      board.position.set(s * 3.1, 2.35, 1.5);
      board.rotation.y = Math.PI; // face approaching traffic (-Z -> +Z)
      grp.add(board);

      const bLeftMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const bRightMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      });
      this.sharedMats.push(bLeftMat, bRightMat, lampMat);

      const beaconLeft = new THREE.Mesh(lampGeo, bLeftMat);
      beaconLeft.position.set(s * 2.15, 2.9, 1.5);
      grp.add(beaconLeft);

      const beaconRight = new THREE.Mesh(lampGeo, bRightMat);
      beaconRight.position.set(s * 4.05, 2.9, 1.5);
      grp.add(beaconRight);

      const statusLamp = new THREE.Mesh(lampGeo, lampMat);
      statusLamp.scale.setScalar(1.3);
      statusLamp.position.set(s * 3.1, 3.05, 1.5);
      grp.add(statusLamp);

      // Parked authentic Turkish Police / Traffic Police Car & Yunus Motorcycle on shoulder
      let policeLightbarA: THREE.Mesh | undefined;
      let policeLightbarB: THREE.Mesh | undefined;
      let yunusLightbarA: THREE.Mesh | undefined;
      let yunusLightbarB: THREE.Mesh | undefined;
      let yunusVisual: AntakyaVehicleVisual | undefined;
      let yunusPassenger: THREE.Object3D | undefined;
      let dismountedYunus: CheckpointDismountedYunus | undefined;

      if (this.extrasPack) {
        const carVis = buildAntakyaPoliceCarVisual(this.extrasPack, spec.policeCarKind);
        if (carVis) {
          // Parked clearly outside officer walkways & stopped traffic lane (zero clipping!)
          carVis.group.position.set(s * 5.65, 0.02, -4.6);
          carVis.group.rotation.y = s * -0.22;
          grp.add(carVis.group);
          policeLightbarA = carVis.lightbarA;
          policeLightbarB = carVis.lightbarB;
        }
        const yunusVis = buildAntakyaYunusVisual(this.extrasPack, spec.yunusRiders);
        if (yunusVis) {
          yunusVis.group.position.set(s * 4.45, 0.02, 5.8);
          yunusVis.group.rotation.y = s * 0.18;
          grp.add(yunusVis.group);
          yunusVisual = yunusVis;
          yunusLightbarA = yunusVis.lightbarA;
          yunusLightbarB = yunusVis.lightbarB;
          yunusPassenger = yunusVis.passengerMesh;
        }
      }

      this.root.add(grp);

      const runtime: ActiveCheckpointRuntime = {
        spec,
        group: grp,
        signTex,
        stopLineTex,
        beaconLeft,
        beaconRight,
        statusLamp,
        policeLightbarA,
        policeLightbarB,
        yunusLightbarA,
        yunusLightbarB,
        yunusVisual,
        yunusPassenger,
        dismountedYunus,
        officers: [],
        state: 'idle',
        stateTimer: 0,
        stoppedAgent: null,
        stoppedAgentLabel: '',
        stoppedLastSeen: 0,
        cooldownAgents: new Map(),
        phase: i * 1.43,
        currentCaseCounter: i * 17 + 1,
      };
      this.runtimes.push(runtime);
    }

    void this.hydrateOfficers();
  }

  private async hydrateOfficers(): Promise<void> {
    for (const rt of this.runtimes) {
      if (this.disposed) return;
      const s = rt.spec.shoulderSide;
      // Core officers kept strictly outside both the wide vehicle stop-lane (|x| >= 2.25m)
      // and parked police/Yunus vehicle footprints (police car at s*5.65,-4.6; bike at s*4.45,5.8).
      const slots: Array<{
        role: 'traffic_officer' | 'police_civilian';
        x: number;
        z: number;
        yaw: number;
        inspectOffsetSide: number;
        inspectOffsetFwd: number;
        maxPostRadius: number;
      }> = [
        {
          role: 'traffic_officer',
          x: s * 2.75,
          z: 2.55,
          yaw: s < 0 ? Math.PI * 0.62 : -Math.PI * 0.62,
          inspectOffsetSide: s * 2.3,
          inspectOffsetFwd: 0.75,
          maxPostRadius: 2.2,
        },
        {
          role: 'police_civilian',
          x: s * 3.25,
          z: -0.55,
          yaw: s < 0 ? Math.PI * 0.56 : -Math.PI * 0.56,
          inspectOffsetSide: s * 2.4,
          inspectOffsetFwd: -1.35,
          maxPostRadius: 1.9,
        },
      ];
      if (rt.spec.major) {
        slots.push({
          role: 'police_civilian',
          x: -s * 2.85,
          z: 0.95,
          yaw: s < 0 ? -Math.PI * 0.52 : Math.PI * 0.52,
          inspectOffsetSide: -s * 2.38,
          inspectOffsetFwd: -0.25,
          maxPostRadius: 1.8,
        });
      }

      for (let idx = 0; idx < slots.length; idx++) {
        const sl = slots[idx];
        const built = await spawnHatayNpcInstance(sl.role, {
          targetHeight: sl.role === 'police_civilian' ? 1.86 : 1.84,
          initialState: sl.role === 'traffic_officer' ? 'wave' : 'idle',
          phaseOffset: (idx * 0.37) % 1,
          castShadow: false,
        });
        if (!built || this.disposed) {
          built?.controller.dispose();
          continue;
        }
        const worldX = rt.spec.x + sl.x;
        const worldZ = rt.spec.z + sl.z;
        const onAtaturkCurb =
          Math.abs(worldX) >= 6.0 &&
          Math.abs(worldX) <= 7.75 &&
          ((worldZ >= -327 && worldZ <= -211) ||
            (worldZ >= -187 && worldZ <= -71) ||
            (worldZ >= -49 && worldZ <= 49) ||
            (worldZ >= 71 && worldZ <= 169) ||
            (worldZ >= 191 && worldZ <= 314));
        const basePos = new THREE.Vector3(sl.x, onAtaturkCurb ? 0.18 : 0.025, sl.z);
        built.mountGroup.position.copy(basePos);
        built.mountGroup.rotation.y = sl.yaw;
        rt.group.add(built.mountGroup);
        rt.officers.push({
          group: built.mountGroup,
          ctrl: built.controller,
          role: sl.role,
          basePos,
          baseYaw: sl.yaw,
          currentYaw: sl.yaw,
          inspectOffsetSide: sl.inspectOffsetSide,
          inspectOffsetFwd: sl.inspectOffsetFwd,
          maxPostRadius: sl.maxPostRadius,
        });
      }

      if (this.extrasPack && rt.yunusVisual && !this.disposed) {
        const standingYunus = await buildStandingYunusOfficer(this.extrasPack, {
          targetHeight: 1.84,
          initialState: 'idle',
          phaseOffset: (rt.phase * 0.31 + 0.17) % 1,
        });
        if (!standingYunus || this.disposed) {
          standingYunus?.controller.dispose();
        } else {
          const bikePos = new THREE.Vector3(s * 3.55, 0.025, 5.25);
          const inspectPos = new THREE.Vector3(s * 2.55, 0.025, 2.25);
          const baseYaw = s < 0 ? Math.PI * 0.68 : -Math.PI * 0.68;
          standingYunus.mountGroup.position.copy(bikePos);
          standingYunus.mountGroup.rotation.y = baseYaw;
          standingYunus.mountGroup.visible = false;
          rt.group.add(standingYunus.mountGroup);
          rt.dismountedYunus = {
            group: standingYunus.mountGroup,
            ctrl: standingYunus.controller,
            bikePos,
            inspectPos,
            baseYaw,
            currentYaw: baseYaw,
            mounted: true,
          };
        }
      }
    }
  }

  /**
   * Returns a speed factor `[0..1]` for an AI traffic agent approaching a checkpoint stop line,
   * and drives the checkpoint's live inspection animation (`DUR → Ehliyet → Arama → GEÇ`).
   */
  public evaluateTrafficStop(agentKey: object, vehicle: CheckpointTrafficVehicleRef): number {
    if (vehicle.isEmergencySkip) return 1.0;
    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      if ((rt.cooldownAgents.get(agentKey) ?? 0) > 0) continue;

      const sp = rt.spec;
      const dx = vehicle.pos.x - sp.x;
      const dz = vehicle.pos.z - sp.z;
      if (dx * dx + dz * dz > 26 * 26) continue;

      // Check aligned travel direction
      const fwdDot = Math.sin(vehicle.yaw) * sp.laneDirX + Math.cos(vehicle.yaw) * sp.laneDirZ;
      if (fwdDot < 0.72) continue;

      // Signed distance along laneDir (negative = approaching stop line, positive = passed it)
      const along = dx * sp.laneDirX + dz * sp.laneDirZ;
      const lateral = Math.abs(dx * -sp.laneDirZ + dz * sp.laneDirX);
      if (lateral > 3.1) continue;

      // Currently being checked at this checkpoint
      if (rt.stoppedAgent === agentKey) {
        if (along > 3.2 || lateral > 3.4) {
          rt.stoppedAgent = null;
          rt.stoppedAgentLabel = '';
          rt.stoppedLastSeen = 0;
          rt.state = 'idle';
          rt.stateTimer = 0;
          return 1.0;
        }
        rt.stoppedLastSeen = 0;
        if (rt.state === 'cleared') {
          return 1.0;
        }
        return 0.0;
      }

      // Another car is already being inspected → hold politely behind
      if (rt.stoppedAgent !== null && along < -3.0 && along > -13.5) {
        return 0.0;
      }

      // Approach zone: smoothly decelerate & claim checkpoint stop
      if (rt.stoppedAgent === null && along >= -11.0 && along <= 1.2) {
        if (along >= -2.2) {
          rt.stoppedAgent = agentKey;
          rt.stoppedAgentLabel = vehicle.label ?? 'Sivil Araç';
          rt.stoppedLastSeen = 0;
          rt.state = 'inspecting';
          rt.stateTimer = 0;
          return 0.0;
        }
        rt.stoppedLastSeen = 0;
        rt.state = 'stopping';
        return Math.max(0.18, Math.min(0.85, Math.abs(along) / 11.0));
      }
    }
    return 1.0;
  }

  public update(dt: number, focusPos: THREE.Vector3): void {
    this.animPhase += dt * 9.5;
    const flashA = Math.sin(this.animPhase) >= 0 ? 1.85 : 0.14;
    const flashB = Math.sin(this.animPhase) < 0 ? 1.85 : 0.14;

    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const dxf = rt.spec.x - focusPos.x;
      const dzf = rt.spec.z - focusPos.z;
      const inRange = dxf * dxf + dzf * dzf <= 250 * 250;
      rt.group.visible = inRange;

      // Tick cooldowns
      for (const [k, rem] of rt.cooldownAgents) {
        const next = rem - dt;
        if (next <= 0) rt.cooldownAgents.delete(k);
        else rt.cooldownAgents.set(k, next);
      }

      // Advance live inspection state machine with stale-vehicle safety release
      if (rt.state === 'stopping') {
        rt.stoppedLastSeen += dt;
        if (rt.stoppedLastSeen > 1.2) {
          rt.state = 'idle';
          rt.stateTimer = 0;
          rt.stoppedLastSeen = 0;
        }
      } else if (rt.state === 'inspecting') {
        rt.stateTimer += dt;
        rt.stoppedLastSeen += dt;
        if (rt.stoppedLastSeen > 1.25 || rt.stateTimer >= 6.0) {
          rt.state = rt.stoppedLastSeen > 1.25 ? 'idle' : 'cleared';
          rt.stateTimer = 0;
          rt.stoppedLastSeen = 0;
          if (rt.stoppedAgent) {
            rt.cooldownAgents.set(rt.stoppedAgent, 18.0);
          }
          if (rt.state === 'idle') {
            rt.stoppedAgent = null;
            rt.stoppedAgentLabel = '';
          }
        }
      } else if (rt.state === 'cleared') {
        rt.stateTimer += dt;
        if (rt.stateTimer >= 2.2) {
          rt.stoppedAgent = null;
          rt.stoppedAgentLabel = '';
          rt.stoppedLastSeen = 0;
          rt.state = 'idle';
          rt.stateTimer = 0;
        }
      }

      if (!inRange) continue;

      // Strobes on beacons, parked police car, and Yunus motorcycle
      (rt.beaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = flashA;
      (rt.beaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity = flashB;
      if (rt.policeLightbarA) {
        (rt.policeLightbarA.material as THREE.MeshStandardMaterial).emissiveIntensity = flashA;
      }
      if (rt.policeLightbarB) {
        (rt.policeLightbarB.material as THREE.MeshStandardMaterial).emissiveIntensity = flashB;
      }
      if (rt.yunusLightbarA) {
        (rt.yunusLightbarA.material as THREE.MeshStandardMaterial).emissiveIntensity = flashB;
      }
      if (rt.yunusLightbarB) {
        (rt.yunusLightbarB.material as THREE.MeshStandardMaterial).emissiveIntensity = flashA;
      }
      const simTime = this.animPhase / 9.5;
      const isActiveStop = rt.state === 'stopping' || rt.state === 'inspecting';
      if (rt.yunusVisual?.updateRidersLook) {
        const s = rt.spec.shoulderSide;
        rt.yunusVisual.updateRidersLook(simTime, rt.phase + i * 1.1, {
          checking: isActiveStop,
          driverBiasYaw: isActiveStop ? s * 0.25 : 0,
        });
      }

      // Status lamp reflects live inspection stage:
      // blue = active standby, amber = checking license / searching, green = cleared/pass
      const sMat = rt.statusLamp.material as THREE.MeshStandardMaterial;
      if (rt.state === 'inspecting' || rt.state === 'stopping') {
        sMat.color.setHex(0xfbbf24);
        sMat.emissive.setHex(0xf59e0b);
        sMat.emissiveIntensity = 1.65;
      } else if (rt.state === 'cleared') {
        sMat.color.setHex(0x34d399);
        sMat.emissive.setHex(0x10b981);
        sMat.emissiveIntensity = 1.75;
      } else {
        sMat.color.setHex(0x38bdf8);
        sMat.emissive.setHex(0x0ea5e9);
        sMat.emissiveIntensity = 1.05;
      }

      // Compute checkpoint world-space attention targets (stopped driver window, trunk, oncoming lane, or nearby player)
      const localToWorld = (lx: number, ly: number, lz: number): THREE.Vector3 =>
        new THREE.Vector3(
          rt.spec.x + lx * rt.spec.laneDirZ + lz * rt.spec.laneDirX,
          ly,
          rt.spec.z + lz * rt.spec.laneDirZ - lx * rt.spec.laneDirX,
        );
      const stoppedDriverWorld = localToWorld(0, 1.38, 0.25);
      const stoppedTrunkWorld = localToWorld(0, 1.15, -1.65);
      const oncomingLaneWorld = localToWorld(0, 1.35, -12.0);
      const playerDistSq =
        (focusPos.x - rt.spec.x) * (focusPos.x - rt.spec.x) +
        (focusPos.z - rt.spec.z) * (focusPos.z - rt.spec.z);
      const playerNearby = playerDistSq < 14 * 14;
      const playerEyePos = new THREE.Vector3(focusPos.x, focusPos.y + 1.48, focusPos.z);

      // Dismountable real GLB Yunus helper: steps off bike during GBT stopping/inspecting,
      // assists beside stopped car while scanning left/right, and remounts when idle/cleared!
      if (rt.dismountedYunus) {
        const dy = rt.dismountedYunus;
        const shouldAssist = rt.state === 'stopping' || rt.state === 'inspecting';
        if (shouldAssist && dy.mounted) {
          dy.mounted = false;
          dy.group.position.copy(dy.bikePos);
          dy.group.visible = true;
          if (rt.yunusPassenger) rt.yunusPassenger.visible = false;
        }
        if (!dy.mounted) {
          const target = shouldAssist ? dy.inspectPos : dy.bikePos;
          const mx = target.x - dy.group.position.x;
          const mz = target.z - dy.group.position.z;
          const distMoving = Math.hypot(mx, mz);
          if (distMoving > 0.04) {
            const step = Math.min(distMoving, 1.55 * dt);
            dy.group.position.x += (mx / distMoving) * step;
            dy.group.position.z += (mz / distMoving) * step;
          } else if (!shouldAssist) {
            dy.mounted = true;
            dy.group.visible = false;
            if (rt.yunusPassenger) rt.yunusPassenger.visible = true;
          }

          if (!dy.mounted) {
            const offWorldX =
              rt.spec.x +
              dy.group.position.x * rt.spec.laneDirZ +
              dy.group.position.z * rt.spec.laneDirX;
            const offWorldZ =
              rt.spec.z +
              dy.group.position.z * rt.spec.laneDirZ -
              dy.group.position.x * rt.spec.laneDirX;
            const offOnCurb =
              Math.abs(offWorldX) >= 6.0 &&
              Math.abs(offWorldX) <= 7.75 &&
              ((offWorldZ >= -327 && offWorldZ <= -211) ||
                (offWorldZ >= -187 && offWorldZ <= -71) ||
                (offWorldZ >= -49 && offWorldZ <= 49) ||
                (offWorldZ >= 71 && offWorldZ <= 169) ||
                (offWorldZ >= 191 && offWorldZ <= 314));
            dy.group.position.y = offOnCurb ? 0.18 : 0.025;

            const desiredYaw =
              distMoving > 0.14
                ? Math.atan2(mx, mz)
                : shouldAssist
                  ? Math.atan2(-dy.group.position.x, -dy.group.position.z)
                  : dy.baseYaw;
            let yawDiff = desiredYaw - dy.currentYaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            dy.currentYaw += yawDiff * Math.min(1, dt * 7.5);
            dy.group.rotation.y = dy.currentYaw;

            // Yunus GBT helper interactively glances between stopped car, oncoming lane, & player
            const lookCycle = Math.floor(simTime * 0.72 + rt.phase) % 4;
            if (distMoving <= 0.2 && shouldAssist) {
              if (playerNearby && lookCycle === 3) dy.ctrl.setWorldLookAt?.(playerEyePos);
              else if (lookCycle === 0 || lookCycle === 2) dy.ctrl.setWorldLookAt?.(stoppedDriverWorld);
              else dy.ctrl.setWorldLookAt?.(oncomingLaneWorld);
            } else {
              dy.ctrl.setWorldLookAt?.(null);
            }

            const animState =
              distMoving > 0.14 ? 'walk' : shouldAssist ? 'talk' : 'idle';
            dy.ctrl.update(dt, animState, distMoving > 0.14 ? 1.05 : 0.92);
          }
        }
      }

      // Officers stay strictly tethered to their assigned checkpoint posts, step beside the
      // stopped vehicle during inspection, look interactively around, and NEVER drift into traffic.
      const checking = rt.state === 'inspecting';
      const searchPhase = checking && rt.stateTimer >= 2.3 && rt.stateTimer < 4.9;
      for (let j = 0; j < rt.officers.length; j++) {
        const off = rt.officers[j];
        let tx = checking ? off.inspectOffsetSide : off.basePos.x;
        let tz = checking
          ? off.role === 'police_civilian' && searchPhase
            ? off.inspectOffsetFwd - 0.55
            : off.inspectOffsetFwd
          : off.basePos.z;

        // Enforce hard tether radius around basePos and keep clear of the wide stopped traffic lane
        const rdx = tx - off.basePos.x;
        const rdz = tz - off.basePos.z;
        const rDist = Math.hypot(rdx, rdz);
        if (rDist > off.maxPostRadius) {
          tx = off.basePos.x + (rdx / rDist) * off.maxPostRadius;
          tz = off.basePos.z + (rdz / rDist) * off.maxPostRadius;
        }
        const sideSign = off.basePos.x >= 0 ? 1 : -1;
        if (Math.abs(tx) < 2.2) {
          tx = sideSign * 2.2;
        }

        const mx = tx - off.group.position.x;
        const mz = tz - off.group.position.z;
        const distMoving = Math.hypot(mx, mz);
        if (distMoving > 0.02) {
          const maxStep = Math.min(distMoving, 1.38 * dt);
          off.group.position.x += (mx / distMoving) * maxStep;
          off.group.position.z += (mz / distMoving) * maxStep;
        }

        // Safety clamp: guarantee officer stays inside post tether, outside stopped cars & outside parked props
        const s = rt.spec.shoulderSide;
        const parkedCarX = s * 5.65;
        const parkedCarZ = -4.6;
        const pcdx = off.group.position.x - parkedCarX;
        const pcdz = off.group.position.z - parkedCarZ;
        const pcDist = Math.hypot(pcdx, pcdz);
        if (pcDist < 2.65 && pcDist > 0.001) {
          off.group.position.x = parkedCarX + (pcdx / pcDist) * 2.65;
          off.group.position.z = parkedCarZ + (pcdz / pcDist) * 2.65;
        }
        const parkedBikeX = s * 4.45;
        const parkedBikeZ = 5.8;
        const pbdx = off.group.position.x - parkedBikeX;
        const pbdz = off.group.position.z - parkedBikeZ;
        const pbDist = Math.hypot(pbdx, pbdz);
        if (pbDist < 1.65 && pbDist > 0.001) {
          off.group.position.x = parkedBikeX + (pbdx / pbDist) * 1.65;
          off.group.position.z = parkedBikeZ + (pbdz / pbDist) * 1.65;
        }

        const cx = off.group.position.x - off.basePos.x;
        const cz = off.group.position.z - off.basePos.z;
        const curDist = Math.hypot(cx, cz);
        if (curDist > off.maxPostRadius) {
          off.group.position.x = off.basePos.x + (cx / curDist) * off.maxPostRadius;
          off.group.position.z = off.basePos.z + (cz / curDist) * off.maxPostRadius;
        }
        if (Math.abs(off.group.position.x) < 2.2) {
          off.group.position.x = sideSign * 2.2;
        }
        const offWorldX = rt.spec.x + off.group.position.x * rt.spec.laneDirZ + off.group.position.z * rt.spec.laneDirX;
        const offWorldZ = rt.spec.z + off.group.position.z * rt.spec.laneDirZ - off.group.position.x * rt.spec.laneDirX;
        const offOnCurb =
          Math.abs(offWorldX) >= 6.0 &&
          Math.abs(offWorldX) <= 7.75 &&
          ((offWorldZ >= -327 && offWorldZ <= -211) ||
            (offWorldZ >= -187 && offWorldZ <= -71) ||
            (offWorldZ >= -49 && offWorldZ <= 49) ||
            (offWorldZ >= 71 && offWorldZ <= 169) ||
            (offWorldZ >= 191 && offWorldZ <= 314));
        off.group.position.y = offOnCurb ? 0.18 : 0.025;

        // Smoothly rotate to face walking direction, stopped vehicle, or oncoming traffic at post
        const desiredYaw =
          distMoving > 0.14
            ? Math.atan2(mx, mz)
            : checking
              ? Math.atan2(-off.group.position.x, -off.group.position.z)
              : off.baseYaw;
        let yawDiff = desiredYaw - off.currentYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        off.currentYaw += yawDiff * Math.min(1, dt * 7.5);
        off.group.rotation.y = off.currentYaw;

        // Interactive gaze: look at stopped car driver/trunk/oncoming lane/player, never frozen straight ahead
        const lookPhase = Math.floor(simTime * 0.65 + j * 1.7 + rt.phase) % 5;
        if (checking && distMoving <= 0.2) {
          if (playerNearby && lookPhase === 4) {
            off.ctrl.setWorldLookAt?.(playerEyePos);
          } else if (off.role === 'police_civilian' && searchPhase) {
            off.ctrl.setWorldLookAt?.(lookPhase % 2 === 0 ? stoppedTrunkWorld : stoppedDriverWorld);
          } else {
            off.ctrl.setWorldLookAt?.(lookPhase === 2 ? oncomingLaneWorld : stoppedDriverWorld);
          }
        } else if (playerNearby && lookPhase === 0) {
          off.ctrl.setWorldLookAt?.(playerEyePos);
        } else {
          // Clear target override so organic saccade left/right scanning flows smoothly
          off.ctrl.setWorldLookAt?.(null);
        }

        const animState =
          distMoving > 0.14
            ? 'walk'
            : checking
              ? off.role === 'traffic_officer'
                ? 'talk'
                : 'idle'
              : rt.state === 'cleared' && off.role === 'traffic_officer'
                ? 'wave'
                : off.role === 'traffic_officer'
                  ? 'wave'
                  : 'idle';
        off.ctrl.update(dt, animState, 1.0);
      }
    }
  }

  public getNearbyCheckpoint(pos: THREE.Vector3, isDriving: boolean): NearbyCheckpointInfo | null {
    let best: NearbyCheckpointInfo | null = null;
    const maxDist = isDriving ? 21.0 : 15.5;
    for (let i = 0; i < this.runtimes.length; i++) {
      const rt = this.runtimes[i];
      const d = Math.hypot(pos.x - rt.spec.x, pos.z - rt.spec.z);
      if (d > maxDist) continue;
      if (!best || d < best.distance) {
        const stateLabel =
          rt.state === 'inspecting'
            ? 'Kontrol Devam Ediyor'
            : rt.state === 'cleared'
              ? 'Geçiş İzni Verildi'
              : rt.state === 'stopping'
                ? 'Araç Durduruluyor'
                : 'Uygulama Aktif';
        best = {
          id: rt.spec.id,
          title: rt.spec.title,
          district: rt.spec.district,
          stateLabel,
          isDrivingPlayer: isDriving,
          stoppedVehicleLabel: rt.stoppedAgent ? rt.stoppedAgentLabel : null,
          distance: d,
        };
      }
    }
    return best;
  }

  /**
   * Builds a rich Turkish Police Inspection case (GBT, Ehliyet/Ruhsat, Üst Arama, Araç Arama)
   * either for the player's own driven vehicle or for the currently stopped traffic vehicle.
   */
  public buildInspectionCase(
    checkpointId: string,
    isDrivingPlayer: boolean,
    playerVehicleLabel?: string | null,
    playerName?: string | null,
  ): PoliceCheckpointCase | null {
    const rt = this.runtimes.find((r) => r.spec.id === checkpointId);
    if (!rt) return null;
    rt.currentCaseCounter++;
    const seed = rt.currentCaseCounter;
    const plate = HATAY_PLATES[seed % HATAY_PLATES.length];
    const driverName = isDrivingPlayer
      ? playerName || 'Hakan'
      : DRIVER_NAMES[(seed * 3) % DRIVER_NAMES.length];
    const vehicleLabel = isDrivingPlayer
      ? playerVehicleLabel || 'Özel Araç'
      : rt.stoppedAgent && rt.stoppedAgentLabel
        ? rt.stoppedAgentLabel
        : VEHICLE_POOL[(seed * 5) % VEHICLE_POOL.length];

    const hasLicenseIssue = seed % 3 === 0;
    const hasBodyIssue = seed % 5 === 0;
    const hasCarIssue = seed % 4 === 1;

    return {
      checkpointId: rt.spec.id,
      checkpointTitle: rt.spec.title,
      district: rt.spec.district,
      officerTeam: rt.spec.major
        ? 'Trafik Polisi · Yunus Ekibi · Asayiş Sivil'
        : 'Trafik Polisi · Yunus · Sivil Asayiş',
      mode: isDrivingPlayer ? 'player_stopped' : 'inspect_traffic',
      vehicleLabel,
      plate,
      driverName,
      licenseChecked: false,
      licenseResult: null,
      licenseFlag: hasLicenseIssue ? 'issue' : 'clean',
      licenseFinding: hasLicenseIssue
        ? LICENSE_FINDINGS_ISSUE[seed % LICENSE_FINDINGS_ISSUE.length]
        : LICENSE_FINDINGS_CLEAN[seed % LICENSE_FINDINGS_CLEAN.length],
      bodySearchDone: false,
      bodySearchResult: null,
      bodySearchFlag: hasBodyIssue ? 'issue' : 'clean',
      bodySearchFinding: hasBodyIssue
        ? BODY_SEARCH_ISSUE[seed % BODY_SEARCH_ISSUE.length]
        : BODY_SEARCH_CLEAN[seed % BODY_SEARCH_CLEAN.length],
      carSearchDone: false,
      carSearchResult: null,
      carSearchFlag: hasCarIssue ? 'issue' : 'clean',
      carSearchFinding: hasCarIssue
        ? CAR_SEARCH_ISSUE[seed % CAR_SEARCH_ISSUE.length]
        : CAR_SEARCH_CLEAN[seed % CAR_SEARCH_CLEAN.length],
      outcome: null,
    };
  }

  public completeCheckpointCase(checkpointId: string, outcome: PoliceCheckpointOutcome): void {
    const rt = this.runtimes.find((r) => r.spec.id === checkpointId);
    if (!rt) return;
    if (outcome === 'pass') {
      rt.state = 'cleared';
      rt.stateTimer = 0;
      if (rt.stoppedAgent) {
        rt.cooldownAgents.set(rt.stoppedAgent, 20.0);
      }
    } else {
      rt.state = 'cleared';
      rt.stateTimer = 0.6;
      if (rt.stoppedAgent) {
        rt.cooldownAgents.set(rt.stoppedAgent, 24.0);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const rt of this.runtimes) {
      for (const off of rt.officers) {
        off.ctrl.dispose();
      }
      rt.dismountedYunus?.ctrl.dispose();
      rt.signTex.dispose();
      rt.stopLineTex.dispose();
      rt.cooldownAgents.clear();
    }
    this.runtimes.length = 0;
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    this.sharedGeos.length = 0;
    this.sharedMats.length = 0;
    this.root.clear();
  }
}
