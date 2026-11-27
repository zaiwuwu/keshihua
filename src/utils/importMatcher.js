/**
 * 导入价格更新时的产品匹配（纯函数，便于单元测试）。
 *
 * 规则：
 *   - 以「产品名称」为匹配主键（忽略首尾/中间空格与大小写）；
 *   - 同名产品有多条时，依次用 分类 → 容量 → 规格 缩小范围；
 *   - 仍未匹配到已有产品的行记为「未找到」，更新时直接忽略，绝不新建产品；
 *   - 同一个已有产品被多行命中时，以最后一行价格为准。
 */

const normText = (value) => String(value ?? '').trim().replace(/\s+/g, '').toLowerCase();
const plainText = (value) => String(value ?? '').trim();
const num = (value) => {
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

export function matchImportedRows(existingProducts, importedRows) {
  const byName = new Map();
  for (const product of existingProducts || []) {
    const key = normText(product?.name);
    if (!key) continue;
    const list = byName.get(key);
    if (list) list.push(product);
    else byName.set(key, [product]);
  }

  const matched = new Map(); // productId -> { product, row, index }
  const unmatched = [];
  const rowResults = [];

  (importedRows || []).forEach((row, index) => {
    const candidates = byName.get(normText(row?.name));
    if (!candidates || candidates.length === 0) {
      unmatched.push({ row, index });
      rowResults.push({ row, index, product: null });
      return;
    }

    let pool = candidates;

    if (pool.length > 1) {
      const category = plainText(row.category);
      if (category) {
        const matchedByCategory = pool.filter((p) => plainText(p.category) === category);
        if (matchedByCategory.length) pool = matchedByCategory;
      }
    }

    if (pool.length > 1) {
      const capacity = num(row.capacityMl);
      const matchedByCapacity = pool.filter((p) => num(p.capacityMl) === capacity);
      if (matchedByCapacity.length) pool = matchedByCapacity;
    }

    if (pool.length > 1) {
      const spec = plainText(row.spec);
      const matchedBySpec = pool.filter((p) => plainText(p.spec) === spec);
      if (matchedBySpec.length) pool = matchedBySpec;
    }

    rowResults.push({ row, index, product: pool[0] });
    matched.set(pool[0].id, { product: pool[0], row, index });
  });

  return { matches: [...matched.values()], unmatched, rowResults };
}

/**
 * 根据导入行生成要写入已有产品的字段（纯函数）。
 *   - 价格：只在表格中 > 0 时覆盖，空价格保留原价；
 *   - 箱规尺寸：表格中能解析出三边时覆盖 boxSize，并同步换算 packLength/Width/Height（cm），
 *     因为方数/运费计算优先读 pack*，不同步会继续用旧尺寸；为空或无法解析则保留原尺寸。
 * 返回 null 表示该行没有可更新的内容。
 */
export function buildImportChanges(row) {
  const changes = {};
  const materialPrice = Math.max(0, num(row?.materialPrice));
  const factoryPrice = Math.max(0, num(row?.factoryPrice));
  if (materialPrice > 0) changes.materialPrice = materialPrice;
  if (factoryPrice > 0) {
    changes.factoryPrice = factoryPrice;
    changes.originalFactoryPrice = factoryPrice;
  }

  const dims = parseBoxSizeText(row?.boxSize);
  if (dims) {
    changes.boxSize = plainText(row.boxSize);
    changes.packLength = dims.length;
    changes.packWidth = dims.width;
    changes.packHeight = dims.height;
  }

  return Object.keys(changes).length ? changes : null;
}

/** "525*242*370"(mm) / "49×47×30"(cm) → { length, width, height }（cm）；无法解析返回 null */
export function parseBoxSizeText(text) {
  const nums = String(text ?? '').match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length !== 3) return null;
  let [a, b, c] = nums.map(Number);
  if (!(a > 0 && b > 0 && c > 0)) return null;
  // 三边都 ≥ 100 视为毫米（与 freightEngine.parseBoxDims 口径一致）
  if (a >= 100 && b >= 100 && c >= 100) {
    a = Math.round(a) / 10; b = Math.round(b) / 10; c = Math.round(c) / 10;
  }
  return { length: a, width: b, height: c };
}
