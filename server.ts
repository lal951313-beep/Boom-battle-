import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import type { BuildRule, GameMode, QuickChatMessage, RoomState } from './src/types/game.ts';

interface ServerPlayerSnapshot {
  id: string;
  name: string;
  skinId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  shield: number;
  weaponId: string;
  phase: string;
  updatedAt: number;
}

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  alive: boolean;
  playerName: string;
  skinId: string;
  roomCode: string | null;
}

interface ServerRoom {
  code: string;
  hostId: string;
  hostName: string;
  mode: GameMode;
  buildRule: BuildRule;
  members: Map<string, { id: string; name: string; skinId: string; ready: boolean }>;
  matchStates: Map<string, ServerPlayerSnapshot>;
}

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, ServerRoom>();

function toPublicRoom(room: ServerRoom): RoomState {
  return {
    code: room.code,
    hostName: room.hostName,
    mode: room.mode,
    buildRule: room.buildRule,
    members: Array.from(room.members.values()),
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastOnlineCount(): void {
  const onlineCount = clients.size;
  for (const client of clients.values()) {
    sendJson(client.ws, {
      kind: 'server_status',
      connected: true,
      clientId: client.id,
      onlineCount,
    });
  }
}

function broadcastRoomUpdate(room: ServerRoom): void {
  const publicRoom = toPublicRoom(room);
  for (const memberId of room.members.keys()) {
    const client = clients.get(memberId);
    if (client) {
      sendJson(client.ws, { kind: 'room_update', room: publicRoom });
    }
  }
}

function removeClientFromRoom(client: ConnectedClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.members.delete(client.id);
  room.matchStates.delete(client.id);

  if (room.members.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    const nextHost = Array.from(room.members.values())[0];
    if (nextHost) {
      room.hostId = nextHost.id;
      room.hostName = nextHost.name;
    }
  }

  broadcastRoomUpdate(room);
}

function generateRoomCode(): string {
  for (let i = 0; i < 20; i++) {
    const code = `BOOM-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!rooms.has(code)) return code;
  }
  return `BOOM-${Date.now().toString().slice(-4)}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      clients: clients.size,
      rooms: rooms.size,
    });
  });

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
    const id = `ws_${crypto.randomUUID().slice(0, 8)}`;
    const client: ConnectedClient = {
      id,
      ws,
      alive: true,
      playerName: 'Jogador',
      skinId: 'default',
      roomCode: null,
    };
    clients.set(id, client);

    sendJson(ws, {
      kind: 'server_status',
      connected: true,
      clientId: id,
      onlineCount: clients.size,
    });
    broadcastOnlineCount();

    ws.on('pong', () => {
      client.alive = true;
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');
      if (type === 'hello') {
        if (typeof msg.playerName === 'string' && msg.playerName.trim()) {
          client.playerName = msg.playerName.trim().slice(0, 15);
        }
        if (typeof msg.skinId === 'string' && msg.skinId.trim()) {
          client.skinId = msg.skinId.trim();
        }
        sendJson(ws, {
          kind: 'server_status',
          connected: true,
          clientId: id,
          onlineCount: clients.size,
        });
        return;
      }

      if (type === 'create_room') {
        removeClientFromRoom(client);
        const playerName =
          typeof msg.playerName === 'string' && msg.playerName.trim()
            ? msg.playerName.trim().slice(0, 15)
            : client.playerName;
        const skinId = typeof msg.skinId === 'string' ? msg.skinId : client.skinId;
        const mode = (msg.mode as GameMode) || 'squad';
        const buildRule = (msg.buildRule as BuildRule) || 'build';
        const code =
          typeof msg.code === 'string' && msg.code.startsWith('BOOM-') && !rooms.has(msg.code)
            ? msg.code
            : generateRoomCode();

        client.playerName = playerName;
        client.skinId = skinId;
        client.roomCode = code;

        const room: ServerRoom = {
          code,
          hostId: id,
          hostName: playerName,
          mode,
          buildRule,
          members: new Map([
            [id, { id, name: playerName, skinId, ready: true }],
          ]),
          matchStates: new Map(),
        };
        rooms.set(code, room);
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'join_room') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!rawCode.startsWith('BOOM-') || rawCode.length < 7) return;
        removeClientFromRoom(client);

        const playerName =
          typeof msg.playerName === 'string' && msg.playerName.trim()
            ? msg.playerName.trim().slice(0, 15)
            : client.playerName;
        const skinId = typeof msg.skinId === 'string' ? msg.skinId : client.skinId;
        client.playerName = playerName;
        client.skinId = skinId;
        client.roomCode = rawCode;

        let room = rooms.get(rawCode);
        if (!room) {
          room = {
            code: rawCode,
            hostId: id,
            hostName: playerName,
            mode: 'squad',
            buildRule: 'build',
            members: new Map(),
            matchStates: new Map(),
          };
          rooms.set(rawCode, room);
        }

        if (room.members.size < 4 || room.members.has(id)) {
          room.members.set(id, { id, name: playerName, skinId, ready: true });
        }
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'leave_room') {
        removeClientFromRoom(client);
        return;
      }

      if (type === 'set_ready' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        const member = room?.members.get(id);
        if (room && member) {
          member.ready = Boolean(msg.ready);
          broadcastRoomUpdate(room);
        }
        return;
      }

      if (type === 'set_mode' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (room && room.hostId === id) {
          if (typeof msg.mode === 'string') room.mode = msg.mode as GameMode;
          if (typeof msg.buildRule === 'string') room.buildRule = msg.buildRule as BuildRule;
          broadcastRoomUpdate(room);
        }
        return;
      }

      if (type === 'kick_member' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        const targetId = typeof msg.memberId === 'string' ? msg.memberId : '';
        if (room && room.hostId === id && targetId && targetId !== id) {
          const targetClient = clients.get(targetId);
          if (targetClient) {
            removeClientFromRoom(targetClient);
          } else {
            room.members.delete(targetId);
            broadcastRoomUpdate(room);
          }
        }
        return;
      }

      if (type === 'quick_chat') {
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 140) : '';
        if (!text) return;
        const message: QuickChatMessage = {
          id: `qc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender:
            typeof msg.sender === 'string' && msg.sender.trim()
              ? msg.sender.trim().slice(0, 15)
              : client.playerName,
          text,
          roomCode: client.roomCode ?? undefined,
          at: Date.now(),
        };
        if (client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (room) {
            for (const memberId of room.members.keys()) {
              const target = clients.get(memberId);
              if (target) sendJson(target.ws, { kind: 'quick_chat', message });
            }
          }
        } else {
          for (const target of clients.values()) {
            sendJson(target.ws, { kind: 'quick_chat', message });
          }
        }
        return;
      }

      if (type === 'match_launch' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        const mode = (msg.mode as GameMode) || room.mode;
        const buildRule = (msg.buildRule as BuildRule) || room.buildRule;
        room.mode = mode;
        room.buildRule = buildRule;
        for (const memberId of room.members.keys()) {
          if (memberId === id) continue;
          const target = clients.get(memberId);
          if (target) {
            sendJson(target.ws, {
              kind: 'match_launch',
              code: room.code,
              mode,
              buildRule,
            });
          }
        }
        return;
      }

      if (type === 'player_state' && client.roomCode) {
        const room = rooms.get(client.roomCode);
        const snap = msg.snapshot as Partial<ServerPlayerSnapshot> | undefined;
        if (!room || !snap) return;

        room.matchStates.set(id, {
          id,
          name: client.playerName,
          skinId: typeof snap.skinId === 'string' ? snap.skinId : client.skinId,
          x: Number(snap.x) || 0,
          y: Number(snap.y) || 0,
          z: Number(snap.z) || 0,
          yaw: Number(snap.yaw) || 0,
          hp: Number(snap.hp) || 0,
          shield: Number(snap.shield) || 0,
          weaponId: typeof snap.weaponId === 'string' ? snap.weaponId : 'pick_padrao',
          phase: typeof snap.phase === 'string' ? snap.phase : 'combat',
          updatedAt: Date.now(),
        });

        const playersForOthers = Array.from(room.matchStates.values()).filter(
          (p) => Date.now() - p.updatedAt < 6000
        );
        for (const memberId of room.members.keys()) {
          if (memberId === id) continue;
          const target = clients.get(memberId);
          if (target) {
            const others = playersForOthers
              .filter((p) => p.id !== memberId)
              .map((p) => ({
                id: p.id,
                name: p.name,
                skinId: p.skinId,
                x: p.x,
                y: p.y,
                z: p.z,
                yaw: p.yaw,
                hp: p.hp,
                shield: p.shield,
                weaponId: p.weaponId,
                isAlly: room.mode !== 'solo',
                phase: p.phase,
              }));
            sendJson(target.ws, {
              kind: 'match_players',
              code: room.code,
              players: others,
            });
          }
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(id);
      broadcastOnlineCount();
    });

    ws.on('error', () => {
      removeClientFromRoom(client);
      clients.delete(id);
    });
  });

  const heartbeat = setInterval(() => {
    for (const [id, client] of clients.entries()) {
      if (!client.alive) {
        removeClientFromRoom(client);
        clients.delete(id);
        client.ws.terminate();
        continue;
      }
      client.alive = false;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }, 25_000);

  wss.on('close', () => clearInterval(heartbeat));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[BOOM BATTLE Server] Listening on http://0.0.0.0:${PORT} (WS /ws)`);
  });
}

void startServer();
