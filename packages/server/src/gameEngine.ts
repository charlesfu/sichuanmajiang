import {
  ActionChoice,
  AvailableActions,
  ClientRoomState,
  ClientSeatView,
  ExposedMeld,
  FanResult,
  GameEffectPayload,
  GamePhase,
  GangOption,
  HONG_ZHONG,
  LastDiscardInfo,
  MatchSummaryStats,
  RoundSettlement,
  RuleConfig,
  ScoreLedgerItem,
  SwapDirection,
  TileCode,
  TileSuit,
  WinRecord,
  buildDeck,
  evaluateHu,
  getTingOptions,
  getTileName,
  getTileSuit,
  hasDingQueTile,
  shuffleDeck,
  sortHand,
} from '@scmj/shared';
import {
  pickBotDingQue,
  pickBotDiscard,
  pickBotReaction,
  pickBotSwapThree,
} from './botAi';

export interface ServerSeat {
  seatIndex: number;
  playerToken: string;
  nickname: string;
  isBot: boolean;
  isOnline: boolean;
  isTrustee: boolean;
  isReady: boolean;
  totalScore: number;
  roundDelta: number;
  gangDelta: number;
  huDelta: number;
  chaJiaoDelta: number;
  handTiles: TileCode[];
  drawnTile: TileCode | null;
  melds: ExposedMeld[];
  discards: TileCode[];
  dingQue: TileSuit | null;
  swapChoice: [TileCode, TileCode, TileCode] | null;
  swapReceived: TileCode[] | null;
  hasHu: boolean;
  isLockedHand: boolean;
  wins: WinRecord[];
  missedHuMaxScore: number | null;
  // 多局统计
  totalWinCount: number;
  totalZimoCount: number;
  totalDianPaoCount: number;
  totalGangCount: number;
  maxFanWon: number;
}

interface GangTransaction {
  id: string;
  gangSeat: number;
  gangType: 'ming_gang' | 'ba_gang' | 'an_gang';
  tile: TileCode;
  payments: Array<{ fromSeat: number; amount: number }>;
  transferred: boolean;
}

interface PendingResponseEntry {
  seatIndex: number;
  available: AvailableActions;
  huEval?: FanResult;
  chosen?: { action: ActionChoice; gangTile?: TileCode };
}

interface PendingResponseContext {
  kind: 'discard' | 'qiang_gang';
  sourceSeat: number;
  tile: TileCode;
  isGangShangPaoCandidate: boolean;
  gangTxIdsForTransfer: string[];
  entries: Map<number, PendingResponseEntry>;
}

export interface EngineCallbacks {
  onStateChanged: () => void;
  onEffect: (effect: GameEffectPayload) => void;
}

const TURN_TIMEOUT_MS = 18_000;
const BOT_THINK_MS = 750;
const TRUSTEE_THINK_MS = 900;

export class MahjongGameEngine {
  public roomId: string;
  public hostToken: string;
  public passwordHash: string | null;
  public rules: RuleConfig;
  public phase: GamePhase = 'waiting';
  public roundNumber = 0;
  public dealerSeat = 0;
  public currentTurnSeat = 0;
  public wall: TileCode[] = [];
  public seats: Array<ServerSeat | null>;
  public lastDiscard: LastDiscardInfo | null = null;
  public swapDirection: SwapDirection = 'clockwise';
  public turnDeadlineMs: number | null = null;
  public roundSettlement: RoundSettlement | null = null;
  public matchSummary: MatchSummaryStats | null = null;
  public updatedAt: number = Date.now();

  private ledger: ScoreLedgerItem[] = [];
  private gangTransactions: GangTransaction[] = [];
  private winSequenceCounter = 0;
  private firstWinnerSeat: number | null = null;
  private multiWinPaoSeat: number | null = null;

  // 当前行动轮次的杠状态（用于杠上开花、点杠花归属、杠上炮呼叫转移）
  private activeTurnIsGangDraw = false;
  private activeTurnDianGangFromSeat: number | null = null;
  private activeTurnGangTxIds: string[] = [];

  // 天地胡辅助判定：总摸打巡数及各座位是否已动过牌
  private dealerFirstTurnPure = false;
  private seatHasActed: boolean[] = [];
  private anyMeldOccurred = false;

  private pendingResponse: PendingResponseContext | null = null;
  private selfTurnAvailable: AvailableActions | null = null;

  private actionTimer: ReturnType<typeof setTimeout> | null = null;
  private botTimers: Array<ReturnType<typeof setTimeout>> = [];
  private callbacks: EngineCallbacks;

  constructor(opts: {
    roomId: string;
    hostToken: string;
    passwordHash: string | null;
    rules: RuleConfig;
    callbacks: EngineCallbacks;
  }) {
    this.roomId = opts.roomId;
    this.hostToken = opts.hostToken;
    this.passwordHash = opts.passwordHash;
    this.rules = opts.rules;
    this.callbacks = opts.callbacks;
    this.seats = new Array(this.rules.maxPlayers).fill(null);
  }

