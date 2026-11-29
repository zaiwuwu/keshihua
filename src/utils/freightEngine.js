/**
 * 运费引擎：安能零担（按方）+ 快递（按重量/泡货），并对比推荐低价方案。
 *
 * 纯函数，便于单元测试。
 *
 * 安能零担：
 *   运费 = max(计费方数 × 分档单价, 最低一票)
 *   分档单价：方数 ≤ 1 → within1；方数 > 1 → oneTo2。
 *
 * 快递（中通，按计费重量）：
 *   计费重(kg) = 抛重 = 体积(cm³) ÷ 泡货系数（默认 10000，即 长×宽×高(cm) ÷ 10000）
 *   只按体积算重，不看产品实重；没有箱规尺寸时才退回用实重
 *   非偏远：≤5kg 按重量档位一口价；>5kg = 首重 + 计费重 × 续重（5.01-30kg / 30kg 以上续重不同）
 *   偏远（新疆/西藏/青海/海南）：≤1kg 首重一口价；>1kg = 首重 + (计费重-1) × 续重
 *   北京 / 上海 另按 surcharges 加收元/票
 */
import { FREIGHT_PROVINCES } from '../data/anengRates.js';
import { ZHONGTONG_BAND_LIMITS } from '../data/zhongtongRates.js';
import { parseSpecMultiplier } from './priceEngine.js';

