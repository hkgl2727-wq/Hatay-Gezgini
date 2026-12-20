import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ProceduralTexturePack } from './textures';
import {
  enableShadows,
  getTexMat,
  getToonTexMat,
  makeMat,
  makeToonMat,
  normalizeBoxUVs,
  SHARED_GEO,
} from './threeHelpers';

export interface InstancedBuildingGeos {
  masonryGeo: THREE.BufferGeometry;
  cumbaGeo: THREE.BufferGeometry;
  roofGeo: THREE.BufferGeometry;
  awningGeo: THREE.BufferGeometry;
  glassGeo: THREE.BufferGeometry;
}

export interface AnimatedVehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  bodySlot: THREE.Group;
  kind: 'dolmus' | 'taxi' | 'sedan' | 'suv' | 'pickup';
  paintHex?: number;
}

function prepPart(
  geo: THREE.BufferGeometry,
  sx: number,
  sy: number,
  sz: number,
  px: number,
  py: number,
  pz: number,
  ry = 0,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(sx, sy, sz);
  if (ry !== 0) g.rotateY(ry);
  g.translate(px, py, pz);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) normalizeBoxUVs(g, false);
  return g;
}

/**
 * 2 KM Antakya şehir dokusu için kutu görünümden tamamen arındırılmış,
 * sıfır çakışmalı (z-fighting yok) cumbalı taş ev + kiremit çatı + şeffaf cam katmanı.
 */
export function createInstancedAntakyaBuildingGeos(): InstancedBuildingGeos {
  // 1. Stone & Plaster Main Masonry + Corner Pilasters + Chimney + Parapet Cornice (>=0.025 separation)
  const masonryParts: THREE.BufferGeometry[] = [
    // Ana alt/üst taş gövde (y: 0.08..0.93)
    prepPart(SHARED_GEO.roundedBox, 0.94, 0.85, 0.9, 0, 0.505, 0),
    // Taş subasman kaidesi (y: 0.0..0.085)
    prepPart(SHARED_GEO.box, 1.03, 0.085, 0.99, 0, 0.0425, 0),
    // Üst çatı silmesi / korniş (y: 0.93..0.985)
    prepPart(SHARED_GEO.box, 1.04, 0.055, 1.0, 0, 0.9575, 0),
    // Taş baca (çatı üstünde)
    prepPart(SHARED_GEO.box, 0.12, 0.26, 0.12, 0.28, 1.15, -0.22),
  ];
  for (const cx of [-0.475, 0.475]) {
    for (const cz of [-0.455, 0.455]) {
      masonryParts.push(prepPart(SHARED_GEO.box, 0.08, 0.84, 0.08, cx, 0.505, cz));
    }
  }

  // 2. Cantilevered Timber Cumba Bay Window + Support Corbels + Side Balcony
  const cumbaParts: THREE.BufferGeometry[] = [
    // Ön cumbalı çıkma (net ayrık Z: 0.46..0.64)
    prepPart(SHARED_GEO.roundedBox, 0.62, 0.39, 0.18, 0, 0.72, 0.55),
    // Cumba altı ahşap konsol payandalar
    prepPart(SHARED_GEO.box, 0.07, 0.14, 0.15, -0.22, 0.47, 0.53),
    prepPart(SHARED_GEO.box, 0.07, 0.14, 0.15, 0, 0.47, 0.53),
    prepPart(SHARED_GEO.box, 0.07, 0.14, 0.15, 0.22, 0.47, 0.53),
    // Yan balkon döşemesi & ahşap küpeştesi
    prepPart(SHARED_GEO.box, 0.16, 0.04, 0.46, 0.55, 0.51, 0),
    prepPart(SHARED_GEO.box, 0.03, 0.035, 0.46, 0.62, 0.64, 0),
    // Giriş kemer çerçevesi
    prepPart(SHARED_GEO.box, 0.28, 0.34, 0.06, 0, 0.25, 0.485),
  ];

  // 3. Pitched 4-Sided Terracotta Hip Roof + Cumba Mini Roof
  const roofBase = SHARED_GEO.pyramidRoof.index
    ? SHARED_GEO.pyramidRoof.toNonIndexed()
    : SHARED_GEO.pyramidRoof.clone();
  roofBase.rotateY(Math.PI / 4);
  normalizeBoxUVs(roofBase, false);

  const mainRoof = roofBase.clone();
  mainRoof.scale(0.86, 0.29, 0.84);
  mainRoof.translate(0, 1.135, 0);

  const cumbaRoof = roofBase.clone();
  cumbaRoof.scale(0.5, 0.11, 0.19);
  cumbaRoof.translate(0, 0.975, 0.55);

  const roofParts: THREE.BufferGeometry[] = [mainRoof, cumbaRoof];

  // 4. Ground Shopfront Striped Awning + Upper Shuttered Window Frames
  const awningParts: THREE.BufferGeometry[] = [
    // Zemin esnaf tentesi
    prepPart(SHARED_GEO.roundedBox, 0.72, 0.07, 0.22, 0, 0.39, 0.56),
    // Cumbalı üst pencere kepenk/kasaları
    prepPart(SHARED_GEO.box, 0.14, 0.19, 0.035, -0.15, 0.73, 0.65),
    prepPart(SHARED_GEO.box, 0.14, 0.19, 0.035, 0.15, 0.73, 0.65),
    // Arka pencere kepenkleri
    prepPart(SHARED_GEO.box, 0.15, 0.19, 0.035, -0.18, 0.73, -0.475),
    prepPart(SHARED_GEO.box, 0.15, 0.19, 0.035, 0.18, 0.73, -0.475),
  ];

  // 5. Soft Translucent Glazed Window Panes & Side Balcony Glass Guard
  const glassParts: THREE.BufferGeometry[] = [
    // Cumba cam panelleri
    prepPart(SHARED_GEO.box, 0.11, 0.15, 0.025, -0.15, 0.73, 0.672),
    prepPart(SHARED_GEO.box, 0.11, 0.15, 0.025, 0.15, 0.73, 0.672),
    // Zemin dükkan vitrin camları
    prepPart(SHARED_GEO.box, 0.18, 0.21, 0.025, -0.27, 0.23, 0.472),
    prepPart(SHARED_GEO.box, 0.18, 0.21, 0.025, 0.27, 0.23, 0.472),
    // Yan balkon şeffaf cam korkuluk
    prepPart(SHARED_GEO.box, 0.02, 0.09, 0.44, 0.62, 0.575, 0),
  ];

  const masonryGeo = mergeGeometries(masonryParts, false);
  const cumbaGeo = mergeGeometries(cumbaParts, false);
  const roofGeo = mergeGeometries(roofParts, false);
  const awningGeo = mergeGeometries(awningParts, false);
  const glassGeo = mergeGeometries(glassParts, false);

  for (const arr of [masonryParts, cumbaParts, roofParts, awningParts, glassParts]) {
    for (const g of arr) g.dispose();
  }
  roofBase.dispose();

  return { masonryGeo, cumbaGeo, roofGeo, awningGeo, glassGeo };
}

/**
 * Antakya merkez & yeni mahalleler için 4-7 katlı ticari/konut apartman geometrisi.
 * Tüm katmanlar arasında net boşluk bırakılarak karıncalanma (z-fighting) tamamen giderildi,
 * şeffaf cam vitrin & panoramik pencere şeritleri eklendi.
 */
