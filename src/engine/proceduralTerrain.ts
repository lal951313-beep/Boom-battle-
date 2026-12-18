import { MAP_HALF } from '../data/catalog';

export const MAP_SEED = 20261211;
export const WATER_LEVEL = -0.5;
export const OCEAN_FLOOR_Y = -8.5;

export type TerrainBiome =
  | 'ocean'
  | 'sand'
  | 'grass'
  | 'rock'
  | 'snow'
  | 'volcanic'
  | 'road';

export interface ProceduralPOIAnchor {
  id:
    | 'caverna_esquecida'
    | 'vulcao_ativo'
    | 'fazenda_fria'
    | 'palacio_real'
    | 'cachoeira_colorida'
    | 'ponte_britanica'
    | 'castelo_real';
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  themeColor: string;
  groundColor: string;
}

export interface Point2D {
  x: number;
  z: number;
}

export interface ProceduralTerrainSample {
  height: number;
  biome: TerrainBiome;
  roadFactor: number;
  riverFactor: number;
  islandMask: number;
  magmaGlow: number;
  r: number;
  g: number;
  b: number;
}

export const PROCEDURAL_POIS: ProceduralPOIAnchor[] = [
  {
    id: 'caverna_esquecida',
    name: 'Caverna Esquecida',
    subtitle: 'Região montanhosa a noroeste com grande caverna rochosa e ruínas antigas',
    x: -540,
    z: -460,
    radius: 175,
    themeColor: '#38BDF8',
    groundColor: '#64748B',
  },
  {
    id: 'vulcao_ativo',
    name: 'Vulcão Ativo',
    subtitle: 'Enorme vulcão a nordeste com cratera de lava, rochas escuras e fumaça',
    x: 520,
    z: -480,
    radius: 185,
    themeColor: '#F97316',
    groundColor: '#334155',
  },
  {
    id: 'fazenda_fria',
    name: 'Fazenda Fria',
    subtitle: 'Planalto nevado a sudoeste com moinhos medievais, celeiro e solo congelado',
    x: -500,
    z: 460,
    radius: 175,
    themeColor: '#BAE6FD',
    groundColor: '#E2E8F0',
  },
  {
    id: 'palacio_real',
    name: 'Palácio Real',
    subtitle: 'Grande platô central elevado da cidadela britânica, muralhas e jardins',
    x: 0,
    z: -20,
    radius: 170,
    themeColor: '#FACC15',
    groundColor: '#22C55E',
  },
  {
    id: 'cachoeira_colorida',
    name: 'Cachoeira Colorida',
    subtitle: 'Santuário natural a sudeste com paredões, cristais e queda d’água colorida',
    x: 425,
    z: 470,
    radius: 165,
    themeColor: '#EC4899',
    groundColor: '#10B981',
  },
  {
    id: 'ponte_britanica',
    name: 'Ponte Britânica',
    subtitle: 'Grande canal oriental atravessado por imponente ponte medieval de pedra',
    x: 540,
    z: 40,
    radius: 165,
    themeColor: '#60A5FA',
    groundColor: '#94A3B8',
  },
  {
    id: 'castelo_real',
    name: 'Castelo Real',
    subtitle: 'Grande fortaleza medieval ao norte com muralhas transitáveis, pátio real e torres douradas',
    x: 0,
    z: -485,
    radius: 170,
    themeColor: '#EAB308',
    groundColor: '#64748B',
  },
];

