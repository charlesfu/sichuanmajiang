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
import { ExposedMeld, HuDecomposition, findAllDecompositions } from './huSolver';

export interface WinContext {
  isSelfDraw: boolean;
  isGangShangHua?: boolean;
  isGangShangPao?: boolean;
  isQiangGangHu?: boolean;
  isHaiDiLaoYue?: boolean;
  isTianHu?: boolean;
  isDiHu?: boolean;
}

export interface FanItem {
  name: string;
  fan: number;
}

export interface FanResult {
  canHu: boolean;
  rawFan: number;
  cappedFan: number;
  multiplier: number;
  zimoAddDi: number;
  unitScore: number; // 单个赔付方基础应付分 (未乘人数)
  fanItems: FanItem[];
  genCount: number;
}

function getEffectiveCap(rules: RuleConfig): number {
  return rules.maxFan > 0 ? rules.maxFan : 8;
}

function evaluateSingleDecomposition(
  decomp: HuDecomposition,
  closedHand14: TileCode[],
  winningTile: TileCode,
  melds: ExposedMeld[],
  rules: RuleConfig,
  ctx: WinContext
): FanResult {
  const cap = getEffectiveCap(rules);
  const items: FanItem[] = [];
  let genCount = 0;

  // 天胡 / 地胡 直接满番
  if (rules.tianDiHu && (ctx.isTianHu || ctx.isDiHu)) {
    items.push({ name: ctx.isTianHu ? '天胡' : '地胡', fan: cap });
    return finalizeScore(items, 0, rules, ctx);
  }

  // 四红中直接满番
  if (decomp.kind === 'four_hongzhong') {
    items.push({ name: '四红中', fan: cap });
    return finalizeScore(items, 0, rules, ctx);
  }

  const exposedSuits = new Set<TileSuit>();
  for (const m of melds) {
    exposedSuits.add(getTileSuit(m.tile) as TileSuit);
  }

  if (decomp.kind === 'qidui') {
    genCount = decomp.genCount;
    if (genCount === 0) {
      items.push({ name: '七对', fan: 2 });
    } else if (genCount === 1) {
      items.push({ name: '龙七对', fan: 3 });
    } else if (genCount === 2) {
      items.push({ name: '双龙七对', fan: 4 });
    } else {
      items.push({ name: '三龙七对', fan: 5 });
    }

    if (decomp.pureSuit !== null) {
      items.push({ name: '清一色', fan: 2 });
    }
    if (rules.menQingZhongZhang && decomp.allMiddle) {
      items.push({ name: '断幺九', fan: 1 });
    }
    if (rules.yaoJiuJiangDui && decomp.allJiang) {
      items.push({ name: '将七对', fan: 1 });
    }
  } else {
    // 标准分解: pairTile + closedMelds + melds
    const virtualCounts = new Map<TileCode, number>();
    const addVirtual = (code: TileCode, cnt: number) => {
      virtualCounts.set(code, (virtualCounts.get(code) || 0) + cnt);
    };

    const allSuits = new Set<TileSuit>(exposedSuits);
    allSuits.add(getTileSuit(decomp.pairTile) as TileSuit);
    addVirtual(decomp.pairTile, 2);

    let allKezi = true;
    let allYaoJiuMeld = isTerminalTile(decomp.pairTile);
    let allJiang = isJiangTile(decomp.pairTile);
    let allMiddle = !isTerminalTile(decomp.pairTile);

    for (const cm of decomp.closedMelds) {
      allSuits.add(getTileSuit(cm.tile) as TileSuit);
      if (cm.type === 'kezi') {
        addVirtual(cm.tile, 3);
        if (!isTerminalTile(cm.tile)) allYaoJiuMeld = false;
        if (!isJiangTile(cm.tile)) allJiang = false;
        if (isTerminalTile(cm.tile)) allMiddle = false;
      } else {
        allKezi = false;
        allJiang = false;
        addVirtual(cm.tile, 1);
        addVirtual(cm.tile + 1, 1);
        addVirtual(cm.tile + 2, 1);
        const startRank = getTileRank(cm.tile);
        if (startRank !== 1 && startRank !== 7) allYaoJiuMeld = false;
        if (startRank === 1 || startRank === 7) allMiddle = false;
      }
    }

    for (const em of melds) {
      const cnt = em.type === 'peng' ? 3 : 4;
      addVirtual(em.tile, cnt);
      if (!isTerminalTile(em.tile)) allYaoJiuMeld = false;
      if (!isJiangTile(em.tile)) allJiang = false;
      if (isTerminalTile(em.tile)) allMiddle = false;
    }

    // 对对胡 / 将对
    if (allKezi) {
      if (rules.yaoJiuJiangDui && allJiang) {
        items.push({ name: '将对', fan: 2 });
      } else {
        items.push({ name: '对对胡', fan: 1 });
      }
    }

    // 带幺九 (全带幺)
    if (rules.yaoJiuJiangDui && allYaoJiuMeld) {
      items.push({ name: '带幺九', fan: 2 });
    }

    // 清一色
    if (allSuits.size === 1) {
      items.push({ name: '清一色', fan: 2 });
    }

    // 金钩钓 (4组副露单吊将)
    if (melds.length === 4 && closedHand14.length === 2) {
      items.push({ name: '金钩钓', fan: 1 });
    }

    // 门清 (无碰、无明杠、无巴杠；暗杠仍算门清)
    if (rules.menQingZhongZhang) {
      const isMenQing = melds.every((m) => m.type === 'an_gang');
      if (isMenQing) {
        items.push({ name: '门清', fan: 1 });
      }
      if (allMiddle) {
        items.push({ name: '断幺九', fan: 1 });
      }
    }

    // 卡心五 (夹5胡牌)
    if (rules.kaXinWu) {
      let hasKaXinWu = false;
      for (const cm of decomp.closedMelds) {
        if (cm.type === 'shunzi' && getTileRank(cm.tile) === 4) {
          const fiveTile = cm.tile + 1;
          if (winningTile === fiveTile) {
            hasKaXinWu = true;
            break;
          }
          if (rules.useHongZhong && winningTile === HONG_ZHONG) {
            // 若赢牌是红中，且实体五的张数小于虚拟拆解中需要的五的张数，说明红中充当了这张夹五
            const physicalFive = closedHand14.filter((t) => t === fiveTile).length;
            const virtualFiveInClosed = countClosedVirtual(decomp, fiveTile);
            if (virtualFiveInClosed > physicalFive) {
              hasKaXinWu = true;
              break;
            }
          }
        }
      }
      if (hasKaXinWu) {
        items.push({ name: '卡心五', fan: 1 });
      }
    }

    // 根统计 (每一种>=4张的牌算1根，含开杠)
    for (const [, vCnt] of virtualCounts.entries()) {
      if (vCnt >= 4) {
        genCount++;
      }
    }
    if (genCount > 0) {
      items.push({ name: `根×${genCount}`, fan: genCount });
    }
  }

  // 红中玩法下的“素胡”(无红中 +1番)
  if (rules.useHongZhong && rules.suHuBonus) {
    const hasHongZhong = closedHand14.some((t) => t === HONG_ZHONG);
    if (!hasHongZhong) {
      items.push({ name: '素胡(无红中)', fan: 1 });
    }
  }

  // 行动附加番
  if (ctx.isSelfDraw && rules.zimoBonus === 'add_fan') {
    items.push({ name: '自摸', fan: 1 });
  }
  if (ctx.isGangShangHua) {
    items.push({ name: '杠上开花', fan: 1 });
  }
  if (ctx.isGangShangPao) {
    items.push({ name: '杠上炮', fan: 1 });
  }
  if (ctx.isQiangGangHu) {
    items.push({ name: '抢杠胡', fan: 1 });
  }
  if (ctx.isHaiDiLaoYue) {
    items.push({ name: ctx.isSelfDraw ? '海底捞月' : '海底炮', fan: 1 });
  }

  if (items.length === 0) {
    items.push({ name: '平胡', fan: 0 });
  }

  return finalizeScore(items, genCount, rules, ctx);
}