  public destroyTimers(): void {
    if (this.actionTimer) {
      clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
    for (const t of this.botTimers) {
      clearTimeout(t);
    }
    this.botTimers = [];
  }

  private scheduleBotTimer(fn: () => void, delayMs: number): void {
    const timer = setTimeout(() => {
      this.botTimers = this.botTimers.filter((x) => x !== timer);
      fn();
    }, delayMs);
    this.botTimers.push(timer);
  }

  private setPhaseDeadline(timeoutMs: number, onTimeout: () => void): void {
    if (this.actionTimer) {
      clearTimeout(this.actionTimer);
    }
    this.turnDeadlineMs = Date.now() + timeoutMs;
    this.actionTimer = setTimeout(() => {
      this.actionTimer = null;
      onTimeout();
    }, timeoutMs);
  }

  private touch(): void {
    this.updatedAt = Date.now();
    this.callbacks.onStateChanged();
  }

  public createEmptySeat(
    seatIndex: number,
    playerToken: string,
    nickname: string,
    isBot: boolean
  ): ServerSeat {
    return {
      seatIndex,
      playerToken,
      nickname,
      isBot,
      isOnline: true,
      isTrustee: false,
      isReady: isBot,
      totalScore: 0,
      roundDelta: 0,
      gangDelta: 0,
      huDelta: 0,
      chaJiaoDelta: 0,
      handTiles: [],
      drawnTile: null,
      melds: [],
      discards: [],
      dingQue: null,
      swapChoice: null,
      swapReceived: null,
      hasHu: false,
      isLockedHand: false,
      wins: [],
      missedHuMaxScore: null,
      totalWinCount: 0,
      totalZimoCount: 0,
      totalDianPaoCount: 0,
      totalGangCount: 0,
      maxFanWon: 0,
    };
  }

  public updateRules(newRules: RuleConfig): { ok: boolean; error?: string } {
    if (this.phase !== 'waiting' || this.roundNumber > 0) {
      return { ok: false, error: '牌局开始后不可修改规则' };
    }
    const occupiedCount = this.seats.filter((s) => s !== null).length;
    if (occupiedCount > newRules.maxPlayers) {
      // 若从4人切3人且多出的是机器人，自动移除尾部机器人
      const extraSeat = this.seats[3];
      if (newRules.maxPlayers === 3 && extraSeat && extraSeat.isBot) {
        this.seats[3] = null;
      } else {
        return { ok: false, error: '当前房间人数超过新玩法上限，请先移除多余座位' };
      }
    }
    const oldSeats = this.seats.filter((s): s is ServerSeat => s !== null);
    this.rules = newRules;
    this.seats = new Array(newRules.maxPlayers).fill(null);
    oldSeats.slice(0, newRules.maxPlayers).forEach((s, idx) => {
      s.seatIndex = idx;
      this.seats[idx] = s;
    });
    this.touch();
    return { ok: true };
  }

  public addBot(targetSeat?: number): { ok: boolean; error?: string } {
    if (this.phase !== 'waiting') {
      return { ok: false, error: '仅准备阶段可添加机器人' };
    }
    const botNames = ['川麻幺妹(AI)', '茶馆老辈子(AI)', '锦江雀神(AI)', '宽窄巷子(AI)'];
    let seatIdx = targetSeat ?? this.seats.findIndex((s) => s === null);
    if (seatIdx < 0 || seatIdx >= this.rules.maxPlayers || this.seats[seatIdx] !== null) {
      return { ok: false, error: '没有空余座位' };
    }
    const usedNames = new Set(this.seats.filter(Boolean).map((s) => s!.nickname));
    const name = botNames.find((n) => !usedNames.has(n)) || `巴蜀机器人${seatIdx + 1}`;
    this.seats[seatIdx] = this.createEmptySeat(
      seatIdx,
      `bot_${this.roomId}_${seatIdx}_${Date.now()}`,
      name,
      true
    );
    this.touch();
    return { ok: true };
  }

  public removeBot(seatIdx: number): { ok: boolean; error?: string } {
    if (this.phase !== 'waiting') {
      return { ok: false, error: '对局进行中无法移除座位' };
    }
    const s = this.seats[seatIdx];
    if (!s || !s.isBot) {
      return { ok: false, error: '该座位不是AI机器人' };
    }
    this.seats[seatIdx] = null;
    this.touch();
    return { ok: true };
  }

  public startRound(autoFillBots = false): { ok: boolean; error?: string } {
    if (this.phase !== 'waiting' && this.phase !== 'round_settle') {
      return { ok: false, error: '当前状态无法开局' };
    }

    if (autoFillBots && this.phase === 'waiting') {
      for (let i = 0; i < this.rules.maxPlayers; i++) {
        if (!this.seats[i]) {
          this.addBot(i);
        }
      }
    }

    if (this.seats.some((s) => s === null)) {
      return { ok: false, error: `座位未满（需凑齐${this.rules.maxPlayers}人或添加AI补位）` };
    }

    this.destroyTimers();
    this.roundNumber += 1;
    this.roundSettlement = null;
    this.matchSummary = null;
    this.lastDiscard = null;
    this.pendingResponse = null;
    this.selfTurnAvailable = null;
    this.ledger = [];
    this.gangTransactions = [];
    this.winSequenceCounter = 0;
    this.firstWinnerSeat = null;
    this.multiWinPaoSeat = null;
    this.activeTurnIsGangDraw = false;
    this.activeTurnDianGangFromSeat = null;
    this.activeTurnGangTxIds = [];
    this.anyMeldOccurred = false;

    if (this.dealerSeat >= this.rules.maxPlayers) {
      this.dealerSeat = 0;
    }
    this.currentTurnSeat = this.dealerSeat;
    this.dealerFirstTurnPure = true;
    this.seatHasActed = new Array(this.rules.maxPlayers).fill(false);

    // 洗牌与发牌
    const deck = shuffleDeck(
      buildDeck({
        twoSuitOnly: this.rules.twoSuitOnly,
        useHongZhong: this.rules.useHongZhong,
      })
    );

    for (let i = 0; i < this.rules.maxPlayers; i++) {
      const seat = this.seats[i]!;
      seat.isReady = seat.isBot;
      seat.roundDelta = 0;
      seat.gangDelta = 0;
      seat.huDelta = 0;
      seat.chaJiaoDelta = 0;
      seat.melds = [];
      seat.discards = [];
      seat.dingQue = null;
      seat.swapChoice = null;
      seat.swapReceived = null;
      seat.hasHu = false;
      seat.isLockedHand = false;
      seat.wins = [];
      seat.missedHuMaxScore = null;
      const count = i === this.dealerSeat ? 14 : 13;
      const dealt = deck.splice(0, count);
      seat.handTiles = sortHand(dealt, null, this.rules.useHongZhong);
      seat.drawnTile = i === this.dealerSeat ? dealt[dealt.length - 1] : null;
    }

    this.wall = deck;

    // 决定进入 换三张 -> 定缺 -> 行牌
    if (this.rules.swapThree !== 'off') {
      this.enterSwappingPhase();
    } else if (this.rules.mustDingQue) {
      this.enterDingQuePhase();
    } else {
      this.enterPlayingPhaseFromStart();
    }

    return { ok: true };
  }

  private enterSwappingPhase(): void {
    this.phase = 'swapping';
    const dirs: SwapDirection[] =
      this.rules.maxPlayers === 3
        ? ['clockwise', 'counterclockwise']
        : ['clockwise', 'counterclockwise', 'across'];
    this.swapDirection = dirs[Math.floor(Math.random() * dirs.length)];

    // AI 与托管玩家自动选三张
    for (const s of this.seats) {
      if (s && (s.isBot || s.isTrustee || !s.isOnline)) {
        this.scheduleBotTimer(() => {
          if (this.phase === 'swapping' && !s.swapChoice) {
            const pick = pickBotSwapThree(
              s.handTiles,
              this.rules.swapThree,
              this.rules.useHongZhong
            );
            this.submitSwapThree(s.seatIndex, pick);
          }
        }, BOT_THINK_MS);
      }
    }

    this.setPhaseDeadline(TURN_TIMEOUT_MS, () => {
      if (this.phase !== 'swapping') return;
      for (const s of this.seats) {
        if (s && !s.swapChoice) {
          const pick = pickBotSwapThree(
            s.handTiles,
            this.rules.swapThree,
            this.rules.useHongZhong
          );
          this.submitSwapThree(s.seatIndex, pick);
        }
      }
    });

    this.touch();
  }

  public submitSwapThree(
    seatIdx: number,
    tiles: [TileCode, TileCode, TileCode]
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'swapping') {
      return { ok: false, error: '当前不在换三张阶段' };
    }
    const seat = this.seats[seatIdx];
    if (!seat || seat.swapChoice) {
      return { ok: false, error: '已提交过换三张' };
    }
    if (!Array.isArray(tiles) || tiles.length !== 3) {
      return { ok: false, error: '必须选择3张牌' };
    }
    if (this.rules.useHongZhong && tiles.some((t) => t === HONG_ZHONG)) {
      return { ok: false, error: '红中癞子不可用于换三张' };
    }
    if (this.rules.swapThree === 'same_suit') {
      const s0 = getTileSuit(tiles[0]);
      if (s0 === 'zi' || tiles.some((t) => getTileSuit(t) !== s0)) {
        return { ok: false, error: '请选择3张相同花色的序数牌' };
      }
    }

    // 校验玩家手牌确实拥有这3张牌
    const tempHand = [...seat.handTiles];
    for (const t of tiles) {
      const idx = tempHand.indexOf(t);
      if (idx === -1) {
        return { ok: false, error: '所选牌不在手牌中' };
      }
      tempHand.splice(idx, 1);
    }

    seat.swapChoice = tiles;

    // 检查是否全员已选好
    if (this.seats.every((s) => s && s.swapChoice !== null)) {
      this.executeSwapThree();
    } else {
      this.touch();
    }
    return { ok: true };
  }

  private executeSwapThree(): void {
    const n = this.rules.maxPlayers;
    // 先从各家手牌扣除选出的3张
    for (let i = 0; i < n; i++) {
      const seat = this.seats[i]!;
      for (const t of seat.swapChoice!) {
        const idx = seat.handTiles.indexOf(t);
        if (idx !== -1) seat.handTiles.splice(idx, 1);
      }
    }

    // 按方向交换
    for (let i = 0; i < n; i++) {
      let targetIdx = (i + 1) % n;
      if (this.swapDirection === 'counterclockwise') {
        targetIdx = (i + n - 1) % n;
      } else if (this.swapDirection === 'across' && n === 4) {
        targetIdx = (i + 2) % 4;
      }
      const receiver = this.seats[targetIdx]!;
      const incoming = [...this.seats[i]!.swapChoice!];
      receiver.swapReceived = incoming;
      receiver.handTiles.push(...incoming);
      receiver.handTiles = sortHand(receiver.handTiles, null, this.rules.useHongZhong);
      if (targetIdx === this.dealerSeat) {
        receiver.drawnTile = incoming[incoming.length - 1];
      } else {
        receiver.drawnTile = null;
      }
    }

    const dirLabel =
      this.swapDirection === 'clockwise'
        ? '顺时针换牌'
        : this.swapDirection === 'counterclockwise'
          ? '逆时针换牌'
          : '对家换牌';

    this.callbacks.onEffect({
      type: 'swap_done',
      seatIndex: this.dealerSeat,
      label: dirLabel,
    });

    if (this.rules.mustDingQue) {
      this.enterDingQuePhase();
    } else {
      this.enterPlayingPhaseFromStart();
    }
  }

  private enterDingQuePhase(): void {
    this.phase = 'dingque';

    for (const s of this.seats) {
      if (s && (s.isBot || s.isTrustee || !s.isOnline)) {
        this.scheduleBotTimer(() => {
          if (this.phase === 'dingque' && !s.dingQue) {
            this.submitDingQue(s.seatIndex, pickBotDingQue(s.handTiles, this.rules));
          }
        }, BOT_THINK_MS);
      }
    }

    this.setPhaseDeadline(TURN_TIMEOUT_MS, () => {
      if (this.phase !== 'dingque') return;
      for (const s of this.seats) {
        if (s && !s.dingQue) {
          this.submitDingQue(s.seatIndex, pickBotDingQue(s.handTiles, this.rules));
        }
      }
    });

    this.touch();
  }

