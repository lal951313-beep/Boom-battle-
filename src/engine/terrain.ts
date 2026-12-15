import * as THREE from 'three';
import { MAP_HALF, MAP_SIZE, POIS } from '../data/catalog';
import { createAnimatedWaterMaterial } from './celMaterials';
import {
  MAP_SEED,
  OCEAN_FLOOR_Y,
  ROAD_POLYLINES,
  TerrainBiome,
  WATER_LEVEL,
  getProceduralGroundHeight,
  sampleProceduralTerrain,
} from './proceduralTerrain';

export { WATER_LEVEL, MAP_SEED };

const TERRAIN_SEGMENTS = 224;
const GRID_RES = 384;
const MINIMAP_RES = 384;

export interface LoadedGlbMapData {
  mapRoot: THREE.Group;
  minimapUrl: string;
}

let cachedMapPromise: Promise<LoadedGlbMapData> | null = null;
let heightGrid: Float32Array | null = null;
let cachedMinimapUrl: string | null = null;
let mapBaked = false;

function worldToGridCoord(v: number, res: number): number {
  return ((v + MAP_HALF) / (MAP_HALF * 2)) * (res - 1);
}

function gridCoordToWorld(idx: number, res: number): number {
  return (idx / (res - 1)) * (MAP_HALF * 2) - MAP_HALF;
}

function clampGridIndex(i: number, res: number): number {
  return i < 0 ? 0 : i >= res ? res - 1 : i;
}

function createMicroDetailPBR(
  kind: 'grass' | 'rock' | 'sand' | 'snow' | 'volcanic' | 'road',
  maxAnisotropy: number
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  let rngState = 1337 + kind.length * 91;
  const rand = () => {
    rngState = (rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  ctx.fillStyle = '#EFEFEF';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  if (kind === 'grass') {
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 8;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(18,75,20,0.07)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rand() > 0.5 ? '#969696' : '#6A6A6A';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (kind === 'rock') {
    for (let i = 0; i < 260; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 5 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(30,41,59,0.09)';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rand() > 0.5 ? '#A2A2A2' : '#5E5E5E';
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (kind === 'sand') {
    for (let y = 0; y < size; y += 12) {
      ctx.strokeStyle = y % 24 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(180,130,60,0.07)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(84, y + 3, 172, y - 3, size, y);
      ctx.stroke();

      bCtx.strokeStyle = y % 24 === 0 ? '#969696' : '#6A6A6A';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.bezierCurveTo(84, y + 3, 172, y - 3, size, y);
      bCtx.stroke();
    }
  } else if (kind === 'snow') {
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 3 + rand() * 7;
      ctx.fillStyle = rand() > 0.35 ? 'rgba(255,255,255,0.16)' : 'rgba(186,230,253,0.12)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rand() > 0.5 ? '#969696' : '#6C6C6C';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (kind === 'volcanic') {
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 10;
      ctx.fillStyle = rand() > 0.85 ? 'rgba(255,140,40,0.14)' : 'rgba(15,15,20,0.14)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rand() > 0.5 ? '#A6A6A6' : '#4A4A4A';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2.5 + rand() * 5.5;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(105,72,38,0.09)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = rand() > 0.5 ? '#9C9C9C' : '#626262';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(140, 140);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = maxAnisotropy;
  map.generateMipmaps = true;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(140, 140);
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.generateMipmaps = true;

  return { map, bumpMap };
}

function createTerrainMaterials(maxAnisotropy: number): THREE.MeshStandardMaterial[] {
  const grassTex = createMicroDetailPBR('grass', maxAnisotropy);
  const rockTex = createMicroDetailPBR('rock', maxAnisotropy);
  const sandTex = createMicroDetailPBR('sand', maxAnisotropy);
  const snowTex = createMicroDetailPBR('snow', maxAnisotropy);
  const volcanicTex = createMicroDetailPBR('volcanic', maxAnisotropy);
  const roadTex = createMicroDetailPBR('road', maxAnisotropy);

  return [
    // 0: Grass
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: grassTex.map,
      bumpMap: grassTex.bumpMap,
      bumpScale: 0.14,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.78,
    }),
    // 1: Rock & Cliff Slate
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.16,
      roughness: 0.9,
      metalness: 0.04,
      envMapIntensity: 0.72,
    }),
    // 2: Coastal Sand
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: sandTex.map,
      bumpMap: sandTex.bumpMap,
      bumpScale: 0.12,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.85,
    }),
    // 3: Snow & Ice
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: snowTex.map,
      bumpMap: snowTex.bumpMap,
      bumpScale: 0.12,
      roughness: 0.44,
      metalness: 0.05,
      envMapIntensity: 1.1,
    }),
    // 4: Volcanic Basalt & Obsidian
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: volcanicTex.map,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 0.24,
      roughness: 0.74,
      metalness: 0.16,
      envMapIntensity: 0.9,
    }),
    // 5: Roads & Cobblestone Trails
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: roadTex.map,
      bumpMap: roadTex.bumpMap,
      bumpScale: 0.16,
      roughness: 0.8,
      metalness: 0.03,
      envMapIntensity: 0.82,
    }),
  ];
}

