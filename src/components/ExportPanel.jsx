import { useState } from 'react';
import { exportToPDF, exportToImage } from '../utils/exporter';
import { buildExportFilename } from '../utils/filename';

/**
 * 导出 PDF / 长图。
 * 文件名在点击导出时生成：客户名称_导出日期（如 张老板_2026-11-23）。
 */
export default function ExportPanel({ previewId, customerName }) {
  const [exporting, setExporting] = useState(null);

  const handleExport = async (type) => {
    setExporting(type);
    const filename = buildExportFilename(customerName);
    try {
      if (type === 'pdf') {
        await exportToPDF(previewId, { filename });
      } else {
        await exportToImage(previewId, { filename });
      }
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex gap-2">
      <button
        onClick={() => handleExport('pdf')}
        disabled={exporting !== null}
        className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium text-sm disabled:opacity-60"
      >
        {exporting === 'pdf' ? '生成中...' : '导出 PDF'}
      </button>
      <button
        onClick={() => handleExport('image')}
        disabled={exporting !== null}
        className="flex-1 py-3 bg-green-600 text-white rounded-xl font-medium text-sm disabled:opacity-60"
      >
        {exporting === 'image' ? '生成中...' : '导出长图'}
      </button>
    </div>
  );
}
