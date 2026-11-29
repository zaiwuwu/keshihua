import { useMemo, useState } from 'react';
import { Truck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { recommendTrucks, DEFAULT_FILL_RATE } from '../utils/truckEngine';

const pct = (r) => `${Math.min(999, Math.round(r * 100))}%`;
const FILL_OPTIONS = [0.75, 0.8, 0.85, 0.9, 0.95];

function Bar({ label, ratio, text }) {
  const over = ratio > 1;
  const color = over ? '#dc2626' : ratio > 0.9 ? '#f97316' : '#3fa574';
  return (
    <div>
      <div className="flex justify-between text-[11px] text-gray-500 mb-0.5">
        <span>{label}</span>
        <span style={{ color }}>{text} · {pct(ratio)}</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, ratio * 100)}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

/**
 * 车型推荐：同时校验 体积（按装载系数）、载重、单箱尺寸，
 * 推荐能装下的最小车型；装不下时给出多车拼车方案。
 */
export default function TruckRecommendation({ volume, weight, boxes }) {
  const [fillRate, setFillRate] = useState(DEFAULT_FILL_RATE);
  const { list, best, plan } = useMemo(
    () => recommendTrucks({ volume, weight, boxes, fillRate }),
    [volume, weight, boxes, fillRate]
  );

  if (!(volume > 0) && !(weight > 0)) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Truck size={14} className="text-gray-500" />
        <span className="text-sm font-medium text-gray-600">推荐车型</span>
        <label className="ml-auto text-[11px] text-gray-400 flex items-center gap-1">
          装载系数
          <select
            value={fillRate}
            onChange={(e) => setFillRate(parseFloat(e.target.value))}
            className="border border-gray-200 rounded px-1 py-0.5 text-[11px] bg-white text-gray-600"
          >
            {FILL_OPTIONS.map((r) => <option key={r} value={r}>{Math.round(r * 100)}%</option>)}
          </select>
        </label>
      </div>

      {best ? (
        <div className="rounded-xl border-2 border-blue-500 bg-blue-50 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{best.icon}</span>
            <div className="flex-1">
              <div className="font-bold text-base text-blue-700 flex items-center gap-1">
                {best.name} <CheckCircle2 size={14} />
              </div>
              <div className="text-[11px] text-gray-500">{best.note}</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
            <div className="bg-white rounded-lg py-1.5">
              <div className="text-gray-400">货箱内尺寸</div>
              <div className="font-medium text-gray-700">{best.length}×{best.width}×{best.height}m</div>
            </div>
            <div className="bg-white rounded-lg py-1.5">
              <div className="text-gray-400">容积 / 可装</div>
              <div className="font-medium text-gray-700">{best.capacity} / {best.usable}方</div>
            </div>
            <div className="bg-white rounded-lg py-1.5">
              <div className="text-gray-400">额定载重</div>
              <div className="font-medium text-gray-700">{best.maxLoadKg >= 1000 ? `${best.maxLoadKg / 1000}吨` : `${best.maxLoadKg}kg`}</div>
            </div>
          </div>
          <Bar label="体积占用" ratio={best.volRatio} text={`${volume.toFixed(2)} / ${best.usable} 方`} />
          <Bar label="载重占用" ratio={best.weightRatio} text={`${weight.toFixed(0)} / ${best.maxLoadKg} kg`} />
          <p className="text-[11px] text-gray-500">还可再装约 <b>{best.remaining}</b> 方</p>
        </div>
      ) : plan ? (
        <div className="rounded-xl border-2 border-red-400 bg-red-50 p-3 space-y-1">
          <div className="flex items-center gap-1 font-bold text-red-600 text-sm">
            <AlertTriangle size={14} /> 单车装不下，建议分车
          </div>
          {plan.map((p) => (
            <div key={p.truck.id} className="text-sm text-gray-700">
              {p.truck.icon} {p.truck.name} × <b>{p.count}</b> 台
              <span className="text-[11px] text-gray-400 ml-1">（每台可装 {p.truck.usable} 方 / {p.truck.maxLoadKg / 1000} 吨）</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl bg-orange-50 p-3 text-xs text-orange-600">纸箱尺寸超过所有车型货箱，请核对包装尺寸</div>
      )}

      {/* 全部车型对比 */}
      <details>
        <summary className="text-xs text-gray-400 cursor-pointer">查看全部车型对比（{list.length} 种）</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-gray-400 border-b border-gray-100">
                <th className="text-left py-1 font-normal">车型</th>
                <th className="text-right py-1 font-normal">内尺寸(m)</th>
                <th className="text-right py-1 font-normal">可装方</th>
                <th className="text-right py-1 font-normal">载重</th>
                <th className="text-right py-1 font-normal">本单</th>
              </tr>
            </thead>
            <tbody>
              {list.map((t) => (
                <tr
                  key={t.id}
                  className={`border-b border-gray-50 ${best?.id === t.id ? 'bg-blue-50 font-medium' : ''}`}
                >
                  <td className="py-1.5">{t.icon} {t.name}</td>
                  <td className="py-1.5 text-right text-gray-500">{t.length}×{t.width}×{t.height}</td>
                  <td className="py-1.5 text-right text-gray-500">{t.usable}</td>
                  <td className="py-1.5 text-right text-gray-500">{t.maxLoadKg / 1000}t</td>
                  <td className="py-1.5 text-right">
                    {t.fits
                      ? <span className="text-green-600">✓ {pct(Math.max(t.volRatio, t.weightRatio))}</span>
                      : <span className="text-red-500">{t.reasons.join('/')}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[10px] text-gray-300 mt-1">
            可装方 = 容积 × 装载系数（纸箱堆码留缝）；重量为产品净重，未含纸箱。车型尺寸为行业常见值，以实际车辆为准。
          </p>
        </div>
      </details>
    </div>
  );
}
