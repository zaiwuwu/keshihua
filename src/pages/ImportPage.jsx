import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { parseExcelFile, mapExcelRows } from '../utils/excelParser';
import { matchImportedRows } from '../utils/importMatcher';
import useProductStore from '../stores/productStore';

export default function ImportPage() {
  const navigate = useNavigate();
  const { products, loadProducts, addProducts, updatePricesFromImport } = useProductStore();
  // null = 自动：系统已有产品默认「更新价格/箱规」，否则「新增产品」
  const [modeChoice, setModeChoice] = useState(null);
  const [preview, setPreview] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const mode = modeChoice ?? (products.length > 0 ? 'update' : 'add');

  useEffect(() => { loadProducts(); }, []);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const rows = await parseExcelFile(file);
    const mapped = mapExcelRows(rows);
    setPreview(mapped);
    setResult(null);
  };

  // 更新模式下预先匹配，让用户导入前就知道哪些能对上、哪些会被忽略
  const match = useMemo(() => {
    if (mode !== 'update' || !preview) return null;
    return matchImportedRows(products, preview);
  }, [mode, preview, products]);

  const matchedIndexes = useMemo(() => {
    if (!match) return null;
    return new Set(
      match.rowResults.filter((r) => r.product).map((r) => r.index)
    );
  }, [match]);

  const handleImport = async () => {
    if (!preview || importing) return;
    setImporting(true);
    try {
      if (mode === 'update') {
        const r = await updatePricesFromImport(preview);
        setResult(r);
      } else {
        await addProducts(preview);
        navigate('/quotation');
      }
    } finally {
      setImporting(false);
    }
  };

  const reset = () => {
    setPreview(null);
    setResult(null);
  };

  return (
    <div className="p-4 pb-20">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate('/quotation')} className="p-1"><ArrowLeft size={22} /></button>
        <h1 className="text-lg font-bold">导入 Excel</h1>
      </div>

      {/* 导入模式 */}
      <div className="grid grid-cols-2 gap-2 mb-2">
        <button
          onClick={() => { setModeChoice('add'); setResult(null); }}
          className={`py-2.5 rounded-xl text-sm font-medium border transition ${
            mode === 'add' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'
          }`}
        >
          新增产品
        </button>
        <button
          onClick={() => { setModeChoice('update'); setResult(null); }}
          className={`py-2.5 rounded-xl text-sm font-medium border transition ${
            mode === 'update' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'
          }`}
        >
          更新价格/箱规
        </button>
      </div>
      <p className="text-xs text-gray-400 mb-4">
        {mode === 'add'
          ? '把表格中的所有行作为新产品导入，可能与已有产品重复。'
          : '按产品名称匹配已有产品，更新「当日料价」「出厂价格」「箱规尺寸」，表格中为空的项保留原值，不会新建任何产品。'}
      </p>

      {result ? (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 size={20} className="text-green-600" />
            <h2 className="font-bold text-sm">更新完成</h2>
          </div>
          <div className="space-y-1.5 text-sm">
            <p className="text-gray-700">已更新 <span className="font-bold text-green-600">{result.updated}</span> 个产品</p>
            {result.boxUpdated > 0 && (
              <p className="text-gray-500 text-xs">其中 {result.boxUpdated} 个更新了箱规尺寸</p>
            )}
            {result.skipped > 0 && (
              <p className="text-gray-500 text-xs">跳过 {result.skipped} 条：表格中价格和箱规都为空的匹配行，保留原值</p>
            )}
            {result.unmatched > 0 && (
              <p className="text-gray-500 text-xs flex items-start gap-1">
                <AlertTriangle size={14} className="text-yellow-500 mt-0.5 flex-shrink-0" />
                <span>
                  {result.unmatched} 条产品在系统中不存在，已忽略（未新建）：
                  {result.unmatchedNames.slice(0, 5).join('、')}
                  {result.unmatchedNames.length > 5 ? ' 等' : ''}
                </span>
              </p>
            )}
          </div>
          <button
            onClick={() => navigate('/quotation')}
            className="w-full mt-4 py-3 bg-blue-600 text-white rounded-xl font-medium text-sm"
          >
            返回产品列表
          </button>
        </div>
      ) : !preview ? (
        <label className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-blue-400 transition">
          <Upload size={40} className="text-gray-300 mb-3" />
          <p className="text-gray-500 text-sm">点击选择 Excel 文件</p>
          <p className="text-gray-400 text-xs mt-1">支持 .xlsx / .xls</p>
          <input type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
        </label>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-600">
              共解析 {preview.length} 条产品数据
              {mode === 'update' && match && (
                <span className="text-xs text-gray-400 ml-2">
                  匹配 {match.matches.length} · 未找到 {match.unmatched.length}
                </span>
              )}
            </p>
            <button onClick={reset} className="text-sm text-gray-500">
              重新选择
            </button>
          </div>

          {mode === 'update' && products.length === 0 && (
            <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-xl text-xs text-yellow-700">
              系统中还没有任何产品，更新价格无法匹配。请先切换到「新增产品」导入。
            </div>
          )}

          <div className="overflow-x-auto mb-4 rounded-xl border border-gray-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50">
                  <th className="p-2 text-left">分类</th>
                  <th className="p-2 text-left">名称</th>
                  <th className="p-2 text-right">容量ml</th>
                  <th className="p-2 text-right">克重g</th>
                  <th className="p-2 text-right">料价</th>
                  <th className="p-2 text-right">出厂价</th>
                  {mode === 'update' && <th className="p-2 text-center">状态</th>}
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 20).map((r, i) => {
                  const matched = matchedIndexes ? matchedIndexes.has(i) : null;
                  return (
                    <tr key={i} className="border-t border-gray-100">
                      <td className="p-2">{r.category}</td>
                      <td className="p-2">{r.name}</td>
                      <td className="p-2 text-right">{r.capacityMl}</td>
                      <td className="p-2 text-right">{r.weightGrams}</td>
                      <td className="p-2 text-right">{r.materialPrice}</td>
                      <td className="p-2 text-right">{r.factoryPrice}</td>
                      {mode === 'update' && (
                        <td className={`p-2 text-center ${matched ? 'text-green-600' : 'text-red-500'}`}>
                          {matched ? '匹配' : '未找到'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {preview.length > 20 && (
              <p className="p-2 text-[10px] text-gray-400 text-center border-t border-gray-100">
                仅预览前 20 条，实际处理 {preview.length} 条
              </p>
            )}
          </div>

          {mode === 'update' ? (
            <>
              <button
                onClick={handleImport}
                disabled={importing || !match || match.matches.length === 0}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium text-sm disabled:bg-gray-300"
              >
                {importing
                  ? '更新中...'
                  : `更新 ${match ? match.matches.length : 0} 个产品的价格`}
              </button>
              {match && match.unmatched.length > 0 && (
                <p className="mt-2 text-xs text-gray-400 text-center">
                  未找到的 {match.unmatched.length} 条将被忽略，不会新建产品
                </p>
              )}
            </>
          ) : (
            <button
              onClick={handleImport}
              disabled={importing}
              className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium text-sm disabled:bg-gray-300"
            >
              {importing ? '导入中...' : `确认导入 ${preview.length} 条产品`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
