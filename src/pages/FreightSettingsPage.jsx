import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, RotateCcw, Truck, Zap } from 'lucide-react';
import useFreightStore from '../stores/freightStore';
import { FREIGHT_PROVINCES } from '../utils/freightEngine';

const toInput = (v) => (v === null || v === undefined || v === '' ? '' : String(v));
const toNumOrNull = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

function NumInput({ value, onChange, placeholder, style }) {
  return (
    <input
      type="number" min="0" step="0.01" inputMode="decimal"
      value={toInput(value)}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder || '—'}
      className="w-full px-2 py-1.5 border border-gray-200 rounded-md text-xs text-right"
      style={style}
    />
  );
}

const BAND_LABELS = ['≤0.5kg', '≤1kg', '≤2kg', '≤3kg', '≤4kg', '≤5kg'];

export default function FreightSettingsPage() {
  const navigate = useNavigate();
  const { config, loadConfig, saveConfig, resetConfig } = useFreightStore();
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadConfig(); }, []);

  useEffect(() => {
    if (config && !draft) setDraft(JSON.parse(JSON.stringify(config)));
  }, [config]);

  if (!draft) return <div className="p-4 text-sm text-gray-400">加载中...</div>;

  // ===== 安能零担 =====
  const anengProvince = (name) =>
    draft.aneng.provinces.find((p) => p.name === name) || { name, within1: null, oneTo2: null, minCharge: null, reachable: false };

  const setAnengField = (name, field, val) => {
    const provinces = draft.aneng.provinces.map((p) =>
      p.name === name ? { ...p, [field]: toNumOrNull(val) } : p
    );
    setDraft({ ...draft, aneng: { ...draft.aneng, provinces } });
  };

  const toggleAnengReachable = (name) => {
    const provinces = draft.aneng.provinces.map((p) =>
      p.name === name ? { ...p, reachable: !(p.reachable === false) } : p
    );
    setDraft({ ...draft, aneng: { ...draft.aneng, provinces } });
  };

  // ===== 快递（中通） =====
  const expressProvince = (name) =>
    (draft.express.provinces || []).find((p) => p.name === name) || {
      name, remote: false, additional5to30: null, additionalOver30: null,
      remoteFirstPrice: null, remoteAdditional: null,
    };

  const setExpressProvince = (name, field, val) => {
    const list = [...(draft.express.provinces || [])];
    let p = list.find((x) => x.name === name);
    if (!p) {
      p = { name, remote: false, additional5to30: null, additionalOver30: null, remoteFirstPrice: null, remoteAdditional: null };
      list.push(p);
    }
    const idx = list.indexOf(p);
    list[idx] = { ...p, [field]: toNumOrNull(val) };
    setDraft({ ...draft, express: { ...draft.express, provinces: list } });
  };

  const toggleExpressRemote = (name) => {
    const p = expressProvince(name);
    setExpressProvince(name, 'remote', !p.remote);
  };

  const setExpressGlobal = (field, val) =>
    setDraft({ ...draft, express: { ...draft.express, [field]: toNumOrNull(val) } });

  const setBand = (idx, val) => {
    const bands = [...(draft.express.bands || [])];
    bands[idx] = toNumOrNull(val);
    setDraft({ ...draft, express: { ...draft.express, bands } });
  };

  const setSurcharge = (prov, val) => {
    const surcharges = { ...(draft.express.surcharges || {}) };
    surcharges[prov] = toNumOrNull(val);
    setDraft({ ...draft, express: { ...draft.express, surcharges } });
  };

  const handleSave = async () => {
    await saveConfig(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handleReset = async () => {
    if (!confirm('恢复默认运价（安能/中通均按报价单内置）？')) return;
    await resetConfig();
    setDraft(null);
  };

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate('/profile')} className="p-1"><ArrowLeft size={22} /></button>
        <h1 className="text-lg font-bold">运价设置</h1>
        <button
          onClick={handleSave}
          className="ml-auto flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-medium text-white"
          style={{ backgroundColor: saved ? '#16a34a' : '#2563eb' }}
        >
          <Save size={15} /> {saved ? '已保存' : '保存'}
        </button>
      </div>

      {/* ===== 快递运价（中通） ===== */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4">
        <div className="flex items-center gap-2 mb-1">
          <Zap size={15} className="text-orange-500" />
          <span className="text-sm font-medium">快递运价（中通）</span>
        </div>
        <p className="text-[10px] text-gray-400 mb-3">
          来源：{draft.express.source} · 计费重量 = max(实重, 抛重)，抛重 = 体积(cm³)÷泡货系数
        </p>

        {/* 非偏远地区统一设置 */}
        <div className="text-xs text-gray-500 mb-1.5">非偏远地区统一设置</div>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <div>
            <label className="block text-[10px] text-gray-400 mb-0.5">泡货系数</label>
            <NumInput value={draft.express.volumeDivisor} onChange={(v) => setExpressGlobal('volumeDivisor', v)} placeholder="10000" />
          </div>
          <div>
            <label className="block text-[10px] text-gray-400 mb-0.5">首重&gt;5kg(元/票)</label>
            <NumInput value={draft.express.firstWeight} onChange={(v) => setExpressGlobal('firstWeight', v)} placeholder="3" />
          </div>
          <div>
            <label className="block text-[10px] text-gray-400 mb-0.5">加收(元/票)</label>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-gray-400 flex-shrink-0">京</span>
              <NumInput value={draft.express.surcharges?.北京} onChange={(v) => setSurcharge('北京', v)} />
              <span className="text-[10px] text-gray-400 flex-shrink-0">沪</span>
              <NumInput value={draft.express.surcharges?.上海} onChange={(v) => setSurcharge('上海', v)} />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-6 gap-1 mb-3">
          {(draft.express.bands || []).map((b, i) => (
            <div key={i}>
              <label className="block text-[10px] text-gray-400 mb-0.5 text-center">{BAND_LABELS[i] || i + 1}</label>
              <NumInput value={b} onChange={(v) => setBand(i, v)} />
            </div>
          ))}
        </div>

        <div className="text-xs text-gray-500 mb-1">各省续重（偏远省份可切换）</div>
        <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-100">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-50">
              <tr className="text-gray-500">
                <th className="py-1.5 px-2 text-left font-medium">省份</th>
                <th className="py-1.5 px-1 text-center font-medium">偏远</th>
                <th className="py-1.5 px-1 text-right font-medium">续重5-30</th>
                <th className="py-1.5 px-2 text-right font-medium">续重30+</th>
              </tr>
            </thead>
            <tbody>
              {FREIGHT_PROVINCES.map((name) => {
                const p = expressProvince(name);
                return (
                  <tr key={name} className="border-t border-gray-100">
                    <td className="py-1 px-2 text-gray-700">
                      <div className="flex items-center gap-1">
                        <span>{name}</span>
                        {p.remote && <span className="text-[9px] text-orange-500">偏远</span>}
                      </div>
                      <button onClick={() => toggleExpressRemote(name)} className={`text-[9px] ${p.remote ? 'text-orange-500' : 'text-gray-300'}`}>
                        {p.remote ? '切非偏远' : '切偏远'}
                      </button>
                    </td>
                    <td className="py-1 px-1 text-center w-10">
                      <input type="checkbox" checked={!!p.remote} onChange={() => toggleExpressRemote(name)} />
                    </td>
                    {p.remote ? (
                      <>
                        <td className="py-1 px-1 w-20">
                          <NumInput value={p.remoteFirstPrice} onChange={(v) => setExpressProvince(name, 'remoteFirstPrice', v)} placeholder="首重" />
                        </td>
                        <td className="py-1 px-2 w-20">
                          <NumInput value={p.remoteAdditional} onChange={(v) => setExpressProvince(name, 'remoteAdditional', v)} placeholder="续重" />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-1 px-1 w-20">
                          <NumInput value={p.additional5to30} onChange={(v) => setExpressProvince(name, 'additional5to30', v)} />
                        </td>
                        <td className="py-1 px-2 w-20">
                          <NumInput value={p.additionalOver30} onChange={(v) => setExpressProvince(name, 'additionalOver30', v)} />
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===== 安能零担运价 ===== */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 mb-4">
        <div className="flex items-center gap-2 mb-1">
          <Truck size={15} className="text-blue-600" />
          <span className="text-sm font-medium">安能零担运价（按方）</span>
        </div>
        <p className="text-[10px] text-gray-400 mb-3">
          来源：{draft.aneng.source} · 更新于 {draft.aneng.generatedAt} · 运费 = max(方数×单价, 最低一票)
        </p>

        <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-100">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-50">
              <tr className="text-gray-500">
                <th className="py-1.5 px-2 text-left font-medium">省份</th>
                <th className="py-1.5 px-1 text-right font-medium">1方内</th>
                <th className="py-1.5 px-1 text-right font-medium">1.01-2方</th>
                <th className="py-1.5 px-2 text-right font-medium">最低一票</th>
              </tr>
            </thead>
            <tbody>
              {FREIGHT_PROVINCES.map((name) => {
                const p = anengProvince(name);
                const unreachable = p.reachable === false;
                return (
                  <tr key={name} className="border-t border-gray-100">
                    <td className="py-1 px-2">
                      <div className="flex items-center gap-1">
                        <span className={unreachable ? 'text-gray-400' : 'text-gray-700'}>{name}</span>
                        {unreachable && <span className="text-[9px] text-red-400">不可达</span>}
                      </div>
                      <button
                        onClick={() => toggleAnengReachable(name)}
                        className={`text-[9px] ${unreachable ? 'text-blue-500' : 'text-gray-300'}`}
                      >
                        {unreachable ? '设为可达' : '设不可达'}
                      </button>
                    </td>
                    <td className="py-1 px-1 w-20">
                      <NumInput value={unreachable ? null : p.within1} onChange={(v) => setAnengField(name, 'within1', v)} />
                    </td>
                    <td className="py-1 px-1 w-20">
                      <NumInput value={unreachable ? null : p.oneTo2} onChange={(v) => setAnengField(name, 'oneTo2', v)} />
                    </td>
                    <td className="py-1 px-2 w-20">
                      <NumInput value={unreachable ? null : p.minCharge} onChange={(v) => setAnengField(name, 'minCharge', v)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <button
        onClick={handleReset}
        className="w-full py-2.5 rounded-lg text-sm font-medium border flex items-center justify-center gap-1"
        style={{ borderColor: '#e5e7eb', color: '#6b7280' }}
      >
        <RotateCcw size={14} /> 恢复默认运价
      </button>
    </div>
  );
}
