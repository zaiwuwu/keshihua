import test from 'node:test';
import assert from 'node:assert/strict';
import { amountToChinese } from '../src/utils/chineseNumber.js';

test('整数金额', () => {
  assert.equal(amountToChinese(0), '零元整');
  assert.equal(amountToChinese(1), '壹元整');
  assert.equal(amountToChinese(10), '壹拾元整');
  assert.equal(amountToChinese(100), '壹佰元整');
  assert.equal(amountToChinese(1234), '壹仟贰佰叁拾肆元整');
  assert.equal(amountToChinese(10000), '壹万元整');
  assert.equal(amountToChinese(100000), '壹拾万元整');
  assert.equal(amountToChinese(1000000), '壹佰万元整');
});

test('中间带零的整数', () => {
  assert.equal(amountToChinese(101), '壹佰零壹元整');
  assert.equal(amountToChinese(1001), '壹仟零壹元整');
  assert.equal(amountToChinese(1010), '壹仟零壹拾元整');
  assert.equal(amountToChinese(10001), '壹万零壹元整');
  assert.equal(amountToChinese(10010), '壹万零壹拾元整');
  assert.equal(amountToChinese(10500), '壹万零伍佰元整');
  assert.equal(amountToChinese(10020000), '壹仟零贰万元整');
  assert.equal(amountToChinese(100000001), '壹亿零壹元整');
  assert.equal(amountToChinese(100010000), '壹亿零壹万元整');
  assert.equal(amountToChinese(100000000), '壹亿元整');
});

test('带角分', () => {
  assert.equal(amountToChinese(1234.56), '壹仟贰佰叁拾肆元伍角陆分');
  assert.equal(amountToChinese(1234.5), '壹仟贰佰叁拾肆元伍角');
  assert.equal(amountToChinese(1234.05), '壹仟贰佰叁拾肆元零伍分');
  assert.equal(amountToChinese(0.5), '零元伍角');
  assert.equal(amountToChinese(0.05), '零元零伍分');
  assert.equal(amountToChinese(0.56), '零元伍角陆分');
  assert.equal(amountToChinese(99999.99), '玖万玖仟玖佰玖拾玖元玖角玖分');
});

test('浮点误差按分四舍五入', () => {
  assert.equal(amountToChinese(0.1 + 0.2), '零元叁角');
  assert.equal(amountToChinese(1234.565), '壹仟贰佰叁拾肆元伍角柒分');
  assert.equal(amountToChinese('1680.00'), '壹仟陆佰捌拾元整');
});

test('负数与非法输入', () => {
  assert.equal(amountToChinese(-100), '负壹佰元整');
  assert.equal(amountToChinese('abc'), '');
  assert.equal(amountToChinese(null), '');
  assert.equal(amountToChinese(undefined), '');
  assert.equal(amountToChinese(NaN), '');
});