export function createInstancedCityMidriseGeos(): InstancedBuildingGeos {
  const masonryParts: THREE.BufferGeometry[] = [
    // Zemin kat ticari kaide (y: 0..0.22)
    prepPart(SHARED_GEO.box, 0.98, 0.22, 0.94, 0, 0.11, 0),
    // Ana çok katlı gövde (y: 0.23..0.98 — kaide ve kornişle çakışmaz)
    prepPart(SHARED_GEO.roundedBox, 0.92, 0.75, 0.88, 0, 0.605, 0),
    // Üst kat korniş silmesi (y: 0.98..1.025)
    prepPart(SHARED_GEO.box, 1.02, 0.045, 0.97, 0, 1.0025, 0),
    // Çatı asansör/merdiven dairesi (y: 1.06..1.18)
    prepPart(SHARED_GEO.box, 0.34, 0.12, 0.32, -0.1, 1.12, -0.08),
  ];

  const cumbaParts: THREE.BufferGeometry[] = [
    // 3 kat ön balkon döşemesi
    prepPart(SHARED_GEO.box, 0.8, 0.032, 0.14, 0, 0.35, 0.51),
    prepPart(SHARED_GEO.box, 0.8, 0.032, 0.14, 0, 0.57, 0.51),
    prepPart(SHARED_GEO.box, 0.8, 0.032, 0.14, 0, 0.79, 0.51),
    // Arka cephe balkonları
    prepPart(SHARED_GEO.box, 0.68, 0.032, 0.12, 0, 0.46, -0.5),
    prepPart(SHARED_GEO.box, 0.68, 0.032, 0.12, 0, 0.74, -0.5),
    // Köşe taşıyıcı pilastr kolonlar (ana gövdenin dışında durur, çakışma yok)
    prepPart(SHARED_GEO.box, 0.075, 0.96, 0.075, -0.485, 0.485, 0.465),
    prepPart(SHARED_GEO.box, 0.075, 0.96, 0.075, 0.485, 0.485, 0.465),
    prepPart(SHARED_GEO.box, 0.075, 0.96, 0.075, -0.485, 0.485, -0.465),
    prepPart(SHARED_GEO.box, 0.075, 0.96, 0.075, 0.485, 0.485, -0.465),
    // Zemin giriş sundurma saçağı
    prepPart(SHARED_GEO.box, 0.34, 0.04, 0.18, 0, 0.235, 0.55),
  ];

  const roofBase = SHARED_GEO.pyramidRoof.index
    ? SHARED_GEO.pyramidRoof.toNonIndexed()
    : SHARED_GEO.pyramidRoof.clone();
  roofBase.rotateY(Math.PI / 4);
  normalizeBoxUVs(roofBase, false);

  const towerRoof = roofBase.clone();
  towerRoof.scale(0.32, 0.1, 0.3);
  towerRoof.translate(-0.1, 1.23, -0.08);

  // Üst teras plakası kornişin tamamen üstünde (y: 1.028..1.058)
  const mainFlatRoof = prepPart(SHARED_GEO.box, 0.86, 0.03, 0.82, 0, 1.043, 0);
  const solarTank = prepPart(SHARED_GEO.cylinder, 0.09, 0.13, 0.09, 0.22, 1.125, 0.16);
  const roofParts: THREE.BufferGeometry[] = [towerRoof, mainFlatRoof, solarTank];

  const awningParts: THREE.BufferGeometry[] = [
    // Zemin esnaf/kafe ön tentesi
    prepPart(SHARED_GEO.roundedBox, 0.84, 0.065, 0.21, 0, 0.215, 0.57),
    // Yan dükkan tentesi
    prepPart(SHARED_GEO.roundedBox, 0.18, 0.06, 0.6, 0.55, 0.215, 0),
  ];

  // 5. Soft Translucent Panoramic Windows & Glass Balcony Railings
  const glassParts: THREE.BufferGeometry[] = [
    // Ön şeffaf balkon cam korkulukları
    prepPart(SHARED_GEO.box, 0.78, 0.065, 0.022, 0, 0.4, 0.57),
    prepPart(SHARED_GEO.box, 0.78, 0.065, 0.022, 0, 0.62, 0.57),
    prepPart(SHARED_GEO.box, 0.78, 0.065, 0.022, 0, 0.84, 0.57),
    // Ön & arka cephe ışıklı pencere şeritleri
    prepPart(SHARED_GEO.box, 0.74, 0.085, 0.02, 0, 0.44, 0.455),
    prepPart(SHARED_GEO.box, 0.74, 0.085, 0.02, 0, 0.66, 0.455),
    prepPart(SHARED_GEO.box, 0.74, 0.085, 0.02, 0, 0.88, 0.455),
    prepPart(SHARED_GEO.box, 0.72, 0.085, 0.02, 0, 0.54, -0.455),
    prepPart(SHARED_GEO.box, 0.72, 0.085, 0.02, 0, 0.82, -0.455),
    // Zemin kat ışıklı mağaza vitrin camları
    prepPart(SHARED_GEO.box, 0.72, 0.12, 0.022, 0, 0.115, 0.485),
    prepPart(SHARED_GEO.box, 0.022, 0.12, 0.56, 0.505, 0.115, 0),
  ];

  const masonryGeo = mergeGeometries(masonryParts, false);
  const cumbaGeo = mergeGeometries(cumbaParts, false);
  const roofGeo = mergeGeometries(roofParts, false);
  const awningGeo = mergeGeometries(awningParts, false);
  const glassGeo = mergeGeometries(glassParts, false);

  for (const arr of [masonryParts, cumbaParts, roofParts, awningParts, glassParts]) {
    for (const g of arr) g.dispose();
  }
  roofBase.dispose();

  return { masonryGeo, cumbaGeo, roofGeo, awningGeo, glassGeo };
}

function createCartoonSedanBodyGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.05, 0.26);
  shape.lineTo(2.05, 0.26);
  shape.quadraticCurveTo(2.18, 0.3, 2.16, 0.68);
  shape.lineTo(1.22, 0.88);
  shape.quadraticCurveTo(0.84, 1.44, 0.42, 1.48);
  shape.lineTo(-0.56, 1.48);
  shape.quadraticCurveTo(-1.02, 1.42, -1.36, 0.92);
  shape.lineTo(-2.08, 0.84);
  shape.quadraticCurveTo(-2.16, 0.6, -2.05, 0.26);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.68,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.09,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, true);
  return geo;
}

function createCartoonPickupBodyGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.15, 0.3);
  shape.lineTo(2.15, 0.3);
  shape.lineTo(2.15, 0.88);
  shape.lineTo(1.25, 0.98);
  shape.lineTo(0.88, 1.62);
  shape.lineTo(-0.18, 1.62);
  shape.lineTo(-0.22, 0.92);
  shape.lineTo(-2.12, 0.92);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, true);
  return geo;
}

let cachedSedanBodyGeo: THREE.ExtrudeGeometry | null = null;
let cachedPickupBodyGeo: THREE.ExtrudeGeometry | null = null;

function addVehicleWheel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
): THREE.Object3D {
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(x, y, z);

  const tireMat = makeToonMat(0x18181b);
  const rimMat = makeMat(0x94a3b8, 0.28, 0.72);
  const capMat = makeMat(0x475569, 0.35, 0.65);

  const tire = new THREE.Mesh(SHARED_GEO.cylinder, tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.scale.set(radius, 0.24, radius);
  wheelPivot.add(tire);

  const rim = new THREE.Mesh(SHARED_GEO.cylinder, rimMat);
  rim.rotation.z = Math.PI / 2;
  rim.scale.set(radius * 0.58, 0.255, radius * 0.58);
  wheelPivot.add(rim);

  const hub = new THREE.Mesh(SHARED_GEO.cylinder, capMat);
  hub.rotation.z = Math.PI / 2;
  hub.scale.set(radius * 0.22, 0.27, radius * 0.22);
  wheelPivot.add(hub);

  parent.add(wheelPivot);
  return wheelPivot;
}

/**
 * Antakya açık dünyası için çizgi film tarzı hareketli araç modelleri:
 * - Sarı Hatay Taksisi (`taxi`)
 * - Sivil Çizgi Film Otomobil (`sedan`)
 * - Çarşı Esnaf Kamyoneti (`pickup`)
 */
export function buildCartoonCityVehicle(
  kind: 'taxi' | 'sedan' | 'suv' | 'pickup',
  textures: ProceduralTexturePack,
  paintHex = 0x2563eb,
): AnimatedVehicleRig {
  const group = new THREE.Group();
  const bodySlot = new THREE.Group();
  group.add(bodySlot);
  const wheels: THREE.Object3D[] = [];

  if (!cachedSedanBodyGeo) cachedSedanBodyGeo = createCartoonSedanBodyGeo();
  if (!cachedPickupBodyGeo) cachedPickupBodyGeo = createCartoonPickupBodyGeo();

  const effectiveColor = kind === 'taxi' ? 0xf59e0b : paintHex;
  const bodyMat = makeToonMat(effectiveColor);
  const trimMat = makeToonMat(0x1f2937);
  const glassMat = makeMat(0x1e293b, 0.16, 0.45);
  const headlightMat = makeMat(0xfef08a, 0.2, 0.1, {
    emissive: 0xfde047,
    emissiveIntensity: 0.8,
  });
  const taillightMat = makeMat(0xef4444, 0.25, 0.1, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.72,
  });
  const plateMat = getTexMat(
    textures,
    'vehicle_plate',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.dolmusPlateTex,
        color: 0xffffff,
        roughness: 0.5,
      }),
  );

  // Yumuşak yer gölgesi
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(SHARED_GEO.plane, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(2.5, 4.9, 1);
  shadow.position.set(0, 0.03, 0);
  group.add(shadow);

  if (kind === 'pickup') {
    const hull = new THREE.Mesh(cachedPickupBodyGeo, bodyMat);
    hull.position.set(0, 0.96, 0);
    bodySlot.add(hull);

    // Arka kasada renkli Antakya zeytin/biber sandıkları
    const crateA = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0x15803d));
    crateA.scale.set(0.68, 0.44, 0.75);
    crateA.position.set(-0.36, 1.12, -1.15);
    bodySlot.add(crateA);

    const crateB = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0xc2410c));
    crateB.scale.set(0.68, 0.44, 0.75);
    crateB.position.set(0.38, 1.12, -1.35);
    bodySlot.add(crateB);

    const windshield = new THREE.Mesh(SHARED_GEO.roundedBox, glassMat);
    windshield.scale.set(1.48, 0.48, 0.08);
    windshield.position.set(0, 1.32, 0.96);
    windshield.rotation.x = -0.34;
    bodySlot.add(windshield);
  } else {
    const hull = new THREE.Mesh(cachedSedanBodyGeo, bodyMat);
    hull.position.set(0, 0.88, 0);
    bodySlot.add(hull);

    // Ön & arka cam + yan cam şeridi
    const fGlass = new THREE.Mesh(SHARED_GEO.roundedBox, glassMat);
    fGlass.scale.set(1.46, 0.46, 0.1);
    fGlass.position.set(0, 1.24, 0.88);
    fGlass.rotation.x = -0.52;
    bodySlot.add(fGlass);

    const rGlass = new THREE.Mesh(SHARED_GEO.roundedBox, glassMat);
    rGlass.scale.set(1.42, 0.42, 0.1);
    rGlass.position.set(0, 1.22, -0.98);
    rGlass.rotation.x = 0.48;
    bodySlot.add(rGlass);

    const sideGlass = new THREE.Mesh(SHARED_GEO.roundedBox, glassMat);
    sideGlass.scale.set(1.78, 0.36, 1.28);
    sideGlass.position.set(0, 1.22, -0.05);
    bodySlot.add(sideGlass);
  }

  // Ön / arka tampon & plakalar (+Z yönü aracın önüdür)
  for (const bz of [2.15, -2.14]) {
    const bumper = new THREE.Mesh(SHARED_GEO.roundedBox, trimMat);
    bumper.scale.set(1.86, 0.22, 0.18);
    bumper.position.set(0, 0.36, bz);
    bodySlot.add(bumper);

    const plate = new THREE.Mesh(SHARED_GEO.plane, plateMat);
    plate.scale.set(0.54, 0.14, 1);
    plate.position.set(0, 0.38, bz + (bz > 0 ? 0.1 : -0.1));
    if (bz < 0) plate.rotation.y = Math.PI;
    bodySlot.add(plate);
  }

  // Farlar & arka stoplar
  for (const lx of [-0.66, 0.66]) {
    const headL = new THREE.Mesh(SHARED_GEO.roundedBox, headlightMat);
    headL.scale.set(0.28, 0.16, 0.08);
    headL.position.set(lx, 0.64, 2.16);
    bodySlot.add(headL);

    const tailL = new THREE.Mesh(SHARED_GEO.roundedBox, taillightMat);
    tailL.scale.set(0.28, 0.15, 0.08);
    tailL.position.set(lx, 0.66, -2.14);
    bodySlot.add(tailL);
  }

  if (kind === 'taxi') {
    const stripeMat = getToonTexMat(
      textures,
      'taxi_stripe',
      () =>
        new THREE.MeshToonMaterial({
          map: textures.taxiStripeTex,
          color: 0xffffff,
        }),
    );
    for (const sx of [-0.94, 0.94]) {
      const band = new THREE.Mesh(SHARED_GEO.plane, stripeMat);
      band.scale.set(2.4, 0.16, 1);
      band.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      band.position.set(sx, 0.72, -0.02);
      bodySlot.add(band);
    }

    const signMat = getTexMat(
      textures,
      'taxi_roof_sign',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.taxiSignTex,
          color: 0xffffff,
          emissive: 0xfacc15,
          emissiveMap: textures.taxiSignTex,
          emissiveIntensity: 0.48,
          roughness: 0.35,
        }),
    );
    const roofBeacon = new THREE.Mesh(SHARED_GEO.roundedBox, signMat);
    roofBeacon.scale.set(0.72, 0.24, 0.3);
    roofBeacon.position.set(0, 1.62, 0.08);
    bodySlot.add(roofBeacon);
  }

  for (const wx of [-0.88, 0.88]) {
    for (const wz of [1.28, -1.28]) {
      wheels.push(addVehicleWheel(bodySlot, wx, 0.34, wz, 0.34));
    }
  }

  enableShadows(group, true, true);
  return { group, wheels, bodySlot, kind, paintHex: effectiveColor };
}

