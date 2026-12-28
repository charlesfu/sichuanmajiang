import React from 'react';
import {
  ActionChoice,
  AvailableActions,
  SwapDirection,
  SwapThreeMode,
  TileCode,
  TileSuit,
  TingOption,
  getTileName,
} from '@scmj/shared';
import { MahjongTile } from './MahjongTile';
import { Sparkles, ArrowLeftRight } from 'lucide-react';

interface SwapBarProps {
  direction: SwapDirection;
  mode: SwapThreeMode;
  selectedCount: number;
  hasSubmitted: boolean;
  onAutoPick: () => void;
  onConfirm: () => void;
}

export const SwapThreeBar: React.FC<SwapBarProps> = ({
  direction,
  mode,
  selectedCount,
  hasSubmitted,
  onAutoPick,
  onConfirm,
}) => {
  const dirText =
    direction === 'clockwise'
      ? '顺时针换给下家'
      : direction === 'counterclockwise'
        ? '逆时针换给上家'
        : '对家互换三张';

  if (hasSubmitted) {
    return (
      <div className="px-5 py-2.5 rounded-2xl bg-stone-950/85 border border-amber-500/40 text-amber-200 text-sm font-semibold shadow-xl animate-pulse">
        已选好三张牌 ({dirText})，等待其他雀友选牌...
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-stone-950/90 border border-amber-400/50 shadow-2xl">
      <div className="flex items-center gap-1.5 text-xs sm:text-sm text-amber-100">
        <ArrowLeftRight className="w-4 h-4 text-amber-400" />
        <span className="font-bold">{dirText}</span>
        <span className="text-stone-400">
          ({mode === 'same_suit' ? '需同花色3张' : '任意花色3张'} · 已选 {selectedCount}/3)
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onAutoPick}
          className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs text-amber-300 font-semibold transition"
        >
          智能推荐
        </button>
        <button
          type="button"
          disabled={selectedCount !== 3}
          onClick={onConfirm}
          className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 font-extrabold text-xs sm:text-sm disabled:opacity-40 shadow transition"
        >
          确认换三张
        </button>
      </div>
    </div>
  );
};

interface DingQueBarProps {
  handTiles: TileCode[];
  recommendedSuit: TileSuit;
  hasPicked: boolean;
  onPickSuit: (suit: TileSuit) => void;
}

