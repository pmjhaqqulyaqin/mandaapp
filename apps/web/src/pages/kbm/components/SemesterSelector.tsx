import { useState, useEffect } from 'react';
import { CalendarDays, Check, ChevronDown, X } from 'lucide-react';

interface SemesterSelectorProps {
  academicYears: any[];
  academicYearId: string;
  semester: string;
  onChange: (academicYearId: string, semester: string) => void;
  variant?: 'auto' | 'desktop' | 'pocket';
}

export const SemesterSelector = ({
  academicYears,
  academicYearId,
  semester,
  onChange,
  variant = 'auto',
}: SemesterSelectorProps) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [sheetOpen]);

  const activeAy = academicYears.find((ay: any) => ay.id === academicYearId);
  const semesterLabel = semester === 'ganjil' ? 'Ganjil' : 'Genap';
  const periodLabel = activeAy ? `${semesterLabel} ${activeAy.tahunAjaran}` : 'Pilih Periode';

  const desktopSelects = (
    <div className={`${variant === 'desktop' ? 'flex' : 'hidden md:flex'} items-center gap-2`}>
      <div className="relative flex items-center">
        <select
          value={academicYearId}
          onChange={(e) => onChange(e.target.value, semester)}
          aria-label="Pilih Tahun Pelajaran"
          className="h-10 pl-3 pr-8 text-[13px] font-semibold bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-text-primary dark:text-text-darkPrimary focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none appearance-none cursor-pointer min-w-[148px]"
        >
          {academicYears.length === 0 && <option value="">Memuat...</option>}
          {academicYears.map((ay: any) => (
            <option key={ay.id} value={ay.id}>
              {ay.tahunAjaran} {ay.isActive ? '★' : ''}
            </option>
          ))}
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute right-2.5 text-text-secondary" />
      </div>

      <div className="relative flex items-center">
        <select
          value={semester}
          onChange={(e) => onChange(academicYearId, e.target.value)}
          aria-label="Pilih Semester"
          className="h-10 pl-3 pr-8 text-[13px] font-semibold bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-text-primary dark:text-text-darkPrimary focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none appearance-none cursor-pointer min-w-[104px]"
        >
          <option value="ganjil">Ganjil</option>
          <option value="genap">Genap</option>
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute right-2.5 text-text-secondary" />
      </div>
    </div>
  );

  const mobileTrigger = (
    <button
      type="button"
      onClick={() => setSheetOpen(true)}
      aria-label="Ubah Tahun Pelajaran dan Semester"
      className={`${variant === 'pocket' ? 'inline-flex' : 'inline-flex md:hidden'} items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-full bg-white/18 hover:bg-white/25 border border-white/30 text-white text-xs font-bold backdrop-blur-sm active:scale-95 transition-all shrink-0`}
    >
      <CalendarDays size={14} className="shrink-0" />
      <span className="truncate max-w-[150px]">{variant === 'pocket' ? periodLabel : 'Ubah Periode'}</span>
      <ChevronDown size={14} className="shrink-0 opacity-85" />
    </button>
  );

  return (
    <>
      {variant !== 'pocket' && desktopSelects}
      {variant !== 'desktop' && mobileTrigger}

      {sheetOpen && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setSheetOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih Tahun Pelajaran dan Semester"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">
                  Pilih Tahun &amp; Semester
                </h3>
                <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5">
                  Ketuk periode untuk memperbarui data Pembagian Tugas KBM
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup pemilih periode"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[68dvh] overflow-y-auto pb-safe">
              <div>
                <p className="text-[11px] font-extrabold text-text-secondary dark:text-text-darkSecondary uppercase tracking-wider mb-2">
                  Tahun Pelajaran
                </p>
                {academicYears.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-xs text-text-secondary">
                    Memuat daftar tahun pelajaran...
                  </div>
                ) : (
                  <div className="space-y-2">
                    {academicYears.map((ay: any) => {
                      const active = ay.id === academicYearId;
                      return (
                        <button
                          key={ay.id}
                          type="button"
                          onClick={() => {
                            onChange(ay.id, semester);
                            setSheetOpen(false);
                          }}
                          className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold border transition-all active:scale-[0.99] ${
                            active
                              ? 'bg-[#D1FAE5] dark:bg-emerald-950/60 border-emerald-500/40 text-[#065F46] dark:text-emerald-300'
                              : 'bg-[#F2F6F4]/70 dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31] text-text-primary dark:text-text-darkPrimary'
                          }`}
                        >
                          <span>
                            {ay.tahunAjaran} {ay.isActive ? '(Aktif)' : ''}
                          </span>
                          {active && <Check size={17} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[11px] font-extrabold text-text-secondary dark:text-text-darkSecondary uppercase tracking-wider mb-2">
                  Semester
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'genap', label: 'Genap' },
                    { value: 'ganjil', label: 'Ganjil' },
                  ].map((item) => {
                    const active = semester === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          onChange(academicYearId, item.value);
                          setSheetOpen(false);
                        }}
                        className={`min-h-[48px] px-3 py-2.5 rounded-2xl font-bold text-sm border flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                          active
                            ? 'bg-[#D1FAE5] dark:bg-emerald-950/60 border-emerald-500/40 text-[#065F46] dark:text-emerald-300'
                            : 'bg-[#F2F6F4]/70 dark:bg-[#182921] border-[#DCE5E0] dark:border-[#273B31] text-text-primary dark:text-text-darkPrimary'
                        }`}
                      >
                        <span>{item.label}</span>
                        {active && <Check size={16} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