// Estradas conectando todas as 7 regiões através do terreno contínuo
export const ROAD_POLYLINES: Point2D[][] = [
  // 1. Noroeste (Caverna) -> Centro (Palácio)
  [
    { x: -520, z: -435 },
    { x: -375, z: -295 },
    { x: -210, z: -155 },
    { x: 0, z: -20 },
  ],
  // 2. Nordeste (Vulcão borda oeste) -> Centro (Palácio)
  [
    { x: 350, z: -365 },
    { x: 225, z: -235 },
    { x: 115, z: -120 },
    { x: 0, z: -20 },
  ],
  // 3. Sudoeste (Fazenda Fria) -> Centro (Palácio)
  [
    { x: -495, z: 455 },
    { x: -335, z: 315 },
    { x: -165, z: 145 },
    { x: 0, z: -20 },
  ],
  // 4. Sudeste (Cachoeira) -> Centro (Palácio)
  [
    { x: 405, z: 465 },
    { x: 280, z: 315 },
    { x: 135, z: 140 },
    { x: 0, z: -20 },
  ],
  // 5. Centro (Palácio) -> Leste (Ponte Britânica)
  [
    { x: 0, z: -20 },
    { x: 215, z: 5 },
    { x: 425, z: 25 },
    { x: 540, z: -65 },
  ],
  // 6. Arco Leste via Ponte Britânica: Vulcão Sul -> Ponte -> Cachoeira
  [
    { x: 470, z: -315 },
    { x: 525, z: -175 },
    { x: 540, z: -65 },
    { x: 540, z: 145 },
    { x: 500, z: 295 },
    { x: 412, z: 465 },
  ],
  // 7. Estrada Perimetral Oeste: Caverna -> Fazenda Fria
  [
    { x: -535, z: -415 },
    { x: -555, z: -165 },
    { x: -540, z: 135 },
    { x: -505, z: 445 },
  ],
  // 8. Estrada Sul: Fazenda Fria -> Cachoeira Colorida
  [
    { x: -480, z: 468 },
    { x: -195, z: 540 },
    { x: 120, z: 545 },
    { x: 405, z: 475 },
  ],
  // 9. Passo Norte via Castelo Real: Caverna -> Castelo Real -> Vulcão
  [
    { x: -475, z: -435 },
    { x: -245, z: -420 },
    { x: 0, z: -415 },
    { x: 215, z: -410 },
    { x: 350, z: -375 },
  ],
  // 10. Avenida Real do Norte: Palácio Real -> Castelo Real
  [
    { x: 0, z: -20 },
    { x: 0, z: -185 },
    { x: 0, z: -340 },
    { x: 0, z: -485 },
  ],
];

// Grande canal oriental que corta o Leste sob a Ponte Britânica
export const EAST_CHANNEL_POLYLINE: Point2D[] = [
  { x: 155, z: 15 },
  { x: 345, z: 35 },
  { x: 540, z: 40 },
  { x: 760, z: 25 },
  { x: 960, z: 5 },
];

// Rio e lagoa da Cachoeira Colorida (SE -> oceano)
export const SE_RIVER_POLYLINE: Point2D[] = [
  { x: 468, z: 452 },
  { x: 555, z: 540 },
  { x: 675, z: 655 },
  { x: 840, z: 790 },
];

// Lago congelado na borda sudoeste da Fazenda Fria
export const SW_POND_CENTER: Point2D = { x: -595, z: 525 };

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iz: number, seed = MAP_SEED): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967295;
}

function valueNoise2D(x: number, z: number, seed = MAP_SEED): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const v00 = hash2D(ix, iz, seed);
  const v10 = hash2D(ix + 1, iz, seed);
  const v01 = hash2D(ix, iz + 1, seed);
  const v11 = hash2D(ix + 1, iz + 1, seed);

  const a = v00 + (v10 - v00) * ux;
  const b = v01 + (v11 - v01) * ux;
  return a + (b - a) * uz;
}

function fbm2D(x: number, z: number, octaves = 4, seed = MAP_SEED): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq, seed + i * 97) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

function ridged2D(x: number, z: number, octaves = 3, seed = MAP_SEED + 777): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq, seed + i * 131) * 2 - 1;
    const ridge = 1 - Math.abs(n);
    value += amp * ridge * ridge;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return value / norm;
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): {
  distSq: number;
  t: number;
} {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    return { distSq: wx * wx + wz * wz, t: 0 };
  }
  const t = clamp01((wx * vx + wz * vz) / lenSq);
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return { distSq: dx * dx + dz * dz, t };
}

function distanceToPolylines(px: number, pz: number, polylines: Point2D[][]): number {
  let minDistSq = Infinity;
  for (let p = 0; p < polylines.length; p++) {
    const line = polylines[p];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const { distSq } = distToSegmentSq(px, pz, a.x, a.z, b.x, b.z);
      if (distSq < minDistSq) minDistSq = distSq;
    }
  }
  return Math.sqrt(minDistSq);
}

