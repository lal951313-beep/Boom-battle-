import type { BattlePassItemEntry, BattlePassPageData } from '../types/game';

export const BATTLE_PASS_XP_PER_LEVEL = 250;
export const BATTLE_PASS_MAX_LEVEL = 100;
export const BATTLE_PASS_LEVEL_PRICE = 200_000;

export const BUY_LEVEL_PRESETS = [1, 5, 10, 25] as const;

export interface BuyLevelsQuote {
  requestedLevels: number;
  actualLevels: number;
  currentLevel: number;
  targetLevel: number;
  costBcoins: number;
  xpDelta: number;
  newXp: number;
  canBuy: boolean;
  reason?: 'max_level' | 'insufficient_funds';
}

export function getBuyLevelsQuote(
  currentXp: number,
  currentBcoins: number,
  requestedLevels: number
): BuyLevelsQuote {
  const safeXp = Math.max(0, Math.floor(currentXp));
  const safeBcoins = Math.max(0, Math.floor(currentBcoins));
  const safeReq = Math.max(1, Math.floor(requestedLevels));
  const currentLevel = Math.min(BATTLE_PASS_MAX_LEVEL, Math.floor(safeXp / BATTLE_PASS_XP_PER_LEVEL));

  if (currentLevel >= BATTLE_PASS_MAX_LEVEL) {
    return {
      requestedLevels: safeReq,
      actualLevels: 0,
      currentLevel,
      targetLevel: BATTLE_PASS_MAX_LEVEL,
      costBcoins: 0,
      xpDelta: 0,
      newXp: safeXp,
      canBuy: false,
      reason: 'max_level',
    };
  }

  const targetLevel = Math.min(BATTLE_PASS_MAX_LEVEL, currentLevel + safeReq);
  const actualLevels = targetLevel - currentLevel;
  const costBcoins = actualLevels * BATTLE_PASS_LEVEL_PRICE;
  const targetXp = targetLevel * BATTLE_PASS_XP_PER_LEVEL;
  const xpDelta = Math.max(0, targetXp - safeXp);
  const newXp = Math.max(safeXp, targetXp);

  if (safeBcoins < costBcoins) {
    return {
      requestedLevels: safeReq,
      actualLevels,
      currentLevel,
      targetLevel,
      costBcoins,
      xpDelta,
      newXp,
      canBuy: false,
      reason: 'insufficient_funds',
    };
  }

  return {
    requestedLevels: safeReq,
    actualLevels,
    currentLevel,
    targetLevel,
    costBcoins,
    xpDelta,
    newXp,
    canBuy: true,
  };
}

export function findNextRewardItem(
  items: BattlePassItemEntry[],
  level: number,
  claimedIds: string[],
  hasPremiumPass: boolean
): BattlePassItemEntry | null {
  const claimedSet = new Set(claimedIds);
  const sorted = [...items].sort((a, b) => a.tierRequired - b.tierRequired || a.globalIndex - b.globalIndex);

  // Priority 1: Unlocked & claimable right now
  const claimableNow = sorted.find(
    (it) => level >= it.tierRequired && !claimedSet.has(it.id) && (it.free || hasPremiumPass)
  );
  if (claimableNow) return claimableNow;

  // Priority 2: Next locked item ahead of current level
  const nextLocked = sorted.find((it) => it.tierRequired > level && !claimedSet.has(it.id));
  if (nextLocked) return nextLocked;

  // Priority 3: Any unclaimed item left
  return sorted.find((it) => !claimedSet.has(it.id)) ?? null;
}

export interface PageProgressSummary {
  claimedCount: number;
  unlockedCount: number;
  totalCount: number;
  claimableCount: number;
}

export function getPageProgressSummary(
  page: BattlePassPageData,
  level: number,
  claimedIds: string[],
  hasPremiumPass: boolean
): PageProgressSummary {
  const claimedSet = new Set(claimedIds);
  let claimedCount = 0;
  let unlockedCount = 0;
  let claimableCount = 0;

  for (const item of page.items) {
    const claimed = claimedSet.has(item.id);
    const unlocked = level >= item.tierRequired;
    if (claimed) claimedCount += 1;
    if (unlocked) unlockedCount += 1;
    if (unlocked && !claimed && (item.free || hasPremiumPass)) claimableCount += 1;
  }

  return {
    claimedCount,
    unlockedCount,
    totalCount: page.items.length,
    claimableCount,
  };
}
