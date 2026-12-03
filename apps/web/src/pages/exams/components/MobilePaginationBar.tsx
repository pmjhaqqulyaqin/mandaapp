import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MobilePaginationBarProps {
  page: number;
  entriesPerPage: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  onEntriesChange: (nextEntries: number) => void;
}

export const MobilePaginationBar: React.FC<MobilePaginationBarProps> = ({
  page,
  entriesPerPage,
  total,
  onPageChange,
  onEntriesChange,
}) => {
  const effectiveLimit = entriesPerPage >= 9999 ? Math.max(1, total) : entriesPerPage;
  const totalPages = Math.max(1, Math.ceil(total / effectiveLimit));
  const curPage = Math.min(page, totalPages);
  const startNum = total === 0 ? 0 : (curPage - 1) * effectiveLimit + 1;
  const endNum = Math.min(total, curPage * effectiveLimit);

  return (
    <div className="flex items-center justify-between gap-2 pt-1 text-xs text-text-secondary dark:text-text-darkSecondary">
      <span className="tabular-nums font-medium">
        {startNum}–{endNum} dari {total}
      </span>
      <div className="flex items-center gap-1.5">
        <select
          aria-label="Jumlah data per halaman"
          value={entriesPerPage}
          onChange={(e) => {
            onEntriesChange(Number(e.target.value));
            onPageChange(1);
          }}
          className="h-9 px-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary font-semibold text-xs outline-none"
        >
          <option value={10}>10</option>
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={9999}>Semua</option>
        </select>
        <button
          type="button"
          disabled={curPage <= 1}
          onClick={() => onPageChange(Math.max(1, curPage - 1))}
          aria-label="Halaman sebelumnya"
          className="h-9 px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary font-bold inline-flex items-center gap-1 disabled:opacity-40 active:scale-95"
        >
          <ChevronLeft size={14} />
          <span>Prev</span>
        </button>
        <button
          type="button"
          disabled={curPage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, curPage + 1))}
          aria-label="Halaman berikutnya"
          className="h-9 px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-text-primary dark:text-text-darkPrimary font-bold inline-flex items-center gap-1 disabled:opacity-40 active:scale-95"
        >
          <span>Next</span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};
