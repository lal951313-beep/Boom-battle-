import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETICS,
  SHOP_EXCLUSIVE_SKINS,
  SHOP_FEATURED_IDS,
  getCosmetic,
  getDailyShopSchedule,
  resolveLobbyPreviewSkin,
  resolveMatchSkinId,
} from '../data/catalog';
import { createInitialSave, loadSaveData } from './storage';
import {
  getAccountStatusSummary,
  mergeProgressWithAccount,
  sanitizeEquippedSkinId,
  sanitizeOwnedCosmetics,
  validateAccountForm,
} from './accountLogic';

test('validateAccountForm rejects invalid inputs and accepts valid Brazilian player credentials', () => {
  assert.equal(validateAccountForm('A', 'a@b.com', '123456').valid, false);
  assert.equal(validateAccountForm('Paulo', 'invalid-email', '123456').valid, false);
  assert.equal(validateAccountForm('Paulo', 'paulo@boom.gg', '123').valid, false);

  const ok = validateAccountForm('  PauloGamer  ', '  PAULO@BOOM.GG ', 'segredo123');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedName, 'PauloGamer');
  assert.equal(ok.normalizedEmail, 'paulo@boom.gg');
});

test('mergeProgressWithAccount preserves existing guest progress without erasing coins, XP, or skins', () => {
  const guest = {
    ...createInitialSave(),
    playerName: 'Player123',
    bcoins: 45_000,
    xp: 2_500,
    hasPremiumPass: true,
    ownedCosmetics: [...createInitialSave().ownedCosmetics, 'skin_pirata_fantasma'],
    claimedFreeTiers: [0, 1],
    stats: { matches: 5, wins: 2, eliminations: 14, top10: 4 },
  };

  const merged = mergeProgressWithAccount(guest, null, {
    playerName: 'PauloConta',
    email: 'paulo@boom.gg',
    syncMode: 'cloud',
    uid: 'uid_123',
    savedAt: 1700000000000,
  });

  assert.equal(merged.bcoins, 45_000);
  assert.equal(merged.xp, 2_500);
  assert.equal(merged.hasPremiumPass, true);
  assert.ok(merged.ownedCosmetics.includes('skin_pirata_fantasma'));
  assert.deepEqual(merged.claimedFreeTiers, [0, 1]);
  assert.equal(merged.stats.wins, 2);
  assert.equal(merged.playerName, 'PauloConta');
  assert.equal(merged.account?.saved, true);
  assert.equal(merged.account?.email, 'paulo@boom.gg');
});

test('mergeProgressWithAccount keeps higher cloud and local stats and preserves DEV crown account', () => {
  const localDev = {
    ...createInitialSave(),
    isDev: true,
    playerName: 'Paulo_BOOM',
    bcoins: 5_000_000_000,
  };
  const cloud = {
    bcoins: 1000,
    xp: 9000,
    ownedCosmetics: ['pick_bisteca_dourada'],
    stats: { matches: 12, wins: 5, eliminations: 40, top10: 10 },
  };

  const merged = mergeProgressWithAccount(localDev, cloud, {
    playerName: 'OutroNome',
    email: 'dev@boom.gg',
    syncMode: 'cloud',
    uid: 'uid_dev',
  });

  assert.equal(merged.playerName, 'Paulo_BOOM');
  assert.equal(merged.bcoins, 5_000_000_000);
  assert.equal(merged.xp, 9000);
  assert.ok(merged.ownedCosmetics.includes('pick_bisteca_dourada'));
  assert.equal(merged.stats.wins, 5);
});

test('getAccountStatusSummary accurately distinguishes unsaved, local-saved, and cloud-saved accounts', () => {
  const initial = createInitialSave();
  assert.equal(getAccountStatusSummary(initial).isSaved, false);
  assert.equal(getAccountStatusSummary(initial).badgeLabel, 'CONTA NÃO SALVA');

  const localSaved = mergeProgressWithAccount(initial, null, {
    playerName: 'Lucas',
    email: 'lucas@boom.gg',
    syncMode: 'local',
  });
  const localStatus = getAccountStatusSummary(localSaved);
  assert.equal(localStatus.isSaved, true);
  assert.equal(localStatus.isCloudSynced, false);
  assert.equal(localStatus.badgeLabel, 'CONTA SALVA');

  const cloudSaved = mergeProgressWithAccount(initial, null, {
    playerName: 'Lucas',
    email: 'lucas@boom.gg',
    syncMode: 'cloud',
    uid: 'u1',
  });
  const cloudStatus = getAccountStatusSummary(cloudSaved);
  assert.equal(cloudStatus.isSaved, true);
  assert.equal(cloudStatus.isCloudSynced, true);
  assert.equal(cloudStatus.badgeLabel, 'CONTA SALVA NA NUVEM');
});

