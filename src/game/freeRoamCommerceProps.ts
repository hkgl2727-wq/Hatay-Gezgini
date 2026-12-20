import * as THREE from 'three';
import type { EmergencyVehicleRig } from './freeRoamCivicProps';
import type { ExternalCharacterController } from './threeHelpers';
import {
  MALL_INTERIOR_STORES,
  TRAM_CORRIDOR_Z,
  TRAM_MAX_X,
  TRAM_MIN_X,
  type BusStopSpec,
  type MallPlacementSpec,
  type MallStoreSpec,
  type SpecialtyVehicleKind,
  type SupermarketSpec,
  type TramStationSpec,
} from './freeRoamTransitData';
import type { ProceduralTexturePack } from './textures';
import {
  enableShadows,
  getTexMat,
  makeMat,
  makeToonMat,
  SHARED_GEO,
} from './threeHelpers';

export interface LocalAabb {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

export interface SupermarketBuilt {
  group: THREE.Group;
  localColliders: LocalAabb[];
  doorPos: [number, number];
  browsePos: [number, number];
}

export interface MallBuilt {
  group: THREE.Group;
  localColliders: LocalAabb[];
  doorPos: [number, number];
  interiorBrowsePoints: Array<[number, number]>;
}

export interface ShopperAgent {
  group: THREE.Group;
  fallbackBody: THREE.Group;
  visualSlot: THREE.Group;
  glbCtrl?: ExternalCharacterController;
  coatHex: number;
  pantsHex: number;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftBag: THREE.Group;
  rightBag: THREE.Group;
  waypoints: THREE.Vector3[];
  waypointIdx: number;
  dwellWaypointIndices: Set<number>;
  dwellTimer: number;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  speed: number;
  carryBothBagsOnExit: boolean;
}

export interface BusStopBuilt {
  group: THREE.Group;
  spec: BusStopSpec;
  waiters: Array<{
    group: THREE.Group;
    fallbackBody: THREE.Group;
    visualSlot: THREE.Group;
    glbCtrl?: ExternalCharacterController;
    coatHex: number;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    baseY: number;
    phase: number;
  }>;
  waveIntensity: number;
}

export interface TramTrainRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  direction: 1 | -1;
  trackZ: number;
  x: number;
  stationIdx: number;
  dwellTimer: number;
  speed: number;
}

function makeBoardSign(
  textures: ProceduralTexturePack,
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  textHex: string,
  w: number,
  h: number,
  doubleSided = true,
): THREE.Group {
  const holder = new THREE.Group();
  const frame = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x0f172a));
  frame.scale.set(w + 0.16, h + 0.14, 0.14);
  holder.add(frame);

  const tex = textures.makeSignTex(title, subtitle, bgHex, accentHex, textHex);
  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  const front = new THREE.Mesh(SHARED_GEO.plane, faceMat);
  front.scale.set(w, h, 1);
  front.position.z = 0.08;
  holder.add(front);

  if (doubleSided) {
    const back = new THREE.Mesh(SHARED_GEO.plane, faceMat);
    back.scale.set(w, h, 1);
    back.rotation.y = Math.PI;
    back.position.z = -0.08;
    holder.add(back);
  }

  return holder;
}

export function buildShoppingBagProp(
  bagHex = 0xef4444,
  stripeHex = 0xfef08a,
): THREE.Group {
  const bag = new THREE.Group();
  const bodyMat = makeToonMat(bagHex);
  const handleMat = makeToonMat(0xf8fafc);
  const stripeMat = makeToonMat(stripeHex);

  const body = new THREE.Mesh(SHARED_GEO.roundedBox, bodyMat);
  body.scale.set(0.24, 0.3, 0.13);
  body.position.set(0, -0.17, 0);
  bag.add(body);

  const stripe = new THREE.Mesh(SHARED_GEO.box, stripeMat);
  stripe.scale.set(0.245, 0.07, 0.135);
  stripe.position.set(0, -0.16, 0);
  bag.add(stripe);

  for (const hz of [-0.04, 0.04]) {
    const handle = new THREE.Mesh(SHARED_GEO.torus, handleMat);
    handle.scale.set(0.055, 0.055, 0.035);
    handle.position.set(0, -0.01, hz);
    bag.add(handle);
  }
  return bag;
}

export function buildShopperPedestrian(opts: {
  coatHex: number;
  pantsHex: number;
  hairHex: number;
  bagAColor: number;
  bagBColor: number;
  waypoints: THREE.Vector3[];
  dwellIndices: number[];
  speed?: number;
  startAtIdx?: number;
  carryBothBags?: boolean;
}): ShopperAgent {
  const group = new THREE.Group();
  const fallbackBody = new THREE.Group();
  fallbackBody.visible = false; // Real 3D GLB only (never flash boxy procedural NPCs)
  const visualSlot = new THREE.Group();
  group.add(fallbackBody);
  group.add(visualSlot);

  const coatMat = makeToonMat(opts.coatHex);
  const pantsMat = makeToonMat(opts.pantsHex);
  const hairMat = makeToonMat(opts.hairHex);
  const skinMat = makeToonMat(0xf1c27d);
  const shoeMat = makeToonMat(0x18181b);

  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  fallbackBody.add(torso);

  const chest = new THREE.Mesh(SHARED_GEO.roundedBox, coatMat);
  chest.scale.set(0.48, 0.58, 0.3);
  chest.position.y = 0.24;
  torso.add(chest);

  const head = new THREE.Mesh(SHARED_GEO.sphere, skinMat);
  head.scale.setScalar(0.21);
  head.position.y = 0.72;
  torso.add(head);

  const hair = new THREE.Mesh(SHARED_GEO.hemiSphere, hairMat);
  hair.scale.set(0.23, 0.22, 0.23);
  hair.position.set(0, 0.76, -0.02);
  torso.add(hair);

  const makeLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const piv = new THREE.Group();
    piv.position.set(x, y, 0);
    const mesh = new THREE.Mesh(SHARED_GEO.roundedBox, mat);
    mesh.scale.set(w, h, w);
    mesh.position.y = -h * 0.45;
    piv.add(mesh);
    return piv;
  };

  const leftArm = makeLimb(-0.32, 0.48, 0.14, 0.48, coatMat);
  const rightArm = makeLimb(0.32, 0.48, 0.14, 0.48, coatMat);
  torso.add(leftArm, rightArm);

  const leftBag = buildShoppingBagProp(opts.bagAColor, 0xffffff);
  leftBag.position.set(0, -0.46, 0.04);
  leftBag.rotation.y = Math.PI / 2;
  leftArm.add(leftBag);

  const rightBag = buildShoppingBagProp(opts.bagBColor, 0xfef08a);
  rightBag.position.set(0, -0.46, 0.04);
  rightBag.rotation.y = Math.PI / 2;
  rightBag.visible = opts.carryBothBags ?? false;
  rightArm.add(rightBag);

  const leftLeg = makeLimb(-0.13, 0.84, 0.17, 0.78, pantsMat);
  const rightLeg = makeLimb(0.13, 0.84, 0.17, 0.78, pantsMat);
  const lShoe = new THREE.Mesh(SHARED_GEO.roundedBox, shoeMat);
  lShoe.scale.set(0.18, 0.1, 0.26);
  lShoe.position.set(0, -0.78, 0.04);
  leftLeg.add(lShoe);
  const rShoe = new THREE.Mesh(SHARED_GEO.roundedBox, shoeMat);
  rShoe.scale.set(0.18, 0.1, 0.26);
  rShoe.position.set(0, -0.78, 0.04);
  rightLeg.add(rShoe);

  fallbackBody.add(leftLeg, rightLeg);

  const startIdx = (opts.startAtIdx ?? 0) % opts.waypoints.length;
  const startPos = opts.waypoints[startIdx].clone();
  group.position.copy(startPos);
  enableShadows(group, false, true);

  return {
    group,
    fallbackBody,
    visualSlot,
    coatHex: opts.coatHex,
    pantsHex: opts.pantsHex,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftBag,
    rightBag,
    waypoints: opts.waypoints,
    waypointIdx: (startIdx + 1) % opts.waypoints.length,
    dwellWaypointIndices: new Set(opts.dwellIndices),
    dwellTimer: 0,
    pos: startPos,
    yaw: 0,
    walkPhase: Math.random() * 6.28,
    speed: opts.speed ?? 2.35,
    carryBothBagsOnExit: opts.carryBothBags ?? true,
  };
}

/**
 * BİM, ŞOK ve A101 Zincir Marketleri — Açık yürüyüş girişli, raflı, kasalı ve alışveriş poşetli
 */
