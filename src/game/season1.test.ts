import assert from 'node:assert/strict';
import test from 'node:test';
import { COSMETICS } from '../data/catalog';
import {
  canClaimChaleToday,
  CHALE_GIFTS,
  CHRISTMAS_SHOP_KITS,
  FORTNITE_STORM_PHASES,
  getLocalDateKey,
  getNextChaleGiftDay,
  getSeasonCountdown,
  getSortedNews,
  getUnreadNewsCount,
  isNewsEntryNew,
  isWinterEventActive,
  NEWS_FEED,
  SEASON_1_END_ISO,
  SEASON_1_PASS_ITEMS,
  SEASON_1_PASS_PAGES,
  SEASON_NPCS,
} from '../data/season1Data';
import { POIS } from '../data/catalog';
import {
  detectMobileDevice,
  getMaxVisibleGrass,
  getMaxVisibleTrees,
  HOUSE_LOAD_DIST,
  MAX_VISIBLE_HOUSES,
  selectNearestIndices,
  shouldLoadTemple,
  shouldUnloadDistance,
  TEMPLE_LOAD_DIST,
  TEMPLE_UNLOAD_DIST,
  WORLD_GLB_URLS,
} from '../engine/lazyWorldStreamer';
import { sampleProceduralTerrain } from '../engine/proceduralTerrain';
import { resolveGraphicsConfig } from './rules';
import type { BattlePassItemCategory } from '../types/game';

test('Battle Pass has exactly 150 unique items across 11 pages with no repeats', () => {
  assert.equal(SEASON_1_PASS_PAGES.length, 11);
  assert.equal(SEASON_1_PASS_ITEMS.length, 150);

  const ids = new Set<string>();
  const labels = new Set<string>();
  const bcoinValues = new Set<number>();

  const requiredCategories: BattlePassItemCategory[] = [
    'skin',
    'spray',
    'pickaxe',
    'glider',
    'emote',
    'weapon_skin',
    'wrap',
    'music_track',
    'loading_screen',
    'banner',
    'icon',
    'bcoins',
  ];

  for (const item of SEASON_1_PASS_ITEMS) {
    assert.ok(!ids.has(item.id), `Duplicate item id: ${item.id}`);
    ids.add(item.id);
    const normLabel = item.label.trim().toLowerCase();
    assert.ok(!labels.has(normLabel), `Duplicate item label: ${item.label}`);
    labels.add(normLabel);
  }

  for (const page of SEASON_1_PASS_PAGES) {
    const pageCats = new Set(page.items.map((i) => i.category));
    for (const cat of requiredCategories) {
      assert.ok(pageCats.has(cat), `Page ${page.page} missing category: ${cat}`);
    }
    const bcoinItem = page.items.find((i) => i.category === 'bcoins');
    assert.ok(bcoinItem && typeof bcoinItem.amount === 'number' && bcoinItem.amount > 0);
    assert.ok(!bcoinValues.has(bcoinItem.amount), `Duplicate B-Coins amount on page ${page.page}: ${bcoinItem.amount}`);
    bcoinValues.add(bcoinItem.amount);

    const skinCosmetic = COSMETICS.find((c) => c.id === page.skinId);
    assert.ok(skinCosmetic, `Missing cosmetic for page ${page.page} skin ${page.skinId}`);
    assert.ok(
      skinCosmetic.portraitUrl && skinCosmetic.portraitUrl.startsWith('/assets/aistudio/'),
      `Skin ${page.skinId} missing real portraitUrl`
    );
  }

  const secretPage = SEASON_1_PASS_PAGES[10];
  assert.match(secretPage.skinName.toUpperCase(), /MIDGÅRD ARCO-ÍRIS/);
});

test('Season 1 countdown and winter event end cleanly on 29/12/2026', () => {
  const beforeEnd = new Date('2026-12-18T12:00:00-03:00').getTime();
  const countdown = getSeasonCountdown(beforeEnd);
  assert.equal(countdown.ended, false);
  assert.ok(countdown.days >= 10 && countdown.days <= 12);
  assert.equal(isWinterEventActive(beforeEnd), true);

  const afterEnd = new Date(SEASON_1_END_ISO).getTime() + 1000;
  const ended = getSeasonCountdown(afterEnd);
  assert.equal(ended.ended, true);
  assert.equal(ended.days, 0);
  assert.equal(isWinterEventActive(afterEnd), false);
});

