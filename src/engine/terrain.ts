import * as THREE from 'three';
import { MAP_HALF, POIS } from '../data/catalog';
import {
  createAnimatedWaterMaterial,
  createStylizedMaterial,
  createTwoToneGrassPBR,
} from './celMaterials';

export const WATER_LEVEL = -0.5;

function hash2D(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  return (
    smoothNoise(x * 0.0032, z * 0.0032) * 0.65 +
    smoothNoise(x * 0.0085, z * 0.0085) * 0.25 +
    smoothNoise(x * 0.02, z * 0.02) * 0.1
  );
}

function dist2(x1: number, z1: number, x2: number, z2: number): number {
  const dx = x1 - x2;
  const dz = z1 - z2;
  return Math.sqrt(dx * dx + dz * dz);
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq <= 0.0001) return dist2(px, pz, ax, az);
  const t = THREE.MathUtils.clamp(((px - ax) * abx + (pz - az) * abz) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return dist2(px, pz, cx, cz);
}

export const ROAD_SEGMENTS: Array<[number, number, number, number]> = [
  [-80, -60, -480, -700],
  [-80, -60, -640, 480],
  [-80, -60, 560, 600],
  [-80, -60, 680, -580],
  [-480, -700, 680, -580],
  [-640, 480, 560, 600],
  [680, -580, 165, -835],
  [165, -835, 170, -230],
];

export interface MountainPeakSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export const MOUNTAIN_PEAKS: MountainPeakSpec[] = [
  { id: 'mt_norte', name: 'Pico Norte Real', x: -45, z: -1160, radius: 195, height: 98 },
  { id: 'mt_rubi', name: 'Monte Rubi', x: 520, z: -1040, radius: 190, height: 92 },
  { id: 'mt_glacial', name: 'Pico Glacial Oeste', x: -940, z: -840, radius: 205, height: 104 },
  { id: 'mt_cachoeira', name: 'Serra da Cachoeira', x: -1060, z: 110, radius: 185, height: 88 },
  { id: 'mt_esmeralda', name: 'Monte Esmeralda', x: -850, z: 960, radius: 200, height: 95 },
  { id: 'mt_sul', name: 'Cume Sul', x: 110, z: 1080, radius: 190, height: 86 },
  { id: 'mt_trovao', name: 'Pico do Trovão', x: 1020, z: 860, radius: 195, height: 100 },
  { id: 'mt_leste', name: 'Cordilheira Leste', x: 1140, z: -360, radius: 185, height: 90 },
];

// 4 Winding Rivers carving across the 3200m island
export const RIVER_PATHS: Array<{ points: Array<[number, number]>; halfWidth: number }> = [
  {
    // 1. Rio Azul: drains from Cachoeira Colorida (-585, 480) past road bridge (-360, 210) to West Coast
    halfWidth: 26,
    points: [
      [-585, 480],
      [-480, 410],
      [-395, 315],
      [-360, 210],
      [-430, 80],
      [-620, -45],
      [-940, -140],
      [-1490, -240],
    ],
  },
  {
    // 2. Rio Esmeralda: winds from North Coast east of Fazenda, past bridge (170, -230) down to Pântano & South Coast
    halfWidth: 28,
    points: [
      [-140, -1480],
      [-180, -1040],
      [-130, -640],
      [60, -370],
      [170, -230],
      [185, 40],
      [255, 290],
      [350, 520],
      [485, 760],
      [680, 1460],
    ],
  },
  {
    // 3. Rio Dourado: winds from East Coast north of Deserto into Rio Esmeralda junction at (255, 290)
    halfWidth: 24,
    points: [
      [1480, -160],
      [1120, -110],
      [780, 45],
      [490, 195],
      [255, 290],
    ],
  },
  {
    // 4. Rio Prata: winds from South Coast past south road bridge (110, 556) into Rio Esmeralda
    halfWidth: 22,
    points: [
      [-190, 1460],
      [-120, 1080],
      [-15, 780],
      [110, 556],
      [240, 460],
      [350, 520],
    ],
  },
];

export interface BridgeSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
}

// 4 Wooden Bridges placed over river crossings along the main highway network
export const BRIDGE_CROSSINGS: BridgeSpec[] = [
  {
    id: 'bridge_west',
    x: -360,
    z: 210,
    yaw: Math.atan2(-640 - -80, 480 - -60),
    length: 66,
    width: 14,
  },
  {
    id: 'bridge_northeast',
    x: 170,
    z: -230,
    yaw: Math.atan2(680 - -80, -580 - -60),
    length: 68,
    width: 14,
  },
  {
    id: 'bridge_southeast',
    x: 255,
    z: 290,
    yaw: Math.atan2(560 - -80, 600 - -60),
    length: 68,
    width: 14,
  },
  {
    id: 'bridge_south',
    x: 110,
    z: 556,
    yaw: Math.atan2(560 - -640, 600 - 480),
    length: 62,
    width: 14,
  },
];