export function buildChainSupermarket(
  spec: SupermarketSpec,
  textures: ProceduralTexturePack,
): SupermarketBuilt {
  const group = new THREE.Group();

  const floorMat = getTexMat(
    textures,
    'market_floor_tile_pbr',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.sidewalkTex,
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.04,
      }),
  );
  const wallMat = makeMat(0xf8fafc, 0.58, 0.04);
  const brandPrimaryHex =
    spec.brand === 'bim' ? 0xe11d48 : spec.brand === 'sok' ? 0xfacc15 : 0x0ea5e9;
  const brandSecondaryHex =
    spec.brand === 'bim' ? 0x1e3a8a : spec.brand === 'sok' ? 0x1e293b : 0xef4444;
  const primaryMat = makeMat(brandPrimaryHex, 0.45, 0.08);
  const secondaryMat = makeMat(brandSecondaryHex, 0.48, 0.1);
  const shelfMat = makeMat(0x475569, 0.62, 0.12);
  const glassMat = makeMat(0xbae6fd, 0.08, 0.25, {
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.54,
  });
  const ceilingLightMat = makeMat(0xffffff, 0.2, 0.05, {
    emissive: 0xfef9c3,
    emissiveIntensity: 0.85,
  });

  // 16m genişlik x 11m derinlik açık taban (y=0.055..0.115 — kaldırımdan tamamen ayrı!)
  const floor = new THREE.Mesh(SHARED_GEO.box, floorMat);
  floor.scale.set(16.0, 0.06, 11.2);
  floor.position.set(0, 0.085, 0);
  group.add(floor);

  // Arka duvar & sol/sağ duvarlar — her cephede canlı marka şeridi, kaide & cam vitrin
  const backWall = new THREE.Mesh(SHARED_GEO.box, wallMat);
  backWall.scale.set(16.0, 5.1, 0.4);
  backWall.position.set(0, 2.55, -5.4);
  group.add(backWall);

  const backFascia = new THREE.Mesh(SHARED_GEO.box, primaryMat);
  backFascia.scale.set(16.6, 1.35, 0.52);
  backFascia.position.set(0, 4.35, -5.42);
  group.add(backFascia);

  const backPlinth = new THREE.Mesh(SHARED_GEO.box, secondaryMat);
  backPlinth.scale.set(16.3, 0.65, 0.48);
  backPlinth.position.set(0, 0.34, -5.42);
  group.add(backPlinth);

  const backWindow = new THREE.Mesh(SHARED_GEO.box, glassMat);
  backWindow.scale.set(10.8, 1.9, 0.48);
  backWindow.position.set(0, 2.25, -5.42);
  group.add(backWindow);

  for (const sx of [-7.8, 7.8]) {
    const sWall = new THREE.Mesh(SHARED_GEO.box, wallMat);
    sWall.scale.set(0.4, 5.1, 11.2);
    sWall.position.set(sx, 2.55, 0);
    group.add(sWall);

    const sideFascia = new THREE.Mesh(SHARED_GEO.box, primaryMat);
    sideFascia.scale.set(0.52, 1.35, 11.5);
    sideFascia.position.set(sx, 4.35, 0);
    group.add(sideFascia);

    const sidePlinth = new THREE.Mesh(SHARED_GEO.box, secondaryMat);
    sidePlinth.scale.set(0.48, 0.65, 11.35);
    sidePlinth.position.set(sx, 0.34, 0);
    group.add(sidePlinth);

    const sideGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
    sideGlass.scale.set(0.48, 2.1, 6.4);
    sideGlass.position.set(sx, 2.25, 0.6);
    group.add(sideGlass);
  }

  // Ön yan vitrin panelleri — ortada 4.8m GENİŞ AÇIK KAPI!
  for (const fx of [-5.1, 5.1]) {
    const baseKick = new THREE.Mesh(SHARED_GEO.box, secondaryMat);
    baseKick.scale.set(5.4, 0.65, 0.32);
    baseKick.position.set(fx, 0.32, 5.4);
    group.add(baseKick);

    const frontGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
    frontGlass.scale.set(5.2, 2.65, 0.12);
    frontGlass.position.set(fx, 1.98, 5.4);
    group.add(frontGlass);
  }

  // Açık otomatik kapı yan çerçeveleri
  for (const dx of [-2.45, 2.45]) {
    const doorPost = new THREE.Mesh(SHARED_GEO.box, secondaryMat);
    doorPost.scale.set(0.18, 3.35, 0.36);
    doorPost.position.set(dx, 1.68, 5.42);
    group.add(doorPost);
  }

  // Tavan aydınlatma & çatı & ikonik zincir market tabelası
  const roof = new THREE.Mesh(SHARED_GEO.box, wallMat);
  roof.scale.set(16.4, 0.35, 11.6);
  roof.position.set(0, 5.25, 0);
  group.add(roof);

  for (const lz of [-2.4, 1.6]) {
    const lightStrip = new THREE.Mesh(SHARED_GEO.box, ceilingLightMat);
    lightStrip.scale.set(12.2, 0.1, 0.6);
    lightStrip.position.set(0, 4.98, lz);
    group.add(lightStrip);
  }

  const fasciaBand = new THREE.Mesh(SHARED_GEO.box, primaryMat);
  fasciaBand.scale.set(16.6, 1.55, 0.55);
  fasciaBand.position.set(0, 4.25, 5.45);
  group.add(fasciaBand);

  const canopy = new THREE.Mesh(SHARED_GEO.box, secondaryMat);
  canopy.scale.set(6.2, 0.25, 1.6);
  canopy.position.set(0, 3.35, 6.15);
  group.add(canopy);

  const mainSign = makeBoardSign(
    textures,
    spec.title,
    spec.subtitle,
    spec.bgHex,
    spec.accentHex,
    spec.textHex,
    11.8,
    1.95,
    true,
  );
  mainSign.position.set(0, 4.42, 5.82);
  group.add(mainSign);

  // İç Reyon Rafları & Renkli Ürün Kutuları
  const productColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf97316, 0xa855f7];
  for (const ax of [-4.6, -1.6, 4.2]) {
    const gondola = new THREE.Mesh(SHARED_GEO.box, shelfMat);
    gondola.scale.set(0.95, 1.85, 5.4);
    gondola.position.set(ax, 0.95, -0.8);
    group.add(gondola);

    for (let row = 0; row < 2; row++) {
      for (let slot = 0; slot < 4; slot++) {
        const item = new THREE.Mesh(
          SHARED_GEO.roundedBox,
          makeToonMat(productColors[(slot + row * 2 + Math.abs(Math.round(ax))) % productColors.length]),
        );
        item.scale.set(1.06, 0.38, 0.72);
        item.position.set(ax, 0.72 + row * 0.65, -2.6 + slot * 1.25);
        group.add(item);
      }
    }
  }

  // Arka duvar soğutucu sütlük/içecek dolabı
  const fridgeBody = new THREE.Mesh(
    SHARED_GEO.box,
    makeMat(0x38bdf8, 0.12, 0.25, { emissive: 0x0ea5e9, emissiveIntensity: 0.45 }),
  );
  fridgeBody.scale.set(11.4, 2.35, 0.75);
  fridgeBody.position.set(0, 1.2, -4.82);
  group.add(fridgeBody);

  // Kasa bankosu & kasiyer (3D GLB karakter yuvası)
  const checkoutCounter = new THREE.Mesh(SHARED_GEO.roundedBox, primaryMat);
  checkoutCounter.scale.set(2.4, 0.95, 0.95);
  checkoutCounter.position.set(4.5, 0.5, 3.2);
  group.add(checkoutCounter);

  const cashierSlot = new THREE.Group();
  cashierSlot.position.set(4.6, 0.115, 2.45);
  cashierSlot.userData.glbNpcSlot = {
    coatHex: brandSecondaryHex,
    state: 'idle',
    targetHeight: 1.72,
  };
  const cashierBody = new THREE.Mesh(SHARED_GEO.roundedBox, secondaryMat);
  cashierBody.scale.set(0.46, 0.6, 0.28);
  cashierBody.position.set(0, 1.13, 0);
  cashierSlot.add(cashierBody);
  const cashierHead = new THREE.Mesh(SHARED_GEO.sphere, makeToonMat(0xf1c27d));
  cashierHead.scale.setScalar(0.2);
  cashierHead.position.set(0, 1.6, 0);
  cashierSlot.add(cashierHead);
  group.add(cashierSlot);

  // Kapı önü alışveriş sepetleri / arabaları
  for (const cx of [-3.4, -4.25]) {
    const cartBasket = new THREE.Mesh(SHARED_GEO.box, makeMat(0x94a3b8, 0.35, 0.7));
    cartBasket.scale.set(0.55, 0.42, 0.8);
    cartBasket.position.set(cx, 0.62, 6.2);
    group.add(cartBasket);
    const cartHandle = new THREE.Mesh(SHARED_GEO.box, primaryMat);
    cartHandle.scale.set(0.58, 0.1, 0.12);
    cartHandle.position.set(cx, 0.95, 5.82);
    group.add(cartHandle);
  }

  enableShadows(group, false, true);

  // Sadece duvarlar + arka reyon için çarpışma kutuları; ön kapı & koridorlar tamamen yürümeye açık!
  const localColliders: LocalAabb[] = [
    { cx: 0, cz: -5.4, hw: 8.0, hd: 0.4 },
    { cx: -7.8, cz: 0, hw: 0.4, hd: 5.6 },
    { cx: 7.8, cz: 0, hw: 0.4, hd: 5.6 },
    { cx: -5.1, cz: 5.4, hw: 2.7, hd: 0.35 },
    { cx: 5.1, cz: 5.4, hw: 2.7, hd: 0.35 },
    { cx: 4.5, cz: 3.2, hw: 1.3, hd: 0.55 },
  ];

  return {
    group,
    localColliders,
    doorPos: [0, 6.4],
    browsePos: [1.5, -1.6],
  };
}

