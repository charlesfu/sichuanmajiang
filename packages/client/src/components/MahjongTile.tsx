import React from 'react';
import {
  HONG_ZHONG,
  TileCode,
  getTileName,
  getTileRank,
  getTileSuit,
} from '@scmj/shared';

export interface MahjongTileProps {
  tile?: TileCode;
  faceDown?: boolean;
  /** 对手暗牌墙专用立体视角: top(对家立牌背) | left(左家侧视) | right(右家侧视) */
  wallPerspective?: 'top' | 'left' | 'right';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'standing' | 'flat';
  selected?: boolean;
  dimmed?: boolean;
  locked?: boolean;
  showTingBadge?: boolean;
  highlightGlow?: boolean;
  showLatestPointer?: boolean; // 最新出牌悬浮金色跳动箭头
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MahjongTileProps['size']>, string> = {
  xs: 'w-7 h-10 rounded-[5px]',
  sm: 'w-9 h-[52px] rounded-[6px]',
  md: 'w-11 h-16 sm:w-12 sm:h-[70px] rounded-[7px]',
  lg: 'w-[46px] h-[68px] sm:w-[56px] sm:h-[82px] md:w-[64px] md:h-[92px] rounded-[9px]',
};

const WAN_CHARS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

const TONG_COORDS: Record<number, Array<{ x: number; y: number; r: number; c: string }>> = {
  1: [{ x: 50, y: 65, r: 33, c: '#b91c1c' }],
  2: [
    { x: 50, y: 35, r: 19.5, c: '#15803d' },
    { x: 50, y: 95, r: 19.5, c: '#1e40af' },
  ],
  3: [
    { x: 27, y: 29, r: 15.5, c: '#15803d' },
    { x: 50, y: 65, r: 15.5, c: '#b91c1c' },
    { x: 73, y: 101, r: 15.5, c: '#1e40af' },
  ],
  4: [
    { x: 30, y: 35, r: 15.5, c: '#1e40af' },
    { x: 70, y: 35, r: 15.5, c: '#15803d' },
    { x: 30, y: 95, r: 15.5, c: '#15803d' },
    { x: 70, y: 95, r: 15.5, c: '#1e40af' },
  ],
  5: [
    { x: 28, y: 31, r: 14.5, c: '#1e40af' },
    { x: 72, y: 31, r: 14.5, c: '#15803d' },
    { x: 50, y: 65, r: 15, c: '#b91c1c' },
    { x: 28, y: 99, r: 14.5, c: '#15803d' },
    { x: 72, y: 99, r: 14.5, c: '#1e40af' },
  ],
  6: [
    { x: 31, y: 29, r: 13.8, c: '#15803d' },
    { x: 69, y: 29, r: 13.8, c: '#15803d' },
    { x: 31, y: 68, r: 13.8, c: '#b91c1c' },
    { x: 69, y: 68, r: 13.8, c: '#b91c1c' },
    { x: 31, y: 101, r: 13.8, c: '#b91c1c' },
    { x: 69, y: 101, r: 13.8, c: '#b91c1c' },
  ],
  7: [
    { x: 23, y: 23, r: 11.8, c: '#15803d' },
    { x: 50, y: 34, r: 11.8, c: '#15803d' },
    { x: 77, y: 45, r: 11.8, c: '#15803d' },
    { x: 31, y: 76, r: 12.8, c: '#b91c1c' },
    { x: 69, y: 76, r: 12.8, c: '#b91c1c' },
    { x: 31, y: 104, r: 12.8, c: '#b91c1c' },
    { x: 69, y: 104, r: 12.8, c: '#b91c1c' },
  ],
  8: [
    { x: 32, y: 22, r: 11.8, c: '#1e40af' },
    { x: 68, y: 22, r: 11.8, c: '#1e40af' },
    { x: 32, y: 50.5, r: 11.8, c: '#1e40af' },
    { x: 68, y: 50.5, r: 11.8, c: '#1e40af' },
    { x: 32, y: 79, r: 11.8, c: '#1e40af' },
    { x: 68, y: 79, r: 11.8, c: '#1e40af' },
    { x: 32, y: 107.5, r: 11.8, c: '#1e40af' },
    { x: 68, y: 107.5, r: 11.8, c: '#1e40af' },
  ],
  9: [
    { x: 23, y: 27, r: 11.8, c: '#15803d' },
    { x: 50, y: 27, r: 11.8, c: '#15803d' },
    { x: 77, y: 27, r: 11.8, c: '#15803d' },
    { x: 23, y: 65, r: 11.8, c: '#b91c1c' },
    { x: 50, y: 65, r: 11.8, c: '#b91c1c' },
    { x: 77, y: 65, r: 11.8, c: '#b91c1c' },
    { x: 23, y: 103, r: 11.8, c: '#1e40af' },
    { x: 50, y: 103, r: 11.8, c: '#1e40af' },
    { x: 77, y: 103, r: 11.8, c: '#1e40af' },
  ],
};

const TIAO_STICKS: Record<number, Array<{ x: number; y: number; h: number; c: string }>> = {
  2: [
    { x: 50, y: 20, h: 38, c: '#15803d' },
    { x: 50, y: 72, h: 38, c: '#15803d' },
  ],
  3: [
    { x: 50, y: 17, h: 37, c: '#15803d' },
    { x: 31, y: 72, h: 39, c: '#15803d' },
    { x: 69, y: 72, h: 39, c: '#15803d' },
  ],
  4: [
    { x: 32, y: 19, h: 39, c: '#15803d' },
    { x: 68, y: 19, h: 39, c: '#15803d' },
    { x: 32, y: 72, h: 39, c: '#15803d' },
    { x: 68, y: 72, h: 39, c: '#15803d' },
  ],
  5: [
    { x: 26, y: 19, h: 39, c: '#15803d' },
    { x: 74, y: 19, h: 39, c: '#15803d' },
    { x: 50, y: 46, h: 39, c: '#b91c1c' },
    { x: 26, y: 72, h: 39, c: '#15803d' },
    { x: 74, y: 72, h: 39, c: '#15803d' },
  ],
  6: [
    { x: 25, y: 19, h: 39, c: '#15803d' },
    { x: 50, y: 19, h: 39, c: '#15803d' },
    { x: 75, y: 19, h: 39, c: '#15803d' },
    { x: 25, y: 72, h: 39, c: '#15803d' },
    { x: 50, y: 72, h: 39, c: '#15803d' },
    { x: 75, y: 72, h: 39, c: '#15803d' },
  ],
  7: [
    { x: 50, y: 11, h: 29, c: '#b91c1c' },
    { x: 25, y: 47, h: 31, c: '#15803d' },
    { x: 50, y: 47, h: 31, c: '#15803d' },
    { x: 75, y: 47, h: 31, c: '#15803d' },
    { x: 25, y: 86, h: 31, c: '#15803d' },
    { x: 50, y: 86, h: 31, c: '#15803d' },
    { x: 75, y: 86, h: 31, c: '#15803d' },
  ],
  8: [
    { x: 23, y: 18, h: 38, c: '#15803d' },
    { x: 41, y: 18, h: 38, c: '#15803d' },
    { x: 59, y: 18, h: 38, c: '#15803d' },
    { x: 77, y: 18, h: 38, c: '#15803d' },
    { x: 23, y: 74, h: 38, c: '#15803d' },
    { x: 41, y: 74, h: 38, c: '#15803d' },
    { x: 59, y: 74, h: 38, c: '#15803d' },
    { x: 77, y: 74, h: 38, c: '#15803d' },
  ],
  9: [
    { x: 25, y: 11, h: 32, c: '#15803d' },
    { x: 50, y: 11, h: 32, c: '#b91c1c' },
    { x: 75, y: 11, h: 32, c: '#15803d' },
    { x: 25, y: 49, h: 32, c: '#15803d' },
    { x: 50, y: 49, h: 32, c: '#b91c1c' },
    { x: 75, y: 49, h: 32, c: '#15803d' },
    { x: 25, y: 87, h: 32, c: '#15803d' },
    { x: 50, y: 87, h: 32, c: '#b91c1c' },
    { x: 75, y: 87, h: 32, c: '#15803d' },
  ],
};

function renderCarvedTileSvgFace(tile: TileCode): React.ReactNode {
  if (tile === HONG_ZHONG) {
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full p-1">
        <rect
          x="9"
          y="9"
          width="82"
          height="112"
          rx="10"
          fill="none"
          stroke="#d97706"
          strokeWidth="2"
          opacity="0.45"
        />
        <circle cx="50" cy="65" r="34" fill="#fee2e2" opacity="0.45" />
        <text
          x="50"
          y="87"
          textAnchor="middle"
          fill="#b91c1c"
          fontSize="72"
          fontWeight="900"
          style={{ fontFamily: '"STKaiti", "KaiTi", "SimSun", serif' }}
        >
          中
        </text>
      </svg>
    );
  }

