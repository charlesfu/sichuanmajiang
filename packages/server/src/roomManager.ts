import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  GameEffectPayload,
  RuleConfig,
  normalizeRuleConfig,
} from '@scmj/shared';
import { MahjongGameEngine, ServerSeat } from './gameEngine';

export function hashPassword(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  return crypto.createHash('sha256').update(`scmj:${trimmed}`).digest('hex');
}

interface PersistedRoomSnapshot {
  roomId: string;
  hostToken: string;
  passwordHash: string | null;
  rules: RuleConfig;
  phase: MahjongGameEngine['phase'];
  roundNumber: number;
  dealerSeat: number;
  seats: Array<ServerSeat | null>;
  updatedAt: number;
}

export class RoomManager {
  private rooms = new Map<string, MahjongGameEngine>();
  private snapshotPath: string;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private onBroadcastRoom: (roomId: string) => void;
  private onRoomEffect: (roomId: string, effect: GameEffectPayload) => void;

  constructor(opts: {
    dataDir: string;
    onBroadcastRoom: (roomId: string) => void;
    onRoomEffect: (roomId: string, effect: GameEffectPayload) => void;
  }) {
    this.snapshotPath = path.join(opts.dataDir, 'rooms-snapshot.json');
    this.onBroadcastRoom = opts.onBroadcastRoom;
    this.onRoomEffect = opts.onRoomEffect;
    fs.mkdirSync(opts.dataDir, { recursive: true });
    this.restoreFromSnapshot();

    // 定期清理超过6小时无人活动的僵尸房间
    setInterval(() => this.cleanupStaleRooms(), 15 * 60 * 1000).unref();
  }