function buildInteriorMallStoreBay(
  store: MallStoreSpec,
  textures: ProceduralTexturePack,
): THREE.Group {
  const bay = new THREE.Group();
  const wallMat = makeMat(0xf8fafc, 0.56, 0.04);
  const woodMat = makeMat(0x854d0e, 0.58, 0.05);
  const accentHex = new THREE.Color(store.bgHex).getHex();
  const accentMat = makeMat(accentHex, 0.46, 0.08);

  const floor = new THREE.Mesh(SHARED_GEO.box, makeMat(0xfff8ee, 0.5, 0.04));
  floor.scale.set(8.6, 0.06, 6.4);
  floor.position.set(0, 0.105, 0);
  bay.add(floor);

  const backWall = new THREE.Mesh(SHARED_GEO.box, wallMat);
  backWall.scale.set(8.6, 4.4, 0.3);
  backWall.position.set(0, 2.2, -3.05);
  bay.add(backWall);

  for (const sx of [-4.2, 4.2]) {
    const divider = new THREE.Mesh(SHARED_GEO.box, wallMat);
    divider.scale.set(0.24, 4.4, 6.4);
    divider.position.set(sx, 2.2, 0);
    bay.add(divider);
  }

  // Mağaza üst tabelası & iç sıcak aydınlatması
  const fascia = new THREE.Mesh(SHARED_GEO.box, accentMat);
  fascia.scale.set(8.6, 1.15, 0.3);
  fascia.position.set(0, 3.85, 3.05);
  bay.add(fascia);

  const sign = makeBoardSign(
    textures,
    store.title,
    store.subtitle,
    store.bgHex,
    store.accentHex,
    '#ffffff',
    7.6,
    1.0,
    false,
  );
  sign.position.set(0, 3.85, 3.22);
  bay.add(sign);

  // Kategoriye göre iç vitrin & tezgâh
  const counter = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
  counter.scale.set(2.4, 0.92, 0.65);
  counter.position.set(-2.1, 0.48, -1.35);
  bay.add(counter);

  const clerkSlot = new THREE.Group();
  clerkSlot.position.set(-2.1, 0.135, -2.0);
  clerkSlot.userData.glbNpcSlot = {
    coatHex: accentHex,
    state: 'idle',
    targetHeight: 1.72,
  };
  const clerk = new THREE.Mesh(SHARED_GEO.roundedBox, accentMat);
  clerk.scale.set(0.42, 0.58, 0.28);
  clerk.position.set(0, 1.06, 0);
  clerkSlot.add(clerk);
  const clerkHead = new THREE.Mesh(SHARED_GEO.sphere, makeToonMat(0xf1c27d));
  clerkHead.scale.setScalar(0.19);
  clerkHead.position.set(0, 1.52, 0);
  clerkSlot.add(clerkHead);
  bay.add(clerkSlot);

  if (store.category === 'giyim' || store.category === 'spor') {
    for (const [mx, col] of [
      [0.4, 0xdc2626],
      [1.6, 0x0284c7],
      [2.8, 0xfacc15],
    ] as Array<[number, number]>) {
      const dummyTop = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(col));
      dummyTop.scale.set(0.28, 1.05, 0.2);
      dummyTop.position.set(mx, 1.2, 0.9);
      bay.add(dummyTop);
    }
  } else if (store.category === 'teknoloji') {
    const desk = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x1e293b));
    desk.scale.set(3.4, 0.9, 1.0);
    desk.position.set(1.4, 0.48, 0.4);
    bay.add(desk);
    const screenMat = makeMat(0x38bdf8, 0.15, 0.2, { emissive: 0x0ea5e9, emissiveIntensity: 0.95 });
    for (const sx of [0.3, 1.4, 2.5]) {
      const tv = new THREE.Mesh(SHARED_GEO.box, screenMat);
      tv.scale.set(0.85, 0.52, 0.08);
      tv.position.set(sx, 1.22, 0.4);
      bay.add(tv);
    }
  } else if (store.category === 'kafe') {
    for (const tx of [0.6, 2.5]) {
      const tTop = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
      tTop.scale.set(0.65, 0.08, 0.65);
      tTop.position.set(tx, 0.76, 1.45);
      bay.add(tTop);
      const tLeg = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x0f172a));
      tLeg.scale.set(0.08, 0.76, 0.08);
      tLeg.position.set(tx, 0.38, 1.45);
      bay.add(tLeg);
    }
  } else {
    for (let r = 0; r < 3; r++) {
      const shelf = new THREE.Mesh(SHARED_GEO.box, accentMat);
      shelf.scale.set(3.2, 0.14, 0.55);
      shelf.position.set(1.4, 0.58 + r * 0.52, -0.4);
      bay.add(shelf);
    }
  }

  return bay;
}

/**
 * PrimeMall Antakya AVM & Palladium AVM — İçine girilebilir, çift katlı cam atriyumlu,
 * içinde 8 farklı mağaza, süs havuzu, yürüyen merdiven ve vitrinleri bulunan dev alışveriş merkezleri!
 */
export function buildShoppingMall(
  spec: MallPlacementSpec,
  textures: ProceduralTexturePack,
): MallBuilt {
  const group = new THREE.Group();
  const isPrime = spec.brand === 'primemall';

  const stoneMat = getTexMat(
    textures,
    'mall_marble_facade_pbr',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.marbleTex,
        normalMap: textures.marbleNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: 0xfffaf2,
        roughness: 0.48,
        metalness: 0.05,
        envMapIntensity: 0.68,
      }),
  );
  const floorMat = getTexMat(
    textures,
    'mall_terrazzo_floor_pbr',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.marbleTex,
        color: 0xfdf5e6,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 0.62,
      }),
  );
  const frameMat = makeMat(isPrime ? 0x334155 : 0x1e293b, 0.44, 0.35);
  const accentHex = isPrime ? 0xf59e0b : 0x0ea5e9;
  const accentMat = makeMat(accentHex, 0.42, 0.14);
  const glassMat = makeMat(isPrime ? 0xfde68a : 0xbae6fd, 0.08, 0.22, {
    emissive: isPrime ? 0xf59e0b : 0x38bdf8,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.52,
  });
  const skylightMat = makeMat(0xe0f2fe, 0.1, 0.18, {
    emissive: 0xfef9c3,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.42,
  });

  // 56m genişlik x 46m derinlik AVM içi mermer zemin + giriş basamağı (y>=0.055 — sıfır z-fighting!)
  const floor = new THREE.Mesh(SHARED_GEO.box, floorMat);
  floor.scale.set(56.0, 0.07, 46.0);
  floor.position.set(0, 0.09, 0);
  group.add(floor);

  const plazaApron = new THREE.Mesh(SHARED_GEO.box, floorMat);
  plazaApron.scale.set(22.0, 0.06, 7.5);
  plazaApron.position.set(0, 0.082, 26.5);
  group.add(plazaApron);

  // Dış duvarlar (Arka + Sol + Sağ; Ön orta 12m kapı açıklığı!)
  const backWall = new THREE.Mesh(SHARED_GEO.box, stoneMat);
  backWall.scale.set(56.0, 11.4, 0.9);
  backWall.position.set(0, 5.7, -22.55);
  group.add(backWall);

  for (const sx of [-27.55, 27.55]) {
    const sideWall = new THREE.Mesh(SHARED_GEO.box, stoneMat);
    sideWall.scale.set(0.9, 11.4, 46.0);
    sideWall.position.set(sx, 5.7, 0);
    group.add(sideWall);
  }

  // Ön camlı görkemli AVM cephesi (x = -28..-6.2 ve +6.2..+28 duvar, ortası açık portal!)
  for (const fx of [-17.1, 17.1]) {
    const wingFacade = new THREE.Mesh(SHARED_GEO.box, stoneMat);
    wingFacade.scale.set(21.8, 11.4, 0.9);
    wingFacade.position.set(fx, 5.7, 22.55);
    group.add(wingFacade);

    const glassCurtain = new THREE.Mesh(SHARED_GEO.box, glassMat);
    glassCurtain.scale.set(17.5, 8.2, 0.25);
    glassCurtain.position.set(fx, 5.2, 23.02);
    group.add(glassCurtain);
  }

  // Ön kapı üst köprü alnı & markalı dev giriş saçağı
  const portalLintel = new THREE.Mesh(SHARED_GEO.box, frameMat);
  portalLintel.scale.set(13.6, 5.2, 1.4);
  portalLintel.position.set(0, 8.8, 22.55);
  group.add(portalLintel);

  const marqueeCanopy = new THREE.Mesh(SHARED_GEO.box, accentMat);
  marqueeCanopy.scale.set(15.2, 0.42, 5.4);
  marqueeCanopy.position.set(0, 5.05, 24.4);
  group.add(marqueeCanopy);

  for (const px of [-6.4, 6.4]) {
    const col = new THREE.Mesh(SHARED_GEO.cylinder, accentMat);
    col.scale.set(0.45, 5.0, 0.45);
    col.position.set(px, 2.5, 26.2);
    group.add(col);
  }

  // Dev Çatı Çerçevesi & Giriş Tabelası (orta avlu cam tavanı açık!)
  for (const rz of [-22.0, 22.0]) {
    const endBeam = new THREE.Mesh(SHARED_GEO.box, accentMat);
    endBeam.scale.set(57.0, 0.85, 3.0);
    endBeam.position.set(0, 11.55, rz);
    group.add(endBeam);
  }
  for (const rx of [-21.5, 21.5]) {
    const wingRoof = new THREE.Mesh(SHARED_GEO.box, stoneMat);
    wingRoof.scale.set(14.0, 0.7, 46.0);
    wingRoof.position.set(rx, 11.55, 0);
    group.add(wingRoof);
  }

  const roofSign = makeBoardSign(
    textures,
    spec.title,
    spec.subtitle,
    isPrime ? '#7c2d12' : '#0c4a6e',
    isPrime ? '#fbbf24' : '#38bdf8',
    '#ffffff',
    26.0,
    3.6,
    true,
  );
  roofSign.position.set(0, 13.85, 22.9);
  group.add(roofSign);

  const doorSign = makeBoardSign(
    textures,
    isPrime ? 'PRIMEMALL ANTAKYA' : 'PALLADIUM AVM',
    'HOŞ GELDİNİZ · MAĞAZALAR AÇIK',
    '#0f172a',
    spec.accentHex,
    '#ffffff',
    11.8,
    2.05,
    true,
  );
  doorSign.position.set(0, 6.95, 23.35);
  group.add(doorSign);

  // Aydınlık Cam Çatı & Üst Kat Galeri Balkonları (AVM içinden gökyüzü ışığı)
  const skylight = new THREE.Mesh(SHARED_GEO.box, skylightMat);
  skylight.scale.set(30.0, 0.14, 38.0);
  skylight.position.set(0, 11.4, 0);
  group.add(skylight);

  for (const bx of [-16.0, 16.0]) {
    const galleryDeck = new THREE.Mesh(SHARED_GEO.box, stoneMat);
    galleryDeck.scale.set(14.0, 0.35, 42.0);
    galleryDeck.position.set(bx, 4.95, 0);
    group.add(galleryDeck);

    const rail = new THREE.Mesh(SHARED_GEO.box, glassMat);
    rail.scale.set(0.14, 1.05, 41.0);
    rail.position.set(bx > 0 ? bx - 6.8 : bx + 6.8, 5.65, 0);
    group.add(rail);
  }

  // Merkez AVM Meydanı: İç Süs Havuzu & Yürüyen Merdiven Dekoru
  const fountainBasin = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  fountainBasin.scale.set(3.2, 0.55, 3.2);
  fountainBasin.position.set(0, 0.28, -2);
  group.add(fountainBasin);

  const fountainWater = new THREE.Mesh(
    SHARED_GEO.cylinder,
    makeMat(0x38bdf8, 0.1, 0.25, { emissive: 0x0ea5e9, emissiveIntensity: 0.4 }),
  );
  fountainWater.scale.set(2.8, 0.08, 2.8);
  fountainWater.position.set(0, 0.58, -2);
  group.add(fountainWater);

  // Yürüyen Merdiven Kirişi (Arka merkez)
  const escalator = new THREE.Mesh(SHARED_GEO.box, frameMat);
  escalator.scale.set(2.8, 0.65, 8.2);
  escalator.position.set(0, 2.55, -14.5);
  escalator.rotation.x = 0.56;
  group.add(escalator);

  // 8 Adet İç Mağaza (4 Sol Kanat + 4 Sağ Kanat — hepsi orta atriyuma açık!)
  const storeZPositions = [-15.2, -5.2, 4.8, 14.8];
  const interiorBrowsePoints: Array<[number, number]> = [];
  for (let i = 0; i < 4; i++) {
    const leftStore = buildInteriorMallStoreBay(MALL_INTERIOR_STORES[i], textures);
    leftStore.position.set(-22.2, 0, storeZPositions[i]);
    leftStore.rotation.y = Math.PI / 2;
    group.add(leftStore);
    interiorBrowsePoints.push([-14.5, storeZPositions[i]]);

    const rightStore = buildInteriorMallStoreBay(MALL_INTERIOR_STORES[i + 4], textures);
    rightStore.position.set(22.2, 0, storeZPositions[i]);
    rightStore.rotation.y = -Math.PI / 2;
    group.add(rightStore);
    interiorBrowsePoints.push([14.5, storeZPositions[i]]);
  }

  enableShadows(group, false, true);

  // Sadece dış duvarlar, orta süs havuzu & mağaza arka rafları için collider;
  // ana giriş (x: -6..6) ve tüm orta koridor yürümeye 100% açık!
  const localColliders: LocalAabb[] = [
    { cx: 0, cz: -22.55, hw: 28.0, hd: 0.6 },
    { cx: -27.55, cz: 0, hw: 0.6, hd: 23.0 },
    { cx: 27.55, cz: 0, hw: 0.6, hd: 23.0 },
    { cx: -17.1, cz: 22.55, hw: 10.9, hd: 0.6 },
    { cx: 17.1, cz: 22.55, hw: 10.9, hd: 0.6 },
    { cx: 0, cz: -2.0, hw: 3.1, hd: 3.1 },
    { cx: -24.2, cz: 0, hw: 2.8, hd: 19.5 },
    { cx: 24.2, cz: 0, hw: 2.8, hd: 19.5 },
  ];

  return {
    group,
    localColliders,
    doorPos: [0, 25.0],
    interiorBrowsePoints,
  };
}

