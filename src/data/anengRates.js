/**
 * 安能物流零担运价（数据来源：《鑫淼价格-安能物流报价单.xlsx》）。
 *
 * 口径：
 *   - 按体积（方/m³）计费，分档单价：方数 ≤ 1方 用「1方内」价，> 1方 用「1.01-2方」价；
 *   - 运费 = max(方数 × 适用单价, 最低一票)；
 *   - 标注 reachable:false 的省份不可达（海南「发不了」、西藏未在报价单中）。
 */
export const ANENG_PROVINCES = [
  { name: '北京', within1: 170, oneTo2: 150, minCharge: 30 },
  { name: '天津', within1: 140, oneTo2: 110, minCharge: 20 },
  { name: '河北', within1: 160, oneTo2: 140, minCharge: 30 },
  { name: '江苏', within1: 180, oneTo2: 160, minCharge: 40 },
  { name: '浙江', within1: 180, oneTo2: 160, minCharge: 40 },
  { name: '上海', within1: 180, oneTo2: 160, minCharge: 40 },
  { name: '安徽', within1: 200, oneTo2: 180, minCharge: 40 },
  { name: '山东', within1: 180, oneTo2: 150, minCharge: 40 },
  { name: '河南', within1: 190, oneTo2: 170, minCharge: 40 },
  { name: '山西', within1: 190, oneTo2: 170, minCharge: 40 },
  { name: '辽宁', within1: 200, oneTo2: 180, minCharge: 40 },
  { name: '湖北', within1: 220, oneTo2: 190, minCharge: 40 },
  { name: '湖南', within1: 220, oneTo2: 200, minCharge: 40 },
  { name: '吉林', within1: 210, oneTo2: 190, minCharge: 40 },
  { name: '陕西', within1: 240, oneTo2: 220, minCharge: 50 },
  { name: '江西', within1: 220, oneTo2: 200, minCharge: 40 },
  { name: '福建', within1: 230, oneTo2: 210, minCharge: 40 },
  { name: '黑龙江', within1: 220, oneTo2: 200, minCharge: 40 },
  { name: '广东', within1: 220, oneTo2: 200, minCharge: 40 },
  { name: '内蒙古', within1: 220, oneTo2: 200, minCharge: 40 },
  { name: '四川', within1: 260, oneTo2: 240, minCharge: 50 },
  { name: '重庆', within1: 230, oneTo2: 210, minCharge: 40 },
  { name: '云南', within1: 360, oneTo2: 340, minCharge: 50 },
  { name: '广西', within1: 260, oneTo2: 240, minCharge: 50 },
  { name: '甘肃', within1: 440, oneTo2: 420, minCharge: 60 },
  { name: '宁夏', within1: 440, oneTo2: 420, minCharge: 60 },
  { name: '贵州', within1: 380, oneTo2: 360, minCharge: 55 },
  { name: '新疆', within1: 640, oneTo2: 620, minCharge: 65 },
  { name: '西藏', reachable: false },
  { name: '青海', within1: 500, oneTo2: 480, minCharge: 60 },
  { name: '海南', reachable: false },
];

/** 全量省份列表（用于下拉选择与配置页） */
export const FREIGHT_PROVINCES = ANENG_PROVINCES.map((p) => p.name);

export default {
  carrier: '安能物流',
  source: '鑫淼价格-安能物流报价单.xlsx',
  generatedAt: '2026-11-25',
  provinces: ANENG_PROVINCES,
};
