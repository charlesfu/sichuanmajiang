import React, { useState } from 'react';
import {
  ActionChoice,
  ChatMessagePayload,
  ClientRoomState,
  GameEffectPayload,
  RuleConfig,
  TileCode,
  TileSuit,
  formatRuleSummary,
} from '@scmj/shared';
import { TableBoard } from '../components/TableBoard';
import { ChatOverlay } from '../components/ChatOverlay';
import { MatchSummaryModal, RoundSettleModal } from '../components/ScoreModal';
import { RuleConfiguratorModal } from '../components/RuleConfiguratorModal';
import { isSoundMuted, setSoundMuted } from '../utils/identity';
import {
  STYLE_TOKENS,
  TABLE_SKINS,
  TableSkinId,
  UI_STYLES,
  UIStyleId,
} from '../utils/themeSkins';
import { soundEngine } from '../utils/soundEngine';
import {
  Volume2,
  VolumeX,
  Bot,
  LogOut,
  Info,
  Flag,
  Palette,
  Layers,
} from 'lucide-react';

interface RoomViewProps {
  room: ClientRoomState;
  myAvatarIdx: number;
  uiStyle: UIStyleId;
  onChangeUIStyle: (style: UIStyleId) => void;
  skin: TableSkinId;
  onChangeSkin: (skin: TableSkinId) => void;
  plainPassword?: string;
  activeEffects: GameEffectPayload[];
  seatChats: Record<number, ChatMessagePayload>;
  onLeaveRoom: () => void;
  onUpdateRules: (rules: RuleConfig) => Promise<void>;
  onAddBot: (seatIndex?: number) => void;
  onRemoveBot: (seatIndex: number) => void;
  onStartGame: (autoFillBots: boolean) => void;
  onReadyNextRound: () => void;
  onHostEndMatch: () => void;
  onHostRestartMatch: () => void;
  onSwapThree: (tiles: [TileCode, TileCode, TileCode]) => void;
  onDingQue: (suit: TileSuit) => void;
  onDiscard: (tile: TileCode) => void;
  onAction: (action: ActionChoice, gangTile?: TileCode) => void;
  onToggleTrustee: (trustee: boolean) => void;
  onSendChat: (payload: { presetId?: string; text?: string; emoji?: string }) => void;
}