function addWheel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  width = 0.28,
): THREE.Object3D {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  const tire = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x18181b));
  tire.rotation.z = Math.PI / 2;
  tire.scale.set(radius, width, radius);
  pivot.add(tire);
  const rim = new THREE.Mesh(SHARED_GEO.cylinder, makeMat(0xcbd5e1, 0.28, 0.72));
  rim.rotation.z = Math.PI / 2;
  rim.scale.set(radius * 0.54, width + 0.02, radius * 0.54);
  pivot.add(rim);
  parent.add(pivot);
  return pivot;
}

/**
 * Yeni Şehir, İnşaat & Tarım Araçları:
 * - Tirbitör + Sebze Meyve Römorku (`tirbitor_produce`)
 * - Sebze & Meyve Yüklü Kamyon (`produce_truck`)
 * - Hafriyat Kamyonu (`dump_truck`)
 * - Kepçe (`excavator`)
 * - Minibüs (`minibus`)
 * - Hatay Büyükşehir Otobüsü (`city_bus`)
 */
export function buildCitySpecialtyVehicle(
  kind: SpecialtyVehicleKind,
  textures: ProceduralTexturePack,
): EmergencyVehicleRig {
  const group = new THREE.Group();
  const bodySlot = new THREE.Group();
  group.add(bodySlot);

  const shadow = new THREE.Mesh(
    SHARED_GEO.plane,
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(
    kind === 'city_bus' ? 3.2 : 2.9,
    kind === 'city_bus' ? 9.6 : kind === 'tirbitor_produce' ? 7.6 : 6.4,
    1,
  );
  shadow.position.set(0, 0.03, 0);
  group.add(shadow);

  const wheels: THREE.Object3D[] = [];
  const glassMat = makeMat(0x1e293b, 0.14, 0.45);
  const headMat = makeMat(0xfef9c3, 0.1, 0.1, { emissive: 0xfef08a, emissiveIntensity: 1.0 });
  const tailMat = makeMat(0xef4444, 0.2, 0.1, { emissive: 0xdc2626, emissiveIntensity: 0.8 });
  let lightbarA: THREE.Mesh | undefined;

  const populateProduceLoad = (parent: THREE.Group, baseY: number, startZ: number, rows: number) => {
    const woodMat = makeToonMat(0x92400e);
    const tomatoMat = makeToonMat(0xdc2626);
    const pepperMat = makeToonMat(0x16a34a);
    const orangeMat = makeToonMat(0xf97316);
    const melonMat = makeToonMat(0x15803d);

    for (let r = 0; r < rows; r++) {
      const zPos = startZ - r * 0.95;
      for (const lx of [-0.52, 0.52]) {
        const crate = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
        crate.scale.set(0.76, 0.38, 0.78);
        crate.position.set(lx, baseY + 0.19, zPos);
        parent.add(crate);

        const fruitMat =
          (r + (lx > 0 ? 1 : 0)) % 4 === 0
            ? tomatoMat
            : (r + (lx > 0 ? 1 : 0)) % 4 === 1
              ? orangeMat
              : (r + (lx > 0 ? 1 : 0)) % 4 === 2
                ? pepperMat
                : melonMat;
        for (const [fx, fz] of [
          [-0.16, -0.14],
          [0.16, -0.14],
          [-0.16, 0.16],
          [0.16, 0.16],
        ]) {
          const item = new THREE.Mesh(SHARED_GEO.sphere, fruitMat);
          const sc = fruitMat === melonMat ? 0.22 : 0.14;
          item.scale.setScalar(sc);
          item.position.set(lx + fx, baseY + 0.44, zPos + fz);
          parent.add(item);
        }
      }
    }
  };

  if (kind === 'tirbitor_produce') {
    // Ön Traktör / Tirbitör
    const redTractor = makeToonMat(0xdc2626);
    const darkMetal = makeToonMat(0x1e293b);
    const woodMat = makeToonMat(0x78350f);

    const hood = new THREE.Mesh(SHARED_GEO.roundedBox, redTractor);
    hood.scale.set(1.05, 0.82, 1.85);
    hood.position.set(0, 0.92, 1.85);
    bodySlot.add(hood);

    const seat = new THREE.Mesh(SHARED_GEO.roundedBox, darkMetal);
    seat.scale.set(0.7, 0.45, 0.6);
    seat.position.set(0, 1.15, 0.65);
    bodySlot.add(seat);

    // Sürücü (3D GLB karakter yuvası — kutu placeholder olmadan)
    const driverSlot = new THREE.Group();
    driverSlot.position.set(0, 1.02, 0.65);
    driverSlot.userData.glbNpcSlot = {
      coatHex: 0x0284c7,
      state: 'idle',
      targetHeight: 1.32,
    };
    bodySlot.add(driverSlot);

    // Güneşlik tente & egzoz borusu
    const canopy = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0xfacc15));
    canopy.scale.set(1.25, 0.1, 1.45);
    canopy.position.set(0, 2.35, 0.65);
    bodySlot.add(canopy);
    for (const px of [-0.54, 0.54]) {
      const pole = new THREE.Mesh(SHARED_GEO.cylinder, darkMetal);
      pole.scale.set(0.05, 1.25, 0.05);
      pole.position.set(px, 1.72, 0.1);
      bodySlot.add(pole);
    }

    const exhaust = new THREE.Mesh(SHARED_GEO.cylinder, darkMetal);
    exhaust.scale.set(0.07, 0.95, 0.07);
    exhaust.position.set(0.35, 1.62, 2.35);
    bodySlot.add(exhaust);

    // Çeki demiri + Sebze Meyve Römorku
    const hitch = new THREE.Mesh(SHARED_GEO.box, darkMetal);
    hitch.scale.set(0.16, 0.12, 1.1);
    hitch.position.set(0, 0.52, -0.15);
    bodySlot.add(hitch);

    const trailerBed = new THREE.Mesh(SHARED_GEO.box, woodMat);
    trailerBed.scale.set(1.95, 0.58, 3.3);
    trailerBed.position.set(0, 0.78, -2.1);
    bodySlot.add(trailerBed);

    populateProduceLoad(bodySlot, 1.04, -1.0, 3);

    for (const wx of [-0.82, 0.82]) {
      wheels.push(addWheel(bodySlot, wx, 0.36, 2.35, 0.36, 0.24));
      wheels.push(addWheel(bodySlot, wx * 1.08, 0.58, 0.85, 0.58, 0.34));
      wheels.push(addWheel(bodySlot, wx * 1.12, 0.4, -2.1, 0.4, 0.28));
    }
  } else if (kind === 'produce_truck') {
    const cabMat = makeToonMat(0x0284c7);
    const woodMat = makeToonMat(0xa16207);

    const cab = new THREE.Mesh(SHARED_GEO.roundedBox, cabMat);
    cab.scale.set(2.1, 1.85, 1.85);
    cab.position.set(0, 1.25, 1.8);
    bodySlot.add(cab);

    const windshield = new THREE.Mesh(SHARED_GEO.box, glassMat);
    windshield.scale.set(1.8, 0.7, 0.12);
    windshield.position.set(0, 1.65, 2.72);
    bodySlot.add(windshield);

    const bed = new THREE.Mesh(SHARED_GEO.box, woodMat);
    bed.scale.set(2.22, 0.72, 3.65);
    bed.position.set(0, 1.02, -1.0);
    bodySlot.add(bed);

    populateProduceLoad(bodySlot, 1.35, 0.15, 3);

    const sign = makeBoardSign(
      textures,
      'ANTAKYA SEBZE · MEYVE',
      'TAZE HASAT · HAL ARACI',
      '#14532d',
      '#facc15',
      '#ffffff',
      2.6,
      0.56,
    );
    sign.rotation.y = Math.PI / 2;
    sign.position.set(1.16, 1.15, -1.0);
    bodySlot.add(sign);

    for (const wx of [-0.96, 0.96]) {
      wheels.push(addWheel(bodySlot, wx, 0.42, 1.85, 0.42, 0.28));
      wheels.push(addWheel(bodySlot, wx, 0.42, -1.65, 0.42, 0.28));
    }
  } else if (kind === 'dump_truck') {
    const yellowMat = makeToonMat(0xeab308);
    const steelMat = makeToonMat(0x475569);
    const dirtMat = makeToonMat(0x78350f);

    const cab = new THREE.Mesh(SHARED_GEO.roundedBox, yellowMat);
    cab.scale.set(2.15, 1.95, 1.8);
    cab.position.set(0, 1.35, 1.9);
    bodySlot.add(cab);

    const wGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
    wGlass.scale.set(1.85, 0.7, 0.12);
    wGlass.position.set(0, 1.75, 2.79);
    bodySlot.add(wGlass);

    // Dev hafriyat damperi + üstünde toprak/taş yükü
    const dumper = new THREE.Mesh(SHARED_GEO.roundedBox, steelMat);
    dumper.scale.set(2.26, 1.35, 3.85);
    dumper.position.set(0, 1.4, -1.1);
    bodySlot.add(dumper);

    const earthMound = new THREE.Mesh(SHARED_GEO.icosahedron, dirtMat);
    earthMound.scale.set(0.95, 0.55, 1.65);
    earthMound.position.set(0, 2.1, -1.1);
    bodySlot.add(earthMound);

    const sign = makeBoardSign(
      textures,
      'HAFRİYAT KAMYONU',
      'ANTAKYA İNŞAAT · 31',
      '#78350f',
      '#facc15',
      '#ffffff',
      2.6,
      0.56,
    );
    sign.rotation.y = Math.PI / 2;
    sign.position.set(1.18, 1.45, -1.1);
    bodySlot.add(sign);

    lightbarA = new THREE.Mesh(
      SHARED_GEO.cylinder,
      makeMat(0xf97316, 0.15, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    lightbarA.scale.set(0.18, 0.24, 0.18);
    lightbarA.position.set(0, 2.45, 2.1);
    bodySlot.add(lightbarA);

    for (const wx of [-0.98, 0.98]) {
      for (const wz of [1.95, -0.85, -2.05]) {
        wheels.push(addWheel(bodySlot, wx, 0.45, wz, 0.45, 0.32));
      }
    }
  } else if (kind === 'excavator') {
    const catYellow = makeToonMat(0xf59e0b);
    const darkMat = makeToonMat(0x1e293b);

    // Paletli alt yürüyüş takımı
    for (const tx of [-0.98, 0.98]) {
      const track = new THREE.Mesh(SHARED_GEO.roundedBox, darkMat);
      track.scale.set(0.56, 0.62, 3.6);
      track.position.set(tx, 0.34, 0);
      bodySlot.add(track);
      for (const wz of [-1.25, 0, 1.25]) {
        wheels.push(addWheel(bodySlot, tx, 0.34, wz, 0.32, 0.58));
      }
    }

    // Döner gövde & operatör kabini
    const hull = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    hull.scale.set(2.15, 0.95, 2.8);
    hull.position.set(0, 1.15, -0.35);
    bodySlot.add(hull);

    const cab = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    cab.scale.set(1.05, 1.45, 1.55);
    cab.position.set(-0.52, 2.05, 0.05);
    bodySlot.add(cab);

    const cabGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
    cabGlass.scale.set(0.88, 0.92, 1.38);
    cabGlass.position.set(-0.52, 2.15, 0.14);
    bodySlot.add(cabGlass);

    // Artikülasyonlu Kepçe Bom Kolu & Dişli Kova
    const boomPivot = new THREE.Group();
    boomPivot.position.set(0.52, 1.38, 0.55);
    bodySlot.add(boomPivot);

    const mainBoom = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    mainBoom.scale.set(0.34, 2.1, 0.38);
    mainBoom.position.set(0, 0.85, 0.72);
    mainBoom.rotation.x = 0.65;
    boomPivot.add(mainBoom);

    const stickArm = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    stickArm.scale.set(0.28, 1.65, 0.32);
    stickArm.position.set(0, 0.92, 1.85);
    stickArm.rotation.x = -0.35;
    boomPivot.add(stickArm);

    const bucket = new THREE.Mesh(SHARED_GEO.roundedBox, darkMat);
    bucket.scale.set(0.95, 0.68, 0.85);
    bucket.position.set(0, 0.12, 2.38);
    bucket.rotation.x = 0.35;
    boomPivot.add(bucket);

    bodySlot.userData.excavatorBoom = boomPivot;

    lightbarA = new THREE.Mesh(
      SHARED_GEO.cylinder,
      makeMat(0xf97316, 0.15, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    lightbarA.scale.set(0.16, 0.22, 0.16);
    lightbarA.position.set(-0.52, 2.9, 0.1);
    bodySlot.add(lightbarA);
  } else if (kind === 'minibus') {
    const whiteMat = makeToonMat(0xf8fafc);
    const tealMat = makeToonMat(0x0d9488);

    const hull = new THREE.Mesh(SHARED_GEO.roundedBox, whiteMat);
    hull.scale.set(2.05, 1.75, 5.1);
    hull.position.set(0, 1.22, 0);
    bodySlot.add(hull);

    const stripe = new THREE.Mesh(SHARED_GEO.box, tealMat);
    stripe.scale.set(2.1, 0.3, 4.95);
    stripe.position.set(0, 0.92, 0);
    bodySlot.add(stripe);

    const fWin = new THREE.Mesh(SHARED_GEO.box, glassMat);
    fWin.scale.set(1.75, 0.72, 0.12);
    fWin.position.set(0, 1.58, 2.52);
    bodySlot.add(fWin);

    for (const sx of [-1.05, 1.05]) {
      const sideGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
      sideGlass.scale.set(0.08, 0.68, 3.6);
      sideGlass.position.set(sx, 1.55, -0.2);
      bodySlot.add(sideGlass);
    }

    const sign = makeBoardSign(
      textures,
      'HATAY MİNİBÜS',
      'ANTAKYA · GÜNDÜZ CAD.',
      '#0f766e',
      '#fef08a',
      '#ffffff',
      2.6,
      0.52,
    );
    sign.rotation.y = Math.PI / 2;
    sign.position.set(1.08, 1.12, 0);
    bodySlot.add(sign);

    for (const wx of [-0.94, 0.94]) {
      for (const wz of [-1.55, 1.55]) {
        wheels.push(addWheel(bodySlot, wx, 0.36, wz, 0.36, 0.26));
      }
    }
  } else {
    // city_bus — Tam Boy Hatay Büyükşehir Otobüsü (9.2m)
    const creamMat = makeToonMat(0xf8fafc);
    const maroonMat = makeToonMat(0x881337);
    const amberMat = makeToonMat(0xf59e0b);

    const hull = new THREE.Mesh(SHARED_GEO.roundedBox, creamMat);
    hull.scale.set(2.45, 2.45, 9.2);
    hull.position.set(0, 1.64, 0);
    bodySlot.add(hull);

    const lowerSkirt = new THREE.Mesh(SHARED_GEO.box, maroonMat);
    lowerSkirt.scale.set(2.5, 0.68, 9.05);
    lowerSkirt.position.set(0, 0.78, 0);
    bodySlot.add(lowerSkirt);

    const belt = new THREE.Mesh(SHARED_GEO.box, amberMat);
    belt.scale.set(2.52, 0.16, 9.05);
    belt.position.set(0, 1.18, 0);
    bodySlot.add(belt);

    const fWin = new THREE.Mesh(SHARED_GEO.box, glassMat);
    fWin.scale.set(2.15, 1.1, 0.12);
    fWin.position.set(0, 1.88, 4.58);
    bodySlot.add(fWin);

    for (const sx of [-1.25, 1.25]) {
      const sideWin = new THREE.Mesh(SHARED_GEO.box, glassMat);
      sideWin.scale.set(0.08, 0.96, 7.6);
      sideWin.position.set(sx, 1.98, 0);
      bodySlot.add(sideWin);
    }

    // Ön LED Hat Tabelası + Yan Hatay Büyükşehir Tabelası
    const frontLed = makeBoardSign(
      textures,
      '31 HATAY OTOBÜS',
      'GÜNDÜZ CAD. · MERKEZ',
      '#09090b',
      '#fbbf24',
      '#fde047',
      1.9,
      0.38,
      false,
    );
    frontLed.position.set(0, 2.6, 4.62);
    bodySlot.add(frontLed);

    for (const dir of [-1, 1]) {
      const sideBoard = makeBoardSign(
        textures,
        'HATAY BÜYÜKŞEHİR OTOBÜSÜ',
        'DURAK YOLCU TAŞIMA HATTI',
        '#881337',
        '#fbbf24',
        '#ffffff',
        4.2,
        0.58,
        false,
      );
      sideBoard.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideBoard.position.set(dir * 1.28, 1.32, 0);
      bodySlot.add(sideBoard);
    }

    for (const wx of [-1.1, 1.1]) {
      for (const wz of [-2.85, 2.75]) {
        wheels.push(addWheel(bodySlot, wx, 0.46, wz, 0.46, 0.32));
      }
    }
  }

  const headZ =
    kind === 'city_bus'
      ? 4.62
      : kind === 'minibus'
        ? 2.54
        : kind === 'tirbitor_produce'
          ? 2.78
          : kind === 'excavator'
            ? 1.8
            : 2.78;
  const tailZ = kind === 'city_bus' ? -4.62 : kind === 'tirbitor_produce' ? -3.76 : -2.84;

  for (const lx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(SHARED_GEO.box, headMat);
    hl.scale.set(0.28, 0.18, 0.08);
    hl.position.set(lx, 0.72, headZ);
    bodySlot.add(hl);

    const tl = new THREE.Mesh(SHARED_GEO.box, tailMat);
    tl.scale.set(0.28, 0.18, 0.08);
    tl.position.set(lx, 0.74, tailZ);
    bodySlot.add(tl);
  }

  enableShadows(group, false, true);
  return { group, wheels, bodySlot, kind: 'sedan', specialtyKind: kind, lightbarA };
}

function populateGlbProduceLoad(
  parent: THREE.Group,
  baseY: number,
  startZ: number,
  rows: number,
): void {
  const woodMat = makeMat(0x92400e, 0.72, 0.05);
  const tomatoMat = makeMat(0xdc2626, 0.42, 0.05);
  const pepperMat = makeMat(0x16a34a, 0.42, 0.05);
  const orangeMat = makeMat(0xf97316, 0.45, 0.05);
  const melonMat = makeMat(0x15803d, 0.45, 0.05);

  for (let r = 0; r < rows; r++) {
    const zPos = startZ - r * 0.88;
    for (const lx of [-0.46, 0.46]) {
      const crate = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
      crate.scale.set(0.68, 0.34, 0.72);
      crate.position.set(lx, baseY + 0.17, zPos);
      parent.add(crate);

      const fruitMat =
        (r + (lx > 0 ? 1 : 0)) % 4 === 0
          ? tomatoMat
          : (r + (lx > 0 ? 1 : 0)) % 4 === 1
            ? orangeMat
            : (r + (lx > 0 ? 1 : 0)) % 4 === 2
              ? pepperMat
              : melonMat;
      for (const [fx, fz] of [
        [-0.14, -0.13],
        [0.14, -0.13],
        [-0.14, 0.14],
        [0.14, 0.14],
      ]) {
        const item = new THREE.Mesh(SHARED_GEO.sphere, fruitMat);
        const sc = fruitMat === melonMat ? 0.19 : 0.13;
        item.scale.setScalar(sc);
        item.position.set(lx + fx, baseY + 0.39, zPos + fz);
        parent.add(item);
      }
    }
  }
}

/**
 * Otobüs, Minibüs, Sebze/Meyve Kamyonu, Hafriyat Kamyonu, Tirbitör ve Kepçe araçlarını
 * gerçek açık kaynak .glb gövdeleri + Hatay Büyükşehir/Antakya tabelaları + 31 Antakya plakalarıyla giydirir.
 */
export function hydrateCitySpecialtyVehicleWithGlb(
  rig: EmergencyVehicleRig,
  kind: SpecialtyVehicleKind,
  glbClone: THREE.Group,
  textures: ProceduralTexturePack,
): void {
  for (const w of rig.wheels) {
    if (w.parent && w.parent !== rig.bodySlot) {
      w.parent.remove(w);
    }
  }
  rig.bodySlot.clear();
  rig.bodySlot.userData.excavatorBoom = undefined;

  const scaleTuple: [number, number, number] =
    kind === 'city_bus'
      ? [1.62, 1.88, 3.18]
      : kind === 'minibus'
        ? [1.46, 1.54, 1.84]
        : kind === 'produce_truck'
          ? [1.54, 1.6, 1.92]
          : kind === 'dump_truck'
            ? [1.54, 1.6, 1.88]
            : kind === 'tirbitor_produce'
              ? [1.14, 1.38, 1.18]
              : [1.3, 1.36, 1.24];

  glbClone.scale.set(...scaleTuple);
  glbClone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(glbClone);
  const rawCenter = rawBox.getCenter(new THREE.Vector3());

  const zOffset =
    kind === 'tirbitor_produce' ? 1.75 : kind === 'excavator' ? -0.35 : 0;
  const yLift = kind === 'excavator' ? 0.56 : 0;
  glbClone.position.set(-rawCenter.x, -rawBox.min.y + yLift, -rawCenter.z + zOffset);
  glbClone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(glbClone);

  const colormap =
    kind === 'city_bus'
      ? textures.busBordeauxColormapTex
      : kind === 'minibus'
        ? textures.minibusTurquoiseColormapTex
        : kind === 'produce_truck'
          ? textures.produceGreenColormapTex
          : kind === 'dump_truck'
            ? textures.dumpYellowColormapTex
            : kind === 'tirbitor_produce'
              ? textures.tirbitorRedColormapTex
              : textures.excavatorAmberColormapTex;

  const wheels: THREE.Object3D[] = [];
  glbClone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (child.name.toLowerCase().includes('wheel')) {
      if (kind === 'excavator') {
        mesh.visible = false;
      } else {
        wheels.push(child);
      }
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map((m) => {
      if (!m) return m;
      const std = m.clone() as THREE.MeshStandardMaterial;
      std.map = colormap;
      std.color.setHex(0xffffff);
      std.normalMap = textures.dolmusMetalNormal;
      std.normalScale = new THREE.Vector2(0.28, 0.28);
      std.roughnessMap = textures.dolmusMetalRough;
      std.roughness = 0.45;
      std.metalness = 0.16;
      std.envMapIntensity = 0.45;
      std.needsUpdate = true;
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
  rig.bodySlot.add(glbClone);

  // Özel gövde eklentileri (römork, damper, sebze kasaları, kepçe paleti & bom kolu, klima)
  if (kind === 'city_bus') {
    const acPodMat = makeMat(0xe2e8f0, 0.45, 0.12);
    for (const acZ of [-1.4, 1.3]) {
      const pod = new THREE.Mesh(SHARED_GEO.roundedBox, acPodMat);
      pod.scale.set(1.25, 0.22, 1.55);
      pod.position.set(0, box.max.y + 0.1, acZ);
      rig.bodySlot.add(pod);
    }
    const frontLed = makeBoardSign(
      textures,
      '31 HATAY OTOBÜS',
      'GÜNDÜZ CAD. · MERKEZ',
      '#09090b',
      '#fbbf24',
      '#fde047',
      1.75,
      0.34,
      false,
    );
    frontLed.position.set(0, box.max.y - 0.14, box.max.z + 0.025);
    rig.bodySlot.add(frontLed);
  } else if (kind === 'minibus') {
    const roofBoard = makeBoardSign(
      textures,
      'HATAY MİNİBÜS',
      'GÜNDÜZ CAD. · ÇARŞI',
      '#0369a1',
      '#fde047',
      '#ffffff',
      1.35,
      0.3,
      false,
    );
    roofBoard.position.set(0, box.max.y + 0.14, box.max.z * 0.55);
    rig.bodySlot.add(roofBoard);
  } else if (kind === 'produce_truck') {
    const railMat = makeMat(0x78350f, 0.72, 0.04);
    const bedDeck = new THREE.Mesh(SHARED_GEO.box, railMat);
    bedDeck.scale.set(1.88, 0.24, 2.35);
    bedDeck.position.set(0, 1.02, -0.95);
    rig.bodySlot.add(bedDeck);
    populateGlbProduceLoad(rig.bodySlot, 1.14, -0.25, 2);
  } else if (kind === 'dump_truck') {
    const steelMat = makeMat(0x334155, 0.45, 0.52);
    const dirtMat = makeMat(0x78350f, 0.85, 0.04);
    const dumper = new THREE.Mesh(SHARED_GEO.roundedBox, steelMat);
    dumper.scale.set(2.05, 1.05, 2.75);
    dumper.position.set(0, 1.38, -0.88);
    rig.bodySlot.add(dumper);

    const earthMound = new THREE.Mesh(SHARED_GEO.icosahedron, dirtMat);
    earthMound.scale.set(0.86, 0.44, 1.25);
    earthMound.position.set(0, 1.94, -0.88);
    rig.bodySlot.add(earthMound);

    const beacon = new THREE.Mesh(
      SHARED_GEO.cylinder,
      makeMat(0xf97316, 0.15, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    beacon.scale.set(0.16, 0.22, 0.16);
    beacon.position.set(0, box.max.y + 0.12, box.max.z * 0.28);
    rig.bodySlot.add(beacon);
    rig.lightbarA = beacon;
  } else if (kind === 'tirbitor_produce') {
    const darkMetal = makeMat(0x1e293b, 0.5, 0.45);
    const woodMat = makeMat(0x78350f, 0.7, 0.04);
    const hitch = new THREE.Mesh(SHARED_GEO.box, darkMetal);
    hitch.scale.set(0.16, 0.12, 1.15);
    hitch.position.set(0, 0.52, -0.1);
    rig.bodySlot.add(hitch);

    const trailerBed = new THREE.Mesh(SHARED_GEO.box, woodMat);
    trailerBed.scale.set(1.92, 0.54, 3.15);
    trailerBed.position.set(0, 0.76, -1.95);
    rig.bodySlot.add(trailerBed);
    populateGlbProduceLoad(rig.bodySlot, 1.03, -0.85, 3);

    for (const wx of [-0.88, 0.88]) {
      wheels.push(addWheel(rig.bodySlot, wx, 0.38, -1.95, 0.38, 0.26));
    }
  } else if (kind === 'excavator') {
    const catYellow = makeMat(0xf59e0b, 0.45, 0.22);
    const darkMat = makeMat(0x1e293b, 0.52, 0.4);
    for (const tx of [-0.94, 0.94]) {
      const track = new THREE.Mesh(SHARED_GEO.roundedBox, darkMat);
      track.scale.set(0.52, 0.58, 3.45);
      track.position.set(tx, 0.32, 0);
      rig.bodySlot.add(track);
      for (const wz of [-1.2, 0, 1.2]) {
        wheels.push(addWheel(rig.bodySlot, tx, 0.32, wz, 0.28, 0.54));
      }
    }

    const boomPivot = new THREE.Group();
    boomPivot.position.set(0.46, 1.38, 0.52);
    rig.bodySlot.add(boomPivot);

    const mainBoom = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    mainBoom.scale.set(0.32, 2.0, 0.36);
    mainBoom.position.set(0, 0.85, 0.7);
    mainBoom.rotation.x = 0.65;
    boomPivot.add(mainBoom);

    const stickArm = new THREE.Mesh(SHARED_GEO.roundedBox, catYellow);
    stickArm.scale.set(0.26, 1.55, 0.3);
    stickArm.position.set(0, 0.9, 1.78);
    stickArm.rotation.x = -0.35;
    boomPivot.add(stickArm);

    const bucket = new THREE.Mesh(SHARED_GEO.roundedBox, darkMat);
    bucket.scale.set(0.88, 0.64, 0.82);
    bucket.position.set(0, 0.14, 2.28);
    bucket.rotation.x = 0.35;
    boomPivot.add(bucket);

    rig.bodySlot.userData.excavatorBoom = boomPivot;

    const beacon = new THREE.Mesh(
      SHARED_GEO.cylinder,
      makeMat(0xf97316, 0.15, 0.1, { emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    beacon.scale.set(0.16, 0.22, 0.16);
    beacon.position.set(-0.32, box.max.y + 0.12, -0.2);
    rig.bodySlot.add(beacon);
    rig.lightbarA = beacon;
  }

  // Yan Antakya Hat/Kurum Tabelası & 31 Antakya Plakası
  const meta: Record<
    SpecialtyVehicleKind,
    { title: string; sub: string; bg: string; plate: string; sideW: number; sideZ: number }
  > = {
    city_bus: {
      title: 'HATAY BÜYÜKŞEHİR OTOBÜSÜ',
      sub: 'GÜNDÜZ CAD. · MERKEZ HATTI',
      bg: '#881337',
      plate: '31 BLD 031',
      sideW: 3.6,
      sideZ: 0,
    },
    minibus: {
      title: 'HATAY MİNİBÜS',
      sub: 'ANTAKYA · GÜNDÜZ CAD.',
      bg: '#0369a1',
      plate: '31 M 3142',
      sideW: 2.35,
      sideZ: -0.1,
    },
    produce_truck: {
      title: 'SAMANDAĞ SEBZE HALİ',
      sub: 'TAZE HASAT · ANTAKYA',
      bg: '#14532d',
      plate: '31 HAL 214',
      sideW: 2.2,
      sideZ: -0.75,
    },
    dump_truck: {
      title: 'HATAY HAFRİYAT KAMYONU',
      sub: 'ALTYAPI · İNŞAAT 31',
      bg: '#78350f',
      plate: '31 HFR 618',
      sideW: 2.25,
      sideZ: -0.82,
    },
    tirbitor_produce: {
      title: 'AMİK OVASI TIRBITÖR',
      sub: 'TAZE MEYVE & SEBZE',
      bg: '#7f1d1d',
      plate: '31 TRM 031',
      sideW: 2.25,
      sideZ: -1.95,
    },
    excavator: {
      title: 'HATAY İŞ MAKİNESİ',
      sub: 'ALTYAPI KEPÇESİ · 31',
      bg: '#92400e',
      plate: '31 HTY 108',
      sideW: 1.75,
      sideZ: -0.35,
    },
  };
  const cfg = meta[kind];

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.makeSignTex(cfg.title, cfg.sub, cfg.bg, '#fbbf24', '#ffffff'),
    color: 0xffffff,
    roughness: 0.45,
    metalness: 0.1,
  });
  const sideX = Math.max(box.max.x + 0.025, 1.04);
  for (const dir of [-1, 1]) {
    const board = new THREE.Mesh(SHARED_GEO.plane, sideMat);
    board.scale.set(cfg.sideW, 0.46, 1);
    board.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    board.position.set(
      dir * sideX,
      kind === 'city_bus' ? 1.18 : 0.92,
      cfg.sideZ,
    );
    rig.bodySlot.add(board);
  }

  const plateTex = textures.makeAntakyaPlateTex
    ? textures.makeAntakyaPlateTex(cfg.plate)
    : textures.dolmusPlateTex;
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.08,
  });
  const rearPlateZ =
    kind === 'tirbitor_produce' ? -3.55 : kind === 'excavator' ? box.min.z - 0.03 : box.min.z - 0.03;
  const frontPlate = new THREE.Mesh(SHARED_GEO.plane, plateMat);
  frontPlate.scale.set(0.68, 0.17, 1);
  frontPlate.position.set(0, 0.48, box.max.z + 0.03);
  rig.bodySlot.add(frontPlate);

  const rearPlate = new THREE.Mesh(SHARED_GEO.plane, plateMat);
  rearPlate.scale.set(0.68, 0.17, 1);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.54, rearPlateZ);
  rig.bodySlot.add(rearPlate);

  rig.wheels.length = 0;
  rig.wheels.push(...wheels);
}

/**
 * Otobüs & Minibüs Durağı + Bekleyen Yolcular
 */
export function buildBusStopShelter(
  spec: BusStopSpec,
  textures: ProceduralTexturePack,
): BusStopBuilt {
  const group = new THREE.Group();
  const steelMat = makeToonMat(0x1e293b);
  const glassMat = makeMat(0xbae6fd, 0.1, 0.3, {
    transparent: true,
    opacity: 0.42,
  });
  const woodMat = makeToonMat(0x92400e);

  // Durak zemini
  const pad = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0xcbd5e1));
  pad.scale.set(5.2, 0.12, 2.4);
  pad.position.set(0, 0.06, 0);
  group.add(pad);

  // Camlı durak arka paneli & saçak
  const backGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
  backGlass.scale.set(4.4, 2.35, 0.1);
  backGlass.position.set(0, 1.32, -0.92);
  group.add(backGlass);

  for (const px of [-2.15, 0, 2.15]) {
    const post = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
    post.scale.set(0.08, 2.55, 0.08);
    post.position.set(px, 1.32, -0.92);
    group.add(post);
  }

  const roof = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0x881337));
  roof.scale.set(4.9, 0.18, 2.15);
  roof.position.set(0, 2.65, -0.15);
  group.add(roof);

  const bench = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
  bench.scale.set(3.2, 0.14, 0.56);
  bench.position.set(-0.2, 0.56, -0.5);
  group.add(bench);

  // Durak Totem Tabelası
  const pole = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
  pole.scale.set(0.09, 3.3, 0.09);
  pole.position.set(2.35, 1.65, 0.6);
  group.add(pole);

  const sign = makeBoardSign(
    textures,
    'OTOBÜS · MİNİBÜS DURAĞI',
    spec.name,
    '#881337',
    '#fbbf24',
    '#ffffff',
    2.4,
    0.9,
    true,
  );
  sign.position.set(2.35, 3.25, 0.6);
  group.add(sign);

  // Durakta bekleyen 2 yolcu (3D GLB karakter yuvaları)
  const waiters: BusStopBuilt['waiters'] = [];
  const waiterConfigs = [
    { x: -1.1, z: 0.15, coat: 0x0284c7, hasBag: true },
    { x: 0.85, z: 0.25, coat: 0xbe123c, hasBag: false },
  ];
  for (let i = 0; i < waiterConfigs.length; i++) {
    const wc = waiterConfigs[i];
    const wg = new THREE.Group();
    wg.position.set(wc.x, 0.12, wc.z);
    const fallbackBody = new THREE.Group();
    fallbackBody.visible = false; // Real rigged Hatay NPC GLB only
    const visualSlot = new THREE.Group();
    wg.add(fallbackBody);
    wg.add(visualSlot);

    const legs = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0x1e293b));
    legs.scale.set(0.36, 0.8, 0.24);
    legs.position.y = 0.4;
    fallbackBody.add(legs);

    const torso = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(wc.coat));
    torso.scale.set(0.46, 0.58, 0.28);
    torso.position.y = 1.08;
    fallbackBody.add(torso);

    const head = new THREE.Mesh(SHARED_GEO.sphere, makeToonMat(0xf1c27d));
    head.scale.setScalar(0.2);
    head.position.y = 1.56;
    fallbackBody.add(head);

    const hair = new THREE.Mesh(
      SHARED_GEO.hemiSphere,
      makeToonMat(i % 2 === 0 ? 0x1e1b18 : 0x5c3a21),
    );
    hair.scale.set(0.215, 0.21, 0.215);
    hair.position.set(0, 1.6, -0.02);
    fallbackBody.add(hair);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.3, 1.3, 0);
    const lMesh = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(wc.coat));
    lMesh.scale.set(0.13, 0.46, 0.13);
    lMesh.position.y = -0.22;
    leftArm.add(lMesh);
    fallbackBody.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.3, 1.3, 0);
    const rMesh = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(wc.coat));
    rMesh.scale.set(0.13, 0.46, 0.13);
    rMesh.position.y = -0.22;
    rightArm.add(rMesh);
    if (wc.hasBag) {
      const bag = buildShoppingBagProp(0xef4444, 0xffffff);
      bag.position.set(0, -0.44, 0.04);
      bag.rotation.y = Math.PI / 2;
      rightArm.add(bag);
    }
    fallbackBody.add(rightArm);

    group.add(wg);
    waiters.push({
      group: wg,
      fallbackBody,
      visualSlot,
      coatHex: wc.coat,
      leftArm,
      rightArm,
      baseY: 0.12,
      phase: i * 1.9,
    });
  }

  enableShadows(group, false, true);
  return { group, spec, waiters, waveIntensity: 0 };
}

