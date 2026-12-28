import {
  ALL_SUIT_TILES,
  TWO_SUIT_TILES,
  HONG_ZHONG,
  TileCode,
  TileSuit,
  getTileRank,
  getTileSuit,
  isJiangTile,
  isTerminalTile,
} from './tiles';
import { RuleConfig } from './presets';

export type MeldType = 'peng' | 'ming_gang' | 'ba_gang' | 'an_gang';

export interface ExposedMeld {
  type: MeldType;
  tile: TileCode;
  fromSeat?: number;
}

export interface ConcreteMeld {
  type: 'kezi' | 'shunzi';
  tile: TileCode; // kezi: 刻子牌; shunzi: 顺子起始牌(如 14 代表 四五六万)
}

export type HuDecomposition =
  | {
      kind: 'four_hongzhong';
    }
  | {
      kind: 'qidui';
      genCount: number;
      pureSuit: TileSuit | null;
      allMiddle: boolean;
      allJiang: boolean;
      allTerminal: boolean;
      usedWildcards: number;
    }
  | {
      kind: 'standard';
      pairTile: TileCode;
      closedMelds: ConcreteMeld[];
      usedWildcards: number;
    };

const CODE_TO_INDEX = new Map<TileCode, number>();
ALL_SUIT_TILES.forEach((code, idx) => CODE_TO_INDEX.set(code, idx));

/**
 * 检查手牌+副露是否包含定缺门花色
 */
export function hasDingQueTile(
  closedHand: TileCode[],
  melds: ExposedMeld[],
  dingQue: TileSuit | null | undefined
): boolean {
  if (!dingQue) return false;
  for (const t of closedHand) {
    if (getTileSuit(t) === dingQue) return true;
  }
  for (const m of melds) {
    if (getTileSuit(m.tile) === dingQue) return true;
  }
  return false;
}

/**
 * 枚举某副 3k+2 张暗手牌的所有合法胡牌拆解（支持 0~4 张红中癞子）
 */
