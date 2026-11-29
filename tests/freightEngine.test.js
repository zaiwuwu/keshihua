import test from 'node:test';
import assert from 'node:assert/strict';
import anengRates from '../src/data/anengRates.js';
import zhongtongRates from '../src/data/zhongtongRates.js';
import {
  calcAnengFreight,
  calcExpressFreight,
  calcExpressFreightByBox,
  calcOrderLoad,
  compareFreights,
} from '../src/utils/freightEngine.js';

const aneng = anengRates;
const zto = zhongtongRates;

test('安能零担：方数 ≤ 1 用 1方内价', () => {
  const r = calcAnengFreight(1, '天津', aneng);
  assert.equal(r.available, true);
  assert.equal(r.amount, 140);
  assert.equal(r.rate, 140);
});

test('安能零担：方数 > 1 用 1.01-2方价', () => {
  const r = calcAnengFreight(1.5, '天津', aneng);
  assert.equal(r.available, true);
  assert.equal(r.amount, 165); // 110 × 1.5
});

test('安能零担：低于最低一票按最低一票收', () => {
  const r = calcAnengFreight(0.1, '天津', aneng);
  assert.equal(r.available, true);
  assert.equal(r.amount, 20); // max(140×0.1=14, 20)
  assert.equal(r.appliedMin, true);
});

test('安能零担：不可达省份返回不可用', () => {
  const r = calcAnengFreight(1, '海南', aneng);
  assert.equal(r.available, false);
  assert.match(r.note, /不可达/);
});

test('快递：≤5kg 按重量档位一口价', () => {
  // 档位以《中通-第二版.png》为准：≤0.5 1.8 · ≤1 2 · ≤2 3 · ≤3 4 · ≤4 5.2 · ≤5 5.7
  assert.equal(calcExpressFreight(0.5, 0, '江苏', zto).amount, 1.8);
  assert.equal(calcExpressFreight(0.8, 0, '江苏', zto).amount, 2);
  assert.equal(calcExpressFreight(1.5, 0, '江苏', zto).amount, 3);
  assert.equal(calcExpressFreight(3, 0, '江苏', zto).amount, 4);
  assert.equal(calcExpressFreight(3.5, 0, '江苏', zto).amount, 5.2);
  assert.equal(calcExpressFreight(5, 0, '江苏', zto).amount, 5.7);
});

test('快递：泡货按抛重计费（1方 = 100kg 泡重）', () => {
  const r = calcExpressFreight(0, 1, '江苏', zto);
  assert.equal(r.available, true);
  assert.equal(r.billingWeight, 100);
  assert.equal(r.amount, 183); // 首重3 + 100×续重30+(1.8)
});

test('快递：5.01-30kg = 首重 + 重量×续重', () => {
  const r = calcExpressFreight(10, 0, '江苏', zto);
  assert.equal(r.available, true);
  assert.equal(r.amount, 10); // 3 + 10×0.7
});

test('快递：偏远地区 >1kg = 首重 + (重量-1)×续重', () => {
  const r = calcExpressFreight(2, 0, '新疆', zto);
  assert.equal(r.available, true);
  assert.equal(r.amount, 22); // 5 + 1×17
});

test('快递：偏远地区 ≤1kg 一口价', () => {
  const r = calcExpressFreight(1, 0, '新疆', zto);
  assert.equal(r.amount, 5);
});

test('快递：北京/上海加收', () => {
  assert.equal(calcExpressFreight(3, 0, '北京', zto).amount, 4.8); // 2-3kg 档 4 + 0.8
  assert.equal(calcExpressFreight(3, 0, '上海', zto).amount, 4.7); // 2-3kg 档 4 + 0.7
});

test('快递：未配置省份返回不可用', () => {
  const r = calcExpressFreight(5, 0, '不存在省', zto);
  assert.equal(r.available, false);
  assert.match(r.note, /未配置/);
});

test('对比：低价标推荐', () => {
  const a = calcAnengFreight(0.5, '天津', aneng); // 70
  const e = calcExpressFreight(3, 0, '天津', zto); // 3
  const { recommendedKey } = compareFreights(a, e);
  assert.equal(recommendedKey, 'express');
});

test('对比：仅一方可用时推荐可用方', () => {
  const a = calcAnengFreight(0.5, '天津', aneng); // 70
  const e = calcExpressFreight(5, 0, '不存在省', zto); // 不可用
  const { recommendedKey } = compareFreights(a, e);
  assert.equal(recommendedKey, 'aneng');
});

