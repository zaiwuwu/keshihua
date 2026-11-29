import { useState } from 'react';

/**
 * 报价单预览里的可编辑单价：点一下变输入框，回车 / 失焦确认，清空 = 恢复原价。
 * 非编辑态只渲染纯文本，导出 PDF / 长图时不会出现输入框。
 */
export default function EditablePrice({ value, onCommit, highlight = false }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (!editing) {
    return (
      <span
        role="button"
        tabIndex={0}
        onClick={() => { setDraft(String(value)); setEditing(true); }}
        className={`inline-block cursor-pointer px-3 py-1 rounded-full text-sm font-medium ${
          highlight ? 'bg-orange-50 text-orange-700' : 'bg-blue-50 text-blue-700'
        }`}
      >
        ¥{value}
      </span>
    );
  }

  const commit = () => {
    setEditing(false);
    const n = parseFloat(draft);
    onCommit(draft.trim() === '' || !Number.isFinite(n) || n < 0 ? null : String(n));
  };

  return (
    <input
      autoFocus
      type="number" min="0" step="0.01" inputMode="decimal"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') setEditing(false);
      }}
      className="w-24 h-9 px-3 border-2 border-blue-400 rounded-full text-base text-right outline-none"
    />
  );
}
