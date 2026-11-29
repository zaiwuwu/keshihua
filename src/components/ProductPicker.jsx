import { useState } from 'react';
import { Minus, Plus, Check } from 'lucide-react';
import ImageViewerModal from './ImageViewerModal';

/**
 * 报价选品：整张卡片可点选（单手操作），选中后出现 − / + 数量步进器。
 */
export default function ProductPicker({ products, selectedIds, onToggle, quantities, onQuantityChange }) {
  const [viewingImage, setViewingImage] = useState(null);

  const step = (id, delta) => {
    const cur = parseInt(quantities[id], 10) || 0;
    onQuantityChange(id, String(Math.max(0, cur + delta)));
  };

  return (
    <div className="space-y-2">
      {products.map((p) => {
        const isSelected = selectedIds.includes(p.id);
        const qty = quantities[p.id] ?? 0;
        const noQty = isSelected && !(parseInt(qty, 10) > 0);
        return (
          <div
            key={p.id}
            onClick={() => onToggle(p.id)}
            className={`rounded-[18px] p-3 border-2 transition cursor-pointer active:scale-[0.99] ${
              isSelected ? 'border-blue-500 bg-blue-50' : 'border-transparent'
            }`}
            style={isSelected ? undefined : { backgroundColor: '#f6f8f7' }}
          >
            <div className="flex items-center gap-3">
              {p.image ? (
                <img
                  src={p.image}
                  alt=""
                  className="w-14 h-14 rounded-2xl object-cover flex-shrink-0 active:opacity-80"
                  onClick={(e) => { e.stopPropagation(); setViewingImage(p); }}
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center flex-shrink-0">
                  <span className="text-xl opacity-60">📦</span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  {p.category && <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">{p.category}</span>}
                  {p.capacityMl ? <span className="text-xs text-gray-400">{p.capacityMl}ml</span> : null}
                </div>
                <h3 className="font-semibold text-[15px] leading-snug truncate">{p.name}</h3>
                <div className="text-xs text-gray-500 mt-0.5 truncate">
                  {p.weightGrams || '-'}g · {p.spec || '-'}/套
                  {p.pcsPerBox > 0 && <> · {p.pcsPerBox}套/箱</>}
                  {(p.packLength && p.packWidth && p.packHeight) && <> · {p.packLength}×{p.packWidth}×{p.packHeight}</>}
                </div>
                <div className="text-xs mt-0.5">
                  <span className="text-gray-400">出厂价 </span>
                  <span className="font-semibold text-gray-800">¥{p.factoryPrice || '-'}</span>
                </div>
              </div>
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  isSelected ? 'bg-blue-500 border-blue-500' : 'border-gray-300 bg-white'
                }`}
              >
                {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
              </div>
            </div>

            {isSelected && (
              <div className="flex items-center justify-end gap-2 mt-2 pt-2 border-t border-blue-200" onClick={(e) => e.stopPropagation()}>
                <span className={`text-xs mr-auto ${noQty ? 'text-orange-600' : 'text-gray-500'}`}>
                  {noQty ? '请填写箱数' : '采购数量'}
                </span>
                <button
                  type="button" onClick={() => step(p.id, -1)} aria-label="减少"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-blue-700 active:bg-blue-100"
                >
                  <Minus size={18} />
                </button>
                <input
                  type="number" inputMode="numeric" min="0" step="1"
                  value={qty}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => onQuantityChange(p.id, e.target.value)}
                  className="w-20 h-10 px-2 rounded-full text-base font-semibold text-center bg-white outline-none border-2 border-transparent focus:border-blue-500"
                />
                <button
                  type="button" onClick={() => step(p.id, 1)} aria-label="增加"
                  className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-blue-700 active:bg-blue-100"
                >
                  <Plus size={18} />
                </button>
                <span className="text-xs text-gray-400 w-4">箱</span>
              </div>
            )}
          </div>
        );
      })}

      {viewingImage && (
        <ImageViewerModal image={viewingImage.image} onClose={() => setViewingImage(null)} />
      )}
    </div>
  );
}
