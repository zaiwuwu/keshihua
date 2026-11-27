/**
 * 中通快递运价（数据来源：《中通-第二版.png》，始发地天津）。
 *
 * 口径：
 *   - 计费重量 = max(实际重量, 抛重)，抛重 = 长×宽×高(cm) ÷ 10000（1方=100kg）；
 *   - 非偏远地区 ≤5kg：按重量档位一口价（元/票）；
 *   - 非偏远地区 >5kg：首重(元/票) + 计费重量 × 续重(元/kg)，5.01-30kg 与 30kg 以上续重不同；
 *   - 偏远地区（新疆/西藏/青海/海南）：≤1kg 按首重一口价，>1kg = 首重 + (计费重量-1) × 续重；
 *   - 北京另加 0.8 元/票、上海另加 0.7 元/票。
 */

// 非偏远地区 ≤5kg 重量档位一口价（元/票），与 ZHONGTONG_BAND_LIMITS 一一对应：
// ≤0.5kg 1.8 · 0.5-1kg 2 · 1-2kg 3 · 2-3kg 4 · 3-4kg 5.2 · 4-5kg 5.7
export const ZHONGTONG_BAND_LIMITS = [0.5, 1, 2, 3, 4, 5];
export const ZHONGTONG_BANDS = [1.8, 2, 3, 4, 5.2, 5.7];

export const ZHONGTONG_PROVINCES = [
  { name: '北京', remote: false, additional5to30: 1, additionalOver30: 1.3 },
  { name: '天津', remote: false, additional5to30: 0.6, additionalOver30: 1.3 },
  { name: '河北', remote: false, additional5to30: 0.45, additionalOver30: 1.3 },
  { name: '江苏', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '浙江', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '上海', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '安徽', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '山东', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '河南', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '山西', remote: false, additional5to30: 0.7, additionalOver30: 1.8 },
  { name: '辽宁', remote: false, additional5to30: 0.7, additionalOver30: 2.3 },
  { name: '湖北', remote: false, additional5to30: 0.8, additionalOver30: 2.3 },
  { name: '湖南', remote: false, additional5to30: 0.8, additionalOver30: 2.3 },
  { name: '吉林', remote: false, additional5to30: 0.8, additionalOver30: 2.3 },
  { name: '陕西', remote: false, additional5to30: 0.8, additionalOver30: 2.3 },
  { name: '江西', remote: false, additional5to30: 1.05, additionalOver30: 2.8 },
  { name: '福建', remote: false, additional5to30: 1.05, additionalOver30: 2.8 },
  { name: '黑龙江', remote: false, additional5to30: 1.05, additionalOver30: 2.8 },
  { name: '广东', remote: false, additional5to30: 1.05, additionalOver30: 2.8 },
  { name: '内蒙古', remote: false, additional5to30: 1.05, additionalOver30: 2.8 },
  { name: '四川', remote: false, additional5to30: 1.3, additionalOver30: 2.8 },
  { name: '重庆', remote: false, additional5to30: 1.3, additionalOver30: 3.3 },
  { name: '云南', remote: false, additional5to30: 1.3, additionalOver30: 3.3 },
  { name: '广西', remote: false, additional5to30: 1.3, additionalOver30: 3.3 },
  { name: '甘肃', remote: false, additional5to30: 1.9, additionalOver30: 3.3 },
  { name: '宁夏', remote: false, additional5to30: 1.9, additionalOver30: 3.3 },
  { name: '贵州', remote: false, additional5to30: 1.9, additionalOver30: 3.3 },
  { name: '新疆', remote: true, remoteFirstPrice: 5, remoteAdditional: 17 },
  { name: '西藏', remote: true, remoteFirstPrice: 5, remoteAdditional: 17 },
  { name: '青海', remote: true, remoteFirstPrice: 5, remoteAdditional: 5 },
  { name: '海南', remote: true, remoteFirstPrice: 5, remoteAdditional: 5 },
];

export default {
  carrier: '中通快递',
  source: '中通-第二版.png',
  generatedAt: '2026-11-25',
  volumeDivisor: 10000, // 泡货系数
  bands: ZHONGTONG_BANDS,
  firstWeight: 3, // 非偏远 >5kg 首重（元/票）
  surcharges: { 北京: 0.8, 上海: 0.7 }, // 加收（元/票）
  provinces: ZHONGTONG_PROVINCES,
};
