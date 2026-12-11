import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FirestoreReconnectMonitor,
  getReconnectBackoffDelayMs,
  isTransientFirestoreNetworkError,
  shouldKeepLobbyListenActive,
} from './firestoreResilience';

test('isTransientFirestoreNetworkError distinguishes transient drops from permission errors', () => {
  assert.equal(
    isTransientFirestoreNetworkError({ code: 'unavailable', message: 'The service is currently unavailable.' }),
    true
  );
  assert.equal(
    isTransientFirestoreNetworkError(new Error('Failed to get document because the client is offline.')),
    true
  );
  assert.equal(
    isTransientFirestoreNetworkError(new Error("WebChannelConnection RPC 'Listen' stream transport errored")),
    true
  );
  assert.equal(
    isTransientFirestoreNetworkError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    false
  );
  assert.equal(
    isTransientFirestoreNetworkError(new Error('Missing or insufficient permissions.')),
    false
  );
});

test('FirestoreReconnectMonitor emits 0 logs when network recovers before 10 seconds', () => {
  let currentTime = 1000;
  const scheduled: Array<{ id: number; fn: () => void; at: number; cleared: boolean }> = [];
  let nextId = 1;
  const logs: string[] = [];

  const monitor = new FirestoreReconnectMonitor({
    thresholdMs: 10_000,
    now: () => currentTime,
    setTimeoutFn: (fn, ms) => {
      const entry = { id: nextId++, fn, at: currentTime + ms, cleared: false };
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeoutFn: (id) => {
      const found = scheduled.find((item) => item.id === (id as unknown as number));
      if (found) found.cleared = true;
    },
    logOnce: (msg) => logs.push(msg),
  });

  monitor.reportOffline();
  monitor.reportOffline();
  assert.equal(monitor.isOffline(), true);
  assert.equal(scheduled.length, 1);

  currentTime = 5500;
  monitor.reportOnline();
  assert.equal(monitor.isOffline(), false);
  assert.equal(scheduled[0].cleared, true);
  assert.equal(logs.length, 0);
});

test('FirestoreReconnectMonitor logs exactly once if outage exceeds 10 seconds and resets on reconnect', () => {
  let currentTime = 0;
  const scheduled: Array<{ id: number; fn: () => void; at: number; cleared: boolean }> = [];
  let nextId = 1;
  const logs: string[] = [];

  const monitor = new FirestoreReconnectMonitor({
    thresholdMs: 10_000,
    now: () => currentTime,
    setTimeoutFn: (fn, ms) => {
      const entry = { id: nextId++, fn, at: currentTime + ms, cleared: false };
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeoutFn: (id) => {
      const found = scheduled.find((item) => item.id === (id as unknown as number));
      if (found) found.cleared = true;
    },
    logOnce: (msg) => logs.push(msg),
  });

  monitor.reportOffline();
  currentTime = 10_000;
  if (!scheduled[0].cleared) scheduled[0].fn();

  monitor.reportOffline();
  currentTime = 20_000;
  assert.equal(logs.length, 1);
  assert.equal(monitor.hasLoggedCurrentOutage(), true);

  // Reconnect resets outage state; a second >=10s outage logs once again
  monitor.reportOnline();
  assert.equal(monitor.isOffline(), false);

  monitor.reportOffline();
  currentTime = 30_000;
  if (!scheduled[1].cleared) scheduled[1].fn();
  assert.equal(logs.length, 2);
});

test('shouldKeepLobbyListenActive allows Listen only when visible in lobby with matching cloud account', () => {
  assert.equal(
    shouldKeepLobbyListenActive({
      screen: 'lobby',
      hasCloudAccount: true,
      uid: 'u1',
      authUid: 'u1',
      isPageVisible: true,
    }),
    true
  );

  assert.equal(
    shouldKeepLobbyListenActive({
      screen: 'match',
      hasCloudAccount: true,
      uid: 'u1',
      authUid: 'u1',
      isPageVisible: true,
    }),
    false
  );

  assert.equal(
    shouldKeepLobbyListenActive({
      screen: 'lobby',
      hasCloudAccount: false,
      uid: 'u1',
      authUid: 'u1',
      isPageVisible: true,
    }),
    false
  );

  assert.equal(
    shouldKeepLobbyListenActive({
      screen: 'lobby',
      hasCloudAccount: true,
      uid: 'u1',
      authUid: 'u1',
      isPageVisible: false,
    }),
    false
  );
});

test('getReconnectBackoffDelayMs caps exponential backoff at 10s', () => {
  assert.equal(getReconnectBackoffDelayMs(0), 1500);
  assert.equal(getReconnectBackoffDelayMs(1), 3000);
  assert.equal(getReconnectBackoffDelayMs(2), 6000);
  assert.equal(getReconnectBackoffDelayMs(3), 10000);
  assert.equal(getReconnectBackoffDelayMs(10), 10000);
});
