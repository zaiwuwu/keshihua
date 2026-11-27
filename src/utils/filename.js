/**
 * 导出文件名工具：客户名称 + 导出日期。
 * 例：张老板_2026-11-23
 */

const ILLEGAL_CHARS = /[\\/:*?"<>|\u0000-\u001f]/g;
const MAX_LENGTH = 60;

/** 清理不能出现在文件名里的字符 */
export function sanitizeFilenamePart(value) {
  return String(value ?? '')
    .replace(ILLEGAL_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, MAX_LENGTH);
}

function formatDate(date) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 生成导出用文件名（不含扩展名）。
 * @param {string} customerName 客户名称，为空时使用 fallback
 * @param {Date} [date] 导出日期，默认当前时间
 * @param {string} [fallback] 默认名称
 */
export function buildExportFilename(customerName, date = new Date(), fallback = '报价单') {
  const safeName = sanitizeFilenamePart(customerName) || fallback;
  return `${safeName}_${formatDate(date)}`;
}