function biomeToMaterialIndex(biome: TerrainBiome): number {
  switch (biome) {
    case 'rock':
      return 1;
    case 'sand':
    case 'ocean':
      return 2;
    case 'snow':
      return 3;
    case 'volcanic':
      return 4;
    case 'road':
      return 5;
    case 'grass':
    default:
      return 0;
  }
}

function ensureHeightGridBaked(): Float32Array {
  if (heightGrid) return heightGrid;
  const grid = new Float32Array(GRID_RES * GRID_RES);
  for (let gz = 0; gz < GRID_RES; gz++) {
    const wz = gridCoordToWorld(gz, GRID_RES);
    for (let gx = 0; gx < GRID_RES; gx++) {
      const wx = gridCoordToWorld(gx, GRID_RES);
      grid[gz * GRID_RES + gx] = getProceduralGroundHeight(wx, wz);
    }
  }
  heightGrid = grid;
  return grid;
}

function bakeProceduralMinimapUrl(): string {
  if (cachedMinimapUrl) return cachedMinimapUrl;

  const img = new Uint8ClampedArray(MINIMAP_RES * MINIMAP_RES * 4);
  for (let mz = 0; mz < MINIMAP_RES; mz++) {
    const wz = gridCoordToWorld(mz, MINIMAP_RES);
    for (let mx = 0; mx < MINIMAP_RES; mx++) {
      const wx = gridCoordToWorld(mx, MINIMAP_RES);
      const s = sampleProceduralTerrain(wx, wz);
      const off = (mz * MINIMAP_RES + mx) * 4;

      if (s.height < WATER_LEVEL - 0.08) {
        const shallow = THREE.MathUtils.clamp(1 - (WATER_LEVEL - s.height) / 4.2, 0, 1);
        img[off] = Math.round(3 + shallow * 18);
        img[off + 1] = Math.round(105 + shallow * 95);
        img[off + 2] = Math.round(170 + shallow * 65);
        img[off + 3] = 255;
        continue;
      }

      const hL = getProceduralGroundHeight(wx - 6, wz);
      const hU = getProceduralGroundHeight(wx, wz - 6);
      const shade = THREE.MathUtils.clamp(0.92 + (s.height - hL) * 0.025 + (s.height - hU) * 0.02, 0.72, 1.2);

      let r = s.r * 255 * shade;
      let g = s.g * 255 * shade;
      let b = s.b * 255 * shade;

      if (Math.abs(wx) < 68 && Math.abs(wz + 20) < 68) {
        if (Math.abs(wx) > 54 || Math.abs(wz + 20) > 54) {
          r = 215;
          g = 222;
          b = 232;
        }
      }

      if (Math.abs(wx) < 60 && Math.abs(wz + 485) < 60) {
        if (Math.abs(wx) > 48 || Math.abs(wz + 485) > 48) {
          r = 234;
          g = 179;
          b = 8;
        }
      }

      if (Math.abs(wx - 540) <= 10 && wz >= -42 && wz <= 122) {
        r = 226;
        g = 232;
        b = 240;
      }

      img[off] = Math.min(255, Math.max(0, Math.round(r)));
      img[off + 1] = Math.min(255, Math.max(0, Math.round(g)));
      img[off + 2] = Math.min(255, Math.max(0, Math.round(b)));
      img[off + 3] = 255;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = MINIMAP_RES;
  canvas.height = MINIMAP_RES;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.putImageData(new ImageData(img, MINIMAP_RES, MINIMAP_RES), 0, 0);

  ctx.strokeStyle = 'rgba(235, 205, 145, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const line of ROAD_POLYLINES) {
    ctx.beginPath();
    line.forEach((pt, idx) => {
      const px = worldToGridCoord(pt.x, MINIMAP_RES);
      const pz = worldToGridCoord(pt.z, MINIMAP_RES);
      if (idx === 0) ctx.moveTo(px, pz);
      else ctx.lineTo(px, pz);
    });
    ctx.stroke();
  }

  const url = canvas.toDataURL('image/png');
  cachedMinimapUrl = url;
  return url;
}

function buildProceduralIslandRoot(maxAnisotropy: number): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ProceduralBritishIslandRoot';

  const geo = new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const colors = new Float32Array(vertCount * 3);
  const vertBiomes = new Uint8Array(vertCount);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < vertCount; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const s = sampleProceduralTerrain(vx, vz);
    posAttr.setY(i, s.height);
    tmpCol.setRGB(s.r, s.g, s.b, THREE.SRGBColorSpace);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
    vertBiomes[i] = biomeToMaterialIndex(s.biome);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const srcIndex = geo.index;
  if (srcIndex) {
    const buckets: number[][] = [[], [], [], [], [], []];
    const triCount = Math.floor(srcIndex.count / 3);
    for (let t = 0; t < triCount; t++) {
      const i0 = srcIndex.getX(t * 3);
      const i1 = srcIndex.getX(t * 3 + 1);
      const i2 = srcIndex.getX(t * 3 + 2);
      const b0 = vertBiomes[i0];
      const b1 = vertBiomes[i1];
      const b2 = vertBiomes[i2];
      let matIdx = b0;
      if (b1 === b2) matIdx = b1;
      else if (b0 === b2) matIdx = b0;
      else if (b0 === 5 || b1 === 5 || b2 === 5) matIdx = 5;
      else if (b0 === 4 || b1 === 4 || b2 === 4) matIdx = 4;
      buckets[matIdx].push(i0, i1, i2);
    }

    const sortedIndices = new Uint32Array(triCount * 3);
    geo.clearGroups();
    let offset = 0;
    for (let m = 0; m < buckets.length; m++) {
      const list = buckets[m];
      if (list.length === 0) continue;
      for (let k = 0; k < list.length; k++) {
        sortedIndices[offset + k] = list[k];
      }
      geo.addGroup(offset, list.length, m);
      offset += list.length;
    }
    geo.setIndex(new THREE.BufferAttribute(sortedIndices, 1));
  }

  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const materials = createTerrainMaterials(maxAnisotropy);
  const terrainMesh = new THREE.Mesh(geo, materials);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  root.add(terrainMesh);

  const seabed = new THREE.Mesh(
    new THREE.RingGeometry(MAP_HALF * 0.98, 2800, 48),
    new THREE.MeshBasicMaterial({ color: '#034B7A' })
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = OCEAN_FLOOR_Y - 0.5;
  root.add(seabed);

  return root;
}

export function loadBattleRoyaleGlbMap(maxAnisotropy = 16): Promise<LoadedGlbMapData> {
  if (cachedMapPromise) {
    return cachedMapPromise;
  }

  cachedMapPromise = Promise.resolve().then(() => {
    ensureHeightGridBaked();
    const minimapUrl = bakeProceduralMinimapUrl();
    const mapRoot = buildProceduralIslandRoot(maxAnisotropy);
    mapBaked = true;
    return { mapRoot, minimapUrl };
  });

  return cachedMapPromise;
}

export function isGlbMapReady(): boolean {
  return mapBaked && heightGrid !== null;
}

export function getGlbMinimapImageUrl(): string | null {
  if (!cachedMinimapUrl) {
    return bakeProceduralMinimapUrl();
  }
  return cachedMinimapUrl;
}

export function groundHeightAt(x: number, z: number): number {
  if (x < -MAP_HALF || x > MAP_HALF || z < -MAP_HALF || z > MAP_HALF) {
    return OCEAN_FLOOR_Y;
  }
  if (!heightGrid) {
    return getProceduralGroundHeight(x, z);
  }
  const fx = worldToGridCoord(x, GRID_RES);
  const fz = worldToGridCoord(z, GRID_RES);
  const ix0 = clampGridIndex(Math.floor(fx), GRID_RES);
  const iz0 = clampGridIndex(Math.floor(fz), GRID_RES);
  const ix1 = clampGridIndex(ix0 + 1, GRID_RES);
  const iz1 = clampGridIndex(iz0 + 1, GRID_RES);
  const tx = fx - ix0;
  const tz = fz - iz0;

  const h00 = heightGrid[iz0 * GRID_RES + ix0];
  const h10 = heightGrid[iz0 * GRID_RES + ix1];
  const h01 = heightGrid[iz1 * GRID_RES + ix0];
  const h11 = heightGrid[iz1 * GRID_RES + ix1];

  const hx0 = h00 + (h10 - h00) * tx;
  const hx1 = h01 + (h11 - h01) * tx;
  return hx0 + (hx1 - hx0) * tz;
}

export function getExactGlbSurfaceY(x: number, z: number, _refY: number): number {
  return groundHeightAt(x, z);
}

export function terrainSlopeAt(x: number, z: number): {
  slope: number;
  downX: number;
  downZ: number;
} {
  const eps = 2.2;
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
  return groundHeightAt(x, z) < WATER_LEVEL - 0.1;
}

export function findNearestDryLand(
  x: number,
  z: number,
  minHeight = 1.6,
  maxSlope = 0.62
): { x: number; y: number; z: number } {
  const y0 = groundHeightAt(x, z);
  if (y0 >= minHeight && terrainSlopeAt(x, z).slope <= maxSlope) {
    return { x, y: y0, z };
  }
  for (let radius = 18; radius <= 520; radius += 22) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const sx = THREE.MathUtils.clamp(x + Math.cos(ang) * radius, -900, 900);
      const sz = THREE.MathUtils.clamp(z + Math.sin(ang) * radius, -900, 900);
      const sy = groundHeightAt(sx, sz);
      if (sy >= minHeight && terrainSlopeAt(sx, sz).slope <= maxSlope) {
        return { x: sx, y: sy, z: sz };
      }
    }
  }
  for (let radius = 0; radius <= 350; radius += 25) {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const sx = Math.cos(ang) * radius;
      const sz = Math.sin(ang) * radius;
      const sy = groundHeightAt(sx, sz);
      if (sy >= minHeight) {
        return { x: sx, y: sy, z: sz };
      }
    }
  }
  return { x: 0, y: Math.max(2, groundHeightAt(0, 0)), z: 0 };
}

export function getCurrentPOIName(x: number, z: number): string {
  for (const poi of POIS) {
    const dx = x - poi.x;
    const dz = z - poi.z;
    if (Math.hypot(dx, dz) <= poi.radius) {
      return poi.name;
    }
  }
  const y = groundHeightAt(x, z);
  if (y < WATER_LEVEL) return 'Oceano da Ilha';
  if (y > 42) return 'Cordilheira Real';
  if (y < 2.4) return 'Praias da Ilha';
  return 'Ilha Britânica';
}

export function getCurrentPOIId(x: number, z: number): string | null {
  for (const poi of POIS) {
    if (Math.hypot(x - poi.x, z - poi.z) <= poi.radius) {
      return poi.id;
    }
  }
  return null;
}

export function buildOceanWaterMesh(): THREE.Mesh {
  const waterGeo = new THREE.PlaneGeometry(5600, 5600, 64, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, createAnimatedWaterMaterial());
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  return waterMesh;
}