test('订单体积：数量按箱，体积 = 单箱尺寸 × 箱数，多产品汇总', async () => {
  const { calcOrderLoad } = await import('../src/utils/freightEngine.js');
  const products = [
    { id: 1, packLength: 50, packWidth: 40, packHeight: 30, spec: '300', weightGrams: 20 }, // 0.06 方/箱，6kg/箱
    { id: 2, boxSize: '450*450*445', spec: '1000', weightGrams: 0 }, // 毫米 → 0.0901 方/箱，缺克重
    { id: 3, spec: '150', weightGrams: 43 }, // 缺尺寸，6.45kg/箱
  ];
  const r = calcOrderLoad(products, { 1: 10, 2: 2, 3: 4 });
  assert.equal(Math.round(r.volume * 10000) / 10000, Math.round((0.6 + 0.45 * 0.45 * 0.445 * 2) * 10000) / 10000);
  assert.equal(Math.round(r.weight * 100) / 100, 60 + 25.8); // 20g×300×10 + 43g×150×4
  assert.equal(r.boxes, 16);
  assert.equal(r.sets, 3000 + 2000 + 600);
  assert.deepEqual(r.missingDim.map((x) => x.id), [3]);
  assert.deepEqual(r.missingWeight.map((x) => x.id), [2]);
});

test('纸箱尺寸解析：packLength 优先，boxSize 自动识别毫米 / 厘米', async () => {
  const { parseBoxDims } = await import('../src/utils/freightEngine.js');
  assert.deepEqual(parseBoxDims({ packLength: 10, packWidth: 20, packHeight: 30, boxSize: '1*1*1' }), { length: 10, width: 20, height: 30, source: 'pack' });
  assert.equal(parseBoxDims({ boxSize: '450*450*445' }).length, 45);
  assert.equal(parseBoxDims({ boxSize: '71*44*42' }).length, 71);
  assert.equal(parseBoxDims({ boxSize: '49×47×30' }).height, 30);
  assert.equal(parseBoxDims({ boxSize: '' }), null);
  assert.equal(parseBoxDims({}), null);
});

// 每箱：40g × 200套 = 8kg 实重，尺寸 30×30×30cm → 单箱重 = 27000 ÷ 10000 = 2.7kg
const box8kg = { id: 1, name: '测试盒', weightGrams: 40, spec: '200', packLength: 30, packWidth: 30, packHeight: 30 };

test('快递：有体积时只按 体积÷10000 计重，不看实重', () => {
  const r = calcExpressFreight(8, 0.027, '江苏', zto);
  assert.equal(r.billingWeight, 2.7);
  assert.equal(r.amount, 4); // 2-3kg 档
});

test('快递：无体积时退回按实重', () => {
  assert.equal(calcExpressFreight(10, 0, '江苏', zto).billingWeight, 10);
});

test('快递按箱计费：单箱重 = 体积÷10000，运费 = 单箱运费 × 箱数', () => {
  const load = calcOrderLoad([box8kg], { 1: 5 });
  const r = calcExpressFreightByBox(load, '江苏', zto);
  assert.equal(r.lines[0].billingWeight, 2.7);
  assert.equal(r.lines[0].perBoxAmount, 4);
  assert.equal(r.amount, 20); // 4 × 5
  assert.equal(r.billingWeight, 13.5); // 2.7 × 5
});

test('快递按箱计费：45×45×44.5cm 单箱 9.01kg × 5 箱', () => {
  const big = { id: 4, name: '大箱', weightGrams: 10, spec: '100', packLength: 45, packWidth: 45, packHeight: 44.5 };
  const load = calcOrderLoad([big], { 4: 5 });
  const r = calcExpressFreightByBox(load, '江苏', zto);
  const single = calcExpressFreight(0, 45 * 45 * 44.5 / 1000000, '江苏', zto);
  assert.equal(single.billingWeight, 9.01);
  assert.equal(r.amount, Math.round(single.amount * 5 * 100) / 100);
});

test('快递按箱计费：多个产品各自按单箱算再相加，北京每票加收', () => {
  const small = { id: 2, name: '小盒', weightGrams: 10, spec: '100', packLength: 20, packWidth: 20, packHeight: 20 }; // 0.8kg 一箱
  const load = calcOrderLoad([box8kg, small], { 1: 2, 2: 3 });
  const r = calcExpressFreightByBox(load, '北京', zto);
  // 2.7kg：档位 4 + 0.8 = 4.8；0.8kg：档位 2 + 0.8 = 2.8
  assert.equal(r.amount, 4.8 * 2 + 2.8 * 3);
});

test('快递按箱计费：手改整单体积后按平均单箱 × 总箱数', () => {
  const load = calcOrderLoad([box8kg], { 1: 5 });
  const r = calcExpressFreightByBox(load, '江苏', zto, { weight: null, volume: '0.5' });
  // 平均单箱 0.1方 = 10kg：3 + 10×0.7 = 10，× 5 箱
  assert.equal(r.amount, 50);
});

test('快递按箱计费：缺克重和箱规的产品不计入并提示', () => {
  const unknown = { id: 3, name: '无数据盒', spec: '100' };
  const load = calcOrderLoad([box8kg, unknown], { 1: 1, 3: 2 });
  const r = calcExpressFreightByBox(load, '江苏', zto);
  assert.equal(r.amount, 4);
  assert.deepEqual(r.missing, ['无数据盒']);
});
