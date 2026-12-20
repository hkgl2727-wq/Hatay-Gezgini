import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANTAKYA_BUILDING_ARCHETYPES,
  BUILDING_ARCHETYPES,
  DEFAULT_NEIGHBORHOOD_SCENE_ID,
  ENDLESS_CHUNK_LENGTH,
  ENDLESS_ROAD_HALF_WIDTH,
  ENDLESS_SIDEWALK_OUTER,
  ENDLESS_SIDEWALK_Y,
  NEIGHBORHOOD_SCENES,
  boxesOverlap,
  getNeighborhoodScene,
  getPlacementFootprint,
  planAntakyaEndlessChunk,
  planAntakyaFreeRoam,
  planEndlessChunkNeighborhood,
  planFreeRoamNeighborhood,
  selectNeighborhoodSceneForDistance,
  type CityBlockSpec,
  type ExclusionBox,
} from './neighborhoodLayout';

const ANTAKYA_SCENE = getNeighborhoodScene('antakya_hatay');

test('scene registry defaults to antakya_hatay exclusively', () => {
  assert.equal(DEFAULT_NEIGHBORHOOD_SCENE_ID, 'antakya_hatay');
  assert.equal(NEIGHBORHOOD_SCENES.length, 1);

  assert.equal(ANTAKYA_SCENE.id, 'antakya_hatay');
  assert.equal(ANTAKYA_SCENE.glbUrl, './models/scenes/antakya_hatay.glb');
  assert.equal(ANTAKYA_SCENE.preservePivotY, true);
  assert.equal(ANTAKYA_SCENE.buildingIds.length, 4);
  for (const id of [...ANTAKYA_BUILDING_ARCHETYPES, 'stone_road' as const]) {
    const spec = ANTAKYA_SCENE.archetypes[id];
    assert.ok(spec, `expected archetype spec for ${id}`);
    assert.ok(spec.size[0] > 5 && spec.size[1] > 0.2 && spec.size[2] > 5);
  }

  // Fallback on unknown id returns primary default
  assert.equal(getNeighborhoodScene('unknown_scene').id, 'antakya_hatay');
  assert.equal(selectNeighborhoodSceneForDistance(0, 400).id, 'antakya_hatay');
  assert.equal(selectNeighborhoodSceneForDistance(800, 400).id, 'antakya_hatay');
  assert.equal(selectNeighborhoodSceneForDistance(-50, 400).id, 'antakya_hatay');
});

test('antakya endless chunks have stone_road, zero road intrusion, and continuous zero-gap Row-1 frontage', () => {
  const chunkCount = 11;
  let mosqueCount = 0;

  for (let i = 0; i < chunkCount; i++) {
    const a = planEndlessChunkNeighborhood(i);
    const b = planAntakyaEndlessChunk(i);
    assert.deepEqual(a, b, 'default planner must dispatch to planAntakyaEndlessChunk');

    const roads = a.filter((p) => p.category === 'road' && p.archetype === 'stone_road');
    assert.equal(roads.length, 1, `chunk ${i} must contain exactly 1 stone_road tile`);
    const roadBox = getPlacementFootprint(roads[0], ANTAKYA_SCENE);
    assert.ok(
      roadBox.maxZ - roadBox.minZ >= ENDLESS_CHUNK_LENGTH,
      `chunk ${i} stone_road must span full ${ENDLESS_CHUNK_LENGTH}m without gaps`,
    );

    const buildings = a.filter((p) => p.category === 'building');
    for (const item of buildings) {
      if (item.archetype === 'habibi_mosque') mosqueCount++;
      assert.equal(item.y, 0, 'antakya buildings sit at baked ground-aligned y = 0');
      const box = getPlacementFootprint(item, ANTAKYA_SCENE);
      assert.ok(
        box.maxX <= -ENDLESS_ROAD_HALF_WIDTH - 0.8 || box.minX >= ENDLESS_ROAD_HALF_WIDTH + 0.8,
        `chunk ${i} ${item.archetype} intrudes on 3-lane road: [${box.minX.toFixed(2)}, ${box.maxX.toFixed(2)}]`,
      );
    }

    // Verify Row-1 Z frontage covers [-11.8, +11.8] with ZERO gaps on both sides!
    for (const side of [-1, 1] as const) {
      const row1 = buildings
        .filter((p) => p.row === 1 && Math.sign(p.x) === side)
        .map((p) => getPlacementFootprint(p, ANTAKYA_SCENE))
        .sort((u, v) => u.minZ - v.minZ);
      assert.ok(row1.length >= 1, `chunk ${i} side ${side} missing Row-1 buildings`);
      assert.ok(
        row1[0].minZ <= -11.8,
        `chunk ${i} side ${side} has front Z gap: starts at ${row1[0].minZ.toFixed(2)}`,
      );
      let coveredMax = row1[0].maxZ;
      for (let k = 1; k < row1.length; k++) {
        assert.ok(
          row1[k].minZ <= coveredMax + 0.05,
          `chunk ${i} side ${side} has gap between ${coveredMax.toFixed(2)} and ${row1[k].minZ.toFixed(2)}`,
        );
        coveredMax = Math.max(coveredMax, row1[k].maxZ);
      }
      assert.ok(
        coveredMax >= 11.8,
        `chunk ${i} side ${side} has rear Z gap: ends at ${coveredMax.toFixed(2)}`,
      );
    }
  }

  assert.equal(mosqueCount, 2, 'expected 2 Habib-i Neccar Camii hero placements across 11 endless chunks');
});

