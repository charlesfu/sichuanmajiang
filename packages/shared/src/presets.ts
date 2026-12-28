export type RegionPresetId =
  | 'chengdu_xuezhan'
  | 'chengdu_xueliu'
  | 'chuannan_hongzhong'
  | 'sanren_liangfang'
  | 'sichuan_daodaohu';

export type EndMode = 'xuezhan' | 'xueliu' | 'first_hu';
export type SwapThreeMode = 'off' | 'same_suit' | 'any_suit';
export type ZimoBonusMode = 'add_di' | 'add_fan';
export type DianGangHuaMode = 'as_zimo' | 'as_dianpao';

export interface RuleConfig {
  presetId: RegionPresetId;
  regionName: string;
  maxPlayers: 3 | 4;
  totalRounds: 4 | 8 | 16 | 999; // 999 = 无限局
  baseScore: number;
  maxFan: 3 | 4 | 5 | 0; // 0 = 不封顶
  endMode: EndMode;
  twoSuitOnly: boolean;
  useHongZhong: boolean;
  swapThree: SwapThreeMode;
  mustDingQue: boolean;
  zimoBonus: ZimoBonusMode;
  dianGangHua: DianGangHuaMode;
  huJiaoZhuanYi: boolean;
  chaHuaZhuChaJiao: boolean;
  menQingZhongZhang: boolean;
  yaoJiuJiangDui: boolean;
  tianDiHu: boolean;
  kaXinWu: boolean;
  suHuBonus: boolean;
}

export interface PresetMeta {
  id: RegionPresetId;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  highlights: string[];
  defaultRules: RuleConfig;
}

export const REGION_PRESETS: Record<RegionPresetId, PresetMeta> = {
  chengdu_xuezhan: {
    id: 'chengdu_xuezhan',
    title: '成都 · 血战到底',
    subtitle: '最经典川麻国粹',
    badge: '4人 · 108张',
    description: '换三张、定缺一门、刮风下雨，一家胡牌其余继续血战，直至三家胡牌或摸完查叫。',
    highlights: ['同色换三张', '必选定缺', '自摸加底', '三家胡止'],
    defaultRules: {
      presetId: 'chengdu_xuezhan',
      regionName: '成都·血战到底',
      maxPlayers: 4,
      totalRounds: 8,
      baseScore: 1,
      maxFan: 4,
      endMode: 'xuezhan',
      twoSuitOnly: false,
      useHongZhong: false,
      swapThree: 'same_suit',
      mustDingQue: true,
      zimoBonus: 'add_di',
      dianGangHua: 'as_zimo',
      huJiaoZhuanYi: true,
      chaHuaZhuChaJiao: true,
      menQingZhongZhang: true,
      yaoJiuJiangDui: true,
      tianDiHu: true,
      kaXinWu: false,
      suHuBonus: false,
    },
  },
  chengdu_xueliu: {
    id: 'chengdu_xueliu',
    title: '成都 · 血流成河',
    subtitle: '胡了还能继续胡',
    badge: '4人 · 连胡爽局',
    description: '胡牌后锁定手牌不出局，摸到能胡的牌或他人放炮可无限连胡，直至牌墙摸空！',
    highlights: ['胡牌不出局', '无限连胡', '自摸加番', '32倍封顶'],
    defaultRules: {
      presetId: 'chengdu_xueliu',
      regionName: '成都·血流成河',
      maxPlayers: 4,
      totalRounds: 8,
      baseScore: 1,
      maxFan: 5,
      endMode: 'xueliu',
      twoSuitOnly: false,
      useHongZhong: false,
      swapThree: 'same_suit',
      mustDingQue: true,
      zimoBonus: 'add_fan',
      dianGangHua: 'as_zimo',
      huJiaoZhuanYi: true,
      chaHuaZhuChaJiao: true,
      menQingZhongZhang: true,
      yaoJiuJiangDui: true,
      tianDiHu: true,
      kaXinWu: false,
      suHuBonus: false,
    },
  },
  chuannan_hongzhong: {
    id: 'chuannan_hongzhong',
    title: '川南/自贡 · 红中癞子',
    subtitle: '红中百搭听用牌',
    badge: '4人 · 112张',
    description: '加入4张红中作为万能听用牌，成牌极快、大牌频出；无红中“素胡”额外加一番，四红中满番！',
    highlights: ['红中万能牌', '素胡+1番', '四红中满番', '血战到底'],
    defaultRules: {
      presetId: 'chuannan_hongzhong',
      regionName: '川南·红中癞子',
      maxPlayers: 4,
      totalRounds: 8,
      baseScore: 1,
      maxFan: 4,
      endMode: 'xuezhan',
      twoSuitOnly: false,
      useHongZhong: true,
      swapThree: 'same_suit',
      mustDingQue: true,
      zimoBonus: 'add_fan',
      dianGangHua: 'as_zimo',
      huJiaoZhuanYi: true,
      chaHuaZhuChaJiao: true,
      menQingZhongZhang: false,
      yaoJiuJiangDui: false,
      tianDiHu: true,
      kaXinWu: false,
      suHuBonus: true,
    },
  },
  sanren_liangfang: {
    id: 'sanren_liangfang',
    title: '川北/德绵 · 三人两房',
    subtitle: '去万字 · 卡心五',
    badge: '3人 · 72张快局',
    description: '三缺一救星！去掉万字仅留筒条72张，免定缺节奏飞快，胡4-6夹五（卡心五）额外加一番。',
    highlights: ['3人即开', '仅筒条72张', '卡心五+1番', '免定缺'],
    defaultRules: {
      presetId: 'sanren_liangfang',
      regionName: '三人两房·卡心五',
      maxPlayers: 3,
      totalRounds: 8,
      baseScore: 1,
      maxFan: 4,
      endMode: 'xuezhan',
      twoSuitOnly: true,
      useHongZhong: false,
      swapThree: 'off',
      mustDingQue: false,
      zimoBonus: 'add_fan',
      dianGangHua: 'as_zimo',
      huJiaoZhuanYi: true,
      chaHuaZhuChaJiao: true,
      menQingZhongZhang: true,
      yaoJiuJiangDui: true,
      tianDiHu: true,
      kaXinWu: true,
      suHuBonus: false,
    },
  },
  sichuan_daodaohu: {
    id: 'sichuan_daodaohu',
    title: '四川 · 倒倒胡',
    subtitle: '轻松上手 · 首胡即止',
    badge: '4人 · 休闲局',
    description: '简化规则适合新手亲友欢聚，无需换三张，任意一家胡牌（支持一炮多响）本局立即结算。',
    highlights: ['首胡即止', '免换三张', '基础番型', '轻松休闲'],
    defaultRules: {
      presetId: 'sichuan_daodaohu',
      regionName: '四川·倒倒胡',
      maxPlayers: 4,
      totalRounds: 8,
      baseScore: 1,
      maxFan: 3,
      endMode: 'first_hu',
      twoSuitOnly: false,
      useHongZhong: false,
      swapThree: 'off',
      mustDingQue: true,
      zimoBonus: 'add_di',
      dianGangHua: 'as_dianpao',
      huJiaoZhuanYi: false,
      chaHuaZhuChaJiao: false,
      menQingZhongZhang: false,
      yaoJiuJiangDui: false,
      tianDiHu: false,
      kaXinWu: false,
      suHuBonus: false,
    },
  },
};

