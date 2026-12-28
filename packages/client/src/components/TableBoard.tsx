import React, { useState, useMemo, useEffect } from 'react';
import {
  ActionChoice,
  ChatMessagePayload,
  ClientRoomState,
  ClientSeatView,
  ExposedMeld,
  GameEffectPayload,
  HONG_ZHONG,
  TileCode,
  TileSuit,
  getDiscardTingMap,
  getSuitLabel,
  getTileName,
  getTileSuit,
  getTingOptions,
} from '@scmj/shared';
import { MahjongTile } from './MahjongTile';
import { SichuanAvatar } from './SichuanAvatars';
import { EffectBurst } from './EffectOverlay';
import {
  CombatActionBar,
  DingQueBar,
  SwapThreeBar,
  TingHintPopup,
} from './ActionBar';
import { soundEngine } from '../utils/soundEngine';
import { STYLE_TOKENS, UIStyleId } from '../utils/themeSkins';
import {
  Copy,
  Check,
  UserPlus,
  Trash2,
  Play,
  Sparkles,
  WifiOff,
  Crown,
  Sliders,
  Zap,
  AlertTriangle,
} from 'lucide-react';

interface TableBoardProps {
  room: ClientRoomState;
  uiStyle: UIStyleId;
  myAvatarIdx: number;
  plainPassword?: string;
  activeEffects: GameEffectPayload[];
  seatChats: Record<number, ChatMessagePayload>;
  onAddBot: (seatIndex?: number) => void;
  onRemoveBot: (seatIndex: number) => void;
  onOpenEditRules: () => void;
  onStartGame: (autoFillBots: boolean) => void;
  onSwapThree: (tiles: [TileCode, TileCode, TileCode]) => void;
  onDingQue: (suit: TileSuit) => void;
  onDiscard: (tile: TileCode) => void;
  onAction: (action: ActionChoice, gangTile?: TileCode) => void;
}

type RelativePosition = 'bottom' | 'right' | 'top' | 'left';

function getRelativePosition(
  seatIndex: number,
  mySeatIndex: number,
  maxPlayers: 3 | 4
): RelativePosition {
  const base = mySeatIndex >= 0 ? mySeatIndex : 0;
  const diff = (seatIndex - base + maxPlayers) % maxPlayers;
  if (diff === 0) return 'bottom';
  if (diff === 1) return 'right';
  if (maxPlayers === 3) {
    return 'left';
  }
  if (diff === 2) return 'top';
  return 'left';
}

const SUIT_BADGE_COLORS: Record<TileSuit, string> = {
  wan: 'bg-red-700 text-amber-50 border-red-300',
  tong: 'bg-blue-700 text-amber-50 border-blue-300',
  tiao: 'bg-emerald-700 text-amber-50 border-emerald-300',
};

