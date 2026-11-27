import test from 'node:test';
import assert from 'node:assert/strict';
import { calcQuotationTotals } from '../src/utils/quoteCalc.js';

test('税额按「产品金额 + 运费」的小计计算', () => {
  const r = calcQuotationTotals(1000, 100, 13);
  assert.equal(r.subtotal, 1100);
  assert.equal(r.taxAmount, 143);
  assert.equal(r.total, 1243);
});

test('无运费时小计等于产品金额', () => {
  const r = calcQuotationTotals(1000, 0, 6);
  assert.equal(r.subtotal, 1000);
  assert.equal(r.taxAmount, 60);
  assert.equal(r.total, 1060);
});

test('金额按分四舍五入', () => {
  const r = calcQuotationTotals(999.99, 0.01, 13);
  assert.equal(r.subtotal, 1000);
  assert.equal(r.taxAmount, 130);
  assert.equal(r.total, 1130);
});

test('无税率时合计 = 小计', () => {
  const r = calcQuotationTotals(1888.88, 50, 0);
  assert.equal(r.subtotal, 1938.88);
  assert.equal(r.taxAmount, 0);
  assert.equal(r.total, 1938.88);
});

test('非法 / 负数输入按 0 处理', () => {
  const r = calcQuotationTotals('abc', -10, -5);
  assert.equal(r.productsTotal, 0);
  assert.equal(r.freight, 0);
  assert.equal(r.taxRate, 0);
  assert.equal(r.subtotal, 0);
  assert.equal(r.taxAmount, 0);
  assert.equal(r.total, 0);
});