  private generateRoomId(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      const id = String(Math.floor(100000 + Math.random() * 900000));
      if (!this.rooms.has(id)) return id;
    }
    return String(Date.now()).slice(-6);
  }

  public getRoom(roomId: string): MahjongGameEngine | undefined {
    return this.rooms.get(roomId.trim());
  }

  public createRoom(params: {
    nickname: string;
    playerToken: string;
    password?: string;
    rules: RuleConfig;
  }): MahjongGameEngine {
    const roomId = this.generateRoomId();
    const normalizedRules = normalizeRuleConfig(params.rules);
    const passwordHash = hashPassword(params.password);

    const engine = new MahjongGameEngine({
      roomId,
      hostToken: params.playerToken,
      passwordHash,
      rules: normalizedRules,
      callbacks: {
        onStateChanged: () => {
          this.scheduleSaveSnapshot();
          this.onBroadcastRoom(roomId);
        },
        onEffect: (effect) => {
          this.onRoomEffect(roomId, effect);
        },
      },
    });

    engine.seats[0] = engine.createEmptySeat(
      0,
      params.playerToken,
      params.nickname.trim() || '川麻雀友',
      false
    );
    engine.seats[0].isReady = true;

    this.rooms.set(roomId, engine);
    this.scheduleSaveSnapshot();
    return engine;
  }

  public joinRoom(params: {
    roomId: string;
    password?: string;
    nickname: string;
    playerToken: string;
  }): { ok: boolean; engine?: MahjongGameEngine; seatIndex?: number; error?: string } {
    const engine = this.getRoom(params.roomId);
    if (!engine) {
      return { ok: false, error: '房间不存在或已解散，请核对6位房号' };
    }

    // 1. 若该玩家原本就在房间座位上（断线重连）
    const existingSeat = engine.seats.find((s) => s?.playerToken === params.playerToken);
    if (existingSeat) {
      existingSeat.isOnline = true;
      existingSeat.isTrustee = false;
      if (params.nickname.trim()) {
        existingSeat.nickname = params.nickname.trim();
      }
      this.scheduleSaveSnapshot();
      return { ok: true, engine, seatIndex: existingSeat.seatIndex };
    }

    // 2. 新玩家入座需校验房间密码
    if (engine.passwordHash !== null) {
      const inputHash = hashPassword(params.password);
      if (inputHash !== engine.passwordHash) {
        return { ok: false, error: '房间密码错误，请重新输入' };
      }
    }

    if (engine.phase !== 'waiting') {
      return { ok: false, error: '该房间牌局已开始，暂时无法中途加座' };
    }

    let emptyIdx = engine.seats.findIndex((s) => s === null);
    // 若满座但有AI机器人，允许真人自动顶替最后一个AI机器人的座位！
    if (emptyIdx === -1) {
      for (let i = engine.seats.length - 1; i >= 0; i--) {
        if (engine.seats[i]?.isBot) {
          emptyIdx = i;
          break;
        }
      }
    }

    if (emptyIdx === -1) {
      return { ok: false, error: '房间座位已满' };
    }

    engine.seats[emptyIdx] = engine.createEmptySeat(
      emptyIdx,
      params.playerToken,
      params.nickname.trim() || `雀友${emptyIdx + 1}`,
      false
    );
    engine.seats[emptyIdx]!.isReady = true;
    this.scheduleSaveSnapshot();
    return { ok: true, engine, seatIndex: emptyIdx };
  }

  public leaveRoom(roomId: string, playerToken: string): void {
    const engine = this.getRoom(roomId);
    if (!engine) return;
    const idx = engine.seats.findIndex((s) => s?.playerToken === playerToken);
    if (idx === -1) return;

    if (engine.phase === 'waiting') {
      engine.seats[idx] = null;
      const remainingHumans = engine.seats.filter((s) => s && !s.isBot);
      if (remainingHumans.length === 0) {
        engine.destroyTimers();
        this.rooms.delete(roomId);
        this.scheduleSaveSnapshot();
        return;
      }
      if (engine.hostToken === playerToken) {
        engine.hostToken = remainingHumans[0]!.playerToken;
      }
    } else {
      // 对局中途离开转为离线托管，保留座位以便随时凭房号重连回来
      const seat = engine.seats[idx]!;
      seat.isOnline = false;
      seat.isTrustee = true;
    }

    this.scheduleSaveSnapshot();
    this.onBroadcastRoom(roomId);
  }

  private scheduleSaveSnapshot(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveSnapshotNow();
    }, 2000);
  }

  private saveSnapshotNow(): void {
    try {
      const list: PersistedRoomSnapshot[] = [];
      for (const engine of this.rooms.values()) {
        list.push({
          roomId: engine.roomId,
          hostToken: engine.hostToken,
          passwordHash: engine.passwordHash,
          rules: engine.rules,
          phase: engine.phase === 'playing' || engine.phase === 'swapping' || engine.phase === 'dingque'
            ? 'waiting'
            : engine.phase,
          roundNumber: engine.roundNumber,
          dealerSeat: engine.dealerSeat,
          seats: engine.seats,
          updatedAt: engine.updatedAt,
        });
      }
      fs.writeFileSync(this.snapshotPath, JSON.stringify(list, null, 2), 'utf-8');
    } catch {
      // 忽略快照写入非致命异常
    }
  }

  private restoreFromSnapshot(): void {
    try {
      if (!fs.existsSync(this.snapshotPath)) return;
      const raw = fs.readFileSync(this.snapshotPath, 'utf-8');
      const list = JSON.parse(raw) as PersistedRoomSnapshot[];
      const cutoff = Date.now() - 6 * 60 * 60 * 1000;
      for (const item of list) {
        if (item.updatedAt < cutoff) continue;
        const engine = new MahjongGameEngine({
          roomId: item.roomId,
          hostToken: item.hostToken,
          passwordHash: item.passwordHash,
          rules: item.rules,
          callbacks: {
            onStateChanged: () => {
              this.scheduleSaveSnapshot();
              this.onBroadcastRoom(item.roomId);
            },
            onEffect: (effect) => {
              this.onRoomEffect(item.roomId, effect);
            },
          },
        });
        engine.phase = 'waiting';
        engine.roundNumber = item.roundNumber;
        engine.dealerSeat = item.dealerSeat;
        engine.seats = item.seats.map((s) =>
          s
            ? {
                ...s,
                isOnline: s.isBot,
                isTrustee: false,
                handTiles: [],
                drawnTile: null,
                melds: [],
                discards: [],
                wins: [],
              }
            : null
        );
        this.rooms.set(item.roomId, engine);
      }
    } catch {
      // 忽略损坏快照
    }
  }

  private cleanupStaleRooms(): void {
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const [roomId, engine] of this.rooms.entries()) {
      if (engine.updatedAt < cutoff) {
        engine.destroyTimers();
        this.rooms.delete(roomId);
      }
    }
  }
}
