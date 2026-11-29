import { useEffect, useMemo, useState } from 'react';
import { Package, Zap, MapPin, AlertCircle } from 'lucide-react';
import useFreightStore from '../stores/freightStore';
import AutoNumberInput from './AutoNumberInput';
import {
  FREIGHT_PROVINCES, calcAnengFreight, calcExpressFreightByBox, calcOrderLoad, round2,
} from '../utils/freightEngine';
import { getCityList, getDistrictList, calcLineFreight } from '../utils/logistics';

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const round3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;

/**
 * 运费三方对比（报价单用）：
 *   安能零担 —— 按体积（方）
 *   快递（中通）—— 每箱一票：单箱重 = 长×宽×高(cm) ÷ 10000 算单箱运费 × 箱数
 *   专线物流 —— 按体积（方），送货上门 / 物流园自提
 * 体积 / 重量按「单箱尺寸 × 箱数」「克重 × 规格 × 箱数」自动计算，可手动改。
 * 自动采用最低价计入报价单运费；手动点「采用」或手改运费后不再自动覆盖。
 *
 * destination: { province, city, district, lineMode, volume, weight }，由父组件持有（便于保存 / 回填）；
 *   volume / weight 为 null 表示自动计算，字符串表示用户自定义。
 */
export default function FreightCompare({
  products, quantities, freight, destination, onDestinationChange,
  onRecommend, // (amount|null, meta) 最低价变化时回调 → 父组件作为运费自动值
  onSelect, // (amount|null, meta) 用户点「采用」= 自定义运费；null = 恢复自动
  isCustom = false, // 父组件运费当前是否为自定义
}) {
  const { config, loadConfig } = useFreightStore();
  const [lineManualRate, setLineManualRate] = useState('');

  useEffect(() => { loadConfig(); }, []);

  const dest = { province: '', city: '', district: '', lineMode: 'delivery', ...(destination || {}) };
  const setDest = (patch) => onDestinationChange?.({ ...dest, ...patch });
  // 自定义体积 / 重量：null 或未设置 = 自动计算
  const volumeOverride = dest.volume ?? null;
  const weightOverride = dest.weight ?? null;
  const setVolumeOverride = (v) => setDest({ volume: v });
  const setWeightOverride = (v) => setDest({ weight: v });

  const load = useMemo(() => calcOrderLoad(products, quantities), [products, quantities]);
  const volume = volumeOverride === null ? load.volume : num(volumeOverride);

  const aneng = useMemo(
    () => calcAnengFreight(volume, dest.province, config?.aneng),
    [volume, dest.province, config?.aneng]
  );
  const express = useMemo(
    // 快递每箱一票：单箱运费 × 箱数
    () => calcExpressFreightByBox(load, dest.province, config?.express, {
      weight: weightOverride, volume: volumeOverride,
    }),
    [load, weightOverride, volumeOverride, dest.province, config?.express]
  );
  const line = useMemo(() => {
    if (!dest.province) return { available: false, amount: 0, note: '请选择收货省份' };
    if (!dest.city) return { available: false, amount: 0, note: '请选择城市' };
    if (dest.lineMode === 'delivery' && !dest.district) return { available: false, amount: 0, note: '请选择区县' };
    return calcLineFreight(volume, {
      province: dest.province, city: dest.city, district: dest.district,
      mode: dest.lineMode, manualRate: lineManualRate,
    });
  }, [volume, dest.province, dest.city, dest.district, dest.lineMode, lineManualRate]);

  const list = [
    { key: 'aneng', label: '安能零担', basis: '按体积', ...aneng },
    { key: 'express', label: '中通快递', basis: '按箱', ...express },
    { key: 'line', label: `专线物流·${dest.lineMode === 'pickup' ? '自提' : '送货'}`, basis: '按体积', ...line },
  ];
  const available = list.filter((r) => r.available);
  const recommended = available.length
    ? available.reduce((a, b) => (a.amount <= b.amount ? a : b))
    : null;
  const recommendedAmount = recommended ? recommended.amount : null;

  const currentFreight = num(freight);
  const appliedKey = currentFreight > 0
    ? list.find((r) => r.available && Math.abs(r.amount - currentFreight) < 0.005)?.key
    : null;

  // 最低价作为运费「自动值」上报给父组件（父组件未自定义时直接使用）
  useEffect(() => {
    onRecommend?.(recommendedAmount, recommended ? { key: recommended.key, label: recommended.label } : null);
  }, [recommendedAmount, recommended?.key, recommended?.label]);

  const sanitize = (v) => (parseFloat(v) < 0 ? '' : v);
  const cityList = dest.province ? getCityList(dest.province) : [];
  const districtList = dest.province && dest.city ? getDistrictList(dest.province, dest.city) : [];
  const activeCount = load.items.filter((it) => it.boxes > 0).length;

  return (
    <div className="space-y-3">
      {/* 收货地 */}
      <div className="space-y-2">
        <label className="block text-xs text-gray-500 flex items-center gap-1">
          <MapPin size={12} /> 收货地（安能/快递按省，专线按市/区）
        </label>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={dest.province}
            onChange={(e) => setDest({ province: e.target.value, city: '', district: '' })}
            className="field" style={{ padding: '0 8px' }}
          >
            <option value="">省份</option>
            {FREIGHT_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select
            value={dest.city}
            onChange={(e) => setDest({ city: e.target.value, district: '' })}
            disabled={!dest.province}
            className="field disabled:opacity-50" style={{ padding: '0 8px' }}
          >
            <option value="">城市</option>
            {cityList.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <select
            value={dest.district}
            onChange={(e) => setDest({ district: e.target.value })}
            disabled={!dest.city}
            className="field disabled:opacity-50" style={{ padding: '0 8px' }}
          >
            <option value="">区县</option>
            {districtList.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* 体积 / 重量：默认自动计算，可手动修改，↺ 恢复自动 */}
      <div className="grid grid-cols-2 gap-2">
        <AutoNumberInput
          label="订单体积" unit="方" icon={<Package size={12} />}
          autoValue={load.volume} value={volumeOverride} onChange={setVolumeOverride}
          decimals={3} step="0.001"
        />
        <AutoNumberInput
          label="订单重量" unit="kg" icon={<Zap size={12} />}
          autoValue={load.weight} value={weightOverride} onChange={setWeightOverride}
          decimals={2} step="0.01"
        />
      </div>

      {/* 计算明细 */}
      {activeCount > 0 && (
        <details className="text-[11px] text-gray-500">
          <summary className="cursor-pointer">
            计算明细：{load.boxes} 箱 · {round3(load.volume)} 方 · {round2(load.weight)} kg
          </summary>
          <div className="mt-1 space-y-0.5">
            {load.items.filter((it) => it.boxes > 0).map((it) => (
              <div key={it.id} className="flex justify-between gap-2">
                <span className="truncate">{it.name}</span>
                <span className="flex-shrink-0 text-gray-400">
                  {it.hasDim ? `${round3(it.singleBoxVol)}方` : '缺尺寸'}
                  {' · '}
                  {it.hasWeight ? `${round2(it.boxWeight)}kg` : '缺克重'}
                  {' × '}{it.boxes}箱
                </span>
              </div>
            ))}
            <p className="text-gray-400 pt-1">
              体积 = 单箱长×宽×高 ÷ 1,000,000 × 箱数；重量 = 克重 × 规格(套/箱) × 箱数 ÷ 1000（不含纸箱）
            </p>
          </div>
        </details>
      )}
      {(load.missingDim.length > 0 || load.missingWeight.length > 0) && (
        <div className="text-[11px] text-orange-600 bg-orange-50 rounded-lg p-2 space-y-0.5">
          {load.missingDim.length > 0 && (
            <div className="flex gap-1"><AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
              缺箱规尺寸，体积未计入：{load.missingDim.map((x) => x.name).join('、')}
            </div>
          )}
          {load.missingWeight.length > 0 && (
            <div className="flex gap-1"><AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
              缺成套克重，重量未计入：{load.missingWeight.map((x) => x.name).join('、')}
            </div>
          )}
        </div>
      )}

      {/* 专线方式 */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-500 whitespace-nowrap">专线</span>
        {[['delivery', '送货上门'], ['pickup', '物流园自提']].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setDest({ lineMode: k })}
            className={`h-9 px-3 rounded-full text-sm whitespace-nowrap font-medium ${
              dest.lineMode === k ? 'bg-blue-600 text-white' : 'text-gray-600'
            }`}
            style={dest.lineMode === k ? undefined : { backgroundColor: '#f4f6f5' }}
          >
            {label}
          </button>
        ))}
        <input
          type="number" min="0" step="1" inputMode="decimal"
          value={lineManualRate}
          onChange={(e) => setLineManualRate(sanitize(e.target.value))}
          placeholder="手动元/方"
          className="field ml-auto min-w-0" style={{ width: 92, height: 36, fontSize: 14, padding: '0 10px' }}
        />
      </div>

      {/* 三方对比 */}
      <div className="space-y-2">
        {list.map((r) => {
          const isBest = recommended?.key === r.key;
          const applied = r.key === appliedKey;
          return (
            <div
              key={r.key}
              className={`rounded-2xl border-2 p-3 flex items-center gap-2 ${
                isBest ? 'border-blue-500 bg-blue-50' : 'border-transparent'
              }`}
              style={isBest ? undefined : { backgroundColor: '#f6f8f7' }}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-medium">{r.label}</span>
                  <span className="text-[10px] text-gray-400">{r.basis}</span>
                  {isBest && <span className="text-[10px] text-white bg-blue-500 px-2 py-0.5 rounded-full">最低价</span>}
                </div>
                <div className="text-[10px] text-gray-400 truncate">
                  {r.available ? r.detail : r.note}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className={`text-base font-bold ${r.available ? 'text-gray-800' : 'text-gray-300'}`}>
                  {r.available ? `¥${r.amount.toFixed(2)}` : '—'}
                </div>
              </div>
              <button
                disabled={!r.available}
                onClick={() => onSelect(r.amount.toFixed(2), { key: r.key, label: r.label })}
                className={`h-9 px-4 rounded-full text-sm font-semibold flex-shrink-0 ${
                  applied ? 'bg-blue-600 text-white' : 'bg-white text-blue-700 disabled:text-gray-300'
                }`}
              >
                {applied ? '已填入' : '采用'}
              </button>
            </div>
          );
        })}
      </div>
      {isCustom && (
        <button
          onClick={() => onSelect(null)}
          className="text-[11px] text-blue-600"
        >
          恢复自动选最低价
        </button>
      )}
    </div>
  );
}
