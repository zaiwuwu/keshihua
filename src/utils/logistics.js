/**
 * 物流运价查询（数据来源：鑫淼家联鸡蛋盒物流报价.xlsx）。
 *
 * 表格口径：
 *   - 「物流园自提」是城市级单价（元/方）；
 *   - 「每方」是送货上门单价，通常只写在首个区县行；该区县未单独报价时，
 *     按本市首个报价区县的参考价计算；
 *   - 标注「暂无」表示该区县暂无送货上门报价，标注「建议同城」表示需同城议价，
 *     两种情况都不自动计算，交给用户手动填写运价。
 */
import logisticsRates from '../data/logisticsRates.js';

const toRate = (value) => {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const provinceMap = new Map(
  logisticsRates.provinces.map((p) => [p.name, p])
);

export const logisticsMeta = {
  source: logisticsRates.source,
  origin: logisticsRates.origin,
  generatedAt: logisticsRates.generatedAt,
  note: logisticsRates.note,
};

export const PROVINCES = logisticsRates.provinces.map((p) => p.name);

/** 省份下的城市列表（含自提价、本市参考送货价） */
export function getCityList(province) {
  const p = provinceMap.get(province);
  if (!p) return [];
  return p.cities.map((c) => ({
    name: c.name,
    pickupRate: toRate(c.pickupRate),
    baseDeliveryRate: toRate(c.baseDeliveryRate),
    baseDistrict: c.baseDistrict || '',
  }));
}

/** 城市下的区县名称列表 */
export function getDistrictList(province, city) {
  const p = provinceMap.get(province);
  const c = p?.cities.find((item) => item.name === city);
  return c ? c.districts.map(([name]) => name) : [];
}

/**
 * 查询指定目的地、运输方式的运价。
 * @returns {{ available: boolean, rate: number|null, source: string, note: string }}
 */
export function resolveFreightRate({ province, city, district, mode = 'delivery' }) {
  const p = provinceMap.get(province);
  const c = p?.cities.find((item) => item.name === city);
  if (!c) {
    return { available: false, rate: null, source: '', note: '请选择收货省份和城市' };
  }

  if (mode === 'pickup') {
    const rate = toRate(c.pickupRate);
    return rate
      ? { available: true, rate, source: `${city}物流园自提`, note: '' }
      : { available: false, rate: null, source: '', note: '该市暂无物流园自提报价' };
  }

  const d = c.districts.find(([name]) => name === district);
  if (!d) {
    return { available: false, rate: null, source: '', note: '请选择收货区县' };
  }

  const [, rawRate, note = ''] = d;
  const rate = toRate(rawRate);
  if (rate) {
    return { available: true, rate, source: `${district}（送货上门）`, note: '' };
  }
  if (note === '建议同城') {
    return { available: false, rate: null, source: '', note: '该区建议同城配送，请单独议价后手动填写运价' };
  }
  if (note) {
    return { available: false, rate: null, source: '', note: `该区暂无送货上门报价（${note}），可手动填写运价` };
  }

  const baseRate = toRate(c.baseDeliveryRate);
  if (baseRate) {
    return {
      available: true,
      rate: baseRate,
      source: `本市参考价（${c.baseDistrict}）`,
      note: '该区未单独报价，按本市参考价计算',
    };
  }

  return { available: false, rate: null, source: '', note: '该区暂无送货上门报价，请咨询物流后手动填写运价' };
}

/** 运费 = 运价（元/方）× 方数，保留两位小数 */
export function calcFreight(rate, volume) {
  const r = typeof rate === 'number' ? rate : parseFloat(rate);
  const v = typeof volume === 'number' ? volume : parseFloat(volume);
  if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(v) || v <= 0) return 0;
  return Math.round((r * v + Number.EPSILON) * 100) / 100;
}

/**
 * 专线物流运费（按体积）：运费 = 运价（元/方）× 订单方数。
 * @param {number} volume 订单方数
 * @param {{province, city, district, mode: 'delivery'|'pickup', manualRate?}} dest
 */
export function calcLineFreight(volume, dest) {
  const v = typeof volume === 'number' ? volume : parseFloat(volume);
  const manual = parseFloat(dest?.manualRate);
  const info = resolveFreightRate(dest || {});
  const rate = Number.isFinite(manual) && manual > 0 ? manual : (info.available ? info.rate : null);
  const modeLabel = dest?.mode === 'pickup' ? '物流园自提' : '送货上门';
  if (!rate) {
    return { available: false, amount: 0, note: info.note || '暂无运价，可手动填写', modeLabel };
  }
  if (!Number.isFinite(v) || v <= 0) {
    return { available: false, amount: 0, rate, note: '请输入订单体积（方）', modeLabel };
  }
  const amount = calcFreight(rate, v);
  const src = Number.isFinite(manual) && manual > 0 ? '手动运价' : info.source;
  return {
    available: true,
    amount,
    rate,
    modeLabel,
    source: src,
    note: info.note || '',
    detail: `¥${rate}/方 × ${Math.round(v * 1000) / 1000}方（${src}）`,
  };
}
