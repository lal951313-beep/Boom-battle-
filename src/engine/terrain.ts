import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MAP_GLB_FALLBACK_URL, MAP_GLB_URL, MAP_HALF, POIS } from '../data/catalog';
import { createAnimatedWaterMaterial } from './celMaterials';
import { loadGlbAsset } from './glbLoader';

export const WATER_LEVEL = -0.5;

// World transform mapping `3D Battle Royale Map.glb` (normalized [-1..+1]) into a playable 2200m island
export const MAP_GLB_SCALE_XZ = 1000;
export const MAP_GLB_SCALE_Y = 260;
export const MAP_GLB_BASE_LOCAL_Y = -0.255;
export const MAP_GLB_Y_OFFSET = -MAP_GLB_BASE_LOCAL_Y * MAP_GLB_SCALE_Y;

const GRID_RES = 384;
const BUCKET_RES = 64;
const MINIMAP_RES = 256;
const OCEAN_FLOOR_Y = -8.0;

export interface LoadedGlbMapData {
  mapRoot: THREE.Group;
  minimapUrl: string;
}

let cachedGlbPromise: Promise<LoadedGlbMapData> | null = null;
let heightGrid: Float32Array | null = null;
let upTriVerts: Float32Array | null = null; // 9 floats per triangle: ax,ay,az, bx,by,bz, cx,cy,cz
let triBuckets: number[][] | null = null;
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

