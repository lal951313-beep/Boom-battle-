export const WORLD_GLB_URLS = {
  greekTemple:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/greek_temple.glb',
  greekAmphoras:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/greek_amphoras_set_02.glb',
  house:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/living_roomkitchenbedroom.glb',
  fantasyTree:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/fantasy_tree.glb',
  mushroomTree:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/mushroom__tree.glb',
  leafTree:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/leaf_tree.glb',
  realisticGrass:
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/realistic_grass.glb',
} as const;

export const TEMPLE_LOAD_DIST = 150;
export const TEMPLE_UNLOAD_DIST = 220;

export const AMPHORA_LOAD_DIST = 120;
export const AMPHORA_UNLOAD_DIST = 180;

export const MAX_VISIBLE_HOUSES = 3;
export const HOUSE_LOAD_DIST = 165;
export const HOUSE_UNLOAD_DIST = 230;

export const MAX_VISIBLE_TREES = 30;
export const MAX_VISIBLE_TREES_PERF = 12;
export const TREE_LOAD_DIST = 175;
export const TREE_UNLOAD_DIST = 240;

export const MAX_VISIBLE_GRASS = 200;
export const MAX_VISIBLE_GRASS_PERF = 40;
export const GRASS_LOAD_DIST = 95;
export const GRASS_UNLOAD_DIST = 140;

export interface Point2D {
  x: number;
  z: number;
}

export function shouldLoadTemple(player: Point2D, temple: Point2D): boolean {
  return Math.hypot(player.x - temple.x, player.z - temple.z) <= TEMPLE_LOAD_DIST;
}

export function shouldUnloadDistance(
  player: Point2D,
  target: Point2D,
  unloadDist: number
): boolean {
  return Math.hypot(player.x - target.x, player.z - target.z) > unloadDist;
}

export function selectNearestIndices(
  player: Point2D,
  items: Point2D[],
  maxCount: number,
  maxDistance: number
): number[] {
  const scored: Array<{ idx: number; dist: number }> = [];
  for (let i = 0; i < items.length; i++) {
    const d = Math.hypot(player.x - items[i].x, player.z - items[i].z);
    if (d <= maxDistance) {
      scored.push({ idx: i, dist: d });
    }
  }
  scored.sort((a, b) => a.dist - b.dist);
  return scored.slice(0, Math.max(0, maxCount)).map((s) => s.idx);
}

export function getMaxVisibleTrees(performanceMode: boolean, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 8;
  return performanceMode ? MAX_VISIBLE_TREES_PERF : MAX_VISIBLE_TREES;
}

export function getMaxVisibleGrass(performanceMode: boolean, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 0;
  return performanceMode ? MAX_VISIBLE_GRASS_PERF : MAX_VISIBLE_GRASS;
}

export function detectMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

export function detectWeakMobileDevice(): boolean {
  if (!detectMobileDevice()) return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowRam = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  const narrowScreen = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) <= 520;
  return lowRam || lowCores || narrowScreen;
}