/**
 * Açık kaynak Kenney 3D araç (.glb) meshlerini Antakya/Hatay metalik boya haritası,
 * 31 HTY 01 plaka, döner tekerlekler ve taksi/pikap ekipmanlarıyla giydirir.
 */
export function buildCityVehicleWithGlb(
  kind: 'taxi' | 'sedan' | 'suv' | 'pickup',
  glbClone: THREE.Group,
  textures: ProceduralTexturePack,
  paintHex = 0x2563eb,
): { bodyGroup: THREE.Group; wheels: THREE.Object3D[] } {
  const bodyGroup = new THREE.Group();
  glbClone.scale.set(1.42, 1.48, 1.56);
  glbClone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(glbClone);
  const rawCenter = rawBox.getCenter(new THREE.Vector3());
  glbClone.position.set(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
  glbClone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(glbClone);

  const colormap =
    kind === 'taxi'
      ? textures.taxiColormapTex
      : kind === 'pickup'
        ? textures.getVehicleColormapTex('c3r1', paintHex)
        : kind === 'suv'
          ? textures.getVehicleColormapTex('c4r1', paintHex)
          : textures.getVehicleColormapTex('c6r1', paintHex);

  const wheels: THREE.Object3D[] = [];
  glbClone.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (child.name.toLowerCase().includes('wheel')) {
      wheels.push(child);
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
      std.roughness = 0.48;
      std.metalness = 0.18;
      std.envMapIntensity = 0.42;
      std.needsUpdate = true;
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });
  bodyGroup.add(glbClone);

  const plateMat = getTexMat(
    textures,
    'vehicle_plate_glb',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.dolmusPlateTex,
        color: 0xffffff,
        roughness: 0.6,
        metalness: 0.08,
      }),
  );
  const frontPlate = new THREE.Mesh(SHARED_GEO.plane, plateMat);
  frontPlate.scale.set(0.56, 0.15, 1);
  frontPlate.position.set(0, 0.44, box.max.z + 0.018);
  bodyGroup.add(frontPlate);

  const rearPlate = new THREE.Mesh(SHARED_GEO.plane, plateMat);
  rearPlate.scale.set(0.56, 0.15, 1);
  rearPlate.rotation.y = Math.PI;
  rearPlate.position.set(0, 0.44, box.min.z - 0.018);
  bodyGroup.add(rearPlate);

  if (kind === 'taxi') {
    const stripeMat = getTexMat(
      textures,
      'taxi_stripe_pbr',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.taxiStripeTex,
          color: 0xffffff,
          roughness: 0.45,
          metalness: 0.14,
        }),
    );
    for (const dir of [-1, 1]) {
      const band = new THREE.Mesh(SHARED_GEO.plane, stripeMat);
      band.scale.set(1.85, 0.16, 1);
      band.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      band.position.set(dir * (box.max.x + 0.014), 0.72, -0.05);
      bodyGroup.add(band);
    }

    const signMat = getTexMat(
      textures,
      'taxi_roof_sign',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.taxiSignTex,
          color: 0xffffff,
          emissive: 0xfacc15,
          emissiveMap: textures.taxiSignTex,
          emissiveIntensity: 0.42,
          roughness: 0.38,
        }),
    );
    const roofBeacon = new THREE.Mesh(SHARED_GEO.roundedBox, signMat);
    roofBeacon.scale.set(0.68, 0.24, 0.28);
    roofBeacon.position.set(0, box.max.y - 0.06, 0.05);
    bodyGroup.add(roofBeacon);
  }

  if (kind === 'pickup') {
    const crateA = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0x15803d));
    crateA.scale.set(0.6, 0.36, 0.62);
    crateA.position.set(-0.34, 0.96, box.min.z + 0.96);
    bodyGroup.add(crateA);

    const crateB = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0xc2410c));
    crateB.scale.set(0.6, 0.36, 0.62);
    crateB.position.set(0.34, 0.96, box.min.z + 0.88);
    bodyGroup.add(crateB);
  }

  enableShadows(bodyGroup, true, true);
  return { bodyGroup, wheels };
}

/**
 * 34m genişliğindeki Asi Nehri üzerinde kemerli taş ayaklı tam boy köprü
 */
export function buildFullAsiArchBridge(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = getToonTexMat(
    textures,
    'bridge_toon_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        normalMap: textures.stoneWallNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        color: 0xf0d6b3,
      }),
  );
  const darkTrimMat = makeToonMat(0x9b8262);
  const deckRoadMat = getTexMat(
    textures,
    'bridge_asphalt_deck',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.boulevardAsphaltTex,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.02,
      }),
  );
  const walkMat = getToonTexMat(
    textures,
    'bridge_sidewalk',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.sidewalkTex,
        color: 0xe6d6bc,
      }),
  );
  const lampGlowMat = makeMat(0xfef08a, 0.15, 0.1, {
    emissive: 0xfbbf24,
    emissiveIntensity: 1.0,
  });

  // Ana köprü döşeme gövdesi (44m boy x 15m en)
  const masonryDeck = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
  masonryDeck.scale.set(46, 0.85, 15.2);
  masonryDeck.position.set(0, 0.42, 0);
  group.add(masonryDeck);

  // Asfalt yol yüzeyi (Doğu-Batı X ekseninde akıcı şerit çizgileriyle)
  const deckGeo = new THREE.PlaneGeometry(10.6, 46.2);
  deckGeo.rotateX(-Math.PI / 2);
  deckGeo.rotateY(Math.PI / 2);
  const deckUv = deckGeo.attributes.uv;
  const deckTileV = 46.2 / (18 * 12);
  for (let i = 0; i < deckUv.count; i++) {
    deckUv.setXY(i, deckUv.getX(i), deckUv.getY(i) * deckTileV);
  }
  deckUv.needsUpdate = true;
  const roadTop = new THREE.Mesh(deckGeo, deckRoadMat);
  roadTop.position.set(0, 0.86, 0);
  roadTop.receiveShadow = true;
  group.add(roadTop);

  // Her iki köprü ucuna bulvara yumuşak geçiş rampası
  for (const dir of [-1, 1]) {
    const rampGeo = new THREE.PlaneGeometry(10.6, 5.4);
    rampGeo.rotateX(-Math.PI / 2);
    rampGeo.rotateY(Math.PI / 2);
    const rampUv = rampGeo.attributes.uv;
    for (let i = 0; i < rampUv.count; i++) {
      rampUv.setXY(i, rampUv.getX(i), rampUv.getY(i) * (5.4 / (18 * 12)));
    }
    rampUv.needsUpdate = true;
    const ramp = new THREE.Mesh(rampGeo, deckRoadMat);
    ramp.position.set(dir * 25.7, 0.605, 0);
    ramp.rotation.z = dir < 0 ? 0.094 : -0.094;
    ramp.receiveShadow = true;
    group.add(ramp);
  }

  // Sağ & sol kaldırım + korkuluk taş duvarı
  for (const sz of [-6.4, 6.4]) {
    const walk = new THREE.Mesh(SHARED_GEO.box, walkMat);
    walk.scale.set(46.2, 0.18, 2.2);
    walk.position.set(0, 0.9, sz);
    group.add(walk);

    const parapet = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
    parapet.scale.set(46, 0.92, 0.62);
    parapet.position.set(0, 1.36, sz + Math.sign(sz) * 0.92);
    group.add(parapet);

    const cap = new THREE.Mesh(SHARED_GEO.box, darkTrimMat);
    cap.scale.set(46.2, 0.14, 0.78);
    cap.position.set(0, 1.84, sz + Math.sign(sz) * 0.92);
    group.add(cap);
  }

  // Nehir içi taş köprü ayakları + kemer takozları + köprü fenerleri
  for (const px of [-17, -6, 6, 17]) {
    const pier = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
    pier.scale.set(2.8, 2.2, 16.4);
    pier.position.set(px, -0.5, 0);
    group.add(pier);

    for (const lz of [-7.32, 7.32]) {
      const pillar = new THREE.Mesh(SHARED_GEO.box, darkTrimMat);
      pillar.scale.set(1.1, 1.45, 1.0);
      pillar.position.set(px, 1.55, lz);
      group.add(pillar);

      const post = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x1e293b));
      post.scale.set(0.08, 1.75, 0.08);
      post.position.set(px, 3.05, lz);
      group.add(post);

      const lantern = new THREE.Mesh(SHARED_GEO.sphere, lampGlowMat);
      lantern.scale.setScalar(0.24);
      lantern.position.set(px, 3.95, lz);
      group.add(lantern);
    }
  }

  // Yan taş kemer süslemeleri
  for (const ax of [-11.5, 0, 11.5]) {
    for (const sz of [-7.55, 7.55]) {
      const archRing = new THREE.Mesh(SHARED_GEO.torus, darkTrimMat);
      archRing.scale.set(5.4, 2.4, 0.7);
      archRing.position.set(ax, -0.35, sz);
      group.add(archRing);
    }
  }

  enableShadows(group, false, true);
  return group;
}

