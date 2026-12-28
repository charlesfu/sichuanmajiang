import {
  HONG_ZHONG,
  RuleConfig,
  SwapThreeMode,
  TileCode,
  TileSuit,
  ExposedMeld,
  AvailableActions,
  ActionChoice,
  getDiscardTingMap,
  getTileRank,
  getTileSuit,
  isSuitTile,
} from '@scmj/shared';

function scoreSingleTileSynergy(tile: TileCode, counts: Map<TileCode, number>): number {
  if (tile === HONG_ZHONG) return 1000;
  let score = 0;
  const c = counts.get(tile) || 0;
  if (c >= 3) score += 24;
  else if (c === 2) score += 12;

  const rank = getTileRank(tile);
  if (rank >= 3 && rank <= 7) score += 2; // 中张靠张能力更强
  else if (rank === 2 || rank === 8) score += 1;

  if (rank > 1 && (counts.get(tile - 1) || 0) > 0) score += 5;
  if (rank < 9 && (counts.get(tile + 1) || 0) > 0) score += 5;
  if (rank > 2 && (counts.get(tile - 2) || 0) > 0) score += 2;
  if (rank < 8 && (counts.get(tile + 2) || 0) > 0) score += 2;

  return score;
}

/**
 * AI / 超时托管：自动挑选换三张的 3 张牌
 */
export function pickBotSwapThree(
  hand: TileCode[],
  mode: SwapThreeMode,
  useHongZhong: boolean
): [TileCode, TileCode, TileCode] {
  const candidates = hand.filter((t) => !(useHongZhong && t === HONG_ZHONG));
  const counts = new Map<TileCode, number>();
  for (const t of candidates) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }

  if (mode === 'same_suit') {
    const bySuit: Record<TileSuit, TileCode[]> = { wan: [], tong: [], tiao: [] };
    for (const t of candidates) {
      const s = getTileSuit(t);
      if (s === 'wan' || s === 'tong' || s === 'tiao') {
        bySuit[s].push(t);
      }
    }

    const validSuits = (['wan', 'tong', 'tiao'] as TileSuit[]).filter(
      (s) => bySuit[s].length >= 3
    );

    validSuits.sort((a, b) => {
      if (bySuit[a].length !== bySuit[b].length) {
        return bySuit[a].length - bySuit[b].length;
      }
      const sumA = bySuit[a].reduce((acc, t) => acc + scoreSingleTileSynergy(t, counts), 0);
      const sumB = bySuit[b].reduce((acc, t) => acc + scoreSingleTileSynergy(t, counts), 0);
      return sumA - sumB;
    });

    const targetSuit = validSuits[0];
    if (targetSuit) {
      const sorted = [...bySuit[targetSuit]].sort(
        (a, b) => scoreSingleTileSynergy(a, counts) - scoreSingleTileSynergy(b, counts)
      );
      return [sorted[0], sorted[1], sorted[2]];
    }
  }

  // 任意花色换三张 (或极端兜底)
  const sortedAll = [...candidates].sort(
    (a, b) => scoreSingleTileSynergy(a, counts) - scoreSingleTileSynergy(b, counts)
  );
  const picked = sortedAll.slice(0, 3);
  while (picked.length < 3 && hand.length >= 3) {
    picked.push(hand[picked.length]);
  }
  return [picked[0], picked[1], picked[2]];
}

/**
 * AI / 超时托管：自动挑选定缺花色（选张数最少、成搭最弱的一门）
 */
export function pickBotDingQue(hand: TileCode[], rules: RuleConfig): TileSuit {
  const suits: TileSuit[] = rules.twoSuitOnly ? ['tong', 'tiao'] : ['wan', 'tong', 'tiao'];
  const counts = new Map<TileCode, number>();
  for (const t of hand) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }

  let bestSuit: TileSuit = suits[0];
  let minWeight = Infinity;

  for (const s of suits) {
    const tiles = hand.filter((t) => getTileSuit(t) === s);
    const synergy = tiles.reduce((acc, t) => acc + scoreSingleTileSynergy(t, counts), 0);
    const weight = tiles.length * 25 + synergy;
    if (weight < minWeight) {
      minWeight = weight;
      bestSuit = s;
    }
  }

  return bestSuit;
}

