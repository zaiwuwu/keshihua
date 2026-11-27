import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Search, Pencil, Trash2, Users, X, FilePlus, ChevronRight, FileText } from 'lucide-react';
import useCustomerStore, { CUSTOMER_LEVELS } from '../stores/customerStore';
import useQuotationStore from '../stores/quotationStore';
import QuotationCard from '../components/QuotationCard';
import { quotationsOfCustomer, customerQuoteStats } from '../utils/quotationRecords';

const LEVEL_COLORS = {
  'VIP大客户': '#dc2626',
  '长期老客户': '#2563eb',
  '新客户': '#16a34a',
  '散客': '#64748b',
};

const EMPTY_FORM = {
  customerName: '',
  contactPerson: '',
  customerPhone: '',
  address: '',
  paymentTerms: '',
  level: '新客户',
  remarks: '',
};

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('zh-CN');
}

function LevelTag({ level }) {
  const color = LEVEL_COLORS[level] || '#64748b';
  return (
    <span
      className="text-[10px] px-1.5 py-0.5 rounded flex-shrink-0"
      style={{ color, backgroundColor: `${color}14` }}
    >
      {level || '新客户'}
    </span>
  );
}

export default function CustomersPage() {
  const navigate = useNavigate();
  const { customers, loadCustomers, saveCustomer, updateCustomer, deleteCustomer } = useCustomerStore();
  const { quotations, loadQuotations } = useQuotationStore();

  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState('');
  const [viewingId, setViewingId] = useState(null); // 正在查看档案的客户

  useEffect(() => {
    loadCustomers();
    loadQuotations();
  }, []);

  // 每个客户的报价次数 / 最近报价 / 累计金额（按客户 id 匹配，旧报价按名称）
  const quoteStats = useMemo(
    () => new Map(customers.map((c) => [c.id, customerQuoteStats(quotations, c)])),
    [customers, quotations]
  );

  const viewing = customers.find((c) => c.id === viewingId) || null;
  const viewingQuotes = useMemo(() => quotationsOfCustomer(quotations, viewing), [quotations, viewing]);
  const viewingStats = viewing ? quoteStats.get(viewing.id) : null;

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return customers;
    return customers.filter((c) =>
      [c.customerName, c.contactPerson, c.customerPhone, c.address, c.paymentTerms, c.remarks]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(kw))
    );
  }, [customers, search]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setError('');
    setShowForm(true);
  };

  const openEdit = (customer) => {
    setEditingId(customer.id);
    setForm({
      customerName: customer.customerName || '',
      contactPerson: customer.contactPerson || '',
      customerPhone: customer.customerPhone || '',
      address: customer.address || '',
      paymentTerms: customer.paymentTerms || '',
      level: customer.level || '新客户',
      remarks: customer.remarks || '',
    });
    setError('');
    setShowForm(true);
  };

  const handleSave = async () => {
    const name = form.customerName.trim();
    if (!name) {
      setError('请填写客户名称');
      return;
    }
    const duplicate = customers.find((c) => (c.customerName || '').trim() === name && c.id !== editingId);
    if (duplicate) {
      setError('已存在同名客户');
      return;
    }
    if (editingId) {
      await updateCustomer(editingId, { ...form, customerName: name });
    } else {
      await saveCustomer(form);
    }
    setShowForm(false);
  };

  const handleDelete = async (customer) => {
    const count = quoteStats.get(customer.id)?.count || 0;
    const tip = count ? `\n该客户的 ${count} 张报价单会保留在「报价记录」里。` : '';
    if (!window.confirm(`确定删除客户「${customer.customerName}」？${tip}`)) return;
    await deleteCustomer(customer.id);
    if (viewingId === customer.id) setViewingId(null);
  };

  // 为该客户新建报价：带出客户信息，其余按默认设置
  const quoteForCustomer = (c) => {
    navigate('/quotation/new', {
      state: {
        editData: {
          selectedIds: [],
          quantities: {},
          freight: '',
          businessInfo: {
            customerName: c.customerName || '',
            contactPerson: c.contactPerson || '',
            customerPhone: c.customerPhone || '',
            address: c.address || '',
            paymentTerms: c.paymentTerms || '',
          },
          fromVolume: true, // 仍按设置自动带出默认加价 / 制表人
        },
      },
    });
  };

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold">客户</h1>
        <span className="text-xs text-gray-400 ml-auto">共 {customers.length} 个客户</span>
        <button
          onClick={openAdd}
          className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium"
        >
          <Plus size={16} /> 新建客户
        </button>
      </div>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索客户名称 / 联系人 / 电话..."
          className="w-full pl-9 pr-4 py-2.5 bg-gray-100 rounded-xl text-sm outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <Users size={48} className="text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400 text-sm">
            {customers.length === 0 ? '还没有客户档案' : '无匹配客户'}
          </p>
          <p className="text-gray-300 text-xs mt-1">
            点右上角「新建客户」，或报价时填写客户信息后点「保存为客户」
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {filtered.map((c) => {
            const stats = quoteStats.get(c.id);
            return (
              <div
                key={c.id}
                onClick={() => setViewingId(c.id)}
                className="bg-white rounded-xl border border-gray-200 p-3 cursor-pointer active:bg-gray-50"
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate">{c.customerName}</span>
                      <LevelTag level={c.level} />
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">
                      {[c.contactPerson, c.customerPhone].filter(Boolean).join(' · ') || '未填写联系方式'}
                    </div>
                    {c.address && <div className="text-xs text-gray-400 mt-0.5 truncate">{c.address}</div>}
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); openEdit(c); }}
                      className="p-1.5 text-gray-400 hover:text-blue-600"
                      aria-label="编辑客户"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(c); }}
                      className="p-1.5 text-gray-400 hover:text-red-600"
                      aria-label="删除客户"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-gray-400 mt-2 pt-2 border-t border-gray-100 flex justify-between items-center">
                  <span>
                    {stats?.count
                      ? `报价 ${stats.count} 次 · 最近 ${formatDate(stats.lastAt)}`
                      : '暂无报价记录'}
                  </span>
                  <span className="flex items-center gap-0.5">
                    {stats?.total > 0 && (
                      <span className="font-medium text-blue-600">累计 ¥{stats.total.toFixed(2)}</span>
                    )}
                    <ChevronRight size={14} className="text-gray-300" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 客户档案 + 历史报价单 */}
      {viewing && (
        <div
          className="fixed inset-0 bg-black/50 z-[90] flex items-end sm:items-center justify-center"
          onClick={() => setViewingId(null)}
        >
          <div
            className="bg-gray-50 rounded-t-2xl sm:rounded-2xl w-full max-w-lg h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 bg-white border-b border-gray-100 flex-shrink-0">
              <button onClick={() => setViewingId(null)} className="p-1 text-gray-400" aria-label="关闭">
                <X size={20} />
              </button>
              <h2 className="font-bold text-sm">客户档案</h2>
              <button onClick={() => openEdit(viewing)} className="p-1 text-gray-400 hover:text-blue-600" aria-label="编辑客户">
                <Pencil size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="bg-white rounded-xl border border-gray-200 p-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base">{viewing.customerName}</span>
                  <LevelTag level={viewing.level} />
                </div>
                <div className="mt-2 space-y-1 text-xs text-gray-500">
                  <div>联系人：{viewing.contactPerson || '-'}</div>
                  <div>
                    电话：{viewing.customerPhone
                      ? <a href={`tel:${viewing.customerPhone}`} className="text-blue-600">{viewing.customerPhone}</a>
                      : '-'}
                  </div>
                  <div>地址：{viewing.address || '-'}</div>
                  <div>付款方式：{viewing.paymentTerms || '-'}</div>
                  {viewing.remarks && <div>备注：{viewing.remarks}</div>}
                  <div className="text-gray-300">建档：{formatDate(viewing.createdAt) || '-'}</div>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-gray-100 text-center">
                  <div>
                    <div className="text-base font-bold text-gray-700">{viewingStats?.count || 0}</div>
                    <div className="text-[11px] text-gray-400">报价次数</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-blue-600">¥{(viewingStats?.total || 0).toFixed(0)}</div>
                    <div className="text-[11px] text-gray-400">累计金额</div>
                  </div>
                  <div>
                    <div className="text-base font-bold text-gray-700">{formatDate(viewingStats?.lastAt) || '-'}</div>
                    <div className="text-[11px] text-gray-400">最近报价</div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => quoteForCustomer(viewing)}
                className="w-full flex items-center justify-center gap-1.5 py-3 bg-blue-600 text-white rounded-xl text-sm font-medium"
              >
                <FilePlus size={16} /> 为该客户新建报价
              </button>

              <div>
                <h3 className="text-xs text-gray-500 mb-2">历史报价单（点击查看明细）</h3>
                {viewingQuotes.length === 0 ? (
                  <div className="text-center py-8 bg-white rounded-xl border border-gray-100">
                    <FileText size={36} className="text-gray-200 mx-auto mb-2" />
                    <p className="text-xs text-gray-400">该客户还没有报价单</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {viewingQuotes.map((q) => <QuotationCard key={q.id} quotation={q} showCustomer={false} />)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-end sm:items-center justify-center">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-100 flex-shrink-0">
              <button onClick={() => setShowForm(false)} className="text-gray-500 text-sm">取消</button>
              <h2 className="font-bold text-sm">{editingId ? '编辑客户档案' : '新建客户档案'}</h2>
              <button onClick={() => setShowForm(false)} className="p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-xs text-gray-500 mb-1">客户名称 *</label>
                <input
                  type="text"
                  value={form.customerName}
                  onChange={(e) => { setForm((f) => ({ ...f, customerName: e.target.value })); setError(''); }}
                  placeholder="请输入客户名称"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                />
                {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">联系人</label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
                    placeholder="联系人"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">客户电话</label>
                  <input
                    type="tel"
                    value={form.customerPhone}
                    onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
                    placeholder="电话"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">客户地址</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="收货地址"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">客户等级</label>
                <div className="flex flex-wrap gap-2">
                  {CUSTOMER_LEVELS.map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, level }))}
                      className="px-3 py-1.5 rounded-lg text-xs border"
                      style={form.level === level
                        ? { color: '#ffffff', backgroundColor: LEVEL_COLORS[level] || '#64748b', borderColor: LEVEL_COLORS[level] || '#64748b' }
                        : { color: '#6b7280', backgroundColor: '#ffffff', borderColor: '#e5e7eb' }}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">付款方式</label>
                <input
                  type="text"
                  value={form.paymentTerms}
                  onChange={(e) => setForm((f) => ({ ...f, paymentTerms: e.target.value }))}
                  placeholder="如：款到发货 / 月结30天"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">备注</label>
                <textarea
                  value={form.remarks}
                  onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
                  placeholder="客户偏好、结算习惯等"
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none"
                />
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 flex-shrink-0">
              <button
                onClick={handleSave}
                className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
