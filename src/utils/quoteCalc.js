/**
 * 报价单金额计算（纯函数，便于单元测试）。
 *
 * 口径：
 *   运费计入小计：小计 = 产品金额 + 运费
 *   税额按小计（含运费）计算：税额 = 小计 × 税率
 *   合计 = 小计 + 税额
 */

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function toNumber(value) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function calcQuotationTotals(itemsTotal, freight, taxRate) {
  const productsTotal = round2(toNumber(itemsTotal));
  const freightAmount = round2(toNumber(freight));
  const rate = toNumber(taxRate);

  const subtotal = round2(productsTotal + freightAmount);
  const taxAmount = round2(subtotal * rate / 100);
  const total = round2(subtotal + taxAmount);

  return {
    productsTotal,
    freight: freightAmount,
    taxRate: rate,
    subtotal,
    taxAmount,
    total,
  };
}