test('Chalé Boom has 10 exact gifts (Day 1 = 1000 B-Coins, Day 10 = NEVADINHO) and enforces 1/day claim', () => {
  assert.equal(CHALE_GIFTS.length, 10);
  assert.equal(CHALE_GIFTS[0].bcoinsAmount, 1000);
  assert.equal(CHALE_GIFTS[1].title, 'CENOURA DE GELO');
  assert.equal(CHALE_GIFTS[2].title, 'MOCHILA NEVADA');
  assert.equal(CHALE_GIFTS[3].title, 'MINI NEVADINHO');
  assert.equal(CHALE_GIFTS[4].title, 'SCALIBUR-ICE');
  assert.equal(CHALE_GIFTS[5].title, 'CHALÉ BOOM');
  assert.equal(CHALE_GIFTS[6].title, 'GÉLIDA DOCE');
  assert.equal(CHALE_GIFTS[7].title, 'JÓIA NEVADO');
  assert.equal(CHALE_GIFTS[8].title, 'CHRISTMAS BOOM');
  assert.equal(CHALE_GIFTS[9].title, 'NEVADINHO');
  assert.equal(CHALE_GIFTS[9].rarity, 'mythic');

  const today = getLocalDateKey(new Date('2026-12-18T12:00:00-03:00'));
  assert.equal(canClaimChaleToday([], null, new Date('2026-12-18T12:00:00-03:00')), true);
  assert.equal(canClaimChaleToday([1], today, new Date('2026-12-18T12:00:00-03:00')), false);
  assert.equal(canClaimChaleToday([1], today, new Date('2026-12-19T12:00:00-03:00')), true);
  assert.equal(getNextChaleGiftDay([1, 2, 3]), 4);
  assert.equal(getNextChaleGiftDay([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), null);
});

test('Christmas shop keeps 4 pinned kits with full bundle contents', () => {
  assert.equal(CHRISTMAS_SHOP_KITS.length, 4);
  const expectedNames = ['MECHA-NOEL', 'CAPITÃO FLOCOS', 'ÁRVORE MALDITA', 'NOEL TRAÇOEIRO'];
  for (const name of expectedNames) {
    const kit = CHRISTMAS_SHOP_KITS.find((k) => k.name.toUpperCase() === name);
    assert.ok(kit, `Missing pinned Christmas kit: ${name}`);
    assert.ok(kit.skinId && kit.pickaxeId && kit.backblingId && kit.emoteId);
  }
});

test('News feed sorts chronologically, flags NOVO within 24h, and tracks unread count', () => {
  const all = getSortedNews('todos');
  assert.ok(all.length >= 5);
  for (let i = 1; i < all.length; i++) {
    assert.ok(new Date(all[i - 1].dateIso).getTime() >= new Date(all[i].dateIso).getTime());
  }
  const latest = all[0];
  assert.equal(isNewsEntryNew(latest, new Date(latest.dateIso).getTime() + 60_000), true);
  assert.equal(isNewsEntryNew(latest, new Date(latest.dateIso).getTime() + 26 * 3600_000), false);
  assert.equal(getUnreadNewsCount([]), NEWS_FEED.length);
  assert.equal(getUnreadNewsCount([latest.id]), NEWS_FEED.length - 1);
});

test('Fortnite storm has 7 phases with shrinking radii and escalating damage 1..25', () => {
  assert.equal(FORTNITE_STORM_PHASES.length, 7);
  assert.equal(FORTNITE_STORM_PHASES[0].damagePerSec, 1);
  assert.equal(FORTNITE_STORM_PHASES[6].damagePerSec, 25);
  for (let i = 1; i < FORTNITE_STORM_PHASES.length; i++) {
    assert.ok(FORTNITE_STORM_PHASES[i].targetRadius < FORTNITE_STORM_PHASES[i - 1].targetRadius);
    assert.ok(FORTNITE_STORM_PHASES[i].damagePerSec > FORTNITE_STORM_PHASES[i - 1].damagePerSec);
  }
});

test('All 11 Battle Pass skins exist as NPCs with unique IDs, lore, quest, and shop', () => {
  assert.equal(SEASON_NPCS.length, 11);
  const npcIds = new Set<string>();
  const bpSkinIds = new Set(SEASON_1_PASS_PAGES.map((p) => p.skinId));

  for (const npc of SEASON_NPCS) {
    assert.ok(!npcIds.has(npc.id), `Duplicate NPC id: ${npc.id}`);
    npcIds.add(npc.id);
    assert.ok(bpSkinIds.has(npc.skinId), `NPC ${npc.name} skinId ${npc.skinId} not in Battle Pass`);
    assert.ok(npc.story.length > 10);
    assert.ok(npc.questTitle.length > 4);
    assert.ok(npc.shopItemLabel.length > 3);
    assert.ok(npc.shopPriceBcoins > 0);
  }
});

test('Procedural island terrain covers roughly 40% snow during winter event', () => {
  let dryLand = 0;
  let snowy = 0;
  for (let x = -850; x <= 850; x += 65) {
    for (let z = -850; z <= 850; z += 65) {
      const sample = sampleProceduralTerrain(x, z);
      if (sample.height > 0.6) {
        dryLand++;
        if (sample.biome === 'snow') snowy++;
      }
    }
  }
  const ratio = snowy / Math.max(1, dryLand);
  assert.ok(
    ratio >= 0.30 && ratio <= 0.52,
    `Expected ~40% snow coverage on dry land, got ${(ratio * 100).toFixed(1)}% (${snowy}/${dryLand})`
  );
});

test('Templo Grego exists as a POI with npc_paladino inside', () => {
  const temple = POIS.find((p) => p.id === 'templo_grego');
  assert.ok(temple, 'Missing templo_grego POI');
  const paladino = SEASON_NPCS.find((n) => n.id === 'npc_paladino');
  assert.ok(paladino, 'Missing npc_paladino');
  assert.ok(Math.hypot(paladino.x - temple.x, paladino.z - temple.z) < 12);
});

test('Lazy world streamer enforces distance rules and object caps', () => {
  const player = { x: 0, z: 0 };
  assert.equal(shouldLoadTemple(player, { x: TEMPLE_LOAD_DIST - 10, z: 0 }), true);
  assert.equal(shouldLoadTemple(player, { x: TEMPLE_LOAD_DIST + 10, z: 0 }), false);
  assert.equal(shouldUnloadDistance(player, { x: TEMPLE_UNLOAD_DIST + 5, z: 0 }, TEMPLE_UNLOAD_DIST), true);

  const houses = [
    { x: 120, z: 0 },
    { x: 20, z: 0 },
    { x: 50, z: 0 },
    { x: 80, z: 0 },
    { x: 250, z: 0 },
  ];
  const nearest = selectNearestIndices(player, houses, MAX_VISIBLE_HOUSES, HOUSE_LOAD_DIST);
  assert.deepEqual(nearest, [1, 2, 3]);

  assert.equal(getMaxVisibleTrees(false, false), 30);
  assert.equal(getMaxVisibleTrees(true, false), 12);
  assert.equal(getMaxVisibleTrees(false, true), 8);

  assert.equal(getMaxVisibleGrass(false, false), 200);
  assert.equal(getMaxVisibleGrass(true, false), 40);
  assert.equal(getMaxVisibleGrass(false, true), 0);
});

test('Performance mode disables shadows/particles and caps FPS cleanly', () => {
  const cfg = resolveGraphicsConfig(
    {
      adsSensitivity: 1,
      cameraSensitivity: 1,
      buildSensitivity: 1,
      graphicsQuality: 'performance',
      performanceMode: true,
      fpsLimit: 60,
      sfxVolume: 0.8,
      musicVolume: 0.4,
      voiceVolume: 0.8,
    },
    2,
    false
  );
  assert.equal(cfg.performanceMode, true);
  assert.equal(cfg.shadowsEnabled, false);
  assert.equal(cfg.particlesEnabled, false);
  assert.equal(cfg.fpsLimit, 60);
});

test('WORLD_GLB_URLS uses exact official GitHub RAW URLs and exports mobile detector', () => {
  assert.deepEqual(WORLD_GLB_URLS, {
    greekTemple: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/greek_temple.glb',
    greekAmphoras: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/greek_amphoras_set_02.glb',
    house: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/living_roomkitchenbedroom.glb',
    fantasyTree: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/fantasy_tree.glb',
    mushroomTree: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/mushroom__tree.glb',
    leafTree: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/leaf_tree.glb',
    realisticGrass: 'https://raw.githubusercontent.com/lal951313-beep/Boom-battle-/main/realistic_grass.glb',
  });
  assert.equal(typeof detectMobileDevice(), 'boolean');
});

