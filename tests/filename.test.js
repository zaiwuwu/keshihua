import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeFilenamePart, buildExportFilename } from '../src/utils/filename.js';

test('客户名 + 日期', () => {
  const d = new Date(2026, 10, 23); // 2026-11-23
  assert.equal(buildExportFilename('张老板', d), '张老板_2026-11-23');
  assert.equal(buildExportFilename('天津市鑫淼家联塑料制品有限公司', d), '天津市鑫淼家联塑料制品有限公司_2026-11-23');
});

test('日期补零', () => {
  assert.equal(buildExportFilename('李四', new Date(2026, 0, 5)), '李四_2026-01-05');
  assert.equal(buildExportFilename('李四', new Date(2026, 9, 31)), '李四_2026-10-31');
});

test('客户名为空时使用默认名', () => {
  const d = new Date(2026, 10, 23);
  assert.equal(buildExportFilename('', d), '报价单_2026-11-23');
  assert.equal(buildExportFilename('   ', d), '报价单_2026-11-23');
  assert.equal(buildExportFilename(null, d), '报价单_2026-11-23');
  assert.equal(buildExportFilename(undefined, d), '报价单_2026-11-23');
});

test('去掉文件名非法字符', () => {
  const d = new Date(2026, 10, 23);
  assert.equal(buildExportFilename('王/五:张三*?', d), '王五张三_2026-11-23');
  assert.equal(buildExportFilename('a\\b|c"d<e>f', d), 'abcdef_2026-11-23');
});

test('压缩连续空白并去掉首尾点号', () => {
  const d = new Date(2026, 10, 23);
  assert.equal(buildExportFilename('  张   老板  ', d), '张 老板_2026-11-23');
  assert.equal(buildExportFilename('...客户...', d), '客户_2026-11-23');
});

test('超长客户名截断到 60 字', () => {
  const long = '客'.repeat(100);
  const name = buildExportFilename(long, new Date(2026, 10, 23));
  assert.equal(name.split('_')[0].length, 60);
});

test('非法日期回退到当前日期', () => {
  const name = buildExportFilename('客户', new Date('not-a-date'));
  assert.match(name, /^客户_\d{4}-\d{2}-\d{2}$/);
});

test('sanitizeFilenamePart 单独使用', () => {
  assert.equal(sanitizeFilenamePart('  a/b  '), 'ab');
  assert.equal(sanitizeFilenamePart(null), '');
});
