import { X, Download, FileText } from 'lucide-react';
import WeChatIcon from './WeChatIcon';

/**
 * 报价单图片预览（全屏）。
 * - 点「发微信」后展示：按环境提示，绿色按钮 = 保存图片并打开微信 / 打开微信 / 系统分享
 * - 也作为「预览」入口
 * 图片是原生 <img>，任何浏览器都可长按保存 / 发送。
 */
export default function SharePreviewModal({ dataUrl, hint, busy, onClose, sendLabel, onSend, onSaveImage, onExportPDF }) {
  if (!dataUrl) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col" style={{ backgroundColor: 'rgba(15,23,42,0.96)' }}>
      <div className="flex items-center justify-between px-4 flex-shrink-0" style={{ paddingTop: 'calc(var(--sat) + 10px)', paddingBottom: 10 }}>
        <button
          onClick={onClose}
          aria-label="关闭"
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff' }}
        >
          <X size={20} />
        </button>
        <span className="text-sm font-medium" style={{ color: '#ffffff' }}>报价单预览</span>
        <div className="w-10" />
      </div>

      {hint && (
        <div className="mx-4 mb-2 px-3 py-2 rounded-lg text-xs text-center" style={{ backgroundColor: 'rgba(7,193,96,0.18)', color: '#86efac' }}>
          {hint}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 pb-4" style={{ WebkitOverflowScrolling: 'touch' }}>
        {/* 原生 <img>：微信内置浏览器 / 手机浏览器可长按「发送给朋友」「保存图片」 */}
        <img src={dataUrl} alt="报价单" className="w-full rounded-lg shadow-2xl" style={{ backgroundColor: '#ffffff' }} />
      </div>

      <div className="flex gap-2 px-4 pt-3 flex-shrink-0" style={{ paddingBottom: 'calc(var(--sab) + 12px)', backgroundColor: 'rgba(15,23,42,0.9)' }}>
        {onExportPDF && (
          <button
            onClick={onExportPDF}
            disabled={!!busy}
            className="h-12 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-medium disabled:opacity-50"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff' }}
          >
            <FileText size={18} /> PDF
          </button>
        )}
        {onSaveImage && (
          <button
            onClick={onSaveImage}
            disabled={!!busy}
            className="h-12 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-medium disabled:opacity-50"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: '#ffffff' }}
          >
            <Download size={18} /> 保存
          </button>
        )}
        {onSend && (
          <button
            onClick={onSend}
            disabled={!!busy}
            className="flex-1 h-12 rounded-xl flex items-center justify-center gap-2 text-base font-semibold disabled:opacity-60"
            style={{ backgroundColor: '#07c160', color: '#ffffff' }}
          >
            <WeChatIcon size={20} /> {busy === 'share' ? '生成中…' : (sendLabel || '发送到微信')}
          </button>
        )}
      </div>
    </div>
  );
}
