import React from 'react';
import { ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react';

export interface ResponsiveColumn<T> {
  header: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface ResponsiveDataViewProps<T> {
  data: T[];
  keyExtractor: (row: T) => string | number;
  columns: ResponsiveColumn<T>[];
  renderMobileCard: (row: T, index: number) => React.ReactNode;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selectedKeys?: (string | number)[];
  onToggleSelect?: (key: string | number, row: T) => void;
  onToggleSelectAll?: (checked: boolean) => void;
  onOpenActions?: (row: T) => void;
  emptyState?: React.ReactNode;
  loading?: boolean;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  itemsPerPage?: number;
  onPageChange?: (nextPage: number) => void;
  itemLabel?: string;
}

export function ResponsiveDataView<T>({
  data,
  keyExtractor,
  columns,
  renderMobileCard,
  onRowClick,
  selectable,
  selectedKeys = [],
  onToggleSelect,
  onToggleSelectAll,
  onOpenActions,
  emptyState,
  loading,
  page,
  totalPages,
  totalItems,
  itemsPerPage = 10,
  onPageChange,
  itemLabel = 'data',
}: ResponsiveDataViewProps<T>) {
  const allSelected = data.length > 0 && data.every((r) => selectedKeys.includes(keyExtractor(r)));

  if (loading) {
    return (
      <div className="space-y-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] animate-pulse p-4 flex items-center gap-3"
          >
            <div className="w-11 h-11 rounded-2xl bg-gray-200 dark:bg-[#182921] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 rounded bg-gray-200 dark:bg-[#182921]" />
              <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-[#182921]/70" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-8 text-center">
        {emptyState || (
          <p className="text-sm text-text-secondary dark:text-text-darkSecondary">
            Tidak ada {itemLabel} yang tersedia.
          </p>
        )}
      </div>
    );
  }

  const showPagination =
    typeof page === 'number' && typeof totalPages === 'number' && totalPages > 1 && onPageChange;

  const startIdx = typeof page === 'number' ? (page - 1) * itemsPerPage + 1 : 1;
  const endIdx = typeof page === 'number' && typeof totalItems === 'number'
    ? Math.min(page * itemsPerPage, totalItems)
    : data.length;

  return (
    <div className="space-y-3">
      {/* Mobile Card List (<768px) — thumb friendly, no horizontal squeeze */}
      <div className="md:hidden space-y-2.5">
        {selectable && onToggleSelectAll && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-text-primary dark:text-text-darkPrimary cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => onToggleSelectAll(e.target.checked)}
                className="w-5 h-5 rounded accent-emerald-600"
              />
              <span>Pilih Semua di Halaman Ini ({data.length})</span>
            </label>
          </div>
        )}

        {data.map((row, idx) => {
          const key = keyExtractor(row);
          const isSelected = selectedKeys.includes(key);
          return (
            <div
              key={key}
              className={`bg-white dark:bg-[#121D18] rounded-2xl border transition-all shadow-sm p-3.5 flex items-start gap-2.5 ${
                isSelected
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                  : 'border-[#DCE5E0] dark:border-[#273B31]'
              }`}
            >
              {selectable && onToggleSelect && (
                <div className="pt-1 shrink-0">
                  <input
                    type="checkbox"
                    aria-label="Pilih item"
                    checked={isSelected}
                    onChange={() => onToggleSelect(key, row)}
                    className="w-5 h-5 rounded accent-emerald-600 cursor-pointer"
                  />
                </div>
              )}

              <div
                className={`flex-1 min-w-0 ${onRowClick ? 'cursor-pointer' : ''}`}
                onClick={() => onRowClick?.(row)}
              >
                {renderMobileCard(row, idx)}
              </div>

              {onOpenActions && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenActions(row);
                  }}
                  aria-label="Menu aksi"
                  className="w-11 h-11 shrink-0 rounded-xl bg-[#EAF4EF] dark:bg-[#182921] text-text-primary dark:text-text-darkPrimary flex items-center justify-center active:scale-95 transition-transform"
                >
                  <MoreVertical size={18} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop Structured Table (>=768px) */}
      <div className="hidden md:block bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EAF4EF]/80 dark:bg-[#182921] border-b border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary">
                {selectable && onToggleSelectAll && (
                  <th className="py-3 px-3.5 w-10">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua"
                      checked={allSelected}
                      onChange={(e) => onToggleSelectAll(e.target.checked)}
                      className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                    />
                  </th>
                )}
                {columns.map((col, ci) => (
                  <th
                    key={ci}
                    className={`py-3 px-3.5 whitespace-nowrap ${
                      col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                    } ${col.className || ''}`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31]">
              {data.map((row, idx) => {
                const key = keyExtractor(row);
                const isSelected = selectedKeys.includes(key);
                return (
                  <tr
                    key={key}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20'
                        : 'hover:bg-[#F2F6F4]/70 dark:hover:bg-[#182921]/50'
                    }`}
                  >
                    {selectable && onToggleSelect && (
                      <td className="py-3 px-3.5">
                        <input
                          type="checkbox"
                          aria-label="Pilih baris"
                          checked={isSelected}
                          onChange={() => onToggleSelect(key, row)}
                          className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map((col, ci) => (
                      <td
                        key={ci}
                        className={`py-3 px-3.5 text-sm text-text-primary dark:text-text-darkPrimary ${
                          col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                        } ${col.className || ''}`}
                      >
                        {col.render(row, idx)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Responsive Indonesian Pagination Bar */}
      {(showPagination || typeof totalItems === 'number') && (
        <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs font-semibold text-text-secondary dark:text-text-darkSecondary tabular-nums text-center sm:text-left">
            Tampil {startIdx}–{endIdx} dari {(totalItems ?? data.length).toLocaleString('id-ID')} {itemLabel}
          </p>
          {showPagination && (
            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                aria-label="Halaman sebelumnya"
                className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center text-text-primary dark:text-text-darkPrimary disabled:opacity-35 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-3 text-xs font-bold text-text-primary dark:text-text-darkPrimary tabular-nums">
                Hal. {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                aria-label="Halaman berikutnya"
                className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center text-text-primary dark:text-text-darkPrimary disabled:opacity-35 hover:bg-[#EAF4EF] dark:hover:bg-[#182921] transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