test('Robô TX 3000 is completely removed from catalog and shop while Recruta stays intact', () => {
  assert.equal(COSMETICS.some((c) => c.id === 'skin_shop_robo_tx3000'), false);
  assert.equal(COSMETICS.some((c) => /ROBOTX3000\.glb/i.test(c.glbUrl ?? '')), false);
  assert.equal(SHOP_EXCLUSIVE_SKINS.includes('skin_shop_robo_tx3000'), false);
  assert.equal(SHOP_FEATURED_IDS.includes('skin_shop_robo_tx3000'), false);

  const schedule = getDailyShopSchedule(new Date('2026-12-10T22:00:00Z'));
  assert.equal(schedule.todaySkinIds.includes('skin_shop_robo_tx3000'), false);
  assert.equal(schedule.tomorrowSkinIds.includes('skin_shop_robo_tx3000'), false);

  const recruta = COSMETICS.find((c) => c.id === 'skin_brit_recruta');
  assert.ok(recruta);
  assert.equal(
    recruta.glbUrl,
    'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/recruta.glb'
  );
});

test('players who previously owned or equipped Robô TX 3000 fall back automatically to Default skin', () => {
  assert.equal(sanitizeEquippedSkinId('skin_shop_robo_tx3000'), 'default');
  assert.equal(sanitizeEquippedSkinId('skin_brit_recruta'), 'skin_brit_recruta');
  assert.deepEqual(
    sanitizeOwnedCosmetics(['skin_brit_recruta', 'skin_shop_robo_tx3000']),
    ['skin_brit_recruta']
  );

  assert.equal(getCosmetic('skin_shop_robo_tx3000').id, 'default');
  assert.equal(resolveLobbyPreviewSkin('skin_shop_robo_tx3000'), 'default_boomer_jonesy');
  assert.ok(resolveMatchSkinId('skin_shop_robo_tx3000').startsWith('default_'));

  const legacySave = {
    ...createInitialSave(),
    equippedSkin: 'skin_shop_robo_tx3000',
    ownedCosmetics: [...createInitialSave().ownedCosmetics, 'skin_shop_robo_tx3000'],
  };
  const merged = mergeProgressWithAccount(legacySave, {
    ownedCosmetics: ['skin_shop_robo_tx3000', 'skin_shop_pirata_fantasma'],
  }, {
    playerName: 'Player123',
    email: 'player@boom.gg',
    syncMode: 'cloud',
    uid: 'u_legacy',
  });
  assert.equal(merged.equippedSkin, 'default');
  assert.equal(merged.ownedCosmetics.includes('skin_shop_robo_tx3000'), false);
  assert.equal(merged.ownedCosmetics.includes('skin_shop_pirata_fantasma'), true);

  // Verify loadSaveData sanitizes localStorage payloads too
  const fakeStorage = new Map<string, string>();
  fakeStorage.set(
    'ilha_royale_save_v1',
    JSON.stringify({
      equippedSkin: 'skin_shop_robo_tx3000',
      ownedCosmetics: ['skin_brit_recruta', 'skin_shop_robo_tx3000'],
    })
  );
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => fakeStorage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      fakeStorage.set(k, v);
    },
    removeItem: (k: string) => {
      fakeStorage.delete(k);
    },
    clear: () => fakeStorage.clear(),
    key: (i: number) => Array.from(fakeStorage.keys())[i] ?? null,
    get length() {
      return fakeStorage.size;
    },
  };
  const loaded = loadSaveData();
  assert.equal(loaded.equippedSkin, 'default');
  assert.equal(loaded.ownedCosmetics.includes('skin_shop_robo_tx3000'), false);
  assert.equal(loaded.ownedCosmetics.includes('skin_brit_recruta'), true);
});