export const RoomView: React.FC<RoomViewProps> = ({
  room,
  myAvatarIdx,
  uiStyle,
  onChangeUIStyle,
  skin,
  onChangeSkin,
  plainPassword,
  activeEffects,
  seatChats,
  onLeaveRoom,
  onUpdateRules,
  onAddBot,
  onRemoveBot,
  onStartGame,
  onReadyNextRound,
  onHostEndMatch,
  onHostRestartMatch,
  onSwapThree,
  onDingQue,
  onDiscard,
  onAction,
  onToggleTrustee,
  onSendChat,
}) => {
  const tk = STYLE_TOKENS[uiStyle];
  const isLight = tk.isLight;

  const [muted, setMutedState] = useState(isSoundMuted());
  const [showRuleInfo, setShowRuleInfo] = useState(false);
  const [showEditRuleModal, setShowEditRuleModal] = useState(false);

  const mySeat = room.seats[room.mySeatIndex];
  const isHost = Boolean(mySeat?.isHost);

  const handleToggleSound = () => {
    const next = !muted;
    setSoundMuted(next);
    setMutedState(next);
  };

  const handleCycleStyle = () => {
    soundEngine.playSelect();
    const curIdx = UI_STYLES.findIndex((s) => s.id === uiStyle);
    const next = UI_STYLES[(curIdx + 1) % UI_STYLES.length];
    onChangeUIStyle(next.id);
  };

  const handleCycleSkin = () => {
    soundEngine.playSelect();
    const curIdx = TABLE_SKINS.findIndex((s) => s.id === skin);
    const nextSkin = TABLE_SKINS[(curIdx + 1) % TABLE_SKINS.length];
    onChangeSkin(nextSkin.id);
  };

  const currentStyleMeta = UI_STYLES.find((s) => s.id === uiStyle) || UI_STYLES[0];
  const currentSkinMeta = TABLE_SKINS.find((s) => s.id === skin) || TABLE_SKINS[0];

  const toolBtnCls = isLight
    ? 'bg-[#fffdf8] hover:bg-white border-[#cbb795] text-stone-800'
    : 'bg-stone-900/90 hover:bg-stone-800 border-white/15 text-amber-200';

  return (
    <div className="h-screen w-screen felt-table-bg flex flex-col overflow-hidden">
      {/* 顶部状态与多风格实时切换栏 */}
      <header
        className={`px-3 sm:px-6 py-2 flex items-center justify-between gap-2 z-30 shadow-md ${tk.headerCls}`}
      >
        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className={`${tk.headingFont} px-2.5 py-0.5 rounded-lg border font-black text-sm sm:text-base tracking-wider ${
              isLight
                ? 'bg-teal-800 text-white border-teal-900'
                : uiStyle === 'modern'
                  ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
            }`}
          >
            房号 {room.roomId}
          </span>
          <span className="font-bold text-xs sm:text-sm truncate max-w-[110px] sm:max-w-none">
            {room.rules.regionName}
          </span>
          <button
            type="button"
            onClick={() => setShowRuleInfo((v) => !v)}
            className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 ${toolBtnCls}`}
            title="查看本房详细规则"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden md:inline">规则</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* 界面风格实时切换（国潮茶馆 / 宋韵竹院 / 现代琉璃） */}
          <button
            type="button"
            onClick={handleCycleStyle}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${toolBtnCls}`}
            title="切换界面视觉风格（国潮茶馆 / 宋韵竹院 / 现代琉璃）"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{currentStyleMeta.icon}</span>
            <span className="hidden sm:inline">{currentStyleMeta.shortName}</span>
          </button>

          {/* 桌布牌背配色切换 */}
          <button
            type="button"
            onClick={handleCycleSkin}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition ${toolBtnCls}`}
            title="切换桌布与麻将牌背颜色"
          >
            <Palette className="w-3.5 h-3.5" />
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/60"
              style={{ backgroundColor: currentSkinMeta.swatchColor }}
            />
            <span className="hidden md:inline">{currentSkinMeta.shortName}</span>
          </button>

          {/* 托管开关 */}
          {room.phase !== 'waiting' && mySeat && (
            <button
              type="button"
              onClick={() => onToggleTrustee(!mySeat.isTrustee)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition ${
                mySeat.isTrustee
                  ? 'bg-amber-400 text-stone-950 border-amber-200 animate-pulse'
                  : toolBtnCls
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>{mySeat.isTrustee ? '取消托管' : '托管'}</span>
            </button>
          )}

          {isHost && room.roundNumber >= 1 && room.phase !== 'match_summary' && (
            <button
              type="button"
              onClick={onHostEndMatch}
              className={`hidden sm:flex px-2.5 py-1.5 rounded-xl border text-xs items-center gap-1 ${toolBtnCls}`}
              title="结束本轮并查看多局大结算单"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>总结算</span>
            </button>
          )}

          <ChatOverlay onSendChat={onSendChat} />

          <button
            type="button"
            onClick={handleToggleSound}
            className={`p-2 rounded-xl border ${toolBtnCls}`}
            title={muted ? '开启音效语音' : '静音'}
          >
            {muted ? <VolumeX className="w-4 h-4 opacity-50" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl bg-red-700/85 hover:bg-red-600 border border-red-400/50 text-white text-xs font-semibold flex items-center gap-1"
            title="退出房间"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">离席</span>
          </button>
        </div>
      </header>

      {showRuleInfo && (
        <div
          className={`px-4 py-2 border-b flex flex-wrap items-center gap-1.5 z-20 ${
            isLight
              ? 'bg-[#efe8d8] border-[#cbb795] text-stone-800'
              : 'bg-stone-950/95 border-white/10 text-stone-100'
          }`}
        >
          <span className="text-xs font-bold mr-1">本桌细则:</span>
          {formatRuleSummary(room.rules).map((tag) => (
            <span key={tag} className={`text-[11px] px-2 py-0.5 rounded ${tk.tagChipCls}`}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* 主牌桌 */}
      <TableBoard
        room={room}
        uiStyle={uiStyle}
        myAvatarIdx={myAvatarIdx}
        plainPassword={plainPassword}
        activeEffects={activeEffects}
        seatChats={seatChats}
        onAddBot={onAddBot}
        onRemoveBot={onRemoveBot}
        onOpenEditRules={() => setShowEditRuleModal(true)}
        onStartGame={onStartGame}
        onSwapThree={onSwapThree}
        onDingQue={onDingQue}
        onDiscard={onDiscard}
        onAction={onAction}
      />

      {room.phase === 'round_settle' && room.roundSettlement && (
        <RoundSettleModal
          settlement={room.roundSettlement}
          rules={room.rules}
          mySeatIndex={room.mySeatIndex}
          amIReady={Boolean(mySeat?.isReady)}
          isHost={isHost}
          onReadyNext={onReadyNextRound}
          onHostEndMatch={onHostEndMatch}
        />
      )}

      {room.phase === 'match_summary' && room.matchSummary && (
        <MatchSummaryModal
          roomId={room.roomId}
          rules={room.rules}
          summary={room.matchSummary}
          isHost={isHost}
          onRestartMatch={onHostRestartMatch}
          onLeaveRoom={onLeaveRoom}
        />
      )}

      <RuleConfiguratorModal
        isOpen={showEditRuleModal}
        mode="edit"
        initialRules={room.rules}
        onClose={() => setShowEditRuleModal(false)}
        onConfirm={(updated) => {
          setShowEditRuleModal(false);
          onUpdateRules(updated);
        }}
      />
    </div>
  );
};
