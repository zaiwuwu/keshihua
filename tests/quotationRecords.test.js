import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatQuoteNo, parseQuoteNo, nextQuoteNo, assignMissingQuoteNos,
  quotationsOfCustomer, customerQuoteStats,
} from '../src/utils/quotationRecords.js';

const d = new Date(2026, 10, 27, 10, 0, 0); // 2026-11-27 本地时间

test('编号格式：BJ + 日期 + 3 位流水号', () => {
  assert.equal(formatQuoteNo(d, 1), 'BJ20261127-001');
  assert.deepEqual(parseQuoteNo('BJ20261127-012'), { datePart: '20261127', seq: 12 });
  assert.equal(parseQuoteNo('随便写的'), null);
});

test('当天首单为 001，之后取当天最大流水号 + 1', () => {
  assert.equal(nextQuoteNo([], d), 'BJ20261127-001');
  assert.equal(nextQuoteNo(['BJ20261127-001', 'BJ20261127-003', 'BJ20261126-009'], d), 'BJ20261127-004');
});

test('跨天流水号重新从 001 开始', () => {
  assert.equal(nextQuoteNo(['BJ20261126-005'], d), 'BJ20261127-001');
});

test('旧报价单按创建日期和先后补编号，不和已有编号冲突', () => {
  const list = [
    { id: 3, createdAt: new Date(2026, 10, 26, 15).toISOString() },
    { id: 1, createdAt: new Date(2026, 10, 26, 9).toISOString() },
    { id: 2, createdAt: new Date(2026, 10, 26, 12).toISOString(), quoteNo: 'BJ20261126-001' },
  ];
  assert.deepEqual(assignMissingQuoteNos(list), [
    { id: 1, quoteNo: 'BJ20261126-002' },
    { id: 3, quoteNo: 'BJ20261126-003' },
  ]);
});

test('客户历史报价：有 customerId 按 id 匹配，旧数据按名称匹配，新的在前', () => {
  const customer = { id: 7, customerName: '张老板' };
  const qs = [
    { id: 1, customerInfo: '张老板', createdAt: '2026-11-01T00:00:00Z', totalAmount: 100 },
    { id: 2, customerInfo: '张老板（改名前）', customerId: 7, createdAt: '2026-11-20T00:00:00Z', totalAmount: 50 },
    { id: 3, customerInfo: '张老板', customerId: 8, createdAt: '2026-11-21T00:00:00Z' }, // 同名的另一个客户
    { id: 4, customerInfo: '李总', createdAt: '2026-11-22T00:00:00Z' },
  ];
  assert.deepEqual(quotationsOfCustomer(qs, customer).map((q) => q.id), [2, 1]);
  assert.deepEqual(customerQuoteStats(qs, customer), { count: 2, total: 150, lastAt: '2026-11-20T00:00:00Z' });
});