/**
 * Antakya taş meydan çeşmesi
 */
export function buildAntakyaStoneFountain(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = getToonTexMat(
    textures,
    'fountain_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xfff3dc,
      }),
  );
  const waterMat = makeMat(0x38bdf8, 0.12, 0.35, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
  });
  const brassMat = makeMat(0xf59e0b, 0.28, 0.75);

  const basin = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  basin.scale.set(2.3, 0.75, 2.3);
  basin.position.set(0, 0.38, 0);
  group.add(basin);

  const pool = new THREE.Mesh(SHARED_GEO.cylinder, waterMat);
  pool.scale.set(2.02, 0.08, 2.02);
  pool.position.set(0, 0.74, 0);
  group.add(pool);

  const column = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  column.scale.set(0.45, 2.2, 0.45);
  column.position.set(0, 1.4, 0);
  group.add(column);

  const upperBowl = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  upperBowl.scale.set(1.05, 0.28, 1.05);
  upperBowl.position.set(0, 1.75, 0);
  group.add(upperBowl);

  const finial = new THREE.Mesh(SHARED_GEO.sphere, brassMat);
  finial.scale.setScalar(0.24);
  finial.position.set(0, 2.6, 0);
  group.add(finial);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const spout = new THREE.Mesh(SHARED_GEO.cylinder, brassMat);
    spout.rotation.z = Math.PI / 2;
    spout.scale.set(0.05, 0.32, 0.05);
    spout.position.set(Math.cos(a) * 0.42, 1.32, Math.sin(a) * 0.42);
    spout.rotation.y = -a;
    group.add(spout);
  }

  enableShadows(group, false, true);
  return group;
}

/**
 * Uzun Çarşı Künefe & Baharat Sokak Arabası
 */
export function buildKunefeSpiceCart(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const woodMat = getToonTexMat(
    textures,
    'cart_wood',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.woodTimberTex,
        color: 0xa16207,
      }),
  );
  const awningMat = getToonTexMat(
    textures,
    'cart_awning',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.stripedAwningTex,
        color: 0xffffff,
      }),
  );
  const kunefeMat = getToonTexMat(
    textures,
    'cart_kunefe',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.kunefeTex,
        color: 0xffffff,
      }),
  );
  const copperMat = makeMat(0xd97706, 0.28, 0.72);
  const wheelMat = makeToonMat(0x451a03);

  const counter = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
  counter.scale.set(2.4, 0.96, 1.25);
  counter.position.set(0, 0.76, 0);
  group.add(counter);

  const tray = new THREE.Mesh(SHARED_GEO.cylinder, copperMat);
  tray.scale.set(0.55, 0.1, 0.55);
  tray.position.set(-0.45, 1.28, 0);
  group.add(tray);

  const kunefe = new THREE.Mesh(SHARED_GEO.cylinder, kunefeMat);
  kunefe.scale.set(0.46, 0.08, 0.46);
  kunefe.position.set(-0.45, 1.34, 0);
  group.add(kunefe);

  // Baharat kaseleri (pul biber, sumak, kekik)
  for (const [bx, col] of [
    [0.25, 0xdc2626],
    [0.62, 0x7f1d1d],
    [0.95, 0x15803d],
  ] as Array<[number, number]>) {
    const bowl = new THREE.Mesh(SHARED_GEO.hemiSphere, copperMat);
    bowl.rotation.x = Math.PI;
    bowl.scale.set(0.18, 0.12, 0.18);
    bowl.position.set(bx, 1.34, 0.18);
    group.add(bowl);

    const spice = new THREE.Mesh(SHARED_GEO.cone, makeToonMat(col));
    spice.scale.set(0.15, 0.16, 0.15);
    spice.position.set(bx, 1.37, 0.18);
    group.add(spice);
  }

  for (const px of [-1.08, 1.08]) {
    for (const pz of [-0.52, 0.52]) {
      const pole = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
      pole.scale.set(0.045, 1.4, 0.045);
      pole.position.set(px, 1.9, pz);
      group.add(pole);
    }
    const wheel = new THREE.Mesh(SHARED_GEO.cylinder, wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.scale.set(0.32, 0.1, 0.32);
    wheel.position.set(px * 0.72, 0.32, 0.65);
    group.add(wheel);
  }

  const roof = new THREE.Mesh(SHARED_GEO.roundedBox, awningMat);
  roof.scale.set(2.7, 0.14, 1.65);
  roof.position.set(0, 2.6, 0);
  roof.rotation.x = 0.08;
  group.add(roof);

  enableShadows(group, false, true);
  return group;
}

/**
 * Harbiye Şelalesi kaya & akan su kümesi
 */
export function buildHarbiyeWaterfall(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const rockMat = getToonTexMat(
    textures,
    'harbiye_rock',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xa89f91,
      }),
  );
  const mossMat = makeToonMat(0x3f7a38);
  const waterMat = makeMat(0x38bdf8, 0.1, 0.25, {
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const foamMat = makeMat(0xbae6fd, 0.25, 0.05, {
    transparent: true,
    opacity: 0.82,
  });

  // Kaya basamakları
  const tiers: Array<[number, number, number, number, number, number]> = [
    [0, 1.8, -1.6, 8.2, 3.6, 4.2],
    [-1.2, 3.8, -2.5, 6.2, 2.8, 3.2],
    [1.6, 3.1, -2.1, 4.8, 2.4, 2.8],
  ];
  for (const [x, y, z, sx, sy, sz] of tiers) {
    const rock = new THREE.Mesh(SHARED_GEO.icosahedron, rockMat);
    rock.scale.set(sx * 0.55, sy * 0.55, sz * 0.55);
    rock.position.set(x, y, z);
    group.add(rock);

    const moss = new THREE.Mesh(SHARED_GEO.hemiSphere, mossMat);
    moss.scale.set(sx * 0.42, 0.45, sz * 0.42);
    moss.position.set(x, y + sy * 0.38, z);
    group.add(moss);
  }

  // Şelale su perdeleri
  for (const [fx, fw, fh, fz] of [
    [-0.9, 1.8, 4.5, -0.7],
    [1.3, 1.3, 3.4, -0.6],
  ]) {
    const cascade = new THREE.Mesh(SHARED_GEO.roundedBox, waterMat);
    cascade.scale.set(fw, fh, 0.4);
    cascade.position.set(fx, fh * 0.5, fz);
    cascade.rotation.x = 0.22;
    group.add(cascade);
  }

  // Alt havuz & köpük halkası
  const pool = new THREE.Mesh(SHARED_GEO.cylinder, waterMat);
  pool.scale.set(5.4, 0.14, 4.2);
  pool.position.set(0, 0.08, 1.1);
  group.add(pool);

  const foam = new THREE.Mesh(SHARED_GEO.torus, foamMat);
  foam.rotation.x = Math.PI / 2;
  foam.scale.set(2.2, 1.6, 0.45);
  foam.position.set(0.1, 0.16, 0.35);
  group.add(foam);

  enableShadows(group, false, true);
  return group;
}

/**
 * Antakya kordon & meydan bankı
 */
export function buildParkBench(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const woodMat = getToonTexMat(
    textures,
    'bench_wood',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.woodTimberTex,
        color: 0x92400e,
      }),
  );
  const ironMat = makeToonMat(0x1e293b);

  const seat = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
  seat.scale.set(2.1, 0.1, 0.62);
  seat.position.set(0, 0.48, 0);
  group.add(seat);

  const back = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
  back.scale.set(2.1, 0.46, 0.09);
  back.position.set(0, 0.78, -0.27);
  back.rotation.x = -0.14;
  group.add(back);

  for (const lx of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(SHARED_GEO.box, ironMat);
    leg.scale.set(0.09, 0.48, 0.56);
    leg.position.set(lx, 0.24, 0);
    group.add(leg);
  }

  enableShadows(group, false, true);
  return group;
}