export function distanceToRoad(x: number, z: number): number {
  let minD = 9999;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = ROAD_SEGMENTS[i];
    const d = distToSegment(x, z, ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function distanceToRiver(x: number, z: number): { dist: number; halfWidth: number } {
  let minD = 9999;
  let hw = 26;
  for (let r = 0; r < RIVER_PATHS.length; r++) {
    const river = RIVER_PATHS[r];
    for (let i = 0; i < river.points.length - 1; i++) {
      const [ax, az] = river.points[i];
      const [bx, bz] = river.points[i + 1];
      const d = distToSegment(x, z, ax, az, bx, bz);
      if (d < minD) {
        minD = d;
        hw = river.halfWidth;
      }
    }
  }
  return { dist: minD, halfWidth: hw };
}

export function isInDesertBiome(x: number, z: number): boolean {
  return dist2(x, z, 1110, 260) < 255;
}

export function groundHeightAt(x: number, z: number): number {
  const radial = Math.sqrt(x * x + z * z);
  const islandMask = THREE.MathUtils.clamp(1 - Math.pow(radial / 1490, 4.4), 0, 1);
  if (islandMask <= 0.001) {
    return -5.8;
  }

  // Rolling hills, valleys, ridges & natural undulations everywhere (nothing flat)
  const hillBase = fbm(x + 350, z + 350) * 26;
  const valleyWave = Math.sin(x * 0.0065) * Math.cos(z * 0.0065) * 7.5;
  let h = 5.4 + hillBase + valleyWave;

  // Gentle scenic ridges on outer countryside
  const dCenter = dist2(x, z, 0, 0);
  if (dCenter > 360 && dCenter < 1280) {
    const ridgeNoise = smoothNoise(x * 0.0046 + 12, z * 0.0046 - 7);
    if (ridgeNoise > 0.56) {
      const mT = THREE.MathUtils.smoothstep(ridgeNoise, 0.56, 0.94);
      h += mT * 36;
    }
  }

  // Scenic natural impact craters & basins
  for (const [cx, cz, cr, depth] of [
    [-310, 320, 95, 11],
    [410, -240, 105, 12],
    [320, 920, 88, 10],
  ]) {
    const dc = dist2(x, z, cx, cz);
    if (dc < cr) {
      const rim = Math.sin((dc / cr) * Math.PI);
      const bowl = 1 - THREE.MathUtils.smoothstep(dc, 0, cr * 0.65);
      h += rim * 7.5 - bowl * depth;
    }
  }

  // 8 Giant Sculpted Alpine Mountains (86m - 104m peaks with walkable ridges)
  for (let i = 0; i < MOUNTAIN_PEAKS.length; i++) {
    const mt = MOUNTAIN_PEAKS[i];
    const dm = dist2(x, z, mt.x, mt.z);
    if (dm < mt.radius) {
      const falloff = 1 - dm / mt.radius;
      const crag = 0.88 + smoothNoise(x * 0.022 + i * 7, z * 0.022 - i * 5) * 0.24;
      const peakLift = Math.pow(falloff, 1.45) * mt.height * crag;
      h = Math.max(h, 6 + peakLift);
    }
  }

  // 1. Torres Inglesas (-80, -60) - flat grand urban plateau
  const dTorres = dist2(x, z, -80, -60);
  if (dTorres < 255) {
    const t = THREE.MathUtils.smoothstep(255 - dTorres, 0, 75);
    h = THREE.MathUtils.lerp(h, 8.2, t);
  }

  // 2. Cachoeira Colorida (-640, 480) - 80m Cliff + Midgärd Summit Arena (-690, 480) + Walkable Trail!
  const dCachoeira = dist2(x, z, -640, 480);
  if (dCachoeira < 325) {
    const inLagoon = dist2(x, z, -602, 480);
    const inCaveAlcove = x >= -698 && x <= -646 && Math.abs(z - 480) < 28;
    const dArena = dist2(x, z, -690, 480);
    const dRamp = distToSegment(x, z, -590, 385, -678, 450);
    let targetH = 3.4;

    if (inCaveAlcove && dArena > 34) {
      targetH = 2.0;
    } else if (dArena < 36) {
      targetH = 82.0;
    } else if (dRamp < 18) {
      const rampFrac = THREE.MathUtils.clamp((-590 - x) / 88, 0, 1);
      targetH = THREE.MathUtils.lerp(4.2, 82.0, rampFrac);
    } else if (inLagoon < 88) {
      const deepFactor = THREE.MathUtils.smoothstep(88 - inLagoon, 0, 32);
      targetH = THREE.MathUtils.lerp(3.2, -3.6, deepFactor);
    } else if (x < -658) {
      const rise = THREE.MathUtils.clamp((-658 - x) / 36, 0, 1);
      targetH = 4 + rise * 78;
    } else {
      targetH = 3.4 + smoothNoise(x * 0.025, z * 0.025) * 2.2;
    }

    const t = THREE.MathUtils.smoothstep(325 - dCachoeira, 0, 72);
    h = THREE.MathUtils.lerp(h, targetH, t);
  }

  // 3. Fazenda Fria (-480, -700) - wide rolling snowy/grass farmland
  const dFazenda = dist2(x, z, -480, -700);
  if (dFazenda < 260) {
    const t = THREE.MathUtils.smoothstep(260 - dFazenda, 0, 75);
    const rolling = 13.5 + Math.sin(x * 0.02) * 1.1 + Math.cos(z * 0.02) * 1.1;
    h = THREE.MathUtils.lerp(h, rolling, t);
  }

  // 3B. Castelo Real (165, -835) - elevated stone plateau with grand approach ramp
  const dCastelo = dist2(x, z, 165, -835);
  if (dCastelo < 235) {
    const t = THREE.MathUtils.smoothstep(235 - dCastelo, 0, 88);
    h = THREE.MathUtils.lerp(h, 14.0, t);
  }

  // 4. Pântano Sombrio (560, 600) - low flooded marsh basin
  const dPantano = dist2(x, z, 560, 600);
  if (dPantano < 265) {
    const t = THREE.MathUtils.smoothstep(265 - dPantano, 0, 72);
    h = THREE.MathUtils.lerp(h, 2.0 + smoothNoise(x * 0.03, z * 0.03) * 1.0, t);
  }

  // 5. Vulcão Ativo (680, -580) - colossal mountain crater
  const dVulcao = dist2(x, z, 680, -580);
  if (dVulcao < 305) {
    if (dVulcao < 72) {
      h = Math.max(h, 40);
    } else if (dVulcao < 104) {
      const rimFactor = 1 - Math.abs(dVulcao - 86) / 20;
      h = Math.max(h, 70 + rimFactor * 12);
    } else {
      const slope = 1 - THREE.MathUtils.clamp((dVulcao - 98) / 205, 0, 1);
      h = Math.max(h, 8 + Math.pow(slope, 1.35) * 64);
    }
  }

  // 6. Deserto Ardente (1110, 260) - rolling orange sand dunes
  const dDeserto = dist2(x, z, 1110, 260);
  if (dDeserto < 260) {
    const t = THREE.MathUtils.smoothstep(260 - dDeserto, 0, 65);
    const dune = 9.0 + Math.sin(x * 0.028) * 3.2 + Math.cos(z * 0.024) * 2.6;
    h = THREE.MathUtils.lerp(h, dune, t);
  }

  // Carve the 4 winding rivers cleanly below WATER_LEVEL (-0.5)
  const { dist: dRiver, halfWidth } = distanceToRiver(x, z);
  const bankOuter = halfWidth + 24;
  if (dRiver < bankOuter && dVulcao > 220 && dTorres > 175 && dDeserto > 240 && dCastelo > 180) {
    const carve = THREE.MathUtils.smoothstep(bankOuter - dRiver, 0, bankOuter - halfWidth * 0.35);
    const riverBedY = dRiver < halfWidth * 0.65 ? -3.0 : -1.2;
    h = THREE.MathUtils.lerp(h, riverBedY, carve);
  }

  return h * islandMask - (1 - islandMask) * 5.8;
}

/**
 * Returns horizontal terrain gradient (downhill vector + steepness magnitude).
 * Used for realistic uphill climb slowdown and steep cliff sliding.
 */
export function terrainSlopeAt(x: number, z: number): {
  slope: number;
  downX: number;
  downZ: number;
} {
  const eps = 1.6;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);
  const dhdx = (hR - hL) / (eps * 2);
  const dhdz = (hU - hD) / (eps * 2);
  const slope = Math.hypot(dhdx, dhdz);
  if (slope < 0.001) {
    return { slope: 0, downX: 0, downZ: 0 };
  }
  return {
    slope,
    downX: -dhdx / slope,
    downZ: -dhdz / slope,
  };
}

export function isInWaterAt(x: number, z: number): boolean {
  const gy = groundHeightAt(x, z);
  if (gy < WATER_LEVEL - 0.12) return true;
  if (dist2(x, z, -602, 480) < 82) return true;
  return false;
}

export function getCurrentPOIName(x: number, z: number): string {
  if (dist2(x, z, -690, 480) < 40) return 'Arena de Midgärd';
  for (const poi of POIS) {
    if (dist2(x, z, poi.x, poi.z) <= poi.radius) {
      return poi.name;
    }
  }
  for (const mt of MOUNTAIN_PEAKS) {
    if (dist2(x, z, mt.x, mt.z) < mt.radius * 0.65) {
      return mt.name;
    }
  }
  if (isInDesertBiome(x, z)) return 'Deserto Ardente';
  const radial = Math.sqrt(x * x + z * z);
  if (radial > 1300) return 'Praia da Ilha';
  if (distanceToRiver(x, z).dist < 32) return 'Margem do Rio';
  if (distanceToRoad(x, z) < 16) return 'Rodovia da Ilha';
  return 'Floresta Verde';
}

export function getCurrentPOIId(x: number, z: number): string | null {
  for (const poi of POIS) {
    if (dist2(x, z, poi.x, poi.z) <= poi.radius) {
      return poi.id;
    }
  }
  return null;
}

export function buildIslandTerrain(maxAnisotropy = 4): {
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
} {
  const segs = 220;
  const geo = new THREE.PlaneGeometry(MAP_HALF * 2.35, MAP_HALF * 2.35, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const radial = Math.sqrt(x * x + z * z);
    const dTorres = dist2(x, z, -80, -60);
    const dCachoeira = dist2(x, z, -640, 480);
    const dFazenda = dist2(x, z, -480, -700);
    const dCastelo = dist2(x, z, 165, -835);
    const dPantano = dist2(x, z, 560, 600);
    const dVulcao = dist2(x, z, 680, -580);
    const dDeserto = dist2(x, z, 1110, 260);
    const dRoad = distanceToRoad(x, z);
    const { dist: dRiver, halfWidth } = distanceToRiver(x, z);
    const grassPatch = smoothNoise(x * 0.028, z * 0.028);

    if (y < 1.35 && radial > 1230) {
      c.set('#FEF3C7');
    } else if (dRiver < halfWidth + 10 && y < 1.6) {
      c.set('#E2C78B');
    } else if (dRoad < 11 && y > 1.2 && dVulcao > 110 && dRiver > halfWidth + 4 && y < 44) {
      c.set(dRoad < 2.0 ? '#FFD400' : '#0F172A');
    } else if (dRoad < 14.5 && y > 1.2 && dVulcao > 110 && dRiver > halfWidth + 4 && y < 44) {
      c.set('#64748B');
    } else if (dVulcao < 72) {
      c.set('#C2410C');
    } else if (dVulcao < 275) {
      c.set(y > 52 ? '#09090B' : '#3F3F46');
    } else if (dCastelo < 145) {
      c.set(dCastelo < 82 ? '#CBD5E1' : grassPatch > 0.45 ? '#22C55E' : '#16A34A');
    } else if (y > 68 && dCachoeira > 120) {
      c.set('#FFFFFF'); // Crisp alpine snow-capped summits
    } else if (y > 42 && dCachoeira > 120) {
      c.set(grassPatch > 0.5 ? '#64748B' : '#475569'); // Steep rocky mountain slopes
    } else if (dDeserto < 255) {
      c.set(grassPatch > 0.45 ? '#F59E0B' : '#D97706');
    } else if (dTorres < 250) {
      c.set(dTorres < 92 ? '#475569' : grassPatch > 0.35 ? '#FFFFFF' : '#E0F2FE');
    } else if (dFazenda < 250) {
      c.set(grassPatch > 0.48 ? '#F8FAFC' : '#16A34A');
    } else if (dPantano < 260) {
      c.set(grassPatch > 0.5 ? '#14532D' : '#166534');
    } else if (dCachoeira < 310) {
      c.set(y > 68 ? '#475569' : y > 24 ? '#334155' : '#16A34A');
    } else {
      c.set(grassPatch > 0.5 ? '#22A000' : '#2FB800');
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const grassPBR = createTwoToneGrassPBR(maxAnisotropy);
  const terrainMat = createStylizedMaterial(0xffffff, {
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    map: grassPBR.map,
    bumpMap: grassPBR.bumpMap,
    bumpScale: 0.16,
    rimStrength: 0.04,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;

  const waterGeo = new THREE.PlaneGeometry(6400, 6400, 64, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, createAnimatedWaterMaterial());
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;

  return { terrainMesh, waterMesh };
}
