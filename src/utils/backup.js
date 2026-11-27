/**
 * 本地数据备份：格式定义与校验（纯函数，可在 Node 里测试）
 */

export const BACKUP_FORMAT = 'jiushun-quotation-backup';
export const BACKUP_VERSION = 1;

/** 备份覆盖的数据表 */
export const BACKUP_TABLES = ['products', 'materialPrice', 'quotations', 'customers', 'settings'];

const ARRAY_TABLES = BACKUP_TABLES.filter((t) => t !== 'settings');

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/** 统计各表记录数 */
export function countRecords(data = {}) {
  const counts = {};
  for (const table of BACKUP_TABLES) {
    const value = data[table];
    if (Array.isArray(value)) counts[table] = value.length;
    else if (isPlainObject(value)) counts[table] = 1; // settings 是单条记录
    else counts[table] = 0;
  }
  return counts;
}

/**
 * 生成备份内容
 * @param {object} data 形如 { products: [], quotations: [], customers: [], materialPrice: [], settings: {...} }
 * @param {Date} [exportedAt]
 */
export function buildBackupPayload(data = {}, exportedAt = new Date()) {
  const normalized = {};
  for (const table of ARRAY_TABLES) {
    normalized[table] = Array.isArray(data[table]) ? data[table] : [];
  }
  normalized.settings = Array.isArray(data.settings)
    ? data.settings
    : (isPlainObject(data.settings) ? [data.settings] : []);

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    counts: countRecords(normalized),
    data: normalized,
  };
}

/**
 * 解析备份文件文本
 * @returns {{ok: true, payload: object} | {ok: false, error: string}}
 */
export function parseBackup(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, error: '文件是空的' };
  }

  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return { ok: false, error: '不是有效的 JSON 文件' };
  }

  if (!isPlainObject(payload) || payload.format !== BACKUP_FORMAT) {
    return { ok: false, error: '这不是九顺的备份文件' };
  }

  if (!Number.isInteger(payload.version) || payload.version < 1) {
    return { ok: false, error: '备份版本无法识别' };
  }
  if (payload.version > BACKUP_VERSION) {
    return { ok: false, error: `备份版本 v${payload.version} 高于当前应用，请先升级应用` };
  }

  if (!isPlainObject(payload.data)) {
    return { ok: false, error: '备份内容缺失' };
  }

  const data = {};
  for (const table of ARRAY_TABLES) {
    const value = payload.data[table];
    if (value !== undefined && !Array.isArray(value)) {
      return { ok: false, error: `备份中的「${table}」格式不正确` };
    }
    data[table] = Array.isArray(value) ? value : [];
  }

  const settings = payload.data.settings;
  if (settings !== undefined && !Array.isArray(settings) && !isPlainObject(settings)) {
    return { ok: false, error: '备份中的「settings」格式不正确' };
  }
  data.settings = Array.isArray(settings) ? settings : (isPlainObject(settings) ? [settings] : []);

  const counts = countRecords(data);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total === 0) {
    return { ok: false, error: '备份文件里没有任何数据' };
  }

  return { ok: true, payload: { ...payload, data, counts } };
}

/** 生成备份文件名，如 九顺备份_2026-11-23.json */
export function backupFileName(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `九顺备份_${y}-${m}-${day}.json`;
}