export interface LocalRectCollider {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

/**
 * Etrafı tamamen açık, taş kemer ve basamakların içinden sürekli berrak su akan
 * Antakya Taş Su Kaynağı Meydanı.
 */
export function buildStoneWaterSpringPlaza(textures: ProceduralTexturePack): {
  group: THREE.Group;
  waterScrolls: THREE.Mesh[];
  localColliders: LocalRectCollider[];
} {
  const group = new THREE.Group();
  const waterScrolls: THREE.Mesh[] = [];

  const stoneMat = getToonTexMat(
    textures,
    'spring_limestone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        normalMap: textures.stoneWallNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        color: 0xf7ebd2,
      }),
  );
  const darkStoneMat = getToonTexMat(
    textures,
    'spring_dark_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xc2ab89,
      }),
  );
  const mossMat = makeToonMat(0x4d8b31);
  const brassMat = makeMat(0xd97706, 0.25, 0.78);
  const waterMat = makeMat(0x38bdf8, 0.1, 0.3, {
    emissive: 0x0284c7,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.9,
  });
  const scrollWaterTex = textures.seaWaterTex.clone();
  scrollWaterTex.needsUpdate = true;
  const streamSheetMat = makeMat(0x7dd3fc, 0.12, 0.2, {
    map: scrollWaterTex,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.92,
  });
  const foamMat = makeMat(0xe0f2fe, 0.22, 0.05, {
    emissive: 0xbae6fd,
    emissiveIntensity: 0.32,
    transparent: true,
    opacity: 0.85,
  });

  // Açık taş meydan zemini (engelsiz geniş yürüme halkası)
  const plazaSlab = new THREE.Mesh(
    SHARED_GEO.octaCylinder,
    getTexMat(
      textures,
      'spring_plaza_tile',
      () =>
        new THREE.MeshStandardMaterial({
          map: textures.sidewalkTex,
          color: 0xf3e5ce,
          roughness: 0.78,
        }),
    ),
  );
  plazaSlab.scale.set(11.5, 0.09, 11.5);
  plazaSlab.position.set(0, 0.045, 0);
  group.add(plazaSlab);

  // Alt sekizgen taş havuz çanağı
  const basinOuter = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  basinOuter.scale.set(4.1, 0.72, 4.1);
  basinOuter.position.set(0, 0.4, 0.4);
  group.add(basinOuter);

  const basinRim = new THREE.Mesh(SHARED_GEO.torus, darkStoneMat);
  basinRim.rotation.x = Math.PI / 2;
  basinRim.scale.set(3.85, 3.85, 0.42);
  basinRim.position.set(0, 0.78, 0.4);
  group.add(basinRim);

  const poolWater = new THREE.Mesh(SHARED_GEO.cylinder, streamSheetMat);
  poolWater.scale.set(3.65, 0.1, 3.65);
  poolWater.position.set(0, 0.74, 0.4);
  group.add(poolWater);
  waterScrolls.push(poolWater);

  // Kuzey tarafta taşların içinden oyulmuş su kaynağı kemeri ve kaya basamakları
  const backWall = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
  backWall.scale.set(4.6, 3.6, 1.35);
  backWall.position.set(0, 1.8, -2.35);
  group.add(backWall);

  const sideLeft = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
  sideLeft.scale.set(1.15, 3.2, 2.2);
  sideLeft.position.set(-1.95, 1.6, -1.35);
  group.add(sideLeft);

  const sideRight = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
  sideRight.scale.set(1.15, 3.2, 2.2);
  sideRight.position.set(1.95, 1.6, -1.35);
  group.add(sideRight);

  const archCrown = new THREE.Mesh(SHARED_GEO.torus, darkStoneMat);
  archCrown.scale.set(1.65, 1.35, 0.55);
  archCrown.position.set(0, 2.65, -1.52);
  group.add(archCrown);

  // Oyuk taş içindeki karanlık su haznesi & pirinç lüleler
  const recessWater = new THREE.Mesh(SHARED_GEO.roundedBox, waterMat);
  recessWater.scale.set(2.4, 0.24, 1.45);
  recessWater.position.set(0, 1.85, -1.32);
  group.add(recessWater);

  for (const sx of [-0.75, 0, 0.75]) {
    const spout = new THREE.Mesh(SHARED_GEO.cylinder, brassMat);
    spout.rotation.x = Math.PI / 2;
    spout.scale.set(0.08, 0.52, 0.08);
    spout.position.set(sx, 2.02, -1.52);
    group.add(spout);

    const pour = new THREE.Mesh(SHARED_GEO.roundedBox, streamSheetMat);
    pour.scale.set(0.32, 1.15, 0.2);
    pour.position.set(sx, 1.38, -1.12);
    pour.rotation.x = 0.24;
    group.add(pour);
    waterScrolls.push(pour);
  }

  // Taş basamaklardan havuza dökülen geniş akan su şelalesi
  const mainCascade = new THREE.Mesh(SHARED_GEO.roundedBox, streamSheetMat);
  mainCascade.scale.set(2.1, 1.12, 0.28);
  mainCascade.position.set(0, 1.3, -0.75);
  mainCascade.rotation.x = 0.34;
  group.add(mainCascade);
  waterScrolls.push(mainCascade);

  const splashFoam = new THREE.Mesh(SHARED_GEO.torus, foamMat);
  splashFoam.rotation.x = Math.PI / 2;
  splashFoam.scale.set(1.4, 0.9, 0.32);
  splashFoam.position.set(0, 0.82, -0.25);
  group.add(splashFoam);
  waterScrolls.push(splashFoam);

  // Kaya & yosun doğal su kaynağı dokunuşları
  for (const [rx, ry, rz, s] of [
    [-2.4, 0.85, -0.3, 0.72],
    [2.4, 0.85, -0.3, 0.68],
    [-1.4, 3.65, -2.35, 0.65],
    [1.4, 3.65, -2.35, 0.65],
  ]) {
    const rock = new THREE.Mesh(SHARED_GEO.icosahedron, darkStoneMat);
    rock.scale.setScalar(s);
    rock.position.set(rx, ry, rz);
    group.add(rock);

    const moss = new THREE.Mesh(SHARED_GEO.hemiSphere, mossMat);
    moss.scale.set(s * 0.82, s * 0.38, s * 0.82);
    moss.position.set(rx, ry + s * 0.42, rz);
    group.add(moss);
  }

  // Kaynak tabelası + çevrede geniş aralıklı dinlenme taş bankları
  const signTex = textures.makeSignTex(
    'TAŞ SU KAYNAĞI',
    'ANTAKYA ŞİFALI AKAR SU MEYDANI',
    '#0f4c81',
    '#7dd3fc',
  );
  const plaque = new THREE.Mesh(
    SHARED_GEO.plane,
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
  );
  plaque.scale.set(2.9, 0.88, 1);
  plaque.position.set(0, 3.25, -1.64);
  group.add(plaque);

  for (const angle of [-Math.PI * 0.65, Math.PI * 0.65, -Math.PI * 0.25, Math.PI * 0.25]) {
    const bench = buildParkBench(textures);
    const dist = 7.4;
    bench.position.set(Math.sin(angle) * dist, 0.08, Math.cos(angle) * dist + 0.3);
    bench.rotation.y = angle + Math.PI;
    group.add(bench);
  }

  enableShadows(group, false, true);
  return {
    group,
    waterScrolls,
    localColliders: [
      { cx: 0, cz: 0.2, hw: 4.1, hd: 4.1 },
      { cx: 0, cz: -2.0, hw: 2.7, hd: 1.4 },
    ],
  };
}

/**
 * Harbiye Şelalesi ve sürekli akan dere kenarında
 * açık hava "HARBİYE DÜRÜMCÜSÜ · YEME ALANI" pavyonu + masalar + 3D GLB usta ve müşteriler.
 */
