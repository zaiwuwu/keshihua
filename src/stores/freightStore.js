import { create } from 'zustand';
import db from '../db/database';
import anengRates from '../data/anengRates.js';
import zhongtongRates from '../data/zhongtongRates.js';

const SETTINGS_KEY = 'freightConfig';

/** 首次使用时的默认运价配置：安能按报价单内置，快递待填写 */
export function defaultFreightConfig() {
  return {
    aneng: {
      carrier: anengRates.carrier,
      source: anengRates.source,
      generatedAt: anengRates.generatedAt,
      provinces: anengRates.provinces.map((p) => ({ ...p })),
    },
    express: {
      ...zhongtongRates,
      bands: [...zhongtongRates.bands],
      surcharges: { ...zhongtongRates.surcharges },
      provinces: zhongtongRates.provinces.map((p) => ({ ...p })),
    },
  };
}

function parse(raw) {
  try {
    const c = JSON.parse(raw);
    if (c && c.aneng && c.express) return c;
  } catch { /* 忽略损坏数据，回退默认 */ }
  return null;
}

const useFreightStore = create((set, get) => ({
  config: null,

  loadConfig: async () => {
    const s = await db.settings.get(1);
    const parsed = s?.[SETTINGS_KEY] ? parse(s[SETTINGS_KEY]) : null;
    let config = parsed || defaultFreightConfig();
    // 迁移旧版快递结构（firstPrice/additionalPrice 或缺少 bands）→ 采用新版中通默认
    const oldExpress = !Array.isArray(config.express?.bands) ||
      config.express.bands.length !== zhongtongRates.bands.length || // 旧版 5 档 → 新版 6 档
      (config.express.provinces || []).some((p) => p && 'firstPrice' in p);
    if (oldExpress) {
      config = { ...config, express: defaultFreightConfig().express };
    }
    set({ config });
  },

  saveConfig: async (next) => {
    const merged = { ...(get().config || defaultFreightConfig()), ...next };
    const existing = await db.settings.get(1);
    if (existing) {
      await db.settings.update(1, { [SETTINGS_KEY]: JSON.stringify(merged) });
    } else {
      await db.settings.put({ id: 1, [SETTINGS_KEY]: JSON.stringify(merged) });
    }
    set({ config: merged });
  },

  /** 重置为默认（安能内置 + 快递清空） */
  resetConfig: async () => {
    const def = defaultFreightConfig();
    const existing = await db.settings.get(1);
    if (existing) {
      await db.settings.update(1, { [SETTINGS_KEY]: JSON.stringify(def) });
    } else {
      await db.settings.put({ id: 1, [SETTINGS_KEY]: JSON.stringify(def) });
    }
    set({ config: def });
  },
}));

export default useFreightStore;
