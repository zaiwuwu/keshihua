import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toNonNegativeNumber,
  isNegativeNumber,
  sanitizeProductNumbers,
} from '../src/utils/numeric.js';

test('toNonNegativeNumber：负数 / 非法输入归零，正常值保留', () => {
  assert.equal(toNonNegativeNumber(0), 0);
  assert.equal(toNonNegativeNumber(-1), 0);
  assert.equal(toNonNegativeNumber('-12.5'), 0);
  assert.equal(toNonNegativeNumber('abc'), 0);
  assert.equal(toNonNegativeNumber(''), 0);
  assert.equal(toNonNegativeNumber(null), 0);
  assert.equal(toNonNegativeNumber(3.14), 3.14);
  assert.equal(toNonNegativeNumber('400'), 400);
});

test('isNegativeNumber：仅识别真正的负数', () => {
  assert.equal(isNegativeNumber(-0.01), true);
  assert.equal(isNegativeNumber('-5'), true);
  assert.equal(isNegativeNumber(0), false);
  assert.equal(isNegativeNumber('5'), false);
  assert.equal(isNegativeNumber('abc'), false);
  assert.equal(isNegativeNumber(''), false);
});

test('sanitizeProductNumbers：产品所有数字字段不得为负', () => {
  const cleaned = sanitizeProductNumbers({
    name: '餐盒',
    capacityMl: -500,
    weightGrams: '-20',
    packLength: -1,
    packWidth: -2,
    packHeight: -3,
    pcsPerBox: -100,
    materialPrice: -0.0075,
    factoryPrice: -3.5,
    originalFactoryPrice: -3.5,
    spec: '-1',
  });

  assert.equal(cleaned.capacityMl, 0);
  assert.equal(cleaned.weightGrams, 0);
  assert.equal(cleaned.packLength, 0);
  assert.equal(cleaned.packWidth, 0);
  assert.equal(cleaned.packHeight, 0);
  assert.equal(cleaned.pcsPerBox, 0);
  assert.equal(cleaned.materialPrice, 0);
  assert.equal(cleaned.factoryPrice, 0);
  assert.equal(cleaned.originalFactoryPrice, 0);
  // 非数字字段原样保留
  assert.equal(cleaned.name, '餐盒');
  assert.equal(cleaned.spec, '-1');
});

test('sanitizeProductNumbers：正数与缺省字段不受影响', () => {
  const cleaned = sanitizeProductNumbers({
    capacityMl: 750,
    weightGrams: '22.5',
    factoryPrice: 0,
  });
  assert.equal(cleaned.capacityMl, 750);
  assert.equal(cleaned.weightGrams, 22.5);
  assert.equal(cleaned.factoryPrice, 0);
  assert.equal(cleaned.materialPrice, undefined);
});
