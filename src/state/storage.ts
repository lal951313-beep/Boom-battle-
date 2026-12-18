import { DEFAULT_FRIENDS } from '../data/catalog';
import { detectWeakMobileDevice } from '../engine/lazyWorldStreamer';
import { FriendProfile, GameSettings, PlayerSaveData } from '../types/game';
import { sanitizeEquippedSkinId, sanitizeOwnedCosmetics } from './accountLogic';

const STORAGE_KEY = 'ilha_royale_save_v1';

const AUTO_WEAK_MOBILE = detectWeakMobileDevice();

export const DEFAULT_SETTINGS: GameSettings = {
  adsSensitivity: 1.0,
  cameraSensitivity: 1.0,
  buildSensitivity: 1.0,
  graphicsQuality: AUTO_WEAK_MOBILE ? 'performance' : 'high',
  musicVolume: 0.7,
  sfxVolume: 0.85,
  voiceVolume: 0.85,
  fpsLimit: AUTO_WEAK_MOBILE ? 30 : 60,
  resolutionScale: AUTO_WEAK_MOBILE ? 0.72 : 1.0,
  enable4K: false,
  performanceMode: AUTO_WEAK_MOBILE,
  fov: 75,
  cameraDistance: 5.4,
  shadowsEnabled: !AUTO_WEAK_MOBILE,
  lodDistance: AUTO_WEAK_MOBILE ? 'short' : 'far',
  particlesEnabled: !AUTO_WEAK_MOBILE,
  showFpsCounter: true,
  teamRumbleScoreLimit: 50,
  mobileHudLayout: {},
};

export function createInitialSave(): PlayerSaveData {
  return {
    playerName: 'Player123',
    isDev: false,
    bcoins: 1250,
    xp: 650,
    hasPremiumPass: false,
    claimedFreeTiers: [],
    claimedPremiumTiers: [],
    ownedCosmetics: [
      'default_boomer_jonesy',
      'default_lina',
      'default_careca',
      'default_ruiva',
      'skin_recruta',
      'skin_brit_recruta',
      'back_none',
      'back_tatico',
      'pick_padrao',
      'glider_padrao',
      'wrap_padrao',
      'emote_aceno',
      'spray_escudo',
    ],
    equippedSkin: 'default',
    equippedBackBling: 'back_none',
    equippedPickaxe: 'pick_padrao',
    equippedGlider: 'glider_padrao',
    equippedWrap: 'wrap_padrao',
    equippedWeaponSkin: 'ws_bp_p1_arma',
    equippedEmote: 'emote_aceno',
    equippedSpray: 'spray_escudo',
    equippedMusic: 'music_bp_p1',
    equippedLoadingScreen: 'load_bp_p1',
    equippedBanner: 'banner_bp_p1',
    equippedIcon: 'icon_bp_p1',
    chaleClaimedDays: [],
    lastChaleClaimDate: null,
    newsReadIds: [],
    npcQuestsAccepted: [],
    claimedBattlePassItemIds: [],
    chestsOpened: 0,
    midgardBossKills: 0,
    shotgunElims: 0,
    midgardClaimed: false,
    goldBoomDrops: [],
    friends: DEFAULT_FRIENDS,
    questProgress: {},
    completedQuests: [],
    stats: {
      matches: 0,
      wins: 0,
      eliminations: 0,
      top10: 0,
    },
    voiceSettings: {
      enabled: false,
      pushToTalk: true,
      muted: false,
      loopback: false,
      sensitivity: 0.08,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

function normalizeFriendStatus(raw: string): FriendProfile['status'] {
  if (raw === 'in_match') return 'in_match';
  if (raw === 'offline') return 'offline';
  return 'online';
}

export function loadSaveData(): PlayerSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    const base = createInitialSave();
    const friends: FriendProfile[] =
      parsed.friends && parsed.friends.length > 0
        ? parsed.friends.map((f) => ({
            ...f,
            status: normalizeFriendStatus(String(f.status)),
          }))
        : base.friends;

    const isDev = Boolean(parsed.isDev);

    const cleanedOwned = sanitizeOwnedCosmetics([
      ...base.ownedCosmetics,
      ...(parsed.ownedCosmetics ?? []),
    ]);

    return {
      ...base,
      ...parsed,
      isDev,
      account:
        parsed.account && typeof parsed.account === 'object' && parsed.account.email
          ? {
              saved: Boolean(parsed.account.saved),
              email: String(parsed.account.email),
              displayName: String(parsed.account.displayName ?? parsed.playerName ?? base.playerName),
              syncMode: parsed.account.syncMode === 'cloud' ? 'cloud' : 'local',
              uid: typeof parsed.account.uid === 'string' ? parsed.account.uid : undefined,
              savedAt: Number(parsed.account.savedAt) || Date.now(),
            }
          : undefined,
      playerName: isDev
        ? 'Paulo_BOOM'
        : parsed.playerName && parsed.playerName !== 'Paulo_BR'
          ? parsed.playerName
          : base.playerName,
      equippedSkin: sanitizeEquippedSkinId(parsed.equippedSkin ?? base.equippedSkin),
      ownedCosmetics: cleanedOwned,
      goldBoomDrops: parsed.goldBoomDrops ?? [],
      chestsOpened: parsed.chestsOpened ?? 0,
      midgardBossKills: parsed.midgardBossKills ?? 0,
      shotgunElims: parsed.shotgunElims ?? 0,
      midgardClaimed: parsed.midgardClaimed ?? false,
      equippedBackBling: parsed.equippedBackBling ?? 'back_none',
      equippedWrap: parsed.equippedWrap ?? 'wrap_padrao',
      equippedWeaponSkin: parsed.equippedWeaponSkin ?? base.equippedWeaponSkin,
      equippedSpray: parsed.equippedSpray ?? 'spray_escudo',
      equippedMusic: parsed.equippedMusic ?? base.equippedMusic,
      equippedLoadingScreen: parsed.equippedLoadingScreen ?? base.equippedLoadingScreen,
      equippedBanner: parsed.equippedBanner ?? base.equippedBanner,
      equippedIcon: parsed.equippedIcon ?? base.equippedIcon,
      chaleClaimedDays: Array.isArray(parsed.chaleClaimedDays) ? parsed.chaleClaimedDays : [],
      lastChaleClaimDate: typeof parsed.lastChaleClaimDate === 'string' ? parsed.lastChaleClaimDate : null,
      newsReadIds: Array.isArray(parsed.newsReadIds) ? parsed.newsReadIds : [],
      npcQuestsAccepted: Array.isArray(parsed.npcQuestsAccepted) ? parsed.npcQuestsAccepted : [],
      claimedBattlePassItemIds: Array.isArray(parsed.claimedBattlePassItemIds) ? parsed.claimedBattlePassItemIds : [],
      friends,
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      voiceSettings: { ...base.voiceSettings, ...(parsed.voiceSettings ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      questProgress: { ...(parsed.questProgress ?? {}) },
      completedQuests: parsed.completedQuests ?? [],
      claimedFreeTiers: parsed.claimedFreeTiers ?? [],
      claimedPremiumTiers: parsed.claimedPremiumTiers ?? [],
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveData(data: PlayerSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function getLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const xpPerLevel = 250;
  const level = Math.min(100, Math.floor(xp / xpPerLevel));
  return {
    level,
    currentXp: level >= 100 ? xpPerLevel : xp % xpPerLevel,
    nextLevelXp: xpPerLevel,
  };
}