  const suit = getTileSuit(tile);
  const rank = getTileRank(tile);

  if (suit === 'wan') {
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full p-0.5">
        {/* 暗纹印章衬底 */}
        <circle cx="50" cy="91" r="24" fill="#fecaca" opacity="0.28" />
        <text
          x="50"
          y="53"
          textAnchor="middle"
          fill="#172554"
          fontSize="46"
          fontWeight="900"
          style={{ fontFamily: '"STKaiti", "KaiTi", serif' }}
        >
          {WAN_CHARS[rank]}
        </text>
        <text
          x="50"
          y="109"
          textAnchor="middle"
          fill="#b91c1c"
          fontSize="50"
          fontWeight="900"
          style={{ fontFamily: '"STKaiti", "KaiTi", serif' }}
        >
          萬
        </text>
      </svg>
    );
  }

  if (suit === 'tong') {
    if (rank === 1) {
      // 精雕国风花瓣大一筒
      return (
        <svg viewBox="0 0 100 130" className="w-full h-full p-1">
          <circle cx="50" cy="65" r="35" fill="#15803d" />
          <circle
            cx="50"
            cy="65"
            r="30"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="2.5"
            strokeDasharray="5 3"
          />
          <circle cx="50" cy="65" r="23" fill="#b91c1c" />
          <circle cx="50" cy="65" r="14" fill="none" stroke="#fde68a" strokeWidth="2.5" />
          <circle cx="50" cy="65" r="7" fill="#f59e0b" stroke="#ffffff" strokeWidth="2" />
        </svg>
      );
    }

    const circles = TONG_COORDS[rank] || [];
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full p-1">
        {circles.map((dot, idx) => (
          <g key={idx}>
            <circle cx={dot.x} cy={dot.y} r={dot.r} fill={dot.c} />
            <circle
              cx={dot.x}
              cy={dot.y}
              r={dot.r * 0.64}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.1"
              strokeDasharray="4 2"
            />
            <circle cx={dot.x} cy={dot.y} r={dot.r * 0.25} fill="#ffffff" />
          </g>
        ))}
      </svg>
    );
  }

  if (suit === 'tiao') {
    if (rank === 1) {
      // 精雕金冠孔雀幺鸡
      return (
        <svg viewBox="0 0 100 130" className="w-full h-full p-1">
          {/* 孔雀开屏尾羽 */}
          <path d="M50 82 L20 115 Q36 105 42 118 Q50 106 50 120 Q50 106 58 118 Q64 105 80 115 Z" fill="#15803d" />
          <circle cx="32" cy="107" r="3" fill="#fbbf24" />
          <circle cx="68" cy="107" r="3" fill="#fbbf24" />
          {/* 翠羽翼与金胸 */}
          <ellipse cx="50" cy="66" rx="23" ry="25" fill="#16a34a" />
          <path d="M32 58 Q22 72 34 85 Q42 74 38 60 Z" fill="#0f766e" />
          <path d="M68 58 Q78 72 66 85 Q58 74 62 60 Z" fill="#0f766e" />
          <ellipse cx="50" cy="68" rx="12.5" ry="16.5" fill="#f59e0b" />
          {/* 朱冠凤首 */}
          <circle cx="50" cy="36" r="13.5" fill="#b91c1c" />
          <path d="M43 23 L47 10 L51 21 L56 12 L57 24 Z" fill="#f59e0b" />
          <circle cx="46" cy="34" r="2.8" fill="#ffffff" />
          <circle cx="45.5" cy="34" r="1.3" fill="#090d16" />
          <path d="M37 35 L23 39 L37 42 Z" fill="#f59e0b" />
        </svg>
      );
    }

    const sticks = TIAO_STICKS[rank] || [];
    return (
      <svg viewBox="0 0 100 130" className="w-full h-full p-1">
        {sticks.map((st, idx) => (
          <g key={idx}>
            <rect x={st.x - 6} y={st.y} width="12" height={st.h} rx="5.5" fill={st.c} />
            {/* 立体竹节高光条 */}
            <rect
              x={st.x - 2.5}
              y={st.y + 3}
              width="2.5"
              height={st.h - 6}
              rx="1"
              fill="#ffffff"
              opacity="0.38"
            />
            {/* 竹节刻痕 */}
            <line
              x1={st.x - 4.5}
              y1={st.y + st.h / 2}
              x2={st.x + 4.5}
              y2={st.y + st.h / 2}
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
    );
  }

  return null;
}

export const MahjongTile: React.FC<MahjongTileProps> = ({
  tile,
  faceDown = false,
  wallPerspective,
  size = 'md',
  variant = 'standing',
  selected = false,
  dimmed = false,
  locked = false,
  showTingBadge = false,
  highlightGlow = false,
  showLatestPointer = false,
  onClick,
  className = '',
}) => {
  // 左右对手 2.5D 侧视立体暗牌墙
  if (wallPerspective === 'left' || wallPerspective === 'right') {
    const sideCls =
      wallPerspective === 'left' ? 'mj-side-tile-left' : 'mj-side-tile-right';
    return (
      <div
        className={`w-4 sm:w-5 h-7 sm:h-8 rounded-[4px] border border-black/40 ${sideCls} ${className}`}
      />
    );
  }

  const sizeCls = SIZE_CLASSES[size];

  if (faceDown || tile === undefined) {
    return (
      <div
        className={`relative inline-flex items-center justify-center border border-black/40 mj-tile-back ${sizeCls} ${className}`}
      >
        {/* 对家立牌顶部露出的一线象牙白骨边 */}
        {wallPerspective === 'top' && (
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-amber-50/90 rounded-b-[4px]" />
        )}
        <div
          className="w-[74%] h-[78%] rounded-[4px] border border-white/25 flex items-center justify-center"
        >
          <div className="w-2.5 h-2.5 rotate-45 border border-amber-200/35" />
        </div>
      </div>
    );
  }

  const baseStyle = variant === 'standing' ? 'mj-tile-3d' : 'mj-tile-flat';
  const selectedStyle = selected ? 'mj-tile-3d-selected z-20' : '';
  const glowStyle = highlightGlow
    ? 'ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.85)]'
    : '';
  const cursorStyle = onClick ? 'cursor-pointer active:scale-95' : '';
  const isLaizi = tile === HONG_ZHONG;

  return (
    <div
      onClick={onClick}
      title={getTileName(tile)}
      className={`relative inline-flex items-center justify-center border border-stone-300/90 select-none ${sizeCls} ${baseStyle} ${selectedStyle} ${glowStyle} ${cursorStyle} ${className}`}
    >
      {/* 牌面内凹雕刻框线 */}
      <div className="absolute inset-[2.5px] rounded-[5px] border border-amber-900/10 pointer-events-none" />

      {/* 最新打出牌顶部的跳动金色指示标 */}
      {showLatestPointer && (
        <div className="absolute -top-4 left-1/2 z-30 pointer-events-none animate-pointer-bounce">
          <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[9px] border-t-amber-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
        </div>
      )}

      {/* 精雕牌面矢量图 */}
      <div
        className={`w-full h-full flex items-center justify-center ${
          dimmed ? 'opacity-35 grayscale-[45%]' : ''
        }`}
      >
        {renderCarvedTileSvgFace(tile)}
      </div>

      {/* 红中听用金红角标 */}
      {isLaizi && (
        <span className="absolute top-0.5 left-0.5 px-1 py-[0.5px] text-[9px] leading-tight font-black rounded bg-gradient-to-r from-red-600 to-amber-600 text-amber-50 shadow">
          听用
        </span>
      )}

      {/* 打出可听鎏金角标 */}
      {showTingBadge && !dimmed && (
        <span className="absolute -top-2.5 right-0.5 px-1.5 py-[1.5px] text-[10px] leading-none font-black rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 border border-amber-100 shadow-md">
          听
        </span>
      )}

      {/* 定缺遮罩角标 */}
      {dimmed && (
        <span className="absolute top-0.5 right-0.5 px-1 py-[0.5px] text-[9px] leading-tight font-bold rounded bg-stone-800/90 text-stone-200">
          缺
        </span>
      )}

      {/* 血流已胡锁定标记 */}
      {locked && (
        <div className="absolute inset-0 rounded-[7px] bg-amber-950/15 pointer-events-none flex items-end justify-end p-0.5">
          <span className="text-[9px] bg-stone-900/80 text-amber-300 px-1 rounded">锁</span>
        </div>
      )}
    </div>
  );
};