/**
 * Gündüz Caddesi Ekspres Tramvay Hattı:
 * Çift raylı balast yatağı, Asi Nehri Tramvay Köprüsü, katener direkleri & havai elektrik hattı
 */
export function buildTramwayCorridor(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const trackLen = TRAM_MAX_X - TRAM_MIN_X;
  const centerX = (TRAM_MIN_X + TRAM_MAX_X) * 0.5;

  const railMat = getTexMat(
    textures,
    'tram_steel_rail',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.steelTex,
        color: 0xdbeafe,
        roughness: 0.25,
        metalness: 0.78,
      }),
  );
  const sleeperMat = makeMat(0x475569, 0.72, 0.08);
  const stoneBridgeMat = getTexMat(
    textures,
    'tram_bridge_stone_pbr',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.habibiStoneTex,
        normalMap: textures.stoneWallNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        color: 0xf4dcb6,
        roughness: 0.65,
        metalness: 0.02,
      }),
  );

  // Özel Tramvay Balast Şeridi (Yolun üstünde z = TRAM_CORRIDOR_Z, y = 0.035 — araç trafiğinden bağımsız hat)
  const ballast = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x64748b));
  ballast.scale.set(trackLen, 0.06, 7.6);
  ballast.position.set(centerX, 0.025, TRAM_CORRIDOR_Z);
  group.add(ballast);

  // Çift Hat (Doğu yönü z = -197.8, Batı yönü z = -202.2) için 4 çelik ray
  for (const trackZ of [TRAM_CORRIDOR_Z - 2.2, TRAM_CORRIDOR_Z + 2.2]) {
    for (const railOff of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(SHARED_GEO.box, railMat);
      rail.scale.set(trackLen, 0.08, 0.09);
      rail.position.set(centerX, 0.075, trackZ + railOff);
      group.add(rail);
    }
  }

  // Travert/Beton Ray Traversleri (InstancedMesh ile hafif ve yüksek performanslı)
  const sleeperCoords: number[] = [];
  for (let sx = TRAM_MIN_X + 2; sx <= TRAM_MAX_X - 2; sx += 2.6) {
    sleeperCoords.push(sx);
  }
  const sleepersInst = new THREE.InstancedMesh(
    SHARED_GEO.box,
    sleeperMat,
    sleeperCoords.length * 2,
  );
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (const sx of sleeperCoords) {
    for (const trackZ of [TRAM_CORRIDOR_Z - 2.2, TRAM_CORRIDOR_Z + 2.2]) {
      dummy.position.set(sx, 0.055, trackZ);
      dummy.scale.set(0.32, 0.05, 2.05);
      dummy.updateMatrix();
      sleepersInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  group.add(sleepersInst);

  // Zemine gömülü modern APS Endüksiyon Güç Şeridi (üstten tabela okunurluğunu bozan siyah havai kablo/çapraz direk YOK!)
  const apsPowerStripMat = makeMat(0x94a3b8, 0.3, 0.65);
  for (const trackZ of [TRAM_CORRIDOR_Z - 2.2, TRAM_CORRIDOR_Z + 2.2]) {
    const apsStrip = new THREE.Mesh(SHARED_GEO.box, apsPowerStripMat);
    apsStrip.scale.set(trackLen, 0.03, 0.16);
    apsStrip.position.set(centerX, 0.072, trackZ);
    group.add(apsStrip);
  }

  // Asi Nehri Üzerinden Geçen Özel Çelik & Taş Tramvay Köprüsü (x = -88, z = -200)
  const bridgeDeck = new THREE.Mesh(SHARED_GEO.roundedBox, stoneBridgeMat);
  bridgeDeck.scale.set(52.0, 0.85, 8.6);
  bridgeDeck.position.set(-88, -0.44, TRAM_CORRIDOR_Z);
  group.add(bridgeDeck);

  for (const bx of [-106, -94, -82, -70]) {
    const pier = new THREE.Mesh(SHARED_GEO.roundedBox, stoneBridgeMat);
    pier.scale.set(2.4, 2.2, 9.2);
    pier.position.set(bx, -1.25, TRAM_CORRIDOR_Z);
    group.add(pier);
  }

  const crimsonArchMat = makeToonMat(0x991b1b);
  for (const sz of [TRAM_CORRIDOR_Z - 4.1, TRAM_CORRIDOR_Z + 4.1]) {
    const parapet = new THREE.Mesh(SHARED_GEO.box, crimsonArchMat);
    parapet.scale.set(52.0, 0.72, 0.25);
    parapet.position.set(-88, 0.42, sz);
    group.add(parapet);
  }

  enableShadows(group, false, true);
  return group;
}

export function buildTramStationPlatform(
  station: TramStationSpec,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const platMat = makeToonMat(0xdfd0b8);
  const crimsonMat = makeToonMat(0x991b1b);
  const glassMat = makeMat(0xbae6fd, 0.1, 0.3, { transparent: true, opacity: 0.42 });

  // Her iki rayın dış kenarında yolcu peronları (z_local = ±4.85)
  for (const sz of [-5.0, 5.0]) {
    const deck = new THREE.Mesh(SHARED_GEO.roundedBox, platMat);
    deck.scale.set(16.0, 0.32, 2.4);
    deck.position.set(0, 0.16, sz);
    group.add(deck);

    // Sarı güvenlik şeridi
    const safetyLine = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0xfacc15));
    safetyLine.scale.set(15.8, 0.04, 0.22);
    safetyLine.position.set(0, 0.33, sz > 0 ? sz - 1.02 : sz + 1.02);
    group.add(safetyLine);
  }

  // Ana istasyon çatısı & bilgilendirme tabelası (kuzey peronu üzerinde)
  for (const px of [-5.5, 0, 5.5]) {
    const post = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x1e293b));
    post.scale.set(0.1, 3.2, 0.1);
    post.position.set(px, 1.85, -5.85);
    group.add(post);
  }
  const canopy = new THREE.Mesh(SHARED_GEO.roundedBox, crimsonMat);
  canopy.scale.set(13.2, 0.22, 2.6);
  canopy.position.set(0, 3.45, -5.0);
  group.add(canopy);

  const windScreen = new THREE.Mesh(SHARED_GEO.box, glassMat);
  windScreen.scale.set(11.0, 2.2, 0.08);
  windScreen.position.set(0, 1.45, -5.85);
  group.add(windScreen);

  const sign = makeBoardSign(
    textures,
    station.name.toUpperCase(),
    `EKSPRES TRAMVAY · ${station.subtitle}`,
    '#991b1b',
    '#fde047',
    '#ffffff',
    11.4,
    1.55,
    true,
  );
  sign.position.set(0, 4.3, -5.0);
  group.add(sign);

  // Peronda bekleyen yolcular (yalnızca gerçek 3D GLB karakter yuvaları — yapay blok figür yok)
  for (const [wx, col] of [
    [-2.4, 0x0ea5e9],
    [2.6, 0xd97706],
  ] as Array<[number, number]>) {
    const waiterSlot = new THREE.Group();
    waiterSlot.position.set(wx, 0.32, -4.6);
    waiterSlot.userData.glbNpcSlot = {
      coatHex: col,
      state: 'idle',
      targetHeight: 1.72,
    };
    group.add(waiterSlot);
  }

  enableShadows(group, false, true);
  return group;
}