function countClosedVirtual(
  decomp: Extract<HuDecomposition, { kind: 'standard' }>,
  target: TileCode
): number {
  let c = decomp.pairTile === target ? 2 : 0;
  for (const m of decomp.closedMelds) {
    if (m.type === 'kezi' && m.tile === target) c += 3;
    if (m.type === 'shunzi' && (m.tile === target || m.tile + 1 === target || m.tile + 2 === target)) {
      c += 1;
    }
  }
  return c;
}

function finalizeScore(
  items: FanItem[],
  genCount: number,
  rules: RuleConfig,
  ctx: WinContext
): FanResult {
  const rawFan = items.reduce((sum, it) => sum + it.fan, 0);
  const cap = getEffectiveCap(rules);
  const cappedFan = Math.min(rawFan, cap);
  const multiplier = Math.pow(2, cappedFan);
  const zimoAddDi = ctx.isSelfDraw && rules.zimoBonus === 'add_di' ? 1 : 0;
  const unitScore = (multiplier + zimoAddDi) * rules.baseScore;

  return {
    canHu: true,
    rawFan,
    cappedFan,
    multiplier,
    zimoAddDi,
    unitScore,
    fanItems: items,
    genCount,
  };
}

/**
 * 计算胡牌的最大番型结果
 * @param closedHandBeforeWin 未包含所胡那张牌的 3k+1 张手牌
 * @param winningTile 所摸或所点炮的那张牌
 */
