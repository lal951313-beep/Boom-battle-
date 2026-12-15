import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTeamRumbleKill,
  createTeamRumbleState,
  evaluatePartyForMode,
  getWeaponAudioSignature,
  resolveFrameIntervalMs,
  resolveGraphicsConfig,
  rollChestLootTable,
  tickTeamRumbleTimer,
  trimPartyForMode,
} from './rules';
import type { PartyMember } from '../types/game';

const makeMember = (id: string, isPlayer = false): PartyMember => ({
  id,
  name: id,
  isPlayer,
  skinId: 'default',
  pickaxeId: 'pick_padrao',
  ready: true,
  speaking: false,
  muted: false,
});

test('party capacity guards enforce Solo/Duo/Trio/Squad/Team Rumble limits cleanly', () => {
  const four = [makeMember('me', true), makeMember('f1'), makeMember('f2'), makeMember('f3')];
  assert.equal(evaluatePartyForMode('solo', four).allowed, false);
  assert.equal(evaluatePartyForMode('duo', four).allowed, false);
  assert.equal(evaluatePartyForMode('trio', four).allowed, false);
  assert.equal(evaluatePartyForMode('squad', four).allowed, true);
  assert.equal(evaluatePartyForMode('team_rumble', four).allowed, true);

  const trimmed = trimPartyForMode(four, 'duo');
  assert.equal(trimmed.length, 2);
  assert.equal(trimmed[0].isPlayer, true);
});

test('Equipe Tumulto tracks Blue vs Red kills, score limit victory, and timer expiration', () => {
  let state = createTeamRumbleState(50, 300, 'blue');
  for (let i = 0; i < 49; i++) {
    state = applyTeamRumbleKill(state, 'blue');
  }
  assert.equal(state.winnerTeam, null);
  state = applyTeamRumbleKill(state, 'blue');
  assert.equal(state.blueScore, 50);
  assert.equal(state.winnerTeam, 'blue');

  const timerState = createTeamRumbleState(75, 5, 'blue');
  const withKills = applyTeamRumbleKill(timerState, 'red');
  const expired = tickTeamRumbleTimer(withKills, 10);
  assert.equal(expired.timeRemaining, 0);
  assert.equal(expired.winnerTeam, 'red');
});

test('graphics config respects FPS cap up to 200 FPS, 4K scaling, and software WebGL cap', () => {
  assert.ok(Math.abs(resolveFrameIntervalMs(200) - 5) < 0.001);
  assert.ok(Math.abs(resolveFrameIntervalMs(144) - 1000 / 144) < 0.001);

  const gpu4k = resolveGraphicsConfig(
    { graphicsQuality: 'custom', fpsLimit: 200, enable4K: true, fov: 95 },
    1.5,
    false
  );
  assert.equal(gpu4k.fpsLimit, 200);
  assert.equal(gpu4k.pixelRatio, 2.5);
  assert.equal(gpu4k.fov, 95);

  const sw = resolveGraphicsConfig(
    { graphicsQuality: 'ultra', fpsLimit: 120, enable4K: true },
    2,
    true
  );
  assert.equal(sw.pixelRatio, 1);
});

test('chest loot roll produces valid weapon, heal, and bonus drops for every rarity tier', () => {
  for (const rarity of ['common', 'rare', 'epic', 'legendary'] as const) {
    const roll = rollChestLootTable(rarity, () => 0.45);
    assert.ok(roll.weaponId.length > 0);
    assert.ok(roll.healId.length > 0);
    assert.ok(roll.bonusId.length > 0);
  }
});

test('weapon audio signatures distinguish categories and rarities', () => {
  const arCommon = getWeaponAudioSignature('ar', 'common');
  const arMythic = getWeaponAudioSignature('ar', 'mythic');
  const sniper = getWeaponAudioSignature('sniper', 'legendary');
  assert.ok(arMythic.basePitch > arCommon.basePitch);
  assert.ok(sniper.noiseDuration > arCommon.noiseDuration);
});
