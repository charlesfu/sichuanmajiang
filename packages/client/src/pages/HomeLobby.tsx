import React, { useState, useEffect } from 'react';
import {
  PRESET_LIST,
  REGION_PRESETS,
  RegionPresetId,
  RuleConfig,
  formatRuleSummary,
} from '@scmj/shared';
import {
  Sparkles,
  Sliders,
  Volume2,
  VolumeX,
  LogIn,
  CheckCircle2,
  AlertCircle,
  Lock,
  Delete,
  RotateCcw,
  Palette,
  Layers,
} from 'lucide-react';
import { MahjongTile } from '../components/MahjongTile';
import { RuleConfiguratorModal } from '../components/RuleConfiguratorModal';
import { SichuanAvatar, SICHUAN_AVATAR_NAMES } from '../components/SichuanAvatars';
import { isSoundMuted, setSoundMuted } from '../utils/identity';
import {
  STYLE_TOKENS,
  TABLE_SKINS,
  TableSkinId,
  UI_STYLES,
  UIStyleId,
} from '../utils/themeSkins';
import { soundEngine } from '../utils/soundEngine';

interface RoomProbeInfo {
  exists: boolean;
  roomId?: string;
  regionName?: string;
  hasPassword?: boolean;
  currentPlayers?: number;
  maxPlayers?: number;
  phase?: string;
  error?: string;
}

interface HomeLobbyProps {
  nickname: string;
  onNicknameChange: (name: string) => void;
  avatarIdx: number;
  onCycleAvatar: () => void;
  uiStyle: UIStyleId;
  onChangeUIStyle: (style: UIStyleId) => void;
  skin: TableSkinId;
  onChangeSkin: (skin: TableSkinId) => void;
  initialJoinRoomId?: string;
  onCreateRoom: (rules: RuleConfig, password: string) => Promise<void>;
  onJoinRoom: (roomId: string, password: string) => Promise<void>;
  busy: boolean;
  errorMsg: string | null;
}

const PRESET_VISUALS: Record<
  RegionPresetId,
  { icon: string; darkAccent: string; lightAccent: string; modernAccent: string; sealChar: string }
> = {
  chengdu_xuezhan: {
    icon: '🔥',
    darkAccent: 'from-red-950/85 via-stone-900/90 to-amber-950/60 border-amber-400',
    lightAccent: 'from-[#fff7ed] via-[#ffedd5] to-[#fef3c7] border-[#d97706]',
    modernAccent: 'from-cyan-950/85 via-slate-900/90 to-indigo-950/70 border-cyan-400',
    sealChar: '战',
  },
  chengdu_xueliu: {
    icon: '🌊',
    darkAccent: 'from-teal-950/85 via-stone-900/90 to-emerald-950/60 border-emerald-400',
    lightAccent: 'from-[#f0fdfa] via-[#ccfbf1] to-[#e0f2fe] border-[#0d9488]',
    modernAccent: 'from-sky-950/85 via-slate-900/90 to-teal-950/70 border-sky-400',
    sealChar: '流',
  },
  chuannan_hongzhong: {
    icon: '🀄',
    darkAccent: 'from-rose-950/85 via-stone-900/90 to-red-950/60 border-red-400',
    lightAccent: 'from-[#fef2f2] via-[#fee2e2] to-[#ffedd5] border-[#dc2626]',
    modernAccent: 'from-rose-950/80 via-slate-900/90 to-purple-950/70 border-rose-400',
    sealChar: '中',
  },
  sanren_liangfang: {
    icon: '🎋',
    darkAccent: 'from-emerald-950/85 via-stone-900/90 to-amber-950/50 border-amber-300',
    lightAccent: 'from-[#ecfdf5] via-[#d1fae5] to-[#fef9c3] border-[#059669]',
    modernAccent: 'from-emerald-950/80 via-slate-900/90 to-cyan-950/70 border-emerald-400',
    sealChar: '五',
  },
  sichuan_daodaohu: {
    icon: '🍵',
    darkAccent: 'from-amber-950/80 via-stone-900/90 to-stone-900 border-amber-300',
    lightAccent: 'from-[#fefce8] via-[#fef3c7] to-[#f5f5f4] border-[#b45309]',
    modernAccent: 'from-indigo-950/80 via-slate-900/90 to-slate-900 border-indigo-400',
    sealChar: '闲',
  },
};