/**
 * Çift Vagonlu Modern Hatay Ekspres Tramvayı (X ekseninde Gündüz Caddesi'nden karşı uca!)
 */
export function buildHatayTramTrain(textures: ProceduralTexturePack): {
  group: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const crimsonMat = makeToonMat(0x991b1b);
  const ivoryMat = makeToonMat(0xf8fafc);
  const goldMat = makeToonMat(0xfbbf24);
  const darkMat = makeToonMat(0x0f172a);
  const glassMat = makeMat(0x38bdf8, 0.14, 0.28, {
    emissive: 0xfef08a,
    emissiveIntensity: 0.42,
  });
  const headlightMat = makeMat(0xfef9c3, 0.1, 0.1, {
    emissive: 0xfde047,
    emissiveIntensity: 1.5,
  });

  // İki vagon (+X ön burundan -X arka buruna toplam ~20.4m, ortada açık panoramik biniş holü)
  for (const carX of [-5.6, 5.6]) {
    const body = new THREE.Mesh(SHARED_GEO.roundedBox, ivoryMat);
    body.scale.set(8.6, 2.55, 2.45);
    body.position.set(carX, 1.72, 0);
    group.add(body);

    const lowerCrimson = new THREE.Mesh(SHARED_GEO.box, crimsonMat);
    lowerCrimson.scale.set(8.65, 0.72, 2.48);
    lowerCrimson.position.set(carX, 0.84, 0);
    group.add(lowerCrimson);

    const goldRibbon = new THREE.Mesh(SHARED_GEO.box, goldMat);
    goldRibbon.scale.set(8.68, 0.14, 2.5);
    goldRibbon.position.set(carX, 1.26, 0);
    group.add(goldRibbon);

    for (const sz of [-1.25, 1.25]) {
      const winBand = new THREE.Mesh(SHARED_GEO.box, glassMat);
      winBand.scale.set(7.2, 0.96, 0.08);
      winBand.position.set(carX, 2.02, sz);
      group.add(winBand);

      const board = makeBoardSign(
        textures,
        'HATAY EKSPRES TRAMVAY',
        'GÜNDÜZ CAD. ⇄ ANTAKYA',
        '#7f1d1d',
        '#fde047',
        '#ffffff',
        4.4,
        0.52,
        false,
      );
      board.rotation.y = sz > 0 ? 0 : Math.PI;
      board.position.set(carX, 2.75, sz + Math.sign(sz) * 0.06);
      group.add(board);
    }

    // Boji tekerlekleri
    for (const bx of [-2.5, 2.5]) {
      for (const bz of [-0.72, 0.72]) {
        const wPivot = new THREE.Group();
        wPivot.position.set(carX + bx, 0.34, bz);
        const w = new THREE.Mesh(SHARED_GEO.cylinder, darkMat);
        w.rotation.x = Math.PI / 2;
        w.scale.set(0.32, 0.14, 0.32);
        wPivot.add(w);
        group.add(wPivot);
        wheels.push(wPivot);
      }
    }
  }

  // Orta açık panoramik yolcu biniş holü (taban platformu + korkuluk + tavan kemeri)
  const vestibuleFloor = new THREE.Mesh(SHARED_GEO.box, crimsonMat);
  vestibuleFloor.scale.set(2.6, 0.34, 2.38);
  vestibuleFloor.position.set(0, 0.42, 0);
  group.add(vestibuleFloor);

  const vestibuleRoof = new THREE.Mesh(SHARED_GEO.box, crimsonMat);
  vestibuleRoof.scale.set(2.6, 0.18, 2.42);
  vestibuleRoof.position.set(0, 2.94, 0);
  group.add(vestibuleRoof);

  for (const rz of [-1.14, 1.14]) {
    const rail = new THREE.Mesh(SHARED_GEO.box, goldMat);
    rail.scale.set(2.4, 0.08, 0.08);
    rail.position.set(0, 1.06, rz);
    group.add(rail);
  }

  // Ön & Arka sürücü camları + farlar (+X / -X burunları)
  for (const dir of [-1, 1]) {
    const noseX = dir * 9.94;
    const cabGlass = new THREE.Mesh(SHARED_GEO.box, glassMat);
    cabGlass.scale.set(0.12, 1.25, 2.05);
    cabGlass.position.set(noseX, 1.95, 0);
    group.add(cabGlass);

    for (const hz of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(SHARED_GEO.sphere, headlightMat);
      hl.scale.setScalar(0.16);
      hl.position.set(noseX + dir * 0.04, 0.85, hz);
      group.add(hl);
    }
  }

  // Aerodinamik Tavan Batarya / Klima Ünitesi (havai telsiz direği olmadan modern tramvay silüeti)
  for (const podX of [-5.2, 5.2]) {
    const roofPod = new THREE.Mesh(SHARED_GEO.roundedBox, crimsonMat);
    roofPod.scale.set(3.2, 0.24, 1.45);
    roofPod.position.set(podX, 3.06, 0);
    group.add(roofPod);
  }

  enableShadows(group, false, true);
  return { group, wheels };
}
