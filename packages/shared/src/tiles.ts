export type TileSuit = 'wan' | 'tong' | 'tiao';
export type ExtendedSuit = TileSuit | 'zi';

/**
 * 牌面编码:
 * 11..19: 一万..九万
 * 21..29: 一筒..九筒
 * 31..39: 一条..九条
 * 45: 红中 (万能听用/癞子)
 */
export type TileCode = number;

export const HONG_ZHONG: TileCode = 45;

export const WAN_TILES: TileCode[] = [11, 12, 13, 14, 15, 16, 17, 18, 19];
export const TONG_TILES: TileCode[] = [21, 22, 23, 24, 25, 26, 27, 28, 29];
export const TIAO_TILES: TileCode[] = [31, 32, 33, 34, 35, 36, 37, 38, 39];

export const ALL_SUIT_TILES: TileCode[] = [...WAN_TILES, ...TONG_TILES, ...TIAO_TILES];
export const TWO_SUIT_TILES: TileCode[] = [...TONG_TILES, ...TIAO_TILES];

const CN_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SUIT_LABELS: Record<TileSuit, string> = {
  wan: '万',
  tong: '筒',
  tiao: '条',
};

export function getSuitLabel(suit: TileSuit): string {
  return SUIT_LABELS[suit];
}

export function getTileSuit(tile: TileCode): ExtendedSuit {
  if (tile === HONG_ZHONG) return 'zi';
  const s = Math.floor(tile / 10);
  if (s === 1) return 'wan';
  if (s === 2) return 'tong';
  if (s === 3) return 'tiao';
  return 'zi';
}

export function isSuitTile(tile: TileCode): boolean {
  return (
    (tile >= 11 && tile <= 19) ||
    (tile >= 21 && tile <= 29) ||
    (tile >= 31 && tile <= 39)
  );
}

export function getTileRank(tile: TileCode): number {
  return tile % 10;
}

export function isTerminalTile(tile: TileCode): boolean {
  if (!isSuitTile(tile)) return false;
  const r = tile % 10;
  return r === 1 || r === 9;
}

export function isJiangTile(tile: TileCode): boolean {
  if (!isSuitTile(tile)) return false;
  const r = tile % 10;
  return r === 2 || r === 5 || r === 8;
}

export function getTileName(tile: TileCode): string {
  if (tile === HONG_ZHONG) return '红中';
  const suit = getTileSuit(tile);
  if (suit === 'zi') return '未知';
  const rank = getTileRank(tile);
  return `${CN_NUMS[rank]}${SUIT_LABELS[suit]}`;
}

export function buildDeck(options: { twoSuitOnly: boolean; useHongZhong: boolean }): TileCode[] {
  const base = options.twoSuitOnly ? TWO_SUIT_TILES : ALL_SUIT_TILES;
  const deck: TileCode[] = [];
  for (const code of base) {
    deck.push(code, code, code, code);
  }
  if (options.useHongZhong) {
    deck.push(HONG_ZHONG, HONG_ZHONG, HONG_ZHONG, HONG_ZHONG);
  }
  return deck;
}

export function shuffleDeck(deck: TileCode[]): TileCode[] {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 理牌排序：
 * 1. 红中癞子置最左
 * 2. 常规花色按 万 -> 筒 -> 条 升序
 * 3. 定缺花色置最右（方便优先打出）
 */
export function sortHand(
  hand: TileCode[],
  dingQue?: TileSuit | null,
  useHongZhong = false
): TileCode[] {
  return [...hand].sort((a, b) => {
    const aLaizi = useHongZhong && a === HONG_ZHONG ? 0 : 1;
    const bLaizi = useHongZhong && b === HONG_ZHONG ? 0 : 1;
    if (aLaizi !== bLaizi) return aLaizi - bLaizi;

    const aQue = dingQue && getTileSuit(a) === dingQue ? 1 : 0;
    const bQue = dingQue && getTileSuit(b) === dingQue ? 1 : 0;
    if (aQue !== bQue) return aQue - bQue;

    return a - b;
  });
}

export function countTiles(tiles: TileCode[]): Map<TileCode, number> {
  const map = new Map<TileCode, number>();
  for (const t of tiles) {
    map.set(t, (map.get(t) || 0) + 1);
  }
  return map;
}
