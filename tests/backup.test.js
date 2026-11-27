import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_FORMAT,
  buildBackupPayload,
  parseBackup,
  countRecords,
  backupFileName,
} from '../src/utils/backup.js';

const sample = {
  products: [{ id: 1, name: '400方' }, { id: 2, name: '500方' }],
  quotations: [{ id: 1, totalAmount: 100 }],
  customers: [{ id: 1, customerName: '张老板' }],
  materialPrice: [{ id: 1, pricePerGram: 0.0075 }],
  settings: { id: 1, pricingMode: 'custom' },
};

test('生成的备份包含格式标识、版本、时间和各表记录', () => {
  const at = new Date('2026-11-23T08:00:00.000Z');
  const payload = buildBackupPayload(sample, at);

  assert.equal(payload.format, BACKUP_FORMAT);
  assert.equal(payload.version, 1);
  assert.equal(payload.exportedAt, at.toISOString());
  assert.deepEqual(payload.counts, {
    products: 2, materialPrice: 1, quotations: 1, customers: 1, settings: 1,
  });
  assert.equal(payload.data.products.length, 2);
});

test('settings 单条记录会被规范成数组', () => {
  const payload = buildBackupPayload(sample);
  assert.ok(Array.isArray(payload.data.settings));
  assert.equal(payload.data.settings[0].pricingMode, 'custom');
});

test('缺表时补空数组，不会报错', () => {
  const payload = buildBackupPayload({ products: [{ id: 1 }] });
  assert.equal(payload.data.quotations.length, 0);
  assert.equal(payload.data.settings.length, 0);
  assert.equal(payload.counts.products, 1);
});

test('导出的备份能原样解析回来', () => {
  const payload = buildBackupPayload(sample);
  const result = parseBackup(JSON.stringify(payload));

  assert.equal(result.ok, true);
  assert.equal(result.payload.data.products.length, 2);
  assert.equal(result.payload.counts.customers, 1);
});

test('空文本和非法 JSON 被拒绝', () => {
  assert.equal(parseBackup('').ok, false);
  assert.equal(parseBackup('   ').ok, false);
  assert.equal(parseBackup('not json').ok, false);
  assert.match(parseBackup('not json').error, /JSON/);
});

test('非备份文件被拒绝', () => {
  const r1 = parseBackup(JSON.stringify({ hello: 'world' }));
  assert.equal(r1.ok, false);
  assert.match(r1.error, /九顺/);

  const r2 = parseBackup(JSON.stringify({ format: 'other-app', version: 1, data: {} }));
  assert.equal(r2.ok, false);
});

test('版本高于当前应用时被拒绝', () => {
  const payload = buildBackupPayload(sample);
  payload.version = 99;
  const result = parseBackup(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.match(result.error, /升级/);
});

test('表格式错误时被拒绝', () => {
  const payload = buildBackupPayload(sample);
  payload.data.products = 'oops';
  const result = parseBackup(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.match(result.error, /products/);
});

test('没有任何数据的备份被拒绝', () => {
  const payload = buildBackupPayload({});
  const result = parseBackup(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.match(result.error, /没有任何数据/);
});

test('countRecords 处理各种输入', () => {
  assert.deepEqual(countRecords({}), {
    products: 0, materialPrice: 0, quotations: 0, customers: 0, settings: 0,
  });
  assert.equal(countRecords({ settings: { id: 1 } }).settings, 1);
  assert.equal(countRecords({ products: [] }).products, 0);
});

test('备份文件名带日期', () => {
  assert.equal(backupFileName(new Date(2026, 10, 23)), '九顺备份_2026-11-23.json');
  assert.equal(backupFileName(new Date(2026, 0, 5)), '九顺备份_2026-01-05.json');
  assert.match(backupFileName(new Date('bad')), /^九顺备份_\d{4}-\d{2}-\d{2}\.json$/);
});
