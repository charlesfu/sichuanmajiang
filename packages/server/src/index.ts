import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import {
  ActionChoice,
  ChatMessagePayload,
  RuleConfig,
  TileCode,
  TileSuit,
  normalizeRuleConfig,
} from '@scmj/shared';
import { RoomManager } from './roomManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '../../../.data');

const app = express();
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

interface SocketSession {
  roomId: string;
  playerToken: string;
}

const socketSessions = new Map<string, SocketSession>();

function broadcastRoomState(roomId: string): void {
  const engine = roomManager.getRoom(roomId);
  if (!engine) return;
  const socketsInRoom = io.sockets.adapter.rooms.get(roomId);
  if (!socketsInRoom) return;

  for (const sid of socketsInRoom) {
    const sock = io.sockets.sockets.get(sid);
    const sess = socketSessions.get(sid);
    if (sock && sess && sess.roomId === roomId) {
      sock.emit('room:state', engine.getClientStateForToken(sess.playerToken));
    }
  }
}

const roomManager = new RoomManager({
  dataDir: DATA_DIR,
  onBroadcastRoom: (roomId) => broadcastRoomState(roomId),
  onRoomEffect: (roomId, effect) => {
    io.to(roomId).emit('game:effect', effect);
  },
});

// 查询房间公开摘要（供输入房号或分享链接时预展示地区玩法与是否需要密码）
app.get('/api/rooms/:roomId/info', (req, res) => {
  const engine = roomManager.getRoom(req.params.roomId);
  if (!engine) {
    res.status(404).json({ exists: false, error: '房间不存在或已解散' });
    return;
  }
  const currentPlayers = engine.seats.filter((s) => s !== null).length;
  res.json({
    exists: true,
    roomId: engine.roomId,
    regionName: engine.rules.regionName,
    hasPassword: engine.passwordHash !== null,
    currentPlayers,
    maxPlayers: engine.rules.maxPlayers,
    phase: engine.phase,
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

function bindSocketToRoom(socket: Socket, roomId: string, playerToken: string): void {
  const prev = socketSessions.get(socket.id);
  if (prev && prev.roomId !== roomId) {
    socket.leave(prev.roomId);
  }
  socket.join(roomId);
  socketSessions.set(socket.id, { roomId, playerToken });
}

io.on('connection', (socket) => {
  socket.on(
    'room:create',
    (
      payload: {
        nickname: string;
        playerToken: string;
        password?: string;
        rules: RuleConfig;
      },
      ack?: (res: unknown) => void
    ) => {
      try {
        if (!payload?.playerToken || !payload?.rules) {
          ack?.({ ok: false, error: '参数不完整' });
          return;
        }
        const engine = roomManager.createRoom({
          nickname: payload.nickname || '川麻雀友',
          playerToken: payload.playerToken,
          password: payload.password,
          rules: payload.rules,
        });
        bindSocketToRoom(socket, engine.roomId, payload.playerToken);
        ack?.({ ok: true, roomId: engine.roomId, seatIndex: 0 });
        broadcastRoomState(engine.roomId);
      } catch (err) {
        ack?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'room:join',
    (
      payload: {
        roomId: string;
        password?: string;
        nickname: string;
        playerToken: string;
      },
      ack?: (res: unknown) => void
    ) => {
      const res = roomManager.joinRoom({
        roomId: String(payload?.roomId || ''),
        password: payload?.password,
        nickname: payload?.nickname || '川麻雀友',
        playerToken: payload?.playerToken || '',
      });
      if (!res.ok || !res.engine) {
        ack?.({ ok: false, error: res.error || '加入房间失败' });
        return;
      }
      bindSocketToRoom(socket, res.engine.roomId, payload.playerToken);
      ack?.({ ok: true, roomId: res.engine.roomId, seatIndex: res.seatIndex });
      broadcastRoomState(res.engine.roomId);
    }
  );

  socket.on('room:leave', (_payload, ack?: (res: unknown) => void) => {
    const sess = socketSessions.get(socket.id);
    if (sess) {
      socket.leave(sess.roomId);
      socketSessions.delete(socket.id);
      roomManager.leaveRoom(sess.roomId, sess.playerToken);
    }
    ack?.({ ok: true });
  });

  socket.on(
    'room:update_rules',
    (payload: { rules: RuleConfig }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      if (!sess || !engine || engine.hostToken !== sess.playerToken) {
        ack?.({ ok: false, error: '仅房主可修改规则' });
        return;
      }
      const res = engine.updateRules(normalizeRuleConfig(payload.rules));
      ack?.(res);
    }
  );

  socket.on(
    'room:add_bot',
    (payload: { seatIndex?: number }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      if (!sess || !engine || engine.hostToken !== sess.playerToken) {
        ack?.({ ok: false, error: '仅房主可添加AI机器人' });
        return;
      }
      ack?.(engine.addBot(payload?.seatIndex));
    }
  );

  socket.on(
    'room:remove_bot',
    (payload: { seatIndex: number }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      if (!sess || !engine || engine.hostToken !== sess.playerToken) {
        ack?.({ ok: false, error: '仅房主可移除AI机器人' });
        return;
      }
      ack?.(engine.removeBot(payload.seatIndex));
    }
  );

  socket.on(
    'room:ready',
    (payload: { ready: boolean }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      if (!sess || !engine) {
        ack?.({ ok: false, error: '未加入房间' });
        return;
      }
      const seat = engine.seats.find((s) => s?.playerToken === sess.playerToken);
      if (!seat) {
        ack?.({ ok: false, error: '未找到座位' });
        return;
      }
      seat.isReady = Boolean(payload?.ready);

      // 小局结算界面全员点击“继续下一局”后自动开新局
      if (
        engine.phase === 'round_settle' &&
        engine.seats.every((s) => s !== null && s.isReady)
      ) {
        engine.startRound(false);
      } else {
        broadcastRoomState(engine.roomId);
      }
      ack?.({ ok: true });
    }
  );

  socket.on(
    'room:start',
    (payload: { autoFillBots?: boolean }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      if (!sess || !engine) {
        ack?.({ ok: false, error: '房间不存在' });
        return;
      }
      if (engine.phase === 'waiting' && engine.hostToken !== sess.playerToken) {
        ack?.({ ok: false, error: '请等待房主开始游戏' });
        return;
      }
      ack?.(engine.startRound(Boolean(payload?.autoFillBots)));
    }
  );

  socket.on('room:end_match', (_payload, ack?: (res: unknown) => void) => {
    const sess = socketSessions.get(socket.id);
    const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
    if (!sess || !engine || engine.hostToken !== sess.playerToken) {
      ack?.({ ok: false, error: '仅房主可提前发起总结算' });
      return;
    }
    engine.finishMatchNow();
    ack?.({ ok: true });
  });

  socket.on('room:restart_match', (_payload, ack?: (res: unknown) => void) => {
    const sess = socketSessions.get(socket.id);
    const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
    if (!sess || !engine || engine.hostToken !== sess.playerToken) {
      ack?.({ ok: false, error: '仅房主可重开新一轮牌局' });
      return;
    }
    engine.resetMatchToWaiting();
    ack?.({ ok: true });
  });

  socket.on(
    'game:swap_three',
    (payload: { tiles: [TileCode, TileCode, TileCode] }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) {
        ack?.({ ok: false, error: '座位无效' });
        return;
      }
      seat.isTrustee = false;
      ack?.(engine.submitSwapThree(seat.seatIndex, payload.tiles));
    }
  );

  socket.on(
    'game:ding_que',
    (payload: { suit: TileSuit }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) {
        ack?.({ ok: false, error: '座位无效' });
        return;
      }
      seat.isTrustee = false;
      ack?.(engine.submitDingQue(seat.seatIndex, payload.suit));
    }
  );

  socket.on(
    'game:discard',
    (payload: { tile: TileCode }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) {
        ack?.({ ok: false, error: '座位无效' });
        return;
      }
      seat.isTrustee = false;
      ack?.(engine.handleDiscard(seat.seatIndex, payload.tile));
    }
  );

  socket.on(
    'game:action',
    (
      payload: { action: ActionChoice; gangTile?: TileCode },
      ack?: (res: unknown) => void
    ) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) {
        ack?.({ ok: false, error: '座位无效' });
        return;
      }
      seat.isTrustee = false;
      ack?.(engine.handleAction(seat.seatIndex, payload.action, payload.gangTile));
    }
  );

  socket.on(
    'game:toggle_trustee',
    (payload: { trustee: boolean }, ack?: (res: unknown) => void) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) {
        ack?.({ ok: false, error: '座位无效' });
        return;
      }
      seat.isTrustee = Boolean(payload?.trustee);
      broadcastRoomState(engine.roomId);
      ack?.({ ok: true });
    }
  );

  socket.on(
    'chat:send',
    (payload: { presetId?: string; text?: string; emoji?: string }) => {
      const sess = socketSessions.get(socket.id);
      const engine = sess ? roomManager.getRoom(sess.roomId) : undefined;
      const seat = engine?.seats.find((s) => s?.playerToken === sess?.playerToken);
      if (!engine || !seat) return;

      const msg: ChatMessagePayload = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        seatIndex: seat.seatIndex,
        nickname: seat.nickname,
        presetId: payload.presetId,
        text: payload.text ? String(payload.text).slice(0, 60) : undefined,
        emoji: payload.emoji ? String(payload.emoji).slice(0, 8) : undefined,
        timestamp: Date.now(),
      };
      io.to(engine.roomId).emit('chat:message', msg);
    }
  );

  socket.on('disconnect', () => {
    const sess = socketSessions.get(socket.id);
    if (!sess) return;
    socketSessions.delete(socket.id);

    // 检查该 playerToken 是否还有另一个连接在线
    const stillConnected = [...socketSessions.values()].some(
      (s) => s.roomId === sess.roomId && s.playerToken === sess.playerToken
    );
    if (stillConnected) return;

    const engine = roomManager.getRoom(sess.roomId);
    const seat = engine?.seats.find((s) => s?.playerToken === sess.playerToken);
    if (engine && seat) {
      seat.isOnline = false;
      broadcastRoomState(engine.roomId);
    }
  });
});

// 生产环境托管编译后的前端静态资源
const clientDistCandidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../client-dist'),
];
const clientDist = clientDistCandidates.find((p) => fs.existsSync(p));
if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

httpServer.listen(PORT, () => {
  console.log(`[巴蜀雀神 Server] Running on http://localhost:${PORT}`);
});
