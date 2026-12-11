import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldRequestMicrophoneCapture, voiceChat } from './voiceChat';

test('shouldRequestMicrophoneCapture returns false in lobby even when voice is enabled', () => {
  assert.equal(
    shouldRequestMicrophoneCapture({ inMatch: false, voiceEnabled: true, inGroup: true }),
    false
  );
  assert.equal(
    shouldRequestMicrophoneCapture({ inMatch: true, voiceEnabled: false, inGroup: true }),
    false
  );
  assert.equal(
    shouldRequestMicrophoneCapture({ inMatch: true, voiceEnabled: true, inGroup: false }),
    false
  );
  assert.equal(
    shouldRequestMicrophoneCapture({ inMatch: true, voiceEnabled: true, inGroup: true }),
    true
  );
});

test('voiceChat.configure does not invoke getUserMedia while in lobby (allowMicCapture=false)', () => {
  let getUserMediaCalls = 0;
  const origMediaDevices = (globalThis as { navigator?: { mediaDevices?: unknown } }).navigator?.mediaDevices;

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => {
          getUserMediaCalls += 1;
          throw new Error('Should not be called in lobby');
        },
      },
    },
  });

  try {
    voiceChat.configure({
      enabled: true,
      pushToTalk: true,
      muted: false,
      loopback: false,
      allowMicCapture: false,
    });
    assert.equal(getUserMediaCalls, 0);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: origMediaDevices ? { mediaDevices: origMediaDevices } : undefined,
    });
  }
});
