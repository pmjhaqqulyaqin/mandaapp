import { useEffect, useState } from 'react';
import { CalendarDays, Download, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE_URL, apiClient } from '../../../lib/api';
import { downloadBinaryFromApi, isMobileDownloadPreferred } from '../../../lib/mobileUtils';

interface AcademicYearOption {
  id: string;
  tahunAjaran: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  isActive?: boolean;
}

interface SemesterExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: Array<{ id: string; name: string }>;
  defaultClassId?: string;
}

export const SemesterExportModal = ({
  isOpen,
  onClose,
  classes,
  defaultClassId,
}: SemesterExportModalProps) => {
  const currentMonth = new Date().getMonth() + 1;
  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([]);
  const [academicYearId, setAcademicYearId] = useState<string>('');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
  const [classId, setClassId] = useState<string>(defaultClassId || 'all');
  const [loadingYears, setLoadingYears] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setClassId(defaultClassId || 'all');
  }, [isOpen, defaultClassId]);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setLoadingYears(true);
    apiClient<{ items?: AcademicYearOption[]; activePeriod?: { academicYearId?: string; semester?: string } }>('/academic-periods')
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res?.items) ? res.items : [];
        setAcademicYears(list);
        const active = list.find((item) => item.id === res?.activePeriod?.academicYearId)
          || list.find((item) => item.isActive)
          || list[0];
        if (active) {
          setAcademicYearId((prev) => prev || active.id);
        }
        if (res?.activePeriod?.semester === 'genap' || res?.activePeriod?.semester === 'ganjil') {
          setSemester(res.activePeriod.semester);
        }
      })
      .catch(() => {
        if (mounted) toast.error('Gagal memuat daftar tahun ajaran');
      })
      .finally(() => {
        if (mounted) setLoadingYears(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, exporting, onClose]);

  if (!isOpen) return null;

  const selectedAy = academicYears.find((y) => y.id === academicYearId);
  const monthPreview =
    semester === 'ganjil'
      ? 'Juli – Desember (6 bulan)'
      : 'Januari – Juni (6 bulan)';

  const handleDownload = async () => {
    if (!academicYearId) {
      toast.error('Pilih tahun ajaran terlebih dahulu');
      return;
    }
    setExporting(true);
    try {
      const qs = new URLSearchParams({
        academicYearId,
        semester,
        classId: classId || 'all',
      });
      const fallbackAy = (selectedAy?.tahunAjaran || 'Semester').replace(/\//g, '-');
      const fallbackClass =
        classId === 'all'
          ? 'Semua_Kelas'
          : classes.find((c) => c.id === classId)?.name || 'Kelas';
      const fallbackName = `Rekap_Kehadiran_Semester_${semester}_${fallbackAy}_${fallbackClass}.xlsx`;

      const downloadedName = await downloadBinaryFromApi(
        `${API_BASE_URL}/attendance/recap/semester-export?${qs.toString()}`,
        fallbackName
      );
      if (isMobileDownloadPreferred()) {
        toast.success(`Mengunduh ${downloadedName} — cek panel notifikasi HP untuk membuka file.`);
      } else {
        toast.success(`Laporan semester diunduh: ${downloadedName}`);
      }
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengekspor rekapitulasi semester');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
      onClick={() => !exporting && onClose()}
    >
      <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export Rekapitulasi Kehadiran Satu Semester"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
        </div>

        <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0]/70 dark:border-[#273B31] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
              <CalendarDays size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#0F1F18] dark:text-[#EDF4F0] leading-snug">
                Rekapitulasi Satu Semester
              </h3>
              <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">
                Format Excel (.xlsx) rekap per bulan &amp; total semester
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            aria-label="Tutup dialog export semester"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] transition-colors shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-3.5 max-h-[75dvh] overflow-y-auto pb-safe">
          <div>
            <label className="block text-[11px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1.5">
              Tahun Ajaran
            </label>
            <select
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              disabled={loadingYears || exporting}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-base sm:text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 outline-none"
            >
              {loadingYears ? (
                <option value="">Memuat tahun ajaran...</option>
              ) : academicYears.length === 0 ? (
                <option value="">Belum ada tahun ajaran</option>
              ) : (
                academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    {ay.tahunAjaran} {ay.isActive ? '(Aktif)' : ''}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1.5">
              Semester
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => setSemester('ganjil')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                  semester === 'ganjil'
                    ? 'bg-[#D1FAE5] text-[#065F46] border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700 shadow-sm'
                    : 'bg-[#F2F6F4] dark:bg-[#0A110E] text-[#4A6156] dark:text-[#9BB2A7] border-[#DCE5E0] dark:border-[#273B31]'
                }`}
              >
                Ganjil (Jul – Des)
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => setSemester('genap')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
                  semester === 'genap'
                    ? 'bg-[#D1FAE5] text-[#065F46] border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700 shadow-sm'
                    : 'bg-[#F2F6F4] dark:bg-[#0A110E] text-[#4A6156] dark:text-[#9BB2A7] border-[#DCE5E0] dark:border-[#273B31]'
                }`}
              >
                Genap (Jan – Jun)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A6156] dark:text-[#9BB2A7] uppercase tracking-wider mb-1.5">
              Kelas
            </label>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              disabled={exporting}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-base sm:text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0] focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 outline-none"
            >
              <option value="all">Semua Kelas (Ringkasan + Sheet Per Kelas)</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] p-3 text-xs space-y-1 text-[#4A6156] dark:text-[#9BB2A7]">
            <div className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
              Cakupan: {monthPreview}
            </div>
            <p className="leading-relaxed">
              Setiap bulan menampilkan sub-kolom terpisah <strong className="text-[#0F1F18] dark:text-[#EDF4F0]">H, T, S, I, A, B</strong> (sel nol dikosongkan agar rapi) beserta blok <strong className="text-[#0F1F18] dark:text-[#EDF4F0]">TOTAL SEMESTER</strong>.
            </p>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={exporting}
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-sm font-semibold text-[#4A6156] dark:text-[#9BB2A7] hover:bg-gray-50 dark:hover:bg-[#182921] transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={exporting || loadingYears || !academicYearId}
              onClick={handleDownload}
              className="flex-[1.5] min-h-[44px] px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
            >
              {exporting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Menyiapkan...
                </>
              ) : (
                <>
                  <Download size={16} />
                  Unduh Excel
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
