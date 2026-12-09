import { BuildRule, GameMode, QuickChatMessage, RoomState } from '../types/game';

const ROOM_STORAGE_PREFIX = 'boom_battle_room_v3_';
const CHANNEL_NAME = 'boom_battle_rooms_v3';

export const QUICK_CHAT_PRESETS = [
  'Bora!',
  'Preciso de ajuda!',
  'Vem cá!',
] as const;

type RoomEventPayload =
  | { kind: 'room_update'; room: RoomState }
  | { kind: 'quick_chat'; message: QuickChatMessage }
  | { kind: 'match_launch'; code: string; mode: GameMode; buildRule: BuildRule };

class RoomSyncService {
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<(ev: RoomEventPayload) => void>();

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (e: MessageEvent<RoomEventPayload>) => {
        this.listeners.forEach((cb) => cb(e.data));
      };
    }
  }

  public subscribe(cb: (ev: RoomEventPayload) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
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
      members: [{ id: 'host', name: hostName, skinId, ready: true }],
    };
    this.saveRoom(room);
    this.broadcast({ kind: 'room_update', room });
    return room;
  }

  public joinRoom(
    rawCode: string,
    playerName: string,
    skinId: string
  ): RoomState | null {
    const code = rawCode.trim().toUpperCase();
    if (!code.startsWith('BOOM-') || code.length < 7) return null;

    const existing = this.loadRoom(code);
    if (existing) {
      const hasSelf = existing.members.some((m) => m.name === playerName);
      const updated: RoomState = {
        ...existing,
        members: hasSelf
          ? existing.members
          : [...existing.members.slice(0, 3), { id: `p_${Date.now()}`, name: playerName, skinId, ready: true }],
      };
      this.saveRoom(updated);
      this.broadcast({ kind: 'room_update', room: updated });
      return updated;
    }

    // Create/attach simulated online room when joining from another session code
    const simulatedRoom: RoomState = {
      code,
      hostName: 'LucasBuilder',
      mode: 'squad',
      buildRule: 'build',
      members: [
        { id: 'sim_host', name: 'LucasBuilder', skinId: 'skin_torres', ready: true },
        { id: `p_${Date.now()}`, name: playerName, skinId, ready: true },
      ],
    };
    this.saveRoom(simulatedRoom);
    this.broadcast({ kind: 'room_update', room: simulatedRoom });
    return simulatedRoom;
  }

  public broadcastRoomLaunch(code: string, mode: GameMode, buildRule: BuildRule) {
    this.broadcast({ kind: 'match_launch', code, mode, buildRule });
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
    return message;
  }

  private saveRoom(room: RoomState) {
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

  private broadcast(payload: RoomEventPayload) {
    try {
      this.channel?.postMessage(payload);
    } catch {
      // ignore closed channel
    }
  }
}

export const roomSync = new RoomSyncService();
