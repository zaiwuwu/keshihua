import { useEffect, useMemo, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import useQuotationStore from '../stores/quotationStore';
import QuotationCard from '../components/QuotationCard';
import FloatingScrollButton from '../components/FloatingScrollButton';
import CustomScrollbar from '../components/CustomScrollbar';

export default function RecordsPage() {
  const { quotations, loadQuotations } = useQuotationStore();
  const [search, setSearch] = useState('');

  useEffect(() => { loadQuotations(); }, []);

  // 按订单编号 / 客户名称 / 产品名称搜索
  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return quotations;
    return quotations.filter((q) =>
      [q.quoteNo, q.customerInfo, q.businessInfo?.customerName, ...(q.items || []).map((i) => i.displayName || i.name)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(kw))
    );
  }, [quotations, search]);

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center mb-4">
        <h1 className="text-lg font-bold">报价记录</h1>
        <span className="text-xs text-gray-400 ml-auto">共 {quotations.length} 单</span>
      </div>

      {quotations.length > 0 && (
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索订单编号 / 客户 / 产品..."
            className="w-full h-12 pl-10 pr-4 bg-white rounded-2xl text-base outline-none border-2 border-transparent focus:border-blue-400"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <FileText size={48} className="text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400">{quotations.length === 0 ? '暂无报价记录' : '无匹配报价单'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {filtered.map((q) => <QuotationCard key={q.id} quotation={q} />)}
        </div>
      )}
      <FloatingScrollButton containerId="main-scroll" />
      <CustomScrollbar containerId="main-scroll" />
    </div>
  );
}
