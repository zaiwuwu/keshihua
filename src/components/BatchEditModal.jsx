import { useState } from 'react';

/**
 * 批量编辑：只应用填写了内容的字段，留空表示不修改。
 * 出厂价支持「直接改价」和「按百分比调整」两种方式，可叠加（先直接改价，再按比例调整）。
 */
export default function BatchEditModal({ count, categories = [], onClose, onSave }) {
  const [category, setCategory] = useState('');
  const [materialPrice, setMaterialPrice] = useState('');
  const [factoryPrice, setFactoryPrice] = useState('');
  const [percent, setPercent] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const hasChange = category || materialPrice !== '' || factoryPrice !== '' || percent !== '';

  const handleSave = async () => {
    setError('');
    const patch = {};

    if (category) patch.category = category;

    if (materialPrice !== '') {
      const v = parseFloat(materialPrice);
      if (!Number.isFinite(v) || v < 0) {
        setError('当日料价不能为负数');
        return;
      }
      patch.materialPrice = v;
    }

    if (factoryPrice !== '') {
      const v = parseFloat(factoryPrice);
      if (!Number.isFinite(v) || v < 0) {
        setError('出厂价格不能为负数');
        return;
      }
      patch.factoryPrice = v;
    }

    if (percent !== '') {
      const v = parseFloat(percent);
      if (!Number.isFinite(v) || v <= -100) {
        setError('调整比例必须大于 -100%');
        return;
      }
      if (v !== 0) patch.priceAdjustPercent = v;
    }

    if (Object.keys(patch).length === 0) {
      setError('请至少填写一项要修改的内容');
      return;
    }

    setSaving(true);
    try {
      await onSave(patch);
    } catch (e) {
      setError(e?.message || '批量更新失败，请重试');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-end sm:items-center justify-center">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="text-gray-500 text-sm">取消</button>
          <h2 className="font-bold text-sm">批量编辑</h2>
          <button
            onClick={handleSave}
            disabled={!hasChange || saving}
            className="text-blue-600 font-medium text-sm disabled:text-gray-300"
          >
            {saving ? '保存中...' : '保存'}
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto pb-8">
          <p className="text-xs text-gray-500">
            已选 <strong className="text-blue-600">{count}</strong> 个产品，留空的项不会修改。
          </p>

          <div>
            <label className="block text-xs text-gray-500 mb-1">产品分类</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"
            >
              <option value="">不修改</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">当日料价（元/克）</label>
              <input
                type="number" min="0" step="any" inputMode="decimal"
                value={materialPrice}
                onChange={(e) => setMaterialPrice(e.target.value)}
                placeholder="不修改"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">出厂价格（元/套）</label>
              <input
                type="number" min="0" step="any" inputMode="decimal"
                value={factoryPrice}
                onChange={(e) => setFactoryPrice(e.target.value)}
                placeholder="不修改"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-gray-500 mb-1">出厂价调整（%）</label>
            <input
              type="number" step="0.1" inputMode="decimal"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              placeholder="不调整；正数涨价，负数降价"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
            />
            <p className="text-[10px] text-gray-400 mt-1">
              例：填 10 表示在现有出厂价基础上上调 10%；同时填写了「出厂价格」时，先按该价格改价再调整。
            </p>
          </div>

          {error && (
            <p className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          <button
            onClick={handleSave}
            disabled={!hasChange || saving}
            className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium text-sm disabled:bg-gray-300"
          >
            {saving ? '保存中...' : `应用到 ${count} 个产品`}
          </button>
        </div>
      </div>
    </div>
  );
}
