/**
 * 报价单编号 + 客户历史报价匹配（纯函数，便于单元测试）。
 *
 * 编号格式：BJ + 年月日 + '-' + 当日流水号（3 位），如 BJ20261127-001。
 * 流水号按「当天已有编号的最大值 + 1」生成，删除报价单后不会重复使用更早的号。
 */

export const QUOTE_NO_PREFIX = 'BJ';

function toDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

/** 日期部分：20261127（本地时间） */
export function quoteNoDatePart(value) {
  const d = toDate(value);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}${m}${day}`;
}

export function formatQuoteNo(date, seq) {
  return `${QUOTE_NO_PREFIX}${quoteNoDatePart(date)}-${String(seq).padStart(3, '0')}`;
}

/** 解析编号 → { datePart, seq }，格式不符返回 null */
export function parseQuoteNo(no) {
  const m = new RegExp(`^${QUOTE_NO_PREFIX}(\\d{8})-(\\d+)$`).exec(String(no ?? '').trim());
  return m ? { datePart: m[1], seq: parseInt(m[2], 10) } : null;
}

/** 根据已有编号生成指定日期的下一个编号 */
export function nextQuoteNo(existingNos, date = new Date()) {
  const datePart = quoteNoDatePart(date);
  let max = 0;
  for (const no of existingNos || []) {
    const p = parseQuoteNo(no);
    if (p && p.datePart === datePart && p.seq > max) max = p.seq;
  }
  return formatQuoteNo(date, max + 1);
}

/**
 * 给没有编号的旧报价单补编号：按创建时间先后、以各自创建日期编号，
 * 不与已有编号冲突。返回 [{ id, quoteNo }]。
 */
export function assignMissingQuoteNos(quotations) {
  const list = quotations || [];
  const used = list.map((q) => q.quoteNo).filter(Boolean);
  const missing = list
    .filter((q) => !q.quoteNo)
    .sort((a, b) => String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')) || (a.id ?? 0) - (b.id ?? 0));

  const result = [];
  for (const q of missing) {
    const quoteNo = nextQuoteNo(used, q.createdAt || new Date());
    used.push(quoteNo);
    result.push({ id: q.id, quoteNo });
  }
  return result;
}

const normName = (v) => String(v ?? '').trim();

/** 报价单上的客户名称（兼容旧数据字段） */
export function quotationCustomerName(q) {
  return normName(q?.customerInfo || q?.businessInfo?.customerName);
}

/**
 * 某客户的历史报价（新→旧）：
 *   - 报价单记录了 customerId 时按 id 匹配（客户改名后仍能找到）；
 *   - 旧报价单没有 customerId，按客户名称匹配。
 */
export function quotationsOfCustomer(quotations, customer) {
  if (!customer) return [];
  const name = normName(customer.customerName);
  return (quotations || [])
    .filter((q) => (q.customerId != null
      ? q.customerId === customer.id
      : !!name && quotationCustomerName(q) === name))
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
}

/** 客户报价统计：次数 / 累计金额 / 最近报价时间 */
export function customerQuoteStats(quotations, customer) {
  const list = quotationsOfCustomer(quotations, customer);
  return {
    count: list.length,
    total: list.reduce((s, q) => s + (Number(q.totalAmount) || 0), 0),
    lastAt: list[0]?.createdAt || '',
  };
}
