export interface ReconnectMonitorClock {
  now: () => number;
  setTimeoutFn: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeoutFn: (id: ReturnType<typeof setTimeout>) => void;
  logOnce: (message: string) => void;
}

export interface ReconnectMonitorOptions extends Partial<ReconnectMonitorClock> {
  thresholdMs?: number;
}

export interface LobbyListenScopeInput {
  screen: 'lobby' | 'match';
  hasCloudAccount: boolean;
  uid?: string | null;
  authUid?: string | null;
  isPageVisible: boolean;
}

const TRANSIENT_ERROR_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'aborted',
  'cancelled',
  'network-request-failed',
]);

const NON_TRANSIENT_ERROR_CODES = new Set([
  'permission-denied',
  'unauthenticated',
  'invalid-argument',
  'already-exists',
  'not-found',
  'out-of-range',
  'unimplemented',
  'data-loss',
]);

const TRANSIENT_MESSAGE_PATTERN =
  /the client is offline|client is offline|offline|unavailable|network|failed to fetch|load failed|transport errored|webchannel|err_internet_disconnected|internet disconnected|timed out|timeout|connection reset|econnreset/i;

export function isTransientFirestoreNetworkError(error: unknown): boolean {
  if (!error) return false;

  const codeRaw =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const code = codeRaw.replace(/^firestore\//, '').replace(/^auth\//, '');

  if (NON_TRANSIENT_ERROR_CODES.has(code)) {
    return false;
  }
  if (TRANSIENT_ERROR_CODES.has(code)) {
    return true;
  }

  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message?: unknown }).message ?? '')
          : '';

  if (/permission[-_\s]?denied|missing or insufficient permissions/i.test(message)) {
    return false;
  }

  return TRANSIENT_MESSAGE_PATTERN.test(message);
}

export function shouldKeepLobbyListenActive(input: LobbyListenScopeInput): boolean {
  if (input.screen !== 'lobby') return false;
  if (!input.hasCloudAccount) return false;
  if (!input.uid || !input.authUid) return false;
  if (input.uid !== input.authUid) return false;
  if (!input.isPageVisible) return false;
  return true;
}

export function getReconnectBackoffDelayMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(10000, 1500 * Math.pow(2, safeAttempt));
}

export class FirestoreReconnectMonitor {
  private readonly thresholdMs: number;
  private readonly now: () => number;
  private readonly setTimeoutFn: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private readonly clearTimeoutFn: (id: ReturnType<typeof setTimeout>) => void;
  private readonly logOnce: (message: string) => void;

  private disconnectedAt: number | null = null;
  private loggedCurrentOutage = false;
  private timerId: ReturnType<typeof setTimeout> | null = null;

  constructor(options: ReconnectMonitorOptions = {}) {
    this.thresholdMs = options.thresholdMs ?? 10_000;
    this.now = options.now ?? (() => Date.now());
    this.setTimeoutFn = options.setTimeoutFn ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimeoutFn = options.clearTimeoutFn ?? ((id) => clearTimeout(id));
    this.logOnce = options.logOnce ?? ((msg) => console.warn(msg));
  }

  reportOffline(): void {
    if (this.disconnectedAt !== null) {
      return;
    }
    this.disconnectedAt = this.now();
    this.loggedCurrentOutage = false;

    this.timerId = this.setTimeoutFn(() => {
      this.timerId = null;
      if (this.disconnectedAt === null || this.loggedCurrentOutage) {
        return;
      }
      const elapsed = Math.max(this.thresholdMs, this.now() - this.disconnectedAt);
      const elapsedSec = Math.round(elapsed / 1000);
      this.loggedCurrentOutage = true;
      this.logOnce(
        `[Firestore] Sem conexão há ${elapsedSec}s. Usando cache local e tentando reconectar em segundo plano.`
      );
    }, this.thresholdMs);
  }

  reportOnline(): void {
    if (this.timerId !== null) {
      this.clearTimeoutFn(this.timerId);
      this.timerId = null;
    }
    this.disconnectedAt = null;
    this.loggedCurrentOutage = false;
  }

  isOffline(): boolean {
    return this.disconnectedAt !== null;
  }

  hasLoggedCurrentOutage(): boolean {
    return this.loggedCurrentOutage;
  }

  dispose(): void {
    this.reportOnline();
  }
}
