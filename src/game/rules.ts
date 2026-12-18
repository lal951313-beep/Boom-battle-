import {
  BuildRule,
  FpsLimitOption,
  GameMode,
  GameSettings,
  GraphicsQuality,
  LodDistanceOption,
  PartyMember,
  Rarity,
  WeaponCategory,
} from '../types/game';
import type { ChestRarity } from '../engine/worldBuilder';

export const MODE_PARTY_LIMITS: Record<GameMode, number> = {
  solo: 1,
  duo: 2,
  trio: 3,
  squad: 4,
  team_rumble: 4,
};

export const MODE_LABELS: Record<GameMode, string> = {
  solo: 'Solo',
  duo: 'Dupla',
  trio: 'Trio',
  squad: 'Esquadrão',
  team_rumble: 'Equipe Tumulto',
};

export interface PartyModeFitResult {
  allowed: boolean;
  maxMembers: number;
  currentCount: number;
  reason: string | null;
}

export function evaluatePartyForMode(mode: GameMode, members: readonly PartyMember[]): PartyModeFitResult {
  const maxMembers = MODE_PARTY_LIMITS[mode];
  const currentCount = members.length;
  if (currentCount > maxMembers) {
    return {
      allowed: false,
      maxMembers,
      currentCount,
      reason: `${MODE_LABELS[mode]} suporta no máximo ${maxMembers} jogador(es). Remova ${currentCount - maxMembers} do grupo ou escolha outro modo.`,
    };
  }
  return {
    allowed: true,
    maxMembers,
    currentCount,
    reason: null,
  };
}

export function trimPartyForMode(members: readonly PartyMember[], mode: GameMode): PartyMember[] {
  const maxMembers = MODE_PARTY_LIMITS[mode];
  if (members.length <= maxMembers) return [...members];
  const self = members.filter((m) => m.isPlayer);
  const others = members.filter((m) => !m.isPlayer);
  return [...self, ...others].slice(0, maxMembers);
}

export type TeamSide = 'blue' | 'red';

export interface TeamRumbleState {
  scoreLimit: 50 | 75 | 100;
  timeRemaining: number;
  blueScore: number;
  redScore: number;
  playerTeam: TeamSide;
  winnerTeam: TeamSide | 'draw' | null;
}

export function createTeamRumbleState(
  scoreLimit: 50 | 75 | 100 = 50,
  timeLimitSeconds = 480,
  playerTeam: TeamSide = 'blue'
): TeamRumbleState {
  return {
    scoreLimit,
    timeRemaining: Math.max(1, timeLimitSeconds),
    blueScore: 0,
    redScore: 0,
    playerTeam,
    winnerTeam: null,
  };
}

export function applyTeamRumbleKill(state: TeamRumbleState, killerTeam: TeamSide): TeamRumbleState {
  if (state.winnerTeam) return state;
  const blueScore = killerTeam === 'blue' ? state.blueScore + 1 : state.blueScore;
  const redScore = killerTeam === 'red' ? state.redScore + 1 : state.redScore;
  let winnerTeam: TeamSide | 'draw' | null = null;
  if (blueScore >= state.scoreLimit) winnerTeam = 'blue';
  else if (redScore >= state.scoreLimit) winnerTeam = 'red';
  return {
    ...state,
    blueScore,
    redScore,
    winnerTeam,
  };
}

export function resolveTeamRumbleByTimer(state: TeamRumbleState): TeamRumbleState {
  if (state.winnerTeam) return state;
  if (state.timeRemaining > 0) return state;
  const winnerTeam: TeamSide | 'draw' =
    state.blueScore > state.redScore
      ? 'blue'
      : state.redScore > state.blueScore
        ? 'red'
        : 'draw';
  return { ...state, winnerTeam };
}

export function tickTeamRumbleTimer(state: TeamRumbleState, dt: number): TeamRumbleState {
  if (state.winnerTeam) return state;
  const nextTime = Math.max(0, state.timeRemaining - Math.max(0, dt));
  const updated = { ...state, timeRemaining: nextTime };
  return nextTime <= 0 ? resolveTeamRumbleByTimer(updated) : updated;
}