export function buildHarbiyeDurumDiningArea(textures: ProceduralTexturePack): {
  group: THREE.Group;
  waterScrolls: THREE.Mesh[];
  localColliders: LocalRectCollider[];
} {
  const group = new THREE.Group();
  const waterScrolls: THREE.Mesh[] = [];
  const localColliders: LocalRectCollider[] = [];

  const stoneMat = getToonTexMat(
    textures,
    'harbiye_durum_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xf4e4cb,
      }),
  );
  const woodMat = getToonTexMat(
    textures,
    'harbiye_durum_wood',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.woodTimberTex,
        color: 0x92400e,
      }),
  );
  const roofMat = getToonTexMat(
    textures,
    'harbiye_durum_roof',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.roofTileTex,
        color: 0xfff7ed,
      }),
  );
  const deckMat = getTexMat(
    textures,
    'harbiye_terrace_deck',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.woodTimberTex,
        color: 0xd6b07a,
        roughness: 0.72,
      }),
  );
  const harbiyeStreamTex = textures.seaWaterTex.clone();
  harbiyeStreamTex.needsUpdate = true;
  const streamMat = makeMat(0x2dd4bf, 0.08, 0.25, {
    map: harbiyeStreamTex,
    emissive: 0x0284c7,
    emissiveIntensity: 0.44,
    transparent: true,
    opacity: 0.9,
  });
  const emberMat = makeMat(0xf97316, 0.25, 0.1, {
    emissive: 0xea580c,
    emissiveIntensity: 2.0,
  });

  // 1. Ahşap ve taş teras yemek alanı zemini (dere kenarında rahat yürüyüş ve oturma platformu)
  const terrace = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
  terrace.scale.set(17.5, 0.24, 22.0);
  terrace.position.set(1.5, 0.12, 0);
  group.add(terrace);

  // 2. Terasın hemen batı kıyısı boyunca uzanan SÜREKLİ AKAN HARBİYE DERESİ (x = -9.6)
  const streamBed = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x475569));
  streamBed.scale.set(5.4, 0.14, 34.0);
  streamBed.position.set(-9.6, 0.02, -1.0);
  group.add(streamBed);

  const streamWater = new THREE.Mesh(SHARED_GEO.roundedBox, streamMat);
  streamWater.scale.set(4.5, 0.16, 33.6);
  streamWater.position.set(-9.6, 0.14, -1.0);
  group.add(streamWater);
  waterScrolls.push(streamWater);

  // Dere kenarı doğal kayalar ve küçük şelale basamağı (sürekli akan su düşüşü)
  for (let i = 0; i < 8; i++) {
    const rz = -15 + i * 4.2;
    const bankRock = new THREE.Mesh(SHARED_GEO.icosahedron, stoneMat);
    bankRock.scale.set(0.85, 0.55, 0.9);
    bankRock.position.set(-12.2, 0.32, rz);
    group.add(bankRock);

    if (i % 2 === 0) {
      const innerEdge = new THREE.Mesh(SHARED_GEO.icosahedron, stoneMat);
      innerEdge.scale.set(0.65, 0.38, 0.72);
      innerEdge.position.set(-7.1, 0.24, rz + 1.2);
      group.add(innerEdge);
    }
  }
  const weirStep = new THREE.Mesh(SHARED_GEO.roundedBox, streamMat);
  weirStep.scale.set(4.4, 0.68, 0.85);
  weirStep.position.set(-9.6, 0.42, -9.5);
  weirStep.rotation.x = 0.42;
  group.add(weirStep);
  waterScrolls.push(weirStep);

  // Terasın dere kenarı ahşap korkuluğu (aralıklı geçiş boşluğu ile)
  for (const rz of [-7.0, 5.2]) {
    const rail = new THREE.Mesh(SHARED_GEO.box, woodMat);
    rail.scale.set(0.14, 0.82, 7.6);
    rail.position.set(-6.9, 0.62, rz);
    group.add(rail);
  }

  // 3. HARBİYE DÜRÜMCÜSÜ Ana Tezgah & Közde Mangal Ocağı (z = -7.6)
  const counter = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
  counter.scale.set(7.4, 1.05, 1.85);
  counter.position.set(1.2, 0.74, -7.6);
  group.add(counter);

  const counterTop = new THREE.Mesh(SHARED_GEO.box, woodMat);
  counterTop.scale.set(7.6, 0.12, 2.05);
  counterTop.position.set(1.2, 1.3, -7.6);
  group.add(counterTop);

  // Köz mangalı & dönen şiş
  const mangal = new THREE.Mesh(SHARED_GEO.roundedBox, makeToonMat(0x1f2937));
  mangal.scale.set(2.2, 0.55, 1.05);
  mangal.position.set(-0.6, 1.56, -7.6);
  group.add(mangal);

  const embers = new THREE.Mesh(SHARED_GEO.roundedBox, emberMat);
  embers.scale.set(1.85, 0.12, 0.72);
  embers.position.set(-0.6, 1.84, -7.6);
  group.add(embers);

  // Bakır ayran kazanı & dürüm tepsisi
  const copperMat = makeMat(0xd97706, 0.28, 0.78);
  const ayranUrn = new THREE.Mesh(SHARED_GEO.cylinder, copperMat);
  ayranUrn.scale.set(0.36, 0.78, 0.36);
  ayranUrn.position.set(2.8, 1.72, -7.5);
  group.add(ayranUrn);

  const durumTray = new THREE.Mesh(SHARED_GEO.cylinder, copperMat);
  durumTray.scale.set(0.55, 0.08, 0.55);
  durumTray.position.set(1.2, 1.38, -7.5);
  group.add(durumTray);

  // Sundurma direkleri & kiremit çatı + dev tabela
  for (const px of [-2.4, 4.8]) {
    for (const pz of [-9.0, -6.2]) {
      const post = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
      post.scale.set(0.11, 3.2, 0.11);
      post.position.set(px, 1.8, pz);
      group.add(post);
    }
  }
  const stallRoof = new THREE.Mesh(SHARED_GEO.pyramidRoof, roofMat);
  stallRoof.rotation.y = Math.PI / 4;
  stallRoof.scale.set(6.4, 1.4, 3.6);
  stallRoof.position.set(1.2, 3.95, -7.6);
  group.add(stallRoof);

  const durumSignTex = textures.makeSignTex(
    'HARBİYE DÜRÜMCÜSÜ',
    'AKAN SU YEME ALANI · KÖZDE DÜRÜM & AYRAN',
    '#7c2d12',
    '#fde047',
  );
  const signBoard = new THREE.Mesh(
    SHARED_GEO.roundedBox,
    new THREE.MeshStandardMaterial({ map: durumSignTex, roughness: 0.4 }),
  );
  signBoard.scale.set(6.2, 1.35, 0.16);
  signBoard.position.set(1.2, 3.15, -6.15);
  group.add(signBoard);

  // Tezgah arkasında Dürüm Ustası (3D GLB Mesh)
  const chefSlot = new THREE.Group();
  chefSlot.position.set(1.1, 0.24, -8.8);
  chefSlot.userData.glbNpcSlot = {
    charId: 'mehmet',
    coatHex: 0xffffff,
    state: 'talk',
    targetHeight: 1.84,
    forwardRotationY: 0,
  };
  group.add(chefSlot);

  localColliders.push({ cx: 1.2, cz: -7.6, hw: 4.0, hd: 1.25 });

  // 4. Gölgelikli Açık Hava Yeme Alanı (4 Ahşap Masa + Banklar + Üst Çardak Pergola + Oturan 3D GLB Müşteriler)
  const pergolaPostPositions: Array<[number, number]> = [
    [-5.2, -3.2],
    [8.2, -3.2],
    [-5.2, 9.2],
    [8.2, 9.2],
  ];
  for (const [px, pz] of pergolaPostPositions) {
    const post = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
    post.scale.set(0.12, 3.3, 0.12);
    post.position.set(px, 1.85, pz);
    group.add(post);
  }
  for (let bz = -2.4; bz <= 8.6; bz += 2.2) {
    const beam = new THREE.Mesh(SHARED_GEO.box, woodMat);
    beam.scale.set(14.2, 0.14, 0.18);
    beam.position.set(1.5, 3.55, bz);
    group.add(beam);
  }

  const diningTables: Array<[number, number]> = [
    [-2.4, -0.6],
    [4.4, -0.6],
    [-2.4, 5.4],
    [4.4, 5.4],
  ];
  const dinerIds = ['busra', 'furkan', 'rumeysa', 'can', 'melis', 'burak'] as const;
  const dinerCoats = [0xe11d48, 0x0284c7, 0x0d9488, 0xd97706, 0x7c3aed, 0x15803d];
  let dinerCursor = 0;

  for (const [tx, tz] of diningTables) {
    const tableTop = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
    tableTop.scale.set(2.5, 0.1, 1.35);
    tableTop.position.set(tx, 0.98, tz);
    group.add(tableTop);

    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x1e293b));
      leg.scale.set(0.12, 0.74, 1.1);
      leg.position.set(tx + lx, 0.6, tz);
      group.add(leg);
    }

    // Masa üstü dürüm tabakları ve ayran bardakları
    for (const dx of [-0.55, 0.55]) {
      const plate = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0xf8fafc));
      plate.scale.set(0.24, 0.04, 0.24);
      plate.position.set(tx + dx, 1.05, tz + 0.15);
      group.add(plate);

      const durumWrap = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0xeab308));
      durumWrap.rotation.z = Math.PI / 2;
      durumWrap.scale.set(0.06, 0.28, 0.06);
      durumWrap.position.set(tx + dx, 1.11, tz + 0.15);
      group.add(durumWrap);

      const cup = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0xf1f5f9));
      cup.scale.set(0.055, 0.14, 0.055);
      cup.position.set(tx + dx + 0.18, 1.11, tz - 0.22);
      group.add(cup);
    }

    // Çift taraflı ahşap oturma bankları
    for (const sz of [-1.05, 1.05]) {
      const seat = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
      seat.scale.set(2.35, 0.09, 0.46);
      seat.position.set(tx, 0.68, tz + sz);
      group.add(seat);

      for (const lx of [-0.9, 0.9]) {
        const sLeg = new THREE.Mesh(SHARED_GEO.box, makeToonMat(0x1e293b));
        sLeg.scale.set(0.09, 0.44, 0.38);
        sLeg.position.set(tx + lx, 0.44, tz + sz);
        group.add(sLeg);
      }
    }

    // Masada oturan / yemek yiyen 3D GLB müşteriler
    if (dinerCursor < dinerIds.length) {
      const dinerA = new THREE.Group();
      dinerA.position.set(tx - 0.45, 0.24, tz + 1.48);
      dinerA.rotation.y = Math.PI;
      dinerA.userData.glbNpcSlot = {
        charId: dinerIds[dinerCursor],
        coatHex: dinerCoats[dinerCursor],
        state: 'talk',
        targetHeight: 1.78,
        forwardRotationY: 0,
      };
      group.add(dinerA);
      dinerCursor++;
    }
    if (dinerCursor < dinerIds.length && tz > 0) {
      const dinerB = new THREE.Group();
      dinerB.position.set(tx + 0.45, 0.24, tz - 1.48);
      dinerB.rotation.y = 0;
      dinerB.userData.glbNpcSlot = {
        charId: dinerIds[dinerCursor],
        coatHex: dinerCoats[dinerCursor],
        state: 'idle',
        targetHeight: 1.78,
        forwardRotationY: 0,
      };
      group.add(dinerB);
      dinerCursor++;
    }

    localColliders.push({ cx: tx, cz: tz, hw: 1.45, hd: 1.4 });
  }

  enableShadows(group, false, true);
  return { group, waterScrolls, localColliders };
}

/**
 * Çocuk Oyun Parkı (Kaydırak, Salıncak, Tahterevalli, Tırmanma Kemeri & Aile Bankları)
 */