function extractTexturePixels(tex: THREE.Texture | null | undefined): {
  data: Uint8ClampedArray;
  width: number;
  height: number;
} | null {
  if (!tex || !tex.image) return null;
  try {
    const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
    const w = Math.min(512, (img as { width?: number }).width || 256);
    const h = Math.min(512, (img as { height?: number }).height || 256);
    if (w <= 0 || h <= 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    return { data: imgData.data, width: w, height: h };
  } catch {
    return null;
  }
}

function bakeMapGeometryAndMinimap(mapRoot: THREE.Group): string {
  mapRoot.updateMatrixWorld(true);

  const grid = new Float32Array(GRID_RES * GRID_RES);
  grid.fill(OCEAN_FLOOR_Y);

  const minimapDepth = new Float32Array(MINIMAP_RES * MINIMAP_RES);
  minimapDepth.fill(-9999);
  const minimapImg = new Uint8ClampedArray(MINIMAP_RES * MINIMAP_RES * 4);
  for (let i = 0; i < MINIMAP_RES * MINIMAP_RES; i++) {
    minimapImg[i * 4] = 3;
    minimapImg[i * 4 + 1] = 105;
    minimapImg[i * 4 + 2] = 161;
    minimapImg[i * 4 + 3] = 255;
  }

  const buckets: number[][] = Array.from({ length: BUCKET_RES * BUCKET_RES }, () => []);
  const triList: number[] = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fNorm = new THREE.Vector3();

  mapRoot.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry;
    if (!geo) return;
    const pos = geo.attributes.position;
    if (!pos) return;
    const uvAttr = geo.attributes.uv;
    const idxAttr = geo.index;

    const firstMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = firstMat as THREE.MeshStandardMaterial | undefined;
    const texPixels = extractTexturePixels(stdMat?.map);
    const flipY = stdMat?.map ? stdMat.map.flipY : true;

    const triCount = idxAttr ? Math.floor(idxAttr.count / 3) : Math.floor(pos.count / 3);
    const mw = mesh.matrixWorld;

    for (let t = 0; t < triCount; t++) {
      const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
      const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pos, i0).applyMatrix4(mw);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(mw);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(mw);

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      fNorm.crossVectors(e1, e2);
      const len = fNorm.length();
      if (len < 1e-6) continue;
      const ny = fNorm.y / len;

      // Skip underside skirt and inverted underside faces
      if (ny <= 0.08) continue;

      const triIndex = triList.length / 9;
      triList.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);

      const minX = Math.min(vA.x, vB.x, vC.x);
      const maxX = Math.max(vA.x, vB.x, vC.x);
      const minZ = Math.min(vA.z, vB.z, vC.z);
      const maxZ = Math.max(vA.z, vB.z, vC.z);

      // Register triangle in spatial buckets
      const bx0 = clampGridIndex(Math.floor(worldToGridCoord(minX, BUCKET_RES)), BUCKET_RES);
      const bx1 = clampGridIndex(Math.ceil(worldToGridCoord(maxX, BUCKET_RES)), BUCKET_RES);
      const bz0 = clampGridIndex(Math.floor(worldToGridCoord(minZ, BUCKET_RES)), BUCKET_RES);
      const bz1 = clampGridIndex(Math.ceil(worldToGridCoord(maxZ, BUCKET_RES)), BUCKET_RES);
      for (let bz = bz0; bz <= bz1; bz++) {
        for (let bx = bx0; bx <= bx1; bx++) {
          buckets[bz * BUCKET_RES + bx].push(triIndex);
        }
      }

      const denom = (vB.z - vC.z) * (vA.x - vC.x) + (vC.x - vB.x) * (vA.z - vC.z);
      if (Math.abs(denom) < 1e-8) continue;

      // Rasterize into heightGrid
      const gx0 = clampGridIndex(Math.floor(worldToGridCoord(minX, GRID_RES)), GRID_RES);
      const gx1 = clampGridIndex(Math.ceil(worldToGridCoord(maxX, GRID_RES)), GRID_RES);
      const gz0 = clampGridIndex(Math.floor(worldToGridCoord(minZ, GRID_RES)), GRID_RES);
      const gz1 = clampGridIndex(Math.ceil(worldToGridCoord(maxZ, GRID_RES)), GRID_RES);

      for (let gz = gz0; gz <= gz1; gz++) {
        const pz = gridCoordToWorld(gz, GRID_RES);
        for (let gx = gx0; gx <= gx1; gx++) {
          const px = gridCoordToWorld(gx, GRID_RES);
          const w0 = ((vB.z - vC.z) * (px - vC.x) + (vC.x - vB.x) * (pz - vC.z)) / denom;
          const w1 = ((vC.z - vA.z) * (px - vC.x) + (vA.x - vC.x) * (pz - vC.z)) / denom;
          const w2 = 1 - w0 - w1;
          if (w0 >= -0.015 && w1 >= -0.015 && w2 >= -0.015) {
            const y = w0 * vA.y + w1 * vB.y + w2 * vC.y;
            const cell = gz * GRID_RES + gx;
            if (y > grid[cell]) grid[cell] = y;
          }
        }
      }

      // Rasterize into top-down minimap
      const mx0 = clampGridIndex(Math.floor(worldToGridCoord(minX, MINIMAP_RES)), MINIMAP_RES);
      const mx1 = clampGridIndex(Math.ceil(worldToGridCoord(maxX, MINIMAP_RES)), MINIMAP_RES);
      const mz0 = clampGridIndex(Math.floor(worldToGridCoord(minZ, MINIMAP_RES)), MINIMAP_RES);
      const mz1 = clampGridIndex(Math.ceil(worldToGridCoord(maxZ, MINIMAP_RES)), MINIMAP_RES);

      const u0 = uvAttr ? uvAttr.getX(i0) : 0.5;
      const v0 = uvAttr ? uvAttr.getY(i0) : 0.5;
      const u1 = uvAttr ? uvAttr.getX(i1) : 0.5;
      const v1 = uvAttr ? uvAttr.getY(i1) : 0.5;
      const u2 = uvAttr ? uvAttr.getX(i2) : 0.5;
      const v2 = uvAttr ? uvAttr.getY(i2) : 0.5;

      const light = 0.72 + ny * 0.28;

      for (let mz = mz0; mz <= mz1; mz++) {
        const pz = gridCoordToWorld(mz, MINIMAP_RES);
        for (let mx = mx0; mx <= mx1; mx++) {
          const px = gridCoordToWorld(mx, MINIMAP_RES);
          const w0 = ((vB.z - vC.z) * (px - vC.x) + (vC.x - vB.x) * (pz - vC.z)) / denom;
          const w1 = ((vC.z - vA.z) * (px - vC.x) + (vA.x - vC.x) * (pz - vC.z)) / denom;
          const w2 = 1 - w0 - w1;
          if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;

          const y = w0 * vA.y + w1 * vB.y + w2 * vC.y;
          const mCell = mz * MINIMAP_RES + mx;
          if (y <= minimapDepth[mCell]) continue;
          minimapDepth[mCell] = y;

          const off = mCell * 4;
          if (y < WATER_LEVEL - 0.1) {
            minimapImg[off] = 2;
            minimapImg[off + 1] = 132;
            minimapImg[off + 2] = 199;
            minimapImg[off + 3] = 255;
            continue;
          }

          let r = 56;
          let g = 168;
          let b = 78;
          if (texPixels && uvAttr) {
            const uu = (((w0 * u0 + w1 * u1 + w2 * u2) % 1) + 1) % 1;
            const vvRaw = (((w0 * v0 + w1 * v1 + w2 * v2) % 1) + 1) % 1;
            const vv = flipY ? 1 - vvRaw : vvRaw;
            const tx = Math.min(texPixels.width - 1, Math.max(0, Math.floor(uu * (texPixels.width - 1))));
            const ty = Math.min(texPixels.height - 1, Math.max(0, Math.floor(vv * (texPixels.height - 1))));
            const tIdx = (ty * texPixels.width + tx) * 4;
            r = texPixels.data[tIdx];
            g = texPixels.data[tIdx + 1];
            b = texPixels.data[tIdx + 2];
          } else if (y > 80) {
            r = 226;
            g = 232;
            b = 240;
          } else if (y > 36) {
            r = 100;
            g = 116;
            b = 139;
          }

          const elevBoost = THREE.MathUtils.clamp(y / 145, 0, 0.22);
          if (y < 1.1) {
            // Subtle warm shoreline rim
            r = Math.min(255, Math.round(r * 0.65 + 245 * 0.35));
            g = Math.min(255, Math.round(g * 0.65 + 225 * 0.35));
            b = Math.min(255, Math.round(b * 0.65 + 150 * 0.35));
          } else {
            r = Math.min(255, Math.round(r * (light + elevBoost)));
            g = Math.min(255, Math.round(g * (light + elevBoost)));
            b = Math.min(255, Math.round(b * (light + elevBoost)));
          }

          minimapImg[off] = r;
          minimapImg[off + 1] = g;
          minimapImg[off + 2] = b;
          minimapImg[off + 3] = 255;
        }
      }
    }
  });

  heightGrid = grid;
  upTriVerts = new Float32Array(triList);
  triBuckets = buckets;
  mapBaked = true;

  const canvas = document.createElement('canvas');
  canvas.width = MINIMAP_RES;
  canvas.height = MINIMAP_RES;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imageData = new ImageData(minimapImg, MINIMAP_RES, MINIMAP_RES);
  ctx.putImageData(imageData, 0, 0);
  const url = canvas.toDataURL('image/png');
  cachedMinimapUrl = url;
  return url;
}

