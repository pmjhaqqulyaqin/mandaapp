import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Search, X } from 'lucide-react';

export interface TeachingMethodOption {
  id: string;
  name: string;
}

interface MobileMethodDropdownProps {
  methods: TeachingMethodOption[];
  isLoading?: boolean;
  selectedMethods: string[];
  hasError?: boolean;
  isCreating?: boolean;
  onChange: (nextSelected: string[]) => void;
  onCreateMethod: (name: string, onSuccessDone?: () => void) => void;
}

/**
 * Mobile-first Compact Searchable Multi-Select Dropdown (Prototype B)
 * untuk pemilihan Metode Pembelajaran pada form Jurnal Baru.
 * Mendukung teks panjang hingga 80+ karakter tanpa overflow, pencarian real-time,
 * tambah metode inline, chip terpilih dengan tombol hapus, dan mode gelap.
 */
export const MobileMethodDropdown = ({
  methods,
  isLoading = false,
  selectedMethods,
  hasError = false,
  isCreating = false,
  onChange,
  onCreateMethod,
}: MobileMethodDropdownProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customMethodInput, setCustomMethodInput] = useState('');
  const [chipsExpanded, setChipsExpanded] = useState(true);

  const filteredMethods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return methods;
    return methods.filter((m) => String(m.name).toLowerCase().includes(q));
  }, [methods, searchQuery]);

  // Tutup hanya ketika pointerdown berada di luar containerRef (aman saat DOM chip re-render)
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Fokus otomatis kolom pencarian ketika dropdown dibuka
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const toggleMethod = (name: string) => {
    if (selectedMethods.includes(name)) {
      onChange(selectedMethods.filter((m) => m !== name));
    } else {
      onChange([...selectedMethods, name]);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customMethodInput.trim();
    if (!trimmed || isCreating) return;
    onCreateMethod(trimmed, () => setCustomMethodInput(''));
  };

  const handleQuickAddFromSearch = () => {
    const trimmed = searchQuery.trim();
    if (!trimmed || isCreating) return;
    onCreateMethod(trimmed, () => setSearchQuery(''));
  };

  const joinedLength = selectedMethods.join(', ').length;
  const showClampToggle = selectedMethods.length > 3;

  const subtitleText = useMemo(() => {
    if (selectedMethods.length > 0) {
      const preview = selectedMethods.slice(0, 2).join(', ');
      return selectedMethods.length > 2
        ? `${preview}, +${selectedMethods.length - 2} lainnya`
        : preview;
    }
    if (isLoading && methods.length === 0) {
      return 'Memuat daftar metode pembelajaran...';
    }
    return 'Buka daftar & centang beberapa metode sekaligus';
  }, [selectedMethods, isLoading, methods.length]);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col min-w-0"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Compact Trigger */}
      <button
        type="button"
        id="mobile-method-trigger"
        aria-expanded={isOpen}
        aria-controls="mobile-method-panel"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full scroll-mt-[72px] min-h-[52px] px-3.5 py-2.5 border-[1.5px] flex items-center justify-between gap-2.5 text-left transition-all bg-white dark:bg-[#111] ${
          isOpen
            ? 'border-emerald-600 dark:border-emerald-500 ring-[3px] ring-emerald-600/15 dark:ring-emerald-500/20 rounded-t-[13px] rounded-b-[4px]'
            : hasError
            ? 'border-red-400 dark:border-red-500 ring-2 ring-red-200 dark:ring-red-900/40 rounded-[13px]'
            : 'border-gray-300 dark:border-gray-600 hover:border-emerald-500 rounded-[13px]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[14.5px] font-bold text-gray-900 dark:text-white leading-tight">
            Pilih Metode Pembelajaran
          </p>
          <p className="mt-0.5 mb-0 text-xs text-gray-500 dark:text-gray-400 truncate">
            {subtitleText}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-extrabold border ${
              selectedMethods.length > 0
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-gray-400 border-transparent'
            }`}
          >
            {selectedMethods.length} dipilih
          </span>
          <ChevronDown
            size={18}
            className={`text-emerald-700 dark:text-emerald-400 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* Collapsible Searchable Dropdown Panel with Bounded Internal Scroll */}
      {isOpen && (
        <div
          id="mobile-method-panel"
          className="-mt-px border-[1.5px] border-t border-emerald-600 dark:border-emerald-500 rounded-b-[14px] bg-white dark:bg-[#141b17] shadow-xl overflow-hidden flex flex-col"
        >
          {/* Search Input */}
          <div className="p-2.5 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-[#141b17]">
            <div className="relative flex items-center w-full">
              <Search
                size={16}
                className="absolute left-3 text-gray-400 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                id="mobile-method-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari metode (ketik di sini)..."
                className="w-full min-h-[44px] py-2 pl-9 pr-9 border-[1.5px] border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-[#0d120f] text-[14.5px] text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-emerald-600 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-[#111] [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  id="mobile-method-search-clear"
                  aria-label="Bersihkan pencarian"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-200/70 dark:hover:bg-gray-700"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Bounded Scrollable List */}
          <div
            id="mobile-method-list"
            className="max-h-[224px] overflow-y-auto overscroll-contain p-1.5 bg-gray-50/80 dark:bg-[#0e1512] flex flex-col gap-1"
          >
            {isLoading && methods.length === 0 ? (
              <p className="py-5 px-3 text-center text-xs text-gray-500 dark:text-gray-400 italic">
                Memuat daftar metode pembelajaran...
              </p>
            ) : filteredMethods.length === 0 ? (
              <div className="py-4 px-3 text-center space-y-2">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {searchQuery.trim() ? (
                    <>
                      Metode &ldquo;<strong>{searchQuery.trim()}</strong>&rdquo; tidak ditemukan.
                    </>
                  ) : (
                    'Belum ada daftar metode tersimpan.'
                  )}
                </p>
                {searchQuery.trim() && (
                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={handleQuickAddFromSearch}
                    className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 active:scale-95 transition-all"
                  >
                    {isCreating ? 'Menyimpan...' : '+ Tambah & Pilih'}
                  </button>
                )}
              </div>
            ) : (
              filteredMethods.map((m) => {
                const checked = selectedMethods.includes(m.name);
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-method-name={m.name}
                    onClick={() => toggleMethod(m.name)}
                    className={`w-full min-h-[44px] px-2.5 py-2 rounded-[10px] border flex items-center gap-2.5 text-left transition-colors active:scale-[0.99] ${
                      checked
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700'
                        : 'bg-white dark:bg-[#19221d] border-transparent hover:bg-gray-100/80 dark:hover:bg-[#222d27]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-[22px] h-[22px] rounded-[7px] border-2 inline-flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-[#111] border-gray-300 dark:border-gray-600'
                      }`}
                    >
                      {checked && <Check size={14} strokeWidth={2.8} />}
                    </span>
                    <span
                      className={`flex-1 min-w-0 text-[13.5px] leading-snug break-words [overflow-wrap:anywhere] whitespace-normal ${
                        checked
                          ? 'font-bold text-emerald-950 dark:text-emerald-200'
                          : 'font-semibold text-gray-800 dark:text-gray-200'
                      }`}
                    >
                      {m.name}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Inline Custom Method Input */}
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-t border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-[#121916]">
            <input
              id="mobile-method-custom-input"
              type="text"
              value={customMethodInput}
              onChange={(e) => setCustomMethodInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
              placeholder="+ Tambah metode lain..."
              className="flex-1 min-w-0 h-[40px] px-2.5 border-[1.5px] border-gray-200 dark:border-gray-600 rounded-[9px] bg-white dark:bg-[#0d120f] text-sm text-gray-900 dark:text-white placeholder:text-gray-400"
            />
            <button
              type="button"
              id="mobile-method-custom-submit"
              disabled={!customMethodInput.trim() || isCreating}
              onClick={handleAddCustom}
              className="min-h-[40px] px-3 rounded-[9px] bg-slate-900 dark:bg-emerald-700 text-white text-xs font-bold shrink-0 disabled:opacity-45 active:scale-95 transition-all"
            >
              {isCreating ? '...' : 'Tambah'}
            </button>
          </div>

          {/* Compact 1-Row Footer */}
          <div className="px-2.5 py-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-[#141b17] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {selectedMethods.length} dipilih
              </span>
              {selectedMethods.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="min-h-[32px] px-1.5 rounded-md text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
                >
                  Hapus Semua
                </button>
              )}
            </div>
            <button
              type="button"
              id="mobile-method-done"
              onClick={() => setIsOpen(false)}
              className="min-h-[36px] px-3.5 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 active:scale-95 transition-all"
            >
              Tutup Daftar
            </button>
          </div>
        </div>
      )}

      {/* Selected Method Chips Below Trigger (Persists Closed & Open) */}
      {selectedMethods.length > 0 && (
        <div className="mt-2.5 flex flex-col gap-2" id="mobile-method-chips">
          <div
            className={`flex flex-wrap gap-1.5 items-start min-w-0 ${
              showClampToggle && !chipsExpanded ? 'max-h-[118px] overflow-hidden' : ''
            }`}
          >
            {selectedMethods.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1.5 max-w-full min-h-[36px] py-1.5 pl-2.5 pr-2 rounded-[12px] bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[12.5px] font-bold leading-snug text-left"
              >
                <span className="min-w-0 break-words [overflow-wrap:anywhere] whitespace-normal">
                  {name}
                </span>
                <button
                  type="button"
                  onClick={() => onChange(selectedMethods.filter((m) => m !== name))}
                  aria-label={`Hapus ${name}`}
                  className="w-[26px] h-[26px] rounded-full bg-emerald-600/15 dark:bg-emerald-400/20 hover:bg-emerald-600/25 text-emerald-900 dark:text-emerald-100 inline-flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                >
                  <X size={13} strokeWidth={2.5} />
                </button>
              </span>
            ))}
          </div>

          {(showClampToggle || selectedMethods.length >= 2) && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {showClampToggle ? (
                <button
                  type="button"
                  onClick={() => setChipsExpanded((prev) => !prev)}
                  className="min-h-[36px] px-1.5 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
                >
                  {chipsExpanded ? (
                    <>
                      Ringkas Tampilan <ChevronUp size={14} />
                    </>
                  ) : (
                    <>
                      Lihat Semua ({selectedMethods.length}) <ChevronDown size={14} />
                    </>
                  )}
                </button>
              ) : (
                <span />
              )}
              {selectedMethods.length >= 2 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="min-h-[36px] px-2 rounded-lg text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  Hapus Semua
                </button>
              )}
            </div>
          )}

          {joinedLength > 220 && (
            <p
              className={`m-0 text-[11px] font-medium ${
                joinedLength > 255
                  ? 'text-amber-700 dark:text-amber-400 font-semibold'
                  : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              Total teks gabungan: {joinedLength}/255 karakter
              {joinedLength > 255 &&
                ' • Melebihi batas simpan 255 karakter; kurangi sebagian pilihan.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
