import { RuleConfig } from './presets';
import { TileCode, TileSuit } from './tiles';
import { ExposedMeld } from './huSolver';
import { FanItem } from './fanCalculator';

export type GamePhase =
  | 'waiting'
  | 'swapping'
  | 'dingque'
  | 'playing'
  | 'round_settle'
  | 'match_summary';

export type SwapDirection = 'clockwise' | 'counterclockwise' | 'across';

export type ActionChoice = 'hu' | 'gang' | 'peng' | 'pass';

export interface GangOption {
  tile: TileCode;
  gangType: 'ming_gang' | 'ba_gang' | 'an_gang';
}

export interface AvailableActions {
  canHu: boolean;
  canPeng: boolean;
  canGang: boolean;
  gangOptions: GangOption[];
  targetTile?: TileCode;
}

export interface WinRecord {
  winOrder: number; // 第几个胡牌 (1, 2, 3...)
  tile: TileCode;
  isSelfDraw: boolean;
  fromSeat: number | null; // 点炮者座位
  cappedFan: number;
  multiplier: number;
  scoreWon: number; // 该次胡牌实际总进账
  fanItems: FanItem[];
}

export interface ClientSeatView {
  seatIndex: number;
  nickname: string;
  isBot: boolean;
  isOnline: boolean;
  isTrustee: boolean;
  isReady: boolean;
  isHost: boolean;
  totalScore: number;
  roundDelta: number;
  handCount: number;
  /** 仅自己座位（或小局结算摊牌阶段、或血流锁定公开阶段）可见具体手牌 */
  handTiles: TileCode[] | null;
  /** 刚摸到的那张牌（用于在UI上与手牌留出半指间距） */
  drawnTile: TileCode | null;
  melds: ExposedMeld[];
  discards: TileCode[];
  dingQue: TileSuit | null;
  hasSwapped: boolean;
  hasPickedDingQue: boolean;
  hasHu: boolean;
  isLockedHand: boolean; // 血战胡牌锁定 或 血流胡牌立牌锁定
  wins: WinRecord[];
}

export interface ScoreLedgerItem {
  seatIndex: number;
  reason: string; // 如 "自摸 (清一色·根×1)", "刮风(巴杠)", "下雨(暗杠)", "查花猪赔付", "查大叫", "未听退税"
  delta: number;
  relatedSeats: number[];
}

export interface RoundSettlement {
  roundNumber: number;
  isLiuJu: boolean;
  seats: Array<{
    seatIndex: number;
    nickname: string;
    handTiles: TileCode[];
    melds: ExposedMeld[];
    wins: WinRecord[];
    gangDelta: number;
    huDelta: number;
    chaJiaoDelta: number;
    roundDelta: number;
    totalScoreAfter: number;
    isHuaZhu: boolean;
    isTing: boolean;
  }>;
  ledger: ScoreLedgerItem[];
}

export interface MatchSummaryStats {
  totalRoundsPlayed: number;
  finishedAt: number;
  standings: Array<{
    seatIndex: number;
    nickname: string;
    isBot: boolean;
    totalScore: number;
    winCount: number;
    zimoCount: number;
    dianPaoCount: number;
    gangCount: number;
    maxFanWon: number;
    titles: string[]; // "雀神大赢家" | "自摸王" | "最佳炮手" | "刮风下雨王"
  }>;
}

export interface LastDiscardInfo {
  seatIndex: number;
  tile: TileCode;
}

export interface SwapSummaryInfo {
  direction: SwapDirection;
  sentTiles?: TileCode[];
  receivedTiles?: TileCode[];
}

export interface ClientRoomState {
  roomId: string;
  hasPassword: boolean;
  rules: RuleConfig;
  phase: GamePhase;
  roundNumber: number;
  dealerSeat: number;
  currentTurnSeat: number;
  remainingWallCount: number;
  mySeatIndex: number;
  seats: ClientSeatView[];
  lastDiscard: LastDiscardInfo | null;
  availableActions: AvailableActions | null;
  turnDeadlineMs: number | null;
  swapInfo: SwapSummaryInfo | null;
  roundSettlement: RoundSettlement | null;
  matchSummary: MatchSummaryStats | null;
}

export interface GameEffectPayload {
  type:
    | 'peng'
    | 'guafeng'
    | 'xiayu'
    | 'hu'
    | 'zimo'
    | 'yipaoduoxiang'
    | 'swap_done'
    | 'liuju';
  seatIndex: number;
  seats?: number[];
  tile?: TileCode;
  label?: string;
}

export interface ChatMessagePayload {
  id: string;
  seatIndex: number;
  nickname: string;
  presetId?: string;
  text?: string;
  emoji?: string;
  timestamp: number;
}

export interface QuickChatPreset {
  id: string;
  text: string;
  voiceText: string;
}

export const SICHUAN_QUICK_CHATS: QuickChatPreset[] = [
  { id: 'hurry', text: '搞快点撒，花儿都谢了！', voiceText: '搞快点撒，花儿都谢了' },
  { id: 'thinking', text: '莫催莫催，正在憋清一色！', voiceText: '莫催莫催，正在做清一色' },
  { id: 'lucky', text: '手气硬是巴适得板哦！', voiceText: '手气硬是巴适得板哦' },
  { id: 'huazhu', text: '完了完了，怕是要遭查花猪咯…', voiceText: '完了完了，怕是要遭查花猪咯' },
  { id: 'xiayu', text: '又刮风又下雨，收钱收到手软！', voiceText: '又刮风又下雨，安逸得很' },
  { id: 'letme', text: '给个机会撒，点个小炮嘛！', voiceText: '给个机会撒，点个炮嘛' },
  { id: 'gg', text: '承让承让，再来一盘！', voiceText: '承让承让，再来一盘' },
  { id: 'ouch', text: '哎呀，打错牌了，悔得肠子青！', voiceText: '哎呀，打错牌了' },
];

export const INTERACTIVE_EMOJIS = ['🀄', '🔥', '🌧️', '🌪️', '🍵', '🐼', '🌶️', '💰'];