export const PRESET_LIST: PresetMeta[] = [
  REGION_PRESETS.chengdu_xuezhan,
  REGION_PRESETS.chengdu_xueliu,
  REGION_PRESETS.chuannan_hongzhong,
  REGION_PRESETS.sanren_liangfang,
  REGION_PRESETS.sichuan_daodaohu,
];

export function normalizeRuleConfig(config: RuleConfig): RuleConfig {
  const normalized = { ...config };
  // 若仅两房牌(去万字)，强制关闭定缺以免只剩一门牌
  if (normalized.twoSuitOnly) {
    normalized.mustDingQue = false;
  }
  if (!normalized.useHongZhong) {
    normalized.suHuBonus = false;
  }
  return normalized;
}

export function formatRuleSummary(rules: RuleConfig): string[] {
  const tags: string[] = [];
  tags.push(`${rules.maxPlayers}人局`);
  tags.push(rules.totalRounds >= 999 ? '无限局' : `${rules.totalRounds}局`);
  tags.push(rules.maxFan === 0 ? '不封顶' : `${rules.maxFan}番封顶(${Math.pow(2, rules.maxFan)}倍)`);
  if (rules.endMode === 'xuezhan') tags.push('血战到底');
  if (rules.endMode === 'xueliu') tags.push('血流成河');
  if (rules.endMode === 'first_hu') tags.push('一家胡即止');
  if (rules.twoSuitOnly) tags.push('两房牌(72张)');
  if (rules.useHongZhong) tags.push('红中癞子');
  if (rules.swapThree === 'same_suit') tags.push('同色换三张');
  if (rules.swapThree === 'any_suit') tags.push('任意换三张');
  if (rules.mustDingQue) tags.push('必选定缺');
  tags.push(rules.zimoBonus === 'add_di' ? '自摸加底' : '自摸加番');
  tags.push(rules.dianGangHua === 'as_zimo' ? '点杠花当自摸' : '点杠花当点炮');
  if (rules.kaXinWu) tags.push('卡心五');
  if (rules.menQingZhongZhang) tags.push('门清中张');
  if (rules.yaoJiuJiangDui) tags.push('幺九将对');
  if (rules.huJiaoZhuanYi) tags.push('呼叫转移');
  return tags;
}
