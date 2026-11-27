/**
 * 数字非负校验工具。
 *
 * 业务约束：
 *   - 每日料价（聚丙烯均价、产品当日料价）不允许为负数；
 *   - 产品的所有数字信息（容量、克重、包装尺寸、每箱套数、料价、出厂价）不允许为负数。
 *
 * 负数、NaN、空串等非法输入统一按 0 处理，避免脏数据进入 IndexedDB / 报价单。
 */

/** 转成非负有限数字；负数 / NaN / 空值一律返回 0 */
export function toNonNegativeNumber(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** 是否为负数字符串/数字（"-5"、-5 均为 true） */
export function isNegativeNumber(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n < 0;
}

/** 产品表中的数字字段，统一做非负校验 */
export const PRODUCT_NUMBER_FIELDS = [
  'capacityMl',
  'weightGrams',
  'packLength',
  'packWidth',
  'packHeight',
  'pcsPerBox',
  'materialPrice',
  'factoryPrice',
  'originalFactoryPrice',
];

/** 清洗产品对象里的数字字段（只处理对象中已存在的字段） */
export function sanitizeProductNumbers(product) {
  if (!product || typeof product !== 'object') return product;
  const next = { ...product };
  for (const key of PRODUCT_NUMBER_FIELDS) {
    if (next[key] === undefined || next[key] === null) continue;
    next[key] = toNonNegativeNumber(next[key]);
  }
  return next;
}