  public submitDingQue(seatIdx: number, suit: TileSuit): { ok: boolean; error?: string } {
    if (this.phase !== 'dingque') {
      return { ok: false, error: '当前不在定缺阶段' };
    }
    if (this.rules.twoSuitOnly && suit === 'wan') {
      return { ok: false, error: '两房牌无万字可定缺' };
    }
    const seat = this.seats[seatIdx];
    if (!seat || seat.dingQue !== null) {
      return { ok: false, error: '已提交过定缺' };
    }

    seat.dingQue = suit;
    seat.handTiles = sortHand(seat.handTiles, suit, this.rules.useHongZhong);

    if (this.seats.every((s) => s && s.dingQue !== null)) {
      this.enterPlayingPhaseFromStart();
    } else {
      this.touch();
    }
    return { ok: true };
  }

  private enterPlayingPhaseFromStart(): void {
    this.phase = 'playing';
    this.currentTurnSeat = this.dealerSeat;
    this.beginSelfTurnAfterHave14(this.dealerSeat, false);
  }

  /**
   * 某位玩家手中已持有 3k+2 张牌（庄家起手 / 正常摸牌 / 杠后补牌），计算其自摸/暗杠/巴杠动作并等待其决策或出牌
   */
  private computeSelfTurnGangOptions(
    seat: ServerSeat,
    excludeBaGangTile?: TileCode
  ): GangOption[] {
    const gangOptions: GangOption[] = [];
    if (this.wall.length === 0) return gangOptions;

    const counts = new Map<TileCode, number>();
    for (const t of seat.handTiles) {
      counts.set(t, (counts.get(t) || 0) + 1);
    }

    for (const [tile, cnt] of counts.entries()) {
      if (this.rules.useHongZhong && tile === HONG_ZHONG) continue;
      if (this.rules.mustDingQue && seat.dingQue && getTileSuit(tile) === seat.dingQue) continue;

      if (cnt === 4) {
        if (seat.isLockedHand) {
          const afterGang = seat.handTiles.filter((t) => t !== tile);
          const fakeMelds: ExposedMeld[] = [...seat.melds, { type: 'an_gang', tile }];
          if (getTingOptions(afterGang, fakeMelds, this.rules, seat.dingQue).length === 0) {
            continue;
          }
        }
        gangOptions.push({ tile, gangType: 'an_gang' });
      }
    }

    for (const m of seat.melds) {
      if (m.type === 'peng' && (counts.get(m.tile) || 0) >= 1) {
        if (excludeBaGangTile !== undefined && m.tile === excludeBaGangTile) {
          continue;
        }
        if (this.rules.mustDingQue && seat.dingQue && getTileSuit(m.tile) === seat.dingQue) {
          continue;
        }
        if (seat.isLockedHand && seat.drawnTile !== m.tile) {
          continue;
        }
        gangOptions.push({ tile: m.tile, gangType: 'ba_gang' });
      }
    }

    return gangOptions;
  }

  private beginSelfTurnAfterHave14(seatIdx: number, isGangDraw: boolean): void {
    const seat = this.seats[seatIdx]!;
    this.currentTurnSeat = seatIdx;
    this.pendingResponse = null;
    this.activeTurnIsGangDraw = isGangDraw;
    if (!isGangDraw) {
      this.activeTurnDianGangFromSeat = null;
      this.activeTurnGangTxIds = [];
    }

    // 自己摸牌后解除过手胡限制
    seat.missedHuMaxScore = null;

    // 检测自摸胡
    const winTile = seat.drawnTile ?? seat.handTiles[seat.handTiles.length - 1];
    const handBeforeWin = [...seat.handTiles];
    const wIdx = handBeforeWin.lastIndexOf(winTile);
    if (wIdx !== -1) handBeforeWin.splice(wIdx, 1);

    const isTianHu =
      this.rules.tianDiHu &&
      seatIdx === this.dealerSeat &&
      this.dealerFirstTurnPure &&
      !this.anyMeldOccurred &&
      !isGangDraw;

    const isDiHu =
      this.rules.tianDiHu &&
      seatIdx !== this.dealerSeat &&
      !this.seatHasActed[seatIdx] &&
      !this.anyMeldOccurred &&
      !isGangDraw;

    const huRes = evaluateHu(handBeforeWin, winTile, seat.melds, this.rules, seat.dingQue, {
      isSelfDraw: true,
      isGangShangHua: isGangDraw,
      isHaiDiLaoYue: this.wall.length === 0,
      isTianHu,
      isDiHu,
    });

    // 检测暗杠与巴杠
    const gangOptions = this.computeSelfTurnGangOptions(seat);

    if (huRes.canHu || gangOptions.length > 0) {
      this.selfTurnAvailable = {
        canHu: huRes.canHu,
        canPeng: false,
        canGang: gangOptions.length > 0,
        gangOptions,
        targetTile: winTile,
      };
    } else {
      this.selfTurnAvailable = null;
    }

    // AI / 托管 / 血流锁定且无动作时自动处理
    const shouldAuto = seat.isBot || seat.isTrustee || !seat.isOnline;
    if (shouldAuto) {
      const delay = seat.isBot ? BOT_THINK_MS : TRUSTEE_THINK_MS;
      this.scheduleBotTimer(() => {
        if (this.phase !== 'playing' || this.currentTurnSeat !== seatIdx || this.pendingResponse) {
          return;
        }
        this.autoPlaySelfTurn(seatIdx);
      }, delay);
    } else if (seat.isLockedHand && !this.selfTurnAvailable) {
      // 血流成河锁定手牌且摸到的牌不能胡也不能杠 -> 1.1秒后自动打出刚摸到的牌，体验极丝滑
      this.scheduleBotTimer(() => {
        if (
          this.phase === 'playing' &&
          this.currentTurnSeat === seatIdx &&
          !this.pendingResponse &&
          !this.selfTurnAvailable &&
          seat.drawnTile !== null
        ) {
          this.handleDiscard(seatIdx, seat.drawnTile);
        }
      }, 1100);
    }

    this.setPhaseDeadline(TURN_TIMEOUT_MS, () => {
      if (this.phase !== 'playing' || this.currentTurnSeat !== seatIdx || this.pendingResponse) {
        return;
      }
      if (!seat.isBot) {
        seat.isTrustee = true;
      }
      this.autoPlaySelfTurn(seatIdx);
    });

    this.touch();
  }

  private autoPlaySelfTurn(seatIdx: number): void {
    const seat = this.seats[seatIdx];
    if (!seat) return;
    if (this.selfTurnAvailable) {
      const decision = pickBotReaction(
        this.selfTurnAvailable,
        seat.handTiles,
        this.rules,
        seat.dingQue
      );
      if (decision.action === 'hu' || decision.action === 'gang') {
        this.handleAction(seatIdx, decision.action, decision.gangTile);
        return;
      }
      this.selfTurnAvailable = null;
    }

    const discard = pickBotDiscard(
      seat.handTiles,
      seat.drawnTile,
      seat.isLockedHand,
      seat.melds,
      this.rules,
      seat.dingQue,
      this.computePublicVisibleCounts(seatIdx)
    );
    this.handleDiscard(seatIdx, discard);
  }

  private computePublicVisibleCounts(viewerSeat: number): Map<TileCode, number> {
    const map = new Map<TileCode, number>();
    const add = (t: TileCode, c = 1) => map.set(t, (map.get(t) || 0) + c);
    for (const s of this.seats) {
      if (!s) continue;
      if (s.seatIndex === viewerSeat) {
        s.handTiles.forEach((t) => add(t, 1));
      }
      s.discards.forEach((t) => add(t, 1));
      s.melds.forEach((m) => add(m.tile, m.type === 'peng' ? 3 : 4));
      s.wins.forEach((w) => add(w.tile, 1));
    }
    return map;
  }

