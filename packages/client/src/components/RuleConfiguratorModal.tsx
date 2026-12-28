import React, { useState, useEffect } from 'react';
import {
  DianGangHuaMode,
  EndMode,
  PRESET_LIST,
  REGION_PRESETS,
  RegionPresetId,
  RuleConfig,
  SwapThreeMode,
  ZimoBonusMode,
  normalizeRuleConfig,
} from '@scmj/shared';
import { X, Sliders, Lock, RefreshCw, Check } from 'lucide-react';

interface RuleConfiguratorModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit';
  initialRules: RuleConfig;
  initialPassword?: string;
  onClose: () => void;
  onConfirm: (rules: RuleConfig, password: string) => void;
  loading?: boolean;
}

export const RuleConfiguratorModal: React.FC<RuleConfiguratorModalProps> = ({
  isOpen,
  mode,
  initialRules,
  initialPassword = '',
  onClose,
  onConfirm,
  loading = false,
}) => {
  const [rules, setRules] = useState<RuleConfig>(initialRules);
  const [password, setPassword] = useState<string>(initialPassword);

  useEffect(() => {
    if (isOpen) {
      setRules(initialRules);
      setPassword(initialPassword);
    }
  }, [isOpen, initialRules, initialPassword]);

  if (!isOpen) return null;

  const handleSelectPreset = (presetId: RegionPresetId) => {
    const preset = REGION_PRESETS[presetId];
    setRules({
      ...preset.defaultRules,
      totalRounds: rules.totalRounds,
    });
  };

  const patchRules = (patch: Partial<RuleConfig>) => {
    setRules((prev) => normalizeRuleConfig({ ...prev, ...patch }));
  };

  const generateRandomPwd = () => {
    setPassword(String(Math.floor(1000 + Math.random() * 9000)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-stone-900 border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-emerald-950 via-stone-900 to-emerald-950 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg sm:text-xl font-bold text-amber-100">
              {mode === 'create' ? '创建川麻亲友房 · 地区与细则定制' : '修改房间玩法规则'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 内容滚动区 */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* 1. 五大地区预设 */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-400/90 mb-2.5">
              第一步：选择四川地区特色玩法模板
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PRESET_LIST.map((p) => {
                const active = rules.presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`text-left p-3 rounded-xl border transition relative ${
                      active
                        ? 'bg-emerald-900/50 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.18)]'
                        : 'bg-stone-800/60 border-stone-700/70 hover:border-stone-500'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-sm text-amber-100">{p.title}</span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-stone-950/70 text-emerald-300 border border-emerald-700/40">
                        {p.badge}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                      {p.description}
                    </p>
                    {active && (
                      <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. 房间局数与密码 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-950/50 p-4 rounded-xl border border-stone-800">
            <div>
              <label className="block text-xs text-stone-400 mb-2">对局总数</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { val: 4, label: '4局' },
                    { val: 8, label: '8局' },
                    { val: 16, label: '16局' },
                    { val: 999, label: '无限局' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => patchRules({ totalRounds: item.val })}
                    className={`py-2 text-xs font-semibold rounded-lg border transition ${
                      rules.totalRounds === item.val
                        ? 'bg-amber-500 text-stone-950 border-amber-400'
                        : 'bg-stone-800 text-stone-300 border-stone-700 hover:bg-stone-700'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'create' && (
              <div>
                <label className="block text-xs text-stone-400 mb-2">
                  房间密码（选填，留空则仅凭房号即可进）
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={12}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="例如: 8888 (留空免密)"
                      className="w-full pl-9 pr-3 py-1.5 bg-stone-800 border border-stone-700 rounded-lg text-sm text-amber-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={generateRandomPwd}
                    title="随机生成4位密码"
                    className="px-2.5 py-1.5 bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg text-xs text-amber-300 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    随机
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. 高级地方规则微调 */}
          <div className="space-y-4 bg-stone-950/40 p-4 rounded-xl border border-stone-800/90">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              第二步：地方细则自由微调（已按所选地区自动预设）
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* 人数与牌库 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">人数与牌数</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      patchRules({ maxPlayers: 4, twoSuitOnly: false, mustDingQue: true })
                    }
                    className={`py-1.5 px-2 text-xs rounded-lg border ${
                      rules.maxPlayers === 4 && !rules.twoSuitOnly
                        ? 'bg-emerald-700 text-white border-emerald-400'
                        : 'bg-stone-800 text-stone-300 border-stone-700'
                    }`}
                  >
                    4人三房 (万筒条)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchRules({ maxPlayers: 3, twoSuitOnly: true, mustDingQue: false })
                    }
                    className={`py-1.5 px-2 text-xs rounded-lg border ${
                      rules.maxPlayers === 3 && rules.twoSuitOnly
                        ? 'bg-emerald-700 text-white border-emerald-400'
                        : 'bg-stone-800 text-stone-300 border-stone-700'
                    }`}
                  >
                    3人两房 (72张去万)
                  </button>
                </div>
              </div>

              {/* 封顶番数 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">封顶番数</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { val: 3, label: '3番(8倍)' },
                      { val: 4, label: '4番(16倍)' },
                      { val: 5, label: '5番(32倍)' },
                      { val: 0, label: '不封顶' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.val}
                      type="button"
                      onClick={() => patchRules({ maxFan: f.val })}
                      className={`py-1.5 text-xs rounded-lg border ${
                        rules.maxFan === f.val
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-stone-800 text-stone-300 border-stone-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 终局结算模式 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">胡牌终局方式</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: 'xuezhan', label: '血战到底' },
                      { val: 'xueliu', label: '血流成河' },
                      { val: 'first_hu', label: '首胡即止' },
                    ] as Array<{ val: EndMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.val}
                      type="button"
                      onClick={() => patchRules({ endMode: m.val })}
                      className={`py-1.5 text-xs rounded-lg border ${
                        rules.endMode === m.val
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-stone-800 text-stone-300 border-stone-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 换三张 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">换三张</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: 'off', label: '不换牌' },
                      { val: 'same_suit', label: '同色三张' },
                      { val: 'any_suit', label: '任意三张' },
                    ] as Array<{ val: SwapThreeMode; label: string }>
                  ).map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      onClick={() => patchRules({ swapThree: s.val })}
                      className={`py-1.5 text-xs rounded-lg border ${
                        rules.swapThree === s.val
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-stone-800 text-stone-300 border-stone-700'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 自摸加分方式 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">自摸算分</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { val: 'add_di', label: '自摸加底 (+1底分)' },
                      { val: 'add_fan', label: '自摸加番 (×2倍)' },
                    ] as Array<{ val: ZimoBonusMode; label: string }>
                  ).map((z) => (
                    <button
                      key={z.val}
                      type="button"
                      onClick={() => patchRules({ zimoBonus: z.val })}
                      className={`py-1.5 text-xs rounded-lg border ${
                        rules.zimoBonus === z.val
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-stone-800 text-stone-300 border-stone-700'
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 点杠花归属 */}
              <div>
                <span className="block text-xs text-stone-400 mb-1.5">点杠花归属</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { val: 'as_zimo', label: '当自摸 (各家均赔)' },
                      { val: 'as_dianpao', label: '当点炮 (点杠包赔)' },
                    ] as Array<{ val: DianGangHuaMode; label: string }>
                  ).map((d) => (
                    <button
                      key={d.val}
                      type="button"
                      onClick={() => patchRules({ dianGangHua: d.val })}
                      className={`py-1.5 text-xs rounded-lg border ${
                        rules.dianGangHua === d.val
                          ? 'bg-emerald-700 text-white border-emerald-400'
                          : 'bg-stone-800 text-stone-300 border-stone-700'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 特色复选开关 */}
            <div className="pt-2 border-t border-stone-800 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                {
                  key: 'mustDingQue' as const,
                  label: '必选定缺一门',
                  disabled: rules.twoSuitOnly,
                },
                {
                  key: 'useHongZhong' as const,
                  label: '红中癞子 (+4红中)',
                },
                {
                  key: 'suHuBonus' as const,
                  label: '素胡无红中 (+1番)',
                  disabled: !rules.useHongZhong,
                },
                {
                  key: 'kaXinWu' as const,
                  label: '卡心五夹五 (+1番)',
                },
                {
                  key: 'huJiaoZhuanYi' as const,
                  label: '杠上炮呼叫转移',
                },
                {
                  key: 'chaHuaZhuChaJiao' as const,
                  label: '查花猪/查大叫/退税',
                },
                {
                  key: 'menQingZhongZhang' as const,
                  label: '门清 · 断幺九 (+1番)',
                },
                {
                  key: 'yaoJiuJiangDui' as const,
                  label: '幺九 · 将对 (+2番)',
                },
                {
                  key: 'tianDiHu' as const,
                  label: '天胡 · 地胡 (满番)',
                },
              ].map((sw) => (
                <label
                  key={sw.key}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs select-none ${
                    sw.disabled
                      ? 'opacity-40 cursor-not-allowed bg-stone-900 border-stone-800'
                      : rules[sw.key]
                        ? 'cursor-pointer bg-emerald-950/60 border-emerald-600/60 text-emerald-100'
                        : 'cursor-pointer bg-stone-900/60 border-stone-800 text-stone-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={sw.disabled}
                    checked={Boolean(rules[sw.key])}
                    onChange={(e) => patchRules({ [sw.key]: e.target.checked })}
                    className="accent-amber-500 w-3.5 h-3.5"
                  />
                  <span>{sw.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* 底部操作栏 */}
        <div className="px-5 py-3.5 bg-stone-950 border-t border-stone-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-stone-300 hover:bg-stone-800 transition"
          >
            取消
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm(rules, password)}
            className="px-6 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 hover:from-amber-400 hover:to-amber-300 shadow-lg shadow-amber-500/20 disabled:opacity-50 transition"
          >
            {loading
              ? '处理中...'
              : mode === 'create'
                ? '立即创建房间'
                : '保存规则修改'}
          </button>
        </div>
      </div>
    </div>
  );
};
