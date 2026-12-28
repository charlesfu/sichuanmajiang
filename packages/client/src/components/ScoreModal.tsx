import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  MatchSummaryStats,
  RoundSettlement,
  RuleConfig,
} from '@scmj/shared';
import { MahjongTile } from './MahjongTile';
import {
  Trophy,
  Copy,
  Download,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  LogOut,
  Check,
  ReceiptText,
} from 'lucide-react';

interface RoundSettleModalProps {
  settlement: RoundSettlement;
  rules: RuleConfig;
  mySeatIndex: number;
  amIReady: boolean;
  isHost: boolean;
  onReadyNext: () => void;
  onHostEndMatch: () => void;
}

export const RoundSettleModal: React.FC<RoundSettleModalProps> = ({
  settlement,
  rules,
  mySeatIndex,
  amIReady,
  isHost,
  onReadyNext,
  onHostEndMatch,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [showLedger, setShowLedger] = useState(false);

  const myData = settlement.seats.find((s) => s.seatIndex === mySeatIndex);

  useEffect(() => {
    if (myData && myData.roundDelta > 0) {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.65 },
      });
    }
  }, [settlement.roundNumber, myData]);

  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-40">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="px-4 py-2.5 rounded-2xl bg-amber-500 text-stone-950 font-extrabold text-sm shadow-2xl flex items-center gap-2 hover:bg-amber-400 transition"
        >
          <Eye className="w-4 h-4" />
          返回第 {settlement.roundNumber} 局结算单
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-stone-900 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* 头部 */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-950 via-stone-900 to-emerald-950 border-b border-stone-800 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-black text-amber-200">
              第 {settlement.roundNumber} 局结算 ·{' '}
              {settlement.isLiuJu ? '流局查叫' : rules.regionName}
            </h3>
            <p className="text-xs text-stone-400">
              {rules.totalRounds >= 999
                ? '无限局亲友模式'
                : `进度 ${settlement.roundNumber} / ${rules.totalRounds} 局`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLedger((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-amber-300 flex items-center gap-1"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              {showLedger ? '看牌型' : '流水账单'}
            </button>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs text-stone-300 flex items-center gap-1"
            >
              <EyeOff className="w-3.5 h-3.5" />
              看桌面
            </button>
          </div>
        </div>

        {/* 内容区 */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {!showLedger ? (
            settlement.seats.map((s) => {
              const isMe = s.seatIndex === mySeatIndex;
              const winSummary = s.wins
                .map(
                  (w) =>
                    `${w.isSelfDraw ? '自摸' : '胡'}[${w.fanItems
                      .map((f) => f.name)
                      .join('·')} ${w.multiplier}倍]`
                )
                .join(' + ');

              return (
                <div
                  key={s.seatIndex}
                  className={`p-3 rounded-xl border ${
                    isMe
                      ? 'bg-emerald-950/45 border-amber-500/40'
                      : 'bg-stone-950/60 border-stone-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-amber-100">
                        {s.nickname} {isMe && '(我)'}
                      </span>
                      {s.isHuaZhu && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-600 text-white">
                          花猪赔满
                        </span>
                      )}
                      {!s.isHuaZhu && settlement.isLiuJu && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                            s.isTing
                              ? 'bg-emerald-700 text-emerald-100'
                              : 'bg-stone-700 text-stone-300'
                          }`}
                        >
                          {s.isTing ? '已下叫' : '未下叫'}
                        </span>
                      )}
                      {winSummary && (
                        <span className="text-xs text-amber-300 font-semibold">
                          {winSummary}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-stone-400">
                        杠:{s.gangDelta >= 0 ? `+${s.gangDelta}` : s.gangDelta} / 胡:
                        {s.huDelta >= 0 ? `+${s.huDelta}` : s.huDelta}
                        {s.chaJiaoDelta !== 0 &&
                          ` / 查叫:${s.chaJiaoDelta >= 0 ? `+${s.chaJiaoDelta}` : s.chaJiaoDelta}`}
                      </span>
                      <span
                        className={`text-lg font-black ${
                          s.roundDelta > 0
                            ? 'text-amber-400'
                            : s.roundDelta < 0
                              ? 'text-emerald-400'
                              : 'text-stone-300'
                        }`}
                      >
                        {s.roundDelta > 0 ? `+${s.roundDelta}` : s.roundDelta}
                      </span>
                      <span className="text-stone-400">总分: {s.totalScoreAfter}</span>
                    </div>
                  </div>

                  {/* 摊牌展示 */}
                  <div className="flex flex-wrap items-center gap-2">
                    {s.melds.length > 0 && (
                      <div className="flex items-center gap-1.5 pr-2 border-r border-stone-700">
                        {s.melds.map((m, mi) => (
                          <div key={mi} className="flex gap-0.5">
                            {Array.from({ length: m.type === 'peng' ? 3 : 4 }).map((_, ti) => (
                              <MahjongTile key={ti} tile={m.tile} size="xs" variant="flat" />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-0.5">
                      {s.handTiles.map((t, idx) => (
                        <MahjongTile key={idx} tile={t} size="xs" variant="flat" />
                      ))}
                    </div>

                    {s.wins.length > 0 && (
                      <div className="flex items-center gap-1 pl-2 border-l border-amber-500/40">
                        <span className="text-[10px] text-amber-300 font-bold">胡:</span>
                        {s.wins.map((w, wi) => (
                          <MahjongTile
                            key={wi}
                            tile={w.tile}
                            size="xs"
                            variant="flat"
                            highlightGlow
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="space-y-1.5">
              {settlement.ledger.length === 0 ? (
                <div className="text-center py-8 text-stone-400 text-sm">
                  本局荒庄无分数变动
                </div>
              ) : (
                settlement.ledger.map((item, idx) => {
                  const actor = settlement.seats.find((x) => x.seatIndex === item.seatIndex);
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-stone-950/70 border border-stone-800 text-xs"
                    >
                      <div>
                        <span className="font-bold text-amber-200 mr-2">
                          {actor?.nickname || `座位${item.seatIndex + 1}`}
                        </span>
                        <span className="text-stone-300">{item.reason}</span>
                      </div>
                      <span
                        className={`font-extrabold ${
                          item.delta >= 0 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {item.delta >= 0 ? `+${item.delta}` : item.delta}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* 底部按钮 */}
        <div className="px-5 py-3.5 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            {isHost && (
              <button
                type="button"
                onClick={onHostEndMatch}
                className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs text-stone-300 transition"
              >
                结束本轮并出大结算单
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={amIReady}
            onClick={onReadyNext}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 font-extrabold text-sm shadow-lg disabled:opacity-50 flex items-center gap-2 transition"
          >
            <Play className="w-4 h-4 fill-current" />
            {amIReady ? '已准备，等待其他雀友...' : '继续下一局'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface MatchSummaryModalProps {
  roomId: string;
  rules: RuleConfig;
  summary: MatchSummaryStats;
  isHost: boolean;
  onRestartMatch: () => void;
  onLeaveRoom: () => void;
}

export const MatchSummaryModal: React.FC<MatchSummaryModalProps> = ({
  roomId,
  rules,
  summary,
  isHost,
  onRestartMatch,
  onLeaveRoom,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    confetti({
      particleCount: 90,
      spread: 85,
      origin: { y: 0.55 },
    });
  }, []);

  const handleCopyText = () => {
    const lines = [
      `🀄 巴蜀雀神 · ${rules.regionName} 战绩榜`,
      `房号: ${roomId} | 共战 ${summary.totalRoundsPlayed} 局`,
      '------------------------',
      ...summary.standings.map(
        (s, idx) =>
          `${idx + 1}. ${s.nickname}: ${s.totalScore > 0 ? `+${s.totalScore}` : s.totalScore}分 (胡${s.winCount} 自摸${s.zimoCount} 杠${s.gangCount}) ${s.titles.join(' ')}`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  /** 使用 Canvas 绘制高清战绩海报并下载 PNG */
  const handleDownloadPoster = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 540 + summary.standings.length * 85;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 背景渐变
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#073626');
    grad.addColorStop(1, '#141210');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 金色边框
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    // 标题
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 36px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`巴蜀雀神 · ${rules.regionName} 总结算`, canvas.width / 2, 82);

    ctx.fillStyle = '#a7f3d0';
    ctx.font = '20px "Microsoft YaHei", sans-serif';
    const timeStr = new Date(summary.finishedAt).toLocaleString('zh-CN');
    ctx.fillText(
      `房间号: ${roomId}   |   局数: ${summary.totalRoundsPlayed} 局   |   ${timeStr}`,
      canvas.width / 2,
      122
    );

    summary.standings.forEach((st, idx) => {
      const y = 170 + idx * 100;
      ctx.fillStyle = idx === 0 ? 'rgba(245, 158, 11, 0.18)' : 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(46, y, canvas.width - 92, 84);

      ctx.textAlign = 'left';
      ctx.fillStyle = idx === 0 ? '#fbbf24' : '#e7e5e4';
      ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
      ctx.fillText(`#${idx + 1}  ${st.nickname}`, 70, y + 38);

      ctx.fillStyle = '#a8a29e';
      ctx.font = '17px "Microsoft YaHei", sans-serif';
      ctx.fillText(
        `胡牌 ${st.winCount} 次  |  自摸 ${st.zimoCount} 次  |  开杠 ${st.gangCount} 次  |  点炮 ${st.dianPaoCount} 次  ${st.titles.map((t) => `[${t}]`).join(' ')}`,
        70,
        y + 68
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = st.totalScore >= 0 ? '#fbbf24' : '#34d399';
      ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
      ctx.fillText(
        st.totalScore > 0 ? `+${st.totalScore}` : `${st.totalScore}`,
        canvas.width - 70,
        y + 52
      );
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#78716c';
    ctx.font = '16px "Microsoft YaHei", sans-serif';
    ctx.fillText('巴蜀雀神 · 线上四川麻将亲友房', canvas.width / 2, canvas.height - 42);

    const link = document.createElement('a');
    link.download = `四川麻将战绩_${roomId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-gradient-to-b from-stone-900 to-stone-950 border-2 border-amber-500/50 rounded-3xl shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-5 bg-gradient-to-r from-amber-950/60 via-emerald-950/70 to-amber-950/60 border-b border-amber-500/30 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 text-amber-300 mb-2">
            <Trophy className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-amber-200 tracking-wide">
            {rules.regionName} · 亲友房大结算
          </h2>
          <p className="text-xs text-emerald-300/80 mt-1">
            房间号 {roomId} · 共完成 {summary.totalRoundsPlayed} 局较量
          </p>
        </div>

        {/* 排行榜 */}
        <div className="p-5 space-y-3">
          {summary.standings.map((st, idx) => (
            <div
              key={st.seatIndex}
              className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                idx === 0
                  ? 'bg-gradient-to-r from-amber-950/50 to-stone-900 border-amber-400/70 shadow-lg'
                  : 'bg-stone-900/70 border-stone-800'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                      idx === 0
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-stone-800 text-stone-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="font-extrabold text-base text-amber-100">
                    {st.nickname}
                  </span>
                  {st.titles.map((title) => (
                    <span
                      key={title}
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40"
                    >
                      {title}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-stone-400 pl-9">
                  胡牌 {st.winCount} 次 · 自摸 {st.zimoCount} 次 · 开杠 {st.gangCount} 次 · 点炮{' '}
                  {st.dianPaoCount} 次
                </div>
              </div>

              <div
                className={`text-2xl sm:text-3xl font-black ${
                  st.totalScore > 0
                    ? 'text-amber-400'
                    : st.totalScore < 0
                      ? 'text-emerald-400'
                      : 'text-stone-300'
                }`}
              >
                {st.totalScore > 0 ? `+${st.totalScore}` : st.totalScore}
              </div>
            </div>
          ))}
        </div>

        {/* 分享与后续操作 */}
        <div className="px-5 py-4 bg-stone-950 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs font-semibold text-amber-200 flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? '已复制战绩' : '复制文字战绩'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPoster}
              className="px-3.5 py-2 rounded-xl bg-emerald-900/70 hover:bg-emerald-800 border border-emerald-500/40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 transition"
            >
              <Download className="w-4 h-4" />
              保存战绩海报图
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-stone-300 flex items-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              返回大厅
            </button>
            {isHost && (
              <button
                type="button"
                onClick={onRestartMatch}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-lg transition"
              >
                <RotateCcw className="w-4 h-4" />
                原房再来一轮
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
