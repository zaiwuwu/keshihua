import { useEffect, useMemo, useState } from 'react';
import { Truck, Package, Zap, MapPin, AlertCircle } from 'lucide-react';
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
 *   快递（中通）—— 每箱一票：单箱计费重 = max(单箱实重, 单箱抛重) 算单箱运费 × 箱数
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
    <div className="bg-white rounded-xl border border-gray-200 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <Truck size={15} className="text-blue-600" />
        <span className="text-sm font-medium">运费比价</span>
        <span className="text-[10px] text-gray-400 ml-auto">自动选最低价填入报价单</span>
      </div>

      {/* 收货地 */}
      <div className="space-y-2">
        <label className="block text-xs text-gray-500 flex items-center gap-1">
          <MapPin size={12} /> 收货地（安能/快递按省，专线按市/区）
        </label>
        <div className="grid grid-cols-3 gap-2">
          <select
            value={dest.province}
            onChange={(e) => setDest({ province: e.target.value, city: '', district: '' })}
            className="w-full px-2 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"
          >
            <option value="">省份</option>
            {FREIGHT_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select
            value={dest.city}
            onChange={(e) => setDest({ city: e.target.value, district: '' })}
            disabled={!dest.province}
            className="w-full px-2 py-2.5 border border-gray-200 rounded-lg text-sm bg-white disabled:bg-gray-50"
          >
            <option value="">城市</option>
            {cityList.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <select
            value={dest.district}
            onChange={(e) => setDest({ district: e.target.value })}
            disabled={!dest.city}
            className="w-full px-2 py-2.5 border border-gray-200 rounded-lg text-sm bg-white disabled:bg-gray-50"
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
        <span className="text-xs text-gray-500">专线：</span>
        {[['delivery', '送货上门'], ['pickup', '物流园自提']].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setDest({ lineMode: k })}
            className={`px-2.5 py-1 rounded-lg text-xs border ${
              dest.lineMode === k ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
        <input
          type="number" min="0" step="1" inputMode="decimal"
          value={lineManualRate}
          onChange={(e) => setLineManualRate(sanitize(e.target.value))}
          placeholder="手动元/方"
          className="ml-auto w-20 px-2 py-1 border border-gray-200 rounded-lg text-xs"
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
              className={`rounded-xl border p-2.5 flex items-center gap-2 ${
                isBest ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-sm font-medium">{r.label}</span>
                  <span className="text-[10px] text-gray-400">{r.basis}</span>
                  {isBest && <span className="text-[10px] text-green-700 bg-green-100 px-1.5 py-0.5 rounded">最低价</span>}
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
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex-shrink-0 ${
                  applied ? 'bg-green-600 text-white' : 'bg-blue-600 text-white disabled:bg-gray-200 disabled:text-gray-400'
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