  /**
   * 玩家出牌
   */
  public handleDiscard(seatIdx: number, tile: TileCode): { ok: boolean; error?: string } {
    if (this.phase !== 'playing' || this.pendingResponse !== null) {
      return { ok: false, error: '当前不能出牌' };
    }
    if (this.currentTurnSeat !== seatIdx) {
      return { ok: false, error: '还没轮到你出牌' };
    }
    const seat = this.seats[seatIdx]!;
    if (seat.handTiles.length % 3 !== 2) {
      return { ok: false, error: '手牌张数异常，无需出牌' };
    }

    // 红中默认禁止打出（除非全手仅剩红中）
    if (
      this.rules.useHongZhong &&
      tile === HONG_ZHONG &&
      seat.handTiles.some((t) => t !== HONG_ZHONG)
    ) {
      return { ok: false, error: '红中为万能听用牌，不可打出' };
    }

    // 血流成河锁定手牌只能打刚摸到的那张
    if (seat.isLockedHand && seat.drawnTile !== null && tile !== seat.drawnTile) {
      return { ok: false, error: '血流锁定状态只能打出刚摸到的牌' };
    }

    const idx = seat.handTiles.lastIndexOf(tile);
    if (idx === -1) {
      return { ok: false, error: '手牌中没有这张牌' };
    }

    // 若玩家本来有自摸/暗杠提示但直接选择出牌，视作放弃本巡自摸/杠提示
    this.selfTurnAvailable = null;
    this.dealerFirstTurnPure = false;
    this.seatHasActed[seatIdx] = true;

    seat.handTiles.splice(idx, 1);
    seat.drawnTile = null;
    seat.handTiles = sortHand(seat.handTiles, seat.dingQue, this.rules.useHongZhong);
    seat.discards.push(tile);
    this.lastDiscard = { seatIndex: seatIdx, tile };

    const isGangShangPaoCandidate = this.activeTurnIsGangDraw;
    const gangTxIdsForTransfer = [...this.activeTurnGangTxIds];
    this.activeTurnIsGangDraw = false;
    this.activeTurnDianGangFromSeat = null;
    this.activeTurnGangTxIds = [];

    // 检测其余玩家是否可 胡 / 杠 / 碰
    this.checkOtherPlayersResponse({
      kind: 'discard',
      sourceSeat: seatIdx,
      tile,
      isGangShangPaoCandidate,
      gangTxIdsForTransfer,
    });

    return { ok: true };
  }

  private checkOtherPlayersResponse(params: {
    kind: 'discard' | 'qiang_gang';
    sourceSeat: number;
    tile: TileCode;
    isGangShangPaoCandidate: boolean;
    gangTxIdsForTransfer: string[];
  }): void {
    const entries = new Map<number, PendingResponseEntry>();
    const n = this.rules.maxPlayers;

    for (let offset = 1; offset < n; offset++) {
      const sIdx = (params.sourceSeat + offset) % n;
      const seat = this.seats[sIdx]!;
      // 血战到底已胡玩家不再参与后续交互
      if (this.rules.endMode === 'xuezhan' && seat.hasHu) continue;

      const isDiHu =
        params.kind === 'discard' &&
        this.rules.tianDiHu &&
        params.sourceSeat === this.dealerSeat &&
        this.seatHasActed.filter(Boolean).length === 1 &&
        !this.anyMeldOccurred &&
        !seat.hasHu;

      let canHu = false;
      let huEval: FanResult | undefined;

      // 红中不会被打出，即使打出也不参与点炮
      if (!(this.rules.useHongZhong && params.tile === HONG_ZHONG)) {
        const res = evaluateHu(
          seat.handTiles,
          params.tile,
          seat.melds,
          this.rules,
          seat.dingQue,
          {
            isSelfDraw: false,
            isGangShangPao: params.kind === 'discard' && params.isGangShangPaoCandidate,
            isQiangGangHu: params.kind === 'qiang_gang',
            isHaiDiLaoYue: params.kind === 'discard' && this.wall.length === 0,
            isDiHu,
          }
        );

        if (res.canHu) {
          // 过手胡校验：未摸牌前不能胡小于等于上次漏胡分数的牌
          if (seat.missedHuMaxScore === null || res.unitScore > seat.missedHuMaxScore) {
            canHu = true;
            huEval = res;
          }
        }
      }

      let canPeng = false;
      let canGang = false;
      const gangOptions: GangOption[] = [];

      if (
        params.kind === 'discard' &&
        !seat.isLockedHand &&
        !(this.rules.useHongZhong && params.tile === HONG_ZHONG) &&
        !(this.rules.mustDingQue && seat.dingQue && getTileSuit(params.tile) === seat.dingQue)
      ) {
        const sameCount = seat.handTiles.filter((t) => t === params.tile).length;
        if (sameCount >= 2) {
          canPeng = true;
        }
        if (sameCount === 3 && this.wall.length > 0) {
          canGang = true;
          gangOptions.push({ tile: params.tile, gangType: 'ming_gang' });
        }
      }

      if (canHu || canPeng || canGang) {
        entries.set(sIdx, {
          seatIndex: sIdx,
          available: {
            canHu,
            canPeng,
            canGang,
            gangOptions,
            targetTile: params.tile,
          },
          huEval,
        });
      }
    }

    if (entries.size === 0) {
      // 无人可响应
      if (params.kind === 'qiang_gang') {
        this.finalizeBaGang(params.sourceSeat, params.tile);
      } else {
        this.advanceToNextTurnFrom(params.sourceSeat);
      }
      return;
    }

    this.pendingResponse = {
      ...params,
      entries,
    };

    // AI 与托管玩家自动响应
    for (const [sIdx, entry] of entries.entries()) {
      const seat = this.seats[sIdx]!;
      if (seat.isBot || seat.isTrustee || !seat.isOnline) {
        const delay = seat.isBot ? BOT_THINK_MS : TRUSTEE_THINK_MS;
        this.scheduleBotTimer(() => {
          if (!this.pendingResponse || !this.pendingResponse.entries.has(sIdx)) return;
          const e = this.pendingResponse.entries.get(sIdx)!;
          if (e.chosen) return;
          const dec = pickBotReaction(e.available, seat.handTiles, this.rules, seat.dingQue);
          this.handleAction(sIdx, dec.action, dec.gangTile);
        }, delay);
      }
    }

    this.setPhaseDeadline(TURN_TIMEOUT_MS, () => {
      if (!this.pendingResponse) return;
      for (const [sIdx, entry] of this.pendingResponse.entries.entries()) {
        if (!entry.chosen) {
          const seat = this.seats[sIdx]!;
          if (!seat.isBot) seat.isTrustee = true;
          const dec = pickBotReaction(entry.available, seat.handTiles, this.rules, seat.dingQue);
          this.handleAction(sIdx, dec.action, dec.gangTile);
        }
      }
    });

    this.touch();
  }

  /**
   * 处理玩家的 胡 / 杠 / 碰 / 过 动作（含自己回合与响应他人回合）
   */
  public handleAction(
    seatIdx: number,
    action: ActionChoice,
    gangTile?: TileCode
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'playing') {
      return { ok: false, error: '当前不在行牌阶段' };
    }

    // 情况 A: 处于响应他人出牌或抢杠阶段
    if (this.pendingResponse) {
      const entry = this.pendingResponse.entries.get(seatIdx);
      if (!entry || entry.chosen) {
        return { ok: false, error: '无需响应或已响应' };
      }

      if (action === 'hu' && !entry.available.canHu) {
        return { ok: false, error: '当前不可胡牌' };
      }
      if (action === 'gang' && !entry.available.canGang) {
        return { ok: false, error: '当前不可杠牌' };
      }
      if (action === 'peng' && !entry.available.canPeng) {
        return { ok: false, error: '当前不可碰牌' };
      }

      // 记录漏胡（过手胡限制）
      if (entry.available.canHu && action !== 'hu' && entry.huEval) {
        this.seats[seatIdx]!.missedHuMaxScore = entry.huEval.unitScore;
      }

      entry.chosen = { action, gangTile: entry.available.targetTile };
      this.tryResolvePendingResponses();
      return { ok: true };
    }

    // 情况 B: 自己摸牌回合的自摸 / 暗杠 / 巴杠 / 过
    if (this.currentTurnSeat !== seatIdx || !this.selfTurnAvailable) {
      return { ok: false, error: '当前没有可执行的动作' };
    }

    const avail = this.selfTurnAvailable;
    const seat = this.seats[seatIdx]!;

    if (action === 'pass') {
      this.selfTurnAvailable = null;
      // 血流锁定手牌点“过”后若无可打选择，保留由玩家打刚摸的牌
      this.touch();
      return { ok: true };
    }

    if (action === 'hu') {
      if (!avail.canHu) return { ok: false, error: '当前不可自摸' };
      this.selfTurnAvailable = null;
      this.executeSelfDrawHu(seatIdx);
      return { ok: true };
    }