export const TableBoard: React.FC<TableBoardProps> = ({
  room,
  uiStyle,
  myAvatarIdx,
  plainPassword = '',
  activeEffects,
  seatChats,
  onAddBot,
  onRemoveBot,
  onOpenEditRules,
  onStartGame,
  onSwapThree,
  onDingQue,
  onDiscard,
  onAction,
}) => {
  const tk = STYLE_TOKENS[uiStyle];
  const isLight = tk.isLight;

  const mySeat = room.seats[room.mySeatIndex] || room.seats[0];
  const isHost = Boolean(mySeat?.isHost);

  // 只要手牌为 3k+2 且轮到自己，就是自己的主动回合（即使同时有自摸/暗杠/巴杠按钮，也允许直接看听口和出牌！）
  const isSelfTurn =
    room.phase === 'playing' &&
    room.currentTurnSeat === room.mySeatIndex &&
    (mySeat?.handTiles?.length ?? 0) % 3 === 2;

  const isMyTurnToDiscard = isSelfTurn;

  const [selectedDiscardIdx, setSelectedDiscardIdx] = useState<number | null>(null);
  const [swapSelectedIndices, setSwapSelectedIndices] = useState<number[]>([]);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [showMyTingDrawer, setShowMyTingDrawer] = useState(false);
  // 自家回合点击“过”仅收起操作栏而不销毁服务端开杠权限，出牌前随时可恢复！
  const [selfActionCollapsed, setSelfActionCollapsed] = useState(false);

  useEffect(() => {
    setSelfActionCollapsed(false);
  }, [room.currentTurnSeat, mySeat?.handTiles?.length, room.phase, room.roundNumber]);

  useEffect(() => {
    if (!room.turnDeadlineMs) {
      setCountdownSec(0);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((room.turnDeadlineMs! - Date.now()) / 1000));
      setCountdownSec(rem);
    };
    update();
    const timer = setInterval(update, 300);
    return () => clearInterval(timer);
  }, [room.turnDeadlineMs]);

  useEffect(() => {
    if (room.phase === 'swapping' && mySeat?.handTiles && !mySeat.hasSwapped) {
      autoPickSwapIndices(mySeat.handTiles);
    } else {
      setSwapSelectedIndices([]);
    }
    setSelectedDiscardIdx(null);
  }, [room.phase, room.roundNumber]);

  useEffect(() => {
    setSelectedDiscardIdx(null);
  }, [mySeat?.handTiles?.length, room.currentTurnSeat]);

  const autoPickSwapIndices = (hand: TileCode[]) => {
    if (room.rules.swapThree === 'same_suit') {
      const suitIndices: Record<TileSuit, number[]> = { wan: [], tong: [], tiao: [] };
      hand.forEach((t, idx) => {
        if (room.rules.useHongZhong && t === HONG_ZHONG) return;
        const s = getTileSuit(t);
        if (s === 'wan' || s === 'tong' || s === 'tiao') {
          suitIndices[s].push(idx);
        }
      });
      const valid = (['wan', 'tong', 'tiao'] as TileSuit[])
        .filter((s) => suitIndices[s].length >= 3)
        .sort((a, b) => suitIndices[a].length - suitIndices[b].length);
      if (valid[0]) {
        setSwapSelectedIndices(suitIndices[valid[0]].slice(0, 3));
        return;
      }
    }
    const nonLaizi: number[] = [];
    hand.forEach((t, idx) => {
      if (!(room.rules.useHongZhong && t === HONG_ZHONG)) nonLaizi.push(idx);
    });
    setSwapSelectedIndices(nonLaizi.slice(0, 3));
  };

  const visibleTileCounts = useMemo(() => {
    const map = new Map<TileCode, number>();
    const add = (t: TileCode, c = 1) => map.set(t, (map.get(t) || 0) + c);
    mySeat?.handTiles?.forEach((t) => add(t, 1));
    for (const s of room.seats) {
      s.discards.forEach((t) => add(t, 1));
      s.melds.forEach((m) => add(m.tile, m.type === 'peng' ? 3 : 4));
      s.wins.forEach((w) => add(w.tile, 1));
    }
    return map;
  }, [room.seats, mySeat?.handTiles]);

  const discardTingMap = useMemo(() => {
    if (!mySeat?.handTiles || mySeat.handTiles.length % 3 !== 2 || room.phase !== 'playing') {
      return new Map();
    }
    return getDiscardTingMap(
      mySeat.handTiles,
      mySeat.melds,
      room.rules,
      mySeat.dingQue,
      visibleTileCounts
    );
  }, [mySeat?.handTiles, mySeat?.melds, mySeat?.dingQue, room.rules, room.phase, visibleTileCounts]);

  const currentWaitingTing = useMemo(() => {
    if (!mySeat?.handTiles || mySeat.handTiles.length % 3 !== 1 || room.phase !== 'playing') {
      return [];
    }
    return getTingOptions(
      mySeat.handTiles,
      mySeat.melds,
      room.rules,
      mySeat.dingQue,
      visibleTileCounts
    );
  }, [mySeat?.handTiles, mySeat?.melds, mySeat?.dingQue, room.rules, room.phase, visibleTileCounts]);

  const recommendedDingQue = useMemo((): TileSuit => {
    const hand = mySeat?.handTiles || [];
    const suits: TileSuit[] = ['wan', 'tong', 'tiao'];
    let best: TileSuit = 'wan';
    let min = Infinity;
    for (const s of suits) {
      const cnt = hand.filter((t) => getTileSuit(t) === s).length;
      if (cnt < min) {
        min = cnt;
        best = s;
      }
    }
    return best;
  }, [mySeat?.handTiles]);

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/?room=${room.roomId}`;
    const pwdPart = room.hasPassword
      ? plainPassword
        ? ` | 密码: ${plainPassword}`
        : ' | 需输入房间密码'
      : ' | 免密码直进';
    const text = `🀄 来打四川麻将（${room.rules.regionName}）！\n房号: ${room.roomId}${pwdPart}\n点击链接直接入座: ${url}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2200);
    });
  };

  const handleClickMyTile = (idx: number, tile: TileCode) => {
    if (room.phase === 'swapping' && !mySeat.hasSwapped) {
      if (room.rules.useHongZhong && tile === HONG_ZHONG) return;
      soundEngine.playSelect();
      if (swapSelectedIndices.includes(idx)) {
        setSwapSelectedIndices(swapSelectedIndices.filter((i) => i !== idx));
        return;
      }
      if (
        room.rules.swapThree === 'same_suit' &&
        swapSelectedIndices.length > 0 &&
        mySeat.handTiles
      ) {
        const currentSuit = getTileSuit(mySeat.handTiles[swapSelectedIndices[0]]);
        if (getTileSuit(tile) !== currentSuit) {
          setSwapSelectedIndices([idx]);
          return;
        }
      }
      if (swapSelectedIndices.length < 3) {
        setSwapSelectedIndices([...swapSelectedIndices, idx]);
      } else {
        setSwapSelectedIndices([...swapSelectedIndices.slice(1), idx]);
      }
      return;
    }

    if (room.phase === 'playing') {
      if (mySeat.isLockedHand && mySeat.drawnTile !== null && tile !== mySeat.drawnTile) {
        return;
      }
      if (
        room.rules.useHongZhong &&
        tile === HONG_ZHONG &&
        mySeat.handTiles?.some((t) => t !== HONG_ZHONG)
      ) {
        return;
      }

      if (selectedDiscardIdx === idx) {
        if (isMyTurnToDiscard) {
          soundEngine.playDiscard();
          onDiscard(tile);
          setSelectedDiscardIdx(null);
        }
      } else {
        soundEngine.playSelect();
        setSelectedDiscardIdx(idx);
      }
    }
  };

  const renderMeldGroup = (melds: ExposedMeld[], small = false) => {
    if (melds.length === 0) return null;
    const tileSize = small ? 'xs' : 'sm';
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {melds.map((m, idx) => {
          const count = m.type === 'peng' ? 3 : 4;
          return (
            <div
              key={idx}
              className="flex items-center gap-[1px] bg-black/30 px-1 py-0.5 rounded-lg border border-white/15 shadow-inner"
            >
              {Array.from({ length: count }).map((_, ti) => {
                const faceDown = m.type === 'an_gang' && (ti === 0 || ti === 3);
                return (
                  <MahjongTile
                    key={ti}
                    tile={m.tile}
                    faceDown={faceDown}
                    size={tileSize}
                    variant="flat"
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const renderSeatBadge = (seat: ClientSeatView, pos: RelativePosition) => {
    const isTurn = room.phase === 'playing' && room.currentTurnSeat === seat.seatIndex;
    const isDealer = room.roundNumber > 0 && room.dealerSeat === seat.seatIndex;
    const chat = seatChats[seat.seatIndex];
    const seatEffect = activeEffects.filter((e) => e.seatIndex === seat.seatIndex).slice(-1)[0];
    const isMe = seat.seatIndex === room.mySeatIndex;

    return (
      <div
        className={`relative inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-2xl transition-all ${
          isTurn ? tk.seatBadgeActive : tk.seatBadgeIdle
        }`}
      >
        <div className="relative shrink-0">
          <SichuanAvatar
            isBot={seat.isBot}
            index={isMe ? myAvatarIdx : undefined}
            seedName={seat.nickname}
            size="sm"
          />
          {isDealer && (
            <span
              className={`${tk.headingFont} absolute -top-2 -left-2 px-1 py-[0.5px] rounded bg-gradient-to-b from-red-500 to-red-700 text-amber-100 text-[10px] font-black border border-amber-200 shadow`}
            >
              庄
            </span>
          )}
          {seat.isHost && (
            <Crown className="w-3.5 h-3.5 text-amber-400 absolute -bottom-1 -right-1 drop-shadow" />
          )}
        </div>

        <div className="leading-tight">
          <div className="flex items-center gap-1">
            <span className={`text-xs font-extrabold max-w-[78px] truncate ${tk.seatNameCls}`}>
              {seat.nickname}
            </span>
            {!seat.isOnline && !seat.isBot && (
              <span title="离线托管中">
                <WifiOff className="w-3 h-3 text-red-400" />
              </span>
            )}
            {seat.dingQue && (
              <span
                className={`${tk.headingFont} px-1 py-[0.5px] text-[10px] font-black rounded border shadow-sm ${
                  SUIT_BADGE_COLORS[seat.dingQue]
                }`}
              >
                缺{getSuitLabel(seat.dingQue)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
            <span
              className={`font-black tracking-tight ${
                seat.totalScore > 0
                  ? isLight
                    ? 'text-amber-700'
                    : 'text-amber-300'
                  : seat.totalScore < 0
                    ? isLight
                      ? 'text-teal-700'
                      : 'text-emerald-300'
                    : isLight
                      ? 'text-stone-600'
                      : 'text-stone-300'
              }`}
            >
              {seat.totalScore > 0 ? `+${seat.totalScore}` : seat.totalScore}分
            </span>
            {seat.hasHu && (
              <span className="px-1 rounded bg-gradient-to-r from-red-600 to-amber-600 text-white text-[10px] font-black">
                {room.rules.endMode === 'xueliu' ? `胡×${seat.wins.length}` : '已胡'}
              </span>
            )}
            {seat.isTrustee && !seat.isBot && (
              <span className="text-[10px] px-1 rounded bg-amber-500/20 text-amber-500 font-bold">
                托管
              </span>
            )}
          </div>
        </div>

        {chat && (
          <div
            className={`absolute z-40 whitespace-nowrap px-3 py-1.5 rounded-2xl bg-amber-50 text-stone-950 font-bold text-xs shadow-2xl border-2 border-amber-400 ${
              pos === 'top'
                ? 'top-full mt-2 left-1/2 -translate-x-1/2'
                : pos === 'right'
                  ? 'right-full mr-2 top-1/2 -translate-y-1/2'
                  : pos === 'left'
                    ? 'left-full ml-2 top-1/2 -translate-y-1/2'
                    : 'bottom-full mb-2 left-0'
            }`}
          >
            {chat.emoji && <span className="text-lg mr-1">{chat.emoji}</span>}
            {chat.text}
          </div>
        )}

        {seatEffect && (
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 z-50">
            <EffectBurst effect={seatEffect} />
          </div>
        )}
      </div>
    );
  };

  /** 外围玩家席位（仅展示头像牌匾 + 副露 + 立体暗牌墙，打出的牌全部归入牌桌正中央牌池！） */
  const renderOpponentPerimeter = (seat: ClientSeatView, pos: 'top' | 'left' | 'right') => {
    const isEmpty =
      seat.nickname === '等待入座' && !seat.isBot && !seat.isOnline && room.phase === 'waiting';

    if (room.phase === 'waiting') {
      return (
        <div className="flex flex-col items-center justify-center p-1">
          {isEmpty ? (
            <div className="px-3.5 py-2.5 rounded-2xl bg-black/35 border border-dashed border-amber-300/45 text-center space-y-1.5">
              <div className="text-xs text-amber-100/80 font-semibold">
                座位 {seat.seatIndex + 1} · 空缺
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={() => onAddBot(seat.seatIndex)}
                  className="px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-600 border border-emerald-300/50 text-[11px] font-bold text-white flex items-center gap-1 mx-auto shadow transition"
                >
                  <UserPlus className="w-3 h-3" />
                  加AI补位
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              {renderSeatBadge(seat, pos)}
              {isHost && seat.isBot && (
                <button
                  type="button"
                  onClick={() => onRemoveBot(seat.seatIndex)}
                  title="移除该AI机器人"
                  className="p-1.5 rounded-xl bg-red-950/85 hover:bg-red-900 border border-red-500/40 text-red-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (pos === 'top') {
      return (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {renderSeatBadge(seat, 'top')}
          <div className="hidden sm:flex items-center gap-[2px]">
            {Array.from({ length: Math.min(seat.handCount, 14) }).map((_, i) => (
              <MahjongTile key={i} faceDown wallPerspective="top" size="xs" />
            ))}
          </div>
          {renderMeldGroup(seat.melds, true)}
          {seat.wins.length > 0 && (
            <div className="flex items-center gap-0.5 bg-red-950/80 px-2 py-0.5 rounded-lg border border-amber-400/50">
              <span className="text-[11px] text-amber-300 font-bold mr-0.5">胡</span>
              {seat.wins.slice(-4).map((w, wi) => (
                <MahjongTile key={wi} tile={w.tile} size="xs" variant="flat" />
              ))}
            </div>
          )}
        </div>
      );
    }

    const isLeft = pos === 'left';
    return (
      <div className={`flex flex-col ${isLeft ? 'items-start' : 'items-end'} gap-2`}>
        {renderSeatBadge(seat, pos)}
        <div className={`flex items-center gap-1.5 ${isLeft ? 'flex-row' : 'flex-row-reverse'}`}>
          <div className="hidden md:flex flex-col py-0.5">
            {Array.from({ length: Math.min(seat.handCount, 14) }).map((_, i) => (
              <MahjongTile
                key={i}
                wallPerspective={pos}
                className={i > 0 ? '-mt-3.5' : ''}
              />
            ))}
          </div>
          <div className={`flex flex-col ${isLeft ? 'items-start' : 'items-end'} gap-1`}>
            {renderMeldGroup(seat.melds, true)}
            {seat.wins.length > 0 && (
              <div className="flex items-center gap-0.5 bg-red-950/80 px-1.5 py-0.5 rounded-lg border border-amber-400/50">
                <span className="text-[10px] text-amber-300 font-bold mr-0.5">胡</span>
                {seat.wins.slice(-3).map((w, wi) => (
                  <MahjongTile key={wi} tile={w.tile} size="xs" variant="flat" />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /**
   * 牌桌正中央环绕罗盘的四方牌池（每排整齐 6 张，模拟真实自动麻将机中央出牌井！）
   */
  const renderCenterDiscardPool = (
    seat: ClientSeatView | undefined,
    pos: RelativePosition
  ) => {
    const discards = seat?.discards || [];
    const colsCls =
      pos === 'left' || pos === 'right'
        ? 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6'
        : 'grid-cols-6';

    return (
      <div
        className={`min-h-[44px] min-w-[92px] sm:min-w-[176px] p-1 sm:p-1.5 rounded-xl bg-black/15 border border-white/10 flex items-center justify-center`}
      >
        {discards.length === 0 ? (
          <span className="text-[10px] text-white/25 select-none">
            {seat ? `${seat.nickname.slice(0, 4)}牌池` : ''}
          </span>
        ) : (
          <div className={`grid ${colsCls} gap-[2px] sm:gap-1`}>
            {discards.map((t, idx) => {
              const isLatest =
                seat !== undefined &&
                room.lastDiscard?.seatIndex === seat.seatIndex &&
                idx === discards.length - 1 &&
                room.lastDiscard.tile === t;
              return (
                <MahjongTile
                  key={idx}
                  tile={t}
                  size="xs"
                  variant="flat"
                  highlightGlow={isLatest}
                  showLatestPointer={isLatest}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const seatByPos: Partial<Record<RelativePosition, ClientSeatView>> = {};
  room.seats.forEach((s) => {
    const p = getRelativePosition(s.seatIndex, room.mySeatIndex, room.rules.maxPlayers);
    seatByPos[p] = s;
  });

  const activeTurnRelPos: RelativePosition | null =
    room.phase === 'playing'
      ? getRelativePosition(room.currentTurnSeat, room.mySeatIndex, room.rules.maxPlayers)
      : null;

  const myOrderedHand = useMemo(() => {
    const raw = mySeat?.handTiles || [];
    if (!mySeat?.drawnTile || raw.length % 3 !== 2) {
      return raw.map((tile, originalIdx) => ({ tile, originalIdx, isDrawnGap: false }));
    }
    const dIdx = raw.lastIndexOf(mySeat.drawnTile);
    if (dIdx === -1) {
      return raw.map((tile, originalIdx) => ({ tile, originalIdx, isDrawnGap: false }));
    }
    const items = raw
      .map((tile, originalIdx) => ({ tile, originalIdx, isDrawnGap: false }))
      .filter((it) => it.originalIdx !== dIdx);
    items.push({ tile: mySeat.drawnTile, originalIdx: dIdx, isDrawnGap: true });
    return items;
  }, [mySeat?.handTiles, mySeat?.drawnTile]);

  const selectedTileCode =
    selectedDiscardIdx !== null && mySeat?.handTiles
      ? mySeat.handTiles[selectedDiscardIdx]
      : null;
  const previewTingOptions =
    selectedTileCode !== null ? discardTingMap.get(selectedTileCode) || [] : [];

  // 检查当前选中的牌是否可以直接开杠，或者为什么手握4张不能开杠（给玩家透明友好的提示！）
  const selectedTileGangOpt = useMemo(() => {
    if (!isSelfTurn || selectedTileCode === null || !room.availableActions?.canGang) {
      return null;
    }
    return room.availableActions.gangOptions.find((g) => g.tile === selectedTileCode) || null;
  }, [isSelfTurn, selectedTileCode, room.availableActions]);

  const fourTileBlockedReason = useMemo((): string | null => {
    if (!isSelfTurn || selectedTileCode === null || !mySeat?.handTiles) return null;
    if (selectedTileGangOpt) return null;
    const countInHand = mySeat.handTiles.filter((t) => t === selectedTileCode).length;
    const hasPeng = mySeat.melds.some((m) => m.type === 'peng' && m.tile === selectedTileCode);
    if (countInHand < 4 && !(hasPeng && countInHand >= 1)) return null;

    if (
      room.rules.mustDingQue &&
      mySeat.dingQue &&
      getTileSuit(selectedTileCode) === mySeat.dingQue
    ) {
      return `定缺门（${getSuitLabel(mySeat.dingQue)}）按川麻规则禁止开杠，请优先打出防查花猪`;
    }
    if (room.remainingWallCount === 0) {
      return '牌墙已摸完（海底），无岭上牌可补，不可开杠';
    }
    if (mySeat.isLockedHand) {
      return '血流已胡锁定状态下，此杠会改变原听牌结构，不可开杠';
    }
    return null;
  }, [
    isSelfTurn,
    selectedTileCode,
    selectedTileGangOpt,
    mySeat?.handTiles,
    mySeat?.melds,
    mySeat?.dingQue,
    mySeat?.isLockedHand,
    room.rules.mustDingQue,
    room.remainingWallCount,
  ]);

  const filledCount = room.seats.filter(
    (s) => s.isBot || s.isOnline || s.nickname !== '等待入座'
  ).length;

  return (
    <div
      className={`flex-1 w-full relative ${tk.tableRimCls} flex flex-col justify-between px-2 sm:px-5 py-1.5 sm:py-2.5 overflow-hidden`}
    >
      {/* 桌角雕花装饰 */}
      <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-white/25 rounded-tl-md pointer-events-none" />
      <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-white/25 rounded-tr-md pointer-events-none" />
      <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-white/25 rounded-bl-md pointer-events-none" />
      <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-white/25 rounded-br-md pointer-events-none" />

      {/* 台面正中暗纹 */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-[0.04]">
        <div className="w-64 h-64 rounded-full border-4 border-white flex items-center justify-center">
          <span className={`${tk.headingFont} text-8xl font-black text-white`}>蜀</span>
        </div>
      </div>

      {/* 顶部外围：对家席位（不含牌池，牌池在中央！） */}
      <div className="relative z-10 w-full flex items-center justify-center min-h-[48px]">
        {seatByPos.top ? (
          renderOpponentPerimeter(seatByPos.top, 'top')
        ) : (
          <div className="px-3.5 py-1 rounded-full bg-black/35 border border-white/15 text-xs font-bold text-amber-100">
            🎋 三人两房快局 · 去万字 72 张
          </div>
        )}
      </div>

      {/* 中部主桌面：左家外围 + 【正中央四方牌池环绕罗盘区】 + 右家外围 */}
      <div className="relative z-10 flex-1 flex items-center justify-between gap-1 sm:gap-3 my-0.5">
        {/* 左家外围席位 */}
        <div className="shrink-0 flex flex-col items-start">
          {seatByPos.left && renderOpponentPerimeter(seatByPos.left, 'left')}
        </div>

        {/* 正中央核心舞台 */}
        <div className="flex-1 flex items-center justify-center">
          {room.phase === 'waiting' ? (
            /* 准备阶段邀请牌匾 */
            <div
              className={`w-full max-w-md rounded-3xl p-5 sm:p-6 text-center space-y-4 relative ${tk.panelCls}`}
            >
              <div className="space-y-1">
                <div
                  className={`inline-block px-3 py-0.5 rounded-full text-xs font-bold ${tk.tagChipCls}`}
                >
                  {room.rules.regionName}
                </div>
                <div className={`${tk.headingFont} text-3xl sm:text-4xl font-black tracking-[0.15em]`}>
                  房号 {room.roomId}
                </div>
                <div className={`text-xs ${tk.panelSubCls}`}>
                  {room.hasPassword
                    ? plainPassword
                      ? `🔒 房间密码: ${plainPassword}`
                      : '🔒 已设密码保护'
                    : '🔓 免密公开房间'}
                  {'  ·  '}已入座 {filledCount}/{room.rules.maxPlayers} 人
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${
                    isLight
                      ? 'bg-white hover:bg-stone-50 border-[#cbb795] text-stone-800'
                      : 'bg-stone-900 hover:bg-stone-800 border-amber-500/40 text-amber-200'
                  }`}
                >
                  {copiedInvite ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedInvite ? '已复制邀请口令' : '复制房号密码邀好友'}
                </button>

                {isHost && room.roundNumber === 0 && (
                  <button
                    type="button"
                    onClick={onOpenEditRules}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 transition ${
                      isLight
                        ? 'bg-white hover:bg-stone-50 border-[#cbb795] text-teal-800'
                        : 'bg-stone-900 hover:bg-stone-800 border-stone-700 text-emerald-200'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    微调规则
                  </button>
                )}
              </div>

              {isHost ? (
                <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  {filledCount < room.rules.maxPlayers && (
                    <button
                      type="button"
                      onClick={() => onStartGame(true)}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-b from-emerald-600 to-emerald-800 hover:brightness-110 border border-emerald-400/50 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg transition"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      AI补满空位立即开战
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={filledCount < room.rules.maxPlayers}
                    onClick={() => onStartGame(false)}
                    className={`w-full sm:w-auto px-6 py-2.5 rounded-xl font-black text-sm disabled:opacity-40 flex items-center justify-center gap-1.5 ${tk.primaryBtnCls}`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    开局发牌
                  </button>
                </div>
              ) : (
                <div className="text-xs font-semibold animate-pulse pt-1">
                  等待房主开始牌局...
                </div>
              )}
            </div>
          ) : (
            /* 【牌桌中央出牌井】：对家牌池(上) + [左家牌池 + 中央四向罗盘 + 右家牌池](中) + 自家牌池(下) */
            <div className="flex flex-col items-center gap-1.5 sm:gap-2 p-2 sm:p-3 rounded-3xl bg-black/15 border border-white/10 shadow-inner">
              {/* 上方：对家打出牌池 */}
              {seatByPos.top && renderCenterDiscardPool(seatByPos.top, 'top')}

              {/* 中间行：左家打出牌池 + 中央四向流光罗盘 + 右家打出牌池 */}
              <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                {renderCenterDiscardPool(seatByPos.left, 'left')}

                {/* 中央电子罗盘 */}
                <div
                  className={`relative p-2.5 sm:p-3.5 rounded-2xl min-w-[126px] sm:min-w-[164px] text-center shrink-0 ${tk.compassCls}`}
                >
                  {/* 上方LED灯条 */}
                  <div
                    className={`absolute top-1 left-5 right-5 h-1.5 rounded-full transition-all duration-300 ${
                      activeTurnRelPos === 'top' ? tk.compassLedActive : tk.compassLedIdle
                    }`}
                  />
                  {/* 下方LED灯条 */}
                  <div
                    className={`absolute bottom-1 left-5 right-5 h-1.5 rounded-full transition-all duration-300 ${
                      activeTurnRelPos === 'bottom' ? tk.compassLedActive : tk.compassLedIdle
                    }`}
                  />
                  {/* 左侧LED灯条 */}
                  <div
                    className={`absolute left-1 top-5 bottom-5 w-1.5 rounded-full transition-all duration-300 ${
                      activeTurnRelPos === 'left' ? tk.compassLedActive : tk.compassLedIdle
                    }`}
                  />
                  {/* 右侧LED灯条 */}
                  <div
                    className={`absolute right-1 top-5 bottom-5 w-1.5 rounded-full transition-all duration-300 ${
                      activeTurnRelPos === 'right' ? tk.compassLedActive : tk.compassLedIdle
                    }`}
                  />

                  <div className="space-y-1">
                    <div className="text-[10px] sm:text-[11px] font-bold opacity-85">
                      第 {room.roundNumber}
                      {room.rules.totalRounds >= 999 ? '' : `/${room.rules.totalRounds}`} 局
                    </div>

                    <div className="flex items-center justify-center gap-2.5">
                      <div>
                        <div className="text-[9px] opacity-65">余牌</div>
                        <div
                          className={`text-base sm:text-xl font-black tabular-nums leading-tight ${
                            isLight ? 'text-teal-700' : 'text-emerald-300'
                          }`}
                        >
                          {room.remainingWallCount}
                        </div>
                      </div>

                      <div
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border ${
                          isLight
                            ? 'bg-stone-900 text-amber-300 border-stone-700'
                            : 'bg-black text-amber-300 border-white/15'
                        }`}
                      >
                        <span
                          className={`text-lg sm:text-xl font-black tabular-nums ${
                            countdownSec <= 5 ? 'text-red-400 animate-ping' : ''
                          }`}
                        >
                          {String(countdownSec).padStart(2, '0')}
                        </span>
                      </div>
                    </div>

                    <div className="text-[10px] font-semibold truncate max-w-[135px] mx-auto opacity-90">
                      {room.phase === 'swapping' && '⇄ 换三张'}
                      {room.phase === 'dingque' && '◈ 选定缺'}
                      {room.phase === 'playing' &&
                        (activeTurnRelPos === 'bottom'
                          ? '★ 轮到你出牌'
                          : `${room.seats[room.currentTurnSeat]?.nickname || ''}`)}
                    </div>
                  </div>
                </div>

                {renderCenterDiscardPool(seatByPos.right, 'right')}
              </div>

              {/* 下方：自家打出牌池 */}
              {renderCenterDiscardPool(mySeat, 'bottom')}
            </div>
          )}
        </div>

        {/* 右家外围席位 */}
        <div className="shrink-0 flex flex-col items-end">
          {seatByPos.right && renderOpponentPerimeter(seatByPos.right, 'right')}
        </div>
      </div>

      {/* 底部：交互操作栏 + 副露 + 2.5D 自家手牌区 */}
      <div className="relative z-20 w-full flex flex-col items-center gap-1.5 pt-1">
        {previewTingOptions.length > 0 && (
          <TingHintPopup options={previewTingOptions} title="打出此牌即可下叫" />
        )}
        {previewTingOptions.length === 0 && showMyTingDrawer && currentWaitingTing.length > 0 && (
          <TingHintPopup options={currentWaitingTing} title="当前已下叫胡牌听口" />
        )}

        {/* 手握4张不可开杠时的规则原因友好提示 */}
        {fourTileBlockedReason && (
          <div className="px-3.5 py-1.5 rounded-xl bg-amber-950/90 border border-amber-400/60 text-amber-200 text-xs font-semibold flex items-center gap-1.5 shadow-lg">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{fourTileBlockedReason}</span>
          </div>
        )}

        {room.phase === 'swapping' && mySeat && (
          <SwapThreeBar
            direction={room.swapInfo?.direction || 'clockwise'}
            mode={room.rules.swapThree}
            selectedCount={swapSelectedIndices.length}
            hasSubmitted={mySeat.hasSwapped}
            onAutoPick={() => mySeat.handTiles && autoPickSwapIndices(mySeat.handTiles)}
            onConfirm={() => {
              if (swapSelectedIndices.length === 3 && mySeat.handTiles) {
                const picked = swapSelectedIndices.map((i) => mySeat.handTiles![i]) as [
                  TileCode,
                  TileCode,
                  TileCode,
                ];
                onSwapThree(picked);
              }
            }}
          />
        )}

        {room.phase === 'dingque' && mySeat && (
          <DingQueBar
            handTiles={mySeat.handTiles || []}
            recommendedSuit={recommendedDingQue}
            hasPicked={mySeat.hasPickedDingQue}
            onPickSuit={onDingQue}
          />
        )}

        {/* 碰/杠/胡操作面板（自家回合点“过”仅收起面板，随时可展开恢复开杠！） */}
        {room.phase === 'playing' && room.availableActions && !selfActionCollapsed && (
          <CombatActionBar
            available={room.availableActions}
            isSelfTurn={isSelfTurn}
            onAction={(act, gangTile) => {
              if (act === 'pass' && isSelfTurn) {
                // 自家回合点“过”仅收起遮挡，保留本巡开杠/自摸能力直到真正出牌
                setSelfActionCollapsed(true);
                return;
              }
              onAction(act, gangTile);
            }}
          />
        )}

        {/* 选中单张牌时的快捷【出牌】与快捷【开杠】双按钮 */}
        {isMyTurnToDiscard && selectedTileCode !== null && (
          <div className="flex items-center gap-2.5">
            {selectedTileGangOpt && (
              <button
                type="button"
                onClick={() => {
                  onAction('gang', selectedTileGangOpt.tile);
                  setSelectedDiscardIdx(null);
                }}
                className="px-4 py-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white border border-emerald-200 font-black text-xs sm:text-sm shadow-xl flex items-center gap-1 hover:brightness-110 transition"
              >
                <Zap className="w-3.5 h-3.5" />
                开杠 · {getTileName(selectedTileGangOpt.tile)}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playDiscard();
                onDiscard(selectedTileCode);
                setSelectedDiscardIdx(null);
              }}
              className={`px-5 py-1.5 rounded-full font-black text-xs sm:text-sm ${tk.primaryBtnCls}`}
            >
              打出此牌（或再点一次）
            </button>
          </div>
        )}

        {mySeat && (
          <div className="w-full max-w-6xl flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2">
                {renderSeatBadge(mySeat, 'bottom')}
                {renderMeldGroup(mySeat.melds, false)}
                {mySeat.wins.length > 0 && (
                  <div className="flex items-center gap-1 bg-red-950/80 px-2.5 py-1 rounded-xl border border-amber-400/55 shadow">
                    <span className="text-xs font-black text-amber-300 mr-1">胡</span>
                    {mySeat.wins.map((w, wi) => (
                      <MahjongTile key={wi} tile={w.tile} size="xs" variant="flat" highlightGlow />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* 若自家回合刚才收起了开杠/自摸栏，可一键重新唤出 */}
                {isSelfTurn && room.availableActions && selfActionCollapsed && (
                  <button
                    type="button"
                    onClick={() => setSelfActionCollapsed(false)}
                    className="px-3.5 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white border border-emerald-200 text-xs font-black flex items-center gap-1 shadow-lg animate-bounce"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    恢复操作 ({room.availableActions.canHu ? '可自摸' : '可开杠'})
                  </button>
                )}

                {currentWaitingTing.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMyTingDrawer((v) => !v)}
                    className="px-3.5 py-1 rounded-full bg-amber-500/25 hover:bg-amber-500/35 border border-amber-300 text-amber-100 text-xs font-extrabold flex items-center gap-1 shadow-lg"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    已下叫 ({currentWaitingTing.length}门)
                  </button>
                )}
              </div>
            </div>

            {room.phase !== 'waiting' && myOrderedHand.length > 0 && (
              <div className="w-full overflow-x-auto no-scrollbar pt-4 pb-2 px-1 flex items-end justify-start sm:justify-center">
                <div className="inline-flex items-end gap-[3px] sm:gap-1.5">
                  {myOrderedHand.map(({ tile, originalIdx, isDrawnGap }) => {
                    const isSwapSel =
                      room.phase === 'swapping' && swapSelectedIndices.includes(originalIdx);
                    const isDiscardSel =
                      room.phase === 'playing' && selectedDiscardIdx === originalIdx;
                    const isQueTile =
                      room.phase === 'playing' &&
                      room.rules.mustDingQue &&
                      mySeat.dingQue !== null &&
                      getTileSuit(tile) === mySeat.dingQue;
                    const canTingAfterDiscard =
                      isMyTurnToDiscard && discardTingMap.has(tile);
                    const lockedUnplayable = mySeat.isLockedHand && !isDrawnGap;

                    return (
                      <div
                        key={`${originalIdx}_${tile}`}
                        className={isDrawnGap ? 'ml-3 sm:ml-5' : ''}
                      >
                        <MahjongTile
                          tile={tile}
                          size="lg"
                          variant="standing"
                          selected={isSwapSel || isDiscardSel}
                          dimmed={isQueTile}
                          locked={lockedUnplayable}
                          showTingBadge={canTingAfterDiscard}
                          onClick={() => handleClickMyTile(originalIdx, tile)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
