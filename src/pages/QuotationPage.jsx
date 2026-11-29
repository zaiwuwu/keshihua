import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload, RefreshCw, Calculator, CheckSquare, X, Trash2, Box, LayoutGrid, List, Pencil } from 'lucide-react';
import useProductStore from '../stores/productStore';
import usePriceStore from '../stores/priceStore';
import SearchBar from '../components/SearchBar';
import CategoryFilter from '../components/CategoryFilter';
import ProductCard from '../components/ProductCard';
import ProductListView from '../components/ProductListView';
import Pagination from '../components/Pagination';
import EditProductModal from '../components/EditProductModal';
import AddProductModal from '../components/AddProductModal';
import BatchEditModal from '../components/BatchEditModal';
import ImageViewerModal from '../components/ImageViewerModal';
import QuickQuoteModal from '../components/QuickQuoteModal';
import FloatingScrollButton from '../components/FloatingScrollButton';

const VIEW_MODE_KEY = 'productViewMode';
const PAGE_SIZE_OPTIONS = [20, 50, 100];

function readStoredViewMode() {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'card';
  } catch {
    return 'card';
  }
}

export default function QuotationPage() {
  const navigate = useNavigate();
  const {
    products, loading, loadProducts, getCategories,
    updateProduct, addProduct, deleteProducts, batchUpdateProducts,
  } = useProductStore();
  const { currentPrice, pricingMode, loadPrice, setPrice, setPricingMode, batchUpdateProductPrices } = usePriceStore();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBatchEdit, setShowBatchEdit] = useState(false);
  const [inputPrice, setInputPrice] = useState('');
  const [updating, setUpdating] = useState(false);
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [viewingImage, setViewingImage] = useState(null);
  const [showQuickQuote, setShowQuickQuote] = useState(false);
  const [modeMessage, setModeMessage] = useState('');
  const [batchMessage, setBatchMessage] = useState('');
  const [viewMode, setViewMode] = useState(readStoredViewMode);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => { loadProducts(); loadPrice(); }, []);

  const categories = getCategories();

  const sorted = useMemo(() => {
    const filtered = products.filter((p) => {
      const keyword = search.trim().toLowerCase();
      const matchSearch = !keyword ||
        (p.name || '').toLowerCase().includes(keyword) ||
        (p.category || '').toLowerCase().includes(keyword);
      const matchCat = !category || p.category === category;
      return matchSearch && matchCat;
    });
    return filtered.sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', 'zh-CN', { numeric: true })
    );
  }, [products, search, category]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [sorted, currentPage, pageSize]
  );

  const allSelected = sorted.length > 0 && sorted.every((p) => selectedIds.includes(p.id));

  const handleSetPrice = async () => {
    const val = parseFloat(inputPrice);
    if (!Number.isFinite(val) || val <= 0) {
      setModeMessage('每日料价必须大于 0，不能为负数');
      return;
    }
    const record = await setPrice(val);
    setInputPrice('');
    if (!record) return;
    if (pricingMode === 'custom') {
      const r = usePriceStore.getState().lastApply;
      setModeMessage(`料价已更新，同步重算了 ${r?.updated ?? 0} 个产品的出厂价`);
    }
  };

  const handleBatchUpdate = async () => {
    if (pricingMode !== 'custom') {
      setModeMessage('请先启用「料价计算出厂价」，再批量更新出厂价');
      return;
    }
    setUpdating(true);
    const r = await batchUpdateProductPrices();
    await loadProducts();
    setUpdating(false);
    setModeMessage(
      `已批量更新 ${r.updated} 个产品的出厂价` +
      (r.skipped ? `，跳过 ${r.skipped} 个缺少克重或料价的产品` : '')
    );
  };

  const handleToggleMode = async () => {
    const next = pricingMode === 'custom' ? 'default' : 'custom';
    setUpdating(true);
    const r = await setPricingMode(next);
    await loadProducts();
    setUpdating(false);

    if (next === 'custom') {
      if (!r || r.updated === 0) {
        setModeMessage('还没有可用的料价或产品克重，未能核算出厂价');
      } else {
        setModeMessage(
          `已启用料价核算，批量更新 ${r.updated} 个产品的出厂价` +
          (r.skipped ? `，跳过 ${r.skipped} 个缺少克重或料价的产品` : '')
        );
      }
    } else {
      setModeMessage('已恢复为导入的出厂价');
    }
  };

  const changeView = (mode) => {
    setViewMode(mode);
    try { localStorage.setItem(VIEW_MODE_KEY, mode); } catch { /* 忽略隐私模式限制 */ }
  };

  const toggleSelect = (product) => {
    setSelectedIds((prev) =>
      prev.includes(product.id) ? prev.filter((id) => id !== product.id) : [...prev, product.id]
    );
  };

  const selectAll = () => {
    if (allSelected) {
      const visibleIds = new Set(sorted.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      setSelectedIds(sorted.map((p) => p.id));
    }
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
    setSelectedIds([]);
  };

  const handleCategoryChange = (value) => {
    setCategory(value);
    setPage(1);
    setSelectedIds([]);
  };

  const handlePageSizeChange = (size) => {
    setPageSize(size);
    setPage(1);
  };

  const enterBatchMode = () => {
    setBatchMode(true);
    setBatchMessage('');
  };

  const exitBatchMode = () => {
    setBatchMode(false);
    setSelectedIds([]);
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`确定删除选中的 ${selectedIds.length} 个产品？`)) return;
    const count = selectedIds.length;
    await deleteProducts(selectedIds);
    setSelectedIds([]);
    setBatchMode(false);
    setBatchMessage(`已删除 ${count} 个产品`);
  };

  const handleBatchEditSave = async (patch) => {
    const count = selectedIds.length;
    const updated = await batchUpdateProducts(selectedIds, patch);
    setShowBatchEdit(false);
    setSelectedIds([]);
    setBatchMode(false);
    setBatchMessage(`已批量更新 ${updated}/${count} 个产品`);
  };

  const viewToggle = (
    <div className="flex items-center rounded-full bg-white p-0.5" role="group" aria-label="视图切换">
      <button
        onClick={() => changeView('card')}
        aria-label="卡片视图"
        aria-pressed={viewMode === 'card'}
        className={`p-2 rounded-full transition ${viewMode === 'card' ? 'bg-blue-50 text-blue-700' : 'text-gray-400'}`}
      >
        <LayoutGrid size={16} />
      </button>
      <button
        onClick={() => changeView('list')}
        aria-label="列表视图"
        aria-pressed={viewMode === 'list'}
        className={`p-2 rounded-full transition ${viewMode === 'list' ? 'bg-blue-50 text-blue-700' : 'text-gray-400'}`}
      >
        <List size={16} />
      </button>
    </div>
  );

  return (
    <div className="p-3 pb-24">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--ink)' }}>产品</h1>
          <p className="text-xs text-gray-400">{products.length} 个产品 · 快速报价</p>
        </div>
        <button
          onClick={() => navigate('/volume')}
          disabled={products.length === 0}
          className="flex items-center gap-1.5 h-10 px-4 rounded-full text-sm font-medium bg-white disabled:opacity-40"
          style={{ color: 'var(--ink)' }}
        >
          <Box size={18} className="text-blue-600" /> 运费计算
        </button>
      </div>

      {/* 料价栏：上行显示当前料价，下行输入均价 */}
      <div className="card p-4 mb-3">
        <div className="flex items-center gap-2 mb-2">
          <Calculator size={16} className="text-blue-600" />
          <span className="text-sm text-gray-600">每克料价</span>
          <strong className="text-base text-blue-700">{currentPrice ? `¥${currentPrice.pricePerGram}` : '未设置'}</strong>
          {currentPrice?.marketPricePerTon ? (
            <span className="ml-auto text-xs text-gray-400">均价 {currentPrice.marketPricePerTon} 元/吨</span>
          ) : null}
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={inputPrice}
            onChange={(e) => setInputPrice(parseFloat(e.target.value) < 0 ? '' : e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSetPrice(); }}
            placeholder="均价 元/吨"
            className="field flex-1 min-w-0"
          />
          <button onClick={handleSetPrice} className="h-[46px] px-5 text-sm font-semibold bg-blue-600 text-white rounded-full">更新</button>
          <button
            onClick={handleBatchUpdate}
            disabled={!currentPrice || updating}
            aria-label="批量更新出厂价"
            className="h-[46px] px-4 flex items-center gap-1 text-sm font-semibold bg-blue-50 text-blue-700 rounded-full disabled:opacity-40"
          >
            <RefreshCw size={16} className={updating ? 'animate-spin' : ''} /> 批量
          </button>
        </div>
      </div>

      {/* Pricing mode toggle —— 打开 = 按料价核算出厂价 */}
      <div className="card mb-3 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3">
          <span className="text-sm font-medium flex-1" style={{ color: 'var(--ink)' }}>
            {pricingMode === 'custom'
              ? '已启用：按料价核算出厂价（报价单使用该价格）'
              : '未启用：使用导入的出厂价报价'}
          </span>
          <button
            onClick={handleToggleMode}
            disabled={!currentPrice || updating}
            aria-label="料价计算出厂价"
            aria-checked={pricingMode === 'custom'}
            role="switch"
            className="relative w-12 h-7 rounded-full transition-colors disabled:opacity-50 flex-shrink-0"
            style={{ backgroundColor: pricingMode === 'custom' ? 'var(--brand)' : '#d9dedb' }}
          >
            <div
              className="absolute top-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform"
              style={{ transform: pricingMode === 'custom' ? 'translateX(22px)' : 'translateX(2px)' }}
            />
          </button>
        </div>
        {modeMessage && (
          <div className="px-4 pb-3 text-xs" style={{ color: 'var(--brand)' }}>
            {modeMessage}
          </div>
        )}
        {!currentPrice && (
          <div className="px-4 pb-3 text-xs" style={{ color: '#9ca3af' }}>
            先在上方输入聚丙烯均价并点「更新」，才能启用料价核算
          </div>
        )}
      </div>

      <div className="space-y-3 mb-3">
        <SearchBar value={search} onChange={handleSearchChange} />
        {categories.length > 0 && (
          <CategoryFilter categories={categories} active={category} onChange={handleCategoryChange} />
        )}
      </div>

      {/* Action bar */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {!batchMode ? (
          <>
            <button onClick={() => setShowAddModal(true)} className="flex items-center gap-1 h-9 px-4 text-sm font-medium text-blue-700 bg-white rounded-full">
              <Plus size={14} /> 添加产品
            </button>
            <button onClick={() => navigate('/products/import')} className="flex items-center gap-1 h-9 px-4 text-sm text-gray-600 bg-white rounded-full">
              <Upload size={14} /> 导入/更新价格
            </button>
            {products.length > 0 && (
              <button onClick={enterBatchMode} className="flex items-center gap-1 h-9 px-4 text-sm text-gray-600 bg-white rounded-full">
                <CheckSquare size={14} /> 批量操作
              </button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-gray-400">{sorted.length} 个</span>
              {viewToggle}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 w-full flex-wrap">
            <button onClick={exitBatchMode} className="p-1.5 text-gray-500" aria-label="退出批量操作"><X size={18} /></button>
            <span className="text-xs text-gray-500">已选 {selectedIds.length}/{sorted.length}</span>
            <button onClick={selectAll} className="px-2 py-1 text-xs text-blue-600">
              {allSelected ? '取消全选' : '全选'}
            </button>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                onClick={() => setShowBatchEdit(true)}
                disabled={selectedIds.length === 0}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg disabled:bg-gray-200 disabled:text-gray-400"
              >
                <Pencil size={14} /> 批量编辑
              </button>
              <button
                onClick={handleBatchDelete}
                disabled={selectedIds.length === 0}
                className="flex items-center gap-1 px-3 py-1.5 text-xs bg-red-600 text-white rounded-lg disabled:bg-gray-200 disabled:text-gray-400"
              >
                <Trash2 size={14} /> 删除
              </button>
              {viewToggle}
            </div>
          </div>
        )}
      </div>

      {batchMessage && (
        <div className="mb-3 text-xs text-green-700 bg-green-50 rounded-lg px-3 py-2">{batchMessage}</div>
      )}

      <div>
        {loading ? (
          <p className="text-center text-gray-400 py-8">加载中...</p>
        ) : sorted.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-4">{products.length === 0 ? '暂无产品，请导入或添加' : '无匹配产品'}</p>
          </div>
        ) : (
          <>
            {viewMode === 'list' ? (
              <ProductListView
                products={pageItems}
                selectedIds={selectedIds}
                showCheckbox={batchMode}
                onToggle={toggleSelect}
                onEdit={batchMode ? undefined : setEditingProduct}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {pageItems.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    showCheckbox={batchMode}
                    selected={selectedIds.includes(p.id)}
                    onToggle={toggleSelect}
                    onEdit={batchMode ? undefined : setEditingProduct}
                    onViewImage={batchMode ? undefined : setViewingImage}
                  />
                ))}
              </div>
            )}

            <Pagination
              page={currentPage}
              pageSize={pageSize}
              total={sorted.length}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
            />
          </>
        )}
      </div>

      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onSave={updateProduct}
          onDelete={async (id) => { await deleteProducts([id]); setEditingProduct(null); }}
          onClose={() => setEditingProduct(null)}
          categories={categories}
        />
      )}
      {showAddModal && (
        <AddProductModal onSave={addProduct} onClose={() => setShowAddModal(false)} categories={categories} />
      )}
      {showBatchEdit && (
        <BatchEditModal
          count={selectedIds.length}
          categories={categories}
          onClose={() => setShowBatchEdit(false)}
          onSave={handleBatchEditSave}
        />
      )}
      {viewingImage && (
        <ImageViewerModal image={viewingImage.image} onClose={() => setViewingImage(null)} />
      )}
      {showQuickQuote && (
        <QuickQuoteModal onClose={() => setShowQuickQuote(false)} />
      )}
      {/* 新建报价单：右下角悬浮，单手拇指可达 */}
      {!batchMode && products.length > 0 && (
        <button
          onClick={() => navigate('/quotation/new')}
          className="fixed right-4 z-40 h-14 pl-4 pr-5 rounded-full flex items-center gap-1.5 text-base font-semibold text-white bg-blue-600 active:bg-blue-700"
          style={{ bottom: 'calc(72px + var(--sab))', boxShadow: '0 8px 24px rgba(63,165,116,0.35)' }}
        >
          <Plus size={22} /> 新建报价单
        </button>
      )}
      <FloatingScrollButton containerId="main-scroll" bottom="calc(140px + var(--sab))" />
    </div>
  );
}
