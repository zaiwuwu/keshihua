import { create } from 'zustand';
import db from '../db/database';

/** 客户等级，用于后续做专属折扣 */
export const CUSTOMER_LEVELS = ['VIP大客户', '长期老客户', '新客户', '散客'];

function normalize(customer) {
  return {
    customerName: (customer.customerName || '').trim(),
    contactPerson: (customer.contactPerson || '').trim(),
    customerPhone: (customer.customerPhone || '').trim(),
    address: (customer.address || '').trim(),
    paymentTerms: (customer.paymentTerms || '').trim(),
    remarks: (customer.remarks || '').trim(),
    level: customer.level || '新客户',
    discount: Number.isFinite(Number(customer.discount)) ? Number(customer.discount) : 100,
  };
}

const useCustomerStore = create((set, get) => ({
  customers: [],

  loadCustomers: async () => {
    const list = await db.customers.toArray();
    list.sort((a, b) => (a.customerName || '').localeCompare(b.customerName || '', 'zh-CN'));
    set({ customers: list });
  },

  /** 按名称查客户（名称做 trim 比较） */
  findByName: (name) => {
    const target = (name || '').trim();
    if (!target) return null;
    const list = get().customers.length ? get().customers : [];
    return list.find((c) => (c.customerName || '').trim() === target) || null;
  },

  addCustomer: async (customer) => {
    const record = normalize(customer);
    if (!record.customerName) return null;
    const id = await db.customers.add({
      ...record,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await get().loadCustomers();
    return id;
  },

  /**
   * 新增或按名称更新：报价页里反复「保存为客户」不会产生重复记录。
   */
  saveCustomer: async (customer) => {
    const record = normalize(customer);
    if (!record.customerName) return null;

    const all = await db.customers.toArray();
    const existing = all.find((c) => (c.customerName || '').trim() === record.customerName);

    if (existing) {
      await db.customers.update(existing.id, { ...record, updatedAt: new Date().toISOString() });
      await get().loadCustomers();
      return existing.id;
    }
    return get().addCustomer(record);
  },

  updateCustomer: async (id, changes) => {
    const before = await db.customers.get(id);
    const oldName = (before?.customerName || '').trim();
    const newName = (changes.customerName ?? oldName).trim();
    // 改名前，把按旧名称关联的历史报价单绑定到客户 id，改名后历史报价不丢失
    if (oldName && newName !== oldName) {
      await db.quotations
        .filter((q) => q.customerId == null
          && (q.customerInfo || q.businessInfo?.customerName || '').trim() === oldName)
        .modify({ customerId: id });
    }
    await db.customers.update(id, { ...changes, updatedAt: new Date().toISOString() });
    await get().loadCustomers();
  },

  deleteCustomer: async (id) => {
    await db.customers.delete(id);
    await get().loadCustomers();
  },
}));

export default useCustomerStore;
