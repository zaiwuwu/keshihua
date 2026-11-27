/**
 * 车型推荐引擎（纯函数，便于单元测试）。
 *
 * 判定口径（三项同时满足才算「装得下」）：
 *   1. 体积：订单方数 ≤ 货箱容积 × 装载系数（纸箱堆码有缝隙，默认 85%）
 *   2. 重量：订单重量 ≤ 额定载重
 *   3. 尺寸：单个纸箱任意摆放能放进货箱（最长边 ≤ 货箱最长边，依次比较）
 * 推荐 = 满足条件的最小车型；单车装不下时，给出「N 台大车 + 1 台小车」的拼车方案。
 *
 * 车型参数为行业常见值（厢式/高栏内尺寸），不同车主实际尺寸有出入，仅作参考。
 */

export const TRUCKS = [
  { id: 'minivan', name: '小面包车', icon: '🚐', length: 1.8, width: 1.3, height: 1.1, maxLoadKg: 500, note: '市区不限行，适合零散补货' },
  { id: 'van', name: '中面包车', icon: '🚐', length: 2.7, width: 1.4, height: 1.2, maxLoadKg: 1000, note: '市区不限行' },
  { id: 'small', name: '小货车（2.7米）', icon: '🛻', length: 2.7, width: 1.5, height: 1.7, maxLoadKg: 1500, note: '蓝牌，多数城市可进城' },
  { id: 't38', name: '3.8米厢式货车', icon: '🚚', length: 3.8, width: 1.9, height: 1.9, maxLoadKg: 2000, note: '蓝牌，部分城市限时进城' },
  { id: 't42', name: '4.2米厢式货车', icon: '🚚', length: 4.1, width: 2.0, height: 1.9, maxLoadKg: 3000, note: '蓝牌，城配最常用' },
  { id: 't52', name: '5.2米厢式货车', icon: '🚚', length: 5.1, width: 2.1, height: 2.2, maxLoadKg: 5000, note: '黄牌，进城需通行证' },
  { id: 't68', name: '6.8米厢式货车', icon: '🚛', length: 6.7, width: 2.35, height: 2.4, maxLoadKg: 10000, note: '黄牌，城际干线常用' },
  { id: 't76', name: '7.6米厢式货车', icon: '🚛', length: 7.5, width: 2.4, height: 2.5, maxLoadKg: 12000, note: '黄牌' },
  { id: 't96', name: '9.6米厢式货车', icon: '🚛', length: 9.5, width: 2.35, height: 2.5, maxLoadKg: 18000, note: '黄牌，长途整车' },
  { id: 't130', name: '13米厢式半挂', icon: '🚛', length: 13, width: 2.4, height: 2.6, maxLoadKg: 32000, note: '长途整车，需提前约车' },
  { id: 't175', name: '17.5米平板/高栏', icon: '🚛', length: 17.5, width: 3.0, height: 2.7, maxLoadKg: 34000, note: '超大方量，需提前约车' },
].map((t) => ({ ...t, capacity: round2(t.length * t.width * t.height) }));

export const DEFAULT_FILL_RATE = 0.85;

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const pos = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** 纸箱（cm）能否放进货箱（m）：两边各自从大到小排序后逐一比较 */
export function boxFits(boxCm, truck) {
  if (!boxCm) return true;
  const b = [boxCm.length, boxCm.width, boxCm.height].map((x) => pos(x) / 100).sort((x, y) => y - x);
  const t = [truck.length, truck.width, truck.height].sort((x, y) => y - x);
  return b.every((x, i) => x <= t[i]);
}

/** 单台车评估 */
export function evaluateTruck(truck, { volume, weight, boxes = [], fillRate = DEFAULT_FILL_RATE }) {
  const v = pos(volume);
  const w = pos(weight);
  const usable = truck.capacity * fillRate;
  const volRatio = usable > 0 ? v / usable : Infinity;
  const weightRatio = w / truck.maxLoadKg;
  const tooBig = boxes.filter((b) => !boxFits(b, truck));
  const reasons = [];
  if (volRatio > 1) reasons.push('超体积');
  if (weightRatio > 1) reasons.push('超载重');
  if (tooBig.length) reasons.push('纸箱放不下');
  return {
    ...truck,
    usable: round2(usable),
    volRatio,
    weightRatio,
    fits: reasons.length === 0,
    reasons,
    remaining: round2(Math.max(0, usable - v)),
  };
}

/**
 * 推荐车型。
 * @param {{volume:number, weight:number, boxes?:Array<{length,width,height}>, fillRate?:number}} order
 * @returns {{ list, best, plan }}
 *   list：全部车型评估；best：单车可装的最小车型（装不下为 null）；
 *   plan：单车装不下时的多车方案 [{ truck, count }]
 */
export function recommendTrucks(order, trucks = TRUCKS) {
  const fillRate = pos(order.fillRate) || DEFAULT_FILL_RATE;
  const opts = { ...order, fillRate };
  const list = trucks.map((t) => evaluateTruck(t, opts));
  const v = pos(order.volume);
  const w = pos(order.weight);
  if (!v && !w) return { list, best: null, plan: null };

  const best = list.find((t) => t.fits) || null;
  if (best) return { list, best, plan: [{ truck: best, count: 1 }] };

  // 多车：用纸箱放得下的最大车型装满，余量再选一台最小可装车型
  const big = [...list].reverse().find((t) => !t.reasons.includes('纸箱放不下'));
  if (!big) return { list, best: null, plan: null };
  const perVol = big.usable;
  const perWeight = big.maxLoadKg;
  // 总车数由更紧的约束（体积 / 重量）决定；前 n-1 台装满，最后一台装余量
  const total = Math.ceil(Math.max(v / perVol, w / perWeight) - 1e-9);
  const full = Math.max(0, total - 1);
  const restV = Math.max(0, v - full * perVol);
  const restW = Math.max(0, w - full * perWeight);
  const plan = full > 0 ? [{ truck: big, count: full }] : [];
  if (restV > 1e-9 || restW > 1e-9) {
    const restTruck = list
      .map((t) => evaluateTruck(t, { ...opts, volume: restV, weight: restW }))
      .find((t) => t.fits) || big;
    const same = plan.find((p) => p.truck.id === restTruck.id);
    if (same) same.count += 1;
    else plan.push({ truck: restTruck, count: 1 });
  }
  return { list, best: null, plan };
}
