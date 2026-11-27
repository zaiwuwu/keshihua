import { create } from 'zustand';
import db from '../db/database';
import useProductStore from './productStore';
import { calcPricePerGram, calcFactoryPrice } from '../utils/priceEngine';

/**
 * 计价模式：
 *   'default' —— 使用导入 Excel 的出厂价报价
 *   'custom'  —— 按「每克料价 × 成套克重 × 规格系数」重新核算出厂价后报价
 *
 * 模式持久化在 settings 表（id=1），刷新页面不会丢失。
 */
const MODE_KEY = 'pricingMode';

async function readStoredMode() {
  const row = await db.settings.get(1);
  return row?.[MODE_KEY] === 'custom' ? 'custom' : 'default';
}

async function writeStoredMode(mode) {
  const row = await db.settings.get(1);
  if (row) {
    await db.settings.update(1, { [MODE_KEY]: mode });
  } else {
    await db.settings.put({ id: 1, [MODE_KEY]: mode });
  }
}

const usePriceStore = create((set, get) => ({
  currentPrice: null,
  priceHistory: [],
  pricingMode: 'default',
  /** 最近一次批量核算的结果：{ updated, skipped, at } */
  lastApply: null,

  loadPrice: async () => {
    const all = await db.materialPrice.orderBy('updatedAt').reverse().toArray();
    const storedMode = await readStoredMode();
    set({ currentPrice: all[0] || null, priceHistory: all, pricingMode: storedMode });
  },

  /**
   * 录入当日聚丙烯均价（元/吨）。
   * 若当前处于料价核算模式，会自动重算全部产品出厂价，
   * 保证报价单拿到的永远是最新料价算出来的价格。
   */
  setPrice: async (marketPricePerTon) => {
    // 每日料价不允许为负数（也不允许为 0 / 非数字）
    const perTon = typeof marketPricePerTon === 'number'
      ? marketPricePerTon
      : parseFloat(marketPricePerTon);
    if (!Number.isFinite(perTon) || perTon <= 0) return null;

    const pricePerGram = calcPricePerGram(perTon);
    if (!pricePerGram) return null;

    const record = {
      marketPricePerTon: perTon,
      pricePerGram,
      updatedAt: new Date().toISOString(),
      source: 'manual',
    };
    await db.materialPrice.add(record);
    set({ currentPrice: record });
    await get().loadPrice();

    if (get().pricingMode === 'custom') {
      await get().applyCustomPrices();
    }
    return record;
  },

  /**
   * 切换计价模式，并立即落库：
   *   -> 'custom'  核算全部产品出厂价并写入产品表
   *   -> 'default' 还原为导入的原始出厂价
   * 返回本次批量核算结果（切到 default 时为 null）。
   */
  setPricingMode: async (mode) => {
    if (mode === get().pricingMode) return get().lastApply;

    let result = null;
    if (mode === 'custom') {
      result = await get().applyCustomPrices();
    } else {
      await get().resetToDefaultPrices();
    }

    set({ pricingMode: mode });
    await writeStoredMode(mode);
    return result;
  },

  /**
   * 用料价核算全部产品的出厂价并写回产品表。
   * - 缺少克重或料价的产品会被跳过（保持原价），不会写入 0 / NaN
   * - 首次核算时备份原始出厂价，供切回默认模式还原
   */
  applyCustomPrices: async () => {
    const { currentPrice } = get();
    if (!currentPrice) return { updated: 0, skipped: 0 };

    const allProducts = await db.products.toArray();
    const pricePerGram = currentPrice.pricePerGram;
    const now = new Date().toISOString();
    let updated = 0;
    let skipped = 0;

    await db.transaction('rw', db.products, async () => {
      for (const p of allProducts) {
        const factoryPrice = calcFactoryPrice(pricePerGram, p.weightGrams, p.spec);
        if (factoryPrice === null) {
          skipped += 1;
          continue;
        }

        const updates = {
          materialPrice: pricePerGram,
          factoryPrice,
          updatedAt: now,
        };
        // 只备份一次，避免把核算后的价格当成原始价覆盖掉
        if (p.originalFactoryPrice === undefined || p.originalFactoryPrice === null) {
          updates.originalFactoryPrice = p.factoryPrice ?? 0;
        }
        await db.products.update(p.id, updates);
        updated += 1;
      }
    });

    await useProductStore.getState().loadProducts();
    const result = { updated, skipped, at: now };
    set({ lastApply: result });
    return result;
  },

  /** 恢复默认：把出厂价还原为导入 Excel 的原始值 */
  resetToDefaultPrices: async () => {
    const allProducts = await db.products.toArray();
    const now = new Date().toISOString();
    let restored = 0;

    await db.transaction('rw', db.products, async () => {
      for (const p of allProducts) {
        if (p.originalFactoryPrice === undefined || p.originalFactoryPrice === null) continue;
        await db.products.update(p.id, {
          factoryPrice: p.originalFactoryPrice,
          updatedAt: now,
        });
        restored += 1;
      }
    });

    await useProductStore.getState().loadProducts();
    return { updated: restored, skipped: 0, at: now };
  },

  /** 兼容旧调用：等同于重新核算一次 */
  batchUpdateProductPrices: async () => get().applyCustomPrices(),
}));

export default usePriceStore;