export const HomeLobby: React.FC<HomeLobbyProps> = ({
  nickname,
  onNicknameChange,
  avatarIdx,
  onCycleAvatar,
  uiStyle,
  onChangeUIStyle,
  skin,
  onChangeSkin,
  initialJoinRoomId = '',
  onCreateRoom,
  onJoinRoom,
  busy,
  errorMsg,
}) => {
  const tk = STYLE_TOKENS[uiStyle];
  const isLight = tk.isLight;

  const [selectedPresetId, setSelectedPresetId] = useState<RegionPresetId>('chengdu_xuezhan');
  const [quickRules, setQuickRules] = useState<RuleConfig>(
    REGION_PRESETS.chengdu_xuezhan.defaultRules
  );
  const [createPassword, setCreatePassword] = useState('');
  const [showCustomModal, setShowCustomModal] = useState(false);

  const [joinRoomId, setJoinRoomId] = useState(initialJoinRoomId);
  const [joinPassword, setJoinPassword] = useState('');
  const [roomProbe, setRoomProbe] = useState<RoomProbeInfo | null>(null);
  const [muted, setMutedState] = useState(isSoundMuted());

  useEffect(() => {
    if (initialJoinRoomId) {
      setJoinRoomId(initialJoinRoomId.replace(/\D/g, '').slice(0, 6));
    }
  }, [initialJoinRoomId]);

  useEffect(() => {
    const clean = joinRoomId.trim();
    if (!/^\d{6}$/.test(clean)) {
      setRoomProbe(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/rooms/${clean}/info`)
      .then((r) => r.json())
      .then((data: RoomProbeInfo) => {
        if (!cancelled) setRoomProbe(data);
      })
      .catch(() => {
        if (!cancelled) setRoomProbe(null);
      });
    return () => {
      cancelled = true;
    };
  }, [joinRoomId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || showCustomModal) return;
      if (/^\d$/.test(e.key)) {
        soundEngine.playSelect();
        setJoinRoomId((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        soundEngine.playSelect();
        setJoinRoomId((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCustomModal]);

  const handleSelectRegion = (id: RegionPresetId) => {
    soundEngine.playSelect();
    setSelectedPresetId(id);
    setQuickRules({
      ...REGION_PRESETS[id].defaultRules,
      totalRounds: quickRules.totalRounds,
    });
  };

  const handleKeypadDigit = (d: string) => {
    soundEngine.playSelect();
    setJoinRoomId((prev) => (prev.length < 6 ? prev + d : prev));
  };

  const handleKeypadBackspace = () => {
    soundEngine.playSelect();
    setJoinRoomId((prev) => prev.slice(0, -1));
  };

  const handleKeypadClear = () => {
    soundEngine.playSelect();
    setJoinRoomId('');
  };

  const toggleSound = () => {
    const next = !muted;
    setSoundMuted(next);
    setMutedState(next);
  };

  const handleJoinSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (joinRoomId.trim().length !== 6) return;
    onJoinRoom(joinRoomId.trim(), joinPassword.trim());
  };

  const keypadBtnCls =
    uiStyle === 'songyun'
      ? 'keypad-btn-light'
      : uiStyle === 'modern'
        ? 'keypad-btn-modern'
        : 'keypad-btn-dark';

  return (
    <div className="min-h-screen felt-table-bg flex flex-col relative overflow-x-hidden">
      {/* 竹影背景暗纹 */}
      <svg
        viewBox="0 0 220 320"
        className="fixed left-0 bottom-0 w-44 sm:w-64 opacity-15 pointer-events-none select-none"
      >
        <path d="M28 320 Q38 180 18 20" stroke="#a7f3d0" strokeWidth="5" fill="none" />
        <path d="M65 320 Q78 200 92 60" stroke="#a7f3d0" strokeWidth="3.5" fill="none" />
        <path d="M32 140 Q72 118 98 132 Q64 152 32 140 Z" fill="#a7f3d0" />
        <path d="M26 85 Q65 60 88 70 Q56 94 26 85 Z" fill="#a7f3d0" />
        <path d="M76 190 Q116 172 138 184 Q108 204 76 190 Z" fill="#a7f3d0" />
      </svg>

      {/* 顶部导航与多风格切换栏 */}
      <header className={`relative z-20 w-full px-4 sm:px-8 py-3 ${tk.headerCls}`}>
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* 品牌主牌匾 */}
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tk.brandSealCls}`}
            >
              <span className={`${tk.headingFont} font-black text-xl leading-none`}>蜀雀</span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className={`text-2xl sm:text-3xl font-black ${tk.brandTitleCls}`}>
                  巴蜀雀神
                </h1>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-full border ${
                    isLight
                      ? 'bg-teal-700/10 border-teal-700/30 text-teal-900'
                      : uiStyle === 'modern'
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                        : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                  }`}
                >
                  川麻亲友房
                </span>
              </div>
              <p className={`text-[11px] sm:text-xs ${tk.brandSubCls}`}>
                免注册即玩 · 五大四川地区玩法 · 房号密码私密组局
              </p>
            </div>
          </div>

          {/* 右侧：界面风格切换 + 桌布换色 + 头像昵称 + 音效 */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 三大界面风格切换器 */}
            <div
              className={`flex items-center gap-1 p-1 rounded-xl border ${
                isLight
                  ? 'bg-[#ebe3d3] border-[#cbb795]'
                  : 'bg-stone-900/90 border-stone-700/80'
              }`}
            >
              <Layers
                className={`w-3.5 h-3.5 ml-1.5 mr-0.5 hidden sm:inline ${
                  isLight ? 'text-teal-800' : 'text-amber-400'
                }`}
              />
              {UI_STYLES.map((st) => {
                const active = uiStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playSelect();
                      onChangeUIStyle(st.id);
                    }}
                    title={st.description}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                      active
                        ? isLight
                          ? 'bg-[#0f766e] text-white shadow'
                          : uiStyle === 'modern'
                            ? 'bg-cyan-400 text-slate-950 shadow'
                            : 'bg-amber-400 text-stone-950 shadow'
                        : isLight
                          ? 'text-stone-700 hover:bg-white/60'
                          : 'text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    <span>{st.icon}</span>
                    <span>{st.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* 桌布牌背配色 */}
            <div
              className={`hidden md:flex items-center gap-1 p-1 rounded-xl border ${
                isLight
                  ? 'bg-[#ebe3d3] border-[#cbb795]'
                  : 'bg-stone-900/90 border-stone-700/80'
              }`}
            >
              <Palette
                className={`w-3.5 h-3.5 ml-1.5 ${isLight ? 'text-teal-800' : 'text-amber-400'}`}
              />
              {TABLE_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playSelect();
                    onChangeSkin(s.id);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition ${
                    skin === s.id
                      ? isLight
                        ? 'bg-white text-stone-900 shadow'
                        : 'bg-stone-700 text-white shadow'
                      : isLight
                        ? 'text-stone-600 hover:bg-white/50'
                        : 'text-stone-400 hover:bg-stone-800'
                  }`}
                  title={`桌布牌背：${s.name}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/60"
                    style={{ backgroundColor: s.swatchColor }}
                  />
                  {s.shortName}
                </button>
              ))}
            </div>

            {/* 头像昵称名牌 */}
            <div
              className={`flex items-center gap-2 rounded-2xl pl-1.5 pr-3 py-1 border ${
                isLight
                  ? 'bg-[#fffdf8] border-[#cbb795]'
                  : 'bg-stone-900/95 border-amber-500/35'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  onCycleAvatar();
                }}
                title={`点击切换头像（当前：${SICHUAN_AVATAR_NAMES[avatarIdx]}）`}
                className="hover:scale-105 active:scale-95 transition"
              >
                <SichuanAvatar index={avatarIdx} size="sm" />
              </button>
              <div className="flex flex-col">
                <span
                  className={`text-[10px] leading-none ${
                    isLight ? 'text-stone-500' : 'text-amber-400/80'
                  }`}
                >
                  昵称 (点头像换形象)
                </span>
                <input
                  type="text"
                  maxLength={12}
                  value={nickname}
                  onChange={(e) => onNicknameChange(e.target.value)}
                  placeholder="输入你的昵称"
                  className={`w-24 sm:w-28 bg-transparent text-sm font-extrabold focus:outline-none mt-0.5 ${
                    isLight ? 'text-stone-900' : 'text-amber-100'
                  }`}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              className={`p-2.5 rounded-xl border transition ${
                isLight
                  ? 'bg-[#fffdf8] border-[#cbb795] text-teal-800 hover:bg-white'
                  : 'bg-stone-900/95 border-stone-700 text-amber-300 hover:border-amber-400/50'
              }`}
              title={muted ? '开启川味语音音效' : '静音'}
            >
              {muted ? <VolumeX className="w-4 h-4 opacity-50" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="relative z-20 max-w-6xl w-full mx-auto mt-4 px-4">
          <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-950/90 border border-red-400/60 text-red-100 text-sm shadow-xl">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* 大厅双主舞台 */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* 左侧：创建房间 */}
        <section
          className={`lg:col-span-7 rounded-3xl p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden ${tk.panelCls}`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="hidden sm:flex -space-x-2">
                  <MahjongTile tile={11} size="xs" variant="flat" />
                  <MahjongTile tile={21} size="xs" variant="flat" />
                  <MahjongTile tile={31} size="xs" variant="flat" />
                </div>
                <div>
                  <h2 className={`text-xl sm:text-2xl font-black tracking-wide ${tk.panelTitleCls}`}>
                    开设房间 · 选地区玩法
                  </h2>
                  <p className={`text-xs ${tk.panelSubCls}`}>
                    点选下方四川地方规则模板，亦可自由微调番数与细则
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowCustomModal(true)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 shadow-sm transition shrink-0 ${
                  isLight
                    ? 'bg-teal-700/10 hover:bg-teal-700/20 border-teal-700/35 text-teal-900'
                    : uiStyle === 'modern'
                      ? 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/45 text-cyan-200'
                      : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/50 text-amber-200'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                细则微调
              </button>
            </div>

            {/* 五大地区卡片 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PRESET_LIST.map((preset, idx) => {
                const isSelected = selectedPresetId === preset.id;
                const vis = PRESET_VISUALS[preset.id];
                const spanFull = idx === 0;
                const activeCardCls = isLight
                  ? `bg-gradient-to-br ${vis.lightAccent} border-2 shadow-md`
                  : uiStyle === 'modern'
                    ? `bg-gradient-to-br ${vis.modernAccent} border-2 shadow-[0_0_22px_rgba(34,211,238,0.2)]`
                    : `bg-gradient-to-br ${vis.darkAccent} border-2 shadow-[0_0_22px_rgba(245,158,11,0.22)]`;

                const idleCardCls = isLight
                  ? 'bg-[#fffdf9]/85 border border-[#d6c5a7] hover:border-[#0d9488] hover:bg-white'
                  : 'bg-stone-900/75 border border-stone-800 hover:border-stone-600';

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectRegion(preset.id)}
                    className={`group relative text-left p-4 rounded-2xl transition-all overflow-hidden ${
                      spanFull ? 'sm:col-span-2' : ''
                    } ${isSelected ? activeCardCls : idleCardCls}`}
                  >
                    <span
                      className={`${tk.headingFont} absolute -right-2 -bottom-4 text-7xl font-black pointer-events-none select-none ${
                        isLight ? 'text-stone-900/[0.05]' : 'text-white/[0.06]'
                      }`}
                    >
                      {vis.sealChar}
                    </span>

                    <div className="relative z-10 flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{vis.icon}</span>
                        <span
                          className={`font-extrabold text-base ${
                            isLight ? 'text-stone-900' : 'text-amber-50'
                          }`}
                        >
                          {preset.title}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                          isSelected
                            ? isLight
                              ? 'bg-teal-800 text-white border-teal-900'
                              : uiStyle === 'modern'
                                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                                : 'bg-amber-400 text-stone-950 border-amber-200'
                            : isLight
                              ? 'bg-[#efe8d8] text-teal-900 border-[#cbb795]'
                              : 'bg-stone-950/80 text-emerald-300 border-emerald-800/60'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </div>

                    <p
                      className={`relative z-10 text-xs mb-2.5 leading-relaxed ${
                        isLight ? 'text-stone-600' : 'text-stone-300/85'
                      }`}
                    >
                      {preset.description}
                    </p>

                    <div className="relative z-10 flex flex-wrap gap-1.5">
                      {preset.highlights.map((tag) => (
                        <span
                          key={tag}
                          className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                            isLight
                              ? 'bg-stone-800/10 text-stone-800'
                              : 'bg-black/40 text-amber-200/90'
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 建房底部快捷栏 */}
          <div
            className={`mt-5 pt-4 border-t space-y-3.5 ${
              isLight ? 'border-[#d4c3a3]' : 'border-white/10'
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {formatRuleSummary(quickRules).map((t) => (
                <span key={t} className={`text-[11px] px-2 py-0.5 rounded-md ${tk.tagChipCls}`}>
                  {t}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <label className={`block text-[11px] mb-1 ${tk.panelSubCls}`}>对局数</label>
                <div
                  className={`grid grid-cols-4 gap-1 p-1 rounded-xl border ${
                    isLight
                      ? 'bg-[#e8dfd0] border-[#cbb896]'
                      : 'bg-stone-950 border-stone-800'
                  }`}
                >
                  {(
                    [
                      { v: 4, l: '4局' },
                      { v: 8, l: '8局' },
                      { v: 16, l: '16局' },
                      { v: 999, l: '无限' },
                    ] as const
                  ).map((it) => (
                    <button
                      key={it.v}
                      type="button"
                      onClick={() => {
                        soundEngine.playSelect();
                        setQuickRules({ ...quickRules, totalRounds: it.v });
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold transition ${
                        quickRules.totalRounds === it.v
                          ? isLight
                            ? 'bg-[#0f766e] text-white shadow'
                            : uiStyle === 'modern'
                              ? 'bg-cyan-400 text-slate-950 shadow'
                              : 'bg-amber-400 text-stone-950 shadow'
                          : isLight
                            ? 'text-stone-600 hover:text-stone-900'
                            : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      {it.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-6">
                <label className={`block text-[11px] mb-1 ${tk.panelSubCls}`}>
                  房间密码 <span className="opacity-70">(选填，留空免密)</span>
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 opacity-60 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={12}
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    placeholder="设密码防陌生人误入"
                    className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none ${tk.inputCls}`}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => onCreateRoom(quickRules, createPassword)}
              className={`w-full py-3.5 rounded-2xl font-black text-base sm:text-lg disabled:opacity-50 flex items-center justify-center gap-2 tracking-wide ${tk.primaryBtnCls}`}
            >
              <Sparkles className="w-5 h-5" />
              {busy ? '正在摆牌开桌...' : `创建「${quickRules.regionName}」房间`}
            </button>
          </div>
        </section>

        {/* 右侧：凭号入座 · 六位拨号盘 */}
        <section
          className={`lg:col-span-5 rounded-3xl p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden ${tk.panelCls}`}
        >
          <div className="space-y-4">
            <div className="text-center">
              <h2 className={`text-xl sm:text-2xl font-black tracking-wide ${tk.panelTitleCls}`}>
                凭号入座 · 亲友房拨号盘
              </h2>
              <p className={`text-xs mt-0.5 ${tk.panelSubCls}`}>
                点按拨号盘（或直接按键盘数字）输入 6 位房号与密码
              </p>
            </div>

            {/* 6 枚数字槽 */}
            <div className="grid grid-cols-6 gap-2 pt-1">
              {Array.from({ length: 6 }).map((_, i) => {
                const char = joinRoomId[i] || '';
                const isCurrent = joinRoomId.length === i;
                return (
                  <div
                    key={i}
                    className={`h-12 sm:h-14 rounded-xl flex items-center justify-center font-black text-2xl transition-all ${
                      char
                        ? 'bg-gradient-to-b from-white to-amber-50 text-stone-950 border-2 border-amber-500 shadow-[0_3px_0_#15803d,0_5px_10px_rgba(0,0,0,0.25)]'
                        : isCurrent
                          ? isLight
                            ? 'bg-white border-2 border-teal-600 text-teal-800 shadow-inner'
                            : 'bg-stone-900/90 border-2 border-amber-400/80 text-amber-300'
                          : isLight
                            ? 'bg-[#ebe3d3] border border-[#cbb896] text-stone-400'
                            : 'bg-black/40 border border-white/10 text-stone-600'
                    }`}
                  >
                    {char ||
                      (isCurrent ? (
                        <span
                          className={`w-2 h-0.5 animate-pulse ${
                            isLight ? 'bg-teal-700' : 'bg-amber-400'
                          }`}
                        />
                      ) : (
                        '·'
                      ))}
                  </div>
                );
              })}
            </div>

            {/* 实时探测状态 */}
            {roomProbe && (
              <div
                className={`px-3.5 py-2.5 rounded-2xl border text-xs flex items-center justify-between ${
                  roomProbe.exists
                    ? isLight
                      ? 'bg-emerald-50 border-emerald-600/40 text-emerald-950'
                      : 'bg-emerald-950/80 border-emerald-400/50 text-emerald-100'
                    : isLight
                      ? 'bg-amber-50 border-amber-600/40 text-amber-950'
                      : 'bg-amber-950/60 border-amber-500/40 text-amber-200'
                }`}
              >
                {roomProbe.exists ? (
                  <>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <div>
                        <span className="font-extrabold mr-1.5">{roomProbe.regionName}</span>
                        <span className="text-[11px] opacity-85">
                          {roomProbe.hasPassword ? '🔒 需密码' : '🔓 免密直进'}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-black/15 font-black">
                      {roomProbe.currentPlayers}/{roomProbe.maxPlayers}人
                    </span>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>未查到该房间，请核对 6 位房号</span>
                  </div>
                )}
              </div>
            )}

            {/* 3×4 拨号键盘 */}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadDigit(digit)}
                  className={`${keypadBtnCls} py-2.5 sm:py-3 rounded-xl text-lg sm:text-xl font-black`}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleKeypadClear}
                className={`${keypadBtnCls} py-2.5 sm:py-3 rounded-xl text-xs font-bold opacity-85 flex items-center justify-center gap-1`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重输
              </button>
              <button
                type="button"
                onClick={() => handleKeypadDigit('0')}
                className={`${keypadBtnCls} py-2.5 sm:py-3 rounded-xl text-lg sm:text-xl font-black`}
              >
                0
              </button>
              <button
                type="button"
                onClick={handleKeypadBackspace}
                className={`${keypadBtnCls} py-2.5 sm:py-3 rounded-xl text-xs font-bold opacity-90 flex items-center justify-center gap-1`}
              >
                <Delete className="w-4 h-4" />
                退格
              </button>
            </div>
          </div>

          {/* 密码输入与推门入座 */}
          <form
            onSubmit={handleJoinSubmit}
            className={`mt-4 pt-3.5 border-t space-y-3 ${
              isLight ? 'border-[#d4c3a3]' : 'border-white/10'
            }`}
          >
            <div className="relative">
              <Lock className="w-4 h-4 opacity-65 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                maxLength={12}
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder={
                  roomProbe?.exists && !roomProbe.hasPassword
                    ? '该房间免密码，直接点击下方加入'
                    : '输入房间密码（免密房间可留空）'
                }
                className={`w-full pl-10 pr-3 py-2.5 rounded-xl border text-sm focus:outline-none ${tk.inputCls}`}
              />
            </div>

            <button
              type="submit"
              disabled={busy || joinRoomId.trim().length !== 6}
              className={`w-full py-3.5 rounded-2xl font-black text-base active:translate-y-0.5 disabled:opacity-40 transition flex items-center justify-center gap-2 tracking-wide ${tk.joinBtnCls}`}
            >
              <LogIn className="w-5 h-5" />
              {busy ? '正在进入牌桌...' : '输入完毕 · 立即入座开打'}
            </button>
          </form>
        </section>
      </main>

      <RuleConfiguratorModal
        isOpen={showCustomModal}
        mode="create"
        initialRules={quickRules}
        initialPassword={createPassword}
        loading={busy}
        onClose={() => setShowCustomModal(false)}
        onConfirm={(customRules, pwd) => {
          setQuickRules(customRules);
          setCreatePassword(pwd);
          setShowCustomModal(false);
          onCreateRoom(customRules, pwd);
        }}
      />
    </div>
  );
};