export function buildChildrensPlayground(textures: ProceduralTexturePack): {
  group: THREE.Group;
  swings: THREE.Object3D[];
  seesaw: THREE.Object3D;
  localColliders: LocalRectCollider[];
} {
  const group = new THREE.Group();
  const swings: THREE.Object3D[] = [];

  const matSurface = makeMat(0x84cc16, 0.85, 0.02);
  const softPlayPadMat = makeMat(0xf59e0b, 0.78, 0.04);
  const redMat = makeToonMat(0xef4444);
  const blueMat = makeToonMat(0x0284c7);
  const yellowMat = makeToonMat(0xfacc15);
  const tealMat = makeToonMat(0x14b8a6);
  const steelMat = makeMat(0x334155, 0.35, 0.65);
  const woodMat = getToonTexMat(
    textures,
    'playground_wood',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.woodTimberTex,
        color: 0xa16207,
      }),
  );

  // Kauçuk zemin pedi
  const playPad = new THREE.Mesh(SHARED_GEO.roundedBox, matSurface);
  playPad.scale.set(17.5, 0.12, 13.5);
  playPad.position.set(0, 0.06, 0);
  group.add(playPad);

  const innerPad = new THREE.Mesh(SHARED_GEO.roundedBox, softPlayPadMat);
  innerPad.scale.set(14.0, 0.04, 9.8);
  innerPad.position.set(0, 0.13, 0.2);
  group.add(innerPad);

  // Çevre koruma ahşap çitleri (ön giriş açık)
  for (const fx of [-8.4, 8.4]) {
    const sideFence = new THREE.Mesh(SHARED_GEO.box, woodMat);
    sideFence.scale.set(0.16, 0.72, 13.2);
    sideFence.position.set(fx, 0.42, 0);
    group.add(sideFence);
  }
  const backFence = new THREE.Mesh(SHARED_GEO.box, woodMat);
  backFence.scale.set(17.0, 0.72, 0.16);
  backFence.position.set(0, 0.42, -6.5);
  group.add(backFence);

  for (const fx of [-5.4, 5.4]) {
    const frontSeg = new THREE.Mesh(SHARED_GEO.box, woodMat);
    frontSeg.scale.set(6.0, 0.72, 0.16);
    frontSeg.position.set(fx, 0.42, 6.5);
    group.add(frontSeg);
  }

  // Giriş kemeri & ÇOCUK OYUN PARKI tabelası
  for (const px of [-2.3, 2.3]) {
    const archPost = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
    archPost.scale.set(0.12, 3.1, 0.12);
    archPost.position.set(px, 1.55, 6.5);
    group.add(archPost);
  }
  const entryBoard = new THREE.Mesh(
    SHARED_GEO.roundedBox,
    new THREE.MeshStandardMaterial({ map: textures.playgroundSignTex, roughness: 0.4 }),
  );
  entryBoard.scale.set(4.8, 1.15, 0.16);
  entryBoard.position.set(0, 3.15, 6.5);
  group.add(entryBoard);

  // 1. Renkli Kuleli Kaydırak (x = -4.2, z = -1.6)
  for (const lx of [-5.1, -3.3]) {
    for (const lz of [-2.5, -0.7]) {
      const post = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
      post.scale.set(0.1, 2.65, 0.1);
      post.position.set(lx, 1.45, lz);
      group.add(post);
    }
  }
  const deck = new THREE.Mesh(SHARED_GEO.roundedBox, yellowMat);
  deck.scale.set(2.1, 0.16, 2.1);
  deck.position.set(-4.2, 1.85, -1.6);
  group.add(deck);

  const canopy = new THREE.Mesh(SHARED_GEO.pyramidRoof, redMat);
  canopy.rotation.y = Math.PI / 4;
  canopy.scale.set(2.4, 0.95, 2.4);
  canopy.position.set(-4.2, 3.25, -1.6);
  group.add(canopy);

  // Kaydırak oluğu & yan korkuluklar
  const chute = new THREE.Mesh(SHARED_GEO.roundedBox, blueMat);
  chute.scale.set(0.95, 0.14, 3.4);
  chute.position.set(-4.2, 1.05, 0.9);
  chute.rotation.x = 0.56;
  group.add(chute);

  for (const rx of [-4.72, -3.68]) {
    const sideRail = new THREE.Mesh(SHARED_GEO.box, yellowMat);
    sideRail.scale.set(0.08, 0.28, 3.4);
    sideRail.position.set(rx, 1.18, 0.9);
    sideRail.rotation.x = 0.56;
    group.add(sideRail);
  }

  // Merdiven
  for (let st = 0; st < 5; st++) {
    const rung = new THREE.Mesh(SHARED_GEO.box, tealMat);
    rung.scale.set(0.9, 0.08, 0.18);
    rung.position.set(-4.2, 0.4 + st * 0.34, -2.85 + st * 0.12);
    group.add(rung);
  }

  // 2. İkili Salıncak Takımı (x = +3.6, z = -1.6)
  for (const ax of [1.4, 5.8]) {
    for (const dir of [-1, 1]) {
      const leg = new THREE.Mesh(SHARED_GEO.cylinder, redMat);
      leg.scale.set(0.08, 3.2, 0.08);
      leg.position.set(ax, 1.52, -1.6 + dir * 0.72);
      leg.rotation.x = dir * 0.24;
      group.add(leg);
    }
  }
  const topBar = new THREE.Mesh(SHARED_GEO.cylinder, yellowMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.scale.set(0.09, 4.7, 0.09);
  topBar.position.set(3.6, 2.98, -1.6);
  group.add(topBar);

  for (const sx of [2.6, 4.6]) {
    const swingPivot = new THREE.Group();
    swingPivot.position.set(sx, 2.96, -1.6);
    for (const cx of [-0.28, 0.28]) {
      const chain = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
      chain.scale.set(0.025, 2.05, 0.025);
      chain.position.set(cx, -1.02, 0);
      swingPivot.add(chain);
    }
    const seat = new THREE.Mesh(SHARED_GEO.roundedBox, blueMat);
    seat.scale.set(0.74, 0.08, 0.34);
    seat.position.set(0, -2.06, 0);
    swingPivot.add(seat);
    group.add(swingPivot);
    swings.push(swingPivot);
  }

  // 3. Tahterevalli (x = +1.0, z = 2.6)
  const fulcrum = new THREE.Mesh(SHARED_GEO.cone, steelMat);
  fulcrum.scale.set(0.45, 0.65, 0.45);
  fulcrum.position.set(1.0, 0.44, 2.6);
  group.add(fulcrum);

  const seesaw = new THREE.Group();
  seesaw.position.set(1.0, 0.72, 2.6);
  const plank = new THREE.Mesh(SHARED_GEO.roundedBox, redMat);
  plank.scale.set(3.6, 0.12, 0.38);
  seesaw.add(plank);
  for (const hx of [-1.45, 1.45]) {
    const seatPad = new THREE.Mesh(SHARED_GEO.roundedBox, yellowMat);
    seatPad.scale.set(0.42, 0.09, 0.42);
    seatPad.position.set(hx, 0.09, 0);
    seesaw.add(seatPad);
    const handle = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
    handle.scale.set(0.035, 0.3, 0.035);
    handle.position.set(hx * 0.78, 0.19, 0);
    seesaw.add(handle);
  }
  group.add(seesaw);

  // 4. Gökkuşağı Tırmanma Kemeri & Aile Bankları
  const climbArch = new THREE.Mesh(SHARED_GEO.torus, tealMat);
  climbArch.scale.set(1.55, 1.55, 0.9);
  climbArch.position.set(-4.6, 0.15, 3.3);
  group.add(climbArch);

  const bench = buildParkBench(textures);
  bench.position.set(5.4, 0.12, 3.5);
  bench.rotation.y = -Math.PI * 0.75;
  group.add(bench);

  enableShadows(group, false, true);
  return {
    group,
    swings,
    seesaw,
    localColliders: [
      { cx: -4.2, cz: -0.6, hw: 1.5, hd: 2.8 },
      { cx: 3.6, cz: -1.6, hw: 2.4, hd: 1.3 },
      { cx: 1.0, cz: 2.6, hw: 1.9, hd: 0.7 },
    ],
  };
}

/**
 * Dinlenme Çardağı (Altıgen ahşap & kiremit çatılı park çardağı, iç çevre oturma bankları ve orta masa)
 */
export function buildParkGazebo(textures: ProceduralTexturePack): THREE.Group {
  const group = new THREE.Group();
  const woodMat = getToonTexMat(
    textures,
    'gazebo_wood',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.woodTimberTex,
        color: 0x92400e,
      }),
  );
  const stoneMat = getToonTexMat(
    textures,
    'gazebo_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xf0dec2,
      }),
  );
  const roofMat = getToonTexMat(
    textures,
    'gazebo_roof',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.roofTileTex,
        color: 0xffedd5,
      }),
  );
  const brassMat = makeMat(0xf59e0b, 0.28, 0.75);

  const base = new THREE.Mesh(SHARED_GEO.octaCylinder, stoneMat);
  base.scale.set(3.45, 0.26, 3.45);
  base.position.set(0, 0.13, 0);
  group.add(base);

  // 6 ahşap köşe direk ve yan korkuluk/banklar (ön güney giriş açık)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.sin(a) * 2.95;
    const pz = Math.cos(a) * 2.95;
    const post = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
    post.scale.set(0.11, 2.85, 0.11);
    post.position.set(px, 1.68, pz);
    group.add(post);

    if (i !== 0 && i !== 5) {
      const nextA = ((i + 1) * Math.PI) / 3;
      const mx = (Math.sin(a) + Math.sin(nextA)) * 1.42;
      const mz = (Math.cos(a) + Math.cos(nextA)) * 1.42;
      const angleY = Math.atan2(mx, mz);

      const bench = new THREE.Mesh(SHARED_GEO.roundedBox, woodMat);
      bench.scale.set(2.35, 0.1, 0.56);
      bench.position.set(mx * 0.9, 0.66, mz * 0.9);
      bench.rotation.y = angleY;
      group.add(bench);

      const rail = new THREE.Mesh(SHARED_GEO.box, woodMat);
      rail.scale.set(2.5, 0.12, 0.1);
      rail.position.set(mx * 1.0, 1.08, mz * 1.0);
      rail.rotation.y = angleY;
      group.add(rail);
    }
  }

  // Orta çay masası
  const tableTop = new THREE.Mesh(SHARED_GEO.cylinder, woodMat);
  tableTop.scale.set(0.95, 0.09, 0.95);
  tableTop.position.set(0, 0.98, 0);
  group.add(tableTop);

  const tableLeg = new THREE.Mesh(SHARED_GEO.cylinder, makeToonMat(0x1e293b));
  tableLeg.scale.set(0.14, 0.72, 0.14);
  tableLeg.position.set(0, 0.6, 0);
  group.add(tableLeg);

  // Piramit kiremit çatı & alem
  const roof = new THREE.Mesh(SHARED_GEO.cone, roofMat);
  roof.scale.set(4.15, 1.65, 4.15);
  roof.position.set(0, 3.88, 0);
  group.add(roof);

  const finial = new THREE.Mesh(SHARED_GEO.sphere, brassMat);
  finial.scale.setScalar(0.18);
  finial.position.set(0, 4.78, 0);
  group.add(finial);

  enableShadows(group, false, true);
  return group;
}

/**
 * Kavşak & yaya geçidi için parlak YEŞİL yanan Trafik Lambası
 */
