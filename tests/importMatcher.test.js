import test from 'node:test';
import assert from 'node:assert/strict';
import { matchImportedRows, buildImportChanges, parseBoxSizeText } from '../src/utils/importMatcher.js';

const existing = [
  { id: 1, name: '750ml 餐盒', category: '餐盒', capacityMl: 750, spec: '1' },
  { id: 2, name: '1000ml 餐盒', category: '餐盒', capacityMl: 1000, spec: '1' },
  { id: 3, name: '汤碗', category: '碗类', capacityMl: 500, spec: '1' },
  { id: 4, name: '汤碗', category: '碗类', capacityMl: 750, spec: '1' },
];

test('按名称匹配已有产品（忽略空格与大小写）', () => {
  const { matches, unmatched } = matchImportedRows(existing, [
    { name: '750ml餐盒', materialPrice: 0.008, factoryPrice: 0.2 },
    { name: ' 汤碗 ', capacityMl: 500, materialPrice: 0.01, factoryPrice: 0.3 },
  ]);

  assert.equal(unmatched.length, 0);
  assert.equal(matches.length, 2);
  const ids = matches.map((m) => m.product.id).sort();
  assert.deepEqual(ids, [1, 3]);
});

test('同名产品用容量消除歧义', () => {
  const { matches } = matchImportedRows(existing, [
    { name: '汤碗', capacityMl: 750, materialPrice: 0.01, factoryPrice: 0.35 },
  ]);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].product.id, 4);
});

test('同名产品用分类消除歧义', () => {
  const { matches } = matchImportedRows(existing, [
    { name: '汤碗', category: '碗类', materialPrice: 0.01, factoryPrice: 0.35 },
  ]);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].product.id, 3);
});

test('系统中不存在的产品记为未找到，不会被新建', () => {
  const { matches, unmatched } = matchImportedRows(existing, [
    { name: '不存在的餐盒', materialPrice: 0.01, factoryPrice: 0.5 },
  ]);
  assert.equal(matches.length, 0);
  assert.equal(unmatched.length, 1);
  assert.equal(unmatched[0].row.name, '不存在的餐盒');
});

test('重复行命中同一产品时只保留最后一次更新', () => {
  const { matches, rowResults } = matchImportedRows(existing, [
    { name: '750ml餐盒', materialPrice: 0.008, factoryPrice: 0.2 },
    { name: '750ml餐盒', materialPrice: 0.009, factoryPrice: 0.22 },
  ]);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].row.factoryPrice, 0.22);
  assert.equal(rowResults.length, 2);
  assert.equal(rowResults.every((r) => r.product), true);
});

test('空名称行不会匹配任何产品', () => {
  const { matches, unmatched } = matchImportedRows(existing, [
    { name: '', materialPrice: 0.01, factoryPrice: 0.5 },
  ]);
  assert.equal(matches.length, 0);
  assert.equal(unmatched.length, 1);
});

test('箱规毫米文本换算成厘米', () => {
  assert.deepEqual(parseBoxSizeText('525*242*370'), { length: 52.5, width: 24.2, height: 37 });
  assert.deepEqual(parseBoxSizeText('49×47×30'), { length: 49, width: 47, height: 30 });
  assert.equal(parseBoxSizeText(''), null);
  assert.equal(parseBoxSizeText('525*242'), null);
});

test('导入行同时更新价格和箱规（含 pack 尺寸）', () => {
  assert.deepEqual(buildImportChanges({ factoryPrice: 63, boxSize: '525*242*370' }), {
    factoryPrice: 63, originalFactoryPrice: 63,
    boxSize: '525*242*370', packLength: 52.5, packWidth: 24.2, packHeight: 37,
  });
});

test('只有箱规没有价格时仅更新箱规，不动价格', () => {
  const c = buildImportChanges({ factoryPrice: 0, boxSize: '485*255*410' });
  assert.equal(c.factoryPrice, undefined);
  assert.equal(c.packHeight, 41);
});

test('价格和箱规都为空时不更新', () => {
  assert.equal(buildImportChanges({ factoryPrice: '', boxSize: '' }), null);
});