export const DingQueBar: React.FC<DingQueBarProps> = ({
  handTiles,
  recommendedSuit,
  hasPicked,
  onPickSuit,
}) => {
  if (hasPicked) {
    return (
      <div className="px-5 py-2.5 rounded-2xl bg-stone-950/85 border border-emerald-500/40 text-emerald-200 text-sm font-semibold shadow-xl animate-pulse">
        已选好定缺花色，等待其他雀友定缺...
      </div>
    );
  }

  const countSuit = (prefix: number) =>
    handTiles.filter((t) => Math.floor(t / 10) === prefix).length;

  const items: Array<{ suit: TileSuit; char: string; count: number; colorCls: string }> = [
    {
      suit: 'wan',
      char: '萬',
      count: countSuit(1),
      colorCls: 'from-red-700 to-red-900 border-red-400 text-amber-100',
    },
    {
      suit: 'tong',
      char: '筒',
      count: countSuit(2),
      colorCls: 'from-blue-700 to-blue-900 border-blue-400 text-amber-100',
    },
    {
      suit: 'tiao',
      char: '條',
      count: countSuit(3),
      colorCls: 'from-emerald-700 to-emerald-900 border-emerald-400 text-amber-100',
    },
  ];

  return (
    <div className="flex flex-col items-center gap-2 px-5 py-3 rounded-2xl bg-stone-950/90 border border-amber-400/50 shadow-2xl">
      <span className="text-xs sm:text-sm font-bold text-amber-200">
        请选择本局【定缺】的一门花色（胡牌时手中不能留有该门牌）
      </span>
      <div className="flex items-center gap-4">
        {items.map((it) => {
          const isRec = recommendedSuit === it.suit;
          return (
            <button
              key={it.suit}
              type="button"
              onClick={() => onPickSuit(it.suit)}
              className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${it.colorCls} border-2 flex flex-col items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition`}
            >
              {isRec && (
                <span className="absolute -top-2.5 px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black shadow">
                  推荐
                </span>
              )}
              <span className="text-2xl sm:text-3xl font-black leading-none">{it.char}</span>
              <span className="text-[10px] opacity-85 mt-1">{it.count} 张</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface CombatActionBarProps {
  available: AvailableActions;
  isSelfTurn: boolean;
  onAction: (action: ActionChoice, gangTile?: TileCode) => void;
}

export const CombatActionBar: React.FC<CombatActionBarProps> = ({
  available,
  isSelfTurn,
  onAction,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-2xl bg-stone-950/90 border border-amber-400/50 shadow-2xl">
      {available.targetTile !== undefined && !isSelfTurn && (
        <div className="flex items-center gap-1.5 pr-2 border-r border-stone-700">
          <span className="text-xs text-stone-400">目标牌</span>
          <MahjongTile tile={available.targetTile} size="xs" variant="flat" highlightGlow />
        </div>
      )}

      {available.canHu && (
        <button
          type="button"
          onClick={() => onAction('hu')}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-red-500 via-red-600 to-amber-600 border-2 border-amber-200 text-white font-black text-xl sm:text-2xl shadow-[0_0_25px_rgba(239,68,68,0.75)] hover:scale-110 active:scale-95 transition animate-bounce"
        >
          {isSelfTurn ? '自摸' : '胡'}
        </button>
      )}

      {available.canGang &&
        (available.gangOptions.length <= 1 ? (
          <button
            type="button"
            onClick={() => onAction('gang', available.gangOptions[0]?.tile)}
            className="w-13 h-13 sm:w-14 sm:h-14 px-3.5 py-2.5 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 border-2 border-emerald-200 text-white font-black text-lg sm:text-xl shadow-lg hover:scale-105 active:scale-95 transition"
          >
            杠
          </button>
        ) : (
          <div className="flex items-center gap-1.5 bg-stone-900 px-2.5 py-1.5 rounded-xl border border-emerald-500/50">
            <span className="text-xs text-emerald-300 font-bold">选牌开杠:</span>
            {available.gangOptions.map((g) => (
              <button
                key={`${g.gangType}_${g.tile}`}
                type="button"
                onClick={() => onAction('gang', g.tile)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-xs text-white font-bold"
                title={`杠 ${getTileName(g.tile)}`}
              >
                <MahjongTile tile={g.tile} size="xs" variant="flat" />
                <span>杠</span>
              </button>
            ))}
          </div>
        ))}

      {available.canPeng && (
        <button
          type="button"
          onClick={() => onAction('peng')}
          className="w-13 h-13 sm:w-14 sm:h-14 px-3.5 py-2.5 rounded-full bg-gradient-to-br from-amber-500 to-amber-700 border-2 border-amber-200 text-stone-950 font-black text-lg sm:text-xl shadow-lg hover:scale-105 active:scale-95 transition"
        >
          碰
        </button>
      )}

      <button
        type="button"
        onClick={() => onAction('pass')}
        className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-stone-800 hover:bg-stone-700 border border-stone-500 text-stone-200 font-bold text-sm shadow transition"
      >
        过
      </button>
    </div>
  );
};

interface TingHintPopupProps {
  options: TingOption[];
  title?: string;
}

export const TingHintPopup: React.FC<TingHintPopupProps> = ({
  options,
  title = '胡牌听口提示',
}) => {
  if (options.length === 0) return null;
  const totalRem = options.reduce((acc, o) => acc + o.remaining, 0);

  return (
    <div className="max-w-[92vw] sm:max-w-xl px-3.5 py-2.5 rounded-2xl bg-stone-950/92 backdrop-blur-md border border-amber-400/50 shadow-2xl">
      <div className="flex items-center justify-between gap-4 mb-1.5 text-xs">
        <span className="flex items-center gap-1 font-bold text-amber-300">
          <Sparkles className="w-3.5 h-3.5" />
          {title}（可胡 {options.length} 门）
        </span>
        <span className="text-emerald-300 font-semibold">桌面共剩 {totalRem} 张</span>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        {options.map((opt) => (
          <div
            key={opt.tile}
            className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-stone-900 border border-stone-700 shrink-0"
          >
            <MahjongTile tile={opt.tile} size="xs" variant="flat" />
            <div className="text-[11px] leading-tight">
              <div className="font-extrabold text-amber-300">{opt.multiplier}倍</div>
              <div className={opt.remaining > 0 ? 'text-emerald-300' : 'text-stone-500'}>
                剩{opt.remaining}张
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