export function buildTrafficLight(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = makeMat(0x1e293b, 0.42, 0.62);
  const housingMat = makeToonMat(0x0f172a);
  const offRedMat = makeMat(0x450a0a, 0.45, 0.2);
  const offAmberMat = makeMat(0x451a03, 0.45, 0.2);
  const activeGreenMat = makeMat(0x22c55e, 0.12, 0.1, {
    emissive: 0x16a34a,
    emissiveIntensity: 2.5,
  });

  // Ana dikey direk + yatay kol
  const pole = new THREE.Mesh(SHARED_GEO.cylinder, poleMat);
  pole.scale.set(0.1, 5.2, 0.1);
  pole.position.set(0, 2.6, 0);
  group.add(pole);

  const arm = new THREE.Mesh(SHARED_GEO.cylinder, poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.scale.set(0.075, 2.8, 0.075);
  arm.position.set(1.35, 5.05, 0);
  group.add(arm);

  // Yatay kol üzerindeki 3'lü trafik feneri (Yeşil ışık aktif parlak)
  const buildSignalHead = (hx: number, hy: number, hz: number, scale = 1) => {
    const head = new THREE.Group();
    head.position.set(hx, hy, hz);
    head.scale.setScalar(scale);

    const box = new THREE.Mesh(SHARED_GEO.roundedBox, housingMat);
    box.scale.set(0.46, 1.24, 0.38);
    head.add(box);

    const red = new THREE.Mesh(SHARED_GEO.sphere, offRedMat);
    red.scale.set(0.14, 0.14, 0.08);
    red.position.set(0, 0.38, 0.18);
    head.add(red);

    const amber = new THREE.Mesh(SHARED_GEO.sphere, offAmberMat);
    amber.scale.set(0.14, 0.14, 0.08);
    amber.position.set(0, 0, 0.18);
    head.add(amber);

    const green = new THREE.Mesh(SHARED_GEO.sphere, activeGreenMat);
    green.scale.set(0.15, 0.15, 0.09);
    green.position.set(0, -0.38, 0.19);
    head.add(green);

    const greenBack = new THREE.Mesh(SHARED_GEO.sphere, activeGreenMat);
    greenBack.scale.set(0.15, 0.15, 0.09);
    greenBack.position.set(0, -0.38, -0.19);
    head.add(greenBack);

    group.add(head);
  };

  buildSignalHead(2.35, 4.78, 0, 1.0);
  // Yaya hizasında yeşil yaya geçidi sinyali
  const pedBox = new THREE.Mesh(SHARED_GEO.roundedBox, housingMat);
  pedBox.scale.set(0.32, 0.56, 0.26);
  pedBox.position.set(0.18, 2.35, 0);
  group.add(pedBox);

  const pedGreen = new THREE.Mesh(SHARED_GEO.sphere, activeGreenMat);
  pedGreen.scale.set(0.11, 0.11, 0.08);
  pedGreen.position.set(0.18, 2.22, 0.13);
  group.add(pedGreen);

  enableShadows(group, false, true);
  return group;
}

export type RoadTrafficSignKind =
  | 'speed_50'
  | 'speed_30'
  | 'pedestrian'
  | 'overpass'
  | 'underpass';

/**
 * Türk Karayolları standartlarına uygun Hız Sınırı, Yaya Geçidi, Üst Geçit ve Alt Geçit levhaları
 */
export function buildTrafficSignPost(
  kind: RoadTrafficSignKind,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const poleMat = makeMat(0x64748b, 0.35, 0.72);
  const pole = new THREE.Mesh(SHARED_GEO.cylinder, poleMat);
  pole.scale.set(0.05, 3.05, 0.05);
  pole.position.set(0, 1.52, 0);
  group.add(pole);

  const tex =
    kind === 'speed_50'
      ? textures.speedLimit50Tex
      : kind === 'speed_30'
        ? textures.speedLimit30Tex
        : kind === 'pedestrian'
          ? textures.pedestrianCrossSignTex
          : kind === 'overpass'
            ? textures.overpassSignTex
            : textures.underpassSignTex;

  const isWide = kind === 'overpass' || kind === 'underpass';
  const isCircle = kind === 'speed_50' || kind === 'speed_30';
  const backMat = makeMat(0x475569, 0.4, 0.6);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.05,
    transparent: isCircle,
  });

  if (isCircle) {
    const backing = new THREE.Mesh(SHARED_GEO.cylinder, backMat);
    backing.rotation.x = Math.PI / 2;
    backing.scale.set(0.46, 0.04, 0.46);
    backing.position.set(0, 2.75, 0);
    group.add(backing);

    for (const dir of [1, -1]) {
      const face = new THREE.Mesh(SHARED_GEO.plane, faceMat);
      face.scale.set(0.9, 0.9, 1);
      face.position.set(0, 2.75, dir * 0.025);
      if (dir < 0) face.rotation.y = Math.PI;
      group.add(face);
    }
  } else {
    const pw = isWide ? 1.65 : 0.92;
    const ph = isWide ? 0.64 : 0.92;
    const board = new THREE.Mesh(SHARED_GEO.roundedBox, backMat);
    board.scale.set(pw, ph, 0.05);
    board.position.set(0, 2.75, 0);
    group.add(board);

    for (const dir of [1, -1]) {
      const face = new THREE.Mesh(SHARED_GEO.plane, faceMat);
      face.scale.set(pw - 0.04, ph - 0.04, 1);
      face.position.set(0, 2.75, dir * 0.03);
      if (dir < 0) face.rotation.y = Math.PI;
      group.add(face);
    }
  }

  enableShadows(group, false, true);
  return group;
}

/**
 * Serbest Mod Bulvar Üstü YAYA ÜST GEÇİDİ köprüsü
 */
export function buildFreeRoamPedestrianOverpass(
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const steelMat = makeMat(0x334155, 0.35, 0.65);
  const deckMat = getTexMat(
    textures,
    'fr_overpass_deck',
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.overpassDeckTex,
        color: 0xffffff,
        roughness: 0.78,
      }),
  );
  const glassMat = makeMat(0xbae6fd, 0.1, 0.2, {
    transparent: true,
    opacity: 0.45,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.overpassSignTex,
    roughness: 0.35,
  });

  const deckY = 4.95;
  const spanX = 18.8; // -9.4..+9.4 (kaldırım içinden bulvar üstü, bina sundurmalarından uzak)

  const bridgeDeck = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
  bridgeDeck.scale.set(spanX, 0.34, 2.6);
  bridgeDeck.position.set(0, deckY, 0);
  group.add(bridgeDeck);

  // Yan korkuluk camları & üst küpeşte
  for (const rz of [-1.22, 1.22]) {
    const guard = new THREE.Mesh(SHARED_GEO.box, glassMat);
    guard.scale.set(spanX, 0.95, 0.06);
    guard.position.set(0, deckY + 0.64, rz);
    group.add(guard);

    const rail = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
    rail.rotation.z = Math.PI / 2;
    rail.scale.set(0.05, spanX, 0.05);
    rail.position.set(0, deckY + 1.12, rz);
    group.add(rail);

    const banner = new THREE.Mesh(SHARED_GEO.plane, signMat);
    banner.scale.set(3.2, 1.15, 1);
    banner.position.set(0, deckY + 0.35, rz + Math.sign(rz) * 0.06);
    if (rz < 0) banner.rotation.y = Math.PI;
    group.add(banner);
  }

  // Sağ & sol kaldırım taşıyıcı kolonları + çıkma merdivenleri (bina duvarlarından ve levha direklerinden net aralıklı)
  for (const sx of [-8.3, 8.3]) {
    for (const sz of [-1.05, 1.05]) {
      const col = new THREE.Mesh(SHARED_GEO.cylinder, steelMat);
      col.scale.set(0.22, deckY, 0.22);
      col.position.set(sx, deckY * 0.5, sz);
      group.add(col);
    }

    const stairSlope = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
    stairSlope.scale.set(1.75, 0.3, 7.6);
    stairSlope.position.set(sx, deckY * 0.5, 4.1);
    stairSlope.rotation.x = Math.atan2(deckY, 7.2);
    group.add(stairSlope);

    const sign = buildTrafficSignPost('overpass', textures);
    sign.position.set(sx + Math.sign(sx) * 0.35, 0, 9.2);
    group.add(sign);
  }

  enableShadows(group, false, true);
  return group;
}

/**
 * Serbest Mod YAYA ALT GEÇİDİ taş kemerli merdiven girişi (iki kaldırım yakası)
 */
export function buildFreeRoamPedestrianUnderpass(
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = getToonTexMat(
    textures,
    'fr_underpass_stone',
    () =>
      new THREE.MeshToonMaterial({
        map: textures.habibiStoneTex,
        color: 0xe6d4b8,
      }),
  );
  const stepMat = makeToonMat(0x64748b);
  const railMat = makeMat(0x1e293b, 0.35, 0.72);
  const lampMat = makeMat(0xfef08a, 0.15, 0.1, {
    emissive: 0xfbbf24,
    emissiveIntensity: 1.4,
  });
  const signMat = new THREE.MeshStandardMaterial({
    map: textures.underpassSignTex,
    roughness: 0.35,
  });

  // İki kaldırım üzerinde alt geçit iniş kapıları (x = -10.4 ve +10.4)
  for (const sx of [-10.4, 10.4]) {
    const portal = new THREE.Group();
    portal.position.set(sx, 0, 0);

    // Yan korkuluk taş duvarları
    for (const wx of [-1.25, 1.25]) {
      const parapet = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
      parapet.scale.set(0.26, 1.2, 4.8);
      parapet.position.set(wx, 0.6, 0);
      portal.add(parapet);
    }

    // Üst kapı kemeri & ALT GEÇİT tabelası
    const header = new THREE.Mesh(SHARED_GEO.roundedBox, stoneMat);
    header.scale.set(2.9, 1.15, 0.9);
    header.position.set(0, 2.75, -1.9);
    portal.add(header);

    for (const px of [-1.22, 1.22]) {
      const pillar = new THREE.Mesh(SHARED_GEO.box, stoneMat);
      pillar.scale.set(0.32, 2.4, 0.72);
      pillar.position.set(px, 1.2, -1.9);
      portal.add(pillar);
    }

    const signFace = new THREE.Mesh(SHARED_GEO.plane, signMat);
    signFace.scale.set(2.5, 0.92, 1);
    signFace.position.set(0, 2.75, -1.42);
    portal.add(signFace);

    const lamp = new THREE.Mesh(SHARED_GEO.sphere, lampMat);
    lamp.scale.setScalar(0.18);
    lamp.position.set(0, 2.02, -1.7);
    portal.add(lamp);

    // İnen basamak illüzyonu & merkez korkuluk
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(SHARED_GEO.box, stepMat);
      step.scale.set(2.1, 0.14, 0.56);
      step.position.set(0, Math.max(0.06, 0.52 - s * 0.11), 1.4 - s * 0.62);
      portal.add(step);
    }
    const centerRail = new THREE.Mesh(SHARED_GEO.cylinder, railMat);
    centerRail.rotation.x = Math.PI / 2 - 0.18;
    centerRail.scale.set(0.04, 3.6, 0.04);
    centerRail.position.set(0, 0.95, 0.1);
    portal.add(centerRail);

    group.add(portal);
  }

  enableShadows(group, false, true);
  return group;
}

