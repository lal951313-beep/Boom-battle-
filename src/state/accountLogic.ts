import { PlayerAccountInfo, PlayerSaveData } from '../types/game';

export interface AccountFormValidation {
  valid: boolean;
  error?: string;
  normalizedName: string;
  normalizedEmail: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateAccountForm(
  rawName: string,
  rawEmail: string,
  rawPassword: string
): AccountFormValidation {
  const normalizedName = rawName.trim().slice(0, 15);
  const normalizedEmail = rawEmail.trim().toLowerCase();

  if (normalizedName.length < 2) {
    return {
      valid: false,
      error: 'Digite um nome de jogador com pelo menos 2 caracteres.',
      normalizedName,
      normalizedEmail,
    };
  }

  if (!EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 120) {
    return {
      valid: false,
      error: 'Digite um email válido (ex: jogador@email.com).',
      normalizedName,
      normalizedEmail,
    };
  }

  if (rawPassword.length < 6) {
    return {
      valid: false,
      error: 'A senha precisa ter pelo menos 6 caracteres.',
      normalizedName,
      normalizedEmail,
    };
  }

  return {
    valid: true,
    normalizedName,
    normalizedEmail,
  };
}

export interface MergeAccountOptions {
  playerName: string;
  email: string;
  syncMode: 'cloud' | 'local';
  uid?: string;
  savedAt?: number;
}

const REMOVED_COSMETIC_IDS = new Set(['skin_shop_robo_tx3000']);

export function sanitizeEquippedSkinId(skinId?: string | null): string {
  if (!skinId || REMOVED_COSMETIC_IDS.has(skinId)) {
    return 'default';
  }
  return skinId;
}

export function sanitizeOwnedCosmetics(owned: readonly string[]): string[] {
  return Array.from(new Set(owned.filter((id) => !REMOVED_COSMETIC_IDS.has(id))));
}

/**
 * Non-destructively merges current guest progress with optional cloud progress.
 * Guarantees existing B-Coins, XP, cosmetics, Battle Pass tiers, and stats are never erased.
 */
export function mergeProgressWithAccount(
  local: PlayerSaveData,
  cloud: Partial<PlayerSaveData> | null,
  options: MergeAccountOptions
): PlayerSaveData {
  const isDev = Boolean(local.isDev || cloud?.isDev);
  const mergedName = isDev ? 'Paulo_BOOM' : options.playerName.trim().slice(0, 15) || local.playerName;

  const account: PlayerAccountInfo = {
    saved: true,
    email: options.email.trim().toLowerCase(),
    displayName: mergedName,
    syncMode: options.syncMode,
    uid: options.uid ?? local.account?.uid,
    savedAt: options.savedAt ?? Date.now(),
  };

  if (!cloud) {
    return {
      ...local,
      isDev,
      playerName: mergedName,
      equippedSkin: sanitizeEquippedSkinId(local.equippedSkin),
      ownedCosmetics: sanitizeOwnedCosmetics(local.ownedCosmetics),
      account,
    };
  }

  return {
    ...local,
    isDev,
    playerName: mergedName,
    equippedSkin: sanitizeEquippedSkinId(local.equippedSkin),
    bcoins: Math.max(local.bcoins, cloud.bcoins ?? 0),
    xp: Math.max(local.xp, cloud.xp ?? 0),
    hasPremiumPass: local.hasPremiumPass || Boolean(cloud.hasPremiumPass),
    chestsOpened: Math.max(local.chestsOpened, cloud.chestsOpened ?? 0),
    midgardBossKills: Math.max(local.midgardBossKills, cloud.midgardBossKills ?? 0),
    shotgunElims: Math.max(local.shotgunElims, cloud.shotgunElims ?? 0),
    midgardClaimed: local.midgardClaimed || Boolean(cloud.midgardClaimed),
    ownedCosmetics: sanitizeOwnedCosmetics([
      ...local.ownedCosmetics,
      ...(cloud.ownedCosmetics ?? []),
    ]),
    claimedFreeTiers: Array.from(new Set([...local.claimedFreeTiers, ...(cloud.claimedFreeTiers ?? [])])),
    claimedPremiumTiers: Array.from(
      new Set([...local.claimedPremiumTiers, ...(cloud.claimedPremiumTiers ?? [])])
    ),
    goldBoomDrops: Array.from(new Set([...local.goldBoomDrops, ...(cloud.goldBoomDrops ?? [])])),
    completedQuests: Array.from(new Set([...local.completedQuests, ...(cloud.completedQuests ?? [])])),
    questProgress: {
      ...(cloud.questProgress ?? {}),
      ...local.questProgress,
    },
    stats: {
      matches: Math.max(local.stats.matches, cloud.stats?.matches ?? 0),
      wins: Math.max(local.stats.wins, cloud.stats?.wins ?? 0),
      eliminations: Math.max(local.stats.eliminations, cloud.stats?.eliminations ?? 0),
      top10: Math.max(local.stats.top10, cloud.stats?.top10 ?? 0),
    },
    account,
  };
}

export interface AccountStatusSummary {
  isSaved: boolean;
  isCloudSynced: boolean;
  badgeLabel: string;
  description: string;
  email: string | null;
}

export function getAccountStatusSummary(saveData: PlayerSaveData): AccountStatusSummary {
  const acc = saveData.account;
  if (!acc || !acc.saved) {
    return {
      isSaved: false,
      isCloudSynced: false,
      badgeLabel: 'CONTA NÃO SALVA',
      description:
        'Seu progresso atual está apenas temporário neste navegador. Preencha nome, email e senha e clique em "Salvar Conta" para proteger tudo.',
      email: null,
    };
  }

  if (acc.syncMode === 'cloud') {
    return {
      isSaved: true,
      isCloudSynced: true,
      badgeLabel: 'CONTA SALVA NA NUVEM',
      description: `Conta conectada e progresso sincronizado na nuvem para ${acc.email}.`,
      email: acc.email,
    };
  }

  return {
    isSaved: true,
    isCloudSynced: false,
    badgeLabel: 'CONTA SALVA',
    description: `Conta registrada para ${acc.email} com todo o seu progresso preservado neste dispositivo.`,
    email: acc.email,
  };
}
