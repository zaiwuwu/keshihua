import { create } from 'zustand';
import db from '../db/database';
import { assignMissingQuoteNos, nextQuoteNo } from '../utils/quotationRecords';

/** 按报价单上的客户名称找到客户档案 id（找不到返回 null） */
async function resolveCustomerId(name) {
  const target = String(name ?? '').trim();
  if (!target) return null;
  const all = await db.customers.toArray();
  const c = all.find((x) => (x.customerName || '').trim() === target);
  return c ? c.id : null;
}

const useQuotationStore = create((set, get) => ({
  quotations: [],

  loadQuotations: async () => {
    let quotations = await db.quotations.orderBy('createdAt').reverse().toArray();

    // 旧报价单补编号（只会执行一次：补完后都有编号了）
    const missing = assignMissingQuoteNos(quotations);
    if (missing.length) {
      await db.transaction('rw', db.quotations, async () => {
        for (const { id, quoteNo } of missing) await db.quotations.update(id, { quoteNo });
      });
      const byId = new Map(missing.map((m) => [m.id, m.quoteNo]));
      quotations = quotations.map((q) => (byId.has(q.id) ? { ...q, quoteNo: byId.get(q.id) } : q));
    }

    set({ quotations });
  },

  /** 预览用：下一个可用编号（保存时会重新计算，以保存时为准） */
  peekNextQuoteNo: async () => {
    const all = await db.quotations.toArray();
    return nextQuoteNo(all.map((q) => q.quoteNo));
  },

  /** 新建报价单，自动分配编号。返回 { id, quoteNo } */
  saveQuotation: async (quotation) => {
    const customerId = await resolveCustomerId(quotation.customerInfo);
    const result = await db.transaction('rw', db.quotations, async () => {
      const all = await db.quotations.toArray();
      const now = new Date();
      const quoteNo = nextQuoteNo(all.map((q) => q.quoteNo), now);
      const id = await db.quotations.add({
        ...quotation,
        quoteNo,
        customerId,
        createdAt: now.toISOString(),
        status: 'draft',
      });
      return { id, quoteNo };
    });
    await get().loadQuotations();
    return result;
  },

  getQuotation: async (id) => {
    return await db.quotations.get(id);
  },

  /** 从报价记录构建编辑/复制用的初始状态（复制时调用方需删除 quotationId 和 quoteNo） */
  buildEditState: (q) => ({
    quotationId: q.id,
    quoteNo: q.quoteNo || '',
    selectedIds: (q.items || []).map(i => i.id),
    quantities: Object.fromEntries((q.items || []).map(i => [i.id, i.quantity])),
    businessInfo: { ...(q.businessInfo || {}) },
    markup: String(q.businessInfo?.markup ?? ''),
    freight: String(q.freight ?? q.businessInfo?.freight ?? ''),
    freightMethod: q.businessInfo?.freightMethod || '',
    // 预览中改过的单价
    priceOverrides: Object.fromEntries((q.items || []).filter((i) => i.priceOverridden).map((i) => [i.id, String(i.sellPrice)])),
    freightDest: q.businessInfo?.freightDest
      || (q.businessInfo?.freightProvince ? { province: q.businessInfo.freightProvince } : null),
    taxRate: String(q.taxRate ?? q.businessInfo?.taxRate ?? ''),
    preparer: q.businessInfo?.preparer || '',
  }),

  /** 更新报价单内容；编号不变，客户关联按当前客户名称重新匹配 */
  updateQuotation: async (id, data) => {
    const rest = { ...data };
    delete rest.quoteNo; // 编号一经分配不再修改
    const changes = { ...rest, updatedAt: new Date().toISOString() };
    if ('customerInfo' in rest) changes.customerId = await resolveCustomerId(rest.customerInfo);
    await db.quotations.update(id, changes);
    await get().loadQuotations();
  },

  deleteQuotation: async (id) => {
    await db.quotations.delete(id);
    await get().loadQuotations();
  },
}));

export default useQuotationStore;
