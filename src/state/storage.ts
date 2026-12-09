import { DEFAULT_FRIENDS } from '../data/catalog';
import { FriendProfile, PlayerSaveData } from '../types/game';

const STORAGE_KEY = 'ilha_royale_save_v1';

export function createInitialSave(): PlayerSaveData {
  return {
    playerName: 'Player123',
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
    equippedEmote: 'emote_aceno',
    equippedSpray: 'spray_escudo',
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

    return {
      ...base,
      ...parsed,
      playerName: parsed.playerName && parsed.playerName !== 'Paulo_BR' ? parsed.playerName : base.playerName,
      ownedCosmetics: Array.from(new Set([...base.ownedCosmetics, ...(parsed.ownedCosmetics ?? [])])),
      goldBoomDrops: parsed.goldBoomDrops ?? [],
      chestsOpened: parsed.chestsOpened ?? 0,
      midgardBossKills: parsed.midgardBossKills ?? 0,
      shotgunElims: parsed.shotgunElims ?? 0,
      midgardClaimed: parsed.midgardClaimed ?? false,
      equippedBackBling: parsed.equippedBackBling ?? 'back_none',
      equippedWrap: parsed.equippedWrap ?? 'wrap_padrao',
      equippedSpray: parsed.equippedSpray ?? 'spray_escudo',
      friends,
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      voiceSettings: { ...base.voiceSettings, ...(parsed.voiceSettings ?? {}) },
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
