import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Upload, HardDrive, AlertCircle, CheckCircle2 } from 'lucide-react';
import db from '../db/database';
import useProductStore from '../stores/productStore';
import usePriceStore from '../stores/priceStore';
import useQuotationStore from '../stores/quotationStore';
import useCustomerStore from '../stores/customerStore';
import useSettingsStore from '../stores/settingsStore';
import {
  BACKUP_TABLES, buildBackupPayload, parseBackup, countRecords, backupFileName,
} from '../utils/backup';

const TABLE_LABELS = {
  products: '产品',
  materialPrice: '料价记录',
  quotations: '报价单',
  customers: '客户',
  settings: '设置',
};

export default function BackupPage() {
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [counts, setCounts] = useState({});
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [pending, setPending] = useState(null); // 已解析待确认的备份
  const [message, setMessage] = useState(null); // { type: 'ok'|'error', text }

  const refreshCounts = async () => {
    const data = {};
    for (const table of BACKUP_TABLES) {
      data[table] = table === 'settings'
        ? await db.settings.get(1)
        : await db[table].toArray();
    }
    setCounts(countRecords(data));
  };

  useEffect(() => { refreshCounts(); }, []);

  const readAll = async () => {
    const data = {};
    for (const table of BACKUP_TABLES) {
      data[table] = table === 'settings'
        ? await db.settings.get(1)
        : await db[table].toArray();
    }
    return data;
  };

  const handleExport = async () => {
    setExporting(true);
    setMessage(null);
    try {
      const data = await readAll();
      const payload = buildBackupPayload(data);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({ type: 'ok', text: `备份已导出：${backupFileName()}` });
    } catch (e) {
      setMessage({ type: 'error', text: '导出失败：' + e.message });
    }
    setExporting(false);
  };

  const readText = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file, 'utf-8');
  });

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMessage(null);
    setPending(null);
    try {
      const text = await readText(file);
      const result = parseBackup(text);
      if (!result.ok) {
        setMessage({ type: 'error', text: result.error });
        return;
      }
      setPending(result.payload);
    } catch (err) {
      setMessage({ type: 'error', text: '读取文件失败：' + err.message });
    }
  };

  const handleRestore = async () => {
    if (!pending) return;
    if (!window.confirm('恢复备份会覆盖当前所有数据，且无法撤销。确定继续？')) return;

    setImporting(true);
    setMessage(null);
    try {
      const { data } = pending;
      await db.transaction(
        'rw',
        db.products, db.materialPrice, db.quotations, db.customers, db.settings,
        async () => {
          await Promise.all([
            db.products.clear(),
            db.materialPrice.clear(),
            db.quotations.clear(),
            db.customers.clear(),
            db.settings.clear(),
          ]);

          if (data.products.length) await db.products.bulkAdd(data.products);
          if (data.materialPrice.length) await db.materialPrice.bulkAdd(data.materialPrice);
          if (data.quotations.length) await db.quotations.bulkAdd(data.quotations);
          if (data.customers.length) await db.customers.bulkAdd(data.customers);
          if (data.settings.length) await db.settings.bulkAdd(data.settings);
        }
      );

      await Promise.all([
        useProductStore.getState().loadProducts(),
        usePriceStore.getState().loadPrice(),
        useQuotationStore.getState().loadQuotations(),
        useCustomerStore.getState().loadCustomers(),
        useSettingsStore.getState().loadSettings(),
      ]);
      await refreshCounts();

      setPending(null);
      setMessage({ type: 'ok', text: '恢复完成，数据已更新' });
    } catch (e) {
      setMessage({ type: 'error', text: '恢复失败：' + e.message });
    }
    setImporting(false);
  };

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate(-1)} className="p-1">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-lg font-bold">数据备份</h1>
      </div>

      {/* 当前数据 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3">
          <HardDrive size={16} className="text-blue-600" />
          <span className="text-sm font-medium">当前本地数据</span>
          <span className="text-xs text-gray-400 ml-auto">共 {totalRecords} 条</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(TABLE_LABELS).map(([key, label]) => (
            <div key={key} className="bg-gray-50 rounded-lg p-2 text-center">
              <div className="text-base font-bold text-gray-700">{counts[key] ?? 0}</div>
              <div className="text-xs text-gray-400">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {message && (
        <div
          className="flex items-start gap-2 rounded-xl px-3 py-2.5 mb-3 text-xs"
          style={message.type === 'ok'
            ? { backgroundColor: '#f0fdf4', color: '#15803d' }
            : { backgroundColor: '#fef2f2', color: '#b91c1c' }}
        >
          {message.type === 'ok'
            ? <CheckCircle2 size={14} className="flex-shrink-0 mt-0.5" />
            : <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* 导出 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3">
        <div className="text-sm font-medium mb-1">导出备份</div>
        <p className="text-xs text-gray-400 mb-3">
          把产品、报价单、客户、料价记录和设置打包成一个 JSON 文件，可存到微信收藏、网盘或电脑里。
        </p>
        <button
          onClick={handleExport}
          disabled={exporting || totalRecords === 0}
          className="w-full py-2.5 rounded-xl text-sm font-medium text-white disabled:bg-gray-300 flex items-center justify-center gap-2"
          style={{ backgroundColor: exporting || totalRecords === 0 ? undefined : '#2563eb' }}
        >
          <Download size={16} />
          {exporting ? '导出中...' : '导出备份文件'}
        </button>
      </div>

      {/* 恢复 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3">
        <div className="text-sm font-medium mb-1">恢复备份</div>
        <p className="text-xs text-gray-400 mb-3">
          选择之前导出的备份文件，恢复到这台设备。会覆盖当前全部数据。
        </p>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json,text/plain,application/octet-stream,*/*"
          onChange={handleFile}
          className="hidden"
        />

        {!pending ? (
          <button
            onClick={() => fileRef.current?.click()}
            className="w-full py-2.5 rounded-xl text-sm font-medium border flex items-center justify-center gap-2"
            style={{ color: '#2563eb', borderColor: '#2563eb', backgroundColor: '#ffffff' }}
          >
            <Upload size={16} /> 选择备份文件
          </button>
        ) : (
          <div>
            <div className="bg-blue-50 rounded-lg p-3 mb-3 text-xs" style={{ color: '#1e40af' }}>
              <div className="font-medium mb-1">备份内容预览</div>
              <div className="space-y-0.5">
                {Object.entries(TABLE_LABELS).map(([key, label]) => (
                  <div key={key} className="flex justify-between">
                    <span>{label}</span>
                    <span>{pending.counts?.[key] ?? 0} 条</span>
                  </div>
                ))}
                <div className="flex justify-between pt-1 border-t border-blue-200 mt-1">
                  <span>导出时间</span>
                  <span>
                    {pending.exportedAt
                      ? new Date(pending.exportedAt).toLocaleString('zh-CN')
                      : '未知'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setPending(null)}
                className="flex-1 py-2.5 rounded-xl text-sm bg-gray-100 text-gray-600"
              >
                取消
              </button>
              <button
                onClick={handleRestore}
                disabled={importing}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-60"
                style={{ backgroundColor: '#dc2626' }}
              >
                {importing ? '恢复中...' : '确认恢复'}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-400 px-1">
        提示：数据只存在这台设备的浏览器里。换手机或清除浏览器数据前，请先导出备份。
      </p>
    </div>
  );
}
