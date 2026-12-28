import React from 'react';
import { GameEffectPayload } from '@scmj/shared';

interface EffectBurstProps {
  effect: GameEffectPayload;
}

/**
 * 水墨朱砂印章 + 刮风竹叶 / 下雨雨丝 / 自摸金光粒子特效
 */
export const EffectBurst: React.FC<EffectBurstProps> = ({ effect }) => {
  const isWind = effect.type === 'guafeng';
  const isRain = effect.type === 'xiayu';
  const isWin =
    effect.type === 'hu' ||
    effect.type === 'zimo' ||
    effect.type === 'yipaoduoxiang';

  const text = effect.label || '胡';

  return (
    <div className="relative pointer-events-none select-none flex items-center justify-center">
      {/* 刮风：翠竹飞叶与旋风 */}
      {isWind && (
        <div className="absolute -inset-10 flex items-center justify-center">
          {[0, 1, 2, 3].map((i) => (
            <svg
              key={i}
              viewBox="0 0 24 24"
              className="w-6 h-6 absolute animate-wind-leaf"
              style={{
                animationDelay: `${i * 0.12}s`,
                top: `${10 + i * 14}px`,
                left: `${i * 12}px`,
              }}
            >
              <path d="M3 20 Q10 6 21 4 Q16 16 3 20 Z" fill="#34d399" />
            </svg>
          ))}
        </div>
      )}

      {/* 下雨：银金雨丝垂落 */}
      {isRain && (
        <div className="absolute -inset-10 flex items-center justify-center">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className="absolute w-[2px] h-6 rounded-full bg-gradient-to-b from-transparent via-sky-300 to-amber-200 animate-rain-drop"
              style={{
                left: `${8 + i * 14}px`,
                animationDelay: `${i * 0.09}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* 胡/自摸：鎏金放射祥光 */}
      {isWin && (
        <div className="absolute w-32 h-32 rounded-full bg-amber-400/25 blur-xl animate-ping" />
      )}

      {/* 核心国潮朱砂/鎏金方印牌匾 */}
      <div className="animate-seal-stamp relative">
        <div
          className={`px-4 py-2 rounded-xl border-2 shadow-[0_10px_30px_rgba(0,0,0,0.75)] flex items-center justify-center ${
            isWin
              ? 'bg-gradient-to-br from-red-600 via-red-700 to-amber-700 border-amber-200 ring-4 ring-amber-400/40'
              : isWind
                ? 'bg-gradient-to-br from-emerald-700 to-teal-900 border-emerald-200 ring-2 ring-emerald-400/40'
                : isRain
                  ? 'bg-gradient-to-br from-sky-800 to-indigo-950 border-sky-200 ring-2 ring-sky-400/40'
                  : 'bg-gradient-to-br from-amber-600 to-red-800 border-amber-200'
          }`}
        >
          {/* 印章内线 */}
          <div className="px-2.5 py-0.5 border border-amber-200/45 rounded-lg">
            <span className="font-calligraphy font-black text-2xl sm:text-3xl tracking-widest text-amber-50 drop-shadow-[0_2px_3px_rgba(0,0,0,0.8)] whitespace-nowrap">
              {text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
