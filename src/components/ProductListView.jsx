/**
 * 产品列表视图：紧凑表格，适合大量产品快速查阅、核对。
 * 与卡片视图共用同一套数据与批量选择逻辑。
 */
export default function ProductListView({ products, selectedIds = [], showCheckbox, onToggle, onEdit }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[520px]">
          <thead>
            <tr className="bg-gray-50 text-gray-500">
              {showCheckbox && <th className="w-9 p-2" aria-label="选择" />}
              <th className="p-2 text-left font-medium">产品</th>
              <th className="p-2 text-right font-medium">容量</th>
              <th className="p-2 text-right font-medium">规格</th>
              <th className="p-2 text-right font-medium">克重</th>
              <th className="p-2 text-right font-medium">料价</th>
              <th className="p-2 text-right font-medium">出厂价</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const selected = selectedIds.includes(p.id);
              const interactive = showCheckbox ? !!onToggle : !!onEdit;
              return (
                <tr
                  key={p.id}
                  onClick={() => {
                    if (showCheckbox && onToggle) onToggle(p);
                    else if (onEdit) onEdit(p);
                  }}
                  className={`border-t border-gray-100 transition ${
                    selected ? 'bg-blue-50' : ''
                  } ${interactive ? 'cursor-pointer active:bg-gray-50' : ''}`}
                >
                  {showCheckbox && (
                    <td className="p-2 text-center">
                      <span
                        className={`inline-flex w-5 h-5 rounded-full border-2 items-center justify-center ${
                          selected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'
                        }`}
                      >
                        {selected && <span className="text-white text-[10px]">✓</span>}
                      </span>
                    </td>
                  )}
                  <td className="p-2">
                    <div className="font-medium text-gray-800 truncate max-w-[150px]">{p.name}</div>
                    <div className="text-[10px] text-gray-400 truncate max-w-[150px]">
                      {p.category || '未分类'}{p.color ? ` · ${p.color}` : ''}
                    </div>
                  </td>
                  <td className="p-2 text-right text-gray-600 whitespace-nowrap">
                    {Number(p.capacityMl) > 0 ? `${p.capacityMl}ml` : '-'}
                  </td>
                  <td className="p-2 text-right text-gray-600 whitespace-nowrap">{p.spec || '-'}</td>
                  <td className="p-2 text-right text-gray-600 whitespace-nowrap">
                    {Number(p.weightGrams) > 0 ? `${p.weightGrams}g` : '-'}
                  </td>
                  <td className="p-2 text-right text-gray-500 whitespace-nowrap">
                    {Number(p.materialPrice) > 0 ? `¥${p.materialPrice}` : '-'}
                  </td>
                  <td className="p-2 text-right font-medium text-gray-800 whitespace-nowrap">
                    {Number(p.factoryPrice) > 0 ? `¥${p.factoryPrice}` : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
