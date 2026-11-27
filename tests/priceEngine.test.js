import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcPricePerGram,
  parseSpecMultiplier,
  calcFactoryPrice,
  calcMaterialCost,
  calcItemTotal,
  calcGrandTotal,
} from '../src/utils/priceEngine.js';

test('每克料价 = 每吨均价 ÷ 1,000,000', () => {
  assert.equal(calcPricePerGram(7500), 0.0075);
  assert.equal(calcPricePerGram(12345), 0.012345);
  assert.equal(calcPricePerGram('7500'), 0.0075);
});

test('均价非法时每克料价为 0，不产生 NaN', () => {
  assert.equal(calcPricePerGram(0), 0);
  assert.equal(calcPricePerGram(-100), 0);
  assert.equal(calcPricePerGram(null), 0);
  assert.equal(calcPricePerGram(undefined), 0);
  assert.equal(calcPricePerGram('abc'), 0);
});

test('规格/套 是文本时取开头的数字作为系数', () => {
  assert.equal(parseSpecMultiplier(500), 500);
  assert.equal(parseSpecMultiplier('500'), 500);
  assert.equal(parseSpecMultiplier('500套/箱'), 500);
  assert.equal(parseSpecMultiplier('1*100'), 1);
  assert.equal(parseSpecMultiplier('0.5套'), 0.5);
});

test('规格缺失或非法时系数回退为 1', () => {
  assert.equal(parseSpecMultiplier(''), 1);
  assert.equal(parseSpecMultiplier(null), 1);
  assert.equal(parseSpecMultiplier(undefined), 1);
  assert.equal(parseSpecMultiplier('无'), 1);
  assert.equal(parseSpecMultiplier(0), 1);
  assert.equal(parseSpecMultiplier(-5), 1);
});

test('出厂价 = 每克料价 × 成套克重 × 规格系数，保留两位小数', () => {
  assert.equal(calcFactoryPrice(0.0075, 20, 1), 0.15);
  assert.equal(calcFactoryPrice(0.0075, 20, 500), 75);
  assert.equal(calcFactoryPrice(0.009, 18.5, '1*100'), 0.17);
  assert.equal(calcFactoryPrice(0.0075, 19.99, 1), 0.15);
  assert.equal(calcFactoryPrice(0.012345, 25, '250套/箱'), 77.16);
});

test('缺少料价或克重时返回 null（无法计算，而不是 0 或 NaN）', () => {
  assert.equal(calcFactoryPrice(0, 20, 1), null);
  assert.equal(calcFactoryPrice(0.0075, 0, 1), null);
  assert.equal(calcFactoryPrice(0.0075, null, 1), null);
  assert.equal(calcFactoryPrice(NaN, 20, 1), null);
  assert.equal(calcFactoryPrice(-1, 20, 1), null);
});

test('历史函数行为保持不变', () => {
  assert.equal(calcMaterialCost(0.0075, 20), 0.15);
  assert.equal(calcItemTotal(0.15, 1.35, 10), 15);
  assert.equal(calcGrandTotal([{ total: 1.1 }, { total: 2.2 }]), 3.3);
});