export interface ResolvedGraphicsConfig {
  quality: GraphicsQuality;
  performanceMode: boolean;
  fpsLimit: FpsLimitOption;
  frameIntervalMs: number;
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  lodMaxDistance: number;
  particlesEnabled: boolean;
  particleRatio: number;
  anisotropyCap: number;
  fov: number;
  cameraDistance: number;
}

const LOD_DISTANCES: Record<LodDistanceOption, number> = {
  short: 560,
  medium: 920,
  far: 1550,
};

export function resolveFrameIntervalMs(fpsLimit: FpsLimitOption | undefined): number {
  const safeFps = fpsLimit && fpsLimit >= 30 && fpsLimit <= 200 ? fpsLimit : 60;
  return 1000 / safeFps;
}

export function resolveGraphicsConfig(
  settings: Partial<GameSettings>,
  devicePixelRatio: number,
  isSoftwareGl: boolean
): ResolvedGraphicsConfig {
  const performanceMode = Boolean(settings.performanceMode) || settings.graphicsQuality === 'performance';
  const quality: GraphicsQuality = performanceMode ? 'performance' : (settings.graphicsQuality ?? 'high');
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;

  if (performanceMode) {
    const fpsLimit: FpsLimitOption = settings.fpsLimit === 30 ? 30 : 60;
    const fov = Math.max(60, Math.min(110, settings.fov ?? 75));
    const cameraDistance = Math.max(3.8, Math.min(7.5, settings.cameraDistance ?? 5.4));
    return {
      quality: 'performance',
      performanceMode: true,
      fpsLimit,
      frameIntervalMs: resolveFrameIntervalMs(fpsLimit),
      pixelRatio: isSoftwareGl ? 1 : Math.max(0.6, Math.min(1.0, safeDpr * 0.68)),
      shadowsEnabled: false,
      shadowMapSize: 256,
      lodMaxDistance: 420,
      particlesEnabled: false,
      particleRatio: 0.2,
      anisotropyCap: 1,
      fov,
      cameraDistance,
    };
  }

  let baseScale = 1.0;
  let shadowsEnabled = quality !== 'low';
  let shadowMapSize = quality === 'ultra' ? 2048 : quality === 'high' ? 1024 : 512;
  let lodOption: LodDistanceOption = quality === 'low' ? 'short' : quality === 'medium' ? 'medium' : 'far';
  let particlesEnabled = quality !== 'low';
  let fpsLimit: FpsLimitOption = settings.fpsLimit ?? 60;

  if (quality === 'low') baseScale = 0.72;
  else if (quality === 'medium') baseScale = 0.9;
  else if (quality === 'high') baseScale = 1.0;
  else if (quality === 'ultra') baseScale = 1.35;
  else {
    baseScale = settings.resolutionScale ?? 1.0;
    shadowsEnabled = settings.shadowsEnabled ?? true;
    shadowMapSize = shadowsEnabled ? (baseScale >= 1.4 ? 2048 : 1024) : 512;
    lodOption = settings.lodDistance ?? 'far';
    particlesEnabled = settings.particlesEnabled ?? true;
  }

  if (settings.enable4K && !isSoftwareGl) {
    baseScale = Math.max(baseScale, 1.85);
    shadowMapSize = 2048;
  } else if (typeof settings.resolutionScale === 'number' && quality === 'custom') {
    baseScale = Math.max(0.5, Math.min(2.0, settings.resolutionScale));
  }

  if (typeof settings.shadowsEnabled === 'boolean' && quality === 'custom') {
    shadowsEnabled = settings.shadowsEnabled;
  }

  const pixelRatio = isSoftwareGl
    ? 1
    : Math.max(0.5, Math.min(settings.enable4K ? 2.5 : 2.0, safeDpr * baseScale));

  const fov = Math.max(60, Math.min(110, settings.fov ?? 75));
  const cameraDistance = Math.max(3.8, Math.min(7.5, settings.cameraDistance ?? 5.4));

  return {
    quality,
    performanceMode: false,
    fpsLimit,
    frameIntervalMs: resolveFrameIntervalMs(fpsLimit),
    pixelRatio,
    shadowsEnabled,
    shadowMapSize,
    lodMaxDistance: LOD_DISTANCES[lodOption],
    particlesEnabled,
    particleRatio: particlesEnabled ? 1.0 : 0.25,
    anisotropyCap: 16,
    fov,
    cameraDistance,
  };
}

