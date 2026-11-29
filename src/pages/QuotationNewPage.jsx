import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Search, Loader, MoreHorizontal, Image as ImageIcon, FileText, Download, Check, X } from 'lucide-react';
import useProductStore from '../stores/productStore';
import usePriceStore from '../stores/priceStore';
import useSettingsStore from '../stores/settingsStore';
import useQuotationStore from '../stores/quotationStore';
import ProductPicker from '../components/ProductPicker';
import BusinessInfoForm from '../components/BusinessInfoForm';
import FreightCompare from '../components/FreightCompare';
import AutoNumberInput from '../components/AutoNumberInput';
import EditablePrice from '../components/EditablePrice';
import FloatingScrollButton from '../components/FloatingScrollButton';
import QuotationSheet from '../components/QuotationSheet';
import SharePreviewModal from '../components/SharePreviewModal';
import WeChatIcon from '../components/WeChatIcon';
import { amountToChinese } from '../utils/chineseNumber';
import { calcQuotationTotals } from '../utils/quoteCalc';
import { buildExportFilename } from '../utils/filename';
import { shareImageToWeChat, renderImage, exportToImage, exportToPDF, saveDataUrlImage, sendImageToWeChat, getShareEnv } from '../utils/exporter';

const SHEET_ID = 'quotation-sheet';
// 预览页绿色按钮：按浏览器环境给出文案和操作提示
const SEND_UI = {
  android: { label: '打开微信', hint: '① 长按图片 →「保存图片」　② 点下方「打开微信」→ 聊天里点 ＋ →「相册」选这张发送' },
  desktop: { label: '下载并打开微信', hint: '图片会下载到电脑并尝试打开电脑版微信，在聊天窗口发送这张图片' },
  ios: { label: '打开微信', hint: '① 长按图片 →「存储到照片」　② 点下方「打开微信」→ 从相册选这张发送' },
  wechat: { label: null, hint: '长按图片 →「发送给朋友」即可' },
};
const shareEnv = getShareEnv();

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

