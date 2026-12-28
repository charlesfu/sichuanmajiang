export type TableSkinId = 'jade' | 'sapphire' | 'cinnabar';
export type UIStyleId = 'guochao' | 'songyun' | 'modern';

export interface TableSkinMeta {
  id: TableSkinId;
  name: string;
  shortName: string;
  swatchColor: string;
}

export interface UIStyleMeta {
  id: UIStyleId;
  name: string;
  shortName: string;
  icon: string;
  description: string;
}

export const TABLE_SKINS: TableSkinMeta[] = [
  { id: 'jade', name: '竹韵翡翠', shortName: '翡翠', swatchColor: '#157353' },
  { id: 'sapphire', name: '景泰霁蓝', shortName: '霁蓝', swatchColor: '#165575' },
  { id: 'cinnabar', name: '紫檀丹砂', shortName: '丹砂', swatchColor: '#692219' },
];

export const UI_STYLES: UIStyleMeta[] = [
  {
    id: 'guochao',
    name: '国潮茶馆',
    shortName: '国潮茶馆',
    icon: '🏮',
    description: '红木鎏金 · 巴蜀夜茶',
  },
  {
    id: 'songyun',
    name: '宋韵竹院',
    shortName: '宋韵竹院',
    icon: '🎋',
    description: '宣纸浅竹 · 清雅亮色',
  },
  {
    id: 'modern',
    name: '现代琉璃',
    shortName: '现代琉璃',
    icon: '💎',
    description: '毛玻璃电竞 · 极简霓虹',
  },
];

export interface UIStyleTokens {
  isLight: boolean;
  headingFont: string;
  headerCls: string;
  brandTitleCls: string;
  brandSubCls: string;
  brandSealCls: string;
  panelCls: string;
  panelTitleCls: string;
  panelSubCls: string;
  tagChipCls: string;
  inputCls: string;
  primaryBtnCls: string;
  joinBtnCls: string;
  tableRimCls: string;
  compassCls: string;
  compassLedActive: string;
  compassLedIdle: string;
  seatBadgeIdle: string;
  seatBadgeActive: string;
  seatNameCls: string;
}

