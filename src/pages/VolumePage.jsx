import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, X, Calculator, Package, AlertCircle, MapPin, FileText } from 'lucide-react';
import useProductStore from '../stores/productStore';
import TruckRecommendation from '../components/TruckRecommendation';
import AutoNumberInput from '../components/AutoNumberInput';
import { calcOrderLoad, parseBoxDims, round2 } from '../utils/freightEngine';
import { PROVINCES, getCityList, getDistrictList, calcLineFreight, logisticsMeta } from '../utils/logistics';

const round3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;
const fmtDims = (d) => (d ? `${d.length}×${d.width}×${d.height}cm` : '未填箱规尺寸');

/**
 * 方数计算：选产品 → 填箱数 → 自动算体积/重量 → 专线物流运费（送货上门 / 物流园自提）→ 车型推荐。
 * 安能 / 快递 比价在新建报价单页完成，本页可一键带入报价单。
 */
export default function VolumePage() {
  const navigate = useNavigate();
  const { products, loadProducts } = useProductStore();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [boxQuantities, setBoxQuantities] = useState({}); // productId → 箱数
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [manualVolume, setManualVolume] = useState(null); // null = 自动计算
  const [manualWeight, setManualWeight] = useState(null);
  const [manualRates, setManualRates] = useState({ delivery: '', pickup: '' });

  useEffect(() => { loadProducts(); }, []);

  const kw = search.toLowerCase();
  const filtered = search
    ? products.filter((p) =>
        (p.name || '').toLowerCase().includes(kw) || (p.category || '').toLowerCase().includes(kw))
    : products;

  const toggleProduct = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };
  const updateBoxQty = (id, val) => {
    setBoxQuantities((q) => ({ ...q, [id]: Math.max(0, parseInt(val, 10) || 0) }));
  };
  const removeProduct = (id) => {
    setSelectedIds((prev) => prev.filter((i) => i !== id));
    setBoxQuantities((prev) => { const next = { ...prev }; delete next[id]; return next; });
  };

  const selectedProducts = products.filter((p) => selectedIds.includes(p.id));
  const load = calcOrderLoad(selectedProducts, boxQuantities);
  const activeItems = load.items.filter((it) => it.boxes > 0);

  const toNonNeg = (v) => Math.max(0, parseFloat(v) || 0);
  const billableVolume = manualVolume === null ? load.volume : toNonNeg(manualVolume);
  const billableWeight = manualWeight === null ? load.weight : toNonNeg(manualWeight);

  // 专线物流：送货上门 / 物流园自提 同时计算
  const cityList = province ? getCityList(province) : [];
  const districtList = province && city ? getDistrictList(province, city) : [];
  const lineResult = (mode) => {
    if (!province || !city) return { available: false, note: '请选择省份和城市' };
    if (mode === 'delivery' && !district) return { available: false, note: '请选择区县' };
    return calcLineFreight(billableVolume, { province, city, district, mode, manualRate: manualRates[mode] });
  };
  const delivery = lineResult('delivery');
  const pickup = lineResult('pickup');
  const cheaper = delivery.available && pickup.available
    ? (pickup.amount < delivery.amount ? 'pickup' : 'delivery')
    : null;

  const truckBoxes = activeItems.filter((it) => it.dims).map((it) => it.dims);

  // 带入报价单：产品 + 箱数 + 收货地；报价单页再做 安能 / 快递 / 专线 三方比价并自动填入最低价
  const goToQuotation = () => {
    navigate('/quotation/new', {
      state: {
        editData: {
          selectedIds: activeItems.map((it) => it.id),
          quantities: Object.fromEntries(activeItems.map((it) => [it.id, it.boxes])),
          freight: '',
          // 自定义的方数 / 重量一并带入（null = 报价单页继续自动计算）
          freightDest: { province, city, district, lineMode: 'delivery', volume: manualVolume, weight: manualWeight },
          businessInfo: {},
          fromVolume: true, // 仍按设置自动带出默认加价 / 制表人
        },
      },
    });
  };

  const sanitize = (v) => (parseFloat(v) < 0 ? '' : v);

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate('/quotation')} className="p-1"><ArrowLeft size={22} /></button>
        <h1 className="text-lg font-bold">方数计算</h1>
        <span className="text-xs text-gray-400 ml-auto">选产品 → 填箱数 → 专线运费</span>
      </div>

      {/* 1. 选择产品 */}
      <div className="mb-4">
        <h2 className="text-sm font-medium mb-2 text-gray-500 flex items-center gap-1">
          <Package size={14} /> 选择产品
        </h2>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索产品名称或分类..."
            className="w-full h-12 pl-10 pr-4 bg-white rounded-2xl text-base outline-none border-2 border-transparent focus:border-blue-400"
          />
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1">
          {filtered.slice(0, 50).map((p) => {
            const isSelected = selectedIds.includes(p.id);
            const dims = parseBoxDims(p);
            return (
              <div
                key={p.id}
                onClick={() => toggleProduct(p.id)}
                className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition ${
                  isSelected ? 'bg-blue-50 border border-blue-300' : 'bg-white border border-gray-100'
                }`}
              >
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  isSelected ? 'bg-blue-600 border-blue-600' : 'border-gray-300'
                }`}>
                  {isSelected && <span className="text-white text-[10px]">✓</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{p.name}</div>
                  <div className="text-xs text-gray-400">
                    {p.category} · {p.spec ? `${p.spec}套/箱` : '-'} · {p.weightGrams || '-'}g · {fmtDims(dims)}
                  </div>
                </div>
                {!dims && (
                  <span className="text-[10px] text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded flex-shrink-0">缺尺寸</span>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && <p className="text-center text-gray-400 text-sm py-6">无匹配产品</p>}
        </div>
      </div>

      {/* 2. 填箱数 */}
      {selectedProducts.length > 0 && (
        <div className="mb-4">
          <h2 className="text-sm font-medium mb-2 text-gray-500 flex items-center gap-1">
            <Calculator size={14} /> 输入箱数
          </h2>
          <div className="space-y-2">
            {load.items.map((it) => (
              <div
                key={it.id}
                className={`rounded-2xl p-3 ${it.hasDim ? 'bg-white' : 'bg-orange-50'}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{it.name}</div>
                    <div className="text-xs text-gray-400">
                      {fmtDims(it.dims)} · {it.perBox}套/箱 · {it.hasWeight ? `${round2(it.boxWeight)}kg/箱` : '缺克重'}
                    </div>
                  </div>
                  <button onClick={() => removeProduct(it.id)} className="p-1 text-gray-300 hover:text-red-500 ml-2">
                    <X size={16} />
                  </button>
                </div>
                {!it.hasDim && (
                  <div className="flex items-center gap-1 text-xs text-orange-600 mb-2">
                    <AlertCircle size={12} /> 未填箱规尺寸，体积无法计算（请在产品里补充）
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">箱数</span>
                    <input
                      type="number" min="0" inputMode="numeric"
                      value={boxQuantities[it.id] || ''}
                      onChange={(e) => updateBoxQty(it.id, e.target.value)}
                      className="w-20 h-10 px-2 rounded-full text-base font-semibold text-center outline-none border-2 border-transparent focus:border-blue-400" style={{ backgroundColor: '#f4f6f5' }}
                    />
                  </div>
                  {it.boxes > 0 && (
                    <div className="flex-1 text-right text-[11px] text-gray-500 leading-tight">
                      {it.hasDim && <div>{round3(it.singleBoxVol)}方 × {it.boxes} = <b className="text-blue-600">{round3(it.volume)} 方</b></div>}
                      {it.hasWeight && <div>{round2(it.boxWeight)}kg × {it.boxes} = <b>{round2(it.weight)} kg</b></div>}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {activeItems.length > 0 && (
            <div className="grid grid-cols-4 gap-2 mt-3 text-center">
              <div className="rounded-2xl p-2.5 bg-[#f4f6f5]">
                <div className="text-[10px] text-gray-400">总箱数</div>
                <div className="text-base font-bold text-gray-700">{load.boxes}</div>
              </div>
              <div className="rounded-2xl p-2.5 bg-[#f4f6f5]">
                <div className="text-[10px] text-gray-400">总套数</div>
                <div className="text-base font-bold text-gray-700">{load.sets.toLocaleString()}</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-2">
                <div className="text-[10px] text-gray-400">总方数</div>
                <div className="text-base font-bold text-blue-600">{round3(load.volume)}</div>
              </div>
              <div className="rounded-2xl p-2.5 bg-[#f4f6f5]">
                <div className="text-[10px] text-gray-400">总重量kg</div>
                <div className="text-base font-bold text-gray-700">{round2(load.weight)}</div>
              </div>
            </div>
          )}
          {load.missingDim.length > 0 && (
            <p className="text-[11px] text-orange-600 mt-2">⚠ {load.missingDim.length} 个产品缺箱规尺寸，体积未计入</p>
          )}
        </div>
      )}

      {/* 3. 专线物流运费：送货上门 / 物流园自提 */}
      <div className="mb-4">
        <h2 className="text-sm font-medium mb-2 text-gray-500 flex items-center gap-1">
          <MapPin size={14} /> 专线物流运费（按方）
        </h2>
        <div className="card p-3 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <select
              value={province}
              onChange={(e) => { setProvince(e.target.value); setCity(''); setDistrict(''); }}
              className="field" style={{ padding: '0 8px' }}
            >
              <option value="">省份</option>
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              value={city}
              onChange={(e) => { setCity(e.target.value); setDistrict(''); }}
              disabled={!province}
              className="field disabled:opacity-50" style={{ padding: '0 8px' }}
            >
              <option value="">城市</option>
              {cityList.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              disabled={!city}
              className="field disabled:opacity-50" style={{ padding: '0 8px' }}
            >
              <option value="">区县</option>
              {districtList.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <AutoNumberInput
              label="计费方数" unit="方" autoValue={load.volume}
              value={manualVolume} onChange={setManualVolume} decimals={3} step="0.001"
            />
            <AutoNumberInput
              label="订单重量" unit="kg" autoValue={load.weight}
              value={manualWeight} onChange={setManualWeight} decimals={2} step="0.01"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[['delivery', '送货上门', delivery], ['pickup', '不送货（物流园自提）', pickup]].map(([mode, label, r]) => (
              <div
                key={mode}
                className={`rounded-2xl border-2 p-3 flex flex-col ${
                  cheaper === mode ? 'border-blue-500 bg-blue-50' : 'border-transparent bg-[#f6f8f7]'
                }`}
              >
                <div className="flex items-center gap-1 mb-1">
                  <span className="text-xs font-medium">{label}</span>
                  {cheaper === mode && <span className="text-[10px] text-white bg-blue-500 px-2 py-0.5 rounded-full">更省</span>}
                </div>
                {r.available ? (
                  <>
                    <div className="text-xl font-bold text-gray-800">¥{r.amount.toFixed(2)}</div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{r.detail}</div>
                    {r.note && <div className="text-[10px] text-orange-500 mt-0.5">{r.note}</div>}
                  </>
                ) : (
                  <div className="text-[11px] text-gray-400 py-1">{r.note}</div>
                )}
                <input
                  type="number" min="0" step="1" inputMode="decimal"
                  value={manualRates[mode]}
                  onChange={(e) => setManualRates((m) => ({ ...m, [mode]: sanitize(e.target.value) }))}
                  placeholder="手填 元/方"
                  className="mt-2 w-full h-9 px-3 rounded-full text-sm bg-white outline-none border-2 border-transparent focus:border-blue-400"
                />
              </div>
            ))}
          </div>

          <p className="text-[10px] text-gray-300">
            运价来源：{logisticsMeta.source} · {logisticsMeta.origin}始发 · 运费 = 运价（元/方）× 方数
          </p>
        </div>
      </div>

      {/* 4. 车型推荐 */}
      {billableVolume > 0 && (
        <div className="card p-4 mb-4">
          <TruckRecommendation volume={billableVolume} weight={billableWeight} boxes={truckBoxes} />
        </div>
      )}

      {/* 5. 带入报价单 */}
      {activeItems.length > 0 && (
        <button
          onClick={goToQuotation}
          className="w-full flex items-center justify-center gap-1.5 py-3 bg-blue-600 text-white rounded-xl text-sm font-medium"
        >
          <FileText size={16} /> 带入报价单（自动比价 安能 / 快递 / 专线）
        </button>
      )}

      {selectedProducts.length === 0 && (
        <div className="text-center py-12">
          <Package size={48} className="text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400 text-sm">请在上方选择需要计算方数的产品</p>
          <p className="text-gray-300 text-xs mt-1">产品需填写箱规尺寸（长×宽×高）</p>
        </div>
      )}
    </div>
  );
}