function distanceToPolyline(px: number, pz: number, line: Point2D[]): { dist: number; progress: number } {
  let minDistSq = Infinity;
  let bestSeg = 0;
  let bestT = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const { distSq, t } = distToSegmentSq(px, pz, a.x, a.z, b.x, b.z);
    if (distSq < minDistSq) {
      minDistSq = distSq;
      bestSeg = i;
      bestT = t;
    }
  }
  const progress = (bestSeg + bestT) / Math.max(1, line.length - 1);
  return { dist: Math.sqrt(minDistSq), progress };
}

function computeIslandRadialMask(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const lobe =
    Math.cos(ang * 2 + 0.55) * 48 +
    Math.sin(ang * 4 - 0.85) * 78 +
    Math.cos(ang * 5 + 1.3) * 42 +
    Math.sin(ang * 7 - 2.1) * 28 +
    fbm2D(x * 0.0024, z * 0.0024, 4, MAP_SEED + 31) * 96;

  // Natural diagonal headlands behind the 4 outer corners without circular bulges
  const diagonalHeadland = Math.pow(Math.sin(ang * 2), 2) * 85;
  const coastRadius = 865 + lobe + diagonalHeadland;
  const distNorm = r / Math.max(460, coastRadius);
  return 1 - smoothstep(0.75, 1.06, distNorm);
}

