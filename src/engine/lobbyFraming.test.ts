import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDragRotation, getLobbyCameraFraming } from './lobbyFraming';

test('desktop lobby framing pulls camera further back than legacy 6.2 to frame full character', () => {
  const desktop = getLobbyCameraFraming(16 / 9, false);
  assert.ok(desktop.position[2] >= 8.4, `Expected z >= 8.4, got ${desktop.position[2]}`);
  assert.equal(desktop.pedestalX, 0);
  assert.ok(desktop.lookAt[1] >= 1.0 && desktop.lookAt[1] <= 1.25);
});

test('portrait mobile lobby framing pulls camera further back to keep full body and squad inside viewport', () => {
  const desktop = getLobbyCameraFraming(16 / 9, false);
  const mobile = getLobbyCameraFraming(390 / 844, false);
  assert.ok(mobile.position[2] > desktop.position[2]);
});

test('battle pass preview framing keeps character centered on narrow viewports and offset on desktop', () => {
  const desktop = getLobbyCameraFraming(16 / 9, true);
  const mobile = getLobbyCameraFraming(390 / 844, true);
  assert.equal(desktop.pedestalX, 1.25);
  assert.equal(mobile.pedestalX, 0);
  assert.ok(desktop.position[2] >= 5.8);
});

test('applyDragRotation updates yaw strictly by drag delta and stays fixed when delta is 0', () => {
  const start = 0;
  const rotated = applyDragRotation(start, 150, 0.01);
  assert.ok(Math.abs(rotated - 1.5) < 1e-9);
  const afterRelease = applyDragRotation(rotated, 0, 0.01);
  assert.equal(afterRelease, rotated);
});
