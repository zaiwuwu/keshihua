/**
 * 价格换算核心（纯函数，不依赖浏览器/数据库，可被 Node 测试直接调用）
 *
 * 行业口径：
 *   每克料价 = 聚丙烯市场均价（元/吨）÷ 1,000,000
 *   出厂价   = 每克料价 × 成套克重（g）× 规格系数
 */

/** 转成 > 0 的有限数字，非法输入返回 0 */
function toPositiveNumber(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** 元/吨 → 元/克；非法输入返回 0 */
export function calcPricePerGram(marketPricePerTon) {
  const perTon = toPositiveNumber(marketPricePerTon);
  return perTon ? perTon / 1000000 : 0;
}

/**
 * 解析「规格/套」为数字系数。
 * 该字段在 Excel 里是文本（如 "500套/箱"、"1*100"），取开头连续数字；
 * 缺失或无法解析时回退为 1，避免整列出厂价变成 NaN。
 */
export function parseSpecMultiplier(spec) {
  if (typeof spec === 'number') {
    return Number.isFinite(spec) && spec > 0 ? spec : 1;
  }
  if (spec === null || spec === undefined) return 1;

  const matched = String(spec).match(/\d+(?:\.\d+)?/);
  if (!matched) return 1;

  const n = parseFloat(matched[0]);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/**
 * 计算单套出厂价，保留两位小数。
 * 料价或克重缺失时返回 null —— 表示「无法计算」，调用方应跳过而不是写入 0。
 */
export function calcFactoryPrice(pricePerGram, weightGrams, spec) {
  const perGram = toPositiveNumber(pricePerGram);
  const weight = toPositiveNumber(weightGrams);
  if (!perGram || !weight) return null;

  const multiplier = parseSpecMultiplier(spec);
  return parseFloat((perGram * weight * multiplier).toFixed(2));
}

/** 单套料成本（保留 6 位，用于成本核算展示） */
export function calcMaterialCost(pricePerGram, weightGrams) {
  return parseFloat((pricePerGram * weightGrams).toFixed(6));
}

/** 单品类总价 = (料成本 + 出厂价) × 数量 */
export function calcItemTotal(materialCost, factoryPrice, quantity) {
  return parseFloat(((materialCost + factoryPrice) * quantity).toFixed(2));
}

/** 全单合计 */
export function calcGrandTotal(items) {
  return parseFloat(items.reduce((sum, i) => sum + i.total, 0).toFixed(2));
}
