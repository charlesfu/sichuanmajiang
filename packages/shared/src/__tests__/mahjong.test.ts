import { describe, expect, it } from 'vitest';
import {
  HONG_ZHONG,
  REGION_PRESETS,
  buildDeck,
  canHu,
  evaluateHu,
  getDiscardTingMap,
  getTingOptions,
} from '../index';

describe('Sichuan Mahjong Core Engine (@scmj/shared)', () => {
  it('builds accurate deck sizes for 108, 112 (HongZhong), and 72 (3-player two-suit)', () => {
    expect(buildDeck({ twoSuitOnly: false, useHongZhong: false })).toHaveLength(108);
    expect(buildDeck({ twoSuitOnly: false, useHongZhong: true })).toHaveLength(112);
    expect(buildDeck({ twoSuitOnly: true, useHongZhong: false })).toHaveLength(72);
  });

  it('enforces DingQue (定缺) veto strictly', () => {
    const rules = REGION_PRESETS.chengdu_xuezhan.defaultRules;
    // 123万 456筒 789条 111条 22万 (含万、筒、条三门)
    const hand = [11, 12, 13, 24, 25, 26, 37, 38, 39, 31, 31, 31, 12, 12];
    expect(canHu(hand, [], rules, 'wan')).toBe(false);

    // 去掉万字，换成筒条两门且定缺万字 -> 可胡
    const validHand = [21, 22, 23, 24, 25, 26, 37, 38, 39, 31, 31, 31, 28, 28];
    expect(canHu(validHand, [], rules, 'wan')).toBe(true);
  });

  it('calculates Chengdu Xuezhan QingYiSe + Zimo JiaDi (清一色自摸加底 = 5分)', () => {
    const rules = {
      ...REGION_PRESETS.chengdu_xuezhan.defaultRules,
      menQingZhongZhang: false,
    };
    // 已碰 111筒，手牌 234筒 567筒 888筒 + 单吊9筒，自摸 9筒 -> 清一色(2番=4倍) + 自摸加底(+1) = 5分
    const melds = [{ type: 'peng' as const, tile: 21 }];
    const closed10 = [22, 23, 24, 25, 26, 27, 28, 28, 28, 29];
    const res = evaluateHu(closed10, 29, melds, rules, 'wan', { isSelfDraw: true });
    expect(res.canHu).toBe(true);
    expect(res.cappedFan).toBe(2);
    expect(res.multiplier).toBe(4);
    expect(res.zimoAddDi).toBe(1);
    expect(res.unitScore).toBe(5);
  });

  it('detects QiDui and LongQiDui (七对与龙七对)', () => {
    const rules = REGION_PRESETS.chengdu_xuezhan.defaultRules;
    // 龙七对: 四张22万(不可能是万若定缺条) -> 定缺条: 11,11,11,11, 13,13, 15,15, 22,22, 24,24, 26 + 胡26
    const hand13 = [11, 11, 11, 11, 13, 13, 15, 15, 22, 22, 24, 24, 26];
    const res = evaluateHu(hand13, 26, [], rules, 'tiao', { isSelfDraw: false });
    expect(res.canHu).toBe(true);
    expect(res.fanItems.some((f) => f.name === '龙七对')).toBe(true);
    expect(res.cappedFan).toBe(3);
    expect(res.unitScore).toBe(8);
  });

  it('detects JiangDui (将对) and JinGouDiao (金钩钓)', () => {
    const rules = REGION_PRESETS.chengdu_xuezhan.defaultRules;
    const melds = [
      { type: 'peng' as const, tile: 12 },
      { type: 'peng' as const, tile: 15 },
      { type: 'peng' as const, tile: 25 },
      { type: 'peng' as const, tile: 28 },
    ];
    // 4碰单吊 18(八万)，全部为 2/5/8 将牌 -> 将对(2番) + 金钩钓(1番) + 断幺九(1番) = 4番(16倍)
    const res = evaluateHu([18], 18, melds, rules, 'tiao', { isSelfDraw: false });
    expect(res.canHu).toBe(true);
    expect(res.fanItems.some((f) => f.name === '将对')).toBe(true);
    expect(res.fanItems.some((f) => f.name === '金钩钓')).toBe(true);
    expect(res.cappedFan).toBe(4);
    expect(res.unitScore).toBe(16);
  });

  it('solves tricky HongZhong wildcard edge cases (89万+红中 -> 789万 & 素胡加番 & 四红中)', () => {
    const rules = REGION_PRESETS.chuannan_hongzhong.defaultRules;
    // 测试 8万 + 9万 + 红中 逆向补 7万 组成 789万
    const hand13 = [11, 12, 13, 22, 23, 24, 25, 26, 27, 28, 28, 18, 19];
    const resWithLaizi = evaluateHu(hand13, HONG_ZHONG, [], rules, 'tiao', { isSelfDraw: true });
    expect(resWithLaizi.canHu).toBe(true);

    // 测试无红中“素胡”额外 +1番
    const resSuHu = evaluateHu(hand13, 17, [], rules, 'tiao', { isSelfDraw: false });
    expect(resSuHu.canHu).toBe(true);
    expect(resSuHu.fanItems.some((f) => f.name === '素胡(无红中)')).toBe(true);

    // 测试四红中自摸直接满番胡牌
    const fourHz13 = [HONG_ZHONG, HONG_ZHONG, HONG_ZHONG, 11, 14, 17, 21, 24, 27, 29, 12, 15, 19];
    const resFourHz = evaluateHu(fourHz13, HONG_ZHONG, [], rules, 'tiao', { isSelfDraw: true });
    expect(resFourHz.canHu).toBe(true);
    expect(resFourHz.fanItems.some((f) => f.name === '四红中')).toBe(true);
    expect(resFourHz.cappedFan).toBe(rules.maxFan);
  });

  it('accurately awards KaXinWu (三人两房卡心五 +1番) only when winning on middle 5', () => {
    const rules = REGION_PRESETS.sanren_liangfang.defaultRules;
    // 筒条两房: 21,22,23, 31,32,33, 37,38,39, 28,28, 24,26 -> 胡 25 (五筒夹五)
    const hand13 = [21, 22, 23, 31, 32, 33, 37, 38, 39, 28, 28, 24, 26];
    const winOn5 = evaluateHu(hand13, 25, [], rules, null, { isSelfDraw: false });
    expect(winOn5.canHu).toBe(true);
    expect(winOn5.fanItems.some((f) => f.name === '卡心五')).toBe(true);

    // 若 24,25,26 已在手，单吊 28 胡 28，则不应算卡心五
    const handWaitPair = [21, 22, 23, 31, 32, 33, 37, 38, 39, 24, 25, 26, 28];
    const winOn8 = evaluateHu(handWaitPair, 28, [], rules, null, { isSelfDraw: false });
    expect(winOn8.canHu).toBe(true);
    expect(winOn8.fanItems.some((f) => f.name === '卡心五')).toBe(false);
  });

  it('computes Ting options and discard-to-Ting hints accurately', () => {
    const rules = REGION_PRESETS.chengdu_xuezhan.defaultRules;
    // 13张听牌 + 1张定缺废牌 35(五条): 11,12,13, 14,15,16, 22,23,24, 27,28, 19,19, 35
    // 打出 35 后，27,28 听 26(六筒) 和 29(九筒)
    const hand14 = [11, 12, 13, 14, 15, 16, 22, 23, 24, 27, 28, 19, 19, 35];
    const map = getDiscardTingMap(hand14, [], rules, 'tiao');
    expect(map.has(35)).toBe(true);
    const opts = map.get(35)!;
    expect(opts.map((o) => o.tile).sort()).toEqual([26, 29]);

    const directTing = getTingOptions(hand14.slice(0, 13), [], rules, 'tiao');
    expect(directTing.map((o) => o.tile).sort()).toEqual([26, 29]);
  });
});
