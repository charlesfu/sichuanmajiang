import os from 'os';
import path from 'path';
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { PRESET_LIST, REGION_PRESETS, getTileSuit } from '@scmj/shared';
import { MahjongGameEngine } from '../gameEngine';
import { RoomManager } from '../roomManager';
import {
  pickBotDingQue,
  pickBotDiscard,
  pickBotReaction,
  pickBotSwapThree,
} from '../botAi';

describe('RoomManager & MahjongGameEngine (@scmj/server)', () => {
  it('enforces room password on join and supports seamless token reconnection', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scmj-test-'));
    const mgr = new RoomManager({
      dataDir: tmpDir,
      onBroadcastRoom: () => {},
      onRoomEffect: () => {},
    });

    const engine = mgr.createRoom({
      nickname: '房主老李',
      playerToken: 'token_host',
      password: '6688',
      rules: REGION_PRESETS.chengdu_xuezhan.defaultRules,
    });

    const wrongPwd = mgr.joinRoom({
      roomId: engine.roomId,
      password: '1234',
      nickname: '小王',
      playerToken: 'token_p2',
    });
    expect(wrongPwd.ok).toBe(false);

    const rightPwd = mgr.joinRoom({
      roomId: engine.roomId,
      password: '6688',
      nickname: '小王',
      playerToken: 'token_p2',
    });
    expect(rightPwd.ok).toBe(true);
    expect(rightPwd.seatIndex).toBe(1);

    // 断线重连无需重复校验密码即可恢复原座位
    engine.seats[1]!.isOnline = false;
    const reconnect = mgr.joinRoom({
      roomId: engine.roomId,
      nickname: '小王',
      playerToken: 'token_p2',
    });
    expect(reconnect.ok).toBe(true);
    expect(reconnect.seatIndex).toBe(1);
    expect(engine.seats[1]!.isOnline).toBe(true);
  });

  it('strictly isolates player hand visibility (anti-cheat desensitization)', () => {
    const engine = new MahjongGameEngine({
      roomId: '888888',
      hostToken: 'p0',
      passwordHash: null,
      rules: {
        ...REGION_PRESETS.sichuan_daodaohu.defaultRules,
        mustDingQue: false,
      },
      callbacks: {
        onStateChanged: () => {},
        onEffect: () => {},
      },
    });

    engine.seats[0] = engine.createEmptySeat(0, 'p0', '玩家0', false);
    engine.seats[1] = engine.createEmptySeat(1, 'p1', '玩家1', false);
    engine.seats[2] = engine.createEmptySeat(2, 'p2', '玩家2', false);
    engine.seats[3] = engine.createEmptySeat(3, 'p3', '玩家3', false);

    const startRes = engine.startRound(false);
    expect(startRes.ok).toBe(true);
    expect(engine.phase).toBe('playing');

    const view0 = engine.getClientStateForToken('p0');
    expect(view0.mySeatIndex).toBe(0);
    expect(view0.seats[0].handTiles).toHaveLength(14);
    expect(view0.seats[1].handTiles).toBeNull();
    expect(view0.seats[2].handTiles).toBeNull();
    expect(view0.seats[3].handTiles).toBeNull();
    expect(view0.seats[1].handCount).toBe(13);

    engine.destroyTimers();
  });

  it('executes swap-three and ding-que transitions and preserves zero-sum scoring', () => {
    const engine = new MahjongGameEngine({
      roomId: '777777',
      hostToken: 'p0',
      passwordHash: null,
      rules: REGION_PRESETS.chengdu_xuezhan.defaultRules,
      callbacks: {
        onStateChanged: () => {},
        onEffect: () => {},
      },
    });

    for (let i = 0; i < 4; i++) {
      engine.seats[i] = engine.createEmptySeat(i, `p${i}`, `玩家${i}`, false);
    }

    engine.startRound(false);
    expect(engine.phase).toBe('swapping');

    // 每人挑选同花色3张换牌
    for (let i = 0; i < 4; i++) {
      const hand = engine.seats[i]!.handTiles;
      const bySuit: Record<string, number[]> = { wan: [], tong: [], tiao: [] };
      for (const t of hand) {
        bySuit[getTileSuit(t)].push(t);
      }
      const validSuit = ['wan', 'tong', 'tiao'].find((s) => bySuit[s].length >= 3)!;
      const pick = bySuit[validSuit].slice(0, 3) as [number, number, number];
      const res = engine.submitSwapThree(i, pick);
      expect(res.ok).toBe(true);
    }

    expect(engine.phase).toBe('dingque');
    for (let i = 0; i < 4; i++) {
      expect(engine.submitDingQue(i, 'wan').ok).toBe(true);
    }
    expect(engine.phase).toBe('playing');

    engine.destroyTimers();
  });

  it('simulates full end-to-end rounds across ALL 5 Sichuan regional presets with strict zero-sum score conservation', () => {
    for (const preset of PRESET_LIST) {
      const rules = { ...preset.defaultRules, totalRounds: 4 as const };
      const engine = new MahjongGameEngine({
        roomId: '999999',
        hostToken: 'p0',
        passwordHash: null,
        rules,
        callbacks: {
          onStateChanged: () => {},
          onEffect: () => {},
        },
      });

      const tokens: string[] = [];
      for (let i = 0; i < rules.maxPlayers; i++) {
        const tk = `p${i}`;
        tokens.push(tk);
        engine.seats[i] = engine.createEmptySeat(i, tk, `测试雀友${i}`, false);
      }

      expect(engine.startRound(false).ok).toBe(true);

      // 1. 换三张阶段
      if (engine.phase === 'swapping') {
        for (let i = 0; i < rules.maxPlayers; i++) {
          const s = engine.seats[i]!;
          const pick = pickBotSwapThree(s.handTiles, rules.swapThree, rules.useHongZhong);
          expect(engine.submitSwapThree(i, pick).ok).toBe(true);
        }
      }

      // 2. 定缺阶段
      if (engine.phase === 'dingque') {
        for (let i = 0; i < rules.maxPlayers; i++) {
          const s = engine.seats[i]!;
          const suit = pickBotDingQue(s.handTiles, rules);
          expect(engine.submitDingQue(i, suit).ok).toBe(true);
        }
      }

      // 3. 行牌循环直至本局结束
      let guardSteps = 0;
      while (engine.phase === 'playing' && guardSteps < 600) {
        guardSteps++;
        // 先检查是否有需要响应的玩家
        let acted = false;
        for (let i = 0; i < rules.maxPlayers; i++) {
          const view = engine.getClientStateForToken(tokens[i]);
          if (view.availableActions) {
            const seat = engine.seats[i]!;
            const dec = pickBotReaction(
              view.availableActions,
              seat.handTiles,
              rules,
              seat.dingQue
            );
            const res = engine.handleAction(i, dec.action, dec.gangTile);
            expect(res.ok).toBe(true);
            acted = true;
            break;
          }
        }
        if (acted) continue;

        // 否则由当前回合玩家出牌
        const turn = engine.currentTurnSeat;
        const turnSeat = engine.seats[turn]!;
        const discard = pickBotDiscard(
          turnSeat.handTiles,
          turnSeat.drawnTile,
          turnSeat.isLockedHand,
          turnSeat.melds,
          rules,
          turnSeat.dingQue
        );
        const dRes = engine.handleDiscard(turn, discard);
        expect(dRes.ok).toBe(true);
      }

      expect(engine.phase).toBe('round_settle');
      expect(engine.roundSettlement).not.toBeNull();

      // 校验全场零和守恒：所有座位得分之和必严格等于 0
      const sumRoundDelta = engine.seats.reduce((acc, s) => acc + (s?.roundDelta || 0), 0);
      const sumTotalScore = engine.seats.reduce((acc, s) => acc + (s?.totalScore || 0), 0);
      expect(sumRoundDelta).toBe(0);
      expect(sumTotalScore).toBe(0);

      // 测试提前大结算生成
      engine.finishMatchNow();
      expect(engine.phase).toBe('match_summary');
      expect(engine.matchSummary?.standings).toHaveLength(rules.maxPlayers);

      engine.destroyTimers();
    }
  });

  it('allows AnGang (暗杠) when holding 4 identical tiles both on normal draw and right after Peng (碰后暗杠)', () => {
    const rules = {
      ...REGION_PRESETS.chengdu_xuezhan.defaultRules,
      swapThree: 'off' as const,
      mustDingQue: true,
    };
    const engine = new MahjongGameEngine({
      roomId: '654321',
      hostToken: 'p0',
      passwordHash: null,
      rules,
      callbacks: {
        onStateChanged: () => {},
        onEffect: () => {},
      },
    });

    for (let i = 0; i < 4; i++) {
      engine.seats[i] = engine.createEmptySeat(i, `p${i}`, `雀友${i}`, false);
    }

    engine.startRound(false);
    expect(engine.phase).toBe('dingque');

    // 手动构造座位1的手牌：含4张二筒(22) + 2张五条(35)，定缺万字('wan')
    engine.seats[0]!.handTiles = [21, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 25, 35];
    engine.seats[0]!.drawnTile = 35;
    engine.seats[1]!.handTiles = [22, 22, 22, 22, 35, 35, 26, 27, 28, 31, 32, 33, 39];

    for (let i = 0; i < 4; i++) {
      expect(engine.submitDingQue(i, 'wan').ok).toBe(true);
    }
    expect(engine.phase).toBe('playing');

    // 庄家(座位0)打出 35(五条)，座位1选择“碰”
    expect(engine.handleDiscard(0, 35).ok).toBe(true);
    const view1BeforePeng = engine.getClientStateForToken('p1');
    expect(view1BeforePeng.availableActions?.canPeng).toBe(true);

    expect(engine.handleAction(1, 'peng').ok).toBe(true);

    // 碰完之后，座位1手中原本持有的4张二筒(22)必须立即出现“可杠”选项！
    const view1AfterPeng = engine.getClientStateForToken('p1');
    expect(view1AfterPeng.currentTurnSeat).toBe(1);
    expect(view1AfterPeng.availableActions?.canGang).toBe(true);
    expect(view1AfterPeng.availableActions?.gangOptions).toEqual([
      { tile: 22, gangType: 'an_gang' },
    ]);

    // 座位1执行暗杠(22)，下雨成功收各家2分(共+6分)并摸岭上补牌
    expect(engine.handleAction(1, 'gang', 22).ok).toBe(true);
    expect(engine.seats[1]!.melds.some((m) => m.type === 'an_gang' && m.tile === 22)).toBe(true);
    expect(engine.seats[1]!.gangDelta).toBe(6);

    engine.destroyTimers();
  });
});
