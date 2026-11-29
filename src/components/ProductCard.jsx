import { ChevronRight, Check } from 'lucide-react';

/**
 * 产品卡片（白色大圆角、无描边；批量模式下选中 = 品牌色描边 + 浅绿底 + 右侧对勾）
 */
export default function ProductCard({ product, selected, onToggle, showCheckbox, onEdit, onViewImage }) {
  const hasPackDim = product.packLength && product.packWidth && product.packHeight;
  const boxVolume = hasPackDim
    ? ((product.packLength * product.packWidth * product.packHeight) / 1000000).toFixed(4)
    : null;

  return (
    <div
      onClick={() => {
        if (showCheckbox && onToggle) onToggle(product);
        else if (onEdit) onEdit(product);
      }}
      className={`rounded-[20px] p-3.5 mb-2.5 border-2 transition ${
        selected ? 'border-blue-500 bg-blue-50' : 'border-transparent bg-white'
      } ${showCheckbox || onEdit ? 'cursor-pointer active:scale-[0.99]' : ''}`}
    >
      <div className="flex items-center gap-3">
        {product.image ? (
          <img
            src={product.image}
            alt=""
            className="w-16 h-16 rounded-2xl object-cover flex-shrink-0 active:opacity-80"
            onClick={(e) => {
              e.stopPropagation();
              if (onViewImage) onViewImage(product);
            }}
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#f4f6f5' }}>
            <span className="text-2xl opacity-60">📦</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            {product.category && (
              <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">{product.category}</span>
            )}
            {product.capacityMl ? <span className="text-xs text-gray-400">{product.capacityMl}ml</span> : null}
            {product.color && <span className="text-xs text-gray-400">· {product.color}</span>}
          </div>
          <h3 className="font-semibold text-[15px] truncate" style={{ color: 'var(--ink)' }}>{product.name}</h3>
          <div className="text-xs text-gray-500 mt-0.5 truncate">
            {product.weightGrams || '-'}g · {product.spec || '-'}/套
            {hasPackDim
              ? <> · <span className="text-blue-700">{product.packLength}×{product.packWidth}×{product.packHeight}cm（{boxVolume}方）</span></>
              : <span className="text-gray-300"> · 未填包装尺寸</span>}
          </div>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="text-xs text-gray-400">出厂价 <strong className="text-[15px] text-gray-900">¥{product.factoryPrice || '-'}</strong></span>
            <span className="text-[11px] text-gray-300">料价 ¥{product.materialPrice || '-'}</span>
          </div>
        </div>
        {showCheckbox ? (
          <div
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
              selected ? 'bg-blue-500 border-blue-500' : 'border-gray-300 bg-white'
            }`}
          >
            {selected && <Check size={14} color="#ffffff" strokeWidth={3} />}
          </div>
        ) : (
          <ChevronRight size={18} className="text-gray-300 flex-shrink-0" />
        )}
      </div>
    </div>
  );
}