export default function QuotationNewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { products, loadProducts } = useProductStore();
  const { currentPrice, pricingMode, loadPrice } = usePriceStore();
  const { settings, loadSettings } = useSettingsStore();
  const { saveQuotation, updateQuotation, getQuotation, peekNextQuoteNo, buildEditState: storeBuildEdit } = useQuotationStore();

  // 编辑/复制来源：route state（主）或 URL params（回退）
  const routeEditData = location.state?.editData;
  const editId = searchParams.get('edit');
  const copyId = searchParams.get('copy');

  const [editData, setEditData] = useState(routeEditData || null);
  const [loadingRecord, setLoadingRecord] = useState(!!(editId || copyId) && !routeEditData);
  const isEdit = !!(editData?.quotationId);

  const [selectedIds, setSelectedIds] = useState(editData?.selectedIds || []);
  const [quantities, setQuantities] = useState(editData?.quantities || {});
  const [businessInfo, setBusinessInfo] = useState(editData?.businessInfo || {});
  const [profitMargin, setProfitMargin] = useState(15);
  const [markup, setMarkup] = useState(editData?.markup ?? '');
  // 运费：默认 = 比价最低价（自动），手填或点「采用」后为自定义；编辑已有报价单时保留原运费
  const initCustomFreight = (d) => (d && !d.fromVolume && d.freight !== '' && d.freight != null ? String(d.freight) : null);
  const [freightCustom, setFreightCustom] = useState(initCustomFreight(editData)); // null = 自动
  const [freightCustomMethod, setFreightCustomMethod] = useState(editData?.freightMethod || '');
  const [freightAuto, setFreightAuto] = useState({ amount: null, label: '' });
  const [freightDest, setFreightDest] = useState(editData?.freightDest || null); // { province, city, district, lineMode, volume, weight }
  // 预览中自定义的单价：productId → 字符串
  const [priceOverrides, setPriceOverrides] = useState(editData?.priceOverrides || {});
  const [taxRate, setTaxRate] = useState(editData?.taxRate ?? '');
  const [preparer, setPreparer] = useState(editData?.preparer || '');
  // 已保存的报价单 id（新建保存后也记下，之后再保存 / 分享都是更新同一张，不会重复新建）
  const [savedId, setSavedId] = useState(editData?.quotationId ?? null);
  // 上次保存时的内容快照；与当前内容一致 = 已保存
  const [savedKey, setSavedKey] = useState(null);
  const [busy, setBusy] = useState(null); // 'save' | 'share' | 'preview' | 'image' | 'pdf'
  const [showMore, setShowMore] = useState(false);
  const [preview, setPreview] = useState(null); // { dataUrl, hint }
  const [toast, setToast] = useState('');
  // 报价单编号：编辑时为原编号；新建时先显示预计编号，保存后以实际分配的为准
  const [quoteNo, setQuoteNo] = useState(editData?.quoteNo || '');
  const [pendingQuoteNo, setPendingQuoteNo] = useState('');
  const [search, setSearch] = useState('');

  // 回退：route state 丢失时从 IndexedDB 加载报价记录
  useEffect(() => {
    if (routeEditData) return;
    const id = editId || copyId;
    if (!id) return;

    (async () => {
      setLoadingRecord(true);
      try {
        const q = await getQuotation(parseInt(id));
        if (q) {
          const state = storeBuildEdit(q);
          if (copyId) { delete state.quotationId; delete state.quoteNo; }
          setEditData(state);
        }
      } catch (e) {
        console.error('加载报价记录失败', e);
      }
      setLoadingRecord(false);
    })();
  }, []);

  // 异步加载完成后同步到各表单字段
  useEffect(() => {
    if (!editData) return;
    setSelectedIds(editData.selectedIds || []);
    setQuantities(editData.quantities || {});
    setBusinessInfo(editData.businessInfo || {});
    setMarkup(editData.markup ?? '');
    setFreightCustom(initCustomFreight(editData));
    setFreightCustomMethod(editData.freightMethod || '');
    setFreightDest(editData.freightDest || null);
    setPriceOverrides(editData.priceOverrides || {});
    setTaxRate(editData.taxRate ?? '');
    setPreparer(editData.preparer || '');
    setQuoteNo(editData.quoteNo || '');
    setSavedId(editData.quotationId ?? null);
  }, [editData]);

  // 新建报价单：预览里先显示预计编号
  useEffect(() => {
    if (quoteNo || loadingRecord) return;
    peekNextQuoteNo().then(setPendingQuoteNo).catch(() => {});
  }, [quoteNo, loadingRecord]);

  const supplier = {
    companyName: '天津市鑫淼家联塑料制品有限公司',
    contactPhone: '18502674543',
    address: '天津市静海区陈官屯镇吕官屯村村委会南500米',
  };

  useEffect(() => { loadProducts(); loadPrice(); loadSettings(); }, []);

  const preparers = (() => {
    try { return JSON.parse(settings.preparers || '[]'); } catch { return []; }
  })();

  const toggleProduct = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
    if (quantities[id] === undefined) setQuantities((q) => ({ ...q, [id]: 0 }));
  };

  const updateQuantity = (id, val) => {
    setQuantities((q) => ({ ...q, [id]: val }));
  };

  const filteredProducts = search
    ? products.filter((p) =>
        (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
        (p.category || '').toLowerCase().includes(search.toLowerCase())
      )
    : products;

  const selectedProducts = products.filter((p) => selectedIds.includes(p.id));
  const pricePerGram = currentPrice?.pricePerGram || 0;
  const nMarkup = parseFloat(markup) || 0;
  const isFreightCustom = freightCustom !== null;
  const freight = isFreightCustom ? freightCustom : (freightAuto.amount != null ? freightAuto.amount.toFixed(2) : '');
  const freightMethod = isFreightCustom ? freightCustomMethod : freightAuto.label;
  const nFreight = Math.max(0, parseFloat(freight) || 0);
  const setFreightOverride = (amount, meta) => {
    setFreightCustom(amount);
    setFreightCustomMethod(amount === null ? '' : (meta?.label || ''));
  };
  const setPriceOverride = (id, v) => setPriceOverrides((prev) => {
    const next = { ...prev };
    if (v === null) delete next[id]; else next[id] = v;
    return next;
  });
  const nTaxRate = parseFloat(taxRate) || 0;

  const items = selectedProducts.map((p) => {
    const parsedQty = parseInt(quantities[p.id], 10);
    const qty = Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : 0;
    // 兼容历史数据里以字符串保存的价格，避免 `"0.15" + 0` 变成字符串后 .toFixed 崩溃
    const factoryPrice = Number(p.factoryPrice) || 0;
    const basePrice = parseFloat((factoryPrice + nMarkup).toFixed(4)); // 出厂价 + 加价
    const override = parseFloat(priceOverrides[p.id]);
    const priceOverridden = Number.isFinite(override) && override >= 0;
    const sellPrice = priceOverridden ? parseFloat(override.toFixed(4)) : basePrice;
    const total = parseFloat((sellPrice * qty).toFixed(2));
    const category = (p.category || '').trim();
    const name = p.name || '';
    return {
      id: p.id, category, name,
      displayName: category && !name.startsWith(category) ? `${category} · ${name}` : name,
      weightGrams: Number(p.weightGrams) || 0, spec: p.spec, boxSize: p.boxSize || '',
      quantity: qty, factoryPrice, markup: nMarkup,
      basePrice, priceOverridden, sellPrice, total,
    };
  });
  const itemsTotal = items.reduce((s, i) => s + i.total, 0);
  const totalFactory = items.reduce((s, i) => s + i.factoryPrice * i.quantity, 0);
  // 加价合计按实际售价 − 出厂价计（含预览里的改价）
  const totalMarkup = items.reduce((s, i) => s + (i.sellPrice - i.factoryPrice) * i.quantity, 0);
  const overriddenItems = items.filter((i) => i.priceOverridden);
  // 运费计入小计，税额按「小计（含运费）」计算
  const {
    subtotal,
    taxAmount,
    total: grandTotalWithTax,
  } = calcQuotationTotals(itemsTotal, nFreight, nTaxRate);
  const chineseTotal = amountToChinese(grandTotalWithTax);

  const quoteDate = businessInfo.quoteDate || new Date().toLocaleDateString('zh-CN');
  const freightLabel = freightMethod
    ? `${freightMethod}${freightDest?.province ? ` · ${[freightDest.province, freightDest.city].filter((x, i, a) => x && a.indexOf(x) === i).join('')}` : ''}`
    : '';
  const belowFactory = overriddenItems.filter((i) => i.sellPrice < i.factoryPrice);

  const payload = {
    customerInfo: businessInfo.customerName || '',
    items,
    totalAmount: grandTotalWithTax,
    subtotal: parseFloat(subtotal.toFixed(2)),
    freight: nFreight, taxRate: nTaxRate, taxAmount,
    totalFactory: parseFloat(totalFactory.toFixed(2)),
    totalMarkup: parseFloat(totalMarkup.toFixed(2)),
    businessInfo: { ...businessInfo, preparer, markup: nMarkup, freight: nFreight, freightMethod: nFreight > 0 ? freightMethod : '', freightDest, taxRate: nTaxRate, quoteDate },
  };
  const payloadKey = JSON.stringify(payload);
  const isSaved = savedKey === payloadKey;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? '' : t)), 2500);
  };

  /** 低于出厂价时二次确认；返回 false = 用户取消 */
  const confirmBelowFactory = () => {
    if (belowFactory.length === 0) return true;
    return confirm(`以下产品单价低于出厂价，确定继续？\n${belowFactory.map((i) => `· ${i.displayName}：¥${i.sellPrice}（出厂 ¥${i.factoryPrice}）`).join('\n')}`);
  };

  /** 保存（已有 id 则更新）。返回是否成功 */
  const persist = async () => {
    if (isSaved) return true;
    try {
      if (savedId) {
        await updateQuotation(savedId, payload);
      } else {
        const { id, quoteNo: assigned } = await saveQuotation(payload);
        setSavedId(id);
        setQuoteNo(assigned);
      }
      setSavedKey(payloadKey);
      return true;
    } catch (e) {
      alert('保存失败: ' + e.message);
      return false;
    }
  };

  const handleSave = async () => {
    if (!confirmBelowFactory()) return;
    setBusy('save');
    const ok = await persist();
    setBusy(null);
    if (ok) showToast('报价单已保存');
  };

  const exportFilename = () => buildExportFilename(businessInfo.customerName);

  /** 发送给客户 = 正式报价：先自动保存（分配编号），再渲染图片发微信 */
  /** 发给客户 = 正式报价：先自动保存（分配编号），再渲染图片；支持系统分享时直接弹出，否则进预览页 */
  const handleShareWeChat = async () => {
    if (busy || !confirmBelowFactory()) return;
    setBusy('share');
    try {
      if (!(await persist())) return;
      await nextFrame(); // 等报价单编号渲染进模板
      const r = await shareImageToWeChat(SHEET_ID, { filename: exportFilename() });
      if (r.method === 'system') showToast('未检测到微信，已打开系统分享');
      if (r.method === 'preview') setPreview({ dataUrl: r.dataUrl, ready: true, hint: SEND_UI[shareEnv].hint });
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) alert('分享失败: ' + e.message);
    } finally {
      setBusy(null);
    }
  };

  /** 预览页绿色按钮：必须在点击里直接执行（浏览器只允许用户点击时打开微信 / 下载） */
  const handleSendFromPreview = async () => {
    // 从「预览」进来且尚未保存：先走完整流程（保存 + 重新出图），再点一次发送
    if (!preview.ready) { setPreview(null); await handleShareWeChat(); return; }
    try {
      const r = await sendImageToWeChat(preview.dataUrl, exportFilename());
      if (r === 'opened' || r === 'shared') { setPreview(null); return; }
      if (r === 'saved') {
        setPreview((p) => p && {
          ...p,
          hint: shareEnv === 'desktop'
            ? '图片已下载，但没能自动打开微信，请手动打开电脑版微信发送'
            : '没能自动打开微信（可能未安装或被浏览器拦截），请手动打开微信，从相册发送已保存的图片',
        });
      }
    } catch (e) {
      alert('发送失败: ' + e.message);
    }
  };

  const handlePreview = async () => {
    setShowMore(false);
    setBusy('preview');
    try {
      await nextFrame();
      const { dataUrl } = await renderImage(SHEET_ID);
      setPreview({ dataUrl, ready: isSaved, hint: '' });
    } catch (e) {
      alert('生成预览失败: ' + e.message);
    } finally {
      setBusy(null);
    }
  };

  const handleExport = async (type) => {
    setShowMore(false);
    if (busy || !confirmBelowFactory()) return;
    setBusy(type);
    try {
      if (!(await persist())) return;
      await nextFrame();
      const fn = type === 'pdf' ? exportToPDF : exportToImage;
      await fn(SHEET_ID, { filename: exportFilename() });
    } finally {
      setBusy(null);
    }
  };

  const handleSavePreviewImage = async () => {
    try {
      await saveDataUrlImage(preview.dataUrl, exportFilename());
    } catch (e) {
      if (!/cancel/i.test(e?.message || '')) alert('保存失败: ' + e.message);
    }
  };

  const updateInfo = (key, value) => {
    setBusinessInfo((prev) => ({ ...prev, [key]: value }));
  };

  // Auto-fill preparer and markup from settings (新建时无回填数据才触发)
  useEffect(() => {
    if (editData && !editData.fromVolume) return;
    if (settings.personalName && !preparer) {
      setPreparer(settings.personalName);
    }
    setMarkup(settings.defaultMarkup ? String(settings.defaultMarkup) : '');
  }, [settings]);

  const hasItems = selectedProducts.length > 0;
  const inputCls = 'field';

  return (
    <div className="pb-32">
      {/* 顶栏（吸顶） */}
      <div className="sticky top-0 z-30 flex items-center gap-1 px-2 h-14" style={{ backgroundColor: 'var(--page-bg)' }}>
        <button onClick={() => navigate('/quotation')} className="w-11 h-11 flex items-center justify-center" aria-label="返回">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold flex-1" style={{ color: 'var(--ink)' }}>{isEdit ? '编辑报价单' : '新建报价单'}</h1>
        {(quoteNo || pendingQuoteNo) && (
          <span className="text-xs text-gray-400 pr-3">{quoteNo || `预计 ${pendingQuoteNo}`}</span>
        )}
      </div>

      <div className="px-3 pb-3 space-y-3">
        {/* 出厂价来源提示：确保报价用的是当前生效的价格 */}
        <div
          className="text-xs px-4 py-2.5 rounded-2xl bg-blue-50 text-blue-700"
        >
          {pricingMode === 'custom' ? '当前使用料价核算的出厂价报价' : '当前使用导入的出厂价报价'}
        </div>

        {loadingRecord && (
          <div className="flex items-center justify-center py-12">
            <Loader size={20} className="animate-spin text-blue-600" />
            <span className="ml-2 text-sm text-gray-500">加载报价记录...</span>
          </div>
        )}

        {!currentPrice && !loadingRecord && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-sm text-yellow-700">
            请先在产品页设置当日聚丙烯市场均价
          </div>
        )}

        {!loadingRecord && (
          <>
            {/* 1. 选择产品 */}
            <Section step="1" title="选择产品" extra={hasItems ? `已选 ${selectedProducts.length} 项` : '点卡片勾选，填箱数'}>
              <div className="relative mb-3">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索产品名称 / 分类"
                  className="field" style={{ paddingLeft: 40 }}
                />
              </div>
              <ProductPicker products={filteredProducts} selectedIds={selectedIds} onToggle={toggleProduct}
                quantities={quantities} onQuantityChange={updateQuantity} />
            </Section>

            {hasItems && (
              <>
                {/* 2. 加价 / 运费 / 税率 / 制表人 */}
                <Section step="2" title="加价 · 运费 · 税率" extra="售价 = 出厂价 + 加价">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">每套加价（元）</label>
                      <input type="number" inputMode="decimal" value={markup} onChange={(e) => setMarkup(e.target.value)}
                        className={inputCls} min="0" step="0.01" />
                    </div>
                    <AutoNumberInput
                      label="运费" unit="元"
                      autoValue={freightAuto.amount || 0}
                      value={freightCustom}
                      onChange={(v) => setFreightOverride(v)}
                      decimals={2} step="0.01"
                    />
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">税率（%）</label>
                      <input type="number" inputMode="decimal" value={taxRate} onChange={(e) => setTaxRate(e.target.value)}
                        className={inputCls} min="0" step="0.1" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">制表人</label>
                      <select value={preparer} onChange={(e) => setPreparer(e.target.value)} className={inputCls}>
                        <option value="">请选择</option>
                        {preparers.map((p, i) => <option key={i} value={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <Stat label="运费" value={nFreight} color="#b7791f" bg="#fdf6e7" />
                    <Stat label={`小计${nFreight > 0 ? '(含运费)' : ''}`} value={subtotal} color="#374151" bg="#f4f6f5" />
                    <Stat label="税额" value={taxAmount} color="#c2410c" bg="#fdf1ea" />
                    <Stat label="合计" value={grandTotalWithTax} color="#3fa574" bg="#eef8f3" />
                  </div>
                </Section>

                {/* 3. 运费比价 */}
                <Section step="3" title="运费比价" extra="安能 / 快递 / 专线，自动取最低">
                  <FreightCompare
                    products={selectedProducts}
                    quantities={quantities}
                    freight={freight}
                    onRecommend={(amount, meta) => setFreightAuto({ amount, label: meta?.label || '' })}
                    onSelect={setFreightOverride}
                    isCustom={isFreightCustom}
                    destination={freightDest}
                    onDestinationChange={setFreightDest}
                  />
                </Section>

                {/* 4. 商务信息 */}
                <Section step="4" title="客户与商务信息">
                  <BusinessInfoForm info={businessInfo} onChange={updateInfo} />
                </Section>

                {/* 5. 报价明细（手机版列表，可点单价改价） */}
                <Section
                  step="5" title="报价明细"
                  extra={overriddenItems.length > 0
                    ? <span className="text-orange-600">已改价 {overriddenItems.length} 项 · <button onClick={() => setPriceOverrides({})} className="text-blue-600">全部恢复</button></span>
                    : '点单价可改价'}
                >
                  {belowFactory.length > 0 && (
                    <div className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-2">
                      ⚠ 低于出厂价：{belowFactory.map((i) => `${i.displayName}（出厂 ¥${i.factoryPrice}）`).join('、')}
                    </div>
                  )}
                  <div className="divide-y divide-gray-100">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-2.5">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{item.displayName}</div>
                          <div className="text-xs text-gray-400 mt-0.5 truncate">
                            {[item.spec && `${item.spec}/套`, item.boxSize, `${item.quantity} 箱`].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <EditablePrice value={item.sellPrice} onCommit={(v) => setPriceOverride(item.id, v)}
                            highlight={item.priceOverridden} />
                          <div className="text-sm font-semibold mt-0.5">¥{item.total.toFixed(2)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-gray-200 mt-1 pt-2 space-y-1 text-sm">
                    {nFreight > 0 && <Line label={`运费${freightLabel ? `（${freightLabel}）` : ''}`} value={nFreight} />}
                    <Line label={`小计${nFreight > 0 ? '（含运费）' : ''}`} value={subtotal} />
                    {nTaxRate > 0 && <Line label={`税额（${nTaxRate}%）`} value={taxAmount} />}
                    <div className="flex justify-between items-baseline pt-1">
                      <span className="font-medium">合计</span>
                      <span className="text-xl font-bold text-blue-600">¥{grandTotalWithTax.toFixed(2)}</span>
                    </div>
                    <div className="text-right text-xs text-gray-400">{chineseTotal}</div>
                  </div>
                  <button
                    onClick={handlePreview}
                    disabled={!!busy}
                    className="mt-3 w-full h-12 rounded-full bg-blue-50 text-sm font-semibold text-blue-700 flex items-center justify-center gap-2 active:bg-blue-100 disabled:opacity-60"
                  >
                    <ImageIcon size={18} /> {busy === 'preview' ? '生成中…' : '预览报价单图片'}
                  </button>
                </Section>
              </>
            )}
          </>
        )}
      </div>

      {/* 导出 / 分享用的高清模板：放在屏幕外，渲染时移回原点 */}
      {hasItems && (
        <div data-export-host aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }}>
          <QuotationSheet
            id={SHEET_ID}
            supplier={supplier}
            businessInfo={businessInfo}
            quoteNo={quoteNo || pendingQuoteNo}
            quoteDate={quoteDate}
            preparer={preparer}
            items={items}
            freight={nFreight}
            freightLabel={freightLabel}
            subtotal={subtotal}
            taxRate={nTaxRate}
            taxAmount={taxAmount}
            total={grandTotalWithTax}
            chineseTotal={chineseTotal}
          />
        </div>
      )}

      {/* 底部操作栏（单手可达） */}
      <div
        className="fixed bottom-0 left-0 right-0 lg:left-56 z-40 bg-white rounded-t-[24px]"
        style={{ paddingBottom: 'var(--sab)', boxShadow: '0 -6px 24px rgba(31,42,38,0.08)' }}
      >
        {toast && (
          <div className="absolute left-1/2 -translate-x-1/2 -top-12 px-4 py-2 rounded-full text-sm whitespace-nowrap"
            style={{ backgroundColor: 'rgba(15,23,42,0.88)', color: '#ffffff' }}>
            {toast}
          </div>
        )}
        <div className="max-w-5xl mx-auto flex items-center gap-2 px-4 py-3">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] text-gray-400 flex items-center gap-1">
              {hasItems ? `${items.length} 项 · 合计` : '未选择产品'}
              {hasItems && isSaved && <span className="text-green-600 flex items-center"><Check size={12} />已保存</span>}
            </div>
            <div className="text-xl font-bold truncate leading-tight" style={{ color: 'var(--ink)' }}>¥{grandTotalWithTax.toFixed(2)}</div>
          </div>
          <button
            onClick={() => setShowMore(true)}
            disabled={!hasItems || !!busy}
            aria-label="更多导出方式"
            className="w-12 h-12 rounded-full flex items-center justify-center text-gray-600 disabled:opacity-40"
            style={{ backgroundColor: '#f4f6f5' }}
          >
            <MoreHorizontal size={20} />
          </button>
          <button
            onClick={handleSave}
            disabled={!hasItems || !!busy || isSaved}
            className="h-12 px-4 rounded-full text-sm font-semibold bg-blue-50 text-blue-700 disabled:opacity-40"
          >
            {busy === 'save' ? '保存中' : '保存'}
          </button>
          <button
            onClick={handleShareWeChat}
            disabled={!hasItems || !!busy}
            className="h-12 px-5 rounded-full text-[15px] font-semibold flex items-center gap-1.5 disabled:opacity-40"
            style={{ backgroundColor: '#07c160', color: '#ffffff' }}
          >
            <WeChatIcon size={18} /> {busy === 'share' ? '生成中' : '发微信'}
          </button>
        </div>
      </div>

      {/* 更多：导出方式 */}
      {showMore && (
        <div className="fixed inset-0 z-50 flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowMore(false); }}>
          <div className="w-full bg-white rounded-t-[24px] p-3" style={{ paddingBottom: 'calc(var(--sab) + 8px)' }}>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-sm font-medium text-gray-500">导出报价单</span>
              <button onClick={() => setShowMore(false)} className="w-10 h-10 flex items-center justify-center text-gray-400" aria-label="关闭"><X size={20} /></button>
            </div>
            <SheetAction icon={<ImageIcon size={20} />} label="预览图片" desc="查看发给客户的效果" onClick={handlePreview} />
            <SheetAction icon={<Download size={20} />} label="导出长图" desc="保存到相册 / 发 QQ 等" onClick={() => handleExport('image')} />
            <SheetAction icon={<FileText size={20} />} label="导出 PDF" desc="A4 分页，适合打印" onClick={() => handleExport('pdf')} />
          </div>
        </div>
      )}

      {preview && (
        <SharePreviewModal
          dataUrl={preview.dataUrl}
          hint={preview.hint}
          busy={busy}
          onClose={() => setPreview(null)}
          sendLabel={preview.ready ? SEND_UI[shareEnv].label : '保存并发微信'}
          onSend={SEND_UI[shareEnv].label ? handleSendFromPreview : undefined}
          onSaveImage={handleSavePreviewImage}
          onExportPDF={() => { setPreview(null); handleExport('pdf'); }}
        />
      )}

      <FloatingScrollButton containerId="main-scroll" bottom="calc(84px + var(--sab))" />
    </div>
  );
}

function Section({ step, title, extra, children }) {
  return (
    <section className="card p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center flex-shrink-0">{step}</span>
        <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>{title}</h2>
        {extra && <span className="ml-auto text-xs text-gray-400 text-right">{extra}</span>}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, color, bg }) {
  return (
    <div className="rounded-2xl px-3 py-2.5 flex items-center justify-between" style={{ backgroundColor: bg }}>
      <span className="text-gray-500">{label}</span>
      <span className="font-bold text-sm" style={{ color }}>¥{value.toFixed(2)}</span>
    </div>
  );
}

function Line({ label, value }) {
  return (
    <div className="flex justify-between text-gray-500">
      <span className="min-w-0 truncate pr-2">{label}</span>
      <span className="text-gray-800 flex-shrink-0">¥{value.toFixed(2)}</span>
    </div>
  );
}

function SheetAction({ icon, label, desc, onClick }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl active:bg-gray-50 text-left">
      <span className="w-11 h-11 rounded-full bg-blue-50 flex items-center justify-center text-blue-700">{icon}</span>
      <span className="flex-1">
        <span className="block text-[15px] font-medium">{label}</span>
        <span className="block text-xs text-gray-400">{desc}</span>
      </span>
    </button>
  );
}