export { FREIGHT_PROVINCES };

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const toNum = (value) => {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** 安能零担运费 */
export function calcAnengFreight(volume, province, aneng) {
  const v = toNum(volume);
  if (!v) return { available: false, amount: 0, note: '请输入订单体积（方）' };
  if (!province) return { available: false, amount: 0, note: '请选择收货省份' };

  const list = aneng?.provinces || [];
  const p = list.find((x) => x.name === province);
  if (!p) return { available: false, amount: 0, note: '未配置安能运价' };
  if (p.reachable === false) return { available: false, amount: 0, note: '安能不可达该省份' };

  const within1 = toNum(p.within1);
  if (!within1) return { available: false, amount: 0, note: '该省份未配置安能运价' };

  const rate = v <= 1 ? within1 : (toNum(p.oneTo2) || within1);
  const minCharge = toNum(p.minCharge) || 0;
  const raw = rate * v;
  const amount = round2(Math.max(raw, minCharge));

  return {
    available: true,
    amount,
    rate,
    volume: round2(v),
    minCharge,
    appliedMin: minCharge > raw,
    detail: `¥${rate}/方 × ${round2(v)}方${minCharge > 0 ? `（最低 ${minCharge} 元）` : ''}`,
  };
}

/** 快递运费（中通，按计费重量） */
export function calcExpressFreight(weight, volume, province, express) {
  const w = toNum(weight) || 0;
  const v = toNum(volume) || 0;
  if (!w && !v) return { available: false, amount: 0, note: '请输入订单重量或体积' };
  if (!province) return { available: false, amount: 0, note: '请选择收货省份' };

  const p = (express?.provinces || []).find((x) => x.name === province);
  if (!p) return { available: false, amount: 0, note: '未配置快递运价' };

  const divisor = toNum(express?.volumeDivisor) || 10000;
  const volWeight = (v * 1000000) / divisor; // 抛重 = 体积(cm³) ÷ 泡货系数
  const billingWeight = volWeight > 0 ? volWeight : w; // 计费重量 = 抛重；无尺寸时退回实重

  let amount;
  let detail;

  if (p.remote) {
    const first = toNum(p.remoteFirstPrice);
    if (!first) return { available: false, amount: 0, note: '该省份未配置快递运价' };
    const add = toNum(p.remoteAdditional) || 0;
    if (billingWeight <= 1) {
      amount = first;
      detail = `偏远：≤1kg 一口价 ¥${first}`;
    } else {
      amount = first + (billingWeight - 1) * add;
      detail = `偏远：首重¥${first} + ${round2(billingWeight - 1)}kg×¥${add}`;
    }
  } else {
    const bands = express?.bands || [];
    const idx = ZHONGTONG_BAND_LIMITS.findIndex((limit, i) => i < bands.length && billingWeight <= limit);
    if (idx >= 0 && toNum(bands[idx])) {
      amount = bands[idx];
      detail = `计费重 ${round2(billingWeight)}kg（≤${ZHONGTONG_BAND_LIMITS[idx]}kg）一口价 ¥${amount}`;
    } else {
      const firstW = toNum(express?.firstWeight) || 0;
      if (!firstW) return { available: false, amount: 0, note: '该省份未配置续重运价' };
      const add = billingWeight <= 30
        ? (toNum(p.additional5to30) || 0)
        : (toNum(p.additionalOver30) || 0);
      amount = firstW + billingWeight * add;
      detail = `首重¥${firstW} + ${round2(billingWeight)}kg×¥${add}`;
    }
  }

  const surcharge = toNum(express?.surcharges?.[province]) || 0;
  if (surcharge) amount += surcharge;
  amount = round2(amount);

  return {
    available: true,
    amount,
    billingWeight: round2(billingWeight),
    realWeight: round2(w),
    volWeight: round2(volWeight),
    detail,
  };
}

/**
 * 快递按箱计费：单箱重 = 长×宽×高(cm) ÷ 10000，按单箱重查单箱运费，运费 = Σ 单箱运费 × 箱数。
 *
 * @param {Object} load      calcOrderLoad() 结果
 * @param {string} province  收货省份
 * @param {Object} express   快递运价配置
 * @param {Object} [override] 手动改过的整单 { weight, volume }（null = 自动）：
 *   此时无法再区分各产品，按「平均单箱 = 总量 ÷ 总箱数」计算单箱运费 × 总箱数。
 */
export function calcExpressFreightByBox(load, province, express, override = {}) {
  const active = (load?.items || []).filter((it) => it.boxes > 0);
  const totalBoxes = active.reduce((s, it) => s + it.boxes, 0);
  const hasOverride = override?.weight != null || override?.volume != null;

  if (hasOverride) {
    const boxes = totalBoxes || 1;
    const w = override.weight != null ? toNum(override.weight) || 0 : load?.weight || 0;
    const v = override.volume != null ? toNum(override.volume) || 0 : load?.volume || 0;
    const single = calcExpressFreight(w / boxes, v / boxes, province, express);
    if (!single.available) return single;
    return {
      ...single,
      amount: round2(single.amount * boxes),
      perBoxAmount: single.amount,
      boxes,
      detail: `按箱计：平均单箱 ${round2(single.billingWeight)}kg ¥${single.amount} × ${boxes}箱`,
    };
  }

  if (!active.length) return { available: false, amount: 0, note: '请先选择产品并填写箱数' };

  const lines = [];
  const missing = [];
  let amount = 0;
  let billingWeight = 0;
  for (const it of active) {
    const single = calcExpressFreight(it.boxWeight, it.singleBoxVol, province, express);
    if (!single.available) {
      // 省份 / 运价问题对所有产品都一样，直接返回原因
      if (it.boxWeight > 0 || it.singleBoxVol > 0) return single;
      missing.push(it.name);
      continue;
    }
    amount += single.amount * it.boxes;
    billingWeight += single.billingWeight * it.boxes;
    lines.push({ id: it.id, name: it.name, boxes: it.boxes, perBoxAmount: single.amount, billingWeight: single.billingWeight });
  }

  if (!lines.length) return { available: false, amount: 0, note: '所选产品缺克重和箱规，无法计算快递' };

  return {
    available: true,
    amount: round2(amount),
    billingWeight: round2(billingWeight),
    boxes: lines.reduce((s, l) => s + l.boxes, 0),
    lines,
    missing,
    detail: lines.map((l) => `${l.name} ${round2(l.billingWeight)}kg ¥${l.perBoxAmount}×${l.boxes}箱`).join(' + ')
      + (missing.length ? `（${missing.join('、')} 缺克重/箱规未计入）` : ''),
  };
}

/** 对比两套运费，返回推荐（低价）方案 */
export function compareFreights(aneng, express) {
  const list = [
    { key: 'aneng', label: '安能零担', ...aneng },
    { key: 'express', label: '快递', ...express },
  ];
  const available = list.filter((r) => r.available);
  const recommendedKey = available.length
    ? available.reduce((a, b) => (a.amount <= b.amount ? a : b)).key
    : null;
  return { list, recommendedKey };
}

/**
 * 解析纸箱外尺寸，统一返回厘米 { length, width, height }，缺失返回 null。
 *   优先用 packLength/packWidth/packHeight（cm）；
 *   否则解析 boxSize 文本，如 "450*450*445"、"49×47×30"、"71*44*42"。
 *   boxSize 三边都 ≥ 100 视为毫米（餐盒外箱不会三边都超过 1 米），否则视为厘米。
 */
export function parseBoxDims(p) {
  const l = toNum(p?.packLength);
  const w = toNum(p?.packWidth);
  const h = toNum(p?.packHeight);
  if (l && w && h) return { length: l, width: w, height: h, source: 'pack' };

  const nums = String(p?.boxSize ?? '').match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 3) return null;
  let [a, b, c] = nums.slice(0, 3).map(Number);
  if (!(a > 0 && b > 0 && c > 0)) return null;
  const isMm = a >= 100 && b >= 100 && c >= 100;
  if (isMm) { a /= 10; b /= 10; c /= 10; }
  return { length: a, width: b, height: c, source: isMm ? 'boxSize-mm' : 'boxSize-cm' };
}

