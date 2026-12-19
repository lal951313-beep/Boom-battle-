import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLE_PASS_LEVEL_PRICE,
  BATTLE_PASS_MAX_LEVEL,
  BATTLE_PASS_XP_PER_LEVEL,
  findNextRewardItem,
  getBuyLevelsQuote,
  getPageProgressSummary,
} from './battlePassMath';
import { SEASON_1_PASS_ITEMS, SEASON_1_PASS_PAGES } from '../data/season1Data';

test('getBuyLevelsQuote calculates exact cost and target XP for buying levels', () => {
  const quote = getBuyLevelsQuote(2 * BATTLE_PASS_XP_PER_LEVEL + 100, 5_000_000, 5);
  assert.equal(quote.canBuy, true);
  assert.equal(quote.currentLevel, 2);
  assert.equal(quote.targetLevel, 7);
  assert.equal(quote.actualLevels, 5);
  assert.equal(quote.costBcoins, 5 * BATTLE_PASS_LEVEL_PRICE);
  assert.equal(quote.newXp, 7 * BATTLE_PASS_XP_PER_LEVEL);
});

test('getBuyLevelsQuote clamps target level at 100 and charges only remaining levels', () => {
  const quote = getBuyLevelsQuote(97 * BATTLE_PASS_XP_PER_LEVEL, 10_000_000, 10);
  assert.equal(quote.canBuy, true);
  assert.equal(quote.actualLevels, 3);
  assert.equal(quote.targetLevel, BATTLE_PASS_MAX_LEVEL);
  assert.equal(quote.costBcoins, 3 * BATTLE_PASS_LEVEL_PRICE);
});

test('getBuyLevelsQuote rejects max level and insufficient B-Coins cleanly', () => {
  const maxed = getBuyLevelsQuote(100 * BATTLE_PASS_XP_PER_LEVEL, 99_000_000, 5);
  assert.equal(maxed.canBuy, false);
  assert.equal(maxed.reason, 'max_level');

  const broke = getBuyLevelsQuote(0, 100_000, 1);
  assert.equal(broke.canBuy, false);
  assert.equal(broke.reason, 'insufficient_funds');
});

test('findNextRewardItem prioritizes claimable unlocked rewards then next locked tier', () => {
  const freeFirst = SEASON_1_PASS_ITEMS.find((i) => i.tierRequired <= 2 && i.free);
  assert.ok(freeFirst);
  const pick1 = findNextRewardItem(SEASON_1_PASS_ITEMS, 2, [], false);
  assert.ok(pick1);
  assert.ok(pick1.tierRequired <= 2 && pick1.free);

  const claimAllFreeAt2 = SEASON_1_PASS_ITEMS.filter((i) => i.tierRequired <= 2 && i.free).map((i) => i.id);
  const pick2 = findNextRewardItem(SEASON_1_PASS_ITEMS, 2, claimAllFreeAt2, false);
  assert.ok(pick2);
  assert.ok(pick2.tierRequired > 2);
});

test('getPageProgressSummary reports accurate totals for page 1', () => {
  const p1 = SEASON_1_PASS_PAGES[0];
  const freeIds = p1.items.filter((i) => i.free).map((i) => i.id);
  const summary = getPageProgressSummary(p1, 20, freeIds.slice(0, 1), true);
  assert.equal(summary.totalCount, p1.items.length);
  assert.equal(summary.claimedCount, 1);
  assert.ok(summary.unlockedCount >= 1);
  assert.ok(summary.claimableCount >= 0);
});
