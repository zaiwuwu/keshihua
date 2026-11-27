import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUCKS, recommendTrucks, boxFits } from '../src/utils/truckEngine.js';

const byId = (id) => TRUCKS.find((t) => t.id === id);

test('按装载系数判断：4.2米容积 15.58 方，85% 可装 13.24 方', () => {
  const r = recommendTrucks({ volume: 13, weight: 500 });
  assert.equal(r.best.id, 't42');
  const r2 = recommendTrucks({ volume: 14, weight: 500 });
  assert.equal(r2.best.id, 't52'); // 14 方超出 4.2米可装量
});

test('重量超限时升级车型', () => {
  // 体积小但很重：小面包车装得下体积，载重不够
  const r = recommendTrucks({ volume: 1, weight: 1200 });
  assert.equal(r.best.id, 'small');
  assert.ok(r.list[0].reasons.includes('超载重'));
});

test('纸箱尺寸超过货箱时跳过该车型', () => {
  assert.equal(boxFits({ length: 200, width: 50, height: 50 }, byId('minivan')), false);
  assert.equal(boxFits({ length: 120, width: 50, height: 50 }, byId('minivan')), true);
  const r = recommendTrucks({ volume: 0.5, weight: 50, boxes: [{ length: 200, width: 50, height: 50 }] });
  assert.equal(r.best.id, 'van');
});

test('单车装不下给出多车方案', () => {
  const big = byId('t175');
  const usable = big.capacity * 0.85;
  const r = recommendTrucks({ volume: usable * 2 + 5, weight: 1000 });
  assert.equal(r.best, null);
  assert.equal(r.plan[0].truck.id, 't175');
  assert.equal(r.plan[0].count, 2);
  assert.equal(r.plan[1].truck.id, 'small'); // 余 5 方：2.7米小货车可装 5.85 方
});

test('无体积无重量时不推荐', () => {
  const r = recommendTrucks({ volume: 0, weight: 0 });
  assert.equal(r.best, null);
  assert.equal(r.plan, null);
});

test('自定义装载系数', () => {
  const r = recommendTrucks({ volume: 13, weight: 0, fillRate: 0.95 });
  assert.equal(r.best.id, 't38'); // 13.72 × 95% = 13.03 方
  const r1 = recommendTrucks({ volume: 13.1, weight: 0, fillRate: 0.95 });
  assert.equal(r1.best.id, 't42');
  const r2 = recommendTrucks({ volume: 13, weight: 0, fillRate: 0.7 });
  assert.equal(r2.best.id, 't52');
});
