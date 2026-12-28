import React from 'react';

export interface SichuanAvatarProps {
  index?: number; // 0..4 玩家特色头像
  isBot?: boolean;
  seedName?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SICHUAN_AVATAR_NAMES = [
  '竹林滚滚',
  '川剧脸谱',
  '鹤鸣盖碗茶',
  '锦城红椒',
  '金印雀神',
];

function hashNameToIdx(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return h % 5;
}

export const SichuanAvatar: React.FC<SichuanAvatarProps> = ({
  index,
  isBot = false,
  seedName = '雀',
  size = 'md',
  className = '',
}) => {
  const sizeCls =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-10 h-10 rounded-xl';

  if (isBot) {
    // 巴蜀机关熊猫AI头像
    return (
      <div
        className={`relative inline-flex items-center justify-center bg-gradient-to-br from-emerald-800 via-teal-900 to-stone-950 border border-emerald-400/60 shadow-inner overflow-hidden ${sizeCls} ${className}`}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full p-1">
          <circle cx="16" cy="16" r="8" fill="#1c1917" stroke="#fbbf24" strokeWidth="1.5" />
          <circle cx="48" cy="16" r="8" fill="#1c1917" stroke="#fbbf24" strokeWidth="1.5" />
          <circle cx="32" cy="35" r="20" fill="#fafaf9" stroke="#d6d3d1" strokeWidth="1.5" />
          <ellipse cx="23" cy="33" rx="6" ry="5" fill="#1c1917" />
          <ellipse cx="41" cy="33" rx="6" ry="5" fill="#1c1917" />
          <circle cx="23" cy="33" r="2.3" fill="#34d399" />
          <circle cx="41" cy="33" r="2.3" fill="#34d399" />
          <ellipse cx="32" cy="41" rx="3.5" ry="2.2" fill="#1c1917" />
          <rect x="24" y="13" width="16" height="5" rx="2.5" fill="#f59e0b" />
        </svg>
      </div>
    );
  }

  const resolvedIdx = index !== undefined ? index % 5 : hashNameToIdx(seedName);

  return (
    <div
      className={`relative inline-flex items-center justify-center border border-amber-300/65 shadow-md overflow-hidden ${sizeCls} ${
        resolvedIdx === 0
          ? 'bg-gradient-to-br from-emerald-800 to-emerald-950'
          : resolvedIdx === 1
            ? 'bg-gradient-to-br from-red-800 to-stone-950'
            : resolvedIdx === 2
              ? 'bg-gradient-to-br from-sky-800 to-slate-950'
              : resolvedIdx === 3
                ? 'bg-gradient-to-br from-amber-700 to-red-950'
                : 'bg-gradient-to-br from-amber-600 to-stone-900'
      } ${className}`}
    >
      {resolvedIdx === 0 && (
        /* 0: 竹林滚滚（功夫熊猫） */
        <svg viewBox="0 0 64 64" className="w-full h-full p-1">
          <circle cx="16" cy="17" r="8" fill="#1c1917" />
          <circle cx="48" cy="17" r="8" fill="#1c1917" />
          <circle cx="32" cy="35" r="20" fill="#fffbeb" />
          <path d="M13 28 Q32 23 51 28 L50 24 Q32 19 14 24 Z" fill="#dc2626" />
          <ellipse cx="23" cy="34" rx="5.5" ry="6.5" transform="rotate(-14 23 34)" fill="#1c1917" />
          <ellipse cx="41" cy="34" rx="5.5" ry="6.5" transform="rotate(14 41 34)" fill="#1c1917" />
          <circle cx="24" cy="33" r="2" fill="#ffffff" />
          <circle cx="40" cy="33" r="2" fill="#ffffff" />
          <ellipse cx="32" cy="42" rx="3.5" ry="2.3" fill="#1c1917" />
          <circle cx="18" cy="41" r="3" fill="#fca5a5" opacity="0.65" />
          <circle cx="46" cy="41" r="3" fill="#fca5a5" opacity="0.65" />
        </svg>
      )}

      {resolvedIdx === 1 && (
        /* 1: 川剧变脸脸谱 */
        <svg viewBox="0 0 64 64" className="w-full h-full p-1">
          <circle cx="32" cy="14" r="6" fill="#fbbf24" />
          <circle cx="19" cy="17" r="5" fill="#f59e0b" />
          <circle cx="45" cy="17" r="5" fill="#f59e0b" />
          <ellipse cx="32" cy="37" rx="18" ry="20" fill="#dc2626" stroke="#fde68a" strokeWidth="2" />
          <path d="M17 32 Q24 25 30 33 Q24 37 17 32 Z" fill="#1c1917" />
          <path d="M47 32 Q40 25 34 33 Q40 37 47 32 Z" fill="#1c1917" />
          <circle cx="24" cy="32" r="2.2" fill="#fef08a" />
          <circle cx="40" cy="32" r="2.2" fill="#fef08a" />
          <path d="M29 21 L32 28 L35 21 Z" fill="#fef08a" />
          <path d="M24 46 Q32 51 40 46" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}

      {resolvedIdx === 2 && (
        /* 2: 鹤鸣盖碗茶 */
        <svg viewBox="0 0 64 64" className="w-full h-full p-1">
          <path d="M26 12 Q23 17 27 21" fill="none" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <path d="M37 10 Q34 16 38 20" fill="none" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <ellipse cx="32" cy="50" rx="22" ry="5" fill="#d97706" />
          <path d="M15 28 L49 28 Q47 47 32 47 Q17 47 15 28 Z" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2" />
          <path d="M18 25 Q32 19 46 25 Z" fill="#f1f5f9" stroke="#0284c7" strokeWidth="2" />
          <circle cx="32" cy="20" r="3" fill="#f59e0b" />
          <path d="M22 36 Q32 41 42 36" fill="none" stroke="#0284c7" strokeWidth="2" />
        </svg>
      )}

      {resolvedIdx === 3 && (
        /* 3: 锦城红火辣椒 */
        <svg viewBox="0 0 64 64" className="w-full h-full p-1">
          <path d="M41 14 Q45 9 49 12" fill="none" stroke="#22c55e" strokeWidth="3.5" strokeLinecap="round" />
          <path
            d="M42 16 C50 22, 46 42, 26 52 C17 55, 13 49, 19 44 C29 37, 34 25, 37 16 Z"
            fill="#ef4444"
            stroke="#fde047"
            strokeWidth="1.5"
          />
          <circle cx="36" cy="28" r="2" fill="#ffffff" />
          <circle cx="20" cy="20" r="2.5" fill="#fbbf24" />
          <circle cx="50" cy="38" r="2" fill="#fbbf24" />
        </svg>
      )}

      {resolvedIdx === 4 && (
        /* 4: 金印雀神 */
        <svg viewBox="0 0 64 64" className="w-full h-full p-1.5">
          <rect x="10" y="10" width="44" height="44" rx="9" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2.5" />
          <text
            x="32"
            y="43"
            textAnchor="middle"
            fill="#b91c1c"
            fontSize="30"
            fontWeight="900"
            style={{ fontFamily: '"STKaiti", "KaiTi", serif' }}
          >
            發
          </text>
        </svg>
      )}
    </div>
  );
};