export function findAllDecompositions(
  closedHand: TileCode[],
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null | undefined,
  isSelfDraw = false
): HuDecomposition[] {
  if (closedHand.length % 3 !== 2) return [];
  if (rules.mustDingQue && hasDingQueTile(closedHand, melds, dingQue)) {
    return [];
  }

  const candidateSuits = rules.twoSuitOnly ? TWO_SUIT_TILES : ALL_SUIT_TILES;
  const allowedTiles = dingQue
    ? candidateSuits.filter((c) => getTileSuit(c) !== dingQue)
    : candidateSuits;

  const counts = new Int8Array(27);
  let wildcards = 0;

  for (const t of closedHand) {
    if (rules.useHongZhong && t === HONG_ZHONG) {
      wildcards++;
    } else {
      const idx = CODE_TO_INDEX.get(t);
      if (idx === undefined) return [];
      if (rules.twoSuitOnly && getTileSuit(t) === 'wan') return [];
      counts[idx]++;
    }
  }

  const results: HuDecomposition[] = [];

  // 1. 四红中起手/自摸直接胡牌
  if (rules.useHongZhong && wildcards === 4 && isSelfDraw) {
    results.push({ kind: 'four_hongzhong' });
  }

  // 2. 七对判定 (无副露且手牌14张)
  if (melds.length === 0 && closedHand.length === 14) {
    let oddCount = 0;
    let naturalFours = 0;
    let threes = 0;
    const presentSuits = new Set<TileSuit>();
    let allMiddle = true;
    let allJiang = true;
    let allTerminal = true;

    for (let i = 0; i < 27; i++) {
      const c = counts[i];
      if (c > 0) {
        const code = ALL_SUIT_TILES[i];
        presentSuits.add(getTileSuit(code) as TileSuit);
        const r = getTileRank(code);
        if (r === 1 || r === 9) allMiddle = false;
        if (!isJiangTile(code)) allJiang = false;
        if (!isTerminalTile(code)) allTerminal = false;

        if (c % 2 === 1) oddCount++;
        if (c === 4) naturalFours++;
        if (c === 3) threes++;
      }
    }

    if (oddCount <= wildcards) {
      const remPairs = Math.floor((wildcards - oddCount) / 2);
      const genCount = Math.min(3, naturalFours + threes + remPairs);
      let pureSuit: TileSuit | null = null;
      if (presentSuits.size === 1) {
        pureSuit = [...presentSuits][0];
      } else if (presentSuits.size === 0 && allowedTiles.length > 0) {
        pureSuit = getTileSuit(allowedTiles[0]) as TileSuit;
      }

      results.push({
        kind: 'qidui',
        genCount,
        pureSuit,
        allMiddle,
        allJiang,
        allTerminal,
        usedWildcards: wildcards,
      });
    }
  }

  // 3. 标准胡牌 (k组面子 + 1对将)
  const path: ConcreteMeld[] = [];

  // 当所有实体牌已消完、仅剩3张红中自由组1个面子时，挑选最具番型潜力的代表刻子/顺子
  const getFreeWildcardMeldCandidates = (pairTile: TileCode): ConcreteMeld[] => {
    const cands: ConcreteMeld[] = [];
    const seen = new Set<string>();
    const addCand = (type: 'kezi' | 'shunzi', tile: TileCode) => {
      if (dingQue && getTileSuit(tile) === dingQue) return;
      if (rules.twoSuitOnly && getTileSuit(tile) === 'wan') return;
      const key = `${type}:${tile}`;
      if (!seen.has(key)) {
        seen.add(key);
        cands.push({ type, tile });
      }
    };

    const pSuit = getTileSuit(pairTile) as TileSuit;
    const suitBase = pSuit === 'wan' ? 10 : pSuit === 'tong' ? 20 : 30;
    addCand('kezi', pairTile); // 凑根 + 同色
    addCand('kezi', suitBase + 5); // 将对 + 中张 + 同色
    addCand('kezi', suitBase + 1); // 幺九 + 同色
    if (rules.kaXinWu) {
      addCand('shunzi', suitBase + 4); // 4-5-6 卡心五潜力
    }
    for (const m of melds) {
      addCand('kezi', m.tile);
    }
    return cands;
  };

  const solveMelds = (remWild: number, pairTile: TileCode) => {
    // 找第一个非零实体牌下标
    let firstIdx = -1;
    for (let i = 0; i < 27; i++) {
      if (counts[i] > 0) {
        firstIdx = i;
        break;
      }
    }

    if (firstIdx === -1) {
      if (remWild === 0) {
        results.push({
          kind: 'standard',
          pairTile,
          closedMelds: [...path],
          usedWildcards: wildcards,
        });
      } else if (remWild === 3) {
        const cands = getFreeWildcardMeldCandidates(pairTile);
        for (const cand of cands) {
          results.push({
            kind: 'standard',
            pairTile,
            closedMelds: [...path, cand],
            usedWildcards: wildcards,
          });
        }
      }
      return;
    }

    const code = ALL_SUIT_TILES[firstIdx];
    const rank = code % 10;
    const c0 = counts[firstIdx];

    // 分支 1: 组成刻子 (code, code, code)
    const takeKezi = Math.min(3, c0);
    const needWildKezi = 3 - takeKezi;
    if (needWildKezi <= remWild) {
      counts[firstIdx] -= takeKezi;
      path.push({ type: 'kezi', tile: code });
      solveMelds(remWild - needWildKezi, pairTile);
      path.pop();
      counts[firstIdx] += takeKezi;
    }

    // 分支 2: 组成顺子 (rank, rank+1, rank+2)
    if (rank <= 7) {
      const c1 = counts[firstIdx + 1] > 0 ? 1 : 0;
      const c2 = counts[firstIdx + 2] > 0 ? 1 : 0;
      const needWild = (1 - c1) + (1 - c2);
      if (needWild <= remWild) {
        counts[firstIdx]--;
        counts[firstIdx + 1] -= c1;
        counts[firstIdx + 2] -= c2;
        path.push({ type: 'shunzi', tile: code });
        solveMelds(remWild - needWild, pairTile);
        path.pop();
        counts[firstIdx]++;
        counts[firstIdx + 1] += c1;
        counts[firstIdx + 2] += c2;
      }
    }

    // 分支 3: 组成顺子 (rank-1, rank, rank+1)，此时 counts[firstIdx-1] 必为 0，消耗1张癞子补 rank-1
    if (rank >= 2 && rank <= 8 && remWild >= 1) {
      const cNext = counts[firstIdx + 1] > 0 ? 1 : 0;
      const needWild = 1 + (1 - cNext);
      if (needWild <= remWild) {
        counts[firstIdx]--;
        counts[firstIdx + 1] -= cNext;
        path.push({ type: 'shunzi', tile: code - 1 });
        solveMelds(remWild - needWild, pairTile);
        path.pop();
        counts[firstIdx]++;
        counts[firstIdx + 1] += cNext;
      }
    }

    // 分支 4: 组成顺子 (rank-2, rank-1, rank)，此时前两张必为 0，消耗2张癞子
    if (rank >= 3 && remWild >= 2) {
      counts[firstIdx]--;
      path.push({ type: 'shunzi', tile: code - 2 });
      solveMelds(remWild - 2, pairTile);
      path.pop();
      counts[firstIdx]++;
    }
  };

  for (const pairCode of allowedTiles) {
    const pIdx = CODE_TO_INDEX.get(pairCode)!;
    const have = counts[pIdx];
    // 剪枝：若该牌在手牌中0张，只有当至少有2张癞子且具备特殊高番代表性时才尝试做空将，
    // 但遍历18~27种牌本身极快，直接允许 needPairWild <= wildcards 即可完整覆盖清一色/将对/带幺九！
    const takePair = Math.min(2, have);
    const needPairWild = 2 - takePair;
    if (needPairWild <= wildcards) {
      counts[pIdx] -= takePair;
      solveMelds(wildcards - needPairWild, pairCode);
      counts[pIdx] += takePair;
    }
  }

  return results;
}

/**
 * 快速判断是否可胡
 */
export function canHu(
  closedHand: TileCode[],
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null | undefined,
  isSelfDraw = false
): boolean {
  return findAllDecompositions(closedHand, melds, rules, dingQue, isSelfDraw).length > 0;
}