export const STYLE_TOKENS: Record<UIStyleId, UIStyleTokens> = {
  guochao: {
    isLight: false,
    headingFont: 'font-calligraphy',
    headerCls:
      'bg-gradient-to-r from-[#1c0d07]/95 via-stone-950/95 to-[#1c0d07]/95 border-b border-amber-500/35 text-stone-100',
    brandTitleCls:
      'font-calligraphy bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent',
    brandSubCls: 'text-stone-400',
    brandSealCls:
      'bg-gradient-to-br from-red-600 to-red-800 border-2 border-amber-200/80 text-amber-50 shadow-[0_0_18px_rgba(220,38,38,0.45)]',
    panelCls: 'guochao-card text-stone-100',
    panelTitleCls: 'font-calligraphy text-amber-200',
    panelSubCls: 'text-stone-400',
    tagChipCls: 'bg-stone-900 text-amber-200/90 border border-amber-500/25',
    inputCls:
      'bg-stone-950 border-stone-800 text-amber-100 placeholder-stone-500 focus:border-amber-400',
    primaryBtnCls: 'guochao-gold-btn',
    joinBtnCls:
      'bg-gradient-to-b from-emerald-500 via-emerald-600 to-emerald-800 text-white border border-emerald-300/60 shadow-[0_4px_0_#064e3b,0_8px_20px_rgba(16,185,129,0.3)] hover:brightness-110',
    tableRimCls: 'mahogany-table-rim',
    compassCls:
      'bg-gradient-to-br from-stone-900 via-stone-950 to-black border-2 border-amber-500/50 text-stone-100 shadow-[0_14px_34px_rgba(0,0,0,0.8),inset_0_1px_2px_rgba(255,255,255,0.2)]',
    compassLedActive: 'bg-amber-400 shadow-[0_0_14px_#fbbf24] animate-pulse',
    compassLedIdle: 'bg-stone-800/85',
    seatBadgeIdle: 'bg-stone-950/85 border border-amber-500/30 text-stone-100 shadow-lg',
    seatBadgeActive:
      'bg-gradient-to-r from-stone-950/95 to-amber-950/90 border-2 border-amber-400 text-stone-100 shadow-[0_0_20px_rgba(251,191,36,0.45)]',
    seatNameCls: 'text-amber-50',
  },
  songyun: {
    isLight: true,
    headingFont: 'font-calligraphy',
    headerCls:
      'bg-[#f5efe2]/95 backdrop-blur-md border-b border-[#cbb692] text-stone-800 shadow-sm',
    brandTitleCls: 'font-calligraphy text-[#115e59]',
    brandSubCls: 'text-stone-600',
    brandSealCls:
      'bg-gradient-to-br from-[#b91c1c] to-[#991b1b] border-2 border-[#fde68a] text-amber-50 shadow-md',
    panelCls: 'songyun-card text-stone-800',
    panelTitleCls: 'font-calligraphy text-[#134e4a]',
    panelSubCls: 'text-stone-600',
    tagChipCls: 'bg-[#e9e0ce] text-[#134e4a] border border-[#c8b696] font-semibold',
    inputCls:
      'bg-[#fffdf8] border-[#cbb896] text-stone-800 placeholder-stone-400 focus:border-[#0d9488]',
    primaryBtnCls: 'songyun-jade-btn',
    joinBtnCls:
      'bg-gradient-to-b from-[#c2410c] to-[#9a3412] text-amber-50 border border-amber-200/60 shadow-[0_4px_0_#7c2d12,0_8px_18px_rgba(194,65,12,0.28)] hover:brightness-105',
    tableRimCls: 'bamboo-table-rim',
    compassCls:
      'bg-gradient-to-br from-[#fbf8f1] via-[#f2eadb] to-[#e4d7be] border-2 border-[#b5945b] text-stone-800 shadow-[0_12px_28px_rgba(0,0,0,0.38),inset_0_1px_2px_rgba(255,255,255,0.9)]',
    compassLedActive: 'bg-[#0d9488] shadow-[0_0_12px_#14b8a6] animate-pulse',
    compassLedIdle: 'bg-[#d5c7ad]',
    seatBadgeIdle: 'bg-[#faf6ec]/92 border border-[#c8b594] text-stone-800 shadow-md',
    seatBadgeActive:
      'bg-[#fffdf7] border-2 border-[#0d9488] text-stone-900 shadow-[0_0_18px_rgba(20,184,166,0.45)]',
    seatNameCls: 'text-stone-900',
  },
  modern: {
    isLight: false,
    headingFont: 'font-sans',
    headerCls:
      'bg-slate-950/85 backdrop-blur-xl border-b border-cyan-400/25 text-slate-100',
    brandTitleCls:
      'font-sans tracking-tight bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-300 bg-clip-text text-transparent',
    brandSubCls: 'text-slate-400',
    brandSealCls:
      'bg-gradient-to-br from-cyan-500 to-indigo-600 border border-cyan-200/70 text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]',
    panelCls: 'modern-glass-card text-slate-100',
    panelTitleCls: 'font-sans text-cyan-200 tracking-tight',
    panelSubCls: 'text-slate-400',
    tagChipCls: 'bg-slate-900/90 text-cyan-200 border border-cyan-500/25',
    inputCls:
      'bg-slate-950/90 border-slate-700 text-cyan-100 placeholder-slate-500 focus:border-cyan-400',
    primaryBtnCls: 'modern-cyber-btn',
    joinBtnCls:
      'bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 font-black border border-emerald-200/70 shadow-[0_4px_0_#0f766e,0_8px_20px_rgba(20,184,166,0.35)] hover:brightness-105',
    tableRimCls: 'modern-table-rim',
    compassCls:
      'bg-slate-950/88 backdrop-blur-xl border-2 border-cyan-400/45 text-slate-100 shadow-[0_14px_34px_rgba(0,0,0,0.7),0_0_24px_rgba(34,211,238,0.12)]',
    compassLedActive: 'bg-cyan-400 shadow-[0_0_15px_#22d3ee] animate-pulse',
    compassLedIdle: 'bg-slate-800',
    seatBadgeIdle:
      'bg-slate-900/85 backdrop-blur-lg border border-cyan-400/25 text-slate-100 shadow-lg',
    seatBadgeActive:
      'bg-slate-900/95 border-2 border-cyan-400 text-white shadow-[0_0_22px_rgba(34,211,238,0.5)]',
    seatNameCls: 'text-white',
  },
};

const SKIN_STORAGE_KEY = 'scmj_table_skin';
const STYLE_STORAGE_KEY = 'scmj_ui_style';
const AVATAR_STORAGE_KEY = 'scmj_avatar_idx';

export function getSavedTableSkin(): TableSkinId {
  const raw = localStorage.getItem(SKIN_STORAGE_KEY);
  if (raw === 'jade' || raw === 'sapphire' || raw === 'cinnabar') {
    return raw;
  }
  return 'jade';
}

export function saveTableSkin(skin: TableSkinId): void {
  localStorage.setItem(SKIN_STORAGE_KEY, skin);
}

export function getSavedUIStyle(): UIStyleId {
  const raw = localStorage.getItem(STYLE_STORAGE_KEY);
  if (raw === 'guochao' || raw === 'songyun' || raw === 'modern') {
    return raw;
  }
  return 'guochao';
}

export function saveUIStyle(style: UIStyleId): void {
  localStorage.setItem(STYLE_STORAGE_KEY, style);
}

export function getSavedAvatarIndex(): number {
  const raw = Number(localStorage.getItem(AVATAR_STORAGE_KEY));
  if (!Number.isNaN(raw) && raw >= 0 && raw < 5) {
    return raw;
  }
  return 0;
}

export function saveAvatarIndex(idx: number): void {
  localStorage.setItem(AVATAR_STORAGE_KEY, String(idx));
}
