import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Edit3, Copy } from 'lucide-react';
import useQuotationStore from '../stores/quotationStore';

/**
 * 一条报价单记录：点击展开明细，可编辑 / 复制 / 删除。
 * 报价记录页、客户档案里的历史报价共用。
 */
export default function QuotationCard({ quotation: q, showCustomer = true }) {
  const navigate = useNavigate();
  const { deleteQuotation, buildEditState } = useQuotationStore();
  const [expanded, setExpanded] = useState(false);

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (confirm(`确定删除报价单 ${q.quoteNo || ''}？`)) await deleteQuotation(q.id);
  };

  const handleEdit = () => {
    navigate(`/quotation/new?edit=${q.id}`, { state: { editData: buildEditState(q) } });
  };

  const handleCopy = () => {
    const state = buildEditState(q);
    delete state.quotationId;
    delete state.quoteNo; // 复制出来的是新报价单，保存时重新编号
    navigate(`/quotation/new?copy=${q.id}`, { state: { editData: state } });
  };

  const title = showCustomer
    ? (q.customerInfo || q.businessInfo?.customerName || '未填客户')
    : `${(q.items || []).length} 个产品`;

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <div className="p-3 cursor-pointer active:bg-gray-50" onClick={() => setExpanded((v) => !v)}>
        <div className="flex justify-between items-start">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm truncate">{title}</span>
            </div>
            <div className="flex gap-x-3 gap-y-0.5 flex-wrap mt-1 text-xs text-gray-400">
              {q.quoteNo && <span className="text-gray-500 font-mono">{q.quoteNo}</span>}
              <span>{new Date(q.createdAt).toLocaleString('zh-CN')}</span>
              {q.businessInfo?.preparer && <span>制表: {q.businessInfo.preparer}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 ml-2">
            <span className="text-blue-600 font-bold text-sm">¥{(Number(q.totalAmount) || 0).toFixed(2)}</span>
            <button onClick={handleDelete} className="p-1 text-gray-300 hover:text-red-500" aria-label="删除">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 px-3 py-2 bg-gray-50 text-xs">
          {(q.items || []).map((item, i) => (
            <div key={i} className="flex justify-between py-1 gap-2">
              <span className="truncate">{item.displayName || item.name} × {item.quantity}</span>
              <span className="flex-shrink-0 text-gray-500">
                ¥{Number(item.sellPrice ?? 0).toFixed(2)} · <b className="text-gray-700">¥{Number(item.total ?? 0).toFixed(2)}</b>
              </span>
            </div>
          ))}
          {Number(q.freight) > 0 && (
            <div className="flex justify-between py-1 text-gray-500">
              <span>运费</span><span>¥{Number(q.freight).toFixed(2)}</span>
            </div>
          )}
          <div className="flex gap-2 mt-2 pt-2 border-t border-gray-200">
            <button
              onClick={handleEdit}
              className="flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-medium"
              style={{ backgroundColor: '#eef8f3', color: '#3fa574' }}
            >
              <Edit3 size={14} /> 编辑
            </button>
            <button
              onClick={handleCopy}
              className="flex-1 flex items-center justify-center gap-1 py-2.5 rounded-lg text-xs font-medium"
              style={{ backgroundColor: '#f0fdf4', color: '#16a34a' }}
            >
              <Copy size={14} /> 复制再报价
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
