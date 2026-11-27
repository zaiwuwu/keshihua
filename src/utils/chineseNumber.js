/**
 * 人民币金额转大写（用于报价单合计金额）。
 *
 * 规则按国内财务习惯：
 *   1234.56 → 壹仟贰佰叁拾肆元伍角陆分
 *   10000   → 壹万元整
 *   0.05    → 零元零伍分
 */

const DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const SMALL_UNITS = ['', '拾', '佰', '仟'];
const BIG_UNITS = ['', '万', '亿', '万亿'];

/** 0 <= n < 10000 的四位一节转大写 */
function sectionToChinese(section) {
  if (section === 0) return '';

  const digits = String(section).padStart(4, '0');
  let out = '';
  let pendingZero = false;

  for (let i = 0; i < 4; i += 1) {
    const d = Number(digits[i]);
    const pos = 3 - i;
    if (d === 0) {
      if (out) pendingZero = true;
      continue;
    }
    if (pendingZero) {
      out += DIGITS[0];
      pendingZero = false;
    }
    out += DIGITS[d] + SMALL_UNITS[pos];
  }
  return out;
}

/** 非负整数转大写 */
function integerToChinese(value) {
  if (value === 0) return DIGITS[0];

  const sections = [];
  let rest = value;
  while (rest > 0) {
    sections.unshift(rest % 10000);
    rest = Math.floor(rest / 10000);
  }
  if (sections.length > BIG_UNITS.length) return null;

  let out = '';
  let pendingZero = false;
  const lastIndex = sections.length - 1;

  for (let i = 0; i < sections.length; i += 1) {
    const section = sections[i];
    const bigUnit = BIG_UNITS[lastIndex - i];

    if (section === 0) {
      pendingZero = out !== '';
      continue;
    }
    // 非最高位且不足四位时补「零」，如 10001 → 壹万零壹
    if (out && (pendingZero || section < 1000)) out += DIGITS[0];

    out += sectionToChinese(section) + bigUnit;
    pendingZero = false;
  }
  return out;
}

/**
 * 金额转大写。
 * @param {number|string} amount 金额（元），保留到分
 * @returns {string} 大写金额；无法解析时返回空字符串
 */
export function amountToChinese(amount) {
  const n = typeof amount === 'number' ? amount : parseFloat(amount);
  if (!Number.isFinite(n)) return '';

  const negative = n < 0;
  const totalCents = Math.round(Math.abs(n) * 100);
  const yuan = Math.floor(totalCents / 100);
  const jiao = Math.floor((totalCents % 100) / 10);
  const fen = totalCents % 10;

  const integerText = integerToChinese(yuan);
  if (integerText === null) return '';

  let result = integerText + '元';
  if (jiao === 0 && fen === 0) {
    result += '整';
  } else {
    if (jiao > 0) {
      result += DIGITS[jiao] + '角';
    } else if (fen > 0) {
      result += DIGITS[0]; // 角为零、分不为零 → 零几分的「零」
    }
    if (fen > 0) result += DIGITS[fen] + '分';
  }

  return (negative ? '负' : '') + result;
}
