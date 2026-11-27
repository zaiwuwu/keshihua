import { RotateCcw } from 'lucide-react';

const fmt = (n, decimals) => {
  if (!(n > 0)) return '';
  const f = 10 ** decimals;
  return String(Math.round((n + Number.EPSILON) * f) / f);
};

/**
 * 自动计算 + 可手动修改的数字输入框。
 *   value === null  → 自动模式：显示并跟随 autoValue（产品/箱数变化时实时更新）
 *   value 为字符串  → 手动模式：显示用户输入（允许清空后重新输入，不会被自动值顶回去）
 * 手动模式下显示「已修改」标签与「恢复自动」按钮，并提示自动计算值。
 */
export default function AutoNumberInput({
  label, icon, unit, autoValue, value, onChange, decimals = 3, step = '0.001',
}) {
  const isManual = value !== null && value !== undefined;
  const display = isManual ? value : fmt(autoValue, decimals);
  const autoText = fmt(autoValue, decimals) || '0';

  return (
    <div>
      <div className="flex items-center gap-1 mb-1">
        <label className="text-xs text-gray-500 flex items-center gap-1">
          {icon}{label}{unit && `（${unit}）`}
        </label>
        <span
          className={`ml-auto text-[10px] px-1.5 py-0.5 rounded ${
            isManual ? 'bg-orange-100 text-orange-600' : 'bg-green-100 text-green-700'
          }`}
        >
          {isManual ? '已修改' : '自动'}
        </span>
      </div>
      <div className="relative">
        <input
          type="number" min="0" step={step} inputMode="decimal"
          value={display}
          onChange={(e) => onChange(parseFloat(e.target.value) < 0 ? '' : e.target.value)}
          onFocus={(e) => e.target.select()}
          placeholder={isManual ? '输入数值' : '选产品填数量后自动计算'}
          className={`w-full px-3 py-2 pr-9 border rounded-lg text-sm ${
            isManual ? 'border-orange-300 bg-orange-50/40' : 'border-gray-200'
          }`}
        />
        {isManual && (
          <button
            type="button"
            onClick={() => onChange(null)}
            title="恢复自动计算"
            className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-blue-600"
          >
            <RotateCcw size={14} />
          </button>
        )}
      </div>
      {isManual && (
        <p className="text-[10px] text-gray-400 mt-0.5">自动计算值：{autoText}{unit}，点 ↺ 恢复</p>
      )}
    </div>
  );
}