export interface ChestLootRoll {
  weaponId: string;
  healId: string;
  bonusId: string;
}

const CHEST_WEAPON_POOLS: Record<ChestRarity, string[]> = {
  common: ['ar_common', 'shotgun_common', 'smg_common', 'pistol_common', 'ar_uncommon', 'shotgun_uncommon', 'smg_uncommon', 'pistol_uncommon'],
  rare: ['ar_rare', 'shotgun_rare', 'smg_rare', 'pistol_rare', 'sniper_rare', 'launcher_rare'],
  epic: ['ar_67', 'shotgun_epic', 'smg_epic', 'pistol_epic', 'sniper_epic', 'launcher_epic'],
  legendary: ['ar_legendary', 'shotgun_legendary', 'smg_legendary', 'pistol_legendary', 'sniper_legendary', 'launcher_legendary', 'ar_67'],
};

const CHEST_HEAL_POOLS: Record<ChestRarity, string[]> = {
  common: ['bandage', 'mini_shield'],
  rare: ['mini_shield', 'big_shield', 'medkit'],
  epic: ['big_shield', 'medkit', 'mini_shield'],
  legendary: ['big_shield', 'medkit'],
};

const CHEST_BONUS_POOLS: Record<ChestRarity, string[]> = {
  common: ['ammo_light', 'mat_wood', 'mat_stone'],
  rare: ['ammo_box', 'mat_stone', 'mat_wood'],
  epic: ['ammo_box', 'ammo_heavy', 'mat_metal'],
  legendary: ['ammo_box', 'ammo_heavy', 'mat_metal'],
};

export function rollChestLootTable(chestRarity: ChestRarity, rng: () => number = Math.random): ChestLootRoll {
  const weapons = CHEST_WEAPON_POOLS[chestRarity];
  const heals = CHEST_HEAL_POOLS[chestRarity];
  const bonuses = CHEST_BONUS_POOLS[chestRarity];
  const pick = (arr: string[]) => arr[Math.min(arr.length - 1, Math.floor(Math.max(0, Math.min(0.999999, rng())) * arr.length))];
  return {
    weaponId: pick(weapons),
    healId: pick(heals),
    bonusId: pick(bonuses),
  };
}

export interface WeaponAudioSignature {
  noiseDuration: number;
  filterFreq: number;
  basePitch: number;
  volume: number;
}

const RARITY_PITCH_SHIFT: Record<Rarity, number> = {
  common: 0.94,
  uncommon: 0.98,
  rare: 1.03,
  epic: 1.09,
  legendary: 1.15,
  mythic: 1.24,
};

export function getWeaponAudioSignature(category: WeaponCategory, rarity: Rarity = 'common'): WeaponAudioSignature {
  const shift = RARITY_PITCH_SHIFT[rarity] ?? 1.0;
  switch (category) {
    case 'shotgun':
      return { noiseDuration: 0.22, filterFreq: 1450 * shift, basePitch: 138 * shift, volume: 0.26 };
    case 'sniper':
      return { noiseDuration: 0.24, filterFreq: 3100 * shift, basePitch: 220 * shift, volume: 0.28 };
    case 'launcher':
      return { noiseDuration: 0.28, filterFreq: 680 * shift, basePitch: 105 * shift, volume: 0.29 };
    case 'smg':
      return { noiseDuration: 0.09, filterFreq: 2550 * shift, basePitch: 215 * shift, volume: 0.14 };
    case 'pistol':
      return { noiseDuration: 0.1, filterFreq: 2400 * shift, basePitch: 195 * shift, volume: 0.17 };
    case 'ar':
    default:
      return { noiseDuration: 0.12, filterFreq: 2200 * shift, basePitch: 180 * shift, volume: 0.19 };
  }
}

export function buildModeDisplayBadge(mode: GameMode, buildRule: BuildRule): string {
  const modeStr = MODE_LABELS[mode];
  const ruleStr = buildRule === 'build' ? 'Com Construção' : 'Construção Zero';
  return `${modeStr} · ${ruleStr}`;
}