function prepareMapRootFromGltf(gltf: GLTF): THREE.Group {
  const root = new THREE.Group();
  root.name = 'BattleRoyaleGlbMapRoot';

  const model = gltf.scene.clone(true);
  model.scale.set(MAP_GLB_SCALE_XZ, MAP_GLB_SCALE_Y, MAP_GLB_SCALE_XZ);
  model.position.set(0, MAP_GLB_Y_OFFSET, 0);

  model.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && 'envMapIntensity' in m) {
          const std = m as THREE.MeshStandardMaterial;
          std.envMapIntensity = 1.35;
          if (std.metalness > 0.45) std.metalness = 0.35;
          if (std.roughness < 0.45) std.roughness = 0.65;
        }
      });
    }
  });

  root.add(model);
  return root;
}

export function loadBattleRoyaleGlbMap(): Promise<LoadedGlbMapData> {
  if (cachedGlbPromise) return cachedGlbPromise;

  cachedGlbPromise = loadGlbAsset(MAP_GLB_URL)
    .catch(() => loadGlbAsset(MAP_GLB_FALLBACK_URL))
    .then((gltf) => {
      const mapRoot = prepareMapRootFromGltf(gltf);
      const minimapUrl = bakeMapGeometryAndMinimap(mapRoot);
      return { mapRoot, minimapUrl };
    })
    .catch((err) => {
      cachedGlbPromise = null;
      throw err;
    });

  return cachedGlbPromise;
}

