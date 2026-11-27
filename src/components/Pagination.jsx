import { ChevronLeft, ChevronRight } from 'lucide-react';

const DEFAULT_SIZES = [20, 50, 100];

/**
 * 通用分页条。移动端左右布局：左侧每页条数，右侧页码切换。
 */
export default function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_SIZES,
}) {
  if (!total) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);

  return (
    <div className="flex items-center justify-between gap-2 mt-3 mb-1 text-xs text-gray-600">
      <div className="flex items-center gap-1.5">
        <span className="text-gray-400">共 {total} 条</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          aria-label="每页条数"
          className="px-1.5 py-1 rounded-lg border border-gray-200 bg-white text-xs"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>每页 {size}</option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(current - 1)}
          disabled={current <= 1}
          aria-label="上一页"
          className="p-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40 disabled:bg-gray-50"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="px-1.5 tabular-nums">
          {current} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(current + 1)}
          disabled={current >= totalPages}
          aria-label="下一页"
          className="p-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40 disabled:bg-gray-50"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
