import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import ImageUpload from './ImageUpload';
import { isNegativeNumber, sanitizeProductNumbers } from '../utils/numeric';

const fields = [
  { key: 'name', label: '名称', type: 'text' },
  { key: 'capacityMl', label: '容量 (ml)', type: 'number' },
  { key: 'spec', label: '规格/套', type: 'text' },
  { key: 'weightGrams', label: '成套克重 (g)', type: 'number' },
  { key: 'packLength', label: '包装长度 (cm)', type: 'number' },
  { key: 'packWidth', label: '包装宽度 (cm)', type: 'number' },
  { key: 'packHeight', label: '包装高度 (cm)', type: 'number' },
  { key: 'color', label: '颜色', type: 'text' },
  { key: 'materialPrice', label: '当日料价', type: 'number' },
  { key: 'factoryPrice', label: '出厂价格', type: 'number' },
];

const NUMERIC_KEYS = new Set([
  'capacityMl', 'weightGrams', 'packLength', 'packWidth', 'packHeight',
  'materialPrice', 'factoryPrice',
]);

const toNonNegative = (value) => Math.max(0, parseFloat(value) || 0);

export default function EditProductModal({ product, onSave, onDelete, onClose, categories = [] }) {
  const [form, setForm] = useState({ ...product });
  const [customCategory, setCustomCategory] = useState(false);

  const handleChange = (key, value) => {
    // 产品数字信息不允许为负数：负数一律归零
    if (NUMERIC_KEYS.has(key) && isNegativeNumber(value)) value = '0';
    setForm((prev) => {
      const updated = { ...prev, [key]: value };
      // Auto-calculate factory price: 出厂价格 = 料价 × 规格 × 克重
      if (key === 'materialPrice' || key === 'spec' || key === 'weightGrams') {
        const mp = toNonNegative(key === 'materialPrice' ? value : updated.materialPrice);
        const sp = toNonNegative(key === 'spec' ? value : updated.spec);
        const wg = toNonNegative(key === 'weightGrams' ? value : updated.weightGrams);
        updated.factoryPrice = parseFloat((mp * sp * wg).toFixed(2));
      }
      return updated;
    });
  };

  const handleSave = () => {
    onSave(product.id, sanitizeProductNumbers(form));
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-end sm:items-center justify-center">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="text-gray-500 text-sm">取消</button>
          <h2 className="font-bold text-sm">编辑产品</h2>
          <div className="flex items-center gap-3">
            {onDelete && (
              <button onClick={() => { if (confirm('确定删除该产品？')) onDelete(product.id); }} className="text-red-500">
                <Trash2 size={16} />
              </button>
            )}
            <button onClick={handleSave} className="text-blue-600 font-medium text-sm">保存</button>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto pb-8">
          <ImageUpload
            currentImage={form.image}
            onImageChange={(base64) => setForm((prev) => ({ ...prev, image: base64 }))}
          />

          {/* 产品分类：下拉选择已有分类，也可新建 */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">产品分类</label>
            {customCategory ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.category ?? ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="输入新分类名称"
                  className="flex-1 px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => { setCustomCategory(false); setForm((prev) => ({ ...prev, category: '' })); }}
                  className="px-3 py-2 text-xs text-blue-600 bg-blue-50 rounded-lg flex-shrink-0"
                >
                  选择已有
                </button>
              </div>
            ) : (
              <select
                value={form.category ?? ''}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setCustomCategory(true);
                    setForm((prev) => ({ ...prev, category: '' }));
                  } else {
                    setForm((prev) => ({ ...prev, category: e.target.value }));
                  }
                }}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"
                style={{ color: '#1e293b' }}
              >
                <option value="">{categories.length === 0 ? '暂无分类，请新建' : '-- 选择分类 --'}</option>
                {/* 当前产品的分类可能已不在列表里，单独保留 */}
                {form.category && !categories.includes(form.category) && (
                  <option value={form.category}>{form.category}</option>
                )}
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__new__">＋ 新建分类</option>
              </select>
            )}
          </div>

          {fields.map(({ key, label, type }) => (
            <div key={key}>
              <label className="block text-xs text-gray-500 mb-1">{label}</label>
              <input
                type={type}
                value={form[key] ?? ''}
                step={type === 'number' ? 'any' : undefined}
                min={type === 'number' ? '0' : undefined}
                inputMode={type === 'number' ? 'decimal' : undefined}
                onChange={(e) => handleChange(key, e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