function evaluateRemainingHandPotential(tiles: TileCode[], useHongZhong: boolean): number {
  const counts = new Map<TileCode, number>();
  let score = 0;
  const suitCounts: Record<string, number> = { wan: 0, tong: 0, tiao: 0 };

  for (const t of tiles) {
    if (useHongZhong && t === HONG_ZHONG) {
      score += 40;
    } else {
      counts.set(t, (counts.get(t) || 0) + 1);
      const s = getTileSuit(t);
      if (s in suitCounts) suitCounts[s]++;
    }
  }

  // 清一色潜力微调加权
  const maxSameSuit = Math.max(suitCounts.wan, suitCounts.tong, suitCounts.tiao);
  if (maxSameSuit >= 9) score += (maxSameSuit - 8) * 5;

  for (const [tile, cnt] of counts.entries()) {
    if (!isSuitTile(tile)) continue;
    if (cnt >= 3) score += 22;
    else if (cnt === 2) score += 11;

    const r = getTileRank(tile);
    if (r >= 3 && r <= 7) score += cnt * 1.5;
    if (r <= 8 && (counts.get(tile + 1) || 0) > 0) score += 6;
    if (r <= 7 && (counts.get(tile + 2) || 0) > 0) score += 3;
  }

  return score;
}

/**
 * AI / 超时托管：挑选最优出牌
 */
export function pickBotDiscard(
  hand: TileCode[],
  drawnTile: TileCode | null,
  isLockedHand: boolean,
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null,
  visibleCounts?: Map<TileCode, number>
): TileCode {
  // 血流成河已胡锁定状态下，只能打出刚摸到的牌
  if (isLockedHand && drawnTile !== null && hand.includes(drawnTile)) {
    return drawnTile;
  }

  // 1. 优先清理定缺花色牌
  if (rules.mustDingQue && dingQue) {
    const queTiles = hand.filter((t) => getTileSuit(t) === dingQue);
    if (queTiles.length > 0) {
      const counts = new Map<TileCode, number>();
      queTiles.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
      queTiles.sort((a, b) => scoreSingleTileSynergy(a, counts) - scoreSingleTileSynergy(b, counts));
      return queTiles[0];
    }
  }

  // 2. 若打出某张牌可以直接上听，选择进张期望值最高的打法
  const tingMap = getDiscardTingMap(hand, melds, rules, dingQue, visibleCounts);
  if (tingMap.size > 0) {
    let bestDiscard: TileCode | null = null;
    let bestEv = -1;
    for (const [discard, opts] of tingMap.entries()) {
      const ev = opts.reduce((sum, o) => sum + Math.max(0.5, o.remaining) * o.unitScore, 0);
      if (ev > bestEv) {
        bestEv = ev;
        bestDiscard = discard;
      }
    }
    if (bestDiscard !== null) return bestDiscard;
  }

  // 3. 启发式手牌潜力估值，打出剩余潜力最高的那张非红中孤张
  const hasNonLaizi = rules.useHongZhong ? hand.some((t) => t !== HONG_ZHONG) : true;
  let bestTile = hand[hand.length - 1];
  let bestScore = -Infinity;
  const tried = new Set<TileCode>();

  for (let i = 0; i < hand.length; i++) {
    const cand = hand[i];
    if (tried.has(cand)) continue;
    tried.add(cand);
    if (rules.useHongZhong && cand === HONG_ZHONG && hasNonLaizi) continue;

    const rem = [...hand.slice(0, i), ...hand.slice(i + 1)];
    const val = evaluateRemainingHandPotential(rem, rules.useHongZhong);
    if (val > bestScore) {
      bestScore = val;
      bestTile = cand;
    }
  }

  return bestTile;
}

/**
 * AI / 超时托管：响应碰/杠/胡动作
 */
export function pickBotReaction(
  avail: AvailableActions,
  hand: TileCode[],
  rules: RuleConfig,
  dingQue: TileSuit | null
): { action: ActionChoice; gangTile?: TileCode } {
  // 有胡必胡
  if (avail.canHu) {
    return { action: 'hu' };
  }

  // 有杠且非定缺牌则积极开杠（刮风下雨收钱）
  if (avail.canGang && avail.gangOptions.length > 0) {
    const validGang = avail.gangOptions.find(
      (g) => !(rules.mustDingQue && dingQue && getTileSuit(g.tile) === dingQue)
    );
    if (validGang) {
      return { action: 'gang', gangTile: validGang.tile };
    }
  }

  // 碰牌判断：若碰牌后不会拆散四张根，且非定缺牌，则积极碰牌加速做大对子/上听
  if (avail.canPeng && avail.targetTile !== undefined) {
    const target = avail.targetTile;
    if (!(rules.mustDingQue && dingQue && getTileSuit(target) === dingQue)) {
      const cnt = hand.filter((t) => t === target).length;
      if (cnt === 2) {
        return { action: 'peng' };
      }
    }
  }

  return { action: 'pass' };
}
