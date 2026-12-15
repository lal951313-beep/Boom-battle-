import type { RemotePlayerSnapshot } from '../engine/BattleRoyaleEngine';
import { BuildRule, GameMode, QuickChatMessage, RoomState } from '../types/game';

const ROOM_STORAGE_PREFIX = 'boom_battle_room_v3_';
const CHANNEL_NAME = 'boom_battle_rooms_v3';

export const QUICK_CHAT_PRESETS = [
  'Bora!',
  'Preciso de ajuda!',
  'Vem cá!',
] as const;

export interface RoomSyncStatus {
  connected: boolean;
  onlineCount: number;
  clientId: string | null;
}

export type RoomEventPayload =
  | { kind: 'room_update'; room: RoomState }
  | { kind: 'quick_chat'; message: QuickChatMessage }
  | { kind: 'match_launch'; code: string; mode: GameMode; buildRule: BuildRule }
  | { kind: 'match_players'; code: string; players: RemotePlayerSnapshot[] }
  | { kind: 'server_status'; connected: boolean; onlineCount: number; clientId: string | null };

class RoomSyncService {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<(ev: RoomEventPayload) => void>();
  private statusListeners = new Set<(status: RoomSyncStatus) => void>();
  private ws: WebSocket | null = null;
  private reconnectDelayMs = 1000;
  private reconnectTimer: number | null = null;
  private status: RoomSyncStatus = {
    connected: false,
    onlineCount: 1,
    clientId: null,
  };
  private lastHello: { playerName: string; skinId: string } | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (e: MessageEvent<RoomEventPayload>) => {
        this.emitEvent(e.data);
      };
    }
    if (typeof window !== 'undefined') {
      this.connectWebSocket();
    }
  }

  public getStatus(): RoomSyncStatus {
    return this.status;
  }

  public subscribeStatus(cb: (status: RoomSyncStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  public subscribe(cb: (ev: RoomEventPayload) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public identify(playerName: string, skinId: string): void {
    this.lastHello = { playerName, skinId };
    this.sendWs({ type: 'hello', playerName, skinId });
  }

  public generateRoomCode(): string {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `BOOM-${num}`;
  }

  public createRoom(
    hostName: string,
    skinId: string,
    mode: GameMode,
    buildRule: BuildRule
  ): RoomState {
    const code = this.generateRoomCode();
    const room: RoomState = {
      code,
      hostName,
      mode,
      buildRule,
      members: [{ id: this.status.clientId ?? 'host', name: hostName, skinId, ready: true }],
    };
    this.saveRoom(room);
    this.broadcast({ kind: 'room_update', room });
    this.sendWs({ type: 'create_room', code, playerName: hostName, skinId, mode, buildRule });
    return room;
  }

  public joinRoom(
    rawCode: string,
    playerName: string,
    skinId: string
  ): RoomState | null {
    const code = rawCode.trim().toUpperCase();
    if (!code.startsWith('BOOM-') || code.length < 7) return null;

    this.sendWs({ type: 'join_room', code, playerName, skinId });

    const existing = this.loadRoom(code);
    if (existing) {
      const hasSelf = existing.members.some((m) => m.name === playerName);
      const updated: RoomState = {
        ...existing,
        members: hasSelf
          ? existing.members
          : [
              ...existing.members.slice(0, 3),
              { id: this.status.clientId ?? `p_${Date.now()}`, name: playerName, skinId, ready: true },
            ],
      };
      this.saveRoom(updated);
      this.broadcast({ kind: 'room_update', room: updated });
      return updated;
    }

    const room: RoomState = {
      code,
      hostName: playerName,
      mode: 'squad',
      buildRule: 'build',
      members: [
        { id: this.status.clientId ?? `p_${Date.now()}`, name: playerName, skinId, ready: true },
      ],
    };
    this.saveRoom(room);
    this.broadcast({ kind: 'room_update', room });
    return room;
  }

  public leaveRoom(): void {
    this.sendWs({ type: 'leave_room' });
  }

  public setReady(ready: boolean): void {
    this.sendWs({ type: 'set_ready', ready });
  }

  public syncRoomMode(mode: GameMode, buildRule: BuildRule): void {
    this.sendWs({ type: 'set_mode', mode, buildRule });
  }

  public kickRoomMember(memberId: string): void {
    this.sendWs({ type: 'kick_member', memberId });
  }

  public broadcastRoomLaunch(code: string, mode: GameMode, buildRule: BuildRule): void {
    this.broadcast({ kind: 'match_launch', code, mode, buildRule });
    this.sendWs({ type: 'match_launch', code, mode, buildRule });
  }

  public sendQuickChat(sender: string, text: string, roomCode?: string): QuickChatMessage {
    const message: QuickChatMessage = {
      id: `qc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender,
      text,
      roomCode,
      at: Date.now(),
    };
    this.broadcast({ kind: 'quick_chat', message });
    this.sendWs({ type: 'quick_chat', sender, text, roomCode });
    return message;
  }

  public sendPlayerState(snapshot: Omit<RemotePlayerSnapshot, 'id' | 'isAlly'>): void {
    this.sendWs({ type: 'player_state', snapshot });
  }

  private connectWebSocket(): void {
    if (typeof window === 'undefined' || !('WebSocket' in window)) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.reconnectDelayMs = 1000;
        this.updateStatus({ ...this.status, connected: true });
        if (this.lastHello) {
          this.sendWs({ type: 'hello', ...this.lastHello });
        }
      };

      socket.onmessage = (e: MessageEvent<string>) => {
        try {
          const payload = JSON.parse(e.data) as RoomEventPayload;
          if (payload.kind === 'server_status') {
            this.updateStatus({
              connected: payload.connected,
              onlineCount: payload.onlineCount,
              clientId: payload.clientId,
            });
          } else if (payload.kind === 'room_update') {
            this.saveRoom(payload.room);
          }
          this.emitEvent(payload);
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        this.ws = null;
        this.updateStatus({ ...this.status, connected: false });
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || typeof window === 'undefined') return;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(15000, this.reconnectDelayMs * 2);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, delay);
  }

  private sendWs(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // ignore transient socket write failure
      }
    }
  }

  private updateStatus(next: RoomSyncStatus): void {
    this.status = next;
    this.statusListeners.forEach((cb) => cb(next));
  }

  private emitEvent(ev: RoomEventPayload): void {
    this.listeners.forEach((cb) => cb(ev));
  }

  private saveRoom(room: RoomState): void {
    try {
      localStorage.setItem(ROOM_STORAGE_PREFIX + room.code, JSON.stringify(room));
    } catch {
      // ignore storage quota
    }
  }

  private loadRoom(code: string): RoomState | null {
    try {
      const raw = localStorage.getItem(ROOM_STORAGE_PREFIX + code);
      if (!raw) return null;
      return JSON.parse(raw) as RoomState;
    } catch {
      return null;
    }
  }

  private broadcast(payload: RoomEventPayload): void {
    try {
      this.channel?.postMessage(payload);
    } catch {
      // ignore closed channel
    }
  }
}

export const roomSync = new RoomSyncService();