    if (action === 'gang') {
      if (!avail.canGang || avail.gangOptions.length === 0) {
        return { ok: false, error: '当前不可开杠' };
      }
      const chosenOpt =
        (gangTile !== undefined
          ? avail.gangOptions.find((g) => g.tile === gangTile)
          : avail.gangOptions[0]) || avail.gangOptions[0];

      this.selfTurnAvailable = null;
      this.dealerFirstTurnPure = false;
      this.anyMeldOccurred = true;
      this.seatHasActed[seatIdx] = true;

      if (chosenOpt.gangType === 'an_gang') {
        this.executeAnGang(seatIdx, chosenOpt.tile);
      } else if (chosenOpt.gangType === 'ba_gang') {
        this.initiateBaGang(seatIdx, chosenOpt.tile);
      }
      return { ok: true };
    }

    return { ok: false, error: '无效操作' };
  }

  private tryResolvePendingResponses(): void {
    const ctx = this.pendingResponse;
    if (!ctx) return;

    const entriesList = [...ctx.entries.values()];
    const allHuCapableAnswered = entriesList
      .filter((e) => e.available.canHu)
      .every((e) => e.chosen !== undefined);

    if (!allHuCapableAnswered) {
      // 还有可胡玩家未表态，继续等待（保证一炮多响公平性）
      this.touch();
      return;
    }

    const huWinners = entriesList.filter((e) => e.chosen?.action === 'hu');
    if (huWinners.length > 0) {
      // 一家或多家点胡（一炮多响 / 抢杠胡），优先级最高，无需再等仅能碰杠的玩家
      this.pendingResponse = null;
      this.executeDiscardOrQiangGangHu(ctx, huWinners);
      return;
    }

    // 无人胡牌，等待所有剩余（碰/杠）玩家表态
    if (entriesList.some((e) => e.chosen === undefined)) {
      this.touch();
      return;
    }

    this.pendingResponse = null;
    const gangActor = entriesList.find((e) => e.chosen?.action === 'gang');
    if (gangActor) {
      this.executeMingGang(gangActor.seatIndex, ctx.sourceSeat, ctx.tile);
      return;
    }

    const pengActor = entriesList.find((e) => e.chosen?.action === 'peng');
    if (pengActor) {
      this.executePeng(pengActor.seatIndex, ctx.sourceSeat, ctx.tile);
      return;
    }

    // 全员选择“过”
    if (ctx.kind === 'qiang_gang') {
      this.finalizeBaGang(ctx.sourceSeat, ctx.tile);
    } else {
      this.advanceToNextTurnFrom(ctx.sourceSeat);
    }
  }

  /**
   * 记账辅助（严格保持全场零和）
   */
  private transferScore(
    fromSeat: number,
    toSeat: number,
    amount: number,
    category: 'gang' | 'hu' | 'chajiao'
  ): void {
    if (amount <= 0 || fromSeat === toSeat) return;
    const payer = this.seats[fromSeat]!;
    const payee = this.seats[toSeat]!;

    payer.roundDelta -= amount;
    payer.totalScore -= amount;
    payee.roundDelta += amount;
    payee.totalScore += amount;

    if (category === 'gang') {
      payer.gangDelta -= amount;
      payee.gangDelta += amount;
    } else if (category === 'hu') {
      payer.huDelta -= amount;
      payee.huDelta += amount;
    } else {
      payer.chaJiaoDelta -= amount;
      payee.chaJiaoDelta += amount;
    }
  }

  private getActiveOpponentsForPayout(actorSeat: number): number[] {
    const res: number[] = [];
    for (let i = 0; i < this.rules.maxPlayers; i++) {
      if (i === actorSeat) continue;
      const s = this.seats[i]!;
      if (this.rules.endMode === 'xuezhan' && s.hasHu) continue;
      res.push(i);
    }
    return res;
  }

  private executePeng(actorSeat: number, fromSeat: number, tile: TileCode): void {
    const actor = this.seats[actorSeat]!;
    const discarder = this.seats[fromSeat]!;
    this.dealerFirstTurnPure = false;
    this.anyMeldOccurred = true;
    this.seatHasActed[actorSeat] = true;
    actor.missedHuMaxScore = null;

    // 从出牌者牌河移除被碰的牌
    if (discarder.discards[discarder.discards.length - 1] === tile) {
      discarder.discards.pop();
    }
    this.lastDiscard = null;

    // 移除手牌2张
    for (let k = 0; k < 2; k++) {
      const idx = actor.handTiles.indexOf(tile);
      if (idx !== -1) actor.handTiles.splice(idx, 1);
    }
    actor.melds.push({ type: 'peng', tile, fromSeat });
    actor.drawnTile = null;

    this.callbacks.onEffect({
      type: 'peng',
      seatIndex: actorSeat,
      tile,
      label: '碰',
    });

    // 碰完轮到该玩家行动：若手中原本持有4张暗杠牌（或其他已碰牌的巴杠），仍允许本巡开杠！
    this.currentTurnSeat = actorSeat;
    const postPengGangs = this.computeSelfTurnGangOptions(actor, tile);
    this.selfTurnAvailable =
      postPengGangs.length > 0
        ? {
            canHu: false,
            canPeng: false,
            canGang: true,
            gangOptions: postPengGangs,
          }
        : null;
    this.activeTurnIsGangDraw = false;
    this.activeTurnDianGangFromSeat = null;
    this.activeTurnGangTxIds = [];

    if (actor.isBot || actor.isTrustee || !actor.isOnline) {
      this.scheduleBotTimer(() => {
        if (this.phase === 'playing' && this.currentTurnSeat === actorSeat && !this.pendingResponse) {
          this.autoPlaySelfTurn(actorSeat);
        }
      }, BOT_THINK_MS);
    }

    this.setPhaseDeadline(TURN_TIMEOUT_MS, () => {
      if (this.phase === 'playing' && this.currentTurnSeat === actorSeat && !this.pendingResponse) {
        if (!actor.isBot) actor.isTrustee = true;
        this.autoPlaySelfTurn(actorSeat);
      }
    });

    this.touch();
  }

  private executeMingGang(actorSeat: number, fromSeat: number, tile: TileCode): void {
    const actor = this.seats[actorSeat]!;
    const discarder = this.seats[fromSeat]!;
    this.dealerFirstTurnPure = false;
    this.anyMeldOccurred = true;
    this.seatHasActed[actorSeat] = true;
    actor.missedHuMaxScore = null;

    if (discarder.discards[discarder.discards.length - 1] === tile) {
      discarder.discards.pop();
    }
    this.lastDiscard = null;

    for (let k = 0; k < 3; k++) {
      const idx = actor.handTiles.indexOf(tile);
      if (idx !== -1) actor.handTiles.splice(idx, 1);
    }
    actor.melds.push({ type: 'ming_gang', tile, fromSeat });
    actor.totalGangCount += 1;

    // 直杠刮风：点杠者独赔 2倍底分
    const payAmount = 2 * this.rules.baseScore;
    this.transferScore(fromSeat, actorSeat, payAmount, 'gang');
    const txId = `gang_${Date.now()}_${Math.random()}`;
    this.gangTransactions.push({
      id: txId,
      gangSeat: actorSeat,
      gangType: 'ming_gang',
      tile,
      payments: [{ fromSeat, amount: payAmount }],
      transferred: false,
    });
    this.ledger.push({
      seatIndex: actorSeat,
      reason: `刮风·直杠(${getTileName(tile)})`,
      delta: payAmount,
      relatedSeats: [fromSeat],
    });

    this.callbacks.onEffect({
      type: 'guafeng',
      seatIndex: actorSeat,
      tile,
      label: '刮风',
    });

    this.activeTurnDianGangFromSeat = fromSeat;
    this.activeTurnGangTxIds = [txId];
    this.drawFromWallForSeat(actorSeat, true);
  }

  private executeAnGang(actorSeat: number, tile: TileCode): void {
    const actor = this.seats[actorSeat]!;
    for (let k = 0; k < 4; k++) {
      const idx = actor.handTiles.indexOf(tile);
      if (idx !== -1) actor.handTiles.splice(idx, 1);
    }
    actor.drawnTile = null;
    actor.melds.push({ type: 'an_gang', tile });
    actor.totalGangCount += 1;

    // 暗杠下雨：未出局各家每人赔 2倍底分
    const payers = this.getActiveOpponentsForPayout(actorSeat);
    const eachPay = 2 * this.rules.baseScore;
    const payments: Array<{ fromSeat: number; amount: number }> = [];
    for (const p of payers) {
      this.transferScore(p, actorSeat, eachPay, 'gang');
      payments.push({ fromSeat: p, amount: eachPay });
    }
    const totalWon = eachPay * payers.length;
    const txId = `gang_${Date.now()}_${Math.random()}`;
    this.gangTransactions.push({
      id: txId,
      gangSeat: actorSeat,
      gangType: 'an_gang',
      tile,
      payments,
      transferred: false,
    });
    if (totalWon > 0) {
      this.ledger.push({
        seatIndex: actorSeat,
        reason: `下雨·暗杠(${getTileName(tile)})`,
        delta: totalWon,
        relatedSeats: payers,
      });
    }

    this.callbacks.onEffect({
      type: 'xiayu',
      seatIndex: actorSeat,
      tile,
      label: '下雨',
    });

    this.activeTurnGangTxIds.push(txId);
    this.drawFromWallForSeat(actorSeat, true);
  }

  private initiateBaGang(actorSeat: number, tile: TileCode): void {
    const actor = this.seats[actorSeat]!;
    const idx = actor.handTiles.indexOf(tile);
    if (idx !== -1) actor.handTiles.splice(idx, 1);
    actor.drawnTile = null;
    actor.handTiles = sortHand(actor.handTiles, actor.dingQue, this.rules.useHongZhong);

    // 先检测其他玩家是否可抢杠胡
    this.checkOtherPlayersResponse({
      kind: 'qiang_gang',
      sourceSeat: actorSeat,
      tile,
      isGangShangPaoCandidate: false,
      gangTxIdsForTransfer: [],
    });
  }

  private finalizeBaGang(actorSeat: number, tile: TileCode): void {
    const actor = this.seats[actorSeat]!;
    const pengMeld = actor.melds.find((m) => m.type === 'peng' && m.tile === tile);
    if (pengMeld) {
      pengMeld.type = 'ba_gang';
    }
    actor.totalGangCount += 1;

    // 巴杠刮风：未出局各家每人赔 1倍底分
    const payers = this.getActiveOpponentsForPayout(actorSeat);
    const eachPay = 1 * this.rules.baseScore;
    const payments: Array<{ fromSeat: number; amount: number }> = [];
    for (const p of payers) {
      this.transferScore(p, actorSeat, eachPay, 'gang');
      payments.push({ fromSeat: p, amount: eachPay });
    }
    const totalWon = eachPay * payers.length;
    const txId = `gang_${Date.now()}_${Math.random()}`;
    this.gangTransactions.push({
      id: txId,
      gangSeat: actorSeat,
      gangType: 'ba_gang',
      tile,
      payments,
      transferred: false,
    });
    if (totalWon > 0) {
      this.ledger.push({
        seatIndex: actorSeat,
        reason: `刮风·巴杠(${getTileName(tile)})`,
        delta: totalWon,
        relatedSeats: payers,
      });
    }

    this.callbacks.onEffect({
      type: 'guafeng',
      seatIndex: actorSeat,
      tile,
      label: '刮风',
    });

    this.activeTurnGangTxIds.push(txId);
    this.drawFromWallForSeat(actorSeat, true);
  }

  private executeSelfDrawHu(seatIdx: number): void {
    const seat = this.seats[seatIdx]!;
    const winTile = seat.drawnTile ?? seat.handTiles[seat.handTiles.length - 1];
    const handBeforeWin = [...seat.handTiles];
    const wIdx = handBeforeWin.lastIndexOf(winTile);
    if (wIdx !== -1) handBeforeWin.splice(wIdx, 1);

    const isTianHu =
      this.rules.tianDiHu &&
      seatIdx === this.dealerSeat &&
      this.dealerFirstTurnPure &&
      !this.anyMeldOccurred &&
      !this.activeTurnIsGangDraw;

    const isDiHu =
      this.rules.tianDiHu &&
      seatIdx !== this.dealerSeat &&
      !this.seatHasActed[seatIdx] &&
      !this.anyMeldOccurred &&
      !this.activeTurnIsGangDraw;

    // 点杠花当点炮特殊处理
    const isDianGangAsDianPao =
      this.activeTurnIsGangDraw &&
      this.activeTurnDianGangFromSeat !== null &&
      this.rules.dianGangHua === 'as_dianpao';

    const evalRes = evaluateHu(handBeforeWin, winTile, seat.melds, this.rules, seat.dingQue, {
      isSelfDraw: !isDianGangAsDianPao,
      isGangShangHua: this.activeTurnIsGangDraw,
      isHaiDiLaoYue: this.wall.length === 0,
      isTianHu,
      isDiHu,
    });

    if (!evalRes.canHu) return;

    this.winSequenceCounter += 1;
    if (this.firstWinnerSeat === null) {
      this.firstWinnerSeat = seatIdx;
    }

    // 把所胡那张牌移入胡牌展示区，保持手牌为 3k+1 张标准听牌锁定态（完美兼容血战与血流后续连胡！）
    seat.handTiles = sortHand(handBeforeWin, seat.dingQue, this.rules.useHongZhong);
    seat.drawnTile = null;
    seat.hasHu = true;
    seat.isLockedHand = true;
    seat.totalWinCount += 1;
    seat.totalZimoCount += 1;
    if (evalRes.cappedFan > seat.maxFanWon) {
      seat.maxFanWon = evalRes.cappedFan;
    }

    let payers: number[] = [];
    if (isDianGangAsDianPao && this.activeTurnDianGangFromSeat !== null) {
      payers = [this.activeTurnDianGangFromSeat];
      this.seats[this.activeTurnDianGangFromSeat]!.totalDianPaoCount += 1;
    } else {
      payers = this.getActiveOpponentsForPayout(seatIdx);
    }

    let totalWon = 0;
    for (const p of payers) {
      this.transferScore(p, seatIdx, evalRes.unitScore, 'hu');
      totalWon += evalRes.unitScore;
    }

    const fanDesc = evalRes.fanItems.map((f) => f.name).join('·');
    seat.wins.push({
      winOrder: this.winSequenceCounter,
      tile: winTile,
      isSelfDraw: true,
      fromSeat: isDianGangAsDianPao ? this.activeTurnDianGangFromSeat : null,
      cappedFan: evalRes.cappedFan,
      multiplier: evalRes.multiplier,
      scoreWon: totalWon,
      fanItems: evalRes.fanItems,
    });

    this.ledger.push({
      seatIndex: seatIdx,
      reason: `${isDianGangAsDianPao ? '点杠花包赔' : '自摸'} (${fanDesc})`,
      delta: totalWon,
      relatedSeats: payers,
    });

    this.callbacks.onEffect({
      type: 'zimo',
      seatIndex: seatIdx,
      tile: winTile,
      label: this.activeTurnIsGangDraw ? '杠上开花' : '自摸',
    });

    this.activeTurnIsGangDraw = false;
    this.activeTurnDianGangFromSeat = null;
    this.activeTurnGangTxIds = [];

    // 判断是否满足本局结束条件
    if (this.shouldTerminateRoundAfterHu()) {
      this.finishRound(false);
    } else {
      this.advanceToNextTurnFrom(seatIdx);
    }
  }

  private executeDiscardOrQiangGangHu(
    ctx: PendingResponseContext,
    winners: PendingResponseEntry[]
  ): void {
    const paoSeat = ctx.sourceSeat;
    const paoPlayer = this.seats[paoSeat]!;
    paoPlayer.totalDianPaoCount += 1;

    if (ctx.kind === 'discard') {
      if (paoPlayer.discards[paoPlayer.discards.length - 1] === ctx.tile) {
        paoPlayer.discards.pop();
      }
      this.lastDiscard = null;
    }

    // 按从点炮者逆时针顺序依次结算胡牌
    const n = this.rules.maxPlayers;
    winners.sort((a, b) => {
      const distA = (a.seatIndex - paoSeat + n) % n;
      const distB = (b.seatIndex - paoSeat + n) % n;
      return distA - distB;
    });

    if (winners.length > 1 && this.firstWinnerSeat === null) {
      // 一炮多响时，按川麻传统由点炮者下局坐庄（或首胡坐庄）
      this.multiWinPaoSeat = paoSeat;
    }

    let furthestWinnerSeat = winners[winners.length - 1].seatIndex;

    for (let idx = 0; idx < winners.length; idx++) {
      const w = winners[idx];
      const wSeat = this.seats[w.seatIndex]!;
      const evalRes = w.huEval!;

      this.winSequenceCounter += 1;
      if (this.firstWinnerSeat === null) {
        this.firstWinnerSeat = w.seatIndex;
      }

      wSeat.hasHu = true;
      wSeat.isLockedHand = true;
      wSeat.missedHuMaxScore = null;
      wSeat.totalWinCount += 1;
      if (evalRes.cappedFan > wSeat.maxFanWon) {
        wSeat.maxFanWon = evalRes.cappedFan;
      }

      this.transferScore(paoSeat, w.seatIndex, evalRes.unitScore, 'hu');
      let scoreWon = evalRes.unitScore;

      // 呼叫转移：杠上炮时将点炮者刚才该轮杠所得分数转移给首位胡牌家
      if (
        idx === 0 &&
        this.rules.huJiaoZhuanYi &&
        ctx.kind === 'discard' &&
        ctx.isGangShangPaoCandidate &&
        ctx.gangTxIdsForTransfer.length > 0
      ) {
        let transferTotal = 0;
        for (const txId of ctx.gangTxIdsForTransfer) {
          const tx = this.gangTransactions.find((t) => t.id === txId && !t.transferred);
          if (tx) {
            const sum = tx.payments.reduce((acc, p) => acc + p.amount, 0);
            transferTotal += sum;
            tx.transferred = true;
          }
        }
        if (transferTotal > 0) {
          this.transferScore(paoSeat, w.seatIndex, transferTotal, 'gang');
          scoreWon += transferTotal;
          this.ledger.push({
            seatIndex: w.seatIndex,
            reason: '呼叫转移(杠钱转付)',
            delta: transferTotal,
            relatedSeats: [paoSeat],
          });
        }
      }

      const fanDesc = evalRes.fanItems.map((f) => f.name).join('·');
      wSeat.wins.push({
        winOrder: this.winSequenceCounter,
        tile: ctx.tile,
        isSelfDraw: false,
        fromSeat: paoSeat,
        cappedFan: evalRes.cappedFan,
        multiplier: evalRes.multiplier,
        scoreWon,
        fanItems: evalRes.fanItems,
      });

      this.ledger.push({
        seatIndex: w.seatIndex,
        reason: `${ctx.kind === 'qiang_gang' ? '抢杠胡' : '接炮胡'} (${fanDesc})`,
        delta: evalRes.unitScore,
        relatedSeats: [paoSeat],
      });
    }

    if (winners.length > 1) {
      this.callbacks.onEffect({
        type: 'yipaoduoxiang',
        seatIndex: winners[0].seatIndex,
        seats: winners.map((w) => w.seatIndex),
        tile: ctx.tile,
        label: winners.length === 2 ? '一炮双响' : '一炮三响',
      });
    } else {
      this.callbacks.onEffect({
        type: 'hu',
        seatIndex: winners[0].seatIndex,
        tile: ctx.tile,
        label: ctx.kind === 'qiang_gang' ? '抢杠胡' : '胡',
      });
    }

    if (this.shouldTerminateRoundAfterHu()) {
      this.finishRound(false);
    } else {
      this.advanceToNextTurnFrom(furthestWinnerSeat);
    }
  }

  private shouldTerminateRoundAfterHu(): boolean {
    if (this.rules.endMode === 'first_hu') {
      return true;
    }
    if (this.rules.endMode === 'xuezhan') {
      const huPlayers = this.seats.filter((s) => s && s.hasHu).length;
      return huPlayers >= this.rules.maxPlayers - 1;
    }
    // 血流成河直到牌墙摸完才结束
    return this.wall.length === 0;
  }

  private advanceToNextTurnFrom(fromSeat: number): void {
    if (this.wall.length === 0) {
      this.finishRound(true);
      return;
    }

    const n = this.rules.maxPlayers;
    for (let offset = 1; offset <= n; offset++) {
      const nextIdx = (fromSeat + offset) % n;
      const s = this.seats[nextIdx]!;
      if (this.rules.endMode === 'xuezhan' && s.hasHu) {
        continue;
      }
      this.drawFromWallForSeat(nextIdx, false);
      return;
    }

    this.finishRound(false);
  }

  private drawFromWallForSeat(seatIdx: number, isGangDraw: boolean): void {
    if (this.wall.length === 0) {
      this.finishRound(true);
      return;
    }
    const tile = this.wall.shift()!;
    const seat = this.seats[seatIdx]!;
    seat.handTiles.push(tile);
    seat.drawnTile = tile;
    if (!seat.isLockedHand) {
      seat.handTiles = sortHand(seat.handTiles, seat.dingQue, this.rules.useHongZhong);
    }
    this.beginSelfTurnAfterHave14(seatIdx, isGangDraw);
  }

  /**
   * 本局结束结算（含流局查花猪、查大叫、未听退税）
   */
  private finishRound(wallExhausted: boolean): void {
    this.destroyTimers();
    this.pendingResponse = null;
    this.selfTurnAvailable = null;
    this.turnDeadlineMs = null;

    const anyWinInRound = this.winSequenceCounter > 0;
    const isLiuJu = wallExhausted && (!anyWinInRound || this.rules.endMode !== 'first_hu');

    // 计算各家花猪与听牌状态
    const seatMeta = this.seats.map((s) => {
      const seat = s!;
      const isHuaZhu =
        this.rules.mustDingQue && hasDingQueTile(seat.handTiles, seat.melds, seat.dingQue);
      const tingOpts = isHuaZhu
        ? []
        : getTingOptions(seat.handTiles, seat.melds, this.rules, seat.dingQue);
      const isTing = !isHuaZhu && (seat.hasHu || tingOpts.length > 0);
      const maxTingMultiplier =
        tingOpts.length > 0
          ? Math.max(...tingOpts.map((o) => o.multiplier))
          : seat.wins.length > 0
            ? Math.max(...seat.wins.map((w) => w.multiplier))
            : 0;
      return { seat, isHuaZhu, isTing, maxTingMultiplier };
    });

    // 若牌墙摸空且开启查花猪查大叫
    if (wallExhausted && this.rules.chaHuaZhuChaJiao) {
      // 参与查叫范围：血战模式下仅未胡牌玩家；血流/倒倒胡下全员
      const candidates = seatMeta.filter((m) =>
        this.rules.endMode === 'xuezhan' ? !m.seat.hasHu : true
      );

      if (candidates.length >= 2) {
        // 1. 未听牌者（含花猪）退还本局所得且未呼叫转移的刮风下雨杠钱（退税）
        for (const m of candidates) {
          if (m.isHuaZhu || !m.isTing) {
            const sIdx = m.seat.seatIndex;
            const myGangs = this.gangTransactions.filter(
              (tx) => tx.gangSeat === sIdx && !tx.transferred
            );
            let refundSum = 0;
            const refundTo: number[] = [];
            for (const tx of myGangs) {
              for (const p of tx.payments) {
                this.transferScore(sIdx, p.fromSeat, p.amount, 'gang');
                refundSum += p.amount;
                if (!refundTo.includes(p.fromSeat)) refundTo.push(p.fromSeat);
              }
              tx.transferred = true;
            }
            if (refundSum > 0) {
              this.ledger.push({
                seatIndex: sIdx,
                reason: '未听退税(退还杠分)',
                delta: -refundSum,
                relatedSeats: refundTo,
              });
            }
          }
        }

        // 2. 查花猪：花猪赔给所有非花猪候选人满番分
        const huaZhus = candidates.filter((m) => m.isHuaZhu);
        const nonHuaZhus = candidates.filter((m) => !m.isHuaZhu);
        const capFan = this.rules.maxFan > 0 ? this.rules.maxFan : 4;
        const huaZhuPenalty = Math.pow(2, capFan) * this.rules.baseScore;

        for (const hz of huaZhus) {
          for (const good of nonHuaZhus) {
            this.transferScore(hz.seat.seatIndex, good.seat.seatIndex, huaZhuPenalty, 'chajiao');
            this.ledger.push({
              seatIndex: good.seat.seatIndex,
              reason: `查花猪获赔(来自${hz.seat.nickname})`,
              delta: huaZhuPenalty,
              relatedSeats: [hz.seat.seatIndex],
            });
          }
        }

        // 3. 查大叫：非花猪中未听牌者赔给非花猪中已听牌者最大可能番数
        const noTings = nonHuaZhus.filter((m) => !m.isTing);
        const tings = nonHuaZhus.filter((m) => m.isTing && m.maxTingMultiplier > 0);
        for (const nt of noTings) {
          for (const tg of tings) {
            const pay = tg.maxTingMultiplier * this.rules.baseScore;
            if (pay > 0) {
              this.transferScore(nt.seat.seatIndex, tg.seat.seatIndex, pay, 'chajiao');
              this.ledger.push({
                seatIndex: tg.seat.seatIndex,
                reason: `查大叫(${tg.maxTingMultiplier}倍, 来自${nt.seat.nickname})`,
                delta: pay,
                relatedSeats: [nt.seat.seatIndex],
              });
            }
          }
        }
      }
    }

    if (!anyWinInRound) {
      this.callbacks.onEffect({
        type: 'liuju',
        seatIndex: this.dealerSeat,
        label: '流局查叫',
      });
    }

    // 下一局庄家流转：一炮多响由点炮者坐庄，否则由首胡者坐庄，荒庄连庄
    if (this.multiWinPaoSeat !== null) {
      this.dealerSeat = this.multiWinPaoSeat;
    } else if (this.firstWinnerSeat !== null) {
      this.dealerSeat = this.firstWinnerSeat;
    }

    this.roundSettlement = {
      roundNumber: this.roundNumber,
      isLiuJu: !anyWinInRound,
      seats: seatMeta.map((m) => ({
        seatIndex: m.seat.seatIndex,
        nickname: m.seat.nickname,
        handTiles: sortHand(m.seat.handTiles, m.seat.dingQue, this.rules.useHongZhong),
        melds: m.seat.melds,
        wins: m.seat.wins,
        gangDelta: m.seat.gangDelta,
        huDelta: m.seat.huDelta,
        chaJiaoDelta: m.seat.chaJiaoDelta,
        roundDelta: m.seat.roundDelta,
        totalScoreAfter: m.seat.totalScore,
        isHuaZhu: m.isHuaZhu,
        isTing: m.isTing,
      })),
      ledger: this.ledger,
    };

    // 若已达到设定总局数（非无限局），同时生成总结算数据（玩家看完本局明细即可点查看总结算）
    if (this.rules.totalRounds < 999 && this.roundNumber >= this.rules.totalRounds) {
      this.matchSummary = this.buildMatchSummary();
      this.phase = 'match_summary';
    } else {
      this.phase = 'round_settle';
      for (const s of this.seats) {
        if (s) s.isReady = s.isBot;
      }
    }

    this.touch();
  }

  public finishMatchNow(): void {
    this.destroyTimers();
    this.matchSummary = this.buildMatchSummary();
    this.phase = 'match_summary';
    this.touch();
  }

  public resetMatchToWaiting(): void {
    this.destroyTimers();
    this.phase = 'waiting';
    this.roundNumber = 0;
    this.dealerSeat = 0;
    this.roundSettlement = null;
    this.matchSummary = null;
    this.lastDiscard = null;
    this.pendingResponse = null;
    this.selfTurnAvailable = null;
    for (const s of this.seats) {
      if (!s) continue;
      s.isReady = s.isBot;
      s.isTrustee = false;
      s.totalScore = 0;
      s.roundDelta = 0;
      s.handTiles = [];
      s.drawnTile = null;
      s.melds = [];
      s.discards = [];
      s.dingQue = null;
      s.wins = [];
      s.totalWinCount = 0;
      s.totalZimoCount = 0;
      s.totalDianPaoCount = 0;
      s.totalGangCount = 0;
      s.maxFanWon = 0;
    }
    this.touch();
  }

  private buildMatchSummary(): MatchSummaryStats {
    const validSeats = this.seats.filter((s): s is ServerSeat => s !== null);
    const maxScore = Math.max(...validSeats.map((s) => s.totalScore));
    const maxZimo = Math.max(...validSeats.map((s) => s.totalZimoCount));
    const maxPao = Math.max(...validSeats.map((s) => s.totalDianPaoCount));
    const maxGang = Math.max(...validSeats.map((s) => s.totalGangCount));

    const standings = validSeats
      .map((s) => {
        const titles: string[] = [];
        if (s.totalScore > 0 && s.totalScore === maxScore) titles.push('雀神大赢家');
        if (s.totalZimoCount >= 2 && s.totalZimoCount === maxZimo) titles.push('自摸之王');
        if (s.totalDianPaoCount >= 2 && s.totalDianPaoCount === maxPao) titles.push('最佳慈善炮手');
        if (s.totalGangCount >= 2 && s.totalGangCount === maxGang) titles.push('刮风下雨王');
        return {
          seatIndex: s.seatIndex,
          nickname: s.nickname,
          isBot: s.isBot,
          totalScore: s.totalScore,
          winCount: s.totalWinCount,
          zimoCount: s.totalZimoCount,
          dianPaoCount: s.totalDianPaoCount,
          gangCount: s.totalGangCount,
          maxFanWon: s.maxFanWon,
          titles,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore);

    return {
      totalRoundsPlayed: this.roundNumber,
      finishedAt: Date.now(),
      standings,
    };
  }

  /**
   * 为指定座位生成视野脱敏后的客户端视图（绝不泄露他家暗手牌与牌墙）
   */
  public getClientStateForToken(playerToken: string): ClientRoomState {
    const mySeatIndex = this.seats.findIndex((s) => s?.playerToken === playerToken);
    const revealAllHands = this.phase === 'round_settle' || this.phase === 'match_summary';

    const clientSeats: ClientSeatView[] = [];
    for (let i = 0; i < this.rules.maxPlayers; i++) {
      const s = this.seats[i];
      if (!s) {
        clientSeats.push({
          seatIndex: i,
          nickname: '等待入座',
          isBot: false,
          isOnline: false,
          isTrustee: false,
          isReady: false,
          isHost: false,
          totalScore: 0,
          roundDelta: 0,
          handCount: 0,
          handTiles: null,
          drawnTile: null,
          melds: [],
          discards: [],
          dingQue: null,
          hasSwapped: false,
          hasPickedDingQue: false,
          hasHu: false,
          isLockedHand: false,
          wins: [],
        });
        continue;
      }

      const isMe = i === mySeatIndex;
      // 定缺未全员选完前，隐藏他人定缺选择防窥探
      const showDingQue = this.phase !== 'dingque' || isMe;

      clientSeats.push({
        seatIndex: i,
        nickname: s.nickname,
        isBot: s.isBot,
        isOnline: s.isOnline,
        isTrustee: s.isTrustee,
        isReady: s.isReady,
        isHost: s.playerToken === this.hostToken,
        totalScore: s.totalScore,
        roundDelta: s.roundDelta,
        handCount: s.handTiles.length,
        handTiles: isMe || revealAllHands ? [...s.handTiles] : null,
        drawnTile: isMe ? s.drawnTile : null,
        melds: s.melds,
        discards: s.discards,
        dingQue: showDingQue ? s.dingQue : null,
        hasSwapped: s.swapChoice !== null,
        hasPickedDingQue: s.dingQue !== null,
        hasHu: s.hasHu,
        isLockedHand: s.isLockedHand,
        wins: s.wins,
      });
    }

    let myAvailableActions: AvailableActions | null = null;
    if (this.phase === 'playing' && mySeatIndex >= 0) {
      if (this.pendingResponse) {
        const entry = this.pendingResponse.entries.get(mySeatIndex);
        if (entry && !entry.chosen) {
          myAvailableActions = entry.available;
        }
      } else if (this.currentTurnSeat === mySeatIndex && this.selfTurnAvailable) {
        myAvailableActions = this.selfTurnAvailable;
      }
    }

    const me = mySeatIndex >= 0 ? this.seats[mySeatIndex] : null;
    const swapInfo =
      this.rules.swapThree !== 'off' && this.phase !== 'waiting'
        ? {
            direction: this.swapDirection,
            sentTiles: me?.swapChoice ? [...me.swapChoice] : undefined,
            receivedTiles: me?.swapReceived ? [...me.swapReceived] : undefined,
          }
        : null;

    return {
      roomId: this.roomId,
      hasPassword: this.passwordHash !== null,
      rules: this.rules,
      phase: this.phase,
      roundNumber: this.roundNumber,
      dealerSeat: this.dealerSeat,
      currentTurnSeat: this.currentTurnSeat,
      remainingWallCount: this.wall.length,
      mySeatIndex,
      seats: clientSeats,
      lastDiscard: this.lastDiscard,
      availableActions: myAvailableActions,
      turnDeadlineMs: this.turnDeadlineMs,
      swapInfo,
      roundSettlement: this.roundSettlement,
      matchSummary: this.matchSummary,
    };
  }
}