test('antakya free-roam planner includes stone_road, both Habib-i Neccar mosques, and respects corridors', () => {
  const blocks: CityBlockSpec[] = [
    { cx: -27.875, cz: 0.5, w: 40.25, d: 107, isPark: false },
    { cx: 55.625, cz: 0.5, w: 95.75, d: 107, isPark: false },
    { cx: -27.875, cz: -130.5, w: 40.25, d: 127, isPark: false },
    { cx: 55.625, cz: -130.5, w: 95.75, d: 127, isPark: false },
    { cx: 55.625, cz: 119.5, w: 95.75, d: 107, isPark: true },
    { cx: 272.75, cz: 119.5, w: 101.5, d: 107, isPark: false },
  ];
  const exclusions: ExclusionBox[] = [
    [-9.2, 9.2, -920, 920],
    [-560, 560, -211.5, -188.5],
    [10, 22, -95, -81],
    [3.2, 15.2, -54, -42],
  ];

  const items = planAntakyaFreeRoam(blocks, exclusions, { seed: 42 });
  const roads = items.filter((p) => p.category === 'road');
  const buildings = items.filter((p) => p.category === 'building');
  const mosques = buildings.filter((p) => p.archetype === 'habibi_mosque');

  assert.ok(roads.length >= 10, `expected tiled stone_road boulevard segments, got ${roads.length}`);
  assert.ok(buildings.length >= 40, `expected dense edge-to-edge Antakya buildings, got ${buildings.length}`);
  assert.equal(mosques.length, 2, `expected 2 Habib-i Neccar Camii landmarks, got ${mosques.length}`);

  const spawnBoulevard = { minX: -9.2, maxX: 9.2, minZ: -920, maxZ: 920 };
  const riverBox = { minX: -112, maxX: -64, minZ: -1000, maxZ: 1000 };
  const parkBox = { minX: 7.75, maxX: 103.5, minZ: 66, maxZ: 173 };

  for (const b of buildings) {
    assert.equal(b.addCollider, true, 'antakya free-roam buildings must produce colliders');
    const box = getPlacementFootprint(b, ANTAKYA_SCENE);
    assert.equal(boxesOverlap(box, spawnBoulevard, 0.05), false, `${b.archetype} must not enter Atatürk Bulvarı`);
    assert.equal(boxesOverlap(box, riverBox, 0.05), false, `${b.archetype} must not enter Asi river`);
    assert.equal(boxesOverlap(box, parkBox, -0.1), false, `${b.archetype} must not spawn in park block`);
  }
});