export function isGlbMapReady(): boolean {
  return mapBaked && heightGrid !== null;
}

export function getGlbMinimapImageUrl(): string | null {
  return cachedMinimapUrl;
}

export function groundHeightAt(x: number, z: number): number {
  if (!heightGrid) return WATER_LEVEL - 4.5;
  if (x < -MAP_HALF || x > MAP_HALF || z < -MAP_HALF || z > MAP_HALF) {
    return OCEAN_FLOOR_Y;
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

export function getExactGlbSurfaceY(x: number, z: number, refY: number): number {
  const gridY = groundHeightAt(x, z);
  if (!upTriVerts || !triBuckets) return gridY;
  if (x < -MAP_HALF || x > MAP_HALF || z < -MAP_HALF || z > MAP_HALF) {
    return OCEAN_FLOOR_Y;
  }

  const bx = clampGridIndex(Math.floor(worldToGridCoord(x, BUCKET_RES)), BUCKET_RES);
  const bz = clampGridIndex(Math.floor(worldToGridCoord(z, BUCKET_RES)), BUCKET_RES);
  const list = triBuckets[bz * BUCKET_RES + bx];
  if (!list || list.length === 0) return gridY;

  let bestBelow = -Infinity;
  let bestAny = -Infinity;
  const maxStepHeight = refY + 2.1;

  for (let k = 0; k < list.length; k++) {
    const base = list[k] * 9;
    const ax = upTriVerts[base];
    const ay = upTriVerts[base + 1];
    const az = upTriVerts[base + 2];
    const bxV = upTriVerts[base + 3];
    const by = upTriVerts[base + 4];
    const bzV = upTriVerts[base + 5];
    const cx = upTriVerts[base + 6];
    const cy = upTriVerts[base + 7];
    const cz = upTriVerts[base + 8];

    const denom = (bzV - cz) * (ax - cx) + (cx - bxV) * (az - cz);
    if (Math.abs(denom) < 1e-8) continue;

    const w0 = ((bzV - cz) * (x - cx) + (cx - bxV) * (z - cz)) / denom;
    const w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / denom;
    const w2 = 1 - w0 - w1;
    if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;

    const hitY = w0 * ay + w1 * by + w2 * cy;
    if (hitY > bestAny) bestAny = hitY;
    if (hitY <= maxStepHeight && hitY > bestBelow) {
      bestBelow = hitY;
    }
  }

  if (bestBelow > -Infinity) return bestBelow;
  if (bestAny > -Infinity) return bestAny;
  return gridY;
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
  // Fallback toward island center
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
  if (y > 42) return 'Cordilheira Central';
  if (y < 2.2) return 'Litoral da Ilha';
  return 'Ilha Royale 3D';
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
  const waterGeo = new THREE.PlaneGeometry(5400, 5400, 64, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, createAnimatedWaterMaterial());
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  return waterMesh;
}