export function evaluateHu(
  closedHandBeforeWin: TileCode[],
  winningTile: TileCode,
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null | undefined,
  ctx: WinContext
): FanResult {
  const fullClosed = [...closedHandBeforeWin, winningTile];
  const decomps = findAllDecompositions(fullClosed, melds, rules, dingQue, ctx.isSelfDraw);
  if (decomps.length === 0) {
    return {
      canHu: false,
      rawFan: 0,
      cappedFan: 0,
      multiplier: 0,
      zimoAddDi: 0,
      unitScore: 0,
      fanItems: [],
      genCount: 0,
    };
  }

  let best: FanResult | null = null;
  for (const d of decomps) {
    const res = evaluateSingleDecomposition(d, fullClosed, winningTile, melds, rules, ctx);
    if (
      !best ||
      res.unitScore > best.unitScore ||
      (res.unitScore === best.unitScore && res.rawFan > best.rawFan)
    ) {
      best = res;
    }
  }
  return best!;
}

export interface TingOption {
  tile: TileCode;
  cappedFan: number;
  multiplier: number;
  unitScore: number;
  fanNames: string[];
  remaining: number;
}

/**
 * 计算 3k+1 张手牌当前可胡的所有牌（听牌列表 + 番数 + 桌面剩余张数）
 */
export function getTingOptions(
  hand13: TileCode[],
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null | undefined,
  visibleCounts?: Map<TileCode, number>
): TingOption[] {
  if (hand13.length % 3 !== 1) return [];
  const baseCandidates = rules.twoSuitOnly ? TWO_SUIT_TILES : ALL_SUIT_TILES;
  const candidates: TileCode[] = [...baseCandidates];
  if (rules.useHongZhong) {
    candidates.push(HONG_ZHONG);
  }

  const ownMap = new Map<TileCode, number>();
  for (const t of hand13) {
    ownMap.set(t, (ownMap.get(t) || 0) + 1);
  }

  const options: TingOption[] = [];
  for (const cand of candidates) {
    if (rules.mustDingQue && dingQue && getTileSuit(cand) === dingQue) continue;
    // 红中仅能自摸；普通牌按点炮基准番展示
    const isSelfDraw = cand === HONG_ZHONG;
    const evalRes = evaluateHu(hand13, cand, melds, rules, dingQue, { isSelfDraw });
    if (evalRes.canHu) {
      const usedVisible = visibleCounts ? visibleCounts.get(cand) || 0 : ownMap.get(cand) || 0;
      const remaining = Math.max(0, 4 - usedVisible);
      options.push({
        tile: cand,
        cappedFan: evalRes.cappedFan,
        multiplier: evalRes.multiplier,
        unitScore: evalRes.unitScore,
        fanNames: evalRes.fanItems.map((f) => f.name),
        remaining,
      });
    }
  }
  return options;
}

/**
 * 针对轮到自己出牌时的 3k+2 张手牌，计算打出哪张牌可进入听牌状态
 */
export function getDiscardTingMap(
  hand14: TileCode[],
  melds: ExposedMeld[],
  rules: RuleConfig,
  dingQue: TileSuit | null | undefined,
  visibleCounts?: Map<TileCode, number>
): Map<TileCode, TingOption[]> {
  const result = new Map<TileCode, TingOption[]>();
  if (hand14.length % 3 !== 2) return result;

  const hasNonLaizi = rules.useHongZhong ? hand14.some((t) => t !== HONG_ZHONG) : true;
  const tested = new Set<TileCode>();

  for (let i = 0; i < hand14.length; i++) {
    const discard = hand14[i];
    if (tested.has(discard)) continue;
    tested.add(discard);

    // 红中百搭默认不可打出（除非极端情况全手只剩红中）
    if (rules.useHongZhong && discard === HONG_ZHONG && hasNonLaizi) {
      continue;
    }

    const next13 = [...hand14.slice(0, i), ...hand14.slice(i + 1)];
    const tingOpts = getTingOptions(next13, melds, rules, dingQue, visibleCounts);
    if (tingOpts.length > 0) {
      result.set(discard, tingOpts);
    }
  }

  return result;
}
