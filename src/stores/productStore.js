import { create } from 'zustand';
import db from '../db/database';
import { sanitizeProductNumbers, toNonNegativeNumber } from '../utils/numeric';
import { matchImportedRows, buildImportChanges } from '../utils/importMatcher';

/**
 * 兼容早期版本写入 IndexedDB 的脏数据：
 * - 数字字段可能是字符串（如 "0.15"），统一转成数字，避免报价时 `string + number`
 *   导致 `toFixed is not a function` 崩溃；
 * - 分类 / 名称缺失时补空串，避免 `undefined.toLowerCase()` 报错。
 */
function normalizeProduct(product) {
  const cleaned = sanitizeProductNumbers(product);
  return {
    ...cleaned,
    category: typeof cleaned.category === 'string' ? cleaned.category : '',
    name: typeof cleaned.name === 'string' ? cleaned.name : '',
    spec: cleaned.spec === null || cleaned.spec === undefined ? '' : String(cleaned.spec),
    color: cleaned.color === null || cleaned.color === undefined ? '' : String(cleaned.color),
    boxSize: cleaned.boxSize === null || cleaned.boxSize === undefined ? '' : String(cleaned.boxSize),
  };
}

const useProductStore = create((set, get) => ({
  products: [],
  loading: false,

  loadProducts: async () => {
    set({ loading: true });
    const rows = await db.products.toArray();
    set({ products: rows.map(normalizeProduct), loading: false });
  },

  addProduct: async (product) => {
    const id = await db.products.add({
      ...sanitizeProductNumbers(product),
      updatedAt: new Date().toISOString(),
    });
    await get().loadProducts();
    return id;
  },

  addProducts: async (items) => {
    const now = new Date().toISOString();
    const enriched = items.map(p => ({ ...sanitizeProductNumbers(p), updatedAt: now }));
    const ids = await db.products.bulkAdd(enriched, { allKeys: true });
    await get().loadProducts();
    return ids;
  },

  updateProduct: async (id, changes) => {
    await db.products.update(id, {
      ...sanitizeProductNumbers(changes),
      updatedAt: new Date().toISOString(),
    });
    await get().loadProducts();
  },

  /** 批量更新选中产品：分类 / 当日料价 / 出厂价（可再按百分比调整） */
  batchUpdateProducts: async (ids, { category, materialPrice, factoryPrice, priceAdjustPercent } = {}) => {
    const idSet = new Set(ids || []);
    if (idSet.size === 0) return 0;

    const targets = (await db.products.bulkGet([...idSet])).filter(Boolean);
    const now = new Date().toISOString();

    const hasMaterial = materialPrice !== undefined && materialPrice !== null && materialPrice !== '';
    const hasFactory = factoryPrice !== undefined && factoryPrice !== null && factoryPrice !== '';
    const percentValue = Number(priceAdjustPercent);
    const hasPercent = priceAdjustPercent !== undefined && priceAdjustPercent !== null
      && priceAdjustPercent !== '' && Number.isFinite(percentValue) && percentValue !== 0;

    let updated = 0;
    await db.transaction('rw', db.products, async () => {
      for (const product of targets) {
        const changes = {};

        if (category) changes.category = category;
        if (hasMaterial) changes.materialPrice = toNonNegativeNumber(materialPrice);

        if (hasFactory || hasPercent) {
          let nextPrice = hasFactory
            ? toNonNegativeNumber(factoryPrice)
            : Number(product.factoryPrice) || 0;
          if (hasPercent) nextPrice *= (1 + percentValue / 100);
          changes.factoryPrice = Math.round(Math.max(0, nextPrice) * 100) / 100;
        }

        if (Object.keys(changes).length === 0) continue;
        await db.products.update(product.id, { ...changes, updatedAt: now });
        updated += 1;
      }
    });

    await get().loadProducts();
    return updated;
  },

  /**
   * 从导入的新报价单批量更新已有产品的价格。
   * 只按名称匹配已有产品并更新 当日料价 / 出厂价 / 原始出厂价，
   * 匹配不到的行直接忽略 —— 不会新建任何产品。
   */
  updatePricesFromImport: async (rows) => {
    const existing = await db.products.toArray();
    const { matches, unmatched } = matchImportedRows(existing, rows);
    const now = new Date().toISOString();
    let updated = 0;
    let skipped = 0;
    let boxUpdated = 0;

    await db.transaction('rw', db.products, async () => {
      for (const { product, row } of matches) {
        const changes = buildImportChanges(row);
        // 价格和箱规都为空的匹配行不做任何修改，避免把已有数据清零
        if (!changes) {
          skipped += 1;
          continue;
        }
        changes.updatedAt = now;
        if (changes.boxSize) boxUpdated += 1;

        await db.products.update(product.id, changes);
        updated += 1;
      }
    });

    await get().loadProducts();
    return {
      updated,
      boxUpdated,
      skipped,
      unmatched: unmatched.length,
      unmatchedNames: unmatched.map(({ row }) => row.name).filter(Boolean),
    };
  },

  deleteProducts: async (ids) => {
    await db.products.bulkDelete(ids);
    await get().loadProducts();
  },

  deleteAllProducts: async () => {
    await db.products.clear();
    set({ products: [] });
  },

  getCategories: () => {
    const cats = new Set(get().products.map(p => p.category).filter(Boolean));
    return [...cats];
  },
}));

export default useProductStore;
