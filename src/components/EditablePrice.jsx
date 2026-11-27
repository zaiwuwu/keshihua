import { useState } from 'react';

/**
 * 报价单预览里的可编辑单价：点一下变输入框，回车 / 失焦确认，清空 = 恢复原价。
 * 非编辑态只渲染纯文本，导出 PDF / 长图时不会出现输入框。
 */
export default function EditablePrice({ value, onCommit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (!editing) {
    return (
      <span
        role="button"
        tabIndex={0}
        onClick={() => { setDraft(String(value)); setEditing(true); }}
        className="cursor-pointer"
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
      className="w-16 px-1 py-0.5 border border-blue-400 rounded text-xs text-right"
    />
  );
}