/**
 * 订单体积 / 重量汇总。数量单位 = 箱（件），与出厂价口径一致：
 *   出厂价(元/箱) = 每克料价 × 成套克重 × 规格（套/箱）
 *
 *   订单体积(方) = Σ 单箱长×宽×高(cm) ÷ 1,000,000 × 箱数
 *   订单重量(kg) = Σ 成套克重(g) × 规格(套/箱) × 箱数 ÷ 1000   （产品净重，不含纸箱）
 *   套数         = Σ 规格(套/箱) × 箱数
 *
 * @param {Array}  products   产品列表
 * @param {Object} quantities productId → 箱数
 */
export function calcOrderLoad(products, quantities) {
  const items = [];
  let volume = 0;
  let weight = 0;
  let totalBoxes = 0;
  let sets = 0;
  for (const p of products || []) {
    const boxes = Math.floor(toNum(quantities?.[p.id]) || 0);
    const dims = parseBoxDims(p);
    const singleBoxVol = dims ? (dims.length * dims.width * dims.height) / 1000000 : 0;
    const perBox = toNum(p.pcsPerBox) || parseSpecMultiplier(p.spec);
    const grams = toNum(p.weightGrams) || 0;
    const boxWeight = (grams * perBox) / 1000;
    const item = {
      id: p.id,
      name: p.name,
      boxes,
      dims,
      hasDim: !!dims,
      hasWeight: grams > 0,
      perBox,
      singleBoxVol,
      boxWeight,
      volume: singleBoxVol * boxes,
      weight: boxWeight * boxes,
      sets: perBox * boxes,
    };
    volume += item.volume;
    weight += item.weight;
    totalBoxes += boxes;
    sets += item.sets;
    items.push(item);
  }
  const active = items.filter((it) => it.boxes > 0);
  return {
    items,
    volume,
    weight,
    boxes: totalBoxes,
    sets,
    missingDim: active.filter((it) => !it.hasDim),
    missingWeight: active.filter((it) => !it.hasWeight),
  };
}
