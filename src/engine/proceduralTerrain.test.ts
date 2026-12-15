import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_SEED,
  PROCEDURAL_POIS,
  ROAD_POLYLINES,
  WATER_LEVEL,
  getProceduralGroundHeight,
  sampleProceduralTerrain,
} from './proceduralTerrain';

test('procedural terrain uses a fixed deterministic seed', () => {
  assert.equal(MAP_SEED, 20261211);
  const a = sampleProceduralTerrain(-180, 215);
  const b = sampleProceduralTerrain(-180, 215);
  assert.deepEqual(a, b);
});

test('single continuous island surrounded by ocean with 7 well-separated regions', () => {
  assert.equal(PROCEDURAL_POIS.length, 7);

  // Outer perimeter is ocean
  const perimeterPoints: Array<[number, number]> = [
    [-1080, 0],
    [1080, 0],
    [0, -1080],
    [0, 1080],
    [-980, -980],
    [980, 980],
  ];
  for (const [px, pz] of perimeterPoints) {
    assert.ok(
      getProceduralGroundHeight(px, pz) < WATER_LEVEL,
      `Expected ocean at (${px}, ${pz})`
    );
  }

  // Every pair of POIs must be separated by at least 400m
  for (let i = 0; i < PROCEDURAL_POIS.length; i++) {
    for (let j = i + 1; j < PROCEDURAL_POIS.length; j++) {
      const a = PROCEDURAL_POIS[i];
      const b = PROCEDURAL_POIS[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(
        dist >= 400,
        `POIs ${a.id} and ${b.id} are too close (${dist.toFixed(1)}m)`
      );
    }
  }

  // Continuous dry land links Palácio Real to Caverna, Fazenda Fria, Castelo Real, and Vulcão flank
  for (const target of [
    { x: -520, z: -435 },
    { x: -500, z: 460 },
    { x: 350, z: -365 },
    { x: 0, z: -485 },
  ]) {
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const sx = target.x * t;
      const sz = -20 + (target.z + 20) * t;
      assert.ok(
        getProceduralGroundHeight(sx, sz) > WATER_LEVEL,
        `Land bridge dipped below water at (${sx.toFixed(0)}, ${sz.toFixed(0)})`
      );
    }
  }
});

test('all 7 signature regions exhibit distinct terrain elevations, biomes, and East channel', () => {
  // 1. Palácio Real plateau is elevated and flat
  const palaceCenter = getProceduralGroundHeight(0, -20);
  const palaceEdge = getProceduralGroundHeight(65, -20);
  assert.ok(palaceCenter > 22 && palaceCenter < 30);
  assert.ok(Math.abs(palaceCenter - palaceEdge) < 1.2);

  // 2. Vulcão Ativo has tall cone & sunken crater caldera
  const volcanoRim = getProceduralGroundHeight(520 + 46, -480);
  const volcanoCrater = getProceduralGroundHeight(520, -480);
  const volcanoSample = sampleProceduralTerrain(520, -480);
  assert.ok(volcanoRim > volcanoCrater + 18);
  assert.equal(volcanoSample.biome, 'volcanic');

  // 3. Fazenda Fria is snowy highland
  const farmSample = sampleProceduralTerrain(-535, 485);
  assert.equal(farmSample.biome, 'snow');
  assert.ok(farmSample.height > 12);

  // 4. Caverna Esquecida has rocky mountain terrain behind terrace and walkable grotto floor
  const cavePeak = sampleProceduralTerrain(-615, -555);
  assert.equal(cavePeak.biome, 'rock');
  assert.ok(cavePeak.height > 32);
  const caveGrotto = getProceduralGroundHeight(-550, -488);
  assert.ok(caveGrotto > 17 && caveGrotto < 23);

  // 5. Ponte Britânica spans submerged East channel
  const channelMid = getProceduralGroundHeight(540, 40);
  const northBank = getProceduralGroundHeight(540, -55);
  assert.ok(channelMid < WATER_LEVEL);
  assert.ok(northBank > WATER_LEVEL + 3);

  // 6. Castelo Real northern citadel plateau
  const castleCenter = getProceduralGroundHeight(0, -485);
  const castleEdge = getProceduralGroundHeight(55, -485);
  assert.ok(castleCenter > 25 && castleCenter < 33);
  assert.ok(Math.abs(castleCenter - castleEdge) < 1.5);

  // 7. Beaches and road network exist
  let sawSand = false;
  for (let r = 680; r <= 1020; r += 12) {
    if (sampleProceduralTerrain(0, r).biome === 'sand') {
      sawSand = true;
      break;
    }
  }
  assert.ok(sawSand, 'Expected coastal sand beach along southern shore');
  assert.ok(ROAD_POLYLINES.length >= 8);
});