export function sampleProceduralTerrain(x: number, z: number): ProceduralTerrainSample {
  if (x < -MAP_HALF - 40 || x > MAP_HALF + 40 || z < -MAP_HALF - 40 || z > MAP_HALF + 40) {
    return {
      height: OCEAN_FLOOR_Y,
      biome: 'ocean',
      roadFactor: 0,
      riverFactor: 1,
      islandMask: 0,
      magmaGlow: 0,
      r: 0.02,
      g: 0.35,
      b: 0.65,
    };
  }

  const islandMask = computeIslandRadialMask(x, z);
  const macroNoise = fbm2D(x * 0.0018, z * 0.0018, 4, MAP_SEED + 101);
  const detailNoise = fbm2D(x * 0.0075, z * 0.0075, 3, MAP_SEED + 202);
  const ridge = ridged2D(x * 0.0028, z * 0.0028, 3, MAP_SEED + 303);

  let h = lerp(OCEAN_FLOOR_Y, 4.5 + macroNoise * 9.5 + detailNoise * 1.9 + ridge * 6.5, islandMask);

  // 1. PALÁCIO REAL (CENTRO: 0, -20)
  const dPalace = Math.hypot(x - 0, z + 20);
  const palacePlateau = 1 - smoothstep(125, 220, dPalace);
  const palaceTargetY = 26.0 + detailNoise * 0.14 * (1 - smoothstep(95, 130, dPalace));
  h = lerp(h, palaceTargetY, palacePlateau);

  // 2. VULCÃO ATIVO (NORDESTE: 520, -480)
  const vx = x - 520;
  const vz = z + 480;
  const dVolcano = Math.hypot(vx, vz);
  const volcanoAngle = Math.atan2(vz, vx);
  const volcanoFlankNoise =
    Math.sin(volcanoAngle * 6 + 0.5) * 4.5 +
    ridged2D(x * 0.011, z * 0.011, 2, MAP_SEED + 505) * 7.5;
  const volcanoBody = 1 - smoothstep(42, 235, dVolcano);
  if (volcanoBody > 0.001) {
    const rimRadius = 46;
    let volcanoElev = 24;
    if (dVolcano <= rimRadius) {
      const craterT = smoothstep(14, rimRadius, dVolcano);
      volcanoElev = lerp(55.5, 85.0 + volcanoFlankNoise * 0.45, craterT);
    } else {
      const slopeT = 1 - smoothstep(rimRadius, 235, dVolcano);
      volcanoElev = 11.0 + Math.pow(slopeT, 1.35) * (74.0 + volcanoFlankNoise);
    }
    h = Math.max(h, volcanoElev) * (1 - volcanoBody * 0.25) + volcanoElev * (volcanoBody * 0.25);
    if (dVolcano < 95) {
      h = lerp(h, volcanoElev, smoothstep(95, 58, dVolcano));
    }
  }
  const volcanoInfluence = 1 - smoothstep(125, 225, dVolcano);
  const magmaFissure =
    dVolcano > 28 && dVolcano < 145
      ? Math.pow(
          clamp01(1 - Math.abs(Math.sin(volcanoAngle * 5 + Math.sin(dVolcano * 0.05) * 1.4)) * 2.8),
          2
        ) *
        (1 - smoothstep(95, 145, dVolcano))
      : 0;
  const craterGlow = dVolcano < 36 ? 1 - smoothstep(16, 36, dVolcano) : 0;
  const magmaGlow = clamp01(Math.max(craterGlow, magmaFissure * 0.85));

  // 3. CAVERNA ESQUECIDA (NOROESTE: -540, -460)
  const dCaveZone = Math.hypot(x + 540, z + 460);
  const dCavePeak = Math.hypot(x + 590, z + 530);
  const caveMountain = 1 - smoothstep(40, 195, dCavePeak);
  if (caveMountain > 0.001) {
    const peakHeight = 20 + caveMountain * (44 + ridge * 16 + detailNoise * 3.5);
    h = Math.max(h, peakHeight);
  }
  const dCaveFront = Math.hypot(x + 522, z + 440);
  const caveTerrace = 1 - smoothstep(42, 92, dCaveFront);
  if (caveTerrace > 0.001) {
    h = lerp(h, 19.5 + detailNoise * 0.35, caveTerrace);
  }
  // Subterranean walkable grotto canyon leading deep inside the mountain behind the entrance
  const caveGrottoSample = distToSegmentSq(x, z, -524, -446, -566, -514);
  const caveGrottoDist = Math.sqrt(caveGrottoSample.distSq);
  const caveGrottoCarve = 1 - smoothstep(14, 29, caveGrottoDist);
  if (caveGrottoCarve > 0.001) {
    h = lerp(h, 19.2 + detailNoise * 0.15, caveGrottoCarve);
  }
  const caveRockInfluence = Math.max(
    1 - smoothstep(115, 200, dCaveZone),
    smoothstep(24, 38, h) * 0.65
  );

  // 3B. CASTELO REAL (NORTE: 0, -485)
  const dCastle = Math.hypot(x, z + 485);
  const castlePlateau = 1 - smoothstep(100, 195, dCastle);
  if (castlePlateau > 0.001) {
    const castleTargetY = 29.0 + detailNoise * 0.12 * (1 - smoothstep(75, 110, dCastle));
    h = lerp(h, castleTargetY, castlePlateau);
  }

  // 4. FAZENDA FRIA (SUDOESTE: -500, 460)
  const dFarm = Math.hypot(x + 500, z - 460);
  const farmPad = 1 - smoothstep(75, 165, dFarm);
  const farmBaseHeight = 16.5 + macroNoise * 3.2 + detailNoise * 0.5;
  h = lerp(h, farmBaseHeight, farmPad * 0.88);
  if (dFarm < 95) {
    h = lerp(h, 16.5, 1 - smoothstep(55, 95, dFarm));
  }
  const snowNoise = fbm2D(x * 0.0045, z * 0.0045, 2, MAP_SEED + 709) * 42;
  const dSnowSW = Math.hypot(x + 480, z - 410) + snowNoise;
  const dSnowWest = Math.hypot(x + 470, z + 20) + snowNoise * 0.85;
  const dSnowNorth = Math.hypot(x + 120, z + 420) + snowNoise * 0.9;
  const swSnow = 1 - smoothstep(260, 390, dSnowSW);
  const westSnow = 1 - smoothstep(260, 390, dSnowWest);
  const northSnow = 1 - smoothstep(230, 345, dSnowNorth);
  // Keep volcano hot, cave peak rocky, and far southern sand beach warm
  const volcanoKeepOut = smoothstep(140, 260, dVolcano);
  const cavePeakKeepOut = smoothstep(90, 155, Math.hypot(x + 615, z + 555));
  const southBeachKeepOut = 1 - smoothstep(590, 690, z);
  const snowFactor = clamp01(
    Math.max(swSnow, westSnow, northSnow * 0.95) * volcanoKeepOut * cavePeakKeepOut * (z > 620 && x > -260 ? southBeachKeepOut : 1)
  );

  const dSwPond = Math.hypot(x - SW_POND_CENTER.x, z - SW_POND_CENTER.z);
  const swPondFactor = 1 - smoothstep(22, 42, dSwPond);
  if (swPondFactor > 0.001) {
    h = lerp(h, 15.8, swPondFactor);
  }

  // 5. CACHOEIRA COLORIDA (SUDESTE: 425, 470)
  const dCliff = Math.hypot(x - 535, z - 400);
  const seCliff = 1 - smoothstep(32, 118, dCliff);
  if (seCliff > 0.001) {
    const cliffH = 14 + seCliff * (36 + ridge * 9);
    h = Math.max(h, cliffH);
  }
  const dWaterfallOverlook = Math.hypot(x - 412, z - 476);
  const overlookBlend = 1 - smoothstep(34, 82, dWaterfallOverlook);
  if (overlookBlend > 0.001) {
    h = lerp(h, 6.2 + detailNoise * 0.25, overlookBlend);
  }

  const dLagoon = Math.hypot(x - 472, z - 452);
  const lagoonCarve = 1 - smoothstep(24, 52, dLagoon);
  const seRiverSample = distanceToPolyline(x, z, SE_RIVER_POLYLINE);
  const seRiverWidth = lerp(24, 38, seRiverSample.progress);
  const seRiverCarve = 1 - smoothstep(seRiverWidth * 0.45, seRiverWidth, seRiverSample.dist);

  // 6. PONTE BRITÂNICA (LESTE: 540, 40)
  const eastChannelSample = distanceToPolyline(x, z, EAST_CHANNEL_POLYLINE);
  const eastChannelWidth = lerp(26, 48, eastChannelSample.progress);
  const eastChannelCarve = 1 - smoothstep(eastChannelWidth * 0.48, eastChannelWidth, eastChannelSample.dist);

  const dNorthBank = Math.hypot(x - 540, z + 52);
  const dSouthBank = Math.hypot(x - 540, z - 132);
  const bankFlatten = Math.max(
    1 - smoothstep(26, 62, dNorthBank),
    1 - smoothstep(26, 62, dSouthBank)
  );
  if (bankFlatten > 0.001) {
    h = lerp(h, 7.2, bankFlatten);
  }

  const riverFactor = clamp01(Math.max(lagoonCarve, seRiverCarve, eastChannelCarve));
  if (riverFactor > 0.001) {
    const riverbedY = WATER_LEVEL - 3.6;
    h = lerp(h, riverbedY, riverFactor);
  }

  // 7. ROAD NETWORK
  const roadDist = distanceToPolylines(x, z, ROAD_POLYLINES);
  const onBridgeWater = riverFactor > 0.35;
  const roadFactor = onBridgeWater ? 0 : 1 - smoothstep(5.5, 11.5, roadDist);
  if (roadFactor > 0.001 && h > WATER_LEVEL + 0.8) {
    const smoothRoadY = h - detailNoise * 0.9;
    h = lerp(h, smoothRoadY, roadFactor * 0.65);
  }

  // BIOME & STYLIZED FORTNITE sRGB VERTEX COLOR BLENDING
  let biome: TerrainBiome = 'grass';
  const meadowMix = clamp01(detailNoise * 0.5 + 0.5);
  let r = lerp(0.15, 0.27, meadowMix);
  let g = lerp(0.54, 0.72, meadowMix);
  let b = lerp(0.16, 0.22, meadowMix);

  const seLush = 1 - smoothstep(90, 210, Math.hypot(x - 430, z - 465));
  if (seLush > 0.01) {
    r = lerp(r, 0.11, seLush * 0.45);
    g = lerp(g, 0.68, seLush * 0.35);
    b = lerp(b, 0.38, seLush * 0.55);
  }

  const rockSlopeCue = smoothstep(25, 42, h) * 0.65 + smoothstep(0.62, 0.82, ridge) * 0.45;
  const rockFactor = clamp01(Math.max(rockSlopeCue, caveRockInfluence * 0.92, seCliff * 0.95));

  if (rockFactor > 0.02) {
    const rr = lerp(0.35, 0.47, meadowMix);
    const rg = lerp(0.38, 0.50, meadowMix);
    const rb = lerp(0.43, 0.56, meadowMix);
    r = lerp(r, rr, rockFactor);
    g = lerp(g, rg, rockFactor);
    b = lerp(b, rb, rockFactor);
    if (rockFactor > 0.55) biome = 'rock';
  }

  if (snowFactor > 0.02) {
    const sr = lerp(0.84, 0.96, meadowMix);
    const sg = lerp(0.90, 0.98, meadowMix);
    const sb = lerp(0.95, 1.0, meadowMix);
    r = lerp(r, sr, snowFactor * (1 - rockFactor * 0.22));
    g = lerp(g, sg, snowFactor * (1 - rockFactor * 0.22));
    b = lerp(b, sb, snowFactor * (1 - rockFactor * 0.22));
    if (snowFactor > 0.45) biome = 'snow';
  }

  if (swPondFactor > 0.25) {
    r = lerp(r, 0.54, swPondFactor * 0.8);
    g = lerp(g, 0.84, swPondFactor * 0.8);
    b = lerp(b, 0.98, swPondFactor * 0.8);
    biome = 'snow';
  }

  if (volcanoInfluence > 0.02) {
    const vr = lerp(0.14, 0.23, meadowMix);
    const vg = lerp(0.12, 0.19, meadowMix);
    const vb = lerp(0.14, 0.20, meadowMix);
    r = lerp(r, vr, volcanoInfluence);
    g = lerp(g, vg, volcanoInfluence);
    b = lerp(b, vb, volcanoInfluence);
    if (volcanoInfluence > 0.4) biome = 'volcanic';
  }

  if (magmaGlow > 0.02) {
    r = lerp(r, 1.0, magmaGlow);
    g = lerp(g, 0.34, magmaGlow);
    b = lerp(b, 0.03, magmaGlow);
    biome = 'volcanic';
  }

  if (dPalace < 110) {
    const courtyardStone = smoothstep(82, 42, dPalace) * 0.55;
    r = lerp(r, 0.58, courtyardStone);
    g = lerp(g, 0.62, courtyardStone);
    b = lerp(b, 0.67, courtyardStone);
  }

  if (dCastle < 105) {
    const castleStone = smoothstep(86, 44, dCastle) * 0.65;
    r = lerp(r, 0.54, castleStone);
    g = lerp(g, 0.58, castleStone);
    b = lerp(b, 0.64, castleStone);
  }

  if (roadFactor > 0.02 && h > WATER_LEVEL + 0.5) {
    const roadR = snowFactor > 0.5 ? 0.58 : 0.65;
    const roadG = snowFactor > 0.5 ? 0.60 : 0.52;
    const roadB = snowFactor > 0.5 ? 0.64 : 0.34;
    r = lerp(r, roadR, roadFactor * 0.88);
    g = lerp(g, roadG, roadFactor * 0.88);
    b = lerp(b, roadB, roadFactor * 0.88);
    if (roadFactor > 0.45) biome = 'road';
  }

  if (h < WATER_LEVEL + 3.8) {
    const sandBlend = clamp01(1 - smoothstep(WATER_LEVEL + 0.2, WATER_LEVEL + 3.8, h));
    const sandWeight = volcanoInfluence > 0.5 ? sandBlend * 0.35 : sandBlend;
    const sandR = volcanoInfluence > 0.5 ? 0.22 : 0.91;
    const sandG = volcanoInfluence > 0.5 ? 0.20 : 0.79;
    const sandB = volcanoInfluence > 0.5 ? 0.21 : 0.50;
    r = lerp(r, sandR, sandWeight);
    g = lerp(g, sandG, sandWeight);
    b = lerp(b, sandB, sandWeight);
    if (h >= WATER_LEVEL - 0.1 && sandWeight > 0.42 && volcanoInfluence < 0.5) {
      biome = 'sand';
    }
  }

  if (h < WATER_LEVEL - 0.1) {
    biome = 'ocean';
    const depthMix = clamp01((WATER_LEVEL - h) / 6.0);
    r = lerp(0.55, 0.03, depthMix);
    g = lerp(0.72, 0.30, depthMix);
    b = lerp(0.55, 0.54, depthMix);
  }

  return {
    height: h,
    biome,
    roadFactor,
    riverFactor,
    islandMask,
    magmaGlow,
    r,
    g,
    b,
  };
}

export function getProceduralGroundHeight(x: number, z: number): number {
  return sampleProceduralTerrain(x, z).height;
}
